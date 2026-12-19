// Entry: input, screen flow, and the playable chase flight (takeoff roll with
// ROTATE cue → thread 3 rings → flare landing scored 0-100).
import { draw, buttons, depotOffers, W, H } from './render.js';
import { loadArt } from './art.js';
import { newGame, stagedState, prepareLeg, applyAtc, applyDoubt, settleLeg, buyUpgrade, tickWeather, currentPilot } from './sim.js';
import { clamp } from './rng.js';
import { blip, radioChirp, ringChime, thud, engineHum } from './audio.js';
import { initScene3d, renderScene3d } from './scene3d.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = Number(params.get('shot') || 0);
let s = shot >= 1 && shot <= 4 ? stagedState(seed, shot) : newGame(seed);
s.paused = false;

const canvas = document.getElementById('game');
const glCanvas = document.getElementById('gl');
s.use3d = initScene3d(glCanvas);
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  glCanvas.style.width = canvas.style.width;
  glCanvas.style.height = canvas.style.height;
}
addEventListener('resize', fit); fit();
loadArt(() => {});
if (params.get('fly')) { // staged airborne moment for screenshots/QC
  s.atcChoice = 'negotiate'; s.pilots[0].doubtLevel = 18; startFlight();
  Object.assign(s.fly, { phase: 'rings', spd: 142, alt: 4280, ringsDone: 1, dist: 24.4, message: 'Ring 1/3 — clean through!' });
  spawnRing(); s.fly.ring.z = 0.55;
}
if (shot === 2) { // dossier shot 2: cockpit on final approach, decision live
  s.atcChoice = 'negotiate'; startFlight();
  Object.assign(s.fly, {
    phase: 'final', view: 'cockpit', spd: 94, alt: 640, dist: 1.9, ringsDone: 3,
    bank: 0.14, pitch: 0.16, vs: -540, hdg: 132, x: 0.08, y: 0.1,
    message: 'Final — PAPI 2 white 2 red. Commit or go around?',
  });
}

const keys = new Set();
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === 'p') s.paused = !s.paused;
  if (e.key === 'Escape' && s.screen === 'fly') { endFlight(false); return; }
  if (s.screen === 'dispatch') {
    if (e.key === '1') chooseAtc('obey');
    if (e.key === '2') chooseAtc('negotiate');
    if (e.key === '3') chooseAtc('divert');
    if (e.key === 'Enter') startFlight();
  } else if (s.screen === 'doubt') {
    if (e.key === '1') chooseDoubt('trust');
    if (e.key === '2') chooseDoubt('check');
    if (e.key === '3') chooseDoubt('push');
  } else if (s.screen === 'depot') {
    if (['1', '2', '3'].includes(e.key)) pickRefit(depotOffers(s)[Number(e.key) - 1].id);
    if (e.key === 'Enter') nextLeg();
  } else if (s.screen === 'fly' && s.fly) {
    if (e.key.toLowerCase() === 'c') s.fly.view = s.fly.view === 'cockpit' ? 'chase' : 'cockpit';
    if (e.key.toLowerCase() === 'g' && s.fly.phase === 'final') goAround();
    if (e.key === 'Enter' && s.fly.phase === 'final') commitLanding();
  }
  else if (s.screen === 'audit' && e.key === 'Enter') restart();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
  const b = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (b) activate(b.id);
});

