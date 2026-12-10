import { ApiError } from "@/lib/api";

// Backend error codes the admin account pages translate (AdminAccounts.errors in
// messages/*.json), from the 4xx answers of /api/admin/accounts, /api/admin/users,
// /api/admin/moderators and /api/admin/providers. Any other code falls back to UNKNOWN_ERROR,
// so the backend's English message is never shown.
export const ADMIN_ACCOUNT_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "NOT_FOUND",
  "CANNOT_TARGET_SELF",
  "CANNOT_TARGET_ADMIN",
  "ACCOUNT_DEACTIVATED",
  "EMAIL_ALREADY_REGISTERED",
  "PROVIDER_DEACTIVATED",
  "AIRLINE_NOT_FOUND",
  "HOTEL_NOT_FOUND",
  "AIRLINE_ALREADY_ACTIVE",
  "AIRLINE_ALREADY_DEACTIVATED",
  "HOTEL_ALREADY_ACTIVE",
  "HOTEL_ALREADY_DEACTIVATED",
  "PROVIDER_TYPE_UNAVAILABLE",
] as const;

export type AdminAccountErrorCode = (typeof ADMIN_ACCOUNT_ERROR_CODES)[number];

const LOGGED: readonly AdminAccountErrorCode[] = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "PROVIDER_TYPE_UNAVAILABLE",
];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): AdminAccountErrorCode {
  const code =
    error instanceof ApiError &&
    (ADMIN_ACCOUNT_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AdminAccountErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[admin accounts]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/** True when the signed-in account is not an admin. */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.code === "FORBIDDEN";
}

/** The top-level fields a VALIDATION_FAILED answer names, e.g. ["email"]. */
export function rejectedFields(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [];
  return error.fieldErrors.map((fieldError) => fieldError.field.split(".")[0]);
}
