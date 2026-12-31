/** Shared maths, seeded randomness and noise. Everything procedural draws from here. */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const approach = (a: number, b: number, step: number) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p: number) {
    return this.next() < p;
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
  fork(label: string) {
    return new Rng((hashSeed(label) ^ Math.floor(this.next() * 4294967296)) >>> 0);
  }
}

/** Gradient noise with an optional tiling period. */
export class Noise {
  private p = new Uint8Array(512);
  constructor(rng: Rng) {
    const a = Array.from({ length: 256 }, (_, i) => i);
    rng.shuffle(a);
    for (let i = 0; i < 512; i++) this.p[i] = a[i & 255];
  }
  private g(h: number, x: number, y: number) {
    switch (h & 7) {
      case 0:
        return x + y;
      case 1:
        return -x + y;
      case 2:
        return x - y;
      case 3:
        return -x - y;
      case 4:
        return x * 1.414;
      case 5:
        return -x * 1.414;
      case 6:
        return y * 1.414;
      default:
        return -y * 1.414;
    }
  }
  at(x: number, y: number, period = 0): number {
    let xi = Math.floor(x),
      yi = Math.floor(y);
    const xf = x - xi,
      yf = y - yi;
    let x1 = xi + 1,
      y1 = yi + 1;
    if (period) {
      xi = ((xi % period) + period) % period;
      yi = ((yi % period) + period) % period;
      x1 = ((x1 % period) + period) % period;
      y1 = ((y1 % period) + period) % period;
    }
    xi &= 255;
    yi &= 255;
    x1 &= 255;
    y1 &= 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10),
      v = yf * yf * yf * (yf * (yf * 6 - 15) + 10),
      p = this.p;
    return lerp(
      lerp(this.g(p[p[xi] + yi], xf, yf), this.g(p[p[x1] + yi], xf - 1, yf), u),
      lerp(this.g(p[p[xi] + y1], xf, yf - 1), this.g(p[p[x1] + y1], xf - 1, yf - 1), u),
      v,
    );
  }
  fbm(x: number, y: number, oct = 4, period = 0) {
    let a = 0.5,
      s = 0,
      f = 1;
    for (let i = 0; i < oct; i++) {
      s += a * this.at(x * f, y * f, period * f);
      a *= 0.5;
      f *= 2;
    }
    return s;
  }
  ridge(x: number, y: number, oct = 4) {
    let a = 0.55,
      s = 0,
      f = 1;
    for (let i = 0; i < oct; i++) {
      const n = 1 - Math.abs(this.at(x * f + i * 7.3, y * f - i * 3.1));
      s += a * n * n;
      a *= 0.48;
      f *= 2.05;
    }
    return s;
  }
}
