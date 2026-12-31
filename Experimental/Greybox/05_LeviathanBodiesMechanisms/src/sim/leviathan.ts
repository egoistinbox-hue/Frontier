import { clamp, lerp, smooth, wrapPi, TAU, type Rng } from './rng';
import { Level, PLAY, O_BLD, O_COLUMN, O_PORTAL, O_ROCK, O_TREE, type Column } from './level';
import { SPECIES, type Genome, type SpeciesDef } from './species';

// Locomotion and the no-intersection guarantee.
//
// The body never sweeps sideways: every segment sits on the exact path the head already took.
// So if the head only ever enters space that is clear of (a) every other body, including a
// reserved strip behind each tail, and (b) this animal's own older coils, then no two bodies
// and no two coils can ever overlap. `push` is the only way forward and `free` guards it.
// Turning is curvature-limited, which covers the short stretch of neck the self-test skips.

export const STEP = 0.5;
const RESERVE = 12, CAP = 1024, MASK = CAP - 1, MAX_SEG = 150;
const YAW = [0, 0, 0.13, -0.13, 0.3, -0.3, 0.55, -0.55, 0.9, -0.9, 1.4, -1.4, 2.3, -2.3];
const PITCH = [0, 0.42, -0.42, 0.95, -0.95];
const RIDE: Record<string, number> = { hexjaw: 0.6, lotus: 0.66, tricone: 0.86, sawjaw: 0.7, stag: 0.98, iris: 0.62, centipede: 0.8 };

export type Mode = 'surface' | 'skim' | 'burrow';
/** A checked route. `col` is the column a coil is allowed to touch. */
export interface Rail { p: number[]; n: number; kind: string; v: number; i: number; col: number; wait: number }

const T3 = [0, 0, 0];
function turn(dx: number, dy: number, dz: number, tx: number, ty: number, tz: number, max: number) {
  const dot = clamp(dx * tx + dy * ty + dz * tz, -1, 1), ang = Math.acos(dot);
  if (ang <= max) {
    T3[0] = tx; T3[1] = ty; T3[2] = tz;
    return;
  }
  if (ang > 3.1) {
    // Opposed directions have no unique plane; pick a horizontal one.
    tx += dz * 0.2;
    tz -= dx * 0.2;
  }
  const s = Math.sin(Math.min(ang, 3.1)), a = Math.sin(ang - max) / s, b = Math.sin(max) / s;
  const x = dx * a + tx * b, y = dy * a + ty * b, z = dz * a + tz * b, l = 1 / Math.hypot(x, y, z);
  T3[0] = x * l; T3[1] = y * l; T3[2] = z * l;
}

export class Leviathan {
  def: SpeciesDef;
  r: number;
  len: number;
  body: number;
  headRad: number;
  turnR: number;
  /** Segment offsets behind the mouth, and their relative scale. */
  nSeg = 0;
  offs = new Float32Array(MAX_SEG + 1);
  segS = new Float32Array(MAX_SEG + 1);

  private tr = new Float32Array(CAP * 6);
  private hi = 0;
  private cnt = 0;
  private frac = 0;
  x = 0; y = 0; z = 0;
  dx = 0; dy = 0; dz = 1;
  ux = 0; uy = 1; uz = 0;
  /** Desired heading, set by `plan`. */
  wx = 0; wy = 0; wz = 1;
  /** Small neck displacement used while holding still: scanning, breathing. */
  lx = 0; ly = 0; lz = 0;
  lean = 0;
  hintX = 0; hintY = 1; hintZ = 0;

  // Collision samples along the body and its reserved tail strip.
  nb = 0;
  bx = new Float32Array(260); by = new Float32Array(260); bz = new Float32Array(260);
  minX = 0; maxX = 0; minY = 0; maxY = 0; minZ = 0; maxZ = 0;
  private sp: number;
  private skip: number;
  private res = RESERVE;
  /** The strip kept free behind the tail. Shortened while the head has to meet the tail. */
  private resMax = RESERVE;
  private margin: number;
  /** A closed or closing loop around racers. */
  noose: { x: number; z: number; r: number; closed: boolean } | null = null;
  /** Seconds of suction left, and its current strength. */
  suck = 0;
  draw = 0;

  mode: Mode = 'burrow';
  v = 0;
  vWant = 10;
  travel = 0;
  rail: Rail | null = null;
  hold = false;
  back = 0;
  jam = 0;
  jams = 0;
  detour = 0;
  out = false;
  wiggle = 0.4;
  smashCost = 1;
  lane = 0;
  gx = 0; gz = 0;
  private replan = 0;

  // Presentation state the simulation owns: jaws, threat glow, sonar returns.
  gape = 0;
  bite = 0;
  alert = 0;
  stun = 0;
  roar = 0;
  shroud = 0;
  lookYaw = 0;
  lookPitch = 0;
  room = 20;
  ping: Float32Array;

  constructor(public id: number, public genome: Genome, public lv: Level, private rng: Rng) {
    this.def = SPECIES[genome.species];
    const { r, len } = genome;
    this.r = r;
    this.len = len;
    this.body = this.def.ext * r;
    // The swept radius covers the widest part that follows the head (fins, legs), not just the skull.
    this.headRad = Math.max(this.def.headR, this.def.ext) * r;
    this.turnR = this.def.turn * r;
    this.margin = 0.3 * r;
    this.sp = 0.8 * r;
    const need = (this.headRad + this.body + this.margin) / (2 * this.turnR);
    this.skip = Math.ceil((2 * this.turnR * Math.asin(Math.min(0.985, need)) + 0.6 * r) / this.sp);
    let o = this.def.headLen * r;
    while (o < len && this.nSeg < MAX_SEG) {
      const u = o / len;
      const s = (0.85 + 0.15 * smooth(0, 0.12, u)) * (1 - 0.72 * Math.pow(smooth(0.42, 1.02, u), 1.15));
      this.offs[this.nSeg] = o;
      this.segS[this.nSeg++] = s;
      o += this.def.seg * r * s;
    }
    this.ping = new Float32Array(this.nSeg + 1);
    this.smashCost = 2.4 - 2.2 * this.def.demolish;
  }

