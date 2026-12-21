// Expiry_Tracker (Member C): shelf life, expiry, and countdown helpers.
// Pure functions; `now` is always passed in so tests control time.
// Medical rules are simplified for a demo and are not clinical guidance.

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const WARNING_HOURS = 24;

export const SHELF_LIFE_HOURS = Object.freeze({
  Red_Cells: 42 * 24,
  Platelets: 120,
  Plasma: 365 * 24,
});

function toDate(value) {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Expiry date-time of a unit: collectedAt + shelf life of its component (Req 7.1).
 * @param {{ component: string, collectedAt: string|Date }} unit
 * @returns {Date}
 */
export function getExpiry(unit) {
  const hours = SHELF_LIFE_HOURS[unit.component];
  if (hours === undefined) {
    throw new Error(`Unknown component: ${unit.component}`);
  }
  return new Date(toDate(unit.collectedAt).getTime() + hours * MS_PER_HOUR);
}

/**
 * Status of a unit at `now` (Req 7.3, 7.4).
 * 'Expired' when remaining <= 0, 'Warning' when remaining < 24 h, else 'OK'.
 * @returns {'OK'|'Warning'|'Expired'}
 */
export function getStatus(unit, now) {
  const remaining = getExpiry(unit).getTime() - toDate(now).getTime();
  if (remaining <= 0) return 'Expired';
  if (remaining < WARNING_HOURS * MS_PER_HOUR) return 'Warning';
  return 'OK';
}

/**
 * Split a duration into days, hours, and minutes (Req 7.2).
 * Based on floor(ms / 60000) total minutes; negative values are treated as 0.
 * @param {number} ms
 * @returns {{ days: number, hours: number, minutes: number, text: string }}
 */
export function formatRemaining(ms) {
  const totalMinutes = Math.max(0, Math.floor(ms / MS_PER_MINUTE));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return { days, hours, minutes, text: `${days}d ${pad(hours)}h ${pad(minutes)}m` };
}
