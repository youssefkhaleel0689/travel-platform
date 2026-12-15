import { setTimeout as sleep } from 'node:timers/promises';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import Stripe from 'stripe';
import { BookingStatus, BookingType } from '../common/bookings/booking-status';
import { BookingsGateway } from '../common/bookings/bookings.gateway';
import { HoldReleaseReason } from '../common/bookings/bookings.port';
import { addDays, parseDateOnly, toDateKey } from '../common/dates';
import { newBookingReference } from '../flights/flight-bookings/flight-bookings-port.adapter';
import { FlightBookingPolicyReader } from '../flights/flight-bookings/flight-booking-policy.reader';
import { FlightBookingsService } from '../flights/flight-bookings/flight-bookings.service';
import { MyFlightBookingsService } from '../flights/my-bookings/my-flight-bookings.service';
import {
  FlightBooking,
  PassengerType,
  TripType,
} from '../flights/schemas/flight-booking.schema';
import { CabinCategory, Flight } from '../flights/schemas/flight.schema';
import { HotelBookingsService } from '../hotel-bookings/hotel-bookings.service';
import {
  GuestType,
  HotelBooking,
} from '../hotel-bookings/schemas/hotel-booking.schema';
import { HotelPoliciesService } from '../hotel-policies/hotel-policies.service';
import { Notification } from '../notifications/schemas/notification.schema';
import { PaymentExpiryService } from '../payments/payment-expiry.service';
import { PaymentStatus } from '../payments/payment-status.enum';
import { PaymentsService } from '../payments/payments.service';
import { PolicyAcceptancesService } from '../payments/policy-acceptances.service';
import { Payment } from '../payments/schemas/payment.schema';
import { Refund } from '../payments/schemas/refund.schema';
import { ReviewsService } from '../reviews/reviews.service';
import { HotelReview } from '../reviews/schemas/hotel-review.schema';
import { Room } from '../rooms/schemas/room.schema';
import type { EvalContext } from './eval-context';
import { type FlightIds, idOf, moveF4 } from './seed-flights';
import type { HotelIds } from './seed-hotels';

const MINUTE_MS = 60_000;
const CONFIRM_TIMEOUT_MS = MINUTE_MS;
const POLL_MS = 1_500;
/** A hold with less left than this is replaced instead of paid. */
const MIN_HOLD_LEFT_MS = 2 * MINUTE_MS;

type Stored<T> = T & { _id: Types.ObjectId };
type Outcome =
  BookingStatus.CONFIRMED | BookingStatus.CANCELLED | BookingStatus.EXPIRED;

interface FoundBooking {
  id: string;
  status: BookingStatus;
  holdExpiresAt?: Date | null;
}

const toFound = (
  booking: Pick<FlightBooking, '_id' | 'status'> & {
    holdExpiresAt?: Date | null;
  },
): FoundBooking => ({
  id: String(booking._id),
  status: booking.status,
  holdExpiresAt: booking.holdExpiresAt,
});

interface BookingPlan {
  seedId: string;
  type: BookingType;
  user: string;
  what: string;
  outcome: Outcome;
  /** The newest booking with this plan's user and flight, or room and dates. */
  find: () => Promise<FoundBooking | null>;
  hold: () => Promise<string>;
  cancel: (bookingId: string) => Promise<unknown>;
}

function adult(ctx: EvalContext, seedId: string) {
  return {
    fullName: `Guest ${seedId}`,
    dateOfBirth: '1995-04-12',
    passengerType: PassengerType.ADULT,
    documentNumber: `EG${ctx.actor(seedId).userId.slice(-7).toUpperCase()}`,
  };
}

const notExpired = { $ne: BookingStatus.EXPIRED };

/** Holds one Economy seat through the normal path. */
export async function holdFlight(
  ctx: EvalContext,
  user: string,
  flightId: string,
): Promise<string> {
  const booking = await ctx.get(FlightBookingsService).hold(
    {
      tripType: TripType.ONE_WAY,
      outbound: { flightId, cabin: CabinCategory.ECONOMY },
      passengers: [adult(ctx, user)],
    },
    ctx.actor(user),
  );
  return booking.id;
}

