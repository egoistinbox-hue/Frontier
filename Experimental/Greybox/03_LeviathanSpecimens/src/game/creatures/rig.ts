import { damp, lerp, sat, smooth } from "../core/util";
import type { Trail } from "../sim/trail";
import { Pose, type HeadRig } from "./heads";
import { MAX_BONES, TPB } from "./material";
import { neckPose, segmentOffsets, SPECIES, type Genome } from "./species";

/** Everything the rig needs to know about a creature; the simulation object satisfies this. */
export interface RigSource {
  genome: Genome;
  trail: Trail;
  dx: number;
  dy: number;
  dz: number;
  travel: number;
  gape: number;
  clench: number;
  spin: number;
  threat: number;
  gazeYaw: number;
  gazePitch: number;
  reach: number;
  raise: number;
  flare: number;
  heat: number;
  twist: number;
  cloak: number;
  /** 1 where legs or fins should fold against the body */
  tuck: number;
  lights: number;
  /** Things it has swallowed, as positions travelling down the body in segments. */
  bulges: number[];
  /** 0..1 pressure front that climbs from tail to head before a breath. */
  charge: number;
}
export interface GroundProbe {
  heightAt(x: number, z: number): number;
  water: number;
  /** Line of sight, when there is anything to hide behind. */
  los?(ax: number, ay: number, az: number, bx: number, by: number, bz: number, thermal?: boolean, solid?: boolean): number;
}

const NECK = 13;

export class SpineRig {
  readonly src: RigSource;
  readonly head: HeadRig;
  readonly pose: Pose;
  readonly nHead: number;
  readonly off: Float32Array;
  readonly rad: Float32Array;
  readonly length: number;
  /** Head first, then segments: x, y, z, up. */
  readonly pts: Float32Array;
  readonly dust: Float32Array;
  readonly wet: Float32Array;
  readonly sonar: Float32Array;
  readonly under: Uint8Array;
  /** 1 where something stands between the camera and that part of the body. */
  readonly hidden: Uint8Array;
  sonarPeak = 0;
  /** World transforms of the head bones, for lamps and effects. */
  readonly bp: Float32Array;
  readonly bq: Float32Array;
  hs = 1;
  private t = 0;
  private fresh = true;

  constructor(src: RigSource, head: HeadRig) {
    this.src = src;
    this.head = head;
    this.nHead = head.bones.length;
    this.pose = new Pose(this.nHead);
    const o = segmentOffsets(src.genome);
    this.off = o.off;
    this.rad = o.rad;
    this.length = o.length;
    const n = src.genome.segs;
    this.pts = new Float32Array((n + 1) * 6);
    this.dust = new Float32Array(n + 1);
    this.wet = new Float32Array(n + 1);
    this.sonar = new Float32Array(n + 1);
    this.under = new Uint8Array(n + 1);
    this.hidden = new Uint8Array(n + 1);
    this.bp = new Float32Array(this.nHead * 3);
    this.bq = new Float32Array(this.nHead * 4);
  }

