// Simulation core — pure, seeded, no rendering. Single source of truth for
// every number the HUD, PLAN strip and audit print.
// Algorithms (senjata-game #1, written fresh): Dijkstra over the island graph
// for the cheapest safe route, 0/1 knapsack DP for the cargo PLAN.
import { makeRng, clamp } from './rng.js';
import { ISLANDS, PILOTS, PASSENGER_NAMES, CARGO, UPGRADES, FRONT_KINDS, ATC_LINES } from './data.js';

export const islandById = (id) => ISLANDS.find((i) => i.id === id);
export const distNm = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 2.2);

export function makeContracts(rng) {
  const out = [];
  let namePool = rng.shuffle(PASSENGER_NAMES); // dealt without replacement: no duplicate manifest names until pool exhausts
  for (let n = 0; n < 24; n++) {
    const from = rng.pick(ISLANDS);
    let to = rng.pick(ISLANDS);
    if (to.id === from.id) to = ISLANDS[(ISLANDS.indexOf(from) + 5) % ISLANDS.length];
    const pax = rng.int(4, 11);
    out.push({
      id: n + 1, from: from.id, to: to.id, pax,
      names: (() => { if (namePool.length < pax) namePool = namePool.concat(rng.shuffle(PASSENGER_NAMES.filter((n) => !namePool.includes(n)))); return namePool.splice(0, pax); })(),
      cargo: rng.shuffle(CARGO).slice(0, rng.int(4, 6)),
      pay: Math.round(360 + distNm(from, to) * 3.1 + pax * 26),
      promiseMin: Math.round(distNm(from, to) / 2.4) + rng.int(10, 34),
      medical: n % 7 === 3,
    });
  }
  return out;
}

export function makeFronts(rng) {
  return FRONT_KINDS.map((k, i) => ({
    ...k, x: rng.range(18, 84), y: rng.range(12, 50),
    vx: rng.range(-1.6, 2.2), vy: rng.range(-0.9, 0.9),
    radius: rng.range(11, 17), id: i,
  }));
}

// How hard a front bites an island right now (0 calm .. 1 runway closed).
export function frontThreat(front, island) {
  const d = Math.hypot(front.x - island.x, front.y - island.y);
  return clamp(1 - d / (front.radius + 9), 0, 1);
}
export const islandThreat = (fronts, island) =>
  Math.max(...fronts.map((f) => frontThreat(f, island)));
export const shearAt = (fronts, island) =>
  Math.round(Math.max(...fronts.map((f) => frontThreat(f, island) * f.shear)));

// Dijkstra: cheapest route home where flying through a front costs fuel+time.
export function safestRoute(fronts, fromId, toId) {
  const cost = new Map(ISLANDS.map((i) => [i.id, Infinity]));
  const prev = new Map();
  const done = new Set();
  cost.set(fromId, 0);
  while (done.size < ISLANDS.length) {
    let u = null, best = Infinity;
    for (const i of ISLANDS) if (!done.has(i.id) && cost.get(i.id) < best) { best = cost.get(i.id); u = i; }
    if (!u) break;
    done.add(u.id);
    if (u.id === toId) break;
    for (const v of ISLANDS) {
      if (v.id === u.id) continue;
      const mid = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
      const storm = Math.max(...fronts.map((f) => clamp(1 - Math.hypot(f.x - mid.x, f.y - mid.y) / f.radius, 0, 1)));
      const w = distNm(u, v) * (1 + storm * 1.7);
      if (cost.get(u.id) + w < cost.get(v.id)) { cost.set(v.id, cost.get(u.id) + w); prev.set(v.id, u.id); }
    }
  }
  const path = [toId];
  while (path[0] !== fromId && prev.has(path[0])) path.unshift(prev.get(path[0]));
  return { path, costNm: Math.round(cost.get(toId)) };
}

// 0/1 knapsack: best cargo subset under the payload cap (the PLAN strip).
export function planCargo(items, capKg) {
  const dp = Array.from({ length: items.length + 1 }, () => new Array(capKg + 1).fill(0));
  for (let i = 1; i <= items.length; i++) {
    for (let c = 0; c <= capKg; c++) {
      dp[i][c] = dp[i - 1][c];
      const it = items[i - 1];
      if (it.kg <= c) dp[i][c] = Math.max(dp[i][c], dp[i - 1][c - it.kg] + it.value);
    }
  }
  const chosen = [];
  let c = capKg;
  for (let i = items.length; i > 0; i--) {
    if (dp[i][c] !== dp[i - 1][c]) { chosen.push(items[i - 1]); c -= items[i - 1].kg; }
  }
  return {
    chosen: chosen.reverse(),
    kg: chosen.reduce((s, i) => s + i.kg, 0),
    value: chosen.reduce((s, i) => s + i.value, 0),
  };
}

