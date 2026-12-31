import { Rng, clamp } from './rng';
import { BIOME_IDS, MODS, TYRES, type BiomeId, type ModId } from './biomes';
import { Level, type ExitSpec, type Portal } from './level';
import { Leviathan } from './leviathan';
import { Brain, DIFFICULTY, Learner, Pack, type DiffId, type Difficulty } from './brain';
import { makeGenome, SPECIES, SPECIES_IDS, type Size, type SpeciesId } from './species';
import { Racer } from './racer';

// One run: a branching graph of levels that are all live at once, the racers crossing them,
// and the packs that hunt there. Everything here is derived from the seed.

export interface Sonar { x: number; y: number; z: number; t: number; range: number; speed: number; owner: number; lvl: number; hostile: boolean; hits: Set<string> }
export type PingKind = 'danger' | 'portal';
export interface Ping { kind: PingKind; x: number; y: number; z: number; t: number; owner: number; lvl: number; ref: number }
export interface Note { t: number; lvl: number; text: string; color: number; n: number }

const DRIVERS = ('Vega Okoro Lindqvist Marisol Teague Ihara Brandt Sable Achterberg Novak Quill Reyes Dunmore Hale Ozturk Pike Abara Bakker Castell Dray Eklund Farrow Galindo Hoshi Imre Joubert Kade Larkin Moreau Nakata Oduya Petrov Quist Rourke Sato Tamm Ueda Varga Whit Xu Yilmaz Zorn Amsel Birch Corvo Dietz Esposito Finch Grau Holt Ivers Jansen Kruse Lund Mbeki Nyberg Ortega Prior Rask Stroud').split(' ');
const COLORS = [0xff7a1f, 0x2fb6d6, 0xf2c230, 0xe8453c, 0x7bc74d, 0xf1efe6, 0xd977b4, 0x4f7fe0];

export interface Result { name: string; color: number; time: number; rank: number }
const FINISHERS = 10;

export class World {
  rng: Rng;
  diff: Difficulty;
  levels: Level[] = [];
  packs: Pack[] = [];
  racers: Racer[] = [];
  sonars: Sonar[] = [];
  pings: Ping[] = [];
  notes: Note[] = [];
  learner = new Learner();
  time = 0;
  opts = { hearing: true };
  layers: number[][] = [];
  over = 0;
  finishers = 0;
  bites = 0;
  /** Route searches used in the current step. */
  paths = 0;
  private noteN = 0;
  /** Racers by level, refreshed every step. */
  private here: Racer[][] = [];
  private due: number[] = [];
  results: Result[] = [];
  nooses = 0;
  trapped = 0;
  inhales = 0;
  leaps = 0;

  constructor(public seed: string, diff: DiffId, public perLevel = 20) {
    this.rng = new Rng(seed);
    this.diff = DIFFICULTY[diff];
    this.graph();
    this.stock();
    this.grid();
  }

  // ───────────────────────── building the run

  private graph() {
    const r = this.rng.fork('graph');
    const shape = [r.int(1, 2), r.int(2, 3), r.int(2, 3), r.int(1, 2)];
    let n = 0;
    this.layers = shape.map((c) => Array.from({ length: c }, () => n++));
    const biomes: BiomeId[] = [];
    while (biomes.length < n) biomes.push(...r.shuffle([...BIOME_IDS]));
    const exits: ExitSpec[][] = Array.from({ length: n }, () => []);
    const doors = new Array<number>(n).fill(0);
    const link = (from: number, to: number, kind: ExitSpec['kind'], cost: number) => {
      if (exits[from].some((e) => e.to === to)) return;
      exits[from].push({ to, kind, cost, entrance: doors[to]++ });
    };
    this.layers.forEach((layer, k) => {
      const next = this.layers[k + 1];
      if (!next) {
        for (const a of layer) link(a, -1, 'finish', 4), (doors[-1] = 0);
        return;
      }
      for (const a of layer) for (const b of r.shuffle([...next]).slice(0, Math.min(next.length, 2))) link(a, b, 'exit', r.int(2, 3));
      // No level may be unreachable.
      for (const b of next) if (!layer.some((a) => exits[a].some((e) => e.to === b))) link(r.pick(layer), b, 'exit', 2);
      const skip = this.layers[k + 2];
      if (skip && r.chance(0.55)) link(r.pick(layer), r.pick(skip), 'shortcut', 5);
      if (k > 0) for (const a of layer) if (r.chance(0.45)) link(a, r.pick(this.layers[k - 1]), 'return', 1);
    });
    this.layers.forEach((layer, k) => {
      for (const i of layer) this.levels.push(new Level(i, k, biomes[i], r.fork('level' + i), Math.max(2, doors[i] + (k === 0 ? 2 : 0)), exits[i]));
    });
  }

