import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { footPose, solveLeg, motionPose, GAITS, groundSpeed, legReach, legFlex, driveStep, steeringPose } from '../bisonMotion.js';
import { makeRig, skinWeights, resetRig, applyBodyPose, LEG_REST, correctRestStance, correctUnderChest, correctRestNormals } from '../bisonRig.js';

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
  assert.equal(rig.bones.length, 28);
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
  const positions = new Float32Array([0.08, 0.25, 0.15, -0.09, 0.02, -0.09, 0.34, 0.02, 0.16, -0.05, 0.10, 0.10, 0.40, 0.20, 0.11, -0.43, 0.45, 0, 0.48, 0.34, 0, 0.34, 0.08, 0.11, -0.18, 0.25, 0.13, 0.015, 0.22, 0.10]);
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
  assert.ok(weight(7, 'rearRightFoot') + weight(7, 'rearRightAnkle') > 0.99, 'distal hind leg must not inherit pelvis');
  assert.ok(weight(8, 'chest') > 0.8, 'hanging chest fur must not inherit the foreleg');
  assert.ok(weight(9, 'chest') + weight(9, 'spine') > 0.95, 'belly underside must not inherit the foreleg');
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
    const time = (config.stance * 0.5 - config.phases[0]) * config.period;
    const a = footPose(gait, time, 0), b = footPose(gait, time + dt, 0);
    assert.ok(a.grounded && b.grounded);
    near((b.x - a.x) / dt * scale, groundSpeed(gait, scale), 0.0001);
  }
});


test('gallop and charge have a transverse sequence and two clear suspension windows', () => {
  for (const gait of ['gallop', 'charge']) {
    const c = GAITS[gait];
    assert.deepEqual(c.phases, [0.52, 0.40, 0, 0.88]);
    for (const phase of [0.42, 0.92]) {
      const feet = [0, 1, 2, 3].map(i => footPose(gait, phase * c.period, i));
      assert.ok(feet.every(p => !p.grounded && p.y > 0.065), `${gait} suspension at ${phase}`);
    }
    const hind = [0, 1, 2, 3].map(i => footPose(gait, 0.20 * c.period, i));
    assert.deepEqual(hind.map(p => p.grounded), [false, false, true, true]);
    const front = [0, 1, 2, 3].map(i => footPose(gait, 0.66 * c.period, i));
    assert.deepEqual(front.map(p => p.grounded), [true, true, false, false]);
  }
});

test('Drive steers along an arc, reverses steering, and does not pivot at rest', () => {
  let state = { speed: 0, steer: 0, heading: 0, direction: 1 };
  const still = driveStep(state, { forward: 0, turn: 1, fast: false }, 0.1, 2.75);
  near(still.heading, 0); near(still.dx, 0); near(still.dz, 0);
  for (let i = 0; i < 120; i++) state = driveStep(state, { forward: 1, turn: 1, fast: false }, 1 / 60, 2.75);
  assert.ok(state.heading > 0.6 && state.speed > 0.6 && state.dx < 0 && state.dz > 0);
  const reverse = driveStep({ speed: -0.5, steer: 1, heading: 0, direction: -1 }, { forward: -1, turn: 1, fast: false }, 0.1, 2.75);
  assert.ok(reverse.heading < 0 && reverse.dx > 0 && reverse.dz > 0);
  const left = steeringPose(1), right = steeringPose(-1);
  assert.ok(left.head > 0 && left.neck > 0 && left.chest > 0 && left.pelvis < 0);
  near(left.head, -right.head); near(left.chest, -right.chest);
});

