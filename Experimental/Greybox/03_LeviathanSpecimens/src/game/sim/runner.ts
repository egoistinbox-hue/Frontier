import { clamp, lerp, Rng, sat, TAU, wrapA } from "../core/util";
import { GEAR, HALF, NAV, Surf, TYRES, type TyreId } from "../world/data";
import type { Item, Level, Obst, Portal } from "../world/level";
import { profileFor, type NavProfile } from "../world/nav";
import type { Leviathan } from "./leviathan";
import { BODY } from "./mover";
import type { Sim } from "./sim";
import type { Vehicle } from "./vehicle";

export type Goal = "explore" | "portal" | "item" | "hide" | "flee" | "freeze" | "assist";
const CN = 30,
  CC = (HALF * 2) / CN;
const near: Obst[] = [];

export interface Threat {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  under: boolean;
}
/** What the drivers on one level have told each other through sonar and pings. */
export class Intel {
  threats = new Map<number, Threat>();
  portals = new Set<number>();
  items = new Set<number>();
  field = new Float32Array(NAV * NAV);
  pinged = new Map<string, number>();
  /** Bodies known to be lying across the ground: x, y, z, r. */
  walls: number[] = [];
  private t = 0;
  update(L: Level, dt: number, levs: Leviathan[]) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.45;
    this.field.fill(0);
    for (const [id, h] of this.threats) {
      const age = L.time - h.t;
      if (age > 16) {
        this.threats.delete(id);
        continue;
      }
      const k = (1 - age / 16) * (h.under ? 5 : 9),
        R = 40;
      const i0 = clamp(((h.x - R + HALF) / 4) | 0, 0, NAV - 1),
        i1 = clamp(((h.x + R + HALF) / 4) | 0, 0, NAV - 1),
        j0 = clamp(((h.z - R + HALF) / 4) | 0, 0, NAV - 1),
        j1 = clamp(((h.z + R + HALF) / 4) | 0, 0, NAV - 1);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const c = j * NAV + i,
            d = Math.hypot(L.nav.cx(c) - h.x, L.nav.cz(c) - h.z);
          if (d < R) this.field[c] += k * (1 - d / R);
        }
    }
    // bodies in plain view are walls, and burning ground is worth a detour
    this.walls.length = 0;
    for (const l of levs) {
      const h = this.threats.get(l.id);
      if (!h || L.time - h.t > 5) continue;
      const b = l.body;
      for (let i = 0; i < b.length; i += BODY) {
        if (!b[i + 4]) continue;
        this.walls.push(b[i], b[i + 1], b[i + 2], b[i + 3]);
        this.field[L.nav.idx(b[i], b[i + 2])] += 9;
      }
    }
    for (const f of L.fires) this.field[L.nav.idx(f.x, f.z)] += 5;
  }
}

/** Autonomous driver. Knows only what it has seen, heard on the radio or found with sonar. */
export class Runner {
  readonly v: Vehicle;
  readonly rng: Rng;
  readonly skill: number;
  readonly bold: number;
  readonly scout: number;
  readonly team: number;
  goal: Goal = "explore";
  label = "Deploying";
  path: number[] = [];
  private pi = 0;
  private gx = 0;
  private gz = 0;
  private goalT = 0;
  private item: Item | null = null;
  portal: Portal | null = null;
  private seen = new Uint8Array(CN * CN);
  private thinkT: number;
  private replan = 0;
  private prof: NavProfile;
  private shadowed = -99;
  private weave = 0;
  private dodge: { from: number; to: number; yaw: number; used: boolean } | null = null;
  private reacted = new Set<number>();
  private back = 0;
  private tries = 0;
  private holdT = 0;
  private lvl = -1;
  private calm = 0;
  private bad = new Map<number, number>();
  /** Levels already seen this run; doubling back is a last resort. */
  private been = new Map<number, number>();

