import { lerp, sat, smooth, TAU } from "../core/util";
import { Forge, PAL, pol, type V3 } from "./forge";
import type { Strain } from "./species";

const { PI, sin, cos } = Math;

export interface Bone {
  parent: number;
  p: V3;
  /** Rest rotation, applied Rz * Ry * Rx. */
  r: V3;
}
export interface Lamp {
  bone: number;
  p: V3;
  size: number;
  /** Primary lamps project the visible search beam. */
  main: boolean;
}
export interface JawState {
  t: number;
  /** 0 shut, 1 fully open */
  gape: number;
  /** 1 at the instant of a bite, decays */
  clench: number;
  /** accumulated drive angle of grinders and drills */
  spin: number;
  threat: number;
  gx: number;
  gy: number;
  /** tongue, inner jaw or lure extension */
  reach: number;
}
export class Pose {
  readonly rot: Float32Array;
  readonly mov: Float32Array;
  constructor(n: number) {
    this.rot = new Float32Array(n * 3);
    this.mov = new Float32Array(n * 3);
  }
  r(i: number, x: number, y = 0, z = 0) {
    this.rot[i * 3] = x;
    this.rot[i * 3 + 1] = y;
    this.rot[i * 3 + 2] = z;
  }
  m(i: number, x: number, y: number, z: number) {
    this.mov[i * 3] = x;
    this.mov[i * 3 + 1] = y;
    this.mov[i * 3 + 2] = z;
  }
}
export interface HeadRig {
  bones: Bone[];
  lamps: Lamp[];
  /** Bite plane ahead of the skull origin, in head radii. */
  reach: number;
  /** Where flame leaves or air enters, on the species that do either. */
  muzzle?: { bone: number; p: V3 };
  animate: (p: Pose, s: JawState) => void;
}

class Rigger {
  bones: Bone[] = [];
  lamps: Lamp[] = [];
  add(parent: number, p: V3, r: V3 = [0, 0, 0]) {
    this.bones.push({ parent, p, r });
    return this.bones.length - 1;
  }
  lamp(bone: number, p: V3, size = 0.3, main = false) {
    this.lamps.push({ bone, p, size, main });
  }
}
const ang = (j: number, n: number, off = 0) => PI / 2 + ((j + off) * TAU) / n;
const beam = (z0: number, z1: number, w0: number, w1: number, b0: number, t0: number, b1: number, t1: number, x0 = 0, x1 = 0): V3[] => [
  [x0 - w0, b0, z0],
  [x0 + w0, b0, z0],
  [x0 - w0, t0, z0],
  [x0 + w0, t0, z0],
  [x1 - w1, b1, z1],
  [x1 + w1, b1, z1],
  [x1 - w1, t1, z1],
  [x1 + w1, t1, z1],
];
/** Superellipse cross-section. */
const oval = (w: number, h: number, y: number, z: number, n = 20, k = 0.72): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU,
      c = cos(a),
      s = sin(a);
    return [Math.sign(c) * Math.pow(Math.abs(c), k) * w, y + Math.sign(s) * Math.pow(Math.abs(s), k) * h, z];
  });

function eyeball(f: Forge, r: number) {
  f.paint(PAL.FRAME).lathe([[0, -r * 1.5], [r * 0.7, -r * 1.5], [r * 0.8, -r * 0.5], [r * 1.12, -r * 0.35], [r * 1.18, r * 0.45], [r * 1.05, r * 0.6], [r * 0.86, r * 0.6], [r * 0.8, r * 0.42], [0, r * 0.42]], 18);
  f.paint(PAL.STEEL).at(0, 0, r * 0.62).torus(r * 0.95, r * 0.07, 22, 6).pop();
  f.paint(PAL.GLOW, { glow: 3.2 }).lathe([[r * 0.76, r * 0.46], [r * 0.55, r * 0.62, 0], [0, r * 0.7, 0]], 16);
  if (f.detail === 0)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, a).boxAt(r * 1.2, 0, 0, r * 0.16, r * 0.22, r * 0.9, 0.01).pop();
    }
}

// ---------------------------------------------------------------------------
// Reaver: radial claws over grinder rings
// ---------------------------------------------------------------------------
function reaver(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    J = st.jaws,
    hero = f.detail === 0;
  g.add(-1, [0, 0, 0]);
  const rings = [0, 1, 2].map((i) => g.add(0, [0, 0, 0.42 - i * 0.34]));
  const arms: number[] = [],
    claws: number[] = [];
  for (let j = 0; j < J; j++) {
    const a = ang(j, J, 0.5);
    arms.push(g.add(0, pol(1.02, a, 0.42), [0, 0, a - PI / 2]));
    claws.push(g.add(arms[j], [0, 0.02, 1.06]));
  }
  const eye = g.add(0, [0, 0, 0.42]);

  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.5, -1.02], [0.9, -1.02], [0.97, -0.95], [1.0, -0.62], [1.1, -0.52], [1.15, -0.44], [1.15, 0.08], [1.09, 0.16], [1.09, 0.4], [1.03, 0.48], [0.94, 0.48], [0.88, 0.4]], 42);
  f.paint(PAL.GUM).lathe([[0.88, 0.4], [0.84, 0.05], [0.7, -0.35], [0.45, -0.72], [0, -0.84]], 34);
  f.paint(PAL.FRAME);
  for (let k = 0; k < 4; k++) f.at(0, 0, 0.18 - k * 0.24).torus(0.85 - 0.1 * k - (k > 2 ? 0.05 : 0), 0.032, 34, 6).pop();
  f.paint(PAL.GLOW, { glow: 1.1 }).at(0, 0, -0.62).torus(0.44, 0.04, 28, 6).pop();

  for (let j = 0; j < J; j++) {
    const a = ang(j, J),
      half = (TAU / J) * 0.33;
    // cheek plates between the arms
    f.armour(pol(1, a, 0), 0.12).paint(j % 2 ? PAL.B : PAL.A);
    f.shell((u, v) => pol(1.21 + 0.08 * sin(PI * u) - 0.05 * u, a + (v - 0.5) * 2 * half * (1 - 0.18 * u), lerp(0.52, -0.62, u)), 4, 4, 0.09, { bevel: 0.07 });
    f.paint(PAL.FRAME);
    if (hero) {
      f.at(0, 0, 0, 0, 0, a);
      for (let k = 0; k < 4; k++) f.boxAt(1.3, 0, 0.18 - k * 0.12, 0.05, half * 0.9, 0.055, 0.012);
      f.pop();
      for (const s of [-1, 1]) for (const z of [0.4, -0.42]) f.bolt(pol(1.24, a + s * half * 0.72, z), pol(1, a, 0), 0.035, 0.03);
    }
    // rear shroud, staggered against the cheeks
    const b = ang(j, J, 0.5);
    f.armour(pol(1, b, 0), 0.1).paint(PAL.A);
    f.shell((u, v) => pol(1.06 + 0.13 * u, b + (v - 0.5) * (TAU / J) * 0.94, lerp(-0.4, -1.28, u)), 3, 4, 0.07, { bevel: 0.06 });
    f.armour(null);
    f.paint(PAL.GLOW, { glow: 2.2 }).at(...pol(1.25, a, 0.4)).sphere(0.055, 8).pop();
    g.lamp(0, pol(1.27, a, 0.42), 0.1);
    // arm clevis and pin
    f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, b - PI / 2);
    for (const s of [-1, 1]) f.boxAt(s * 0.36, 1.08, 0.32, 0.11, 0.36, 0.46, 0.03, [1, 0.7]);
    f.paint(PAL.STEEL).at(0, 1.02, 0.42, 0, PI / 2, 0).cyl(0.085, 0.92, 12).pop();
    for (const s of [-1, 1]) f.piston([s * 0.17, 1.13, -0.3], 0, [s * 0.15, 0.2, 0.5], arms[j], 0.062, 1.18, { matB: false });
    f.hose([0.29, 1.08, 0.12], 0, [0.2, -0.08, 0.42], arms[j], 0.036, 0.45);
    f.hose([-0.29, 1.08, 0.12], 0, [-0.2, -0.08, 0.42], arms[j], 0.036, 0.45);
    f.pop();
  }

  rings.forEach((b, i) => {
    const R = 0.8 - 0.14 * i,
      n = 19 - i * 3;
    f.bone(b).paint(PAL.FRAME).torus(R, 0.075, 38, 8);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      f.paint(k % 2 ? PAL.TOOTH : PAL.STEEL).toothAt(pol(R - 0.04, a, 0.03), [-cos(a), -sin(a), 0.42 - i * 0.12], [-sin(a), cos(a), 0], 0.33 - 0.04 * i, 0.14, 0.09, 0.3);
      if (hero && k % 2) f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, a).boxAt(R + 0.08, 0, 0, 0.06, 0.1, 0.09, 0.012).pop();
    }
  });

  arms.forEach((b, j) => {
    f.bone(b);
    f.paint(PAL.STEEL).at(0, 0, 0, 0, PI / 2, 0).cyl(0.16, 0.56, 16).pop();
    f.paint(PAL.FRAME).hexa(beam(-0.12, 1.02, 0.23, 0.18, -0.16, 0.14, -0.12, 0.11), 0.03);
    f.armour([0, 1, 0], 0.16).paint(PAL.A);
    f.shell((u, v) => [(v - 0.5) * lerp(0.78, 0.58, u), 0.2 + 0.15 * (1 - (2 * v - 1) ** 2) + 0.06 * sin(PI * u), lerp(-0.06, 1.05, u)], 5, 4, 0.07, { bevel: 0.07 });
    f.armour([0, 1, 0], 0.26).paint(PAL.B);
    f.shell((u, v) => [(v - 0.5) * lerp(0.42, 0.26, u), 0.42 + 0.05 * sin(PI * u), lerp(0.1, 0.78, u)], 3, 3, 0.05, { bevel: 0.1 });
    if (hero) {
      f.paint(PAL.FRAME);
      for (let k = 0; k < 5; k++) f.boxAt(0, 0.46, 0.22 + k * 0.1, 0.18 - k * 0.012, 0.03, 0.04, 0.008);
      for (const s of [-1, 1]) for (const z of [0.05, 0.88]) f.bolt([s * 0.24, 0.31, z], [0, 1, 0], 0.03);
    }
    f.armour(null);
    f.paint(PAL.TOOTH);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) f.toothAt([s * 0.11, -0.13, 0.26 + 0.2 * k], [s * 0.18, -1, -0.3], [0, 0, 1], 0.22, 0.1, 0.075, 0.15);
    for (const s of [-1, 1]) f.piston([s * 0.23, 0.17, 0.3], b, [s * 0.17, 0.17, 0.13], claws[j], 0.045, 0.82);

    f.bone(claws[j]);
    f.paint(PAL.STEEL).at(0, 0, 0, 0, PI / 2, 0).cyl(0.14, 0.5, 14).pop();
    const n = hero ? 8 : 5,
      R: V3[][] = [];
    const at = (s: number): V3 => [0, 0.04 - 0.72 * Math.pow(s, 1.75), 1.02 * s * (1 - 0.12 * s)];
    for (let k = 0; k <= n; k++) {
      const s = k / n,
        c = at(s),
        q = at(Math.min(1, s + 0.02)),
        o = at(Math.max(0, s - 0.02));
      const ty = q[1] - o[1],
        tz = q[2] - o[2],
        l = Math.hypot(ty, tz);
      const w = 0.2 * Math.pow(1 - s, 0.62) + 0.012,
        h = 0.18 * Math.pow(1 - s, 0.68) + 0.012;
      R.push(Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * TAU;
        const e = sin(a) < -0.6 ? 1.5 : 1; // keel on the cutting side
        return [cos(a) * w, c[1] + (sin(a) * h * e * tz) / l, c[2] - (sin(a) * h * e * ty) / l] as V3;
      }));
    }
    f.paint(PAL.TOOTH).loft(R, { wear: (k) => (k > n - 3 ? 0.5 : 0.1) });
    f.armour([0, 1, 0.2], 0.12).paint(j % 2 ? PAL.A : PAL.B);
    f.shell((u, v) => {
      const s = u * 0.62,
        c = at(s);
      return [(v - 0.5) * lerp(0.46, 0.2, u), c[1] + 0.2 * (1 - s * 0.6) + 0.04 * (1 - (2 * v - 1) ** 2), c[2] + s * 0.14];
    }, 4, 3, 0.055, { bevel: 0.09 });
    f.armour(null).paint(PAL.TOOTH);
    for (let k = 1; k < 5; k++) {
      const c = at(k * 0.17);
      f.toothAt([0, c[1] - 0.15, c[2]], [0, -0.9, -0.45], [0, 0, 1], 0.17, 0.08, 0.1, 0.2, false);
    }
  });

  f.bone(eye);
  eyeball(f, 0.24);
  g.lamp(eye, [0, 0, 0.22], 0.55, true);
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.5,
    animate(p, s) {
      rings.forEach((b, i) => {
        p.r(b, 0, 0, s.spin * (i % 2 ? -1 : 1) * (1 + i * 0.35));
        p.m(b, 0, 0, -0.2 * s.clench + 0.05 * s.gape * (2 - i));
      });
      arms.forEach((b, j) => {
        const w = sin(s.t * 2.1 + (j * TAU) / J);
        p.r(b, lerp(0.4, -0.74, s.gape) + 0.05 * w * (1 - s.gape * 0.4) + 0.08 * s.clench);
        p.r(claws[j], lerp(0.42, -0.34, s.gape) + 0.07 * sin(s.t * 2.1 + (j * TAU) / J - 0.9) + 0.34 * s.clench);
      });
      p.m(eye, 0, 0, lerp(0.5, -0.75, smooth(0.1, 0.55, s.gape)));
      p.r(eye, -s.gy * 0.5, s.gx * 0.5);
    },
  };
}