test('baked hand paint is normalized, matches regeneration, and does not bleed across the rear limbs', async () => {
  const T = await import('three');
  const { encodeWeights, decodeWeights } = await import('../bisonPaint.js');
  const binary = readFileSync(new URL('../bison.bin', import.meta.url)), count = binary.readUInt32LE(0), indexCount = binary.readUInt32LE(4);
  const positions = new Float32Array(binary.buffer, binary.byteOffset + 8, count * 3), indices = new Uint32Array(binary.buffer, binary.byteOffset + 8 + count * 32, indexCount);
  correctRestStance(positions);
  const rig = makeRig(T, new T.Group()), skin = skinWeights(positions, rig, indices);
  const baked = readFileSync(new URL('../bison.weights', import.meta.url));
  const decoded = decodeWeights(baked.buffer.slice(baked.byteOffset, baked.byteOffset + baked.byteLength), count, rig.bones.length);
  assert.deepEqual(Buffer.from(encodeWeights(skin, count, rig.bones.length)), baked);
  let fur = 0;
  for (let j = 0; j < count; j++) {
    const sum = [...decoded.weights.slice(j * 4, j * 4 + 4)].reduce((a, b) => a + b, 0); near(sum, 1, 0.00001);
    if (positions[j * 3] > -0.10 && positions[j * 3] < -0.04 && positions[j * 3 + 1] > 0.20 && positions[j * 3 + 1] < 0.25 && positions[j * 3 + 2] < -0.145) {
      fur++; for (let k = 0; k < 4; k++) if (decoded.weights[j * 4 + k] > 0.01) assert.ok(!rig.bones[decoded.indices[j * 4 + k]].name.startsWith('frontLeft'), 'hanging fur must not follow the foreleg');
    }
    if (positions[j * 3] > 0.28 && positions[j * 3] < 0.43 && positions[j * 3 + 1] > 0.045 && positions[j * 3 + 1] < 0.15 && Math.abs(positions[j * 3 + 2]) > 0.075) {
      const side = positions[j * 3 + 2] < 0 ? 'rearLeft' : 'rearRight'; let total = 0;
      for (let k = 0; k < 4; k++) if (rig.bones[decoded.indices[j * 4 + k]].name.startsWith(side)) total += decoded.weights[j * 4 + k];
      assert.ok(total > 0.98, 'distal hind vertices must not inherit pelvis or root');
    }
    if (positions[j * 3] > 0.20 && positions[j * 3 + 1] < 0.30 && positions[j * 3 + 2] < -0.08) {
      for (let k = 0; k < 4; k++) if (decoded.weights[j * 4 + k] > 0.01) assert.ok(!rig.bones[decoded.indices[j * 4 + k]].name.startsWith('rearRight'), 'opposite rear leg influence');
    }
  }
  assert.ok(fur > 20, 'actual hanging chest fur must be covered');
});

test('muscle shape keys have smooth normals and drivers respond to flex and loading', async () => {
  const { SHAPE_NAMES, makeShapeKeys, muscleDrivers } = await import('../bisonShapes.js');
  const p = new Float32Array([-0.10, 0.33, 0.13, -0.06, 0.33, 0.13, -0.10, 0.37, 0.13, 0.30, 0.32, 0.13, 0.34, 0.32, 0.13, 0.30, 0.36, 0.13]);
  const shapes = makeShapeKeys(p, new Uint32Array([0, 1, 2, 3, 4, 5]));
  assert.deepEqual(shapes.map(s => s.name), SHAPE_NAMES);
  assert.ok(shapes[1].data[2] > 0 && shapes[3].data[11] > 0);
  assert.ok(shapes.every(s => s.normal.length === p.length && s.normal.every(Number.isFinite)));
  const idle = muscleDrivers('idle', Array.from({ length: 4 }, () => ({ swing: 0, load: 0, upper: 0, lower: 0, ankle: 0 })), 0);
  assert.ok(idle.every(v => v === 0));
  const loaded = muscleDrivers('gallop', [{ swing: 0, load: 1, upper: 0.1, lower: 0, ankle: 0 }, { swing: 0, load: 0, upper: 0, lower: 0, ankle: 0 }, { swing: 0, load: 1, upper: 0, lower: 0.2, ankle: 0 }, { swing: 1, load: 0, upper: 0, lower: 0.4, ankle: 0.5 }], 0.7);
  assert.ok(loaded[0] > 0.4 && loaded[2] > 0.6 && loaded[3] > 0.4 && loaded[5] > 0.4 && loaded[6] === 0.7);
});


