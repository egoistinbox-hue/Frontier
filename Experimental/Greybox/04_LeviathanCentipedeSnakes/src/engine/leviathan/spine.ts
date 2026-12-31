/**
 * Leviathan spine.
 *
 * The head lays down a trail of particles at fixed spacing and the body rides that trail, sampled by
 * arc length. Because length is the parameter, the body cannot stretch. Particles are world-fixed and
 * dynamic, so bumps displace the trail and the wave travels and settles. A curvature limit removes kinks,
 * and a final arc-length pass evens out node spacing through the neck after posture offsets.
 */
import * as T from "three";
import { clamp, lerp } from "../core";

export const K = 64;
export const ROWS = 24;
/** Nodes that flex freely between the head and the trail-locked body. */
const NECK = 24;
export const GROUND = 0,
  AIR = 1,
  BURROW = 2,
  WATERY = 3,
  CLIMB = 4;

/** One texture row per Leviathan: [position.xyz, girth] [quaternion] per node. */
export class SpineAtlas {
  data = new Float32Array(K * 2 * ROWS * 4);
  tex: T.DataTexture;
  constructor() {
    this.tex = new T.DataTexture(this.data, K * 2, ROWS, T.RGBAFormat, T.FloatType);
    this.tex.minFilter = this.tex.magFilter = T.NearestFilter;
    this.tex.needsUpdate = true;
  }
}

export class Spine {
  readonly M: number;
  readonly ds = 1.5;
  readonly seg: number;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  ux: Float32Array;
  uy: Float32Array;
  uz: Float32Array;
  md: Uint8Array;
  /** Unwrapped heading at each particle: how far the body has wound up along its length. */
  tw: Float32Array;
  acc = 0;
  /** Seconds of remaining physical disturbance; constraint solving only runs while it is positive. */
  awake = 0;
  // Solved body nodes, head first.
  nx = new Float32Array(K);
  ny = new Float32Array(K);
  nz = new Float32Array(K);
  wx = new Float32Array(K);
  wy = new Float32Array(K);
  wz = new Float32Array(K);
  nm = new Uint8Array(K);
  q = new Float32Array(K * 4);
  r = new Float32Array(K);
  minX = 0;
  maxX = 0;
  minZ = 0;
  maxZ = 0;
  minY = 0;
  maxY = 0;
  private cum = new Float32Array(K);
  private pr: Float32Array;
  private tx = new Float32Array(K);
  private ty = new Float32Array(K);
  private tz = new Float32Array(K);

  constructor(
    readonly length: number,
    radius: (s: number) => number,
  ) {
    this.M = Math.ceil(length / this.ds) + 4;
    const f = () => new Float32Array(this.M);
    this.px = f();
    this.py = f();
    this.pz = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.ux = f();
    this.uy = f();
    this.uz = f();
    this.tw = f();
    this.pr = f();
    this.md = new Uint8Array(this.M);
    this.seg = length / (K - 1);
    for (let i = 0; i < K; i++) this.r[i] = radius(i / (K - 1));
  }

