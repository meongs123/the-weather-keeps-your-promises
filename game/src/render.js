// Renderer: 1280x800 logical canvas, dense panels, big digital HUD.
// Every screen is a different job: (1) airborne decision, (2) pilot doubt,
// (3) turnaround depot, (4) audit payoff — plus the playable chase flight.
import { PAL, panel, roundRect, text, wrapText, bar, sprite, islandBlob, seaTexture, rainStreaks, art } from './art.js';
import { ISLANDS, UPGRADES } from './data.js';
import { islandById, currentContract, currentPilot, fuelForLeg, audit, fmtClock, islandThreat } from './sim.js';
import { clamp, lerp } from './rng.js';

export const W = 1280, H = 800;
export let buttons = [];

function button(ctx, id, x, y, w, h, label, sub, opts = {}) {
  const active = opts.active, disabled = opts.disabled;
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,38,0.35)'; roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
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

function banner(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, W, 86);
  g.addColorStop(0, '#101d38'); g.addColorStop(0.6, '#173a5e'); g.addColorStop(1, '#0e5a6d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = PAL.orange; ctx.fillRect(0, 82, W, 4);
  text(ctx, 'EVERY LANDING YOU PROMISE, THE WEATHER REWRITES', 18, 40, 36, PAL.cream, 900);
  text(ctx, `${ISLANDS.length} ISLANDS · ${s.contracts.length} CONTRACTS · ${s.pilots.length} PILOTS · ${s.fronts.length} FRONTS · ${UPGRADES.length} DEPOT UPGRADES`,
    18, 72, 20, PAL.amber, 900);
  text(ctx, `DAY ${s.day}  ${fmtClock(s.clockMin)}`, 1262, 38, 30, '#ffffff', 900, 'right');
  text(ctx, `$${s.credits.toLocaleString('en-US')}   FUEL ${s.fuelKg}kg`, 1262, 70, 20, '#9fe8ff', 900, 'right');
}

function hudBox(ctx, x, y, label, value, unit, color = '#9fe8ff') {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,40,0.82)'; roundRect(ctx, x, y, 148, 64, 10); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; roundRect(ctx, x, y, 148, 64, 10); ctx.stroke();
  text(ctx, label, x + 12, y + 22, 15, color, 900);
  text(ctx, value, x + 12, y + 54, 30, '#ffffff', 900);
  text(ctx, unit, x + 138, y + 54, 15, color, 900, 'right');
  ctx.restore();
}

