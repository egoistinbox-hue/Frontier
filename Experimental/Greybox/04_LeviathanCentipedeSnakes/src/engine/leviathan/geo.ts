/**
 * Geometry kit for Leviathans.
 *
 * Scale construction: every scale is a rigid plate hinged at its root. Its surface height above
 * the skin is  tilt*t*len + dome + keel, and rows are pitched so that  tilt*pitch > dome + thickness
 * in the overlapped zone. A plate therefore always clears the row it covers. The vertex shader keeps
 * that invariant while the body bends by steepening the tilt as rows are squeezed together.
 */
import * as T from "three";
import { clamp, lerp, smooth, TAU } from "../core";

export type RGB = readonly [number, number, number];
/** Writes position xyz and unit normal xyz. u grows from front to back, v runs around from the dorsal line. */
export type Surf = (u: number, v: number, out: Float64Array) => void;
export type Shape = "lance" | "round" | "hex" | "plate";

export const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const hex3 = (h: number): RGB => {
  const c = new T.Color(h);
  return [c.r, c.g, c.b];
};

/** While `low` is set the kit emits distance-grade geometry: same shapes, far fewer triangles. */
export const kit = { low: false };

export class Geo {
  p: number[] = [];
  c: number[] = [];
  uv: number[] = [];
  sp: number[] = [];
  fx: number[] = [];
  idx: number[] = [];
  /** Current spine anchor / hinge distance and glow / gloss / micro-normal strength. */
  s = 0;
  f = 0;
  glow = 0;
  gloss = 0;
  ns = 0;
  v(x: number, y: number, z: number, c: RGB, k = 1, u = 0, w = 0): number {
    this.p.push(x, y, z);
    this.c.push(c[0] * k, c[1] * k, c[2] * k);
    this.uv.push(u, w);
    this.sp.push(this.s, this.f);
    this.fx.push(this.glow, this.gloss, this.ns);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d);
  }
  set(o: { glow?: number; gloss?: number; ns?: number }) {
    this.glow = o.glow ?? 0;
    this.gloss = o.gloss ?? 0;
    this.ns = o.ns ?? 0;
    return this;
  }
  build(): T.BufferGeometry {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("aSpine", new T.Float32BufferAttribute(this.sp, 2));
    g.setAttribute("aFx", new T.Float32BufferAttribute(this.fx, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(this.idx, 1) : new T.Uint16BufferAttribute(this.idx, 1));
    g.computeVertexNormals();
    return g;
  }
}

const OUTLINE: Record<Shape, (t: number) => number> = {
  lance: (t) => (t < 0.42 ? lerp(0.56, 1, smooth(0, 0.42, t)) : Math.pow(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2), 0.62)),
  round: (t) => (t < 0.5 ? lerp(0.74, 1, smooth(0, 0.42, t)) : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2))),
  hex: (t) => (t < 0.28 ? lerp(0.62, 1, t / 0.28) : t < 0.68 ? 1 : lerp(1, 0.4, (t - 0.68) / 0.32)),
  plate: (t) => 1 - 0.1 * smooth(0.84, 1, t) ** 2,
};

export interface ScaleStyle {
  cols: number;
  rows: number;
  shape: Shape;
  /** Rise per metre of length. */
  tilt: number;
  /** Relative to half width. */
  dome: number;
  keel: number;
  /** Relative to half width. */
  thick: number;
  rim: boolean;
  base: number;
}
const P = new Float64Array(6);

