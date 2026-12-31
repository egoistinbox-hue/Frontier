import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '../math';
import type { Spec, Vehicle } from './vehicle';

type Mat = 'paint' | 'dark' | 'glass' | 'steel' | 'head' | 'tail' | 'cloth' | 'skin';
const UP = new THREE.Vector3(0, 1, 0);

/** Collects primitives per material and merges them so a whole vehicle is a handful of draw calls. */
class Kit {
  private bins = new Map<Mat, THREE.BufferGeometry[]>();
  add(mat: Mat, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    n.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat)!.push(n);
    return this;
  }
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) { return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  both(fn: (s: 1 | -1) => void) { fn(1); fn(-1); return this; }
  bar(mat: Mat, a: number[], b: number[], r = 0.035, seg = 7) {
    const A = new THREE.Vector3(...(a as [number, number, number])), B = new THREE.Vector3(...(b as [number, number, number])), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    return this.add(mat, g, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  }
  /** Side profile (z, y) extruded across the car with rounded edges and an optional tumblehome. */
  hull(mat: Mat, shape: THREE.Shape, width: number, bevel = 0.05, warp?: (p: THREE.Vector3) => void) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 9 });
    g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2);
    if (warp) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); warp(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
    return this.add(mat, g);
  }
  build(mats: Record<Mat, THREE.Material>) {
    const grp = new THREE.Group();
    for (const [k, l] of this.bins) { const m = new THREE.Mesh(mergeGeometries(l), mats[k]); m.castShadow = k !== 'head' && k !== 'tail'; m.receiveShadow = true; grp.add(m); }
    return grp;
  }
}
const poly = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return s; };
/** Lower body with real wheel arches. */
function arched(front: [number, number][], back: number, y0: number, yArch: number, arches: number[], r: number) {
  const s = new THREE.Shape();
  s.moveTo(back, y0);
  for (const z of arches) { s.lineTo(z - r, y0); s.absarc(z, yArch, r, Math.PI, 0, true); s.lineTo(z + r, y0); }
  front.forEach(([z, y]) => s.lineTo(z, y));
  s.closePath();
  return s;
}

function wheelGeo(R: number, w: number) {
  const pr = [[R * 0.6, -w / 2], [R * 0.9, -w / 2], [R * 0.985, -w * 0.36], [R * 0.985, w * 0.36], [R * 0.9, w / 2], [R * 0.6, w / 2]].map(([a, b]) => new THREE.Vector2(a, b));
  const clean = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  const tyre = [clean(new THREE.LatheGeometry(pr, 24).rotateZ(Math.PI / 2))], rim: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(w * 0.42, R * 0.09, R * 0.15), a = ((i + (s > 0 ? 0.5 : 0)) / 20) * Math.PI * 2;
    g.translate(s * w * 0.25, R, 0); g.rotateX(a); tyre.push(clean(g));
  }
  rim.push(clean(new THREE.CylinderGeometry(R * 0.62, R * 0.62, w * 0.7, 18, 1, true).rotateZ(Math.PI / 2)), clean(new THREE.CylinderGeometry(R * 0.2, R * 0.2, w * 0.9, 9).rotateZ(Math.PI / 2)));
  for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(w * 0.16, R * 0.58, R * 0.17); g.translate(w * 0.28, R * 0.34, 0); g.rotateX((i / 6) * Math.PI * 2); rim.push(clean(g)); const k = g.clone(); k.scale(-1, 1, 1); rim.push(clean(k)); }
  return { tyre: mergeGeometries(tyre), rim: mergeGeometries(rim) };
}

