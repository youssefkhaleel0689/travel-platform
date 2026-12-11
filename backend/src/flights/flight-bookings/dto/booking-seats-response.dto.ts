import { ApiProperty } from '@nestjs/swagger';
import { PassengerType } from '../../schemas/flight-booking.schema';
import { CabinCategory } from '../../schemas/flight.schema';

// Response of GET /api/flight-bookings/:id/seats (FLT-27, FLT-28): what the booking page
// needs to choose seats and to see a pending flight change. Add-only: the existing
// booking response (FlightBookingDto) is unchanged.

export class BookingSeatsPassengerDto {
  @ApiProperty({
    example: '6720f1c2a1b2c3d4e5f60719',
    description:
      'The id PATCH /api/flight-bookings/:id/seat expects as passengerId',
  })
  id: string;

  @ApiProperty({ example: 'Sara Ahmed' })
  fullName: string;

  @ApiProperty({ enum: PassengerType, example: PassengerType.ADULT })
  passengerType: PassengerType;

  @ApiProperty({
    example: true,
    description:
      'False for an infant, who sits on a lap and gets no seat (FLT-12)',
  })
  seatRequired: boolean;
}

export class BookingSeatAssignmentDto {
  @ApiProperty({ example: '6720f1c2a1b2c3d4e5f60719' })
  passengerId: string;

  @ApiProperty({ example: '12A' })
  seatNumber: string;
}

export class BookingSeatsSegmentDto {
  @ApiProperty({ example: 0, description: '0 outbound, 1 return' })
  segmentIndex: number;

  @ApiProperty({ example: '6720f1c2a1b2c3d4e5f60718' })
  flightId: string;

  @ApiProperty({ example: 'MS777' })
  flightNumber: string;

  @ApiProperty({ example: 'CAI' })
  departureAirportId: string;

  @ApiProperty({ example: 'RUH' })
  arrivalAirportId: string;

  @ApiProperty({ example: '2026-12-20T06:40:00.000Z' })
  departureAtUtc: string;

  @ApiProperty({ enum: CabinCategory, example: CabinCategory.ECONOMY })
  cabin: CabinCategory;

  @ApiProperty({
    example: 120,
    nullable: true,
    type: Number,
    description:
      'Seats in this cabin. Seats are numbered row + letter A-F from 1A, six per row, ' +
      'so the last seat is the totalSeats-th (FLT-28). Null when the cabin no longer exists.',
  })
  totalSeats: number | null;

  @ApiProperty({
    example: false,
    description: 'Seats cannot be chosen after departure',
  })
  departed: boolean;

  @ApiProperty({
    type: [BookingSeatAssignmentDto],
    description: 'The seats of your passengers',
  })
  assignedSeats: BookingSeatAssignmentDto[];

  @ApiProperty({
    type: [String],
    example: ['1A', '3C'],
    description:
      'Seats of this cabin taken by other confirmed bookings: seat numbers only, never ' +
      'names or booking ids',
  })
  takenSeats: string[];
}

export class BookingPendingChangeDto {
  @ApiProperty({ example: 0 })
  segmentIndex: number;

  @ApiProperty({ example: '6720f1c2a1b2c3d4e5f60720' })
  newFlightId: string;

  @ApiProperty({ example: 'MS779', nullable: true, type: String })
  newFlightNumber: string | null;

  @ApiProperty({
    example: '84.00',
    description: 'Fare difference to pay, in currency',
  })
  amountDifference: string;

  @ApiProperty({ example: 'USD' })
  currency: string;

  @ApiProperty({
    example: '2026-12-11T18:10:00.000Z',
    description:
      'The held seats are released if the difference is not paid by then',
  })
  holdExpiresAt: string;
}

export class BookingSeatsDto {
  @ApiProperty({ example: '6720f1c2a1b2c3d4e5f60717' })
  bookingId: string;

  @ApiProperty({ example: 'CONFIRMED' })
  status: string;

  @ApiProperty({ type: [BookingSeatsPassengerDto] })
  passengers: BookingSeatsPassengerDto[];

  @ApiProperty({ type: [BookingSeatsSegmentDto] })
  segments: BookingSeatsSegmentDto[];

  @ApiProperty({
    type: BookingPendingChangeDto,
    nullable: true,
    description:
      'A flight change waiting for its fare difference to be paid (FLT-27)',
  })
  pendingChange: BookingPendingChangeDto | null;
}
