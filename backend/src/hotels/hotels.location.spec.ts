import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import { LeanDoc } from '../common/pagination/paginate';
import { City } from '../common/reference-data/schemas/city.schema';
import { Country } from '../common/reference-data/schemas/country.schema';
import { MediaService } from '../media/media.service';
import { CreateHotelDto, HotelLocationDto } from './dto/create-hotel.dto';
import {
  HotelsService,
  ROLE_ADMIN,
  ROLE_HOTEL_MODERATOR,
} from './hotels.service';
import { HotelModeratorAssignment } from './schemas/hotel-moderator-assignment.schema';
import { Hotel, HotelGeoPoint, HotelStatus } from './schemas/hotel.schema';

const HOTEL_ID = new Types.ObjectId();
const ADMIN_ID = new Types.ObjectId().toHexString();
const MODERATOR_ID = new Types.ObjectId().toHexString();
const CAIRO: HotelLocationDto = { latitude: 30.0459, longitude: 31.2313 };
const CAIRO_POINT: HotelGeoPoint = {
  type: 'Point',
  coordinates: [31.2313, 30.0459],
};

// A stored hotel as lean() returns it; location only when given.
function storedHotel(location?: HotelGeoPoint): LeanDoc<Hotel> {
  return {
    _id: HOTEL_ID,
    name: 'Cairo Nile View Hotel',
    address: '1 Nile Corniche',
    cityId: 'cairo',
    countryId: 'EG',
    description: '',
    starClass: 4,
    status: HotelStatus.ACTIVE,
    deactivatedAt: null,
    ratingAverage: null,
    ratingCount: 0,
    createdBy: new Types.ObjectId(ADMIN_ID),
    photos: [],
    amenities: [],
    createdAt: new Date('2026-11-08T10:00:00.000Z'),
    updatedAt: new Date('2026-11-08T10:00:00.000Z'),
    __v: 0,
    ...(location ? { location } : {}),
  };
}

// The casts to Model are done only here.
function setup() {
  const hotelModel = {
    create: jest.fn((doc: { location?: HotelGeoPoint }) =>
      Promise.resolve({ toObject: () => storedHotel(doc.location) }),
    ),
    findById: jest.fn(() => ({
      lean: () => Promise.resolve(storedHotel()),
    })),
    exists: jest.fn(() => Promise.resolve({ _id: HOTEL_ID })),
    findByIdAndUpdate: jest.fn(
      (_id: string, update: { $set: { location?: HotelGeoPoint } }) => ({
        lean: () => Promise.resolve(storedHotel(update.$set.location)),
      }),
    ),
  };
  const assignmentModel = {
    exists: jest.fn(() => Promise.resolve({ _id: new Types.ObjectId() })),
  };
  const cityModel = {
    findById: jest.fn(() => ({
      lean: () => Promise.resolve({ _id: 'cairo', countryId: 'EG' }),
    })),
  };
  const countryModel = {
    findById: jest.fn(() => ({ lean: () => Promise.resolve({ _id: 'EG' }) })),
  };
  const service = new HotelsService(
    hotelModel as unknown as Model<Hotel>,
    assignmentModel as unknown as Model<HotelModeratorAssignment>,
    cityModel as unknown as Model<City>,
    countryModel as unknown as Model<Country>,
    {} as unknown as MediaService,
  );
  return { service, hotelModel };
}

async function locationErrors(plain: Record<string, unknown>) {
  return validate(plainToInstance(HotelLocationDto, plain));
}

describe('HotelsService.toResponse location (HTL-02)', () => {
  it('returns { latitude, longitude } from a stored GeoJSON point', () => {
    const { service } = setup();
    expect(service.toResponse(storedHotel(CAIRO_POINT)).location).toEqual(
      CAIRO,
    );
  });

  it('returns null for a hotel without a location', () => {
    const { service } = setup();
    expect(service.toResponse(storedHotel()).location).toBeNull();
  });
});

describe('HotelsService create and update store [longitude, latitude] (HTL-02)', () => {
  it('create() stores the location as a GeoJSON point', async () => {
    const { service, hotelModel } = setup();

    const result = await service.create(
      {
        name: 'Cairo Nile View Hotel',
        address: '1 Nile Corniche',
        cityId: 'cairo',
        countryId: 'EG',
        starClass: 4,
        location: CAIRO,
      },
      { id: ADMIN_ID, role: ROLE_ADMIN },
    );

    expect(hotelModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ location: CAIRO_POINT }),
    );
    expect(result.location).toEqual(CAIRO);
  });

  it('create() without a location stores no location field', async () => {
    const { service, hotelModel } = setup();

    const result = await service.create(
      {
        name: 'Cairo Nile View Hotel',
        address: '1 Nile Corniche',
        cityId: 'cairo',
        countryId: 'EG',
        starClass: 4,
      },
      { id: ADMIN_ID, role: ROLE_ADMIN },
    );

    expect(hotelModel.create).toHaveBeenCalledWith(
      expect.not.objectContaining({ location: expect.anything() }),
    );
    expect(result.location).toBeNull();
  });

  it('update() sets the location as a GeoJSON point', async () => {
    const { service, hotelModel } = setup();

    const result = await service.update(
      HOTEL_ID.toHexString(),
      { location: CAIRO },
      { id: MODERATOR_ID, role: ROLE_HOTEL_MODERATOR },
    );

    expect(hotelModel.findByIdAndUpdate).toHaveBeenCalledWith(
      HOTEL_ID.toHexString(),
      { $set: { location: CAIRO_POINT } },
      expect.anything(),
    );
    expect(result.location).toEqual(CAIRO);
  });
});

describe('HotelLocationDto validation (HTL-02)', () => {
  it.each([
    [90, 180],
    [-90, -180],
    [CAIRO.latitude, CAIRO.longitude],
  ])('accepts latitude %p and longitude %p', async (latitude, longitude) => {
    expect(await locationErrors({ latitude, longitude })).toEqual([]);
  });

  it.each([
    ['latitude 91', { latitude: 91, longitude: 0 }, 'latitude'],
    ['longitude -181', { latitude: 0, longitude: -181 }, 'longitude'],
    ['a string latitude', { latitude: '30', longitude: 31 }, 'latitude'],
    ['a NaN longitude', { latitude: 30, longitude: NaN }, 'longitude'],
    ['a missing longitude', { latitude: 30 }, 'longitude'],
  ])('rejects %s', async (_label, plain, field) => {
    const errors = await locationErrors(plain);
    expect(errors.map((error) => error.property)).toEqual([field]);
  });

  it('CreateHotelDto without a location is still valid', async () => {
    const dto = plainToInstance(CreateHotelDto, {
      name: 'Cairo Nile View Hotel',
      address: '1 Nile Corniche',
      cityId: 'cairo',
      countryId: 'EG',
      starClass: 4,
    });
    expect(await validate(dto)).toEqual([]);
  });

  it('CreateHotelDto rejects an invalid nested location', async () => {
    const dto = plainToInstance(CreateHotelDto, {
      name: 'Cairo Nile View Hotel',
      address: '1 Nile Corniche',
      cityId: 'cairo',
      countryId: 'EG',
      starClass: 4,
      location: { latitude: 91, longitude: 0 },
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(['location']);
  });
});
