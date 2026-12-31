import { clamp, damp, lerp, type Rng, sat, segDist, smooth, TAU, wrapA } from "../core/util";
import type { RigSource } from "../creatures/rig";
import { neckPose, type Genome } from "../creatures/species";
import { HALF } from "../world/data";
import type { Level, Obst, Tremor } from "../world/level";
import { crush, fell } from "./destruction";
import type { Emit } from "./events";
import { BODY, Mover, type CoilSite } from "./mover";
import type { Arc, Pack } from "./pack";
import type { Sim } from "./sim";
import type { Vehicle } from "./vehicle";

export type Act = "patrol" | "perch" | "investigate" | "search" | "stalk" | "hunt" | "block" | "ambush" | "strike" | "retreat";
export type Style = "breach" | "lunge" | "drop" | "ram" | "quake" | "cage" | "fire" | "vacuum";
export const ACT_LABEL: Record<Act, string> = {
  patrol: "Patrolling",
  perch: "Coiled, watching",
  investigate: "Investigating a sound",
  search: "Searching",
  stalk: "Stalking",
  hunt: "Hunting",
  block: "Closing the ring",
  ambush: "Lying in ambush",
  strike: "Striking",
  retreat: "Withdrawing",
};
export const STYLE_LABEL: Record<Style, string> = { breach: "Burrow strike", lunge: "Lunge", drop: "Drop attack", ram: "Demolition ram", quake: "Quake slam", cage: "Constricting", fire: "Breathing fire", vacuum: "Vacuum" };

export interface Track {
  id: number;
  /** 0 unaware, 0.4 suspicious, 1 certain */
  aware: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Level time of the last real sensation. */
  t: number;
  conf: number;
  src: "sight" | "sound" | "seismic" | "pack" | "echo" | "ruts";
  seen: boolean;
}
/** The one vehicle it has committed to. */
export interface Lock {
  id: number;
  since: number;
  /** Last time any sense, its own or a pack mate's, confirmed the prey. */
  felt: number;
}
interface Plan {
  style: Style;
  tries: number;
  max: number;
}
interface Stim {
  x: number;
  z: number;
  loud: number;
  t: number;
  kind: string;
}

const near: Obst[] = [];
const tmp = [0, 0, 0, 0, 0, 0];

export class Leviathan extends Mover implements RigSource {
  readonly pack: Pack;
  private sim: Sim;
  // pose inputs
  gape = 0.1;
  clench = 0;
  spin = 0;
  threat = 0;
  gazeYaw = 0;
  gazePitch = 0;
  reach = 0;
  raise = 0;
  flare = 0;
  heat = 0;
  twist = 0;
  cloak = 0;
  tuck = 0;
  lights = 1;
  bulges: number[] = [];
  charge = 0;
  /** Suction and flame strength, for effects. */
  suck = 0;
  blaze = 0;
  private want = { gape: 0.08, raise: 0, flare: 0.08, heat: 0.05, lights: 1, cloak: 0, twist: 0, threat: 0.1, reach: 0, suck: 0, blaze: 0 };
  private look: { x: number; y: number; z: number } | null = null;
  private scan = 0;
  // senses and mind
  tracks = new Map<number, Track>();
  lock: Lock | null = null;
  plan: Plan | null = null;
  /** Approaches that have just failed against this prey. */
  private spent = new Set<Style>();
  stim: Stim | null = null;
  act: Act = "patrol";
  actT = 0;
  phase = 0;
  phaseT = 0;
  cool = 2;
  stun = 0;
  relax = 0;
  scores: { act: Act; v: number }[] = [];
  coil: CoilSite | null = null;
  arc: Arc | null = null;
  /** True while drivers can see an attack coming. */
  telling = false;
  private side = 1;
  private aim = { x: 0, z: 0 };
  private drift = { x: 0, z: 0 };
  private biting = false;
  private biteT = 0;
  private snapT = 0;
  private struck = false;
  private dealt = 0;
  private closest = 99;
  private windup = 0;
  private flight = 0.8;
  private guess = -1;
  private omen: Tremor | null = null;
  private senseT: number;
  private thinkT: number;
  private bodyT = 0;
  private shareT = 0;
  private echoT = 6;
  private jamT = 9;
  private perchCool = 8;
  private heard = 0;
  private lure = -1;
  private patience = 0;
  /** Fighting from its place in the ring: it must not move. */
  private rooted = false;

  constructor(id: number, genome: Genome, level: Level, pack: Pack, sim: Sim, emit: Emit, x: number, z: number, rng: Rng) {
    super(id, genome, level, emit, x, z, rng);
    this.pack = pack;
    this.sim = sim;
    this.senseT = rng.range(0, 0.1);
    this.thinkT = rng.range(0, 0.25);
    this.cool = rng.range(1, 4);
    this.perchCool = rng.range(3, 24);
    this.enter("patrol");
  }
  protected mates() {
    return this.pack.members;
  }
  /** Vehicle it is committed to, or -1. */
  get target() {
    return this.lock?.id ?? -1;
  }
  has(a: string) {
    return (this.genome.abilities as string[]).includes(a);
  }
  /** Eye height above the head's base position, including a raised neck. */
  eyeY() {
    return this.y + this.R * (0.4 + 3.3 * this.raise);
  }
  fovNow() {
    return this.genome.fov * this.pack.diff.fov;
  }
  sightNow() {
    return this.sp.sight * this.pack.diff.sight * this.sim.director.senses() * (this.act === "perch" ? 1.35 : 1);
  }
  hearingNow() {
    return this.genome.hearing * this.pack.diff.hearing * this.sim.director.senses();
  }
  /** Current gaze heading in the ground plane. */
  gaze() {
    return Math.atan2(this.dx, this.dz) + this.gazeYaw;
  }
  range(t: { x: number; z: number }) {
    return Math.hypot(t.x - this.x, t.z - this.z);
  }
  /** Where the jaws are once the neck's rise and swing are taken into account, and which way they point. */
  mouth() {
    const p = neckPose(this.raise, this.gazeYaw, this.R),
      h = Math.hypot(this.dx, this.dz) || 1,
      fx = this.dx / h,
      fz = this.dz / h,
      a = this.gaze(),
      free = this.raise > 0.05 || Math.abs(this.gazeYaw) > 0.1,
      dy = free ? Math.sin(this.gazePitch) + this.dy * (1 - sat(this.raise * 1.15)) : this.dy,
      c = Math.sqrt(Math.max(0.05, 1 - dy * dy)),
      k = this.R * 1.5;
    const dx = Math.sin(a) * c,
      dz = Math.cos(a) * c;
    return { x: this.x - fx * p.back + fz * p.side + dx * k, y: this.y + p.up + dy * k, z: this.z - fz * p.back - fx * p.side + dz * k, dx, dy, dz };
  }
  /** One line for the interface: what it is doing and how far through the plan it is. */
  describe() {
    if (this.stun > 0) return "Stunned";
    const p = this.plan;
    if (this.act === "strike" && p) {
      const n = p.max > 1 ? `, try ${p.tries + 1} of ${p.max}` : "";
      if (p.style === "breach" && this.phase === 0) return (this.under ? "Tracking vibrations" : "Going under") + n;
      if (p.style === "fire" && this.phase === 1) return "Building pressure" + n;
      return STYLE_LABEL[p.style] + n;
    }
    if (this.act === "block" && this.phase === 2) return "Holding the ring";
    const a = ACT_LABEL[this.act];
    return this.under ? (this.wet ? "Submerged, " : "Underground, ") + a.toLowerCase() : a;
  }

