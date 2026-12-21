// Emergency request page (Member C). Req 5.1–5.5.
import { renderNav } from '/shared/nav.js';
import { createStore } from '/member-a-database-matching/data-store.js';
import { BLOOD_GROUPS, COMPONENTS } from '/member-a-database-matching/blood-groups.js';
import { matchInventory, matchDonors, deferredMatches } from '/member-a-database-matching/matching.js';
import { getExpiry } from '/member-c-hospital-dashboard/expiry.js';
import { validateRequest, URGENCY_LEVELS } from '/member-c-hospital-dashboard/request-validation.js';

renderNav('request');

const store = createStore();
const FIELDS = ['hospital', 'patientGroup', 'component', 'units', 'urgency', 'phone'];

const form = document.getElementById('request-form');
const existing = document.getElementById('existing');
const message = document.getElementById('message');
const results = document.getElementById('results');

function fillSelect(select, values) {
  for (const value of values) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = value;
    select.appendChild(opt);
  }
}

fillSelect(document.getElementById('patientGroup'), BLOOD_GROUPS);
fillSelect(document.getElementById('component'), COMPONENTS);
fillSelect(document.getElementById('urgency'), URGENCY_LEVELS);

function refreshExisting() {
  existing.length = 1; // keep the placeholder
  for (const r of store.load().requests) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `${r.id} - ${r.hospital} - ${r.patientGroup} ${r.component} (${r.status})`;
    existing.appendChild(opt);
  }
}

/** Builds a table; every cell is set with textContent so user text is escaped. */
function table(headers, rows) {
  const t = document.createElement('table');
  const head = t.createTHead().insertRow();
  for (const h of headers) {
    const th = document.createElement('th');
    th.textContent = h;
    head.appendChild(th);
  }
  const body = t.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const cell of row) tr.insertCell().textContent = cell ?? '';
  }
  return t;
}

function section(title, headers, rows, emptyText) {
  const h2 = document.createElement('h2');
  h2.textContent = title;
  results.appendChild(h2);
  if (rows.length === 0) {
    const p = document.createElement('p');
    p.textContent = emptyText;
    results.appendChild(p);
  } else {
    results.appendChild(table(headers, rows));
  }
}

function renderMatches(req) {
  const state = store.load();
  const now = new Date();
  results.replaceChildren();

  const units = matchInventory(req, state.inventory, now);
  section(
    'Matching units',
    ['Unit ID', 'Group', 'Expiry'],
    units.map((u) => [u.id, u.bloodGroup, getExpiry(u).toLocaleString()]),
    'No matching units in stock',
  );

  const donors = matchDonors(req, state.donors, now);
  section(
    'Eligible compatible donors',
    ['Rank', 'Donor ID', 'Name', 'Group', 'City', 'Warning'],
    donors.map(({ donor, rank, warning }) => [
      String(rank), donor.id, donor.name, donor.bloodGroup, donor.city, warning || '',
    ]),
    'No eligible donors found',
  );

  const deferred = deferredMatches(req, state.donors, now);
  section(
    'Deferred compatible donors',
    ['Donor ID', 'Name', 'Group', 'Reasons'],
    deferred.map(({ donor, reasons }) => [
      donor.id,
      donor.name,
      donor.bloodGroup,
      reasons
        .map((r) => r.message + (r.until ? ' until ' + new Date(r.until).toLocaleDateString() : ''))
        .join('; '),
    ]),
    'No deferred compatible donors',
  );

  const p = document.createElement('p');
  const a = document.createElement('a');
  a.href = '/member-c-hospital-dashboard/dashboard.html';
  a.textContent = 'Go to dashboard to send alerts';
  p.appendChild(a);
  results.appendChild(p);
}

function showErrors(errors) {
  for (const span of form.querySelectorAll('.error')) {
    span.textContent = errors[span.dataset.for] || '';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = {};
  for (const name of FIELDS) fields[name] = form.elements[name].value.trim();

  const { valid, errors } = validateRequest(fields);
  showErrors(errors);
  if (!valid) {
    message.textContent = 'Please fix the errors above.';
    results.replaceChildren();
    return;
  }

  const req = store.addRequest({
    ...fields,
    units: Number(fields.units),
    status: 'Open',
    createdAt: new Date().toISOString(),
  });
  message.textContent = `Request ${req.id} saved (${req.status})`;
  form.reset();
  refreshExisting();
  existing.value = req.id;
  renderMatches(req);
});

existing.addEventListener('change', () => {
  const req = store.load().requests.find((r) => r.id === existing.value);
  if (!req) {
    message.textContent = '';
    results.replaceChildren();
    return;
  }
  showErrors({});
  message.textContent = `Showing request ${req.id} (${req.status})`;
  renderMatches(req);
});

refreshExisting();
