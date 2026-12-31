import { clamp, damp, smooth, wrapA } from "../core/util";
import { GEAR, Surf, TYRES, type GearId, type TyreId } from "../world/data";
import type { Level, Obst } from "../world/level";
import type { Emit } from "./events";

export type Chassis = "buggy" | "rover" | "skimmer";
export interface GearSlot {
  id: GearId;
  charges: number;
  cool: number;
}
export interface Winch {
  x: number;
  y: number;
  z: number;
  t: number;
  life: number;
  /** Vehicle being towed, or -1 when hauling itself. */
  tow: number;
}
export interface Stats {
  evades: number;
  hits: number;
  wrecks: number;
  items: number;
  sonar: number;
  hidden: number;
  portals: number;
}

const near: Obst[] = [];

/** Arcade vehicle: tyre-limited traction, slope loads, winch, jets and noise. */
export class Vehicle {
  readonly id: number;
  readonly name: string;
  readonly color: number;
  readonly chassis: Chassis;
  level = 0;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  steer = 0;
  throttle = 0;
  spin = 0;
  air = false;
  speed = 0;
  surf: Surf = Surf.Sand;
  hp = 100;
  alive = true;
  respawn = 0;
  guard = 0;
  finished = -1;
  /** Race time at which this driver was let go. */
  born = 0;
  tyre: TyreId = "terrain";
  spareTyres: TyreId[] = [];
  gear: GearSlot[] = [];
  cells = 0;
  shield = false;
  lights = true;
  /** Current loudness radius in metres. */
  noise = 0;
  conceal = 0;
  boostT = 0;
  cloakT = 0;
  jamT = 0;
  sonarCool = 3;
  stuck = 0;
  bog = 0;
  winch: Winch | null = null;
  entrance = 0;
  progress = 0;
  clock = 0;
  skillEst = 0.5;
  focus = 1;
  throwT = 0;
  /** Seconds left on fire. */
  burn = 0;
  /** Suction strength this step, and where it is pulling to. */
  pulled = 0;
  pullX = 0;
  pullZ = 0;
  /** Wheel ruts left on soft ground, oldest first. Hunters can follow them. */
  ruts: { x: number; z: number; t: number }[] = [];
  stats: Stats = { evades: 0, hits: 0, wrecks: 0, items: 0, sonar: 0, hidden: 0, portals: 0 };
  constructor(id: number, name: string, color: number, chassis: Chassis) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.chassis = chassis;
  }
  has(g: GearId) {
    return this.gear.find((s) => s.id === g);
  }
  ready(g: GearId) {
    const s = this.has(g);
    return s && s.cool <= 0 && s.charges > 0 && this.jamT <= 0 ? s : null;
  }
  spend(g: GearId) {
    const s = this.has(g)!;
    s.charges--;
    s.cool = GEAR[g].cooldown;
    if (s.charges <= 0) this.gear.splice(this.gear.indexOf(s), 1);
  }
  grant(g: GearId) {
    if (g === "shield") {
      this.shield = true;
      return;
    }
    const s = this.has(g);
    if (s) {
      s.charges = Math.min(s.charges + GEAR[g].charges, GEAR[g].charges * 2);
      return;
    }
    // Three hardpoints: fitting a fourth item swaps out the most depleted one.
    if (this.gear.length >= 3) {
      let w = 0;
      this.gear.forEach((q, i) => {
        if (q.charges / GEAR[q.id].charges < this.gear[w].charges / GEAR[this.gear[w].id].charges) w = i;
      });
      this.gear.splice(w, 1);
    }
    this.gear.push({ id: g, charges: GEAR[g].charges, cool: 0 });
  }
  place(L: Level, e: number) {
    const s = L.entrances[e % L.entrances.length];
    this.entrance = e % L.entrances.length;
    this.level = L.spec.id;
    this.x = s.x;
    this.z = s.z;
    this.y = L.groundAt(s.x, s.z);
    this.yaw = s.yaw;
    this.vx = Math.sin(s.yaw) * 9;
    this.vz = Math.cos(s.yaw) * 9;
    this.vy = 0;
    this.guard = 3;
    this.winch = null;
    this.stuck = this.bog = this.boostT = this.cloakT = this.throwT = this.burn = this.pulled = 0;
    this.ruts.length = 0;
    s.flash = 1;
  }
  hurt(d: number) {
    this.hp -= d;
  }
  /** Blow the vehicle off its wheels. */
  fling(vx: number, vy: number, vz: number) {
    this.vx += vx;
    this.vz += vz;
    this.vy = Math.max(this.vy, vy);
    this.air = true;
    this.throwT = 0.9;
  }

  step(L: Level, dt: number, emit: Emit) {
    const tyre = TYRES[this.tyre];
    this.clock += dt;
    this.guard = Math.max(0, this.guard - dt);
    this.boostT = Math.max(0, this.boostT - dt);
    this.cloakT = Math.max(0, this.cloakT - dt);
    this.jamT = Math.max(0, this.jamT - dt);
    this.throwT = Math.max(0, this.throwT - dt);
    this.sonarCool -= dt;
    for (const g of this.gear) g.cool = Math.max(0, g.cool - dt);

    const surf = (this.surf = L.surfAt(this.x, this.z));
    if (this.burn > 0) {
      this.burn -= dt;
      this.hurt(6 * dt);
      if (surf === Surf.Shallow || surf === Surf.Deep) this.burn = 0;
    }
    // rock, asphalt, ice and water keep no trace of wheels; neither do hovering hulls
    if (!this.air && this.chassis !== "skimmer" && surf !== Surf.Rock && surf !== Surf.Road && surf !== Surf.Ice && surf !== Surf.Shallow && surf !== Surf.Deep) {
      const r = this.ruts[this.ruts.length - 1];
      if (!r || Math.hypot(r.x - this.x, r.z - this.z) > 4) {
        this.ruts.push({ x: this.x, z: this.z, t: L.time });
        if (this.ruts.length > 44) this.ruts.shift();
      }
    }
    const wet = surf === Surf.Deep || surf === Surf.Shallow;
    const grip = this.air ? 0.06 : Math.max(this.chassis === "skimmer" && wet ? 0.72 : 0.05, tyre.grip[surf]);
    // wheels swamp in deep water, hulls and pontoons do not
    if (surf === Surf.Deep && !this.air && this.tyre !== "float" && this.chassis !== "skimmer") this.hurt(13 * dt);
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      light = 1 - 0.6 * Math.min(1, this.pulled); // half lifted off its tyres by suction
    let f = this.vx * fx + this.vz * fz,
      s = this.vx * fz - this.vz * fx;
    const base = this.chassis === "skimmer" ? 23.5 : this.chassis === "buggy" ? 22.5 : 20.5;
    // Loose ground swallows slow wheels unless the tyre suits it.
    const soft = surf === Surf.Mud || surf === Surf.Snow || surf === Surf.Sand || surf === Surf.Shallow;
    if (soft && grip < 0.6 && Math.abs(f) < 6 && Math.abs(this.throttle) > 0.5) this.bog = Math.min(1, this.bog + dt * 0.22);
    else this.bog = Math.max(0, this.bog - dt * (Math.abs(f) > 6 ? 0.6 : 0.12));
    const top = light * base * tyre.top * (0.34 + 0.66 * Math.min(1.15, grip)) * (this.boostT > 0 ? 1.55 : 1) * (this.cloakT > 0 ? 0.8 : 1) * (1 - 0.8 * this.bog);
    if (!this.air) {
      const e = 2;
      const gy = L.groundAt(this.x, this.z);
      const rise = (L.groundAt(this.x + fx * e, this.z + fz * e) - gy) / e;
      const power = 17 * Math.min(1.15, grip + 0.15) * (this.boostT > 0 ? 1.9 : 1);
      const want = this.throttle * top;
      const dv = clamp(want - f, -power * 1.5, power);
      f += dv * Math.min(1, dt * 2.3);
      if (!this.winch) f -= 9.8 * clamp(rise, -0.8, 1.2) * dt * (rise > tyre.climb ? 1.5 : 0.42);
      s *= Math.exp(-(1.4 + 7.5 * grip) * dt);
      const turn = 2.5 * smooth(0, 5, Math.abs(f)) * (1 - 0.35 * smooth(12, 30, Math.abs(f))) * (0.45 + 0.55 * Math.min(1, grip * 1.2));
      this.yaw = wrapA(this.yaw + this.steer * turn * Math.sign(f || 1) * dt);
    }
    const nx = Math.sin(this.yaw),
      nz = Math.cos(this.yaw);
    if (!this.air) {
      this.vx = nx * f + nz * s;
      this.vz = nz * f - nx * s;
    }
    if (this.winch) this.haul(L, dt);
    this.x = clamp(this.x + this.vx * dt, -214, 214);
    this.z = clamp(this.z + this.vz * dt, -214, 214);
    this.collide(L, emit);

    const ground = L.groundAt(this.x, this.z);
    const floats = this.tyre === "float" || this.chassis === "skimmer";
    const floor = Math.max(ground, L.water > -900 && !L.lava ? L.water - (floats ? 0.12 : 0.95) : -999) + (this.chassis === "skimmer" ? 0.35 : 0);
    if (this.air) {
      this.vy -= 19 * dt;
      this.y += this.vy * dt;
      if (this.y <= floor) {
        if (this.vy < -13) {
          this.hurt(Math.min(14, (-this.vy - 13) * 1.4));
          emit({ k: "crash", x: this.x, y: floor, z: this.z, power: 1 });
        }
        this.y = floor;
        this.vy = 0;
        this.air = false;
      }
    } else {
      const drop = this.y - floor;
      if (drop > 0.55 && this.speed > 11) {
        this.air = true;
        this.vy = clamp(this.vy, -2, 7);
      } else {
        const py = this.y;
        this.y = floor > this.y ? damp(this.y, floor, 26, dt) : Math.max(floor, this.y - 13 * dt);
        this.vy = damp(this.vy, (this.y - py) / Math.max(dt, 1e-3), 12, dt);
      }
    }
    if (L.lava && ground < L.water - 0.1 && !this.air) this.hurt(70 * dt);
    this.speed = Math.hypot(this.vx, this.vz);
    // chassis attitude
    const a = 1.7;
    let p = 0,
      q = 0;
    if (!this.air) {
      p = Math.atan2(L.groundAt(this.x - nx * a, this.z - nz * a) - L.groundAt(this.x + nx * a, this.z + nz * a), a * 2);
      q = Math.atan2(L.groundAt(this.x + nz * a * 0.7, this.z - nx * a * 0.7) - L.groundAt(this.x - nz * a * 0.7, this.z + nx * a * 0.7), a * 1.4);
      q -= clamp(this.steer * f * 0.007, -0.16, 0.16);
      p -= clamp((this.throttle * top - f) * 0.006, -0.1, 0.1);
      this.pitch = damp(this.pitch, p, 11, dt);
      this.roll = damp(this.roll, q, 9, dt);
    } else {
      this.pitch = damp(this.pitch, -this.vy * 0.03, 3, dt) + (this.throwT > 0 ? dt * 3.5 : 0);
      this.roll += this.throwT > 0 ? dt * 5 : 0;
      this.roll = damp(this.roll, 0, 1.4, dt);
    }
    this.spin += (f * dt) / 0.55;
    this.conceal = L.concealAt(this.x, this.z);
    // loudness: engines carry, silent running and standing still do not
    const quiet = this.cloakT > 0 ? 0.25 : 1;
    this.noise = (7 + this.speed * 2.5 * tyre.noise + Math.abs(this.throttle) * 6 + (this.boostT > 0 ? 46 : 0)) * quiet;
    if (Math.abs(this.throttle) < 0.05 && this.speed < 0.8) this.noise = 0;
  }

  private haul(L: Level, dt: number) {
    const w = this.winch!;
    w.t += dt;
    const dx = w.x - this.x,
      dz = w.z - this.z,
      d = Math.hypot(dx, dz);
    if (d < 2.6 || w.t > w.life) {
      this.winch = null;
      return;
    }
    if (w.tow >= 0) return;
    const v = 9.5;
    const k = Math.min(1, dt * 5);
    this.vx += ((dx / d) * v - this.vx) * k;
    this.vz += ((dz / d) * v - this.vz) * k;
    this.yaw += clamp(wrapA(Math.atan2(dx, dz) - this.yaw), -2 * dt, 2 * dt);
    this.bog = Math.max(0, this.bog - dt);
    const g = L.groundAt(this.x + (dx / d) * 1.5, this.z + (dz / d) * 1.5);
    if (g > this.y) this.y = damp(this.y, g, 12, dt);
  }

  private collide(L: Level, emit: Emit) {
    L.obst.query(this.x, this.z, 1.5, near);
    for (const o of near) {
      if (this.y > o.top + 0.4) continue;
      let nx: number, nz: number, pen: number;
      if (o.hx > 0) {
        const dx = this.x - o.x,
          dz = this.z - o.z,
          px = o.hx + 1.5 - Math.abs(dx),
          pz = o.hz + 1.5 - Math.abs(dz);
        if (px <= 0 || pz <= 0) continue;
        if (px < pz) {
          nx = Math.sign(dx) || 1;
          nz = 0;
          pen = px;
        } else {
          nx = 0;
          nz = Math.sign(dz) || 1;
          pen = pz;
        }
      } else {
        const dx = this.x - o.x,
          dz = this.z - o.z,
          d = Math.hypot(dx, dz) || 1e-3;
        pen = o.r + 1.4 - d;
        if (pen <= 0) continue;
        nx = dx / d;
        nz = dz / d;
      }
      this.x += nx * pen;
      this.z += nz * pen;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        this.vx -= nx * vn * 1.25;
        this.vz -= nz * vn * 1.25;
        if (vn < -8) {
          this.hurt(Math.min(9, -vn * 0.32));
          L.emitNoise(this.x, this.z, 26 - vn * 1.5, this.id, "crash");
          emit({ k: "crash", x: this.x, y: this.y + 0.6, z: this.z, power: 0.6 });
        }
      }
    }
  }
}
