import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PageMetaDto } from '../../common/pagination/dto/page.dto';
import { HotelLocationDto } from '../../hotels/dto/create-hotel.dto';
import {
  HOTEL_MAX_STAR_CLASS,
  HOTEL_MIN_STAR_CLASS,
  HOTEL_PHOTO_MIME_TYPES,
} from '../../hotels/schemas/hotel.schema';
import type { HotelPhotoMimeType } from '../../hotels/schemas/hotel.schema';

// Documentation only: these classes describe the response in Swagger (@ApiOkResponse).
// HotelSearchService builds the response itself; nothing here maps or validates it.

// The first photo of a hotel, as stored in hotels.photos[] (HotelPhoto).
export class HotelSearchPhotoDto {
  @ApiProperty({ example: '6afce923b5911939b2c00950' })
  _id: string;

  @ApiProperty({
    example:
      '/api/hotels/6afce923b5911939b2c0094d/photos/6afce923b5911939b2c00950',
  })
  url: string;

  @ApiProperty({ enum: HOTEL_PHOTO_MIME_TYPES, example: 'image/jpeg' })
  mimeType: HotelPhotoMimeType;

  @ApiProperty({ example: 245760 })
  sizeBytes: number;

  @ApiPropertyOptional({
    description: 'Only on photos stored before MediaService (GEN-08).',
  })
  storageKey?: string;
}

// One hotel in the search results (HTL-11).
export class HotelSearchItemDto {
  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  hotelId: string;

  @ApiProperty({ example: 'Cairo Nile View Hotel' })
  name: string;

  @ApiProperty({ example: '1 Nile Corniche' })
  address: string;

  @ApiProperty({ example: 'cairo' })
  cityId: string;

  @ApiProperty({ example: 'EG' })
  countryId: string;

  @ApiProperty({
    minimum: HOTEL_MIN_STAR_CLASS,
    maximum: HOTEL_MAX_STAR_CLASS,
    example: 4,
  })
  starClass: number;

  @ApiPropertyOptional({
    type: HotelSearchPhotoDto,
    description: 'Absent when the hotel has no photos.',
  })
  photo?: HotelSearchPhotoDto;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 4.5,
    description: 'null when the hotel has no reviews yet.',
  })
  ratingAverage: number | null;

  @ApiProperty({ example: 2 })
  ratingCount: number;

  @ApiProperty({
    example: '120.00',
    description:
      'Nightly price in USD of the cheapest qualifying room, as a decimal string (PAY-04).',
  })
  pricePerNight: string;

  @ApiProperty({ example: 3 })
  freeRoomCount: number;

  @ApiProperty({
    type: HotelLocationDto,
    nullable: true,
    description: 'Map position (HTL-02); null when the hotel has none.',
  })
  location: HotelLocationDto | null;
}

// Response of GET /hotels/search (HTL-11, HTL-12).
// PageDto<HotelSearchItemDto> spelled out, because Swagger cannot read a generic class.
// When no ACTIVE hotel is in the destination, the service returns only nights, items and meta,
// so the stay fields below are optional.
export class HotelSearchResponseDto {
  @ApiPropertyOptional({
    example: '2026-12-20T00:00:00.000Z',
    description:
      'Start of the stay (UTC). Absent when no active hotel is in the destination.',
  })
  checkInDate?: string;

  @ApiPropertyOptional({
    example: '2026-12-23T00:00:00.000Z',
    description: 'Absent when no active hotel is in the destination.',
  })
  checkOutDate?: string;

  @ApiProperty({ example: 3 })
  nights: number;

  @ApiPropertyOptional({
    example: 2,
    description: 'Absent when no active hotel is in the destination.',
  })
  guestCount?: number;

  @ApiPropertyOptional({
    example: 1,
    description: 'Absent when no active hotel is in the destination.',
  })
  roomCount?: number;

  @ApiProperty({ type: [HotelSearchItemDto] })
  items: HotelSearchItemDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}
