/* Data layer (repository pattern). Today: localStorage adapter, demo data labeled.
   Production gate: implement the same interface against the Omnica backend
   (auth + DB) and swap `repository` — UI code does not change.
   Sending and payments are SIMULATED here; no network calls are made. */
const KEY = 'invoicechase:v1';
export const emptyState = () => ({ invoices: [], steps: null, sentLog: [], activity: [], seeded: false });
export const repository = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.invoices)) return null;
      return { ...emptyState(), ...parsed };
    } catch { return null; }
  },
  save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch { return false; }
  },
  clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
};
/* Simulated send — records intent only. Production: POST to backend, which
   sends via the configured email provider and schedules follow-ups server-side. */
export async function simulateSend() {
  await new Promise((r) => setTimeout(r, 250));
  return { ok: true, simulated: true };
}
