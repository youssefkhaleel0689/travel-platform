// Passenger rules shown while the traveller fills in the form (FLT-12, FLT-19). The backend
// applies the same rules and stays authoritative (GEN-13); these only explain them early.

import { MAX_SEATED_PASSENGERS } from "./search-params";
import type { PassengerType } from "./types";

/** Adult 12+, child 2 to 11, infant under 2, on the outbound departure date. */
export const ADULT_MIN_AGE = 12;
export const CHILD_MIN_AGE = 2;

/**
 * The passenger type of someone born on `dateOfBirth` on `onDate` (both "YYYY-MM-DD"), or
 * null when the dates are malformed or the birth is after `onDate`. Whole calendar years
 * compared as dates, like the backend (flight-booking-pricing.ts): a day count would be
 * wrong across leap years.
 */
export function passengerTypeOn(dateOfBirth: string, onDate: string): PassengerType | null {
  const born = parse(dateOfBirth);
  const on = parse(onDate);
  if (!born || !on || dateOfBirth > onDate) return null;

  const hadBirthdayThisYear =
    on.month > born.month || (on.month === born.month && on.day >= born.day);
  const age = on.year - born.year - (hadBirthdayThisYear ? 0 : 1);
  if (age >= ADULT_MIN_AGE) return "ADULT";
  return age >= CHILD_MIN_AGE ? "CHILD" : "INFANT";
}

function parse(date: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // Round-trip through Date.UTC: "2026-02-30" becomes 2 March and is rejected.
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day
    ? { year, month, day }
    : null;
}

export type PassengerCounts = Record<PassengerType, number>;

export function countTypes(types: (PassengerType | null)[]): PassengerCounts {
  const counts: PassengerCounts = { ADULT: 0, CHILD: 0, INFANT: 0 };
  for (const type of types) if (type) counts[type] += 1;
  return counts;
}

/** The rule a group of passengers breaks, if any, as a message key under Flights.book. */
export function groupProblem(
  counts: PassengerCounts,
): "needAdult" | "tooManyInfants" | "tooManySeated" | null {
  if (counts.ADULT === 0) return "needAdult";
  if (counts.INFANT > counts.ADULT) return "tooManyInfants";
  if (counts.ADULT + counts.CHILD > MAX_SEATED_PASSENGERS) return "tooManySeated";
  return null;
}

/** Passport or national ID: 5 to 30 letters or digits (PassengerDto.documentNumber). */
export const DOCUMENT_NUMBER = /^[A-Za-z0-9]{5,30}$/;

/** PassengerDto.fullName: at most 100 characters. */
export const MAX_NAME_LENGTH = 100;
