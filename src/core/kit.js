import * as THREE from 'three';
import { roundedBoxGeo } from './builder.js';
import { clamp, lerp, TAU, fbm3, noise3, rng } from './math.js';

// ---------------------------------------------------------------------------
// kit.js — reusable procedural "parts" that all generators draw from.
// Everything writes into a Builder (one merged draw call) and takes colours
// as sRGB hex numbers or (x,y,z,nx,ny,nz) → hex functions.
// ---------------------------------------------------------------------------

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

// Basis matrix that maps local +Y onto the direction a→b, origin at a.
export function basisFromTo(a, b, roll = 0) {
  _a.set(a[0], a[1], a[2]);
  _b.set(b[0], b[1], b[2]);
  const dir = _c.subVectors(_b, _a);
  const len = dir.length();
  dir.normalize();
  _q.setFromUnitVectors(_up, dir);
  const m = new THREE.Matrix4().makeRotationFromQuaternion(_q);
  if (roll) m.multiply(new THREE.Matrix4().makeRotationY(roll));
  m.setPosition(_a);
  return { matrix: m, length: len };
}

// ---------------------------------------------------------------------------
// Swept tube with round cross-section along a polyline (rope, pipe, rail, wale)
//   points: Vector3[] | number[][]; radius: number | (i, t) => number
// ---------------------------------------------------------------------------
export function tube(builder, points, radius, opts = {}) {
  const sides = opts.sides ?? 6;
  const pts = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
  if (pts.length < 2) return;
  // parallel transport frames
  const tangents = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    return new THREE.Vector3().subVectors(b, a).normalize();
  });
  let nrm = opts.up ? new THREE.Vector3(...opts.up) : new THREE.Vector3(1, 0, 0);
  if (Math.abs(nrm.dot(tangents[0])) > 0.95) nrm.set(0, 0, 1);
  const frames = [];
  for (let i = 0; i < pts.length; i++) {
    const t = tangents[i];
    nrm.addScaledVector(t, -nrm.dot(t));
    if (nrm.lengthSq() < 1e-6) nrm.set(0, 0, 1).cross(t);
    nrm.normalize();
    const bin = new THREE.Vector3().crossVectors(t, nrm).normalize();
    frames.push({ n: nrm.clone(), b: bin });
  }
  const rings = pts.length;
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < rings; i++) {
    const t = rings > 1 ? i / (rings - 1) : 0;
    const r = typeof radius === 'function' ? radius(i, t) : radius;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      const dx = Math.cos(a), dy = Math.sin(a);
      const n = new THREE.Vector3().addScaledVector(frames[i].n, dx).addScaledVector(frames[i].b, dy);
      pos.push(pts[i].x + n.x * r, pts[i].y + n.y * r, pts[i].z + n.z * r);
      nor.push(n.x, n.y, n.z);
      uv.push(j / sides, i * 0.5);
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const j2 = (j + 1) % sides;
      const a = i * sides + j, b = i * sides + j2, c = (i + 1) * sides + j, d = (i + 1) * sides + j2;
      idx.push(a, c, b, b, c, d);
    }
  }
  // end caps
  const capStart = pos.length / 3;
  const startCenter = pts[0];
  pos.push(startCenter.x, startCenter.y, startCenter.z);
  const t0 = tangents[0];
  nor.push(-t0.x, -t0.y, -t0.z);
  uv.push(0, 0);
  const capEnd = pos.length / 3;
  const endCenter = pts[pts.length - 1];
  pos.push(endCenter.x, endCenter.y, endCenter.z);
  const t1 = tangents[tangents.length - 1];
  nor.push(t1.x, t1.y, t1.z);
  uv.push(0, 0);
  for (let j = 0; j < sides; j++) {
    const j2 = (j + 1) % sides;
    idx.push(capStart, j, j2);
    idx.push(capEnd, (rings - 1) * sides + j2, (rings - 1) * sides + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  builder.add(g, opts);
  g.dispose();
}

// Rope / cable with gravity sag between a and b.
export function rope(builder, a, b, sag = 0.4, radius = 0.035, opts = {}) {
  const segs = opts.segs ?? 10;
  const va = a.isVector3 ? a.toArray() : a;
  const vb = b.isVector3 ? b.toArray() : b;
  a = va; b = vb;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, z = lerp(a[2], b[2], t);
    pts.push([x, y, z]);
  }
  tube(builder, pts, radius, { sides: opts.sides ?? 5, ...opts });
}

