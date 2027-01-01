# Status — InvoiceChase

- Visibility: public
- Department: OmniFlow
- Status label: **Prototype — pilot-ready demo** (2027-01-01 React build)
- React + Vite app in `react/`: invoice CRUD, clients, aging, reminder
  schedule/templates, chase workflow, payment status, dashboard, search/filter,
  localStorage persistence, validation/error/empty/loading, accessibility,
  responsive, SEO/meta, auth-ready structure.
- Verified: unit tests 7/7 (`react/tests/core.test.mjs`), static smoke tests
  64/64, `npm run build` succeeds.
- Honest labels: seeded demo data; sending and payments SIMULATED; no network
  calls; no invented customers, revenue, traction, testimonials, or compliance
  certification.
- Gates to paid production: backend/auth/DB + scheduler, email provider,
  Stripe keys/webhook test, counsel-reviewed terms — see
  `docs/PRODUCTION-CHECKLIST.md`.
