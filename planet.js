import * as THREE from './assets/vendor/three.module.min.js';

const R = 26;
const TAU = Math.PI * 2;
const PI = Math.PI;

const STATIONS = [
  { id: 'home',         label: 'Home Station', lon: 0 * TAU / 9 },
  { id: 'about',        label: 'About me',     lon: 1 * TAU / 9 },
  { id: 'education',    label: 'Education',    lon: 2 * TAU / 9 },
  { id: 'experience',   label: 'Experience',   lon: 3 * TAU / 9 },
  { id: 'projects',     label: 'Projects',     lon: 4 * TAU / 9 },
  { id: 'skills',       label: 'Skills',       lon: 5 * TAU / 9 },
  { id: 'achievements', label: 'Achievements', lon: 6 * TAU / 9 },
  { id: 'gallery',      label: 'Gallery',      lon: 7 * TAU / 9 },
  { id: 'contact',      label: 'Contact',      lon: 8 * TAU / 9 },
];

const WATER_BAYS = [
  1.5 * TAU / 9,
  4.5 * TAU / 9,
  7.5 * TAU / 9,
];

const CRYSTAL_COLORS = [0x54fadd, 0xff6bbf, 0x7c96ff, 0xffac43];

// Deterministic PRNG for repeatable low-poly terrain & trees
let rngSeed = 42197;
function rand() {
  rngSeed = (Math.imul(1664525, rngSeed) + 1013904223) >>> 0;
  return rngSeed / 4294967296;
}
const pick = arr => arr[Math.floor(rand() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function wrapAngleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function trackLat(lon) {
  return 0.065 * Math.sin(2 * lon) + 0.032 * Math.cos(3 * lon);
}

function sphereVec(lon, lat, radius = 1) {
  const cl = Math.cos(lat);
  return new THREE.Vector3(
    Math.cos(lon) * cl * radius,
    Math.sin(lat) * radius,
    Math.sin(lon) * cl * radius
  );
}

function isBridgeZone(lon) {
  for (const b of WATER_BAYS) {
    if (Math.abs(wrapAngleDiff(lon, b)) < 0.16) return true;
  }
  return false;
}

function terrainHeightAt(nx, ny, nz) {
  const lon = Math.atan2(nz, nx);
  const lat = Math.asin(clamp(ny, -1, 1));
  const tLat = trackLat(lon);
  const dLat = Math.abs(lat - tLat);

  // Base organic low-poly continents
  let n = 0.55 * Math.sin(lon * 3.0 + 0.4) * Math.cos(lat * 2.5)
        + 0.35 * Math.sin(lon * 6.0 - 1.1) * Math.sin(lat * 4.2 + 0.5)
        + 0.22 * Math.cos(lon * 9.0 + lat * 7.0)
        + 0.12 * Math.sin(lon * 15.0 - lat * 11.0);

  // Sculpt land belt along the railway corridor, interrupted by 3 scenic ocean bays
  let belt = 0.32 + 0.12 * Math.sin(lon * 5 + 0.7);
  for (const bay of WATER_BAYS) {
    const d = Math.abs(wrapAngleDiff(lon, bay));
    if (d < 0.25) {
      const dip = 1 - smoothstep(0.08, 0.25, d);
      belt -= 0.92 * dip;
    }
  }

  // Keep each station clearing lush, level and slightly raised above water
  let stationMask = 0;
  let stationPlateau = 0.26;
  for (let i = 0; i < STATIONS.length; i++) {
    const s = STATIONS[i];
    const dLon = Math.abs(wrapAngleDiff(lon, s.lon));
    const dStation = Math.hypot(dLon, lat - trackLat(s.lon));
    if (dStation < 0.26) {
      const w = 1 - smoothstep(0.11, 0.26, dStation);
      stationMask = Math.max(stationMask, w);
    }
  }

  // Create dramatic scenic mountain ridges away from the track
  let mountain = 0;
  if (dLat > 0.13) {
    const distAway = smoothstep(0.13, 0.45, dLat);
    const peakWave = Math.max(0, Math.sin(lon * 5.0 + 1.2) * Math.cos(lat * 3.8) + 0.35);
    mountain = distAway * Math.pow(peakWave, 1.55) * 2.15;
  }

  // Combine equator corridor with ocean & polar continents
  const corridorWeight = 1 - smoothstep(0.09, 0.34, dLat);
  let h = mix(n * 0.95 - 0.18 + mountain, belt, corridorWeight);
  h = mix(h, stationPlateau, stationMask);

  // Carve smooth track bed except on water bridges
  if (dLat < 0.048 && !isBridgeZone(lon)) {
    const trackBlend = 1 - smoothstep(0.02, 0.048, dLat);
    h = mix(h, 0.24, trackBlend * 0.9);
  }

  return h;
}

function trackPoint(lon) {
  const lat = trackLat(lon);
  const u = sphereVec(lon, lat, 1);
  const rawH = terrainHeightAt(u.x, u.y, u.z);
  const r = R + Math.max(0.32, rawH + 0.06);
  return u.multiplyScalar(r);
}

function trackFrame(lon) {
  const eps = 0.0025;
  const p = trackPoint(lon);
  const pNext = trackPoint(lon + eps);
  const pPrev = trackPoint(lon - eps);
  const up = p.clone().normalize();
  const forward = pNext.sub(pPrev).normalize();
  const right = new THREE.Vector3().crossVectors(forward, up).normalize();
  const trueUp = new THREE.Vector3().crossVectors(right, forward).normalize();
  return { pos: p, up: trueUp, forward, right, left: right.clone().negate() };
}

function makeTangentFrame(origin, upDir, forwardHint) {
  const up = upDir.clone().normalize();
  let fwd = forwardHint ? forwardHint.clone() : new THREE.Vector3(0, 0, 1);
  fwd.addScaledVector(up, -fwd.dot(up));
  if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0).addScaledVector(up, -up.x);
  fwd.normalize();
  // Right-handed basis: +X = right (toward track), +Y = up, +Z = -fwd (facing approaching train/camera)
  const right = new THREE.Vector3().crossVectors(fwd, up).normalize();
  const zAxis = fwd.clone().negate();
  const m = new THREE.Matrix4().makeBasis(right, up, zAxis);
  const g = new THREE.Group();
  g.position.copy(origin);
  g.quaternion.setFromRotationMatrix(m);
  return g;
}

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.06,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

function makeSignTexture(title, sub = '', bg = '#fff2cf', fg = '#28153d', accent = '#d14c34') {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#6c422c';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = sub ? 'bold 46px system-ui, sans-serif' : 'bold 58px system-ui, sans-serif';
  ctx.fillText(title, 256, sub ? 96 : 128);
  if (sub) {
    ctx.fillStyle = accent;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(sub, 256, 168);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(parent, w, h, d, x, y, z, color, matOpts) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flatMat(color, matOpts));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addCyl(parent, rTop, rBot, h, seg, x, y, z, color, matOpts) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), flatMat(color, matOpts));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addCone(parent, r, h, seg, x, y, z, color, matOpts) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), flatMat(color, matOpts));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function buildPineTree(scale = 1, autumn = false) {
  const g = new THREE.Group();
  addCyl(g, 0.07 * scale, 0.1 * scale, 0.45 * scale, 5, 0, 0.22 * scale, 0, 0x5c362c);
  const foliage = autumn
    ? pick([0xd95f3b, 0xe88d38, 0xb83c52])
    : pick([0x1c7c54, 0x248f5c, 0x16684f, 0x359c52]);
  for (let i = 0; i < 3; i++) {
    addCone(g, (0.44 - i * 0.09) * scale, 0.62 * scale, 6, 0, (0.58 + i * 0.34) * scale, 0, foliage);
  }
  return g;
}

function buildLeafyTree(scale = 1) {
  const g = new THREE.Group();
  addCyl(g, 0.06 * scale, 0.09 * scale, 0.55 * scale, 5, 0, 0.27 * scale, 0, 0x693f2e);
  const crownColor = pick([0x54c74c, 0x6fdb54, 0x3eb352, 0x87de49]);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 * scale, 0), flatMat(crownColor));
  crown.position.set(0, 0.72 * scale, 0);
  crown.scale.set(1.1, 0.95, 1.05);
  crown.rotation.set(rand(), rand(), rand());
  g.add(crown);
  return g;
}

