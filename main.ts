// THE WEATHER KEEPS YOUR PROMISES — every landing you promise, the storm
// rewrites. You are captain and dispatcher of one island airline: 12 islands,
// 24 contracts, 6 pilots with doubts, 3 weather fronts drifting live across
// the chart, ATC clearances you may obey, negotiate or divert around, named
// passengers and a knapsack cargo PLAN, 9 depot upgrades, and an audit
// manifest that grades the day S-D. Then you fly the leg yourself: takeoff
// roll, ROTATE cue, gold rings, waypoint arrow, scored flare landing.
// Deterministic seeded sim (Dijkstra safest-route + 0/1 knapsack, written
// fresh), generated original sprites with procedural fallback, zero
// dependencies, fully offline from game/. Revision v1 (19 Dec): airborne
// decision shot, pilot-doubt dialog over live instruments, 9-card depot,
// audit manifest; explicit LOADING ART gate before first frame.
//
// This program only hands the game in: it copies game/ and screenshots/
// beside this file into the output directory and writes dossier.json with
// the vendored library. It builds nothing and writes nothing into the
// repository, so it runs cleanly in a read-only checkout.
// Locally: `node serve.ts` to play, or
// `MAKEFUN_OUTPUT_DIR=out node main.ts` to produce the dossier by hand.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps for this bounty: 160 KiB of source text in the dossier,
// at most 4 screenshots of at most 256 KiB, game/ within its file/byte/path
// limits (kit.json: dossier 1.5 MiB, screenshots 3-4, long side <= 1280).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
