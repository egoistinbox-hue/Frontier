// Per-animal procedural animation: continuous gaits + limb IK + spring-driven soft tissue.
//
// Every bison owns its own skeleton state. Trunk curves lead, and everything with
// mass hanging off the trunk (neck, skull, hump, belly, apron, beard, tail) follows
// through damped springs that react to the *actual* acceleration of the body, so
// turning, braking, landing and collisions all ripple through the animal.
import skel from './skeleton.json';
import { TAU, clamp, footAt, gaitAt, makeFoot, makeGait, makeTrunk, mix, smooth, trunkAt, wrap } from './gait';
import { legacyFoot, legacyTrunk } from './legacy';

export const BONES = skel.bones.map((b) => b.name);
export const BONE_COUNT = BONES.length;
export const TEX_W = BONE_COUNT * 3 + 3;
export const TEX_STRIDE = TEX_W * 4;
export interface Ground { height(x: number, z: number): number }
export type HoofFn = (b: Bison, leg: number, x: number, y: number, z: number, power: number) => void;

const id = (n: string) => BONES.indexOf(n);
const HUMP = 1, LUMBAR = 2, PELVIS = 3, BELLY = 4, NECK1 = 5, NECK2 = 6, HEAD = 7, JAW = 8, BEARD = 9, EARL = 10, EARR = 11, APRON = 12, TAIL = 13;
const SCAP = [id('scapL'), id('scapR')];
const LEG = [id('humerusL'), id('humerusR'), id('femurL'), id('femurR')];
const PARENT = skel.bones.map((b) => b.parent);
const REST = new Float64Array(BONE_COUNT * 3), OFF = new Float64Array(BONE_COUNT * 3);
skel.bones.forEach((b, i) => {
  for (let k = 0; k < 3; k++) {
    REST[i * 3 + k] = b.p[k];
    OFF[i * 3 + k] = b.p[k] - (b.parent >= 0 ? skel.bones[b.parent].p[k] : 0);
  }
});

// ---- limb tables ------------------------------------------------------------------------
// A limb is a coupled chain: one flexion parameter folds all joints together the way
// the reciprocal apparatus does, giving a unique, pop-free posture for any reach.
const N = 64, D2R = Math.PI / 180;
interface Limb { len: number[]; rest: number[]; reach: Float64Array; aim: Float64Array; j1: Float64Array; j2: Float64Array; toe: number; latRest: number; hoofY: number; hoofZ: number }
function limb(first: number, fore: boolean): Limb {
  const P = [0, 1, 2, 3].map((k) => [REST[(first + k) * 3], REST[(first + k) * 3 + 1], REST[(first + k) * 3 + 2]]);
  const len: number[] = [], rest: number[] = [];
  for (let k = 0; k < 3; k++) { const dy = P[k + 1][1] - P[k][1], dz = P[k + 1][2] - P[k][2]; len.push(Math.hypot(dy, dz)); rest.push(Math.atan2(dz, -dy)); }
  const reach = new Float64Array(N), aim = new Float64Array(N), j1 = new Float64Array(N), j2 = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    j1[i] = (fore ? 22 + 121 * u : -20 - 110 * u) * D2R;
    j2[i] = (fore ? -1 - 124 * Math.pow(u, 2.15) : 18 + 104 * u) * D2R;
    const a = j1[i], b = a + j2[i];
    const dy = -len[0] - len[1] * Math.cos(a) - len[2] * Math.cos(b), dz = len[1] * Math.sin(a) + len[2] * Math.sin(b);
    reach[i] = Math.hypot(dy, dz); aim[i] = Math.atan2(dz, -dy);
  }
  const toe = fore ? 0.300 : -0.880;
  return { len, rest, reach, aim, j1, j2, toe, latRest: Math.atan2(P[3][0] - P[0][0], P[0][1] - P[3][1]), hoofY: P[3][1], hoofZ: P[3][2] - toe };
}
const LIMB = [limb(LEG[0], true), limb(LEG[1], true), limb(LEG[2], false), limb(LEG[3], false)];
const TOE_X = [0.215, -0.215, 0.316, -0.316];

// ---- scratch ------------------------------------------------------------------------------
const W = new Float64Array(BONE_COUNT * 12);
const G9 = new Float64Array(9); // limb frame: columns left, up, forward
const gait = makeGait(), trunk = makeTrunk(), foot = makeFoot();

