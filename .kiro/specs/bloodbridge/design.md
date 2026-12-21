# Design Document

## Overview

BLOODBRIDGE is a static website built with plain HTML, CSS, and JavaScript ES modules. There is no backend. All data lives in the browser's `localStorage`, seeded from sample data on first load. Alerts are simulated: they are stored as records and shown as on-screen message previews.

### Key Decisions

| Decision | Choice | Reason |
|---|---|---|
| Stack | Vanilla HTML/CSS/JS (ES modules) | Keeps it simple; no framework or build step for a 3-person student team. |
| Storage | `localStorage` behind a small Data_Store module with an injectable storage adapter | Survives reloads (Req 2.4) and can be tested in Node with an in-memory adapter. |
| Logic vs. UI | Every rule lives in a pure function that takes `now` as a parameter; page scripts only read the form, call the logic, and render | Pure functions are easy to test and keep members' work independent. |
| Folder ownership | `member-a-database-matching/`, `member-b-donor-alerts/`, `member-c-hospital-dashboard/`, plus `shared/` | Matches Req 1.1–1.4. Members import each other's modules only through the public functions listed below. |
| Testing | Vitest + fast-check, run with `npx vitest --run` | fast-check is the standard property-based testing library for JavaScript. |
| Serving | Any static server (`npx serve .` or the VS Code Live Server extension) | Browsers block ES modules opened from `file://`. |
| Shelf lives | Red_Cells 42 days, Platelets 5 days (Req glossary), Plasma 365 days | Req 6.10 needs an expiry for every component; 42 and 365 days are common simplified values. |

Medical rules are simplified for a demo and are not clinical guidance.

## Architecture

```mermaid
flowchart LR
  subgraph Shared["shared/"]
    IDX[index.html]
    NAV[nav.js + styles.css]
    DT[dates.js]
  end
  subgraph A["member-a-database-matching/"]
    BG[blood-groups.js]
    DS[data-store.js]
    SD[sample-data.js]
    ME[matching.js]
  end
  subgraph B["member-b-donor-alerts/"]
    REG[register.html + register.js]
    DV[donor-validation.js]
    DC[deferral.js]
    AL[alerts.js]
    INB[donor-alerts.html + donor-alerts.js]
  end
  subgraph C["member-c-hospital-dashboard/"]
    REQ[request.html + request.js]
    RV[request-validation.js]
    EX[expiry.js]
    DBL[dashboard-logic.js]
    DASH[dashboard.html + dashboard.js]
  end
  LS[(localStorage)]

  DS --> LS
  SD --> DS
  ME --> BG
  ME --> DC
  ME --> EX
  REG --> DV --> DS
  REG --> DC
  INB --> AL
  AL --> DS
  REQ --> RV
  REQ --> ME
  DASH --> DBL
  DASH --> EX
  DASH --> AL
  DBL --> DS
```

Dependency direction: page scripts depend on logic modules; logic modules depend on `blood-groups.js` and `shared/dates.js`. Only `data-store.js` touches storage. `matching.js` (A) calls `checkDeferral` (B) and `getExpiry` (C) so each member owns their own rule.

### Main Flow: Emergency Request to Alerts

```mermaid
sequenceDiagram
  participant H as Hospital staff
  participant RF as Request_Form (C)
  participant ME as Matching_Engine (A)
  participant DS as Data_Store (A)
  participant D as Dashboard (C)
  participant AS as Alert_Service (B)
  participant DN as Donor (B inbox)
  H->>RF: submit request
  RF->>DS: addRequest (status Open)
  RF->>ME: matchDonors + matchInventory
  ME-->>RF: ranked donors + units
  D->>AS: sendAlertBatch(requestId)
  AS->>ME: matchDonors
  AS->>DS: add up to 5 Simulated_Alerts
  AS-->>D: message previews
  DN->>AS: respond Accept/Decline
  AS->>DS: save response, maybe set Fulfilled
```

## Components and Interfaces

All dates are ISO 8601 strings in storage and `Date` objects inside functions. `now` is always a parameter so tests control time.

### Shared (`shared/`)

- `index.html`: home page with links to every page and a "Reset sample data" button (Req 2.5).
- `nav.js`: `renderNav(activePage)` inserts the top navigation bar.
- `styles.css`: shared styles, including `.warning`, `.shortage`, `.expired` classes.
- `dates.js`:
  - `addDays(date, n): Date`
  - `addHours(date, n): Date`
  - `daysBetween(earlier, later): number` (whole days, UTC based)
  - `ageInYears(dob, onDate): number` (calendar age)

