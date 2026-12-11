// Pure helpers of the traveller dashboard on the home page (PR 14): which booking is next,
// the counts of the hero summary, the hotel shelf and list, the itinerary timeline, the
// relative time of a notification and the booking references inside its message. Functions
// of their arguments only (the time is passed in), so Node tests them directly; this file
// imports only types.

import type { MyFlightBooking } from "../../../flights/customer/lib/types";
import type { HotelBookingWithHotel } from "../../../hotels/customer/lib/types";
import type { ItineraryDay } from "../../../itineraries/lib/types";

/** The first segment of a booking that has not left yet, or null when every one has. */
export function nextSegment(
  booking: MyFlightBooking,
  nowMs: number,
): MyFlightBooking["segments"][number] | null {
  return booking.segments.find((segment) => Date.parse(segment.departureAtUtc) > nowMs) ?? null;
}

/**
 * The next flight: of the UPCOMING bookings (CONFIRMED, flight ahead), the one whose next
 * segment departs first. The backend already sorts them soonest first; sorting again keeps a
 * round trip whose outbound has left in the right place.
 */
export function pickNextFlight(
  bookings: readonly MyFlightBooking[],
  nowMs: number,
): { booking: MyFlightBooking; segmentIndex: number } | null {
  let best: { booking: MyFlightBooking; segmentIndex: number; at: number } | null = null;
  for (const booking of bookings) {
    if (booking.status !== "CONFIRMED") continue;
    const segment = nextSegment(booking, nowMs);
    if (!segment) continue;
    const at = Date.parse(segment.departureAtUtc);
    if (!best || at < best.at) {
      best = { booking, segmentIndex: booking.segments.indexOf(segment), at };
    }
  }
  return best ? { booking: best.booking, segmentIndex: best.segmentIndex } : null;
}

/** A hotel hold that can still be paid: PENDING_PAYMENT whose hold has not run out. */
export function isOpenHold(booking: HotelBookingWithHotel, nowMs: number): boolean {
  if (booking.status !== "PENDING_PAYMENT" || !booking.holdExpiresAt) return false;
  const end = Date.parse(booking.holdExpiresAt);
  return !Number.isNaN(end) && end > nowMs;
}

/**
 * The hold to finish first (the one that runs out first). Only hotel holds can be listed:
 * GET /api/hotel-bookings?group=UPCOMING includes PENDING_PAYMENT, while the flight list
 * leaves unpaid holds out by design.
 */
export function pickOpenHold(
  upcomingStays: readonly HotelBookingWithHotel[],
  nowMs: number,
): HotelBookingWithHotel | null {
  let best: HotelBookingWithHotel | null = null;
  for (const booking of upcomingStays) {
    if (!isOpenHold(booking, nowMs)) continue;
    if (!best || Date.parse(booking.holdExpiresAt ?? "") < Date.parse(best.holdExpiresAt ?? "")) {
      best = booking;
    }
  }
  return best;
}

/** What the hero summary counts. A part that did not load is null and counts as unknown. */
export type SummaryInput = {
  /** counts.upcoming of GET /api/flight-bookings (paid flights ahead). */
  upcomingFlights: number | null;
  /** counts.upcoming of GET /api/hotel-bookings: paid stays ahead plus open holds. */
  upcomingStays: number | null;
  /** The first page of the hotel UPCOMING group, to tell the holds apart. */
  upcomingStayItems: readonly HotelBookingWithHotel[] | null;
};

/**
 * "{trips} upcoming trips · {pending} payments pending". Trips are paid flights and paid stays
 * ahead; pending are the open hotel holds on the first page (holds last 10 minutes, so more
 * than a page of them does not happen). Null when neither list loaded.
 */
export function tripSummary(
  input: SummaryInput,
  nowMs: number,
): { trips: number; pending: number } | null {
  if (input.upcomingFlights === null && input.upcomingStays === null) return null;
  const pending = (input.upcomingStayItems ?? []).filter((booking) =>
    isOpenHold(booking, nowMs),
  ).length;
  // Pending holds are inside counts.upcoming but are not trips yet. Expired holds that the
  // backend has not swept yet are in it too; the count never goes below zero.
  const pendingInCount = (input.upcomingStayItems ?? []).filter(
    (booking) => booking.status === "PENDING_PAYMENT",
  ).length;
  const stays = Math.max(0, (input.upcomingStays ?? 0) - pendingInCount);
  return { trips: (input.upcomingFlights ?? 0) + stays, pending };
}

