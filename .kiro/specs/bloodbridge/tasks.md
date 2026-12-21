# Implementation Plan: BLOODBRIDGE

## Overview

Build BLOODBRIDGE as a static site with vanilla JavaScript ES modules and `localStorage`. Work is grouped by owner: shared setup first, then each member's pure logic modules with tests, then the HTML pages that wire everything together. Member A owns `member-a-database-matching/`, Member B owns `member-b-donor-alerts/`, and Member C owns `member-c-hospital-dashboard/`. Property tests use Vitest + fast-check with at least 100 runs each and live in the owning member's `tests/` folder.

## Tasks

- [ ] 1. Set up the project and shared files
  - [x] 1.1 Create the project skeleton and test tooling
    - Create folders `shared/`, `member-a-database-matching/`, `member-b-donor-alerts/`, `member-c-hospital-dashboard/`, each member folder with a `tests/` subfolder
    - Create `package.json` with `"type": "module"`, dev dependencies `vitest` and `fast-check`, and a `test` script `vitest --run`
    - Add a `README.md` explaining folder ownership and how to run the site with `npx serve .`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [ ] 1.2 Implement `shared/dates.js`
    - Implement `addDays`, `addHours`, `daysBetween` (UTC whole days), and `ageInYears` (calendar age)
    - Add example unit tests for birthday boundaries and leap years in `shared/tests/dates.test.js`
    - _Requirements: 4.1, 4.4, 4.6, 4.7, 4.8_

  - [ ] 1.3 Implement shared UI files
    - Create `shared/styles.css` with base layout plus `.warning`, `.shortage`, `.expired`, and `.error` classes
    - Create `shared/nav.js` with `renderNav(activePage)` linking to home, register, donor alerts, request, and dashboard pages
    - Create `index.html` at the project root with links to every page and a placeholder "Reset sample data" button
    - _Requirements: 1.4_

- [ ] 2. Member A: blood groups and data store
  - [ ] 2.1 Implement `member-a-database-matching/blood-groups.js`
    - Export `BLOOD_GROUPS`, `COMPONENTS`, `parseGroup`, `antigens`, and `isCompatible(donorGroup, patientGroup, component)` using the antigen subset rules for Red_Cells, Plasma, and Platelets
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 2.2 Write property test for red cell compatibility
    - **Property 7: Red cell compatibility matches the antigen rule**
    - **Validates: Requirements 6.1, 6.2, 6.3**

  - [ ]* 2.3 Write property test for plasma and platelet compatibility
    - **Property 8: Plasma and platelet compatibility mirror red cell ABO rules**
    - **Validates: Requirements 6.4, 6.5**

  - [ ] 2.4 Implement `member-a-database-matching/data-store.js`
    - Implement `serialize`, `deserialize`, `nextId(prefix, items)`, and `createStore(storage, now)` with `load`, `save`, `reset`, `addDonor`, `addRequest`, `addAlerts`, `updateAlert`, `updateRequest`, and `findDonorByPhone`
    - Use the `bloodbridge.v1` key; re-seed and warn when stored data is corrupt; fall back to an in-memory adapter when `localStorage` is unavailable
    - Export a small `createMemoryStorage()` helper for tests
    - _Requirements: 2.4, 2.5, 3.2, 5.2_

  - [ ]* 2.5 Write property test for store round trip
    - **Property 1: Store round trip**
    - **Validates: Requirements 2.4**

  - [ ]* 2.6 Write property test for unique IDs
    - **Property 2: Generated IDs are unique**
    - **Validates: Requirements 3.2, 5.2**

  - [ ] 2.7 Implement `member-a-database-matching/sample-data.js` and wire seeding
    - Implement `buildSampleData(now)` with 24 donors (3 per Blood_Group, including deferred cases), inventory for every group and component with some shortages, platelet units at about 12 h, 60 h, and already expired, and 3 Emergency_Requests (one per Urgency_Level)
    - Make `Store.load()` seed when storage is empty and `Store.reset(now)` restore the sample data
    - Add example tests checking donor count and group coverage, a platelet unit expiring within 24 hours, at least 3 requests, and reset behavior
    - _Requirements: 2.1, 2.2, 2.3, 2.5_

