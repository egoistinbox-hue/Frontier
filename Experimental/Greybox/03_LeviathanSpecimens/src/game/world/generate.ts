import { clamp, dist, lerp, Noise, Rng, sat, smooth, TAU } from "../core/util";
import {
  BIOMES,
  BIOME_IDS,
  CELL,
  GEAR_IDS,
  GRID,
  HALF,
  NAV,
  Surf,
  TYRES,
  TYRE_IDS,
  type BiomeId,
  type GearId,
  type TreeKind,
  type TyreId,
} from "./data";
import { Level, pillarProfile, type Building, type LevelSpec, type Mood, type Obst } from "./level";
import type { NavProfile } from "./nav";

const N2 = GRID * GRID;
const TRAIL: NavProfile = { surf: new Float32Array([1, 1, 1, 1.4, 1.8, Infinity, 1.1, 1, 0.8, Infinity, 0.9, 1]), climb: 0.55 };

// ---------------------------------------------------------------------------
// Campaign graph
// ---------------------------------------------------------------------------

export interface Campaign {
  seed: string;
  specs: LevelSpec[];
  stages: number;
}

/** A layered portal network: several levels are open at once and routes branch, merge and skip. */
export function planCampaign(seed: string): Campaign {
  const r = new Rng(seed + "/campaign");
  const stages = r.int(4, 5);
  const widths: number[] = Array.from({ length: stages }, (_, i) => (i === stages - 1 || i === 0 ? 1 : 2));
  if (stages === 4) widths[r.int(1, 2)] = 3;
  const pool: BiomeId[] = r.shuffle([...BIOME_IDS]);
  const specs: LevelSpec[] = [];
  const byStage: LevelSpec[][] = [];
  const used = new Set<string>();
  for (let s = 0; s < stages; s++) {
    byStage[s] = [];
    for (let k = 0; k < widths[s]; k++) {
      const biome = pool[specs.length % pool.length];
      let name = r.pick(BIOMES[biome].names);
      while (used.has(name)) name = r.pick(BIOMES[biome].names);
      used.add(name);
      const mood = r.weighted<Mood>(["day", "golden", "dusk", "night", "storm"], (m) =>
        m === "golden" ? 3 : m === "dusk" ? 2.4 : m === "night" ? 1.2 : m === "storm" ? 1.5 : 1.6,
      );
      const spec: LevelSpec = {
        id: specs.length,
        key: `${seed}/L${specs.length}`,
        name,
        biome,
        mood,
        stage: s,
        slot: k,
        final: s === stages - 1,
        exits: [],
        entrances: s === 0 ? 4 : 3,
        settlement: biome === "city" ? 1 : r.chance(0.55) ? r.range(0.3, 0.9) : 0,
        flooded: biome === "city" ? r.chance(0.3) : false,
      };
      specs.push(spec);
      byStage[s].push(spec);
    }
  }
  const link = (a: LevelSpec, b: LevelSpec, cost: number) => {
    if (a.exits.some((e) => e.to === b.id)) return;
    a.exits.push({ to: b.id, entrance: r.int(0, b.entrances - 1), cost });
  };
  for (let s = 0; s < stages - 1; s++) {
    const here = byStage[s],
      next = byStage[s + 1];
    for (const b of next) link(r.pick(here), b, r.chance(0.62) ? 1 : 2);
    for (const a of here) {
      if (!a.exits.length) link(a, r.pick(next), 1);
      if (next.length > 1 && r.chance(0.7)) link(a, r.pick(next), 2);
      if (here.length > 1 && r.chance(0.5)) link(a, r.pick(here.filter((q) => q !== a)), 0);
      if (s + 2 < stages && r.chance(0.5)) link(a, r.pick(byStage[s + 2]), r.int(3, 5));
      // A second gate to an already linked level keeps every level multi-exit.
      if (a.exits.length < 2) {
        const e = a.exits[0];
        const alt = specs[e.to];
        a.exits.push({ to: e.to, entrance: (e.entrance + 1) % alt.entrances, cost: Math.min(3, e.cost + 1) });
      }
    }
  }
  for (const f of byStage[stages - 1]) {
    f.exits.push({ to: -1, entrance: 0, cost: 1 });
    f.exits.push({ to: -1, entrance: 0, cost: 3 });
  }
  return { seed, specs, stages };
}

// ---------------------------------------------------------------------------
// Height fields
// ---------------------------------------------------------------------------

type HeightFn = (x: number, z: number) => number;

