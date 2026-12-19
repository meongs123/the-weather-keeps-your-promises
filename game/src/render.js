// Renderer v2: 1280x800 logical canvas. Four screens, four jobs, one argument:
// (1) chase view, decision card mid-flight — COMMIT or GO AROUND over a living
//     cliff/sea/runway/storm world, goals checklist left, circular minimap,
//     radio portrait; (2) cockpit final approach — analog six-pack, PAPI,
//     commit/go-around; (3) turnaround — pick 1 of 3 giant refit cards;
// (4) captain's logbook audit — giant grade+score, every soul manifested.
// The playable flight reuses (1) for roll/rings and (2) for final (C toggles).
// Every number printed is read from sim state — sim-true, never typed in.
import { PAL, panel, roundRect, text, wrapText, bar, sprite, islandBlob, seaTexture, rainStreaks, cliff, apronProps, art } from './art.js';
import { ISLANDS, UPGRADES } from './data.js';
import { islandById, currentContract, currentPilot, fuelForLeg, audit, fmtClock } from './sim.js';
import { clamp } from './rng.js';

export const W = 1280, H = 800;
export let buttons = [];

function button(ctx, id, x, y, w, h, label, sub, opts = {}) {
  const active = opts.active, disabled = opts.disabled;
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,38,0.4)'; roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, '#8d8574'); g.addColorStop(1, '#6f675a'); }
  else if (active) { g.addColorStop(0, '#ffb703'); g.addColorStop(1, '#ff7a1a'); }
  else { g.addColorStop(0, opts.fill || '#fff8e6'); g.addColorStop(1, opts.fill2 || '#ffe3ae'); }
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = active ? '#7a2d00' : PAL.navy; ctx.lineWidth = active ? 4 : 2.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, label, x + w / 2, y + (sub ? h / 2 - 2 : h / 2 + 8), opts.size || 21, disabled ? '#e8e0cc' : PAL.ink, 900, 'center');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 22, 15.5, disabled ? '#ddd2b8' : '#5a4632', 700, 'center');
  ctx.restore();
  if (!disabled) buttons.push({ id, x, y, w, h });
}

// Hook banner, readable at 300px: one decision sentence + giant content strip.
function banner(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, W, 86);
  g.addColorStop(0, '#101d38'); g.addColorStop(0.6, '#173a5e'); g.addColorStop(1, '#0e5a6d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = PAL.orange; ctx.fillRect(0, 82, W, 4);
  text(ctx, 'EVERY LANDING YOU PROMISE, THE WEATHER REWRITES', 18, 40, 36, PAL.cream, 900);
  text(ctx, `${ISLANDS.length} ISLANDS · ${s.contracts.length} CONTRACTS · ${s.pilots.length} PILOTS · ${s.fronts.length} FRONTS · ${UPGRADES.length} REFITS · 1 FUEL GAUGE`,
    18, 72, 20, PAL.amber, 900);
  text(ctx, `DAY ${s.day}  ${fmtClock(s.clockMin)}`, 1262, 38, 30, '#ffffff', 900, 'right');
  text(ctx, `$${s.credits.toLocaleString('en-US')}   FUEL ${s.fuelKg}kg`, 1262, 70, 20, '#9fe8ff', 900, 'right');
}

function hudBox(ctx, x, y, label, value, unit, color = '#9fe8ff', w = 148) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,40,0.85)'; roundRect(ctx, x, y, w, 64, 10); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; roundRect(ctx, x, y, w, 64, 10); ctx.stroke();
  text(ctx, label, x + 12, y + 22, 15, color, 900);
  text(ctx, value, x + 12, y + 54, 30, '#ffffff', 900);
  text(ctx, unit, x + w - 10, y + 54, 15, color, 900, 'right');
  ctx.restore();
}

// Goals checklist — the day's promises, ticked from real sim state.
function goalsPanel(ctx, s, x, y, w, compact = false) {
  const c = currentContract(s), to = islandById(c.to);
  const rows = [
    [s.legs.length >= 2, `${s.legs.length}/6 legs home`],
    [false, `Land ${to.code} by ${fmtClock(s.promiseClock)}`],
    [s.manifest.length > 0, `${s.manifest.length} souls home, ${c.pax} aboard`],
    [s.fuelKg > 420, `Fuel ${s.fuelKg}kg — keep 420+`],
    [s.safety >= 90, `Safety ${s.safety}/100 · morale ${s.morale}`],
  ];
  const rh = compact ? 26 : 30, h = 40 + rows.length * rh + 8;
  panel(ctx, x, y, w, h, 'rgba(255,243,214,0.96)');
  text(ctx, "TODAY'S PROMISES", x + 14, y + 28, 17, PAL.red, 900);
  text(ctx, `${rows.filter((r) => r[0]).length}/${rows.length}`, x + w - 14, y + 28, 17, PAL.teal, 900, 'right');
  rows.forEach(([done, label], i) => {
    const ry = y + 40 + i * rh;
    ctx.save();
    ctx.fillStyle = done ? PAL.green : '#fff8e6';
    roundRect(ctx, x + 14, ry, 20, 20, 5); ctx.fill();
    ctx.strokeStyle = PAL.navy; ctx.lineWidth = 2; roundRect(ctx, x + 14, ry, 20, 20, 5); ctx.stroke();
    if (done) text(ctx, '✓', x + 24, ry + 17, 17, '#ffffff', 900, 'center');
    text(ctx, label, x + 44, ry + 16, compact ? 14.5 : 15.5, done ? '#5a7a5a' : PAL.ink, done ? 700 : 800);
    ctx.restore();
  });
  return h;
}

// Circular minimap: chart disc, islands, live fronts, Dijkstra route, plane.
function circleMinimap(ctx, s, cx, cy, r, planeFrac = null) {
  const c = currentContract(s);
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,38,0.45)'; ctx.beginPath(); ctx.arc(cx + 3, cy + 5, r + 6, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#1a7fae'); g.addColorStop(1, '#0a3d63');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  const mx = (ix) => cx + ((ix - 50) / 56) * r;
  const my = (iy) => cy + ((iy - 31) / 36) * r;
  ctx.strokeStyle = 'rgba(190,240,255,0.28)'; ctx.lineWidth = 1.4;
  for (const rr of [0.36, 0.68, 0.97]) { ctx.beginPath(); ctx.arc(cx, cy, r * rr, 0, 7); ctx.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.lineTo(cx + Math.cos(a) * r * 0.99, cy + Math.sin(a) * r * 0.99);
    ctx.stroke();
  }
  for (const f of s.fronts) {
    const fx = mx(f.x), fy = my(f.y), fr = (f.radius / 56) * r;
    const fg = ctx.createRadialGradient(fx, fy, 3, fx, fy, fr);
    fg.addColorStop(0, f.color + 'c4'); fg.addColorStop(0.65, f.color + '5c'); fg.addColorStop(1, f.color + '00');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + f.vx * r * 0.09, fy + f.vy * r * 0.09); ctx.stroke();
  }
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 3.4; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -s.t * 22;
  ctx.beginPath();
  s.route.path.forEach((id, i) => { const isl = islandById(id); i ? ctx.lineTo(mx(isl.x), my(isl.y)) : ctx.moveTo(mx(isl.x), my(isl.y)); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const isl of ISLANDS) {
    const hot = isl.id === c.from || isl.id === c.to;
    islandBlob(ctx, mx(isl.x), my(isl.y), hot ? r * 0.085 : r * 0.058, isl.hue, isl.code.charCodeAt(0) * 7 + isl.code.charCodeAt(1));
    if (hot) {
      ctx.strokeStyle = isl.id === c.to ? PAL.red : PAL.amber; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(mx(isl.x), my(isl.y), r * 0.13 + Math.sin(s.t * 4) * 1.6, 0, 7); ctx.stroke();
      text(ctx, isl.code, mx(isl.x), my(isl.y) - r * 0.16, Math.max(13, r * 0.13), '#ffffff', 900, 'center');
    }
  }
  const from = islandById(c.from), to = islandById(c.to);
  const pf = planeFrac ?? 0.46;
  const px = mx(from.x + (to.x - from.x) * pf), py = my(from.y + (to.y - from.y) * pf);
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -6); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 6); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, 7); ctx.stroke();
  ctx.strokeStyle = PAL.navy; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, 7); ctx.stroke();
  text(ctx, 'N', cx, cy - r - 12, 16, PAL.amber, 900, 'center');
  text(ctx, `${s.directNm} NM`, cx, cy + r + 24, 17, '#ffffff', 900, 'center');
  ctx.restore();
}

