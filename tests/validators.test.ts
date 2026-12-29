import { describe, expect, it } from 'vitest';
import { validateTaxId } from '../src/lib/taxId.js';
import { validateNationalId } from '../src/lib/nationalId.js';

describe('validateTaxId', () => {
  it.each(['22099131', '04595257', '10458575'])('accepts real-world valid UBN %s', (id) => {
    const r = validateTaxId(id);
    expect(r.valid).toBe(true);
    expect(r.validLegacy).toBe(true);
  });

  it('accepts numbers valid only under the 2023 ÷5 rule', () => {
    expect(validateTaxId('00000005')).toMatchObject({ valid: true, validLegacy: false });
  });

  it('handles the 7th-digit-is-7 special case (10 counted as 1)', () => {
    // sum = 14 → 14 % 5 ≠ 0, but (14 - 9) % 5 = 0
    expect(validateTaxId('00000074')).toMatchObject({ valid: true, validLegacy: false });
    // sum = 19 → (19 - 9) % 10 = 0 → also valid under legacy rule
    expect(validateTaxId('00000079')).toMatchObject({ valid: true, validLegacy: true });
  });

  it('rejects bad checksums and formats', () => {
    expect(validateTaxId('12345678')).toMatchObject({ valid: false, reason: 'checksum_mismatch' });
    expect(validateTaxId('1234567')).toMatchObject({ valid: false, reason: 'must_be_8_digits' });
    expect(validateTaxId('abcdefgh')).toMatchObject({ valid: false, reason: 'must_be_8_digits' });
    expect(validateTaxId(' 22099131 ').valid).toBe(true);
  });
});

describe('validateNationalId', () => {
  it('validates a national ID and extracts metadata', () => {
    expect(validateNationalId('A123456789')).toEqual({
      input: 'A123456789',
      valid: true,
      type: 'national_id',
      gender: 'male',
      region: '臺北市',
    });
  });

  it('is case-insensitive', () => {
    expect(validateNationalId('a123456789').valid).toBe(true);
  });

  it('rejects wrong check digit', () => {
    expect(validateNationalId('A123456788')).toMatchObject({ valid: false, reason: 'checksum_mismatch' });
  });

  it('validates new-format resident certificates', () => {
    expect(validateNationalId('A800000014')).toMatchObject({
      valid: true,
      type: 'resident_certificate_new',
      gender: 'male',
    });
  });

  it('validates old-format resident certificates', () => {
    expect(validateNationalId('AA00000009')).toMatchObject({
      valid: true,
      type: 'resident_certificate_old',
      gender: 'male',
    });
  });

  it('rejects malformed input', () => {
    expect(validateNationalId('A323456789')).toMatchObject({ valid: false, reason: 'invalid_second_character' });
    expect(validateNationalId('123456789')).toMatchObject({ valid: false, reason: 'invalid_format' });
    expect(validateNationalId('')).toMatchObject({ valid: false, reason: 'invalid_format' });
  });
});
