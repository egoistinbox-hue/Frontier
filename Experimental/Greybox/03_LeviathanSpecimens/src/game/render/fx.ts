import * as THREE from "three";
import { clamp, sat, TAU } from "../core/util";
import type { SpineRig } from "../creatures/rig";
import type { Leviathan } from "../sim/leviathan";
import type { SimEvent } from "../sim/events";
import type { Vehicle } from "../sim/vehicle";
import { Surf } from "../world/data";
import type { Level } from "../world/level";
import { D, Debris } from "./debris";
import type { Deform } from "./deform";
import { Chips, P, Particles } from "./particles";
import { G, NOISE } from "./shared";
import type { SkyLook } from "./sky";

const R = Math.random;
const rr = (a: number, b: number) => a + (b - a) * R();
const STY = [0x5f7482, 0x9b968c, 0x8b5c48, 0x8f8a80, 0xb98f64, 0x74797c];

interface Flash {
  l: THREE.PointLight;
  t: number;
  d: number;
  p: number;
}

/** Turns simulation events and body motion into dust, debris, cracks, water, fire and light. */
export class Fx {
  readonly group = new THREE.Group();
  readonly parts = new Particles();
  readonly chips = new Chips();
  readonly debris = new Debris();
  private deform: Deform;
  private flashes: Flash[] = [];
  /** Follows whichever flame matters most to the viewer. */
  private glow = new THREE.PointLight(0xff8a3a, 0, 70, 1.5);
  private at = { x: 0, y: 0, z: 0 };
  private L!: Level;
  private dust = new THREE.Color();
  private soil = new THREE.Color();
  private col = new THREE.Color();
  private lava = false;
  shake = 0;
  private cam = new THREE.Vector3();
  /** 0..1 spawn-rate multiplier chosen by the quality governor. */
  budget = 1;
  private acc = 0;
  private ptMark = new Map<number, Float32Array>();
  private wheel = 0;
  private gnd = (x: number, z: number) => this.L.heightAt(x, z);

  /** Visible airflow: a turning, tapering sleeve of streaks in front of each intake. */
  private funnels: THREE.Mesh[] = [];
  private z = new THREE.Vector3(0, 0, 1);

