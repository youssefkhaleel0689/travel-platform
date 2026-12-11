// Routes of the airline moderator pages (A2), without the locale prefix: next-intl's Link and
// router add it. Taher (C2) links them from the moderator and admin navigation
// (src/lib/navigation.ts); nothing here is a shell link.

export const airlineRoutes = {
  /** The airline profile and logo (FLT-01, GEN-08). */
  profile: "/airline",
  /** Extra baggage and cancellation tiers (FLT-08, FLT-09). */
  policies: "/airline/policies",
  /** The airline's flights (FLT-03, FLT-30). */
  flights: "/airline/flights",
  /** Create a flight (FLT-03). */
  newFlight: "/airline/flights/new",
  /** One flight: edit, cabins, cancel (FLT-04, FLT-05, FLT-06). */
  flight: (flightId: string) => `/airline/flights/${flightId}`,
  /** Bookings and passenger CSV of one flight (FLT-29). */
  flightBookings: (flightId: string) => `/airline/flights/${flightId}/bookings`,
  /** Admin: create an airline profile (FLT-01). */
  adminNewAirline: "/admin/airlines/new",
} as const;
