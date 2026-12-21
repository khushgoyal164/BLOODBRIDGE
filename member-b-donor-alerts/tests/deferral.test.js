import { describe, it, expect } from 'vitest';
import { checkDeferral, checkAllComponents } from '../deferral.js';

const now = new Date('2026-12-21T09:00:00.000Z');

const eligibleDonor = {
  id: 'D-0001',
  name: 'Amina',
  phone: '0700000001',
  city: 'Kampala',
  dob: '1995-04-12',
  weightKg: 62,
  hemoglobin: 13.4,
  bloodGroup: 'O-',
  lastDonation: { Red_Cells: null, Platelets: null, Plasma: null },
  tattooDate: null,
  illness: false,
};

const donor = (patch) => ({ ...eligibleDonor, ...patch });
const codes = (result) => result.reasons.map((r) => r.code);

describe('checkDeferral', () => {
  it('returns eligible when no rule applies', () => {
    const result = checkDeferral(eligibleDonor, 'Red_Cells', now);
    expect(result).toEqual({ eligible: true, reasons: [], until: null });
  });

  it('AGE: under 18 and over 65 are deferred, 18 is not', () => {
    expect(codes(checkDeferral(donor({ dob: '2009-01-01' }), 'Plasma', now))).toEqual(['AGE']);
    expect(codes(checkDeferral(donor({ dob: '1960-01-01' }), 'Plasma', now))).toEqual(['AGE']);
    expect(checkDeferral(donor({ dob: '2008-12-21' }), 'Plasma', now).eligible).toBe(true);
    expect(checkDeferral(donor({ dob: '2009-01-01' }), 'Plasma', now).reasons[0]).toEqual({
      code: 'AGE', message: 'age out of range', until: null,
    });
  });

  it('WEIGHT: below 50 kg is deferred, string input is coerced', () => {
    const result = checkDeferral(donor({ weightKg: '49.5' }), 'Red_Cells', now);
    expect(result.reasons).toEqual([{ code: 'WEIGHT', message: 'weight below 50 kg', until: null }]);
    expect(checkDeferral(donor({ weightKg: 50 }), 'Red_Cells', now).eligible).toBe(true);
  });

  it('HB: below 12.5 g/dL is deferred', () => {
    const result = checkDeferral(donor({ hemoglobin: 12.4 }), 'Red_Cells', now);
    expect(result.reasons).toEqual([{ code: 'HB', message: 'low hemoglobin', until: null }]);
    expect(checkDeferral(donor({ hemoglobin: '12.5' }), 'Red_Cells', now).eligible).toBe(true);
  });

  it('TATTOO: less than 90 days ago is deferred until tattoo + 90 days', () => {
    const result = checkDeferral(donor({ tattooDate: '2026-11-20' }), 'Platelets', now);
    expect(codes(result)).toEqual(['TATTOO']);
    expect(result.reasons[0].message).toBe('recent tattoo or piercing');
    expect(result.until.toISOString()).toBe('2027-02-18T00:00:00.000Z');
    // exactly 90 days ago is no longer deferred
    expect(checkDeferral(donor({ tattooDate: '2026-09-22' }), 'Platelets', now).eligible).toBe(true);
  });

  it('ILLNESS: flag set is deferred', () => {
    const result = checkDeferral(donor({ illness: true }), 'Plasma', now);
    expect(result.reasons).toEqual([
      { code: 'ILLNESS', message: 'current illness or antibiotics', until: null },
    ]);
  });

  it('INTERVAL: uses 56 / 7 / 28 days for the requested component only', () => {
    const d = donor({
      lastDonation: { Red_Cells: '2026-11-01', Platelets: '2026-12-18', Plasma: '2026-12-01' },
    });
    const red = checkDeferral(d, 'Red_Cells', now);
    expect(red.reasons).toEqual([
      { code: 'INTERVAL', message: 'donation interval not met', until: new Date('2026-12-27T00:00:00.000Z') },
    ]);
    expect(checkDeferral(d, 'Platelets', now).until.toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(checkDeferral(d, 'Plasma', now).until.toISOString()).toBe('2026-12-29T00:00:00.000Z');

    // Only a Red_Cells donation: Platelets and Plasma stay eligible
    const onlyRed = donor({ lastDonation: { Red_Cells: '2026-11-01', Platelets: null, Plasma: '' } });
    expect(checkDeferral(onlyRed, 'Platelets', now).eligible).toBe(true);
    expect(checkDeferral(onlyRed, 'Plasma', now).eligible).toBe(true);
  });

  it('combines reasons and returns the latest end date', () => {
    const d = donor({
      weightKg: 45,
      illness: true,
      tattooDate: '2026-11-20',
      lastDonation: { Red_Cells: '2026-11-01', Platelets: null, Plasma: null },
    });
    const result = checkDeferral(d, 'Red_Cells', now);
    expect(result.eligible).toBe(false);
    expect(codes(result)).toEqual(['WEIGHT', 'TATTOO', 'ILLNESS', 'INTERVAL']);
    expect(result.until.toISOString()).toBe('2027-02-18T00:00:00.000Z');
  });
});

describe('checkAllComponents', () => {
  it('returns a result for each component', () => {
    const d = donor({ lastDonation: { Red_Cells: null, Platelets: '2026-12-18', Plasma: null } });
    const all = checkAllComponents(d, now);
    expect(Object.keys(all)).toEqual(['Red_Cells', 'Platelets', 'Plasma']);
    expect(all.Red_Cells.eligible).toBe(true);
    expect(all.Platelets.eligible).toBe(false);
    expect(all.Plasma.eligible).toBe(true);
  });
});