function buildStreetLamp(h = 0.78) {
  const g = new THREE.Group();
  addCyl(g, 0.026, 0.04, h, 5, 0, h / 2, 0, 0x2c2b40);
  addBox(g, 0.13, 0.17, 0.13, 0, h + 0.06, 0, 0xffd35e, {
    emissive: 0xffb833,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  addCone(g, 0.13, 0.1, 4, 0, h + 0.18, 0, 0x2c2b40).rotation.y = PI / 4;
  return g;
}

function buildSheep() {
  const g = new THREE.Group();
  addBox(g, 0.26, 0.18, 0.36, 0, 0.17, 0, 0xf8f3e6);
  addBox(g, 0.15, 0.14, 0.16, 0, 0.22, 0.22, 0x2d2438);
  for (const x of [-0.08, 0.08]) {
    for (const z of [-0.11, 0.11]) {
      addBox(g, 0.045, 0.12, 0.045, x, 0.06, z, 0x2d2438);
    }
  }
  return g;
}

function buildSailboat() {
  const g = new THREE.Group();
  addBox(g, 0.28, 0.12, 0.68, 0, 0.02, 0, 0xb85232);
  addCone(g, 0.14, 0.24, 4, 0, 0.04, 0.42, 0xd4673f).rotation.set(PI / 2, PI / 4, 0);
  addCyl(g, 0.015, 0.02, 0.85, 5, 0, 0.45, 0, 0x5c362c);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0.14, 0.02,
    0, 0.82, 0.02,
    0.04, 0.18, -0.34,
  ], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, flatMat(0xfff0c8, { side: THREE.DoubleSide, emissive: 0xffd580, emissiveIntensity: 0.25 }));
  g.add(sail);
  return g;
}