function heightField(L: Level, n: Noise, r: Rng): HeightFn {
  const ox = r.range(-900, 900),
    oz = r.range(-900, 900);
  switch (L.spec.biome) {
    case "dunes": {
      const th = r.range(0, TAU),
        c = Math.cos(th),
        s = Math.sin(th),
        P = r.range(48, 66),
        A = r.range(6.5, 9.5);
      return (x, z) => {
        const u = (x * c + z * s + 22 * n.s(x * 0.008 + ox, z * 0.008 + oz) + 5 * n.s(x * 0.03, z * 0.03)) / P;
        const f = u - Math.floor(u);
        const p = f < 0.7 ? smooth(0, 0.7, f) : 1 - smooth(0.7, 1, f);
        const amp = A * (0.3 + 0.7 * sat(0.5 + 0.8 * n.s(x * 0.0065 + 9 + ox, z * 0.0065)));
        return 5 * n.fbm(x * 0.005 + ox, z * 0.005 + oz, 3) + amp * p;
      };
    }
    case "desert": {
      return (x, z) => {
        const flat = smooth(0.05, 0.35, n.s(x * 0.0045 + ox, z * 0.0045 + oz));
        const wash = Math.abs(n.s(x * 0.0055 + ox + 0.3 * n.s(x * 0.02, z * 0.02), z * 0.0055 - oz));
        let h = 6 * n.fbm(x * 0.0055 + ox, z * 0.0055, 3) + 1.4 * n.fbm(x * 0.022, z * 0.022 + oz, 2);
        h -= 3.4 * (1 - smooth(0.0, 0.085, wash));
        return lerp(h, -1.4 + 0.15 * n.s(x * 0.05, z * 0.05), flat);
      };
    }
    case "canyon": {
      const w = r.range(0.135, 0.18),
        top = r.range(24, 31);
      return (x, z) => {
        const wx = x + 26 * n.s(x * 0.01 + ox, z * 0.01),
          wz = z + 26 * n.s(x * 0.01, z * 0.01 + oz);
        const a = Math.abs(n.s(wx * 0.0062 + ox, wz * 0.0062)),
          b = Math.abs(n.s(wx * 0.0068 - oz, wz * 0.0068 + ox)) * 1.12;
        const d = Math.min(a, b);
        const wall = smooth(w, w + 0.13, d);
        let h = wall * (top + 9 * n.fbm(x * 0.007, z * 0.007 + ox, 3));
        // stratified terraces
        const t = h / 6.2,
          k = Math.floor(t);
        h = (k + smooth(0.12, 0.62, t - k)) * 6.2;
        return h + 1.3 * n.fbm(x * 0.024 + oz, z * 0.024, 2);
      };
    }
    case "city": {
      return (x, z) => 1.7 * n.fbm(x * 0.005 + ox, z * 0.005 + oz, 2);
    }
    case "forest": {
      L.water = -2.4;
      return (x, z) => {
        let h = 12 * n.fbm(x * 0.0058 + ox, z * 0.0058 + oz, 4) + 3.2;
        const rv = Math.abs(n.s(x * 0.0036 + ox + 0.25 * n.s(x * 0.011, z * 0.011), z * 0.0036 - oz));
        const bed = lerp(-3.1, -5.8, smooth(-0.25, 0.3, n.s(x * 0.013 + 5, z * 0.013)));
        h = lerp(bed, h, smooth(0.028, 0.13, rv));
        return h;
      };
    }
    case "swamp": {
      L.water = 0;
      return (x, z) => 2.5 * n.fbm(x * 0.011 + ox, z * 0.011 + oz, 3, 0.55) + 0.7 * n.s(x * 0.045, z * 0.045 + ox) + 0.25;
    }
    case "tundra": {
      return (x, z) => {
        let h = 8.5 * n.fbm(x * 0.0062 + ox, z * 0.0062 + oz, 3) + 1.1 * n.fbm(x * 0.03, z * 0.03, 2);
        const lake = smooth(0.18, 0.42, n.s(x * 0.0052 - oz, z * 0.0052 + ox));
        h = lerp(h, -4, lake);
        const cr = Math.abs(n.s(x * 0.0075 + ox * 2, z * 0.0075)),
          br = smooth(-0.1, 0.2, n.s(x * 0.018, z * 0.018 + 40));
        return h - 11 * br * (1 - smooth(0.006, 0.03, cr)) * (1 - lake);
      };
    }
    case "volcanic": {
      L.water = -2.2;
      L.lava = true;
      const vx = r.range(-90, 90),
        vz = r.range(-90, 90);
      return (x, z) => {
        let h = 9 * n.ridged(x * 0.0062 + ox, z * 0.0062 + oz, 3) - 1.5 + 1.6 * n.fbm(x * 0.032, z * 0.032, 2);
        const rv = Math.abs(n.s(x * 0.0044 - ox + 0.3 * n.s(x * 0.012, z * 0.012), z * 0.0044 + oz));
        h = lerp(-5.2, h, smooth(0.024, 0.09, rv));
        const d = Math.hypot(x - vx, z - vz);
        const cone = 32 * Math.exp(-((d / 58) ** 2)),
          bowl = 27 * Math.exp(-((d / 20) ** 2));
        return h + cone - bowl;
      };
    }
    default: {
      L.water = 0;
      return (x, z) => {
        const e = n.fbm(x * 0.0072 + ox, z * 0.0072 + oz, 4);
        let h = e * 17 + 1.4;
        const bar = Math.abs(n.s(x * 0.0085 + 60 + ox, z * 0.0085));
        if (h < -0.7) h = Math.max(h, lerp(-0.75, -9, smooth(0.04, 0.16, bar)));
        return h;
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Level
// ---------------------------------------------------------------------------

export function generateLevel(spec: LevelSpec): Level {
  const root = new Rng(spec.key);
  const n = new Noise(root.fork("noise"));
  const L = new Level(spec);
  const city = spec.biome === "city";
  if (city) planRoads(L, root.fork("roads"));
  const hf = heightField(L, n, root.fork("height"));
  if (city && spec.flooded) L.water = 0.35;
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const x = i * CELL - HALF,
        z = j * CELL - HALF;
      let h = hf(x, z);
      const e = Math.max(Math.abs(x), Math.abs(z)) / HALF + 0.022 * n.s(x * 0.018, z * 0.018 + 70);
      const b = smooth(0.875, 0.985, e);
      if (b > 0) h = Math.max(h, L.water + 0.5 * b) + b * (25 + 15 * n.fbm(x * 0.013, z * 0.013 + 31, 3) + 9 * n.ridged(x * 0.03, z * 0.03, 2));
      L.h[j * GRID + i] = h;
    }
  assignSurfaces(L, n);
  L.nav.rebuild();
  placeSites(L, root.fork("sites"));
  carveTrails(L, root.fork("trails"));
  assignSurfaces(L, n);
  L.nav.rebuild();
  settle(L);
  const scatter = root.fork("scatter");
  placePillars(L, scatter);
  if (city) buildCity(L, scatter);
  else if (spec.settlement > 0) buildOutposts(L, scatter);
  placeRocks(L, scatter);
  placeTrees(L, n, scatter);
  placeCover(L, scatter);
  L.nav.rebuild();
  ensureReach(L);
  placeItems(L, root.fork("items"));
  paint(L, n);
  L.h0.set(L.h);
  L.nav.freeze();
  for (const p of L.portals) L.poi.push({ x: p.x, z: p.z, w: 1.4 });
  for (const e of L.entrances) L.poi.push({ x: e.x, z: e.z, w: 0.7 });
  for (let k = 0; k < 14; k++) {
    const p = randomReach(L, scatter);
    L.poi.push({ x: p.x, z: p.z, w: 0.6 + 0.5 * (1 - L.nav.open[L.nav.idx(p.x, p.z)]) });
  }
  return L;
}

function settle(L: Level) {
  for (const p of L.portals) p.y = Math.max(L.heightAt(p.x, p.z), L.water + 0.2);
  for (const e of L.entrances) e.y = Math.max(L.heightAt(e.x, e.z), L.water + 0.2);
}

function planRoads(L: Level, r: Rng) {
  const axis = () => {
    const at: number[] = [],
      w: number[] = [];
    let p = -203 + r.range(0, 14);
    while (p < 206) {
      at.push(p);
      w.push(r.chance(0.22) ? r.range(8.5, 10) : r.range(5.2, 6.8));
      p += r.range(41, 60);
    }
    return { at, w };
  };
  const a = axis(),
    b = axis();
  L.roads = { x: a.at, z: b.at, wx: a.w, wz: b.w };
}
export function roadDist(L: Level, x: number, z: number) {
  const q = L.roads;
  if (!q) return 99;
  let d = 99;
  for (let i = 0; i < q.x.length; i++) d = Math.min(d, Math.abs(x - q.x[i]) - q.wx[i]);
  for (let i = 0; i < q.z.length; i++) d = Math.min(d, Math.abs(z - q.z[i]) - q.wz[i]);
  return d;
}

function assignSurfaces(L: Level, n: Noise) {
  const b = L.spec.biome;
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i,
        x = i * CELL - HALF,
        z = j * CELL - HALF,
        h = L.h[k];
      const il = Math.max(0, i - 1),
        ir = Math.min(GRID - 1, i + 1),
        ju = Math.max(0, j - 1),
        jd = Math.min(GRID - 1, j + 1);
      const slope = Math.hypot(L.h[j * GRID + ir] - L.h[j * GRID + il], L.h[jd * GRID + i] - L.h[ju * GRID + i]) / (2 * CELL);
      let s: Surf;
      const depth = L.water - h;
      if (depth > 0.05) s = L.lava ? Surf.Lava : depth > 1.35 ? Surf.Deep : Surf.Shallow;
      else
        switch (b) {
          case "dunes":
            s = slope > 1.05 ? Surf.Rock : Surf.Sand;
            break;
          case "desert":
            s = slope > 0.75 ? Surf.Rock : h < -0.9 && slope < 0.12 ? Surf.Salt : n.s(x * 0.02, z * 0.02) > 0.45 ? Surf.Rock : Surf.Sand;
            break;
          case "canyon":
            s = slope > 0.6 || h > 9 ? Surf.Rock : Surf.Sand;
            break;
          case "city":
            s = roadDist(L, x, z) < 1.5 ? Surf.Road : Surf.Rock;
            break;
          case "forest":
            s = slope > 0.95 ? Surf.Rock : depth > -0.8 ? Surf.Mud : Surf.Grass;
            break;
          case "swamp":
            s = h > 1.7 ? Surf.Grass : Surf.Mud;
            break;
          case "tundra":
            s = h < -3.4 && slope < 0.15 ? Surf.Ice : slope > 1 ? Surf.Rock : Surf.Snow;
            break;
          case "volcanic":
            s = slope > 0.7 || n.s(x * 0.016, z * 0.016) > 0.3 ? Surf.Rock : Surf.Ash;
            break;
          default:
            s = slope > 0.95 ? Surf.Rock : h < 1.6 ? Surf.Sand : Surf.Grass;
        }
      L.surf[k] = s;
    }
}

// --- sites and trails -------------------------------------------------------

function placeSites(L: Level, r: Rng) {
  const spots: { x: number; z: number }[] = [];
  const nav = L.nav;
  if (L.roads) {
    for (const x of L.roads.x) for (const z of L.roads.z) if (Math.abs(x) < 190 && Math.abs(z) < 190) spots.push({ x, z });
  } else {
    for (let k = 0; k < 900 && spots.length < 150; k++) {
      const x = r.range(-186, 186),
        z = r.range(-186, 186),
        c = nav.idx(x, z);
      if (nav.slope[c] < 0.4 && nav.surf[c] !== Surf.Deep && nav.surf[c] !== Surf.Lava && nav.open[c] > 0.55) spots.push({ x, z });
    }
    while (spots.length < 40) spots.push({ x: r.range(-180, 180), z: r.range(-180, 180) });
  }
  r.shuffle(spots);
  const taken: { x: number; z: number }[] = [];
  const far = (list: { x: number; z: number }[], bias: (s: { x: number; z: number }) => number) => {
    let best = spots[0],
      bs = -1e9;
    for (const s of spots) {
      let d = 400;
      for (const t of list) d = Math.min(d, dist(s.x, s.z, t.x, t.z));
      const score = Math.min(d, 230) + bias(s);
      if (score > bs) {
        bs = score;
        best = s;
      }
    }
    taken.push(best);
    return best;
  };
  // Entrances prefer the rim, exits prefer to be far from every entrance.
  for (let e = 0; e < L.spec.entrances; e++) {
    const s = far(taken, (q) => Math.max(Math.abs(q.x), Math.abs(q.z)) * 0.45 + r.range(0, 25));
    L.entrances.push({ x: s.x, z: s.z, y: 0, yaw: Math.atan2(-s.x, -s.z) + r.range(-0.4, 0.4), flash: 0 });
  }
  L.spec.exits.forEach((x, i) => {
    const s = far(taken, () => r.range(0, 45));
    const dest = x.to;
    L.portals.push({
      id: i,
      x: s.x,
      z: s.z,
      y: 0,
      yaw: r.range(0, Math.PI),
      to: dest,
      entrance: x.entrance,
      cost: x.cost,
      color: 0xffffff,
      recharge: 0,
      uses: 0,
      flash: 0,
    });
  });
}

function carveTrails(L: Level, r: Rng) {
  const nodes = [...L.entrances, ...L.portals];
  // A few junctions make loops, so there is always another way round.
  for (let k = 0; k < 3; k++) nodes.push({ x: r.range(-130, 130), z: r.range(-130, 130) } as (typeof nodes)[0]);
  const edges = new Set<string>();
  const connect = (a: number, b: number) => {
    if (a !== b) edges.add(Math.min(a, b) + ":" + Math.max(a, b));
  };
  // Minimum spanning tree guarantees connectivity, extra short edges add alternatives.
  const inTree = new Set([0]);
  while (inTree.size < nodes.length) {
    let ba = -1,
      bb = -1,
      bd = 1e9;
    for (const a of inTree)
      for (let b = 0; b < nodes.length; b++) {
        if (inTree.has(b)) continue;
        const d = dist(nodes[a].x, nodes[a].z, nodes[b].x, nodes[b].z);
        if (d < bd) {
          bd = d;
          ba = a;
          bb = b;
        }
      }
    connect(ba, bb);
    inTree.add(bb);
  }
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, k) => ({ k, d: dist(p.x, p.z, q.x, q.z) }))
      .filter((q) => q.k !== i)
      .sort((a, b) => a.d - b.d);
    if (near[1]) connect(i, near[1].k);
  });
  const sumH = new Float32Array(N2),
    sumW = new Float32Array(N2),
    maxW = new Float32Array(N2);
  const pts: number[] = [];
  const wet = L.spec.biome === "swamp" || L.spec.biome === "isles";
  for (const e of edges) {
    const [a, b] = e.split(":").map(Number);
    if (!L.nav.path(nodes[a].x, nodes[a].z, nodes[b].x, nodes[b].z, TRAIL, null, pts, 7)) continue;
    const m = pts.length / 2;
    if (m < 3) continue;
    const xs = new Float32Array(m),
      zs = new Float32Array(m),
      hs = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      // round the grid path
      let sx = 0,
        sz = 0,
        c = 0;
      for (let k = -2; k <= 2; k++) {
        const q = clamp(i + k, 0, m - 1);
        sx += pts[q * 2];
        sz += pts[q * 2 + 1];
        c++;
      }
      xs[i] = sx / c;
      zs[i] = sz / c;
    }
    for (let i = 0; i < m; i++) {
      let s = 0,
        c = 0;
      for (let k = -4; k <= 4; k++) {
        const q = clamp(i + k, 0, m - 1);
        s += L.heightAt(xs[q], zs[q]);
        c++;
      }
      const floor = wet ? L.water - 0.55 + 1.1 * sat(0.5 + 0.7 * Math.sin(i * 0.35 + a)) : L.water + 0.55;
      hs[i] = Math.max(s / c, L.water > -900 ? floor : -999);
    }
    // Lipschitz clamp: cut passes through anything steeper than a vehicle can climb.
    const ms = 0.3 * 4;
    for (let i = 1; i < m; i++) hs[i] = Math.min(hs[i], hs[i - 1] + ms);
    for (let i = m - 2; i >= 0; i--) hs[i] = Math.min(hs[i], hs[i + 1] + ms);
    const inner = L.roads ? 3 : r.range(4.5, 6.5),
      outer = inner + 8;
    for (let i = 0; i < m; i++) {
      const c = L.nav.idx(xs[i], zs[i]);
      L.nav.trail[c] = 0;
      const i0 = clamp(Math.floor((xs[i] - outer + HALF) / CELL), 0, GRID - 1),
        i1 = clamp(Math.ceil((xs[i] + outer + HALF) / CELL), 0, GRID - 1),
        j0 = clamp(Math.floor((zs[i] - outer + HALF) / CELL), 0, GRID - 1),
        j1 = clamp(Math.ceil((zs[i] + outer + HALF) / CELL), 0, GRID - 1);
      for (let j = j0; j <= j1; j++)
        for (let q = i0; q <= i1; q++) {
          const d = Math.hypot(q * CELL - HALF - xs[i], j * CELL - HALF - zs[i]);
          if (d > outer) continue;
          const w = 1 - smooth(inner, outer, d),
            k = j * GRID + q;
          sumH[k] += w * w * hs[i];
          sumW[k] += w * w;
          if (w > maxW[k]) maxW[k] = w;
        }
    }
  }
  for (let k = 0; k < N2; k++) if (sumW[k] > 0) L.h[k] = lerp(L.h[k], sumH[k] / sumW[k], maxW[k]);
  // Level pads under portals and entrances.
  for (const p of [...L.entrances, ...L.portals]) {
    const h = Math.max(L.heightAt(p.x, p.z), L.water > -900 ? L.water + 0.5 : -999);
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z);
        if (d < 17) L.h[j * GRID + i] = lerp(h, L.h[j * GRID + i], smooth(7, 17, d));
      }
  }
  L.nav.measureTrails();
}

