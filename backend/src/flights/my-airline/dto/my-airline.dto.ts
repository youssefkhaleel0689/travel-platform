import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/pagination/dto/pagination-query.dto';
import { PageMetaDto } from '../../../common/pagination/dto/page.dto';
import { FlightDto } from '../../flights/dto/flight.dto';
import { AirlineCancellationTierDto } from '../../policies/dto/cancellation-policy.dto';
import { FlightStatus } from '../../schemas/flight.schema';

// Query of GET /api/my-airline/flights (FLT-03, FLT-30): 10 per page, optional status.
export class MyAirlineFlightsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: FlightStatus,
    example: FlightStatus.SCHEDULED,
    description: 'Only flights in this status. Leave out for all of them.',
  })
  @IsOptional()
  @IsEnum(FlightStatus)
  status?: FlightStatus;
}

export class MyAirlineFlightsPageDto {
  @ApiProperty({ type: [FlightDto] })
  items: FlightDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}

// The airline's policy as the moderator's forms read it (FLT-08, FLT-09). Same fields as
// AirlinePolicyDto; before the first PUT nothing is stored, so version is 0 and updatedAt
// is null, the baggage part is null and there are no tiers (0% refund).
export class MyAirlinePolicyDto {
  @ApiProperty({ example: '6720f1c2a1b2c3d4e5f60718' })
  airlineId: string;

  @ApiProperty({
    example: '25.00',
    nullable: true,
    type: String,
    description:
      'Price of one extra bag in USD; null until the baggage policy is set.',
  })
  extraBagPrice: string | null;

  @ApiProperty({
    example: 2,
    nullable: true,
    type: Number,
    description:
      'Extra bags allowed per passenger; null until the baggage policy is set.',
  })
  maxExtraBagsPerPassenger: number | null;

  @ApiProperty({
    type: [AirlineCancellationTierDto],
    description: 'Sorted by daysBeforeDeparture, highest first.',
  })
  cancellationTiers: AirlineCancellationTierDto[];

  @ApiProperty({
    example: 1,
    description: '0 while no policy has been saved yet.',
  })
  version: number;

  @ApiProperty({
    example: '2026-11-17T10:00:00.000Z',
    nullable: true,
    type: String,
  })
  updatedAt: string | null;
}
