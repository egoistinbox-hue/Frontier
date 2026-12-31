import * as T from 'three';
import { Kit, SLOT, BIND, cbox, lathe, torus, tube, sphere, spike, loft, type V3 } from './kit';
import { beam } from './bodies';
import { CARS, ROW, rig, rigDepth, rigMaterial, rigUniforms } from './rig';
import type { Level, Portal } from '../sim/level';
import type { Racer } from '../sim/racer';
import { type ModId, type TyreId } from '../sim/biomes';
import { clamp } from '../sim/rng';

// Cars, pickups and portals share the leviathans' kit and material. Tyres and modules are separate
// parts, so what a car has fitted is always visible on it.

const { A, B, STEEL, DARK, CHROME, TOOTH, ACCENT, GLOW, CABLE, GLASS } = SLOT;
const PI = Math.PI, TAU = PI * 2;
const WHEELS: V3[] = [[1.02, 0.58, 1.38], [-1.02, 0.58, 1.38], [1.05, 0.58, -1.32], [-1.05, 0.58, -1.32]];

function chassis(k: Kit) {
  k.bone(0);
  k.style(STEEL).add(cbox(1.25, 0.16, 3.5, 0.04), 0.4);
  k.move(0, 0.52, 0, 0, 0, 0, () => k.style(DARK).add(cbox(1.1, 0.22, 3.2, 0.05)));
  k.style(A).add(beam([[-1.98, 0.92, 0.52, 0.17], [-1.6, 0.96, 0.7, 0.27], [-0.7, 0.93, 0.76, 0.31], [0.45, 0.9, 0.74, 0.28], [1.25, 0.84, 0.6, 0.2], [1.95, 0.72, 0.42, 0.11]], 0.38), 0.45);
  k.style(B).add(beam([[0.55, 1.14, 0.42, 0.05], [1.2, 1.04, 0.36, 0.045], [1.75, 0.86, 0.22, 0.03]]), 0.4);
  k.style(GLASS, 1, 0).add(beam([[-1.0, 1.3, 0.5, 0.16], [-0.62, 1.44, 0.56, 0.24], [0.12, 1.42, 0.54, 0.22], [0.74, 1.16, 0.46, 0.06]], 0.42), 0.5);
  k.style(A).add(beam([[-1.02, 1.62, 0.36, 0.035], [-0.6, 1.69, 0.42, 0.04], [0.05, 1.66, 0.38, 0.035]]), 0.4);
  k.mirror((s) => {
    // Roll cage, sills, arches.
    k.style(STEEL).add(tube([[s * 0.7, 1.1, 0.9], [s * 0.6, 1.62, 0.18], [s * 0.6, 1.7, -0.7], [s * 0.66, 1.12, -1.6]], 0.045, 8));
    k.move(s * 0.86, 0.62, 0.02, 0, 0, 0, () => k.style(B).add(cbox(0.22, 0.2, 1.5, 0.05)));
    for (const z of [1.38, -1.32]) {
      const rings: V3[][] = [];
      for (let i = 0; i <= 6; i++) {
        const a = 0.25 + (i / 6) * (PI - 0.5), c = Math.cos(a), n = Math.sin(a);
        rings.push(([[0.78, 0.7], [1.3, 0.7], [1.3, 0.77], [0.78, 0.79]] as const).map(([x, r]): V3 => [s * x, 0.58 + n * r, z + c * r]));
      }
      k.style(z > 0 ? A : B).add(loft(rings, true, (_, j) => (j === 1 || j === 2 ? 0.8 : 0)), 0.6);
    }
    k.move(s * 0.4, 0.8, 1.95, 0, 0, 0, () => (k.style(STEEL).add(cbox(0.26, 0.17, 0.14, 0.03)), k.style(GLOW, 1, 0).move(0, 0, 0.06, 0, 0, 0, () => k.add(cbox(0.2, 0.1, 0.05, 0.02)))));
    k.move(s * 0.45, 0.98, -1.98, 0, 0, 0, () => k.style(GLOW, 0.35, 0).add(cbox(0.22, 0.07, 0.04, 0.01)));
    k.style(ACCENT).add(tube([[s * 0.34, 0.6, -1.5], [s * 0.36, 0.66, -1.95], [s * 0.36, 0.74, -2.12]], 0.07, 10));
    k.move(s * 0.55, 1.24, -1.42, 0, 0, 0, () => k.style(s > 0 ? B : ACCENT).add(cbox(0.26, 0.34, 0.42, 0.04)));
  });
  k.style(STEEL).add(tube([[-0.62, 0.6, 2.0], [-0.5, 0.62, 2.2], [0.5, 0.62, 2.2], [0.62, 0.6, 2.0]], 0.055, 8));
  k.style(DARK).add(tube([[-0.5, 1.2, -1.75], [-0.54, 2.35, -1.95]], 0.012, 4));
  // Suspension rams run from the body to whichever way the wheel has moved.
  WHEELS.forEach(([x, , z], i) => {
    const s = Math.sign(x);
    k.bone(0, i + 1).style(STEEL).ram([s * 0.5, 1.02, z], [-s * 0.24, 0.06, 0], 0.055, 0.6, CHROME, ACCENT);
    k.ram([s * 0.42, 0.56, z + 0.22], [-s * 0.2, -0.04, 0], 0.04, 0.55, STEEL, DARK);
  });
  k.bone(5);
  k.style(STEEL).add(lathe([[0.001, 0], [0.09, 0.01], [0.07, 0.1], [0.05, 0.14]], 10));
  k.move(0, 0.2, 0, -PI / 2 + 0.5, 0, 0, () => (k.style(B).add(lathe([[0.001, 0], [0.12, 0.015], [0.2, 0.07], [0.21, 0.085], [0.12, 0.03], [0.001, 0.015]], 16)), k.style(GLOW, 0.8, 0).move(0, 0, 0.1, 0, 0, 0, () => k.add(sphere(0.03, 8, 5)))));
}

