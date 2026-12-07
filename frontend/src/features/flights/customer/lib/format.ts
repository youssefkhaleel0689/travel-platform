// Display helpers for flight data (GEN-06). Pure functions of their arguments: no clock, so
// they are safe in prerendered Server Components. Digits stay Latin ("latn") in every
// locale because times, prices and codes are set in the mono font with dir="ltr".

/** "223.00" in USD -> "$223.00" (en), "223,00 $" (de). */
export function formatPrice(amount: string, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    numberingSystem: "latn",
  }).format(Number(amount));
}

/**
 * The airport-local clock time and date of a *LocalTime string from the API, such as
 * "2026-12-09T08:40:00+02:00". The backend already converted it to the airport's IANA time
 * zone, so the parts are read as written: converting again in the browser's time zone would
 * show the wrong local time.
 */
export function localParts(localTime: string): { date: string; time: string } {
  return { date: localTime.slice(0, 10), time: localTime.slice(11, 16) };
}

/** A calendar date "2026-12-09" -> "Wed, 9 Dec" in the page's language. */
export function formatCalendarDate(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" },
): string {
  // Read at midnight UTC and formatted in UTC: the day cannot shift in any browser time zone.
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Days between two calendar dates: arrival "+1" when a flight lands the next day. */
export function dayDifference(fromDate: string, toDate: string): number {
  const from = Date.parse(`${fromDate}T00:00:00Z`);
  const to = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/**
 * A UTC instant shown in an airport's IANA time zone, for answers that carry only UTC
 * times (My flight bookings).
 */
export function formatInTimeZone(
  utc: string,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone, numberingSystem: "latn" }).format(
    new Date(utc),
  );
}

/** 150 -> { hours: 2, minutes: 30 }, for the translated "{hours}h {minutes}m". */
export function splitDuration(totalMinutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}
