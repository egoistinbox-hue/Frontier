import * as THREE from 'three';
import type { Sound } from '../audio';
import type { Bison, Herd } from '../bison/herd';
import { TAU, clamp, damp, rand } from '../math';
import type { Vehicle } from '../vehicle/vehicle';
import type { Prop } from '../world/props';
import type { Boulder } from '../world/rocks';
import { cliff, half, height } from '../world/route';
import type { World } from '../world/world';

/** Turns simulation events into dust, dirt, prints, shake, lens grit and sound. */
export class Effects {
  /** 0..1, squared before use: camera trauma from impacts */
  trauma = 0;
  lens = 0;
  hurt = 0;
  readonly kick = new THREE.Vector3();
  readonly cam = new THREE.Vector3();
  readonly camRight = new THREE.Vector3(1, 0, 0);
  private rate: number;
  private stones: THREE.InstancedMesh;
  private stoneP: Float32Array;
  private uR = { value: 0 };
  private uT = { value: 0 };
  private tracks = new Map<Vehicle, { x: number; z: number; y: number; on: boolean }[]>();
  private farDust = 0;

  constructor(private w: World, private s: Sound, dustCap: number) {
    this.rate = dustCap / 2200;
    const n = 260, g = new THREE.DodecahedronGeometry(0.034, 0), m = new THREE.MeshLambertMaterial({ color: 0xa98459 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uR = this.uR; sh.uniforms.uT = this.uT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uR, uT;').replace('#include <begin_vertex>', `vec3 transformed = position;
float sd = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 43758.5);
transformed.y += abs(sin(uT * (15.0 + sd * 13.0) + sd * 40.0)) * uR * (0.04 + 0.3 * sd * sd);`);
    };
    this.stones = new THREE.InstancedMesh(g, m, n);
    this.stones.frustumCulled = false; this.stones.castShadow = true;
    this.stoneP = new Float32Array(n * 2).fill(1e6);
    w.scene.add(this.stones);
  }
  private pan(x: number, z: number) { const dx = x - this.cam.x, dz = z - this.cam.z, d = Math.hypot(dx, dz) || 1; return (dx * this.camRight.x + dz * this.camRight.z) / d; }

  /** The ground itself reacts: loose stones hop harder the closer and heavier the herd. */
  ground(dt: number, x: number, z: number, vx: number, vz: number, rumble: number) {
    this.uT.value += dt; this.uR.value = damp(this.uR.value, rumble, 10, dt);
    const R = 15, P = this.stoneP, m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let dirty = false;
    for (let i = 0; i < P.length / 2; i++) {
      if (Math.hypot(P[i * 2] - x, P[i * 2 + 1] - z) < R + 1) continue;
      const fast = Math.hypot(vx, vz) > 5, a = fast ? Math.atan2(vx, vz) + rand(-1.4, 1.4) : rand(0, TAU), d = P[i * 2] > 1e5 ? Math.sqrt(Math.random()) * R : R * rand(0.86, 1);
      const px = (P[i * 2] = x + Math.sin(a) * d), pz = (P[i * 2 + 1] = z + Math.cos(a) * d), k = rand(0.5, 1.9);
      this.stones.setMatrixAt(i, m.compose(v.set(px, height(px, pz) + 0.02, pz), q.setFromAxisAngle(up, rand(0, 6)), s.set(k, k * 0.7, k * rand(0.7, 1.2))));
      dirty = true;
    }
    if (dirty) this.stones.instanceMatrix.needsUpdate = true;
    if (rumble > 0.3 && Math.random() < rumble * dt * 30 * this.rate) { const a = rand(0, TAU), d = rand(3, 14), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; this.w.dust.spawn(px, height(px, pz) + 0.1, pz, 0, 0.3, 0, 1.6, 0.8, 3, 0.1 * rumble); }
    this.trauma = damp(this.trauma, 0, 1.7, dt); this.lens = damp(this.lens, 0, 0.42, dt); this.hurt = damp(this.hurt, 0, 2.2, dt); this.kick.multiplyScalar(Math.exp(-7 * dt));
  }

  hoof(kind: 0 | 1, x: number, y: number, z: number, power: number, b: Bison) {
    const { dust, clods, marks } = this.w, d = b.dist, sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), big = b.alpha ? 2.1 : 1;
    if (kind === 0) {
      if (d < 40 && (d < 20 || Math.random() < 0.6)) dust.spawn(x, y + 0.05, z, b.vx * 0.1 + rand(-0.9, 0.9), rand(0.4, 1.1) * power, b.vz * 0.1 + rand(-0.9, 0.9), rand(0.9, 1.7), 0.32 * big, rand(1.3, 2.3) * big, 0.3 * clamp(power, 0.2, 1.3));
      if (d < 46) marks.add(0, x, y, z, b.yaw, 0.085 * b.scale, 0.115 * b.scale, 0.62);
      if (d < 26 && Math.random() < 0.6) clods.spawn(x, y + 0.05, z, rand(-2.4, 2.4), rand(1.4, 3.4) * power, rand(-2.4, 2.4), 1.2, rand(0.018, 0.05) * big);
      if (d < 18) { this.s.hoof(d, this.pan(x, z), power * big); this.trauma = Math.min(1, this.trauma + (0.022 * power * big * big) / (1 + d * 0.3)); }
    } else if (d < 52) {
      // the hoof tears out and flings a fan of soil backwards
      const n = (d < 24 ? 4 : 2) * (b.alpha ? 2 : 1);
      for (let i = 0; i < n; i++) clods.spawn(x, y + 0.05, z, b.vx * 0.25 - sx * rand(2, 7) * power + rand(-1.6, 1.6), rand(2, 6) * power, b.vz * 0.25 - sz * rand(2, 7) * power + rand(-1.6, 1.6), rand(1.1, 1.9), rand(0.02, 0.085) * big);
      if (d < 28 && Math.random() < 0.55) dust.spawn(x, y + 0.1, z, -sx * 1.8 + rand(-0.6, 0.6), rand(0.7, 1.6), -sz * 1.8 + rand(-0.6, 0.6), rand(0.9, 1.5), 0.3, rand(1.2, 2) * big, 0.22 * power);
    }
  }
  /** Rolling clouds: every runner drags a wake, the far herd raises whole banks of dust. */
  trail(dt: number, herd: Herd, focus: number, px: number) {
    const { dust } = this.w;
    for (const b of herd.list) {
      if (b.state === 'off' || b.dist > 260) continue;
      const v = Math.hypot(b.vx, b.vz);
      if (v < 4) continue;
      const far = b.dist > 110, hot = b.state === 'charge' || b.state === 'alert' || b.state === 'tumble' || b.alpha, lane = Math.abs(b.x - px) < 4.5 && b.dist < 45 ? 0.55 : 1;
      b.dust -= dt * (far ? 0.8 : hot ? 8 : 2.2) * this.rate * (v / 14);
      if (b.dust > 0) continue;
      b.dust = rand(0.7, 1.3);
      const y = height(b.x, b.z), k = b.scale / 2.9;
      if (far) dust.spawn(b.x, y + 1, b.z, b.vx * 0.3, 1.1, b.vz * 0.3, rand(4, 6), 3.6, rand(11, 18), 0.46);
      else dust.spawn(b.x - b.vx * 0.09 + rand(-0.5, 0.5), y + 0.35, b.z - b.vz * 0.09, b.vx * 0.22 + rand(-0.8, 0.8), rand(1, 2.6), b.vz * 0.22 + rand(-0.8, 0.8), rand(2.6, 4.4), 1.4 * k, rand(5.5, 9.4) * k, (hot ? 0.48 : 0.38) * lane);
    }
    this.farDust -= dt * 3.4 * this.rate;
    if (this.farDust < 0 && herd.startled) {
      this.farDust += 1;
      const z = focus + rand(120, 520), side = Math.random() < 0.5 ? -1 : 1, k = cliff(z), x = herd.list[0].x * 0 + (z > focus + 330 ? rand(-1, 1) : side) * (half(z) * rand(0.5, 1.15)), c = this.centre(z);
      if (k < 0.6) this.w.dust.spawn(c + x, height(c + x, z) + 2, z, 0, 2.4, 4, rand(6, 9), 9, rand(26, 44), 0.42);
    }
  }
  centre: (z: number) => number = () => 0;

  wheels(car: Vehicle, dt: number, dist: number) {
    const { dust, clods, marks } = this.w, v = car.v.length();
    let t = this.tracks.get(car);
    if (!t) { t = car.wheels.map(() => ({ x: 0, y: 0, z: 0, on: false })); this.tracks.set(car, t); }
    if (dist > 110) { t.forEach((o) => (o.on = false)); return; }
    car.wheels.forEach((w, i) => {
      const p = t![i];
      if (!w.contact || v < 1.5) { p.on = false; return; }
      const work = clamp(v / 34) * 0.5 + w.slip * 1.2 + (car.boost && !w.front ? 0.5 : 0);
      if (Math.random() < dt * (w.front ? 7 : 24) * work * this.rate) dust.spawn(w.gx, w.gy + 0.12, w.gz, car.v.x * 0.16 + rand(-1, 1), rand(0.6, 1.8), car.v.z * 0.16 + rand(-1, 1), rand(1.2, 2.5), 0.5, rand(2.3, 4.6), clamp(0.16 + 0.2 * work, 0, 0.42));
      if (!w.front && Math.random() < dt * 34 * (w.slip + (car.boost ? 0.5 : 0.12)) * clamp(v / 14)) clods.spawn(w.gx, w.gy + 0.08, w.gz, car.v.x * 0.4 - car.fwd.x * rand(3, 9) + rand(-2, 2), rand(2, 6.5), car.v.z * 0.4 - car.fwd.z * rand(3, 9) + rand(-2, 2), 1.4, rand(0.02, 0.07));
      if (!w.front && dist < 70) {
        const dx = w.gx - p.x, dz = w.gz - p.z, d = Math.hypot(dx, dz);
        if (!p.on || d > 6) { p.x = w.gx; p.y = w.gy; p.z = w.gz; p.on = true; }
        else if (d > 1.1) { marks.add(1, p.x + dx / 2, (p.y + w.gy) / 2, p.z + dz / 2, Math.atan2(dx, dz), car.spec.radius * 0.66, d * 1.06, clamp(0.34 + w.slip * 0.5, 0, 0.8), 0, (w.gy - p.y) / d); p.x = w.gx; p.y = w.gy; p.z = w.gz; }
      }
    });
    if (car.landing > 3 && dist < 80) { for (let i = 0; i < 9; i++) dust.spawn(car.pos.x + rand(-1.4, 1.4), car.pos.y - car.spec.comH, car.pos.z + rand(-2, 2), rand(-4, 4), rand(0.5, 2), rand(-4, 4), rand(1.2, 2.2), 0.8, rand(3, 5), 0.26); this.s.impact(car.landing * 0.07, false); }
  }

  burst(x: number, y: number, z: number, vx: number, vz: number, power: number) {
    const { dust, clods, marks } = this.w, n = Math.round(9 * power * this.rate) + 5;
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), k = rand(1.5, 7) * power; dust.spawn(x + rand(-0.4, 0.4), y + rand(-0.3, 0.7), z + rand(-0.4, 0.4), vx * 0.3 + Math.sin(a) * k, rand(0.8, 4.2) * power, vz * 0.3 + Math.cos(a) * k, rand(1.2, 2.9), 0.8, rand(3, 6.5) * (0.6 + 0.4 * power), 0.34); }
    for (let i = 0; i < 16 * power + 6; i++) { const a = rand(0, TAU), k = rand(2, 9) * power; clods.spawn(x, y, z, vx * 0.35 + Math.sin(a) * k, rand(2, 9) * power ** 0.6, vz * 0.35 + Math.cos(a) * k, rand(1.2, 2.2), rand(0.02, 0.11), 1, 0.9); }
    marks.add(2, x, height(x, z), z, rand(0, 6), 2.6 * power, 2.6 * power, 0.45);
  }
  sparks(x: number, y: number, z: number, vx: number, vz: number, n: number) { for (let i = 0; i < n; i++) this.w.clods.spawn(x, y, z, vx * 0.5 + rand(-7, 7), rand(1, 8), vz * 0.5 + rand(-7, 7), rand(0.25, 0.7), rand(0.012, 0.03), 5, 1); }

  /** Shared recipe for a collision near or on the player. */
  impact(x: number, y: number, z: number, vx: number, vz: number, power: number, metal: boolean, mine: boolean) {
    const d = Math.hypot(x - this.cam.x, z - this.cam.z);
    if (d > 130) return;
    this.burst(x, y, z, vx, vz, clamp(power, 0.4, 1.7));
    if (metal) this.sparks(x, y, z, vx, vz, 7 + power * 14);
    this.s.impact(power / (1 + d * 0.045), metal);
    if (mine) { this.trauma = Math.min(1, this.trauma + 0.3 + power * 0.42); this.lens = Math.min(1, this.lens + 0.22 + power * 0.3); this.hurt = Math.min(1, this.hurt + power * 0.55); this.kick.set(vx, 0, vz).multiplyScalar(0.045 * power); }
    else this.trauma = Math.min(1, this.trauma + (0.35 * power) / (1 + d * 0.12));
  }
  prop(p: Prop, dx: number, dz: number, speed: number) {
    const { dust, clods } = this.w, d = Math.hypot(p.x - this.cam.x, p.z - this.cam.z);
    if (d > 190) return;
    const big = p.kind === 'barn' || p.kind === 'tower', n = (big ? 26 : p.kind === 'wagon' ? 9 : p.kind === 'fence' ? 2 : 4) * this.rate;
    const [r, g, b] = p.kind === 'bale' ? [0.75, 0.56, 0.24] : p.kind === 'cactus' ? [0.3, 0.38, 0.17] : [0.58, 0.43, 0.29];
    for (let i = 0; i < n; i++) dust.spawn(p.x + rand(-1, 1) * p.r, p.y + rand(0.2, p.h * 0.6), p.z + rand(-1, 1) * p.r, dx * speed * 0.3 + rand(-3, 3), rand(0.4, 2.6), dz * speed * 0.3 + rand(-3, 3), rand(1.2, big ? 4.4 : 2.2), big ? 1.8 : 0.7, big ? rand(6, 11) : rand(2.2, 4), 0.3, r, g, b);
    for (let i = 0; i < (big ? 46 : 9); i++) clods.spawn(p.x + rand(-1, 1) * p.r, p.y + rand(0.2, p.h * 0.7), p.z + rand(-1, 1) * p.r, dx * speed * rand(0.3, 1) + rand(-4, 4), rand(1, 8), dz * speed * rand(0.3, 1) + rand(-4, 4), rand(1, 2.2), rand(0.03, 0.12), p.kind === 'bale' ? 1.9 : p.kind === 'cactus' ? 0.8 : 1.5, 1.2);
    if (p.kind === 'tower') for (let i = 0; i < 26 * this.rate; i++) dust.spawn(p.x + rand(-2, 2), p.y + rand(4, 8), p.z + rand(-2, 2), dx * speed * 0.5 + rand(-5, 5), rand(-1, 4), dz * speed * 0.5 + rand(-5, 5), rand(0.8, 1.9), 0.6, rand(2.5, 5), 0.4, 0.75, 0.82, 0.86);
    this.s.wood(big ? 1.2 : p.kind === 'fence' ? 0.45 : 0.7, d);
    this.trauma = Math.min(1, this.trauma + (big ? 0.5 : 0.08) / (1 + d * 0.06));
  }
  rock(b: Boulder, speed: number) {
    const d = Math.hypot(b.x - this.cam.x, b.z - this.cam.z);
    if (d > 170) return;
    this.burst(b.x, b.y - b.r * 0.6, b.z, b.vx, b.vz, clamp(speed * 0.07 * b.r, 0.5, 2));
    this.s.rock(speed * 0.06 * b.r, d); this.trauma = Math.min(1, this.trauma + clamp(speed * 0.03 * b.r) / (1 + d * 0.04));
  }
  smoke(x: number, y: number, z: number, heavy: number) { const c = 0.16 - heavy * 0.08; this.w.dust.spawn(x, y, z, rand(-0.6, 0.6), rand(1.6, 3), rand(-0.6, 0.6), rand(1.4, 2.6), 0.4, rand(2, 3.6), 0.3 + heavy * 0.25, c, c * 0.95, c * 0.9); }
  snort(b: Bison) {
    this.s.snort(b.dist, this.pan(b.x, b.z), b.alpha);
    const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), k = b.scale;
    for (let i = 0; i < 5; i++) this.w.dust.spawn(b.x + sx * k * 0.5, height(b.x, b.z) + k * 0.36, b.z + sz * k * 0.5, b.vx + sx * rand(2, 5) + rand(-1, 1), -0.4, b.vz + sz * rand(2, 5) + rand(-1, 1), 0.7, 0.2, 1.1 * (k / 2.9), 0.3, 0.8, 0.77, 0.72);
  }
}
