// main.ts — EMBERDEEP hand-in: copy the static game and its screenshots to
// the output directory and write the dossier the scorer recomputes.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = import.meta.dirname;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyEntryTree(name: string): void {
  const source = join(repoRoot, name);
  const target = join(outputDir, name);
  if (!existsSync(source)) throw new Error(`missing ${name}/ beside main.ts`);
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}

// The grader hands over an empty /output; local runs may reuse a directory,
// so each tree is replaced wholesale and stale files can never leak in.
mkdirSync(outputDir, { recursive: true });
copyEntryTree('game');
copyEntryTree('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`EMBERDEEP handed in: game/ + screenshots/ + dossier.json (${dossier.length} bytes) -> ${outputDir}`);