// ---------------------------------------------------------------------------
// Drownhand Kraken: a crown of grasping arms around a shearing beak
// ---------------------------------------------------------------------------
function kraken(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    A = st.jaws,
    hero = f.detail === 0,
    LEN = [0.7, 0.62, 0.55, 0.48],
    RAD = [0.215, 0.168, 0.125, 0.085, 0.045];
  g.add(-1, [0, 0, 0]);
  const arms = Array.from({ length: A }, (_, k) => {
    const a = ang(k, A, 0.5),
      b = [g.add(0, pol(0.72, a, 0.4), [0, 0, a - PI / 2])];
    for (let j = 1; j < 4; j++) b.push(g.add(b[j - 1], [0, 0, LEN[j - 1]]));
    return b;
  });
  const beak = [1, -1].map((s) => g.add(0, [0, s * 0.14, 0.26]));
  const eyes = [1, -1].map((s) => g.add(0, [s * 1.06, 0.38, -0.16], [0, s * 0.75, 0]));

  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.45, -1.02], [0.82, -1.02], [0.92, -0.94], [0.98, -0.55], [0.97, 0], [0.9, 0.24], [0.94, 0.32], [0.94, 0.42], [0.86, 0.47], [0.7, 0.42]], 40);
  f.paint(PAL.GUM, { rough: 0.35 }).lathe([[0.7, 0.42], [0.6, 0.12], [0.4, -0.22], [0, -0.36]], 30);
  f.paint(PAL.GLOW, { glow: 0.9 }).at(0, 0, 0.1).torus(0.59, 0.022, 30, 6).pop();
  // mantle: three staggered rows of scalloped plates
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 6; k++) {
      const a = ang(k, 6, r % 2 ? 0 : 0.5),
        z0 = 0.3 - r * 0.42;
      f.armour(pol(1, a, 0), 0.12).paint(r === 1 ? PAL.B : PAL.A, { rough: 0.36 });
      f.shell((u, v) => pol(1.0 + 0.05 * r + 0.12 * u + 0.05 * sqrtArch(v) + 0.022 * Math.abs(sin(v * PI * 4)), a + (v - 0.5) * (TAU / 6) * lerp(0.98, 0.66, u * u), lerp(z0, z0 - 0.68, u) - 0.15 * u * sqrtArch(v)), 4, 8, 0.06, { bevel: 0.05 });
      if (r === 0) for (const s of [-1, 1]) f.bolt(pol(1.07, a + s * 0.38, 0.2), pol(1, a, 0), 0.034, 0.028);
      f.armour(null);
    }
  // swept crest blades
  for (const [t, k] of [[0, 1], [0.72, 0.72], [-0.72, 0.72]]) {
    f.at(0, 0, 0, 0, 0, t).armour([0, 1, -0.4], 0.24).paint(t === 0 ? PAL.B : PAL.A, { rough: 0.32 });
    f.shell((u, v) => [(v - 0.5) * 2 * 0.36 * k * Math.pow(sin(PI * lerp(0.03, 0.8, u)), 0.7), lerp(1.0 + 0.85 * k * st.crest, 1.04, Math.pow(u, 0.7)) + 0.09 * sqrtArch(v), lerp(-1.75 * k, 0.12, u)], 6, 4, 0.05, { bevel: 0.05 });
    f.armour(null).pop();
  }
  for (const s of [-1, 1]) {
    // siphon jets and gill louvres
    f.paint(PAL.FRAME).aim([s * 0.66, -0.86, -0.5], [s * 0.35, -0.22, -1]).lathe([[0.11, -0.2], [0.14, -0.15], [0.14, 0.42], [0.18, 0.46], [0.18, 0.58], [0.12, 0.58], [0.11, 0.2]], 14);
    f.paint(PAL.STEEL).at(0, 0, 0.2).torus(0.15, 0.022, 14, 5).pop().pop();
    for (let k = 0; k < 3; k++) {
      f.paint(PAL.GLOW, { glow: 1.2 }).boxAt(s * 1.02, -0.2, -0.36 - k * 0.15, 0.03, 0.4 - k * 0.05, 0.03, 0);
      f.armour([s, 0, 0], 0.2).paint(PAL.FRAME).at(s * 1.08, -0.2, -0.41 - k * 0.15, 0, s * 0.5, 0).box(0.05, 0.46 - k * 0.05, 0.11, 0.012).pop().armour(null);
    }
    f.paint(PAL.FRAME).at(s * 1.0, 0.36, -0.2, 0, s * 0.75, 0).cyl(0.3, 0.34, 18, 0.04).pop();
    f.armour([s * 0.6, 0.8, 0], 0.1).paint(PAL.A).at(s * 1.04, 0.38, -0.12, 0, s * 0.75, 0);
    f.shell((u, v) => { const a = lerp(0.35, PI - 0.35, v); return [cos(a) * 0.36, sin(a) * 0.35, lerp(0.2, -0.3, u)]; }, 2, 6, 0.06, { bevel: 0.08 }).pop().armour(null);
  }

  arms.forEach((b, k) => {
    const a = ang(k, A, 0.5);
    f.bone(0).paint(PAL.FRAME).at(...pol(0.72, a, 0.42)).lathe([[0.2, -0.06], [0.27, -0.06], [0.295, 0], [0.27, 0.07], [0.2, 0.07]], 14).pop();
    f.at(0, 0, 0, 0, 0, a - PI / 2).piston([0, 1.02, -0.06], 0, [0, 0.22, 0.44], b[0], 0.045, 0.72, { matB: false }).pop();
    b.forEach((bn, j) => {
      const L = LEN[j],
        r0 = RAD[j],
        r1 = RAD[j + 1];
      f.bone(bn).paint(PAL.STEEL).sphere(r0 * 1.02, 10);
      const ribs: [number, number][] = [];
      const n = hero ? 11 : 2;
      for (let q = 0; q <= n; q++) ribs.push([lerp(r0, r1, q / n) * (q % 2 ? 0.86 : 0.74), L * (0.05 + (0.9 * q) / n)]);
      f.paint(PAL.RUBBER, { rough: 0.45 }).lathe(ribs, 10);
      f.armour([0, 1, 0], 0.09).paint((j + k) % 2 ? PAL.A : PAL.B, { rough: 0.34 });
      f.shell((u, v) => { const t = lerp(-0.3, PI + 0.3, v), r = lerp(r1, r0, u) * 1.14 + 0.014; return [cos(t) * r, sin(t) * r * 1.06, lerp(L * 1.02, L * 0.06, u)]; }, 3, 7, 0.028, { bevel: 0.07 });
      f.paint(PAL.FRAME).boxAt(0, lerp(r0, r1, 0.5) * 1.24, L * 0.52, r1 * 0.5, 0.035, L * 0.62, 0.01);
      f.armour(null);
      // magnetic clamps along the inside of the grip
      for (let q = 0; q < (hero ? 3 : 1); q++) {
        const z = L * (0.2 + 0.3 * q),
          r = lerp(r0, r1, z / L);
        f.aim([0, -r * 0.8, z], [0, -1, 0], [0, 0, 1]);
        f.paint(PAL.STEEL, { rough: 0.2 }).lathe([[r * 0.4, 0], [r * 0.64, 0], [r * 0.74, 0.05], [r * 0.62, 0.09], [r * 0.4, 0.06]], 10);
        f.paint(PAL.GLOW, { glow: 1.4 }).lathe([[r * 0.4, 0.035], [0, 0.04]], 8).pop();
      }
      if (j > 0) {
        const r = lerp(r0, r1, 0.55);
        f.paint(PAL.TOOTH);
        for (const s of [-1, 1]) f.toothAt([s * r * 0.8, -r * 0.4, L * 0.36], [s * 0.7, -0.75, 0.3], [0, 0, -1], r * 1.5, r * 0.62, r * 0.42, 0.3, false);
      }
      if (j < 2) f.piston([0, r0 * 1.12, L * 0.3], bn, [0, r1 * 1.12, 0.2], b[j + 1], 0.028, L * 0.95);
      if (j === 3) f.paint(PAL.TOOTH).toothAt([0, 0, L * 0.9], [0, -0.2, 1], [0, -1, 0], 0.58, 0.13, 0.1, 0.36);
    });
  });

  beak.forEach((b, q) => {
    const s = q === 0 ? 1 : -1,
      k = q === 0 ? 1 : 0.86,
      n = hero ? 9 : 5,
      R: V3[][] = [];
    const at = (t: number): V3 => [0, s * (0.2 - 0.36 * Math.pow(t, 2.1)) * k, 1.0 * k * t * (1 - 0.12 * t)];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = at(t),
        w = 0.4 * Math.pow(1 - t, 0.6) * k + 0.014,
        h = 0.24 * Math.pow(1 - t, 0.72) * k + 0.012;
      R.push(Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * TAU, y = sin(a); return [cos(a) * w * (y * s < 0 ? 0.8 : 1), c[1] + y * h * (y * s < 0 ? 0.55 : 1), c[2]] as V3; }));
    }
    f.bone(b).paint(PAL.TOOTH, { rough: 0.24 }).loft(R, { smooth: true, capA: true });
    f.paint(PAL.FRAME).at(0, s * 0.12, -0.02, 0, PI / 2, 0).cyl(0.17, 0.72, 16, 0.03).pop();
    f.paint(PAL.STEEL);
    for (let i = 1; i < 6; i++) for (const e of [-1, 1]) { const t = 0.1 + i * 0.12, c = at(t); f.toothAt([e * 0.31 * Math.pow(1 - t, 0.6) * k, c[1] - s * 0.05, c[2]], [0, -s, 0.2], [0, 0, 1], 0.12, 0.07, 0.05, 0, false); }
    for (const e of [-1, 1]) f.piston([e * 0.42, s * 0.5, -0.05], 0, [e * 0.2, s * 0.24, 0.3], b, 0.05, 0.62, { matB: false });
  });
  eyes.forEach((b) => {
    f.bone(b);
    eyeball(f, 0.23);
    g.lamp(b, [0, 0, 0.23], 0.42, true);
  });
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 2.3,
    animate(p, s) {
      const o = smooth(0.08, 1, s.gape);
      arms.forEach((b, k) => {
        const q = s.t * 1.7 + k * 1.31,
          w = 0.05 + 0.1 * o;
        const reach = s.reach;
        p.r(b[0], lerp(0.17, -0.92, o) * (1 - reach * 0.8) + w * sin(q) + 0.75 * s.clench, w * cos(q * 0.8));
        p.r(b[1], lerp(0.07, -0.3, o) * (1 - reach) + w * 1.4 * sin(q - 0.9) + 0.5 * s.clench, w * cos(q * 0.8 - 0.9));
        p.r(b[2], lerp(0.05, 0.34, o) * (1 - reach) + w * 1.7 * sin(q - 1.8) + 0.45 * s.clench, w * 1.3 * cos(q * 0.8 - 1.8));
        p.r(b[3], lerp(0.03, 0.62, o) * (1 - reach) + w * 2 * sin(q - 2.7) + 0.4 * s.clench, w * 1.5 * cos(q * 0.8 - 2.7));
        for (let j = 1; j < 4; j++) p.m(b[j], 0, 0, 0.17 * reach);
      });
      p.r(beak[0], -0.62 * o + 0.06 * sin(s.t * 5) * s.threat + 0.12 * s.clench);
      p.r(beak[1], 0.58 * o - 0.06 * sin(s.t * 5) * s.threat - 0.12 * s.clench);
      eyes.forEach((b) => p.r(b, -s.gy * 0.6, s.gx * 0.6));
    },
  };
}

