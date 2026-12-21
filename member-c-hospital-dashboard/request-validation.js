// Emergency request form validation (Member C). Req 5.4, 5.5.
import { BLOOD_GROUPS, COMPONENTS } from '../member-a-database-matching/blood-groups.js';

export const URGENCY_LEVELS = ['Critical', 'Urgent', 'Routine'];

const FIELDS = ['hospital', 'patientGroup', 'component', 'units', 'urgency', 'phone'];

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

/**
 * Validate an emergency request form.
 * @param {object} form
 * @returns {{ valid: boolean, errors: { [field: string]: string } }}
 */
export function validateRequest(form = {}) {
  const errors = {};

  for (const field of FIELDS) {
    if (isBlank(form[field])) errors[field] = 'Required';
  }

  if (!errors.units) {
    const text = String(form.units).trim();
    const n = Number(text);
    if (!/^\d+$/.test(text) || n < 1 || n > 10) {
      errors.units = 'Units must be a whole number from 1 to 10';
    }
  }
  if (!errors.patientGroup && !BLOOD_GROUPS.includes(form.patientGroup)) {
    errors.patientGroup = 'Invalid blood group';
  }
  if (!errors.component && !COMPONENTS.includes(form.component)) {
    errors.component = 'Invalid component';
  }
  if (!errors.urgency && !URGENCY_LEVELS.includes(form.urgency)) {
    errors.urgency = 'Invalid urgency level';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
