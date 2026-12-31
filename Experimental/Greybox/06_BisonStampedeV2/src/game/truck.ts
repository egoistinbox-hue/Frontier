// Procedural raid truck. One merged body mesh per vehicle (so impacts can dent it) and
// shared instanced wheels, arms and coil-overs driven by the suspension.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vn } from './shared';

export const WHEEL_R = 0.47, TRACK = 0.93, BASE_F = 1.45, BASE_R = -1.42;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

class Builder {
  parts: THREE.BufferGeometry[] = [];
  add(g0: THREE.BufferGeometry, color: number, rough = 0.6, metal = 0, glow = 0) {
    const g = g0.index ? g0.toNonIndexed() : g0; g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3), m = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; m[i * 3] = rough; m[i * 3 + 1] = metal; m[i * 3 + 2] = glow; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 3)); this.parts.push(g); return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, rough = 0.6, metal = 0, glow = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color, rough, metal, glow); }
  tube(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number, rough = 0.4, metal = 0.6) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return this.add(g, color, rough, metal); }
  /** Side-profile polygon [z, y] swept across the car. */
  prism(pts: [number, number][] | THREE.Shape, width: number, color: number, rough = 0.6, metal = 0, x = 0, bevel = 0.035, glow = 0) {
    const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 14, steps: 1 });
    return this.add(g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0), color, rough, metal, glow);
  }
  disc(r: number, d: number, x: number, y: number, z: number, color: number, glow: number, rough = 0.3) { return this.add(new THREE.CylinderGeometry(r, r, d, 14).rotateX(Math.PI / 2).translate(x, y, z), color, rough, 0.1, glow); }
  build() { return mergeGeometries(this.parts)!; }
}

export function wheelGeometry() {
  const b = new Builder(), R = WHEEL_R, W = 0.33, pr: THREE.Vector2[] = [];
  for (const [r, w] of [[0.26, -0.40], [0.36, -0.49], [0.43, -0.48], [0.455, -0.36], [0.462, 0], [0.455, 0.36], [0.43, 0.48], [0.36, 0.49], [0.26, 0.40]]) pr.push(new THREE.Vector2(r, w * W));
  b.add(new THREE.LatheGeometry(pr, 28).rotateZ(Math.PI / 2), 0x15130f, 0.95);
  for (let i = 0; i < 22; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? 0.5 : 0)) / 22 * Math.PI * 2; b.add(new THREE.BoxGeometry(W * 0.46, 0.045, 0.062).rotateY(s * 0.32).translate(s * W * 0.25, R - 0.006, 0).rotateX(a), 0x1a1712, 0.98); }
  b.add(new THREE.CylinderGeometry(0.265, 0.265, W * 0.76, 20, 1, true).rotateZ(Math.PI / 2), 0x2a2c30, 0.5, 0.7);
  for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.262, 0.018, 6, 24).rotateY(Math.PI / 2).translate(s * W * 0.39, 0, 0), 0xb9b4a8, 0.35, 0.9); for (let i = 0; i < 6; i++) b.add(new THREE.BoxGeometry(0.035, 0.235, 0.062).translate(0, 0.14, 0).rotateX((i / 6) * Math.PI * 2).translate(s * W * 0.30, 0, 0), 0xa09a8c, 0.4, 0.85); b.add(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 10).rotateZ(Math.PI / 2).translate(s * W * 0.33, 0, 0), 0x3a3b3e, 0.4, 0.8); }
  return b.build();
}

