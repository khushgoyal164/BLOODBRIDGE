import { describe, it, expect } from 'vitest';
import {
  SHELF_LIFE_HOURS,
  getExpiry,
  getStatus,
  formatRemaining,
} from '../expiry.js';

const HOUR = 60 * 60 * 1000;
const now = new Date('2026-12-21T09:00:00.000Z');

// Inline sample platelet units: ~12 h left, ~60 h left, already expired.
const collectedHoursAgo = (h) => new Date(now.getTime() - h * HOUR).toISOString();
const units = [
  { id: 'U-0001', component: 'Platelets', bloodGroup: 'A+', collectedAt: collectedHoursAgo(108) },
  { id: 'U-0002', component: 'Platelets', bloodGroup: 'O-', collectedAt: collectedHoursAgo(60) },
  { id: 'U-0003', component: 'Platelets', bloodGroup: 'B+', collectedAt: collectedHoursAgo(130) },
];

describe('SHELF_LIFE_HOURS', () => {
  it('has the design shelf lives', () => {
    expect(SHELF_LIFE_HOURS).toEqual({ Red_Cells: 1008, Platelets: 120, Plasma: 8760 });
  });
});

describe('getExpiry', () => {
  it('platelet expiry is collectedAt + 120 hours', () => {
    const unit = { id: 'U-1', component: 'Platelets', bloodGroup: 'A+', collectedAt: '2026-12-20T00:00:00.000Z' };
    expect(getExpiry(unit).toISOString()).toBe('2026-12-25T00:00:00.000Z');
  });

  it('accepts a Date for collectedAt', () => {
    const unit = { component: 'Red_Cells', collectedAt: new Date('2026-01-01T00:00:00.000Z') };
    expect(getExpiry(unit).toISOString()).toBe('2026-02-12T00:00:00.000Z');
  });
});

describe('getStatus', () => {
  const unitExpiringIn = (hours) => ({
    component: 'Platelets',
    collectedAt: new Date(now.getTime() - (120 - hours) * HOUR).toISOString(),
  });

  it('is Expired at exactly 0 remaining', () => {
    expect(getStatus(unitExpiringIn(0), now)).toBe('Expired');
  });

  it('is Warning just above 0 and just under 24 h', () => {
    expect(getStatus(unitExpiringIn(0.01), now)).toBe('Warning');
    expect(getStatus(unitExpiringIn(23.99), now)).toBe('Warning');
  });

  it('is OK at exactly 24 h remaining and above', () => {
    expect(getStatus(unitExpiringIn(24), now)).toBe('OK');
    expect(getStatus(unitExpiringIn(100), now)).toBe('OK');
  });

  it('classifies the sample platelet units', () => {
    expect(units.map((u) => getStatus(u, now))).toEqual(['Warning', 'OK', 'Expired']);
  });
});

describe('formatRemaining', () => {
  it('formats 2 days 5 hours 13 minutes', () => {
    const ms = ((2 * 24 + 5) * 60 + 13) * 60 * 1000 + 59 * 1000; // extra seconds are floored
    expect(formatRemaining(ms)).toEqual({ days: 2, hours: 5, minutes: 13, text: '2d 05h 13m' });
  });

  it('treats negative durations as zero', () => {
    expect(formatRemaining(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, text: '0d 00h 00m' });
  });

  it('formats the remaining time of a sample unit', () => {
    const remaining = getExpiry(units[0]).getTime() - now.getTime();
    expect(formatRemaining(remaining).text).toBe('0d 12h 00m');
  });
});
