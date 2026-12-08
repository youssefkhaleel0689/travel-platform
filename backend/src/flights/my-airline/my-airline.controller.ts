import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../../common/auth/auth.enums';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { Roles } from '../../common/auth/roles.decorator';
import { ApiErrorResponse } from '../../common/swagger/api-error-response.decorator';
import { unauthenticated } from '../../common/swagger/standard-errors';
import { AirlineDto } from '../airlines/dto/airline.dto';
import { FlightDto } from '../flights/dto/flight.dto';
import {
  MyAirlineFlightsPageDto,
  MyAirlineFlightsQueryDto,
  MyAirlinePolicyDto,
} from './dto/my-airline.dto';
import { MyAirlineService } from './my-airline.service';

const FLIGHT_ID_EXAMPLE = '6720f1c2a1b2c3d4e5f60718';
const AIRLINE_PATH = '/api/my-airline';
const FLIGHTS_PATH = '/api/my-airline/flights';
const FLIGHT_PATH = `/api/my-airline/flights/${FLIGHT_ID_EXAMPLE}`;
const POLICY_PATH = '/api/my-airline/policy';

// Same 403 on every route: the role guard, or a moderator with no assignment.
const forbiddenErrors = (path: string) =>
  ApiErrorResponse({
    status: 403,
    description:
      'Not an airline moderator (FORBIDDEN), or a moderator with no airline assigned (NO_AIRLINE_ASSIGNED)',
    examples: [
      {
        code: 'FORBIDDEN',
        message: 'You do not have permission to do this',
        path,
      },
      {
        code: 'NO_AIRLINE_ASSIGNED',
        message: 'You are not assigned to an airline',
        path,
      },
    ],
  });

// The airline moderator dashboard reads (FLT-01, FLT-03, FLT-04, FLT-05, FLT-08, FLT-09).
// Read-only: every write stays on the existing endpoints. The airline is the one the
// logged-in moderator is assigned to (ACC-11); it is never sent by the client.
@ApiTags('My airline')
@ApiCookieAuth('access_token')
@Controller('my-airline')
export class MyAirlineController {
  constructor(private readonly myAirline: MyAirlineService) {}

  @Get()
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiOperation({
    summary: 'The airline you manage (FLT-01, airline moderator)',
    description:
      'The profile of the airline you are assigned to, also when it is DEACTIVATED, so the ' +
      'dashboard knows its id and status. Edit it with PATCH /api/airlines/{id}.',
  })
  @ApiOkResponse({ type: AirlineDto })
  @ApiErrorResponse(unauthenticated(AIRLINE_PATH))
  @forbiddenErrors(AIRLINE_PATH)
  airline(@CurrentUser() user: AuthenticatedUser): Promise<AirlineDto> {
    return this.myAirline.airline(user);
  }

  @Get('flights')
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiOperation({
    summary: 'Flights of your airline (FLT-03, FLT-30, airline moderator)',
    description:
      'Every flight of your airline, 10 per page, soonest departure first, with its cabins ' +
      'and seat counters. Filter by status (SCHEDULED, CANCELLED, DEPARTED).',
  })
  @ApiOkResponse({ type: MyAirlineFlightsPageDto })
  @ApiErrorResponse({
    status: 400,
    description: 'Bad page or status',
    examples: [
      {
        code: 'VALIDATION_FAILED',
        message: 'Validation failed',
        path: `${FLIGHTS_PATH}?status=BOARDING`,
        errors: [
          {
            field: 'status',
            messages: [
              'status must be one of the following values: SCHEDULED, CANCELLED, DEPARTED',
            ],
          },
        ],
      },
    ],
  })
  @ApiErrorResponse(unauthenticated(FLIGHTS_PATH))
  @forbiddenErrors(FLIGHTS_PATH)
  flights(
    @Query() query: MyAirlineFlightsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MyAirlineFlightsPageDto> {
    return this.myAirline.flights(user, query);
  }

  @Get('flights/:flightId')
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiOperation({
    summary: 'One flight of your airline (FLT-04, FLT-05, airline moderator)',
    description:
      'The flight in any status, with the local times as entered, its cabins and their ' +
      'booked and held seats: what the edit and cabin forms start from.',
  })
  @ApiParam({ name: 'flightId', example: FLIGHT_ID_EXAMPLE })
  @ApiOkResponse({ type: FlightDto })
  @ApiErrorResponse(unauthenticated(FLIGHT_PATH))
  @forbiddenErrors(FLIGHT_PATH)
  @ApiErrorResponse({
    status: 404,
    description:
      "No flight of your airline has this id (FLIGHT_NOT_FOUND). Another airline's flight answers the same",
    examples: [
      {
        code: 'FLIGHT_NOT_FOUND',
        message: 'Flight not found',
        path: FLIGHT_PATH,
      },
    ],
  })
  flight(
    @Param('flightId') flightId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FlightDto> {
    return this.myAirline.flight(user, flightId);
  }

  @Get('policy')
  @Roles(Role.AIRLINE_MODERATOR)
  @ApiOperation({
    summary:
      'The baggage and cancellation policy of your airline (FLT-08, FLT-09)',
    description:
      'What the policy forms start from. Before the first save it is empty: version 0, ' +
      'no baggage values (no extra bags can be bought) and no tiers (0% refund).',
  })
  @ApiOkResponse({ type: MyAirlinePolicyDto })
  @ApiErrorResponse(unauthenticated(POLICY_PATH))
  @forbiddenErrors(POLICY_PATH)
  policy(@CurrentUser() user: AuthenticatedUser): Promise<MyAirlinePolicyDto> {
    return this.myAirline.policy(user);
  }
}
