import * as T from 'three';
import { Rng } from '../sim/rng';

// Every texture is generated at start-up; nothing is downloaded.

/** Tileable value noise built from upsampled random grids, which is far cheaper than per-pixel fbm. */
export function tileNoise(size: number, first: number, octaves: number, rng: Rng, gain = 0.55): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++, amp *= gain) {
    const n = first << o, g = Float32Array.from({ length: n * n }, () => rng.f());
    sum += amp;
    for (let y = 0; y < size; y++) {
      const v = (y / size) * n, j = v | 0, fy = v - j, sy = fy * fy * (3 - 2 * fy), a = j * n, b = ((j + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * n, i = u | 0, fx = u - i, sx = fx * fx * (3 - 2 * fx), k = (i + 1) % n;
        const p = g[a + i] + (g[a + k] - g[a + i]) * sx, q = g[b + i] + (g[b + k] - g[b + i]) * sx;
        out[y * size + x] += amp * (p + (q - p) * sy);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function finish(t: T.Texture, aniso = 8) {
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Machined-panel detail: normal in RG, cavity in B, grime in A. */
export function detailTexture(S = 1024): T.Texture {
  const rng = new Rng('panels'), H = new Float32Array(S * S), w = S - 1;
  const put = (x: number, y: number, h: number) => (H[((y & w) * S) + (x & w)] += h);
  const leaves: number[][] = [];
  const split = (x: number, y: number, a: number, b: number, d: number) => {
    const k = S / 1024;
    if (d > 5 || (a < 420 * k && b < 420 * k && rng.chance(0.4)) || a < 150 * k || b < 130 * k) return void leaves.push([x, y, a, b]);
    if (a > b * rng.range(0.7, 1.4)) {
      const c = Math.round(a * rng.range(0.3, 0.7));
      split(x, y, c, b, d + 1);
      split(x + c, y, a - c, b, d + 1);
    } else {
      const c = Math.round(b * rng.range(0.3, 0.7));
      split(x, y, a, c, d + 1);
      split(x, y + c, a, b - c, d + 1);
    }
  };
  split(0, 0, S, S, 0);
  for (const [x, y, a, b] of leaves) {
    const lift = rng.pick([0, 0, 0.05, 0.1]);
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const d = Math.min(i, j, a - 1 - i, b - 1 - j);
        put(x + i, y + j, d < 1 ? -0.7 : d < 3 ? lift - 0.12 : lift);
      }
    const kind = rng.f();
    const rivet = (cx: number, cy: number, r: number) => {
      for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
        const q = Math.hypot(i, j) / r;
        put(cx + i, cy + j, q < 1 ? 0.5 * Math.sqrt(1 - q * q) : q < 1.35 ? -0.18 : 0);
      }
    };
    if (kind < 0.55) {
      const m = 13, gap = rng.int(26, 44);
      for (let i = m; i < a - m + 1; i += gap) (rivet(x + i, y + m, 4), rivet(x + i, y + b - m, 4));
      if (rng.chance(0.4)) for (let j = m + gap; j < b - m - 8; j += gap) (rivet(x + m, y + j, 4), rivet(x + a - m, y + j, 4));
    }
    if (kind > 0.5 && kind < 0.72 && a > 90 && b > 70) {
      const n = Math.floor((b - 44) / 13);
      for (let q = 0; q < n; q++) for (let i = 24; i < a - 24; i++) for (let j = 0; j < 6; j++) put(x + i, y + 22 + q * 13 + j, j < 1 ? 0.35 : -0.75);
    } else if (kind >= 0.72 && kind < 0.86 && a > 80 && b > 80) {
      // Access hatch.
      for (let j = 20; j < b - 20; j++) for (let i = 20; i < a - 20; i++) {
        const d = Math.min(i - 20, j - 20, a - 21 - i, b - 21 - j);
        put(x + i, y + j, d < 2 ? -0.7 : d < 5 ? 0.12 : 0.22);
      }
      for (const [i, j] of [[30, 30], [a - 30, 30], [30, b - 30], [a - 30, b - 30]]) rivet(x + i, y + j, 5);
    } else if (kind >= 0.86) for (let i = 14; i < a - 14; i++) if (i % 22 < 8) for (let j = 14; j < b - 14; j++) put(x + i, y + j, 0.3);
  }
  const dents = tileNoise(S, 12, 3, rng), grime = tileNoise(S, 5, 6, rng, 0.62), fine = tileNoise(S, 128, 2, rng);
  for (let k = 0; k < H.length; k++) H[k] += (dents[k] - 0.5) * 0.9 + (fine[k] - 0.5) * 0.07;
  for (let s = 0; s < 260; s++) {
    let x = rng.f() * S, y = rng.f() * S;
    const a = rng.f() * 6.28, n = rng.int(20, 130), h = -rng.range(0.05, 0.22);
    for (let i = 0; i < n; i++) (put(x | 0, y | 0, h), (grime[((y | 0) & w) * S + ((x | 0) & w)] += 0.12), (x += Math.cos(a)), (y += Math.sin(a)));
  }
  const px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x, l = H[y * S + ((x - 1) & w)], r = H[y * S + ((x + 1) & w)], u = H[((y - 1) & w) * S + x], d = H[((y + 1) & w) * S + x];
    const nx = (l - r) * 0.85, ny = (u - d) * 0.85, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    px[k * 4] = 128 + 127 * nx * il;
    px[k * 4 + 1] = 128 + 127 * ny * il;
    px[k * 4 + 2] = 255 * Math.min(1, Math.max(0.4, 0.98 + Math.min(0, H[k] + 0.3) * 0.75));
    px[k * 4 + 3] = 255 * Math.min(1, Math.max(0, (grime[k] - 0.5) * 1.9 + 0.5));
  }
  return finish(new T.DataTexture(px, S, S, T.RGBAFormat));
}

/** General-purpose tiling noise: four decorrelated channels. */
export function noiseTexture(S = 256): T.Texture {
  const rng = new Rng('noise'), c = [4, 8, 16, 6].map((f, i) => tileNoise(S, f, i === 2 ? 3 : 5, rng, 0.58)), px = new Uint8Array(S * S * 4);
  for (let k = 0; k < S * S; k++) for (let i = 0; i < 4; i++) px[k * 4 + i] = 255 * Math.min(1, Math.max(0, (c[i][k] - 0.5) * 1.8 + 0.5));
  return finish(new T.DataTexture(px, S, S, T.RGBAFormat));
}

/** 2×2 atlas of billowing puffs: density in A, a fake surface normal in RG. */
export function puffTexture(S = 512): T.Texture {
  const rng = new Rng('puffs'), px = new Uint8Array(S * S * 4), h = S / 2, D = new Float32Array(h * h);
  for (let q = 0; q < 4; q++) {
    const lobes = Array.from({ length: 13 }, () => {
      const a = rng.f() * 6.28, d = rng.f() ** 0.7 * 0.5;
      return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0.24, 0.46)];
    }), n = tileNoise(h, 5, 5, rng, 0.6);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const u = (x / h) * 2 - 1, v = (y / h) * 2 - 1, wob = (n[y * h + x] - 0.5) * 0.55;
      let d = 0;
      for (const [a, b, r] of lobes) {
        const k = 1 - Math.hypot(u - a, v - b) / (r + wob * 0.4);
        if (k > 0) d = Math.max(d, Math.sqrt(k) * 0.9 + wob * 0.5);
      }
      D[y * h + x] = Math.max(0, d) * Math.min(1, Math.max(0, (1 - Math.hypot(u, v)) * 4));
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const at = (i: number, j: number) => D[Math.min(h - 1, Math.max(0, j)) * h + Math.min(h - 1, Math.max(0, i))];
      const nx = (at(x - 3, y) - at(x + 3, y)) * 2.2, ny = (at(x, y - 3) - at(x, y + 3)) * 2.2, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const k = ((y + (q > 1 ? h : 0)) * S + x + (q % 2) * h) * 4;
      px[k] = 128 + 127 * nx * il;
      px[k + 1] = 128 + 127 * ny * il;
      px[k + 2] = 255 * n[y * h + x];
      px[k + 3] = 255 * Math.min(1, D[y * h + x] * 1.05);
    }
  }
  const t = finish(new T.DataTexture(px, S, S, T.RGBAFormat), 1);
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  return t;
}

