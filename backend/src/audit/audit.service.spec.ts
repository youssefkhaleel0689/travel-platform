import { Types } from 'mongoose';
import { UsersService } from '../auth/users/users.service';
import { AuditAction, AuditEntityType } from './audit-action.enum';
import { AuditService } from './audit.service';
import { AuditLogSchema } from './schemas/audit-log.schema';

const ADMIN = '6720f1c2a1b2c3d4e5f60701';
const POST = '6720f1c2a1b2c3d4e5f60718';

describe('AuditService (GEN-07)', () => {
  let model: { create: jest.Mock };
  let service: AuditService;

  beforeEach(() => {
    model = { create: jest.fn().mockResolvedValue({}) };
    service = new AuditService(
      model as never,
      { findBriefsByIds: jest.fn() } as unknown as UsersService,
      {} as never,
      {} as never,
    );
  });

  it('appends one row with ObjectId references', async () => {
    await service.record({
      actorId: ADMIN,
      action: AuditAction.CONTENT_HIDDEN,
      entityType: AuditEntityType.POST,
      entityId: POST,
      before: { moderationState: 'VISIBLE' },
      after: { moderationState: 'HIDDEN' },
    });

    const row = model.create.mock.calls[0][0];
    expect(row.actorId).toBeInstanceOf(Types.ObjectId);
    expect(row.entityId.toHexString()).toBe(POST);
    expect(row.before).toEqual({ moderationState: 'VISIBLE' });
  });

  it('never throws: the admin action has already happened', async () => {
    model.create.mockRejectedValue(new Error('Atlas is down'));
    await expect(
      service.record({
        actorId: ADMIN,
        action: AuditAction.REPORT_DISMISSED,
        entityType: AuditEntityType.REPORT,
        entityId: POST,
      }),
    ).resolves.toBeUndefined();
  });

  it('blocks every update and delete on the model (append-only)', () => {
    // Mongoose keeps the registered middleware on the schema; every write
    // other than an insert must have a hook that throws.
    const hooked = new Set(
      (
        AuditLogSchema as unknown as {
          s: { hooks: { _pres: Map<string, unknown[]> } };
        }
      ).s.hooks._pres.keys(),
    );
    for (const op of [
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'replaceOne',
      'deleteOne',
      'deleteMany',
      'findOneAndDelete',
    ]) {
      expect(hooked).toContain(op);
    }
  });
});

interface RowsQuery<T> {
  sort: (sort: unknown) => RowsQuery<T>;
  skip: (skip: unknown) => RowsQuery<T>;
  limit: (limit: unknown) => RowsQuery<T>;
  select: (fields: unknown) => RowsQuery<T>;
  lean: () => RowsQuery<T>;
  exec: () => Promise<T[]>;
}

// A lean query chain that resolves to the given rows.
function rowsQuery<T>(rows: T[]) {
  const chain: RowsQuery<T> = {
    sort: jest.fn((_sort: unknown) => chain),
    skip: jest.fn((_skip: unknown) => chain),
    limit: jest.fn((_limit: unknown) => chain),
    select: jest.fn((_fields: unknown) => chain),
    lean: jest.fn(() => chain),
    exec: jest.fn(async () => rows),
  };
  return chain;
}

