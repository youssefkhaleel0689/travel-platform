// Backend error codes the auth pages translate (Auth.errors in messages/*.json). The backend's
// English message is never shown; an unknown code falls back to UNKNOWN_ERROR.

import { ApiError } from "@/lib/api";

const AUTH_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "ACCOUNT_SUSPENDED",
  "ACCOUNT_DEACTIVATED",
  "ACCOUNT_LOCKED",
  "EMAIL_ALREADY_REGISTERED",
  "INVALID_CURRENT_PASSWORD",
  "PASSWORD_UNCHANGED",
  "VALIDATION_FAILED",
  "TOO_MANY_REQUESTS",
  "UNAUTHENTICATED",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

function isAuthErrorCode(code: string): code is AuthErrorCode {
  return (AUTH_ERROR_CODES as readonly string[]).includes(code);
}

/** The translatable code of a failed call. */
export function authErrorCode(error: unknown): AuthErrorCode {
  if (error instanceof ApiError && isAuthErrorCode(error.code)) return error.code;
  return "UNKNOWN_ERROR";
}

/** The fields a VALIDATION_FAILED or EMAIL_ALREADY_REGISTERED answer names, e.g. "email". */
export function invalidFields(error: unknown): Set<string> {
  if (!(error instanceof ApiError)) return new Set();
  return new Set(error.fieldErrors.map((fieldError) => fieldError.field));
}
