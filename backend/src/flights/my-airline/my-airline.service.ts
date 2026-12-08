import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { paginateQuery } from '../../common/pagination/paginate';
import { assignedAirlineId } from '../airline-assignment';
import { AirlinesService } from '../airlines/airlines.service';
import { AirlineDto } from '../airlines/dto/airline.dto';
import { FlightDto } from '../flights/dto/flight.dto';
import { toFlightDto } from '../flights/flight.mapper';
import { AirlinePoliciesService } from '../policies/airline-policies.service';
import { toAirlinePolicyDto } from '../policies/airline-policy.mapper';
import { AirlineModeratorAssignment } from '../schemas/airline-moderator-assignment.schema';
import { Flight } from '../schemas/flight.schema';
import {
  MyAirlineFlightsPageDto,
  MyAirlineFlightsQueryDto,
  MyAirlinePolicyDto,
} from './dto/my-airline.dto';

// A route id is 24 hex characters; anything else cannot name a flight (404, not a cast error).
const OBJECT_ID = /^[0-9a-f]{24}$/i;

function flightNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'FLIGHT_NOT_FOUND',
    message: 'Flight not found',
  });
}

// Read side of the airline moderator dashboard (FLT-01, FLT-03, FLT-05, FLT-08, FLT-09).
// Read-only. The airline always comes from airlineModeratorAssignment (ACC-11), never from
// the client, so a moderator can only ever see their own airline. Reads stay allowed for a
// DEACTIVATED airline (ACC-15), like FLT-29: the writes already refuse it.
@Injectable()
export class MyAirlineService {
  constructor(
    @InjectModel(Flight.name) private readonly flightModel: Model<Flight>,
    @InjectModel(AirlineModeratorAssignment.name)
    private readonly assignmentModel: Model<AirlineModeratorAssignment>,
    private readonly airlines: AirlinesService,
    private readonly policies: AirlinePoliciesService,
  ) {}

  /** FLT-01: the profile of the moderator's airline. */
  async airline(actor: AuthenticatedUser): Promise<AirlineDto> {
    const airlineId = await assignedAirlineId(this.assignmentModel, actor);
    return this.airlines.findOne(airlineId.toString(), actor);
  }

  /**
   * FLT-03, FLT-30: the airline's flights, 10 per page, soonest departure first. The
   * airlineId path is Mixed (schema-id-paths.spec.ts), so the filter uses the ObjectId
   * read from the assignment.
   */
  async flights(
    actor: AuthenticatedUser,
    query: MyAirlineFlightsQueryDto,
  ): Promise<MyAirlineFlightsPageDto> {
    const airlineId = await assignedAirlineId(this.assignmentModel, actor);
    const page = await paginateQuery(
      this.flightModel,
      {
        airlineId,
        ...(query.status !== undefined && { status: query.status }),
      },
      { page: query.page, sort: { departureAtUtc: 1 } },
    );
    return { items: page.items.map(toFlightDto), meta: page.meta };
  }

  /**
   * FLT-04, FLT-05: one flight of the airline with its cabins and seat counters, in any
   * status. Another airline's flight answers 404 like a missing one, so ids cannot be probed.
   */
  async flight(actor: AuthenticatedUser, flightId: string): Promise<FlightDto> {
    const airlineId = await assignedAirlineId(this.assignmentModel, actor);
    if (!OBJECT_ID.test(flightId)) {
      throw flightNotFound();
    }
    const flight = await this.flightModel
      .findOne({ _id: new Types.ObjectId(flightId), airlineId })
      .lean<Flight>()
      .exec();
    if (!flight) {
      throw flightNotFound();
    }
    return toFlightDto(flight);
  }

  /** FLT-08, FLT-09: the airline's policy, or an empty one (version 0) before the first PUT. */
  async policy(actor: AuthenticatedUser): Promise<MyAirlinePolicyDto> {
    const airlineId = await assignedAirlineId(this.assignmentModel, actor);
    const stored = await this.policies.getForAirline(airlineId);
    if (!stored) {
      return {
        airlineId: airlineId.toString(),
        extraBagPrice: null,
        maxExtraBagsPerPassenger: null,
        cancellationTiers: [],
        version: 0,
        updatedAt: null,
      };
    }
    return toAirlinePolicyDto(stored);
  }
}
