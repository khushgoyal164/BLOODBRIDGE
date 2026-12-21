// Dashboard logic (Member C): pure helpers for the hospital dashboard.
// `now` is always passed in so tests control time.

import { BLOOD_GROUPS, COMPONENTS } from '../member-a-database-matching/blood-groups.js';
import { getExpiry, getStatus } from './expiry.js';

const SHORTAGE_THRESHOLD = 3;
const URGENCY_RANK = { Critical: 0, Urgent: 1, Routine: 2 };

const time = (value) => new Date(value).getTime();

/**
 * Count non-expired units per Blood_Group and Component (Req 9.1, 9.2).
 * @returns {{ [group: string]: { [component: string]: { count: number, shortage: boolean } } }}
 */
export function countInventory(units, now) {
  const counts = {};
  for (const group of BLOOD_GROUPS) {
    counts[group] = {};
    for (const component of COMPONENTS) counts[group][component] = 0;
  }
  for (const unit of units) {
    if (counts[unit.bloodGroup]?.[unit.component] === undefined) continue;
    if (getStatus(unit, now) !== 'Expired') counts[unit.bloodGroup][unit.component] += 1;
  }
  const result = {};
  for (const group of BLOOD_GROUPS) {
    result[group] = {};
    for (const component of COMPONENTS) {
      const count = counts[group][component];
      result[group][component] = { count, shortage: count < SHORTAGE_THRESHOLD };
    }
  }
  return result;
}

/**
 * Open requests only, by urgency (Critical, Urgent, Routine) then createdAt ascending (Req 9.3).
 */
export function sortOpenRequests(requests) {
  return requests
    .filter((r) => r.status === 'Open')
    .sort(
      (a, b) =>
        URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || time(a.createdAt) - time(b.createdAt),
    );
}

/**
 * Most recent alerts by sentAt descending, first `limit` (Req 9.6).
 */
export function recentAlerts(alerts, limit = 20) {
  return [...alerts].sort((a, b) => time(b.sentAt) - time(a.sentAt)).slice(0, limit);
}

/**
 * Split Platelets units into available (sorted by expiry ascending) and expired (Req 7.5).
 */
export function splitPlatelets(units, now) {
  const available = [];
  const expired = [];
  for (const unit of units) {
    if (unit.component !== 'Platelets') continue;
    (getStatus(unit, now) === 'Expired' ? expired : available).push(unit);
  }
  available.sort((a, b) => getExpiry(a).getTime() - getExpiry(b).getTime());
  return { available, expired };
}
