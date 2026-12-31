import { Rng, Noise, clamp, lerp, smooth, TAU } from './rng';
import {
  BIOMES, SAND, ROCK, MUD, ASPHALT, GRASS, TYRES, MODS,
  type Biome, type BiomeId, type TyreId, type ModId,
} from './biomes';
import type { Leviathan } from './leviathan';

export const SIZE = 440, HALF = SIZE / 2, CELLS = 176, CELL = SIZE / CELLS, GN = CELLS + 1;
/** Half-extent of the area anything is allowed to reach. */
export const PLAY = 186;
export const NAV = 88, NCELL = SIZE / NAV, NN = NAV * NAV;
export const BW = 5.2, BH = 3.8;
const OB = 20, OBN = SIZE / OB;

export interface Ev { k: string; x: number; y: number; z: number; a?: number; b?: number; c?: number; d?: number; id?: number; s?: string }
export type PortalKind = 'exit' | 'shortcut' | 'return' | 'finish';
export interface Portal { id: number; x: number; y: number; z: number; yaw: number; cost: number; to: number; entrance: number; kind: PortalKind }
export interface Entrance { x: number; y: number; z: number; yaw: number }
export interface Item { id: number; kind: 'core' | 'tyre' | 'mod' | 'repair'; sub: string; x: number; y: number; z: number; back: number; hx: number; hz: number }
export interface Column { x: number; y: number; z: number; r: number; h: number; bld: number; alive: boolean; seed: number }
export interface Tree { x: number; y: number; z: number; s: number; r: number; rot: number; state: 0 | 1 | 2; ang: number; av: number; ax: number; az: number; big: boolean }
export interface Rock { x: number; y: number; z: number; r: number; h: number; rot: number; shape: number }
export interface Building {
  x: number; y: number; z: number; c: number; s: number; nx: number; ny: number; nz: number;
  first: number; total: number; alive: number; floor: number[]; tower: boolean; tint: number; r: number; tx: number; tz: number; stress: number;
}
export interface Hide { x: number; y: number; z: number; r: number; yaw: number; seed: number }
export interface Smoke { x: number; y: number; z: number; r: number; t: number; life: number }
export interface Decoy { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; owner: number }

export const O_COLUMN = 0, O_ROCK = 1, O_TREE = 2, O_BLD = 3, O_PORTAL = 4;
export interface Obs { k: number; x: number; z: number; r: number; y0: number; y1: number; i: number }
export interface ExitSpec { to: number; entrance: number; cost: number; kind: PortalKind }

export interface NavOpt { fans: boolean; winch: boolean; tyre: TyreId; threat?: Float32Array | null }

// Shared scratch for A*. Paths are planned one at a time, so one set is enough.
const G = new Float32Array(NN), CAME = new Int32Array(NN), MARK = new Int32Array(NN);
const HK = new Float32Array(NN * 8), HI = new Int32Array(NN * 8);
let stamp = 1;

function relief(b: BiomeId, x: number, z: number, n: Noise, q: Record<string, number>): number {
  switch (b) {
    case 'dunes': {
      const wx = x + 24 * n.n2(x * 0.006, z * 0.006), wz = z + 24 * n.n2(x * 0.006 + 9, z * 0.006 - 4);
      const ph = (wx * q.ca + wz * q.sa) / 94 + 0.9 * n.n2(x * 0.0045, z * 0.0045);
      const f = ph - Math.floor(ph);
      const dune = f < 0.66 ? smooth(0, 0.66, f) : 1 - smooth(0.66, 1, f);
      return dune * 13.5 * (0.6 + 0.5 * n.fbm(x * 0.008 + 50, z * 0.008, 2)) + 3 * n.fbm(x * 0.012, z * 0.012, 2);
    }
    case 'canyon': {
      const wx = x + 22 * n.n2(x * 0.011 + 3, z * 0.011), wz = z + 22 * n.n2(x * 0.011, z * 0.011 + 7);
      const c = Math.abs(n.fbm(wx * 0.0056 + 3, wz * 0.0056 + 8, 2));
      const ter = smooth(0.19, 0.36, c) * (24 + 9 * n.n2(x * 0.01 + 40, z * 0.01));
      const st = 7.4, k = Math.floor(ter / st), f = ter / st - k;
      return lerp(ter, (k + smooth(0.42, 1, f)) * st, 0.7) + 0.9 * n.fbm(x * 0.03, z * 0.03, 2);
    }
    case 'forest':
      return 2 + 11 * n.fbm(x * 0.0065, z * 0.0065, 4) + 2.4 * n.fbm(x * 0.021 + 9, z * 0.021, 2);
    case 'swamp':
      return 1.3 + 3.3 * n.fbm(x * 0.012, z * 0.012, 3) - 8.6 * smooth(0.15, 0.03, Math.abs(n.n2(x * 0.0052 + 7, z * 0.0052)));
    case 'city':
      return 1.1 * n.fbm(x * 0.004, z * 0.004, 2) - q.flood * 7.5 * smooth(1, 0.3, Math.hypot(x - q.bx, z - q.bz) / 74);
    case 'glacier': {
      const h = 3 + 8 * n.fbm(x * 0.0072, z * 0.0072, 3) + 5.5 * smooth(0.1, 0.24, n.n2(x * 0.0085 + 20, z * 0.0085));
      const lake = smooth(-0.12, -0.34, n.n2(x * 0.0055 + 30, z * 0.0055));
      const crev = smooth(0.055, 0, Math.abs(n.n2(x * 0.0085 + 80, z * 0.0085)));
      return lerp(h - 4.6 * crev, -2.5, lake);
    }
    case 'ashlands': {
      const l = Math.abs(n.n2(x * 0.0056 + 11, z * 0.0056));
      const h = 3.4 + 9 * n.fbm(x * 0.0072, z * 0.0072, 3) + 2 * n.fbm(x * 0.03, z * 0.03, 2);
      return lerp(h, -7.2, 0.95 * smooth(0.1, 0.035, l));
    }
    default:
      return clamp(1.6 + 15 * n.fbm(x * 0.0068, z * 0.0068, 4), -13, 30);
  }
}

