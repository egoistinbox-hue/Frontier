// Assembly of the finished animal: the fused skin, plus the detail parts that
// are too fine for the distance field (eyes, lids, ears, nose pad, whiskers).
import { buildHyenaField, BODY_BOX } from './body.js';
import { buildHeadField, buildEarGeometry, HEAD_BOX } from './head.js';
import { surfaceNets, taubin, computeNormals } from '../geom/surfacenets.js';
import { ellipsoid, tube, Mesh } from '../mesh.js';
import { fbm, vnoise3 } from '../math.js';

// Head placement, shared by everything that lives in head-local space.
export const HEAD_ORG = [0.668, 0.845, 0];
export const HEAD_PITCH = -0.09;

function headToWorld(p) {
  const dx = p[0], dy = p[1], dz = p[2];
  const cp = Math.cos(HEAD_PITCH), sp = Math.sin(HEAD_PITCH);
  // local -> world (inverse of the field transform)
  return [
    HEAD_ORG[0] + dx * cp + dy * sp,
    HEAD_ORG[1] - dx * sp + dy * cp,
    HEAD_ORG[2] + dz,
  ];
}

export function buildSkeleton({ step = 0.0045, smooth = 5, onProgress } = {}) {
  const field = buildHyenaField();
  const box = BODY_BOX;
  const nx = Math.ceil((box.max[0] - box.min[0]) / step) + 1;
  const ny = Math.ceil((box.max[1] - box.min[1]) / step) + 1;
  const nz = Math.ceil((box.max[2] - box.min[2]) / step) + 1;
  onProgress?.(0.05);
  const grid = field.sample(nx, ny, nz, box.min, step, (t) => onProgress?.(0.05 + t * 0.7));
  const { pos: posArr, idx } = surfaceNets(grid, nx, ny, nz, box.min, step);
  onProgress?.(0.85);
  const pos = taubin(posArr, idx, smooth, 0.55, -0.56);
  onProgress?.(0.95);
  return { pos, idx };
}

// Fine surface relief: hair-flow lumps, skin wrinkles, whisker-pad pitting.
export function addSkinDetail(pos, normals, idx) {
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const nx = normals[i], ny = normals[i + 1], nz = normals[i + 2];
    // short fur clumping
    let d = (fbm(x * 42, y * 42, z * 42, 2) - 0.5) * 0.00075;
    d += (vnoise3(x * 105, y * 105, z * 105) - 0.5) * 0.00022;
    // the mane is longer fur: coarser, ridged relief along the spine and neck
    const crest = Math.min(1, Math.max(0, (y - 0.735) / 0.06)) * Math.min(1, Math.max(0, 1 - Math.abs(z) / 0.075));
    if (crest > 0.01) {
      const strand = fbm(x * 34, y * 34 + z * 12, z * 34, 3);
      d += crest * ((strand - 0.5) * 0.0042 + (vnoise3(x * 70, y * 40, z * 70) - 0.5) * 0.0022);
    }
    pos[i] += nx * d;
    pos[i + 1] += ny * d;
    pos[i + 2] += nz * d;
  }
  return pos;
}

// ----------------------------------------------------------------------- eyes
// Eye-local frame.  Origin: centre of the eyeball.  n: outward from the head,
// u: forward along the head, v: up.  Everything is authored flat, then rotated.
const EYE = { c: [0.048, 0.022, 0.0445], r: 0.0106 };
const EYE_FRAME = { n: [0.34, 0.14, 1.0], u: [0.93, 0.0, -0.36] };

function eyeFrame(side) {
  const nrm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
  const n = nrm([EYE_FRAME.n[0], EYE_FRAME.n[1], EYE_FRAME.n[2] * side]);
  const u = nrm([EYE_FRAME.u[0], EYE_FRAME.u[1], EYE_FRAME.u[2] * side]);
  const v = nrm([u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]]);
  return { n, u, v };
}
// eye-local (x along u, y along v, z along n) -> world
function eyeLocalToWorld(x, y, z, side) {
  const { n, u, v } = eyeFrame(side);
  const p = [
    EYE.c[0] + u[0] * x + v[0] * y + n[0] * z,
    EYE.c[1] + u[1] * x + v[1] * y + n[1] * z,
    (EYE.c[2] + u[2] * x + v[2] * y + n[2] * z) * side,
  ];
  return headToWorld(p);
}