export function emitScale(g: Geo, surf: Surf, u0: number, v0: number, du: number, dv: number, len: number, wid: number, st: ScaleStyle, color: RGB, edge: RGB, variant: number, spine: boolean) {
  const { cols, rows } = st,
    out = OUTLINE[st.shape],
    first = g.p.length / 3,
    ou = (variant & 1) * 0.5 + 0.012,
    ow = ((variant >> 1) & 1) * 0.5 + 0.012;
  const ns = g.ns;
  if (spine) g.s = u0;
  const put = (t: number, c: number, drop: number, k: number, inset: number) => {
    const hw = out(t) * inset,
      e = c * hw;
    surf(u0 + du * t, v0 + dv * e, P);
    let h = st.base + st.tilt * len * t;
    h += st.dome * wid * (1 - c * c) * smooth(0, 0.5, t);
    h += st.keel * wid * Math.exp(-((e / 0.15) ** 2)) * smooth(0.12, 0.55, t) * (1 - 0.5 * smooth(0.86, 1, t));
    h -= st.thick * wid * (0.5 * smooth(0.9, 1, t) + drop);
    const rim = smooth(0.62, 1, Math.max(Math.abs(c), t * t)),
      ao = lerp(0.36, 1, smooth(0, 0.42, t)) * k;
    if (spine) g.f = len * t;
    const col: RGB = [lerp(color[0], edge[0], rim), lerp(color[1], edge[1], rim), lerp(color[2], edge[2], rim)];
    return g.v(P[0] + P[3] * h, P[1] + P[4] * h, P[2] + P[5] * h, col, ao, ou + (c * 0.5 + 0.5) * 0.476, ow + t * 0.476);
  };
  for (let i = 0; i < rows; i++) {
    const t = rows > 3 ? Math.pow(i / (rows - 1), 0.86) : i / (rows - 1);
    for (let j = 0; j < cols; j++) {
      const q = (j / (cols - 1)) * 2 - 1,
        c = cols > 5 ? Math.sign(q) * Math.pow(Math.abs(q), 0.92) : q;
      put(t, c, 0, 1, 1);
    }
  }
  for (let i = 1; i < rows; i++)
    for (let j = 1; j < cols; j++) {
      const a = first + (i - 1) * cols + j - 1;
      g.quad(a, a + 1, a + cols + 1, a + cols);
    }
  if (st.rim) {
    // Bevelled thickness along the free edge: this is what reads as a real plate in close-up.
    g.ns = 0;
    const path: [number, number][] = [];
    const r0 = Math.max(1, Math.floor(rows * 0.3));
    const tt = (i: number) => (rows > 3 ? Math.pow(i / (rows - 1), 0.86) : i / (rows - 1));
    for (let i = r0; i < rows; i++) path.push([tt(i), -1]);
    if (st.shape === "plate" || st.shape === "hex") for (let j = 1; j < cols - 1; j++) path.push([1, (j / (cols - 1)) * 2 - 1]);
    for (let i = rows - 1; i >= r0; i--) path.push([tt(i), 1]);
    let pa = -1,
      pb = -1;
    for (const [t, c] of path) {
      const a = put(t, c, 0, 0.72, 1),
        b = put(t, c, 1, 0.24, 0.985);
      if (pa >= 0) g.quad(pa, a, b, pb);
      pa = a;
      pb = b;
    }
    g.ns = ns;
  }
}

/** Plain skin patch over a surface. */
export function emitSkin(g: Geo, surf: Surf, nu: number, nv: number, u0: number, u1: number, v0: number, v1: number, color: (u: number, v: number) => RGB, inset = 0, spine = false) {
  if (kit.low) {
    nu = Math.ceil(nu * 0.5);
    nv = Math.ceil(nv * 0.5);
  }
  const first = g.p.length / 3;
  if (spine) g.f = 0;
  for (let i = 0; i <= nu; i++) {
    const u = lerp(u0, u1, i / nu);
    if (spine) g.s = u;
    for (let j = 0; j <= nv; j++) {
      const v = lerp(v0, v1, j / nv);
      surf(u, v, P);
      g.v(P[0] - P[3] * inset, P[1] - P[4] * inset, P[2] - P[5] * inset, color(u, v), 1, 0.25 + 0.2 * Math.sin(v * 40), (u * 3.7) % 0.45);
    }
  }
  for (let i = 1; i <= nu; i++)
    for (let j = 1; j <= nv; j++) {
      const a = first + (i - 1) * (nv + 1) + j - 1;
      g.quad(a, a + 1, a + nv + 2, a + nv + 1);
    }
}