### Member A: Database and Matching (`member-a-database-matching/`)

**`blood-groups.js`**
- `BLOOD_GROUPS = ['A+','A-','B+','B-','AB+','AB-','O+','O-']`
- `COMPONENTS = ['Red_Cells','Platelets','Plasma']`
- `parseGroup(group): { abo: 'A'|'B'|'AB'|'O', rh: '+'|'-' }`
- `antigens(abo): Set<'A'|'B'>` (`O` → empty set, `AB` → {A, B})
- `isCompatible(donorGroup, patientGroup, component): boolean`
  - Red_Cells: `antigens(donor) ⊆ antigens(patient)` AND (`patient.rh === '+'` OR `donor.rh === '-'`) (Req 6.1–6.3)
  - Plasma: `antigens(patient) ⊆ antigens(donor)`, Rh ignored (Req 6.4)
  - Platelets: same ABO rule as Plasma, Rh ignored for compatibility (Req 6.5)

**`data-store.js`**
- `createStore(storage = window.localStorage, now = new Date()): Store`
- `Store.load(): State` — reads key `bloodbridge.v1`; if missing, seeds from `buildSampleData(now)` and saves (Req 2.1–2.3)
- `Store.save(state)`, `Store.reset(now)` (Req 2.4, 2.5)
- `Store.addDonor(donor) → donor with id`, `Store.addRequest(req) → request with id`
- `Store.addAlerts(alerts)`, `Store.updateAlert(id, patch)`, `Store.updateRequest(id, patch)`
- `Store.findDonorByPhone(phone)`
- `nextId(prefix, existingItems): string` — e.g. `D-0021`, `R-0004`, `AL-0103`; always one more than the highest existing number, so IDs are unique (Req 3.2, 5.2)
- `serialize(state): string` / `deserialize(text): State` (JSON with ISO dates)

**`sample-data.js`**
- `buildSampleData(now): State` — 24 donors (3 per Blood_Group, mixing eligible and deferred cases), inventory for every Blood_Group/Component with a few shortages, 3 platelet units at ~12 h, ~60 h, and expired, and 3 Emergency_Requests (one per Urgency_Level). Dates are computed relative to `now` so the demo always has a unit expiring within 24 hours.

**`matching.js`**
- `matchDonors(request, donors, now): RankedDonor[]` where `RankedDonor = { donor, rank, warning: string|null }` (Req 6.6–6.9, 6.11)
- `matchInventory(request, units, now): Unit[]` — compatible, not expired, sorted by expiry ascending (Req 6.10)
- `donorRankKey(donorGroup, patientGroup, component): number[]` — sort key, lower is better:
  1. `0` if donor group equals patient group, else `1` (Req 6.8)
  2. Platelets only: `0` if ABO identical, else `1` (Req 6.6)
  3. Platelets with Rh negative patient only: `0` if donor is Rh negative, else `1` (Req 6.7)
  4. Tiebreak: donor ID ascending (deterministic order)

  Because key 2 comes before key 3, an O+ donor ranks before an A- donor for an O- platelet patient. This is what "within the same ABO ranking group" in Req 6.7 means.

### Member B: Donor Side and Alerts (`member-b-donor-alerts/`)

**`register.html` / `register.js`**: registration form (Req 3.1). On submit: `validateDonor` → duplicate phone check → `Store.addDonor` → show donor ID and `checkAllComponents` result (Req 3.2–3.6).

**`donor-validation.js`**
- `validateDonor(form, existingDonors): { valid: boolean, errors: { [field]: string } }`
- Required fields: name, phone, city, dob, weightKg, hemoglobin, bloodGroup. Last donation dates and tattoo date are optional (blank = never). The illness flag is a checkbox.
- Errors: `"Required"` for blank fields (Req 3.4), `"Invalid blood group"` (Req 3.5), `"Phone number already registered"` (Req 3.6).

**`deferral.js`**
- `checkDeferral(donor, component, now): DeferralResult` (Req 4.1–4.10)
- `checkAllComponents(donor, now): { [component]: DeferralResult }`
- `DeferralResult = { eligible: boolean, reasons: { code, message, until: Date|null }[], until: Date|null }`

