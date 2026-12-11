import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
} from '../../common/constants';

// Documentation only: these classes describe the response in Swagger (@ApiOkResponse).
// HotelPoliciesService builds the response itself; nothing here maps or validates it.

// One refund tier, limits as in CancellationTier (hotel-policy.schema.ts).
export class HotelPolicyTierResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0, example: 30 })
  daysBeforeCheckIn: number;

  @ApiProperty({ minimum: 0, maximum: 100, example: 100 })
  refundPercentage: number;
}

// Response of GET /hotels/{hotelId}/policies (HTL-02, HTL-09, HTL-10).
// Either the configured policy, or the defaults (isDefault: true) when the hotel has none yet.
export class HotelPolicyResponseDto {
  @ApiPropertyOptional({
    example: '6aff35dd27bb5b7a6109623d',
    description:
      'Absent when the hotel has no configured policy yet (defaults).',
  })
  _id?: string;

  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  hotelId: string;

  @ApiProperty({
    type: [HotelPolicyTierResponseDto],
    description:
      'Sorted by daysBeforeCheckIn, largest first. Empty for the defaults.',
  })
  cancellationTiers: HotelPolicyTierResponseDto[];

  @ApiProperty({
    example: '15:00',
    description: `Local time at the hotel, "HH:mm". Default ${DEFAULT_CHECK_IN_TIME} when no policy is configured.`,
  })
  checkInTime: string;

  @ApiProperty({
    example: '11:00',
    description: `Local time at the hotel, "HH:mm". Default ${DEFAULT_CHECK_OUT_TIME} when no policy is configured.`,
  })
  checkOutTime: string;

  @ApiPropertyOptional({
    example: '2026-11-19T17:46:05.792Z',
    description:
      'Absent when the hotel has no configured policy yet (defaults).',
  })
  createdAt?: string;

  @ApiPropertyOptional({
    example: '2026-11-19T18:07:44.756Z',
    description:
      'Absent when the hotel has no configured policy yet (defaults).',
  })
  updatedAt?: string;

  @ApiPropertyOptional({
    example: '6aff35ba07799373a117dd81',
    description:
      'The moderator who last saved the policy. Absent when the hotel has no configured policy ' +
      'yet (defaults). The schema does not require it, so a policy written outside the API ' +
      '(for example seeded data) may lack it too.',
  })
  updatedBy?: string;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 2,
    description:
      'Starts at 1 and increments on every save (HTL-10). 0 for the defaults.',
  })
  version: number;

  @ApiPropertyOptional({
    example: true,
    description:
      'true only when the defaults are returned; absent on a configured policy.',
  })
  isDefault?: boolean;
}
