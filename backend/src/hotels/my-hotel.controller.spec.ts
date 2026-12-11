import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import { Role } from '../common/auth/auth.enums';
import type { AuthenticatedUser } from '../common/auth/authenticated-user';
import { LeanDoc } from '../common/pagination/paginate';
import { City } from '../common/reference-data/schemas/city.schema';
import { Country } from '../common/reference-data/schemas/country.schema';
import { MediaService } from '../media/media.service';
import { HotelsService } from './hotels.service';
import { MyHotelController } from './my-hotel.controller';
import { HotelModeratorAssignment } from './schemas/hotel-moderator-assignment.schema';
import { Hotel, HotelStatus } from './schemas/hotel.schema';

const HOTEL_ID = new Types.ObjectId();
const OTHER_HOTEL_ID = new Types.ObjectId();
const MODERATOR_ID = new Types.ObjectId().toHexString();

const moderator: AuthenticatedUser = {
  userId: MODERATOR_ID,
  role: Role.HOTEL_MODERATOR,
  sessionId: new Types.ObjectId().toHexString(),
};

// A stored hotel as lean() returns it.
function storedHotel(status: HotelStatus): LeanDoc<Hotel> {
  return {
    _id: HOTEL_ID,
    name: 'Nile View Hotel',
    address: '12 Corniche El Nil, Garden City',
    cityId: 'cairo',
    countryId: 'EG',
    description: '',
    starClass: 4,
    status,
    deactivatedAt:
      status === HotelStatus.DEACTIVATED
        ? new Date('2026-12-01T10:00:00.000Z')
        : null,
    ratingAverage: null,
    ratingCount: 0,
    createdBy: new Types.ObjectId(),
    photos: [],
    amenities: ['Pool'],
    createdAt: new Date('2026-11-08T10:00:00.000Z'),
    updatedAt: new Date('2026-11-08T10:00:00.000Z'),
  } as unknown as LeanDoc<Hotel>;
}

// The real HotelsService over stand-in models, so the controller is tested with the
// service's own assignment lookup and DEACTIVATED rule. The casts to Model are only here.
function setup(options: {
  assignedTo: Types.ObjectId | null;
  status?: HotelStatus;
}) {
  const hotel = storedHotel(options.status ?? HotelStatus.ACTIVE);
  const assignment = options.assignedTo
    ? {
        moderatorId: new Types.ObjectId(MODERATOR_ID),
        hotelId: options.assignedTo,
      }
    : null;

  const hotelModel = {
    findById: jest.fn((id: string) => ({
      lean: () => Promise.resolve(HOTEL_ID.equals(id) ? hotel : null),
    })),
  };
  const assignmentModel = {
    findOne: jest.fn(() => ({ lean: () => Promise.resolve(assignment) })),
    exists: jest.fn((filter: { moderatorId: string; hotelId: string }) =>
      Promise.resolve(
        assignment &&
          assignment.moderatorId.equals(filter.moderatorId) &&
          assignment.hotelId.equals(filter.hotelId)
          ? { _id: new Types.ObjectId() }
          : null,
      ),
    ),
  };
  const service = new HotelsService(
    hotelModel as unknown as Model<Hotel>,
    assignmentModel as unknown as Model<HotelModeratorAssignment>,
    {} as unknown as Model<City>,
    {} as unknown as Model<Country>,
    {} as unknown as MediaService,
  );
  return {
    controller: new MyHotelController(service),
    hotelModel,
    assignmentModel,
  };
}

describe('MyHotelController (GET /api/my-hotel, HTL-01)', () => {
  it('returns the assigned moderator their hotel, read from the assignment', async () => {
    const { controller, assignmentModel, hotelModel } = setup({
      assignedTo: HOTEL_ID,
    });

    const hotel = await controller.hotel(moderator);

    expect(hotel.id).toBe(HOTEL_ID.toHexString());
    expect(hotel.name).toBe('Nile View Hotel');
    expect(hotel.status).toBe(HotelStatus.ACTIVE);
    expect(assignmentModel.findOne).toHaveBeenCalledWith({
      moderatorId: MODERATOR_ID,
    });
    expect(hotelModel.findById).toHaveBeenCalledWith(HOTEL_ID.toHexString());
  });

  it('still returns a DEACTIVATED hotel to its assigned moderator (ACC-15)', async () => {
    const { controller } = setup({
      assignedTo: HOTEL_ID,
      status: HotelStatus.DEACTIVATED,
    });

    const hotel = await controller.hotel(moderator);

    expect(hotel.id).toBe(HOTEL_ID.toHexString());
    expect(hotel.status).toBe(HotelStatus.DEACTIVATED);
    expect(hotel.deactivatedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('answers 403 NO_HOTEL_ASSIGNED for a moderator without a hotel', async () => {
    const { controller, hotelModel } = setup({ assignedTo: null });

    const call = controller.hotel(moderator);

    await expect(call).rejects.toBeInstanceOf(ForbiddenException);
    await expect(call).rejects.toMatchObject({
      response: {
        code: 'NO_HOTEL_ASSIGNED',
        message: 'You are not assigned to a hotel',
      },
    });
    expect(hotelModel.findById).not.toHaveBeenCalled();
  });

  it('never reads a hotel the moderator is not assigned to', async () => {
    // The assignment points to a hotel that no longer exists: 404, not another hotel.
    const { controller, hotelModel } = setup({ assignedTo: OTHER_HOTEL_ID });

    await expect(controller.hotel(moderator)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(hotelModel.findById).toHaveBeenCalledWith(
      OTHER_HOTEL_ID.toHexString(),
    );
  });
});
