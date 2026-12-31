import { clamp, damp, lerp, type Rng, sat, segDist, smooth, TAU, wrapA } from "../core/util";
import { segmentOffsets, SPECIES, type Genome, type Species } from "../creatures/species";
import { Surf } from "../world/data";
import { pillarProfile, type Level, type Obst } from "../world/level";
import type { Emit } from "./events";
import { climbOf, RAIL, relax, resample, runOf, STEP, Turtle } from "./path";
import { Trail } from "./trail";

const near: Obst[] = [];
const tmp = [0, 0, 0, 0, 0, 0];
/** Floats per cached body sample: x, y, z, radius, 1 when it stands in a vehicle's way. */
export const BODY = 5;

interface Rail {
  p: number[];
  n: number;
  len: number;
  s: number;
  v: (u: number) => number;
  done?: () => void;
  cues: { s: number; fn: () => void }[];
  grip: boolean;
}
/** How it means to get past another body lying across its way. */
export interface Pass {
  m: Mover;
  mode: "over" | "under";
  x: number;
  z: number;
  y: number;
  r: number;
  until: number;
  /** Nearby samples of the other body: x, y, z, r. */
  pts: number[];
}
export interface CoilSite {
  x: number;
  z: number;
  base: number;
  h: number;
  radius: (y: number, a: number) => number;
  building: number;
  key: string;
  /** False when something (a canopy) keeps the head from crossing the summit. */
  open: boolean;
}

/**
 * Locomotion shared by every leviathan: free steering, rails, burrowing,
 * climbing over or ducking under other bodies, and gravity for idle coils.
 * All of it respects one number, `rho`, the tightest bend the plates allow.
 */
export abstract class Mover {
  readonly id: number;
  readonly genome: Genome;
  readonly sp: Species;
  readonly R: number;
  readonly length: number;
  readonly trail: Trail;
  readonly level: Level;
  readonly rho: number;
  protected rng: Rng;
  protected emit: Emit;
  dx = 0;
  dy = 0;
  dz = 1;
  travel = 0;
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  speed = 0;
  under = false;
  wet = false;
  goal: { x: number; z: number } | null = null;
  pass: Pass | null = null;
  passes = { over: 0, under: 0 };
  /** Burrowing depth it is aiming for, in radii. */
  depth = 2.5;
  /** Cached samples of the body, refreshed every step. */
  readonly body: Float32Array;
  readonly bodyN: number;
  protected rail: Rail | null = null;
  protected steerT = 0;
  protected steerYaw = 0;
  private off: Float32Array;
  private rad: Float32Array;
  private wave = 0;
  private loose = 0;
  private nx = 0;
  private ny = 1;
  private nz = 0;
  private above = true;
  private passT = 0;
  private settleT = 0;

  constructor(id: number, genome: Genome, level: Level, emit: Emit, x: number, z: number, rng: Rng) {
    this.id = id;
    this.genome = genome;
    this.sp = SPECIES[genome.strain.species];
    this.R = genome.R;
    this.rho = this.sp.bend * genome.R;
    this.level = level;
    this.emit = emit;
    this.rng = rng;
    const o = segmentOffsets(genome);
    this.off = o.off;
    this.rad = o.rad;
    this.length = o.length;
    this.bodyN = Math.ceil(genome.segs / 2) + 1;
    this.body = new Float32Array(this.bodyN * BODY);
    this.trail = new Trail(this.length + 6, 0.45);
    this.x = x;
    this.z = z;
    this.yaw = this.steerYaw = rng.range(-Math.PI, Math.PI);
    this.under = this.canDeep(x, z) && rng.chance(0.6);
    this.y = this.under ? this.deepY(x, z) : this.rideY(x, z);
    this.above = !this.under;
    this.dx = Math.sin(this.yaw);
    this.dz = Math.cos(this.yaw);
    this.trail.reset(x, this.y, z, this.dx, 0, this.dz);
    this.drape();
    this.sampleBody();
  }
  protected abstract mates(): Mover[];
  /** Called when the head breaks the surface. */
  protected abstract surfaced(x: number, y: number, z: number): void;

  /** Lay the starting body over the terrain instead of leaving it on a straight line. */
  private drape() {
    const n = Math.ceil((this.length + 6) / STEP),
      pts: number[] = [];
    let a = this.yaw + Math.PI,
      x = this.x,
      z = this.z;
    for (let i = 0; i < n; i++) {
      pts.push(x, this.under ? this.deepY(x, z) : this.rideY(x, z), z, 0, 1, 0);
      if (Math.abs(x) > 192 || Math.abs(z) > 192) a = wrapA(a + clamp(wrapA(Math.atan2(-x, -z) - a), -0.04, 0.04));
      a += Math.sin(i * 0.07) * 0.02;
      x += Math.sin(a) * STEP;
      z += Math.cos(a) * STEP;
    }
    const q = relax(pts, this.rho);
    for (let i = q.length / 6 - 1; i >= 0; i--) this.trail.push(q[i * 6], q[i * 6 + 1], q[i * 6 + 2], 0, 1, 0);
  }
  private sampleBody() {
    const b = this.body,
      L = this.level;
    for (let i = 0; i < this.bodyN; i++) {
      const s = i === 0 ? 0 : Math.min(this.genome.segs - 1, i * 2 - 1),
        k = i * BODY;
      this.trail.at(i === 0 ? 0 : this.off[s], tmp);
      const r = i === 0 ? this.R : this.rad[s];
      b[k] = tmp[0];
      b[k + 1] = tmp[1];
      b[k + 2] = tmp[2];
      b[k + 3] = r;
      const h = L.heightAt(tmp[0], tmp[2]);
      b[k + 4] = tmp[1] + r * 0.5 > h && tmp[1] - r < h + 2.2 ? 1 : 0;
    }
  }