// Straight bar between two points with radii (tapered cylinder), rounded ends.
export function bar(builder, a, b, r1, r2 = r1, opts = {}) {
  const { matrix, length } = basisFromTo(a, b);
  const sides = opts.sides ?? 8;
  const g = new THREE.CylinderGeometry(r2, r1, length, sides, 1, false);
  g.translate(0, length / 2, 0);
  builder.atM(matrix, (bb) => bb.add(g, opts));
  g.dispose();
}

// Sphere / ellipsoid helper
export function ball(builder, cx, cy, cz, rx, ry = rx, rz = rx, opts = {}) {
  const g = new THREE.SphereGeometry(1, opts.ws ?? 14, opts.hs ?? 10);
  builder.at(cx, cy, cz, 0, 0, 0, rx, ry, rz, (b) => b.add(g, opts));
  g.dispose();
}

// Rounded box helper in world/local coords (w=x, h=y, d=z)
export function box(builder, cx, cy, cz, w, h, d, opts = {}) {
  const r = opts.bevel ?? Math.min(w, h, d) * 0.08;
  const g = roundedBoxGeo(w, h, d, r, opts.seg ?? 1);
  builder.at(cx, cy, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 1, 1, 1, (b) => b.add(g, opts));
}

// ---- generic parametric grid sheet ------------------------------------------
// fn(u, v) → [x, y, z] in the builder's current local space. u,v ∈ [0,1].
// Returns nothing; colours via opts.color(x,y,z,nx,ny,nz,u,v).
export function sheet(builder, nu, nv, fn, opts = {}) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const p = fn(u, v);
      pos.push(p[0], p[1], p[2]);
      uv.push(u, v);
    }
  }
  const skip = opts.skipCell;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      if (skip && skip((i + 0.5) / nu, (j + 0.5) / nv)) continue;
      const a = i * (nv + 1) + j, b = (i + 1) * (nv + 1) + j, c = i * (nv + 1) + j + 1, d = (i + 1) * (nv + 1) + j + 1;
      if (opts.flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  builder.add(g, opts);
  g.dispose();
}

// Double-sided thin sheet (adds the back face with flipped winding) — for cloth,
// plating strips, leaves, sails.
export function sheet2(builder, nu, nv, fn, opts = {}) {
  sheet(builder, nu, nv, fn, opts);
  sheet(builder, nu, nv, fn, { ...opts, flip: !opts.flip, color: opts.backColor ?? opts.color, aux: opts.backAux ?? opts.aux });
}

// ---- noisy rock / boulder blob ------------------------------------------------
// Deforms a subdivided icosahedron into a faceted boulder with flat planes.
export function boulder(builder, cx, cy, cz, sx, sy, sz, opts = {}) {
  const seed = opts.seed ?? 1;
  const detail = opts.detail ?? 2;
  const g = new THREE.IcosahedronGeometry(1, detail);
  const P = g.attributes.position;
  const ox = opts.ox ?? 0, oy = opts.oy ?? 0, oz = opts.oz ?? 0;
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    // facet noise: quantise to create planar cuts
    const n1 = fbm3(x * 1.1 + ox, y * 1.1 + oy, z * 1.1 + oz, 3, seed);
    const n2 = noise3(x * 2.6 + ox, y * 2.6 + oy, z * 2.6 + oz, seed + 5);
    const k = 1 + n1 * 0.42 + (n2 - 0.5) * 0.22;
    x *= k; y *= k; z *= k;
    // flatten bottom
    if (y < -0.45 && opts.flatten !== false) y = -0.45 - (y + 0.45) * 0.15;
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  builder.at(cx, cy, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, sx, sy, sz, (b) => b.add(g, opts));
  g.dispose();
}

// ---- chain along a curve (alternating torus links) --------------------------
export function chain(builder, points, opts = {}) {
  const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const linkLen = opts.linkLen ?? 0.28;
  const linkR = opts.linkRadius ?? 0.075;
  const tubeR = opts.tube ?? 0.022;
  const geo = new THREE.TorusGeometry(linkR, tubeR, 5, 10);
  // resample polyline uniformly
  const res = [];
  let total = 0;
  const segLens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = pts[i].distanceTo(pts[i + 1]);
    segLens.push(d);
    total += d;
  }
  const count = Math.max(2, Math.floor(total / (linkLen * 0.78)));
  for (let k = 0; k <= count; k++) {
    const target = (k / count) * total;
    let acc = 0, i = 0;
    while (i < segLens.length - 1 && acc + segLens[i] < target) { acc += segLens[i]; i++; }
    const t = segLens[i] > 0 ? clamp((target - acc) / segLens[i], 0, 1) : 0;
    const p = new THREE.Vector3().lerpVectors(pts[i], pts[i + 1], t);
    const dir = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize();
    res.push({ p, dir });
  }
  for (let k = 0; k < res.length; k++) {
    const { p, dir } = res[k];
    _q.setFromUnitVectors(_up, dir);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(_q);
    m.multiply(new THREE.Matrix4().makeRotationY(k % 2 ? Math.PI / 2 : 0));
    m.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    m.setPosition(p);
    builder.atM(m, (b) => b.add(geo, opts));
  }
  geo.dispose();
}

