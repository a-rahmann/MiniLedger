/**
 * Validation utilities for amounts, dates, and common inputs
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates a monetary amount:
 * - Must be a finite number or valid numeric string
 * - Must be strictly greater than 0
 * - Maximum of 2 decimal places allowed
 */
export function validateAmount(amount: unknown): { isValid: boolean; parsedAmount: number; error?: string } {
  if (amount === undefined || amount === null || amount === '') {
    return { isValid: false, parsedAmount: 0, error: 'Amount is required.' };
  }

  const num = typeof amount === 'number' ? amount : Number(amount);

  if (isNaN(num) || !isFinite(num)) {
    return { isValid: false, parsedAmount: 0, error: 'Amount must be a valid number.' };
  }

  if (num <= 0) {
    return { isValid: false, parsedAmount: 0, error: 'Amount must be greater than zero.' };
  }

  // Check decimal places (max 2)
  const amountStr = num.toString();
  if (amountStr.includes('.')) {
    const decimalParts = amountStr.split('.');
    if (decimalParts[1] && decimalParts[1].length > 2) {
      return { isValid: false, parsedAmount: 0, error: 'Amount cannot have more than 2 decimal places.' };
    }
  }

  // Cap at reasonable max (e.g. 100,000,000 INR)
  if (num > 100000000) {
    return { isValid: false, parsedAmount: 0, error: 'Amount exceeds maximum allowed limit (₹10,00,00,000).' };
  }

  return { isValid: true, parsedAmount: Math.round(num * 100) / 100 };
}

/**
 * Validates ISO date in YYYY-MM-DD format and checks if it's a real calendar date
 */
export function validateDueDate(dateStr: unknown): { isValid: boolean; normalizedDate?: string; error?: string } {
  if (!dateStr || typeof dateStr !== 'string') {
    return { isValid: false, error: 'Due date is required.' };
  }

  const trimmed = dateStr.trim();
  const dateRegex = /^(\d{4})-(\d{2})-(\d{2})$/;
  const match = trimmed.match(dateRegex);

  if (!match) {
    return { isValid: false, error: 'Due date must be in YYYY-MM-DD format.' };
  }

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12) {
    return { isValid: false, error: 'Due date has an invalid month.' };
  }

  // Check days in month
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < 1 || day > daysInMonth) {
    return { isValid: false, error: `Due date day must be between 1 and ${daysInMonth} for month ${month}.` };
  }

  if (year < 1900 || year > 2100) {
    return { isValid: false, error: 'Due date year is out of reasonable range.' };
  }

  return { isValid: true, normalizedDate: trimmed };
}

/**
 * Validates friend name
 */
export function validateFriendName(name: unknown): { isValid: boolean; normalizedName?: string; error?: string } {
  if (!name || typeof name !== 'string') {
    return { isValid: false, error: "Friend's name is required." };
  }

  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { isValid: false, error: "Friend's name cannot be empty." };
  }

  if (trimmed.length > 100) {
    return { isValid: false, error: "Friend's name cannot exceed 100 characters." };
  }

  return { isValid: true, normalizedName: trimmed };
}
