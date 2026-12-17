// Frontier v17 — Interactive Client-Side Spline Road & Junction Lab
// Mirrors the C++20 `exhibits/bldg_roads.hpp` algorithm in pure TypeScript + Three.js:
//   - Catmull-Rom road splines with automatic curve-curve intersection detection
//   - N-way hub clustering (2, 3, 4, 5, 6+ arms meeting at a single point)
//   - Per-arm curb trimming + quadratic Bezier fillet curb returns
//   - Continuous terrain heightFn(x, z) (flat / ramp / ridge, 0-22% incline grade)
//   - Segmented alternating granite curbstones, tiled sidewalks, gutters, ADA ramps
//   - Parallel & 45-degree angled parking bays (incl. blue accessible stall)
//   - Drain grates, circular manholes, road markings & strictly upright city props
//   - Real 3D multi-layered potholes (random + click-on-road custom placement + wet puddles)
//   - Toggleable spline overlay & sloped-foundation corner buildings
//   - 0 bitmap textures, 100% pure PBR via `MATERIAL_SPECS` (exportable as GLB!)

import * as THREE from 'three';
import { MATERIAL_SPECS, type MaterialKey, type MaterialLibrary } from './materials';
import type { BuildingController, CameraPreset, RoadLabConfig, RoadPotholeLevel } from './types';

interface V2 { x: number; z: number }
interface SPt { p: V2; t: V2; s: number }

const add2 = (a: V2, b: V2): V2 => ({ x: a.x + b.x, z: a.z + b.z });
const sub2 = (a: V2, b: V2): V2 => ({ x: a.x - b.x, z: a.z - b.z });
const mul2 = (a: V2, s: number): V2 => ({ x: a.x * s, z: a.z * s });
const dot2 = (a: V2, b: V2): number => a.x * b.x + a.z * b.z;
const cross2 = (a: V2, b: V2): number => a.x * b.z - a.z * b.x;
const len2 = (a: V2): number => Math.hypot(a.x, a.z);
const norm2 = (a: V2): V2 => { const l = Math.hypot(a.x, a.z); return l > 1e-8 ? { x: a.x / l, z: a.z / l } : { x: 1, z: 0 }; };
const rightP = (t: V2): V2 => ({ x: -t.z, z: t.x });
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const lerp2 = (a: V2, b: V2, u: number): V2 => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function hashU(a: number, b: number, seed: number): number {
  let h = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

class BucketMesh {
  private buckets = new Map<MaterialKey, { pos: number[]; nrm: number[]; idx: number[] }>();
  private getB(mat: MaterialKey) {
    let b = this.buckets.get(mat);
    if (!b) { b = { pos: [], nrm: [], idx: [] }; this.buckets.set(mat, b); }
    return b;
  }
  quad(mat: MaterialKey, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): void {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const bk = this.getB(mat);
    const i0 = bk.pos.length / 3;
    bk.pos.push(...a, ...b, ...c, ...d);
    bk.nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    bk.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  quadUp(mat: MaterialKey, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]): void {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny >= 0) this.quad(mat, a, b, c, d);
    else this.quad(mat, a, d, c, b);
  }
  triUp(mat: MaterialKey, a: [number, number, number], b: [number, number, number], c: [number, number, number]): void {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny >= 0) this.quad(mat, a, b, c, c);
    else this.quad(mat, a, c, b, b);
  }
  box(mat: MaterialKey, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, yaw = 0): void {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const pt = (x: number, y: number, z: number): [number, number, number] => [cx + x * co + z * si, cy + y, cz - x * si + z * co];
    const b0 = pt(-hx, -hy, -hz), b1 = pt(hx, -hy, -hz), b2 = pt(hx, -hy, hz), b3 = pt(-hx, -hy, hz);
    const t0 = pt(-hx, hy, -hz), t1 = pt(hx, hy, -hz), t2 = pt(hx, hy, hz), t3 = pt(-hx, hy, hz);
    this.quad(mat, t0, t3, t2, t1);
    this.quad(mat, b0, b1, b2, b3);
    this.quad(mat, b3, b2, t2, t3);
    this.quad(mat, b1, b0, t0, t1);
    this.quad(mat, b2, b1, t1, t2);
    this.quad(mat, b0, b3, t3, t0);
  }
  prism(mat: MaterialKey, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], yb0: number, yb1: number): void {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const t0 = a, t1 = ny >= 0 ? b : d, t2 = c, t3 = ny >= 0 ? d : b;
    const b0: [number, number, number] = [t0[0], yb0, t0[2]];
    const b1: [number, number, number] = [t1[0], ny >= 0 ? yb0 : yb1, t1[2]];
    const b2: [number, number, number] = [t2[0], yb1, t2[2]];
    const b3: [number, number, number] = [t3[0], ny >= 0 ? yb1 : yb0, t3[2]];
    this.quad(mat, t0, t1, t2, t3);
    this.quad(mat, b0, b1, t1, t0);
    this.quad(mat, b1, b2, t2, t1);
    this.quad(mat, b2, b3, t3, t2);
    this.quad(mat, b3, b0, t0, t3);
  }
  bar(mat: MaterialKey, a: [number, number, number], b: [number, number, number], r: number): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return;
    const fx = dx / l, fy = dy / l, fz = dz / l;
    const upx = Math.abs(fy) > 0.9 ? 1 : 0, upy = Math.abs(fy) > 0.9 ? 0 : 1, upz = 0;
    let rx = upy * fz - upz * fy, ry = upz * fx - upx * fz, rz = upx * fy - upy * fx;
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx = (rx / rl) * r; ry = (ry / rl) * r; rz = (rz / rl) * r;
    const ux = (fy * rz - fz * ry), uy = (fz * rx - fx * rz), uz = (fx * ry - fy * rx);
    const p = (o: [number, number, number], sr: number, su: number): [number, number, number] => [o[0] + rx * sr + ux * su, o[1] + ry * sr + uy * su, o[2] + rz * sr + uz * su];
    this.quad(mat, p(a, -1, 1), p(a, 1, 1), p(b, 1, 1), p(b, -1, 1));
    this.quad(mat, p(a, 1, 1), p(a, 1, -1), p(b, 1, -1), p(b, 1, 1));
    this.quad(mat, p(a, 1, -1), p(a, -1, -1), p(b, -1, -1), p(b, 1, -1));
    this.quad(mat, p(a, -1, -1), p(a, -1, 1), p(b, -1, 1), p(b, -1, -1));
  }
  toGroup(name: string, mats: MaterialLibrary): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    for (const [k, bk] of this.buckets) {
      if (bk.idx.length === 0) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.nrm, 3));
      geo.setIndex(bk.idx);
      const m = new THREE.Mesh(geo, k in MATERIAL_SPECS ? mats.get(k) : mats.get('bldg_concrete_raw'));
      m.name = `${name}_${k}`;
      const noCast = k === 'bldg_road_stripe' || k === 'bldg_road_yellow' || k === 'bldg_parking_blue' || k === 'bldg_puddle_wet' || k.startsWith('bldg_spline_') || k === 'bldg_tactile_yellow';
      m.castShadow = !noCast;
      m.receiveShadow = !k.startsWith('bldg_spline_');
      if (k === 'bldg_asphalt' || k === 'bldg_asphalt_patch') m.userData.isRoadSurface = true;
      g.add(m);
    }
    return g;
  }
}

