import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BH, BW, type Column, type Level } from '../sim/level';
import { Rng, lerp, smooth } from '../sim/rng';
import { groundUniforms } from './terrain';

// Low-poly scenery. Each kind is one instanced draw; buildings are the same chunks the
// destruction solver moves, so a collapse needs no swap to a "broken" model.

const flat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
type Col = number | ((x: number, y: number, z: number) => T.Color);
const tmp = new T.Color();

function paint(g: T.BufferGeometry, c: Col, jitter = 0, rng?: Rng): T.BufferGeometry {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const q = typeof c === 'number' ? tmp.set(c) : tmp.copy(c(x, y, z)), k = 1 + (rng ? (rng.f() - 0.5) * jitter : 0);
    for (let j = 0; j < 3; j++) (out[(i + j) * 3] = q.r * k), (out[(i + j) * 3 + 1] = q.g * k), (out[(i + j) * 3 + 2] = q.b * k);
  }
  g.setAttribute('color', new T.BufferAttribute(out, 3));
  return g;
}
const merge = (l: T.BufferGeometry[]) => {
  const g = mergeGeometries(l)!;
  g.computeVertexNormals();
  l.forEach((x) => x.dispose());
  return g;
};
function lump(rng: Rng, detail = 1, amp = 0.22) {
  const g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    let s = seen.get(k);
    if (s === undefined) seen.set(k, (s = 1 + (rng.f() - 0.5) * amp * 2));
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  return g;
}

function treeGeo(kind: string, rng: Rng): T.BufferGeometry {
  const cyl = (r0: number, r1: number, h: number, n: number, y: number) => new T.CylinderGeometry(r1, r0, h, n, 1).translate(0, y + h / 2, 0);
  const l: T.BufferGeometry[] = [];
  if (kind === 'pine') {
    l.push(paint(cyl(0.42, 0.24, 3.4, 6, -0.6), 0x4a3526));
    [[3.1, 3.8, 1.9, 0x263a22], [2.6, 3.4, 4.1, 0x2d4527], [2.0, 3.0, 6.2, 0x36512d], [1.3, 2.8, 8.2, 0x416035]].forEach(([r, h, y, c], i) => l.push(paint(new T.ConeGeometry(r, h, 7).rotateY(i * 0.7).translate(rng.range(-0.1, 0.1), y + h / 2, 0), c, 0.25, rng)));
  } else if (kind === 'cypress') {
    l.push(paint(cyl(1.25, 0.42, 2.4, 7, -1.2), 0x4c4334, 0.2, rng), paint(cyl(0.42, 0.22, 7.4, 6, 1.2), 0x574c3a, 0.2, rng));
    for (const [x, y, z, s] of [[0, 9.4, 0, 2.7], [1.7, 8.1, 0.5, 1.9], [-1.5, 8.4, -0.8, 2.0], [0.2, 7.5, 1.7, 1.6]]) {
      l.push(paint(lump(rng, 0, 0.2).scale(s, s * 0.42, s).translate(x, y, z), 0x3d4a2b, 0.3, rng));
      for (let k = 0; k < 3; k++) l.push(paint(new T.ConeGeometry(0.16, rng.range(1.2, 2.8), 3).rotateX(Math.PI).translate(x + rng.range(-1, 1) * s * 0.7, y - 1.5, z + rng.range(-1, 1) * s * 0.7), 0x6f7a54));
    }
  } else if (kind === 'palm') {
    let x = 0;
    for (let k = 0; k < 5; k++) (l.push(paint(cyl(0.34 - k * 0.035, 0.31 - k * 0.035, 1.9, 6, 0).rotateZ(-0.05 * k).translate(x, k * 1.8 - 0.4, 0), k % 2 ? 0x77613f : 0x6a5537)), (x += 0.07 * k * 1.7));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.283 + 0.2;
      for (let q = 0; q < 3; q++) l.push(paint(new T.ConeGeometry(0.42 - q * 0.1, 1.7, 3).scale(1, 1, 0.25).rotateX(Math.PI / 2 + 0.1 + q * 0.42).translate(0, 0.25 - q * q * 0.36, 0.75 + q * 1.3).rotateY(a).translate(x, 8.9, 0), q ? 0x5a7a35 : 0x6b8a3e, 0.2, rng));
    }
  } else if (kind === 'cactus') {
    l.push(paint(cyl(0.42, 0.36, 5, 7, -0.4), 0x51713f, 0.2, rng), paint(new T.SphereGeometry(0.36, 7, 3).translate(0, 4.6, 0), 0x5d7d47));
    for (const [s, y, h] of [[1, 1.9, 1.9], [-1, 2.6, 1.4]]) l.push(paint(cyl(0.26, 0.24, 1.1, 6, 0).rotateZ((-s * Math.PI) / 2).translate(s * 0.25, y, 0), 0x51713f), paint(cyl(0.26, 0.2, h, 6, 0).translate(s * 1.2, y - 0.1, 0), 0x587843));
  } else {
    l.push(paint(cyl(0.45, 0.16, 6.4, 5, -0.4), 0x4a3f36, 0.2, rng));
    for (let k = 0; k < 6; k++) l.push(paint(new T.ConeGeometry(0.15, rng.range(1.6, 3), 4).translate(0, 1.2, 0).rotateZ(rng.range(0.6, 1.1)).rotateY(k * 1.2 + rng.f()).translate(0, 2.2 + k * 0.62, 0), 0x51463c));
  }
  return merge(l);
}