/** 2×2 atlas of fracture patterns. R = crack depth, G = distance from the centre at which it opens. */
export function crackTexture(S = 1024): T.Texture {
  const rng = new Rng('cracks'), h = S / 2, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let q = 0; q < 4; q++) {
    g.save();
    g.beginPath();
    g.rect((q % 2) * h, (q >> 1) * h, h, h);
    g.clip();
    g.translate((q % 2) * h + h / 2, (q >> 1) * h + h / 2);
    const R = h * 0.48, main = 9 + q;
    const walk = (x: number, y: number, a: number, w: number, len: number, d: number) => {
      const home = a;
      for (let s = 0; s < len; ) {
        const st = rng.range(5, 17);
        a = home + rng.range(-0.62, 0.62);
        const nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st, k = 1 - s / len;
        for (const [m, c] of [[2.5, 0.3], [1, 1]]) {
          g.strokeStyle = `rgba(255,0,0,${c * (0.35 + 0.65 * k)})`;
          g.lineWidth = Math.max(0.8, w * k * m);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(nx, ny);
          g.stroke();
        }
        x = nx;
        y = ny;
        s += st;
        if (d < 3 && rng.chance(0.2)) walk(x, y, a + rng.sign() * rng.range(0.5, 1.15), w * k * 0.62, (len - s) * rng.range(0.35, 0.8), d + 1);
        if (Math.hypot(x, y) > R) break;
      }
    };
    for (let i = 0; i < main; i++) walk(0, 0, ((i + rng.range(-0.3, 0.3)) / main) * 6.283, rng.range(5, 9), R * rng.range(0.7, 1.05), 0);
    // Concentric breaks tie the spokes into slabs.
    for (const r of [0.22, 0.4, 0.62]) for (let a = rng.f(); a < 6.2; a += rng.range(0.5, 1.4)) walk(Math.cos(a) * R * r, Math.sin(a) * R * r, a + 1.57 * rng.sign(), 3.4 * (1 - r * 0.6), R * rng.range(0.15, 0.4), 2);
    g.restore();
  }
  return finish(new T.CanvasTexture(cv), 4);
}