function makeHeightFn(cfg: RoadLabConfig, halfE: number): (x: number, z: number) => number {
  const g = clamp(cfg.inclineGrade, 0, 22) / 100;
  if (cfg.hillShape === 'flat' || g < 0.002) return () => 0;
  if (cfg.hillShape === 'ramp') {
    return (x, z) => {
      const u = clamp((-z + halfE * 0.72) / (halfE * 1.44), 0, 1.25);
      const rise = u * u * (3 - 2 * Math.min(1, u)) * (halfE * 1.35 * g) + Math.max(0, u - 1) * halfE * 0.35 * g;
      return rise + Math.sin(x * 0.1) * 0.32 * g * 6;
    };
  }
  return (x, z) => {
    const diag = Math.max(0, (-0.68 * z - 0.52 * x + halfE * 0.7) * g * 0.92);
    const crest = (halfE * 0.42 * g) * Math.exp(-((x + 10) ** 2 + (z + 10) ** 2) / 340);
    return diag + crest;
  };
}

function sampleCR(ctrl: V2[], step: number): SPt[] {
  const raw: V2[] = [];
  for (let i = 0; i + 1 < ctrl.length; i++) {
    const p0 = i === 0 ? sub2(mul2(ctrl[0], 2), ctrl[1]) : ctrl[i - 1];
    const p1 = ctrl[i], p2 = ctrl[i + 1];
    const p3 = i + 2 >= ctrl.length ? sub2(mul2(ctrl[ctrl.length - 1], 2), ctrl[ctrl.length - 2]) : ctrl[i + 2];
    const segs = Math.max(2, Math.ceil((len2(sub2(p2, p1)) * 1.15) / step));
    for (let k = 0; k < segs; k++) {
      const u = k / segs, u2 = u * u, u3 = u2 * u;
      raw.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
        z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3),
      });
    }
  }
  raw.push(ctrl[ctrl.length - 1]);
  const out: SPt[] = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) acc += len2(sub2(raw[i], raw[i - 1]));
    out.push({ p: raw[i], t: norm2(sub2(raw[Math.min(raw.length - 1, i + 1)], raw[Math.max(0, i - 1)])), s: acc });
  }
  return out;
}

function evalS(pts: SPt[], s: number): SPt {
  if (s <= pts[0].s) return pts[0];
  const last = pts[pts.length - 1];
  if (s >= last.s) return last;
  let lo = 0, hi = pts.length - 1;
  while (lo + 1 < hi) { const m = (lo + hi) >> 1; if (pts[m].s <= s) lo = m; else hi = m; }
  const u = (s - pts[lo].s) / Math.max(1e-8, pts[hi].s - pts[lo].s);
  return { p: lerp2(pts[lo].p, pts[hi].p, u), t: norm2(sub2(pts[hi].p, pts[lo].p)), s };
}

function addPothole(bm: BucketMesh, cx: number, cz: number, rx: number, rz: number, yaw: number, wet: boolean, hfn: (x: number, z: number) => number, seed: number) {
  const N = 9, co = Math.cos(yaw), si = Math.sin(yaw);
  const w = (lx: number, lz: number, dy: number): [number, number, number] => {
    const wx = cx + lx * co - lz * si, wz = cz + lx * si + lz * co;
    return [wx, hfn(wx, wz) + dy, wz];
  };
  const wob = Array.from({ length: N }, (_, i) => 0.72 + (hashU(i, 19, seed) % 100) * 0.0046);
  const cG = w(0, 0, 0.022), cW = w(0, 0, 0.032);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const a0 = (Math.PI * 2 * i) / N, a1 = (Math.PI * 2 * j) / N;
    const r0 = wob[i], r1 = wob[j];
    const h0 = w(Math.cos(a0) * rx * r0 * 1.38, Math.sin(a0) * rz * r0 * 1.38, 0.022);
    const h1 = w(Math.cos(a1) * rx * r1 * 1.38, Math.sin(a1) * rz * r1 * 1.38, 0.022);
    const e0 = w(Math.cos(a0) * rx * r0, Math.sin(a0) * rz * r0, 0.052);
    const e1 = w(Math.cos(a1) * rx * r1, Math.sin(a1) * rz * r1, 0.052);
    const t0 = w(Math.cos(a0) * rx * r0 * 0.76, Math.sin(a0) * rz * r0 * 0.76, 0.020);
    const t1 = w(Math.cos(a1) * rx * r1 * 0.76, Math.sin(a1) * rz * r1 * 0.76, 0.020);
    bm.quadUp('bldg_asphalt_patch', h0, h1, e1, e0);
    bm.quadUp('bldg_concrete_charred', e0, e1, t1, t0);
    bm.triUp('bldg_gravel_sub', t0, t1, cG);
    if (wet) {
      bm.triUp('bldg_puddle_wet', w(Math.cos(a0) * rx * r0 * 0.72, Math.sin(a0) * rz * r0 * 0.72, 0.034), w(Math.cos(a1) * rx * r1 * 0.72, Math.sin(a1) * rz * r1 * 0.72, 0.034), cW);
    }
  }
  for (let k = 0; k < 4; k++) {
    const ang = (hashU(k, 7, seed) % 360) * Math.PI / 180;
    const p = w(Math.cos(ang) * rx * 0.65, Math.sin(ang) * rz * 0.65, 0.042);
    bm.box('bldg_gravel_sub', p[0], p[1], p[2], 0.09, 0.05, 0.08, ang);
  }
}