export interface Livery { paint: number; accent: number; number: string }
export function truckGeometry(l: Livery) {
  const b = new Builder(), dark = 0x1b1c1e, steel = 0x3a3c40, P = l.paint, A = l.accent;
  // Belly, frame rails and skid plates.
  b.prism([[-2.0, 0.50], [1.75, 0.46], [2.22, 0.72], [2.1, 0.80], [-2.12, 0.80]], 1.06, dark, 0.7, 0.5); b.box(0.12, 0.13, 3.9, 0.46, 0.55, 0, steel, 0.5, 0.7); b.box(0.12, 0.13, 3.9, -0.46, 0.55, 0, steel, 0.5, 0.7);
  // Main tub with wheel arches cut out of the side profile.
  const s = new THREE.Shape(); s.moveTo(2.16, 0.80); s.lineTo(2.20, 0.98); s.quadraticCurveTo(2.16, 1.09, 1.98, 1.12); s.lineTo(0.96, 1.25); s.lineTo(-0.80, 1.27); s.lineTo(-2.04, 1.21); s.quadraticCurveTo(-2.18, 1.18, -2.17, 1.02); s.lineTo(-2.10, 0.74);
  s.lineTo(BASE_R - 0.60, 0.70); s.absarc(BASE_R, 0.52, 0.62, Math.PI * 0.92, Math.PI * 0.08, true); s.lineTo(-0.7, 0.60); s.lineTo(0.75, 0.60); s.absarc(BASE_F, 0.52, 0.62, Math.PI * 0.92, Math.PI * 0.10, true); s.closePath();
  b.prism(s, 1.50, P, 0.34, 0.25, 0, 0.05);
  b.prism([[2.06, 1.115], [0.98, 1.262], [0.98, 1.285], [2.02, 1.145]], 0.46, A, 0.4, 0.15, 0, 0.01); b.prism([[1.55, 1.18], [1.0, 1.26], [1.02, 1.37], [1.42, 1.29]], 0.40, dark, 0.5, 0.3);
  // Flared fenders.
  for (const [z, sx] of [[BASE_F, 1], [BASE_F, -1], [BASE_R, 1], [BASE_R, -1]] as const) {
    const f = new THREE.Shape(); const a0 = z > 0 ? 0.42 : 0.62, a1 = z > 0 ? 2.5 : 2.30; f.absarc(0, 0, 0.72, a0, a1, false); f.absarc(0, 0, 0.665, a1, a0, true); f.closePath();
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.36, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 1, curveSegments: 16 }).translate(0, 0, -0.18).rotateY(-Math.PI / 2).translate(sx * 0.885, 0.52, z);
    b.add(g, P, 0.36, 0.25); b.box(0.30, 0.30, 0.022, sx * 0.92, 0.70, z - 0.625, dark, 0.95, 0, 0, 0.30);
  }
  // Cabin glass, pillars and roof.
  b.prism([[0.94, 1.23], [0.36, 1.71], [-0.70, 1.735], [-0.86, 1.25]], 1.30, 0x0b1116, 0.06, 0.85, 0, 0.03);
  for (const x of [-1, 1]) {
    b.tube(V(x * 0.67, 1.23, 0.96), V(x * 0.64, 1.735, 0.35), 0.032, dark); b.tube(V(x * 0.64, 1.735, 0.35), V(x * 0.64, 1.76, -0.72), 0.032, dark); b.tube(V(x * 0.67, 1.25, -0.10), V(x * 0.64, 1.75, -0.12), 0.030, dark);
    b.tube(V(x * 0.64, 1.76, -0.72), V(x * 0.70, 1.22, -1.98), 0.036, dark); b.tube(V(x * 0.64, 1.76, -0.72), V(x * 0.68, 1.24, -0.88), 0.032, dark); b.tube(V(x * 0.70, 1.52, -1.28), V(-x * 0.10, 1.24, -1.96), 0.022, dark);
    b.tube(V(x * 0.86, 0.56, 0.78), V(x * 0.86, 0.56, -0.74), 0.045, steel, 0.4, 0.8); b.tube(V(x * 0.60, 0.60, 0.5), V(x * 0.86, 0.56, 0.5), 0.03, steel); b.tube(V(x * 0.60, 0.60, -0.5), V(x * 0.86, 0.56, -0.5), 0.03, steel);
    // Door panel, seams, mirror, snorkel, exhaust.
    b.box(0.02, 0.44, 0.92, x * 0.762, 0.96, 0.10, A, 0.42, 0.15); b.box(0.024, 0.46, 0.012, x * 0.764, 0.96, 0.57, dark); b.box(0.024, 0.46, 0.012, x * 0.764, 0.96, -0.37, dark); b.box(0.05, 0.03, 0.14, x * 0.775, 1.12, -0.22, dark, 0.4, 0.6);
    b.box(0.14, 0.12, 0.06, x * 0.86, 1.36, 0.72, dark, 0.4, 0.4); b.tube(V(x * 0.70, 1.27, 0.74), V(x * 0.82, 1.35, 0.73), 0.014, dark);
    b.box(0.20, 0.14, 0.06, x * 0.56, 0.96, 2.185, 0x101214, 0.3, 0.6); b.disc(0.062, 0.05, x * 0.605, 0.965, 2.215, 0xfff1cf, 5.5); b.disc(0.05, 0.05, x * 0.49, 0.96, 2.215, 0xfff1cf, 3.0);
    b.box(0.11, 0.20, 0.05, x * 0.64, 1.03, -2.245, 0xff1606, 0.4, 0, 4.2); b.box(0.05, 0.20, 0.05, x * 0.55, 1.03, -2.243, 0xffa030, 0.4, 0, 1.4); b.box(0.20, 0.24, 0.03, x * 0.60, 1.03, -2.232, dark, 0.6, 0.2); b.tube(V(x * 0.74, 0.62, -2.05), V(x * 0.74, 0.70, -2.36), 0.034, dark);
    b.tube(V(x * 0.32, 0.66, -1.9), V(x * 0.32, 0.70, -2.26), 0.05, 0x8a8478, 0.35, 0.9);
    b.box(0.34, 0.40, 0.20, x * 0.44, 1.42, -1.88, x > 0 ? 0xa3301b : 0x4c5230, 0.55, 0.2); b.box(0.12, 0.05, 0.08, x * 0.44, 1.65, -1.88, dark);
  }
  b.tube(V(0.74, 1.22, 1.05), V(0.74, 1.80, 0.52), 0.045, dark, 0.7, 0.1); b.box(0.11, 0.12, 0.12, 0.74, 1.86, 0.52, dark, 0.8);
  b.prism([[0.40, 1.72], [0.30, 1.785], [-0.72, 1.805], [-0.80, 1.745]], 1.30, P, 0.34, 0.25, 0, 0.022); b.box(0.36, 0.012, 0.96, 0, 1.822, -0.22, A, 0.4, 0.1);
  for (const z of [-0.72, -1.28]) b.tube(V(-0.66, z < -1 ? 1.52 : 1.76, z), V(0.66, z < -1 ? 1.52 : 1.76, z), 0.034, dark); b.tube(V(-0.70, 1.22, -1.98), V(0.70, 1.22, -1.98), 0.034, dark);
  // Light bar, bull bar, winch, bash plate.
  b.box(1.12, 0.10, 0.10, 0, 1.885, 0.24, dark, 0.5, 0.5); for (let i = 0; i < 6; i++) b.disc(0.045, 0.03, -0.45 + i * 0.18, 1.885, 0.30, 0xfff4da, 7.5);
  b.tube(V(-0.78, 0.74, 2.30), V(0.78, 0.74, 2.30), 0.042, dark); b.tube(V(-0.46, 1.10, 2.32), V(0.46, 1.10, 2.32), 0.036, dark);
  for (const x of [-1, 1]) { b.tube(V(x * 0.46, 0.60, 2.28), V(x * 0.46, 1.10, 2.32), 0.036, dark); b.tube(V(x * 0.78, 0.74, 2.30), V(x * 0.80, 0.80, 1.98), 0.036, dark); b.tube(V(x * 0.46, 0.74, 2.30), V(x * 0.42, 0.66, 1.9), 0.036, dark); b.disc(0.07, 0.06, x * 0.24, 0.92, 2.31, 0xffc864, 3.2); }
  b.box(0.88, 0.30, 0.03, 0, 1.02, -2.232, dark, 0.55, 0.3); b.box(0.70, 0.10, 0.02, 0, 1.075, -2.252, A, 0.5, 0.1); b.box(0.34, 0.10, 0.02, 0, 0.94, -2.252, 0xd9d2c2, 0.6); b.tube(V(-0.82, 0.70, -2.36), V(0.82, 0.70, -2.36), 0.042, dark); b.box(0.9, 0.16, 0.05, 0, 0.70, -2.30, steel, 0.5, 0.6); b.box(0.12, 0.16, 0.12, 0, 0.60, -2.36, 0x8b8272, 0.4, 0.8);
  b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10).rotateZ(Math.PI / 2).translate(0, 0.68, 2.22), 0x8b8272, 0.5, 0.8);
  b.box(1.36, 0.02, 1.1, 0, 1.262, -1.46, 0x131313, 0.9); b.box(0.30, 0.22, 0.36, -0.40, 1.40, -1.18, 0x59606a, 0.45, 0.6); b.box(0.34, 0.16, 0.30, 0.42, 1.36, -1.20, 0x22252a, 0.6, 0.2);
  return b.build();
}
export const springGeometry = () => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2 * 6; pts.push(V(Math.cos(a), i / 90 - 0.5, Math.sin(a))); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.17, 5); };

