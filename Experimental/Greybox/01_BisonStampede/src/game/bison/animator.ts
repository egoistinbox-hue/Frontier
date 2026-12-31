import { DEG, TAU, clamp, damp, fract, lerp, smooth } from '../math';
import { B, LEGS, NB, REST } from './rig';

/* ------------------------------------------------------------------ curves */
const LN = 64;
/** Shape-preserving cubic (PCHIP) baked to a table: no overshoot, exact extremes, C1 at the ends. */
function curve(keys: [number, number][], m0 = 0, m1 = 0, k = 1) {
  const n = keys.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? m0 : i === n - 1 ? m1 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  const out = new Float32Array(LN + 2);
  let j = 0;
  for (let i = 0; i < LN + 2; i++) {
    const t = Math.min(1, i / LN);
    while (j < n - 2 && t > keys[j + 1][0]) j++;
    const h = keys[j + 1][0] - keys[j][0], u = (t - keys[j][0]) / h, u2 = u * u, u3 = u2 * u;
    out[i] = k * ((2 * u3 - 3 * u2 + 1) * keys[j][1] + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * keys[j + 1][1] + (u3 - u2) * h * m[j + 1]);
  }
  return out;
}
const at = (c: Float32Array, t: number) => {
  const f = clamp(t) * LN, i = f | 0;
  return c[i] + (c[i + 1] - c[i]) * (f - i);
};

interface Phase { z: Float32Array; y: Float32Array; k: Float32Array; h: Float32Array; sk: Float32Array; sh: Float32Array; lift: number }
/** [walk, trot, gallop] × [hind, fore]. z/y: hoof path, k: carpus/hock bend, h: hoof pitch, s*: stance. */
const GAIT: [Phase, Phase][] = [
  [
    {
      z: curve([[0, -0.5], [0.1, -0.53], [0.5, 0.06], [0.9, 0.535], [1, 0.5]], -0.6, -0.6), y: curve([[0, 0], [0.3, 1], [0.7, 0.55], [1, 0]], 5, -0.8), lift: 0.045,
      k: curve([[0, 46], [0.35, 94], [0.75, 66], [1, 60]], 100, 0, DEG), h: curve([[0, -38], [0.2, -56], [0.5, -26], [0.85, 9], [1, 4]], -120, 0, DEG),
      sk: curve([[0, 60], [0.4, 69], [0.8, 58], [1, 46]], 0, -60, DEG), sh: curve([[0, 4], [0.1, 0], [0.68, 0], [1, -38]], -40, -140, DEG),
    },
    {
      z: curve([[0, -0.5], [0.1, -0.53], [0.5, 0.05], [0.9, 0.535], [1, 0.5]], -0.6, -0.6), y: curve([[0, 0], [0.28, 0.9], [0.45, 1], [0.75, 0.46], [1, 0]], 5, -0.8), lift: 0.056,
      k: curve([[0, -14], [0.36, -66], [0.76, -23], [1, -15]], -80, 0, DEG), h: curve([[0, -36], [0.2, -66], [0.5, -42], [0.85, 9], [1, 4]], -140, 0, DEG),
      sk: curve([[0, -15], [0.4, -8], [0.8, -9], [1, -14]], 0, -20, DEG), sh: curve([[0, 4], [0.1, 0], [0.68, 0], [1, -36]], -40, -140, DEG),
    },
  ],
  [
    {
      z: curve([[0, -0.5], [0.12, -0.565], [0.45, 0], [0.87, 0.575], [1, 0.5]], -1, -1), y: curve([[0, 0], [0.18, 0.72], [0.38, 1], [0.7, 0.55], [1, 0]], 5, -1), lift: 0.09,
      k: curve([[0, 38], [0.18, 80], [0.38, 108], [0.65, 84], [0.88, 58], [1, 58]], 200, 0, DEG), h: curve([[0, -42], [0.18, -72], [0.42, -60], [0.7, -18], [0.88, 9], [1, 5]], -160, 0, DEG),
      sk: curve([[0, 58], [0.38, 74], [0.75, 54], [1, 38]], 40, -60, DEG), sh: curve([[0, 5], [0.12, 0], [0.62, 0], [1, -42]], -40, -160, DEG),
    },
    {
      z: curve([[0, -0.5], [0.12, -0.565], [0.45, 0], [0.87, 0.575], [1, 0.5]], -1, -1), y: curve([[0, 0], [0.2, 0.7], [0.4, 1], [0.7, 0.56], [1, 0]], 5, -1), lift: 0.108,
      k: curve([[0, -14], [0.18, -60], [0.38, -92], [0.65, -48], [0.85, -18], [1, -15]], -200, 0, DEG), h: curve([[0, -40], [0.18, -80], [0.42, -76], [0.7, -22], [0.88, 9], [1, 5]], -180, 0, DEG),
      sk: curve([[0, -15], [0.4, -6], [0.8, -8], [1, -14]], 0, -20, DEG), sh: curve([[0, 5], [0.12, 0], [0.62, 0], [1, -40]], -40, -160, DEG),
    },
  ],
  [
    {
      z: curve([[0, -0.5], [0.13, -0.62], [0.36, -0.26], [0.62, 0.38], [0.86, 0.62], [1, 0.5]], -1.8, -1.6), y: curve([[0, 0], [0.13, 0.52], [0.34, 1], [0.6, 0.8], [0.85, 0.28], [1, 0]], 5, -1.6), lift: 0.142,
      k: curve([[0, 32], [0.15, 80], [0.38, 120], [0.62, 92], [0.86, 56], [1, 57]], 260, 0, DEG), h: curve([[0, -46], [0.15, -88], [0.4, -84], [0.66, -38], [0.87, 11], [1, 7]], -260, 0, DEG),
      sk: curve([[0, 57], [0.34, 76], [0.7, 54], [1, 32]], 60, -80, DEG), sh: curve([[0, 7], [0.1, 0], [0.55, 0], [1, -46]], -60, -170, DEG),
    },
    {
      z: curve([[0, -0.5], [0.14, -0.615], [0.38, -0.16], [0.62, 0.4], [0.85, 0.61], [1, 0.5]], -1.8, -1.6), y: curve([[0, 0], [0.14, 0.52], [0.36, 1], [0.6, 0.74], [0.84, 0.25], [1, 0]], 5, -1.6), lift: 0.17,
      k: curve([[0, -14], [0.15, -70], [0.36, -110], [0.6, -66], [0.82, -19], [1, -15]], -260, 0, DEG), h: curve([[0, -44], [0.15, -98], [0.4, -102], [0.65, -50], [0.86, 11], [1, 7]], -280, 0, DEG),
      sk: curve([[0, -15], [0.4, -4], [0.8, -7], [1, -14]], 20, -30, DEG), sh: curve([[0, 7], [0.1, 0], [0.55, 0], [1, -44]], -60, -170, DEG),
    },
  ],
];
/** Touchdown offsets [FL, FR, HL, HR]. Unwrapped so walk → trot → gallop is one continuous blend. */
const OFFSETS = [[0.25, 0.75, 0, 0.5], [0.5, 1, 0, 0.5], [0.42, 0.565, 0, 0.125]];

