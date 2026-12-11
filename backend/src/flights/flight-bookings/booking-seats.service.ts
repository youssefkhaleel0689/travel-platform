import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { findOwnedOrThrow } from '../../common/auth/ownership';
import { BookingStatus } from '../../common/bookings/booking-status';
import { HOLD_MINUTES } from '../../common/money/money';
import { FlightBooking } from '../schemas/flight-booking.schema';
import { Flight, FlightDocument } from '../schemas/flight.schema';
import {
  BookingPendingChangeDto,
  BookingSeatsDto,
  BookingSeatsSegmentDto,
} from './dto/booking-seats-response.dto';

const HOLD_MS = HOLD_MINUTES * 60 * 1000;

type LeanBooking = FlightBooking & { _id: Types.ObjectId };
type LeanSegment = LeanBooking['segments'][number];

/**
 * FLT-27, FLT-28 (read side): what the booking page needs to choose seats and to see a
 * pending flight change. Add-only: it reads the stored booking and the flights, and changes
 * nothing. Seat selection itself stays PATCH /api/flight-bookings/:id/seat.
 *
 * Privacy: the owner gets their own passengers with ids and seats. Of every other booking
 * on the same flight and cabin only the seat numbers are returned (ACC-11).
 */
@Injectable()
export class BookingSeatsService {
  constructor(
    @InjectModel(FlightBooking.name)
    private readonly bookingModel: Model<FlightBooking>,
    @InjectModel(Flight.name)
    private readonly flightModel: Model<FlightDocument>,
  ) {}

  async forOwner(
    user: AuthenticatedUser,
    id: string,
  ): Promise<BookingSeatsDto> {
    // The same 404 as GET /api/flight-bookings/:id for a missing, foreign or malformed id.
    const booking: LeanBooking = await findOwnedOrThrow(
      this.bookingModel,
      id,
      user,
      {
        notFoundCode: 'BOOKING_NOT_FOUND',
        notFoundMessage: 'Booking not found',
      },
    );

    const flightIds = [
      ...booking.segments.map((segment) => segment.flightId),
      ...(booking.pendingChange ? [booking.pendingChange.newFlightId] : []),
    ];
    const flights = await this.flightModel
      .find({ _id: { $in: flightIds } })
      .select('flightNumber cabinInventory.category cabinInventory.totalSeats')
      .lean()
      .exec();
    const flightById = new Map(
      flights.map((flight) => [String(flight._id), flight]),
    );

    const now = Date.now();
    const segments: BookingSeatsSegmentDto[] = [];
    for (const [index, segment] of booking.segments.entries()) {
      const cabin = flightById
        .get(String(segment.flightId))
        ?.cabinInventory.find((c) => c.category === segment.cabinCategory);
      segments.push({
        segmentIndex: index,
        flightId: String(segment.flightId),
        flightNumber: segment.flightNumber,
        departureAirportId: segment.departureAirportId,
        arrivalAirportId: segment.arrivalAirportId,
        departureAtUtc: segment.departureAtUtc.toISOString(),
        cabin: segment.cabinCategory,
        totalSeats: cabin ? cabin.totalSeats : null,
        departed: segment.departureAtUtc.getTime() <= now,
        assignedSeats: (segment.seatAssignments ?? []).map((seat) => ({
          passengerId: String(seat.passengerId),
          seatNumber: seat.seatNumber,
        })),
        takenSeats: await this.takenByOthers(booking._id, segment),
      });
    }

    return {
      bookingId: String(booking._id),
      status: booking.status,
      passengers: booking.passengers.map((passenger) => ({
        id: String(passenger._id),
        fullName: passenger.fullName,
        passengerType: passenger.passengerType,
        seatRequired: passenger.seatRequired,
      })),
      segments,
      pendingChange: this.pending(booking, flightById),
    };
  }

  /**
   * The seats of this flight and cabin held by OTHER confirmed bookings. A seat counts only
   * while its booking is CONFIRMED and still has it on this flight, the same rule
   * PATCH .../seat uses: a cancelled or changed booking no longer blocks its old seat.
   * Only the seat numbers leave this method.
   */
  private async takenByOthers(
    bookingId: Types.ObjectId,
    segment: LeanSegment,
  ): Promise<string[]> {
    const others = await this.bookingModel
      .find({
        _id: { $ne: bookingId },
        status: BookingStatus.CONFIRMED,
        segments: {
          $elemMatch: {
            flightId: segment.flightId,
            cabinCategory: segment.cabinCategory,
          },
        },
      })
      .select(
        'segments.flightId segments.cabinCategory segments.seatAssignments.seatNumber',
      )
      .lean()
      .exec();
    const taken = new Set<string>();
    for (const other of others) {
      for (const otherSegment of other.segments) {
        if (
          String(otherSegment.flightId) !== String(segment.flightId) ||
          otherSegment.cabinCategory !== segment.cabinCategory
        ) {
          continue;
        }
        for (const seat of otherSegment.seatAssignments ?? []) {
          taken.add(seat.seatNumber);
        }
      }
    }
    return [...taken].sort(compareSeats);
  }

  private pending(
    booking: LeanBooking,
    flightById: Map<string, { flightNumber: string }>,
  ): BookingPendingChangeDto | null {
    const pending = booking.pendingChange;
    if (!pending) return null;
    // A change from before holdExpiresAt existed ends HOLD_MINUTES after the request.
    const holdExpiresAt =
      pending.holdExpiresAt ??
      new Date(pending.requestedAt.getTime() + HOLD_MS);
    return {
      segmentIndex: pending.segmentIndex,
      newFlightId: String(pending.newFlightId),
      newFlightNumber:
        flightById.get(String(pending.newFlightId))?.flightNumber ?? null,
      amountDifference: pending.amountDifference,
      currency: pending.currency,
      holdExpiresAt: holdExpiresAt.toISOString(),
    };
  }
}

/** "2C" before "10A": by row number, then by letter. */
export function compareSeats(a: string, b: string): number {
  const row = (seat: string) => Number.parseInt(seat, 10);
  return row(a) - row(b) || a.localeCompare(b);
}