// Radio portrait: pilot bust in a ring + live line + doubt/fatigue/skill.
function radioPortrait(ctx, s, x, y, w, line) {
  const pilot = currentPilot(s);
  panel(ctx, x, y, w, 118, 'rgba(20,33,61,0.94)', PAL.amber);
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 52, y + 54, 42, 0, 7); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + 118);
  g.addColorStop(0, '#ffd98e'); g.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = g; ctx.fillRect(x + 8, y + 10, 88, 92);
  sprite(ctx, 'pilot', x + 12, y + 2, 80);
  ctx.restore();
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x + 52, y + 54, 42, 0, 7); ctx.stroke();
  ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(x + 88, y + 20, 6 + Math.sin(s.t * 5) * 1.4, 0, 7); ctx.fill();
  text(ctx, `${pilot.short} · ${pilot.trait.toUpperCase()}`, x + 106, y + 30, 15.5, PAL.amber, 900);
  wrapText(ctx, line, x + 106, y + 54, w - 120, 15, '#ffffff', 700, 1.28);
  text(ctx, `doubt ${pilot.doubtLevel} · fatigue ${pilot.fatigue} · skill ${pilot.skill}/10`, x + 106, y + 106, 14, '#9fe8ff', 800);
}

// Perspective runway: threshold bars, centreline, sequenced edge lights.
function runwayStrip(ctx, cx, cy, len, rot, t) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  const hw = len * 0.16;
  ctx.fillStyle = '#39424f';
  ctx.beginPath(); ctx.moveTo(-hw * 0.42, -len / 2); ctx.lineTo(hw * 0.42, -len / 2);
  ctx.lineTo(hw, len / 2); ctx.lineTo(-hw, len / 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-hw * 0.42, -len / 2); ctx.lineTo(-hw, len / 2);
  ctx.moveTo(hw * 0.42, -len / 2); ctx.lineTo(hw, len / 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * hw * 0.16 - 2, -len / 2 + 4, 4, len * 0.07);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3.4; ctx.setLineDash([len * 0.07, len * 0.06]);
  ctx.beginPath(); ctx.moveTo(0, -len * 0.36); ctx.lineTo(0, len * 0.46); ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i < 6; i++) {
    const f = i / 5, ly = -len / 2 + f * len, lx = hw * (0.42 + f * 0.58) + 5;
    ctx.fillStyle = Math.sin(t * 6 - i * 1.4) > 0 ? PAL.amber : '#fff3d6';
    ctx.beginPath(); ctx.arc(-lx, ly, 3.6, 0, 7); ctx.arc(lx, ly, 3.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Living chase world: sunset, sun-glitter sea, framing cliffs, islands,
// runway ahead, storm cell with rain, gold ring, hero plane large.
function chaseScene(ctx, s, x, y, w, h, opts = {}) {
  if (s.use3d) return; // real Three.js world renders behind this overlay
  ctx.save(); roundRect(ctx, x, y, w, h, opts.square ? 0 : 16); ctx.clip();
  const horizon = y + h * 0.58;
  const sky = ctx.createLinearGradient(x, y, x, horizon);
  sky.addColorStop(0, '#2a4d8f'); sky.addColorStop(0.45, '#e86a92'); sky.addColorStop(0.8, PAL.sky1); sky.addColorStop(1, PAL.sky2);
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h * 0.62);
  const sun = ctx.createRadialGradient(x + w * 0.72, y + h * 0.36, 8, x + w * 0.72, y + h * 0.36, w * 0.24);
  sun.addColorStop(0, 'rgba(255,240,190,0.95)'); sun.addColorStop(0.25, 'rgba(255,190,90,0.55)'); sun.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = sun; ctx.fillRect(x, y, w, h * 0.62);
  ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.36, h * 0.052, 0, 7); ctx.fill();
  for (let i = 0; i < 10; i++) {
    const cx = x + ((i * 197 + s.t * (7 + i * 1.6)) % (w + 260)) - 130;
    const cy = y + h * 0.07 + (i % 4) * h * 0.085, cr = h * (0.045 + (i % 3) * 0.02);
    ctx.fillStyle = i % 2 ? 'rgba(255,214,190,0.85)' : 'rgba(255,240,220,0.92)';
    for (const [ox, oy, orr] of [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.22, 0.75], [0.2, -0.4, 0.66]]) {
      ctx.beginPath(); ctx.arc(cx + ox * cr, cy + oy * cr * 0.5, cr * orr, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(74,90,140,0.55)';
  ctx.beginPath(); ctx.moveTo(x, horizon);
  for (let i = 0; i <= 8; i++) ctx.lineTo(x + (w / 8) * i, horizon - h * (0.02 + 0.035 * Math.abs(Math.sin(i * 1.9 + 2))));
  ctx.lineTo(x + w, horizon); ctx.closePath(); ctx.fill();
  const sea = ctx.createLinearGradient(x, horizon, x, y + h);
  sea.addColorStop(0, '#1b8fb8'); sea.addColorStop(0.4, PAL.sea); sea.addColorStop(1, PAL.deepSea);
  ctx.fillStyle = sea; ctx.fillRect(x, horizon, w, h * 0.42);
  ctx.fillStyle = 'rgba(255,205,110,0.32)';
  ctx.beginPath(); ctx.moveTo(x + w * 0.67, horizon); ctx.lineTo(x + w * 0.77, horizon);
  ctx.lineTo(x + w * 0.90, y + h); ctx.lineTo(x + w * 0.52, y + h); ctx.closePath(); ctx.fill();
  seaTexture(ctx, x, horizon, w, h * 0.42, s.t);
  islandBlob(ctx, x + w * 0.30, y + h * 0.70, h * 0.11, 150, 11);
  islandBlob(ctx, x + w * 0.52, y + h * 0.64, h * 0.07, 120, 23);
  if (!opts.noRunway) {
    islandBlob(ctx, x + w * 0.76, y + h * 0.78, h * 0.17, 165, 37);
    runwayStrip(ctx, x + w * 0.76, y + h * 0.78, h * 0.30, -0.10, s.t);
  }
  cliff(ctx, x - w * 0.02, y + h * 0.52, w * 0.21, h * 0.48, 7, false);
  cliff(ctx, x + w * 0.90, y + h * 0.60, w * 0.17, h * 0.40, 19, true);
  const ring = opts.noRing ? null : (opts.ring || { x: x + w * 0.60, y: y + h * 0.34, r: h * 0.075 });
  if (ring) { ctx.save();
  ctx.strokeStyle = 'rgba(255,183,3,0.45)'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r + 8 + Math.sin(s.t * 3) * 3, 0, 7); ctx.stroke();
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r - 6, 0, 7); ctx.stroke();
  ctx.restore(); }
  sprite(ctx, 'storm', x + w * 0.82, y + h * 0.02, w * 0.17);
  rainStreaks(ctx, x + w * 0.83, y + h * 0.24, w * 0.16, h * 0.34, s.t, 52);
  if (Math.sin(s.t * 2.3) > 0.86) {
    ctx.fillStyle = 'rgba(255,244,190,0.20)'; ctx.fillRect(x + w * 0.80, y, w * 0.20, h * 0.6);
  }
  const pw = opts.planeW || w * 0.52;
  const px = (opts.planeX ?? (x + w / 2)) - pw / 2;
  const py = (opts.planeY ?? (y + h * 0.50)) - pw * 0.24 + Math.sin(s.t * 1.7) * 5;
  ctx.fillStyle = 'rgba(6,30,50,0.30)';
  ctx.beginPath(); ctx.ellipse(px + pw / 2, y + h * 0.92, pw * 0.34, h * 0.022, 0, 0, 7); ctx.fill();
  sprite(ctx, 'plane', px, py, pw, { rot: (opts.bank || 0) * 0.16 });
  ctx.restore();
  if (!opts.square) {
    ctx.save(); ctx.strokeStyle = PAL.navy; ctx.lineWidth = 3.5; roundRect(ctx, x, y, w, h, 16); ctx.stroke(); ctx.restore();
  }
}