  // ───────────────────────── placement

  /** Curl the body underground on a wide arc that touches nothing else. */
  spawn(lane: number): boolean {
    this.lane = lane;
    const { rng, lv } = this;
    for (let k = 0; k < 60; k++) {
      const cx = rng.range(-110, 110), cz = rng.range(-110, 110), R = Math.max(rng.range(38, 60), (this.len + RESERVE + 44) / TAU), a0 = rng.f() * TAU, sg = rng.sign();
      if (Math.abs(cx) + R > PLAY || Math.abs(cz) + R > PLAY) continue;
      const n = Math.ceil((this.len + RESERVE + 30) / STEP);
      this.cnt = 0;
      this.hi = -1;
      for (let i = n; i >= 0; i--) {
        const a = a0 - (sg * i * STEP) / R, x = cx + R * Math.cos(a), z = cz + R * Math.sin(a);
        this.x = x;
        this.z = z;
        this.y = this.tunnelY(lv, x, z);
        this.store();
      }
      const b = ((this.hi - 1) & MASK) * 6;
      const ex = this.x - this.tr[b], ey = this.y - this.tr[b + 1], ez = this.z - this.tr[b + 2], l = Math.hypot(ex, ey, ez);
      this.dx = this.wx = ex / l;
      this.dy = this.wy = ey / l;
      this.dz = this.wz = ez / l;
      this.frac = 0;
      this.res = RESERVE;
      this.sample();
      let ok = true;
      for (let i = 0; i < this.nb && ok; i++) ok = this.others(this.bx[i], this.by[i], this.bz[i], this.body, 9) > 1.5;
      if (ok) return true;
    }
    return false;
  }

  private store() {
    this.hi = (this.hi + 1) & MASK;
    const k = this.hi * 6, t = this.tr;
    t[k] = this.x; t[k + 1] = this.y; t[k + 2] = this.z;
    t[k + 3] = this.ux; t[k + 4] = this.uy; t[k + 5] = this.uz;
    if (this.cnt < CAP) this.cnt++;
  }

  /** Centreline and dorsal direction at arc distance `o` behind the mouth. Writes six values. */
  at(o: number, out: number[] | Float32Array, k = 0) {
    const t = this.tr;
    let ax = this.x, ay = this.y, az = this.z, au = this.ux, av = this.uy, aw = this.uz, b: number, f: number;
    if (o <= this.frac) {
      b = this.hi * 6;
      f = this.frac > 1e-6 ? o / this.frac : 0;
    } else {
      const u = (o - this.frac) / STEP, n = Math.min(u | 0, this.cnt - 2), a = ((this.hi - n) & MASK) * 6;
      f = Math.min(1, u - n);
      ax = t[a]; ay = t[a + 1]; az = t[a + 2]; au = t[a + 3]; av = t[a + 4]; aw = t[a + 5];
      b = ((this.hi - n - 1) & MASK) * 6;
    }
    out[k] = ax + (t[b] - ax) * f;
    out[k + 1] = ay + (t[b + 1] - ay) * f;
    out[k + 2] = az + (t[b + 2] - az) * f;
    out[k + 3] = au + (t[b + 3] - au) * f;
    out[k + 4] = av + (t[b + 4] - av) * f;
    out[k + 5] = aw + (t[b + 5] - aw) * f;
    if (this.lean > 1e-4) {
      const w = 1 - o / (9 * this.r);
      if (w > 0) {
        out[k] += this.lx * w * w;
        out[k + 1] += this.ly * w * w;
        out[k + 2] += this.lz * w * w;
      }
    }
  }

  sample() {
    const s = TMP, n = (this.nb = Math.min(260, Math.floor((this.len + this.res) / this.sp) + 1));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) {
      this.at(i * this.sp, s);
      const x = (this.bx[i] = s[0]), y = (this.by[i] = s[1]), z = (this.bz[i] = s[2]);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    this.minX = x0; this.maxX = x1; this.minY = y0; this.maxY = y1; this.minZ = z0; this.maxZ = z1;
  }

  // ───────────────────────── clearance

  /** Gap between a sphere and every other leviathan. */
  others(x: number, y: number, z: number, rad: number, cap: number): number {
    let best = cap;
    for (const o of this.lv.levs) {
      if (o === this) continue;
      const m = best + rad + o.headRad + o.lean;
      if (x < o.minX - m || x > o.maxX + m || y < o.minY - m || y > o.maxY + m || z < o.minZ - m || z > o.maxZ + m) continue;
      const { bx, by, bz, nb } = o;
      for (let i = 0; i < 5; i++) {
        const g = Math.hypot(bx[i] - x, by[i] - y, bz[i] - z) - rad - (i < 3 ? o.headRad : o.body) - o.lean;
        if (g < best) best = g;
      }
      let q = 1e12;
      for (let i = 5; i < nb; i++) {
        const a = bx[i] - x, b = by[i] - y, c = bz[i] - z, d = a * a + b * b + c * c;
        if (d < q) q = d;
      }
      const g = Math.sqrt(q) - rad - o.body;
      if (g < best) best = g;
    }
    return best;
  }
  /** Gap to this animal's own coils. `ahead` is how far the head will have advanced by then. */
  own(x: number, y: number, z: number, rad: number, cap: number, ahead = 0): number {
    const { bx, by, bz, sp } = this;
    let q = 1e12;
    // The tail will have cleared out of the way by `ahead` metres, and the neck test shifts with it.
    const i0 = Math.max(0, this.skip - Math.floor(ahead / sp)), n = Math.min(this.nb, Math.ceil((this.len + this.res - ahead) / sp) + 1);
    for (let i = i0; i < n; i++) {
      const a = bx[i] - x, b = by[i] - y, c = bz[i] - z, d = a * a + b * b + c * c;
      if (d < q) q = d;
    }
    return Math.min(cap, Math.sqrt(q) - rad - this.body);
  }
  gap(x: number, y: number, z: number, rad: number, cap: number, ahead = 0) {
    const g = this.others(x, y, z, rad, cap);
    return Math.min(g, this.own(x, y, z, rad, g, ahead));
  }

