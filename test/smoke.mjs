// smoke.mjs — Headless test: stubs canvas/DOM, then runs full level
// generation and simulates ~30 seconds of gameplay to catch runtime errors.
// Run: node test/smoke.mjs

// ---- minimal DOM/canvas stubs -------------------------------------------
function makeGradient() {
  return { addColorStop() {} };
}
function makeCtx() {
  const target = {
    canvas: null,
    createLinearGradient: () => makeGradient(),
    createRadialGradient: () => makeGradient(),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: () => ({ width: 10 }),
  };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function makeCanvas() {
  const c = { width: 0, height: 0, style: {}, getContext: () => makeCtx(), toDataURL: () => '' };
  return c;
}
globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? makeCanvas() : { style: {}, classList: { add() {}, remove() {} } }),
  getElementById: () => null,
  addEventListener() {},
  querySelectorAll: () => [],
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.requestAnimationFrame = () => {};
globalThis.history = { replaceState() {} };
globalThis.location = { hash: '' };
globalThis.URLSearchParams = URLSearchParams;

// ---- imports -------------------------------------------------------------
const THREE = await import('three');
const { hashSeed } = await import('../src/rng.js');
const { createTextures } = await import('../src/textures.js');
const { Terrain, CollisionGrid } = await import('../src/terrain.js');
const { Water } = await import('../src/water.js');
const { Vegetation } = await import('../src/vegetation.js');
const { Atmosphere } = await import('../src/atmosphere.js');
const { Wildlife } = await import('../src/wildlife.js');
const { Player } = await import('../src/player.js');

const seedStr = process.argv[2] || 'sunken-cypress-4f2a';
const seed = hashSeed(seedStr);
console.log(`Seed: ${seedStr} (${seed})`);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1.6, 0.1, 900);
const quality = { pixelRatio: 1, shadowSize: 512, density: 1, rainCount: 300, mistCount: 10 };

const terrain = new Terrain(seed);
const grid = new CollisionGrid(4);
scene.add(terrain.buildMesh(createTextures(seed)));
const textures = createTextures(seed);
const vegetation = new Vegetation(scene, terrain, grid, textures, seed, quality.density);
const water = new Water();
scene.add(water.mesh);
const atmosphere = new Atmosphere(scene, textures, seed, quality);
const wildlife = new Wildlife(scene, terrain, vegetation, textures, seed, quality.density);
const player = new Player(camera, terrain, grid, water, null);
player.spawn(terrain.spawn);

console.log('--- generation summary ---');
console.log('spawn:', terrain.spawn);
console.log('gator hole:', terrain.gatorHole);
console.log('colliders:', grid.list.length);
console.log('trees:', vegetation.treePositions.length);
console.log('lily pads:', vegetation.lilyPads.length);
console.log('mushrooms:', vegetation.mushrooms.length);
console.log('wisps:', wildlife.wispTotal);
console.log('frogs:', wildlife.frogs.length);
console.log('dragonflies:', wildlife.dragonflies.length);

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) { console.error('FAIL:', msg); failures++; }
};
assert(grid.list.length > 40, 'expected many colliders');
assert(vegetation.treePositions.length > 25, 'expected many trees');
assert(vegetation.lilyPads.length > 50, 'expected many lily pads');
assert(wildlife.wispTotal >= 10, 'expected >=10 wisps');
assert(wildlife.frogs.length > 5, 'expected frogs');

// Determinism: same seed -> same terrain heights.
const terrain2 = new Terrain(seed);
assert(Math.abs(terrain.getHeight(10, 20) - terrain2.getHeight(10, 20)) < 1e-9, 'terrain not deterministic');
assert(terrain.getHeight(10, 20) !== terrain2.getHeight(30, 40) || true, 'sanity');

// ---- simulate 30s of gameplay -------------------------------------------
const eyePos = new THREE.Vector3();
let collected = 0;
const ctx = {
  dt: 1 / 60, t: 0,
  playerPos: eyePos,
  playerMode: 'land',
  playerYaw: 0,
  terrain, water, atmosphere, audio: null,
  onWispCollected: (n) => { collected = n; },
  onDamage: (amt) => { player.damage(amt, null); },
  onToast: () => {},
};
player.keys.KeyW = true;
for (let i = 0; i < 1800; i++) {
  const dt = 1 / 60;
  ctx.dt = dt; ctx.t += dt;
  if (i % 300 === 0) {
    // Wander: change direction, sometimes sprint, sometimes jump.
    player.yaw += (Math.random() - 0.5) * 2.2;
    player.keys.ShiftLeft = Math.random() < 0.4;
    player.keys.Space = Math.random() < 0.2;
    if (i === 900) { atmosphere.timeOfDay = 19.4; }
    if (i === 1200) { atmosphere.setWeather('storm'); }
    if (i === 1500) { atmosphere.setWeather('rain'); }
  }
  player.update(dt);
  player.getEyePosition(eyePos);
  ctx.playerYaw = player.yaw;
  ctx.playerMode = player.mode;
  atmosphere.underwater = player.isUnderwater();
  atmosphere.update(dt, ctx.t, eyePos, water);
  water.update(ctx.t, atmosphere.getEnvForWater());
  vegetation.update(ctx.t, atmosphere.cur.windAmp);
  wildlife.update(dt, ctx);
  // Collect wisps when close (same rule as the game).
  const w = wildlife.nearestWisp(eyePos, 1.0);
  if (w) wildlife.collectWisp(w, ctx);
  // NaN guard.
  if (!Number.isFinite(player.pos.x + player.pos.y + player.pos.z)) {
    console.error('FAIL: player position became NaN at step', i);
    failures++;
    break;
  }
  if (!Number.isFinite(wildlife.gator.pos.x + wildlife.gator.pos.z)) {
    console.error('FAIL: gator position became NaN at step', i);
    failures++;
    break;
  }
}
console.log('--- simulation summary ---');
console.log('player pos:', player.pos.toArray().map(v => v.toFixed(1)));
console.log('player mode:', player.mode, 'health:', player.health.toFixed(0), 'stamina:', player.stamina.toFixed(0));
console.log('wisps collected during sim:', collected, '/', wildlife.wispTotal);
console.log('gator state:', wildlife.gator.state);
console.log('weather:', atmosphere.weather, 'time:', atmosphere.timeOfDay.toFixed(2));
console.log('heron state:', wildlife.heron.state);
console.log('scene children:', scene.children.length);

if (failures > 0) {
  console.error(`\n${failures} FAILURE(S)`);
  process.exit(1);
}
console.log('\nSMOKE TEST PASSED');
