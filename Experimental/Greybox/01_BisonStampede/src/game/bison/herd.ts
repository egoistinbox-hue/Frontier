import * as THREE from 'three';
import { Rng, TAU, angDiff, clamp, damp, lerp, noise2, rand, smooth } from '../math';
import type { Hit, Vehicle } from '../vehicle/vehicle';
import { ACTS, type ColliderGrid, type HerdMode, actAt, center, cliff, edge, half, headingAt, height } from '../world/route';
import { BisonAnimator } from './animator';
import type { BisonRenderer } from './renderer';

export type RaceMode = 'full' | 'with' | 'against';
export type HerdState = 'off' | 'graze' | 'run' | 'alert' | 'charge' | 'recover' | 'tumble' | 'rise';

/** Which way the stampede is heading at this point of the route, for the chosen race. */
export function herdMode(z: number, race: RaceMode): HerdMode {
  if (race === 'full') return ACTS[actAt(z)].herd;
  if (z < 260) return 'flank';
  return race;
}

export class Bison {
  readonly a = new BisonAnimator();
  readonly tint = new Float32Array(4);
  x = 0; z = 0; yaw = 0; speed = 0;
  /** shove velocity on top of locomotion (collisions, tumbles) */
  px = 0; pz = 0;
  vx = 0; vz = 0; yr = 0;
  scale = 2.9; mass = 820; cruise = 14; lane = 0; band = 0; bold = 0;
  dir: 1 | -1 = 1;
  state: HerdState = 'off';
  /** who the last charge was meant for, kept after the charge ends */
  meant = -1;
  t = 0; wait = 0; cool = 0; spook = 0; shy = 0; shyDir = 0; side = 0;
  vy = 0; rv = 0; pv = 0; yv = 0;
  target = -1; minD = 99; committed = false; hooked = false; tx = 0; tz = 0; pace = 14; hits = 0;
  avoid = 0; brakeFor = 0; dust = Math.random(); fury = 0; cake = 0.3;
  bull = false; alpha = false; dist = 999; hopped = 0; bumped = 0;
  constructor(readonly i: number) {}
}

export interface HerdEvents {
  hoof(kind: 0 | 1, x: number, y: number, z: number, power: number, b: Bison): void;
  hit(b: Bison, car: number, h: Hit, impulse: number, closing: number, charged: boolean): void;
  graze(b: Bison, car: number, gap: number, closing: number): void;
  hop(b: Bison, car: number): void;
  prop(b: Bison, ref: number, speed: number): void;
  threat(b: Bison): void;
  whiff(b: Bison, car: number, gap: number): void;
  crash(b: Bison, x: number, z: number, speed: number): void;
  thud(b: Bison, speed: number): void;
}
export interface HerdCtx { cars: Vehicle[]; focus: number; cam: THREE.Vector3; time: number; fury: number; race: RaceMode; chargers: boolean; player: number }

