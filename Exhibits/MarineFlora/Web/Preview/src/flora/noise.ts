// Ports of GrowthRandom, EvaluateLatticeNoise and the seabed of WaterPortraitTracer, so that a habitat is planted exactly as in C++.

const MASK = (1n << 64n) - 1n;
const WEYL = 0x9e3779b97f4a7c15n;

function scramble(bits: bigint): bigint {
  bits = ((bits ^ (bits >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
  bits = ((bits ^ (bits >> 27n)) * 0x94d049bb133111ebn) & MASK;
  return bits ^ (bits >> 31n);
}

export class GrowthRandom {
  private cursor: bigint;
  constructor(seed: number) {
    this.cursor = scramble((BigInt(seed) + WEYL) & MASK);
  }
  unit(): number {
    this.cursor = (this.cursor + WEYL) & MASK;
    const bits = Number(scramble(this.cursor) >> 32n);
    return (bits >>> 8) / 16777216;
  }
  signed(): number {
    return this.unit() * 2 - 1;
  }
  between(lower: number, upper: number): number {
    return lower + (upper - lower) * this.unit();
  }
}

function hash(x: number, y: number, z: number, seed: number): number {
  let h = seed >>> 0;
  h ^= Math.imul(x, 0x8da6b343);
  h ^= Math.imul(y, 0xd8163841);
  h ^= Math.imul(z, 0xcb1ab31f);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  return (h ^ (h >>> 16)) >>> 0;
}

function gradient(h: number, x: number, y: number, z: number): number {
  const s = h & 15;
  const first = s < 8 ? x : y;
  const second = s < 4 ? y : s === 12 || s === 14 ? x : z;
  return ((s & 1) !== 0 ? -first : first) + ((s & 2) !== 0 ? -second : second);
}

const quintic = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function latticeNoise(px: number, py: number, pz: number, seed: number): number {
  const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
  const x = px - cx, y = py - cy, z = pz - cz;
  const u = quintic(x), v = quintic(y), w = quintic(z);
  const g = (dx: number, dy: number, dz: number) => gradient(hash(cx + dx, cy + dy, cz + dz, seed), x - dx, y - dy, z - dz);
  return mix(
    mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v),
    mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v),
    w,
  );
}

export function ramp(lower: number, upper: number, operand: number): number {
  const t = Math.min(1, Math.max(0, (operand - lower) / (upper - lower)));
  return t * t * (3 - 2 * t);
}

export interface GroundPlan {
  rocky: boolean;
  mud: boolean;
  reach: number;
  clearing: number;
  relief: number;
  seed: number;
}

export function groundHeight(plan: GroundPlan, x: number, y: number): number {
  const { reach, clearing, relief, seed } = plan;
  const free = ramp(clearing * 0.8, clearing * 2.6 + 0.02 * reach, Math.hypot(x, y));
  const u = 1 / Math.max(reach, 1e-4);
  let swell = latticeNoise(x * u * 5, y * u * 5, 0.3, seed) + 0.4 * latticeNoise(x * u * 13, y * u * 13, 1.7, seed + 1);
  if (plan.rocky) {
    const ledge = latticeNoise(x * u * 22, y * u * 22, 2.1, seed + 2);
    swell += 0.62 * (0.42 - Math.abs(ledge)) + 0.24 * (0.4 - Math.abs(latticeNoise(x * u * 47, y * u * 47, 9, seed + 6))) + 0.12 * latticeNoise(x * u * 60, y * u * 60, 4, seed + 3);
    return relief * (swell * free - 0.05 * free) + 0.012 * relief * latticeNoise(x * u * 110, y * u * 110, 5, seed + 4);
  }
  const drift = latticeNoise(x * u * 8, y * u * 8, 6, seed + 5);
  const ripple = Math.sin((x * 0.94 + y * 0.34) * u * 150 + 4.5 * drift);
  return relief * (0.55 * swell * free) + 0.05 * relief * (ripple - 0.4) * (0.35 + 0.65 * free);
}
