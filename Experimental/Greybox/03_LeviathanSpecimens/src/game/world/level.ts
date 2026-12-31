import { clamp, sat, smooth } from "../core/util";
import {
  BIOMES,
  CELL,
  GRID,
  HALF,
  Surf,
  type Biome,
  type BiomeId,
  type CoverKind,
  type GearId,
  type PillarKind,
  type TreeKind,
  type TyreId,
} from "./data";
import { NavGrid } from "./nav";

export interface LevelSpec {
  id: number;
  key: string;
  name: string;
  biome: BiomeId;
  mood: Mood;
  stage: number;
  slot: number;
  final: boolean;
  exits: { to: number; entrance: number; cost: number }[];
  entrances: number;
  /** 0..1 amount of ruins / settlement mixed into the biome. */
  settlement: number;
  flooded: boolean;
}
export type Mood = "day" | "golden" | "dusk" | "night" | "storm";

export interface Pillar {
  id: number;
  x: number;
  z: number;
  baseY: number;
  r: number;
  h: number;
  kind: PillarKind;
  rot: number;
  variant: number;
}

/** Radius profile shared by the mesh builder and the coil planner, so bodies hug the stone. */
export function pillarProfile(kind: PillarKind, t: number) {
  switch (kind) {
    case "mesa":
      return t < 0.16 ? 1.32 - t * 1.9 : t < 0.55 ? 1.02 - (t - 0.16) * 0.12 : 0.96 - (t - 0.55) * 0.1;
    case "hoodoo":
      return t < 0.12 ? 1.28 - t * 2 : t < 0.66 ? 1.04 - (t - 0.12) * 0.62 : t < 0.8 ? 0.7 + (t - 0.66) * 1.9 : 0.97 - (t - 0.8) * 1.1;
    case "elder":
      return t < 0.1 ? 1.75 - t * 7 : 1.05 - (t - 0.1) * 0.38;
    case "ice":
      return t < 0.15 ? 1.25 - t * 1.6 : 1.01 - Math.pow((t - 0.15) / 0.85, 1.5) * 0.72;
    case "basalt":
      return 1.08 - 0.05 * Math.floor(t * 5);
    default:
      return t < 0.14 ? 0.86 + t * 0.6 : t < 0.6 ? 0.94 - (t - 0.14) * 0.24 : 0.83 + (t - 0.6) * 0.42;
  }
}

export interface Obst {
  x: number;
  z: number;
  r: number;
  /** Box half extents, 0 when the obstacle is a circle. */
  hx: number;
  hz: number;
  base: number;
  top: number;
  type: "pillar" | "tree" | "rock" | "building";
  ref: number;
  alive: boolean;
  stamp: number;
}

