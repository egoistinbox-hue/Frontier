import * as T from 'three';
import type { Ev, Level } from '../sim/level';
import type { Leviathan } from '../sim/leviathan';
import type { Racer } from '../sim/racer';
import { clamp, lerp } from '../sim/rng';
import type { LevView } from './leviathanView';
import { BRUSH, type Deform } from './terrain';
import type { Look } from './sky';

// Dust, smoke, spray, sparks, thrown rock and uplifted slabs. Particles are simulated in the vertex
// shader from their launch state, so the CPU only pays when something is emitted.

const CAP = 6500, ROCKS = 620, SLABS = 110;
export const P = { DUST: 0, SMOKE: 1, SAND: 2, SPARK: 3, SPRAY: 4, FLASH: 5, DRAW: 6, STREAK: 7 } as const;
const R = Math.random, spread = (k: number) => (R() - 0.5) * 2 * k;

export class Fx {
  scene = new T.Scene();
  solids = new T.Group();
  shake = 0;
  uniforms: Record<string, { value: unknown }>;
  private geo = new T.InstancedBufferGeometry();
  private at: T.InstancedBufferAttribute[];
  private i = 0;
  private lo = CAP;
  private hi = 0;
  private wrapped = false;
  private t = 0;
  private dust = new T.Color();
  private soil = new T.Color();
  private rocks: T.InstancedMesh;
  private rk = new Float32Array(ROCKS * 12); // pos 3 · vel 3 · axis 3 · angle · spin · size
  private rl = new Float32Array(ROCKS);
  private ri = 0;
  private slabs: T.InstancedMesh;
  private sl: { x: number; y: number; z: number; a: number; tilt: number; s: number; t: number; life: number; w: number }[] = [];
  private cracks: { x: number; z: number; r: number; rot: number; cell: number; t: number; k: number }[] = [];
  private holes = new Map<number, { x: number; z: number; t: number }[]>();
  private emitAcc = new Map<number, number>();
  private o = new T.Object3D();
  private lv!: Level;

