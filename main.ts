// DUSTLINE KARTS: SLIPSTREAM CHAIN — hand-in program (Node 22, stdlib only).
// Copies the static game (game/) and its screenshots into the output
// directory and writes dossier.json with the vendored make.fun library, so
// the grader and the judge read exactly the files in this repository.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory is a mount point in the grader: create it if needed,
// never delete it. Dotfiles stay behind — only the game ships.
mkdirSync(out, { recursive: true });
const keepPublic = (src: string) => !src.split('/').some((part) => part.startsWith('.') && part.length > 1);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true, filter: keepPublic });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true, filter: keepPublic });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly here rather than at the gate if the cover set is wrong:
// the judge reads 3 or 4 real renders, the first by name is the cover.
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error('dustline-karts: expected 3-4 screenshots, found ' + shots.length);
  process.exit(1);
}
console.log('dustline-karts: cover ' + shots[0] + ', ' + shots.length + ' screenshots');

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('dustline-karts: game + screenshots copied, dossier.json ' + dossier.length + ' bytes');
