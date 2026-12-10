import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { Types } from 'mongoose';
import { UsersService } from '../auth/users/users.service';
import type { AuthenticatedUser } from '../common/auth/authenticated-user';
import { Role } from '../common/auth/auth.enums';
import { HotelBookingDocument } from '../hotel-bookings/schemas/hotel-booking.schema';
import { HotelsService } from '../hotels/hotels.service';
import { ReviewsService } from './reviews.service';
import { HotelReviewDocument } from './schemas/hotel-review.schema';

const USER_ID = new Types.ObjectId();
const BOOKING_ID = new Types.ObjectId();
const user: AuthenticatedUser = {
  userId: USER_ID.toHexString(),
  role: Role.USER,
  sessionId: 'session-1',
};

// Only the two models matter here; the casts are done only here.
function setup(booking: { _id: Types.ObjectId } | null, review: object | null) {
  const bookingModel = {
    exists: jest.fn(() => ({ exec: () => Promise.resolve(booking) })),
  };
  const reviewModel = {
    findOne: jest.fn(() => ({ exec: () => Promise.resolve(review) })),
  };
  const service = new ReviewsService(
    reviewModel as unknown as Model<HotelReviewDocument>,
    bookingModel as unknown as Model<HotelBookingDocument>,
    {} as unknown as HotelsService,
    {} as unknown as UsersService,
  );
  return { service, bookingModel, reviewModel };
}

describe('ReviewsService.findMineForBooking (HTL-23)', () => {
  it('returns the review of the user’s own booking', async () => {
    const review = {
      _id: new Types.ObjectId(),
      bookingId: BOOKING_ID,
      rating: 4,
    };
    const { service, bookingModel, reviewModel } = setup(
      { _id: BOOKING_ID },
      review,
    );

    await expect(
      service.findMineForBooking(user, BOOKING_ID.toHexString()),
    ).resolves.toBe(review);
    expect(bookingModel.exists).toHaveBeenCalledWith({
      _id: BOOKING_ID,
      userId: USER_ID,
    });
    expect(reviewModel.findOne).toHaveBeenCalledWith({
      bookingId: BOOKING_ID,
      userId: USER_ID,
    });
  });

  it('answers 404 "Review not found" for the user’s booking without a review', async () => {
    const { service } = setup({ _id: BOOKING_ID }, null);

    const result = service.findMineForBooking(user, BOOKING_ID.toHexString());
    await expect(result).rejects.toBeInstanceOf(NotFoundException);
    await expect(result).rejects.toThrow('Review not found');
  });

  it('answers 404 "Hotel booking not found" for another user’s booking (ACC-11)', async () => {
    // The owner filter finds nothing: another user's booking looks like a missing one.
    const { service, reviewModel } = setup(null, { rating: 5 });

    const result = service.findMineForBooking(user, BOOKING_ID.toHexString());
    await expect(result).rejects.toBeInstanceOf(NotFoundException);
    await expect(result).rejects.toThrow('Hotel booking not found');
    expect(reviewModel.findOne).not.toHaveBeenCalled();
  });

  it('answers 404 "Hotel booking not found" for a malformed id, without a query', async () => {
    const { service, bookingModel, reviewModel } = setup(
      { _id: BOOKING_ID },
      null,
    );

    const result = service.findMineForBooking(user, 'not-an-id');
    await expect(result).rejects.toBeInstanceOf(NotFoundException);
    await expect(result).rejects.toThrow('Hotel booking not found');
    expect(bookingModel.exists).not.toHaveBeenCalled();
    expect(reviewModel.findOne).not.toHaveBeenCalled();
  });
});
