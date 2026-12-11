// Routes of the hotel profile pages (B1), without the locale prefix: next-intl's Link and
// router add it. Taher (C2) links them from the admin and hotel moderator navigation
// (src/lib/navigation.ts); nothing here is a shell link.

export const hotelProfileRoutes = {
  /** Hotel moderator menu entry (ACC-11): opens the moderator's own hotel, found through
   * GET /api/my-hotel, so the link needs no hotel id. */
  manage: "/hotels/manage",
  /** Admin: create a hotel profile (HTL-01). */
  adminNewHotel: "/admin/hotels/new",
  /** Hotel moderator: edit the hotel's profile and photos (HTL-01, GEN-08). Sits next to
   * Ziad's moderator dashboard at /hotels/manage/[hotelId] (B2). */
  edit: (hotelId: string) => `/hotels/manage/${hotelId}/profile`,
  /** Ziad's moderator dashboard (B2): rooms, availability, policies, reservations. */
  operations: (hotelId: string) => `/hotels/manage/${hotelId}`,
} as const;

// Taher's sign-in page (C2, ACC-10). Agreed by contract, built in his PR: until it merges
// this link answers 404. Same path as the flight pages use.
export const SIGN_IN_PATH = "/login";

/** Taher's sign-in page, coming back to `returnTo` (a path without the locale) afterwards. */
export function signInHref(returnTo: string) {
  return { pathname: SIGN_IN_PATH, query: { returnTo } };
}