function plate(num: number, dark: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = dark ? '#16130f' : '#f3ead6'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.fillStyle = dark ? '#f3ead6' : '#16130f'; g.font = '900 74px "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 69, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export interface Loose { mesh: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; life: number }

/** Visual half of a vehicle: body, wheels, lamps, boost flames and the bits that get knocked off. */
export class VehicleView {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  /** Detached on heavy impacts, outermost first. */
  readonly loose: THREE.Object3D[] = [];
  private tyres: THREE.InstancedMesh;
  private rims: THREE.InstancedMesh;
  private tail: THREE.MeshBasicMaterial;
  private flames: THREE.Mesh[] = [];
  private flame = 0;
  private lean = { p: 0, r: 0 };
  private wheelR: number;
  private exhaust: number[][] = [];
  readonly paint: THREE.MeshStandardMaterial;

  constructor(readonly spec: Spec, color: number, num: number, env: THREE.Texture | null) {
    const dusty = (m: THREE.MeshStandardMaterial, amt: number) => {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; float dh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dh(i), dh(i + vec2(1, 0)), f.x), mix(dh(i + vec2(0, 1)), dh(i + vec2(1, 1)), f.x), f.y); }`)
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{ float g = dn(vOP.zy * 5.) * .5 + dn(vOP.xz * 9. + vOP.y * 4.) * .5, k = clamp(${amt.toFixed(2)} * (smoothstep(1.25, .35, vOP.y + (g - .5) * .7) + .22 * g + .25 * smoothstep(-1.2, -2.4, vOP.z)), 0., .86); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .27, .155), k); roughnessFactor = mix(roughnessFactor, 1., k); }`);
      };
      m.customProgramCacheKey = () => 'dusty' + amt;
      return m;
    };
    this.paint = dusty(new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.25, envMap: env, envMapIntensity: 0.75 }), 0.8);
    this.tail = new THREE.MeshBasicMaterial({ color: 0x5a0a04 });
    const mats: Record<Mat, THREE.Material> = {
      paint: this.paint, dark: dusty(new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.82, metalness: 0.1 }), 0.75), glass: new THREE.MeshStandardMaterial({ color: 0x0b1116, roughness: 0.08, metalness: 0.6, envMap: env, envMapIntensity: 1.25 }),
      steel: dusty(new THREE.MeshStandardMaterial({ color: 0x8f8d88, roughness: 0.42, metalness: 0.7, envMap: env, envMapIntensity: 0.9 }), 0.6), head: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 2.1) }), tail: this.tail,
      cloth: new THREE.MeshStandardMaterial({ color: 0xa8946c, roughness: 1 }), skin: new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.35, metalness: 0.1, envMap: env }),
    };
    const k = new Kit(), parts = (fn: (q: Kit) => void) => { const q = new Kit(); fn(q); const g = q.build(mats); this.body.add(g); this.loose.push(g); };
    this.wheelR = spec.radius;
    if (spec.id === 'ranger') this.ranger(k, parts); else if (spec.id === 'buggy') this.buggy(k, parts); else this.ironside(k, parts);
    this.body.add(k.build(mats));
    const tex = plate(num, spec.id !== 'ironside'), pm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    const spots: [number, number, number, number, number][] = spec.id === 'buggy' ? [[0, 1.735, -0.3, -Math.PI / 2, 0.62]] : spec.id === 'ranger' ? [[0.995, 0.93, 0.12, 0, 0.56], [-0.995, 0.93, 0.12, 1, 0.56], [0, 1.905, -0.15, -Math.PI / 2, 0.7]] : [[1.135, 1.3, 1.0, 0, 0.66], [-1.135, 1.3, 1.0, 1, 0.66]];
    for (const [x, y, z, r, s] of spots) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), pm); m.position.set(x, y, z); if (r < 0) { m.rotation.set(-Math.PI / 2, 0, Math.PI); } else m.rotation.y = r ? -Math.PI / 2 : Math.PI / 2; this.body.add(m); }

    const wg = wheelGeo(spec.radius, spec.id === 'ironside' ? 0.46 : spec.id === 'buggy' ? 0.36 : 0.33);
    this.tyres = new THREE.InstancedMesh(wg.tyre, dusty(new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.95 }), 0.42), 4);
    this.rims = new THREE.InstancedMesh(wg.rim, mats.steel, 4);
    for (const m of [this.tyres, this.rims]) { m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.6, 0.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, y, z] of this.exhaust) { const g = new THREE.ConeGeometry(0.1, 1, 9, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5); const m = new THREE.Mesh(g, fm); m.position.set(x, y, z); m.visible = false; this.flames.push(m); this.body.add(m); }
    this.root.add(this.body, this.tyres, this.rims);
  }

  private ranger(k: Kit, loose: (fn: (q: Kit) => void) => void) {
    const A = 1.4, r = 0.6;
    k.hull('paint', arched([[2.12, 0.6], [2.24, 0.82], [2.18, 1.1], [0.98, 1.2], [-0.78, 1.2], [-0.8, 1.17], [-2.26, 1.15], [-2.28, 0.62]], -2.24, 0.56, 0.5, [-A, A], r), 1.96, 0.05, (p) => { p.x *= 1 - 0.07 * Math.max(0, p.y - 0.9) * 2 - (p.z > 1.6 ? (p.z - 1.6) * 0.09 : 0); });
    k.box('dark', 0, 0.52, 0, 1.25, 0.26, 4.1);
    k.hull('glass', poly([[1.02, 1.17], [0.42, 1.76], [-0.6, 1.79], [-0.82, 1.17]]), 1.68, 0.04, (p) => { p.x *= 1 - 0.27 * (p.y - 1.17); });
    k.hull('paint', poly([[0.5, 1.755], [0.4, 1.86], [-0.6, 1.885], [-0.7, 1.775]]), 1.5, 0.04);
    k.both((s) => {
      k.bar('paint', [s * 0.84, 1.17, 1.02], [s * 0.7, 1.79, 0.42], 0.05); k.bar('paint', [s * 0.845, 1.17, 0.02], [s * 0.7, 1.82, -0.05], 0.05); k.bar('paint', [s * 0.84, 1.17, -0.84], [s * 0.7, 1.82, -0.62], 0.06);
      k.box('paint', s * 0.9, 1.24, -1.54, 0.11, 0.2, 1.42); k.box('dark', s * 0.985, 0.95, -0.42, 0.02, 0.5, 0.02); k.box('dark', s * 0.985, 0.95, 0.78, 0.02, 0.5, 0.02); k.box('steel', s * 0.995, 1.05, -0.2, 0.03, 0.04, 0.16);
      for (const z of [-A, A]) k.add('dark', new THREE.TorusGeometry(r + 0.03, 0.07, 7, 16, Math.PI), s * 0.94, 0.5, z, 0, Math.PI / 2, 0);
      k.bar('steel', [s * 1.04, 0.5, -0.72], [s * 1.04, 0.5, 0.72], 0.05); k.box('dark', s * 0.98, 1.27, 0.86, 0.22, 0.16, 0.08);
      k.add('head', new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16), s * 0.68, 0.94, 2.235, Math.PI / 2); k.add('steel', new THREE.TorusGeometry(0.145, 0.022, 6, 16), s * 0.68, 0.94, 2.25);
      k.box('tail', s * 0.84, 0.96, -2.285, 0.16, 0.26, 0.03); k.box('dark', s * 0.84, 0.36, -1.98, 0.3, 0.42, 0.025);
      this.exhaust.push([s * 0.52, 0.46, -2.3]); k.bar('steel', [s * 0.52, 0.46, -1.7], [s * 0.52, 0.46, -2.32], 0.06);
    });
    k.box('dark', 0, 1.168, -1.54, 1.66, 0.03, 1.36); k.box('paint', 0, 1.24, -2.22, 1.82, 0.2, 0.09); k.box('paint', 0, 1.24, -0.88, 1.8, 0.18, 0.08);
    k.box('dark', 0, 0.94, 2.21, 1.05, 0.24, 0.05); for (let i = -4; i <= 4; i++) k.box('steel', i * 0.11, 0.94, 2.24, 0.025, 0.2, 0.03);
    k.box('dark', 0, 0.6, -2.3, 1.8, 0.17, 0.14); k.box('dark', 0, 1.2, 1.55, 0.62, 0.06, 0.7); k.bar('dark', [-0.9, 1.15, 0.95], [-0.86, 1.95, 0.55], 0.045);
    k.bar('dark', [0.72, 1.3, -2.1], [0.78, 2.5, -2.35], 0.008, 5);
    loose((q) => { q.both((s) => { q.bar('steel', [s * 0.4, 0.45, 2.36], [s * 0.36, 1.2, 2.42], 0.045); q.bar('steel', [s * 0.78, 0.5, 2.3], [s * 0.7, 1.02, 2.38], 0.04); }); q.bar('steel', [-0.88, 0.52, 2.34], [0.88, 0.52, 2.34], 0.06); q.bar('steel', [-0.72, 0.98, 2.4], [0.72, 0.98, 2.4], 0.045); q.bar('steel', [-0.36, 1.2, 2.42], [0.36, 1.2, 2.42], 0.045); q.box('dark', 0, 0.62, 2.36, 0.5, 0.2, 0.2); });
    loose((q) => { q.bar('dark', [-0.66, 2.0, 0.28], [0.66, 2.0, 0.28], 0.03); for (const x of [-0.51, -0.17, 0.17, 0.51]) { q.add('dark', new THREE.CylinderGeometry(0.115, 0.09, 0.13, 12), x, 2.0, 0.3, Math.PI / 2); q.add('head', new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12), x, 2.0, 0.375, Math.PI / 2); } });
    loose((q) => { q.add('dark', new THREE.TorusGeometry(0.33, 0.135, 9, 20), 0.34, 1.35, -1.62, Math.PI / 2); q.add('steel', new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), 0.34, 1.35, -1.62); });
    loose((q) => { q.box('cloth', -0.42, 1.42, -1.3, 0.62, 0.48, 0.55, 0, 0.1); q.box('cloth', -0.48, 1.35, -1.88, 0.5, 0.36, 0.42, 0, -0.15); });
  }

  private buggy(k: Kit, loose: (fn: (q: Kit) => void) => void) {
    k.hull('paint', poly([[0.28, 0.5], [1.62, 0.52], [1.92, 0.66], [1.86, 0.78], [1.35, 0.93], [0.42, 1.06], [0.2, 0.98]]), 1.02, 0.05, (p) => { p.x *= 1 - Math.max(0, p.z - 0.4) * 0.24; });
    k.hull('paint', poly([[-1.05, 0.48], [0.5, 0.48], [0.4, 0.82], [-0.95, 0.88]]), 1.36, 0.06, (p) => { if (Math.abs(p.x) < 0.4) p.y = Math.min(p.y, 0.56); });
    k.box('dark', 0, 0.46, -0.1, 1.2, 0.1, 3.0);
    const P: Record<string, number[]> = { a: [0.5, 0.98, 0.62], b: [0.5, 1.68, 0.14], c: [0.5, 1.7, -0.72], d: [0.58, 0.9, -1.0], e: [0.42, 0.98, -1.72], f: [0.6, 0.62, -0.2] };
    k.both((s) => {
      const p = (n: string) => [P[n][0] * s, P[n][1], P[n][2]];
      for (const [i, j] of ['ab', 'bc', 'cd', 'ce', 'de', 'fb', 'fd', 'af']) k.bar('steel', p(i), p(j), 0.032);
      k.bar('dark', [s * 0.3, 0.62, 1.2], [s * 0.72, 0.5, 1.3], 0.035); k.bar('dark', [s * 0.3, 0.78, 1.15], [s * 0.72, 0.56, 1.25], 0.03); k.bar('dark', [s * 0.35, 0.6, -1.2], [s * 0.72, 0.5, -1.28], 0.045); k.bar('steel', [s * 0.45, 1.02, -1.05], [s * 0.7, 0.55, -1.25], 0.05);
      k.add('dark', new THREE.TorusGeometry(0.58, 0.035, 5, 12, Math.PI * 0.62), s * 0.81, 0.47, 1.28, 0, Math.PI / 2, 0); k.add('dark', new THREE.TorusGeometry(0.6, 0.035, 5, 12, Math.PI * 0.62), s * 0.81, 0.47, -1.28, 0, Math.PI / 2, 0);
      k.add('head', new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), s * 0.3, 0.9, 1.6, Math.PI / 2 - 0.2); k.box('tail', s * 0.4, 0.9, -1.78, 0.12, 0.1, 0.04);
      k.box('dark', s * 0.28, 0.72, -0.42, 0.44, 0.14, 0.5); k.box('dark', s * 0.28, 1.02, -0.68, 0.44, 0.66, 0.14, -0.2);
      k.bar('steel', [s * 0.24, 0.85, -1.5], [s * 0.34, 1.12, -1.95], 0.045); this.exhaust.push([s * 0.34, 1.12, -1.95]);
    });
    k.bar('steel', [-0.5, 1.68, 0.14], [0.5, 1.68, 0.14], 0.032); k.bar('steel', [-0.5, 1.7, -0.72], [0.5, 1.7, -0.72], 0.032); k.bar('steel', [-0.5, 0.98, 0.62], [0.5, 0.98, 0.62], 0.032); k.bar('steel', [-0.42, 0.98, -1.72], [0.42, 0.98, -1.72], 0.032);
    k.box('paint', 0, 1.715, -0.3, 0.96, 0.03, 0.84); k.box('dark', 0, 0.8, -1.3, 0.62, 0.42, 0.62); k.box('steel', 0, 1.06, -1.3, 0.34, 0.16, 0.44); k.add('dark', new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14), 0, 1.2, -1.3);
    // driver
    k.box('cloth', 0.28, 1.05, -0.48, 0.42, 0.52, 0.26, -0.12); k.add('skin', new THREE.SphereGeometry(0.155, 16, 12), 0.28, 1.45, -0.42); k.add('glass', new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 1.15, 0.7), 0.28, 1.46, -0.385);
    k.bar('cloth', [0.46, 1.18, -0.42], [0.4, 0.98, 0.18], 0.055); k.bar('cloth', [0.1, 1.18, -0.42], [0.18, 0.98, 0.18], 0.055); k.add('dark', new THREE.TorusGeometry(0.15, 0.02, 6, 16), 0.28, 1.0, 0.22, -0.4);
    k.bar('dark', [-0.42, 0.98, -1.7], [-0.46, 2.5, -1.95], 0.008, 5);
    loose((q) => { q.bar('steel', [-0.55, 0.52, 2.05], [0.55, 0.52, 2.05], 0.05); q.both((s) => { q.bar('steel', [s * 0.34, 0.5, 1.85], [s * 0.3, 0.86, 2.05], 0.04); }); q.bar('steel', [-0.3, 0.86, 2.05], [0.3, 0.86, 2.05], 0.04); });
    loose((q) => { q.bar('dark', [-0.4, 1.8, 0.1], [0.4, 1.8, 0.1], 0.025); for (const x of [-0.33, 0, 0.33]) { q.add('dark', new THREE.CylinderGeometry(0.1, 0.08, 0.11, 12), x, 1.82, 0.12, Math.PI / 2); q.add('head', new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12), x, 1.82, 0.185, Math.PI / 2); } });
    loose((q) => { q.box('cloth', 0, 1.02, 0.98, 0.5, 0.18, 0.4, 0.13); });
  }

  private ironside(k: Kit, loose: (fn: (q: Kit) => void) => void) {
    const A = 1.6, r = 0.75;
    k.hull('paint', arched([[2.5, 0.72], [2.56, 1.0], [2.5, 1.42], [1.72, 1.55], [0.35, 1.56], [0.3, 1.2], [-2.55, 1.2], [-2.58, 0.76]], -2.54, 0.7, 0.62, [-A, A], r), 2.22, 0.06);
    k.box('dark', 0, 0.64, 0, 1.4, 0.32, 4.9);
    k.hull('glass', poly([[1.68, 1.5], [1.36, 2.12], [0.42, 2.14], [0.36, 1.5]]), 1.96, 0.05, (p) => { p.x *= 1 - 0.12 * (p.y - 1.5); });
    k.hull('paint', poly([[1.5, 2.1], [1.32, 2.26], [0.4, 2.28], [0.3, 2.1]]), 1.96, 0.05);
    k.both((s) => {
      k.bar('paint', [s * 0.98, 1.5, 1.68], [s * 0.92, 2.14, 1.36], 0.06); k.bar('paint', [s * 0.98, 1.5, 0.78], [s * 0.92, 2.14, 0.8], 0.05); k.box('paint', s * 0.95, 1.8, 0.36, 0.09, 0.66, 0.12);
      for (const z of [-A, A]) k.add('dark', new THREE.TorusGeometry(r + 0.03, 0.085, 7, 16, Math.PI), s * 1.07, 0.62, z, 0, Math.PI / 2, 0);
      k.box('steel', s * 1.13, 1.0, 0.86, 0.05, 0.5, 0.9); for (let i = 0; i < 4; i++) k.box('dark', s * 1.16, 0.84 + (i % 2) * 0.32, 0.5 + (i >> 1) * 0.72, 0.02, 0.06, 0.06);
      k.bar('steel', [s * 0.92, 1.2, 0.08], [s * 0.92, 2.72, 0.02], 0.08, 10); k.add('dark', new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10), s * 0.92, 1.75, 0.06); this.exhaust.push([s * 0.55, 0.58, -2.6]);
      k.add('head', new THREE.CylinderGeometry(0.15, 0.15, 0.05, 16), s * 0.84, 1.18, 2.56, Math.PI / 2); k.box('tail', s * 0.98, 0.98, -2.6, 0.15, 0.24, 0.03); k.add('steel', new THREE.CylinderGeometry(0.24, 0.24, 1.0, 14), s * 1.0, 0.62, -0.05, Math.PI / 2); k.box('dark', s * 1.24, 1.75, 1.5, 0.1, 0.32, 0.18);
    });
    k.box('dark', 0, 1.18, 2.55, 1.2, 0.36, 0.05); for (let i = -5; i <= 5; i++) k.box('steel', i * 0.11, 1.18, 2.58, 0.035, 0.32, 0.03);
    k.hull('cloth', (() => { const s = new THREE.Shape(); s.moveTo(-2.45, 1.2); s.lineTo(0.12, 1.2); s.lineTo(0.1, 2.05); s.quadraticCurveTo(0.05, 2.3, -0.2, 2.34); s.lineTo(-2.25, 2.3); s.quadraticCurveTo(-2.46, 2.24, -2.46, 2.0); return s; })(), 2.06, 0.13);
    for (const z of [-2.1, -1.35, -0.6]) k.box('dark', 0, 1.78, z, 2.1, 1.16, 0.06);
    loose((q) => { q.hull('steel', poly([[2.62, 0.42], [3.02, 0.34], [2.86, 0.78], [2.8, 1.12], [2.66, 1.12]]), 2.3, 0.03, (p) => { p.z += 0.34 * (1 - Math.abs(p.x) / 1.15); }); q.both((s) => q.bar('dark', [s * 0.6, 0.6, 2.3], [s * 0.6, 0.72, 2.75], 0.07)); });
    loose((q) => { q.bar('dark', [-0.8, 2.36, 1.2], [0.8, 2.36, 1.2], 0.035); for (const x of [-0.6, -0.2, 0.2, 0.6]) { q.add('dark', new THREE.CylinderGeometry(0.13, 0.1, 0.15, 12), x, 2.38, 1.24, Math.PI / 2); q.add('head', new THREE.CylinderGeometry(0.108, 0.108, 0.02, 12), x, 2.38, 1.325, Math.PI / 2); } });
    loose((q) => { q.add('dark', new THREE.TorusGeometry(0.42, 0.17, 9, 20), 0, 1.62, -2.7); q.add('steel', new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12), 0, 1.62, -2.7, Math.PI / 2); });
  }

  private static m = new THREE.Matrix4();
  private static q = new THREE.Quaternion();
  private static e = new THREE.Euler();
  private static p = new THREE.Vector3();
  private static one = new THREE.Vector3(1, 1, 1);
  update(car: Vehicle, dt: number, brake: boolean) {
    this.root.position.copy(car.pos).addScaledVector(car.up, -this.spec.comH);
    this.root.quaternion.copy(car.q);
    // sprung mass leans against the forces the driver feels
    const lat = car.w.y * car.speed, ac = (car.throttle > 0 ? car.throttle * 5 : 0) + (car.boost ? 5 : 0) - car.brake * 9;
    this.lean.r = damp(this.lean.r, THREE.MathUtils.clamp(lat * 0.0034, -0.075, 0.075), 7, dt); this.lean.p = damp(this.lean.p, THREE.MathUtils.clamp(-ac * 0.004, -0.05, 0.05), 6, dt);
    this.body.rotation.set(this.lean.p, 0, this.lean.r);
    const { m, q, e, p, one } = VehicleView;
    car.wheels.forEach((w, i) => {
      p.set(w.x, this.wheelR - 0.115 + Math.min(w.comp, 0.34), w.z);
      if (!w.contact) p.y -= 0.12;
      q.setFromEuler(e.set(w.spin, w.front ? car.steerAngle * 1.25 : 0, 0, 'YXZ'));
      m.compose(p, q, one);
      this.tyres.setMatrixAt(i, m); this.rims.setMatrixAt(i, m);
    });
    this.tyres.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = true;
    this.tail.color.setRGB(brake ? 6 : 0.55, brake ? 0.35 : 0.04, brake ? 0.12 : 0.02);
    this.flame = damp(this.flame, car.boost ? 1 : 0, 14, dt);
    for (const f of this.flames) { f.visible = this.flame > 0.03; f.scale.set(1 + Math.random() * 0.4, 1 + Math.random() * 0.4, this.flame * (0.7 + Math.random() * 0.75)); }
  }
}