function joint(b: number, rx: number, ry: number, rz: number, sc: number, tx = 0, ty = 0, tz = 0) {
  const p = PARENT[b] * 12, o = b * 12, q = b * 3;
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const a = cy * cz + sy * sx * sz, b1 = -cy * sz + sy * sx * cz, c = sy * cx;
  const d = cx * sz, e = cx * cz, f = -sx;
  const g = -sy * cz + cy * sx * sz, h = sy * sz + cy * sx * cz, i = cy * cx;
  const ox = (OFF[q] + tx) * sc, oy = (OFF[q + 1] + ty) * sc, oz = (OFF[q + 2] + tz) * sc;
  for (let r = 0; r < 12; r += 4) {
    const x = W[p + r], y = W[p + r + 1], z = W[p + r + 2];
    W[o + r] = x * a + y * d + z * g;
    W[o + r + 1] = x * b1 + y * e + z * h;
    W[o + r + 2] = x * c + y * f + z * i;
    W[o + r + 3] = x * ox + y * oy + z * oz + W[p + r + 3];
  }
}
/** Orientation = limbFrame * Rz(lat) * Rx(a); position given. */
function limbBone(b: number, lat: number, a: number, x: number, y: number, z: number) {
  const o = b * 12, cl = Math.cos(lat), sl = Math.sin(lat), ca = Math.cos(a), sa = Math.sin(a);
  for (let r = 0; r < 3; r++) {
    const X = G9[r], Y = G9[r + 3], Z = G9[r + 6], k = o + r * 4;
    W[k] = X * cl + Y * sl;
    W[k + 1] = -X * sl * ca + Y * cl * ca + Z * sa;
    W[k + 2] = X * sl * sa - Y * cl * sa + Z * ca;
  }
  W[o + 3] = x; W[o + 7] = y; W[o + 11] = z;
}

// Spring channels (value, velocity pairs)
const enum S { Y, Pitch, Roll, NeckP, NeckY, HeadP, HeadY, HeadR, HumpY, HumpX, BellyY, BellyX, ApronP, ApronR, BeardP, BeardR, T1P, T2P, T3P, T4P, T1Y, T2Y, T3Y, T4Y, Count }

export type Fall = 0 | 1 | 2 | 3; // up, tumbling, down, getting up

export class Bison {
  // Kinematics, owned by the herd simulation.
  x = 0; y = 0; z = 0; heading = 0; speed = 0; yawRate = 0;
  // Morphology.
  scale = 1; bulk = 1; humpS = 1; headS = 1; seed = Math.random() * 100;
  tint: [number, number, number] = [1, 1, 1]; dust = 0.35;
  // Intent, 0..1 (smoothed here).
  charge = 0; alert = 0; graze = 0; tailUp = 0; lookYaw = 0; lookPitch = 0;
  // One-shot actions.
  hookT = -1; hookSide = 1; hookPow = 1; stumbleT = -1; shakeT = -1;
  leapT = -1; leapDur = 0.6; leapH = 1;
  fall: Fall = 0; fallT = 0; fallSide = 1; fallTurns = 0.25; airY = 0; airV = 0;
  // Animation state.
  phase = Math.random(); lead = Math.random() < 0.5 ? -1 : 1; leadS = 1; time = Math.random() * 50;
  legacy = false; frozen = false; joints: Float32Array | null = null;
  readonly load = new Float32Array(4);
  readonly foot = new Float32Array(12); // last hoof positions (world)
  private s = new Float64Array(S.Count * 2);
  private plant = new Float64Array(12); private drift = new Float64Array(8); private down = [true, true, true, true];
  private pCharge = 0; private pAlert = 0; private pGraze = 0; private pTail = 0; private pLookY = 0; private pLookP = 0;
  private slope = 0; private bank = 0; private baseY = NaN; private vPrev = 0; private yPrev = 0; private vyPrev = 0; private accel = 0; private hitGround = false;
  headX = 0; headY = 0; headZ = 0;

  constructor() { this.leadS = this.lead; }

  /** Kick the soft tissue / posture springs, e.g. on impact. */
  jolt(pitch: number, roll: number, yaw: number, drop = 0) {
    const s = this.s;
    s[S.Pitch * 2 + 1] += pitch; s[S.Roll * 2 + 1] += roll; s[S.Y * 2 + 1] -= drop;
    s[S.NeckP * 2 + 1] += pitch * 2.2; s[S.HeadP * 2 + 1] += pitch * 2.5;
    s[S.NeckY * 2 + 1] += yaw * 2; s[S.HeadY * 2 + 1] += yaw * 2.4; s[S.HeadR * 2 + 1] += roll * 2;
    s[S.HumpY * 2 + 1] -= drop * 0.6 + Math.abs(pitch) * 0.12; s[S.BellyY * 2 + 1] -= drop; s[S.BellyX * 2 + 1] += roll * 0.4; s[S.HumpX * 2 + 1] += roll * 0.3;
  }
  hook(side: number, power = 1) { this.hookT = 0; this.hookSide = side; this.hookPow = power; }
  leap(height: number, dur: number) { if (this.leapT < 0 && !this.fall) { this.leapT = 0; this.leapH = height; this.leapDur = dur; } }
  tumble(side: number, turns: number, up: number) {
    this.fall = 1; this.fallT = 0; this.fallSide = side; this.fallTurns = turns; this.airV = up; this.airY = Math.max(0, this.airY); this.leapT = -1; this.hookT = -1; this.hitGround = false;
  }
  reset() { this.s.fill(0); this.fall = 0; this.leapT = this.hookT = this.stumbleT = this.shakeT = -1; this.airY = this.airV = 0; this.baseY = NaN; this.down.fill(true); this.vPrev = this.speed; this.accel = 0; this.pCharge = this.pTail = 0; }

