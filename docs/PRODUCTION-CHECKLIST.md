# InvoiceChase — Production Checklist & Gates

Status today: **pilot-ready demo** (React+Vite in `react/`, static fallback in repo root).
Sending and payments are **simulated and labeled**; data lives in browser localStorage.
No customers, revenue, or traction are claimed.

## Done in this build
- [x] Invoice CRUD, clients, due dates, aging buckets (current / 1–30 / 31–60 / 60+)
- [x] Reminder schedule + editable templates, chase queue, promise-to-pay holds
- [x] Payment recording + status (open/overdue/partial/paid/void), dashboard metrics
- [x] Search/filter/sort, CSV import/export, .eml draft download
- [x] Validation, error/empty/loading states, accessibility, responsive, SEO/meta
- [x] Auth-ready structure (`react/src/auth.js`) + repository data layer (`react/src/api.js`)
- [x] Unit tests (aging, totals, reminder dates) + production build verified
- [x] Pricing CTA: 14-day pilot, then $49/mo/location · contact asearerdev@gmail.com

## Gates before charging / real customer data (owner decisions)
1. **Backend + auth + DB** — deploy shared Omnica backend; real accounts, per-location
   data isolation, server-side reminder scheduler (cron/queue), backups, audit log.
   Swap the localStorage adapter in `react/src/api.js` for API calls; wire `auth.js`
   to the chosen auth provider. Never store credentials client-side.
2. **Email provider** — choose provider (e.g. transactional email service), verify
   sending domain (SPF/DKIM/DMARC), bounce/complaint handling, unsubscribe/opt-out,
   rate limits. Until then sending stays simulated.
3. **Stripe** — link owner Stripe account, add keys as server env vars only
   (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`; publishable key client-side),
   test checkout + webhook end-to-end. Inline server-side pricing — do **not**
   create Stripe Dashboard products. Payment links for client invoices optional.
4. **Counsel** — terms of service, privacy policy, reminder-content review
   (debt-collection rules vary; keep tone polite/factual), data-retention policy.
5. **Ops** — custom domain + HTTPS, error monitoring, analytics, uptime check,
   support inbox process, license choice (see `LICENSE-GUIDANCE.md`).
6. **Pilot** — one friendly pilot location on the 14-day pilot; verify reminder
   deliverability and scheduler timing before wider rollout.
