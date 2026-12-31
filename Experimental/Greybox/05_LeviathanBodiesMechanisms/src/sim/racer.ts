import { Rng, approach, clamp, lerp, smooth, wrapPi, TAU } from './rng';
import { Level, HALF, NAV, NCELL, NN, PLAY, O_BLD, O_PORTAL, O_TREE, type Item, type NavOpt } from './level';
import { MODS, TYRES, type ModId, type TyreId } from './biomes';
import type { World } from './world';

// AI drivers. They know only what they have seen, heard on sonar or been pinged:
// portals must be discovered and leviathans are avoided from remembered positions.

export type RState = 'drive' | 'hide' | 'winch' | 'dead' | 'warp' | 'done' | 'out';
export type GoalKind = 'explore' | 'item' | 'portal' | 'flee' | 'hide';
export interface Mod { id: ModId; cd: number; on: number }
export interface Contact { x: number; y: number; z: number; dx: number; dz: number; t: number; src: 'seen' | 'sonar' | 'ping' }

const THREAT = new Float32Array(NN);
const EX = 22, EC = 20;

export class Racer {
  lvl = 0;
  x = 0; y = 0; z = 0;
  vx = 0; vz = 0; vy = 0;
  yaw = 0; pitch = 0; roll = 0;
  v = 0;
  steer = 0;
  spin = 0;
  air = false;
  hover = 0;
  hull = 100;
  cores = 0;
  tyre: TyreId = 'all';
  spare: TyreId | null = null;
  swap = 0;
  mods: Mod[] = [];
  state: RState = 'warp';
  timer = 1;
  /** What a leviathan's senses can work with. */
  expo = 1;
  noise = 0;
  tremor = 0;
  jam = 0;
  known = new Set<number>();
  contacts = new Map<number, Contact>();
  seen = new Uint8Array(EX * EX);
  goal: { kind: GoalKind; x: number; z: number; ref: number; t: number } | null = null;
  path: number[] = [];
  pi = 0;
  danger = 0;
  rating = 0.5;
  sonarCd = 2;
  contender = false;
  /** Held inside a leviathan's ring. */
  caged: { x: number; z: number; r: number; hx: number; hz: number; body: number; t: number } | null = null;
  leap = 0;
  sucked = 0;
  rank = 0;
  deaths = 0;
  escapes = 0;
  visited: number[] = [];
  /** `reach` is how close to stop. A fast pull is an escape, a slow one a climb. */
  winch: { x: number; y: number; z: number; t: number; fast?: boolean; reach?: number } | null = null;
  bump = 0;
  tagged = 0;
  private hot = 0;
  private th: number;
  private replan = 0;
  private stuck = 0;
  private lastX = 0;
  private lastZ = 0;
  private react = 0;
  private hideT = 0;
  private dodge: { x: number; z: number; t: number } | null = null;
  private badPortal = new Map<number, number>();
  /** Goals with no route from here, and when to try them again. */
  private noGo = new Map<string, number>();

  constructor(public id: number, public name: string, public num: number, public color: number, public skill: { drive: number; aware: number; nerve: number }, private rng: Rng) {
    this.th = rng.f() * 0.3;
  }
  get gone() {
    return this.state === 'dead' || this.state === 'done' || this.state === 'out' || this.state === 'warp';
  }
  has(m: ModId) {
    return this.mods.find((o) => o.id === m);
  }
  private use(m: ModId): boolean {
    const o = this.has(m);
    if (!o || o.cd > 0 || this.jam > 0) return false;
    o.cd = MODS[m].cd;
    return true;
  }

