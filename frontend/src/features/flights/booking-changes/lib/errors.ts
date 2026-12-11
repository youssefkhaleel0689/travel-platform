// Error codes of the seat and change-flight endpoints, translated by code under
// FlightChanges.errors in messages/*.json. Anything else shows the UNKNOWN_ERROR text.

import { ApiError } from "@/lib/api";

export const CHANGE_ERROR_CODES = [
  "BOOKING_NOT_FOUND",
  "BOOKING_NOT_CONFIRMED",
  "SEGMENT_NOT_FOUND",
  "SEGMENT_ALREADY_DEPARTED",
  "FLIGHT_NOT_FOUND",
  "CABIN_NOT_FOUND",
  // FLT-28
  "INVALID_SEAT",
  "SEAT_OUT_OF_RANGE",
  "SEAT_ALREADY_TAKEN",
  "INVALID_PASSENGER",
  "DUPLICATE_PASSENGER",
  // FLT-27
  "SAME_FLIGHT",
  "DIFFERENT_ROUTE",
  "TRIP_ORDER_INVALID",
  "SEATS_UNAVAILABLE",
  "CHANGE_ALREADY_PENDING",
  "BOOKING_CHANGED",
  "NO_PENDING_CHANGE",
  "PAYMENT_NOT_SUCCEEDED",
  "CHANGE_NO_LONGER_POSSIBLE",
  "AMOUNT_TOO_SMALL",
  "CARD_DECLINED",
  "PAYMENTS_UNAVAILABLE",
  "STRIPE_UNAVAILABLE",
  "STRIPE_REQUEST_REJECTED",
  // Common
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "TOO_MANY_REQUESTS",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
] as const;

export type ChangeErrorCode = (typeof CHANGE_ERROR_CODES)[number];

export function changeErrorCode(error: unknown): ChangeErrorCode {
  const code = error instanceof ApiError ? error.code : "UNKNOWN_ERROR";
  return CHANGE_ERROR_CODES.find((known) => known === code) ?? "UNKNOWN_ERROR";
}

/** The session ended: the page shows the sign-in prompt instead of an error. */
export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