  // ---------------------------------------------------------------- main step
  step(dt: number, vehicles: Vehicle[]) {
    this.actT += dt;
    this.phaseT += dt;
    this.cool -= dt;
    this.perchCool -= dt;
    this.echoT -= dt;
    this.jamT -= dt;
    this.snapT -= dt;
    this.biteT = Math.max(0, this.biteT - dt);
    this.relax = Math.max(0, this.relax - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.senseT -= dt;
    this.thinkT -= dt;
    if (this.senseT <= 0) {
      const el = 0.1 - this.senseT;
      this.senseT = 0.1;
      if (this.stun <= 0) this.sense(el, vehicles);
    }
    if (this.thinkT <= 0) {
      this.thinkT = 0.2;
      if (this.stun <= 0) this.think();
    }
    const w = this.want;
    w.gape = 0.06 + 0.05 * this.threat;
    w.raise = 0;
    w.flare = 0.06 + 0.25 * this.threat;
    w.heat = 0.06 + 0.4 * this.threat;
    w.lights = 1;
    w.cloak = 0;
    w.twist = 0;
    w.reach = 0;
    w.suck = 0;
    w.blaze = 0;
    w.threat = this.act === "strike" ? 1 : this.act === "hunt" || this.act === "block" ? 0.8 : this.act === "search" ? 0.45 : this.act === "investigate" ? 0.3 : 0.08;
    this.look = null;
    this.scan = 0;
    this.telling = false;
    if (this.stun > 0) {
      w.lights = Math.random() < 0.3 ? 0.8 : 0;
      w.heat = 0.9 * Math.random();
      w.threat = 0;
      w.gape = 0.2;
      this.charge = 0;
      if (!this.rail) this.goal = null;
      this.speed = damp(this.speed, 0, this.rail ? 0.4 : 4, dt);
    } else this.run(dt, vehicles);
    if (!this.telling && this.act !== "strike") this.charge = Math.max(0, this.charge - dt * 1.4);
    this.move(dt);
    this.pose(dt);
    this.contacts(dt, vehicles);
  }

  private pose(dt: number) {
    const w = this.want;
    const k = (c: number, t: number, a: number, b: number) => damp(c, t, t > c ? a : b, dt);
    this.gape = this.clench > 0.4 ? damp(this.gape, 0, 26, dt) : k(this.gape, w.gape, 7, 3.5);
    this.clench = Math.max(0, this.clench - dt * 2.4);
    this.raise = k(this.raise, w.raise, 2.6, 2.2);
    this.flare = k(this.flare, w.flare, 6, 1.5);
    this.heat = k(this.heat, w.heat, 4, 1);
    this.lights = k(this.lights, w.lights, 6, 5);
    this.cloak = k(this.cloak, w.cloak, 1.6, 5);
    this.twist = damp(this.twist, w.twist, 1.4, dt);
    this.threat = k(this.threat, w.threat, 4, 0.8);
    this.reach = k(this.reach, w.reach, 12, 5);
    this.suck = k(this.suck, w.suck, 3, 4);
    this.blaze = k(this.blaze, w.blaze, 14, 9);
    if (this.bulges.length) {
      for (let i = 0; i < this.bulges.length; i++) this.bulges[i] += dt * 11;
      if (this.bulges[0] > this.genome.segs + 4) this.bulges.shift();
    }
    const g = this.level.groundAt(this.x, this.z);
    const free = this.y > g + this.R * 1.9 || this.wet;
    this.tuck = damp(this.tuck, this.under || free ? 1 : 0, 5, dt);
    this.spin += dt * (1.2 + this.speed * 0.12 + 7 * this.gape * this.threat + (this.under && this.sp.burrow > 0.8 ? 7 : 0) + 7 * this.suck);
    // gaze: hold the prey, sweep, or rest
    let gy = 0,
      gp = 0;
    if (this.look) {
      const yaw = Math.atan2(this.look.x - this.x, this.look.z - this.z),
        d = Math.hypot(this.look.x - this.x, this.look.z - this.z);
      gy = clamp(wrapA(yaw - Math.atan2(this.dx, this.dz)), -1.15, 1.15);
      gp = clamp(Math.atan2(this.look.y - this.eyeY(), d), -0.85, 0.5);
    } else if (this.scan > 0) {
      const t = this.level.time * 0.75 + this.genome.phase;
      gy = Math.sin(t) * this.scan + 0.2 * Math.sin(t * 2.3);
      gp = -0.16 + 0.1 * Math.sin(t * 1.4);
    } else gy = 0.1 * Math.sin(this.level.time * 0.6 + this.genome.phase);
    const quick = this.blaze > 0.1 || this.suck > 0.5 ? 10 : this.look ? 4 : 2.2;
    this.gazeYaw = damp(this.gazeYaw, gy, quick, dt);
    this.gazePitch = damp(this.gazePitch, gp, Math.max(4, quick), dt);
  }
  /** Something has gone down the throat: send a bulge along the body. */
  swallow(big: boolean) {
    this.bulges.push(-1);
    if (big) this.clench = 0.9;
  }
  /** Continuous damage counts as a successful strike once there is enough of it. */
  credit(v: Vehicle, dt: number) {
    if (this.dealt < 0.3 && this.dealt + dt >= 0.3) {
      this.struck = true;
      v.stats.hits++;
    }
    this.dealt += dt;
  }

  // ---------------------------------------------------------------- perception
  /**
   * Vision is a cone with occlusion, concealment and an awareness meter;
   * hearing gives rough positions; buried creatures feel turning wheels.
   * Nothing here reads a vehicle's position without passing one of those gates.
   */
  private sense(dt: number, vehicles: Vehicle[]) {
    const L = this.level,
      D = this.pack.diff,
      H = this.pack.habits,
      now = L.time;
    const gaze = this.gaze(),
      half0 = (this.fovNow() * Math.PI) / 360,
      range0 = this.sightNow(),
      ey = this.eyeY();
    const thermal = this.has("thermal"),
      seismic = this.has("seismic"),
      blind = this.under,
      feel = 0.85 + 0.2 * D.coordination;
    const dark = L.spec.mood === "night" ? 0.72 : L.spec.mood === "storm" ? 0.85 : L.spec.mood === "dusk" ? 0.9 : 1;
    for (const t of this.tracks.values()) {
      t.seen = false;
      const held = this.lock?.id === t.id;
      if (now - t.t > 0.6) {
        t.conf = Math.max(held ? 0.35 : 0, t.conf - dt / (D.memory * (1 + 0.4 * H.hide) * (held ? 1.6 : 1)));
        if (!held) t.aware = Math.max(0, t.aware - dt / (D.memory * 1.15));
      }
      if (t.aware <= 0) this.tracks.delete(t.id);
    }
    for (const v of vehicles) {
      if (!v.alive || v.guard > 1) continue;
      const held = this.lock?.id === v.id,
        dx = v.x - this.x,
        dz = v.z - this.z,
        d = Math.hypot(dx, dz);
      let hit = 0;
      // a creature that has chosen its prey keeps its head turned to it and picks it out further away
      const range = range0 * (held ? 1.2 : 1),
        half = half0 * (held ? 1.3 : 1);
      if (!blind && d < range * 1.05) {
        const off = Math.abs(wrapA(Math.atan2(dx, dz) - gaze));
        // Only point-blank contact ignores the cone.
        if (off < half || d < this.R * 3) {
          const clear = L.los(this.x, ey, this.z, v.x, v.y + 1.1, v.z, thermal);
          const hide = clamp(v.conceal * (1 - 0.45 * H.hide), 0, 0.97) * (v.speed > 5 ? 0.45 : 1);
          const show = (0.42 + 0.5 * sat(v.speed / 9)) * (v.lights ? 1 : 0.72) * (v.cloakT > 0 ? 0.16 : 1) * (1 - hide) * (v.lights ? 1 : dark);
          hit = clear * show * (0.35 + 1.5 * (1 - d / (range * 1.05))) * (off < half * 0.55 ? 1.2 : 0.75);
        }
      }
      // Vibration: turning wheels carry through the ground. Locked prey is followed much further.
      const reach = (held && blind ? 135 : seismic ? 62 : blind ? 36 : 0) * feel;
      const shake = d < reach && v.speed > 1.6 && !v.air ? (held && blind ? 0.55 + 0.45 * (1 - d / reach) : 1 - d / reach) * sat(v.speed / 10) : 0;
      let t = this.tracks.get(v.id);
      if (hit > 0.05 || shake > 0.05) {
        if (!t) {
          t = { id: v.id, aware: 0, x: v.x, z: v.z, vx: 0, vz: 0, t: now, conf: 0, src: "sight", seen: false };
          this.tracks.set(v.id, t);
        }
        t.aware = Math.min(1.25, t.aware + ((hit * 1.5 + shake * 0.9) * dt) / D.reaction + (t.aware > 0.95 ? dt : 0));
        if (t.aware > 0.4) {
          const seen = hit > 0.05,
            blur = seen ? 0 : held ? 1.8 * (1 - D.lead) : 5 * (1 - shake);
          t.x = v.x + (blur ? this.rng.range(-blur, blur) : 0);
          t.z = v.z + (blur ? this.rng.range(-blur, blur) : 0);
          t.vx = v.vx;
          t.vz = v.vz;
          t.t = now;
          t.conf = Math.max(t.conf, seen ? 1 : held ? 0.92 : 0.55 + 0.3 * shake);
          t.src = seen ? "sight" : "seismic";
          t.seen = seen;
        }
      } else if (t && t.aware > 0.6 && now - t.t > 1.1 && now - t.t < 1.1 + dt * 1.5) {
        // Just lost: hand the last known position to the pack's belief map and note how it got away.
        this.pack.belief.deposit(t.x + t.vx * 1.5, t.z + t.vz * 1.5, 1);
        if (v.conceal > 0.4) this.pack.habit("hide", 0.12);
        if (blind && v.speed < 1.6) this.pack.habit("freeze", 0.12);
        if (L.smokes.some((s) => s.until > now && Math.hypot(s.x - v.x, s.z - v.z) < s.r + 6)) this.pack.habit("smoke", 0.16);
      }
    }
    // hearing
    const hear = this.hearingNow() * (this.under ? 1.15 : 1);
    for (const v of vehicles) {
      if (!v.alive || v.noise <= 0 || v.guard > 1) continue;
      const d = Math.hypot(v.x - this.x, v.z - this.z);
      if (d < v.noise * hear) this.hear(v.x, v.z, 1 - d / (v.noise * hear), v.id, "engine", dt * 2.4, v);
    }
    for (const n of L.noises) {
      if (n.t <= this.heard || n.src === -2) continue;
      const d = Math.hypot(n.x - this.x, n.z - this.z),
        r = n.power * hear;
      if (d < r) {
        const v = n.src >= 0 ? vehicles.find((q) => q.id === n.src) : undefined;
        if (n.kind === "decoy" && (this.lock || this.rng.next() < H.decoy)) continue;
        this.hear(n.x, n.z, 1 - d / r, n.kind === "decoy" ? -1 : n.src, n.kind, n.kind === "sonar" ? 0.55 : 0.4, n.kind === "decoy" ? undefined : v);
      }
    }
    if (L.noises.length) this.heard = L.noises[L.noises.length - 1].t;

    // active echo finds parked vehicles, unless they are under cover
    if (this.has("echo") && this.echoT <= 0 && this.act !== "strike" && this.act !== "block") {
      this.echoT = 15 - 5 * H.freeze;
      this.emit({ k: "echo", x: this.x, y: this.y, z: this.z, r: 58, lev: this.id });
      for (const v of vehicles) if (v.alive && Math.hypot(v.x - this.x, v.z - this.z) < 58 && v.conceal < 0.5) this.note(v, 0.85, 0.7, "echo");
    }
    if (!blind) {
      // looking at a place and not seeing prey there empties that part of the belief map
      for (let k = -3; k <= 3; k++) {
        const a = gaze + (k / 3) * half0 * 0.92;
        for (let d = 7; d < range0 * 0.85; d += 10) {
          const x = this.x + Math.sin(a) * d,
            z = this.z + Math.cos(a) * d;
          if (Math.abs(x) > HALF || Math.abs(z) > HALF) break;
          const c = L.nav.idx(x, z);
          if (L.nav.top[c] > ey + (L.nav.hgt[c] + 1 - ey) * 0.5 + 2) break;
          this.pack.belief.clear(x, z, 1 - 0.55 * dt * 5);
        }
      }
    }
    // tell the others
    this.shareT -= dt;
    if (this.shareT <= 0) {
      this.shareT = lerp(2, 0.6, D.coordination);
      const reach = this.has("call") ? 999 : 90 + 90 * D.coordination;
      for (const t of this.tracks.values()) {
        if (t.src === "pack" || t.aware < 0.8 || now - t.t > 1.5) continue;
        for (const m of this.pack.members) {
          if (m === this || this.range(m) > reach) continue;
          const o = m.tracks.get(t.id);
          if (!o || o.t < t.t - 1) m.tracks.set(t.id, { ...t, src: "pack", seen: false, conf: Math.max(o?.conf ?? 0, 0.72), aware: Math.max(o?.aware ?? 0, 0.82) });
        }
      }
    }
  }
  private note(v: Vehicle, aware: number, conf: number, src: Track["src"]) {
    const t = this.tracks.get(v.id);
    if (t) {
      t.aware = Math.max(t.aware, aware);
      t.conf = Math.max(t.conf, conf);
      t.x = v.x;
      t.z = v.z;
      t.t = this.level.time;
      t.src = src;
    } else this.tracks.set(v.id, { id: v.id, aware, x: v.x, z: v.z, vx: v.vx, vz: v.vz, t: this.level.time, conf, src, seen: false });
  }
  private hear(x: number, z: number, loud: number, id: number, kind: string, gain: number, v?: Vehicle) {
    const err = (1 - loud) * 17 + 3;
    const ex = x + this.rng.range(-err, err),
      ez = z + this.rng.range(-err, err);
    if (!this.stim || loud + 0.1 > this.stim.loud || this.level.time - this.stim.t > 4) this.stim = { x: ex, z: ez, loud, t: this.level.time, kind };
    if (id < 0 || !v) return;
    let t = this.tracks.get(id);
    if (!t) {
      t = { id, aware: 0, x: ex, z: ez, vx: 0, vz: 0, t: this.level.time, conf: 0.2, src: "sound", seen: false };
      this.tracks.set(id, t);
    }
    // Sound alone makes it suspicious and points it roughly the right way; it never confirms.
    t.aware = Math.max(t.aware, Math.min(0.78, t.aware + gain * loud));
    if ((t.src !== "sight" && t.src !== "seismic") || this.level.time - t.t > 0.8) {
      t.x = ex;
      t.z = ez;
      t.vx = v.vx * 0.6;
      t.vz = v.vz * 0.6;
      t.t = this.level.time;
      t.src = "sound";
      t.conf = Math.max(t.conf * 0.98, 0.35 + 0.25 * loud);
    }
  }
  /** Pick up the wheel ruts of lost prey. Each one within reach of the head leads on to the next. */
  private sniff(t: Track) {
    const c = this.sim.runners[t.id]?.v.ruts;
    if (!c) return;
    for (let i = c.length - 1; i > 0; i--) {
      const q = c[i];
      if (q.t < t.t - 0.4) return;
      if (Math.hypot(q.x - this.x, q.z - this.z) > 19) continue;
      const p = c[i - 1],
        s = 1 / Math.max(0.12, q.t - p.t);
      t.x = q.x;
      t.z = q.z;
      t.vx = clamp((q.x - p.x) * s, -24, 24);
      t.vz = clamp((q.z - p.z) * s, -24, 24);
      t.t = Math.max(t.t, q.t);
      t.src = "ruts";
      if (this.lock?.id === t.id) this.lock.felt = this.level.time;
      return;
    }
  }
  /** Where the prey should be `ahead` seconds from now, going only by memory. */
  foresee(t: Track, ahead: number) {
    const D = this.pack.diff,
      age = this.level.time - t.t,
      // feeling the wheels turn gives a far better read on speed than a glimpse does
      skill = t.src === "seismic" && this.under ? 0.78 + 0.22 * D.lead : D.lead;
    const k = (Math.min(age, 2.2) * 0.85 + ahead) * skill,
      e = (1 - skill) * 5;
    return { x: clamp(t.x + t.vx * k + this.drift.x * e, -203, 203), z: clamp(t.z + t.vz * k + this.drift.z * e, -203, 203) };
  }
  private best(): Track | null {
    let b: Track | null = null,
      s = 0.3;
    for (const t of this.tracks.values()) {
      const v = (t.aware * (0.3 + 0.7 * t.conf) * Math.exp(-(this.level.time - t.t) / this.pack.diff.memory) * this.sim.focusOf(t.id)) / (1 + this.range(t) / 70);
      if (v > s) {
        s = v;
        b = t;
      }
    }
    return b;
  }

  // ---------------------------------------------------------------- commitment
  private lockOn(id: number) {
    if (this.lock?.id === id) return;
    this.lock = { id, since: this.level.time, felt: this.level.time };
    this.spent.clear();
    this.guess = -1;
    this.thinkT = Math.min(this.thinkT, 0.05);
  }
  /** The squad has settled on a prey: take it on, along with the freshest sighting of it. */
  join(id: number, t: Track) {
    const mine = this.tracks.get(id);
    if (mine !== t) {
      if (!mine || mine.t < t.t - 0.3) this.tracks.set(id, { ...t, src: "pack", seen: false, aware: Math.max(mine?.aware ?? 0, 0.95), conf: Math.max(mine?.conf ?? 0, 0.8) });
      else mine.aware = Math.max(mine.aware, 0.9);
    }
    if (this.lock?.id === id) {
      this.lock.felt = Math.max(this.lock.felt, t.t);
      return;
    }
    if (this.act === "strike" && this.lock && this.phase > 0) return; // finish what it started
    this.lockOn(id);
  }
  /**
   * One prey at a time. It lets go only when the prey is gone, or when nothing
   * has confirmed it for `grip` seconds, never because somebody else drove past.
   */
  private holdLock() {
    const k = this.lock,
      now = this.level.time;
    if (k) {
      const v = this.sim.runners[k.id].v,
        t = this.tracks.get(k.id);
      if (t) k.felt = Math.max(k.felt, t.t);
      const gone = !v.alive || v.level !== this.level.spec.id || v.finished >= 0;
      if (gone || !t || now - k.felt > this.pack.diff.grip) {
        if (gone) this.tracks.delete(k.id);
        this.lock = null;
        this.spent.clear();
      }
    }
    if (!this.lock && this.relax <= 0) {
      const t = this.best();
      if (t && t.aware >= 0.8) this.lockOn(t.id);
    }
  }

  // ---------------------------------------------------------------- decisions
  /** Multiplicative utility scoring: any zero consideration vetoes the behaviour outright. */
  private think() {
    const now = this.level.time,
      D = this.pack.diff,
      g = this.genome;
    this.drift.x = clamp(this.drift.x * 0.8 + this.rng.range(-0.45, 0.45), -1, 1);
    this.drift.z = clamp(this.drift.z * 0.8 + this.rng.range(-0.45, 0.45), -1, 1);
    this.holdLock();
    const t = this.lock ? this.tracks.get(this.lock.id) : undefined,
      role = this.pack.roles.get(this.id),
      calm = !t,
      d = t ? this.range(t) : 999,
      age = t ? now - t.t : 999,
      fresh = t ? sat(1.3 - age / (D.grip * 0.6)) : 0,
      mayStrike = !role || role.id === "striker";
    const S: { act: Act; v: number }[] = [];
    const put = (act: Act, v: number) => S.push({ act, v: v > 0 ? v * (1 + this.rng.gauss() * 0.04) + (act === this.act ? 0.1 : 0) : 0 });
    const s = this.stim,
      others = this.pack.members.filter((m) => m !== this);
    // one creature per noise is plenty
    const claimed = s && others.some((m) => m.act === "investigate" && m.stim && Math.hypot(m.stim.x - s.x, m.stim.z - s.z) < 40 && (this.act !== "investigate" || m.range(s) < this.range(s)));
    put("patrol", calm ? 0.2 + 0.05 * g.curiosity : 0.03);
    put("perch", calm && this.perchCool <= 0 && this.sp.climb >= 0.5 ? 0.5 * g.patience * this.sp.climb : calm && this.act === "perch" ? 0.42 : 0);
    put("investigate", calm && s && now - s.t < 7 ? (0.28 + 0.5 * s.loud) * (0.55 + 0.45 * g.curiosity) * sat(1.3 - (now - s.t) / 7) * (claimed ? 0.15 : 1) : 0);
    put("search", t ? (age > 2.6 ? 0.7 : 0) : 0.3 * sat(this.pack.belief.mass * 1.5) * (0.6 + 0.4 * g.aggression));
    put("stalk", t && mayStrike ? g.patience * sat((d - 24) / 30) * fresh * (this.cool > 0 ? 0.85 : 0.2) : 0);
    put("hunt", t ? fresh * (0.55 + 0.35 * g.aggression) * (age > 2.6 ? 0.6 : 1) : 0);
    put("block", role?.id === "ring" ? 1.05 : 0);
    put("ambush", calm && (this.sp.burrow > 0.5 || this.sp.swim > 0.6 || this.has("cloak")) ? (this.act === "ambush" ? 0.5 : 0.27 * g.patience * (0.7 + 0.6 * this.rng.next())) : 0);
    put("strike", t && mayStrike && this.cool <= 0 && age < 3 && d < 135 ? 1 + 0.25 * g.aggression : 0);
    put("retreat", this.relax > 0 && calm ? 1.4 : 0);
    S.sort((a, b) => b.v - a.v);
    this.scores = S;
    if (this.act === "strike") return;
    if (this.rail && (this.act === "perch" || this.act === "block" || this.act === "ambush")) return;
    if (S[0].act !== this.act) this.enter(S[0].act);
  }
  private enter(a: Act) {
    // leaving a coil always goes through a launch, never a teleport
    if (this.act === "perch" && a !== "strike" && this.phase === 2) {
      const an = this.gaze();
      this.coil = null;
      this.perchCool = 24 + this.rng.range(0, 25);
      this.launch(clamp(this.x + Math.sin(an) * 26, -195, 195), clamp(this.z + Math.cos(an) * 26, -195, 195), false, () => {});
    }
    if (this.act === "ambush") this.dropLure();
    this.biting = false;
    this.omen = null;
    this.depth = 2.5;
    this.act = a;
    this.actT = 0;
    this.setPhase(0);
    this.patience = 0;
    if (a !== "block") this.arc = null;
    if (a === "strike") {
      if (!this.plan) this.plan = this.approach();
      this.reset();
      return;
    }
    this.plan = null;
    if (a !== "perch") this.coil = null;
  }
  private reset() {
    this.struck = false;
    this.dealt = 0;
    this.closest = 99;
    this.windup = 0;
    this.guess = -1;
    this.charge = 0;
    this.rooted = false;
  }
  private setPhase(p: number) {
    this.phase = p;
    this.phaseT = 0;
  }

  /**
   * Choose how to attack from this distance. Approaches that have just failed
   * are all but ruled out, and the rest are weighed by how often they work here.
   */
  private approach(): Plan {
    const t = this.lock && this.tracks.get(this.lock.id),
      D = this.pack.diff,
      opts: { s: Style; v: number }[] = [];
    if (this.spent.size >= 3) this.spent.clear();
    const add = (s: Style, fit: number) => {
      if (fit > 0) opts.push({ s, v: this.pack.style(s) * fit * (this.spent.has(s) ? 0.1 : 1) * (0.85 + this.rng.next() * 0.3) });
    };
    const facing = t ? Math.cos(Math.atan2(t.x - this.x, t.z - this.z) - Math.atan2(this.dx, this.dz)) : -1;
    if (this.coil && t && facing > 0.35) add("drop", 3);
    else if (t) {
      const d = this.range(t),
        close = 1 - smooth(13, 28, d),
        far = smooth(38, 66, d),
        mid = 1 - Math.max(close, far),
        slow = Math.hypot(t.vx, t.vz) < 7;
      add("breach", this.canDeep(t.x, t.z) && this.canDeep(this.x, this.z) ? (0.75 * close + 1.25 * mid + 1.35 * far) * (0.5 + 0.7 * this.sp.burrow) : 0);
      add("lunge", this.clearLine(this.x, this.z, t.x, t.z) ? 1.05 * close + 0.95 * mid + 0.12 * far : 0.2 * close);
      add("cage", this.length > this.rho * TAU * 0.72 ? (0.9 * close + 0.8 * mid) * (slow ? 1.5 : 0.22) : 0);
      if (this.has("quake")) add("quake", 1.15 * close + 0.2 * mid);
      if (this.sp.signature === "fire") add("fire", 1.5 * close + 2.1 * mid + 0.7 * far);
      if (this.sp.signature === "vacuum") add("vacuum", 1.6 * close + 2.1 * mid + 0.6 * far);
      if (this.sp.smash > 0.4 && this.blockingBuilding(t.x, t.z)) add("ram", 1.2 * this.sp.smash);
    }
    opts.sort((a, b) => b.v - a.v);
    const style = opts.length ? opts[0].s : "lunge";
    const max = style === "breach" ? 2 + this.rng.int(0, D.persist) : style === "lunge" || style === "fire" || style === "vacuum" ? 2 : 1;
    return { style, tries: 0, max };
  }
  /**
   * End of one attempt. A miss is followed by another go the same way until the
   * tries run out; then that approach is set aside and a different one is chosen.
   */
  private conclude() {
    const p = this.plan;
    if (!p) return this.enter("hunt");
    const hit = this.struck,
      t = this.lock && this.tracks.get(this.lock.id),
      role = this.pack.roles.get(this.id);
    this.pack.learn(p.style, hit);
    if (!hit && this.lock && this.closest < 18) this.sim.runners[this.lock.id].v.stats.evades++;
    p.tries++;
    this.biting = false;
    this.omen = null;
    this.depth = 2.5;
    const keen = t && this.level.time - t.t < 4.5 && (!role || role.id === "striker");
    if (!hit && keen && p.tries < p.max) {
      this.reset();
      this.actT = 0;
      this.setPhase(0);
      return;
    }
    if (hit) this.spent.clear();
    else this.spent.add(p.style);
    this.plan = null;
    this.cool = ((hit ? 2.2 : 0.8) * lerp(1.3, 0.8, sat(this.genome.aggression))) / this.sim.director.pressure;
    this.enter("hunt");
    this.thinkT = 0;
  }
  private blockingBuilding(x: number, z: number) {
    for (const b of this.level.buildings) {
      if (b.collapsed || b.fall) continue;
      if (segDist(b.x, b.z, this.x, this.z, x, z) < Math.max(b.nx, b.nz) * b.cw * 0.5) return b;
    }
    return null;
  }
  private to(x: number, z: number, pace: number, deep: boolean, dt: number) {
    return this.go(clamp(x, -190, 190), clamp(z, -190, 190), pace, deep, dt, this.pack.diff.speed);
  }

  // ---------------------------------------------------------------- behaviours
  private run(dt: number, vehicles: Vehicle[]) {
    const w = this.want,
      L = this.level,
      now = L.time;
    const t = this.lock ? (this.tracks.get(this.lock.id) ?? null) : null;
    const face = (q: Track) => (this.look = { x: q.x, y: L.groundAt(q.x, q.z) + 1, z: q.z });
    switch (this.act) {
      case "patrol": {
        if (this.phase === 0) {
          const p = this.rng.weighted(L.poi, (q) => {
            const d = this.range(q);
            return d < 30 || this.pack.members.some((m) => m !== this && Math.hypot(m.aim.x - q.x, m.aim.z - q.z) < 45) ? 0.01 : q.w / (35 + d);
          });
          this.aim = { x: clamp(p.x + this.rng.range(-14, 14), -192, 192), z: clamp(p.z + this.rng.range(-14, 14), -192, 192) };
          this.side = this.rng.next() < 0.45 * this.sp.burrow + (this.sp.swim > 0.6 ? 0.3 : 0) ? 1 : -1;
          this.setPhase(1);
        } else if (this.phase === 1) {
          w.lights = 0.85;
          const d = this.to(this.aim.x, this.aim.z, 0.62, this.side > 0, dt);
          this.scan = 0.35;
          if (d < this.rho + 4 || this.phaseT > 26) this.setPhase(this.rng.chance(0.6) ? 2 : 0);
        } else {
          if (this.under && !this.rail) this.emerge();
          this.halt();
          w.raise = 0.9;
          this.scan = 0.9;
          if (!this.rail && this.phaseT > 3 + 3 * this.genome.patience) this.setPhase(0);
        }
        break;
      }
      case "perch":
        this.perch(dt, t);
        break;
      case "investigate": {
        const s = this.stim;
        if (!s) return this.enter("patrol");
        if (this.phase === 0) {
          const d = this.to(s.x, s.z, 0.85, this.sp.burrow > 0.6 && this.range(s) > 50, dt);
          this.look = { x: s.x, y: L.groundAt(s.x, s.z) + 1, z: s.z };
          if (d < this.rho + 5) this.setPhase(1);
        } else {
          if (this.under && !this.rail) this.emerge();
          this.halt();
          w.raise = 1;
          this.scan = 1;
          if (this.phaseT > 3.2) {
            if (now - s.t > 1.5) this.stim = null;
            this.enter("search");
          }
        }
        break;
      }
      case "search":
        this.search(dt, t);
        break;
      case "stalk": {
        if (!t) break;
        // keep to the prey's blind side, dark and low
        const h = Math.atan2(t.vx, t.vz),
          p = this.foresee(t, 1.2);
        this.to(p.x - Math.sin(h) * 32, p.z - Math.cos(h) * 32, 1, true, dt);
        w.lights = 0;
        w.threat = 0.35;
        w.cloak = this.has("cloak") ? 0.85 : 0;
        face(t);
        break;
      }
      case "hunt": {
        if (!t) break;
        if (now - t.t > 0.8 && !this.under) this.sniff(t);
        const d = this.range(t),
          p = this.foresee(t, clamp(d / 26, 0.2, 1.6));
        this.to(p.x, p.z, 1.25, d > this.rho * 3.2, dt);
        w.gape = 0.32 + 0.15 * Math.sin(now * 5);
        face(t);
        this.guard(vehicles);
        if (this.has("jam") && this.jamT <= 0 && !this.under && d < 42) {
          this.jamT = 22;
          this.roar(true, vehicles);
        }
        break;
      }
      case "block":
        this.block(dt, t, vehicles);
        break;
      case "ambush": {
        if (this.phase === 0) {
          const p = this.rng.weighted(L.poi, (q) => (this.pack.members.some((m) => m !== this && (m.range(q) < 45 || Math.hypot(m.aim.x - q.x, m.aim.z - q.z) < 45)) ? 0.01 : q.w) / (50 + this.range(q)));
          this.aim = { x: p.x + this.rng.range(-20, 20), z: p.z + this.rng.range(-20, 20) };
          this.setPhase(1);
        } else if (this.phase === 1) {
          w.lights = 0.15;
          const d = this.to(this.aim.x, this.aim.z, 0.75, true, dt);
          if ((d < this.rho + 2 && !this.rail) || this.phaseT > 18) {
            this.setPhase(2);
            if (this.has("lure") && this.under) this.setLure();
          }
        } else {
          this.halt();
          w.lights = 0;
          w.threat = 0;
          w.cloak = this.has("cloak") ? 0.93 : 0;
          w.flare = 0;
          w.gape = 0;
          // anything that wanders close springs the trap
          for (const q of this.tracks.values()) {
            if (this.range(q) > 30 || q.aware < 0.4 || now - q.t > 1) continue;
            q.aware = Math.max(q.aware, 1);
            this.lockOn(q.id);
            this.enter("strike");
            this.patience = 1;
            return;
          }
          if (this.phaseT > 14 + 20 * this.genome.patience) this.enter("patrol");
        }
        break;
      }
      case "strike":
        this.strike(dt, t, vehicles);
        break;
      case "retreat": {
        if (this.phase === 0) {
          let far = L.poi[0];
          for (const p of L.poi) if (this.range(p) > this.range(far)) far = p;
          this.aim = { x: far.x, z: far.z };
          this.setPhase(1);
        }
        w.lights = 0.25;
        this.to(this.aim.x, this.aim.z, 0.95, true, dt);
        if (this.relax <= 0) this.enter("patrol");
        break;
      }
    }
  }
  private perch(dt: number, t: Track | null) {
    const w = this.want,
      L = this.level;
    if (this.phase === 0) {
      const s = this.sites()
        .filter((q) => !this.pack.members.some((m) => m !== this && m.coil?.key === q.key))
        .map((q) => ({ q, d: this.range(q) }))
        .filter((q) => q.d < 170)
        .sort((a, b) => a.d - b.d);
      if (!s.length) {
        this.perchCool = 60;
        return this.enter("patrol");
      }
      this.coil = s[Math.min(s.length - 1, this.rng.int(0, 1))].q;
      this.setPhase(1);
    } else if (this.phase === 1) {
      const c = this.coil!,
        d = this.to(c.x, c.z, 0.85, false, dt);
      if (!this.under && !this.rail && d < c.radius(c.base + 2, 0) + this.rho * 1.7) {
        this.side = this.dx * (c.z - this.z) - this.dz * (c.x - this.x) > 0 ? -1 : 1;
        this.climb(c, this.side, () => this.setPhase(2));
        this.setPhase(1.5);
      }
      if (this.phaseT > 24) this.enter("patrol");
    } else if (this.phase === 2) {
      this.halt();
      this.scan = 1.15;
      w.flare = 0.15 + 0.1 * Math.sin(L.time);
      w.lights = this.has("cloak") ? 0 : 0.9;
      w.cloak = this.has("cloak") ? 0.7 : 0;
      if (t) this.look = { x: t.x, y: L.groundAt(t.x, t.z), z: t.z };
      const c = this.coil!;
      if (c.building >= 0 && this.sp.smash > 0.5 && this.phaseT > 5) {
        // constrict: the tower gives way floor by floor
        w.flare = 1;
        w.heat = 0.8;
        if (this.rng.chance(dt * 7)) {
          const s = this.rng.range(this.length * 0.15, this.length * 0.85);
          this.trail.at(s, tmp);
          crush(L, lerp(tmp[0], c.x, 0.22), tmp[1], lerp(tmp[2], c.z, 0.22), this.R * 1.5, (c.x - tmp[0]) * 0.6, 0, (c.z - tmp[2]) * 0.6, this.emit, 0.8);
        }
        const b = L.buildings[c.building];
        if (b.fall || b.collapsed || b.alive < b.total * 0.4) this.enter("patrol");
      }
      if (this.phaseT > 12 + 16 * this.genome.patience) this.enter("patrol");
    }
  }
  private search(dt: number, t: Track | null) {
    const w = this.want,
      L = this.level;
    // prey it is still committed to: work outward from where it vanished, reading the ground
    if (t && !this.under) {
      const was = t.t;
      this.sniff(t);
      if (t.t > was) return this.enter("hunt");
    }
    if (this.phase === 0) {
      const p = this.pack.belief.peak(this.x, this.z, this.pack.claims(this));
      if (p) this.aim = { x: p.x, z: p.z };
      else if (t && this.actT < 5) this.aim = { x: t.x, z: t.z };
      else {
        this.goal = null;
        if (this.actT > 1 && !t) this.enter("patrol");
        return;
      }
      this.setPhase(1);
    } else if (this.phase === 1) {
      const d = this.to(this.aim.x, this.aim.z, 0.95, false, dt);
      this.scan = 0.75;
      w.raise = 0.32;
      if (d < 17 || this.phaseT > 12) this.setPhase(2);
    } else {
      this.halt();
      w.raise = 1;
      this.scan = 1.1;
      if (this.phaseT < 1.8) return;
      this.pack.belief.clear(this.x, this.z, 0.1);
      // Packs that have learnt drivers hide check buildings the hard way.
      const b = this.sp.smash > 0.6 && this.pack.habits.hide > 0.25 ? L.buildings.find((q) => !q.collapsed && !q.fall && this.range(q) < 36) : undefined;
      if (b && this.rng.chance(0.6)) {
        this.plan = { style: "ram", tries: 0, max: 1 };
        this.act = "strike";
        this.actT = 0;
        this.reset();
        this.aim = { x: b.x, z: b.z };
        this.setPhase(0.5);
      } else this.setPhase(0);
    }
  }
  /** Take a place in the ring: race to the open side, lay the body across it, then hold. */
  private block(dt: number, t: Track | null, vehicles: Vehicle[]) {
    const w = this.want,
      role = this.pack.roles.get(this.id);
    if (this.phase === 0) {
      if (role?.arc) this.arc = role.arc;
      const a = this.arc;
      if (!a) return this.enter("hunt");
      const e = this.ontoRing(a.x, a.z, a.r);
      this.to(e.x, e.z, 1.4, e.dist > this.rho * 4.5, dt);
      w.flare = 0.4;
      if (t) this.look = { x: t.x, y: this.level.groundAt(t.x, t.z) + 1, z: t.z };
      if (e.aim > 0.9 && e.dist < this.rho * 3.4 && !this.rail && !this.under) {
        // sweep from the tangent point to the far end of the stretch it has to bar
        const end = e.s > 0 ? a.a + a.span : a.a;
        let sweep = ((((end - e.q) * e.s) % TAU) + TAU) % TAU;
        if (sweep > (this.length * 1.15) / a.r) sweep = a.span;
        this.ringRail(a.x, a.z, a.r, e.q, e.s * Math.max(sweep, a.span * 0.6), Math.max(20, this.sp.speed[0] * 1.35), () => this.setPhase(2));
        this.setPhase(1);
      } else if (this.phaseT > 11) this.enter("hunt");
    } else if (this.phase === 1) {
      w.flare = 0.7;
      w.gape = 0.4;
      if (!this.rail) this.setPhase(2);
    } else {
      // a wall with teeth
      this.halt();
      w.raise = 0.75;
      w.gape = 0.45 + 0.2 * Math.sin(this.level.time * 3);
      w.flare = 1;
      this.scan = 0.8;
      if (t) this.look = { x: t.x, y: this.level.groundAt(t.x, t.z) + 1, z: t.z };
      this.guard(vehicles);
      const a = this.arc;
      // flame and suction carry across the ring, so these two attack without giving up their place
      if (this.sp.signature && t && this.cool <= 0 && this.phaseT > 0.6 && this.range(t) < 36 && this.sees(t)) {
        this.plan = { style: this.sp.signature, tries: 0, max: 1 };
        this.act = "strike";
        this.actT = 0;
        this.reset();
        this.rooted = true;
        this.setPhase(1);
        return;
      }
      if (!a || !t || Math.hypot(t.x - a.x, t.z - a.z) > a.r + 9 || this.phaseT > 9) {
        this.thinkT = 0;
        this.enter("hunt");
      }
    }
  }
  /** A vehicle within reach of the neck gets bitten, whoever it belongs to. */
  private guard(vehicles: Vehicle[]) {
    if (this.under) return;
    const m = this.mouth();
    let best: Vehicle | null = null,
      bd = this.R * 5.5;
    for (const v of vehicles) {
      if (!v.alive || v.guard > 0 || Math.abs(v.y - this.y) > this.R * 3) continue;
      const d = Math.hypot(v.x - m.x, v.z - m.z);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    if (!best) return;
    this.look = { x: best.x, y: best.y + 0.8, z: best.z };
    this.want.gape = 1;
    this.want.raise = Math.min(this.want.raise, 0.25);
    if (bd < this.R * 2.5 && this.snapT <= 0) {
      this.snapT = 1.4;
      this.biteT = 0.32;
    }
  }

  private setLure() {
    const L = this.level;
    this.lure = 9000 + this.id;
    L.items.push({ id: this.lure, x: this.x, z: this.z, y: L.coverAt(this.x, this.z), kind: "cell", taken: false, respawn: 0, bait: this.id });
  }
  private dropLure() {
    if (this.lure < 0) return;
    const L = this.level,
      i = L.items.findIndex((q) => q.id === this.lure);
    if (i >= 0) L.items.splice(i, 1);
    this.lure = -1;
  }
  private roar(jam: boolean, vehicles: Vehicle[]) {
    this.emit({ k: "roar", x: this.x, y: this.eyeY(), z: this.z, lev: this.id, jam });
    this.level.emitNoise(this.x, this.z, 70, -2, "blast");
    if (jam) for (const v of vehicles) if (v.alive && Math.hypot(v.x - this.x, v.z - this.z) < 48) v.jamT = 5;
  }
  /** Seconds of warning before an attack lands. Surprise attacks from hiding give less. */
  private tell() {
    return (this.pack.diff.telegraph / (0.75 + 0.25 * this.sim.director.pressure)) * (this.patience ? 0.62 : 1);
  }
  /** Ground trembling over the strike point. It follows the prey until the strike is committed. */
  private warn(x: number, z: number, fixed: boolean, left: number) {
    const L = this.level;
    if (!this.omen || !L.tremors.includes(this.omen)) {
      this.omen = { x, z, r: this.R * 2.4, t0: L.time, until: L.time + 2, lev: this.id, fixed };
      L.tremors.push(this.omen);
    }
    const o = this.omen;
    o.x = x;
    o.z = z;
    if (fixed && !o.fixed) o.t0 = L.time;
    o.fixed = fixed;
    o.until = L.time + left;
  }

  // ---------------------------------------------------------------- strikes
  private strike(dt: number, t: Track | null, vehicles: Vehicle[]) {
    const w = this.want,
      L = this.level,
      R = this.R,
      p = this.plan,
      now = L.time;
    if (!p) return this.enter("hunt");
    const prey = vehicles.find((v) => v.id === this.target && v.alive);
    if (prey) this.closest = Math.min(this.closest, this.range(prey));
    const planned = p.style === "ram" && this.phase > 0; // ramming a hiding place needs no visible prey
    if (this.actT > 34 || (!this.lock && !planned && this.phase < 1.5 && !this.rail)) return this.conclude();
    const T = this.tell(),
      eye = t ? { x: t.x, y: L.groundAt(t.x, t.z) + 0.9, z: t.z } : null;
    if (this.phase < 1.5) this.look = eye;
    this.telling = this.phase === 1 || (this.omen?.fixed ?? false);
    /** Every surface attack has to come up first. */
    const buried = () => {
      if (!this.under) return !!this.rail;
      if (!this.rail) this.emerge();
      return true;
    };

    switch (p.style) {
      case "breach": {
        if (this.phase !== 0) {
          w.gape = this.phaseT < this.flight + 0.35 ? 1 : 0.25;
          w.flare = 1;
          w.heat = 1;
          w.reach = this.phaseT < this.flight + 0.25 ? 1 : 0;
          w.twist = this.sp.id === "titan" || this.sp.id === "lamprey" ? 0.026 : 0.01;
          if (this.phaseT > this.flight + 0.1) this.telling = false;
          return;
        }
        if (this.rail) return;
        if (!t) return this.conclude();
        if (!this.under) return this.dive();
        // Shadow the prey from below, steering by the tremor of its wheels.
        this.depth = 4.8;
        const age = now - t.t,
          d = this.range(t),
          q = this.foresee(t, 0.25 + clamp(d / 45, 0, 0.8)),
          left = this.to(q.x, q.z, 1.45, true, dt);
        if (age > 1) {
          // The wheels have stopped. Trust the last tremor, or go up and look?
          if (this.guess < 0) this.guess = this.rng.chance(0.22 + 0.6 * this.pack.habits.freeze + 0.12 * this.pack.diff.coordination) ? 1 : 0;
          if (this.guess === 0 && age > 2.4) {
            this.plan = null;
            this.cool = 0.4;
            return this.enter("hunt");
          }
        } else this.guess = -1;
        const lined = left < this.rho * 2.8 && (age < 1 || this.guess === 1);
        this.windup = lined ? Math.min(1, this.windup + dt / T) : Math.max(0, this.windup - dt * 0.4);
        if (this.windup > 0.1) this.warn(q.x, q.z, false, 0.5);
        if (this.windup < 1 || this.y > L.coverAt(this.x, this.z) - R * 2.4) return;
        const a = this.foresee(t, this.flight),
          e = this.eruption(a.x, a.z, this.rng.range(0.2, 1.4));
        if (!e) return;
        // Committed. From here the strike point is fixed, which is what makes it dodgeable.
        const v0 = Math.max(15, this.speed);
        this.flight = clamp(e.surface / ((v0 + 31) / 2), 0.45, 1.3);
        this.warn(a.x, a.z, true, this.flight + 0.35);
        this.follow(
          e.pts,
          (u) => {
            const s = u * e.len;
            return s < e.surface ? lerp(v0, 31, smooth(0, e.surface, s)) : s < e.apex ? lerp(31, 20, smooth(e.surface, e.apex, s)) : lerp(20, 29, smooth(e.apex, e.len, s));
          },
          () => this.conclude(),
          [
            { u: Math.max(0, e.surface - R * 2.5) / e.len, fn: () => (this.biting = true) },
            { u: Math.min(1, (e.apex + R * 2) / e.len), fn: () => (this.biting = false) },
          ],
        );
        this.setPhase(1.6);
        return;
      }
      case "ram":
      case "lunge": {
        if (this.phase === 0) {
          if (!t) return this.conclude();
          if (buried()) return;
          const d = this.to(t.x, t.z, 1.35, false, dt);
          w.gape = 0.45;
          const off = Math.abs(wrapA(Math.atan2(t.x - this.x, t.z - this.z) - Math.atan2(this.dx, this.dz)));
          if (d < this.rho * 2.1 && off < 0.65) this.setPhase(1);
          if (p.style === "ram") {
            const b = this.blockingBuilding(t.x, t.z);
            if (b) {
              this.aim = { x: b.x, z: b.z };
              this.setPhase(0.5);
            }
          }
          if (this.phaseT > 7) return this.conclude();
        } else if (this.phase === 0.5) {
          // line up on the building first
          if (buried()) return;
          const d = this.to(this.aim.x, this.aim.z, 1.2, false, dt),
            off = Math.abs(wrapA(Math.atan2(this.aim.x - this.x, this.aim.z - this.z) - Math.atan2(this.dx, this.dz)));
          if (off < 0.55 && d < 38) this.setPhase(1);
          if (this.phaseT > 6) return this.conclude();
        } else if (this.phase === 1) {
          if (this.phaseT < dt * 1.5) this.roar(false, vehicles);
          if (buried()) return;
          this.halt();
          w.raise = 0.8;
          w.gape = 1;
          w.flare = 1;
          w.heat = 1;
          if (p.style === "ram") this.look = { x: this.aim.x, y: this.y, z: this.aim.z };
          if (this.phaseT > T * 0.8) {
            if (p.style === "lunge") {
              if (!t) return this.conclude();
              this.aim = this.foresee(t, 0.15 + this.range(t) / 34);
            }
            this.pounce(p.style === "ram");
          }
        } else {
          w.gape = 1;
          w.flare = 0.9;
          w.heat = 0.9;
          w.reach = this.phaseT > 0.25 && this.phaseT < 0.9 ? 1 : 0;
        }
        return;
      }
      case "drop": {
        w.gape = 1;
        w.flare = 1;
        w.heat = 1;
        if (this.phase === 0) {
          if (!t) return this.conclude();
          this.telling = true;
          if (this.phaseT > T * 0.7) {
            const q = this.foresee(t, 0.9);
            this.coil = null;
            this.perchCool = 30;
            this.launch(q.x, q.z, true, () => this.conclude());
            this.setPhase(2);
          }
        }
        return;
      }
      case "quake": {
        if (this.phase === 0) {
          if (!t) return this.conclude();
          if (buried()) return;
          const d = this.to(t.x, t.z, 1.25, false, dt);
          if (d < R * 7.5) this.setPhase(1);
          if (this.phaseT > 6) return this.conclude();
        } else if (this.phase === 1) {
          this.halt();
          w.raise = 1;
          w.gape = 0.8;
          w.flare = 1;
          w.heat = 1;
          const x = this.x + this.dx * R * 2.5,
            z = this.z + this.dz * R * 2.5;
          this.warn(x, z, true, 0.4);
          if (this.phaseT > T * 1.05) {
            const y = L.groundAt(x, z);
            this.emit({ k: "slam", x, y, z, r: 21 });
            L.dent(x, z, R * 2.6, R * 0.6, R * 0.3);
            L.nav.refresh(x, z, R * 5);
            this.shock(x, y, z, 21, 26, vehicles);
            this.clench = 1;
            this.setPhase(2);
          }
        } else if (this.phaseT > 0.9) return this.conclude();
        return;
      }
      case "cage": {
        // Loop the body right around the prey, then pick it off inside the ring.
        const rc = Math.max(this.rho * 1.04, (this.length * 0.93) / TAU);
        if (this.phase === 0) {
          if (!t) return this.conclude();
          if (buried()) return;
          const c = this.foresee(t, 0.8),
            e = this.ontoRing(c.x, c.z, rc);
          this.to(e.x, e.z, 1.4, false, dt);
          w.gape = 0.4;
          if (e.aim > 0.88 && e.dist < this.rho * 2.6) {
            this.aim = c;
            this.ringRail(c.x, c.z, rc, e.q, e.s * Math.min(TAU * 0.94, (this.length * 0.98) / rc), Math.max(24, this.sp.speed[0] * 1.6), () => this.setPhase(2));
            this.setPhase(1);
          }
          if (this.phaseT > 7) return this.conclude();
        } else if (this.phase === 1) {
          w.flare = 0.8;
          w.gape = 0.6;
          if (!this.rail) this.setPhase(2);
        } else {
          this.halt();
          w.raise = 0.55;
          w.gape = 0.8;
          w.flare = 1;
          w.heat = 0.8;
          this.look = eye;
          this.guard(vehicles);
          const out = !t || Math.hypot(t.x - this.aim.x, t.z - this.aim.z) > rc + 5;
          if (this.phaseT > 6 || out || (this.struck && this.phaseT > 1.5)) return this.conclude();
        }
        return;
      }
      case "fire": {
        if (this.phase === 0) {
          if (!t) return this.conclude();
          if (buried()) return;
          const d = this.press(t, 1.35, dt);
          w.gape = 0.2;
          if (d < 41 && now - t.t < 1.5 && this.sees(t)) this.setPhase(1);
          if (this.phaseT > 9) return this.conclude();
        } else if (this.phase === 1) {
          // Pressure climbs from tail to head while it closes in. That glow is the warning.
          if (!t) return this.conclude();
          const d = this.press(t, 1.2, dt);
          w.raise = 0.55;
          w.gape = 0.35 + 0.5 * this.charge;
          w.flare = 0.8;
          w.heat = 0.5;
          this.charge = Math.min(1, this.phaseT / (T * 1.15));
          if (this.charge < 1) return;
          if (d < 39 && this.sees(t) && Math.abs(this.gazeYaw) < 1.1) {
            this.roar(false, vehicles);
            this.setPhase(1.6);
          } else if (this.phaseT > T * 1.15 + 2.2) return this.conclude();
        } else {
          if (!t) return this.conclude();
          w.raise = 0.6;
          w.gape = 1;
          w.flare = 1;
          w.heat = 1;
          w.reach = 1;
          w.blaze = 1;
          this.charge = 1;
          const q = this.foresee(t, 0.3);
          this.look = { x: q.x, y: L.groundAt(q.x, q.z) + 0.5, z: q.z };
          this.press(t, 0.95, dt);
          if (this.phaseT > 0.12) L.jets.push({ lev: this.id, ...this.mouth(), len: 42 * Math.min(1, this.phaseT / 0.45), half: 0.19, power: this.blaze });
          if (this.phaseT > 2.9 + 0.5 * this.pack.diff.persist) return this.conclude();
        }
        return;
      }
      case "vacuum": {
        if (this.phase === 0) {
          if (!t) return this.conclude();
          if (buried()) return;
          const d = this.press(t, 1.35, dt);
          w.gape = 0.3;
          if (d < 36 && now - t.t < 1.5 && this.sees(t)) this.setPhase(1);
          if (this.phaseT > 9) return this.conclude();
        } else if (this.phase === 1) {
          // fans spool up while the bell opens
          if (!t) return this.conclude();
          const d = this.press(t, 1.2, dt);
          w.raise = 0.3;
          w.gape = 0.8;
          w.reach = 0.8;
          w.suck = 0.35;
          w.flare = 0.7;
          if (this.phaseT < T) return;
          if (d < 34 && this.sees(t)) this.setPhase(1.6);
          else if (this.phaseT > T + 2.2) return this.conclude();
        } else {
          if (!t) return this.conclude();
          w.raise = 0.3;
          w.gape = 1;
          w.reach = 1;
          w.flare = 1;
          w.heat = 0.7;
          w.suck = 1;
          this.look = eye;
          this.press(t, 0.8, dt);
          L.vortices.push({ lev: this.id, ...this.mouth(), len: 46, half: 0.52, power: this.suck });
          // it keeps going while something is still on its way in
          const keep = L.loose.length > 0 && this.phaseT < 7.5;
          if ((this.phaseT > 4.8 && !keep) || (this.struck && this.phaseT > 2.5)) return this.conclude();
        }
        return;
      }
    }
  }
  /** Keep after the prey without crowding it, or stay put when fighting from the ring. */
  private press(t: Track, pace: number, dt: number) {
    const d = this.range(t);
    if (this.rooted || (d < 15 && !this.under)) this.halt();
    else {
      const q = this.foresee(t, clamp(d / 30, 0, 1.2));
      this.to(q.x, q.z, pace, false, dt);
    }
    return d;
  }
  private sees(t: Track) {
    return this.level.los(this.x, this.eyeY() + this.R, this.z, t.x, this.level.groundAt(t.x, t.z) + 1.2, t.z, true) > 0.3;
  }
  private shock(x: number, y: number, z: number, r: number, harm: number, vehicles: Vehicle[]) {
    for (const v of vehicles) {
      const dx = v.x - x,
        dz = v.z - z,
        d = Math.hypot(dx, dz);
      if (!v.alive || v.guard > 0 || d > r || v.y > y + 4) continue;
      const f = 1 - d / r;
      v.fling((dx / (d + 0.6)) * 12 * f, 5 + 7.5 * f, (dz / (d + 0.6)) * 12 * f);
      v.hurt(harm * f * this.pack.diff.damage);
      v.stats.hits++;
      this.struck = true;
    }
  }
  /** An eruption throws whatever is driving over it. */
  protected surfaced(x: number, y: number, z: number) {
    if (this.act === "strike") this.shock(x, y, z, this.R * 3.4, 34, this.sim.vehicles(this.level.spec.id));
  }
  private pounce(ram: boolean) {
    const R = this.R,
      T = this.aim,
      l = Math.max(R * 3, this.range(T)),
      fx = (T.x - this.x) / l,
      fz = (T.z - this.z) / l;
    const at = (d: number, up: number) => {
      const x = clamp(this.x + fx * d, -204, 204),
        z = clamp(this.z + fz * d, -204, 204);
      return [x, this.rideY(x, z) + up * R, z, 0, 1, 0];
    };
    const low = ram ? 0.4 : 0;
    this.track(
      [at(l * 0.4, 1), at(l * 0.75, 0.6), at(l, low), at(l + R * 3.2, low), at(l + R * 7, 0)],
      (u) => lerp(20, 36, smooth(0, 0.3, u)) * (1 - 0.55 * smooth(0.74, 1, u)),
      () => this.conclude(),
      [
        { u: 0.15, fn: () => (this.biting = true) },
        { u: 0.88, fn: () => (this.biting = false) },
      ],
    );
    this.setPhase(2);
  }
  /** Launch from the perch down to a ground point; the coil unwinds behind the head. */
  private launch(x: number, z: number, fast: boolean, done: () => void) {
    const L = this.level,
      R = this.R,
      d = this.range({ x, z }) || 1,
      fx = (x - this.x) / d,
      fz = (z - this.z) / d,
      g = L.groundAt(x, z),
      top = this.y;
    const N = (p: number) => [-fx * Math.sin(p), Math.cos(p), -fz * Math.sin(p)];
    const ctrl = [
      [this.x + fx * d * 0.25, top + R * (fast ? 1 : 0.4), this.z + fz * d * 0.25, ...N(0)],
      [this.x + fx * d * 0.62, lerp(top, g, 0.36), this.z + fz * d * 0.62, ...N(-0.8)],
      [x, g + R * 0.95, z, ...N(-0.4)],
    ];
    for (const k of [6, 13]) {
      const px = clamp(x + fx * R * k, -204, 204),
        pz = clamp(z + fz * R * k, -204, 204);
      ctrl.push([px, this.rideY(px, pz), pz, 0, 1, 0]);
    }
    this.track(
      ctrl,
      (u) => (fast ? lerp(16, 34, smooth(0, 0.45, u)) * (1 - 0.45 * smooth(0.7, 1, u)) : lerp(8, 17, u)),
      done,
      fast
        ? [
            { u: 0.3, fn: () => (this.biting = true) },
            { u: 0.82, fn: () => (this.biting = false) },
          ]
        : [],
    );
  }

  // ---------------------------------------------------------------- contact with the world
  private contacts(dt: number, vehicles: Vehicle[]) {
    const L = this.level,
      R = this.R,
      g = L.heightAt(this.x, this.z);
    if (this.y > g - R && this.y < g + R * 12 && this.speed > 1.5) {
      const vx = this.dx * this.speed,
        vy = this.dy * this.speed,
        vz = this.dz * this.speed;
      if (L.buildings.length && !(this.act === "perch" && this.rail)) crush(L, this.x + this.dx * R * 0.7, this.y + this.dy * R * 0.7, this.z + this.dz * R * 0.7, R * (1.0 + 0.25 * this.sp.smash), vx, vy, vz, this.emit);
      L.obst.query(this.x, this.z, R * 0.95, near);
      for (const o of near) {
        if (o.type !== "tree" || this.y - R > o.top || this.y + R < o.base) continue;
        fell(L, o.ref, Math.atan2(vx + (o.x - this.x) * 2, vz + (o.z - this.z) * 2), this.speed * 0.12, this.emit);
      }
    }
    if (this.biting || this.biteT > 0) {
      const m = this.mouth(),
        wide = this.plan?.style === "breach" && this.act === "strike" ? 1.9 : this.sp.id === "kraken" ? 1.75 : 1.5;
      for (const v of vehicles) {
        if (!v.alive || v.guard > 0) continue;
        if (Math.hypot(v.x - m.x, v.y + 0.8 - m.y, v.z - m.z) > R * wide + 1.1) continue;
        this.clench = 1;
        this.struck = true;
        this.biting = false;
        this.biteT = 0;
        this.emit({ k: "bite", x: v.x, y: v.y + 1, z: v.z, r: R, hit: true, lev: this.id });
        this.sim.bitten(v, this);
        break;
      }
    }
    // the body is a moving wall
    const b = this.body;
    for (const v of vehicles) {
      if (!v.alive || Math.abs(v.x - this.x) > this.length || Math.abs(v.z - this.z) > this.length) continue;
      for (let i = BODY; i < b.length; i += BODY) {
        const r = b[i + 3] + 1.25,
          dx = v.x - b[i],
          dz = v.z - b[i + 2];
        if (Math.abs(dx) > r || Math.abs(dz) > r || Math.abs(v.y + 0.9 - b[i + 1]) > r) continue;
        const d = Math.hypot(dx, dz) || 1e-3;
        if (d >= r) continue;
        const nx = dx / d,
          nz = dz / d;
        v.x += nx * (r - d);
        v.z += nz * (r - d);
        const vn = v.vx * nx + v.vz * nz;
        if (vn < 0) {
          v.vx -= nx * vn * 1.35;
          v.vz -= nz * vn * 1.35;
        }
        if (this.speed > 7 && v.guard <= 0 && v.throwT <= 0) {
          v.fling(nx * this.speed * 0.35, 3.5, nz * this.speed * 0.35);
          v.hurt(9 * this.pack.diff.damage);
          this.emit({ k: "crash", x: v.x, y: v.y + 0.7, z: v.z, power: 1 });
        }
        break;
      }
    }
    this.bodyT -= dt;
    if (this.bodyT <= 0) {
      this.bodyT = 0.12;
      if (this.speed > 3 && L.buildings.length && this.act !== "perch")
        for (let i = BODY * 2; i < b.length - BODY * 3; i += BODY) {
          if (!b[i + 4]) continue;
          crush(L, b[i], b[i + 1], b[i + 2], b[i + 3] * 0.9, this.dx * 5, 0, this.dz * 5, this.emit, 0.85);
        }
    }
  }
}
