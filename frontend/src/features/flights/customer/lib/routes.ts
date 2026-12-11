// Routes of the traveller flight pages (A1), without the locale prefix: next-intl's Link and
// router add it. The shell's own links (TopNav, SideNav, Footer) stay in src/lib/navigation.ts.

export const flightRoutes = {
  /** Search and results (FLT-11, FLT-12, FLT-15). Takes the SearchCriteria query. */
  search: "/flights",
  /** Flight details (FLT-17). */
  details: (flightId: string) => `/flights/${flightId}`,
  /** Passengers, summary and hold (FLT-19, FLT-21, FLT-22). Takes the BookingSelection query. */
  book: "/flights/book",
  /** My flight bookings (FLT-25). */
  myBookings: "/flights/bookings",
  /** One booking: hold countdown, confirmation, e-ticket, cancellation (FLT-22, 23, 26). */
  booking: (bookingId: string) => `/flights/bookings/${bookingId}`,
} as const;

// Pages owned by Taher (C2). Agreed by contract, built in his PRs: until they merge these
// links answer 404. Update the paths here if his routes end up different.
// - Sign in (ACC-10): returns to `returnTo` after login.
// - Shared checkout (PAY-01, PAY-02): receives only the booking type and id.
export const SIGN_IN_PATH = "/login";
export const CHECKOUT_PATH = "/checkout";

/** Taher's checkout for a flight booking on hold: booking type + booking id only. */
export function checkoutHref(bookingId: string) {
  return { pathname: CHECKOUT_PATH, query: { type: "FLIGHT", bookingId } };
}

/** Taher's sign-in page, coming back to `returnTo` (a path without the locale) afterwards. */
export function signInHref(returnTo: string) {
  return { pathname: SIGN_IN_PATH, query: { returnTo } };
}
