import { ApiError } from "@/lib/api";

// Backend error codes the checkout and refund pages translate (Checkout.errors in
// messages/*.json), from the 4xx and 5xx answers of the booking, policies, payments and
// refunds endpoints. Any other code falls back to UNKNOWN_ERROR, so the backend's English
// message is never shown.
export const CHECKOUT_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "PASSWORD_CHANGE_REQUIRED",
  "NOT_FOUND",
  "POLICY_VERSION_MISMATCH",
  "POLICIES_NOT_ACCEPTED",
  "BOOKING_NOT_AWAITING_PAYMENT",
  "HOLD_EXPIRED",
  "ALREADY_PAID",
  "PAYMENT_ATTEMPT_CLOSED",
  "UNSUPPORTED_BOOKING_CURRENCY",
  "PAYMENTS_UNAVAILABLE",
  "STRIPE_UNAVAILABLE",
  "REFUND_NOT_FAILED",
] as const;

export type CheckoutErrorCode = (typeof CHECKOUT_ERROR_CODES)[number];

const LOGGED: readonly CheckoutErrorCode[] = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "PAYMENTS_UNAVAILABLE",
  "UNSUPPORTED_BOOKING_CURRENCY",
];

/** The code of a thrown ApiError, or null for anything else. */
export function apiCode(error: unknown): string | null {
  return error instanceof ApiError ? error.code : null;
}

/**
 * The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR.
 * GET /api/flight-bookings/{id} says BOOKING_NOT_FOUND where the hotel and payment endpoints say
 * NOT_FOUND; both mean the same to the visitor (no such booking, or another account's).
 */
export function errorCodeOf(error: unknown): CheckoutErrorCode {
  const raw = apiCode(error);
  const code = raw === "BOOKING_NOT_FOUND" ? "NOT_FOUND" : raw;
  const known =
    code !== null && (CHECKOUT_ERROR_CODES as readonly string[]).includes(code)
      ? (code as CheckoutErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(known)) console.error("[checkout]", error);
  return known;
}

/** True when the visitor must sign in first (no cookie, expired or invalid session). */
export function isSignInError(error: unknown): boolean {
  return apiCode(error) === "UNAUTHENTICATED";
}