  /** One species per level, so every pack hunts with its own kind. Each has a leader worth spotting. */
  private stock() {
    const r = this.rng.fork('fauna'), used = new Set<string>();
    let id = 0, bag: SpeciesId[] = [];
    for (const lv of this.levels) {
      const pack = new Pack(lv);
      this.packs.push(pack);
      const [a, b] = this.diff.count;
      let n = r.int(a, b);
      if (lv.layer === 0) n = Math.max(1, n - 1);
      if (!bag.length) bag = [...SPECIES_IDS];
      const kind = r.weighted(bag, (s) => (SPECIES[s].likes[lv.biome.id] ?? 0) + 0.2);
      bag = bag.filter((s) => s !== kind);
      for (let i = 0; i < n; i++) {
        const size: Size = i === 0 ? (r.chance(0.5) ? 'titan' : 'long') : r.chance(0.35) ? 'long' : 'normal';
        for (const z of [size, 'normal'] as Size[]) {
          const L = new Leviathan(id, makeGenome(r, lv.biome.id, used, kind, z), lv, r.fork('lev' + id));
          if (!L.spawn(i % 4)) continue;
          lv.levs.push(L);
          pack.brains.push(new Brain(L, pack, r.fork('brain' + id++)));
          break;
        }
      }
    }
  }

  /** Fill every level. Those in the first levels are the contenders; the rest are traffic. */
  private grid() {
    const r = this.rng.fork('grid');
    this.shuffle = r.int(0, 59);
    this.levels.forEach((lv) => {
      this.due.push(r.f() * 0.04);
      for (let i = 0; i < this.perLevel; i++) {
        const c = new Racer(this.racers.length, '', r.int(2, 98), 0, { drive: 0, aware: 0, nerve: 0 }, r.fork('racer' + this.racers.length));
        this.racers.push(c);
        this.driver(c, r);
        c.contender = lv.layer === 0;
        c.enter(this, lv.idx, i);
        c.scatter(this);
        c.timer += i * 0.08;
      }
    });
    this.gather();
  }
  /** Put a new driver in a car. */
  private driver(c: Racer, r: Rng) {
    const n = this.hired++, last = DRIVERS[(n * 37 + this.shuffle) % DRIVERS.length];
    c.name = n < DRIVERS.length ? last : `${'ABCDEFGHJKLMNPRSTVWYZ'[(n * 5 + Math.floor(n / DRIVERS.length)) % 21]}. ${last}`;
    c.color = COLORS[n % COLORS.length];
    c.skill = { drive: r.range(0.25, 1), aware: r.range(0.2, 1), nerve: r.f() };
    c.renew();
    c.mods.push({ id: r.chance(0.45) ? 'winch' : r.pick(Object.keys(MODS) as ModId[]), cd: 2, on: 0 });
    c.rating = 0.3 + 0.4 * ((c.skill.drive + c.skill.aware) / 2);
  }
  private hired = 0;
  private shuffle = 0;
  private gather() {
    this.here = this.levels.map(() => []);
    for (const r of this.racers) if (r.state !== 'done' && r.state !== 'out') this.here[r.lvl].push(r);
  }
  /** Everyone currently racing in a level. */
  at(lvl: number): Racer[] {
    return this.here[lvl];
  }

  // ───────────────────────── shared services

