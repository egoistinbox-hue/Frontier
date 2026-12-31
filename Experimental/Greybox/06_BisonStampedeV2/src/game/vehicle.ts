// Rigid-body off-road vehicle: ray suspension, combined-slip tyres, chassis contact.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../bison/gait';
import { BASE_F, BASE_R, TRACK, WHEEL_R, dent, numberTexture, springGeometry, truckGeometry, truckMaterial, wheelGeometry, type Livery } from './truck';
import type { World } from './world';

const COM = 0.74, TOP = 0.10, REST = 0.52, BUMP = 0.35;
const n = new THREE.Vector3(), f = new THREE.Vector3(), s = new THREE.Vector3(), r = new THREE.Vector3(), vp = new THREE.Vector3(), F = new THREE.Vector3(), T = new THREE.Vector3(), tmp = new THREE.Vector3(), tq = new THREE.Vector3();
const dq = new THREE.Quaternion(), qi = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);

export interface Wheel { x: number; z: number; c: number; load: number; ground: boolean; spin: number; rate: number; slip: number; px: number; py: number; pz: number; water: number; trackX: number; trackZ: number }

export class Vehicle {
  readonly pos = new THREE.Vector3(); readonly vel = new THREE.Vector3(); readonly quat = new THREE.Quaternion(); readonly ang = new THREE.Vector3();
  readonly L = new THREE.Vector3(1, 0, 0); readonly U = new THREE.Vector3(0, 1, 0); readonly D = new THREE.Vector3(0, 0, 1);
  readonly mass = 1650; readonly inertia = new THREE.Vector3(2500, 2900, 1050); // pitch, yaw, roll
  readonly wheels: Wheel[] = [[TRACK, BASE_F], [-TRACK, BASE_F], [TRACK, BASE_R], [-TRACK, BASE_R]].map(([x, z]) => ({ x, z, c: 0.17, load: 0, ground: false, spin: 0, rate: 0, slip: 0, px: 0, py: 0, pz: 0, water: 0, trackX: 0, trackZ: 0 }));
  throttle = 0; steer = 0; brake = 0; hand = false; boost = false;
  wheelAngle = 0; spin = 0; health = 1; air = 0; airTime = 0; forward = 0; side = 0; grounded = 0; flip = 0; rpm = 0.2; power = 1; top = 31; hitCool = 0; righted = false; landed = 0; submerged = 0; wreck = 0;
  // Visuals
  readonly root = new THREE.Group(); readonly body: THREE.Mesh; readonly geo: THREE.BufferGeometry; private clean: Float32Array; private cleanN: Float32Array; private dirt: { value: number }; private flag: THREE.Mesh; private fA = 0; private fV = 0; private lastV = new THREE.Vector3();