/** Trails are kept clear, but if anything still cuts a site off, clear and regrade the way in. */
function ensureReach(L: Level) {
  const s = L.entrances[0];
  L.nav.flood(s.x, s.z);
  const targets = [...L.entrances, ...L.portals];
  const pts: number[] = [];
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const t of targets) {
      if (L.nav.reach[L.nav.idx(t.x, t.z)]) continue;
      if (!L.nav.path(s.x, s.z, t.x, t.z, TRAIL, null, pts, 12)) continue;
      changed = true;
      const m = pts.length / 2,
        hs = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        hs[i] = Math.max(L.heightAt(pts[i * 2], pts[i * 2 + 1]), L.water > -900 ? L.water + 0.4 : -999);
        for (const o of L.obst.all)
          if (o.alive && o.type !== "building" && Math.hypot(o.x - pts[i * 2], o.z - pts[i * 2 + 1]) < o.r + 5) o.alive = false;
      }
      const ms = (0.24 + 0.05 * pass) * 4;
      for (let i = 1; i < m; i++) hs[i] = Math.min(hs[i], hs[i - 1] + ms);
      for (let i = m - 2; i >= 0; i--) hs[i] = Math.min(hs[i], hs[i + 1] + ms);
      const sum = new Float32Array(N2),
        wt = new Float32Array(N2),
        mx = new Float32Array(N2);
      for (let i = 0; i < m; i++) {
        const x = pts[i * 2],
          z = pts[i * 2 + 1],
          R = 12;
        for (let j = clamp(Math.floor((z - R + HALF) / CELL), 0, GRID - 1); j <= clamp(Math.ceil((z + R + HALF) / CELL), 0, GRID - 1); j++)
          for (let k = clamp(Math.floor((x - R + HALF) / CELL), 0, GRID - 1); k <= clamp(Math.ceil((x + R + HALF) / CELL), 0, GRID - 1); k++) {
            const w = 1 - smooth(6, R, Math.hypot(k * CELL - HALF - x, j * CELL - HALF - z)),
              c = j * GRID + k;
            if (w <= 0) continue;
            sum[c] += w * w * hs[i];
            wt[c] += w * w;
            mx[c] = Math.max(mx[c], w);
          }
      }
      for (let k = 0; k < N2; k++) if (wt[k] > 0) L.h[k] = lerp(L.h[k], sum[k] / wt[k], mx[k]);
      L.nav.rebuild();
      L.nav.flood(s.x, s.z);
    }
    if (!changed) break;
  }
  L.pillars = L.pillars.filter((p) => L.obst.all.some((o) => o.type === "pillar" && o.ref === p.id && o.alive));
  // refs index into these arrays, so removed entries are only flagged
  L.rocks.forEach((q, i) => {
    const o = L.obst.all.find((k) => k.type === "rock" && k.ref === i);
    if (o && !o.alive) q.r = 0;
    else q.y = L.heightAt(q.x, q.z);
  });
  L.trees.forEach((t) => {
    if (!t.obst.alive) t.state = 3;
    else t.y = L.heightAt(t.x, t.z);
  });
}

