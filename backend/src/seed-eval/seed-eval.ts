import { SHELL_SEED_PASSWORD } from './shell-env';
import {
  fail,
  readCheckedSettings,
  readEvaluationDate,
  requirePassword,
} from './eval-checks';
import { runSeed } from './run-seed';

// npm run seed:eval -- YYYY-MM-DD
async function main(): Promise<void> {
  const password = requirePassword(SHELL_SEED_PASSWORD);
  const d = readEvaluationDate(process.argv.slice(2));
  const { port } = await readCheckedSettings();
  await runSeed(d, password, port);
}

main().catch((error: unknown) => fail('Evaluation seed', error));