export function truckMaterial() {
  const uDirt = { value: 0.25 }, m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.15 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDirt = uDirt;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vM; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aMat; vL = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vM; varying vec3 vL; uniform float uDirt; float dirtA;
      float dh(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i), dh(i+vec3(1,0,0)), f.x), mix(dh(i+vec3(0,1,0)), dh(i+vec3(1,1,0)), f.x), f.y), mix(mix(dh(i+vec3(0,0,1)), dh(i+vec3(1,0,1)), f.x), mix(dh(i+vec3(0,1,1)), dh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ float n = dn(vL * 7.) * .6 + dn(vL * 21.) * .4; dirtA = clamp(uDirt * (1.5 - vL.y * .72) + (n - .5) * .7 * uDirt, 0., .86) * (1. - step(.5, vM.z)); dirtA = max(dirtA, .22 * uDirt * n); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .21, .125) * (.75 + .5 * n), dirtA); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vM.x, .97, dirtA);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y * (1. - dirtA);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vM.z;');
  };
  m.customProgramCacheKey = () => 'truck'; return { material: m, uDirt };
}

export function numberTexture(l: Livery) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d')!; k.fillStyle = '#efe6d3'; k.beginPath(); k.arc(64, 64, 58, 0, 7); k.fill(); k.lineWidth = 6; k.strokeStyle = '#16130f'; k.stroke();
  k.fillStyle = '#16130f'; k.font = '900 74px "Saira Condensed", Impact, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(l.number, 64, 69); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Push body panels in around a local impact point. */
export function dent(g: THREE.BufferGeometry, px: number, py: number, pz: number, dx: number, dy: number, dz: number, amount: number) {
  const p = g.attributes.position, n = g.attributes.normal, R = 0.62 + amount * 0.8;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x - px, (y - py) * 1.1, z - pz); if (d > R) continue;
    const w = (1 - d / R) ** 2 * amount, j = 0.5 + 0.9 * Math.abs(vn(x * 6.3 + z * 4.1, y * 7.7 + z * 2));
    p.setXYZ(i, x + dx * w * j, y + dy * w * j, z + dz * w * j); n.setXYZ(i, n.getX(i) + vn(x * 11, z * 11) * w * 1.6, n.getY(i) + vn(y * 13, x * 9) * w * 1.6, n.getZ(i) + vn(z * 12, y * 10) * w * 1.6);
  }
  p.needsUpdate = true; n.needsUpdate = true;
}