export function randomReach(L: Level, r: Rng, minOpen = 0) {
  for (let k = 0; k < 400; k++) {
    const c = r.int(0, NAV * NAV - 1);
    if (L.nav.reach[c] && L.nav.open[c] >= minOpen) return { x: L.nav.cx(c) + r.range(-1.5, 1.5), z: L.nav.cz(c) + r.range(-1.5, 1.5) };
  }
  return { x: L.entrances[0].x, z: L.entrances[0].z };
}

// --- scatter ----------------------------------------------------------------

function obstacle(L: Level, o: Partial<Obst> & Pick<Obst, "x" | "z" | "r" | "type" | "ref" | "top" | "base">): Obst {
  const q: Obst = { hx: 0, hz: 0, alive: true, stamp: 0, ...o };
  L.obst.add(q);
  return q;
}
const scratch: Obst[] = [];
const free = (L: Level, x: number, z: number, r: number) => L.obst.query(x, z, r, scratch).length === 0;
const siteGap = (L: Level, x: number, z: number) => {
  let d = 1e9;
  for (const p of L.portals) d = Math.min(d, dist(x, z, p.x, p.z));
  for (const p of L.entrances) d = Math.min(d, dist(x, z, p.x, p.z));
  return d;
};

function placePillars(L: Level, r: Rng) {
  const kind = L.biome.pillar;
  if (!kind) return;
  const range = { mesa: [9, 16, 17, 34], hoodoo: [5, 8.5, 20, 34], elder: [4, 5.6, 40, 56], ice: [5, 8.5, 22, 40], basalt: [5.5, 10, 16, 30], stack: [5.5, 9.5, 18, 32] }[kind];
  const want = kind === "mesa" ? r.int(7, 11) : r.int(9, 14);
  for (let k = 0; k < 500 && L.pillars.length < want; k++) {
    const x = r.range(-190, 190),
      z = r.range(-190, 190),
      R = r.range(range[0], range[1]) * (L.spec.biome === "dunes" ? 0.75 : 1);
    const c = L.nav.idx(x, z);
    const foot = R * pillarProfile(kind, 0);
    if (L.nav.trail[c] < foot + 7 || siteGap(L, x, z) < foot + 18 || !free(L, x, z, foot + 13)) continue;
    if (L.nav.slope[c] > 0.8 || (L.lava && L.nav.surf[c] === Surf.Lava)) continue;
    let lo = 1e9;
    for (let a = 0; a < 8; a++) lo = Math.min(lo, L.heightAt(x + Math.cos((a * TAU) / 8) * foot, z + Math.sin((a * TAU) / 8) * foot));
    if (L.water - lo > 5) continue;
    const h = r.range(range[2], range[3]) + Math.max(0, L.heightAt(x, z) - lo);
    const id = L.pillars.length;
    L.pillars.push({ id, x, z, baseY: lo - 1.2, r: R, h, kind, rot: r.range(0, TAU), variant: r.int(0, 3) });
    obstacle(L, { x, z, r: R * 1.06, type: "pillar", ref: id, base: lo, top: lo - 1.2 + h });
  }
}

