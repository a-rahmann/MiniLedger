import { validateAndNormalizePhone } from '../../src/utils/phone';
import { validateAmount, validateDueDate, validateFriendName } from '../../src/utils/validation';
import { generateOtp, hashOtp, verifyOtpHash } from '../../src/utils/otp';

describe('Validation Utilities', () => {
  describe('Phone Number Validation & Normalization', () => {
    it('should validate and normalize a standard 10-digit Indian phone number', () => {
      const res = validateAndNormalizePhone('9876543210');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+919876543210');
    });

    it('should normalize numbers starting with +91', () => {
      const res = validateAndNormalizePhone('+919876543210');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+919876543210');
    });

    it('should handle numbers with spaces and dashes', () => {
      const res = validateAndNormalizePhone('+91 98765-43210');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+919876543210');
    });

    it('should handle numbers with leading zero', () => {
      const res = validateAndNormalizePhone('09876543210');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('+919876543210');
    });

    it('should reject invalid length or non-numeric characters', () => {
      expect(validateAndNormalizePhone('12345').isValid).toBe(false);
      expect(validateAndNormalizePhone('987654321000').isValid).toBe(false);
      expect(validateAndNormalizePhone('abcdefghij').isValid).toBe(false);
      expect(validateAndNormalizePhone('').isValid).toBe(false);
    });

    it('should reject numbers not starting with 6, 7, 8, or 9', () => {
      expect(validateAndNormalizePhone('1234567890').isValid).toBe(false);
      expect(validateAndNormalizePhone('2345678901').isValid).toBe(false);
      expect(validateAndNormalizePhone('5432109876').isValid).toBe(false);
    });
  });

  describe('Amount Validation', () => {
    it('should accept valid positive integer amounts', () => {
      const res = validateAmount(2500);
      expect(res.isValid).toBe(true);
      expect(res.parsedAmount).toBe(2500);
    });

    it('should accept valid amounts with 1 or 2 decimal places', () => {
      const res1 = validateAmount('2500.5');
      expect(res1.isValid).toBe(true);
      expect(res1.parsedAmount).toBe(2500.5);

      const res2 = validateAmount(120.75);
      expect(res2.isValid).toBe(true);
      expect(res2.parsedAmount).toBe(120.75);
    });

    it('should reject zero and negative amounts', () => {
      expect(validateAmount(0).isValid).toBe(false);
      expect(validateAmount(-50).isValid).toBe(false);
    });

    it('should reject amounts with more than 2 decimal places', () => {
      expect(validateAmount(10.555).isValid).toBe(false);
      expect(validateAmount('99.999').isValid).toBe(false);
    });

    it('should reject non-numeric and special values', () => {
      expect(validateAmount('abc').isValid).toBe(false);
      expect(validateAmount(NaN).isValid).toBe(false);
      expect(validateAmount(Infinity).isValid).toBe(false);
      expect(validateAmount(null).isValid).toBe(false);
      expect(validateAmount(undefined).isValid).toBe(false);
    });
  });

  describe('Due Date Validation', () => {
    it('should accept valid ISO dates in YYYY-MM-DD format', () => {
      const res = validateDueDate('2026-12-31');
      expect(res.isValid).toBe(true);
      expect(res.normalizedDate).toBe('2026-12-31');
    });

    it('should reject non-ISO or malformed dates', () => {
      expect(validateDueDate('31-12-2026').isValid).toBe(false);
      expect(validateDueDate('12/31/2026').isValid).toBe(false);
      expect(validateDueDate('invalid-date').isValid).toBe(false);
      expect(validateDueDate('').isValid).toBe(false);
    });

    it('should reject impossible calendar dates like Feb 31', () => {
      expect(validateDueDate('2026-02-31').isValid).toBe(false);
      expect(validateDueDate('2026-04-31').isValid).toBe(false); // April has 30 days
      expect(validateDueDate('2026-13-01').isValid).toBe(false); // Month 13
    });
  });

  describe('Friend Name Validation', () => {
    it('should accept valid trimmed names', () => {
      const res = validateFriendName('  Rahul Sharma  ');
      expect(res.isValid).toBe(true);
      expect(res.normalizedName).toBe('Rahul Sharma');
    });

    it('should reject empty or whitespace-only names', () => {
      expect(validateFriendName('').isValid).toBe(false);
      expect(validateFriendName('   ').isValid).toBe(false);
      expect(validateFriendName(null).isValid).toBe(false);
    });
  });

  describe('OTP Generation and Verification', () => {
    it('should generate a 6-digit numeric OTP', () => {
      const otp = generateOtp();
      expect(otp).toHaveLength(6);
      expect(Number(otp)).toBeGreaterThanOrEqual(100000);
      expect(Number(otp)).toBeLessThanOrEqual(999999);
    });

    it('should hash and correctly verify matching OTP', () => {
      const otp = '654321';
      const hash = hashOtp(otp);
      expect(verifyOtpHash(otp, hash)).toBe(true);
    });

    it('should reject mismatched OTP', () => {
      const otp = '654321';
      const hash = hashOtp(otp);
      expect(verifyOtpHash('123456', hash)).toBe(false);
    });
  });
});
