// Display helpers for hotel data (GEN-06). Pure functions of their arguments: no clock, so
// they are safe in prerendered Server Components. Digits stay Latin ("latn") in every locale,
// like the flight pages.

/** Shared with every feature page; re-exported so the hotel pages import from one place. */
export { formatPrice } from "@/lib/format";

/**
 * A stay date from the API ("2026-12-20T00:00:00.000Z", UTC midnight) or the URL
 * ("2026-12-20") -> "Sun, 20 Dec" in the page's language. Only the calendar part is read and
 * it is formatted in UTC, so the day never shifts in any browser or server time zone.
 */
export function formatStayDate(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" },
): string {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

/** Check-in and check-out of a stay, each formatted like formatStayDate. */
export function formatStayDates(
  checkInDate: string,
  checkOutDate: string,
  locale: string,
  options?: Intl.DateTimeFormatOptions,
): { checkIn: string; checkOut: string } {
  return {
    checkIn: formatStayDate(checkInDate, locale, options),
    checkOut: formatStayDate(checkOutDate, locale, options),
  };
}

/**
 * True when the hotel has at least one visible review. Use this, not ratingAverage: search
 * and GET /api/hotels/{id} return ratingAverage null for an unrated hotel, but the reviews
 * list returns 0, so only ratingCount === 0 means "no rating yet" everywhere.
 */
export function hasRating(ratingCount: number): boolean {
  return ratingCount > 0;
}