// Chase view: sunset sky, textured sea + islands, runway + target ring ahead,
// storm cell, hero plane large in frame. Used by dispatch and flight.
function chaseScene(ctx, s, x, y, w, h, opts = {}) {
  ctx.save(); roundRect(ctx, x, y, w, h, 16); ctx.clip();
  const sky = ctx.createLinearGradient(x, y, x, y + h * 0.62);
  sky.addColorStop(0, '#2a4d8f'); sky.addColorStop(0.45, '#e86a92'); sky.addColorStop(0.8, PAL.sky1); sky.addColorStop(1, PAL.sky2);
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h * 0.62);
  // sun + layered clouds
  const sun = ctx.createRadialGradient(x + w * 0.78, y + h * 0.34, 8, x + w * 0.78, y + h * 0.34, 150);
  sun.addColorStop(0, 'rgba(255,240,190,0.95)'); sun.addColorStop(0.25, 'rgba(255,190,90,0.55)'); sun.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = sun; ctx.fillRect(x, y, w, h * 0.62);
  ctx.fillStyle = '#fff2cf'; ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.34, 34, 0, 7); ctx.fill();
  for (let i = 0; i < 9; i++) {
    const cx = x + ((i * 173 + s.t * (6 + i)) % (w + 220)) - 110;
    const cy = y + 34 + (i % 4) * 46, cr = 30 + (i % 3) * 16;
    ctx.fillStyle = i % 2 ? 'rgba(255,214,190,0.85)' : 'rgba(255,240,220,0.9)';
    for (const [ox, oy, orr] of [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.22, 0.75], [0.2, -0.4, 0.66]]) {
      ctx.beginPath(); ctx.arc(cx + ox * cr, cy + oy * cr * 0.5, cr * orr, 0, 7); ctx.fill();
    }
  }
  // sea
  const seaY = y + h * 0.58;
  const sea = ctx.createLinearGradient(x, seaY, x, y + h);
  sea.addColorStop(0, '#1b8fb8'); sea.addColorStop(0.4, PAL.sea); sea.addColorStop(1, PAL.deepSea);
  ctx.fillStyle = sea; ctx.fillRect(x, seaY, w, h * 0.42);
  // sun glitter path
  ctx.fillStyle = 'rgba(255,205,110,0.35)';
  ctx.beginPath(); ctx.moveTo(x + w * 0.72, seaY); ctx.lineTo(x + w * 0.84, seaY); ctx.lineTo(x + w * 0.96, y + h); ctx.lineTo(x + w * 0.58, y + h); ctx.closePath(); ctx.fill();
  seaTexture(ctx, x, seaY, w, h * 0.42, s.t);
  // islands with runway ahead-right
  islandBlob(ctx, x + w * 0.16, y + h * 0.70, 74, 150, 11);
  islandBlob(ctx, x + w * 0.46, y + h * 0.64, 46, 120, 23);
  islandBlob(ctx, x + w * 0.80, y + h * 0.76, 108, 165, 37);
  // runway perspective strip on the big island
  const rx = x + w * 0.80, ry = y + h * 0.76;
  ctx.save(); ctx.translate(rx, ry); ctx.rotate(-0.10);
  ctx.fillStyle = '#3c4450';
  ctx.beginPath(); ctx.moveTo(-16, -64); ctx.lineTo(16, -64); ctx.lineTo(52, 58); ctx.lineTo(-52, 58); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.setLineDash([10, 9]);
  ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, 54); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = PAL.amber;
  for (let i = 0; i < 5; i++) { const t = i / 4, ly = -56 + t * 108, lx = 18 + t * 32; ctx.beginPath(); ctx.arc(-lx, ly, 3.4, 0, 7); ctx.arc(lx, ly, 3.4, 0, 7); ctx.fill(); }
  ctx.restore();
  // target ring ahead
  const ring = opts.ring || { x: x + w * 0.63, y: y + h * 0.36, r: 44 };
  ctx.save();
  ctx.strokeStyle = 'rgba(255,183,3,0.45)'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r + 8 + Math.sin(s.t * 3) * 3, 0, 7); ctx.stroke();
  ctx.strokeStyle = PAL.amber; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r - 6, 0, 7); ctx.stroke();
  ctx.restore();
  // storm cell + rain on the right
  sprite(ctx, 'storm', x + w * 0.80, y + 6, 190);
  rainStreaks(ctx, x + w * 0.78, y + h * 0.30, w * 0.22, h * 0.34, s.t, 46);
  // hero plane, large
  const pw = opts.planeW || 540;
  const px = (opts.planeX ?? (x + w / 2)) - pw / 2;
  const py = (opts.planeY ?? (y + h * 0.52)) - pw * 0.24 + Math.sin(s.t * 1.7) * 5;
  ctx.fillStyle = 'rgba(6,30,50,0.30)';
  ctx.beginPath(); ctx.ellipse(px + pw / 2, y + h * 0.90, pw * 0.34, 16, 0, 0, 7); ctx.fill();
  sprite(ctx, 'plane', px, py, pw, { rot: (opts.bank || 0) * 0.16 });
  ctx.restore();
  ctx.save(); ctx.strokeStyle = PAL.navy; ctx.lineWidth = 3.5; roundRect(ctx, x, y, w, h, 16); ctx.stroke(); ctx.restore();
}

