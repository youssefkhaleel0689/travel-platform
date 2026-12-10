// The admin's read-only list of every booking (ACC-17): flight bookings and hotel reservations
// in one list, newest first. Admin only, on the account in the cookie, so it runs in the
// browser (Client Components).

import { apiFetch, toQuery, type Page } from "@/lib/api";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/booking-status";

export const BOOKING_TYPES = ["FLIGHT", "HOTEL"] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export { BOOKING_STATUSES, type BookingStatus };

/** AdminBookingDto */
export type AdminBooking = {
  id: string;
  type: BookingType;
  /** Generated on payment, so null while the booking is unpaid. */
  reference?: string | null;
  user: { id: string; name?: string | null; email?: string | null };
  provider: { type: "AIRLINE" | "HOTEL"; id: string; name?: string | null };
  /** Departure of the first flight (a UTC time), or the check-in day. */
  startsAt: string;
  /** Arrival of the last flight (a UTC time), or the check-out day. */
  endsAt: string;
  /** Decimal string, never a number (PAY-04). */
  amount: string;
  currency: string;
  status: string;
  /** When the booking was made. */
  bookedAt: string;
};

export type BookingFilters = {
  type?: BookingType;
  status?: BookingStatus;
  /** YYYY-MM-DD, UTC: bookings made on or after this day. */
  from?: string;
  /** YYYY-MM-DD, UTC: bookings made on or before this day (the whole day). */
  to?: string;
  /** The exact booking reference; case is ignored. */
  reference?: string;
  page: number;
};

/** GET /api/admin/bookings */
export function getAdminBookings(filters: BookingFilters) {
  return apiFetch<Page<AdminBooking>>(`/api/admin/bookings${toQuery(filters)}`);
}
