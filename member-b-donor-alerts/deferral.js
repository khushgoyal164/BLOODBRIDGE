// Deferral_Checker (Member B). Simplified demo rules, not clinical guidance.
import { addDays, daysBetween, ageInYears } from '../shared/dates.js';
import { COMPONENTS } from '../member-a-database-matching/blood-groups.js';

export const INTERVAL_DAYS = { Red_Cells: 56, Platelets: 7, Plasma: 28 };
export const TATTOO_DAYS = 90;

const isBlank = (value) => value === null || value === undefined || value === '';

// Returns { eligible, reasons: [{ code, message, until }], until } for one component.
export function checkDeferral(donor, component, now) {
  const reasons = [];
  const add = (code, message, until = null) => reasons.push({ code, message, until });

  const age = ageInYears(donor.dob, now);
  if (age < 18 || age > 65) add('AGE', 'age out of range');

  if (Number(donor.weightKg) < 50) add('WEIGHT', 'weight below 50 kg');

  if (Number(donor.hemoglobin) < 12.5) add('HB', 'low hemoglobin');

  if (!isBlank(donor.tattooDate) && daysBetween(donor.tattooDate, now) < TATTOO_DAYS) {
    add('TATTOO', 'recent tattoo or piercing', addDays(donor.tattooDate, TATTOO_DAYS));
  }

  if (donor.illness === true || donor.illness === 'true') {
    add('ILLNESS', 'current illness or antibiotics');
  }

  const last = donor.lastDonation?.[component];
  const interval = INTERVAL_DAYS[component];
  if (!isBlank(last) && interval !== undefined && daysBetween(last, now) < interval) {
    add('INTERVAL', 'donation interval not met', addDays(last, interval));
  }

  let until = null;
  for (const reason of reasons) {
    if (reason.until && (!until || reason.until > until)) until = reason.until;
  }

  return { eligible: reasons.length === 0, reasons, until };
}

// Returns { Red_Cells, Platelets, Plasma } deferral results.
export function checkAllComponents(donor, now) {
  const result = {};
  for (const component of COMPONENTS) result[component] = checkDeferral(donor, component, now);
  return result;
}