function columnGeo(kind: string, c: Column, rng: Rng, cliff: number, top: number): T.BufferGeometry {
  const { r, h } = c, l: T.BufferGeometry[] = [], a0 = new T.Color(cliff), a1 = new T.Color(top), dk = a0.clone().multiplyScalar(0.62);
  const strata = (_x: number, y: number) => tmp.copy(Math.sin(y * 1.25 + c.seed * 9) > 0.1 ? a0 : dk).lerp(a1, 0.25 * (0.5 + 0.5 * Math.sin(y * 0.6 + 2)));
  const shaft = (n: number, rows: number, R: (t: number, i: number) => number, col: Col, jag = 0) => {
    const g = new T.CylinderGeometry(1, 1, 1, n, rows, true), p = g.attributes.position, jit = Array.from({ length: n }, () => rng.f());
    for (let i = 0; i < p.count; i++) {
      const q = i % (n + 1), row = Math.floor(i / (n + 1)), t = 1 - row / rows, k = q % n, a = (k / n) * 6.283, w = R(t, k);
      p.setXYZ(i, Math.cos(a) * w, -5 + (h + 5) * t + (row === 0 ? (jit[k] - 0.7) * jag : 0), Math.sin(a) * w);
    }
    l.push(paint(g, col, 0.14, rng));
    // Closing cap.
    const v: number[] = [];
    for (let k = 0; k < n; k++) v.push(0, h - jag * 0.5, 0, p.getX(k + 1), p.getY(k + 1), p.getZ(k + 1), p.getX(k), p.getY(k), p.getZ(k));
    const cap = new T.BufferGeometry();
    cap.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    l.push(paint(cap, top, 0.1, rng));
  };
  if (kind === 'tree') {
    shaft(16, 9, (t, k) => r * (0.7 + 0.3 * smooth(0.24, 0, t)) * (k % 2 ? 0.9 : 1) * (1 - 0.12 * t), (_x, y) => tmp.set(0x54422f).lerp(new T.Color(0x3e4a2c), smooth(12, 0, y) * 0.6), 5);
    for (let k = 0; k < 5; k++) l.push(paint(new T.CylinderGeometry(0.2, r * 0.17, rng.range(5, 9), 6).translate(0, 3.5, 0).rotateZ(rng.range(0.8, 1.15)).rotateY(rng.f() * 6.28).translate(0, h * rng.range(0.84, 0.95), 0), 0x4a3b2a));
  } else if (kind === 'basalt') {
    const s = r * 0.235;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      const x = s * 1.732 * (i + (j % 2 ? 0.5 : 0)), z = s * 1.5 * j, d = Math.hypot(x, z);
      if (d > r - s) continue;
      const hh = h * lerp(1, 0.5, (d / r) ** 2) * rng.range(0.88, 1);
      l.push(paint(new T.CylinderGeometry(s * 0.97, s * 0.97, hh + 5, 6).translate(x, (hh - 5) / 2, z), rng.chance(0.3) ? 0x47403d : 0x37322f, 0.1, rng));
    }
  } else if (kind === 'ice') {
    const cr = (x: number, z: number, R: number, H: number, tilt: number, rot: number) => l.push(paint(mergeGeometries([new T.CylinderGeometry(R * 0.72, R, H * 0.8, 6, 3).translate(0, H * 0.4 - 4, 0), new T.CylinderGeometry(0.02, R * 0.72, H * 0.26, 6).translate(0, H * 0.93 - 4, 0)])!.rotateZ(tilt).rotateY(rot).translate(x, 0, z), (_a, y) => tmp.set(0x7fb0cb).lerp(new T.Color(0xe4f2f8), smooth(0, h, y)), 0.2, rng));
    cr(0, 0, r * 0.82, h + 4, 0.02, 0);
    for (let k = 0; k < 4; k++) cr(Math.cos(k * 1.7) * r * 0.5, Math.sin(k * 1.7) * r * 0.5, r * 0.4, h * rng.range(0.4, 0.72), 0.1, k * 1.7);
  } else {
    // Weathered shaft: broad foot, slow waist, thin hard ledges, buttresses down the sides.
    const n = 14, rows = 18, w = rng.f() * 6, ledge = Array.from({ length: rows + 1 }, () => (rng.chance(0.28) ? 0.07 : 0)), lo = Array.from({ length: n }, (_, k) => 0.86 + 0.14 * Math.abs(Math.sin(k * 1.35 + w)) * (0.6 + 0.4 * rng.f()));
    shaft(n, rows, (t, k) => r * Math.min(1, (0.76 + 0.2 * smooth(0.3, 0.05, t) + 0.07 * Math.sin(t * 5 + w) + ledge[Math.round(t * rows)] - (kind === 'stack' ? 0.1 : 0.02) * t) * lo[(k + Math.round(t * 3)) % n]), strata, 2.2);
    if (kind === 'stack') l.push(paint(lump(rng, 0, 0.2).scale(r * 0.78, 1.7, r * 0.78).translate(0, h - 1.7, 0), 0x7a8a4c, 0.2, rng));
  }
  for (let k = 0; k < 9; k++) {
    const a = rng.f() * 6.28, d = r * rng.range(0.7, 0.95), s = rng.range(0.7, 1.7);
    l.push(paint(lump(rng, 0).scale(s, s * 0.8, s).translate(Math.cos(a) * d, 0.2, Math.sin(a) * d), kind === 'ice' ? 0xc4dde9 : cliff, 0.2, rng));
  }
  return merge(l);
}