- [ ] 3. Member B: deferral check and donor validation
  - [ ] 3.1 Implement `member-b-donor-alerts/deferral.js`
    - Implement `checkDeferral(donor, component, now)` with AGE, WEIGHT, HB, TATTOO, ILLNESS, and INTERVAL (56/7/28 days) rules and messages from the design
    - Set `eligible` from an empty reasons list and `until` to the latest non-null end date
    - Implement `checkAllComponents(donor, now)`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10_

  - [ ]* 3.2 Write property test for individual deferral rules
    - **Property 4: Each deferral rule triggers exactly when its condition holds**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8**

  - [ ]* 3.3 Write property test for deferral result combination
    - **Property 5: Deferral result combination**
    - **Validates: Requirements 4.9, 4.10**

  - [ ] 3.4 Implement `member-b-donor-alerts/donor-validation.js`
    - Implement `validateDonor(form, existingDonors)` returning field errors for blank required fields, invalid blood group, and duplicate phone number
    - Add an example test for the duplicate phone case
    - _Requirements: 3.4, 3.5, 3.6_

  - [ ]* 3.5 Write property test for donor validation
    - **Property 3: Donor validation rejects blank fields and invalid groups**
    - **Validates: Requirements 3.4, 3.5**

- [ ] 4. Member C: platelet expiry and request validation
  - [x] 4.1 Implement `member-c-hospital-dashboard/expiry.js`
    - Export `SHELF_LIFE_HOURS`, `getExpiry(unit)`, `getStatus(unit, now)`, and `formatRemaining(ms)`
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [ ]* 4.2 Write property test for expiry status
    - **Property 13: Expiry status classification**
    - **Validates: Requirements 7.1, 7.3, 7.4**

  - [ ]* 4.3 Write property test for countdown formatting
    - **Property 14: Countdown formatting round trip**
    - **Validates: Requirements 7.2**

  - [ ] 4.4 Implement `member-c-hospital-dashboard/request-validation.js`
    - Implement `validateRequest(form)` requiring all fields, units as an integer from 1 to 10, and valid group, component, and urgency values
    - _Requirements: 5.4, 5.5_

  - [ ]* 4.5 Write property test for request validation
    - **Property 6: Request validation**
    - **Validates: Requirements 5.4, 5.5**

- [ ] 5. Checkpoint: core rules
  - Run `npx vitest --run` and make sure all tests pass. Ask the user if questions arise.

- [ ] 6. Member A: matching engine
  - [ ] 6.1 Implement `matchDonors` and `donorRankKey` in `member-a-database-matching/matching.js`
    - Filter donors with `isCompatible` and `checkDeferral(...).eligible` for the requested component
    - Sort by `donorRankKey` (exact group, then platelet ABO-identical, then platelet Rh negative for Rh negative patients, then donor ID)
    - Set the warning "Rh mismatch: consider anti-D" on Rh positive donors for Rh negative platelet patients
    - _Requirements: 6.6, 6.7, 6.8, 6.9, 6.11_

  - [ ]* 6.2 Write property test for donor ranking order
    - **Property 9: Donor ranking order**
    - **Validates: Requirements 6.6, 6.7, 6.8**

  - [ ]* 6.3 Write property test for match soundness and completeness
    - **Property 10: Match list is sound and complete**
    - **Validates: Requirements 6.9**

  - [ ]* 6.4 Write property test for the platelet Rh warning
    - **Property 11: Platelet Rh warning**
    - **Validates: Requirements 6.11**

  - [ ] 6.5 Implement `matchInventory` in `member-a-database-matching/matching.js`
    - Return compatible units of the requested component whose `getExpiry` is after `now`, sorted by expiry ascending
    - _Requirements: 6.10_

  - [ ]* 6.6 Write property test for inventory matching
    - **Property 12: Inventory matching excludes expired units and sorts by expiry**
    - **Validates: Requirements 6.10**

- [ ] 7. Member B: alert service
  - [ ] 7.1 Implement `selectBatch` and `buildAlerts` in `member-b-donor-alerts/alerts.js`
    - Export `BATCH_SIZE = 5` and `COOLDOWN_HOURS = 72`
    - Take up to 5 donors in rank order, skipping donors alerted in the last 72 hours or already alerted for the same request
    - Build one alert per donor with donor ID, request ID, component, hospital, `sentAt`, a unique ID, and `response: null`
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [ ]* 7.2 Write property test for batch selection
    - **Property 15: Batch selection respects size, rank order, and cooldown**
    - **Validates: Requirements 8.1, 8.2, 8.3**

  - [ ]* 7.3 Write property test for alert records
    - **Property 16: One alert record per batch donor**
    - **Validates: Requirements 8.4**

  - [ ] 7.4 Implement `sendAlertBatch`, `applyResponse`, `computeRequestStatus`, and `formatPreview`
    - `sendAlertBatch(store, requestId, now)` runs match, select, build, and save, and returns the "No eligible donors available; try again after cooldown" message when the batch is empty
    - `applyResponse` stores Accept or Decline with `respondedAt`; `computeRequestStatus` returns Fulfilled when accepted count reaches `units`
    - _Requirements: 8.5, 8.6, 8.7, 8.8_

  - [ ]* 7.5 Write property test for fulfillment status
    - **Property 17: Fulfillment status**
    - **Validates: Requirements 8.8**

  - [ ]* 7.6 Write unit tests for alert edge cases
    - Test the empty-batch message when every matching donor is in cooldown
    - Test that a response is stored on the alert and that a later response overwrites it
    - _Requirements: 8.6, 8.7_

