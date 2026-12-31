// The course: a 3.3 km canyon run from Copper Bend to the Last Portal.
// A cached 2 m heightfield is the single source of truth for rendering and physics.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../bison/gait';
import { G, ROCK_GLSL, ambient, TRAMPLE_N, TRAMPLE_SPAN, rng, trampleData, vn } from './shared';
import dirtUrl from '../assets/tex/dirt.jpg?url';
import grassUrl from '../assets/tex/grass.jpg?url';
import rockUrl from '../assets/tex/rock.jpg?url';

export const FINISH = 3320, RIVER = 1330;
export interface Act { name: string; title: string; brief: string; z0: number; z1: number }
export const ACTS: Act[] = [
  { name: 'COPPER BEND', title: 'RUN THE FLANK', brief: 'Race alongside the herd. Outriders will peel off and come for you.', z0: 0, z1: 900 },
  { name: 'THE NARROWS', title: 'INTO THE THUNDER', brief: 'The valley closes. You are inside the herd now. Thread the gaps.', z0: 900, z1: 1760 },
  { name: 'RUST GORGE', title: 'HEADWIND', brief: 'A second herd. Head-on. Do not lift.', z0: 1760, z1: 2560 },
  { name: 'LAST PORTAL', title: 'OUTRUN THE ALPHA', brief: 'He has your scent. Make the arch before he makes you.', z0: 2560, z1: FINISH },
];
export const JUMPS = [{ z: 545, h: 1.7 }, { z: 1085, h: 1.5 }, { z: 1555, h: 1.4 }, { z: 2110, h: 1.8 }, { z: 2790, h: 2.0 }, { z: 3060, h: 1.6 }];

