import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Assets } from '../assets';
import { Rng, clamp, lerp, noise2, smooth } from '../math';
import { type ColliderGrid, RAMPS, center, cliff, half, headingAt, height } from './route';
import { BUMP } from './terrain';

/* ------------------------------------------------------------------ geometry
 * Faceted blocks, stacked hoodoos and boulders in the vocabulary of the project's Desert rock set:
 * a direction field clipped by random planes, then weathered with ledges and pitting. */
function finish(g: THREE.BufferGeometry, shade: (x: number, y: number, z: number) => number) {
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4);
  m.computeVertexNormals();
  const p = m.attributes.position, c = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) c[i] = shade(p.getX(i), p.getY(i), p.getZ(i));
  m.setAttribute('aAo', new THREE.BufferAttribute(c, 1));
  return m;
}
function block(seed: number, res: number, tall: boolean) {
  const r = new Rng(seed), g = new THREE.BoxGeometry(1, 1, 1, res, tall ? Math.round(res * 1.7) : res, res);
  const planes: number[][] = [];
  const sides = 5 + r.int(4);
  for (let i = 0; i < sides; i++) { const a = ((i + r.range(-0.3, 0.3)) / sides) * 6.283, t = tall ? r.range(-0.02, 0.2) : r.range(-0.4, 0.55); planes.push([Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t), r.range(0.36, 0.52)]); }
  for (let i = 0; i < 3; i++) { const a = r.next() * 6.283, t = r.range(0.06, tall ? 0.42 : 0.7); planes.push([Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t), r.range(0.44, 0.54)]); }
  planes.push([0, -1, 0, 0.5]);
  const p = g.attributes.position, off = r.range(0, 50), bands = r.range(7, 11), jag = tall ? 0.055 : 0.03;
  const ledge = (y: number, a: number) => { const t = y * bands + noise2(a * 2 + off, y * 3) * 0.7, f = t - Math.floor(t); return smooth(0, 0.16, f) * (1 - smooth(0.55, 1, f)); };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
    let d = 9;
    for (const q of planes) { const k = q[0] * x + q[1] * y + q[2] * z; if (k > 0.02) d = Math.min(d, q[3] / k); }
    d = Math.min(d, 0.86);
    const X = x * d, Y = y * d, Z = z * d, a = Math.atan2(z, x);
    const w = 1 + (ledge(Y, a) - 0.5) * jag * 2 * smooth(0.98, 0.7, Math.abs(y)) + noise2(X * 7 + off, Y * 7 + Z * 6) * 0.045 + noise2(X * 17 + Z * 13, Y * 17 + off) * 0.018;
    p.setXYZ(i, X * w, Y * (1 + noise2(X * 5 + off, Z * 5) * 0.04), Z * w);
  }
  return finish(g, (X, Y, Z) => clamp(0.72 + 0.3 * ledge(Y, Math.atan2(Z, X)) + noise2(X * 9 + off, (Y + Z) * 9) * 0.14 - 0.25 * smooth(-0.25, -0.5, Y)));
}
function hoodoo(seed: number, seg: number) {
  const r = new Rng(seed), rows = Math.round(seg * 2.1), g = new THREE.CylinderGeometry(1, 1, 1, seg, rows), p = g.attributes.position;
  const n = 3 + r.int(3), knots: [number, number][] = [];
  for (let i = 0; i <= n * 2; i++) knots.push([i / (n * 2), i % 2 ? r.range(0.19, 0.27) : r.range(0.34, 0.5) * (1 - (i / (n * 2)) * 0.3)]);
  knots[0][1] = 0.52; knots[knots.length - 2][1] = r.range(0.13, 0.19); knots[knots.length - 1][1] = r.range(0.32, 0.42);
  const prof = (t: number) => { for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], smooth(knots[i - 1][0], knots[i][0], t)); return knots[knots.length - 1][1]; };
  const off = r.range(0, 40);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), l = Math.hypot(x, z), a = Math.atan2(z, x);
    const cap = l < 0.01 ? 0 : 1, rr = prof(Math.min(y, 0.985)) * (1 + noise2(Math.cos(a) * 1.7 + off, Math.sin(a) * 1.7 + y * 5) * 0.2 + noise2(a * 3, y * 24 + off) * 0.05) * (y > 0.97 ? 0.72 : 1);
    p.setXYZ(i, (cap * x * rr) / Math.max(l, 1e-6), y - 0.5 + (cap ? 0 : y > 0.5 ? 0.035 : 0), (cap * z * rr) / Math.max(l, 1e-6));
  }
  return finish(g, (_x, y) => clamp(0.62 + prof(y + 0.5) * 0.85 - 0.2 * smooth(-0.3, -0.5, y)));
}

