import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PageMetaDto } from '../../common/pagination/dto/page.dto';

// Documentation only: these classes describe the response in Swagger (@ApiOkResponse).
// ReviewsService builds the response itself; nothing here maps or validates it.

// The hotel's reply to a review (HTL-26).
export class HotelReviewReplyResponseDto {
  @ApiProperty({
    maxLength: 1000,
    example: 'Thank you for your kind feedback. We hope to welcome you again!',
  })
  body: string;

  @ApiProperty({ example: '2026-11-19T18:09:32.630Z' })
  repliedAt: string;
}

export class HotelReviewAuthorResponseDto {
  @ApiProperty({
    example: 'B2 Demo User',
    description:
      "'Deleted user' when the author's account is deactivated or no longer exists (ACC-12).",
  })
  name: string;
}

// One review in the list (HTL-24).
export class HotelReviewItemResponseDto {
  @ApiProperty({ example: '6aff3b4e07799373a117ddc8' })
  id: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5, example: 5 })
  rating: number;

  @ApiPropertyOptional({
    maxLength: 1000,
    example:
      'Wonderful stay. The staff were helpful and the room was spotless.',
    description: 'Absent when the guest left a rating without a comment.',
  })
  comment?: string;

  @ApiPropertyOptional({
    type: HotelReviewReplyResponseDto,
    description: 'Absent when the hotel has not replied.',
  })
  reply?: HotelReviewReplyResponseDto;

  @ApiProperty({ example: '2026-11-19T18:09:18.036Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-11-19T18:09:18.036Z' })
  updatedAt: string;

  @ApiProperty({ type: HotelReviewAuthorResponseDto })
  author: HotelReviewAuthorResponseDto;
}

// Response of GET /hotels/{hotelId}/reviews (HTL-24).
// PageDto<HotelReviewItemResponseDto> spelled out, because Swagger cannot read a generic class.
export class HotelReviewListResponseDto {
  @ApiProperty({
    example: 4.5,
    description:
      'Average rating of the visible reviews, rounded to 2 decimals. 0 (not null) when the ' +
      'hotel has no visible reviews.',
  })
  ratingAverage: number;

  @ApiProperty({ example: 2, description: 'Number of visible reviews.' })
  ratingCount: number;

  @ApiProperty({
    type: [HotelReviewItemResponseDto],
    description: 'Visible reviews only, newest first, 10 per page.',
  })
  items: HotelReviewItemResponseDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
