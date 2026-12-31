import * as THREE from 'three';
import { Rng, clamp, rand } from '../math';
import { type Collider, type ColliderGrid, ACTS, FINISH_Z, RAMPS, center, half, headingAt, height } from './route';

type Kind = 'fence' | 'pole' | 'cactus' | 'bale' | 'crate' | 'wagon' | 'tower' | 'barn' | 'tree' | 'flag';
interface Dyn { vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; life: number; still: number }
interface Part { shape: number; idx: number; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; p0: THREE.Vector3; q0: THREE.Quaternion; color: number; dyn: Dyn | null }
export interface Prop {
  kind: Kind; x: number; y: number; z: number; r: number; h: number;
  /** kg the collider has to shove aside */
  mass: number;
  parts: Part[]; collider: Collider; broken: boolean;
  topple: { ax: number; az: number; th: number; w: number; base: { p: THREE.Vector3; q: THREE.Quaternion }[] } | null;
}
export type BreakListener = (p: Prop, dx: number, dz: number, speed: number) => void;

const WOOD = 0x9c7a55, GREY = 0x8d8172, DARK = 0x5d4430, RED = 0x8f3d2a, STRAW = 0xd1a852, CACT = 0x5f7a45, IRON = 0x4a4744, CLOTH = 0xe0d2b4, FLAG = 0xf08a24;

/** Everything here can be smashed by hooves or bumpers. Parts live in three instanced meshes until they are knocked loose. */
export class Props {
  readonly group = new THREE.Group();
  readonly list: Prop[] = [];
  onBreak: BreakListener | null = null;
  onSettle: ((x: number, y: number, z: number, size: number) => void) | null = null;
  private meshes: THREE.InstancedMesh[] = [];
  private pending: Part[][] = [[], [], []];
  private live: Part[] = [];
  private falling: Prop[] = [];
  private wires: THREE.LineSegments;
  private wires0: Float32Array;
  private spans: { a: Prop; b: Prop; i: number }[] = [];
  private r = new Rng(909);