test('fast IK preserves rear hock direction and reaches every hoof target', () => {
  for (const gait of ['gallop', 'charge']) for (const [i, leg] of LEG_REST.entries()) {
    let previous;
    for (let t = 0; t < GAITS[gait].period; t += 0.01) {
      const p = footPose(gait, t, i), flex = legFlex(gait, i, p) + (p.grounded ? (leg.front ? -0.08 : 0.08) * Math.sin(p.phase / GAITS[gait].stance * Math.PI) : 0);
      const target = { x: leg.foot.x + p.x, y: leg.foot.y + p.y };
      const result = solveLeg(leg.hip, leg.knee, leg.ankle, leg.foot, target, flex, leg.front ? p.x * 0.20 : p.x * 0.06, 0.95);
      near(result.joints[3].x, target.x, 0.002); near(result.joints[3].y, target.y, 0.002);
      if (!leg.front) assert.ok(result.joints[2].x > result.joints[1].x + 0.05, 'rear hock must stay behind the stifle');
      if (previous) assert.ok(Math.max(Math.abs(result.upper - previous.upper), Math.abs(result.lower - previous.lower), Math.abs(result.ankle - previous.ankle)) < 0.45, `${gait} ${leg.name} must not flip`);
      previous = result;
    }
  }
});


test('rest corrections keep normals unit length and leave the head and hooves untouched', () => {
  const binary = readFileSync(new URL('../bison.bin', import.meta.url)), count = binary.readUInt32LE(0), indexCount = binary.readUInt32LE(4);
  const positions = new Float32Array(binary.buffer, binary.byteOffset + 8, count * 3), normals = new Float32Array(binary.buffer, binary.byteOffset + 8 + count * 12, count * 3), indices = new Uint32Array(binary.buffer, binary.byteOffset + 8 + count * 32, indexCount);
  const original = positions.slice(), before = normals.slice(); correctRestStance(positions); correctRestNormals(original, positions, normals, indices);
  let changed = 0, underside = 0;
  for (let j = 0; j < count; j++) {
    const x = positions[j * 3], y = positions[j * 3 + 1], z = positions[j * 3 + 2], ox = original[j * 3], oy = original[j * 3 + 1], oz = original[j * 3 + 2];
    const delta = Math.hypot(normals[j * 3] - before[j * 3], normals[j * 3 + 1] - before[j * 3 + 1], normals[j * 3 + 2] - before[j * 3 + 2]);
    near(Math.hypot(normals[j * 3], normals[j * 3 + 1], normals[j * 3 + 2]), 1, 0.0001);
    if (x < -0.15 || (x < -0.07 && y < 0.06)) assert.ok(delta < 0.00001, 'head and front hoof normals must not change');
    if (ox > -0.035 && ox < 0.005 && oy > 0.11 && oy < 0.20 && Math.abs(oz) > 0.08 && Math.abs(oz) < 0.105) { underside++; assert.ok(normals[j * 3 + 2] * Math.sign(oz) > 0, 'underside normals must face outward'); }
    if (delta > 0.00001) changed++;
    if (x > 0.19) assert.ok(delta < 0.6, 'rear normal correction must stay smooth');
  }
  assert.ok(changed > 1000, 'corrected surfaces must update their normals');
  assert.ok(underside > 100, 'the source underside artifact must be covered');
});

test('underside source flaps are rounded without moving hooves or the center chest', () => {
  const positions = new Float32Array([-0.02, 0.12, 0.09, -0.02, 0.12, -0.09, -0.09, 0.035, 0.08, -0.02, 0.12, 0, 0.08, 0.22, 0.10]);
  const before = positions.slice(); correctUnderChest(positions);
  assert.ok(positions[0] < before[0] - 0.015 && positions[1] > before[1] + 0.035, 'outer flap must tuck toward the foreleg and rise');
  assert.ok(positions[3] < before[3] - 0.015 && positions[4] > before[4] + 0.035, 'both sides must be corrected');
  for (const j of [2, 3, 4]) for (let k = 0; k < 3; k++) near(positions[j * 3 + k], before[j * 3 + k]);
});