function bottomStrip(ctx, s, primaryId, primaryLabel, primarySub) {
  panel(ctx, 14, 700, 452, 86, 'rgba(255,243,214,0.97)');
  text(ctx, 'NEXT', 30, 732, 18, PAL.orange, 900);
  text(ctx, s.nextIntent, 100, 732, 19, PAL.ink, 900);
  text(ctx, 'THEN', 30, 764, 18, PAL.teal, 900);
  text(ctx, s.thenIntent, 100, 764, 19, PAL.ink, 900);
  panel(ctx, 478, 700, 452, 86, 'rgba(233,246,239,0.97)');
  text(ctx, `PLAN · KNAPSACK ${s.plan.kg}/${s.payloadCap}kg → $${s.plan.value}`, 494, 732, 18.5, '#14663c', 900);
  wrapText(ctx, s.plan.chosen.map((i) => i.name).join(' · ') || 'No cargo fits — passengers only.', 494, 758, 424, 15.5, PAL.ink, 700, 1.25);
  button(ctx, primaryId, 942, 700, 324, 86, primaryLabel, primarySub, { fill: '#ffd166', fill2: '#ff7a1a', size: 27 });
}

// ---- Shot 1: chase decision, mid-flight ------------------------------------
function drawDispatch(ctx, s) {
  const c = currentContract(s), pilot = currentPilot(s);
  const from = islandById(c.from), to = islandById(c.to);
  chaseScene(ctx, s, 0, 0, W, H, { square: true, planeW: 600, planeX: 620, planeY: 392 });
  banner(ctx, s);
  const alt = 2600 + (s.contractIdx * 640 + s.legs.length * 310) % 3400;
  const spd = 118 + (s.contractIdx * 9 + Math.round(s.shearTo)) % 42;
  const hdg = (Math.round(Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI) + 360) % 360;
  hudBox(ctx, 292, 100, 'ALTITUDE', alt.toLocaleString('en-US'), 'FT');
  hudBox(ctx, 452, 100, 'SPEED', String(spd), 'KT');
  hudBox(ctx, 612, 100, 'HEADING', `${String(hdg).padStart(3, '0')}°`, '');
  // waypoint arrow + distance to the ring
  ctx.save(); ctx.translate(800, 128); ctx.rotate(-0.5 + Math.sin(s.t * 2) * 0.06);
  ctx.fillStyle = PAL.amber; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-16, -15); ctx.lineTo(-7, 0); ctx.lineTo(-16, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, `${Math.max(4, Math.round(s.directNm * 0.42))}.4 NM`, 800, 176, 21, '#ffffff', 900, 'center');
  goalsPanel(ctx, s, 14, 100, 264);
  circleMinimap(ctx, s, 1128, 226, 112);
  // manifest + forecast chips, right column under the minimap
  panel(ctx, 994, 376, 272, 118, 'rgba(253,246,227,0.97)');
  text(ctx, `${c.pax} SOULS → ${to.code}${c.medical ? ' · MEDICAL' : ''}`, 1010, 404, 18, PAL.ink, 900);
  wrapText(ctx, c.names.slice(0, 4).join(' · ') + (c.names.length > 4 ? ` · +${c.names.length - 4} more` : ''), 1010, 430, 244, 15, '#4a3b28', 700, 1.3);
  text(ctx, `PAYS $${c.pay}+$${s.plan.value} · RWY ${to.rwy}`, 1010, 482, 15.5, PAL.teal, 900);
  panel(ctx, 994, 506, 272, 118, 'rgba(20,33,61,0.94)', PAL.amber);
  text(ctx, 'FORECAST — 3 FRONTS LIVE', 1010, 532, 15.5, PAL.amber, 900);
  s.fronts.forEach((f, i) => {
    text(ctx, `${f.kind} → ${f.vx >= 0 ? 'E' : 'W'}${Math.abs(f.vx).toFixed(1)} · shear ${f.shear}kt`,
      1010, 558 + i * 24, 15, '#ffffff', 800);
  });
  radioPortrait(ctx, s, 14, 474, 356, `“${pilot.doubt}”`);
  // THE decision card, centre frame, mid-flight
  const dx = 396, dy = 486, dw = 572, dh = 202;
  panel(ctx, dx, dy, dw, dh, 'rgba(255,243,214,0.98)', PAL.red);
  text(ctx, `STORM OVER ${to.code} — COMMIT OR GO AROUND?`, dx + dw / 2, dy + 36, 22.5, PAL.red, 900, 'center');
  wrapText(ctx, s.message || s.atcLine, dx + 22, dy + 64, dw - 44, 16.5, PAL.ink, 700, 1.25);
  text(ctx, `PROMISED ${fmtClock(s.promiseClock)} · SHEAR ${s.shearTo}KT · THREAT ${Math.round(s.threatTo * 100)}% · FUEL ${s.fuelKg}kg`,
    dx + dw / 2, dy + 108, 17, s.threatTo > 0.45 ? PAL.red : PAL.teal, 900, 'center');
  const bw = 176;
  button(ctx, 'atc-obey', dx + 16, dy + 122, bw, 64, '1 HOLD', `+11m · ${fuelForLeg(s, 'obey')}kg`, { active: s.atcChoice === 'obey', size: 20 });
  button(ctx, 'atc-negotiate', dx + 200, dy + 122, bw, 64, '2 COMMIT', `direct · ${fuelForLeg(s, 'negotiate')}kg`, { active: s.atcChoice === 'negotiate', size: 20 });
  button(ctx, 'atc-divert', dx + 384, dy + 122, bw - 4, 64, '3 GO AROUND', `+26m · ${fuelForLeg(s, 'divert')}kg`, { active: s.atcChoice === 'divert', size: 19 });
  bottomStrip(ctx, s, 'fly', '▶ FLY THE LEG', `${from.code} → ${to.code} · Enter`);
}

// ---- Analog instruments: the six-pack --------------------------------------
function gaugeFace(ctx, cx, cy, r, label) {
  ctx.save();
  ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a4a6b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7); ctx.stroke();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#26355a'); g.addColorStop(1, '#101d38');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  for (const [sx, sy] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]]) {
    ctx.fillStyle = '#8fa3c4'; ctx.beginPath(); ctx.arc(cx + sx * r, cy + sy * r, 3.2, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(6,14,28,0.88)';
  const lw = Math.min(r * 1.86, 10 + label.length * 6.7);
  roundRect(ctx, cx - lw / 2, cy + r - 25, lw, 19, 5); ctx.fill();
  text(ctx, label, cx, cy + r - 11, 11, PAL.cream, 900, 'center');
  ctx.restore();
}
function needle(ctx, cx, cy, r, angle, color = PAL.amber, wdt = 4.5) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.82, cy + Math.sin(angle) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = PAL.navy; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}
const sweep = (frac) => Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;

