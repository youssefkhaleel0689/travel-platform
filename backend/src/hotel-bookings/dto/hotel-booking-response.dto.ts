import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PageMetaDto } from '../../common/pagination/dto/page.dto';
import { HotelPolicyTierResponseDto } from '../../hotel-policies/dto/hotel-policy-response.dto';
import { GuestType, HotelBookingStatus } from '../schemas/hotel-booking.schema';
import { BookingGroup } from './hotel-booking.dto';

// Documentation only: these classes describe the responses in Swagger (@ApiOkResponse,
// @ApiCreatedResponse). HotelBookingsService builds the responses itself; nothing here maps
// or validates them.

// One guest in a room (AssignedGuest).
export class HotelBookingGuestResponseDto {
  @ApiProperty({ enum: GuestType, example: GuestType.ADULT })
  type: GuestType;

  @ApiPropertyOptional({
    example: 'Test Guest',
    description: 'Absent when the guest was booked without a name.',
  })
  fullName?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    maximum: 120,
    example: 8,
    description:
      'Always present for CHILD (0-17); for ADULT only when it was sent (18 or older).',
  })
  age?: number;
}

// One booked room, copied from the room at booking time (RoomBookingSnapshot).
export class HotelBookingRoomResponseDto {
  @ApiProperty({ example: '6afce923b5911939b2c0094e' })
  roomId: string;

  @ApiProperty({ example: '101' })
  roomNumberSnapshot: string;

  @ApiProperty({ example: 'Standard Room' })
  roomNameSnapshot: string;

  @ApiProperty({ example: 'DOUBLE', description: 'Free text, not an enum.' })
  roomTypeSnapshot: string;

  @ApiProperty({ type: 'integer', minimum: 1, example: 1 })
  bedsSnapshot: number;

  @ApiProperty({ type: 'integer', minimum: 1, example: 2 })
  maxOccupancySnapshot: number;

  @ApiProperty({
    example: '120.00',
    description:
      'Nightly price at booking time, as a decimal string in the booking currency (PAY-04).',
  })
  pricePerNightSnapshot: string;

  @ApiProperty({ type: [HotelBookingGuestResponseDto] })
  assignedGuests: HotelBookingGuestResponseDto[];

  @ApiProperty({ type: 'integer', minimum: 1, example: 3 })
  nights: number;

  @ApiProperty({
    example: '360.00',
    description:
      'pricePerNightSnapshot x nights, as a decimal string (PAY-04).',
  })
  lineTotal: string;
}

// The hotel policy as it was when the booking was made (HotelBookingPolicySnapshot).
export class HotelBookingPolicySnapshotResponseDto {
  @ApiProperty({
    example: 2,
    description: '0 when the hotel had no configured policy (defaults).',
  })
  policyVersion: number;

  @ApiProperty({ example: '15:00', description: 'Local time, "HH:mm".' })
  checkInTime: string;

  @ApiProperty({ example: '11:00', description: 'Local time, "HH:mm".' })
  checkOutTime: string;

  @ApiProperty({
    type: [HotelPolicyTierResponseDto],
    description:
      'Refund tiers used for cancellation (HTL-21). Empty when the defaults applied.',
  })
  cancellationTiers: HotelPolicyTierResponseDto[];
}

// Set by POST /hotel-bookings/{id}/cancel (HotelBookingCancellation).
export class HotelBookingCancellationResponseDto {
  @ApiProperty({
    example: '6b15f7668cf3fd6470dfcb6b',
    description: 'The user who cancelled.',
  })
  cancelledBy: string;

  @ApiPropertyOptional({
    example: 'Change of plans',
    description: 'Absent when no reason was sent.',
  })
  reason?: string;

  @ApiProperty({ minimum: 0, maximum: 100, example: 50 })
  refundPercentage: number;

  @ApiProperty({
    example: '180.00',
    description:
      'Refund amount as a decimal string (PAY-04). "0.00" when no refund was due.',
  })
  refundAmount: string;

  @ApiPropertyOptional({
    example: '6b18a1f2c8d84dbe9fe200b1',
    description: 'The refund record, when the payments module started one.',
  })
  refundId?: string;

  @ApiPropertyOptional({
    example: false,
    description:
      'true when the refund could not be started; do not tell the user money is on its way.',
  })
  refundFailed?: boolean;

  @ApiProperty({ example: '2026-12-09T10:15:00.000Z' })
  cancelledAt: string;
}

// The booking document as stored (HotelBooking through its toJSON transform).
// Returned by POST /hotel-bookings (HTL-16, HTL-18) and POST /hotel-bookings/{id}/cancel (HTL-21).
export class HotelBookingResponseDto {
  @ApiProperty({ example: '6b188bd4c8d84dbe9fe200a6' })
  _id: string;

  @ApiProperty({ example: '6b15f7668cf3fd6470dfcb6b' })
  userId: string;

  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  hotelId: string;

  @ApiPropertyOptional({
    example: 'HTL-3F9A1C07B2',
    description:
      'Set when the payment confirms the booking: present on CONFIRMED, COMPLETED and CANCELLED; ' +
      'absent on PENDING_PAYMENT and EXPIRED.',
  })
  bookingReference?: string;

  @ApiProperty({
    example: '2026-12-20T00:00:00.000Z',
    description: 'Start of the stay (UTC).',
  })
  checkInDate: string;

  @ApiProperty({ example: '2026-12-23T00:00:00.000Z' })
  checkOutDate: string;

  @ApiProperty({ type: [HotelBookingRoomResponseDto] })
  roomsSnapshot: HotelBookingRoomResponseDto[];

  @ApiProperty({ type: 'integer', minimum: 1, example: 1 })
  adultCount: number;

