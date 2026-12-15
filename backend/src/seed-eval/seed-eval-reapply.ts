import './shell-env';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { User } from '../auth/schemas/user.schema';
import { SessionsService } from '../auth/sessions/sessions.service';
import { AccessTokenService } from '../auth/tokens/access-token.service';
import { UsersService } from '../auth/users/users.service';
import { addDays } from '../common/dates';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { ExchangeRateSnapshot } from '../exchange-rates/schemas/exchange-rate-snapshot.schema';
import { Flight } from '../flights/schemas/flight.schema';
import { cairoToday, fail, readCheckedSettings } from './eval-checks';
import { emailOf, type EvalContext, openContext } from './eval-context';
import { flightSpec } from './eval-data';
import { EvalOutput } from './eval-output';
import { recreateF5Hold } from './seed-bookings';

const MINUTE_MS = 60_000;
/** The login that locks an account (ACC-05). */
const FAILED_LOGINS = 5;
/** A session ends after 30 minutes without a request (ACC-19). */
const IDLE_MINUTES = 35;

/** U4: five real failed logins, so the lock and its expiry are the real ones. */
async function lockU4(ctx: EvalContext): Promise<void> {
  const { userId } = await ctx.loadActor('U4');
  // A lock of an earlier run would end before a new one is made.
  await ctx
    .model(User)
    .updateOne(
      { _id: new Types.ObjectId(userId) },
      { $set: { failedLoginAttempts: 0, lockedUntil: null } },
    )
    .exec();
  const users = ctx.get(UsersService);
  for (let n = 1; n <= FAILED_LOGINS; n++) {
    const result = await users.verifyCredentials(emailOf('U4'), randomUUID());
    if (result.kind === 'locked') {
      ctx.out.add(
        'U4',
        'Locked account',
        `${emailOf('U4')}, locked until ${result.lockedUntil.toISOString()}`,
      );
      return;
    }
  }
  throw new Error(`U4 is not locked after ${FAILED_LOGINS} failed logins`);
}

/** S1: a U2 session with no request for 35 minutes, and its cookies. */
async function addIdleSession(ctx: EvalContext): Promise<void> {
  const { userId } = await ctx.loadActor('U2');
  const session = await ctx
    .get(SessionsService)
    .create(userId, new Date(Date.now() - IDLE_MINUTES * MINUTE_MS));
  const accessToken = await ctx
    .get(AccessTokenService)
    .sign(userId, session.sessionId);
  ctx.out.add(
    'S1',
    `U2 session idle for ${IDLE_MINUTES} minutes: requests get 401`,
    `session ${session.sessionId}; cookie access_token (path /) = ` +
      `${accessToken}; cookie refresh_token (path /api/auth) = ` +
      session.refreshToken,
  );
}

/** HOLD-F5. */
async function holdF5(ctx: EvalContext): Promise<void> {
  await ctx.loadActor('V1');
  const flight = await ctx
    .model(Flight)
    .findOne({ flightNumber: flightSpec('F5').flightNumber })
    .lean<Flight>()
    .exec();
  if (!flight) throw new Error('F5 is missing: run seed:eval first');
  const hold = await recreateF5Hold(ctx, String(flight._id));
  ctx.out.add(
    'HOLD-F5',
    'V1, pending hold on F5',
    `${hold.status}, expires ${hold.holdExpiresAt.toISOString()}, id ` +
      String(hold._id),
  );
}

/**
 * FXF: makes the cached rates one day old, so the next request calls the FX API.
 * When that call fails, the app shows the saved rates and their date (ITN-18).
 */
async function ageRates(ctx: EvalContext): Promise<void> {
  const rates = ctx.model(ExchangeRateSnapshot);
  // Fetches them first when none are cached, or the cached ones are older.
  await ctx.get(ExchangeRatesService).getRates();
  const cached = await rates
    .findOne({ base: 'USD' })
    .lean<ExchangeRateSnapshot>()
    .exec();
  if (!cached) throw new Error('No exchange rates are cached');
  const rateDate = addDays(cached.rateDate, -1);
  await rates
    .updateOne(
      { base: 'USD' },
      { $set: { fetchedAt: addDays(cached.fetchedAt, -1), rateDate } },
    )
    .exec();
  ctx.out.add(
    'FXF',
    'Cached rates made one day old',
    `rate date ${rateDate.toISOString().slice(0, 10)}. Start the backend from ` +
      "a shell where $env:FXRATES_API_URL = 'http://127.0.0.1:9/latest' to " +
      'make the FX API fail; with the normal setting the next request refreshes',
  );
}

// npm run seed:eval:reapply [-- --fx-stale]
async function main(): Promise<void> {
  // PowerShell can drop the "--", and npm then takes the option for itself and
  // passes it on as npm_config_fx_stale.
  const fxStale =
    process.argv.includes('--fx-stale') ||
    process.env.npm_config_fx_stale === 'true';
  await readCheckedSettings();
  const out = new EvalOutput();
  const ctx = await openContext(cairoToday(), out);
  try {
    if (fxStale) {
      // Only this, so it can be used during the evaluation without touching
      // the lock, the session or the hold.
      await ageRates(ctx);
    } else {
      await lockU4(ctx);
      await addIdleSession(ctx);
      const { rateDate, stale } = await ctx
        .get(ExchangeRatesService)
        .getRates();
      out.add(
        'FX1',
        'Cached exchange rates',
        `rate date ${rateDate}${stale ? ', STALE: the FX API failed' : ''}`,
      );
      // Last: it has the shortest life, 10 minutes.
      await holdF5(ctx);
    }
    out.writeReapply();
  } finally {
    await ctx.close();
  }
}

main().catch((error: unknown) => fail('Evaluation reapply', error));