// ═══════════ 9 STATION LANDMARKS ═══════════
function buildLandmark(id, refs) {
  const g = new THREE.Group();
  // Concrete platform pad right next to the track (in +X toward track side)
  addBox(g, 0.92, 0.14, 2.35, 1.32, 0.04, 0, 0x8f8a99);
  addBox(g, 0.86, 0.04, 2.25, 1.32, 0.12, 0, 0xb6b0be);

  // Subtle dark green ground foundation extending down into planet curve
  addCyl(g, 1.9, 2.15, 0.75, 10, -0.35, -0.38, 0, 0x59be44);

  if (id === 'home') {
    // Home Station wooden shelter + roof + departure sign + flagpole
    addBox(g, 1.05, 0.12, 1.5, -0.15, 0.06, 0, 0x7e7688);
    for (const z of [-0.6, 0.6]) {
      addBox(g, 0.09, 0.85, 0.09, 0.28, 0.5, z, 0x5e342d);
      addBox(g, 0.09, 0.85, 0.09, -0.55, 0.5, z, 0x5e342d);
    }
    addBox(g, 0.08, 0.85, 1.28, -0.55, 0.5, 0, 0xd99b52);
    // Orange pitched roof
    const roofL = addBox(g, 0.75, 0.09, 1.72, -0.45, 1.08, 0, 0xd65436);
    roofL.rotation.z = 0.45;
    const roofR = addBox(g, 0.75, 0.09, 1.72, 0.18, 1.08, 0, 0xe56842);
    roofR.rotation.z = -0.45;
    // Wooden bench & hanging glowing station lamp
    addBox(g, 0.28, 0.07, 0.9, -0.25, 0.28, 0, 0x9e5c39);
    addBox(g, 0.18, 0.22, 0.18, 0.22, 0.78, 0.45, 0xffd564, { emissive: 0xffb336, emissiveIntensity: 1.8 });
    // Rooftop sign board with crisp text
    const homeSignTex = makeSignTexture('Home Station', 'DATTATRAY');
    const homeSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.96),
      new THREE.MeshStandardMaterial({ map: homeSignTex, roughness: 0.55, emissive: 0xffe4a0, emissiveIntensity: 0.25 })
    );
    homeSign.position.set(0.28, 1.32, 0);
    g.add(homeSign);
    // Flagpole
    addCyl(g, 0.025, 0.03, 1.55, 6, -0.1, 0.78, -0.95, 0xded9d2);
    addBox(g, 0.03, 0.26, 0.38, -0.1, 1.38, -1.14, 0xfff3d4, { emissive: 0xffe4a0, emissiveIntensity: 0.35 });
    const hp = buildPineTree(0.92);
    hp.position.set(-1.68, 0, -1.08);
    g.add(hp);
  }

  else if (id === 'about') {
    // Cozy Cottage with glowing windows, chimney & porch lantern
    addBox(g, 1.28, 0.85, 1.15, -0.25, 0.42, 0, 0xfff0cb);
    addBox(g, 0.09, 0.88, 0.09, 0.36, 0.44, 0.54, 0x623630);
    addBox(g, 0.09, 0.88, 0.09, 0.36, 0.44, -0.54, 0x623630);
    // Pitched red terracotta roof
    const r1 = addBox(g, 0.92, 0.1, 1.36, -0.62, 1.05, 0, 0xc74832);
    r1.rotation.z = 0.58;
    const r2 = addBox(g, 0.92, 0.1, 1.36, 0.12, 1.05, 0, 0xde5c3e);
    r2.rotation.z = -0.58;
    // Chimney
    addBox(g, 0.22, 0.55, 0.22, -0.45, 1.25, -0.3, 0x7e423a);
    // Glowing warm windows & door
    addBox(g, 0.06, 0.48, 0.28, 0.41, 0.25, 0, 0x733a2c);
    addBox(g, 0.06, 0.28, 0.28, 0.41, 0.52, -0.34, 0xffd75a, { emissive: 0xffc438, emissiveIntensity: 1.7 });
    addBox(g, 0.32, 0.28, 0.06, -0.25, 0.48, 0.59, 0xffd75a, { emissive: 0xffc438, emissiveIntensity: 1.7 });
    // Porch lantern
    addBox(g, 0.14, 0.18, 0.14, 0.48, 0.56, 0.24, 0xffdf73, { emissive: 0xffaa30, emissiveIntensity: 2.0 });
    const t1 = buildPineTree(1.05);
    t1.position.set(-1.3, 0, -0.65);
    g.add(t1);
    const t2 = buildLeafyTree(0.9);
    t2.position.set(-1.15, 0, 0.88);
    g.add(t2);
  }

  else if (id === 'education') {
    // Brick-red VIIT College Clock Tower + Green Cricket Stadium Oval!
    addBox(g, 1.25, 0.82, 1.45, -0.15, 0.41, -0.35, 0xb84635);
    addBox(g, 0.82, 1.22, 0.72, -0.15, 0.61, -0.35, 0xc7543f);
    addBox(g, 0.88, 0.09, 0.78, -0.15, 1.24, -0.35, 0x3b486e);
    addBox(g, 1.32, 0.09, 1.52, -0.15, 0.85, -0.35, 0x45537a);
    // Glowing college windows
    for (const zOff of [-0.72, -0.35, 0.02]) {
      addBox(g, 0.06, 0.24, 0.18, 0.49, 0.56, zOff, 0xffe066, { emissive: 0xffc83d, emissiveIntensity: 1.6 });
      addBox(g, 0.06, 0.24, 0.18, 0.49, 0.24, zOff, 0xffe066, { emissive: 0xffc83d, emissiveIntensity: 1.6 });
    }
    // Clock face + hands on central tower facing track
    const clockFace = addCyl(g, 0.22, 0.22, 0.06, 16, 0.27, 1.0, -0.35, 0xfff6db, { emissive: 0xffe89e, emissiveIntensity: 1.1 });
    clockFace.rotation.z = PI / 2;
    addBox(g, 0.02, 0.12, 0.025, 0.305, 1.05, -0.35, 0x262942);
    addBox(g, 0.02, 0.025, 0.1, 0.305, 1.0, -0.3, 0x262942);
    // Cricket Stadium Oval right next to college!
    const oval = addCyl(g, 1.05, 1.05, 0.05, 24, -0.55, 0.03, 1.15, 0x46c949);
    oval.scale.set(1.2, 1, 0.92);
    // White boundary ring
    const ringGeo = new THREE.RingGeometry(0.84, 0.9, 28);
    const ringMesh = new THREE.Mesh(ringGeo, flatMat(0xffffff, { side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.35 }));
    ringMesh.rotation.x = -PI / 2;
    ringMesh.position.set(-0.55, 0.065, 1.15);
    ringMesh.scale.set(1.2, 0.92, 1);
    g.add(ringMesh);
    // Center cricket pitch + pavilion shed + scoreboard
    addBox(g, 0.16, 0.02, 0.65, -0.55, 0.065, 1.15, 0xe8d094);
    addBox(g, 0.38, 0.24, 0.3, -1.65, 0.12, 1.4, 0xf2e3c2);
    addBox(g, 0.44, 0.08, 0.36, -1.65, 0.26, 1.4, 0xd65436);
    addBox(g, 0.06, 0.32, 0.45, -1.45, 0.26, 0.72, 0x222035);
    const t = buildPineTree(1.0);
    t.position.set(-1.35, 0, -1.1);
    g.add(t);
  }

  else if (id === 'experience') {
    // Tech Campus: tall illuminated glass office skyscraper + data silo + teal workshop + tower
    // Tall office tower
    addBox(g, 0.85, 1.75, 0.85, -0.55, 0.88, -0.65, 0x3b6796);
    addBox(g, 0.92, 0.09, 0.92, -0.55, 1.78, -0.65, 0xf2c94c);
    for (let floor = 0; floor < 5; floor++) {
      addBox(g, 0.88, 0.13, 0.62, -0.55, 0.32 + floor * 0.29, -0.65, 0xffe26b, { emissive: 0xffc83b, emissiveIntensity: 1.4 });
    }
    // Geodesic data silo
    addCyl(g, 0.44, 0.44, 0.72, 10, -0.1, 0.36, 0.25, 0xd4d0de);
    addCone(g, 0.48, 0.32, 10, -0.1, 0.88, 0.25, 0xf2b844);
    // Teal control center + lattice comms mast
    addBox(g, 0.76, 0.56, 0.76, -0.85, 0.28, 0.82, 0x299a9e);
    addBox(g, 0.82, 0.08, 0.82, -0.85, 0.58, 0.82, 0x26324d);
    addBox(g, 0.22, 0.22, 0.05, -0.85, 0.3, 1.22, 0xffe066, { emissive: 0xffc83d, emissiveIntensity: 1.6 });
    addCyl(g, 0.025, 0.07, 1.45, 4, -1.45, 0.72, 0.5, 0x373c56);
    addBox(g, 0.09, 0.09, 0.09, -1.45, 1.48, 0.5, 0xff5a4e, { emissive: 0xff4538, emissiveIntensity: 2.0 });
  }

  else if (id === 'projects') {
    // Maker Village & Tech Workshops + Radar Derrick + Grazing Sheep
    // Main workshop hut
    addBox(g, 0.92, 0.68, 0.85, -0.25, 0.34, -0.1, 0xf5e5c0);
    const pr = addBox(g, 1.05, 0.1, 0.96, -0.25, 0.74, -0.1, 0x4b5d82);
    pr.rotation.z = 0.2;
    addBox(g, 0.06, 0.28, 0.5, 0.22, 0.38, -0.1, 0xffe066, { emissive: 0xffbe33, emissiveIntensity: 1.6 });
    // Colorful secondary mini-booths
    addBox(g, 0.52, 0.45, 0.52, -1.1, 0.22, 0.48, 0x31a8a3);
    addCone(g, 0.38, 0.28, 4, -1.1, 0.58, 0.48, 0xe8643a).rotation.y = PI / 4;
    addBox(g, 0.48, 0.42, 0.48, -1.05, 0.21, -0.68, 0x7b61ff);
    addCone(g, 0.36, 0.26, 4, -1.05, 0.54, -0.68, 0xffc244).rotation.y = PI / 4;
    // Tall teal tower
    addCyl(g, 0.24, 0.3, 1.15, 8, -0.35, 0.58, 0.9, 0x2a889e);
    addCone(g, 0.3, 0.28, 8, -0.35, 1.28, 0.9, 0xe5a83b);
    // Cute sheep grazing beside the path!
    const s1 = buildSheep();
    s1.position.set(0.35, 0.02, 0.85);
    s1.rotation.y = 0.6;
    g.add(s1);
    const s2 = buildSheep();
    s2.position.set(0.15, 0.02, 1.22);
    s2.rotation.y = -0.5;
    g.add(s2);
  }

  else if (id === 'skills') {
    // Observatory Dome + 4 Interactive Glowing Crystals!
    addCyl(g, 0.62, 0.68, 0.16, 12, -0.35, 0.08, -0.45, 0x454260);
    addCyl(g, 0.52, 0.52, 0.52, 12, -0.35, 0.42, -0.45, 0xfff0cb);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.54, 12, 8, 0, TAU, 0, PI / 2),
      flatMat(0x2fa89c, { roughness: 0.45, metalness: 0.2 })
    );
    dome.position.set(-0.35, 0.68, -0.45);
    g.add(dome);
    // Brass telescope
    const scope = addCyl(g, 0.11, 0.13, 0.95, 8, 0.05, 1.05, -0.15, 0x283a62);
    scope.rotation.set(0.4, 0, -0.75);
    // Snow/crystal garden plinth + 4 Interactive Glowing Crystals
    addCyl(g, 0.88, 0.96, 0.09, 10, -0.45, 0.04, 0.72, 0xd8e5ff);
    const crystalCoords = [
      [-1.02, 0.66, 0.44],
      [-0.62, 0.88, 0.92],
      [-0.22, 0.72, 0.44],
      [0.12,  0.56, 0.86],
    ];
    refs.crystals = [];
    for (let i = 0; i < 4; i++) {
      const [cx, ch, cz] = crystalCoords[i];
      const cColor = CRYSTAL_COLORS[i];
      const mat = flatMat(cColor, {
        emissive: cColor,
        emissiveIntensity: i === 0 ? 1.55 : 0.45,
        roughness: 0.22,
      });
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat);
      crys.scale.set(0.85, ch * 2.1, 0.85);
      crys.position.set(cx, ch * 0.45 + 0.08, cz);
      crys.rotation.set(0.12 * (i - 1.5), i * 0.7, 0.15 * (1.5 - i));
      crys.userData = { crystalIndex: i };
      g.add(crys);
      refs.crystals.push({ mesh: crys, baseScale: new THREE.Vector3(0.85, ch * 2.1, 0.85), color: cColor });
    }
    // Glowing point light over the crystal garden
    const cLight = new THREE.PointLight(CRYSTAL_COLORS[0], 2.5, 5.5);
    cLight.position.set(-0.45, 1.1, 0.72);
    g.add(cLight);
    refs.crystalLight = cLight;
  }

  else if (id === 'achievements') {
    // Classical White Victory Temple + Towering Snow-Capped Summit Flag
    addBox(g, 1.15, 0.16, 1.05, -0.15, 0.08, 0.25, 0xc9c3d4);
    addBox(g, 0.92, 0.62, 0.82, -0.15, 0.45, 0.25, 0xfff5dc);
    for (const z of [-0.08, 0.14, 0.36, 0.58]) {
      addCyl(g, 0.045, 0.055, 0.62, 7, 0.33, 0.45, z, 0xffffff);
    }
    // Orange temple roof & golden trophy urn
    const tr1 = addBox(g, 0.72, 0.09, 1.02, -0.42, 0.9, 0.25, 0xd85535);
    tr1.rotation.z = 0.42;
    const tr2 = addBox(g, 0.72, 0.09, 1.02, 0.12, 0.9, 0.25, 0xe86c42);
    tr2.rotation.z = -0.42;
    addBox(g, 0.16, 0.28, 0.16, 0.32, 0.36, 0.25, 0xffd75e, { emissive: 0xffb336, emissiveIntensity: 1.5 });
    addCyl(g, 0.1, 0.04, 0.2, 6, -0.15, 1.14, 0.25, 0xf7be42, { emissive: 0xffaa2b, emissiveIntensity: 0.9 });
    // Towering Snow-Capped Summit Mountain behind it
    addCone(g, 0.95, 1.65, 7, -1.05, 0.78, -0.62, 0x6b588c);
    addCone(g, 0.42, 0.72, 7, -1.05, 1.32, -0.62, 0xf3f6ff, { emissive: 0xd9e4ff, emissiveIntensity: 0.2 });
    // Summit victory flag
    addCyl(g, 0.02, 0.025, 0.65, 5, -1.05, 1.85, -0.62, 0xf2b844);
    addBox(g, 0.03, 0.22, 0.34, -1.05, 2.04, -0.44, 0xff5432, { emissive: 0xff5432, emissiveIntensity: 0.6 });
  }

  else if (id === 'gallery') {
    // Modern Art Gallery Pavilion with 3 framed paintings mounted outside!
    addBox(g, 1.15, 0.78, 1.45, -0.2, 0.39, 0, 0xf9eed0);
    addBox(g, 1.24, 0.14, 1.54, -0.2, 0.85, 0, 0xe8d9b5);
    // Sawtooth skylights
    for (const z of [-0.42, 0, 0.42]) {
      const sk = addBox(g, 0.75, 0.2, 0.28, -0.2, 0.98, z, 0xb8e6ff, { emissive: 0x7ec8ff, emissiveIntensity: 0.65 });
      sk.rotation.x = 0.32;
    }
    // 3 Framed miniature artworks on the front facade facing the track
    const artColors = [0x38bdf8, 0xa855f7, 0x22c55e];
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * 0.42;
      addBox(g, 0.05, 0.4, 0.32, 0.4, 0.45, z, 0x5c362c);
      addBox(g, 0.06, 0.32, 0.24, 0.41, 0.45, z, artColors[i], { emissive: artColors[i], emissiveIntensity: 0.5 });
    }
    const gl1 = buildStreetLamp(0.68);
    gl1.position.set(0.55, 0, -0.82);
    g.add(gl1);
    const gl2 = buildStreetLamp(0.68);
    gl2.position.set(0.55, 0, 0.82);
    g.add(gl2);
  }

  else if (id === 'contact') {
    // Post Office + Red Mail Biplane + "Leave a lantern" Sign + Lantern Hill!
    addBox(g, 1.1, 0.76, 1.1, -0.25, 0.38, -0.25, 0xfff0cc);
    const pr1 = addBox(g, 0.82, 0.09, 1.24, -0.58, 0.95, -0.25, 0xd14c34);
    pr1.rotation.z = 0.55;
    const pr2 = addBox(g, 0.82, 0.09, 1.24, 0.08, 0.95, -0.25, 0xe25f3f);
    pr2.rotation.z = -0.55;
    // Glowing doorway & envelope emblem
    addBox(g, 0.07, 0.42, 0.28, 0.32, 0.22, -0.25, 0x54fadd, { emissive: 0x3ef0d8, emissiveIntensity: 1.1 });
    addBox(g, 0.06, 0.2, 0.32, 0.32, 0.68, -0.25, 0xffe49e, { emissive: 0xffc644, emissiveIntensity: 0.8 });
    // Red Pillar Postbox
    addCyl(g, 0.08, 0.08, 0.36, 8, 0.56, 0.18, 0.15, 0xd93829);

    // Red Mail Biplane on wooden dock! (animated when sending postcard!)
    const plane = new THREE.Group();
    addBox(plane, 0.44, 0.14, 0.16, 0, 0.12, 0, 0xd93829);
    addBox(plane, 0.16, 0.04, 0.62, 0.06, 0.18, 0, 0xfff0cc);
    addBox(plane, 0.14, 0.04, 0.58, 0.06, 0.34, 0, 0xd93829);
    addCyl(plane, 0.03, 0.03, 0.22, 6, 0.24, 0.12, 0, 0xf4b942).rotation.z = PI / 2;
    plane.position.set(0.32, 0.16, 0.55);
    plane.rotation.y = 0.4;
    g.add(plane);
    refs.mailPlane = plane;
    refs.mailPlaneHome = new THREE.Vector3(0.32, 0.16, 0.55);

    // Wooden "Leave a lantern" Signboard (clickable in 3D!)
    const signGroup = new THREE.Group();
    addCyl(signGroup, 0.03, 0.03, 0.55, 5, 0, 0.27, -0.3, 0x5c362c);
    addCyl(signGroup, 0.03, 0.03, 0.55, 5, 0, 0.27, 0.3, 0x5c362c);
    const lanternSignTex = makeSignTexture('Leave a lantern', 'Click here to write one');
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.42, 0.84),
      new THREE.MeshStandardMaterial({ map: lanternSignTex, roughness: 0.5, emissive: 0xffc864, emissiveIntensity: 0.28 })
    );
    board.position.set(0, 0.5, 0);
    board.userData = { isLanternSign: true };
    signGroup.add(board);
    signGroup.position.set(-0.22, 0, 1.05);
    signGroup.rotation.y = -0.82;
    g.add(signGroup);
    refs.lanternSign = board;

    // Lantern Hill behind Post Office + Glowing Floating Sky Lanterns!
    addCone(g, 1.1, 0.88, 8, -1.25, 0.34, 0.92, 0x54ba44);
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-1.25, 0.72, 0.92);
    g.add(lanternGroup);
    refs.lanternGroup = lanternGroup;
    refs.lanternMeshes = [];
  }

  return g;
}

