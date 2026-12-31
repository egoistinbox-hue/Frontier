/**
 * Procedural world: height field, biome sectors, the route graph (main circuit plus
 * hazardous branches), colliders, lookouts, shelters and portals. Pure data - no rendering.
 */
import { clamp, lerp, Noise, Rng, smooth, TAU } from "./core";

export const WORLD = 1440;
export const HALF = WORLD / 2;
export const CELLS = 384;
export const CELL = WORLD / CELLS;
export const GN = CELLS + 1;
export const WATER = 0;
export const MAX_DEFORM = 32;

export const BIOMES = [
  { name: "Dust Reach", dust: [0.55, 0.33, 0.19], tag: "badlands" },
  { name: "Hollow City", dust: [0.36, 0.34, 0.31], tag: "ruins" },
  { name: "Drowned Flats", dust: [0.62, 0.7, 0.7], tag: "lagoon" },
  { name: "Rime Shelf", dust: [0.82, 0.88, 0.94], tag: "glacier" },
  { name: "Cinder Field", dust: [0.2, 0.17, 0.16], tag: "volcanic" },
] as const;

export interface Route {
  id: number;
  name: string;
  n: number;
  step: number;
  length: number;
  closed: boolean;
  half: number;
  hazard: boolean;
  /** Where the branch leaves and rejoins the main circuit, in main-circuit metres. */
  s0: number;
  s1: number;
  /** Which side of the main circuit a branch leaves on (lane sign). */
  side: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
  k: Float32Array;
}

export interface Collider {
  id: number;
  x: number;
  z: number;
  r: number;
  base: number;
  top: number;
  kind: "rock" | "tower";
  climb: boolean;
  hp: number;
  alive: boolean;
  biome: number;
  /** Rendering references filled in by the scenery module. */
  parts: { mesh: number; index: number; y: number; h: number }[];
}

export interface Lookout {
  x: number;
  y: number;
  z: number;
  tower: Collider | null;
  claimed: number;
  visited: number;
}
export interface Shelter {
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  half: number;
}
export interface Portal {
  pair: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  s: number;
  lane: number;
  exit: { x: number; y: number; z: number; yaw: number; s: number };
}

export interface P3 {
  x: number;
  y: number;
  z: number;
}

export class World {
  h = new Float32Array(GN * GN);
  bio = new Float32Array(GN * GN * 5);
  /** Distance to the closest route centre line. */
  road = new Float32Array(GN * GN).fill(999);
  order: number[];
  main!: Route;
  routes: Route[] = [];
  colliders: Collider[] = [];
  lookouts: Lookout[] = [];
  shelters: Shelter[] = [];
  portals: Portal[] = [];
  /** x, z, radius, amplitude. Positive amplitudes are mounds, negative are craters. */
  deform = new Float32Array(MAX_DEFORM * 4);
  private hash = new Map<number, number[]>();
  private noise: Noise;
  private hills: { x: number; z: number; r: number; h: number }[] = [];
  readonly rng: Rng;

  constructor(seed: number, order: number[]) {
    this.order = order;
    this.rng = new Rng(seed);
    this.noise = new Noise(this.rng.fork("noise"));
    this.buildRoutes(this.rng.fork("routes"));
    this.buildTerrain(this.rng.fork("terrain"));
    this.scatter(this.rng.fork("scatter"));
  }