export function buildEye(side) {
  const R = EYE.r;
  const phys = ellipsoid([0, 0, 0], [R, R, R], 40, 26, { name: 'eyeball' });
  const pos = [], idx = [];
  for (let i = 0; i < phys.vertCount; i++) {
    const p = phys.v(i);
    // cornea bulge
    const d = Math.hypot(p[0], p[1], p[2]) || 1;
    const bulge = 1 + 0.045 * Math.max(0, p[2] / R);
    pos.push(...eyeLocalToWorld((p[0] / d) * R * bulge, (p[1] / d) * R * bulge, (p[2] / d) * R * bulge, side));
  }
  idx.push(...phys.idx);
  return { pos: new Float32Array(pos), idx };
}

// Eyelid: a fleshy roll swept around the almond-shaped opening, sitting on a
// sphere slightly larger than the eyeball so it overlaps the skin.
export function buildLids(side) {
  const R = EYE.r * 1.06;
  const segs = 48;
  const pts = [];
  const radii = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    // almond: wider than tall, upper lid rides higher
    const ax = ca * 0.0182;
    const ay = sa * (sa > 0 ? 0.0118 : 0.0092) + 0.0015;
    const rr = R + 0.0016;
    const zz = Math.sqrt(Math.max(0.00005, rr * rr - ax * ax - ay * ay));
    pts.push(eyeLocalToWorld(ax, ay, zz, side));
    // thicker in the middle of each lid, thin at the corners
    const corner = Math.pow(Math.abs(ca), 3);
    radii.push((sa > 0 ? 0.0044 : 0.0034) * (1 - 0.65 * corner));
  }
  // weld the loop closed: reuse the first point
  pts[segs] = pts[0].slice();
  const m = tube(pts, radii, 12, { name: 'lids', samples: segs * 2, closedStart: true });
  // tube() caps both ends; nudge the seam inside the head so it never shows
  const pos = [];
  for (let i = 0; i < m.vertCount; i++) pos.push(...m.v(i));
  return { pos: new Float32Array(pos), idx: m.idx };
}

// ---------------------------------------------------------------------- ears
export function buildEar(side) {
  const e = buildEarGeometry(side);
  const m = new Mesh('ear');
  for (let i = 0; i < e.pos.length; i += 3) {
    m.addVertex(headToWorld([e.pos[i], e.pos[i + 1], e.pos[i + 2]]));
  }
  m.idx = e.idx.slice();
  return m;
}

// ----------------------------------------------------------------- nose pad
export function buildNose() {
  const c = [0.208, -0.040, 0];
  const m = ellipsoid(c, [0.012, 0.016, 0.020], 40, 26, {
    name: 'nose',
    warp(p) {
      const dx = (p[0] - c[0]) / 0.012;
      const dy = (p[1] - c[1]) / 0.016;
      const dz = (p[2] - c[2]) / 0.020;
      // flat front with a notched philtrum
      if (dx > 0.1) p[0] -= Math.pow(dx - 0.1, 2) * 0.004;
      if (dy < 0.1) p[2] -= Math.sign(dz || 1) * Math.exp(-Math.pow(dz * 3.5, 2)) * 0.0035;
      // two nostrils
      const nos = Math.exp(-Math.pow((dz - 0.55) / 0.32, 2) - Math.pow((dy + 0.25) / 0.42, 2));
      p[0] -= nos * 0.006;
      return p;
    },
  });
  // transform into world space
  const w = new Mesh('nose');
  for (let i = 0; i < m.vertCount; i++) w.addVertex(headToWorld(m.v(i)));
  w.idx = m.idx.slice();
  return w;
}

