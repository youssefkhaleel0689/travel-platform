// Request and response shapes of the endpoints the airline moderator pages use, copied from
// docs/api/openapi.yaml (DTO names kept so each type can be found there). Money arrives as a
// decimal string in USD and is shown, never calculated with. Cabin categories, flight
// states, page metadata and airports are shared with the traveller pages (Khaled, A1).

import type {
  Airport,
  CabinCategory,
  FlightStatus,
  PageMeta,
  PassengerType,
} from "@/features/flights/customer/lib/types";

export type { Airport, CabinCategory, FlightStatus, PageMeta, PassengerType };
export { CABIN_CATEGORIES, FLIGHT_STATUSES } from "@/features/flights/customer/lib/types";

export const AIRLINE_STATUSES = ["ACTIVE", "DEACTIVATED"] as const;
export type AirlineStatus = (typeof AIRLINE_STATUSES)[number];

/** AirlineDto (FLT-01). `logo` is the path that serves the image, or null. */
export type Airline = {
  id: string;
  name: string;
  iataCode: string;
  icaoCode: string | null;
  logo: string | null;
  status: AirlineStatus;
  createdAt: string;
  updatedAt: string;
};

/** CreateAirlineDto / UpdateAirlineDto: icaoCode is optional. */
export type AirlineInput = { name: string; iataCode: string; icaoCode?: string };

/** AirlineLogoDto (GEN-08) */
export type AirlineLogo = {
  id: string;
  url: string;
  mimeType: "image/jpeg" | "image/png";
  sizeBytes: number;
  uploadedAt: string;
};

/** AirlineCancellationTierDto (FLT-09) */
export type CancellationTier = { daysBeforeDeparture: number; refundPercentage: number };

/** MyAirlinePolicyDto / AirlinePolicyDto (FLT-08, FLT-09). version 0 = nothing saved yet. */
export type AirlinePolicy = {
  airlineId: string;
  extraBagPrice: string | null;
  maxExtraBagsPerPassenger: number | null;
  cancellationTiers: CancellationTier[];
  version: number;
  updatedAt: string | null;
};

/** CabinInventoryDto (FLT-04): the seat counters are the backend's, never changed here. */
export type CabinInventory = {
  category: CabinCategory;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  price: string;
  freeBaggageCount: number;
  maxBagWeightKg: number;
};

/** FlightDto (FLT-03). The *LocalInput fields are the airport-local times as entered. */
export type Flight = {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureLocalInput: string;
  arrivalLocalInput: string;
  departureAtUtc: string;
  arrivalAtUtc: string;
  departureDateKey: string;
  durationMinutes: number;
  status: FlightStatus;
  cabinInventory: CabinInventory[];
  createdAt: string;
  updatedAt: string;
};

export type FlightPage = { items: Flight[]; meta: PageMeta };

/** CreateFlightDto: times are YYYY-MM-DDTHH:mm on each airport's own clock. */
export type CreateFlightInput = {
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureLocalInput: string;
  arrivalLocalInput: string;
};

/** UpdateFlightDto (FLT-05): only what changed. */
export type UpdateFlightInput = Partial<Omit<CreateFlightInput, "flightNumber">>;

/** CreateCabinDto (FLT-04) */
export type CreateCabinInput = {
  category: CabinCategory;
  totalSeats: number;
  price: number;
  freeBaggageCount: number;
  maxBagWeightKg: number;
};

/** UpdateCabinDto (FLT-04, FLT-05) */
export type UpdateCabinInput = Partial<Omit<CreateCabinInput, "category">>;

/** CancelledFlightResultDto (FLT-06) */
export type CancelledFlightResult = {
  flight: Flight;
  cancelledBookings: number;
  releasedHolds: number;
  refundsRequested: number;
  refundsFailed: number;
};

/** Booking states an airline sees on a flight (FLT-29). */
export const AIRLINE_BOOKING_STATUSES = ["CONFIRMED", "COMPLETED", "CANCELLED"] as const;
export type AirlineBookingStatus = (typeof AIRLINE_BOOKING_STATUSES)[number];

/** AirlineFlightBookingDto (FLT-29). Document numbers are never returned. */
export type AirlineFlightBooking = {
  id: string;
  bookingReference: string | null;
  status: string;
  cabin: CabinCategory;
  seats: number;
  passengerCount: number;
  passengers: { fullName: string; passengerType: PassengerType }[];
  confirmedAt: string | null;
  cancelledAt: string | null;
};

/** CabinSeatsDto */
export type CabinSeats = {
  category: CabinCategory;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  remainingSeats: number;
};

/** AirlineFlightBookingsDto (FLT-29) */
export type AirlineFlightBookings = {
  flight: {
    id: string;
    flightNumber: string;
    departureAirportId: string;
    arrivalAirportId: string;
    departureAtUtc: string;
    arrivalAtUtc: string;
    status: FlightStatus;
  };
  seats: CabinSeats[];
  bookings: { items: AirlineFlightBooking[]; meta: PageMeta };
};