function hideGeo(kind: string, rng: Rng, cliff: number): T.BufferGeometry {
  const l: T.BufferGeometry[] = [];
  if (kind === 'thicket') for (let k = 0; k < 13; k++) {
    // A ring of brush with a hollow a car can tuck into, open towards +z.
    const a = 0.75 + (k / 12) * 4.8, s = rng.range(1.5, 2.6);
    l.push(paint(lump(rng, 1, 0.2).scale(s, s * rng.range(0.8, 1.2), s).translate(Math.sin(a) * 4.1, s * 0.5, Math.cos(a) * 4.1), k % 3 ? 0x3c4f28 : 0x53602f, 0.35, rng));
  }
  else if (kind === 'garage') {
    const b = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => l.push(paint(new T.BoxGeometry(w, h, d).translate(x, y, z), c, 0.08, rng));
    b(0.5, 4.4, 8.4, -3.6, 1.6, 0, 0x77716a);
    b(0.5, 4.4, 8.4, 3.6, 1.6, 0, 0x6f6962);
    b(7.7, 4.4, 0.5, 0, 1.6, -4, 0x68625c);
    b(8.6, 0.5, 9.2, 0, 3.95, 0, 0x8a837a);
    b(7.7, 0.7, 0.3, 0, 3.4, 4.2, 0xb8651c);
    for (let k = 0; k < 5; k++) b(0.7, 0.12, 0.5, -2.8 + k * 1.4, 4.28, 4.3, 0x2c2a28);
  } else {
    const s = (x: number, y: number, z: number, a: number, b: number, c: number) => l.push(paint(lump(rng, 1, 0.16).scale(a, b, c).translate(x, y, z), cliff, 0.2, rng));
    s(-4.1, 1.4, 0, 1.7, 3, 4.6);
    s(4.1, 1.3, -0.3, 1.8, 2.8, 4.4);
    s(0, 1.4, -4, 4.4, 2.8, 1.8);
    s(0, 4.3, -0.5, 5.4, 1.25, 4.9);
  }
  return merge(l);
}

const WALLS: Record<string, number[]> = {
  city: [0x8f8677, 0x726b62, 0x9a6650, 0x7e8386, 0xa8997c, 0x5f6268], forest: [0x6b543a, 0x7b6547, 0x5a4a38], swamp: [0x5d5642, 0x6b6047, 0x4c4a3a],
  dunes: [0xc39a6b, 0xb3854f, 0xd0aa7c], canyon: [0xb98258, 0xa86f48], glacier: [0x7b8f9c, 0xb5503a, 0x8d9ca5], ashlands: [0x4d4643, 0x5d4a42], coast: [0xd4cdbb, 0x8fa3a6, 0xb8745a],
};

