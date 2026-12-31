import * as THREE from "three";

/**
 * Forge: a tiny hard-surface modeller.
 *
 * Every vertex carries the bone(s) it hangs from and a "mode" that tells the
 * shared vertex shader how to place it, so one draw call can contain rigid
 * armour, telescoping hydraulics, bending hoses, stretching bellows, walking
 * legs and flapping fins.
 */

export const PAL = { A: 0, B: 1, FRAME: 2, STEEL: 3, RUBBER: 4, TOOTH: 5, GLOW: 6, GUM: 7 } as const;
const SURFACE: [number, number][] = [
  [0.46, 0.55], // A: painted armour
  [0.42, 0.5], // B: accent armour
  [0.52, 0.82], // FRAME: cast iron
  [0.22, 1.0], // STEEL: ground rods, blades
  [0.82, 0.0], // RUBBER
  [0.34, 0.18], // TOOTH
  [0.6, 0.0], // GLOW
  [0.5, 0.25], // GUM: inner throat lining
];

export const MODE = { RIGID: 0, SLEEVE: 1, ROD: 2, HOSE: 3, BLEND: 4, FEMUR: 5, TIBIA: 6, FIN: 7 } as const;

export type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const vec = { sub, add, mul, cross, dot, len, norm, mix: mixV };
export const pol = (r: number, a: number, z: number): V3 => [r * Math.cos(a), r * Math.sin(a), z];

const UV = 0.52;

export class Forge {
  /** 0 = hero, 1 = mid, 2 = far. Builders drop bolts, hoses and bevels as it rises. */
  readonly detail: number;
  private P: number[] = [];
  private N: number[] = [];
  private T: number[] = [];
  private M: number[] = [];
  private B: number[] = [];
  private A: number[] = [];
  private E: number[] = [];
  private I: number[] = [];
  private pal = 2;
  private rough = 0.5;
  private metal = 0.8;
  private glow = 0;
  private boneA = 0;
  private boneB = 0;
  private mode = 0;
  private par = 0;
  private an: V3 = [0, 0, 0];
  private en: V3 = [0, 0, 0];
  private mtx = new THREE.Matrix4();
  private nmx = new THREE.Matrix3();
  private flip = false;
  private stack: THREE.Matrix4[] = [];
  private ou = 0;
  private ov = 0;
  private k = 1;

  constructor(detail: number) {
    this.detail = detail;
  }
  get tris() {
    return this.I.length / 3;
  }

