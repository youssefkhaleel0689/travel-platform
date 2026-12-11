// Routes of the notification center (GEN-01), without the locale prefix: next-intl's Link and
// router add it.

import type { NotificationFilter, NotificationResourceType } from "./types";

export const NOTIFICATIONS_PATH = "/notifications";

/** The center, on a given list and page. Page 1 and "all" stay out of the URL. */
export function notificationsHref(filter: NotificationFilter, page = 1) {
  const query: Record<string, string> = {};
  if (filter === "unread") query.filter = "unread";
  if (page > 1) query.page = String(page);
  return { pathname: NOTIFICATIONS_PATH, query };
}

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards: same contract as flights. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}

/**
 * Where a notice leads, when the thing it is about has a page every recipient can open: their
 * flight booking, their hotel stay, their refund (/refunds/[refundId]) or their account. An
 * AIRLINE or HOTEL notice (provider suspended) reaches travellers as well as moderators, so it
 * links nowhere rather than to a moderator page; a payment has no page of its own.
 */
export function resourceHref(
  resourceType: NotificationResourceType | null | undefined,
  resourceId: string | null | undefined,
): string | null {
  switch (resourceType) {
    case "FLIGHT_BOOKING":
      return resourceId ? `/flights/bookings/${encodeURIComponent(resourceId)}` : null;
    case "HOTEL_BOOKING":
      return resourceId ? `/hotels/bookings/${encodeURIComponent(resourceId)}` : null;
    case "REFUND":
      return resourceId ? `/refunds/${encodeURIComponent(resourceId)}` : null;
    case "ACCOUNT":
      return "/account";
    default:
      return null;
  }
}