  /** Copy of the simulated trail, for putting a creature back exactly where it was. */
  save() {
    const a = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.ux, this.uy, this.uz, this.tw].map((q) => q.slice()),
      md = this.md.slice(),
      acc = this.acc;
    return () => {
      [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.ux, this.uy, this.uz, this.tw].forEach((q, i) => q.set(a[i]));
      this.md.set(md);
      this.acc = acc;
    };
  }

  /** Lay the whole body out straight behind a pose. */
  reset(x: number, y: number, z: number, fx: number, fz: number, mode: number, height: (x: number, z: number, r: number) => number) {
    for (let i = 0; i < this.M; i++) {
      const d = (i + 0.5) * this.ds;
      this.px[i] = i ? this.px[i - 1] - fx * this.ds : x - fx * d;
      this.pz[i] = i ? this.pz[i - 1] - fz * this.ds : z - fz * d;
      this.py[i] = i === 0 ? y : height(this.px[i], this.pz[i], this.radiusAt(d));
      this.vx[i] = this.vy[i] = this.vz[i] = 0;
      this.ux[i] = this.uz[i] = 0;
      this.uy[i] = 1;
      if (i) {
        // Exact spacing in three dimensions, whatever the slope above.
        const dx = this.px[i] - this.px[i - 1],
          dy = this.py[i] - this.py[i - 1],
          dz = this.pz[i] - this.pz[i - 1],
          k = this.ds / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
        this.px[i] = this.px[i - 1] + dx * k;
        this.py[i] = this.py[i - 1] + dy * k;
        this.pz[i] = this.pz[i - 1] + dz * k;
      }
      this.md[i] = mode;
      this.tw[i] = 0;
    }
    this.acc = this.ds * 0.5;
  }
  radiusAt(d: number) {
    const u = clamp(d / this.seg, 0, K - 1.001),
      i = Math.floor(u);
    return lerp(this.r[i], this.r[i + 1], u - i);
  }

  /**
   * Extend the trail to the head. Each particle is placed exactly one spacing from the previous one, along
   * the line to wherever the head really is, so sideways knocks can never open a gap in the body.
   */
  advance(hx: number, hy: number, hz: number, ux: number, uy: number, uz: number, mode: number, twist: number) {
    const { px, py, pz, ds } = this;
    let dx = hx - px[0],
      dy = hy - py[0],
      dz = hz - pz[0],
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    for (let guard = 0; d >= ds && guard < 40; guard++) {
      const k = ds / d,
        n = this.M - 1,
        x = px[0] + dx * k,
        y = py[0] + dy * k,
        z = pz[0] + dz * k;
      for (const a of [px, py, pz, this.vx, this.vy, this.vz, this.ux, this.uy, this.uz, this.tw]) a.copyWithin(1, 0, n);
      this.md.copyWithin(1, 0, n);
      px[0] = x;
      py[0] = y;
      pz[0] = z;
      this.vx[0] = this.vy[0] = this.vz[0] = 0;
      this.ux[0] = ux;
      this.uy[0] = uy;
      this.uz[0] = uz;
      this.md[0] = mode;
      this.tw[0] = twist;
      dx = hx - x;
      dy = hy - y;
      dz = hz - z;
      d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    this.acc = d;
  }

  /** Relax the trail: settle onto the surface, damp pushes, enforce spacing and curvature while disturbed. */
  relax(dt: number, floor: (x: number, z: number, r: number) => number, dropAir: boolean, maxR: number) {
    const { M, ds, px, py, pz, vx, vy, vz, md } = this;
    const damp = Math.exp(-3.4 * dt);
    for (let i = 0; i < M; i++) {
      const m = md[i],
        settling = m === GROUND || m === WATERY || (m === AIR && dropAir);
      if (vx[i] || vz[i] || vy[i]) {
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
        pz[i] += vz[i] * dt;
        vx[i] *= damp;
        vz[i] *= damp;
        if (!settling) vy[i] *= damp;
        if (Math.abs(vx[i]) + Math.abs(vz[i]) < 0.02) vx[i] = vz[i] = 0;
      }
      if (settling) {
        // The body keeps to the line the head took and eases down onto the surface with limited
        // acceleration. It is never re-projected onto the terrain, which would shake and stretch it.
        const y = floor(px[i], pz[i], this.radiusAt(this.acc + i * ds)),
          e = py[i] - y,
          want = e > 0 ? -Math.min(e * 2.8, 13) : Math.min(-e * 7, 15);
        vy[i] += clamp(want - vy[i], -42 * dt, (e < -0.6 ? 170 : 60) * dt);
        if (Math.abs(e) < 0.02 && Math.abs(vy[i]) < 0.1) vy[i] = 0;
        if (m === AIR && e < 0.5) md[i] = GROUND;
      } else if (Math.abs(vy[i]) < 0.02) vy[i] = 0;
    }
    // Flank against flank: distant parts of the same body press apart instead of merging.
    const skip = Math.ceil((4.8 * maxR) / ds),
      R = this.pr;
    for (let i = 0; i < M; i++) R[i] = this.radiusAt(this.acc + i * ds);
    for (let i = 0; i < M - skip; i++)
      for (let j = i + skip; j < M; j++) {
        const dx = px[i] - px[j],
          rr = R[i] + R[j];
        if (dx > rr || dx < -rr) continue;
        const dz = pz[i] - pz[j],
          dy = py[i] - py[j],
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= rr * rr) continue;
        const h = Math.sqrt(dx * dx + dz * dz) || 0.01,
          e = Math.min(0.12, (rr - Math.sqrt(d2)) * 0.22) / h;
        px[i] += dx * e;
        pz[i] += dz * e;
        px[j] -= dx * e;
        pz[j] -= dz * e;
        this.awake = Math.max(this.awake, 0.4);
      }
    if (this.awake <= 0) return;
    this.awake -= dt;
    const limit = (ds * ds) / (2.1 * maxR);
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < M; i++) {
        const dx = px[i] - px[i - 1],
          dy = py[i] - py[i - 1],
          dz = pz[i] - pz[i - 1],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1,
          e = (d - ds) / d,
          a = i === 1 ? 0 : 0.42,
          b = i === 1 ? 0.85 : 0.5;
        px[i - 1] += dx * e * a;
        py[i - 1] += dy * e * a;
        pz[i - 1] += dz * e * a;
        px[i] -= dx * e * b;
        py[i] -= dy * e * b;
        pz[i] -= dz * e * b;
      }
      for (let i = 1; i < M - 1; i++) {
        const mx = (px[i - 1] + px[i + 1]) * 0.5 - px[i],
          my = (py[i - 1] + py[i + 1]) * 0.5 - py[i],
          mz = (pz[i - 1] + pz[i + 1]) * 0.5 - pz[i],
          d = Math.sqrt(mx * mx + my * my + mz * mz) * 2;
        if (d > limit) {
          const k = (1 - limit / d) * 0.5;
          px[i] += mx * k;
          py[i] += my * k;
          pz[i] += mz * k;
        }
      }
    }
  }

  /** Push body node k. Displacement is spread along the body so the hit reads as a wave, not a dent. */
  push(k: number, dx: number, dy: number, dz: number, kick: number) {
    const u = (k * this.seg - this.acc) / this.ds;
    const c = Math.round(u);
    for (let i = Math.max(0, c - 4); i <= Math.min(this.M - 1, c + 4); i++) {
      const w = Math.exp(-((i - u) ** 2) / 5);
      this.px[i] += dx * w;
      this.py[i] += dy * w;
      this.pz[i] += dz * w;
      this.vx[i] += dx * kick * w;
      this.vy[i] += dy * kick * w * 0.6;
      this.vz[i] += dz * kick * w;
    }
    this.awake = 1.6;
  }

  /** Sample trail into body nodes, then apply posture, curvature limit and exact spacing. */
  solve(hx: number, hy: number, hz: number, hux: number, huy: number, huz: number, headMode: number, posture: (d: number, k: number, s: Spine) => void, fwd: T.Vector3, neck: number, speed: number, low: (x: number, z: number, r: number) => number) {
    const { nx, ny, nz, wx, wy, wz, nm, px, py, pz, M, ds, seg } = this;
    for (let k = 0; k < K; k++) {
      const d = k * seg;
      if (d < this.acc || this.acc < 1e-4) {
        const f = this.acc > 1e-4 ? d / this.acc : 0;
        nx[k] = lerp(hx, px[0], f);
        ny[k] = lerp(hy, py[0], f);
        nz[k] = lerp(hz, pz[0], f);
        wx[k] = lerp(hux, this.ux[0], f);
        wy[k] = lerp(huy, this.uy[0], f);
        wz[k] = lerp(huz, this.uz[0], f);
        nm[k] = headMode;
        if (d >= this.acc) continue;
        continue;
      }
      const u = Math.min(M - 1.001, (d - this.acc) / ds),
        i = Math.floor(u),
        f = u - i;
      nx[k] = lerp(px[i], px[i + 1], f);
      ny[k] = lerp(py[i], py[i + 1], f);
      nz[k] = lerp(pz[i], pz[i + 1], f);
      wx[k] = lerp(this.ux[i], this.ux[i + 1], f);
      wy[k] = lerp(this.uy[i], this.uy[i + 1], f);
      wz[k] = lerp(this.uz[i], this.uz[i + 1], f);
      nm[k] = this.md[i];
    }
    for (let k = 0; k < K; k++) posture(k * seg, k, this);
    // The neck leaves along the back of the skull so head and body never hinge visibly.
    for (let k = 1; k < 6; k++) {
      const w = neck * [0, 0.9, 0.7, 0.42, 0.2, 0.07][k],
        d = k * seg;
      nx[k] = lerp(nx[k], nx[0] - fwd.x * d, w);
      ny[k] = lerp(ny[k], ny[0] - fwd.y * d, w);
      nz[k] = lerp(nz[k], nz[0] - fwd.z * d, w);
    }
    for (let it = 0; it < 2; it++) {
      let ax = nx[0],
        ay = ny[0],
        az = nz[0];
      for (let k = 1; k < K - 1; k++) {
        const bx = nx[k],
          by = ny[k],
          bz = nz[k];
        nx[k] = ax * 0.25 + bx * 0.5 + nx[k + 1] * 0.25;
        ny[k] = ay * 0.25 + by * 0.5 + ny[k + 1] * 0.25;
        nz[k] = az * 0.25 + bz * 0.5 + nz[k + 1] * 0.25;
        ax = bx;
        ay = by;
        az = bz;
      }
    }
    // At speed the body carries over small bumps instead of tracing every one of them.
    const stiff = Math.round(clamp(speed / 5, 0, 13));
    for (let it = 0; it < stiff; it++) {
      let a = ny[0];
      for (let k = 1; k < K - 1; k++) {
        const b = ny[k];
        ny[k] = a * 0.25 + b * 0.5 + ny[k + 1] * 0.25;
        a = b;
      }
    }
    if (stiff)
      for (let k = 2; k < K; k++)
        if (nm[k] === GROUND) {
          const y = low(nx[k], nz[k], this.r[k]);
          if (ny[k] < y) ny[k] = lerp(ny[k], y, 0.4);
        }
    // Hard curvature limit: the radius of any bend stays above ~1.9 body radii.
    for (let it = 0; it < 4; it++)
      for (let k = 1; k < K - 1; k++) {
        const lim = (seg * seg) / (2 * 1.9 * Math.max(this.r[k], this.r[0] * 0.4));
        const mx = (nx[k - 1] + nx[k + 1]) * 0.5 - nx[k],
          my = (ny[k - 1] + ny[k + 1]) * 0.5 - ny[k],
          mz = (nz[k - 1] + nz[k + 1]) * 0.5 - nz[k],
          d = Math.sqrt(mx * mx + my * my + mz * mz);
        if (d > lim) {
          const e = (1 - lim / d) * 0.6;
          nx[k] += mx * e;
          ny[k] += my * e;
          nz[k] += mz * e;
        }
      }
    this.reparam();
    this.frames(hux, huy, huz);
  }

  private reparam() {
    const { nx, ny, nz, cum, tx, ty, tz } = this;
    cum[0] = 0;
    for (let k = 1; k < K; k++) cum[k] = cum[k - 1] + Math.hypot(nx[k] - nx[k - 1], ny[k] - ny[k - 1], nz[k] - nz[k - 1]);
    tx.set(nx);
    ty.set(ny);
    tz.set(nz);
    // Only the neck absorbs posture changes. Everything behind stays locked to its place on the trail,
    // so rearing, coiling or striking never drags the rest of the body along with it.
    const step = cum[NECK] / NECK;
    let j = 0;
    for (let k = 1; k < NECK; k++) {
      const d = k * step;
      while (j < K - 2 && cum[j + 1] < d) j++;
      const h = cum[j + 1] - cum[j] || 1,
        f = (d - cum[j]) / h;
      nx[k] = tx[j] + (tx[j + 1] - tx[j]) * f;
      ny[k] = ty[j] + (ty[j + 1] - ty[j]) * f;
      nz[k] = tz[j] + (tz[j + 1] - tz[j]) * f;
    }
    // Hard length guarantee for the body: no segment may differ from its rest length by more than 6 percent.
    for (let k = NECK; k < K; k++) {
      const dx = nx[k] - nx[k - 1],
        dy = ny[k] - ny[k - 1],
        dz = nz[k] - nz[k - 1],
        d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1,
        e = clamp(d, this.seg * 0.94, this.seg * 1.06) / d;
      nx[k] = nx[k - 1] + dx * e;
      ny[k] = ny[k - 1] + dy * e;
      nz[k] = nz[k - 1] + dz * e;
    }
    this.minX = this.minY = this.minZ = 1e9;
    this.maxX = this.maxY = this.maxZ = -1e9;
    for (let k = 0; k < K; k += 1) {
      if (nx[k] < this.minX) this.minX = nx[k];
      if (nx[k] > this.maxX) this.maxX = nx[k];
      if (ny[k] < this.minY) this.minY = ny[k];
      if (ny[k] > this.maxY) this.maxY = ny[k];
      if (nz[k] < this.minZ) this.minZ = nz[k];
      if (nz[k] > this.maxZ) this.maxZ = nz[k];
    }
  }

  private frames(hux: number, huy: number, huz: number) {
    const { nx, ny, nz, wx, wy, wz, q } = this;
    for (let it = 0; it < 3; it++)
      for (let k = 1; k < K - 1; k++) {
        wx[k] = wx[k] * 0.5 + (wx[k - 1] + wx[k + 1]) * 0.25;
        wy[k] = wy[k] * 0.5 + (wy[k - 1] + wy[k + 1]) * 0.25;
        wz[k] = wz[k] * 0.5 + (wz[k - 1] + wz[k + 1]) * 0.25;
      }
    let lx = hux,
      ly = huy,
      lz = huz,
      qx = 0,
      qy = 0,
      qz = 0,
      qw = 1;
    for (let k = 0; k < K; k++) {
      const a = Math.max(0, k - 1),
        b = Math.min(K - 1, k + 1);
      let fx = nx[a] - nx[b],
        fy = ny[a] - ny[b],
        fz = nz[a] - nz[b];
      let l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
      fx /= l;
      fy /= l;
      fz /= l;
      let ux = wx[k],
        uy = wy[k],
        uz = wz[k],
        d = ux * fx + uy * fy + uz * fz;
      ux -= fx * d;
      uy -= fy * d;
      uz -= fz * d;
      l = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (l < 0.18) {
        d = lx * fx + ly * fy + lz * fz;
        ux = lx - fx * d;
        uy = ly - fy * d;
        uz = lz - fz * d;
        l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
      }
      ux /= l;
      uy /= l;
      uz /= l;
      lx = ux;
      ly = uy;
      lz = uz;
      // Basis X = U x F, Y = U, Z = F.
      const rx = uy * fz - uz * fy,
        ry = uz * fx - ux * fz,
        rz = ux * fy - uy * fx;
      const tr = rx + uy + fz;
      let x: number, y: number, z: number, w: number;
      if (tr > 0) {
        const s = 0.5 / Math.sqrt(tr + 1);
        w = 0.25 / s;
        x = (uz - fy) * s;
        y = (fx - rz) * s;
        z = (ry - ux) * s;
      } else if (rx > uy && rx > fz) {
        const s = 2 * Math.sqrt(1 + rx - uy - fz);
        w = (uz - fy) / s;
        x = 0.25 * s;
        y = (ux + ry) / s;
        z = (fx + rz) / s;
      } else if (uy > fz) {
        const s = 2 * Math.sqrt(1 + uy - rx - fz);
        w = (fx - rz) / s;
        x = (ux + ry) / s;
        y = 0.25 * s;
        z = (fy + uz) / s;
      } else {
        const s = 2 * Math.sqrt(1 + fz - rx - uy);
        w = (ry - ux) / s;
        x = (fx + rz) / s;
        y = (fy + uz) / s;
        z = 0.25 * s;
      }
      if (k && x * qx + y * qy + z * qz + w * qw < 0) {
        x = -x;
        y = -y;
        z = -z;
        w = -w;
      }
      qx = x;
      qy = y;
      qz = z;
      qw = w;
      q[k * 4] = x;
      q[k * 4 + 1] = y;
      q[k * 4 + 2] = z;
      q[k * 4 + 3] = w;
    }
  }

  write(atlas: SpineAtlas, row: number, girth: (k: number) => number) {
    const o = row * K * 2 * 4,
      D = atlas.data;
    for (let k = 0; k < K; k++) {
      const i = o + k * 8;
      D[i] = this.nx[k];
      D[i + 1] = this.ny[k];
      D[i + 2] = this.nz[k];
      D[i + 3] = girth(k);
      D[i + 4] = this.q[k * 4];
      D[i + 5] = this.q[k * 4 + 1];
      D[i + 6] = this.q[k * 4 + 2];
      D[i + 7] = this.q[k * 4 + 3];
    }
  }
}
