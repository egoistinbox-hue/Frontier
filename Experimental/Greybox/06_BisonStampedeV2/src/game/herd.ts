// Herd simulation.
//
// Every bison is an agent with its own temperament. Flow comes from three layers:
//   1. course flow      - follow the canyon in a shared direction, inside a lateral band
//   2. social forces    - anisotropic separation, alignment, clan cohesion, lead changes
//   3. breathing lanes  - corridors that open and close through the mass, which is what
//                         makes the herd readable and drivable
// On top sits a per-animal state machine: graze > spook > run > warn > charge > recover.
import * as THREE from 'three';
import { Bison, TEX_STRIDE } from '../bison/animator';
import { clamp, mix, smooth } from '../bison/gait';
import { HerdRenderer, type BisonAssets } from '../bison/renderer';
import type { Effects } from './fx';
import type { Mover, Props } from './props';
import { G, SUN, damp, rand } from './shared';
import type { Vehicle } from './vehicle';
import { JUMPS, type World } from './world';

export type Role = 'bull' | 'cow' | 'young' | 'alpha';
export type Mode = 'stand' | 'graze' | 'spook' | 'run' | 'warn' | 'charge' | 'recover' | 'down';
export interface Rock { x: number; z: number; r: number; h: number }

export class Member {
  readonly b = new Bison(); role: Role = 'cow'; mode: Mode = 'run'; t = 0; dir: 1 | -1 = 1; clan = 0; lane = 0.5; pace = 1; bold = 0.3; mass = 600; active = false;
  kx = 0; kz = 0; target: Vehicle | null = null; gap = 99; hookSet = false; locked = false; errL = 0; errT = 1; panic = 0; delay = 0; push = 0; pushT = 0; cool = 0; dust = Math.random(); dist = 999; exit = false; warnT = 1; aimX = 0; aimZ = 0; passed = new Float32Array(4); walk = 0; vx = 0; vz = 0; stam = 0; chase = false; chaseV = 0; crest = -1; fresh = false;
  constructor(readonly slot: number) {}
}
export interface Rule { dMin: number; dMax: number; speed: number; chargers: number; every: number; warn: number; exitAt: number }
export interface HerdEvents {
  warn(m: Member, v: Vehicle): void; charge(m: Member, v: Vehicle): void;
  strike(m: Member, v: Vehicle, dv: number, at: THREE.Vector3): void; bump(m: Member, v: Vehicle, dv: number, at: THREE.Vector3): void;
  dodge(m: Member, v: Vehicle, gap: number): void; near(m: Member, v: Vehicle, gap: number, closing: number): void;
  hoof(x: number, y: number, z: number, power: number, dist: number): void; leap(m: Member): void; tumble(m: Member): void;
}
const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), nn = new THREE.Vector3(), vv = new THREE.Vector3(), J = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
const TAU = Math.PI * 2, wrapA = (a: number) => a - TAU * Math.round(a / TAU);

export class Herd {
  readonly members: Member[] = []; readonly renderer: HerdRenderer; rule: Rule = { dMin: -20, dMax: 20, speed: 15, chargers: 1, every: 5, warn: 1, exitAt: 1e9 }; events!: HerdEvents; rocks: Rock[] = [];
  heat = 0; private next = 3; time = 0; alpha: Member; rumble = 0; private ghosts: { z: number; d: number; s: number; v: number }[] = []; ghostBand: [number, number] | null = null; ghostSpan: [number, number] = [-90, 290]; ghostDir: 1 | -1 = 1; private frustum = new THREE.Frustum(); private sphere = new THREE.Sphere(); private pm = new THREE.Matrix4(); private order: Member[] = []; readonly movers: Mover[] = []; activeCount = 0; chargers = 0;

