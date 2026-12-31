import * as THREE from 'three';
import type { Assets } from '../assets';
import { Rng, clamp, fbm, noise2, smooth } from '../math';
import { WORLD_MAX, WORLD_MIN, center, cliff, half, height } from './route';

const LEN = 80, COLS = 104, ROWS = 32, REACH = 270;
const colLat = (i: number) => { const t = (i / COLS) * 2 - 1; return REACH * (0.35 * t + 0.65 * t * t * t); };

export const BUMP = /* glsl */ `
// dh: height difference to the next pixel in x and y, sampled from the texture rather than from 2x2 quads
vec3 bumpN(vec3 n, vec2 dh, float s) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, n), r2 = cross(n, px);
  float det = dot(px, r1);
  return normalize(abs(det) * n - s * sign(det) * (dh.x * r1 + dh.y * r2));
}`;

function groundMaterial(a: Assets) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDirt: { value: a.dirt }, uGrass: { value: a.grass }, uRock: { value: a.rock } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLat; attribute vec4 aMix; varying vec3 vWP; varying vec3 vWN; varying float vLat; varying vec4 vMix;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position; vWN = normal; vLat = aLat; vMix = aMix;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uDirt, uGrass, uRock; varying vec3 vWP; varying vec3 vWN; varying float vLat; varying vec4 vMix; vec2 gD = vec2(0.0);`)
      .replace('#include <normalmap_pars_fragment>', '#include <normalmap_pars_fragment>\n' + BUMP)
      .replace('#include <map_fragment>', `
vec2 p = vWP.xz;
float vd = length(vViewPosition);
vec3 d1 = texture2D(uDirt, p * 0.16).rgb, g1 = texture2D(uGrass, p * 0.19 + 0.13).rgb;
// macro variation needs no filtering finesse: fixed mips keep it cheap
float ml = 2.0 + vd * 0.012;
vec3 d2 = textureLod(uDirt, p.yx * 0.031 + 0.31, ml).rgb, g2 = textureLod(uGrass, p.yx * 0.027 + 0.7, ml).rgb;
vec3 dirt = d1 * mix(1.0, d2.g / 0.19, 0.6);
vec3 straw = g1 * mix(1.0, g2.g / 0.27, 0.7) * vec3(0.98, 0.95, 0.86);
float hi = dot(g1, vec3(0.4)) - dot(d1, vec3(0.5));
float gm = smoothstep(0.38, 0.62, vMix.r + hi * 0.9 + (g2.g - 0.27) * 0.8);
vec3 alb = mix(dirt, straw, gm);
// the worn track: paler, packed, two wandering ruts
float wob = (d2.r - 0.3) * 2.2;
float road = clamp(vMix.g + (d2.g - 0.19) * 1.4, 0.0, 1.0) * step(0.02, vMix.g);
vec3 packed_ = d1 * vec3(1.3, 1.22, 1.12);
float rut = exp(-pow((abs(abs(vLat + wob) - 1.1)) / 0.34, 2.0)) + 0.6 * exp(-pow((abs(abs(vLat - 4.2 + wob * 1.4) - 1.0)) / 0.3, 2.0));
packed_ *= 1.0 - 0.24 * clamp(rut, 0.0, 1.0);
alb = mix(alb, packed_, road * 0.85);
// cliffs: strata by world height
float st = smoothstep(0.80, 0.58, vWN.y + (d1.g - 0.19) * 0.35);
if (st > 0.0) {
  vec3 bw = abs(vWN); bw.y = 0.0; bw /= (bw.x + bw.z + 0.001);
  vec3 rk = texture2D(uRock, vec2(vWP.z, vWP.y) * 0.052).rgb * bw.x + texture2D(uRock, vec2(vWP.x, vWP.y) * 0.052).rgb * bw.z;
  rk *= mix(1.0, textureLod(uRock, vec2(vWP.z + vWP.x, vWP.y * 2.2) * 0.009, 2.0).g / 0.15, 0.4);
  alb = mix(alb, rk, st);
}
if (vd > 48.0) {} // relief is invisible past this point
else if (st < 0.5) { vec2 bu = p * 0.16; float b0 = texture2D(uDirt, bu, 0.7).g; gD = vec2(texture2D(uDirt, bu + dFdx(bu), 0.7).g, texture2D(uDirt, bu + dFdy(bu), 0.7).g) - b0; }
else { vec2 bu = (abs(vWN.x) > abs(vWN.z) ? vWP.zy : vWP.xy) * 0.052; float b0 = texture2D(uRock, bu, 0.7).g; gD = 2.0 * (vec2(texture2D(uRock, bu + dFdx(bu), 0.7).g, texture2D(uRock, bu + dFdy(bu), 0.7).g) - b0); }
diffuseColor.rgb *= alb * vMix.b;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, gD, 0.5 / (1.0 + length(vViewPosition) * 0.03));');
  };
  return m;
}

