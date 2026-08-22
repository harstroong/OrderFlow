/**
 * Phone number normalization for outbound WhatsApp sends.
 *
 * Per Phase 9 spec section 22: use customers.phone only, normalize, and fail
 * safely (return null, never send) on anything invalid — never guess a
 * country code, never silently rewrite a number into something the
 * customer didn't actually provide.
 *
 * OrderFlow is an Indonesia-only product end-to-end (IDR-only currency,
 * Bahasa Indonesia UI/copy, Duitku — an Indonesia-only payment gateway, as
 * the sole active payment provider). Given that, the one normalization rule
 * implemented here — treating a locally-formatted "08..." number as the
 * Indonesian "+62..." number — is not "guessing between multiple possible
 * countries"; it is the single deterministic rule appropriate for the one
 * market this product serves, applied consistently, never inferred
 * per-number. Any input that doesn't cleanly match the Indonesian "0..." or
 * already-international "62..."/"+62..." shape is rejected outright rather
 * than coerced.
 */

const MIN_NATIONAL_DIGITS = 9; // Indonesian mobile numbers are 10-13 digits after the leading 0/62.
const MAX_NATIONAL_DIGITS = 13;

/**
 * Returns the WhatsApp-Cloud-API-ready number ("62812xxxxxxxx", digits
 * only, no leading + or 0), or null if the stored value is missing or
 * cannot be confidently normalized.
 */
export function normalizeIndonesianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const digitsOnly = raw.replace(/[^\d+]/g, "");
  if (!digitsOnly) return null;

  if (digitsOnly.startsWith("+62")) {
    const rest = digitsOnly.slice(3);
    return isPlausibleNationalNumber(rest) ? `62${rest}` : null;
  }

  if (digitsOnly.startsWith("62")) {
    const rest = digitsOnly.slice(2);
    return isPlausibleNationalNumber(rest) ? `62${rest}` : null;
  }

  if (digitsOnly.startsWith("0")) {
    const rest = digitsOnly.slice(1);
    return isPlausibleNationalNumber(rest) ? `62${rest}` : null;
  }

  // Doesn't match any known-good Indonesian shape — fail safely rather than guess.
  return null;
}

function isPlausibleNationalNumber(rest: string): boolean {
  return /^\d+$/.test(rest) && rest.length >= MIN_NATIONAL_DIGITS && rest.length <= MAX_NATIONAL_DIGITS;
}

/** Masks a normalized/raw phone number for display, e.g. "0812•••••789". */
export function maskPhone(raw: string | null | undefined): string {
  if (!raw) return "-";
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return "•".repeat(digits.length || 3);
  const prefix = digits.slice(0, 4);
  const suffix = digits.slice(-3);
  return `${prefix}${"•".repeat(Math.max(digits.length - 7, 3))}${suffix}`;
}