const X0 = -384, Z0 = -448, CH = 64, CELLS = 32, STEP = 2, NX = 12, NZ = 67;
const knots = (k: number[][], z: number) => { if (z <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (z < k[i][0]) return mix(k[i - 1][1], k[i][1], smooth(k[i - 1][0], k[i][0], z)); return k[k.length - 1][1]; };
const HALF = [[-400, 84], [0, 68], [680, 60], [930, 31], [1240, 27], [1330, 40], [1450, 34], [1700, 32], [1850, 21.5], [2450, 22.5], [2660, 38], [3060, 40], [3240, 21], [3330, 15], [3420, 30], [3700, 70]];
const CLIFF = [[-300, 0], [560, 0.05], [900, 0.55], [1230, 0.8], [1450, 0.5], [1740, 0.8], [1850, 1], [2460, 1], [2680, 0.55], [3000, 0.5], [3230, 1], [3400, 0.8], [3700, 0.3]];

export class World {
  private tiles: (Float32Array | undefined)[] = new Array(NX * NZ);
  readonly group = new THREE.Group();
  private chunks = new Map<number, THREE.Mesh>(); private pool: THREE.Mesh[] = [];
  private material: THREE.Material; private farMaterial: THREE.Material;
  private index: THREE.BufferAttribute[] = [];
  readonly rockMaterial: THREE.MeshLambertMaterial; private far!: THREE.Mesh;
  private tMinX = 0; private tMinZ = 0; private tInit = false; trampleDirty = false;
  readonly textures: { dirt: THREE.Texture; grass: THREE.Texture; rock: THREE.Texture };

  static async load(aniso: number, fast: boolean) {
    const tl = new THREE.TextureLoader();
    const [dirt, grass, rock] = await Promise.all([dirtUrl, grassUrl, rockUrl].map((u) => tl.loadAsync(u)));
    for (const t of [dirt, grass, rock]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; }
    return new World({ dirt, grass, rock }, fast);
  }
  constructor(tex: { dirt: THREE.Texture; grass: THREE.Texture; rock: THREE.Texture }, readonly fast: boolean) {
    this.textures = tex;
    this.material = this.groundMaterial(false); this.farMaterial = this.groundMaterial(true);
    this.rockMaterial = new THREE.MeshLambertMaterial(); if (fast) this.rockMaterial.defines = { ROCK_FAST: 1 };
    this.rockMaterial.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tRock: { value: tex.rock } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = vec4(transformed, 1.); vec3 wn0 = objectNormal;
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix * wp0; wn0 = mat3(instanceMatrix) * (wn0 / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        #endif
        vW = (modelMatrix * wp0).xyz; vWN = normalize(mat3(modelMatrix) * wn0);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D tRock;\n${ROCK_GLSL}`).replace('#include <map_fragment>', 'diffuseColor.rgb *= rockAlbedo(tRock, vW, normalize(vWN), dFdx(vW), dFdy(vW));').replace('#include <aomap_fragment>', ambient('vWN.y'));
    };
    for (const s of [1, 2]) this.index.push(this.makeIndex(s));
    this.far = this.makeFar(); this.far.renderOrder = 60; this.group.add(this.far, this.makeWater());
  }

  // ---- course geometry ----
  center(z: number) { const r = smooth(0, 260, z); return r * (44 * Math.sin(z / 300 + 0.35) + 19 * Math.sin(z / 131 + 1.9) - 32); }
  slope(z: number) { return (this.center(z + 2) - this.center(z - 2)) / 4; }
  heading(z: number) { return Math.atan(this.slope(z)); }
  half(z: number, side = 0) { return knots(HALF, z) + (side > 0 ? 44 * smooth(1640, 1700, z) * (1 - smooth(1770, 1830, z)) : 0); }
  base(z: number) { return 5.2 * Math.sin(z / 255) + 2.4 * Math.sin(z / 92 + 1.1) - 5 * Math.exp(-(((z - RIVER) / 120) ** 2)) + 9 * smooth(2380, 2620, z) - 13 * smooth(2700, 3250, z); }
  readonly waterLevel = 5.2 * Math.sin(RIVER / 255) + 2.4 * Math.sin(RIVER / 92 + 1.1) - 5 - 0.62;

  raw(x: number, z: number) {
    const d = x - this.center(z), ad = Math.abs(d), side = d > 0 ? 1 : -1;
    const W = this.half(z, side) + 4.5 * vn(z / 36 + side * 40, side * 7.3) * smooth(12, 24, this.half(z)), river = Math.abs(z - RIVER - 4 * Math.sin(x / 23));
    let h = this.base(z) + 0.9 * vn(x / 62, z / 62) + 0.34 * vn(x / 16, z / 16) + 0.13 * vn(x / 5.3, z / 5.3);
    for (const j of JUMPS) { const q = z - j.z - 3 * vn(x / 14, j.z); if (q > -30 && q < 16) h += j.h * (q < 0 ? smooth(-22, 0, q) : 1 - smooth(0, 9, q)); }
    const e = ad - W;
    if (e > 0) {
      const k = knots(CLIFF, z) * (side > 0 ? 1 - smooth(1640, 1690, z) * (1 - smooth(1780, 1830, z)) : 1);
      const hill = 12 * smooth(0, 62, e) + 7 * smooth(0, 34, e) * (0.6 + 0.6 * vn(x / 47, z / 47)) + 16 * smooth(50, 190, e) * (0.55 + 0.6 * vn(x / 110, z / 110));
      const cl = (12 + 4 * vn(z / 21, side * 3)) * smooth(0, 4.5, e) + (9 + 5 * vn(z / 29, side * 9)) * smooth(8, 12, e) + (13 + 8 * vn(x / 55, z / 55)) * smooth(20, 27, e) + 7 * smooth(50, 120, e) * (1 + vn(x / 80, z / 80));
      h += mix(hill, cl, k) * mix(0.05, 1, smooth(18, 46, river)) + 0.9 * vn(x / 9, z / 9) * smooth(0, 8, e);
    }
    return h - 1.28 * (1 - smooth(8, 21, river));
  }
  private tile(i: number) {
    let t = this.tiles[i]; if (t) return t;
    t = this.tiles[i] = new Float32Array(33 * 33);
    const ox = X0 + (i % NX) * CH, oz = Z0 + Math.floor(i / NX) * CH;
    for (let r = 0; r < 33; r++) for (let c = 0; c < 33; c++) t[r * 33 + c] = this.raw(ox + c * STEP, oz + r * STEP);
    return t;
  }
  height(x: number, z: number) {
    const gx = clamp((x - X0) / STEP, 0, NX * CELLS - 0.001), gz = clamp((z - Z0) / STEP, 0, NZ * CELLS - 0.001);
    const cx = (gx / CELLS) | 0, cz = (gz / CELLS) | 0, t = this.tiles[cx + cz * NX] ?? this.tile(cx + cz * NX);
    const lx = gx - cx * CELLS, lz = gz - cz * CELLS, ix = lx | 0, iz = lz | 0, fx = lx - ix, fz = lz - iz, k = iz * 33 + ix;
    const a = t[k], b = t[k + 1], c = t[k + 33], d = t[k + 34];
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  normal(x: number, z: number, out: THREE.Vector3) {
    const e = 0.9; return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize();
  }
  waterDepth(x: number, z: number) { return Math.abs(z - RIVER) < 34 ? Math.max(0, this.waterLevel - this.height(x, z)) : 0; }

  // ---- rendering ----
  private makeIndex(stride: number) {
    const out: number[] = [], n = 33;
    for (let r = 0; r < CELLS; r += stride) for (let c = 0; c < CELLS; c += stride) { const a = r * n + c, b = a + stride, d = a + stride * n, e = d + stride; out.push(a, d, b, b, d, e); }
    const ring: [number, number][] = [];
    for (let i = 0; i < 33; i++) ring.push([i, n * n + i]);
    const edge = (get: (i: number) => number, base: number, flip: boolean) => { for (let i = 0; i < CELLS; i += stride) { const a = get(i), b = get(i + stride), c = base + i, d = base + i + stride; if (flip) out.push(a, b, c, b, d, c); else out.push(a, c, b, b, c, d); } };
    edge((i) => i, 1089, true); edge((i) => 32 * 33 + i, 1122, false); edge((i) => i * 33, 1155, false); edge((i) => i * 33 + 32, 1188, true);
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
  }
  private surface(x: number, z: number, ny: number, out: Float32Array, o: number) {
    const d = x - this.center(z), side = d > 0 ? 1 : -1, W = this.half(z, side), a = Math.abs(d) / W;
    const worn = mix(0.25, 0.8, smooth(700, 1000, z)) * (1 - smooth(0.55, 1.0, a)) + 0.35 * vn(x / 13, z / 19) + 0.2 * vn(x / 4, z / 4);
    out[o] = clamp(worn); out[o + 1] = clamp(smooth(0.86, 0.66, ny) + knots(CLIFF, z) * smooth(1.05, 1.25, a) * 0.6);
    out[o + 2] = 1 - smooth(12, 24, Math.abs(z - RIVER)); out[o + 3] = this.grass(x, z);
  }
  /** Grass density 0..1. */
  grass(x: number, z: number) {
    const a = Math.abs(x - this.center(z)) / this.half(z, x > this.center(z) ? 1 : -1);
    return clamp((0.95 - 0.55 * smooth(800, 1000, z) + 0.25 * smooth(2600, 2750, z)) * (0.35 + 0.8 * smooth(0.25, 0.85, a)) + 0.5 * vn(x / 11, z / 11) - 0.1) * (1 - smooth(0.0, 1.0, 1 - Math.abs(z - RIVER) / 20));
  }
  private build(i: number, mesh: THREE.Mesh) {
    const t = this.tile(i), ox = X0 + (i % NX) * CH, oz = Z0 + Math.floor(i / NX) * CH, g = mesh.geometry;
    const p = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array, s = g.attributes.aSurf.array as Float32Array, v = new THREE.Vector3();
    for (let r = 0; r < 33; r++) for (let c = 0; c < 33; c++) {
      const k = r * 33 + c, x = ox + c * STEP, z = oz + r * STEP;
      const l = c > 0 ? t[k - 1] : this.raw(x - STEP, z), rr = c < 32 ? t[k + 1] : this.raw(x + STEP, z), u = r > 0 ? t[k - 33] : this.raw(x, z - STEP), d = r < 32 ? t[k + 33] : this.raw(x, z + STEP);
      v.set(l - rr, 2 * STEP, u - d).normalize();
      p[k * 3] = x; p[k * 3 + 1] = t[k]; p[k * 3 + 2] = z; n[k * 3] = v.x; n[k * 3 + 1] = v.y; n[k * 3 + 2] = v.z; this.surface(x, z, v.y, s, k * 4);
    }
    const skirt = (from: number, to: number) => { for (let q = 0; q < 3; q++) { p[to * 3 + q] = p[from * 3 + q]; n[to * 3 + q] = n[from * 3 + q]; } p[to * 3 + 1] -= 2.5; for (let q = 0; q < 4; q++) s[to * 4 + q] = s[from * 4 + q]; };
    for (let j = 0; j < 33; j++) { skirt(j, 1089 + j); skirt(32 * 33 + j, 1122 + j); skirt(j * 33, 1155 + j); skirt(j * 33 + 32, 1188 + j); }
    for (const a of ['position', 'normal', 'aSurf']) g.attributes[a].needsUpdate = true;
    g.computeBoundingSphere();
  }
  /** Stream terrain chunks around the focus. */
  update(x: number, z: number, budget = 2) {
    const ccx = Math.floor((x - X0) / CH), ccz = Math.floor((z - Z0) / CH), want = new Set<number>();
    for (let dz = -2; dz <= 4; dz++) for (let dx = -3; dx <= 3; dx++) { const cx = ccx + dx, cz = ccz + dz; if (cx >= 0 && cx < NX && cz >= 0 && cz < NZ) want.add(cx + cz * NX); }
    for (const [k, m] of this.chunks) if (!want.has(k)) { m.visible = false; this.pool.push(m); this.chunks.delete(k); }
    const todo = [...want].filter((k) => !this.chunks.has(k)).sort((a, b) => this.chunkDist(a, x, z) - this.chunkDist(b, x, z));
    for (const k of todo) {
      if (budget-- <= 0) break;
      const m = this.pool.pop() ?? this.newChunk(); this.build(k, m); m.visible = true; this.chunks.set(k, m); this.group.add(m);
    }
    for (const [k, m] of this.chunks) { const d = this.chunkDist(k, x, z); m.geometry.setIndex(this.index[d < 95 ? 0 : 1]); m.renderOrder = 12 + Math.round(d / 12); }
  }
  private chunkDist(k: number, x: number, z: number) { return Math.hypot(X0 + ((k % NX) + 0.5) * CH - x, Z0 + (Math.floor(k / NX) + 0.5) * CH - z); }
  private newChunk() {
    const g = new THREE.BufferGeometry(), n = 1221;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setIndex(this.index[0]);
    const m = new THREE.Mesh(g, this.material); m.receiveShadow = true; return m;
  }
  private makeFar() {
    const S = 16, nx = (NX * CH) / S + 1, nz = (NZ * CH) / S + 1, p = new Float32Array(nx * nz * 3), s = new Float32Array(nx * nz * 4), idx: number[] = [];
    for (let r = 0; r < nz; r++) for (let c = 0; c < nx; c++) { const k = r * nx + c, x = X0 + c * S, z = Z0 + r * S; p[k * 3] = x; p[k * 3 + 1] = this.raw(x, z) - 0.4; p[k * 3 + 2] = z; if (r && c) idx.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
    for (let k = 0; k < nx * nz; k++) this.surface(p[k * 3], p[k * 3 + 2], g.attributes.normal.getY(k), s, k * 4);
    g.setAttribute('aSurf', new THREE.BufferAttribute(s, 4));
    const m = new THREE.Mesh(g, this.farMaterial); m.frustumCulled = false; return m;
  }
  private groundMaterial(far: boolean) {
    const m = new THREE.MeshLambertMaterial(), tex = this.textures, lite = far || this.fast; if (this.fast) m.defines = { ROCK_FAST: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tDirt: { value: tex.dirt }, tGrass: { value: tex.grass }, tRock: { value: tex.rock }, uTrample: G.uTrample, uFocus: G.uFocus });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSurf; varying vec4 vS; varying vec3 vW; varying vec3 vWN; uniform vec3 uFocus;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; vS = aSurf; vWN = normal; ${far ? 'vec2 fd = abs(position.xz - uFocus.xz - vec2(0., 48.)); transformed.y -= 9. * (1. - smoothstep(110., 165., max(fd.x, fd.y)));' : ''} vW = transformed;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vS; varying vec3 vW; varying vec3 vWN; uniform sampler2D tDirt, tGrass, tRock, uTrample; uniform vec3 uFocus; float gH;\n${ROCK_GLSL}`)
        .replace('#include <map_fragment>', `
          vec2 q = vW.xz; float dist = length(vW - cameraPosition);
          vec3 wx = dFdx(vW), wy = dFdy(vW), d3 = texture2D(tDirt, q * .0061).rgb;
          ${lite ? `vec3 d1 = texture2D(tDirt, q${far ? '.yx * .034' : ' * .145'}).rgb, d2 = d1, g1 = texture2D(tGrass, q${far ? '.yx * .041' : ' * .17'}).rgb, g2 = g1;` : 'vec3 d1 = texture2D(tDirt, q * .145).rgb, d2 = texture2D(tDirt, q.yx * .034 + .37).rgb, g1 = texture2D(tGrass, q * .17).rgb, g2 = texture2D(tGrass, q.yx * .041 + .21).rgb;'}
          float macro = dot(d3, vec3(.45));
          vec3 dm = vec3(.42, .275, .175); vec3 dirt = mix(dm, mix(d1, d2, .5), .62) * (.80 + macro * .95) * 1.22; vec3 turf = mix(vec3(.40, .29, .13), mix(g1, g2, .5), .70) * (.85 + macro * .8) * 1.28;
          vec2 fr = abs(q - uFocus.xz); float inMap = 1. - smoothstep(82., 94., max(fr.x, fr.y));
          float churn = texture2D(uTrample, q / ${TRAMPLE_SPAN.toFixed(1)}).r * inMap;
          float gl = dot(g1, vec3(.4)), cover = clamp(vS.a * 1.35 - vS.r * .55 + (gl - .32) * .9, 0., 1.);
          cover = smoothstep(.22, .66, cover) * (1. - churn * .92);
          vec3 col = mix(dirt * vec3(1.02, .93, .82), turf * vec3(1.05, .98, .80), cover);
          col *= 1. - churn * (.24 + .22 * smoothstep(.3, .6, d1.g));
          float rw = smoothstep(.25, .75, vS.g + (gl - .35) * .4); if (rw > .01) col = mix(col, rockAlbedo(tRock, vW, normalize(vWN), wx, wy), rw);
          col *= mix(1., .46, vS.b * (1. - .3 * gl)); gH = dot(mix(d1, g1, cover), vec3(.35)) * (1. - smoothstep(6., 26., dist)) - churn * .10 * d2.r;
          diffuseColor.rgb = col;`)
        .replace('#include <aomap_fragment>', ambient('vWN.y'))
        .replace('#include <normal_fragment_maps>', lite ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
          { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(gH) * r1 + dFdy(gH) * r2) * .034; normal = normalize(abs(dt) * normal - gr); }`);
    };
    m.customProgramCacheKey = () => `ground-${far}`;
    return m;
  }
  private makeWater() {
    const c = this.center(RIVER), g = new THREE.PlaneGeometry(420, 56, 60, 12).rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...G },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vW; uniform float uTime, uVib; uniform vec3 uSun, uSunColor; uniform sampler2D uSky;
        float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        vec3 nd(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f), du = 6.*f*(1.-f); float a = h(i), b = h(i+vec2(1,0)), c = h(i+vec2(0,1)), d = h(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y, du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
        void main(){
          vec2 p = vW.xz; vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; float fade = 1. / (1. + dist * .035);
          // Current runs across the valley; ripples shiver when the herd is close.
          vec2 g = nd(p * vec2(.55, 1.3) + vec2(-uTime * .9, uTime * .12)).yz * vec2(.55, 1.3) * .5 + nd(p * vec2(1.7, 3.1) + vec2(-uTime * 1.7, -uTime * .3)).yz * vec2(1.7, 3.1) * .16 + nd(p * 6.3 + vec2(-uTime * 2.6, uTime)).yz * 6.3 * .05 * (1. + uVib * 3.);
          float cd = length(p - cameraPosition.xz); g += normalize(p - cameraPosition.xz + .001) * sin(cd * 3.2 - uTime * 22.) * uVib * .16 * exp(-cd * .12);
          vec3 n = normalize(vec3(-g.x * fade * .55, 1., -g.y * fade * .55)); float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y) + .01;
          vec3 sky = textureLod(uSky, vec2(atan(r.x, r.z) / 6.28318530718 + .5, asin(clamp(r.y, 0., 1.)) / 3.14159265 + .5), 2.5).rgb;
          vec3 body = mix(vec3(.105, .085, .055), vec3(.20, .155, .10), smoothstep(.3, .8, nd(p * .35).x)); float s = pow(max(dot(r, uSun), 0.), 260.);
          float foam = smoothstep(.70, .86, nd(p * vec2(1.1, 3.) + vec2(-uTime * 1.6, 0.)).x) * .10;
          gl_FragColor = vec4(mix(body, sky, clamp(f * 1.15, 0., 1.)) + uSunColor * s * 11. * fade + foam, mix(.80, .97, f)); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(c, this.waterLevel, RIVER); mesh.renderOrder = 2; return mesh;
  }

  // ---- trample map: hooves and tyres churn the ground ----
  trample(x: number, z: number, amount: number, radius = 0) {
    const c = TRAMPLE_SPAN / TRAMPLE_N, gx = x / c, gz = z / c, r = Math.ceil(radius / c);
    if (!this.tInit || gx < this.tMinX || gz < this.tMinZ || gx >= this.tMinX + TRAMPLE_N || gz >= this.tMinZ + TRAMPLE_N) return;
    const ix = Math.floor(gx), iz = Math.floor(gz);
    for (let a = -r; a <= r + 1; a++) for (let b = -r; b <= r + 1; b++) {
      const w = Math.max(0, 1 - Math.hypot(ix + b + 0 - gx + 0.0, iz + a - gz) / (r + 1.2)); if (!w) continue;
      const k = ((iz + a) & (TRAMPLE_N - 1)) * TRAMPLE_N + ((ix + b) & (TRAMPLE_N - 1)); trampleData[k] = Math.min(255, trampleData[k] + amount * w * 255);
    }
    this.trampleDirty = true;
  }
  /** Slide the toroidal trample window and clear newly exposed texels. */
  moveTrample(x: number, z: number) {
    const c = TRAMPLE_SPAN / TRAMPLE_N, nx = Math.floor(x / c) - TRAMPLE_N / 2, nz = Math.floor(z / c) - TRAMPLE_N / 2;
    if (!this.tInit || Math.abs(nx - this.tMinX) >= TRAMPLE_N || Math.abs(nz - this.tMinZ) >= TRAMPLE_N) { trampleData.fill(0); this.tInit = true; this.trampleDirty = true; }
    else {
      const m = TRAMPLE_N - 1;
      for (let i = nz > this.tMinZ ? this.tMinZ : nz, n = Math.abs(nz - this.tMinZ); n > 0; n--, i++) trampleData.fill(0, (i & m) * TRAMPLE_N, (i & m) * TRAMPLE_N + TRAMPLE_N);
      for (let i = nx > this.tMinX ? this.tMinX : nx, n = Math.abs(nx - this.tMinX); n > 0; n--, i++) for (let r = 0; r < TRAMPLE_N; r++) trampleData[r * TRAMPLE_N + (i & m)] = 0;
      if (nx !== this.tMinX || nz !== this.tMinZ) this.trampleDirty = true;
    }
    this.tMinX = nx; this.tMinZ = nz;
    if (this.trampleDirty) { (G.uTrample.value as THREE.DataTexture).needsUpdate = true; this.trampleDirty = false; }
  }
}

/** Weathered sandstone: rounded boulders, or fluted, terraced buttes on a talus skirt. */
export function rockGeometry(seed: number, kind: 'boulder' | 'butte' | 'slab', detail = 2) {
  const R = rng(seed), o = R() * 90;
  if (kind === 'boulder') {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = new THREE.Vector3(); g.deleteAttribute('uv');
    const f3 = (x: number, y: number, z: number) => (vn(x + o, z + y * 1.7 + o) + vn(y + o * 2, x - z + o)) * 0.5;
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); const c = 0.82 / Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)), k = mix(1, c, 0.5) + 0.22 * f3(n.x * 1.7, n.y * 1.7, n.z * 1.7) + 0.08 * f3(n.x * 5, n.y * 5, n.z * 5); p.setXYZ(i, n.x * k, n.y * k, n.z * k); }
    g.computeVertexNormals(); return g;
  }
  const A = detail > 1 ? 54 : 28, H = detail > 1 ? 20 : 10, p: number[] = [], idx: number[] = [], ledges = Array.from({ length: 4 }, () => 0.3 + R() * 0.62), taper = kind === 'butte' ? 0.30 : 0.14;
  const ripple = (a: number, t: number) => { const c = Math.cos(a), s = Math.sin(a); return 0.20 * vn(c * 1.5 + o, s * 1.5 + o) + 0.11 * vn(c * 4 + o * 2, s * 4 + t * 0.8) + 0.055 * vn(c * 11 + o, s * 11 + t * 1.5) + 0.03 * vn(c * 24, s * 24 + t * 5); };
  for (let r = 0; r <= H; r++) for (let i = 0; i <= A; i++) {
    const t = r / H, a = ((i % A) / A) * Math.PI * 2, talus = 0.62 * Math.pow(Math.max(0, 1 - t / 0.30), 1.6); let step = 0; for (const l of ledges) step += 0.05 * smooth(l - 0.02, l + 0.02, t + 0.03 * vn(Math.cos(a) * 3 + o, Math.sin(a) * 3));
    const rad = (1 - taper * t - step + ripple(a, t) * (1 - talus)) * (1 + talus) * (r === H ? 0.92 : 1); p.push(Math.cos(a) * rad, t * 2 - 1 + (t > 0.9 ? 0.05 * vn(Math.cos(a) * 3 + o, Math.sin(a) * 3) : 0), Math.sin(a) * rad);
  }
  for (let r = 0; r < H; r++) for (let i = 0; i < A; i++) { const a = r * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const top = p.length / 3; p.push(0, 1.0, 0); for (let i = 0; i < A; i++) idx.push(H * (A + 1) + i, top, H * (A + 1) + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let r = 0; r <= H; r++) { const k = r * (A + 1), e = k + A, x = nn.getX(k) + nn.getX(e), y = nn.getY(k) + nn.getY(e), z = nn.getZ(k) + nn.getZ(e), l = Math.hypot(x, y, z) || 1; nn.setXYZ(k, x / l, y / l, z / l); nn.setXYZ(e, x / l, y / l, z / l); }
  return g;
}
