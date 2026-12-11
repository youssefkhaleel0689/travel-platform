// ITN-27 and ITN-28 rules the planner applies before calling the backend. Pure, so
// booking-links.test.mjs runs them with Node's test runner (type imports only).

import type { BookingLink, BookingType, ItineraryDay } from "./types";

/** The fields of a flight booking (MyFlightBookingDto) that linking needs. */
export type FlightBookingInput = {
  id: string;
  bookingReference: string | null;
  status: string;
  segments: { flightNumber: string; departureAirportId: string; arrivalAirportId: string; departureAtUtc: string; arrivalAtUtc: string }[];
  total: string;
  currency: string;
};

/** The fields of a hotel booking (HotelBookingWithHotelResponseDto) that linking needs. */
export type HotelBookingInput = {
  _id: string;
  bookingReference?: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  totalPrice: string;
  currency: string;
  hotel?: { name: string };
};

/** One booking the "Add a booking" dialog can offer. Dates are "YYYY-MM-DD". */
export type LinkableBooking = {
  type: BookingType;
  id: string;
  reference: string | null;
  /** Sent as the link's label: the hotel's name, or the route and flight numbers. */
  label: string;
  startDate: string;
  endDate: string;
  amount: string;
  currency: string;
};

/** The backend accepts CONFIRMED and COMPLETED bookings only (BOOKING_NOT_CONFIRMED otherwise). */
const LINKABLE_STATUSES: readonly string[] = ["CONFIRMED", "COMPLETED"];

/** LinkBookingDto.label: @MaxLength(200). */
export const MAX_LINK_LABEL = 200;

function flightLabel(segments: FlightBookingInput["segments"]): string {
  if (segments.length === 0) return "";
  const stops = [segments[0].departureAirportId, ...segments.map((segment) => segment.arrivalAirportId)];
  const numbers = segments.map((segment) => segment.flightNumber).join(", ");
  return `${stops.join(" → ")} · ${numbers}`;
}

export function fromFlightBooking(booking: FlightBookingInput): LinkableBooking {
  const first = booking.segments[0];
  const last = booking.segments.at(-1);
  return {
    type: "FLIGHT",
    id: booking.id,
    reference: booking.bookingReference,
    label: flightLabel(booking.segments).slice(0, MAX_LINK_LABEL),
    startDate: first ? first.departureAtUtc.slice(0, 10) : "",
    endDate: last ? last.arrivalAtUtc.slice(0, 10) : "",
    amount: booking.total,
    currency: booking.currency,
  };
}

export function fromHotelBooking(booking: HotelBookingInput): LinkableBooking {
  return {
    type: "HOTEL",
    id: booking._id,
    reference: booking.bookingReference ?? null,
    label: (booking.hotel?.name ?? "").trim().slice(0, MAX_LINK_LABEL),
    startDate: booking.checkInDate.slice(0, 10),
    endDate: booking.checkOutDate.slice(0, 10),
    amount: booking.totalPrice,
    currency: booking.currency,
  };
}

/** Every link of the itinerary: a booking may be linked to one day only (BOOKING_ALREADY_LINKED). */
export function allLinks(days: readonly ItineraryDay[]): BookingLink[] {
  return days.flatMap((day) => day.bookingLinks ?? []);
}

export function isLinked(links: readonly BookingLink[], type: BookingType, id: string): boolean {
  return links.some((link) => link.bookingType === type && link.bookingId === id);
}

/**
 * What the dialog offers: confirmed (or completed) flights and hotel stays that no day links
 * yet, soonest first, flights before hotels on the same day.
 */
export function linkableBookings(
  flights: readonly FlightBookingInput[],
  hotels: readonly HotelBookingInput[],
  links: readonly BookingLink[],
): LinkableBooking[] {
  const offered = [
    ...flights.filter((booking) => LINKABLE_STATUSES.includes(booking.status)).map(fromFlightBooking),
    ...hotels.filter((booking) => LINKABLE_STATUSES.includes(booking.status)).map(fromHotelBooking),
  ];
  return offered
    .filter((booking) => !isLinked(links, booking.type, booking.id))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.type.localeCompare(b.type));
}

/**
 * ITN-28: the PDF's file name from the itinerary's title: letters and digits of any script
 * (an Arabic title stays Arabic), everything else as single dashes, at most 80 characters.
 * "itinerary.pdf" when nothing is left.
 */
export function pdfFileName(title: string): string {
  const safe = title
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  return `${safe || "itinerary"}.pdf`;
}
