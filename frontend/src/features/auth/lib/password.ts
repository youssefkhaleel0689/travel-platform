// The password rules of registration and password changes, checked before sending so the user
// sees the problem at once. They mirror backend/src/common/validation/password.ts; the backend
// stays authoritative and checks again.

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignores everything after 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;

const LETTER = /\p{L}/u;
const DIGIT = /\p{Nd}/u;

export type PasswordProblem = "tooShort" | "needsLetter" | "needsDigit" | "tooLong";

/** The first rule the password breaks, or null when it is valid. The value is never trimmed. */
export function passwordProblem(value: string): PasswordProblem | null {
  // Code points, not UTF-16 units: an emoji counts as one character, as on the backend.
  if (Array.from(value).length < PASSWORD_MIN_LENGTH) return "tooShort";
  if (!LETTER.test(value)) return "needsLetter";
  if (!DIGIT.test(value)) return "needsDigit";
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) return "tooLong";
  return null;
}