export class Props {
  group = new T.Group();
  private own: { dispose(): void }[] = [];
  private chunks: T.InstancedMesh | null = null;
  private trees: T.InstancedMesh | null = null;
  private m = new T.Matrix4();
  private q = new T.Quaternion();
  private q2 = new T.Quaternion();
  private p = new T.Vector3();
  private s = new T.Vector3();

  constructor(private lv: Level, private dark: number) {}
  *build(): Generator<void> {
    const { lv, dark } = this, { biome } = lv, rng = new Rng('props' + lv.idx + lv.name), add = (m: T.Mesh, shadow = true) => {
      m.castShadow = shadow;
      m.receiveShadow = true;
      this.group.add(m);
      this.own.push(m.geometry);
      return m;
    };
    if (lv.cn) this.buildings(dark);
    yield;
    if (lv.trees.length) {
      this.trees = new T.InstancedMesh(treeGeo(biome.tree, rng), flat, lv.trees.length);
      lv.trees.forEach((_, i) => this.treeAt(i));
      this.trees.frustumCulled = false;
      add(this.trees);
      this.own.push(this.trees);
    }
    yield;
    const o = new T.Object3D(), cliff = new T.Color(biome.ground.cliff);
    for (let k = 0; k < 4; k++) {
      const list = lv.rocks.filter((r) => r.shape === k);
      if (!list.length) continue;
      const im = new T.InstancedMesh(paint(lump(rng, 1, 0.2), 0xffffff, 0.3, rng), flat, list.length);
      im.geometry.computeVertexNormals();
      list.forEach((r, i) => {
        o.position.set(r.x, r.y + r.h * 0.18, r.z);
        o.rotation.set(rng.range(-0.2, 0.2), r.rot, 0);
        o.scale.set(r.r, r.h * 0.95, r.r * rng.range(0.8, 1));
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        im.setColorAt(i, tmp.copy(cliff).multiplyScalar(rng.range(0.8, 1.2)));
      });
      im.frustumCulled = false;
      add(im);
      this.own.push(im);
    }
    const st: T.BufferGeometry[] = [], stone = biome.id === 'coast' ? 0x8a8272 : biome.ground.cliff;
    for (const c of lv.columns) if (c.bld < 0) {
      st.push(columnGeo(biome.column, c, rng, stone, biome.id === 'glacier' ? 0xe8f4fa : biome.ground.c).translate(c.x, c.y, c.z));
      yield;
    }
    yield;
    for (const h of lv.hides) st.push(hideGeo(biome.hide, rng, stone).rotateY(h.yaw).translate(h.x, h.y - 0.1, h.z));
    if (st.length) add(new T.Mesh(mergeGeometries(st)!, flat));
    st.forEach((g) => g.dispose());
  }