export function rockMaterial(a: Assets) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRock = { value: a.rock };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAo; attribute float aCream; varying vec3 vWP; varying vec3 vWN; varying float vAo; varying float vCr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(instanceMatrix) * normal); vAo = aAo; vCr = aCream;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uRock; varying vec3 vWP; varying vec3 vWN; varying float vAo; varying float vCr; vec2 gD = vec2(0.0);')
      .replace('#include <normalmap_pars_fragment>', '#include <normalmap_pars_fragment>\n' + BUMP)
      .replace('#include <map_fragment>', `
vec3 bw = pow(abs(normalize(vWN)), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
vec3 rk = texture2D(uRock, vWP.zy * 0.085).rgb * bw.x + texture2D(uRock, vWP.xy * 0.085).rgb * bw.z + texture2D(uRock, vWP.xz * 0.05).rgb * 0.9 * bw.y;
float lum = dot(rk, vec3(0.35, 0.5, 0.15));
rk *= mix(1.0, textureLod(uRock, vec2(vWP.x + vWP.z, vWP.y * 2.0) * 0.012, 2.0).g / 0.15, 0.45);
rk = mix(rk, vec3(1.0, 0.77, 0.50) * (0.12 + lum * 1.75), vCr);
vec2 bu = (bw.x > bw.z && bw.x > bw.y ? vWP.zy : bw.z > bw.y ? vWP.xy : vWP.xz) * 0.085; if (length(vViewPosition) < 110.0) { float b0 = texture2D(uRock, bu, 0.7).g; gD = vec2(texture2D(uRock, bu + dFdx(bu), 0.7).g, texture2D(uRock, bu + dFdy(bu), 0.7).g) - b0; }
rk = mix(rk, vec3(0.40, 0.27, 0.15), 0.55 * smoothstep(0.62, 0.95, vWN.y)); // sand settles on ledges
diffuseColor.rgb *= rk * vAo * 1.12;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, gD, 1.3 / (1.0 + length(vViewPosition) * 0.02));');
  };
  return m;
}

/* ------------------------------------------------------------------ placement */
interface Item { kind: number; m: THREE.Matrix4; cream: number }
const SEG = 220;
export interface Boulder { x: number; y: number; z: number; r: number; vx: number; vy: number; vz: number; q: THREE.Quaternion; wx: number; wy: number; wz: number; state: 0 | 1 | 2; delay: number; hit: number; kind: number }

export class Rocks {
  readonly group = new THREE.Group();
  /** Loose blocks: arch stones and ledge falls. state 0 = held, 1 = falling/rolling, 2 = settled */
  readonly boulders: Boulder[] = [];
  readonly arches: { z: number; from: number; to: number; fallen: boolean }[] = [];
  onImpact: ((b: Boulder, speed: number) => void) | null = null;
  private segs: { z: number; hi: THREE.Group; lo: THREE.Group }[] = [];
  private dyn: THREE.InstancedMesh[] = [];

  constructor(assets: Assets, grid: ColliderGrid) {
    const mat = rockMaterial(assets);
    // 0-3 cliff blocks, 4-6 boulders, 7-9 hoodoos
    const hi = [block(11, 11, true), block(23, 11, true), block(37, 11, true), block(41, 11, true), block(53, 9, false), block(67, 9, false), block(71, 9, false), hoodoo(5, 16), hoodoo(9, 16), hoodoo(15, 16)];
    const lo = [block(11, 5, true), block(23, 5, true), block(37, 5, true), block(41, 5, true), block(53, 4, false), block(67, 4, false), block(71, 4, false), hoodoo(5, 8), hoodoo(9, 8), hoodoo(15, 8)];
    const items = this.layout(grid);
    const bySeg = new Map<number, Item[]>();
    for (const it of items) { const s = Math.floor(it.m.elements[14] / SEG); if (!bySeg.has(s)) bySeg.set(s, []); bySeg.get(s)!.push(it); }
    for (const [s, list] of bySeg) {
      const seg = { z: s * SEG, hi: new THREE.Group(), lo: new THREE.Group() };
      for (const [geos, grp] of [[hi, seg.hi], [lo, seg.lo]] as const) geos.forEach((geo, k) => {
        const l = list.filter((i) => i.kind === k);
        if (!l.length) return;
        const mesh = this.instanced(geo, mat, l.length);
        l.forEach((i, j) => { mesh.setMatrixAt(j, i.m); (mesh.geometry.attributes.aCream.array as Float32Array)[j] = i.cream; });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        grp.add(mesh);
      });
      this.group.add(seg.hi, seg.lo);
      this.segs.push(seg);
    }
    for (let k = 0; k < 3; k++) {
      const n = this.boulders.filter((b) => b.kind === k).length, mesh = this.instanced(hi[4 + k], mat, Math.max(1, n));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.dyn.push(mesh); this.group.add(mesh);
    }
    this.home = this.boulders.map((b) => ({ x: b.x, y: b.y, z: b.z, r: b.r, q: b.q.clone(), delay: b.delay }));
    this.sync();
  }
  private instanced(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a as THREE.BufferAttribute);
    g.setIndex(geo.index);
    g.setAttribute('aCream', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    return new THREE.InstancedMesh(g, mat, n);
  }

  private layout(grid: ColliderGrid) {
    const r = new Rng(4242), out: Item[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const put = (kind: number, x: number, z: number, sx: number, sy: number, sz: number, yaw: number, sink: number, tilt = 0.06, cream = 0, base?: number) => {
      const y = base ?? height(x, z);
      e.set(r.range(-tilt, tilt), yaw, r.range(-tilt, tilt)); q.setFromEuler(e);
      v.set(x, y + sy * 0.5 - sink, z); s.set(sx, sy, sz);
      out.push({ kind, m: new THREE.Matrix4().compose(v, q, s), cream });
      return y;
    };
    const solid = (x: number, z: number, rad: number, top: number) => grid.add({ x, z, r: rad, top, solid: true, ref: -1, alive: true });
    // Canyon walls: two overlapping ranks of blocks along each side.
    for (const side of [-1, 1]) {
      let z = -260;
      while (z < 6000) {
        const k = cliff(z), w = half(z);
        const wd = lerp(9, 15, k) * r.range(0.75, 1.3);
        if (r.next() < lerp(0.16, 1, smooth(0.15, 0.6, k))) {
          const ht = lerp(7, 34, k) * r.range(0.6, 1.25), lat = side * (w + wd * lerp(0.42, 0.3, k) + r.range(0, lerp(4, 2.2, k))), x = center(z) + lat;
          const y = put(r.int(4), x, z, wd * 1.5, ht, wd * r.range(1.2, 1.9), headingAt(z) + r.range(-0.3, 0.3), 2.5, 0.05, r.next() < 0.28 ? r.range(0.55, 0.95) : r.range(0, 0.12), k > 0.5 ? height(center(z) + side * (w - 7), z) : undefined);
          solid(x, z, wd * 0.56, y + ht);
          if (k > 0.5) { const x2 = center(z) + side * (w + wd * 1.5 + 6); put(r.int(4), x2, z + r.range(-4, 4), wd * 1.9, ht * 1.35, wd * 2, r.range(0, 6), 6, 0.05, r.next() < 0.2 ? 0.7 : 0.05); }
          if (r.next() < 0.6) { const b = r.range(1.4, 3.4), xb = center(z + 4) + side * (w - r.range(0.5, 3)); const yb = put(4 + r.int(3), xb, z + 4, b * 1.3, b, b * 1.2, r.next() * 6, b * 0.22, 0.4); solid(xb, z + 4, b * 0.55, yb + b * 0.8); }
        }
        z += wd * lerp(1.7, 0.82, k);
      }
    }
    // Obstacles inside the drivable valley. The herd parts around them, so they double as cover.
    for (let z = 150; z < 5300; z += r.range(24, 46)) {
      const w = half(z), k = cliff(z);
      if (RAMPS.some((p) => Math.abs(z - p[0] + 6) < 34)) continue;
      const lat = r.sign() * r.range(k > 0.8 ? 12 : 11, w - 6), x = center(z) + lat;
      if (r.next() < 0.36) {
        const ht = r.range(6, 13), wd = ht * r.range(0.42, 0.6), y = put(7 + r.int(3), x, z, wd, ht, wd, r.next() * 6, 0.5, 0.05, r.next() < 0.35 ? 0.85 : 0.05);
        solid(x, z, wd * 0.46, y + ht);
      } else {
        const n = 1 + r.int(3);
        for (let i = 0; i < n; i++) { const b = r.range(1.5, 4.6) / (1 + i * 0.7), xb = x + i * r.range(-4, 4), zb = z + i * r.range(-4, 4), y = put(4 + r.int(3), xb, zb, b * 1.35, b, b * 1.2, r.next() * 6, b * 0.25, 0.3, r.next() < 0.25 ? 0.8 : 0.03); solid(xb, zb, b * 0.56, y + b * 0.75); }
      }
    }
    // Distant buttes give scale to the horizon.
    for (let i = 0; i < 70; i++) {
      const z = -300 + i * 96 + r.range(-30, 30), side = i % 2 ? 1 : -1, d = half(z) + r.range(150, 420), x = center(z) + side * d, ht = r.range(38, 105);
      const wd = ht * r.range(0.7, 1.6), y = height(center(z) + side * 250, z);
      e.set(0, r.next() * 6, 0); q.setFromEuler(e); v.set(x, y + ht * 0.42 - 14, z); s.set(wd, ht, wd * r.range(0.7, 1.2));
      out.push({ kind: r.int(4), m: new THREE.Matrix4().compose(v, q, s), cream: r.next() < 0.25 ? 0.6 : 0.03 });
    }
    // Three natural arches over the Narrows. The middle one does not survive the stampede.
    for (const [z, drop] of [[2520, 0], [2830, 1], [3130, 1]] as const) {
      const c = center(z), w = half(z) + 5, rise = 19, base = height(c, z), from = this.boulders.length, n = 22;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * (i / n), x = c + Math.cos(a) * w, y = base + Math.sin(a) ** 0.8 * rise + 1.5, b = lerp(8.5, 4.6, Math.sin(a)) * r.range(0.88, 1.15);
        e.set(r.range(-0.4, 0.4), r.next() * 6, -Math.cos(a) * 0.5); q.setFromEuler(e);
        if (!drop || i < 5 || i > n - 5) { v.set(x, y, z + r.range(-0.6, 0.6)); s.set(b * 1.35, b, b * 1.25); out.push({ kind: 4 + r.int(3), m: new THREE.Matrix4().compose(v, q, s), cream: 0.05 }); } 
        else this.boulders.push({ x, y, z: z + r.range(-0.6, 0.6), r: b * 0.5, vx: 0, vy: 0, vz: 0, q: q.clone(), wx: 0, wy: 0, wz: 0, state: 0, delay: r.range(0, 1.5), hit: 0, kind: i % 3 });
      }
      if (drop) this.arches.push({ z, from, to: this.boulders.length, fallen: false });
    }
    // Loose ledges that come down when the ground shakes.
    for (const z of [2440, 2475, 2610, 2660, 2740, 2905, 2960, 3010, 3070, 3190, 4720, 4810, 4900]) {
      for (let i = 0; i < 2; i++) { const side = i ? 1 : -1, b = r.range(2.2, 4), x = center(z) + side * (half(z) + r.range(4, 7)), y = height(x, z) + r.range(3, 7); this.boulders.push({ x, y, z: z + r.range(-7, 7), r: b * 0.5, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r.next() * 6, r.next() * 6, 0)), wx: 0, wy: 0, wz: 0, state: 0, delay: 0, hit: 0, kind: r.int(3) }); }
    }
    return out;
  }

  release(b: Boulder, push = 4) {
    if (b.state) return;
    b.state = 1;
    const side = Math.sign(center(b.z) - b.x) || 1;
    b.vx = side * push * (0.5 + Math.random()); b.vz = (Math.random() - 0.5) * 4; b.vy = Math.random() * 1.5;
    b.wx = (Math.random() - 0.5) * 4; b.wz = -side * 2.5; b.wy = Math.random() - 0.5;
  }
  private home: { x: number; y: number; z: number; r: number; q: THREE.Quaternion; delay: number }[] = [];
  restore() {
    this.boulders.forEach((b, i) => { const h = this.home[i]; b.x = h.x; b.y = h.y; b.z = h.z; b.r = h.r; b.q.copy(h.q); b.delay = h.delay; b.state = 0; b.hit = 0; b.vx = b.vy = b.vz = 0; });
    for (const a of this.arches) a.fallen = false;
    this.sync();
  }

  update(dt: number, z: number, far: number) {
    for (const s of this.segs) {
      const d = s.z + SEG / 2 - z, on = d > -SEG * 0.5 - 170 && d < far + 160;
      const near = Math.abs(d) < SEG * 1.02;
      s.hi.visible = on && near; s.lo.visible = on && !near;
    }
    let moved = false;
    const dq = new THREE.Quaternion();
    for (const b of this.boulders) {
      if (b.state !== 1) continue;
      moved = true;
      if (b.delay > 0) { b.delay -= dt; continue; }
      b.vy -= 13.5 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const g = height(b.x, b.z) + b.r * 0.72;
      if (b.y < g) {
        const v = -b.vy;
        b.y = g;
        if (v > 3) {
          this.onImpact?.(b, v);
          // blocks burst on the canyon floor: what is left is a slalom, not a wall
          if (!b.hit && v > 7) { b.hit = 1; b.r *= b.r > 2.1 ? 0.48 : 0.7; b.vx = b.vx * 1.5 + (Math.random() - 0.5) * 9; b.vz += (Math.random() - 0.5) * 20; }
          b.vy = v * 0.26;
        } else b.vy = 0;
        const gx = (height(b.x + 1, b.z) - height(b.x - 1, b.z)) / 2, gz = (height(b.x, b.z + 1) - height(b.x, b.z - 1)) / 2;
        b.vx -= gx * 9 * dt; b.vz -= gz * 9 * dt;
        const f = Math.exp(-0.75 * dt); b.vx *= f; b.vz *= f;
        b.wx = b.vz / b.r; b.wz = -b.vx / b.r; b.wy *= f;
        if (Math.hypot(b.vx, b.vz) < 0.35 && v < 1) { b.state = 2; b.vx = b.vz = b.vy = 0; }
      }
      const w = Math.hypot(b.wx, b.wy, b.wz);
      if (w > 0.01) { dq.setFromAxisAngle(new THREE.Vector3(b.wx / w, b.wy / w, b.wz / w), w * dt); b.q.premultiply(dq); }
    }
    if (moved) this.sync();
  }
  private sync() {
    const n = [0, 0, 0], m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3();
    for (const b of this.boulders) { v.set(b.x, b.y, b.z); s.set(b.r * 2.6, b.r * 2, b.r * 2.4); this.dyn[b.kind].setMatrixAt(n[b.kind]++, m.compose(v, b.q, s)); }
    this.dyn.forEach((d, i) => { d.count = n[i]; d.instanceMatrix.needsUpdate = true; });
  }
}
