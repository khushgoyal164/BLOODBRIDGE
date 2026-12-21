// Hospital dashboard page (Member C). All stored text goes through textContent.

import { renderNav } from '/shared/nav.js';
import { createStore } from '/member-a-database-matching/data-store.js';
import { BLOOD_GROUPS, COMPONENTS } from '/member-a-database-matching/blood-groups.js';
import {
  countInventory,
  sortOpenRequests,
  recentAlerts,
  splitPlatelets,
} from '/member-c-hospital-dashboard/dashboard-logic.js';
import { getExpiry, getStatus, formatRemaining } from '/member-c-hospital-dashboard/expiry.js';
import { sendAlertBatch, approveAlert, formatPreview } from '/member-b-donor-alerts/alerts.js';

renderNav('dashboard');
const store = createStore();
const $ = (id) => document.getElementById(id);

if (store.persistent === false) {
  $('persist-note').textContent = 'Data will not persist (browser storage unavailable)';
}

const fmt = (value) => (value ? new Date(value).toLocaleString() : '');

/** Build a table. Each row is { cells: [string|Node], className? }. */
function table(headers, rows, className) {
  const t = document.createElement('table');
  if (className) t.className = className;
  const head = t.createTHead().insertRow();
  for (const h of headers) {
    const th = document.createElement('th');
    th.textContent = h;
    head.appendChild(th);
  }
  const body = t.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    if (row.className) tr.className = row.className;
    for (const c of row.cells) {
      const td = tr.insertCell();
      if (c && typeof c === 'object' && 'nodeType' in c) td.appendChild(c);
      else if (c && typeof c === 'object') {
        td.textContent = String(c.text);
        if (c.className) td.className = c.className;
      } else td.textContent = String(c ?? '');
    }
  }
  return t;
}

function show(id, rows, headers, emptyText, className) {
  const el = $(id);
  el.replaceChildren();
  if (rows.length === 0) {
    const p = document.createElement('p');
    p.textContent = emptyText;
    el.appendChild(p);
  } else {
    el.appendChild(table(headers, rows, className));
  }
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function showMessages(lines) {
  const el = $('messages');
  el.replaceChildren();
  for (const line of lines) {
    const p = document.createElement('p');
    p.textContent = line;
    el.appendChild(p);
  }
}

function onSendAlert(requestId) {
  const result = sendAlertBatch(store, requestId, new Date());
  if (result.alerts.length === 0) {
    showMessages([result.message]);
  } else {
    const state = store.load();
    const request = state.requests.find((r) => r.id === requestId);
    showMessages(
      result.alerts.map((a) => formatPreview(a, state.donors.find((d) => d.id === a.donorId), request)),
    );
  }
  render();
}

function onApprove(alertId) {
  try {
    const { alert, requestStatus } = approveAlert(store, alertId, new Date());
    $('approval-message').textContent =
      requestStatus === 'Fulfilled'
        ? `Request ${alert.requestId} is now Fulfilled`
        : `Alert ${alert.id} approved`;
  } catch (err) {
    $('approval-message').textContent = err.message;
  }
  render();
}

function render() {
  const state = store.load();
  const now = new Date();
  const donorById = new Map(state.donors.map((d) => [d.id, d]));

  // 1. Inventory (Req 9.1, 9.2)
  const counts = countInventory(state.inventory, now);
  show(
    'inventory',
    BLOOD_GROUPS.map((g) => ({
      cells: [
        g,
        ...COMPONENTS.map((c) => {
          const { count, shortage } = counts[g][c];
          return shortage ? { text: `${count} (Shortage)`, className: 'shortage' } : String(count);
        }),
      ],
    })),
    ['Blood group', ...COMPONENTS],
    '',
  );

  // 2. Open requests (Req 9.3, 9.4)
  const countFor = (id, approvedOnly) =>
    state.alerts.filter(
      (a) => a.requestId === id && a.response === 'Accept' && (!approvedOnly || a.approved === true),
    ).length;
  show(
    'open-requests',
    sortOpenRequests(state.requests).map((r) => ({
      cells: [
        r.id, r.hospital, r.patientGroup, r.component, r.units, r.urgency, fmt(r.createdAt),
        `${countFor(r.id, false)} / ${countFor(r.id, true)}`,
        button('Send alert', () => onSendAlert(r.id)),
      ],
    })),
    ['ID', 'Hospital', 'Patient group', 'Component', 'Units', 'Urgency', 'Created', 'Accepted / Approved', ''],
    'No open requests',
  );

  // 3. Fulfilled requests
  show(
    'fulfilled',
    state.requests.filter((r) => r.status === 'Fulfilled').map((r) => ({ cells: [r.id, r.hospital, r.status] })),
    ['ID', 'Hospital', 'Status'],
    'No fulfilled requests',
  );

  // 4. Awaiting approval (Req 8.9)
  show(
    'approvals',
    state.alerts
      .filter((a) => a.response === 'Accept' && a.approved !== true)
      .map((a) => ({
        cells: [
          a.id,
          `${a.donorId} ${donorById.get(a.donorId)?.name ?? ''}`.trim(),
          a.requestId,
          button('Approve', () => onApprove(a.id)),
        ],
      })),
    ['Alert', 'Donor', 'Request', ''],
    'No accepted alerts awaiting approval',
  );

  // 5. Platelet countdown (Req 7.2, 7.3, 7.5)
  const { available, expired } = splitPlatelets(state.inventory, now);
  show(
    'platelets',
    available.map((u) => ({
      className: getStatus(u, now) === 'Warning' ? 'warning' : '',
      cells: [u.id, u.bloodGroup, fmt(getExpiry(u)), formatRemaining(getExpiry(u) - now).text],
    })),
    ['Unit', 'Group', 'Expiry', 'Remaining'],
    'No available platelets',
  );
  show(
    'expired-platelets',
    expired.map((u) => ({ className: 'expired', cells: [u.id, u.bloodGroup, fmt(getExpiry(u))] })),
    ['Unit', 'Group', 'Expired at'],
    'No expired platelets',
    'expired',
  );

  // 6. Recent alerts (Req 9.6)
  show(
    'recent-alerts',
    recentAlerts(state.alerts).map((a) => ({
      cells: [
        a.id,
        `${a.donorId} ${donorById.get(a.donorId)?.name ?? ''}`.trim(),
        a.requestId, fmt(a.sentAt), a.response ?? 'No response', a.approved ? 'Yes' : 'No',
      ],
    })),
    ['ID', 'Donor', 'Request', 'Sent', 'Response', 'Approved'],
    'No alerts yet',
  );
}

$('reload').addEventListener('click', render);
render();
setInterval(render, 30000);
