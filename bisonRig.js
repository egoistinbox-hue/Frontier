import { smooth, clamp } from './bisonMotion.js?v=55';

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
  const chest = bone('chest', root, -0.08, 0.45, 0);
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
    const upper = bone(`${leg.name}Upper`, parentBone, leg.hip.x - parentBone.position.x, leg.hip.y - parentBone.position.y, leg.hip.z);
    const lower = bone(`${leg.name}Lower`, upper, leg.knee.x - leg.hip.x, leg.knee.y - leg.hip.y, leg.knee.z - leg.hip.z);
    const ankleBone = bone(`${leg.name}Ankle`, lower, leg.ankle.x - leg.knee.x, leg.ankle.y - leg.knee.y, leg.ankle.z - leg.knee.z);
    const hoof = bone(`${leg.name}Foot`, ankleBone, leg.foot.x - leg.ankle.x, leg.foot.y - leg.ankle.y, leg.foot.z - leg.ankle.z);
    return { ...leg, upper, lower, ankleBone, hoof };
  });
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const skeleton = new T.Skeleton(bones);
  return { bones, byName, index, skeleton, root, pelvis, chest, neck, head, jaw, earLeft, earRight, tail1, tail2, tail3, legs };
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

function legRegion(x, y, z, leg) {
  const nearest = closestSegment(x, y, leg);
  const inner = y < 0.22 ? (leg.front ? 0.07 : 0.055) : (leg.front ? 0.10 : 0.11);
  const outer = y < 0.22 ? (leg.front ? 0.13 : 0.11) : (leg.front ? 0.17 : 0.19);
  const longitudinal = 1 - smooth(inner, outer, nearest.distance);
  const lateral = smooth(0.035, 0.065, Math.abs(z));
  const vertical = 1 - smooth(0.31, 0.43, y);
  const inLegRange = leg.front ? x < 0.055 : x > 0.19;
  return { nearest, mask: inLegRange ? longitudinal * lateral * vertical : 0 };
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
    const leg = LEG_REST[z < 0 ? 2 : 3], mask = legRegion(x, y, z, leg).mask;
    if (mask) positions[n * 3 + 2] += (z < 0 ? -1 : 1) * (rearTarget(y) - rearCenter(y)) * mask;
  }
  return positions;
}

export function skinWeights(positions, rig) {
  const count = positions.length / 3, indices = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  const i = rig.index;
  for (let n = 0; n < count; n++) {
    const x = positions[n * 3], y = positions[n * 3 + 1], z = positions[n * 3 + 2];
    const influence = new Map();
    const add = (name, weight) => { if (weight > 0.0001) influence.set(i[name], (influence.get(i[name]) || 0) + weight); };
    const chest = 1 - smooth(-0.04, 0.18, x), pelvis = smooth(0.10, 0.30, x);
    const head = 1 - smooth(-0.34, -0.20, x);
    const neck = (1 - head) * (1 - smooth(-0.18, -0.04, x));
    const body = 1 - head - neck;
    add('root', body * (1 - chest - pelvis));
    add('chest', body * chest);
    add('pelvis', body * pelvis);
    add('neck', neck);
    add('head', head);
    if (head > 0) {
      const jaw = (1 - smooth(-0.42, -0.33, x)) * (1 - smooth(0.34, 0.39, y)) * smooth(0.27, 0.31, y) * (1 - smooth(0.04, 0.08, Math.abs(z)));
      if (jaw > 0) { influence.set(i.head, (influence.get(i.head) || 0) - head * jaw); add('jaw', head * jaw); }
      const ear = smooth(-0.34, -0.28, x) * (1 - smooth(-0.25, -0.20, x)) * smooth(0.47, 0.50, y) * (1 - smooth(0.54, 0.57, y)) * smooth(0.075, 0.10, Math.abs(z)) * (1 - smooth(0.13, 0.15, Math.abs(z)));
      if (ear > 0) { influence.set(i.head, (influence.get(i.head) || 0) - head * ear); add(z < 0 ? 'earLeft' : 'earRight', head * ear); }
    }
    const side = z < 0 ? 0 : 1;
    const front = x < 0.12;
    const leg = LEG_REST[front ? side : 2 + side];
    const { nearest, mask: legMask } = legRegion(x, y, z, leg);
    if (legMask > 0) {
      for (const key of influence.keys()) influence.set(key, influence.get(key) * (1 - legMask));
      const names = ['Upper', 'Lower', 'Ankle', 'Foot'];
      const blend = smooth(0.12, 0.88, nearest.t);
      add(`${leg.name}${names[nearest.segment]}`, legMask * (1 - blend));
      add(`${leg.name}${names[nearest.segment + 1]}`, legMask * blend);
    }
    const tail = smooth(0.38, 0.47, x) * (1 - smooth(0.39, 0.49, y)) * (1 - smooth(0.045, 0.095, Math.abs(z)));
    if (tail > 0) {
      for (const key of influence.keys()) influence.set(key, influence.get(key) * (1 - tail));
      const progress = clamp((x - 0.40) / 0.10) * 2;
      const first = 1 - smooth(0, 1, progress), second = Math.min(smooth(0, 1, progress), 1 - smooth(1, 2, progress));
      const third = smooth(1, 2, progress);
      add('tail1', tail * first); add('tail2', tail * second); add('tail3', tail * third);
    }
    const sorted = [...influence].filter(([, w]) => w > 0.00001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = sorted.reduce((s, [, w]) => s + w, 0) || 1;
    for (let k = 0; k < 4; k++) {
      indices[n * 4 + k] = sorted[k]?.[0] ?? 0;
      weights[n * 4 + k] = sorted[k]?.[1] / sum || 0;
    }
  }
  return { indices, weights };
}

export function resetRig(rig) {
  for (const bone of rig.bones) { bone.rotation.set(0, 0, 0); bone.scale.set(1, 1, 1); }
  rig.root.position.set(0, 0, 0);
  rig.chest.position.set(-0.08, 0.45, 0);
  rig.neck.position.set(-0.14, 0.03, 0);
  rig.head.position.set(-0.12, -0.02, 0);
  rig.jaw.position.set(-0.06, -0.09, 0);
  for (const leg of rig.legs) {
    const parent = leg.front ? rig.chest : rig.pelvis;
    leg.upper.position.set(leg.hip.x - parent.position.x, leg.hip.y - parent.position.y, leg.hip.z);
  }
}
