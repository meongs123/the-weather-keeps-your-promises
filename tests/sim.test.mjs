// Local sim test: `node tests/sim.test.mjs` — counts, knapsack optimality,
// determinism, full 6-leg loop to audit. Exits non-zero on any failure.
import assert from 'node:assert';
import { newGame, stagedState, audit, settleLeg, prepareLeg, applyAtc, applyDoubt } from '../game/src/sim.js';
import { ISLANDS, PILOTS, UPGRADES } from '../game/src/data.js';

const s = newGame(7);
assert.equal(ISLANDS.length, 12);
assert.equal(s.contracts.length, 24);
assert.equal(PILOTS.length, 6);
assert.equal(s.fronts.length, 3);
assert.equal(UPGRADES.length, 9);

// Knapsack PLAN is provably optimal against brute force.
const items = s.contracts[0].cargo;
let best = 0;
for (let m = 0; m < (1 << items.length); m++) {
  let kg = 0, v = 0;
  items.forEach((it, i) => { if (m >> i & 1) { kg += it.kg; v += it.value; } });
  if (kg <= s.payloadCap) best = Math.max(best, v);
}
assert.equal(s.plan.value, best);
assert.ok(s.plan.kg <= s.payloadCap);

// Deterministic from seed.
const a = newGame(7), b = newGame(7);
assert.equal(JSON.stringify(a.contracts), JSON.stringify(b.contracts));
assert.equal(JSON.stringify(a.fronts), JSON.stringify(b.fronts));

// Full loop: 6 legs settle into an audit with every soul manifested.
for (let i = 0; i < 6; i++) {
  s.contractIdx = i; prepareLeg(s);
  applyAtc(s, ['obey', 'negotiate', 'divert'][i % 3]);
  applyDoubt(s, 'trust');
  settleLeg(s, 82 + i * 2);
}
const au = audit(s);
assert.equal(s.legs.length, 6);
assert.equal(au.paxHome, s.manifest.length);
assert.ok('SABCD'.includes(au.grade));

// Staged screenshot states are real sim states.
for (const shot of [1, 2, 3, 4]) assert.ok(stagedState(7, shot).screen);
assert.equal(stagedState(7, 4).legs.length, 6);
console.log(`sim test OK · audit grade ${au.grade} score ${au.score} · ${au.paxHome} souls home`);
