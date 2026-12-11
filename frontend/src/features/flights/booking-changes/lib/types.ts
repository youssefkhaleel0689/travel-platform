// Response shapes of the FLT-27 and FLT-28 endpoints (docs/api/openapi.yaml: BookingSeatsDto,
// the change-flight answers and the seat answer). Money is a decimal string.

import type { CabinCategory, PassengerType } from "../../customer/lib/types";

/** BookingSeatsPassengerDto: `id` is what PATCH .../seat expects as passengerId. */
export type SeatPassenger = {
  id: string;
  fullName: string;
  passengerType: PassengerType;
  /** False for an infant, who gets no seat. */
  seatRequired: boolean;
};

export type SeatAssignment = { passengerId: string; seatNumber: string };

/** BookingSeatsSegmentDto */
export type SeatSegment = {
  segmentIndex: number;
  flightId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureAtUtc: string;
  cabin: CabinCategory;
  /** Null when the cabin no longer exists on the flight. */
  totalSeats: number | null;
  departed: boolean;
  assignedSeats: SeatAssignment[];
  /** Seat numbers other bookings hold: nothing else of them is shared. */
  takenSeats: string[];
};

/** BookingPendingChangeDto: a change waiting for its fare difference. */
export type PendingChange = {
  segmentIndex: number;
  newFlightId: string;
  newFlightNumber: string | null;
  amountDifference: string;
  currency: string;
  holdExpiresAt: string;
};

/** GET /api/flight-bookings/:id/seats */
export type BookingSeats = {
  bookingId: string;
  status: string;
  passengers: SeatPassenger[];
  segments: SeatSegment[];
  pendingChange: PendingChange | null;
};

/** PATCH /api/flight-bookings/:id/seat */
export type SeatSelectionResult = {
  bookingId: string;
  segmentIndex: number;
  flightId: string;
  seats: SeatAssignment[];
};

/**
 * PATCH /api/flight-bookings/:id/change-flight. A same or lower fare is applied at once (a
 * lower one with a refund); a higher one returns a payment for the difference.
 */
export type ChangeFlightResult =
  | {
      requiresPayment: false;
      applied: true;
      amountDifference: string;
      currency: string;
      refunded?: boolean;
      refundId?: string | null;
    }
  | {
      requiresPayment: true;
      applied: false;
      amountDifference: string;
      currency: string;
      clientSecret: string | null;
      stripePaymentIntentId: string;
      holdExpiresAt: string;
    };

/** POST /api/flight-bookings/:id/change-flight/apply */
export type AppliedChange = { applied: true; bookingId: string };