export interface Tree {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
  scale: number;
  rot: number;
  kind: TreeKind;
  /** 0 standing, 1 toppling, 2 down, 3 gone, 4 torn out and flying */
  state: number;
  fall: number;
  fallV: number;
  fallDir: number;
  age: number;
  /** 1 rooted firmly, 0 torn out. */
  root: number;
  /** Seconds since it caught fire, 0 when it is not burning. */
  burn: number;
  char: boolean;
  obst: Obst;
}
export interface Rock {
  x: number;
  y: number;
  z: number;
  r: number;
  sy: number;
  rot: number;
  variant: number;
  gone: boolean;
}
export interface Cover {
  x: number;
  y: number;
  z: number;
  r: number;
  rot: number;
  kind: CoverKind;
  conceal: number;
  root: number;
  gone: boolean;
}
/** Burning ground. */
export interface Fire {
  x: number;
  y: number;
  z: number;
  r: number;
  t0: number;
  until: number;
}
/** A flame stream or suction cone in progress. Rebuilt every step by whoever is producing it. */
export interface Blast {
  lev: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  /** Reach in metres, cut short by whatever it hits. */
  len: number;
  half: number;
  power: number;
}
/** Scenery torn loose and flying toward a maw, or falling back down. */
export interface Loose {
  kind: "tree" | "rock" | "cover";
  ref: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  turn: number;
  spin: number;
  size: number;
  t: number;
}
export interface Building {
  id: number;
  x: number;
  z: number;
  y: number;
  nx: number;
  nz: number;
  ny: number;
  cw: number;
  ch: number;
  style: number;
  tint: number;
  cells: Uint8Array;
  alive: number;
  total: number;
  first: number;
  collapsed: boolean;
  stress: number;
  /** Set while the upper floors topple or pancake; the renderer animates it. */
  fall: Fall | null;
  obst: Obst;
}
export interface Fall {
  from: number;
  ang: number;
  vel: number;
  /** Horizontal unit direction of the fall. */
  dx: number;
  dz: number;
  drop: number;
  topple: boolean;
  t: number;
}
export interface Tremor {
  x: number;
  z: number;
  r: number;
  t0: number;
  until: number;
  lev: number;
  /** False while it still shadows its target, true once the strike point is fixed. */
  fixed: boolean;
}
export interface Portal {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Destination level id, or -1 for the finish gate. */
  to: number;
  entrance: number;
  cost: number;
  color: number;
  recharge: number;
  uses: number;
  flash: number;
}
export interface Entrance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  flash: number;
}
export type ItemKind = "tyre" | "gear" | "cell" | "repair";
export interface Item {
  id: number;
  x: number;
  y: number;
  z: number;
  kind: ItemKind;
  tyre?: TyreId;
  gear?: GearId;
  taken: boolean;
  respawn: number;
  /** Set when a leviathan's lure is impersonating a pickup. */
  bait?: number;
}
export interface Noise2 {
  x: number;
  z: number;
  power: number;
  t: number;
  src: number;
  kind: "engine" | "boost" | "sonar" | "crash" | "decoy" | "blast";
}
export interface Smoke {
  x: number;
  y: number;
  z: number;
  r: number;
  until: number;
}
export interface Decoy {
  x: number;
  y: number;
  z: number;
  yaw: number;
  until: number;
  owner: number;
}

const OCELL = 12;
const ON = Math.ceil((HALF * 2) / OCELL);
let stamp = 1;

/** Uniform hash grid over static obstacles. */
export class ObstacleIndex {
  private cells: Obst[][] = Array.from({ length: ON * ON }, () => []);
  readonly all: Obst[] = [];
  add(o: Obst) {
    this.all.push(o);
    const rx = Math.max(o.r, o.hx),
      rz = Math.max(o.r, o.hz);
    const x0 = clamp(Math.floor((o.x - rx + HALF) / OCELL), 0, ON - 1),
      x1 = clamp(Math.floor((o.x + rx + HALF) / OCELL), 0, ON - 1),
      z0 = clamp(Math.floor((o.z - rz + HALF) / OCELL), 0, ON - 1),
      z1 = clamp(Math.floor((o.z + rz + HALF) / OCELL), 0, ON - 1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.cells[z * ON + x].push(o);
  }
  /** Fills `out` with live obstacles whose bounds touch the query circle. */
  query(x: number, z: number, r: number, out: Obst[]) {
    out.length = 0;
    stamp++;
    const x0 = clamp(Math.floor((x - r + HALF) / OCELL), 0, ON - 1),
      x1 = clamp(Math.floor((x + r + HALF) / OCELL), 0, ON - 1),
      z0 = clamp(Math.floor((z - r + HALF) / OCELL), 0, ON - 1),
      z1 = clamp(Math.floor((z + r + HALF) / OCELL), 0, ON - 1);
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        const list = this.cells[j * ON + i];
        for (let k = 0; k < list.length; k++) {
          const o = list[k];
          if (!o.alive || o.stamp === stamp) continue;
          o.stamp = stamp;
          if (gap(o, x, z) < r) out.push(o);
        }
      }
    return out;
  }
}
/** Signed ground-plane distance from a point to an obstacle's edge. */
export function gap(o: Obst, x: number, z: number) {
  if (o.hx > 0) {
    const dx = Math.max(Math.abs(x - o.x) - o.hx, 0),
      dz = Math.max(Math.abs(z - o.z) - o.hz, 0);
    if (dx === 0 && dz === 0) return Math.max(Math.abs(x - o.x) - o.hx, Math.abs(z - o.z) - o.hz);
    return Math.hypot(dx, dz);
  }
  return Math.hypot(x - o.x, z - o.z) - o.r;
}

