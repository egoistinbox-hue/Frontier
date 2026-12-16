import test from 'node:test';
import assert from 'node:assert/strict';
import { footPose, solveLeg, motionPose, GAITS } from '../bisonMotion.js';

const leg = { hip: { x: -0.1, y: 0.39 }, knee: { x: -0.065, y: 0.21 }, foot: { x: -0.1, y: 0.065 } };
test('walk is a four-beat lateral sequence with overlapping support', () => {
  assert.deepEqual(GAITS.walk.phases, [0.25, 0.75, 0, 0.5]);
  for (let t = 0; t < 3; t += 0.05) {
    const grounded = [0, 1, 2, 3].filter(i => footPose('walk', t, i).grounded);
    assert.ok(grounded.length >= 2, `${grounded.length} feet at ${t}`);
  }
});
test('trot pairs diagonals and gallop staggers the hind and fore pairs', () => {
  assert.equal(GAITS.trot.phases[0], GAITS.trot.phases[3]);
  assert.equal(GAITS.trot.phases[1], GAITS.trot.phases[2]);
  assert.notEqual(GAITS.gallop.phases[0], GAITS.gallop.phases[1]);
  assert.notEqual(GAITS.gallop.phases[2], GAITS.gallop.phases[3]);
  for (const gait of ['trot', 'gallop', 'charge']) {
    let airborne = false;
    for (let t = 0; t < GAITS[gait].period; t += 0.005) {
      if ([0, 1, 2, 3].every(i => !footPose(gait, t, i).grounded)) airborne = true;
    }
    assert.ok(airborne, `${gait} must include suspension`);
  }
});
test('swing lifts continuously and returns to a planted foot', () => {
  const p = footPose('walk', GAITS.walk.period * 0.84, 2);
  assert.ok(p.y > 0 && !p.grounded);
  assert.equal(footPose('walk', 0, 2).y, 0);
  assert.equal(footPose('idle', 0, 0).y, 0);
});
test('IK preserves the neutral pose and bends each limb in the correct direction', () => {
  const neutral = solveLeg(leg.hip, leg.knee, leg.foot, leg.foot, 1);
  assert.ok(Math.abs(neutral.upper) < 1e-4 && Math.abs(neutral.lower) < 1e-4);
  const moving = solveLeg(leg.hip, leg.knee, leg.foot, { x: -0.17, y: 0.14 }, 1);
  assert.ok(Number.isFinite(moving.upper) && Number.isFinite(moving.lower));
  assert.ok(Math.abs(moving.upper) > 0.05);
});
test('grazing lowers the head and charge raises the tail', () => {
  assert.ok(motionPose('graze', 1).headPitch > 0.6);
  assert.ok(motionPose('charge', 1).tail > motionPose('idle', 1).tail);
});

test('the rig keeps rest coordinates separate from hoof bones', async () => {
  const T = await import('three');
  const { makeRig, LEG_REST } = await import('../bisonRig.js');
  const rig = makeRig(T, new T.Group());
  assert.equal(rig.bones.length, 23);
  rig.legs.forEach((limb, index) => {
    assert.deepEqual(limb.foot, LEG_REST[index].foot);
    assert.equal(limb.hoof.isBone, true);
    const pose = solveLeg(limb.hip, limb.knee, limb.foot, limb.foot, limb.front ? 1 : -1);
    assert.ok(Number.isFinite(pose.upper) && Number.isFinite(pose.lower));
  });
});

test('skin weights stay normalized and separate the body from hooves and tail', async () => {
  const T = await import('three');
  const { makeRig, skinWeights } = await import('../bisonRig.js');
  const rig = makeRig(T, new T.Group());
  const positions = new Float32Array([0.08, 0.25, 0.15, -0.1, 0.065, -0.17, 0.34, 0.065, 0.16, -0.43, 0.45, 0, 0.48, 0.34, 0]);
  const skin = skinWeights(positions, rig);
  const names = (i) => [...skin.indices.slice(i * 4, i * 4 + 4)].filter((_, j) => skin.weights[i * 4 + j] > 0).map(j => rig.bones[j].name);
  assert.ok(!names(0).some(n => n.includes('Lower') || n.includes('Upper') || n.includes('Foot')));
  assert.equal(names(1)[0], 'frontLeftFoot');
  assert.equal(names(2)[0], 'rearRightFoot');
  assert.equal(names(3)[0], 'head');
  assert.ok(names(4).some(n => n.startsWith('tail')));
  for (let i = 0; i < positions.length / 3; i++) assert.ok(Math.abs([...skin.weights.slice(i * 4, i * 4 + 4)].reduce((a, b) => a + b, 0) - 1) < 0.0001);
});