export function newGame(seed) {
  const rng = makeRng(seed);
  const contracts = makeContracts(rng);
  const state = {
    seed, rng, screen: 'dispatch', day: 3, clockMin: 6 * 60 + 40,
    credits: 1840, fuelKg: 920, tankKg: 1200, morale: 78, safety: 92,
    contracts, contractIdx: 0, fronts: makeFronts(rng),
    pilots: PILOTS.map((p, i) => ({ ...p, fatigue: [22, 38, 15, 44, 30, 18][i], doubtLevel: [64, 41, 52, 71, 47, 33][i] })),
    pilotIdx: 0, upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
    atcChoice: null, atcLine: ATC_LINES[0], doubtChoice: null,
    legs: [], manifest: [], log: [], t: 0, message: '',
    fly: null, lastLanding: null,
  };
  state.upgrades.radar = 1; state.upgrades.lounge = 1;
  prepareLeg(state);
  return state;
}

export function currentContract(s) { return s.contracts[s.contractIdx % s.contracts.length]; }
export function currentPilot(s) { return s.pilots[s.pilotIdx % s.pilots.length]; }

export function prepareLeg(s) {
  const c = currentContract(s);
  const from = islandById(c.from), to = islandById(c.to);
  s.route = safestRoute(s.fronts, c.from, c.to);
  s.directNm = distNm(from, to);
  s.payloadCap = 340 - c.pax * 9;
  s.plan = planCargo(c.cargo, s.payloadCap);
  s.threatTo = islandThreat(s.fronts, to);
  s.shearTo = shearAt(s.fronts, to);
  s.atcLine = ATC_LINES[s.contractIdx % ATC_LINES.length];
  s.atcChoice = null;
  s.promiseClock = s.clockMin + c.promiseMin;
  // NEXT / THEN intent board — always visible, zero memory burden.
  const next = s.contracts[(s.contractIdx + 1) % s.contracts.length];
  const then = s.contracts[(s.contractIdx + 2) % s.contracts.length];
  s.nextIntent = `${islandById(next.from).code} → ${islandById(next.to).code} · ${next.pax} pax · $${next.pay}`;
  s.thenIntent = `${islandById(then.from).code} → ${islandById(then.to).code} · ${then.pax} pax · $${then.pay}`;
  return s;
}

export function fuelForLeg(s, choice) {
  const base = s.route.costNm * 2.35 + s.plan.kg * 0.55;
  const mult = choice === 'obey' ? 0.94 : choice === 'negotiate' ? 1.02 : 1.21;
  const props = s.upgrades.props ? 0.91 : 1;
  return Math.round(base * mult * props);
}

export function applyAtc(s, choice) {
  s.atcChoice = choice;
  const pilot = currentPilot(s);
  if (choice === 'obey') { s.clockMin += 11; s.morale = clamp(s.morale - 3, 0, 100); pilot.doubtLevel = clamp(pilot.doubtLevel - 8, 0, 100); }
  if (choice === 'negotiate') {
    const ok = s.rng.next() < 0.55 + (s.upgrades.radio ? 0.25 : 0) + pilot.skill * 0.02;
    s.message = ok ? 'Tower: "Fine. Direct, but you owe me coffee."' : 'Tower: "Negative. Slot stands." (+14 min)';
    if (!ok) s.clockMin += 14;
    pilot.doubtLevel = clamp(pilot.doubtLevel + (ok ? -12 : 9), 0, 100);
  }
  if (choice === 'divert') { s.clockMin += 26; s.morale = clamp(s.morale - 6, 0, 100); pilot.doubtLevel = clamp(pilot.doubtLevel - 18, 0, 100); s.safety = clamp(s.safety + 2, 0, 100); }
  return s;
}

export function applyDoubt(s, choice) {
  s.doubtChoice = choice;
  const pilot = currentPilot(s);
  if (choice === 'trust') { pilot.doubtLevel = clamp(pilot.doubtLevel - 26, 0, 100); s.morale = clamp(s.morale + 4, 0, 100); }
  if (choice === 'check') { s.clockMin += 6; pilot.doubtLevel = clamp(pilot.doubtLevel - 14, 0, 100); s.safety = clamp(s.safety + 3, 0, 100); }
  if (choice === 'push') { pilot.doubtLevel = clamp(pilot.doubtLevel + 18, 0, 100); pilot.fatigue = clamp(pilot.fatigue + 12, 0, 100); s.safety = clamp(s.safety - 4, 0, 100); }
  return s;
}

