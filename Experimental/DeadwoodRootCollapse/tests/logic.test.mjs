// Headless logic tests: real-root growth shapes, collision solver, path targeting.
// Run (from this folder's parent):
//   mkdir -p node_modules/three && cp vendor/three.module.min.js node_modules/three/
//   printf '{ "name":"three", "version":"0.160.0", "type":"module", "main":"three.module.min.js", "exports":{".":"./three.module.min.js"} }' > node_modules/three/package.json
//   node tests/logic.test.mjs
import { generateRootSpec, makeRng } from '../src/RootGenerator.js';
import { resolveCollisions } from '../src/Collision.js';
import { SpawnDirector } from '../src/SpawnDirector.js';

let fail = 0;
const check = (ok, msg) => { console.log(ok ? 'OK  ' : 'BAD ', msg); if (!ok) fail++; };

// ── Root growth: branched systems, tapering to pointed tips ──────────────────
for (const kind of ['riser', 'arch', 'surface']) {
  const s = generateRootSpec(makeRng(42), kind);
  const main = s.strands[0];
  const maxY = Math.max(...main.pts.map((p) => p.y));
  const tipR = main.radii[main.radii.length - 1];
  check(s.strands.length >= 3, `${kind}: branched system (${s.strands.length} strands)`);
  check(main.pts.length >= 20, `${kind}: finely resampled main strand (${main.pts.length} samples)`);
  check(tipR < s.baseRadius * 0.30, `${kind}: tapers to a point (base ${s.baseRadius.toFixed(2)} -> tip ${tipR.toFixed(3)})`);
  check(main.radii[0] > main.radii[Math.floor(main.radii.length / 2)], `${kind}: radius shrinks along length`);
  if (kind === 'arch') check(maxY >= 2.0, `arch: crown clears a car (maxY ${maxY.toFixed(2)} m)`);
  if (kind === 'riser') check(maxY >= 1.7, `riser: shoots up out of the soil (maxY ${maxY.toFixed(2)} m)`);
  if (kind === 'surface') check(maxY < 1.1 && main.totalLen > 5, `surface: runs low along the ground (maxY ${maxY.toFixed(2)} m, len ${main.totalLen.toFixed(1)} m)`);
  // Organic, not formulaic: heading must change non-uniformly (no constant-curvature arc)
  const turns = [];
  for (let i = 2; i < main.pts.length; i++) {
    const ax = main.pts[i - 1].x - main.pts[i - 2].x, az = main.pts[i - 1].z - main.pts[i - 2].z;
    const bx = main.pts[i].x - main.pts[i - 1].x, bz = main.pts[i].z - main.pts[i - 1].z;
    turns.push(Math.abs(Math.atan2(bz, bx) - Math.atan2(az, ax)));
  }
  const mean = turns.reduce((a, b) => a + b, 0) / turns.length;
  const variance = turns.reduce((a, b) => a + (b - mean) * (b - mean), 0) / turns.length;
  check(variance > 1e-5, `${kind}: non-uniform curvature (organic growth, var ${variance.toExponential(1)})`);
  // Daughters are thinner than the primary (Murray-ish fork thinning)
  check(s.strands.slice(1).every((d) => d.radii[0] < s.baseRadius), `${kind}: forked daughters thinner than primary`);
}

// ── Collision: thick blocks, thin snaps ───────────────────────────────────────
const car = { x: 0, z: 0, vx: 0, vz: -10, circles: [{ x: 0, z: 0.5, r: 0.98 }, { x: 0, z: -0.5, r: 0.98 }],
  syncCircles() { this.circles[0].z = this.z + 0.5; this.circles[1].z = this.z - 0.5; this.circles[0].x = this.x; this.circles[1].x = this.x; } };
car.syncCircles();
const ev = [];
resolveCollisions(car, [{ x1: -3, z1: -1.6, x2: 3, z2: -1.6, r: 0.30, thin: false, strand: null, root: null }], ev);
check(car.z > 0.05 && car.vz > -10 && ev.length === 1, `thick root blocks + kills inward velocity (z=${car.z.toFixed(2)}, vz=${car.vz.toFixed(2)})`);

let strandSnapped = false;
const car2 = { x: 0, z: 0, vx: 0, vz: -8, circles: [{ x: 0, z: 0, r: 0.98 }], syncCircles() {} };
resolveCollisions(car2, [{ x1: -3, z1: -0.9, x2: 3, z2: -0.9, r: 0.10, thin: true, strand: { snap() { strandSnapped = true; } }, root: {} }], []);
check(strandSnapped, 'thin strand snaps off instead of blocking');

// ── SpawnDirector: eruptions land ON the predicted path, not randomly ─────────
const spawns = [];
const mockField = { count: 0, spawn(kind, x, z, yaw) { spawns.push({ kind, x, z, yaw }); this.count++; } };
const director = new SpawnDirector(mockField);
const mockCar = { x: 2, z: -100, heading: Math.PI, speed: 15, steerVis: 0 };
for (let i = 0; i < 40; i++) director.update(0.1, mockCar); // 4 s of driving straight
check(spawns.length >= 3, `director spawned ${spawns.length} roots in 4 s`);
check(spawns.every((s) => s.z < mockCar.z - 18 && s.z > mockCar.z - 80),
  `all eruptions ahead of the car (z ${spawns.map((s) => Math.round(s.z)).join(',')})`);
check(spawns.every((s) => Math.abs(s.x - mockCar.x) < 7.5),
  `all eruptions on/near the predicted path x≈${mockCar.x} (x ${spawns.map((s) => s.x.toFixed(1)).join(',')})`);
// Turning car: prediction must curve with steering
const turnSpawns = [];
const d2 = new SpawnDirector({ count: 0, spawn(k, x, z) { turnSpawns.push({ x, z }); } });
const turnCar = { x: 0, z: -100, heading: Math.PI, speed: 15, steerVis: 0.3 };
d2.spawnOnPath(turnCar);
check(turnSpawns.length >= 1 && Math.abs(turnSpawns[0].x) > 0.5,
  `steering bends the targeted path (spawn x=${turnSpawns[0]?.x.toFixed(1)})`);

console.log(fail === 0 ? 'ALL LOGIC TESTS PASSED' : `FAILURES: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
