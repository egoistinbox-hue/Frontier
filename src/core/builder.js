import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, fbm3, noise3 } from './math.js';

// ---------------------------------------------------------------------------
// Builder — accumulates thousands of small parts into a single draw call.
// Every vertex carries: position, color (sRGB hex → linear via THREE.Color),
// uv (procedural panel mapping), and a 4-component aux mask:
//   aAux.x = baked AO / contact occlusion
//   aAux.y = waterline rust & salt creep mask
//   aAux.z = wear / edge scuff mask
//   aAux.w = extra (paint peel / bio growth)
// ---------------------------------------------------------------------------

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

const geoCache = new Map();
export function roundedBoxGeo(w, h, d, r = 0.03, seg = 2) {
  const rr = Math.max(0.001, Math.min(r, Math.min(w, h, d) * 0.49));
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${rr.toFixed(4)}|${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, seg, rr);
    geoCache.set(key, g);
  }
  return g;
}

export class Builder {
  constructor(name = 'part') {
    this.name = name;
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
    this.aux = [];
    this.idx = [];
    this.stack = [new THREE.Matrix4()];
    this.count = 0;
    this.uvScale = 0.5; // procedural panel density (uv units per metre * scale)
    this.defaultAux = [1, 0, 0, 0];
  }

  get matrix() {
    return this.stack[this.stack.length - 1];
  }

  // Push a local transform (translation, euler rotation, scale, or Matrix4)
  push(tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    _m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    _m.scale(_v.set(sx, sy, sz));
    _m.setPosition(tx, ty, tz);
    _m2.multiplyMatrices(this.matrix, _m);
    this.stack.push(_m2.clone());
    return this;
  }
  pushMatrix(m) {
    _m2.multiplyMatrices(this.matrix, m);
    this.stack.push(_m2.clone());
    return this;
  }
  pop() {
    if (this.stack.length > 1) this.stack.pop();
    return this;
  }
  // Convenience: run fn inside a pushed transform
  at(tx, ty, tz, rx, ry, rz, sx = 1, sy = sx, sz = sx, fn) {
    this.push(tx, ty, tz, rx, ry, rz, sx, sy, sz);
    fn(this);
    this.pop();
    return this;
  }
  atM(m, fn) {
    this.pushMatrix(m);
    fn(this);
    this.pop();
    return this;
  }