  constructor(v: Vehicle, rng: Rng) {
    this.v = v;
    this.rng = rng;
    this.skill = rng.range(0.35, 0.95);
    this.bold = rng.range(0.2, 0.9);
    this.scout = rng.range(0.2, 1);
    this.team = rng.range(0.2, 1);
    this.thinkT = rng.range(0, 0.25);
    this.prof = profileFor(TYRES[v.tyre], false);
  }
  arrive(L: Level) {
    this.seen.fill(0);
    if (this.lvl !== L.spec.id) this.been.set(L.spec.id, (this.been.get(L.spec.id) ?? 0) + 1);
    this.lvl = L.spec.id;
    this.portal = null;
    this.item = null;
    this.path.length = 0;
    this.goal = "explore";
    this.goalT = 0;
    this.dodge = null;
    this.reacted.clear();
    this.bad.clear();
    this.refit(L);
  }
  /** Fit whichever carried tyre suits this level's ground best. */
  refit(L: Level) {
    const v = this.v;
    let best = v.tyre,
      bs = this.suits(L, v.tyre) + 0.02;
    for (const t of ["terrain", ...v.spareTyres] as TyreId[]) {
      const s = this.suits(L, t);
      if (s > bs) {
        bs = s;
        best = t;
      }
    }
    if (best !== v.tyre) {
      if (!v.spareTyres.includes(v.tyre) && v.tyre !== "terrain") v.spareTyres.push(v.tyre);
      v.tyre = best;
    }
    this.prof = profileFor(TYRES[v.tyre], !!v.has("winch"));
    if (v.chassis === "skimmer") {
      this.prof.surf[Surf.Shallow] = Math.min(this.prof.surf[Surf.Shallow], 1.2);
      this.prof.surf[Surf.Deep] = 1.45;
    }
  }
  private shareL = -1;
  private share = new Float32Array(12);
  private suits(L: Level, t: TyreId) {
    if (this.shareL !== L.spec.id) {
      this.shareL = L.spec.id;
      this.share.fill(0);
      let n = 0;
      for (let c = 0; c < NAV * NAV; c += 3)
        if (L.nav.reach[c]) {
          this.share[L.nav.surf[c]] += L.nav.trail[c] < 9 ? 2 : 1;
          n += L.nav.trail[c] < 9 ? 2 : 1;
        }
      for (let i = 0; i < 12; i++) this.share[i] /= Math.max(1, n);
    }
    let s = 0;
    for (let i = 0; i < 12; i++) s += this.share[i] * TYRES[t].grip[i];
    return s * TYRES[t].top;
  }

