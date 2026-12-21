// Matching_Engine (Member A). Simplified demo rules, not clinical guidance.
import { isCompatible, parseGroup } from './blood-groups.js';
import { checkDeferral } from '../member-b-donor-alerts/deferral.js';
import { getExpiry } from '../member-c-hospital-dashboard/expiry.js';

export const RH_WARNING = 'Rh mismatch: consider anti-D';

/**
 * Sort key for a donor, lower is better (Req 6.6–6.8).
 * [exact group, (Platelets) ABO identical, (Platelets + Rh- patient) donor Rh-]
 * @returns {number[]}
 */
export function donorRankKey(donorGroup, patientGroup, component) {
  const donor = parseGroup(donorGroup);
  const patient = parseGroup(patientGroup);
  const platelets = component === 'Platelets';
  return [
    donorGroup === patientGroup ? 0 : 1,
    platelets && donor.abo !== patient.abo ? 1 : 0,
    platelets && patient.rh === '-' && donor.rh !== '-' ? 1 : 0,
  ];
}

function compareKeys(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Compatible, eligible donors ranked best first (Req 6.6–6.9, 6.11).
 * @returns {{ donor, rank: number, warning: string|null }[]}
 */
export function matchDonors(request, donors, now) {
  const { patientGroup, component } = request;
  const patientRhNeg = parseGroup(patientGroup).rh === '-';
  return donors
    .filter((d) => isCompatible(d.bloodGroup, patientGroup, component))
    .filter((d) => checkDeferral(d, component, now).eligible)
    .map((donor) => ({ donor, key: donorRankKey(donor.bloodGroup, patientGroup, component) }))
    .sort((a, b) => compareKeys(a.key, b.key) || byId(a.donor, b.donor))
    .map(({ donor }, i) => ({
      donor,
      rank: i + 1,
      warning:
        component === 'Platelets' && patientRhNeg && parseGroup(donor.bloodGroup).rh === '+'
          ? RH_WARNING
          : null,
    }));
}

/**
 * Compatible donors who are deferred for the requested component, with reasons.
 * @returns {{ donor, reasons: { code, message, until }[] }[]} sorted by donor id
 */
export function deferredMatches(request, donors, now) {
  const { patientGroup, component } = request;
  return donors
    .filter((d) => isCompatible(d.bloodGroup, patientGroup, component))
    .map((donor) => ({ donor, result: checkDeferral(donor, component, now) }))
    .filter(({ result }) => !result.eligible)
    .sort((a, b) => byId(a.donor, b.donor))
    .map(({ donor, result }) => ({ donor, reasons: result.reasons }));
}

/**
 * Unexpired, compatible units of the requested component, earliest expiry first (Req 6.10).
 * @returns {object[]} new array; input is not mutated
 */
export function matchInventory(request, units, now) {
  const { patientGroup, component } = request;
  const nowMs = new Date(now).getTime();
  return units
    .filter((u) => u.component === component)
    .filter((u) => isCompatible(u.bloodGroup, patientGroup, component))
    .map((unit) => ({ unit, expiry: getExpiry(unit).getTime() }))
    .filter(({ expiry }) => expiry > nowMs)
    .sort((a, b) => a.expiry - b.expiry)
    .map(({ unit }) => unit);
}