  // -------------------------------------------------------------------------
  // add(geometry, opts)
  //   opts.color: hex | colorFn(worldPos, worldNormal, localPos, localNormal)
  //   opts.localColor: true → colorFn(localPos, localNormal, worldPos, worldNormal)
  //   opts.aux: [ao, rust, wear, extra] | auxFn(...) same arg convention as color
  //   opts.tint: optional scalar fn multiplies color
  //   opts.uvScale: override
  // -------------------------------------------------------------------------
  add(geo, opts = {}) {
    const M = this.matrix;
    const P = geo.attributes.position;
    const N = geo.attributes.normal;
    const UV = geo.attributes.uv;
    const base = this.count;
    const n = P.count;
    _nm.getNormalMatrix(M);
    const hasNormal = !!N;
    const colorOpt = opts.color ?? 0x8a8a8a;
    const isFn = typeof colorOpt === 'function';
    if (!isFn) _c.set(colorOpt);
    const baseColor = _c.clone();
    const auxOpt = opts.aux;
    const auxFn = typeof auxOpt === 'function' ? auxOpt : null;
    const baseAux = Array.isArray(auxOpt) ? auxOpt : this.defaultAux;
    const uvS = opts.uvScale ?? this.uvScale;
    const tintFn = opts.tint;
    const localColor = !!opts.localColor;

    if (globalThis.DEBUG_NAN) {
      for (let i = 0; i < n; i++) {
        const a = P.getX(i), b2 = P.getY(i), c2 = P.getZ(i);
        if (!Number.isFinite(a) || !Number.isFinite(b2) || !Number.isFinite(c2)) {
          console.log('NAN input geo', geo.type, 'count', n, 'at', i, a, b2, c2, new Error().stack.split('\n').slice(2,6).join(' | '));
          break;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i);
      _v.set(lx, ly, lz).applyMatrix4(M);
      const wx = _v.x, wy = _v.y, wz = _v.z;
      if (hasNormal) {
        _n.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(_nm).normalize();
      } else {
        _n.set(0, 1, 0);
      }
      const nx = _n.x, ny = _n.y, nz = _n.z;
      let hex;
      if (isFn) {
        // localColor: pass ship/part-local coords first, then world coords
        hex = localColor
          ? colorOpt(lx, ly, lz, N ? N.getX(i) : 0, N ? N.getY(i) : 1, N ? N.getZ(i) : 0, wx, wy, wz, nx, ny, nz)
          : colorOpt(wx, wy, wz, nx, ny, nz, lx, ly, lz);
      } else {
        hex = baseColor.getHex();
      }
      _c.setHex(hex);
      if (tintFn) {
        const t = tintFn(wx, wy, wz, nx, ny, nz, lx, ly, lz);
        if (t !== 1) _c.multiplyScalar(t);
      }
      this.col.push(_c.r, _c.g, _c.b);
      this.pos.push(wx, wy, wz);
      this.nor.push(nx, ny, nz);

      // uv: prefer generated uv, otherwise planar per dominant local normal
      let u, v;
      if (UV) {
        u = UV.getX(i) * uvS;
        v = UV.getY(i) * uvS;
      } else {
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ay >= ax && ay >= az) { u = wx; v = wz; }
        else if (ax >= az) { u = wz; v = wy; }
        else { u = wx; v = wy; }
        u *= uvS; v *= uvS;
      }
      this.uv.push(u, v);

      let aux;
      if (auxFn) {
        aux = localColor
          ? auxFn(lx, ly, lz, N ? N.getX(i) : 0, N ? N.getY(i) : 1, N ? N.getZ(i) : 0, wx, wy, wz, nx, ny, nz)
          : auxFn(wx, wy, wz, nx, ny, nz, lx, ly, lz);
      } else aux = baseAux;
      this.aux.push(aux[0] ?? 1, aux[1] ?? 0, aux[2] ?? 0, aux[3] ?? 0);
    }

    if (geo.index) {
      const I = geo.index;
      for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    } else {
      for (let i = 0; i < n; i++) this.idx.push(base + i);
    }
    this.count += n;
    return this;
  }

