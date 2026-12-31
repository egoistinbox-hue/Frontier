import * as T from 'three';

// Hard-surface modelling in code: bevelled plates, lathes, lofts and linkages, merged into one
// geometry whose vertices know which bones move them. The vertex shader in rig.ts solves the rest.

export const SLOT = { A: 0, B: 1, STEEL: 2, DARK: 3, CHROME: 4, TOOTH: 5, ACCENT: 6, GLOW: 7, CABLE: 8, GLASS: 9 } as const;
export const BIND = { RIGID: 0, FLEX: 1, BARREL: 2, ROD: 3, SPIN: 4, GAPE: 5, FLARE: 6, LEG: 7, TREAD: 8, CHAIN: 9, WHIP: 10 } as const;
export type V3 = [number, number, number];
/** Positions, UVs (metres), triangle indices, and edge wear per triangle. */
export interface Soup { p: number[]; u: number[]; f: number[]; w: number[] }
const PI = Math.PI;
export const rad = (d: number) => (d * PI) / 180;

/** Flip the whole surface if it encloses negative volume, so generators can ignore winding. */
function outward(s: Soup, ref: V3 = [0, 0, 0]): Soup {
  let v = 0;
  const { p, f } = s;
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3;
    const ax = p[a] - ref[0], ay = p[a + 1] - ref[1], az = p[a + 2] - ref[2];
    const bx = p[b] - ref[0], by = p[b + 1] - ref[1], bz = p[b + 2] - ref[2];
    const cx = p[c] - ref[0], cy = p[c + 1] - ref[1], cz = p[c + 2] - ref[2];
    v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (v < 0) for (let i = 0; i < f.length; i += 3) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]];
  return s;
}

/** Surface of revolution about +z. Profile rows are [radius, z, wear?]. */
export function lathe(prof: number[][], seg: number, a0 = 0, a1 = PI * 2): Soup {
  const s: Soup = { p: [], u: [], f: [], w: [] };
  let run = 0;
  prof.forEach(([r, z], i) => {
    if (i) run += Math.hypot(r - prof[i - 1][0], z - prof[i - 1][1]);
    for (let j = 0; j <= seg; j++) {
      const a = a0 + ((a1 - a0) * j) / seg;
      s.p.push(Math.cos(a) * r, Math.sin(a) * r, z);
      s.u.push(a * Math.max(0.3, prof[0][0]), run);
    }
  });
  for (let i = 0; i + 1 < prof.length; i++) {
    const w = prof[i][2] ?? (Math.hypot(prof[i][0] - prof[i + 1][0], prof[i][1] - prof[i + 1][1]) < 0.055 ? 1 : 0);
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      s.f.push(a, a + 1, b, a + 1, b + 1, b);
      s.w.push(w, w);
    }
  }
  const mid = (prof[0][1] + prof[prof.length - 1][1]) / 2;
  return outward(s, [0, 0, mid]);
}

