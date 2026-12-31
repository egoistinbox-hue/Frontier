import * as THREE from 'three';
import { angDiff, clamp, damp, lerp, smooth } from '../math';
import { center, edge, gradient, half, headingAt, height } from '../world/route';

export interface Spec {
  id: 'buggy' | 'ranger' | 'ironside';
  name: string; blurb: string;
  mass: number; engine: number; top: number; grip: number; brake: number;
  /** fraction of impact energy the chassis shrugs off */
  armor: number;
  w: number; l: number; base: number; track: number; radius: number; comH: number;
  stats: [string, number][];
}
export const SPECS: Spec[] = [
  { id: 'buggy', name: 'Dust Devil', blurb: 'Light tube-frame buggy. Dances between horns, flies when hit.', mass: 1080, engine: 16200, top: 43, grip: 1.3, brake: 17500, armor: 0, w: 1.9, l: 3.9, base: 2.55, track: 1.62, radius: 0.47, comH: 0.78, stats: [['Speed', 0.95], ['Agility', 0.98], ['Mass', 0.3]] },
  { id: 'ranger', name: 'Ranger', blurb: 'Balanced 4×4. Enough weight to shoulder a cow, enough bite to dodge a bull.', mass: 1720, engine: 23200, top: 41, grip: 1.2, brake: 26000, armor: 0.18, w: 1.98, l: 4.6, base: 2.8, track: 1.68, radius: 0.48, comH: 0.86, stats: [['Speed', 0.82], ['Agility', 0.78], ['Mass', 0.58]] },
  { id: 'ironside', name: 'Ironside', blurb: 'Armoured hauler with a ram plough. Slow to turn, hard to spin.', mass: 2850, engine: 35500, top: 39, grip: 1.1, brake: 40000, armor: 0.42, w: 2.24, l: 5.2, base: 3.2, track: 1.88, radius: 0.6, comH: 1.02, stats: [['Speed', 0.68], ['Agility', 0.55], ['Mass', 0.96]] },
];

export const G = 15.5;
const REST = 0.34;

export interface Wheel { x: number; z: number; front: boolean; comp: number; contact: boolean; spin: number; slip: number; load: number; nx: number; ny: number; nz: number; gx: number; gy: number; gz: number }
export interface Hit { pen: number; nx: number; nz: number; px: number; pz: number }

const r0 = new THREE.Vector3(), F = new THREE.Vector3(), T = new THREE.Vector3(), f = new THREE.Vector3(), s = new THREE.Vector3(), vc = new THREE.Vector3(), n = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dq = new THREE.Quaternion(), grd = { x: 0, z: 0 };

/**
 * Rigid body on four ray-cast struts. Body frame matches the bison: +Z forward, +X left, +Y up.
 * Grip is a friction budget per tyre; `loss` drains it after a hit, which is what a spin-out *is* here.
 */
export class Vehicle {
  readonly pos = new THREE.Vector3();
  readonly q = new THREE.Quaternion();
  readonly v = new THREE.Vector3();
  readonly w = new THREE.Vector3();
  readonly fwd = new THREE.Vector3(0, 0, 1);
  readonly up = new THREE.Vector3(0, 1, 0);
  readonly left = new THREE.Vector3(1, 0, 0);
  readonly wheels: Wheel[];
  throttle = 0; steer = 0; brake = 0; hand = 0; boost = false;
  steerAngle = 0;
  loss = 0;
  health = 100;
  airTime = 0;
  grounded = 4;
  flipped = 0;
  /** ghost time after a reset: no collisions */
  ghost = 0;
  topScale = 1;
  lastHit = 99;
  landing = 0;
  private I: THREE.Vector3;
  private k: number;
  private c: number;

