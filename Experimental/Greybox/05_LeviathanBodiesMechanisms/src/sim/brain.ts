import { Rng, clamp, lerp, smooth, wrapPi } from './rng';
import { Level, HALF, PLAY, NCELL, NAV, O_BLD, type Column } from './level';
import type { Leviathan } from './leviathan';
import type { Racer } from './racer';
import type { World } from './world';

// Decision making without machine learning.
//
//   senses → per-target memory → utility scores → tactic → locomotion
//
// Lost targets are tracked with an occupancy map (Isla, 2005): a probability grid that spreads
// while nobody can see the target and is wiped wherever a vision cone sweeps. The pack shares
// one blackboard for reports and claims, and a Thompson-sampling bandit shifts tactic weights
// towards whatever is currently working against these racers. All of it is a few thousand
// arithmetic operations per decision, needs no training, and can be read off the screen.

export type Tactic = 'patrol' | 'investigate' | 'search' | 'chase' | 'intercept' | 'breach' | 'ambush' | 'block' | 'coil' | 'flush' | 'withdraw' | 'trap';
export const TACTIC_LABEL: Record<Tactic, string> = {
  patrol: 'Patrolling', investigate: 'Checking a noise', search: 'Searching', chase: 'Chasing', intercept: 'Cutting off', breach: 'Breaching',
  ambush: 'Lying in ambush', block: 'Blocking a portal', coil: 'Coiled lookout', flush: 'Tearing down cover', withdraw: 'Withdrawing', trap: 'Encircling',
};
export const LEARNED: Tactic[] = ['chase', 'intercept', 'breach', 'ambush', 'block', 'trap'];

export type DiffId = 'calm' | 'hunter' | 'fierce' | 'apex';
export interface Difficulty {
  id: DiffId; name: string; count: [number, number]; speed: number; sense: number; react: number;
  tokens: number; lead: number; share: number; memory: number; cunning: number; damage: number;
}
export const DIFFICULTY: Record<DiffId, Difficulty> = {
  calm: { id: 'calm', name: 'Calm', count: [1, 2], speed: 0.86, sense: 0.78, react: 1.5, tokens: 1, lead: 0.35, share: 99, memory: 6, cunning: 0.35, damage: 55 },
  hunter: { id: 'hunter', name: 'Hunter', count: [2, 3], speed: 1, sense: 1, react: 1, tokens: 2, lead: 0.7, share: 1.6, memory: 10, cunning: 0.75, damage: 75 },
  fierce: { id: 'fierce', name: 'Fierce', count: [3, 4], speed: 1.08, sense: 1.12, react: 0.7, tokens: 3, lead: 0.9, share: 0.6, memory: 14, cunning: 1, damage: 90 },
  apex: { id: 'apex', name: 'Apex', count: [3, 5], speed: 1.16, sense: 1.25, react: 0.45, tokens: 3, lead: 1, share: 0.2, memory: 20, cunning: 1.2, damage: 100 },
};

export type Sense = 'sight' | 'sound' | 'tremor' | 'pack' | 'echo';
export interface Mem { id: number; x: number; y: number; z: number; vx: number; vz: number; t: number; conf: number; src: Sense; aware: number; sight: boolean }

const OC = 22, OS = 20, ON = OC * OC;
const oc = (x: number, z: number) => clamp(((z + HALF) / OS) | 0, 0, OC - 1) * OC + clamp(((x + HALF) / OS) | 0, 0, OC - 1);
const ox = (k: number) => ((k % OC) + 0.5) * OS - HALF, oz = (k: number) => (((k / OC) | 0) + 0.5) * OS - HALF;
const SCR = new Float32Array(ON);

/** Beta posteriors per tactic. Shared by every pack in a run, so the species adapt level to level. */
export class Learner {
  w: Record<string, [number, number]> = {};
  constructor() {
    for (const t of LEARNED) this.w[t] = [2, 2];
  }
  sample(t: Tactic, rng: Rng) {
    const w = this.w[t];
    return w ? 0.6 + 0.8 * rng.beta(w[0], w[1]) : 1;
  }
  mean(t: Tactic) {
    const w = this.w[t];
    return w ? w[0] / (w[0] + w[1]) : 0.5;
  }
  reward(t: Tactic, r: number) {
    const w = this.w[t];
    if (!w) return;
    // Slow forgetting lets it follow players who change their habits.
    w[0] = 2 + (w[0] - 2) * 0.93 + r;
    w[1] = 2 + (w[1] - 2) * 0.93 + (1 - r) * 0.7;
  }
}

/** Shared blackboard for the leviathans of one level. */
export class Pack {
  brains: Brain[] = [];
  reports = new Map<number, Mem & { by: number }>();
  occ = new Map<number, Float32Array>();
  /** Everything the pack believes about lost racers, for the overlay. */
  heat = new Float32Array(ON);
  tension = 0;
  calm = 0;
  searching = false;
  private acc = 0;
  constructor(public lv: Level) {}

  attackers(except: Brain) {
    return this.brains.filter((b) => b !== except && (b.tactic === 'chase' || b.tactic === 'breach')).length;
  }
  claimed(except: Brain, fn: (b: Brain) => boolean) {
    return this.brains.some((b) => b !== except && fn(b));
  }

