// End-to-end demo flow through the logic modules, in the same order the pages call them.
// Uses in-memory storage; no DOM. Covers task 10.6 (Req 5.3, 9.4, 9.7) and the final checkpoint.
import { describe, it, expect } from 'vitest';
import { createStore, createMemoryStorage } from '../../member-a-database-matching/data-store.js';
import { matchInventory, matchDonors, deferredMatches } from '../../member-a-database-matching/matching.js';
import {
  sendAlertBatch,
  respondToAlert,
  approveAlert,
  formatPreview,
  BATCH_SIZE,
  NO_ELIGIBLE_MESSAGE,
} from '../../member-b-donor-alerts/alerts.js';
import { splitPlatelets } from '../dashboard-logic.js';
import { getExpiry, getStatus } from '../expiry.js';

describe('BLOODBRIDGE demo flow', () => {
  it('request → match → alert batches → responses → approval → Fulfilled, plus platelet countdown', () => {
    const now = new Date();
    const storage = createMemoryStorage();
    const store = createStore(storage, now);

    // Home page: seed sample data.
    const seeded = store.load();
    expect(seeded.donors.length).toBe(24);

    // Emergency request page: load R-0001 and show matches.
    const req = seeded.requests.find((r) => r.id === 'R-0001');
    expect(req.status).toBe('Open');
    expect(matchInventory(req, seeded.inventory, now).length).toBeGreaterThan(0);
    const donors = matchDonors(req, seeded.donors, now);
    expect(donors.length).toBeGreaterThan(BATCH_SIZE);
    const deferred = deferredMatches(req, seeded.donors, now);
    expect(deferred.length).toBeGreaterThan(0);
    expect(deferred.every((d) => d.reasons.length > 0 && d.reasons[0].message)).toBe(true);

    // Dashboard: first Send alert. D-0001 is in cooldown from the seeded alert.
    const first = sendAlertBatch(store, 'R-0001', now);
    expect(first.message).toBeNull();
    expect(first.alerts.length).toBeGreaterThan(0);
    expect(first.alerts.length).toBeLessThanOrEqual(BATCH_SIZE);
    expect(first.alerts.map((a) => a.donorId)).not.toContain('D-0001');
    const state1 = store.load();
    for (const a of first.alerts) {
      const text = formatPreview(a, state1.donors.find((d) => d.id === a.donorId), req);
      expect(text).toContain('simulated SMS');
    }

    // Pressing again gives new donors, and eventually the cooldown message.
    const second = sendAlertBatch(store, 'R-0001', now);
    expect(second.alerts.length).toBeGreaterThan(0);
    const firstIds = new Set(first.alerts.map((a) => a.donorId));
    expect(second.alerts.some((a) => firstIds.has(a.donorId))).toBe(false);
    let last = second;
    for (let i = 0; i < 10 && last.alerts.length > 0; i++) last = sendAlertBatch(store, 'R-0001', now);
    expect(last.alerts).toEqual([]);
    expect(last.message).toBe(NO_ELIGIBLE_MESSAGE);

    // Donor alerts page: Accept on 2, Decline on 1. Still Open until approval.
    const [a1, a2, a3] = first.alerts;
    respondToAlert(store, a1.id, 'Accept', now);
    respondToAlert(store, a2.id, 'Accept', now);
    respondToAlert(store, a3.id, 'Decline', now);
    expect(store.load().requests.find((r) => r.id === 'R-0001').status).toBe('Open');
    expect(() => approveAlert(store, a3.id, now)).toThrow();

    // Dashboard: approve both accepted donors → Fulfilled (R-0001 needs 2 units).
    expect(approveAlert(store, a1.id, now).requestStatus).toBe('Open');
    expect(approveAlert(store, a2.id, now).requestStatus).toBe('Fulfilled');

    // Reload with a new store on the same storage: changes persist (Req 9.7).
    const reloaded = createStore(storage, now).load();
    expect(reloaded.requests.find((r) => r.id === 'R-0001').status).toBe('Fulfilled');
    expect(sendAlertBatch(createStore(storage, now), 'R-0001', now).alerts).toEqual([]);

    // Dashboard platelet countdown: a Warning unit under 24 h and an expired unit.
    const { available, expired } = splitPlatelets(reloaded.inventory, now);
    const warning = available.filter((u) => getStatus(u, now) === 'Warning');
    expect(warning.length).toBeGreaterThan(0);
    expect(warning.every((u) => getExpiry(u) - now < 24 * 3600 * 1000)).toBe(true);
    expect(expired.length).toBeGreaterThan(0);
  });

  it('a newly submitted request is saved as Open and gets matches', () => {
    const now = new Date();
    const store = createStore(createMemoryStorage(), now);
    const req = store.addRequest({
      hospital: 'Test Hospital', patientGroup: 'O-', component: 'Red_Cells', units: 1,
      urgency: 'Critical', phone: '0700000000', status: 'Open', createdAt: now.toISOString(),
    });
    expect(req.id).toBe('R-0004');
    const state = store.load();
    expect(state.requests.find((r) => r.id === req.id).status).toBe('Open');
    expect(matchInventory(req, state.inventory, now).every((u) => u.bloodGroup === 'O-')).toBe(true);
    expect(matchDonors(req, state.donors, now).every(({ donor }) => donor.bloodGroup === 'O-')).toBe(true);
  });
});
