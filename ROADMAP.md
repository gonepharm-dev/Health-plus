# Health-plus: Roadmap to production

This document lists the fixes and features needed to take the project from a demo to something real users can rely on.
It is based on a read-through of the code in this repository, not on assumptions. Items marked **tested** were reproduced
against PocketBase 0.40.6. Nothing here is implemented yet.

Priority legend: **P0** before any real user data, **P1** before a pilot, **P2** production hardening, **P3** later features.

## 0. Where the project is today

| Area | State |
|---|---|
| Signup, email OTP, login | Works end to end (backend authenticates to PocketBase as a superuser) |
| Video consultation | Works through VideoSDK, but the token endpoint is unauthenticated (see 1.2) |
| Appointments API | Exists in the backend (`/api/realtime`), **not called by the frontend** |
| Chat (socket.io) | Backend exists, **not connected from the frontend**, and has a crash bug (see 1.9) |
| Dashboards, bookings, records, messages, account pages | Static prototypes with hardcoded data |
| Timetable / availability, services, medical records, notifications | Do not exist (no schema, no API, no UI) |

## 1. P0: security and correctness fixes

### 1.0 Anyone can register as `admin`
`createUser.ts` (and `AuthController.ts`) take `role` from the request body and accept `admin`, `doctor` or `patient`.
A single `POST /users/register` with `"role": "admin"` creates an admin, who can then list and delete every user.
- Ignore `role` in public registration (always `patient`). Create doctors through an admin-approved flow (invite or verification of a licence number) and admins only through the PocketBase dashboard or CLI.
- Do not accept `active`, `verified` or any other privileged field from the body.

### 1.1 Registration and login responses leak the OTP hash
`createUser.ts` and `AuthController.ts` return the whole `users` record, and login returns `authData.record`. That includes
`hashedRandomToken` (SHA-256 of a 6-digit number, only 900,000 possibilities, reversible in milliseconds) and
`emailTokenExpiresAt`. Anyone can read the hash from the signup response, recover the OTP, and verify an email address
they do not own.
- Return an explicit allow-list (`toPublicUser(record)`: id, username, full_name, email, role, specialization, contact_number, imageUrl, verified, active). Never return a raw record.
- Marking the fields `hidden: true` does **not** help here (**tested**): hidden fields are still returned to superusers, and the backend is a superuser. The allow-list is the fix.
- Replace the plain hash with an HMAC keyed by a server secret, bind it to the user id, and limit attempts (see 1.7).

### 1.2 `/api/token` (web-app) has no authentication
`packages/web-app/src/routes/api/token/+server.ts` signs VideoSDK tokens for anyone who calls it, including `type=api`.
Anyone can use your VideoSDK account and quota.
- Require a valid user token (forward the bearer token to the backend, or verify it server-side in SvelteKit).
- Only issue an RTC token for a room the caller is a participant of; only issue `api` tokens from the backend, never to the browser.
- Add a short expiry (minutes, not 24 hours) and `roomId`-scoped permissions.

### 1.3 Unverified tokens everywhere
`protect.ts` and `profilePicture.ts` now verify tokens through PocketBase. Still on unverified `jwt.decode`:
`controllers/Appointment.ts`, `createAppointment.ts`, `singleAppointment.ts`, `updateAppointment.ts`, `deleteAppointment.ts`,
`activateAccount.ts`, `deactivateAccount.ts`, `AuthController.ts`, `middlewares/socketConfig.ts`.
- Use `req.user` set by `protect` instead of decoding again in each controller.
- `protect` must also reject inactive users (`active = false`). Today a deactivated user keeps working until their token expires.

### 1.4 Any logged-in user can list every appointment
`GET /api/realtime/` runs `getFullList` with no filter. Scope by role: patients see `patient_id = me`, doctors see
`doctor_id = me`, admins see all.

### 1.5 `PATCH /api/realtime/:id` overwrites the patient and allows mass assignment
`updateAppointment.ts` always writes `patient_id: userId`. When a doctor updates an appointment, the patient is replaced with the doctor.
Callers can also change `doctor_id`, `patient_id` and `status` freely.
- Whitelist fields per role (patient: reschedule/cancel; doctor: confirm/complete/notes). Never accept ids from the body.
- Validate status transitions (see 4.2).

### 1.6 Filter injection
`getFirstListItem(`email="${email}"`)` and `filter: `patient_id = "${userId}"``. Use `pb.filter('email = {:email}', { email })` everywhere.

### 1.7 No rate limiting or attempt limits
Nothing limits login, register, OTP verification or password reset.
- `express-rate-limit` on `/auth-with-password`, `/register`, `/request-verification`, `/confirm-*`.
- OTP: lock after 5 wrong attempts, expire after 10 minutes, 8 digits or a signed link.

