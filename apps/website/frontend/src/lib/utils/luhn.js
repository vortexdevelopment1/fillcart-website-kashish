/**
 * Luhn checksum algorithm for credit/debit card validation
 * Returns true if rawNumber passes Mod 10 verification
 */
export function isValidLuhn(rawNumber) {
  if (!rawNumber || typeof rawNumber !== "string") return false;
  const sanitized = rawNumber.replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(sanitized)) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = sanitized.length - 1; i >= 0; i--) {
    let digit = parseInt(sanitized.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Format card number with spaces every 4 digits (e.g. 4000 0000 0000 0002)
 */
export function formatCardNumber(value) {
  if (!value) return "";
  const cleaned = value.replace(/\D/g, "").slice(0, 19);
  return cleaned.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Format expiry as MM/YY
 */
export function formatExpiry(value) {
  if (!value) return "";
  const cleaned = value.replace(/\D/g, "").slice(0, 4);
  if (cleaned.length >= 3) {
    return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`;
  }
  return cleaned;
}

/**
 * Detect general card brand for display
 */
export function getCardBrand(rawNumber) {
  const sanitized = (rawNumber || "").replace(/[\s-]/g, "");
  if (/^4/.test(sanitized)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(sanitized)) return "Mastercard";
  if (/^6(011|5)/.test(sanitized) || /^508[5-9]/.test(sanitized) || /^652[1-2]/.test(sanitized)) return "RuPay";
  if (/^3[47]/.test(sanitized)) return "Amex";
  return "Card";
}
