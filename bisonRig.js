import { smooth, clamp } from './bisonMotion.js?v=56';
import { paintWeights } from './bisonPaint.js?v=56';

// Rest joints were measured against the Drive mesh in model space (head is -X).
// Front: shoulder -> elbow -> carpus -> hoof. Rear: hip -> stifle -> hock -> hoof.
export const LEG_REST = [
  { name: 'frontLeft', side: -1, front: true, hip: { x: -0.10, y: 0.37, z: -0.14 }, knee: { x: -0.055, y: 0.22, z: -0.11 }, ankle: { x: -0.065, y: 0.10, z: -0.085 }, foot: { x: -0.09, y: 0.035, z: -0.08 } },
  { name: 'frontRight', side: 1, front: true, hip: { x: -0.10, y: 0.37, z: 0.14 }, knee: { x: -0.055, y: 0.22, z: 0.11 }, ankle: { x: -0.065, y: 0.10, z: 0.085 }, foot: { x: -0.09, y: 0.035, z: 0.08 } },
  { name: 'rearLeft', side: -1, front: false, hip: { x: 0.32, y: 0.38, z: -0.13 }, knee: { x: 0.27, y: 0.29, z: -0.13 }, ankle: { x: 0.40, y: 0.20, z: -0.11 }, foot: { x: 0.34, y: 0.035, z: -0.11 } },
  { name: 'rearRight', side: 1, front: false, hip: { x: 0.32, y: 0.38, z: 0.13 }, knee: { x: 0.27, y: 0.29, z: 0.13 }, ankle: { x: 0.40, y: 0.20, z: 0.11 }, foot: { x: 0.34, y: 0.035, z: 0.11 } },
];

export function makeRig(T, parent) {
  const bones = [], byName = {};
  function bone(name, p, x, y, z) {
    const b = new T.Bone(); b.name = name; b.position.set(x, y, z); (p || parent).add(b); bones.push(b); byName[name] = b; return b;
  }
  const root = bone('root', null, 0, 0, 0);
  const pelvis = bone('pelvis', root, 0.25, 0.40, 0);
  const spine = bone('spine', root, 0.08, 0.43, 0);
  const chest = bone('chest', spine, -0.16, 0.02, 0);
  const neck = bone('neck', chest, -0.14, 0.03, 0);
  const head = bone('head', neck, -0.12, -0.02, 0);
  const jaw = bone('jaw', head, -0.06, -0.09, 0);
  const earLeft = bone('earLeft', head, 0.04, 0.05, -0.09);
  const earRight = bone('earRight', head, 0.04, 0.05, 0.09);
  const tail1 = bone('tail1', pelvis, 0.14, 0.03, 0);
  const tail2 = bone('tail2', tail1, 0.05, -0.07, 0);
  const tail3 = bone('tail3', tail2, 0.04, -0.07, 0);
  const legs = LEG_REST.map((leg) => {
    const parentBone = leg.front ? chest : pelvis;
    const parentRest = leg.front ? { x: -0.08, y: 0.45 } : { x: 0.25, y: 0.40 };
    const upper = bone(`${leg.name}Upper`, parentBone, leg.hip.x - parentRest.x, leg.hip.y - parentRest.y, leg.hip.z);
    const lower = bone(`${leg.name}Lower`, upper, leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y, leg.knee.z - leg.hip.z);
    const ankleBone = bone(`${leg.name}Ankle`, lower, leg.ankle.x - leg.knee.x, leg.ankle.y - leg.knee.y, leg.ankle.z - leg.knee.z);
    const hoof = bone(`${leg.name}Foot`, ankleBone, leg.foot.x - leg.ankle.x, leg.foot.y - leg.ankle.y, leg.foot.z - leg.ankle.z);
    return { ...leg, upper, lower, ankleBone, hoof };
  });
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const skeleton = new T.Skeleton(bones);
  return { bones, byName, index, skeleton, root, pelvis, spine, chest, neck, head, jaw, earLeft, earRight, tail1, tail2, tail3, legs, rest: { pelvis: { x: 0.25, y: 0.40, z: 0 }, spine: { x: 0.08, y: 0.43, z: 0 }, chest: { x: -0.08, y: 0.45, z: 0 } } };
}

function closestSegment(x, y, leg) {
  const points = [leg.hip, leg.knee, leg.ankle, leg.foot];
  let distance = Infinity, segment = 0, t = 0;
  for (let j = 0; j < 3; j++) {
    const a = points[j], b = points[j + 1], dx = b.x - a.x, dy = b.y - a.y;
    const fraction = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy));
    const d = Math.hypot(x - a.x - dx * fraction, y - a.y - dy * fraction);
    if (d < distance) { distance = d; segment = j; t = fraction; }
  }
  return { distance, segment, t };
}