/** Curved tapering spike: teeth, fangs, claws, horns and quills. */
export function emitHorn(g: Geo, b: RGB, dir: RGB, len: number, rad: number, bend: RGB, curve: number, segs: number, sides: number, root: RGB, tip: RGB, flat = 1, rings = 0) {
  if (kit.low) {
    segs = Math.max(2, Math.ceil(segs * 0.4));
    sides = Math.max(4, Math.ceil(sides * 0.5));
  }
  const d = new T.Vector3(...dir).normalize(),
    n = new T.Vector3(...bend);
  n.addScaledVector(d, -n.dot(d));
  if (n.lengthSq() < 1e-6) n.set(d.y, -d.x, 0.01);
  n.normalize();
  const w = new T.Vector3().crossVectors(d, n);
  const first = g.p.length / 3;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs,
      a = curve * t,
      cx = curve > 0.001 ? (len * Math.sin(a)) / curve : len * t,
      cy = curve > 0.001 ? (len * (1 - Math.cos(a))) / curve : 0;
    const r = rad * Math.pow(1 - t, 0.72) * (1 + (rings ? 0.07 * Math.sin(t * rings * TAU) * (1 - t) : 0)) + rad * 0.015;
    // Frame follows the arc so thick horns do not shear.
    const nx = Math.cos(a),
      dx = -Math.sin(a);
    const c = mix3(root, tip, smooth(0.05, 0.85, t)),
      k = lerp(0.55, 1, smooth(0, 0.22, t));
    for (let j = 0; j < sides; j++) {
      const q = (j / sides) * TAU,
        e = Math.cos(q) * r,
        o = Math.sin(q) * r * flat;
      g.v(b[0] + d.x * (cx + dx * e) + n.x * (cy + nx * e) + w.x * o, b[1] + d.y * (cx + dx * e) + n.y * (cy + nx * e) + w.y * o, b[2] + d.z * (cx + dx * e) + n.z * (cy + nx * e) + w.z * o, c, k);
    }
  }
  for (let i = 1; i <= segs; i++)
    for (let j = 0; j < sides; j++) {
      const a = first + (i - 1) * sides + j,
        e = first + (i - 1) * sides + ((j + 1) % sides);
      g.quad(a, e, e + sides, a + sides);
    }
}

/** Tube swept through control points with a radius per point. */
export function emitTube(g: Geo, pts: RGB[], radii: number[], sides: number, color: (t: number) => RGB, steps = 6, flat = 1) {
  if (kit.low) {
    steps = Math.max(1, Math.ceil(steps * 0.35));
    sides = Math.max(4, Math.ceil(sides * 0.55));
  }
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, "centripetal");
  const n = (pts.length - 1) * steps,
    first = g.p.length / 3,
    frames = curve.computeFrenetFrames(n, false),
    q = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(t, q);
    const f = t * (radii.length - 1),
      k = Math.min(radii.length - 2, Math.floor(f)),
      r = lerp(radii[k], radii[k + 1], smooth(0, 1, f - k)),
      c = color(t),
      N = frames.normals[i],
      B = frames.binormals[i];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r * flat;
      g.v(q.x + N.x * x + B.x * y, q.y + N.y * x + B.y * y, q.z + N.z * x + B.z * y, c);
    }
  }
  for (let i = 1; i <= n; i++)
    for (let j = 0; j < sides; j++) {
      const a = first + (i - 1) * sides + j,
        e = first + (i - 1) * sides + ((j + 1) % sides);
      g.quad(a, e, e + sides, a + sides);
    }
}

export function emitBall(g: Geo, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: RGB, nu = 10, nv = 14) {
  if (kit.low) {
    nu = Math.max(4, Math.ceil(nu * 0.5));
    nv = Math.max(6, Math.ceil(nv * 0.5));
  }
  const first = g.p.length / 3;
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const a = (i / nu) * Math.PI,
        b = (j / nv) * TAU;
      g.v(x + rx * Math.sin(a) * Math.cos(b), y + ry * Math.cos(a), z + rz * Math.sin(a) * Math.sin(b), c);
    }
  for (let i = 1; i <= nu; i++)
    for (let j = 1; j <= nv; j++) {
      const a = first + (i - 1) * (nv + 1) + j - 1;
      g.quad(a, a + 1, a + nv + 2, a + nv + 1);
    }
}

