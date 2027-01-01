# InvoiceChase — React app

React + Vite build of InvoiceChase (Omnica · OmniFlow). The repo-root `index.html`
remains the static fallback; this app is the production-polish build.

```bash
npm install
npm run dev     # local dev
npm test        # unit tests: aging, totals, reminder dates (node --test)
npm run build   # production build -> dist/
```

Demo honesty: localStorage persistence, seeded demo data labeled, sending and
payments SIMULATED. Production gates: `../docs/PRODUCTION-CHECKLIST.md`.
Pricing: 14-day pilot, then $49/mo/location. Contact: asearerdev@gmail.com.
