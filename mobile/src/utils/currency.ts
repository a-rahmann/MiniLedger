/**
 * Currency and Date formatting utilities for MiniLedger
 */
import { CurrencyItem } from '../types';

export const AVAILABLE_CURRENCIES: CurrencyItem[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳' },
  { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸' },
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', flag: '🇦🇪' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', flag: '🇸🇦' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', flag: '🇨🇦' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵' }
];

export function getCurrencyItem(code: string = 'INR'): CurrencyItem {
  const found = AVAILABLE_CURRENCIES.find((c) => c.code.toUpperCase() === code.toUpperCase());
  return found || AVAILABLE_CURRENCIES[0];
}

/**
 * Format numeric amount into selected currency standard
 */
export function formatCurrency(
  amount: number,
  currencyCode: string = 'INR',
  showDecimals: boolean = false
): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    const cur = getCurrencyItem(currencyCode);
    return `${cur.symbol}0`;
  }

  const cur = getCurrencyItem(currencyCode);
  const symbol = cur.symbol;

  const isJPY = cur.code === 'JPY';
  const effectiveShowDecimals = isJPY ? false : showDecimals;

  const fixed = effectiveShowDecimals ? amount.toFixed(2) : Math.round(amount).toString();
  const parts = fixed.split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1] ? `.${parts[1]}` : '';

  const isNegative = integerPart.startsWith('-');
  if (isNegative) {
    integerPart = integerPart.substring(1);
  }

  let formattedInteger = integerPart;

  if (cur.code === 'INR') {
    // Indian Numbering System formatting (last 3 digits, then groups of 2)
    let lastThree = integerPart.substring(integerPart.length - 3);
    const otherNumbers = integerPart.substring(0, integerPart.length - 3);
    if (otherNumbers !== '') {
      lastThree = ',' + lastThree;
    }
    formattedInteger = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  } else {
    // Standard international thousands separator
    formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const sign = isNegative ? '-' : '';

  // Arabic script currencies like AED / SAR look best with space or postfix, but prefix standard is clear
  if (cur.code === 'AED' || cur.code === 'SAR') {
    return `${sign}${formattedInteger}${decimalPart} ${symbol}`;
  }

  return `${sign}${symbol}${formattedInteger}${decimalPart}`;
}

/**
 * Backward compatibility alias for INR
 */
export function formatINR(amount: number, showDecimals: boolean = false): string {
  return formatCurrency(amount, 'INR', showDecimals);
}

/**
 * Formats ISO date string (YYYY-MM-DD) into readable format like "25 Oct 2026"
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length !== 3) return dateStr;
    const year = parseInt(parts[0], 10);
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);

    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];

    return `${day} ${monthNames[monthIndex] || ''} ${year}`;
  } catch {
    return dateStr;
  }
}

/**
 * Returns human-friendly overdue or remaining status text
 */
export function getDueStatusText(dueDateStr: string, isOverdue: boolean, isRepaid: boolean): string {
  if (isRepaid) {
    return 'Repaid';
  }

  if (isOverdue) {
    return `Overdue (${formatDate(dueDateStr)})`;
  }

  return `Due ${formatDate(dueDateStr)}`;
}