function gaugeASI(ctx, cx, cy, r, spd) {
  gaugeFace(ctx, cx, cy, r, 'AIRSPEED');
  const arc = (f0, f1, color, wdt) => {
    ctx.strokeStyle = color; ctx.lineWidth = wdt;
    ctx.beginPath(); ctx.arc(cx, cy, r - 10, sweep(f0), sweep(f1)); ctx.stroke();
  };
  arc(0.30, 0.72, PAL.green, 7); arc(0.72, 0.88, PAL.amber, 7); arc(0.88, 1, PAL.red, 7);
  for (let v = 0; v <= 180; v += 20) {
    const a = sweep(v / 180);
    ctx.strokeStyle = '#cfe9f5'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
    ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.stroke();
    if (v % 40 === 0) text(ctx, String(v), cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30) + 6, 15, '#ffffff', 900, 'center');
  }
  text(ctx, 'Vr 68', cx, cy + r * 0.42, 14, PAL.amber, 900, 'center');
  needle(ctx, cx, cy, r, sweep(spd / 180));
}
function gaugeAttitude(ctx, cx, cy, r, bank, pitch) {
  gaugeFace(ctx, cx, cy, r, 'ATTITUDE');
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-bank * 0.55); ctx.translate(0, pitch * r * 0.4);
  ctx.fillStyle = '#3d7dc4'; ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-r * 1.4, 0, r * 2.8, r * 1.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.4, -2, r * 2.8, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4;
  for (const [py, pw] of [[-0.42, 0.34], [-0.2, 0.5], [0.2, 0.5], [0.42, 0.34]]) {
    ctx.beginPath(); ctx.moveTo(-r * pw, r * py); ctx.lineTo(r * pw, r * py); ctx.stroke();
  }
  ctx.restore();
  // fixed aircraft symbol
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + r * 0.14);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = PAL.amber; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  for (const deg of [-60, -30, 0, 30, 60]) {
    const a = -Math.PI / 2 + deg * Math.PI / 180;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = deg === 0 ? 3.4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
}
function gaugeAlt(ctx, cx, cy, r, alt) {
  gaugeFace(ctx, cx, cy, r, 'ALTIMETER');
  for (let v = 0; v < 10; v++) {
    const a = -Math.PI / 2 + (v / 10) * Math.PI * 2;
    text(ctx, String(v), cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20) + 6, 16, '#ffffff', 900, 'center');
    ctx.strokeStyle = '#cfe9f5'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  panel(ctx, cx - 34, cy + r * 0.26, 68, 26, '#0d1526', PAL.amber, 6);
  text(ctx, String(Math.round(alt)), cx, cy + r * 0.26 + 19, 17, PAL.amber, 900, 'center');
  needle(ctx, cx, cy, r, -Math.PI / 2 + ((alt % 1000) / 1000) * Math.PI * 2, '#ffffff', 4);
  needle(ctx, cx, cy, r * 0.62, -Math.PI / 2 + ((alt % 10000) / 10000) * Math.PI * 2, PAL.amber, 6);
}
function gaugeTurn(ctx, cx, cy, r, bank) {
  gaugeFace(ctx, cx, cy, r, 'TURN COORD');
  for (const f of [-1, -0.5, 0, 0.5, 1]) {
    const a = Math.PI / 2 + f * 0.9;
    ctx.strokeStyle = '#cfe9f5'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
    ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
    ctx.stroke();
  }
  text(ctx, 'L', cx - r * 0.68, cy + r * 0.62, 16, '#ffffff', 900, 'center');
  text(ctx, 'R', cx + r * 0.68, cy + r * 0.62, 16, '#ffffff', 900, 'center');
  ctx.save(); ctx.translate(cx, cy - r * 0.08); ctx.rotate(bank * 0.5);
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.66, 0); ctx.lineTo(r * 0.66, 0); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.16, r * 0.11, 0, 0, 7); ctx.fill();
  ctx.restore();
  // slip ball
  ctx.strokeStyle = 'rgba(207,233,245,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.52, r * 0.34, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.fillStyle = '#0d1526'; ctx.beginPath(); ctx.arc(cx + bank * r * 0.2, cy + r * 0.74, 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8dcc0'; ctx.stroke();
}
function gaugeHeading(ctx, cx, cy, r, hdg) {
  gaugeFace(ctx, cx, cy, r, 'HEADING');
  const cards = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  cards.forEach((label, i) => {
    const a = -Math.PI / 2 + (i * 30 - hdg) * Math.PI / 180;
    const cardinal = label.length === 1;
    text(ctx, label, cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22) + 6,
      cardinal ? 19 : 14, cardinal ? PAL.amber : '#cfe9f5', 900, 'center');
  });
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.52); ctx.lineTo(7, r * 0.3); ctx.lineTo(-7, r * 0.3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.orange;
  ctx.beginPath(); ctx.moveTo(-r * 0.55, r * 0.18); ctx.lineTo(r * 0.55, r * 0.18); ctx.lineTo(r * 0.4, r * 0.34); ctx.lineTo(-r * 0.4, r * 0.34); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PAL.amber;
  ctx.beginPath(); ctx.moveTo(cx, cy - r + 2); ctx.lineTo(cx - 8, cy - r - 12); ctx.lineTo(cx + 8, cy - r - 12); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(hdg) % 360).padStart(3, '0')}°`, cx, cy + r * 0.60, 16, '#ffffff', 900, 'center');
}
function gaugeVSI(ctx, cx, cy, r, vs) {
  gaugeFace(ctx, cx, cy, r, 'VERT SPD');
  for (let v = -20; v <= 20; v += 5) {
    const a = Math.PI + (v / 20) * Math.PI * 0.82;
    ctx.strokeStyle = v < 0 ? '#ff8fa3' : '#9fe8c9'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
    ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
    ctx.stroke();
    if (v % 10 === 0) text(ctx, String(Math.abs(v)), cx + Math.cos(a) * (r - 28), cy + Math.sin(a) * (r - 28) + 6, 14, '#ffffff', 900, 'center');
  }
  text(ctx, 'x100 FPM', cx, cy + r * 0.44, 13, '#9fe8ff', 900, 'center');
  needle(ctx, cx, cy, r, Math.PI + clamp(vs / 100, -20, 20) / 20 * Math.PI * 0.82, vs < -900 ? PAL.red : '#ffffff');
}
function gaugeSmall(ctx, cx, cy, r, label, value, frac, color) {
  gaugeFace(ctx, cx, cy, r, label);
  for (let i = 0; i <= 10; i++) {
    const a = sweep(i / 10);
    ctx.strokeStyle = i > 8 ? PAL.red : '#cfe9f5'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  text(ctx, value, cx, cy + r * 0.44, 16, '#ffffff', 900, 'center');
  needle(ctx, cx, cy, r, sweep(frac), color, 3.6);
}

// Green glass HUD projected on the windshield: heading tape, pitch ladder,
// speed/altitude tapes, flight-path marker, target box on the threshold.
function glassHud(ctx, s, f, to) {
  const G = '#39ff7a', Gd = 'rgba(57,255,122,0.55)';
  ctx.save();
  ctx.strokeStyle = Gd; ctx.lineWidth = 2;
  roundRect(ctx, 330, 74, 620, 392, 26); ctx.stroke();
  ctx.fillStyle = 'rgba(20,80,50,0.10)'; roundRect(ctx, 330, 74, 620, 392, 26); ctx.fill();
  ctx.font = '900 17px system-ui, sans-serif'; ctx.fillStyle = G; ctx.textAlign = 'center';
  // heading tape
  for (let d = -40; d <= 40; d += 10) {
    const h = ((Math.round(f.hdg) + d) % 360 + 360) % 360;
    const x = 640 + d * 6.4;
    ctx.strokeStyle = G; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, 96); ctx.lineTo(x, d % 30 === 0 ? 116 : 108); ctx.stroke();
    if (d % 30 === 0) text(ctx, String(Math.floor(h / 10)).padStart(2, '0'), x, 92, 16, G, 900, 'center');
  }
  ctx.beginPath(); ctx.moveTo(640, 122); ctx.lineTo(630, 136); ctx.lineTo(650, 136); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(f.hdg)).padStart(3, '0')}°`, 640, 158, 19, G, 900, 'center');
  // pitch ladder (banked with the aircraft)
  ctx.save(); ctx.translate(640, 286); ctx.rotate(-f.bank * 0.5);
  for (const deg of [-10, -5, 5, 10]) {
    const y = -deg * 7, wdt = deg % 10 === 0 ? 150 : 96;
    ctx.strokeStyle = G; ctx.lineWidth = 2.6; ctx.setLineDash(deg < 0 ? [14, 9] : []);
    ctx.beginPath();
    ctx.moveTo(-wdt, y); ctx.lineTo(-52, y); ctx.lineTo(-52, y + (deg > 0 ? 12 : -12));
    ctx.moveTo(wdt, y); ctx.lineTo(52, y); ctx.lineTo(52, y + (deg > 0 ? 12 : -12));
    ctx.stroke(); ctx.setLineDash([]);
    text(ctx, String(Math.abs(deg)), -wdt - 24, y + 6, 15, G, 900, 'center');
    text(ctx, String(Math.abs(deg)), wdt + 24, y + 6, 15, G, 900, 'center');
  }
  ctx.strokeStyle = G; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-190, 0); ctx.lineTo(-70, 0); ctx.moveTo(70, 0); ctx.lineTo(190, 0); ctx.stroke();
  ctx.restore();
  // flight-path marker
  ctx.strokeStyle = G; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(640, 302, 17, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(608, 302); ctx.lineTo(623, 302); ctx.moveTo(657, 302); ctx.lineTo(672, 302);
  ctx.moveTo(640, 285); ctx.lineTo(640, 272); ctx.stroke();
  // speed tape (left) + altitude tape (right)
  const tape = (x, val, step, unit) => {
    ctx.strokeStyle = Gd; ctx.lineWidth = 2; roundRect(ctx, x - 38, 196, 76, 190, 8); ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      const y = 291 + i * 27, v = Math.round((val + i * step) / step) * step;
      text(ctx, String(v), x, y + 6, i === 0 ? 19 : 15, G, 900, 'center');
      ctx.beginPath(); ctx.moveTo(x + 26, y); ctx.lineTo(x + 36, y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(10,60,34,0.85)'; roundRect(ctx, x - 40, 274, 80, 34, 6); ctx.fill();
    ctx.strokeStyle = G; roundRect(ctx, x - 40, 274, 80, 34, 6); ctx.stroke();
    text(ctx, `${Math.round(val)}`, x, 298, 21, '#d8ffe2', 900, 'center');
    text(ctx, unit, x, 410, 14, G, 900, 'center');
  };
  tape(404, f.spd, 10, 'KT');
  tape(876, f.alt, 100, 'FT');
  // target box on the single runway threshold + range
  ctx.strokeStyle = G; ctx.lineWidth = 3.4;
  const bx = 640, by = 404, bw2 = 74, bh2 = 52;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(bx + sx * bw2, by + sy * bh2 - sy * 22);
    ctx.lineTo(bx + sx * bw2, by + sy * bh2);
    ctx.lineTo(bx + sx * bw2 - sx * 26, by + sy * bh2);
    ctx.stroke();
  }
  ctx.fillStyle='rgba(6,24,16,0.82)'; roundRect(ctx,bx-86,by-bh2-58,172,26,7); ctx.fill(); text(ctx, `${to.code} RWY ${to.rwy}`, bx, by - bh2 - 40, 17, G, 900, 'center');
  ctx.fillStyle = 'rgba(6,24,16,0.82)';
  roundRect(ctx, 348, 394, 152, 28, 7); ctx.fill();
  roundRect(ctx, 724, 428, 228, 28, 7); ctx.fill();
  text(ctx, `R ${f.dist.toFixed(1)} NM · VS ${Math.round(f.vs ?? -520)}`, 838, 448, 16, G, 900, 'center');
  text(ctx, `SHEAR ${s.shearTo}KT`, 424, 414, 16, s.shearTo > 8 ? '#ffb3ab' : G, 900, 'center');
  ctx.restore();
}

