import { smooth, clamp, mix } from './bisonMotion.js';

export const LEG_REST = [
  { name: 'frontLeft', side: -1, front: true, hip: { x: -0.10, y: 0.39, z: -0.155 }, knee: { x: -0.065, y: 0.21, z: -0.17 }, foot: { x: -0.10, y: 0.065, z: -0.17 } },
  { name: 'frontRight', side: 1, front: true, hip: { x: -0.10, y: 0.39, z: 0.155 }, knee: { x: -0.065, y: 0.21, z: 0.17 }, foot: { x: -0.10, y: 0.065, z: 0.17 } },
  { name: 'rearLeft', side: -1, front: false, hip: { x: 0.33, y: 0.36, z: -0.145 }, knee: { x: 0.29, y: 0.20, z: -0.155 }, foot: { x: 0.34, y: 0.065, z: -0.16 } },
  { name: 'rearRight', side: 1, front: false, hip: { x: 0.33, y: 0.36, z: 0.145 }, knee: { x: 0.29, y: 0.20, z: 0.155 }, foot: { x: 0.34, y: 0.065, z: 0.16 } },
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
    const foot = bone(`${leg.name}Foot`, lower, leg.foot.x - leg.knee.x, leg.foot.y - leg.knee.y, leg.foot.z - leg.knee.z);
    return { ...leg, upper, lower, hoof: foot };
  });
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const skeleton = new T.Skeleton(bones);
  return { bones, byName, index, skeleton, root, pelvis, chest, neck, head, jaw, earLeft, earRight, tail1, tail2, tail3, legs };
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
    const distance = Math.abs(x - leg.hip.x);
    const legMask = (1 - smooth(0.30, 0.43, y)) * smooth(0.085, 0.14, Math.abs(z)) * (1 - smooth(0.08, 0.17, distance));
    if (legMask > 0) {
      for (const key of influence.keys()) influence.set(key, influence.get(key) * (1 - legMask));
      const foot = 1 - smooth(0.055, 0.11, y), upper = smooth(0.19, 0.28, y);
      const lower = 1 - foot - upper;
      add(`${leg.name}Foot`, legMask * foot);
      add(`${leg.name}Lower`, legMask * lower);
      add(`${leg.name}Upper`, legMask * upper);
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
}
