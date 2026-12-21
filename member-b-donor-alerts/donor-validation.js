// Donor registration form validation (Member B). Req 3.4, 3.5, 3.6.
import { BLOOD_GROUPS } from '../member-a-database-matching/blood-groups.js';

/** Fields that must not be blank. Last donation dates, tattooDate and illness are optional. */
export const REQUIRED_FIELDS = ['name', 'phone', 'city', 'dob', 'weightKg', 'hemoglobin', 'bloodGroup'];

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

/**
 * Validate a donor registration form.
 * @param {object} form
 * @param {object[]} existingDonors
 * @returns {{ valid: boolean, errors: { [field: string]: string } }}
 */
export function validateDonor(form, existingDonors = []) {
  const errors = {};

  for (const field of REQUIRED_FIELDS) {
    if (isBlank(form?.[field])) errors[field] = 'Required';
  }

  if (!errors.bloodGroup && !BLOOD_GROUPS.includes(String(form.bloodGroup).trim())) {
    errors.bloodGroup = 'Invalid blood group';
  }

  if (!errors.phone) {
    const phone = String(form.phone).trim();
    if (existingDonors.some((d) => String(d?.phone ?? '').trim() === phone)) {
      errors.phone = 'Phone number already registered';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
