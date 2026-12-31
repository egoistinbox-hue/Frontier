import * as THREE from "three";
import type { Blast, Level } from "../world/level";
import { box, ico, Lo } from "./lowpoly";
import { patch } from "./shared";

const CAP = 720;
export const D = { BLOCK: 0, SLAB: 1, BEAM: 2, PLATE: 3 } as const;

/**
 * Heavy debris as real rigid bodies: gravity, spin, bounce, friction, sleep,
 * and stacking against the simulation's settled-rubble field.
 */
export class Debris {
  readonly group = new THREE.Group();
  private p = new Float32Array(CAP * 3);
  private v = new Float32Array(CAP * 3);
  private q = new Float32Array(CAP * 4);
  private w = new Float32Array(CAP * 3);
  private s = new Float32Array(CAP * 3);
  private kind = new Uint8Array(CAP);
  /** 0 free, 1 moving, 2 asleep */
  private st = new Uint8Array(CAP);
  private age = new Float32Array(CAP);
  private rad = new Float32Array(CAP);
  private slot = new Int32Array(CAP);
  private meshes: THREE.InstancedMesh[];
  private next = 0;
  private m = new THREE.Matrix4();
  private c = new THREE.Color();
  private per: number[] = [0, 0, 0, 0];
  private hard = [0, 0, 0, 0];
  active = 0;
  /** Called when a piece lands hard. */
  onLand: ((x: number, y: number, z: number, r: number, v: number) => void) | null = null;