function mapPanel(ctx, s, x, y, w, h) {
  panel(ctx, x, y, w, h, '#0d4a6e');
  ctx.save(); roundRect(ctx, x, y, w, h, 14); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#146b96'); g.addColorStop(1, '#0a3d63');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  seaTexture(ctx, x, y, w, h, s.t, 8);
  const mx = (ix) => x + 18 + (ix / 100) * (w - 36);
  const my = (iy) => y + 30 + (iy / 62) * (h - 52);
  const c = currentContract(s);
  // weather fronts: visible, moving, labelled
  for (const f of s.fronts) {
    const fx = mx(f.x), fy = my(f.y), fr = (f.radius / 100) * w;
    const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, fr);
    fg.addColorStop(0, f.color + 'b8'); fg.addColorStop(0.65, f.color + '5c'); fg.addColorStop(1, f.color + '00');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(fx, fy, fr * 0.72, s.t * 0.7, s.t * 0.7 + 4.4); ctx.stroke(); ctx.setLineDash([]);
    // drift arrow
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + f.vx * 16, fy + f.vy * 16); ctx.stroke();
  }
  // safest route (Dijkstra path)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -s.t * 26; ctx.beginPath(); s.route.path.forEach((id, i) => { const isl = islandById(id); i ? ctx.lineTo(mx(isl.x), my(isl.y)) : ctx.moveTo(mx(isl.x), my(isl.y)); }); ctx.stroke(); ctx.strokeStyle = PAL.amber; ctx.lineWidth = 4; ctx.lineDashOffset = -s.t * 26;
  ctx.beginPath();
  s.route.path.forEach((id, i) => { const isl = islandById(id); i ? ctx.lineTo(mx(isl.x), my(isl.y)) : ctx.moveTo(mx(isl.x), my(isl.y)); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const isl of ISLANDS) {
    islandBlob(ctx, mx(isl.x), my(isl.y), 16, isl.hue, isl.code.charCodeAt(0) * 7 + isl.code.charCodeAt(1));
    const hot = isl.id === c.from || isl.id === c.to;
    if (hot) { ctx.strokeStyle = isl.id === c.to ? PAL.red : PAL.amber; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx(isl.x), my(isl.y), 20 + Math.sin(s.t * 4) * 2, 0, 7); ctx.stroke(); }
    text(ctx, isl.code, mx(isl.x), my(isl.y) + 26, hot ? 16 : 12.5, hot ? '#ffffff' : '#cfe9f5', 900, 'center');
  }
  // front labels last, on dark pills so they never collide with island codes
  for (const f of s.fronts) {
    const fx = clamp(mx(f.x), x + 52, x + w - 52), fy = clamp(my(f.y) - (f.radius / 100) * w * 0.62, y + 44, y + h - 16);
    ctx.fillStyle = 'rgba(8,20,40,0.88)'; roundRect(ctx, fx - 46, fy - 13, 92, 22, 11); ctx.fill();
    ctx.strokeStyle = f.color; ctx.lineWidth = 1.6; roundRect(ctx, fx - 46, fy - 13, 92, 22, 11); ctx.stroke();
    text(ctx, f.kind, fx, fy + 4, 13.5, '#ffffff', 900, 'center');
  }
  ctx.restore();
  const from = islandById(c.from), to = islandById(c.to);
  text(ctx, `CHART · ${from.name.toUpperCase()} → ${to.name.toUpperCase()}`, x + 16, y + 26, 18, '#ffffff', 900);
  text(ctx, `${s.directNm} NM`, x + w - 16, y + 26, 18, PAL.amber, 900, 'right');
}

function bottomStrip(ctx, s, primaryId, primaryLabel, primarySub) {
  panel(ctx, 14, 652, 470, 134, PAL.cream);
  text(ctx, 'NEXT', 32, 688, 19, PAL.orange, 900);
  text(ctx, s.nextIntent, 104, 688, 20, PAL.ink, 900);
  text(ctx, 'THEN', 32, 722, 19, PAL.teal, 900);
  text(ctx, s.thenIntent, 104, 722, 20, PAL.ink, 900);
  text(ctx, `MORALE ${s.morale} · SAFETY ${s.safety} · LEGS HOME ${s.legs.length}`, 32, 758, 17, '#5a4632', 800);
  panel(ctx, 498, 652, 470, 134, '#e9f6ef');
  text(ctx, `PLAN · KNAPSACK ${s.plan.kg}/${s.payloadCap}kg → $${s.plan.value}`, 516, 686, 19, '#14663c', 900);
  wrapText(ctx, s.plan.chosen.map((i) => i.name).join(' · ') || 'No cargo fits — passengers only.', 516, 714, 436, 16.5, PAL.ink, 700, 1.3);
  button(ctx, primaryId, 982, 652, 284, 134, primaryLabel, primarySub, { fill: '#ffd166', fill2: '#ff7a1a', size: 27 });
}

