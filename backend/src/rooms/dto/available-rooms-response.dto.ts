import { ApiProperty } from '@nestjs/swagger';

// Documentation only: these classes describe the response in Swagger (@ApiOkResponse).
// RoomsService builds the response itself; nothing here maps or validates it.

// One room that is free for the whole stay (HTL-15).
export class AvailableRoomResponseDto {
  @ApiProperty({ example: '6afce923b5911939b2c0094e' })
  roomId: string;

  @ApiProperty({ example: '101' })
  roomNumber: string;

  @ApiProperty({ example: 'Standard Room' })
  name: string;

  @ApiProperty({
    example: 'DOUBLE',
    description:
      'Free text set by the hotel moderator (for example DOUBLE or SUITE), not an enum.',
  })
  type: string;

  @ApiProperty({ type: 'integer', minimum: 1, example: 1 })
  beds: number;

  @ApiProperty({ type: 'integer', minimum: 1, example: 2 })
  maxOccupancy: number;

  @ApiProperty({
    example: '120.00',
    description: 'Nightly price in USD, as a decimal string (PAY-04).',
  })
  pricePerNight: string;

  @ApiProperty({ example: 3 })
  nights: number;

  @ApiProperty({
    example: '360.00',
    description: 'pricePerNight x nights in USD, as a decimal string (PAY-04).',
  })
  totalStayPrice: string;
}

// Response of GET /hotels/{hotelId}/rooms/available (HTL-15).
export class AvailableRoomsResponseDto {
  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  hotelId: string;

  @ApiProperty({
    example: '2026-12-20T00:00:00.000Z',
    description: 'Start of the stay (UTC).',
  })
  checkInDate: string;

  @ApiProperty({ example: '2026-12-23T00:00:00.000Z' })
  checkOutDate: string;

  @ApiProperty({ example: 3 })
  nights: number;

  @ApiProperty({
    type: [AvailableRoomResponseDto],
    description:
      'Not paginated. Only active rooms free for the whole stay, cheapest first ' +
      '(ties by roomNumber). Empty when no room is free.',
  })
  rooms: AvailableRoomResponseDto[];
}
