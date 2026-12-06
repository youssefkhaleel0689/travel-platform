// Response and request shapes of the flight endpoints the traveller pages use, copied from
// docs/api/openapi.yaml (the DTO names are kept so each type can be found there). Money is
// always a decimal string in USD: the browser shows it but never calculates with it.

export const CABIN_CATEGORIES = ["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"] as const;
export type CabinCategory = (typeof CABIN_CATEGORIES)[number];

export const TRIP_TYPES = ["ONE_WAY", "ROUND_TRIP"] as const;
export type TripType = (typeof TRIP_TYPES)[number];

export const SORT_FIELDS = ["price", "duration", "departureTime"] as const;
export type SortField = (typeof SORT_FIELDS)[number];

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const PASSENGER_TYPES = ["ADULT", "CHILD", "INFANT"] as const;
export type PassengerType = (typeof PASSENGER_TYPES)[number];

export const FLIGHT_STATUSES = ["SCHEDULED", "CANCELLED", "DEPARTED"] as const;
export type FlightStatus = (typeof FLIGHT_STATUSES)[number];

export const BOOKING_GROUPS = ["UPCOMING", "PAST", "CANCELLED"] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

/** PageMetaDto: every list comes in pages of 10. */
export type PageMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

/** AirportDto (FLT-02): `id` is the IATA code. */
export type Airport = {
  id: string;
  name: string;
  cityId: string;
  countryId: string;
  timeZone: string;
};

export type AirportPage = { items: Airport[]; meta: PageMeta };

/** FlightSearchAirlineDto */
export type AirlineSummary = { id: string; name: string; iataCode: string };

/** FlightSearchCabinDto */
export type SearchCabin = {
  category: CabinCategory;
  pricePerSeat: string;
  seatsAvailable: number;
  freeBaggageCount: number;
  maxBagWeightKg: number;
};

/** FlightSearchItemDto. The *LocalTime fields are airport-local with their UTC offset. */
export type FlightSearchItem = {
  id: string;
  airline: AirlineSummary;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureLocalTime: string;
  arrivalLocalTime: string;
  departureAtUtc: string;
  arrivalAtUtc: string;
  durationMinutes: number;
  lowestPrice: string;
  cabins: SearchCabin[];
};

export type FlightSearchPage = { items: FlightSearchItem[]; meta: PageMeta };

/** FlightSearchResponseDto: `inbound` is null for a one-way search. */
export type FlightSearchResponse = {
  outbound: FlightSearchPage;
  inbound: FlightSearchPage | null;
};

export type CancellationTier = { daysBeforeDeparture: number; refundPercentage: number };

/** FlightDetailsDto (FLT-17) */
export type FlightDetails = {
  id: string;
  status: FlightStatus;
  airline: AirlineSummary;
  flightNumber: string;
  departureAirport: Airport;
  arrivalAirport: Airport;
  departureLocalTime: string;
  arrivalLocalTime: string;
  departureAtUtc: string;
  arrivalAtUtc: string;
  durationMinutes: number;
  cabins: {
    category: CabinCategory;
    pricePerSeat: string;
    seatsRemaining: number;
    freeBaggageCount: number;
    maxBagWeightKg: number;
  }[];
  policy: {
    extraBagPrice: string | null;
    maxExtraBagsPerPassenger: number | null;
    cancellationTiers: CancellationTier[];
  };
};

/** SegmentChoiceDto */
export type SegmentChoice = { flightId: string; cabin: CabinCategory };

/** PassengerDto. `extraBags` is left out when the passenger buys none. */
export type PassengerInput = {
  fullName: string;
  dateOfBirth: string;
  passengerType: PassengerType;
  documentNumber: string;
  extraBags?: { count: number; weightKg: number };
};

/** FlightBookingRequestDto: the body of the summary (FLT-21) and of the hold (FLT-22). */
export type FlightBookingRequest = {
  tripType: TripType;
  outbound: SegmentChoice;
  inbound?: SegmentChoice;
  passengers: PassengerInput[];
};

/** FlightBookingSegmentDto */
export type BookingSegment = {
  flightId: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureLocalTime: string;
  arrivalLocalTime: string;
  departureAtUtc: string;
  arrivalAtUtc: string;
  durationMinutes: number;
  cabin: CabinCategory;
  pricePerSeat: string;
  freeBaggageCount: number;
  maxBagWeightKg: number;
};

/** FlightBookingPassengerDto: the document number comes back masked. */
export type BookingPassenger = {
  fullName: string;
  dateOfBirth: string;
  passengerType: PassengerType;
  documentNumber: string;
  fare: string;
  extraBags: { count: number; weightKg: number; fee: string } | null;
};

/** FlightBookingSummaryDto: what the booking would cost, before any seat is held. */
export type FlightBookingSummary = {
  tripType: TripType;
  segments: BookingSegment[];
  passengers: BookingPassenger[];
  policy: {
    airlineId: string;
    version: number;
    extraBagPrice: string | null;
    maxExtraBagsPerPassenger: number | null;
    cancellationTiers: CancellationTier[];
  };
  price: { subtotal: string; baggageTotal: string; total: string; currency: string };
};

/** FlightBookingDto: a stored booking. `status` is narrowed with isBookingStatus before display. */
export type FlightBooking = FlightBookingSummary & {
  id: string;
  status: string;
  holdExpiresAt: string;
  bookingReference: string | null;
  createdAt: string;
};

/** MyFlightBookingDto: one row of "My flight bookings" (FLT-25). */
export type MyFlightBooking = {
  id: string;
  bookingReference: string | null;
  status: string;
  tripType: TripType;
  segments: {
    flightNumber: string;
    departureAirportId: string;
    arrivalAirportId: string;
    departureAtUtc: string;
    arrivalAtUtc: string;
    cabin: CabinCategory;
  }[];
  passengerCount: number;
  total: string;
  currency: string;
  confirmedAt: string | null;
  cancelledAt: string | null;
  refund: { percentage: number; amount: string } | null;
};

/** MyFlightBookingsDto */
export type MyFlightBookings = {
  group: BookingGroup;
  counts: { upcoming: number; past: number; cancelled: number };
  bookings: { items: MyFlightBooking[]; meta: PageMeta };
};

/** CancellationQuoteDto (FLT-26) */
export type CancellationQuote = {
  bookingId: string;
  bookingReference: string | null;
  canCancel: boolean;
  blockedReason: "NOT_CONFIRMED" | "DEPARTURE_PASSED" | null;
  departureAtUtc: string;
  daysRemaining: number;
  refundPercentage: number;
  refundAmount: string;
  currency: string;
  tiers: CancellationTier[];
};

/** CancelledFlightBookingDto */
export type CancelledFlightBooking = {
  id: string;
  bookingReference: string | null;
  status: string;
  cancelledAt: string;
  refundPercentage: number;
  refundAmount: string;
  currency: string;
  refundId: string | null;
};