  constructor() {
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, flatShading: true }), {
      key: "debris",
      color: "diffuseColor.rgb *= .78 + .4 * vnoise(vWP.xz * 2.1 + vWP.y * 1.7);",
    });
    const w = 0xffffff,
      g = 0xb9b4aa;
    const shapes = [
      new Lo().add(box(1, 1, 1), w, { jitter: 0.13 }).add(box(0.92, 0.18, 0.98), g, { p: [0.05, 0.36, 0], jitter: 0.06 }).add(box(0.05, 0.05, 1.5), 0x6b4a3a, { p: [0.3, 0.1, 0] }).add(box(0.04, 0.9, 0.04), 0x6b4a3a, { p: [-0.35, 0.6, 0.3] }),
      new Lo().add(box(1, 0.22, 1), w, { jitter: 0.1 }).add(box(1.3, 0.04, 0.04), 0x6b4a3a, { p: [0.1, 0, 0.25] }).add(box(1.24, 0.04, 0.04), 0x6b4a3a, { p: [0.1, 0.02, -0.2] }),
      new Lo().add(box(0.2, 0.24, 1.4), g, { jitter: 0.03 }).add(box(0.34, 0.05, 1.42), w, { p: [0, 0.13, 0] }).add(box(0.34, 0.05, 1.42), w, { p: [0, -0.13, 0] }),
      new Lo().add(ico(0.62, 1), w, { s: [1, 0.3, 0.85], jitter: 0.1 }).add(ico(0.4, 0), g, { p: [0.1, -0.16, 0.05], s: [1.1, 0.42, 0.9], jitter: 0.12 }),
    ];
    this.meshes = shapes.map((l) => {
      const m = new THREE.InstancedMesh(l.build(), mat, CAP);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      this.group.add(m);
      return m;
    });
  }
  spawn(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, sx: number, sy: number, sz: number, color: THREE.Color, spin = 4, tilt?: { x: number; z: number; w: number }) {
    // reuse the oldest sleeping body first
    let i = -1;
    for (let k = 0; k < CAP; k++) {
      const j = (this.next + k) % CAP;
      if (this.st[j] !== 1) {
        i = j;
        break;
      }
    }
    if (i < 0) i = this.next;
    this.next = (i + 1) % CAP;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.s.set([sx, sy, sz], i * 3);
    if (tilt) this.w.set([tilt.x * tilt.w, 0, tilt.z * tilt.w], i * 3);
    else this.w.set([(Math.random() - 0.5) * spin * 2, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin * 2], i * 3);
    const a = Math.random() * 6.28;
    this.q.set([0, Math.sin(a / 2), 0, Math.cos(a / 2)], i * 4);
    const old = this.kind[i];
    const reuse = this.st[i] !== 0 && old === kind;
    this.kind[i] = kind;
    this.st[i] = 1;
    this.age[i] = 0;
    this.rad[i] = kind === D.SLAB || kind === D.PLATE ? 0.24 * sy + 0.16 * Math.max(sx, sz) : 0.42 * Math.min(sx, sz, kind === D.BEAM ? sx : sy);
    if (!reuse) this.slot[i] = this.per[kind]++ % CAP;
    const m = this.meshes[kind];
    if (this.slot[i] >= m.count) m.count = this.slot[i] + 1;
    m.setColorAt(this.slot[i], this.c.copy(color).multiplyScalar(0.8 + Math.random() * 0.4));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.hard[kind] = Math.max(this.hard[kind], m.count);
  }
  clear() {
    this.st.fill(0);
    this.per = [0, 0, 0, 0];
    for (const m of this.meshes) m.count = 0;
  }
  /** Something heavy pushes through: wake and shove whatever it touches. */
  sweep(x: number, y: number, z: number, r: number, vx: number, vy: number, vz: number) {
    const R = r * r;
    for (let i = 0; i < CAP; i++) {
      if (!this.st[i]) continue;
      const k = i * 3,
        dx = this.p[k] - x,
        dy = this.p[k + 1] - y,
        dz = this.p[k + 2] - z,
        d = dx * dx + dy * dy + dz * dz;
      if (d > R) continue;
      const l = Math.sqrt(d) || 1,
        f = 1 - l / r;
      this.st[i] = 1;
      this.v[k] = vx * 0.7 + (dx / l) * 7 * f;
      this.v[k + 1] = Math.max(this.v[k + 1], 2 + vy * 0.5 + 6 * f);
      this.v[k + 2] = vz * 0.7 + (dz / l) * 7 * f;
      this.w[k] += (Math.random() - 0.5) * 6;
      this.w[k + 2] += (Math.random() - 0.5) * 6;
    }
  }
  /** Suction reaches loose rubble too. Whatever arrives at the intake is gone. */
  attract(b: Blast, dt: number) {
    const tan = Math.tan(b.half);
    for (let i = 0; i < CAP; i++) {
      if (!this.st[i]) continue;
      const k = i * 3,
        rx = this.p[k] - b.x,
        ry = this.p[k + 1] - b.y,
        rz = this.p[k + 2] - b.z,
        along = rx * b.dx + ry * b.dy + rz * b.dz;
      if (along < -2 || along > b.len) continue;
      const d2 = rx * rx + ry * ry + rz * rz,
        off = Math.sqrt(Math.max(0, d2 - along * along));
      if (off > 3 + along * tan) continue;
      const d = Math.sqrt(d2) || 1;
      if (d < 3.2) {
        this.st[i] = 0;
        this.meshes[this.kind[i]].setMatrixAt(this.slot[i], this.m.makeScale(0, 0, 0));
        this.meshes[this.kind[i]].instanceMatrix.needsUpdate = true;
        continue;
      }
      const f = (b.power * (46 * (1.1 - d / b.len) + 4) * dt) / d,
        drag = Math.exp(-0.8 * dt);
      this.st[i] = 1;
      this.age[i] = Math.min(this.age[i], 3);
      this.v[k] = (this.v[k] - rx * f) * drag;
      this.v[k + 1] = (this.v[k + 1] - ry * f + (d < 22 ? 15 * dt : 0)) * drag;
      this.v[k + 2] = (this.v[k + 2] - rz * f) * drag;
      this.w[k] += dt * 9;
    }
  }
  step(L: Level, dt: number) {
    const { p, v, q, w, s, st } = this;
    const dirty = [false, false, false, false];
    this.active = 0;
    dt = Math.min(dt, 0.04);
    for (let i = 0; i < CAP; i++) {
      if (!st[i]) continue;
      this.age[i] += dt;
      const k = i * 3,
        a = i * 4;
      if (st[i] === 2) {
        // old rubble slowly sinks away
        if (this.age[i] < 55) continue;
        p[k + 1] -= dt * 0.35;
        if (this.age[i] > 63) {
          st[i] = 0;
          this.m.makeScale(0, 0, 0);
          this.meshes[this.kind[i]].setMatrixAt(this.slot[i], this.m);
          dirty[this.kind[i]] = true;
          continue;
        }
      } else {
        this.active++;
        v[k + 1] -= 17 * dt;
        p[k] += v[k] * dt;
        p[k + 1] += v[k + 1] * dt;
        p[k + 2] += v[k + 2] * dt;
        const g = L.heightAt(p[k], p[k + 2]) + L.rubbleAt(p[k], p[k + 2]) * 0.55 + this.rad[i];
        const wet = L.water > -900 && p[k + 1] < L.water;
        if (wet) {
          v[k] *= 1 - 2 * dt;
          v[k + 1] *= 1 - 3 * dt;
          v[k + 2] *= 1 - 2 * dt;
        }
        if (p[k + 1] < g) {
          const hit = -v[k + 1];
          p[k + 1] = g;
          if (hit > 7 && this.onLand) this.onLand(p[k], g, p[k + 2], this.rad[i], hit);
          v[k + 1] = hit > 2.2 ? hit * 0.24 : 0;
          const f = Math.exp(-(hit > 2 ? 9 : 5) * dt * (hit > 2 ? 4 : 1));
          v[k] *= f;
          v[k + 2] *= f;
          // roll with the ground speed, then lose spin
          const sp = 1 / Math.max(0.4, this.rad[i]);
          w[k] += (v[k + 2] * sp - w[k]) * 0.3;
          w[k + 2] += (-v[k] * sp - w[k + 2]) * 0.3;
          w[k + 1] *= 0.9;
          const e = Math.abs(v[k]) + Math.abs(v[k + 2]) + Math.abs(v[k + 1]);
          if (e < 0.7 && this.age[i] > 0.8) st[i] = 2;
          if (this.kind[i] === D.SLAB || this.kind[i] === D.PLATE) {
            // flat pieces want to lie flat: torque local up toward world up
            const ux = 2 * (q[a] * q[a + 1] - q[a + 3] * q[a + 2]),
              uz = 2 * (q[a + 1] * q[a + 2] + q[a + 3] * q[a]),
              uy = 1 - 2 * (q[a] * q[a] + q[a + 2] * q[a + 2]);
            const sg = uy < 0 ? -1 : 1;
            w[k] += -uz * sg * 5 * dt * 8;
            w[k + 2] += ux * sg * 5 * dt * 8;
            w[k] *= 0.86;
            w[k + 2] *= 0.86;
          }
        }
        // integrate orientation
        const hx = w[k] * dt * 0.5,
          hy = w[k + 1] * dt * 0.5,
          hz = w[k + 2] * dt * 0.5;
        const x = q[a],
          y = q[a + 1],
          z = q[a + 2],
          n = q[a + 3];
        q[a] += hx * n + hy * z - hz * y;
        q[a + 1] += hy * n + hz * x - hx * z;
        q[a + 2] += hz * n + hx * y - hy * x;
        q[a + 3] += -hx * x - hy * y - hz * z;
        const l = 1 / Math.hypot(q[a], q[a + 1], q[a + 2], q[a + 3]);
        q[a] *= l;
        q[a + 1] *= l;
        q[a + 2] *= l;
        q[a + 3] *= l;
      }
      this.m.compose(P.set(p[k], p[k + 1], p[k + 2]), Q.set(q[a], q[a + 1], q[a + 2], q[a + 3]), S.set(s[k], s[k + 1], s[k + 2]));
      this.meshes[this.kind[i]].setMatrixAt(this.slot[i], this.m);
      dirty[this.kind[i]] = true;
    }
    this.meshes.forEach((m, i) => {
      if (dirty[i]) m.instanceMatrix.needsUpdate = true;
    });
  }
}
const P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3();