// ---------------------------------------------------------------------------
// Maelstrom: telescoping intake, flared bell, contra-rotating fans
// ---------------------------------------------------------------------------
function maelstrom(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    K = st.jaws,
    hero = f.detail === 0;
  g.add(-1, [0, 0, 0]);
  const d1 = g.add(0, [0, 0, 0.3]),
    d2 = g.add(d1, [0, 0, 0.1]),
    lip = g.add(d2, [0, 0, 0.12]);
  const flaps = Array.from({ length: K }, (_, k) => g.add(lip, pol(0.97, ang(k, K), 0.34), [0, 0, ang(k, K) - PI / 2]));
  // narrow sealing petals sit behind the gaps, as in a real variable nozzle
  const seals = Array.from({ length: K }, (_, k) => g.add(lip, pol(0.95, ang(k, K, 0.5), 0.32), [0, 0, ang(k, K, 0.5) - PI / 2]));
  const fan1 = g.add(d2, [0, 0, -0.02]),
    fan2 = g.add(0, [0, 0, -0.14]);

  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.5, -1.05], [0.92, -1.05], [1.02, -0.96], [1.12, -0.6], [1.16, -0.1], [1.12, 0.24], [1.05, 0.32], [0.98, 0.3]], 44);
  f.paint(PAL.GUM).lathe([[0.98, 0.3], [0.95, -0.1], [0.82, -0.55], [0.42, -0.84], [0.34, -0.66]], 34);
  f.paint(PAL.GLOW, { glow: 0.8 }).lathe([[0.36, -0.67], [0, -0.63]], 20);
  f.paint(PAL.FRAME);
  for (const z of [0.12, -0.32]) f.at(0, 0, z).torus(0.95 - (z < 0 ? 0.08 : 0), 0.03, 34, 6).pop();
  for (let k = 0; k < 8; k++) f.at(0, 0, -0.4, 0, 0, (k / 8) * TAU).boxAt(0.55, 0, 0, 0.72, 0.05, 0.16, 0.012).pop();
  for (let k = 0; k < 6; k++) {
    const a = ang(k, 6),
      b = ang(k, 6, 0.5);
    f.armour(pol(1, a, 0), 0.13).paint(k % 2 ? PAL.B : PAL.A, { rough: 0.38 });
    f.shell((u, v) => pol(1.17 + 0.05 * sqrtArch(v) + 0.05 * u, a + (v - 0.5) * (TAU / 6) * lerp(0.94, 0.8, u), lerp(0.27, -0.64, u)), 4, 5, 0.07, { bevel: 0.055 });
    if (hero) {
      f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, a - PI / 2);
      for (let q = 0; q < 4; q++) f.at(0, 1.245 + q * 0.008, -0.02 - q * 0.12, -0.4, 0, 0).box(0.42, 0.03, 0.09, 0.008).pop();
      f.pop();
      for (const s of [-1, 1]) for (const z of [0.18, -0.52]) f.bolt(pol(1.2, a + s * 0.42, z), pol(1, a, 0), 0.034, 0.028);
    }
    f.armour(pol(1, b, 0), 0.1).paint(PAL.A, { rough: 0.38 });
    f.shell((u, v) => pol(1.08 + 0.14 * u, b + (v - 0.5) * (TAU / 6) * 0.92, lerp(-0.44, -1.3, u)), 3, 5, 0.06, { bevel: 0.06 });
    f.armour(null);
  }
  for (const s of [-1, 1]) {
    // ram scoops on the cheeks
    f.paint(PAL.FRAME).hexa([[s * 1.12, -0.42, -0.62], [s * 1.34, -0.36, -0.62], [s * 1.12, 0.12, -0.62], [s * 1.34, 0.06, -0.62], [s * 1.14, -0.46, 0.06], [s * 1.5, -0.4, 0.0], [s * 1.14, 0.16, 0.06], [s * 1.5, 0.1, 0.0]], 0.03);
    f.paint(PAL.GUM).boxAt(s * 1.32, -0.15, 0.04, 0.26, 0.4, 0.03, 0);
    f.paint(PAL.STEEL);
    for (let q = 0; q < 3; q++) f.boxAt(s * 1.32, -0.3 + q * 0.15, 0.06, 0.3, 0.025, 0.05, 0.005);
  }
  // sensor turret
  f.paint(PAL.FRAME).at(0, 1.26, -0.1, PI / 2, 0, 0).cyl(0.2, 0.24, 16, 0.03).pop().at(0, 1.42, -0.06).box(0.62, 0.22, 0.4, 0.05).pop();
  for (const x of [-0.2, 0, 0.2]) {
    f.paint(PAL.GLOW, { glow: 2.4 }).at(x, 1.42, 0.14).lathe([[0.075, 0], [0.05, 0.03, 0], [0, 0.036, 0]], 10).pop();
    g.lamp(0, [x, 1.42, 0.2], 0.16, x === 0);
  }
  for (const s of [-1, 1]) {
    f.paint(PAL.FRAME).at(s * 0.98, 0.78, 0.06).cyl(0.13, 0.26, 12, 0.02).pop();
    f.paint(PAL.GLOW, { glow: 2.2 }).at(s * 0.98, 0.78, 0.18).lathe([[0.095, 0], [0.06, 0.03, 0], [0, 0.038, 0]], 10).pop();
    g.lamp(0, [s * 0.98, 0.78, 0.24], 0.2);
  }
  // telescoping duct
  f.bone(d1).paint(PAL.B, { rough: 0.36 }).lathe([[0.9, -0.45], [0.975, -0.45], [0.975, 0.12], [1.0, 0.14], [1.0, 0.22], [0.92, 0.22], [0.9, 0.16], [0.9, -0.45]], 40);
  f.paint(PAL.FRAME);
  for (const z of [-0.2, 0]) f.at(0, 0, z).torus(0.985, 0.02, 36, 5).pop();
  f.bone(d2).paint(PAL.A, { rough: 0.36 }).lathe([[0.82, -0.4], [0.89, -0.4], [0.89, 0.12], [0.915, 0.14], [0.915, 0.22], [0.84, 0.22], [0.82, 0.16], [0.82, -0.4]], 40);
  f.bone(lip).paint(PAL.STEEL, { rough: 0.16 }).lathe([[0.8, -0.08], [0.87, -0.08], [0.93, 0.06], [1.02, 0.2], [1.06, 0.32], [1.02, 0.42], [0.93, 0.42], [0.85, 0.32], [0.8, 0.12], [0.8, -0.08]], 46);
  f.paint(PAL.B).at(0, 0, 0.12).torus(0.985, 0.028, 38, 5).pop();
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + (k * PI) / 2;
    f.piston(pol(1.05, a, 0.12), 0, pol(1.0, a, 0.1), lip, 0.045, 0.74);
  }
  flaps.forEach((b, k) => {
    const wide = (TAU / K) * 0.58;
    const p = (u: number, v: number, o = 0): V3 => {
      const a = (v - 0.5) * 2 * wide * (1 - 0.22 * u),
        r = 0.97 + 0.12 * u * u + o + (k % 2) * 0.028;
      return [r * sin(a), r * cos(a) - 0.97, 1.02 * u];
    };
    f.bone(b).paint(k % 2 ? PAL.B : PAL.A, { rough: 0.38 }).shell((u, v) => p(u, v), 5, 4, 0.045, { inner: PAL.STEEL, bevel: 0.06 });
    f.paint(PAL.FRAME).at(0, 0.02, 0, 0, PI / 2, 0).cyl(0.05, wide * 1.5, 9).pop();
    f.hexa([[-0.035, 0.03, 0.04], [0.035, 0.03, 0.04], [-0.035, 0.12, 0.04], [0.035, 0.12, 0.04], [-0.02, 0.12, 0.9], [0.02, 0.12, 0.9], [-0.02, 0.17, 0.9], [0.02, 0.17, 0.9]], 0.01);
    f.bone(lip).at(0, 0, 0, 0, 0, ang(k, K) - PI / 2).piston([0, 1.04, 0.0], lip, [0, 0.13, 0.4], b, 0.028, 0.62, { matB: false }).pop();
  });
  seals.forEach((b) => {
    const w0 = (PI / K) * 0.5,
      w1 = (PI / K) * 1.05;
    f.bone(b).paint(PAL.STEEL, { rough: 0.36 }).shell((u, v) => { const a = (v - 0.5) * 2 * lerp(w0, w1, u); return [0.95 * sin(a), 0.95 * (cos(a) - 1) + 0.1 * u * u - 0.03, 0.98 * u]; }, 4, 2, 0.025, { bevel: 0.05 });
  });
  const blades = (n: number, r0: number, r1: number, tw: number, pal: number) => {
    for (let i = 0; i < n; i++) {
      f.paint(pal, { rough: 0.26, metal: 1 }).at(0, 0, 0, 0, 0, (i / n) * TAU);
      f.shell((u, v) => { const r = lerp(r0, r1, v), c = lerp(0.2, 0.42, v), b = lerp(1.05, 0.5, v) * tw, q = (u - 0.5) * c; return [r, q * cos(b) + 0.03 * sin(PI * v), q * sin(b)]; }, 2, 4, 0.016, { bevel: 0.06 });
      f.pop();
    }
  };
  f.bone(fan1);
  blades(hero ? 15 : 9, 0.22, 0.8, 1, PAL.STEEL);
  f.paint(PAL.A, { rough: 0.3 }).lathe([[0, -0.16], [0.25, -0.14], [0.27, 0], [0.22, 0.18], [0.12, 0.34], [0, 0.42]], 26);
  f.paint(PAL.B).tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return pol(lerp(0.272, 0.03, Math.pow(t, 0.9)), t * TAU * 1.5, lerp(0.02, 0.41, t)); }), (t) => 0.022 * (1 - 0.5 * t), 6);
  f.bone(fan2);
  blades(hero ? 11 : 7, 0.18, 0.84, -1, PAL.TOOTH);
  f.paint(PAL.FRAME).cyl(0.2, 0.3, 16);
  f.paint(PAL.TOOTH);
  for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; f.toothAt(pol(0.8, a, 0.08), [-cos(a) * 0.5, -sin(a) * 0.5, 0.8], [-sin(a), cos(a), 0], 0.24, 0.13, 0.08, 0.3, false); }
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.8,
    muzzle: { bone: lip, p: [0, 0, 0.45] },
    animate(p, s) {
      const ext = 0.1 + 0.9 * Math.max(sat(s.gape) * 0.8, s.reach),
        o = smooth(0.03, 0.9, s.gape);
      p.m(d1, 0, 0, 0.34 * ext);
      p.m(d2, 0, 0, 0.32 * ext);
      p.m(lip, 0, 0, 0.18 * ext);
      flaps.forEach((b, k) => p.r(b, lerp(1.02, -0.58, o) + 0.035 * sin(s.t * 11 + k * 1.9) * o + 0.55 * s.clench));
      seals.forEach((b, k) => p.r(b, lerp(1.04, -0.58, o) + 0.035 * sin(s.t * 11 + (k + 0.5) * 1.9) * o + 0.55 * s.clench));
      p.r(fan1, 0, 0, s.spin * 0.8);
      p.r(fan2, 0, 0, -s.spin * 0.62);
    },
  };
}