  update(dt: number, out: Float32Array, row: number, ground: GroundProbe) {
    const L = this.src,
      g = L.genome,
      sp = SPECIES[g.strain.species],
      n = g.segs,
      P = this.pts,
      R = g.R;
    this.t += dt;
    const t = this.t + g.phase;
    L.trail.at(0, P, 0);
    for (let i = 0; i < n; i++) L.trail.at(this.off[i], P, (i + 1) * 6);

    // Raised neck: lift the leading segments, then re-space them from the base forward.
    const pose = neckPose(L.raise, L.gazeYaw, R),
      m = Math.min(NECK, n);
    if (L.raise > 0.01 || pose.side !== 0) {
      const H = pose.up,
        back = pose.back;
      const sway = Math.sin(t * 0.9) * R * 0.5 * L.raise + pose.side;
      for (let i = 0; i < m; i++) {
        const w = 1 - i / m,
          k = i * 6,
          l = smooth(0, 1, w);
        P[k] += (-L.dx * back + L.dz * sway) * w * w;
        P[k + 1] += H * l;
        P[k + 2] += (-L.dz * back - L.dx * sway) * w * w;
      }
      for (let i = m - 1; i >= 0; i--) {
        const a = i * 6,
          b = (i + 1) * 6,
          rest = i === 0 ? this.off[0] : this.off[i] - this.off[i - 1];
        const x = P[a] - P[b],
          y = P[a + 1] - P[b + 1],
          z = P[a + 2] - P[b + 2],
          q = rest / (Math.sqrt(x * x + y * y + z * z) || 1);
        P[a] = P[b] + x * q;
        P[a + 1] = P[b + 1] + y * q;
        P[a + 2] = P[b + 2] + z * q;
      }
    }

    const base = row * MAX_BONES * TPB * 4;
    this.sonarPeak = 0;
    const kd = Math.min(1, dt * 14);
    for (let i = 0; i <= n; i++) {
      const k = i * 6,
        r = i === 0 ? R : this.rad[i - 1];
      const gh = ground.heightAt(P[k], P[k + 2]),
        y = P[k + 1];
      const inW = y < ground.water + r * 0.3 && y > gh - r * 0.5;
      const buried = y < gh - r * 0.25;
      this.under[i] = y + r * 1.35 < gh ? 1 : 0;
      if (this.fresh) this.dust[i] = buried ? 1 : 0.42;
      if (inW) {
        this.wet[i] += (1 - this.wet[i]) * kd;
        this.dust[i] += (0.05 - this.dust[i]) * kd;
      } else if (buried) {
        this.dust[i] += (1 - this.dust[i]) * kd;
        this.wet[i] += (0 - this.wet[i]) * kd * 0.4;
      } else {
        this.wet[i] = damp(this.wet[i], 0, 0.12, dt);
        this.dust[i] = damp(this.dust[i], 0.36, 0.22, dt);
      }
      this.sonar[i] = Math.max(0, this.sonar[i] - dt * 0.24);
      this.sonarPeak = Math.max(this.sonarPeak, this.sonar[i]);
    }
    this.fresh = false;

    // --- body frames
    for (let i = 0; i < n; i++) {
      const k = (i + 1) * 6,
        a = i * 6,
        b = Math.min(n, i + 2) * 6;
      let zx = P[a] - P[b],
        zy = P[a + 1] - P[b + 1],
        zz = P[a + 2] - P[b + 2];
      const l = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1);
      zx *= l;
      zy *= l;
      zz *= l;
      let uy = P[k + 4],
        ux = P[k + 3],
        uz = P[k + 5];
      if (L.twist !== 0) {
        // corkscrew roll about the spine
        const w = L.twist * this.off[i],
          c = Math.cos(w),
          s = Math.sin(w);
        const cx = zy * uz - zz * uy,
          cy = zz * ux - zx * uz,
          cz = zx * uy - zy * ux;
        ux = ux * c + cx * s;
        uy = uy * c + cy * s;
        uz = uz * c + cz * s;
      }
      const o = base + (this.nHead + i) * TPB * 4;
      out[o] = P[k];
      out[o + 1] = P[k + 1];
      out[o + 2] = P[k + 2];
      out[o + 3] = this.rad[i];
      basis(zx, zy, zz, ux, uy, uz, out, o + 4);
      // bend at this joint, in the segment's own axes, pointing at the inside of the turn
      let bx = 0,
        by = 0;
      if (i < n - 1) {
        const ex = P[a] + P[b] - 2 * P[k],
          ey = P[a + 1] + P[b + 1] - 2 * P[k + 1],
          ez = P[a + 2] + P[b + 2] - 2 * P[k + 2],
          h = 2 * l;
        bx = (ex * AX[0] + ey * AX[1] + ez * AX[2]) * h;
        by = (ex * AY[0] + ey * AY[1] + ez * AY[2]) * h;
      }
      out[o + 16] = bx;
      out[o + 17] = by;
      let gulp = 0;
      for (const q of L.bulges) gulp += Math.exp(-(((i - q) / 1.8) ** 2));
      out[o + 3] = this.rad[i] * (1 + 0.2 * Math.min(1.4, gulp));
      out[o + 8] = L.flare * (0.72 + 0.28 * Math.sin(t * 4.2 - i * 0.55)) + 0.05 * Math.sin(t * 1.3 - i * 0.3) + 0.5 * Math.min(1.2, gulp);
      const front = 1 - L.charge,
        lit = L.charge > 0.01 ? smooth(front - 0.1, front + 0.05, i / n) * (0.85 + 0.15 * Math.sin(t * 17 - i * 0.9)) : 0;
      out[o + 9] = Math.max(L.heat * (0.7 + 0.3 * Math.sin(t * 6 - i * 0.8)), lit);
      out[o + 10] = this.dust[i + 1];
      out[o + 11] = this.wet[i + 1];
      out[o + 12] = this.sonar[i + 1];
      out[o + 13] = sp.id === "scyther" ? L.travel / (this.rad[i] * 1.62) - i * 0.145 : t * 0.55 + L.travel * 0.06 - i * 0.09;
      out[o + 14] = this.under[i + 1] ? 1 : L.tuck;
      out[o + 15] = L.cloak;
    }