let bid = 0;
function addBuilding(L: Level, x: number, z: number, nx: number, nz: number, ny: number, cw: number, ch: number, style: number, r: Rng, ruin = 0) {
  const hx = (nx * cw) / 2,
    hz = (nz * cw) / 2;
  let lo = 1e9;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) lo = Math.min(lo, L.heightAt(x + a * hx, z + b * hz));
  const total = nx * nz * ny,
    cells = new Uint8Array(total).fill(1);
  let alive = total;
  if (ruin > 0)
    for (let f = 1; f < ny; f++)
      for (let c = 0; c < nz; c++)
        for (let a = 0; a < nx; a++) {
          const k = f * nx * nz + c * nx + a;
          const under = cells[k - nx * nz];
          if (!under || r.chance(ruin * (f / ny) * 1.3)) {
            cells[k] = 0;
            alive--;
          }
        }
  const id = L.buildings.length;
  const o = obstacle(L, { x, z, r: 0, hx, hz, type: "building", ref: id, base: lo, top: lo + ny * ch });
  const b: Building = { id: bid++, x, z, y: lo - 0.3, nx, nz, ny, cw, ch, style, tint: r.next(), cells, alive, total: alive, first: L.cellCount, collapsed: false, stress: 0, fall: null, obst: o };
  b.id = id;
  L.cellCount += total;
  L.buildings.push(b);
}

