# Setup & Deployment

Stack: SvelteKit (`packages/web-app`), Express (`packages/backend-express`), PocketBase (database).

## 1. Clone & install
```bash
git clone https://github.com/tomleejumah/Health-plus.git
cd Health-plus
bun install
```

## 2. PocketBase
Download outside the repo (Linux amd64; pick the release for your OS from pocketbase.io):
```bash
mkdir -p ~/pocketbase && cd ~/pocketbase
V=$(curl -s https://api.github.com/repos/pocketbase/pocketbase/releases/latest | grep -oP '"tag_name": "v\K[^"]+')
curl -L -o pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${V}/pocketbase_${V}_linux_amd64.zip"
unzip -o pb.zip && rm pb.zip
```
Schema + admin via CLI (no dashboard needed). Migrations live in the repo at `pocketbase/pb_migrations/`:
```bash
cp -r ~/Health-plus/pocketbase/pb_migrations ~/pocketbase/     # next to the binary
cd ~/pocketbase
./pocketbase migrate up                                         # create collections (serve also does this on start)
./pocketbase superuser upsert you@example.com 'StrongPassword'  # admin account, no browser/install link
./pocketbase serve
```
Run these from `~/pocketbase` so they use the same `pb_data/`.

Changing the schema later: edit collections in the dashboard (PocketBase auto-writes a file to
`~/pocketbase/pb_migrations/`), copy that file into `pocketbase/pb_migrations/` in the repo, and commit it.
Do not commit `*_collections_snapshot.js` files that predate the custom fields, as they can overwrite them.
Collection rules are locked to superusers: the backend logs in with `PB_ADMIN_EMAIL` / `PB_ADMIN_PASSWORD`, which must match the
superuser you create above. Keep PocketBase bound to localhost
(`./pocketbase serve --http=127.0.0.1:8090`) and never expose it directly.
Optional: configure Google OAuth (Settings -> Auth providers) and SMTP.

## 3. Environment
```bash
cp packages/backend-express/.env.example packages/backend-express/.env
cp packages/web-app/.env.example packages/web-app/.env
```
Fill in:
- backend: `DATABASE_URL_DEV` / `DATABASE_URL_PROD` (with trailing slash, e.g. `http://127.0.0.1:8090/`),
  `GOOGLE_REDIRECT_URL`, Brevo SMTP values (required: signup sends an OTP email), `PORT=3001`,
  `CORS_ORIGINS` (comma-separated web origins, e.g. `http://localhost:5173,https://your.domain`),
  `PB_ADMIN_EMAIL` / `PB_ADMIN_PASSWORD` (the PocketBase superuser from `superuser upsert`)
- web-app: `PUBLIC_VIDEOSDK_API_KEY`, `VIDEOSDK_SECRET_KEY` (from app.videosdk.live),
  `VITE_API_URL` (backend URL, e.g. `http://localhost:3001`)

`$env/static/*` and `VITE_*` values are baked in at build time, so set `.env` before `bun run build`.

## 4. Run (3 terminals)
```bash
cd ~/pocketbase && ./pocketbase serve
cd packages/backend-express && bun run dev
cd packages/web-app && bun run dev --host
```
Web: http://localhost:5173, API: http://localhost:3001.

Create the first admin: PocketBase admin UI -> `users` collection -> New record, set `role=admin`, `verified=true`, `active=true`.

## 5. Production (Debian)
- Build and run web + API: see 5a below.
- PocketBase runs as a systemd service (section 6); web and API run under pm2 (5a).
- nginx reverse proxy + `certbot --nginx`. HTTPS is required for camera/mic in video calls.
- No domain? `cloudflared tunnel --url http://localhost:3000`
- Set `CORS_ORIGINS` (backend) and `VITE_API_URL` (web-app, before build) to your public URLs.
  The backend (port 3001) must be reachable from the browser, e.g. via an nginx `/api` location or its own subdomain.
- Set `NODE_ENV=production` and `DATABASE_URL_PROD` for the backend.

### 5a. Build and run web + API (pm2)
The web-app is a SvelteKit *server* app, not static files: `/api/token` and form actions run server-side,
so it needs a Node process behind nginx. nginx only proxies to it. The API needs no build (Bun runs the TS).

One-time setup:
```bash
# in packages/web-app
bun add -D @sveltejs/adapter-node
# svelte.config.js: import adapter from '@sveltejs/adapter-node'
sudo apt install -y nodejs npm && sudo npm i -g pm2     # Node 20+ required
```

Deploy / update:
```bash
cd ~/Health-plus && git pull && bun install
# packages/backend-express/.env: NODE_ENV=production, DATABASE_URL_PROD, CORS_ORIGINS
# packages/web-app/.env: VITE_API_URL=https://api.yourdomain.com  (baked in at build)
cd packages/web-app && bun run build && cd ../..
# edit ORIGIN in ecosystem.config.cjs to your public web URL (first time)
pm2 start ecosystem.config.cjs      # first time
pm2 restart all                      # later updates
pm2 save
pm2 startup                          # first time: run the command it prints, so apps survive reboots
```
Independent restarts: `pm2 restart healthplus-web` or `pm2 restart healthplus-api`. Logs: `pm2 logs`.

## 6. PocketBase as a service (persists across reboots)
Data lives in `~/pocketbase/pb_data/` (SQLite), so it survives restarts as long as that folder is kept.
```bash
sudo tee /etc/systemd/system/pocketbase.service >/dev/null <<EOF
[Unit]
Description=PocketBase
After=network.target

[Service]
User=$USER
WorkingDirectory=/home/$USER/pocketbase
ExecStart=/home/$USER/pocketbase/pocketbase serve --http=127.0.0.1:8090
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now pocketbase
systemctl status pocketbase
```
Logs: `journalctl -u pocketbase -f`. Restart after upgrading the binary: `sudo systemctl restart pocketbase`.

Backups (`pb_data/` is everything), nightly via cron:
```bash
mkdir -p ~/backups
0 3 * * * tar czf ~/backups/pb-$(date +\%F).tgz -C ~/pocketbase pb_data && find ~/backups -mtime +14 -delete
```
PocketBase also has scheduled backups under Settings -> Backups.

## Known TODO
- Other controllers (appointments, activate/deactivate account) still use unverified `jwt.decode`;
  switch them to `utils/verifyToken.ts`.
- `getFirstListItem(`email="${email}"`)` calls are injectable; use `pb.filter('email = {:e}', { e: email })`.

## Domain & HTTPS (required for testers)
You need a domain you control (any registrar) and two DNS A records pointing to your server's public IP:
- `app.yourdomain.com` -> web (port 3000)
- `api.yourdomain.com` -> API (port 3001)

HTTPS is mandatory: browsers block camera/mic for video calls on plain HTTP. Easiest option is Caddy (automatic certificates):
```bash
sudo apt install -y caddy
sudo tee /etc/caddy/Caddyfile >/dev/null <<'CADDY'
app.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}
api.yourdomain.com {
    reverse_proxy 127.0.0.1:3001
}
CADDY
sudo systemctl reload caddy
sudo ufw allow 80,443/tcp    # only if ufw is enabled
```
Never expose PocketBase publicly. Manage it through an SSH tunnel: `ssh -L 8090:127.0.0.1:8090 user@server`, then open http://localhost:8090/_/.

Serverless hosting (e.g. Vercel) is not suitable: the API needs a long-running process (socket.io) and PocketBase needs a persistent disk.
