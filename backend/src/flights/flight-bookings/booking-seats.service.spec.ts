import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import { Role } from '../../common/auth/auth.enums';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { BookingStatus } from '../../common/bookings/booking-status';
import {
  PassengerType,
  type FlightBooking,
} from '../schemas/flight-booking.schema';
import { CabinCategory, type FlightDocument } from '../schemas/flight.schema';
import { BookingSeatsService, compareSeats } from './booking-seats.service';

const OWNER: AuthenticatedUser = {
  userId: new Types.ObjectId().toHexString(),
  role: Role.USER,
  sessionId: new Types.ObjectId().toHexString(),
};
const BOOKING_ID = new Types.ObjectId();
const FLIGHT_ID = new Types.ObjectId();
const NEW_FLIGHT_ID = new Types.ObjectId();
const ADULT_ID = new Types.ObjectId();
const INFANT_ID = new Types.ObjectId();
const IN_TEN_DAYS = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

function storedBooking(overrides: Record<string, unknown> = {}) {
  return {
    _id: BOOKING_ID,
    userId: new Types.ObjectId(OWNER.userId),
    status: BookingStatus.CONFIRMED,
    passengers: [
      {
        _id: ADULT_ID,
        fullName: 'Sara Ahmed',
        passengerType: PassengerType.ADULT,
        documentNumber: 'A12345678',
        seatRequired: true,
      },
      {
        _id: INFANT_ID,
        fullName: 'Omar Ahmed',
        passengerType: PassengerType.INFANT,
        documentNumber: 'B12345678',
        seatRequired: false,
      },
    ],
    segments: [
      {
        flightId: FLIGHT_ID,
        flightNumber: 'MS777',
        departureAirportId: 'CAI',
        arrivalAirportId: 'RUH',
        departureAtUtc: IN_TEN_DAYS,
        cabinCategory: CabinCategory.ECONOMY,
        seatAssignments: [{ passengerId: ADULT_ID, seatNumber: '4C' }],
      },
    ],
    pendingChange: null,
    ...overrides,
  };
}

// Another account's booking on the same flight: its names and id must never leak.
const OTHER_BOOKING = {
  _id: new Types.ObjectId(),
  segments: [
    {
      flightId: FLIGHT_ID,
      cabinCategory: CabinCategory.ECONOMY,
      seatAssignments: [{ seatNumber: '10A' }, { seatNumber: '2B' }],
    },
    {
      // Its return flight: not this segment, so not taken here.
      flightId: new Types.ObjectId(),
      cabinCategory: CabinCategory.ECONOMY,
      seatAssignments: [{ seatNumber: '1A' }],
    },
  ],
};

function setup(booking: unknown, others: unknown[] = [OTHER_BOOKING]) {
  type Query = { select: jest.Mock; lean: jest.Mock; exec: jest.Mock };
  const chain = (value: unknown): Query => {
    const query: Query = {
      select: jest.fn((): Query => query),
      lean: jest.fn((): Query => query),
      exec: jest.fn().mockResolvedValue(value),
    };
    return query;
  };
  const bookingModel = {
    findOne: jest.fn(() => chain(booking)),
    find: jest.fn(() => chain(others)),
  };
  const flightModel = {
    find: jest.fn(() =>
      chain([
        {
          _id: FLIGHT_ID,
          flightNumber: 'MS777',
          cabinInventory: [
            { category: CabinCategory.ECONOMY, totalSeats: 60 },
            { category: CabinCategory.BUSINESS, totalSeats: 12 },
          ],
        },
        { _id: NEW_FLIGHT_ID, flightNumber: 'MS779', cabinInventory: [] },
      ]),
    ),
  };
  const service = new BookingSeatsService(
    bookingModel as unknown as Model<FlightBooking>,
    flightModel as unknown as Model<FlightDocument>,
  );
  return { service, bookingModel };
}

