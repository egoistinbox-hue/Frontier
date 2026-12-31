// Seeded randomness, gradient noise and the few scalar helpers the simulation shares.

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrapPi = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU);
export const approach = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  s: number;
  constructor(seed: number | string) {
    this.s = typeof seed === 'string' ? hashSeed(seed) : seed >>> 0;
  }
  f() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.f();
  }
  /** Inclusive integer range. */
  int(a: number, b: number) {
    return a + Math.floor(this.f() * (b - a + 1));
  }
  chance(p: number) {
    return this.f() < p;
  }
  sign() {
    return this.f() < 0.5 ? -1 : 1;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.f() * list.length)];
  }
  shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.f() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  weighted<T>(items: readonly T[], weight: (t: T) => number): T {
    let sum = 0;
    for (const it of items) sum += weight(it);
    let k = this.f() * sum;
    for (const it of items) if ((k -= weight(it)) <= 0) return it;
    return items[items.length - 1];
  }
  gauss() {
    return Math.sqrt(-2 * Math.log(1 - this.f() * 0.999999)) * Math.cos(TAU * this.f());
  }
  /** Beta(a, b) sample, used by the Thompson-sampling tactic selector. */
  beta(a: number, b: number) {
    const x = this.gamma(a);
    return x / (x + this.gamma(b));
  }
  private gamma(k: number): number {
    if (k < 1) return this.gamma(k + 1) * Math.pow(this.f() || 1e-9, 1 / k);
    const d = k - 1 / 3,
      c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = this.gauss(),
        v = (1 + c * x) ** 3;
      if (v > 0 && Math.log(this.f() || 1e-9) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
    }
  }
  fork(tag: string) {
    return new Rng(hashSeed(tag + ':' + this.s));
  }
}

export class Noise {
  private p = new Uint8Array(512);
  constructor(rng: Rng) {
    const base = rng.shuffle(Array.from({ length: 256 }, (_, i) => i));
    for (let i = 0; i < 512; i++) this.p[i] = base[i & 255];
  }
  private g(h: number, x: number, y: number) {
    switch (h & 7) {
      case 0: return x + y;
      case 1: return x - y;
      case 2: return -x + y;
      case 3: return -x - y;
      case 4: return 1.414 * x;
      case 5: return -1.414 * x;
      case 6: return 1.414 * y;
      default: return -1.414 * y;
    }
  }
  /** Gradient noise, roughly −1…1. */
  n2(x: number, y: number) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const p = this.p, X = xi & 255, Y = yi & 255;
    const a = p[X] + Y, b = p[X + 1] + Y;
    return lerp(
      lerp(this.g(p[a], fx, fy), this.g(p[b], fx - 1, fy), u),
      lerp(this.g(p[a + 1], fx, fy - 1), this.g(p[b + 1], fx - 1, fy - 1), u),
      v,
    );
  }
  fbm(x: number, y: number, oct: number) {
    let s = 0, a = 1, w = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.n2(x, y);
      w += a;
      a *= 0.5;
      x = x * 2.03 + 17.1;
      y = y * 2.03 - 9.7;
    }
    return s / w;
  }
}
