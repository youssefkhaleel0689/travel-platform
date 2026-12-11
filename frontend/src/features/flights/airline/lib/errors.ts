import { ApiError } from "./api";

// Backend error codes the airline pages translate (Airline.errors in messages/*.json). The
// list comes from the 4xx answers of the airline, flight, cabin, policy and booking
// endpoints in docs/api/openapi.yaml; any other code falls back to UNKNOWN_ERROR, so the
// backend's English message is never shown.
export const AIRLINE_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "NO_AIRLINE_ASSIGNED",
  "NOT_ASSIGNED_TO_AIRLINE",
  "AIRLINE_NOT_FOUND",
  "AIRLINE_DEACTIVATED",
  "DUPLICATE_KEY",
  "EMPTY_UPDATE",
  "FILE_REQUIRED",
  "FILE_TOO_LARGE",
  "INVALID_FILE_TYPE",
  "INVALID_UPLOAD",
  "IMAGE_LIMIT_REACHED",
  "LOGO_NOT_FOUND",
  "FLIGHT_NOT_FOUND",
  "FLIGHT_ALREADY_EXISTS",
  "FLIGHT_NOT_SCHEDULED",
  "FLIGHT_ALREADY_DEPARTED",
  "FLIGHT_ALREADY_CANCELLED",
  "FLIGHT_CHANGED",
  "SAME_AIRPORTS",
  "UNKNOWN_AIRPORT",
  "NONEXISTENT_LOCAL_TIME",
  "LOCAL_TIME_REQUIRED",
  "DEPARTURE_IN_PAST",
  "ARRIVAL_NOT_AFTER_DEPARTURE",
  "AIRPORTS_LOCKED",
  "CABIN_ALREADY_EXISTS",
  "CABIN_NOT_FOUND",
  "SEATS_BELOW_BOOKED",
] as const;

export type AirlineErrorCode = (typeof AIRLINE_ERROR_CODES)[number];

// Failures that are not the moderator's doing: logged for developers, shown translated.
const LOGGED: readonly AirlineErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): AirlineErrorCode {
  const code =
    error instanceof ApiError && (AIRLINE_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AirlineErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[airline]", error);
  return code;
}

/** True when the visitor must sign in first. */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}

/**
 * The fields the backend rejected (VALIDATION_FAILED and the field-level rule errors such
 * as SAME_AIRPORTS), so a form can mark them. The English messages are not used.
 */
export function rejectedFields(error: unknown): string[] {
  return error instanceof ApiError ? error.fieldErrors.map((item) => item.field) : [];
}