function activate(id) {
  blip(660, 0.06, 'sine', 0.05);
  if (id.startsWith('atc-')) chooseAtc(id.slice(4));
  else if (id.startsWith('doubt-')) chooseDoubt(id.slice(6));
  else if (id.startsWith('buy-')) pickRefit(id.slice(4));
  else if (id === 'commit') commitLanding();
  else if (id === 'goaround') goAround();
  else if (id === 'fly') startFlight();
  else if (id === 'depart') nextLeg();
  else if (id === 'again') restart();
}
function chooseAtc(choice) { applyAtc(s, choice); radioChirp(); }
function chooseDoubt(choice) {
  applyDoubt(s, choice); radioChirp();
  s.screen = 'fly'; // doubt resolved mid-air, back to the rings
  if (s.fly) s.fly.message = 'Doubt answered. Rings ahead, Captain.';
}
function restart() { const keep = s.seed + 1; s = newGame(keep); s.paused = false; }
// Turnaround rule: exactly one of the three offered refits per stop.
function pickRefit(id) {
  if (s.depotPicked || !depotOffers(s).some((u) => u.id === id)) return;
  if (buyUpgrade(s, id)) { s.depotPicked = id; ringChime(); }
}
function commitLanding() {
  if (!s.fly || s.fly.phase !== 'final' || s.fly.committed) return;
  s.fly.committed = true; s.fly.message = 'Committed. Flare gently with ↑ over the strip.';
  radioChirp();
}
function goAround() {
  const f = s.fly; if (!f || f.phase !== 'final') return;
  f.phase = 'rings'; f.committed = false; f.alt = 2400; f.spd = 128;
  f.dist += 6; f.quality = Math.max(38, f.quality - 6); s.clockMin += 8;
  f.message = 'GO AROUND — climbing away. +8 min, passengers sigh.';
  spawnRing(); radioChirp();
}
function nextLeg() {
  s.contractIdx++; s.pilotIdx++;
  if (s.fuelKg < 420) { const uplift = Math.min(s.tankKg - s.fuelKg, 520); s.fuelKg += uplift; s.credits -= Math.round(uplift * 0.4); }
  prepareLeg(s); s.screen = 'dispatch'; s.message = ''; s.depotPicked = null;
}

function startFlight() {
  if (!s.atcChoice) applyAtc(s, 'obey');
  s.screen = 'fly';
  s.fly = {
    phase: 'roll', spd: 0, alt: 0, hdg: 87, x: 0, y: 0, bank: 0,
    dist: Math.max(9, s.directNm * 0.42), ringsDone: 0, ring: null,
    arrow: -0.5, message: 'Hold W — throttle up. Watch for ROTATE.', t: 0,
    doubtShown: false, quality: 100, view: 'chase', vs: 0, pitch: 0, committed: false,
  };
}
function spawnRing() {
  s.fly.ring = { x: s.rng.range(-0.55, 0.55), y: s.rng.range(-0.5, 0.45), z: 0 };
}
function endFlight(completed) {
  engineHum(false);
  if (!completed) { s.screen = 'dispatch'; s.fly = null; return; }
  const f = s.fly;
  const score = Math.round(clamp(f.quality - Math.abs(f.y) * 18 - Math.max(0, f.spd - 96) * 0.4, 38, 98));
  settleLeg(s, score);
  s.fly = null; s.depotPicked = null;
  s.screen = s.legs.length >= 6 ? 'audit' : 'depot';
  thud(); setTimeout(ringChime, 160);
}