| Rule | Condition | Message | `until` |
|---|---|---|---|
| AGE | age < 18 or age > 65 | "age out of range" | null |
| WEIGHT | weightKg < 50 | "weight below 50 kg" | null |
| HB | hemoglobin < 12.5 | "low hemoglobin" | null |
| TATTOO | tattooDate and daysBetween(tattooDate, now) < 90 | "recent tattoo or piercing" | tattooDate + 90 d |
| ILLNESS | illness flag true | "current illness or antibiotics" | null |
| INTERVAL | last donation of this component and days since < 56 / 7 / 28 | "donation interval not met" | last + 56 / 7 / 28 d |

  `eligible = reasons.length === 0` (Req 4.9). `until` is the latest `until` among reasons that have one, or `null` when none have one (Req 4.10). A reason with `until: null` means "until the condition changes".

**`alerts.js`**
- `BATCH_SIZE = 5`, `COOLDOWN_HOURS = 72`
- `selectBatch(rankedDonors, alerts, requestId, now): Donor[]` — walks the ranked list in order and takes up to 5 donors who have no alert with `sentAt > now − 72h` and no alert for `requestId` (Req 8.1–8.3)
- `buildAlerts(batch, request, now, existingAlerts): Alert[]` — one alert per donor (Req 8.4)
- `sendAlertBatch(store, requestId, now): { alerts: Alert[], message: string|null }` — runs match → select → build → save; returns `"No eligible donors available; try again after cooldown"` when the batch is empty (Req 8.5, 8.6)
- `applyResponse(alert, response, now): Alert` (Req 8.7)
- `computeRequestStatus(request, alerts): 'Open'|'Fulfilled'` — `Fulfilled` when alerts for the request with `response === 'Accept'` and `approved === true` ≥ `request.units` (Req 8.8)
- `respondToAlert(store, alertId, response, now): Alert` — applies the response, saves the alert, recomputes and saves the request status (Req 8.7, 8.8). A Decline clears any approval.
- `approveAlert(store, alertId, now): { alert, requestStatus }` — blood bank officer approval; only for alerts with response `Accept` (throws otherwise); sets `approved: true`, `approvedAt`, then recomputes and saves the request status (Req 8.8, 8.9)
- `formatPreview(alert, donor): string` — e.g. "BLOODBRIDGE: Hi Amina, City Hospital urgently needs O- Platelets. Reply ACCEPT or DECLINE."

**`donor-alerts.html` / `donor-alerts.js`**: donor inbox. Pick a donor ID, see their Simulated_Alerts, click Accept or Decline (Req 8.7). After a response, the request status is recomputed and saved (Req 8.8).

### Member C: Hospital Side and Dashboard (`member-c-hospital-dashboard/`)

**`request.html` / `request.js`**: emergency request form (Req 5.1). On submit: `validateRequest` → `Store.addRequest` with status `Open` and `createdAt = now` → show `matchInventory` and `matchDonors` results with warnings (Req 5.2, 5.3).

**`request-validation.js`**
- `validateRequest(form): { valid, errors }` — all fields required (Req 5.5); `units` must be an integer from 1 to 10 (Req 5.4); `patientGroup` in `BLOOD_GROUPS`; `component` in `COMPONENTS`; `urgency` in `['Critical','Urgent','Routine']`.

**`expiry.js`**
- `SHELF_LIFE_HOURS = { Red_Cells: 42*24, Platelets: 120, Plasma: 365*24 }`
- `getExpiry(unit): Date` — `collectedAt + SHELF_LIFE_HOURS[component]` (Req 7.1)
- `getStatus(unit, now): 'OK'|'Warning'|'Expired'` — `Expired` when remaining ≤ 0, `Warning` when remaining < 24 h, else `OK` (Req 7.3, 7.4)
- `formatRemaining(ms): { days, hours, minutes, text }` — based on `floor(ms / 60000)` total minutes; `text` like `"2d 05h 13m"` (Req 7.2)

**`dashboard-logic.js`**
- `countInventory(units, now): { [group]: { [component]: { count, shortage } } }` — counts non-expired units; `shortage = count < 3` (Req 9.1, 9.2)
- `sortOpenRequests(requests): Request[]` — only `Open`, by urgency rank (Critical 0, Urgent 1, Routine 2), then `createdAt` ascending (Req 9.3)
- `recentAlerts(alerts, limit = 20): Alert[]` — by `sentAt` descending, first 20 (Req 9.6)
- `splitPlatelets(units, now): { available, expired }` (Req 7.5)

**`dashboard.html` / `dashboard.js`**: renders the inventory table with `.shortage` cells, open requests with a "Send alert" button per row that calls `sendAlertBatch` and shows message previews (Req 9.4, 8.5), platelet countdown with `.warning` rows and a separate expired list, refreshed by `setInterval` every 30 seconds (Req 7.2, 7.5, 9.5), recent alerts table (Req 9.6), and a "Reload" button that re-reads the store (Req 9.7).