function flightPlan(
  ctx: EvalContext,
  ids: FlightIds,
  [seedId, user, flight, outcome, what]: [
    string,
    string,
    string,
    Outcome,
    string,
  ],
): BookingPlan {
  const flightId = idOf(ids.flights, flight);
  return {
    seedId,
    type: BookingType.FLIGHT,
    user,
    what: `${user} on ${flight}: ${what}`,
    outcome,
    find: async () => {
      const booking = await ctx
        .model(FlightBooking)
        .findOne({
          userId: new Types.ObjectId(ctx.actor(user).userId),
          'segments.flightId': new Types.ObjectId(flightId),
          ...(outcome === BookingStatus.EXPIRED ? {} : { status: notExpired }),
        })
        .sort({ createdAt: -1 })
        .lean<FlightBooking>()
        .exec();
      return booking && toFound(booking);
    },
    hold: () => holdFlight(ctx, user, flightId),
    cancel: (id) =>
      ctx
        .get(MyFlightBookingsService)
        .cancel(id, { reason: 'Change of plans' }, ctx.actor(user)),
  };
}

function hotelPlan(
  ctx: EvalContext,
  ids: HotelIds,
  [seedId, user, room, from, to, outcome, what]: [
    string,
    string,
    string,
    number,
    number,
    Outcome,
    string,
  ],
): BookingPlan {
  const roomId = idOf(ids.rooms, room);
  const checkInDate = ctx.day(from);
  const checkOutDate = ctx.day(to);
  return {
    seedId,
    type: BookingType.HOTEL,
    user,
    what: `${user} in ${room}, ${checkInDate} to ${checkOutDate}: ${what}`,
    outcome,
    find: async () => {
      const booking = await ctx
        .model(HotelBooking)
        .findOne({
          userId: new Types.ObjectId(ctx.actor(user).userId),
          'roomsSnapshot.roomId': new Types.ObjectId(roomId),
          checkInDate: parseDateOnly(checkInDate),
          ...(outcome === BookingStatus.EXPIRED ? {} : { status: notExpired }),
        })
        .sort({ createdAt: -1 })
        .lean<Stored<HotelBooking>>()
        .exec();
      return booking && toFound(booking);
    },
    hold: async () => {
      const booking = await ctx
        .get(HotelBookingsService)
        .createHold(ctx.actor(user), {
          hotelId: idOf(ids.hotels, 'H1'),
          checkInDate,
          checkOutDate,
          rooms: [
            {
              roomId,
              assignedGuests: [
                { type: GuestType.ADULT, fullName: `Guest ${user}` },
              ],
            },
          ],
        });
      return String(booking._id);
    },
    cancel: (id) =>
      ctx.get(HotelBookingsService).cancel(ctx.actor(user), id, {
        confirm: true,
        reason: 'Change of plans',
      }),
  };
}

/** Stripe with the backend's own test key. Refuses a live key. */
function testStripe(ctx: EvalContext): Stripe {
  const key = ctx.get(ConfigService).get<string>('STRIPE_SECRET_KEY') ?? '';
  if (!/^(?:sk|rk)_test_/.test(key)) {
    throw new Error('STRIPE_SECRET_KEY must be a Stripe test key');
  }
  return new Stripe(key);
}

async function waitForStatus(
  ctx: EvalContext,
  plan: BookingPlan,
  bookingId: string,
  wanted: BookingStatus,
  hint: string,
): Promise<void> {
  const deadline = Date.now() + CONFIRM_TIMEOUT_MS;
  for (;;) {
    const { status } = await ctx
      .get(BookingsGateway)
      .getPayableOrThrow(plan.type, bookingId);
    if (status === wanted) return;
    if (Date.now() > deadline) {
      throw new Error(
        `${plan.seedId} is still ${status} after a minute, not ${wanted}. ${hint}`,
      );
    }
    await sleep(POLL_MS);
  }
}

/** Accepts the policies and opens the PaymentIntent, as the checkout page does. */
async function openPayment(
  ctx: EvalContext,
  plan: BookingPlan,
  bookingId: string,
): Promise<string> {
  const { userId } = ctx.actor(plan.user);
  const acceptances = ctx.get(PolicyAcceptancesService);
  const { policyVersion } = await acceptances.getPolicies(
    userId,
    plan.type,
    bookingId,
  );
  await acceptances.accept(userId, plan.type, bookingId, policyVersion);
  const payment = await ctx
    .get(PaymentsService)
    .createForBooking(userId, plan.type, bookingId);
  return payment.stripePaymentIntentId;
}

