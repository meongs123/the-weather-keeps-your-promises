// Art: generated original sprites (Agnes, chroma-keyed WebP in assets/) with
// layered procedural fallbacks so the game never shows a hole if an asset
// fails. Terrain, sea, sky and instruments are painted dense and textured —
// no plain geometric shapes anywhere.
import { makeRng, clamp } from './rng.js';

export const PAL = {
  navy: '#14213d', ink: '#1b2a4a', cream: '#fff3d6', paper: '#ffe9bd',
  orange: '#ff7a1a', amber: '#ffb703', teal: '#0e9594', sea: '#1273a8',
  deepSea: '#0b4f7c', red: '#e63946', green: '#2a9d4f', sky1: '#ffd98e', sky2: '#ff9e5e',
};

const SPRITES = { plane: 'assets/plane.webp', pilot: 'assets/pilot.webp', storm: 'assets/storm.webp', tower: 'assets/tower.webp' };
export const art = { loaded: 0, total: Object.keys(SPRITES).length, ready: false, img: {} };

export function loadArt(onDone) {
  let settled = 0;
  const finish = () => { if (++settled >= art.total && !art.ready) { art.ready = true; onDone && onDone(); } };
  for (const [name, src] of Object.entries(SPRITES)) {
    const img = new Image();
    img.onload = () => { art.img[name] = img; art.loaded++; finish(); };
    img.onerror = finish;
    img.src = src;
  }
  setTimeout(() => { if (!art.ready) { art.ready = true; onDone && onDone(); } }, 2600);
}

export function sprite(ctx, name, x, y, w, opts = {}) {
  const img = art.img[name];
  if (img) {
    const h = w * (img.height / img.width);
    ctx.save();
    if (opts.flip) { ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, h); }
    else if (opts.rot) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.rot); ctx.drawImage(img, -w / 2, -h / 2, w, h); }
    else ctx.drawImage(img, x, y, w, h);
    ctx.restore();
    return h;
  }
  return fallback(ctx, name, x, y, w);
}

function fallback(ctx, name, x, y, w) {
  ctx.save(); ctx.translate(x, y);
  if (name === 'plane') {
    const h = w * 0.46;
    ctx.fillStyle = '#f4ead2'; ctx.strokeStyle = PAL.navy; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.34, h * 0.30, -0.18, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.teal;
    ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.72); ctx.lineTo(w * 0.52, h * 0.30); ctx.lineTo(w * 0.86, h * 0.78); ctx.lineTo(w * 0.60, h * 0.86); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.orange; ctx.fillRect(w * 0.30, h * 0.52, w * 0.42, h * 0.10);
    ctx.restore(); return h;
  }
  if (name === 'pilot') {
    const h = w * 1.2;
    ctx.fillStyle = '#e8a06a'; ctx.beginPath(); ctx.arc(w / 2, h * 0.34, w * 0.30, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(w / 2, h * 0.26, w * 0.32, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PAL.navy; ctx.beginPath(); ctx.moveTo(w * 0.08, h); ctx.quadraticCurveTo(w / 2, h * 0.55, w * 0.92, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.orange; ctx.beginPath(); ctx.moveTo(w * 0.42, h * 0.62); ctx.lineTo(w * 0.58, h * 0.62); ctx.lineTo(w / 2, h * 0.95); ctx.closePath(); ctx.fill();
    ctx.restore(); return h;
  }
  if (name === 'storm') {
    const h = w * 0.9;
    ctx.fillStyle = '#4a4e7a';
    for (const [cx, cy, r] of [[0.35, 0.42, 0.30], [0.62, 0.34, 0.34], [0.5, 0.55, 0.36]]) {
      ctx.beginPath(); ctx.arc(w * cx, h * cy, w * r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = PAL.amber;
    ctx.beginPath(); ctx.moveTo(w * 0.52, h * 0.55); ctx.lineTo(w * 0.40, h * 0.85); ctx.lineTo(w * 0.52, h * 0.82); ctx.lineTo(w * 0.44, h); ctx.lineTo(w * 0.66, h * 0.68); ctx.lineTo(w * 0.55, h * 0.70); ctx.closePath(); ctx.fill();
    ctx.restore(); return h;
  }
  const h = w * 1.15;
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(w * 0.38, h * 0.3, w * 0.24, h * 0.7);
  ctx.fillStyle = PAL.teal; ctx.fillRect(w * 0.28, h * 0.16, w * 0.44, h * 0.16);
  ctx.fillStyle = PAL.orange; ctx.beginPath(); ctx.moveTo(w * 0.24, h * 0.16); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.76, h * 0.16); ctx.closePath(); ctx.fill();
  ctx.restore(); return h;
}

// ---------- shared paint helpers ----------
export function panel(ctx, x, y, w, h, fill = PAL.cream, stroke = PAL.navy, r = 14) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,18,38,0.35)';
  roundRect(ctx, x + 4, y + 5, w, h, r); ctx.fill();
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 3; roundRect(ctx, x, y, w, h, r); ctx.stroke();
  ctx.restore();
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function text(ctx, str, x, y, size, color = PAL.ink, weight = 800, align = 'left', font = 'Verdana, Geneva, sans-serif') {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
  ctx.restore();
}
export function wrapText(ctx, str, x, y, maxW, size, color, weight = 700, lh = 1.25) {
  ctx.save(); ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { text(ctx, line, x, yy, size, color, weight); line = word; yy += size * lh; }
    else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, weight);
  ctx.restore();
  return yy;
}
export function bar(ctx, x, y, w, h, frac, color, bg = '#d8c9a3') {
  ctx.save();
  ctx.fillStyle = bg; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.55)'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
  ctx.restore();
}

