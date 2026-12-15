import { SHELL_SEED_PASSWORD } from './shell-env';
import { type Connection, createConnection } from 'mongoose';
import {
  assertBackendRunning,
  assertEvalDatabase,
  fail,
  readCheckedSettings,
  readEvaluationDate,
  requirePassword,
} from './eval-checks';
import { EVAL_DATABASE } from './eval-data';
import { runSeed } from './run-seed';

/**
 * One by one, because the Atlas user has readWrite only, which may drop a
 * collection but not the database. The indexes go too; the seed builds them again.
 */
async function dropCollections(connection: Connection): Promise<number> {
  const found = await connection.listCollections();
  // MongoDB owns the system collections and refuses to drop them.
  const names = found
    .map(({ name }) => name)
    .filter((name) => !name.startsWith('system.'));
  for (const name of names) await connection.dropCollection(name);
  return names.length;
}

// npm run seed:eval:reset -- YYYY-MM-DD
// Empties the evaluation database and seeds it again. Uploaded files stay in
// uploads/. Every check runs before the delete, so a bad argument deletes nothing.
async function main(): Promise<void> {
  const password = requirePassword(SHELL_SEED_PASSWORD);
  const d = readEvaluationDate(process.argv.slice(2));
  const { uri, port } = await readCheckedSettings();
  await assertBackendRunning(port);

  const connection = await createConnection(uri).asPromise();
  try {
    // Asked of the connection itself as well, right before the delete.
    assertEvalDatabase(connection.db?.databaseName);
    const dropped = await dropCollections(connection);
    process.stdout.write(
      `- ${dropped} collections of ${EVAL_DATABASE} dropped\n`,
    );
  } finally {
    await connection.close();
  }
  await runSeed(d, password, port);
}

main().catch((error: unknown) => fail('Evaluation reset', error));
