import { Types } from 'mongoose';
import { AvailabilityService } from '../availability/availability.service';
import {
  Availability,
  AvailabilityStatus,
} from '../availability/schemas/availability.schema';
import { parseDateOnly } from '../common/dates';
import { HotelPoliciesService } from '../hotel-policies/hotel-policies.service';
import { HotelPolicy } from '../hotel-policies/schemas/hotel-policy.schema';
import { HotelsService } from '../hotels/hotels.service';
import { Hotel } from '../hotels/schemas/hotel.schema';
import { RoomsService } from '../rooms/rooms.service';
import { Room } from '../rooms/schemas/room.schema';
import { type EvalContext, upload } from './eval-context';
import { HOTELS, type HotelSpec, type RoomSpec } from './eval-data';
import { drawJpeg, drawPng } from './eval-images';
import { seedModerator } from './seed-accounts';

const MODERATOR_NAMES: Record<string, string> = {
  M3: 'Aya Kamal',
  M4: 'Bassem Fathy',
  M6: 'Noha Zaki',
};

export interface HotelIds {
  hotels: Map<string, string>;
  rooms: Map<string, string>;
}

type Stored<T> = T & { _id: Types.ObjectId };

/** Date ranges as days after D; the end is the first night not included. */
function rangesOf(room: RoomSpec): [number, number, AvailabilityStatus][] {
  if (room.seedId !== 'R5') return [[1, 31, AvailabilityStatus.AVAILABLE]];
  return [
    [1, 5, AvailabilityStatus.AVAILABLE],
    [5, 9, AvailabilityStatus.BLOCKED],
    [9, 31, AvailabilityStatus.AVAILABLE],
  ];
}

async function ensureHotel(
  ctx: EvalContext,
  spec: HotelSpec,
  password: string,
): Promise<string> {
  const admin = ctx.actor('A1');
  const hotels = ctx.model(Hotel);
  const find = () =>
    hotels.findOne({ name: spec.name }).lean<Stored<Hotel>>().exec();
  let hotel = await find();
  if (!hotel) {
    await ctx.get(HotelsService).create(
      {
        name: spec.name,
        address: spec.address,
        cityId: spec.cityId,
        countryId: spec.countryId,
        description: spec.description,
        starClass: spec.starClass,
        amenities: spec.amenities,
        location: spec.location,
      },
      { id: admin.userId, role: admin.role },
    );
    hotel = await find();
  }
  if (!hotel) throw new Error(`Hotel ${spec.seedId} was not created`);
  const hotelId = String(hotel._id);

  await seedModerator(
    ctx,
    {
      seedId: spec.moderator,
      name: MODERATOR_NAMES[spec.moderator],
      provider: { hotelId },
      what: `Hotel moderator of ${spec.seedId}`,
    },
    password,
  );
  const moderator = ctx.actor(spec.moderator);

  for (let n = hotel.photos.length; n < spec.photos; n++) {
    const file =
      n % 2 === 0
        ? upload(`photo-${n + 1}.jpg`, drawJpeg(n))
        : upload(`photo-${n + 1}.png`, drawPng(n));
    await ctx
      .get(HotelsService)
      .addPhoto(hotelId, file, { id: moderator.userId, role: moderator.role });
  }
  if (!(await ctx.model(HotelPolicy).exists({ hotelId: hotel._id }))) {
    await ctx.get(HotelPoliciesService).upsert(moderator, hotelId, {
      checkInTime: '14:00',
      checkOutTime: '12:00',
      cancellationTiers: [
        { daysBeforeCheckIn: 7, refundPercentage: 100 },
        { daysBeforeCheckIn: 3, refundPercentage: 50 },
        { daysBeforeCheckIn: 1, refundPercentage: 20 },
      ],
    });
  }
  ctx.out.add(spec.seedId, 'Hotel', `${spec.name}, id ${hotelId}`);
  return hotelId;
}

async function ensureRoom(
  ctx: EvalContext,
  hotel: HotelSpec,
  hotelId: string,
  spec: RoomSpec,
): Promise<string> {
  const moderator = ctx.actor(hotel.moderator);
  const key = {
    hotelId: new Types.ObjectId(hotelId),
    roomNumber: spec.roomNumber,
  };
  const find = () => ctx.model(Room).findOne(key).lean<Stored<Room>>().exec();
  let room = await find();
  if (!room) {
    await ctx.get(RoomsService).create(moderator, hotelId, {
      roomNumber: spec.roomNumber,
      name: spec.name,
      type: spec.name.includes('Suite') ? 'SUITE' : 'DOUBLE',
      beds: 1,
      maxOccupancy: 2,
      pricePerNight: String(spec.price),
    });
    room = await find();
  }
  if (!room) throw new Error(`Room ${spec.seedId} was not created`);
  const roomId = String(room._id);

  for (const [from, to, status] of rangesOf(spec)) {
    const startDate = ctx.day(from);
    const exists = await ctx
      .model(Availability)
      .exists({ roomId: room._id, startDate: parseDateOnly(startDate) });
    if (exists) continue;
    await ctx.get(AvailabilityService).create(moderator, hotelId, roomId, {
      startDate,
      endDate: ctx.day(to),
      status,
    });
  }
  ctx.out.add(
    spec.seedId,
    `Room in ${hotel.seedId}`,
    `number ${spec.roomNumber}, ${spec.price} USD a night, id ${roomId}`,
  );
  return roomId;
}

/** M3, M4, M6, the hotels and their rooms, except reservations. */
export async function seedHotels(
  ctx: EvalContext,
  password: string,
): Promise<HotelIds> {
  const ids: HotelIds = { hotels: new Map(), rooms: new Map() };
  for (const hotel of HOTELS) {
    const hotelId = await ensureHotel(ctx, hotel, password);
    ids.hotels.set(hotel.seedId, hotelId);
    for (const room of hotel.rooms) {
      ids.rooms.set(room.seedId, await ensureRoom(ctx, hotel, hotelId, room));
    }
  }
  return ids;
}