/** Box with every edge chamfered; the chamfers carry the wear. */
export function cbox(w: number, h: number, d: number, b = 0.03): Soup {
  const s: Soup = { p: [], u: [], f: [], w: [] }, X = w / 2, Y = h / 2, Z = d / 2;
  b = Math.min(b, X * 0.9, Y * 0.9, Z * 0.9);
  const id = new Map<string, number>();
  const v = (x: number, y: number, z: number, ax: number) => {
    const k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)},${ax}`;
    let i = id.get(k);
    if (i === undefined) {
      id.set(k, (i = s.p.length / 3));
      s.p.push(x, y, z);
      s.u.push(ax === 0 ? z : x, ax === 1 ? z : y);
    }
    return i;
  };
  const quad = (q: number[][], ax: number, wear: number) => {
    const n = q.map(([x, y, z]) => v(x, y, z, ax));
    s.f.push(n[0], n[1], n[2], n[0], n[2], n[3]);
    s.w.push(wear, wear);
  };
  for (const g of [-1, 1]) {
    const o = (a: number[][]) => (g > 0 ? a : a.reverse());
    quad(o([[g * X, -Y + b, -Z + b], [g * X, Y - b, -Z + b], [g * X, Y - b, Z - b], [g * X, -Y + b, Z - b]]), 0, 0);
    quad(o([[-X + b, g * Y, -Z + b], [-X + b, g * Y, Z - b], [X - b, g * Y, Z - b], [X - b, g * Y, -Z + b]]), 1, 0);
    quad(o([[-X + b, -Y + b, g * Z], [X - b, -Y + b, g * Z], [X - b, Y - b, g * Z], [-X + b, Y - b, g * Z]]), 2, 0);
    for (const e of [-1, 1]) {
      const q = (a: number[][]) => (g * e > 0 ? a : a.reverse());
      quad(q([[g * X, e * (Y - b), -Z + b], [g * (X - b), e * Y, -Z + b], [g * (X - b), e * Y, Z - b], [g * X, e * (Y - b), Z - b]]), 0, 1);
      quad(q([[-X + b, g * Y, e * (Z - b)], [-X + b, g * (Y - b), e * Z], [X - b, g * (Y - b), e * Z], [X - b, g * Y, e * (Z - b)]]), 1, 1);
      quad(q([[g * X, -Y + b, e * (Z - b)], [g * X, Y - b, e * (Z - b)], [g * (X - b), Y - b, e * Z], [g * (X - b), -Y + b, e * Z]]), 2, 1);
      for (const t of [-1, 1]) {
        const c = [v(g * X, e * (Y - b), t * (Z - b), 0), v(g * (X - b), e * Y, t * (Z - b), 1), v(g * (X - b), e * (Y - b), t * Z, 2)];
        s.f.push(...(g * e * t > 0 ? c : [c[0], c[2], c[1]]));
        s.w.push(1);
      }
    }
  }
  return s;
}

/** Skin a sequence of equal-length rings. */
export function loft(rings: V3[][], cap = true, wear?: (i: number, j: number) => number): Soup {
  const s: Soup = { p: [], u: [], f: [], w: [] }, n = rings[0].length;
  let run = 0;
  rings.forEach((r, i) => {
    if (i) run += Math.hypot(r[0][0] - rings[i - 1][0][0], r[0][1] - rings[i - 1][0][1], r[0][2] - rings[i - 1][0][2]);
    let u = 0;
    for (let j = 0; j <= n; j++) {
      const q = r[j % n], o = r[(j + n - 1) % n];
      if (j) u += Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]);
      s.p.push(...q);
      s.u.push(u, run);
    }
  });
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j, b = a + n + 1, w = wear ? wear(i, j) : 0;
      s.f.push(a, a + 1, b, a + 1, b + 1, b);
      s.w.push(w, w);
    }
  if (cap)
    for (const [i, flip] of [[0, true], [rings.length - 1, false]] as [number, boolean][]) {
      const c = s.p.length / 3, m = [0, 0, 0];
      rings[i].forEach((q) => m.forEach((_, k) => (m[k] += q[k] / n)));
      s.p.push(...m);
      s.u.push(0, run);
      for (let j = 0; j < n; j++) {
        const a = i * (n + 1) + j;
        s.f.push(...(flip ? [c, a + 1, a] : [c, a, a + 1]));
        s.w.push(0.4);
      }
    }
  const c: V3 = [0, 0, 0];
  for (let i = 0; i < s.p.length; i++) c[i % 3] += (s.p[i] * 3) / s.p.length;
  return outward(s, c);
}

/** Tube along a polyline, radius constant or by parameter. */
export function tube(path: V3[], r: number | ((t: number) => number), sides: number, cap = true): Soup {
  const up = new T.Vector3(0.13, 1, 0.21).normalize(), t = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3();
  const rings = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    x.crossVectors(up, t).normalize();
    y.crossVectors(t, x);
    up.copy(y);
    const R = typeof r === 'number' ? r : r(i / (path.length - 1));
    return Array.from({ length: sides }, (_, j): V3 => {
      const q = (j / sides) * PI * 2, c = Math.cos(q) * R, d = Math.sin(q) * R;
      return [p[0] + x.x * c + y.x * d, p[1] + x.y * c + y.y * d, p[2] + x.z * c + y.z * d];
    });
  });
  return loft(rings, cap);
}

/** Curved, ridged spike along +y that rakes towards −z. */
export function spike(len: number, w: number, rake = 0.4, sides = 6, flat = 0.6, rows = 5): Soup {
  const rings: V3[][] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, k = Math.pow(1 - t, 0.8) + 0.02, z = -rake * len * t * t;
    rings.push(Array.from({ length: sides }, (_, j): V3 => {
      const a = (j / sides) * PI * 2 + PI / 2;
      return [Math.cos(a) * w * flat * k, len * t * (1 - 0.12 * rake * t), z + Math.sin(a) * w * k];
    }));
  }
  return loft(rings, true, (_, j) => (j === 0 || j === sides - 1 ? 0.7 : 0));
}

export function sphere(r: number, seg: number, rows: number, sz = 1, z0 = -1, z1 = 1): Soup {
  const prof: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    const z = z0 + ((z1 - z0) * i) / rows;
    prof.push([Math.max(1e-3, r * Math.sqrt(Math.max(0, 1 - z * z))), r * z * sz, 0]);
  }
  return lathe(prof, seg);
}
export function torus(R: number, r: number, seg: number, sides: number, sz = 1): Soup {
  const prof: number[][] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * PI * 2;
    prof.push([R + Math.cos(a) * r, Math.sin(a) * r * sz, 0]);
  }
  return outward(lathe(prof, seg), [R, 0, 0]);
}

export interface PlateOpt {
  /** Centre angle, angular width, front and back z, radius at front and back, thickness, bevel. */
  a: number; w: number; z0: number; z1: number; r0: number; r1: number; t: number; b?: number;
  nu?: number; nv?: number;
  /** Extra z along the front and back edges, by position across the plate (−1…1). */
  front?: (s: number) => number;
  back?: (s: number) => number;
  taper?: [number, number];
  crown?: number;
  /** Cross-section multiplier by angle. */
  R?: (a: number) => number;
}
/** Armour plate wrapped onto the body: skirt, bevel, face. */
export function plate(o: PlateOpt): Soup {
  const { a, w, z0, z1, r0, r1, t } = o, b = o.b ?? 0.03, nu = o.nu ?? 4, nv = o.nv ?? 2;
  const bu = Math.min(0.3, b / ((w / 2) * r1)), bv = Math.min(0.3, b / Math.abs(z0 - z1));
  const us = [-1, -1], hu = [0, t - b * 0.8], vs = [0, 0], hv = [0, t - b * 0.8];
  for (let i = 0; i <= nu; i++) us.push(-1 + bu + (2 - 2 * bu) * (i / nu)), hu.push(t);
  us.push(1, 1);
  hu.push(t - b * 0.8, 0);
  for (let i = 0; i <= nv; i++) vs.push(bv + (1 - 2 * bv) * (i / nv)), hv.push(t);
  vs.push(1, 1);
  hv.push(t - b * 0.8, 0);
  const s: Soup = { p: [], u: [], f: [], w: [] }, W = us.length, H = vs.length;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const c = us[i], v = vs[j], h = Math.min(hu[i], hv[j]);
      const zf = z0 + (o.front?.(c) ?? 0), zb = z1 + (o.back?.(c) ?? 0), z = zf + (zb - zf) * v;
      const tp = o.taper ? o.taper[0] + (o.taper[1] - o.taper[0]) * v : 1, ang = a + (c * w * tp) / 2;
      const R = (r0 + (r1 - r0) * v + (o.crown ?? 0) * (1 - c * c)) * (o.R?.(ang) ?? 1) + h;
      s.p.push(Math.cos(ang) * R, Math.sin(ang) * R, z);
      s.u.push(ang * r1, z);
    }
  for (let j = 0; j + 1 < H; j++)
    for (let i = 0; i + 1 < W; i++) {
      const p = j * W + i, wear = i === 0 || j === 0 || i === W - 2 || j === H - 2 ? 0.35 : i === 1 || j === 1 || i === W - 3 || j === H - 3 ? 1 : 0;
      s.f.push(p, p + 1, p + W, p + 1, p + W + 1, p + W);
      s.w.push(wear, wear);
    }
  // Winding: compare the middle face with the outward radial direction.
  const m = (Math.floor(H / 2) - 1) * W + Math.floor(W / 2) - 1, P = (k: number) => new T.Vector3(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]);
  const n = P(m + 1).sub(P(m)).cross(P(m + W).sub(P(m)));
  if (n.x * Math.cos(a) + n.y * Math.sin(a) < 0) for (let i = 0; i < s.f.length; i += 3) [s.f[i + 1], s.f[i + 2]] = [s.f[i + 2], s.f[i + 1]];
  return s;
}

const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler(), N3 = new T.Matrix3();

export class Kit {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  surf: number[] = [];
  bind: number[] = [];
  pa: number[] = [];
  pb: number[] = [];
  idx: number[] = [];
  private m = new T.Matrix4();
  private st = { slot: 0, ao: 1, wear: 1 };
  private bd = { t: 0, a: 0, b: 1, w: 0, A: [0, 0, 0] as V3, B: [0, 0, 0] as V3 };
  /** Occlusion by position, so anything deep in the machinery falls into shade. */
  shade: ((x: number, y: number, z: number) => number) | null = null;
  private seed = 1;

  constructor(public lod: number) {}
  get fine() {
    return this.lod === 0;
  }
  rnd() {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  // Transform stack.
  move(x: number, y: number, z: number, rx: number, ry: number, rz: number, fn: () => void, s = 1) {
    const old = this.m;
    this.m = old.clone().multiply(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s)));
    fn();
    this.m = old;
  }
  mirror(fn: (side: number) => void) {
    for (const s of [-1, 1]) fn(s);
  }
  /** Local +y points outward at angle `a`, +z stays forward. */
  radial(a: number, r: number, z: number, fn: () => void) {
    this.move(Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, a - PI / 2, fn);
  }

  style(slot: number, ao = 1, wear = 1) {
    this.st = { slot, ao, wear };
    return this;
  }
  bone(a: number, b = a + 1) {
    this.bd = { t: BIND.RIGID, a, b, w: 0, A: [0, 0, 0], B: [0, 0, 0] };
    return this;
  }
  /**
   * Run `fn` with a motion binding, then return to rigid. Pivots and axes are resolved against the
   * current transform here; linkage parts (rams, legs, links) are then built in their own space.
   */
  bound(t: number, w: number, A: V3, B: V3, fn: () => void) {
    const old = this.bd, m = this.m;
    const own = t === BIND.BARREL || t === BIND.ROD || t === BIND.LEG || t === BIND.TREAD || t === BIND.CHAIN;
    const pt = (v: V3): V3 => V.set(...v).applyMatrix4(m).toArray() as V3;
    const dir = (v: V3): V3 => V.set(...v).transformDirection(m).multiplyScalar(Math.hypot(...v)).toArray() as V3;
    const a = t === BIND.CHAIN || t === BIND.WHIP ? A : pt(A);
    const b = t === BIND.TREAD || t === BIND.CHAIN ? B : t === BIND.BARREL || t === BIND.ROD || t === BIND.LEG ? pt(B) : dir(B);
    this.bd = { ...old, t, w, A: a, B: b };
    if (own) this.m = new T.Matrix4();
    this.free = own;
    fn();
    this.free = false;
    this.m = m;
    this.bd = old;
  }
  private free = false;

  add(s: Soup, crease = 0.6) {
    const { p, u, f, w } = s, nf = f.length / 3, cos = Math.cos(crease);
    const fn = new Float32Array(f.length), at = new Map<number, number[]>(), key = new Float64Array(p.length / 3);
    for (let i = 0; i < key.length; i++) key[i] = (Math.round(p[i * 3] * 900) + 16384) * 1073741824 + (Math.round(p[i * 3 + 1] * 900) + 16384) * 32768 + Math.round(p[i * 3 + 2] * 900) + 16384;
    const ok = new Uint8Array(nf);
    for (let i = 0; i < nf; i++) {
      const a = f[i * 3] * 3, b = f[i * 3 + 1] * 3, c = f[i * 3 + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (x * x + y * y + z * z < 1e-14) continue;
      ok[i] = 1;
      fn[i * 3] = x;
      fn[i * 3 + 1] = y;
      fn[i * 3 + 2] = z;
      for (let k = 0; k < 3; k++) {
        const q = key[f[i * 3 + k]], l = at.get(q);
        if (l) l.push(i);
        else at.set(q, [i]);
      }
    }
    const made: number[][] = Array.from({ length: p.length / 3 }, () => []);
    const { slot, ao, wear } = this.st, B = this.bd, r = this.rnd();
    N3.getNormalMatrix(this.m);
    const P = new T.Vector3(), N = new T.Vector3();
    for (let i = 0; i < nf; i++) {
      if (!ok[i]) continue;
      const lf = Math.hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]), nx = fn[i * 3] / lf, ny = fn[i * 3 + 1] / lf, nz = fn[i * 3 + 2] / lf;
      for (let k = 0; k < 3; k++) {
        const v = f[i * 3 + k];
        let x = 0, y = 0, z = 0;
        for (const j of at.get(key[v])!) {
          const lj = Math.hypot(fn[j * 3], fn[j * 3 + 1], fn[j * 3 + 2]);
          if ((fn[j * 3] * nx + fn[j * 3 + 1] * ny + fn[j * 3 + 2] * nz) / lj >= cos) (x += fn[j * 3]), (y += fn[j * 3 + 1]), (z += fn[j * 3 + 2]);
        }
        const l = 1 / Math.hypot(x, y, z);
        x *= l;
        y *= l;
        z *= l;
        const wr = w[i] * wear;
        let out = -1;
        for (const o of made[v]) if (Math.abs(this.surf[o * 4 + 2] - wr) < 0.01 && Math.abs(NT[o * 3] - x) + Math.abs(NT[o * 3 + 1] - y) + Math.abs(NT[o * 3 + 2] - z) < 0.02) out = o;
        if (out < 0) {
          out = this.pos.length / 3;
          made[v].push(out);
          NT[out * 3] = x;
          NT[out * 3 + 1] = y;
          NT[out * 3 + 2] = z;
          P.set(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
          N.set(x, y, z);
          P.applyMatrix4(this.m);
          N.applyMatrix3(N3).normalize();
          const sh = this.shade && !this.free ? this.shade(P.x, P.y, P.z) : 1;
          this.pos.push(P.x, P.y, P.z);
          this.nor.push(N.x, N.y, N.z);
          this.uv.push(u[v * 2] * 0.5 + r * 0.37, u[v * 2 + 1] * 0.5 + r * 0.71);
          this.surf.push(slot / 16, ao * sh, wr, r);
          this.bind.push(B.t, B.a, B.b, B.t === BIND.FLEX ? (FT.length ? FT[v] : B.w) : B.w);
          this.pa.push(...B.A);
          this.pb.push(...B.B);
        }
        this.idx.push(out);
      }
    }
    return this;
  }

  // ───────────────────────── linkages

  /** Hydraulic ram between bone a and bone b. Barrel and rod slide as the joint works. */
  ram(A: V3, B: V3, r: number, len: number, rod: number = SLOT.CHROME, body: number = SLOT.STEEL) {
    const n = this.fine ? 12 : this.lod === 1 ? 6 : 4, st = this.st;
    this.style(body, st.ao);
    this.bound(BIND.BARREL, 0, A, B, () => {
      this.add(lathe(this.fine
        ? [[0.001, -r * 1.1], [r * 0.8, -r * 0.7], [r * 0.95, 0], [r * 0.7, r], [r, r * 1.5], [r, len * 0.5], [r * 1.28, len * 0.52], [r * 1.28, len * 0.6], [r * 0.6, len * 0.62]]
        : [[r * 0.8, -r * 0.4], [r, r], [r, len * 0.58], [r * 0.6, len * 0.6]], n));
    });
    this.style(rod, st.ao, 0);
    this.bound(BIND.ROD, 0, A, B, () => {
      this.add(lathe(this.fine ? [[0.001, -r], [r * 0.85, -r * 0.5], [r * 0.85, r * 0.5], [r * 0.52, r], [r * 0.52, len * 0.82]] : [[r * 0.6, -r * 0.4], [r * 0.52, len * 0.82]], n));
    });
    this.st = st;
  }

  /** Flexible run between bones a and b. `path(t)` gives the [x, y] offset at t = 0…1. */
  hose(path: (t: number) => [number, number], r: number, rows = 7, sides = 6) {
    const s: Soup = { p: [], u: [], f: [], w: [] }, ts: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, [x, y] = path(t);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * PI * 2;
        s.p.push(x + Math.cos(a) * r, y + Math.sin(a) * r, -t * 0.7);
        s.u.push(a * 0.2, t);
        ts.push(t);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      s.f.push(a, b, a + 1, a + 1, b, b + 1);
      s.w.push(0, 0);
    }
    this.flexed(s, ts);
  }
  /** Corrugated core that bends between two bones. */
  bellows(r: number, folds: number, sides: number) {
    const s: Soup = { p: [], u: [], f: [], w: [] }, ts: number[] = [], rows = folds * 2;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * PI * 2, R = i % 2 ? r : r * 0.86;
        s.p.push(Math.cos(a) * R, Math.sin(a) * R, (-i / rows) * 0.7);
        s.u.push(a * r, i / rows);
        ts.push(i / rows);
      }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j, b = a + sides + 1;
      s.f.push(a, b, a + 1, a + 1, b, b + 1);
      s.w.push(0, 0);
    }
    this.flexed(s, ts);
  }
  private flexed(s: Soup, ts: number[]) {
    const o = this.bd;
    this.bd = { ...o, t: BIND.FLEX };
    FT = ts;
    this.add(s, 0.9);
    FT = [];
    this.bd = o;
  }

  bolt(r: number, h = r * 0.7) {
    if (this.fine) this.add(lathe([[r, 0], [r, h * 0.7], [r * 0.75, h], [0.001, h]], 6), 0.4);
  }

  build(): T.BufferGeometry {
    const g = new T.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    const s = new Uint8Array(n * 4);
    for (let i = 0; i < s.length; i++) s[i] = Math.round(Math.min(1, Math.max(0, this.surf[i])) * (i % 4 === 0 ? 160 : 255));
    g.setAttribute('aSurf', new T.BufferAttribute(s, 4, true));
    g.setAttribute('aBind', new T.Float32BufferAttribute(this.bind, 4));
    g.setAttribute('aPA', new T.Float32BufferAttribute(this.pa, 3));
    g.setAttribute('aPB', new T.Float32BufferAttribute(this.pb, 3));
    g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(this.idx, 1) : new T.Uint16BufferAttribute(this.idx, 1));
    NT.length = 0;
    return g;
  }
}
/** Pre-transform normals of emitted vertices, for de-duplication while building. */
const NT: number[] = [];
let FT: number[] = [];