  constructor(assets: BisonAssets, readonly count: number, private world: World, private fx: Effects, private props: Props, shells = 0) {
    this.renderer = new HerdRenderer(assets, count, Math.round(count * 1.4), shells); this.renderer.uniforms.uSun.value = SUN; this.renderer.uniforms.uSunColor.value.setRGB(3.4, 1.9, 0.85); this.renderer.uniforms.uDustColor.value.setRGB(0.50, 0.33, 0.20);
    for (let i = 0; i < count; i++) this.members.push(this.breed(new Member(i), i === 0 ? 'alpha' : undefined));
    this.alpha = this.members[0]; for (let i = 0; i < Math.round(count * 1.4); i++) this.ghosts.push({ z: rand(-120, 260), d: Math.random(), s: Math.floor(Math.random() * 9999), v: rand(0.94, 1.06) });
  }
  private breed(m: Member, role?: Role) {
    const b = m.b, k = Math.random(); m.role = role ?? (k < 0.42 ? 'bull' : k < 0.90 ? 'cow' : 'young'); m.clan = Math.floor(Math.random() * 7); m.lane = Math.random(); m.pace = rand(0.93, 1.07); b.lead = Math.random() < 0.5 ? -1 : 1; b.leadS = b.lead;
    const sh = rand(0.86, 1.12), warm = rand(-0.06, 0.06);
    if (m.role === 'alpha') { b.scale = 1.30; b.bulk = 1.08; b.humpS = 1.12; b.headS = 1.07; b.tint = [0.62, 0.55, 0.52]; m.mass = 1450; m.bold = 1; m.pace = 1.1; b.dust = 0.18; }
    else if (m.role === 'bull') { b.scale = rand(0.98, 1.12); b.bulk = rand(1, 1.07); b.humpS = rand(1.0, 1.10); b.headS = rand(1, 1.06); b.tint = [sh * 0.92, sh * 0.9, sh * 0.9]; m.mass = 820 * b.scale ** 2; m.bold = rand(0.35, 1); b.dust = rand(0.2, 0.55); }
    else if (m.role === 'cow') { b.scale = rand(0.82, 0.93); b.bulk = rand(0.96, 1.05); b.humpS = rand(0.84, 0.92); b.headS = rand(0.90, 0.95); b.tint = [sh * (1.04 + warm), sh, sh * 0.97]; m.mass = 560; m.bold = rand(0, 0.45); b.dust = rand(0.25, 0.6); }
    else { b.scale = rand(0.60, 0.72); b.bulk = 0.92; b.humpS = 0.76; b.headS = 1.0; b.tint = [1.42 * sh, 1.12 * sh, 0.86 * sh]; m.mass = 260; m.bold = 0; m.pace = rand(1.0, 1.08); b.dust = 0.3; }
    return m;
  }
  place(m: Member, z: number, d: number, dir: 1 | -1, mode: Mode, speed: number) {
    const b = m.b; b.z = z; b.x = this.world.center(z) + d; b.heading = mode === 'graze' ? rand(TAU) : (dir > 0 ? 0 : Math.PI) + this.world.heading(z); b.speed = speed; b.yawRate = 0; b.reset(); b.graze = b.alert = b.charge = b.tailUp = b.lookYaw = b.lookPitch = 0; m.dir = dir; m.mode = mode; m.t = rand(0, 3); m.active = true; m.kx = m.kz = 0; m.target = null; m.panic = 0; m.exit = false; m.cool = 0; m.passed.fill(0); m.chase = false; m.chaseV = 0; m.push = 0; m.crest = -1; b.phase = Math.random();
  }
  clear() { for (const m of this.members) m.active = false; this.next = 4; this.heat = 0; }
  /** Alarm spreads outward from a point; each animal reacts after its own delay. */
  alarm(x: number, z: number, speed: number) { for (const m of this.members) if (m.active && m.mode === 'graze') { m.mode = 'spook'; m.t = 0; m.delay = Math.hypot(m.b.x - x, m.b.z - z) / speed + rand(0, 0.35); m.dir = 1; } }
  /** Horn: the mass parts ahead of the caller, but it makes bulls angry. */
  scare(v: Vehicle, range = 34) { for (const m of this.members) { if (!m.active || m.mode === 'charge' || m.mode === 'down') continue; const dx = m.b.x - v.pos.x, dz = m.b.z - v.pos.z, f = dx * v.D.x + dz * v.D.z, l = dx * v.D.z - dz * v.D.x; if (f < -4 || f > range || Math.abs(l) > 3 + f * 0.36) continue; m.panic = 1; m.push = (l >= 0 ? 1 : -1) * mix(7.5, 3, clamp(f / range)); m.pushT = 1.5; m.b.jolt(-0.5, 0, 0); } this.heat = Math.min(1, this.heat + 0.34); }

