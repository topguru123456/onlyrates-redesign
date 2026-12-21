// OnlyRates — the model home.
// A small architectural maquette built from primitives (no model download).
// The blue fill is data: it rises to the share of the home that is yours.

import * as THREE from 'three';

const RIDGE = 3.85;          // height of the roof ridge: 100% of the fill scale
const RING_R = 3.42;         // radius of the level ring
const BASE_ROT = [0.62, 0.62, 0.98, 0.34, 0.16];   // turntable angle per step (0 = intro)

const ease = (cur, to, k, dt) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const bounce = (t) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};

export function createScene({ host, canvas, tags }) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 960px)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    host.classList.add('is-flat');
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const target = new THREE.Vector3(0, 1.5, 0);

  // ── Light ────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight(0xc4e0ff, 0x0a1a2e, 1.15);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.5);
  key.position.set(-5.5, 8.5, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(0x9ccfff, 1.0);
  rim.position.set(6, 4.5, -7);
  const fillL = new THREE.DirectionalLight(0x9fd0ff, 0.45);
  fillL.position.set(7, 3, 5);
  scene.add(hemi, key, rim, fillL);

  // ── The fill: three zones split by two horizontal clipping planes ──
  const pAboveTop = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pBelowTop = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const pAboveLow = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pBelowLow = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const wallMat = std({ color: 0xf5f8fc });
  const roofMat = std({ color: 0x16283d, roughness: 0.62 });
  const trimMat = std({ color: 0xffffff, roughness: 0.6 });
  const pathMat = std({ color: 0xc9dbee });
  const treeMat = std({ color: 0x27486a, roughness: 0.95 });
  const hedgeMat = std({ color: 0x1f3d5c, roughness: 0.95 });
  const plinthMat = std({ color: 0x0f2740, roughness: 0.55, metalness: 0.15 });
  const lawnMat = std({ color: 0x11293f, roughness: 0.95 });
  const metalMat = std({ color: 0x0c2138, roughness: 0.4, metalness: 0.5 });
  const doorMat = std({ color: 0x0e223b, roughness: 0.35, metalness: 0.2 });
  const glassLit = std({ color: 0x3a2a18, emissive: 0xffc88a, emissiveIntensity: 1.55, roughness: 0.25 });
  const glassDim = std({ color: 0x1a3350, emissive: 0x7fb6ea, emissiveIntensity: 0.28, roughness: 0.2, metalness: 0.3 });
  const glowMat = std({ color: 0x241808, emissive: 0xffd2a0, emissiveIntensity: 0.3 });

  const lowWall = std({ color: 0x1a98ff, emissive: 0x0163d2, emissiveIntensity: 0.6, roughness: 0.5, clippingPlanes: [pBelowLow] });
  const lowRoof = std({ color: 0x0c80e8, emissive: 0x0153b4, emissiveIntensity: 0.55, roughness: 0.5, clippingPlanes: [pBelowLow] });
  const bandMat = std({ color: 0x8adcff, emissive: 0x38b9ff, emissiveIntensity: 0.95, roughness: 0.45, clippingPlanes: [pBelowTop, pAboveLow] });

  const upperCache = new Map();
  const upperOf = (base) => {
    if (!upperCache.has(base)) {
      const m = base.clone();
      m.clippingPlanes = [pAboveTop];
      upperCache.set(base, m);
    }
    return upperCache.get(base);
  };
  function fillable(geo, base, kind = 'wall') {
    const g = new THREE.Group();
    const up = new THREE.Mesh(geo, upperOf(base));
    up.castShadow = true; up.receiveShadow = true;       // shadow ignores the clip, so it stays whole
    const band = new THREE.Mesh(geo, bandMat);
    const low = new THREE.Mesh(geo, kind === 'roof' ? lowRoof : lowWall);
    low.receiveShadow = true;
    g.add(up, band, low);
    return g;
  }
  const solid = (geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = true;
    return m;
  };

  // ── World (the turntable) ────────────────────────────
  const world = new THREE.Group();
  scene.add(world);

  // Plinth, with dial ticks around the rim
  const plinth = solid(new THREE.CylinderGeometry(4.78, 4.78, 0.42, 128), plinthMat, false);
  plinth.position.y = -0.21;
  const lawn = solid(new THREE.CircleGeometry(4.56, 128).rotateX(-Math.PI / 2), lawnMat, false);
  lawn.position.y = 0.004;
  world.add(plinth, lawn);

  const flat = (geo, color, opacity) => new THREE.Mesh(
    geo.rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
  );
  const rimLine = flat(new THREE.RingGeometry(4.63, 4.66, 160), 0x29a8ff, 0.5);
  rimLine.position.y = 0.006;
  world.add(rimLine);

  const tickGeo = new THREE.BoxGeometry(0.022, 0.012, 1);
  const ticks = new THREE.InstancedMesh(tickGeo, new THREE.MeshBasicMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0.55, toneMapped: false }), 120);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const long = i % 10 === 0;
    const len = long ? 0.26 : 0.11;
    const r = 4.56 - len / 2 - 0.02;
    dummy.position.set(Math.sin(a) * r, 0.012, Math.cos(a) * r);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(long ? 1.6 : 1, 1, len);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  world.add(ticks);

  // Soft contact shadow under the plinth
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 60, 128, 128, 128);
    g.addColorStop(0, 'rgba(2,10,20,.75)'); g.addColorStop(1, 'rgba(2,10,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 14.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })
  );
  under.position.y = -0.44;
  scene.add(under);

  // ── House ────────────────────────────────────────────
  const house = new THREE.Group();
  world.add(house);

  const W = 3.0, D = 2.6, WALL = 2.7, RISE = RIDGE - WALL, CX = -1.05;
  const profile = new THREE.Shape();
  profile.moveTo(-D / 2, 0); profile.lineTo(D / 2, 0); profile.lineTo(D / 2, WALL);
  profile.lineTo(0, WALL + RISE); profile.lineTo(-D / 2, WALL); profile.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: W, bevelEnabled: false });
  bodyGeo.rotateY(Math.PI / 2); bodyGeo.translate(CX - W / 2, 0, 0);
  house.add(fillable(bodyGeo, wallMat));

  const slope = Math.atan2(RISE, D / 2);
  const slabLen = Math.hypot(RISE, D / 2) + 0.3;
  const slabGeo = new THREE.BoxGeometry(W + 0.46, 0.1, slabLen); slabGeo.translate(0, 0.05, slabLen / 2);
  [0, Math.PI].forEach((ry) => {
    const pivot = new THREE.Group();
    pivot.position.set(CX, WALL + RISE + 0.006, 0); pivot.rotation.y = ry;
    const s = fillable(slabGeo, roofMat, 'roof'); s.rotation.x = slope;
    pivot.add(s); house.add(pivot);
  });
  const cap = fillable(new THREE.BoxGeometry(W + 0.46, 0.1, 0.2), roofMat, 'roof');
  cap.position.set(CX, WALL + RISE + 0.07, 0); house.add(cap);

  // Wing (flat roof)
  const wing = fillable(new THREE.BoxGeometry(2.15, 1.5, 2.2), wallMat);
  wing.position.set(1.525, 0.75, 0.3); house.add(wing);
  const wingRoof = fillable(new THREE.BoxGeometry(2.4, 0.12, 2.5), roofMat, 'roof');
  wingRoof.position.set(1.6, 1.56, 0.3); house.add(wingRoof);

  // Chimney
  const chim = fillable(new THREE.BoxGeometry(0.42, 1.45, 0.42), wallMat);
  chim.position.set(-1.75, 3.5, -0.6); house.add(chim);
  const chimCap = solid(new THREE.BoxGeometry(0.54, 0.07, 0.54), trimMat);
  chimCap.position.set(-1.75, 4.26, -0.6); house.add(chimCap);

  // Windows
  function win(x, y, z, w, h, ry, lit = true) {
    const g = new THREE.Group();
    g.add(solid(new THREE.BoxGeometry(w + 0.13, h + 0.13, 0.08), trimMat, false));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? glassLit : glassDim); glass.position.z = 0.042;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, h, 0.02), trimMat); bar.position.z = 0.05;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, 0.02), trimMat); rail.position.set(0, h * 0.2, 0.05);
    const sill = solid(new THREE.BoxGeometry(w + 0.24, 0.05, 0.14), trimMat, false); sill.position.set(0, -h / 2 - 0.08, 0.04);
    g.add(glass, bar, rail, sill);
    g.position.set(x, y, z); g.rotation.y = ry;
    house.add(g);
  }
  const FZ = D / 2, LX = CX - W / 2;
  win(-0.55, 1.05, FZ, 1.25, 0.95, 0);               // front, ground
  win(-1.9, 2.02, FZ, 0.72, 0.8, 0, false);          // front, upper
  win(-0.55, 2.02, FZ, 0.72, 0.8, 0);
  win(LX, 1.05, 0.25, 1.1, 0.95, -Math.PI / 2);      // gable end
  win(LX, 2.02, 0.25, 0.8, 0.8, -Math.PI / 2, false);
  win(1.525, 0.84, 1.4, 1.5, 0.92, 0);               // wing
  win(2.6, 0.84, 0.3, 0.95, 0.92, Math.PI / 2, false);
  win(-1.8, 2.02, -FZ, 0.72, 0.8, Math.PI);          // back
  win(-0.4, 2.02, -FZ, 0.72, 0.8, Math.PI, false);
  win(-1.1, 1.05, -FZ, 1.4, 0.95, Math.PI);
  win(1.525, 0.84, -0.8, 1.1, 0.92, Math.PI, false);

  // Round attic window: an echo of the O in the logo
  const attic = new THREE.Group();
  attic.add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 12, 40), trimMat));
  const atticGlass = new THREE.Mesh(new THREE.CircleGeometry(0.25, 40), glassLit); atticGlass.position.z = 0.01;
  attic.add(atticGlass);
  attic.position.set(LX - 0.02, 3.05, 0); attic.rotation.y = -Math.PI / 2;
  house.add(attic);

  // Door — navy, so it reads against both the white wall and the blue fill; it opens on the last step
  const DX = -1.9;
  const doorFrame = solid(new THREE.BoxGeometry(0.76, 1.27, 0.08), trimMat, false);
  doorFrame.position.set(DX, 0.635, FZ); house.add(doorFrame);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.14), glowMat);
  doorGlow.position.set(DX, 0.6, FZ + 0.043); house.add(doorGlow);
  const hinge = new THREE.Group(); hinge.position.set(DX - 0.3, 0.03, FZ + 0.05);
  const doorGeo = new THREE.BoxGeometry(0.6, 1.14, 0.05); doorGeo.translate(0.3, 0.57, 0);
  const door = solid(doorGeo, doorMat);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), trimMat); knob.position.set(0.5, 0.55, 0.045);
  hinge.add(door, knob); house.add(hinge);
  const doorLight = new THREE.PointLight(0xffc88a, 0, 6, 2);
  doorLight.position.set(DX, 0.8, FZ + 0.7); house.add(doorLight);
  const canopy = solid(new THREE.BoxGeometry(1.1, 0.06, 0.5), trimMat);
  canopy.position.set(DX, 1.42, FZ + 0.25); house.add(canopy);

  // Step, path, lamp
  const step = solid(new THREE.BoxGeometry(1.05, 0.1, 0.5), pathMat, false); step.position.set(DX, 0.05, FZ + 0.27); world.add(step);
  for (let i = 0; i < 5; i++) {
    const s = solid(new THREE.BoxGeometry(0.72, 0.04, 0.4), pathMat, false);
    s.position.set(DX + i * 0.07, 0.02, FZ + 0.85 + i * 0.54); s.rotation.y = -i * 0.03; world.add(s);
  }
  const post = solid(new THREE.CylinderGeometry(0.022, 0.03, 1.2, 12), metalMat); post.position.set(-1.12, 0.6, 2.25); world.add(post);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 20, 16), std({ color: 0xffe2bd, emissive: 0xffc88a, emissiveIntensity: 1.6 }));
  bulb.position.set(-1.12, 1.24, 2.25); world.add(bulb);
  const lamp = new THREE.PointLight(0xffc88a, 2.2, 4.5, 2); lamp.position.copy(bulb.position); world.add(lamp);

  // Hedges and trees
  const hedge = (x, z, len, ry = 0) => {
    const h = solid(new THREE.CapsuleGeometry(0.2, len, 6, 14).rotateZ(Math.PI / 2), hedgeMat);
    h.position.set(x, 0.17, z); h.rotation.y = ry; world.add(h);
  };
  hedge(1.55, 1.95, 1.5); hedge(-0.5, 1.72, 0.9); hedge(2.95, 0.3, 1.4, Math.PI / 2);
  const ball = new THREE.SphereGeometry(1, 28, 20);
  const tree = (x, z, s) => {
    const t = new THREE.Group();
    const trunk = solid(new THREE.CylinderGeometry(0.05, 0.07, 0.8, 10), metalMat); trunk.position.y = 0.4;
    t.add(trunk);
    [[0, 1.28, 0, 0.64], [0.34, 0.98, 0.14, 0.44], [-0.3, 1.02, -0.12, 0.42], [0.05, 1.0, -0.34, 0.36]].forEach(([bx, by, bz, r]) => {
      const b = solid(ball, treeMat); b.position.set(bx, by, bz); b.scale.setScalar(r); t.add(b);
    });
    t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = x * 1.7; world.add(t);
    return t;
  };
  tree(-3.45, -0.9, 1.3); tree(3.5, -1.9, 1.05); tree(3.2, 2.35, 0.74); tree(-0.2, -3.2, 0.9);

  // Location pin (drops in when a ZIP is entered)
  const pin = new THREE.Group();
  const pinMat = std({ color: 0x5ccbff, emissive: 0x1493f5, emissiveIntensity: 1.1, roughness: 0.3 });
  const pinHead = solid(new THREE.SphereGeometry(0.2, 28, 20), pinMat); pinHead.position.y = 0.6;
  const pinTip = solid(new THREE.ConeGeometry(0.155, 0.46, 28).rotateX(Math.PI), pinMat); pinTip.position.y = 0.27;
  const pinDot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), trimMat); pinDot.position.set(0, 0.6, 0.16);
  pin.add(pinHead, pinTip, pinDot);
  const ripple = flat(new THREE.RingGeometry(0.3, 0.335, 48), 0x5ccbff, 0);
  const pinHome = new THREE.Vector3(-2.75, 0, 2.7);
  ripple.position.set(pinHome.x, 0.012, pinHome.z);
  pin.visible = false;
  world.add(pin, ripple);

  // Term dial: an arc on the plinth, 30 years = a full turn
  const ARC_SEG = 180;
  const arc = flat(new THREE.RingGeometry(4.2, 4.28, ARC_SEG, 1, Math.PI / 2, -Math.PI * 2), 0xeef5fc, 0);
  arc.position.y = 0.01; world.add(arc);
  // Recalculation sweep along the rim
  const sweep = flat(new THREE.RingGeometry(4.6, 4.72, 48, 1, 0, Math.PI * 0.55), 0x7fd8ff, 0);
  sweep.position.y = 0.014; scene.add(sweep);

  // Level ring + faint plane (not on the turntable: it is the instrument, not the model)
  const level = new THREE.Group();
  const disc = flat(new THREE.CircleGeometry(RING_R, 128), 0x29a8ff, 0.075);
  const ring = flat(new THREE.RingGeometry(RING_R - 0.022, RING_R + 0.022, 160), 0x6cc8ff, 0.95);
  level.add(disc, ring); scene.add(level);
  const ringTop = flat(new THREE.RingGeometry(RING_R - 0.018, RING_R + 0.018, 160), 0xa9e6ff, 0);
  scene.add(ringTop);

  // ── State ────────────────────────────────────────────
  const want = { low: 0.2, top: 0.2, step: 0, mode: 'purchase', pin: false, term: 30 };
  const cur = { low: 0, top: 0, rot: BASE_ROT[0] - 0.5, door: 0, arc: 1, arcOp: 0, pinT: 0, sweep: 1, elev: 0.27, zoom: 1 };
  const tagOn = { low: true, band: false, top: true, pin: false };
  const keyColors = { purchase: new THREE.Color(0xfff0dc), refinance: new THREE.Color(0xe8f2ff), 'cash-out': new THREE.Color(0xffffff) };
  let drag = 0, dragV = 0, dragging = false, lastX = 0, settle = false;
  let px = 0, py = 0, tpx = 0, tpy = 0;
  let width = 1, height = 1, dist = 20, running = false, visible = true, raf = 0, last = 0, t0 = performance.now();

  function fit() {
    width = host.clientWidth || 1; height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const wide = window.innerWidth > 1180;
    const needW = (wide ? 6.0 : 5.35) / (Math.tan(half) * camera.aspect);
    const needH = 3.7 / Math.tan(half);
    dist = Math.max(needW, needH);
    // leave room on the left for the estimate card
    if (wide) camera.setViewOffset(width, height, -width * 0.085, height * 0.012, width, height);
    else camera.setViewOffset(width, height, 0, height * 0.035, width, height);
    camera.updateProjectionMatrix();
  }

  const v = new THREE.Vector3();
  function place(el, x, y, z, align) {
    if (!el) return;
    v.set(x, y, z).project(camera);
    let sx = (v.x * 0.5 + 0.5) * width, sy = (-v.y * 0.5 + 0.5) * height;
    const w = el.offsetWidth, h = el.offsetHeight;
    if (align === 'right') { sx = Math.min(sx, width - w - 4); sy -= h / 2; }
    else if (align === 'left') { sx = Math.max(4, sx - w); sy -= h / 2; }
    else { sx = Math.min(Math.max(4, sx - w / 2), width - w - 4); sy = Math.max(2, sy - h); }
    el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const t = (now - t0) / 1000;
    const k = reduce ? 60 : 1;

    // fill
    cur.low = ease(cur.low, want.low, 5.5 * k, dt);
    cur.top = ease(cur.top, want.top, 5.5 * k, dt);
    const yLow = cur.low >= 0.999 ? 6 : cur.low * RIDGE;
    const yTop = cur.top >= 0.999 ? 6 : Math.max(yLow, cur.top * RIDGE);
    pBelowLow.constant = yLow; pAboveLow.constant = -yLow;
    pBelowTop.constant = yTop; pAboveTop.constant = -yTop;
    const shown = Math.min(yLow, RIDGE + 0.5);
    level.position.y = shown + 0.002;
    const lv = cur.low > 0.004 && cur.low < 0.999 ? 1 : 0;
    ring.material.opacity = ease(ring.material.opacity, 0.95 * lv, 8, dt);
    disc.material.opacity = ease(disc.material.opacity, (0.07 + Math.sin(t * 1.6) * 0.012) * lv, 8, dt);
    const hasBand = yTop - yLow > 0.02 ? 1 : 0;
    ringTop.position.y = Math.min(yTop, RIDGE + 0.5) + 0.002;
    ringTop.material.opacity = ease(ringTop.material.opacity, 0.8 * hasBand, 8, dt);
    bandMat.emissiveIntensity = 0.9 + Math.sin(t * 2.4) * 0.14;

    // turntable
    if (!dragging) {
      drag += dragV * dt; dragV *= Math.exp(-3.2 * dt);
      if (settle) { drag = ease(drag, 0, 3, dt); if (Math.abs(drag) < 0.002) { drag = 0; settle = false; } }
    }
    px = ease(px, tpx, 4, dt); py = ease(py, tpy, 4, dt);
    const idle = reduce || want.step > 0 ? 0 : Math.sin(t * 0.32) * 0.16;
    cur.rot = ease(cur.rot, BASE_ROT[want.step] + idle + px * 0.14, 2.6 * k, dt);
    world.rotation.y = cur.rot + drag;

    // camera
    cur.zoom = ease(cur.zoom, want.step === 4 ? 0.94 : 1, 2.2 * k, dt);
    cur.elev = ease(cur.elev, 0.27 - py * 0.045, 3, dt);
    const d = dist * cur.zoom;
    camera.position.set(0, target.y + Math.sin(cur.elev) * d, Math.cos(cur.elev) * d);
    camera.lookAt(target);

    // door
    cur.door = ease(cur.door, want.step === 4 ? 1 : 0, 2.4 * k, dt);
    hinge.rotation.y = -cur.door * 1.2;
    doorLight.intensity = cur.door * 16;
    glowMat.emissiveIntensity = 0.3 + cur.door * 2.6;

    // term dial
    cur.arcOp = ease(cur.arcOp, want.step >= 3 ? 0.9 : 0, 5, dt);
    cur.arc = ease(cur.arc, Math.min(1, want.term / 30), 4 * k, dt);
    arc.material.opacity = cur.arcOp;
    arc.geometry.setDrawRange(0, Math.max(1, Math.round(ARC_SEG * cur.arc)) * 6);

    // pin
    cur.pinT = Math.max(0, Math.min(1, cur.pinT + (want.pin ? dt / 0.9 : -dt / 0.3)));
    pin.visible = cur.pinT > 0.001;
    if (pin.visible) {
      const b = reduce ? 1 : bounce(cur.pinT);
      pin.position.set(pinHome.x, (1 - b) * 3.2 + Math.sin(t * 2) * 0.03 * b, pinHome.z);
      pin.scale.setScalar(Math.min(1, cur.pinT * 4));
      pin.rotation.y = -world.rotation.y;               // the dot always faces the viewer
      const rp = (t * 0.6) % 1;
      ripple.scale.setScalar(1 + rp * 2.2); ripple.material.opacity = (1 - rp) * 0.7 * (cur.pinT >= 1 ? 1 : 0);
    } else ripple.material.opacity = 0;

    // sweep
    if (cur.sweep < 1) {
      cur.sweep = Math.min(1, cur.sweep + dt / 1.3);
      const e = 1 - Math.pow(1 - cur.sweep, 3);
      sweep.rotation.y = -e * Math.PI * 2.2; sweep.material.opacity = Math.sin(cur.sweep * Math.PI) * 0.85;
    } else sweep.material.opacity = 0;

    // light temperature per path
    key.color.lerp(keyColors[want.mode], 1 - Math.exp(-3 * dt));
    rim.intensity = ease(rim.intensity, want.mode === 'refinance' ? 1.5 : 1.0, 3, dt);

    renderer.render(scene, camera);

    // labels
    const showLow = tagOn.low && lv;
    tags.low.classList.toggle('is-on', !!showLow);
    tags.band.classList.toggle('is-on', !!(tagOn.band && hasBand));
    tags.top.classList.toggle('is-on', !!tagOn.top && cur.top < 0.985);
    tags.pin.classList.toggle('is-on', !!tagOn.pin && cur.pinT >= 1);
    place(tags.low, RING_R, shown, 0, 'right');
    place(tags.band, -RING_R, (shown + Math.min(yTop, RIDGE)) / 2, 0, 'left');
    place(tags.top, 0, RIDGE + 0.62, 0, 'top');
    if (pin.visible) { pin.getWorldPosition(v); place(tags.pin, v.x, v.y + 1.02, v.z, 'top'); }
  }

  function start() { if (!running && visible && !document.hidden) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // ── Input ────────────────────────────────────────────
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true; settle = false; lastX = e.clientX; dragV = 0;
    canvas.classList.add('is-drag');
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    host.dispatchEvent(new CustomEvent('turned'));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    drag += dx * 0.0085; dragV = dx * 0.0085 * 60 * 0.5;
  });
  const end = () => { dragging = false; canvas.classList.remove('is-drag'); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { drag -= 0.25; settle = false; e.preventDefault(); }
    if (e.key === 'ArrowRight') { drag += 0.25; settle = false; e.preventDefault(); }
  });
  if (!reduce && matchMedia('(hover: hover)').matches) {
    window.addEventListener('pointermove', (e) => {
      tpx = (e.clientX / window.innerWidth) * 2 - 1;
      tpy = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  new ResizeObserver(fit).observe(host);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? start() : stop(); }, { threshold: 0.02 }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  fit(); start();

  return {
    setFill(low, top = low) { want.low = Math.max(0, Math.min(1, low)); want.top = Math.max(want.low, Math.min(1, top)); },
    setMode(mode) { if (mode !== want.mode) { want.mode = mode; cur.sweep = 0; settle = true; } },
    setStep(n) { if (n !== want.step) { want.step = n; settle = true; } },
    setPin(on) { want.pin = !!on; },
    setTerm(years) { want.term = years; },
    setTags(o) { Object.assign(tagOn, o); },
    sweep() { cur.sweep = 0; },
  };
}