function buildCity(L: Level, r: Rng) {
  const q = L.roads!;
  const gx = [-HALF * 0.88, ...q.x, HALF * 0.88],
    gz = [-HALF * 0.88, ...q.z, HALF * 0.88];
  const wx = [0, ...q.wx, 0],
    wz = [0, ...q.wz, 0];
  const cx = r.range(-60, 60),
    cz = r.range(-60, 60);
  for (let i = 0; i < gx.length - 1; i++)
    for (let j = 0; j < gz.length - 1; j++) {
      const x0 = gx[i] + wx[i] + 3,
        x1 = gx[i + 1] - wx[i + 1] - 3,
        z0 = gz[j] + wz[j] + 3,
        z1 = gz[j + 1] - wz[j + 1] - 3;
      const w = x1 - x0,
        d = z1 - z0;
      if (w < 12 || d < 12) continue;
      const mx = (x0 + x1) / 2,
        mz = (z0 + z1) / 2;
      const near = 1 - sat(Math.hypot(mx - cx, mz - cz) / 210);
      const roll = r.next();
      if (roll < 0.14) {
        // plaza or park: trees come later, leave it open
        L.poi.push({ x: mx, z: mz, w: 1 });
        continue;
      }
      if (roll < 0.14 + 0.42 * near) {
        const cw = r.range(4.4, 5.2);
        const nx = clamp(Math.floor((w - 2) / cw), 2, 4),
          nz = clamp(Math.floor((d - 2) / cw), 2, 4);
        addBuilding(L, mx, mz, nx, nz, r.int(9, 13) + Math.round(near * 7), cw, 3.6, r.pick([0, 0, 1, 5]), r, r.chance(0.2) ? 0.35 : 0);
      } else {
        const cw = r.range(4.2, 5);
        const cols = w > 27 ? 2 : 1,
          rows = d > 27 ? 2 : 1;
        for (let a = 0; a < cols; a++)
          for (let b = 0; b < rows; b++) {
            if (r.chance(0.12)) continue;
            const lw = w / cols - 3,
              ld = d / rows - 3;
            const nx = clamp(Math.floor(lw / cw), 1, 5),
              nz = clamp(Math.floor(ld / cw), 1, 5);
            addBuilding(L, x0 + (a + 0.5) * (w / cols), z0 + (b + 0.5) * (d / rows), nx, nz, r.int(2, 5) + Math.round(near * r.range(0, 5)), cw, 3.4, r.pick([1, 2, 2, 5]), r, r.chance(0.3) ? 0.5 : 0);
          }
      }
    }
}

