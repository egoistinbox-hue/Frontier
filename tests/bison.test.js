import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { footPose, solveLeg, motionPose, GAITS, groundSpeed, legReach } from '../bisonMotion.js';
import { makeRig, skinWeights, resetRig, LEG_REST, correctRestStance } from '../bisonRig.js';

const near = (a, b, epsilon = 0.0001) => assert.ok(Math.abs(a - b) < epsilon, `${a} != ${b}`);

test('walk is a four-beat lateral sequence with overlapping support and visible travel', () => {
  assert.deepEqual(GAITS.walk.phases, [0.25, 0.75, 0, 0.5]);
  assert.ok(GAITS.walk.stride >= 0.18);
  assert.ok(GAITS.walk.lift >= 0.06);
  for (let t = 0; t < 3; t += 0.05) {
    const grounded = [0, 1, 2, 3].filter(i => footPose('walk', t, i).grounded);
    assert.ok(grounded.length >= 2 && grounded.length <= 3, `${grounded.length} feet at ${t}`);
  }
  assert.ok(groundSpeed('walk', 2.75) > 0.6);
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

test('swing lifts continuously, reverses for backing, and returns to a planted foot', () => {
  const p = footPose('walk', GAITS.walk.period * 0.84, 2);
  assert.ok(p.y > 0 && !p.grounded);
  assert.equal(footPose('walk', 0, 2).y, 0);
  assert.equal(footPose('idle', 0, 0).y, 0);
  const forward = footPose('walk', GAITS.walk.period * 0.2, 2);
  const reverse = footPose('walk', GAITS.walk.period * 0.2, 2, 0, -1);
  near(forward.x, -reverse.x);
});

test('IK preserves the neutral pose and reaches moving targets without flipping joints', () => {
  for (const leg of LEG_REST) {
    const neutral = solveLeg(leg.hip, leg.knee, leg.ankle, leg.foot, leg.foot);
    near(neutral.upper, 0); near(neutral.lower, 0); near(neutral.ankle, 0); near(neutral.foot, 0);
    for (let t = 0; t < GAITS.walk.period; t += 0.04) {
      const p = footPose('walk', t, LEG_REST.indexOf(leg));
      const target = { x: leg.foot.x + p.x, y: leg.foot.y + p.y };
      const result = solveLeg(leg.hip, leg.knee, leg.ankle, leg.foot, target, 0, leg.front ? p.x * 0.20 : 0);
      assert.ok(Number.isFinite(result.upper) && Number.isFinite(result.lower) && Number.isFinite(result.ankle));
      near(result.joints[3].x, target.x, 0.002); near(result.joints[3].y, target.y, 0.002);
      if (leg.front) assert.ok(result.joints[1].x > result.joints[0].x - 0.02, 'front elbow must stay behind the shoulder');
      else assert.ok(result.joints[2].x > result.joints[1].x + 0.025, 'rear hock must stay behind the stifle');
    }
  }
});

test('grazing lowers the head and charge raises the tail', () => {
  assert.ok(motionPose('graze', 1).headPitch > 0.6);
  assert.ok(motionPose('charge', 1).tail > motionPose('idle', 1).tail);
});

test('the rig matches the mesh joints and keeps hoof coordinates separate from bones', async () => {
  const T = await import('three');
  const { makeRig } = await import('../bisonRig.js');
  const parent = new T.Group(), rig = makeRig(T, parent);
  parent.updateMatrixWorld(true);
  assert.equal(rig.bones.length, 27);
  for (const [index, limb] of rig.legs.entries()) {
    assert.deepEqual(limb.foot, LEG_REST[index].foot);
    assert.equal(limb.hoof.isBone, true); assert.equal(limb.ankleBone.isBone, true);
    for (const [bone, rest] of [[limb.upper, limb.hip], [limb.lower, limb.knee], [limb.ankleBone, limb.ankle], [limb.hoof, limb.foot]]) {
      const world = bone.getWorldPosition(new T.Vector3());
      near(world.x, rest.x); near(world.y, rest.y); near(world.z, rest.z);
    }
  }
  assert.ok(Math.abs(LEG_REST[0].foot.z) < 0.11, 'front hooves are under the front legs, not at the shoulder width');
  assert.ok(LEG_REST[2].ankle.x > 0.38, 'rear hock must follow the actual mesh, not the empty space forward of it');
  assert.ok(Math.abs(LEG_REST[2].hip.z) > Math.abs(LEG_REST[2].ankle.z), 'hind upper leg narrows toward the hock'); assert.equal(LEG_REST[2].ankle.z, LEG_REST[2].foot.z);
  assert.ok(legReach(LEG_REST[0].hip, LEG_REST[0].knee, LEG_REST[0].ankle, LEG_REST[0].foot) > 0.33);
  assert.ok(LEG_REST[0].knee.x > -0.065 && LEG_REST[0].knee.x < -0.045, 'front elbow lies in the measured cross section, behind its furry center');
  rig.legs[0].upper.position.x += 0.1; resetRig(rig); near(rig.legs[0].upper.position.x, -0.02);
});

test('actual hoof and hock vertices are fully driven by the matching bones', async () => {
  const T = await import('three');
  const rig = makeRig(T, new T.Group());
  const positions = new Float32Array([0.08, 0.25, 0.15, -0.09, 0.02, -0.09, 0.34, 0.02, 0.16, -0.05, 0.10, 0.10, 0.40, 0.20, 0.11, -0.43, 0.45, 0, 0.48, 0.34, 0]);
  const skin = skinWeights(positions, rig);
  const names = (i) => [...skin.indices.slice(i * 4, i * 4 + 4)].filter((_, j) => skin.weights[i * 4 + j] > 0).map(j => rig.bones[j].name);
  const weight = (i, name) => { const j = [...skin.indices.slice(i * 4, i * 4 + 4)].indexOf(rig.index[name]); return j < 0 ? 0 : skin.weights[i * 4 + j]; };
  assert.ok(!names(0).some(n => n.includes('Lower') || n.includes('Upper') || n.includes('Foot') || n.includes('Ankle')));
  assert.ok(weight(1, 'frontLeftFoot') > 0.9);
  assert.ok(weight(2, 'rearRightFoot') > 0.9);
  assert.ok(weight(3, 'frontRightAnkle') > 0.9);
  assert.ok(weight(4, 'rearRightAnkle') > 0.9);
  assert.equal(names(5)[0], 'head');
  assert.ok(names(6).some(n => n.startsWith('tail')));
  for (let i = 0; i < positions.length / 3; i++) assert.ok(Math.abs([...skin.weights.slice(i * 4, i * 4 + 4)].reduce((a, b) => a + b, 0) - 1) < 0.0001);
});

test('hind stance correction removes outward flare without moving the front feet or body', () => {
  const positions = new Float32Array([0.34, 0.00, 0.17, 0.40, 0.20, 0.11, -0.09, 0.02, -0.09, 0.08, 0.25, 0.15]);
  correctRestStance(positions);
  near(positions[2], 0.11); near(positions[5], 0.11); near(positions[8], -0.09); near(positions[11], 0.15);
});

test('walk IK is continuous through swing and absorbs reach without moving the hoof target', () => {
  for (const [index, leg] of LEG_REST.entries()) {
    let previous;
    for (let t = 0; t < GAITS.walk.period; t += 0.01) {
      const pose = footPose('walk', t, index);
      const target = { x: leg.foot.x + pose.x, y: leg.foot.y + pose.y };
      const result = solveLeg(leg.hip, leg.knee, leg.ankle, leg.foot, target, pose.grounded ? 0 : -0.18 * pose.swing, leg.front ? pose.x * 0.20 : 0);
      near(result.joints[3].x, target.x, 0.002); near(result.joints[3].y, target.y, 0.002);
      assert.ok(Math.hypot(result.shift.x, result.shift.y) < 0.04, `${leg.name} root shift stays local`);
      if (previous) assert.ok(Math.max(Math.abs(result.upper - previous.upper), Math.abs(result.lower - previous.lower)) < 0.12, `${leg.name} must not flip at full reach`);
      previous = result;
    }
  }
});

test('optimized mesh hooves and hocks match the rig and are fully skinned to the right bones', async () => {
  const T = await import('three');
  const binary = readFileSync(new URL('../bison.bin', import.meta.url));
  const count = binary.readUInt32LE(0);
  const positions = new Float32Array(binary.buffer, binary.byteOffset + 8, count * 3);
  correctRestStance(positions);
  const rig = makeRig(T, new T.Group()), skin = skinWeights(positions, rig);
  const regions = [
    ['frontLeft', -0.15, -0.04, 0, 0.04, -1, 'Foot', 0.08], ['frontRight', -0.15, -0.04, 0, 0.04, 1, 'Foot', 0.08],
    ['rearLeft', 0.28, 0.40, 0, 0.04, -1, 'Foot', 0.11], ['rearRight', 0.28, 0.40, 0, 0.04, 1, 'Foot', 0.11],
    ['rearLeft', 0.35, 0.43, 0.18, 0.22, -1, 'Ankle', 0.11], ['rearRight', 0.35, 0.43, 0.18, 0.22, 1, 'Ankle', 0.11],
  ];
  for (const [leg, x0, x1, y0, y1, side, bone, center] of regions) {
    let samples = 0, driven = 0; const lateral = [];
    for (let j = 0; j < count; j++) {
      const x = positions[j * 3], y = positions[j * 3 + 1], z = positions[j * 3 + 2];
      if (x < x0 || x > x1 || y < y0 || y > y1 || z * side < 0.05) continue;
      samples++; lateral.push(Math.abs(z));
      for (let k = 0; k < 4; k++) if (skin.indices[j * 4 + k] === rig.index[leg + bone] && skin.weights[j * 4 + k] > 0.5) driven++;
    }
    lateral.sort((a, b) => a - b);
    assert.ok(samples > 50 && driven / samples > 0.95, `${leg} ${bone} must drive the actual mesh`);
    assert.ok(Math.abs(lateral[Math.floor(lateral.length / 2)] - center) < 0.015, `${leg} ${bone} center must match the measured stance`);
  }
});

test('planted foot velocity cancels Drive translation at each gait speed', () => {
  for (const gait of ['walk', 'trot', 'gallop', 'charge']) {
    const config = GAITS[gait], scale = 2.75, dt = 0.001;
    const time = (0.25 - config.phases[0]) * config.period;
    const a = footPose(gait, time, 0), b = footPose(gait, time + dt, 0);
    assert.ok(a.grounded && b.grounded);
    near((b.x - a.x) / dt * scale, groundSpeed(gait, scale), 0.0001);
  }
});