const wheel = (type: TyreId) => (k: Kit) => {
  k.bone(0);
  k.move(0, 0, 0, 0, PI / 2, 0, () => {
    const R = type === 'crawler' ? 0.64 : type === 'slick' ? 0.54 : 0.57, w = type === 'slick' ? 0.27 : type === 'crawler' ? 0.25 : 0.21, soft = type === 'crawler' ? 0.1 : 0.05;
    k.style(DARK, 1.6).add(lathe([[0.3, -w], [R - soft, -w], [R - 0.01, -w * 0.72], [R, 0], [R - 0.01, w * 0.72], [R - soft, w], [0.3, w]], 26), 0.7);
    k.style(type === 'slick' ? ACCENT : B).add(lathe([[0.36, w + 0.004], [0.4, w + 0.008], [0.4, w + 0.002]], 24));
    k.style(STEEL).add(lathe([[0.001, 0.05], [0.09, 0.09], [0.11, 0.06], [0.24, 0.03], [0.31, 0.12], [0.33, 0.14], [0.33, -0.14], [0.31, -0.12], [0.24, -0.03], [0.11, -0.06], [0.09, -0.09], [0.001, -0.05]], 20), 0.5);
    for (let i = 0; i < 5; i++) k.radial((i / 5) * TAU, 0.2, 0, () => k.style(CHROME).add(cbox(0.05, 0.2, 0.18, 0.012)));
    const lug = (n: number, f: (i: number, s: number) => void) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.radial((i / n) * TAU + (s > 0 ? PI / n : 0), R, s * w * 0.48, () => f(i, s)); };
    if (type === 'all') lug(15, (_, s) => k.style(DARK, 2).move(0, 0.01, 0, 0, s * 0.35, 0, () => k.add(cbox(0.1, 0.06, w * 0.8, 0.014))));
    if (type === 'mud') lug(11, (_, s) => k.style(DARK, 2).move(0, 0.03, 0, 0, s * 0.75, 0, () => k.add(cbox(0.09, 0.12, w * 1.15, 0.02))));
    if (type === 'crawler') lug(12, (_, s) => k.style(DARK, 2).move(0, 0.0, s * 0.03, s * 0.3, 0, 0, () => k.add(cbox(0.17, 0.09, w * 0.75, 0.03))));
    if (type === 'studded') (lug(14, () => k.style(DARK, 2).add(cbox(0.13, 0.05, w * 0.75, 0.012))), lug(14, () => k.style(CHROME).move(0, 0.01, 0, 0, 0, 0, () => k.add(spike(0.08, 0.022, 0, 5, 1, 2)))));
    if (type === 'paddle') for (let i = 0; i < 9; i++) k.radial((i / 9) * TAU, R, 0, () => k.style(B, 1.4).move(0, 0.03, 0, 0, 0, 0.25, () => k.add(cbox(0.035, 0.17, w * 1.7, 0.012))));
  });
};