  constructor(deform: Deform) {
    this.deform = deform;
    const cone = new THREE.CylinderGeometry(1, 0.1, 1, 44, 14, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        cone,
        new THREE.ShaderMaterial({
          uniforms: { uTime: G.uTime, uDust: G.uDust, k: { value: 0 } },
          vertexShader: `varying vec3 q; varying float d; void main(){ q = position; vec4 m = modelViewMatrix * vec4(position, 1.); d = -m.z; gl_Position = projectionMatrix * m; }`,
          fragmentShader: `uniform float uTime, k; uniform vec3 uDust; varying vec3 q; varying float d; ${NOISE}
            void main(){ float a = atan(q.y, q.x) / 6.2832, z = q.z; float w = a * 14. + 5. / (z + .16) - uTime * 1.6;
              float n = vnoise(vec2(w, z * 5. + uTime * 5.)) * .6 + vnoise(vec2(w * 2.3 + 7., z * 13. + uTime * 9.)) * .4;
              float s = smoothstep(.46, .76, n) * smoothstep(1., .45, z) * smoothstep(0., .05, z) * smoothstep(2., 12., d);
              // light and dark strands together, so the flow shows against snow as well as soil
              vec3 c = mix(uDust * .3, uDust * .9 + .25, step(.5, fract(w * .5 + n)));
              gl_FragColor = vec4(c, s * k * .8); }`,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 9;
      this.funnels.push(m);
      this.group.add(m);
    }
    this.group.add(this.chips.mesh, this.debris.group, this.glow);
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffaa66, 0, 60, 1.6);
      this.group.add(l);
      this.flashes.push({ l, t: 9, d: 1, p: 0 });
    }
    this.debris.onLand = (x, y, z, r, v) => {
      if (R() > 0.55 * this.budget) return;
      const c = this.dust;
      this.parts.add(P.DUST, x, y, z, rr(-2, 2), rr(0.4, 1.6), rr(-2, 2), rr(1.4, 2.6), r * 1.6, r * 5 + 1.5, c.r, c.g, c.b, clamp(v * 0.03, 0.1, 0.42));
      if (v > 12) for (let i = 0; i < 3; i++) this.chips.add(x, y + 0.2, z, rr(-4, 4), rr(2, 6), rr(-4, 4), rr(0.08, 0.26), rr(4, 9), this.soil, this.gnd);
    };
  }
  load(L: Level, look: SkyLook) {
    this.L = L;
    this.lava = L.lava;
    this.dust.set(L.biome.dust);
    this.soil.set(L.biome.debris);
    const u = this.parts.u;
    u.uSunCol.value.copy(look.sun).multiplyScalar(look.power * 0.3);
    u.uAmb.value.copy(look.horizon).lerp(look.zenith, 0.4).multiplyScalar(look.env * 0.85).addScalar(0.05);
    u.uWater.value = L.water;
    this.parts.clear();
    this.chips.clear();
    this.debris.clear();
    this.ptMark.clear();
  }
  private flash(x: number, y: number, z: number, c: number, power: number, dur: number) {
    const f = this.flashes.reduce((a, b) => (a.t / a.d > b.t / b.d ? a : b));
    f.l.position.set(x, y, z);
    f.l.color.set(c);
    f.p = power;
    f.d = dur;
    f.t = 0;
  }
  private quake(x: number, z: number, power: number) {
    const d = Math.hypot(x - this.cam.x, z - this.cam.z);
    this.shake = Math.min(1.6, this.shake + power / (1 + (d / 26) ** 2));
  }
  private n(k: number) {
    return Math.max(1, Math.round(k * this.budget));
  }
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, a: number, delay = 0, c = this.dust) {
    this.parts.add(P.DUST, x, y, z, vx, vy, vz, life, s0, s1, c.r, c.g, c.b, a, delay);
  }
  private sparks(x: number, y: number, z: number, n: number, v: number, r = 1, g = 0.55, b = 0.18) {
    for (let i = 0; i < this.n(n); i++) {
      const a = R() * TAU,
        e = rr(0.1, 1.2),
        s = v * rr(0.4, 1.1);
      this.parts.add(P.SPARK, x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rr(0.4, 1.1), 0.05, 0.025, r * 7, g * 7, b * 7, 1);
    }
  }

  handle(e: SimEvent) {
    const L = this.L;
    switch (e.k) {
      case "breach":
      case "dive": {
        const up = e.k === "breach",
          p = e.power * (up ? 1 : 0.7),
          r = e.r;
        this.quake(e.x, e.z, 0.75 * p * r * 0.42);
        if (e.wet) {
          this.splash(e.x, e.y, e.z, r, p, e.dx, e.dz);
          break;
        }
        this.deform.stamp(e.x, e.z, r * (up ? 6.8 : 5), 0.95, 1, 1, 0.9, 1);
        this.deform.stamp(e.x, e.z, r * 11 * p, 0.12, 0.55, 0.25, 0.2, 1);
        // crust plates heave up around the hole
        for (let i = 0; i < this.n(15 * p); i++) {
          const a = (i / 15) * TAU + rr(-0.2, 0.2),
            q = r * rr(1.1, 2.5),
            c = Math.cos(a),
            s = Math.sin(a),
            z = rr(0.5, 1.25) * r * 0.62;
          const v = up ? rr(4, 12) * p : rr(2, 6) * p;
          this.debris.spawn(D.PLATE, e.x + c * q, L.heightAt(e.x + c * q, e.z + s * q) + 0.5, e.z + s * q, c * v * 0.55 + e.dx * 3 * p, v, s * v * 0.55 + e.dz * 3 * p, z * 1.5, z * rr(0.7, 1.3), z * 1.4, this.soil, 3, { x: s, z: -c, w: -rr(1.5, 4.5) });
        }
        for (let i = 0; i < this.n(90 * p); i++) {
          const a = R() * TAU,
            q = r * rr(0.5, 1.7),
            v = rr(3, 15) * p;
          this.chips.add(e.x + Math.cos(a) * q, e.y + 0.3, e.z + Math.sin(a) * q, Math.cos(a) * v * 0.6 + e.dx * 4, v * rr(0.7, 1.35), Math.sin(a) * v * 0.6 + e.dz * 4, rr(0.08, 0.42) * (R() < 0.12 ? 2 : 1), rr(6, 15), this.soil, this.gnd, rr(0, 0.18));
        }
        // blast column, then a skirt that rolls outward along the ground
        for (let i = 0; i < this.n(24 * p); i++) {
          const a = R() * TAU,
            q = r * rr(0, 1.1);
          this.puff(e.x + Math.cos(a) * q, e.y + rr(0, 1.5), e.z + Math.sin(a) * q, Math.cos(a) * 3 + e.dx * 5, rr(5, 21) * p, Math.sin(a) * 3 + e.dz * 5, rr(2.2, 4.6), r * rr(0.7, 1.2), r * rr(2.2, 4), 0.62, rr(0, 0.22));
        }
        for (let i = 0; i < this.n(22 * p); i++) {
          const a = (i / 22) * TAU + rr(-0.1, 0.1),
            v = rr(10, 20) * p;
          this.puff(e.x + Math.cos(a) * r, e.y + 0.6, e.z + Math.sin(a) * r, Math.cos(a) * v, rr(0.4, 2.2), Math.sin(a) * v, rr(2.4, 5), r * 0.7, r * rr(1.7, 3), 0.46);
        }
        if (this.lava || L.spec.biome === "volcanic") {
          for (let i = 0; i < this.n(60); i++) this.parts.add(P.EMBER, e.x + rr(-r, r), e.y, e.z + rr(-r, r), rr(-6, 6), rr(6, 20), rr(-6, 6), rr(1.5, 4), 0.12, 0.05, 9, 2.6, 0.5, 1);
          this.flash(e.x, e.y + 3, e.z, 0xff5a1a, 900, 1.1);
        }
        break;
      }
      case "slam": {
        this.quake(e.x, e.z, 1.7);
        this.deform.stamp(e.x, e.z, e.r * 1.15, 0.5, 1, 0.8, 0.9, 1);
        this.deform.stamp(e.x, e.z, e.r * 2, 0, 0.7, 0.1, 0, 1);
        for (let i = 0; i < this.n(46); i++) {
          const a = (i / 46) * TAU,
            v = rr(20, 30);
          this.puff(e.x + Math.cos(a) * 3, e.y + 0.5, e.z + Math.sin(a) * 3, Math.cos(a) * v, rr(0.5, 2), Math.sin(a) * v, rr(1.8, 3.6), 1.6, rr(4, 6.5), 0.5);
        }
        for (let i = 0; i < this.n(16); i++) {
          const a = R() * TAU,
            q = rr(3, e.r * 0.8),
            c = Math.cos(a),
            s = Math.sin(a);
          this.debris.spawn(D.PLATE, e.x + c * q, L.heightAt(e.x + c * q, e.z + s * q) + 0.4, e.z + s * q, c * 3, rr(5, 11) * (1 - q / e.r) + 2, s * 3, rr(1, 2.6), rr(0.8, 1.6), rr(1, 2.6), this.soil, 3);
        }
        break;
      }
      case "shatter": {
        const big = e.big,
          n = e.shards.length;
        this.quake(e.x, e.z, big ? 1.6 : 0.35);
        const keep = clamp((230 * this.budget) / n, 0.15, 3);
        for (const s of e.shards) {
          this.col.set(STY[s.style]).multiplyScalar(0.72 + s.tint * 0.5);
          let k = Math.floor(keep) + (R() < keep % 1 ? 1 : 0);
          while (k-- > 0) {
            const t = R(),
              z = s.s * rr(0.3, 0.72);
            const kind = t < 0.5 ? D.BLOCK : t < 0.82 ? D.SLAB : D.BEAM;
            this.debris.spawn(kind, s.x + rr(-1, 1) * s.s * 0.35, s.y + rr(-0.4, 0.4) * s.s, s.z + rr(-1, 1) * s.s * 0.35, s.vx + rr(-3, 3), s.vy + rr(-2, 3), s.vz + rr(-3, 3), z * (kind === D.BEAM ? 1.5 : 1.1), z * (kind === D.BEAM ? 1.5 : rr(0.6, 1)), z * (kind === D.BEAM ? 1.7 : 1.1), this.col, 5);
          }
          if (R() < 0.75 * this.budget) this.puff(s.x, s.y, s.z, s.vx * 0.5 + rr(-3, 3), s.vy * 0.35 + rr(-1, 3), s.vz * 0.5 + rr(-3, 3), rr(2.5, 5.5), s.s * 0.6, s.s * rr(1.3, 2.3), 0.5, 0, this.dust);
          for (let i = 0; i < this.n(3); i++) this.chips.add(s.x + rr(-2, 2), s.y, s.z + rr(-2, 2), s.vx + rr(-6, 6), s.vy + rr(0, 7), s.vz + rr(-6, 6), rr(0.07, 0.3), rr(6, 14), this.col, this.gnd);
          // glass
          if (s.style !== 4) for (let i = 0; i < this.n(3); i++) this.parts.add(P.SPARK, s.x + rr(-2, 2), s.y + rr(-1, 1), s.z + rr(-2, 2), s.vx + rr(-5, 5), rr(0, 6), s.vz + rr(-5, 5), rr(0.6, 1.5), 0.045, 0.03, 0.9, 1.2, 1.5, 0.9);
        }
        this.sparks(e.x, e.y, e.z, big ? 40 : 10, 11, 1, 0.7, 0.3);
        if (big) {
          const g = L.heightAt(e.x, e.z);
          for (let i = 0; i < this.n(54); i++) {
            const a = R() * TAU,
              v = rr(7, 24);
            this.puff(e.x + Math.cos(a) * 4, g + rr(0.5, 5), e.z + Math.sin(a) * 4, Math.cos(a) * v, rr(0.5, 5), Math.sin(a) * v, rr(4, 9), rr(2.5, 4), rr(7, 13), 0.55, rr(0, 0.9));
          }
          this.deform.stamp(e.x, e.z, 17, 0.1, 0.65, 0.85, 0, 1);
        }
        break;
      }
      case "tree": {
        for (let i = 0; i < this.n(26); i++) this.parts.add(P.LEAF, e.x + rr(-2, 2), e.y + e.h * rr(0.35, 1), e.z + rr(-2, 2), rr(-4, 4), rr(0, 4), rr(-4, 4), rr(2, 4.5), rr(0.1, 0.22), rr(0.1, 0.2), rr(0.1, 0.3), rr(0.22, 0.42), 0.08, 1);
        this.col.set(0x8a6a45);
        for (let i = 0; i < this.n(16); i++) this.chips.add(e.x, e.y + rr(0.5, 3), e.z, rr(-7, 7), rr(2, 8), rr(-7, 7), rr(0.06, 0.22), rr(5, 11), this.col, this.gnd);
        this.quake(e.x, e.z, 0.14);
        break;
      }
      case "crash": {
        const n = 5 + 5 * Math.min(2, e.power);
        this.sparks(e.x, e.y, e.z, n, 7);
        for (let i = 0; i < this.n(4 + 4 * Math.min(3, e.power)); i++) this.puff(e.x + rr(-1, 1), e.y, e.z + rr(-1, 1), rr(-4, 4), rr(0.5, 2.5), rr(-4, 4), rr(1.2, 2.4), 0.7, rr(1.8, 3.4), 0.34);
        break;
      }
      case "bite": {
        this.sparks(e.x, e.y, e.z, 54, 15, 1, 0.6, 0.2);
        this.flash(e.x, e.y + 1, e.z, 0xffa04a, 500, 0.35);
        this.col.set(0x3a3d42);
        for (let i = 0; i < this.n(22); i++) this.chips.add(e.x, e.y, e.z, rr(-9, 9), rr(2, 11), rr(-9, 9), rr(0.07, 0.24), rr(6, 12), this.col, this.gnd);
        this.quake(e.x, e.z, 0.8);
        break;
      }
      case "blast": {
        this.flash(e.x, e.y + 1.5, e.z, 0xff8a3a, 1500, 0.7);
        this.quake(e.x, e.z, 0.9);
        for (let i = 0; i < this.n(16); i++) this.parts.add(P.FIRE, e.x + rr(-1, 1), e.y + rr(0, 1.4), e.z + rr(-1, 1), rr(-7, 7), rr(2, 10), rr(-7, 7), rr(0.5, 1.1), 1.1, rr(2.6, 4.2), 1, 1, 1, 1);
        for (let i = 0; i < this.n(18); i++) this.parts.add(P.SMOKE, e.x + rr(-1, 1), e.y + 1, e.z + rr(-1, 1), rr(-3, 3), rr(3, 8), rr(-3, 3), rr(2.6, 5.5), 1.2, rr(4, 7), 0.07, 0.065, 0.065, 0.72, rr(0.05, 0.5));
        this.sparks(e.x, e.y + 0.6, e.z, 60, 19);
        this.col.set(e.color);
        for (let i = 0; i < 7; i++) this.debris.spawn(i % 2 ? D.SLAB : D.BEAM, e.x, e.y + 0.6, e.z, rr(-8, 8), rr(5, 13), rr(-8, 8), rr(0.5, 1.1), rr(0.4, 0.8), rr(0.5, 1.2), this.col, 9);
        this.deform.stamp(e.x, e.z, 6.5, 0.4, 0.3, 1, 0.2, 1);
        break;
      }
      case "roar": {
        this.quake(e.x, e.z, 0.3);
        const c = e.jam ? [0.9, 0.3, 1.4] : [0.55, 0.5, 0.45];
        for (let i = 0; i < 3; i++) this.parts.add(P.RING, e.x, e.y, e.z, 0, 0, 0, 0.75 + i * 0.2, 1.5, e.jam ? 34 : 14 + i * 4, c[0] * (e.jam ? 1.8 : 0.28), c[1] * (e.jam ? 1.8 : 0.28), c[2] * (e.jam ? 1.8 : 0.28), 0.6, i * 0.12);
        break;
      }
      case "portal": {
        this.col.set(e.color);
        const c = this.col;
        this.flash(e.x, e.y, e.z, e.color, 700, 0.8);
        for (let i = 0; i < this.n(46); i++) {
          const a = R() * TAU,
            v = rr(4, 13);
          this.parts.add(P.EMBER, e.x, e.y + rr(-2, 2), e.z, Math.cos(a) * v, rr(-1, 9), Math.sin(a) * v, rr(0.8, 2.2), 0.16, 0.05, c.r * 6, c.g * 6, c.b * 6, 1);
        }
        this.parts.add(P.RING, e.x, e.y, e.z, 0, 0, 0, 0.7, 1, 12, c.r * 3, c.g * 3, c.b * 3, 1);
        break;
      }
      case "pickup": {
        this.col.set(e.color);
        const c = this.col;
        for (let i = 0; i < 18; i++) this.parts.add(P.EMBER, e.x, e.y, e.z, rr(-4, 4), rr(2, 7), rr(-4, 4), rr(0.5, 1.2), 0.12, 0.04, c.r * 6, c.g * 6, c.b * 6, 1);
        this.parts.add(P.RING, e.x, e.y, e.z, 0, 0, 0, 0.5, 0.4, 3.6, c.r * 2, c.g * 2, c.b * 2, 1);
        break;
      }
      case "gulp": {
        const n = e.big ? 34 : 12;
        for (let i = 0; i < this.n(n); i++) {
          const a = R() * TAU,
            q = e.r * rr(0.6, 2.2);
          this.puff(e.x + Math.cos(a) * q, e.y + rr(-1, 1) * e.r, e.z + Math.sin(a) * q, -Math.cos(a) * 6, 0, -Math.sin(a) * 6, rr(0.4, 0.9), 0.9, 0.3, 0.4);
        }
        if (!e.big) break;
        this.quake(e.x, e.z, 0.9);
        this.sparks(e.x, e.y, e.z, 60, 13);
        this.col.set(0x3a3d42);
        for (let i = 0; i < this.n(26); i++) this.chips.add(e.x, e.y, e.z, rr(-9, 9), rr(2, 10), rr(-9, 9), rr(0.07, 0.26), rr(5, 10), this.col, this.gnd);
        break;
      }
      case "uproot": {
        this.deform.stamp(e.x, e.z, e.r * 1.6, 0.6, 0.4, 1, 0.3, 1);
        for (let i = 0; i < this.n(26); i++) this.chips.add(e.x + rr(-1, 1) * e.r * 0.5, e.y + 0.3, e.z + rr(-1, 1) * e.r * 0.5, rr(-5, 5), rr(3, 9), rr(-5, 5), rr(0.07, 0.3), rr(4, 9), this.soil, this.gnd);
        for (let i = 0; i < this.n(7); i++) this.puff(e.x + rr(-1, 1), e.y + 0.5, e.z + rr(-1, 1), rr(-3, 3), rr(1, 4), rr(-3, 3), rr(1.2, 2.4), 0.8, rr(2, 4), 0.4);
        break;
      }
      case "ignite":
        for (let i = 0; i < this.n(8); i++) this.parts.add(P.EMBER, e.x + rr(-1, 1) * e.r, e.y + 0.4, e.z + rr(-1, 1) * e.r, rr(-2, 2), rr(2, 6), rr(-2, 2), rr(0.7, 1.8), 0.08, 0.03, 7, 2.4, 0.5, 1);
        break;
      case "smoke":
        for (let i = 0; i < this.n(34); i++) {
          const a = R() * TAU,
            q = Math.sqrt(R()) * e.r * 0.75;
          this.parts.add(P.SMOKE, e.x, e.y, e.z, Math.cos(a) * q * 1.1, rr(0.2, 2), Math.sin(a) * q * 1.1, rr(5.5, 8.5), 1.6, rr(4.5, 7), 0.62, 0.64, 0.66, 0.6, rr(0, 0.8));
        }
        break;
      case "emp": {
        this.flash(e.x, e.y + 1, e.z, 0x6ab8ff, 900, 0.45);
        this.parts.add(P.RING, e.x, e.y, e.z, 0, 0, 0, 0.55, 1, e.r, 0.8, 2, 4, 1);
        this.parts.add(P.RING, e.x, e.y, e.z, 0, 0, 0, 0.8, 1, e.r * 0.7, 0.5, 1.4, 3, 1, 0.08);
        this.sparks(e.x, e.y + 0.5, e.z, 46, 14, 0.35, 0.75, 1.5);
        break;
      }
      case "jet":
        for (let i = 0; i < this.n(16); i++) this.parts.add(P.FIRE, e.x + rr(-0.8, 0.8), e.y + 0.3, e.z + rr(-0.8, 0.8), rr(-3, 3), rr(-4, 0), rr(-3, 3), rr(0.25, 0.5), 0.5, 1.3, 1, 1, 1, 0.8);
        for (let i = 0; i < this.n(12); i++) this.puff(e.x, e.y + 0.3, e.z, rr(-7, 7), rr(0, 1.5), rr(-7, 7), rr(1, 2), 0.7, 2.8, 0.4);
        break;
    }
  }
  private splash(x: number, y: number, z: number, r: number, p: number, dx: number, dz: number) {
    this.deform.stamp(x, z, r * 4.5, 0, 0, 1, 0, 0);
    for (let i = 0; i < this.n(230 * p); i++) {
      const a = R() * TAU,
        q = r * rr(0.6, 1.5),
        v = rr(5, 25) * p;
      this.parts.add(P.DROP, x + Math.cos(a) * q, y + 0.2, z + Math.sin(a) * q, Math.cos(a) * v * 0.45 + dx * 4, v, Math.sin(a) * v * 0.45 + dz * 4, rr(0.9, 2.1), rr(0.08, 0.2), 0.05, 0.8, 0.9, 0.95, 0.75);
    }
    for (let i = 0; i < this.n(44 * p); i++) {
      const a = R() * TAU,
        v = rr(3, 11);
      this.parts.add(P.MIST, x + Math.cos(a) * r, y + rr(0, 2), z + Math.sin(a) * r, Math.cos(a) * v, rr(2, 15) * p, Math.sin(a) * v, rr(1.5, 3.4), r * 0.7, r * rr(1.7, 3.2), 0.85, 0.92, 0.95, 0.46);
    }
  }

  /** Per-frame effects that follow bodies: burrow spoil, furrows, wakes, shedding sand, exhaust. */
  bodies(list: Leviathan[], rigs: Map<number, SpineRig>, dt: number, cam: THREE.Vector3) {
    this.cam.copy(cam);
    const L = this.L,
      c = this.dust;
    for (const l of list) {
      const g = rigs.get(l.id);
      if (!g) continue;
      const Pt = g.pts,
        n = l.genome.segs,
        far = Math.hypot(l.x - cam.x, l.z - cam.z);
      if (far > 330) continue;
      const lodK = this.budget * sat(1.25 - far / 260);
      const v = l.speed;
      let prev = Pt[1] - Math.max(L.heightAt(Pt[0], Pt[2]), L.water);
      const ploughs = sat(v / 9);
      let stamps = 0;
      for (let i = 1; i <= n; i++) {
        const k = i * 6,
          x = Pt[k],
          y = Pt[k + 1],
          z = Pt[k + 2],
          r = g.rad[i - 1];
        const h = L.heightAt(x, z),
          top = Math.max(h, L.water),
          wet = L.water > h + 0.3,
          e = y - top;
        if (e < 0 !== prev < 0) {
          // body passing through the surface: a hole that keeps boiling while it moves
          const o = (i - 1) * 6,
            t = prev / (prev - e),
            cx = Pt[o] + (x - Pt[o]) * t,
            cz = Pt[o + 2] + (z - Pt[o + 2]) * t;
          const steep = Math.abs(e - prev) / Math.max(0.1, Math.hypot(x - Pt[o], y - Pt[o + 1], z - Pt[o + 2]));
          if (steep > 0.18) {
            this.deform.stamp(cx, cz, r * 2, wet ? 0 : 0.9, wet ? 0 : 0.25, wet ? 0.9 : 0.85, wet ? 0 : 0.3);
            const m = v * dt * 5.5 * lodK * (r / 2);
            for (let q = m + R(); q > 1; q--) {
              const a = R() * TAU,
                w = rr(2, 7);
              if (wet) this.parts.add(P.DROP, cx + Math.cos(a) * r, top + 0.2, cz + Math.sin(a) * r, Math.cos(a) * w * 0.7, w * 1.3, Math.sin(a) * w * 0.7, rr(0.6, 1.3), 0.12, 0.05, 0.8, 0.9, 0.95, 0.7);
              else if (R() < 0.55) this.chips.add(cx + Math.cos(a) * r * 1.1, top + 0.2, cz + Math.sin(a) * r * 1.1, Math.cos(a) * w * 0.8, w, Math.sin(a) * w * 0.8, rr(0.07, 0.3), rr(4, 9), this.soil, this.gnd);
              else this.puff(cx + Math.cos(a) * r, top + 0.4, cz + Math.sin(a) * r, Math.cos(a) * w * 0.6, rr(0.8, 3.5), Math.sin(a) * w * 0.6, rr(1.6, 3.2), r * 0.45, r * rr(1.1, 1.9), 0.42);
            }
          }
        } else if (ploughs > 0.05 && e > 0 && e < r * 1.25 && stamps < 9 && R() < 0.24) {
          stamps++;
          if (wet) this.deform.stamp(x, z, r * 1.9, 0, 0, 0.75 * ploughs, 0);
          else {
            this.deform.stamp(x, z, r * 1.5, 0.55 * ploughs, 0, 0.7, 0.28);
            if (R() < 0.5 * lodK) this.puff(x + rr(-r, r), h + 0.4, z + rr(-r, r), rr(-2, 2) - l.dx * 2, rr(0.3, 1.8), rr(-2, 2) - l.dz * 2, rr(1.2, 2.6), r * 0.4, r * rr(0.9, 1.7), 0.26 * ploughs);
          }
        } else if (e > r * 2.4 && v > 5) {
          // airborne coils shed what they carried up
          if (g.dust[i] > 0.55 && R() < 0.1 * lodK) this.parts.add(P.DROP, x + rr(-r, r), y - r * 0.6, z + rr(-r, r), rr(-1, 1), -1, rr(-1, 1), rr(0.8, 1.6), 0.13, 0.08, c.r * 0.9, c.g * 0.9, c.b * 0.9, 0.85);
          if (g.dust[i] > 0.6 && R() < 0.045 * lodK) this.puff(x, y - r * 0.5, z, rr(-1, 1), -2, rr(-1, 1), rr(1.4, 2.6), r * 0.5, r * 1.7, 0.24);
          if (g.wet[i] > 0.5 && R() < 0.22 * lodK) this.parts.add(P.DROP, x + rr(-r, r), y - r * 0.8, z + rr(-r, r), 0, -1, 0, rr(0.7, 1.4), 0.09, 0.05, 0.8, 0.9, 0.95, 0.7);
        }
        prev = e;
      }
      // travelling mound above a shallow burrower
      const hy = L.heightAt(l.x, l.z),
        deep = hy - l.y;
      if (l.under && v > 2 && deep > 0 && deep < l.R * 4 && !(L.water > hy + 0.3)) {
        this.deform.stamp(l.x, l.z, l.R * 1.9, 0, 0.42, 0.35, 0.95);
        if (R() < 0.55 * lodK) this.puff(l.x + rr(-2, 2), hy + 0.6, l.z + rr(-2, 2), rr(-2, 2), rr(0.6, 2.4), rr(-2, 2), rr(1, 2), 0.8, rr(2, 3.6), 0.32);
        if (R() < 0.6 * lodK) this.chips.add(l.x + rr(-2, 2), hy + 0.5, l.z + rr(-2, 2), rr(-2, 2), rr(2, 5), rr(-2, 2), rr(0.06, 0.2), rr(3, 6), this.soil, this.gnd);
      } else if (l.under && l.wet && v > 3 && R() < 0.5) this.deform.stamp(l.x, l.z, l.R * 2.4, 0, 0, 0.55, 0);
      if ((l.sp.id === "titan" || l.sp.id === "pyre") && !l.under) {
        const i = 1 + Math.floor(R() * Math.min(n - 2, 16)),
          k = i * 6;
        if (!g.under[i] && R() < (0.25 + 0.5 * l.heat) * lodK) this.parts.add(P.SMOKE, Pt[k], Pt[k + 1] + g.rad[i] * 1.6, Pt[k + 2], rr(-1, 1), rr(2, 5), rr(-1, 1), rr(1.5, 3.4), 0.5, rr(1.8, 3.2), 0.09, 0.085, 0.08, 0.4);
      }
      if (l.stun > 0 && R() < 0.8) {
        const k = (1 + Math.floor(R() * n * 0.7)) * 6;
        this.sparks(Pt[k], Pt[k + 1] + 1.5, Pt[k + 2], 3, 8, 0.4, 0.75, 1.5);
      }
      if (v > 4 && far < 160) this.debris.sweep(l.x + l.dx * l.R, l.y, l.z + l.dz * l.R, l.R * 1.55, l.dx * v, l.dy * v, l.dz * v);
    }
    // ground swelling before an eruption
    for (const q of L.tremors) {
      const u = sat((L.time - q.t0) / Math.max(0.1, q.until - q.t0));
      if (R() < 0.5) this.deform.stamp(q.x, q.z, q.r * (0.7 + 1.3 * u), 0, 0.25 + 0.75 * u, 0.3 * u, 0.2 + 0.7 * u, 1);
      for (let i = 0; i < 2; i++) {
        const a = R() * TAU,
          d = q.r * Math.sqrt(R()) * 1.3,
          x = q.x + Math.cos(a) * d,
          z = q.z + Math.sin(a) * d,
          h = L.heightAt(x, z);
        this.chips.add(x, h + 0.1, z, rr(-1, 1), rr(1.5, 3 + 4 * u), rr(-1, 1), rr(0.05, 0.18), rr(2, 4), this.soil, this.gnd);
        if (R() < 0.6) this.puff(x, h + 0.3, z, rr(-1, 1), rr(1, 3 + 3 * u), rr(-1, 1), rr(0.8, 1.8), 0.6, rr(1.6, 3.4), 0.3 * u + 0.1);
      }
      this.quake(q.x, q.z, dt * 1.1 * u);
    }
  }

  /** One moment of flame along a stream of the given length. */
  flame(x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, power: number, dt: number) {
    const v = len * 1.62;
    let n = 175 * dt * power * (0.45 + 0.55 * this.budget) + R();
    for (; n > 1; n--) {
      const k = v * rr(0.82, 1.1),
        s = 0.085,
        lag = R() * dt;
      const vx = (dx + rr(-s, s)) * k,
        vy = (dy + rr(-s, s)) * k,
        vz = (dz + rr(-s, s)) * k;
      this.parts.add(P.FLAME, x + vx * lag, y + vy * lag, z + vz * lag, vx, vy, vz, rr(0.8, 1.2), 0.5, rr(2.6, 4.2), 1, 1, 1, 0.8);
    }
    for (let i = 24 * dt * power + R(); i > 1; i--) this.parts.add(P.EMBER, x, y, z, (dx + rr(-0.16, 0.16)) * v * 0.8, (dy + rr(-0.1, 0.2)) * v * 0.8, (dz + rr(-0.16, 0.16)) * v * 0.8, rr(0.9, 2), 0.1, 0.03, 8, 2.8, 0.5, 1);
    const f = len * rr(0.65, 1);
    if (R() < dt * 16 * power) this.parts.add(P.SMOKE, x + dx * f, y + dy * f + 2, z + dz * f, dx * 5 + rr(-2, 2), rr(2, 5), dz * 5 + rr(-2, 2), rr(2.4, 4.4), 1.6, rr(4.5, 7), 0.1, 0.09, 0.085, 0.5);
  }
  /** Flame streams, burning ground and trees, and everything on its way into an intake. */
  elements(list: Leviathan[], rigs: Map<number, SpineRig>, dt: number) {
    const L = this.L,
      c = this.cam,
      o = this.at;
    let hot = 0;
    const lamp = (x: number, y: number, z: number, p: number) => {
      const s = p / (30 + Math.hypot(x - c.x, z - c.z));
      if (s <= hot) return;
      hot = s;
      this.glow.position.set(x, y, z);
      this.glow.intensity = p * (0.8 + 0.2 * Math.sin(performance.now() * 0.031) * Math.sin(performance.now() * 0.017));
    };
    const muzzle = (lev: number, x: number, y: number, z: number) => {
      const g = rigs.get(lev),
        m = g?.head.muzzle;
      if (g && m) g.bonePoint(m.bone, m.p, o);
      else {
        o.x = x;
        o.y = y;
        o.z = z;
      }
      return g;
    };
    for (const j of L.jets) {
      muzzle(j.lev, j.x, j.y, j.z);
      // aim the visible stream from the nozzle at the spot the simulation is burning
      const ex = j.x + j.dx * j.len - o.x,
        ey = j.y + j.dy * j.len - o.y,
        ez = j.z + j.dz * j.len - o.z,
        l = Math.hypot(ex, ey, ez) || 1;
      this.flame(o.x, o.y, o.z, ex / l, ey / l, ez / l, l, j.power, dt);
      lamp(o.x + (ex * 6) / l, o.y + 2 + (ey * 6) / l, o.z + (ez * 6) / l, 1500 * j.power);
      this.quake(j.x, j.z, dt * 0.5);
    }
    for (const f of L.fires) {
      const d = Math.hypot(f.x - c.x, f.z - c.z);
      if (d > 230) continue;
      const k = sat((f.until - L.time) / 1.5) * sat((L.time - f.t0) / 0.3) * this.budget * sat(1.4 - d / 190);
      for (let i = 11 * dt * k * (f.r / 2) + R(); i > 1; i--) {
        const a = R() * TAU,
          q = Math.sqrt(R()) * f.r;
        this.parts.add(P.FLAME, f.x + Math.cos(a) * q, f.y + 0.3, f.z + Math.sin(a) * q, rr(-0.7, 0.7), rr(1.5, 4.5), rr(-0.7, 0.7), rr(0.6, 1.2), rr(0.6, 1.1), rr(1.2, 2.2), 1, 1, 1, 0.8);
      }
      if (R() < dt * 0.9 * k) this.parts.add(P.SMOKE, f.x, f.y + 2, f.z, rr(-1, 1), rr(2, 4), rr(-1, 1), rr(3, 5.5), 1.2, rr(4, 6.5), 0.11, 0.1, 0.095, 0.38);
      if (R() < dt * 2 * k) this.parts.add(P.EMBER, f.x + rr(-1, 1), f.y + 0.6, f.z + rr(-1, 1), rr(-1, 1), rr(2, 5), rr(-1, 1), rr(1, 2.4), 0.07, 0.03, 7, 2.3, 0.4, 1);
      lamp(f.x, f.y + 2.5, f.z, 210 * k);
    }
    for (const i of L.burning) {
      const t = L.trees[i],
        d = Math.hypot(t.x - c.x, t.z - c.z);
      if (d > 230) continue;
      const k = sat(t.burn) * sat((13 - t.burn) / 4) * this.budget * sat(1.4 - d / 190),
        tip = t.fall > 1 ? t.h * 0.25 : t.h;
      for (let n = 10 * dt * k + R(); n > 1; n--) this.parts.add(P.FLAME, t.x + rr(-1, 1) * t.scale * 1.3, t.y + tip * rr(0.2, 0.95), t.z + rr(-1, 1) * t.scale * 1.3, rr(-0.6, 0.6), rr(2, 5), rr(-0.6, 0.6), rr(0.6, 1.2), 0.9, rr(1.7, 2.9), 1, 1, 1, 0.75);
      if (R() < dt * 1.5 * k) this.parts.add(P.SMOKE, t.x, t.y + tip, t.z, rr(-1, 1), rr(3, 6), rr(-1, 1), rr(3, 6), 1.4, rr(5, 8), 0.09, 0.085, 0.08, 0.4);
      lamp(t.x, t.y + tip * 0.7, t.z, 260 * k);
    }
    if (hot === 0) this.glow.intensity *= Math.exp(-9 * dt);

    this.funnels.forEach((m, i) => (m.visible = i < L.vortices.length));
    L.vortices.forEach((b, i) => {
      const g = muzzle(b.lev, b.x, b.y, b.z),
        k = b.power * this.budget,
        dust = this.dust,
        tan = Math.tan(b.half),
        h = Math.hypot(b.dx, b.dz) || 1,
        sx = b.dz / h,
        sz = -b.dx / h;
      const from = () => {
        const s = b.len * Math.pow(rr(0.03, 1), 0.7),
          q = rr(-1, 1) * tan * s;
        this.p.x = b.x + b.dx * s + sx * q;
        this.p.z = b.z + b.dz * s + sz * q;
        const top = L.coverAt(clamp(this.p.x, -238, 238), clamp(this.p.z, -238, 238));
        this.p.y = top + Math.pow(R(), 2.2) * (2 + s * 0.35) + 0.2;
        this.p.s = s;
        this.p.wet = L.water > -900 && !L.lava && top <= L.water + 0.05;
      };
      for (let i = 190 * dt * k + R(); i > 1; i--) {
        from();
        const w = this.p.wet;
        this.parts.add(P.INFLOW, this.p.x, this.p.y, this.p.z, o.x, o.y, o.z, 0.45 + (this.p.s / b.len) * 0.75, rr(0.06, 0.13), 0.04, w ? 0.9 : dust.r * 1.25 + 0.12, w ? 0.96 : dust.g * 1.25 + 0.12, w ? 1 : dust.b * 1.25 + 0.12, 0.85);
      }
      for (let i = 46 * dt * k + R(); i > 1; i--) {
        from();
        const w = this.p.wet;
        this.parts.add(P.DRAWN, this.p.x, this.p.y + 0.6, this.p.z, o.x, o.y, o.z, 0.7 + (this.p.s / b.len) * 0.8, rr(1.8, 3.8), 0.8, w ? 0.75 : dust.r * 0.72, w ? 0.84 : dust.g * 0.72, w ? 0.88 : dust.b * 0.72, 0.5);
      }
      // clods and gravel lifted off the ground
      for (let i = 70 * dt * k + R(); i > 1; i--) {
        from();
        if (this.p.wet) continue;
        this.parts.add(P.DRAWN, this.p.x, this.p.y, this.p.z, o.x, o.y, o.z, 0.6 + (this.p.s / b.len) * 0.8, rr(0.16, 0.5), 0.14, this.soil.r * 0.7, this.soil.g * 0.7, this.soil.b * 0.7, 1);
      }
      // scoured ground, and what went in comes out again through the drums
      from();
      if (!this.p.wet) this.deform.stamp(this.p.x, this.p.z, rr(1.5, 3), 0.1, 0, 0.55, 0);
      if (g) {
        const cad = list.find((l) => l.id === b.lev)?.genome.strain.cadence ?? 4;
        for (let i = cad; i < g.src.genome.segs * 0.8; i += cad) {
          if (g.under[i] || R() > dt * 9 * k) continue;
          const q = i * 6,
            a = R() * TAU,
            r = g.rad[i - 1] * 1.3;
          this.puff(g.pts[q] + Math.cos(a) * r, g.pts[q + 1] + Math.abs(Math.sin(a)) * r, g.pts[q + 2] + Math.sin(a) * r, Math.cos(a) * 6 - b.dx * 7, rr(1, 5), Math.sin(a) * 6 - b.dz * 7, rr(0.8, 1.7), 0.5, rr(1.8, 3.2), 0.36);
        }
      }
      this.debris.attract(b, dt);
      const m = this.funnels[i];
      if (m) {
        const w = b.len * 0.3 * (0.9 + 0.1 * Math.sin(L.time * 7));
        m.position.set(o.x, o.y, o.z);
        m.quaternion.setFromUnitVectors(this.z, this.dir.set(b.dx, b.dy, b.dz));
        m.scale.set(w, w * 0.78, b.len * 0.72);
        (m.material as THREE.ShaderMaterial).uniforms.k.value = b.power;
      }
    });
    for (const l of L.loose) if (R() < 0.35 * this.budget) this.puff(l.x + rr(-1, 1), l.y + rr(-1, 1), l.z + rr(-1, 1), l.vx * 0.2, l.vy * 0.2, l.vz * 0.2, rr(0.7, 1.5), 0.6, rr(1.4, 2.6), 0.24);
  }
  private p = { x: 0, y: 0, z: 0, s: 0, wet: false };
  private dir = new THREE.Vector3();

  vehicles(list: Vehicle[], dt: number) {
    const L = this.L;
    this.wheel += dt * 26 * this.budget;
    const go = this.wheel > 1;
    if (go) this.wheel = 0;
    for (const v of list) {
      if (!v.alive || v.finished >= 0) continue;
      const bx = v.x - Math.sin(v.yaw) * 1.5,
        bz = v.z - Math.cos(v.yaw) * 1.5;
      if (go && !v.air && v.speed > 5 && Math.hypot(v.x - this.cam.x, v.z - this.cam.z) < 170) {
        const k = sat(v.speed / 22);
        if (v.surf === Surf.Shallow || v.surf === Surf.Deep) {
          for (let i = 0; i < 3; i++) this.parts.add(P.DROP, bx + rr(-1, 1), v.y + 0.3, bz + rr(-1, 1), rr(-3, 3) - v.vx * 0.2, rr(2, 6) * k, rr(-3, 3) - v.vz * 0.2, rr(0.5, 1), 0.09, 0.04, 0.8, 0.9, 0.95, 0.6);
          this.deform.stamp(bx, bz, 2.4, 0, 0, 0.55, 0);
        } else if (v.surf !== Surf.Road && v.surf !== Surf.Ice) {
          this.puff(bx + rr(-0.6, 0.6), v.y + 0.25, bz + rr(-0.6, 0.6), -v.vx * 0.12 + rr(-1, 1), rr(0.4, 1.4), -v.vz * 0.12 + rr(-1, 1), rr(1, 2.2), 0.4, rr(1.3, 2.7), 0.3 * k * (v.cloakT > 0 ? 0.35 : 1));
          this.deform.stamp(v.x, v.z, 1.5, 0.1, 0, 0.3, 0);
        }
      }
      if (v.boostT > 0) this.parts.add(P.FIRE, bx, v.y + 0.7, bz, -v.vx * 0.2, 0.4, -v.vz * 0.2, 0.28, 0.42, 0.75, 1, 1, 1, 0.9);
      if (v.burn > 0 && R() < dt * 34) this.parts.add(P.FLAME, v.x + rr(-0.7, 0.7), v.y + rr(0.4, 1.3), v.z + rr(-0.7, 0.7), v.vx * 0.5, rr(1.5, 4), v.vz * 0.5, rr(0.4, 0.8), 0.6, rr(1.1, 1.8), 1, 1, 1, 0.8);
      if (v.hp < 45 && R() < 0.25) this.parts.add(P.SMOKE, v.x, v.y + 1.1, v.z, rr(-0.5, 0.5), 1.6, rr(-0.5, 0.5), rr(1.2, 2.2), 0.35, 1.7, 0.06, 0.06, 0.06, 0.5);
    }
    for (const d of L.decoys) if (R() < 0.3) this.parts.add(P.EMBER, d.x, d.y, d.z, rr(-1, 1), 1, rr(-1, 1), 0.6, 0.1, 0.03, 2, 6, 1.5, 1);
  }

  /** Weather motes around the viewer. */
  ambient(dt: number, cam: THREE.Vector3) {
    const k = this.L.biome.ambient;
    if (k === "none") return;
    const rate = { sand: 26, snow: 95, ash: 44, pollen: 15, mist: 3.2, none: 0 }[k] * this.budget;
    this.acc += rate * dt;
    while (this.acc > 1) {
      this.acc--;
      const x = cam.x + rr(-46, 46),
        z = cam.z + rr(-46, 46),
        h = this.L.coverAt(clamp(x, -238, 238), clamp(z, -238, 238));
      const y = Math.max(h + 0.3, cam.y + rr(-16, 20));
      if (k === "snow") this.parts.add(P.FLAKE, x, y + 6, z, rr(-1, 1), -2.2, rr(-1, 1), rr(5, 8), rr(0.04, 0.09), 0.06, 0.95, 0.97, 1, 0.9);
      else if (k === "ash") {
        if (R() < 0.35) this.parts.add(P.EMBER, x, h + rr(0, 8), z, rr(-1, 1), rr(0.5, 2.5), rr(-1, 1), rr(3, 6), 0.06, 0.03, 6, 1.7, 0.3, 1);
        else this.parts.add(P.FLAKE, x, y, z, rr(-1, 1), -0.8, rr(-1, 1), rr(5, 8), rr(0.04, 0.1), 0.05, 0.3, 0.28, 0.28, 0.8);
      } else if (k === "pollen") this.parts.add(P.EMBER, x, h + rr(0.5, 9), z, rr(-0.5, 0.5), 0.1, rr(-0.5, 0.5), rr(4, 8), 0.035, 0.03, 1.4, 1.3, 0.7, 0.7);
      else if (k === "mist") this.parts.add(P.MIST, x * 1 + rr(-40, 40), h + rr(0.4, 2), z + rr(-40, 40), rr(-0.4, 0.4), 0, rr(-0.4, 0.4), rr(8, 14), 7, 13, 0.62, 0.68, 0.6, 0.13);
      else this.puff(x, h + rr(0.2, 1), z, rr(3, 7), 0.2, rr(1, 3), rr(1.6, 3), 0.8, 3.2, 0.07);
    }
  }
  update(dt: number) {
    this.debris.step(this.L, dt);
    this.parts.flush();
    this.chips.flush();
    for (const f of this.flashes) {
      f.t += dt;
      const k = sat(1 - f.t / f.d);
      f.l.intensity = f.p * k * k;
    }
    this.shake *= Math.exp(-3.4 * dt);
  }
}
