// Display helpers. Pure functions of their arguments (no clock), so they are safe anywhere.
// Digits stay Latin ("latn") in every locale: dates and amounts are set in the mono font
// with dir="ltr" (DESIGN.md).

/** "25.50" in EUR -> "€25.50" (en), "25,50 €" (de). */
export function formatMoney(amount: string | number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      numberingSystem: "latn",
    }).format(Number(amount));
  } catch {
    return `${amount} ${currency}`;
  }
}

/** A calendar date "2026-12-09" -> "Wed, 9 Dec 2026" in the page's language. */
export function formatDate(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  },
): string {
  // Read at midnight UTC and formatted in UTC: the day cannot shift in any time zone.
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
    numberingSystem: "latn",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

/** An ISO instant (updatedAt) -> "9 Dec 2026". */
export function formatInstant(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    numberingSystem: "latn",
  }).format(new Date(iso));
}

/** "2026-12-09" + n days -> "2026-12-10". */
export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date.slice(0, 10)}T00:00:00Z`) + days * 86_400_000;
  return new Date(time).toISOString().slice(0, 10);
}

/** The last day of a trip that starts on `startDate` and has `dayCount` days. */
export function endDateOf(startDate: string, dayCount: number): string {
  return addDays(startDate, Math.max(0, dayCount - 1));
}

/** Part of a whole, 0…100, for the thin progress bars of the budget totals. */
export function percentOf(part: string, whole: string): number {
  const total = Number(whole);
  if (!(total > 0)) return 0;
  return Math.min(100, Math.max(0, (Number(part) / total) * 100));
}

/** "25.5" / "25,50" -> 25.5; null when it is not a non-negative amount with ≤ 2 decimals. */
export function parseAmount(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized);
}
