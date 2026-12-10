import { ApiError } from "@/lib/api";

// Backend error codes the password-reset pages translate (PasswordReset.errors in
// messages/*.json), from the 4xx answers of /api/auth/forgot-password and
// /api/auth/reset-password. Any other code falls back to UNKNOWN_ERROR, so the backend's English
// message is never shown.
export const RESET_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "INVALID_TOKEN",
] as const;

export type ResetErrorCode = (typeof RESET_ERROR_CODES)[number];

const LOGGED: readonly ResetErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): ResetErrorCode {
  const code =
    error instanceof ApiError && (RESET_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as ResetErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[password reset]", error);
  return code;
}

/** The top-level fields a VALIDATION_FAILED answer names, e.g. ["newPassword"]. */
export function rejectedFields(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [];
  return error.fieldErrors.map((fieldError) => fieldError.field.split(".")[0]);
}
