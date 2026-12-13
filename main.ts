// PAPAN PASANG — Wayang Tide Tactics: entry hand-in program.
//
// Copies this repository's game/ (the static browser game) and screenshots/
// (four real renders, the first is the cover) into the output directory —
// /output in the grader, or $MAKEFUN_OUTPUT_DIR outside it — then writes
// dossier.json with buildDossier from the kit's vendor/makefun-game.ts,
// copied unchanged. Node 22 standard library only; no network, no browser,
// fully deterministic: the same repository always hands in the same bytes.

import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps this bounty is scored under. Passing them to buildDossier makes
// this program refuse exactly where the scorer would refuse.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(fromDir: string, toDir: string): number {
  mkdirSync(toDir, { recursive: true });
  let copied = 0;
  // Sorted entries: copy order never depends on filesystem listing order.
  for (const name of readdirSync(fromDir).sort()) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    if (statSync(from).isDirectory()) {
      copied += copyTree(from, to);
    } else {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
const shotFiles = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, CAPS));
console.log(
  'PAPAN PASANG handed in: ' + gameFiles + ' game files, ' +
  shotFiles + ' screenshots, dossier.json written to ' + outputDir,
);