// Rest-stance geometry mask only; skin influence is painted separately below.
function stanceMask(x, y, z, leg) {
  const nearest = closestSegment(x, y, leg);
  const height = smooth(0.18, 0.28, y);
  const inner = leg.front ? 0.07 + 0.03 * height : 0.055 + 0.055 * height;
  const outer = leg.front ? 0.13 + 0.04 * height : 0.11 + 0.08 * height;
  const longitudinal = 1 - smooth(inner, outer, nearest.distance);
  const lateral = smooth(0.035, 0.065, Math.abs(z));
  const vertical = 1 - smooth(0.31, 0.43, y);
  const inLegRange = leg.front ? 1 - smooth(0.025, 0.095, x) : smooth(0.19, 0.25, x);
  return { nearest, mask: longitudinal * lateral * vertical * inLegRange };
}

// The source mesh's hind hooves flare out from the hocks. Correct only the hind
// limb vertices under the hocks (±0.11); preserve their width and all X/Y data.
const rearCenters = [[0, 0.17], [0.05, 0.15], [0.10, 0.135], [0.15, 0.115], [0.20, 0.11], [0.25, 0.10], [0.30, 0.12], [0.35, 0.13], [0.43, 0.13]];
function rearCenter(y) {
  for (let j = 1; j < rearCenters.length; j++) {
    if (y <= rearCenters[j][0]) {
      const a = rearCenters[j - 1], b = rearCenters[j], t = clamp((y - a[0]) / (b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return 0.13;
}
function rearTarget(y) { return y <= 0.20 ? 0.11 : 0.11 + 0.02 * clamp((y - 0.20) / 0.10); }
export function correctRestStance(positions) {
  for (let n = 0; n < positions.length / 3; n++) {
    const x = positions[n * 3], y = positions[n * 3 + 1], z = positions[n * 3 + 2];
    if (x < 0.19 || y > 0.43 || Math.abs(z) < 0.035) continue;
    const leg = LEG_REST[z < 0 ? 2 : 3], mask = stanceMask(x, y, z, leg).mask;
    if (mask) positions[n * 3 + 2] += (z < 0 ? -1 : 1) * (rearTarget(y) - rearCenter(y)) * mask;
  }
  return positions;
}

// Apply the geometric normal delta caused by the rest-stance correction while
// preserving the source's authored normals and UV-seam continuity.
export function correctRestNormals(original, positions, normals, triangles) {
  const count = positions.length / 3, changed = new Uint8Array(count), base = new Float32Array(count * 3), current = new Float32Array(count * 3), groups = new Map();
  let total = 0;
  for (let j = 0; j < count; j++) {
    changed[j] = Math.abs(original[j * 3 + 2] - positions[j * 3 + 2]) > 1e-7 ? 1 : 0; total += changed[j];
    const key = `${positions[j * 3].toFixed(6)},${positions[j * 3 + 1].toFixed(6)},${positions[j * 3 + 2].toFixed(6)}`;
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(j);
  }
  if (!total || !triangles) return normals;
  function face(a, b, c, p, out) {
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2], bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2], cx = p[c * 3], cy = p[c * 3 + 1], cz = p[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
  }
  const f = new Float32Array(3), g = new Float32Array(3);
  for (let j = 0; j < triangles.length; j += 3) {
    const a = triangles[j], b = triangles[j + 1], c = triangles[j + 2];
    face(a, b, c, original, f); face(a, b, c, positions, g);
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { base[v * 3 + k] += f[k]; current[v * 3 + k] += g[k]; }
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (let k = 0; k < 3; k++) {
      let a = 0, b = 0; for (const j of group) { a += base[j * 3 + k]; b += current[j * 3 + k]; }
      for (const j of group) { base[j * 3 + k] = a; current[j * 3 + k] = b; }
    }
  }
  for (let j = 0; j < count; j++) {
    const x = base[j * 3], y = base[j * 3 + 1], z = base[j * 3 + 2], nx = current[j * 3], ny = current[j * 3 + 1], nz = current[j * 3 + 2];
    const oldLength = Math.hypot(x, y, z), newLength = Math.hypot(nx, ny, nz);
    if (oldLength < 1e-12 || newLength < 1e-12) continue;
    const dx = nx / newLength - x / oldLength, dy = ny / newLength - y / oldLength, dz = nz / newLength - z / oldLength;
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 1e-12) continue;
    const ox = normals[j * 3] + dx, oy = normals[j * 3 + 1] + dy, oz = normals[j * 3 + 2] + dz, length = Math.hypot(ox, oy, oz);
    if (length > 1e-12) { normals[j * 3] = ox / length; normals[j * 3 + 1] = oy / length; normals[j * 3 + 2] = oz / length; }
  }
  return normals;
}

export function skinWeights(positions, rig, triangles) { return paintWeights(positions, rig, triangles); }

export function resetRig(rig) {
  for (const bone of rig.bones) { bone.rotation.set(0, 0, 0); bone.scale.set(1, 1, 1); }
  rig.root.position.set(0, 0, 0);
  rig.spine.position.set(0.08, 0.43, 0);
  rig.chest.position.set(-0.16, 0.02, 0);
  rig.neck.position.set(-0.14, 0.03, 0);
  rig.head.position.set(-0.12, -0.02, 0);
  rig.jaw.position.set(-0.06, -0.09, 0);
  for (const leg of rig.legs) {
    const parent = leg.front ? rig.rest.chest : rig.rest.pelvis;
    leg.upper.position.set(leg.hip.x - parent.x, leg.hip.y - parent.y, leg.hip.z);
  }
}
