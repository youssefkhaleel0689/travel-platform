import { ApiError } from "./api";

// Backend error codes the itinerary pages translate (Itineraries.errors in messages/*.json).
// The list comes from the 4xx answers of the itinerary, budget, public, image and report
// endpoints in docs/api/openapi.yaml; any other code falls back to UNKNOWN_ERROR, so the
// backend's English message is never shown.
export const ITINERARY_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "INVALID_ID",
  "NOT_FOUND",
  "ITINERARY_NOT_FOUND",
  "DAY_NOT_FOUND",
  "ACTIVITY_NOT_FOUND",
  "IMAGE_NOT_FOUND",
  "BUDGET_ENTRY_NOT_FOUND",
  "TRANSPORT_COST_NOT_FOUND",
  "UNKNOWN_COUNTRY",
  "UNKNOWN_CITY",
  "UNSUPPORTED_CURRENCY",
  "MAX_DAYS_REACHED",
  "INVALID_POSITION",
  "SAME_CITY",
  "FILE_REQUIRED",
  "FILE_TOO_LARGE",
  "INVALID_FILE_TYPE",
  "INVALID_UPLOAD",
  "IMAGE_LIMIT_REACHED",
  "EXCHANGE_RATES_UNAVAILABLE",
  "INVALID_DAY_RANGE",
  "CANNOT_REPORT_OWN_CONTENT",
  "ALREADY_REPORTED",
  "CONTENT_NOT_FOUND",
  // ITN-27: linking a booking to a day.
  "BOOKING_NOT_FOUND",
  "BOOKING_NOT_CONFIRMED",
  "BOOKING_ALREADY_LINKED",
  "LINK_NOT_FOUND",
] as const;

export type ItineraryErrorCode = (typeof ITINERARY_ERROR_CODES)[number];

// Not the traveller's doing: shown translated, and logged for developers.
const LOGGED: readonly ItineraryErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): ItineraryErrorCode {
  const code =
    error instanceof ApiError && (ITINERARY_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as ItineraryErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[itineraries]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/** True for "this itinerary does not exist or is not yours" (both answer 404). */
export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** The fields a VALIDATION_FAILED answer names, e.g. ["title", "startDate"]. */
export function invalidFields(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.code !== "VALIDATION_FAILED") return [];
  return error.fieldErrors.map((item) => item.field.split(".")[0]);
}
