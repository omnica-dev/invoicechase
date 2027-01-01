# InvoiceChase

![Preview](docs/preview.svg)

> Part of **Omnica** by Alonza Searer — *omni: we can build anything.*
> Department: **OmniFlow** · Status: **Prototype — pilot-ready demo** · Visibility: **public**

Invoice follow-up prototype: polite, persistent chasing so invoices stop going stale.

## Features

- Invoice CRUD, clients, due dates, aging buckets (current / 1–30 / 31–60 / 60+)
- Reminder schedule + editable templates, chase queue, promise-to-pay holds
- Payment recording/status, dashboard metrics, search/filter/sort, CSV import/export
- React + Vite app in `react/` (auth-ready structure, localStorage demo persistence)
- Static single-file fallback in repo root; sending/payments simulated and labeled

## Status & honest labels

This repository is labeled **Prototype**. Prototype/Demo/simulated
behavior means exactly that: demo data is labeled, sending/payments/AI
are simulated where noted, and nothing here claims customers, revenue,
traction, testimonials, or compliance certification. Compliance wording
is "compliance-ready / HIPAA-aligned" where applicable — never
"HIPAA certified."

Code was copied from existing Omnica packages for this GitHub repackage.

## Tech stack

React + Vite (`react/`, unit-tested core logic) with a static HTML/CSS/JS fallback.

## Quick start

Static fallback: open `index.html` in a browser.
React app: `cd react && npm install && npm run dev` · tests: `npm test` · build: `npm run build`.

## Pricing

14-day pilot, then **$49/mo per location**. Start a pilot: asearerdev@gmail.com.
Production gates (backend/auth/DB, email provider, Stripe, counsel):
`docs/PRODUCTION-CHECKLIST.md`.

## Usage

Start from the quick start above, then see `docs/STATUS.md` and any
source documentation under `docs/` (including `docs/SOURCE-README.md`
where the original package README was preserved).

## Project structure

- `.gitignore`
- `LICENSE-GUIDANCE.md`
- `docs/`
- `index.html`
- `tests/`
- `README.md` — this file
- `docs/STATUS.md` — status and honest-label notes
- `LICENSE-GUIDANCE.md` — license choice still needed (see below)

## Roadmap

- Verify run/build on the owner host and fix any environment gaps.
- Pilot with a real user only after scrub checklist passes.
- Promote status label only when the work demonstrably earns it.

## Contributing

This is an Omnica company repository. Issues and suggestions are welcome
via the contact below; please do not submit secrets, customer data, or
private links in issues or pull requests. Defensive/authorized use only
for security tooling.

## License

No license chosen yet — see `LICENSE-GUIDANCE.md`. All rights reserved
until the owner adds a LICENSE file.

## Contact

- Email: asearerdev@gmail.com
- CodePen: https://codepen.io/asearer
- GitHub: https://github.com/omnica-dev · https://github.com/asearer-dev · https://github.com/asearer
- Pricing in the open: landing pages $249, sites from $499, Care Plans
  from $49/mo, tool pilots 14 days then $49/mo/location.
  Don't see what you need? Ask us.
