// GPU-instanced skinning for the herd. Bone palettes live in one float texture (one row
// per animal), four LOD meshes index into it, and dedicated shadow proxies keep the
// shadow pass cheap. All vertex work happens in patched standard materials.
import * as THREE from 'three';
import packUrl from '../assets/bison.pack.bin?url';
import colorUrl from '../assets/bison-color.jpg?url';
import normalUrl from '../assets/bison-normal.jpg?url';
import ormUrl from '../assets/bison-orm.jpg?url';
import { BONE_COUNT, TEX_STRIDE, TEX_W } from './animator';

export interface BisonAssets { lods: THREE.BufferGeometry[]; tris: number[]; color: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture; range: number }

export async function dataBuffer(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  const bin = atob(url.slice(url.indexOf(',') + 1)), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function loadBison(): Promise<BisonAssets> {
  const tl = new THREE.TextureLoader();
  const [pack, color, normal, orm] = await Promise.all([dataBuffer(packUrl), tl.loadAsync(colorUrl), tl.loadAsync(normalUrl), tl.loadAsync(ormUrl)]);
  const head = new Uint32Array(pack, 0, 4), range = head[1], n = head[3];
  if (head[0] !== 0x32534942 || head[2] !== BONE_COUNT) throw new Error('Bison pack does not match the rig');
  const dir = new Uint32Array(pack, 16, n * 2), lods: THREE.BufferGeometry[] = [], tris: number[] = [];
  let o = 16 + n * 8;
  for (let i = 0; i < n; i++) {
    const v = dir[i * 2], k = dir[i * 2 + 1], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(pack, o, v * 4), 4, true)); o += v * 8;
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(pack, o, v * 4), 4, true)); o += v * 4;
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(pack, o, v * 2), 2, true)); o += v * 4;
    g.setAttribute('aJi', new THREE.BufferAttribute(new Uint8Array(pack, o, v * 4), 4, false)); o += v * 4;
    g.setAttribute('aJw', new THREE.BufferAttribute(new Uint8Array(pack, o, v * 4), 4, true)); o += v * 4;
    g.setAttribute('aMask', new THREE.BufferAttribute(new Uint8Array(pack, o, v * 4), 4, true)); o += v * 4;
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(pack, o, k), 1)); o += (k * 2 + 3) & ~3;
    lods.push(g); tris.push(k / 3);
  }
  for (const t of [color, normal, orm]) { t.flipY = false; t.anisotropy = 4; }
  color.colorSpace = THREE.SRGBColorSpace;
  return { lods, tris, color, normal, orm, range };
}

const SKIN_PARS = /* glsl */ `
attribute vec4 aJi; attribute vec4 aJw; attribute vec4 aMask; attribute vec4 aSlot;
uniform highp sampler2D uBones; uniform float uRange;
vec4 bkA, bkB, bkC, bkTint, bkLoad, bkMisc;
void bisonPalette(){
  int row = int(aSlot.x + .5); bkA = vec4(0.); bkB = vec4(0.); bkC = vec4(0.);
  for (int k = 0; k < 4; k++) {
    float w = aJw[k]; if (w <= 0.) continue; int c = int(aJi[k] + .5) * 3;
    bkA += w * texelFetch(uBones, ivec2(c, row), 0); bkB += w * texelFetch(uBones, ivec2(c + 1, row), 0); bkC += w * texelFetch(uBones, ivec2(c + 2, row), 0);
  }
  bkTint = texelFetch(uBones, ivec2(${BONE_COUNT * 3}, row), 0); bkLoad = texelFetch(uBones, ivec2(${BONE_COUNT * 3 + 1}, row), 0); bkMisc = texelFetch(uBones, ivec2(${BONE_COUNT * 3 + 2}, row), 0);
}
vec3 bisonPos(vec3 p, vec3 n){
  // Muscle bellies swell under load; long hair streams and ripples with speed.
  float L = p.x > 0. ? bkLoad.x : bkLoad.y, H = p.x > 0. ? bkLoad.z : bkLoad.w;
  p += n * (aMask.g * L * .026 + aMask.b * H * .030);
  float run = clamp(bkMisc.x / 14., 0., 1.), t = bkMisc.w;
  float wave = sin(t * 11. + p.z * 9. + p.y * 5.) + .6 * sin(t * 17. - p.z * 15. + p.x * 8. + bkMisc.y);
  p += aMask.r * run * (n * wave * .0075 + vec3(0., .003 * wave, -.012 * (1. + .5 * wave)));
  vec4 q = vec4(p, 1.); return vec3(dot(bkA, q), dot(bkB, q), dot(bkC, q)) + aSlot.yzw;
}
vec3 bisonNormal(vec3 n){ return normalize(vec3(dot(bkA.xyz, n), dot(bkB.xyz, n), dot(bkC.xyz, n))); }
`;

