// Continuous gait synthesis.
//
// The previous system switched between fixed clips (walk / trot / gallop) with a
// 0.77 m stride and almost no trunk motion. Here every quantity is a function of
// speed: cadence, duty factor, limb phase, lift and trunk mechanics all blend
// continuously, and stance length always equals speed x stance time so hooves
// never skate.
//
// Phase 0 is the touchdown of the trailing hind hoof. Legs: 0 FL, 1 FR, 2 HL, 3 HR.

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const wrap = (v: number) => v - Math.floor(v);

const C = (p: number, p0: number) => Math.cos(TAU * (p - p0));
const C2 = (p: number, p0: number) => Math.cos(2 * TAU * (p - p0));

export interface Gait {
  walk: number; trot: number; gallop: number; idle: number;
  period: number; duty: number; stance: number;
  phase: Float64Array; // touchdown phase of each limb
  liftFore: number; liftHind: number;
}
export const makeGait = (): Gait => ({ walk: 0, trot: 0, gallop: 0, idle: 1, period: 1, duty: 0.6, stance: 0, phase: new Float64Array(4), liftFore: 0, liftHind: 0 });

const WALK = [0.25, 0.75, 0, 0.5];
const TROT = [0.5, 1.0, 0, 0.5];
const GALLOP_R = [0.42, 0.57, 0, 0.13]; // transverse gallop, right lead
const GALLOP_L = [0.57, 0.42, 0.13, 0];

/** Stride parameters for a speed (m/s, already normalised by body size). */
export function gaitAt(v: number, lead: number, g: Gait): Gait {
  v = Math.abs(v);
  g.idle = 1 - smooth(0.08, 0.7, v);
  g.gallop = smooth(5.0, 6.8, v);
  g.trot = smooth(1.9, 3.1, v) * (1 - g.gallop);
  g.walk = 1 - g.gallop - g.trot;
  const tw = mix(1.5, 1.02, clamp((v - 0.5) / 1.8));
  const tt = mix(0.82, 0.64, clamp((v - 2.4) / 3.2));
  const tg = 0.372 + 1.25 / (Math.max(v, 4) + 0.4);
  g.period = g.walk * tw + g.trot * tt + g.gallop * tg;
  const dw = mix(0.66, 0.58, clamp((v - 0.6) / 1.8));
  const dt = mix(0.45, 0.36, clamp((v - 2.4) / 3.4));
  const dg = clamp(1.30 / (Math.max(v, 4) * tg), 0.145, 0.38);
  g.duty = g.walk * dw + g.trot * dt + g.gallop * dg;
  g.stance = v * g.duty * g.period;
  g.liftFore = (g.walk * 0.13 + g.trot * 0.25 + g.gallop * mix(0.36, 0.46, smooth(7, 15, v))) * (1 - g.idle);
  g.liftHind = (g.walk * 0.11 + g.trot * 0.21 + g.gallop * mix(0.28, 0.36, smooth(7, 15, v))) * (1 - g.idle);
  const r = (lead + 1) * 0.5;
  for (let i = 0; i < 4; i++) g.phase[i] = g.walk * WALK[i] + g.trot * TROT[i] + g.gallop * mix(GALLOP_L[i], GALLOP_R[i], r);
  return g;
}

export interface Trunk {
  y: number; pitch: number; roll: number; yaw: number; surge: number; sway: number;
  lumbar: number; pelvis: number; bend: number; pelvisRoll: number; nod: number; flex: number;
}
export const makeTrunk = (): Trunk => ({ y: 0, pitch: 0, roll: 0, yaw: 0, surge: 0, sway: 0, lumbar: 0, pelvis: 0, bend: 0, pelvisRoll: 0, nod: 0, flex: 0 });

/**
 * Trunk mechanics over one stride. Angles in radians, +pitch is nose-down.
 *
 * Gallop, in order: hind hooves strike with the back rounded and the forehand high,
 * the loin extends and drives the mass forward, the forelegs catch it and the body
 * vaults over them nose-down with the rump rising, then everything gathers in the air.
 */
