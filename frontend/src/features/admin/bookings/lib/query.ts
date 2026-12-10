// The admin bookings page keeps its filters in the URL, so a filtered list can be shared or
// reloaded: /admin/bookings?type=HOTEL&status=CONFIRMED&from=2026-12-01&to=2026-12-31&page=2.
// Anything malformed is dropped rather than sent, so an edited link still opens the page.

import { BOOKING_STATUSES, BOOKING_TYPES, type BookingFilters } from "./api";

export const ADMIN_BOOKINGS_PATH = "/admin/bookings";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const MAX_PAGE = 100_000; // the backend's own limit for ?page
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// A 6-character flight reference (K7M2QX) or a hotel one (HTL-8F2A19C04B).
const REFERENCE = /^[A-Za-z0-9-]{1,32}$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | undefined {
  return list.find((item) => item === value);
}

/** A real calendar day in YYYY-MM-DD form (rejects 2026-02-30). */
export function isDay(value: string | undefined): value is string {
  if (!value || !DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function readBookingFilters(params: RawSearchParams): BookingFilters {
  const raw = first(params.page);
  const page = raw && /^\d+$/.test(raw) ? Number(raw) : 1;
  const from = first(params.from);
  const to = first(params.to);
  const reference = first(params.reference)?.trim();
  return {
    type: oneOf(BOOKING_TYPES, first(params.type)),
    status: oneOf(BOOKING_STATUSES, first(params.status)),
    from: isDay(from) ? from : undefined,
    to: isDay(to) ? to : undefined,
    reference: reference && REFERENCE.test(reference) ? reference : undefined,
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

export function isReference(value: string): boolean {
  return REFERENCE.test(value);
}

/** The list with these filters; page 1 and empty filters stay out of the URL. */
export function adminBookingsHref(filters: BookingFilters) {
  const query: Record<string, string> = {};
  for (const key of ["type", "status", "from", "to", "reference"] as const) {
    const value = filters[key];
    if (value) query[key] = value;
  }
  if (filters.page > 1) query.page = String(filters.page);
  return { pathname: ADMIN_BOOKINGS_PATH, query };
}

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards: same contract as flights. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}
