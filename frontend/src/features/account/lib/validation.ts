// The backend's rules, checked before sending so mistakes show next to the field at once. The
// backend checks again and stays authoritative.

export const NAME_MAX = 100;

/** UpdateProfileDto.phone: an optional "+" and 7 to 15 digits. */
const PHONE = /^\+?\d{7,15}$/;

export function isValidPhone(value: string): boolean {
  return PHONE.test(value);
}

/** Spaces, dashes and brackets in a phone number, removed the same way the backend does. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s()-]/g, "");
}

export type PasswordProblem = "tooShort" | "needsLetter" | "needsDigit" | "tooLong";

/**
 * The shared password rule, in the same order as the backend's `passwordRuleViolation`
 * (backend/src/common/validation/password.ts): at least 8 characters, a letter, a digit (any
 * script), and at most 72 bytes in UTF-8 (bcrypt's limit). The value is never trimmed.
 */
export function passwordProblem(value: string): PasswordProblem | null {
  if (Array.from(value).length < 8) return "tooShort";
  if (!/\p{L}/u.test(value)) return "needsLetter";
  if (!/\p{Nd}/u.test(value)) return "needsDigit";
  if (new TextEncoder().encode(value).length > 72) return "tooLong";
  return null;
}