  update(dt: number, w: World) {
    this.tension = Math.max(0, this.tension - dt * 0.03);
    if (this.calm > 0) this.calm -= dt;
    else if (this.tension > 1) {
      // Pacing: after a peak, ease off so the next attack lands as a surprise.
      this.calm = 10;
      this.tension = 0.35;
    }
    if ((this.acc += dt) < 0.25) return;
    this.acc -= 0.25;
    this.heat.fill(0);
    this.searching = false;
    for (const r of w.at(this.lv.idx)) {
      if (r.lvl !== this.lv.idx || r.gone) {
        this.occ.delete(r.id);
        this.reports.delete(r.id);
        continue;
      }
      let last: Mem | null = null, fresh = false;
      for (const b of this.brains) {
        const m = b.mem.get(r.id);
        if (!m) continue;
        if (!last || m.t > last.t) last = m;
        if (w.time - m.t < 0.8) fresh = true;
      }
      if (!last) continue;
      let p = this.occ.get(r.id);
      if (fresh) {
        if (!p) this.occ.set(r.id, (p = new Float32Array(ON)));
        p.fill(0);
        p[oc(last.x, last.z)] = 1;
      } else if (p) {
        this.searching = true;
        this.spread(p, last, w.time - last.t);
      }
      if (p) for (let k = 0; k < ON; k++) this.heat[k] = Math.max(this.heat[k], p[k]);
    }
  }

  private spread(p: Float32Array, m: Mem, age: number) {
    const s = Math.hypot(m.vx, m.vz), push = Math.exp(-age / 4) * Math.min(1, s / 12);
    const vx = s > 1 ? m.vx / s : 0, vz = s > 1 ? m.vz / s : 0;
    SCR.fill(0);
    for (let k = 0; k < ON; k++) {
      if (p[k] < 1e-5) continue;
      const i = k % OC, j = (k / OC) | 0;
      let sum = 0;
      const w: number[] = [];
      for (const [a, b] of N8) {
        const u = i + a, v = j + b;
        let q = 0;
        if (u >= 0 && v >= 0 && u < OC && v < OC && !this.lv.navBlock[this.lv.cell(ox(v * OC + u), oz(v * OC + u))]) q = Math.max(0.12, 1 + 2.4 * push * (a * vx + b * vz)) * (a && b ? 0.6 : 1);
        w.push(q);
        sum += q;
      }
      const move = 0.14;
      SCR[k] += p[k] * (1 - move);
      if (sum > 0) N8.forEach(([a, b], n) => (SCR[(j + b) * OC + i + a] += (p[k] * move * w[n]) / sum));
      else SCR[k] += p[k] * move;
    }
    // Looking and not finding is information too, except that a hide could still hold someone.
    for (const b of this.brains) b.wipe(SCR);
    let sum = 0;
    for (let k = 0; k < ON; k++) sum += SCR[k];
    if (sum < 1e-4) {
      for (const h of this.lv.hides) SCR[oc(h.x, h.z)] = 1;
      sum = this.lv.hides.length || 1;
    }
    for (let k = 0; k < ON; k++) p[k] = SCR[k] / sum;
  }

  /** Best unclaimed place to look for a lost racer. */
  searchSpot(b: Brain): { x: number; z: number; p: number } | null {
    let best = -1, s = 0;
    for (const p of this.occ.values())
      for (let k = 0; k < ON; k++) {
        if (p[k] < 0.004) continue;
        const x = ox(k), z = oz(k), d = Math.hypot(x - b.lev.x, z - b.lev.z);
        if (this.claimed(b, (o) => o.tactic === 'search' && Math.hypot(o.gx - x, o.gz - z) < 42)) continue;
        const v = p[k] / (1 + d / 90);
        if (v > s) (s = v), (best = k);
      }
    return best < 0 ? null : { x: ox(best), z: oz(best), p: s };
  }
}
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

export class Brain {
  mem = new Map<number, Mem>();
  tactic: Tactic = 'patrol';
  since = 0;
  target = -1;
  gx = 0;
  gz = 0;
  phase = 0;
  scores: Partial<Record<Tactic, number>> = {};
  why = 'No contact yet';
  private cd: Partial<Record<Tactic | 'roar' | 'sprint' | 'echo' | 'shroud' | 'vacuum', number>> = {};
  /** Racers caught inside the current ring. */
  caught: number[] = [];
  private th = 0;
  private se = 0;
  private reward = 0;
  private sprint = 0;
  private bias: Partial<Record<Tactic, number>> = {};
  private col: Column | null = null;
  portal = -1;
  private noise: { x: number; z: number; t: number; k: number } | null = null;
  private look = 0;
  /** Current reach of each sense, exposed so the overlay draws exactly what is simulated. */
  sightR = 0;
  fov = 1;
  hearK = 0;
  tremK = 0;
  eye = { x: 0, y: 0, z: 0, yaw: 0 };
  above = false;

  constructor(public lev: Leviathan, public pack: Pack, private rng: Rng) {
    this.th = rng.f() * 0.3;
    this.newPatrol();
    this.rebias(new Learner());
  }

  private rebias(l: Learner) {
    for (const t of LEARNED) this.bias[t] = l.sample(t, this.rng);
  }
  private ready(k: Tactic | 'roar' | 'sprint' | 'echo' | 'shroud' | 'vacuum') {
    return (this.cd[k] ?? 0) <= 0;
  }

  // ───────────────────────── perception