## Data Models

```js
// Stored under localStorage key "bloodbridge.v1"
State = { donors: Donor[], requests: Request[], inventory: Unit[], alerts: Alert[] }

Donor = {
  id: "D-0001", name, phone, city,
  dob: "1995-04-12", weightKg: 62, hemoglobin: 13.4,
  bloodGroup: "O-",
  lastDonation: { Red_Cells: "2026-10-01" | null, Platelets: null, Plasma: null },
  tattooDate: null | "2026-11-20",
  illness: false,
  createdAt: "2026-12-21T09:00:00.000Z"
}

Request = {
  id: "R-0001", hospital: "City Hospital", patientGroup: "AB-",
  component: "Platelets", units: 2, urgency: "Critical",
  phone, status: "Open" | "Fulfilled", createdAt
}

Unit = { id: "U-0001", component: "Platelets", bloodGroup: "A+", collectedAt }

Alert = {
  id: "AL-0001", donorId, requestId, component, hospital,
  sentAt, response: null | "Accept" | "Decline", respondedAt: null | ISO,
  approved: false | true, approvedAt: null | ISO
}
```

## Error Handling

| Situation | Handling |
|---|---|
| Invalid or blank form field | Validation returns field errors; the page shows the message next to the field and does not save (Req 3.4, 3.5, 5.4, 5.5). |
| Duplicate donor phone | Rejected with "Phone number already registered" (Req 3.6). |
| No eligible donors for an alert batch | No alerts saved; message "No eligible donors available; try again after cooldown" (Req 8.6). |
| No compatible inventory or donors on request submit | Show "No matching units in stock" / "No eligible donors found"; the request is still saved as Open. |
| Corrupt or unreadable `localStorage` data | `deserialize` failure logs a console warning and re-seeds sample data. |
| `localStorage` unavailable (e.g. private mode limits) | Fall back to an in-memory store for the session and show a banner that data will not persist. |
| Response to an alert that already has a response | The latest response overwrites the earlier one; status is recomputed. |

## Testing Strategy

- **Property-based tests**: Vitest + fast-check, at least 100 runs per property (`fc.assert(prop, { numRuns: 100 })`). Each test is tagged with a comment `// Feature: bloodbridge, Property N: <title>`. Tests live in a `tests/` folder inside the owning member's folder.
- **Example and edge-case unit tests**: sample data shape (Req 2.1–2.3), reset (Req 2.5), request saved as Open (Req 5.2), duplicate phone (Req 3.6), empty batch message (Req 8.6), storing a response (Req 8.7), expired platelets listed separately (Req 7.5).
- **Integration tests** (Vitest with an in-memory storage adapter): request submit → match results (Req 5.3); dashboard send alert → alerts saved (Req 9.4); data change visible after reload (Req 9.7).
- **Smoke / manual checks**: folder layout and pages open in the browser via a static server (Req 1.1–1.5), form fields present (Req 3.1, 5.1), confirmation display (Req 3.3), countdown ticking (Req 7.2 timer, 9.5), alert previews visible (Req 8.5).
- Generators: blood groups from `BLOOD_GROUPS`, components from `COMPONENTS`, donors with random dob/weight/hemoglobin/dates near the thresholds (e.g. weight 40–60, hemoglobin 11–14, dates within ±120 days of `now`), and random alert histories.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system: a formal statement about what the system should do. Properties connect human-readable specifications to machine-verifiable correctness guarantees.*

### Property 1: Store round trip

*For any* valid State, `deserialize(serialize(state))` equals the original state, and saving then loading through a store with the same storage adapter returns an equal state.

**Validates: Requirements 2.4**

### Property 2: Generated IDs are unique

*For any* sequence of valid donors (or requests, or alerts) added to a store, all assigned IDs are distinct and each added item can be found by its ID.

**Validates: Requirements 3.2, 5.2**

### Property 3: Donor validation rejects blank fields and invalid groups

*For any* valid donor form, `validateDonor` returns valid; *for any* valid form with one required field set to blank, it returns an error for exactly that field; and *for any* string not in `BLOOD_GROUPS` used as the blood group, it returns an error for `bloodGroup`.

**Validates: Requirements 3.4, 3.5**

### Property 4: Each deferral rule triggers exactly when its condition holds

*For any* donor, component, and check date, each rule (AGE, WEIGHT, HB, TATTOO, ILLNESS, INTERVAL for that component with 56/7/28 days) appears in `checkDeferral(...).reasons` if and only if its condition holds, and the TATTOO and INTERVAL reasons carry `until` equal to the event date plus 90 days or the component interval.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8**