function drawDispatch(ctx, s) {
  banner(ctx, s);
  const c = currentContract(s), pilot = currentPilot(s);
  const from = islandById(c.from), to = islandById(c.to);
  chaseScene(ctx, s, 14, 96, 756, 548);
  const alt = 2600 + (s.contractIdx * 640 + s.legs.length * 310) % 3400;
  const spd = 118 + (s.contractIdx * 9 + Math.round(s.shearTo)) % 42;
  const hdg = (Math.round(Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI) + 360) % 360;
  hudBox(ctx, 30, 112, 'ALTITUDE', alt.toLocaleString('en-US'), 'FT');
  hudBox(ctx, 190, 112, 'SPEED', String(spd), 'KT');
  hudBox(ctx, 350, 112, 'HEADING', `${String(hdg).padStart(3, '0')}°`, '');
  // waypoint arrow + distance
  ctx.save();
  ctx.translate(600, 140); ctx.rotate(-0.5 + Math.sin(s.t * 2) * 0.06);
  ctx.fillStyle = PAL.amber; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-16, -15); ctx.lineTo(-7, 0); ctx.lineTo(-16, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, `${Math.max(4, Math.round(s.directNm * 0.42))}.4 NM`, 600, 192, 22, '#ffffff', 900, 'center');
  // pilot bust, big, bottom-left of the chase frame
  sprite(ctx, 'pilot', 18, 368, 190);
  panel(ctx, 196, 560, 330, 72, 'rgba(255,243,214,0.96)');
  text(ctx, pilot.name.toUpperCase(), 212, 590, 19, PAL.ink, 900);
  text(ctx, `${pilot.trait} · doubt ${pilot.doubtLevel} · fatigue ${pilot.fatigue}`, 212, 616, 16, '#5a4632', 800);
  // promise vs weather readout
  panel(ctx, 540, 548, 216, 84, 'rgba(20,33,61,0.92)', PAL.amber);
  text(ctx, `PROMISED ${fmtClock(s.promiseClock)}`, 556, 580, 19, '#ffffff', 900);
  text(ctx, `SHEAR ${s.shearTo}KT · THREAT ${Math.round(s.threatTo * 100)}%`, 552, 608, 14.5, s.threatTo > 0.45 ? '#ff8fa3' : '#9fe8ff', 900);
  mapPanel(ctx, s, 782, 96, 484, 262);
  // ATC two-way decision
  panel(ctx, 782, 366, 484, 150, PAL.cream);
  text(ctx, 'ATC — YOUR CALL, CAPTAIN', 798, 394, 19, PAL.red, 900);
  wrapText(ctx, s.message || s.atcLine, 798, 420, 452, 16.5, PAL.ink, 700, 1.25);
  const bw = 148;
  button(ctx, 'atc-obey', 798, 452, bw, 52, '1 OBEY', `+11m · ${fuelForLeg(s, 'obey')}kg`, { active: s.atcChoice === 'obey', size: 18 });
  button(ctx, 'atc-negotiate', 954, 452, bw, 52, '2 NEGOTIATE', `gamble · ${fuelForLeg(s, 'negotiate')}kg`, { active: s.atcChoice === 'negotiate', size: 17 });
  button(ctx, 'atc-divert', 1110, 452, bw - 6, 52, '3 DIVERT', `+26m · ${fuelForLeg(s, 'divert')}kg`, { active: s.atcChoice === 'divert', size: 18 });
  // manifest
  panel(ctx, 782, 524, 484, 120, '#fdf6e3');
  text(ctx, `MANIFEST · ${c.pax} SOULS → ${to.name.toUpperCase()}${c.medical ? ' · MEDICAL' : ''}`, 798, 552, 18, PAL.ink, 900);
  wrapText(ctx, c.names.slice(0, 5).join(' · ') + (c.names.length > 5 ? ` · +${c.names.length - 5} more souls` : ''), 798, 578, 452, 16, '#4a3b28', 700, 1.3);
  text(ctx, `PAYS $${c.pay} + cargo $${s.plan.value} · runway ${to.rwy} · ${to.len}m`, 798, 630, 16.5, PAL.teal, 900);
  bottomStrip(ctx, s, 'fly', '▶ FLY THE LEG', `${from.code} → ${to.code} · Enter`);
}

