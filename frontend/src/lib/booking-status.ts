// Mirrors BookingStatus in backend/src/common/bookings/booking-status.ts (GEN-11).
// Keep this list in sync with the backend enum: a status added there must be added here too.

export const BOOKING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "COMPLETED",
  "EXPIRED",
  "CANCELLED",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Narrows a status string from the API to BookingStatus. */
export function isBookingStatus(value: string): value is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(value);
}