  @ApiProperty({ type: 'integer', minimum: 0, example: 0 })
  childCount: number;

  @ApiProperty({
    example: '360.00',
    description: 'Sum of the lineTotal values, as a decimal string (PAY-04).',
  })
  totalPrice: string;

  @ApiProperty({
    example: 'USD',
    description:
      'PLATFORM_CURRENCY at booking time: USD unless the server overrides it.',
  })
  currency: string;

  @ApiProperty({
    enum: HotelBookingStatus,
    example: HotelBookingStatus.PENDING_PAYMENT,
  })
  status: HotelBookingStatus;

  @ApiPropertyOptional({
    example: '2026-12-08T23:09:30.876Z',
    description:
      'End of the 10-minute hold. Present on PENDING_PAYMENT and EXPIRED; removed when the ' +
      'payment confirms the booking.',
  })
  holdExpiresAt?: string;

  @ApiProperty({ type: HotelBookingPolicySnapshotResponseDto })
  policySnapshot: HotelBookingPolicySnapshotResponseDto;

  @ApiPropertyOptional({
    example: '6b18a0e5c8d84dbe9fe200af',
    description:
      'Reserved for the policy acceptance (PAY-02). Not set by the current code: the acceptance ' +
      'is stored on the Payment.',
  })
  policyAcceptanceId?: string;

  @ApiPropertyOptional({
    example: '6b18a0e5c8d84dbe9fe200b0',
    description:
      'The Payment that confirmed the booking: present on CONFIRMED, COMPLETED and CANCELLED.',
  })
  paymentId?: string;

  @ApiPropertyOptional({
    type: HotelBookingCancellationResponseDto,
    description: 'Present only on CANCELLED.',
  })
  cancellation?: HotelBookingCancellationResponseDto;

  @ApiPropertyOptional({
    example: '2026-12-08T23:01:12.000Z',
    description: 'Present on CONFIRMED, COMPLETED and CANCELLED.',
  })
  confirmedAt?: string;

  @ApiPropertyOptional({
    example: '2026-12-24T00:00:00.000Z',
    description: 'Present only on COMPLETED.',
  })
  completedAt?: string;

  @ApiPropertyOptional({
    example: '2026-12-08T23:09:31.000Z',
    description: 'Present only on EXPIRED.',
  })
  expiredAt?: string;

  @ApiProperty({ example: '2026-12-08T22:59:33.007Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-08T22:59:33.007Z' })
  updatedAt: string;
}

export class HotelBookingHotelResponseDto {
  @ApiProperty({ example: '6afce923b5911939b2c0094d' })
  id: string;

  @ApiProperty({ example: 'Cairo Nile View Hotel' })
  name: string;

  @ApiProperty({ example: '1 Nile Corniche' })
  address: string;
}

// The booking plus its hotel. Returned by GET /hotel-bookings (items) and GET /hotel-bookings/{id}.
export class HotelBookingWithHotelResponseDto extends HotelBookingResponseDto {
  @ApiPropertyOptional({
    type: HotelBookingHotelResponseDto,
    description:
      'Absent only when the hotel document no longer exists. A deactivated hotel is still shown.',
  })
  hotel?: HotelBookingHotelResponseDto;
}

export class HotelBookingCountsResponseDto {
  @ApiProperty({ example: 1 })
  upcoming: number;

  @ApiProperty({ example: 0 })
  past: number;

  @ApiProperty({ example: 0 })
  cancelled: number;
}

// Response of GET /hotel-bookings (HTL-20).
// PageDto<HotelBookingWithHotelResponseDto> spelled out, because Swagger cannot read a generic class.
export class HotelBookingListResponseDto {
  @ApiProperty({
    enum: BookingGroup,
    example: BookingGroup.UPCOMING,
    description:
      'The group of this page. UPCOMING: CONFIRMED with check-out today or later, and ' +
      'PENDING_PAYMENT whose hold has not run out (check-in date, earliest first). PAST: ' +
      'COMPLETED and EXPIRED (latest check-in first). CANCELLED: CANCELLED (latest check-in first).',
  })
  group: BookingGroup;

  @ApiProperty({
    type: HotelBookingCountsResponseDto,
    description: 'Totals of all three groups, whatever group was asked for.',
  })
  counts: HotelBookingCountsResponseDto;

  @ApiProperty({
    type: [HotelBookingWithHotelResponseDto],
    description: "The caller's own bookings only, 10 per page.",
  })
  items: HotelBookingWithHotelResponseDto[];

  @ApiProperty({ type: PageMetaDto })
  meta: PageMetaDto;
}

// Response of GET /hotel-bookings/{id}/cancellation-preview (HTL-21). Nothing is cancelled.
export class HotelBookingCancellationPreviewResponseDto {
  @ApiProperty({ example: '6b188bd4c8d84dbe9fe200a6' })
  bookingId: string;

  @ApiProperty({
    example: 'HTL-3F9A1C07B2',
    description: 'Always set: only CONFIRMED bookings can be previewed.',
  })
  bookingReference: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    example: 11,
    description:
      'Whole days from today (UTC) to the check-in date. At least 1, otherwise the request is refused.',
  })
  daysBeforeCheckIn: number;

  @ApiProperty({
    minimum: 0,
    maximum: 100,
    example: 50,
    description: 'From the tiers in policySnapshot.',
  })
  refundPercentage: number;

  @ApiProperty({ example: '360.00', description: 'Decimal string (PAY-04).' })
  totalPrice: string;

  @ApiProperty({
    example: '180.00',
    description: 'Decimal string (PAY-04). "0.00" when no refund is due.',
  })
  refundAmount: string;

  @ApiProperty({ example: 'USD' })
  currency: string;
}