async function payAndConfirm(
  ctx: EvalContext,
  stripe: Stripe,
  plan: BookingPlan,
  bookingId: string,
): Promise<void> {
  // Paid by a run that stopped before its webhook arrived: only wait.
  const paid = await ctx
    .get(PaymentsService)
    .findSucceededForBooking(plan.type, bookingId);
  if (!paid) {
    const intentId = await openPayment(ctx, plan, bookingId);
    await stripe.paymentIntents.confirm(intentId, {
      payment_method: 'pm_card_visa',
      // Required because the intent also allows redirect payment methods; a card
      // payment never uses it.
      return_url: 'http://localhost:3001',
    });
  }
  // Nothing here confirms the booking: only the verified webhook does.
  await waitForStatus(
    ctx,
    plan,
    bookingId,
    BookingStatus.CONFIRMED,
    'The payment is done, so its webhook did not arrive. Check that "stripe ' +
      'listen" is running and that STRIPE_WEBHOOK_SECRET is the one it prints.',
  );
}

/** Makes an unpaid hold older than 10 minutes and runs the normal expiry. */
async function expireHold(
  ctx: EvalContext,
  plan: BookingPlan,
  bookingId: string,
): Promise<void> {
  await openPayment(ctx, plan, bookingId);
  const now = Date.now();
  const update = {
    $set: {
      createdAt: new Date(now - 20 * MINUTE_MS),
      holdExpiresAt: new Date(now - 10 * MINUTE_MS),
    },
  };
  const filter = { _id: new Types.ObjectId(bookingId) };
  // The driver's own update: Mongoose never changes createdAt.
  if (plan.type === BookingType.FLIGHT) {
    await ctx.model(FlightBooking).collection.updateOne(filter, update);
  } else {
    await ctx.model(HotelBooking).collection.updateOne(filter, update);
  }
  await ctx.get(PaymentExpiryService).sweep();
  await waitForStatus(
    ctx,
    plan,
    bookingId,
    BookingStatus.EXPIRED,
    'The expiry job did not release the hold.',
  );
}

async function ensureBooking(
  ctx: EvalContext,
  stripe: Stripe,
  plan: BookingPlan,
): Promise<string> {
  let found = await plan.find();
  if (
    found?.status === BookingStatus.PENDING_PAYMENT &&
    plan.outcome !== BookingStatus.EXPIRED &&
    (found.holdExpiresAt?.getTime() ?? 0) < Date.now() + MIN_HOLD_LEFT_MS
  ) {
    await ctx
      .get(BookingsGateway)
      .releaseHold(plan.type, found.id, HoldReleaseReason.HOLD_EXPIRED);
    found = null;
  }
  const bookingId = found?.id ?? (await plan.hold());
  let status = found?.status ?? BookingStatus.PENDING_PAYMENT;

  if (status === BookingStatus.PENDING_PAYMENT) {
    if (plan.outcome === BookingStatus.EXPIRED) {
      await expireHold(ctx, plan, bookingId);
    } else {
      await payAndConfirm(ctx, stripe, plan, bookingId);
      status = BookingStatus.CONFIRMED;
    }
  }
  if (
    plan.outcome === BookingStatus.CANCELLED &&
    status === BookingStatus.CONFIRMED
  ) {
    await plan.cancel(bookingId);
  }
  return bookingId;
}

async function describeBooking(
  ctx: EvalContext,
  plan: BookingPlan,
  bookingId: string,
): Promise<void> {
  const booking = await ctx
    .get(BookingsGateway)
    .getPayableOrThrow(plan.type, bookingId);
  const id = new Types.ObjectId(bookingId);
  const payment = await ctx
    .model(Payment)
    .findOne({ bookingType: plan.type, bookingId: id })
    .sort({ attempt: -1 })
    .lean<Payment>()
    .exec();
  const refund = await ctx
    .model(Refund)
    .findOne({ bookingType: plan.type, bookingId: id })
    .lean<Refund>()
    .exec();
  const parts = [
    `${booking.bookingReference ?? 'no reference (never confirmed)'}`,
    `${booking.totalAmount} ${booking.currency}`,
    booking.status,
    `id ${bookingId}`,
  ];
  if (payment) {
    parts.push(`${payment.stripePaymentIntentId} (${payment.status})`);
  }
  if (refund) {
    parts.push(
      `refund ${refund.stripeRefundId ?? 'without a Stripe id'} of ` +
        `${refund.amount.toString()} (${refund.status})`,
    );
  }
  ctx.out.add(plan.seedId, plan.what, parts.join(', '));
}

