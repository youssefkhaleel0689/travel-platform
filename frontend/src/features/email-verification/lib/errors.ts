// Error codes of the ACC-02 endpoints, translated under EmailVerification.errors.

import { ApiError } from "@/lib/api";

export const VERIFICATION_ERROR_CODES = [
  "INVALID_TOKEN",
  "VERIFICATION_EMAIL_COOLDOWN",
  "UNAUTHENTICATED",
  "PASSWORD_CHANGE_REQUIRED",
  "TOO_MANY_REQUESTS",
  "VALIDATION_FAILED",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
] as const;

export type VerificationErrorCode = (typeof VERIFICATION_ERROR_CODES)[number];

export function verificationErrorCode(error: unknown): VerificationErrorCode {
  const code = error instanceof ApiError ? error.code : "UNKNOWN_ERROR";
  // A malformed token fails validation before the backend looks it up: same message.
  if (code === "VALIDATION_FAILED") return "INVALID_TOKEN";
  return VERIFICATION_ERROR_CODES.find((known) => known === code) ?? "UNKNOWN_ERROR";
}
