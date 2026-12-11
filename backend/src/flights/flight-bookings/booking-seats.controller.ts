import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../../common/auth/auth.enums';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { Roles } from '../../common/auth/roles.decorator';
import { ApiErrorResponse } from '../../common/swagger/api-error-response.decorator';
import {
  forbidden,
  unauthenticated,
} from '../../common/swagger/standard-errors';
import { BookingSeatsService } from './booking-seats.service';
import { BookingSeatsDto } from './dto/booking-seats-response.dto';

const SEATS_PATH = '/api/flight-bookings/6720f1c2a1b2c3d4e5f60717/seats';

// FLT-27, FLT-28 (read side): the passengers with their ids, the chosen seats, the seats
// other bookings took, and a pending flight change, so the booking page can offer seat
// selection (PATCH .../seat) and show a change waiting for payment. Add-only: a new
// controller next to SeatSelectionController and ChangeFlightController, which stay as
// they are, and GET /api/flight-bookings/:id is unchanged.
@ApiTags('Flight bookings - Seats')
@ApiCookieAuth('access_token')
@Controller('flight-bookings')
export class BookingSeatsController {
  constructor(private readonly seats: BookingSeatsService) {}

  @Get(':id/seats')
  @Roles(Role.USER)
  @ApiOperation({
    summary:
      'Passengers, chosen seats and taken seats of your booking (FLT-27, FLT-28)',
    description:
      'Only the owner sees it: a missing, malformed or an id of another account answers the same ' +
      '404 as GET /api/flight-bookings/:id (ACC-11). Your passengers come with the ids ' +
      'PATCH .../seat expects and their seats per segment; of other bookings only the taken ' +
      'seat numbers are returned. pendingChange is set while a flight change waits for its ' +
      'fare difference (FLT-27).',
  })
  @ApiOkResponse({ type: BookingSeatsDto })
  @ApiErrorResponse(unauthenticated(SEATS_PATH))
  @ApiErrorResponse(forbidden(SEATS_PATH))
  @ApiErrorResponse({
    status: 404,
    description:
      'No such booking, or it belongs to another account (BOOKING_NOT_FOUND): both answer the same, so ids cannot be probed',
    examples: [
      {
        code: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
        path: SEATS_PATH,
      },
    ],
  })
  findSeats(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<BookingSeatsDto> {
    return this.seats.forOwner(user, id);
  }
}
