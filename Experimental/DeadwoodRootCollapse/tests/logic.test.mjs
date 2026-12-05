// Headless logic tests (generator shapes + collision solver). Run:
//   mkdir -p node_modules/three && cp vendor/three.module.min.js node_modules/three/
//   printf '{ "name":"three", "version":"0.160.0", "type":"module", "main":"three.module.min.js", "exports":{".":"./three.module.min.js"} }' > node_modules/three/package.json
//   node tests/logic.test.mjs
import { generateRootSpec, makeRng } from '../src/RootGenerator.js';
import { resolveCollisions } from '../src/Collision.js';
let fail = 0;
for (const kind of ['arc', 'spear', 'crawler']) {
  const s = generateRootSpec(makeRng(42), kind);
  const maxY = Math.max(...s.spine.map((p) => p.y));
  const ok = s.spine.length >= 10 && s.totalLen > 3 && s.baseRadius > 0.1 && s.tendrils.length >= 2;
  console.log(kind, 'pts', s.spine.length, 'len', s.totalLen.toFixed(1), 'maxY', maxY.toFixed(2), ok ? 'OK' : 'BAD');
  if (!ok) fail++;
  if (kind === 'arc' && maxY < 1.8) { console.log('arc too low to drive under'); fail++; }
  if (kind === 'spear' && maxY < 2.2) { console.log('spear does not shoot up'); fail++; }
}
const car = { x: 0, z: 0, vx: 0, vz: -10, circles: [{ x: 0, z: 0.5, r: 0.98 }, { x: 0, z: -0.5, r: 0.98 }],
  syncCircles() { this.circles[0].z = this.z + 0.5; this.circles[1].z = this.z - 0.5; this.circles[0].x = this.x; this.circles[1].x = this.x; } };
car.syncCircles();
const ev = [];
resolveCollisions(car, [{ x1: -3, z1: -1.6, x2: 3, z2: -1.6, r: 0.30, thin: false, root: null }], ev);
console.log('after hit: car.z', car.z.toFixed(2), 'vz', car.vz.toFixed(2), 'events', ev.length);
if (!(car.z > 0.05 && car.vz > -10 && ev.length === 1)) { console.log('collision resolve BAD'); fail++; }
let snapped = false;
const car2 = { x: 0, z: 0, vx: 0, vz: -8, circles: [{ x: 0, z: 0, r: 0.98 }], syncCircles() {} };
resolveCollisions(car2, [{ x1: -3, z1: -0.9, x2: 3, z2: -0.9, r: 0.10, thin: true, root: { snap() { snapped = true; } } }], []);
console.log('thin snap:', snapped ? 'OK' : 'BAD');
if (!snapped) fail++;
console.log(fail === 0 ? 'ALL LOGIC TESTS PASSED' : `FAILURES: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