const MODULES: Partial<Record<ModId, (k: Kit) => void>> = {
  winch(k) {
    k.move(0, 0.82, 2.16, 0, PI / 2, 0, () => (k.style(CABLE).add(lathe([[0.1, -0.26], [0.13, -0.24], [0.13, 0.24], [0.1, 0.26]], 14)), k.style(ACCENT).add(lathe([[0.001, -0.3], [0.17, -0.3], [0.17, -0.26], [0.001, -0.26]], 14)), k.add(lathe([[0.001, 0.26], [0.17, 0.26], [0.17, 0.3], [0.001, 0.3]], 14))));
    k.move(0, 0.82, 2.32, 0, 0, 0, () => k.style(STEEL).add(cbox(0.44, 0.24, 0.06, 0.02)));
    k.move(0, 0.8, 2.42, 0, 0, 0, () => k.style(CHROME).add(torus(0.06, 0.02, 12, 6)));
  },
  fans(k) {
    // The original demo's twin counter-rotating axial fans, now a fit-anywhere lift kit.
    k.mirror((s) => k.move(s * 0.8, 1.32, -1.85, 0, 0, 0, () => {
      k.style(DARK).add(lathe([[0.5, 0.26], [0.53, 0.2], [0.49, -0.26], [0.44, -0.26], [0.47, 0.2]], 24), 0.5);
      k.move(0, 0, -0.27, 0, 0, 0, () => k.style(ACCENT).add(torus(0.47, 0.055, 26, 8)));
      k.bound(BIND.SPIN, s * 16, [0, 0, -0.2], [0, 0, 1], () => {
        for (let j = 0; j < 9; j++) k.radial((j / 9) * TAU, 0.25, -0.2, () => k.style(CHROME).move(0, 0, 0, 0, s * 0.58, 0, () => k.add(cbox(0.1, 0.34, 0.035, 0.008))));
        k.style(STEEL).move(0, 0, -0.2, 0, 0, 0, () => k.add(sphere(0.12, 12, 8, 1.2)));
      });
      k.style(STEEL).add(tube([[-s * 0.45, -0.1, 0], [-s * 0.7, -0.35, 0.2]], 0.045, 7));
    }));
  },
  boost(k) {
    k.mirror((s) => k.move(s * 0.24, 1.18, -1.95, 0, 0, 0, () => (k.style(STEEL).add(lathe([[0.1, 0.5], [0.15, 0.4], [0.15, 0.0], [0.1, -0.08], [0.17, -0.32], [0.14, -0.32], [0.05, -0.1]], 16), 0.5), k.style(GLOW, 0.7, 0).move(0, 0, -0.12, 0, 0, 0, () => k.add(lathe([[0.001, 0], [0.07, -0.01]], 10))))));
  },
  decoy(k) {
    for (let i = 0; i < 4; i++) k.move(-0.82 + (i % 2) * 0.17, 1.12 + (i >> 1) * 0.17, -0.95, -0.5, 0, 0, () => (k.style(B).add(lathe([[0.075, -0.24], [0.08, 0.24], [0.06, 0.25], [0.055, 0]], 10)), k.style(ACCENT).move(0, 0, 0.18, 0, 0, 0, () => k.add(sphere(0.055, 8, 6)))));
  },
  smoke(k) {
    for (let i = 0; i < 3; i++) k.move(-0.26 + i * 0.26, 1.24, -1.72, -PI / 2, 0, 0, () => (k.style(ACCENT).add(lathe([[0.001, -0.02], [0.1, 0], [0.1, 0.3], [0.05, 0.36], [0.001, 0.36]], 12)), k.style(DARK).move(0, 0, 0.18, 0, 0, 0, () => k.add(torus(0.1, 0.02, 12, 5)))));
  },
  cloak(k) {
    for (const [x, z, r] of [[0.3, 1.0, 0.1], [-0.3, 1.0, -0.1], [0.62, -0.5, 1.2], [-0.62, -0.5, -1.2]]) k.move(x, z > 0 ? 1.18 : 1.36, z, 0.15 * Math.sign(z), 0, -r, () => (k.style(GLASS).add(cbox(0.42, 0.04, 0.5, 0.015)), k.style(GLOW, 0.3, 0).move(0, 0.022, 0, 0, 0, 0, () => k.add(cbox(0.34, 0.012, 0.03, 0.004)))));
  },
  flare(k) {
    k.move(0, 1.86, -0.05, -0.12, 0, 0, () => (k.style(STEEL).add(lathe([[0.08, -0.2], [0.2, -0.1], [0.23, 0.08], [0.2, 0.1], [0.17, 0.05]], 18)), k.style(GLOW, 1, 0).add(sphere(0.17, 14, 5, 0.4, 0, 1))));
  },
  armour(k) {
    k.mirror((s) => (k.move(s * 0.99, 0.86, 0.02, 0, 0, -s * 0.12, () => k.style(STEEL).add(cbox(0.07, 0.42, 1.55, 0.03))), k.move(s * 0.4, 0.62, 2.34, 0, 0, 0, () => k.style(STEEL).add(cbox(0.5, 0.42, 0.07, 0.03)))));
    for (let i = 0; i < 6; i++) k.move(i < 4 ? (i < 2 ? 1 : -1) * 1.02 : (i === 4 ? 0.36 : -0.36), i < 4 ? 0.92 : 0.7, i < 4 ? (i % 2 ? 0.4 : -0.4) : 2.36, i < 4 ? 0 : PI / 2, 0, i < 2 ? -PI / 2 : i < 4 ? PI / 2 : 0, () => k.style(TOOTH).add(spike(0.3, 0.07, 0, 6, 1, 3)));
  },
  deepsonar(k) {
    k.move(0, 1.72, -0.95, -0.7, 0, 0, () => (k.style(B).add(lathe([[0.001, 0], [0.25, 0.03], [0.42, 0.14], [0.44, 0.17], [0.25, 0.06], [0.001, 0.03]], 22)), k.style(STEEL).add(lathe([[0.02, 0], [0.02, 0.22]], 6)), k.style(GLOW, 0.8, 0).move(0, 0, 0.24, 0, 0, 0, () => k.add(sphere(0.045, 8, 6)))));
  },
};