  constructor(readonly spec: Spec) {
    const { mass, w, l, base, track } = spec;
    this.wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => ({ x: (x * track) / 2, z: (z * base) / 2, front: z > 0, comp: 0.1, contact: true, spin: 0, slip: 0, load: 0, nx: 0, ny: 1, nz: 0, gx: 0, gy: 0, gz: 0 }));
    const h = 1.25;
    this.I = new THREE.Vector3((mass * (h * h + l * l)) / 12, (mass * (w * w + l * l)) / 11, (mass * (w * w + h * h)) / 8.5);
    this.k = (mass * G) / (4 * 0.115);
    this.c = 2 * 0.5 * Math.sqrt((this.k * mass) / 4);
  }
  get speed() { return this.v.dot(this.fwd); }
  get yaw() { return Math.atan2(this.fwd.x, this.fwd.z); }

  place(x: number, z: number, yaw: number, speed = 0) {
    this.q.setFromAxisAngle(tmp.set(0, 1, 0), yaw);
    this.basis();
    this.pos.set(x, height(x, z) + this.spec.comH + 0.08, z);
    this.v.copy(this.fwd).multiplyScalar(speed);
    this.w.set(0, 0, 0);
    this.loss = 0; this.flipped = 0; this.steerAngle = 0; this.airTime = 0;
    for (const o of this.wheels) { o.comp = 0.1; o.contact = true; }
  }
  basis() {
    this.left.set(1, 0, 0).applyQuaternion(this.q); this.up.set(0, 1, 0).applyQuaternion(this.q); this.fwd.set(0, 0, 1).applyQuaternion(this.q);
  }
  /** World-space impulse (N·s) at a world-space point. */
  impulse(jx: number, jy: number, jz: number, px: number, py: number, pz: number) {
    const m = this.spec.mass;
    this.v.x += jx / m; this.v.y += jy / m; this.v.z += jz / m;
    tmp.set(px - this.pos.x, py - this.pos.y, pz - this.pos.z).cross(tmp2.set(jx, jy, jz));
    this.spinBy(tmp.x, tmp.y, tmp.z);
  }
  private spinBy(tx: number, ty: number, tz: number) {
    const a = (tx * this.left.x + ty * this.left.y + tz * this.left.z) / this.I.x, b = (tx * this.up.x + ty * this.up.y + tz * this.up.z) / this.I.y, c = (tx * this.fwd.x + ty * this.fwd.y + tz * this.fwd.z) / this.I.z;
    this.w.addScaledVector(this.left, a).addScaledVector(this.up, b).addScaledVector(this.fwd, c);
  }
  /** Inverse effective mass for a horizontal contact normal at a point, yaw included. */
  invMassAt(px: number, pz: number, nx: number, nz: number) {
    const rx = px - this.pos.x, rz = pz - this.pos.z, c = rz * nx - rx * nz;
    return 1 / this.spec.mass + (c * c) / this.I.y;
  }
  velAt(px: number, pz: number, out: { x: number; z: number }) {
    const rx = px - this.pos.x, rz = pz - this.pos.z;
    out.x = this.v.x + this.w.y * rz; out.z = this.v.z - this.w.y * rx;
  }
  /** Oriented box against a circle on the ground plane. Normal points from the vehicle to the circle. */
  hitCircle(cx: number, cz: number, r: number, out: Hit) {
    const { w, l } = this.spec, fl = Math.hypot(this.fwd.x, this.fwd.z) || 1, fx = this.fwd.x / fl, fz = this.fwd.z / fl;
    const dx = cx - this.pos.x, dz = cz - this.pos.z, lx = dx * fz - dz * fx, lz = dx * fx + dz * fz, hw = w / 2, hl = l / 2;
    if (Math.abs(lx) > hw + r || Math.abs(lz) > hl + r) return false;
    let qx = clamp(lx, -hw, hw), qz = clamp(lz, -hl, hl), nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz);
    if (d > r) return false;
    if (d < 1e-4) {
      const ex = hw - Math.abs(lx), ez = hl - Math.abs(lz);
      if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; qx = nx * hw; d = -ex; } else { nx = 0; nz = Math.sign(lz) || 1; qz = nz * hl; d = -ez; }
    } else { nx /= d; nz /= d; }
    out.pen = r - d;
    out.nx = nx * fz + nz * fx; out.nz = -nx * fx + nz * fz;
    out.px = this.pos.x + qx * fz + qz * fx; out.pz = this.pos.z - qx * fx + qz * fz;
    return true;
  }

  step(dt: number, sub: number) {
    const { spec, pos, v, w, fwd, up, left } = this, m = spec.mass;
    const h = dt / sub;
    this.ghost = Math.max(0, this.ghost - dt); this.lastHit += dt;
    this.loss = damp(this.loss, 0, this.loss > 0.35 ? 0.62 : 2.4, dt);
    const vf0 = v.dot(fwd), av = Math.abs(vf0);
    const maxSteer = lerp(0.6, 0.062, smooth(2, 40, av));
    this.steerAngle = damp(this.steerAngle, clamp(this.steer, -1, 1) * maxSteer, Math.abs(this.steer) > 0.05 ? 9 : 13, dt);
    // terrain normals change slowly: refresh once per frame
    for (const o of this.wheels) {
      const x = pos.x + left.x * o.x + fwd.x * o.z, z = pos.z + left.z * o.x + fwd.z * o.z;
      gradient(x, z, grd, 0.6);
      const len = Math.hypot(grd.x, 1, grd.z); o.nx = -grd.x / len; o.ny = 1 / len; o.nz = -grd.z / len;
    }
    const top = spec.top * this.topScale * (this.boost ? 1.27 : 1);
    this.landing = 0;
    for (let i = 0; i < sub; i++) {
      this.basis();
      const vf = v.dot(fwd), grip = spec.grip * (1 - 0.74 * this.loss);
      let drive = this.throttle >= 0 ? this.throttle * spec.engine * (1 - clamp(vf / top) ** 3) : this.throttle * spec.engine * 0.5 * (1 - clamp(-vf / 11));
      if (this.boost) drive += spec.engine * 0.62 * (1 - clamp(vf / top) ** 4);
      if (vf > top) drive = 0;
      drive *= 1 - this.loss * 0.6;
      F.set(0, -m * G, 0); T.set(0, 0, 0);
      let contacts = 0;
      for (const o of this.wheels) {
        r0.copy(left).multiplyScalar(o.x).addScaledVector(fwd, o.z).addScaledVector(up, REST + spec.radius - 0.115 - spec.comH);
        const px = pos.x + r0.x, py = pos.y + r0.y, pz = pos.z + r0.z, gh = height(px, pz);
        n.set(o.nx, o.ny, o.nz);
        const un = Math.max(0.15, up.dot(n)), t = ((py - gh) * n.y) / un, comp = REST + spec.radius - t;
        const was = o.contact;
        o.contact = comp > 0 && up.y > 0.1;
        if (!o.contact) { o.comp = damp(o.comp, 0, 14, h); o.load = 0; o.spin += (drive > 0 ? 60 : vf / spec.radius) * h * (drive > 0 ? 1 : 1); o.slip = 0; continue; }
        contacts++;
        const cv = was ? clamp((comp - o.comp) / h, -6, 6) : clamp(-(v.y), 0, 6);
        o.comp = Math.min(comp, 0.42);
        let N = this.k * comp + this.c * cv;
        if (comp > 0.27) N += this.k * 5 * (comp - 0.27);
        N = clamp(N, 0, m * G * 3.2);
        if (!was && cv > 2) this.landing = Math.max(this.landing, cv);
        o.load = N;
        // contact patch, relative to the centre of mass
        r0.addScaledVector(up, -t);
        o.gx = pos.x + r0.x; o.gy = gh; o.gz = pos.z + r0.z;
        const st = o.front ? this.steerAngle : 0, cs = Math.cos(st), sn = Math.sin(st);
        f.copy(fwd).multiplyScalar(cs).addScaledVector(left, sn); f.addScaledVector(n, -f.dot(n)).normalize();
        s.crossVectors(n, f);
        vc.copy(w).cross(r0).add(v);
        const wf = vc.dot(f), ws = vc.dot(s), slip = Math.atan2(Math.abs(ws), Math.abs(wf) + 2.5);
        const rear = !o.front, hb = rear ? this.hand : 0;
        const mu = grip * (rear ? 1.07 : 1) * (1 - 0.58 * hb) * (1 - 0.28 * smooth(0.16, 0.7, slip)), lim = mu * Math.min(N, m * G * 0.62);
        let Fy = clamp(-ws * m * 0.25 * 15 , -lim, lim);
        let Fx = drive * (rear ? 0.29 : 0.21);
        const br = clamp(this.brake + hb * 0.45, 0, 1) * spec.brake * 0.25 + (Math.abs(this.throttle) < 0.02 ? m * 0.42 : 0) + m * 0.05;
        Fx -= clamp(wf * m * 12, -br, br);
        const l = Math.hypot(Fx, Fy);
        if (l > lim) { Fx *= lim / l; Fy *= lim / l; }
        o.slip = Math.max(Math.abs(ws) / 6, hb * Math.min(1, av / 8), l > lim * 1.2 && this.throttle > 0.5 && av < 9 ? 0.5 : 0);
        o.spin += ((hb > 0.5 ? 0 : wf) / spec.radius) * h;
        tmp.set(n.x * N + f.x * Fx + s.x * Fy, n.y * N + f.y * Fx + s.y * Fy, n.z * N + f.z * Fx + s.z * Fy);
        F.add(tmp);
        // the suspension keeps its full lever arm; tyre forces act near the roll centre so hard turns lean, not flip
        T.add(tmp2.copy(r0).cross(tmp.set(n.x * N, n.y * N, n.z * N)));
        r0.y *= 0.3 + 0.3 * this.loss;
        T.add(tmp2.copy(r0).cross(tmp.set(f.x * Fx + s.x * Fy, f.y * Fx + s.y * Fy, f.z * Fx + s.z * Fy)));
      }
      this.grounded = contacts;
      let sp = v.length();
      if (sp > 60) { v.multiplyScalar(60 / sp); sp = 60; } // no hit launches a truck into orbit
      F.addScaledVector(v, -0.0016 * m * sp * 0.24);
      if (contacts) F.addScaledVector(up, -m * 0.0042 * sp * sp);
      v.addScaledVector(F, h / m);
      this.spinBy(T.x * h, T.y * h, T.z * h);

      if (contacts >= 2) {
        // yaw assist: arcade-tight response while the tyres still have a budget
        const lim = (grip * G * 1.12) / Math.max(5, Math.abs(vf)), want = clamp((vf * Math.tan(this.steerAngle)) / spec.base, -lim, lim) * (1 + 0.55 * this.hand);
        const k = (1 - this.loss) ** 2 * 7.5;
        w.addScaledVector(up, (want - w.dot(up)) * (1 - Math.exp(-k * h)));
        const rd = Math.exp(-1.9 * h), a = w.dot(left), b = w.dot(fwd);
        w.addScaledVector(left, a * (rd - 1)).addScaledVector(fwd, b * (rd - 1));
        w.addScaledVector(up, w.dot(up) * (Math.exp(-0.5 * h) - 1));
      } else {
        // airborne: gently level out towards the landing
        gradient(pos.x + v.x * 0.35, pos.z + v.z * 0.35, grd, 1.2);
        tmp.set(-grd.x, 1, -grd.z).normalize();
        if (up.y > 0.25) w.addScaledVector(tmp2.crossVectors(up, tmp), 7.5 * h * (1 - this.loss * 0.7));
        w.multiplyScalar(Math.exp(-(0.9 - 0.5 * this.loss) * h));
      }
      const wl = w.length();
      if (wl > 9) w.multiplyScalar(9 / wl);
      pos.addScaledVector(v, h);
      if (wl > 1e-5) this.q.premultiply(dq.setFromAxisAngle(tmp.copy(w).multiplyScalar(1 / w.length()), w.length() * h)).normalize();
      this.scrape(h);
    }
    this.basis();
    this.airTime = this.grounded === 0 ? this.airTime + dt : 0;
    this.flipped = up.y < 0.4 && v.lengthSq() < 60 ? this.flipped + dt : Math.max(0, this.flipped - dt * 2);
    // last-resort push back into the valley (canyon walls are handled as contacts)
    const c = center(pos.z), lat = pos.x - c, lim = edge(pos.z) + 2;
    if (Math.abs(lat) > lim) {
      const sd = Math.sign(lat), over = Math.abs(lat) - lim, a = headingAt(pos.z), nx = Math.cos(a) * sd, nz = -Math.sin(a) * sd, out = v.x * nx + v.z * nz;
      if (out > 0) { v.x -= nx * out * 0.9 * Math.min(1, dt * 14); v.z -= nz * out * 0.9 * Math.min(1, dt * 14); }
      v.x -= nx * over * 5 * dt; v.z -= nz * over * 5 * dt;
    }
  }

  /** Body corners against the ground, for rollovers and hard landings. */
  private scrape(_h: number) {
    const { w: W, l: L } = this.spec, m = this.spec.mass;
    for (let i = 0; i < 8; i++) {
      const lx = (i & 1 ? 0.5 : -0.5) * W, lz = (i & 2 ? 0.48 : -0.48) * L, ly = i & 4 ? 0.88 : -0.42;
      r0.copy(this.left).multiplyScalar(lx * (i & 4 ? 0.8 : 1)).addScaledVector(this.fwd, lz * (i & 4 ? 0.55 : 1)).addScaledVector(this.up, ly);
      const x = this.pos.x + r0.x, y = this.pos.y + r0.y, z = this.pos.z + r0.z, pen = height(x, z) - y;
      if (pen <= 0) continue;
      this.pos.y += pen * 0.35;
      vc.copy(this.w).cross(r0).add(this.v);
      if (vc.y >= 0) continue;
      tmp.set(r0.z * -1, 0, r0.x); // r × up
      const inv = 1 / m + (tmp.dot(this.left) ** 2) / this.I.x + (tmp.dot(this.fwd) ** 2) / this.I.z + (tmp.dot(this.up) ** 2) / this.I.y;
      const j = (-vc.y * 1.18) / inv, hs = Math.hypot(vc.x, vc.z), fr = Math.min(0.42 * j, (hs / inv) * 0.5);
      this.impulse(hs > 0.01 ? (-vc.x / hs) * fr : 0, j, hs > 0.01 ? (-vc.z / hs) * fr : 0, x, y, z);
    }
  }
}