  /** Solid scenery the head may not enter: cliffs, trunks too big to snap, portals. */
  private solid(x: number, y: number, z: number, ignore = -1): boolean {
    for (const oi of this.lv.near(x, z)) {
      const o = this.lv.obs[oi];
      if (o.k === O_TREE || o.k === O_BLD || (o.k === O_COLUMN && o.i === ignore) || (o.k === O_ROCK && o.r < 2.2)) continue;
      if (y - this.r > o.y1 || y + this.r < o.y0) continue;
      const m = o.r + (o.k === O_COLUMN ? this.r * 1.02 : o.k === O_PORTAL ? this.headRad * 0.7 : this.r * 0.8);
      if ((o.x - x) ** 2 + (o.z - z) ** 2 < m * m) return true;
    }
    return false;
  }

  /** Soft cost of nearby scenery: forests are threaded, buildings avoided or not by temperament. */
  private scenery(x: number, y: number, z: number): number {
    const { lv, r } = this;
    if (y < lv.height(x, z) - r * 1.3) return 0;
    let c = 0;
    for (const oi of lv.near(x, z)) {
      const o = lv.obs[oi];
      if (y - r > o.y1) continue;
      const d = Math.hypot(o.x - x, o.z - z) - o.r - this.r;
      if (o.k === O_TREE) {
        if (d < 0.6 && lv.trees[o.i].state === 0) c += 0.24;
      } else if (o.k === O_BLD) {
        if (d < 0.5 && lv.bldSolid(o.i) > 0.3) c += this.smashCost * 0.5;
      } else if (o.k !== O_ROCK || o.r > 2.2) c += clamp(1 - d / (1.8 * r), 0, 1.4) * 0.6;
    }
    return c;
  }

  // ───────────────────────── altitude

  tunnelY(lv: Level, x: number, z: number) {
    return Math.min(lv.lowAt(x, z) + 1.5, lv.height(x, z)) - (2.7 * this.r + this.lane * 8.6);
  }
  wantY(lv: Level, x: number, z: number, ahead: number) {
    if (this.mode === 'burrow') return this.tunnelY(lv, x, z);
    const g = lv.height(x, z), { r } = this;
    if (lv.water - g > 1.5 * r) return lv.water - 0.42 * r + 0.62 * r * Math.sin((this.travel + ahead) / (2.3 * r));
    if (this.mode === 'skim') return g + 0.12 * r + 1.3 * r * Math.sin((this.travel + ahead) / (2.5 * r));
    return g + RIDE[this.genome.species] * r;
  }

  // ───────────────────────── steering

  /** Sample curvature-limited arcs, reject any that would touch a body, keep the best of the rest. */
  plan(gx: number, gz: number, wide = false) {
    const { lv, r, turnR } = this;
    this.gx = gx;
    this.gz = gz;
    const hd = Math.hypot(gx - this.x, gz - this.z), yaw0 = Math.atan2(this.dx, this.dz);
    let bear = hd > 1 ? Math.atan2(gx - this.x, gz - this.z) : yaw0;
    bear += this.wiggle * Math.sin(this.travel / (2.15 * r)) * smooth(2, 9, hd / r);
    // Only a goal inside the turning circle itself cannot be reached by turning. Run on until it can;
    // for everything else commit to the turn, however sharp.
    const off = wrapPi(bear - yaw0);
    if (hd < 2 * turnR && Math.abs(off) > 0.6) {
      const sd = Math.sign(off), cx = this.x + Math.sin(yaw0 + (sd * Math.PI) / 2) * turnR, cz = this.z + Math.cos(yaw0 + (sd * Math.PI) / 2) * turnR;
      if (Math.hypot(gx - cx, gz - cz) < turnR * 0.9) bear = yaw0 + this.detour * 0.4;
    }
    const H = clamp(this.v * 1.2, 5 * r, 11 * r), N = 6, ds = H / N, max = ds / turnR, rad = this.headRad;
    let best = -1e9, bx = this.dx, by = this.dy, bz = this.dz, clearBest = N;
    // Doubling back may mean diving under its own coils, so consider steeper routes then.
    const np = wide || (Math.abs(off) > 1 && hd < 70) ? 5 : 3;
    for (let a = 0; a < YAW.length; a++) {
      const yaw = a === 0 ? bear : yaw0 + YAW[a] + (wide ? this.detour * 0.5 : 0);
      const sy = Math.sin(yaw), cy = Math.cos(yaw), la = 4 * r;
      const p0 = clamp(Math.atan2(this.wantY(lv, this.x + sy * la, this.z + cy * la, la) - this.y, la), -1, 0.95);
      for (let b = 0; b < np; b++) {
        const pit = clamp(p0 + PITCH[b], -1.25, 1.15), cp = Math.cos(pit), tx = sy * cp, ty = Math.sin(pit), tz = cy * cp;
        let x = this.x, y = this.y, z = this.z, dx = this.dx, dy = this.dy, dz = this.dz, s = 0, clear = N;
        for (let k = 1; k <= N; k++) {
          turn(dx, dy, dz, tx, ty, tz, max);
          dx = T3[0]; dy = T3[1]; dz = T3[2];
          x += dx * ds; y += dy * ds; z += dz * ds;
          const g = this.gap(x, y, z, rad, 3.2 * r, k * ds);
          if (g < this.margin || this.solid(x, y, z)) {
            clear = k - 1;
            break;
          }
          if (g < 3 * r) s -= (1 - g / (3 * r)) ** 2 * 1.5;
          s -= this.scenery(x, y, z);
          s -= (Math.min(5, Math.abs(y - this.wantY(lv, x, z, k * ds)) / r) * 1.5) / N;
          const e = Math.max(Math.abs(x), Math.abs(z)) - (PLAY - 12);
          if (e > 0) s -= e * 0.35;
        }
        if (clear < N) s -= 5 * (1 - clear / N) + (clear <= 1 ? 25 : clear === 2 ? 6 : 0);
        const ex = gx - x, ez = gz - z, el = Math.hypot(ex, ez) || 1;
        s += (2.4 * (hd - el)) / H;
        // Ending up pointed at the goal is worth as much as ending up near it.
        s += 1.5 * ((ex * dx + ez * dz) / el);
        s -= 0.45 * (1 - (tx * this.wx + ty * this.wy + tz * this.wz));
        if (s > best) (best = s), (bx = tx), (by = ty), (bz = tz), (clearBest = clear);
      }
    }
    this.wx = bx;
    this.wy = by;
    this.wz = bz;
    return clearBest;
  }