// ---------------------------------------------------------------------------
// Cinder Wyrm: clamshell blast doors over a gimballed flame nozzle
// ---------------------------------------------------------------------------
function pyre(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    N = st.jaws,
    hero = f.detail === 0;
  g.add(-1, [0, 0, 0]);
  const doors = [1, -1].map((s) => g.add(0, [0, s * 0.12, -0.12]));
  const noz = g.add(0, [0, 0, 0.1]);

  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.45, -1.02], [0.9, -1.02], [0.98, -0.94], [1.02, -0.5], [1.0, -0.1], [0.92, 0.12], [0.82, 0.17], [0.74, 0.1]], 38);
  f.paint(PAL.GUM).lathe([[0.74, 0.1], [0.66, -0.14], [0.4, -0.38], [0, -0.44]], 28);
  for (let k = 0; k < 10; k++) {
    const a = ang(k, 10);
    f.paint(PAL.STEEL).aim(pol(0.72, a, 0.02), [-cos(a) * 0.35, -sin(a) * 0.35, 1]).lathe([[0.045, -0.05], [0.045, 0.24], [0.06, 0.26], [0.06, 0.31], [0.035, 0.31]], 8);
    f.paint(PAL.GLOW, { glow: 1.6 }).lathe([[0.036, 0.3], [0, 0.33]], 7).pop();
  }
  for (let k = 0; k < 6; k++) {
    const a = ang(k, 6, 0.5);
    f.armour(pol(1, a, 0), 0.12).paint(k % 2 ? PAL.B : PAL.A);
    f.shell((u, v) => pol(1.06 + 0.13 * u + 0.03 * sqrtArch(v), a + (v - 0.5) * (TAU / 6) * 0.92, lerp(-0.36, -1.3, u)), 3, 5, 0.07, { bevel: 0.06 });
    for (const s of [-1, 1]) f.bolt(pol(1.12, a + s * 0.36, -0.5), pol(1, a, 0), 0.036, 0.03);
    f.armour(null);
  }
  for (const s of [-1, 1]) {
    // hinge trunnions, exhaust horns, fuel drums and outrigger eyes
    f.paint(PAL.STEEL).at(s * 1.06, 0, -0.12, 0, PI / 2, 0).cyl(0.24, 0.2, 20, 0.03).pop();
    f.paint(PAL.FRAME).at(s * 1.18, 0, -0.12, 0, PI / 2, 0).cyl(0.13, 0.1, 6).pop();
    f.aim([s * 0.92, 0.46, -0.5], [s * 0.42, 0.42, -0.9]);
    f.paint(PAL.STEEL, { rough: 0.42 }).lathe([[0.17, -0.15], [0.17, 0.75 * st.crest], [0.14, 1.0 * st.crest], [0.18, 1.06 * st.crest], [0.18, 1.2 * st.crest], [0.12, 1.2 * st.crest], [0.1, 0.6]], 14);
    f.paint(PAL.GLOW, { glow: 0.7 }).lathe([[0.1, 0.62], [0, 0.64]], 10);
    f.paint(PAL.FRAME);
    for (let q = 0; q < 4; q++) f.at(0, 0, 0.1 + q * 0.17).torus(0.18, 0.022, 14, 5).pop();
    f.pop();
    f.armour([s, -0.4, 0], 0.14).paint(PAL.B).at(s * 0.98, -0.56, -0.62).cyl(0.23, 0.74, 18, 0.05).pop();
    f.paint(PAL.STEEL);
    for (const z of [-0.84, -0.4]) f.at(s * 0.98, -0.56, z).torus(0.238, 0.024, 18, 5).pop();
    f.armour(null);
    f.paint(PAL.FRAME).hexa([[s * 1.0, 0.1, -0.7], [s * 1.2, 0.1, -0.7], [s * 1.0, 0.34, -0.7], [s * 1.2, 0.34, -0.7], [s * 1.12, 0.12, -0.24], [s * 1.42, 0.12, -0.28], [s * 1.12, 0.36, -0.24], [s * 1.42, 0.36, -0.28]], 0.03);
    f.paint(PAL.GLOW, { glow: 2.6 }).at(s * 1.27, 0.25, -0.23, 0, 0, s * 0.35).box(0.24, 0.06, 0.04, 0).pop();
    g.lamp(0, [s * 1.28, 0.25, -0.16], 0.26, true);
    f.hose([s * 0.5, -0.7, -0.4], 0, [s * 0.2, -0.14, -0.1], noz, 0.05, 0.5);
    f.hose([s * 0.7, 0.4, -0.3], 0, [s * 0.18, 0.12, -0.08], noz, 0.036, 0.5);
  }

  // flame nozzle: regeneratively cooled bell on four gimbal rams
  f.bone(noz).paint(PAL.STEEL, { rough: 0.3 });
  f.lathe([[0, -0.36], [0.14, -0.34], [0.18, -0.2], [0.15, -0.08], [0.22, 0.1], [0.34, 0.32], [0.46, 0.56], [0.55, 0.8], [0.58, 0.84]], 32);
  // the inside gets hotter toward the throat, so the bell keeps its depth even when lit
  f.paint(PAL.FRAME, { rough: 0.5 }).lathe([[0.58, 0.84], [0.54, 0.83], [0.49, 0.68]], 28);
  f.paint(PAL.GLOW, { glow: 0.02 }).lathe([[0.49, 0.68], [0.42, 0.52]], 28);
  f.paint(PAL.GLOW, { glow: 0.05 }).lathe([[0.42, 0.52], [0.31, 0.32]], 28);
  f.paint(PAL.GLOW, { glow: 0.12 }).lathe([[0.31, 0.32], [0.18, 0.1]], 28);
  f.paint(PAL.GLOW, { glow: 0.45 }).lathe([[0.18, 0.1], [0.1, -0.05], [0, -0.07]], 28);
  f.paint(PAL.FRAME);
  for (const [z, r] of [[0.7, 0.485], [0.52, 0.405], [0.34, 0.305]]) f.at(0, 0, z).torus(r, 0.014, 26, 5).pop();
  f.paint(PAL.FRAME);
  for (const [z, r] of [[0.12, 0.245], [0.38, 0.385], [0.64, 0.505]]) f.at(0, 0, z).torus(r, 0.026, 28, 6).pop();
  if (hero) {
    f.paint(PAL.STEEL, { rough: 0.38 });
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; f.tube([pol(0.17, a, -0.06), pol(0.235, a, 0.1), pol(0.355, a, 0.32), pol(0.475, a, 0.56), pol(0.565, a, 0.8)], 0.014, 4); }
  }
  for (let k = 0; k < 4; k++) { const a = PI / 4 + (k * PI) / 2; f.piston(pol(0.7, a, -0.1), 0, pol(0.42, a, 0.36), noz, 0.045, 0.52); }

  const RAD = (z: number) => 1.14 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, z - 0.1) / 1.52, 2.4)));
  doors.forEach((b, q) => {
    const s = q === 0 ? 1 : -1;
    // outward winding: the upper door runs left to right, the lower one right to left
    const at = (u: number, v: number, o: number, z0: number, z1: number, trim = 0): V3 => {
      const z = lerp(z0, z1, u),
        a = s > 0 ? lerp(PI + 0.05 - trim, -0.05 + trim, v) : lerp(0.05 - trim, -PI - 0.05 + trim, v),
        r = RAD(z) + o;
      return [cos(a) * r, sin(a) * r * 0.94 - s * 0.12, z + 0.12];
    };
    f.bone(b).paint(PAL.A, { rough: 0.4 }).shell((u, v) => at(u, v, 0, -0.22, 1.56), hero ? 9 : 5, 12, 0.08, { inner: PAL.FRAME, bevel: 0.035 });
    for (let k = 0; k < 3; k++) {
      f.armour([0, s, 0], 0.16).paint(k === 1 ? PAL.B : PAL.A, { rough: 0.38 });
      f.shell((u, v) => at(u, v, 0.05 + 0.03 * (1 - u), -0.14 + k * 0.5, 0.42 + k * 0.5, 0.34 + 0.1 * k), 3, 8, 0.055, { bevel: 0.06 });
      if (hero) for (const v of [0.12, 0.88]) f.bolt(at(0.5, v, 0.1, -0.14 + k * 0.5, 0.42 + k * 0.5, 0.34 + 0.1 * k), [v < 0.5 ? -0.6 : 0.6, s * 0.8, 0], 0.034, 0.03);
      f.armour(null);
    }
    // vents that glow with chamber heat
    for (const v of [0.3, 0.7]) for (let k = 0; k < 3; k++) f.paint(PAL.GLOW, { glow: 0.5 }).aim(at(0.5, v, 0.075, 0.28 + k * 0.32, 0.4 + k * 0.32), [v < 0.5 ? -0.55 * s : 0.55 * s, s * 0.8, 0], [0, 0, 1]).box(0.04, 0.2, 0.03, 0).pop();
    f.paint(PAL.TOOTH);
    for (const e of [-1, 1])
      for (let k = 0; k < N; k++) {
        const z = 0.24 + ((k + (s > 0 ? 0 : 0.5)) * 1.16) / N;
        f.toothAt([e * RAD(z) * 0.93, -s * 0.13, z + 0.12], [-e * 0.12, -s, 0], [0, 0, 1], 0.32 * st.crest, 0.2, 0.12, 0.05);
      }
    for (let k = -2; k <= 2; k++) f.toothAt([k * 0.13, s * 0.14 - s * 0.05 * Math.abs(k), 1.66], [0, -s, 0.15], [1, 0, 0], 0.26, 0.13, 0.1, 0.05);
    for (const e of [-1, 1]) f.piston([e * 0.98, s * 0.6, -0.8], 0, [e * 0.98, s * 0.34, 0.4], b, 0.07, 1.02, { matB: false });
  });
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.6,
    muzzle: { bone: noz, p: [0, 0, 0.9] },
    animate(p, s) {
      const o = smooth(0.04, 1, s.gape),
        b = 0.02 * sin(s.t * 2);
      p.r(doors[0], -1.22 * o + b + 0.1 * s.clench);
      p.r(doors[1], 1.06 * o - b - 0.1 * s.clench);
      p.m(noz, 0, 0, 0.16 * o + 0.012 * sin(s.t * 60) * s.reach);
      p.r(noz, -s.gy * 0.35 * o + 0.03 * sin(s.t * 3.1) * o, s.gx * 0.35 * o + 0.03 * cos(s.t * 2.3) * o);
    },
  };
}