const PICKUPS: Record<string, (k: Kit) => void> = {
  core(k) {
    k.style(GLOW, 1, 0).add(loft([-0.55, 0, 0.55].map((z, i) => Array.from({ length: 6 }, (_, j): V3 => [Math.cos((j / 6) * TAU) * (i === 1 ? 0.36 : 0.02), Math.sin((j / 6) * TAU) * (i === 1 ? 0.36 : 0.02), z]))), 0.2);
    for (const r of [0, PI / 2]) k.move(0, 0, 0, PI / 2, r, 0, () => k.style(STEEL).add(torus(0.62, 0.055, 26, 6)));
    k.style(ACCENT).add(torus(0.62, 0.06, 26, 6));
  },
  tyre: (k) => wheel('mud')(k),
  mod(k) {
    k.style(A).add(cbox(0.95, 0.75, 0.75, 0.08), 0.4);
    k.style(STEEL);
    for (const s of [-1, 1]) k.move(s * 0.3, 0, 0, 0, 0, 0, () => k.add(cbox(0.09, 0.82, 0.82, 0.03)));
    k.style(GLOW, 1, 0).add(cbox(0.34, 0.1, 0.8, 0.02));
  },
  repair(k) {
    k.style(A).add(cbox(0.8, 0.8, 0.5, 0.1), 0.4);
    k.style(GLOW, 1, 0).add(cbox(0.5, 0.15, 0.56, 0.02));
    k.add(cbox(0.15, 0.5, 0.56, 0.02));
  },
  decoy(k) {
    k.style(ACCENT).add(sphere(0.28, 14, 9));
    k.style(GLOW, 1, 0).add(torus(0.29, 0.03, 18, 5));
  },
};

