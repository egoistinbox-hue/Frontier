/**
 * Leviathan minds and packs.
 *
 * Perception (sight cone, hearing, ground vibration, active ping) feeds a pack-shared memory whose
 * confidence decays while the believed position keeps moving along the road. A pack director picks a
 * racer group and deals out roles. A pack only ever holds one species. Searching is budgeted: checked
 * places are remembered, the budget runs out, and the hunter relocates instead of circling.
 */
import { clamp, lerp, Rng, smooth, wrap } from "../core";
import type { Racer } from "../racers";
import type { Sim } from "../sim";
import type { Collider, Lookout } from "../world";
import { WATER } from "../world";
import type { Leviathan } from "./entity";
import type { SpeciesId } from "./species";
import { SPECIES } from "./species";
import { AIR, BURROW, GROUND } from "./spine";

export type State = "dormant" | "waking" | "patrol" | "climb" | "scan" | "chase" | "herd" | "intercept" | "block" | "ambush" | "breach" | "strike" | "feeding" | "search" | "recover";
export type Role = "chaser" | "flanker" | "interceptor" | "blocker" | "ambusher" | "scout";

export const STATE_LABEL: Record<State, string> = {
  dormant: "Dormant underground",
  waking: "Waking",
  patrol: "Patrolling",
  climb: "Climbing to a vantage",
  scan: "Scanning from height",
  chase: "Chasing",
  herd: "Flanking and herding",
  intercept: "Cutting them off",
  block: "Blocking the road",
  ambush: "Lying in ambush",
  breach: "Breaching",
  strike: "Striking",
  feeding: "Vehicle in jaws",
  search: "Searching",
  recover: "Recovering",
};
export const PURSUIT: ReadonlySet<State> = new Set<State>(["chase", "herd", "intercept", "block", "ambush", "breach", "strike", "feeding"]);
const LOCKED: ReadonlySet<State> = new Set<State>(["dormant", "waking", "breach", "strike", "feeding", "recover", "climb"]);

interface Memory {
  conf: number;
  /** Believed main-circuit position, speed and lane. */
  s: number;
  v: number;
  lane: number;
  route: number;
  x: number;
  z: number;
  seenAt: number;
}

const size0 = (p: Pack) => p.members.filter((m) => m.mind.state !== "dormant").length;

export class Pack {
  readonly members: Leviathan[] = [];
  readonly memory: Memory[];
  focus = { s: 0, lead: 0, tail: 0, count: 0, conf: 0 };
  /** Places already checked during a search: key to time. */
  readonly checked = new Map<string, number>();
  private planClock = 0;
  quiet = 0;
  plan = "Listening";
  private nextScout = 26;

  constructor(
    readonly id: number,
    readonly species: SpeciesId,
    racers: number,
    readonly rng: Rng,
  ) {
    this.memory = Array.from({ length: racers }, () => ({ conf: 0, s: 0, v: 0, lane: 0, route: 0, x: 0, z: 0, seenAt: -99 }));
  }

  add(l: Leviathan) {
    if (l.sp.id !== this.species) throw new Error("A pack holds a single species");
    this.members.push(l);
  }

  allowed(sim: Sim, r: Racer) {
    return r.alive && (!SPECIES[this.species].aquatic || sim.inLagoon(r.mainS, 55));
  }

  update(sim: Sim, dt: number) {
    let best = 0;
    for (let i = 0; i < this.memory.length; i++) {
      const m = this.memory[i];
      if (m.conf <= 0) continue;
      m.conf *= Math.exp(-dt / 6.5);
      if (m.conf < 0.03) m.conf = 0;
      if (sim.time - m.seenAt > 0.3) m.s = sim.world.main.length ? (m.s + m.v * dt) % sim.world.main.length : 0;
      if (this.allowed(sim, sim.racers[i])) best = Math.max(best, m.conf);
    }
    this.quiet = best > 0.2 ? 0 : this.quiet + dt;
    for (const [k, t] of this.checked) if (sim.time - t > 45) this.checked.delete(k);
    this.planClock -= dt;
    if (this.planClock > 0) return;
    this.planClock = 0.55;
    // Far-off engine noise: a vague bearing, enough to move towards but not to strike on.
    if (this.quiet > 5) {
      let pick: Racer | null = null,
        score = -1e9;
      for (const r of sim.racers) {
        if (!this.allowed(sim, r) || r.hidden) continue;
        let q = 0;
        for (const o of sim.racers) if (o.alive) q += Math.exp(-((sim.world.gap(r.mainS, o.mainS) / 90) ** 2));
        for (const p of sim.packs) if (p !== this && p.focus.count) q -= 1.6 * Math.exp(-((sim.world.gap(r.mainS, p.focus.s) / 130) ** 2));
        q -= Math.abs(sim.world.gap(this.centre(sim), r.mainS)) / 500;
        if (q > score) {
          score = q;
          pick = r;
        }
      }
      if (pick) {
        const m = this.memory[pick.id];
        m.conf = Math.max(m.conf, 0.3);
        m.s = (pick.mainS + this.rng.range(-35, 35) + sim.world.main.length) % sim.world.main.length;
        m.v = pick.speed;
        m.route = 0;
        m.lane = 0;
        const p = sim.world.at(sim.world.main, m.s, 0);
        m.x = p.x;
        m.z = p.z;
        this.quiet = 0;
      }
    }
    this.direct(sim);
  }
  centre(sim: Sim) {
    const l = this.members[0];
    return sim.world.project(sim.world.main, l.H.x, l.H.z).s;
  }

