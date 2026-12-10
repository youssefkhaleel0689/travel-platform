import { ApiError } from "@/lib/api";

// Backend error codes the notification pages translate (Notifications.errors in
// messages/*.json), from the 4xx answers of the notification endpoints. Any other code falls
// back to UNKNOWN_ERROR, so the backend's English message is never shown.
export const NOTIFICATION_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "NOT_FOUND",
] as const;

export type NotificationErrorCode = (typeof NOTIFICATION_ERROR_CODES)[number];

const LOGGED: readonly NotificationErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): NotificationErrorCode {
  const code =
    error instanceof ApiError &&
    (NOTIFICATION_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as NotificationErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[notifications]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}