const CELL = 5.5, HASH = 2048;
const hash = (cx: number, cz: number) => (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & (HASH - 1);
/** Rivers of animals with gaps between them: five streams (metres off the centreline) that meander together. */
const STREAMS = [-25, -12.5, 0, 12.5, 25];
/** Simulated window around the player, in metres along the route. */
const BACK = 48, AHEAD = 222;

export class Herd {
  readonly list: Bison[] = [];
  readonly alpha: Bison;
  /** 0..1 felt at the player: drives camera shake, rumble audio and hopping pebbles */
  rumble = 0;
  alphaMode: 'off' | 'stalk' | 'hunt' | 'stunned' | 'leave' = 'off';
  startled = true;
  private head = new Int16Array(HASH);
  private next: Int16Array;
  private vel = { x: 0, z: 0 };
  private hit: Hit = { pen: 0, nx: 0, nz: 0, px: 0, pz: 0 };
  private chargeClock = 3;
  private r = new Rng(1717);
  private far: { x: number; z: number; lat: number; s: number; v: number; row: number; tint: number[] }[] = [];
  private farM = new Float32Array(16);

  constructor(n: number, private grid: ColliderGrid, private ev: HerdEvents, farCount: number) {
    this.next = new Int16Array(n + 1);
    const r = this.r;
    for (let i = 0; i <= n; i++) {
      const b = new Bison(i), a = b.a, k = r.next();
      b.bull = k < 0.42;
      b.scale = b.bull ? r.range(2.95, 3.3) : k < 0.86 ? r.range(2.5, 2.78) : r.range(2.05, 2.3);
      b.bold = b.bull ? r.range(0.35, 1) : r.range(0, 0.3);
      a.humpScale = b.bull ? r.range(1, 1.14) : r.range(0.86, 0.96); a.headScale = b.bull ? r.range(1, 1.08) : r.range(0.9, 0.97);
      const l = r.range(0.72, 1.12), warm = r.range(-0.08, 0.1);
      b.tint.set([l * (1 + warm), l, l * (1 - warm), 0]);
      if (k >= 0.86) b.tint.set([1.25, 0.95, 0.72, 0]);
      this.dress(b);
      this.list.push(b);
    }
    this.alpha = this.list[n];
    this.alpha.alpha = this.alpha.bull = true;
    this.alpha.scale = 4.5; this.alpha.bold = 1;
    this.alpha.tint.set([1, 1, 1, 0.82]); this.alpha.a.humpScale = 1.1; this.alpha.a.headScale = 1.06;
    this.dress(this.alpha); this.alpha.mass = 3600;
    for (let i = 0; i < farCount; i++) this.far.push({ x: 0, z: r.range(-60, 700), lat: r.sign() * r.range(8, 90), s: r.range(2.4, 3.2), v: r.range(11, 15), row: 0, tint: (() => { const l = r.range(0.65, 1.05); return [l * 1.04, l, l * 0.95, 0]; })() });
  }
  private dress(b: Bison) {
    const r = this.r, a = b.a;
    b.mass = 800 * (b.scale / 2.9) ** 3; b.cruise = r.range(13.1, 15.4);
    a.scale = b.scale; a.seed = r.range(0, 50); a.tempo = r.range(0.95, 1.06); a.vigor = r.range(0.9, 1.14); a.lead = r.next() < 0.5 ? 1 : -1; a.phase = r.next();
    a.onHoof = (k, x, y, z, p) => { if (b.dist < 95) this.ev.hoof(k, x, y, z, p, b); };
  }

  /* ---------------------------------------------------------------- population */
  reset(z: number, race: RaceMode, calm: boolean) {
    this.startled = !calm; this.chargeClock = 4; this.alphaMode = 'off';
    for (const b of this.list) { b.state = 'off'; b.wait = 0; b.a.action = ''; b.fury = 0; b.target = -1; }
    for (const b of this.list) if (!b.alpha) this.spawn(b, calm ? rand(z + 6, z + 175) : rand(z - 45, z + 225), race, null, calm);
    for (const f of this.far) f.z = z + rand(-60, 700);
  }
  private spawn(b: Bison, z: number, race: RaceMode, cars: Vehicle[] | null, calm = false) {
    const lead = cars?.[0], bias = lead ? clamp((lead.pos.x - center(lead.pos.z)) * 0.6, -15, 15) : 0;
    const mode = herdMode(z, race), share = calm ? 0.9 : mode === 'against' ? 0.52 : mode === 'boss' ? 0.55 : mode === 'flank' ? 0.92 : cliff(z) > 0.8 ? 0.62 : 0.95;
    b.wait = rand(0.5, 1.6);
    if (Math.random() > share) { b.state = 'off'; return false; }
    for (let k = 0; k < 9; k++) {
      let lane: number;
      const s = Math.floor(Math.random() * 5);
      if (mode === 'flank') { const u = Math.random(); lane = u < 0.84 ? 13 + 30 * Math.random() ** 1.15 : u < 0.92 ? rand(-36, -20) : rand(-9, 12); b.band = u < 0.84 ? 1 : 5; }
      else if (mode === 'boss') { lane = (Math.random() < 0.5 ? -1 : 1) * rand(13, 36); b.band = lane > 0 ? 6 : 7; }
      else { lane = STREAMS[s] * Math.min(1, (edge(z) - 3) / 27) + (cliff(z) < 0.6 ? bias : 0) + rand(-3.4, 3.4) * (mode === 'against' ? 0.65 : 1); b.band = s; }
      const zz = z + rand(-9, 9), room = Math.min(edge(zz) - 2, half(zz) - 4), x = center(zz) + clamp(lane + this.meander(b, zz, 0), -room, room);
      if (calm && Math.abs(x - center(zz)) < 13) continue;
      let ok = true;
      for (const o of this.list) if (o !== b && o.state !== 'off' && Math.abs(o.z - zz) < 3.4 && Math.abs(o.x - x) < 1.9) { ok = false; break; }
      if (ok && cars) for (const c of cars) if (Math.abs(c.pos.z - zz) < 16 && Math.abs(c.pos.x - x) < 7) ok = false;
      if (ok) this.grid.query(x, zz, 1.4, (c) => { if (c.solid) ok = false; });
      if (!ok) continue;
      b.lane = lane; b.x = x; b.z = zz; b.dir = mode === 'against' ? -1 : 1;
      b.yaw = calm ? rand(0, TAU) : headingAt(zz) + (b.dir < 0 ? Math.PI : 0); b.speed = calm ? 0 : b.cruise * rand(0.9, 1.05);
      b.state = calm ? 'graze' : 'run'; b.t = rand(0, 9); b.px = b.pz = b.vy = b.yr = 0; b.target = -1; b.fury = 0; b.cool = 0; b.spook = 0; b.shy = 0; b.hits = 0;
      const a = b.a; a.tumbleRoll = a.tumblePitch = a.limp = a.air = a.crouch = 0; a.action = ''; a.charge = 0; a.graze = calm ? 1 : 0;
      return true;
    }
    b.state = 'off';
    return false;
  }
  private meander(b: Bison, z: number, t: number) { return 6.5 * noise2(z * 0.0105 + b.band * 11.3, b.band * 3.7 + t * 0.06) * clamp(half(z) / 50, 0.4, 1); }

  /** The bang that starts it all: fear runs outwards through the herd at the speed of sound-ish. */
  startle(x: number, z: number) {
    this.startled = true;
    for (const b of this.list) if (b.state === 'graze') { b.wait = Math.hypot(b.x - x, b.z - z) / 62 + rand(0, 0.45); b.spook = 1; }
  }
  /** Horn: animals ahead of the bumper split left and right. */
  scare(x: number, z: number, fx: number, fz: number, range: number) {
    let n = 0;
    for (const b of this.list) {
      if (b.state !== 'run' || b.alpha) continue;
      const dx = b.x - x, dz = b.z - z, a = dx * fx + dz * fz, l = dx * fz - dz * fx, d = Math.hypot(dx, dz);
      if (d > range || a < -3 || Math.abs(l) > 5 + a * 0.42) continue;
      b.shy = lerp(1.5, 0.9, d / range); b.shyDir = Math.sign(l || rand(-1, 1)); b.spook = 1; n++;
      if (Math.random() < 0.16) b.a.play('buck', b.shyDir);
    }
    return n;
  }
  /** Lets a driver who has just been hit get rolling again before the next bull picks them. */
  grace(secs: number) { this.chargeClock = Math.max(this.chargeClock, secs); if (this.alphaMode === 'stalk') this.alpha.wait = Math.max(this.alpha.wait, secs * 0.6); }
  get chargers() { return this.list.filter((b) => b.state === 'charge' || b.state === 'alert'); }

  /* ---------------------------------------------------------------- frame */
  update(dt: number, c: HerdCtx, out: BisonRenderer) {
    const { list, head, next } = this;
    this.frame++;
    head.fill(-1);
    for (const b of list) {
      if (b.state === 'off') continue;
      const h = hash(Math.floor(b.x / CELL), Math.floor(b.z / CELL));
      next[b.i] = head[h]; head[h] = b.i;
    }
    // Recycle: whoever leaves the window re-enters from the haze ahead (or behind a stopped car).
    const lead = c.cars[c.player], vz = lead ? lead.v.z : 14;
    for (const b of list) {
      if (b.alpha) continue;
      const d = b.z - c.focus;
      if (b.state === 'off') { b.wait -= dt; if (b.wait > 0 || !this.startled) continue; }
      else if (d > -BACK - 6 && d < AHEAD + 14) continue;
      const mode = herdMode(c.focus + 200, c.race);
      const behind = mode !== 'against' && vz < 11 && Math.random() < 0.75 && !(b.state !== 'off' && d < 0);
      this.spawn(b, behind ? c.focus - rand(BACK - 8, BACK) : c.focus + rand(AHEAD - 68, AHEAD), c.race, c.cars);
    }
    if (c.chargers) this.direct(dt, c);
    let rum = 0;
    for (const b of list) {
      if (b.state === 'off') continue;
      b.t += dt; b.cool -= dt; b.bumped -= dt; b.hopped -= dt;
      b.spook = damp(b.spook, 0, 0.5, dt);
      this.think(b, dt, c);
      this.move(b, dt);
      const dx = b.x - c.cam.x, dz = b.z - c.cam.z;
      b.dist = Math.hypot(dx, dz);
      if (b.state !== 'graze') rum += (Math.abs(b.speed) * b.mass) / (b.dist * b.dist + 90);
    }
    this.separate();
    this.obstacles(dt);
    this.vehicles(dt, c);
    this.rumble = damp(this.rumble, clamp(rum / 900), 5, dt);
    this.animate(dt, c, out);
  }

  private think(b: Bison, dt: number, c: HerdCtx) {
    const along = headingAt(b.z + b.dir * 7), z = b.z, lat = b.x - center(z);
    let wantYaw = b.yaw, wantV = 0, grip = 8.5, acc = 6;
    switch (b.state) {
      case 'graze': {
        b.a.graze = Math.sin(b.t * 0.23 + b.i) > -0.55 ? 1 : 0; b.a.alert = 1 - b.a.graze;
        wantV = Math.sin(b.t * 0.31 + b.i * 2.1) > 0.82 ? 0.9 : 0; wantYaw = b.yaw + Math.sin(b.t * 0.2 + b.i) * 0.3;
        if (this.startled) { b.wait -= dt; b.a.graze = 0; b.a.alert = 1; if (b.wait <= 0) { b.state = 'run'; b.t = 0; b.a.alert = 0; if (Math.random() < 0.3) b.a.play('buck', Math.random() < 0.5 ? 1 : -1); } }
        break;
      }
      case 'run': {
        if (b.alpha && this.alphaMode === 'stalk') { this.shadow(b, dt, c); return; }
        const lim = Math.min(edge(z) - 2, half(z) - 4);
        // two herds are about to meet: this one gives way and hugs the walls
        if (b.dir > 0 && herdMode(z + 100, c.race) === 'against') b.lane = (Math.sign(lat) || 1) * lim;
        const lane = clamp(b.lane + this.meander(b, z, c.time), -lim, lim);
        let off = clamp((lane - lat) * 0.04, -0.42, 0.42) + 0.17 * noise2(z * 0.016 + c.time * 0.2, lat * 0.03 + b.band);
        // rolling surge: speed waves travel back through the column
        wantV = b.cruise * (1 + 0.1 * Math.sin(z * 0.05 * b.dir - c.time * 1.25 + b.band) + 0.22 * b.spook);
        if (!b.alpha && (b.i + this.frame) % 3 === 0) this.neighbours(b);
        off += b.side + b.avoid * 1.05;
        if (b.shy > 0) { b.shy -= dt; off += b.shyDir * 0.85 * Math.min(1, b.shy * 2); wantV *= 1.12; }
        // keep a nervous bubble around cars: drift away, never perfectly
        for (const v of c.cars) {
          const dx = b.x - v.pos.x, dz = b.z - v.pos.z, d2 = dx * dx + dz * dz;
          if (d2 > 170) continue;
          const d = Math.sqrt(d2), k = (1 - d / 13) * (1 - b.bold * 0.65);
          off += clamp(dx, -1, 1) * k * 0.5; wantV *= 1 + 0.1 * k; b.a.lookYaw = damp(b.a.lookYaw, clamp(angDiff(b.yaw, Math.atan2(-dx, -dz)), -0.7, 0.7) * k, 4, dt);
        }
        if (Math.abs(lat) > lim) off -= Math.sign(lat) * 0.4;
        wantYaw = b.dir > 0 ? along + off : along + Math.PI - off;
        wantV = Math.max(4, wantV - b.brakeFor);
        b.a.lookYaw = damp(b.a.lookYaw, 0, 1.6, dt);
        if (b.bull && Math.random() < dt * 0.006) b.a.play('buck', Math.random() < 0.5 ? 1 : -1);
        break;
      }
      case 'alert': {
        const v = c.cars[b.target];
        if (!v) { this.calm(b); break; }
        // telegraph: tail up, head turned, eyes on the car
        b.a.charge = damp(b.a.charge, 0.6, 6, dt); b.fury = damp(b.fury, 0.7, 6, dt); b.a.lookYaw = clamp(angDiff(b.yaw, Math.atan2(v.pos.x - b.x, v.pos.z - b.z)), -0.95, 0.95);
        let go = b.t > b.wait;
        if (b.alpha) { this.shadow(b, dt, c); if (go) this.commit(b); return; }
        if (b.dir > 0) {
          // Same direction: run ahead holding a run-up beside the car's line, then cut across as it draws level.
          const fx = Math.sin(along), fz = Math.cos(along), dx = b.x - v.pos.x, dz = b.z - v.pos.z, a = dx * fx + dz * fz, l = dx * fz - dz * fx;
          const level = a / Math.max(2, v.v.x * fx + v.v.z * fz - b.speed), hold = (Math.sign(l) || 1) * clamp(Math.abs(l), 8, 13);
          wantYaw = along + clamp((hold - l) * 0.08, -0.5, 0.5) + b.avoid; wantV = b.cruise * 0.92; grip = 14;
          go = b.t > 0.45 && level < Math.abs(l) / 12.5 + 0.5;
          if (a < 3 || b.t > 4.5) { this.calm(b); break; }
        } else {
          this.intercept(b, v, 21);
          const base = along + Math.PI;
          wantYaw = base + clamp(angDiff(base, Math.atan2(b.tx - b.x, b.tz - b.z)), -0.9, 0.9) * 0.8; wantV = b.cruise * 1.02; acc = 12; grip = 15;
        }
        if (go) this.commit(b);
        break;
      }
      case 'charge': {
        const v = c.cars[b.target];
        if (!v) { this.calm(b); break; }
        b.a.charge = damp(b.a.charge, 1, 9, dt); b.fury = damp(b.fury, 1, 8, dt); b.a.lookYaw = damp(b.a.lookYaw, 0, 6, dt);
        const eta = this.intercept(b, v, 21 + b.bold * 4), d = Math.hypot(v.pos.x - b.x, v.pos.z - b.z);
        b.minD = Math.min(b.minD, d);
        // The last instant is ballistic: a bull that has committed cannot follow a late swerve.
        if (!b.committed && eta < (b.alpha ? 0.4 : 0.42)) b.committed = true;
        wantYaw = b.committed ? b.yaw : Math.atan2(b.tx - b.x, b.tz - b.z); wantV = b.committed ? b.speed : b.pace; acc = b.alpha ? 30 : 17; grip = b.alpha ? 46 : 26;
        if (!b.hooked && (eta < 0.2 || d < 4.2)) { b.hooked = true; const s = Math.sign(angDiff(b.yaw, Math.atan2(v.pos.x - b.x, v.pos.z - b.z))) || 1; b.a.play('hook', s); }
        if ((b.committed && d > b.minD + 3) || b.t > 5) {
          if (b.hits === 0) this.ev.whiff(b, b.target, b.minD - v.spec.w * 0.5 - b.scale * 0.2);
          this.calm(b);
        }
        break;
      }
      case 'recover': {
        // overshoot, skid, shake it off, then fold back into the nearest stream
        b.a.charge = damp(b.a.charge, 0, 2.2, dt); b.fury = damp(b.fury, 0, 2.5, dt);
        wantV = b.t < 0.7 ? 7 : 11; acc = 9; wantYaw = b.t < 0.45 ? b.yaw : (b.dir > 0 ? along : along + Math.PI) + b.avoid * b.dir;
        if (b.t > 0.8 && b.hits > 0 && !b.a.action && b.cool < -0.4) { b.a.play('shake'); b.hits = 0; }
        if (b.t > 1.9) { b.state = 'run'; b.hits = 0; b.lane = lat; }
        break;
      }
      case 'tumble': this.tumble(b, dt); return;
      case 'rise': {
        const a = b.a, k = 1 - Math.exp(-9 * dt), home = Math.round(a.tumbleRoll / TAU) * TAU;
        a.limp = damp(a.limp, 0, 8, dt); a.crouch = b.t < 0.5 ? 1 : 0; a.tumbleRoll += (home - a.tumbleRoll) * k; a.tumblePitch += (Math.round(a.tumblePitch / TAU) * TAU - a.tumblePitch) * k;
        b.px = damp(b.px, 0, 6, dt); b.pz = damp(b.pz, 0, 6, dt); b.speed = damp(b.speed, 0, 6, dt); b.yr = 0;
        if (b.t > 0.75 && b.t - dt <= 0.75) a.play('shake');
        if (b.t > 1.5) { a.tumbleRoll = a.tumblePitch = a.limp = a.crouch = 0; b.state = 'run'; b.spook = 1; }
        return;
      }
    }
    const e = angDiff(b.yaw, wantYaw), turn = Math.min(2.9, grip / Math.max(3, Math.abs(b.speed)));
    b.yr = damp(b.yr, clamp(e * 3.6, -turn, turn), 9, dt);
    b.yaw += b.yr * dt;
    // hard turns cost speed, exactly like the lean suggests
    const dv = clamp(wantV * (1 - 0.1 * Math.min(1, Math.abs(b.yr))) - b.speed, -9 * dt, acc * (1 + 0.5 * b.spook) * dt);
    b.speed += dv;
    b.a.accel = damp(b.a.accel, dv / dt, 6, dt);
  }

  /**
   * Separation, alignment and queueing against nearby animals, cached for two frames. Everything is
   * measured in the animal's own frame (+ = its left) and stored as an offset towards world +X.
   */
  private neighbours(b: Bison) {
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), cx = Math.floor(b.x / CELL), cz = Math.floor(b.z / CELL);
    let side = 0, n = 0, ali = 0, coh = 0, m = 0, brake = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = this.head[hash(cx + i, cz + j)]; k >= 0; k = this.next[k]) {
      if (k === b.i) continue;
      const o = this.list[k], dx = o.x - b.x, dz = o.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 > 60) continue;
      const a = dx * fx + dz * fz, l = dx * fz - dz * fx, e = Math.sqrt((a / 2.1) ** 2 + l * l), room = (b.scale + o.scale) * 0.42;
      if (e < room) side -= (Math.sign(l) || (b.i > k ? 1 : -1)) * (1 - e / room) * (Math.abs(l) > 0.25 ? 1 : 0.5) * 0.62;
      if (a > 0 && a < 5.2 && Math.abs(l) < 1.25 && o.dir === b.dir) brake = Math.max(brake, clamp((b.speed - o.speed) * 1.2 + (4.4 - a) * 0.9, 0, 6));
      if (o.dir === b.dir && o.state === 'run') { ali += angDiff(b.yaw, o.yaw); n++; coh += l; m++; }
    }
    b.side = clamp(side + (n ? clamp(ali / n, -0.5, 0.5) * 0.4 : 0) + (m ? clamp((coh / m) * 0.012, -0.05, 0.05) : 0), -0.75, 0.75) * b.dir;
    b.brakeFor = brake;
    // split around rocks: pick the side that is already closer
    let av = 0;
    this.grid.query(b.x + fx * 11, b.z + fz * 11, 13, (c) => {
      if (!c.solid) return;
      const dx = c.x - b.x, dz = c.z - b.z, a = dx * fx + dz * fz, l = dx * fz - dz * fx, need = c.r + b.scale * 0.42 + 0.7;
      if (a < -1 || a > 24 || Math.abs(l) > need) return;
      const s = -(Math.sign(l) || 1) * (1 - Math.abs(l) / need * 0.55) * (1 - a / 27);
      if (Math.abs(s) > Math.abs(av)) av = s;
    });
    b.avoid = av * b.dir;
  }

  private commit(b: Bison) { b.state = 'charge'; b.t = 0; b.minD = 99; b.committed = b.hooked = false; }
  /**
   * Lead pursuit: fills tx/tz (where to aim) and pace (how fast), returns the time to contact.
   * Of the two mathematical solutions it takes the one the animal can actually turn onto.
   */
  private intercept(b: Bison, v: Vehicle, max: number) {
    const dx = v.pos.x - b.x, dz = v.pos.z - b.z, q = Math.hypot(dx, dz) || 0.01, vx = v.v.x, vz = v.v.z;
    if (b.alpha) { // fast enough to simply close sideways while matching speed
      const R = 17, wx = vx + (dx / q) * R, wz = vz + (dz / q) * R; b.pace = clamp(Math.hypot(wx, wz), 14, 45); b.tx = b.x + wx; b.tz = b.z + wz;
      return q / R;
    }
    // slowest speed that still reaches the car's line in time gives the sharpest cut across its nose
    const same = vx * Math.sin(b.yaw) + vz * Math.cos(b.yaw) > 0, S = same ? clamp((Math.abs(dx * vz - dz * vx) / q) * 1.16, 13, max) : max;
    const a = vx * vx + vz * vz - S * S, h = dx * vx + dz * vz, D = h * h - a * q * q;
    let best = Math.min(2.6, q / S), cost = Infinity;
    if (D >= 0 && Math.abs(a) > 0.01) for (const sg of [-1, 1]) {
      const t = (-h + sg * Math.sqrt(D)) / a;
      if (t <= 0 || t > 5) continue;
      const k = Math.abs(angDiff(b.yaw, Math.atan2(dx + vx * t, dz + vz * t))) + t * 0.2;
      if (k < cost) { cost = k; best = t; }
    }
    b.pace = S; b.tx = v.pos.x + vx * best; b.tz = v.pos.z + vz * best;
    return best;
  }
  private calm(b: Bison) {
    b.state = 'recover'; b.t = 0; b.target = -1; b.committed = false;
    if (b.alpha && this.alphaMode === 'hunt') { this.alphaMode = 'stalk'; b.wait = rand(1.5, 2.6); b.side = -(b.side || 1); }
  }

  /** Decides who breaks away, when, and at whom. */
  private direct(dt: number, c: HerdCtx) {
    const active = this.list.reduce((n, b) => n + (b.state === 'charge' || b.state === 'alert' ? 1 : 0), 0);
    this.chargeClock -= dt * (0.65 + c.fury * 1.5);
    const P = c.cars[c.player];
    if (this.alphaMode !== 'off') this.hunt(dt, c);
    if (this.chargeClock > 0 || active >= 1 + Math.floor(c.fury * 2.5) || !P) return;
    const ti = Math.random() < (c.race === 'against' ? 0.5 : 0.64) || c.cars.length < 2 ? c.player : Math.floor(Math.random() * c.cars.length), v = c.cars[ti];
    if (Math.abs(v.pos.z - P.pos.z) > 90 || v.ghost > 0 || v.speed < 9) { this.chargeClock = 0.4; return; }
    let best: Bison | null = null, bs = 1e9;
    const hd = headingAt(v.pos.z), fx = Math.sin(hd), fz = Math.cos(hd);
    for (const b of this.list) {
      if (b.state !== 'run' || !b.bull || b.alpha || b.bold < 0.36) continue;
      const dx = b.x - v.pos.x, dz = b.z - v.pos.z, a = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx);
      if (a < 12 || a > 125 || l < 4 || l > (b.dir > 0 ? 24 : 40)) continue;
      // far enough ahead for a second of warning before the lines cross
      const t = b.dir > 0 ? Math.max(l, 8) / 12.5 + 1.7 : l / 9 + 1.15, meet = (v.speed - b.dir * b.speed * 0.9) * t, s = Math.abs(a - meet) + (1 - b.bold) * 6 + l * 0.2 + Math.random() * 5;
      if (s < bs) { bs = s; best = b; }
    }
    if (!best || bs > 34) { this.chargeClock = 0.5; return; }
    best.state = 'alert'; best.t = 0; best.wait = rand(0.6, 0.9); best.target = best.meant = ti; best.minD = 99; best.hits = 0;
    if (ti === c.player) this.ev.threat(best);
    this.chargeClock = rand(4, 6.4) * (herdMode(P.pos.z, c.race) === 'against' ? 1.75 : 1);
  }

  /* ---------------------------------------------------------------- Thunderhead */
  summon(z: number, lat: number) {
    const b = this.alpha;
    b.state = 'run'; b.x = center(z) + lat; b.z = z; b.yaw = headingAt(z); b.speed = 24; b.t = 0; b.lane = 0; b.dir = 1; b.wait = 2.4; b.side = Math.sign(lat) || 1; b.px = b.pz = 0; b.hits = 0;
    b.a.tumbleRoll = b.a.tumblePitch = b.a.limp = b.a.crouch = 0;
    this.alphaMode = 'stalk';
  }
  private hunt(dt: number, c: HerdCtx) {
    const b = this.alpha, v = c.cars[c.player];
    if (b.state === 'tumble' || b.state === 'rise') { this.alphaMode = 'stunned'; return; }
    if (this.alphaMode === 'stunned') { if (b.state === 'run') { this.alphaMode = 'stalk'; b.wait = 1.6; } else return; }
    if (this.alphaMode === 'leave') { if (Math.abs(b.z - v.pos.z) > 150) { b.state = 'off'; this.alphaMode = 'off'; } return; }
    if (this.alphaMode === 'stalk' && b.state === 'run') {
      // shadow the car a little ahead and off to one side, close enough to feel
      const gap = b.z - v.pos.z;
      if (gap < -75) { b.z = v.pos.z - 42; b.x = center(b.z) + (Math.random() < 0.5 ? -1 : 1) * 15; }
      b.wait -= dt * (gap > -16 ? 1 : 0.15);
      if (b.wait <= 0 && v.ghost <= 0) { b.state = 'alert'; b.t = 0; b.wait = 0.85; b.target = b.meant = c.player; b.hits = 0; b.minD = 99; this.alphaMode = 'hunt'; this.ev.threat(b); }
    }
  }

  /* ---------------------------------------------------------------- motion + contacts */
  private move(b: Bison, dt: number) {
    if (b.state !== 'tumble') { const f = Math.exp(-4.2 * dt); b.px *= f; b.pz *= f; }
    if (b.vy !== 0 && b.state !== 'tumble') { b.vy -= 15 * dt; b.a.air += b.vy * dt; if (b.a.air <= 0) { b.a.air = 0; b.vy = 0; this.ev.thud(b, 4); b.a.kick(0, -1.5, 0); } }
    b.vx = Math.sin(b.yaw) * b.speed + b.px; b.vz = Math.cos(b.yaw) * b.speed + b.pz;
    b.x += b.vx * dt; b.z += b.vz * dt;
    const c = center(b.z), lim = edge(b.z) - 0.8, lat = b.x - c;
    if (Math.abs(lat) > lim) { b.x = c + Math.sign(lat) * lim; b.px *= 0.5; }
  }
  /** Thunderhead paces the player: slightly ahead, one lane over, then swaps sides after each pass. */
  private shadow(b: Bison, dt: number, c: HerdCtx) {
    const v = c.cars[c.player], gap = v.pos.z + 7 - b.z, side = b.side || 1, z = b.z + 10 + b.speed * 0.3;
    const tx = center(z) + clamp(v.pos.x - center(v.pos.z) + side * 12.5, -edge(z) + 3, edge(z) - 3);
    b.speed = damp(b.speed, clamp(v.speed + gap * 0.55, 8, 43), 2.4, dt);
    b.yr = damp(b.yr, clamp(angDiff(b.yaw, Math.atan2(tx - b.x, z - b.z)) * 3.2, -1.3, 1.3), 8, dt); b.yaw += b.yr * dt;
    b.a.charge = damp(b.a.charge, 0.35, 3, dt); b.a.lookYaw = damp(b.a.lookYaw, clamp(angDiff(b.yaw, Math.atan2(v.pos.x - b.x, v.pos.z - b.z)), -0.8, 0.8), 4, dt);
  }
  private frame = 0;

  knock(b: Bison, dvx: number, dvz: number, up: number) {
    const a = b.a, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), l = dvx * fz - dvz * fx, f = dvx * fx + dvz * fz;
    b.px = b.vx + dvx; b.pz = b.vz + dvz; b.speed = 0; b.vy = up; b.state = 'tumble'; b.t = 0; b.target = -1; b.fury = 0;
    const s = -(Math.sign(l) || 1);
    b.rv = s * clamp(2.6 + Math.abs(l) * 0.55, 2.6, 8.5); b.pv = clamp(-f * 0.12, -2.2, 2.2); b.yv = rand(-2, 2);
    a.charge = 0; a.graze = 0; a.action = '';
    if (b.alpha) this.alphaMode = 'stunned';
  }
  private tumble(b: Bison, dt: number) {
    const a = b.a, v = Math.hypot(b.px, b.pz);
    a.limp = damp(a.limp, 1, 12, dt);
    b.vy -= 15 * dt; a.air += b.vy * dt;
    if (a.air < 0) { if (b.vy < -2.5) { this.ev.thud(b, -b.vy + v * 0.3); b.vy *= -0.26; } else b.vy = 0; a.air = 0; }
    if (a.air < 0.05) { const f = Math.max(0, v - 8.2 * dt) / Math.max(v, 0.01); b.px *= f; b.pz *= f; }
    // rolls while it still has pace, then flops onto a flank
    const s = Math.sign(b.rv) || 1;
    if (v > 5.5) b.rv = damp(b.rv, s * clamp(v * 0.5, 2, 6.5), 2, dt);
    else { const turns = Math.round((a.tumbleRoll - s * 1.38) / TAU), rest = turns * TAU + s * 1.38; b.rv += (30 * (rest - a.tumbleRoll) - 8 * b.rv) * dt; }
    b.pv += (-18 * (a.tumblePitch - Math.round(a.tumblePitch / TAU) * TAU) - 5 * b.pv) * dt;
    a.tumbleRoll += b.rv * dt; a.tumblePitch += b.pv * dt; b.yaw += b.yv * dt; b.yv = damp(b.yv, 0, 2, dt);
    b.speed = 0; b.yr = 0;
    if (v < 1.4 && b.t > (b.alpha ? 2.2 : 0.9)) { b.state = 'rise'; b.t = 0; }
  }

  /** Shoulder-to-shoulder contact: two circles per body, resolved by mass. */
  private separate() {
    const { list } = this;
    for (const b of list) {
      if (b.state === 'off' || b.dist > 150) continue;
      const cx = Math.floor(b.x / CELL), cz = Math.floor(b.z / CELL), fx = Math.sin(b.yaw) * b.scale * 0.27, fz = Math.cos(b.yaw) * b.scale * 0.27;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = this.head[hash(cx + i, cz + j)]; k >= 0; k = this.next[k]) {
        if (k <= b.i) continue;
        const o = list[k];
        if (Math.abs(o.x - b.x) > 4.5 || Math.abs(o.z - b.z) > 4.5) continue;
        const gx = Math.sin(o.yaw) * o.scale * 0.27, gz = Math.cos(o.yaw) * o.scale * 0.27, rr = (b.scale + o.scale) * 0.172, wt = o.mass / (o.mass + b.mass);
        for (let p = -1; p <= 1; p += 2) for (let q = -1; q <= 1; q += 2) {
          const dx = o.x + gx * q - b.x - fx * p, dz = o.z + gz * q - b.z - fz * p, d = Math.hypot(dx, dz);
          if (d >= rr || d < 1e-3) continue;
          const pen = (rr - d) * 0.5, nx = dx / d, nz = dz / d;
          b.x -= nx * pen * wt; b.z -= nz * pen * wt; o.x += nx * pen * (1 - wt); o.z += nz * pen * (1 - wt);
          const rel = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz;
          if (rel > 0) {
            const J = rel * 0.5; b.px -= nx * J * wt; b.pz -= nz * J * wt; o.px += nx * J * (1 - wt); o.pz += nz * J * (1 - wt);
            if (rel > 7 && b.bumped < 0 && o.bumped < 0) { b.bumped = o.bumped = 0.6; const small = b.mass < o.mass ? b : o; if (small.state === 'run') { small.a.play('stumble', small.i % 2 ? 1 : -1); small.speed *= 0.72; } }
          }
        }
      }
    }
  }
  private obstacles(dt: number) {
    for (const b of this.list) {
      if (b.state === 'off') continue;
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), nx0 = b.x + fx * b.scale * 0.28, nz0 = b.z + fz * b.scale * 0.28, R = b.scale * 0.2, y = height(b.x, b.z);
      this.grid.query(nx0, nz0, R + 0.1, (c) => {
        if (!c.solid) {
          if (b.a.air > c.top - y - 0.35) return;
          this.ev.prop(b, c.ref, Math.max(4, Math.hypot(b.vx, b.vz)));
          b.speed *= b.alpha ? 0.99 : 0.94; b.a.kick(rand(-1, 1), -1, rand(-1, 1));
          return;
        }
        const dx = nx0 - c.x, dz = nz0 - c.z, d = Math.hypot(dx, dz) || 0.01, pen = c.r + R - d;
        if (pen <= 0) return;
        const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
        b.x += nx * pen; b.z += nz * pen;
        if (vn < -9 && b.state !== 'tumble' && b.cool < 0) {
          b.cool = 0.8;
          this.ev.crash(b, c.x + nx * c.r, c.z + nz * c.r, -vn);
          this.knock(b, -b.vx + nx * -vn * 0.35, -b.vz + nz * -vn * 0.35, 1.6);
        } else if (vn < 0) { b.px -= nx * vn * 0.8; b.pz -= nz * vn * 0.8; if (b.state === 'tumble') { b.px *= 0.7; b.pz *= 0.7; } }
      });
      // hop low obstacles now and then instead of ploughing through
      if (b.state === 'run' && b.a.air === 0 && (b.i & 3) === 1 && b.speed > 9) this.grid.query(b.x + fx * 4.6, b.z + fz * 4.6, 0.9, (c) => { if (!c.solid && c.top - y < 1.6 && b.a.air === 0) { b.vy = 5.3; b.a.air = 0.02; } });
      void dt;
    }
  }

  private vehicles(dt: number, c: HerdCtx) {
    for (let vi = 0; vi < c.cars.length; vi++) {
      const v = c.cars[vi];
      if (v.ghost > 0) continue;
      for (const b of this.list) {
        if (b.state === 'off') continue;
        const dx = b.x - v.pos.x, dz = b.z - v.pos.z, reach = v.spec.l * 0.5 + b.scale * 0.55 + 2.5;
        if (dx > reach || dx < -reach || dz > reach || dz < -reach) continue;
        const by = height(b.x, b.z) + b.a.air, under = v.pos.y - v.spec.comH + 0.2 - by, tall = b.scale * 0.6;
        if (under > tall * 0.86) { if (b.hopped < 0 && Math.abs(dx) < 1.8 && Math.abs(dz) < 2.4) { b.hopped = 2; this.ev.hop(b, vi); } continue; }
        const fx = Math.sin(b.yaw) * b.scale, fz = Math.cos(b.yaw) * b.scale, h = this.hit;
        let pen = 0, nx = 0, nz = 0, px = 0, pz = 0, gap = 9;
        for (let k = 0; k < 3; k++) {
          const o = k === 0 ? 0.32 : k === 1 ? 0.02 : -0.3, r = b.scale * (k === 2 ? 0.155 : 0.185);
          if (v.hitCircle(b.x + fx * o, b.z + fz * o, r + 1.4, h)) { gap = Math.min(gap, 1.4 - h.pen); if (h.pen - 1.4 > pen) { pen = h.pen - 1.4; nx = h.nx; nz = h.nz; px = h.px; pz = h.pz; } }
        }
        v.velAt(px || v.pos.x, pz || v.pos.z, this.vel);
        const rx = this.vel.x - b.vx, rz = this.vel.z - b.vz;
        if (pen <= 0) { const cl = Math.hypot(rx, rz); if (gap < 1.4 && cl > 8 && b.cool < 0) { this.ev.graze(b, vi, gap, cl); b.cool = 0.9; } continue; }
        const wb = v.spec.mass / (v.spec.mass + b.mass);
        b.x += nx * pen * wb; b.z += nz * pen * wb; v.pos.x -= nx * pen * (1 - wb); v.pos.z -= nz * pen * (1 - wb);
        const vn = rx * nx + rz * nz;
        if (vn <= 0) continue;
        const J = (1.16 * vn) / (v.invMassAt(px, pz, nx, nz) + 1 / b.mass);
        const hy = by + b.scale * 0.3;
        v.impulse(-nx * J, 0, -nz * J, px, Math.min(hy, v.pos.y + 0.35), pz);
        const charged = b.state === 'charge' && b.hits === 0;
        let total = J;
        if (charged) {
          // the horn hook: drive through, lift, twist
          const pw = (b.alpha ? 1.75 : 1) * (1 - v.spec.armor * 0.75), ux = Math.sin(b.yaw), uz = Math.cos(b.yaw), K = Math.min(b.mass, 1900) * (3.4 + b.speed * 0.19) * pw;
          v.impulse(ux * K, 0, uz * K, px, v.pos.y + 0.1, pz);
          const arm = (pz - v.pos.z) * ux - (px - v.pos.x) * uz, sg = Math.sign(arm) || (Math.random() < 0.5 ? -1 : 1);
          v.w.y += sg * (2.5 + Math.min(1.6, Math.abs(arm)) * 0.8) * pw; v.v.y += 2.5 * pw;
          const roll = (ux * v.left.x + uz * v.left.z) * 1.55 * pw; v.w.addScaledVector(v.fwd, -roll);
          v.loss = Math.max(v.loss, clamp(1.05 - v.spec.armor * 0.45, 0, 1));
          v.w.y = clamp(v.w.y, -6.2, 6.2);
          total += K; b.hits = 1; b.speed *= 0.42;
          if (!b.hooked) { b.hooked = true; b.a.play('hook', sg); }
        } else v.loss = Math.max(v.loss, clamp(J / v.spec.mass / 15 - 0.12, 0, 0.8) * (1 - v.spec.armor * 0.5));
        const dv = J / b.mass, was = b.state;
        if (was !== 'tumble') {
          b.a.kick(rand(-3, 3), -2.5, (nx * Math.cos(b.yaw) - nz * Math.sin(b.yaw)) * -5);
          if (!charged && dv > (b.alpha ? 99 : 8.2) && was !== 'rise') this.knock(b, nx * dv * 0.85, nz * dv * 0.85, clamp(dv * 0.2, 1.4, 3.6));
          else { b.px += nx * dv * (charged ? 0.25 : 0.7); b.pz += nz * dv * (charged ? 0.25 : 0.7); if (!charged && dv > 2.6 && was === 'run' && b.a.action !== 'stumble') { b.a.play('stumble', nx > 0 ? 1 : -1); b.speed *= 0.78; b.spook = 1; } }
        } else { b.px += nx * dv * 0.5; b.pz += nz * dv * 0.5; }
        if (charged) this.calm(b);
        if (b.cool < 0.55 || charged) { this.ev.hit(b, vi, { pen, nx, nz, px, pz }, total, vn, charged); b.cool = 0.9; }
      }
    }
    void dt;
  }

  private animate(dt: number, c: HerdCtx, out: BisonRenderer) {
    out.begin();
    const info = { row: 0, tint: this.list[0].tint as ArrayLike<number>, dust: 0, fury: 0 };
    let gallopers = 0;
    for (const b of this.list) {
      if (b.state === 'off') continue;
      const a = b.a, near = b.dist < 75;
      a.x = b.x; a.z = b.z; a.yaw = b.yaw; a.y = height(b.x, b.z); a.speed = b.speed; a.yawRate = b.yr;
      if (b.state === 'run') { a.charge = damp(a.charge, 0, 3, dt); b.fury = damp(b.fury, 0, 3, dt); }
      // distant animals tick at half rate; nobody can tell through the dust
      if (near || ((b.i + this.frame) & 1) === 0) a.update(near ? dt : dt * 2, out.data, out.offset(b.i), height, near);
      else { a.matrix[12] = b.x; a.matrix[13] = a.y + a.air; a.matrix[14] = b.z; }
      b.cake = damp(b.cake, 0.62, 0.02, dt);
      const lod = b.dist < 12 || b.alpha ? 0 : b.dist < 34 ? 1 : b.dist < 95 ? 2 : 3;
      info.row = b.i; info.tint = b.tint; info.dust = b.cake; info.fury = b.fury;
      out.add(lod, a.matrix, info, b.dist < 90);
      if (b.state === 'run' && b.speed > 9) this.rows[gallopers++] = b.i;
    }
    this.rowN = gallopers;
    this.distant(dt, c, out, info);
    out.end();
  }
  private rows = new Int16Array(400);
  private rowN = 0;
  /** Hundreds of background runners on the flanks; they borrow poses from the simulated herd. */
  private distant(dt: number, c: HerdCtx, out: BisonRenderer, info: { row: number; tint: ArrayLike<number>; dust: number; fury: number }) {
    if (!this.rowN || !this.startled) return;
    const M = this.farM, near = AHEAD + 8;
    info.fury = 0; info.dust = 0.5;
    this.far.forEach((f, i) => {
      const mode = herdMode(clamp(f.z, 0, 5300), c.race), dir = mode === 'against' ? -1 : 1;
      f.z += dir * f.v * dt;
      if (f.z < c.focus - 70) f.z += 760; else if (f.z > c.focus + 700) f.z -= 760;
      const k = cliff(f.z), w = half(f.z), far = f.z > c.focus + near;
      if (k > 0.62) return;
      // past the simulated window they fill the valley floor; closer in they stay on the slopes
      const lat = far ? clamp((f.lat / 98) * w, -w + 3, w - 3) : Math.sign(f.lat) * (w + 4 + Math.abs(f.lat) * 0.42), x = center(f.z) + lat, y = height(x, f.z);
      if (!far && Math.abs(f.lat) < 24) return;
      const h = headingAt(f.z) + (dir < 0 ? Math.PI : 0), s = Math.sin(h) * f.s, co = Math.cos(h) * f.s;
      M[0] = co; M[2] = -s; M[5] = f.s; M[8] = s; M[10] = co; M[12] = x; M[13] = y; M[14] = f.z; M[15] = 1;
      info.row = this.rows[(i * 7) % this.rowN]; info.tint = f.tint;
      out.add(3, M, info, false);
    });
  }
}
/** Rough glow envelope reused by the HUD markers. */
export const threatLevel = (b: Bison) => (b.state === 'charge' ? 1 : b.state === 'alert' ? smooth(0, b.wait, b.t) * 0.7 : 0);