const FREQ: [number, number][] = [[0, 0.62], [1.5, 0.95], [2.5, 1.25], [4, 1.52], [6, 1.78], [9, 2.05], [13, 2.38], [17, 2.68], [23, 3.05]];
export function strideFrequency(v: number) {
  for (let i = 1; i < FREQ.length; i++) {
    if (v < FREQ[i][0]) return lerp(FREQ[i - 1][1], FREQ[i][1], (v - FREQ[i - 1][0]) / (FREQ[i][0] - FREQ[i - 1][0]));
  }
  return FREQ[FREQ.length - 1][1];
}

/* ------------------------------------------------------------------ scratch pose (shared) */
const R = new Float64Array(NB * 9);
const P = new Float64Array(NB * 3);
const boneScale = new Float64Array(NB).fill(1);

/** R[b] = parent · Ry(yaw) · Rx(-pitch) · Rz(roll); + pitch lifts whatever points forward. */
function rotate(b: number, parent: number, yaw: number, pitch: number, roll: number) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = -Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
  const a00 = cy * cz + sy * sx * sz, a01 = -cy * sz + sy * sx * cz, a02 = sy * cx;
  const a10 = cx * sz, a11 = cx * cz, a12 = -sx;
  const a20 = -sy * cz + cy * sx * sz, a21 = sy * sz + cy * sx * cz, a22 = cy * cx;
  const o = b * 9;
  if (parent < 0) {
    R[o] = a00; R[o + 1] = a01; R[o + 2] = a02; R[o + 3] = a10; R[o + 4] = a11; R[o + 5] = a12; R[o + 6] = a20; R[o + 7] = a21; R[o + 8] = a22;
    return;
  }
  const p = parent * 9;
  for (let r = 0; r < 3; r++) {
    const x = R[p + r * 3], y = R[p + r * 3 + 1], z = R[p + r * 3 + 2];
    R[o + r * 3] = x * a00 + y * a10 + z * a20;
    R[o + r * 3 + 1] = x * a01 + y * a11 + z * a21;
    R[o + r * 3 + 2] = x * a02 + y * a12 + z * a22;
  }
}
function place(b: number, parent: number, tx: number, ty: number, tz: number) {
  const o = b * 3, q = parent * 3, p = parent * 9;
  const x = REST[o] - REST[q] + tx, y = REST[o + 1] - REST[q + 1] + ty, z = REST[o + 2] - REST[q + 2] + tz;
  P[o] = P[q] + R[p] * x + R[p + 1] * y + R[p + 2] * z;
  P[o + 1] = P[q + 1] + R[p + 3] * x + R[p + 4] * y + R[p + 5] * z;
  P[o + 2] = P[q + 2] + R[p + 6] * x + R[p + 7] * y + R[p + 8] * z;
}
function joint(b: number, parent: number, yaw: number, pitch: number, roll: number, tx = 0, ty = 0, tz = 0) {
  rotate(b, parent, yaw, pitch, roll);
  place(b, parent, tx, ty, tz);
}
/** Limb segments use absolute sagittal angles plus one abduction angle for the whole leg. */
function limb(b: number, rho: number, delta: number, yaw: number) {
  const c = Math.cos(rho), s = Math.sin(rho), ct = Math.cos(delta), st = -Math.sin(delta), o = b * 9;
  const m0 = c, m1 = -s * ct, m2 = s * st, m3 = s, m4 = c * ct, m5 = -c * st, m7 = st, m8 = ct;
  if (yaw === 0) {
    R[o] = m0; R[o + 1] = m1; R[o + 2] = m2; R[o + 3] = m3; R[o + 4] = m4; R[o + 5] = m5; R[o + 6] = 0; R[o + 7] = m7; R[o + 8] = m8;
    return;
  }
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  R[o] = cy * m0; R[o + 1] = cy * m1 + sy * m7; R[o + 2] = cy * m2 + sy * m8;
  R[o + 3] = m3; R[o + 4] = m4; R[o + 5] = m5;
  R[o + 6] = -sy * m0; R[o + 7] = -sy * m1 + cy * m7; R[o + 8] = -sy * m2 + cy * m8;
}

