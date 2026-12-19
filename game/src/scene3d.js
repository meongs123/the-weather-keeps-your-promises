// Real 3D world (Three.js, vendored locally): dusk archipelago, sea with sun
// glitter, island runway with edge lights, storm cell, gold rings, and a
// multi-part smooth seaplane. Two cameras: chase (hero plane large) and
// cockpit (windshield view down the runway, HUD drawn by the 2D overlay).
import * as THREE from '../vendor/three.module.min.js';

let renderer, scene, camera, plane, prop, ringMesh, stormGroup, water, ready = false;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.75, metalness: opts.metal ?? 0.05, flatShading: false, envMapIntensity: 0.7, ...opts.extra });
}

function buildPlane() {
  const g = new THREE.Group();
  const cream = mat(0xf6ead2, { rough: 0.45 }), teal = mat(0x0e7c86, { rough: 0.4 }),
    orange = mat(0xff7a1a, { rough: 0.45 }), dark = mat(0x22304d, { rough: 0.35, metal: 0.3 }),
    glass = new THREE.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.85 });
  // fuselage: lathe for a smooth tapered body (nose +Z)
  const pts = [];
  const profile = [[0.01, -3.4], [0.32, -3.1], [0.55, -2.2], [0.72, -0.8], [0.78, 0.4], [0.74, 1.5], [0.58, 2.4], [0.34, 3.1], [0.05, 3.45]];
  for (const [r, z] of profile) pts.push(new THREE.Vector2(r, z));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), cream);
  body.rotation.x = Math.PI / 2; g.add(body);
  // belly stripe + cheatline
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.795, 0.795, 3.4, 56, 1, true, Math.PI * 0.82, Math.PI * 0.36), teal);
  stripe.rotation.x = Math.PI / 2; stripe.position.z = 0.1; g.add(stripe);
  // cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 28), glass);
  canopy.scale.set(0.92, 0.62, 1.7); canopy.position.set(0, 0.52, 1.55); g.add(canopy);
  // cabin windows
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), glass);
    win.position.set(side * 0.755, 0.28, 0.55 - i * 0.62);
    win.scale.set(0.28, 1, 1.25); g.add(win);
  }
  // high wing with rounded tips (extruded shape)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-4.6, 0.55); wingShape.quadraticCurveTo(-4.85, 0, -4.6, -0.55);
  wingShape.lineTo(4.6, -0.55); wingShape.quadraticCurveTo(4.85, 0, 4.6, 0.55); wingShape.closePath();
  const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.09, bevelSegments: 5, curveSegments: 24 }), teal);
  wing.rotation.x = Math.PI / 2; wing.position.set(0, 0.86, 0.55); g.add(wing);
  const leadCurve = new THREE.CatmullRomCurve3([V(-4.7,1.02,0.95),V(-2.4,0.92,1.12),V(0,0.88,1.14),V(2.4,0.92,1.12),V(4.7,1.02,0.95)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(leadCurve, 40, 0.09, 14), teal));
  for (const side of [-1, 1]) { // orange wingtips + struts
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 18), orange); tip.scale.set(0.75, 0.16, 0.95);
    tip.position.set(side * 4.35, 0.86, 0.55); g.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 16), dark);
    strut.position.set(side * 1.55, 0.05, 0.62); strut.rotation.z = side * 1.12; g.add(strut);
  }
  // tail: fin + stabilizer
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.quadraticCurveTo(0.15, 1.25, 0.75, 1.45);
  finShape.quadraticCurveTo(1.25, 1.5, 1.35, 0.9); finShape.lineTo(1.45, 0); finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 4, curveSegments: 24 }), orange);
  fin.rotation.y = Math.PI / 2; fin.position.set(0.05, 0.35, -3.35); g.add(fin);
  const stab = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), teal); stab.scale.set(1.65, 0.07, 0.46);
  stab.position.set(0, 0.42, -3.15); g.add(stab);
  // floats on struts (seaplane)
  for (const side of [-1, 1]) {
    const floatPts = [[0.02, -1.9], [0.24, -1.5], [0.3, -0.4], [0.3, 0.9], [0.2, 1.7], [0.02, 2.05]].map(([r, z]) => new THREE.Vector2(r, z));
    const fl = new THREE.Mesh(new THREE.LatheGeometry(floatPts, 36), orange);
    fl.rotation.x = Math.PI / 2; fl.position.set(side * 1.15, -1.55, 0.35); g.add(fl);
    for (const zz of [1.15, -0.5]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 16), dark);
      leg.position.set(side * 0.92, -0.95, zz); leg.rotation.z = side * 0.38; g.add(leg);
    }
  }
  // engine cowl + spinning prop with translucent disc
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 24), orange); cowl.scale.set(1, 1, 0.62);
  cowl.rotation.x = Math.PI / 2; cowl.position.z = 3.25; g.add(cowl);
  prop = new THREE.Group(); prop.position.z = 3.62;
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 16), dark); blade.scale.set(0.13, 0.95, 0.035); blade.rotation.y = 0.5;
    blade.position.y = 0.75;
    const holder = new THREE.Group(); holder.rotation.z = (i / 3) * Math.PI * 2; holder.add(blade); prop.add(holder);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.55, 64),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, side: THREE.DoubleSide }));
  prop.add(disc);
  const spinner = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), teal);
  spinner.scale.set(1, 1, 1.7); spinner.position.z = 0.18; prop.add(spinner);
  g.add(prop);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

