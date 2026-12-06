import { ApiError } from "./api";

// Backend error codes the flight pages translate (Flights.errors in messages/*.json). The
// list comes from the 4xx answers of the flight endpoints in docs/api/openapi.yaml; any other
// code falls back to UNKNOWN_ERROR, so the backend's English message is never shown.
export const FLIGHT_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "EMAIL_NOT_VERIFIED",
  "UNKNOWN_AIRPORT",
  "DEPARTURE_DATE_IN_PAST",
  "FLIGHT_NOT_FOUND",
  "FLIGHT_NOT_BOOKABLE",
  "SEAT_UNAVAILABLE",
  "CABIN_NOT_OFFERED",
  "PASSENGER_TYPE_MISMATCH",
  "EXTRA_BAGS_NOT_ALLOWED",
  "RETURN_BEFORE_ARRIVAL",
  "ROUND_TRIP_ROUTE_MISMATCH",
  "BOOKING_NOT_FOUND",
  "BOOKING_NOT_CANCELLABLE",
  "DEPARTURE_PASSED",
  "TICKET_NOT_AVAILABLE",
] as const;

export type FlightErrorCode = (typeof FLIGHT_ERROR_CODES)[number];

// Failures that are not the traveller's doing: the page shows a translated message, and the
// real error is logged for developers (the terminal for Server Components, the browser
// console for Client Components).
const LOGGED: readonly FlightErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): FlightErrorCode {
  const code =
    error instanceof ApiError && (FLIGHT_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as FlightErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[flights]", error);
  return code;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "UNAUTHENTICATED";
}
