import { Types } from 'mongoose';
import { toDateKey } from '../common/dates';
import { referenceDataset } from '../common/reference-data/seed/reference-data.dataset';
import {
  toAirportLocalDateKey,
  toAirportLocalIso,
  toUtcFromAirportLocal,
} from '../common/time/airport-time';
import { AirlineLogoService } from '../flights/airlines/airline-logo.service';
import { AirlinesService } from '../flights/airlines/airlines.service';
import { CabinsService } from '../flights/cabins/cabins.service';
import {
  FlightSortBy,
  SortOrder,
} from '../flights/flight-search/flight-search.constants';
import { FlightSearchService } from '../flights/flight-search/flight-search.service';
import { FlightsService } from '../flights/flights/flights.service';
import { AirlinePoliciesService } from '../flights/policies/airline-policies.service';
import { Airline } from '../flights/schemas/airline.schema';
import {
  CabinCategory,
  Flight,
  FlightStatus,
} from '../flights/schemas/flight.schema';
import { type EvalContext, upload } from './eval-context';
import {
  EMPTY_ROUTE,
  F4_MOVED_TIME,
  F6,
  FLIGHTS,
  type FlightSpec,
  flightSpec,
} from './eval-data';
import { drawPng } from './eval-images';
import { seedModerator } from './seed-accounts';

const AIRLINES = [
  {
    seedId: 'AL1',
    name: 'Safarny Air',
    iataCode: 'SF',
    moderator: { seedId: 'M1', name: 'Mahmoud Reda' },
  },
  {
    seedId: 'AL2',
    name: 'Nile Delta Airways',
    iataCode: 'ND',
    moderator: { seedId: 'M2', name: 'Heba Younes' },
  },
  {
    seedId: 'AL4',
    name: 'Oasis Regional',
    iataCode: 'OR',
    moderator: { seedId: 'M5', name: 'Sherif Lotfy' },
  },
] as const;

const MODERATOR_OF = { AL1: 'M1', AL2: 'M2', AL4: 'M5' } as const;
const BAGGAGE = { freeBaggageCount: 1, maxBagWeightKg: 23 };

export interface FlightIds {
  airlines: Map<string, string>;
  flights: Map<string, string>;
}

/** The id behind a Seed ID. */
export function idOf(ids: ReadonlyMap<string, string>, seedId: string): string {
  const id = ids.get(seedId);
  if (id === undefined) throw new Error(`${seedId} has not been seeded yet`);
  return id;
}

function timeZoneOf(airport: string): string {
  const row = referenceDataset.airports.find((a) => a.iata_code === airport);
  if (!row) throw new Error(`${airport} is not in the official dataset`);
  return row.time_zone;
}

/** Departure and arrival: the local times a moderator types, and UTC. */
function scheduleOf(
  flight: Pick<FlightSpec, 'from' | 'to' | 'durationMinutes'>,
  date: string,
  time: string,
) {
  const departureLocalInput = `${date}T${time}`;
  const departureAtUtc = toUtcFromAirportLocal(
    departureLocalInput,
    timeZoneOf(flight.from),
  );
  const arrivalAtUtc = new Date(
    departureAtUtc.getTime() + flight.durationMinutes * 60_000,
  );
  return {
    departureLocalInput,
    arrivalLocalInput: toAirportLocalIso(
      arrivalAtUtc,
      timeZoneOf(flight.to),
    ).slice(0, 16),
    departureAtUtc,
    arrivalAtUtc,
  };
}

/**
 * D is part of every date, so a second run with another D would add a second
 * set of flights and stays next to the first.
 */
export async function assertSameEvaluationDate(
  ctx: EvalContext,
): Promise<void> {
  const airline = await ctx
    .model(Airline)
    .findOne({ iataCode: 'ND' })
    .lean<Airline & { _id: Types.ObjectId }>()
    .exec();
  if (!airline) return;
  const spec = flightSpec('F8');
  const other = await ctx
    .model(Flight)
    .findOne({
      airlineId: airline._id,
      flightNumber: spec.flightNumber,
      departureDateKey: { $ne: ctx.day(spec.day) },
    })
    .lean<Flight>()
    .exec();
  if (other) {
    throw new Error(
      `The database is already seeded for another evaluation date (F8 departs ` +
        `${other.departureDateKey}). To move it, run ` +
        `npm run seed:eval:reset -- ${ctx.d}`,
    );
  }
}

