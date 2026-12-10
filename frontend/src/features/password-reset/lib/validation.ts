// The backend's rules, checked before sending so mistakes show next to the field at once. The
// backend checks again and stays authoritative.

/** ResetPasswordDto.token: the 64-character hexadecimal code from the email. */
const CODE = /^[a-f0-9]{64}$/i;

/** Spaces and line breaks that come along when the code is copied out of an email. */
export function cleanCode(value: string): string {
  return value.replace(/\s+/g, "");
}

export function isResetCode(value: string): boolean {
  return CODE.test(value);
}

/** A rough shape check only; the backend's IsEmail decides. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
