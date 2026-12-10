import { ApiError } from "@/lib/api";

// Backend error codes the hotel pages translate (Hotels.errors in messages/*.json). The list
// is the codes in the 4xx answers of the hotel endpoints in docs/api/openapi.yaml, plus the
// codes every signed-in page can meet; any other code falls back to UNKNOWN_ERROR, so the
// backend's English message is never shown.
export const HOTEL_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "EMAIL_NOT_VERIFIED",
  "BAD_REQUEST",
  "CONFLICT",
  "NOT_FOUND",
  "INVALID_VALUE",
  "DESTINATION_REQUIRED",
  "UNKNOWN_CITY",
  "UNKNOWN_COUNTRY",
  "HOTEL_NOT_FOUND",
  "ROOM_UNAVAILABLE",
] as const;

export type HotelErrorCode = (typeof HOTEL_ERROR_CODES)[number];

export function isHotelErrorCode(code: string): code is HotelErrorCode {
  return HOTEL_ERROR_CODES.some((known) => known === code);
}

// Failures that are not the traveller's doing: the page shows a translated message, and the
// real error is logged for developers (the terminal for Server Components, the browser
// console for Client Components).
const LOGGED: readonly HotelErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): HotelErrorCode {
  const code =
    error instanceof ApiError && isHotelErrorCode(error.code) ? error.code : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[hotels]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}