// ---------------------------------------------------------------------------
// Scythe Centipede: lateral sickles and crusher rollers
// ---------------------------------------------------------------------------
function scyther(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    hero = f.detail === 0;
  g.add(-1, [0, 0, 0]);
  const man = [1, -1].map((s) => g.add(0, [s * 0.68, -0.05, 0.74]));
  const max = [1, -1].map((s) => g.add(0, [s * 0.3, -0.24, 0.92]));
  const roll = [0.12, -0.2].map((y) => g.add(0, [0, y, 0.84]));
  const an0 = [1, -1].map((s) => g.add(0, [s * 0.38, 0.3, 0.9], [-0.5, s * 0.5, 0]));
  const an1 = an0.map((b) => g.add(b, [0, 0, 0.8]));
  const an2 = an1.map((b) => g.add(b, [0, 0, 0.8]));

  f.bone(0).paint(PAL.FRAME);
  f.loft([oval(0.8, 0.44, 0, -0.95), oval(1.02, 0.52, 0, -0.5), oval(1.1, 0.5, 0, 0.1), oval(0.96, 0.4, 0, 0.6), oval(0.72, 0.3, 0, 0.86)], { smooth: true, capA: true });
  f.paint(PAL.GUM).at(0, -0.04, 0.8, 0, 0, 0, [1.4, 0.72, 1]).lathe([[0.46, 0.08], [0.4, -0.2], [0.2, -0.6], [0, -0.7]], 20).pop();
  const cara: [number, number, number, number][] = [
    [-0.15, -1.2, 1.12, PAL.A],
    [0.98, -0.3, 1.2, PAL.A],
  ];
  cara.forEach(([z0, z1, w, pal], q) => {
    f.armour([0, 1, 0], 0.12).paint(pal);
    f.shell((u, v) => {
      const a = lerp(-0.12, PI + 0.12, v),
        z = lerp(z0, z1, u),
        nose = q === 1 ? 1 - 0.42 * Math.pow(1 - u, 2.2) : 1;
      return [cos(a) * w * nose, 0.02 + Math.pow(Math.max(0, sin(a)), 0.62) * (0.56 + 0.05 * u) * (q === 1 ? 0.66 + 0.34 * Math.sqrt(u) : 1), z - (q === 1 ? 0.24 * (1 - u) * Math.abs(cos(a)) : 0)];
    }, 5, 10, 0.07, { bevel: 0.05 });
  });
  f.armour([0, 1, 0], 0.2).paint(PAL.B);
  f.shell((u, v) => [(v - 0.5) * lerp(0.3, 0.75, u), 0.53 + 0.13 * sqrtArch(v) + 0.02 * u, lerp(0.78, -0.75, u)], 5, 4, 0.05, { bevel: 0.07 });
  f.armour(null);
  for (const s of [-1, 1]) {
    f.paint(PAL.TOOTH).toothAt([s * 0.86, 0.36, 0.1], [s * 0.7, 0.55, -0.6], [0, 0, -1], 0.6 * st.crest, 0.15, 0.12, 0.25);
    f.toothAt([s * 1.06, 0.14, -0.35], [s * 0.85, 0.2, -0.7], [0, 0, -1], 0.5 * st.crest, 0.14, 0.1, 0.25);
    for (let k = 0; k < st.eyes; k++) {
      const p: V3 = [s * (0.52 + 0.14 * k), 0.3 - 0.045 * k, 0.86 - 0.2 * k];
      f.paint(PAL.FRAME).aim(p, [s * 0.6, 0.35, 0.8]).lathe([[0.11, -0.05], [0.11, 0.03], [0.08, 0.05], [0.07, 0.03]], 12);
      f.paint(PAL.GLOW, { glow: 2.8 }).lathe([[0.075, 0.03], [0.05, 0.07, 0], [0, 0.085, 0]], 10).pop();
      g.lamp(0, [p[0] * 1.05, p[1] * 1.05, p[2] + 0.06], k === 0 ? 0.3 : 0.13, k === 0);
    }
    // mandible turret
    f.paint(PAL.FRAME).at(s * 0.68, -0.05, 0.74, PI / 2, 0, 0).cyl(0.29, 0.5, 20, 0.04).pop();
    if (hero) for (let k = 0; k < 16; k++) f.at(s * 0.68, -0.05, 0.74, 0, (k / 16) * TAU, 0).boxAt(0.3, 0, 0, 0.05, 0.1, 0.05, 0.008).pop();
    const b = s > 0 ? man[0] : man[1];
    f.piston([s * 0.26, -0.02, 0.02], 0, [s * -0.02, 0, 0.46], b, 0.07, 1.2);
    f.piston([s * 0.98, -0.02, -0.1], 0, [s * 0.3, 0, 0.34], b, 0.055, 1.12);
    f.hose([s * 0.8, -0.24, 0.1], 0, [s * 0.1, -0.12, 0.35], b, 0.04, 0.5);
  }

  man.forEach((b, q) => {
    const s = q === 0 ? 1 : -1;
    const at = (t: number): V3 => [s * (0.66 * sin(t * 2.55) * (1 - 0.1 * t) - 0.42 * t * t), 0.02 * sin(t * 3), 2.15 * t * (1 - 0.1 * t)];
    const loop = (t0: number, t1: number, n: number, kw: number, kh: number, m: number) => {
      const R: V3[][] = [];
      for (let k = 0; k <= n; k++) {
        const t = lerp(t0, t1, k / n),
          c = at(t),
          a = at(Math.max(0, t - 0.02)),
          e = at(Math.min(1, t + 0.02));
        const tx = e[0] - a[0],
          tz = e[2] - a[2],
          l = Math.hypot(tx, tz),
          w = (0.27 * Math.pow(1 - t, 0.55) + 0.012) * kw,
          h = (0.16 * Math.pow(1 - t, 0.62) + 0.01) * kh;
        R.push(Array.from({ length: m }, (_, i) => {
          const v = (i / m) * TAU,
            cw = cos(v) * w,
            y = sin(v) * h;
          return [c[0] + (cw * tz) / l, c[1] + y, c[2] - (cw * tx) / l] as V3;
        }));
      }
      return R;
    };
    f.bone(b);
    f.paint(PAL.STEEL).at(0, 0, 0, PI / 2, 0, 0).cyl(0.2, 0.62, 16).pop();
    f.paint(PAL.FRAME).loft(loop(0, 0.5, hero ? 6 : 3, 0.9, 1, 8), { smooth: true });
    f.paint(PAL.STEEL, { rough: 0.16 }).loft(loop(0.3, 1, hero ? 12 : 5, 0.86, 0.7, 4), { wear: () => 0.35 });
    f.armour([s * 0.6, 0.7, 0], 0.14).paint(PAL.A);
    f.shell((u, v) => {
      const t = lerp(0.52, 0.02, u),
        c = at(t),
        a = s > 0 ? lerp(-0.35, 2.2, 1 - v) : lerp(-0.35, 2.2, v);
      return [c[0] + s * cos(a) * 0.33 * lerp(0.62, 1, u), c[1] + sin(a) * 0.22 * lerp(0.7, 1, u), c[2] + 0.02];
    }, 5, 4, 0.05, { bevel: 0.06 });
    f.armour(null).paint(PAL.TOOTH);
    for (let k = 0; k < 7; k++) {
      const t = 0.28 + k * 0.09,
        c = at(t);
      f.toothAt([c[0] - s * 0.17 * (1 - t * 0.7), c[1], c[2]], [-s, 0, -0.1], [0, 0, -1], 0.26 - k * 0.018, 0.12, 0.08, -0.25, false);
    }
  });
  max.forEach((b, q) => {
    const s = q === 0 ? 1 : -1;
    f.bone(b).paint(PAL.FRAME).hexa(beam(-0.1, 0.36, 0.09, 0.06, -0.07, 0.07, -0.05, 0.05, 0, s * 0.12), 0.02);
    f.paint(PAL.TOOTH).toothAt([s * 0.12, 0, 0.34], [-s * 0.35, 0.05, 1], [-s, 0, 0], 0.42, 0.11, 0.09, 0.35);
  });
  roll.forEach((b, q) => {
    f.bone(b).paint(PAL.FRAME).at(0, 0, 0, 0, PI / 2, 0).cyl(0.12, 1.0 - q * 0.1, 14).pop();
    f.paint(PAL.TOOTH);
    for (let r = -3; r <= 3; r++)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + r * 0.5;
        f.toothAt([r * 0.125, 0.1 * cos(a), 0.1 * sin(a)], [0, cos(a), sin(a)], [1, 0, 0], 0.13, 0.09, 0.09, 0.1, false);
      }
  });
  const whip = (b: number, i: number) => {
    f.bone(b).paint(i === 0 ? PAL.FRAME : PAL.RUBBER);
    const r = [0.055, 0.036, 0.022][i];
    f.tube([[0, 0, 0], [0, 0.03, 0.27], [0, 0.03, 0.54], [0, 0, 0.8]], (t) => r * (1 - 0.35 * t), 7);
    f.paint(PAL.STEEL).sphere(r * 1.5, 7);
    if (hero) for (let k = 1; k < 5; k++) f.at(0, 0.025, k * 0.16).torus(r * 1.05, r * 0.28, 8, 5).pop();
  };
  an0.forEach((b) => whip(b, 0));
  an1.forEach((b) => whip(b, 1));
  an2.forEach((b) => whip(b, 2));
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.7,
    animate(p, s) {
      const chat = 0.05 * sin(s.t * 7) * (0.3 + s.threat);
      man.forEach((b, q) => p.r(b, 0, (q === 0 ? 1 : -1) * (lerp(-0.06, 0.66, s.gape) + chat - 0.12 * s.clench), 0));
      max.forEach((b, q) => p.r(b, 0, (q === 0 ? 1 : -1) * (0.12 + 0.3 * s.gape + 0.14 * sin(s.t * 9 + q * PI)), 0));
      p.r(roll[0], s.spin * 1.5);
      p.r(roll[1], -s.spin * 1.5);
      an0.forEach((b, q) => p.r(b, 0.15 * sin(s.t * 1.7 + q) - 0.25 * s.threat, 0.28 * sin(s.t * 1.1 + q * 2) - s.gx * 0.3));
      an1.forEach((b, q) => p.r(b, 0.22 + 0.2 * sin(s.t * 1.7 + q - 0.8), 0.25 * sin(s.t * 1.1 + q * 2 - 0.8)));
      an2.forEach((b, q) => p.r(b, 0.24 + 0.25 * sin(s.t * 1.7 + q - 1.6), 0.3 * sin(s.t * 1.1 + q * 2 - 1.6)));
    },
  };
}
const sqrtArch = (v: number) => Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2));