  constructor(puff: T.Texture, private deform: Deform) {
    this.geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = [0, 1, 2, 3].map((k) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      this.geo.setAttribute('p' + k, a);
      return a;
    });
    for (let i = 0; i < CAP; i++) (this.at[0].array as Float32Array)[i * 4 + 3] = -1e3;
    this.geo.instanceCount = CAP;
    this.uniforms = {
      uT: { value: 0 }, uPuff: { value: puff }, uDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uSun: { value: new T.Vector3() }, uSunC: { value: new T.Color() }, uAmb: { value: new T.Color() }, uFog: { value: new T.Color() }, uFogD: { value: 0 }, uWind: { value: new T.Vector3(1.2, 0, 0.6) },
    };
    const m = new T.ShaderMaterial({
      uniforms: this.uniforms as T.ShaderMaterialParameters['uniforms'], transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `attribute vec4 p0, p1, p2, p3; uniform float uT; uniform vec3 uWind; varying vec2 vU; varying vec4 vC; varying vec3 vK; varying float vZ; varying vec2 vR;
        void main() {
          float age = uT - p0.w, k = age / p1.w; int ty = int(p2.z + .5);
          if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float dr = ty == 0 ? 1.5 : ty == 1 ? .8 : ty >= 6 ? .02 : .3;
          vec3 w = p0.xyz + p1.xyz * (1. - exp(-dr * age)) / dr;
          w.y += ty == 0 ? .4 * age : ty == 1 ? 1.5 * age : ty >= 5 ? 0. : -8.4 * age * age;
          w += uWind * age * (ty < 2 ? 1. : .15);
          float s = mix(p2.x, p2.y, 1. - pow(1. - k, 2.4)), an = p2.w * 6.283 + (p2.w - .5) * age * .7;
          vec4 v = viewMatrix * vec4(w, 1.);
          vec2 q; vR = vec2(cos(an), sin(an));
          if ((ty >= 2 && ty <= 4) || ty == 7) {
            vec3 vel = p1.xyz * exp(-dr * age) + vec3(0., ty == 7 ? 0. : -16.8 * age, 0.); vec2 d = (viewMatrix * vec4(vel, 0.)).xy; float l = length(d); d = l > .01 ? d / l : vec2(0., 1.);
            q = (d * position.y * (1. + min(l * .07, 3.)) + vec2(-d.y, d.x) * position.x) * s; vU = position.xy * .5 + .5;
          } else { q = vec2(vR.x * position.x - vR.y * position.y, vR.y * position.x + vR.x * position.y) * s; float c = floor(p2.w * 3.99); vU = ty == 5 ? position.xy * .5 + .5 : (position.xy * .49 + .5 + vec2(mod(c, 2.), floor(c / 2.))) * .5; }
          v.xy += q; vZ = -v.z; vC = p3; vK = vec3(k, float(ty), s); gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `precision highp float; uniform sampler2D uPuff, uDepth; uniform float uNear, uFar, uFogD; uniform vec3 uSun, uSunC, uAmb, uFog; varying vec2 vU; varying vec4 vC; varying vec3 vK; varying float vZ; varying vec2 vR;
        void main() {
          float z = texelFetch(uDepth, ivec2(gl_FragCoord.xy * 2.), 0).r, sd = (uNear * uFar) / (uFar - z * (uFar - uNear));
          float gap = sd - vZ; if (gap < 0.) discard;
          float k = vK.x, ty = vK.y, soft = clamp(gap / (ty < 1.5 || abs(ty - 6.) < .5 ? max(.6, vK.z * .55) : .3), 0., 1.) * smoothstep(.4, 2.5, vZ), a; vec3 c;
          if (ty < 1.5 || abs(ty - 6.) < .5) {
            vec4 t = texture2D(uPuff, vU);
            // Puffs erode from the edges as they age, instead of simply fading.
            float draw = step(2., ty), e = mix(k * .62, .12, draw); a = smoothstep(e, e + .4, t.a) * vC.a * smoothstep(0., .07, k) * mix(1. - k * k, smoothstep(1., .9, k), draw) * soft;
            vec2 n = t.xy * 2. - 1.; n = vec2(vR.x * n.x - vR.y * n.y, vR.y * n.x + vR.x * n.y);
            float l = dot(normalize(vec3(n, .75)), uSun) * .5 + .5;
            c = vC.rgb * (uAmb * (.55 + .45 * t.a) + uSunC * l * l * (1.15 - .45 * t.a)); 
          } else {
            float d = length(vU - .5) * 2.; if (d > 1.) discard;
            if (ty < 2.5) { a = smoothstep(1., .3, d) * vC.a * (1. - k * k) * soft; c = vC.rgb * (uAmb + uSunC * .55); }
            else if (ty < 3.5) { gl_FragColor = vec4(vC.rgb * smoothstep(1., 0., d) * (1. - k) * 5. * vC.a, 0.); return; }
            else if (ty < 4.5) { a = smoothstep(1., .1, d) * vC.a * (1. - k) * soft; c = vC.rgb * (uAmb + uSunC * .8); }
            else if (ty > 6.5) { float g = smoothstep(1., 0., d) * smoothstep(0., .25, k) * vC.a * soft; gl_FragColor = vec4(vC.rgb * (uAmb + uSunC) * g, g * .3); return; }
            else { gl_FragColor = vec4(vC.rgb * pow(1. - d, 2.5) * (1. - k) * (1. - k) * vC.a * 1.7, 0.); return; }
          }
          if (a < .004) discard;
          float f = 1. - exp(-uFogD * uFogD * vZ * vZ); c = mix(c, uFog, f);
          gl_FragColor = vec4(c * a, a);
        }`,
    });
    const mesh = new T.Mesh(this.geo, m);
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    const rock = new T.IcosahedronGeometry(1, 0), p = rock.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.72 + 0.5 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 13 + p.getZ(i) * 5));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    rock.computeVertexNormals();
    this.rocks = new T.InstancedMesh(rock, new T.MeshStandardMaterial({ flatShading: true, roughness: 0.95 }), ROCKS);
    // A slab: turf on top, raw earth on the broken sides.
    const v: number[] = [], c: number[] = [], n = 7, rim = Array.from({ length: n }, (_, j) => [Math.cos((j / n) * 6.283) * (0.75 + 0.3 * R()), Math.sin((j / n) * 6.283) * (0.75 + 0.3 * R())]);
    const tri = (a: number[], b: number[], d: number[], s: number) => (v.push(...a, ...b, ...d), c.push(...Array(9).fill(s)));
    for (let j = 0; j < n; j++) {
      const [ax, az] = rim[j], [bx, bz] = rim[(j + 1) % n], q = 0.62;
      tri([0, 0.02, 0], [bx, 0, bz], [ax, 0, az], 1);
      tri([ax, 0, az], [bx, 0, bz], [ax * q, -0.62, az * q], 0.5);
      tri([bx, 0, bz], [bx * q, -0.62, bz * q], [ax * q, -0.62, az * q], 0.42);
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    sg.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    sg.computeVertexNormals();
    this.slabs = new T.InstancedMesh(sg, new T.MeshStandardMaterial({ flatShading: true, vertexColors: true, roughness: 0.96, side: T.DoubleSide }), SLABS);
    for (const im of [this.rocks, this.slabs]) {
      im.frustumCulled = false;
      im.castShadow = im.receiveShadow = true;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.count = 0;
      im.setColorAt(0, this.soil);
      this.solids.add(im);
    }
  }

  setLevel(lv: Level, look: Look) {
    this.lv = lv;
    this.dust.set(lv.biome.dust);
    this.soil.set(lv.biome.ground.cliff).lerp(new T.Color(lv.biome.ground.b), 0.5);
    const u = this.uniforms;
    (u.uSunC.value as T.Color).copy(look.sun).multiplyScalar(look.sunI * 0.34);
    (u.uAmb.value as T.Color).copy(look.amb).lerp(look.mid, 0.4).multiplyScalar(0.62);
    (u.uFog.value as T.Color).copy(look.fog);
    u.uFogD.value = look.fogD;
    this.rl.fill(0);
    this.sl.length = this.cracks.length = 0;
    this.holes.clear();
    const a = this.at[0].array as Float32Array;
    for (let i = 0; i < CAP; i++) a[i * 4 + 3] = -1e3;
    this.at[0].needsUpdate = true;
    this.lo = 0;
    this.hi = CAP;
  }

  emit(ty: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, c: T.Color, a: number, k = 1) {
    const i = this.i * 4, A = this.at.map((q) => q.array as Float32Array);
    A[0][i] = x; A[0][i + 1] = y; A[0][i + 2] = z; A[0][i + 3] = this.t;
    A[1][i] = vx; A[1][i + 1] = vy; A[1][i + 2] = vz; A[1][i + 3] = life;
    A[2][i] = s0; A[2][i + 1] = s1; A[2][i + 2] = ty; A[2][i + 3] = R();
    A[3][i] = c.r * k; A[3][i + 1] = c.g * k; A[3][i + 2] = c.b * k; A[3][i + 3] = a;
    this.lo = Math.min(this.lo, this.i);
    this.hi = Math.max(this.hi, this.i + 1);
    if (++this.i >= CAP) (this.i = 0), (this.wrapped = true);
  }
  puff(ty: number, x: number, y: number, z: number, n: number, r: number, out: number, up: number, s: number, life: number, c: T.Color, a: number) {
    for (let i = 0; i < n; i++) {
      const q = R() * 6.283, d = Math.sqrt(R()) * r, k = 0.5 + R() * 0.8;
      this.emit(ty, x + Math.cos(q) * d, y + R() * s * 0.4, z + Math.sin(q) * d, Math.cos(q) * out * k, up * (0.3 + R()), Math.sin(q) * out * k, life * (0.65 + 0.7 * R()), s * (0.35 + 0.3 * R()), s * (0.9 + 0.6 * R()), c, a, 0.85 + 0.3 * R());
    }
  }
  rock(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, c: T.Color, k = 1) {
    const i = this.ri, d = this.rk, q = i * 12;
    this.ri = (this.ri + 1) % ROCKS;
    d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = vx; d[q + 4] = vy; d[q + 5] = vz;
    const ax = spread(1), ay = spread(1), az = spread(1), l = Math.hypot(ax, ay, az) || 1;
    d[q + 6] = ax / l; d[q + 7] = ay / l; d[q + 8] = az / l; d[q + 9] = R() * 6; d[q + 10] = spread(9); d[q + 11] = s;
    this.rl[i] = 7 + R() * 5;
    this.rocks.setColorAt(i, this.tint.copy(c).multiplyScalar(k * (0.7 + 0.6 * R())));
    this.rocks.instanceColor!.needsUpdate = true;
  }
  private tint = new T.Color();

  private spray = new T.Color(0xdfeaea);
  private hot = new T.Color(0xffa040);
  private white = new T.Color(0xfff2d8);
  private grey = new T.Color(0x9a938a);
  private soot = new T.Color(0x2a2623);
  private leaf = new T.Color(0x59683a);

  /** Ground gives way: radial fracture, tilted slabs, thrown rock, a column of dust. */
  private burst(x: number, z: number, r: number, power: number, slabs: boolean) {
    const { lv } = this, y = lv.height(x, z), city = lv.biome.id === 'city';
    this.cracks.push({ x, z, r: r * (2.6 + 1.3 * power), rot: R() * 6.28, cell: Math.floor(R() * 4), t: 0, k: 1 });
    if (slabs) {
      const n = Math.round(9 + 4 * power);
      for (let i = 0; i < n; i++) {
        const a = ((i + spread(0.3)) / n) * 6.283, d = r * (1.0 + 0.22 * R());
        if (this.sl.length >= SLABS) this.sl.shift();
        this.sl.push({ x: x + Math.cos(a) * d, y: 0, z: z + Math.sin(a) * d, a, tilt: 0.45 + 0.55 * R() * power + 0.15, s: r * (0.34 + 0.24 * R()), t: -R() * 0.1, life: 13 + R() * 8, w: R() });
      }
    }
    const nr = Math.round(26 * power + 8);
    for (let i = 0; i < nr; i++) {
      const a = R() * 6.283, d = r * (0.5 + 0.6 * R()), up = (6 + 13 * R()) * (0.55 + 0.6 * power), out = 2 + 8 * R() * power;
      this.rock(x + Math.cos(a) * d, y + 0.5, z + Math.sin(a) * d, Math.cos(a) * out, up, Math.sin(a) * out, 0.14 + 0.62 * R() ** 2.4 * (0.7 + power * 0.5), city ? this.grey : this.soil, city ? 0.7 : 1);
    }
    this.puff(P.DUST, x, y, z, Math.round(20 * power + 6), r * 0.8, 3 + 3 * power, 8 + 9 * power, r * 1.5, 3.4, this.dust, 0.62);
    this.puff(P.DUST, x, y + 0.4, z, Math.round(18 * power + 4), r, 13 + 8 * power, 1, r * 1.25, 3.8, this.dust, 0.5);
    for (let i = 0; i < 46 * power; i++) {
      const a = R() * 6.283, d = r * R();
      this.emit(P.SAND, x + Math.cos(a) * d, y, z + Math.sin(a) * d, Math.cos(a) * 5 * R(), 9 + 17 * R(), Math.sin(a) * 5 * R(), 1.3 + R(), 0.12, 0.3, this.dust, 0.85, 0.9);
    }
  }
  private plunge(x: number, z: number, r: number, power: number) {
    const y = this.lv.water;
    for (let i = 0; i < 90 * power; i++) {
      const a = R() * 6.283, d = r * (0.6 + 0.5 * R()), o = 1 + 5 * R();
      this.emit(P.SPRAY, x + Math.cos(a) * d, y, z + Math.sin(a) * d, Math.cos(a) * o, 7 + 15 * R() * power, Math.sin(a) * o, 1.2 + 0.9 * R(), 0.14, 0.42, this.spray, 0.7);
    }
    this.puff(P.DUST, x, y, z, Math.round(16 * power), r, 5, 8 * power, r * 1.4, 1.7, this.spray, 0.5);
    this.deform.stamp(BRUSH.FOAM, x, z, r * 3.4, 0, 0, 0, 1, 0.8);
  }

  handle(evs: Ev[], cam: T.Vector3) {
    const { lv } = this;
    for (const e of evs) {
      const near = clamp(1 - Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z) / 130, 0, 1), g = lv.height(e.x, e.z);
      switch (e.k) {
        case 'emerge': {
          const p = clamp(0.35 + (e.b ?? 10) / 34 + 0.35 * Math.max(0, e.c ?? 0), 0.3, 1.5);
          this.burst(e.x, e.z, e.a ?? 3, p, true);
          this.shake = Math.max(this.shake, near * near * p * 0.8);
          break;
        }
        case 'dive':
          this.burst(e.x, e.z, e.a ?? 3, clamp(0.25 + (e.b ?? 10) / 42, 0.25, 0.95), true);
          this.shake = Math.max(this.shake, near * near * 0.5);
          break;
        case 'splash':
          this.plunge(e.x, e.z, e.a ?? 3, clamp(0.4 + (e.b ?? 10) / 30, 0.4, 1.4));
          break;
        case 'rumble':
          // Warning tremor: the ground starts to split before anything shows.
          this.cracks.push({ x: e.x, z: e.z, r: (e.a ?? 3) * 3, rot: R() * 6, cell: Math.floor(R() * 4), t: 0, k: 0.35 });
          this.puff(P.DUST, e.x, g, e.z, 16, 7, 2, 2.4, 1.8, 2, this.dust, 0.42);
          for (let i = 0; i < 12; i++) this.rock(e.x + spread(5), g + 0.3, e.z + spread(5), spread(1.5), 2 + 3 * R(), spread(1.5), 0.1 + 0.12 * R(), this.soil);
          this.shake = Math.max(this.shake, near * near * 0.3);
          break;
        case 'smash': {
          const n = Math.min(26, 5 + (e.a ?? 1) * 2);
          for (let i = 0; i < n; i++) this.rock(e.x + spread(3), e.y + spread(2), e.z + spread(3), spread(12), 3 + 9 * R(), spread(12), 0.15 + 0.6 * R() ** 2, this.grey);
          this.puff(P.DUST, e.x, e.y, e.z, n, 3.5, 7, 4, 4.6, 3.6, this.grey, 0.62);
          for (let i = 0; i < 10; i++) this.emit(P.SPARK, e.x + spread(2), e.y + spread(1.5), e.z + spread(2), spread(12), 5 * R(), spread(12), 0.7, 0.05, 0.03, this.hot, 1);
          this.shake = Math.max(this.shake, near * near * 0.6);
          break;
        }
        case 'collapse': {
          const r = (e.b ?? 9) * 0.8, n = clamp(e.a ?? 10, 10, 46);
          this.puff(P.DUST, e.x, g, e.z, n, r, 12, 2.5, 7.5, 6.5, this.grey, 0.66);
          this.puff(P.DUST, e.x, g + 4, e.z, n * 0.6, r * 0.7, 4, 7, 6.5, 5.5, this.grey, 0.5);
          this.cracks.push({ x: e.x, z: e.z, r: r * 2.2, rot: R() * 6, cell: 1, t: 0, k: 0.7 });
          this.shake = Math.max(this.shake, near * near * 0.9);
          break;
        }
        case 'chunk':
          this.puff(P.DUST, e.x, e.y - 1, e.z, 4, 1.6, 5, 1.6, 2.8, 2.6, this.grey, 0.5);
          for (let i = 0; i < 4; i++) this.rock(e.x + spread(1.5), e.y, e.z + spread(1.5), spread(6), 2 + 4 * R(), spread(6), 0.12 + 0.34 * R(), this.grey);
          break;
        case 'snap':
          for (let i = 0; i < 9; i++) this.rock(e.x, e.y + R() * 2, e.z, spread(6), 2 + 4 * R(), spread(6), 0.08 + 0.14 * R(), this.soil, 0.7);
          for (let i = 0; i < 16; i++) this.emit(P.SAND, e.x + spread(2), e.y + 3 + 5 * R(), e.z + spread(2), spread(4), 3 * R(), spread(4), 1.5, 0.12, 0.16, this.leaf, 0.9);
          break;
        case 'timber':
          this.puff(P.DUST, e.x, g, e.z, 9, 3, 5, 1.6, 2.6, 2.6, this.dust, 0.45);
          for (let i = 0; i < 14; i++) this.emit(P.SAND, e.x + spread(3), g + 1, e.z + spread(3), spread(6), 4 * R(), spread(6), 1.2, 0.12, 0.14, this.leaf, 0.9);
          break;
        case 'roar':
          for (let i = 0; i < 46; i++) {
            const a = (i / 46) * 6.283;
            this.emit(P.DUST, e.x + Math.cos(a) * 4, g + 0.5, e.z + Math.sin(a) * 4, Math.cos(a) * 36, 1.5, Math.sin(a) * 36, 1.6, 1.4, 4.4, this.dust, 0.4);
          }
          this.shake = Math.max(this.shake, near * 0.8);
          break;
        case 'bite':
        case 'wreck':
        case 'clang': {
          const k = e.k === 'clang' ? 0.4 : 1;
          for (let i = 0; i < 60 * k; i++) this.emit(P.SPARK, e.x, e.y, e.z, spread(15), 11 * R(), spread(15), 0.4 + 0.7 * R(), 0.06, 0.03, this.hot, 1);
          if (e.k !== 'clang') (this.puff(P.SMOKE, e.x, e.y, e.z, 14, 1.5, 3, 5, 3.2, 3.4, this.soot, 0.75), this.emit(P.FLASH, e.x, e.y, e.z, 0, 0, 0, 0.35, 7, 9, this.hot, 0.8));
          if (e.k === 'wreck') for (let i = 0; i < 12; i++) this.rock(e.x, e.y, e.z, spread(11), 5 + 7 * R(), spread(11), 0.12 + 0.2 * R(), this.grey, 0.5);
          this.shake = Math.max(this.shake, near * near * 0.4 * k);
          break;
        }
        case 'pickup':
          this.emit(P.FLASH, e.x, e.y, e.z, 0, 0, 0, 0.4, 2, 5, e.s === 'core' ? this.hot : this.white, 0.7);
          for (let i = 0; i < 12; i++) this.emit(P.SPARK, e.x, e.y, e.z, spread(4), 5 + 3 * R(), spread(4), 0.6, 0.05, 0.02, this.hot, 0.8);
          break;
        case 'portal':
        case 'arrive':
          this.emit(P.FLASH, e.x, e.y, e.z, 0, 0, 0, 0.7, 5, 15, this.white, 0.9);
          for (let i = 0; i < 26; i++) this.emit(P.SPARK, e.x, e.y, e.z, spread(10), spread(8) + 4, spread(10), 0.9, 0.06, 0.02, this.white, 0.7);
          break;
        case 'flare':
          this.emit(P.FLASH, e.x, e.y, e.z, 0, 0, 0, 1.3, 26, 34, this.white, 1.6);
          break;
        case 'smoke':
          this.puff(P.SMOKE, e.x, e.y, e.z, 48, 7, 4, 0.4, 7.5, 9, this.grey, 0.72);
          break;
      }
    }
  }

  /** Everything a body does to the ground and water it is touching right now. */
  contacts(views: LevView[], sims: Leviathan[], dt: number, cam: T.Vector3) {
    const { lv, deform } = this;
    views.forEach((v, n) => {
      const L = sims[n], sp = Math.min(1.4, L.v / 18), holes = this.holes.get(L.id) ?? [];
      this.holes.set(L.id, holes);
      const far = Math.hypot(v.head.x - cam.x, v.head.z - cam.z) > 210;
      let acc = (this.emitAcc.get(L.id) ?? 0) + dt * (far ? 14 : 60) * sp, prev = 0, pw = 0;
      const c = L.nSeg;
      for (let i = 0; i <= c; i++) {
        const x = v.pos[i * 3], y = v.pos[i * 3 + 1], z = v.pos[i * 3 + 2], r = L.r * L.segS[Math.min(i, c - 1)], g = lv.height(x, z), h = y - g, wet = lv.water - g, w = y - lv.water;
        if (wet > 0.6 * r) {
          // Breaking the surface of water or lava.
          if (Math.abs(w) < r * 1.1) {
            if (i % 2 === 0 && L.v > 1) deform.stamp(BRUSH.FOAM, x, z, r * (1.5 + 0.7 * sp), 0, 0, 0, 0.35 + 0.5 * sp, 0.5 * sp);
            if (acc > 1 && R() < 0.3) {
              acc -= 1;
              const a = R() * 6.28;
              this.emit(P.SPRAY, x + Math.cos(a) * r, lv.water, z + Math.sin(a) * r, Math.cos(a) * 3, 2 + 5 * R() * sp, Math.sin(a) * 3, 0.9, 0.1, 0.36, this.spray, 0.55);
            }
          }
        } else {
          const lim = r * 1.25;
          if (Math.abs(h) < lim && L.v > 0.6) {
            const k = 1 - Math.abs(h) / lim;
            if (i % 2 === 0) deform.stamp(BRUSH.TRENCH, x, z, r * 1.75, (i * 1.7) % 6.28, 0.25 + 0.35 * k, 0, 0.75, 0.55 + 0.35 * k);
            if (acc > 1 && R() < 0.35) {
              acc -= 1;
              const a = R() * 6.28;
              this.emit(P.DUST, x + Math.cos(a) * r, g + 0.3, z + Math.sin(a) * r, Math.cos(a) * 3.5 * sp - L.dx * 2, 1 + 2.4 * R() * sp, Math.sin(a) * 3.5 * sp - L.dz * 2, 2.4, 0.9, r * 1.25, this.dust, 0.36 * Math.min(1, sp + 0.2));
            }
          }
          if (i && prev * h < 0 && Math.abs(h) + Math.abs(prev) > r * 0.35 && pw < 0.6 * r) {
            // The body is passing through the ground here: keep the hole open and pouring.
            const t = prev / (prev - h), hx = lerp(v.pos[i * 3 - 3], x, t), hz = lerp(v.pos[i * 3 - 1], z, t);
            deform.stamp(BRUSH.CRATER, hx, hz, r * 2.5, (hx * 3.1) % 6.28, 0.85, 0, 1, 0.9);
            let hole = holes.find((q) => Math.hypot(q.x - hx, q.z - hz) < r * 2.6);
            if (!hole) {
              holes.push((hole = { x: hx, z: hz, t: 0 }));
              if (i > 2 && L.v > 2) this.burst(hx, hz, r * 1.15, 0.3 * sp, i % 3 === 0);
            }
            hole.x = hx;
            hole.z = hz;
            hole.t = 0;
            if (acc > 1 && L.v > 1) {
              acc -= 1;
              const a = R() * 6.28, up = h > prev ? 1 : 0.6;
              this.emit(P.DUST, hx + Math.cos(a) * r * 1.2, g + 0.2, hz + Math.sin(a) * r * 1.2, Math.cos(a) * 4, (2 + 4 * R()) * up * sp, Math.sin(a) * 4, 2.8, 1.2, r * 1.6, this.dust, 0.5);
              if (R() < 0.6) this.emit(P.SAND, hx + Math.cos(a) * r, g + 0.3, hz + Math.sin(a) * r, Math.cos(a) * 3, 5 + 6 * R(), Math.sin(a) * 3, 1, 0.1, 0.22, this.dust, 0.8);
              if (R() < 0.22) this.rock(hx + Math.cos(a) * r, g + 0.4, hz + Math.sin(a) * r, Math.cos(a) * 4, 3 + 5 * R(), Math.sin(a) * 4, 0.1 + 0.25 * R(), this.soil);
            }
          }
        }
        prev = h;
        pw = wet;
      }
      this.emitAcc.set(L.id, Math.min(acc, 14));
      for (let i = holes.length - 1; i >= 0; i--) if ((holes[i].t += dt) > 3) holes.splice(i, 1);
      // Shallow tunnelling heaves the surface into a travelling ridge.
      const g = lv.height(L.x, L.z), deep = g - L.y;
      if (deep > 0.8 * L.r && deep < 11 && L.v > 4 && lv.water < g) {
        const k = 1 - deep / 11;
        deform.stamp(BRUSH.TRENCH, L.x, L.z, L.r * 1.9, 0, 0, 0, 0.5 + 0.4 * k, 0.35 + 0.65 * k);
        if (R() < dt * 9 * k) this.cracks.push({ x: L.x + spread(1.5), z: L.z + spread(1.5), r: L.r * (1.6 + R()), rot: R() * 6.28, cell: Math.floor(R() * 4), t: 0, k: 0.75 });
        if (R() < dt * 26 * k) this.emit(P.DUST, L.x + spread(2.5), g + 0.2, L.z + spread(2.5), spread(1.5), 1.5 + R(), spread(1.5), 2, 0.6, 2.2, this.dust, 0.38);
      }
      if (L.draw > 0.05) {
        // Everything loose streams into the mouth, spiralling as it goes.
        const span = 34 + 4 * L.r, yaw = Math.atan2(L.dx, L.dz) + clamp(L.lookYaw, -0.6, 0.6), n = dt * 230 * L.draw;
        const mx = v.head.x + Math.sin(yaw) * L.r * 1.2, my = v.head.y, mz = v.head.z + Math.cos(yaw) * L.r * 1.2;
        for (let q = 0; q < n || R() < n - q; q++) {
          const a = yaw + spread(0.72), d = span * (0.25 + 0.72 * Math.sqrt(R())), x = mx + Math.sin(a) * d, z = mz + Math.cos(a) * d, gy = Math.max(lv.height(x, z), lv.water), y = gy + 0.4 + 5 * R() * R();
          const life = d / (30 + 16 * R()), sw = 5 * (R() - 0.5), wet = lv.water > lv.height(x, z);
          this.emit(P.DRAW, x, y, z, (mx - x) / life + Math.cos(a) * sw, (my - y) / life, (mz - z) / life - Math.sin(a) * sw, life, 1.8 + 2 * R(), 0.5, wet ? this.spray : this.dust, 0.6, 1.2);
          if (q % 2 === 0) this.emit(P.STREAK, x, y + 2 * R(), z, (mx - x) / life + Math.cos(a) * sw, (my - y - 1) / life, (mz - z) / life - Math.sin(a) * sw, life, 0.09, 0.05, this.white, 0.55);
          if (q % 5 === 0) this.rock(x, gy + 0.6, z, ((mx - x) / life) * 0.8, 5 + 3 * R(), ((mz - z) / life) * 0.8, 0.08 + 0.26 * R() ** 2, this.soil);
        }
        if (R() < dt * 6) this.cracks.push({ x: mx + Math.sin(yaw) * 5, z: mz + Math.cos(yaw) * 5, r: 5, rot: R() * 6, cell: Math.floor(R() * 4), t: 0, k: 0.4 });
        this.shake = Math.max(this.shake, 0.22 * L.draw * clamp(1 - Math.hypot(mx - cam.x, mz - cam.z) / 60, 0, 1));
      }
      if (L.shroud > 0) for (let q = 0; q < 2; q++) {
        const i = Math.floor(R() * c);
        this.emit(P.SMOKE, v.pos[i * 3], v.pos[i * 3 + 1] + 1, v.pos[i * 3 + 2], spread(5), 1 + 2 * R(), spread(5), 5, 2, 7, this.dust, 0.6);
      }
      if (L.stun > 0 && R() < dt * 30) this.emit(P.SPARK, v.head.x + spread(2), v.head.y + spread(2), v.head.z + spread(2), spread(6), 5 * R(), spread(6), 0.5, 0.05, 0.02, this.white, 1);
    });
  }

  cars(racers: Racer[], lvl: number, dt: number) {
    const { lv } = this;
    for (const r of racers) {
      if (r.lvl !== lvl || r.gone) continue;
      const s = Math.sin(r.yaw), c = Math.cos(r.yaw), v = Math.abs(r.v);
      if (v > 5 && !r.air && r.hover < 0.5 && R() < dt * (6 + v * 0.7)) {
        const q = R() < 0.5 ? 1 : -1, wet = lv.depth(r.x, r.z) > 0.1;
        this.emit(wet ? P.SPRAY : P.DUST, r.x - s * 1.4 + c * q, r.y + 0.2, r.z - c * 1.4 - s * q, -r.vx * 0.12 + spread(1), 0.8 + R(), -r.vz * 0.12 + spread(1), wet ? 0.7 : 2.2, 0.5, wet ? 0.4 : 2.6, wet ? this.spray : this.dust, wet ? 0.6 : 0.17);
      }
      if (r.hover > 0.5 && R() < dt * 40) {
        const a = R() * 6.28;
        this.emit(P.SPRAY, r.x + Math.cos(a) * 1.6, r.y - 0.3, r.z + Math.sin(a) * 1.6, Math.cos(a) * 6, 1.5 * R(), Math.sin(a) * 6, 0.6, 0.08, 0.3, this.spray, 0.5);
        this.deform.stamp(BRUSH.FOAM, r.x, r.z, 2.6, 0, 0, 0, 0.45, 0);
      }
      if ((r.has('boost')?.on ?? 0) > 0) for (const q of [-0.24, 0.24]) this.emit(P.SPARK, r.x - s * 2.2 + c * q, r.y + 1.15, r.z - c * 2.2 - s * q, -s * 9 + spread(1), 0.6 + spread(0.5), -c * 9 + spread(1), 0.28, 0.24, 0.08, this.hot, 1);
      if (r.hull < 45 && R() < dt * 9) this.emit(P.SMOKE, r.x, r.y + 1.3, r.z, spread(0.5), 1.5, spread(0.5), 2.2, 0.4, 2, this.soot, 0.5);
      if (r.winch && R() < dt * 30) this.emit(P.SPARK, r.winch.x, r.winch.y, r.winch.z, spread(3), 3 * R(), spread(3), 0.35, 0.04, 0.02, this.hot, 0.7);
    }
  }

  update(dt: number, t: number) {
    this.t = t;
    this.uniforms.uT.value = t;
    this.shake = Math.max(0, this.shake - dt * 1.5);
    const { lv } = this;
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const c = this.cracks[i];
      c.t += dt;
      const q = clamp(c.t / 0.75, 0, 1), y = lv.water > lv.height(c.x, c.z);
      if (!y) this.deform.stamp(BRUSH.CRACK, c.x, c.z, c.r, c.rot, 0, c.k, 0.5 * c.k, 0, c.cell, 0.15 + 1.05 * (1 - (1 - q) ** 2));
      if (q >= 1) this.cracks.splice(i, 1);
    }
    const o = this.o, d = this.rk;
    let n = 0;
    for (let i = 0; i < ROCKS; i++) {
      const q = i * 12;
      let s = 0;
      if (this.rl[i] > 0) {
        this.rl[i] -= dt;
        const g = lv.height(d[q], d[q + 2]) + d[q + 11] * 0.45;
        if (d[q + 1] > g + 0.02 || d[q + 4] > 0.1) {
          d[q + 4] -= 20 * dt;
          d[q] += d[q + 3] * dt;
          d[q + 1] += d[q + 4] * dt;
          d[q + 2] += d[q + 5] * dt;
          d[q + 9] += d[q + 10] * dt;
          if (d[q + 1] < g) {
            d[q + 1] = g;
            const hit = -d[q + 4];
            d[q + 4] = hit > 2.5 ? hit * 0.3 : 0;
            d[q + 3] *= 0.6;
            d[q + 5] *= 0.6;
            d[q + 10] *= 0.5;
          }
        }
        s = d[q + 11] * Math.min(1, this.rl[i]);
        n = i + 1;
      }
      o.position.set(d[q], d[q + 1], d[q + 2]);
      o.quaternion.setFromAxisAngle(AX.set(d[q + 6], d[q + 7], d[q + 8]), d[q + 9]);
      o.scale.setScalar(s);
      o.updateMatrix();
      this.rocks.setMatrixAt(i, o.matrix);
    }
    this.rocks.count = n;
    this.rocks.instanceMatrix.needsUpdate = n > 0;
    for (let i = this.sl.length - 1; i >= 0; i--) if ((this.sl[i].t += dt) > this.sl[i].life) this.sl.splice(i, 1);
    this.sl.forEach((s, i) => {
      const u = clamp(s.t / 0.34, 0, 1), k = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, sink = clamp((s.t - s.life + 4) / 4, 0, 1);
      o.position.set(s.x, lv.height(s.x, s.z) + s.s * (0.32 * k - 0.4) - sink * s.s * 1.3, s.z);
      // Hinge about the tangent, so the inner edge of each slab lifts.
      o.quaternion.setFromAxisAngle(AX.set(-Math.sin(s.a), 0, Math.cos(s.a)), -s.tilt * k).multiply(Q0.setFromAxisAngle(UP, s.w * 6.28));
      o.scale.set(s.s * (1 + 0.3 * s.w), s.s * 0.85, s.s);
      o.updateMatrix();
      this.slabs.setMatrixAt(i, o.matrix);
      this.slabs.setColorAt(i, this.tint.set(lv.biome.id === 'city' ? 0x57524c : lv.biome.ground.a).multiplyScalar(0.85 + 0.3 * s.w));
    });
    this.slabs.count = this.sl.length;
    this.slabs.instanceMatrix.needsUpdate = true;
    if (this.slabs.instanceColor) this.slabs.instanceColor.needsUpdate = true;

    if (this.hi > this.lo) {
      for (const a of this.at) {
        a.clearUpdateRanges();
        if (!this.wrapped) a.addUpdateRange(this.lo * 4, (this.hi - this.lo) * 4);
        a.needsUpdate = true;
      }
      this.lo = CAP;
      this.hi = 0;
      this.wrapped = false;
    }
  }
}
const AX = new T.Vector3(), UP = new T.Vector3(0, 1, 0), Q0 = new T.Quaternion();
