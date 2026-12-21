# Requirements Document

## Introduction

BLOODBRIDGE is a simple website that matches blood and platelet shortages at hospitals with eligible donors. Donors register, hospitals submit emergency requests, and the system matches donors by ABO/Rh blood group per blood component, checks donor deferral rules, tracks platelet expiry, sends simulated alerts to small donor batches with a cooldown, and shows a blood bank dashboard.

The project uses sample data and simulated alerts (no real SMS, email, or external services). It is built by three team members, each owning a separate folder:

- Member A: database (data store and sample data) and matching
- Member B: donor side (registration, deferral check) and alerts
- Member C: hospital side (emergency request form) and dashboard

Medical rules in this document are simplified for a demonstration and are not clinical guidance.

## Glossary

- **BloodBridge**: The complete website described in this document.
- **Data_Store**: Member A's module that holds donors, requests, inventory units, and alert records, seeded with sample data and persisted in the browser.
- **Matching_Engine**: Member A's module that decides ABO/Rh compatibility per component and ranks candidate donors and inventory units for a request.
- **Donor_Registry**: Member B's donor registration page and logic.
- **Deferral_Checker**: Member B's module that decides whether a donor is currently eligible to donate a given component.
- **Alert_Service**: Member B's module that sends simulated alerts to donor batches and enforces the cooldown.
- **Request_Form**: Member C's emergency request page used by hospital staff.
- **Expiry_Tracker**: Member C's module that computes the remaining shelf life of platelet units.
- **Dashboard**: Member C's blood bank dashboard page.
- **Blood_Group**: One of A+, A-, B+, B-, AB+, AB-, O+, O-, made of an ABO type (A, B, AB, O) and an Rh type (positive or negative).
- **Component**: One of Red_Cells, Platelets, or Plasma.
- **Emergency_Request**: A hospital request for a number of units of one Component for a patient with a given Blood_Group and an urgency level.
- **Urgency_Level**: One of Critical, Urgent, or Routine.
- **Inventory_Unit**: One stored unit of a Component with a Blood_Group and a collection date-time.
- **Donor_Batch**: A group of at most 5 eligible donors who receive the same simulated alert.
- **Alert_Cooldown**: A 72-hour period after a donor receives an alert during which the donor receives no further alerts.
- **Deferral**: A state in which a donor is not allowed to donate, with a reason and, where applicable, an end date.
- **Platelet_Shelf_Life**: 5 days (120 hours) from the collection date-time of a platelet Inventory_Unit.
- **Simulated_Alert**: An alert record stored in the Data_Store and shown on screen instead of being sent to a real phone or email.

## Requirements

### Requirement 1: Separate Team Folders

**User Story:** As a team of three members, I want each member's files in a separate folder, so that we can work in parallel without conflicts.

#### Acceptance Criteria

1. THE BloodBridge SHALL place the Data_Store, sample data, and Matching_Engine files in a folder owned by Member A.
2. THE BloodBridge SHALL place the Donor_Registry, Deferral_Checker, and Alert_Service files in a folder owned by Member B.
3. THE BloodBridge SHALL place the Request_Form, Expiry_Tracker, and Dashboard files in a folder owned by Member C.
4. THE BloodBridge SHALL place shared files (home page, shared styles, and navigation) in a shared folder outside the three member folders.
5. THE BloodBridge SHALL run in a web browser using sample data without requiring any external service.

### Requirement 2: Data Store and Sample Data

**User Story:** As a team member, I want a shared data store seeded with sample data, so that every page can be demonstrated without real users.

#### Acceptance Criteria

1. WHEN BloodBridge loads and the Data_Store is empty, THE Data_Store SHALL seed at least 20 sample donors covering all eight Blood_Group values.
2. WHEN BloodBridge loads and the Data_Store is empty, THE Data_Store SHALL seed sample Inventory_Units for every Component, including at least one platelet Inventory_Unit that expires within 24 hours.
3. WHEN BloodBridge loads and the Data_Store is empty, THE Data_Store SHALL seed at least 3 sample Emergency_Requests.
4. THE Data_Store SHALL persist donors, Emergency_Requests, Inventory_Units, and Simulated_Alerts in browser storage so that data survives a page reload.
5. WHEN a user selects the reset sample data action, THE Data_Store SHALL replace all stored data with the original sample data.

### Requirement 3: Donor Registration

**User Story:** As a donor, I want to register my details, so that hospitals can find me when my blood type is needed.

#### Acceptance Criteria