  private buildings(dark: number) {
    const { lv } = this, body = new T.BoxGeometry(BW * 0.95, BH * 0.9, BW * 0.95, 1, 1, 1).translate(0, 0.18, 0), slab = new T.BoxGeometry(BW, 0.36, BW).translate(0, -BH / 2 + 0.18, 0);
    const g = mergeGeometries([body, slab])!, n = lv.cn, mark = new Float32Array(g.attributes.position.count);
    for (let i = 24; i < mark.length; i++) mark[i] = 1;
    g.setAttribute('aSlab', new T.BufferAttribute(mark, 1));
    const info = new Float32Array(n * 4), pal = WALLS[lv.biome.id];
    const mat = new T.MeshStandardMaterial({ roughness: 0.9 });
    const im = (this.chunks = new T.InstancedMesh(g, mat, n));
    for (let i = 0; i < n; i++) {
      const b = lv.blds[lv.cb[i]], iy = Math.floor((i - b.first) / (b.nx * b.nz));
      info.set([(b.tint * 97) % 3 | 0, (i * 0.6180339) % 1, 0, iy === b.ny - 1 ? 1 : 0], i * 4);
      im.setColorAt(i, tmp.set(pal[Math.floor(b.tint * pal.length)]).multiplyScalar(0.92 + 0.16 * ((i * 0.37) % 1)));
      this.chunkAt(i);
    }
    this.info = new T.InstancedBufferAttribute(info, 4);
    g.setAttribute('aInfo', this.info);
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uDark: { value: dark }, uNoise: groundUniforms.uNoise });
      s.vertexShader = ('attribute vec4 aInfo; attribute float aSlab; flat varying vec4 vI; varying vec3 vL; flat varying vec3 vLN; varying float vSl; float hs(float n) { return fract(sin(n) * 43758.5453); }\n' + s.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>
        vI = aInfo; vL = position; vLN = normal; vSl = aSlab;
        // Knocked-loose chunks lose their square corners.
        if (aInfo.z > .5) { vec3 c = sign(position); float k = dot(c, vec3(1., 2., 4.)) + aInfo.y * 91.; transformed -= c * vec3(hs(k), hs(k + 7.1), hs(k + 3.7)) * vec3(1.5, 1.1, 1.5); }`);
      s.fragmentShader = ('uniform float uDark; uniform sampler2D uNoise; flat varying vec4 vI; varying vec3 vL; flat varying vec3 vLN; varying float vSl; float wGl;\n' + s.fragmentShader).replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          float u = abs(vLN.x) > .5 ? vL.z : vL.x, side = step(abs(vLN.y), .5) * (1. - vSl);
          vec4 n = texture2D(uNoise, vec2(u, vL.y) * .11 + vI.y * 7.);
          vec3 c = diffuseColor.rgb * (.72 + .45 * n.x) * mix(1., .78, vSl);
          c = mix(c, c * .55, smoothstep(.62, .9, n.y) * .7);
          float cw = vI.x < .5 ? 1.62 : vI.x < 1.5 ? 4.9 : 2.45, ci = floor(u / cw + .5), fu = abs(u - ci * cw) / cw, wy = vL.y + .1;
          float hw = vI.x < .5 ? .3 : vI.x < 1.5 ? .46 : .22, w = side * step(fu, hw) * step(abs(wy), vI.x < 1.5 ? 1. : .8), fr = side * step(fu, hw + .05) * step(abs(wy), vI.x < 1.5 ? 1.14 : .95) - w;
          float r = fract(sin(ci * 12.9 + vI.y * 311. + vLN.x * 3. + vLN.z * 5.) * 43758.5), whole = step(vI.z, .5), smashed = step(r, .28) + (1. - whole);
          c = mix(c, c * .5, fr); c = mix(c, mix(vec3(.035, .05, .062), vec3(.008), clamp(smashed, 0., 1.)), w);
          wGl = w * (1. - clamp(smashed, 0., 1.));
          totalEmissiveRadiance += vec3(1., .62, .28) * w * whole * step(.82, r) * (.25 + 2. * uDark) * step(.3, uDark);
          if (vI.z > .5) c = mix(c, vec3(.32, .29, .26) * (.6 + .7 * n.z), .45);
          diffuseColor.rgb = c;
        }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .12, wGl);');
    };
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    this.group.add(im);
    this.own.push(g, mat, im);
  }
  private info!: T.InstancedBufferAttribute;

  private chunkAt(i: number) {
    const { lv } = this, a = i * 3, b = i * 4, s = lv.cs[i] === 3 ? 0 : lv.csz[i];
    this.m.compose(this.p.set(lv.cp[a], lv.cp[a + 1], lv.cp[a + 2]), this.q.set(lv.cq[b], lv.cq[b + 1], lv.cq[b + 2], lv.cq[b + 3]), this.s.setScalar(s));
    this.chunks!.setMatrixAt(i, this.m);
  }
  private treeAt(i: number) {
    const t = this.lv.trees[i];
    this.q.setFromAxisAngle(this.s.set(t.az, 0, -t.ax), t.ang).multiply(this.q2.setFromAxisAngle(this.s.set(0, 1, 0), t.rot));
    this.m.compose(this.p.set(t.x, t.y + (t.state ? 0.25 : 0), t.z), this.q, this.s.setScalar(t.s));
    this.trees!.setMatrixAt(i, this.m);
  }

  /** Push whatever the solver moved since the last frame. */
  sync() {
    const { lv } = this;
    if (lv.touched.length && this.chunks) {
      for (const i of lv.touched) {
        this.chunkAt(i);
        (this.info.array as Float32Array)[i * 4 + 2] = 1;
      }
      this.chunks.instanceMatrix.needsUpdate = true;
      this.info.needsUpdate = true;
      lv.touched.length = 0;
    }
    if (lv.touchedTrees.length && this.trees) {
      for (const i of lv.touchedTrees) this.treeAt(i);
      this.trees.instanceMatrix.needsUpdate = true;
      lv.touchedTrees.length = 0;
    }
  }
  /** Rebuild everything from the solver; used when returning to a level that ran unseen. */
  resync() {
    const { lv } = this;
    lv.touched.length = lv.touchedTrees.length = 0;
    for (let i = 0; i < lv.cn; i++) if (lv.cs[i] === 1 || lv.cs[i] === 2) lv.touched.push(i);
    lv.trees.forEach((t, i) => t.state && lv.touchedTrees.push(i));
    this.sync();
  }
  dispose() {
    for (const o of this.own) o.dispose();
  }
}