async function ensureAirline(
  ctx: EvalContext,
  spec: (typeof AIRLINES)[number],
  password: string,
): Promise<string> {
  const admin = ctx.actor('A1');
  const airlines = ctx.model(Airline);
  const find = () =>
    airlines
      .findOne({ iataCode: spec.iataCode })
      .lean<Airline & { _id: Types.ObjectId }>()
      .exec();
  let airline = await find();
  if (!airline) {
    await ctx
      .get(AirlinesService)
      .create({ name: spec.name, iataCode: spec.iataCode }, admin);
    airline = await find();
  }
  if (!airline) throw new Error(`Airline ${spec.seedId} was not created`);
  const airlineId = String(airline._id);

  await seedModerator(
    ctx,
    {
      ...spec.moderator,
      provider: { airlineId },
      what: `Airline moderator of ${spec.seedId}`,
    },
    password,
  );
  const moderator = ctx.actor(spec.moderator.seedId);

  const policies = ctx.get(AirlinePoliciesService);
  const policy = await policies.getForAirline(airline._id);
  if (!policy?.extraBagPrice) {
    await policies.setBaggagePolicy(
      airlineId,
      { extraBagPrice: 200, maxExtraBagsPerPassenger: 2 },
      moderator,
    );
  }
  if (!policy?.cancellationTiers.length) {
    await policies.setCancellationPolicy(
      airlineId,
      {
        cancellationTiers: [
          { daysBeforeDeparture: 7, refundPercentage: 100 },
          { daysBeforeDeparture: 3, refundPercentage: 50 },
          { daysBeforeDeparture: 1, refundPercentage: 20 },
        ],
      },
      moderator,
    );
  }
  if (spec.seedId === 'AL1' && !airline.logo) {
    await ctx
      .get(AirlineLogoService)
      .setLogo(airlineId, admin, upload('logo.png', drawPng(7)));
  }
  ctx.out.add(
    spec.seedId,
    'Airline',
    `${spec.name}, code ${spec.iataCode}, id ${airlineId}`,
  );
  return airlineId;
}

async function ensureFlight(
  ctx: EvalContext,
  spec: FlightSpec,
  airlineId: string,
): Promise<string> {
  const moderator = ctx.actor(MODERATOR_OF[spec.airline]);
  const date = ctx.day(spec.day);
  const key = {
    airlineId: new Types.ObjectId(airlineId),
    flightNumber: spec.flightNumber,
    departureDateKey: date,
  };
  const find = () => ctx.model(Flight).findOne(key).lean<Flight>().exec();

  let flight = await find();
  if (!flight) {
    const { departureLocalInput, arrivalLocalInput } = scheduleOf(
      spec,
      date,
      spec.time,
    );
    await ctx.get(FlightsService).create(
      {
        flightNumber: spec.flightNumber,
        departureAirportId: spec.from,
        arrivalAirportId: spec.to,
        departureLocalInput,
        arrivalLocalInput,
      },
      moderator,
    );
    flight = await find();
  }
  if (!flight) throw new Error(`Flight ${spec.seedId} was not created`);
  const flightId = String(flight._id);

  const has = new Set(flight.cabinInventory.map((cabin) => cabin.category));
  const cabins = ctx.get(CabinsService);
  if (!has.has(CabinCategory.ECONOMY)) {
    await cabins.add(
      flightId,
      {
        category: CabinCategory.ECONOMY,
        totalSeats: spec.economySeats,
        price: spec.economyPrice,
        ...BAGGAGE,
      },
      moderator,
    );
  }
  if (spec.business && !has.has(CabinCategory.BUSINESS)) {
    await cabins.add(
      flightId,
      {
        category: CabinCategory.BUSINESS,
        totalSeats: spec.business.seats,
        price: spec.business.price,
        ...BAGGAGE,
      },
      moderator,
    );
  }
  return flightId;
}