export function buildLiveRoadLab(
  cfg: RoadLabConfig,
  mats: MaterialLibrary
): { group: THREE.Group; controller: BuildingController; cameras: CameraPreset[]; plinthRadius: number; junctionCount: number; maxDegree: number } {
  const halfE = 28;
  const hfn = makeHeightFn(cfg, halfE);
  const bm = new BucketMesh();
  const potBm = new BucketMesh();
  const vizBm = new BucketMesh();

  const ang = clamp(cfg.crossingAngleDeg, 25, 90) * Math.PI / 180;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  interface SplineDef { ctrl: V2[]; hw: number; sw: number; dy: boolean; park: 'none' | 'parallel' | 'angled' }
  const splines: SplineDef[] = [];
  const pMain = cfg.parking === 'none' ? 'none' : cfg.parking === 'angled' ? 'angled' : 'parallel';
  const pCross = cfg.parking === 'both' ? 'angled' : cfg.parking === 'angled' ? 'angled' : 'none';

  if (cfg.preset === 'junction_hub') {
    splines.push(
      { ctrl: [{ x: -27.5, z: 3.6 }, { x: -12, z: 1.5 }, { x: 0, z: 0 }, { x: 12, z: -1.5 }, { x: 27.5, z: -3.6 }], hw: 3.0, sw: 2.2, dy: true, park: pMain },
      { ctrl: [{ x: -ca * 27.5, z: -sa * 27.5 }, { x: -ca * 12, z: -sa * 12 }, { x: 0, z: 0 }, { x: ca * 12, z: sa * 12 }, { x: ca * 27.5, z: sa * 27.5 }], hw: 2.75, sw: 2.0, dy: true, park: pCross },
      { ctrl: [{ x: 0, z: 0 }, { x: 12, z: -9 }, { x: 26, z: -20 }], hw: 2.4, sw: 1.8, dy: false, park: 'none' },
      { ctrl: [{ x: -25, z: 24 }, { x: -18, z: 12 }, { x: -13, z: 1.6 }], hw: 2.25, sw: 1.75, dy: false, park: 'none' },
    );
  } else if (cfg.preset === 'hillside') {
    splines.push(
      { ctrl: [{ x: 22, z: 26.5 }, { x: 10, z: 12 }, { x: 0, z: 0 }, { x: -10, z: -12 }, { x: -23, z: -26.5 }], hw: 2.9, sw: 2.1, dy: true, park: pMain },
      { ctrl: [{ x: -26.5, z: 13 }, { x: -12, z: 6 }, { x: 0, z: 0 }, { x: 12, z: -6 }, { x: 26.5, z: -13 }], hw: 2.6, sw: 1.95, dy: false, park: pCross },
      { ctrl: [{ x: -10, z: -12 }, { x: -2, z: -20 }, { x: 8, z: -26.5 }], hw: 2.35, sw: 1.8, dy: false, park: 'none' },
    );
  } else if (cfg.preset === 'starburst_6') {
    const a1 = ang, a2 = Math.min(Math.PI - 0.38, ang * 2);
    splines.push(
      { ctrl: [{ x: -27.5, z: 0 }, { x: 0, z: 0 }, { x: 27.5, z: 0 }], hw: 2.55, sw: 1.85, dy: true, park: pMain },
      { ctrl: [{ x: -Math.cos(a1) * 27, z: -Math.sin(a1) * 27 }, { x: 0, z: 0 }, { x: Math.cos(a1) * 27, z: Math.sin(a1) * 27 }], hw: 2.35, sw: 1.75, dy: false, park: 'none' },
      { ctrl: [{ x: -Math.cos(a2) * 27, z: -Math.sin(a2) * 27 }, { x: 0, z: 0 }, { x: Math.cos(a2) * 27, z: Math.sin(a2) * 27 }], hw: 2.35, sw: 1.75, dy: false, park: 'none' },
    );
  } else {
    // Crisscross angled test at user-selected crossingAngleDeg
    splines.push(
      { ctrl: [{ x: -27.5, z: -2 }, { x: -8, z: -2 }, { x: 12, z: -2 }, { x: 27.5, z: -2 }], hw: 2.5, sw: 1.8, dy: true, park: pMain },
      { ctrl: [{ x: -8 - ca * 26, z: -2 - sa * 26 }, { x: -8, z: -2 }, { x: -8 + ca * 26, z: -2 + sa * 26 }], hw: 2.3, sw: 1.7, dy: false, park: 'none' },
      { ctrl: [{ x: -8 + ca * 24, z: -2 - sa * 24 }, { x: -8, z: -2 }, { x: -8 - ca * 24, z: -2 + sa * 24 }], hw: 2.3, sw: 1.7, dy: false, park: 'none' },
      { ctrl: [{ x: 12 - ca * 22, z: -2 - sa * 22 }, { x: 12, z: -2 }, { x: 12 + ca * 22, z: -2 + sa * 22 }], hw: 2.25, sw: 1.65, dy: false, park: pCross },
    );
  }

  // 1. Terrain mesh + vertical cutaway skirt
  const G = 26, cell = (2 * halfE) / G;
  let minY = 1e9;
  for (let ix = 0; ix <= G; ix++) for (let iz = 0; iz <= G; iz++) minY = Math.min(minY, hfn(-halfE + ix * cell, -halfE + iz * cell));
  const botY = minY - 2.4;
  for (let ix = 0; ix < G; ix++) {
    for (let iz = 0; iz < G; iz++) {
      const x0 = -halfE + ix * cell, x1 = x0 + cell, z0 = -halfE + iz * cell, z1 = z0 + cell;
      const y00 = hfn(x0, z0) - 0.14, y10 = hfn(x1, z0) - 0.14, y11 = hfn(x1, z1) - 0.14, y01 = hfn(x0, z1) - 0.14;
      const avg = (y00 + y10 + y11 + y01) * 0.25;
      const sl = (Math.abs(y10 - y00) + Math.abs(y01 - y00)) / cell;
      const tm: MaterialKey = sl > 0.28 || avg > 5.4 ? 'bldg_terrain_rock' : avg > 0.2 ? 'bldg_terrain_grass' : 'bldg_paver_border';
      bm.quadUp(tm, [x0, y01, z1], [x1, y11, z1], [x1, y10, z0], [x0, y00, z0]);
    }
  }
  const skirt = (a: V2, b: V2) => {
    for (let i = 0; i < G; i++) {
      const p0 = lerp2(a, b, i / G), p1 = lerp2(a, b, (i + 1) / G);
      bm.quad('bldg_granite_plinth', [p0.x, botY, p0.z], [p1.x, botY, p1.z], [p1.x, hfn(p1.x, p1.z) - 0.14, p1.z], [p0.x, hfn(p0.x, p0.z) - 0.14, p0.z]);
    }
  };
  skirt({ x: -halfE, z: halfE }, { x: halfE, z: halfE });
  skirt({ x: halfE, z: halfE }, { x: halfE, z: -halfE });
  skirt({ x: halfE, z: -halfE }, { x: -halfE, z: -halfE });
  skirt({ x: -halfE, z: -halfE }, { x: -halfE, z: halfE });

  // 2. Sample splines, intersect & cluster hubs
  const curves = splines.map((sp) => sampleCR(sp.ctrl, 1.35));
  const splits = curves.map((c) => [0, c[c.length - 1].s]);
  const rawNodes: V2[] = [];
  for (let i = 0; i < curves.length; i++) {
    rawNodes.push(curves[i][0].p, curves[i][curves[i].length - 1].p);
    for (let j = i + 1; j < curves.length; j++) {
      for (let a = 0; a + 1 < curves[i].length; a++) {
        const a0 = curves[i][a].p, a1 = curves[i][a + 1].p, r = sub2(a1, a0);
        for (let b = 0; b + 1 < curves[j].length; b++) {
          const b0 = curves[j][b].p, b1 = curves[j][b + 1].p, s = sub2(b1, b0);
          const den = cross2(r, s);
          if (Math.abs(den) < 1e-7) continue;
          const qp = sub2(b0, a0), tA = cross2(qp, s) / den, tB = cross2(qp, r) / den;
          if (tA >= -1e-4 && tA <= 1.0001 && tB >= -1e-4 && tB <= 1.0001) {
            splits[i].push(lerp(curves[i][a].s, curves[i][a + 1].s, clamp(tA, 0, 1)));
            splits[j].push(lerp(curves[j][b].s, curves[j][b + 1].s, clamp(tB, 0, 1)));
            rawNodes.push(add2(a0, mul2(r, clamp(tA, 0, 1))));
          }
        }
      }
    }
  }
  const clusterR = 2.6;
  for (let i = 0; i < curves.length; i++) {
    for (const ep of [curves[i][0].p, curves[i][curves[i].length - 1].p]) {
      for (let j = 0; j < curves.length; j++) {
        if (i === j) continue;
        let bd = clusterR * clusterR, bs = -1;
        for (let b = 0; b + 1 < curves[j].length; b++) {
          const a0 = curves[j][b].p, ab = sub2(curves[j][b + 1].p, a0);
          const u = clamp(dot2(sub2(ep, a0), ab) / Math.max(1e-8, dot2(ab, ab)), 0, 1);
          const d = dot2(sub2(ep, add2(a0, mul2(ab, u))), sub2(ep, add2(a0, mul2(ab, u))));
          if (d < bd) { bd = d; bs = lerp(curves[j][b].s, curves[j][b + 1].s, u); }
        }
        if (bs >= 0) splits[j].push(bs);
      }
    }
  }
  const hubs: Array<{ pos: V2; cnt: number; maxR: number; arms: Array<{ si: number; atStart: boolean; ang: number; out: V2; hw: number; sw: number; trim: number; cC: V2; cL: V2; cR: V2 }> }> = [];
  for (const p of rawNodes) {
    let fi = -1, bd = clusterR;
    for (let h = 0; h < hubs.length; h++) { const d = len2(sub2(hubs[h].pos, p)); if (d < bd) { bd = d; fi = h; } }
    if (fi < 0) hubs.push({ pos: { ...p }, cnt: 1, maxR: 0, arms: [] });
    else { hubs[fi].pos = mul2(add2(mul2(hubs[fi].pos, hubs[fi].cnt), p), 1 / (hubs[fi].cnt + 1)); hubs[fi].cnt++; }
  }
  const findHub = (p: V2) => {
    let fi = -1, bd = clusterR * 1.45;
    for (let h = 0; h < hubs.length; h++) { const d = len2(sub2(hubs[h].pos, p)); if (d < bd) { bd = d; fi = h; } }
    return fi;
  };
  const segs: Array<{ sp: number; hw: number; sw: number; s0: number; s1: number; h0: number; h1: number; t0: number; t1: number; pts: SPt[] }> = [];
  for (let i = 0; i < curves.length; i++) {
    const sp = splits[i].slice().sort((a, b) => a - b);
    const uniq: number[] = [];
    for (const s of sp) if (uniq.length === 0 || s - uniq[uniq.length - 1] > 0.8) uniq.push(s);
    for (let k = 0; k + 1 < uniq.length; k++) {
      const s0 = uniq[k], s1 = uniq[k + 1];
      if (s1 - s0 < 1.2) continue;
      const h0 = findHub(evalS(curves[i], s0).p), h1 = findHub(evalS(curves[i], s1).p);
      if (h0 >= 0 && h0 === h1) continue;
      const n = Math.max(2, Math.ceil((s1 - s0) / 1.35));
      const pts = Array.from({ length: n + 1 }, (_, q) => evalS(curves[i], lerp(s0, s1, q / n)));
      segs.push({ sp: i, hw: splines[i].hw, sw: splines[i].sw, s0, s1, h0, h1, t0: 0, t1: 0, pts });
    }
  }
  for (let si = 0; si < segs.length; si++) {
    const sg = segs[si];
    if (sg.h0 >= 0) { const d = norm2(sub2(sg.pts[Math.min(2, sg.pts.length - 1)].p, hubs[sg.h0].pos)); hubs[sg.h0].arms.push({ si, atStart: true, ang: Math.atan2(d.z, d.x), out: d, hw: sg.hw, sw: sg.sw, trim: 0, cC: d, cL: d, cR: d }); }
    if (sg.h1 >= 0) { const d = norm2(sub2(sg.pts[Math.max(0, sg.pts.length - 3)].p, hubs[sg.h1].pos)); hubs[sg.h1].arms.push({ si, atStart: false, ang: Math.atan2(d.z, d.x), out: d, hw: sg.hw, sw: sg.sw, trim: 0, cC: d, cL: d, cR: d }); }
  }
  let junctionCount = 0, maxDegree = 0;
  for (const hub of hubs) {
    hub.arms.sort((a, b) => a.ang - b.ang);
    const m = hub.arms.length;
    if (m < 2) continue;
    junctionCount++;
    maxDegree = Math.max(maxDegree, m);
    for (let k = 0; k < m; k++) {
      const a = hub.arms[k], b = hub.arms[(k + 1) % m];
      let dA = b.ang - a.ang; if (dA <= 0) dA += Math.PI * 2;
      const st = Math.sin(dA);
      let nA = a.hw + 1.5, nB = b.hw + 1.5;
      if (st > 0.2 && dA < Math.PI - 0.12) {
        nA = Math.max(nA, (a.hw * Math.cos(dA) + b.hw) / st + 1.0);
        nB = Math.max(nB, (b.hw * Math.cos(dA) + a.hw) / st + 1.0);
      } else if (st <= 0.2) { nA = nB = (a.hw + b.hw) * 2.1; }
      const maxT = Math.max(a.hw, b.hw) * 3.1 + 1.6;
      a.trim = Math.max(a.trim, clamp(nA, a.hw * 0.9, maxT));
      b.trim = Math.max(b.trim, clamp(nB, b.hw * 0.9, maxT));
    }
    for (const arm of hub.arms) {
      const sg = segs[arm.si];
      arm.trim = Math.min(arm.trim, Math.max(1.0, (sg.s1 - sg.s0) * 0.44));
      if (arm.atStart) sg.t0 = Math.max(sg.t0, arm.trim);
      else sg.t1 = Math.max(sg.t1, arm.trim);
      const sp = evalS(curves[sg.sp], arm.atStart ? sg.s0 + sg.t0 : sg.s1 - sg.t1);
      arm.cC = sp.p;
      arm.out = arm.atStart ? sp.t : mul2(sp.t, -1);
      const rp = rightP(arm.out);
      arm.cL = sub2(sp.p, mul2(rp, arm.hw));
      arm.cR = add2(sp.p, mul2(rp, arm.hw));
      hub.maxR = Math.max(hub.maxR, arm.trim + arm.hw * 0.4);
    }
  }

  const insideRoad = (p: V2, skip: number, margin = 0.08): boolean => {
    for (const hub of hubs) {
      if (hub.arms.length < 2) continue;
      if (len2(sub2(p, hub.pos)) < hub.maxR * 0.66 + margin) return true;
    }
    for (let si = 0; si < segs.length; si++) {
      if (si === skip) continue;
      const sg = segs[si], rw2 = (sg.hw + margin) ** 2;
      for (let k = 0; k + 1 < sg.pts.length; k++) {
        const a = sg.pts[k].p, ab = sub2(sg.pts[k + 1].p, a);
        const u = clamp(dot2(sub2(p, a), ab) / Math.max(1e-8, dot2(ab, ab)), 0, 1);
        const dx = p.x - (a.x + ab.x * u), dz = p.z - (a.z + ab.z * u);
        if (dx * dx + dz * dz < rw2) return true;
      }
    }
    return false;
  };

  // 3. Unified N-way junction polygons + fillets + crosswalks + ADA ramps + manholes + signals
  for (const hub of hubs) {
    const m = hub.arms.length;
    if (m < 2) continue;
    const ring: V2[] = [];
    for (let k = 0; k < m; k++) {
      const a = hub.arms[k], b = hub.arms[(k + 1) % m];
      ring.push(a.cL, a.cR);
      const p0 = a.cR, p2 = b.cL;
      const mid = mul2(add2(p0, p2), 0.5);
      const ctrl = lerp2(mid, hub.pos, 0.25);
      let prev = p0;
      for (let f = 1; f <= 5; f++) {
        const u = f / 5;
        const q: V2 = {
          x: p0.x * (1 - u) ** 2 + ctrl.x * 2 * (1 - u) * u + p2.x * u * u,
          z: p0.z * (1 - u) ** 2 + ctrl.z * 2 * (1 - u) * u + p2.z * u * u,
        };
        if (f < 5) ring.push(q);
        const out = norm2(sub2(mul2(add2(prev, q), 0.5), hub.pos));
        bm.prism(f % 2 === 0 ? 'bldg_curb_light' : 'bldg_curb_dark',
          [prev.x, hfn(prev.x, prev.z) + 0.14, prev.z], [prev.x + out.x * 0.2, hfn(prev.x, prev.z) + 0.15, prev.z + out.z * 0.2],
          [q.x + out.x * 0.2, hfn(q.x, q.z) + 0.15, q.z + out.z * 0.2], [q.x, hfn(q.x, q.z) + 0.14, q.z], hfn(prev.x, prev.z) - 0.12, hfn(q.x, q.z) - 0.12);
        prev = q;
      }
      if (cfg.showProps && m >= 3 && k % 2 === 0) {
        const out = norm2(sub2(mid, hub.pos));
        const cp = add2(mid, mul2(out, 0.9));
        if (!insideRoad(cp, -1, 0.2) && Math.abs(cp.x) < halfE - 2 && Math.abs(cp.z) < halfE - 2) {
          const cy = hfn(cp.x, cp.z) + 0.14, yaw = Math.atan2(-out.x, -out.z);
          bm.box('bldg_frame_dark', cp.x, cy + 2.6, cp.z, 0.18, 5.2, 0.18, yaw);
          bm.box('bldg_frame_dark', cp.x - out.x * 1.4, cy + 5.1, cp.z - out.z * 1.4, 0.12, 0.12, 3.0, yaw);
          bm.box(k === 0 ? 'bldg_signal_green' : 'bldg_signal_red', cp.x - out.x * 2.1, cy + 4.65, cp.z - out.z * 2.1, 0.22, 0.22, 0.24, yaw);
        }
      }
    }
    const hc: [number, number, number] = [hub.pos.x, hfn(hub.pos.x, hub.pos.z) + 0.022, hub.pos.z];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      bm.triUp('bldg_asphalt', hc, [a.x, hfn(a.x, a.z) + 0.016, a.z], [b.x, hfn(b.x, b.z) + 0.016, b.z]);
    }
    bm.box('bldg_cast_iron', hub.pos.x, hfn(hub.pos.x, hub.pos.z) + 0.03, hub.pos.z, 0.86, 0.03, 0.86, 0);
    if (m >= 5) {
      for (let k = 0; k < 12; k++) {
        const a0 = (Math.PI * 2 * k) / 12, a1 = (Math.PI * 2 * (k + 1)) / 12;
        const i0 = add2(hub.pos, { x: Math.cos(a0) * 1.25, z: Math.sin(a0) * 1.25 });
        const o0 = add2(hub.pos, { x: Math.cos(a0) * 1.58, z: Math.sin(a0) * 1.58 });
        const o1 = add2(hub.pos, { x: Math.cos(a1) * 1.58, z: Math.sin(a1) * 1.58 });
        const i1 = add2(hub.pos, { x: Math.cos(a1) * 1.25, z: Math.sin(a1) * 1.25 });
        bm.quadUp(k % 2 === 0 ? 'bldg_road_stripe' : 'bldg_road_yellow', [i0.x, hfn(i0.x, i0.z) + 0.036, i0.z], [o0.x, hfn(o0.x, o0.z) + 0.036, o0.z], [o1.x, hfn(o1.x, o1.z) + 0.036, o1.z], [i1.x, hfn(i1.x, i1.z) + 0.036, i1.z]);
      }
    }
    if (m >= 3) {
      for (const arm of hub.arms) {
        const rp = rightP(arm.out), xc = add2(arm.cC, mul2(arm.out, 1.1));
        for (let s = -2; s <= 2; s++) {
          const sc = add2(xc, mul2(rp, s * (arm.hw * 0.34)));
          const yaw = Math.atan2(arm.out.x, arm.out.z);
          bm.box('bldg_road_stripe', sc.x, hfn(sc.x, sc.z) + 0.035, sc.z, 0.38, 0.02, 1.75, yaw);
        }
        // Tactile yellow ADA curb ramps on both sides
        for (const sgn of [-1, 1]) {
          const rc = add2(xc, mul2(rp, sgn * (arm.hw + 0.28)));
          bm.box('bldg_tactile_yellow', rc.x, hfn(rc.x, rc.z) + 0.09, rc.z, 0.42, 0.06, 1.35, Math.atan2(arm.out.x, arm.out.z));
        }
      }
    }
  }

  // 4. Trimmed road segments, curbs, tiled sidewalks, parking, drains & props
  const potCands: Array<{ p: V2; yaw: number }> = [];
  const pavers: MaterialKey[] = ['bldg_paver_a', 'bldg_paver_b', 'bldg_paver_c'];
  for (let si = 0; si < segs.length; si++) {
    const sg = segs[si], sp = splines[sg.sp];
    const s0 = sg.s0 + sg.t0, s1 = sg.s1 - sg.t1;
    if (s1 <= s0 + 0.5) continue;
    const n = Math.max(2, Math.ceil((s1 - s0) / 1.25));
    const pts = Array.from({ length: n + 1 }, (_, q) => evalS(curves[sg.sp], lerp(s0, s1, q / n)));
    const len = s1 - s0, hw = sg.hw, sw = sg.sw;
    const hasPark = sp.park !== 'none' && len >= 12.5;
    const parkD = hasPark ? (sp.park === 'angled' ? 3.1 : 2.2) : 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], ra = rightP(a.t), rb = rightP(b.t);
      const l0 = sub2(a.p, mul2(ra, hw)), l1 = sub2(b.p, mul2(rb, hw));
      const r0 = add2(a.p, mul2(ra, hw)), r1 = add2(b.p, mul2(rb, hw));
      bm.quadUp('bldg_asphalt', [l0.x, hfn(l0.x, l0.z), l0.z], [a.p.x, hfn(a.p.x, a.p.z) + 0.028, a.p.z], [b.p.x, hfn(b.p.x, b.p.z) + 0.028, b.p.z], [l1.x, hfn(l1.x, l1.z), l1.z]);
      bm.quadUp('bldg_asphalt', [a.p.x, hfn(a.p.x, a.p.z) + 0.028, a.p.z], [r0.x, hfn(r0.x, r0.z), r0.z], [r1.x, hfn(r1.x, r1.z), r1.z], [b.p.x, hfn(b.p.x, b.p.z) + 0.028, b.p.z]);
      for (const side of [-1, 1]) {
        const ds = a.s - s0;
        const pOff = (side === 1 && hasPark && ds > 3.2 && ds < len - 3.2) ? parkD : 0;
        const pOffN = (side === 1 && hasPark && (b.s - s0) > 3.2 && (b.s - s0) < len - 3.2) ? parkD : 0;
        const oa = mul2(ra, side), ob = mul2(rb, side);
        const e0 = add2(a.p, mul2(oa, hw + pOff)), e1 = add2(b.p, mul2(ob, hw + pOffN));
        if (pOff > 0 || pOffN > 0) {
          const k0 = add2(a.p, mul2(oa, hw)), k1 = add2(b.p, mul2(ob, hw));
          bm.quadUp('bldg_asphalt_patch', [k0.x, hfn(k0.x, k0.z), k0.z], [e0.x, hfn(e0.x, e0.z) - 0.005, e0.z], [e1.x, hfn(e1.x, e1.z) - 0.005, e1.z], [k1.x, hfn(k1.x, k1.z), k1.z]);
        }
        const mid = mul2(add2(e0, e1), 0.5);
        if (insideRoad(add2(mid, mul2(oa, 0.35)), si, 0.06)) continue;
        const c0 = add2(e0, mul2(oa, 0.19)), c1 = add2(e1, mul2(ob, 0.19));
        const w0 = add2(e0, mul2(oa, 0.19 + sw)), w1 = add2(e1, mul2(ob, 0.19 + sw));
        bm.prism(i % 2 === 0 ? 'bldg_curb_light' : 'bldg_curb_dark', [e0.x, hfn(e0.x, e0.z) + 0.145, e0.z], [c0.x, hfn(c0.x, c0.z) + 0.155, c0.z], [c1.x, hfn(c1.x, c1.z) + 0.155, c1.z], [e1.x, hfn(e1.x, e1.z) + 0.145, e1.z], hfn(e0.x, e0.z) - 0.12, hfn(e1.x, e1.z) - 0.12);
        const pm = pavers[hashU(i, si * 5 + side, cfg.seed) % 3];
        bm.quadUp(pm, [c0.x, hfn(c0.x, c0.z) + 0.14, c0.z], [w0.x, hfn(w0.x, w0.z) + 0.14, w0.z], [w1.x, hfn(w1.x, w1.z) + 0.14, w1.z], [c1.x, hfn(c1.x, c1.z) + 0.14, c1.z]);
      }
    }
    // Road markings (double yellow / dashed white) + parking stripes + drains + props + pothole spots
    for (let ds = 2.6; ds < len - 2.6; ds += sp.dy ? 1.8 : 3.4) {
      const a = evalS(curves[sg.sp], s0 + ds), yaw = Math.atan2(a.t.x, a.t.z);
      if (sp.dy) {
        const rp = rightP(a.t);
        for (const o of [-0.1, 0.1]) {
          const p = add2(a.p, mul2(rp, o));
          bm.box('bldg_road_yellow', p.x, hfn(p.x, p.z) + 0.044, p.z, 0.09, 0.015, 1.82, yaw);
        }
      } else {
        bm.box('bldg_road_stripe', a.p.x, hfn(a.p.x, a.p.z) + 0.044, a.p.z, 0.12, 0.015, 1.75, yaw);
      }
    }
    if (hasPark) {
      const pitch = sp.park === 'angled' ? 3.2 : 5.0;
      const nS = Math.max(1, Math.floor((len - 7.8) / pitch));
      for (let k = 0; k <= nS; k++) {
        const a = evalS(curves[sg.sp], s0 + 4.0 + k * pitch), out = rightP(a.t);
        const dir = sp.park === 'angled' ? norm2(add2(mul2(out, 0.78), mul2(a.t, 0.62))) : out;
        const c = add2(add2(a.p, mul2(out, hw)), mul2(dir, parkD * 0.55));
        bm.box('bldg_road_stripe', c.x, hfn(c.x, c.z) + 0.025, c.z, 0.11, 0.015, parkD * 1.05, Math.atan2(dir.x, dir.z));
        if (k === 0 && sp.park === 'parallel') {
          const mA = evalS(curves[sg.sp], s0 + 4.0 + pitch * 0.5);
          const bc = add2(mA.p, mul2(rightP(mA.t), hw + parkD * 0.5));
          bm.box('bldg_parking_blue', bc.x, hfn(bc.x, bc.z) + 0.022, bc.z, parkD * 0.65, 0.015, pitch * 0.62, Math.atan2(mA.t.x, mA.t.z));
        }
      }
    }
    for (let ds = 4.2; ds < len - 3.6; ds += 4.2) {
      const a = evalS(curves[sg.sp], s0 + ds), rp = rightP(a.t);
      potCands.push({ p: add2(a.p, mul2(rp, ((Math.floor(ds) + si) % 2 === 0 ? 1 : -1) * hw * 0.45)), yaw: Math.atan2(a.t.x, a.t.z) });
    }
    if (cfg.showProps && len >= 7.5) {
      for (const side of [-1, 1]) {
        let pi = 0;
        for (let ds = 5.0; ds < len - 4.0; ds += 7.2, pi++) {
          const a = evalS(curves[sg.sp], s0 + ds), out = mul2(rightP(a.t), side);
          const pOff = (side === 1 && hasPark && ds > 3.0 && ds < len - 3.0) ? parkD : 0;
          const pp = add2(a.p, mul2(out, hw + pOff + 0.65));
          if (insideRoad(pp, si, 0.25) || Math.abs(pp.x) > halfE - 2 || Math.abs(pp.z) > halfE - 2) continue;
          const py = hfn(pp.x, pp.z) + 0.14, yaw = Math.atan2(-out.x, -out.z);
          if ((pi + si) % 3 === 0) {
            // Curved LED streetlamp
            bm.box('bldg_frame_dark', pp.x, py + 2.9, pp.z, 0.15, 5.9, 0.15, yaw);
            bm.box('bldg_frame_dark', pp.x - out.x * 0.85, py + 5.85, pp.z - out.z * 0.85, 0.26, 0.12, 1.8, yaw);
            bm.box('bldg_light_warm', pp.x - out.x * 1.45, py + 5.76, pp.z - out.z * 1.45, 0.22, 0.05, 0.42, yaw);
          } else if ((pi + si) % 3 === 1) {
            // Red fire hydrant + drain grate in gutter
            bm.box('bldg_hydrant_red', pp.x, py + 0.34, pp.z, 0.26, 0.68, 0.26, yaw);
            bm.box('bldg_brass_warm', pp.x, py + 0.72, pp.z, 0.12, 0.08, 0.12, yaw);
            const gp = add2(a.p, mul2(out, hw - 0.24));
            bm.box('bldg_cast_iron', gp.x, hfn(gp.x, gp.z) + 0.015, gp.z, 0.42, 0.03, 0.72, yaw);
          } else {
            // Timber park bench
            bm.box('bldg_timber_warm', pp.x + out.x * 0.42, py + 0.42, pp.z + out.z * 0.42, 1.45, 0.08, 0.42, yaw);
            bm.box('bldg_timber_warm', pp.x + out.x * 0.60, py + 0.72, pp.z + out.z * 0.60, 1.45, 0.34, 0.07, yaw);
            bm.box('bldg_cast_iron', pp.x + out.x * 0.42, py + 0.16, pp.z + out.z * 0.42, 1.25, 0.38, 0.36, yaw);
          }
        }
      }
    }
  }

  // 5. Optional compact corner reference buildings seated cleanly on sloped retaining skirts!
  if (cfg.showBuildings && (cfg.preset === 'junction_hub' || cfg.preset === 'hillside')) {
    const lots: Array<[number, number, number, MaterialKey, MaterialKey]> = cfg.preset === 'junction_hub'
      ? [[-16.5, -16.5, 0.1, 'bldg_terra_salmon', 'bldg_awning_burgundy'], [18.5, 14.5, -Math.PI * 0.75, 'bldg_limestone_cream', 'bldg_awning_forest'], [-10, 19, Math.PI, 'bldg_timber_warm', 'bldg_wall_charcoal']]
      : [[0, 19, Math.PI, 'bldg_terra_salmon', 'bldg_awning_forest'], [19.5, 4, -Math.PI * 0.55, 'bldg_blue_cobalt', 'bldg_awning_burgundy'], [-19.5, -4, Math.PI * 0.45, 'bldg_emerald_deep', 'bldg_wall_charcoal']];
    for (const [bx, bz, byaw, wallMat, awnMat] of lots) {
      if (insideRoad({ x: bx, z: bz }, -1, 4.8)) continue;
      let maxH = -1e9, minH = 1e9;
      for (const ox of [-4.2, 4.2]) for (const oz of [-3.4, 3.4]) { const y = hfn(bx + ox, bz + oz); maxH = Math.max(maxH, y); minH = Math.min(minH, y); }
      const baseY = maxH + 0.14, fd = Math.max(0.2, maxH - minH + 2.0);
      bm.box('bldg_granite_plinth', bx, baseY - fd * 0.5, bz, 8.8, fd, 7.2, byaw);
      bm.box('bldg_granite_plinth', bx, baseY + 1.8, bz, 8.4, 3.6, 6.8, byaw);
      bm.box('bldg_glass_lobby', bx, baseY + 1.9, bz, 8.5, 2.2, 5.2, byaw);
      bm.box(awnMat, bx + Math.sin(byaw) * 4.0, baseY + 3.05, bz + Math.cos(byaw) * 4.0, 7.2, 0.28, 1.35, byaw);
      bm.box(wallMat, bx, baseY + 7.2, bz, 8.4, 7.2, 6.8, byaw);
      bm.box('bldg_glass_curtain', bx, baseY + 7.2, bz, 8.55, 5.6, 5.4, byaw);
      bm.box('bldg_frame_dark', bx, baseY + 10.95, bz, 8.8, 0.35, 7.2, byaw);
    }
  }

  // 6. Real 3D Potholes (procedural count + user click-on-road custom potholes!)
  const pool = potCands.slice();
  for (let k = 0; k < cfg.potholeCount && pool.length > 0; k++) {
    const idx = (k * 3 + hashU(k, 5, cfg.seed)) % pool.length;
    const c = pool.splice(idx, 1)[0];
    addPothole(potBm, c.p.x, c.p.z, 0.48 + (k % 4) * 0.1, 0.38 + (k % 3) * 0.08, c.yaw + k * 0.4, cfg.wetPuddles && k % 3 !== 1, hfn, cfg.seed + k * 71);
  }
  cfg.customPotholes.forEach(([px, pz], k) => {
    addPothole(potBm, px, pz, 0.62, 0.48, k * 0.7, cfg.wetPuddles, hfn, cfg.seed + 5000 + k * 37);
  });

  // 7. Spline & N-way hub visualization overlay
  for (const c of curves) {
    for (let k = 0; k + 1 < c.length; k++) {
      vizBm.bar('bldg_spline_cyan', [c[k].p.x, hfn(c[k].p.x, c[k].p.z) + 0.68, c[k].p.z], [c[k + 1].p.x, hfn(c[k + 1].p.x, c[k + 1].p.z) + 0.68, c[k + 1].p.z], 0.095);
    }
  }
  for (const hub of hubs) {
    if (hub.arms.length < 2) continue;
    const r = 0.7 + hub.arms.length * 0.16;
    vizBm.box('bldg_spline_hub', hub.pos.x, hfn(hub.pos.x, hub.pos.z) + 0.85, hub.pos.z, r, 1.5, r, Math.PI * 0.25);
  }

  const root = new THREE.Group();
  root.name = `Asset_RoadLab_${cfg.preset}`;
  root.add(bm.toGroup('RoadLab_Static', mats));
  const potGroup = potBm.toGroup('Potholes_All', mats);
  const vizGroup = vizBm.toGroup('RoadSplineViz', mats);
  vizGroup.visible = cfg.showSplines;
  root.add(potGroup, vizGroup);

  const controller: BuildingController = {
    hasFractureSim: () => false,
    hasBlastSphere: () => false,
    hasCranes: () => false,
    hasPotholes: () => true,
    hasSplineViz: () => true,
    getDuration: () => 0,
    getTime: () => 0,
    getShardCount: () => 0,
    detonate: () => {},
    setIntact: () => {},
    setSettled: () => {},
    setTime: () => {},
    setPlaying: () => {},
    setSpeed: () => {},
    setShowBlastSphere: () => {},
    setCranesActive: () => {},
    setPotholeLevel: (lvl: RoadPotholeLevel) => { potGroup.visible = lvl > 0; },
    setShowSplines: (v: boolean) => { vizGroup.visible = v; },
  };

  const cameras: CameraPreset[] = [
    { id: 'hero', label: 'Aerial 3/4', position: [38, 30, 42], target: [0, 2.5, 0], fov: 44 },
    { id: 'top', label: 'Plan View', position: [0, 56, 10], target: [0, 2.0, 0], fov: 44 },
    { id: 'hub', label: 'Junction Close', position: [14, 11, 16], target: [0, hfn(0, 0) + 0.8, 0], fov: 46 },
    { id: 'slope', label: 'Incline Side', position: [44, 13, 6], target: [0, 3.0, -4], fov: 44 },
  ];

  return { group: root, controller, cameras, plinthRadius: 46, junctionCount, maxDegree };
}
