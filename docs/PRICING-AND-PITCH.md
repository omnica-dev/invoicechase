# InvoiceChase — Pricing & Pitch (hypothesis)

> **Status:** MVP demo build. No customers, no traction, no revenue are claimed anywhere
> in this package. All pricing below is a **hypothesis to test**, consistent with
> Omnica's published tools pricing (14-day free pilot, then $49/mo/location).

## Who pays

Owner-operators and small teams (roughly 1–25 people) who invoice other businesses or
consumers on terms and currently chase payment by memory, sticky note, or spreadsheet:
trades and home-services, agencies/freelancers, clinics and studios, B2B suppliers,
landscapers, repair shops. The buyer is the owner or office manager who feels the
cash-flow squeeze when invoices age — not an accounting department (they already have
an ERP/AR suite).

## The pain

- Invoices get forgotten once the job is done; follow-up happens late, inconsistently,
  or not at all — and late follow-up is what turns "current" into 60+ days.
- Owners hate the awkward chase, so reminders skew too soft or come in one angry burst.
- Nobody can answer "how much is owed, by whom, how late, and what did they promise?"
  without digging through email and spreadsheets.
- Existing AR tools are priced/built for finance teams, or bolted onto accounting
  suites the business doesn't use.

InvoiceChase's wedge: one screen for outstanding/overdue/aging, a pre-written
friendly → firm → final sequence on an editable schedule, a daily send queue, and
promise-to-pay tracking that pauses chasing when a client commits to a date.

## The offer

**Front door (fast, low-risk):**

1. **14-day free pilot** — load real open invoices (CSV import), run the sequence,
   work the queue daily. In this MVP, messages go out via copy-paste or .eml draft
   from the owner's own mailbox (sending is simulated in-app — see honest limits).
2. Optional paid setup as a one-off front door, in line with Omnica's ladder:
   import + sequence customization done-for-you (price to test, e.g. $99–$199,
   creditable toward the first months).

**Recurring (the business):**

- **$49/mo per location** after the pilot (hypothesis). One location = one business
  location's invoice book and sequence. Cancel anytime; export your data (CSV/JSON)
  whenever — no lock-in story needed.
- Expansion paths to test later: multi-location rollup, additional seats, SMS channel,
  payment-link add-on. None are built or priced yet.

**Why this price shape:** it matches Omnica's published tools plan, keeps the
"no secrets, no surprises" promise (one flat number, pilot first), and only needs to
recover one or two late invoices a month to pay for itself — the pitch math the owner
can verify during the pilot.

## Pitch (30 seconds)

> "You did the work; getting paid shouldn't be a second job. InvoiceChase shows every
> open invoice by how late it is, lines up polite-to-firm reminders on a schedule you
> control, and tracks what each client promised. Fourteen days free with your real
> invoices — if it doesn't surface money you're owed, don't pay. After that it's a
> flat $49 a month per location, no surprises."

Demo with the script in `../README.md`; always disclose the simulated sending and
fictional seed data during the demo.

## Honest limits (say these out loud)

- **Sending is simulated in this MVP.** No email/SMS is sent by the app; the queue
  produces copy-ready text and .eml drafts you send yourself. Do not sell "automatic
  reminders" until real sending ships.
- **No payment processing.** Payments are records you enter; there are no payment
  links, card/ACH collection, or reconciliation.
- **Single-user, browser-local storage.** No accounts, cloud sync, team seats, or
  accounting integration (CSV in/out only). Backups are manual JSON exports.
- **Not collections software.** No credit reporting, late-fee calculation, or legal
  escalation; the "final notice" is a template, not a legal instrument.
- Pricing, pilot conversion, and willingness-to-pay are **untested hypotheses**;
  there are no customers or results to cite.

## Roadmap (in dependency order)

1. **Real email via the client's own provider** — connect the business's mailbox
   (e.g. Google/Microsoft OAuth or SMTP credentials they control) so approved queue
   items actually send from their address, with reply/bounce handling and an audit log.
   Keep a human-approve step before anything sends.
2. **Accounts + hosted sync** — multi-device, backups, seats/roles per location
   (prerequisite for charging recurring with confidence).
3. **Payment links** — Stripe payment links on reminders (client's own Stripe account),
   auto-recording successful payments against the invoice.
4. **Accounting sync** — QuickBooks/Xero invoice import and payment write-back;
   CSV remains the fallback.
5. **SMS channel + late-fee/statement options** — only with clear consent/opt-out
   handling and per-message cost pass-through spelled out in pricing.

Each step keeps the same rule: label what's live vs. simulated, publish the price,
and never claim traction that doesn't exist.
