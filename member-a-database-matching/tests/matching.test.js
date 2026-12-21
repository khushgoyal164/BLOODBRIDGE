import { describe, it, expect } from 'vitest';
import { matchDonors, deferredMatches, donorRankKey, matchInventory, RH_WARNING } from '../matching.js';

const now = new Date('2026-12-21T09:00:00.000Z');

function donor(id, bloodGroup, extra = {}) {
  return {
    id, name: id, phone: id, city: 'X', dob: '1990-01-01', weightKg: 70, hemoglobin: 14,
    bloodGroup, lastDonation: { Red_Cells: null, Platelets: null, Plasma: null },
    tattooDate: null, illness: false, ...extra,
  };
}

describe('matchDonors', () => {
  it('A+ Red_Cells: excludes B/AB and deferred donors, ranks exact A+ first', () => {
    const donors = [
      donor('D-0001', 'O-'),
      donor('D-0002', 'A+'),
      donor('D-0003', 'B+'),
      donor('D-0004', 'AB+'),
      donor('D-0005', 'A+', { weightKg: 45 }),
      donor('D-0006', 'A-'),
    ];
    const result = matchDonors({ patientGroup: 'A+', component: 'Red_Cells' }, donors, now);
    expect(result.map((r) => r.donor.id)).toEqual(['D-0002', 'D-0001', 'D-0006']);
    expect(result.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(result.every((r) => r.warning === null)).toBe(true);
  });

  it('O- Platelets: O- first, O+ flagged with Rh warning', () => {
    const donors = [donor('D-0001', 'O+'), donor('D-0002', 'A-'), donor('D-0003', 'O-')];
    const result = matchDonors({ patientGroup: 'O-', component: 'Platelets' }, donors, now);
    expect(result.map((r) => r.donor.id)).toEqual(['D-0003', 'D-0001', 'D-0002']);
    expect(result[0].warning).toBeNull();
    expect(result[1].warning).toBe(RH_WARNING);
    expect(result[2].warning).toBeNull();
  });
});

describe('matchInventory', () => {
  it('excludes expired, incompatible and other-component units; sorts by expiry', () => {
    const units = [
      { id: 'U1', bloodGroup: 'A+', component: 'Red_Cells', collectedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'U2', bloodGroup: 'O-', component: 'Red_Cells', collectedAt: '2026-11-20T00:00:00.000Z' },
      { id: 'U3', bloodGroup: 'A+', component: 'Red_Cells', collectedAt: '2026-11-01T00:00:00.000Z' },
      { id: 'U4', bloodGroup: 'B+', component: 'Red_Cells', collectedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'U5', bloodGroup: 'A+', component: 'Plasma', collectedAt: '2026-12-01T00:00:00.000Z' },
    ];
    const before = units.map((u) => u.id);
    const result = matchInventory({ patientGroup: 'A+', component: 'Red_Cells' }, units, now);
    expect(result.map((u) => u.id)).toEqual(['U2', 'U1']);
    expect(units.map((u) => u.id)).toEqual(before);
  });
});

describe('donorRankKey', () => {
  it('ranks ABO identity before Rh for platelets', () => {
    expect(donorRankKey('O+', 'O-', 'Platelets')).toEqual([1, 0, 1]);
    expect(donorRankKey('A-', 'O-', 'Platelets')).toEqual([1, 1, 0]);
  });
});

describe('deferredMatches', () => {
  it('lists compatible deferred donors with reasons, not incompatible ones', () => {
    const donors = [
      donor('D-0002', 'A+', { hemoglobin: 11 }),
      donor('D-0001', 'O+'),
      donor('D-0003', 'B+', { weightKg: 40 }),
    ];
    const result = deferredMatches({ patientGroup: 'A+', component: 'Red_Cells' }, donors, now);
    expect(result).toHaveLength(1);
    expect(result[0].donor.id).toBe('D-0002');
    expect(result[0].reasons.map((r) => r.code)).toEqual(['HB']);
    expect(result[0].reasons[0].message).toBe('low hemoglobin');
  });
});
