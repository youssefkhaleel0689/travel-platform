// The URL contract of the hotel pages. Search criteria live in the URL with exactly the query
// names of GET /api/hotels/search, so a search can be bookmarked, shared, and opened prefilled
// from another page (Abdelrahman's itinerary links, ITN-25: /hotels?cityId=cairo&...).
// Anything missing or malformed falls back to its default; the backend still validates
// (GEN-13).
//
// No clock here: this file runs in prerendered Server Components, where reading the time
// fails the build (CLAUDE.md). The date rules take `today` ("YYYY-MM-DD") from the caller.
// The backend compares with today's date in UTC (common/dates.ts todayUtc), so pass the UTC
// date to agree with it.

import {
  HOTEL_SORT_FIELDS,
  SORT_ORDERS,
  type HotelSortField,
  type SortOrder,
} from "./types";

/** What Next.js passes to a page as `searchParams` once awaited. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Upper limits taken from CreateHotelBookingDto (ArrayMaxSize(20) on rooms and on each
 * room's assignedGuests): a search for more could never be booked. The search endpoint
 * itself has no maximum.
 */
export const MAX_ROOMS = 20;
export const MAX_GUESTS_PER_ROOM = 20;
export const MAX_GUESTS = MAX_ROOMS * MAX_GUESTS_PER_ROOM;

/** Same formats as the backend (reference-data.patterns.ts). */
const CITY_ID = /^[a-z0-9_-]+$/;
const COUNTRY_ID = /^[A-Z]{2}$/;
const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** An amount with at most 2 decimals, like the API's minPricePerNight and maxPricePerNight. */
export const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

/** minAverageRating: 1 to 5, decimals allowed (HotelSearchDto uses IsNumber, Min 1, Max 5). */
const RATING = /^\d(\.\d{1,2})?$/;

export type SearchCriteria = {
  /** Seeded city slug, e.g. "cairo"; "" when searching a whole country. */
  cityId: string;
  /** Country code, e.g. "EG"; "" when searching a city only. */
  countryId: string;
  /** "YYYY-MM-DD", or "" when missing. */
  checkInDate: string;
  checkOutDate: string;
  guestCount: number;
  roomCount: number;
  /** Inclusive, per night; "" means no limit. */
  minPricePerNight: string;
  maxPricePerNight: string;
  /** "1" to "5"; "" means any rating (unrated hotels included). */
  minAverageRating: string;
  sortBy: HotelSortField;
  /** "" lets the backend choose: price ascending, rating descending. */
  sortOrder: SortOrder | "";
  page: number;
};

export const DEFAULT_CRITERIA: SearchCriteria = {
  cityId: "",
  countryId: "",
  checkInDate: "",
  checkOutDate: "",
  guestCount: 1,
  roomCount: 1,
  minPricePerNight: "",
  maxPricePerNight: "",
  minAverageRating: "",
  sortBy: "price",
  sortOrder: "",
  page: 1,
};

/** The first value of a query parameter (?a=1&a=2 gives "1"), trimmed. */
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function isOneOf<T extends string>(allowed: readonly T[], value: string): value is T {
  return allowed.some((item) => item === value);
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

/**
 * True for a real calendar date "YYYY-MM-DD": "2026-02-30" is rejected, like the backend's
 * isDateOnly. Date.UTC builds a date from its arguments; it does not read the clock.
 */
export function isCalendarDate(value: string): boolean {
  const match = LOCAL_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day
  );
}

function calendarDate(value: string): string {
  return isCalendarDate(value) ? value : "";
}

function rating(value: string): string {
  if (!RATING.test(value)) return "";
  const number = Number(value);
  return number >= 1 && number <= 5 ? value : "";
}

/** Search criteria from the URL, with a default for every missing or malformed value. */
export function readCriteria(params: RawSearchParams): SearchCriteria {
  const sortBy = first(params.sortBy);
  const sortOrder = first(params.sortOrder);
  const roomCount = wholeNumber(first(params.roomCount), 1, MAX_ROOMS, DEFAULT_CRITERIA.roomCount);
  return {
    cityId: matching(CITY_ID, first(params.cityId)),
    countryId: matching(COUNTRY_ID, first(params.countryId).toUpperCase()),
    checkInDate: calendarDate(first(params.checkInDate)),
    checkOutDate: calendarDate(first(params.checkOutDate)),
    guestCount: wholeNumber(first(params.guestCount), 1, MAX_GUESTS, DEFAULT_CRITERIA.guestCount),
    roomCount,
    minPricePerNight: matching(AMOUNT, first(params.minPricePerNight)),
    maxPricePerNight: matching(AMOUNT, first(params.maxPricePerNight)),
    minAverageRating: rating(first(params.minAverageRating)),
    sortBy: isOneOf(HOTEL_SORT_FIELDS, sortBy) ? sortBy : DEFAULT_CRITERIA.sortBy,
    sortOrder: isOneOf(SORT_ORDERS, sortOrder) ? sortOrder : DEFAULT_CRITERIA.sortOrder,
    page: wholeNumber(first(params.page), 1, 100_000, DEFAULT_CRITERIA.page),
  };
}

/**
 * The criteria as query values, without the defaults, for links (the reverse of
 * readCriteria). Pass `changes` to change some of them, for example a new page or sort.
 */
export function criteriaQuery(
  criteria: SearchCriteria,
  changes: Partial<SearchCriteria> = {},
): Record<string, string> {
  const merged: SearchCriteria = { ...criteria, ...changes };
  const query: Record<string, string> = {};
  for (const key of Object.keys(merged)) {
    if (!isCriteriaKey(key)) continue;
    const text = String(merged[key]);
    if (text !== "" && text !== String(DEFAULT_CRITERIA[key])) query[key] = text;
  }
  return query;
}

function isCriteriaKey(key: string): key is keyof SearchCriteria {
  return Object.hasOwn(DEFAULT_CRITERIA, key);
}

/** The first rule the stay breaks, if any, as a message key; dates are "YYYY-MM-DD". */
export function stayProblem(
  criteria: Pick<SearchCriteria, "checkInDate" | "checkOutDate">,
  today: string,
): "chooseDates" | "checkInInPast" | "checkOutBeforeCheckIn" | null {
  const { checkInDate, checkOutDate } = criteria;
  if (checkInDate === "" || checkOutDate === "") return "chooseDates";
  // "YYYY-MM-DD" strings compare in calendar order.
  if (checkInDate < today) return "checkInInPast";
  if (checkOutDate <= checkInDate) return "checkOutBeforeCheckIn";
  return null;
}

/**
 * True when min and max are both set and min is greater: the backend refuses it with
 * VALIDATION_FAILED on minPricePerNight. A comparison to warn early, not a price calculation.
 */
export function priceRangeInverted(
  criteria: Pick<SearchCriteria, "minPricePerNight" | "maxPricePerNight">,
): boolean {
  const { minPricePerNight: min, maxPricePerNight: max } = criteria;
  return min !== "" && max !== "" && Number(min) > Number(max);
}

/**
 * True when the criteria are enough to search: a destination (cityId or countryId, the
 * backend's DESTINATION_REQUIRED rule), a valid stay from `today`, and a price range that is
 * not inverted.
 */
export function canSearch(criteria: SearchCriteria, today: string): boolean {
  return (
    (criteria.cityId !== "" || criteria.countryId !== "") &&
    stayProblem(criteria, today) === null &&
    !priceRangeInverted(criteria)
  );
}
