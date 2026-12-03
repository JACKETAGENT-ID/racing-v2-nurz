// Neon Harbor Nights — hand-in program for the best-racing-game bounty.
// Node 22, standard library only. The game is this repo's game/ folder:
// plain static files (game/index.html + ES modules + vendored Three.js)
// that a desktop browser loads offline. This program copies game/ and
// screenshots/ beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: text is capped at 160 KiB, at most
// 4 screenshots of 256 KiB each, game/ at most 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) stack.push(join(current, entry.name));
      else if (entry.isFile()) total += 1;
    }
  }
  return total;
}

// Fail fast on screenshots the gate would refuse, with the file named:
// buildDossier stops at its first refusal, so a bad shot list would hide
// behind a less useful error. The caps here mirror the scorer's own.
function checkScreenshots(dir: string): void {
  const shots = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length === 0) throw new Error('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > 4) throw new Error(`screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      throw new Error(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(join(dir, name)).size;
    if (bytes > 262144) throw new Error(`screenshots/${name} is ${bytes} bytes (max 262144)`);
  }
}

// Fail fast when the page itself is missing or over the gate's 1 MiB cap:
// copying a broken game/ first would only waste the dossier step.
function checkGameIndex(dir: string): void {
  const indexPath = join(dir, 'index.html');
  if (!existsSync(indexPath)) throw new Error('game/index.html is missing (the page a browser opens, at game/\'s root)');
  const bytes = lstatSync(indexPath).size;
  if (bytes > 1048576) throw new Error(`game/index.html is ${bytes} bytes (max 1048576)`);
}

mkdirSync(outDir, { recursive: true });
// A re-run into a reused output directory must not leak stale files from
// an earlier run: clear the three outputs, then rebuild them from scratch.
for (const stale of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outDir, stale), { recursive: true, force: true });
}
checkScreenshots(join(repoRoot, 'screenshots'));
checkGameIndex(join(repoRoot, 'game'));
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  const dossierBytes = lstatSync(join(outDir, 'dossier.json')).size;
  const gameFiles = countTree(join(outDir, 'game'));
  const shotFiles = readdirSync(join(outDir, 'screenshots'))
    .filter((name) => !name.startsWith('.')).length;
  console.log(`Neon Harbor Nights: dossier.json (${dossierBytes} bytes), `
    + `game/ ${gameFiles} files, screenshots/ ${shotFiles} files -> ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Neon Harbor Nights: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