  private sense(dt: number, w: World) {
    const { lev: L, pack } = this, lv = L.lv, d = w.diff, def = L.def, g = L.genome;
    const adapt = w.adapt(lv.idx);
    this.above = L.y > lv.height(L.x, L.z) - 0.5 * L.r;
    const perch = L.hold && this.tactic === 'coil' ? 1.35 : 1;
    this.sightR = 92 * def.vision * g.vision * d.sense * adapt * perch * (lv.night ? 0.62 : 1) * clamp(1.25 - lv.biome.sky.fogD * 60, 0.75, 1.1);
    this.fov = (def.fov * Math.PI) / 180;
    this.hearK = w.opts.hearing ? def.hearing * g.hearing * d.sense * (this.above ? 1 : 0.6) : 0;
    this.tremK = this.above ? 0 : def.seismic * g.seismic * d.sense;
    const e = this.eye;
    e.x = L.x + L.lx;
    e.y = L.y + L.ly + L.r * 0.5;
    e.z = L.z + L.lz;
    e.yaw = Math.atan2(L.dx, L.dz) + L.lookYaw;
    const blind = L.stun > 0;
    for (const r of w.at(lv.idx)) {
      if (r.lvl !== lv.idx || r.gone) {
        this.mem.delete(r.id);
        continue;
      }
      let m = this.mem.get(r.id);
      const dx = r.x - e.x, dy = r.y + 1 - e.y, dz = r.z - e.z, dist = Math.hypot(dx, dy, dz);
      let see = 0;
      // Locked on: the neck and eye follow a target it is already chasing, and at close range it
      // feels the car alongside. Cover, smoke, a cloak or a flare still break the lock.
      const lock = r.id === this.target && (this.tactic === 'chase' || this.tactic === 'trap') && !!m && m.aware > 0.3;
      const fov = lock ? (dist < 32 ? 6.4 : Math.min(5, this.fov + 1.6)) : this.fov;
      if (this.above && !blind && dist < this.sightR) {
        const off = Math.abs(wrapPi(Math.atan2(dx, dz) - e.yaw));
        if (off < fov / 2) {
          const t = lv.los(e.x, e.y, e.z, r.x, r.y + 1.2, r.z);
          see = t * r.expo * (1 - 0.75 * (dist / this.sightR) ** 2) * (off > fov * 0.36 && !lock ? 0.5 : 1);
        }
      }
      if (!m) {
        if (see <= 0.02 && this.hearK <= 0 && this.tremK <= 0) continue;
        m = { id: r.id, x: r.x, y: r.y, z: r.z, vx: 0, vz: 0, t: -99, conf: 0, src: 'sound', aware: 0, sight: false };
        this.mem.set(r.id, m);
      }
      m.conf *= Math.exp(-dt / d.memory);
      m.aware = clamp(m.aware + (see > 0.03 ? (see * dt * 3.4 * adapt) / d.react : -dt * 0.4), 0, 1.3);
      m.sight = see > 0.03 && m.aware >= 1;
      if (m.sight) this.fix(m, r, 1, 'sight', 0, w);
      else {
        const hr = r.noise * this.hearK, tr = r.tremor * this.tremK;
        if (dist < hr) this.fix(m, r, 0.35 + 0.45 * (1 - dist / hr), 'sound', dist * 0.16, w);
        if (dist < tr) this.fix(m, r, 0.4 + 0.45 * (1 - dist / tr), 'tremor', dist * 0.1, w);
      }
      const rep = pack.reports.get(r.id);
      if (rep && rep.by !== L.id && w.time - rep.t > d.share && w.time - rep.t < d.share + 3 && rep.t > m.t + 0.5 && rep.conf * 0.85 > m.conf) {
        Object.assign(m, { x: rep.x, y: rep.y, z: rep.z, vx: rep.vx, vz: rep.vz, t: rep.t, conf: rep.conf * 0.85, src: 'pack' as Sense });
      }
    }
    if (this.hearK > 0)
      for (const q of lv.decoys) {
        const dist = Math.hypot(q.x - L.x, q.z - L.z);
        if (dist < 135 * this.hearK) this.noise = { x: q.x, z: q.z, t: w.time, k: 1.15 - dist / (180 * this.hearK) };
      }
  }

  private fix(m: Mem, r: Racer, conf: number, src: Sense, err: number, w: World) {
    if (conf < m.conf && src !== 'sight') return;
    const k = err ? this.rng.gauss() * 0.6 : 0, j = err ? this.rng.gauss() * 0.6 : 0;
    m.x = clamp(r.x + err * k, -PLAY, PLAY);
    m.z = clamp(r.z + err * j, -PLAY, PLAY);
    m.y = r.y;
    m.vx = r.vx;
    m.vz = r.vz;
    m.t = w.time;
    m.conf = conf;
    m.src = src;
    if (src === 'sight' || conf > 0.6) this.pack.reports.set(r.id, { ...m, by: this.lev.id });
  }

  /** What survives in each map cell after this animal has looked at it. Shared by every target. */
  private mask = new Float32Array(ON).fill(1);
  private scanIn = 0;
  private scan() {
    const { eye: e, sightR: R, mask } = this, lv = this.lev.lv;
    mask.fill(1);
    if (!this.above || this.lev.stun > 0) return;
    for (let k = 0; k < ON; k++) {
      const x = ox(k), z = oz(k), d = Math.hypot(x - e.x, z - e.z);
      if (d > R * 0.8 || (d > 14 && Math.abs(wrapPi(Math.atan2(x - e.x, z - e.z) - e.yaw)) > this.fov / 2)) continue;
      if (lv.los(e.x, e.y, e.z, x, lv.height(x, z) + 1.2, z) < 0.3) continue;
      // A hiding place in the cell means looking at it proves less.
      mask[k] = lv.hides.some((h) => Math.abs(h.x - x) < OS / 2 && Math.abs(h.z - z) < OS / 2) ? 0.6 : 0.12;
    }
  }
  wipe(p: Float32Array) {
    for (let k = 0; k < ON; k++) p[k] *= this.mask[k];
  }