export class Terrain {
  readonly group = new THREE.Group();
  constructor(assets: Assets) {
    const mat = groundMaterial(assets);
    const idx = new Uint16Array(COLS * ROWS * 6);
    let o = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const a = r * (COLS + 1) + c, b = a + 1, d = a + COLS + 1, e = d + 1;
      idx.set([a, d, b, b, d, e], o); o += 6;
    }
    const index = new THREE.BufferAttribute(idx, 1);
    for (let z = WORLD_MIN; z < WORLD_MAX; z += LEN) this.group.add(this.chunk(z, mat, index));
  }
  private chunk(z0: number, mat: THREE.Material, index: THREE.BufferAttribute) {
    const W = COLS + 1, H = ROWS + 3, h = new Float32Array(W * H), xs = new Float32Array(W * H);
    const dz = LEN / ROWS;
    for (let r = 0; r < H; r++) {
      const z = z0 + (r - 1) * dz, c = center(z);
      for (let i = 0; i < W; i++) { const x = c + colLat(i); xs[r * W + i] = x; h[r * W + i] = height(x, z); }
    }
    const n = W * (ROWS + 1), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), lat = new Float32Array(n), mix = new Uint8Array(n * 4);
    let lo = 1e9, hi = -1e9;
    for (let r = 0; r <= ROWS; r++) {
      const z = z0 + r * dz, w = half(z), k = cliff(z);
      for (let i = 0; i < W; i++) {
        const j = r * W + i, q = (r + 1) * W + i, x = xs[q], y = h[q], l = colLat(i), al = Math.abs(l);
        pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z;
        lo = Math.min(lo, y); hi = Math.max(hi, y);
        const a = q - (i > 0 ? 1 : 0), b = q + (i < COLS ? 1 : 0);
        const gx = (h[b] - h[a]) / (xs[b] - xs[a]), gz = (h[q + W] - h[q - W]) / (2 * dz) - gx * ((xs[q + W] - xs[q - W]) / (2 * dz));
        const len = Math.hypot(gx, 1, gz);
        nor[j * 4] = (-gx / len) * 127; nor[j * 4 + 1] = 127 / len; nor[j * 4 + 2] = (-gz / len) * 127;
        lat[j] = l;
        const wander = noise2(x * 0.03, z * 0.03) * 2.4, road = 1 - smooth(4.5, 8.2, al + wander);
        const g = clamp(0.55 + fbm(x * 0.017 + 3, z * 0.017, 3) * 0.75 - road * 0.6 - k * 0.32);
        mix[j * 4] = g * 255; mix[j * 4 + 1] = road * 255;
        mix[j * 4 + 2] = 255 * (1 - 0.32 * k * smooth(-9, 1, al - w) * (1 - smooth(6, 26, al - w)));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aLat', new THREE.BufferAttribute(lat, 1));
    g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4, true));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(center(z0 + LEN / 2), (lo + hi) / 2, z0 + LEN / 2), Math.hypot(REACH + 12, LEN / 2, (hi - lo) / 2));
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.userData.z = z0;
    return m;
  }
  update(z: number, far: number) {
    for (const m of this.group.children) m.visible = m.userData.z > z - LEN - 160 && m.userData.z < z + far;
  }
}