  // ───────────────────────── motion

  private moveTo(x: number, y: number, z: number, hx: number, hy: number, hz: number) {
    const ex = x - this.x, ey = y - this.y, ez = z - this.z, d = Math.hypot(ex, ey, ez);
    if (d < 1e-6) return;
    this.dx = ex / d;
    this.dy = ey / d;
    this.dz = ez / d;
    this.x = x;
    this.y = y;
    this.z = z;
    // Roll eases toward the requested dorsal direction and is frozen into the trail with the path.
    const k = Math.min(1, d * 0.13);
    let ux = lerp(this.ux, hx, k), uy = lerp(this.uy, hy, k), uz = lerp(this.uz, hz, k);
    const q = ux * this.dx + uy * this.dy + uz * this.dz;
    ux -= q * this.dx;
    uy -= q * this.dy;
    uz -= q * this.dz;
    const l = Math.hypot(ux, uy, uz);
    if (l > 0.05) (this.ux = ux / l), (this.uy = uy / l), (this.uz = uz / l);
    this.travel += d;
    if (this.res < this.resMax) this.res = Math.min(this.resMax, this.res + d);
    let b = this.hi * 6;
    this.frac = Math.hypot(x - this.tr[b], y - this.tr[b + 1], z - this.tr[b + 2]);
    if (this.frac >= STEP) {
      const f = STEP / this.frac, t = this.tr;
      const kx = this.x, ky = this.y, kz = this.z;
      this.x = lerp(t[b], kx, f);
      this.y = lerp(t[b + 1], ky, f);
      this.z = lerp(t[b + 2], kz, f);
      this.store();
      this.x = kx;
      this.y = ky;
      this.z = kz;
      b = this.hi * 6;
      this.frac = Math.hypot(kx - t[b], ky - t[b + 1], kz - t[b + 2]);
    }
  }

  /** True if the mouth may occupy this point. Moving away from an existing squeeze is allowed. */
  private free(x: number, y: number, z: number, ignore = -1): boolean {
    const g = this.gap(x, y, z, this.headRad, 6);
    if (g < this.margin * 0.45 && g < this.gap(this.x, this.y, this.z, this.headRad, 6) + 1e-3) return false;
    return !this.solid(x, y, z, ignore) || this.solid(this.x, this.y, this.z, ignore);
  }

  /** Reverse along the trail. The reserved strip behind the tail makes this safe. */
  private pull(ds: number): boolean {
    if ((this.cnt - 3) * STEP < this.len + this.res + ds) return false;
    const s = TMP;
    this.at(this.len + this.res + ds, s);
    if (this.others(s[0], s[1], s[2], this.body, 4) < this.margin * 0.3) {
      if (this.res <= 2.5) return false;
      this.res -= ds;
    }
    let left = ds;
    while (left > 0) {
      const b = this.hi * 6, t = this.tr;
      if (this.frac > left) {
        const f = left / this.frac;
        this.x = lerp(this.x, t[b], f);
        this.y = lerp(this.y, t[b + 1], f);
        this.z = lerp(this.z, t[b + 2], f);
        this.frac -= left;
        left = 0;
      } else {
        left -= this.frac;
        this.x = t[b];
        this.y = t[b + 1];
        this.z = t[b + 2];
        this.ux = t[b + 3];
        this.uy = t[b + 4];
        this.uz = t[b + 5];
        this.hi = (this.hi - 1) & MASK;
        this.cnt--;
        const c = this.hi * 6;
        this.frac = Math.hypot(this.x - t[c], this.y - t[c + 1], this.z - t[c + 2]);
      }
    }
    const c = ((this.hi - 1) & MASK) * 6, ex = this.x - this.tr[c], ey = this.y - this.tr[c + 1], ez = this.z - this.tr[c + 2], l = Math.hypot(ex, ey, ez) || 1;
    this.dx = ex / l;
    this.dy = ey / l;
    this.dz = ez / l;
    this.travel -= ds;
    return true;
  }