/* ------------------------------------------------------------------ springs */
const S = {
  humpY: 0, humpP: 1, neckP: 2, headP: 3, neckY: 4, headY: 5, headR: 6, beardP: 7, beardR: 8, maneP: 9, maneY: 10, bellyY: 11, bellyX: 12,
  hauL: 13, hauR: 14, tailP: 15, tailY: 16, tail2P: 17, tail2Y: 18, tail3P: 19, tail3Y: 20, earL: 21, earR: 22, lean: 23, bend: 24, bob: 25, pitch: 26, crouch: 27,
};
const NS = 28;

export type Action = '' | 'hook' | 'stumble' | 'shake' | 'buck' | 'paw';
const ACTION_TIME: Record<Action, number> = { '': 0, hook: 0.72, stumble: 1.05, shake: 1.25, buck: 0.95, paw: 1.5 };

/** kind 0: hoof strikes the ground, 1: hoof tears free (throws dirt backwards). */
export type HoofListener = (kind: 0 | 1, x: number, y: number, z: number, power: number, a: BisonAnimator, leg: number) => void;

/**
 * One animal. Locomotion is continuous in speed (no clips, no cross-fades): the stride clock, footfall
 * order, duty factor and joint curves all blend, while springs add weight, overlap and impact ripple.
 */
export class BisonAnimator {
  // world placement
  x = 0; y = 0; z = 0; yaw = 0; scale = 2.9;
  slopeF = 0; slopeL = 0;
  /** height above ground while leaping or tumbling */
  air = 0;
  // locomotion inputs
  speed = 0; yawRate = 0; accel = 0;
  // intent, all 0..1 unless noted
  charge = 0; graze = 0; alert = 0; crouch = 0;
  lookYaw = 0; lookPitch = 0;
  // tumble (whole body rotation about the barrel), limp fades legs to a ragdoll-like flail
  tumbleRoll = 0; tumblePitch = 0; limp = 0;
  // individuality
  tempo = 1; vigor = 1; lead: 1 | -1 = 1; seed = 0; humpScale = 1; headScale = 1;
  /** Replays the original lab's restrained numbers so the difference can be inspected. */
  legacy = false;

  phase = Math.random();
  time = Math.random() * 100;
  action: Action = '';
  actionT = 0;
  actionDir = 1;
  readonly down = [true, true, true, true];
  readonly legPhase = [0, 0, 0, 0];
  readonly matrix = new Float32Array(16);
  /** world position of each toe, for effects and debugging */
  readonly toes = new Float32Array(12);
  onHoof: HoofListener | null = null;

  private sx = new Float32Array(NS);
  private sv = new Float32Array(NS);
  private lock = new Float32Array(8);
  private slip = new Float32Array(8);
  private gOff = new Float32Array(4);
  private tick = (Math.random() * 8) | 0;
  private k = { charge: 0, graze: 0, alert: 0 };

  play(a: Action, dir = 1) { this.action = a; this.actionT = 0; this.actionDir = dir; }
  kick(yaw: number, pitch: number, roll: number) {
    const v = this.sv;
    v[S.neckY] += yaw; v[S.headY] += yaw * 1.4; v[S.headP] += pitch; v[S.neckP] += pitch * 0.7; v[S.headR] += roll;
    v[S.humpY] -= 0.35; v[S.bellyY] -= 0.4; v[S.hauL] -= 0.3; v[S.hauR] -= 0.3; v[S.bellyX] += roll * 0.05;
  }
  private spr(i: number, target: number, w: number, z: number, dt: number) {
    this.sv[i] += (w * w * (target - this.sx[i]) - 2 * z * w * this.sv[i]) * dt;
    return (this.sx[i] += this.sv[i] * dt);
  }