describe('BookingSeatsService (FLT-27, FLT-28)', () => {
  it('returns the passengers of the owner with ids, their seats and the cabin size', async () => {
    const { service, bookingModel } = setup(storedBooking());

    const result = await service.forOwner(OWNER, BOOKING_ID.toHexString());

    // Ownership is in the database filter (ACC-11).
    expect(bookingModel.findOne).toHaveBeenCalledWith({
      _id: BOOKING_ID.toHexString(),
      userId: OWNER.userId,
    });
    expect(result.passengers).toEqual([
      {
        id: ADULT_ID.toHexString(),
        fullName: 'Sara Ahmed',
        passengerType: PassengerType.ADULT,
        seatRequired: true,
      },
      {
        id: INFANT_ID.toHexString(),
        fullName: 'Omar Ahmed',
        passengerType: PassengerType.INFANT,
        seatRequired: false,
      },
    ]);
    // The document number is personal data the seat picker does not need.
    expect(JSON.stringify(result)).not.toContain('A12345678');
    expect(result.segments[0]).toMatchObject({
      segmentIndex: 0,
      flightNumber: 'MS777',
      cabin: CabinCategory.ECONOMY,
      totalSeats: 60,
      departed: false,
      assignedSeats: [
        { passengerId: ADULT_ID.toHexString(), seatNumber: '4C' },
      ],
    });
    expect(result.pendingChange).toBeNull();
  });

  it('returns only seat numbers of other bookings, sorted, from the same flight and cabin', async () => {
    const { service, bookingModel } = setup(storedBooking());

    const result = await service.forOwner(OWNER, BOOKING_ID.toHexString());

    expect(result.segments[0].takenSeats).toEqual(['2B', '10A']);
    // Other bookings: confirmed only, never this one.
    expect(bookingModel.find).toHaveBeenCalledWith({
      _id: { $ne: BOOKING_ID },
      status: BookingStatus.CONFIRMED,
      segments: {
        $elemMatch: {
          flightId: FLIGHT_ID,
          cabinCategory: CabinCategory.ECONOMY,
        },
      },
    });
    const body = JSON.stringify(result);
    expect(body).not.toContain(OTHER_BOOKING._id.toHexString());
  });

  it('answers the same 404 for a malformed id, without querying', async () => {
    const { service, bookingModel } = setup(storedBooking());

    await expect(service.forOwner(OWNER, 'not-an-id')).rejects.toMatchObject({
      response: { code: 'BOOKING_NOT_FOUND', message: 'Booking not found' },
    });
    expect(bookingModel.findOne).not.toHaveBeenCalled();
  });

  it('answers 404 for a booking of another account (not found by the owner filter)', async () => {
    const { service } = setup(null);

    await expect(
      service.forOwner(OWNER, BOOKING_ID.toHexString()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks a departed segment and a cabin that no longer exists', async () => {
    const { service } = setup(
      storedBooking({
        segments: [
          {
            ...storedBooking().segments[0],
            departureAtUtc: new Date(Date.now() - 60_000),
            cabinCategory: CabinCategory.FIRST,
            seatAssignments: [],
          },
        ],
      }),
      [],
    );

    const result = await service.forOwner(OWNER, BOOKING_ID.toHexString());

    expect(result.segments[0]).toMatchObject({
      departed: true,
      totalSeats: null,
      assignedSeats: [],
      takenSeats: [],
    });
  });

  it('shows a pending change without its payment intent', async () => {
    const requestedAt = new Date('2026-12-11T18:00:00.000Z');
    const { service } = setup(
      storedBooking({
        pendingChange: {
          newFlightId: NEW_FLIGHT_ID,
          segmentIndex: 0,
          amountDifference: '84.00',
          currency: 'USD',
          stripePaymentIntentId: 'pi_secret_123',
          requestedAt,
          holdExpiresAt: null,
        },
      }),
    );

    const result = await service.forOwner(OWNER, BOOKING_ID.toHexString());

    expect(result.pendingChange).toEqual({
      segmentIndex: 0,
      newFlightId: NEW_FLIGHT_ID.toHexString(),
      newFlightNumber: 'MS779',
      amountDifference: '84.00',
      currency: 'USD',
      // An older change without holdExpiresAt ends HOLD_MINUTES after the request.
      holdExpiresAt: '2026-12-11T18:10:00.000Z',
    });
    expect(JSON.stringify(result)).not.toContain('pi_secret_123');
  });
});

describe('compareSeats', () => {
  it('orders by row number, then letter', () => {
    expect(['10A', '2C', '2A', '1F'].sort(compareSeats)).toEqual([
      '1F',
      '2A',
      '2C',
      '10A',
    ]);
  });
});
