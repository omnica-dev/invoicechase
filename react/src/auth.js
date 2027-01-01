/* Auth-ready structure. Demo mode today: a local, clearly-labeled demo session.
   Production gate: replace `getSession` with the real provider (e.g. hosted auth
   issuing a JWT the backend verifies) — the UI only depends on this shape:
   { user: { id, email, name } | null, mode: 'demo' | 'live' }.
   No credentials are collected or stored by this demo. */
export function getSession() {
  return { user: { id: 'demo-user', email: null, name: 'Demo workspace' }, mode: 'demo' };
}
export const AUTH_GATE = 'Backend + auth provider not connected yet — see docs/PRODUCTION-CHECKLIST.md';