  private pick(vehicles: Vehicle[], player: Vehicle, playerOnly: boolean) {
    let best: Member | null = null, tgt: Vehicle | null = null, score = 0;
    for (const v of vehicles) {
      if (playerOnly && v !== player) continue; if (v.spin > 0 || v.wreck > 0 || v.speed < 13 || v.air > 0.2) continue; const weight = v === player ? 1.5 : 0.8;
      for (const m of this.members) {
        if (!m.active || m.mode !== 'run' || m.exit || m.role === 'young' || m.role === 'alpha' || m.bold < 0.32 || m.b.leapT >= 0 || m.cool > 0) continue;
        const dx = v.pos.x - m.b.x, dz = v.pos.z - m.b.z, ahead = -(dx * v.D.x + dz * v.D.z); let s = 0;
        if (m.dir < 0) { if (ahead > 42 && ahead < 105) s = 1 - Math.abs(ahead - 72) / 60; } else { const side = Math.abs(dx * v.D.z - dz * v.D.x), want = 14 + v.speed * 1.15; if (ahead > 10 && ahead < 66 && side > 2.5 && side < 25) s = 1 - Math.abs(ahead - want) / 40 - Math.abs(side - 10) / 45; }
        s *= m.bold * weight * rand(0.7, 1.2); if (s > score) { score = s; best = m; tgt = v; }
      }
    }
    if (best && tgt) this.provoke(best, tgt); return best;
  }
  /** Hold the threat director back, e.g. right after the player has been hit. */
  calm(sec: number, v?: Vehicle) { this.next = Math.max(this.next, sec); if (v) for (const m of this.members) if (m.target === v && (m.mode === 'warn' || m.mode === 'charge') && !m.locked) { m.mode = 'run'; m.t = 0; m.target = null; m.b.charge = m.b.tailUp = 0; } }
  provoke(m: Member, v: Vehicle) { m.mode = 'warn'; m.t = 0; m.target = v; m.gap = 99; m.hookSet = false; m.warnT = this.rule.warn * rand(0.9, 1.15) * (m.dir < 0 ? 0.7 : 1); m.locked = false; this.events.warn(m, v); }