  /** Leviathans sharpen up against racers who are doing well, and ease off those who are not. */
  adapt(lvl: number) {
    let s = 0, n = 0;
    for (const r of this.here[lvl] ?? []) if (r.lvl === lvl && !r.gone) (s += r.rating), n++;
    return n ? clamp(0.8 + 0.4 * (s / n), 0.8, 1.2) : 1;
  }
  note(lvl: number, text: string, color: number) {
    this.notes.push({ t: this.time, lvl, text, color, n: this.noteN++ });
    if (this.notes.length > 40) this.notes.shift();
  }
  ping(r: Racer, kind: PingKind, x: number, y: number, z: number, ref: number) {
    this.pings = this.pings.filter((p) => !(p.kind === kind && p.ref === ref && p.lvl === r.lvl));
    this.pings.push({ kind, x, y, z, t: this.time, owner: r.id, lvl: r.lvl, ref });
    // Everyone in the level hears the callout.
    for (const o of this.here[r.lvl]) {
      if (o === r || o.lvl !== r.lvl || o.gone) continue;
      if (kind === 'portal') o.known.add(ref);
      else {
        const L = this.levels[r.lvl].levs.find((l) => l.id === ref);
        if (L) o.spot(ref, { x, y, z, dx: L.dx, dz: L.dz, t: this.time, src: 'ping' }, this, false);
      }
    }
  }
  private quiet: number[] = [];
  sonar(r: Racer) {
    // One pulse serves everyone, so drivers wait their turn instead of all pinging at once.
    if (this.time < (this.quiet[r.lvl] ?? 0)) return void (r.sonarCd = 1.5 + this.rng.f() * 3);
    this.quiet[r.lvl] = this.time + 11;
    const deep = !!r.has('deepsonar');
    r.sonarCd = deep ? 7 : 12;
    this.sonars.push({ x: r.x, y: r.y + 1, z: r.z, t: 0, range: deep ? 165 : 105, speed: 72, owner: r.id, lvl: r.lvl, hostile: false, hits: new Set() });
    // Pinging is loud. Anything with ears gets a fix on the car.
    r.noise = Math.max(r.noise, 95);
  }
  echo(L: Leviathan) {
    this.sonars.push({ x: L.x, y: L.y, z: L.z, t: 0, range: 78, speed: 60, owner: L.id, lvl: L.lv.idx, hostile: true, hits: new Set() });
  }
  roar(L: Leviathan) {
    L.lv.events.push({ k: 'roar', x: L.x, y: L.y, z: L.z, a: L.dx, b: L.dy, c: L.dz, id: L.id });
    for (const r of this.here[L.lv.idx]) if (r.lvl === L.lv.idx && !r.gone && Math.hypot(r.x - L.x, r.z - L.z) < 48) r.jam = 4;
  }
  rumble(lvl: number, x: number, z: number) {
    for (const r of this.here[lvl]) if (r.lvl === lvl && !r.gone) r.feel(x, z);
  }
  through(r: Racer, p: Portal) {
    const from = this.levels[r.lvl];
    from.events.push({ k: 'portal', x: p.x, y: p.y + 5, z: p.z, id: r.id });
    r.rating = clamp(r.rating + 0.04, 0, 1);
    if (p.to < 0) {
      r.state = 'done';
      r.timer = 2.5;
      if (r.contender) {
        r.rank = ++this.finishers;
        this.results.push({ name: r.name, color: r.color, time: this.time, rank: r.rank });
        this.note(r.lvl, r.rank === 1 ? `${r.name} wins the run` : `${r.name} finishes P${r.rank}`, r.color);
      }
      return;
    }
    if (!r.contender) {
      // Traffic belongs to its level: the car leaves and a new driver tops up whichever is emptiest.
      r.state = 'done';
      r.timer = 1;
      return;
    }
    const to = this.levels[p.to];
    this.note(r.lvl, `${r.name} takes a portal to ${to.name}`, r.color);
    r.enter(this, p.to, p.entrance);
    to.events.push({ k: 'arrive', x: r.x, y: r.y + 2, z: r.z, id: r.id });
  }

  // ───────────────────────── stepping

  live(i: number) {
    return this.here[i].length > 0;
  }