/** Every booking that goes through Stripe, then the F4 move for NOT1. */
export async function seedPaidBookings(
  ctx: EvalContext,
  flights: FlightIds,
  hotels: HotelIds,
): Promise<void> {
  const stripe = testStripe(ctx);
  const { CONFIRMED, CANCELLED, EXPIRED } = BookingStatus;
  const plans: BookingPlan[] = [
    flightPlan(ctx, flights, [
      'FB1',
      'U1',
      'F4',
      CONFIRMED,
      'protected, never cancel',
    ]),
    flightPlan(ctx, flights, ['FB2', 'U1', 'F7', CANCELLED, 'cancelled']),
    flightPlan(ctx, flights, ['FB3', 'U2', 'F4', CONFIRMED, 'fallback']),
    flightPlan(ctx, flights, ['FB4', 'U6', 'F9', CONFIRMED, 'on AL4']),
    flightPlan(ctx, flights, [
      'FB5',
      'U2',
      'F5',
      CONFIRMED,
      'flight to cancel',
    ]),
    flightPlan(ctx, flights, ['FB7', 'U2', 'F3', EXPIRED, 'expired hold']),
    hotelPlan(ctx, hotels, [
      'HB2',
      'U1',
      'R1',
      20,
      22,
      CONFIRMED,
      'protected, never cancel',
    ]),
    hotelPlan(ctx, hotels, [
      'HB3',
      'U2',
      'R3',
      15,
      16,
      EXPIRED,
      'expired hold',
    ]),
    hotelPlan(ctx, hotels, ['HB4', 'U2', 'R8', 5, 6, CONFIRMED, 'fallback']),
    hotelPlan(ctx, hotels, ['HB5', 'U2', 'R4', 6, 7, CONFIRMED, 'conflict']),
    hotelPlan(ctx, hotels, ['HB6', 'U1', 'R2', 14, 16, CANCELLED, 'cancelled']),
  ];
  for (const plan of plans) {
    const bookingId = await ensureBooking(ctx, stripe, plan);
    await describeBooking(ctx, plan, bookingId);
    ctx.out.step(`${plan.seedId} ready`);
  }
  await moveF4(ctx, idOf(flights.flights, 'F4'));
  await describeNotifications(ctx);
}

async function describeNotifications(ctx: EvalContext): Promise<void> {
  const unread = await ctx
    .model(Notification)
    .distinct('type', {
      userId: new Types.ObjectId(ctx.actor('U1').userId),
      readAt: null,
    })
    .exec();
  ctx.out.add('NOT1', 'U1 unread notification types', unread.join(', '));
}

/**
 * FB6: a flight that is over cannot be booked, so this row is written directly.
 * It has no payment record: a made-up Stripe id would break STR.
 */