  release() {
    this.hold = false;
    this.rail = null;
    this.resMax = RESERVE;
    this.hintX = 0;
    this.hintY = 1;
    this.hintZ = 0;
  }

  update(dt: number, gx: number, gz: number) {
    const { lv } = this;
    if (this.suck > 0) this.suck -= dt;
    this.draw = lerp(this.draw, this.suck > 0 && this.stun <= 0 ? 1 : 0, 1 - Math.exp(-dt * 3.5));
    if (this.stun > 0) this.stun -= dt;
    for (let i = 0; i <= this.nSeg; i++) if (this.ping[i] > 0) this.ping[i] = Math.max(0, this.ping[i] - dt / 4);
    if (this.hold) {
      this.v = 0;
    } else if (this.back > 0) {
      const ds = Math.min(this.back, 8 * dt);
      this.back = this.pull(ds) ? this.back - ds : 0;
      if (this.back <= 0) this.plan(gx, gz, true);
      this.v = 0;
    } else {
      const want = this.vWant * (this.stun > 0 ? 0.25 : 1);
      this.v += clamp(want - this.v, -26 * dt, 15 * dt);
      if (this.rail) this.ride(dt);
      else {
        if ((this.replan -= dt) <= 0) {
          this.replan = 0.09 + this.rng.f() * 0.03;
          const c = this.plan(gx, gz, this.detour !== 0);
          // Approaching a dead end: brake so there is room left to turn.
          if (c <= 2) this.v *= 0.7;
        }
        if (this.detour) this.detour = Math.abs(this.detour) < 0.05 ? 0 : this.detour * (1 - dt * 0.6);
        this.roam(dt);
      }
    }
    this.sway(dt);
    this.sample();
    this.surfaceEvents();
    if (this.out && this.v > 1) {
      const n = lv.smash(this.x, this.y, this.z, this.headRad * 0.95, this.dx * this.v, this.dy * this.v, this.dz * this.v);
      if (n) this.v *= 0.93;
      lv.knock(this.x, this.y, this.z, this.r * 1.15, this.dx, this.dz);
    }
    this.room = this.gap(this.x + this.lx, this.y + this.ly, this.z + this.lz, 0, 20);
  }

  private roam(dt: number) {
    let left = this.v * dt;
    while (left > 1e-5) {
      const ds = Math.min(STEP * 0.9, left);
      left -= ds;
      turn(this.dx, this.dy, this.dz, this.wx, this.wy, this.wz, ds / this.turnR);
      const x = this.x + T3[0] * ds, y = this.y + T3[1] * ds, z = this.z + T3[2] * ds;
      if (!this.free(x, y, z)) {
        this.v = 0;
        this.jam += dt;
        if (this.jam > 0.22) {
          this.jam = 0;
          this.jams++;
          this.back = (2 + Math.min(3, this.jams % 4)) * this.r;
          this.detour = this.rng.sign() * (0.8 + this.rng.f());
          if (this.jams % 3 === 0) this.mode = 'burrow';
        }
        return;
      }
      this.moveTo(x, y, z, this.hintX, this.hintY, this.hintZ);
    }
    this.jam = 0;
    if (this.travel % 40 < 0.5) this.jams = 0;
  }

  private ride(dt: number) {
    const R = this.rail!, p = R.p;
    let left = this.v * dt;
    while (left > 1e-5) {
      if (R.i >= R.n) {
        if (R.kind === 'coil' || R.kind === 'ring' || R.kind === 'peek' || R.kind === 'noose') this.hold = true;
        this.rail = null;
        this.wx = this.dx;
        this.wy = this.dy;
        this.wz = this.dz;
        return;
      }
      const k = R.i * 6, ex = p[k] - this.x, ey = p[k + 1] - this.y, ez = p[k + 2] - this.z, d = Math.hypot(ex, ey, ez);
      const ds = Math.min(d, left, STEP * 0.9);
      if (d < 1e-4) {
        R.i++;
        continue;
      }
      const x = this.x + (ex / d) * ds, y = this.y + (ey / d) * ds, z = this.z + (ez / d) * ds;
      if (!this.free(x, y, z, R.col)) {
        // Something moved into the way since the route was checked: wait, then give it up.
        this.v = 0;
        if ((R.wait += dt) > 0.7) {
          this.release();
          this.back = 2.5 * this.r;
        }
        return;
      }
      this.moveTo(x, y, z, p[k + 3], p[k + 4], p[k + 5]);
      left -= ds;
      if (ds >= d - 1e-6) R.i++;
    }
    if (R.kind === 'breach') {
      const climb = Math.max(0, this.y - lvHeight(this.lv, this.x, this.z));
      this.vWant = Math.sqrt(Math.max(200, R.v * R.v - 17 * climb));
    } else this.vWant = R.v;
  }

