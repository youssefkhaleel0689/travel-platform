import { ReferenceDataSeeder } from '../common/reference-data/seed/reference-data-seeder.service';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import { assertBackendRunning, messageOf } from './eval-checks';
import { emailOf, type EvalContext, openContext } from './eval-context';
import { EvalOutput, writeTestFiles } from './eval-output';
import { seedAccounts } from './seed-accounts';
import { seedBlog, seedModeration } from './seed-blog';
import {
  describeStripe,
  seedPaidBookings,
  seedPastFlightBooking,
  seedPastStays,
} from './seed-bookings';
import {
  assertSameEvaluationDate,
  describeFlights,
  idOf,
  seedFlights,
} from './seed-flights';
import { seedHotels } from './seed-hotels';
import { seedItineraries } from './seed-itineraries';

/**
 * Seeds the evaluation data for evaluation date D. Every step looks its rows up
 * by natural key first, so running it again adds only what is missing.
 */
export async function runSeed(
  d: string,
  password: string,
  port: string,
): Promise<void> {
  await assertBackendRunning(port);
  const out = new EvalOutput();
  const ctx = await openContext(d, out);
  try {
    await assertSameEvaluationDate(ctx);

    await ctx.get(ReferenceDataSeeder).seed();
    out.step('reference data ready');
    await seedAccounts(ctx, password);
    out.step('accounts ready');
    const flights = await seedFlights(ctx, password);
    out.step('airlines and flights ready');
    const hotels = await seedHotels(ctx, password);
    out.step('hotels and rooms ready');

    await assertBackendSharesDatabase(port, idOf(flights.airlines, 'AL1'));
    await seedPaidBookings(ctx, flights, hotels);
    await seedPastFlightBooking(ctx, flights);
    const { reviewIds } = await seedPastStays(ctx, hotels);
    await describeStripe(ctx);
    await describeFlights(ctx, flights);
    out.step('bookings, payments and reviews ready');

    const itineraries = await seedItineraries(ctx);
    out.step('itineraries ready');
    const blog = await seedBlog(ctx);
    await seedModeration(
      ctx,
      blog,
      idOf(reviewIds, 'V1'),
      idOf(itineraries, 'I7'),
    );
    out.step('blog and reports ready');
    await cacheRates(ctx);

    out.add('IMG', 'Upload test files', writeTestFiles());
    addManualRows(out);
    out.writeSeed(d);
  } finally {
    await ctx.close();
  }
}

/**
 * The webhook updates the database of the running backend. If that is another
 * one, the payments would be taken and no booking here would ever be confirmed.
 */
async function assertBackendSharesDatabase(
  port: string,
  airlineId: string,
): Promise<void> {
  const url = `http://localhost:${port}/api/airlines/${airlineId}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `The backend on port ${port} does not know the seeded airline AL1 ` +
        `(${response.status}): it uses another database. Restart it and run ` +
        'this again. No payment was made.',
    );
  }
}

/** FX1. The rest of the seed does not need it, so a failure is only reported. */
async function cacheRates(ctx: EvalContext): Promise<void> {
  try {
    const { rateDate, stale } = await ctx.get(ExchangeRatesService).getRates();
    ctx.out.add(
      'FX1',
      'Cached exchange rates',
      `rate date ${rateDate}${stale ? ', STALE: the FX API failed' : ''}`,
    );
  } catch (error) {
    ctx.out.add('FX1', 'Cached exchange rates', `FAILED: ${messageOf(error)}`);
  }
}

/** Rows that are prepared by hand or made live. */
function addManualRows(out: EvalOutput): void {
  out.add(
    'NEW-MOD',
    'Not seeded: use these live',
    `moderator ${emailOf('new-mod')}, registration ${emailOf('new-user')}`,
  );
  out.add(
    'AL3 / H3',
    'Not seeded: create live',
    'airline "Red Sea Wings", code RW, logo airline-logo.png; hotel "Safarny ' +
      'City Hotel", 5 Talaat Harb Street, Cairo, photo hotel-photo.jpg',
  );
  out.add(
    'U4, S1, HOLD-F5',
    'They expire: make them right before the slot',
    'npm run seed:eval:reapply',
  );
  out.add(
    'FXF',
    'FX failure test',
    'npm run seed:eval:reapply -- --fx-stale, with the backend started from a ' +
      "shell where $env:FXRATES_API_URL = 'http://127.0.0.1:9/latest'",
  );
  out.add(
    'CFG, BUILD, BON-MAIL',
    'Not seed data',
    'Settings, the saved next build output and the test inbox: do by hand',
  );
}
