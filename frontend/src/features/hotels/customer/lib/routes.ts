// Routes of the traveller hotel pages (B2), without the locale prefix: next-intl's Link and
// router add it. The shell's own links (TopNav, SideNav, Footer) stay in src/lib/navigation.ts.

export const hotelRoutes = {
  /** Search and results (HTL-11, HTL-12). Takes the SearchCriteria query. */
  search: "/hotels",
  /** Hotel details, policies, reviews and available rooms (HTL-02, HTL-15, HTL-24). */
  details: (hotelId: string) => `/hotels/${hotelId}`,
  /** Guests per room and the hold (HTL-16, HTL-18). */
  book: "/hotels/book",
  /** My hotel bookings (HTL-20). */
  myBookings: "/hotels/bookings",
  /** One booking: hold countdown, confirmation, cancellation, review (HTL-20, 21, 23). */
  booking: (bookingId: string) => `/hotels/bookings/${bookingId}`,
} as const;

// Pages owned by Taher (C2), the same contract as the flight pages (flights lib/routes.ts):
// agreed by contract, built in his PRs. Update the paths here if his routes end up different.
// - Sign in (ACC-10): returns to `returnTo` after login.
// - Shared checkout (PAY-01, PAY-02): receives only the booking type and id.
export const SIGN_IN_PATH = "/login";
export const CHECKOUT_PATH = "/checkout";

/** Taher's checkout for a hotel booking on hold: booking type + booking id only. */
export function checkoutHref(bookingId: string) {
  return { pathname: CHECKOUT_PATH, query: { type: "HOTEL", bookingId } };
}

/** Taher's sign-in page, coming back to `returnTo` (a path without the locale) afterwards. */
export function signInHref(returnTo: string) {
  return { pathname: SIGN_IN_PATH, query: { returnTo } };
}