// MFD screens on the dark panel: radar sweep, route map, systems status.
function mfdFrame(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#0a1420'; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#2e4a3a'; ctx.lineWidth = 3; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  text(ctx, title, x + 12, y + 24, 15, '#39ff7a', 900);
}
function mfdRadar(ctx, s, x, y, w, h) {
  mfdFrame(ctx, x, y, w, h, 'WX RADAR');
  const cx = x + w / 2, cy = y + h - 26, r = Math.min(w / 2 - 18, h - 62);
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, 0); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#06180e'; ctx.fillRect(x, y, w, h);
  for (const f of s.fronts) {
    const fx = cx + (f.x - 50) * 3.1, fy = cy - (36 - f.y) * 3.4;
    const g = ctx.createRadialGradient(fx, fy, 2, fx, fy, f.radius * 3.4);
    g.addColorStop(0, 'rgba(255,70,60,0.9)'); g.addColorStop(0.55, 'rgba(255,190,40,0.65)'); g.addColorStop(1, 'rgba(60,220,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, f.radius * 3.4, 0, 7); ctx.fill();
  }
  const a = Math.PI + (0.5 + 0.5 * Math.sin(s.t * 1.4)) * Math.PI;
  const sg = ctx.createConicGradient ? null : null;
  ctx.strokeStyle = '#39ff7a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(57,255,122,0.6)'; ctx.lineWidth = 1.8;
  for (const rr of [0.33, 0.66, 1]) { ctx.beginPath(); ctx.arc(cx, cy, r * rr, Math.PI, 0); ctx.stroke(); }
  for (let i = 0; i <= 6; i++) {
    const aa = Math.PI + (i / 6) * Math.PI;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(aa) * r, cy + Math.sin(aa) * r); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx - 7, cy + 4); ctx.lineTo(cx + 7, cy + 4); ctx.closePath(); ctx.fill();
  text(ctx, '40 NM', x + w - 12, y + 24, 14, '#39ff7a', 900, 'right');
}
function mfdMap(ctx, s, x, y, w, h) {
  mfdFrame(ctx, x, y, w, h, 'ROUTE MAP');
  const c = currentContract(s);
  const mx = (ix) => x + 22 + (ix / 100) * (w - 44);
  const my = (iy) => y + 40 + (iy / 62) * (h - 62);
  ctx.fillStyle = '#0d2436'; roundRect(ctx, x + 8, y + 34, w - 16, h - 44, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.25)'; ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x + 8 + (w - 16) * i / 4, y + 34); ctx.lineTo(x + 8 + (w - 16) * i / 4, y + h - 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, y + 34 + (h - 44) * i / 4); ctx.lineTo(x + w - 8, y + 34 + (h - 44) * i / 4); ctx.stroke();
  }
  for (const f of s.fronts) {
    ctx.fillStyle = f.color + '55';
    ctx.beginPath(); ctx.arc(mx(f.x), my(f.y), f.radius * 2.6, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#39ff7a'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -s.t * 24;
  ctx.beginPath();
  s.route.path.forEach((id, i) => { const isl = islandById(id); i ? ctx.lineTo(mx(isl.x), my(isl.y)) : ctx.moveTo(mx(isl.x), my(isl.y)); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const isl of ISLANDS) {
    const hot = isl.id === c.from || isl.id === c.to;
    islandBlob(ctx, mx(isl.x), my(isl.y), hot ? 13 : 8, isl.hue, isl.code.charCodeAt(0) * 7);
    if (hot) text(ctx, isl.code, mx(isl.x), my(isl.y) - 18, 15, '#ffffff', 900, 'center');
  }
  text(ctx, `${s.directNm} NM`, x + w - 12, y + 24, 14, '#39ff7a', 900, 'right');
}
function mfdStatus(ctx, s, f, x, y, w, h) {
  mfdFrame(ctx, x, y, w, h, 'SYSTEMS');
  const c = currentContract(s);
  const rows = [
    ['FUEL', `${s.fuelKg} KG`, s.fuelKg > 420 ? '#39ff7a' : '#ffb3ab'],
    ['SOULS', `${c.pax} ABOARD`, '#d8ffe2'],
    ['PROMISED', fmtClock(s.promiseClock), '#d8ffe2'],
    ['SHEAR', `${s.shearTo} KT`, s.shearTo > 8 ? '#ffb3ab' : '#39ff7a'],
    ['THREAT', `${Math.round(s.threatTo * 100)}%`, s.threatTo > 0.45 ? '#ffb3ab' : '#39ff7a'],
    ['MORALE', `${s.morale}/100`, '#d8ffe2'],
  ];
  rows.forEach(([k, v, col], i) => {
    const ry = y + 48 + i * 22;
    text(ctx, k, x + 16, ry, 15, 'rgba(57,255,122,0.75)', 900);
    text(ctx, v, x + w - 16, ry, 16, col, 900, 'right');
  });
  bar(ctx, x + 16, y + h - 28, w - 32, 13, s.fuelKg / s.tankKg, '#39ff7a', '#123524');
}

// ---- Shot 2: cockpit final approach, glass HUD + MFD panel -------------------
function drawCockpit(ctx, s) {
  const f = s.fly, c = currentContract(s), pilot = currentPilot(s);
  const to = islandById(c.to);
  // dusk world through the glass: ONE runway, dead ahead, nothing else to land on
  chaseScene(ctx, s, 0, 0, W, 512, {
    square: true, planeW: 10, planeX: -400, planeY: -400, noRunway: true, noRing: true,
  });
  const grow = clamp(1.15 - f.dist * 0.16, 0.55, 1.25);
  if (!s.use3d) {
    islandBlob(ctx, 640, 470, 168 * grow, to.hue, 37);
    runwayStrip(ctx, 640, 466, 320 * grow, 0, s.t);
  }
  const papi = f.alt > 900 ? [1, 1, 1, 0] : f.alt > 420 ? [1, 1, 0, 0] : [1, 0, 0, 0];
  papi.forEach((white, i) => {
    ctx.fillStyle = '#101d38'; roundRect(ctx, 452 + i * 34, 442, 28, 20, 4); ctx.fill();
    ctx.fillStyle = white ? '#ffffff' : PAL.red;
    ctx.beginPath(); ctx.arc(466 + i * 34, 452, 7.5, 0, 7); ctx.fill();
  });
  ctx.fillStyle='rgba(6,24,16,0.82)'; roundRect(ctx,438,416,56,22,6); ctx.fill(); text(ctx, 'PAPI', 466, 432, 14, '#39ff7a', 900, 'center');
  for (let i = 0; i < 6; i++) {
    const fy = 506 - i * 12, on = Math.sin(s.t * 7 - i * 1.1) > 0.2;
    ctx.fillStyle = on ? '#fff6cf' : 'rgba(255,246,207,0.35)';
    ctx.beginPath(); ctx.arc(640, fy, 4.6 - i * 0.3, 0, 7); ctx.fill();
  }
  // windshield frame: arched top, raked pillars
  ctx.fillStyle = '#11182c';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 512); ctx.lineTo(W - 120, 512);
  ctx.lineTo(W - 210, 120); ctx.quadraticCurveTo(W / 2, 34, 210, 120);
  ctx.lineTo(120, 512); ctx.lineTo(0, 512); ctx.closePath();
  ctx.save(); ctx.clip();
  ctx.fillRect(0, 0, 150, 512); ctx.fillRect(W - 150, 0, 150, 512); ctx.fillRect(0, 0, W, 58);
  ctx.restore();
  ctx.strokeStyle = '#2c3a5c'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(150, 512); ctx.lineTo(228, 118);
  ctx.quadraticCurveTo(W / 2, 40, W - 228, 118); ctx.lineTo(W - 150, 512);
  ctx.stroke();
  glassHud(ctx, s, f, to);
  // top callout bar
  ctx.fillStyle = 'rgba(10,16,32,0.92)'; ctx.fillRect(0, 0, W, 54);
  text(ctx, `FINAL · ${to.name.toUpperCase()} RWY ${to.rwy}`, 24, 38, 26, PAL.cream, 900);
  text(ctx, `${Math.round(f.alt)} FT · ${Math.round(f.spd)} KT · ${f.dist.toFixed(1)} NM · SHEAR ${s.shearTo}KT`,
    1256, 38, 26, PAL.amber, 900, 'right');
  // dark instrument panel
  const dash = ctx.createLinearGradient(0, 500, 0, H);
  dash.addColorStop(0, '#232f4d'); dash.addColorStop(0.1, '#18223c'); dash.addColorStop(1, '#0d1428');
  ctx.fillStyle = dash; ctx.fillRect(0, 500, W, H - 500);
  ctx.fillStyle = PAL.orange; ctx.fillRect(0, 500, W, 4);
  ctx.fillStyle = '#46587e';
  for (let i = 0; i < 32; i++) { ctx.beginPath(); ctx.arc(24 + i * 40, 514, 3, 0, 7); ctx.fill(); }
  // analog gauges, small, flanking the MFDs
  gaugeASI(ctx, 92, 584, 54, f.spd);
  gaugeAlt(ctx, 92, 700, 54, f.alt);
  gaugeHeading(ctx, 1188, 584, 54, f.hdg);
  gaugeVSI(ctx, 1188, 700, 54, f.vs ?? -520);
  // three MFDs: radar / map / systems
  mfdRadar(ctx, s, 168, 528, 300, 196);
  mfdMap(ctx, s, 484, 528, 312, 196);
  mfdStatus(ctx, s, f, 812, 528, 300, 196);
  // radio + throttle strip under the MFDs
  panel(ctx, 168, 736, 628, 52, 'rgba(20,33,61,0.95)', PAL.amber);
  text(ctx, `${pilot.short}: ${f.committed ? '“Committed. Eyes on the PAPI.”' : `“${to.code} in sight — commit, or go around?”`}`,
    188, 770, 17.5, '#ffffff', 800);
  const thr = clamp((f.spd - 55) / 80, 0.08, 1);
  text(ctx, 'THR', 812, 758, 15, PAL.cream, 900);
  bar(ctx, 856, 744, 180, 18, thr, PAL.orange, '#0d1526');
  text(ctx, `${Math.round(thr * 100)}%`, 1112, 760, 17, PAL.amber, 900, 'right');
  text(ctx, 'G go around · C chase · ESC chart', 812, 786, 14.5, 'rgba(255,255,255,0.75)', 800);
  button(ctx, 'goaround', 972, 408, 168, 56, 'GO AROUND', 'G · +8m', { fill: '#ffd9d9', fill2: '#ffb3ab', size: 18 });
  button(ctx, 'commit', 1132, 736, 132, 52, f.committed ? 'COMMITTED' : 'COMMIT', null,
    { active: f.committed, size: 17 });
}


// Playable chase flight (roll + rings; final swaps to the cockpit).
function drawFly(ctx, s) {
  const f = s.fly, c = currentContract(s);
  if (f.phase === 'final' || f.view === 'cockpit') { drawCockpit(ctx, s); return; }
  chaseScene(ctx, s, 0, 0, W, H, {
    square: true, planeW: 620, planeX: W / 2 + f.x * 300, planeY: H * 0.56 + f.y * 130, bank: f.bank,
    ring: f.ring ? { x: W / 2 + f.ring.x * 420, y: H * 0.36 + f.ring.y * 200, r: 34 + f.ring.z * 66 } : undefined,
  });
  panel(ctx, 14, 14, 760, 64, 'rgba(20,33,61,0.92)', PAL.amber);
  text(ctx, f.phase === 'roll' ? 'TAKEOFF ROLL — THROTTLE UP (W), ROTATE AT Vr 68'
    : `THREAD THE RINGS ${f.ringsDone}/3 — A/D bank · ↑/↓ pitch · C cockpit`,
    32, 56, 23, '#ffffff', 900);
  hudBox(ctx, 14, 92, 'ALTITUDE', String(Math.round(f.alt)), 'FT');
  hudBox(ctx, 174, 92, 'SPEED', String(Math.round(f.spd)), 'KT');
  hudBox(ctx, 334, 92, 'HEADING', `${String(Math.round(f.hdg)).padStart(3, '0')}°`, '');
  goalsPanel(ctx, s, 14, 470, 256, true);
  circleMinimap(ctx, s, 1146, 196, 100, clamp(1 - f.dist / Math.max(9, s.directNm * 0.42), 0.1, 0.9));
  ctx.save(); ctx.translate(640, 120); ctx.rotate(f.arrow);
  ctx.fillStyle = PAL.amber; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(-20, -18); ctx.lineTo(-9, 0); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, `${f.dist.toFixed(1)} NM TO ${islandById(c.to).code}`, 640, 176, 20, '#ffffff', 900, 'center');
  if (f.phase === 'roll') {
    const ready = f.spd >= 68;
    panel(ctx, 440, 612, 400, 96, ready ? PAL.amber : 'rgba(20,33,61,0.92)', PAL.navy);
    text(ctx, ready ? 'ROTATE! [↑]' : `Vr 68 KT · NOW ${Math.round(f.spd)}`, 640, 674, 42, ready ? PAL.ink : '#ffffff', 900, 'center');
  }
  if (f.message) {
    panel(ctx, 340, 716, 600, 58, 'rgba(255,243,214,0.97)');
    text(ctx, f.message, 640, 754, 21, PAL.ink, 900, 'center');
  }
  text(ctx, 'ESC chart · P pause', 1262, 786, 15, 'rgba(255,255,255,0.9)', 800, 'right');
}