    // --- head
    const h = this.head,
      hs = (this.hs = R * sp.headScale);
    let zx = P[0] - P[6],
      zy = P[1] - P[7],
      zz = P[2] - P[8];
    const l = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1);
    zx *= l;
    zy *= l;
    zz *= l;
    // a raised head levels out toward where the body is pointing, then follows its gaze
    const lv = sat(L.raise * 1.15);
    zx = lerp(zx, L.dx, lv);
    zy = lerp(zy, L.dy * 0.3, lv);
    zz = lerp(zz, L.dz, lv);
    // the curved neck already carries part of the turn; the collar only has to supply the rest
    const curved = Math.atan2(2 * pose.side, Math.max(1, this.off[m - 1])) * (1 - lv);
    const turn = L.gazeYaw - curved,
      cy = Math.cos(turn),
      sy = Math.sin(turn);
    const gx = zx * cy + zz * sy,
      gz = -zx * sy + zz * cy;
    const gy = zy + Math.tan(L.gazePitch);
    const gl = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
    const ux = lerp(P[3], 0, lv),
      uy = lerp(P[4], 1, lv),
      uz = lerp(P[5], 0, lv);
    this.bp[0] = P[0];
    this.bp[1] = P[1];
    this.bp[2] = P[2];
    basis(gx * gl, gy * gl, gz * gl, ux, uy, uz, this.bq, 0);
    h.animate(this.pose, {
      t,
      gape: sat(L.gape),
      clench: L.clench,
      spin: L.spin,
      threat: L.threat,
      gx: L.gazeYaw,
      gy: L.gazePitch,
      reach: L.reach,
    });
    const pr = this.pose.rot,
      pm = this.pose.mov;
    for (let i = 0; i < this.nHead; i++) {
      const b = h.bones[i];
      if (i > 0) {
        const p = b.parent;
        euler(b.r[0], b.r[1], b.r[2], Q1);
        const mx = pm[i * 3],
          my = pm[i * 3 + 1],
          mz = pm[i * 3 + 2];
        rot(Q1, 0, mx, my, mz);
        rot(this.bq, p * 4, (b.p[0] + V[0]) * hs, (b.p[1] + V[1]) * hs, (b.p[2] + V[2]) * hs);
        this.bp[i * 3] = this.bp[p * 3] + V[0];
        this.bp[i * 3 + 1] = this.bp[p * 3 + 1] + V[1];
        this.bp[i * 3 + 2] = this.bp[p * 3 + 2] + V[2];
        qmul(this.bq, p * 4, Q1, 0, Q2, 0);
        euler(pr[i * 3], pr[i * 3 + 1], pr[i * 3 + 2], Q1);
        qmul(Q2, 0, Q1, 0, this.bq, i * 4);
      }
      const o = base + i * TPB * 4;
      out[o] = this.bp[i * 3];
      out[o + 1] = this.bp[i * 3 + 1];
      out[o + 2] = this.bp[i * 3 + 2];
      out[o + 3] = hs;
      for (let q = 0; q < 4; q++) out[o + 4 + q] = this.bq[i * 4 + q];
      out[o + 8] = L.flare;
      out[o + 9] = Math.max(L.heat, L.lights * 0.55 - 0.35, L.charge > 0.9 ? 1 : 0);
      out[o + 10] = this.dust[0] * 0.9;
      out[o + 11] = this.wet[0];
      out[o + 12] = this.sonar[0];
      out[o + 13] = 0;
      out[o + 14] = 0;
      out[o + 15] = L.cloak;
      out[o + 16] = 0;
      out[o + 17] = 0;
    }
  }
  /** World position of a point in a head bone's local space. */
  bonePoint(b: number, p: readonly number[], out: { x: number; y: number; z: number }) {
    rot(this.bq, b * 4, p[0] * this.hs, p[1] * this.hs, p[2] * this.hs);
    out.x = this.bp[b * 3] + V[0];
    out.y = this.bp[b * 3 + 1] + V[1];
    out.z = this.bp[b * 3 + 2] + V[2];
    return out;
  }
  forward(b: number, out: { x: number; y: number; z: number }) {
    rot(this.bq, b * 4, 0, 0, 1);
    out.x = V[0];
    out.y = V[1];
    out.z = V[2];
    return out;
  }
}

