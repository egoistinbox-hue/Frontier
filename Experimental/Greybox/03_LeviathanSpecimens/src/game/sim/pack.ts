import { clamp, lerp, sat, TAU } from "../core/util";
import type { Difficulty } from "../world/data";
import type { Level } from "../world/level";
import { Belief } from "./belief";
import type { Leviathan, Style, Track } from "./leviathan";
import { BODY } from "./mover";
import type { Vehicle } from "./vehicle";

/** A stretch of the ring around the prey, as an angle range on a circle. */
export interface Arc {
  x: number;
  z: number;
  r: number;
  a: number;
  span: number;
}
export type RoleId = "striker" | "ring";
export interface Role {
  id: RoleId;
  prey: number;
  arc: Arc | null;
}
export interface Squad {
  ids: number[];
  prey: number;
  x: number;
  z: number;
  r: number;
  /** Share of the escape directions already barred, 0..1. */
  closed: number;
}
/** Habits the pack has noticed, 0..1. Each one weakens the trick that caused it. */
export interface Habits {
  decoy: number;
  smoke: number;
  hide: number;
  freeze: number;
}
const SECTORS = 36;

/**
 * Shared blackboard for one level: pooled sightings, one belief map, squads
 * that form from whoever is close together, and a small bandit over strikes.
 */
export class Pack {
  readonly level: Level;
  readonly belief: Belief;
  readonly diff: Difficulty;
  members: Leviathan[] = [];
  roles = new Map<number, Role>();
  squads: Squad[] = [];
  habits: Habits = { decoy: 0, smoke: 0, hide: 0, freeze: 0 };
  /** Successes and trials per strike style: online adaptation with no training phase. */
  styles: Record<Style, { n: number; w: number }> = {
    breach: { n: 0, w: 0 },
    lunge: { n: 0, w: 0 },
    drop: { n: 0, w: 0 },
    ram: { n: 0, w: 0 },
    quake: { n: 0, w: 0 },
    cage: { n: 0, w: 0 },
    fire: { n: 0, w: 0 },
    vacuum: { n: 0, w: 0 },
  };
  tokens = 1;
  /** Tension felt by drivers on this level (director's menace gauge). */
  menace = 0;
  private t = 0;
  private shut = new Uint8Array(SECTORS);
  private weight = new Float32Array(SECTORS);
  constructor(level: Level, diff: Difficulty) {
    this.level = level;
    this.diff = diff;
    this.belief = new Belief(level);
  }
  style(s: Style) {
    const q = this.styles[s];
    let N = 1;
    for (const k in this.styles) N += this.styles[k as Style].n;
    return (q.w + 1) / (q.n + 2) + 0.32 * Math.sqrt(Math.log(N + 1) / (q.n + 1));
  }
  learn(s: Style, hit: boolean) {
    const q = this.styles[s];
    q.n = q.n * 0.94 + 1;
    q.w = q.w * 0.94 + (hit ? 1 : 0);
  }
  habit(k: keyof Habits, v: number) {
    this.habits[k] = clamp(this.habits[k] + v * this.diff.coordination, 0, 0.92);
  }
  claims(me: Leviathan) {
    const out: { x: number; z: number }[] = [];
    for (const m of this.members) if (m !== me && (m.act === "search" || m.act === "investigate") && m.goal) out.push(m.goal);
    return out;
  }

  update(dt: number, vehicles: Vehicle[], pressure: number) {
    const k = clamp(dt * 0.55, 0, 0.2);
    this.belief.spread(k, Math.pow(1 - 0.35 / this.diff.memory, dt * 5));
    for (const h in this.habits) this.habits[h as keyof Habits] *= Math.pow(0.996, dt);
    this.tokens = this.diff.tokens + (pressure > 1.28 ? 1 : 0);
    let m = 0;
    for (const v of vehicles) {
      if (!v.alive) continue;
      for (const l of this.members) m = Math.max(m, sat(1 - Math.hypot(l.x - v.x, l.z - v.z) / 55) * (l.act === "strike" || l.act === "hunt" ? 1 : 0.45));
    }
    this.menace = clamp(this.menace + (m > 0.35 ? m * 0.045 : -0.05) * dt * 1.6, 0, 1.25);
    this.t -= dt;
    if (this.t <= 0) {
      this.t = lerp(0.9, 0.4, this.diff.coordination);
      this.regroup(vehicles);
    }
  }

