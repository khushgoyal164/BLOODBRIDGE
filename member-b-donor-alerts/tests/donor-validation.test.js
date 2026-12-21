import { describe, it, expect } from 'vitest';
import { validateDonor } from '../donor-validation.js';

const validForm = {
  name: 'Amina',
  phone: '0700000001',
  city: 'Kampala',
  dob: '1995-04-12',
  weightKg: '62',
  hemoglobin: '13.4',
  bloodGroup: 'O-',
  lastDonation: { Red_Cells: null, Platelets: null, Plasma: null },
  tattooDate: null,
  illness: false,
};

describe('validateDonor', () => {
  it('accepts a valid form', () => {
    expect(validateDonor(validForm, [])).toEqual({ valid: true, errors: {} });
  });

  it('rejects a blank name with "Required"', () => {
    const result = validateDonor({ ...validForm, name: '   ' }, []);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({ name: 'Required' });
  });

  it('rejects an invalid blood group', () => {
    const result = validateDonor({ ...validForm, bloodGroup: 'C+' }, []);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({ bloodGroup: 'Invalid blood group' });
  });

  it('rejects a phone number already registered', () => {
    const existing = [{ id: 'D-0001', phone: '0700000001' }];
    const result = validateDonor({ ...validForm, phone: ' 0700000001 ' }, existing);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({ phone: 'Phone number already registered' });
  });
});
