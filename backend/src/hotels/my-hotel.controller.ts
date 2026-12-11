import { Controller, ForbiddenException, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../common/auth/auth.enums';
import type { AuthenticatedUser } from '../common/auth/authenticated-user';
import { CurrentUser } from '../common/auth/current-user.decorator';
import { Roles } from '../common/auth/roles.decorator';
import { ApiErrorResponse } from '../common/swagger/api-error-response.decorator';
import { unauthenticated } from '../common/swagger/standard-errors';
import { HotelResponseDto } from './dto/create-hotel.dto';
import { HotelsService } from './hotels.service';

const MY_HOTEL_PATH = '/api/my-hotel';

// The hotel moderator's own hotel (HTL-01), so the frontend can open the moderator
// dashboard without knowing the hotel id (menu entry, ACC-11). Same pattern as
// GET /api/my-airline (FLT-01). Add-only: it reuses HotelsService.getAssignedHotelId and
// findById and changes neither. A separate prefix, so it never clashes with
// GET /api/hotels/:id or /api/hotels/search.
@ApiTags('My hotel')
@ApiCookieAuth('access_token')
@Controller('my-hotel')
export class MyHotelController {
  constructor(private readonly hotels: HotelsService) {}

  @Get()
  @Roles(Role.HOTEL_MODERATOR)
  @ApiOperation({
    summary: 'The hotel you manage (HTL-01, hotel moderator)',
    description:
      'The profile of the hotel you are assigned to, also when it is DEACTIVATED, so the ' +
      'dashboard knows its id and status. The hotel always comes from your assignment ' +
      '(ACC-11), never from the request. Edit it with PATCH /api/hotels/{id}.',
  })
  @ApiOkResponse({ type: HotelResponseDto })
  @ApiErrorResponse(unauthenticated(MY_HOTEL_PATH))
  @ApiErrorResponse({
    status: 403,
    description:
      'Not a hotel moderator (FORBIDDEN), or a moderator with no hotel assigned (NO_HOTEL_ASSIGNED)',
    examples: [
      {
        code: 'FORBIDDEN',
        message: 'You do not have permission to do this',
        path: MY_HOTEL_PATH,
      },
      {
        code: 'NO_HOTEL_ASSIGNED',
        message: 'You are not assigned to a hotel',
        path: MY_HOTEL_PATH,
      },
    ],
  })
  async hotel(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<HotelResponseDto> {
    const hotelId = await this.hotels.getAssignedHotelId(user.userId);
    if (!hotelId) {
      // A moderator without a hotel manages nothing (like NO_AIRLINE_ASSIGNED).
      throw new ForbiddenException({
        code: 'NO_HOTEL_ASSIGNED',
        message: 'You are not assigned to a hotel',
      });
    }
    // The assigned moderator passes findById's check, so a DEACTIVATED hotel is returned too.
    return this.hotels.findById(hotelId, { id: user.userId, role: user.role });
  }
}
