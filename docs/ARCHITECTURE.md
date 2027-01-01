# InvoiceChase — Architecture Notes

## Shape

Single-file web app (`../index.html`, vanilla JS, zero dependencies, no network calls).
Opens from disk (`file://`) or any static host. Chosen for the Omnica fast-stack rule:
MVP-functional now, portable into the Omnica site/repo later without a rewrite of the
domain logic.

Two script blocks:

1. **`#core-logic`** — pure functions, no DOM: money, dates, balance/status/aging,
   dashboard aggregation, template rendering, sequence scheduling, validation, CSV,
   .eml generation. Exposed as `window.InvoiceChaseCore` (and `module.exports` under
   Node). `tests/smoke.test.js` extracts this exact block from the shipped HTML and
   unit-tests it, so tests can't drift from production code.
2. **UI script** — state, `localStorage` persistence, rendering, event wiring.
   Rendering is full re-render per section (dashboard / invoices / detail / queue);
   the sequence editor re-renders only on sequence actions so unsaved edits survive
   unrelated actions (e.g. simulating a send).

## Data model (localStorage key `invoicechase-v1`)

```jsonc
{
  "version": 1,
  "demo": true,                 // true while fictional seed data is present
  "invoices": [{
    "id": "id-…", "number": "INV-1001", "client": "…", "email": "…",
    "amountCents": 85000,       // integer cents, always
    "issued": "2026-12-09", "due": "2027-01-08",   // YYYY-MM-DD
    "status": "open",           // stored: open | void only
    "notes": "…",
    "payments": [{ "id": "…", "amountCents": 25000, "date": "…", "method": "Check", "note": "" }],
    "promise": { "date": "2027-01-03", "note": "…" } // or null
  }],
  "steps": [{ "id": "step-firm-7", "name": "Firm follow-up", "tone": "firm",
              "offsetDays": 7, "subject": "…{{invoice_number}}…", "body": "…" }],
  "sentLog": [{ "invoiceId": "…", "stepId": "…", "simulated": true, "simulatedAt": "…", … }]
}
```

Key decisions:

- **Money is integer cents** everywhere; parsing rejects >2 decimals instead of
  rounding silently; formatting is manual (no locale surprises).
- **Derived, not stored, status:** paid / partially-paid / overdue are computed from
  payments + due date + today. Only `void` is a stored override. This makes
  payment recording and date changes automatically consistent everywhere.
- **Aging buckets** from days past due: ≤0 current, 1–30, 31–60, ≥61 labeled `60+`.
  Paid/void invoices have no bucket and are excluded from outstanding/aging;
  void is also excluded from collected.
- **Sequence scheduling** is a pure function: a step queues when
  `due + offsetDays <= today`, the invoice has an open balance, and no sent-log entry
  exists for that invoice+step. A **future promise-to-pay date holds** the item
  (returned separately as `held`); a past promise does not. Queue is sorted by
  trigger date. Because scheduling is derived, editing steps or recording a payment
  regenerates the queue with no stale state.
- **Simulated sending** writes a `sentLog` entry flagged `simulated: true` and
  labeled SIMULATED in the UI. Real sending (roadmap) swaps this one action for a
  provider call; the log shape already records invoice/step/subject/date.
- **Dates** are `YYYY-MM-DD` strings compared via UTC day math — no timezone drift
  in aging/scheduling. "Today" is the browser's local calendar date.
- **Seed data** is generated relative to today (offsets, not fixed dates) so every
  aging bucket and queue state is demonstrable whenever the demo is opened. All seed
  clients are fictional, use `.example` emails, and are labeled demo in the UI.
- **CSV** is hand-rolled (quoted fields, embedded commas/quotes/newlines) to stay
  dependency-free; import validates each row through the same
  `validateInvoiceInput` as the form and reports skipped rows. JSON export/import is
  the full-fidelity backup (payments, promises, steps, log included).
- **.eml drafts** sanitize CR/LF out of the subject header and carry an
  `X-InvoiceChase: draft export - not sent` header.

## Security / privacy posture (MVP)

- No network requests, no external assets, no analytics; data never leaves the browser.
- All user data is HTML-escaped before rendering (no stored-XSS via client names/notes).
- No credentials, API keys, or secrets anywhere in the package.
- localStorage is per-browser and unencrypted — fine for a demo/pilot on the owner's
  machine; the hosted roadmap (accounts + sync) must add auth, encryption in transit,
  and per-location access control before real client data moves server-side.

## Verification

`node tests/smoke.test.js` — 64 assertions over the shipped core logic (money, dates,
aging boundaries, dashboard, scheduling incl. promise holds, validation, CSV
round-trip, .eml, honest-label/no-network guards). UI behavior (forms, queue actions,
import/export) is exercised via the README demo script; there is no browser-automation
harness in this package.