1. THE Donor_Registry SHALL provide a registration form with fields for full name, phone number, city, date of birth, weight in kilograms, hemoglobin in g/dL, Blood_Group, last donation date per Component, tattoo or piercing date, and a current illness or antibiotics flag.
2. WHEN a donor submits a registration form with all required fields valid, THE Donor_Registry SHALL save the donor in the Data_Store with a unique donor ID.
3. WHEN a donor is saved, THE Donor_Registry SHALL display a confirmation that includes the donor ID and the current eligibility result from the Deferral_Checker.
4. IF a required field is empty, THEN THE Donor_Registry SHALL reject the submission and show an error message next to that field.
5. IF the Blood_Group value is not one of the eight Blood_Group values, THEN THE Donor_Registry SHALL reject the submission and show an error message.
6. IF the phone number is already registered to another donor, THEN THE Donor_Registry SHALL reject the submission and show a duplicate phone number message.

### Requirement 4: Donor Deferral Check

**User Story:** As a blood bank officer, I want donors checked against deferral rules, so that only eligible donors are alerted.

#### Acceptance Criteria

1. IF a donor's age is below 18 years or above 65 years on the check date, THEN THE Deferral_Checker SHALL return a Deferral with the reason "age out of range".
2. IF a donor's weight is below 50 kg, THEN THE Deferral_Checker SHALL return a Deferral with the reason "weight below 50 kg".
3. IF a donor's hemoglobin is below 12.5 g/dL, THEN THE Deferral_Checker SHALL return a Deferral with the reason "low hemoglobin".
4. IF a donor's tattoo or piercing date is less than 90 days before the check date, THEN THE Deferral_Checker SHALL return a Deferral with the reason "recent tattoo or piercing" and an end date 90 days after the tattoo or piercing date.
5. IF a donor has the current illness or antibiotics flag set, THEN THE Deferral_Checker SHALL return a Deferral with the reason "current illness or antibiotics".
6. IF fewer than 56 days have passed since the donor's last Red_Cells donation, THEN THE Deferral_Checker SHALL return a Deferral for Red_Cells with an end date 56 days after that donation.
7. IF fewer than 7 days have passed since the donor's last Platelets donation, THEN THE Deferral_Checker SHALL return a Deferral for Platelets with an end date 7 days after that donation.
8. IF fewer than 28 days have passed since the donor's last Plasma donation, THEN THE Deferral_Checker SHALL return a Deferral for Plasma with an end date 28 days after that donation.
9. WHEN no deferral rule applies to a donor for a Component, THE Deferral_Checker SHALL return the result "eligible" for that Component.
10. WHEN more than one deferral rule applies, THE Deferral_Checker SHALL return every applicable reason and the latest end date among them.

### Requirement 5: Emergency Request Form

**User Story:** As hospital staff, I want to submit an emergency request, so that the blood bank can find matching units and donors quickly.

#### Acceptance Criteria

1. THE Request_Form SHALL provide fields for hospital name, patient Blood_Group, Component, number of units, Urgency_Level, and a contact phone number.
2. WHEN hospital staff submit a Request_Form with all fields valid, THE Request_Form SHALL save an Emergency_Request in the Data_Store with a unique request ID, the status "Open", and the submission date-time.
3. WHEN an Emergency_Request is saved, THE Request_Form SHALL display matching Inventory_Units and a ranked list of eligible matching donors from the Matching_Engine.
4. IF the number of units is not a whole number from 1 to 10, THEN THE Request_Form SHALL reject the submission and show an error message.
5. IF a required field is empty, THEN THE Request_Form SHALL reject the submission and show an error message next to that field.

### Requirement 6: ABO/Rh Matching by Component

**User Story:** As a blood bank officer, I want compatibility decided per component, so that patients receive safe units.

#### Acceptance Criteria