  // ---------------------------------------------------------------- heights
  canDeep(x: number, z: number) {
    if (this.sp.burrow >= 0.5) return true;
    return this.sp.swim >= 0.6 && this.level.depthAt(x, z) > this.R * 1.2;
  }
  protected rideY(x: number, z: number) {
    const L = this.level,
      g = L.groundAt(x, z) + this.sp.ride * this.R;
    if (L.water - L.heightAt(x, z) > this.R * 0.6) return Math.max(g, L.water + this.R * 0.12);
    return g;
  }
  protected deepY(x: number, z: number) {
    const L = this.level,
      h = L.heightAt(x, z),
      d = L.water - h;
    if (d > this.R * 1.2 && !L.lava) return Math.max(h + this.R * 0.8, L.water - this.R * (this.depth + 0.2));
    return h - this.R * this.depth;
  }
  /** Height the head steers for, including the back of any body it is climbing over. */
  private aimY(x: number, z: number) {
    if (this.under) return this.deepY(x, z);
    const base = this.rideY(x, z),
      p = this.pass;
    if (!p || p.mode !== "over") return base;
    let y = base;
    for (let i = 0; i < p.pts.length; i += 4) {
      const S = this.R + p.pts[i + 3],
        W = S * 4.2,
        d = Math.hypot(p.pts[i] - x, p.pts[i + 2] - z);
      if (d >= W) continue;
      const top = p.pts[i + 1] + S * 1.08,
        c = Math.cos((d / W) * Math.PI * 0.5);
      if (top > base) y = Math.max(y, base + (top - base) * c * c);
    }
    return y;
  }

  /** Raises `y` onto the back of any other body lying at this spot. */
  protected backY(x: number, z: number, y: number) {
    let top = y;
    for (const m of this.mates()) {
      if (m === this || Math.abs(m.x - x) > m.length || Math.abs(m.z - z) > m.length) continue;
      const b = m.body;
      for (let i = 0; i < b.length; i += BODY) {
        if (!b[i + 4]) continue;
        const S = this.R + b[i + 3],
          d = Math.hypot(b[i] - x, b[i + 2] - z);
        if (d < S * 1.3) top = Math.max(top, b[i + 1] + S * 1.06 * Math.sqrt(1 - (d / (S * 1.35)) ** 2));
      }
    }
    return top;
  }

