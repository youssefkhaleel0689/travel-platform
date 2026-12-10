// The query of "My stays" (/hotels/bookings, HTL-20): the tab as `group` (UPCOMING, PAST,
// CANCELLED, the API's names; Upcoming is the default and left out) and the page as `page`.
// Shared by the route (server) and the list (client), so it has no React and no clock.

import { first, type RawSearchParams } from "../lib/search-params";
import { BOOKING_GROUPS, type BookingGroup } from "../lib/types";

export type StaysQuery = { group: BookingGroup; page: number };

function isBookingGroup(value: string): value is BookingGroup {
  return BOOKING_GROUPS.some((group) => group === value);
}

/** The tab and page from the URL; anything unknown falls back to Upcoming, page 1. */
export function readStaysQuery(params: RawSearchParams): StaysQuery {
  const group = first(params.group).toUpperCase();
  const page = first(params.page);
  return {
    group: isBookingGroup(group) ? group : "UPCOMING",
    page: /^\d{1,6}$/.test(page) && Number(page) >= 1 ? Number(page) : 1,
  };
}

/** The URL query of a tab and page, without the defaults. */
export function staysQuery({ group, page }: StaysQuery): Record<string, string> {
  return {
    ...(group !== "UPCOMING" ? { group } : {}),
    ...(page !== 1 ? { page: String(page) } : {}),
  };
}