export class Level {
  biome: Biome;
  name: string;
  h = new Float32Array(GN * GN);
  /** Low-passed terrain, so tunnels stay level instead of tracing every cliff. */
  low = new Float32Array(45 * 45);
  sg = new Uint8Array(GN * GN);
  water = -1e4;
  city: { a: number; pitch: number; street: number } | null = null;
  columns: Column[] = [];
  rocks: Rock[] = [];
  trees: Tree[] = [];
  blds: Building[] = [];
  hides: Hide[] = [];
  portals: Portal[] = [];
  entrances: Entrance[] = [];
  items: Item[] = [];
  smokes: Smoke[] = [];
  decoys: Decoy[] = [];
  levs: Leviathan[] = [];
  obs: Obs[] = [];
  private bucket: number[][] = Array.from({ length: OBN * OBN }, () => []);
  events: Ev[] = [];
  time = 0;
  az: number;
  night: boolean;

  // Building chunks, one flat pool per level.
  cn = 0;
  cp = new Float32Array(0);
  cq = new Float32Array(0);
  cv = new Float32Array(0);
  cw = new Float32Array(0);
  cs = new Uint8Array(0); // 0 standing · 1 falling · 2 rubble · 3 absent
  ct = new Float32Array(0);
  csz = new Float32Array(0);
  cb = new Int16Array(0);
  active: number[] = [];
  touched: number[] = [];
  fallingTrees: number[] = [];
  touchedTrees: number[] = [];
  rubble = new Float32Array(NN);

  navSlope = new Float32Array(NN);
  navDepth = new Float32Array(NN);
  navBlock = new Uint8Array(NN);
  navSurf = new Uint8Array(NN);
  private keep = new Uint8Array(NN);
  private rng: Rng;

  constructor(public idx: number, public layer: number, biome: BiomeId, rng: Rng, nEntr: number, exits: ExitSpec[]) {
    this.biome = BIOMES[biome];
    this.rng = rng;
    this.name = rng.pick(this.biome.names);
    this.az = rng.f() * TAU;
    this.night = biome !== 'dunes' && biome !== 'canyon' && rng.chance(0.2);
    this.generate(nEntr, exits);
  }

  // ───────────────────────── terrain queries