// Pilot doubt, mid-air: big portrait, live bars, instruments stay alive.
function drawDoubt(ctx, s) {
  banner(ctx, s);
  const pilot = currentPilot(s), c = currentContract(s), to = islandById(c.to);
  panel(ctx, 14, 96, 420, 548, '#ffe3ae');
  ctx.save(); roundRect(ctx, 14, 96, 420, 548, 14); ctx.clip();
  const g = ctx.createLinearGradient(14, 96, 14, 644);
  g.addColorStop(0, '#ffd98e'); g.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = g; ctx.fillRect(14, 96, 420, 548);
  sprite(ctx, 'pilot', 44, 118, 360);
  ctx.restore();
  panel(ctx, 34, 566, 380, 62, 'rgba(20,33,61,0.94)', PAL.amber);
  text(ctx, `${pilot.name.toUpperCase()} · ${pilot.trait.toUpperCase()}`, 224, 604, 19, '#ffffff', 900, 'center');
  panel(ctx, 448, 96, 818, 548, PAL.cream);
  text(ctx, '“CAPTAIN, A WORD?”', 478, 152, 42, PAL.red, 900);
  wrapText(ctx, `“${pilot.doubt}”`, 478, 206, 758, 27, PAL.ink, 800, 1.3);
  panel(ctx, 478, 238, 758, 46, '#e9f6ef', PAL.teal);
  text(ctx, 'FORECAST', 496, 268, 17, PAL.teal, 900);
  text(ctx, s.fronts.map((f) => `${f.kind} drifting ${f.vx >= 0 ? 'E' : 'W'}${Math.abs(f.vx).toFixed(1)}`).join('  ·  '), 596, 268, 16.5, PAL.ink, 800);
  text(ctx, `Inbound ${to.name} · runway ${to.rwy} · shear ${s.shearTo} kt · promised ${fmtClock(s.promiseClock)} · ${c.pax} souls aboard`,
    478, 314, 18.5, '#5a4632', 800);
  const rows = [
    ['DOUBT', pilot.doubtLevel, pilot.doubtLevel > 60 ? PAL.red : PAL.amber],
    ['FATIGUE', pilot.fatigue, PAL.orange],
    ['SKILL', pilot.skill * 10, PAL.teal],
    ['CABIN MORALE', s.morale, PAL.green],
  ];
  rows.forEach(([label, v, color], i) => {
    const y = 352 + i * 44;
    text(ctx, label, 478, y + 6, 17, PAL.ink, 900);
    bar(ctx, 640, y - 12, 440, 20, v / 100, color);
    text(ctx, String(v), 1208, y + 6, 19, PAL.ink, 900, 'right');
  });
  button(ctx, 'doubt-trust', 478, 540, 250, 84, '1 TRUST HER', 'doubt −26 · morale +4', { size: 20 });
  button(ctx, 'doubt-check', 742, 540, 250, 84, '2 CHECK IT', '+6m · safety +3', { size: 20 });
  button(ctx, 'doubt-push', 1006, 540, 240, 84, '3 PUSH ON', 'fatigue +12 · risk', { size: 20 });
  panel(ctx, 14, 652, 1252, 134, '#1a2440', PAL.amber);
  const alt = 3100 + s.contractIdx * 470, spd = 126 + s.contractIdx * 7;
  const hdg = (64 + s.contractIdx * 37) % 360;
  gaugeASI(ctx, 130, 712, 44, spd);
  gaugeAttitude(ctx, 338, 712, 44, 0.18, 0.1);
  gaugeAlt(ctx, 546, 712, 44, alt);
  gaugeHeading(ctx, 754, 712, 44, hdg);
  gaugeSmall(ctx, 962, 712, 44, 'FUEL KG', String(s.fuelKg), s.fuelKg / s.tankKg, PAL.orange);
  gaugeSmall(ctx, 1150, 712, 44, 'SHEAR KT', String(s.shearTo), s.shearTo / 20, PAL.red);
}