function buildTrain() {
  const carMeta = [];

  // Car 1: Locomotive
  const loco = new THREE.Group();
  // Dark undercarriage
  addBox(loco, 0.56, 0.16, 1.32, 0, 0.18, 0, 0x1e2138);
  // Red buffer & golden cowcatcher
  addBox(loco, 0.58, 0.12, 0.14, 0, 0.2, 0.68, 0xd13c2a);
  addCone(loco, 0.28, 0.24, 4, 0, 0.14, 0.76, 0xf2b844).rotation.set(PI / 2, PI / 4, 0);
  // Bright orange-red cylindrical boiler
  const boiler = addCyl(loco, 0.24, 0.24, 0.76, 10, 0, 0.44, 0.24, 0xe0522b);
  boiler.rotation.x = PI / 2;
  // Brass ring & steam dome
  addCyl(loco, 0.255, 0.255, 0.06, 10, 0, 0.44, 0.24, 0x262942).rotation.x = PI / 2;
  addCyl(loco, 0.11, 0.13, 0.22, 8, 0, 0.68, 0.18, 0xf4b942);
  // Tall black smokestack
  const stack = addCyl(loco, 0.11, 0.075, 0.36, 8, 0, 0.76, 0.48, 0x202236);
  // Glowing golden headlight
  addCyl(loco, 0.1, 0.1, 0.08, 8, 0, 0.46, 0.64, 0xffe473, { emissive: 0xffcf4d, emissiveIntensity: 2.2 }).rotation.x = PI / 2;
  // Cab at rear of locomotive
  addBox(loco, 0.58, 0.56, 0.48, 0, 0.52, -0.34, 0xd94b27);
  addBox(loco, 0.64, 0.08, 0.56, 0, 0.84, -0.34, 0x222640);
  addBox(loco, 0.6, 0.22, 0.24, 0, 0.58, -0.34, 0xffe066, { emissive: 0xffc83d, emissiveIntensity: 1.5 });
  // Wheels (pre-rotated so rotation.x spins along train axle)
  const wheelGeoL = new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10);
  wheelGeoL.rotateZ(PI / 2);
  const wheelMat = flatMat(0xf2b844);
  const locoWheels = [];
  for (const z of [-0.36, 0.04, 0.42]) {
    for (const x of [-0.29, 0.29]) {
      const w = new THREE.Mesh(wheelGeoL, wheelMat);
      w.position.set(x, 0.12, z);
      loco.add(w);
      locoWheels.push(w);
    }
  }
  carMeta.push({ group: loco, wheels: locoWheels, stackOffset: new THREE.Vector3(0, 0.96, 0.48) });

  // Car 2: Coal / Cargo Tender
  const tender = new THREE.Group();
  addBox(tender, 0.52, 0.12, 0.88, 0, 0.16, 0, 0x20233a);
  addBox(tender, 0.52, 0.32, 0.82, 0, 0.34, 0, 0xc77d3e);
  addBox(tender, 0.38, 0.18, 0.42, 0, 0.52, 0.06, 0xe8a848);
  addBox(tender, 0.28, 0.16, 0.26, -0.05, 0.54, -0.2, 0x7e4d30);
  const wheelGeoS = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10);
  wheelGeoS.rotateZ(PI / 2);
  const tenderWheels = [];
  for (const z of [-0.26, 0.26]) {
    for (const x of [-0.28, 0.28]) {
      const w = new THREE.Mesh(wheelGeoS, wheelMat);
      w.position.set(x, 0.1, z);
      tender.add(w);
      tenderWheels.push(w);
    }
  }
  carMeta.push({ group: tender, wheels: tenderWheels });

  // Car 3: Teal & Yellow Illuminated Passenger Carriage
  const coach = new THREE.Group();
  addBox(coach, 0.56, 0.12, 1.08, 0, 0.16, 0, 0x22253c);
  addBox(coach, 0.54, 0.42, 1.02, 0, 0.42, 0, 0x26b2a6);
  // Warm glowing side windows
  for (const z of [-0.3, 0, 0.3]) {
    addBox(coach, 0.56, 0.18, 0.2, 0, 0.45, z, 0xffe670, { emissive: 0xffd24c, emissiveIntensity: 1.8 });
  }
  // Curved dark roof + vents
  addBox(coach, 0.6, 0.1, 1.1, 0, 0.67, 0, 0x282d46);
  addBox(coach, 0.36, 0.06, 0.9, 0, 0.74, 0, 0x3b4060);
  const coachWheels = [];
  for (const z of [-0.32, 0.32]) {
    for (const x of [-0.29, 0.29]) {
      const w = new THREE.Mesh(wheelGeoS, wheelMat);
      w.position.set(x, 0.1, z);
      coach.add(w);
      coachWheels.push(w);
    }
  }
  carMeta.push({ group: coach, wheels: coachWheels });

  return carMeta;
}

