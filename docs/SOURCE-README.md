# InvoiceChase (OmniFlow)

Accounts-receivable / payment follow-up automation for small businesses: track invoices,
see aging at a glance, work a friendly → firm → final follow-up sequence, record payments
and promises to pay, and export drafts to send from your own mailbox.

> **Honest demo labels:** this MVP build **simulates sending** (no email or SMS ever leaves
> the page), **processes no payments**, and ships with **fictional demo clients/invoices**.
> To actually contact a client today, use **Copy message** or **Download .eml draft** in the
> send queue and send it from your own email account.

## Run it

No build step, no dependencies, no server required:

- **From disk:** open `index.html` in any modern browser.
- **Or serve it:** `python3 -m http.server 8000` in this folder, then visit
  `http://localhost:8000`.

Data persists in the browser's `localStorage` (key `invoicechase-v1`). Use
**Export full backup (JSON)** to move data between browsers/machines, and
**Export invoices CSV** for spreadsheets/accounting handoff.

## What works

- **Invoices** — client, email, amount, issued/due dates, notes, open/void record status.
  Paid / partially-paid / overdue are derived from payments + due date, never hand-set.
  Validation: required fields, email shape, amount > $0 with ≤2 decimals, due ≥ issued,
  duplicate invoice numbers rejected.
- **Aging buckets** — current / 1–30 / 31–60 / 60+ days past due, with totals and counts.
- **Dashboard** — outstanding, overdue (amount + count), collected (recorded payments),
  follow-ups due now.
- **Follow-up sequence** — editable steps (name, tone friendly/firm/final, offset days
  relative to due date — negative = before due, subject, body). Placeholders:
  `{{client}} {{invoice_number}} {{amount_due}} {{amount}} {{due_date}} {{days_overdue}}`.
  Default: −3d friendly heads-up → due today → +7d firm → +21d second notice → +45d final.
- **Send queue** — auto-generated for open balances whose trigger date has arrived and
  that haven't already had that step sent. Per item: preview, **Simulate send** (writes a
  clearly-labeled SIMULATED log entry only), **Copy message**, **Download .eml draft**.
  A future promise-to-pay date holds that invoice's follow-ups (shown in a Held section).
- **Payments** — record partial/full payments (amount, date, method label, note);
  overpayment and non-positive amounts are rejected; balance/status update immediately.
  Recording only — no card/ACH processing.
- **Promise to pay** — date + note per invoice; passed promise dates are flagged.
- **Search/filter** — by client, invoice #, email, notes; filter by status and aging bucket.
- **CSV import/export** — `number,client,email,amount,issued,due,status,notes`;
  import adds valid rows and reports skipped rows by number and reason.
- **JSON backup import/export**, reset-to-demo, clear-all (both confirmed).
- Money is stored as integer cents end-to-end (no float rounding). Accessible labels,
  focus states, live-region toasts, mobile-responsive layout.

## Demo script (2 minutes)

1. Open `index.html`. The dashboard shows outstanding/overdue/collected and the four
   aging buckets from the fictional seed data (dates are generated relative to today,
   so buckets always populate).
2. In **Invoices**, search `Harbor` (45 days overdue) or filter Aging = `60+`
   (Juniper Yoga Studio). Click **View** on Bright Path Tutoring: it's partially paid
   with a promise to pay — note its follow-ups are **Held** in the queue.
3. In the **send queue**, expand a message preview, then **Copy message** or
   **Download .eml draft**. Click **Simulate send** on one item and point at the
   SIMULATED log entry — nothing was emailed.
4. **View** Rivera Landscaping, record a partial payment, and watch the balance,
   status pill, dashboard, and aging update. Try recording more than the balance —
   it's rejected.
5. Edit the **follow-up sequence** (e.g. change the firm step from +7 to +5 days),
   **Save sequence**, and watch the queue regenerate.
6. **Export invoices CSV**, then re-import it to see duplicate-number rows reported
   and skipped. **Reset to demo data** restores the seed.

## Tests

```bash
node tests/smoke.test.js
```

64 assertions, 0 failures at delivery: cents-safe money parsing/formatting, date math,
derived status, aging-bucket boundaries (0/1/30/31/60/61 days), dashboard totals,
sequence scheduling (trigger arrival, already-sent exclusion, promise holds, paid/void
exclusion, custom offsets), template rendering, invoice/payment validation, CSV
round-trip with quoted fields, .eml header sanitization, and honest-label/no-network
guards on the shipped HTML. The tests extract the pure core-logic script from
`index.html`, so they exercise the exact code the app runs.

## Limits (by design in this MVP)

- Sending is simulated; real email/SMS is roadmap (see `docs/PRICING-AND-PITCH.md`).
- No payment processing or payment links; payments are records you enter.
- Single-user, single-browser storage (localStorage) — no accounts, sync, or multi-seat.
- No accounting-system integration; CSV is the interchange format.

See `docs/ARCHITECTURE.md` for design notes and `docs/PRICING-AND-PITCH.md` for the
offer/pricing hypothesis.
