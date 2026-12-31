// Uniforms and quality settings shared by every system.
import * as THREE from 'three';

export const SUN = new THREE.Vector3(Math.sin(1.02) * Math.cos(0.34), Math.sin(0.34), Math.cos(1.02) * Math.cos(0.34)).normalize();
export const SUN_COLOR = new THREE.Color(1.0, 0.70, 0.40);

export const TRAMPLE_N = 256, TRAMPLE_SPAN = 192;
export const trampleData = new Uint8Array(TRAMPLE_N * TRAMPLE_N);
const trampleTex = new THREE.DataTexture(trampleData, TRAMPLE_N, TRAMPLE_N, THREE.RedFormat, THREE.UnsignedByteType);
trampleTex.wrapS = trampleTex.wrapT = THREE.RepeatWrapping; trampleTex.magFilter = trampleTex.minFilter = THREE.LinearFilter; trampleTex.needsUpdate = true;

/** Global uniforms; materials reference these objects directly. */
export const G = {
  uTime: { value: 0 },
  uSun: { value: SUN },
  uSunColor: { value: SUN_COLOR },
  uFocus: { value: new THREE.Vector3() },
  uTrample: { value: trampleTex as THREE.Texture },
  uVib: { value: 0 },
  uFlash: { value: 0 },
  uSky: { value: null as THREE.Texture | null },
  uWind: { value: new THREE.Vector2(0.9, -0.35) },
};

export type Tier = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality { tier: Tier; soft?: boolean; herd: number; ratio: number; msaa: number; shadow: number; aniso: number; grass: number; particles: number; dustScale: number }
export const TIERS: Record<Tier, Quality> = {
  low: { tier: 'low', herd: 80, ratio: 0.75, msaa: 0, shadow: 1024, aniso: 1, grass: 2600, particles: 0.45, dustScale: 0.34 },
  medium: { tier: 'medium', herd: 140, ratio: 1, msaa: 2, shadow: 1536, aniso: 2, grass: 7000, particles: 0.75, dustScale: 0.4 },
  high: { tier: 'high', herd: 200, ratio: 1.25, msaa: 4, shadow: 2048, aniso: 8, grass: 13000, particles: 1, dustScale: 0.5 },
  ultra: { tier: 'ultra', herd: 260, ratio: 1.75, msaa: 4, shadow: 3072, aniso: 8, grass: 20000, particles: 1.35, dustScale: 0.5 },
};
const isSoftware = (name: string) => /swiftshader|llvmpipe|software|basic render/.test(name);
export function softwareGL(gl: WebGL2RenderingContext | WebGLRenderingContext) { const e = gl.getExtension('WEBGL_debug_renderer_info'); return isSoftware(String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase()); }
export function detectTier(gl: WebGL2RenderingContext | WebGLRenderingContext): Tier {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  if (isSoftware(name)) return 'low';
  const mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent);
  if (mobile || /mali|adreno|powervr/.test(name)) return 'low';
  if (/rtx|radeon rx|geforce gtx 1[0-9]|apple m[1-9]|arc a/.test(name)) return 'high';
  if (/intel|uhd|iris/.test(name)) return 'medium';
  return 'high';
}

export const rand = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const damp = (a: number, b: number, r: number, dt: number) => a + (b - a) * (1 - Math.exp(-r * dt));
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const hash = (x: number, z: number) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
/** Smooth value noise in [-1, 1]. */
export function vn(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Sky/ground bounce for rough surfaces, which skip image-based lighting entirely. */
export const ambient = (ny: string) => `#include <aomap_fragment>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(.19, .135, .10), vec3(.42, .385, .41), clamp(${ny} * .5 + .5, 0., 1.));`;

// Explicit gradients let callers sample rock inside a branch without breaking mip selection.
export const ROCK_GLSL = /* glsl */ `
vec3 rockAlbedo(sampler2D t, vec3 w, vec3 n, vec3 dx, vec3 dy){
  float warp = sin(w.x * .05 + w.z * .043) * 1.4; vec3 b = pow(abs(n), vec3(4.)); b /= b.x + b.y + b.z; vec3 a;
  #ifdef ROCK_FAST
    if (b.y > .55) a = textureGrad(t, w.xz * .07, dx.xz * .07, dy.xz * .07).rgb; else if (b.x > b.z) a = textureGrad(t, vec2(w.z, w.y + warp) * .055, dx.zy * .055, dy.zy * .055).rgb; else a = textureGrad(t, vec2(w.x, w.y + warp) * .055, dx.xy * .055, dy.xy * .055).rgb;
  #else
    a = textureGrad(t, vec2(w.z, w.y + warp) * .055, dx.zy * .055, dy.zy * .055).rgb * b.x + textureGrad(t, vec2(w.x, w.y + warp) * .055, dx.xy * .055, dy.xy * .055).rgb * b.z + textureGrad(t, w.xz * .07, dx.xz * .07, dy.xz * .07).rgb * b.y;
  #endif
  vec3 m = textureGrad(t, vec2(w.x + w.z, w.y * 1.6 + warp) * .013, vec2(dx.x + dx.z, dx.y * 1.6) * .013, vec2(dy.x + dy.z, dy.y * 1.6) * .013).rgb;
  float band = .5 + .5 * sin((w.y + warp) * .55 + sin(w.y * 1.7) * .8);
  vec3 c = a * (m * 1.25 + .42) * mix(vec3(.98, .80, .70), vec3(1.16, 1.03, .88), band);
  c = mix(vec3(dot(c, vec3(.36, .42, .22))), c, .66) * vec3(1.16, 1.12, 1.06); return mix(c, vec3(.56, .39, .245), smoothstep(.72, .97, n.y) * .6);
}`;