// ---------------------------------------------------------------------------
// Bloom Stalker: a lance that opens into petals
// ---------------------------------------------------------------------------
function bloom(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    K = st.jaws,
    hero = f.detail === 0,
    L = 2.25,
    R0 = 0.82,
    Z0 = 0.26,
    SPLIT = 0.5;
  const prof = (t: number) => 0.99 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.65)), 0.78) + 0.014;
  g.add(-1, [0, 0, 0]);
  const base: number[] = [],
    tip: number[] = [];
  for (let k = 0; k < K; k++) {
    const a = ang(k, K);
    base.push(g.add(0, pol(R0, a, Z0), [0, 0, a - PI / 2]));
    tip.push(g.add(base[k], [0, prof(SPLIT) - R0 - 0.03, SPLIT * L]));
  }
  const inner = g.add(0, [0, 0, -0.1]);
  const cl = [0, 1, 2].map((k) => g.add(inner, pol(0.13, ang(k, 3), 0.72), [0, 0, ang(k, 3) - PI / 2]));

  f.bone(0).paint(PAL.FRAME, { rough: 0.36 });
  f.lathe([[0.45, -1.0], [0.8, -1.0], [0.86, -0.94], [0.92, -0.5], [1.0, -0.3], [1.03, -0.2], [1.03, 0.1], [0.97, 0.2], [0.9, 0.22], [0.8, 0.18]], 36);
  f.paint(PAL.GUM).lathe([[0.8, 0.18], [0.66, -0.1], [0.4, -0.5], [0, -0.62]], 28);
  f.paint(PAL.GLOW, { glow: 1.6 }).at(0, 0, 0.16).torus(0.84, 0.022, 40, 6).pop();
  for (let k = 0; k < K; k++) {
    const a = ang(k, K),
      b = ang(k, K, 0.5);
    f.armour(pol(1, a, 0), 0.16).paint(PAL.A);
    f.shell((u, v) => pol(1.07 + 0.1 * u + 0.05 * sqrtArch(v), a + (v - 0.5) * (TAU / K) * lerp(0.86, 0.3, u * u), lerp(0.2, -1.5, u)), 5, 5, 0.06, { bevel: 0.06 });
    f.armour(pol(1, b, 0), 0.1).paint(PAL.B);
    f.shell((u, v) => pol(1.0 + 0.07 * u, b + (v - 0.5) * (TAU / K) * lerp(0.42, 0.12, u), lerp(0.16, -1.1, u)), 3, 3, 0.05, { bevel: 0.08 });
    f.armour(null);
    // eye slits on the seams between petals
    for (const s of [-1, 1]) {
      f.paint(PAL.GLOW, { glow: 3 }).aim(pol(1.02, b + s * 0.13, 0.13), pol(1, b, 0.6), [0, 0, 1]).box(0.13, 0.035, 0.05, 0).pop();
      g.lamp(0, pol(1.08, b + s * 0.13, 0.17), 0.18, k < 2 && s > 0);
    }
    f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, a - PI / 2);
    f.paint(PAL.STEEL).at(0, R0, Z0, 0, PI / 2, 0).cyl(0.07, 0.62, 12).pop();
    for (const s of [-1, 1]) f.piston([s * 0.16, 0.72, -0.35], 0, [s * 0.14, -0.13, 0.42], base[k], 0.045, 1.0, { matB: false });
    f.pop();
  }
  const half = (TAU / K) * 0.485;
  const surf = (t: number, v: number, o = 0): V3 => {
    const a = (v - 0.5) * 2 * half,
      r = prof(t) + o + 0.045 * (1 - Math.abs(2 * v - 1)) * (1 - t);
    return [r * sin(a), r * cos(a), t * L];
  };
  for (let k = 0; k < K; k++) {
    for (const [b, t0, t1, oy, oz] of [
      [base[k], 0, SPLIT + 0.02, R0, 0],
      [tip[k], SPLIT - 0.01, 0.995, prof(SPLIT) - 0.03, SPLIT * L],
    ]) {
      const loc = (p: V3): V3 => [p[0], p[1] - oy, p[2] - oz];
      f.bone(b).paint(PAL.A, { rough: 0.3 });
      f.shell((u, v) => loc(surf(lerp(t0, t1, u), v)), hero ? 7 : 4, 6, 0.055, { inner: PAL.GUM, bevel: 0.035 });
      f.armour([0, 1, 0], 0.14).paint(PAL.B, { rough: 0.32 });
      f.shell((u, v) => loc(surf(lerp(t0 + 0.05, t1 - 0.07, u), 0.5 + (v - 0.5) * (b === tip[k] ? lerp(0.6, 0.3, u) : lerp(0.36, 0.6, u)), 0.06)), 5, 3, 0.05, { bevel: 0.06 });
      f.armour(null);
      // glowing veins inside
      f.paint(PAL.GLOW, { glow: 1.3 });
      for (const v of [0.3, 0.7]) f.tube([0, 0.33, 0.66, 1].map((u) => loc(surf(lerp(t0 + 0.03, t1 - 0.08, u), v, -0.075))), 0.014, 5);
      f.paint(PAL.TOOTH);
      const n = b === base[k] ? 5 : 6;
      for (let i = 0; i < n; i++) {
        const t = lerp(t0 + 0.08, t1 - 0.06, i / (n - 1)),
          sz = 0.3 * (1 - t * 0.55);
        for (const v of [0.07, 0.93]) f.toothAt(loc(surf(t, v, -0.05)), [v < 0.5 ? 0.25 : -0.25, -1, -0.25], [0, 0, -1], sz, 0.095, 0.075, 0.2, false);
        if (i % 2 === 0) f.toothAt(loc(surf(t, 0.5, -0.06)), [0, -1, -0.5], [0, 0, -1], sz * 0.75, 0.085, 0.07, 0.25, false);
      }
    }
    f.bone(tip[k]).paint(PAL.STEEL).at(0, -0.02, 0.0, 0, PI / 2, 0).cyl(0.045, prof(SPLIT) * 0.9, 10).pop();
  }
  f.bone(inner).paint(PAL.FRAME, { rough: 0.3 });
  f.lathe([[0.2, -0.6], [0.2, 0.1], [0.17, 0.14], [0.17, 0.6], [0.2, 0.64], [0.2, 0.76], [0.12, 0.8], [0.09, 0.7]], 16);
  for (let k = 0; k < 5; k++) f.at(0, 0, 0.18 + k * 0.09).torus(0.175, 0.018, 16, 5).pop();
  f.paint(PAL.GLOW, { glow: 2 }).at(0, 0, 0.7).sphere(0.08, 8).pop();
  cl.forEach((b) => {
    f.bone(b).paint(PAL.STEEL).at(0, 0, 0, 0, PI / 2, 0).cyl(0.045, 0.16, 8).pop();
    f.paint(PAL.TOOTH).toothAt([0, 0.02, 0], [0, 0.28, 1], [0, -1, 0], 0.5, 0.13, 0.1, 0.5);
  });
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.9,
    animate(p, s) {
      for (let k = 0; k < K; k++) {
        const o = smooth(0, 1, sat(s.gape * 1.16 - 0.05 * k)),
          w = 0.03 * sin(s.t * 1.6 + k * 1.7) * (0.3 + o);
        p.r(base[k], -1.18 * o + w - 0.02, 0, 0.12 * o * Math.sin(s.t * 2 + k));
        p.r(tip[k], -0.62 * o * (1 - 0.7 * s.clench) + w * 2);
      }
      p.m(inner, 0, 0, -0.35 + 0.5 * s.gape + 1.25 * s.reach);
      p.r(inner, -s.gy * 0.3 * s.gape, s.gx * 0.3 * s.gape, s.spin * 0.15);
      cl.forEach((b, k) => p.r(b, -0.55 * s.gape + 0.5 * s.clench + 0.1 * sin(s.t * 6 + k * 2)));
    },
  };
}