  constructor(readonly name: string, readonly livery: Livery, readonly index: number) {
    this.geo = truckGeometry(livery); this.clean = (this.geo.attributes.position.array as Float32Array).slice(); this.cleanN = (this.geo.attributes.normal.array as Float32Array).slice();
    const m = truckMaterial(); this.dirt = m.uDirt; this.body = new THREE.Mesh(this.geo, m.material); this.body.castShadow = this.body.receiveShadow = true; this.root.add(this.body);
    const nm = new THREE.MeshStandardMaterial({ map: numberTexture(livery), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [x, ry, y, z, rx, sz] of [[0.80, Math.PI / 2, 0.97, 0.10, 0, 0.44], [-0.80, -Math.PI / 2, 0.97, 0.10, 0, 0.44], [0, Math.PI, 1.845, -0.24, -Math.PI / 2, 0.52]] as const) { const p = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), nm); p.position.set(x, y, z); p.rotation.set(rx, x ? ry : 0, x ? 0 : Math.PI); this.body.add(p); }
    const fg = new THREE.PlaneGeometry(0.42, 0.26, 6, 1).translate(0.21, 0, 0); this.flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: livery.accent, side: THREE.DoubleSide, roughness: 0.9 }));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 1.5, 5).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ color: 0x111111 })); pole.position.set(-0.58, 1.24, -1.9); this.flag.position.set(0, 1.34, 0); this.flag.rotation.y = Math.PI / 2; pole.add(this.flag); this.body.add(pole);
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get heading() { return Math.atan2(this.D.x, this.D.z); }
  place(x: number, z: number, heading: number, world: World, speed = 0) {
    this.pos.set(x, world.height(x, z) + COM + 0.05, z); world.normal(x, z, n); this.quat.setFromUnitVectors(Y, n).multiply(dq.setFromAxisAngle(Y, heading)); this.axes();
    this.vel.copy(this.D).multiplyScalar(speed); this.ang.set(0, 0, 0); this.spin = 0; this.flip = 0; this.wheels.forEach((w) => { w.c = 0.17; w.trackX = 0; }); this.air = 0; this.wreck = 0;
  }
  repair(full = true) { this.health = 1; if (!full) return; (this.geo.attributes.position.array as Float32Array).set(this.clean); (this.geo.attributes.normal.array as Float32Array).set(this.cleanN); this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true; this.dirt.value = 0.22; }
  private axes() { const { x, y, z, w } = this.quat; this.L.set(1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)); this.U.set(2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)); this.D.set(2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)); }
  velocityAt(p: THREE.Vector3, out: THREE.Vector3) { return out.copy(p).sub(this.pos).cross(this.ang).negate().add(this.vel); }
  private spinUp(torque: THREE.Vector3, k: number) {
    const a = torque.dot(this.L) / this.inertia.x * k, b = torque.dot(this.U) / this.inertia.y * k, c = torque.dot(this.D) / this.inertia.z * k;
    this.ang.addScaledVector(this.L, a).addScaledVector(this.U, b).addScaledVector(this.D, c);
  }
  impulse(J: THREE.Vector3, at: THREE.Vector3) { this.vel.addScaledVector(J, 1 / this.mass); this.spinUp(tq.copy(at).sub(this.pos).cross(J), 1); }
  /** Bend metal: world-space point and direction. */
  crumple(at: THREE.Vector3, dir: THREE.Vector3, amount: number) {
    const p = tmp.copy(at).sub(this.pos).applyQuaternion(qi.copy(this.quat).invert()); const d = r.copy(dir).applyQuaternion(qi).normalize(); dent(this.geo, clamp(p.x, -0.9, 0.9), clamp(p.y + COM, 0.6, 1.7), clamp(p.z, -2.15, 2.2), d.x, d.y, d.z, amount);
  }

  step(dt: number, world: World) {
    const h = dt, g = 9.81; this.axes(); this.spin = Math.max(0, this.spin - h); this.hitCool = Math.max(0, this.hitCool - h); this.righted = false;
    this.forward = this.vel.dot(this.D); this.side = this.vel.dot(this.L); const v = Math.abs(this.forward), out = this.spin > 0;
    // Speed-sensitive steering with gentle self-correction into a slide.
    const max = 0.56 / (1 + (v / 15.5) ** 2 * 0.9) + 0.055, slide = v > 4 ? Math.atan2(this.side, v) : 0;
    const want = clamp(this.steer * max + clamp(slide * (this.hand ? 0.35 : 0.72), -0.5, 0.5) * (this.forward > 0 ? 1 : 0), -0.62, 0.62); this.wheelAngle += (want - this.wheelAngle) * (1 - Math.exp(-h * 11));
    F.set(0, -g * this.mass, 0); T.set(0, 0, 0); let contacts = 0, sub = 0;
    const topV = this.top * (this.boost ? 1.33 : 1), acc = (this.boost ? 14.5 : 10) * this.power, dead = this.wreck > 0;
    const drive = dead ? 0 : this.throttle >= 0 ? this.throttle * acc * Math.max(0, 1 - Math.pow(Math.max(0, this.forward) / topV, 2.2)) : this.forward > 1.2 ? 0 : this.throttle * 6 * Math.max(0, 1 - Math.pow(Math.max(0, -this.forward) / 9, 2));
    const brake = Math.max(this.brake, this.throttle < 0 && this.forward > 1.2 ? -this.throttle : 0, dead ? 0.5 : 0);
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i], rear = i > 1; r.set(0, 0, 0).addScaledVector(this.L, w.x).addScaledVector(this.U, TOP).addScaledVector(this.D, w.z);
      const ax = this.pos.x + r.x, ay = this.pos.y + r.y, az = this.pos.z + r.z, gx = ax - this.U.x * 0.4, gz = az - this.U.z * 0.4, gy = world.height(gx, gz);
      const reach = this.U.y > 0.25 ? (ay - gy) / this.U.y - WHEEL_R : 9, c = REST - reach; w.ground = c > 0;
      if (!w.ground) { w.c += (0 - w.c) * Math.min(1, h * 9); w.load = 0; w.slip *= 1 - h * 4; w.rate += ((this.throttle * 60 + v / WHEEL_R) - w.rate) * h * 2; w.spin += w.rate * h; w.water = 0; continue; }
      contacts++; const cc = Math.min(c, 0.48), cd = clamp((cc - w.c) / h, -7, 7); w.c = cc;
      world.normal(gx, gz, n); n.lerp(this.U, 0.25).normalize();
      const N = Math.max(0, 25500 * cc + (cd > 0 ? 3300 : 3700) * cd + (cc > BUMP ? 150000 * (cc - BUMP) : 0)); w.load = N;
      r.addScaledVector(this.U, -reach - WHEEL_R); w.px = this.pos.x + r.x; w.py = gy; w.pz = this.pos.z + r.z;
      vp.copy(this.ang).cross(r).add(this.vel);
      const a = rear ? 0 : this.wheelAngle; f.copy(this.D).multiplyScalar(Math.cos(a)).addScaledVector(this.L, Math.sin(a)); f.addScaledVector(n, -f.dot(n)).normalize(); s.copy(n).cross(f);
      const vf = vp.dot(f), vs = vp.dot(s), depth = world.waterDepth(w.px, w.pz); w.water = depth; sub += depth;
      let mu = (depth > 0.06 ? 0.86 : 1.12) * (out ? mix(1, 0.34, Math.min(1, this.spin * 1.4)) : 1); const muN = mu * Math.min(N, 11500), locked = this.hand && rear;
      let fy = -muN * (locked ? 0.42 : 1) * Math.sin(1.45 * Math.atan(7.5 * (vs / (Math.abs(vf) * 0.92 + 2.6))));
      let fx = drive * this.mass * (rear ? 0.29 : 0.21); if (brake > 0) fx -= Math.sign(vf) * Math.min(brake * this.mass * 3.2, Math.abs(vf) * 400 / h * 0.5); if (locked) fx -= Math.sign(vf) * Math.min(muN * 0.62, Math.abs(vf) * 400 / h * 0.5);
      fx -= vf * (14 + depth * 210); const mag = Math.hypot(fx / 1.08, fy), sl = mag / Math.max(1, muN); if (sl > 1) { fx /= sl; fy /= sl; }
      w.slip = clamp(Math.abs(vs) * 0.16 + Math.max(0, sl - 0.85) * 0.8 + (locked ? 0.5 : 0) + (drive > 6 && v < 9 ? 0.5 : 0)); w.rate = locked ? 0 : vf / WHEEL_R + (drive > 0 ? Math.max(0, sl - 0.9) * 24 : 0); w.spin += w.rate * h;
      tmp.copy(n).multiplyScalar(N); F.add(tmp); T.add(tq.copy(r).cross(tmp));
      tmp.copy(f).multiplyScalar(fx).addScaledVector(s, fy); F.add(tmp); r.addScaledVector(this.U, 0.40); T.add(tq.copy(r).cross(tmp));
    }
    this.submerged = sub / 4; this.grounded = contacts;
    if (contacts === 0) { this.air += h; this.airTime = this.air; world.normal(this.pos.x, this.pos.z, n); T.addScaledVector(tq.copy(this.U).cross(n), 2600); T.addScaledVector(this.L, -this.throttle * 260); T.addScaledVector(this.U, this.steer * 700); }
    else { if (this.air > 0.35) this.landed = this.air; this.air = 0; }
    const sp = this.vel.length(); F.addScaledVector(this.vel, -0.75 * sp - 8 - this.submerged * 260); F.addScaledVector(this.U, -0.7 * v * v * (contacts ? 1 : 0));
    // Chassis against terrain.
    let scrape = 0;
    if (this.U.y < 0.8 || this.air > 0 || this.wheels.some((w) => w.c > 0.4)) for (const p of HULL) {
      r.set(0, 0, 0).addScaledVector(this.L, p[0]).addScaledVector(this.U, p[1] - COM).addScaledVector(this.D, p[2]); const x = this.pos.x + r.x, z = this.pos.z + r.z, pen = world.height(x, z) - (this.pos.y + r.y); if (pen <= 0) continue;
      world.normal(x, z, n); vp.copy(this.ang).cross(r).add(this.vel); const vn = vp.dot(n), N = Math.max(0, 90000 * Math.min(pen, 0.4) - 5200 * vn); tmp.copy(vp).addScaledVector(n, -vn); const vt = tmp.length();
      tmp.multiplyScalar(vt > 0.05 ? -Math.min(N * 0.8, vt * 1100) / vt : 0).addScaledVector(n, N); F.add(tmp); T.add(tq.copy(r).cross(tmp)); scrape++;
    }
    this.vel.addScaledVector(F, h / this.mass); this.spinUp(T, h);
    this.ang.multiplyScalar(Math.exp(-h * (contacts ? 1.1 : 0.35))); if (contacts > 1 && !out) { const yr = this.ang.dot(this.U); this.ang.addScaledVector(this.U, -yr * (1 - Math.exp(-h * (this.hand ? 0.6 : 2.2)))); }
    if (this.ang.length() > 9) this.ang.setLength(9);
    this.pos.addScaledVector(this.vel, h); const w2 = this.ang.length(); if (w2 > 1e-5) { this.quat.premultiply(dq.setFromAxisAngle(tmp.copy(this.ang).divideScalar(w2), w2 * h)).normalize(); }
    const floor = world.height(this.pos.x, this.pos.z) + 0.34; if (this.pos.y < floor) { this.pos.y = floor; if (this.vel.y < 0) this.vel.y *= -0.1; }
    // Keep the race on the course: canyon walls push back.
    const cx = world.center(this.pos.z), d = this.pos.x - cx, W = world.half(this.pos.z, d > 0 ? 1 : -1) + 7; if (Math.abs(d) > W) { const k = Math.sign(d); this.vel.x -= k * (Math.abs(d) - W) * 14 * h; if (this.vel.x * k > 0) this.vel.x *= Math.exp(-h * 3); }
    this.flip = this.U.y < 0.35 && this.speed < 13 ? this.flip + h : Math.max(0, this.flip - h * 2);
    if (this.flip > 0.75) { const hd = this.heading; this.place(this.pos.x, this.pos.z, Math.abs(this.D.y) > 0.9 ? world.heading(this.pos.z) : hd, world, 4); this.pos.y += 0.7; this.righted = true; }
    const rpm = clamp(0.18 + v / this.top * 0.62 + Math.abs(this.throttle) * 0.2 + (contacts ? 0 : 0.2) + (this.boost ? 0.12 : 0)); this.rpm += (rpm - this.rpm) * (1 - Math.exp(-h * 6));
    this.scrape = scrape;
  }
  scrape = 0;

  /** Push visual state (call once per frame). */
  sync(dt: number, fleet: Fleet) {
    this.axes(); this.root.position.copy(this.pos).addScaledVector(this.U, -COM); this.root.quaternion.copy(this.quat);
    this.dirt.value = Math.min(0.95, this.dirt.value + dt * 0.0035 * Math.min(1, this.speed / 15)); if (this.submerged > 0.2) this.dirt.value = Math.max(0.2, this.dirt.value - dt * 0.25);
    const acc = dt > 0 ? tmp.copy(this.vel).sub(this.lastV).divideScalar(dt).dot(this.D) : 0; this.lastV.copy(this.vel); this.fV += (-this.fA * 160 - this.fV * 6 - clamp(acc, -40, 40) * 0.5 - this.speed * 0.6) * Math.min(dt, 0.03); this.fA = clamp(this.fA + this.fV * Math.min(dt, 0.03), -1, 1); (this.flag.parent as THREE.Mesh).rotation.x = this.fA;
    const t = performance.now() * 0.001, p = this.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 14 - t * (8 + this.speed)) * 0.05 * x / 0.42 * smooth(0, 8, this.speed + 2)); } p.needsUpdate = true;
    this.wheels.forEach((w, i) => {
      const y = COM + TOP - (REST - Math.max(0, Math.min(w.c, 0.44))), id = this.index * 4 + i, a = i < 2 ? this.wheelAngle : 0;
      M.makeRotationY(a).multiply(M2.makeRotationX(w.spin)); M.setPosition(w.x * 1.0, y, w.z); M.premultiply(M2.compose(this.root.position, this.quat, one)); fleet.wheels.setMatrixAt(id, M);
      fleet.link(fleet.arms, id * 2, this, w.x * 0.42, 0.58, w.z + 0.16, w.x * 0.88, y, w.z, 0.034); fleet.link(fleet.arms, id * 2 + 1, this, w.x * 0.42, 0.58, w.z - 0.34, w.x * 0.88, y, w.z, 0.034); fleet.link(fleet.coils, id, this, w.x * 0.60, 1.10, w.z * 0.985, w.x * 0.84, y + 0.04, w.z, 0.075);
    });
  }
}
const HULL = [[0.8, 0.55, 2.2], [-0.8, 0.55, 2.2], [0.8, 0.6, -2.1], [-0.8, 0.6, -2.1], [0.75, 1.12, 2.0], [-0.75, 1.12, 2.0], [0.72, 1.25, -2.0], [-0.72, 1.25, -2.0], [0.68, 1.82, 0.3], [-0.68, 1.82, 0.3], [0.68, 1.82, -0.72], [-0.68, 1.82, -0.72], [0.98, 0.85, 1.45], [-0.98, 0.85, 1.45], [0.98, 0.85, -1.42], [-0.98, 0.85, -1.42]];