  /**
   * Advance the animation and write the skinning palette.
   * detail 0: planted hooves + per-hoof terrain, 1: per-hoof terrain, 2: flat approximation.
   */
  update(dt: number, ground: Ground, detail: number, out: Float32Array, o: number, onHoof?: HoofFn) {
    const sc = this.scale, s = this.s, size = Math.sqrt(sc);
    if (this.frozen) dt = 0;
    this.time += dt;
    const t = this.time + this.seed;
    const ease = (r: number) => 1 - Math.exp(-r * dt);
    this.pCharge += (this.charge - this.pCharge) * ease(5);
    this.pAlert += (this.alert - this.pAlert) * ease(4);
    this.pGraze += (this.graze - this.pGraze) * ease(2.2);
    this.pTail += (this.tailUp - this.pTail) * ease(4);
    this.pLookY += (clamp(this.lookYaw, -1.1, 1.1) - this.pLookY) * ease(6);
    this.pLookP += (this.lookPitch - this.pLookP) * ease(5);
    this.leadS += clamp(this.lead - this.leadS, -dt * 3.2, dt * 3.2);

    const g = gaitAt(this.speed / size, this.leadS, gait);
    const moving = 1 - g.idle;
    const period = this.legacy ? (g.gallop > 0.5 || this.speed > 2.5 ? 0.72 : g.trot > 0.5 || this.speed > 1 ? 0.92 : 1.3) : g.period;
    if (this.legacy && this.speed > 2.5) { g.gallop = 1; g.trot = g.walk = 0; } else if (this.legacy && this.speed > 1) { g.trot = 1; g.gallop = g.walk = 0; }
    if (dt > 0) this.phase = wrap(this.phase + (dt / (period * size)) * moving);
    const p = this.phase;
    // No two strides are identical.
    const vary = 1 + 0.10 * Math.sin(t * 0.83 + this.seed) + 0.07 * Math.sin(t * 2.1 + this.seed * 3);
    const tk = trunkAt(p, g, this.leadS, vary * (1 + 0.14 * this.pCharge), trunk);
    if (this.legacy) legacyTrunk(p, g, tk);

    // ---- ground ----
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    const fx = sh, fz = ch, lx = ch, lz = -sh;
    let hF: number, hH: number, hL = 0;
    if (detail < 2) {
      hF = ground.height(this.x + fx * 0.55 * sc, this.z + fz * 0.55 * sc);
      hH = ground.height(this.x - fx * 0.9 * sc, this.z - fz * 0.9 * sc);
      hL = ground.height(this.x + lx * 0.4 * sc, this.z + lz * 0.4 * sc) - ground.height(this.x - lx * 0.4 * sc, this.z - lz * 0.4 * sc);
    } else hF = hH = ground.height(this.x, this.z);
    const base = hF * 0.6 + hH * 0.4;
    if (this.baseY !== this.baseY || Math.abs(this.baseY - base) > 3) this.baseY = base;
    this.baseY += (base - this.baseY) * (dt > 0 ? ease(22) : 1);
    this.slope += (Math.atan2(hH - hF, 1.45 * sc) - this.slope) * (dt > 0 ? ease(12) : 1);
    this.bank += (Math.atan2(hL, 0.8 * sc) * 0.45 - this.bank) * (dt > 0 ? ease(8) : 1);
    this.y = this.baseY;

    // ---- actions ----
    let aPitch = 0, aY = 0, aNeck = 0, aHead = 0, aHeadYaw = 0, aHeadRoll = 0, aRoll = 0, tuckF = 0, tuckH = 0, airborne = 0, legZF = 0, legZH = 0, aJaw = 0;
    aPitch += this.pCharge * 0.045; aY -= this.pCharge * 0.05 * moving;
    aNeck += this.pCharge * 0.42 - this.pAlert * 0.30;
    aHead += this.pCharge * 0.20 + this.pAlert * 0.10 - this.pGraze * 0.10; aPitch += this.pGraze * 0.035;
    const gz = this.pGraze;
    if (this.hookT >= 0) {
      // Dip, then a violent rising sweep of the skull with the whole forehand behind it.
      this.hookT += dt; const h = this.hookT, w = this.hookPow;
      const dip = smooth(0, 0.07, h) * (1 - smooth(0.07, 0.16, h)), toss = smooth(0.07, 0.19, h) * (1 - smooth(0.24, 0.62, h));
      aNeck += (0.34 * dip - 0.88 * toss) * w; aHead += (0.24 * dip - 0.52 * toss) * w;
      aHeadYaw += this.hookSide * 0.62 * toss * w; aHeadRoll -= this.hookSide * 0.55 * toss * w;
      aPitch += (0.07 * dip - 0.17 * toss) * w; aY += (-0.08 * dip + 0.07 * toss) * w; aRoll -= this.hookSide * 0.10 * toss * w;
      if (h > 0.7) { this.hookT = -1; this.shakeT = 0; }
    }
    if (this.shakeT >= 0) {
      this.shakeT += dt; const k = Math.exp(-this.shakeT * 3.2) * smooth(0, 0.08, this.shakeT);
      aHeadYaw += 0.34 * k * Math.sin(this.shakeT * 27); aHeadRoll += 0.30 * k * Math.sin(this.shakeT * 27 + 1.1);
      if (this.shakeT > 1.3) this.shakeT = -1;
    }
    if (this.stumbleT >= 0) {
      this.stumbleT += dt; const h = this.stumbleT, k = smooth(0, 0.13, h) * (1 - smooth(0.26, 0.85, h));
      aPitch += 0.30 * k; aY -= 0.24 * k; aNeck -= 0.38 * k; aHead += 0.10 * k; tuckF = Math.max(tuckF, 0.5 * k); aRoll += this.fallSide * 0.12 * k;
      if (h > 0.9) this.stumbleT = -1;
    }
    let lift = 0;
    if (this.leapT >= 0) {
      this.leapT += dt; const k = clamp(this.leapT / this.leapDur);
      lift = this.leapH * 4 * k * (1 - k); airborne = smooth(0.0, 0.06, k) * (1 - smooth(0.94, 1, k));
      aPitch += mix(-0.34, 0.26, smooth(0.10, 0.88, k)) * airborne; aNeck += mix(-0.30, -0.16, k) * airborne;
      tuckF = Math.max(tuckF, smooth(0.02, 0.22, k) * (1 - smooth(0.55, 0.92, k)));
      tuckH = Math.max(tuckH, smooth(0.30, 0.55, k) * (1 - smooth(0.80, 1, k)));
      legZF = mix(0.30, 0.62, smooth(0.5, 0.95, k)) * airborne; legZH = mix(-0.62, 0.42, smooth(0.22, 0.95, k)) * airborne;
      if (k >= 1) {
        this.leapT = -1; this.jolt(1.5, 0, 0, 2.6); this.phase = wrap(g.phase[this.lead > 0 ? 0 : 1]);
        if (onHoof) for (let i = 0; i < 4; i++) onHoof(this, i, this.x + fx * (i < 2 ? 0.7 : -0.7) * sc + lx * TOE_X[i], this.y, this.z + fz * (i < 2 ? 0.7 : -0.7) * sc + lz * TOE_X[i], 2.2);
      }
    }
    // ---- tumble ----
    let limp = 0, roll0 = 0, sink = 0;
    if (this.fall) {
      this.fallT += dt;
      this.airV -= 14 * dt; this.airY += this.airV * dt;
      if (this.airY <= 0) {
        if (this.airV < -1.5 && this.fall === 1) { if (!this.hitGround && onHoof) for (let i = 0; i < 4; i++) onHoof(this, i, this.x + (Math.random() - 0.5) * 1.6, this.y, this.z + (Math.random() - 0.5) * 1.6, 3); this.jolt(-1.2, this.fallSide * 2, 1, 2); this.hitGround = true; }
        this.airY = 0; this.airV = this.airV < -2.5 ? -this.airV * 0.28 : 0;
      }
      const turn = this.fallTurns * TAU, durA = 0.42 + 0.62 * this.fallTurns;
      if (this.fall === 1) { const k = clamp(this.fallT / durA); roll0 = turn * (1 - (1 - k) * (1 - k)); limp = smooth(0, 0.18, this.fallT); if (k >= 1 && this.airY === 0) { this.fall = 2; this.fallT = 0; } }
      else if (this.fall === 2) { roll0 = turn; limp = 1; if (this.fallT > 0.75) { this.fall = 3; this.fallT = 0; } }
      else { const k = clamp(this.fallT / 0.95); roll0 = mix(turn, Math.round(this.fallTurns + 0.01) * TAU, smooth(0.05, 0.75, k)); limp = 1 - smooth(0.35, 0.95, k); aPitch += -0.22 * Math.sin(Math.PI * smooth(0.3, 1, k)); if (k >= 1) { this.fall = 0; this.down.fill(false); this.shakeT = 0; } }
      const c = Math.cos(roll0); sink = -(1 - Math.abs(c)) * 0.56 - (c < 0 ? -c * 0.42 : 0) - limp * 0.10; roll0 *= this.fallSide;
      lift += this.airY / sc;
    }

    // ---- soft tissue springs ----
    const lat = this.speed * this.yawRate; // lateral acceleration
    if (dt > 0) {
      const a = clamp((this.speed - this.vPrev) / dt, -18, 14); this.vPrev = this.speed;
      this.accel += (a - this.accel) * ease(9);
      const yNow = this.baseY + tk.y + s[S.Y * 2] + lift, vy = clamp((yNow - this.yPrev) / dt, -9, 9); this.yPrev = yNow;
      const ay = clamp((vy - this.vyPrev) / dt, -60, 60); this.vyPrev = vy;
      const steps = Math.min(6, Math.ceil(dt / 0.0125)), h = dt / steps;
      const sp = (i: number, target: number, f: number, z: number) => { const w = TAU * f, k = i * 2; s[k + 1] += (w * w * (target - s[k]) - 2 * z * w * s[k + 1]) * h; s[k] += s[k + 1] * h; };
      const turn = clamp(lat / 9.81, -0.9, 0.9), acc = this.accel;
      const nod = tk.nod * (this.legacy ? 0 : 1), live = this.legacy ? 0 : 1;
      for (let n = 0; n < steps; n++) {
        sp(S.Y, 0, 2.6, 0.42); sp(S.Pitch, live * clamp(acc * -0.011, -0.12, 0.10), 2.1, 0.5); sp(S.Roll, live * clamp(-turn * 0.24, -0.2, 0.2), 1.7, 0.5);
        // Heavy skull on a ligament-sprung neck.
        sp(S.NeckP, live * clamp(-acc * 0.010, -0.14, 0.16) + ay * live * -0.0022, 2.9, 0.34); sp(S.HeadP, s[S.NeckP * 2] * 0.55 + ay * live * -0.0016, 3.6, 0.32);
        sp(S.NeckY, live * clamp(this.yawRate * 0.30, -0.42, 0.42), 2.0, 0.55); sp(S.HeadY, s[S.NeckY * 2] * 0.7, 2.6, 0.45); sp(S.HeadR, live * turn * 0.16, 2.3, 0.4);
        sp(S.HumpY, live * ay * -0.0011, 5.2, 0.20); sp(S.HumpX, live * turn * -0.05, 4.2, 0.22);
        sp(S.BellyY, live * ay * -0.0019, 3.9, 0.17); sp(S.BellyX, live * turn * -0.07, 3.0, 0.2);
        sp(S.ApronP, live * (acc * 0.016 + ay * 0.004), 2.4, 0.20); sp(S.ApronR, live * turn * -0.22, 2.0, 0.24);
        sp(S.BeardP, live * (acc * 0.02 + this.speed * 0.012 + ay * 0.005) - s[S.NeckP * 2] - nod * 0.8, 2.1, 0.16); sp(S.BeardR, live * turn * -0.3, 1.9, 0.2);
        const raise = this.pTail * 0.62 + g.gallop * 0.40 + g.trot * 0.10 + tk.pitch * 0.9 * live, whip = 0.20 * Math.sin(t * 1.7 + this.seed) * (1 - 0.5 * g.gallop) + g.gallop * live * 0.12 * Math.sin(TAU * p + 0.6);
        sp(S.T1P, raise * 0.85, 2.7, 0.35); sp(S.T2P, raise * 0.62 + s[S.T1P * 2 + 1] * -0.05, 2.3, 0.26); sp(S.T3P, raise * 0.42 + s[S.T2P * 2 + 1] * -0.05, 2.0, 0.22); sp(S.T4P, raise * 0.30 + s[S.T3P * 2 + 1] * -0.05, 1.8, 0.2);
        sp(S.T1Y, whip - turn * 0.3, 2.4, 0.3); sp(S.T2Y, whip * 0.8 + s[S.T1Y * 2] * 0.25, 1.9, 0.22); sp(S.T3Y, whip * 0.6 + s[S.T2Y * 2] * 0.35, 1.7, 0.2); sp(S.T4Y, s[S.T3Y * 2] * 0.55, 1.5, 0.18);
      }
      for (const [i, m] of LIMITS) { const k = i * 2; if (s[k] > m) { s[k] = m; if (s[k + 1] > 0) s[k + 1] *= -0.2; } else if (s[k] < -m) { s[k] = -m; if (s[k + 1] < 0) s[k + 1] *= -0.2; } }
    }

    // ---- trunk ----
    const ground0 = this.slope * (1 - 0.6 * airborne), calm = 1 - limp;
    const pitch = (tk.pitch + s[S.Pitch * 2]) * calm + aPitch + ground0;
    const roll = (tk.roll + s[S.Roll * 2] + this.bank) * calm + aRoll + roll0;
    const yaw = this.heading + tk.yaw * calm;
    const crouch = this.legacy ? 0 : -0.045 * g.gallop - 0.012 * g.trot;
    const breath = Math.sin(t * mix(1.5, 5.2, g.gallop)) * mix(0.006, 0.010, g.gallop);
    const by = (REST[1] + tk.y * calm + s[S.Y * 2] + crouch + aY + sink + lift) * sc;
    const bx = tk.sway * calm * sc, bz = tk.surge * calm * sc;
    {
      const cx = Math.cos(pitch), sx = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), cz = Math.cos(roll), sz = Math.sin(roll);
      W[0] = cy * cz + sy * sx * sz; W[1] = -cy * sz + sy * sx * cz; W[2] = sy * cx; W[3] = this.x + lx * bx + fx * bz;
      W[4] = cx * sz; W[5] = cx * cz; W[6] = -sx; W[7] = this.baseY + by;
      W[8] = -sy * cz + cy * sx * sz; W[9] = sy * sz + cy * sx * cz; W[10] = cy * cx; W[11] = this.z + lz * bx + fz * bz;
    }
    const bendYaw = tk.bend + clamp(-this.yawRate * 0.16, -0.2, 0.2) * (this.legacy ? 0.3 : 1);
    joint(HUMP, 0, 0, s[S.HumpX * 2] * 0.8, sc, s[S.HumpX * 2] * 0.5, s[S.HumpY * 2], 0);
    joint(LUMBAR, tk.lumbar * calm, bendYaw * 0.4, 0, sc);
    joint(PELVIS, tk.pelvis * calm - limp * 0.18, bendYaw * 0.6, tk.pelvisRoll * calm, sc);
    joint(BELLY, 0, 0, s[S.BellyX * 2], sc, s[S.BellyX * 2] * 0.4, s[S.BellyY * 2] + breath, 0);
    joint(APRON, s[S.ApronP * 2], 0, s[S.ApronR * 2], sc);
    // The skull holds its line against the rocking trunk, then nods with the forehand.
    const hold = this.legacy ? 0 : -0.62 * (tk.pitch * calm) - 0.35 * ground0;
    const nk = aNeck + tk.nod * calm + s[S.NeckP * 2] + hold + 0.05 * g.gallop + this.pLookP * 0.4 + limp * (0.15 + 0.25 * Math.sin(t * 5)) + 0.022 * Math.sin(t * 1.1) * g.idle;
    const ny = this.pLookY + s[S.NeckY * 2] + 0.06 * Math.sin(t * 0.57) * g.idle + limp * 0.3 * Math.sin(t * 3.7);
    const nr = aHeadRoll + s[S.HeadR * 2] - tk.roll * 0.6 * calm;
    joint(NECK1, nk * 0.42 + gz * 0.60, ny * 0.30, nr * 0.15, sc, 0, -0.13 * gz, 0.05 * gz);
    joint(NECK2, nk * 0.34 + gz * 0.42, ny * 0.32, nr * 0.35, sc, 0, -0.03 * gz, 0.05 * gz);
    joint(HEAD, nk * 0.24 + aHead + s[S.HeadP * 2] + this.pLookP * 0.6, ny * 0.38 + aHeadYaw + s[S.HeadY * 2], nr * 0.5, sc);
    aJaw += this.pGraze * (0.07 + 0.06 * Math.sin(t * 7.5)) + g.gallop * (0.07 + 0.05 * Math.sin(TAU * p + 1)) + this.pCharge * 0.06 + (this.hookT >= 0 ? 0.16 : 0) + limp * 0.12;
    joint(JAW, aJaw, 0, 0, sc);
    joint(BEARD, clamp(s[S.BeardP * 2], -0.7, 0.8) - aJaw * 0.4, 0, clamp(s[S.BeardR * 2], -0.5, 0.5), sc);
    const back = this.pCharge * 0.5 + g.gallop * 0.28, flick = Math.pow(Math.max(0, Math.sin(t * 0.9 + this.seed)), 14) * 0.6 * (1 - g.gallop);
    joint(EARL, 0.1 + tk.nod * 0.8, -back - flick, -0.18 * back + s[S.HeadP * 2 + 1] * 0.02, sc);
    joint(EARR, 0.1 + tk.nod * 0.8, back + flick * 0.6, 0.18 * back - s[S.HeadP * 2 + 1] * 0.02, sc);
    for (let i = 0; i < 4; i++) joint(TAIL + i, s[(S.T1P + i) * 2] + (this.legacy ? 0.2 : 0), s[(S.T1Y + i) * 2] * 0.45, s[(S.T1Y + i) * 2] * 0.55, sc);
    const hw = HEAD * 12; this.headX = W[hw + 3] + W[hw + 2] * 0.45 * sc; this.headY = W[hw + 7] + W[hw + 6] * 0.45 * sc; this.headZ = W[hw + 11] + W[hw + 10] * 0.45 * sc;

