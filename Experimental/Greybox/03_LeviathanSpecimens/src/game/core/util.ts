/** Small, allocation-free helpers shared by the simulation and the renderer. */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (c: number, t: number, k: number, dt: number) => c + (t - c) * (1 - Math.exp(-k * dt));
export const approach = (c: number, t: number, step: number) =>
  c < t ? Math.min(t, c + step) : Math.max(t, c - step);
export const wrapA = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const dist2 = (ax: number, az: number, bx: number, bz: number) => {
  const dx = ax - bx,
    dz = az - bz;
  return dx * dx + dz * dz;
};
export const dist = (ax: number, az: number, bx: number, bz: number) => Math.sqrt(dist2(ax, az, bx, bz));

/** Distance from point p to the segment ab in the ground plane. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax,
    dz = bz - az;
  const l = dx * dx + dz * dz;
  const t = l > 1e-6 ? sat(((px - ax) * dx + (pz - az) * dz) / l) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/**
 * Forkable sfc32 generator. Every subsystem forks its own named stream, so the
 * same seed always reproduces the same run and adding a feature to one stream
 * never reshuffles another.
 */
export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;
  readonly key: string;
  constructor(key: string) {
    this.key = key;
    let h = 1779033703 ^ key.length;
    for (let i = 0; i < key.length; i++) {
      h = Math.imul(h ^ key.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    const mix = () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
    this.a = mix();
    this.b = mix();
    this.c = mix();
    this.d = mix();
    for (let i = 0; i < 12; i++) this.next();
  }
  next() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  chance(p: number) {
    return this.next() < p;
  }
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
  gauss() {
    return (this.next() + this.next() + this.next() + this.next() - 2) * 0.866;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }
  shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  weighted<T>(list: readonly T[], weight: (t: T) => number): T {
    let sum = 0;
    for (const t of list) sum += Math.max(0, weight(t));
    let k = this.next() * sum;
    for (const t of list) {
      k -= Math.max(0, weight(t));
      if (k <= 0) return t;
    }
    return list[list.length - 1];
  }
  fork(label: string) {
    return new Rng(this.key + "/" + label);
  }
}

/** 2D simplex noise with the usual fractal helpers. */
export class Noise {
  private p = new Uint8Array(512);
  constructor(rng: Rng) {
    const perm = Array.from({ length: 256 }, (_, i) => i);
    rng.shuffle(perm);
    for (let i = 0; i < 512; i++) this.p[i] = perm[i & 255];
  }
  s(x: number, y: number) {
    const p = this.p;
    const s = (x + y) * 0.3660254037844386;
    const i = Math.floor(x + s),
      j = Math.floor(y + s);
    const t = (i + j) * 0.21132486540518713;
    const x0 = x - i + t,
      y0 = y - j + t;
    const i1 = x0 > y0 ? 1 : 0,
      j1 = 1 - i1;
    const x1 = x0 - i1 + 0.21132486540518713,
      y1 = y0 - j1 + 0.21132486540518713;
    const x2 = x0 - 0.5773502691896257,
      y2 = y0 - 0.5773502691896257;
    const ii = i & 255,
      jj = j & 255;
    let n = 0;
    let q = 0.5 - x0 * x0 - y0 * y0;
    if (q > 0) n += q * q * q * q * grad(p[ii + p[jj]], x0, y0);
    q = 0.5 - x1 * x1 - y1 * y1;
    if (q > 0) n += q * q * q * q * grad(p[ii + i1 + p[jj + j1]], x1, y1);
    q = 0.5 - x2 * x2 - y2 * y2;
    if (q > 0) n += q * q * q * q * grad(p[ii + 1 + p[jj + 1]], x2, y2);
    return 70 * n;
  }
  fbm(x: number, y: number, oct = 4, gain = 0.5) {
    let a = 1,
      sum = 0,
      norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += a * this.s(x, y);
      norm += a;
      a *= gain;
      x = x * 2.03 + 17.1;
      y = y * 2.03 - 9.7;
    }
    return sum / norm;
  }
  ridged(x: number, y: number, oct = 4) {
    let a = 1,
      sum = 0,
      norm = 0;
    for (let i = 0; i < oct; i++) {
      const v = 1 - Math.abs(this.s(x, y));
      sum += a * v * v;
      norm += a;
      a *= 0.5;
      x = x * 2.03 + 11.3;
      y = y * 2.03 + 5.9;
    }
    return sum / norm;
  }
}
const D = 0.7071067811865476;
function grad(h: number, x: number, y: number) {
  switch (h & 7) {
    case 0:
      return (x + y) * D * 1.41;
    case 1:
      return (x - y) * D * 1.41;
    case 2:
      return (-x + y) * D * 1.41;
    case 3:
      return (-x - y) * D * 1.41;
    case 4:
      return x * 1.41;
    case 5:
      return -x * 1.41;
    case 6:
      return y * 1.41;
    default:
      return -y * 1.41;
  }
}