function island(x, z, r, hue, withRunway = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.25, 1.6, 64, 3), mat(0xe8cf9a, { rough: 1 }));
  sand.position.y = -0.4; g.add(sand);
  const hillGeo = new THREE.SphereGeometry(r * 0.82, 56, 36);
  { const hp = hillGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) { const vx=hp.getX(i), vy=hp.getY(i), vz=hp.getZ(i);
      const n = 1 + Math.sin(vx*0.55+x)*0.035 + Math.cos(vz*0.5+z)*0.035 + Math.sin((vx+vz)*0.9)*0.02;
      hp.setXYZ(i, vx*n, vy*n, vz*n); }
    hillGeo.computeVertexNormals(); }
  const hill = new THREE.Mesh(hillGeo, mat(hue, { rough: 1 }));
  hill.scale.y = withRunway ? 0.09 : 0.34; hill.position.y = withRunway ? -0.85 : 0.1; g.add(hill);
  // palms: curved trunk + frond cones
  for (let i = 0; i < Math.floor(r * 1.6); i++) {
    const a = (i * 2.399) % (Math.PI * 2), rr = r * (0.45 + ((i * 37) % 40) / 100);
    const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
    if (withRunway && Math.abs(px) < 4.6) continue;
    const lean = Math.sin(i * 3.1) * 0.55;
    const trunkCurve = new THREE.CatmullRomCurve3([V(px,0.4,pz), V(px+lean*0.3,1.6,pz), V(px+lean,2.9,pz)]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.13, 12), mat(0x8a6a44, { rough: 1 }));
    g.add(trunk);
    for (let fr = 0; fr < 8; fr++) { // organic arching fronds, no cones/boxes
      const fa = (fr / 8) * Math.PI * 2 + i;
      const tipX = px + lean + Math.cos(fa) * 1.55, tipZ = pz + Math.sin(fa) * 1.55;
      const frondCurve = new THREE.CatmullRomCurve3([V(px+lean,2.95,pz),
        V(px+lean+Math.cos(fa)*0.8, 3.45, pz+Math.sin(fa)*0.8), V(tipX, 2.75, tipZ)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(frondCurve, 12, 0.045, 8), mat(0x2e8b57, { rough: 1 })));
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), mat(fr%2?0x35a065:0x2e8b57, { rough: 1 }));
      leaf.scale.set(0.95, 0.07, 0.30); leaf.position.set((px+lean+tipX)/2, 3.22, (pz+tipZ)/2);
      leaf.rotation.set(Math.sin(fa)*0.35, -fa, -Math.cos(fa)*0.35); g.add(leaf);
    }
    const nuts = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), mat(0x6a4a2a, { rough: 1 }));
    nuts.position.set(px+lean, 2.82, pz); g.add(nuts);
  }
  if (withRunway) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, r * 2.15), mat(0x2e3644, { rough: 0.95 }));
    strip.position.y = 1.55; g.add(strip);
    for (let i = 0; i < 9; i++) { // centreline dashes
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 1.7), mat(0xffffff, { rough: 0.6 }));
      dash.position.set(0, 1.72, -r * 0.92 + i * r * 0.23); g.add(dash);
    }
    for (let i = 0; i < 5; i++) { // threshold bars
      const barM = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 2.4), mat(0xffffff, { rough: 0.6 }));
      barM.position.set(-1.6 + i * 0.8, 1.72, r * 0.98); g.add(barM);
    }
    const lightGeo = new THREE.SphereGeometry(0.17, 18, 12);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc94d });
    for (let i = 0; i < 10; i++) for (const side of [-1, 1]) {
      const li = new THREE.Mesh(lightGeo, lightMat);
      li.position.set(side * 2.7, 1.85, -r + i * (r * 2 / 9)); g.add(li);
    }
    // PAPI boxes left of threshold
    [0xffffff, 0xffffff, 0xff3b30, 0xff3b30].forEach((col, i) => {
      const papi = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.3), new THREE.MeshBasicMaterial({ color: col }));
      papi.position.set(-3.9 - i * 0.75, 0.95, r * 0.9); g.add(papi);
    });
    // tower + hangar
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 5.2, 36, 4), mat(0xf2e3c2));
    tower.position.set(6.4, 3.1, -r * 0.4); g.add(tower);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.0, 1.1, 36, 3),
      new THREE.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.15, metalness: 0.3 }));
    cab.position.set(6.4, 6.2, -r * 0.4); g.add(cab);
    const hangar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5.5, 40, 1, false, 0, Math.PI), mat(0xb8563f, { rough: 0.9 }));
    hangar.rotation.z = Math.PI / 2; hangar.rotation.y = Math.PI / 2;
    hangar.position.set(-6.8, 0.7, -r * 0.55); g.add(hangar);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function initScene3d(canvas) {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  } catch { return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
  renderer.setSize(1280, 800, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xff9e5e, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  // dusk sky: big gradient dome via vertex colours
  const skyGeo = new THREE.SphereGeometry(420, 48, 28);
  const cols = [];
  const top = new THREE.Color(0x1d2f5e), mid = new THREE.Color(0x8e4a7d), low = new THREE.Color(0xff9e5e), bot = new THREE.Color(0xffd98e);
  const pos = skyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / 420, -1, 1);
    const c = t > 0.35 ? mid.clone().lerp(top, (t - 0.35) / 0.65)
      : t > 0 ? low.clone().lerp(mid, t / 0.35) : bot.clone().lerp(low, Math.min(1, -t * 2));
    cols.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  scene.fog = new THREE.Fog(0xd97a6b, 120, 380);
  // sun disc + glow sprite
  const sun = new THREE.Mesh(new THREE.CircleGeometry(17, 32), new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false }));
  sun.position.set(150, 42, -300); sun.lookAt(0, 10, 0); scene.add(sun);
  const glowTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,220,160,0.9)'); gr.addColorStop(1, 'rgba(255,160,80,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, fog: false, depthWrite: false }));
  glow.scale.set(120, 120, 1); glow.position.copy(sun.position); scene.add(glow);
  // lights: warm low sun + sky fill
  const sunLight = new THREE.DirectionalLight(0xffb37a, 2.6);
  sunLight.position.set(90, 46, -120); sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.6; sunLight.shadow.radius = 4;
  sunLight.shadow.camera.left = -70; sunLight.shadow.camera.right = 70;
  sunLight.shadow.camera.top = 70; sunLight.shadow.camera.bottom = -70;
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0xbdd8f2, 0x4a6a52, 1.25));
  scene.add(new THREE.AmbientLight(0xffd9b0, 0.35));
  // sea
  water = new THREE.Mesh(new THREE.PlaneGeometry(760, 760, 110, 110),
    new THREE.MeshStandardMaterial({ color: 0x146b8a, roughness: 0.42, metalness: 0.25 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.55; water.receiveShadow = true;
  scene.add(water);
  // archipelago: destination island with runway ahead (-Z), neighbours around
  scene.add(island(0, -95, 17, 0x3f9e5f, true));
  scene.add(island(-62, -70, 13, 0x35965e));
  scene.add(island(58, -58, 11, 0x4aa564));
  scene.add(island(-38, -150, 19, 0x2f8a54));
  scene.add(island(74, -140, 15, 0x3f9e5f));
  scene.add(island(-95, -120, 12, 0x35965e));
  scene.add(island(30, -205, 22, 0x2f8a54));
  // framing cliffs near camera path
  for (const [x, z, h] of [[-34, -34, 15], [38, -44, 12], [-52, -86, 18]]) {
    const cliffGeo = new THREE.SphereGeometry(11, 48, 32);
    { const cp = cliffGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) { const vx=cp.getX(i), vy=cp.getY(i), vz=cp.getZ(i);
        const n = 1 + Math.sin(vy*0.7+x)*0.06 + Math.cos(Math.atan2(vz,vx)*3+x)*0.08;
        cp.setXYZ(i, vx*n*0.82, vy, vz*n*0.82); }
      cliffGeo.computeVertexNormals(); }
    const cliffM = new THREE.Mesh(cliffGeo, mat(0x9a7a5c, { rough: 1 }));
    cliffM.scale.y = h / 13; cliffM.position.set(x, h / 2 - 2, z); cliffM.castShadow = true; scene.add(cliffM);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(6.5, 36, 22), mat(0x3f9e5f, { rough: 1 }));
    cap.scale.y = 0.4; cap.position.set(x, h - 1.6, z); scene.add(cap);
  }
  // clouds: flattened sphere clusters, warm-lit
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf6c39a, transparent: true, opacity: 0.72 });
  for (let i = 0; i < 14; i++) {
    const cl = new THREE.Group();
    const cx = -160 + ((i * 53) % 320), cy = 34 + (i % 4) * 11, cz = -90 - (i * 29) % 190;
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + ((i + j) % 3) * 2.4, 32, 20), cloudMat);
      puff.scale.y = 0.45; puff.position.set(j * 6 - 9, (j % 2) * 1.6, (j % 3) * 2); cl.add(puff);
    }
    cl.position.set(cx, cy, cz); scene.add(cl);
  }
  // storm cell right of the approach: dark tower + rain curtain
  stormGroup = new THREE.Group(); stormGroup.position.set(52, 0, -105);
  const stormMat = new THREE.MeshStandardMaterial({ color: 0x525e80, roughness: 1, transparent: true, opacity: 0.94 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(9 - i * 0.7, 36, 24), stormMat);
    puff.scale.y = 0.72; puff.position.set(Math.sin(i * 2.2) * 5, 26 + i * 5.2, Math.cos(i * 1.7) * 4);
    stormGroup.add(puff);
  }
  const rain = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 13, 26, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9fc4e8, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false }));
  rain.position.y = 12; stormGroup.add(rain);
  scene.add(stormGroup);
  // gold ring to thread
  ringMesh = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.42, 24, 72),
    new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xcc7a00, emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.6 }));
  ringMesh.position.set(7, 17, -58); scene.add(ringMesh);
  plane = buildPlane(); plane.scale.setScalar(1.6);
  scene.add(plane);
  camera = new THREE.PerspectiveCamera(62, 1280 / 800, 0.1, 900);
  ready = true;
  return true;
}