  // ---------------------------------------------------------------- stepping
  /** Runs whichever kind of motion is active. `idle` damping applies when there is nowhere to go. */
  protected move(dt: number) {
    if (this.rail) this.moveRail(dt);
    else if (this.goal) this.moveFree(dt);
    else {
      this.speed = damp(this.speed, 0, 3.2, dt);
      if (this.speed > 0.3) this.advance(dt);
    }
    this.sampleBody();
    this.settle(dt);
  }
  private setHead(x: number, y: number, z: number, nx: number, ny: number, nz: number, grip = 0) {
    const dx = x - this.x,
      dy = y - this.y,
      dz = z - this.z,
      d = Math.hypot(dx, dy, dz);
    if (d > 1e-4) {
      this.dx = dx / d;
      this.dy = dy / d;
      this.dz = dz / d;
      this.travel += d;
    }
    this.x = x;
    this.y = y;
    this.z = z;
    this.nx = nx;
    this.ny = ny;
    this.nz = nz;
    this.trail.push(x, y, z, nx, ny, nz, grip);
    // surface crossings make craters, geysers and splashes
    const L = this.level,
      h = L.heightAt(x, z),
      cover = Math.max(h, L.water),
      up = y > cover - this.R * 0.15;
    this.wet = L.water > h + 0.4 && y < L.water + this.R * 0.4;
    if (this.rail) this.under = y < cover - this.R * 0.6;
    if (up === this.above) return;
    this.above = up;
    const wet = L.water > h + this.R * 0.5,
      f = Math.hypot(this.dx, this.dz) || 1;
    this.emit({ k: up ? "breach" : "dive", x, y: cover, z, r: this.R, dx: this.dx / f, dz: this.dz / f, power: clamp(this.speed / 24, 0.35, 1.4) * (0.35 + 0.65 * Math.abs(this.dy)), wet, lev: this.id });
    if (!wet) {
      const k = up ? 1 : 0.7;
      L.dent(x, z, this.R * 2.1, this.R * 0.5 * k, this.R * 0.24 * k);
      L.nav.refresh(x, z, this.R * 4);
    }
    L.emitNoise(x, z, 60, -2, "blast");
    if (up) this.surfaced(x, cover, z);
  }
  private advance(dt: number) {
    const R = this.R,
      L = this.level,
      s = this.speed * dt;
    // lazy undulation in the open; it flattens out whenever the bend budget is needed for steering
    this.wave += (s / (R * 15)) * TAU;
    const h = this.yaw + Math.sin(this.wave) * 0.22 * this.loose * (this.under ? 0.35 : 1);
    const fx = Math.sin(h),
      fz = Math.cos(h);
    // Pitch looks ahead and is rate-limited, so hills are crossed in long arcs rather than
    // corners. On a cliff the head may graze the slope; the body is built to push through.
    const la = Math.max(R * 2.6, this.speed * 0.35),
      see = (d: number) => Math.atan2(this.aimY(this.x + fx * d, this.z + fz * d) - this.y, d);
    const want = this.under ? Math.min(see(la), see(la * 2)) : Math.max(see(la), see(la * 2), see(la * 3.2) * 0.9);
    const rate = ((this.speed * 1.1) / this.rho) * dt;
    this.pitch += clamp(clamp(want, -0.95, 1.05) - this.pitch, -rate, rate);
    const c = Math.cos(this.pitch);
    const x = clamp(this.x + fx * c * s, -206, 206),
      z = clamp(this.z + fz * c * s, -206, 206);
    // gentle nudge when the arc alone cannot keep it out of (or under) the ground
    let push = 0;
    if (this.under) {
      const h = L.heightAt(x, z),
        roof = h - R * 1.15;
      if (L.water < h + R && this.y > roof) push = Math.max(-0.4, (roof - this.y) * 0.5);
    } else {
      const floor = this.aimY(x, z) - R * 0.7;
      if (this.y < floor) push = Math.min(0.4, (floor - this.y) * 0.5);
    }
    this.nudge = damp(this.nudge, push, 5, dt);
    const y = this.y + (Math.sin(this.pitch) + this.nudge) * s;
    let nx = 0,
      ny = 1,
      nz = 0;
    if (!this.under && !this.wet) {
      const e = 2.5;
      nx = -(L.heightAt(x + e, z) - L.heightAt(x - e, z)) / (2 * e);
      nz = -(L.heightAt(x, z + e) - L.heightAt(x, z - e)) / (2 * e);
      const l = Math.hypot(nx, 1, nz);
      nx /= l;
      ny = 1 / l;
      nz /= l;
    }
    const k = Math.min(1, dt * 4);
    this.setHead(x, y, z, lerp(this.nx, nx, k), lerp(this.ny, ny, k), lerp(this.nz, nz, k));
  }
  private moveFree(dt: number) {
    const g = this.goal!;
    this.steerT -= dt;
    if (this.steerT <= 0) {
      this.steerT = 0.12;
      this.steerYaw = this.choose(g.x, g.z);
      // a goal inside the turning circle can only be reached by running straight on first
      const e = wrapA(this.steerYaw - this.yaw),
        sd = Math.sign(e) || 1,
        cx = this.x + Math.cos(this.yaw) * sd * this.rho,
        cz = this.z - Math.sin(this.yaw) * sd * this.rho;
      if (Math.abs(e) > 0.6 && Math.hypot(g.x - cx, g.z - cz) < this.rho * 0.95) this.steerYaw = this.yaw;
    }
    // bank away from the rim while there is still room to make the turn
    const nx = this.x + Math.sin(this.yaw) * this.rho * 1.2,
      nz = this.z + Math.cos(this.yaw) * this.rho * 1.2;
    if (Math.max(Math.abs(nx), Math.abs(nz)) > 202) {
      const e = wrapA(Math.atan2(-this.x, -this.z) - this.yaw);
      this.steerYaw = this.yaw + clamp(e, -1.3, 1.3);
    }
    this.passT -= dt;
    if (this.passT <= 0) {
      this.passT = 0.15;
      this.negotiate();
      if (this.rail) return;
    }
    const e = wrapA(this.steerYaw - this.yaw);
    this.loose = damp(this.loose, this.still * (1 - sat(Math.abs(e) * 1.6)), 1.1, dt);
    const budget = this.speed * (1 / this.rho - (0.22 * TAU * this.loose) / (this.R * 15)) + 0.01;
    const turn = Math.min(this.sp.turn * (this.under ? 1.2 : 1), Math.max(0.01, budget));
    this.yaw = wrapA(this.yaw + clamp(e, -turn * dt, turn * dt));
    this.advance(dt);
  }
  private still = 0;
  private nudge = 0;
  /** Context steering: score a fan of headings by interest, inertia and danger. */
  private choose(gx: number, gz: number) {
    const base = Math.atan2(gx - this.x, gz - this.z),
      goalD = Math.hypot(gx - this.x, gz - this.z);
    let best = base,
      bs = -1e9,
      worst = 0;
    for (let k = -7; k <= 7; k++) {
      const a = base + k * 0.27;
      let danger = 0;
      for (let j = 0; j < 3; j++) {
        const d = this.R * (2.2 + j * 3.2);
        if (d > goalD + this.R * 2) break;
        danger = Math.max(danger, this.hazard(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d) * (1.1 - j * 0.25));
      }
      worst = Math.max(worst, danger * (1 - Math.abs(k) * 0.1));
      const s = 1 - Math.abs(k) * 0.095 - Math.abs(wrapA(a - this.yaw)) * 0.13 - danger * 1.7;
      if (s > bs) {
        bs = s;
        best = a;
      }
    }
    this.still = damp(this.still, 1 - sat(worst * 1.6), 3, 0.12);
    return best;
  }
  private hazard(x: number, z: number) {
    if (Math.abs(x) > 196 || Math.abs(z) > 196) return 1;
    const L = this.level;
    let h = 0;
    if (!this.under) {
      L.obst.query(x, z, this.R * 1.15, near);
      for (const o of near) {
        if (o.type === "pillar") h = 1;
        else if (o.type === "building") h = Math.max(h, 0.95 - this.sp.smash * 0.75);
        else if (o.type === "rock") h = Math.max(h, o.r > this.R * 0.55 ? 0.55 : 0.12);
        else h = Math.max(h, 0.16 + 0.8 * this.sp.weave);
      }
      if (L.lava && L.surfAt(x, z) === Surf.Lava && this.sp.burrow < 0.8) h = Math.max(h, 0.8);
      else if (!L.lava && L.depthAt(x, z) > this.R && this.sp.swim < 0.3) h = Math.max(h, 0.8);
    } else if (this.sp.burrow < 0.5 && L.depthAt(x, z) < this.R) h = 0.95;
    for (const m of this.mates()) {
      if (m === this || m === this.pass?.m || m.under !== this.under) continue;
      if (Math.abs(m.x - x) > m.length || Math.abs(m.z - z) > m.length) continue;
      const b = m.body;
      // heads are given room; a body that is not about to be crossed is simply gone around
      if (Math.hypot(b[0] - x, b[2] - z) < this.R + m.R + 3) h = Math.max(h, 0.95);
      else
        for (let i = BODY; i < b.length; i += BODY)
          if (Math.hypot(b[i] - x, b[i + 2] - z) < this.R + b[i + 3] + 1) {
            h = Math.max(h, 0.7);
            break;
          }
    }
    return h;
  }

