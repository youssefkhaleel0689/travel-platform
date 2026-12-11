// FLT-27: the fare difference shown BEFORE the traveller confirms a change, with the backend's
// rule (change-flight.service.ts fareDifference, flight-booking-pricing.ts fareFor): each
// adult and child pays the new cabin price minus the old one, an infant 10% of each, rounded
// half up to cents. Worked in whole cents, never in floating point. The backend computes the
// real amount again when the change is requested, and that answer is what gets paid or
// refunded. No imports: `npm test` runs this file.

const INFANT_FARE_PERCENTAGE = 10;

/** "223.5" -> 22350 cents; null for anything that is not a plain decimal amount. */
export function toCents(amount: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** 22350 -> "223.50", -500 -> "-5.00". */
export function fromCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const value = Math.abs(cents);
  return `${sign}${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

/** An infant's share of a seat price, rounded half up like decimal.js does on the backend. */
function infantFare(priceCents: number): number {
  return Math.floor((priceCents * INFANT_FARE_PERCENTAGE + 50) / 100);
}

/**
 * New total fare minus old, for these passengers, as a decimal string ("84.00", "-20.00",
 * "0.00"); null when a price cannot be read.
 */
export function fareDifference(
  passengerTypes: readonly string[],
  oldPrice: string,
  newPrice: string,
): string | null {
  const oldCents = toCents(oldPrice);
  const newCents = toCents(newPrice);
  if (oldCents === null || newCents === null) return null;
  let total = 0;
  for (const type of passengerTypes) {
    total += type === "INFANT" ? infantFare(newCents) - infantFare(oldCents) : newCents - oldCents;
  }
  return fromCents(total);
}

/** "84.00" -> "pay", "-20.00" -> "refund", "0.00" -> "none". */
export function differenceKind(difference: string): "pay" | "refund" | "none" {
  if (difference.startsWith("-")) return "refund";
  return toCents(difference) === 0 ? "none" : "pay";
}
