/**
 * Currency and Date formatting utilities for MiniLedger
 */

/**
 * Format numeric amount into standard Indian Rupee representation (e.g. ₹2,500.00 or ₹2,500)
 */
export function formatINR(amount: number, showDecimals: boolean = false): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return '₹0';
  }

  const fixed = showDecimals ? amount.toFixed(2) : Math.round(amount).toString();
  const parts = fixed.split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1] ? `.${parts[1]}` : '';

  // Indian Numbering System formatting (last 3 digits, then groups of 2)
  const isNegative = integerPart.startsWith('-');
  if (isNegative) {
    integerPart = integerPart.substring(1);
  }

  let lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInteger =
    otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;

  const sign = isNegative ? '-' : '';
  return `${sign}₹${formattedInteger}${decimalPart}`;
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
