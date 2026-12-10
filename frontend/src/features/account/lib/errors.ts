import { ApiError } from "@/lib/api";

// Backend error codes the account pages translate (Account.errors in messages/*.json), from the
// 4xx answers of /api/users/me, /api/auth/change-password and /api/currencies. Any other code
// falls back to UNKNOWN_ERROR, so the backend's English message is never shown.
export const ACCOUNT_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "UNSUPPORTED_CURRENCY",
  "INVALID_CURRENT_PASSWORD",
  "PASSWORD_UNCHANGED",
  "UPCOMING_BOOKINGS_EXIST",
  "ALREADY_DEACTIVATED",
] as const;

export type AccountErrorCode = (typeof ACCOUNT_ERROR_CODES)[number];

const LOGGED: readonly AccountErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): AccountErrorCode {
  const code =
    error instanceof ApiError && (ACCOUNT_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AccountErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[account]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/** The top-level fields a VALIDATION_FAILED answer names, e.g. ["phone"]. */
export function rejectedFields(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [];
  return error.fieldErrors.map((fieldError) => fieldError.field.split(".")[0]);
}
