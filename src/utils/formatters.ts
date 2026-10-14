/**
 * AccreditIQ — Universal Formatters & Indian Locale Utilities
 * 
 * Supports:
 * - Indian number grouping (Lakhs and Crores: 12,34,567 instead of 1,234,567)
 * - INR Currency formatting with compact symbols (₹1.25 Cr / ₹45.5 L)
 * - Academic calendar dates (DD MMM YYYY)
 */

/**
 * Formats a number with Indian numerical grouping (thousands, then lakhs, then crores).
 * Example: 1234567 -> "12,34,567"
 */
export function formatIndianNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || isNaN(num)) return '0';
  const parts = num.toString().split('.');
  let lastThree = parts[0].substring(parts[0].length - 3);
  const otherNumbers = parts[0].substring(0, parts[0].length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInt = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  return parts.length > 1 ? `${formattedInt}.${parts[1]}` : formattedInt;
}

/**
 * Formats monetary amounts in Indian Rupees (INR) with standard symbol or compact suffix.
 * Example: 1500000 -> "₹15.00 Lakh"
 * Example: 25000000 -> "₹2.50 Cr"
 */
export function formatIndianCurrency(amount: number | null | undefined, compact: boolean = false): string {
  if (amount === null || amount === undefined || isNaN(amount)) return '₹0';
  if (!compact) {
    return `₹${formatIndianNumber(amount)}`;
  }

  const abs = Math.abs(amount);
  if (abs >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `₹${(amount / 1000).toFixed(1)} K`;
  }
  return `₹${amount.toFixed(0)}`;
}

/**
 * Formats date strings to Indian academic standard (DD MMM YYYY).
 * Example: "2026-10-14" -> "14 Oct 2026"
 */
export function formatAcademicDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateInput);
  }
}