### Property 5: Deferral result combination

*For any* donor, component, and check date, `eligible` is true if and only if `reasons` is empty, and `until` equals the maximum `until` among reasons that have one (or null if none do).

**Validates: Requirements 4.9, 4.10**

### Property 6: Request validation

*For any* units value, `validateRequest` accepts it if and only if it is an integer from 1 to 10; and *for any* otherwise valid request form with one field blanked, it returns an error for that field.

**Validates: Requirements 5.4, 5.5**

### Property 7: Red cell compatibility matches the antigen rule

*For any* donor and patient Blood_Group, `isCompatible(donor, patient, 'Red_Cells')` is true if and only if the donor's ABO antigens are a subset of the patient's and (the patient is Rh positive or the donor is Rh negative).

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 8: Plasma and platelet compatibility mirror red cell ABO rules

*For any* donor and patient Blood_Group, `isCompatible(donor, patient, 'Plasma')` equals `isCompatible(donor, patient, 'Platelets')`, both ignore Rh, and both equal the red cell ABO rule with donor and patient swapped.

**Validates: Requirements 6.4, 6.5**

### Property 9: Donor ranking order

*For any* request and list of donors, the output of `matchDonors` is sorted by `donorRankKey`: exact group matches come first; for Platelets, ABO-identical donors precede other compatible donors; and for Platelets with an Rh negative patient, Rh negative donors precede Rh positive donors within the same ABO ranking group.

**Validates: Requirements 6.6, 6.7, 6.8**

### Property 10: Match list is sound and complete

*For any* request, donors, and check date, every donor returned by `matchDonors` is compatible for the component and eligible for it according to `checkDeferral`, and every compatible eligible donor in the input is returned exactly once.

**Validates: Requirements 6.9**

### Property 11: Platelet Rh warning

*For any* Platelets request with an Rh negative patient and any donor list, a returned donor has the warning "Rh mismatch: consider anti-D" if and only if the donor is Rh positive; for all other requests no warning is set.

**Validates: Requirements 6.11**

### Property 12: Inventory matching excludes expired units and sorts by expiry

*For any* request, units, and check date, `matchInventory` returns exactly the compatible units whose expiry is after the check date, ordered by expiry ascending.

**Validates: Requirements 6.10**

### Property 13: Expiry status classification

*For any* platelet unit and check date, `getExpiry` equals `collectedAt` plus 120 hours, and `getStatus` is `Expired` when remaining time ≤ 0, `Warning` when 0 < remaining < 24 h, and `OK` otherwise.

**Validates: Requirements 7.1, 7.3, 7.4**

### Property 14: Countdown formatting round trip

*For any* non-negative duration in milliseconds, `formatRemaining` returns `hours` in 0–23 and `minutes` in 0–59, and `days × 1440 + hours × 60 + minutes` equals `floor(ms / 60000)`.

**Validates: Requirements 7.2**

### Property 15: Batch selection respects size, rank order, and cooldown

*For any* ranked donor list, alert history, request ID, and check date, `selectBatch` returns at most 5 donors; none has an alert sent within the last 72 hours or any alert for the same request; and the result equals the first up-to-5 donors in rank order that satisfy those conditions.

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 16: One alert record per batch donor

*For any* batch and request, `buildAlerts` returns one alert per donor, each with that donor's ID, the request ID, component, hospital name, `sentAt` equal to the check date, a unique alert ID, and no response.

**Validates: Requirements 8.4**

### Property 17: Fulfillment status

*For any* request and set of alerts with random responses, `computeRequestStatus` returns `Fulfilled` if and only if the number of approved `Accept` responses for that request is at least `request.units`.

**Validates: Requirements 8.8**

### Property 18: Inventory counts and shortage flags

*For any* set of units and check date, each cell of `countInventory` equals the number of non-expired units with that Blood_Group and Component, the counts sum to the total number of non-expired units, and `shortage` is true if and only if the count is below 3.

**Validates: Requirements 9.1, 9.2**

### Property 19: Open request ordering

*For any* list of requests, `sortOpenRequests` returns exactly the Open requests, ordered by urgency (Critical, Urgent, Routine) and then by `createdAt` ascending.

**Validates: Requirements 9.3**

### Property 20: Most recent alerts

*For any* list of alerts, `recentAlerts` returns `min(20, n)` alerts sorted by `sentAt` descending, and no excluded alert is newer than the oldest returned alert.

**Validates: Requirements 9.6**
