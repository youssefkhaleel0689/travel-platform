import type { INestApplicationContext, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { AppModule } from '../app.module';
import type { AuthenticatedUser } from '../common/auth/authenticated-user';
import { addDays, parseDateOnly, toDateKey } from '../common/dates';
import { UsersService } from '../auth/users/users.service';
import type { UploadedImage } from '../media/media.service';
import { assertEvalDatabase, cairoToday } from './eval-checks';
import { unknownPlaces } from './eval-data';
import type { EvalOutput } from './eval-output';

// The services use the session id only to end a login; no seed step does that.
const NO_SESSION = '000000000000000000000000';

/** The address of a seeded account, e.g. U1 -> u1@safarny-eval.example.com. */
export const emailOf = (seedId: string): string =>
  `${seedId.toLowerCase()}@safarny-eval.example.com`;

/** Everything a seed step needs: the services, the models, D and the accounts. */
export class EvalContext {
  private readonly actors = new Map<string, AuthenticatedUser>();

  constructor(
    private readonly app: INestApplicationContext,
    readonly d: string,
    readonly out: EvalOutput,
  ) {}

  get<T>(type: Type<T>): T {
    return this.app.get(type, { strict: false });
  }

  model<T>(schemaClass: Type<T>): Model<T> {
    return this.app.get<Model<T>>(getModelToken(schemaClass.name), {
      strict: false,
    });
  }

  /** D + n as YYYY-MM-DD. */
  day(n: number): string {
    return toDateKey(addDays(parseDateOnly(this.d), n));
  }

  /** History counts back from here, so it is before D and before now. */
  daysAgo(n: number): Date {
    const today = cairoToday();
    return addDays(parseDateOnly(this.d < today ? this.d : today), -n);
  }

  setActor(seedId: string, actor: Omit<AuthenticatedUser, 'sessionId'>): void {
    this.actors.set(seedId, { ...actor, sessionId: NO_SESSION });
  }

  actor(seedId: string): AuthenticatedUser {
    const actor = this.actors.get(seedId);
    if (!actor) throw new Error(`Account ${seedId} has not been seeded yet`);
    return actor;
  }

  /** Loads an account that an earlier seed:eval run created. */
  async loadActor(seedId: string): Promise<AuthenticatedUser> {
    const user = await this.get(UsersService).findByEmail(emailOf(seedId));
    if (!user) {
      throw new Error(`Account ${seedId} is missing: run seed:eval first`);
    }
    this.setActor(seedId, { userId: user.id, role: user.role });
    return this.actor(seedId);
  }

  close(): Promise<void> {
    return this.app.close();
  }
}

export function upload(name: string, buffer: Buffer): UploadedImage {
  return {
    originalname: name,
    mimetype: name.endsWith('.png') ? 'image/png' : 'image/jpeg',
    size: buffer.length,
    buffer,
  };
}

/**
 * Starts the app without an HTTP server. Call readCheckedSettings first: it
 * refuses any other database before the app can connect to it.
 */
export async function openContext(
  d: string,
  out: EvalOutput,
): Promise<EvalContext> {
  const unknown = unknownPlaces();
  if (unknown.length > 0) {
    throw new Error(`Not in the official dataset: ${unknown.join(', ')}`);
  }
  const app = await NestFactory.createApplicationContext(AppModule, {
    abortOnError: false,
    logger: ['error', 'warn'],
  });
  try {
    const connection = app.get<Connection>(getConnectionToken(), {
      strict: false,
    });
    assertEvalDatabase(connection.db?.databaseName);
    // The unique indexes must exist before the first insert, and the collections
    // before the first transaction, also right after a reset.
    await Promise.all(
      Object.values(connection.models).map((model) => model.init()),
    );
  } catch (error) {
    await app.close();
    throw error;
  }
  return new EvalContext(app, d, out);
}