  /** Fresh car, fresh driver. */
  renew() {
    this.hull = 100;
    this.cores = this.deaths = this.escapes = this.rank = 0;
    this.tyre = 'all';
    this.spare = null;
    this.mods = [];
    this.visited = [];
    this.caged = null;
  }
  /** Move to open ground anywhere in the level, for the opening line-up. */
  scatter(w: World) {
    const lv = w.levels[this.lvl];
    for (let k = 0; k < 60; k++) {
      const x = this.rng.range(-150, 150), z = this.rng.range(-150, 150), c = lv.cell(x, z);
      if (lv.navBlock[c] || lv.navSlope[c] > 0.4 || lv.navDepth[c] > -0.3) continue;
      if (lv.portals.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue;
      this.x = x;
      this.z = z;
      this.y = lv.height(x, z);
      this.yaw = this.rng.f() * TAU;
      return;
    }
  }

  enter(w: World, lvl: number, entrance: number) {
    const lv = w.levels[lvl], e = lv.entrances[entrance % lv.entrances.length], a = this.rng.f() * TAU, r = this.rng.range(1, 6);
    this.lvl = lvl;
    this.x = e.x + Math.cos(a) * r;
    this.z = e.z + Math.sin(a) * r;
    this.y = lv.height(this.x, this.z);
    this.yaw = e.yaw + this.rng.range(-0.4, 0.4);
    this.v = this.vx = this.vz = this.vy = 0;
    this.state = 'warp';
    this.timer = 0.8 + this.rng.f() * 0.8;
    this.goal = null;
    this.path = [];
    this.contacts.clear();
    this.caged = null;
    this.leap = this.sucked = 0;
    this.winch = null;
    this.danger = 0;
    this.sonarCd = 1 + this.rng.f() * 2.5;
    if (this.visited[this.visited.length - 1] !== lvl) {
      this.known.clear();
      this.seen.fill(0);
      this.badPortal.clear();
      this.noGo.clear();
      this.visited.push(lvl);
      // Fit whichever tyres suit the new ground.
      if (this.spare) {
        const s = lv.biome.surf, best = TYRES[this.spare].grip[s] > TYRES[this.tyre].grip[s] + 0.05;
        if (best) this.fit(this.spare, w);
      }
    }
  }
  private fit(t: TyreId, w: World) {
    this.spare = this.tyre;
    this.tyre = t;
    this.swap = 1.3;
    w.note(this.lvl, `${this.name} fits ${TYRES[t].name.toLowerCase()}`, this.color);
  }

  take(it: Item, w: World) {
    const lv = w.levels[this.lvl];
    it.back = it.kind === 'core' ? 15 : 30;
    it.x = it.hx;
    it.z = it.hz;
    it.y = lv.height(it.hx, it.hz);
    lv.events.push({ k: 'pickup', x: it.x, y: it.y + 1, z: it.z, s: it.kind });
    if (it.kind === 'core') this.cores++;
    else if (it.kind === 'repair') this.hull = 100;
    else if (it.kind === 'tyre') {
      const t = it.sub as TyreId, s = lv.biome.surf;
      if (t === this.tyre) return;
      if (TYRES[t].grip[s] > TYRES[this.tyre].grip[s]) this.fit(t, w);
      else this.spare = t;
    } else {
      const m = it.sub as ModId;
      if (this.has(m)) return;
      if (this.mods.length >= 3) this.mods.splice(this.rng.int(0, 2), 1);
      this.mods.push({ id: m, cd: 1, on: 0 });
      w.note(this.lvl, `${this.name} picks up a ${MODS[m].name.toLowerCase()}`, this.color);
    }
  }

  // ───────────────────────── knowledge

  spot(id: number, c: Contact, w: World, share: boolean) {
    const old = this.contacts.get(id);
    this.contacts.set(id, c);
    if (share && (!old || c.t - old.t > 9)) w.ping(this, 'danger', c.x, c.y + 3, c.z, id);
  }

  private look(w: World, lv: Level) {
    const i = clamp(((this.x + HALF) / EC) | 0, 0, EX - 1), j = clamp(((this.z + HALF) / EC) | 0, 0, EX - 1);
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < EX && j + b < EX && a * a + b * b < 6) this.seen[(j + b) * EX + i + a] = 1;
    for (const p of lv.portals) {
      if (this.known.has(p.id)) continue;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      if (d < 30 || (d < 78 && lv.los(this.x, this.y + 2.5, this.z, p.x, p.y + 6, p.z) > 0.2)) {
        this.known.add(p.id);
        w.ping(this, 'portal', p.x, p.y + 7, p.z, p.id);
      }
    }
    const reach = 60 + 34 * this.skill.aware;
    for (const L of lv.levs) {
      // Any stretch of body above ground will do, nearest first.
      let bd = reach, bi = -1;
      for (let s = 0; s < L.nb; s += 4) {
        const d = Math.hypot(L.bx[s] - this.x, L.bz[s] - this.z);
        if (d < bd && L.by[s] > lv.height(L.bx[s], L.bz[s]) - 0.3 * L.r) (bd = d), (bi = s);
      }
      if (bi < 0 || lv.los(this.x, this.y + 2, this.z, L.bx[bi], L.by[bi] + L.r * 0.7, L.bz[bi]) < 0.15) continue;
      const up = L.out;
      this.spot(L.id, { x: up ? L.x : L.bx[bi], y: up ? L.y : L.by[bi], z: up ? L.z : L.bz[bi], dx: L.dx, dz: L.dz, t: w.time, src: 'seen' }, w, true);
    }
  }

  private assess(w: World, lv: Level) {
    let danger = 0;
    for (const [id, c] of this.contacts) {
      const age = w.time - c.t;
      if (age > 9) {
        this.contacts.delete(id);
        continue;
      }
      const ex = this.x - c.x, ez = this.z - c.z, d = Math.hypot(ex, ez) || 1, face = (ex * c.dx + ez * c.dz) / d;
      danger = Math.max(danger, smooth(74, 16, d) * Math.exp(-age / 6) * (0.72 + 0.42 * face));
    }
    if (this.dodge) danger = Math.max(danger, 0.85);
    this.danger = danger;
    if (danger > 0.5) this.hot = 1;
    else if (this.hot > 0 && danger < 0.15) {
      this.hot = 0;
      this.escapes++;
      this.rating = clamp(this.rating + 0.035, 0, 1);
    }
    void lv;
  }