// mode: 'chase' | 'cockpit'; f = fly state or null (dispatch hero shot)
export function renderScene3d(s, mode) {
  if (!ready) return false;
  const t = s.t || 0;
  const f = s.fly;
  const bank = f ? f.bank : Math.sin(t * 0.6) * 0.14;
  const px = f ? f.x * 13 : -4.5 + Math.sin(t * 0.45) * 1.2;
  const py = f ? 13 + (f.y || 0) * -5.5 : 16.5 + Math.sin(t * 0.9) * 0.7;
  const pz = f && f.phase === 'final' ? -64 : -6;
  plane.position.set(px, py, pz);
  plane.rotation.set(f ? (f.pitch || 0) * 0.55 : Math.sin(t * 0.8) * 0.03, Math.PI, -bank * 0.62);
  // plane model nose is +Z; rotate PI about Y to face -Z (toward runway)
  if (prop) prop.rotation.z = t * 42;
  if (ringMesh) { ringMesh.visible = !(f && f.phase === 'final'); ringMesh.rotation.z = t * 0.7; ringMesh.position.y = 17 + Math.sin(t * 1.6) * 0.8; }
  if (stormGroup) stormGroup.position.x = 52 + Math.sin(t * 0.11) * 4;
  if (water) { // gentle swell
    const p = water.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, Math.sin(p.getX(i) * 0.09 + t * 1.3) * Math.cos(p.getY(i) * 0.07 + t) * 0.32);
    }
    p.needsUpdate = true; water.geometry.computeVertexNormals();
  }
  if (mode === 'cockpit') {
    camera.fov = 70; camera.aspect = 1280/800; camera.updateProjectionMatrix();
    plane.visible = false;
    const cx = px * 0.55, cy = py + 1.1;
    camera.position.set(cx, cy, pz + 2.2);
    camera.lookAt(cx * 0.4, cy - 9.5, -95);
    camera.rotation.z += -bank * 0.35;
  } else {
    camera.fov = 60; camera.aspect = 1280/800; camera.updateProjectionMatrix();
    plane.visible = true;
    camera.position.set(px + 12.5, py + 2.2, pz + 12.5);
    camera.lookAt(px - 3, py - 2.6, pz - 22);
    camera.rotation.z += -bank * 0.22;
  }
  renderer.render(scene, camera);
  return true;
}
