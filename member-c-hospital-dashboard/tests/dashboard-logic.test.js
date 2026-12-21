import { describe, it, expect } from 'vitest';
import {
  countInventory,
  sortOpenRequests,
  recentAlerts,
  splitPlatelets,
} from '../dashboard-logic.js';

const HOUR = 60 * 60 * 1000;
const now = new Date('2026-12-21T09:00:00.000Z');
const hoursAgo = (h) => new Date(now.getTime() - h * HOUR).toISOString();

describe('countInventory', () => {
  it('counts non-expired units and flags shortages', () => {
    const units = [
      { id: 'U-1', component: 'Red_Cells', bloodGroup: 'O-', collectedAt: hoursAgo(1) },
      { id: 'U-2', component: 'Red_Cells', bloodGroup: 'O-', collectedAt: hoursAgo(2) },
      { id: 'U-3', component: 'Red_Cells', bloodGroup: 'O-', collectedAt: hoursAgo(3) },
      { id: 'U-4', component: 'Platelets', bloodGroup: 'A+', collectedAt: hoursAgo(10) },
      { id: 'U-5', component: 'Platelets', bloodGroup: 'A+', collectedAt: hoursAgo(200) }, // expired
    ];
    const inv = countInventory(units, now);
    expect(inv['O-'].Red_Cells).toEqual({ count: 3, shortage: false });
    expect(inv['A+'].Platelets).toEqual({ count: 1, shortage: true });
    expect(inv['AB-'].Plasma).toEqual({ count: 0, shortage: true });
    expect(Object.keys(inv)).toHaveLength(8);
  });
});

describe('sortOpenRequests', () => {
  it('keeps only Open requests ordered by urgency then createdAt', () => {
    const requests = [
      { id: 'R-1', urgency: 'Routine', status: 'Open', createdAt: hoursAgo(5) },
      { id: 'R-2', urgency: 'Critical', status: 'Open', createdAt: hoursAgo(1) },
      { id: 'R-3', urgency: 'Critical', status: 'Open', createdAt: hoursAgo(3) },
      { id: 'R-4', urgency: 'Urgent', status: 'Fulfilled', createdAt: hoursAgo(9) },
      { id: 'R-5', urgency: 'Urgent', status: 'Open', createdAt: hoursAgo(2) },
    ];
    const copy = [...requests];
    expect(sortOpenRequests(requests).map((r) => r.id)).toEqual(['R-3', 'R-2', 'R-5', 'R-1']);
    expect(requests).toEqual(copy);
  });
});

describe('recentAlerts', () => {
  it('returns newest alerts first, capped at the limit', () => {
    const alerts = Array.from({ length: 25 }, (_, i) => ({ id: `AL-${i}`, sentAt: hoursAgo(i) }));
    const recent = recentAlerts(alerts);
    expect(recent).toHaveLength(20);
    expect(recent[0].id).toBe('AL-0');
    expect(recent[19].id).toBe('AL-19');
    expect(recentAlerts(alerts, 2).map((a) => a.id)).toEqual(['AL-0', 'AL-1']);
  });
});

describe('splitPlatelets', () => {
  it('separates expired platelet units and sorts available by expiry', () => {
    const units = [
      { id: 'U-1', component: 'Platelets', bloodGroup: 'A+', collectedAt: hoursAgo(60) },
      { id: 'U-2', component: 'Platelets', bloodGroup: 'B+', collectedAt: hoursAgo(108) },
      { id: 'U-3', component: 'Platelets', bloodGroup: 'O-', collectedAt: hoursAgo(130) },
      { id: 'U-4', component: 'Red_Cells', bloodGroup: 'O-', collectedAt: hoursAgo(130) },
    ];
    const { available, expired } = splitPlatelets(units, now);
    expect(available.map((u) => u.id)).toEqual(['U-2', 'U-1']);
    expect(expired.map((u) => u.id)).toEqual(['U-3']);
  });
});