// ---- Shot 3: turnaround, pick 1 of 3 ----------------------------------------
// The 9 refits rotate through three offer trios, one trio per turnaround;
// you may fit exactly one before the next departure. Deterministic from the
// leg count, so the dossier shot and a replay agree.
const OFFER_TRIOS = [
  ['fuel', 'radar', 'props'],
  ['hangar', 'radio', 'tires'],
  ['lounge', 'medbay', 'paint'],
];
export function depotOffers(s) {
  const trio = OFFER_TRIOS[s.legs.length % OFFER_TRIOS.length];
  return trio.map((id) => UPGRADES.find((u) => u.id === id));
}
const REFIT_FX = {
  fuel: ['TANK 1200→1416kg', 'uplift −18% cost'], radar: ['FRONTS SEEN 2 LEGS OUT', 'shear forecast exact'],
  hangar: ['TURNAROUND −25 MIN', 'extra contract slot'], lounge: ['DELAY MORALE LOSS ½', 'coffee + hammocks'],
  props: ['CRUISE BURN −9%', '≈ −40kg per leg'], radio: ['COMMIT +25% SUCCESS', 'tower owes you'],
  tires: ['SHORT WET STRIPS OK', 'landing +8 floor'], medbay: ['MEDICAL PAY ×2', 'insulin stays cold'],
  paint: ['EVERY PHOTO +MORALE', 'sunset over the reef'],
};
const REFIT_HUE = { fuel: '#ff7a1a', radar: '#0e9594', hangar: '#e63946', lounge: '#f4a261', props: '#2a9d4f', radio: '#4361ee', tires: '#6a4c93', medbay: '#e63946', paint: '#ffb703' };

function drawDepot(ctx, s) {
  banner(ctx, s);
  // apron backdrop: sky, island, tower, parked hero plane, props
  ctx.save(); ctx.beginPath(); ctx.rect(0, 86, W, 614); ctx.clip();
  const sky = ctx.createLinearGradient(0, 86, 0, 700);
  sky.addColorStop(0, '#7ec8e3'); sky.addColorStop(0.55, '#ffd98e'); sky.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = sky; ctx.fillRect(0, 86, W, 614);
  islandBlob(ctx, 640, 648, 330, 150, 41);
  ctx.fillStyle = '#4a5568'; ctx.fillRect(0, 636, W, 64);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 4; ctx.setLineDash([34, 26]);
  ctx.beginPath(); ctx.moveTo(0, 668); ctx.lineTo(W, 668); ctx.stroke(); ctx.setLineDash([]);
  sprite(ctx, 'tower', 36, 150, 196);
  sprite(ctx, 'plane', 800, 470, 430);
  apronProps(ctx, 330, 690, 0.92);
  ctx.restore();
  text(ctx, 'TURNAROUND — PICK 1 OF 3 REFITS', 330, 140, 40, PAL.navy, 900);
  text(ctx, `$${s.credits.toLocaleString('en-US')} IN THE TIN · NEXT DEPARTURE IN 35 MIN · ${s.legs.length}/6 LEGS HOME`,
    330, 172, 20, '#7a2d00', 900);
  if (s.lastLanding) {
    panel(ctx, 330, 186, 560, 44, 'rgba(20,33,61,0.94)', PAL.amber);
    text(ctx, `LAST LANDING ${s.lastLanding.from}→${s.lastLanding.to}: ${s.lastLanding.verdict} ${s.lastLanding.landing}/100 · +$${s.lastLanding.pay}`,
      348, 215, 17.5, '#ffffff', 900);
  }
  // pilot roster, left: all 6, fatigue + doubt numbers
  panel(ctx, 14, 392, 292, 296, 'rgba(255,243,214,0.97)');
  text(ctx, 'PILOT ROSTER · 6', 30, 422, 18, PAL.red, 900);
  s.pilots.forEach((p, i) => {
    const y = 452 + i * 40;
    const flying = i === s.pilotIdx % s.pilots.length;
    text(ctx, `${flying ? '▶' : ' '} ${p.short}`, 30, y, 16, flying ? PAL.red : PAL.ink, 900);
    text(ctx, p.trait, 118, y, 13.5, '#5a4632', 700);
    bar(ctx, 30, y + 7, 120, 9, p.fatigue / 100, PAL.orange);
    bar(ctx, 162, y + 7, 120, 9, p.doubtLevel / 100, p.doubtLevel > 60 ? PAL.red : PAL.amber);
    text(ctx, `${p.fatigue}`, 146, y + 16, 12, PAL.orange, 900, 'right');
    text(ctx, `${p.doubtLevel}`, 290, y + 16, 12, PAL.red, 900, 'right');
  });
  text(ctx, 'fatigue / doubt', 290, 422, 13, '#5a4632', 800, 'right');
  // the three giant cards
  const offers = depotOffers(s);
  offers.forEach((u, i) => {
    const x = 330 + i * 316, y = 244, w = 300, h = 368;
    const lvl = s.upgrades[u.id];
    const picked = s.depotPicked === u.id;
    const locked = s.depotPicked && !picked;
    panel(ctx, x, y, w, h, picked ? '#e9f6ef' : 'rgba(255,243,214,0.98)', picked ? PAL.green : PAL.navy);
    const band = ctx.createLinearGradient(x, y, x + w, y + 118);
    band.addColorStop(0, REFIT_HUE[u.id]); band.addColorStop(1, PAL.navy);
    ctx.save(); roundRect(ctx, x + 3, y + 3, w - 6, 112, 12); ctx.clip();
    ctx.fillStyle = band; ctx.fillRect(x, y, w, 118);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + 40 + k * 62, y + 96 - (k % 2) * 34, 26, 0, 7); ctx.fill(); }
    ctx.restore();
    text(ctx, u.icon, x + w / 2, y + 88, 72, '#ffffff', 900, 'center');
    text(ctx, `${i + 1}`, x + 30, y + 44, 30, '#ffffff', 900, 'center');
    text(ctx, u.name, x + w / 2, y + 152, 25, PAL.ink, 900, 'center');
    wrapText(ctx, u.desc, x + 24, y + 182, w - 48, 17, '#5a4632', 700, 1.3);
    REFIT_FX[u.id].forEach((fx, k) => {
      text(ctx, `▸ ${fx}`, x + 24, y + 236 + k * 26, 15.5, PAL.teal, 900);
    });
    text(ctx, `LEVEL ${lvl}/3`, x + 24, y + 302, 16, lvl ? PAL.green : '#8a7554', 900);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < lvl ? PAL.green : '#d8c9a3';
      ctx.beginPath(); ctx.arc(x + 150 + p * 30, y + 296, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = PAL.navy; ctx.lineWidth = 1.8; ctx.stroke();
    }
    button(ctx, `buy-${u.id}`, x + 24, y + h - 62, w - 48, 48,
      picked ? '✓ FITTED — YOUR PICK' : locked ? 'LOCKED THIS STOP' : lvl >= 3 ? 'MAXED' : `FIT IT · $${u.cost}`,
      null, { size: 19, disabled: locked || lvl >= 3 || s.credits < u.cost, active: picked });
  });
  // all-9 refit strip: the meta progression at a glance
  panel(ctx, 330, 624, 936, 64, 'rgba(20,33,61,0.94)', PAL.amber);
  text(ctx, 'ALL 9 REFITS', 348, 664, 16, PAL.amber, 900);
  UPGRADES.forEach((u, i) => {
    const x = 478 + i * 88;
    text(ctx, u.icon, x, 652, 24, s.upgrades[u.id] ? '#9fe8c9' : '#8fa3c4', 900, 'center');
    text(ctx, `${s.upgrades[u.id]}/3`, x, 678, 14, '#ffffff', 900, 'center');
  });
  bottomStrip(ctx, s, 'depart', '▶ NEXT LEG', s.depotPicked ? 'refit fitted · Enter' : 'or skip the pick · Enter');
}

