// Lantern Keeper hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — plain HTML, CSS and ES
// modules a desktop browser loads offline, with no library and no network
// request. This program copies game/ and screenshots/ next to itself into
// the output directory and writes dossier.json there with the vendored
// make.fun library, so the judge receives the game, its screenshots and a
// summary of both in one place.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   (then open the local address it prints)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirrored from the scorer: at most 4 screenshots of 256 KiB each, and
// the game tree stays far below the file-count and byte ceilings.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const shots = readdirSync(join(out, 'screenshots')).sort();
  for (const name of shots) {
    const bytes = statSync(join(out, 'screenshots', name)).size;
    console.log(`  screenshot ${name}: ${bytes} bytes`);
  }
  console.log(`Lantern Keeper: game, ${shots.length} screenshots and dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('Lantern Keeper: dossier refused —', err.message);
  process.exitCode = 1;
}