test('gallop body, spine, neck and head move on distinct stride beats', () => {
  for (const gait of ['gallop', 'charge']) {
    const c = GAITS[gait], samples = Array.from({ length: 100 }, (_, j) => motionPose(gait, j * c.period / 100));
    const range = key => Math.max(...samples.map(p => p[key])) - Math.min(...samples.map(p => p[key]));
    assert.ok(range('bob') > 0.075 && range('pitch') > 0.20 && range('surge') > 0.05, `${gait} body must visibly move`);
    assert.ok(range('spine') > 1.4 && range('neckPitch') > 0.10 && range('headPitch') > 0.18, `${gait} body and head must not be rigid`);
    const impact = motionPose(gait, c.period * 0.10), front = motionPose(gait, c.period * 0.60), gathered = motionPose(gait, c.period * 0.42), extended = motionPose(gait, c.period * 0.92);
    assert.ok(front.pitch > impact.pitch + 0.15 && front.headPitch > impact.headPitch + 0.10, 'front impact must settle the head after the hind beat');
    assert.ok(gathered.bob > impact.bob + 0.05 && extended.bob > impact.bob + 0.05, 'body must rise in both suspension windows');
    assert.ok(gathered.spine > 0.5 && extended.spine < -0.5, 'spine must gather and extend');
    near(motionPose(gait, c.period * 0.30, -1).surge, -motionPose(gait, c.period * 0.30, 1).surge);
  }
});

test('moving body and head remain independent while grounded hooves reach their targets', async () => {
  const T = await import('three');
  for (const gait of ['walk', 'gallop', 'charge']) {
    const parent = new T.Group(), rig = makeRig(T, parent), head = [], roots = [];
    for (let j = 0; j < 100; j++) {
      const t = j * GAITS[gait].period / 100, pose = motionPose(gait, t);
      resetRig(rig); applyBodyPose(rig, pose, {}, gait, t); parent.updateMatrixWorld(true);
      head.push(rig.head.getWorldPosition(new T.Vector3()).y); roots.push(rig.root.position.x);
      for (const [i, leg] of rig.legs.entries()) {
        const p = footPose(gait, t, i), parentBone = leg.front ? rig.chest : rig.pelvis, rest = leg.front ? rig.rest.chest : rig.rest.pelvis;
        const local = point => ({ x: point.x - rest.x, y: point.y - rest.y, z: point.z - rest.z });
        const target = parentBone.worldToLocal(new T.Vector3(leg.foot.x + p.x, leg.foot.y + p.y, leg.foot.z));
        const load = p.grounded ? Math.sin(p.phase / GAITS[gait].stance * Math.PI) : 0;
        const fast = gait === 'gallop' || gait === 'charge', flex = legFlex(gait, i, p) + (leg.front ? -0.08 : 0.08) * (fast ? load : 0);
        const angles = solveLeg(local(leg.hip), local(leg.knee), local(leg.ankle), local(leg.foot), target, flex, leg.front ? p.x * 0.20 : fast ? p.x * 0.06 : 0, fast ? 0.95 : 0.985);
        near(angles.joints[3].x, target.x, 0.002); near(angles.joints[3].y, target.y, 0.002);
        if (p.grounded) assert.ok(Math.hypot(angles.shift.x, angles.shift.y) < 0.075, `${gait} grounded hip shift stays local`);
      }
    }
    const range = values => Math.max(...values) - Math.min(...values);
    assert.ok(range(head) > (gait === 'walk' ? 0.025 : 0.15), `${gait} head must move in world space`);
    if (gait !== 'walk') assert.ok(range(roots) > 0.05, `${gait} body must surge without moving planted targets`);
  }
});