  /** Advances the animal and writes NB × 3 vec4 skin rows at `off`. */
  update(dtIn: number, out: Float32Array, off: number, ground: ((x: number, z: number) => number) | null, near: boolean) {
    const dt = Math.min(dtIn, 0.04), s = this.scale, v = Math.abs(this.speed), dir = this.speed < -0.05 ? -1 : 1;
    const { sv, k } = this;
    this.time += dt;
    const T = this.time, sd = this.seed;

    /* --- world frame on the slope --- */
    const syaw = Math.sin(this.yaw), cyaw = Math.cos(this.yaw);
    if (ground && (near || (++this.tick & 7) === 0)) {
      const e = 0.32 * s, gF = (ground(this.x + syaw * e, this.z + cyaw * e) - ground(this.x - syaw * e, this.z - cyaw * e)) / (2 * e);
      const w = 0.2 * s, gL = (ground(this.x + cyaw * w, this.z - syaw * w) - ground(this.x - cyaw * w, this.z + syaw * w)) / (2 * w);
      const f = near ? 1 - Math.exp(-14 * dt) : 0.6;
      this.slopeF += (gF - this.slopeF) * f; this.slopeL += (gL - this.slopeL) * f;
    }
    const bp = -Math.atan(this.slopeF), br = Math.atan(this.slopeL) * 0.55;
    const cp = Math.cos(bp), sp = Math.sin(bp), cr = Math.cos(br), srr = Math.sin(br);
    // columns: X (left), U (up), Z (forward)
    const Xx = cyaw * cr + syaw * sp * srr, Xy = cp * srr, Xz = -syaw * cr + cyaw * sp * srr;
    const Ux = -cyaw * srr + syaw * sp * cr, Uy = cp * cr, Uz = syaw * srr + cyaw * sp * cr;
    const Zx = syaw * cp, Zy = -sp, Zz = cyaw * cp;

    /* --- stride clock --- */
    const turnStep = Math.abs(this.yawRate) * 0.42 * s;
    const vEff = Math.max(v, Math.min(turnStep, 1.6));
    const moving = smooth(0.1, 0.8, vEff), g1 = smooth(1.9, 3.3, v), g2 = smooth(4.4, 6.6, v);
    const leg = this.legacy;
    const freq = (leg ? lerp(0.77, 1.39, g2) : strideFrequency(vEff) * this.tempo * Math.sqrt(2.9 / s));
    this.phase = fract(this.phase + freq * dt * (moving > 0.001 || !this.down.every(Boolean) ? 1 : 0));
    const ph = this.phase, w1 = (1 - g1) * moving, w2 = g1 * (1 - g2), w3 = g2;
    const vig = clamp(v / 14, 0.62, 1.3) * this.vigor;

    k.charge = damp(k.charge, this.charge, 7, dt);
    k.graze = damp(k.graze, this.graze, 2.6, dt);
    k.alert = damp(k.alert, this.alert, 5, dt);
    const ch = k.charge, gz = k.graze;

    /* --- one-shot actions --- */
    let aNeck = 0, aHead = 0, aRoll = 0, aPitch = 0, aBob = 0, aYaw = 0, aBodyRoll = 0, buckKick = 0, paw = 0;
    if (this.action) {
      this.actionT += dt;
      const u = this.actionT / ACTION_TIME[this.action];
      if (u >= 1) this.action = '';
      else if (this.action === 'hook') {
        // coil, then a violent upward sweep with the horns, whole forehand rising behind it
        const wind = smooth(0, 0.12, u) * (1 - smooth(0.14, 0.27, u)), toss = smooth(0.16, 0.36, u) * (1 - smooth(0.46, 1, u));
        aNeck = -0.3 * wind + 0.92 * toss; aHead = -0.28 * wind + 0.62 * toss; aRoll = this.actionDir * 0.5 * toss; aYaw = this.actionDir * 0.42 * toss;
        aPitch = -0.05 * wind + 0.15 * toss; aBob = 0.03 * toss - 0.02 * wind;
      } else if (this.action === 'stumble') {
        const e = smooth(0, 0.18, u) * (1 - smooth(0.45, 1, u));
        aPitch = -0.27 * e; aBob = -0.085 * e; aNeck = 0.34 * e; aHead = 0.12 * Math.sin(u * 26) * e; aBodyRoll = this.actionDir * 0.2 * Math.sin(u * 9) * e;
      } else if (this.action === 'shake') {
        const e = smooth(0, 0.12, u) * (1 - smooth(0.5, 1, u)), o = Math.sin(this.actionT * 33);
        aRoll = 0.42 * o * e; aBodyRoll = 0.075 * Math.sin(this.actionT * 33 - 0.9) * e; aNeck = -0.12 * e; sv[S.maneP] += o * e * 0.5; sv[S.bellyX] += o * e * 0.12;
      } else if (this.action === 'buck') {
        const e = Math.sin(Math.PI * clamp(u * 1.12)), kick = smooth(0.25, 0.45, u) * (1 - smooth(0.55, 0.9, u));
        aBob = 0.1 * e; aPitch = -0.34 * kick + 0.12 * smooth(0, 0.18, u) * (1 - smooth(0.2, 0.4, u)); aNeck = -0.3 * kick; buckKick = kick; aBodyRoll = this.actionDir * 0.16 * kick;
      } else if (this.action === 'paw') {
        paw = smooth(0, 0.12, u) * (1 - smooth(0.85, 1, u)); aNeck = -0.2 * paw; aHead = -0.16 * paw; aPitch = -0.03 * paw;
      }
    }

    /* --- trunk kinematics, phase-locked to the footfalls --- */
    const c1 = (o: number) => Math.cos(TAU * (ph - o)), c2 = (o: number) => Math.cos(2 * TAU * (ph - o));
    let bob, pitch, roll, sway, surge, wig, flex;
    if (leg) {
      bob = 0.016 * w3 * c1(0.93) + 0.004 * w1 * c2(0.2); pitch = 0.035 * w3 * c1(0.6); roll = 0.012 * c1(0); sway = 0.006 * c1(0); surge = 0; wig = 0; flex = 0.03 * w3 * c1(0.9);
    } else {
      // Gallop: hindquarters drive the forehand up, the forelegs catch it, then a gathered flight.
      bob = w3 * vig * (0.034 * c1(0.935) + 0.009 * c2(0.2)) + w2 * 0.021 * c2(0.215) + w1 * 0.0065 * c2(0.13) - 0.012 * w3 - 0.024 * ch;
      pitch = w3 * vig * (0.094 * c1(0.3) + 0.02 * c2(0.11)) + w2 * 0.014 * c2(0.05) + w1 * 0.011 * c2(0.33) - 0.02 * ch;
      roll = this.lead * w3 * 0.03 * c1(0.2) + w2 * 0.02 * c1(0.1) + w1 * 0.024 * c1(0.16);
      sway = w3 * 0.007 * c1(0.45) + w2 * 0.007 * c1(0.12) + w1 * 0.012 * c1(0.2);
      surge = w3 * 0.018 * c1(0.12) + w2 * 0.005 * c2(0.3);
      wig = this.lead * w3 * 0.028 * c1(0.35) + w1 * 0.02 * c1(0.0);
      flex = w3 * vig * (c1(0.905) + 0.22 * c2(0.42)) + w2 * 0.16 * c2(0.4) + w1 * 0.06 * c2(0.4);
    }
    const breath = Math.sin(T * lerp(1.7, 7, clamp(v / 10)) + sd);
    const crouch = this.spr(S.crouch, this.crouch, 9, 0.8, dt);
    // Acceleration squat: haunches sink when driving, forehand dives when braking.
    pitch += clamp(this.accel * 0.011, -0.1, 0.1) + aPitch - 0.06 * gz - 0.12 * crouch * (1 - crouch) * 4 * 0.6;
    const latA = -v * this.yawRate;
    const lean = this.spr(S.lean, leg ? 0 : clamp(latA * 0.036, -0.36, 0.36), 8, 0.7, dt);
    const bend = this.spr(S.bend, leg ? 0 : clamp(this.yawRate * 0.3, -0.42, 0.42), 9, 0.8, dt);
    roll += lean + aBodyRoll;
    const idleSway = (1 - moving) * Math.sin(T * 0.55 + sd * 3);
    rotate(B.root, -1, wig, pitch, roll);
    P[0] = sway - lean * 0.3 + idleSway * 0.008;
    P[1] = REST[1] + bob + aBob - crouch * 0.175 - 0.035 * gz + breath * 0.0022;
    P[2] = surge;

    const gather = leg ? flex : flex * 0.17;
    joint(B.loin, B.root, -bend * 0.34, gather * 0.9 - 0.02 * ch, 0);
    joint(B.pelvis, B.loin, -bend * 0.3, gather * 0.95, -roll * 0.35 + w1 * 0.03 * c1(0.4));
    joint(B.chest, B.root, bend * 0.36, -gather * 0.42 + w3 * 0.02 * c1(0.62), roll * 0.25);

    /* --- soft tissue: loaded by impacts, never keyframed --- */
    const jig = leg ? 0 : 1;
    const hy = this.spr(S.humpY, 0, 17, 0.17, dt), hp = this.spr(S.humpP, -pitch * 0.5, 13, 0.2, dt);
    boneScale[B.hump] = this.humpScale;
    joint(B.hump, B.chest, 0, clamp(hp, -0.16, 0.16) * jig, 0, 0, clamp(hy, -0.035, 0.035) * jig, 0);
    const by = this.spr(S.bellyY, breath * 0.003, 14, 0.16, dt), bx = this.spr(S.bellyX, clamp(-latA * 0.0016, -0.02, 0.02), 11, 0.2, dt);
    joint(B.belly, B.root, 0, 0, 0, clamp(bx, -0.04, 0.04) * jig, clamp(by, -0.04, 0.035) * jig, 0);
    joint(B.haunchL, B.pelvis, 0, 0, 0, 0.004 * jig, clamp(this.spr(S.hauL, 0, 24, 0.17, dt), -0.022, 0.022) * jig, 0);
    joint(B.haunchR, B.pelvis, 0, 0, 0, -0.004 * jig, clamp(this.spr(S.hauR, 0, 24, 0.17, dt), -0.022, 0.022) * jig, 0);

    /* --- head carriage: a heavy pendulum chasing its target --- */
    const absNod = leg ? 0 : w3 * vig * 0.062 * c1(0.43) + w2 * 0.03 * c2(0.3) + w1 * 0.05 * c2(0.36);
    const idle = (1 - moving) * (1 - gz);
    const scan = idle * (0.5 * Math.sin(T * 0.31 + sd * 5) * Math.max(0, Math.sin(T * 0.17 + sd)));
    const neckT = -0.03 - 0.05 * w1 - 0.11 * w2 - 0.2 * w3 - 0.36 * ch - 0.92 * gz + 0.24 * k.alert + this.lookPitch * 0.4 + absNod - (pitch * 0.8 - gather * 0.25) + idle * 0.03 * Math.sin(T * 0.8 + sd);
    const headT = 0.02 + 0.07 * w3 - 0.36 * ch - 0.52 * gz + 0.1 * k.alert + this.lookPitch * 0.6 + absNod * 0.5 + gz * 0.05 * Math.sin(T * 1.3 + sd);
    const np = this.spr(S.neckP, neckT, 17, 0.52, dt) + aNeck, hdp = this.spr(S.headP, headT, 15, 0.42, dt) + aHead;
    const look = clamp(this.lookYaw, -0.9, 0.9) + scan;
    const ny = this.spr(S.neckY, bend * 0.55 + look * 0.42, 10, 0.6, dt) + aYaw * 0.5, hdy = this.spr(S.headY, bend * 0.4 + look * 0.5, 11, 0.5, dt) + aYaw * 0.5;
    const hr = this.spr(S.headR, -roll * 0.7 + w3 * 0.04 * c1(0.7) + idle * 0.03 * Math.sin(T * 0.7 + sd * 2), 13, 0.4, dt) + aRoll;
    joint(B.neck, B.chest, clamp(ny, -0.75, 0.75), clamp(np, -1.05, 0.85), hr * 0.35, 0, -0.045 * gz, 0.012 * gz + 0.015 * ch);
    boneScale[B.head] = this.headScale; boneScale[B.jaw] = this.headScale; boneScale[B.beard] = this.headScale; boneScale[B.earL] = this.headScale; boneScale[B.earR] = this.headScale;
    joint(B.head, B.neck, clamp(hdy, -0.7, 0.7), clamp(hdp, -0.9, 0.8), hr * 0.65, 0, -0.06 * gz, 0);
    const chew = gz * 0.09 * (0.5 + 0.5 * Math.sin(T * 8.2)) + w3 * 0.05 * (0.5 + 0.5 * breath) + 0.1 * ch;
    joint(B.jaw, B.head, 0, -chew, gz * 0.05 * Math.sin(T * 8.2 + 1.4));
    // beard and brisket hang from gravity, stream back in the wind, and get whipped by every footfall
    const headAbs = Math.asin(clamp(R[B.head * 9 + 5] * -1, -1, 1));
    const bdp = this.spr(S.beardP, clamp(headAbs * 0.85 - v * 0.024, -0.75, 0.75), 11, 0.16, dt), bdr = this.spr(S.beardR, -hr * 0.8 - this.yawRate * 0.15, 10, 0.16, dt);
    joint(B.beard, B.head, 0, clamp(bdp, -0.95, 0.95) * jig, clamp(bdr, -0.6, 0.6) * jig);
    const mp = this.spr(S.maneP, -v * 0.0085, 9.5, 0.17, dt), my = this.spr(S.maneY, 0, 15, 0.2, dt);
    joint(B.mane, B.chest, 0, clamp(mp, -0.3, 0.3) * jig, clamp(lean * -0.5, -0.2, 0.2) * jig, 0, clamp(my, -0.03, 0.03) * jig, 0);
    const flick = (o: number) => 0.5 * Math.max(0, Math.sin(T * 0.8 + sd * 7 + o)) ** 12 * Math.sin(T * 21);
    const earT = 0.25 * w3 + 0.5 * ch - 0.25 * k.alert;
    const eL = this.spr(S.earL, earT, 16, 0.2, dt), eR = this.spr(S.earR, earT, 16, 0.2, dt);
    joint(B.earL, B.head, -eL * 0.8 + flick(0), 0, clamp(eL, -0.6, 0.8) * -0.4);
    joint(B.earR, B.head, eR * 0.8 + flick(2.4), 0, clamp(eR, -0.6, 0.8) * 0.4);

    // Tail: relaxed swish → streaming in the gallop → raised like a question mark when charging.
    const swish = Math.sin(T * lerp(1.7, 6.2, w3) + sd * 4) * lerp(0.26, 0.2, w3) + idle * 0.3 * Math.max(0, Math.sin(T * 0.6 + sd)) ** 6 * Math.sin(T * 7);
    const tT = lerp(-0.04 - 0.3 * w2 - 0.85 * w3 + 0.09 * w3 * c1(0.2), -2.25, ch) - pitch;
    const t1p = this.spr(S.tailP, tT, 11, 0.4, dt), t1y = this.spr(S.tailY, swish + bend * 0.6, 9, 0.35, dt);
    joint(B.tail1, B.pelvis, 0, clamp(t1p, -2.6, 0.2), t1y * 0.6);
    const t2p = this.spr(S.tail2P, lerp(-0.12 * w3, 0.34, ch) + (tT - t1p) * -0.5, 12, 0.24, dt), t2y = this.spr(S.tail2Y, t1y * 0.7, 10, 0.24, dt);
    joint(B.tail2, B.tail1, 0, clamp(t2p, -0.9, 0.9), t2y * 0.8);
    const t3p = this.spr(S.tail3P, lerp(0.2 * w3, 0.72, ch) + t2p * 0.4, 13, 0.18, dt), t3y = this.spr(S.tail3Y, t2y * 0.8, 11, 0.18, dt);
    joint(B.tail3, B.tail2, 0, clamp(t3p, -1.1, 1.2), t3y);

    /* --- legs --- */
    const limp = this.limp, airborne = smooth(0.1, 0.5, this.air) * (1 - limp);
    const vn = v / (freq * s);
    for (let i = 0; i < 4; i++) {
      const L = LEGS[i], f = L.front ? 1 : 0;
      const m = this.lead > 0 ? i : i ^ 1;
      const o = lerp(lerp(OFFSETS[0][m], OFFSETS[1][m], g1), OFFSETS[2][m], g2);
      const q = fract(ph - o);
      let duty = lerp(lerp(0.64, 0.45, g1), f ? 0.235 : 0.27, g2);
      const maxD = leg ? 0.3 : f ? 0.45 : 0.51;
      let travel = vn * duty;
      if (travel > maxD) { duty = leg ? 0.25 : maxD / vn; travel = maxD; }
      this.legPhase[i] = q / duty;
      const stance = q < duty || moving < 0.02;
      const wa = 1 - g1, wb = g1 * (1 - g2), wc = g2;
      const A = GAIT[0][f], Bq = GAIT[1][f], C = GAIT[2][f];
      let fz: number, fy: number, bendK: number, hoof: number, t = 0;
      if (stance) {
        const u = moving < 0.02 ? 0.35 : q / duty;
        fz = travel * (0.5 - u); fy = 0;
        bendK = wa * at(A.sk, u) + wb * at(Bq.sk, u) + wc * at(C.sk, u);
        hoof = (wa * at(A.sh, u) + wb * at(Bq.sh, u) + wc * at(C.sh, u)) * moving;
      } else {
        t = (q - duty) / (1 - duty);
        fz = travel * (wa * at(A.z, t) + wb * at(Bq.z, t) + wc * at(C.z, t));
        fy = moving * (wa * A.lift * at(A.y, t) + wb * Bq.lift * at(Bq.y, t) + wc * C.lift * at(C.y, t) * lerp(0.92, 1.1, clamp((vig - 0.8) * 2)));
        bendK = wa * at(A.k, t) + wb * at(Bq.k, t) + wc * at(C.k, t);
        hoof = (wa * at(A.h, t) + wb * at(Bq.h, t) + wc * at(C.h, t)) * moving;
        if (leg) { fy *= 0.5; bendK = lerp(bendK, f ? -30 * DEG : 80 * DEG, 0.5); hoof *= 0.35; }
      }
      const restK = L.r3 - L.r2;
      bendK = lerp(restK, bendK, moving);
      const nomZ = L.cz + fz * dir + (leg ? 0 : g2 * (f ? 0.03 : 0.036)), nomX = L.cx * (1 + 0.18 * gz * f - 0.16 * g2) + (moving < 0.5 ? 0 : -bend * 0.02);

      // Planted hooves are pinned in world space; the residual is released smoothly into the swing.
      let px = nomX, pz = nomZ;
      const landed = stance && !this.down[i], lifted = !stance && this.down[i];
      const wx0 = this.x + s * (Xx * nomX + Zx * nomZ), wz0 = this.z + s * (Xz * nomX + Zz * nomZ);
      if (near && limp < 0.3 && airborne < 0.3) {
        const j = i * 2;
        if (landed || this.lock[j] === 0) { this.lock[j] = wx0; this.lock[j + 1] = wz0; }
        if (stance) {
          const dx = this.lock[j] - this.x, dz = this.lock[j + 1] - this.z;
          const mx = (dx * Xx + dz * Xz) / s, mz = (dx * Zx + dz * Zz) / (s * cp * cp);
          let ex = mx - nomX, ez = mz - nomZ;
          const e = Math.hypot(ex, ez), lim = moving < 0.02 ? 0.05 : 0.085;
          if (e > lim) {
            // out of reach: let the hoof scuff along instead of stretching the limb
            ex *= lim / e; ez *= lim / e;
            this.lock[j] = this.x + s * (Xx * (nomX + ex) + Zx * (nomZ + ez)); this.lock[j + 1] = this.z + s * (Xz * (nomX + ex) + Zz * (nomZ + ez));
          }
          this.slip[j] = ex; this.slip[j + 1] = ez;
          px += ex; pz += ez;
        } else {
          const r = 1 - smooth(0, 0.55, t);
          px += this.slip[j] * r; pz += this.slip[j + 1] * r;
        }
      } else this.lock[i * 2] = 0;

      const wx = this.x + s * (Xx * px + Zx * pz), wy = this.y + s * (Xy * px + Zy * pz), wz = this.z + s * (Xz * px + Zz * pz);
      if (ground && near) this.gOff[i] = damp(this.gOff[i], clamp((ground(wx, wz) - wy) / s, -0.1, 0.1), 26, dt);
      let gy = this.gOff[i] * (near ? 1 : 0) - this.air / s;
      if (airborne > 0) {
        // leaping: tuck everything
        fy = lerp(fy, f ? 0.17 : 0.12, airborne); pz = lerp(pz, L.cz + (f ? -0.02 : -0.05), airborne); bendK = lerp(bendK, f ? -96 * DEG : 108 * DEG, airborne); hoof = lerp(hoof, -80 * DEG, airborne); gy = lerp(gy, 0, airborne);
      }
      if (buckKick > 0 && !f) { fy += 0.17 * buckKick; pz -= 0.2 * buckKick; bendK = lerp(bendK, 40 * DEG, buckKick); hoof = lerp(hoof, -110 * DEG, buckKick); }
      if (paw > 0 && f && L.side === this.actionDir) {
        const c = fract(this.actionT * 2.1), back = c < 0.45 ? c / 0.45 : 1 - (c - 0.45) / 0.55;
        pz = lerp(pz, L.cz + 0.12 - 0.3 * back, paw); fy = lerp(fy, c < 0.45 ? 0 : 0.09 * Math.sin((Math.PI * (c - 0.45)) / 0.55), paw); bendK = lerp(bendK, c < 0.45 ? -12 * DEG : -72 * DEG, paw); hoof = lerp(hoof, c < 0.45 ? -26 * DEG : -70 * DEG, paw);
        if (c < 0.3 && this.onHoof && Math.random() < dt * 40) this.onHoof(1, wx, wy, wz, 1.1, this, i);
      }
      if (limp > 0) {
        const e = 0.4 + 0.6 * clamp(Math.abs(this.speed) / 5), a = T * (7.5 + i) + sd * 9 + i * 1.9;
        pz = lerp(pz, L.cz * 0.9 + 0.12 * Math.sin(a) * e, limp); fy = lerp(fy, 0.13 + 0.07 * Math.sin(a * 0.8 + 1) * e, limp); px = lerp(px, L.cx * (1.3 + 0.4 * Math.sin(a * 0.6)), limp);
        bendK = lerp(bendK, f ? (-58 - 30 * Math.sin(a)) * DEG : (98 + 22 * Math.sin(a)) * DEG, limp); hoof = lerp(hoof, -60 * DEG, limp); gy = lerp(gy, 0, limp);
      }
      this.solveLeg(i, px, fy + gy, pz, bendK, hoof, stance ? 0 : -bend * 0.2);

      this.toes[i * 3] = wx; this.toes[i * 3 + 1] = wy; this.toes[i * 3 + 2] = wz;
      if (limp < 0.4 && airborne < 0.5 && moving > 0.2) {
        const pow = clamp(v / 14, 0.12, 1.5) * (s / 2.9);
        if (landed) {
          const h = clamp(vig * (0.35 + 0.65 * g2 + 0.2 * g1), 0, 1.4);
          if (f) { sv[S.humpY] -= 0.24 * h; sv[S.maneY] -= 0.26 * h; sv[S.beardP] += 2.2 * h; sv[S.headP] -= 0.75 * h; sv[S.neckP] -= 0.42 * h; sv[S.bellyY] -= 0.13 * h; sv[S.maneP] += 0.5 * h; sv[S.earL] += 2 * h; sv[S.earR] += 2 * h; }
          else { sv[L.side > 0 ? S.hauL : S.hauR] -= 0.3 * h; sv[S.bellyY] -= 0.24 * h; sv[S.tail3P] += 1.6 * h; }
          this.onHoof?.(0, wx, wy + gy * s, wz, pow, this, i);
        } else if (lifted) this.onHoof?.(1, wx, wy + gy * s, wz, pow, this, i);
      }
      this.down[i] = stance;
    }

    /* --- write skin rows --- */
    for (let b = 0; b < NB; b++) {
      const r = b * 9, p = b * 3, o = off + b * 12, q = boneScale[b];
      const x = REST[p], y = REST[p + 1], z = REST[p + 2];
      for (let c = 0; c < 3; c++) {
        const a0 = R[r + c * 3] * q, a1 = R[r + c * 3 + 1] * q, a2 = R[r + c * 3 + 2] * q;
        out[o + c * 4] = a0; out[o + c * 4 + 1] = a1; out[o + c * 4 + 2] = a2; out[o + c * 4 + 3] = P[p + c] - (a0 * x + a1 * y + a2 * z);
      }
    }

    /* --- instance matrix (slope frame, optional tumble about the barrel) --- */
    const M = this.matrix;
    if (this.tumbleRoll !== 0 || this.tumblePitch !== 0) {
      rotate(0, -1, 0, this.tumblePitch, this.tumbleRoll);
      const cyc = 0.36, side = Math.abs(Math.sin(this.tumbleRoll)), over = Math.max(0, -Math.cos(this.tumbleRoll) * Math.cos(this.tumblePitch));
      const h = lerp(lerp(cyc, 0.2, side), 0.3, over);
      for (let c = 0; c < 3; c++) {
        const a = R[c], b2 = R[3 + c], d = R[6 + c];
        M[c * 4] = s * (Xx * a + Ux * b2 + Zx * d); M[c * 4 + 1] = s * (Xy * a + Uy * b2 + Zy * d); M[c * 4 + 2] = s * (Xz * a + Uz * b2 + Zz * d); M[c * 4 + 3] = 0;
      }
      M[12] = this.x + Ux * h * s - M[4] * cyc; M[13] = this.y + this.air + Uy * h * s - M[5] * cyc; M[14] = this.z + Uz * h * s - M[6] * cyc; M[15] = 1;
    } else {
      M[0] = s * Xx; M[1] = s * Xy; M[2] = s * Xz; M[3] = 0; M[4] = s * Ux; M[5] = s * Uy; M[6] = s * Uz; M[7] = 0;
      M[8] = s * Zx; M[9] = s * Zy; M[10] = s * Zz; M[11] = 0; M[12] = this.x; M[13] = this.y + this.air; M[14] = this.z; M[15] = 1;
    }
  }

