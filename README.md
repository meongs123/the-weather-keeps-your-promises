# The Weather Keeps Your Promises — every landing you promise, the storm rewrites

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/meongs123/the-weather-keeps-your-promises/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/meongs123/the-weather-keeps-your-promises/reward.svg)

**12 islands · 24 contracts · 6 pilots · 3 weather fronts · 9 depot upgrades · 1 fuel gauge**

You are captain *and* dispatcher of one island airline. Every leg you promise
a landing time to named passengers — Auntie Prue, Milo the cellist, Grandma
Siti — and then three weather fronts (rain band, thunder cell, fog bank)
drift live across the chart and rewrite that promise. ATC offers a clearance
that may not match the sky. Your pilot has doubts, out loud. Then you fly the
leg yourself.

## The systems, enumerated

- **Living weather**: 3 fronts move on the chart in real time with drift
  arrows and labels; each island's wind shear and threat % are computed from
  front distance, and the forecast strip states every front's drift.
- **ATC two-way**: OBEY (+11 min, cheapest fuel), NEGOTIATE (a gamble the
  tower may refuse), or DIVERT (+26 min, safest) — every consequence printed
  on the button before you commit, fuel cost included.
- **Safest route**: Dijkstra over the 12-island graph, where flying through a
  front multiplies leg cost — the dashed chart route bends around weather.
- **Cargo PLAN**: a 0/1 knapsack DP picks the provably best cargo subset
  under the payload cap left by your passengers (insulin cold-box vs baby
  goats vs a three-tier wedding cake). The PLAN strip shows kg, value, items.
- **NEXT / THEN board**: the next two contracts are always on screen. Zero
  memory burden; every number sim-true from the seeded simulation.
- **6 pilots**: trait, skill, fatigue and a doubt level that wobbles the
  aircraft in flight. Mid-leg, your pilot asks for a word — TRUST, CHECK or
  PUSH ON, each with printed consequences.
- **You fly it**: takeoff roll with a flashing ROTATE cue at Vr 68 kt, chase
  view over textured islands and sea, gold rings to thread, waypoint arrow
  with distance, big digital ALT / SPD / HDG / DIST HUD, flare landing
  scored 0–100 ("GREASED IT" to "EVERYONE CLAPPED ANYWAY").
- **Turnaround depot**: 9 upgrades × 3 levels — fuel farm, storm radar,
  hangar crew, passenger lounge, feathered props, ATC hotline, reef tires,
  med bay kit, sunset livery.
- **Audit payoff**: after 6 legs, EVERYONE HOME — grade S–D, fuel promised
  vs burned per leg, and the full manifest of every soul you carried.
- **Deterministic**: seeded RNG (mulberry32), `?seed=N` replays a day exactly;
  `?shot=1..4` stages the four dossier screens from real pre-played sim states.

## Controls

- **1 / 2 / 3** — ATC and doubt choices · **Enter** — fly / next leg
- **W** — throttle · **↑** — rotate & flare · **A/D or ←/→** — bank · **↑/↓** — pitch
- **P** — pause · **Esc** — back to chart · mouse clicks every button

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node tests/sim.test.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts   # dossier hand-in (read-only safe)
```

Zero dependencies, fully offline: static files under `game/`, generated
original sprites (chroma-keyed WebP in `game/assets/`) with layered
procedural fallbacks, WebAudio synth for engine/radio/rings. MIT licensed.