  update(dt: number, vehicles: Vehicle[], player: Vehicle) {
    const R = this.rule, w = this.world; this.time += dt; this.heat = Math.max(0, this.heat - dt * 0.035);
    // ---- threat director ----
    this.chargers = 0; for (const m of this.members) if (m.active && (m.mode === 'warn' || m.mode === 'charge')) this.chargers++;
    if (R.chargers > 0 && (this.next -= dt * (1 + this.heat * 1.6)) <= 0) { this.next = this.chargers < R.chargers + (this.heat > 0.6 ? 1 : 0) && this.pick(vehicles, player, Math.random() < 0.55) ? R.every * rand(0.7, 1.3) : 0.35; }
    // ---- sort along the course so neighbour queries stay local ----
    const o = this.order; o.length = 0; for (const m of this.members) if (m.active) o.push(m); o.sort((a, b) => a.b.z - b.b.z); this.activeCount = o.length;
    const near = this.props.activeGroups.filter((g) => g.leap || g.type === 'shack' || g.type === 'tower');
    for (let i = 0; i < o.length; i++) {
      const m = o[i], b = m.b; m.t += dt; m.cool -= dt; m.panic = Math.max(0, m.panic - dt * 0.4); m.pushT -= dt;
      const hx = Math.sin(b.heading), hz = Math.cos(b.heading); let lat = 0, adj = 0, ah = 0, an = 0, cx = 0, cn = 0;
      // Social forces.
      for (let s = -1; s <= 1; s += 2) for (let j = i + s; j >= 0 && j < o.length; j += s) {
        const q = o[j], dz = q.b.z - b.z; if (Math.abs(dz) > 9) break; const dx = q.b.x - b.x; if (Math.abs(dx) > 11) continue;
        const size = (b.scale + q.b.scale) * 0.5, lon = dx * hx + dz * hz, la = dx * hz - dz * hx, e = Math.hypot(lon / 3.7, la / 1.65) / size;
        if (e < 1.5) { const k = 1.5 - e, sd = la > 0 ? 1 : la < 0 ? -1 : m.slot > q.slot ? 1 : -1; lat -= sd * k * k * 5.2; if (Math.abs(la) < 1.25 * size) { if (lon > 0) adj -= k * k * 4.6; else adj += k * 0.8; } }
        if (e < 0.66 && m.mode !== 'down' && q.mode !== 'down') { // shoulder contact: shove and flinch
          const p = (0.66 - e) * 1.5, sd = la > 0 ? 1 : -1, share = q.mass / (m.mass + q.mass); b.x -= sd * hz * p * share * 0.5; b.z += sd * hx * p * share * 0.5; if (m.cool < -0.6 && b.speed > 7) { b.jolt(0, sd * 0.8, sd * 0.35); m.cool = 0; } }
        if (q.mode === 'down' && lon > 0 && lon < 8 && Math.abs(la) < 1.6) { lat -= (la > 0 ? 1 : -1) * 5; if (lon < 4.2 && b.speed > 9 && b.leapT < 0) this.leap(m, 1.0, 0.62); }
        if (q.dir === m.dir && q.mode === 'run') { ah += wrapA(q.b.heading - b.heading); an++; if (q.clan === m.clan) { cx += la; cn++; } if (q.panic > m.panic + 0.35) m.panic += dt * 1.5; }
      }
      const cz = w.center(b.z), d = b.x - cz, th = w.heading(b.z + m.dir * 9), W = w.half(b.z, d > 0 ? 1 : -1);
      if (m.mode === 'graze') {
        b.graze = damp(b.graze, m.walk > 0 ? 0.35 : 1, 1.5, dt); m.walk -= dt; if (m.t > 3.2) { m.t = rand(-3, 1); m.walk = Math.random() < 0.45 ? rand(1, 2.6) : 0; b.yawRate = m.walk > 0 ? rand(-0.35, 0.35) : 0; } b.speed = damp(b.speed, m.walk > 0 ? 0.9 : 0, 2, dt); if (m.walk <= 0) b.yawRate *= 0.9; b.lookYaw = m.walk > 0 ? 0 : 0.25 * Math.sin(this.time * 0.4 + b.seed); b.heading += b.yawRate * dt;
      } else if (m.mode === 'spook') {
        if (m.t > m.delay) { b.graze = 0; b.alert = 1; b.speed = damp(b.speed, 0, 4, dt); b.lookYaw = clamp(wrapA(Math.atan2(player.pos.x - b.x, player.pos.z - b.z) - b.heading), -1, 1); if (m.t > m.delay + 0.55 + b.seed * 0.005) { m.mode = 'run'; m.t = 0; b.alert = 0; m.panic = 1; b.jolt(-0.8, 0, 0); b.lookYaw = 0; } }
      } else if (m.mode === 'stand') {
        // Squared up in the trail: head high, tail up, tracking the player.
        const f = wrapA(Math.atan2(player.pos.x - b.x, player.pos.z - b.z) - b.heading); b.speed = damp(b.speed, 0, 4, dt); b.yawRate = clamp(f, -0.5, 0.5); b.heading += b.yawRate * dt; b.lookYaw = clamp(f, -0.8, 0.8); b.tailUp = 1; b.alert = 0.4 + 0.4 * Math.sin(this.time * 1.3); if (m.t > 1.7) { m.t = 0; this.fx.snort(b.headX, b.headY - 0.25, b.headZ, 0, 0); this.fx.hoof(b.x, b.y, b.z, 0, 0, 1.4, 1, 0); b.jolt(0.9, 0, 0, 0.3); }
      } else if (m.mode === 'down') {
        const f = Math.exp(-dt * (b.airY > 0 ? 0.2 : b.fall === 1 ? 1.4 : 5)); b.speed *= f; b.yawRate = 0; if (!b.fall) { m.mode = 'recover'; m.t = 0; }
      } else {
        // Flow frame.
        let v = R.speed * m.pace * (1 + 0.06 * Math.sin(this.time * 0.42 + m.clan * 2.2)) + adj + m.panic * 3.2, want = (m.dir > 0 ? 0 : Math.PI) + th, limit = clamp(8.8 / Math.max(b.speed, 4), 0.55, 2.0), gain = 3.0;
        const S = m.dir; // course-left expressed in animal-left
        if (m.exit) { lat += S * clamp((66 - d) * 0.5, 0, 7); }
        else {
          const dT = mix(R.dMin, R.dMax, m.lane) + 2.6 * Math.sin(this.time * 0.21 + b.seed); lat += S * clamp((dT - d) * 0.32, -3.2, 3.2);
          for (let k = 0; k < 3; k++) { const L = mix(R.dMin, R.dMax, (k + 0.5) / 3) + 5.5 * Math.sin(this.time * 0.17 + k * 2.1 + b.z * 0.011), hw = 1.0 + 3.1 * smooth(-0.35, 0.8, Math.sin(this.time * 0.29 + k * 2.5)), q = d - L; if (Math.abs(q) < hw) lat += S * (q >= 0 ? 1 : -1) * (hw - Math.abs(q)) * 1.7; }
        }
        if (Math.abs(d) > W - 5) lat -= S * Math.sign(d) * (Math.abs(d) - W + 5) * 2.4;
        if (an) lat += clamp(ah / an, -0.5, 0.5) * 3.4; if (cn) lat += clamp(cx / cn, -4, 4) * 0.12;
        if (m.pushT > 0) lat += m.push;
        // Terrain obstacles: steer around rock and masonry, jump timber.
        for (const r of this.rocks) { const ax = r.x - b.x, az = r.z - b.z; if (Math.abs(az) > 24) continue; const f = ax * hx + az * hz, l = ax * hz - az * hx, clear = r.r + 1.5; if (f > -1 && f < 22 && Math.abs(l) < clear + 1.2) lat -= (l >= 0 ? 1 : -1) * (clear + 1.6 - Math.abs(l)) * mix(5.5, 1.6, clamp(f / 22)); const dd = Math.hypot(ax, az), mn = r.r + 0.55 * b.scale; if (dd < mn && dd > 0.01) { b.x -= ax / dd * (mn - dd); b.z -= az / dd * (mn - dd); } }
        if (b.leapT < 0 && b.speed > 8) { for (const g of near) { if (!g.leap || g.broken) continue; const ax = g.x - b.x, az = g.z - b.z, f = ax * hx + az * hz; if (f > 1.6 && f < 1.4 + b.speed * 0.24 && Math.abs(ax * hz - az * hx) < g.hx + 0.4) this.leap(m, 1.15, 0.66); }
          for (let k = 0; k < JUMPS.length; k++) { const q = (b.z - JUMPS[k].z) * m.dir; if (m.crest !== k && q > -2.4 && q < 0.6 && m.dir > 0 && b.speed > 11) { m.crest = k; if ((b.seed * 7.7) % 1 < 0.62) this.leap(m, rand(0.45, 0.9), rand(0.46, 0.62)); } } }
        // Vehicles: shy away unless committed.
        for (const c of vehicles) {
          const dx = c.pos.x - b.x, dz = c.pos.z - b.z, D = Math.hypot(dx, dz); const reach = m.dir < 0 ? 36 : 15; if (D > reach) { if (D > 19) m.passed[c.index] = 0; continue; } const l = dx * hz - dz * hx, f = dx * hx + dz * hz, rv = Math.hypot(c.vel.x - m.vx, c.vel.z - m.vz);
          if (m.mode === 'run' || m.mode === 'recover') { const k = (1 - D / reach) * (1 - 0.55 * m.bold), slow = c.speed < 11 || c.spin > 0 ? 2.3 : 1; if (m.dir < 0) lat -= (l >= 0 ? 1 : -1) * k * Math.exp(-((l / 5) ** 2)) * 6.2 * slow; else lat -= (l >= 0 ? 1 : -1) * k * k * 9 * clamp(rv / 9, 0.25, 1.3) * slow; if (f < 0 && D < 9) { adj += k * 1.5; m.panic = Math.min(1, m.panic + dt * k * 1.6); } if (D < 9) b.lookYaw = clamp(Math.atan2(l, f) * 0.45, -0.7, 0.7); }
          const gap = D - 1.9 - 0.7 * b.scale; const id = c.index; if (gap < 1.7 && rv > 6 && !m.passed[id] && m.mode !== 'charge') { m.passed[id] = 1; this.events.near(m, c, Math.max(0, gap), rv); }
        }
        if (m.chaseV > 0) v = m.chaseV + adj;
        if (m.mode === 'run' && b.lookYaw) b.lookYaw = damp(b.lookYaw, 0, 1.2, dt);
        if (m.mode === 'recover') { v = Math.min(v, mix(6, R.speed, clamp((m.t - 0.8) / 2.2))); b.charge = 0; b.tailUp = damp(b.tailUp, 0, 1, dt); if (m.t > 3) { m.mode = 'run'; m.t = 0; m.target = null; } }
        want += Math.atan2(clamp(lat, -7.5, 7.5), Math.max(7, b.speed)) ;
        const T = m.target;
        if ((m.mode === 'warn' || m.mode === 'charge') && T) {
          const dx = T.pos.x - b.x, dz = T.pos.z - b.z, D = Math.hypot(dx, dz), bear = Math.atan2(dx, dz), off = wrapA(bear - b.heading); b.lookYaw = clamp(off, -1, 1); b.tailUp = 1;
          if (m.mode === 'warn') {
            // Break out of the flow: prop on the forelegs, wheel to face the truck, tail up.
            b.charge = damp(b.charge, 0.4, 5, dt); limit = 2.5; gain = 4;
            if (m.dir > 0) { const behind = off * off > 1.2 ? 1 : 0; want = b.heading + clamp(off, -2.2, 2.2); v = behind ? 8.5 : R.speed; if (m.role === 'alpha' && dz * hz + dx * hx > 0) v = Math.max(v, m.chaseV); } else { v = R.speed + 1.5; want = b.heading + clamp(off, -0.25, 0.25); }
            if (m.t > m.warnT) { m.mode = 'charge'; m.t = 0; m.locked = false; m.errL = rand(-1, 1) * (m.role === 'alpha' ? 1.1 : 1.9); m.errT = rand(0.9, 1.07); this.events.charge(m, T); b.jolt(-1.1, 0, 0); }
          } else {
            // Lead pursuit: solve |r + V t| = s t for the earliest meeting point.
            b.charge = 1; const max = m.role === 'alpha' ? 27 : 23, s = Math.max(b.speed + 2, 13), tx = T.vel.x, tz = T.vel.z, A = tx * tx + tz * tz - s * s, B = 2 * (dx * tx + dz * tz), C = D * D, q = B * B - 4 * A * C;
            let tt = D / s; if (Math.abs(A) < 0.01) tt = B < 0 ? -C / B : tt; else if (q >= 0) { const r = Math.sqrt(q), t1 = (-B - r) / (2 * A), t2 = (-B + r) / (2 * A), lo = Math.min(t1, t2), hi = Math.max(t1, t2); tt = lo > 0 ? lo : hi > 0 ? hi : tt; } tt = clamp(tt, 0, 2); const ts = Math.hypot(tx, tz) || 1, el = m.errL / ts;
            m.aimX = T.pos.x + tx * tt * m.errT + tz * el - b.x; m.aimZ = T.pos.z + tz * tt * m.errT - tx * el - b.z; want = Math.atan2(m.aimX, m.aimZ); const turn = Math.abs(wrapA(want - b.heading));
            // The last second is commitment: head down, line fixed. A swerve or a stab of brake beats him.
            if (tt < 0.92 && turn < 0.7) m.locked = true; limit = m.locked ? 0.2 : 2.6; gain = 6; v = turn > 1.1 ? 9 : max; m.gap = Math.min(m.gap, D);
            if (!m.hookSet && m.locked && tt < 0.17) { m.hookSet = true; b.hook(off >= 0 ? 1 : -1, m.role === 'alpha' ? 1.25 : 1); }
            const gone = m.locked && dx * hx + dz * hz < -0.8 && D > 3.2; if (gone || m.t > 4.8 || T.wreck > 0) { m.mode = 'recover'; m.t = 0; m.cool = 5; b.charge = 0; if (gone && m.gap < 6.5) this.events.dodge(m, T, m.gap); }
          }
        }
        v = clamp(v, 0, 27); const a = clamp((v - b.speed) * 1.8, m.mode === 'warn' ? -13 : -8, m.mode === 'charge' ? 11 : 4.8); b.speed = Math.max(0, b.speed + a * dt); const err = wrapA(want - b.heading), yr = clamp(err * gain, -limit, limit) * (b.leapT >= 0 ? 0.25 : 1) * smooth(0, 2.5, b.speed + 1);
        b.yawRate += (yr - b.yawRate) * (1 - Math.exp(-dt * 7)); b.heading += b.yawRate * dt; if (Math.abs(b.yawRate) > 0.32) b.lead = b.yawRate > 0 ? -1 : 1;
      }
      m.vx = Math.sin(b.heading) * b.speed + m.kx; m.vz = Math.cos(b.heading) * b.speed + m.kz; const kd = Math.exp(-dt * (b.airY > 0 ? 0.3 : 2.6)); m.kx *= kd; m.kz *= kd; b.x += m.vx * dt; b.z += m.vz * dt;
      const wd = w.waterDepth(b.x, b.z); if (wd > 0.3 && b.speed > 10) b.speed -= dt * 4 * wd;
      for (const c of vehicles) this.collide(m, c);
    }
    // Everything heavy enough to break scenery.
    let n = 0; const mv = this.movers; for (const m of o) { if (Math.abs(m.b.z - player.pos.z) > 175) continue; const q = mv[n] ?? (mv[n] = { x: 0, z: 0, y: 0, vx: 0, vz: 0, r: 0.5, mass: 600, id: 0 }); q.x = m.b.x + Math.sin(m.b.heading) * 0.7; q.z = m.b.z + Math.cos(m.b.heading) * 0.7; q.y = m.b.y + (m.b.leapT >= 0 ? 1.1 : 0); q.vx = m.vx; q.vz = m.vz; q.r = 0.55 * m.b.scale; q.mass = m.mass; q.id = m.slot; n++; } mv.length = n;
  }
  private leap(m: Member, h: number, dur: number) { if (m.b.leapT >= 0 || m.b.fall) return; m.b.leap(h * mix(0.8, 1, m.b.scale), dur); this.events.leap(m); }
  knockDown(m: Member, side: number, power: number) { if (m.mode === 'down') return; m.mode = 'down'; m.t = 0; m.target = null; m.b.charge = m.b.tailUp = 0; m.b.tumble(side, power > 1.2 ? 1.25 : 0.25, clamp(power * 2.4, 1, 5)); this.events.tumble(m); }

