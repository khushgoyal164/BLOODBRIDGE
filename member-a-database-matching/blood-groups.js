// Blood groups, components, and ABO/Rh compatibility rules (Member A).
// Medical rules are simplified for a demo and are not clinical guidance.

/** All eight Blood_Group values. */
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** All Component values. */
export const COMPONENTS = ['Red_Cells', 'Platelets', 'Plasma'];

/**
 * Split a Blood_Group string into its ABO and Rh parts.
 * @param {string} group e.g. "AB-"
 * @returns {{ abo: 'A'|'B'|'AB'|'O', rh: '+'|'-' }}
 * @throws {Error} if the group is not one of BLOOD_GROUPS
 */
export function parseGroup(group) {
  if (!BLOOD_GROUPS.includes(group)) {
    throw new Error(`Invalid blood group: ${JSON.stringify(group)}`);
  }
  return { abo: group.slice(0, -1), rh: group.slice(-1) };
}

/**
 * ABO antigens present on red cells of the given ABO type.
 * @param {'A'|'B'|'AB'|'O'} abo
 * @returns {Set<'A'|'B'>} O → empty set, AB → {A, B}
 * @throws {Error} if abo is not a valid ABO type
 */
export function antigens(abo) {
  switch (abo) {
    case 'A': return new Set(['A']);
    case 'B': return new Set(['B']);
    case 'AB': return new Set(['A', 'B']);
    case 'O': return new Set();
    default: throw new Error(`Invalid ABO type: ${JSON.stringify(abo)}`);
  }
}

/** @returns {boolean} true if every element of a is in b */
function isSubset(a, b) {
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

/**
 * Whether a donor's Blood_Group is compatible with a patient's for a Component.
 * - Red_Cells: donor antigens ⊆ patient antigens, and patient Rh+ or donor Rh- (Req 6.1–6.3)
 * - Plasma: patient antigens ⊆ donor antigens, Rh ignored (Req 6.4)
 * - Platelets: same ABO rule as Plasma, Rh ignored (Req 6.5)
 * @param {string} donorGroup
 * @param {string} patientGroup
 * @param {'Red_Cells'|'Platelets'|'Plasma'} component
 * @returns {boolean}
 * @throws {Error} on an invalid blood group or unknown component
 */
export function isCompatible(donorGroup, patientGroup, component) {
  const donor = parseGroup(donorGroup);
  const patient = parseGroup(patientGroup);
  const donorAg = antigens(donor.abo);
  const patientAg = antigens(patient.abo);

  switch (component) {
    case 'Red_Cells':
      return isSubset(donorAg, patientAg) && (patient.rh === '+' || donor.rh === '-');
    case 'Plasma':
    case 'Platelets':
      return isSubset(patientAg, donorAg);
    default:
      throw new Error(`Unknown component: ${JSON.stringify(component)}`);
  }
}
