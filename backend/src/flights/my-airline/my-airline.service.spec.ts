import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import { Role } from '../../common/auth/auth.enums';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import type { AirlinesService } from '../airlines/airlines.service';
import type { AirlinePoliciesService } from '../policies/airline-policies.service';
import { AirlineModeratorAssignment } from '../schemas/airline-moderator-assignment.schema';
import { CabinCategory, Flight, FlightStatus } from '../schemas/flight.schema';
import { MyAirlineService } from './my-airline.service';

const AIRLINE_ID = new Types.ObjectId();
const FLIGHT_ID = new Types.ObjectId();
const MODERATOR_ID = new Types.ObjectId().toString();

const moderator: AuthenticatedUser = {
  userId: MODERATOR_ID,
  role: Role.AIRLINE_MODERATOR,
  sessionId: new Types.ObjectId().toString(),
};

const FLIGHT = {
  _id: FLIGHT_ID,
  airlineId: AIRLINE_ID,
  flightNumber: 'MS777',
  departureAirportId: 'CAI',
  arrivalAirportId: 'DXB',
  departureLocalInput: '2026-12-20T08:30',
  arrivalLocalInput: '2026-12-20T14:30',
  departureAtUtc: new Date('2026-12-20T06:30:00.000Z'),
  arrivalAtUtc: new Date('2026-12-20T10:30:00.000Z'),
  departureDateKey: '2026-12-20',
  status: FlightStatus.SCHEDULED,
  cabinInventory: [
    {
      category: CabinCategory.ECONOMY,
      totalSeats: 150,
      bookedSeats: 40,
      heldSeats: 2,
      price: Types.Decimal128.fromString('199.99'),
      freeBaggageCount: 1,
      maxBagWeightKg: 23,
    },
  ],
  createdAt: new Date('2026-11-01T10:00:00.000Z'),
  updatedAt: new Date('2026-11-01T10:00:00.000Z'),
};

type Recorded = {
  find?: unknown;
  findOne?: unknown;
  sort?: unknown;
  skip?: number;
};

// Chainable stand-in for a Mongoose query.
function query<T>(value: T, recorded: Recorded) {
  const chain = {
    sort(sort: unknown) {
      recorded.sort = sort;
      return chain;
    },
    skip(skip: number) {
      recorded.skip = skip;
      return chain;
    },
    limit() {
      return chain;
    },
    lean() {
      return chain;
    },
    exec: () => Promise.resolve(value),
  };
  return chain;
}

function setup(options: { assigned?: boolean; flight?: unknown } = {}) {
  const recorded: Recorded = {};
  const assignmentModel = {
    findOne: () =>
      query(
        options.assigned === false
          ? null
          : {
              moderatorId: new Types.ObjectId(MODERATOR_ID),
              airlineId: AIRLINE_ID,
            },
        recorded,
      ),
  } as unknown as Model<AirlineModeratorAssignment>;
  const flightModel = {
    find(filter: unknown) {
      recorded.find = filter;
      return query([FLIGHT], recorded);
    },
    findOne(filter: unknown) {
      recorded.findOne = filter;
      return query('flight' in options ? options.flight : FLIGHT, recorded);
    },
    countDocuments: () => ({ exec: () => Promise.resolve(11) }),
  } as unknown as Model<Flight>;
  const findOne = jest.fn().mockResolvedValue({ id: AIRLINE_ID.toString() });
  const getForAirline = jest.fn().mockResolvedValue(null);
  const service = new MyAirlineService(
    flightModel,
    assignmentModel,
    { findOne } as unknown as AirlinesService,
    { getForAirline } as unknown as AirlinePoliciesService,
  );
  return { service, recorded, findOne, getForAirline };
}

describe('MyAirlineService (FLT-01, FLT-03, FLT-08, FLT-09 dashboard reads)', () => {
  it('reads the airline from the assignment, not from the client', async () => {
    const { service, findOne } = setup();
    await service.airline(moderator);
    expect(findOne).toHaveBeenCalledWith(AIRLINE_ID.toString(), moderator);
  });

  it('answers 403 NO_AIRLINE_ASSIGNED for a moderator without an airline', async () => {
    const { service } = setup({ assigned: false });
    await expect(service.airline(moderator)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      service.flights(moderator, { page: 1 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.policy(moderator)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('lists only the airline flights, soonest first, 10 per page, with the status filter', async () => {
    const { service, recorded } = setup();
    const page = await service.flights(moderator, {
      page: 2,
      status: FlightStatus.SCHEDULED,
    });
    expect(recorded.find).toEqual({
      airlineId: AIRLINE_ID,
      status: FlightStatus.SCHEDULED,
    });
    expect(recorded.sort).toEqual({ departureAtUtc: 1, _id: 1 });
    expect(recorded.skip).toBe(10);
    expect(page.meta.totalItems).toBe(11);
    expect(page.items[0]).toMatchObject({
      id: FLIGHT_ID.toString(),
      flightNumber: 'MS777',
      durationMinutes: 240,
      cabinInventory: [
        { category: 'ECONOMY', price: '199.99', bookedSeats: 40 },
      ],
    });
  });

  it('lists every status when no filter is sent', async () => {
    const { service, recorded } = setup();
    await service.flights(moderator, { page: 1 });
    expect(recorded.find).toEqual({ airlineId: AIRLINE_ID });
  });

  it('returns one flight of the airline, scoped by the assignment', async () => {
    const { service, recorded } = setup();
    const flight = await service.flight(moderator, FLIGHT_ID.toString());
    expect(recorded.findOne).toEqual({ _id: FLIGHT_ID, airlineId: AIRLINE_ID });
    expect(flight.departureLocalInput).toBe('2026-12-20T08:30');
  });

  it('answers 404 for a bad id or a flight of another airline', async () => {
    const { service } = setup({ flight: null });
    await expect(service.flight(moderator, 'nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.flight(moderator, new Types.ObjectId().toString()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns an empty policy (version 0) before the first save', async () => {
    const { service, getForAirline } = setup();
    await expect(service.policy(moderator)).resolves.toEqual({
      airlineId: AIRLINE_ID.toString(),
      extraBagPrice: null,
      maxExtraBagsPerPassenger: null,
      cancellationTiers: [],
      version: 0,
      updatedAt: null,
    });
    expect(getForAirline).toHaveBeenCalledWith(AIRLINE_ID);
  });

  it('returns the stored policy with tiers highest first', async () => {
    const { service, getForAirline } = setup();
    getForAirline.mockResolvedValue({
      airlineId: AIRLINE_ID,
      extraBagPrice: Types.Decimal128.fromString('25.00'),
      maxExtraBagsPerPassenger: 2,
      cancellationTiers: [
        { daysBeforeDeparture: 1, refundPercentage: 10 },
        { daysBeforeDeparture: 7, refundPercentage: 100 },
      ],
      version: 3,
      updatedAt: new Date('2026-11-17T10:00:00.000Z'),
    });
    await expect(service.policy(moderator)).resolves.toEqual({
      airlineId: AIRLINE_ID.toString(),
      extraBagPrice: '25.00',
      maxExtraBagsPerPassenger: 2,
      cancellationTiers: [
        { daysBeforeDeparture: 7, refundPercentage: 100 },
        { daysBeforeDeparture: 1, refundPercentage: 10 },
      ],
      version: 3,
      updatedAt: '2026-11-17T10:00:00.000Z',
    });
  });
});
