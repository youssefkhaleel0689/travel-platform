// One function per backend operation the airline moderator pages use
// (docs/api/openapi.yaml). Every one needs the signed-in user's cookie, so only Client
// Components call them. The airline is never sent for the moderator's own reads: the backend
// takes it from the moderator's assignment (ACC-11).

import { apiFetch, apiSend, toQuery } from "./api";
import type {
  Airline,
  AirlineBookingStatus,
  AirlineFlightBookings,
  AirlineInput,
  AirlineLogo,
  AirlinePolicy,
  CabinCategory,
  CancellationTier,
  CancelledFlightResult,
  CreateCabinInput,
  CreateFlightInput,
  Flight,
  FlightPage,
  FlightStatus,
  UpdateCabinInput,
  UpdateFlightInput,
} from "./types";

const id = encodeURIComponent;
const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

// FLT-01, GEN-08: the airline profile and logo.

/** GET /api/my-airline: the airline the signed-in moderator manages. */
export function getMyAirline(): Promise<Airline> {
  return apiFetch<Airline>("/api/my-airline");
}

/** GET /api/airlines/:id (admin, or the airline's moderator for a deactivated one). */
export function getAirline(airlineId: string): Promise<Airline> {
  return apiFetch<Airline>(`/api/airlines/${id(airlineId)}`);
}

/** POST /api/airlines (admin only). */
export function createAirline(input: AirlineInput): Promise<Airline> {
  return apiFetch<Airline>("/api/airlines", json("POST", input));
}

/** PATCH /api/airlines/:id: name and codes. */
export function updateAirline(airlineId: string, input: Partial<AirlineInput>): Promise<Airline> {
  return apiFetch<Airline>(`/api/airlines/${id(airlineId)}`, json("PATCH", input));
}

/** PUT /api/airlines/:id/logo: multipart field "file", one JPG or PNG up to 5 MB. */
export async function uploadAirlineLogo(airlineId: string, file: File): Promise<AirlineLogo> {
  const body = new FormData();
  body.append("file", file);
  const response = await apiSend(`/api/airlines/${id(airlineId)}/logo`, {
    method: "PUT",
    body,
    headers: { Accept: "application/json" },
  });
  return (await response.json()) as AirlineLogo;
}

/** DELETE /api/airlines/:id/logo (204). */
export async function removeAirlineLogo(airlineId: string): Promise<void> {
  await apiSend(`/api/airlines/${id(airlineId)}/logo`, { method: "DELETE" });
}

// FLT-08, FLT-09: the policy.

/** GET /api/my-airline/policy: the stored policy, or an empty one (version 0). */
export function getMyPolicy(): Promise<AirlinePolicy> {
  return apiFetch<AirlinePolicy>("/api/my-airline/policy");
}

/** PUT /api/airlines/:id/baggage-policy (FLT-08). */
export function setBaggagePolicy(
  airlineId: string,
  input: { extraBagPrice: number; maxExtraBagsPerPassenger: number },
): Promise<AirlinePolicy> {
  return apiFetch<AirlinePolicy>(
    `/api/airlines/${id(airlineId)}/baggage-policy`,
    json("PUT", input),
  );
}

/** PUT /api/airlines/:id/cancellation-policy (FLT-09): replaces every tier. */
export function setCancellationPolicy(
  airlineId: string,
  cancellationTiers: CancellationTier[],
): Promise<AirlinePolicy> {
  return apiFetch<AirlinePolicy>(
    `/api/airlines/${id(airlineId)}/cancellation-policy`,
    json("PUT", { cancellationTiers }),
  );
}

// FLT-03 to FLT-06, FLT-29: flights, cabins, cancellation, bookings.

/** GET /api/my-airline/flights: 10 per page, soonest departure first. */
export function getMyFlights(page: number, status?: FlightStatus): Promise<FlightPage> {
  return apiFetch<FlightPage>(`/api/my-airline/flights${toQuery({ page, status })}`);
}

/** GET /api/my-airline/flights/:id: one flight in any state, with its seat counters. */
export function getMyFlight(flightId: string): Promise<Flight> {
  return apiFetch<Flight>(`/api/my-airline/flights/${id(flightId)}`);
}

/** POST /api/flights (FLT-03). */
export function createFlight(input: CreateFlightInput): Promise<Flight> {
  return apiFetch<Flight>("/api/flights", json("POST", input));
}

/** PATCH /api/flights/:id (FLT-05). */
export function updateFlight(flightId: string, input: UpdateFlightInput): Promise<Flight> {
  return apiFetch<Flight>(`/api/flights/${id(flightId)}`, json("PATCH", input));
}

/** POST /api/flights/:id/cabins (FLT-04). */
export function addCabin(flightId: string, input: CreateCabinInput): Promise<Flight> {
  return apiFetch<Flight>(`/api/flights/${id(flightId)}/cabins`, json("POST", input));
}

/** PATCH /api/flights/:id/cabins/:category (FLT-04, FLT-05). */
export function updateCabin(
  flightId: string,
  category: CabinCategory,
  input: UpdateCabinInput,
): Promise<Flight> {
  return apiFetch<Flight>(
    `/api/flights/${id(flightId)}/cabins/${id(category)}`,
    json("PATCH", input),
  );
}

/** POST /api/flights/:id/cancel (FLT-06): the confirmation is sent explicitly. */
export function cancelFlight(flightId: string, reason?: string): Promise<CancelledFlightResult> {
  return apiFetch<CancelledFlightResult>(
    `/api/flights/${id(flightId)}/cancel`,
    json("POST", { confirm: true, ...(reason ? { reason } : {}) }),
  );
}

/** GET /api/flights/:id/bookings (FLT-29). */
export function getFlightBookings(
  flightId: string,
  page: number,
  status?: AirlineBookingStatus,
): Promise<AirlineFlightBookings> {
  return apiFetch<AirlineFlightBookings>(
    `/api/flights/${id(flightId)}/bookings${toQuery({ page, status })}`,
  );
}

/** GET /api/flights/:id/passengers/export (FLT-29): the CSV and its file name. */
export async function exportPassengers(
  flightId: string,
): Promise<{ blob: Blob; filename: string }> {
  const response = await apiSend(`/api/flights/${id(flightId)}/passengers/export`, {
    method: "GET",
  });
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `passengers-${flightId}.csv`;
  return { blob: await response.blob(), filename };
}