1. WHEN the Component is Red_Cells, THE Matching_Engine SHALL treat a donor Blood_Group as ABO-compatible only if every ABO antigen of the donor (A, B) is also present in the patient's ABO type, with O having no antigens.
2. WHEN the Component is Red_Cells and the patient is Rh negative, THE Matching_Engine SHALL treat only Rh negative donor Blood_Groups as compatible.
3. WHEN the Component is Red_Cells and the patient is Rh positive, THE Matching_Engine SHALL treat both Rh positive and Rh negative donor Blood_Groups as Rh-compatible.
4. WHEN the Component is Plasma, THE Matching_Engine SHALL treat a donor Blood_Group as compatible only if every ABO antigen of the patient is also present in the donor's ABO type, regardless of Rh type.
5. WHEN the Component is Platelets, THE Matching_Engine SHALL treat a donor Blood_Group as compatible if it is compatible under the Plasma ABO rule.
6. WHEN the Component is Platelets, THE Matching_Engine SHALL rank ABO-identical donors before other compatible donors.
7. WHEN the Component is Platelets and the patient is Rh negative, THE Matching_Engine SHALL rank Rh negative donors before Rh positive donors within the same ABO ranking group.
8. THE Matching_Engine SHALL rank donors whose Blood_Group is identical to the patient's Blood_Group before other compatible donors for every Component.
9. THE Matching_Engine SHALL exclude donors who have a Deferral for the requested Component from the list of eligible matching donors.
10. WHEN listing matching Inventory_Units, THE Matching_Engine SHALL exclude expired units and order the remaining units by earliest expiry first.
11. WHEN the Component is Platelets and the patient is Rh negative, THE Matching_Engine SHALL mark each Rh positive match with the warning "Rh mismatch: consider anti-D".

### Requirement 7: Platelet Expiry Countdown

**User Story:** As a blood bank officer, I want to see how long each platelet unit has left, so that units are used before they expire.

#### Acceptance Criteria

1. THE Expiry_Tracker SHALL compute the expiry date-time of each platelet Inventory_Unit as its collection date-time plus the Platelet_Shelf_Life.
2. WHILE a platelet Inventory_Unit is not expired, THE Dashboard SHALL display its remaining time in days, hours, and minutes, updated at least once per minute.
3. WHILE a platelet Inventory_Unit has less than 24 hours remaining, THE Dashboard SHALL highlight that unit with a warning style.
4. WHEN a platelet Inventory_Unit's remaining time reaches zero, THE Expiry_Tracker SHALL mark the unit as "Expired".
5. THE Dashboard SHALL display expired platelet Inventory_Units separately from available units.

### Requirement 8: Donor Batch Alerts with Cooldown

**User Story:** As a blood bank officer, I want to alert a few matching donors at a time, so that donors are not overloaded with messages.

#### Acceptance Criteria

1. WHEN a blood bank officer sends an alert for an Emergency_Request, THE Alert_Service SHALL select the next Donor_Batch of at most 5 donors from the Matching_Engine's ranked eligible donor list.
2. THE Alert_Service SHALL exclude from every Donor_Batch any donor who received an alert within the Alert_Cooldown.
3. THE Alert_Service SHALL exclude from every Donor_Batch any donor already alerted for the same Emergency_Request.
4. WHEN a Donor_Batch is selected, THE Alert_Service SHALL store one Simulated_Alert per donor with the donor ID, request ID, Component, hospital name, and sent date-time.
5. WHEN Simulated_Alerts are stored, THE Alert_Service SHALL display each alert on screen as a simulated message preview.
6. IF no eligible donor remains outside the Alert_Cooldown for an Emergency_Request, THEN THE Alert_Service SHALL show the message "No eligible donors available; try again after cooldown".
7. WHEN a donor responds to a Simulated_Alert with "Accept" or "Decline", THE Alert_Service SHALL store the response on that Simulated_Alert.
8. WHEN the number of accepted Simulated_Alerts approved by a blood bank officer for an Emergency_Request reaches the requested number of units, THE Alert_Service SHALL change the Emergency_Request status to "Fulfilled".
9. WHEN a blood bank officer approves a Simulated_Alert with the response "Accept", THE Alert_Service SHALL mark that alert as approved.

### Requirement 9: Blood Bank Dashboard

**User Story:** As a blood bank officer, I want a single dashboard, so that I can see shortages, requests, and alerts at a glance.

#### Acceptance Criteria

1. THE Dashboard SHALL display a table of available Inventory_Unit counts for each Blood_Group and each Component.
2. WHILE the available Inventory_Unit count for a Blood_Group and Component is below 3, THE Dashboard SHALL mark that cell as "Shortage".
3. THE Dashboard SHALL list open Emergency_Requests sorted by Urgency_Level (Critical, then Urgent, then Routine) and then by submission date-time, oldest first.
4. THE Dashboard SHALL provide a send alert action for each open Emergency_Request that calls the Alert_Service.
5. THE Dashboard SHALL display the platelet expiry countdown from the Expiry_Tracker.
6. THE Dashboard SHALL display the 20 most recent Simulated_Alerts with donor, request, sent date-time, and response.
7. WHEN data in the Data_Store changes, THE Dashboard SHALL show the updated values after the next page refresh or dashboard reload action.
