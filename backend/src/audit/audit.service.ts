import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter, Types } from 'mongoose';
import { UsersService } from '../auth/users/users.service';
import { Airline } from '../flights/schemas/airline.schema';
import { Hotel } from '../hotels/schemas/hotel.schema';
import { PageDto } from '../common/pagination/dto/page.dto';
import { paginateQuery } from '../common/pagination/paginate';
import { AuditAction, AuditEntityType } from './audit-action.enum';
import { AuditLogDto } from './dto/audit-log.dto';
import { AuditLog } from './schemas/audit-log.schema';

type EntityLabel = { name: string; detail: string };

export interface AuditEntry {
  actorId: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

export interface AuditLogFilters {
  action?: AuditAction;
  entityType?: AuditEntityType;
  entityId?: string;
  actorId?: string;
  from?: Date;
  to?: Date;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLog>,
    private readonly users: UsersService,
    @InjectModel(Hotel.name) private readonly hotelModel: Model<Hotel>,
    @InjectModel(Airline.name) private readonly airlineModel: Model<Airline>,
  ) {}

  // Called after the action succeeded. Like notify(), it logs a failure
  // instead of throwing, because the action itself already happened.
  async record(entry: AuditEntry): Promise<void> {
    try {
      await this.auditModel.create({
        actorId: new Types.ObjectId(entry.actorId),
        action: entry.action,
        entityType: entry.entityType,
        entityId: new Types.ObjectId(entry.entityId),
        before: entry.before ?? null,
        after: entry.after ?? null,
      });
    } catch (error) {
      this.logger.error(
        `Audit row not written: ${entry.action} on ${entry.entityType} ` +
          `${entry.entityId} by ${entry.actorId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async list(
    page: number,
    filters: AuditLogFilters = {},
  ): Promise<PageDto<AuditLogDto>> {
    const filter: QueryFilter<AuditLog> = {};
    if (filters.action) {
      filter.action = filters.action;
    }
    if (filters.entityType) {
      filter.entityType = filters.entityType;
    }
    if (filters.entityId) {
      filter.entityId = new Types.ObjectId(filters.entityId);
    }
    if (filters.actorId) {
      filter.actorId = new Types.ObjectId(filters.actorId);
    }
    if (filters.from || filters.to) {
      filter.createdAt = {
        ...(filters.from && { $gte: filters.from }),
        ...(filters.to && { $lte: filters.to }),
      };
    }

    const result = await paginateQuery(this.auditModel, filter, {
      page,
      sort: { createdAt: -1, _id: -1 },
    });
    const [actors, entities] = await Promise.all([
      this.users.findBriefsByIds(
        result.items.map((row) => row.actorId.toString()),
      ),
      this.entityLabels(result.items),
    ]);
    return new PageDto(
      result.items.map((row) =>
        AuditLogDto.from(
          row,
          actors.get(row.actorId.toString())?.name ?? null,
          entities.get(`${row.entityType}:${row.entityId.toString()}`) ?? null,
        ),
      ),
      result.meta,
    );
  }

  // GEN-07: which account, hotel or airline each row is about, so the admin does not have
  // to look ids up. One query per kind on the page; other kinds keep only their id.
  // Keyed by "TYPE:id" because ids of different collections may repeat.
  private async entityLabels(
    rows: Pick<AuditLog, 'entityType' | 'entityId'>[],
  ): Promise<Map<string, EntityLabel>> {
    const idsOf = (type: AuditEntityType) => [
      ...new Set(
        rows
          .filter((row) => row.entityType === type)
          .map((row) => row.entityId.toString()),
      ),
    ];
    const accountIds = idsOf(AuditEntityType.ACCOUNT);
    const hotelIds = idsOf(AuditEntityType.HOTEL);
    const airlineIds = idsOf(AuditEntityType.AIRLINE);
    const [accounts, hotels, airlines] = await Promise.all([
      this.users.findNamesAndEmailsByIds(accountIds),
      hotelIds.length === 0
        ? []
        : this.hotelModel
            .find({
              _id: { $in: hotelIds.map((id) => new Types.ObjectId(id)) },
            })
            .select('name address')
            .lean<
              Pick<
                Hotel & { _id: Types.ObjectId },
                '_id' | 'name' | 'address'
              >[]
            >()
            .exec(),
      airlineIds.length === 0
        ? []
        : this.airlineModel
            .find({
              _id: { $in: airlineIds.map((id) => new Types.ObjectId(id)) },
            })
            .select('name iataCode')
            .lean<
              Pick<
                Airline & { _id: Types.ObjectId },
                '_id' | 'name' | 'iataCode'
              >[]
            >()
            .exec(),
    ]);
    const labels = new Map<string, EntityLabel>();
    for (const [id, account] of accounts) {
      labels.set(`${AuditEntityType.ACCOUNT}:${id}`, {
        name: account.name,
        detail: account.email,
      });
    }
    for (const hotel of hotels) {
      labels.set(`${AuditEntityType.HOTEL}:${hotel._id.toString()}`, {
        name: hotel.name,
        detail: hotel.address,
      });
    }
    for (const airline of airlines) {
      labels.set(`${AuditEntityType.AIRLINE}:${airline._id.toString()}`, {
        name: airline.name,
        detail: airline.iataCode,
      });
    }
    return labels;
  }
}
