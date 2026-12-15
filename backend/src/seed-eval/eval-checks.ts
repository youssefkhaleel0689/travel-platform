import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { parseDateOnly } from '../common/dates';
import { toAirportLocalDateKey } from '../common/time/airport-time';
import { passwordRuleViolation } from '../common/validation/password';
import { EVAL_DATABASE } from './eval-data';

// Everything that must be true before a seed:eval script may touch a database.

export const cairoToday = (): string =>
  toAirportLocalDateKey(new Date(), 'Africa/Cairo');

/** D from the command line: a real date, today or later. */
export function readEvaluationDate(argv: readonly string[]): string {
  const value = argv.find((arg) => !arg.startsWith('-'));
  if (value === undefined) {
    throw new Error(
      'Give the evaluation date, e.g. npm run seed:eval -- 2027-01-10',
    );
  }
  try {
    parseDateOnly(value);
  } catch {
    throw new Error(`"${value}" is not a real date: use YYYY-MM-DD`);
  }
  if (value < cairoToday()) {
    throw new Error(`The evaluation date ${value} is in the past`);
  }
  return value;
}

/** The demo password, which must come from the shell (see shell-env.ts). */
export function requirePassword(value: string | undefined): string {
  if (value === undefined || value === '') {
    throw new Error(
      'SEED_EVAL_PASSWORD is not set. Set it in this shell, not in .env. ' +
        "In PowerShell: $env:SEED_EVAL_PASSWORD = '<demo password>'",
    );
  }
  const violation = passwordRuleViolation(value);
  if (violation) throw new Error(`SEED_EVAL_PASSWORD: ${violation}`);
  return value;
}

/** The database name in a MongoDB URI, or null when it names none. */
export function databaseNameOf(uri: string): string | null {
  const match = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)/.exec(uri);
  return match ? match[1] : null;
}

export function assertEvalDatabase(name: string | null | undefined): void {
  if (name !== EVAL_DATABASE) {
    throw new Error(
      `Refused: the database is "${name ?? '(none named)'}", not ` +
        `"${EVAL_DATABASE}". Nothing was written.`,
    );
  }
}

@Module({})
class SettingsModule {}

export interface CheckedSettings {
  /** Holds the database credentials: never print it. */
  uri: string;
  port: string;
}

/**
 * Reads the settings the way the app does, without starting the app: its jobs
 * would already write to the database before the name could be checked.
 */
export async function readCheckedSettings(): Promise<CheckedSettings> {
  const settings = await NestFactory.createApplicationContext(
    { module: SettingsModule, imports: [ConfigModule.forRoot()] },
    { logger: false, abortOnError: false },
  );
  try {
    const config = settings.get(ConfigService);
    const uri = config.getOrThrow<string>('MONGODB_URI');
    assertEvalDatabase(databaseNameOf(uri));
    return { uri, port: config.get<string>('PORT') || '3000' };
  } finally {
    await settings.close();
  }
}

/**
 * Bookings are confirmed by the webhook of the running backend, so seeding
 * cannot finish without it. Checked first, before anything is written or dropped.
 */
export async function assertBackendRunning(port: string): Promise<void> {
  try {
    await fetch(`http://localhost:${port}/api`);
  } catch {
    throw new Error(
      `No backend on http://localhost:${port}. Start it, and "stripe listen ` +
        `--forward-to localhost:${port}/api/payments/webhook", then run this again.`,
    );
  }
}

/** The message of an error, with any key or database URI in it blanked out. */
export function messageOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/\b(?:sk|rk|pk|whsec)_[\w*]+/g, '[key]')
    .replace(/mongodb(?:\+srv)?:\/\/\S+/g, '[database URI]');
}

/**
 * Ends a script with its error. Not through the Nest logger: reading the settings
 * switches that off, and a refusal must always be seen.
 */
export function fail(what: string, error: unknown): never {
  process.stderr.write(`${what} failed: ${messageOf(error)}\n`);
  process.exit(1);
}
