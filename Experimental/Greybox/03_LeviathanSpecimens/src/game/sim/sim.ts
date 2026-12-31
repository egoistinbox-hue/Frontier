import { clamp, Rng, sat, wrapA } from "../core/util";
import { makeGenome, makeStrain, SPECIES, SPECIES_IDS, type SpeciesId, type Strain } from "../creatures/species";
import { BIOMES, DIFFICULTIES, GEAR, HALF, TYRES, type Difficulty, type DifficultyId, type GearId } from "../world/data";
import { randomReach, type Campaign } from "../world/generate";
import type { Item, Level } from "../world/level";
import { stepDestruction } from "./destruction";
import { stepElements } from "./elements";
import { Director } from "./director";
import type { PingKind, SimEvent } from "./events";
import { Leviathan } from "./leviathan";
import { Pack } from "./pack";
import { Intel, Runner } from "./runner";
import { Vehicle, type Chassis } from "./vehicle";

export interface SimOptions {
  seed: string;
  difficulty: DifficultyId;
  adaptive: boolean;
  hearing: boolean;
  /** Drivers kept on the starting level while the later waves last. */
  runners: number;
}
/** Waves in a race. The first starts together, the rest deploy as room opens up. */
export const WAVES = 3;
export interface Pulse {
  x: number;
  y: number;
  z: number;
  r: number;
  max: number;
  veh: number;
  hit: Set<number>;
}
export interface FeedLine {
  id: number;
  t: number;
  level: number;
  text: string;
  tone: "info" | "bad" | "good" | "ping";
}
export interface Marker {
  id: number;
  level: number;
  x: number;
  y: number;
  z: number;
  t: number;
  kind: PingKind;
  text: string;
  by: string;
  color: number;
}

const NAMES = ["Kestrel", "Ibex", "Magpie", "Tern", "Wolverine", "Juniper", "Halcyon", "Rook", "Otter", "Saltbox", "Lark", "Bramble", "Heron", "Badger", "Cinder", "Finch", "Marlin", "Osprey", "Pike", "Quill", "Raven", "Sorrel", "Thistle", "Umber", "Viper", "Wren", "Yarrow", "Zephyr", "Anvil", "Beacon", "Cobalt", "Dingo", "Ember", "Falcon", "Garnet", "Hazel", "Indigo", "Jackal", "Kodiak", "Lynx", "Merlin", "Nomad", "Oriole", "Puma", "Quarry", "Rowan", "Saber", "Talon", "Ursa", "Vesper", "Willow", "Xenon", "Yonder", "Zinc", "Aster", "Boreal", "Caracal", "Drift", "Eider", "Flint", "Grouse", "Harrier", "Isbjorn", "Jasper", "Krait", "Larch", "Mamba", "Needle", "Ochre", "Petrel"];
/** Evenly spread, readable paint jobs for any size of field. */
const paint = (i: number) => {
  const h = (i * 0.61803 + 0.07) % 1,
    s = 0.62 + 0.18 * (i % 2),
    l = 0.5 + 0.09 * (i % 3);
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
};

/** The whole race: every level keeps living whether or not anyone is watching it. */
export class Sim {
  readonly opt: SimOptions;
  readonly campaign: Campaign;
  readonly levels: Level[];
  readonly diff: Difficulty;
  readonly director: Director;
  readonly packs: Pack[] = [];
  readonly intel: Intel[] = [];
  readonly runners: Runner[] = [];
  readonly strains: Strain[] = [];
  readonly pulses: Pulse[][] = [];
  /** Presentation events for the level being watched. */
  events: SimEvent[] = [];
  feed: FeedLine[] = [];
  markers: Marker[] = [];
  time = 0;
  over = false;
  finishers = 0;
  private lastFinish = 0;
  view = 0;
  aiMs = 0;
  /** Route searches still allowed this step; keeps a big field from spiking one frame. */
  paths = 0;
  private lag: number[];
  private rng: Rng;
  private fid = 0;
  private here: Vehicle[][] = [];
  private sonarAt: number[] = [];

