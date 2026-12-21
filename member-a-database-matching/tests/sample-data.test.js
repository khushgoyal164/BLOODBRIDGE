import { describe, it, expect } from 'vitest';
import { buildSampleData } from '../sample-data.js';
import { createStore, createMemoryStorage, serialize, deserialize } from '../data-store.js';
import { BLOOD_GROUPS, COMPONENTS, isCompatible } from '../blood-groups.js';
import { getExpiry } from '../../member-c-hospital-dashboard/expiry.js';

const NOW = new Date('2026-12-21T09:00:00.000Z');
const HOUR = 60 * 60 * 1000;

describe('buildSampleData', () => {
  const data = buildSampleData(NOW);

  it('has at least 20 donors covering all eight blood groups, with unique IDs and phones (Req 2.1)', () => {
    expect(data.donors.length).toBeGreaterThanOrEqual(20);
    expect(new Set(data.donors.map((d) => d.bloodGroup))).toEqual(new Set(BLOOD_GROUPS));
    expect(new Set(data.donors.map((d) => d.id)).size).toBe(data.donors.length);
    expect(new Set(data.donors.map((d) => d.phone)).size).toBe(data.donors.length);
  });

  it('has inventory for every component, including a platelet unit expiring within 24 h (Req 2.2)', () => {
    expect(new Set(data.inventory.map((u) => u.component))).toEqual(new Set(COMPONENTS));
    const soon = data.inventory.filter((u) => {
      if (u.component !== 'Platelets') return false;
      const left = getExpiry(u).getTime() - NOW.getTime();
      return left > 0 && left < 24 * HOUR;
    });
    expect(soon.length).toBeGreaterThanOrEqual(1);
  });

  it('has at least 3 open requests, one per urgency level (Req 2.3)', () => {
    expect(data.requests.length).toBeGreaterThanOrEqual(3);
    expect(new Set(data.requests.map((r) => r.urgency))).toEqual(new Set(['Critical', 'Urgent', 'Routine']));
    expect(data.requests.every((r) => r.status === 'Open')).toBe(true);
  });

  it('has at least 7 compatible donors for the main demo request R-0001', () => {
    const r1 = data.requests.find((r) => r.id === 'R-0001');
    const compatible = data.donors.filter((d) => isCompatible(d.bloodGroup, r1.patientGroup, r1.component));
    expect(compatible.length).toBeGreaterThanOrEqual(7);
  });

  it('survives a serialize/deserialize round trip unchanged', () => {
    expect(deserialize(serialize(data))).toEqual(data);
  });
});

describe('Data_Store seeding', () => {
  it('seeds sample data when storage is empty', () => {
    const store = createStore(createMemoryStorage(), NOW);
    expect(store.load()).toEqual(buildSampleData(NOW));
  });

  it('reset restores the original sample data after a change (Req 2.5)', () => {
    const store = createStore(createMemoryStorage(), NOW);
    store.load();
    store.addDonor({ name: 'Extra Donor', phone: '0799999999', bloodGroup: 'O+' });
    store.updateRequest('R-0001', { status: 'Fulfilled' });
    expect(store.load().donors.length).toBe(25);

    store.reset(NOW);
    expect(store.load()).toEqual(buildSampleData(NOW));
  });
});