// ---- railing: stanchions + 2 rails along a polyline --------------------------
export function railing(builder, points, opts = {}) {
  const h = opts.height ?? 1.05;
  const r = opts.radius ?? 0.035;
  const step = opts.step ?? 1.6;
  const col = opts.color ?? 0x9a9a9a;
  const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = a.distanceTo(b);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      if (carry > 0.01) { carry -= len / n; continue; }
      const t = k / n;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      bar(builder, [p.x, p.y, p.z], [p.x, p.y + h, p.z], r * 1.15, r * 0.95, { color: col, sides: 5 });
      carry = 0;
    }
  }
  const top = pts.map((p) => [p.x, p.y + h, p.z]);
  const mid = pts.map((p) => [p.x, p.y + h * 0.52, p.z]);
  tube(builder, top, r * 1.35, { color: col, sides: 6 });
  tube(builder, mid, r * 0.85, { color: col, sides: 5 });
}

// ---- ladder ---------------------------------------------------------------
export function ladder(builder, a, b, width = 0.45, opts = {}) {
  const col = opts.color ?? 0x8b8b8b;
  const r = opts.radius ?? 0.03;
  const { matrix, length } = basisFromTo(a, b);
  const side = new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(_b, _a).normalize(), new THREE.Vector3(0, 1, 0));
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize().multiplyScalar(width / 2);
  const dir = new THREE.Vector3().subVectors(_b, _a).normalize();
  const a1 = new THREE.Vector3(...a).add(side), a2 = new THREE.Vector3(...a).sub(side);
  const b1 = new THREE.Vector3(...b).add(side), b2 = new THREE.Vector3(...b).sub(side);
  tube(builder, [a1, b1], r, { color: col, sides: 5 });
  tube(builder, [a2, b2], r, { color: col, sides: 5 });
  const n = Math.floor(length / (opts.rungStep ?? 0.32));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const p1 = new THREE.Vector3().lerpVectors(a1, b1, t), p2 = new THREE.Vector3().lerpVectors(a2, b2, t);
    tube(builder, [p1, p2], r * 0.72, { color: col, sides: 4 });
  }
}

// ---- barrel ---------------------------------------------------------------
export function barrel(builder, cx, cy, cz, opts = {}) {
  const r = opts.r ?? 0.34, h = opts.h ?? 0.86;
  const col = opts.color ?? 0x6d4a2c;
  const band = opts.band ?? 0x3c3a3a;
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 6, true);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) + 0.5;
    const bulge = 0.8 + 0.22 * Math.sin(y * Math.PI);
    P.setXYZ(i, P.getX(i) * bulge, y, P.getZ(i) * bulge);
  }
  g.computeVertexNormals();
  const lid = new THREE.CylinderGeometry(0.8, 0.8, 0.04, 12);
  builder.at(cx, cy, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 1, 1, 1, (b) => {
    b.at(0, 0, 0, 0, 0, 0, r, h, r, (b2) => b2.add(g, { color: col }));
    b.add(lid, { color: opts.lid ?? col }).pop();
  });
  g.dispose();
  lid.dispose();
  for (const yy of [0.14, 0.5, 0.86]) {
    const rr = r * (0.8 + 0.22 * Math.sin(yy * Math.PI)) + 0.018;
    const tg = new THREE.TorusGeometry(rr, 0.028, 5, 12);
    tg.rotateX(Math.PI / 2);
    builder.at(cx, cy + yy * h, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 1, 1, 1, (b) => b.add(tg, { color: band }));
    tg.dispose();
  }
}