  height(x: number, z: number): number {
    const u = clamp((x + HALF) / CELL, 0, CELLS - 0.001), v = clamp((z + HALF) / CELL, 0, CELLS - 0.001);
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * GN + i, h = this.h;
    // Same diagonal split as the render mesh, so contact points match what is drawn.
    return fx + fz <= 1
      ? h[k] + fx * (h[k + 1] - h[k]) + fz * (h[k + GN] - h[k])
      : h[k + GN + 1] + (1 - fx) * (h[k + GN] - h[k + GN + 1]) + (1 - fz) * (h[k + 1] - h[k + GN + 1]);
  }
  ground(x: number, z: number) {
    return this.height(x, z) + this.rubbleAt(x, z);
  }
  rubbleAt(x: number, z: number) {
    const u = clamp((x + HALF) / NCELL - 0.5, 0, NAV - 1.001), v = clamp((z + HALF) / NCELL - 0.5, 0, NAV - 1.001);
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * NAV + i, r = this.rubble;
    return lerp(lerp(r[k], r[k + 1], fx), lerp(r[k + NAV], r[k + NAV + 1], fx), fz);
  }
  lowAt(x: number, z: number) {
    const u = clamp((x + HALF) / 10, 0, 43.999), v = clamp((z + HALF) / 10, 0, 43.999);
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * 45 + i, r = this.low;
    return lerp(lerp(r[k], r[k + 1], fx), lerp(r[k + 45], r[k + 46], fx), fz);
  }
  depth(x: number, z: number) {
    return this.water - this.height(x, z);
  }
  surf(x: number, z: number) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, CELLS), j = clamp(Math.round((z + HALF) / CELL), 0, CELLS);
    return this.sg[j * GN + i];
  }
  /** Obstacles whose footprint comes within 8 m of the point. */
  near(x: number, z: number): number[] {
    return this.bucket[clamp(((z + HALF) / OB) | 0, 0, OBN - 1) * OBN + clamp(((x + HALF) / OB) | 0, 0, OBN - 1)];
  }
  bldSolid(i: number) {
    const b = this.blds[i];
    return b.alive / b.total;
  }

  /** Fraction of a sight line that survives terrain, structures, foliage and smoke. */
  los(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, d = Math.hypot(dx, dy, dz);
    const n = clamp(Math.ceil(d / 4.5), 3, 30);
    let T = 1;
    for (const s of this.smokes) {
      const t = clamp(((s.x - x0) * dx + (s.y - y0) * dy + (s.z - z0) * dz) / (d * d + 1e-6), 0, 1);
      if (Math.hypot(x0 + dx * t - s.x, y0 + dy * t - s.y, z0 + dz * t - s.z) < s.r) return 0;
    }
    for (let i = 1; i < n; i++) {
      const t = i / n, x = x0 + dx * t, y = y0 + dy * t, z = z0 + dz * t;
      if (y < this.height(x, z)) return 0;
      for (const oi of this.near(x, z)) {
        const o = this.obs[oi];
        if (y > o.y1 || o.k === O_PORTAL) continue;
        const ex = o.x - x, ez = o.z - z, q = ex * ex + ez * ez;
        if (o.k === O_TREE) {
          if (q < (o.r + 1.5) ** 2 && this.trees[o.i].state === 0) T *= 0.78;
        } else if (q < o.r * o.r * 0.85 && (o.k !== O_BLD || this.bldSolid(o.i) > 0.4)) return 0;
      }
      if (T < 0.08) return 0;
    }
    return T;
  }

  // ───────────────────────── generation

  private generate(nEntr: number, exits: ExitSpec[]) {
    const { rng, biome } = this;
    const n = new Noise(rng), a = rng.f() * TAU;
    const q = { ca: Math.cos(a), sa: Math.sin(a), flood: rng.chance(0.6) ? 1 : 0, bx: rng.range(-90, 90), bz: rng.range(-90, 90) };
    if (biome.water !== null && !(biome.id === 'city' && !q.flood)) this.water = biome.water;
    if (biome.id === 'city') this.city = { a: rng.pick([0, 0.18, -0.24, 0.4]), pitch: 47, street: 15 };

    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const x = i * CELL - HALF, z = j * CELL - HALF;
        let h = relief(biome.id, x, z, n, q);
        const m = 0.55 * Math.max(Math.abs(x), Math.abs(z)) + 0.45 * Math.hypot(x, z) * 0.92;
        const rim = smooth(PLAY - 14, HALF - 4, m);
        if (biome.id === 'coast') h = lerp(h, -14, rim);
        else h += rim * (biome.id === 'city' ? 9 : 24) * (0.75 + 0.4 * n.n2(x * 0.02, z * 0.02));
        this.h[j * GN + i] = h;
      }

    // Entrances sit around the rim; portals take the emptiest remaining ground.
    const nodes: { x: number; z: number }[] = [];
    const spin = rng.f() * TAU;
    for (let i = 0; i < nEntr; i++) {
      const t = spin + (i / nEntr) * TAU + rng.range(-0.25, 0.25), r = rng.range(132, 156);
      nodes.push(this.snap(Math.sin(t) * r, Math.cos(t) * r));
    }
    for (let e = 0; e < exits.length; e++) {
      let best = { x: 0, z: 0 }, score = -1;
      for (let k = 0; k < 40; k++) {
        const t = rng.f() * TAU, r = 158 * Math.sqrt(rng.f());
        const c = this.snap(Math.sin(t) * r, Math.cos(t) * r);
        let s = 1e9;
        nodes.forEach((o, i) => (s = Math.min(s, Math.hypot(o.x - c.x, o.z - c.z) * (i < nEntr ? 0.8 : 1))));
        s *= 0.8 + 0.4 * rng.f();
        if (s > score) (score = s), (best = c);
      }
      nodes.push(best);
    }
    for (const p of nodes) this.pad(p.x, p.z, 12, 23);
    this.connect(nodes);
    this.blurLow();

    nodes.forEach((p, i) => {
      const y = this.height(p.x, p.z);
      if (i < nEntr) this.entrances.push({ x: p.x, z: p.z, y, yaw: Math.atan2(-p.x, -p.z) + rng.range(-0.3, 0.3) });
      else {
        const e = exits[i - nEntr];
        this.portals.push({ id: i - nEntr, x: p.x, z: p.z, y, yaw: rng.f() * TAU, ...e });
        this.obs.push({ k: O_PORTAL, x: p.x, z: p.z, r: 6.4, y0: y, y1: y + 13, i: i - nEntr });
      }
    });

    this.surfaces();
    this.populate(nodes);
    this.index();
    this.buildNav();
    this.scatterItems();
  }

  private snap(x: number, z: number) {
    if (!this.city) return { x, z };
    // Keep nodes on street intersections so no block has to be erased for them.
    const { a, pitch } = this.city, c = Math.cos(a), s = Math.sin(a);
    const u = Math.round((x * c + z * s) / pitch) * pitch, v = Math.round((-x * s + z * c) / pitch) * pitch;
    return { x: clamp(u * c - v * s, -168, 168), z: clamp(u * s + v * c, -168, 168) };
  }

  private pad(x: number, z: number, r0: number, r1: number) {
    const y = Math.max(this.height(x, z), this.water + 1.3);
    this.eachVertex(x, z, r1, (k, d) => (this.h[k] = lerp(this.h[k], y, smooth(r1, r0, d))));
  }
  private eachVertex(x: number, z: number, r: number, fn: (k: number, d: number) => void) {
    const i0 = Math.max(0, Math.ceil((x - r + HALF) / CELL)), i1 = Math.min(CELLS, Math.floor((x + r + HALF) / CELL));
    const j0 = Math.max(0, Math.ceil((z - r + HALF) / CELL)), j1 = Math.min(CELLS, Math.floor((z + r + HALF) / CELL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z);
        if (d <= r) fn(j * GN + i, d);
      }
  }

  /** Guarantees a drivable route between every entrance and portal, carving one if needed. */
  private connect(nodes: { x: number; z: number }[]) {
    const opt: NavOpt = { fans: false, winch: false, tyre: 'all' };
    this.buildNav();
    const done = [nodes[0]];
    for (const p of nodes.slice(1)) {
      done.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      const to = done[0];
      let path = this.path(p.x, p.z, to.x, to.z, opt);
      if (!path) {
        const ha = this.height(p.x, p.z), hb = this.height(to.x, to.z), len = Math.hypot(to.x - p.x, to.z - p.z);
        const px = -(to.z - p.z) / len, pz = (to.x - p.x) / len, bow = this.rng.range(-0.16, 0.16) * len, wob = this.rng.f() * 9;
        const near = new Map<number, [number, number]>();
        for (let s = 0; s <= len; s += 2.5) {
          const t = s / len, o = bow * Math.sin(Math.PI * t) + 5 * Math.sin(t * 9 + wob) * Math.sin(Math.PI * t);
          this.eachVertex(lerp(p.x, to.x, t) + px * o, lerp(p.z, to.z, t) + pz * o, 14, (k, d) => {
            const c = near.get(k);
            if (!c || d < c[0]) near.set(k, [d, t]);
          });
        }
        near.forEach(([d, t], k) => {
          const y = Math.max(lerp(ha, hb, t), this.water + 1);
          this.h[k] = lerp(this.h[k], y, smooth(14, 6, d));
        });
        this.buildNav();
        path = this.path(p.x, p.z, to.x, to.z, opt);
      }
      if (path && !this.city)
        for (let i = 0; i < path.length; i += 2) {
          const c = this.cell(path[i], path[i + 1]);
          for (const o of [0, 1, -1, NAV, -NAV]) if (c + o >= 0 && c + o < NN) this.keep[c + o] = 1;
        }
      done.push(p);
    }
  }

  private blurLow() {
    const src = new Float32Array(45 * 45);
    for (let j = 0; j < 45; j++) for (let i = 0; i < 45; i++) src[j * 45 + i] = this.height(i * 10 - HALF, j * 10 - HALF);
    for (let j = 0; j < 45; j++)
      for (let i = 0; i < 45; i++) {
        let s = 0, w = 0;
        for (let b = -3; b <= 3; b++)
          for (let a = -3; a <= 3; a++) {
            const u = i + a, v = j + b;
            if (u < 0 || v < 0 || u > 44 || v > 44) continue;
            s += src[v * 45 + u];
            w++;
          }
        this.low[j * 45 + i] = s / w;
      }
  }

  private surfaces() {
    const { biome } = this;
    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const k = j * GN + i, x = i * CELL - HALF, z = j * CELL - HALF;
        const sx = (this.h[j * GN + Math.min(CELLS, i + 1)] - this.h[j * GN + Math.max(0, i - 1)]) / (2 * CELL);
        const sz = (this.h[Math.min(CELLS, j + 1) * GN + i] - this.h[Math.max(0, j - 1) * GN + i]) / (2 * CELL);
        const slope = Math.hypot(sx, sz), over = this.h[k] - this.water;
        let s = biome.surf;
        if (biome.id === 'city') s = this.onStreet(x, z) ? ASPHALT : ROCK;
        else if (biome.id === 'canyon') s = this.h[k] < 3 ? SAND : ROCK;
        else if (biome.id === 'coast') s = over < 3.2 ? SAND : GRASS;
        else if (biome.id === 'forest') s = over < 1.4 ? MUD : GRASS;
        else if (biome.id === 'swamp') s = over < 1.7 ? MUD : GRASS;
        if (slope > 0.75 && biome.id !== 'dunes') s = ROCK;
        this.sg[k] = s;
      }
  }
  onStreet(x: number, z: number) {
    const { a, pitch, street } = this.city!, c = Math.cos(a), s = Math.sin(a);
    const u = x * c + z * s, v = -x * s + z * c;
    return Math.abs(u - Math.round(u / pitch) * pitch) < street / 2 || Math.abs(v - Math.round(v / pitch) * pitch) < street / 2;
  }

  private populate(nodes: { x: number; z: number }[]) {
    const { rng, biome } = this;
    const taken: { x: number; z: number; r: number }[] = nodes.map((p) => ({ ...p, r: 17 }));
    const free = (x: number, z: number, r: number, lanes = true) => {
      if (Math.abs(x) > PLAY - 6 || Math.abs(z) > PLAY - 6) return false;
      if (lanes && this.keep[this.cell(x, z)]) return false;
      for (const t of taken) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + r) ** 2) return false;
      return true;
    };
    const steep = (x: number, z: number) =>
      Math.max(Math.abs(this.height(x + 3, z) - this.height(x - 3, z)), Math.abs(this.height(x, z + 3) - this.height(x, z - 3))) / 6;
    type Spec = { x: number; z: number; a: number; nx: number; ny: number; nz: number; tower: boolean; mask?: (i: number, k: number) => boolean };
    const specs: Spec[] = [];

    // Cliffs, towers and giant trunks big enough to coil around.
    const wanted = rng.int(6, 9);
    for (let k = 0, made = 0; k < 220 && made < wanted; k++) {
      let x = rng.range(-150, 150), z = rng.range(-150, 150), r = rng.range(3.9, 6), h = rng.range(21, 36);
      if (biome.id === 'city') {
        const { a, pitch } = this.city!, c = Math.cos(a), s = Math.sin(a);
        const u = (Math.round(x / pitch) + 0.5) * pitch, v = (Math.round(z / pitch) + 0.5) * pitch;
        x = u * c - v * s;
        z = u * s + v * c;
        r = 7.4;
        if (!free(x, z, 24, false) || this.height(x, z) < this.water - 0.4) continue;
        const ny = rng.int(7, 10);
        specs.push({ x, z, a, nx: 2, ny, nz: 2, tower: true });
        this.columns.push({ x, z, y: this.height(x, z), r, h: ny * BH, bld: 0, alive: true, seed: rng.f() });
      } else {
        if (!free(x, z, r + 15, false) || steep(x, z) > 0.7) continue;
        if (this.keep[this.cell(x, z)]) continue;
        const y = this.height(x, z);
        if (biome.id === 'canyon' && y > 9) continue;
        if (y < this.water - (biome.id === 'coast' ? 5 : 1.5)) continue;
        this.columns.push({ x, z, y, r, h, bld: -1, alive: true, seed: rng.f() });
        this.obs.push({ k: O_COLUMN, x, z, r, y0: y - 6, y1: y + h, i: this.columns.length - 1 });
      }
      taken.push({ x, z, r: r + 13 });
      made++;
    }

    if (biome.id === 'city') {
      const { a, pitch, street } = this.city!, c = Math.cos(a), s = Math.sin(a), lot = pitch - street;
      for (let gi = -5; gi <= 4; gi++)
        for (let gj = -5; gj <= 4; gj++) {
          const u = (gi + 0.5) * pitch, v = (gj + 0.5) * pitch;
          const put = (du: number, dv: number, nx: number, nz: number, ny: number, mask?: Spec['mask']) => {
            const x = (u + du) * c - (v + dv) * s, z = (u + du) * s + (v + dv) * c;
            const r = (Math.hypot(nx, nz) * BW) / 2;
            if (!free(x, z, r * 0.7, false) || this.height(x, z) < this.water - 3.2) return;
            specs.push({ x, z, a, nx, ny, nz, tower: false, mask });
          };
          const t = rng.f(), o = lot / 4;
          if (t < 0.2) put(0, 0, 4, 4, rng.int(3, 6), (i, k) => i === 0 || k === 0 || i === 3 || k === 3);
          else if (t < 0.42) { put(-o, 0, 2, 5, rng.int(3, 7)); put(o + 1, 0, 2, 5, rng.int(2, 5)); }
          else if (t < 0.66) for (const [p, w] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rng.chance(0.85) && put(p * o, w * o, 2, 2, rng.int(2, 6));
          else if (t < 0.86) { put(-o * 0.4, -o * 0.4, 4, 4, rng.int(3, 6), (i, k) => i < 2 || k < 2); put(o * 1.1, o * 1.1, 2, 2, rng.int(2, 3)); }
        }
    } else
      for (let k = 0, made = 0; k < 120 && made < biome.houses; k++) {
        const x = rng.range(-150, 150), z = rng.range(-150, 150), nx = rng.int(2, 3), nz = rng.int(2, 3);
        if (!free(x, z, 12) || steep(x, z) > 0.32 || this.height(x, z) < this.water + (biome.id === 'swamp' ? -0.4 : 0.6)) continue;
        specs.push({ x, z, a: rng.f() * TAU, nx, nz, ny: rng.int(1, 3), tower: false });
        taken.push({ x, z, r: 12 });
        made++;
      }
    this.buildChunks(specs);

    for (let k = 0, made = 0; k < 400 && made < 18; k++) {
      const x = rng.range(-158, 158), z = rng.range(-158, 158);
      if (!free(x, z, 10, false) || steep(x, z) > 0.45 || this.height(x, z) < this.water + 0.3) continue;
      if (biome.id === 'city' && (this.onStreet(x, z) || this.inBuilding(x, z, 5))) continue;
      this.hides.push({ x, z, y: this.height(x, z), r: 5, yaw: rng.f() * TAU, seed: rng.f() });
      taken.push({ x, z, r: 9 });
      made++;
    }
    for (let k = 0, made = 0; k < biome.rocks * 6 && made < biome.rocks; k++) {
      const x = rng.range(-172, 172), z = rng.range(-172, 172), big = rng.chance(0.4), r = big ? rng.range(2.2, 5) : rng.range(0.8, 1.9);
      if (!free(x, z, r + 1) || (biome.id === 'city' && this.inBuilding(x, z, 3))) continue;
      const y = this.height(x, z), h = r * rng.range(0.7, 1.5);
      if (y < this.water - 4) continue;
      this.rocks.push({ x, z, y, r, h, rot: rng.f() * TAU, shape: rng.int(0, 3) });
      if (r > 1.6) this.obs.push({ k: O_ROCK, x, z, r: r * 0.92, y0: y - 3, y1: y + h, i: this.rocks.length - 1 });
      if (big) taken.push({ x, z, r: r * 0.8 });
    }
    const dens = new Noise(rng.fork('trees'));
    for (let k = 0, made = 0; k < biome.trees * 7 && made < biome.trees; k++) {
      const x = rng.range(-184, 184), z = rng.range(-184, 184);
      if (rng.f() > 0.55 + 0.75 * dens.n2(x * 0.012, z * 0.012) || !free(x, z, 1.6)) continue;
      const y = this.height(x, z);
      if (y < this.water + (biome.tree === 'cypress' ? -1.6 : 0.5) || steep(x, z) > 0.8) continue;
      if (biome.id === 'city' && (this.onStreet(x, z) || this.inBuilding(x, z, 3))) continue;
      const s = rng.range(0.75, 1.3), r = 0.42 * s;
      this.trees.push({ x, z, y, s, r, rot: rng.f() * TAU, state: 0, ang: 0, av: 0, ax: 0, az: 1, big: s > 1.12 });
      this.obs.push({ k: O_TREE, x, z, r, y0: y - 1, y1: y + 11 * s, i: this.trees.length - 1 });
      taken.push({ x, z, r: 2.6 });
      made++;
    }
  }

  private inBuilding(x: number, z: number, m: number) {
    for (const b of this.blds) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * b.c + dz * b.s) < (b.nx * BW) / 2 + m && Math.abs(-dx * b.s + dz * b.c) < (b.nz * BW) / 2 + m) return true;
    }
    return false;
  }

  private buildChunks(specs: { x: number; z: number; a: number; nx: number; ny: number; nz: number; tower: boolean; mask?: (i: number, k: number) => boolean }[]) {
    const n = specs.reduce((s, b) => s + b.nx * b.ny * b.nz, 0);
    this.cn = n;
    this.cp = new Float32Array(n * 3);
    this.cq = new Float32Array(n * 4);
    this.cv = new Float32Array(n * 3);
    this.cw = new Float32Array(n * 3);
    this.cs = new Uint8Array(n);
    this.ct = new Float32Array(n);
    this.csz = new Float32Array(n).fill(1);
    this.cb = new Int16Array(n);
    let at = 0, tower = 0;
    for (const s of specs) {
      const c = Math.cos(s.a), sn = Math.sin(s.a);
      let y = 1e9;
      for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
        const lx = (u * s.nx * BW) / 2, lz = (v * s.nz * BW) / 2;
        y = Math.min(y, this.height(s.x + lx * c - lz * sn, s.z + lx * sn + lz * c));
      }
      const r = (Math.hypot(s.nx, s.nz) * BW) / 2;
      const b: Building = {
        x: s.x, z: s.z, y: y - 0.4, c, s: sn, nx: s.nx, ny: s.ny, nz: s.nz, first: at, total: 0, alive: 0, floor: [], tower: s.tower,
        tint: this.rng.f(), r, tx: 0, tz: 0, stress: 0,
      };
      for (let iy = 0; iy < s.ny; iy++) {
        let f = 0;
        for (let iz = 0; iz < s.nz; iz++)
          for (let ix = 0; ix < s.nx; ix++, at++) {
            const lx = (ix - (s.nx - 1) / 2) * BW, lz = (iz - (s.nz - 1) / 2) * BW;
            this.cp[at * 3] = s.x + lx * c - lz * sn;
            this.cp[at * 3 + 1] = b.y + (iy + 0.5) * BH;
            this.cp[at * 3 + 2] = s.z + lx * sn + lz * c;
            this.cq[at * 4 + 1] = Math.sin(-s.a / 2);
            this.cq[at * 4 + 3] = Math.cos(s.a / 2);
            this.cb[at] = this.blds.length;
            if (s.mask && !s.mask(ix, iz)) this.cs[at] = 3;
            else f++;
          }
        b.floor.push(f);
        b.total += f;
      }
      b.alive = b.total;
      if (s.tower) this.columns[tower++].bld = this.blds.length;
      this.obs.push({ k: O_BLD, x: s.x, z: s.z, r: r * 0.86, y0: b.y, y1: b.y + s.ny * BH, i: this.blds.length });
      this.blds.push(b);
    }
  }

  private index() {
    this.obs.forEach((o, n) => {
      const r = o.r + 8;
      const i0 = clamp(((o.x - r + HALF) / OB) | 0, 0, OBN - 1), i1 = clamp(((o.x + r + HALF) / OB) | 0, 0, OBN - 1);
      const j0 = clamp(((o.z - r + HALF) / OB) | 0, 0, OBN - 1), j1 = clamp(((o.z + r + HALF) / OB) | 0, 0, OBN - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.bucket[j * OBN + i].push(n);
    });
  }

  private scatterItems() {
    const { rng, biome } = this;
    let id = 0;
    const put = (kind: Item['kind'], sub: string) => {
      for (let k = 0; k < 60; k++) {
        const x = rng.range(-158, 158), z = rng.range(-158, 158), c = this.cell(x, z);
        if (this.navBlock[c] || this.navSlope[c] > 0.5 || this.navDepth[c] > 0.3 || this.inBuilding(x, z, 3)) continue;
        if (this.items.some((o) => Math.hypot(o.x - x, o.z - z) < 22) || this.portals.some((o) => Math.hypot(o.x - x, o.z - z) < 16)) continue;
        this.items.push({ id: id++, kind, sub, x, z, y: this.height(x, z), back: 0, hx: x, hz: z });
        return;
      }
    };
    const cost = this.portals.reduce((s, p) => s + p.cost, 0);
    for (let i = 0; i < clamp(cost + 11, 15, 20); i++) put('core', 'core');
    for (let i = 0; i < 4; i++) put('tyre', biome.tyre);
    put('tyre', rng.pick(Object.keys(TYRES) as TyreId[]));
    put('tyre', rng.pick(Object.keys(TYRES) as TyreId[]));
    const mods = rng.shuffle((Object.keys(MODS) as ModId[]).slice());
    for (const m of mods) put('mod', m);
    for (let i = 0; i < 4; i++) put('repair', 'repair');
  }

  // ───────────────────────── navigation

  cell(x: number, z: number) {
    return clamp(((z + HALF) / NCELL) | 0, 0, NAV - 1) * NAV + clamp(((x + HALF) / NCELL) | 0, 0, NAV - 1);
  }
  buildNav() {
    for (let k = 0; k < NN; k++) this.navCell(k);
  }
  navCell(k: number) {
    const x = ((k % NAV) + 0.5) * NCELL - HALF, z = (((k / NAV) | 0) + 0.5) * NCELL - HALF, e = 2.4;
    const h = this.height(x, z);
    this.navSlope[k] = Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e);
    this.navDepth[k] = this.water - h;
    this.navSurf[k] = this.surf(x, z);
    let block = Math.abs(x) > PLAY || Math.abs(z) > PLAY ? 1 : 0;
    for (const oi of this.near(x, z)) {
      const o = this.obs[oi];
      if (o.k === O_TREE || o.k === O_PORTAL) continue;
      if (o.k === O_BLD) {
        const b = this.blds[o.i], dx = x - b.x, dz = z - b.z;
        if (this.bldSolid(o.i) > 0.3 && Math.abs(dx * b.c + dz * b.s) < (b.nx * BW) / 2 + 2 && Math.abs(-dx * b.s + dz * b.c) < (b.nz * BW) / 2 + 2) block = 1;
      } else if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 2.2) ** 2) block = 1;
    }
    this.navBlock[k] = block;
  }
  navCost(k: number, o: NavOpt): number {
    if (this.navBlock[k]) return Infinity;
    const s = this.navSlope[k], d = this.navDepth[k];
    let c = 1 + 5 * s * s;
    if (s > 0.8) {
      if (!o.winch) return Infinity;
      c = 6;
    }
    if (this.biome.lava && d > -0.4) return o.fans ? 6 : Infinity;
    if (d > 1.4) {
      if (!o.fans) return Infinity;
      c += 0.8;
    } else if (d > 0.35) c += o.fans ? 0.2 : 1 + 3 * d;
    c = (c + this.rubble[k] * 2) / TYRES[o.tyre].grip[this.navSurf[k]];
    return o.threat ? c + o.threat[k] : c;
  }

  /** A* over the 5 m grid. Returns flat [x, z, …] waypoints, or null. */
  path(ax: number, az: number, bx: number, bz: number, o: NavOpt): number[] | null {
    const start = this.cell(ax, az), goal = this.cell(bx, bz);
    const gi = goal % NAV, gj = (goal / NAV) | 0;
    stamp += 2;
    const open = stamp, closed = stamp + 1;
    let n = 0;
    const push = (i: number, f: number) => {
      let c = n++;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (HK[p] <= f) break;
        HK[c] = HK[p];
        HI[c] = HI[p];
        c = p;
      }
      HK[c] = f;
      HI[c] = i;
    };
    const est = (i: number) => {
      const a = Math.abs((i % NAV) - gi), b = Math.abs(((i / NAV) | 0) - gj);
      return 1.25 * (Math.max(a, b) + 0.414 * Math.min(a, b));
    };
    G[start] = 0;
    CAME[start] = -1;
    MARK[start] = open;
    push(start, est(start));
    let found = false;
    while (n > 0) {
      const cur = HI[0], lf = HK[--n], li = HI[n];
      let p = 0;
      for (;;) {
        let c = 2 * p + 1;
        if (c >= n) break;
        if (c + 1 < n && HK[c + 1] < HK[c]) c++;
        if (HK[c] >= lf) break;
        HK[p] = HK[c];
        HI[p] = HI[c];
        p = c;
      }
      HK[p] = lf;
      HI[p] = li;
      if (MARK[cur] === closed) continue;
      MARK[cur] = closed;
      if (cur === goal) {
        found = true;
        break;
      }
      const ci = cur % NAV, cj = (cur / NAV) | 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= NAV || j >= NAV) continue;
          const k = j * NAV + i;
          if (MARK[k] === closed) continue;
          let c = k === goal ? 1 : this.navCost(k, o);
          if (c === Infinity) continue;
          if (di && dj) {
            if (this.navBlock[cj * NAV + i] || this.navBlock[j * NAV + ci]) continue;
            c *= 1.414;
          }
          const g = G[cur] + c;
          if (MARK[k] === open && g >= G[k]) continue;
          G[k] = g;
          CAME[k] = cur;
          MARK[k] = open;
          if (n < HK.length - 1) push(k, g + est(k));
        }
    }
    if (!found) return null;
    const cells: number[] = [];
    for (let c = goal; c >= 0; c = CAME[c]) cells.push(c);
    cells.reverse();
    const out: number[] = [];
    const cx = (c: number) => ((c % NAV) + 0.5) * NCELL - HALF, cz = (c: number) => (((c / NAV) | 0) + 0.5) * NCELL - HALF;
    // String-pull, but never across ground costlier than the route it replaces.
    for (let i = 0; i < cells.length - 1; ) {
      let j = i + 1;
      for (let t = Math.min(cells.length - 1, i + 7); t > i + 1; t--) {
        let worst = 0;
        for (let q = i; q <= t; q++) worst = Math.max(worst, this.navCost(cells[q], o));
        const ok = this.lineOk(cx(cells[i]), cz(cells[i]), cx(cells[t]), cz(cells[t]), o, worst * 1.1 + 0.2);
        if (ok) {
          j = t;
          break;
        }
      }
      if (j < cells.length - 1) out.push(cx(cells[j]), cz(cells[j]));
      i = j;
    }
    out.push(bx, bz);
    return out;
  }
  private lineOk(ax: number, az: number, bx: number, bz: number, o: NavOpt, max: number) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2.5);
    for (let i = 1; i < n; i++) if (this.navCost(this.cell(lerp(ax, bx, i / n), lerp(az, bz, i / n)), o) > max) return false;
    return true;
  }

  // ───────────────────────── destruction

  /** Knock loose every building chunk inside a sphere, then re-check what is still supported. */
  smash(x: number, y: number, z: number, rad: number, vx: number, vy: number, vz: number): number {
    let hit = 0;
    for (const oi of this.near(x, z)) {
      const o = this.obs[oi];
      if (o.k !== O_BLD) continue;
      const b = this.blds[o.i];
      if (b.alive <= 0 || Math.hypot(b.x - x, b.z - z) > b.r + rad + 1 || y - rad > b.y + b.ny * BH) continue;
      let n = 0;
      const rr = (rad + BW * 0.42) ** 2;
      for (let i = b.first, e = b.first + b.nx * b.ny * b.nz; i < e; i++) {
        if (this.cs[i] !== 0) continue;
        const dx = this.cp[i * 3] - x, dy = this.cp[i * 3 + 1] - y, dz = this.cp[i * 3 + 2] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > rr) continue;
        const d = Math.sqrt(d2) || 1, k = 5 + this.rng.f() * 5;
        this.release(i, 0, vx * 0.5 + (dx / d) * k, Math.max(vy * 0.35, 0) + 2 + (dy / d) * k * 0.6 + this.rng.f() * 3, vz * 0.5 + (dz / d) * k);
        b.tx += dx;
        b.tz += dz;
        n++;
      }
      if (!n) continue;
      hit += n;
      this.events.push({ k: 'smash', x, y: Math.max(y, b.y + 1), z, a: n, b: rad });
      this.support(b);
    }
    return hit;
  }

  private release(i: number, delay: number, vx: number, vy: number, vz: number) {
    if (this.cs[i] !== 0) return;
    this.cs[i] = 1;
    this.ct[i] = this.time + delay;
    this.cv[i * 3] = vx;
    this.cv[i * 3 + 1] = vy;
    this.cv[i * 3 + 2] = vz;
    const s = delay > 0 ? 1 : 2.4;
    this.cw[i * 3] = (this.rng.f() - 0.5) * s;
    this.cw[i * 3 + 1] = (this.rng.f() - 0.5) * s;
    this.cw[i * 3 + 2] = (this.rng.f() - 0.5) * s;
    const b = this.blds[this.cb[i]];
    b.alive--;
    this.active.push(i);
  }

  /** Structural pass: overloaded floors fail, and anything cut off from the ground falls. */
  private support(b: Building) {
    const plate = b.nx * b.nz, seen = new Uint8Array(plate * b.ny);
    let fail = b.ny;
    for (let f = 0; f < b.ny - 1; f++) {
      let have = 0;
      for (let i = 0; i < plate; i++) if (this.cs[b.first + f * plate + i] === 0) have++;
      if (have < b.floor[f] * 0.46) {
        fail = f;
        break;
      }
    }
    const stack: number[] = [];
    for (let i = 0; i < plate; i++) if (this.cs[b.first + i] === 0 && fail > 0) (seen[i] = 1), stack.push(i);
    while (stack.length) {
      const c = stack.pop()!, iy = (c / plate) | 0, r = c - iy * plate, iz = (r / b.nx) | 0, ix = r - iz * b.nx;
      const go = (jx: number, jy: number, jz: number) => {
        if (jx < 0 || jz < 0 || jy < 0 || jx >= b.nx || jz >= b.nz || jy >= fail) return;
        const k = jy * plate + jz * b.nx + jx;
        if (!seen[k] && this.cs[b.first + k] === 0) (seen[k] = 1), stack.push(k);
      };
      go(ix, iy + 1, iz);
      go(ix, iy - 1, iz);
      go(ix + 1, iy, iz);
      go(ix - 1, iy, iz);
      go(ix, iy, iz + 1);
      go(ix, iy, iz - 1);
    }
    // Lean towards the damaged side as the upper storeys come down.
    const l = Math.hypot(b.tx, b.tz) || 1, tx = b.tx / l, tz = b.tz / l;
    let fell = 0;
    for (let k = 0; k < seen.length; k++) {
      if (seen[k] || this.cs[b.first + k] !== 0) continue;
      const iy = (k / plate) | 0, up = Math.max(0, iy - fail);
      this.release(b.first + k, 0.08 + up * 0.05 + this.rng.f() * 0.12, tx * (0.6 + up * 0.55), -0.5, tz * (0.6 + up * 0.55));
      fell++;
    }
    if (fell > 6) this.events.push({ k: 'collapse', x: b.x, y: b.y, z: b.z, a: fell, b: b.r });
    if (b.alive / b.total < 0.3) {
      if (b.alive > 0)
        for (let k = 0; k < seen.length; k++) if (this.cs[b.first + k] === 0) this.release(b.first + k, 0.3 + this.rng.f() * 0.6, tx, 0, tz);
      for (const c of this.columns) if (this.blds[c.bld] === b) c.alive = false;
    }
    this.refreshNav(b.x, b.z, b.r + 8);
  }
  /** Crush a tower from outside: every floor in the band fails at once. */
  crush(b: Building, y0: number, y1: number) {
    const plate = b.nx * b.nz;
    for (let k = 0; k < plate * b.ny; k++) {
      const y = b.y + (((k / plate) | 0) + 0.5) * BH;
      if (y < y0 || y > y1 || this.cs[b.first + k] !== 0) continue;
      const i = b.first + k, dx = b.x - this.cp[i * 3], dz = b.z - this.cp[i * 3 + 2];
      this.release(i, this.rng.f() * 0.5, dx * 0.6, 0.5, dz * 0.6);
    }
    this.events.push({ k: 'collapse', x: b.x, y: y0, z: b.z, a: 40, b: b.r });
    this.support(b);
  }
  private refreshNav(x: number, z: number, r: number) {
    for (let zz = z - r; zz <= z + r; zz += NCELL) for (let xx = x - r; xx <= x + r; xx += NCELL) this.navCell(this.cell(xx, zz));
  }

  /** Snap any tree a moving body touches; it falls away from the contact. */
  knock(x: number, y: number, z: number, rad: number, dx: number, dz: number) {
    for (const oi of this.near(x, z)) {
      const o = this.obs[oi];
      if (o.k !== O_TREE) continue;
      const t = this.trees[o.i];
      if (t.state !== 0 || y - rad > o.y1 || y + rad < t.y) continue;
      const ex = t.x - x, ez = t.z - z, d = Math.hypot(ex, ez);
      if (d > rad + t.r) continue;
      t.state = 1;
      const fx = ex / (d || 1) + dx * 0.7, fz = ez / (d || 1) + dz * 0.7, l = Math.hypot(fx, fz) || 1;
      t.ax = fx / l;
      t.az = fz / l;
      t.av = 0.9;
      this.fallingTrees.push(o.i);
      this.events.push({ k: 'snap', x: t.x, y: t.y + 1.5, z: t.z, a: t.s });
    }
  }

  step(dt: number) {
    this.time += dt;
    if (this.active.length) this.stepChunks(dt);
    for (let n = this.fallingTrees.length - 1; n >= 0; n--) {
      const i = this.fallingTrees[n], t = this.trees[i];
      t.av += Math.sin(Math.max(0.12, t.ang)) * 2.5 * dt;
      t.ang += t.av * dt;
      this.touchedTrees.push(i);
      const reach = 8 * t.s, slope = (this.height(t.x + t.ax * reach, t.z + t.az * reach) - t.y) / reach;
      const stop = Math.PI / 2 - Math.atan(slope) - 0.05;
      if (t.ang >= stop) {
        t.ang = stop;
        t.state = 2;
        this.fallingTrees.splice(n, 1);
        this.events.push({ k: 'timber', x: t.x + t.ax * reach * 0.7, y: this.height(t.x + t.ax * reach * 0.7, t.z + t.az * reach * 0.7), z: t.z + t.az * reach * 0.7, a: t.s });
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      if ((s.t += dt) > s.life) this.smokes.splice(i, 1);
    }
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.t += dt;
      const g = this.height(d.x, d.z) + 0.3;
      if (d.y > g || d.vy > 0) {
        d.vy -= 20 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
      }
      if (d.y < g) (d.y = g), (d.vy = 0);
      if (d.t > 9) this.decoys.splice(i, 1);
    }
    for (const it of this.items) if (it.back > 0) it.back -= dt;
  }

  private stepChunks(dt: number) {
    const { cp, cq, cv, cw, cs, ct, csz } = this;
    for (let n = this.active.length - 1; n >= 0; n--) {
      const i = this.active[n], a = i * 3, q = i * 4;
      if (this.time < ct[i]) continue;
      this.touched.push(i);
      cv[a + 1] -= 21 * dt;
      cp[a] += cv[a] * dt;
      cp[a + 1] += cv[a + 1] * dt;
      cp[a + 2] += cv[a + 2] * dt;
      const wx = cw[a] * dt * 0.5, wy = cw[a + 1] * dt * 0.5, wz = cw[a + 2] * dt * 0.5;
      const x = cq[q], y = cq[q + 1], z = cq[q + 2], w = cq[q + 3];
      let nx = x + w * wx + wy * z - wz * y, ny = y + w * wy + wz * x - wx * z, nz = z + w * wz + wx * y - wy * x, nw = w - wx * x - wy * y - wz * z;
      const l = 1 / Math.hypot(nx, ny, nz, nw);
      cq[q] = nx * l;
      cq[q + 1] = ny * l;
      cq[q + 2] = nz * l;
      cq[q + 3] = nw * l;
      // Falling masonry glances off any leviathan underneath it.
      for (const lev of this.levs) {
        if (cp[a] < lev.minX || cp[a] > lev.maxX || cp[a + 2] < lev.minZ || cp[a + 2] > lev.maxZ || cp[a + 1] > lev.maxY + 2) continue;
        for (let s = 0; s < lev.nb; s += 2) {
          const ex = cp[a] - lev.bx[s], ey = cp[a + 1] - lev.by[s], ez = cp[a + 2] - lev.bz[s], rr = lev.r + 1.7 * csz[i];
          const d2 = ex * ex + ey * ey + ez * ez;
          if (d2 > rr * rr) continue;
          const d = Math.sqrt(d2) || 1, vn = (cv[a] * ex + cv[a + 1] * ey + cv[a + 2] * ez) / d;
          cp[a] += (ex / d) * (rr - d);
          cp[a + 1] += (ey / d) * (rr - d);
          cp[a + 2] += (ez / d) * (rr - d);
          if (vn < 0) {
            cv[a] -= (ex / d) * vn * 1.4;
            cv[a + 1] -= (ey / d) * vn * 1.4;
            cv[a + 2] -= (ez / d) * vn * 1.4;
          }
          break;
        }
      }
      const half = BH * 0.4 * csz[i], g = this.ground(cp[a], cp[a + 2]) + half;
      if (cp[a + 1] > g) continue;
      const hit = -cv[a + 1];
      cp[a + 1] = g;
      if (hit > 6 && csz[i] === 1) {
        csz[i] = 0.62 + this.rng.f() * 0.2;
        this.events.push({ k: 'chunk', x: cp[a], y: g, z: cp[a + 2], a: hit });
      }
      cv[a + 1] = hit * 0.16;
      cv[a] *= 0.55;
      cv[a + 2] *= 0.55;
      cw[a] *= 0.5;
      cw[a + 1] *= 0.5;
      cw[a + 2] *= 0.5;
      if (hit < 2.4 && Math.abs(cv[a]) + Math.abs(cv[a + 2]) < 1.4) {
        cs[i] = 2;
        this.active.splice(n, 1);
        const k = this.cell(cp[a], cp[a + 2]);
        this.rubble[k] = Math.min(4.6, this.rubble[k] + 1.9 * csz[i] ** 3);
      }
    }
  }
}