export interface HerdUniforms { uBones: { value: THREE.DataTexture }; uRange: { value: number }; uSun: { value: THREE.Vector3 }; uSunColor: { value: THREE.Color }; uDustColor: { value: THREE.Color }; uXray: { value: number } }

/**
 * Hair strands for animals within arm's reach of the lens. Each instance is one shell;
 * strands are cells in rest-pose space, so they stay rooted while the body moves.
 */
export function makeFur(a: BisonAssets, u: HerdUniforms) {
  const m = new THREE.MeshLambertMaterial({ map: a.color });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${SKIN_PARS}\nvarying vec4 vMask; varying vec4 vTint; varying vec3 vRest; varying float vK;`)
      .replace('#include <beginnormal_vertex>', `bisonPalette(); vec3 objectNormal = bisonNormal(normal);`)
      .replace('#include <begin_vertex>', `vec3 rest = position * uRange; float k = aSlot.y, len = smoothstep(.25, .9, aMask.r) * aSlot.z * .052; vec3 lay = normalize(normal + vec3(0., -.55, -.75) * k); vRest = rest; vK = k; vMask = aMask; vTint = bkTint; vec3 transformed = bisonPos(rest + lay * len * k, normal) - aSlot.yzw;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMask; varying vec4 vTint; varying vec3 vRest; varying float vK; uniform vec3 uSun, uSunColor, uDustColor; float fh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <map_fragment>', `
        vec3 q = vRest * vec3(118., 86., 118.) + vec3(0., 0., vRest.y * 14.), c = floor(q), f = fract(q) - .5; float hgt = .35 + .65 * fh(c); if (vK > hgt || length(f.xz) > .52 * (1. - vK / hgt) + .10) discard;
        #include <map_fragment>
        diffuseColor.rgb *= vTint.rgb * (.62 + .62 * vK) * (.82 + .36 * fh(c + 7.)); diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor, vTint.a * .22 * vK);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse += diffuseColor.rgb * .30; vec3 bv = normalize(vViewPosition), bs = normalize((viewMatrix * vec4(uSun, 0.)).xyz); float rim = pow(1. - abs(dot(normal, bv)), 1.6), th = pow(clamp(dot(-bv, bs) * .5 + .5, 0., 1.), 3.); reflectedLight.directDiffuse += uSunColor * rim * th * vK * (diffuseColor.rgb * 1.5 + .03);`);
  };
  m.customProgramCacheKey = () => 'bison-fur'; return m;
}

export function makeCoat(a: BisonAssets, u: HerdUniforms, near: boolean) {
  const m = new THREE.MeshStandardMaterial({ map: a.color, roughness: 1, metalness: 0, roughnessMap: near ? a.orm : null, aoMap: a.orm, aoMapIntensity: 0.85, side: THREE.DoubleSide, envMapIntensity: 1.35 });
  if (near) { m.normalMap = a.normal; m.normalScale.set(0.9, 0.9); }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN_PARS}\nvarying vec4 vMask; varying vec4 vTint; varying vec3 vWorld;`)
      .replace('#include <beginnormal_vertex>', `bisonPalette(); vec3 objectNormal = bisonNormal(normal);`)
      .replace('#include <begin_vertex>', `vec3 transformed = bisonPos(position * uRange, normal); vMask = aMask; vTint = bkTint; vWorld = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vMask; varying vec4 vTint; varying vec3 vWorld; uniform vec3 uSun, uSunColor, uDustColor; uniform float uXray;
float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= vTint.rgb;
        ${near ? `{ float fw = clamp(1.2 - length(fwidth(vMapUv)) * 900., 0., 1.); float hr = hn(vMapUv * vec2(760., 300.)) * .55 + hn(vMapUv * vec2(1900., 700.) + 7.) * .45, bl = hn(vMapUv * 34.) - .5; diffuseColor.rgb *= 1. + ((hr - .5) * .55 * fw + bl * .24) * (1. - .55 * vMask.r); }` : ''}
        // Trail dust cakes the legs and lies along upward-facing hair.
        float cake = clamp(vMask.a * (.35 + vTint.a) + vTint.a * .28 * vMask.r, 0., .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDustColor * (.55 + .6 * dot(diffuseColor.rgb, vec3(.4))), cake * .62);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.62, .96, vMask.r);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // Fur transmits and scatters low sun around the silhouette.
        vec3 bv = normalize(vViewPosition); vec3 bs = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
        float rim = pow(1. - clamp(dot(normal, bv), 0., 1.), 2.6), through = pow(clamp(dot(-bv, bs) * .5 + .5, 0., 1.), 3.);
        float wrapL = clamp((dot(normal, bs) + .45) / 1.45, 0., 1.);
        reflectedLight.directDiffuse += uSunColor * (vMask.r * .75 + .25) * rim * (through * 1.25 + wrapL * .28) * (diffuseColor.rgb * 1.8 + .06);`);
  };
  m.customProgramCacheKey = () => `bison-${near}`;
  return m;
}