function gauge(ctx, cx, cy, r, label, value, frac, color) {
  ctx.save();
  ctx.fillStyle = '#101d38'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? PAL.red : '#cfe9f5'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14)); ctx.stroke();
  ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  text(ctx, value, cx, cy + r * 0.52, 17, '#ffffff', 900, 'center');
  text(ctx, label, cx, cy + r + 20, 14, PAL.ink, 900, 'center');
  ctx.restore();
}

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
  text(ctx, `Inbound ${to.name} · runway ${to.rwy} · shear ${s.shearTo} kt · promised ${fmtClock(s.promiseClock)} · ${c.pax} souls aboard`,
    478, 314, 18.5, '#5a4632', 800);
  panel(ctx, 478, 238, 758, 46, '#e9f6ef', PAL.teal);
  text(ctx, 'FORECAST', 496, 268, 17, PAL.teal, 900);
  text(ctx, s.fronts.map((f) => `${f.kind} drifting ${f.vx >= 0 ? 'E' : 'W'}${Math.abs(f.vx).toFixed(1)}`).join('  ·  '), 596, 268, 16.5, PAL.ink, 800);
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
  // instruments stay alive under the emotion
  panel(ctx, 14, 652, 1252, 134, '#fdf6e3');
  const gs = [
    ['ALT FT', (3100 + s.contractIdx * 470).toLocaleString('en-US'), 0.42 + s.contractIdx * 0.05, '#9fe8ff'],
    ['SPD KT', String(126 + s.contractIdx * 7), 0.5 + s.contractIdx * 0.04, PAL.amber],
    ['HDG', `${String((64 + s.contractIdx * 37) % 360).padStart(3, '0')}°`, ((64 + s.contractIdx * 37) % 360) / 360, '#9fe8ff'], ['FUEL KG', String(s.fuelKg), s.fuelKg / s.tankKg, PAL.orange],
    ['SHEAR KT', String(s.shearTo), s.shearTo / 20, PAL.red], ['MORALE', String(s.morale), s.morale / 100, PAL.green],
  ];
  gs.forEach(([label, v, f, color], i) => gauge(ctx, 120 + i * 208, 712, 44, label, v, f, color));
}

function drawDepot(ctx, s) {
  banner(ctx, s);
  panel(ctx, 14, 96, 300, 548, '#ffe3ae');
  ctx.save(); roundRect(ctx, 14, 96, 300, 548, 14); ctx.clip();
  const g = ctx.createLinearGradient(14, 96, 14, 644);
  g.addColorStop(0, '#8fd8e8'); g.addColorStop(0.55, '#ffd98e'); g.addColorStop(1, '#ff9e5e');
  ctx.fillStyle = g; ctx.fillRect(14, 96, 300, 548);
  islandBlob(ctx, 164, 560, 120, 150, 41);
  sprite(ctx, 'tower', 44, 130, 240);
  ctx.restore();
  panel(ctx, 30, 500, 268, 128, 'rgba(20,33,61,0.94)', PAL.amber);
  text(ctx, 'TURNAROUND', 164, 536, 24, '#ffffff', 900, 'center');
  text(ctx, `$${s.credits.toLocaleString('en-US')} in the tin`, 164, 568, 19, PAL.amber, 900, 'center');
  text(ctx, s.lastLanding ? `Last landing: ${s.lastLanding.verdict} ${s.lastLanding.landing}/100` : 'Day 3 · home base', 164, 598, 15.5, '#cfe9f5', 800, 'center');
  text(ctx, 'DEPOT — 9 UPGRADES, PICK YOUR POISON', 340, 128, 27, PAL.cream, 900);
  UPGRADES.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 340 + col * 312, y = 144 + row * 168, w = 296, h = 156;
    const lvl = s.upgrades[u.id];
    panel(ctx, x, y, w, h, lvl ? '#e9f6ef' : PAL.cream);
    text(ctx, u.icon, x + 18, y + 48, 34, PAL.orange, 900);
    text(ctx, u.name, x + 62, y + 42, 19.5, PAL.ink, 900);
    wrapText(ctx, u.desc, x + 18, y + 76, w - 36, 16, '#5a4632', 700, 1.25);
    text(ctx, lvl ? `LEVEL ${lvl}/3 · working for you` : 'NOT INSTALLED YET', x + 18, y + 103, 14.5, lvl ? PAL.green : '#8a7554', 900);
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < lvl ? PAL.green : '#d8c9a3';
      ctx.beginPath(); ctx.arc(x + 28 + p * 26, y + h - 24, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = PAL.navy; ctx.lineWidth = 1.6; ctx.stroke();
    }
    button(ctx, `buy-${u.id}`, x + 118, y + h - 46, 162, 38, lvl >= 3 ? 'MAXED' : `BUY $${u.cost}`, null,
      { size: 17, disabled: lvl >= 3 || s.credits < u.cost, active: lvl > 0 });
  });
  bottomStrip(ctx, s, 'depart', '▶ NEXT LEG', 'back to the chart · Enter');
}

