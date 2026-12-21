// Member B: Deferral_Checker (Requirement 4).
// Decides whether a donor may donate a given component on a given date.
// Medical rules are simplified for a demo and are not clinical guidance.
//
// The date helpers and COMPONENTS list below are local stand-ins. They match the
// interfaces in the design for shared/dates.js (task 1.2) and Member A's
// blood-groups.js (task 2.1). Swap these for imports once those files exist:
//   import { addDays, daysBetween, ageInYears } from '../shared/dates.js';
//   import { COMPONENTS } from '../member-a-database-matching/blood-groups.js';

export const COMPONENTS = ['Red_Cells', 'Platelets', 'Plasma'];

export const MIN_AGE = 18;
export const MAX_AGE = 65;
export const MIN_WEIGHT_KG = 50;
export const MIN_HEMOGLOBIN = 12.5;
export const TATTOO_DEFERRAL_DAYS = 90;
export const DONATION_INTERVAL_DAYS = { Red_Cells: 56, Platelets: 7, Plasma: 28 };

export const MESSAGES = {
  AGE: 'age out of range',
  WEIGHT: 'weight below 50 kg',
  HB: 'low hemoglobin',
  TATTOO: 'recent tattoo or piercing',
  ILLNESS: 'current illness or antibiotics',
  INTERVAL: 'donation interval not met',
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// ---- Local date helpers (same contract as shared/dates.js in the design) ----

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function addDays(date, n) {
  return new Date(date.getTime() + n * MS_PER_DAY);
}

// Whole days between two dates, counted on UTC calendar dates.
function daysBetween(earlier, later) {
  const a = Date.UTC(earlier.getUTCFullYear(), earlier.getUTCMonth(), earlier.getUTCDate());
  const b = Date.UTC(later.getUTCFullYear(), later.getUTCMonth(), later.getUTCDate());
  return Math.round((b - a) / MS_PER_DAY);
}

// Calendar age in whole years on onDate (UTC).
function ageInYears(dob, onDate) {
  let age = onDate.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    onDate.getUTCMonth() < dob.getUTCMonth() ||
    (onDate.getUTCMonth() === dob.getUTCMonth() && onDate.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

// ---- Deferral check ----

/**
 * @param {object} donor  Donor record (see Data Models in design.md).
 * @param {'Red_Cells'|'Platelets'|'Plasma'} component
 * @param {Date} now  Check date.
 * @returns {{ eligible: boolean,
 *             reasons: { code: string, message: string, until: Date|null }[],
 *             until: Date|null }}
 */
export function checkDeferral(donor, component, now) {
  if (!COMPONENTS.includes(component)) {
    throw new Error(`Unknown component: ${component}`);
  }
  const checkDate = toDate(now);
  if (!checkDate) throw new Error('checkDeferral needs a valid check date');

  const reasons = [];
  const add = (code, until = null) => reasons.push({ code, message: MESSAGES[code], until });

  // AGE (Req 4.1)
  const dob = toDate(donor.dob);
  if (dob) {
    const age = ageInYears(dob, checkDate);
    if (age < MIN_AGE || age > MAX_AGE) add('AGE');
  }

  // WEIGHT (Req 4.2)
  if (Number(donor.weightKg) < MIN_WEIGHT_KG) add('WEIGHT');

  // HB (Req 4.3)
  if (Number(donor.hemoglobin) < MIN_HEMOGLOBIN) add('HB');

  // TATTOO (Req 4.4)
  const tattoo = toDate(donor.tattooDate);
  if (tattoo && daysBetween(tattoo, checkDate) < TATTOO_DEFERRAL_DAYS) {
    add('TATTOO', addDays(tattoo, TATTOO_DEFERRAL_DAYS));
  }

  // ILLNESS (Req 4.5)
  if (donor.illness === true) add('ILLNESS');

  // INTERVAL for this component only (Req 4.6, 4.7, 4.8)
  
  
  
  
  
  const last = toDate(donor.lastDonation?.[component]);
  
  const interval = DONATION_INTERVAL_DAYS[component];
  if (last && daysBetween(last, checkDate) < interval) {
    add('INTERVAL', addDays(last, interval));
  }

  // Combine (Req 4.9, 4.10)
  let until = null;
  for (const r of reasons) {
    if (r.until && (!until || r.until > until)) until = r.until;
  }

  return { eligible: reasons.length === 0, reasons, until };
}

/**
 * @returns {{ Red_Cells: object, Platelets: object, Plasma: object }}
 */
export function checkAllComponents(donor, now) {
  const result = {};
  for (const component of COMPONENTS) {
    result[component] = checkDeferral(donor, component, now);
  }
  return result;
}
