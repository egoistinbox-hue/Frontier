// Signed distance primitives and a bucketed field sampler.
import { clamp } from '../math.js';

export const smin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
};
export const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- primitives: all return a distance estimate --------------------
export function sdEllipsoid(px, py, pz, p, r) {
  const x = (px - p[0]) / r[0], y = (py - p[1]) / r[1], z = (pz - p[2]) / r[2];
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  if (k1 === 0) return -Math.min(r[0], r[1], r[2]);
  return (k0 * (k0 - 1)) / k1;
}

// round cone / tapered capsule between a (ra) and b (rb)
export function sdCapsule(px, py, pz, a, b, ra, rb, axisScale = 1) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const L2 = bax * bax + bay * bay + baz * baz;
  let t = ((px - a[0]) * bax + (py - a[1]) * bay + (pz - a[2]) * baz) / L2;
  t = clamp(t, 0, 1);
  const cx = a[0] + bax * t, cy = a[1] + bay * t, cz = a[2] + baz * t;
  const r = ra + (rb - ra) * t;
  return Math.hypot(px - cx, py - cy, pz - cz) - r;
}

// rounded box (for flattened shapes like the nose pad, lips)
export function sdRoundBox(px, py, pz, p, r, rad) {
  const qx = Math.abs(px - p[0]) - r[0] + rad;
  const qy = Math.abs(py - p[1]) - r[1] + rad;
  const qz = Math.abs(pz - p[2]) - r[2] + rad;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
    Math.min(Math.max(qx, Math.max(qy, qz)), 0) -
    rad
  );
}

export function sdTorus(px, py, pz, p, R, r, plane = 'xz') {
  let x, y, z;
  if (plane === 'xz') {
    x = Math.hypot(px - p[0], pz - p[2]) - R;
    y = py - p[1];
    z = 0;
  } else if (plane === 'xy') {
    x = Math.hypot(px - p[0], py - p[1]) - R;
    y = pz - p[2];
    z = 0;
  } else {
    x = Math.hypot(py - p[1], pz - p[2]) - R;
    y = px - p[0];
    z = 0;
  }
  return Math.hypot(x, y, z) - r;
}

// --------------------------------------------------------------------------
// Field: a list of operations evaluated per sample, with coarse-grid bucketing
// so far-away primitives are skipped.
export class Field {
  constructor(bbox, cell = 0.09) {
    this.bbox = bbox;
    this.cell = cell;
    this.ops = []; // {kind, fn, lo, hi, k}
    this.nx = Math.ceil((bbox.max[0] - bbox.min[0]) / cell) + 1;
    this.ny = Math.ceil((bbox.max[1] - bbox.min[1]) / cell) + 1;
    this.nz = Math.ceil((bbox.max[2] - bbox.min[2]) / cell) + 1;
    this.buckets = new Array(this.nx * this.ny * this.nz);
  }
  _register(op) {
    const { lo, hi, k } = op;
    const c = this.cell, mn = this.bbox.min;
    const i0 = Math.max(0, Math.floor((lo[0] - k - mn[0]) / c));
    const i1 = Math.min(this.nx - 1, Math.floor((hi[0] + k - mn[0]) / c));
    const j0 = Math.max(0, Math.floor((lo[1] - k - mn[1]) / c));
    const j1 = Math.min(this.ny - 1, Math.floor((hi[1] + k - mn[1]) / c));
    const k0 = Math.max(0, Math.floor((lo[2] - k - mn[2]) / c));
    const k1 = Math.min(this.nz - 1, Math.floor((hi[2] + k - mn[2]) / c));
    for (let z = k0; z <= k1; z++)
      for (let y = j0; y <= j1; y++)
        for (let x = i0; x <= i1; x++) {
          const id = x + this.nx * (y + this.ny * z);
          (this.buckets[id] || (this.buckets[id] = [])).push(op);
        }
  }
  add(fn, lo, hi, k = 0.03) {
    const op = { kind: 'add', fn, lo, hi, k };
    this.ops.push(op);
    this._register(op);
    return this;
  }
  sub(fn, lo, hi, k = 0.01) {
    const op = { kind: 'sub', fn, lo, hi, k };
    this.ops.push(op);
    this._register(op);
    return this;
  }
  // distance at a point, respecting addition order (subtractions always last)
  eval(px, py, pz) {
    const c = this.cell, mn = this.bbox.min;
    const i = clamp(Math.floor((px - mn[0]) / c), 0, this.nx - 1);
    const j = clamp(Math.floor((py - mn[1]) / c), 0, this.ny - 1);
    const k = clamp(Math.floor((pz - mn[2]) / c), 0, this.nz - 1);
    const list = this.buckets[i + this.nx * (j + this.ny * k)];
    // start far outside
    let d = 1e3;
    let sub = 1e3;
    if (list) {
      for (let n = 0; n < list.length; n++) {
        const op = list[n];
        const v = op.fn(px, py, pz);
        if (op.kind === 'add') d = d > 1e2 ? v : smin(d, v, op.k);
        else sub = sub > 1e2 ? v : smin(sub, v, op.k);
      }
    }
    if (d > 1e2) d = 0.5;
    if (sub < 1e2) d = smax(d, -sub, 0.006);
    return d;
  }
  sample(nx, ny, nz, origin, step, onProgress) {
    const out = new Float32Array(nx * ny * nz);
    for (let k = 0; k < nz; k++) {
      const pz = origin[2] + k * step;
      for (let j = 0; j < ny; j++) {
        const py = origin[1] + j * step;
        const rowBase = nx * (j + ny * k);
        for (let i = 0; i < nx; i++) {
          out[rowBase + i] = this.eval(origin[0] + i * step, py, pz);
        }
      }
      if (onProgress && k % 8 === 0) onProgress(k / nz);
    }
    return out;
  }
}

// Helper to build bboxes for primitives
export function ellipsoidOp(field, p, r, k = 0.04) {
  field.add((x, y, z) => sdEllipsoid(x, y, z, p, r), [p[0] - r[0], p[1] - r[1], p[2] - r[2]], [p[0] + r[0], p[1] + r[1], p[2] + r[2]], k);
}
export function capsuleOp(field, a, b, ra, rb, k = 0.04) {
  field.add(
    (x, y, z) => sdCapsule(x, y, z, a, b, ra, rb),
    [Math.min(a[0] - ra, b[0] - rb), Math.min(a[1] - ra, b[1] - rb), Math.min(a[2] - ra, b[2] - rb)],
    [Math.max(a[0] + ra, b[0] + rb), Math.max(a[1] + ra, b[1] + rb), Math.max(a[2] + ra, b[2] + rb)],
    k
  );
}