describe('AuditService.list names what each row is about (GEN-07, ACC-14..16)', () => {
  const ACCOUNT = '6720f1c2a1b2c3d4e5f60702';
  const GONE = '6720f1c2a1b2c3d4e5f60703';
  const HOTEL = '6720f1c2a1b2c3d4e5f60704';
  const AIRLINE = '6720f1c2a1b2c3d4e5f60705';
  const at = new Date('2026-11-18T10:00:00.000Z');

  function row(
    action: AuditAction,
    entityType: AuditEntityType,
    entityId: string,
    n: number,
  ) {
    return {
      _id: new Types.ObjectId(`6720f1c2a1b2c3d4e5f6080${n}`),
      actorId: new Types.ObjectId(ADMIN),
      action,
      entityType,
      entityId: new Types.ObjectId(entityId),
      before: null,
      after: null,
      createdAt: at,
    };
  }

  function setup(rows: ReturnType<typeof row>[]) {
    const auditModel = {
      find: jest.fn(() => rowsQuery(rows)),
      countDocuments: jest.fn(() => ({ exec: async () => rows.length })),
    };
    const users = {
      findBriefsByIds: jest.fn(
        async () => new Map([[ADMIN, { id: ADMIN, name: 'Platform Admin' }]]),
      ),
      findNamesAndEmailsByIds: jest.fn(async (ids: string[]) =>
        ids.includes(ACCOUNT)
          ? new Map([
              [ACCOUNT, { name: 'Mona Hotel', email: 'mona@example.com' }],
            ])
          : new Map(),
      ),
    };
    const hotelModel = {
      find: jest.fn((_filter: unknown) =>
        rowsQuery([
          {
            _id: new Types.ObjectId(HOTEL),
            name: 'Nile View Hotel',
            address: '12 Corniche El Nil',
          },
        ]),
      ),
    };
    const airlineModel = {
      find: jest.fn((_filter: unknown) =>
        rowsQuery([
          {
            _id: new Types.ObjectId(AIRLINE),
            name: 'EgyptAir',
            iataCode: 'MS',
          },
        ]),
      ),
    };
    const service = new AuditService(
      auditModel as never,
      users as unknown as UsersService,
      hotelModel as never,
      airlineModel as never,
    );
    return { service, users, hotelModel, airlineModel };
  }

  it('gives the account name and email, the hotel address and the airline code', async () => {
    const { service } = setup([
      row(AuditAction.MODERATOR_CREATED, AuditEntityType.ACCOUNT, ACCOUNT, 1),
      row(AuditAction.PROVIDER_DEACTIVATED, AuditEntityType.HOTEL, HOTEL, 2),
      row(
        AuditAction.PROVIDER_REACTIVATED,
        AuditEntityType.AIRLINE,
        AIRLINE,
        3,
      ),
    ]);

    const page = await service.list(1);

    expect(
      page.items.map((item) => [
        item.actorName,
        item.entityName,
        item.entityDetail,
      ]),
    ).toEqual([
      ['Platform Admin', 'Mona Hotel', 'mona@example.com'],
      ['Platform Admin', 'Nile View Hotel', '12 Corniche El Nil'],
      ['Platform Admin', 'EgyptAir', 'MS'],
    ]);
  });

  it('gives null for an account that no longer exists and for other kinds', async () => {
    const { service } = setup([
      row(AuditAction.ACCOUNT_SUSPENDED, AuditEntityType.ACCOUNT, GONE, 1),
      row(AuditAction.CONTENT_HIDDEN, AuditEntityType.POST, POST, 2),
    ]);

    const page = await service.list(1);

    for (const item of page.items) {
      expect(item.entityName).toBeNull();
      expect(item.entityDetail).toBeNull();
    }
    expect(page.items[1].entityId).toBe(POST);
  });

  it('never takes a label from another kind with the same id', async () => {
    // A post whose id equals the account id must not get the account name.
    const { service } = setup([
      row(AuditAction.ACCOUNT_REACTIVATED, AuditEntityType.ACCOUNT, ACCOUNT, 1),
      row(AuditAction.CONTENT_DELETED, AuditEntityType.POST, ACCOUNT, 2),
    ]);

    const page = await service.list(1);

    expect(page.items[0].entityName).toBe('Mona Hotel');
    expect(page.items[1].entityName).toBeNull();
  });

  it('asks each collection once, with each id once, and skips unused ones', async () => {
    const { service, users, hotelModel, airlineModel } = setup([
      row(AuditAction.ACCOUNT_SUSPENDED, AuditEntityType.ACCOUNT, ACCOUNT, 1),
      row(AuditAction.ACCOUNT_REACTIVATED, AuditEntityType.ACCOUNT, ACCOUNT, 2),
      row(AuditAction.CONTENT_HIDDEN, AuditEntityType.POST, POST, 3),
    ]);

    await service.list(1);

    expect(users.findNamesAndEmailsByIds).toHaveBeenCalledTimes(1);
    expect(users.findNamesAndEmailsByIds).toHaveBeenCalledWith([ACCOUNT]);
    expect(hotelModel.find).not.toHaveBeenCalled();
    expect(airlineModel.find).not.toHaveBeenCalled();
  });
});