  // ───────────────────────── choosing

  private pickTarget(w: World): Mem | null {
    let best: Mem | null = null, s = 0.08;
    for (const m of this.mem.values()) {
      const r = w.racers[m.id], d = Math.hypot(m.x - this.lev.x, m.z - this.lev.z);
      // Prefer near, certain and valuable targets; stick with the current one.
      const v = (m.conf / (1 + d / 70)) * (1 + 0.12 * r.cores) * (m.id === this.target ? (this.tactic === 'chase' ? 2.6 : 1.35) : 1) * (this.pack.claimed(this, (b) => b.target === m.id && b.tactic === 'chase') ? 0.85 : 1);
      if (v > s) (s = v), (best = m);
    }
    return best;
  }

  private think(w: World) {
    const { lev: L, pack } = this, has = (a: string) => L.genome.abilities.includes(a as never);
    const T = this.pickTarget(w), c = w.diff.cunning, ease = pack.calm > 0 ? 0.45 : 1;
    const d = T ? Math.hypot(T.x - L.x, T.z - L.z) : 999, conf = T?.conf ?? 0;
    const full = pack.attackers(this) >= w.diff.tokens, others = pack.brains.length > 1;
    const s: Partial<Record<Tactic, number>> = {};
    s.patrol = 0.24;
    if (this.noise && w.time - this.noise.t < 5) s.investigate = (0.35 + 0.55 * this.noise.k) * (L.def.hearing > 1 ? 1.2 : 1) * (T?.sight || (T && this.tactic === 'chase' && w.time - T.t < 3.2) ? 0.35 : 1);
    const lost = [...this.mem.values()].some((m) => !m.sight && w.time - m.t > 1.5 && w.time - m.t < 45 && m.t > 0);
    if (lost && conf < 0.75) s.search = 0.62 * (1 - conf * 0.5);
    if (T) {
      const m0 = w.time - T.t < 3.2 && this.target === T.id;
      const near = smooth(120, 14, d), mate = pack.claimed(this, (b) => b.target === T.id && (b.tactic === 'chase' || b.tactic === 'intercept'));
      const chased = pack.claimed(this, (b) => b.target === T.id && b.tactic === 'chase');
      // One animal chases. A second gains more by cutting off, blocking or coming up from below.
      s.chase = (0.35 + 0.75 * near) * conf * (T.sight ? 1.2 : m0 && this.tactic === 'chase' ? 1.05 : 0.75) * (full ? 0.3 : 1) * (chased ? 0.5 : 1) * ease * (this.tactic === 'chase' && m0 ? 1.3 : 1);
      const spd = Math.hypot(T.vx, T.vz);
      s.intercept = (0.4 + 0.5 * smooth(6, 18, spd)) * conf * smooth(24, 50, d) * (mate ? 1.5 : 0.9) * (0.5 + 0.5 * c) * ease * (this.tactic === 'chase' && T.sight ? 0.4 : 1);
      if (has('breach') && this.ready('breach')) s.breach = (0.74 + 0.4 * smooth(100, 30, d)) * conf * (full ? 0.35 : 1) * (mate ? 1.15 : 1) * smooth(8, 18, d) * ease;
      const p = this.bestPortal(T);
      if (others && p && this.ready('block')) s.block = p.s * (0.4 + 0.6 * c) * (mate ? 1.3 : 0.85) * (0.5 + 0.5 * conf);
      if (L.def.demolish > 0.35 && !T.sight && w.time - T.t < 12 && this.cover(T)) s.flush = 0.95 * L.def.demolish * c;
    }
    if (this.ready('ambush')) s.ambush = (0.4 + 0.28 * L.genome.patience) * (1 - conf * (full ? 0.15 : 0.8)) * (full ? 1.25 : 1) * c * (pack.claimed(this, (b) => b.tactic === 'ambush') ? 0.5 : 1);
    if (has('coil') && this.ready('coil') && (conf < 0.6 || full) && this.nearCol()) s.coil = (0.5 + 0.14 * L.genome.temper) * (1 - conf * (full ? 0.1 : 0.6)) * (pack.claimed(this, (b) => b.tactic === 'coil') ? 0.5 : 1);
    for (const t of LEARNED) if (s[t] !== undefined) s[t]! *= this.bias[t] ?? 1;
    if (L.stun > 1.5) s.withdraw = 1.6;
    this.scores = s;

    let pick: Tactic = 'patrol', top = 0;
    for (const k in s) if (s[k as Tactic]! > top) (top = s[k as Tactic]!), (pick = k as Tactic);
    const age = w.time - this.since, busy = L.rail !== null || this.tactic === 'trap' || (this.tactic === 'withdraw' && age < 6) || (this.phase > 0 && (this.tactic === 'breach' || this.tactic === 'coil'));
    const cur = s[this.tactic] ?? 0;
    if (T && !busy) this.target = T.id;
    if (busy || pick === this.tactic || (age < 2.2 && top < cur + 0.4) || top < cur + 0.1) return;
    // A held pose is only abandoned for something clearly better.
    if (L.hold && top < 0.5 + cur * 0.4) return;
    this.enter(pick, w);
  }

