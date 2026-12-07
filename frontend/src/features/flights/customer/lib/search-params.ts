// The URL contract of the flight pages. Search criteria live in the URL with the same names
// as GET /api/flights/search, so a search can be bookmarked, shared, and opened prefilled
// from another page (Abdelrahman's itinerary links: /flights?departureAirportId=CAI&...).
// Anything missing or malformed falls back to its default; the backend still validates.

import {
  CABIN_CATEGORIES,
  SORT_FIELDS,
  SORT_ORDERS,
  TRIP_TYPES,
  type CabinCategory,
  type SegmentChoice,
  type SortField,
  type SortOrder,
  type TripType,
} from "./types";

/** What Next.js passes to a page as `searchParams` once awaited. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Adults and children take a seat each; at most 9 per booking (FLT-11, FLT-12). */
export const MAX_SEATED_PASSENGERS = 9;

const IATA = /^[A-Z]{3}$/;
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** A USD amount with at most 2 decimals, like the API's minPrice and maxPrice. */
export const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

export type SearchCriteria = {
  tripType: TripType;
  departureAirportId: string;
  arrivalAirportId: string;
  departureDate: string;
  /** "" for a one-way trip. */
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
  /** "" means any cabin. */
  cabin: CabinCategory | "";
  /** Inclusive, per seat in USD; "" means no limit (FLT-15). */
  minPrice: string;
  maxPrice: string;
  sortBy: SortField;
  sortOrder: SortOrder;
  /** Page of the outbound flights. */
  page: number;
  /** Page of the return flights (round trip). */
  returnPage: number;
};

export const DEFAULT_CRITERIA: SearchCriteria = {
  tripType: "ONE_WAY",
  departureAirportId: "",
  arrivalAirportId: "",
  departureDate: "",
  returnDate: "",
  adults: 1,
  children: 0,
  infants: 0,
  cabin: "",
  minPrice: "",
  maxPrice: "",
  sortBy: "price",
  sortOrder: "asc",
  page: 1,
  returnPage: 1,
};

/** The first value of a query parameter (?a=1&a=2 gives "1"), trimmed. */
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function oneOf<T extends string>(allowed: readonly T[], value: string, fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function wholeNumber(value: string, min: number, max: number, fallback: number): number {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= min && number <= max
    ? number
    : fallback;
}

function matching(pattern: RegExp, value: string): string {
  return pattern.test(value) ? value : "";
}

export type PassengerCountQuery = { adults: number; children: number; infants: number };

/**
 * adults, children and infants from the URL: 1 to 9 adults, children up to 9 seated in all,
 * infants up to one per adult (FLT-12). Out-of-range values fall back to the defaults.
 */
export function readPassengerCounts(params: RawSearchParams): PassengerCountQuery {
  const adults = wholeNumber(first(params.adults), 1, MAX_SEATED_PASSENGERS, 1);
  return {
    adults,
    children: wholeNumber(first(params.children), 0, MAX_SEATED_PASSENGERS - adults, 0),
    infants: wholeNumber(first(params.infants), 0, adults, 0),
  };
}

/** Search criteria from the URL, with a default for every missing or malformed value. */
export function readCriteria(params: RawSearchParams): SearchCriteria {
  const tripType = oneOf(TRIP_TYPES, first(params.tripType).toUpperCase(), "ONE_WAY");
  return {
    tripType,
    departureAirportId: matching(IATA, first(params.departureAirportId).toUpperCase()),
    arrivalAirportId: matching(IATA, first(params.arrivalAirportId).toUpperCase()),
    departureDate: matching(LOCAL_DATE, first(params.departureDate)),
    returnDate: tripType === "ROUND_TRIP" ? matching(LOCAL_DATE, first(params.returnDate)) : "",
    ...readPassengerCounts(params),
    cabin: oneOf([...CABIN_CATEGORIES, ""] as const, first(params.cabin).toUpperCase(), ""),
    minPrice: matching(AMOUNT, first(params.minPrice)),
    maxPrice: matching(AMOUNT, first(params.maxPrice)),
    sortBy: oneOf(SORT_FIELDS, first(params.sortBy), "price"),
    sortOrder: oneOf(SORT_ORDERS, first(params.sortOrder), "asc"),
    page: wholeNumber(first(params.page), 1, 100_000, 1),
    returnPage: wholeNumber(first(params.returnPage), 1, 100_000, 1),
  };
}

/** True when the criteria are enough to search: both airports, the date(s). */
export function canSearch(criteria: SearchCriteria): boolean {
  return (
    criteria.departureAirportId !== "" &&
    criteria.arrivalAirportId !== "" &&
    criteria.departureAirportId !== criteria.arrivalAirportId &&
    criteria.departureDate !== "" &&
    (criteria.tripType === "ONE_WAY" || criteria.returnDate !== "")
  );
}

/**
 * The criteria as query values, without the defaults, for links and for the API. Pass
 * `changes` to change some of them, for example a new page or sort order.
 */
export function criteriaQuery(
  criteria: SearchCriteria,
  changes: Partial<SearchCriteria> = {},
): Record<string, string> {
  const merged = { ...criteria, ...changes };
  const query: Record<string, string> = {};
  for (const key of Object.keys(merged) as (keyof SearchCriteria)[]) {
    const value = String(merged[key]);
    if (value !== "" && value !== String(DEFAULT_CRITERIA[key])) query[key] = value;
  }
  return query;
}

/** Seats needed: infants sit on a lap (FLT-12). */
export function seatedPassengers(criteria: Pick<SearchCriteria, "adults" | "children">): number {
  return criteria.adults + criteria.children;
}

/**
 * What the booking page needs, from its URL: the chosen flight and cabin for each leg and
 * the passenger counts from the search (the traveller can still add or remove passengers).
 * Null when the outbound choice is missing or malformed.
 */
export type BookingSelection = PassengerCountQuery & {
  tripType: TripType;
  outbound: SegmentChoice;
  inbound: SegmentChoice | null;
};

export function readBookingSelection(params: RawSearchParams): BookingSelection | null {
  const outboundId = first(params.outboundFlightId);
  const outboundCabin = oneOf([...CABIN_CATEGORIES, ""] as const, first(params.outboundCabin), "");
  if (!OBJECT_ID.test(outboundId) || outboundCabin === "") return null;

  const inboundId = first(params.inboundFlightId);
  const inboundCabin = oneOf([...CABIN_CATEGORIES, ""] as const, first(params.inboundCabin), "");
  const inbound =
    OBJECT_ID.test(inboundId) && inboundCabin !== ""
      ? { flightId: inboundId, cabin: inboundCabin }
      : null;

  return {
    tripType: inbound ? "ROUND_TRIP" : "ONE_WAY",
    outbound: { flightId: outboundId, cabin: outboundCabin },
    inbound,
    ...readPassengerCounts(params),
  };
}

/** The booking page's query for a selection (the reverse of readBookingSelection). */
export function bookingQuery(selection: BookingSelection): Record<string, string> {
  return {
    outboundFlightId: selection.outbound.flightId,
    outboundCabin: selection.outbound.cabin,
    ...(selection.inbound
      ? { inboundFlightId: selection.inbound.flightId, inboundCabin: selection.inbound.cabin }
      : {}),
    adults: String(selection.adults),
    children: String(selection.children),
    infants: String(selection.infants),
  };
}