- [ ] 8. Member C: dashboard logic
  - [ ] 8.1 Implement `member-c-hospital-dashboard/dashboard-logic.js`
    - Implement `countInventory(units, now)` with `shortage = count < 3`, `sortOpenRequests(requests)`, `recentAlerts(alerts, limit = 20)`, and `splitPlatelets(units, now)`
    - Add an example test that `splitPlatelets` separates expired platelet units
    - _Requirements: 7.5, 9.1, 9.2, 9.3, 9.6_

  - [ ]* 8.2 Write property test for inventory counts
    - **Property 18: Inventory counts and shortage flags**
    - **Validates: Requirements 9.1, 9.2**

  - [ ]* 8.3 Write property test for open request ordering
    - **Property 19: Open request ordering**
    - **Validates: Requirements 9.3**

  - [ ]* 8.4 Write property test for most recent alerts
    - **Property 20: Most recent alerts**
    - **Validates: Requirements 9.6**

- [ ] 9. Checkpoint: all logic modules
  - Run `npx vitest --run` and make sure all tests pass. Ask the user if questions arise.

- [ ] 10. Build and wire the pages
  - [ ] 10.1 Build `member-b-donor-alerts/register.html` and `register.js`
    - Form with all fields from Requirement 3.1; show field errors from `validateDonor`
    - On success save with `Store.addDonor` and show the donor ID and per-component eligibility from `checkAllComponents`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [ ] 10.2 Build `member-b-donor-alerts/donor-alerts.html` and `donor-alerts.js`
    - Donor picker, list of that donor's Simulated_Alerts shown with `formatPreview`, and Accept/Decline buttons
    - On response save with `applyResponse`, recompute the request status with `computeRequestStatus`, and save it
    - _Requirements: 8.5, 8.7, 8.8_

  - [ ] 10.3 Build `member-c-hospital-dashboard/request.html` and `request.js`
    - Form with all fields from Requirement 5.1; show field errors from `validateRequest`
    - On success save the request as Open with `createdAt = now`, then show `matchInventory` units and `matchDonors` results with warnings, or "No matching units in stock" / "No eligible donors found"
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [ ] 10.4 Build `member-c-hospital-dashboard/dashboard.html` and `dashboard.js`
    - Inventory table with `.shortage` cells, open requests sorted by `sortOpenRequests` with a "Send alert" button calling `sendAlertBatch` and showing previews or the empty-batch message
    - Platelet countdown using `formatRemaining` and `getStatus` with `.warning` rows, a separate expired list, and a 30-second refresh timer
    - Recent alerts table from `recentAlerts` and a "Reload" button that re-reads the store
    - _Requirements: 7.2, 7.3, 7.5, 8.5, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ] 10.5 Wire the home page reset button
    - Make the "Reset sample data" button in `index.html` call `Store.reset(new Date())` and confirm with a message
    - _Requirements: 2.5_

  - [ ]* 10.6 Write integration tests with in-memory storage
    - Submit a request and check that matching units and donors are returned
    - Send an alert batch from dashboard logic and check that alerts are saved
    - Change data in the store, reload a new store on the same adapter, and check that the new values appear
    - _Requirements: 5.3, 9.4, 9.7_

- [ ] 11. Final checkpoint
  - Run `npx vitest --run`, start `npx serve .`, and open every page to confirm the demo flow works with sample data. Ask the user if questions arise.

## Notes

- Tasks marked `*` are optional tests and can be skipped for a faster demo.
- Each property test references its design property number and runs at least 100 iterations.
- Members can work in parallel inside each numbered group; tasks 6 to 8 depend on the checkpoint in task 5.
- Medical rules are simplified for a demo and are not clinical guidance.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.1", "2.4"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.5", "2.6", "2.7", "3.1", "3.4", "4.1", "4.4"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.5", "4.2", "4.3", "4.5"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6.1", "6.5", "8.1"] },
    { "id": 6, "tasks": ["6.2", "6.3", "6.4", "6.6", "7.1", "8.2", "8.3", "8.4"] },
    { "id": 7, "tasks": ["7.2", "7.3", "7.4"] },
    { "id": 8, "tasks": ["7.5", "7.6"] },
    { "id": 9, "tasks": ["9"] },
    { "id": 10, "tasks": ["10.1", "10.2", "10.3", "10.4", "10.5"] },
    { "id": 11, "tasks": ["10.6"] },
    { "id": 12, "tasks": ["11"] }
  ]
}
```
