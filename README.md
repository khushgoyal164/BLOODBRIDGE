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
├── index.html                      (home page, added later)
├── package.json
├── shared/
│   └── tests/
├── member-a-database-matching/
│   └── tests/
├── member-b-donor-alerts/
│   └── tests/
└── member-c-hospital-dashboard/
    └── tests/
```

## Getting started

Requirements: [Node.js](https://nodejs.org/) 18 or newer.

```
npm install
```

### Run the website

The site uses JavaScript modules, which browsers block when you open an HTML file directly. Serve the folder with a static server:

```
npm start
```

Then open the address it prints (usually http://localhost:3000). The VS Code Live Server extension also works.

### Run the tests

```
npm test
```

Tests use [Vitest](https://vitest.dev/) and [fast-check](https://fast-check.dev/).

## Spec

Requirements, design, and the task list are in `.kiro/specs/bloodbridge/`.
