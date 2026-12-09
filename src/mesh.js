// Minimal indexed triangle mesh with the handful of operations the modeller needs.
import { add3, cross3, lerp, mul3, normalize3, sub3 } from './math.js';

export class Mesh {
  constructor(name = 'mesh') {
    this.name = name;
    this.pos = []; // flat xyz
    this.uv = []; // flat uv
    this.extra = {}; // per-vertex float arrays (e.g. 'bone' weights)
    this.idx = [];
  }
  get vertCount() {
    return this.pos.length / 3;
  }
  v(i) {
    return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]];
  }
  addVertex(p, uv = [0, 0]) {
    this.pos.push(p[0], p[1], p[2]);
    this.uv.push(uv[0], uv[1]);
    return this.vertCount - 1;
  }
  addTri(a, b, c) {
    this.idx.push(a, b, c);
  }
  addQuad(a, b, c, d) {
    this.addTri(a, b, c);
    this.addTri(a, c, d);
  }
  // Append another mesh with optional transform callback.
  merge(other, xf = null) {
    const base = this.vertCount;
    for (let i = 0; i < other.vertCount; i++) {
      let p = other.v(i);
      if (xf) p = xf(p, other, i);
      this.addVertex(p, [other.uv[i * 2], other.uv[i * 2 + 1]]);
      for (const k in other.extra) {
        if (!this.extra[k]) this.extra[k] = new Array(base).fill(0);
        this.extra[k].push(other.extra[k][i]);
      }
    }
    for (const i of other.idx) this.idx.push(base + i);
    return this;
  }
  ensureExtra(name, fill = 0) {
    if (!this.extra[name]) this.extra[name] = new Array(this.vertCount).fill(fill);
    return this.extra[name];
  }
  computeNormals() {
    const n = new Float32Array(this.vertCount * 3);
    for (let t = 0; t < this.idx.length; t += 3) {
      const a = this.idx[t], b = this.idx[t + 1], c = this.idx[t + 2];
      const pa = this.v(a), pb = this.v(b), pc = this.v(c);
      const fn = cross3(sub3(pb, pa), sub3(pc, pa));
      for (const i of [a, b, c]) {
        n[i * 3] += fn[0];
        n[i * 3 + 1] += fn[1];
        n[i * 3 + 2] += fn[2];
      }
    }
    const out = [];
    for (let i = 0; i < this.vertCount; i++) {
      const v = normalize3([n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]);
      out.push(v[0], v[1], v[2]);
    }
    return out;
  }
  // Push every vertex outward along its normal – adds tonal relief to skin.
  displace(fn) {
    const nrm = this.computeNormals();
    for (let i = 0; i < this.vertCount; i++) {
      const p = this.v(i);
      const n = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]];
      const d = fn(p, n, i);
      this.pos[i * 3] += n[0] * d;
      this.pos[i * 3 + 1] += n[1] * d;
      this.pos[i * 3 + 2] += n[2] * d;
    }
    return this;
  }
  bounds() {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < this.vertCount; i++) {
      const p = this.v(i);
      for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k], p[k]);
        mx[k] = Math.max(mx[k], p[k]);
      }
    }
    return { mn, mx };
  }
}

// Merge two arrays of vertices with an average position for indices closer than eps.
// Used to kill the seams where separate surface patches meet.
export function weldMesh(mesh, eps = 1e-4) {
  const key = (p) =>
    `${Math.round(p[0] / eps)}_${Math.round(p[1] / eps)}_${Math.round(p[2] / eps)}`;
  const map = new Map();
  const remap = new Int32Array(mesh.vertCount).fill(-1);
  const pos = [];
  const uv = [];
  const extraNames = Object.keys(mesh.extra);
  const extra = {};
  for (const k of extraNames) extra[k] = [];
  for (let i = 0; i < mesh.vertCount; i++) {
    const p = mesh.v(i);
    const k = key(p);
    let id = map.get(k);
    if (id === undefined) {
      id = pos.length / 3;
      map.set(k, id);
      pos.push(p[0], p[1], p[2]);
      uv.push(mesh.uv[i * 2] || 0, mesh.uv[i * 2 + 1] || 0);
      for (const e of extraNames) extra[e].push(mesh.extra[e][i]);
    }
    remap[i] = id;
  }
  const idx = [];
  for (let t = 0; t < mesh.idx.length; t += 3) {
    const a = remap[mesh.idx[t]], b = remap[mesh.idx[t + 1]], c = remap[mesh.idx[t + 2]];
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  const out = new Mesh(mesh.name);
  out.pos = pos;
  out.uv = uv;
  out.extra = extra;
  out.idx = idx;
  return out;
}

// Grid of rings swept along a spine.  `rings` is a list of {c, x, y, r} frames
// with `x`/`y` the two in-plane basis vectors and `r` a radius per direction.
export function loft(rings, radialSegs = 48, opts = {}) {
  const m = new Mesh(opts.name || 'loft');
  const closedStart = opts.closedStart !== false;
  const closedEnd = opts.closedEnd !== false;
  const ringsV = [];
  for (let s = 0; s < rings.length; s++) {
    const R = rings[s];
    const row = [];
    const t = s / (rings.length - 1);
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // squarish belly / flatter back: superellipse-ish exponent
      const ex = opts.exponent ? opts.exponent(t, a) : 1;
      const px = Math.sign(ca) * Math.pow(Math.abs(ca), ex);
      const py = Math.sign(sa) * Math.pow(Math.abs(sa), ex);
      const rx = typeof R.rx === 'number' ? R.rx : R.r;
      const ry = typeof R.ry === 'number' ? R.ry : R.r;
      const p = [
        R.c[0] + R.x[0] * px * rx + R.y[0] * py * ry,
        R.c[1] + R.x[1] * px * rx + R.y[1] * py * ry,
        R.c[2] + R.x[2] * px * rx + R.y[2] * py * ry,
      ];
      if (opts.shape) opts.shape(p, t, a, R);
      row.push(m.addVertex(p, [j / radialSegs, t]));
    }
    ringsV.push(row);
  }
  for (let s = 0; s < rings.length - 1; s++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = ringsV[s][j], b = ringsV[s][j + 1];
      const c = ringsV[s + 1][j + 1], d = ringsV[s + 1][j];
      m.addQuad(a, b, c, d);
    }
  }
  // caps
  const capFan = (row, dir) => {
    let cx = 0, cy = 0, cz = 0;
    for (const i of row) {
      const p = m.v(i);
      cx += p[0] / row.length;
      cy += p[1] / row.length;
      cz += p[2] / row.length;
    }
    const ci = m.addVertex([cx, cy, cz]);
    for (let j = 0; j < radialSegs; j++) {
      if (dir > 0) m.addTri(ci, row[j], row[j + 1]);
      else m.addTri(ci, row[j + 1], row[j]);
    }
  };
  if (closedStart) capFan(ringsV[0], -1);
  if (closedEnd) capFan(ringsV[rings.length - 1], 1);
  return m;
}

