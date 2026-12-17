// Small deterministic helpers shared by every generator in the project.
// Everything in the scene is procedural: no textures, no image files.

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const fract = (x) => x - Math.floor(x);
export const sign = (x) => (x < 0 ? -1 : 1);

// Mulberry32 — tiny, fast, deterministic PRNG.
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => {
    // Box–Muller, clamped
    const u = Math.max(1e-6, f());
    const v = f();
    return clamp(Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v), -2.5, 2.5) / 2.5;
  };
  return f;
}

// ---- 2D value noise (deterministic, seedable) --------------------------------
function hash2(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}
// Fractal brownian motion in [-1, 1]
export function fbm(x, y, octaves = 4, seed = 0, lacunarity = 2.03, gain = 0.5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (noise2(x * freq, y * freq, seed + i * 17) * 2 - 1);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}
// Ridged noise in [0, 1] — sharp crests, soft valleys.
export function ridged(x, y, octaves = 4, seed = 0, lacunarity = 2.1, gain = 0.5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0, weight = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise2(x * freq, y * freq, seed + i * 31) * 2 - 1);
    n *= n;
    sum += n * amp * weight;
    weight = clamp(n * 1.6, 0, 1);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}
// Tileable fbm for surface undulation (period = 1 in noise space)
export function fbmTile(x, y, period, octaves = 3, seed = 0) {
  // Blend 4 samples across the wrap seam so the value is continuous on a torus.
  const wx = x / period, wy = y / period;
  const ix = Math.floor(wx), iy = Math.floor(wy);
  const fx = wx - ix, fy = wy - iy;
  const s = (cx, cy, ox, oy) =>
    fbm((cx + ox * period) * 1.0, (cy + oy * period) * 1.0, octaves, seed + ox * 101 + oy * 53);
  const a = s(ix, iy, 0, 0), b = s(ix + 1, iy, -1, 0), c = s(ix, iy + 1, 0, -1), d = s(ix + 1, iy + 1, -1, -1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

// ---- 3D value noise ------------------------------------------------------------
function hash3(ix, iy, iz, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(iz | 0, 2147483647) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const h = (a, b, c) => hash3(ix + a, iy + b, iz + c, seed);
  const x00 = lerp(h(0, 0, 0), h(1, 0, 0), ux), x10 = lerp(h(0, 1, 0), h(1, 1, 0), ux);
  const x01 = lerp(h(0, 0, 1), h(1, 0, 1), ux), x11 = lerp(h(0, 1, 1), h(1, 1, 1), ux);
  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}
export function fbm3(x, y, z, octaves = 3, seed = 0) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * (noise3(x * freq, y * freq, z * freq, seed + i * 19) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

// ---- Colour helpers (all colours flow through THREE.Color, sRGB hex in) -------
export function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(lerp(ar, br, t)), g = Math.round(lerp(ag, bg, t)), bl = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | bl;
}
// Shortest-path hue interpolation in RGB keyed by a palette array (dark→light).
export function ramp(palette, t) {
  const x = clamp(t, 0, 1) * (palette.length - 1);
  const i = Math.min(palette.length - 2, Math.floor(x));
  return mixHex(palette[i], palette[i + 1], x - i);
}
export function shade(hex, f) {
  return f >= 0 ? mixHex(hex, 0xffffff, f) : mixHex(hex, 0x000000, -f);
}