/* ------------------------------------------------------------------ rival driver */
export interface Threat { x: number; z: number; vx: number; vz: number; r: number }
export class Driver {
  lane = 0;
  private think = Math.random() * 0.2;
  private panic = 0;
  constructor(readonly car: Vehicle, readonly skill: number, readonly nerve: number) {}
  update(dt: number, threats: (x0: number, x1: number, z0: number, z1: number, fn: (t: Threat) => void) => void, pace: number) {
    const c = this.car, z = c.pos.z, sp = Math.max(6, c.speed), hd = headingAt(z), lat = c.pos.x - center(z);
    this.think -= dt;
    if (this.think <= 0) {
      this.think = 0.11 + Math.random() * 0.06;
      // Score a fan of lateral corridors against predicted animal and rock positions.
      const reach = 14 + sp * 1.25, w = Math.min(half(z + reach * 0.7) - 5, edge(z + reach * 0.7) - 2.5), N = 11, cost = new Float32Array(N), span = Math.min(w * 2, 34);
      const lane = (i: number) => clamp(lat + (i / (N - 1) - 0.5) * span, -w, w);
      for (let i = 0; i < N; i++) { const l = lane(i); cost[i] = Math.abs(l - lat) * 0.05 + Math.abs(l - this.lane) * 0.05 + Math.max(0, Math.abs(l) - 9) * 0.035; }
      threats(c.pos.x - 40, c.pos.x + 40, z - 4, z + reach + 22, (t) => {
        const rel = sp - (t.vx * Math.sin(hd) + t.vz * Math.cos(hd)), dz = t.z - z;
        const tt = rel > 1 ? dz / rel : dz > 0 ? 9 : 0;
        if (tt < 0 || tt > 2.6) return;
        const tl = t.x + t.vx * tt - center(t.z + t.vz * tt);
        for (let i = 0; i < N; i++) { const path = lerp(lat, lane(i), clamp(tt / 0.9)), g = Math.abs(tl - path) - t.r - 1.25; if (g < 1.6) cost[i] += (1.6 - g) * (2.7 - tt) * 0.9; }
      });
      let b = 0; for (let i = 1; i < N; i++) if (cost[i] < cost[b]) b = i;
      this.lane = lane(b); this.panic = clamp(cost[b] / 4);
    }
    const ahead = 7 + sp * 0.42, tz = z + ahead * Math.cos(hd), tx = center(tz) + this.lane, want = Math.atan2(tx - c.pos.x, tz - z);
    const e = angDiff(c.yaw, want);
    c.steer = clamp(e * (3.4 + sp * 0.05) - c.w.y * 0.12, -1, 1);
    const goal = c.spec.top * pace * this.skill * (1 - 0.42 * this.panic * (1 - this.nerve));
    c.throttle = Math.abs(e) > 2 ? 0.5 : clamp((goal - c.speed) * 0.5, 0, 1);
    c.brake = c.speed > goal + 5 ? 0.5 : 0;
    c.hand = 0;
    if (Math.abs(e) > 2.2 && c.speed < 3) { c.throttle = -1; c.steer = -Math.sign(e); }
  }
}
