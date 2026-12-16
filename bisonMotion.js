const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export function smooth(a, b, x) { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = (v) => ((v % 1) + 1) % 1;

export const GAITS = {
  idle:   { stance: 1, stride: 0, lift: 0, period: 1.6, bob: 0.006, phases: [0, 0, 0, 0] },
  walk:   { stance: 0.68, stride: 0.085, lift: 0.065, period: 1.45, bob: 0.010, phases: [0.25, 0.75, 0, 0.5] },
  trot:   { stance: 0.46, stride: 0.115, lift: 0.085, period: 0.86, bob: 0.021, phases: [0, 0.5, 0.5, 0] },
  gallop: { stance: 0.34, stride: 0.145, lift: 0.13, period: 0.65, bob: 0.038, phases: [0.34, 0.46, 0, 0.12] },
  charge: { stance: 0.34, stride: 0.155, lift: 0.14, period: 0.60, bob: 0.042, phases: [0.34, 0.46, 0, 0.12] },
  graze:  { stance: 1, stride: 0, lift: 0, period: 2, bob: 0.004, phases: [0, 0, 0, 0] },
};

// A four-beat lateral walk, diagonal trot, and asymmetric gallop (hind pair then
// fore pair). The foot travels backwards while planted and forwards in the air.
export function footPose(gait, time, leg, offset = 0) {
  const config = GAITS[gait] || GAITS.idle;
  if (!config.stride) return { x: 0, y: 0, phase: 0, grounded: true, swing: 0 };
  const q = wrap(time / config.period + config.phases[leg] + offset);
  if (q < config.stance) {
    const f = q / config.stance;
    return { x: -config.stride / 2 + config.stride * f, y: 0, phase: q, grounded: true, swing: 0 };
  }
  const f = (q - config.stance) / (1 - config.stance);
  const travel = smooth(0, 1, f);
  const arc = Math.sin(Math.PI * f) ** 2;
  return { x: config.stride / 2 - config.stride * travel, y: config.lift * arc, phase: q, grounded: false, swing: arc };
}

// Planar two-bone IK. The front knee bends backward; the hind hock bends forward.
// Rest directions are subtracted so a neutral pose exactly preserves the asset.
export function solveLeg(hip, knee, foot, target, bend) {
  const l1 = Math.hypot(knee.x - hip.x, knee.y - hip.y);
  const l2 = Math.hypot(foot.x - knee.x, foot.y - knee.y);
  const dx = target.x - hip.x, dy = target.y - hip.y;
  const distance = clamp(Math.hypot(dx, dy), 0.001, (l1 + l2) * 0.999);
  const direction = Math.atan2(dy, dx);
  const a = Math.acos(clamp((l1 * l1 + distance * distance - l2 * l2) / (2 * l1 * distance), -1, 1));
  const upperDirection = direction + bend * a;
  const jointX = hip.x + Math.cos(upperDirection) * l1;
  const jointY = hip.y + Math.sin(upperDirection) * l1;
  const lowerDirection = Math.atan2(target.y - jointY, target.x - jointX);
  const restUpper = Math.atan2(knee.y - hip.y, knee.x - hip.x);
  const restLower = Math.atan2(foot.y - knee.y, foot.x - knee.x);
  const upper = upperDirection - restUpper;
  const lower = lowerDirection - upperDirection - (restLower - restUpper);
  return { upper, lower, foot: -upper - lower };
}

export function motionPose(gait, t) {
  const moving = ['walk', 'trot', 'gallop', 'charge'].includes(gait);
  const fast = gait === 'gallop' || gait === 'charge';
  const period = (GAITS[gait] || GAITS.idle).period;
  const phase = moving ? t / period * TAU : 0;
  const bob = moving ? (GAITS[gait].bob * (1 + Math.cos(phase * 2)) * 0.5) : 0.003 * Math.sin(t * 1.45);
  const pitch = moving ? (fast ? 0.025 : 0.008) * Math.sin(phase + 0.3) : 0;
  const headPitch = gait === 'graze' ? 0.95 : gait === 'charge' ? 0.18 : 0.035 + 0.025 * Math.sin(t * 1.1) + (moving ? 0.035 * Math.sin(phase + 0.7) : 0);
  const headYaw = gait === 'graze' ? 0.12 * Math.sin(t * 0.8) : 0.065 * Math.sin(t * 0.65) + (gait === 'idle' ? 0.045 * Math.sin(t * 1.7) : 0);
  const tail = gait === 'charge' ? 0.58 : fast ? 0.24 : gait === 'graze' ? -0.04 : 0.06;
  const tailSwish = (fast ? 0.18 : 0.23) * Math.sin(t * (fast ? 4.2 : 1.8)) + (gait === 'idle' ? 0.13 * Math.sin(t * 4.1) : 0);
  const chew = gait === 'graze' ? 0.11 + 0.085 * (1 + Math.sin(t * 8.5)) * 0.5 : 0.018 * (1 + Math.sin(t * 3.2)) * 0.5;
  const ears = [0, 1].map((i) => 0.12 * Math.sin(t * 2.1 + i * 1.9) + 0.22 * Math.max(0, Math.sin(t * 0.75 + i * 2.3)) ** 7);
  return { bob, pitch, headPitch, headYaw, tail, tailSwish, chew, ears, moving };
}
