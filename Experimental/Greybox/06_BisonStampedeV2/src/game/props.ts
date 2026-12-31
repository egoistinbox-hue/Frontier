// Destructible scenery. Every structure is a group of instanced pieces that sleep until
// something heavy arrives, then become tumbling rigid bodies.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp } from '../bison/gait';
import { Pal, type Effects } from './fx';
import { ambient, rand, rng } from './shared';
import type { World } from './world';

type Kind = 'plank' | 'log' | 'bale' | 'barrel' | 'tank' | 'wheel' | 'tree' | 'fan' | 'crate';
export type Structure = 'fence' | 'crates' | 'bales' | 'shack' | 'tower' | 'pump' | 'wagon' | 'pole' | 'tree' | 'barrels' | 'logs' | 'barricade' | 'sign';
interface Piece { kind: Kind; slot: number; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; h: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; state: 0 | 1 | 2 | 3; t: number; axis: THREE.Vector3; angle: number; rate: number; base: THREE.Vector3; q0: THREE.Quaternion; group: Group; cool: number }
interface Group { type: Structure; x: number; z: number; y: number; yaw: number; hx: number; hz: number; pieces: Piece[]; broken: boolean; mass: number; heightTop: number; leap: number }
export interface Mover { x: number; z: number; y: number; vx: number; vz: number; r: number; mass: number; id: number }

const CAP: Record<Kind, number> = { plank: 1500, log: 420, bale: 60, barrel: 70, tank: 6, wheel: 24, tree: 150, fan: 4, crate: 90 };
const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), dq = new THREE.Quaternion(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();

function treeGeometry(fast: boolean) {
  const parts: THREE.BufferGeometry[] = [], R = rng(5); const paint = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); const c = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { const k = 0.8 + 0.4 * R(); c[i] = r * k; c[i + 1] = gr * k; c[i + 2] = b * k; } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(q); };
  paint(new THREE.CylinderGeometry(0.07, 0.17, 3.4, 7).translate(0, 1.7, 0), 0.20, 0.13, 0.08); for (let i = 0; i < 5; i++) paint(new THREE.CylinderGeometry(0.02, 0.05, 1.2, 5).translate(0, 0.6, 0).rotateZ(0.9 + R() * 0.4).rotateY(i * 1.3).translate(0, 0.9 + i * 0.45, 0), 0.20, 0.13, 0.08);
  for (let i = 0; i < 9; i++) { const y = 1.05 + i * 0.36, r = (1 - i / 10) * 0.95, a = i * 2.4, g = new THREE.IcosahedronGeometry(0.72 - i * 0.045, fast ? 0 : 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const m = 0.72 + 0.55 * R(); p.setXYZ(k, p.getX(k) * m, p.getY(k) * m * 0.62, p.getZ(k) * m); } g.computeVertexNormals(); paint(g.translate(Math.cos(a) * r * 0.62, y, Math.sin(a) * r * 0.62), 0.115, 0.135, 0.062); }
  const g = mergeGeometries(parts)!; return g;
}
function fanGeometry() { const parts: THREE.BufferGeometry[] = []; for (let i = 0; i < 14; i++) parts.push(new THREE.BoxGeometry(0.30, 1.05, 0.02).rotateY(0.5).translate(0, 0.78, 0).rotateZ((i / 14) * Math.PI * 2)); parts.push(new THREE.TorusGeometry(1.28, 0.02, 4, 24), new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8).rotateX(Math.PI / 2), new THREE.BoxGeometry(0.04, 0.04, 1.5).translate(0, 0, -0.9), new THREE.BoxGeometry(0.03, 0.7, 0.8).translate(0, 0, -1.8)); return mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }))!; }