  step(dt: number, viewing: number) {
    this.time += dt;
    this.paths = 0;
    this.gather();
    for (let i = 0; i < this.levels.length; i++) {
      // Levels nobody is watching run at a lower rate, staggered so they never all land together.
      const due = (this.due[i] += dt);
      if (i !== viewing && due < 0.042) continue;
      this.due[i] = 0;
      const lv = this.levels[i], pack = this.packs[i], h = Math.min(due, 0.08);
      lv.step(h);
      pack.update(h, this);
      for (const b of pack.brains) b.update(h, this);
      this.suction(lv, h);
      this.contact(lv, pack);
      for (const r of this.here[i]) if (r.lvl === i) r.update(h, this);
      if (i !== viewing) lv.events.length = 0;
    }
    for (const r of this.racers) if (r.state === 'done' && (r.timer -= dt) <= 0 && !this.over) this.recycle(r);
    this.pulses(dt);
    this.pings = this.pings.filter((p) => this.time - p.t < 7);
    this.standings();
    if (!this.over && (this.results.length >= Math.min(FINISHERS, this.perLevel * this.layers[0].length) || this.time > 900)) this.over = this.time;
  }

  /** A finished car goes to a new driver in whichever level has the most room. */
  private recycle(r: Racer) {
    const lv = [...this.levels].sort((a, b) => this.here[a.idx].length - this.here[b.idx].length)[0];
    this.driver(r, this.rng);
    r.contender = false;
    r.enter(this, lv.idx, this.rng.int(0, 5));
    this.here[lv.idx].push(r);
  }

  /** Vacuum mouths drag in cars, pickups, decoys, smoke and loose masonry. */
  private suction(lv: Level, dt: number) {
    for (const L of lv.levs) {
      if (L.draw < 0.05) continue;
      const R = 34 + 4 * L.r, yaw = Math.atan2(L.dx, L.dz) + Math.max(-0.6, Math.min(0.6, L.lookYaw)), fx = Math.sin(yaw), fz = Math.cos(yaw);
      const inCone = (x: number, z: number) => {
        const ex = x - L.x, ez = z - L.z, d = Math.hypot(ex, ez) || 1;
        return d < R && (d < L.headRad + 4 || (ex * fx + ez * fz) / d > 0.72) ? d : 0;
      };
      const pull = (d: number) => L.draw * (4 + 21 * Math.pow(1 - d / R, 1.15));
      for (const r of this.here[lv.idx]) {
        if (r.gone || r.lvl !== lv.idx) continue;
        const d = inCone(r.x, r.z);
        if (!d || lv.los(L.x, L.y + L.r * 0.5, L.z, r.x, r.y + 1.2, r.z) < 0.1) continue;
        const k = Math.min(d, (pull(d) * dt) / (0.72 + 0.4 * TYRES[r.tyre].grip[lv.surf(r.x, r.z)]));
        r.x -= ((r.x - L.x) / d) * k;
        r.z -= ((r.z - L.z) / d) * k;
        r.sucked = 0.35;
        // Close in, the wheels leave the ground.
        if (d < L.headRad + 9 && r.y < L.y + 1) r.vy = Math.max(r.vy, 4.5 * L.draw);
      }
      for (const it of lv.items) {
        if (it.back > 0) continue;
        const d = inCone(it.x, it.z);
        if (!d) {
          it.y = lv.height(it.x, it.z);
          continue;
        }
        const k = Math.min(d, pull(d) * 1.2 * dt);
        it.x -= ((it.x - L.x) / d) * k;
        it.z -= ((it.z - L.z) / d) * k;
        it.y = Math.max(lv.height(it.x, it.z), it.y + (L.y - 1.3 - it.y) * dt * 2);
        if (d < L.headRad + 1) (it.back = 22), (it.x = it.hx), (it.z = it.hz), (it.y = lv.height(it.hx, it.hz));
      }
      for (const list of [lv.smokes, lv.decoys])
        for (let i = list.length - 1; i >= 0; i--) {
          const q = list[i], d = inCone(q.x, q.z);
          if (!d) continue;
          q.x -= ((q.x - L.x) / d) * pull(d) * 1.4 * dt;
          q.z -= ((q.z - L.z) / d) * pull(d) * 1.4 * dt;
          if (d < L.headRad + 2) list.splice(i, 1);
        }
      for (const i of lv.active) {
        const a = i * 3, d = inCone(lv.cp[a], lv.cp[a + 2]);
        if (!d) continue;
        lv.cv[a] -= ((lv.cp[a] - L.x) / d) * 46 * L.draw * dt;
        lv.cv[a + 2] -= ((lv.cp[a + 2] - L.z) / d) * 46 * L.draw * dt;
        lv.cv[a + 1] += 14 * L.draw * dt;
      }
      // Tears trees out and pulls masonry off whatever it is facing.
      if (Math.floor(L.suck * 4) !== Math.floor((L.suck + dt) * 4)) {
        const q = L.headRad + 3 + this.rng.f() * 9, x = L.x + fx * q, z = L.z + fz * q;
        lv.knock(x, lv.height(x, z) + 2, z, 2.5, -fx, -fz);
        if (this.rng.f() < 0.5) lv.smash(x, lv.height(x, z) + 3 + this.rng.f() * 6, z, 1.6, -fx * 16, 4, -fz * 16);
      }
    }
  }