function buildOutposts(L: Level, r: Rng) {
  const sites = L.spec.settlement > 0.62 ? 2 : 1;
  const style = { dunes: 4, desert: 4, canyon: 4, forest: 2, swamp: 5, tundra: 5, volcanic: 5, isles: 4, city: 1 }[L.spec.biome];
  for (let s = 0; s < sites; s++) {
    const c = randomFlat(L, r);
    if (!c) continue;
    L.poi.push({ x: c.x, z: c.z, w: 1.3 });
    const m = Math.round(4 + L.spec.settlement * 7);
    for (let k = 0; k < m * 5 && m; k++) {
      if (L.buildings.length >= (s + 1) * m) break;
      const a = r.range(0, TAU),
        d = r.range(9, 44),
        x = c.x + Math.cos(a) * d,
        z = c.z + Math.sin(a) * d;
      const tower = r.chance(0.22),
        cw = tower ? 3.9 : r.range(4, 5);
      const nx = tower ? 2 : r.int(2, 3),
        nz = tower ? 2 : r.int(2, 3),
        ny = tower ? r.int(6, 9) : r.int(1, 3);
      const R = Math.max(nx, nz) * cw * 0.72;
      const g = L.nav.idx(x, z);
      if (Math.abs(x) > 188 || Math.abs(z) > 188) continue;
      if (L.nav.trail[g] < R + 5 || !free(L, x, z, R + 5) || siteGap(L, x, z) < 22) continue;
      if (L.nav.slope[g] > 0.32 || L.nav.surf[g] === Surf.Deep || L.nav.surf[g] === Surf.Lava) continue;
      addBuilding(L, x, z, nx, nz, ny, cw, 3.3, style, r, r.chance(0.5) ? 0.55 : 0.1);
    }
  }
}
function randomFlat(L: Level, r: Rng) {
  for (let k = 0; k < 200; k++) {
    const x = r.range(-150, 150),
      z = r.range(-150, 150),
      c = L.nav.idx(x, z);
    if (L.nav.slope[c] < 0.25 && L.nav.open[c] > 0.8 && siteGap(L, x, z) > 40) return { x, z };
  }
  return null;
}

function placeRocks(L: Level, r: Rng) {
  const want = { dunes: 26, desert: 60, canyon: 56, city: 10, forest: 46, swamp: 26, tundra: 44, volcanic: 70, isles: 46 }[L.spec.biome];
  for (let k = 0; k < want * 6 && L.rocks.length < want; k++) {
    const x = r.range(-200, 200),
      z = r.range(-200, 200),
      R = r.range(0.8, 1.6) + 3.4 * r.next() ** 4;
    const c = L.nav.idx(x, z);
    if (L.nav.trail[c] < R + 4 || !free(L, x, z, R + 2) || siteGap(L, x, z) < 15) continue;
    if (L.nav.surf[c] === Surf.Lava || (L.roads && roadDist(L, x, z) < R + 1)) continue;
    const y = L.heightAt(x, z);
    const id = L.rocks.length;
    const sy = R * r.range(0.65, 1.25);
    L.rocks.push({ x, y, z, r: R, sy, rot: r.range(0, TAU), variant: r.int(0, 2), gone: false });
    obstacle(L, { x, z, r: R * 0.92, type: "rock", ref: id, base: y - 1, top: y + sy * 0.8 });
  }
}

const TREE: Record<TreeKind, [number, number]> = {
  pine: [0.42, 13],
  broad: [0.5, 9.5],
  palm: [0.32, 9],
  cypress: [0.75, 15],
  dead: [0.4, 8],
  cactus: [0.5, 4.6],
  snowpine: [0.42, 11],
};
function placeTrees(L: Level, n: Noise, r: Rng) {
  const b = L.spec.biome;
  const cfg = {
    dunes: [16, 0.1],
    desert: [13, 0.3],
    canyon: [13, 0.24],
    city: [11, 0.5],
    forest: [6.9, 0.8],
    swamp: [9, 0.62],
    tundra: [9.5, 0.42],
    volcanic: [13, 0.2],
    isles: [9.5, 0.45],
  }[b];
  const step = cfg[0];
  for (let z = -206; z < 206; z += step)
    for (let x = -206; x < 206; x += step) {
      const px = x + r.range(-0.42, 0.42) * step,
        pz = z + r.range(-0.42, 0.42) * step;
      const c = L.nav.idx(px, pz),
        s = L.nav.surf[c];
      const clump = sat(0.55 + 0.75 * n.fbm(px * 0.013 + 300, pz * 0.013, 2));
      if (!r.chance(cfg[1] * clump * 1.3)) continue;
      if (L.trees.length > 860) return;
      if (L.nav.trail[c] < 5.5 || s === Surf.Deep || s === Surf.Lava || s === Surf.Ice || L.nav.slope[c] > 0.95) continue;
      if (siteGap(L, px, pz) < 15) continue;
      if (b === "city" && roadDist(L, px, pz) < 1.6) continue;
      if (b === "isles" && s === Surf.Shallow) continue;
      if (b === "dunes" && L.h[0] !== undefined && L.nav.hgt[c] > 0) continue;
      if (!free(L, px, pz, 2.6)) continue;
      const kinds = L.biome.trees;
      const kind = kinds.length > 1 && n.s(px * 0.01 + 80, pz * 0.01) > 0.15 ? kinds[1] : kinds[0];
      const [tr, th] = TREE[kind];
      const k = r.range(0.75, 1.35) * (b === "city" ? 0.75 : 1);
      const y = L.heightAt(px, pz);
      const obst = obstacle(L, { x: px, z: pz, r: tr * k + 0.15, type: "tree", ref: L.trees.length, base: y, top: y + th * k });
      L.trees.push({ x: px, y, z: pz, r: tr * k, h: th * k, scale: k, rot: r.range(0, TAU), kind, state: 0, fall: 0, fallV: 0, fallDir: 0, age: 0, root: 1, burn: 0, char: false, obst });
    }
}