export function makeDepth(u: HerdUniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${SKIN_PARS}`).replace('#include <begin_vertex>', `bisonPalette(); vec3 transformed = bisonPos(position * uRange, normal);`);
  };
  m.customProgramCacheKey = () => 'bison-depth';
  return m;
}

/** Same vertices, but only the triangles that actually carry long hair. */
function furred(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry(), mask = src.attributes.aMask.array as Uint8Array, idx = src.index!.array, out: number[] = [];
  for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]);
  for (let i = 0; i < idx.length; i += 3) if (mask[idx[i] * 4] > 64 && mask[idx[i + 1] * 4] > 64 && mask[idx[i + 2] * 4] > 64) out.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(out), 1)); return g;
}

function instanced(src: THREE.BufferGeometry, capacity: number) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index); const slots = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  slots.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSlot', slots); g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return g;
}

const FUR_RANGE = 10, FUR_MAX = 7, clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export class HerdRenderer {
  readonly data: Float32Array; readonly texture: THREE.DataTexture; readonly group = new THREE.Group(); readonly uniforms: HerdUniforms;
  readonly counts = [0, 0, 0, 0];
  private geo: THREE.InstancedBufferGeometry[] = []; private shadowGeo: THREE.InstancedBufferGeometry[] = []; private shadowCount = [0, 0];
  private shell: THREE.InstancedBufferGeometry | null = null; private shellCount = 0;
  range = [13, 34, 95];
  shadowRange = 70;

  constructor(assets: BisonAssets, readonly capacity: number, extra = 0, private shells = 0) {
    const slots = capacity + extra;
    this.data = new Float32Array(TEX_STRIDE * capacity);
    this.texture = new THREE.DataTexture(this.data, TEX_W, capacity, THREE.RGBAFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    this.uniforms = { uBones: { value: this.texture }, uRange: { value: assets.range }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 0.8, 0.5) }, uDustColor: { value: new THREE.Color(0.62, 0.42, 0.25) }, uXray: { value: 0 } };
    const near = makeCoat(assets, this.uniforms, true), far = makeCoat(assets, this.uniforms, false), depth = makeDepth(this.uniforms);
    assets.lods.forEach((src, i) => {
      const g = instanced(src, slots), m = new THREE.Mesh(g, i < 2 ? near : far);
      m.frustumCulled = false; m.receiveShadow = i < 3; m.castShadow = false; this.geo.push(g); this.group.add(m);
    });
    if (shells) { const g = (this.shell = instanced(furred(assets.lods[1]), shells * FUR_MAX)), m = new THREE.Mesh(g, makeFur(assets, this.uniforms)); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 3; this.group.add(m); }
    [1, 2].forEach((lod, i) => {
      const g = instanced(assets.lods[lod], slots), m = new THREE.Mesh(g, far);
      m.customDepthMaterial = depth; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
      m.onBeforeShadow = () => { g.instanceCount = this.shadowCount[i]; }; m.onAfterShadow = () => { g.instanceCount = 0; };
      this.shadowGeo.push(g); this.group.add(m);
    });
  }
  begin() { this.counts.fill(0); this.shadowCount.fill(0); this.shellCount = 0; }
  /** Grow hair on an animal this close to the camera. */
  fur(slot: number, distance: number) {
    const g = this.shell; if (!g || distance > FUR_RANGE) return; const n = this.shells, fade = clamp01((FUR_RANGE - distance) / 3.5);
    for (let i = 1; i <= n && this.shellCount < n * FUR_MAX; i++) this.put(g, this.shellCount++, slot, i / n, fade, 0);
  }
  /** Queue an animal for drawing at a camera distance. */
  add(slot: number, distance: number, visible: boolean, ox = 0, oy = 0, oz = 0) {
    const lod = distance < this.range[0] ? 0 : distance < this.range[1] ? 1 : distance < this.range[2] ? 2 : 3;
    if (visible) this.put(this.geo[lod], this.counts[lod]++, slot, ox, oy, oz);
    if (distance < this.shadowRange) { const k = lod === 0 ? 0 : 1; this.put(this.shadowGeo[k], this.shadowCount[k]++, slot, ox, oy, oz); }
  }
  private put(g: THREE.BufferGeometry, i: number, slot: number, x: number, y: number, z: number) { const a = g.attributes.aSlot.array as Float32Array, k = i * 4; a[k] = slot; a[k + 1] = x; a[k + 2] = y; a[k + 3] = z; }
  end() {
    this.geo.forEach((g, i) => { g.instanceCount = this.counts[i]; g.attributes.aSlot.needsUpdate = true; });
    this.shadowGeo.forEach((g) => { g.attributes.aSlot.needsUpdate = true; }); if (this.shell) { this.shell.instanceCount = this.shellCount; if (this.shellCount) this.shell.attributes.aSlot.needsUpdate = true; }
    this.texture.needsUpdate = true;
  }
}
