# BLOODBRIDGE

A simple website that matches blood and platelet shortages at hospitals with eligible donors.

It uses sample data stored in the browser (`localStorage`) and simulated alerts. There is no backend and no real SMS or email. Medical rules are simplified for a demo and are not clinical guidance.

## Planned features

- Donor registration
- Emergency request form
- ABO/Rh matching by component (Red Cells, Platelets, Plasma)
- Donor deferral check
- Platelet expiry countdown
- Alerts to small donor batches (5 donors) with a 72-hour cooldown
- Blood bank dashboard

## Team and folder ownership

Each member works only in their own folder. Shared files go in `shared/`.

| Folder | Owner | Contents |
|---|---|---|
| `member-a-database-matching/` | Member A | Data store, sample data, blood groups, matching engine |
| `member-b-donor-alerts/` | Member B | Donor registration, deferral check, alerts, donor inbox |
| `member-c-hospital-dashboard/` | Member C | Emergency request form, platelet expiry, dashboard |
| `shared/` | Everyone | Home page helpers, navigation, styles, date utilities |

Each folder has its own `tests/` subfolder for that member's tests.

```
BLOODBRIDGE/
├── index.html                      Home page (links, demo steps, Reset sample data)
├── package.json
├── shared/
│   ├── dates.js  nav.js  styles.css
│   └── tests/
├── member-a-database-matching/
│   ├── blood-groups.js  data-store.js  matching.js  sample-data.js
│   └── tests/
├── member-b-donor-alerts/
│   ├── register.html/.js  donor-alerts.html/.js
│   ├── alerts.js  deferral.js  donor-validation.js
│   └── tests/
└── member-c-hospital-dashboard/
    ├── request.html/.js  dashboard.html/.js
    ├── dashboard-logic.js  expiry.js  request-validation.js
    └── tests/                      (includes demo-flow.test.js, the end-to-end flow)
```

## Getting started

Requirements: [Node.js](https://nodejs.org/) 18 or newer.

1. Install dependencies: `npm install`
2. Start the site from the project root: `npm start` (same as `npx serve .`)
3. Open the address it prints (usually http://localhost:3000). Do not open the HTML files with `file://`, because browsers block JavaScript modules there. The VS Code Live Server extension also works.

Data is stored in your browser's `localStorage`. Alerts are simulated, and the medical rules are simplified demo rules, not clinical guidance.

### Demo walkthrough

1. **Home**: open the site. Sample data loads on first visit.
2. **Emergency request**: pick R-0001 from the list, or submit a new request. You will see matching stock units, compatible eligible donors (with Rh warnings for platelets), and deferred donors with their reasons.
3. **Dashboard → Send alert** on the request: simulated SMS previews go to up to 5 donors. Donors alerted in the last 72 hours are skipped. Press it again for the next batch; when nobody is left you get the cooldown message.
4. **Donor alerts**: pick an alerted donor and press Accept or Decline.
5. **Dashboard → Approve** each accepted donor. When the approved count reaches the units needed, the request becomes **Fulfilled**.
6. **Dashboard → Platelet countdown**: units with under 24 h left are highlighted in yellow. Expired units are listed separately.
7. **Home → Reset sample data** to start over.

### Run the tests

```
npm test
```

Tests use [Vitest](https://vitest.dev/) and [fast-check](https://fast-check.dev/).

## Spec

Requirements, design, and the task list are in `.kiro/specs/bloodbridge/`.
