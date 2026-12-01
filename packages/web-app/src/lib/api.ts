import { browser } from '$app/environment';

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '');

export const auth = {
  get token(): string | null {
    return browser ? localStorage.getItem('token') : null;
  },
  get user(): any {
    if (!browser) return null;
    try { return JSON.parse(localStorage.getItem('user') ?? 'null'); } catch { return null; }
  },
  set(token: string, user: unknown) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};

export async function api<T = any>(path: string, opts: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    opts.body = JSON.stringify(opts.json);
  }
  const token = auth.token;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data as T;
}