// ---- crate ---------------------------------------------------------------
export function crate(builder, cx, cy, cz, w, h, d, opts = {}) {
  const col = opts.color ?? 0x8a6a44;
  const trim = opts.trim ?? 0x5e4427;
  const ry = opts.ry ?? 0;
  builder.at(cx, cy, cz, opts.rx ?? 0, ry, opts.rz ?? 0, 1, 1, 1, (b) => {
    box(b, 0, 0, 0, w, h, d, { color: col, bevel: 0.035 });
    // edge battens
    const t = 0.06;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(b, sx * (w / 2 - t * 0.3), 0, sz * (d / 2 - t * 0.3), t, h + 0.02, t, { color: trim, bevel: 0.012 });
    }
    for (const sy of [-1, 1]) {
      box(b, 0, sy * (h / 2 - t * 0.35), 0, w + 0.02, t, d + 0.02, { color: trim, bevel: 0.012 });
    }
  });
}

// ---- pulley / wheel / porthole / misc circular trims ----------------------
export function torusAt(builder, cx, cy, cz, R, r, opts = {}) {
  const g = new THREE.TorusGeometry(R, r, opts.rs ?? 5, opts.ts ?? 14, opts.arc ?? TAU);
  builder.at(cx, cy, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 1, 1, 1, (b) => b.add(g, opts));
  g.dispose();
}

export function disc(builder, cx, cy, cz, r, opts = {}) {
  const g = new THREE.CylinderGeometry(r, r, opts.h ?? 0.05, opts.seg ?? 16);
  builder.at(cx, cy, cz, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0, 1, 1, 1, (b) => b.add(g, opts));
  g.dispose();
}

// Helper to make common colour functions -------------------------------------
export function tintFn(base, fn) {
  return (x, y, z, nx, ny, nz, lx, ly, lz) => fn(base, x, y, z, nx, ny, nz, lx, ly, lz);
}

// ---------------------------------------------------------------------------
// Oriented quads / triangles: winding is fixed up so the face points along `out`.
// ---------------------------------------------------------------------------
export function quadFacing(builder, a, b, c, d, out, opts = {}) {
  const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
    .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a)));
  if (n.dot(new THREE.Vector3(...out)) >= 0) {
    builder.tri(a, b, c, opts);
    builder.tri(a, c, d, opts);
  } else {
    builder.tri(a, c, b, opts);
    builder.tri(a, d, c, opts);
  }
}

// Box-section bar swept along a polyline.
//   pts: Vector3[] centre/outer line; inward: Vector3[] unit "depth" direction per point
//   width: thickness across S; depth: how far it extends along `inward`
export function boxSweep(builder, pts, inward, opts = {}) {
  const width = opts.width ?? 0.08;
  const depth = opts.depth ?? 0.25;
  const n = pts.length;
  if (n < 2) return;
  const S = [], I = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const T = new THREE.Vector3().subVectors(b, a).normalize();
    const iw = inward[i].clone();
    iw.addScaledVector(T, -iw.dot(T));
    if (iw.lengthSq() < 1e-8) iw.set(0, 1, 0).addScaledVector(T, -T.y);
    iw.normalize();
    const s = new THREE.Vector3().crossVectors(T, iw).normalize();
    I.push(iw); S.push(s);
  }
  const hw = width / 2;
  const P = (i, side, d) => pts[i].clone().addScaledVector(S[i], side * hw).addScaledVector(I[i], d);
  for (let i = 0; i < n - 1; i++) {
    // +S side face (outer face of the web)
    quadFacing(builder, P(i, 1, 0).toArray(), P(i + 1, 1, 0).toArray(), P(i + 1, 1, depth).toArray(), P(i, 1, depth).toArray(), S[i].toArray(), opts);
    // -S side face
    quadFacing(builder, P(i, -1, 0).toArray(), P(i + 1, -1, 0).toArray(), P(i + 1, -1, depth).toArray(), P(i, -1, depth).toArray(), S[i].clone().negate().toArray(), opts);
    // outer edge (at surface)
    quadFacing(builder, P(i, 1, 0).toArray(), P(i + 1, 1, 0).toArray(), P(i + 1, -1, 0).toArray(), P(i, -1, 0).toArray(), I[i].clone().negate().toArray(), opts);
    // inner edge (flange)
    quadFacing(builder, P(i, 1, depth).toArray(), P(i + 1, 1, depth).toArray(), P(i + 1, -1, depth).toArray(), P(i, -1, depth).toArray(), I[i].toArray(), opts);
  }
  // end caps
  for (const i of [0, n - 1]) {
    const dir = i === 0 ? -1 : 1;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const T = new THREE.Vector3().subVectors(b, a).normalize().multiplyScalar(dir);
    quadFacing(builder, P(i, 1, 0).toArray(), P(i, -1, 0).toArray(), P(i, -1, depth).toArray(), P(i, 1, depth).toArray(), T.toArray(), opts);
  }
}