// ---------------------------------------------------------------------------
// Bore Titan: tri-cone bit on swing arms over an auger throat
// ---------------------------------------------------------------------------
function titan(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    K = st.jaws,
    hero = f.detail === 0;
  g.add(-1, [0, 0, 0]);
  const cutter = g.add(0, [0, 0, 0.3]),
    auger = g.add(0, [0, 0, -0.1]);
  const arm: number[] = [],
    cone: number[] = [];
  const tilt = 0.6;
  for (let k = 0; k < K; k++) {
    const a = ang(k, K);
    arm.push(g.add(0, pol(0.95, a, 0.34), [0, 0, a - PI / 2]));
    cone.push(g.add(arm[k], [0, -0.4, 0.42], [tilt, 0, 0]));
  }
  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.5, -0.95], [0.96, -0.95], [1.04, -0.86], [1.04, -0.55], [1.2, -0.42], [1.26, -0.32], [1.26, 0.06], [1.18, 0.16], [1.0, 0.16], [0.82, 0.1]], 8, { flat: true, a0: PI / 8, a1: PI / 8 + TAU });
  f.paint(PAL.GUM).lathe([[0.84, 0.12], [0.7, -0.2], [0.52, -0.7], [0, -0.8]], 26);
  f.paint(PAL.FRAME);
  if (hero)
    for (let i = 0; i < 9; i++)
      for (let r = 0; r < 3; r++) {
        const a = (i / 9) * TAU + r * 0.3;
        f.toothAt(pol(0.74 - r * 0.09, a, -0.05 - r * 0.2), [-cos(a), -sin(a), 0.2], [0, 0, 1], 0.17, 0.13, 0.12, 0, false);
      }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 2,
      hazard = i % 2 === 0;
    f.armour([cos(a), sin(a), 0], 0.14).at(0, 0, 0, 0, 0, a - PI / 2);
    f.paint(hazard ? PAL.A : PAL.B);
    f.at(0, 1.22, -0.14, 0.02, 0, 0).box(0.84, 0.12, 0.44, 0.035).pop();
    f.paint(hazard ? PAL.B : PAL.FRAME);
    if (hero) {
      if (hazard) for (let q = -2; q <= 2; q++) f.at(q * 0.15, 1.285, -0.14, 0, 0.6, 0).box(0.055, 0.02, 0.46, 0.004).pop();
      else for (let q = 0; q < 4; q++) f.boxAt(0, 1.3, -0.27 + q * 0.09, 0.56, 0.045, 0.045, 0.01);
      for (const s of [-1, 1]) for (const z of [-0.3, 0.03]) f.bolt([s * 0.37, 1.28, z], [0, 1, 0], 0.034, 0.028);
    }
    f.paint(PAL.A).at(0, 1.05, -0.74, 0.06, 0, 0).box(0.76, 0.12, 0.34, 0.03).pop();
    f.pop().armour(null);
  }
  // work lights
  for (const [x, y] of [[0.52, 1.36], [-0.52, 1.36], [1.36, 0.42], [-1.36, 0.42]]) {
    f.paint(PAL.FRAME).at(x, y, 0.0).cyl(0.17, 0.3, 14, 0.03).pop();
    f.paint(PAL.GLOW, { glow: 3.2 }).at(x, y, 0.14).lathe([[0.13, 0], [0.09, 0.035, 0], [0, 0.045, 0]], 12).pop();
    g.lamp(0, [x, y, 0.2], y > 1 ? 0.42 : 0.26, y > 1);
  }
  // exhausts
  for (const s of [-1, 1]) f.paint(PAL.STEEL, { rough: 0.45 }).aim([s * 0.72, 1.12, -0.6], [s * 0.2, 0.8, -0.75]).lathe([[0.1, -0.1], [0.1, 0.5], [0.13, 0.54], [0.13, 0.62], [0.09, 0.62], [0.08, 0.3]], 12).pop();

  f.bone(cutter).paint(PAL.FRAME).lathe([[0.88, -0.1], [1.02, -0.1], [1.06, -0.05], [1.06, 0.05], [1.0, 0.11], [0.88, 0.11], [0.88, -0.1]], 34);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    f.paint(PAL.STEEL, { rough: 0.2 }).at(0, 0, 0, 0, 0, a).at(1.03, 0, 0.09, 0, 0, 0).at(0, 0, 0, PI / 2, 0, 0);
    f.lathe([[0, -0.05], [0.12, -0.05], [0.185, 0], [0.12, 0.05], [0, 0.05]], 16).pop().pop().pop();
  }
  f.bone(auger).paint(PAL.FRAME).lathe([[0.12, -0.7], [0.12, 0.5], [0.05, 0.75], [0, 0.8]], 14);
  f.paint(PAL.STEEL, { rough: 0.25 });
  const turn = 2.75;
  f.shell((u, v) => {
    const a = u * turn * TAU,
      r = lerp(0.1, 0.46 - 0.18 * u, v);
    return [r * cos(a), r * sin(a), lerp(-0.6, 0.6, u) + 0.02 * v];
  }, hero ? 54 : 24, 1, 0.035, { bevel: 0 });

  arm.forEach((b, k) => {
    f.bone(b);
    f.paint(PAL.STEEL).at(0, 0, 0, 0, PI / 2, 0).cyl(0.15, 0.7, 14).pop();
    f.paint(PAL.FRAME).hexa(beam(-0.14, 0.5, 0.25, 0.2, -0.2, 0.14, -0.3, -0.02), 0.035);
    f.hexa(beam(0.3, 0.62, 0.17, 0.13, -0.42, -0.1, -0.46, -0.24), 0.03);
    f.armour([0, 1, 0.3], 0.18).paint(k % 2 ? PAL.B : PAL.A);
    f.shell((u, v) => [(v - 0.5) * lerp(0.78, 0.4, u), lerp(0.25, -0.02, u * u) + 0.06 * sqrtArch(v), lerp(-0.2, 0.78, u)], 5, 4, 0.08, { bevel: 0.07 });
    if (hero) for (const s of [-1, 1]) for (const z of [-0.05, 0.45]) f.bolt([s * 0.24, 0.24 - z * 0.12, z], [0, 1, 0.1], 0.036, 0.03);
    f.armour(null);
    f.bone(0).at(0, 0, 0, 0, 0, ang(k, K) - PI / 2);
    for (const s of [-1, 1]) f.piston([s * 0.24, 1.0, -0.42], 0, [s * 0.22, 0.1, 0.36], b, 0.085, 1.08, { matB: false });
    f.pop();

    f.bone(cone[k]).paint(PAL.FRAME, { rough: 0.38 });
    f.lathe([[0, -0.1], [0.36, -0.1], [0.5, -0.02], [0.53, 0.06], [0.5, 0.17], [0.44, 0.2], [0.42, 0.38], [0.35, 0.42], [0.31, 0.6], [0.24, 0.64], [0.17, 0.86], [0.07, 0.98], [0, 1.0]], 24);
    for (const [z, r, n, l] of [[0.07, 0.52, 13, 0.17], [0.29, 0.43, 11, 0.16], [0.5, 0.33, 9, 0.15], [0.73, 0.21, 6, 0.13], [0.92, 0.1, 3, 0.11]])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + z * 3;
        f.paint(i % 3 ? PAL.TOOTH : PAL.STEEL).toothAt(pol(r - 0.03, a, z), [cos(a), sin(a), 0.4], [-sin(a), cos(a), 0], l, 0.12, 0.085, 0.05, false);
      }
  });
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 1.3,
    animate(p, s) {
      p.r(cutter, 0, 0, s.spin * 0.7);
      p.r(auger, 0, 0, -s.spin * 1.3);
      p.m(auger, 0, 0, 0.35 * s.gape + 0.2 * s.clench);
      arm.forEach((b, k) => {
        const o = lerp(0, -0.98, s.gape) + 0.02 * sin(s.t * 13 + k * 2) * s.threat;
        p.r(b, o + 0.06 * s.clench);
        p.r(cone[k], 0, 0, s.spin * (k % 2 ? -1.9 : 1.9));
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Vortex Lamprey: suction disc, hooked rings, iris shutter
// ---------------------------------------------------------------------------
function lamprey(f: Forge, st: Strain): HeadRig {
  const g = new Rigger(),
    J = st.jaws,
    hero = f.detail === 0,
    I = 9,
    W = 6;
  g.add(-1, [0, 0, 0]);
  const rings = [0, 1, 2].map((i) => g.add(0, [0, 0, 0.36 - i * 0.24]));
  const lips: number[] = [],
    iris: number[] = [],
    w0: number[] = [],
    w1: number[] = [],
    w2: number[] = [];
  for (let k = 0; k < J; k++) {
    const a = ang(k, J);
    lips.push(g.add(0, pol(0.96, a, 0.44), [0, 0, a - PI / 2]));
  }
  for (let k = 0; k < I; k++) {
    const a = ang(k, I);
    iris.push(g.add(0, pol(0.8, a, 0.5 - k * 0.004), [0, 0, a - PI / 2]));
  }
  for (let k = 0; k < W; k++) {
    const a = ang(k, W, 0.5);
    w0.push(g.add(0, pol(1.12, a, 0.05), [-0.5, 0, a - PI / 2]));
    w1.push(g.add(w0[k], [0, 0, 0.75]));
    w2.push(g.add(w1[k], [0, 0, 0.75]));
  }
  f.bone(0).paint(PAL.FRAME);
  f.lathe([[0.5, -1.0], [0.84, -1.0], [0.9, -0.92], [0.9, -0.62], [1.0, -0.55], [1.06, -0.48], [1.06, -0.3], [1.0, -0.22], [1.0, 0.1], [1.08, 0.18], [1.08, 0.4], [1.0, 0.48], [0.92, 0.48], [0.88, 0.4]], 44);
  f.paint(PAL.GUM, { rough: 0.32 }).lathe([[0.88, 0.4], [0.8, 0.1], [0.62, -0.3], [0.36, -0.75], [0, -0.85]], 36);
  f.paint(PAL.GLOW, { glow: 0.9 }).at(0, 0, -0.5).torus(0.5, 0.05, 30, 6).pop();
  for (let k = 0; k < 8; k++) {
    const a = ang(k, 8, 0.5);
    // rim clamps
    f.paint(PAL.STEEL).at(0, 0, 0, 0, 0, a - PI / 2).boxAt(0, 1.1, 0.29, 0.16, 0.1, 0.3, 0.025);
    f.bolt([0, 1.15, 0.29], [0, 1, 0], 0.04, 0.035);
    f.pop();
    // gill louvres
    f.paint(PAL.GLOW, { glow: 1.2 }).at(0, 0, 0, 0, 0, a - PI / 2).boxAt(0, 1.0, -0.06, 0.34, 0.03, 0.2, 0).pop();
    f.armour(pol(1, a, 0), 0.22).paint(PAL.B).at(0, 0, 0, 0, 0, a - PI / 2);
    for (let q = 0; q < 3; q++) f.at(0, 1.05, 0.02 - q * 0.085, -0.6, 0, 0).box(0.42, 0.025, 0.1, 0.008).pop();
    f.pop();
    f.armour(pol(1, a, 0), 0.1).paint(PAL.A);
    f.shell((u, v) => pol(0.99 + 0.12 * u, a + (v - 0.5) * (TAU / 8) * 0.9, lerp(-0.42, -1.18, u)), 3, 3, 0.06, { bevel: 0.07 });
    f.armour(null);
  }
  for (let k = 0; k < st.eyes; k++) {
    const a = PI / 2 + (k - (st.eyes - 1) / 2) * 0.55;
    f.paint(PAL.FRAME).aim(pol(1.16, a, 0.3), [cos(a) * 0.5, sin(a) * 0.5, 1]).lathe([[0.1, -0.12], [0.12, 0], [0.09, 0.05], [0.08, 0.03]], 12);
    f.paint(PAL.GLOW, { glow: 3 }).lathe([[0.085, 0.03], [0.05, 0.07, 0], [0, 0.08, 0]], 10).pop();
    g.lamp(0, pol(1.2, a, 0.4), 0.24, k === 0);
  }
  rings.forEach((b, i) => {
    const R = 0.86 - i * 0.16,
      n = 18 - i * 3;
    f.bone(b).paint(PAL.GUM).torus(R, 0.07, 36, 8);
    f.paint(PAL.TOOTH);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + i * 0.2;
      f.toothAt(pol(R - 0.04, a, 0.05), [-cos(a), -sin(a), 0.55], [0, 0, -1], 0.3 - 0.04 * i, 0.11, 0.09, 0.45);
    }
  });
  lips.forEach((b, k) => {
    const wide = (TAU / J) * 1.14;
    const p = (u: number, v: number, o = 0): V3 => {
      const a = (v - 0.5) * wide,
        r = 0.96 + 0.3 * u * u + 0.04 * sin(PI * v) + o,
        z = 0.58 * u - 0.09 * u * Math.abs(2 * v - 1) ** 2;
      return [r * sin(a), r * cos(a) - 0.96, z + (k % 2) * 0.02];
    };
    f.bone(b).paint(k % 2 ? PAL.B : PAL.A, { rough: 0.45 });
    f.shell((u, v) => p(u, v), 5, 5, 0.075, { inner: PAL.GUM, bevel: 0.07 });
    f.paint(PAL.FRAME).at(0, 0.02, 0, 0, PI / 2, 0).cyl(0.055, 0.96 * wide * 0.9, 10).pop();
    f.paint(PAL.TOOTH);
    for (const v of [0.18, 0.5, 0.82]) {
      f.toothAt(p(0.93, v, -0.07), [0, -0.8, 0.25], [0, 0, -1], 0.2, 0.08, 0.07, 0.6, false);
      f.toothAt(p(0.5, v, -0.08), [0, -0.9, 0.1], [0, 0, -1], 0.15, 0.07, 0.06, 0.5, false);
    }
    f.bone(0).at(0, 0, 0, 0, 0, ang(k, J) - PI / 2);
    f.piston([0, 1.13, -0.1], 0, [0, 0.17, 0.34], b, 0.035, 0.88, { matB: false });
    f.pop();
  });
  iris.forEach((b) => {
    f.bone(b).paint(PAL.STEEL, { rough: 0.28 });
    // crescent shutter blade, tangent to the rim at rest
    f.shell((u, v) => {
      const a = u * 1.3,
        r = 0.8 - lerp(0.0, 0.3 * (1 - 0.65 * u * u), v);
      return [r * sin(a), r * cos(a) - 0.8, 0.03 * u + 0.02 * v];
    }, hero ? 8 : 4, 2, 0.02, { bevel: 0.05 });
    f.paint(PAL.FRAME).cyl(0.04, 0.08, 8);
  });
  for (let k = 0; k < W; k++)
    [w0[k], w1[k], w2[k]].forEach((b, i) => {
      const r = [0.075, 0.05, 0.03][i];
      f.bone(b).paint(i ? PAL.RUBBER : PAL.FRAME);
      f.tube([[0, 0, 0], [0, 0.02, 0.25], [0, 0.02, 0.5], [0, 0, 0.76]], (t) => r * (1 - 0.33 * t), 7);
      if (hero) for (let q = 1; q < 5; q++) f.at(0, 0.015, q * 0.15).torus(r, r * 0.25, 9, 5).pop();
      if (i === 2) f.paint(PAL.GLOW, { glow: 1.8 }).at(0, 0, 0.77).sphere(0.04, 7).pop();
    });
  return {
    bones: g.bones,
    lamps: g.lamps,
    reach: 0.9,
    animate(p, s) {
      lips.forEach((b, k) => {
        const w = 0.09 * sin(s.t * 2.4 + (k * TAU * 2) / J);
        p.r(b, lerp(0.62, -0.42, s.gape) + w * (0.4 + s.gape) + 0.4 * s.clench);
      });
      iris.forEach((b) => p.r(b, 0, 0, lerp(-1.12, 0.03, smooth(0.05, 0.6, s.gape))));
      rings.forEach((b, i) => {
        p.r(b, 0, 0, s.spin * 0.45 * (i % 2 ? -1 : 1));
        p.m(b, 0, 0, 0.05 * sin(s.t * 3 - i * 1.1) + 0.12 * s.gape - 0.15 * s.clench);
      });
      for (let k = 0; k < W; k++) {
        const q = s.t * 1.5 + k * 1.1;
        p.r(w0[k], 0.2 * sin(q) - 0.35 * s.gape, 0.2 * cos(q * 0.8));
        p.r(w1[k], 0.35 + 0.35 * sin(q - 0.9), 0.3 * cos(q * 0.8 - 0.9));
        p.r(w2[k], 0.35 + 0.45 * sin(q - 1.8), 0.35 * cos(q * 0.8 - 1.8));
      }
    },
  };
}

const HEADS = { reaver, kraken, scyther, bloom, titan, lamprey, maelstrom, pyre };
export function buildHead(st: Strain, detail: number) {
  const forge = new Forge(detail);
  const rig = HEADS[st.species](forge, st);
  return { forge, rig };
}