function drawAudit(ctx, s) {
  banner(ctx, s);
  const a = audit(s);
  panel(ctx, 14, 96, 300, 548, PAL.navy, PAL.amber);
  text(ctx, 'EVERYONE HOME', 164, 150, 27, PAL.cream, 900, 'center');
  text(ctx, a.grade, 164, 330, 190, PAL.amber, 900, 'center');
  text(ctx, `SCORE ${a.score}/100`, 164, 384, 30, '#ffffff', 900, 'center');
  const stats = [
    [`${a.paxHome} souls carried home`, ''],
    [`${a.onTime}/${a.legs} promises kept`, ''],
    [`landing avg ${a.landing}/100`, ''],
    [`fuel honesty ${a.fuelScore}/100`, ''],
    [`$${s.credits.toLocaleString('en-US')} in the tin`, ''],
  ];
  stats.forEach(([t], i) => text(ctx, t, 164, 438 + i * 38, 19, '#cfe9f5', 800, 'center'));
  // fuel promised vs burned chart
  panel(ctx, 328, 96, 520, 548, PAL.cream);
  text(ctx, 'FUEL: PROMISED vs BURNED (kg)', 352, 134, 21, PAL.ink, 900);
  const maxV = Math.max(...s.legs.map((l) => Math.max(l.promisedFuel, l.burnedFuel)), 1);
  s.legs.forEach((l, i) => {
    const y = 168 + i * 74;
    text(ctx, `${l.from}→${l.to}`, 352, y + 20, 17, PAL.ink, 900);
    bar(ctx, 452, y, 300, 17, l.promisedFuel / maxV, PAL.teal);
    text(ctx, String(l.promisedFuel), 762, y + 15, 15, PAL.teal, 900);
    bar(ctx, 452, y + 24, 300, 17, l.burnedFuel / maxV, l.burnedFuel > l.promisedFuel ? PAL.red : PAL.green);
    text(ctx, String(l.burnedFuel), 762, y + 39, 15, l.burnedFuel > l.promisedFuel ? PAL.red : PAL.green, 900);
    text(ctx, `${l.pilot} · ${l.verdict} · ${l.onTime ? 'ON TIME' : `+${l.lateMin}m`}`, 352, y + 62, 14.5, '#5a4632', 700);
  });
  // manifest
  panel(ctx, 862, 96, 404, 548, '#fdf6e3');
  text(ctx, `MANIFEST · ${a.paxHome} NAMES`, 886, 134, 21, PAL.ink, 900);
  s.manifest.slice(0, 13).forEach((m, i) => {
    const y = 172 + i * 36;
    text(ctx, m.name, 886, y, 17, PAL.ink, 800);
    text(ctx, m.route, 1108, y, 15, PAL.teal, 900);
    text(ctx, m.status === 'HOME ON TIME' ? '✓' : '◐', 1236, y, 18, m.status === 'HOME ON TIME' ? PAL.green : PAL.orange, 900, 'right');
    ctx.strokeStyle = 'rgba(20,33,61,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(886, y + 10); ctx.lineTo(1242, y + 10); ctx.stroke();
  });
  text(ctx, '✓ on time · ◐ late', 1242, 134, 14, '#5a4632', 800, 'right');
  if (s.manifest.length > 13) text(ctx, `…and ${s.manifest.length - 13} more, all home.`, 886, 172 + 13 * 36, 16, '#5a4632', 800);
  bottomStrip(ctx, s, 'again', '▶ FLY DAY 4', `seed ${s.seed} · replayable`);
}