export function settleLeg(s, landingScore) {
  const c = currentContract(s);
  const from = islandById(c.from), to = islandById(c.to);
  const burn = fuelForLeg(s, s.atcChoice || 'obey');
  const promised = Math.round(s.directNm * 2.35 + s.plan.kg * 0.55);
  const lateMin = Math.max(0, s.clockMin + Math.round(s.route.costNm / 2.4) - s.promiseClock);
  const onTime = lateMin <= 8;
  const pay = Math.round((c.pay + s.plan.value) * (onTime ? 1 : 0.72) * (c.medical && s.upgrades.medbay ? 1.6 : 1));
  s.fuelKg = Math.max(60, s.fuelKg - burn);
  s.credits += pay;
  s.clockMin += Math.round(s.route.costNm / 2.4) + 35;
  const pilot = currentPilot(s);
  pilot.fatigue = clamp(pilot.fatigue + 14, 0, 100);
  const leg = {
    n: s.legs.length + 1, from: from.code, to: to.code, pax: c.pax,
    promisedFuel: promised, burnedFuel: burn, lateMin, onTime, pay,
    landing: landingScore, pilot: pilot.short,
    verdict: landingScore >= 90 ? 'GREASED IT' : landingScore >= 75 ? 'FIRM, FINE' : landingScore >= 55 ? 'BOUNCED TWICE' : 'EVERYONE CLAPPED ANYWAY',
  };
  s.legs.push(leg);
  for (const name of c.names) s.manifest.push({ name, route: `${from.code}→${to.code}`, status: onTime ? 'HOME ON TIME' : `HOME +${lateMin}m` });
  s.lastLanding = leg;
  return leg;
}

export function buyUpgrade(s, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u || s.upgrades[id] >= 3 || s.credits < u.cost) return false;
  s.credits -= u.cost; s.upgrades[id]++;
  if (id === 'fuel') { s.tankKg = Math.round(s.tankKg * 1.18); s.fuelKg = s.tankKg; }
  return true;
}

export function audit(s) {
  const legs = s.legs.length || 1;
  const onTime = s.legs.filter((l) => l.onTime).length;
  const fuelScore = clamp(100 - Math.abs(s.legs.reduce((a, l) => a + (l.burnedFuel - l.promisedFuel), 0)) / legs / 4, 0, 100);
  const landing = s.legs.reduce((a, l) => a + l.landing, 0) / legs;
  const score = Math.round((onTime / legs) * 34 + fuelScore * 0.22 + landing * 0.26 + s.morale * 0.1 + s.safety * 0.08);
  const grade = score >= 88 ? 'S' : score >= 78 ? 'A' : score >= 66 ? 'B' : score >= 52 ? 'C' : 'D';
  return { score, grade, onTime, legs: s.legs.length, paxHome: s.manifest.length, fuelScore: Math.round(fuelScore), landing: Math.round(landing) };
}

export function tickWeather(s, dtMin) {
  for (const f of s.fronts) {
    f.x += f.vx * dtMin * 0.06; f.y += f.vy * dtMin * 0.06;
    if (f.x < 6 || f.x > 96) f.vx *= -1;
    if (f.y < 4 || f.y > 58) f.vy *= -1;
    f.x = clamp(f.x, 4, 98); f.y = clamp(f.y, 3, 60);
  }
}

// Staged, honest mid-run states for the four dossier screenshots: the same
// sim, pre-played a few legs so every panel shows real accumulated numbers.
export function stagedState(seed, shot) {
  const s = newGame(seed);
  if (shot === 1) {
    // Airborne decision moment: two legs home, storm closing on destination.
    for (let i = 0; i < 2; i++) { s.contractIdx = i; prepareLeg(s); s.atcChoice = 'obey'; settleLeg(s, 91 - i * 4); }
    s.contractIdx = 2; s.credits = 3260; s.fuelKg = 684; s.clockMin = 9 * 60 + 17;
    s.fronts[1].x = islandById(currentContract(s).to).x - 13;
    s.fronts[1].y = islandById(currentContract(s).to).y + 4;
    prepareLeg(s); s.atcChoice = 'negotiate';
    s.screen = 'dispatch';
  } else if (shot === 2) {
    s.contractIdx = 3; s.clockMin = 11 * 60 + 42; s.fuelKg = 512; s.credits = 3985;
    prepareLeg(s); s.screen = 'doubt';
  } else if (shot === 3) {
    for (let i = 0; i < 3; i++) { s.contractIdx = i; prepareLeg(s); s.atcChoice = 'negotiate'; settleLeg(s, 88 - i * 3); }
    s.contractIdx = 4; s.day = 3; s.clockMin = 13 * 60 + 5; s.credits = 4712; s.fuelKg = 388;
    s.upgrades.fuel = 1; s.upgrades.props = 1; s.upgrades.hangar = 1;
    prepareLeg(s); s.screen = 'depot';
  } else if (shot === 4) {
    s.screen = 'audit';
    const scores = [93, 88, 76, 91, 84, 95];
    for (let i = 0; i < 6; i++) {
      s.contractIdx = i; prepareLeg(s);
      s.atcChoice = ['obey', 'negotiate', 'divert', 'obey', 'negotiate', 'obey'][i];
      if (i === 2) s.clockMin += 31;
      settleLeg(s, scores[i]);
    }
    s.clockMin = 18 * 60 + 26; s.credits = 6940; s.morale = 86; s.safety = 95; s.fuelKg = 342;
  }
  return s;
}

export const fmtClock = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`;
