// Imported FIRST by every seed:eval script, before anything that loads
// backend/.env into process.env. What is read here can therefore only have come
// from the shell, which is the rule for the demo password: it is never in .env,
// never in the code and never printed.
export const SHELL_SEED_PASSWORD: string | undefined =
  process.env.SEED_EVAL_PASSWORD;

// The seeded addresses are not real mailboxes, so these scripts send no email. A
// value set here wins over backend/.env, for this process only.
process.env.SMTP_ENABLE = 'false';