  /** Mass-based contact between an animal (four spheres) and a truck (oriented box). */
  private collide(m: Member, v: Vehicle) {
    const b = m.b, dx = b.x - v.pos.x, dz = b.z - v.pos.z; if (dx * dx + dz * dz > 25 || !v.root.visible) return;
    const sc = b.scale, hx = Math.sin(b.heading), hz = Math.cos(b.heading), lift = b.leapT >= 0 ? 0.9 : b.airY; let pen = 0, rad = 0;
    for (let k = 0; k < 4; k++) {
      const r = (k === 0 ? 0.36 : k === 1 ? 0.52 : k === 2 ? 0.55 : 0.46) * sc; if (k === 0 && b.headY) c0.set(b.headX, b.headY, b.headZ); else { const o = (k === 1 ? 0.62 : k === 2 ? -0.18 : -0.92) * sc; c0.set(b.x + hx * o, b.y + (b.fall ? 0.5 : 1.05) * sc + lift, b.z + hz * o); }
      c0.sub(v.pos); const lx = c0.dot(v.L), ly = c0.dot(v.U) - 0.16, lz = c0.dot(v.D), qx = clamp(lx, -0.96, 0.96), qy = clamp(ly, -0.55, 0.72), qz = clamp(lz, -2.15, 2.22), ex = lx - qx, ey = ly - qy, ez = lz - qz, d = Math.hypot(ex, ey, ez); if (d >= r) continue; const p = r - d; if (p <= pen) continue; pen = p; rad = r;
      if (d > 1e-4) nn.set(0, 0, 0).addScaledVector(v.L, ex / d).addScaledVector(v.U, ey / d * 0.35).addScaledVector(v.D, ez / d); else { const s = Math.abs(lx) / 0.96 > Math.abs(lz) / 2.2; nn.copy(s ? v.L : v.D).multiplyScalar(Math.sign(s ? lx : lz) || 1); }
      nn.normalize(); c1.copy(v.pos).addScaledVector(v.L, qx).addScaledVector(v.U, qy + 0.16).addScaledVector(v.D, qz);
    }
    if (pen <= 0 || !rad) return; const share = m.mass / (m.mass + v.mass); v.pos.addScaledVector(nn, -pen * share * 0.8); b.x += nn.x * pen * (1 - share); b.z += nn.z * pen * (1 - share);
    v.velocityAt(c1, vv); vv.x -= m.vx; vv.z -= m.vz; const vn = vv.dot(nn); if (vn <= 0) return;
    J.copy(c1).sub(v.pos).cross(nn); const inv = 1 / v.mass + 1 / m.mass + J.lengthSq() / v.inertia.y * 0.8, j = 1.22 * vn / inv * (m.mode === 'charge' ? 1 : mix(1, 0.42, smooth(9, 30, vn))); const struck = m.mode === 'charge' && m.target === v, soak = struck ? 0.38 : 1; J.copy(nn).multiplyScalar(-j * soak); J.y += Math.abs(j) * 0.05; vv.copy(c1); vv.y = mix(c1.y, v.pos.y - 0.1, 0.75); v.impulse(J, vv); const dv = j / v.mass;
    const kick = j / m.mass, fwd = nn.x * hx + nn.z * hz, side = nn.x * hz - nn.z * hx; b.speed = clamp(b.speed + fwd * kick * 0.7, 0, 26); m.kx += nn.x * kick * 0.55 - hx * fwd * kick * 0.3; m.kz += nn.z * kick * 0.55 - hz * fwd * kick * 0.3;
    if (struck) {
      // The horn hook: throws the corner of the truck up and around.
      const p = (m.role === 'alpha' ? 1.4 : 1) * mix(0.75, 1.15, clamp(b.speed / 22)), side2 = Math.sign(hx * v.D.z - hz * v.D.x) || 1, arm = clamp((c1.x - v.pos.x) * v.D.x + (c1.z - v.pos.z) * v.D.z, -2, 2);
      const alpha = m.role === 'alpha', y0 = c1.y; J.set(hx, 0, hz).multiplyScalar(v.mass * 4.6 * p); c1.y = v.pos.y - 0.05; v.impulse(J, c1); c1.y = y0; J.set(0, v.mass * (alpha ? 3.4 : 1.7) * p, 0); v.impulse(J, vv.copy(c1).lerp(v.pos, alpha ? 0.15 : 0.55)); v.ang.addScaledVector(v.U, (Math.abs(arm) > 0.25 ? Math.sign(arm) : 1) * side2 * (alpha ? 2.8 : 3.7) * p); v.spin = Math.max(v.spin, 1.35 * p); this.level(v, alpha ? 3.0 : 1.5); if (!m.hookSet) b.hook(side2, 1);
      m.mode = 'recover'; m.t = 0; m.cool = 6; b.speed *= 0.62; b.charge = 0; this.events.strike(m, v, dv + 4.4 * p, c1); return;
    }
    b.jolt(fwd * -kick * 0.28, clamp(side * kick * 0.4, -2.5, 2.5), side * kick * 0.12, Math.min(1.4, kick * 0.12)); m.panic = 1;
    this.level(v, 1.6); if (dv > 0.8) { v.spin = Math.max(v.spin, clamp((dv - 2.5) * 0.12, 0, 0.7)); if (m.cool <= 0) { m.cool = 0.5; this.events.bump(m, v, dv, c1); if (kick > 8.5 || (kick > 6 && Math.random() < 0.4)) this.knockDown(m, side >= 0 ? -1 : 1, kick / 9); else if (kick > 3) { b.stumbleT = 0; b.fallSide = side >= 0 ? -1 : 1; } } }
  }