  // ---------------------------------------------------------------- getting past other bodies
  /** Spot a body lying across the heading, then climb over it, duck under it or run beneath its arch. */
  private negotiate() {
    const L = this.level,
      R = this.R,
      fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      p = this.pass;
    if (p) {
      const d = (p.x - this.x) * fx + (p.z - this.z) * fz;
      if (d < -R * 4 || L.time > p.until) this.pass = null;
      else {
        this.watch(p);
        if (p.mode === "under" && !this.under) {
          const need = this.duckRun(p);
          if (d < need + this.speed * 0.15 && d > need * 0.55) this.duck(p);
        }
      }
      return;
    }
    const c = this.crossing(fx, fz);
    if (!c) return;
    const g = L.groundAt(c.x, c.z);
    if (this.under) {
      // two burrowers simply take different depths
      this.depth = c.y < this.y ? 2 : 5.4;
      return;
    }
    if (c.y - c.r - g > R * 2.15 || c.y + c.r < g - R * 0.2) return; // an arch to run through, or something buried
    const dig = this.canDeep(c.x, c.z) && this.canDeep(this.x, this.z) && !c.m.under && this.rng.chance(0.2 + 0.4 * this.sp.burrow);
    this.pass = { ...c, mode: dig ? "under" : "over", until: L.time + 7, pts: [] };
    this.passes[dig ? "under" : "over"]++;
    this.watch(this.pass);
  }
  private crossing(fx: number, fz: number) {
    const reach = this.R * 10.5;
    let best: Omit<Pass, "mode" | "until" | "pts"> | null = null,
      bt = reach;
    for (const m of this.mates()) {
      if (m !== this && Math.hypot(m.x - this.x, m.z - this.z) > m.length + reach) continue;
      if (m !== this && m.under !== this.under) continue;
      const b = m.body;
      // my own body counts too, once it is far enough back to be crossed
      const i0 = m === this ? Math.ceil((this.rho * 3.4) / (this.R * this.sp.pitch * 2)) : 1;
      for (let i = i0 * BODY; i < b.length - BODY; i += BODY) {
        const px = b[i],
          pz = b[i + 2],
          ex = b[i + BODY] - px,
          ez = b[i + BODY + 2] - pz,
          den = fx * ez - fz * ex,
          l = Math.hypot(ex, ez);
        if (l < 0.05 || Math.abs(den) / l < 0.42) continue;
        const t = ((px - this.x) * ez - (pz - this.z) * ex) / den,
          u = ((px - this.x) * fz - (pz - this.z) * fx) / den;
        if (t < 0 || t > bt || u < -0.15 || u > 1.15) continue;
        const y = b[i + 1] + (b[i + BODY + 1] - b[i + 1]) * clamp(u, 0, 1);
        if (Math.abs(y - this.y) > this.R * 6) continue;
        bt = t;
        best = { m, x: this.x + fx * t, z: this.z + fz * t, y, r: b[i + 3] };
      }
    }
    return best;
  }
  /** Keep an eye on the stretch of body being crossed; it may still be moving. */
  private watch(p: Pass) {
    p.pts.length = 0;
    const b = p.m.body;
    let bd = 1e9;
    for (let i = p.m === this ? BODY * 8 : 0; i < b.length; i += BODY) {
      const d = Math.hypot(b[i] - p.x, b[i + 2] - p.z);
      if (d > this.R * 13) continue;
      p.pts.push(b[i], b[i + 1], b[i + 2], b[i + 3]);
      if (d < bd) {
        bd = d;
        p.y = b[i + 1];
        p.r = b[i + 3];
      }
    }
  }
  private duckAngle(p: Pass) {
    const need = this.y - (p.y - (this.R + p.r) * 1.1);
    return Math.acos(clamp(1 - need / (2 * this.rho), 0.45, 0.98));
  }
  private duckRun(p: Pass) {
    return 2 * this.rho * Math.sin(this.duckAngle(p));
  }
  private duck(p: Pass) {
    const b = this.duckAngle(p),
      rho = this.rho;
    const t = this.turtle();
    t.arc(-b, rho).arc(0, rho).go(this.R * 0.6).arc(b, rho).arc(0, rho);
    t.land(this.rideY(t.x, t.z));
    const v = Math.max(9, this.speed);
    const g = this.goal;
    this.follow(t.pts, () => v, () => (this.goal = g));
  }