  /** While holding, the neck drifts so the animal reads as alive. Checked like any other move. */
  private sway(dt: number) {
    const s = this.sw;
    s.t += dt;
    const on = this.hold ? 1 : 0, amp = 0.75 * this.r * on;
    const sx = this.dy * this.uz - this.dz * this.uy, sy = this.dz * this.ux - this.dx * this.uz, sz = this.dx * this.uy - this.dy * this.ux;
    const a = Math.sin(s.t * 0.55 + this.id) * amp, b = (0.4 + 0.6 * Math.sin(s.t * 0.37 + this.id * 2)) * amp * 0.6;
    const k = 1 - Math.exp(-dt * 1.4);
    const nx = lerp(this.lx, sx * a + this.ux * b, k), ny = lerp(this.ly, sy * a + this.uy * b, k), nz = lerp(this.lz, sz * a + this.uz * b, k);
    if (on) {
      const p = TMP;
      if (this.gap(this.x + nx, this.y + ny, this.z + nz, this.headRad, 5) < this.margin) return;
      for (const o of [2.4, 4.8]) {
        const w = (1 - o / 9) ** 2;
        this.at(o * this.r, p);
        if (this.others(p[0] + (nx - this.lx) * w, p[1] + (ny - this.ly) * w, p[2] + (nz - this.lz) * w, this.body, 5) < this.margin) return;
      }
    }
    this.lx = nx;
    this.ly = ny;
    this.lz = nz;
    this.lean = Math.hypot(nx, ny, nz);
  }
  private sw = { t: 0 };

  private surfaceEvents() {
    const { lv } = this, g = lv.height(this.x, this.z), wet = lv.water > g + this.r;
    if (!this.out && this.y > g + 0.1 * this.r) {
      this.out = true;
      lv.events.push({ k: wet ? 'splash' : 'emerge', x: this.x, y: wet ? lv.water : g, z: this.z, a: this.body, b: this.v, c: this.dy, id: this.id });
    } else if (this.out && this.y < g - 0.8 * this.r) {
      this.out = false;
      lv.events.push({ k: 'dive', x: this.x, y: g, z: this.z, a: this.body, b: this.v, c: -this.dy, id: this.id });
    }
  }

  // ───────────────────────── planned manoeuvres

  /** Pure pursuit through waypoints [x, y, z, upX, upY, upZ], then a full clearance check. */
  private trace(wp: number[][], kind: string, v: number, ignore = -1, tol = 0.9 * this.r, enough = 1e9): boolean {
    let x = this.x, y = this.y, z = this.z, dx = this.dx, dy = this.dy, dz = this.dz;
    const p: number[] = [], R = this.turnR, rad = this.headRad;
    let w = 0, since = 0;
    for (let n = 0; n < 700; n++) {
      let ex = 0, ey = 0, ez = 0, d = 0;
      for (;;) {
        ex = wp[w][0] - x;
        ey = wp[w][1] - y;
        ez = wp[w][2] - z;
        d = Math.hypot(ex, ey, ez);
        if (w < wp.length - 1 && (d < tol || (d < 2 * R && ex * dx + ey * dy + ez * dz < 0))) (w++, (since = n));
        else break;
      }
      if (w === wp.length - 1 && (d < 1 || (d < 2 * R && ex * dx + ey * dy + ez * dz < 0))) break;
      if (n - since > 260) return false;
      turn(dx, dy, dz, ex / d, ey / d, ez / d, STEP / R);
      dx = T3[0]; dy = T3[1]; dz = T3[2];
      x += dx * STEP; y += dy * STEP; z += dz * STEP;
      if (Math.abs(x) > PLAY + 6 || Math.abs(z) > PLAY + 6) return false;
      const m = p.length / 6;
      if (m % 2 === 0) {
        // A noose only has to come far enough round to seal against its own flank or tail.
        if (this.gap(x, y, z, rad, 4, (m + 1) * STEP) < this.margin || this.solid(x, y, z, ignore)) {
          if (m >= enough) break;
          return false;
        }
        // …and against the part of this same route that the body will still be lying on.
        const lag = Math.ceil((this.skip * this.sp) / STEP), min2 = (rad + this.body + this.margin) ** 2;
        let shut = false;
        for (let j = Math.max(0, m - Math.floor((this.len + this.resMax) / STEP)); j < m - lag; j += 3) {
          const a = p[j * 6] - x, b = p[j * 6 + 1] - y, c = p[j * 6 + 2] - z;
          if (a * a + b * b + c * c >= min2) continue;
          if (m < enough) return false;
          shut = true;
          break;
        }
        if (shut) break;
      }
      p.push(x, y, z, wp[w][3], wp[w][4], wp[w][5]);
    }
    if (p.length < 60) return false;
    this.hold = false;
    this.rail = { p, n: p.length / 6, kind, v, i: 0, col: ignore, wait: 0 };
    return true;
  }

  /** Quarter-turn up through the target, over in an arch, quarter-turn back underground. */
  breach(tx: number, tz: number, big: number): boolean {
    const { lv, r } = this, hx0 = tx - this.x, hz0 = tz - this.z, d = Math.hypot(hx0, hz0);
    const Rq = Math.max(this.turnR * 1.2, 9), a = Math.max(this.turnR * 1.12, lerp(9, 14, big)), H = lerp(3.8, 7.4, big) * r;
    if (d < Rq + 3) return false;
    const hx = hx0 / d, hz = hz0 / d, g0 = lv.height(tx, tz), ex = tx + hx * 2 * a, ez = tz + hz * 2 * a;
    if (Math.abs(ex + hx * Rq) > PLAY || Math.abs(ez + hz * Rq) > PLAY) return false;
    const g1 = lv.height(ex, ez);
    if (Math.abs(g1 - g0) > 9) return false;
    const wp: number[][] = [];
    const put = (f: number, y: number, ux: number, uy: number) => wp.push([tx + hx * f, y, tz + hz * f, hx * ux, uy, hz * ux]);
    put(-Rq - 4, g0 - Rq, 0, 1);
    for (let k = 1; k <= 5; k++) {
      const s = (k / 5) * (Math.PI / 2);
      put(-Rq + Rq * Math.sin(s), g0 - Rq * Math.cos(s), -Math.sin(s), Math.cos(s));
    }
    for (let k = 1; k <= 12; k++) {
      const s = (k / 12) * Math.PI;
      put(a - a * Math.cos(s), lerp(g0, g1, k / 12) + H * Math.sin(s), -Math.cos(s), Math.sin(s) + 0.05);
    }
    for (let k = 1; k <= 5; k++) {
      const s = (k / 5) * (Math.PI / 2);
      put(2 * a + Rq * (1 - Math.cos(s)), g1 - Rq * Math.sin(s), Math.cos(s), Math.sin(s));
    }
    return this.trace(wp, 'breach', 27);
  }

