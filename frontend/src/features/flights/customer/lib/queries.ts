// One function per backend operation the traveller flight pages use (docs/api/openapi.yaml).
// The public ones (airports, search, flight details) also run in Server Components; the
// others need the signed-in user's cookie, so only Client Components call them.

import { apiFetch, apiFetchBlob, toQuery } from "./api";
import type { SearchCriteria } from "./search-params";
import type {
  Airport,
  AirportPage,
  BookingGroup,
  CancellationQuote,
  CancelledFlightBooking,
  FlightBooking,
  FlightBookingRequest,
  FlightBookingSummary,
  FlightDetails,
  FlightSearchResponse,
  MyFlightBookings,
} from "./types";

/** The most airport pages read; the seeded list is far shorter (GEN-12). */
const MAX_AIRPORT_PAGES = 20;

/** GET /api/airports, every page (FLT-02). */
export async function getAllAirports(): Promise<Airport[]> {
  const airports: Airport[] = [];
  for (let page = 1; page <= MAX_AIRPORT_PAGES; page++) {
    const result = await apiFetch<AirportPage>(`/api/airports${toQuery({ page })}`);
    airports.push(...result.items);
    if (!result.meta.hasNextPage) break;
  }
  return airports;
}

/** GET /api/flights/search (FLT-11, FLT-12, FLT-15). */
export function searchFlights(criteria: SearchCriteria): Promise<FlightSearchResponse> {
  const roundTrip = criteria.tripType === "ROUND_TRIP";
  return apiFetch<FlightSearchResponse>(
    `/api/flights/search${toQuery({
      departureAirportId: criteria.departureAirportId,
      arrivalAirportId: criteria.arrivalAirportId,
      departureDate: criteria.departureDate,
      tripType: criteria.tripType,
      returnDate: roundTrip ? criteria.returnDate : undefined,
      adults: criteria.adults,
      children: criteria.children,
      infants: criteria.infants,
      cabin: criteria.cabin || undefined,
      minPrice: criteria.minPrice || undefined,
      maxPrice: criteria.maxPrice || undefined,
      sortBy: criteria.sortBy,
      sortOrder: criteria.sortOrder,
      page: criteria.page,
      returnPage: roundTrip ? criteria.returnPage : undefined,
    })}`,
  );
}

/** GET /api/flights/:id (FLT-17). */
export function getFlight(flightId: string): Promise<FlightDetails> {
  return apiFetch<FlightDetails>(`/api/flights/${encodeURIComponent(flightId)}`);
}

/** GET /api/auth/me: resolves when someone is signed in, throws UNAUTHENTICATED otherwise. */
export function getCurrentUser(): Promise<{ id: string; name: string; role: string }> {
  return apiFetch("/api/auth/me");
}

/** POST /api/flight-bookings: the price and summary, before any seat is held (FLT-21). */
export function previewBooking(request: FlightBookingRequest): Promise<FlightBookingSummary> {
  return apiFetch<FlightBookingSummary>("/api/flight-bookings", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

/** POST /api/flight-bookings/hold: holds the seats for 10 minutes (FLT-22). */
export function holdBooking(request: FlightBookingRequest): Promise<FlightBooking> {
  return apiFetch<FlightBooking>("/api/flight-bookings/hold", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

/** GET /api/flight-bookings/:id: one of the user's bookings. */
export function getBooking(bookingId: string): Promise<FlightBooking> {
  return apiFetch<FlightBooking>(`/api/flight-bookings/${encodeURIComponent(bookingId)}`);
}

/** GET /api/flight-bookings: one page of one group (FLT-25). */
export function getMyBookings(group: BookingGroup, page: number): Promise<MyFlightBookings> {
  return apiFetch<MyFlightBookings>(`/api/flight-bookings${toQuery({ group, page })}`);
}

/** GET /api/flight-bookings/:id/e-ticket: the PDF of a confirmed booking (FLT-23). */
export function getETicket(bookingId: string): Promise<Blob> {
  return apiFetchBlob(`/api/flight-bookings/${encodeURIComponent(bookingId)}/e-ticket`);
}

/** GET /api/flight-bookings/:id/cancellation-quote: what cancelling now refunds (FLT-26). */
export function getCancellationQuote(bookingId: string): Promise<CancellationQuote> {
  return apiFetch<CancellationQuote>(
    `/api/flight-bookings/${encodeURIComponent(bookingId)}/cancellation-quote`,
  );
}

/** POST /api/flight-bookings/:id/cancel (FLT-26). The reason is optional. */
export function cancelBooking(bookingId: string): Promise<CancelledFlightBooking> {
  return apiFetch<CancelledFlightBooking>(
    `/api/flight-bookings/${encodeURIComponent(bookingId)}/cancel`,
    { method: "POST", body: JSON.stringify({}) },
  );
}
