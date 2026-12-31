// Static dressing of the run: destructibles, boulders, canyon walls, mesas, beacon gates
// and the Last Portal arch.
import * as THREE from 'three';
import { clamp, mix } from '../bison/gait';
import type { Rock } from './herd';
import type { Props } from './props';
import { G, rng, vn } from './shared';
import { FINISH, RIVER, rockGeometry, type World } from './world';

export interface Gate { z: number; d: number; x: number; y: number; w: number; hit: boolean; missed: boolean; group: THREE.Group; beam: THREE.Mesh }
export const GATES: [number, number][] = [[250, -12], [505, 8], [745, 16], [990, -6], [1225, 9], [1500, -11], [1735, -9], [1985, 7], [2235, -8], [2470, 5], [2745, -12], [3010, 14]];

export function layProps(world: World, props: Props) {
  const R = rng(4242), at = (z: number, d: number) => world.center(z) + d, H = (z: number) => world.heading(z);
  const add = (t: Parameters<Props['add']>[0], z: number, d: number, yaw = 0, w = 0) => { if (world.waterDepth(at(z, d), z) < 0.02) props.add(t, at(z, d), z, H(z) + yaw, R() * 99, w); };
  const fence = (z: number, a: number, b: number) => { for (let d = a; d <= b; d += 3.05) add('fence', z + 1.5 * vn(d / 9, z), d); };
  // Act 1 - ranch country the herd runs straight through.
  fence(322, 3, 56); fence(655, -14, 54); fence(150, 34, 60); for (let z = 30; z < 880; z += 46) add('pole', z, -world.half(z) * 0.74 + 3 * vn(z, 3), Math.PI / 2);
  add('pump', 196, -36, 0.3); add('tower', 446, 25, 0.2); add('shack', 474, -31, 0.25); add('wagon', 458, -20, 0.9); add('crates', 487, -21, 0.3); add('barrels', 470, -15); add('sign', 120, -24, 0.1); add('shack', 612, 36, -0.4); add('wagon', 630, 20, -0.5);
  for (const [z, d] of [[232, -20], [246, -4], [262, 22], [283, -27], [298, 9], [402, -9], [560, -18], [700, 5], [716, -22], [790, 24], [812, -10]]) add('bales', z, d, R() * 3); add('logs', 382, 18, 0.1); add('logs', 520, 34, -0.2); add('logs', 838, 12, 0.15);
  // Act 2 - the camp nobody had time to pack.
  add('logs', 1022, -8, 0.1); add('logs', 1108, 12, -0.15); add('logs', 1246, -14, 0.1); add('logs', 1604, 4, 0.1); add('logs', 1668, -13, -0.1); fence(1182, -24, 24);
  add('tower', 1462, 19, 0.1); add('shack', 1478, -22, 0.35); add('shack', 1512, 23, -0.3); add('wagon', 1452, -9, 0.4); add('wagon', 1530, 8, -0.7); for (const [z, d] of [[1440, 6], [1470, -3], [1494, 12], [1540, -16], [1560, 15]]) add('crates', z, d, R() * 3); for (const [z, d] of [[1448, 13], [1485, -13], [1520, -2], [1552, 3]]) add('barrels', z, d, R() * 3); add('sign', 948, -18); add('pump', 1575, -24, 0.4);
  // Act 3 - gorge barricades, broken by whatever runs into them first.
  for (const [z, d, y] of [[1902, -9, 0.1], [1960, 10, -0.1], [2064, -4, 0.05], [2158, 11, 0.2], [2212, -13, -0.2], [2292, 3, 0], [2372, -9, 0.1], [2424, 11, -0.1]]) add('barricade', z, d, y); for (const [z, d] of [[1932, 13], [2020, -14], [2090, 14], [2185, -7], [2262, 14], [2335, 13], [2402, -14]]) add(R() < 0.5 ? 'crates' : 'barrels', z, d, R() * 3); add('tower', 2136, -15, 0); add('logs', 2255, -4, 0.1); add('logs', 2496, 6, 0.1);
  // Act 4 - last ranch before the portal.
  fence(2706, -34, 34); fence(2934, -36, 36); add('shack', 2650, 30, 0.2); add('pump', 2668, -32, 0.3); add('tower', 2866, 27, 0.1); add('shack', 2884, -30, -0.2); add('wagon', 2850, 12, 0.5); add('sign', 3100, -15); for (const [z, d] of [[2632, 6], [2688, -18], [2772, 20], [2826, -7], [2908, 16], [2990, -20], [3044, 2], [3126, 14]]) add('bales', z, d, R() * 3); for (const [z, d] of [[2740, 8], [2964, -8], [3150, -6]]) add('logs', z, d, 0.1); fence(3215, -20, 20);
  for (let i = 0; i < 132; i++) { const z = 40 + R() * 3160, s = R() < 0.5 ? -1 : 1, W = world.half(z, s), d = s * W * (0.70 + R() * 0.42); if (Math.abs(z - RIVER) > 26) add('tree', z, d); }
  props.commit();
}

