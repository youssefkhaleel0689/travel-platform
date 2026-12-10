// The checkout's own routes and the links it follows, without the locale prefix (next-intl's
// Link and router add it).
//
// Contract with the flight and hotel pages (their lib/routes.ts): they link to
// /checkout?type=FLIGHT|HOTEL&bookingId=<id>, and the checkout sends the traveller back to
// their booking page afterwards.

import { CHECKOUT_TYPES, type CheckoutType } from "./api";

export const CHECKOUT_PATH = "/checkout";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** ?type= and ?bookingId=, or null when either is missing or malformed. */
export function readCheckoutQuery(
  params: RawSearchParams,
): { type: CheckoutType; bookingId: string } | null {
  const type = CHECKOUT_TYPES.find((item) => item === first(params.type)?.toUpperCase());
  const bookingId = first(params.bookingId);
  if (!type || !bookingId || !OBJECT_ID.test(bookingId)) return null;
  return { type, bookingId };
}

export function readRefundId(id: string): string | null {
  return OBJECT_ID.test(id) ? id : null;
}

export function checkoutHref(type: CheckoutType, bookingId: string) {
  return { pathname: CHECKOUT_PATH, query: { type, bookingId } };
}

/** The checkout as a plain path, for returnTo and Stripe's return_url. */
export function checkoutPath(type: CheckoutType, bookingId: string) {
  return `${CHECKOUT_PATH}?${new URLSearchParams({ type, bookingId }).toString()}`;
}

/** The flight or hotel team's page for this booking. */
export function bookingPageHref(type: CheckoutType, bookingId: string) {
  return type === "FLIGHT" ? `/flights/bookings/${bookingId}` : `/hotels/bookings/${bookingId}`;
}

/** Where a traveller starts again after a hold expired. */
export function searchHref(type: CheckoutType) {
  return type === "FLIGHT" ? "/flights" : "/hotels";
}

export function refundHref(id: string) {
  return `/refunds/${id}`;
}

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards: same contract as flights. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}