/** Loft section: z, centre y, half width, rise above centre, drop below centre, superellipse power. */
export type Sec = [number, number, number, number, number, number?];
export function loft(secs: Sec[], cx = 0): Surf {
  const zf = secs[0][0],
    zb = secs[secs.length - 1][0],
    n = secs.length;
  const val = (z: number, k: number) => {
    let i = 0;
    while (i < n - 2 && z < secs[i + 1][0]) i++;
    const a = secs[i],
      b = secs[i + 1],
      h = a[0] - b[0],
      t = clamp((a[0] - z) / h, 0, 1);
    const get = (q: number) => (secs[clamp(q, 0, n - 1)][k] ?? 0.92) as number,
      zz = (q: number) => secs[clamp(q, 0, n - 1)][0];
    const slope = (q: number) => (q <= 0 || q >= n - 1 ? (get(q <= 0 ? 1 : n - 1) - get(q <= 0 ? 0 : n - 2)) / (zz(q <= 0 ? 0 : n - 2) - zz(q <= 0 ? 1 : n - 1)) : (get(q + 1) - get(q - 1)) / (zz(q - 1) - zz(q + 1)));
    const m0 = slope(i) * h,
      m1 = slope(i + 1) * h,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * get(i) + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * get(i + 1) + (t3 - t2) * m1;
  };
  const S = (x: number, p: number) => Math.sign(x) * Math.pow(Math.abs(x), p);
  const pos = (u: number, v: number, o: number[]) => {
    const z = lerp(zf, zb, clamp(u, 0, 1)),
      a = v * TAU,
      s = Math.sin(a),
      c = Math.cos(a),
      pw = val(z, 5);
    o[0] = cx + Math.max(0.001, val(z, 2)) * S(s, pw);
    o[1] = val(z, 1) + (c >= 0 ? Math.max(0.001, val(z, 3)) : Math.max(0.001, val(z, 4))) * S(c, pw);
    o[2] = z;
  };
  const a = [0, 0, 0],
    b = [0, 0, 0],
    c = [0, 0, 0],
    d = [0, 0, 0],
    e = [0, 0, 0];
  return (u, v, out) => {
    pos(u, v, e);
    const eu = 0.006,
      ev = 0.008;
    pos(Math.max(0, u - eu), v, a);
    pos(Math.min(1, u + eu), v, b);
    pos(u, v - ev, c);
    pos(u, v + ev, d);
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - c[0],
      vy = d[1] - c[1],
      vz = d[2] - c[2];
    // dP/dv x dP/du points outward (v clockwise from the dorsal line, u rearward).
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    if (nx * (e[0] - cx) + ny * (e[1] - val(e[2], 1)) < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    out[0] = e[0];
    out[1] = e[1];
    out[2] = e[2];
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
  };
}

export interface Cover {
  rows: number;
  cols: number;
  u0?: number;
  u1?: number;
  v0: number;
  v1: number;
  style: Partial<ScaleStyle>;
  color: (u: number, v: number, i: number, j: number) => RGB;
  edge: (c: RGB) => RGB;
  overlap?: number;
  skip?: (u: number, v: number) => boolean;
  /** Rows shrink towards the snout. */
  bias?: number;
}
const Q1 = new Float64Array(6),
  Q2 = new Float64Array(6);
/** Imbricated scales over any lofted surface, staggered like brickwork. */
export function cover(g: Geo, surf: Surf, o: Cover) {
  const u0 = o.u0 ?? 0.02,
    u1 = o.u1 ?? 0.97,
    bias = o.bias ?? 1,
    over = o.overlap ?? 1.72;
  const st: ScaleStyle = { cols: 7, rows: 6, shape: "lance", tilt: 0.2, dome: 0.12, keel: 0.1, thick: 0.1, rim: true, base: 0.004, ...o.style };
  if (kit.low) {
    st.cols = st.rows = 3;
    st.rim = false;
  }
  const at = (i: number) => lerp(u0, u1, Math.pow(clamp(i / o.rows, 0, 1.2), bias));
  for (let i = 0; i < o.rows; i++) {
    const u = at(i),
      du = Math.min((at(i + 1) - u) * over, 1 - u),
      step = (o.v1 - o.v0) / o.cols;
    for (let j = 0; j < o.cols + (i & 1 ? 1 : 0); j++) {
      const v = o.v0 + step * (j + (i & 1 ? 0 : 0.5));
      if (o.skip?.(u + du * 0.4, v)) continue;
      surf(u, v, Q1);
      surf(u + du, v, Q2);
      const len = Math.hypot(Q1[0] - Q2[0], Q1[1] - Q2[1], Q1[2] - Q2[2]);
      surf(u + du * 0.4, v - step * 0.5, Q1);
      surf(u + du * 0.4, v + step * 0.5, Q2);
      const wid = Math.hypot(Q1[0] - Q2[0], Q1[1] - Q2[1], Q1[2] - Q2[2]) * 0.5;
      const c = o.color(u, v, i, j);
      emitScale(g, surf, u, v, du, step * 0.49, len, wid, st, c, o.edge(c), (i * 3 + j * 5) & 3, false);
    }
  }
}
