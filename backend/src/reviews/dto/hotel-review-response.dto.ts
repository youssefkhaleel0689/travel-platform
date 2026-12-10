import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewModerationState } from '../schemas/hotel-review.schema';

// Documentation only: these classes describe the responses in Swagger (@ApiOkResponse,
// @ApiCreatedResponse). ReviewsService builds the responses itself; nothing here maps or
// validates them.

// The reply as stored on the review document (ReviewReply). The public review list
// (HotelReviewReplyResponseDto) leaves moderatorId out; the document returned here keeps it.
export class HotelReviewModeratorReplyResponseDto {
  @ApiProperty({
    maxLength: 1000,
    example: 'Thank you for your kind feedback. We hope to welcome you again!',
  })
  body: string;

  @ApiProperty({
    example: '6aff35ba07799373a117dd81',
    description: 'The hotel moderator who replied.',
  })
  moderatorId: string;

  @ApiProperty({ example: '2026-11-19T18:09:32.630Z' })
  repliedAt: string;
}

// The review document (HotelReview through its toJSON transform).
// Returned by POST /hotel-bookings/{id}/review and PATCH /reviews/{id} (HTL-23).
export class HotelReviewResponseDto {
  @ApiProperty({ example: '6aff3b4e07799373a117ddc8' })
  _id: string;

  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  hotelId: string;

  @ApiProperty({ example: '6b15f7668cf3fd6470dfcb6b' })
  userId: string;

  @ApiProperty({ example: '6b188bd4c8d84dbe9fe200a6' })
  bookingId: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5, example: 5 })
  rating: number;

  @ApiPropertyOptional({
    maxLength: 1000,
    example:
      'Wonderful stay. The staff were helpful and the room was spotless.',
    description:
      'Absent when there is no comment (an empty comment is removed).',
  })
  comment?: string;

  @ApiProperty({
    enum: ReviewModerationState,
    example: ReviewModerationState.VISIBLE,
    description:
      'VISIBLE after create and edit. GET /api/hotel-bookings/{id}/review (my review) can also return HIDDEN or DELETED when a moderator removed the review; it then cannot be edited or deleted.',
  })
  moderationState: ReviewModerationState;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: null,
    description:
      'null after an admin hid the review and later restored it (GEN-10); absent otherwise.',
  })
  hiddenAt?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: null,
    description:
      'null after an admin hid the review and later restored it (GEN-10); absent otherwise.',
  })
  hiddenBy?: string | null;

  @ApiPropertyOptional({
    type: HotelReviewModeratorReplyResponseDto,
    description:
      'Absent when the hotel has not replied. Never present on a new review; an edited review ' +
      'keeps an earlier reply.',
  })
  reply?: HotelReviewModeratorReplyResponseDto;

  @ApiProperty({ example: '2026-11-19T18:09:18.036Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-11-19T18:09:18.036Z' })
  updatedAt: string;
}

// Response of DELETE /reviews/{id} (HTL-23).
export class HotelReviewDeleteResponseDto {
  @ApiProperty({ example: true, description: 'Always true.' })
  deleted: boolean;

  @ApiProperty({
    example: '6aff3b4e07799373a117ddc8',
    description: 'The id from the path.',
  })
  id: string;
}