const RG = GRID - 1;

export class Level {
  readonly spec: LevelSpec;
  readonly biome: Biome;
  readonly h = new Float32Array(GRID * GRID);
  readonly h0 = new Float32Array(GRID * GRID);
  readonly surf = new Uint8Array(GRID * GRID);
  readonly tint = new Uint8Array(GRID * GRID * 4);
  /** Settled debris volume, lets rubble pile up instead of interpenetrating. */
  readonly rubble = new Float32Array(RG * RG);
  water = -999;
  lava = false;
  roads: { x: number[]; z: number[]; wx: number[]; wz: number[] } | null = null;
  readonly obst = new ObstacleIndex();
  readonly nav: NavGrid;
  pillars: Pillar[] = [];
  trees: Tree[] = [];
  rocks: Rock[] = [];
  covers: Cover[] = [];
  buildings: Building[] = [];
  cellCount = 0;
  portals: Portal[] = [];
  entrances: Entrance[] = [];
  items: Item[] = [];
  noises: Noise2[] = [];
  smokes: Smoke[] = [];
  decoys: Decoy[] = [];
  /** Telegraphed eruption points: drivers can feel them, effects draw them. */
  tremors: Tremor[] = [];
  fires: Fire[] = [];
  jets: Blast[] = [];
  vortices: Blast[] = [];
  loose: Loose[] = [];
  /** Indices of trees that are on fire. */
  burning: number[] = [];
  /** Bumped when ground cover or boulders are torn away or burnt. */
  clutterVersion = 0;
  /** Trees whose pose or colour changed since the renderer last looked. */
  readonly treeDirty = new Set<number>();
  /** Trees currently bent over by suction. */
  readonly leaning = new Set<number>();
  /** Bumped when ground colours change, for example by scorching. */
  tintVersion = 0;
  /** Patrol anchors: portals, junctions, item clusters. */
  poi: { x: number; z: number; w: number }[] = [];
  time = 0;
  /** Bumped whenever craters change the heightfield; the renderer re-uploads dirty rows. */
  heightVersion = 0;
  dirty0 = GRID;
  dirty1 = -1;
  buildingVersion = 0;
  treeVersion = 0;

  constructor(spec: LevelSpec) {
    this.spec = spec;
    this.biome = BIOMES[spec.biome];
    this.nav = new NavGrid(this);
  }

  heightAt(x: number, z: number) {
    const gx = clamp((x + HALF) / CELL, 0, GRID - 1.001),
      gz = clamp((z + HALF) / CELL, 0, GRID - 1.001);
    const i = gx | 0,
      j = gz | 0,
      u = gx - i,
      v = gz - j,
      k = j * GRID + i,
      h = this.h;
    const a = h[k] + (h[k + 1] - h[k]) * u,
      b = h[k + GRID] + (h[k + GRID + 1] - h[k + GRID]) * u;
    return a + (b - a) * v;
  }
  rubbleAt(x: number, z: number) {
    const i = clamp(((x + HALF) / CELL) | 0, 0, RG - 1),
      j = clamp(((z + HALF) / CELL) | 0, 0, RG - 1);
    return this.rubble[j * RG + i];
  }
  addRubble(x: number, z: number, vol: number, cap: number) {
    const i = clamp(((x + HALF) / CELL) | 0, 0, RG - 1),
      j = clamp(((z + HALF) / CELL) | 0, 0, RG - 1),
      k = j * RG + i;
    this.rubble[k] = Math.min(cap, this.rubble[k] + vol);
  }
  groundAt(x: number, z: number) {
    return this.heightAt(x, z) + this.rubbleAt(x, z);
  }
  /** Ground or liquid surface, whichever is higher. */
  coverAt(x: number, z: number) {
    return Math.max(this.heightAt(x, z), this.water);
  }
  surfAt(x: number, z: number): Surf {
    const i = clamp(Math.round((x + HALF) / CELL), 0, GRID - 1),
      j = clamp(Math.round((z + HALF) / CELL), 0, GRID - 1);
    return this.surf[j * GRID + i];
  }
  depthAt(x: number, z: number) {
    return this.water - this.heightAt(x, z);
  }

