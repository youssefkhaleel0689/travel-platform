// Routes of the itinerary pages (D1), without the locale prefix: next-intl's Link and router
// add it. The shell's own nav entry (/itineraries) stays in src/lib/navigation.ts.

export const itineraryRoutes = {
  /** My itineraries, most recently updated first (ITN-01). */
  list: "/itineraries",
  /** Create (ITN-01). */
  create: "/itineraries/new",
  /** Planner: days, activities, budget, totals (ITN-03 … ITN-18, ITN-25, ITN-26). */
  planner: (id: string) => `/itineraries/${id}`,
  /** Edit title, countries and start date (ITN-01). */
  edit: (id: string) => `/itineraries/${id}/edit`,
  /** Public discovery and search (ITN-20). */
  discover: "/itineraries/public",
  /** Read-only public itinerary, clone and report (ITN-20, ITN-21, GEN-09). */
  publicView: (id: string) => `/itineraries/public/${id}`,
} as const;

// Pages owned by teammates, agreed by contract (Frontend Delivery Plan v2.1). Until their
// PRs merge, a link may land on a placeholder page; the query names stay the same.
export const SIGN_IN_PATH = "/login";
export const FLIGHTS_PATH = "/flights";
export const HOTELS_PATH = "/hotels";

/** Taher's sign-in page, coming back to `returnTo` (a path without the locale) afterwards. */
export function signInHref(returnTo: string) {
  return { pathname: SIGN_IN_PATH, query: { returnTo } };
}

/**
 * ITN-25: Youssef's hotel search, prefilled for one city group: check-in on its first day,
 * check-out the day after its last day.
 */
export function hotelSearchHref(input: {
  cityId: string;
  countryId?: string;
  checkInDate: string;
  checkOutDate: string;
}) {
  return {
    pathname: HOTELS_PATH,
    query: {
      cityId: input.cityId,
      ...(input.countryId ? { countryId: input.countryId } : {}),
      checkInDate: input.checkInDate,
      checkOutDate: input.checkOutDate,
      guestCount: "1",
      roomCount: "1",
    },
  };
}

/** ITN-26: Khaled's flight search, prefilled (contract in his README). */
export function flightSearchHref(input: {
  departureAirportId: string;
  arrivalAirportId: string;
  departureDate: string;
  returnDate?: string;
}) {
  return {
    pathname: FLIGHTS_PATH,
    query: {
      departureAirportId: input.departureAirportId,
      arrivalAirportId: input.arrivalAirportId,
      departureDate: input.departureDate,
      tripType: input.returnDate ? "ROUND_TRIP" : "ONE_WAY",
      ...(input.returnDate ? { returnDate: input.returnDate } : {}),
      adults: "1",
      children: "0",
      infants: "0",
    },
  };
}
