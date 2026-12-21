import { describe, it, expect } from 'vitest';
import { addDays, addHours, daysBetween, ageInYears } from '../dates.js';

describe('addDays / addHours', () => {
  it('adds days and hours, accepting ISO strings', () => {
    expect(addDays('2026-12-21T09:00:00.000Z', 90).toISOString()).toBe('2027-03-21T09:00:00.000Z');
    expect(addHours(new Date('2026-12-21T09:00:00.000Z'), 120).toISOString()).toBe('2026-12-26T09:00:00.000Z');
  });

  it('crosses a leap day', () => {
    expect(addDays('2028-02-28', 1).toISOString()).toBe('2028-02-29T00:00:00.000Z');
  });
});

describe('daysBetween', () => {
  it('counts whole UTC days, ignoring time of day', () => {
    expect(daysBetween('2026-12-20T23:59:00.000Z', '2026-12-21T00:01:00.000Z')).toBe(1);
    expect(daysBetween('2026-12-21T00:00:00.000Z', '2026-12-21T23:59:00.000Z')).toBe(0);
  });

  it('counts the leap day in February', () => {
    expect(daysBetween('2028-02-01', '2028-03-01')).toBe(29);
    expect(daysBetween('2027-02-01', '2027-03-01')).toBe(28);
  });
});

describe('ageInYears', () => {
  it('increments on the birthday, not the day before', () => {
    expect(ageInYears('2008-12-21', '2026-12-20T12:00:00.000Z')).toBe(17);
    expect(ageInYears('2008-12-21', '2026-12-21T00:00:00.000Z')).toBe(18);
  });

  it('handles 29 February birthdays', () => {
    expect(ageInYears('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageInYears('2008-02-29', '2026-03-01')).toBe(18);
    expect(ageInYears('2008-02-29', '2028-02-29')).toBe(20);
  });
});