// ═══════════ MAIN 3D SCENE INITIALIZER ═══════════
function initPlanetWorld() {
  const canvas = document.getElementById('globe');
  const stage = document.getElementById('stage');
  const labelsEl = document.getElementById('labels');
  const crystalPinsEl = document.getElementById('crystal-pins');
  const loaderEl = document.getElementById('loader');
  const loaderArc = document.getElementById('loader-arc');
  const loaderPct = document.getElementById('loader-pct');
  const loaderMsg = document.getElementById('loader-msg');

  const setProgress = (pct, msg) => {
    const p = clamp(Math.round(pct), 0, 100);
    if (loaderPct) loaderPct.textContent = p + '%';
    if (loaderArc) loaderArc.style.strokeDashoffset = String(314.16 * (1 - p / 100));
    if (loaderMsg && msg) loaderMsg.textContent = msg;
  };

  setProgress(18, 'Sculpting the planet...');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('WebGL unavailable, falling back to text portfolio:', err);
    loaderEl?.classList.add('done');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 450);

  // ── Sky Dome Gradient Shader ──
  const skyUniforms = {
    uTop:     { value: new THREE.Color(0x0c051c) },
    uMid:     { value: new THREE.Color(0x281249) },
    uHorizon: { value: new THREE.Color(0x883566) },
    uGlow:    { value: new THREE.Color(0xe57a65) },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop, uMid, uHorizon, uGlow;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.15, 0.35, h));
          col = mix(col, uTop, smoothstep(0.25, 0.85, h));
          float band = exp(-pow((h + 0.05) * 4.5, 2.0));
          col = mix(col, uGlow, band * 0.42);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  // ── Starfield ──
  const starPos = [];
  const starCol = [];
  for (let i = 0; i < 900; i++) {
    const u = rand() * TAU;
    const v = Math.acos(2 * rand() - 1);
    const r = 165;
    starPos.push(r * Math.sin(v) * Math.cos(u), r * Math.cos(v), r * Math.sin(v) * Math.sin(u));
    const c = new THREE.Color(pick([0xfff6d4, 0xffe4bd, 0xd8d4ff, 0xffffff]));
    starCol.push(c.r, c.g, c.b);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.Float32BufferAttribute(starCol, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.72, vertexColors: true, transparent: true, opacity: 0.85 }));
  scene.add(stars);

  // ── Lighting ──
  const hemiLight = new THREE.HemisphereLight(0xffe7cc, 0x351e54, 1.45);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffe5b8, 1.6);
  sunLight.position.set(42, 55, 36);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0x9a6bff, 0.6);
  rimLight.position.set(-45, -20, -35);
  scene.add(rimLight);

  setProgress(38, 'Building oceans and mountains...');

  // ── Displaced Low-Poly Planet Terrain ──
  const terrainRaw = new THREE.IcosahedronGeometry(R, 5);
  const terrainBase = terrainRaw.index ? terrainRaw.toNonIndexed() : terrainRaw;
  const posAttr = terrainBase.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const vx = posAttr.getX(idx), vy = posAttr.getY(idx), vz = posAttr.getZ(idx);
      const invLen = 1 / Math.hypot(vx, vy, vz);
      const nx = vx * invLen, ny = vy * invLen, nz = vz * invLen;
      const h = terrainHeightAt(nx, ny, nz);
      const nr = R + h;
      posAttr.setXYZ(idx, nx * nr, ny * nr, nz * nr);
    }
    vA.fromBufferAttribute(posAttr, i);
    vB.fromBufferAttribute(posAttr, i + 1);
    vC.fromBufferAttribute(posAttr, i + 2);
    const avgR = (vA.length() + vB.length() + vC.length()) / 3 - R;

    if (avgR < -0.05) {
      cTmp.setHex(0xdcb976); // underwater sand bed
    } else if (avgR < 0.14) {
      cTmp.setHex(pick([0xebd089, 0xf2db96])); // golden shore
    } else if (avgR < 1.15) {
      cTmp.setHex(pick([0x59c444, 0x6dd449, 0x4db541, 0x7ce04e])); // lush emerald/lime hills
    } else if (avgR < 1.75) {
      cTmp.setHex(pick([0x776391, 0x8a6d93, 0x64527c])); // mountain rock
    } else {
      cTmp.setHex(pick([0xe9edff, 0xf8f9ff])); // snow cap
    }
    for (let k = 0; k < 3; k++) {
      colArr[(i + k) * 3]     = cTmp.r;
      colArr[(i + k) * 3 + 1] = cTmp.g;
      colArr[(i + k) * 3 + 2] = cTmp.b;
    }
  }
  terrainBase.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  terrainBase.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    terrainBase,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0.03 })
  );
  scene.add(terrainMesh);

  // ── Faceted Ocean Sphere ──
  const oceanRaw = new THREE.IcosahedronGeometry(R - 0.02, 4);
  const oceanGeo = oceanRaw.index ? oceanRaw.toNonIndexed() : oceanRaw;
  const oPos = oceanGeo.attributes.position;
  const oCol = new Float32Array(oPos.count * 3);
  for (let i = 0; i < oPos.count; i += 3) {
    cTmp.setHex(pick([0x197ac2, 0x2299c9, 0x2bb8c2, 0x1b88bf]));
    for (let k = 0; k < 3; k++) {
      oCol[(i + k) * 3] = cTmp.r;
      oCol[(i + k) * 3 + 1] = cTmp.g;
      oCol[(i + k) * 3 + 2] = cTmp.b;
    }
  }
  oceanGeo.setAttribute('color', new THREE.BufferAttribute(oCol, 3));
  oceanGeo.computeVertexNormals();
  const oceanMesh = new THREE.Mesh(
    oceanGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.34, metalness: 0.14 })
  );
  scene.add(oceanMesh);

  setProgress(58, 'Laying the railway tracks...');

  // ── Continuous Circular Railway Track + Sleepers + Bridges ──
  const TRACK_SEGMENTS = 270;
  const railLeftPts = [], railRightPts = [], bedVerts = [], bedIndices = [];
  for (let i = 0; i <= TRACK_SEGMENTS; i++) {
    const lon = (i % TRACK_SEGMENTS) * TAU / TRACK_SEGMENTS;
    const f = trackFrame(lon);
    railLeftPts.push(f.pos.clone().addScaledVector(f.left, 0.25).addScaledVector(f.up, 0.09));
    railRightPts.push(f.pos.clone().addScaledVector(f.right, 0.25).addScaledVector(f.up, 0.09));
    const bl = f.pos.clone().addScaledVector(f.left, 0.56).addScaledVector(f.up, 0.02);
    const br = f.pos.clone().addScaledVector(f.right, 0.56).addScaledVector(f.up, 0.02);
    bedVerts.push(bl.x, bl.y, bl.z, br.x, br.y, br.z);
    if (i < TRACK_SEGMENTS) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      bedIndices.push(a, c, b, b, c, d);
    }
  }
  const bedGeo = new THREE.BufferGeometry();
  bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bedVerts, 3));
  bedGeo.setIndex(bedIndices);
  bedGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(bedGeo, flatMat(0x52485c, { side: THREE.DoubleSide })));

  const leftCurve = new THREE.CatmullRomCurve3(railLeftPts, true);
  const rightCurve = new THREE.CatmullRomCurve3(railRightPts, true);
  const railMat = flatMat(0xd6d2df, { metalness: 0.45, roughness: 0.4 });
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 260, 0.036, 5, true), railMat));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 260, 0.036, 5, true), railMat));

  // Wooden sleepers + bridge piers
  const TIE_COUNT = 220;
  const tieMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 0.05, 0.16), flatMat(0x6b402c), TIE_COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < TIE_COUNT; i++) {
    const lon = i * TAU / TIE_COUNT;
    const f = trackFrame(lon);
    const m = new THREE.Matrix4().makeBasis(f.left, f.up, f.forward);
    dummy.position.copy(f.pos).addScaledVector(f.up, 0.055);
    dummy.quaternion.setFromRotationMatrix(m);
    dummy.updateMatrix();
    tieMesh.setMatrixAt(i, dummy.matrix);

    // Bridge piers where crossing ocean bays
    if (i % 3 === 0 && isBridgeZone(lon)) {
      const pier = addBox(scene, 0.72, 0.95, 0.18, 0, 0, 0, 0x573324);
      pier.position.copy(f.pos).addScaledVector(f.up, -0.45);
      pier.quaternion.setFromRotationMatrix(m);
    }
  }
  scene.add(tieMesh);

  // Trackside glowing streetlamps
  for (let i = 0; i < 18; i++) {
    const lon = (i + 0.35) * TAU / 18;
    const f = trackFrame(lon);
    if (isBridgeZone(lon)) continue;
    const side = i % 2 === 0 ? f.right : f.left;
    const pos = f.pos.clone().addScaledVector(side, 0.85).addScaledVector(f.up, -0.02);
    const lamp = buildStreetLamp(0.75);
    const holder = makeTangentFrame(pos, f.up, f.forward);
    holder.add(lamp);
    scene.add(holder);
  }

  setProgress(74, 'Constructing landmarks and stations...');

  // ── 9 Station Landmarks & Clickable Raycast Targets ──
  const stationRefs = {};
  const interactiveMeshes = [];
  const labelNodes = [];

  for (let i = 0; i < STATIONS.length; i++) {
    const st = STATIONS[i];
    const f = trackFrame(st.lon);
    const anchor = f.pos.clone().addScaledVector(f.left, 1.72).addScaledVector(f.up, -0.04);
    const holder = makeTangentFrame(anchor, f.up, f.forward);
    const refs = {};
    const landmark = buildLandmark(st.id, refs);
    holder.add(landmark);
    scene.add(holder);

    // Compute world label anchor right above the landmark
    const labelAnchor = anchor.clone().addScaledVector(f.up, 2.05).addScaledVector(f.left, 0.25);
    st.worldPos = anchor.clone();
    st.labelPos = labelAnchor;
    st.refs = refs;
    stationRefs[st.id] = st;

    // Register clickable meshes
    landmark.traverse(obj => {
      if (obj.isMesh) {
        if (!obj.userData.isLanternSign && obj.userData.crystalIndex === undefined) {
          obj.userData.stationId = st.id;
        }
        interactiveMeshes.push(obj);
      }
    });

    // Floating HTML label pill
    const a = document.createElement('a');
    a.className = 'pin-tag';
    a.href = '#' + st.id;
    a.dataset.section = st.id;
    a.innerHTML = `<span class="pin-zzz">z</span><span class="pin-pill">${st.label}</span>`;
    labelsEl.appendChild(a);
    labelNodes.push({ st, el: a });
  }

  // Build 4 floating crystal pins for Skills mode
  const crystalPinButtons = [];
  for (let i = 0; i < 4; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Select crystal ${i + 1}`);
    btn.onclick = () => window.selectSkillCrystal?.(i);
    crystalPinsEl.appendChild(btn);
    crystalPinButtons.push(btn);
  }
  crystalPinsEl.hidden = true;

  // Populate initial glowing lanterns on Lantern Hill (Contact station)
  const contactRefs = stationRefs.contact.refs;
  function addWorldLantern(count = 1) {
    if (!contactRefs.lanternGroup) return;
    for (let k = 0; k < count; k++) {
      if (contactRefs.lanternMeshes.length >= 26) break;
      const mat = flatMat(0xffd75e, { emissive: 0xffa62b, emissiveIntensity: 2.0, roughness: 0.2 });
      const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.13, 6), mat);
      const a = rand() * TAU;
      const dist = 0.25 + rand() * 0.72;
      const baseY = 0.22 + rand() * 0.95;
      lMesh.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
      lMesh.userData = { baseY, phase: rand() * TAU, speed: 0.9 + rand() * 0.8 };
      contactRefs.lanternGroup.add(lMesh);
      contactRefs.lanternMeshes.push(lMesh);
    }
  }
  addWorldLantern(20);

  setProgress(86, 'Firing up the locomotive...');

  // ── Scatter Low-Poly Trees, Sailboats & Orbiting Clouds ──
  for (let i = 0; i < 150; i++) {
    const lon = rand() * TAU;
    const lat = Math.asin(2 * rand() - 1);
    const u = sphereVec(lon, lat, 1);
    const h = terrainHeightAt(u.x, u.y, u.z);
    if (h < 0.22 || h > 1.25) continue;
    // Stay clear of track corridor and station clearings
    if (Math.abs(lat - trackLat(lon)) < 0.13) continue;
    let tooClose = false;
    for (const s of STATIONS) {
      if (u.distanceTo(sphereVec(s.lon, trackLat(s.lon), 1)) < 0.21) { tooClose = true; break; }
    }
    if (tooClose) continue;
    const tree = rand() < 0.62 ? buildPineTree(0.75 + rand() * 0.6, Math.abs(lat) > 0.6 && rand() < 0.35) : buildLeafyTree(0.7 + rand() * 0.5);
    const holder = makeTangentFrame(u.clone().multiplyScalar(R + h - 0.02), u);
    holder.add(tree);
    scene.add(holder);
  }

  // Sailboats on oceans
  const sailboats = [];
  for (let i = 0; i < 14; i++) {
    const lon = rand() * TAU;
    const lat = (rand() < 0.5 ? 1 : -1) * (0.35 + rand() * 0.75);
    const u = sphereVec(lon, lat, 1);
    if (terrainHeightAt(u.x, u.y, u.z) > -0.05) continue;
    const boat = buildSailboat();
    const holder = makeTangentFrame(u.clone().multiplyScalar(R + 0.01), u);
    holder.add(boat);
    scene.add(holder);
    sailboats.push({ holder, lon, lat, speed: (0.012 + rand() * 0.018) * (rand() < 0.5 ? 1 : -1) });
  }

  // Floating low-poly clouds
  const clouds = [];
  const cloudMat = flatMat(0xf5effc, { roughness: 0.92, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + rand() * 0.45, 0), cloudMat);
      m.position.set((p - puffs / 2) * 0.45, (rand() - 0.5) * 0.18, (rand() - 0.5) * 0.35);
      m.rotation.set(rand(), rand(), rand());
      cg.add(m);
    }
    const lon = rand() * TAU;
    const lat = (rand() - 0.5) * 1.4;
    const alt = R + 4.4 + rand() * 2.1;
    clouds.push({ group: cg, lon, lat, alt, speed: 0.01 + rand() * 0.014 });
    scene.add(cg);
  }

  // ── 3-Car Steam Train & Low-Poly Smoke Pool ──
  const trainCars = buildTrain();
  for (const c of trainCars) scene.add(c.group);

  const smokePool = [];
  const smokeGeo = new THREE.IcosahedronGeometry(0.14, 0);
  for (let i = 0; i < 28; i++) {
    const sMat = flatMat(0xfaf4eb, { transparent: true, opacity: 0, roughness: 0.95 });
    const mesh = new THREE.Mesh(smokeGeo, sMat);
    mesh.visible = false;
    scene.add(mesh);
    smokePool.push({ mesh, mat: sMat, life: 0, maxLife: 1.5, vel: new THREE.Vector3(), active: false });
  }
  let smokeIdx = 0, smokeTimer = 0;
  function emitSmoke(origin, upDir, backDir, speedBoost) {
    const p = smokePool[smokeIdx];
    smokeIdx = (smokeIdx + 1) % smokePool.length;
    p.active = true;
    p.life = 0;
    p.maxLife = 1.35 + rand() * 0.6;
    p.mesh.visible = true;
    p.mesh.position.copy(origin);
    p.mesh.scale.setScalar(0.55);
    p.mesh.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    p.vel.copy(upDir).multiplyScalar(1.15 + speedBoost * 0.55)
      .addScaledVector(backDir, 0.55 + speedBoost * 1.1)
      .add(new THREE.Vector3((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.25));
  }

  // ── Train State & Camera Controller ──
  let trainLon = STATIONS[0].lon;
  let targetLon = STATIONS[0].lon;
  let trainSpeed = 0;
  let isMoving = false;
  let pendingArrivalId = null;
  let overviewMode = false;
  let drawerOpen = true;
  let drawerOffsetSmoothed = 1;
  let suspended = false;
  let activeStationId = 'home';

  // Camera state
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let camInit = false;
  let orbitLon = 0.2, orbitLat = 0.35, orbitDist = 66;
  let mailFlightT = -1;

  function placeTrain(lon) {
    const offsets = [0, -0.05, -0.095];
    for (let i = 0; i < trainCars.length; i++) {
      const f = trackFrame(lon + offsets[i]);
      const m = new THREE.Matrix4().makeBasis(f.left, f.up, f.forward);
      trainCars[i].group.position.copy(f.pos).addScaledVector(f.up, 0.04);
      trainCars[i].group.quaternion.setFromRotationMatrix(m);
    }
  }
  placeTrain(trainLon);

  // ── Theme Updates for 3D Sky & Lighting ──
  function applySceneTheme() {
    const theme = document.documentElement.dataset.theme || 'dark';
    if (theme === 'light') {
      skyUniforms.uTop.value.setHex(0x63a6e0);
      skyUniforms.uMid.value.setHex(0x9fd0f2);
      skyUniforms.uHorizon.value.setHex(0xfde1c4);
      skyUniforms.uGlow.value.setHex(0xffc99e);
      stars.visible = false;
      hemiLight.intensity = 1.65;
      sunLight.intensity = 1.75;
    } else {
      skyUniforms.uTop.value.setHex(0x0c051c);
      skyUniforms.uMid.value.setHex(0x281249);
      skyUniforms.uHorizon.value.setHex(0x883566);
      skyUniforms.uGlow.value.setHex(0xe57a65);
      stars.visible = true;
      hemiLight.intensity = 1.45;
      sunLight.intensity = 1.6;
    }
  }
  applySceneTheme();
  new MutationObserver(applySceneTheme).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  // ── Interaction: Raycasting & Orbit Drag ──
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let dragging = false, dragTravel = 0, lastX = 0, lastY = 0;

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    dragging = true;
    dragTravel = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', e => {
    if (dragging && overviewMode) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      dragTravel += Math.abs(dx) + Math.abs(dy);
      orbitLon -= dx * 0.0055;
      orbitLat = clamp(orbitLat + dy * 0.0055, -1.25, 1.25);
      lastX = e.clientX;
      lastY = e.clientY;
      return;
    }
    if (dragging) {
      dragTravel += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    }
    // Cursor feedback over clickable 3D buildings
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    stage.style.cursor = hits.length ? 'pointer' : (overviewMode ? 'grab' : 'default');
  });

  stage.addEventListener('pointerup', e => {
    if (!dragging) return;
    dragging = false;
    if (dragTravel > 8) return;

    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length) {
      const ud = hits[0].object.userData;
      if (ud.isLanternSign) {
        window.openLanternModal?.();
      } else if (ud.crystalIndex !== undefined) {
        window.selectSkillCrystal?.(ud.crystalIndex);
      } else if (ud.stationId) {
        overviewMode = false;
        location.hash = '#' + ud.stationId;
      }
    }
  });

  stage.addEventListener('wheel', e => {
    if (!overviewMode) return;
    e.preventDefault();
    orbitDist = clamp(orbitDist + e.deltaY * 0.03, 40, 96);
  }, { passive: false });

  document.getElementById('in')?.addEventListener('click', () => {
    orbitDist = clamp(orbitDist - 8, 40, 96);
  });
  document.getElementById('out')?.addEventListener('click', () => {
    orbitDist = clamp(orbitDist + 8, 40, 96);
  });
  document.getElementById('reset')?.addEventListener('click', () => {
    overviewMode = false;
    location.hash = '#home';
  });

  // ── Projection of Floating Labels & Crystal Pins ──
  const tmpProj = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  function updateLabels() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.getWorldDirection(camFwd);

    for (const { st, el } of labelNodes) {
      if (st.id === activeStationId && !overviewMode && drawerOpen) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      tmpProj.copy(st.labelPos);
      const toLabel = tmpProj.clone().sub(camera.position);
      const dist = toLabel.length();
      // Hide labels behind planet horizon or too far
      if (toLabel.dot(camFwd) <= 0 || dist > (overviewMode ? 95 : 22)) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      tmpProj.project(camera);
      const sx = (tmpProj.x * 0.5 + 0.5) * w;
      const sy = (-tmpProj.y * 0.5 + 0.5) * h;
      if (sx < 40 || sx > w - 40 || sy < 50 || sy > h - 60) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.classList.toggle('active', st.id === activeStationId);
    }

    // Crystal pins when at Skills station
    const showCrystals = !overviewMode && activeStationId === 'skills' && !isMoving;
    crystalPinsEl.hidden = !showCrystals;
    if (showCrystals && stationRefs.skills.refs.crystals) {
      stationRefs.skills.refs.crystals.forEach((item, idx) => {
        item.mesh.getWorldPosition(tmpProj);
        tmpProj.project(camera);
        const sx = (tmpProj.x * 0.5 + 0.5) * w;
        const sy = (-tmpProj.y * 0.5 + 0.5) * h;
        crystalPinButtons[idx].style.left = sx.toFixed(1) + 'px';
        crystalPinButtons[idx].style.top = sy.toFixed(1) + 'px';
      });
    }
  }

  // ── Animation Loop ──
  const clock = new THREE.Clock();
  let rafId = 0;

  function tick() {
    if (suspended) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    // 1. Move Train Toward Target Station along circular equator
    const diff = wrapAngleDiff(targetLon, trainLon);
    if (Math.abs(diff) > 0.0025) {
      const dir = diff > 0 ? 1 : -1;
      const desiredSpeed = clamp(Math.abs(diff) * 2.2, 0.28, 0.92);
      trainSpeed = mix(trainSpeed, desiredSpeed, dt * 6);
      const step = Math.min(Math.abs(diff), trainSpeed * dt);
      trainLon = (trainLon + dir * step + TAU) % TAU;
      placeTrain(trainLon);
    } else {
      trainLon = targetLon;
      trainSpeed = mix(trainSpeed, 0, dt * 10);
      placeTrain(trainLon);
      if (isMoving) {
        isMoving = false;
        window.onTrainArrive?.(pendingArrivalId || activeStationId);
      }
    }

    // Spin train wheels proportionally
    const wheelSpin = (isMoving ? trainSpeed * 12 : 0) * dt;
    if (wheelSpin > 0) {
      for (const c of trainCars) {
        for (const w of c.wheels) w.rotation.x += wheelSpin;
      }
    }

    // 2. Emit & Animate Low-Poly Smoke from Locomotive Chimney
    smokeTimer += dt;
    const smokeRate = isMoving ? 0.07 : 0.22;
    if (smokeTimer >= smokeRate) {
      smokeTimer = 0;
      const loco = trainCars[0];
      const worldStack = loco.stackOffset.clone().applyMatrix4(loco.group.matrixWorld);
      const f = trackFrame(trainLon);
      emitSmoke(worldStack, f.up, f.forward.clone().negate(), isMoving ? 1 : 0.2);
    }
    for (const p of smokePool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(0.55 + k * 2.2);
      p.mesh.rotation.x += dt * 1.1;
      p.mesh.rotation.y += dt * 0.9;
      p.mat.opacity = (1 - k) * 0.72;
    }

    // 3. Ambient World Animations (clouds, sailboats, lantern hill, mail plane)
    for (const cl of clouds) {
      cl.lon = (cl.lon + cl.speed * dt) % TAU;
      const pos = sphereVec(cl.lon, cl.lat, cl.alt);
      const up = pos.clone().normalize();
      cl.group.position.copy(pos);
      cl.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    }

    for (const sb of sailboats) {
      sb.lon = (sb.lon + sb.speed * dt) % TAU;
      const u = sphereVec(sb.lon, sb.lat, 1);
      if (terrainHeightAt(u.x, u.y, u.z) < -0.04) {
        sb.holder.position.copy(u).multiplyScalar(R + 0.01);
        sb.holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
      }
    }

    if (contactRefs.lanternMeshes) {
      for (const l of contactRefs.lanternMeshes) {
        l.position.y = l.userData.baseY + Math.sin(elapsed * l.userData.speed + l.userData.phase) * 0.14;
      }
    }

    if (mailFlightT >= 0 && contactRefs.mailPlane) {
      mailFlightT += dt * 0.48;
      if (mailFlightT >= 1) {
        mailFlightT = -1;
        contactRefs.mailPlane.position.copy(contactRefs.mailPlaneHome);
        contactRefs.mailPlane.rotation.set(0, 0.4, 0);
      } else {
        const k = mailFlightT;
        contactRefs.mailPlane.position.set(
          contactRefs.mailPlaneHome.x + k * 4.5,
          contactRefs.mailPlaneHome.y + Math.sin(k * PI) * 4.2,
          contactRefs.mailPlaneHome.z - k * 3.8
        );
        contactRefs.mailPlane.rotation.z = 0.45 * Math.sin(k * PI);
      }
    }

    // Gentle crystal shimmer
    if (stationRefs.skills.refs.crystals) {
      stationRefs.skills.refs.crystals.forEach((c, idx) => {
        c.mesh.rotation.y += dt * (0.25 + idx * 0.06);
      });
    }

    // 4. Smooth Camera Controller (Station Chase vs Planet Overview)
    const isDesktopWide = window.innerWidth >= 1060;
    const desiredDrawerComp = (!overviewMode && drawerOpen && isDesktopWide) ? 1 : 0;
    drawerOffsetSmoothed = mix(drawerOffsetSmoothed, desiredDrawerComp, dt * 6);

    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();

    if (overviewMode) {
      if (!dragging) orbitLon += dt * 0.055;
      const u = sphereVec(orbitLon, orbitLat, orbitDist);
      desiredPos.copy(u);
      desiredTarget.set(0, 0, 0);
    } else {
      const f = trackFrame(trainLon - 0.078);
      const stationShift = isMoving ? 0.55 : 1.0;
      const camBack = isMoving ? 2.85 : 3.05;
      const camUp = isMoving ? 1.95 : 2.15;
      const rightBias = (isMoving ? 0.45 : 0.78) + drawerOffsetSmoothed * 1.18;

      desiredPos.copy(f.pos)
        .addScaledVector(f.forward, -camBack)
        .addScaledVector(f.up, camUp)
        .addScaledVector(f.right, rightBias);

      desiredTarget.copy(f.pos)
        .addScaledVector(f.forward, 1.65)
        .addScaledVector(f.up, 0.55)
        .addScaledVector(f.left, 0.82 * stationShift - drawerOffsetSmoothed * 0.98);
    }

    if (!camInit) {
      camPos.copy(desiredPos);
      camTarget.copy(desiredTarget);
      camInit = true;
    } else {
      camPos.lerp(desiredPos, 1 - Math.exp(-dt * 5.2));
      camTarget.lerp(desiredTarget, 1 - Math.exp(-dt * 6.0));
    }

    camera.position.copy(camPos);
    if (!overviewMode) {
      camera.up.copy(camPos.clone().normalize());
    } else {
      camera.up.set(0, 1, 0);
    }
    camera.lookAt(camTarget);

    renderer.render(scene, camera);
    updateLabels();
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Render initial frame & lift preloader smoothly
  setProgress(100, 'Ready to board.');
  tick();
  setTimeout(() => {
    loaderEl?.classList.add('done');
  }, 380);

  // Public API exposed to script.js
  const api = {
    stations: STATIONS.map(s => s.id),
    visit(id, instant = false) {
      const st = STATIONS.find(s => s.id === id) || STATIONS[0];
      overviewMode = false;
      activeStationId = st.id;
      pendingArrivalId = st.id;
      const dist = Math.abs(wrapAngleDiff(st.lon, trainLon));
      if (instant || dist < 0.02) {
        trainLon = st.lon;
        targetLon = st.lon;
        isMoving = false;
        placeTrain(trainLon);
        camInit = false;
        window.onTrainArrive?.(st.id);
      } else {
        targetLon = st.lon;
        isMoving = true;
        window.onTrainDepart?.(st.id);
      }
    },
    setOverview(enabled) {
      overviewMode = Boolean(enabled);
      if (overviewMode) {
        orbitLon = trainLon + 0.3;
        orbitLat = 0.25;
      }
    },
    isOverview() {
      return overviewMode;
    },
    setDrawerOpen(open) {
      drawerOpen = Boolean(open);
    },
    setCrystal(idx) {
      if (!stationRefs.skills.refs.crystals) return;
      stationRefs.skills.refs.crystals.forEach((item, i) => {
        const active = i === idx;
        item.mesh.material.emissiveIntensity = active ? 1.85 : 0.32;
        const mult = active ? 1.18 : 0.94;
        item.mesh.scale.copy(item.baseScale).multiplyScalar(mult);
      });
      if (stationRefs.skills.refs.crystalLight) {
        stationRefs.skills.refs.crystalLight.color.setHex(CRYSTAL_COLORS[idx] || CRYSTAL_COLORS[0]);
      }
      crystalPinButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
    },
    releaseLantern() {
      addWorldLantern(1);
    },
    flyMailPlane() {
      mailFlightT = 0;
    },
    suspend() {
      suspended = true;
      cancelAnimationFrame(rafId);
    },
    resume() {
      if (!suspended) return;
      suspended = false;
      clock.getDelta();
      tick();
    },
  };

  window.__planetAPI = api;
  window.startPlanet?.(api);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPlanetWorld);
} else {
  initPlanetWorld();
}
