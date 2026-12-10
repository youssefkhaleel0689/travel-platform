// Routes of the account pages (ACC-08, ACC-09, ACC-12), without the locale prefix: next-intl's
// Link and router add it. The footer already links /account/settings (src/lib/navigation.ts).

export const accountRoutes = {
  /** Profile: name, phone, preferred currency (ACC-09). */
  profile: "/account",
  /** Password change (ACC-08) and account deactivation (ACC-12). */
  settings: "/account/settings",
} as const;

/** C2's sign-in page (ACC-10), coming back to `returnTo` afterwards: same contract as flights. */
export function signInHref(returnTo: string) {
  return { pathname: "/login", query: { returnTo } };
}

/** The traveller's booking lists, where an upcoming booking that blocks ACC-12 can be cancelled. */
export const bookingListRoutes = {
  flights: "/flights/bookings",
  hotels: "/hotels/bookings",
} as const;