    // ---- limbs ----
    const inBody = limp > 0.02 || airborne > 0.02, tilt = airborne * pitch * 0.75;
    if (limp > 0.02) { // limb frame follows the rolling trunk
      for (let r = 0; r < 3; r++) { G9[r] = W[r * 4]; G9[r + 3] = W[r * 4 + 1]; G9[r + 6] = W[r * 4 + 2]; }
    } else {
      const c = Math.cos(tilt), sT = Math.sin(tilt);
      G9[0] = lx; G9[1] = 0; G9[2] = lz; G9[3] = fx * sT; G9[4] = c; G9[5] = fz * sT; G9[6] = fx * c; G9[7] = -sT; G9[8] = fz * c;
    }
    const narrow = 1 - 0.24 * g.gallop;
    for (let i = 0; i < 4; i++) {
      const fore = i < 2, L = LIMB[i], b0 = LEG[i], q = wrap(p - g.phase[i]), side = i & 1 ? -1 : 1;
      const f = this.legacy ? legacyFoot(q, g, fore, foot) : footAt(q, g, fore, foot);
      if (fore) {
        // Scapula glides over the ribs: swings with the limb, rides up under load.
        const reachF = clamp((f.z + legZF) / 0.65, -1.2, 1.2), k = this.legacy ? 0 : 1;
        joint(SCAP[i], k * (-0.235 * reachF * calm - 0.06 * f.swing), 0, k * side * 0.02 * f.load, sc, 0, k * (0.040 * f.load * moving - 0.018), k * 0.02 * reachF);
      }
      // Limb root in world space.
      const par = PARENT[b0] * 12, q3 = b0 * 3, ox = OFF[q3] * sc, oy = OFF[q3 + 1] * sc, oz = OFF[q3 + 2] * sc;
      const jx = W[par] * ox + W[par + 1] * oy + W[par + 2] * oz + W[par + 3], jy = W[par + 4] * ox + W[par + 5] * oy + W[par + 6] * oz + W[par + 7], jz = W[par + 8] * ox + W[par + 9] * oy + W[par + 10] * oz + W[par + 11];
      let tx: number, ty: number, tz: number, hoof = f.pitch, gy = 0;
      if (inBody) {
        const kick = limp * 0.22 * Math.sin(t * 9 + i * 1.7), tk2 = fore ? tuckF : tuckH;
        const X = TOE_X[i] * sc, Z = (L.toe + (fore ? legZF : legZH) * (1 - limp) + kick) * sc, Y = -(REST[1] - 0.10) * sc + (tk2 * (fore ? 0.52 : 0.46) + limp * (0.30 + kick * 0.5)) * sc;
        hoof = mix(tk2 * 1.3, 0.5, limp);
        tx = W[3] + G9[0] * X + G9[3] * Y + G9[6] * Z; ty = W[7] + G9[1] * X + G9[4] * Y + G9[7] * Z; tz = W[11] + G9[2] * X + G9[5] * Y + G9[8] * Z;
        this.down[i] = false; this.load[i] = 0; this.drift[i * 2] = this.drift[i * 2 + 1] = 0;
        const fy = L.hoofY * Math.cos(hoof) - L.hoofZ * Math.sin(hoof), fz2 = L.hoofY * Math.sin(hoof) + L.hoofZ * Math.cos(hoof);
        tx += (G9[3] * fy + G9[6] * fz2) * sc; ty += (G9[4] * fy + G9[7] * fz2) * sc; tz += (G9[5] * fy + G9[8] * fz2) * sc;
      } else {
        const zc = this.legacy ? 0 : fore ? 0.075 * g.gallop + 0.02 * g.trot : 0.05 * g.gallop;
        const X = TOE_X[i] * narrow * sc, Z = (L.toe + f.z + zc) * sc;
        tx = this.x + lx * X + fx * Z; tz = this.z + lz * X + fz * Z;
        const k3 = i * 3, k2 = i * 2;
        if (detail === 0 && dt > 0 && moving > 0.02) {
          if (f.ground) {
            if (!this.down[i]) { this.plant[k3] = tx + this.drift[k2]; this.plant[k3 + 2] = tz + this.drift[k2 + 1]; }
            const ex = this.plant[k3] - tx, ez = this.plant[k3 + 2] - tz, e = Math.hypot(ex, ez);
            if (e > 0.42 * sc) { this.plant[k3] = tx + ex * 0.42 * sc / e; this.plant[k3 + 2] = tz + ez * 0.42 * sc / e; }
            this.drift[k2] = this.plant[k3] - tx; this.drift[k2 + 1] = this.plant[k3 + 2] - tz;
          } else { const d = Math.exp(-dt * 11); this.drift[k2] *= d; this.drift[k2 + 1] *= d; }
          tx += this.drift[k2]; tz += this.drift[k2 + 1];
        }
        gy = detail < 2 ? ground.height(tx, tz) : this.baseY;
        if (f.ground && !this.down[i] && onHoof && moving > 0.3) onHoof(this, i, tx, gy, tz, mix(0.35, 1, g.gallop) * (0.7 + 0.03 * this.speed) * sc);
        this.down[i] = f.ground;
        ty = gy + (f.y + (fore ? tuckF : tuckH) * 0.25) * sc;
        this.foot[k3] = tx; this.foot[k3 + 1] = ty; this.foot[k3 + 2] = tz;
        this.load[i] = f.load * moving;
        hoof += this.slope * (f.ground ? 1 : 0.5);
        const fy = L.hoofY * Math.cos(hoof) - L.hoofZ * Math.sin(hoof), fz2 = L.hoofY * Math.sin(hoof) + L.hoofZ * Math.cos(hoof);
        tx += fx * fz2 * sc; ty += fy * sc; tz += fz * fz2 * sc;
      }
      // Reach -> coupled flexion -> joint angles.
      const dx = tx - jx, dy = ty - jy, dz = tz - jz;
      const dl = dx * G9[0] + dy * G9[1] + dz * G9[2], du = dx * G9[3] + dy * G9[4] + dz * G9[5], df = dx * G9[6] + dy * G9[7] + dz * G9[8];
      const dv = Math.sqrt(du * du + dl * dl), D = Math.sqrt(dv * dv + df * df) / sc, R = L.reach;
      let lo = 0, hi = N - 1, u: number;
      if (D >= R[0]) u = 0; else if (D <= R[hi]) u = hi; else { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (R[m] > D) lo = m; else hi = m; } u = lo + (R[lo] - D) / (R[lo] - R[hi]); }
      const u0 = Math.min(N - 2, u | 0), uf = u - u0;
      const th1 = Math.atan2(df, dv) - mix(L.aim[u0], L.aim[u0 + 1], uf), th2 = th1 + mix(L.j1[u0], L.j1[u0 + 1], uf), th3 = th2 + mix(L.j2[u0], L.j2[u0 + 1], uf);
      const lt = clamp(Math.atan2(dl, Math.max(0.05 * sc, -du)) - L.latRest, -0.75, 0.75);
      let px = jx, py = jy, pz = jz;
      for (let k = 0; k < 3; k++) {
        const b = b0 + k; limbBone(b, lt, -((k === 0 ? th1 : k === 1 ? th2 : th3) - L.rest[k]), px, py, pz);
        const o3 = (b + 1) * 3, X = OFF[o3] * sc, Y = OFF[o3 + 1] * sc, Z = OFF[o3 + 2] * sc, m = b * 12;
        px += W[m] * X + W[m + 1] * Y + W[m + 2] * Z; py += W[m + 4] * X + W[m + 5] * Y + W[m + 6] * Z; pz += W[m + 8] * X + W[m + 9] * Y + W[m + 10] * Z;
      }
      limbBone(b0 + 3, lt * (f.ground && !inBody ? 0.1 : 0.7), hoof, px, py, pz);
    }

    if (this.joints) for (let b = 0; b < BONE_COUNT; b++) { this.joints[b * 3] = W[b * 12 + 3]; this.joints[b * 3 + 1] = W[b * 12 + 7]; this.joints[b * 3 + 2] = W[b * 12 + 11]; }
    // ---- palette ----
    for (let b = 0; b < BONE_COUNT; b++) {
      const m = b * 12, w = o + m, rx = REST[b * 3], ry = REST[b * 3 + 1], rz = REST[b * 3 + 2];
      let s0 = sc, s1 = sc, s2 = sc;
      if (b === HUMP) { s0 *= this.humpS * 0.5 + 0.5; s1 *= this.humpS; } else if (b === HEAD || b === JAW || b === BEARD) { s0 *= this.headS; s1 *= this.headS; s2 *= this.headS; } else if (b === BELLY || b === LUMBAR) s0 *= this.bulk;
      for (let r = 0; r < 12; r += 4) {
        const a = W[m + r] * s0, c = W[m + r + 1] * s1, d = W[m + r + 2] * s2;
        out[w + r] = a; out[w + r + 1] = c; out[w + r + 2] = d;
        out[w + r + 3] = W[m + r + 3] - a * rx - c * ry - d * rz;
      }
    }
    const e = o + BONE_COUNT * 12;
    out[e] = this.tint[0]; out[e + 1] = this.tint[1]; out[e + 2] = this.tint[2]; out[e + 3] = this.dust;
    for (let i = 0; i < 4; i++) out[e + 4 + i] = this.load[i] * (this.legacy ? 0 : 1);
    out[e + 8] = this.speed; out[e + 9] = this.seed; out[e + 10] = this.pCharge; out[e + 11] = t;
  }
}
const LIMITS: [number, number][] = [[S.Y, 0.34], [S.Pitch, 0.4], [S.Roll, 0.45], [S.NeckP, 0.55], [S.NeckY, 0.7], [S.HeadP, 0.5], [S.HeadY, 0.6], [S.HeadR, 0.5], [S.HumpY, 0.055], [S.HumpX, 0.06], [S.BellyY, 0.07], [S.BellyX, 0.12], [S.ApronP, 0.42], [S.ApronR, 0.4], [S.BeardP, 0.8], [S.BeardR, 0.6], [S.T1P, 1.3], [S.T2P, 1.0], [S.T3P, 0.9], [S.T4P, 0.9], [S.T1Y, 0.7], [S.T2Y, 0.8], [S.T3Y, 0.9], [S.T4Y, 0.9]];