// ------------------------------------------------------------------ whiskers
// Returned as line segments (pairs of points), not triangles.
export function buildWhiskers() {
  const lines = [];
  const roots = [
    [0.180, -0.038, 0.022], [0.188, -0.041, 0.025], [0.174, -0.044, 0.026],
    [0.165, -0.046, 0.024], [0.193, -0.038, 0.019], [0.170, -0.042, 0.027],
  ];
  for (const side of [1, -1]) {
    for (let i = 0; i < roots.length; i++) {
      const r = roots[i];
      const base = headToWorld([r[0], r[1], r[2] * side]);
      const len = 0.052 + (i % 3) * 0.014;
      const dir = [0.70, -0.22 + (i % 2) * 0.14, 0.62 * side];
      const l = Math.hypot(...dir);
      const d = dir.map((v) => v / l);
      const segs = 5;
      let prev = base;
      for (let k = 1; k <= segs; k++) {
        const t = k / segs;
        const droop = -0.22 * t * t;
        const p = [
          base[0] + d[0] * len * t,
          base[1] + (d[1] + droop) * len * t,
          base[2] + d[2] * len * t,
        ];
        lines.push(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
        prev = p;
      }
    }
  }
  return new Float32Array(lines);
}

// --------------------------------------------------------------------- claws
// Blunt, slightly curved claws at the front of each toe.
export function buildClaws() {
  const pos = [], idx = [];
  const addCone = (base, dirIn, len, r) => {
    const d = dirIn.map((v) => v / Math.hypot(...dirIn));
    // two rings + tip
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let a = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const al = Math.hypot(...a);
    a = a.map((v) => v / al);
    const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
    const seg = 10;
    const base0 = pos.length / 3;
    for (let k = 0; k <= 2; k++) {
      const t = k / 2;
      const rr = r * (1 - t * 0.72);
      for (let i = 0; i < seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        pos.push(
          base[0] + d[0] * len * t + (a[0] * Math.cos(th) + b[0] * Math.sin(th)) * rr,
          base[1] + d[1] * len * t + (a[1] * Math.cos(th) + b[1] * Math.sin(th)) * rr,
          base[2] + d[2] * len * t + (a[2] * Math.cos(th) + b[2] * Math.sin(th)) * rr
        );
      }
    }
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < seg; i++) {
        const i2 = (i + 1) % seg;
        const A = base0 + k * seg + i, B = base0 + k * seg + i2;
        const C = base0 + (k + 1) * seg + i2, D = base0 + (k + 1) * seg + i;
        idx.push(A, B, C, A, C, D);
      }
    const tip = pos.length / 3;
    pos.push(base[0] + d[0] * len * 1.15, base[1] + d[1] * len * 1.15, base[2] + d[2] * len * 1.15);
    for (let i = 0; i < seg; i++) {
      const i2 = (i + 1) % seg;
      idx.push(base0 + 2 * seg + i, base0 + 2 * seg + i2, tip);
    }
  };
  for (const s of [1, -1]) {
    for (const [cx, cz, sc] of [[0.140, 0.114, 1.0], [-0.470, 0.112, 0.95]]) {
      for (let i = 0; i < 4; i++) {
        const a = ((i - 1.5) / 3) * 0.85;
        const tx = cx + Math.cos(a) * 0.040 * sc;
        const tz = cz * s + Math.sin(a) * 0.041 * sc;
        addCone([tx + 0.010, 0.016 * sc, tz], [0.86, -0.35, Math.sin(a) * 0.6], 0.020 * sc, 0.0075 * sc);
      }
    }
  }
  return { pos: new Float32Array(pos), idx };
}

export function buildModel(opts = {}) {
  const step = opts.step ?? 0.0045;
  const { pos, idx } = buildSkeleton({ step, smooth: opts.smooth ?? 5, onProgress: opts.onProgress });
  const normals = computeNormals(pos, idx);
  addSkinDetail(pos, normals, idx);
  const normals2 = computeNormals(pos, idx);

  const parts = [
    { name: 'skin', pos, idx, normals: normals2, material: 'skin' },
  ];
  for (const s of [1, -1]) {
    const eye = buildEye(s);
    parts.push({ name: `eye${s}`, pos: Float32Array.from(eye.pos), idx: eye.idx, material: 'eye' });
    const lids = buildLids(s);
    parts.push({ name: `lid${s}`, pos: Float32Array.from(lids.pos), idx: lids.idx, material: 'lid' });
    const ear = buildEar(s);
    parts.push({ name: `ear${s}`, pos: Float32Array.from(ear.pos), idx: ear.idx, material: 'skin' });
  }
  const nose = buildNose();
  parts.push({ name: 'nose', pos: Float32Array.from(nose.pos), idx: nose.idx, material: 'nose' });
  const wh = buildWhiskers();
  parts.push({ name: 'whiskers', lines: wh, material: 'whisker' });
  const cl = buildClaws();
  parts.push({ name: 'claws', pos: cl.pos, idx: cl.idx, material: 'claw' });

  for (const p of parts) if (p.pos && !p.normals) p.normals = computeNormals(p.pos, p.idx);
  return { parts, headOrg: HEAD_ORG, headPitch: HEAD_PITCH };
}