  private threat(lv: Level, w: World): Float32Array | null {
    if (!this.contacts.size) return null;
    THREAT.fill(0);
    const add = (x: number, z: number, R: number, k: number) => {
      const i0 = Math.max(0, ((x - R + HALF) / NCELL) | 0), i1 = Math.min(NAV - 1, ((x + R + HALF) / NCELL) | 0);
      const j0 = Math.max(0, ((z - R + HALF) / NCELL) | 0), j1 = Math.min(NAV - 1, ((z + R + HALF) / NCELL) | 0);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot((i + 0.5) * NCELL - HALF - x, (j + 0.5) * NCELL - HALF - z);
          if (d < R) THREAT[j * NAV + i] = Math.max(THREAT[j * NAV + i], k * (1 - d / R));
        }
    };
    for (const [id, c] of this.contacts) {
      const age = w.time - c.t, f = Math.exp(-age / 7);
      add(c.x + c.dx * 8, c.z + c.dz * 8, 46, 11 * f);
      const L = lv.levs.find((o) => o.id === id);
      if (L && age < 2.5) for (let s = 0; s < L.nb; s += 3) if (L.by[s] > lv.height(L.bx[s], L.bz[s]) - L.r) add(L.bx[s], L.bz[s], 13, 26);
    }
    return THREAT;
  }

  // ───────────────────────── deciding

  private think(w: World) {
    const lv = w.levels[this.lvl];
    this.look(w, lv);
    this.assess(w, lv);
    if (this.dodge && (this.dodge.t -= 0.28) <= 0) this.dodge = null;
    this.react = this.danger > 0.5 ? this.react + 0.28 : 0;
    if (this.react > 0.85 - 0.65 * this.skill.aware) this.defend(w, lv);

    if (this.sonarCd <= 0 && this.jam <= 0 && this.state === 'drive') {
      let freshest = 99;
      for (const c of this.contacts.values()) freshest = Math.min(freshest, w.time - c.t);
      if (freshest > 5) w.sonar(this);
    }
    if (this.state === 'hide') {
      this.hideT -= 0.28;
      // Stay put while something is close, but not for ever.
      if (this.danger < 0.12 || this.hideT < 0 || this.danger > 0.92) {
        this.state = 'drive';
        this.goal = null;
      } else return;
    }
    this.replan -= 0.28;
    const urgent = this.danger > 0.5 && this.goal?.kind !== 'flee' && this.goal?.kind !== 'hide';
    if (this.replan > 0 && this.goal && !urgent) return;
    this.replan = this.danger > 0.3 ? 0.9 : 1.7;
    this.choose(w, lv);
  }

  private nav(): NavOpt {
    return { fans: !!this.has('fans'), winch: !!this.has('winch'), tyre: this.tyre };
  }

  private choose(w: World, lv: Level) {
    const o = this.nav();
    o.threat = this.threat(lv, w);
    const cand: { kind: GoalKind; x: number; z: number; ref: number; s: number }[] = [];
    const dist = (x: number, z: number) => Math.hypot(x - this.x, z - this.z);
    const cheapest = Math.min(9, ...[...this.known].map((i) => lv.portals[i].cost));

    if (this.danger > 0.42) {
      let bx = 0, bz = 0, bs = -1e9;
      for (let k = 0; k < 24; k++) {
        const a = this.rng.f() * TAU, r = this.rng.range(34, 82), x = this.x + Math.cos(a) * r, z = this.z + Math.sin(a) * r;
        if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12 || lv.navCost(lv.cell(x, z), o) > 14) continue;
        let s = this.rng.f() * 6, near = 90;
        for (const c of this.contacts.values()) {
          near = Math.min(near, Math.hypot(c.x - x, c.z - z));
          if (lv.los(c.x, c.y + 3, c.z, x, lv.height(x, z) + 1.4, z) < 0.3) s += 24;
          // Do not flee through the thing being fled from.
          const ex = (c.x - this.x) / (dist(c.x, c.z) + 1), ez = (c.z - this.z) / (dist(c.x, c.z) + 1);
          s -= 34 * Math.max(0, (ex * (x - this.x) + ez * (z - this.z)) / r);
        }
        s += near * 0.55;
        if (s > bs) (bs = s), (bx = x), (bz = z);
      }
      if (bs > -1e8) cand.push({ kind: 'flee', x: bx, z: bz, ref: -1, s: 1.1 + this.danger });
    }
    if (this.danger > 0.2)
      lv.hides.forEach((h, i) => {
        const d = dist(h.x, h.z);
        if (d > 62 || w.at(this.lvl).some((r) => r !== this && r.lvl === this.lvl && r.goal?.kind === 'hide' && r.goal.ref === i)) return;
        let ok = 1;
        for (const c of this.contacts.values()) if (Math.hypot(c.x - h.x, c.z - h.z) < 22 || Math.hypot(c.x - h.x, c.z - h.z) < d * 0.8) ok = 0;
        if (ok) cand.push({ kind: 'hide', x: h.x, z: h.z, ref: i, s: (1.5 - 0.7 * this.skill.nerve) * smooth(70, 12, d) + 0.75 });
      });
    for (const id of this.known) {
      const p = lv.portals[id];
      if (this.cores < p.cost) continue;
      const bad = this.badPortal.get(id) ?? 0;
      const v = p.kind === 'finish' ? 3 : p.kind === 'shortcut' ? 2.3 : p.kind === 'exit' ? 1.7 : 0.12;
      cand.push({ kind: 'portal', x: p.x, z: p.z, ref: id, s: (v - (w.time < bad ? 1.4 : 0)) / (1 + dist(p.x, p.z) / 260) });
    }
    lv.items.forEach((it, i) => {
      if (it.back > 0) return;
      const s = lv.biome.surf;
      let v = 0;
      if (it.kind === 'core') v = this.cores < cheapest || cheapest === 9 ? 1.5 : this.cores < 5 ? 0.45 : 0.1;
      else if (it.kind === 'repair') v = this.hull < 70 ? 1.6 : 0;
      else if (it.kind === 'tyre') v = it.sub === this.tyre ? 0 : 2.6 * Math.max(0, TYRES[it.sub as TyreId].grip[s] - TYRES[this.tyre].grip[s]) + (it.sub === this.spare ? 0 : 0.12);
      else v = this.has(it.sub as ModId) ? 0 : this.mods.length < 3 ? 0.8 : 0.16;
      if (v > 0) cand.push({ kind: 'item', x: it.x, z: it.z, ref: i, s: v / (1 + dist(it.x, it.z) / 55) });
    });
    if (![...this.known].some((i) => lv.portals[i].kind !== 'return') || this.rng.chance(0.15)) {
      // Head for unexplored ground, biased outward from what is already seen.
      let bx = 0, bz = 0, bs = 1e9;
      for (let k = 0; k < 18; k++) {
        const x = this.rng.range(-160, 160), z = this.rng.range(-160, 160), c = lv.cell(x, z);
        if (lv.navCost(c, o) === Infinity) continue;
        const e = this.seen[clamp(((z + HALF) / EC) | 0, 0, EX - 1) * EX + clamp(((x + HALF) / EC) | 0, 0, EX - 1)];
        const s = dist(x, z) + e * 220;
        if (s < bs) (bs = s), (bx = x), (bz = z);
      }
      if (bs < 1e9) cand.push({ kind: 'explore', x: bx, z: bz, ref: -1, s: 0.62 });
    }
    cand.sort((a, b) => b.s - a.s);
    // Keep the current errand unless something is clearly better.
    const cur = this.goal && cand.find((c) => c.kind === this.goal!.kind && c.ref === this.goal!.ref);
    if (cur && this.goal && cur.kind !== 'flee' && cur.kind !== 'explore' && cand[0].s < cur.s * 1.25) cand.unshift(cur);
    if (this.goal?.kind === 'explore' && cand[0]?.kind === 'explore' && dist(this.goal.x, this.goal.z) > 16 && this.path.length) {
      cand[0].x = this.goal.x;
      cand[0].z = this.goal.z;
    }
    const open = cand.filter((c) => c.kind === 'flee' || c.kind === 'explore' || (this.noGo.get(c.kind + c.ref) ?? 0) < w.time);
    for (const c of open.slice(0, 3)) {
      // Route planning is shared out: only a couple of searches per step across all cars.
      if (w.paths >= 4) {
        this.replan = 0.02;
        return;
      }
      w.paths++;
      const p = lv.path(this.x, this.z, c.x, c.z, o);
      if (!p) {
        this.noGo.set(c.kind + c.ref, w.time + 14);
        continue;
      }
      this.path = p;
      this.pi = 0;
      this.goal = { ...c, t: w.time };
      return;
    }
    this.goal = null;
    this.replan = 0.6;
  }

  private defend(w: World, lv: Level) {
    let c: Contact | null = null, cd = 1e9, cid = -1;
    for (const [id, k] of this.contacts) {
      const d = Math.hypot(k.x - this.x, k.z - this.z);
      if (d < cd && w.time - k.t < 2.5) (cd = d), (c = k), (cid = id);
    }
    if (!c) return;
    const face = ((this.x - c.x) * c.dx + (this.z - c.z) * c.dz) / (cd + 0.1), L = lv.levs.find((o) => o.id === cid);
    if (cd < 42 && face > 0.6 && L?.out && this.use('flare')) {
      L.stun = 3.6;
      lv.events.push({ k: 'flare', x: this.x, y: this.y + 3, z: this.z });
      w.note(this.lvl, `${this.name} blinds ${L.genome.name}`, this.color);
      this.rating = Math.min(1, this.rating + 0.02);
    } else if (cd < 52 && this.use('smoke')) {
      lv.smokes.push({ x: this.x, y: this.y + 2, z: this.z, r: 12, t: 0, life: 9 });
      lv.events.push({ k: 'smoke', x: this.x, y: this.y, z: this.z });
    } else if (cd > 18 && this.use('decoy')) {
      const a = this.yaw + Math.PI / 2 * this.rng.sign();
      lv.decoys.push({ x: this.x, y: this.y + 1.5, z: this.z, vx: Math.sin(a) * 15, vy: 9, vz: Math.cos(a) * 15, t: 0, owner: this.id });
    } else if (cd < 48 && this.use('boost')) {
      this.has('boost')!.on = 2.6;
      lv.events.push({ k: 'boost', x: this.x, y: this.y, z: this.z, id: this.id });
    } else if (cd > 20 && this.use('cloak')) this.has('cloak')!.on = 6;
    else if (cd < 46 && this.state === 'drive') this.sling(lv, c);
  }

  /** Hook something solid on the far side from the threat and let the winch fling the car at it. */
  private sling(lv: Level, c: Contact) {
    const w = this.has('winch');
    if (!w || w.cd > 0 || this.jam > 0 || this.air) return;
    const ax = this.x - c.x, az = this.z - c.z, al = Math.hypot(ax, az) || 1;
    let best = 0.4, hook: { x: number; z: number; r: number } | null = null;
    for (const o of lv.obs) {
      const dx = o.x - this.x, dz = o.z - this.z, d = Math.hypot(dx, dz);
      if (d < 15 || d > 38 || o.k === O_PORTAL || (o.k === O_TREE && lv.trees[o.i].state !== 0) || (o.k === O_BLD && lv.bldSolid(o.i) < 0.6)) continue;
      const s = (dx * ax + dz * az) / (d * al) - Math.abs(d - 26) * 0.012;
      if (s <= best || Math.abs(lv.height(o.x, o.z) - this.y) > 9) continue;
      const k = 1 - (o.r + 2) / d;
      if (lv.depth(this.x + dx * k, this.z + dz * k) > 0.6 || lv.los(this.x, this.y + 1.6, this.z, this.x + dx * k, lv.height(this.x + dx * k, this.z + dz * k) + 1.6, this.z + dz * k) < 0.5) continue;
      best = s;
      hook = o;
    }
    if (!hook || !this.use('winch')) return;
    this.winch = { x: hook.x, y: lv.height(hook.x, hook.z) + 2.6, z: hook.z, t: 0, fast: true, reach: hook.r + 5.5 };
    this.state = 'winch';
    lv.events.push({ k: 'winch', x: hook.x, y: this.winch.y, z: hook.z });
  }

  /** The ground shakes before a breach. Sharp drivers get out of the way. */
  feel(x: number, z: number) {
    const d = Math.hypot(x - this.x, z - this.z);
    if (d < 20 && this.rng.f() < 0.35 + 0.6 * this.skill.aware) this.dodge = { x, z, t: 1.4 };
  }

  // ───────────────────────── driving

  update(dt: number, w: World) {
    const lv = w.levels[this.lvl];
    if (this.state === 'done' || this.state === 'out') return;
    if (this.state === 'dead') {
      if ((this.timer -= dt) <= 0) this.enter(w, this.lvl, this.rng.int(0, 5));
      return;
    }
    if (this.state === 'warp') {
      if ((this.timer -= dt) <= 0) this.state = 'drive';
      return;
    }
    for (const m of this.mods) {
      if (m.cd > 0) m.cd -= dt;
      if (m.on > 0) m.on -= dt;
    }
    this.sonarCd -= dt;
    if (this.leap > 0) this.leap -= dt;
    if (this.sucked > 0) this.sucked -= dt;
    if (this.caged && w.time - this.caged.t > 0.3) this.caged = null;
    if (this.caged && this.leap <= 0 && !this.air && this.rng.f() < dt * (0.35 + 0.9 * this.skill.aware)) this.vault(lv, w);
    if (this.sucked > 0 && this.rng.f() < dt * 1.5 * this.skill.aware && this.use('boost')) (this.has('boost')!.on = 2.6), lv.events.push({ k: 'boost', x: this.x, y: this.y, z: this.z, id: this.id });
    if (this.jam > 0) this.jam -= dt;
    if (this.swap > 0) this.swap -= dt;
    if (this.bump > 0) this.bump -= dt;
    if (this.tagged > 0) this.tagged -= dt;
    if ((this.th -= dt) <= 0) {
      this.th += 0.28;
      this.think(w);
    }
    if (this.winch) this.reel(dt, lv);
    else this.drive(dt, lv, w);
    this.settle(dt, lv);
    for (const o of w.at(this.lvl)) {
      if (o === this || o.lvl !== this.lvl || o.gone) continue;
      const ex = this.x - o.x, ez = this.z - o.z, d = Math.hypot(ex, ez);
      if (d < 2.9 && d > 0.01 && Math.abs(this.y - o.y) < 1.8) {
        const k = (2.9 - d) * 0.5;
        this.x += (ex / d) * k;
        this.z += (ez / d) * k;
        o.x -= (ex / d) * k;
        o.z -= (ez / d) * k;
      }
    }
    this.emit(lv);

    for (const it of lv.items) if (it.back <= 0 && (it.x - this.x) ** 2 + (it.z - this.z) ** 2 < 13) this.take(it, w), (this.replan = 0);
    for (const p of lv.portals) {
      if ((p.x - this.x) ** 2 + (p.z - this.z) ** 2 > 24) continue;
      if (this.cores >= p.cost && (this.goal?.ref === p.id || p.kind !== 'return')) {
        this.cores -= p.cost;
        w.through(this, p);
        return;
      }
      if (this.goal?.kind === 'portal') this.goal = null;
    }
    if (this.goal?.kind === 'hide' && Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 3.2 && this.state !== 'hide') {
      this.state = 'hide';
      this.hideT = 7 + this.rng.f() * 6;
    }
  }

  private emit(lv: Level) {
    const hidden = this.state === 'hide' && this.v < 2, boost = (this.has('boost')?.on ?? 0) > 0, cloak = (this.has('cloak')?.on ?? 0) > 0;
    this.expo = (hidden ? 0.05 : 0.55 + 0.45 * smooth(2, 20, this.v)) * (cloak ? (this.v < 12 ? 0.12 : 0.4) : 1) * (lv.night && !hidden ? 1.15 : 1);
    this.noise = hidden ? 4 : (16 + this.v * 2.1 + (this.winch ? 26 : 0)) * (boost ? 1.8 : 1) * (this.hover > 0.5 ? 0.75 : 1);
    this.tremor = hidden || this.air || this.hover > 0.5 ? 0 : 14 + this.v * 2.6;
  }

  private drive(dt: number, lv: Level, w: World) {
    const grip = TYRES[this.tyre].grip[lv.surf(this.x, this.z)], wet = lv.depth(this.x, this.z), fans = !!this.has('fans');
    this.hover = approach(this.hover, fans && wet > 0.15 ? 1 : 0, dt * 1.8);
    let top = 28 * (0.42 + 0.58 * grip) * (0.88 + 0.2 * this.skill.drive);
    if ((this.has('boost')?.on ?? 0) > 0) top *= 1.42;
    if (this.jam > 0) top *= 0.66;
    if (this.swap > 0) top *= 0.35;
    if (wet > 0.25) top *= this.hover > 0.4 ? 0.85 : clamp(1 - wet * 0.45, 0.28, 1);
    if (this.state === 'hide') top = 0;

    let tx = this.x + Math.sin(this.yaw) * 10, tz = this.z + Math.cos(this.yaw) * 10;
    if (this.path.length && this.goal) {
      const ahead = 6 + this.v * 0.34;
      while (this.pi < this.path.length / 2 - 1 && Math.hypot(this.path[this.pi * 2] - this.x, this.path[this.pi * 2 + 1] - this.z) < ahead) this.pi++;
      tx = this.path[this.pi * 2];
      tz = this.path[this.pi * 2 + 1];
      if (this.pi === this.path.length / 2 - 1) {
        const d = Math.hypot(tx - this.x, tz - this.z);
        if (this.goal.kind === 'hide') top = Math.min(top, 4 + d * 1.1);
        else if (d < 6 && this.goal.kind !== 'portal') this.replan = 0;
      }
    } else top *= 0.5;
    if (this.caged) {
      // Keep to the far side from the head and keep moving.
      const c = this.caged, a = Math.atan2(c.x - c.hx, c.z - c.hz) + 0.6 * Math.sin(w.time * 1.3 + this.id);
      tx = c.x + Math.sin(a) * c.r * 0.5;
      tz = c.z + Math.cos(a) * c.r * 0.5;
    }
    // Local avoidance: solid scenery, other cars, and any leviathan on the surface.
    let ax = tx - this.x, az = tz - this.z;
    const al = Math.hypot(ax, az) || 1;
    ax /= al;
    az /= al;
    const fx = this.x + Math.sin(this.yaw) * (3 + this.v * 0.3), fz = this.z + Math.cos(this.yaw) * (3 + this.v * 0.3);
    const shove = (x: number, z: number, r: number, k: number) => {
      const ex = fx - x, ez = fz - z, d = Math.hypot(ex, ez) || 1;
      if (d < r) (ax += (ex / d) * k * (1 - d / r)), (az += (ez / d) * k * (1 - d / r));
    };
    for (const oi of lv.near(fx, fz)) {
      const o = lv.obs[oi];
      if (o.k === O_PORTAL || (o.k === O_BLD && lv.bldSolid(o.i) < 0.3) || (o.k === O_TREE && lv.trees[o.i].state === 2)) continue;
      shove(o.x, o.z, o.r + 4.2, o.k === O_TREE ? 1.5 : 2.2);
    }
    for (const r of w.at(this.lvl)) if (r !== this && r.lvl === this.lvl && !r.gone) shove(r.x, r.z, 5.5, 0.9);
    for (const L of lv.levs) {
      if (fx < L.minX - 14 || fx > L.maxX + 14 || fz < L.minZ - 14 || fz > L.maxZ + 14) continue;
      for (let s = 0; s < L.nb; s += 2) if (L.by[s] < this.y + 7 && L.by[s] > this.y - 3) shove(L.bx[s], L.bz[s], L.body + 6, 1.8);
    }
    if (this.dodge) {
      const ex = this.x - this.dodge.x, ez = this.z - this.dodge.z, d = Math.hypot(ex, ez) || 1;
      ax += (ex / d) * 2;
      az += (ez / d) * 2;
      top *= 1.15;
    }
    const err = wrapPi(Math.atan2(ax, az) - this.yaw), rate = lerp(2.7, 1.55, clamp(this.v / 30, 0, 1)) * (0.75 + 0.35 * grip);
    this.steer = approach(this.steer, clamp(err * 1.7, -1, 1), dt * 5);
    if (!this.air) this.yaw = wrapPi(this.yaw + this.steer * rate * dt * smooth(0, 5, this.v + 1.5));
    top *= 1 - 0.55 * smooth(0.25, 1.5, Math.abs(err));
    const e = 3.4, h0 = lv.ground(this.x, this.z), grade = (lv.ground(this.x + Math.sin(this.yaw) * e, this.z + Math.cos(this.yaw) * e) - h0) / e;
    top *= clamp(1 - 0.75 * grade, 0.12, 1.25);
    if (!this.air) this.v += clamp(top - this.v, -22 * dt, 13 * (0.4 + 0.6 * grip) * dt);
    const slip = 1 - Math.exp(-dt * (this.air ? 0.2 : 2.6 + 5 * grip));
    this.vx = lerp(this.vx, Math.sin(this.yaw) * this.v, slip);
    this.vz = lerp(this.vz, Math.cos(this.yaw) * this.v, slip);
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Too steep to drive: haul up on the cable instead.
    if (grade > 0.72 && !this.air && this.path.length && this.has('winch')) {
      for (let k = 3; k < 16; k++) {
        const x = this.x + Math.sin(this.yaw) * k * 2.6, z = this.z + Math.cos(this.yaw) * k * 2.6, c = lv.cell(x, z);
        if (lv.height(x, z) > h0 + 3 && lv.navSlope[c] < 0.6 && !lv.navBlock[c]) {
          if (this.use('winch')) {
            this.winch = { x, y: lv.height(x, z) + 0.6, z, t: 0 };
            this.state = 'winch';
            lv.events.push({ k: 'winch', x, y: this.winch.y, z });
          }
          break;
        }
      }
    }
    if (this.state === 'drive') this.unstick(dt, lv, w);
  }

  private unstick(dt: number, lv: Level, w: World) {
    this.stuck += dt;
    if (Math.hypot(this.x - this.lastX, this.z - this.lastZ) > 4.5) {
      this.lastX = this.x;
      this.lastZ = this.z;
      this.stuck = 0;
      return;
    }
    if (this.stuck > 2.4 && this.has('winch') && this.use('winch') && this.path.length) {
      const k = Math.min(this.pi + 1, this.path.length / 2 - 1), x = this.path[k * 2], z = this.path[k * 2 + 1];
      if (Math.hypot(x - this.x, z - this.z) < 40) {
        this.winch = { x, y: lv.ground(x, z) + 0.6, z, t: 0 };
        this.state = 'winch';
      }
    } else if (this.stuck > 3.2 && this.stuck < 3.2 + dt * 1.5) {
      this.v = -7;
      this.yaw += this.rng.sign() * 0.9;
      this.goal = null;
      this.replan = 0;
    } else if (this.stuck > 9) {
      // Recovery drone: back onto the nearest open ground.
      for (let k = 0; k < 60; k++) {
        const a = this.rng.f() * TAU, r = 5 + k * 0.7, x = this.x + Math.cos(a) * r, z = this.z + Math.sin(a) * r, c = lv.cell(x, z);
        if (lv.navBlock[c] || lv.navSlope[c] > 0.45 || lv.navDepth[c] > 0.2) continue;
        this.x = x;
        this.z = z;
        this.y = lv.ground(x, z);
        break;
      }
      this.stuck = 0;
      this.goal = null;
    }
    void w;
  }

  /** The only ways out of a closed ring: a winch line over the body, or a boosted jump. */
  private vault(lv: Level, w: World) {
    const c = this.caged!, by = this.use('winch') ? 'winch' : this.use('boost') ? 'boost' : null;
    if (!by) return;
    // Straight out through the side away from the jaws.
    let a = Math.atan2(this.x - c.x, this.z - c.z);
    const h = Math.atan2(c.hx - c.x, c.hz - c.z);
    if (Math.abs(wrapPi(a - h)) < 0.8) a = h + Math.sign(wrapPi(a - h) || 1) * 0.8;
    const tx = c.x + Math.sin(a) * c.r, tz = c.z + Math.cos(a) * c.r, d = Math.hypot(tx - this.x, tz - this.z), vy = Math.sqrt(44 * (2.1 * c.body + 2.6)), v = clamp(d / (vy / 22), 9, 34);
    this.yaw = Math.atan2(tx - this.x, tz - this.z);
    this.v = v;
    this.vx = Math.sin(this.yaw) * v;
    this.vz = Math.cos(this.yaw) * v;
    this.vy = vy;
    this.y += 0.5;
    this.air = true;
    this.leap = (2 * vy) / 22 + 0.2;
    this.winch = null;
    this.state = 'drive';
    if (by === 'boost') this.has('boost')!.on = 1.6;
    lv.events.push({ k: 'boost', x: this.x, y: this.y, z: this.z, id: this.id });
    w.leaps++;
    w.note(this.lvl, `${this.name} jumps the ring with a ${by === 'winch' ? 'winch' : 'booster'}`, this.color);
  }

  private reel(dt: number, lv: Level) {
    const c = this.winch!, ex = c.x - this.x, ez = c.z - this.z, d = Math.hypot(ex, ez);
    c.t += dt;
    if (d < (c.reach ?? 3.5) || c.t > (c.fast ? 2.4 : 6)) {
      this.winch = null;
      this.state = 'drive';
      this.v = c.fast ? 21 : 6;
      this.replan = 0;
      this.stuck = 0;
      return;
    }
    const sp = c.fast ? Math.min(29, 12 + c.t * 34) : Math.min(9, c.t * 14);
    this.yaw += clamp(wrapPi(Math.atan2(ex, ez) - this.yaw), -2.4 * dt, 2.4 * dt);
    this.v = sp;
    this.vx = (ex / d) * sp;
    this.vz = (ez / d) * sp;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    void lv;
  }

  private settle(dt: number, lv: Level) {
    for (const oi of lv.near(this.x, this.z)) {
      const o = lv.obs[oi];
      if (o.k === O_PORTAL || (o.k === O_BLD && lv.bldSolid(o.i) < 0.3)) continue;
      if (o.k === O_TREE) {
        if (lv.trees[o.i].state === 2) continue;
      }
      if (o.k === O_BLD) {
        // Oriented box, not a circle, so streets keep their full width.
        const b = lv.blds[o.i], dx = this.x - b.x, dz = this.z - b.z, u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c;
        const hu = b.nx * 2.6 + 1.3, hv = b.nz * 2.6 + 1.3;
        if (Math.abs(u) > hu || Math.abs(v) > hv) continue;
        const pu = hu - Math.abs(u), pv = hv - Math.abs(v), su = pu < pv ? Math.sign(u) * pu : 0, sv = pu < pv ? 0 : Math.sign(v) * pv;
        this.x += su * b.c - sv * b.s;
        this.z += su * b.s + sv * b.c;
        this.v *= 0.94;
        continue;
      }
      const ex = this.x - o.x, ez = this.z - o.z, d = Math.hypot(ex, ez) || 1, m = o.r + 1.2;
      if (d < m) {
        this.x += (ex / d) * (m - d);
        this.z += (ez / d) * (m - d);
        this.v *= 0.95;
      }
    }
    this.x = clamp(this.x, -PLAY, PLAY);
    this.z = clamp(this.z, -PLAY, PLAY);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let g = lv.ground(this.x, this.z);
    if (this.hover > 0) g = lerp(g, Math.max(g, lv.water) + 0.5, this.hover);
    const f = lv.ground(this.x + s * 1.5, this.z + c * 1.5), b = lv.ground(this.x - s * 1.5, this.z - c * 1.5);
    const l = lv.ground(this.x + c * 1.1, this.z - s * 1.1), r = lv.ground(this.x - c * 1.1, this.z + s * 1.1);
    this.vy -= 22 * dt;
    this.y += this.vy * dt;
    if (this.y <= g + 0.02) {
      const climb = (g - this.y) / dt + this.vy;
      this.vy = clamp(Math.min(climb, ((f - b) / 3) * this.v + 1.5), -3, 11);
      this.y = g;
      this.air = false;
    } else this.air = this.y > g + 0.45;
    const k = 1 - Math.exp(-dt * (this.air ? 1.5 : 11)), flat = 1 - this.hover;
    this.pitch = lerp(this.pitch, this.air ? clamp(-this.vy * 0.03, -0.4, 0.4) : -Math.atan2(f - b, 3) * flat, k);
    this.roll = lerp(this.roll, this.air ? this.roll : Math.atan2(l - r, 2.2) * flat - this.steer * this.v * 0.0035, k);
    this.spin += (this.v / 0.55) * dt;
  }

  /** Contact with a leviathan's flank: thrown clear, dented. */
  flung(nx: number, nz: number, push: number, w: World) {
    this.x += nx * push;
    this.z += nz * push;
    if (this.bump > 0) return;
    this.bump = 0.8;
    this.hull -= 9;
    this.v *= 0.4;
    this.vx = nx * 13;
    this.vz = nz * 13;
    this.vy = 5;
    this.winch = null;
    if (this.state === 'winch') this.state = 'drive';
    w.levels[this.lvl].events.push({ k: 'clang', x: this.x, y: this.y + 1, z: this.z });
  }
  avoidPortal(id: number, until: number) {
    this.badPortal.set(id, until);
  }
}
