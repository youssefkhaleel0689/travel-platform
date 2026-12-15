import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { drawJpeg, drawPdf, drawPng } from './eval-images';

// dist/seed-eval -> dist -> backend -> repository root.
const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const OUTPUT_FILE = resolve(REPO_ROOT, 'eval-seed-output.md');
const FILES_DIR = resolve(REPO_ROOT, 'eval-seed-files');
const REAPPLY_HEADING = '## Reapplied right before the slot';

interface OutputRow {
  id: string;
  what: string;
  key: string;
}

function table(rows: readonly OutputRow[]): string {
  const cell = (text: string): string => text.replaceAll('|', '\\|');
  return [
    '| Seed ID | What | Real key |',
    '| --- | --- | --- |',
    ...rows.map((r) => `| ${r.id} | ${cell(r.what)} | ${cell(r.key)} |`),
  ].join('\n');
}

/** Collects the Seed ID -> real key table, prints it and writes the file. */
export class EvalOutput {
  private readonly rows: OutputRow[] = [];

  add(id: string, what: string, key: string): void {
    this.rows.push({ id, what, key });
  }

  step(text: string): void {
    process.stdout.write(`- ${text}\n`);
  }

  writeSeed(d: string): void {
    const text =
      `# Evaluation seed output\n\nEvaluation date D = ${d}. Written by ` +
      '`npm run seed:eval`; do not commit this file.\n\n' +
      'Every account below except A1 uses the password that was in ' +
      '`SEED_EVAL_PASSWORD` when it was created. A1 uses `ADMIN_PASSWORD` ' +
      `from \`backend/.env\`.\n\n${table(this.rows)}\n`;
    writeFileSync(OUTPUT_FILE, text);
    process.stdout.write(`\n${text}\nSaved to ${OUTPUT_FILE}\n`);
  }

  /** Replaces the last reapply section and leaves the seed table alone. */
  writeReapply(): void {
    let current = '';
    try {
      current = readFileSync(OUTPUT_FILE, 'utf8');
    } catch {
      // No seed output yet: the section is written on its own.
    }
    const section =
      `${REAPPLY_HEADING}\n\nAt ${new Date().toISOString()}.\n\n` +
      `${table(this.rows)}\n`;
    const before = current.split(REAPPLY_HEADING)[0].trimEnd();
    writeFileSync(OUTPUT_FILE, before ? `${before}\n\n${section}` : section);
    process.stdout.write(`\n${section}\nSaved to ${OUTPUT_FILE}\n`);
  }
}

/** IMG: the upload test files, in a folder that Git ignores by itself. */
export function writeTestFiles(): string {
  mkdirSync(FILES_DIR, { recursive: true });
  const jpeg = drawJpeg(0);
  const files: Record<string, Buffer> = {
    '.gitignore': Buffer.from('*\n'),
    'valid.jpg': jpeg,
    'valid.png': drawPng(1),
    'doc.pdf': drawPdf(),
    // A real picture padded after its end marker to just over the 5 MB limit.
    'big.jpg': Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024 + 1024)]),
    'airline-logo.png': drawPng(7),
    'hotel-photo.jpg': drawJpeg(9),
    'image-1.jpg': drawJpeg(2),
    'image-2.png': drawPng(3),
    'image-3.jpg': drawJpeg(4),
    'image-4.png': drawPng(5),
    'image-5.jpg': drawJpeg(6),
    'image-6.png': drawPng(8),
  };
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(resolve(FILES_DIR, name), content);
  }
  return FILES_DIR;
}