  /** Coils left hanging once the body slows down sink onto the ground or onto the body below. */
  private settle(dt: number) {
    const k = 1 - smooth(4, 10, this.speed);
    this.settleT -= dt;
    if (k <= 0.05 || this.settleT > 0) return;
    this.settleT = 0.05;
    const L = this.level,
      ride = this.sp.ride;
    const mates = this.mates();
    this.trail.settle(this.R * 4, 0.05 * 5.5 * k, (x, y, z, s) => {
      const r = this.radiusAt(s),
        h = L.heightAt(x, z);
      if (y < h) return y;
      const g = Math.max(L.groundAt(x, z) + ride * r, L.water > h + r * 0.6 ? L.water + r * 0.12 : -999);
      if (y - g < r * 0.35) return Math.min(y, g);
      let top = g;
      for (const m of mates) {
        if (m === this) continue;
        const b = m.body;
        if (Math.abs(b[0] - x) > m.length || Math.abs(b[2] - z) > m.length) continue;
        for (let i = 0; i < b.length; i += BODY) {
          const S = r + b[i + 3],
            d2 = (b[i] - x) ** 2 + (b[i + 2] - z) ** 2;
          if (d2 < S * S && b[i + 1] < y) top = Math.max(top, b[i + 1] + Math.sqrt(S * S - d2));
        }
      }
      return Math.min(y, top);
    });
  }
  radiusAt(s: number) {
    const i = clamp(Math.round((s / this.length) * this.rad.length), 0, this.rad.length - 1);
    return this.rad[i];
  }