  private enter(t: Tactic, w: World) {
    const L = this.lev;
    if (LEARNED.includes(this.tactic)) w.learner.reward(this.tactic, clamp(this.reward, 0, 1));
    this.cd[this.tactic] = { breach: 6, ambush: 14, block: 16, coil: 24, trap: 13 }[this.tactic as string] ?? 0;
    this.reward = 0;
    this.rebias(w.learner);
    this.tactic = t;
    this.since = w.time;
    this.phase = 0;
    this.col = null;
    this.portal = -1;
    if (L.hold) L.release();
    if (t !== 'trap') (L.noose = null), (this.caught = []);
    if (t === 'patrol') this.newPatrol();
    if (t === 'coil') this.col = this.nearCol();
    if (t === 'block') this.portal = this.bestPortal(this.mem.get(this.target) ?? null)?.id ?? -1;
    if (t === 'ambush') this.pickAmbush();
    if (t === 'withdraw' && L.genome.abilities.includes('shroud') && this.ready('shroud')) {
      this.cd.shroud = 20;
      L.shroud = 2.5;
      L.lv.smokes.push({ x: L.x, y: L.y, z: L.z, r: 15, t: 0, life: 7 });
    }
  }

  hit(v: number) {
    this.reward += v;
  }

  private newPatrol() {
    const { rng } = this, lv = this.lev.lv;
    // Drift between the places racers have reason to visit.
    const pool = rng.chance(0.4) ? lv.portals : rng.chance(0.6) ? lv.items : lv.hides;
    const p = pool.length ? rng.pick(pool as { x: number; z: number }[]) : { x: 0, z: 0 };
    this.gx = clamp(p.x + rng.range(-26, 26), -150, 150);
    this.gz = clamp(p.z + rng.range(-26, 26), -150, 150);
    this.phase = rng.chance(0.42) ? 1 : 0;
  }
  private nearCol(): Column | null {
    const L = this.lev;
    let best: Column | null = null, s = 150;
    for (const c of L.lv.columns) {
      if (!c.alive || this.pack.claimed(this, (b) => b.col === c)) continue;
      const d = Math.hypot(c.x - L.x, c.z - L.z);
      if (d < s) (s = d), (best = c);
    }
    return best;
  }
  /** Try to loop every car it knows about around here. */
  private noose() {
    const out: { x: number; z: number; vx: number; vz: number; main: boolean }[] = [];
    for (const m of this.mem.values()) if (m.conf > 0.5) out.push({ x: m.x, z: m.z, vx: m.vx, vz: m.vz, main: m.id === this.target });
    return this.lev.encircle(out);
  }
  private bestPortal(m: Mem | null): { id: number; s: number } | null {
    if (!m) return null;
    let out: { id: number; s: number } | null = null;
    for (const p of this.lev.lv.portals) {
      if (this.pack.claimed(this, (b) => b.tactic === 'block' && b.portal === p.id)) continue;
      const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), v = Math.hypot(m.vx, m.vz);
      const head = v > 2 ? (dx * m.vx + dz * m.vz) / (d * v + 1e-6) : 0;
      const mine = Math.hypot(p.x - this.lev.x, p.z - this.lev.z);
      // Only worth it if this animal can get there first.
      const s = 1.05 * smooth(170, 55, d) * (0.65 + 0.45 * head) * smooth(12, 34, d) * smooth(40, -25, mine - d);
      if (s > 0.15 && (!out || s > out.s)) out = { id: p.id, s };
    }
    return out;
  }
  private cover(m: Mem) {
    const lv = this.lev.lv;
    return lv.near(m.x, m.z).some((i) => lv.obs[i].k === O_BLD && lv.bldSolid(lv.obs[i].i) > 0.3 && Math.hypot(lv.obs[i].x - m.x, lv.obs[i].z - m.z) < lv.obs[i].r + 9);
  }
  private pickAmbush() {
    const L = this.lev, lv = L.lv;
    const spots = [...lv.portals.map((p) => ({ x: p.x, z: p.z, w: 1 })), ...lv.items.filter((i) => i.back <= 0).map((i) => ({ x: i.x, z: i.z, w: i.kind === 'core' ? 0.85 : 0.6 }))];
    let s = -1;
    for (const p of spots) {
      const a = this.rng.f() * 6.28, r = p.w === 1 ? 19 : 12, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (lv.navBlock[lv.cell(x, z)] || lv.depth(x, z) > 1 || lv.navSlope[lv.cell(x, z)] > 0.5) continue;
      const d = Math.hypot(x - L.x, z - L.z), v = (p.w * (0.6 + 0.8 * this.rng.f())) / (1 + d / 120);
      if (v > s && d > 26 && !this.pack.claimed(this, (b) => Math.hypot(b.gx - x, b.gz - z) < 40)) (s = v), (this.gx = x), (this.gz = z);
    }
  }

  // ───────────────────────── acting

  update(dt: number, w: World) {
    const { lev: L } = this;
    for (const k in this.cd) this.cd[k as Tactic]! -= dt;
    if ((this.se -= dt) <= 0) {
      this.se += 0.12;
      this.sense(0.12, w);
    }
    if ((this.th -= dt) <= 0) {
      this.th += 0.3;
      this.think(w);
    }
    if ((this.scanIn -= dt) <= 0 && this.pack.searching) {
      this.scanIn = 0.45 + this.rng.f() * 0.1;
      this.scan();
    }
    this.act(dt, w);
    L.update(dt, this.gx, this.gz);
  }

  private act(dt: number, w: World) {
    const { lev: L, rng } = this, lv = L.lv, def = L.def, k = w.diff.speed * lerp(0.94, 1.06, w.adapt(lv.idx) - 0.5), age = w.time - this.since;
    const T = this.mem.get(this.target), wet = lv.depth(L.x, L.z) > 1.6 * L.r;
    const ground = (v: number) => v * k * (wet ? def.swim : def.speed), under = (v: number) => v * k * def.burrow;
    const soft = (lv.biome.surf === 0 || lv.biome.surf === 6 || lv.biome.surf === 3) && L.genome.species !== 'stag' && L.genome.species !== 'tricone';
    const cruise = soft ? 'skim' : 'surface';
    const d = T ? Math.hypot(T.x - L.x, T.z - L.z) : 999;
    let sweep = 0, gape = 0, alert = 0.1;
    L.wiggle = 0.42;
    if (this.sprint > 0) this.sprint -= dt;

    switch (this.tactic) {
      case 'patrol':
        L.mode = this.phase ? 'burrow' : cruise;
        L.vWant = this.phase ? under(14) : ground(12);
        sweep = 0.5;
        this.why = this.phase ? 'Travelling underground between points of interest' : 'Roaming on the surface, looking';
        if (Math.hypot(this.gx - L.x, this.gz - L.z) < L.turnR * 2.6 || age > 18) (this.newPatrol(), (this.since = w.time));
        break;
      case 'investigate':
        if (this.noise) (this.gx = this.noise.x), (this.gz = this.noise.z);
        L.mode = Math.hypot(this.gx - L.x, this.gz - L.z) < 55 ? cruise : 'burrow';
        L.vWant = ground(17);
        sweep = 0.6;
        alert = 0.5;
        this.why = 'Heard something and wants to see it';
        if (Math.hypot(this.gx - L.x, this.gz - L.z) < 12) this.noise = null;
        break;
      case 'search': {
        const s = age % 1.6 < dt || age < dt * 2 ? this.pack.searchSpot(this) : null;
        if (s) (this.gx = s.x), (this.gz = s.z);
        L.mode = cruise;
        L.vWant = ground(14.5);
        sweep = 0.95;
        alert = 0.45;
        this.why = 'Sweeping the likeliest hiding places';
        break;
      }
      case 'chase': {
        if (!T) break;
        // Aim ahead of the car only when already pointed at it; when it cuts across, aim at the car
        // itself. A stale sighting is projected about a second and no further.
        const face = ((T.x - L.x) * L.dx + (T.z - L.z) * L.dz) / (d + 0.1), old = Math.min(1.1, w.time - T.t);
        const lead = clamp(d / 26, 0, 1.4) * w.diff.lead * clamp((face - 0.2) / 0.7, 0, 1) + old;
        this.gx = clamp(T.x + T.vx * lead, -PLAY, PLAY);
        this.gz = clamp(T.z + T.vz * lead, -PLAY, PLAY);
        // Long hunters draw level with a car instead of trailing it, which is where a ring starts from.
        if (T.sight && d > 9 && d < 46 && this.ready('trap') && L.genome.abilities.includes('encircle') && (L.genome.size !== 'normal' || L.genome.species === 'centipede') && L.suck <= 0) {
          const side = (T.x - L.x) * L.dz - (T.z - L.z) * L.dx > 0 ? -1 : 1, sp = Math.hypot(T.vx, T.vz), k = 11 + L.body;
          const ux = sp > 4 ? T.vx / sp : L.dx, uz = sp > 4 ? T.vz / sp : L.dz;
          this.gx = clamp(this.gx + (uz * side + ux * 0.5) * k, -PLAY, PLAY);
          this.gz = clamp(this.gz + (-ux * side + uz * 0.5) * k, -PLAY, PLAY);
        }
        L.mode = 'surface';
        if (T.sight && d < 60 && L.genome.abilities.includes('encircle') && this.ready('trap') && this.above && age % 0.2 < dt && this.noose()) {
          this.enter('trap', w);
          break;
        }
        const lunge = d < 24 && T.sight;
        if (!lunge && d > 24 && T.sight && L.genome.abilities.includes('sprint') && this.ready('sprint')) (this.sprint = 4), (this.cd.sprint = 15);
        // Ease off through a hard turn so the turn finishes on the car, not past it.
        L.vWant = ground(lunge ? 29 : 20.5) * (this.sprint > 0 ? 1.3 : 1) * lerp(0.62, 1, clamp((face + 0.3) / 1.1, 0, 1));
        L.wiggle = lunge ? 0.05 : 0.24;
        gape = smooth(34, 12, d);
        alert = 1;
        this.why = T.sight ? 'Has eyes on the target' : 'Following the last known heading';
        if (T.sight && d > 15 && d < 48 && L.genome.abilities.includes('roar') && this.ready('roar')) {
          this.cd.roar = 20;
          L.roar = 1.6;
          w.roar(L);
        }
        if (d < 9) this.hit(dt * 0.5);
        break;
      }
      case 'trap': {
        const n = L.noose;
        alert = 1;
        if (!n || L.stun > 0 || (this.phase === 0 && !L.rail && !L.hold)) {
          this.enter(T && L.stun <= 0 ? 'chase' : 'withdraw', w);
          break;
        }
        if (this.phase === 0) {
          gape = 0.35;
          this.why = 'Running a ring around them before they can turn away';
          if (L.hold) {
            n.closed = true;
            this.phase = 1;
            this.look = w.time;
            this.caught = w.at(lv.idx).filter((r) => r.lvl === lv.idx && !r.gone && Math.hypot(r.x - n.x, r.z - n.z) < n.r - 1).map((r) => r.id);
            w.nooses++;
            if (this.caught.length) {
              w.trapped += this.caught.length;
              this.hit(0.6);
              w.note(lv.idx, `${L.genome.name} closes its ring around ${this.caught.length === 1 ? w.racers[this.caught[0]].name : this.caught.length + ' racers'}`, 0xff5a3c);
            }
          }
          break;
        }
        const live = this.caught.map((i) => w.racers[i]).filter((r) => r.lvl === lv.idx && !r.gone && Math.hypot(r.x - n.x, r.z - n.z) < n.r + 1);
        this.caught = live.map((r) => r.id);
        if (!live.length || w.time - this.look > 13) {
          this.enter(T && T.conf > 0.5 ? 'chase' : 'withdraw', w);
          break;
        }
        const near = live.sort((a, b) => Math.hypot(a.x - L.x, a.z - L.z) - Math.hypot(b.x - L.x, b.z - L.z))[0];
        this.target = near.id;
        this.gx = near.x;
        this.gz = near.z;
        this.why = 'Head meets tail: nobody inside can drive out';
        if (this.phase === 1) {
          gape = 0.55;
          if (w.time - this.look > 2.6) {
            // Strike inward. The body follows, so the ring slowly drains open behind the tail.
            this.phase = 2;
            L.release();
          }
        } else {
          L.mode = 'surface';
          L.wiggle = 0;
          L.vWant = ground(19);
          gape = 1;
        }
        break;
      }
      case 'intercept': {
        if (!T) break;
        const eta = d / under(20), t = Math.min(4.5, eta) * w.diff.lead + (w.time - T.t);
        this.gx = clamp(T.x + T.vx * t, -PLAY, PLAY);
        this.gz = clamp(T.z + T.vz * t, -PLAY, PLAY);
        const g = Math.hypot(this.gx - L.x, this.gz - L.z);
        L.mode = g > 34 ? 'burrow' : 'surface';
        L.vWant = under(21);
        alert = 0.8;
        gape = smooth(22, 9, d);
        this.why = 'Tunnelling to where the target is going';
        break;
      }
      case 'breach': {
        alert = 0.9;
        L.wiggle = 0.12;
        if (this.phase === 0) {
          if (!T) break;
          const eta = 0.5 + d / 24, t = (eta + (w.time - T.t)) * w.diff.lead, tx = T.x + T.vx * t, tz = T.z + T.vz * t;
          this.gx = clamp(tx, -PLAY, PLAY);
          this.gz = clamp(tz, -PLAY, PLAY);
          L.mode = 'burrow';
          L.vWant = under(21);
          this.why = 'Underneath the target, choosing a moment';
          const deep = L.y < lv.height(L.x, L.z) - 1.9 * L.r, g = Math.hypot(tx - L.x, tz - L.z);
          if (deep && g < 62 && !L.rail && age % 0.24 < dt && lv.depth(tx, tz) < 2 && L.breach(tx, tz, clamp(0.35 + 0.65 * L.genome.temper, 0, 1))) {
            this.phase = 1;
            lv.events.push({ k: 'rumble', x: tx, y: lv.height(tx, tz), z: tz, a: L.body, id: L.id });
            w.rumble(lv.idx, tx, tz);
          } else if (age > 9) (this.cd.breach = 5), this.enter('intercept', w);
        } else {
          gape = L.y > lv.height(L.x, L.z) - 6 && L.dy > -0.4 ? 1 : 0.1;
          alert = 1;
          this.why = 'Committed to the leap';
          if (!L.rail) {
            L.mode = 'burrow';
            this.cd.breach = 7;
            this.phase = 0;
            this.enter('withdraw', w);
          }
        }
        break;
      }
      case 'ambush': {
        const g = Math.hypot(this.gx - L.x, this.gz - L.z);
        if (this.phase === 0) {
          L.mode = 'burrow';
          L.vWant = under(17);
          this.why = 'Moving under a spot racers will visit';
          if (g < 48 && g > 14 && L.y < lv.height(L.x, L.z) - 2 * L.r && age % 0.4 < dt && L.peek(this.gx, this.gz)) this.phase = 1;
          else if (age > 14) this.enter('patrol', w);
        } else {
          alert = L.hold ? 0 : 0.2;
          sweep = L.hold ? 0.7 : 0;
          this.why = 'Buried to the eye, waiting for something to pass';
          let near: Mem | null = null, nd = 27;
          for (const m of this.mem.values()) {
            const q = Math.hypot(m.x - L.x, m.z - L.z);
            if (m.conf > 0.45 && w.time - m.t < 0.6 && q < nd) (nd = q), (near = m);
          }
          if (L.hold && near) {
            this.target = near.id;
            this.hit(0.25);
            this.enter('chase', w);
            L.v = 14;
          } else if (!L.rail && !L.hold) this.enter('withdraw', w);
          else if (age > 24 + 20 * L.genome.patience) this.enter('patrol', w);
        }
        break;
      }
      case 'block': {
        const p = lv.portals[this.portal];
        if (!p) {
          this.enter('patrol', w);
          break;
        }
        alert = 0.6;
        if (this.phase === 0) {
          this.gx = p.x;
          this.gz = p.z;
          const g = Math.hypot(p.x - L.x, p.z - L.z);
          L.mode = g > 60 ? 'burrow' : 'surface';
          L.vWant = g > 60 ? under(21) : ground(18);
          this.why = 'Racing the target to its exit';
          if (g < 75 && this.above && age % 0.4 < dt && L.ring(p.x, p.z, 17.5 + L.body)) this.phase = 1;
          else if (age > 13) (this.cd.block = 12), this.enter('patrol', w);
        } else {
          sweep = 0.9;
          this.why = 'Its body is a wall around the portal';
          if (!L.rail && !L.hold) this.enter('patrol', w);
          else if (L.hold && age > 20) this.enter('patrol', w);
          else if (L.hold && T?.sight && d < 26) (this.hit(0.3), this.enter('chase', w));
        }
        break;
      }
      case 'coil': {
        const c = this.col;
        if (!c || (!c.alive && this.phase === 0)) {
          this.enter('patrol', w);
          break;
        }
        if (this.phase === 0) {
          this.gx = c.x;
          this.gz = c.z;
          const g = Math.hypot(c.x - L.x, c.z - L.z);
          L.mode = g > 70 ? 'burrow' : 'surface';
          L.vWant = ground(16);
          this.why = 'Heading for high ground';
          if (g < 62 && this.above && age % 0.35 < dt && L.coil(c)) (this.phase = 1), (this.look = w.time);
          else if (age > 16) (this.cd.coil = 14), this.enter('patrol', w);
        } else if (L.hold) {
          if (this.phase === 1) (this.phase = 2), (this.look = w.time);
          const held = w.time - this.look;
          sweep = 1.25;
          alert = 0.35;
          this.why = 'Watching from height, where cover works less well';
          const b = c.bld >= 0 ? lv.blds[c.bld] : null;
          if (b && c.alive && L.genome.abilities.includes('constrict') && held > 3) {
            lv.crush(b, b.y + 6, b.y + c.h);
            alert = 1;
          }
          const see = T?.sight && d < 75;
          if (see || held > 15 || !c.alive) {
            const a = Math.atan2(L.z - c.z, L.x - c.x) + rng.range(-0.4, 0.4);
            const tx = see ? T!.x + T!.vx : L.x + Math.cos(a) * 26, tz = see ? T!.z + T!.vz : L.z + Math.sin(a) * 26;
            this.phase = 3;
            if (L.drop(tx, tz)) gape = 1;
            else L.release();
          }
        } else if (this.phase >= 2 && !L.rail) {
          this.phase = 0;
          this.cd.coil = 26;
          this.enter(T && T.conf > 0.5 ? 'chase' : 'patrol', w);
        } else if (this.phase === 1 && !L.rail) (this.phase = 0), (this.cd.coil = 16), this.enter('patrol', w);
        if (this.phase === 3) (gape = 0.8), (alert = 1);
        break;
      }
      case 'flush': {
        if (!T) break;
        this.gx = T.x;
        this.gz = T.z;
        L.mode = 'surface';
        L.vWant = ground(19);
        L.smashCost = -0.3;
        L.wiggle = 0.1;
        gape = 0.5;
        alert = 0.9;
        this.why = 'Removing the building the target hid behind';
        if (d < 10 || age > 8) this.enter('search', w);
        break;
      }
      case 'withdraw':
        L.mode = 'burrow';
        L.vWant = under(18);
        if (age < dt * 2 || Math.hypot(this.gx - L.x, this.gz - L.z) < 25) {
          const a = Math.atan2(L.dx, L.dz) + rng.range(-1, 1);
          this.gx = clamp(L.x + Math.sin(a) * 90, -140, 140);
          this.gz = clamp(L.z + Math.cos(a) * 90, -140, 140);
        }
        this.why = L.stun > 0 ? 'Blinded, going to ground' : 'Regrouping after an attack';
        if (age > 5) this.enter('patrol', w);
        break;
    }
    // Vacuum: plant, open wide and inhale.
    if (L.genome.abilities.includes('vacuum') && this.ready('vacuum') && this.above && L.stun <= 0 && T?.sight && d > 9 && d < 40 && !L.rail && (this.tactic === 'chase' || this.tactic === 'trap' || (this.tactic === 'block' && L.hold))) {
      const off = Math.abs(wrapPi(Math.atan2(T.x - L.x, T.z - L.z) - Math.atan2(L.dx, L.dz)));
      if (off < 0.6) (L.suck = 3.6), (this.cd.vacuum = 11), w.inhales++;
    }
    if (L.suck > 0) (gape = 1), (alert = 1), (L.vWant = Math.min(L.vWant, 10)), (L.wiggle = 0.03);
    if (this.tactic !== 'flush') L.smashCost = 2.4 - 2.2 * def.demolish;

    if (L.genome.abilities.includes('echo') && this.ready('echo') && (this.tactic === 'search' || (this.tactic === 'ambush' && L.hold)) && this.above) {
      this.cd.echo = 13;
      w.echo(L);
    }
    // The head turns to look around, or to keep a target in view.
    let yaw = sweep * 0.75 * Math.sin(w.time * 1.1 + L.id * 2), pitch = 0;
    if (T && (T.sight || alert > 0.7) && d < 80) {
      yaw = clamp(wrapPi(Math.atan2(T.x - L.x, T.z - L.z) - Math.atan2(L.dx, L.dz)), -1.1, 1.1);
      pitch = clamp(Math.atan2(T.y - L.y, d) - Math.asin(clamp(L.dy, -1, 1)), -0.5, 0.5) * 0.7;
    }
    const q = 1 - Math.exp(-dt * 3.2);
    L.lookYaw = lerp(L.lookYaw, yaw, q);
    L.lookPitch = lerp(L.lookPitch, pitch, q);
    L.alert = lerp(L.alert, alert, 1 - Math.exp(-dt * 2.4));
    if (L.roar > 0) (L.roar -= dt), (gape = 1);
    if (L.shroud > 0) L.shroud -= dt;
    if (L.bite > 0) L.bite -= dt;
    // Jaws never open wider than the free space around them.
    const open = clamp((L.room - def.headR * L.r) / ((def.openR - def.headR) * L.r + 0.6), 0, 1);
    L.gape = lerp(L.gape, Math.min(gape, open), 1 - Math.exp(-dt * (gape > L.gape ? 7 : 4)));
  }
}
export { NCELL, NAV };