  /** Keep hits reading as spins: cap pitch and roll rate, leave yaw alone. */
  private level(v: Vehicle, max: number) { const r = v.ang.dot(v.D), p = v.ang.dot(v.L); v.ang.addScaledVector(v.D, clamp(r, -max, max) - r).addScaledVector(v.L, clamp(p, -max, max) - p); }

  /** Update skeletons, hoof effects and draw lists. */
  animate(dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    const fr = this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), R = this.renderer, w = this.world, fx = this.fx; R.begin(); let rum = 0; const cp = cam.position;
    const hoof = (b: Bison, leg: number, x: number, y: number, z: number, p: number) => {
      const d = Math.hypot(x - cp.x, z - cp.z); this.events.hoof(x, y, z, p, d); w.trample(x, z, 0.30 * p, 0.45); if (d > 85) return; const near = clamp(1.25 - d / 42), wd = w.waterDepth(x, z);
      fx.hoof(x, y, z, Math.sin(b.heading) * b.speed, Math.cos(b.heading) * b.speed, p, near, wd); if (d < 34 && wd < 0.02) fx.print(x, y, z, w.normal(x, z, nrm), b.heading, b.scale * (leg < 2 ? 1.08 : 1));
    };
    for (const m of this.members) m.fresh = false;
    for (const m of this.order) {
      if (!m.active) continue; const b = m.b, d = Math.hypot(b.x - cp.x, b.z - cp.z, 0); m.dist = d; this.sphere.center.set(b.x, b.y + 1.2, b.z); this.sphere.radius = 2.3 * b.scale; const vis = d < 7 || fr.intersectsSphere(this.sphere);
      m.fresh = vis || d < 62; if (m.fresh) { b.update(dt, w, d < 30 ? 0 : d < 85 ? 1 : 2, R.data, m.slot * TEX_STRIDE, hoof); R.add(m.slot, d, vis); if (vis && d < 10) R.fur(m.slot, d); } else { b.phase = (b.phase + dt * 2.1) % 1; if (b.fall || b.leapT >= 0 || b.hookT >= 0) b.update(dt, w, 2, R.data, m.slot * TEX_STRIDE); }
      if (b.speed > 5) {
        const pf = Math.hypot(b.x - focus.x, b.z - focus.z); rum += b.speed / 15 * m.mass / 700 / (1 + (pf / 17) ** 2); m.dust += dt * b.speed * 0.155 * (d < 45 ? 0.95 : d < 130 ? 1.0 : 0.6) * fx.amount;
        if (m.dust > 1) { m.dust -= 1 + Math.random() * 0.4; if (d < 230 && w.waterDepth(b.x, b.z) < 0.05) { const far = smooth(25, 120, d); fx.wake(b.x - Math.sin(b.heading) * 1.5, b.y, b.z - Math.cos(b.heading) * 1.5, m.vx, m.vz, mix(2.1, 5.6, far), mix(0.15, 0.34, far)); } else if (d < 90) fx.splash(b.x, b.y + 0.3, b.z, m.vx * 0.6, m.vz * 0.6, 0.55); }
      }
    }
    // Distant columns re-use live poses at an offset: hundreds more animals for free.
    if (this.ghostBand && this.order.length) {
      const all = this.members, N = all.length;
      for (const g of this.ghosts) {
        const [g0, g1] = this.ghostSpan, len = g1 - g0; g.z += this.ghostDir * this.rule.speed * g.v * dt; let rel = g.z - focus.z; if (rel < g0 || rel > g1) { rel = g0 + ((((rel - g0) % len) + len) % len); g.z = focus.z + rel; }
        const x = w.center(g.z) + mix(this.ghostBand[0], this.ghostBand[1], g.d) + 3 * Math.sin(this.time * 0.2 + g.d * 40), y = w.height(x, g.z), d = Math.hypot(x - cp.x, g.z - cp.z); if (d < 46) continue;
        this.sphere.center.set(x, y + 1, g.z); this.sphere.radius = 3; if (!fr.intersectsSphere(this.sphere)) continue;
        let src: Member | null = null; for (let k = 0; k < 14; k++) { const q = all[(g.s + k * 13) % N]; if (q.fresh && q.dir === this.ghostDir && q.mode === 'run' && q.b.speed > 6 && !q.b.fall && Math.abs(wrapA(q.b.heading - w.heading(q.b.z) - (q.dir < 0 ? Math.PI : 0))) < 0.35) { src = q; break; } } if (!src) continue;
        R.add(src.slot, d, true, x - src.b.x, y - src.b.y, g.z - src.b.z); if (Math.random() < dt * 0.55 * fx.amount && d < 260) fx.wake(x, y, g.z, 0, this.rule.speed, 5, 0.24);
      }
    }
    R.end(); this.rumble = damp(this.rumble, rum, 4, dt || 0.016); G.uVib.value = clamp(this.rumble * 0.10, 0, 1);
  }
}
export const UP = up;