function drawFly(ctx, s) {
  const f = s.fly;
  chaseScene(ctx, s, 0, 0, W, H, {
    planeW: 620, planeX: W / 2 + f.x * 300, planeY: H * 0.58 + f.y * 130, bank: f.bank,
    ring: f.ring ? { x: W / 2 + f.ring.x * 420, y: H * 0.38 + f.ring.y * 200, r: 34 + f.ring.z * 66 } : undefined,
  });
  panel(ctx, 14, 14, 760, 64, 'rgba(20,33,61,0.92)', PAL.amber);
  text(ctx, f.phase === 'roll' ? 'TAKEOFF ROLL — THROTTLE UP (W), ROTATE AT Vr' :
    f.phase === 'rings' ? `THREAD THE RINGS ${f.ringsDone}/3 — A/D bank · UP/DOWN pitch` : 'FINAL — FLARE GENTLY [UP] OVER THE STRIP',
    32, 56, 23, '#ffffff', 900);
  hudBox(ctx, 14, 92, 'ALTITUDE', String(Math.round(f.alt)), 'FT');
  hudBox(ctx, 174, 92, 'SPEED', String(Math.round(f.spd)), 'KT');
  hudBox(ctx, 334, 92, 'HEADING', `${String(Math.round(f.hdg)).padStart(3, '0')}°`, '');
  hudBox(ctx, 1118, 92, 'DIST', f.dist.toFixed(1), 'NM');
  // waypoint arrow
  ctx.save(); ctx.translate(640, 120); ctx.rotate(f.arrow);
  ctx.fillStyle = PAL.amber; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(-20, -18); ctx.lineTo(-9, 0); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (f.phase === 'roll') {
    const ready = f.spd >= 68;
    panel(ctx, 470, 600, 340, 92, ready ? PAL.amber : 'rgba(20,33,61,0.9)', PAL.navy);
    text(ctx, ready ? 'ROTATE! [UP]' : `Vr 68 KT · NOW ${Math.round(f.spd)}`, 640, 660, 40, ready ? PAL.ink : '#ffffff', 900, 'center');
  }
  if (f.message) {
    panel(ctx, 340, 700, 600, 64, 'rgba(255,243,214,0.96)');
    text(ctx, f.message, 640, 742, 22, PAL.ink, 900, 'center');
  }
  text(ctx, 'ESC chart · P pause', 1262, 786, 15, 'rgba(255,255,255,0.85)', 800, 'right');
}

export function draw(ctx, s) {
  buttons = [];
  ctx.fillStyle = PAL.navy; ctx.fillRect(0, 0, W, H);
  if (!art.ready) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#173a5e'); g.addColorStop(1, '#0e5a6d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text(ctx, 'THE WEATHER KEEPS YOUR PROMISES', W / 2, 330, 44, PAL.cream, 900, 'center');
    text(ctx, `LOADING ART… ${art.loaded}/${art.total} sprites`, W / 2, 400, 26, PAL.amber, 900, 'center');
    bar(ctx, W / 2 - 220, 430, 440, 22, art.loaded / art.total, PAL.amber, 'rgba(255,255,255,0.25)');
    text(ctx, 'Procedural fallback armed if a sprite fails.', W / 2, 500, 18, '#cfe9f5', 700, 'center');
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
export { lerp };
