// UI-1, L-03: TypeScript CLI script that converts design-tokens.tokens.json to CSS custom properties.
// Runs directly with Node.js (e.g. `node apps/plugin/scripts/tokens-to-css.ts`).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { convertTokensToCss } from './tokens-to-css-core.ts';

type CliOptions = {
  readonly inputPath: string;
  readonly outputPaths: readonly string[];
};

function parseArgs(argv: readonly string[], repoRoot: string): CliOptions {
  const defaultInput = resolve(repoRoot, 'design-tokens.tokens.json');
  const defaultOutputs = [
    resolve(repoRoot, 'apps/plugin/src/ui/tokens.css'),
    resolve(repoRoot, 'apps/web/src/app/tokens.css'),
  ];

  let inputPath = defaultInput;
  const customOutputs: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if ((arg === '--input' || arg === '-i') && next !== undefined) {
      inputPath = resolve(process.cwd(), next);
      i += 1;
      continue;
    }
    if ((arg === '--out' || arg === '-o') && next !== undefined) {
      customOutputs.push(resolve(process.cwd(), next));
      i += 1;
      continue;
    }
    throw new Error(`Unknown or incomplete argument: ${arg ?? ''}`);
  }

  return {
    inputPath,
    outputPaths: customOutputs.length > 0 ? customOutputs : defaultOutputs,
  };
}

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const repoRoot = resolve(scriptDir, '..', '..', '..');
  const { inputPath, outputPaths } = parseArgs(process.argv.slice(2), repoRoot);

  const rawText = readFileSync(inputPath, 'utf8');
  const rawJson: unknown = JSON.parse(rawText);
  const css = convertTokensToCss(rawJson);

  for (const outPath of outputPaths) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, css, 'utf8');
    process.stdout.write(`Wrote CSS variables to ${outPath}\n`);
  }
}

main();
