/**
 * Luhn Algorithm Check & Card Brand Detection
 * SECURITY: Used ONLY for upfront validation. Card number is NEVER persisted or logged.
 */

export function isValidLuhn(cardNumber: string | number | null | undefined): boolean {
  const digits = String(cardNumber || "").replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function detectCardBrand(cardNumber: string | number | null | undefined): string {
  const cleaned = String(cardNumber || "").replace(/\D/g, "");
  if (/^4/.test(cleaned)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(cleaned)) return "Mastercard";
  if (/^(60|65|81|82)/.test(cleaned)) return "RuPay";
  if (/^3[47]/.test(cleaned)) return "American Express";
  return "Card";
}