  /** Hunters close enough to matter to each other always work together. */
  private regroup(vehicles: Vehicle[]) {
    this.roles.clear();
    this.squads.length = 0;
    if (!vehicles.length) return;
    const link = 90 + 70 * this.diff.coordination,
      left = this.members.filter((m) => m.stun <= 0);
    while (left.length) {
      const g = [left.shift()!];
      for (let i = 0; i < g.length; i++) for (let j = left.length - 1; j >= 0; j--) if (Math.hypot(left[j].x - g[i].x, left[j].z - g[i].z) < link) g.push(left.splice(j, 1)[0]);
      this.muster(g, vehicles);
    }
  }
  /**
   * Sort a cluster into teams of up to four. Teams that already share a prey are
   * left alone; only loners are recruited, so nobody is called off a chase twice.
   */
  private muster(g: Leviathan[], vehicles: Vehicle[]) {
    const teams = new Map<number, Leviathan[]>(),
      loose: Leviathan[] = [];
    for (const l of g) {
      const k = l.lock;
      if (!k || !l.tracks.has(k.id)) loose.push(l);
      else if (teams.has(k.id)) teams.get(k.id)!.push(l);
      else teams.set(k.id, [l]);
    }
    for (const [id, t] of teams) {
      if (t.length === 1) {
        loose.push(t[0]);
        teams.delete(id);
        continue;
      }
      t.sort((a, b) => a.lock!.since - b.lock!.since);
      while (t.length > 4) loose.push(t.pop()!);
    }
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      if (l.act === "strike" && l.lock && l.phase > 0) continue;
      let best: Leviathan[] | null = null,
        bd = 150;
      for (const [id, t] of teams) {
        const q = t.length < 4 && t[0].tracks.get(id),
          d = q ? l.range(q) : 999;
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
      if (best) best.push(...loose.splice(i, 1));
    }
    while (loose.length) {
      const prey = this.agree(loose, vehicles, teams);
      if (!prey) break;
      loose.sort((a, b) => a.range(prey.t) - (a.lock?.id === prey.v.id ? 200 : 0) - b.range(prey.t) + (b.lock?.id === prey.v.id ? 200 : 0));
      teams.set(prey.v.id, loose.splice(0, 4));
    }
    for (const [id, t] of teams) {
      const v = vehicles.find((q) => q.id === id);
      let f: Track | null = null;
      for (const l of t) {
        const q = l.tracks.get(id);
        if (q && (!f || q.t > f.t)) f = q;
      }
      if (v && f) this.assign(t, v, f);
    }
  }
  /** Settle on one prey. Sitting tenants weigh most, so the choice does not flicker. */
  private agree(g: Leviathan[], vehicles: Vehicle[], taken: Map<number, unknown>) {
    const now = this.level.time;
    let best: { v: Vehicle; t: Track } | null = null,
      bs = 0;
    for (const v of vehicles) {
      if (!v.alive || taken.has(v.id)) continue;
      let s = 0,
        t: Track | null = null;
      for (const l of g) {
        const q = l.tracks.get(v.id);
        if (!q || q.aware < 0.45) continue;
        const f = Math.exp(-(now - q.t) / (this.diff.grip * 0.6)) * q.conf;
        s += f / (1 + l.range(q) / 110) + (l.lock?.id === v.id ? 1.6 + 0.8 * f + (l.act === "strike" ? 1.2 : 0) : 0);
        if (!t || q.t > t.t) t = q;
      }
      s *= 0.75 + 0.25 * v.focus;
      if (t && s > bs) {
        bs = s;
        best = { v, t };
      }
    }
    return bs > 0.42 ? best : null;
  }
  private assign(team: Leviathan[], v: Vehicle, t: Track) {
    for (const l of team) l.join(v.id, t);
    const L = this.level,
      now = L.time,
      sp = Math.hypot(t.vx, t.vz);
    const squad: Squad = { ids: team.map((l) => l.id), prey: v.id, x: t.x, z: t.z, r: 0, closed: 0 };
    this.squads.push(squad);
    if (team.length === 1) {
      this.roles.set(team[0].id, { id: "striker", prey: v.id, arc: null });
      return;
    }
    // Whoever is mid-strike keeps the job; otherwise it goes to the nearest one that is rested.
    const order = [...team].sort((a, b) => cost(a) - cost(b));
    function cost(l: Leviathan) {
      return l.range(t) + Math.max(0, l.cool) * 40 - (l.act === "strike" ? 500 : 0) + (l.act === "block" && l.phase === 2 ? 45 : 0);
    }
    const k = clamp(this.tokens, 1, team.length - 1);
    for (let i = 0; i < k; i++) this.roles.set(order[i].id, { id: "striker", prey: v.id, arc: null });

    // Everyone else closes the ring, centred on where the prey is about to be.
    const ahead = 1.2 * Math.min(1, 1 / (1 + (now - t.t) * 0.5)),
      cx = clamp(t.x + t.vx * ahead, -185, 185),
      cz = clamp(t.z + t.vz * ahead, -185, 185),
      r = clamp(15 + sp * 0.65, 20, 31);
    this.survey(cx, cz, r, Math.atan2(t.vz, t.vx), sp);
    squad.x = cx;
    squad.z = cz;
    squad.r = r;
    let nest = 0;
    for (const l of order.slice(k)) {
      // a body already in place stays put as long as the ring still fits
      if (l.act === "block" && l.phase >= 1 && l.arc && Math.hypot(l.arc.x - cx, l.arc.z - cz) < l.arc.r * 0.5) {
        this.roles.set(l.id, { id: "ring", prey: v.id, arc: l.arc });
        this.mark(l.arc);
        nest++;
        continue;
      }
      // each further ring member takes a wider circle, so bodies nest instead of piling up
      const arc = this.widestGap(cx, cz, r + nest * l.R * 2.35, l.length);
      if (arc) nest++;
      if (!arc) this.roles.set(l.id, { id: "striker", prey: v.id, arc: null });
      else {
        this.roles.set(l.id, { id: "ring", prey: v.id, arc });
        this.mark(arc);
      }
    }
    let n = 0;
    for (let i = 0; i < SECTORS; i++) n += this.shut[i];
    squad.closed = n / SECTORS;
  }
  /** Which ways out are already barred, by terrain or by bodies, and how tempting are the rest? */
  private survey(cx: number, cz: number, r: number, heading: number, sp: number) {
    const nav = this.level.nav;
    this.shut.fill(0);
    for (let i = 0; i < SECTORS; i++) {
      const a = (i / SECTORS) * TAU,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let d = 8; d < r + 8; d += 4)
        if (!nav.walkable(nav.idx(cx + c * d, cz + s * d), 0.85)) {
          this.shut[i] = 1;
          break;
        }
      let w = 1 + 1.8 * Math.max(0, Math.cos(a - heading)) * sat(sp / 9);
      for (const p of this.level.portals) {
        const d = Math.hypot(p.x - cx, p.z - cz);
        w += 0.9 * Math.max(0, Math.cos(a - Math.atan2(p.z - cz, p.x - cx)) - 0.6) * sat(1.4 - d / 160);
      }
      this.weight[i] = w;
    }
    for (const m of this.members) {
      const b = m.body;
      if (Math.hypot(b[0] - cx, b[2] - cz) > m.length + r + 22) continue;
      for (let i = 0; i < b.length; i += BODY) {
        if (!b[i + 4]) continue;
        const dx = b[i] - cx,
          dz = b[i + 2] - cz,
          d = Math.hypot(dx, dz);
        if (d < 7 || d > r + 21) continue;
        const a = Math.atan2(dz, dx),
          w = Math.atan2(b[i + 3] + 1.2, d);
        for (let q = Math.floor(((a - w) / TAU) * SECTORS); q <= Math.ceil(((a + w) / TAU) * SECTORS); q++) this.shut[(q + SECTORS * 2) % SECTORS] = 1;
      }
    }
  }
  private mark(q: Arc) {
    for (let a = 0; a <= q.span + 1e-3; a += TAU / SECTORS) this.shut[(Math.round(((q.a + a) / TAU) * SECTORS) + SECTORS * 2) % SECTORS] = 1;
  }
  /** Slide a body-sized window around the ring and keep the one that bars the most tempting ground. */
  private widestGap(x: number, z: number, r: number, length: number): Arc | null {
    const n = clamp(Math.floor(((length * 0.8) / r / TAU) * SECTORS), 5, SECTORS - 2);
    let best = -1,
      bs = 0;
    for (let i = 0; i < SECTORS; i++) {
      let s = 0;
      for (let k = 0; k < n; k++) {
        const q = (i + k) % SECTORS;
        if (!this.shut[q]) s += this.weight[q];
      }
      if (s > bs) {
        bs = s;
        best = i;
      }
    }
    if (best < 0 || bs < 2.5) return null;
    return { x, z, r, a: (best / SECTORS) * TAU, span: ((n - 1) / SECTORS) * TAU };
  }
}