  private direct(sim: Sim) {
    const w = sim.world,
      home = this.centre(sim);
    let best = -1e9,
      bs = 0;
    for (let i = 0; i < this.memory.length; i++) {
      const m = this.memory[i];
      if (m.conf < 0.12 || !this.allowed(sim, sim.racers[i])) continue;
      let q = 0;
      for (let j = 0; j < this.memory.length; j++) if (this.memory[j].conf > 0.1 && this.allowed(sim, sim.racers[j])) q += this.memory[j].conf * Math.exp(-((w.gap(m.s, this.memory[j].s) / 75) ** 2));
      q -= Math.abs(w.gap(home, m.s)) / 420;
      if (this.focus.count && Math.abs(w.gap(this.focus.s, m.s)) < 90) q += 0.5;
      // Packs spread over the field instead of piling onto one group.
      for (const p of sim.packs) if (p !== this && p.focus.count) q -= 1.1 * Math.exp(-((w.gap(p.focus.s, m.s) / 110) ** 2));
      if (q > best) {
        best = q;
        bs = m.s;
      }
    }
    if (best < -1e8) {
      this.focus.count = 0;
      this.plan = "Listening";
      return;
    }
    let lead = -1e9,
      tail = 1e9,
      n = 0,
      c = 0;
    for (let i = 0; i < this.memory.length; i++) {
      const m = this.memory[i];
      if (m.conf < 0.1 || !this.allowed(sim, sim.racers[i])) continue;
      const g = w.gap(bs, m.s);
      if (Math.abs(g) > 95) continue;
      lead = Math.max(lead, g);
      tail = Math.min(tail, g);
      c = Math.max(c, m.conf);
      n++;
    }
    const L = w.main.length;
    this.focus = { s: bs, lead: (bs + lead + L) % L, tail: (bs + tail + L) % L, count: n, conf: c };

    // Roles: the closest behind drives, others cut ahead, squeeze the flank or lie in wait.
    // A creature committed to a trap sees it through before taking a new role.
    const busy = (m: Leviathan) => (m.mind.state === "ambush" || m.mind.state === "block" || m.mind.state === "intercept") && m.mind.t < 16;
    const free = this.members.filter((m) => (!LOCKED.has(m.mind.state) || m.mind.state === "climb") && !busy(m));
    // Larger packs keep an eye up high: one member peels off to a tower or ridge and reports what it sees.
    if (size0(this) >= 3 && sim.time > this.nextScout && !SPECIES[this.species].aquatic) {
      const spare = free.filter((m) => m.mind.role !== "chaser" && m.mind.state !== "climb" && m.mind.state !== "scan");
      const m = spare.sort((a, b) => Math.abs(w.gap(b.mind.s, bs)) - Math.abs(w.gap(a.mind.s, bs)))[0];
      if (m?.mind.scout(sim)) this.nextScout = sim.time + this.rng.range(24, 36);
      else this.nextScout = sim.time + 5;
    }
    const ready = free.filter((m) => sim.time > m.mind.roleUntil);
    if (!ready.length) return;
    const taken = new Set(this.members.filter((m) => !ready.includes(m)).map((m) => m.mind.role));
    const size = this.members.length;
    const trap: Role = this.species === "ironmaw" || this.species === "basilisk" ? "ambusher" : "blocker";
    const wanted: Role[] =
      size === 1
        ? [this.rng.chance(0.62) ? "chaser" : trap]
        : size === 2
          ? ["chaser", this.rng.chance(0.6) ? trap : "interceptor"]
          : size === 3
            ? ["chaser", trap, "flanker"]
            : ["chaser", trap, "flanker", "interceptor"];
    for (const role of wanted) {
      if (taken.has(role) || !ready.length) continue;
      const ideal = role === "chaser" ? this.focus.tail - 20 : role === "flanker" ? this.focus.s : this.focus.lead + 210;
      let bi = 0,
        bc = 1e9;
      ready.forEach((m, i) => {
        const g = w.gap(m.mind.s, ideal);
        let cost = Math.abs(g);
        if (role === "chaser" && g < 0) cost *= 1.7;
        if (m.mind.role === role) cost -= 60;
        if (cost < bc) {
          bc = cost;
          bi = i;
        }
      });
      const m = ready.splice(bi, 1)[0];
      m.mind.assign(sim, role);
    }
    for (const m of ready) m.mind.assign(sim, "chaser");
    this.plan = size > 1 ? `Driving ${n} racer${n === 1 ? "" : "s"}` : `Tracking ${n} racer${n === 1 ? "" : "s"}`;
  }
}

export class Mind {
  state: State = "dormant";
  t = 0;
  role: Role = "scout";
  roleUntil = 0;
  target = -1;
  s = 0;
  tower: Collider | null = null;
  wakeAt = 0;
  readonly time: Record<string, number> = {};
  private look: Lookout | null = null;
  private spot = { s: 0, route: 0, lane: 0, x: 0, z: 0, side: 1, cross: true };
  private arrived = 0;
  private strikeCool = 0;
  private abilityCool = 4;
  private pingCool = 3;
  private lastSearch = -99;
  private lastScan = 0;
  private sight = 0;
  private wander = { x: 0, z: 0, until: 0 };
  private queue: { x: number; z: number; key: string }[] = [];
  private lure: { x: number; z: number; until: number } | null = null;
  private luredBy = -1;
  private rng: Rng;
  private patrolDir = 1;
  private paused = 0;
  private stuck = 0;
  private faced = false;
  held: Racer | null = null;

  constructor(
    readonly me: Leviathan,
    readonly pack: Pack,
    seed: number,
  ) {
    this.rng = new Rng(seed);
    this.sight = this.rng.range(0, 0.15);
    this.patrolDir = this.rng.chance(0.5) ? 1 : -1;
    this.lastScan = this.rng.range(-10, 6);
  }
  get chasing() {
    return this.state === "chase" || this.state === "strike" || this.state === "herd" || this.state === "intercept" || this.state === "breach";
  }

  set(state: State) {
    if (this.state === "climb" || this.state === "scan") {
      if (state !== "scan" && state !== "climb") {
        if (this.look) this.look.claimed = -1;
        this.look = null;
      }
    }
    this.state = state;
    this.t = 0;
    this.arrived = 0;
    this.faced = false;
    const m = this.me;
    m.raiseGoal = 0;
    m.coilGoal = 0;
    m.look = null;
    m.stealth = 0;
    m.weave = 1;
    if (state !== "strike" && state !== "feeding") m.gapeGoal = 0;
  }

