import { ApiError } from "@/lib/api";

// Backend error codes the admin bookings page translates (AdminBookings.errors in
// messages/*.json), from the 4xx answers of GET /api/admin/bookings. Any other code falls back
// to UNKNOWN_ERROR, so the backend's English message is never shown.
export const ADMIN_BOOKING_ERROR_CODES = [
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
  "INTERNAL_ERROR",
  "VALIDATION_FAILED",
  "INVALID_DATE_RANGE",
  "PASSWORD_CHANGE_REQUIRED",
] as const;

export type AdminBookingErrorCode = (typeof ADMIN_BOOKING_ERROR_CODES)[number];

const LOGGED: readonly AdminBookingErrorCode[] = ["NETWORK_ERROR", "UNKNOWN_ERROR", "INTERNAL_ERROR"];

/** The message key for any thrown value: its ApiError code when known, else UNKNOWN_ERROR. */
export function errorCodeOf(error: unknown): AdminBookingErrorCode {
  const code =
    error instanceof ApiError &&
    (ADMIN_BOOKING_ERROR_CODES as readonly string[]).includes(error.code)
      ? (error.code as AdminBookingErrorCode)
      : "UNKNOWN_ERROR";
  if (LOGGED.includes(code)) console.error("[admin bookings]", error);
  return code;
}

/** Why the list cannot be shown to whoever is signed in, if that is the reason. */
export function accessProblem(error: unknown): "signedOut" | "forbidden" | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code === "UNAUTHENTICATED") return "signedOut";
  if (error.code === "FORBIDDEN") return "forbidden";
  return null;
}