### 1.8 Repository and static assets
- `packages/web-app/static/utorrent_installer.exe` is served publicly at `/utorrent_installer.exe`. Remove it (`git rm`) and purge it from history if the repo is public.
- Review the WhatsApp images in `static/` for personal content.

### 1.9 socket.io authentication is broken
`socketConfig.ts` sets `socket.data.user = authData.record`, but `getOne` returns the record itself, so `.record` is `undefined` and
`socket.data.user.username` throws inside the connection handler. It also trusts `jwt.decode`.
- Verify with `verifyToken`, set `socket.data.user = record`.
- Authorise `joinRoom`: only participants of a consultation may join its room. Today any user can join any room name.

### 1.10 Email verification is not enforced
An unverified user can log in (**tested**: login succeeds with `verified = false`). Require `verified = true` in the `users`
auth rule or check it in `loginUser.ts`.

### 1.11 Infrastructure
- `admin-health-plus.devs.surf` is publicly reachable. Keep it behind an IP allowlist or remove the public hostname and use an SSH tunnel.
- Raise the minimum TLS version on all custom hostnames from 1.0 to 1.2.
- Rotate any password that has appeared in screenshots or chats.

## 2. P0/P1: authentication and token lifecycle

| Topic | Today | Target |
|---|---|---|
| Token type | PocketBase JWT, no refresh token | Same, but use `auth-refresh` (below) |
| Expiry | PocketBase default for the `users` collection | Set an explicit duration in the collection's auth options (for example 1 day). Confirm the default in your PocketBase version |
| Refresh | Not implemented | `POST /api/collections/users/auth-refresh` (protected): `verifyToken` already calls `authRefresh`, so return the new token it produces. The frontend refreshes on app start and before expiry, and logs out on a 401 |
| Revocation | None | Changing a user's password invalidates their existing tokens. Add "log out everywhere" via password rotation. Also reject inactive users in `protect` |
| Storage | `localStorage` (readable by any XSS) | httpOnly, Secure, SameSite cookie set by the server, read in SvelteKit `hooks.server.ts` |
| Route guards | None (anyone can open `/doctor`) | `hooks.server.ts` or a `+layout.server.ts` in `(dashboard)` redirects to `/login` without a valid session, and checks `role` against the path |
| Role source | Meeting page infers role from `consultationDetails` | Always from the verified user record |
| Passwords | Reset flow exists | Enforce a minimum length and complexity, throttle resets, invalidate sessions after reset |
| Google sign-in | `authWithOAuth2` is the browser popup API and does not work in Node | Use the code-exchange flow (`authWithOAuth2Code`) on the backend, with the provider configured in PocketBase |
| Deactivate / reactivate | Inactive users cannot log in, but `/activate` needs a login, so they can never reactivate | Reactivate via an emailed link or an admin action |

Simplest robust option for a single product: proxy the API through the web origin (`/api/...` forwarded by nginx or a SvelteKit
`handle`) so cookies are first-party and CORS disappears.

## 3. API inventory

Mounted paths today: users at `/api/collections/users`, appointments at `/api/realtime`, SSE at `/api/realtime/appointments`,
`/api/v1/videoSession` (empty router). Web-app route: `/api/token`.