  /** Helical climb. Pitch always exceeds body diameter, so the coils cannot touch. */
  coil(c: Column): boolean {
    const { lv, r } = this;
    const Rc = Math.max(c.r + r * 1.12 + 0.4, this.turnR * 1.04), D = Math.hypot(this.x - c.x, this.z - c.z);
    if (D < Rc + 3) return false;
    const th = Math.atan2(this.z - c.z, this.x - c.x), sg = this.dx * -Math.sin(th) + this.dz * Math.cos(th) > 0 ? 1 : -1;
    const t0 = th + sg * Math.acos(Rc / D), turns0 = (this.len * 0.86) / (TAU * Rc), top = c.h - 0.5 * r;
    const pitch = clamp(top / turns0, 2 * this.body + this.margin + 1.1, 24), turns = Math.min(turns0, top / pitch);
    if (turns < 0.75) return false;
    const wp: number[][] = [], n = Math.ceil(turns * 26);
    const base = lv.height(c.x + Rc * Math.cos(t0), c.z + Rc * Math.sin(t0)) + 0.9 * r;
    for (let k = 0; k <= n; k++) {
      const u = k / 26, a = t0 + sg * u * TAU, x = Math.cos(a), z = Math.sin(a);
      const y = base + pitch * (u - 0.1 * (1 - Math.exp(-u * 10)));
      wp.push([c.x + x * Rc, Math.max(y, lv.height(c.x + x * Rc, c.z + z * Rc) + 0.8 * r), c.z + z * Rc, x, 0.12, z]);
    }
    const l = wp[wp.length - 1], a = t0 + sg * (n / 26) * TAU, tx = -Math.sin(a) * sg, tz = Math.cos(a) * sg;
    const ox = Math.cos(a), oz = Math.sin(a);
    for (const [f, o, h] of [[2.4, 0.7, 0.6], [4.4, 2.2, 0.9]]) wp.push([l[0] + (tx * f + ox * o) * r, l[1] + h * r, l[2] + (tz * f + oz * o) * r, ox * 0.4, 1, oz * 0.4]);
    return this.trace(wp, 'coil', 15, lv.columns.indexOf(c), 0.75 * r);
  }

  /**
   * Start circling from the current heading so that the target is inside, then close head to tail.
   * A route is only taken if the head reaches the target's way out before the target does.
   */
  encircle(cars: { x: number; z: number; vx: number; vz: number; main: boolean }[]): boolean {
    const hl = Math.hypot(this.dx, this.dz);
    if (hl < 0.8 || this.rail || this.hold) return false;
    const hx = this.dx / hl, hz = this.dz / hl, V = 43, full = clamp((this.len * 0.97 + this.headRad + this.body + 3) / TAU, 13, 32);
    const picks: { q: number; s: number; x: number; z: number; R: number; a: number; sg: number }[] = [];
    for (const s of [0, 7, 15, 25])
      for (const side of [-1, 1])
        for (const R of [full, Math.max(this.body + 8, full * 0.8), Math.max(this.body + 8, full * 0.6)]) {
          const x = this.x + hx * s - hz * side * R, z = this.z + hz * s + hx * side * R;
          if (Math.abs(x) + R > PLAY || Math.abs(z) + R > PLAY) continue;
          const a = Math.atan2(this.z + hz * s - z, this.x + hx * s - x), sg = hx * -Math.sin(a) + hz * Math.cos(a) > 0 ? 1 : -1;
          let q = 0;
          for (const c of cars) {
            const ox = c.x - x, oz = c.z - z, in2 = ox * ox + oz * oz, lim = R - this.body - 1.5;
            if (in2 > lim * lim) continue;
            const v2 = c.vx * c.vx + c.vz * c.vz;
            let ok = true;
            if (v2 > 9) {
              const b = (ox * c.vx + oz * c.vz) / v2, t = -b + Math.sqrt(Math.max(0, b * b - (in2 - R * R) / v2));
              const at = Math.atan2(oz + c.vz * t, ox + c.vx * t), arc = (((at - a) * sg) % TAU + TAU) % TAU;
              ok = (arc * R + s) / V < t + 0.25;
            }
            // The car it was chasing is worth most, but two bystanders are worth turning for as well.
            if (ok) q += c.main ? 1.2 : 0.55;
          }
          q -= s * 0.008;
          if (q >= 1) picks.push({ q, s, x, z, R, a, sg });
        }
    picks.sort((p, q) => q.q - p.q);
    // Several circles usually fit; the best one is often blocked by a cliff or an old coil.
    return picks.slice(0, 7).some((p) => this.loop(p.s, p.x, p.z, p.R, p.a, p.sg, hx, hz, V));
  }
  private loop(s: number, x: number, z: number, R: number, a: number, sg: number, hx: number, hz: number, V: number): boolean {
    const { lv, r } = this, wp: number[][] = [], n = Math.ceil((TAU * R) / 3.5), ride = RIDE[this.genome.species] * r;
    const put = (px: number, pz: number) => {
      const g = lv.height(px, pz);
      wp.push([px, g + ride, pz, 0, 1, 0]);
      return lv.water - g < 1.8 * r && Math.abs(g - this.y) < 11;
    };
    for (let k = 4; k < s; k += 4) if (!put(this.x + hx * k, this.z + hz * k)) return false;
    for (let k = 1; k <= n; k++) if (!put(x + R * Math.cos(a + (sg * TAU * k) / n), z + R * Math.sin(a + (sg * TAU * k) / n))) return false;
    const res = this.res;
    this.res = this.resMax = Math.min(res, 1.5);
    if (!this.trace(wp, 'noose', V, -1, 0.9 * r, (s + TAU * R * 0.72) / STEP)) {
      this.res = res;
      this.resMax = RESERVE;
      return false;
    }
    this.noose = { x, z, r: R, closed: false };
    return true;
  }