  // ---------------------------------------------------------------- routes
  private resample(px: number[], pz: number[], closed: boolean, meta: Partial<Route>): Route {
    const cum = [0];
    const count = px.length;
    const total = closed ? count : count - 1;
    for (let i = 0; i < total; i++) {
      const j = (i + 1) % count;
      cum.push(cum[i] + Math.hypot(px[j] - px[i], pz[j] - pz[i]));
    }
    const length = cum[total],
      n = Math.round(length / 4),
      step = length / (closed ? n : n - 1);
    const r: Route = {
      id: 0,
      name: "",
      half: 13,
      hazard: false,
      s0: 0,
      s1: 0,
      side: 1,
      ...meta,
      n,
      step,
      length,
      closed,
      x: new Float32Array(n),
      y: new Float32Array(n),
      z: new Float32Array(n),
      tx: new Float32Array(n),
      tz: new Float32Array(n),
      k: new Float32Array(n),
    } as Route;
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(length, i * step);
      while (j < total - 1 && cum[j + 1] < s) j++;
      const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]),
        q = (j + 1) % count;
      r.x[i] = lerp(px[j], px[q], f);
      r.z[i] = lerp(pz[j], pz[q], f);
    }
    for (let i = 0; i < n; i++) {
      const a = closed ? (i - 1 + n) % n : Math.max(0, i - 1),
        b = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      const dx = r.x[b] - r.x[a],
        dz = r.z[b] - r.z[a],
        l = Math.hypot(dx, dz) || 1;
      r.tx[i] = dx / l;
      r.tz[i] = dz / l;
    }
    for (let i = 0; i < n; i++) {
      const b = closed ? (i + 2) % n : Math.min(n - 1, i + 2),
        a = closed ? (i - 2 + n) % n : Math.max(0, i - 2);
      const cross = r.tx[a] * r.tz[b] - r.tz[a] * r.tx[b];
      r.k[i] = Math.asin(clamp(cross, -1, 1)) / (4 * step);
    }
    return r;
  }

  private buildRoutes(rng: Rng) {
    const p1 = rng.range(0, TAU),
      p2 = rng.range(0, TAU),
      p3 = rng.range(0, TAU);
    const px: number[] = [],
      pz: number[] = [];
    for (let i = 0; i < 1600; i++) {
      const a = (i / 1600) * TAU,
        r = 408 + 44 * Math.sin(2 * a + p1) + 34 * Math.cos(3 * a + p2) + 19 * Math.sin(5 * a + p3);
      px.push(r * Math.sin(a));
      pz.push(r * Math.cos(a));
    }
    this.main = this.resample(px, pz, true, { id: 0, name: "Main circuit", half: 14 });
    this.routes.push(this.main);
    const names = rng.shuffle(["The Gullet", "Widow's Cut", "Knife Alley", "Bonepicker Run", "The Narrows", "Last Light"]);
    const forks = 4;
    for (let f = 0; f < forks; f++) {
      const s0 = this.main.length * ((f + 0.18 + rng.range(0, 0.12)) / forks),
        span = rng.range(400, 520),
        s1 = s0 + span;
      let inside = rng.chance(0.62) ? 1 : -1;
      const mid = this.at(this.main, s0 + span / 2, 0);
      if (Math.hypot(mid.x, mid.z) > 455) inside = 1;
      if (Math.hypot(mid.x, mid.z) < 355) inside = -1;
      const D = rng.range(72, 96);
      const bx: number[] = [],
        bz: number[] = [];
      for (let i = 0; i <= 160; i++) {
        const u = i / 160,
          p = this.at(this.main, s0 + u * span, 0),
          l = Math.hypot(p.x, p.z),
          w = Math.sin(Math.PI * u) ** 2,
          wig = 9 * w * Math.sin(u * TAU * 2 + f);
        const off = -inside * (D * w + wig);
        bx.push(p.x + (p.x / l) * off);
        bz.push(p.z + (p.z / l) * off);
      }
      const r = this.resample(bx, bz, false, { id: f + 1, name: names[f], half: 10.5, hazard: true, s0, s1 }),
        q = this.at(r, r.length * 0.3, 0);
      r.side = Math.sign(this.project(this.main, q.x, q.z).lane) || 1;
      this.routes.push(r);
    }
  }

  /** Position on a route at arc length s and lateral lane offset (positive is right). */
  at(r: Route, s: number, lane: number, out: P3 = { x: 0, y: 0, z: 0 }): P3 {
    let i: number, f: number;
    let u = s / r.step;
    if (r.closed) {
      u = ((u % r.n) + r.n) % r.n;
      i = Math.floor(u);
      f = u - i;
      i %= r.n;
    } else {
      u = clamp(u, 0, r.n - 1.001);
      i = Math.floor(u);
      f = u - i;
    }
    const j = r.closed ? (i + 1) % r.n : i + 1;
    const tx = lerp(r.tx[i], r.tx[j], f),
      tz = lerp(r.tz[i], r.tz[j], f);
    out.x = lerp(r.x[i], r.x[j], f) - tz * lane;
    out.z = lerp(r.z[i], r.z[j], f) + tx * lane;
    out.y = lerp(r.y[i], r.y[j], f);
    return out;
  }
  yawAt(r: Route, s: number): number {
    const i = r.closed ? (((Math.round(s / r.step) % r.n) + r.n) % r.n) : clamp(Math.round(s / r.step), 0, r.n - 1);
    return Math.atan2(r.tx[i], r.tz[i]);
  }
  curvature(r: Route, s: number): number {
    const i = r.closed ? (((Math.round(s / r.step) % r.n) + r.n) % r.n) : clamp(Math.round(s / r.step), 0, r.n - 1);
    return r.k[i];
  }
  /** Closest point on a route. With a hint only the neighbourhood is searched. */
  project(r: Route, x: number, z: number, hint = -1, window = 12): { s: number; lane: number; d: number } {
    let best = 1e12,
      bi = 0;
    const from = hint < 0 ? 0 : Math.round(hint / r.step) - window,
      to = hint < 0 ? r.n - 1 : from + window * 2;
    for (let i = from; i <= to; i++) {
      const j = r.closed ? ((i % r.n) + r.n) % r.n : clamp(i, 0, r.n - 1);
      const dx = x - r.x[j],
        dz = z - r.z[j],
        d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bi = j;
      }
    }
    const dx = x - r.x[bi],
      dz = z - r.z[bi];
    const along = dx * r.tx[bi] + dz * r.tz[bi];
    const lane = -dx * r.tz[bi] + dz * r.tx[bi];
    let s = bi * r.step + along;
    if (r.closed) s = ((s % r.length) + r.length) % r.length;
    return { s, lane, d: Math.sqrt(best) };
  }
  /** Converts a branch position to its equivalent distance on the main circuit. */
  toMain(r: Route, s: number): number {
    if (r.id === 0) return s;
    const v = r.s0 + clamp(s / r.length, 0, 1) * (r.s1 - r.s0);
    return v % this.main.length;
  }
  /** Signed shortest gap from a to b along the circuit. */
  gap(a: number, b: number): number {
    const L = this.main.length;
    let d = (b - a) % L;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }

  // ---------------------------------------------------------------- terrain
  biomeAt(x: number, z: number, out: Float32Array | number[]) {
    const n = this.order.length;
    let a = Math.atan2(x, z) / TAU;
    a += 0.035 * this.noise.at(x * 0.006, z * 0.006);
    a = ((a % 1) + 1) % 1;
    for (let i = 0; i < 5; i++) out[i] = 0;
    const u = a * n,
      i = Math.floor(u) % n,
      f = u - Math.floor(u),
      edge = 0.13;
    const next = smooth(1 - edge, 1 + edge, f),
      prev = 1 - smooth(-edge, edge, f);
    out[this.order[i]] += 1 - next - prev;
    out[this.order[(i + 1) % n]] += next;
    out[this.order[(i - 1 + n) % n]] += prev;
  }

  private natural(x: number, z: number, b: ArrayLike<number>) {
    const N = this.noise;
    let h = 0;
    if (b[0] > 0) {
      const wx = x + 34 * N.at(x * 0.007, z * 0.007),
        dune = 1 - Math.abs(Math.sin(wx * 0.034 + z * 0.012 + 1.6 * N.at(x * 0.009, z * 0.011)));
      h += b[0] * (5.5 + 6.5 * dune * dune + 5 * N.fbm(x * 0.011, z * 0.011, 3));
    }
    if (b[1] > 0) h += b[1] * (5 + 2.2 * N.fbm(x * 0.013, z * 0.013, 3));
    if (b[2] > 0) {
      const isle = smooth(0.14, 0.5, N.fbm(x * 0.0105 + 9, z * 0.0105, 3));
      h += b[2] * (-8.5 + 14 * isle + 1.4 * N.fbm(x * 0.03, z * 0.03, 2));
    }
    if (b[3] > 0) h += b[3] * (7 + 19 * N.ridge(x * 0.0075, z * 0.0075, 4) ** 1.6);
    if (b[4] > 0) h += b[4] * (5.5 + 13 * N.ridge(x * 0.011 + 5, z * 0.011, 4) ** 2);
    const r = Math.hypot(x, z);
    // A climbable central massif and a rim range that closes the arena.
    h += (1 - smooth(50, 235, r + 26 * N.at(x * 0.012, z * 0.012))) * (62 + 74 * N.ridge(x * 0.0095, z * 0.0095, 5));
    const rim = smooth(585, 715, r + 34 * N.at(x * 0.008 + 4, z * 0.008));
    h += rim * (70 + 120 * N.ridge(x * 0.006 + 2, z * 0.006, 5));
    for (const q of this.hills) {
      const d = Math.hypot(x - q.x, z - q.z) / q.r;
      if (d < 1) h += q.h * (1 - smooth(0.05, 1, d)) * (0.78 + 0.36 * N.ridge(x * 0.022, z * 0.022, 3));
    }
    return h;
  }

  private buildTerrain(rng: Rng) {
    // Hills overlooking the circuit: natural vantage points.
    for (let i = 0; i < 9; i++) {
      const s = ((i + rng.range(0.15, 0.85)) / 9) * this.main.length;
      for (let tries = 0; tries < 12; tries++) {
        const side = rng.chance(0.5) ? 1 : -1,
          r = rng.range(48, 74),
          p = this.at(this.main, s + rng.range(-40, 40), side * (r + rng.range(26, 60)));
        if (Math.hypot(p.x, p.z) > 590) continue;
        let clear = 1e9;
        for (const q of this.routes) clear = Math.min(clear, this.project(q, p.x, p.z).d);
        if (clear < r + 14) continue;
        this.hills.push({ x: p.x, z: p.z, r, h: rng.range(26, 46) });
        break;
      }
    }
    const b = [0, 0, 0, 0, 0];
    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const x = i * CELL - HALF,
          z = j * CELL - HALF,
          k = j * GN + i;
        this.biomeAt(x, z, b);
        for (let q = 0; q < 5; q++) this.bio[k * 5 + q] = b[q];
        this.h[k] = this.natural(x, z, b);
      }
    // Route profile: natural heights smoothed along the line, then stamped back in.
    const accW = new Float32Array(GN * GN),
      accH = new Float32Array(GN * GN),
      top = new Float32Array(GN * GN),
      wall = new Float32Array(GN * GN);
    for (const r of this.routes) {
      const raw = new Float32Array(r.n);
      for (let i = 0; i < r.n; i++) {
        this.biomeAt(r.x[i], r.z[i], b);
        raw[i] = lerp(this.height(r.x[i], r.z[i]), -1.1, b[2]);
      }
      const W = 16;
      for (let i = 0; i < r.n; i++) {
        let s = 0,
          w = 0;
        for (let q = -W; q <= W; q++) {
          const j = r.closed ? (i + q + r.n) % r.n : clamp(i + q, 0, r.n - 1),
            g = Math.exp(-(q * q) / 90);
          s += raw[j] * g;
          w += g;
        }
        r.y[i] = s / w;
      }
      if (!r.closed) {
        const m = this.main;
        for (let i = 0; i < r.n; i++) {
          const u = i / (r.n - 1),
            e = Math.min(smooth(0.22, 0.02, u) + smooth(0.78, 0.98, u), 1);
          const my = this.at(m, r.s0 + u * (r.s1 - r.s0), 0).y;
          r.y[i] = lerp(r.y[i], my, e);
        }
      }
    }
    for (const r of this.routes) {
      const reach = r.half + 40;
      for (let i = 0; i < r.n; i++) {
        const i0 = Math.max(0, Math.floor((r.x[i] - reach + HALF) / CELL)),
          i1 = Math.min(GN - 1, Math.ceil((r.x[i] + reach + HALF) / CELL)),
          j0 = Math.max(0, Math.floor((r.z[i] - reach + HALF) / CELL)),
          j1 = Math.min(GN - 1, Math.ceil((r.z[i] + reach + HALF) / CELL));
        const u = r.closed ? 0.5 : i / (r.n - 1),
          narrow = r.hazard ? smooth(0.14, 0.32, u) * smooth(0.86, 0.68, u) : 0;
        for (let j = j0; j <= j1; j++)
          for (let q = i0; q <= i1; q++) {
            const dx = q * CELL - HALF - r.x[i],
              dz = j * CELL - HALF - r.z[i],
              d = Math.sqrt(dx * dx + dz * dz);
            if (d > reach) continue;
            const k = j * GN + q,
              w = 1 - smooth(r.half + 3, reach, d),
              e = Math.exp(-d * 0.22) + 1e-6;
            accW[k] += e;
            accH[k] += e * r.y[i];
            if (w > top[k]) top[k] = w;
            const shifted = d - (r.half - 14);
            if (shifted < this.road[k]) this.road[k] = shifted;
            if (narrow > 0) {
              const c = narrow * smooth(r.half + 3, r.half + 13, d) * (1 - smooth(r.half + 20, r.half + 39, d));
              if (c > wall[k]) wall[k] = c;
            }
          }
      }
    }
    for (let k = 0; k < this.h.length; k++) {
      if (top[k] > 0) this.h[k] = lerp(this.h[k], accH[k] / accW[k], top[k]);
      if (wall[k] > 0 && this.road[k] > 15) {
        const x = (k % GN) * CELL - HALF,
          z = Math.floor(k / GN) * CELL - HALF;
        this.h[k] += wall[k] * smooth(14.5, 25, this.road[k]) * (17 + 13 * this.noise.ridge(x * 0.03, z * 0.03, 3));
      }
    }
    for (const q of this.hills) this.peak(q.x, q.z, q.r * 0.4);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rng.range(0, 0.7);
      this.peak(Math.sin(a) * 105, Math.cos(a) * 105, 42);
    }
  }
  private peak(cx: number, cz: number, r: number) {
    let best = -1e9,
      bx = cx,
      bz = cz;
    for (let x = -r; x <= r; x += CELL)
      for (let z = -r; z <= r; z += CELL) {
        const h = this.height(cx + x, cz + z);
        if (h > best) {
          best = h;
          bx = cx + x;
          bz = cz + z;
        }
      }
    this.lookouts.push({ x: bx, y: best, z: bz, tower: null, claimed: -1, visited: -99 });
  }

  /** Undeformed height. */
  height(x: number, z: number): number {
    const u = clamp((x + HALF) / CELL, 0, CELLS - 0.001),
      v = clamp((z + HALF) / CELL, 0, CELLS - 0.001),
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      g = v - j,
      k = j * GN + i,
      h = this.h;
    // Same diagonal as the render mesh so nothing floats or sinks visually.
    return f + g < 1
      ? h[k] + (h[k + 1] - h[k]) * f + (h[k + GN] - h[k]) * g
      : h[k + GN + 1] + (h[k + GN] - h[k + GN + 1]) * (1 - f) + (h[k + 1] - h[k + GN + 1]) * (1 - g);
  }
  /** Height including live craters and burrow mounds. */
  ground(x: number, z: number): number {
    let y = this.height(x, z);
    const D = this.deform;
    for (let i = 0; i < MAX_DEFORM * 4; i += 4) {
      const a = D[i + 3];
      if (a === 0) continue;
      const r = D[i + 2],
        dx = x - D[i],
        dz = z - D[i + 1],
        d2 = (dx * dx + dz * dz) / (r * r);
      if (d2 > 3.2) continue;
      if (a > 0) y += a * Math.exp(-d2 * 2.4) * (1 - smooth(1.6, 3.2, d2));
      else {
        const d = Math.sqrt(d2);
        y += a * (1 - smooth(0.2, 1, d)) - a * 0.26 * (1 - smooth(0, 0.42, Math.abs(d - 1.16)));
      }
    }
    return y;
  }
  /** Top of a shelter culvert at a point, grown by r, or -Infinity where there is none. */
  cover(x: number, z: number, r: number): number {
    for (const s of this.shelters) {
      const dx = x - s.x,
        dz = z - s.z;
      if (dx * dx + dz * dz > 1600) continue;
      const sn = Math.sin(s.yaw),
        cs = Math.cos(s.yaw),
        along = Math.abs(dx * sn + dz * cs),
        across = dx * cs - dz * sn,
        R = 13.2 + r;
      if (along > s.half + 7 || Math.abs(across) > R) continue;
      return s.y - 1.4 + Math.sqrt(R * R - across * across) * (1 - smooth(s.half - 1, s.half + 7, along));
    }
    return -Infinity;
  }
  /** What a hovercraft rides on: ground or water, whichever is higher. */
  surface(x: number, z: number): number {
    return Math.max(this.ground(x, z), WATER + 0.05);
  }
  normal(x: number, z: number, out: P3, e = 3): P3 {
    const a = this.surface(x - e, z),
      b = this.surface(x + e, z),
      c = this.surface(x, z - e),
      d = this.surface(x, z + e);
    const nx = a - b,
      nz = c - d,
      ny = 2 * e,
      l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    out.x = nx / l;
    out.y = ny / l;
    out.z = nz / l;
    return out;
  }
  dominantBiome(x: number, z: number): number {
    const i = clamp(Math.round((x + HALF) / CELL), 0, CELLS),
      j = clamp(Math.round((z + HALF) / CELL), 0, CELLS),
      k = (j * GN + i) * 5;
    let b = 0;
    for (let q = 1; q < 5; q++) if (this.bio[k + q] > this.bio[k + b]) b = q;
    return b;
  }
  roadDistance(x: number, z: number): number {
    const i = clamp(Math.round((x + HALF) / CELL), 0, CELLS),
      j = clamp(Math.round((z + HALF) / CELL), 0, CELLS);
    return this.road[j * GN + i];
  }
  /** Terrain and tower line of sight. */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az),
      n = clamp(Math.ceil(d / 16), 2, 18);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.height(lerp(ax, bx, t), lerp(az, bz, t)) > lerp(ay, by, t) + 0.8) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- scatter
  private add(c: Omit<Collider, "id" | "alive" | "parts">): Collider {
    const o: Collider = { ...c, id: this.colliders.length, alive: true, parts: [] };
    this.colliders.push(o);
    const i0 = Math.floor((c.x - c.r) / 40),
      i1 = Math.floor((c.x + c.r) / 40),
      j0 = Math.floor((c.z - c.r) / 40),
      j1 = Math.floor((c.z + c.r) / 40);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = (i + 100) * 1000 + j + 100;
        const list = this.hash.get(k);
        if (list) list.push(o.id);
        else this.hash.set(k, [o.id]);
      }
    return o;
  }
  /** Calls back once for each live collider whose footprint may touch the disc. */
  near(x: number, z: number, r: number, fn: (c: Collider) => void) {
    const i0 = Math.floor((x - r) / 40),
      i1 = Math.floor((x + r) / 40),
      j0 = Math.floor((z - r) / 40),
      j1 = Math.floor((z + r) / 40);
    let seen = "";
    const multi = i0 !== i1 || j0 !== j1;
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const list = this.hash.get((i + 100) * 1000 + j + 100);
        if (!list) continue;
        for (const id of list) {
          const c = this.colliders[id];
          if (!c.alive) continue;
          const dx = c.x - x,
            dz = c.z - z,
            R = c.r + r;
          if (dx * dx + dz * dz > R * R) continue;
          if (multi) {
            const tag = "," + id + ",";
            if (seen.includes(tag)) continue;
            seen += tag;
          }
          fn(c);
        }
      }
  }
  private free(x: number, z: number, r: number) {
    let ok = true;
    this.near(x, z, r, () => (ok = false));
    return ok;
  }

  private scatter(rng: Rng) {
    const L = this.main.length;
    // Shelters: culvert tunnels the Leviathans cannot fit into or see through.
    for (let i = 0; i < 5; i++) {
      let s = ((i + 0.5) / 5) * L + rng.range(-50, 50);
      for (const r of this.routes)
        if (r.id && this.gap(r.s0, s) > -45 && this.gap(s, r.s1) > -45 && this.gap(r.s0, s) < r.s1 - r.s0 + 45) {
          const mid = r.s0 + (r.s1 - r.s0) / 2;
          if (Math.abs(this.gap(mid, s)) > (r.s1 - r.s0) * 0.28) s = mid;
        }
      s = ((s % L) + L) % L;
      const p = this.at(this.main, s, 0);
      this.shelters.push({ s, x: p.x, y: p.y, z: p.z, yaw: this.yawAt(this.main, s), half: 26 });
    }
    // Portal pairs: entry at the road edge, exit further round the circuit.
    for (let i = 0; i < 3; i++) {
      let s = ((i + rng.range(0.1, 0.45)) / 3) * L;
      for (const sh of this.shelters) if (Math.abs(this.gap(sh.s, s)) < 60) s += 90;
      const jump = rng.range(230, 420),
        lane = rng.chance(0.5) ? 8.5 : -8.5;
      const a = this.at(this.main, s, lane),
        e = this.at(this.main, s + jump, 0);
      this.portals.push({
        pair: i,
        x: a.x,
        y: a.y,
        z: a.z,
        yaw: this.yawAt(this.main, s),
        s: s % L,
        lane,
        exit: { x: e.x, y: e.y, z: e.z, yaw: this.yawAt(this.main, s + jump), s: (s + jump) % L },
      });
    }
    const b = [0, 0, 0, 0, 0];
    // Towers.
    const quota = [7, 30, 11, 8, 8];
    for (let q = 0; q < 5; q++) {
      if (!this.order.includes(q)) continue;
      let placed = 0;
      for (let t = 0; t < 900 && placed < quota[q]; t++) {
        const r = q === 1 ? rng.range(7, 12) : rng.range(6, 9.5),
          route = this.routes[rng.chance(0.7) ? 0 : rng.int(1, this.routes.length - 1)],
          s = rng.range(0, route.length),
          lane = (rng.chance(0.5) ? 1 : -1) * (route.half + r + 7 + rng.next() ** 1.6 * 85),
          p = this.at(route, s, lane);
        this.biomeAt(p.x, p.z, b);
        if (b[q] < 0.75 || this.roadDistance(p.x, p.z) < 14 + r + 6) continue;
        if (Math.hypot(p.x, p.z) > 575 || !this.free(p.x, p.z, r + 13)) continue;
        const base = this.height(p.x, p.z);
        if (base > 34 || base < -7) continue;
        const h = q === 1 ? rng.range(34, 78) : rng.range(26, 50);
        const c = this.add({ x: p.x, z: p.z, r, base: base - 3, top: base + h, kind: "tower", climb: h > 30, hp: r * 13, biome: q });
        if (c.climb) this.lookouts.push({ x: p.x, y: c.top, z: p.z, tower: c, claimed: -1, visited: -99 });
        placed++;
      }
    }
    // Fractured outcrops hugging the road, thinning with distance.
    for (let t = 0, placed = 0; t < 5200 && placed < 430; t++) {
      const route = this.routes[rng.chance(0.55) ? 0 : rng.int(1, this.routes.length - 1)],
        big = rng.next() ** 2.2,
        r = 1.8 + big * 6.4,
        lane = (rng.chance(0.5) ? 1 : -1) * (route.half + r + 2.5 + rng.next() ** 2 * 95),
        p = this.at(route, rng.range(0, route.length), lane);
      this.biomeAt(p.x, p.z, b);
      if (this.roadDistance(p.x, p.z) < 14 + r + 2.2) continue;
      if (Math.hypot(p.x, p.z) > 600 || !this.free(p.x, p.z, r + 1.2)) continue;
      if (rng.next() < b[1] * 0.55 + b[2] * 0.35) continue;
      const base = this.height(p.x, p.z),
        h = r * rng.range(0.9, 2.1);
      this.add({ x: p.x, z: p.z, r, base: base - r * 0.4, top: base + h, kind: "rock", climb: false, hp: r * 6, biome: this.dominantBiome(p.x, p.z) });
      placed++;
    }
    // Hazard branches carry debris inside the driving line.
    for (const r of this.routes)
      if (r.hazard)
        for (let i = 0; i < 9; i++) {
          const s = r.length * (0.2 + 0.6 * ((i + rng.next() * 0.6) / 9)),
            p = this.at(r, s, rng.range(-r.half + 2, r.half - 2)),
            q = rng.range(1.1, 1.9),
            base = this.height(p.x, p.z);
          if (this.free(p.x, p.z, q + 4))
            this.add({ x: p.x, z: p.z, r: q, base: base - 0.6, top: base + q * 1.5, kind: "rock", climb: false, hp: 8, biome: this.dominantBiome(p.x, p.z) });
        }
  }
}