export function layRocks(world: World, scene: THREE.Object3D): Rock[] {
  const R = rng(99), out: Rock[] = [], geo = ([[3, 'boulder'], [8, 'boulder'], [15, 'butte'], [21, 'butte'], [34, 'slab']] as const).map(([s, k]) => rockGeometry(s, k, world.fast ? 1 : 2)), lists: THREE.Matrix4[][] = geo.map(() => []);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), put = (k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt = 0.2) => { q.setFromEuler(e.set((R() - 0.5) * tilt, R() * 6.28, (R() - 0.5) * tilt)); lists[k].push(M.clone().compose(new THREE.Vector3(x, y, z), q.clone(), new THREE.Vector3(sx, sy, sz))); };
  const solid = (z: number, d: number, r: number, h = r * 0.9) => { const x = world.center(z) + d; out.push({ x, z, r, h }); put(R() < 0.5 ? 0 : 1, x, world.height(x, z) + h * 0.32, z, r * 1.12, h, r * 1.12); for (let i = 0; i < 3; i++) { const a = R() * 6.28, q2 = r * (0.18 + R() * 0.2), X = x + Math.cos(a) * r * 1.35, Z = z + Math.sin(a) * r * 1.35; put(0, X, world.height(X, Z) + q2 * 0.2, Z, q2, q2 * 0.7, q2, 1); } };
  // Obstacles on the line. The herd splits around these, so do you.
  for (const [z, d, r] of [[360, -6, 1.5], [590, 4, 1.7], [775, -30, 2.2], [885, -4, 1.8], [1048, 15, 1.7], [1145, -15, 1.9], [1268, 3, 1.5], [1405, -4, 1.7], [1632, 14, 2.0], [1700, 2, 1.7], [1880, 11, 1.8], [2002, 0, 1.6], [2115, 5, 1.7], [2232, 9, 1.5], [2318, -12, 1.8], [2452, -6, 1.7], [2600, -14, 2.0], [2726, 26, 2.3], [2815, 9, 1.8], [3030, -10, 1.9], [3178, 6, 1.6]]) solid(z, d, r);
  // Talus and outcrops along the walls.
  for (let i = 0; i < 260; i++) { const z = -60 + R() * 3480, s = R() < 0.5 ? -1 : 1, W = world.half(z, s), d = s * (W + 1 + R() * R() * 26), x = world.center(z) + d, r = 0.5 + R() * R() * 3.4; if (Math.abs(z - RIVER) < 26 && R() < 0.6) continue; put(R() < 0.5 ? 0 : 1, x, world.height(x, z) + r * 0.15, z, r * 1.2, r * (0.6 + R() * 0.5), r * 1.2, 0.8); if (Math.abs(d) < W + 6 && r > 1.2) out.push({ x, z, r: r * 1.05, h: r }); }
  // Pillars and fins that give the gorge its skyline.
  for (let i = 0; i < 120; i++) { const z = 860 + R() * 2560, s = i % 2 ? 1 : -1, W = world.half(z, s); if (Math.abs(z - RIVER) < 60 || (s > 0 && z > 1610 && z < 1850)) continue; const d = s * (W + 9 + R() * 34), x = world.center(z) + d, h = 8 + R() * 20, r = 4 + R() * 7; put(2 + (i % 3), x, world.height(x, z) + h * 0.62, z, r, h, r * (0.7 + R() * 0.7), 0.05); }
  // Mesas on the horizon.
  for (let i = 0; i < 46; i++) { const z = -500 + R() * 5000, s = i % 2 ? 1 : -1, d = s * (250 + R() * 520), r = 45 + R() * 110, h = 38 + R() * 80; put(2 + (i % 3), world.center(clamp(z, 0, FINISH)) + d, h * 0.72 - 6, z, r, h, r * (0.6 + R() * 0.8), 0.02); }
  geo.forEach((g, i) => { const m = new THREE.InstancedMesh(g, world.rockMaterial, lists[i].length); lists[i].forEach((a, k) => m.setMatrixAt(k, a)); m.castShadow = i < 2; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = i < 2 ? 8 : 58; scene.add(m); });
  return out;
}