// Textured island blob: layered shore, jungle speckle, palm crowns, village dots.
export function islandBlob(ctx, cx, cy, r, hue, seed) {
  const rng = makeRng(seed);
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, rr = r * rng.range(0.72, 1.08);
    pts.push([cx + Math.cos(a) * rr * 1.35, cy + Math.sin(a) * rr * 0.62]);
  }
  const blob = (scale, fill) => {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo((pts[0][0] + pts[13][0]) / 2, (pts[0][1] + pts[13][1]) / 2);
    for (let i = 0; i < 14; i++) {
      const p = pts[i], q = pts[(i + 1) % 14];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  };
  blob(1.14, 'rgba(140,230,220,0.55)');           // reef shallows
  blob(1.0, '#f2d492');                            // sand
  blob(0.84, `hsl(${hue} 62% 34%)`);               // jungle
  blob(0.58, `hsl(${hue} 70% 42%)`);               // canopy heart
  for (let i = 0; i < r * 1.5; i++) {              // speckle texture
    const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * r * 0.8;
    ctx.fillStyle = `hsla(${hue + rng.range(-24, 24)} 75% ${rng.range(24, 55)}% / 0.8)`;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d * 0.58, rng.range(1.4, 3.6), 0, 7); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {                    // palm crowns
    const px = cx + rng.range(-r, r) * 1.1, py = cy + rng.range(-r, r) * 0.4;
    ctx.strokeStyle = '#1d6b3a'; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k - 2) * 0.55;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9, px + Math.cos(a) * 15, py + Math.sin(a) * 12 + 4);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {                    // village rooftops
    const px = cx + rng.range(-r, r) * 0.9, py = cy + rng.range(-r, r) * 0.34;
    ctx.fillStyle = ['#ff7a1a', '#e63946', '#fff3d6'][i % 3];
    ctx.fillRect(px, py, 5, 3.4);
  }
}

export function seaTexture(ctx, x, y, w, h, t, seed = 5) {
  const rng = makeRng(seed);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(190,240,255,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const wx = x + rng.next() * w, wy = y + rng.next() * h, len = rng.range(14, 44);
    const off = Math.sin(t * 1.4 + i) * 4;
    ctx.beginPath(); ctx.moveTo(wx + off, wy);
    ctx.quadraticCurveTo(wx + len / 2 + off, wy - 3, wx + len + off, wy); ctx.stroke();
  }
  ctx.restore();
}

export function rainStreaks(ctx, x, y, w, h, t, n = 70) {
  const rng = makeRng(99);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(200,230,255,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const rx = x + ((rng.next() * w + t * 260) % w), ry = y + ((rng.next() * h + t * 620) % h);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22); ctx.stroke();
  }
  ctx.restore();
}