  // --- state ---------------------------------------------------------------
  paint(pal: number, o: { rough?: number; metal?: number; glow?: number } = {}) {
    this.pal = pal;
    this.rough = o.rough ?? SURFACE[pal][0];
    this.metal = o.metal ?? SURFACE[pal][1];
    this.glow = o.glow ?? (pal === PAL.GLOW ? 1 : 0);
    return this;
  }
  bone(a: number, b = a) {
    this.boneA = a;
    this.boneB = b;
    this.mode = MODE.RIGID;
    this.par = 0;
    this.an = [0, 0, 0];
    this.en = [0, 0, 0];
    return this;
  }
  /** Following rigid parts slide along `dir` when armour flares or is exploded for inspection. */
  armour(dir: V3 | null, gain = 0.1) {
    this.mode = MODE.RIGID;
    this.an = dir ? this.dirOut(dir) : [0, 0, 0];
    this.par = dir ? gain : 0;
    return this;
  }
  push(fn?: (m: THREE.Matrix4) => void) {
    this.stack.push(this.mtx.clone());
    if (fn) {
      const m = new THREE.Matrix4();
      fn(m);
      this.mtx.multiply(m);
    }
    this.sync();
    return this;
  }
  pop() {
    this.mtx = this.stack.pop()!;
    this.sync();
    return this;
  }
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | V3 = 1) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "ZYX"));
    const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    m.compose(new THREE.Vector3(x, y, z), q, sc);
    this.stack.push(this.mtx.clone());
    this.mtx.multiply(m);
    this.sync();
    return this;
  }
  /** Orient local +z along `dir` at `p`, with +y as close as possible to `up`. */
  aim(p: V3, dir: V3, up: V3 = [0, 1, 0]) {
    const z = norm(dir);
    let x = cross(up, z);
    if (len(x) < 1e-3) x = cross([0.3, 0.2, 1], z);
    x = norm(x);
    const y = cross(z, x);
    this.stack.push(this.mtx.clone());
    this.mtx.multiply(new THREE.Matrix4().set(x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2], 0, 0, 0, 1));
    this.sync();
    return this;
  }
  private sync() {
    this.nmx.getNormalMatrix(this.mtx);
    this.flip = this.mtx.determinant() < 0;
  }
  private pt(p: V3): V3 {
    const e = this.mtx.elements;
    return [
      e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12],
      e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13],
      e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14],
    ];
  }
  private dirOut(p: V3): V3 {
    const e = this.mtx.elements;
    return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2], e[1] * p[0] + e[5] * p[1] + e[9] * p[2], e[2] * p[0] + e[6] * p[1] + e[10] * p[2]];
  }
  private shift() {
    // decorrelate the detail texture between parts
    this.k = (this.k * 16807) % 2147483647;
    this.ou = (this.k % 977) / 977;
    this.ov = (this.k % 613) / 613;
  }

  // --- vertex emission -------------------------------------------------------
  private raw(p: V3, n: V3, u: number, v: number, wear: number) {
    this.P.push(p[0], p[1], p[2]);
    this.N.push(n[0], n[1], n[2]);
    this.T.push(u, v);
    this.M.push(this.pal, this.rough, this.metal, this.glow > 0 ? 2 + this.glow : wear);
    this.B.push(this.boneA, this.boneB, this.mode, this.par);
    this.A.push(this.an[0], this.an[1], this.an[2]);
    this.E.push(this.en[0], this.en[1], this.en[2]);
    return this.P.length / 3 - 1;
  }
  private vtx(p: V3, n: V3, wear: number, uv?: [number, number]) {
    let u: number, v: number;
    if (uv) {
      u = uv[0];
      v = uv[1];
    } else {
      const ax = Math.abs(n[0]),
        ay = Math.abs(n[1]),
        az = Math.abs(n[2]);
      if (ax > ay && ax > az) {
        u = p[2];
        v = p[1];
      } else if (ay > az) {
        u = p[0];
        v = p[2];
      } else {
        u = p[0];
        v = p[1];
      }
      u *= UV;
      v *= UV;
    }
    const w = this.pt(p);
    const e = this.nmx.elements;
    const m = norm([
      e[0] * n[0] + e[3] * n[1] + e[6] * n[2],
      e[1] * n[0] + e[4] * n[1] + e[7] * n[2],
      e[2] * n[0] + e[5] * n[1] + e[8] * n[2],
    ]);
    return this.raw(w, m, u + this.ou, v + this.ov, wear);
  }
  private face(a: number, b: number, c: number) {
    if (this.flip) this.I.push(a, c, b);
    else this.I.push(a, b, c);
  }
  /** Flat polygon, wound so that it faces away from `from`. */
  poly(pts: V3[], wear = 0, from?: V3) {
    let n = pts.length === 4 ? cross(sub(pts[2], pts[0]), sub(pts[3], pts[1])) : cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
    if (len(n) < 1e-9) return;
    n = norm(n);
    if (from) {
      let c: V3 = [0, 0, 0];
      for (const p of pts) c = add(c, p);
      if (dot(n, sub(mul(c, 1 / pts.length), from)) < 0) {
        n = mul(n, -1);
        pts = [...pts].reverse();
      }
    }
    const i0 = this.vtx(pts[0], n, wear);
    let prev = this.vtx(pts[1], n, wear);
    for (let i = 2; i < pts.length; i++) {
      const k = this.vtx(pts[i], n, wear);
      this.face(i0, prev, k);
      prev = k;
    }
  }

  // --- solids ----------------------------------------------------------------
  /** Warped box from 8 corners (bit 0 = +x, bit 1 = +y, bit 2 = +z) with worn chamfers. */
  hexa(p: V3[], bevel = 0.03) {
    this.shift();
    let c: V3 = [0, 0, 0];
    for (const q of p) c = add(c, q);
    c = mul(c, 1 / 8);
    const F = [
      [0, 2, 6, 4],
      [1, 3, 7, 5],
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [0, 1, 3, 2],
      [4, 5, 7, 6],
    ];
    if (this.detail > 0 || bevel <= 0) {
      for (const f of F) this.poly(f.map((i) => p[i]), 0.12, c);
      return this;
    }
    const X: V3[] = [],
      Y: V3[] = [],
      Z: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const ex = mul(norm(sub(p[i ^ 1], p[i])), bevel),
        ey = mul(norm(sub(p[i ^ 2], p[i])), bevel),
        ez = mul(norm(sub(p[i ^ 4], p[i])), bevel);
      X.push(add(p[i], add(ey, ez)));
      Y.push(add(p[i], add(ex, ez)));
      Z.push(add(p[i], add(ex, ey)));
    }
    const S = [X, X, Y, Y, Z, Z];
    F.forEach((f, k) => this.poly(f.map((i) => S[k][i]), 0, c));
    for (let i = 0; i < 8; i++) {
      if (!(i & 1)) this.poly([Y[i], Z[i], Z[i ^ 1], Y[i ^ 1]], 1, c);
      if (!(i & 2)) this.poly([X[i], Z[i], Z[i ^ 2], X[i ^ 2]], 1, c);
      if (!(i & 4)) this.poly([X[i], Y[i], Y[i ^ 4], X[i ^ 4]], 1, c);
      this.poly([X[i], Y[i], Z[i]], 1, c);
    }
    return this;
  }
  /** Box centred at the origin; `t` tapers the +z end. */
  box(w: number, h: number, d: number, bevel = 0.025, t: [number, number] = [1, 1]) {
    const p: V3[] = [];
    for (let i = 0; i < 8; i++) {
      const z = i & 4 ? 1 : -1,
        sx = z > 0 ? t[0] : 1,
        sy = z > 0 ? t[1] : 1;
      p.push([((i & 1 ? 1 : -1) * w * sx) / 2, ((i & 2 ? 1 : -1) * h * sy) / 2, (z * d) / 2]);
    }
    return this.hexa(p, Math.min(bevel, w * 0.3, h * 0.3, d * 0.3));
  }
  boxAt(x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0.025, t?: [number, number]) {
    return this.at(x, y, z).box(w, h, d, bevel, t).pop();
  }

  /**
   * Revolve [radius, z] pairs around z. Trace the outside from back to front and
   * the inside from front to back and the normals come out right on their own.
   */
  lathe(profile: ([number, number] | [number, number, number])[], seg: number, o: { flat?: boolean; a0?: number; a1?: number } = {}) {
    this.shift();
    const d = this.detail;
    if (d === 1) seg = Math.max(6, Math.round(seg * 0.55));
    if (d >= 2) seg = Math.max(5, Math.round(seg * 0.34));
    if (o.flat && d < 2) seg = o.a1 === undefined ? seg : seg;
    const a0 = o.a0 ?? 0,
      a1 = o.a1 ?? Math.PI * 2;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, z0] = profile[k],
        [r1, z1] = profile[k + 1];
      const dr = r1 - r0,
        dz = z1 - z0,
        l = Math.hypot(dr, dz);
      if (l < 1e-5) continue;
      const nr = dz / l,
        nz = -dr / l;
      const wear = profile[k + 1][2] ?? (l < 0.075 ? 1 : 0);
      let p0 = -1,
        p1 = -1;
      for (let i = 0; i <= seg; i++) {
        const a = a0 + ((a1 - a0) * i) / seg,
          c = Math.cos(a),
          s = Math.sin(a);
        const uu = a * Math.max(0.35, (r0 + r1) / 2) * UV;
        if (o.flat) {
          if (i === seg) break;
          const b = a0 + ((a1 - a0) * (i + 1)) / seg,
            m = (a + b) / 2;
          const n: V3 = [nr * Math.cos(m), nr * Math.sin(m), nz];
          const A = this.vtx([r0 * c, r0 * s, z0], n, wear, [uu, z0 * UV]),
            B = this.vtx([r0 * Math.cos(b), r0 * Math.sin(b), z0], n, wear, [uu + 0.3, z0 * UV]),
            C = this.vtx([r1 * Math.cos(b), r1 * Math.sin(b), z1], n, wear, [uu + 0.3, z1 * UV + dr * UV]),
            D = this.vtx([r1 * c, r1 * s, z1], n, wear, [uu, z1 * UV + dr * UV]);
          if (r0 > 1e-4) this.face(A, B, C);
          if (r1 > 1e-4) this.face(A, C, D);
          continue;
        }
        const n: V3 = [nr * c, nr * s, nz];
        const q0 = this.vtx([r0 * c, r0 * s, z0], n, wear, [uu, z0 * UV]),
          q1 = this.vtx([r1 * c, r1 * s, z1], n, wear, [uu, z1 * UV + dr * UV]);
        if (i > 0) {
          if (r0 > 1e-4) this.face(p0, q0, q1);
          if (r1 > 1e-4) this.face(p0, q1, p1);
        }
        p0 = q0;
        p1 = q1;
      }
    }
    return this;
  }
  /** Closed cylinder along z with chamfered rims. */
  cyl(r: number, l: number, seg = 12, c = 0.02) {
    const h = l / 2;
    c = Math.min(c, r * 0.3, l * 0.3);
    if (this.detail > 0) return this.lathe([[0, -h], [r, -h], [r, h], [0, h]], seg);
    return this.lathe([[0, -h], [r - c, -h], [r, -h + c], [r, h - c], [r - c, h], [0, h]], seg);
  }
  sphere(r: number, seg = 10, squash = 1) {
    const p: [number, number, number][] = [];
    const n = this.detail > 1 ? 3 : Math.max(4, Math.round(seg / 2));
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / n;
      p.push([Math.max(0, r * Math.cos(a)), r * squash * Math.sin(a), 0]);
    }
    return this.lathe(p, seg);
  }
  torus(R: number, r: number, seg = 28, sides = 8, a0?: number, a1?: number) {
    const p: [number, number, number][] = [];
    const n = this.detail > 0 ? 4 : sides;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      p.push([R + r * Math.cos(a), r * Math.sin(a), 0]);
    }
    return this.lathe(p, seg, { a0, a1 });
  }

  /** Skin consecutive closed rings. Sections should be roughly convex around their centroid. */
  loft(rings: V3[][], o: { smooth?: boolean; capA?: boolean; capB?: boolean; wear?: (ring: number, i: number) => number } = {}) {
    this.shift();
    const n = rings[0].length,
      m = rings.length;
    const mid = rings.map((r) => mul(r.reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / n));
    const wear = o.wear ?? (() => 0);
    if (!o.smooth) {
      for (let k = 0; k < m - 1; k++)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          this.poly([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], wear(k, i), mixV(mid[k], mid[k + 1], 0.5));
        }
    } else {
      const nn: V3[][] = rings.map((r) => r.map(() => [0, 0, 0] as V3));
      for (let k = 0; k < m - 1; k++)
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const a = rings[k][i],
            b = rings[k][j],
            c = rings[k + 1][j],
            d = rings[k + 1][i];
          let f = cross(sub(c, a), sub(d, b));
          const ctr = mul(add(add(a, b), add(c, d)), 0.25);
          if (dot(f, sub(ctr, mixV(mid[k], mid[k + 1], 0.5))) < 0) f = mul(f, -1);
          for (const [p, q] of [
            [k, i],
            [k, j],
            [k + 1, j],
            [k + 1, i],
          ])
            nn[p][q] = add(nn[p][q], f);
        }
      const id = rings.map((r, k) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const q = i % n;
          return this.vtx(r[q], norm(nn[k][q]), wear(k, q), [(i / n) * 2.2, k * 0.24]);
        }),
      );
      const outward = dot(cross(sub(rings[0][1], rings[0][0]), sub(rings[1][0], rings[0][0])), sub(rings[0][0], mid[0])) > 0;
      for (let k = 0; k < m - 1; k++)
        for (let i = 0; i < n; i++) {
          const a = id[k][i],
            b = id[k][i + 1],
            c = id[k + 1][i + 1],
            d = id[k + 1][i];
          if (outward) {
            this.face(a, b, c);
            this.face(a, c, d);
          } else {
            this.face(a, c, b);
            this.face(a, d, c);
          }
        }
    }
    if (o.capA) this.poly(rings[0], 0.3, mid[Math.min(1, m - 1)]);
    if (o.capB) this.poly(rings[m - 1], 0.3, mid[Math.max(0, m - 2)]);
    return this;
  }

  /**
   * Curved armour plate from a surface function. The border rolls inward to form
   * a worn bevel; the inner face can use a different material.
   */
  shell(
    fn: (u: number, v: number) => V3,
    nu: number,
    nv: number,
    th: number,
    o: { bevel?: number; inner?: number; noInner?: boolean; closedV?: boolean } = {},
  ) {
    this.shift();
    const d = this.detail;
    if (d === 1) {
      nu = Math.max(1, Math.ceil(nu / 2));
      nv = Math.max(1, Math.ceil(nv / 2));
    } else if (d >= 2) {
      nu = 1;
      nv = Math.max(1, Math.ceil(nv / 3));
    }
    const b = d === 0 ? (o.bevel ?? 0.06) : 0;
    const us: number[] = [],
      vs: number[] = [];
    if (b > 0) us.push(0);
    for (let i = 0; i <= nu; i++) us.push(b + (1 - 2 * b) * (i / nu));
    if (b > 0) us.push(1);
    if (b > 0 && !o.closedV) vs.push(0);
    for (let i = 0; i <= nv; i++) vs.push(o.closedV ? i / nv : b + (1 - 2 * b) * (i / nv));
    if (b > 0 && !o.closedV) vs.push(1);
    const e = 0.012;
    const P: V3[][] = [],
      Q: V3[][] = [],
      K: V3[][] = [];
    const vw = (v: number) => (o.closedV ? v - Math.floor(v) : Math.max(0, Math.min(1, v)));
    us.forEach((u, i) => {
      P.push([]);
      Q.push([]);
      K.push([]);
      vs.forEach((v, j) => {
        const p = fn(u, v);
        const du = sub(fn(Math.min(1, u + e), v), fn(Math.max(0, u - e), v));
        const dv = o.closedV ? sub(fn(u, vw(v + e)), fn(u, vw(v - e))) : sub(fn(u, vw(v + e)), fn(u, vw(v - e)));
        const n = norm(cross(du, dv));
        const edge = b > 0 && (i === 0 || i === us.length - 1 || (!o.closedV && (j === 0 || j === vs.length - 1)));
        P[i][j] = edge ? sub(p, mul(n, th * 0.62)) : p;
        Q[i][j] = sub(p, mul(n, th));
        K[i][j] = n;
      });
    });
    const ni = us.length,
      nj = vs.length;
    const grid = (G: V3[][], sgn: number, wear: (i: number, j: number) => number) => {
      const id = G.map((row, i) =>
        row.map((p, j) => {
          // tilt normals on the rolled border so the bevel catches light
          let n = mul(K[i][j], sgn);
          if (b > 0 && sgn > 0) {
            const c = G[Math.min(ni - 2, Math.max(1, i))][o.closedV ? j : Math.min(nj - 2, Math.max(1, j))];
            const out = sub(p, c);
            if (len(out) > 1e-6) n = norm(add(n, mul(norm(out), 0.9)));
          }
          return this.vtx(p, n, wear(i, j));
        }),
      );
      for (let i = 0; i < ni - 1; i++)
        for (let j = 0; j < nj - 1; j++) {
          if (sgn > 0) {
            this.face(id[i][j], id[i + 1][j], id[i + 1][j + 1]);
            this.face(id[i][j], id[i + 1][j + 1], id[i][j + 1]);
          } else {
            this.face(id[i][j], id[i + 1][j + 1], id[i + 1][j]);
            this.face(id[i][j], id[i][j + 1], id[i + 1][j + 1]);
          }
        }
    };
    const border = (i: number, j: number) => (b > 0 && (i === 0 || i === ni - 1 || (!o.closedV && (j === 0 || j === nj - 1))) ? 1 : 0);
    grid(P, 1, border);
    if (d < 2 && !o.noInner) {
      const pal = this.pal,
        ro = this.rough,
        me = this.metal,
        gl = this.glow;
      if (o.inner !== undefined) this.paint(o.inner);
      grid(Q, -1, () => 0);
      this.pal = pal;
      this.rough = ro;
      this.metal = me;
      this.glow = gl;
      const ctr = P[ni >> 1][nj >> 1];
      const rim = (a: V3, bb: V3, c: V3, dd: V3) => this.poly([a, bb, c, dd], 0.85, ctr);
      for (let j = 0; j < nj - 1; j++) {
        rim(P[0][j], P[0][j + 1], Q[0][j + 1], Q[0][j]);
        rim(P[ni - 1][j], P[ni - 1][j + 1], Q[ni - 1][j + 1], Q[ni - 1][j]);
      }
      if (!o.closedV)
        for (let i = 0; i < ni - 1; i++) {
          rim(P[i][0], P[i + 1][0], Q[i + 1][0], Q[i][0]);
          rim(P[i][nj - 1], P[i + 1][nj - 1], Q[i + 1][nj - 1], Q[i][nj - 1]);
        }
    }
    return this;
  }

  /** Curved blade: `w` across, `t` thick, sweeping by `bend` toward local +y. Grows along +z. */
  tooth(l: number, w: number, t: number, bend = 0, sides = 6, rings = 4) {
    const s = this.detail > 0 ? 4 : sides,
      m = this.detail > 0 ? 1 : rings;
    const R: V3[][] = [];
    for (let k = 0; k <= m; k++) {
      const f = k / m,
        q = Math.max(0.015, Math.pow(1 - f, 0.72));
      const cy = bend * f * f * l,
        cz = l * (f - 0.1 * Math.abs(bend) * f * f);
      R.push(
        Array.from({ length: s }, (_, i) => {
          const a = (i / s) * Math.PI * 2 + Math.PI / s;
          return [((Math.cos(a) * w) / 2) * q, cy + ((Math.sin(a) * t) / 2) * q, cz] as V3;
        }),
      );
    }
    this.loft(R, { smooth: false, wear: (k) => (k >= m - 1 ? 0.55 : 0.12) });
    return this;
  }
  toothAt(p: V3, dir: V3, up: V3, l: number, w: number, t: number, bend = 0, collar = true) {
    this.aim(p, dir, up);
    this.tooth(l, w, t, bend);
    if (collar && this.detail === 0) {
      const [a, b, c, g] = [this.pal, this.rough, this.metal, this.glow];
      this.paint(PAL.FRAME);
      this.lathe([[w * 0.68, -0.06 * l], [w * 0.7, 0.05 * l], [w * 0.52, 0.12 * l]], 7);
      this.pal = a;
      this.rough = b;
      this.metal = c;
      this.glow = g;
    }
    return this.pop();
  }
  bolt(p: V3, n: V3, r = 0.028, h = 0.02) {
    if (this.detail > 0) return this;
    const save = [this.pal, this.rough, this.metal, this.glow] as const;
    this.paint(PAL.STEEL, { rough: 0.35 });
    this.aim(p, n, [0.31, 0.77, 0.21]).lathe([[r, 0], [r, h], [r * 0.6, h * 1.35, 1], [0, h * 1.35, 0]], 6, { flat: true }).pop();
    [this.pal, this.rough, this.metal, this.glow] = save;
    return this;
  }
  /** Smooth rigid pipe through points. */
  tube(pts: V3[], r: number | ((t: number) => number), sides = 8) {
    this.shift();
    const s = this.detail > 1 ? 3 : this.detail > 0 ? 4 : sides;
    const rad = typeof r === "number" ? () => r : r;
    let up: V3 = [0.2, 1, 0.13];
    let prev: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const t = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      let x = cross(up, t);
      if (len(x) < 1e-3) x = cross([1, 0.1, 0], t);
      x = norm(x);
      const y = cross(t, x);
      up = y;
      const row: number[] = [];
      const R = rad(i / (pts.length - 1));
      for (let k = 0; k <= s; k++) {
        const a = (k / s) * Math.PI * 2,
          n = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
        row.push(this.vtx(add(pts[i], mul(n, R)), n, 0, [k / s, i * 0.18]));
      }
      if (i)
        for (let k = 0; k < s; k++) {
          this.face(prev[k], prev[k + 1], row[k + 1]);
          this.face(prev[k], row[k + 1], row[k]);
        }
      prev = row;
    }
    return this;
  }

  // --- articulated parts ------------------------------------------------------
  /** Runs `fn` with vertices emitted in limb space instead of the current matrix. */
  private limb(mode: number, par: number, a: V3, e: V3, fn: () => void) {
    const save = [this.mode, this.par, this.an, this.en, this.mtx, this.flip] as const;
    this.an = this.pt(a);
    this.en = e;
    this.mode = mode;
    this.par = par;
    this.mtx = new THREE.Matrix4();
    this.sync();
    fn();
    this.mode = save[0];
    this.par = save[1];
    this.an = save[2];
    this.en = save[3];
    this.mtx = save[4];
    this.sync();
  }
  /**
   * Telescoping hydraulic cylinder from point `a` on bone A to point `b` on bone B.
   * The sleeve tracks A, the chrome rod tracks B; both always point at each other.
   */
  piston(a: V3, boneA: number, b: V3, boneB: number, r: number, rest: number, o: { matB?: boolean } = {}) {
    if (this.detail > 1) return this;
    const [ba, bb] = [this.boneA, this.boneB];
    this.boneA = boneA;
    this.boneB = boneB;
    const e = o.matB === false ? b : this.pt(b);
    const Ls = rest * 0.62,
      Lr = rest * 0.7,
      seg = 10;
    const pal = this.pal;
    this.paint(PAL.FRAME, { rough: 0.4 });
    this.limb(MODE.SLEEVE, 0, a, e, () => {
      if (this.detail > 0) this.lathe([[r, 0], [r, Ls]], 6);
      else {
        this.sphere(r * 1.45, 8);
        this.lathe([[r, 0], [r, Ls * 0.86], [r * 1.22, Ls * 0.88], [r * 1.22, Ls * 0.98], [r * 1.02, Ls], [0.3 * r, Ls]], seg);
        this.paint(PAL.B);
        this.lathe([[r * 1.06, Ls * 0.18], [r * 1.06, Ls * 0.27]], seg);
      }
    });
    this.paint(PAL.STEEL, { rough: 0.12 });
    this.limb(MODE.ROD, 0, a, e, () => {
      this.lathe([[r * 0.56, 0], [r * 0.56, Lr]], this.detail > 0 ? 5 : seg);
      if (this.detail === 0) {
        this.paint(PAL.FRAME);
        this.sphere(r * 1.3, 8);
      }
    });
    this.paint(pal);
    this.boneA = ba;
    this.boneB = bb;
    return this;
  }
  /** Flexible line between two bones. `lead` sets how far it runs along each bone's z axis. */
  hose(a: V3, boneA: number, b: V3, boneB: number, r: number, lead = -0.4, seg = 7) {
    if (this.detail > 0) return this;
    const [ba, bb] = [this.boneA, this.boneB];
    this.boneA = boneA;
    this.boneB = boneB;
    const e = this.pt(b);
    this.limb(MODE.HOSE, lead, a, e, () => {
      const s = 6;
      let prev: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const row: number[] = [];
        const R = r * (i === 0 || i === seg ? 1.45 : i % 2 ? 1 : 1.08);
        for (let k = 0; k <= s; k++) {
          const q = (k / s) * Math.PI * 2;
          row.push(this.raw([Math.cos(q) * R, Math.sin(q) * R, i / seg], [Math.cos(q), Math.sin(q), 0], k / s, i * 0.2, 0));
        }
        if (i)
          for (let k = 0; k < s; k++) {
            this.I.push(prev[k], prev[k + 1], row[k + 1]);
            this.I.push(prev[k], row[k + 1], row[k]);
          }
        prev = row;
      }
    });
    this.boneA = ba;
    this.boneB = bb;
    return this;
  }
  /**
   * Accordion gaiter blended between two bones. `offset` converts bone-A space to
   * bone-B space at rest; the profile's third entry is the blend weight.
   */
  bellows(profile: [number, number, number][], boneA: number, boneB: number, offset: V3, seg = 20) {
    const [ba, bb] = [this.boneA, this.boneB];
    this.boneA = boneA;
    this.boneB = boneB;
    const save = [this.mode, this.par, this.en] as const;
    this.mode = MODE.BLEND;
    this.en = offset;
    const s = this.detail > 1 ? 6 : this.detail > 0 ? 10 : seg;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, z0, w0] = profile[k],
        [r1, z1, w1] = profile[k + 1];
      const l = Math.hypot(r1 - r0, z1 - z0) || 1,
        nr = (z1 - z0) / l,
        nz = -(r1 - r0) / l;
      let a = -1,
        b = -1;
      for (let i = 0; i <= s; i++) {
        const q = (i / s) * Math.PI * 2,
          c = Math.cos(q),
          d = Math.sin(q);
        this.par = w0;
        const x = this.vtx([r0 * c, r0 * d, z0], [nr * c, nr * d, nz], 0, [i / s, k * 0.13]);
        this.par = w1;
        const y = this.vtx([r1 * c, r1 * d, z1], [nr * c, nr * d, nz], 0, [i / s, k * 0.13 + 0.1]);
        if (i) {
          this.face(a, x, y);
          this.face(a, y, b);
        }
        a = x;
        b = y;
      }
    }
    [this.mode, this.par, this.en] = save;
    this.boneA = ba;
    this.boneB = bb;
    return this;
  }
  /** Elastic membrane between two bones; `w(u,v)` picks the blend weight. */
  web(fn: (u: number, v: number) => V3, w: (u: number, v: number) => number, nu: number, nv: number, boneA: number, boneB: number, offset: V3) {
    const [ba, bb] = [this.boneA, this.boneB];
    this.boneA = boneA;
    this.boneB = boneB;
    const save = [this.mode, this.par, this.en] as const;
    this.mode = MODE.BLEND;
    this.en = offset;
    for (const side of [1, -1]) {
      const id: number[][] = [];
      for (let i = 0; i <= nu; i++) {
        id.push([]);
        for (let j = 0; j <= nv; j++) {
          const u = i / nu,
            v = j / nv,
            e = 0.02;
          const n = norm(cross(sub(fn(u + e, v), fn(u - e, v)), sub(fn(u, v + e), fn(u, v - e))));
          this.par = w(u, v);
          id[i].push(this.vtx(fn(u, v), mul(n, side), 0, [u * 2, v]));
        }
      }
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const a = id[i][j],
            b = id[i + 1][j],
            c = id[i + 1][j + 1],
            d = id[i][j + 1];
          if (side > 0) {
            this.face(a, b, c);
            this.face(a, c, d);
          } else {
            this.face(a, c, b);
            this.face(a, d, c);
          }
        }
    }
    [this.mode, this.par, this.en] = save;
    this.boneA = ba;
    this.boneB = bb;
    return this;
  }
  /** Two-segment walking leg. `foot` is the rest contact in segment space, `phase` its gait offset. */
  leg(hip: V3, footX: number, footY: number, phase: number, l1: number, femur: () => void, tibia: () => void) {
    this.limb(MODE.FEMUR, l1, hip, [footX, footY, phase], femur);
    this.limb(MODE.TIBIA, l1, hip, [footX, footY, phase], tibia);
    return this;
  }
  /** Parts emitted by `fn` hinge about local z at `hinge`, beating with the swim phase. */
  fin(hinge: V3, amp: number, base: number, phase: number, fn: () => void) {
    this.limb(MODE.FIN, phase, hinge, [amp, base, 0], fn);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    const f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute("position", f(this.P, 3));
    g.setAttribute("normal", f(this.N, 3));
    g.setAttribute("uv", f(this.T, 2));
    g.setAttribute("aMat", f(this.M, 4));
    g.setAttribute("aBone", f(this.B, 4));
    g.setAttribute("aAncA", f(this.A, 3));
    g.setAttribute("aAncB", f(this.E, 3));
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1));
    return g;
  }
}