/** Axes of the last frame built by `basis`. */
const AX = new Float32Array(3),
  AY = new Float32Array(3);
const V = new Float32Array(3),
  Q1 = new Float32Array(4),
  Q2 = new Float32Array(4);
function rot(q: Float32Array, o: number, x: number, y: number, z: number) {
  const a = q[o],
    b = q[o + 1],
    c = q[o + 2],
    w = q[o + 3];
  const tx = 2 * (b * z - c * y),
    ty = 2 * (c * x - a * z),
    tz = 2 * (a * y - b * x);
  V[0] = x + w * tx + b * tz - c * ty;
  V[1] = y + w * ty + c * tx - a * tz;
  V[2] = z + w * tz + a * ty - b * tx;
}
function qmul(a: Float32Array, i: number, b: Float32Array, j: number, o: Float32Array, k: number) {
  const ax = a[i],
    ay = a[i + 1],
    az = a[i + 2],
    aw = a[i + 3],
    bx = b[j],
    by = b[j + 1],
    bz = b[j + 2],
    bw = b[j + 3];
  o[k] = aw * bx + ax * bw + ay * bz - az * by;
  o[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** Rz * Ry * Rx */
function euler(x: number, y: number, z: number, o: Float32Array) {
  const c1 = Math.cos(x / 2),
    s1 = Math.sin(x / 2),
    c2 = Math.cos(y / 2),
    s2 = Math.sin(y / 2),
    c3 = Math.cos(z / 2),
    s3 = Math.sin(z / 2);
  o[0] = s1 * c2 * c3 - c1 * s2 * s3;
  o[1] = c1 * s2 * c3 + s1 * c2 * s3;
  o[2] = c1 * c2 * s3 - s1 * s2 * c3;
  o[3] = c1 * c2 * c3 + s1 * s2 * s3;
}
/** Quaternion whose +z is `z` and whose +y is as close as possible to `u`. */
function basis(zx: number, zy: number, zz: number, ux: number, uy: number, uz: number, o: Float32Array, k: number) {
  let xx = uy * zz - uz * zy,
    xy = uz * zx - ux * zz,
    xz = ux * zy - uy * zx;
  let l = Math.sqrt(xx * xx + xy * xy + xz * xz);
  if (l < 1e-4) {
    xx = zz;
    xy = 0;
    xz = -zx;
    l = Math.sqrt(xx * xx + xz * xz) || 1;
    if (l < 1e-4) {
      xx = 1;
      l = 1;
    }
  }
  xx /= l;
  xy /= l;
  xz /= l;
  const yx = zy * xz - zz * xy,
    yy = zz * xx - zx * xz,
    yz = zx * xy - zy * xx;
  AX[0] = xx;
  AX[1] = xy;
  AX[2] = xz;
  AY[0] = yx;
  AY[1] = yy;
  AY[2] = yz;
  const tr = xx + yy + zz;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    o[k + 3] = 0.25 / s;
    o[k] = (yz - zy) * s;
    o[k + 1] = (zx - xz) * s;
    o[k + 2] = (xy - yx) * s;
  } else if (xx > yy && xx > zz) {
    const s = 2 * Math.sqrt(1 + xx - yy - zz);
    o[k + 3] = (yz - zy) / s;
    o[k] = 0.25 * s;
    o[k + 1] = (yx + xy) / s;
    o[k + 2] = (zx + xz) / s;
  } else if (yy > zz) {
    const s = 2 * Math.sqrt(1 + yy - xx - zz);
    o[k + 3] = (zx - xz) / s;
    o[k] = (yx + xy) / s;
    o[k + 1] = 0.25 * s;
    o[k + 2] = (zy + yz) / s;
  } else {
    const s = 2 * Math.sqrt(1 + zz - xx - yy);
    o[k + 3] = (xy - yx) / s;
    o[k] = (zx + xz) / s;
    o[k + 1] = (zy + yz) / s;
    o[k + 2] = 0.25 * s;
  }
}