  /** Lie in a wall around a portal. */
  ring(x: number, z: number, Rg: number): boolean {
    const { lv, r } = this, D = Math.hypot(this.x - x, this.z - z);
    if (D < Rg + 4) return false;
    const th = Math.atan2(this.z - z, this.x - x), sg = this.dx * -Math.sin(th) + this.dz * Math.cos(th) > 0 ? 1 : -1;
    const t0 = th + sg * Math.acos(Rg / D), arc = Math.min((this.len * 0.82) / Rg, TAU - (this.headRad + this.body + 6) / Rg), n = Math.ceil((arc * Rg) / 3.5);
    const wp: number[][] = [];
    for (let k = 0; k <= n; k++) {
      const a = t0 + (sg * arc * k) / n, px = x + Rg * Math.cos(a), pz = z + Rg * Math.sin(a), g = lv.height(px, pz);
      if (lv.water - g > 2 * r) return false;
      wp.push([px, g + RIDE[this.genome.species] * r, pz, 0, 1, 0]);
    }
    return this.trace(wp, 'ring', 14);
  }

  /** Rise until only the eye is above ground, then wait. */
  peek(x: number, z: number): boolean {
    const { lv, r } = this, d = Math.hypot(x - this.x, z - this.z);
    if (d < 9) return false;
    const hx = (x - this.x) / d, hz = (z - this.z) / d, g = lv.height(x, z);
    const wp = [[x - hx * 15, g - 10, z - hz * 15, 0, 1, 0], [x - hx * 9, g - 7.4, z - hz * 9, 0, 1, 0], [x - hx * 4, g - 3.6, z - hz * 4, -hx * 0.6, 1, -hz * 0.6], [x, g - 0.35 * r, z, -hx * 0.6, 1, -hz * 0.6]];
    return this.trace(wp, 'peek', 9);
  }

  /** Leap off a perch in an arc, clear of the coils below. */
  drop(tx: number, tz: number): boolean {
    const { lv, r } = this, ex = tx - this.x, ez = tz - this.z, d = Math.hypot(ex, ez) || 1, hx = ex / d, hz = ez / d;
    const span = clamp(d, 16, 34), g = lv.height(this.x + hx * span, this.z + hz * span), h = this.y - g;
    if (h < 6 || this.dx * hx + this.dz * hz < -0.2) return false;
    const wp: number[][] = [];
    for (let k = 1; k <= 8; k++) {
      const u = k / 8;
      wp.push([this.x + hx * span * u, this.y + 2.4 * r * u * (1 - u) * 2 - h * u * u, this.z + hz * span * u, hx * u * 0.6, 1 - 0.6 * u, hz * u * 0.6]);
    }
    const f = span + Math.max(this.turnR, 9);
    wp.push([this.x + hx * (span + 3), g - 5, this.z + hz * (span + 3), hx, 0.3, hz], [this.x + hx * (f + 5), g - 9.5, this.z + hz * (f + 5), 0, 1, 0]);
    this.hold = false;
    return this.trace(wp, 'breach', 25);
  }

  /** True geometric gaps for the on-screen monitor, sampled finely: [to others, to itself]. */
  integrity(): [number, number] {
    const n = this.fine(), P = this.fp, dr = 0.4 * this.r;
    let a = 99, b = 99;
    for (const o of this.lv.levs) {
      if (o.id <= this.id) continue;
      const m = o.fine(), Q = o.fp, near = this.body + o.body + 99;
      if (this.minX - near > o.maxX || o.minX - near > this.maxX) continue;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const u = P[i * 3] - Q[j * 3], v = P[i * 3 + 1] - Q[j * 3 + 1], w = P[i * 3 + 2] - Q[j * 3 + 2], d = Math.sqrt(u * u + v * v + w * w);
          const g = d - (i < 5 ? this.headRad : this.body) - (j < 5 ? o.headRad : o.body);
          if (g < a) a = g;
        }
    }
    const lag = Math.ceil((this.skip * this.sp) / dr);
    for (let i = 0; i < n; i++)
      for (let j = i + lag; j < n; j++) {
        const u = P[i * 3] - P[j * 3], v = P[i * 3 + 1] - P[j * 3 + 1], w = P[i * 3 + 2] - P[j * 3 + 2], g = Math.sqrt(u * u + v * v + w * w) - 2 * this.body;
        if (g < b) b = g;
      }
    return [a, b];
  }
  private fp = new Float32Array(900);
  private fine() {
    const dr = 0.4 * this.r, n = Math.min(300, Math.floor(this.len / dr));
    for (let i = 0; i < n; i++) {
      this.at(i * dr, TMP);
      this.fp[i * 3] = TMP[0];
      this.fp[i * 3 + 1] = TMP[1];
      this.fp[i * 3 + 2] = TMP[2];
    }
    return n;
  }
}
const TMP = [0, 0, 0, 0, 0, 0];
const lvHeight = (lv: Level, x: number, z: number) => lv.height(x, z);