function placeCover(L: Level, r: Rng) {
  const want = r.int(20, 30);
  for (let k = 0; k < 900 && L.covers.length < want; k++) {
    const x = r.range(-190, 190),
      z = r.range(-190, 190),
      c = L.nav.idx(x, z);
    const t = L.nav.trail[c];
    if (t < 6 || t > 34 || siteGap(L, x, z) < 16) continue;
    if (L.nav.slope[c] > 0.5 || L.nav.surf[c] === Surf.Deep || L.nav.surf[c] === Surf.Lava) continue;
    if (!free(L, x, z, 2.8)) continue;
    if (L.covers.some((q) => dist(q.x, q.z, x, z) < 20)) continue;
    let kind = r.pick(L.biome.cover);
    if (kind === "reed" && L.nav.hgt[c] > L.water + 1.2) kind = "fern";
    const R = r.range(3.6, 5.6);
    L.covers.push({ x, z, y: L.heightAt(x, z), r: R, rot: r.range(0, TAU), kind, conceal: { reed: 0.86, fern: 0.8, rockarch: 0.95, drift: 0.82, wreck: 0.88, scrub: 0.74 }[kind], root: 1, gone: false });
  }
}

function placeItems(L: Level, r: Rng) {
  const want = r.int(32, 40);
  const share = new Float32Array(12);
  for (let c = 0; c < NAV * NAV; c++) if (L.nav.reach[c]) share[L.nav.surf[c]]++;
  const fit = (t: TyreId) => {
    let s = 0,
      w = 0;
    for (let i = 0; i < 12; i++) {
      s += share[i] * TYRES[t].grip[i];
      w += share[i];
    }
    return Math.pow(s / Math.max(1, w), 3) + 0.12;
  };
  for (let k = 0; k < 500 && L.items.length < want; k++) {
    const p = randomReach(L, r);
    if (siteGap(L, p.x, p.z) < 14 || !free(L, p.x, p.z, 1.6)) continue;
    if (L.items.some((i) => dist(i.x, i.z, p.x, p.z) < 17)) continue;
    const roll = r.next();
    const it = { id: L.items.length, x: p.x, z: p.z, y: Math.max(L.heightAt(p.x, p.z), L.water), taken: false, respawn: 0 };
    if (roll < 0.3) L.items.push({ ...it, kind: "tyre", tyre: r.weighted(TYRE_IDS.filter((t) => t !== "terrain"), fit) });
    else if (roll < 0.58) L.items.push({ ...it, kind: "gear", gear: r.pick(GEAR_IDS) as GearId });
    else if (roll < 0.9) L.items.push({ ...it, kind: "cell" });
    else L.items.push({ ...it, kind: "repair" });
  }
}

// --- colour -----------------------------------------------------------------

function paint(L: Level, n: Noise) {
  const g = L.biome.ground.map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]);
  const out = [0, 0, 0];
  const mix = (c: number[], t: number) => {
    out[0] = lerp(out[0], c[0], t);
    out[1] = lerp(out[1], c[1], t);
    out[2] = lerp(out[2], c[2], t);
  };
  const b = L.spec.biome;
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i,
        x = i * CELL - HALF,
        z = j * CELL - HALF,
        h = L.h[k];
      const sl =
        Math.hypot(
          L.h[j * GRID + Math.min(GRID - 1, i + 1)] - L.h[j * GRID + Math.max(0, i - 1)],
          L.h[Math.min(GRID - 1, j + 1) * GRID + i] - L.h[Math.max(0, j - 1) * GRID + i],
        ) /
        (2 * CELL);
      const m = n.fbm(x * 0.018 + 5, z * 0.018, 3);
      out[0] = g[1][0];
      out[1] = g[1][1];
      out[2] = g[1][2];
      const lo = b === "canyon" ? 6 : b === "isles" ? 1.8 : 0,
        hi = b === "canyon" ? 26 : 9;
      mix(g[0], sat((lo - h) / 4 + 0.5 + m * 0.6) * 0.8);
      mix(g[2], sat((h - hi * 0.45) / hi + m * 0.45) * 0.85);
      // stone shows through on steep ground, banded in canyons
      const steep = smooth(0.55, 1.05, sl + m * 0.12);
      mix(g[3], steep * 0.9);
      if (b === "canyon" || b === "desert") {
        const band = Math.sin(h * 1.55 + m * 2.2);
        const f = 1 + 0.13 * band * (0.35 + 0.65 * steep);
        out[0] *= f;
        out[1] *= f * 0.99;
        out[2] *= f * 0.97;
      }
      const t = L.nav.trail[L.nav.idx(x, z)];
      if (!L.roads && t < 6) mix(g[4], (1 - t / 6) * 0.55);
      const s = L.surf[k];
      if (s === Surf.Mud) mix([62, 52, 36], 0.45);
      if (s === Surf.Ice) mix([126, 178, 204], 0.75);
      if (s === Surf.Salt) mix([206, 190, 168], 0.7);
      if (s === Surf.Shallow || s === Surf.Deep) mix([70, 70, 52], 0.4);
      if (s === Surf.Lava) mix([30, 18, 16], 0.8);
      const f = 1 + 0.1 * n.s(x * 0.09, z * 0.09);
      L.tint[k * 4] = clamp(out[0] * f, 0, 255);
      L.tint[k * 4 + 1] = clamp(out[1] * f, 0, 255);
      L.tint[k * 4 + 2] = clamp(out[2] * f, 0, 255);
      // alpha carries glossiness for the terrain shader
      L.tint[k * 4 + 3] = s === Surf.Ice ? 255 : s === Surf.Mud ? 105 : s === Surf.Shallow || s === Surf.Deep ? 90 : s === Surf.Salt ? 60 : s === Surf.Road ? 70 : 12;
    }
}