  constructor(private grid: ColliderGrid) {
    this.build();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceMatrix[3].x * 0.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP;
float ph(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ float g = pn(vec2(vOP.x + vOP.z, vOP.y * 0.5) * vec2(26., 3.)) * 0.55 + pn(vec2(vOP.y + vOP.z, vOP.x * 0.5) * vec2(26., 3.)) * 0.45; diffuseColor.rgb *= 0.62 + 0.72 * g; }`);
    };
    const geos = [new THREE.BoxGeometry(1, 1, 1), new THREE.CylinderGeometry(0.5, 0.5, 1, 11), new THREE.CapsuleGeometry(0.5, 1, 5, 10)];
    const c = new THREE.Color(), m = new THREE.Matrix4();
    this.pending.forEach((parts, i) => {
      const mesh = new THREE.InstancedMesh(geos[i], mat, parts.length);
      parts.forEach((p, j) => { p.idx = j; mesh.setMatrixAt(j, m.compose(p.p, p.q, p.s)); mesh.setColorAt(j, c.setHex(p.color).multiplyScalar(0.82 + this.r.next() * 0.36)); });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.meshes.push(mesh); this.group.add(mesh);
    });
    this.wires = this.buildWires();
    this.wires0 = (this.wires.geometry.attributes.position.array as Float32Array).slice();
    this.group.add(this.wires, this.gate(FINISH_Z, 'FINISH'), this.gate(-8, 'STAMPEDE'));
  }

  /* ---------------------------------------------------------------- construction */
  private prop(kind: Kind, x: number, z: number, r: number, h: number, mass: number, make: (add: (shape: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rx?: number, ry?: number, rz?: number) => void) => void, yaw = 0, ground = true) {
    const y = height(x, z), parts: Part[] = [], qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), e = new THREE.Euler();
    make((shape, px, py, pz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
      const p = new THREE.Vector3(px, py, pz).applyQuaternion(qy); p.x += x; p.z += z; p.y += ground ? y : height(p.x, p.z);
      const q = new THREE.Quaternion().setFromEuler(e.set(rx, ry, rz)).premultiply(qy);
      const part: Part = { shape, idx: 0, p, q, s: new THREE.Vector3(sx, sy, sz), p0: p.clone(), q0: q.clone(), color, dyn: null };
      parts.push(part); this.pending[shape].push(part);
    });
    const collider = this.grid.add({ x, z, r, top: y + h, solid: false, ref: this.list.length, alive: true });
    const pr: Prop = { kind, x, y, z, r, h, mass, parts, collider, broken: false, topple: null };
    this.list.push(pr);
    return pr;
  }
  private fence(x0: number, z0: number, x1: number, z1: number) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.9)), yaw = Math.atan2(x1 - x0, z1 - z0), L = len / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, gap = this.r.next();
      if (gap < 0.05) continue;
      this.prop('fence', x, z, L * 0.42, 1.3, 55, (add) => {
        add(0, 0, 0.6, -L / 2, 0.17, 1.35, 0.17, DARK, this.r.range(-0.06, 0.06), 0, this.r.range(-0.06, 0.06));
        add(0, 0.07, 1.02, 0, 0.07, 0.15, L * 1.02, GREY, this.r.range(-0.03, 0.03)); add(0, 0.07, 0.56, 0, 0.07, 0.15, L * 1.02, WOOD, this.r.range(-0.04, 0.04));
      }, yaw);
    }
  }
  private build() {
    const r = this.r, at = (z: number, lat: number) => center(z) + lat;
    // telegraph line down the left side of acts one and two
    let prev: Prop | null = null;
    for (let z = -120; z < 2320; z += 44) {
      const x = at(z, -17.5), pole = this.prop('pole', x, z, 0.4, 8.6, 240, (add) => {
        add(1, 0, 4.1, 0, 0.3, 9, 0.3, DARK); add(0, 0, 7.7, 0, 2.2, 0.17, 0.17, WOOD);
        for (const s of [-0.95, -0.45, 0.45, 0.95]) add(1, s, 7.9, 0, 0.1, 0.26, 0.1, 0x9fc4b8);
      }, headingAt(z));
      if (prev) this.spans.push({ a: prev, b: pole, i: 0 });
      prev = pole;
    }
    // ranch fences: long runs beside the track plus gates straight across the herd's path
    for (const [a, b, lat] of [[40, 200, 13], [230, 410, 14], [560, 760, -13], [820, 960, 15], [1130, 1260, -14], [1610, 1790, 15], [4560, 4700, 13], [4960, 5120, -14], [5180, 5340, 12], [5200, 5340, -12]]) {
      for (let z = a; z < b; z += 23) this.fence(at(z, lat), z, at(z + 23, lat), z + 23);
    }
    for (const [z, l0, l1] of [[214, 14, 62], [418, 15, 66], [776, 14, 60], [968, 16, 58], [1270, -44, -15], [1800, 16, 44], [4704, 13, 34], [5130, -40, -14]]) this.fence(at(z, l0), z, at(z + 5, l1), z + 5);

    const barn = (z: number, lat: number, yaw: number, w: number, d: number, col: number) => this.prop('barn', at(z, lat), z, Math.max(w, d) * 0.5, 6.4, 900, (add) => {
      const H = 3.9, pl = 0.82;
      for (const s of [-1, 1]) {
        for (let i = 0; i < w / pl; i++) add(0, -w / 2 + (i + 0.5) * pl, H / 2 + (1 - Math.abs((i + 0.5) * pl - w / 2) / (w / 2)) * 1.1, (s * d) / 2, pl * 0.95, H + (1 - Math.abs((i + 0.5) * pl - w / 2) / (w / 2)) * 2.2, 0.09, col);
        for (let i = 0; i < d / pl; i++) add(0, (s * w) / 2, H / 2, -d / 2 + (i + 0.5) * pl, 0.09, H, pl * 0.95, col);
        for (let i = 0; i < d / 1.15; i++) add(0, (s * w) / 4, H + 1.12, -d / 2 + (i + 0.5) * 1.15, w * 0.575, 0.1, 1.12, GREY, 0, 0, -s * Math.atan2(2.2, w / 2));
      }
      add(0, 0, 1.5, d / 2 + 0.08, 2.4, 3, 0.08, DARK);
    }, yaw);
    barn(655, 33, 0.35, 9, 7.5, RED); barn(1715, 30, -0.3, 8, 7, 0x7d6148); barn(3905, 25, 0.2, 7, 6, 0x86705a); barn(3965, -24, -0.15, 7.5, 6, 0x75604c); barn(4030, 23, 0.1, 6.5, 6, 0x8a6a4c);

    const tower = (z: number, lat: number) => this.prop('tower', at(z, lat), z, 2.1, 10.5, 700, (add) => {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(0, a * 1.5, 3.1, b * 1.5, 0.24, 6.4, 0.24, DARK, b * -0.05, 0, a * 0.05);
      for (const s of [-1, 1]) for (const f of [-1, 1]) { add(0, 0, 3, s * 1.55, 4.6, 0.12, 0.08, WOOD, 0, 0, f * 0.9); add(0, s * 1.55, 3, 0, 0.08, 0.12, 4.6, WOOD, f * 0.9); }
      add(0, 0, 6.3, 0, 4, 0.22, 4, WOOD); add(1, 0, 8, 0, 3.7, 3.2, 3.7, GREY); add(1, 0, 7.2, 0, 3.8, 0.13, 3.8, IRON); add(1, 0, 8.9, 0, 3.8, 0.13, 3.8, IRON); add(1, 0, 9.75, 0, 3.4, 0.35, 3.4, DARK); add(1, 0, 10.1, 0, 2, 0.5, 2, DARK);
    }, r.range(-0.3, 0.3));
    tower(598, -29); tower(1752, 24); tower(3940, -17); tower(4925, 22);

    const wagon = (z: number, lat: number, yaw: number) => this.prop('wagon', at(z, lat), z, 1.9, 2.8, 380, (add) => {
      add(0, 0, 1.05, 0, 1.5, 0.16, 3.4, WOOD); for (const s of [-1, 1]) { add(0, s * 0.78, 1.4, 0, 0.08, 0.6, 3.4, WOOD); for (const f of [-1, 1]) { add(1, s * 0.95, 0.62, f * 1.15, 1.25, 0.11, 1.25, DARK, 0, 0, Math.PI / 2); add(1, s * 0.98, 0.62, f * 1.15, 0.3, 0.16, 0.3, IRON, 0, 0, Math.PI / 2); } }
      add(1, 0, 1.75, 0, 1.6, 3.1, 1.9, CLOTH, Math.PI / 2);
    }, yaw);
    for (const [z, l, y] of [[285, -20, 0.7], [742, 21, 1.4], [1410, -22, 0.4], [1765, 19, 2.2], [2210, 14, 0.9], [3830, 13, 0.3], [3990, -13, 1.2], [4080, 15, 2], [4860, -16, 0.6]]) wagon(z, l, y);

    const stack = (z: number, lat: number, n: number) => { for (let i = 0; i < n; i++) { const s = r.range(0.8, 1.2), top = i >= 2 ? 1 : 0, dx = top ? 0.4 : i * 1.35, z1 = z + r.range(-0.3, 0.3); const barrel = r.next() < 0.45; this.prop('crate', at(z, lat) + dx, z1, 0.75, 1.1 + top, 45, (add) => { if (barrel) { add(1, 0, 0.55 + top * 1.05, 0, 0.8, 1.1, 0.8, WOOD); add(1, 0, 0.3 + top * 1.05, 0, 0.84, 0.08, 0.84, IRON); add(1, 0, 0.8 + top * 1.05, 0, 0.84, 0.08, 0.84, IRON); } else { add(0, 0, s / 2 + top * 1.05, 0, s, s, s, WOOD); add(0, 0, s / 2 + top * 1.05, 0, s * 1.04, 0.13, s * 1.04, DARK); add(0, 0, s / 2 + top * 1.05, 0, 0.13, s * 1.03, s * 1.04, DARK); } }, r.next() * 6); } };
    for (const [z, l, n] of [[150, 9, 3], [366, -10, 2], [690, 13, 3], [860, 10, 3], [1100, -11, 3], [1690, 12, 4], [1735, -10, 2], [2380, 9, 3], [2450, -11, 4], [2570, 12, 3], [2650, -9, 3], [2790, 10, 4], [2990, -12, 3], [3090, 8, 3], [3240, -9, 4], [3860, -9, 3], [3925, 11, 4], [4010, -9, 3], [4500, 10, 3], [4760, -9, 3], [5010, 9, 4], [5270, -8, 3]]) stack(z, l, n);

    for (let i = 0; i < 54; i++) { const z = i < 30 ? r.range(230, 900) : r.range(1080, 2250), l = r.sign() * r.range(12, half(z) - 12); this.prop('bale', at(z, l), z, 0.95, 1.5, 230, (add) => add(1, 0, 0.72, 0, 1.5, 1.45, 1.5, STRAW, Math.PI / 2, 0, 0), r.next() * 3); }
    const clear = (z: number, l: number) => !RAMPS.some((p) => Math.abs(z - p[0]) < 26 && Math.abs(l - p[1]) < 12);
    for (let i = 0; i < 165; i++) {
      const z = i < 40 ? r.range(1150, 2300) : i < 120 ? r.range(3420, 4500) : r.range(4500, 5380), l = r.sign() * r.range(9, half(z) - 3), h = r.range(2.4, 5.2);
      if (!clear(z, l)) continue;
      this.prop('cactus', at(z, l), z, 0.45, h, 130, (add) => {
        add(2, 0, h / 2, 0, 0.56, h / 2, 0.56, CACT);
        const arms = r.int(3); for (let k = 0; k < arms; k++) { const s = k ? -1 : 1, y = h * r.range(0.38, 0.58), L = h * r.range(0.2, 0.32); add(2, s * 0.5, y, 0, 0.32, 0.45, 0.32, CACT, 0, 0, Math.PI / 2); add(2, s * 0.82, y + L * 0.55, 0, 0.34, L * 0.62, 0.34, CACT); }
      }, r.next() * 6);
    }
    for (let i = 0; i < 46; i++) {
      const z = r.range(300, 5300), l = r.sign() * r.range(14, half(z) + 4), h = r.range(4, 7);
      this.prop('tree', at(z, l), z, 0.45, h, 260, (add) => { add(1, 0, h * 0.32, 0, 0.42, h * 0.7, 0.42, 0x6f5c49); for (let k = 0; k < 6; k++) { const a = r.next() * 6.28, t = r.range(0.35, 0.95), L = h * r.range(0.22, 0.42), y = h * r.range(0.4, 0.68); add(1, Math.sin(a) * Math.sin(t) * L * 0.5, y + Math.cos(t) * L * 0.5, Math.cos(a) * Math.sin(t) * L * 0.5, 0.15, L, 0.15, 0x7d6a55, t * Math.cos(a), 0, -t * Math.sin(a)); } });
    }
    for (const a of ACTS.slice(1)) for (const s of [-1, 1]) this.prop('flag', at(a.from, s * 8.5), a.from, 0.25, 4.6, 30, (add) => { add(1, 0, 2.3, 0, 0.11, 4.7, 0.11, GREY); add(0, -s * 0.62, 3.95, 0, 1.15, 0.85, 0.04, FLAG); }, headingAt(a.from));
  }
  private buildWires() {
    const S = 9, pos = new Float32Array(this.spans.length * 2 * (S - 1) * 2 * 3), g = new THREE.BufferGeometry();
    let o = 0;
    for (const sp of this.spans) {
      sp.i = o;
      for (const side of [-0.95, 0.95]) {
        const h1 = headingAt(sp.a.z), h2 = headingAt(sp.b.z), a = [sp.a.x + Math.cos(h1) * side, sp.a.y + 8, sp.a.z - Math.sin(h1) * side], b = [sp.b.x + Math.cos(h2) * side, sp.b.y + 8, sp.b.z - Math.sin(h2) * side];
        const at = (i: number) => { const t = i / (S - 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * 1.1, a[2] + (b[2] - a[2]) * t]; };
        for (let i = 0; i < S - 1; i++) { pos.set(at(i), o); pos.set(at(i + 1), o + 3); o += 6; }
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2b2420 }));
    l.frustumCulled = false;
    return l;
  }
  private gate(z: number, text: string) {
    const g = new THREE.Group(), w = 12.5, y = height(center(z), z), wood = new THREE.MeshStandardMaterial({ color: 0x5a422e, roughness: 0.95 });
    for (const s of [-1, 1]) for (const d of [-0.7, 0.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 10, 9), wood); p.position.set(s * w, 4.6, d); p.castShadow = true; g.add(p); }
    for (const [yy, t] of [[8.9, 0.36], [6.1, 0.28]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 2.4, t, t), wood); b.position.set(0, yy, 0); b.castShadow = true; g.add(b); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#d9c39a'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#17120d'; x.font = '900 104px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.save(); x.translate(512, 68); x.fillText(text, 0, 0, 900); x.restore();
    if (text === 'FINISH') for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.fillRect(i * 16, j * 32, 16, 32); x.fillRect(896 + i * 16, j * 32, 16, 32); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ban = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16 });
    for (const s of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 - 0.6, 2.35), ban); m.position.set(0, 7.5, s ? 0.05 : -0.05); m.rotation.y = s ? 0 : Math.PI; m.castShadow = true; g.add(m); }
    g.position.set(center(z), y, z); g.rotation.y = headingAt(z);
    return g;
  }

  /* ---------------------------------------------------------------- destruction */
  smash(i: number, dx: number, dz: number, speed: number) {
    const p = this.list[i];
    if (!p || p.broken) return;
    p.broken = true; p.collider.alive = false;
    this.onBreak?.(p, dx, dz, speed);
    if (p.kind === 'pole') for (const s of this.spans) if (s.a === p || s.b === p) { const a = this.wires.geometry.attributes.position; (a.array as Float32Array).fill(-50, s.i, s.i + 96); a.needsUpdate = true; }
    if (p.kind === 'pole' || p.kind === 'cactus' || p.kind === 'tree' || p.kind === 'flag') {
      const l = Math.hypot(dx, dz) || 1;
      p.topple = { ax: dz / l, az: -dx / l, th: 0.02, w: clamp(speed / Math.max(3, p.h), 0.5, 3.4), base: p.parts.map((q) => ({ p: q.p.clone(), q: q.q.clone() })) };
      this.falling.push(p);
      return;
    }
    const heavy = p.kind === 'barn' || p.kind === 'tower';
    for (const q of p.parts) {
      const ox = q.p.x - p.x, oz = q.p.z - p.z, ol = Math.hypot(ox, oz) || 1, near = heavy ? clamp(1.25 - ((ox * -dx + oz * -dz) / ol + 1) * 0.25 - (q.p.y - p.y) * 0.06, 0.2, 1) : 1;
      const v = speed * rand(0.28, 0.85) * near;
      q.dyn = { vx: dx * v + (ox / ol) * rand(0.5, 4), vy: rand(1, 5.5) * (0.35 + speed * 0.045), vz: dz * v + (oz / ol) * rand(0.5, 4), wx: rand(-9, 9), wy: rand(-7, 7), wz: rand(-9, 9), life: rand(7, 11), still: 0 };
      this.live.push(q);
    }
  }
  private static dq = new THREE.Quaternion();
  private static ax = new THREE.Vector3();
  private static m = new THREE.Matrix4();
  private write(q: Part, shrink = 1) {
    const mesh = this.meshes[q.shape];
    Props.m.compose(q.p, q.q, shrink === 1 ? q.s : Props.ax.copy(q.s).multiplyScalar(shrink));
    mesh.setMatrixAt(q.idx, Props.m); mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number) {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const p = this.falling[i], t = p.topple!;
      t.w += Math.sin(t.th) * (14 / Math.max(2, p.h)) * dt; t.th += t.w * dt;
      let end = false;
      if (t.th > 1.5) { t.th = 1.5; end = t.w < 0.7; if (!end) { this.onSettle?.(p.x - t.az * p.h * 0.6, p.y, p.z + t.ax * p.h * 0.6, p.h); t.w *= -0.16; if (Math.abs(t.w) < 0.3) end = true; } }
      Props.dq.setFromAxisAngle(Props.ax.set(t.ax, 0, t.az), t.th);
      p.parts.forEach((q, k) => { const b = t.base[k]; q.p.set(b.p.x - p.x, b.p.y - p.y, b.p.z - p.z).applyQuaternion(Props.dq); q.p.x += p.x; q.p.y += p.y + Math.sin(t.th) * 0.14; q.p.z += p.z; q.q.copy(Props.dq).multiply(b.q); this.write(q); });
      if (end) this.falling.splice(i, 1);
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const q = this.live[i], d = q.dyn!;
      d.life -= dt;
      if (d.life <= 0) { this.write(q, 0.0001); q.dyn = null; this.live[i] = this.live[this.live.length - 1]; this.live.pop(); continue; }
      if (d.still < 0.4) {
        d.vy -= 16 * dt;
        q.p.x += d.vx * dt; q.p.y += d.vy * dt; q.p.z += d.vz * dt;
        const thin = Math.min(q.s.x, q.s.y, q.s.z) * 0.5, big = Math.max(q.s.x, q.s.y, q.s.z) * 0.5, g = height(q.p.x, q.p.z) + thin + (big - thin) * 0.12;
        if (q.p.y < g) {
          q.p.y = g;
          if (d.vy < -4 && big > 0.6) this.onSettle?.(q.p.x, g, q.p.z, big);
          d.vy = d.vy < -1.2 ? -d.vy * 0.3 : 0;
          const f = Math.exp(-5 * dt); d.vx *= 0.8; d.vz *= 0.8; d.wx *= 0.62; d.wy *= 0.62; d.wz *= 0.62; d.vx *= f; d.vz *= f;
          if (Math.hypot(d.vx, d.vz) < 0.4 && d.vy === 0) d.still += dt;
        }
        const w = Math.hypot(d.wx, d.wy, d.wz);
        if (w > 0.05) q.q.premultiply(Props.dq.setFromAxisAngle(Props.ax.set(d.wx / w, d.wy / w, d.wz / w), w * dt));
      }
      this.write(q, d.life < 0.8 ? Math.max(0.001, d.life / 0.8) : 1);
    }
  }
  /** Used by scripted moments (the herd bursting through a barn). */
  nearest(kind: Kind, z: number, range: number) {
    let best = -1, bd = range;
    this.list.forEach((p, i) => { if (p.kind === kind && !p.broken) { const d = Math.abs(p.z - z); if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  /** Puts every plank back for a rematch. */
  restore() {
    this.live.length = this.falling.length = 0;
    for (const p of this.list) if (p.broken) {
      p.broken = false; p.collider.alive = true; p.topple = null;
      for (const q of p.parts) { q.dyn = null; q.p.copy(q.p0); q.q.copy(q.q0); this.write(q); }
    }
    const a = this.wires.geometry.attributes.position; (a.array as Float32Array).set(this.wires0); a.needsUpdate = true;
  }
}