  assign(sim: Sim, role: Role) {
    this.role = role;
    this.roleUntil = sim.time + 5.5 + this.rng.range(0, 3);
    if (this.state === "climb" || this.state === "scan") {
      if (this.pack.focus.conf > 0.35) this.leap(sim);
      return;
    }
    const f = this.pack.focus,
      ahead = sim.world.gap(this.s, f.lead);
    switch (role) {
      case "chaser":
        if (this.state !== "chase") this.set("chase");
        break;
      case "flanker":
        this.spot.side = this.rng.chance(0.5) ? 1 : -1;
        this.set("herd");
        break;
      case "interceptor":
        this.set("intercept");
        this.pickSpot(sim, lerp(150, 220, this.rng.next()), false);
        break;
      case "blocker":
        this.set("block");
        this.pickSpot(sim, lerp(190, 270, this.rng.next()), true);
        break;
      case "ambusher":
        this.set("ambush");
        this.pickSpot(sim, lerp(200, 300, this.rng.next()) + Math.max(0, ahead) * 0.25, true);
        break;
      default:
        this.set("patrol");
    }
  }

  /** Choose where to cut the road. Fork mouths are preferred: closing one steers racers into the other. */
  private pickSpot(sim: Sim, ahead: number, forks: boolean) {
    const w = sim.world,
      L = w.main.length;
    let s = (this.pack.focus.lead + ahead) % L,
      route = 0;
    if (forks)
      for (const r of w.routes)
        if (r.hazard) {
          const g = w.gap(this.pack.focus.lead, r.s0);
          if (g > 90 && g < 420) {
            // Blockers shut the safe road; ambushers wait inside the detour.
            if (this.role === "blocker") s = (r.s0 + 95) % L;
            else {
              route = r.id;
              s = r.length * 0.42;
            }
            break;
          }
        }
    if (SPECIES[this.pack.species].aquatic) {
      route = 0;
      s = sim.clampLagoon(s);
    }
    const r = w.routes[route],
      side = this.rng.chance(0.5) ? 1 : -1;
    const lane = side * (r.half + (this.role === "blocker" ? 12 : 9));
    const p = w.at(r, s, lane);
    this.spot = { s, route, lane, x: p.x, z: p.z, side, cross: this.rng.chance(0.55) };
  }

  // ---------------------------------------------------------------- perception
  private perceive(sim: Sim, dt: number) {
    const me = this.me,
      sp = me.sp,
      scan = this.state === "scan",
      keen = 0.86 + 0.07 * sim.difficulty;
    const eyeY = me.H.y + me.raise + 2;
    for (const r of sim.racers) {
      if (!r.alive) continue;
      const dx = r.x - me.H.x,
        dz = r.z - me.H.z,
        d = Math.hypot(dx, dz);
      if (d > 540) continue;
      let sig = 0;
      if (!r.hidden) {
        const R0 = sp.senses[0] * (scan ? 2 : 1) * keen;
        if (d < R0 && r.cloak <= 0 && me.medium !== BURROW) {
          const c = (dx * me.headF.x + dz * me.headF.z) / (d || 1);
          if ((c > (scan ? 0.2 : -0.25) || d < 45) && sim.world.clear(me.H.x, eyeY, me.H.z, r.x, r.y + 1, r.z)) sig += 1.3 * (1 - d / R0) + 0.35;
        }
        const R1 = sp.senses[1] * r.noise * keen;
        if (d < R1) sig += 1 - d / R1;
        const R2 = sp.senses[2] * Math.min(1, r.speed / 38) * (me.v < 8 ? 1.25 : 0.8) * (r.cloak > 0 ? 0.45 : 1);
        if (d < R2 && r.grounded) sig += 0.9 * (1 - d / R2);
      } else if (d < 9) sig = 0.5;
      if (sig <= 0) continue;
      const m = this.pack.memory[r.id];
      m.conf = Math.min(1, m.conf + sig * dt * 5.5);
      m.seenAt = sim.time;
      m.s = r.mainS;
      m.v = r.along;
      m.route = r.route;
      m.lane = r.lane;
      m.x = r.x;
      m.z = r.z;
    }
    for (const q of sim.decoys)
      if (q.id !== this.luredBy && Math.hypot(q.x - me.H.x, q.z - me.H.z) < 110) {
        this.luredBy = q.id;
        if (this.rng.chance(0.72 - sim.difficulty * 0.07)) this.lure = { x: q.x, z: q.z, until: sim.time + 3.2 };
      }
  }
  /** Active echolocation: finds cloaked racers, but announces the hunter. Shelters stay opaque. */
  private ping(sim: Sim, range: number) {
    const me = this.me;
    this.pingCool = this.rng.range(6.5, 10);
    sim.fx.ping(me.H.x, me.H.z, range, 120, [0.62, 0.2, 0.08]);
    sim.onCue?.("call", me.H.x, me.H.z);
    for (const r of sim.racers) {
      if (!r.alive || r.hidden) continue;
      if (Math.hypot(r.x - me.H.x, r.z - me.H.z) > range) continue;
      r.cloak = Math.min(r.cloak, 0.2);
      const m = this.pack.memory[r.id];
      m.conf = Math.max(m.conf, 0.85);
      m.seenAt = sim.time;
      m.s = r.mainS;
      m.v = r.along;
      m.x = r.x;
      m.z = r.z;
      m.route = r.route;
      m.lane = r.lane;
    }
  }

  private pickTarget(sim: Sim): Racer | null {
    const me = this.me;
    let best = -1e9,
      pick: Racer | null = null;
    for (const r of sim.racers) {
      if (!this.pack.allowed(sim, r) || r.shieldGrace > 0) continue;
      const m = this.pack.memory[r.id];
      if (m.conf < 0.12) continue;
      const dx = m.x - me.H.x,
        dz = m.z - me.H.z,
        d = Math.hypot(dx, dz) || 1,
        c = (dx * me.F.x + dz * me.F.z) / d;
      let q = m.conf * 1.4 + c * 0.9 - d / 95 - r.hunters * 0.7;
      if (r.id === this.target) q += 0.85;
      if (r.hp < 40) q += 0.35;
      if (q > best) {
        best = q;
        pick = r;
      }
    }
    return pick;
  }