export const PORTAL_R = 4.7, PORTAL_Y = 5.5;
function portalFrame(k: Kit) {
  k.bone(0);
  k.move(0, PORTAL_Y, 0, 0, 0, 0, () => {
    const R = PORTAL_R;
    k.style(A).add(lathe([[R, -0.32], [R + 0.28, -0.42], [R + 0.72, -0.34], [R + 0.84, -0.14], [R + 0.84, 0.14], [R + 0.72, 0.34], [R + 0.28, 0.42], [R, 0.32], [R, -0.32]], 72), 0.5);
    for (let i = 0; i < 16; i++) k.radial((i / 16) * TAU, R + 0.7, 0, () => (k.style(i % 2 ? STEEL : B).add(cbox(0.95, 0.46, 1.02, 0.09)), k.style(DARK).add(cbox(0.5, 0.52, 0.5, 0.05))));
    // Dialling ring.
    k.bound(BIND.SPIN, 0.5, [0, 0, 0], [0, 0, 1], () => {
      k.style(STEEL).add(torus(R + 0.05, 0.11, 72, 7));
      for (let i = 0; i < 24; i++) k.radial((i / 24) * TAU, R - 0.05, 0, () => k.style(i % 3 ? GLOW : ACCENT, 0.8, 0.5).add(cbox(0.13, 0.24, 0.66, 0.03)));
    });
  });
  k.mirror((s) => {
    k.style(STEEL).add(beam([[-0.8, 1.0, 0.5, 1.6], [0, 1.2, 0.62, 1.9], [0.8, 1.0, 0.5, 1.6]].map(([z, y, w, h]) => [z, y, w, h])), 0.4);
    k.move(s * 4.4, 0.9, 0, 0, 0, s * 0.6, () => k.style(B).add(cbox(1.1, 3.4, 1.7, 0.2)));
    k.bone(0).style(STEEL).ram([s * 5.6, 0.3, 0.9], [s * 4.6, 3.6, 0.3], 0.16, 3.4);
  });
  k.move(0, 0.1, 0, 0, 0, 0, () => k.style(DARK).add(cbox(9.6, 0.4, 3.2, 0.12)));
}