| Method and path | Protection today | Target / notes |
|---|---|---|
| `POST /users/register` | public | public, rate limited, allow-listed response, role always `patient` (see 1.0) |
| `POST /users/auth-with-password` | public | public, rate limited, allow-listed response |
| `POST /users/auth-with-oauth2/:code` | public | fix flow (see section 2) |
| `PATCH /users/request-verification/:emailToken` | public | rename to `POST /users/verify-email`, body `{email, code}` |
| `POST /users/confirm-verification/:token` | public | merge with the above |
| `POST /users/request-password-reset`, `/confirm-password-reset` | public | public, rate limited, same response whether or not the email exists |
| `PATCH /users/updateProfile` | protect | `PATCH /users/me` (profile fields + avatar), validate file type by content, not extension |
| `PATCH /users/deactivate`, `/activate` | protect | see section 2 |
| `GET /users/records` | protect + admin | admin only, paginated, allow-listed fields |
| `DELETE /users/records/:id` | protect + admin | admin only, soft delete, audit log |
| `GET /realtime/` | protect (returns everything) | `GET /appointments`, scoped by role (see 1.4) |
| `POST /realtime/` | protect | `POST /appointments`, validate slot availability and doctor role |
| `GET /realtime/:id` | protect (returns the caller's list, ignores `:id`) | return one appointment if the caller is a participant |
| `PATCH /realtime/:id` | protect + doctor/patient | field and transition whitelist (see 1.5) |
| `DELETE /realtime/:id` | protect + doctor/patient | cancel instead of delete |
| `GET /realtime/appointments` (SSE) | none | require auth and stream only the caller's events (not fully reviewed) |
| `GET /api/token` (web-app) | none | see 1.2 |
| `socket.io` | broken auth | see 1.9 |

Missing endpoints to add: `GET /users/me`, `POST /users/auth-refresh`, `GET /doctors` (searchable, with specialization),
`GET /doctors/:id/availability`, services, consultations (create room, join, end), medical records, notifications.

Conventions:
- Rename the `/api/realtime` mount to `/api/appointments` (it collides in name with PocketBase's own `/api/realtime`).
- Validate every body with a schema library (for example `zod`) and return one error shape: `{ status, message, errors? }`.
- Version the API (`/api/v1/...`) before external clients exist.

## 4. Fetching data (dates, bookings, lists)

### 4.1 List endpoints
`GET /api/v1/appointments?status=confirmed&from=2026-12-01&to=2026-12-31&page=1&perPage=20&sort=start_at`
- Server builds the filter with `pb.filter(...)`, never by string concatenation.
- Response: `{ items: [...], page, perPage, totalItems, totalPages }`.
- Today `singleAppointment.ts` returns the first 10 rows and a 404 when there are none. An empty list should be `200` with `items: []`.
- Use `expand` for relations (doctor and patient names) and return only allow-listed fields from the expanded records.

### 4.2 Dates and statuses
- Store timestamps as UTC (PocketBase does). Send ISO-8601 strings. Convert to the user's timezone in the UI (for example `Africa/Nairobi`) and show it explicitly.
- Replace `appointment_date` with `start_at` and `end_at` so overlaps can be detected.
- Status as a select field: `pending, confirmed, completed, cancelled, no_show`.
  Allowed transitions: `pending -> confirmed | cancelled`, `confirmed -> completed | cancelled | no_show`. Reject everything else.
- "Date booked" is the record's `created` field, and `updated` is the last change. Return both, plus `cancelled_at` and `cancel_reason`.

### 4.3 Frontend data layer
- One API client (`src/lib/api.ts` exists) with token handling, 401 handling and typed responses.
- Load data in `+page.ts` or `+page.server.ts` `load` functions, show loading and error states, replace every mock array.
- Realtime updates: either keep SSE, authenticated, or poll every N seconds.

## 5. Schema

### 5.1 Fix now (**tested** on PocketBase 0.40.6)
The `Appointments.doctor_id` and `patient_id` fields are plain `text`, so the backend's `expand: "doctor_id"` returns nothing
and `doctor` is always `null`. Make them relations to `users`. Ready-made migration (drops the old column values, so run it
before real data exists):

```js
/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const appts = app.findCollectionByNameOrId("Appointments");
  appts.fields.removeByName("doctor_id");
  appts.fields.removeByName("patient_id");
  appts.fields.add(new RelationField({ name: "doctor_id", collectionId: users.id, maxSelect: 1, required: true }));
  appts.fields.add(new RelationField({ name: "patient_id", collectionId: users.id, maxSelect: 1, required: true }));
  app.save(appts);
}, (app) => {});
```
Save it as `pocketbase/pb_migrations/<timestamp>_appointment_relations.js` with a timestamp later than the existing files.

### 5.2 New collections for the missing features

**services**: `name`, `description`, `duration_minutes`, `price` (number, optional), `active` (bool).

**doctor_profiles** (or extra fields on `users`): `user` (relation, unique), `specialization`, `bio`, `license_number`, `years_experience`, `consultation_types`, `accepting_patients`.

**availability** (the timetable): `doctor` (relation), `weekday` (0-6), `start_time`, `end_time`, `slot_minutes`, `timezone`, `active`.
**availability_exceptions**: `doctor`, `date`, `all_day` (bool), `start_time`, `end_time`, `reason` (days off, extra hours).
Open slots are computed by the backend: weekly availability minus exceptions minus existing appointments.

**appointments (v2)**: `patient` and `doctor` (relations), `service` (relation), `start_at`, `end_at`, `status` (select), `consultation_type` (select: video, chat, in_person),
`notes_patient`, `cancelled_by`, `cancelled_at`, `cancel_reason`.
Prevent double booking: unique index on `(doctor, start_at)` for active statuses, plus a check in the create endpoint.

**consultations**: `appointment` (relation, unique), `room_id`, `started_at`, `ended_at`, `doctor_notes` (visible to the doctor only), `summary_for_patient`.

**medical_records**: `patient`, `created_by` (doctor), `type` (select: note, lab, prescription, imaging), `title`, `body`, `file` (**protected** file field), `visibility`.
Protected files need a short-lived file token; never expose them as public URLs.

**chat_messages (v2)**: `consultation` (relation, replaces free-text `room`), `sender` (relation), `text`, `read_at`.

**notifications**: `user`, `type`, `title`, `body`, `read_at`, `link`.

**audit_log** (append-only): `actor`, `action`, `target_type`, `target_id`, `ip`, `at`. Record reads of medical records, role changes, deletions and logins.

### 5.3 Access model
The backend authenticates as a superuser, so every authorisation check lives in Express. Keep PocketBase collection rules locked (they are
superuser-only today) and treat the backend as the only gatekeeper. If you ever expose PocketBase to browsers, write real rules first.

## 6. P1: frontend

- Wire login, signup, dashboards, bookings, appointments, records, messages and account to real endpoints (one flow at a time, appointments first).
- Move `/account`, `/bookings`, `/messages`, `/records` under `(auth)/(dashboard)/patient/...` and `.../doctor/...` so they keep the dashboard shell and the sidebar links match real routes.
- Booking flow: choose service -> choose doctor -> pick a slot from `availability` -> confirm. Show the timetable as a week view.
- Doctor timetable editor: weekly hours, days off, slot length.
- Notifications bell, empty states, loading skeletons, error boundaries, a 404 page.
- Delete dead code (`routes/api/auth.ts`, unused imports, the `handleLogout` stub).
- Fix the Svelte build warnings (self-closing tags, buttons without labels, labels without controls), and split the ~800 kB client chunk with dynamic imports.
- Accessibility pass (keyboard navigation, contrast, focus states, aria labels).

## 7. P1: video consultation

- One VideoSDK room per consultation, created by the backend when an appointment is confirmed. The room id is stored on the consultation.
- Join window rule (for example 10 minutes before `start_at` to 30 minutes after `end_at`), enforced by the backend before issuing a token.
- Role comes from the logged-in user, not from page state.
- Ending the call marks the consultation completed and the appointment `completed`.
- Decide recording policy and consent before enabling any recording.

## 8. P2: operations

- **CI**: typecheck, lint and build on every push (`bunx tsc --noEmit`, `bun run check`, `bun run build`).
- **Tests**: API tests against a throwaway PocketBase (migrations applied, one test per endpoint and per role), plus a few end-to-end tests for signup -> verify -> login -> book.
- **Environments**: a separate staging server, separate PocketBase data, separate VideoSDK and Brevo keys.
- **Backups**: nightly archive of `pb_data/` (documented), **plus a tested restore** and offsite copy.
- **Monitoring**: uptime check on the web and API, `pm2` logs shipped somewhere, error tracking (Sentry or similar), disk and memory alerts.
- **Logging**: structured logs (for example `pino`), never log tokens, passwords, OTPs or medical content.
- **Secrets**: keep `.env` out of git (done), rotate secrets on a schedule, one account per person for admin access.
- **Dependencies**: `bun audit` or equivalent in CI, pin critical packages (for example `@sveltejs/adapter-node` is pinned to `5.5.8` for SvelteKit 2).
- **Deploy**: a script or CI job that builds the web app, copies it, restarts pm2, and checks health. Add a `/health` endpoint to the API.
- **Hardening**: security headers on the web app (CSP), request body size limits, `trust proxy` configured correctly behind nginx and Cloudflare.

## 9. Privacy and compliance

This app handles health data, so plan for it from the start. This is a checklist, not legal advice; confirm requirements with a
qualified person for your jurisdiction (for example the Kenya Data Protection Act, 2019, and HIPAA or GDPR if you serve those users).
- Terms, privacy policy, and explicit consent for processing and for video consultation.
- Data minimisation, retention periods, a way to export and delete a user's data.
- Audit log of who accessed which record (see the `audit_log` collection).
- Encryption in transit (done through Cloudflare/HTTPS) and at rest (full-disk encryption on the server), restricted server access, and a breach response plan.
- Data processing agreements with VideoSDK, Brevo and Cloudflare.

## 10. Suggested order of work

1. **Week 1 (P0)**: sections 1.0-1.10 (response allow-lists, authenticate `/api/token`, verified tokens everywhere, role-scoped appointment queries, rate limits, remove the `.exe`).
2. **Week 2**: token lifecycle and route guards (section 2), schema fix (5.1), `GET /users/me`, `auth-refresh`.
3. **Week 3-4**: appointments v2 and availability (5.2), list endpoint conventions (4.1), wire the dashboards and booking flow.
4. **Week 5**: consultations and the video flow rules (section 7), notifications.
5. **Week 6+**: medical records, chat, audit log, CI/tests/monitoring (section 8), compliance review (section 9).
