/**
 * Phone Number Validation & Normalization Utility
 * Supports Indian phone numbers (+91) with standard formats.
 */

export interface PhoneValidationResult {
  isValid: boolean;
  normalized?: string;
  error?: string;
}

export function validateAndNormalizePhone(rawPhone: string): PhoneValidationResult {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { isValid: false, error: 'Phone number is required.' };
  }

  // Remove spaces, hyphens, parentheses
  let cleaned = rawPhone.replace(/[\s\-()]/g, '');

  // Handle +91 or 91 or 0 prefix
  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.substring(3);
  } else if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.substring(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.substring(1);
  }

  // Check 10-digit Indian mobile format (starting with 6, 7, 8, 9)
  const indianMobileRegex = /^[6-9]\d{9}$/;
  if (!indianMobileRegex.test(cleaned)) {
    return {
      isValid: false,
      error: 'Please enter a valid 10-digit Indian mobile number.'
    };
  }

  return {
    isValid: true,
    normalized: `+91${cleaned}`
  };
}