/** F6: written by model, because the normal path refuses a past departure. */
async function ensureDepartedFlight(
  ctx: EvalContext,
  airlineId: string,
): Promise<string> {
  const flights = ctx.model(Flight);
  const key = {
    airlineId: new Types.ObjectId(airlineId),
    flightNumber: F6.flightNumber,
  };
  const existing = await flights.findOne(key).lean<Flight>().exec();
  if (existing) return String(existing._id);

  const date = toDateKey(ctx.daysAgo(F6.daysBeforeAnchor));
  const schedule = scheduleOf(F6, date, F6.time);
  const created = await flights.create({
    ...key,
    ...schedule,
    departureAirportId: F6.from,
    arrivalAirportId: F6.to,
    departureDateKey: toAirportLocalDateKey(
      schedule.departureAtUtc,
      timeZoneOf(F6.from),
    ),
    status: FlightStatus.DEPARTED,
    cabinInventory: [
      {
        category: CabinCategory.ECONOMY,
        totalSeats: F6.economySeats,
        bookedSeats: 1, // FB6
        heldSeats: 0,
        price: Types.Decimal128.fromString(String(F6.economyPrice)),
        ...BAGGAGE,
      },
    ],
  });
  return String(created._id);
}

/** M1, M2, M5 and everything the airlines own, except bookings. */
export async function seedFlights(
  ctx: EvalContext,
  password: string,
): Promise<FlightIds> {
  const ids: FlightIds = { airlines: new Map(), flights: new Map() };
  for (const spec of AIRLINES) {
    ids.airlines.set(spec.seedId, await ensureAirline(ctx, spec, password));
  }
  for (const spec of FLIGHTS) {
    ids.flights.set(
      spec.seedId,
      await ensureFlight(ctx, spec, idOf(ids.airlines, spec.airline)),
    );
  }
  ids.flights.set(
    'F6',
    await ensureDepartedFlight(ctx, idOf(ids.airlines, 'AL1')),
  );
  await assertEmptyRoute(ctx);
  return ids;
}

async function assertEmptyRoute(ctx: EvalContext): Promise<void> {
  const date = ctx.day(EMPTY_ROUTE.day);
  const found = await ctx.get(FlightSearchService).searchLeg({
    departureAirportIds: [EMPTY_ROUTE.from],
    arrivalAirportIds: [EMPTY_ROUTE.to],
    departureDate: date,
    dateField: 'departureDate',
    seats: 1,
    sortBy: FlightSortBy.PRICE,
    sortOrder: SortOrder.ASC,
  });
  if (found.length > 0) {
    throw new Error(
      `EMPTY is not empty: ${EMPTY_ROUTE.from}-${EMPTY_ROUTE.to} on ${date}`,
    );
  }
}

/**
 * NOT1: moves F4 by half an hour once it is booked, so its passengers get the
 * real schedule-change notice. Only from the first time, so once per seeding.
 */
export async function moveF4(
  ctx: EvalContext,
  flightId: string,
): Promise<void> {
  const spec = flightSpec('F4');
  const date = ctx.day(spec.day);
  const flight = await ctx
    .model(Flight)
    .findById(flightId)
    .lean<Flight>()
    .exec();
  if (flight?.departureLocalInput !== `${date}T${spec.time}`) return;
  const { departureLocalInput, arrivalLocalInput } = scheduleOf(
    spec,
    date,
    F4_MOVED_TIME,
  );
  await ctx
    .get(FlightsService)
    .update(
      flightId,
      { departureLocalInput, arrivalLocalInput },
      ctx.actor(MODERATOR_OF[spec.airline]),
    );
}

/** The flight rows, read back so they show what is really stored. */
export async function describeFlights(
  ctx: EvalContext,
  ids: FlightIds,
): Promise<void> {
  for (const [seedId, flightId] of ids.flights) {
    const flight = await ctx
      .model(Flight)
      .findById(flightId)
      .lean<Flight>()
      .exec();
    if (!flight) continue;
    const { departureAirportId: from, arrivalAirportId: to } = flight;
    const base =
      `${flight.flightNumber}, ${from}-${to}, departs ` +
      `${flight.departureLocalInput.replace('T', ' ')} local, ` +
      `${flight.status}, id ${flightId}`;
    ctx.out.add(seedId, 'Flight', base);
    if (seedId !== 'F7') continue;
    const end = (label: string, airport: string, at: Date): string =>
      `${label} ${airport} ${toAirportLocalIso(at, timeZoneOf(airport))} ` +
      `(${timeZoneOf(airport)}) = ${at.toISOString()} UTC`;
    ctx.out.add(
      'F7 times',
      'Tell the TA',
      `${end('departs', from, flight.departureAtUtc)}; ` +
        end('arrives', to, flight.arrivalAtUtc),
    );
  }
  ctx.out.add(
    'EMPTY',
    'Search with no flights (tell the TA)',
    `${EMPTY_ROUTE.from} to ${EMPTY_ROUTE.to} on ${ctx.day(EMPTY_ROUTE.day)}`,
  );
}