export class Props {
  readonly group = new THREE.Group(); readonly groups: Group[] = []; private mesh: Record<Kind, THREE.InstancedMesh>; private used: Record<string, number> = {}; private live: Piece[] = []; private active: Group[] = []; private scan = 0; broken = 0; private dirty = new Set<Kind>();
  onBreak?: (g: Group, m: Mover, power: number) => void; onThud?: (x: number, y: number, z: number, power: number) => void;
  constructor(private world: World, private fx: Effects) {
    const amb = (sh: { fragmentShader: string }) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', ambient('.35')); };
    const wood = new THREE.MeshLambertMaterial({ color: 0xffffff });
    wood.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vId;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 is = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position * is; vId = fract(float(gl_InstanceID) * .6180339);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vId; float wh(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(wh(i), wh(i+vec2(1,0)), f.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), f.x), f.y); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float g = wn(vec2(vL.x * 1.4 + vId * 40., (vL.y + vL.z) * 46.)) * .5 + wn(vec2(vL.x * 5. + vId * 9., (vL.y - vL.z) * 90.)) * .35 + vId * .3; diffuseColor.rgb *= mix(.42, 1.12, g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))), .35 * vId); }'); amb(sh);
    };
    const bark = wood, straw = new THREE.MeshLambertMaterial({ color: 0xb98d3c }), metal = new THREE.MeshStandardMaterial({ color: 0x7d3b22, roughness: 0.75, metalness: 0.35 }), leaf = new THREE.MeshLambertMaterial({ vertexColors: true }), tin = new THREE.MeshStandardMaterial({ color: 0x9a9489, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide });
    straw.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; float wh(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }').replace('#include <color_fragment>', '{ float r = length(vL.xz) * 2.; float n = wh(floor(vec2(atan(vL.x, vL.z) * 26., vL.y * 44.))); float e = step(.485, abs(vL.y)); diffuseColor.rgb *= mix(.55 + .7 * n, .6 + .5 * step(.5, fract(r * 9.)) + .2 * n, e); }'); amb(sh); }; leaf.onBeforeCompile = amb;
    const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), box = new THREE.BoxGeometry(1, 1, 1);
    const geo: Record<Kind, [THREE.BufferGeometry, THREE.Material]> = { plank: [box, wood], crate: [box, wood], log: [new THREE.CylinderGeometry(0.46, 0.5, 1, 9), bark], bale: [cyl, straw], barrel: [new THREE.CylinderGeometry(0.5, 0.5, 1, 14), metal], tank: [new THREE.CylinderGeometry(0.5, 0.5, 1, 18), wood], wheel: [new THREE.TorusGeometry(0.46, 0.05, 6, 18), wood], tree: [treeGeometry(world.fast), leaf], fan: [fanGeometry(), tin] };
    this.mesh = Object.fromEntries(Object.entries(geo).map(([k, [g, m]]) => { const i = new THREE.InstancedMesh(g, m, CAP[k as Kind]); i.count = 0; i.frustumCulled = false; i.castShadow = i.receiveShadow = true; i.name = k; i.renderOrder = 6; this.group.add(i); this.used[k] = 0; return [k, i]; })) as Record<Kind, THREE.InstancedMesh>;
  }
  private piece(g: Group, kind: Kind, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, color = 0xb58a5c) {
    if (this.used[kind] >= CAP[kind]) return; const c = Math.cos(g.yaw), s = Math.sin(g.yaw), x = g.x + lx * c + lz * s, z = g.z - lx * s + lz * c, gy = g.type === 'fence' || g.type === 'logs' || g.type === 'bales' || g.type === 'barrels' ? this.world.height(x, z) : g.y;
    const q = new THREE.Quaternion().setFromAxisAngle(Y, g.yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)));
    const p: Piece = { kind, slot: this.used[kind]++, p: new THREE.Vector3(x, gy + ly, z), q, s: new THREE.Vector3(sx, sy, sz), h: kind === 'tree' ? new THREE.Vector3(0.6, 1.9, 0.6) : new THREE.Vector3(sx / 2, sy / 2, sz / 2), v: new THREE.Vector3(), w: new THREE.Vector3(), state: 0, t: 0, axis: new THREE.Vector3(), angle: 0, rate: 0, base: new THREE.Vector3(x, gy, z), q0: q.clone(), group: g, cool: 0 };
    g.pieces.push(p); const m = this.mesh[kind]; m.count = this.used[kind]; m.setMatrixAt(p.slot, M.compose(p.p, p.q, p.s)); if (kind !== 'tree') m.setColorAt(p.slot, new THREE.Color(color)); this.dirty.add(kind);
  }
  add(type: Structure, x: number, z: number, yaw: number, seed = 1, w = 0) {
    const R = rng(Math.floor(seed * 977 + x * 13 + z * 7)), g: Group = { type, x, z, y: this.world.height(x, z), yaw, hx: 1, hz: 1, pieces: [], broken: false, mass: 60, heightTop: 1.5, leap: 0 }; const P = this.piece.bind(this, g), j = (a: number) => (R() - 0.5) * 2 * a;
    if (type === 'fence') { g.hx = 1.5; g.hz = 0.22; g.mass = 25; g.heightTop = 1.3; P('log', -1.5, 0.62, 0, 0.17, 1.55, 0.17, j(0.05), 0, j(0.05), 0x8f7455); for (const y of [0.42, 0.80, 1.18]) P('plank', 0, y + j(0.05), 0.07 * (y > 0.6 && y < 1 ? -1 : 1), 3.15, 0.13, 0.055, 0, j(0.02), j(0.025), 0xa98a66); }
    else if (type === 'crates') { g.hx = 1.5; g.hz = 1.1; g.mass = 90; for (const [a, y, b] of [[-0.85, 0.5, 0], [0.3, 0.5, 0.15], [1.35, 0.42, -0.2], [-0.25, 1.45, 0.05]]) P('crate', a, y, b, 0.95, 0.95, 0.95, 0, j(0.35), 0, 0xb78a52); }
    else if (type === 'bales') { g.hx = 1.3; g.hz = 0.9; g.mass = 130; P('bale', -0.65, 0.68, 0, 1.36, 1.2, 1.36, 0, 0, Math.PI / 2); P('bale', 0.75, 0.68, 0.1, 1.36, 1.2, 1.36, 0, j(0.2), Math.PI / 2); if (R() > 0.4) P('bale', 0.05, 1.78, 0.05, 1.3, 1.2, 1.3, 0, 0.1, Math.PI / 2); }
    else if (type === 'barrels') { g.hx = 1; g.hz = 0.8; g.mass = 45; for (const [a, b] of [[-0.6, 0], [0.1, 0.35], [0.65, -0.2]]) P('barrel', a, 0.46, b, 0.6, 0.92, 0.6, 0, j(3), 0, R() > 0.5 ? 0xffffff : 0x9fb0a8); }
    else if (type === 'logs') { g.hx = 2.9; g.hz = 0.5; g.mass = 420; g.leap = 0.85; g.heightTop = 0.8; P('log', 0, 0.38, 0, 0.74, 5.8, 0.74, 0, 0, Math.PI / 2 + j(0.03), 0x8a6f52); P('log', 1.7, 0.75, 0.2, 0.22, 1.2, 0.22, 0.7, 0, -0.5, 0x8a6f52); }
    else if (type === 'sign') { g.hx = 1.1; g.hz = 0.3; g.mass = 20; P('log', -0.75, 1.0, 0, 0.12, 2.1, 0.12); P('log', 0.75, 1.0, 0, 0.12, 2.1, 0.12); for (let i = 0; i < 3; i++) P('plank', 0, 1.35 + i * 0.27, 0.08, 1.9, 0.24, 0.05, 0, 0, j(0.02), 0xc9a473); }
    else if (type === 'pole') { g.hx = 0.3; g.hz = 0.3; g.mass = 150; g.heightTop = 7; P('log', 0, 3.6, 0, 0.24, 7.4, 0.24, 0, 0, j(0.03), 0x7d674e); P('plank', 0, 6.6, 0.12, 2.3, 0.14, 0.12, 0, 0, 0, 0x7d674e); P('plank', 0, 5.9, 0.12, 1.7, 0.12, 0.1, 0, 0, 0, 0x7d674e); }
    else if (type === 'tree') { const k = w || 0.85 + R() * 0.75; g.hx = g.hz = 0.45; g.mass = 180; g.heightTop = 4; P('tree', 0, 0, 0, k, k * (0.9 + R() * 0.3), k, 0, R() * 6, 0); }
    else if (type === 'wagon') { g.hx = 1.0; g.hz = 1.9; g.mass = 140; for (let i = 0; i < 6; i++) P('plank', -0.62 + i * 0.25, 0.92, 0, 0.23, 0.06, 3.3, 0, 0, 0, 0xa07b50); for (const s of [-1, 1]) { P('plank', s * 0.76, 1.20, 0, 0.05, 0.5, 3.3, 0, 0, s * -0.12, 0x9a7146); for (const b of [-1.05, 1.05]) P('wheel', s * 0.92, 0.58, b, 1.16, 1.16, 1.3, 0, Math.PI / 2, 0, 0x7a5a3a); } P('log', 0, 0.62, 1.05, 0.12, 1.8, 0.12, 0, 0, Math.PI / 2); P('log', 0, 0.62, -1.05, 0.12, 1.8, 0.12, 0, 0, Math.PI / 2); P('log', 0, 0.72, 2.6, 0.12, 2.0, 0.12, Math.PI / 2 + 0.2, 0, 0); }
    else if (type === 'tower') { g.hx = 1.7; g.hz = 1.7; g.mass = 420; g.heightTop = 7; for (const a of [-1, 1]) for (const b of [-1, 1]) P('log', a * 1.25, 2.2, b * 1.25, 0.24, 4.5, 0.24, b * 0.07, 0, -a * 0.07, 0x8a7052); for (const b of [-1, 1]) { P('plank', 0, 2.1, b * 1.32, 3.7, 0.14, 0.08, 0, 0, 0.78, 0x94785a); P('plank', b * 1.32, 2.1, 0, 3.7, 0.14, 0.08, 0, Math.PI / 2, -0.78, 0x94785a); } for (let i = 0; i < 6; i++) P('plank', -1.4 + i * 0.56, 4.42, 0, 0.5, 0.10, 3.2, 0, 0, 0, 0x94785a); P('tank', 0, 5.65, 0, 2.9, 2.3, 2.9, 0, 0, 0, 0x9c7a56); P('tank', 0, 6.95, 0, 3.1, 0.22, 3.1, 0, 0, 0, 0x6d5138); }
    else if (type === 'pump') { g.hx = 0.9; g.hz = 0.9; g.mass = 200; g.heightTop = 8; for (const a of [-1, 1]) for (const b of [-1, 1]) P('log', a * 0.55, 3.2, b * 0.55, 0.13, 6.6, 0.13, b * 0.10, 0, -a * 0.10, 0x8a8072); for (let i = 0; i < 4; i++) { const w2 = 1.7 - i * 0.34; P('plank', 0, 1 + i * 1.4, w2 * 0.48, w2, 0.09, 0.05); P('plank', 0, 1 + i * 1.4, -w2 * 0.48, w2, 0.09, 0.05); } P('fan', 0, 6.75, 0.35, 1, 1, 1, 0, 0, 0, 0xd8d2c4); }
    else if (type === 'shack') { g.hx = 2.5; g.hz = 2.1; g.mass = 260; g.heightTop = 3.4; for (const a of [-1, 1]) for (const b of [-1, 1]) P('log', a * 2.2, 1.25, b * 1.8, 0.18, 2.5, 0.18, 0, 0, 0, 0x7d6448); for (let i = 0; i < 11; i++) { const x0 = -2.1 + i * 0.42; if (i !== 5 && i !== 6) P('plank', x0, 1.25, 1.85, 0.40, 2.5, 0.05, 0, 0, j(0.015), 0x9d8261); P('plank', x0, 1.45, -1.85, 0.40, 2.9, 0.05, 0, 0, j(0.015), 0x9d8261); } for (const a of [-1, 1]) for (let i = 0; i < 8; i++) P('plank', a * 2.25, 1.3, -1.58 + i * 0.45, 0.05, 2.6, 0.42, j(0.015), 0, 0, 0x947856); for (let i = 0; i < 9; i++) P('plank', -2.3 + i * 0.575, 2.95, 0, 0.55, 0.06, 4.5, 0.12, 0, 0, 0x75655a); }
    else if (type === 'barricade') { g.hx = 2.4; g.hz = 0.7; g.mass = 170; g.heightTop = 1.7; for (const a of [-1.6, 0, 1.6]) { P('log', a, 0.75, 0, 0.16, 2.1, 0.16, 0.65, 0, 0, 0x8a6e4e); P('log', a, 0.75, 0, 0.16, 2.1, 0.16, -0.65, 0, 0, 0x8a6e4e); } P('log', 0, 1.1, 0, 0.24, 4.8, 0.24, 0, 0, Math.PI / 2, 0x7e6346); for (const y of [0.4, 0.75]) P('plank', 0, y, 0.55 - y * 0.35, 4.6, 0.22, 0.06, -0.3, 0, j(0.04), 0xb99a6a); }
    this.groups.push(g); return g;
  }
  commit() { for (const k of this.dirty) { const m = this.mesh[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.dirty.clear(); }
  reset() { this.live.length = 0; this.broken = 0; for (const g of this.groups) { g.broken = false; for (const p of g.pieces) { p.state = 0; p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.q.copy(p.q0); p.angle = 0; p.rate = 0; const c = this.start.get(p); if (c) p.p.copy(c); this.mesh[p.kind].setMatrixAt(p.slot, M.compose(p.p, p.q, p.s)); this.dirty.add(p.kind); } } this.commit(); }
  private start = new Map<Piece, THREE.Vector3>();
  private smash(g: Group, m: Mover) {
    g.broken = true; this.broken++; const sp = Math.hypot(m.vx, m.vz), pw = clamp(sp / 18, 0.3, 1.6); this.onBreak?.(g, m, pw);
    for (const p of g.pieces) {
      if (!this.start.has(p)) this.start.set(p, p.p.clone());
      if (g.type === 'tree' || g.type === 'pole') { p.state = 3; p.axis.set(m.vz, 0, -m.vx).normalize(); if (p.axis.lengthSq() < 0.1) p.axis.set(1, 0, 0); p.angle = 0.02; p.rate = 0.5 + pw * 0.9; }
      else {
        const dx = p.p.x - m.x, dz = p.p.z - m.z, d = Math.hypot(dx, dz) || 1, near = clamp(1.6 - d * 0.28, 0.15, 1), low = clamp(1.5 - (p.p.y - g.y) * 0.22, 0.25, 1), k = near * low, heavy = p.kind === 'log' && g.type === 'logs' ? 0.35 : p.kind === 'bale' ? 0.7 : p.kind === 'tank' ? 0.25 : 1;
        p.v.set((m.vx * rand(0.45, 1.05) + (dx / d) * rand(1, 5) * pw) * k * heavy, (rand(1.0, 6.2) * pw * k + 0.3) * heavy, (m.vz * rand(0.45, 1.05) + (dz / d) * rand(1, 5) * pw) * k * heavy); p.w.set(rand(-9, 9), rand(-6, 6), rand(-9, 9)).multiplyScalar(k * heavy * pw); p.state = 1;
      }
      p.t = 0; this.live.push(p);
    }
    const y = this.world.height(m.x, m.z); if (g.type !== 'bales') this.fx.splinters(g.x, y + 0.8, g.z, m.vx, m.vz, g.type === 'fence' ? 9 : 26); else { this.fx.splinters(g.x, y + 0.9, g.z, m.vx, m.vz, 30, 3); this.fx.burst(g.x, y + 0.5, g.z, m.vx, m.vz, 0.9, Pal.Straw); } this.fx.burst(g.x, y, g.z, m.vx * 0.5, m.vz * 0.5, g.type === 'fence' ? 0.45 : 0.95);
  }
  /** Returns the speed fraction lost by the mover, 0 when nothing was hit. */
  private test(g: Group, m: Mover) {
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw), dx = m.x - g.x, dz = m.z - g.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < g.hx + m.r && Math.abs(lz) < g.hz + m.r && m.y < g.y + g.heightTop;
  }
  collide(movers: Mover[], focusZ: number, dt: number, hit: (m: Mover, g: Group) => void) {
    if ((this.scan -= dt) <= 0) { this.scan = 0.3; this.active = this.groups.filter((g) => !g.broken && Math.abs(g.z - focusZ) < 170); }
    for (const g of this.active) { if (g.broken) continue; for (const m of movers) { if (Math.abs(m.z - g.z) > 6 || Math.hypot(m.vx, m.vz) < 2.5) continue; if (this.test(g, m)) { this.smash(g, m); hit(m, g); break; } } }
    for (const p of this.live) { if (p.state === 3 || p.kind === 'tank' || p.cool > 0) continue; for (const m of movers) { const dx = p.p.x - m.x, dz = p.p.z - m.z; if (dx * dx + dz * dz > 1.1 || p.p.y > m.y + 1.2) continue; const v = Math.hypot(m.vx, m.vz); if (v < 4) continue; p.state = 1; p.cool = 0.35; const k = p.kind === 'log' || p.kind === 'bale' ? 0.45 : 0.9; p.v.set(m.vx * rand(0.3, 0.85) * k + rand(-2, 2), rand(1, 4) * k, m.vz * rand(0.3, 0.85) * k + rand(-2, 2)); p.w.set(rand(-8, 8), rand(-4, 4), rand(-8, 8)); break; } }
  }
  /** Fallen timber ahead that an animal should jump. */
  leapable(x: number, z: number, dx: number, dz: number, reach: number) { for (const g of this.active) if (g.leap && !g.broken) { const ax = g.x - x, az = g.z - z, f = ax * dx + az * dz; if (f > 0.5 && f < reach && Math.abs(ax * dz - az * dx) < g.hx + 0.3) return g.leap; } return 0; }
  get activeGroups() { return this.active; }
  update(dt: number, focusZ: number, time: number) {
    for (const g of this.groups) if (g.type === 'pump' && !g.broken && Math.abs(g.z - focusZ) < 400) { const p = g.pieces[g.pieces.length - 1]; if (p.kind === 'fan') { p.q.copy(p.q0).multiply(dq.setFromAxisAngle(t1.set(0, 0, 1), time * 2.6)); this.mesh.fan.setMatrixAt(p.slot, M.compose(p.p, p.q, p.s)); this.dirty.add('fan'); } }
    let w = 0;
    for (const p of this.live) {
      p.t += dt; p.cool -= dt; if (p.state === 0) continue; this.live[w++] = p; if (p.state === 2) continue;
      if (p.state === 3) {
        // Topple about the stump, accelerate, then slam.
        p.rate += Math.sin(p.angle) * 3.1 * dt; p.angle += p.rate * dt; const end = 1.5; if (p.angle >= end) { p.angle = end; p.state = 2; const top = t1.set(0, 1, 0).applyAxisAngle(p.axis, end).multiplyScalar(p.group.type === 'pole' ? 5 : 2.6).add(p.base); if (p.kind !== 'plank') { this.fx.burst(top.x, this.world.height(top.x, top.z), top.z, 0, 0, p.group.type === 'pole' ? 1.2 : 0.8); this.onThud?.(top.x, top.y, top.z, 0.6); } }
        p.q.setFromAxisAngle(p.axis, p.angle).multiply(p.q0); const st = this.start.get(p)!; t1.copy(st).sub(p.base).applyAxisAngle(p.axis, p.angle).add(p.base); p.p.copy(t1);
      } else {
        p.v.y -= 9.8 * dt; p.p.addScaledVector(p.v, dt); const a = p.w.length(); if (a > 1e-3) p.q.premultiply(dq.setFromAxisAngle(t1.copy(p.w).divideScalar(a), a * dt)).normalize();
        const { x, y, z, w: qw } = p.q, r0 = 2 * (x * y + qw * z), r1 = 1 - 2 * (x * x + z * z), r2 = 2 * (y * z - qw * x), round = p.kind === 'bale' || p.kind === 'barrel' || p.kind === 'log' || p.kind === 'tank';
        const ext = round ? Math.abs(r1) * p.h.y + Math.sqrt(Math.max(0, 1 - r1 * r1)) * p.h.x : Math.abs(r0) * p.h.x + Math.abs(r1) * p.h.y + Math.abs(r2) * p.h.z, gr = this.world.height(p.p.x, p.p.z), pen = gr + ext - p.p.y;
        if (pen > 0) {
          p.p.y += pen; if (p.v.y < 0) { if (p.v.y < -3.5) { this.onThud?.(p.p.x, gr, p.p.z, clamp(-p.v.y / 14, 0, 0.6) * clamp(p.h.x * p.h.y * p.h.z * 30, 0.05, 1)); if (p.v.y < -4.5) this.fx.hoof(p.p.x, gr, p.p.z, p.v.x, p.v.z, 0.8, 0.3, 0); if (p.kind === 'tank' && p.h.y > 0.5) { this.fx.splash(p.p.x, gr + 0.5, p.p.z, p.v.x, p.v.z, 3); this.fx.splinters(p.p.x, gr + 1, p.p.z, p.v.x, p.v.z, 30); p.s.set(3.6, 0.5, 3.6); p.h.set(1.8, 0.25, 1.8); } } p.v.y = p.v.y < -1.2 ? -p.v.y * (p.kind === 'bale' ? 0.38 : 0.26) : 0; }
          const roll = round && Math.abs(r1) < 0.5, fr = Math.exp(-dt * (roll ? 0.9 : 4.2)); p.v.x *= fr; p.v.z *= fr;
          if (roll) { p.w.x += (p.v.z / p.h.x - p.w.x) * Math.min(1, dt * 9); p.w.z += (-p.v.x / p.h.x - p.w.z) * Math.min(1, dt * 9); p.w.y *= 0.95; }
          else { const k = p.h.x < p.h.y ? (p.h.x < p.h.z ? 0 : 2) : p.h.y < p.h.z ? 1 : 2; t1.set(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0).applyQuaternion(p.q); if (t1.y < 0) t1.negate(); t2.copy(t1).cross(Y); p.w.addScaledVector(t2, dt * 46); p.w.multiplyScalar(Math.exp(-dt * 5.5)); p.w.x += p.v.z * dt * 2; p.w.z -= p.v.x * dt * 2; if (p.v.lengthSq() < 0.12 && p.w.lengthSq() < 0.35 && t2.lengthSq() < 0.02) p.state = 2; }
          if (roll && p.v.lengthSq() < 0.05) p.state = 2;
        }
      }
      this.mesh[p.kind].setMatrixAt(p.slot, M.compose(p.p, p.q, p.s)); this.dirty.add(p.kind);
    }
    this.live.length = w; this.commit();
  }
}