  step(L: Level, sim: Sim, levs: Leviathan[], mates: Vehicle[], dt: number) {
    const v = this.v;
    if (this.lvl !== L.spec.id) this.arrive(L);
    this.thinkT -= dt;
    this.goalT += dt;
    this.replan -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = lerp(0.34, 0.18, this.skill);
      this.observe(L, sim, levs);
      this.decide(L, sim, mates);
    }
    this.drive(L, sim, dt);
    v.lights = !(this.goal === "hide" || this.goal === "freeze") && v.cloakT <= 0;
  }

  // --- perception -----------------------------------------------------------
  private observe(L: Level, sim: Sim, levs: Leviathan[]) {
    const v = this.v,
      I = sim.intel[L.spec.id],
      now = L.time;
    const ci = clamp(((v.x + HALF) / CC) | 0, 0, CN - 1),
      cj = clamp(((v.z + HALF) / CC) | 0, 0, CN - 1);
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) {
        const i = ci + a,
          j = cj + b;
        if (i >= 0 && j >= 0 && i < CN && j < CN && a * a + b * b < 6) this.seen[j * CN + i] = 1;
      }
    for (const p of L.portals) {
      if (I.portals.has(p.id)) continue;
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (d < 26 || (d < 70 && L.los(v.x, v.y + 2, v.z, p.x, p.y + 6, p.z) > 0.2)) {
        I.portals.add(p.id);
        sim.ping(L, v, p.x, p.y + 4, p.z, "portal", p.to < 0 ? "Finish gate found" : "Portal to " + sim.levels[p.to].spec.name);
      }
    }
    for (const it of L.items) {
      if (it.taken || I.items.has(it.id)) continue;
      if (Math.hypot(it.x - v.x, it.z - v.z) < 58 && L.los(v.x, v.y + 2, v.z, it.x, it.y + 1.5, it.z) > 0.2) I.items.add(it.id);
    }
    for (const l of levs) {
      const d = Math.hypot(l.x - v.x, l.z - v.z);
      const old = I.threats.get(l.id);
      let known = false;
      if (!l.under) {
        const range = lerp(48, 105, 0.5 + 0.5 * l.lights) * (1 - 0.72 * l.cloak);
        if (d < range && L.los(v.x, v.y + 1.8, v.z, l.x, l.eyeY() + 1, l.z) > 0.15) known = true;
      } else if (d < 30 && l.speed > 3) known = true; // the bow wave in the soil gives it away
      if (!known) continue;
      I.threats.set(l.id, { x: l.x, z: l.z, vx: l.dx * l.speed, vz: l.dz * l.speed, t: now, under: l.under });
      if (!old || now - old.t > 7) sim.ping(L, v, l.x, l.eyeY() + 2, l.z, "danger", l.under ? "Something under the ground" : l.sp.name, "d" + l.id);
      // rearing up or shaking the ground: react after a human delay
      if (l.act === "strike" && l.target === v.id && l.phase === 1 && !l.under && l.phaseT < 0.5 && !this.reacted.has(l.id) && d < 60) {
        this.reacted.add(l.id);
        const side = this.rng.sign();
        this.plan(Math.atan2(v.x - l.x, v.z - l.z) + side * 1.1, now, 1.8);
      } else if (l.act !== "strike") this.reacted.delete(l.id);
    }
    for (const j of L.jets) {
      // out of the flames, by the shorter way
      const h = Math.hypot(j.dx, j.dz) || 1,
        rx = v.x - j.x,
        rz = v.z - j.z,
        along = (rx * j.dx + rz * j.dz) / h,
        off = (rx * j.dz - rz * j.dx) / h,
        s = off >= 0 ? 1 : -1;
      if (along > 0 && along < j.len + 7 && Math.abs(off) < 4 + along * 0.32 && (!this.dodge || now > this.dodge.to)) this.plan(Math.atan2(j.dz * s, -j.dx * s), now, 1.2);
    }
    for (const q of L.tremors) {
      if (!q.fixed) {
        // something is pacing it from underneath
        if (Math.hypot(q.x - v.x, q.z - v.z) < q.r + 7) this.shadowed = now;
        continue;
      }
      const key = Math.round(q.t0 * 1000) + q.lev * 7;
      if (this.reacted.has(key)) continue;
      const px = v.x + v.vx * 0.6,
        pz = v.z + v.vz * 0.6,
        d = Math.min(Math.hypot(q.x - px, q.z - pz), Math.hypot(q.x - v.x, q.z - v.z));
      if (d < q.r + 9) {
        this.reacted.add(key);
        if (this.reacted.size > 40) this.reacted.clear();
        const away = d > 2.5 ? Math.atan2(v.x - q.x, v.z - q.z) : v.yaw + this.rng.sign() * 1.4;
        this.plan(away, now, 1.6);
      }
    }
  }
  private plan(yaw: number, now: number, len: number) {
    if (this.rng.next() > 0.34 + 0.5 * this.skill) return; // froze up
    const delay = lerp(0.75, 0.16, this.skill) * this.rng.range(0.8, 1.25);
    this.dodge = { from: now + delay, to: now + delay + len, yaw, used: false };
  }

  // --- decisions --------------------------------------------------------------
  private decide(L: Level, sim: Sim, mates: Vehicle[]) {
    const v = this.v,
      I = sim.intel[L.spec.id],
      now = L.time;
    let danger = 0,
      worst: Threat | null = null,
      wd = 99;
    for (const h of I.threats.values()) {
      const age = now - h.t;
      if (age > 9) continue;
      const x = h.x + h.vx * Math.min(age, 1.5),
        z = h.z + h.vz * Math.min(age, 1.5),
        d = Math.hypot(x - v.x, z - v.z) || 1;
      const closing = ((v.x - x) * h.vx + (v.z - z) * h.vz) / (d * 18);
      const s = (1 - age / 9) * sat(1.3 - d / 62) * (0.75 + 0.5 * clamp(closing, -0.5, 1));
      if (s > danger) {
        danger = s;
        worst = h;
        wd = d;
      }
    }
    // sonar: scouts ping often, others when it has gone quiet or something is close
    if (v.sonarCool <= 0 && v.jamT <= 0 && this.goal !== "freeze" && this.goal !== "hide") {
      const want = 0.12 + 0.3 * this.scout + (I.threats.size === 0 ? 0.12 : 0) + (danger > 0.3 && worst?.under ? 0.3 : 0);
      if (this.rng.chance(want * 0.6)) sim.sonar(L, v);
    }
    if (now - this.shadowed < 0.6 && this.goal !== "freeze" && !this.dodge) {
      const k = this.rng.next();
      if (k < 0.1 * this.skill) {
        // cut the engine and hope it loses the tremor
        this.set("freeze", v.x, v.z);
        this.label = "Holding still";
        return;
      }
      if (k < 0.45 * this.skill) this.weave = now + 1.1;
      else if (k > 0.86 && v.ready("boost") && v.boostT <= 0) {
        v.spend("boost");
        v.boostT = 2.4;
        L.emitNoise(v.x, v.z, 70, v.id, "boost");
      }
    }
    const chased = worst && wd < 40 && danger > 0.5;
    if (chased && worst) {
      const s = this.skill;
      if (wd < 21 && v.ready("emp") && this.rng.chance(0.3 + 0.4 * s)) sim.emp(L, v);
      else if (wd > 12 && !worst.under && v.ready("smoke") && this.rng.chance(0.14 + 0.2 * s)) sim.smoke(L, v);
      else if (wd > 16 && v.ready("decoy") && this.rng.chance(0.1 + 0.2 * s)) sim.decoy(L, v);
      if (v.ready("boost") && v.boostT <= 0 && this.rng.chance(0.2 + 0.2 * s) && Math.abs(v.steer) < 0.5) {
        v.spend("boost");
        v.boostT = 2.6;
        L.emitNoise(v.x, v.z, 70, v.id, "boost");
      }
    }
    const fear = 0.36 + 0.3 * this.bold;
    if (danger > fear && worst) {
      this.calm = 0;
      const stay = this.goal === "hide" || this.goal === "freeze";
      if (stay && this.goalT < 7 && wd > 13) return;
      // A burrowed hunter only feels motion: a skilled driver cuts the engine and waits.
      if (worst.under && wd < 48 && wd > 9 && !stay && this.rng.chance(0.15 + 0.6 * this.skill) && v.speed > 0) {
        this.set("freeze", v.x, v.z);
        this.label = "Holding still";
        return;
      }
      if (this.goal !== "flee" || this.goalT > 3.2) {
        const c = this.shelter(L, worst);
        if (c && this.rng.chance(0.35 + 0.5 * this.skill * (1 - this.bold * 0.4))) {
          this.set("hide", c.x, c.z);
          this.label = "Breaking line of sight";
          if (v.ready("cloak") && this.rng.chance(0.6)) {
            v.spend("cloak");
            v.cloakT = 6;
          }
          return;
        }
        this.flee(L, I);
        this.label = "Evading";
      }
      return;
    }
    this.calm += this.thinkT;
    if (this.goal === "freeze") {
      if (this.goalT > 3.5 && danger < fear * 0.8) this.goalT = 99;
      else return;
    }
    if (this.goal === "hide") {
      if (this.goalT < 4 || (danger > fear * 0.45 && this.goalT < 13)) {
        if (v.speed < 1) v.stats.hidden += this.thinkT;
        return;
      }
    }
    if (this.goal === "flee" && this.goalT < 2.2) return;
    if ((this.goal === "portal" && this.portal && this.portal.cost <= v.cells) || this.goal === "item" || this.goal === "assist") {
      if (this.goalT < 26 && !(this.goal === "item" && (!this.item || this.item.taken))) return;
    }
    if (this.goal === "explore" && this.goalT < 7 && Math.hypot(this.gx - v.x, this.gz - v.z) > 14) {
      if (!this.rng.chance(0.2)) return;
    }

    // --- objectives, scored on one scale
    let bs = 0,
      act: (() => void) | null = null;
    const bid = (s: number, f: () => void) => {
      if (s > bs) {
        bs = s;
        act = f;
      }
    };
    const need = Math.min(...L.portals.map((p) => (I.portals.has(p.id) ? p.cost : 9)));
    for (const p of L.portals) {
      if (!I.portals.has(p.id) || p.cost > v.cells || (this.bad.get(p.id) ?? 0) > now) continue;
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      const st = p.to < 0 ? 9 : sim.levels[p.to].spec.stage - L.spec.stage;
      const worth = st > 0 ? 1.05 + st * 0.35 : 0.5 - 0.4 * (this.been.get(p.to) ?? 0);
      bid(worth - d / 620 - I.field[L.nav.idx(p.x, p.z)] * 0.06 + this.rng.next() * 0.25 - (v.gear.length < 2 && this.bold < 0.6 ? 0.25 : 0), () => {
        this.portal = p;
        this.set("portal", p.x, p.z);
        this.label = p.to < 0 ? "Racing for the finish" : "To " + sim.levels[p.to].spec.name;
      });
    }
    for (const it of L.items) {
      if (it.taken || !I.items.has(it.id)) continue;
      const d = Math.hypot(it.x - v.x, it.z - v.z);
      if (d > 135) continue;
      let w = 0;
      if (it.kind === "cell") w = v.cells >= 4 ? 0.1 : need > v.cells && need < 9 ? 1.25 : 0.62;
      else if (it.kind === "repair") w = v.hp < 70 ? 1.5 - v.hp / 100 : 0;
      else if (it.kind === "tyre") w = v.spareTyres.includes(it.tyre!) || v.tyre === it.tyre ? 0 : 0.42 + Math.max(0, this.suits(L, it.tyre!) - this.suits(L, v.tyre)) * 3;
      else w = v.gear.length < 3 ? 0.75 : 0.25;
      w -= d / 150 + I.field[L.nav.idx(it.x, it.z)] * 0.09;
      if (w > 0)
        bid(w + this.rng.next() * 0.12, () => {
          this.item = it;
          this.set("item", it.x, it.z);
          this.label = "Collecting " + (it.kind === "tyre" ? TYRES[it.tyre!].label.toLowerCase() + "s" : it.kind === "gear" ? GEAR[it.gear!].label.toLowerCase() : it.kind === "cell" ? "energy cell" : "repair kit");
        });
    }
    for (const m of mates) {
      if (m === v || !m.alive || m.stuck < 2.2 || !v.has("winch")) continue;
      const d = Math.hypot(m.x - v.x, m.z - v.z);
      if (d < 85)
        bid(1.1 * this.team - d / 200, () => {
          this.set("assist", m.x, m.z);
          this.label = "Towing " + m.name;
        });
    }
    bid(0.58, () => {
      const f = this.frontier(L, I);
      this.set("explore", f.x, f.z);
      this.label = "Scouting";
    });
    (act as (() => void) | null)?.();
  }
  private set(g: Goal, x: number, z: number) {
    this.goal = g;
    this.goalT = 0;
    this.gx = x;
    this.gz = z;
    this.replan = 0;
    this.path.length = 0;
    if (g !== "item") this.item = null;
    if (g !== "portal") this.portal = null;
  }
  /** Nearest concealment that puts something solid, or enough foliage, between us and the threat. */
  private shelter(L: Level, h: Threat) {
    const v = this.v;
    let best: { x: number; z: number } | null = null,
      bs = -0.2;
    const dh = Math.hypot(h.x - v.x, h.z - v.z);
    for (const c of L.covers) {
      if (c.gone) continue;
      const d = Math.hypot(c.x - v.x, c.z - v.z);
      if (d > 48 || Math.hypot(c.x - h.x, c.z - h.z) < dh * 0.7) continue;
      const s = c.conceal - d / 60;
      if (s > bs) {
        bs = s;
        best = { x: c.x, z: c.z };
      }
    }
    for (const o of L.obst.query(v.x, v.z, 46, near)) {
      if (o.type === "tree" || (o.type === "rock" && o.r < 2.4)) continue;
      const a = Math.atan2(o.x - h.x, o.z - h.z),
        r = Math.max(o.r, o.hx, o.hz) + 3.4,
        x = o.x + Math.sin(a) * r,
        z = o.z + Math.cos(a) * r;
      if (!L.nav.passable(L.nav.idx(x, z), this.prof)) continue;
      const s = 0.72 - Math.hypot(x - v.x, z - v.z) / 58;
      if (s > bs) {
        bs = s;
        best = { x, z };
      }
    }
    return best;
  }
  private flee(L: Level, I: Intel) {
    const v = this.v;
    let bx = v.x,
      bz = v.z,
      bs = -1e9;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + this.rng.range(0, 0.3),
        r = this.rng.range(42, 78),
        x = clamp(v.x + Math.sin(a) * r, -196, 196),
        z = clamp(v.z + Math.cos(a) * r, -196, 196),
        c = L.nav.idx(x, z);
      if (!L.nav.passable(c, this.prof)) continue;
      let s = -I.field[c] * 0.5 + L.nav.open[c] * 0.3 - Math.abs(wrapA(a - v.yaw)) * 0.22;
      for (const h of I.threats.values()) s += Math.min(70, Math.hypot(x - h.x, z - h.z)) / 60;
      for (const p of L.portals) if (I.portals.has(p.id) && p.cost <= v.cells) s += 0.7 * sat(1 - Math.hypot(p.x - x, p.z - z) / 90);
      if (s > bs) {
        bs = s;
        bx = x;
        bz = z;
      }
    }
    this.set("flee", bx, bz);
  }
  private frontier(L: Level, I: Intel) {
    const v = this.v;
    let best = -1,
      bs = -1e9;
    for (let k = 0; k < 70; k++) {
      const c = this.rng.int(0, CN * CN - 1);
      if (this.seen[c]) continue;
      const x = ((c % CN) + 0.5) * CC - HALF,
        z = (((c / CN) | 0) + 0.5) * CC - HALF,
        n = L.nav.idx(x, z);
      if (!L.nav.reach[n]) continue;
      const d = Math.hypot(x - v.x, z - v.z);
      const s = -Math.abs(d - 70) / 70 - I.field[n] * 0.2 - (L.nav.trail[n] > 24 ? 0.5 : 0) + this.rng.next() * 0.7 - Math.abs(wrapA(Math.atan2(x - v.x, z - v.z) - v.yaw)) * 0.18;
      if (s > bs) {
        bs = s;
        best = c;
      }
    }
    if (best < 0) {
      this.seen.fill(0);
      const p = L.portals[this.rng.int(0, L.portals.length - 1)];
      return { x: p.x + this.rng.range(-30, 30), z: p.z + this.rng.range(-30, 30) };
    }
    return { x: ((best % CN) + 0.5) * CC - HALF, z: (((best / CN) | 0) + 0.5) * CC - HALF };
  }

  // --- control ------------------------------------------------------------------
  private drive(L: Level, sim: Sim, dt: number) {
    const v = this.v,
      now = L.time;
    if (this.item && this.item.taken) {
      this.item = null;
      if (this.goal === "item") this.goalT = 99;
    }
    if (v.winch && v.winch.tow < 0) {
      v.throttle = 1;
      v.steer = 0;
      return;
    }
    if (v.pulled > 0.1) {
      // fight the suction: out sideways while it is weak, straight away once it bites
      const a = Math.atan2(v.x - v.pullX, v.z - v.pullZ),
        out = v.pulled < 0.45 ? Math.sign(wrapA(v.yaw - a) || 1) * 0.7 : 0;
      v.steer = clamp(wrapA(a + out - v.yaw) * 2.3, -1, 1);
      v.throttle = 1;
      if (!v.winch && v.ready("winch") && this.rng.chance(dt * (0.4 + 1.8 * this.skill))) sim.winch(L, v, v.x + Math.sin(a) * 20, v.z + Math.cos(a) * 20);
      else if (v.ready("boost") && v.boostT <= 0 && this.rng.chance(dt * 2.4 * this.skill)) {
        v.spend("boost");
        v.boostT = 2.4;
      }
      this.label = "Fighting the suction";
      this.replan = 0;
      return;
    }
    const q = this.dodge;
    if (q && now > q.from) {
      if (now > q.to) this.dodge = null;
      else {
        const e = wrapA(q.yaw - v.yaw);
        v.steer = clamp(e * 2.4, -1, 1);
        v.throttle = 1;
        if (!q.used) {
          q.used = true;
          if (v.ready("jump") && this.rng.chance(0.4 + 0.5 * this.skill)) sim.jump(L, v);
          else if (v.ready("boost")) {
            v.spend("boost");
            v.boostT = 1.6;
          }
        }
        this.replan = 0;
        return;
      }
    }
    if (this.goal === "freeze") {
      v.throttle = 0;
      v.steer = 0;
      v.vx *= Math.exp(-3 * dt);
      v.vz *= Math.exp(-3 * dt);
      return;
    }
    const gd = Math.hypot(this.gx - v.x, this.gz - v.z);
    if (this.goal === "hide" && gd < 2.8) {
      v.throttle = 0;
      v.steer = 0;
      v.vx *= Math.exp(-4 * dt);
      v.vz *= Math.exp(-4 * dt);
      return;
    }
    if (this.goal === "assist" && gd < 13) {
      const m = sim.runners.find((r) => r.v.alive && r.v.level === v.level && Math.hypot(r.v.x - this.gx, r.v.z - this.gz) < 5)?.v;
      v.throttle = -0.4;
      v.steer = 0;
      this.holdT += dt;
      if (m && !v.winch && m.stuck > 0.5) {
        v.winch = { x: m.x, y: m.y + 0.7, z: m.z, t: 0, life: 3.2, tow: m.id };
        sim.say(L, `${v.name} winches ${m.name} free`);
      }
      if (this.holdT > 3.6 || !m || m.stuck < 0.2) {
        this.holdT = 0;
        this.goalT = 99;
      }
      return;
    }
    if (this.replan <= 0 && sim.paths > 0 && (this.path.length === 0 || this.goal !== "explore" || this.goalT > 1)) {
      this.replan = this.goal === "flee" ? 1.1 : this.rng.range(1.7, 2.6);
      sim.paths--;
      const ok = L.nav.path(v.x, v.z, this.gx, this.gz, this.prof, sim.intel[L.spec.id].field, this.path);
      this.pi = 1;
      if (!ok) {
        if (this.portal) this.bad.set(this.portal.id, now + 25);
        if (this.item) sim.intel[L.spec.id].items.delete(this.item.id);
        this.goalT = 99;
        this.path.length = 0;
        this.goal = "explore";
        const f = this.frontier(L, sim.intel[L.spec.id]);
        this.gx = f.x;
        this.gz = f.z;
      }
    }
    const n = this.path.length / 2;
    let tx = this.gx,
      tz = this.gz;
    while (this.pi < n - 1 && Math.hypot(this.path[this.pi * 2] - v.x, this.path[this.pi * 2 + 1] - v.z) < 5.5 + v.speed * 0.16) this.pi++;
    if (this.pi < n) {
      tx = this.path[this.pi * 2];
      tz = this.path[this.pi * 2 + 1];
      if (this.pi === n - 1 && gd < 12) {
        tx = this.gx;
        tz = this.gz;
      }
    }
    let want = Math.atan2(tx - v.x, tz - v.z);
    // local avoidance
    const look = 4.5 + v.speed * 0.5,
      ax = v.x + Math.sin(v.yaw) * look,
      az = v.z + Math.cos(v.yaw) * look;
    let push = 0;
    for (const o of L.obst.query(ax, az, 3.6, near)) {
      const rel = wrapA(Math.atan2(o.x - v.x, o.z - v.z) - v.yaw);
      push -= (Math.sign(rel) || 1) * (1 - Math.min(1, Math.abs(rel) / 1.3)) * (o.type === "tree" ? 0.75 : 0.9);
    }
    for (const r of sim.runners) {
      const m = r.v;
      if (m === v || !m.alive || m.level !== v.level) continue;
      const d = Math.hypot(m.x - v.x, m.z - v.z);
      if (d < 5.5) push -= Math.sign(wrapA(Math.atan2(m.x - v.x, m.z - v.z) - v.yaw) || 1) * (1 - d / 5.5) * 0.7;
    }
    want += clamp(push, -0.9, 0.9);
    if (now < this.weave) want += Math.sin(now * 6 + v.id) * 0.75;
    // a body across the road: jump it if there is anything to jump with
    if (v.speed > 9 && !v.air && v.ready("jump")) {
      const w = sim.intel[L.spec.id].walls,
        fx = Math.sin(v.yaw),
        fz = Math.cos(v.yaw);
      for (let i = 0; i < w.length; i += 4) {
        const rx = w[i] - v.x,
          rz = w[i + 2] - v.z,
          along = rx * fx + rz * fz;
        if (along < v.speed * 0.62 || along > v.speed * 1.0 || Math.abs(rx * fz - rz * fx) > w[i + 3] + 1.5 || w[i + 1] - v.y > w[i + 3] * 1.4) continue;
        sim.jump(L, v);
        break;
      }
    }
    const err = wrapA(want - v.yaw);
    v.steer = clamp(err * 1.9 + this.rng.range(-0.1, 0.1) * (1 - this.skill), -1, 1);
    let thr = lerp(1, 0.38, sat(Math.abs(err) / 1.5));
    if (gd < 9 && (this.goal === "item" || this.goal === "hide" || this.goal === "assist")) thr = Math.min(thr, 0.3 + gd * 0.05);
    if (this.goal === "explore" && this.bold < 0.5) thr *= 0.88;
    v.throttle = thr;

    // stuck handling: rock it, winch it, jump it
    if (this.back > 0) {
      this.back -= dt;
      v.throttle = -0.8;
      v.steer = -v.steer;
    } else if (v.speed < 1.6 && !v.air) {
      v.stuck += dt;
      if (v.stuck > 1.3) {
        this.tries++;
        const s = v.ready("winch");
        if (s && this.pi < n) {
          const k = Math.min(n - 1, this.pi + 2),
            wx = this.path[k * 2],
            wz = this.path[k * 2 + 1];
          sim.winch(L, v, wx, wz);
          v.stuck = 0;
        } else if (this.tries > 2 && v.ready("jump")) {
          sim.jump(L, v);
          v.stuck = 0;
        } else if (this.tries > 7) {
          // recovery drone: put the vehicle back on drivable ground
          const c = L.nav.nearest(L.nav.idx(v.x, v.z), this.prof);
          if (c >= 0) {
            v.x = L.nav.cx(c);
            v.z = L.nav.cz(c);
          }
          v.bog = 0;
          this.tries = 0;
          v.stuck = 0;
          this.goalT = 99;
        } else {
          this.back = this.rng.range(0.6, 1.2);
          if (v.stuck > 3) v.stuck = 1.4;
        }
        this.replan = 0;
      }
    } else {
      v.stuck = Math.max(0, v.stuck - dt * 2);
      if (v.speed > 6) this.tries = 0;
    }
    // haul up faces the tyres cannot climb
    if (this.pi < n && v.ready("winch")) {
      const c = L.nav.idx(tx, tz);
      if (L.nav.slope[c] > TYRES[v.tyre].climb && Math.hypot(tx - v.x, tz - v.z) < 15) {
        const k = Math.min(n - 1, this.pi + 1);
        sim.winch(L, v, this.path[k * 2], this.path[k * 2 + 1]);
      }
    }
    if (this.goal === "explore" && gd < 13) this.goalT = 99;
    if (v.chassis !== "skimmer" && L.surfAt(v.x, v.z) === Surf.Deep && v.tyre !== "float" && v.spareTyres.includes("float")) {
      v.spareTyres.push(v.tyre);
      v.tyre = "float";
    }
  }
}