// Ellipsoid (optionally with radial noise) – used for muscle masses, paws, toes, eyes.
export function ellipsoid(center, radii, segs = 40, ringsN = 28, opts = {}) {
  const R = [];
  for (let i = 0; i <= ringsN; i++) {
    const phi = (i / ringsN) * Math.PI;
    R.push({
      c: center,
      x: [1, 0, 0],
      y: [0, Math.cos(phi), Math.sin(phi)],
      r: 1,
      phi,
    });
  }
  const m = new Mesh(opts.name || 'ellipsoid');
  const grid = [];
  for (let i = 0; i <= ringsN; i++) {
    const phi = (i / ringsN) * Math.PI;
    const sy = Math.cos(phi);
    const sr = Math.sin(phi);
    const row = [];
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      let p = [
        center[0] + radii[0] * sr * Math.cos(th),
        center[1] + radii[1] * sy,
        center[2] + radii[2] * sr * Math.sin(th),
      ];
      if (opts.warp) p = opts.warp(p, phi, th);
      row.push(m.addVertex(p, [j / segs, i / ringsN]));
    }
    grid.push(row);
  }
  for (let i = 0; i < ringsN; i++) {
    for (let j = 0; j < segs; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      m.addQuad(a, b, c, d);
    }
  }
  return m;
}

// Sweep a circular cross-section along a 3D polyline (limbs, tail, neck).
export function tube(points, radii, radialSegs = 24, opts = {}) {
  // resample with catmull-rom for smoothness
  const samples = opts.samples || points.length * 6;
  const ctrl = points;
  const n = ctrl.length;
  const get = (t) => {
    const x = Math.max(0, Math.min(1, t)) * (n - 1);
    const i = Math.min(Math.floor(x), n - 2);
    const f = x - i;
    const p0 = ctrl[Math.max(i - 1, 0)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(i + 2, n - 1)];
    const t2 = f * f, t3 = t2 * f;
    const o = [0, 0, 0];
    for (let k = 0; k < 3; k++)
      o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
    return o;
  };
  const rget = (t) => {
    const x = Math.max(0, Math.min(1, t)) * (radii.length - 1);
    const i = Math.min(Math.floor(x), radii.length - 2);
    const f = x - i;
    return lerp(radii[i], radii[i + 1], f);
  };
  const rings = [];
  let prevUp = [0, 1, 0];
  for (let s = 0; s <= samples; s++) {
    const t = s / samples;
    const c = get(t);
    const c2 = get(Math.min(1, t + 0.01));
    const c0 = get(Math.max(0, t - 0.01));
    let T = normalize3(sub3(c2, c0));
    // parallel transport frame
    let X = normalize3(cross3(prevUp, T));
    if (!isFinite(X[0]) || Math.hypot(...X) < 1e-6) X = normalize3(cross3([1, 0, 0], T));
    const Y = normalize3(cross3(T, X));
    prevUp = Y;
    const r = rget(t);
    const squash = opts.squash ? opts.squash(t) : 1; // lateral flattening
    rings.push({ c, x: X, y: Y, rx: r * squash, ry: r });
  }
  const m = loft(rings, radialSegs, { name: opts.name, closedStart: true, closedEnd: true });
  // taper the caps a touch so ends are round
  return m;
}
