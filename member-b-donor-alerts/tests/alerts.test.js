import { describe, it, expect } from 'vitest';
import {
  selectBatch, buildAlerts, BATCH_SIZE, COOLDOWN_HOURS,
  sendAlertBatch, applyResponse, computeRequestStatus, formatPreview,
  respondToAlert, approveAlert, NO_ELIGIBLE_MESSAGE,
} from '../alerts.js';
import { createStore, createMemoryStorage } from '../../member-a-database-matching/data-store.js';

const now = new Date('2026-12-21T12:00:00.000Z');
const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
const donor = (n) => ({ id: `D-${String(n).padStart(4, '0')}`, name: `Donor ${n}` });
const ranked = (count) =>
  Array.from({ length: count }, (_, i) => ({ donor: donor(i + 1), rank: i, warning: null }));

describe('selectBatch', () => {
  it('exports constants', () => {
    expect(BATCH_SIZE).toBe(5);
    expect(COOLDOWN_HOURS).toBe(72);
  });

  it('takes at most 5 donors in rank order', () => {
    const batch = selectBatch(ranked(8), [], 'R-0001', now);
    expect(batch.map((d) => d.id)).toEqual(['D-0001', 'D-0002', 'D-0003', 'D-0004', 'D-0005']);
  });

  it('skips a donor alerted 10 h ago for another request', () => {
    const alerts = [{ id: 'AL-0001', donorId: 'D-0001', requestId: 'R-0009', sentAt: hoursAgo(10) }];
    const batch = selectBatch(ranked(6), alerts, 'R-0001', now);
    expect(batch.map((d) => d.id)).toEqual(['D-0002', 'D-0003', 'D-0004', 'D-0005', 'D-0006']);
  });

  it('allows a donor alerted 100 h ago for another request', () => {
    const alerts = [{ id: 'AL-0001', donorId: 'D-0001', requestId: 'R-0009', sentAt: hoursAgo(100) }];
    const batch = selectBatch(ranked(2), alerts, 'R-0001', now);
    expect(batch.map((d) => d.id)).toEqual(['D-0001', 'D-0002']);
  });

  it('skips a donor already alerted for the same request, even long ago', () => {
    const alerts = [{ id: 'AL-0001', donorId: 'D-0002', requestId: 'R-0001', sentAt: hoursAgo(200) }];
    const batch = selectBatch(ranked(3), alerts, 'R-0001', now);
    expect(batch.map((d) => d.id)).toEqual(['D-0001', 'D-0003']);
  });
});

describe('buildAlerts', () => {
  it('builds one alert per donor with correct fields and unique IDs', () => {
    const request = { id: 'R-0002', component: 'Platelets', hospital: 'City Hospital' };
    const existing = [{ id: 'AL-0007' }];
    const alerts = buildAlerts([donor(1), donor(2), donor(3)], request, now, existing);
    expect(alerts).toHaveLength(3);
    expect(alerts.map((a) => a.id)).toEqual(['AL-0008', 'AL-0009', 'AL-0010']);
    alerts.forEach((a, i) => {
      expect(a).toEqual({
        id: a.id,
        donorId: donor(i + 1).id,
        requestId: 'R-0002',
        component: 'Platelets',
        hospital: 'City Hospital',
        sentAt: now.toISOString(),
        response: null,
        respondedAt: null,
        approved: false,
      });
    });
  });
});