  // ---------------------------------------------------------------- rails
  private moveRail(dt: number) {
    const r = this.rail!;
    this.speed = damp(this.speed, r.v(r.s / r.len), 6, dt);
    let left = this.speed * dt;
    while (left > 0 && this.rail === r) {
      const d = Math.min(left, 0.8);
      left -= d;
      r.s += d;
      const f = clamp(r.s / STEP, 0, r.n - 1.001),
        i = f | 0,
        t = f - i,
        a = i * RAIL,
        b = a + RAIL,
        p = r.p;
      const q = (k: number) => p[a + k] + (p[b + k] - p[a + k]) * t;
      this.setHead(q(0), q(1), q(2), q(3), q(4), q(5), r.grip ? 1 : 0);
      while (r.cues.length && r.cues[0].s <= r.s) r.cues.shift()!.fn();
      if (r.s >= r.len) {
        this.rail = null;
        this.yaw = this.steerYaw = Math.atan2(this.dx, this.dz);
        this.pitch = Math.asin(clamp(this.dy, -1, 1));
        this.steerT = 0.1;
        this.wave = 0;
        this.loose = 0;
        this.under = this.y < this.level.coverAt(this.x, this.z) - this.R * 0.6;
        r.done?.();
      }
    }
  }
  protected turtle() {
    return new Turtle(this.x, this.y, this.z, Math.atan2(this.dx, this.dz), Math.asin(clamp(this.dy, -1, 1)));
  }
  /** Commit to a route of evenly spaced samples. `cues` fire at fractions of its length. */
  protected follow(pts: number[], v: (u: number) => number, done?: () => void, cues: { u: number; fn: () => void }[] = [], grip = false, rho = this.rho) {
    pts = relax(pts, rho);
    const n = pts.length / RAIL;
    if (n < 3) return;
    const len = (n - 1) * STEP;
    this.rail = { p: pts, n, len, s: 0, v, done, cues: cues.map((c) => ({ s: c.u * len, fn: c.fn })), grip };
    this.goal = null;
    this.pass = null;
  }
  /** Smooth route through control points, opened up wherever it would bend tighter than `rho`. */
  protected track(ctrl: number[][], v: (u: number) => number, done?: () => void, cues: { u: number; fn: () => void }[] = [], rho = this.rho, grip = false) {
    // the phantom first point makes the curve leave exactly along the body
    const c0 = ctrl[0],
      k = 2 * Math.hypot(c0[0] - this.x, c0[1] - this.y, c0[2] - this.z);
    const C = [[c0[0] - this.dx * k, c0[1] - this.dy * k, c0[2] - this.dz * k, this.nx, this.ny, this.nz], [this.x, this.y, this.z, this.nx, this.ny, this.nz], ...ctrl];
    const e = C[C.length - 1],
      f = C[C.length - 2];
    C.push([e[0] * 2 - f[0], e[1] * 2 - f[1], e[2] * 2 - f[2], e[3], e[4], e[5]]);
    const raw: number[] = [];
    for (let i = 1; i < C.length - 2; i++) {
      const [a, b, c, d] = [C[i - 1], C[i], C[i + 1], C[i + 2]];
      const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 0.5));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const t = j / n,
          t2 = t * t,
          t3 = t2 * t;
        for (let q = 0; q < 3; q++) raw.push(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3));
        for (let q = 3; q < 6; q++) raw.push(lerp(b[q], c[q], t));
      }
    }
    this.follow(resample(raw), v, done, cues, grip, rho);
  }
  clearLine(ax: number, az: number, bx: number, bz: number, pad = 1.1) {
    for (const p of this.level.pillars) if (segDist(p.x, p.z, ax, az, bx, bz) < p.r + this.R * pad) return false;
    return true;
  }
  /** Yaw changes that keep the next `run` metres inside the arena and clear of rock, straightest first. */
  private swerves(x: number, z: number, yaw: number, run: number) {
    const out: number[] = [];
    for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) {
      const ex = x + Math.sin(yaw + o * 0.6) * run,
        ez = z + Math.cos(yaw + o * 0.6) * run;
      if (Math.abs(ex) < 200 && Math.abs(ez) < 200 && this.clearLine(x, z, ex, ez)) out.push(o);
    }
    if (!out.length) out.push(clamp(wrapA(Math.atan2(-x, -z) - yaw), -1.8, 1.8));
    return out;
  }
  /** How much of a route would run through other bodies, from metre `from` onward. */
  private clash(pts: number[], from: number) {
    let n = 0;
    const near = this.mates().filter((m) => m !== this && Math.hypot(m.x - this.x, m.z - this.z) < m.length + 60);
    if (!near.length) return 0;
    for (let i = Math.ceil(from / STEP) * RAIL; i < pts.length; i += RAIL * 4) {
      const x = pts[i],
        y = pts[i + 1],
        z = pts[i + 2];
      for (const m of near) {
        const b = m.body;
        for (let k = 0; k < b.length; k += BODY) {
          const S = (this.R + b[k + 3]) * 0.95,
            dx = b[k] - x,
            dy = b[k + 1] - y,
            dz = b[k + 2] - z;
          if (dx * dx + dy * dy + dz * dz < S * S) {
            n++;
            break;
          }
        }
      }
    }
    return n;
  }
  /** Try each way round and keep the one that meets the fewest bodies. */
  private clearest(turns: number[], from: number, build: (turn: number) => Turtle) {
    let best: Turtle | null = null,
      bs = 1e9;
    for (const o of turns) {
      const t = build(o),
        s = this.clash(t.pts, from) + Math.abs(o) * 0.4;
      if (s < bs) {
        bs = s;
        best = t;
      }
      if (s < 0.5) break;
    }
    return best!;
  }
  /** Go below: a short rear-up, a plunge, then level out. */
  protected dive(done?: () => void) {
    const rho = this.rho,
      v = Math.max(10, this.speed),
      p0 = Math.asin(clamp(this.dy, -1, 1));
    const build = (y1: number, turn: number) => {
      const hop = 0.24;
      for (let b = 0.98; ; b -= 0.06) {
        const L = (this.y + climbOf(p0, hop, rho) + climbOf(hop, -b, rho) + climbOf(-b, 0, rho) - y1) / Math.sin(b);
        if (L < 0 && b > 0.35) continue;
        return this.turtle().arc(hop, rho).arc(-b, rho, turn).go(Math.max(0, L)).arc(0, rho);
      }
    };
    const t = this.clearest(this.swerves(this.x, this.z, Math.atan2(this.dx, this.dz), rho * 2.6), this.R * 2, (o) => {
      const q = build(this.deepY(this.x + this.dx * rho * 2, this.z + this.dz * rho * 2), o),
        r = build(this.deepY(q.x, q.z), o);
      return r.land(this.deepY(r.x, r.z));
    });
    this.follow(t.pts, (u) => lerp(v, 19, u), done);
  }
  /** Come up: a rising arc that rolls over onto the ground. */
  protected emerge(done?: () => void) {
    const rho = this.rho,
      p0 = Math.asin(clamp(this.dy, -1, 1)),
      b = 0.42;
    const build = (y1: number, turn: number) => {
      for (let a = 0.92; ; a -= 0.06) {
        const L = (y1 - this.y - climbOf(p0, a, rho) - climbOf(a, -b, rho) - climbOf(-b, 0, rho)) / Math.sin(a);
        if (L < 0 && a > 0.4) continue;
        return this.turtle().arc(a, rho).go(Math.max(0, L)).arc(-b, rho, turn).arc(0, rho);
      }
    };
    const t = this.clearest(this.swerves(this.x, this.z, Math.atan2(this.dx, this.dz), rho * 2.8), this.R * 2, (o) => {
      const q = build(this.rideY(this.x + this.dx * rho * 2, this.z + this.dz * rho * 2), o),
        r = build(this.rideY(q.x, q.z), o);
      return r.land(this.rideY(r.x, r.z));
    });
    this.follow(t.pts, (u) => 14 + 5 * Math.sin(u * 3), done);
  }
  /**
   * Eruption: level run underground, a rising arc that breaks the surface at the
   * target, over the top, and back into the ground. Null when it is not lined up.
   */
  protected eruption(tx: number, tz: number, crest: number) {
    const L = this.level,
      rho = this.rho,
      R = this.R,
      yaw0 = Math.atan2(this.dx, this.dz),
      yaw = Math.atan2(tx - this.x, tz - this.z),
      D = Math.hypot(tx - this.x, tz - this.z),
      off = wrapA(yaw - yaw0);
    if (Math.abs(off) > 0.5) return null;
    const p0 = Math.asin(clamp(this.dy, -1, 1)),
      up = L.coverAt(tx, tz) - this.y;
    for (let a = 1.36; a > 0.5; a -= 0.05) {
      const L1 = (up - climbOf(p0, a, rho)) / Math.sin(a);
      if (L1 < 0) continue;
      const lead = D - runOf(p0, a, rho) - L1 * Math.cos(a);
      if (lead < -R * 0.8) return null;
      const first = Math.max(0, lead),
        arc = Math.abs(a - p0) * rho,
        share = first / (first + arc),
        down = Math.min(a, 1.12),
        surface = first + arc + L1;
      // Leap over whoever is in the way: try wider and wider arcs, each with every way round.
      let best: { t: Turtle; apex: number } | null = null,
        bs = 1e9;
      for (const wide of [1, 1.45, 1.9]) {
        const top = rho * wide;
        for (const sway of this.swerves(tx, tz, yaw, top * 2 + rho)) {
          const t = this.turtle();
          t.go(first, 0, off * share).arc(a, rho, off * (1 - share)).go(L1).go(R * crest).arc(-down, top, sway);
          const y1 = this.deepY(t.x + Math.sin(t.yaw) * rho * 1.2, t.z + Math.cos(t.yaw) * rho * 1.2);
          t.go(Math.max(0, (t.y + climbOf(-down, 0, rho) - y1) / Math.sin(down))).arc(0, rho);
          t.land(this.deepY(t.x, t.z));
          const s = this.clash(t.pts, surface + R) + Math.abs(sway) * 0.4 + (wide - 1) * 0.8;
          if (s < bs) {
            bs = s;
            best = { t, apex: surface + R * crest + a * top };
          }
          if (s < 0.5) break;
        }
        if (bs < 1.5) break;
      }
      if (!best) return null;
      return { pts: best.t.pts, surface, apex: best.apex, len: (best.t.pts.length / RAIL - 1) * STEP };
    }
    return null;
  }

  /**
   * Travel order. Handles surfacing and burrowing on the way; returns the
   * ground distance left to go.
   */
  protected go(x: number, z: number, pace: number, deep: boolean, dt: number, boost: number) {
    const d = Math.hypot(x - this.x, z - this.z);
    if (this.rail) return d;
    const can = this.canDeep(this.x, this.z);
    if (deep && can && !this.under) {
      if (d > this.rho * 2.4 && Math.abs(wrapA(Math.atan2(x - this.x, z - this.z) - this.yaw)) < 1) {
        this.dive();
        return d;
      }
    } else if ((!deep || !can) && this.under) {
      this.emerge();
      return d;
    }
    this.goal = { x, z };
    const s = this.under ? (this.wet ? this.sp.speed[2] : this.sp.speed[1]) : this.wet ? this.sp.speed[2] : this.sp.speed[0];
    const load = 1 - 0.3 * sat(Math.abs(wrapA(this.steerYaw - this.yaw)) / 1.4);
    this.speed = damp(this.speed, s * pace * this.genome.speed * boost * load, 1.9, dt);
    return d;
  }
  protected halt() {
    if (!this.rail) this.goal = null;
  }

  // ---------------------------------------------------------------- coiling and rings
  protected sites(): CoilSite[] {
    const L = this.level,
      R = this.R,
      out: CoilSite[] = [];
    for (const p of L.pillars) {
      if (p.r + R < R * 3.3) continue;
      out.push({ x: p.x, z: p.z, base: p.baseY, h: p.kind === "elder" ? p.h * 0.62 : p.h, open: p.kind !== "elder" && p.kind !== "ice", building: -1, key: "p" + p.id, radius: (y) => p.r * pillarProfile(p.kind, clamp((y - p.baseY) / p.h, 0, 1)) });
    }
    for (const b of L.buildings) {
      if (b.collapsed || b.fall || b.ny < 6 || b.alive < b.total * 0.6) continue;
      const hx = (b.nx * b.cw) / 2,
        hz = (b.nz * b.cw) / 2;
      if (Math.max(hx, hz) > 11 || Math.min(hx, hz) < R * 1.9) continue;
      // a rounded square a little proud of the walls, so corners are taken in arcs
      out.push({ x: b.x, z: b.z, base: b.y, h: b.ny * b.ch, open: true, building: b.id, key: "b" + b.id, radius: (_y, a) => 1.07 / Math.cbrt(Math.abs(Math.cos(a) / hx) ** 3 + Math.abs(Math.sin(a) / hz) ** 3) });
    }
    return out;
  }
  protected climb(s: CoilSite, side: number, done: () => void) {
    const L = this.level,
      R = this.R;
    const a0 = Math.atan2(this.z - s.z, this.x - s.x);
    const start = a0 + side * 1.05;
    const g = L.heightAt(s.x + Math.cos(start) * (s.radius(s.base + 2, start) + R), s.z + Math.sin(start) * (s.radius(s.base + 2, start) + R));
    const y0 = Math.max(g, L.water) + R * 0.95,
      yTop = s.base + s.h;
    const rMean = s.radius((y0 + yTop) / 2, start) + R,
      pitch = R * 2.5;
    const turns = Math.min((yTop - y0 - R * 0.4) / pitch, (this.length * 0.86) / (TAU * rMean));
    const steps = Math.max(6, Math.round(turns * 16));
    const ctrl: number[][] = [];
    let y = y0,
      a = start;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      a = start + side * f * turns * TAU;
      y = y0 + f * turns * pitch;
      const r = s.radius(y, a) + R * 1.02,
        c = Math.cos(a),
        q = Math.sin(a);
      ctrl.push([s.x + c * r, y, s.z + q * r, c, 0.12, q]);
    }
    if (s.open && s.radius(yTop, a) > R * 3.6 && y > yTop - R * 2.4) {
      // slide across the summit and hang the head over the far edge
      const r = s.radius(yTop, a);
      for (const [k, up, off] of [
        [0.55, 1.0, 0.6],
        [1.05, 1.25, 0.1],
        [1.6, 1.4, -0.95],
        [1.75, 1.0, -1.45],
      ]) {
        const b = a + side * k,
          rr = r * Math.abs(off) + (off < -0.9 ? R * 0.9 : 0);
        ctrl.push([s.x + Math.cos(b) * rr, yTop + R * up, s.z + Math.sin(b) * rr, 0, 1, 0]);
      }
    } else {
      const r = s.radius(y, a) + R;
      for (const [k, out, up] of [
        [0.4, 1.2, 0.7],
        [0.75, 3.6, 1.2],
      ]) {
        const b = a + side * k;
        ctrl.push([s.x + Math.cos(b) * (r + out * R), y + up * R, s.z + Math.sin(b) * (r + out * R), Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4]);
      }
    }
    const v = this.sp.speed[0] * 0.8 * (0.75 + 0.35 * this.sp.climb);
    this.track(ctrl, (u) => lerp(v, v * 0.55, smooth(0.75, 1, u)) * (1 - 0.6 * smooth(0.94, 1, u)), done, [], R * 3.1, true);
  }
  /**
   * Smoothest way onto a circle: the tangent point, which way round to go, and
   * how well the head is already lined up with it (1 = dead ahead).
   */
  protected ontoRing(cx: number, cz: number, r: number) {
    const px = this.x - cx,
      pz = this.z - cz,
      D = Math.hypot(px, pz),
      a = Math.atan2(pz, px),
      g = D > r * 1.03 ? Math.acos(r / D) : 0.9,
      h = Math.hypot(this.dx, this.dz) || 1;
    let best = { q: a, s: 1, x: cx, z: cz, dist: 0, aim: -2 };
    for (const s of [1, -1]) {
      const q = a + s * g,
        x = cx + Math.cos(q) * r,
        z = cz + Math.sin(q) * r,
        l = Math.hypot(x - this.x, z - this.z) || 1,
        aim = ((x - this.x) * this.dx + (z - this.z) * this.dz) / (l * h);
      if (aim > best.aim) best = { q, s, x, z, dist: l, aim };
    }
    return best;
  }
  /** Lay the body along part of a circle on the ground, entering at angle `a` and sweeping `span`. */
  protected ringRail(cx: number, cz: number, r: number, a: number, span: number, v: number, done: () => void) {
    const n = Math.max(4, Math.ceil((Math.abs(span) * r) / (this.R * 2.6))),
      ctrl: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const b = a + (span * i) / n,
        x = clamp(cx + Math.cos(b) * r, -202, 202),
        z = clamp(cz + Math.sin(b) * r, -202, 202);
      ctrl.push([x, this.backY(x, z, this.rideY(x, z)), z, 0, 1, 0]);
    }
    // where the ring meets a cliff it bores through the foot of it instead of scaling it
    const rise = this.R * 2.6 * 0.6;
    for (let i = 1; i <= n; i++) ctrl[i][1] = Math.min(ctrl[i][1], ctrl[i - 1][1] + rise);
    for (let i = n - 1; i >= 0; i--) ctrl[i][1] = Math.min(ctrl[i][1], ctrl[i + 1][1] + rise);
    this.track(ctrl, (u) => v * (1 - 0.72 * smooth(0.86, 1, u)), done);
  }
}