/** Statuses the shelf and the list show: an expired hold was never a stay. */
function isShownStay(booking: HotelBookingWithHotel): boolean {
  return booking.status !== "EXPIRED" && booking.status !== "CANCELLED";
}

/**
 * The hotel bookings of the list: upcoming first (soonest check-in first, as the API sends
 * them), then past (latest first), without expired holds. At most `limit`.
 */
export function stayRows(
  upcoming: readonly HotelBookingWithHotel[],
  past: readonly HotelBookingWithHotel[],
  limit: number,
): HotelBookingWithHotel[] {
  return [...upcoming, ...past].filter(isShownStay).slice(0, limit);
}

/** One card of the shelf: a hotel, with the booking it comes from. */
export type ShelfItem = { hotelId: string; booking: HotelBookingWithHotel };

/**
 * The shelf: one card per hotel, from my upcoming and then my recent stays, so a hotel I
 * stayed at twice shows once, with its next (or latest) stay. At most `limit` cards.
 */
export function shelfItems(
  upcoming: readonly HotelBookingWithHotel[],
  past: readonly HotelBookingWithHotel[],
  limit: number,
): ShelfItem[] {
  const seen = new Set<string>();
  const items: ShelfItem[] = [];
  for (const booking of [...upcoming, ...past]) {
    if (!isShownStay(booking) || seen.has(booking.hotelId)) continue;
    seen.add(booking.hotelId);
    items.push({ hotelId: booking.hotelId, booking });
    if (items.length === limit) break;
  }
  return items;
}

/** Rooms of a booking (one line per room in roomsSnapshot). */
export function roomCount(booking: HotelBookingWithHotel): number {
  return booking.roomsSnapshot.length;
}

/** The first days of an itinerary, in day order, for the card's timeline. */
export function timelineDays(
  days: readonly ItineraryDay[],
  limit: number,
): { shown: Pick<ItineraryDay, "id" | "dayNumber" | "date" | "city">[]; more: number } {
  const ordered = [...days].sort((a, b) => a.dayNumber - b.dayNumber);
  return {
    shown: ordered
      .slice(0, limit)
      .map(({ id, dayNumber, date, city }) => ({ id, dayNumber, date, city })),
    more: Math.max(0, ordered.length - limit),
  };
}

/** The last day of an itinerary: start + dayCount - 1, or the start when it has no days. */
export function itineraryEndDate(startDate: string, dayCount: number): string {
  const start = Date.parse(`${startDate.slice(0, 10)}T00:00:00Z`);
  const end = new Date(start + Math.max(0, dayCount - 1) * 86_400_000);
  return end.toISOString().slice(0, 10);
}

export type RelativeUnit = "second" | "minute" | "hour" | "day" | "week" | "month" | "year";

/**
 * How long ago an instant was, as the value and unit for Intl.RelativeTimeFormat: negative
 * for the past. Under a minute is 0 seconds ("now" with numeric: "auto"); a time slightly in
 * the future (clock skew) counts as now.
 */
export function relativeTimeBucket(
  iso: string,
  nowMs: number,
): { value: number; unit: RelativeUnit } {
  const seconds = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 1000));
  if (seconds < 60) return { value: 0, unit: "second" };
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return { value: -minutes, unit: "minute" };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { value: -hours, unit: "hour" };
  const days = Math.floor(hours / 24);
  if (days < 7) return { value: -days, unit: "day" };
  if (days < 30) return { value: -Math.floor(days / 7), unit: "week" };
  if (days < 365) return { value: -Math.floor(days / 30), unit: "month" };
  return { value: -Math.floor(days / 365), unit: "year" };
}

/**
 * The backend's notification sentence split into text and booking references, so references
 * are set in mono. Flight references are 6 characters of A-Z without I and O and 2-9
 * (an airline PNR), with at least one digit so a capitalised word is never taken for one;
 * hotel references are "HTL-" and hex digits.
 */
const REFERENCE = /\b(HTL-[0-9A-F]{6,}|(?=[A-HJ-NP-Z2-9]{0,5}[2-9])[A-HJ-NP-Z2-9]{6})\b/g;

export function splitReferences(message: string): { text: string; reference: boolean }[] {
  const parts: { text: string; reference: boolean }[] = [];
  let last = 0;
  for (const match of message.matchAll(REFERENCE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: message.slice(last, index), reference: false });
    parts.push({ text: match[0], reference: true });
    last = index + match[0].length;
  }
  if (last < message.length) parts.push({ text: message.slice(last), reference: false });
  return parts;
}