export class Fleet {
  readonly group = new THREE.Group(); readonly wheels: THREE.InstancedMesh; readonly arms: THREE.InstancedMesh; readonly coils: THREE.InstancedMesh;
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private q = new THREE.Quaternion();
  constructor(readonly list: Vehicle[]) {
    const n = list.length, tm = truckMaterial(); tm.uDirt.value = 0.5; const metal = new THREE.MeshStandardMaterial({ color: 0x35373a, roughness: 0.5, metalness: 0.7 }), coil = new THREE.MeshStandardMaterial({ color: 0xc8921f, roughness: 0.4, metalness: 0.4 });
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), tm.material, n * 4); this.arms = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), metal, n * 8); this.coils = new THREE.InstancedMesh(springGeometry(), coil, n * 4);
    for (const m of [this.wheels, this.arms, this.coils]) { m.frustumCulled = false; m.castShadow = m !== this.coils; m.receiveShadow = true; this.group.add(m); } for (const v of list) this.group.add(v.root);
  }
  link(m: THREE.InstancedMesh, i: number, v: Vehicle, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r2: number) {
    const a = this.a.set(ax, ay, az).applyQuaternion(v.quat).add(v.root.position), b = this.b.set(bx, by, bz).applyQuaternion(v.quat).add(v.root.position); const d = tmp.copy(b).sub(a), len = d.length(); this.q.setFromUnitVectors(Y, d.divideScalar(len || 1));
    M.compose(a.add(b).multiplyScalar(0.5), this.q, tq.set(r2, len, r2)); m.setMatrixAt(i, M);
  }
  sync(dt: number) { for (const v of this.list) if (v.root.visible) v.sync(dt, this); this.wheels.instanceMatrix.needsUpdate = this.arms.instanceMatrix.needsUpdate = this.coils.instanceMatrix.needsUpdate = true; }
}