  constructor(opt: SimOptions, campaign: Campaign, levels: Level[]) {
    this.opt = opt;
    this.campaign = campaign;
    this.levels = levels;
    const base = DIFFICULTIES[opt.difficulty];
    this.diff = opt.hearing ? base : { ...base, hearing: 0 };
    this.director = new Director(this.diff, opt.adaptive);
    this.rng = new Rng(opt.seed + "/sim");
    this.lag = levels.map((_, i) => i * 0.011);
    this.cast();
    for (const L of levels) for (const p of L.portals) p.color = p.to < 0 ? 0xfff2c4 : BIOMES[levels[p.to].spec.biome].portal;
    this.field();
  }

  /**
   * One species per level. Habitat decides who fits, and a species already in
   * the run is far less likely to be picked again, so every level feels different.
   */
  private cast() {
    const r = this.rng.fork("cast"),
      names = new Set<string>(),
      used = new Map<SpeciesId, number>();
    let uid = 1;
    this.levels.forEach((L, li) => {
      const pack = new Pack(L, this.diff);
      this.packs.push(pack);
      this.intel.push(new Intel());
      this.pulses.push([]);
      this.here.push([]);
      this.sonarAt.push(0);
      const q = r.fork("L" + li);
      const id = q.weighted(SPECIES_IDS, (s) => (SPECIES[s].affinity[L.spec.biome] ?? 0.08) ** 1.5 * 0.08 ** (used.get(s) ?? 0));
      used.set(id, (used.get(id) ?? 0) + 1);
      let strain = this.strains.find((s) => s.species === id);
      if (!strain) this.strains.push((strain = makeStrain(id, r.fork(id))));
      let n = q.int(this.diff.count[0], this.diff.count[1]) + (L.spec.stage >= 2 && q.chance(0.5) ? 1 : 0) + (this.opt.runners > 26 ? 1 : 0);
      n = clamp(n, 2, 7);
      const emit = (e: SimEvent) => {
        if (this.view === L.spec.id) this.events.push(e);
      };
      for (let k = 0; k < n; k++) {
        const g = makeGenome(strain, this.diff, q.fork("g" + k), names);
        let p = randomReach(L, q, 0.55);
        for (let t = 0; t < 60; t++) {
          const far = Math.min(...L.entrances.map((e) => Math.hypot(e.x - p.x, e.z - p.z)));
          const crowd = pack.members.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 50);
          if (far > 66 && !crowd) break;
          p = randomReach(L, q, 0.55);
        }
        pack.members.push(new Leviathan(uid++, g, L, pack, this, emit, p.x, p.z, q.fork("ai" + k)));
      }
    });
  }
  /** Drivers waiting to deploy, in order. */
  private reserve: Runner[] = [];
  private waveT = 0;
  /** The first wave starts together, spread over the entrances in short columns. */
  private field() {
    const r = this.rng.fork("runners"),
      names = r.shuffle([...NAMES]),
      L = this.start,
      hue = r.int(0, 60),
      total = this.opt.runners * WAVES;
    for (let i = 0; i < total; i++) {
      const v = new Vehicle(i, names[i % names.length] + (i >= names.length ? " II" : ""), paint(i + hue), (["buggy", "rover", "skimmer"] as Chassis[])[r.int(0, 2)]);
      const run = new Runner(v, r.fork("r" + i));
      // everyone starts with one random tool
      v.grant(r.pick(["winch", "boost", "smoke", "jump", "decoy", "winch"] as GearId[]));
      this.runners.push(run);
      if (i >= this.opt.runners) {
        v.level = -1;
        v.alive = false;
        this.reserve.push(run);
        continue;
      }
      const e = i % L.entrances.length,
        row = Math.floor(i / L.entrances.length);
      v.place(L, e);
      const lane = (row % 2 ? 1 : -1) * 2.4,
        back = Math.floor(row / 2) * 5.5;
      v.x += Math.cos(v.yaw) * lane - Math.sin(v.yaw) * back;
      v.z += -Math.sin(v.yaw) * lane - Math.cos(v.yaw) * back;
      v.y = L.groundAt(v.x, v.z);
      this.here[L.spec.id].push(v);
    }
  }
  get start() {
    return this.levels.find((l) => l.spec.stage === 0)!;
  }
  get waiting() {
    return this.reserve.length;
  }
  /** Top the starting level back up as drivers leave it through portals. */
  private deploy(dt: number) {
    this.waveT -= dt;
    const L = this.start,
      here = this.here[L.spec.id];
    if (this.waveT > 0 || !this.reserve.length || here.length >= this.opt.runners) return;
    this.waveT = 1.3;
    const v = this.reserve.shift()!.v;
    let e = 0,
      bs = -1;
    L.entrances.forEach((q, i) => {
      const room = Math.min(60, ...here.map((o) => Math.hypot(o.x - q.x, o.z - q.z)), ...this.packs[L.spec.id].members.map((o) => Math.hypot(o.x - q.x, o.z - q.z) * 0.6));
      if (room > bs) {
        bs = room;
        e = i;
      }
    });
    v.alive = true;
    v.clock = 0;
    v.place(L, e);
    v.born = this.time;
    here.push(v);
    if (this.view === L.spec.id) this.events.push({ k: "portal", x: v.x, y: v.y + 1.5, z: v.z, out: true, color: v.color });
  }

  focusOf(id: number) {
    return this.runners[id]?.v.focus ?? 1;
  }
  leviathans(level: number) {
    return this.packs[level].members;
  }
  vehicles(level: number) {
    return this.here[level];
  }

  step(dt: number, view: number) {
    if (this.view !== view) {
      this.view = view;
      this.events.length = 0;
    }
    this.time += dt;
    const t0 = performance.now();
    for (let i = 0; i < this.levels.length; i++) {
      if (i === view) this.stepLevel(i, dt);
      else {
        // unwatched levels tick at ~14 Hz, staggered so the cost never lands on one frame
        this.lag[i] += dt;
        if (this.lag[i] > 0.07) {
          const d = Math.min(0.14, this.lag[i]);
          this.lag[i] -= d;
          this.stepLevel(i, d);
        }
      }
    }
    this.deploy(dt);
    this.director.update(dt, this.runners.filter((r) => r.v.level >= 0).map((r) => r.v), this.packs);
    for (const r of this.runners) this.rank(r.v);
    this.markers = this.markers.filter((m) => this.time - m.t < 7);
    // the race is decided once a full wave is home, or when arrivals dry up
    if (!this.over && (this.finishers >= this.opt.runners || (this.finishers >= this.opt.runners / 2 && this.time - this.lastFinish > 120))) this.over = true;
    this.aiMs += (performance.now() - t0 - this.aiMs) * 0.05;
  }
  private rank(v: Vehicle) {
    if (v.level < 0) {
      v.progress = -1;
      return;
    }
    if (v.finished >= 0) {
      v.progress = 10000 - (v.finished - v.born);
      return;
    }
    const L = this.levels[v.level];
    let d = 400;
    for (const p of L.portals) if (p.to < 0 || this.levels[p.to].spec.stage > L.spec.stage) d = Math.min(d, Math.hypot(p.x - v.x, p.z - v.z));
    v.progress = L.spec.stage * 100 + 60 * (1 - d / 400);
  }

  private stepLevel(i: number, dt: number) {
    const L = this.levels[i],
      vs = this.here[i],
      pack = this.packs[i],
      emit = (e: SimEvent) => {
        if (this.view === i) this.events.push(e);
      };
    L.time += dt;
    const now = L.time;
    if (L.smokes.length) L.smokes = L.smokes.filter((s) => s.until > now);
    if (L.tremors.length) L.tremors = L.tremors.filter((s) => s.until + 0.6 > now);
    if (L.noises.length) L.noises = L.noises.filter((n) => now - n.t < 1.2);
    for (const d of L.decoys) {
      const nx = d.x + Math.sin(d.yaw) * 13 * dt,
        nz = d.z + Math.cos(d.yaw) * 13 * dt;
      if (L.nav.walkable(L.nav.idx(nx, nz), 0.9) && Math.abs(nx) < 200 && Math.abs(nz) < 200) {
        d.x = nx;
        d.z = nz;
      } else d.yaw += 1.3;
      d.y = L.coverAt(d.x, d.z) + 1.5;
      if (Math.floor(now * 1.5) !== Math.floor((now - dt) * 1.5)) L.emitNoise(d.x, d.z, 78, -3 - d.owner, "decoy");
    }
    if (L.decoys.some((d) => d.until < now)) {
      for (const d of L.decoys) if (d.until < now) for (const m of pack.members) if (Math.hypot(m.x - d.x, m.z - d.z) < 45) pack.habit("decoy", 0.22);
      L.decoys = L.decoys.filter((d) => d.until >= now);
    }
    for (const p of L.portals) {
      p.recharge = Math.max(0, p.recharge - dt);
      p.flash = Math.max(0, p.flash - dt * 1.2);
    }
    for (const e of L.entrances) e.flash = Math.max(0, e.flash - dt * 0.8);
    for (const it of L.items)
      if (it.taken) {
        it.respawn -= dt;
        if (it.respawn <= 0) this.restock(L, it);
      }
    this.sweep(i, dt);
    this.intel[i].update(L, dt, pack.members);
    this.paths = this.view === i ? 2 : 4;

    for (const r of this.runners) {
      const v = r.v;
      if (v.level !== i || v.finished >= 0) continue;
      if (!v.alive) {
        v.respawn -= dt;
        if (v.respawn <= 0) {
          v.alive = true;
          v.hp = 100;
          v.place(L, this.rng.int(0, L.entrances.length - 1));
          r.arrive(L);
          emit({ k: "portal", x: v.x, y: v.y + 1.5, z: v.z, out: true, color: v.color });
        }
        continue;
      }
      r.step(L, this, pack.members, vs, dt);
      v.step(L, dt, emit);
      if (v.winch && v.winch.tow >= 0) this.tow(v, dt);
      if (v.hp <= 0) this.wreck(L, v, emit, null);
      else this.interact(L, r, emit);
    }
    // keep a crowd from driving through itself
    for (let a = 0; a < vs.length; a++)
      for (let b = a + 1; b < vs.length; b++) {
        const p = vs[a],
          q = vs[b],
          dx = q.x - p.x,
          dz = q.z - p.z,
          d2 = dx * dx + dz * dz;
        if (d2 > 7.3 || !p.alive || !q.alive || Math.abs(p.y - q.y) > 2) continue;
        const d = Math.sqrt(d2) || 0.01,
          k = ((2.7 - d) / d) * 0.5;
        p.x -= dx * k;
        p.z -= dz * k;
        q.x += dx * k;
        q.z += dz * k;
      }
    L.jets.length = 0;
    L.vortices.length = 0;
    for (const l of pack.members) l.step(dt, vs);
    stepElements(L, this, vs, pack.members, dt, emit);
    pack.update(dt, vs, this.director.pressure);
    stepDestruction(L, dt, emit);
  }

  private tow(v: Vehicle, dt: number) {
    const m = this.runners[v.winch!.tow].v;
    if (!m.alive || m.level !== v.level) {
      v.winch = null;
      return;
    }
    const dx = v.x - m.x,
      dz = v.z - m.z,
      d = Math.hypot(dx, dz) || 1;
    v.winch!.x = m.x;
    v.winch!.y = m.y + 0.7;
    v.winch!.z = m.z;
    if (d > 4) {
      m.vx += (dx / d) * 26 * dt;
      m.vz += (dz / d) * 26 * dt;
    }
    m.bog = Math.max(0, m.bog - dt * 0.6);
    m.stuck = Math.max(0, m.stuck - dt * 0.9);
  }

  private interact(L: Level, r: Runner, emit: (e: SimEvent) => void) {
    const v = r.v;
    for (const it of L.items) {
      if (it.taken || Math.abs(it.x - v.x) > 3 || Math.abs(it.z - v.z) > 3 || Math.hypot(it.x - v.x, it.z - v.z) > 2.9) continue;
      if (it.bait !== undefined) {
        // the "pickup" was a lure
        const l = this.packs[L.spec.id].members.find((m) => m.id === it.bait);
        if (l) l.stim = { x: v.x, z: v.z, loud: 1, t: L.time, kind: "lure" };
        it.taken = true;
        it.respawn = 1e9;
        this.say(L, `${v.name} took the bait`, "bad");
        continue;
      }
      it.taken = true;
      it.respawn = (this.director.supply() * this.rng.range(0.8, 1.6) * 12) / (6 + this.here[L.spec.id].length);
      v.stats.items++;
      let color = 0xffffff;
      if (it.kind === "cell") {
        v.cells = Math.min(6, v.cells + 1);
        color = 0x7df2ff;
      } else if (it.kind === "repair") {
        v.hp = Math.min(100, v.hp + 55);
        color = 0x7dff9a;
      } else if (it.kind === "tyre") {
        if (!v.spareTyres.includes(it.tyre!) && v.tyre !== it.tyre) {
          v.spareTyres.push(it.tyre!);
          if (v.spareTyres.length > 3) v.spareTyres.shift();
        }
        const was = v.tyre;
        r.refit(L);
        if (v.tyre !== was) this.say(L, `${v.name} fits ${TYRES[v.tyre].label.toLowerCase()} tyres`, "good");
        color = TYRES[it.tyre!].color;
      } else {
        v.grant(it.gear!);
        r.refit(L);
        color = GEAR[it.gear!].color;
      }
      emit({ k: "pickup", x: it.x, y: it.y + 1.2, z: it.z, color });
    }
    for (const p of L.portals) {
      if (r.portal !== p || p.recharge > 0 || v.cells < p.cost) continue;
      if (Math.hypot(p.x - v.x, p.z - v.z) > 4.2) continue;
      v.cells -= p.cost;
      p.recharge = 1.1;
      p.uses++;
      p.flash = 1;
      v.stats.portals++;
      emit({ k: "portal", x: p.x, y: p.y + 4, z: p.z, out: false, color: p.color });
      this.here[L.spec.id].splice(this.here[L.spec.id].indexOf(v), 1);
      if (p.to < 0) {
        v.finished = this.time;
        this.finishers++;
        this.lastFinish = this.time;
        this.say(L, `${v.name} finishes ${ordinal(this.finishers)}`, "good");
        return;
      }
      const D = this.levels[p.to];
      v.place(D, p.entrance);
      this.here[p.to].push(v);
      r.arrive(D);
      if (this.view === p.to) this.events.push({ k: "portal", x: v.x, y: v.y + 3, z: v.z, out: true, color: v.color });
      this.say(D, `${v.name} enters ${D.spec.name}`);
      return;
    }
  }
  private restock(L: Level, it: Item) {
    if (it.bait !== undefined) return;
    for (let k = 0; k < 30; k++) {
      const p = randomReach(L, this.rng);
      if (L.obst.query(p.x, p.z, 2, []).length || L.portals.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 14)) continue;
      it.x = p.x;
      it.z = p.z;
      break;
    }
    it.y = L.coverAt(it.x, it.z);
    it.taken = false;
    this.intel[L.spec.id].items.delete(it.id);
  }

  // --- consequences -----------------------------------------------------------
  bitten(v: Vehicle, l: Leviathan) {
    const L = this.levels[v.level];
    v.stats.hits++;
    if (v.shield) {
      v.shield = false;
      v.guard = 1.6;
      v.fling(l.dx * 14, 9, l.dz * 14);
      this.say(L, `${v.name}'s plating stops ${l.genome.name}`, "good");
      if (this.view === v.level) this.events.push({ k: "emp", x: v.x, y: v.y + 1, z: v.z, r: 5 });
      return;
    }
    v.hurt((62 + 46 * this.rng.next()) * this.diff.damage);
    v.fling(l.dx * 10, 7, l.dz * 10);
    v.guard = 0.8;
    if (v.hp <= 0) this.lost(v, l, "takes");
  }
  /** A vehicle finished off by a creature, one way or another. */
  lost(v: Vehicle, by: Leviathan | null, verb: string, quiet = false) {
    this.wreck(
      this.levels[v.level],
      v,
      (e) => {
        if (this.view === v.level) this.events.push(e);
      },
      by,
      verb,
      quiet,
    );
  }
  /** Drawn all the way into an intake. Reactive plating jams the fans instead. */
  swallowed(v: Vehicle, l: Leviathan) {
    if (!v.alive || v.guard > 0) return;
    l.credit(v, 1);
    const m = l.mouth();
    if (this.view === v.level) this.events.push({ k: "gulp", x: m.x, y: m.y, z: m.z, r: l.R, big: true });
    if (v.shield) {
      v.shield = false;
      v.guard = 2;
      v.fling(m.dx * 24, 9, m.dz * 24);
      l.stun = 2.4;
      this.say(this.levels[v.level], `${l.genome.name} chokes on ${v.name}'s plating`, "good");
      return;
    }
    l.swallow(true);
    this.lost(v, l, "swallows", true);
  }
  private wreck(L: Level, v: Vehicle, emit: (e: SimEvent) => void, by: Leviathan | null, verb = "takes", quiet = false) {
    if (!v.alive) return;
    v.alive = false;
    v.hp = 0;
    v.respawn = 6;
    v.winch = null;
    v.stats.wrecks++;
    if (v.gear.length > 1) v.gear.pop();
    v.cells = Math.max(0, v.cells - 1);
    if (!quiet) emit({ k: "blast", x: v.x, y: v.y + 0.8, z: v.z, color: v.color });
    L.emitNoise(v.x, v.z, 90, -2, "blast");
    this.say(L, by ? `${by.genome.name} ${verb} ${v.name}` : `${v.name} is wrecked`, "bad");
  }

  // --- vehicle abilities --------------------------------------------------------
  sonar(L: Level, v: Vehicle) {
    // one ping serves everybody on the channel, so a big field does not fill the air with them
    if (L.time - this.sonarAt[L.spec.id] < 6) return;
    this.sonarAt[L.spec.id] = L.time;
    const amp = !!v.has("amp");
    v.sonarCool = this.rng.range(10, 16) * (amp ? 0.75 : 1);
    v.stats.sonar++;
    const max = amp ? 125 : 82;
    this.pulses[L.spec.id].push({ x: v.x, y: v.y + 1, z: v.z, r: 0, max, veh: v.id, hit: new Set() });
    L.emitNoise(v.x, v.z, amp ? 34 : 58, v.id, "sonar");
    if (this.view === L.spec.id) this.events.push({ k: "sonar", x: v.x, y: v.y + 1, z: v.z, r: max, veh: v.id });
  }
  /** Expand sonar fronts; whichever body segment they reach first gives the creature away. */
  private sweep(i: number, dt: number) {
    const L = this.levels[i],
      list = this.pulses[i];
    if (!list.length) return;
    const o = [0, 0, 0, 0, 0, 0];
    for (const p of list) {
      p.r += 58 * dt;
      for (const l of this.packs[i].members) {
        if (p.hit.has(l.id) || Math.hypot(l.x - p.x, l.z - p.z) > p.r + l.length) continue;
        for (let s = 0; s < l.length; s += l.R * 2) {
          l.trail.at(s, o);
          if (Math.hypot(o[0] - p.x, o[1] - p.y, o[2] - p.z) > p.r) continue;
          p.hit.add(l.id);
          const known = this.intel[i].threats.get(l.id);
          this.intel[i].threats.set(l.id, { x: l.x, z: l.z, vx: l.dx * l.speed, vz: l.dz * l.speed, t: L.time, under: l.under });
          const v = this.runners[p.veh].v;
          if (!known || L.time - known.t > 6) this.ping(L, v, o[0], Math.max(o[1], L.coverAt(o[0], o[2])) + 3, o[2], "danger", (l.under ? "Contact below: " : "Contact: ") + l.sp.name, "c" + l.id);
          break;
        }
      }
    }
    this.pulses[i] = list.filter((p) => p.r < p.max);
  }
  smoke(L: Level, v: Vehicle) {
    v.spend("smoke");
    L.smokes.push({ x: v.x, y: v.y + 2, z: v.z, r: 9, until: L.time + 8 });
    if (this.view === L.spec.id) this.events.push({ k: "smoke", x: v.x, y: v.y + 1, z: v.z, r: 9 });
  }
  decoy(L: Level, v: Vehicle) {
    v.spend("decoy");
    L.decoys.push({ x: v.x, y: v.y + 1, z: v.z, yaw: wrapA(v.yaw + (this.rng.chance(0.5) ? 1.4 : -1.4)), until: L.time + 9, owner: v.id });
  }
  emp(L: Level, v: Vehicle) {
    v.spend("emp");
    if (this.view === L.spec.id) this.events.push({ k: "emp", x: v.x, y: v.y + 1, z: v.z, r: 24 });
    for (const l of this.packs[L.spec.id].members) if (Math.hypot(l.x - v.x, l.z - v.z) < 24 + l.R && l.stun <= 0) l.stun = 3.6 / (0.7 + 0.3 * this.director.pressure);
  }
  jump(L: Level, v: Vehicle) {
    v.spend("jump");
    v.air = true;
    v.vy = 15; // enough to clear a body lying across the way
    v.vx += Math.sin(v.yaw) * 6;
    v.vz += Math.cos(v.yaw) * 6;
    if (this.view === L.spec.id) this.events.push({ k: "jet", x: v.x, y: v.y, z: v.z });
  }
  winch(L: Level, v: Vehicle, x: number, z: number) {
    v.spend("winch");
    const d = Math.hypot(x - v.x, z - v.z) || 1,
      m = Math.min(d, 26);
    const wx = clamp(v.x + ((x - v.x) / d) * m, -HALF + 30, HALF - 30),
      wz = clamp(v.z + ((z - v.z) / d) * m, -HALF + 30, HALF - 30);
    v.winch = { x: wx, y: L.groundAt(wx, wz) + 0.4, z: wz, t: 0, life: 1 + m / 7, tow: -1 };
  }
  ping(L: Level, v: Vehicle, x: number, y: number, z: number, kind: PingKind, text: string, key = kind + text) {
    const I = this.intel[L.spec.id];
    if (L.time - (I.pinged.get(key) ?? -99) < 9) return;
    I.pinged.set(key, L.time);
    this.markers.push({ id: ++this.fid, level: L.spec.id, x, y, z, t: this.time, kind, text, by: v.name, color: v.color });
    if (this.view === L.spec.id) this.events.push({ k: "ping", x, y, z, kind, veh: v.id, text });
    this.say(L, `${v.name}: ${text}`, "ping");
  }
  say(L: Level, text: string, tone: FeedLine["tone"] = "info") {
    this.feed.push({ id: ++this.fid, t: this.time, level: L.spec.id, text, tone });
    if (this.feed.length > 60) this.feed.splice(0, 20);
  }
  /** How watchable a creature is right now, for the automatic camera. */
  drama(l: Leviathan) {
    let d = 1e9;
    for (const v of this.here[l.level.spec.id]) if (v.alive) d = Math.min(d, Math.hypot(v.x - l.x, v.z - l.z));
    const s = l.act === "strike" ? l.plan?.style : null;
    // while it is only a mound chasing a car, the car is the better subject
    if (s === "breach" && l.phase === 0) return 0.75 + 0.5 * sat(1 - d / 60);
    const base = { strike: s === "fire" || s === "vacuum" || s === "breach" ? 1.9 : 1.5, block: 1, hunt: 0.85, perch: 0.8, ambush: 0.45, stalk: 0.5, search: 0.5, investigate: 0.45, patrol: 0.35, retreat: 0.2 }[l.act];
    return base * (l.under ? 0.45 : 1) + 0.7 * sat(1 - d / 80) + (l.stun > 0 ? 0.3 : 0) + (l.pass ? 0.35 : 0);
  }
}
const ordinal = (n: number) => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] ?? "th");