export function trunkAt(p: number, g: Gait, lead: number, amp: number, t: Trunk): Trunk {
  const W = g.walk * (1 - g.idle), T = g.trot, G = g.gallop * amp;
  const fl = C(p, 0.965) + 0.16 * C2(p, 0.02);
  t.flex = G * fl;
  t.y = W * 0.016 * C2(p, 0.10) + T * 0.040 * C2(p, 0.455) + G * (0.058 * C(p, 0.90) + 0.024 * C2(p, 0.92));
  t.pitch = W * 0.010 * C2(p, 0.42) + T * 0.013 * C2(p, 0.60) - G * (0.112 * C(p, 0.155) + 0.020 * C2(p, 0.20));
  t.surge = G * 0.045 * C(p, 0.42) + T * 0.012 * C2(p, 0.35);
  t.sway = W * 0.026 * C(p, 0.30) + G * 0.020 * lead * C(p, 0.22);
  t.roll = W * 0.020 * C(p, 0.36) + T * 0.020 * C(p, 0.22) + G * 0.036 * lead * C(p, 0.32);
  t.yaw = W * 0.016 * C(p, 0.10) + T * 0.010 * C(p, 0.10) + G * 0.026 * lead * C(p, 0.55);
  t.lumbar = -G * 0.085 * fl + T * 0.012 * C2(p, 0.10);
  t.pelvis = -G * 0.175 * fl + T * 0.018 * C2(p, 0.10) + W * 0.012 * C2(p, 0.12);
  t.bend = W * 0.050 * C(p, 0.02) + T * 0.022 * C(p, 0.0) + G * 0.028 * lead * C(p, 0.05);
  t.pelvisRoll = W * 0.036 * C(p, 0.12) + T * 0.026 * C(p, 0.12) + G * 0.030 * lead * C(p, 0.12);
  t.nod = W * 0.050 * C2(p, 0.34) + T * 0.032 * C2(p, 0.30) + G * (0.185 * C(p, 0.665) + 0.036 * C2(p, 0.70));
  return t;
}

export interface Foot { z: number; y: number; pitch: number; ground: boolean; load: number; swing: number }
export const makeFoot = (): Foot => ({ z: 0, y: 0, pitch: 0, ground: true, load: 0, swing: 0 });

/** Hoof path relative to its neutral spot. `q` is limb phase since touchdown. */
export function footAt(q: number, g: Gait, fore: boolean, f: Foot): Foot {
  const S = g.stance, ahead = fore ? 0.535 : 0.52, run = 1 - g.idle;
  if (q < g.duty) {
    const k = q / g.duty;
    f.ground = true; f.swing = 0;
    f.z = S * (ahead - k); f.y = 0;
    f.load = Math.pow(Math.sin(Math.PI * clamp(k * 0.94 + 0.05)), 0.8) * run + g.idle * 0.5;
    const off = clamp((k - 0.60) / 0.40);
    f.pitch = run * (off * off * (g.gallop * 0.70 + g.trot * 0.50 + g.walk * 0.36) - 0.10 * clamp(1 - k / 0.18));
    return f;
  }
  const u = (q - g.duty) / (1 - g.duty), u2 = u * u, u3 = u2 * u;
  f.ground = false; f.load = 0; f.swing = Math.sin(Math.PI * u);
  // The hoof trails for an instant after lift-off, whips through, then retracts
  // slightly before contact (swing-leg retraction).
  const slope = Math.min((g.gallop * 0.95 + g.trot * 0.8 + g.walk * 0.6) * S, (S / Math.max(g.duty, 0.05)) * (1 - g.duty));
  const z0 = -S * (1 - ahead), z1 = S * ahead;
  f.z = (2 * u3 - 3 * u2 + 1) * z0 - (u3 - 2 * u2 + u) * slope + (3 * u2 - 2 * u3) * z1 - (u3 - u2) * slope;
  const a = fore ? 1.05 : 0.95, b = fore ? 1.45 : 1.35, pk = a / (a + b);
  const lift = (Math.pow(u, a) * Math.pow(1 - u, b)) / (Math.pow(pk, a) * Math.pow(1 - pk, b));
  f.y = (fore ? g.liftFore : g.liftHind) * lift;
  const p0 = g.gallop * 0.70 + g.trot * 0.50 + g.walk * 0.36;
  const p1 = fore ? g.gallop * 1.55 + g.trot * 1.15 + g.walk * 0.80 : g.gallop * 1.30 + g.trot * 0.95 + g.walk * 0.66;
  f.pitch = run * (mix(p0, p1, smooth(0, 0.24, u)) * (1 - smooth(0.30, 0.86, u)) - 0.16 * smooth(0.6, 0.93, u) + 0.06 * smooth(0.93, 1, u));
  return f;
}