// Layered sea cliff: warm strata rock, green cap, foam collar, waterfall.
// Foreground framing for the chase and cockpit views — painted, never a
// plain triangle. flip mirrors the face toward frame centre.
export function cliff(ctx, x, y, w, h, seed = 7, flip = false) {
  const rng = makeRng(seed);
  ctx.save(); ctx.translate(x, y); if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  const face = (inset, top, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(inset, h);
    ctx.lineTo(inset + w * 0.06, top + h * 0.34);
    ctx.lineTo(inset + w * 0.20, top + h * 0.16);
    ctx.lineTo(inset + w * 0.46, top);
    ctx.lineTo(inset + w * 0.78, top + h * 0.05);
    ctx.lineTo(w - inset * 0.4, top + h * 0.22);
    ctx.lineTo(w - inset, h);
    ctx.closePath(); ctx.fill();
  };
  face(0, h * 0.10, '#6e4a35');            // shadow rock
  face(w * 0.05, h * 0.06, '#96684a');     // lit face
  face(w * 0.13, h * 0.03, '#b9835a');     // sun face
  // strata bands
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  for (let i = 0; i < 7; i++) {
    const sy = h * (0.22 + i * 0.11);
    ctx.strokeStyle = i % 2 ? 'rgba(70,40,24,0.45)' : 'rgba(255,214,170,0.35)';
    ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath(); ctx.moveTo(w * 0.04, sy);
    for (let px = 0.04; px <= 1.0; px += 0.12) ctx.lineTo(w * px, sy + Math.sin(px * 9 + seed) * h * 0.018);
    ctx.stroke();
  }
  // rock speckle + cracks
  for (let i = 0; i < w * 0.55; i++) {
    ctx.fillStyle = `hsla(${26 + rng.range(-8, 14)} 42% ${rng.range(26, 58)}% / 0.55)`;
    ctx.beginPath(); ctx.arc(rng.next() * w, h * 0.16 + rng.next() * h * 0.8, rng.range(1.5, 4.2), 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(50,28,16,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    let cx = w * rng.range(0.2, 0.85), cy = h * rng.range(0.14, 0.3);
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let k = 0; k < 4; k++) { cx += rng.range(-9, 9); cy += h * rng.range(0.08, 0.15); ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  // waterfall down the face
  const wx = w * 0.62;
  const wg = ctx.createLinearGradient(wx, h * 0.08, wx, h);
  wg.addColorStop(0, 'rgba(220,248,255,0.95)'); wg.addColorStop(1, 'rgba(140,220,245,0.35)');
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.moveTo(wx - 5, h * 0.10); ctx.lineTo(wx + 6, h * 0.10);
  ctx.lineTo(wx + 13, h); ctx.lineTo(wx - 12, h); ctx.closePath(); ctx.fill();
  ctx.restore();
  // green cap: canopy blobs + palms
  for (let i = 0; i < 26; i++) {
    const gx = w * (0.16 + rng.next() * 0.72), gy = h * (0.02 + rng.next() * 0.10);
    ctx.fillStyle = `hsl(${128 + rng.range(-26, 26)} 58% ${rng.range(26, 44)}%)`;
    ctx.beginPath(); ctx.arc(gx, gy, rng.range(9, 22), 0, 7); ctx.fill();
  }
  palm(ctx, w * 0.30, h * 0.10, Math.max(0.7, w / 190));
  palm(ctx, w * 0.80, h * 0.13, Math.max(0.55, w / 240));
  // foam collar at the waterline
  ctx.fillStyle = 'rgba(235,252,255,0.85)';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(w * (0.05 + i * 0.06), h - 3 + Math.sin(i * 1.7 + seed) * 3, w * 0.045, 5, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export function palm(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -26, 16, -44); ctx.stroke();
  ctx.strokeStyle = '#1d7a3d'; ctx.lineWidth = 4;
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.42;
    ctx.beginPath(); ctx.moveTo(16, -44);
    ctx.quadraticCurveTo(16 + Math.cos(a) * 24, -44 + Math.sin(a) * 20 - 6,
      16 + Math.cos(a) * 38, -44 + Math.sin(a) * 26 + 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.arc(12, -40, 4.5, 0, 7); ctx.arc(20, -38, 4, 0, 7); ctx.fill();
  ctx.restore();
}

// Apron dressing for the turnaround: crates, barrels, cones, fuel bowser.
export function apronProps(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const crate = (cx, cy, w, c) => {
    ctx.fillStyle = c; ctx.fillRect(cx, cy, w, w * 0.78);
    ctx.strokeStyle = 'rgba(60,36,18,0.8)'; ctx.lineWidth = 2.5; ctx.strokeRect(cx, cy, w, w * 0.78);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + w, cy + w * 0.78);
    ctx.moveTo(cx + w, cy); ctx.lineTo(cx, cy + w * 0.78); ctx.stroke();
  };
  crate(0, -34, 46, '#c98d4e'); crate(50, -28, 38, '#b57a3e'); crate(14, -66, 36, '#d9a35c');
  for (let i = 0; i < 3; i++) {
    const bx = 104 + i * 30;
    ctx.fillStyle = ['#e63946', '#0e9594', '#ffb703'][i];
    roundRect(ctx, bx, -44, 26, 44, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(20,33,61,0.7)'; ctx.lineWidth = 2; roundRect(ctx, bx, -44, 26, 44, 5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(bx + 2, -32, 22, 6); ctx.fillRect(bx + 2, -16, 22, 6);
  }
  for (let i = 0; i < 4; i++) {
    const cx = 206 + i * 44;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.moveTo(cx, -38); ctx.lineTo(cx + 13, 0); ctx.lineTo(cx - 13, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(cx - 7.5, -20, 15, 7);
    ctx.fillStyle = '#c24e00'; ctx.fillRect(cx - 16, -3, 32, 5);
  }
  ctx.restore();
}