const CAP = CARS * 4;
class Part {
  mesh: T.Mesh;
  n = 0;
  tris: number;
  private g = new T.InstancedBufferGeometry();
  private a = new T.InstancedBufferAttribute(new Float32Array(CAP * 2), 2);
  constructor(build: (k: Kit) => void, mat: T.Material = rigMaterial, lod = 0) {
    const k = new Kit(lod);
    k.bone(0);
    build(k);
    const s = k.build();
    this.g.index = s.index;
    for (const q in s.attributes) this.g.setAttribute(q, s.attributes[q]);
    this.g.setAttribute('aInst', this.a);
    this.mesh = new T.Mesh(this.g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = mat === rigMaterial;
    this.mesh.customDepthMaterial = rigDepth;
    this.tris = s.index!.count / 3;
  }
  add(b: number, row: number) {
    if (this.n < CAP) (this.a.array as Float32Array).set([b, row], this.n++ * 2);
  }
  flush() {
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.a.needsUpdate = true;
  }
}

/** A window onto the destination: its sky, its ground, its light. */
const discMaterial = () => new T.ShaderMaterial({
  side: T.DoubleSide, transparent: true, depthWrite: false,
  uniforms: { uTop: { value: new T.Color() }, uMid: { value: new T.Color() }, uLow: { value: new T.Color() }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uGlow: { value: new T.Color() }, uT: rigUniforms.uClock, uSeed: { value: 0 } },
  vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vW; uniform vec3 uTop, uMid, uLow, uA, uB, uGlow; uniform float uT, uSeed;
    float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 91.7 + uSeed) * 4375.5), fract(sin((i + 1.) * 91.7 + uSeed) * 4375.5), f); }
    void main() {
      float r = length(vP) / ${PORTAL_R.toFixed(2)}, a = atan(vP.y, vP.x); if (r > 1.) discard;
      vec3 d = normalize(vW - cameraPosition);
      float sw = sin(a * 3. + r * 9. - uT * 1.6) * .5 + .5, sw2 = sin(a * 5. - r * 14. + uT * 2.3) * .5 + .5;
      d.y += (sw - .5) * .1 * r * r; float az = atan(d.x, d.z) * 3. + (sw2 - .5) * .3 * r;
      float ridge = -.02 + .16 * n1(az * 1.4) + .06 * n1(az * 5.), near = -.12 + .1 * n1(az * 2.3 + 40.);
      vec3 c = mix(uLow, uMid, smoothstep(0., .22, d.y)); c = mix(c, uTop, smoothstep(.15, .7, d.y));
      c = mix(c, mix(uB, uLow, .45), smoothstep(.006, -.006, d.y - ridge)); c = mix(c, uA * (.55 + .5 * n1(az * 9. + d.y * 60.)), smoothstep(.006, -.006, d.y - near));
      float rim = smoothstep(.62, 1., r), arc = pow(sw * sw2, 3.) * smoothstep(.25, 1., r);
      c = c * (1. - rim * .6) + uGlow * (rim * rim * 1.9 + arc * .9 + .04);
      gl_FragColor = vec4(c, .96);
    }`,
});
export const PORTAL_HUE: Record<string, number> = { dunes: 0xffb04a, canyon: 0xff7a3c, forest: 0x7ddb5a, swamp: 0xc8d84a, city: 0x6aa8ff, glacier: 0xa8ecff, ashlands: 0xff4424, coast: 0x2fd8c8, finish: 0xfff0c0 };

const E = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), V = new T.Vector3(), CQ = new T.Quaternion(), C = new T.Color(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);

export class Garage {
  group = new T.Group();
  tris = 0;
  private body = new Part(chassis);
  private tyres = {} as Record<TyreId, Part>;
  private mods = {} as Record<ModId, Part>;
  private pick = {} as Record<string, Part>;
  private gate = new Part(portalFrame);
  private discs: T.Mesh[] = [];
  private cables: T.InstancedMesh;
  private parts: Part[];
  private o = new T.Object3D();
  private clock = 0;

  constructor() {
    for (const t of ['all', 'slick', 'paddle', 'mud', 'crawler', 'studded'] as TyreId[]) this.tyres[t] = new Part(wheel(t));
    for (const m in MODULES) this.mods[m as ModId] = new Part(MODULES[m as ModId]!);
    for (const p in PICKUPS) this.pick[p] = new Part(PICKUPS[p]);
    this.parts = [this.body, ...Object.values(this.tyres), ...Object.values(this.mods), ...Object.values(this.pick), this.gate];
    for (const p of this.parts) this.group.add(p.mesh);
    this.cables = new T.InstancedMesh(new T.CylinderGeometry(0.06, 0.06, 1, 6).translate(0, 0.5, 0).rotateX(PI / 2), new T.MeshStandardMaterial({ color: 0xe8d6b0, emissive: 0x5a4526, metalness: 0.3, roughness: 0.5 }), 8);
    this.cables.frustumCulled = false;
    this.group.add(this.cables);
    for (let i = 0; i < 7; i++) {
      const d = new T.Mesh(new T.CircleGeometry(PORTAL_R, 64), discMaterial());
      d.visible = false;
      d.renderOrder = 4;
      this.discs.push(d);
      this.group.add(d);
    }
    const paint = (row: number, a: number, b: number, s: number, c: number, g: number, k: number) => [a, b, s, c, g].forEach((h, i) => (C.set(h), rig.global(row, 3 + i, C.r, C.g, C.b, k)));
    paint(ROW.ITEM, 0x35302c, 0x8a4a26, 0x55504a, 0xc99a56, 0xff8a1e, 3.2);
    paint(ROW.ITEM + 1, 0x35302c, 0x7a7468, 0x6a655c, 0xc99a56, 0xffd9a0, 1);
    paint(ROW.ITEM + 2, 0x6f6a5c, 0x2f3b40, 0x4a4844, 0xc99a56, 0x59c8ff, 2.4);
    paint(ROW.ITEM + 3, 0xd8d2c4, 0x3a3a38, 0x4a4844, 0xc99a56, 0x4be06a, 2.2);
    for (let i = 0; i < 4; i++) rig.global(ROW.ITEM + i, 1, 0, 0, 0.6, 0);
  }

  /** Rows are handed to whoever is in the level on screen. */
  private slots = new Map<number, number>();
  private free = Array.from({ length: CARS }, (_, i) => i);
  private painted = new Map<number, number>();
  private slot(r: Racer): number {
    let s = this.slots.get(r.id);
    if (s === undefined) {
      s = this.free.pop();
      if (s === undefined) return -1;
      this.slots.set(r.id, s);
    }
    if (this.painted.get(s) !== r.color) (this.painted.set(s, r.color), this.paint(r, ROW.RACER + s));
    return s;
  }

  private paint(r: Racer, row: number) {
    const dark = new T.Color(r.color).multiplyScalar(0.16).lerp(new T.Color(0x24221f), 0.6);
    C.set(r.color);
    rig.global(row, 3, C.r, C.g, C.b, 1);
    rig.global(row, 4, dark.r, dark.g, dark.b, 1);
    C.set(0x5a5752);
    rig.global(row, 5, C.r, C.g, C.b, 1);
    C.set(0x9c8c6c);
    rig.global(row, 6, C.r, C.g, C.b, 1);
    C.set(0xffe2b0);
    rig.global(row, 7, C.r, C.g, C.b, 3);
  }

  /** Set up portals for a level. */
  open(lv: Level, all: Level[]) {
    this.discs.forEach((d, i) => {
      const p: Portal | undefined = lv.portals[i];
      d.visible = !!p;
      if (!p) return;
      const to = p.to < 0 ? null : all[p.to].biome, u = (d.material as T.ShaderMaterial).uniforms, s = to?.sky ?? { top: 0xffffff, mid: 0xfff2d0, low: 0xffe0a0 }, g = to?.ground ?? { a: 0xffffff, cliff: 0xffe8b8 };
      u.uTop.value.set(s.top); u.uMid.value.set(s.mid); u.uLow.value.set(s.low); u.uA.value.set(g.a); u.uB.value.set(g.cliff); u.uGlow.value.set(PORTAL_HUE[to?.id ?? 'finish']); u.uSeed.value = p.to * 7.3 + 2;
      d.position.set(p.x, p.y + PORTAL_Y, p.z);
      d.rotation.y = p.yaw;
      Q.setFromAxisAngle(Y, p.yaw);
      const row = ROW.PORTAL + i;
      rig.bone(row, 0, p.x, p.y, p.z, 1, Q, 0, 0, 0);
      const set = (k: number, h: number, w: number) => (C.set(h), rig.global(row, k, C.r, C.g, C.b, w));
      set(3, 0x3c3a38, 1); set(4, p.kind === 'finish' ? 0xd8cdb0 : p.kind === 'shortcut' ? 0x8a4a26 : 0x57534c, 1); set(5, 0x4a4845, 1); set(6, 0xb08a55, 1); set(7, PORTAL_HUE[to?.id ?? 'finish'], 3);
    });
  }

  update(lv: Level, racers: Racer[], t: number, dt: number) {
    for (const p of this.parts) p.n = 0;
    this.clock += dt;
    let cable = 0;
    const here = new Set(racers.map((r) => r.id));
    for (const [id, s] of this.slots) if (!here.has(id)) (this.slots.delete(id), this.free.push(s));
    for (const r of racers) {
      if (r.lvl !== lv.idx || r.state === 'done' || r.state === 'out' || r.state === 'dead') continue;
      const slot = this.slot(r);
      if (slot < 0) continue;
      const row = ROW.RACER + slot;
      CQ.setFromEuler(E.set(r.pitch, r.yaw, r.roll, 'YXZ'));
      // Arrivals grow out of the portal rather than popping in.
      const grow = r.state === 'warp' ? clamp(1 - r.timer / 1.2, 0.05, 1) : 1, cloak = (r.has('cloak')?.on ?? 0) > 0 ? 0.8 : 0;
      rig.bone(row, 0, r.x, r.y + r.hover * 0.1, r.z, grow, CQ, cloak, 0, 0);
      rig.global(row, 0, this.clock * (1 + r.hover * 1.5), 0, 0, 0);
      rig.global(row, 1, t, 0, 0.5, 0);
      const tyre = this.tyres[r.tyre];
      WHEELS.forEach(([x, y, z], i) => {
        V.set(x, y, z).multiplyScalar(grow).applyQuaternion(CQ);
        const wx = r.x + V.x, wz = r.z + V.z, rad = r.tyre === 'crawler' ? 0.66 : 0.58;
        let wy = r.y + V.y;
        if (grow === 1) wy = clamp(lv.ground(wx, wz) + rad, wy - 0.26 - r.hover * 0.1, wy + 0.3);
        Q.copy(CQ);
        if (i < 2) Q.multiply(Q2.setFromAxisAngle(Y, r.steer * 0.5));
        // Wheels fold flat under the car when the lift fans take over.
        if (r.hover > 0) Q.multiply(Q2.setFromAxisAngle(V.set(0, 0, 1), Math.sign(x) * r.hover * 1.35));
        Q.multiply(Q2.setFromAxisAngle(X, r.spin));
        rig.bone(row, 1 + i, wx, wy, wz, grow, Q, cloak, 0, 0);
        tyre.add(1 + i, row);
      });
      V.set(0, 1.71, -0.42).multiplyScalar(grow).applyQuaternion(CQ);
      Q.copy(CQ).multiply(Q2.setFromAxisAngle(Y, this.clock * 2.4));
      rig.bone(row, 5, r.x + V.x, r.y + V.y, r.z + V.z, grow, Q, cloak, 0, 0);
      this.body.add(0, row);
      for (const m of r.mods) this.mods[m.id]?.add(0, row);
      if (r.winch) {
        V.set(0, 0.82, 2.3).applyQuaternion(CQ).add(this.o.position.set(r.x, r.y, r.z));
        const w = r.winch, reach = Math.min(1, w.t * 5);
        this.o.position.copy(V);
        this.o.lookAt(w.x, w.y, w.z);
        this.o.scale.set(1, 1, V.distanceTo(new T.Vector3(w.x, w.y, w.z)) * reach);
        this.o.updateMatrix();
        this.cables.setMatrixAt(cable++, this.o.matrix);
      }
    }
    this.cables.count = cable;
    this.cables.instanceMatrix.needsUpdate = true;
    const kinds = ['core', 'tyre', 'mod', 'repair'];
    lv.items.forEach((it, i) => {
      const row = ROW.ITEM + kinds.indexOf(it.kind), k = it.back > 0 ? 0 : 1;
      if (!k || i > 110) return;
      Q.setFromAxisAngle(Y, t * 0.9 + i);
      if (it.kind === 'core') Q.multiply(Q2.setFromAxisAngle(X, 0.4));
      rig.bone(row, i, it.x, it.y + 1.35 + 0.16 * Math.sin(t * 1.8 + i), it.z, it.kind === 'core' ? 1.15 : 1.25, Q, 0, 0, 0);
      this.pick[it.kind].add(i, row);
    });
    for (let i = 0; i < 4; i++) rig.global(ROW.ITEM + i, 0, this.clock, 0, 0, 0);
    lv.decoys.slice(0, 8).forEach((d, i) => {
      rig.bone(ROW.ITEM, 111 + i, d.x, d.y, d.z, 1 + 0.25 * Math.sin(t * 20), Q.identity(), 0, 0, 0);
      this.pick.decoy.add(111 + i, ROW.ITEM);
    });
    lv.portals.forEach((_, i) => {
      rig.global(ROW.PORTAL + i, 0, this.clock * 0.7, 0, 0, 0);
      rig.global(ROW.PORTAL + i, 1, t, 0, 0.7, 0);
      this.gate.add(0, ROW.PORTAL + i);
    });
    this.tris = 0;
    for (const p of this.parts) (p.flush(), (this.tris += p.n * p.tris));
  }
}