  // ---------------------------------------------------------------- behaviour
  step(sim: Sim, dt: number) {
    const me = this.me,
      w = sim.world;
    this.t += dt;
    this.time[this.state] = (this.time[this.state] ?? 0) + dt;
    this.strikeCool = Math.max(0, this.strikeCool - dt);
    this.abilityCool = Math.max(0, this.abilityCool - dt);
    this.pingCool = Math.max(0, this.pingCool - dt);
    this.sight += dt;
    if (this.sight > 0.14) {
      this.perceive(sim, this.sight);
      this.sight = 0;
      this.s = w.project(w.main, me.H.x, me.H.z, this.s, 40).s;
      if (w.project(w.main, me.H.x, me.H.z, this.s, 40).d > 200) this.s = w.project(w.main, me.H.x, me.H.z).s;
    }
    if (this.lure && sim.time > this.lure.until) this.lure = null;
    // A blocked creature re-plans rather than grinding on an obstacle.
    if (me.vGoal > 12 && me.v < 4 && me.medium === GROUND && !me.climb && me.stun <= 0) this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 1.4) {
      this.stuck = 0;
      me.yaw = wrap(me.yaw + this.rng.range(0.4, 0.9) * (this.rng.chance(0.5) ? 1 : -1));
      if (me.sp.burrow) me.under = true;
    }
    const alert = this.chasing || this.state === "feeding" ? 1 : this.state === "scan" || this.state === "search" || this.state === "block" ? 0.6 : this.state === "dormant" ? 0 : 0.25;
    me.alert = lerp(me.alert, alert, 1 - Math.exp(-3 * dt));
    if (me.stun > 0.6 && !LOCKED.has(this.state)) this.set("recover");
    if ((this.state === "chase" || this.state === "herd" || this.state === "intercept" || this.state === "block") && this.beached(sim)) return;
    this[this.state](sim, dt);
  }

  private steer(x: number, z: number, v: number, under = false) {
    const m = this.me;
    m.drive = "steer";
    m.gx = x;
    m.gz = z;
    m.vGoal = v;
    m.under = under && m.sp.burrow;
  }
  /** Water species break off at the shore and turn back to deep water. */
  private beached(sim: Sim) {
    const m = this.me;
    if (!m.sp.aquatic || m.medium !== GROUND) return false;
    const dry = sim.world.height(m.H.x, m.H.z) > 0.8;
    if (sim.inLagoon(this.s, 25) && !dry) return false;
    if (sim.inLagoon(this.s, 90) && this.state === "strike") return false;
    const p = sim.world.at(sim.world.main, sim.clampLagoon(this.s), 0);
    this.steer(p.x, p.z, 34);
    return true;
  }
  private hold(under = false) {
    const m = this.me;
    m.drive = "hold";
    m.vGoal = 0;
    m.under = under && m.sp.burrow;
  }
  private top(sim: Sim) {
    return 61 * this.me.sp.speed * (0.93 + 0.05 * sim.difficulty);
  }

  private dormant(sim: Sim) {
    this.hold(true);
    if (sim.time < 3) return;
    let near = 1e9;
    for (const r of sim.racers) if (this.pack.allowed(sim, r)) near = Math.min(near, Math.hypot(r.x - this.me.H.x, r.z - this.me.H.z));
    if (near < 78 || sim.time > this.wakeAt) this.rouse(sim);
  }
  rouse(sim: Sim) {
    if (this.state !== "dormant") return;
    this.set("waking");
    sim.feed("wake", `${this.me.sp.name} stirs beneath ${sim.placeName(this.me.H.x, this.me.H.z)}`);
  }
  private waking(sim: Sim, dt: number) {
    const me = this.me,
      k = smooth(0, 1.3, this.t);
    this.hold(true);
    const g = sim.world.height(me.H.x, me.H.z);
    if (g > WATER) sim.fx.mound(me.H.x, me.H.z, me.R * 3, me.R * 1.05 * k * (1 + 0.1 * Math.sin(this.t * 31)));
    if (this.rng.next() < dt * 26) sim.fx.dust(me.H.x, g + 0.6, me.H.z, 1, me.R * 2.4, 4, sim.fx.biomeDust(me.H.x, me.H.z), me.R * 1.9, 0.4);
    if (this.rng.next() < dt * 15) sim.fx.chunks(me.H.x, g + 0.8, me.H.z, 1, me.R * 2, 7, sim.stone(me.H.x, me.H.z), 0.6);
    sim.quake(me.H.x, me.H.z, dt * 1.2 * k);
    if (this.t < 1.15) return;
    const r = this.nearest(sim, 140);
    if (r) {
      const p = r.ahead(0.75);
      this.emerge(sim, p.x, p.z);
    } else {
      this.set("patrol");
      me.under = false;
    }
  }
  private nearest(sim: Sim, max: number) {
    let best = max,
      pick: Racer | null = null;
    for (const r of sim.racers) {
      if (!this.pack.allowed(sim, r) || r.hidden) continue;
      const d = Math.hypot(r.x - this.me.H.x, r.z - this.me.H.z);
      if (d < best) {
        best = d;
        pick = r;
      }
    }
    return pick;
  }

  /** Burst out of the ground towards a point and come down past it. */
  private emerge(sim: Sim, x: number, z: number) {
    const me = this.me,
      d = Math.hypot(x - me.H.x, z - me.H.z),
      pitch = clamp(1.12 - d * 0.011, 0.62, 1.1);
    const v = clamp(Math.sqrt((21 * Math.max(26, d * 1.25)) / Math.sin(2 * pitch)), 27, 44);
    const want = Math.atan2(x - me.H.x, z - me.H.z);
    if (!me.settle(sim, want)) me.yaw = wrap(me.yaw + clamp(wrap(want - me.yaw), -0.6, 0.6));
    this.set("breach");
    me.launch(pitch, v);
    me.drive = "steer";
    me.gx = x;
    me.gz = z;
    me.under = me.sp.burrow && this.rng.chance(0.35);
    me.gapeGoal = 1;
    sim.onCue?.("roar", me.H.x, me.H.z);
    if (this.hasAbility("quake")) sim.shock(me.H.x, me.H.z, 46, "quake", me);
    sim.stats.ambushes++;
  }
  private breach(sim: Sim) {
    const me = this.me;
    me.gapeGoal = 0.95;
    const r = this.nearest(sim, 50);
    if (r) me.look = r;
    this.tryBite(sim, 1.15);
    if (this.state !== "breach") return;
    if (me.medium !== AIR && this.t > 0.4) {
      if (me.medium === BURROW) {
        me.under = false;
        if (this.t < 1.2) return;
      }
      me.under = false;
      this.set("chase");
    }
  }

  private chase(sim: Sim) {
    const me = this.me,
      w = sim.world,
      r = this.pickTarget(sim);
    if (!r) {
      this.lose(sim);
      return;
    }
    if (this.target !== r.id) this.target = r.id;
    r.hunters++;
    const m = this.pack.memory[r.id],
      dx = m.x - me.H.x,
      dz = m.z - me.H.z,
      d = Math.hypot(dx, dz);
    if (this.lure) {
      this.steer(this.lure.x, this.lure.z, 40);
      return;
    }
    // The prey was right here and is gone: work the spot over before giving it up.
    if ((r.hidden || r.cloak > 0.5) && d < 95 && sim.time - m.seenAt > 0.5 && sim.time - this.lastSearch > 15) {
      this.lastSearch = sim.time;
      this.queue = [{ x: m.x, z: m.z, key: Math.round(m.x / 45) + "," + Math.round(m.z / 45) }];
      for (const q of w.shelters)
        if (Math.hypot(q.x - m.x, q.z - m.z) < 75)
          for (const e of [1, -1]) {
            const x = q.x + Math.sin(q.yaw) * (q.half + 14) * e,
              z = q.z + Math.cos(q.yaw) * (q.half + 14) * e;
            this.queue.push({ x, z, key: "s" + Math.round(q.s) + e });
          }
      sim.feed("info", `${me.sp.name} loses ${r.name} and starts searching`);
      this.set("search");
      return;
    }
    me.look = d < 120 && m.conf > 0.4 ? r : null;
    const top = this.top(sim) + (d > 110 ? 13 : 0);
    let v = clamp(m.v + (d - 9) * 0.85, 24, top);
    if (d > 62) {
      // Run the road, snaking across it, rather than cutting through rock.
      const route = w.routes[m.route],
        local = m.route ? w.project(route, me.H.x, me.H.z) : { s: this.s, lane: 0, d: 0 };
      const onRoute = m.route === 0 || local.d < 60,
        rt = onRoute ? route : w.main,
        s = onRoute ? local.s : this.s,
        gap = rt.closed ? w.gap(s, m.s) : 80,
        dir = gap >= 0 ? 1 : -1;
      const p = w.at(rt, s + dir * clamp(28 + me.v * 0.55, 30, 70), 6.5 * Math.sin(sim.time * 0.85 + me.id));
      const far = w.project(rt, me.H.x, me.H.z, s, 20).d;
      // Long gaps are closed underground on a straight line.
      const tunnel = me.sp.burrow && (d > 190 || far > 75) && me.stun <= 0;
      if (tunnel) {
        const q = r.ahead(1.2);
        this.steer(q.x, q.z, Math.max(v, 74), true);
      } else this.steer(p.x, p.z, v);
      me.weave = 1.1;
    } else {
      const lead = clamp(d / (me.v + 18), 0, 0.85),
        q = r.ahead(lead);
      const swing = d > 24 ? 5.5 * Math.sin(sim.time * 1.5 + me.id * 2) : 0;
      this.steer(q.x - (dz / (d || 1)) * swing, q.z + (dx / (d || 1)) * swing, v);
      me.weave = smooth(14, 40, d);
      me.gapeGoal = 0.12 + 0.55 * smooth(34, 14, d);
      const c = (dx * me.F.x + dz * me.F.z) / (d || 1);
      const reach = 13 + me.headLen + me.v * 0.12;
      if (d < reach && c > 0.72 && this.strikeCool <= 0 && me.medium === GROUND) {
        sim.onCue?.("roar", me.H.x, me.H.z, 0.6);
        this.set("strike");
        return;
      }
      // Overshot: ease off and let the prey come back into the cone.
      if (c < 0 && d < 30) v = 26;
      this.useAbility(sim, r, d, c);
    }
    me.vGoal = Math.min(me.vGoal, Math.max(v, me.under ? 74 : 0));
    this.dodge(sim);
    if (m.conf < 0.14) this.lose(sim);
  }

  /** Hop over a rival body lying across the path when there is no way round. */
  private dodge(sim: Sim) {
    const me = this.me;
    if (me.medium !== GROUND || me.v < 33 || me.airborne) return;
    const ax = me.H.x + me.F.x * me.v * 0.42,
      az = me.H.z + me.F.z * me.v * 0.42;
    for (const o of sim.levis) {
      if (o === me || o.medium === BURROW) continue;
      const s = o.spine;
      if (ax < s.minX - 4 || ax > s.maxX + 4 || az < s.minZ - 4 || az > s.maxZ + 4) continue;
      for (let k = 3; k < 60; k += 2)
        if (Math.abs(s.ny[k] - me.H.y) < me.R + s.r[k] && Math.hypot(s.nx[k] - ax, s.nz[k] - az) < me.R + s.r[k]) {
          me.launch(0.52, Math.max(me.v, 38));
          me.under = false;
          return;
        }
    }
  }

  private strike(sim: Sim) {
    const me = this.me,
      r = this.target >= 0 ? sim.racers[this.target] : null;
    if (!r || !r.alive) {
      this.set("chase");
      return;
    }
    r.hunters++;
    me.look = r;
    me.weave = 0;
    const wind = 0.26;
    if (this.t < wind) {
      // Neck folds back, jaws open, scales lift.
      me.coilGoal = 0.95;
      me.gapeGoal = 1;
      const q = r.ahead(0.5);
      this.steer(q.x, q.z, Math.max(r.speed + 4, 26));
    } else {
      me.coilGoal = -0.12;
      me.gapeGoal = 1;
      const q = r.ahead(clamp(Math.hypot(r.x - me.H.x, r.z - me.H.z) / (me.v + 12), 0, 0.5));
      me.ignoreAvoid = 0.05;
      this.steer(q.x, q.z, this.top(sim) + 21);
      me.surge = 95;
      this.tryBite(sim, 1);
      if (this.state !== "strike") return;
    }
    if (this.t > 1.15) {
      me.snap = 1;
      this.strikeCool = 3.6 - 0.45 * sim.difficulty + this.rng.range(0, 0.8);
      sim.stats.strikes++;
      this.set("chase");
    }
  }
  private tryBite(sim: Sim, k: number) {
    const me = this.me;
    for (const r of sim.racers) {
      if (!r.alive || r.held || r.shieldGrace > 0) continue;
      const d = Math.hypot(r.x - me.mouth.x, r.y - me.mouth.y, r.z - me.mouth.z);
      if (d > (2.1 + me.r0 * 0.75) * k) continue;
      me.snap = 1;
      sim.onCue?.("bite", r.x, r.z);
      if (r.shield > 0) {
        r.shield = 0;
        r.hit(sim, 0, "", 0);
        r.kick(me.F.x * 20, 9, me.F.z * 20);
        sim.fx.sparks(r.x, r.y + 0.5, r.z, 26, 26, [0.6, 0.85, 1]);
        me.stun = 0.75;
        sim.feed("shield", `${r.name} takes a ${me.sp.name} bite on the shield`);
        this.strikeCool = 3;
        this.set("recover");
        return;
      }
      this.held = r;
      r.held = me;
      this.strikeCool = 3.4;
      sim.stats.strikes++;
      sim.stats.bites++;
      this.set("feeding");
      return;
    }
  }
  private feeding(sim: Sim) {
    const me = this.me,
      r = this.held;
    if (!r || !r.alive || r.held !== me) {
      this.held = null;
      this.set("chase");
      return;
    }
    const w = sim.world,
      p = w.at(w.main, this.s + 40, 0);
    if (me.medium !== AIR) this.steer(p.x, p.z, 24);
    me.thrash = Math.min(1, me.thrash + 0.08);
    me.gapeGoal = 0.38 + 0.12 * Math.sin(this.t * 21);
    if (this.t > 1.5) {
      this.held = null;
      r.held = null;
      me.snap = 1;
      if (this.rng.chance(0.55)) {
        me.gulp = 2;
        r.swallow(sim, me);
      } else {
        const a = me.yaw + this.rng.range(-0.9, 0.9);
        r.kick(Math.sin(a) * 27, 17, Math.cos(a) * 27);
        r.hit(sim, 80, `${me.sp.name} hurls`, 2);
      }
      this.set("chase");
    }
  }

  private herd(sim: Sim) {
    const me = this.me,
      w = sim.world,
      f = this.pack.focus;
    if (!f.count) {
      this.lose(sim);
      return;
    }
    const L = w.main.length,
      gap = w.gap(this.s, f.lead);
    // Close whichever side leads away from the hazard branch, so the open line is the bad one.
    for (const r of w.routes)
      if (r.hazard) {
        const g = w.gap(f.lead, r.s0);
        if (g > -20 && g < 260) {
          const b = w.at(r, r.length * 0.4, 0),
            a = w.project(w.main, b.x, b.z);
          this.spot.side = a.lane > 0 ? -1 : 1;
          break;
        }
      }
    const press = 1 - 0.55 * smooth(0.2, 1, Math.sin(sim.time * 0.7 + me.id)),
      lane = this.spot.side * (w.main.half + 4) * press;
    const s = (this.s + clamp(gap, -60, 90) * 0.5 + 34 + L) % L,
      p = w.at(w.main, s, lane);
    const v = clamp(46 + gap * 0.55, 24, this.top(sim) + 9);
    this.steer(p.x, p.z, v, me.sp.burrow && Math.abs(gap) > 200);
    me.weave = 0.8;
    const r = this.nearest(sim, 34);
    if (r) {
      r.hunters += 0.5;
      me.look = r;
      me.gapeGoal = 0.5;
      this.target = r.id;
      const dx = r.x - me.H.x,
        dz = r.z - me.H.z,
        d = Math.hypot(dx, dz) || 1,
        c = (dx * me.F.x + dz * me.F.z) / d;
      if (c > 0.6 && this.strikeCool <= 0 && d < 27 && this.t > 2 && me.medium === GROUND) this.set("strike");
      else this.useAbility(sim, r, d, c);
    }
    this.dodge(sim);
  }

  private intercept(sim: Sim) {
    const me = this.me,
      w = sim.world,
      f = this.pack.focus;
    if (!f.count) {
      this.lose(sim);
      return;
    }
    const gap = w.gap(f.lead, this.spot.s);
    if (!this.arrived) {
      const d = Math.hypot(this.spot.x - me.H.x, this.spot.z - me.H.z);
      this.steer(this.spot.x, this.spot.z, clamp(d * 1.4, 30, 88), d > 26);
      if (d < 24 || gap < 70) this.arrived = sim.time;
      if (this.t > 9) this.set("chase");
      return;
    }
    // Head-on run down the racing line.
    const r = this.nearest(sim, 130);
    const p = w.at(w.main, this.s - 42, 5 * Math.sin(sim.time * 1.8));
    if (r) {
      const q = r.ahead(0.35);
      const d = Math.hypot(r.x - me.H.x, r.z - me.H.z);
      if (d < 62) this.steer(q.x, q.z, 40);
      else this.steer(p.x, p.z, 38);
      me.look = r;
      me.gapeGoal = smooth(80, 30, d);
      this.target = r.id;
      const c = ((r.x - me.H.x) * me.F.x + (r.z - me.H.z) * me.F.z) / (d || 1);
      if (d < 30 && c > 0.75 && this.strikeCool <= 0 && me.medium === GROUND) this.set("strike");
      else this.useAbility(sim, r, d, c);
    } else this.steer(p.x, p.z, 38);
    if (w.gap(this.s, f.tail) > 25 || sim.time - this.arrived > 6) this.set("chase");
  }

  private block(sim: Sim) {
    const me = this.me,
      w = sim.world,
      r = w.routes[this.spot.route],
      f = this.pack.focus;
    if (!f.count) {
      this.lose(sim);
      return;
    }
    if (!this.arrived) {
      const d = Math.hypot(this.spot.x - me.H.x, this.spot.z - me.H.z);
      this.steer(this.spot.x, this.spot.z, clamp(d * 1.5, 24, 86), d > 30);
      if (d < 20) this.arrived = sim.time;
      if (this.t > 8.5) this.set("chase");
      return;
    }
    // Drag the body across the road, stop short of the far edge, rear up and face the field.
    const end = w.at(r, this.spot.s, -this.spot.side * (r.half - 6)),
      d = Math.hypot(end.x - me.H.x, end.z - me.H.z);
    const n = this.nearest(sim, 150);
    if (d > 8 && sim.time - this.arrived < 5) {
      this.steer(end.x, end.z, clamp(d * 1.1, 13, 34));
      me.weave = 0.5;
    } else {
      this.hold();
      me.raiseGoal = me.R * 2.7;
      if (n) {
        me.look = n;
        const q = Math.hypot(n.x - me.H.x, n.z - me.H.z);
        me.gapeGoal = 0.35 + 0.65 * smooth(90, 30, q);
        this.useAbility(sim, n, q, 1);
        if (q < 26 && this.strikeCool <= 0) {
          this.target = n.id;
          me.raiseGoal = 0;
          this.set("strike");
          return;
        }
      }
    }
    const passed = w.gap(this.spot.route ? w.toMain(r, this.spot.s) : this.spot.s, f.tail) > 12;
    if (passed || sim.time - this.arrived > 9.5) this.set("chase");
  }

  private ambush(sim: Sim) {
    const me = this.me,
      w = sim.world,
      r = w.routes[this.spot.route];
    const d = Math.hypot(this.spot.x - me.H.x, this.spot.z - me.H.z);
    me.stealth = 1;
    if (!this.arrived) {
      this.steer(this.spot.x, this.spot.z, clamp(d * 1.3, 14, 84), true);
      me.weave = 0;
      if (d < 13) this.arrived = sim.time;
      if (this.t > 11) this.set("chase");
      return;
    }
    this.hold(true);
    const wait = sim.time - this.arrived;
    if (!this.faced && wait > 0.6) {
      const c = w.at(r, this.spot.s, 0);
      this.faced = me.settle(sim, Math.atan2(c.x - me.H.x, c.z - me.H.z)) || wait > 2.5;
    }
    // Listen through the ground; strike when a racer's arrival matches the breach time.
    for (const q of sim.racers) {
      if (!this.pack.allowed(sim, q) || q.hidden || q.shieldGrace > 0) continue;
      const p = w.at(r, this.spot.s, 0),
        dx = p.x - q.x,
        dz = p.z - q.z,
        dist = Math.hypot(dx, dz);
      if (dist > 95) continue;
      const closing = (dx * q.vx + dz * q.vz) / (dist || 1);
      if (closing < 8) continue;
      const eta = dist / closing;
      if (eta < 0.95 && wait > 0.5) {
        this.target = q.id;
        sim.feed("ambush", `${me.sp.name} ambush at ${sim.placeName(p.x, p.z, this.spot.route)}`);
        if (this.spot.cross) {
          const o = w.at(r, this.spot.s, -this.spot.side * (r.half + 13));
          this.emerge(sim, o.x, o.z);
        } else this.emerge(sim, p.x + dx * 0.05, p.z + dz * 0.05);
        return;
      }
    }
    if (wait > 13) {
      this.pack.checked.set("a" + Math.round(this.spot.s / 60), sim.time);
      this.set("chase");
    }
  }

  // ---------------------------------------------------------------- calm behaviour
  private lose(sim: Sim) {
    this.target = -1;
    // A dead end never chains into another search.
    if (sim.time - this.lastSearch > 14 && this.pack.quiet < 4) {
      this.lastSearch = sim.time;
      const w = sim.world;
      let best = 0,
        m: Memory | null = null;
      for (const q of this.pack.memory)
        if (sim.time - q.seenAt < 14 && q.seenAt > best) {
          best = q.seenAt;
          m = q;
        }
      this.queue = [];
      const add = (x: number, z: number) => {
        const key = Math.round(x / 45) + "," + Math.round(z / 45);
        if (!this.pack.checked.has(key)) this.queue.push({ x, z, key });
      };
      if (m) {
        add(m.x, m.z);
        for (const s of w.shelters) if (Math.abs(w.gap(m.s, s.s)) < 130) add(s.x + Math.cos(s.yaw) * 17, s.z - Math.sin(s.yaw) * 17);
        const a = w.at(w.main, m.s + 60, 0);
        add(a.x, a.z);
        for (const r of w.routes) if (r.hazard && w.gap(r.s0, m.s) > -60 && w.gap(m.s, r.s1) > 0) {
          const b = w.at(r, r.length * 0.5, 0);
          add(b.x, b.z);
        }
      }
      if (this.queue.length) {
        this.queue.length = Math.min(3, this.queue.length);
        this.set("search");
        return;
      }
    }
    this.settle(sim);
  }
  /** Nobody in reach: take height if there is any, otherwise walk the ground slowly. */
  private settle(sim: Sim) {
    if (sim.time - this.lastScan > 16 && this.seekHeight(sim)) return;
    this.set("patrol");
  }
  scout(sim: Sim) {
    if (!this.seekHeight(sim)) return false;
    this.role = "scout";
    this.roleUntil = sim.time + 24;
    return true;
  }
  private seekHeight(sim: Sim) {
    const me = this.me;
    if (me.sp.aquatic) return false;
    let best = 1e9,
      pick: Lookout | null = null;
    for (const l of sim.world.lookouts) {
      if (l.claimed >= 0 || (l.tower && (!me.sp.climb || !l.tower.alive))) continue;
      const d = Math.hypot(l.x - me.H.x, l.z - me.H.z);
      if (d > 330) continue;
      const q = d - (l.tower ? 70 : 0) + Math.max(0, 60 - (sim.time - l.visited)) * 3;
      if (q < best) {
        best = q;
        pick = l;
      }
    }
    if (!pick) return false;
    this.set("climb");
    this.look = pick;
    pick.claimed = me.id;
    this.tower = pick.tower;
    this.lastScan = sim.time;
    return true;
  }

  private patrol(sim: Sim, dt: number) {
    const me = this.me,
      w = sim.world;
    if (this.pack.focus.count && this.pack.focus.conf > 0.3 && this.t > 1) {
      this.roleUntil = 0;
      const n = this.nearest(sim, 150);
      if (n) {
        this.set("chase");
        return;
      }
    }
    if (this.paused > 0) {
      // Stop, lift the head, taste the air.
      this.paused -= dt;
      this.hold();
      me.raiseGoal = me.R * 1.7;
      return;
    }
    me.raiseGoal = 0;
    if (sim.time > this.wander.until || Math.hypot(this.wander.x - me.H.x, this.wander.z - me.H.z) < 15) {
      if (this.t > 3 && this.rng.chance(0.55)) this.paused = this.rng.range(1.3, 2.4);
      const s = this.s + this.patrolDir * this.rng.range(45, 85),
        lane = this.rng.range(-34, 34);
      const p = w.at(w.main, me.sp.aquatic ? sim.clampLagoon((s + w.main.length) % w.main.length) : s, lane);
      if (me.sp.aquatic && Math.abs(w.gap(s, sim.clampLagoon((s + w.main.length) % w.main.length))) > 10) this.patrolDir *= -1;
      this.wander = { x: p.x, z: p.z, until: sim.time + 8 };
    }
    this.steer(this.wander.x, this.wander.z, me.sp.patrol);
    me.weave = 1.25;
    if (this.pingCool <= 0 && me.sp.senses[0] < 150) this.ping(sim, 150);
    if (this.t > 13) this.settle(sim);
  }

  private climb(sim: Sim) {
    const me = this.me,
      l = this.look;
    if (!l || (l.tower && !l.tower.alive)) {
      this.set("patrol");
      this.tower = null;
      return;
    }
    if (l.tower) {
      const c = l.tower;
      if (me.climb) {
        me.vGoal = 17;
        if (!me.climb.perched) me.v += clamp(17 - me.v, -0.6, 0.4);
        else {
          this.set("scan");
          this.look = l;
        }
        if (me.climb && me.climb.time > 16) this.leap(sim);
        return;
      }
      const dx = c.x - me.H.x,
        dz = c.z - me.H.z,
        d = Math.hypot(dx, dz),
        R = c.r + me.R * 1.6;
      // Aim for the tangent so the coil starts without a sharp turn.
      const a = Math.atan2(dx, dz),
        side = Math.sin(a - me.yaw) > 0 ? -1 : 1,
        off = Math.asin(clamp(R / Math.max(d, R), 0, 1)),
        g = a + side * off;
      this.steer(me.H.x + Math.sin(g) * 40, me.H.z + Math.cos(g) * 40, clamp(d * 0.6, 15, 32), d > 120);
      me.weave = 0.4;
      if (d < R + 2.5 && me.medium === GROUND) me.startClimb(c);
      if (this.t > 17) {
        l.visited = sim.time;
        this.set("patrol");
        this.tower = null;
      }
    } else {
      const d = Math.hypot(l.x - me.H.x, l.z - me.H.z);
      this.steer(l.x, l.z, clamp(d * 0.5, 13, 30), d > 170);
      if (d < 11) {
        this.set("scan");
        this.look = l;
      }
      if (this.t > 20) {
        l.visited = sim.time;
        this.set("patrol");
      }
    }
  }
  private scan(sim: Sim) {
    const me = this.me;
    me.vGoal = 0;
    me.drive = "hold";
    me.raiseGoal = me.R * (me.climb ? 2.5 : 3.6);
    if (this.look) this.look.visited = sim.time;
    if (this.pingCool <= 0) this.ping(sim, 230);
    if (this.t > (this.role === "scout" ? 5 : 2.6) && this.pack.focus.conf > 0.42 && this.pack.focus.count) {
      this.leap(sim);
      return;
    }
    if (this.t > 8.5) this.leap(sim);
  }
  /** Leave a vantage: pounce towards the racers when there are any. */
  private leap(sim: Sim) {
    const me = this.me,
      f = this.pack.focus;
    if (this.look) this.look.claimed = -1;
    this.look = null;
    this.tower = null;
    const hot = f.count > 0 && f.conf > 0.25;
    if (me.climb) {
      const p = sim.world.at(sim.world.main, hot ? f.lead + 40 : this.s + 60, 0);
      me.gx = p.x;
      me.gz = p.z;
      const high = me.climb.perched || me.H.y > sim.world.height(me.H.x, me.H.z) + 16;
      me.launch(high ? 0.12 : 0.5, high ? 26 : 22);
      me.drive = "steer";
      me.under = false;
      if (hot) {
        this.set("breach");
        me.drive = "steer";
        return;
      }
    }
    this.set(hot ? "chase" : "patrol");
  }

  private search(sim: Sim) {
    const me = this.me;
    const n = this.nearest(sim, 60);
    if ((n && n.cloak <= 0 && this.t > 1) || (this.t > 5 && this.pack.focus.count && this.pack.focus.conf > 0.4)) {
      this.set("chase");
      return;
    }
    if (this.paused > 0) {
      this.paused -= 1 / 60;
      this.hold();
      me.raiseGoal = me.R * 1.9;
      return;
    }
    me.raiseGoal = 0;
    const q = this.queue[0];
    if (!q || this.t > 11) {
      this.queue = [];
      if (this.rng.chance(0.5) && this.pack.focus.count) this.assign(sim, "ambusher");
      else this.settle(sim);
      return;
    }
    const d = Math.hypot(q.x - me.H.x, q.z - me.H.z);
    this.steer(q.x, q.z, clamp(d, 15, 30));
    me.weave = 1.2;
    if (d < 16) {
      this.pack.checked.set(q.key, sim.time);
      this.queue.shift();
      this.paused = 0.9;
      if (this.pingCool <= 0) this.ping(sim, 130);
    }
  }
  private recover() {
    const me = this.me;
    this.hold();
    me.gapeGoal = 0.35;
    if (me.stun <= 0) this.set("chase");
  }

  // ---------------------------------------------------------------- abilities
  private hasAbility(a: string) {
    return (this.me.abilities as string[]).includes(a);
  }
  private useAbility(sim: Sim, r: Racer, d: number, c: number) {
    if (this.abilityCool > 0 || c < 0.45) return;
    const me = this.me,
      list = me.abilities.filter((a) => (a === "spit" || a === "quills" ? d > 22 && d < 95 : a === "roar" ? d < 42 : a === "surge" ? d < 30 : a === "veil" ? d < 60 : false));
    if (!list.length) return;
    const a = this.rng.pick(list);
    this.abilityCool = this.rng.range(6.5, 10) - sim.difficulty * 0.6;
    if (a === "spit") sim.lob(me, r, "spit", 1);
    else if (a === "quills") sim.lob(me, r, "quills", 6);
    else if (a === "roar") {
      me.gape = 1;
      me.gapeGoal = 1;
      sim.onCue?.("roar", me.H.x, me.H.z, 1.1);
      sim.shock(me.mouth.x, me.mouth.z, 44, "roar", me);
    } else if (a === "surge") sim.shock(me.H.x, me.H.z, 34, "surge", me);
    else if (a === "veil") sim.veil(me);
  }
}
