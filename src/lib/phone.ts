/**
 * Shared Indian Mobile Phone Validation & Formatting Utility
 * Used across Customer Storefront, Checkout, Tracking, Invoices, Partner & Admin.
 */

const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

/**
 * Strips spaces, hyphens, parentheses, +91, leading 91, or leading 0.
 * Returns normalized 10-digit Indian mobile string, or null if invalid.
 */
export function normalizeIndianMobile(input?: string | null): string | null {
  if (!input) return null;
  const digits = String(input).replace(/\D/g, "");
  if (digits.length === 10 && INDIAN_MOBILE_RE.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith("91") && INDIAN_MOBILE_RE.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0") && INDIAN_MOBILE_RE.test(digits.slice(1))) {
    return digits.slice(1);
  }
  return null;
}

/**
 * Formats a 10-digit Indian mobile number as `+91 XXXXX XXXXX`.
 * Falls back gracefully to input if not valid 10 digits.
 */
export function formatIndianPhone(input?: string | null): string {
  const ten = normalizeIndianMobile(input);
  if (!ten) return (input || "").trim();
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

/**
 * Builds a clickable `tel:+91XXXXXXXXXX` href (or empty string if invalid).
 */
export function buildTelHref(input?: string | null): string {
  const ten = normalizeIndianMobile(input);
  if (!ten) return "";
  return `tel:+91${ten}`;
}

/**
 * Builds a clickable `https://wa.me/91XXXXXXXXXX` href with optional URL-encoded text.
 */
export function buildWhatsAppHref(input?: string | null, message?: string): string {
  const ten = normalizeIndianMobile(input);
  if (!ten) return "";
  const base = `https://wa.me/91${ten}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/**
 * Validates Indian mobile number with clear bilingual error message.
 */
export function validateIndianMobileMessage(
  input: string,
  required = true
): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return required ? "Enter a valid 10-digit Indian mobile number (starting with 6–9)." : null;
  }
  const ten = normalizeIndianMobile(trimmed);
  if (!ten) {
    return "Invalid mobile number. Enter exactly 10 digits starting with 6, 7, 8, or 9 (no letters).";
  }
  return null;
}

export const DEFAULT_PLATFORM_ESCALATION_PHONE = "9363228912";
export const DEFAULT_PLATFORM_ESCALATION_HOURS = "8:00 AM – 9:00 PM IST";