describe('sendAlertBatch and responses (sample data)', () => {
  const newStore = () => createStore(createMemoryStorage(), now);

  it('first batch for R-0001 has at most 5 alerts and skips D-0001 (cooldown)', () => {
    const store = newStore();
    const { alerts, message } = sendAlertBatch(store, 'R-0001', now);
    expect(message).toBeNull();
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts.length).toBeLessThanOrEqual(5);
    expect(alerts.map((a) => a.donorId)).not.toContain('D-0001');
    const ids = store.load().alerts.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    alerts.forEach((a) => expect(ids).toContain(a.id));
  });

  it('repeated sends eventually return the no-eligible-donors message', () => {
    const store = newStore();
    let result;
    for (let i = 0; i < 20; i++) {
      result = sendAlertBatch(store, 'R-0001', now);
      if (result.alerts.length === 0) break;
    }
    expect(result).toEqual({ alerts: [], message: NO_ELIGIBLE_MESSAGE });
  });

  it('reports a missing request', () => {
    expect(sendAlertBatch(newStore(), 'R-9999', now).message).toBe('Request not found');
  });

  it('accept + approve 2 alerts fulfils R-0001; accept alone stays Open', () => {
    const store = newStore();
    const { alerts } = sendAlertBatch(store, 'R-0001', now);
    expect(alerts.length).toBeGreaterThanOrEqual(2);
    const [a1, a2] = alerts;
    respondToAlert(store, a1.id, 'Accept', now);
    respondToAlert(store, a2.id, 'Accept', now);
    const status = () => store.load().requests.find((r) => r.id === 'R-0001').status;
    expect(status()).toBe('Open');
    expect(approveAlert(store, a1.id, now).requestStatus).toBe('Open');
    const { alert, requestStatus } = approveAlert(store, a2.id, now);
    expect(alert.approved).toBe(true);
    expect(alert.approvedAt).toBe(now.toISOString());
    expect(requestStatus).toBe('Fulfilled');
    expect(status()).toBe('Fulfilled');
    expect(sendAlertBatch(store, 'R-0001', now).message).toBe('Request is already fulfilled');
  });

  it('cannot approve an alert that was not accepted', () => {
    const store = newStore();
    const { alerts } = sendAlertBatch(store, 'R-0001', now);
    expect(() => approveAlert(store, alerts[0].id, now)).toThrow();
    respondToAlert(store, alerts[0].id, 'Decline', now);
    expect(() => approveAlert(store, alerts[0].id, now)).toThrow();
  });

  it('a later response overwrites an earlier one', () => {
    const store = newStore();
    const { alerts } = sendAlertBatch(store, 'R-0001', now);
    respondToAlert(store, alerts[0].id, 'Decline', now);
    const later = new Date(now.getTime() + 3600 * 1000);
    const updated = respondToAlert(store, alerts[0].id, 'Accept', later);
    expect(updated.response).toBe('Accept');
    expect(updated.respondedAt).toBe(later.toISOString());
    const saved = store.load().alerts.find((a) => a.id === alerts[0].id);
    expect(saved.response).toBe('Accept');
  });
});

describe('pure helpers', () => {
  const base = { id: 'AL-0001', donorId: 'D-0001', requestId: 'R-0001', response: null, approved: false };

  it('applyResponse rejects invalid responses and Decline clears approval', () => {
    expect(() => applyResponse(base, 'Maybe', now)).toThrow();
    const declined = applyResponse({ ...base, response: 'Accept', approved: true }, 'Decline', now);
    expect(declined).toMatchObject({ response: 'Decline', approved: false, respondedAt: now.toISOString() });
    expect(base.response).toBeNull();
  });

  it('computeRequestStatus counts only accepted and approved alerts for the request', () => {
    const request = { id: 'R-0001', units: 2 };
    const ok = { ...base, response: 'Accept', approved: true };
    expect(computeRequestStatus(request, [ok, { ...ok, response: 'Decline' }])).toBe('Open');
    expect(computeRequestStatus(request, [ok, { ...ok, approved: false }])).toBe('Open');
    expect(computeRequestStatus(request, [ok, { ...ok, requestId: 'R-0002' }])).toBe('Open');
    expect(computeRequestStatus(request, [ok, ok])).toBe('Fulfilled');
  });

  it('formatPreview includes donor, hospital, group, component, and urgency', () => {
    const alert = { ...base, hospital: 'City Hospital', component: 'Platelets' };
    const text = formatPreview(alert, { name: 'Amina', phone: '0414' },
      { hospital: 'City Hospital', patientGroup: 'O-', component: 'Platelets', urgency: 'Critical' });
    expect(text).toBe('BLOODBRIDGE (simulated SMS) to Amina 0414: City Hospital urgently needs O- Platelets (Critical). Reply ACCEPT or DECLINE.');
    expect(formatPreview(alert, null, undefined)).toContain('City Hospital urgently needs Platelets');
  });
});
