const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export function smooth(a, b, x) { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = (v) => ((v % 1) + 1) % 1;
const angle = (v) => Math.atan2(Math.sin(v), Math.cos(v));

export const GAITS = {
  idle:   { stance: 1, stride: 0, lift: 0, period: 1.6, bob: 0, phases: [0, 0, 0, 0] },
  walk:   { stance: 0.64, stride: 0.22, lift: 0.060, period: 1.30, bob: 0.014, phases: [0.25, 0.75, 0, 0.5] },
  trot:   { stance: 0.46, stride: 0.21, lift: 0.105, period: 0.82, bob: 0.032, phases: [0, 0.5, 0.5, 0] },
  gallop: { stance: 0.25, stride: 0.28, lift: 0.16, frontLift: 0.18, rearLift: 0.15, period: 0.72, bob: 0.10, phases: [0.52, 0.40, 0, 0.88] },
  charge: { stance: 0.24, stride: 0.31, lift: 0.18, frontLift: 0.20, rearLift: 0.17, period: 0.68, bob: 0.115, phases: [0.52, 0.40, 0, 0.88] },
  graze:  { stance: 1, stride: 0, lift: 0, period: 2, bob: 0.002, phases: [0, 0, 0, 0] },
};

export function groundSpeed(gait, scale = 1) {
  const config = GAITS[gait] || GAITS.idle;
  return config.stride ? config.stride / (config.stance * config.period) * scale : 0;
}

function suspensionWindow(config, time) {
  const global = wrap(time / config.period); let clearance = Infinity;
  for (const offset of config.phases) {
    const q = wrap(global + offset);
    if (q < config.stance) return 0;
    clearance = Math.min(clearance, q - config.stance, 1 - q);
  }
  return clearance;
}
function suspensionLift(config, time) { return 0.04 * smooth(0, 0.08, suspensionWindow(config, time)); }

// The feet travel backwards through stance and return forwards in swing. The
// direction is reversed for backing up; lateral placement never changes.
export function footPose(gait, time, leg, offset = 0, direction = 1) {
  const config = GAITS[gait] || GAITS.idle;
  if (!config.stride) return { x: 0, y: 0, phase: 0, grounded: true, swing: 0, fold: 0 };
  const q = wrap(time / config.period + config.phases[leg] + offset);
  if (q < config.stance) {
    const f = q / config.stance;
    return { x: direction * (-config.stride / 2 + config.stride * f), y: 0, phase: q, grounded: true, swing: 0, fold: 0 };
  }
  const f = (q - config.stance) / (1 - config.stance);
  const travel = smooth(0, 1, f);
  const fast = gait === 'gallop' || gait === 'charge';
  const arc = fast ? smooth(0, 0.18, f) * (1 - smooth(0.82, 1, f)) : Math.sin(Math.PI * f) ** 2;
  const fold = fast ? Math.sin(Math.PI * f) ** 2 : arc;
  const lift = leg < 2 ? (config.frontLift ?? config.lift) : (config.rearLift ?? config.lift);
  const curl = fast ? (leg < 2 ? 0 : -0.026) * arc : 0;
  const suspension = fast ? suspensionLift(config, time) : 0;
  return { x: direction * (config.stride / 2 - config.stride * travel + curl), y: lift * arc + suspension, phase: q, grounded: false, swing: arc, fold };
}

export function legFlex(gait, leg, pose) {
  if (pose.grounded) return 0;
  if (gait === 'gallop' || gait === 'charge') return (leg < 2 ? -0.28 : -0.62) * (pose.fold ?? pose.swing);
  if (gait === 'trot') return (leg < 2 ? -0.22 : -0.32) * pose.swing;
  return (leg < 2 ? -0.18 : -0.22) * pose.swing;
}

export function driveStep(state, input, dt, scale = 1) {
  const fast = input.fast && input.forward > 0;
  const target = input.forward * (fast ? groundSpeed('gallop', scale) : groundSpeed('walk', scale) * (input.forward < 0 ? 0.55 : 1));
  let speed = state.speed + (target - state.speed) * Math.min(1, dt * 4);
  if (Math.abs(speed) < 0.015) speed = 0;
  const steer = state.steer + (input.turn - state.steer) * Math.min(1, dt * 6);
  const direction = speed ? Math.sign(speed) : state.direction;
  const rate = (fast ? 0.62 : 0.78) * Math.min(1, Math.abs(speed) / 0.35);
  const heading = state.heading + steer * rate * dt * direction;
  const mid = state.heading + (heading - state.heading) * 0.5;
  return { speed, steer, direction, heading, dx: -Math.cos(mid) * speed * dt, dz: Math.sin(mid) * speed * dt, gait: speed === 0 ? 'idle' : fast ? 'gallop' : 'walk' };
}

export function steeringPose(steer) {
  return { chest: steer * 0.10, neck: steer * 0.18, head: steer * 0.22, pelvis: -steer * 0.05, lean: steer * 0.045 };
}

function point(p) { return { x: p.x, y: p.y }; }
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function legReach(hip, knee, ankle, foot, flex = 0) {
  const l1 = distance(hip, knee), l2 = distance(knee, ankle), l3 = distance(ankle, foot);
  const restAnkle = angle(Math.atan2(foot.y - ankle.y, foot.x - ankle.x) - Math.atan2(ankle.y - knee.y, ankle.x - knee.x));
  const a = restAnkle + flex;
  return l1 + Math.hypot(l2 + l3 * Math.cos(a), l3 * Math.sin(a));
}

// A two-bone solution on a virtual lower segment keeps the carpus/hock bend
// controlled. The rest-pose cross product fixes the anatomical bend branch;
// a small shoulder/hip translation absorbs excess reach without lifting a hoof.
export function solveLeg(hip, knee, ankle, foot, target, flex = 0, slide = 0, reach = 0.985) {
  const rest = [hip, knee, ankle, foot].map(point);
  const lengths = rest.slice(0, -1).map((p, i) => distance(p, rest[i + 1]));
  const restDirections = rest.slice(0, -1).map((p, i) => Math.atan2(rest[i + 1].y - p.y, rest[i + 1].x - p.x));
  const restAnkle = angle(restDirections[2] - restDirections[1]);
  const ankleAngle = restAnkle + flex;
  const virtualLength = Math.hypot(lengths[1] + lengths[2] * Math.cos(ankleAngle), lengths[2] * Math.sin(ankleAngle));
  const offset = Math.atan2(lengths[2] * Math.sin(ankleAngle), lengths[1] + lengths[2] * Math.cos(ankleAngle));
  if (Math.hypot(target.x - foot.x, target.y - foot.y) < 1e-8 && Math.abs(flex) < 1e-8 && Math.abs(slide) < 1e-8) {
    return { upper: 0, lower: 0, ankle: 0, foot: 0, shift: { x: 0, y: 0 }, joints: rest };
  }
  const total = lengths[0] + virtualLength;
  const base = { x: hip.x + slide, y: hip.y };
  const rawDistance = distance(base, target);
  const minimum = Math.abs(lengths[0] - virtualLength) + 0.0001;
  const maximum = total * reach; // leave a small bend at full reach to avoid a singular knee
  const margin = Math.min(0.012, (maximum - minimum) * 0.5);
  const d = rawDistance <= maximum - margin ? clamp(rawDistance, minimum, maximum) : maximum - margin * Math.exp(-(rawDistance - maximum + margin) / margin);
  const direction = Math.atan2(target.y - base.y, target.x - base.x);
  const displacement = rawDistance - d;
  const shift = { x: slide + Math.cos(direction) * displacement, y: Math.sin(direction) * displacement };
  const origin = { x: hip.x + shift.x, y: hip.y + shift.y };
  const a = Math.acos(clamp((lengths[0] * lengths[0] + d * d - virtualLength * virtualLength) / (2 * lengths[0] * d), -1, 1));
  const cross = (knee.x - hip.x) * (foot.y - hip.y) - (knee.y - hip.y) * (foot.x - hip.x);
  const bend = cross === 0 ? (knee.x >= hip.x ? 1 : -1) : (cross < 0 ? 1 : -1);
  const upperDirection = direction + bend * a;
  const joint = { x: origin.x + Math.cos(upperDirection) * lengths[0], y: origin.y + Math.sin(upperDirection) * lengths[0] };
  const end = { x: origin.x + Math.cos(direction) * d, y: origin.y + Math.sin(direction) * d };
  const virtualDirection = Math.atan2(end.y - joint.y, end.x - joint.x);
  const lowerDirection = virtualDirection - offset;
  const ankleJoint = { x: joint.x + Math.cos(lowerDirection) * lengths[1], y: joint.y + Math.sin(lowerDirection) * lengths[1] };
  const hoof = { x: ankleJoint.x + Math.cos(lowerDirection + ankleAngle) * lengths[2], y: ankleJoint.y + Math.sin(lowerDirection + ankleAngle) * lengths[2] };
  const upper = angle(upperDirection - restDirections[0]);
  const lower = angle(lowerDirection - restDirections[1] - upper);
  const ankleRotation = angle(ankleAngle - restAnkle);
  return { upper, lower, ankle: ankleRotation, foot: -upper - lower - ankleRotation, shift, joints: [origin, joint, ankleJoint, hoof] };
}

// The gait clock is shared by the body and feet. Hind impact is near .10 and
// fore impact near .60; the two flight peaks fall between those contacts.
// Body pitch leads the neck, and the head lags the neck rather than being
// rigidly attached to the root. All values are local model-space amplitudes.
export function motionPose(gait, t, direction = 1) {
  const moving = ['walk', 'trot', 'gallop', 'charge'].includes(gait);
  const fast = gait === 'gallop' || gait === 'charge', charge = gait === 'charge';
  const period = (GAITS[gait] || GAITS.idle).period;
  const phase = moving ? t / period * TAU : 0;
  const gaitBob = moving ? GAITS[gait].bob : 0;
  const fastBounce = (1 + Math.cos(phase * 2 - Math.PI * 1.40)) * 0.5;
  const flight = fast ? smooth(0, 0.055, suspensionWindow(GAITS[gait], t)) : 0;
  const bob = fast ? gaitBob * (-0.20 + 0.25 * fastBounce + 0.75 * flight) : moving ? gaitBob * (1 + Math.cos(phase * 2)) * 0.5 : gait === 'graze' ? GAITS.graze.bob * Math.sin(t * 1.45) : 0.005 * Math.sin(t * 1.45);
  const pitch = fast ? (charge ? 0.035 : 0.020) + (charge ? 0.145 : 0.125) * Math.cos(phase - TAU * 0.60) : moving ? (gait === 'trot' ? 0.040 : 0.022) * Math.sin(phase + 0.3) : 0;
  const surge = moving ? (fast ? -0.032 : gait === 'trot' ? -0.012 : -0.006) * Math.sin(phase - 0.45) * direction : 0;
  const sway = moving ? (fast ? (charge ? 0.012 : 0.009) : gait === 'trot' ? 0.006 : 0.004) * Math.sin(phase + 0.30) : 0;
  const spine = fast ? (charge ? 1.00 : 0.88) * Math.sin(phase - 0.30) : moving ? (gait === 'trot' ? 0.28 : 0.16) * Math.sin(phase) : 0;
  const spinePitch = spine * (fast ? 0.075 : 0.050);
  const chestPitch = fast ? spine * 0.030 + 0.020 * Math.cos(phase - TAU * 0.60) : moving ? 0.012 * Math.sin(phase + 0.15) : 0;
  const pelvisPitch = fast ? -spine * 0.050 + 0.018 * Math.sin(phase + 0.70) : moving ? 0.015 * Math.sin(phase + 0.70) - spine * 0.020 : 0;
  const roll = moving ? (fast ? (charge ? 0.060 : 0.050) : gait === 'trot' ? 0.022 : 0.012) * Math.sin(phase + 0.15) : 0;
  const neckPitch = gait === 'graze' ? 0.28 : fast ? (charge ? 0.070 : 0.060) * Math.cos(phase - TAU * 0.68) : moving ? (gait === 'trot' ? 0.040 : 0.025) * Math.sin(phase + 0.20) : 0.018 * Math.sin(t * 1.20);
  const neckYaw = fast ? 0.035 * Math.sin(phase - 0.15) : moving ? 0.020 * Math.sin(phase - 0.20) : 0;
  const headPitch = gait === 'graze' ? 0.95 : fast ? (charge ? 0.20 : 0.045) + (charge ? 0.13 : 0.11) * Math.cos(phase - TAU * 0.74) : 0.035 + 0.025 * Math.sin(t * 1.1) + (moving ? (gait === 'trot' ? 0.065 : 0.045) * Math.sin(phase + 0.70) : 0);
  const headYaw = gait === 'graze' ? 0.12 * Math.sin(t * 0.8) : fast ? 0.055 * Math.sin(phase - 0.55) + 0.015 * Math.sin(phase * 2 + 0.25) : 0.065 * Math.sin(t * 0.65) + (gait === 'idle' ? 0.045 * Math.sin(t * 1.7) : 0);
  const headRoll = moving ? (fast ? (charge ? 0.055 : 0.045) : gait === 'trot' ? 0.030 : 0.020) * Math.sin(phase + 0.35) : 0.012 * Math.sin(t * 0.9);
  const tail = (charge ? 0.74 : fast ? 0.30 : gait === 'graze' ? -0.04 : 0.06) + (fast ? 0.06 * Math.sin(phase - 0.40) : 0);
  const tailSwish = (fast ? 0.18 : 0.23) * Math.sin(t * (fast ? 4.2 : 1.8)) + (fast ? 0.045 * Math.sin(phase - 0.40) : gait === 'idle' ? 0.13 * Math.sin(t * 4.1) : 0);
  const chew = gait === 'graze' ? 0.11 + 0.085 * (1 + Math.sin(t * 8.5)) * 0.5 : 0.018 * (1 + Math.sin(t * 3.2)) * 0.5;
  const ears = [0, 1].map((i) => 0.12 * Math.sin(t * 2.1 + i * 1.9) + 0.22 * Math.max(0, Math.sin(t * 0.75 + i * 2.3)) ** 7);
  return { bob, pitch, surge, sway, spine, spinePitch, chestPitch, pelvisPitch, roll, neckPitch, neckYaw, headPitch, headYaw, headRoll, tail, tailSwish, chew, ears, moving };
}