export async function seedPastFlightBooking(
  ctx: EvalContext,
  flights: FlightIds,
): Promise<void> {
  const flightId = new Types.ObjectId(idOf(flights.flights, 'F6'));
  const userId = new Types.ObjectId(ctx.actor('U1').userId);
  const bookings = ctx.model(FlightBooking);
  let booking = await bookings
    .findOne({ userId, 'segments.flightId': flightId })
    .lean<FlightBooking>()
    .exec();

  if (!booking) {
    const flight = await ctx
      .model(Flight)
      .findById(flightId)
      .lean<Flight>()
      .exec();
    if (!flight) throw new Error('F6 has not been seeded yet');
    const [cabin] = flight.cabinInventory;
    const bookedAt = addDays(flight.departureAtUtc, -14);
    const created = await bookings.create({
      userId,
      bookingReference: newBookingReference(),
      tripType: TripType.ONE_WAY,
      status: BookingStatus.COMPLETED,
      holdExpiresAt: new Date(bookedAt.getTime() + 10 * MINUTE_MS),
      confirmedAt: bookedAt,
      completedAt: flight.arrivalAtUtc,
      segments: [
        {
          flightId,
          airlineId: flight.airlineId,
          flightNumber: flight.flightNumber,
          departureAirportId: flight.departureAirportId,
          arrivalAirportId: flight.arrivalAirportId,
          departureAtUtc: flight.departureAtUtc,
          arrivalAtUtc: flight.arrivalAtUtc,
          cabinCategory: cabin.category,
          seatsRequired: 1,
          cabinPrice: cabin.price,
          freeBaggageCount: cabin.freeBaggageCount,
          maxBagWeightKg: cabin.maxBagWeightKg,
        },
      ],
      passengers: [
        { ...adult(ctx, 'U1'), fareAmount: cabin.price, seatRequired: true },
      ],
      priceSnapshot: {
        subtotal: cabin.price,
        baggageTotal: Types.Decimal128.fromString('0'),
        total: cabin.price,
        currency: 'USD',
      },
      policySnapshot: await ctx
        .get(FlightBookingPolicyReader)
        .snapshotFor(flight.airlineId),
      createdAt: bookedAt,
    });
    booking = created.toObject<FlightBooking>();
  }
  ctx.out.add(
    'FB6',
    'U1 on F6: past, written directly, no payment',
    `${booking.bookingReference}, ${booking.status}, id ${String(booking._id)}`,
  );
}

const REVIEWS: readonly { user: string; rating: number; comment: string }[] = [
  { user: 'U5', rating: 5, comment: 'The river view alone is worth it.' },
  { user: 'U2', rating: 4, comment: 'Calm rooms and a good breakfast.' },
  { user: 'U6', rating: 4, comment: 'Friendly staff, easy check-in.' },
  { user: 'U7', rating: 5, comment: 'We will come back next winter.' },
  { user: 'V1', rating: 3, comment: 'Nice room, but the lift was slow.' },
  { user: 'V2', rating: 5, comment: 'Spotless and very quiet at night.' },
  { user: 'V3', rating: 4, comment: 'Close to everything we wanted to see.' },
  { user: 'V4', rating: 2, comment: 'The pool was closed for two days.' },
  { user: 'V5', rating: 4, comment: 'The airport shuttle was on time.' },
  { user: 'V6', rating: 5, comment: 'Best breakfast of our trip.' },
  { user: 'V7', rating: 3, comment: 'Good value, small bathroom.' },
];

/** A stay that is over, in R7. Written directly: past dates cannot be booked. */
async function ensureCompletedStay(
  ctx: EvalContext,
  hotels: HotelIds,
  user: string,
  checkInDate: Date,
): Promise<Stored<HotelBooking>> {
  const bookings = ctx.model(HotelBooking);
  const userId = new Types.ObjectId(ctx.actor(user).userId);
  const roomId = new Types.ObjectId(idOf(hotels.rooms, 'R7'));
  const existing = await bookings
    .findOne({
      userId,
      'roomsSnapshot.roomId': roomId,
      status: BookingStatus.COMPLETED,
    })
    .lean<Stored<HotelBooking>>()
    .exec();
  if (existing) return existing;

  const room = await ctx.model(Room).findById(roomId).lean<Room>().exec();
  if (!room) throw new Error('R7 has not been seeded yet');
  const nights = 2;
  const total = Types.Decimal128.fromString(
    String(Number(room.pricePerNight.toString()) * nights),
  );
  const checkOutDate = addDays(checkInDate, nights);
  const bookedAt = addDays(checkInDate, -10);
  const created = await bookings.create({
    userId,
    hotelId: room.hotelId,
    // Same shape as the reference the hotel module gives on confirmation.
    bookingReference: `HTL-${roomId.toString().slice(-4)}${userId
      .toString()
      .slice(-6)}`.toUpperCase(),
    checkInDate,
    checkOutDate,
    roomsSnapshot: [
      {
        roomId,
        roomNumberSnapshot: room.roomNumber,
        roomNameSnapshot: room.name,
        roomTypeSnapshot: room.type,
        bedsSnapshot: room.beds,
        maxOccupancySnapshot: room.maxOccupancy,
        pricePerNightSnapshot: room.pricePerNight,
        assignedGuests: [{ type: GuestType.ADULT, fullName: `Guest ${user}` }],
        nights,
        lineTotal: total,
      },
    ],
    adultCount: 1,
    childCount: 0,
    totalPrice: total,
    currency: 'USD',
    status: BookingStatus.COMPLETED,
    policySnapshot: await ctx
      .get(HotelPoliciesService)
      .getSnapshot(room.hotelId),
    confirmedAt: bookedAt,
    completedAt: checkOutDate,
    createdAt: bookedAt,
  });
  return created.toObject<Stored<HotelBooking>>();
}

