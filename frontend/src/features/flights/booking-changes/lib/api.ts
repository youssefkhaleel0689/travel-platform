// One function per backend operation of the booking changes (FLT-27, FLT-28). They need the
// signed-in user's cookie, so only Client Components call them.

import { apiFetch } from "@/lib/api";
import type {
  AppliedChange,
  BookingSeats,
  ChangeFlightResult,
  SeatAssignment,
  SeatSelectionResult,
} from "./types";

const path = (bookingId: string) => `/api/flight-bookings/${encodeURIComponent(bookingId)}`;

/** GET /api/flight-bookings/:id/seats: passengers with ids, chosen and taken seats. */
export function getBookingSeats(bookingId: string): Promise<BookingSeats> {
  return apiFetch<BookingSeats>(`${path(bookingId)}/seats`);
}

/** PATCH /api/flight-bookings/:id/seat (FLT-28): replaces the segment's seats. */
export function selectSeats(
  bookingId: string,
  segmentIndex: number,
  assignments: SeatAssignment[],
): Promise<SeatSelectionResult> {
  return apiFetch<SeatSelectionResult>(`${path(bookingId)}/seat`, {
    method: "PATCH",
    body: JSON.stringify({ segmentIndex, assignments }),
  });
}

/** PATCH /api/flight-bookings/:id/change-flight (FLT-27). */
export function changeFlight(
  bookingId: string,
  segmentIndex: number,
  newFlightId: string,
): Promise<ChangeFlightResult> {
  return apiFetch<ChangeFlightResult>(`${path(bookingId)}/change-flight`, {
    method: "PATCH",
    body: JSON.stringify({ segmentIndex, newFlightId }),
  });
}

/** POST /api/flight-bookings/:id/change-flight/apply: after Stripe took the difference. */
export function applyPaidChange(bookingId: string): Promise<AppliedChange> {
  return apiFetch<AppliedChange>(`${path(bookingId)}/change-flight/apply`, {
    method: "POST",
  });
}