  private pulses(dt: number) {
    for (let i = this.sonars.length - 1; i >= 0; i--) {
      const s = this.sonars[i], r0 = s.t * s.speed;
      s.t += dt;
      const r1 = s.t * s.speed, lv = this.levels[s.lvl];
      if (!s.hostile) {
        const me = this.racers[s.owner];
        for (const L of lv.levs) {
          let first = -1;
          for (let k = 0; k < L.nSeg; k++) {
            const j = Math.min(L.nb - 1, Math.round(L.offs[k] / (0.8 * L.r)));
            const d = Math.hypot(L.bx[j] - s.x, L.by[j] - s.y, L.bz[j] - s.z);
            // Only the segments the wavefront actually crosses light up.
            if (d >= r0 - 1 && d < r1 + 1 && d < s.range) {
              L.ping[k] = 1;
              if (first < 0) first = j;
            }
          }
          if (first >= 0 && !s.hits.has('L' + L.id) && me.lvl === s.lvl) {
            s.hits.add('L' + L.id);
            me.spot(L.id, { x: L.bx[first], y: L.by[first], z: L.bz[first], dx: L.dx, dz: L.dz, t: this.time, src: 'sonar' }, this, true);
          }
        }
        for (const p of lv.portals) if (!me.known.has(p.id) && Math.hypot(p.x - s.x, p.z - s.z) < Math.min(r1, s.range) && me.lvl === s.lvl) {
          me.known.add(p.id);
          this.ping(me, 'portal', p.x, p.y + 7, p.z, p.id);
        }
      } else {
        const b = this.packs[s.lvl].brains.find((o) => o.lev.id === s.owner);
        for (const r of this.here[s.lvl]) {
          if (!b || r.lvl !== s.lvl || r.gone || s.hits.has('R' + r.id)) continue;
          const d = Math.hypot(r.x - s.x, r.z - s.z);
          if (d > r1 || d > s.range) continue;
          s.hits.add('R' + r.id);
          // Shelter with the engine off returns nothing, and neither does a running cloak.
          if (r.expo < 0.1 || lv.los(s.x, s.y + 3, s.z, r.x, r.y + 1.5, r.z) < 0.05) continue;
          const m = { id: r.id, x: r.x, y: r.y, z: r.z, vx: r.vx, vz: r.vz, t: this.time, conf: 0.85, src: 'echo' as const, aware: 0.8, sight: false };
          b.mem.set(r.id, m);
          this.packs[s.lvl].reports.set(r.id, { ...m, by: s.owner });
          r.tagged = 3;
        }
      }
      if (r1 > s.range + 10) this.sonars.splice(i, 1);
    }
  }