/** The Last Portal: a natural sandstone arch over the finish. */
export function portal(world: World) {
  const seg = 72, ring = 26, p: number[] = [], idx: number[] = [], Rx = 21, Ry = 20;
  for (let i = 0; i <= seg; i++) { const a = mix(-0.18, Math.PI + 0.18, i / seg), nx = Math.cos(a), ny = Math.sin(a), thick = mix(9.5, 5.2, Math.pow(Math.max(0, ny), 0.8));
    for (let j = 0; j <= ring; j++) { const b = (j / ring) * Math.PI * 2, r = thick * (1 + 0.17 * vn(i * 0.23, Math.cos(b) * 1.4 + 5) + 0.11 * vn(i * 0.6 + Math.sin(b) * 2, Math.cos(b) * 3)), c = Math.cos(b), s = Math.sin(b), sq = 1 / Math.pow(Math.abs(c) ** 4 + Math.abs(s) ** 4, 0.25), rr = mix(1, sq, 0.55) * r; const y = ny * (Ry + c * rr) - 3; p.push(nx * (Rx + c * rr), y + 0.5 * Math.round(y / 2.4) * 0.12, s * rr * 0.72); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, world.rockMaterial); (m.material as THREE.Material).side = THREE.DoubleSide; m.position.set(world.center(FINISH), world.height(world.center(FINISH), FINISH), FINISH); m.rotation.y = world.heading(FINISH); m.castShadow = m.receiveShadow = true;
  const group = new THREE.Group(); group.add(m);
  // Timber finish line slung underneath.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const k = c.getContext('2d')!; k.fillStyle = '#e6d9bd'; k.fillRect(0, 0, 1024, 128); k.fillStyle = '#18130e'; for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { k.fillRect(i * 12, j * 64, 12, 64); k.fillRect(1024 - 192 + i * 12, j * 64, 12, 64); } k.font = '900 92px "Saira Condensed", Impact, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('LAST PORTAL', 512, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const banner = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.6, 24, 1), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 })); banner.position.copy(m.position).add(new THREE.Vector3(0, 10.4, -3)); banner.rotation.y = m.rotation.y + Math.PI; banner.name = 'banner'; (banner.material as THREE.Material).side = THREE.FrontSide; const back = new THREE.Mesh(banner.geometry, banner.material); back.rotation.y = Math.PI; banner.add(back); group.add(banner); return group;
}

export function makeGates(world: World, scene: THREE.Object3D): Gate[] {
  const pole = new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8).translate(0, 2.2, 0), flag = new THREE.PlaneGeometry(0.9, 2.6, 4, 8).translate(0.5, 2.9, 0), wood = new THREE.MeshStandardMaterial({ color: 0x2a241d, roughness: 0.8 }), cloth = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a08, emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 3.6, 0.9) }), ball = new THREE.SphereGeometry(0.13, 10, 8);
  cloth.onBeforeCompile = (sh) => { sh.uniforms.uTime = G.uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += sin(position.x * 5. - uTime * 7. + position.y * 1.7) * .16 * position.x;'); };
  return GATES.map(([z, d]) => {
    const x = world.center(z) + d, w = 6.2, group = new THREE.Group(), y = world.height(x, z), beam = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 15).translate(0, 7.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uC: { value: new THREE.Color(1, 0.42, 0.08) }, uA: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; uniform float uTime, uA; uniform vec3 uC; void main(){ float e = pow(abs(vUv.x * 2. - 1.), 14.), v = pow(1. - vUv.y, 1.6); float ch = smoothstep(.06, .0, abs(fract((vUv.y * 5. - abs(vUv.x - .5) * 1.1) - uTime * .7) - .5) - .07) * smoothstep(.36, .0, vUv.y) * step(.02, vUv.y); gl_FragColor = vec4(uC * (e * 2.2 * v + ch * .16 + v * .05) * uA, 1.); }' }));
    for (const s of [-1, 1]) { const p = new THREE.Mesh(pole, wood), f = new THREE.Mesh(flag, cloth), l = new THREE.Mesh(ball, lamp), px = s * w, wx = x + px * Math.cos(world.heading(z)), wz = z - px * Math.sin(world.heading(z)), dy = world.height(wx, wz) - y; p.position.set(px, dy, 0); f.position.set(px, dy, 0); l.position.set(px, dy + 4.45, 0); p.castShadow = true; group.add(p, f, l); }
    group.add(beam); group.position.set(x, y, z); group.rotation.y = world.heading(z); scene.add(group); return { z, d, x, y, w, hit: false, missed: false, group, beam };
  });
}