function updateFly(dt) {
  const f = s.fly; if (!f) return;
  f.t += dt;
  const pilot = currentPilot(s);
  const wobble = (pilot.doubtLevel / 100) * 0.12;
  if (f.phase === 'roll') {
    if (keys.has('w')) f.spd += dt * 26;
    else f.spd = Math.max(0, f.spd - dt * 6);
    f.x = clamp(f.x + Math.sin(f.t * 2.2) * dt * 0.05, -0.4, 0.4); // forgiving auto-center
    engineHum(true, f.spd / 90);
    if (f.spd >= 68 && (keys.has('arrowup') || keys.has('w') && f.spd > 84)) {
      f.phase = 'rings'; f.alt = 240; f.vs = 900; f.pitch = -0.3; f.message = 'Airborne! Thread the gold rings.';
      spawnRing(); ringChime();
    } else if (f.spd >= 68) f.message = 'ROTATE! Press ↑ now.';
  } else if (f.phase === 'rings') {
    const steer = 1.15;
    if (keys.has('arrowleft') || keys.has('a')) { f.bank = clamp(f.bank - dt * 2.4, -1, 1); }
    else if (keys.has('arrowright') || keys.has('d')) { f.bank = clamp(f.bank + dt * 2.4, -1, 1); }
    else f.bank *= Math.pow(0.02, dt);
    f.x = clamp(f.x + f.bank * dt * steer + Math.sin(f.t * 3.1) * wobble * dt, -1, 1);
    if (keys.has('arrowup')) f.y = clamp(f.y - dt * 0.85, -1, 1);
    if (keys.has('arrowdown')) f.y = clamp(f.y + dt * 0.85, -1, 1);
    f.spd = clamp(f.spd + (keys.has('w') ? dt * 9 : -dt * 3), 74, 168);
    f.alt = clamp(2400 + f.y * -1500 + Math.sin(f.t) * 24, 700, 5200);
    f.vs = Math.round((keys.has('arrowup') ? 620 : keys.has('arrowdown') ? -640 : 40) + Math.sin(f.t * 2) * 60);
    f.pitch = clamp(f.y * 0.35, -0.4, 0.4);
    f.hdg = (87 + f.bank * 26 + 360) % 360;
    f.dist = Math.max(0, f.dist - dt * 0.55);
    engineHum(true, 0.55);
    if (!f.doubtShown && f.ringsDone >= 1 && pilot.doubtLevel >= 40) {
      f.doubtShown = true; s.screen = 'doubt'; engineHum(false); radioChirp(); return;
    }
    if (f.ring) {
      f.ring.z += dt * 0.42;
      f.arrow = Math.atan2(f.ring.y - f.y, f.ring.x - f.x);
      if (f.ring.z >= 1) {
        const err = Math.hypot(f.ring.x - f.x, f.ring.y - f.y);
        if (err < 0.34) { f.ringsDone++; f.message = `Ring ${f.ringsDone}/3 — clean through!`; ringChime(); }
        else { f.quality -= 13; f.message = 'Missed the ring — passengers felt that.'; thud(); }
        if (f.ringsDone >= 3) { f.phase = 'final'; f.ring = null; f.alt = 1500; f.message = 'Final approach — cockpit. Commit [Enter] or go around [G].'; }
        else spawnRing();
      }
    }
  } else if (f.phase === 'final') {
    f.spd = clamp(f.spd - dt * 7, 62, 168);
    const sink = keys.has('arrowup') ? 240 : f.committed ? 520 : 430;
    f.vs = -Math.round(sink * 1.15);
    f.pitch = keys.has('arrowup') ? -0.12 : 0.16;
    f.alt = Math.max(0, f.alt - dt * sink);
    f.x *= Math.pow(0.1, dt); f.bank *= Math.pow(0.05, dt);
    f.dist = Math.max(0, f.dist - dt * 0.4);
    f.arrow = -Math.PI / 2;
    engineHum(true, 0.3);
    if (f.alt <= 0) {
      if (f.spd > 104) f.quality -= 16;
      endFlight(true);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = shot ? 0 : Math.min(0.05, (now - last) / 1000); last = now; // staged shots freeze the sim
  if (!s.paused) {
    s.t += dt;
    tickWeather(s, dt * 0.9); // fronts visibly drift on the chart
    if (s.screen === 'fly') updateFly(dt);
  }
  if (s.use3d && (s.screen === 'dispatch' || s.screen === 'fly')) {
    const cockpit = s.screen === 'fly' && s.fly && (s.fly.phase === 'final' || s.fly.view === 'cockpit');
    renderScene3d(s, cockpit ? 'cockpit' : 'chase');
  }
  draw(ctx, s);
  const status = document.getElementById('status');
  if (status) status.textContent = `${s.screen} · day ${s.day} · legs home ${s.legs.length}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Test hook: lets the local sim test drive the same state the player sees.
window.__game = { get state() { return s; }, activate, startFlight };
