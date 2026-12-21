import { describe, it, expect } from 'vitest';
import { validateRequest } from '../request-validation.js';

const validForm = {
  hospital: 'City Hospital',
  patientGroup: 'O-',
  component: 'Platelets',
  units: '2',
  urgency: 'Critical',
  phone: '0700000000',
};

describe('validateRequest', () => {
  it('accepts a valid form (numeric string or number units)', () => {
    expect(validateRequest(validForm)).toEqual({ valid: true, errors: {} });
    expect(validateRequest({ ...validForm, units: 10 }).valid).toBe(true);
    expect(validateRequest({ ...validForm, units: '1' }).valid).toBe(true);
  });

  it('rejects units that are not whole numbers from 1 to 10', () => {
    for (const units of ['2.5', '0', '11', 'abc', -1]) {
      const result = validateRequest({ ...validForm, units });
      expect(result.valid).toBe(false);
      expect(result.errors.units).toBe('Units must be a whole number from 1 to 10');
    }
  });

  it('returns "Required" for exactly the blank field', () => {
    for (const field of Object.keys(validForm)) {
      const result = validateRequest({ ...validForm, [field]: '' });
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual({ [field]: 'Required' });
    }
  });

  it('rejects unknown blood group, component, and urgency', () => {
    const result = validateRequest({
      ...validForm,
      patientGroup: 'C+',
      component: 'Blood',
      urgency: 'Soon',
    });
    expect(result.valid).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(['component', 'patientGroup', 'urgency']);
  });
});