/* ------------------------------------------------------------------ grass, sage and pebbles */
function grassCard(seed: number, sage: boolean) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!, r = new Rng(seed);
  g.clearRect(0, 0, 256, 128);
  const n = sage ? 90 : 120;
  for (let i = 0; i < n; i++) {
    const x = 128 + (r.next() + r.next() - 1) * 112, lean = (x - 128) * 0.28 + r.range(-22, 22), hgt = (sage ? 70 : 104) * (1 - Math.abs(x - 128) / 190) * r.range(0.45, 1);
    const t = i / n, l = sage ? 26 + t * 24 + r.range(-4, 4) : 30 + t * 34 + r.range(-5, 5);
    g.strokeStyle = g.fillStyle = sage ? `hsl(${r.range(50, 74)},${r.range(14, 26)}%,${l + 8}%)` : `hsl(${r.range(37, 46)},${r.range(42, 60)}%,${l + 9}%)`;
    g.beginPath(); g.moveTo(x - 1.7, 128); g.quadraticCurveTo(x + lean * 0.25, 128 - hgt * 0.6, x + lean, 128 - hgt); g.quadraticCurveTo(x + lean * 0.35 + 1.5, 128 - hgt * 0.55, x + 1.7, 128); g.fill();
    if (sage || r.next() < 0.22) { g.beginPath(); g.ellipse(x + lean, 128 - hgt, sage ? 3.4 : 1.7, sage ? 2.6 : 5.5, lean * 0.02, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const PATCH = 26;
/** A rolling window of instanced cards around the player; patches are refilled as they fall behind. */
export class Flora {
  readonly group = new THREE.Group();
  private patches: { grass: THREE.InstancedMesh; sage: THREE.InstancedMesh; slot: number }[] = [];
  private time = { value: 0 };
  /** xy: position, z: radius of influence, w: strength. Hooves and wheels flatten the grass. */
  readonly press = { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -9999, 1, 0)) };
  constructor(density: number, private count = 7) {
    const card = new THREE.BufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = k * 4;
      P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    card.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); card.setIndex(I);
    card.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(12).fill([0.36, 0.78, 0.5]).flat(), 3));
    const make = (tex: THREE.Texture) => {
      const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.36, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = this.time; sh.uniforms.uPress = this.press;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uPress[12];')
          .replace('#include <begin_vertex>', `vec3 transformed = position;
vec3 base = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
float gust = sin(uTime * 2.3 + base.x * 0.21 + base.z * 0.16) * 0.6 + sin(uTime * 5.1 + base.x * 0.7) * 0.25;
transformed.x += position.y * position.y * (0.12 + 0.16 * gust); transformed.z += position.y * position.y * 0.1 * gust;
float flat_ = 0.0;
for (int i = 0; i < 12; i++) { vec2 q = base.xz - uPress[i].xy; flat_ = max(flat_, uPress[i].w * (1.0 - smoothstep(0.0, uPress[i].z, length(q)))); }
transformed.y *= 1.0 - 0.78 * flat_;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.62 + 0.75 * vMapUv.y;')
          // blades glow from both sides: never flip the normal on back faces
          .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
      };
      return m;
    };
    const mg = make(grassCard(7, false)), ms = make(grassCard(21, true));
    for (let i = 0; i < count; i++) {
      const grass = new THREE.InstancedMesh(card, mg, Math.round(1500 * density)), sage = new THREE.InstancedMesh(card, ms, Math.round(150 * density));
      for (const m of [grass, sage]) { m.frustumCulled = true; m.receiveShadow = true; this.group.add(m); }
      this.patches.push({ grass, sage, slot: -9999 });
    }
  }
  private fill(p: Flora['patches'][0], slot: number) {
    p.slot = slot;
    const r = new Rng(slot * 7919 + 13), z0 = slot * PATCH, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (const [mesh, sage] of [[p.grass, false], [p.sage, true]] as const) {
      let n = 0;
      for (let t = 0; t < mesh.instanceMatrix.count * 2 && n < mesh.instanceMatrix.count; t++) {
        const z = z0 + r.next() * PATCH, w = half(z) + 14, u = r.next() * 2 - 1, l = u * w * (0.45 + 0.55 * Math.abs(u)), x = center(z) + l, al = Math.abs(l);
        const d = fbm(x * 0.017 + 3, z * 0.017, 3) - cliff(z) * 0.45;
        if (al < 6.5 + noise2(x * 0.03, z * 0.03) * 2 || d < (sage ? -0.35 : -0.34) + r.range(-0.2, 0.2)) continue;
        const sz = sage ? r.range(0.9, 1.7) : r.range(0.8, 1.55);
        q.setFromAxisAngle(up, r.next() * 6.28); v.set(x, height(x, z) - 0.05, z); s.set(sz * 1.25, sz * (sage ? 0.62 : 0.56) * r.range(0.75, 1.25), sz * 1.25);
        mesh.setMatrixAt(n, m.compose(v, q, s));
        const b = r.range(0.8, 1.15); mesh.setColorAt(n, col.setRGB(b * 1.02, b, b * r.range(0.85, 1)));
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(center(z0 + PATCH / 2), height(center(z0), z0) + 4, z0 + PATCH / 2), half(z0) + 34);
    }
  }
  update(dt: number, z: number, budget = 1) {
    this.time.value += dt;
    const first = Math.floor((z - 18) / PATCH);
    for (let i = 0; i < this.count && budget > 0; i++) {
      const slot = first + i, p = this.patches[((slot % this.count) + this.count) % this.count];
      if (p.slot !== slot) { this.fill(p, slot); budget--; }
    }
  }
}
