import { ApiError } from "./api";

// Backend error codes the hotel profile pages translate (HotelProfile.errors in
// messages/*.json). The list comes from the 4xx answers of the hotel, photo and reference
// data endpoints in docs/api/openapi.yaml and the global error filter; any other code falls
// back to UNKNOWN_ERROR, so the backend's English message is never shown.
export const HOTEL_PROFILE_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "INVALID_VALUE",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "HOTEL_NOT_FOUND",
  "HOTEL_NOT_ASSIGNED",
  "NO_HOTEL_ASSIGNED",
  "INVALID_REFERENCE",
  "CITY_COUNTRY_MISMATCH",
  "FILE_REQUIRED",
  "FILE_TOO_LARGE",
  "INVALID_FILE_TYPE",
  "INVALID_UPLOAD",
  "PAYLOAD_TOO_LARGE",
  "PHOTO_LIMIT_REACHED",
  "PHOTO_NOT_FOUND",
] as const;

export type HotelProfileErrorCode = (typeof HOTEL_PROFILE_ERROR_CODES)[number];

// Failures that are not the user's doing: logged for developers, shown translated.
const LOGGED: readonly HotelProfileErrorCode[] = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): HotelProfileErrorCode {
  const code =
    error instanceof ApiError &&
    (HOTEL_PROFILE_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as HotelProfileErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[hotel-profile]", error);
  return code;
}

/** True when the visitor must sign in first. */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/**
 * The top-level fields the backend rejected (VALIDATION_FAILED, INVALID_REFERENCE,
 * CITY_COUNTRY_MISMATCH), so the form can mark them. "amenities.3" becomes "amenities".
 * The English messages are not used.
 */
export function rejectedFields(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [];
  return [...new Set(error.fieldErrors.map((item) => item.field.split(".")[0]))];
}