/** HB1, and RV1: 11 completed stays with one review each. */
export async function seedPastStays(
  ctx: EvalContext,
  hotels: HotelIds,
): Promise<{ reviewIds: Map<string, string> }> {
  const hb1 = await ensureCompletedStay(ctx, hotels, 'U1', ctx.daysAgo(6));
  ctx.out.add(
    'HB1',
    'U1 in R7: completed, no review yet, no payment',
    `${hb1.bookingReference}, ${toDateKey(hb1.checkInDate)} to ` +
      `${toDateKey(hb1.checkOutDate)}, id ${String(hb1._id)}`,
  );

  const reviews = ctx.model(HotelReview);
  const reviewIds = new Map<string, string>();
  for (const [index, { user, rating, comment }] of REVIEWS.entries()) {
    // Two nights every four days, all before HB1, so no two stays overlap.
    const stay = await ensureCompletedStay(
      ctx,
      hotels,
      user,
      ctx.daysAgo(10 + index * 4),
    );
    const find = () =>
      reviews
        .findOne({ bookingId: stay._id })
        .lean<Stored<HotelReview>>()
        .exec();
    let review = await find();
    if (!review) {
      await ctx
        .get(ReviewsService)
        .create(ctx.actor(user), String(stay._id), { rating, comment });
      review = await find();
      if (!review) throw new Error(`The review of ${user} was not created`);
      const writtenAt = addDays(stay.checkOutDate, 1);
      await reviews.collection.updateOne(
        { _id: review._id },
        { $set: { createdAt: writtenAt, updatedAt: writtenAt } },
      );
    }
    reviewIds.set(user, String(review._id));
  }
  ctx.out.add(
    'RV1',
    'Reviews of H1',
    `${reviewIds.size} reviews; U5's is id ${reviewIds.get('U5')}`,
  );
  return { reviewIds };
}

/**
 * HOLD-F5: a fresh 10-minute hold by V1. A live hold of an earlier run is
 * released first, so running this twice still holds one seat.
 */
export async function recreateF5Hold(
  ctx: EvalContext,
  flightId: string,
): Promise<FlightBooking> {
  const bookings = ctx.model(FlightBooking);
  const old = await bookings
    .find({
      userId: new Types.ObjectId(ctx.actor('V1').userId),
      'segments.flightId': new Types.ObjectId(flightId),
      status: BookingStatus.PENDING_PAYMENT,
    })
    .lean<FlightBooking[]>()
    .exec();
  for (const booking of old) {
    await ctx
      .get(BookingsGateway)
      .releaseHold(
        BookingType.FLIGHT,
        String(booking._id),
        HoldReleaseReason.HOLD_EXPIRED,
      );
  }
  const bookingId = await holdFlight(ctx, 'V1', flightId);
  const booking = await bookings
    .findById(bookingId)
    .lean<FlightBooking>()
    .exec();
  if (!booking) throw new Error('The F5 hold was not created');
  return booking;
}

/** STR: what to look for in the Stripe dashboard. */
export async function describeStripe(ctx: EvalContext): Promise<void> {
  const succeeded = await ctx
    .model(Payment)
    .countDocuments({ status: PaymentStatus.SUCCEEDED })
    .exec();
  const refunds = await ctx.model(Refund).countDocuments().exec();
  ctx.out.add(
    'STR',
    'Real Stripe test payments',
    `${succeeded} succeeded payments, ${refunds} refunds (ids on the rows above)`,
  );
}