// ---- Shot 4: captain's logbook audit ----------------------------------------
function drawAudit(ctx, s) {
  banner(ctx, s);
  const a = audit(s);
  // logbook paper
  ctx.fillStyle = '#fdf3d8'; ctx.fillRect(0, 86, W, 614);
  ctx.strokeStyle = 'rgba(14,149,148,0.25)'; ctx.lineWidth = 1.4;
  for (let y = 130; y < 700; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(230,57,70,0.45)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(326, 86); ctx.lineTo(326, 700); ctx.stroke();
  // grade panel with stamp
  panel(ctx, 14, 100, 298, 586, PAL.navy, PAL.amber);
  text(ctx, 'EVERYONE HOME', 163, 152, 28, PAL.cream, 900, 'center');
  text(ctx, a.grade, 163, 356, 210, PAL.amber, 900, 'center');
  text(ctx, `SCORE ${a.score}/100`, 163, 410, 32, '#ffffff', 900, 'center');
  const stats = [
    `${a.paxHome} souls carried home`,
    `${a.onTime}/${a.legs} promises kept`,
    `landing avg ${a.landing}/100`,
    `fuel honesty ${a.fuelScore}/100`,
    `morale ${s.morale} · safety ${s.safety}`,
    `$${s.credits.toLocaleString('en-US')} in the tin`,
  ];
  stats.forEach((t, i) => text(ctx, t, 163, 458 + i * 36, 19, '#cfe9f5', 800, 'center'));
  ctx.save(); ctx.translate(163, 196); ctx.rotate(-0.14);
  ctx.strokeStyle = PAL.green; ctx.lineWidth = 3.4; roundRect(ctx, -118, -24, 236, 44, 8); ctx.stroke();
  text(ctx, '✓ DAY 3 COMPLETE', 0, 8, 22, '#7be495', 900, 'center');
  ctx.restore();
  // logbook table: 6 legs, fuel promised vs burned, verdicts, pay
  text(ctx, "CAPTAIN'S LOGBOOK · DAY 3 · 6 LEGS", 346, 134, 24, PAL.ink, 900);
  text(ctx, 'FUEL PROMISED vs BURNED (kg)', 346, 162, 16, PAL.teal, 900);
  const maxV = Math.max(...s.legs.map((l) => Math.max(l.promisedFuel, l.burnedFuel)), 1);
  s.legs.forEach((l, i) => {
    const y = 182 + i * 80;
    text(ctx, `#${l.n}`, 346, y + 22, 18, PAL.orange, 900);
    text(ctx, `${l.from}→${l.to}`, 384, y + 22, 20, PAL.ink, 900);
    bar(ctx, 492, y, 238, 16, l.promisedFuel / maxV, PAL.teal);
    text(ctx, String(l.promisedFuel), 738, y + 14, 15, PAL.teal, 900);
    bar(ctx, 492, y + 22, 238, 16, l.burnedFuel / maxV, l.burnedFuel > l.promisedFuel ? PAL.red : PAL.green);
    text(ctx, String(l.burnedFuel), 738, y + 36, 15, l.burnedFuel > l.promisedFuel ? PAL.red : PAL.green, 900);
    text(ctx, `${l.pilot} · ${l.verdict} ${l.landing}/100 · ${l.onTime ? 'ON TIME' : `+${l.lateMin}m`} · +$${l.pay} · ${l.pax} souls`,
      346, y + 64, 15.5, '#5a4632', 800);
  });
  text(ctx, `signed, ${currentPilot(s).name} — seed ${s.seed}, replayable`, 346, 680, 16, '#5a4632', 700);
  // manifest
  panel(ctx, 862, 100, 404, 586, 'rgba(255,248,230,0.97)');
  text(ctx, `MANIFEST · ${a.paxHome} NAMES`, 886, 138, 22, PAL.ink, 900);
  text(ctx, '✓ on time · ◐ late', 1242, 138, 14, '#5a4632', 800, 'right');
  s.manifest.slice(0, 14).forEach((m, i) => {
    const y = 176 + i * 34;
    text(ctx, m.name, 886, y, 17, PAL.ink, 800);
    text(ctx, m.route, 1108, y, 15, PAL.teal, 900);
    text(ctx, m.status === 'HOME ON TIME' ? '✓' : '◐', 1236, y, 18, m.status === 'HOME ON TIME' ? PAL.green : PAL.orange, 900, 'right');
    ctx.strokeStyle = 'rgba(20,33,61,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(886, y + 9); ctx.lineTo(1242, y + 9); ctx.stroke();
  });
  if (s.manifest.length > 14) {
    text(ctx, `…and ${s.manifest.length - 14} more, all home.`, 886, 176 + 14 * 34, 16, '#5a4632', 800);
  }
  bottomStrip(ctx, s, 'again', '▶ FLY DAY 4', `seed ${s.seed} · replayable`);
}

export function draw(ctx, s) {
  buttons = [];
  if (s.use3d && (s.screen === 'dispatch' || s.screen === 'fly')) ctx.clearRect(0, 0, W, H);
  else { ctx.fillStyle = PAL.navy; ctx.fillRect(0, 0, W, H); }
  if (!art.ready) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#173a5e'); g.addColorStop(1, '#0e5a6d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text(ctx, 'EVERY LANDING YOU PROMISE,', W / 2, 320, 46, PAL.cream, 900, 'center');
    text(ctx, 'THE WEATHER REWRITES', W / 2, 374, 46, PAL.amber, 900, 'center');
    text(ctx, `LOADING ART… ${art.loaded}/${art.total} sprites`, W / 2, 436, 26, '#ffffff', 900, 'center');
    bar(ctx, W / 2 - 220, 460, 440, 22, art.loaded / art.total, PAL.amber, 'rgba(255,255,255,0.25)');
    text(ctx, 'Procedural fallback armed if a sprite fails.', W / 2, 526, 18, '#cfe9f5', 700, 'center');
    return;
  }
  if (s.screen === 'dispatch') drawDispatch(ctx, s);
  else if (s.screen === 'doubt') drawDoubt(ctx, s);
  else if (s.screen === 'depot') drawDepot(ctx, s);
  else if (s.screen === 'audit') drawAudit(ctx, s);
  else if (s.screen === 'fly') drawFly(ctx, s);
  if (s.paused) {
    ctx.fillStyle = 'rgba(10,18,38,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED — P to resume', W / 2, H / 2, 44, '#ffffff', 900, 'center');
  }
}
