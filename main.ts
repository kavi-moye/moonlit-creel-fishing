// Moonlit Creel — hand-in program.
//
// Copies game/ and screenshots/ from beside this file into the output
// directory (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json there with the kit's buildDossier, under the
// scorer's caps. Runs on Node 22 standard library only, twice the same.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text_max_bytes shapes the dossier bytes; the rest
// refuse what the scorer would refuse (over 4 screenshots, one over
// 256 KiB, over 993 entries or 48 MiB in game/, a path over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Moonlit Creel handed in: dossier.json ${dossier.length} bytes in ${out}`);
