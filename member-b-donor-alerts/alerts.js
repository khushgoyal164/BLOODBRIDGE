// Member B: Alert_Service. Selects alert batches and builds Simulated_Alerts.

import { nextId } from '../member-a-database-matching/data-store.js';
import { matchDonors } from '../member-a-database-matching/matching.js';

export const NO_ELIGIBLE_MESSAGE = 'No eligible donors available; try again after cooldown';
export const RESPONSES = ['Accept', 'Decline'];

export const BATCH_SIZE = 5;
export const COOLDOWN_HOURS = 72;

/**
 * Walk ranked donors in order and take up to BATCH_SIZE donors who have no
 * alert within the last COOLDOWN_HOURS and no alert for this request (Req 8.1–8.3).
 * @param {{donor: object}[]} rankedDonors output of matchDonors
 * @param {object[]} alerts existing alerts
 * @param {string} requestId
 * @param {Date} now
 * @returns {object[]} donors
 */
export function selectBatch(rankedDonors, alerts, requestId, now) {
  const cutoff = now.getTime() - COOLDOWN_HOURS * 60 * 60 * 1000;
  const blocked = new Set();
  for (const alert of alerts || []) {
    if (alert.requestId === requestId || new Date(alert.sentAt).getTime() > cutoff) {
      blocked.add(alert.donorId);
    }
  }
  const batch = [];
  for (const { donor } of rankedDonors || []) {
    if (batch.length >= BATCH_SIZE) break;
    if (!blocked.has(donor.id)) batch.push(donor);
  }
  return batch;
}

/**
 * One Simulated_Alert per donor in the batch, with unique IDs (Req 8.4).
 * @param {object[]} batch donors
 * @param {object} request
 * @param {Date} now
 * @param {object[]} existingAlerts
 * @returns {object[]}
 */
export function buildAlerts(batch, request, now, existingAlerts = []) {
  const all = [...(existingAlerts || [])];
  const built = [];
  for (const donor of batch) {
    const alert = {
      id: nextId('AL', all),
      donorId: donor.id,
      requestId: request.id,
      component: request.component,
      hospital: request.hospital,
      sentAt: now.toISOString(),
      response: null,
      respondedAt: null,
      approved: false,
    };
    all.push(alert);
    built.push(alert);
  }
  return built;
}

/**
 * Match, select, build, and save one alert batch for a request (Req 8.1–8.6).
 * @returns {{ alerts: object[], message: string|null }}
 */
export function sendAlertBatch(store, requestId, now) {
  const state = store.load();
  const request = state.requests.find((r) => r.id === requestId);
  if (!request) return { alerts: [], message: 'Request not found' };
  if (request.status !== 'Open') return { alerts: [], message: 'Request is already fulfilled' };
  const ranked = matchDonors(request, state.donors, now);
  const batch = selectBatch(ranked, state.alerts, requestId, now);
  if (batch.length === 0) return { alerts: [], message: NO_ELIGIBLE_MESSAGE };
  const saved = store.addAlerts(buildAlerts(batch, request, now, state.alerts));
  return { alerts: saved, message: null };
}

/**
 * Store a donor response on an alert (Req 8.7). Later responses overwrite;
 * a Decline clears any approval.
 * @returns {object} new alert
 */
export function applyResponse(alert, response, now) {
  if (!RESPONSES.includes(response)) throw new Error(`Invalid response: ${response}`);
  const updated = { ...alert, response, respondedAt: new Date(now).toISOString() };
  if (response === 'Decline') {
    updated.approved = false;
    updated.approvedAt = null;
  }
  return updated;
}

/**
 * 'Fulfilled' when accepted AND approved alerts for the request reach request.units (Req 8.8).
 * @returns {'Open'|'Fulfilled'}
 */
export function computeRequestStatus(request, alerts) {
  const count = (alerts || []).filter(
    (a) => a.requestId === request.id && a.response === 'Accept' && a.approved === true,
  ).length;
  return count >= Number(request.units) ? 'Fulfilled' : 'Open';
}

/** Simulated message text for an alert (Req 8.5). Works without a request. */
export function formatPreview(alert, donor, request) {
  const name = donor?.name ?? alert.donorId;
  const phone = donor?.phone ? ` ${donor.phone}` : '';
  const hospital = request?.hospital ?? alert.hospital ?? 'A hospital';
  const component = request?.component ?? alert.component ?? 'blood';
  const need = request?.patientGroup ? `${request.patientGroup} ${component}` : component;
  const urgency = request?.urgency ? ` (${request.urgency})` : '';
  return `BLOODBRIDGE (simulated SMS) to ${name}${phone}: ${hospital} urgently needs ${need}${urgency}. Reply ACCEPT or DECLINE.`;
}

function findAlert(state, alertId) {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert) throw new Error(`Alert not found: ${alertId}`);
  return alert;
}

/** Recompute the request status from saved alerts and save it if it changed. */
function refreshRequestStatus(store, requestId) {
  const state = store.load();
  const request = state.requests.find((r) => r.id === requestId);
  if (!request) return null;
  const status = computeRequestStatus(request, state.alerts);
  if (status !== request.status) store.updateRequest(request.id, { status });
  return status;
}

/**
 * Save a donor's Accept/Decline on an alert and recompute the request status.
 * @returns {object} updated alert
 */
export function respondToAlert(store, alertId, response, now) {
  const alert = findAlert(store.load(), alertId);
  const updated = store.updateAlert(alertId, applyResponse(alert, response, now));
  refreshRequestStatus(store, updated.requestId);
  return updated;
}

/**
 * Blood bank officer approves an accepted alert (Req 8.9), then recomputes
 * the request status (Req 8.8). Throws if the alert is not accepted.
 * @returns {{ alert: object, requestStatus: string|null }}
 */
export function approveAlert(store, alertId, now) {
  const alert = findAlert(store.load(), alertId);
  if (alert.response !== 'Accept') throw new Error('Only accepted alerts can be approved');
  const updated = store.updateAlert(alertId, {
    approved: true,
    approvedAt: new Date(now).toISOString(),
  });
  const requestStatus = refreshRequestStatus(store, updated.requestId);
  return { alert: updated, requestStatus };
}