  // Raw triangle (world/local coords of current matrix). Flat normal computed.
  tri(a, b, c, opts = {}) {
    const M = this.matrix;
    const pts = [a, b, c].map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(M));
    const nrm = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...pts[0].toArray(), ...pts[1].toArray(), ...pts[2].toArray()], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([...nrm.toArray(), ...nrm.toArray(), ...nrm.toArray()], 3));
    geo.setIndex([0, 1, 2]);
    // add() would re-transform; temporarily identity
    const saved = this.stack[this.stack.length - 1];
    this.stack[this.stack.length - 1] = new THREE.Matrix4();
    this.add(geo, opts);
    this.stack[this.stack.length - 1] = saved;
    geo.dispose();
    return this;
  }

  quad(a, b, c, d, opts = {}) {
    this.tri(a, b, c, opts);
    this.tri(a, c, d, opts);
    return this;
  }

  // Apply a free-form deformation to everything built so far.
  // fn(x, y, z) → [x, y, z] (returns the same array or a new one).
  // With recomputeNormals the face normals are rebuilt from the new positions.
  deform(fn, recomputeNormals = true) {
    const P = this.pos;
    for (let i = 0; i < P.length; i += 3) {
      const r = fn(P[i], P[i + 1], P[i + 2]);
      if (r) { P[i] = r[0]; P[i + 1] = r[1]; P[i + 2] = r[2]; }
    }
    const N = this.nor;
    const I = this.idx;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let t = 0; t < I.length; t += 3) {
      const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
      A.set(P[ia], P[ia + 1], P[ia + 2]);
      B.set(P[ib], P[ib + 1], P[ib + 2]);
      C.set(P[ic], P[ic + 1], P[ic + 2]);
      B.sub(A); C.sub(A); B.cross(C);
      const l = B.length() || 1;
      B.multiplyScalar(1 / l);
      if (recomputeNormals) {
        N[ia] = B.x; N[ia + 1] = B.y; N[ia + 2] = B.z;
        N[ib] = B.x; N[ib + 1] = B.y; N[ib + 2] = B.z;
        N[ic] = B.x; N[ic + 1] = B.y; N[ic + 2] = B.z;
      }
    }
    if (recomputeNormals) {
      // smooth-ish blend: keep face normals per triangle vertex (already flat)
    }
    return this;
  }

  // Flip any triangle whose winding faces toward (cx,cy,cz) instead of away.
  // Robust for convex-ish shells (hull skins, rocks). Rebuilds normals.
  orientOutward(cx = 0, cy = 0, cz = 0) {
    const P = this.pos, I = this.idx, N = this.nor;
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
    for (let t = 0; t < I.length; t += 3) {
      const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
      A.set(P[ia], P[ia + 1], P[ia + 2]);
      B.set(P[ib], P[ib + 1], P[ib + 2]);
      C.set(P[ic], P[ic + 1], P[ic + 2]);
      B.sub(A); C.sub(A); B.cross(C);
      D.set((P[ia] + P[ib] + P[ic]) / 3 - cx, (P[ia + 1] + P[ib + 1] + P[ic + 1]) / 3 - cy, (P[ia + 2] + P[ib + 2] + P[ic + 2]) / 3 - cz);
      if (B.dot(D) < 0) {
        I[t + 1] = ic / 3; I[t + 2] = ib / 3;
        B.negate();
      }
      const l = B.length() || 1;
      B.multiplyScalar(1 / l);
      N[ia] = N[ib] = N[ic] = 0;
      N[ia] = B.x; N[ia + 1] = B.y; N[ia + 2] = B.z;
      N[ib] = B.x; N[ib + 1] = B.y; N[ib + 2] = B.z;
      N[ic] = B.x; N[ic + 1] = B.y; N[ic + 2] = B.z;
    }
    return this;
  }

  // Translate / rotate / scale everything built so far.
  applyMatrix(m) {
    const P = this.pos, N = this.nor;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.length; i += 3) {
      v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m);
      P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z;
      v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(nm).normalize();
      N[i] = v.x; N[i + 1] = v.y; N[i + 2] = v.z;
    }
    return this;
  }

  get vertexCount() {
    return this.count;
  }
  get triangleCount() {
    return this.idx.length / 3;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aAux', new THREE.Float32BufferAttribute(this.aux, 4));
    const big = this.count > 65535;
    g.setIndex(big ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  toMesh(material, opts = {}) {
    const mesh = new THREE.Mesh(this.toGeometry(), material);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    mesh.name = opts.name ?? this.name;
    return mesh;
  }
}

// ---------------------------------------------------------------------------
// Weathering colour helpers — evaluated per-vertex.
// All return sRGB hex numbers.
// ---------------------------------------------------------------------------

// Large-scale blotchy tone drift common to everything outdoors.
export function drift(hex, x, y, z, amount = 0.12, seed = 0, scale = 0.18) {
  const t = fbm3(x * scale, y * scale, z * scale, 3, seed);
  return blendToward(hex, t > 0 ? 0xffffff : 0x000000, Math.abs(t) * amount);
}
export function blendToward(a, b, t) {
  t = clamp(t, 0, 1);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

// Pitted / speckled rust mask in [0,1]
export function rustMask(x, y, z, seed = 0, scale = 0.6) {
  const n = noise3(x * scale, y * scale, z * scale, seed);
  const m = fbm3(x * scale * 2.7, y * scale * 2.7, z * scale * 2.7, 2, seed + 9);
  return clamp((n * 0.65 + m * 0.55) * 1.35 - 0.35, 0, 1);
}