  private contact(lv: Level, pack: Pack) {
    for (const b of pack.brains) {
      const L = b.lev;
      const jawY = lv.height(L.x, L.z) - 0.6 * L.r;
      const n = L.noose;
      for (const id of b.caught) {
        const r = this.racers[id];
        if (!n || r.lvl !== lv.idx || r.gone) continue;
        r.caged = { x: n.x, z: n.z, r: n.r, hx: L.x, hz: L.z, body: L.r, t: this.time };
        // The jaws guard the join between head and tail, so the ring has no gap while it holds.
        const ex = r.x - n.x, ez = r.z - n.z, d = Math.hypot(ex, ez), lim = n.r - L.r - 1.4;
        if (L.hold && r.leap <= 0 && d > lim) {
          r.x -= (ex / d) * (d - lim);
          r.z -= (ez / d) * (d - lim);
          r.v *= 0.9;
        }
      }
      for (const r of this.here[lv.idx]) {
        if (r.lvl !== lv.idx || r.gone) continue;
        const m = L.headRad + 4;
        if (r.x < L.minX - m || r.x > L.maxX + m || r.z < L.minZ - m || r.z > L.maxZ + m) continue;
        const d = Math.hypot(r.x - L.x, r.y + 0.8 - L.y, r.z - L.z);
        if (L.y > jawY && d < L.headRad + 1.5 && L.gape > 0.35 && ((L.v > 5 && !L.hold) || L.draw > 0.3) && L.bite <= 0 && r.bump <= 0) {
          this.bitten(r, L, b, pack);
          continue;
        }
        for (let s = 1; s < L.nb; s++) {
          const ex = r.x - L.bx[s], ey = r.y + 0.7 - L.by[s], ez = r.z - L.bz[s], rr = L.r * 1.05 + 1.2;
          if (ex * ex + ey * ey + ez * ez > rr * rr) continue;
          const h = Math.hypot(ex, ez) || 1;
          r.flung(ex / h, ez / h, Math.max(0.2, rr - Math.hypot(ex, ey, ez)), this);
          break;
        }
        if (r.hull <= 0) this.wreck(r, `${r.name} is crushed by ${L.genome.name}`);
      }
    }
  }

  private bitten(r: Racer, L: Leviathan, b: Brain, pack: Pack) {
    const lv = L.lv, arm = r.mods.findIndex((m) => m.id === 'armour');
    L.bite = 0.9;
    this.bites++;
    pack.tension += 0.5;
    b.hit(1);
    lv.events.push({ k: 'bite', x: r.x, y: r.y + 1, z: r.z, id: L.id });
    if (arm >= 0) {
      r.mods.splice(arm, 1);
      r.bump = 1.4;
      r.vx = L.dx * 16;
      r.vz = L.dz * 16;
      r.vy = 9;
      this.note(lv.idx, `${r.name}'s armour breaks in ${L.genome.name}'s jaws`, r.color);
      return;
    }
    r.hull -= this.diff.damage;
    r.rating = clamp(r.rating - 0.07, 0, 1);
    if (r.hull <= 0) this.wreck(r, `${L.genome.name} swallows ${r.name}`);
    else {
      r.bump = 1.4;
      r.vx = -L.dz * 14 + L.dx * 8;
      r.vz = L.dx * 14 + L.dz * 8;
      r.vy = 8;
      this.note(lv.idx, `${r.name} tears free of ${L.genome.name}`, r.color);
    }
  }
  private wreck(r: Racer, text: string) {
    r.state = 'dead';
    r.timer = 4.5;
    r.hull = 100;
    r.deaths++;
    r.cores = Math.floor(r.cores / 2);
    r.winch = null;
    this.levels[r.lvl].events.push({ k: 'wreck', x: r.x, y: r.y + 1, z: r.z });
    this.note(r.lvl, text, r.color);
  }

  private ranked = 0;
  private standings() {
    if (this.time < this.ranked) return;
    this.ranked = this.time + 0.4;
    const live = this.racers.filter((r) => r.contender && r.state !== 'done');
    const score = (r: Racer) => {
      const lv = this.levels[r.lvl];
      let near = 400;
      for (const i of r.known) if (lv.portals[i].kind !== 'return') near = Math.min(near, Math.hypot(lv.portals[i].x - r.x, lv.portals[i].z - r.z));
      return lv.layer * 1000 + Math.min(r.cores, 3) * 90 - near * 0.5;
    };
    live.sort((a, b) => score(b) - score(a) || a.id - b.id).forEach((r, i) => (r.rank = this.finishers + i + 1));
  }

  /** Smallest gap between any two bodies and between any coils of one body, in this level. */
  integrity(i: number): [number, number] {
    let a = 99, b = 99;
    for (const L of this.levels[i].levs) {
      const [p, q] = L.integrity();
      a = Math.min(a, p);
      b = Math.min(b, q);
    }
    return [a, b];
  }
}