  /** Permanent crater with a raised lip; depth is limited relative to the original surface. */
  dent(x: number, z: number, r: number, depth: number, lip: number) {
    // gate pads are bedrock
    for (const q of [...this.portals, ...this.entrances]) if (Math.hypot(q.x - x, q.z - z) < r + 7) return;
    const R = r * 1.75;
    const i0 = clamp(Math.floor((x - R + HALF) / CELL), 0, GRID - 1),
      i1 = clamp(Math.ceil((x + R + HALF) / CELL), 0, GRID - 1),
      j0 = clamp(Math.floor((z - R + HALF) / CELL), 0, GRID - 1),
      j1 = clamp(Math.ceil((z + R + HALF) / CELL), 0, GRID - 1);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z) / r;
        if (d > 1.75) continue;
        const k = j * GRID + i;
        const bowl = -depth * (1 - smooth(0.15, 1, d));
        const rim = lip * smooth(0.55, 1.05, d) * (1 - smooth(1.05, 1.75, d));
        this.h[k] = clamp(this.h[k] + bowl + rim, this.h0[k] - 3.2, this.h0[k] + 1.8);
      }
    this.dirty0 = Math.min(this.dirty0, j0);
    this.dirty1 = Math.max(this.dirty1, j1);
    this.heightVersion++;
  }

  /** Blacken the ground. */
  scorch(x: number, z: number, r: number, k: number) {
    const i0 = clamp(Math.floor((x - r + HALF) / CELL), 0, GRID - 1),
      i1 = clamp(Math.ceil((x + r + HALF) / CELL), 0, GRID - 1),
      j0 = clamp(Math.floor((z - r + HALF) / CELL), 0, GRID - 1),
      j1 = clamp(Math.ceil((z + r + HALF) / CELL), 0, GRID - 1),
      t = this.tint;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const w = k * (1 - smooth(0.35, 1.05, Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z) / r)),
          q = (j * GRID + i) * 4;
        if (w <= 0) continue;
        t[q] += (24 - t[q]) * w;
        t[q + 1] += (20 - t[q + 1]) * w;
        t[q + 2] += (18 - t[q + 2]) * w;
      }
    this.tintVersion++;
  }

  emitNoise(x: number, z: number, power: number, src: number, kind: Noise2["kind"]) {
    this.noises.push({ x, z, power, t: this.time, src, kind });
    if (this.noises.length > 80) this.noises.splice(0, this.noises.length - 80);
  }

  /** How well a point is concealed by vegetation, drifts or overhangs (0..1). */
  concealAt(x: number, z: number) {
    let best = 0;
    for (const c of this.covers) {
      if (c.gone) continue;
      const dx = c.x - x,
        dz = c.z - z,
        d2 = dx * dx + dz * dz;
      if (d2 < c.r * c.r) best = Math.max(best, c.conceal * (1 - 0.35 * sat(Math.sqrt(d2) / c.r)));
    }
    return best;
  }

  /**
   * Line of sight as a transmittance (0 = blocked, 1 = clear). Marches the coarse
   * occluder grid, so cost depends only on distance, never on object count.
   * `thermal` looks through smoke; `solid` ignores leaves as well.
   */
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number, thermal = false, solid = false) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az;
    const d = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(d / 3.2));
    const nav = this.nav;
    let t = 1;
    for (let i = 1; i < n; i++) {
      const f = i / n;
      const x = ax + dx * f,
        z = az + dz * f,
        y = ay + dy * f;
      const c = nav.idx(x, z);
      if (nav.top[c] > y + 0.3 && f < 0.97) return 0;
      if (!solid && nav.canopy[c] > y) t *= 1 - 0.34 * nav.foliage[c];
      if (t < 0.06) return 0;
    }
    if (!thermal)
      for (const s of this.smokes) {
        if (s.until < this.time) continue;
        const f = sat(((s.x - ax) * dx + (s.z - az) * dz) / (d * d + 1e-6));
        const q = Math.hypot(ax + dx * f - s.x, ay + dy * f - s.y, az + dz * f - s.z);
        if (q < s.r) t *= 0.08;
      }
    return t;
  }

  slopeAt(x: number, z: number) {
    const e = CELL;
    const sx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e),
      sz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return Math.hypot(sx, sz);
  }
}