  /** Analytic 3-segment solve: prescribed carpus/hock bend, two-bone IK for the rest, pose-exact at rest. */
  private solveLeg(i: number, fx: number, fy: number, fz: number, bendK: number, hoof: number, toeYaw: number) {
    const L = LEGS[i];
    let parent = L.parent;
    if (L.front) {
      // The shoulder blade glides with the stride and does roughly a quarter of the reach.
      joint(L.scap, B.chest, 0, clamp((fz - L.cz) * 1.15 - 0.05, -0.34, 0.34), 0, 0, clamp((fz - L.cz) * (fz - L.cz) * -0.35, -0.02, 0), 0);
      parent = L.scap;
    }
    place(L.upper, parent, 0, 0, 0);
    const u = L.upper * 3, hx = P[u], hy = P[u + 1], hz = P[u + 2];
    const ch = Math.cos(hoof), sh = -Math.sin(hoof);
    const dx = fx + L.fx - hx, dy = fy + L.fy * ch - L.fz * sh - hy, dz = fz + L.fy * sh + L.fz * ch - hz;
    const h = Math.sqrt(Math.max(1e-4, dx * dx + dy * dy - L.sx * L.sx));
    const rho = clamp(Math.atan2(dx, -dy) - Math.atan2(L.sx, h), -0.6, 0.6);
    let D = Math.hypot(dz, h), k = bendK, l23 = Math.sqrt(L.l2 * L.l2 + L.l3 * L.l3 + 2 * L.l2 * L.l3 * Math.cos(k));
    if (D > (L.l1 + l23) * 0.998) {
      const want = D / 0.998 - L.l1, max = (L.l2 + L.l3) * 0.9985;
      l23 = Math.min(want, max);
      k = Math.sign(k) * Math.acos(clamp((l23 * l23 - L.l2 * L.l2 - L.l3 * L.l3) / (2 * L.l2 * L.l3), -1, 1));
      D = Math.min(D, (L.l1 + l23) * 0.998);
    }
    D = Math.max(D, Math.abs(L.l1 - l23) + 0.004);
    const eps = Math.atan2(L.l3 * Math.sin(k), L.l2 + L.l3 * Math.cos(k)), aD = Math.atan2(dz, h);
    const a = Math.acos(clamp((L.l1 * L.l1 + D * D - l23 * l23) / (2 * L.l1 * D), -1, 1));
    const a1 = aD + (L.front ? -a : a);
    const kz = L.l1 * Math.sin(a1), kh = L.l1 * Math.cos(a1);
    const a2 = Math.atan2(D * Math.sin(aD) - kz, D * Math.cos(aD) - kh) - eps, a3 = a2 + k;
    limb(L.upper, rho, a1 - L.r1, 0); limb(L.lower, rho, a2 - L.r2, 0); limb(L.cannon, rho, a3 - L.r3, 0); limb(L.hoof, rho * 0.3, hoof, toeYaw);
    place(L.lower, L.upper, 0, 0, 0); place(L.cannon, L.lower, 0, 0, 0); place(L.hoof, L.cannon, 0, 0, 0);
  }

  /** Joint positions in world space (used by the skeleton overlay in the Motion Lab). */
  static readonly joints = P;
}
