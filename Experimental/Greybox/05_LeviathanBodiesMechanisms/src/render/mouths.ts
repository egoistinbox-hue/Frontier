import { Kit, SLOT, BIND, plate, lathe, cbox, spike, tube, loft, torus, sphere, rad, type V3, type Soup } from './kit';
import { beam, whip } from './bodies';
import { MOUTH, SKULL } from './rig';
import type { SpeciesId } from '../sim/species';

// Six heads, six ways to open. Joints are posed on the CPU each frame; every ram between the
// skull and a jaw is solved in the shader from its two anchor points, so it extends as it should.

const { A, B, STEEL, DARK, CHROME, TOOTH, ACCENT, GLOW, CABLE, GLASS } = SLOT;
const PI = Math.PI, TAU = PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Joint { p: V3; parent: number; rz: number }
export interface MouthState { t: number; gape: number; bite: number; alert: number }
export interface MouthDef {
  joints: Joint[];
  build(k: Kit): void;
  /** Four values per joint: rotation about local x, y, z, and slide along z. */
  pose(P: Float32Array, m: MouthState): void;
}
const J = (i: number) => MOUTH + i;
const radialJoint = (deg: number, r: number, z: number): Joint => ({ p: [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r, z], parent: -1, rz: rad(deg) - PI / 2 });

/** Neck: bellows and six rams from the skull to the first trunk segment. */
function neck(k: Kit, core = 0.56, R = 0.72) {
  k.bone(SKULL, 0).style(DARK, 0.7);
  k.bellows(core, k.fine ? 3 : 2, k.fine ? 22 : 10);
  for (let i = 0; i < 6; i++) {
    const c = (i / 6) * TAU + 0.3, s = i % 2 ? 1 : -1, a = c + s * 0.2, b = c - s * 0.2;
    k.style(STEEL, 1).ram([Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0.06], 0.055, 0.38);
  }
  for (const d of [75, 105, -75, -105]) k.style(d > 0 ? CABLE : DARK, 1).hose((t) => [Math.cos(rad(d)) * (R + 0.1 * Math.sin(PI * t)), Math.sin(rad(d)) * (R + 0.1 * Math.sin(PI * t))], 0.05, 5, 6);
  k.bone(SKULL);
}

/** Ring of inward hooks that turns. */
function hooks(k: Kit, R: number, z: number, n: number, len: number, w: number, speed: number, rake = 0.5) {
  k.bound(BIND.SPIN, speed, [0, 0, z], [0, 0, 1], () => {
    k.style(STEEL, 0.75).add(lathe([[R - 0.03, z - 0.09], [R + 0.05, z - 0.07], [R + 0.07, z], [R + 0.05, z + 0.07], [R - 0.03, z + 0.09], [R - 0.05, z], [R - 0.03, z - 0.09]], k.fine ? 36 : 14));
    for (let i = 0; i < n; i++) k.radial((i / n) * TAU, R - 0.02, z, () => {
      k.style(i % 2 ? TOOTH : ACCENT, 0.85);
      k.move(0, 0, 0, 0, 0, PI, () => k.add(spike(len * (i % 2 ? 1 : 0.72), w, rake, k.fine ? 6 : 4, 0.7, k.fine ? 4 : 2)));
      if (k.fine) k.style(STEEL, 0.8).add(cbox(w * 1.7, 0.07, 0.13, 0.015));
    });
  });
}
function furnace(k: Kit, z: number, r: number) {
  // A hot ring behind a turning rotor: light escapes between the blades.
  k.move(0, 0, z, 0, 0, 0, () => {
    k.style(GLOW, 0.9, 0).add(torus(r, 0.026, k.fine ? 28 : 12, 6));
    k.style(GLOW, 0.32, 0).add(lathe([[0.001, -0.11], [r * 0.94, -0.12]], 20));
    k.bound(BIND.SPIN, 2.2, [0, 0, 0], [0, 0, 1], () => {
      const m = k.fine ? 13 : 7;
      for (let i = 0; i < m; i++) k.radial((i / m) * TAU, r * 0.55, -0.03, () => k.move(0, 0, 0, 0, 0.7, 0, () => k.style(STEEL, 0.6).add(cbox(r * 0.26, r * 0.86, 0.02, 0.006))));
      k.style(ACCENT, 0.8).add(sphere(r * 0.2, k.fine ? 16 : 8, 6, 0.8, -0.2, 1));
    });
  });
}
const gullet = (k: Kit, rows: number[][]) => k.style(DARK, 0.55).add(lathe(rows, k.fine ? 36 : 14), 0.9);

/** Lamp cluster: housing, bezel, lenses. */
function lamp(k: Kit, n = 2, w = 0.16) {
  k.style(STEEL).add(cbox(w * n + 0.1, 0.2, 0.26, 0.03));
  for (let i = 0; i < n; i++) k.move((i - (n - 1) / 2) * w, 0, 0.12, 0, 0, 0, () => {
    k.style(B).add(lathe([[0.07, 0], [0.08, 0.03], [0.065, 0.035], [0.055, 0.01]], k.fine ? 14 : 8));
    k.style(GLOW, 1, 0).add(sphere(0.055, k.fine ? 12 : 6, 4, 0.5, 0, 1));
  });
}
/** Recessed eye with an iris ring, from the original demo's tracking optic. */
function optic(k: Kit, r: number) {
  const n = k.fine ? 28 : 12;
  k.style(STEEL).add(lathe([[r * 0.7, -0.4], [r, -0.34], [r * 1.05, 0], [r, 0.06], [r * 0.84, 0.08], [r * 0.78, 0.02]], n));
  if (k.fine) for (let i = 0; i < 14; i++) k.radial((i / 14) * TAU, r * 1.03, -0.14, () => k.style(DARK).add(cbox(0.03, 0.035, 0.28, 0.006)));
  k.style(ACCENT).add(torus(r * 0.88, 0.022, n, 5));
  k.style(GLASS, 1, 0).add(sphere(r * 0.78, n, 7, 0.42, 0, 1));
  k.style(GLOW, 1, 0).move(0, 0, r * 0.2, 0, 0, 0, () => k.add(torus(r * 0.5, 0.026, n, 6)));
  k.move(0, 0, r * 0.31, 0, 0, 0, () => k.add(sphere(r * 0.17, 12, 6)));
}
const pin = (k: Kit, r: number, w: number, slot: number = CHROME) => k.move(0, 0, 0, 0, PI / 2, 0, () => k.style(slot).add(lathe([[0.001, -w / 2], [r * 0.85, -w / 2], [r, -w / 2 + 0.02], [r, w / 2 - 0.02], [r * 0.85, w / 2], [0.001, w / 2]], k.fine ? 16 : 8)));

// ─────────────────────────────────────────────────────────── Hexjaw

const hexjaw: MouthDef = {
  joints: [
    ...Array.from({ length: 6 }, (_, i) => radialJoint(30 + i * 60, 1.0, 0.7)),
    ...Array.from({ length: 6 }, (_, i): Joint => ({ p: [0, 0.02, 1.0], parent: i, rz: 0 })),
    { p: [0, 0, 0.55], parent: -1, rz: 0 },
  ],
  build(k) {
    neck(k);
    const n = k.fine ? 44 : 16;
    k.style(STEEL).add(lathe([[0.55, -0.08], [0.9, -0.06], [1.0, 0.04], [1.02, 0.18], [0.97, 0.22], [0.97, 0.3], [1.06, 0.36], [1.1, 0.5], [1.1, 0.74], [1.04, 0.82], [0.92, 0.84]], n), 0.5);
    gullet(k, [[0.92, 0.84], [0.84, 0.55], [0.6, 0.1], [0.4, -0.25], [0.02, -0.26]]);
    furnace(k, -0.12, 0.42);
    // Three contra-rotating crusher rings.
    hooks(k, 0.9, 0.72, k.fine ? 20 : 12, 0.36, 0.085, 1.1);
    hooks(k, 0.74, 0.42, k.fine ? 17 : 10, 0.3, 0.075, -1.7);
    hooks(k, 0.58, 0.14, k.fine ? 14 : 8, 0.24, 0.065, 2.6);
    for (let i = 0; i < 6; i++) {
      const a = rad(i * 60);
      k.style(i % 2 ? B : A).add(plate({ a, w: rad(33), z0: 0.86, z1: -0.12, r0: 1.1, r1: 1.04, t: 0.1, b: 0.035, nu: k.fine ? 4 : 2, nv: 2, taper: [0.72, 1], crown: 0.03 }), 0.5);
      if (k.fine) for (const s of [-1, 1]) for (const z of [0.68, 0.06]) k.radial(a + s * 0.2, 1.17, z, () => k.style(STEEL).move(0, 0, 0, -PI / 2, 0, 0, () => k.bolt(0.035)));
      if (i % 2) k.radial(a, 1.27, 0.5, () => lamp(k, 2));
      else k.radial(a, 1.2, 0.3, () => {
        // Accumulator bottle feeding the arm rams.
        k.style(ACCENT).add(lathe([[0.001, -0.3], [0.07, -0.28], [0.09, -0.2], [0.09, 0.22], [0.07, 0.3], [0.03, 0.33], [0.03, 0.4]], k.fine ? 14 : 7));
      });
      const b = rad(30 + i * 60), cx = Math.cos(b), cy = Math.sin(b), tx = -cy, ty = cx;
      for (const s of [-1, 1]) {
        k.move(cx * 1.0 + tx * s * 0.33, cy * 1.0 + ty * s * 0.33, 0.7, 0, 0, b - PI / 2, () => k.style(STEEL).add(cbox(0.13, 0.36, 0.42, 0.04)));
        k.bone(SKULL, J(i)).style(STEEL).ram([cx * 1.2 + tx * s * 0.17, cy * 1.2 + ty * s * 0.17, 0.12], [s * 0.15, 0.36, 0.46], 0.075, 0.92, CHROME, ACCENT);
        k.bone(SKULL);
      }
    }
    for (let i = 0; i < 6; i++) {
      k.bone(J(i), J(i + 6));
      pin(k, 0.13, 0.9);
      k.style(STEEL).add(beam([[-0.2, 0, 0.24, 0.17], [0.05, 0.03, 0.3, 0.23], [0.5, 0.05, 0.27, 0.19], [0.84, 0.02, 0.2, 0.15], [1.0, 0.02, 0.16, 0.13]]), 0.4);
      k.style(i % 2 ? A : B).add(beam([[-0.14, 0.23, 0.2, 0.05], [0.1, 0.29, 0.33, 0.075], [0.55, 0.26, 0.27, 0.065], [0.86, 0.18, 0.15, 0.045]]), 0.4);
      if (k.fine) {
        k.style(STEEL);
        for (let j = 0; j < 6; j++) k.move(0, 0.355 - j * 0.013, 0.08 + j * 0.115, 0.08, 0, 0, () => k.add(cbox(0.42 - j * 0.03, 0.035, 0.045, 0.01)));
        for (const s of [-1, 1]) {
          k.style(DARK).add(tube([[s * 0.29, 0.1, -0.05], [s * 0.36, 0.06, 0.3], [s * 0.31, 0.04, 0.66], [s * 0.2, 0.06, 0.95]], 0.034, 7));
          k.style(ACCENT).move(s * 0.31, 0.0, 0.42, 0, 0, 0, () => k.add(cbox(0.03, 0.07, 0.52, 0.01)));
        }
      }
      for (const s of [-1, 1]) k.style(STEEL).ram([s * 0.1, 0.36, 0.34], [s * 0.1, 0.27, 0.2], 0.05, 0.75, CHROME, STEEL);
      k.move(0, 0.02, 1.0, 0, 0, 0, () => (pin(k, 0.17, 0.5, STEEL), pin(k, 0.09, 0.58, ACCENT)));
      k.bone(J(i + 6));
      k.style(B).add(beam([[-0.12, 0.04, 0.13, 0.13], [0.2, 0.09, 0.19, 0.15], [0.62, 0.02, 0.15, 0.13], [1.0, -0.16, 0.085, 0.085], [1.2, -0.32, 0.03, 0.03]], 0.4), 0.45);
      // Hooked cutting edge.
      k.style(TOOTH).add(loft([[0.12, -0.07, 0.1, 0.1], [0.55, -0.13, 0.12, 0.13], [0.95, -0.31, 0.085, 0.11], [1.22, -0.55, 0.045, 0.075], [1.38, -0.92, 0.004, 0.006]].map(([z, y, w, h]) => [[w, y + h * 0.6, z], [0, y + h, z], [-w, y + h * 0.6, z], [-w * 0.45, y - h * 0.5, z], [0, y - h * 1.25, z], [w * 0.45, y - h * 0.5, z]] as V3[]), true, (_, j) => (j === 3 || j === 4 ? 0.9 : 0)), 0.5);
      for (let j = 0; j < (k.fine ? 4 : 2); j++) k.mirror((s) => k.style(TOOTH).move(s * 0.1, -0.17 - j * 0.06, 0.2 + j * 0.22, 0.25, 0, PI + s * 0.35, () => k.add(spike(0.19 - j * 0.02, 0.055, 0.3, 5, 0.75, 3))));
      if (k.fine) k.style(GLOW, 1, 0).mirror((s) => k.move(s * 0.185, 0.09, 0.26, 0, 0, 0, () => k.add(cbox(0.02, 0.03, 0.22, 0.005))));
    }
    // The eye retracts down the throat when the jaws work.
    k.bone(J(12));
    k.move(0, 0, 0, 0, 0, 0, () => optic(k, 0.3));
  },
  pose(P, m) {
    for (let i = 0; i < 6; i++) {
      const w = Math.sin(m.t * 1.5 + i * 1.05), g = m.gape;
      P[i * 4] = mix(0.05, -0.52, g) + 0.045 * w * (1 - 0.4 * g);
      P[(i + 6) * 4] = mix(0.62, -0.06, g) + 0.07 * Math.sin(m.t * 1.5 + i * 1.05 - 0.9);
    }
    P[12 * 4 + 3] = mix(0.5, -0.45, Math.min(1, m.gape * 1.6 + (m.bite > 0 ? 1 : 0)));
  },
};

// ─────────────────────────────────────────────────────────── Lotus

const PL = 2.2, PH = 0.88;
const petalR = (v: number) => 1.1 * Math.pow(Math.max(0, 1 - Math.pow(v, 2.4)), 0.6) + 0.05;
/** Closed shell patch on the petal surface. */
function shell(v0: number, v1: number, a0: number, a1: number, o0: number, o1: number, nv: number, nu: number, pinch = 0): Soup {
  const rings: V3[][] = [];
  for (let i = 0; i <= nv; i++) {
    const v = v0 + ((v1 - v0) * i) / nv, R = petalR(v), k = 1 - pinch * v, r: V3[] = [];
    for (let j = 0; j <= nu; j++) {
      const a = (a0 + ((a1 - a0) * j) / nu) * k;
      r.push([Math.sin(a) * (R + o1), Math.cos(a) * (R + o1) - PH, v * PL]);
    }
    for (let j = nu; j >= 0; j--) {
      const a = (a0 + ((a1 - a0) * j) / nu) * k;
      r.push([Math.sin(a) * Math.max(0.01, R + o0), Math.cos(a) * Math.max(0.01, R + o0) - PH, v * PL]);
    }
    rings.push(r);
  }
  return loft(rings, true, (_, j) => (j === nu || j === nu * 2 + 1 ? 1 : 0));
}
const lotus: MouthDef = {
  joints: [
    ...[45, 135, 225, 315].map((d) => radialJoint(d, PH, 0.36)),
    { p: [0, 0, 0.1], parent: -1, rz: 0 },
    { p: [0, 0.07, 0.95], parent: 4, rz: 0 },
    { p: [0, -0.07, 0.95], parent: 4, rz: 0 },
  ],
  build(k) {
    neck(k);
    const n = k.fine ? 44 : 16;
    k.style(STEEL).add(lathe([[0.55, -0.08], [0.88, -0.06], [0.98, 0.02], [1.0, 0.2], [0.94, 0.26], [0.94, 0.34], [0.86, 0.4], [0.78, 0.38]], n), 0.5);
    k.style(ACCENT).add(torus(0.985, 0.03, n, 6));
    gullet(k, [[0.8, 0.38], [0.62, 0.1], [0.42, -0.2], [0.02, -0.22]]);
    furnace(k, -0.1, 0.5);
    hooks(k, 0.72, 0.3, k.fine ? 18 : 10, 0.2, 0.055, 0.7, 0.8);
    for (let i = 0; i < 4; i++) {
      // Gill collar with paired eye slits.
      const a = rad(i * 90);
      k.style(B).add(plate({ a, w: rad(52), z0: 0.36, z1: -0.3, r0: 0.96, r1: 1.0, t: 0.075, b: 0.03, nu: k.fine ? 5 : 2, nv: 2, back: (s) => -0.22 * (1 - Math.abs(s)) }), 0.5);
      if (i !== 3) for (const s of [-1, 1]) k.radial(a + s * 0.2, 1.05, 0.14, () => {
        k.style(STEEL).move(0, 0.01, 0, 0, s * 0.5, 0, () => k.add(cbox(0.1, 0.09, 0.3, 0.025)));
        k.style(GLOW, 1, 0).move(0, 0.05, 0.01, 0, s * 0.5, 0, () => k.add(cbox(0.03, 0.035, 0.22, 0.008)));
      });
      const b = rad(45 + i * 90), tx = -Math.sin(b), ty = Math.cos(b);
      for (const s of [-1, 1]) k.bone(SKULL, J(i)).style(STEEL).ram([Math.cos(b) * 1.08 + tx * s * 0.2, Math.sin(b) * 1.08 + ty * s * 0.2, -0.02], [s * 0.18, 0.31, 0.42], 0.065, 0.72, CHROME, ACCENT);
      k.bone(SKULL);
    }
    const al = rad(43.5), ns = k.fine ? 14 : 6, nu = k.fine ? 7 : 3;
    for (let i = 0; i < 4; i++) {
      k.bone(J(i));
      pin(k, 0.1, 0.8);
      k.style(DARK, 0.9).add(shell(0, 1, -al, al, -0.12, 0, ns, nu), 0.7);
      // Outer armour in three courses.
      for (const [q, [v0, v1]] of [[0.03, 0.31], [0.34, 0.62], [0.65, 0.95]].entries()) for (const s of [-1, 1]) {
        k.style(q === 1 ? B : A).add(shell(v0, v1, s * rad(3.5), s * rad(41), -0.01, 0.055 - q * 0.008, k.fine ? 4 : 2, k.fine ? 4 : 2), 0.6);
        if (k.fine) k.style(ACCENT).add(shell(v0 + 0.04, v1 - 0.03, s * rad(13), s * rad(20), 0.04, 0.074, 3, 1), 0.5);
      }
      k.style(STEEL).add(beam([0.02, 0.2, 0.45, 0.7, 0.92].map((v) => [v * PL, petalR(v) + 0.05 - PH, 0.07 * (1 - v * 0.6), 0.055 * (1 - v * 0.4)])), 0.5);
      // Interlocking edge teeth, then two rows of inner fangs.
      const m = k.fine ? 11 : 5;
      for (let j = 0; j < m; j++) for (const s of [-1, 1]) {
        const v = 0.16 + (0.66 * j) / (m - 1), a = s * al * 0.95, R = petalR(v) - 0.09, big = j % 2 === (s > 0 ? 0 : 1);
        k.style(TOOTH, 0.95).move(Math.sin(a) * R, Math.cos(a) * R - PH, v * PL, 0.2, 0, PI - a - s * 0.42, () => k.add(spike((big ? 0.32 : 0.2) * (1.15 - v * 0.6), 0.06, 0.35, k.fine ? 6 : 4, 0.8, k.fine ? 4 : 2)));
      }
      for (let j = 0; j < (k.fine ? 6 : 3); j++) for (const s of [-1, 1]) {
        const v = 0.14 + j * (k.fine ? 0.12 : 0.24), a = s * rad(17), R = petalR(v) - 0.11;
        k.style(TOOTH, 0.8).move(Math.sin(a) * R, Math.cos(a) * R - PH, v * PL, 0, 0, PI - a, () => k.add(spike(0.22, 0.05, 0.9, 5, 0.8, 3)));
      }
      k.style(GLOW, 1, 0).add(tube([0.08, 0.3, 0.55, 0.8].map((v): V3 => [0, petalR(v) - 0.14 - PH, v * PL]), 0.022, 5));
      if (k.fine) for (const s of [-1, 1]) k.style(CABLE).add(tube([0.04, 0.25, 0.5, 0.75, 0.9].map((v): V3 => [Math.sin(s * 0.45) * (petalR(v) - 0.13), Math.cos(0.45) * (petalR(v) - 0.13) - PH, v * PL]), 0.026, 6));
    }
    // Telescoping inner jaw on rails.
    k.bone(J(4), J(5));
    k.style(STEEL).add(cbox(0.3, 0.26, 1.3, 0.05));
    for (const s of [-1, 1]) (k.style(CHROME).add(tube([[s * 0.13, 0.15, -0.6], [s * 0.13, 0.15, 0.7]], 0.028, 8)), k.style(CHROME).add(tube([[s * 0.13, -0.15, -0.6], [s * 0.13, -0.15, 0.7]], 0.028, 8)));
    k.style(B).move(0, 0, 0.78, 0, 0, 0, () => k.add(cbox(0.42, 0.38, 0.34, 0.07)));
    k.style(GLOW, 1, 0).mirror((s) => k.move(s * 0.215, 0, 0.78, 0, 0, 0, () => k.add(cbox(0.02, 0.05, 0.2, 0.006))));
    for (const [j, s] of [[5, 1], [6, -1]] as const) {
      k.bone(J(j));
      k.move(0, 0, 0, s > 0 ? 0 : PI, s > 0 ? 0 : PI, 0, () => {
        k.style(A).add(beam([[-0.06, 0.05, 0.17, 0.07], [0.2, 0.09, 0.2, 0.09], [0.5, 0.05, 0.13, 0.06], [0.62, 0.01, 0.06, 0.03]]), 0.5);
        for (let q = 0; q < 4; q++) k.mirror((e) => k.style(TOOTH).move(e * (0.15 - q * 0.025), 0.02, 0.12 + q * 0.14, 0, 0, PI, () => k.add(spike(0.15, 0.04, 0.2, 5, 0.8, 2))));
      });
    }
  },
  pose(P, m) {
    for (let i = 0; i < 4; i++) P[i * 4] = mix(0.0, -0.9, m.gape) + 0.025 * Math.sin(m.t * 1.2 + i * 1.57) * (0.4 + m.gape);
    const out = m.bite > 0 ? Math.sin(Math.min(1, m.bite * 1.3) * PI) : 0;
    P[4 * 4 + 3] = mix(-0.35, 0.25, m.gape) + out * 1.05;
    const jaw = 0.16 + 0.32 * m.gape * (0.6 + 0.4 * Math.sin(m.t * 7)) + out * 0.2;
    P[5 * 4] = -jaw;
    P[6 * 4] = jaw;
  },
};

// ─────────────────────────────────────────────────────────── Tricone

const CA = rad(60);
const tricone: MouthDef = {
  joints: [90, 210, 330].map((d) => radialJoint(d, 0.86, 0.66)),
  build(k) {
    neck(k, 0.58, 0.76);
    const n = k.fine ? 48 : 18;
    // Shield drum with gauge cutters round the rim.
    k.style(A).add(lathe([[0.6, -0.12], [1.04, -0.1], [1.12, -0.02], [1.12, 0.3], [1.06, 0.34], [1.06, 0.4], [1.14, 0.45], [1.18, 0.55], [1.18, 0.74], [1.1, 0.82], [0.94, 0.84]], n), 0.45);
    gullet(k, [[0.94, 0.84], [0.8, 0.5], [0.55, 0.0], [0.45, -0.25], [0.02, -0.26]]);
    furnace(k, -0.12, 0.46);
    for (let i = 0; i < 12; i++) {
      const a = rad(i * 30 + 15);
      k.radial(a, 1.2, 0.64, () => {
        k.style(STEEL).add(cbox(0.2, 0.12, 0.26, 0.03));
        k.bound(BIND.SPIN, 3 + (i % 3), [0, 0.06, 0.06], [1, 0, 0], () => k.move(0, 0.06, 0.06, 0, PI / 2, 0, () => k.style(TOOTH).add(lathe([[0.001, -0.03], [0.09, -0.03], [0.13, 0], [0.09, 0.03], [0.001, 0.03]], k.fine ? 12 : 6), 0.4)));
      });
      if (k.fine) k.radial(rad(i * 30), 1.115, 0.14, () => {
        k.style(i % 2 ? B : DARK).add(cbox(0.3, 0.05, 0.26, 0.015));
        k.style(STEEL).move(0, 0.02, 0, -PI / 2, 0, 0, () => k.bolt(0.045));
      });
    }
    // Twin shredder drums behind the cones.
    for (const s of [1, -1]) k.bound(BIND.SPIN, s * 2.4, [0, s * 0.3, 0.45], [1, 0, 0], () => k.move(0, s * 0.3, 0.45, 0, PI / 2, 0, () => {
      k.style(STEEL, 0.8).add(lathe([[0.001, -0.66], [0.16, -0.66], [0.18, 0], [0.16, 0.66], [0.001, 0.66]], k.fine ? 16 : 8));
      const q = k.fine ? 9 : 5;
      for (let j = 0; j < q; j++) for (let e = 0; e < 4; e++) k.radial((e / 4) * TAU + j * 0.5, 0.14, -0.56 + (j / (q - 1)) * 1.12, () => k.style(TOOTH, 0.85).move(0, 0, 0, 0, PI / 2, 0, () => k.add(spike(0.22, 0.07, 0.6, 4, 0.55, 2))));
    }));
    k.radial(PI / 2, 1.3, 0.2, () => lamp(k, 4, 0.17));
    k.mirror((s) => {
      k.radial(PI / 2 + s * 1.15, 1.24, 0.12, () => lamp(k, 2, 0.15));
      // Dust ejector ducts.
      k.style(STEEL).add(tube([[s * 0.85, 0.6, 0.5], [s * 1.02, 0.82, 0.2], [s * 1.0, 0.9, -0.2], [s * 0.86, 0.95, -0.5]], 0.11, k.fine ? 12 : 6));
    });
    for (let i = 0; i < 3; i++) {
      const b = rad([90, 210, 330][i]), cx = Math.cos(b), cy = Math.sin(b), tx = -cy, ty = cx;
      for (const s of [-1, 1]) {
        k.move(cx * 0.94 + tx * s * 0.4, cy * 0.94 + ty * s * 0.4, 0.68, 0, 0, b - PI / 2, () => k.style(STEEL).add(cbox(0.14, 0.44, 0.44, 0.045)));
        k.bone(SKULL, J(i)).style(STEEL).ram([cx * 1.2 + tx * s * 0.27, cy * 1.2 + ty * s * 0.27, 0.12], [s * 0.24, 0.44, 0.4], 0.09, 0.95, CHROME, B);
        k.bone(SKULL);
      }
    }
    for (let i = 0; i < 3; i++) {
      k.bone(J(i));
      pin(k, 0.15, 1.0);
      k.style(STEEL).add(beam([[-0.22, 0.02, 0.3, 0.2], [0.1, 0.1, 0.4, 0.26], [0.5, 0.2, 0.38, 0.22], [0.82, 0.2, 0.28, 0.15], [0.95, 0.1, 0.2, 0.08]]), 0.4);
      k.style(B).add(beam([[-0.1, 0.32, 0.28, 0.06], [0.2, 0.42, 0.42, 0.08], [0.6, 0.45, 0.36, 0.07], [0.9, 0.36, 0.2, 0.05]]), 0.4);
      if (k.fine) {
        for (let j = 0; j < 5; j++) k.style(j % 2 ? DARK : A, 1, 0.6).move(0, 0.5 + (j === 0 || j === 4 ? -0.02 : 0), 0.16 + j * 0.13, 0, 0.5, 0, () => k.add(cbox(0.5, 0.03, 0.065, 0.008)));
        k.mirror((s) => k.style(CABLE).add(tube([[s * 0.36, 0.2, -0.1], [s * 0.46, 0.3, 0.25], [s * 0.38, 0.32, 0.65], [s * 0.2, 0.22, 0.88]], 0.04, 7)));
      }
      // Rolling cone: four rows of tungsten studs on its own bearing.
      const c: V3 = [0, 0.1, 0.72], ax: V3 = [0, -Math.sin(CA), Math.cos(CA)];
      k.bound(BIND.SPIN, 1.7, c, ax, () => k.move(c[0], c[1], c[2], CA, 0, 0, () => {
        k.style(STEEL).add(lathe([[0.001, -0.12], [0.3, -0.12], [0.5, -0.06], [0.54, 0.04], [0.5, 0.16], [0.46, 0.2], [0.4, 0.36], [0.36, 0.4], [0.27, 0.55], [0.22, 0.58], [0.1, 0.72], [0.001, 0.75]], k.fine ? 32 : 12), 0.5);
        for (const [r, z, m, h, ti] of [[0.52, 0.06, 16, 0.17, 0.25], [0.43, 0.28, 13, 0.16, 0.55], [0.31, 0.47, 9, 0.14, 0.75], [0.15, 0.65, 5, 0.12, 1.0]]) {
          const q = k.fine ? m : Math.ceil(m / 2);
          for (let j = 0; j < q; j++) k.radial((j / q) * TAU + z * 3, r - 0.02, z, () => k.style(TOOTH).move(0, 0, 0, ti, 0, 0, () => k.add(loft([[0.075, 0.055, 0], [0.065, 0.045, h * 0.55], [0.055, 0.012, h]].map(([a, d, y]) => [[a, y, d], [-a, y, d], [-a, y, -d], [a, y, -d]] as V3[]), true, () => 0.6), 0.3)));
        }
      }));
    }
  },
  pose(P, m) {
    for (let i = 0; i < 3; i++) P[i * 4] = mix(0.03, -0.6, m.gape) + 0.02 * Math.sin(m.t * 2 + i * 2.1);
  },
};

// ─────────────────────────────────────────────────────────── Sawjaw

/** Jaw half-shell: flat gum line at y = 0, vaulted above. */
const snout = (rows: number[][], flip = 1): Soup => loft(rows.map(([z, w, h, y = 0]) => [[w, 0], [w * 1.02, 0.35], [w * 0.8, 0.8], [w * 0.34, 1], [-w * 0.34, 1], [-w * 0.8, 0.8], [-w * 1.02, 0.35], [-w, 0]].map(([x, u]): V3 => [x, y + flip * u * h, z])), true, (_, j) => (j === 0 || j === 6 ? 0.8 : j === 2 || j === 4 ? 0.7 : 0));
const sawjaw: MouthDef = {
  joints: [{ p: [0, 0.1, 0.34], parent: -1, rz: 0 }, { p: [0, -0.2, 0.3], parent: -1, rz: 0 }],
  build(k) {
    neck(k, 0.52, 0.68);
    const n = k.fine ? 40 : 14;
    k.style(STEEL).add(lathe([[0.5, -0.08], [0.84, -0.06], [0.92, 0.04], [0.92, 0.3], [0.84, 0.42], [0.7, 0.46]], n), 0.5);
    gullet(k, [[0.72, 0.46], [0.56, 0.2], [0.4, -0.18], [0.02, -0.2]]);
    furnace(k, -0.1, 0.42);
    hooks(k, 0.62, 0.34, k.fine ? 14 : 8, 0.22, 0.06, 1.6, 0.6);
    k.mirror((s) => {
      // Cheek guard and swept horns.
      const a = s > 0 ? rad(8) : PI - rad(8);
      k.style(B).add(plate({ a, w: rad(58), z0: 0.62, z1: -0.34, r0: 0.95, r1: 0.94, t: 0.08, b: 0.03, nu: k.fine ? 5 : 2, nv: 2, taper: [0.55, 1] }), 0.5);
      k.move(s * 1.02, 0.0, 0.34, 0, 0, 0, () => pin(k, 0.17, 0.16, ACCENT));
      for (const [d, l] of [[62, 1.05], [32, 0.8], [-34, 0.6]] as const) k.radial(s > 0 ? rad(d) : PI - rad(d), 0.92, 0.0, () => k.style(d === 32 ? A : STEEL).move(0, 0, 0, -0.95, 0, 0, () => k.add(spike(l, 0.13, 0.25, k.fine ? 7 : 4, 0.6, 5))));
      k.bone(SKULL, J(1)).style(STEEL).ram([s * 0.9, 0.36, 0.0], [s * 0.72, -0.2, 0.5], 0.085, 1.0, CHROME, ACCENT);
      k.ram([s * 0.66, 0.62, -0.05], [s * 0.6, -0.36, 0.36], 0.06, 1.15);
      k.bone(SKULL, J(0)).ram([s * 0.42, 0.86, -0.1], [s * 0.36, 0.72, 0.42], 0.07, 0.8, CHROME, ACCENT);
      k.bone(SKULL);
    });
    k.style(A).add(plate({ a: PI / 2, w: rad(74), z0: 0.3, z1: -0.42, r0: 0.95, r1: 1.0, t: 0.08, b: 0.03, nu: 4, nv: 2, back: (s) => -0.25 * (1 - Math.abs(s)) }), 0.5);

    const chain = (y: number, dir: number, up: number) => {
      const m = k.fine ? 46 : 20;
      for (let i = 0; i < m; i++) k.bound(BIND.CHAIN, i / m, [0.12, 2.22, y], [0.76, 0.3, dir * 0.11], () => {
        k.style(STEEL, 1).add(cbox(0.06, 0.1, k.fine ? 0.09 : 0.18, 0.012));
        k.style(i % 3 ? TOOTH : ACCENT, 1).move(0.01, up * 0.05, 0, 0, 0, up > 0 ? 0 : PI, () => k.add(spike(i % 3 ? 0.17 : 0.11, 0.055, i % 3 ? -0.45 * dir * up : 0, 4, 0.5, 2)));
      });
    };
    k.bone(J(0));
    k.style(STEEL, 0.9).add(snout([[-0.15, 0.7, 0.62], [0.3, 0.84, 0.66], [0.8, 0.74, 0.52], [1.4, 0.54, 0.36], [2.0, 0.4, 0.29], [2.4, 0.33, 0.27], [2.58, 0.18, 0.16]]), 0.5);
    k.style(A).add(snout([[-0.1, 0.66, 0.24, 0.5], [0.35, 0.72, 0.28, 0.5], [0.85, 0.6, 0.22, 0.4], [1.45, 0.42, 0.17, 0.27], [1.9, 0.32, 0.13, 0.22]]), 0.4);
    k.style(B).add(snout([[2.02, 0.36, 0.2, 0.15], [2.35, 0.32, 0.2, 0.13], [2.62, 0.16, 0.14, 0.08]]), 0.4);
    chain(-0.05, 1, -1);
    k.mirror((s) => {
      // Gum rail, side armour, fangs outside the chain.
      k.style(DARK).add(tube([[s * 0.78, -0.02, 0.08], [s * 0.7, -0.02, 0.8], [s * 0.5, -0.02, 1.5], [s * 0.35, -0.02, 2.2]], 0.055, 6));
      k.style(B).add(tube([[s * 0.86, 0.2, 0.1], [s * 0.77, 0.17, 0.8], [s * 0.56, 0.13, 1.45], [s * 0.42, 0.1, 2.0]], 0.05, k.fine ? 8 : 5));
      const f = k.fine ? 9 : 5;
      for (let j = 0; j < f; j++) {
        const t = j / (f - 1), z = 0.35 + 1.95 * t, w = mix(0.82, 0.38, t);
        k.style(TOOTH).move(s * w, 0.02, z, 0, 0, PI + s * 0.12, () => k.add(spike(j === f - 1 ? 0.46 : j % 3 === 1 ? 0.36 : 0.24, 0.068, 0.35, k.fine ? 6 : 4, 0.8, 4)));
      }
      // Paired eyes under a brow.
      k.move(s * 0.66, 0.5, 0.52, 0, s * 0.95, 0, () => {
        k.move(0, 0, 0.12, 0, 0, 0, () => optic(k, 0.15));
        k.move(s * -0.27, -0.04, 0.12, 0, 0, 0, () => optic(k, 0.1));
      });
      k.style(A).add(beam([[0.2, 0.72, 0.1, 0.07], [0.6, 0.68, 0.12, 0.06], [0.95, 0.54, 0.07, 0.04]].map(([z, y, w, h]) => [z, y, w, h])), 0.4);
      k.style(ACCENT).add(tube([[s * 0.52, 0.72, 0.2], [s * 0.6, 0.7, 0.55], [s * 0.5, 0.56, 1.0]], 0.05, 6));
      if (k.fine) for (let j = 0; j < 5; j++) k.move(s * (0.72 - j * 0.045), 0.32 - j * 0.02, 0.95 + j * 0.1, 0, s * 0.3, 0, () => k.style(DARK, 0.6).add(cbox(0.08, 0.12, 0.04, 0.008)));
      k.style(DARK, 0.5).move(s * 0.13, 0.33, 2.3, -0.5, 0, 0, () => k.add(cbox(0.09, 0.05, 0.16, 0.015)));
    });
    k.bone(J(1));
    k.style(STEEL, 0.9).add(snout([[-0.12, 0.6, 0.36], [0.35, 0.74, 0.42], [0.9, 0.64, 0.34], [1.5, 0.48, 0.25], [2.05, 0.35, 0.2], [2.38, 0.16, 0.12]], -1), 0.5);
    k.style(A).add(snout([[0.1, 0.55, 0.14, -0.36], [0.6, 0.56, 0.14, -0.34], [1.2, 0.42, 0.12, -0.24], [1.8, 0.28, 0.1, -0.17]], -1), 0.4);
    chain(0.05, -1, 1);
    k.mirror((s) => {
      k.style(DARK).add(tube([[s * 0.72, 0.02, 0.1], [s * 0.64, 0.02, 0.8], [s * 0.46, 0.02, 1.5], [s * 0.32, 0.02, 2.1]], 0.05, 6));
      const f = k.fine ? 7 : 4;
      for (let j = 0; j < f; j++) {
        const t = j / (f - 1), z = 0.5 + 1.62 * t;
        k.style(TOOTH).move(s * mix(0.74, 0.34, t), 0, z, 0, 0, -s * 0.12, () => k.add(spike(j === f - 1 ? 0.38 : j % 2 ? 0.28 : 0.2, 0.06, 0.3, k.fine ? 6 : 4, 0.8, 4)));
      }
      if (k.fine) k.style(CABLE).add(tube([[s * 0.3, -0.42, 0.0], [s * 0.42, -0.46, 0.5], [s * 0.34, -0.38, 1.1], [s * 0.2, -0.28, 1.6]], 0.04, 6));
    });
    k.style(GLOW, 1, 0).add(tube([[0, -0.03, 0.2], [0, -0.03, 1.2], [0, -0.02, 1.9]], 0.03, 5));
  },
  pose(P, m) {
    const br = 0.02 * Math.sin(m.t * 1.3);
    P[0] = mix(0.02, -0.34, m.gape) + br;
    P[4] = mix(-0.03, 0.62, m.gape) - br * 1.5;
  },
};

// ─────────────────────────────────────────────────────────── Stag

const stag: MouthDef = {
  joints: [
    { p: [0.7, -0.04, 0.86], parent: -1, rz: 0 },
    { p: [-0.7, -0.04, 0.86], parent: -1, rz: 0 },
    { p: [0, 0.4, 0.86], parent: -1, rz: 0 },
    ...[0.3, -0.3].map((x): Joint => ({ p: [x, -0.34, 0.86], parent: -1, rz: 0 })),
    ...[3, 4].map((parent): Joint => ({ p: [0, 0, 0.42], parent, rz: 0 })),
  ],
  build(k) {
    neck(k, 0.44, 0.56);
    const oval = (w: number, h: number, z: number, n = k.fine ? 28 : 12) => Array.from({ length: n }, (_, j): V3 => {
      const a = (j / n) * TAU, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7, 1 / 2.7);
      return [c * w * q, s * h * q, z];
    });
    k.style(A).add(loft([oval(0.5, 0.4, -0.14), oval(0.9, 0.56, -0.04), oval(1.08, 0.66, 0.2), oval(1.1, 0.66, 0.55), oval(1.0, 0.58, 0.82), oval(0.86, 0.48, 0.9)], false), 0.7);
    gullet(k, [[0.62, 0.92], [0.55, 0.5], [0.42, 0.1], [0.3, -0.12], [0.02, -0.14]]);
    k.style(STEEL).add(loft([oval(0.88, 0.5, 0.88), oval(0.84, 0.46, 0.96), oval(0.6, 0.34, 0.94), oval(0.56, 0.32, 0.7)], false), 0.5);
    furnace(k, 0.0, 0.32);
    hooks(k, 0.46, 0.72, k.fine ? 14 : 8, 0.24, 0.06, 2.2);
    hooks(k, 0.38, 0.42, k.fine ? 11 : 7, 0.2, 0.055, -3);
    // Crown shield with a forked horn.
    k.style(B).add(plate({ a: PI / 2, w: rad(120), z0: 0.78, z1: -0.5, r0: 0.62, r1: 0.92, t: 0.07, b: 0.03, nu: k.fine ? 10 : 4, nv: 3, R: (a) => 1 / Math.sqrt((Math.cos(a) / 1.25) ** 2 + (Math.sin(a) / 1.02) ** 2), back: (s) => -0.3 * (1 - Math.abs(s)) - 0.16 * Math.cos(s * 9) }), 0.6);
    k.style(ACCENT).add(beam([[0.72, 0.66, 0.05, 0.05], [0.3, 0.84, 0.075, 0.07], [-0.3, 0.98, 0.06, 0.06], [-0.62, 1.0, 0.02, 0.02]]), 0.4);
    k.mirror((s) => {
      k.style(TOOTH).move(s * 0.34, 0.6, 0.6, 0.72, 0, -s * 0.35, () => k.add(spike(0.62, 0.095, -0.35, k.fine ? 7 : 4, 0.7, 5)));
      // Compound eye: a dome studded with lit facets, then three ocelli.
      k.move(s * 0.93, 0.27, 0.5, 0, s * 1.15, 0, () => {
        k.style(STEEL).add(torus(0.27, 0.05, k.fine ? 24 : 10, 6));
        k.style(GLASS, 1, 0).add(sphere(0.26, k.fine ? 24 : 10, 8, 0.7, 0, 1));
        k.style(GLOW, 1, 0);
        for (let r = 0; r < (k.fine ? 4 : 2); r++) for (let j = 0; j < 1 + r * 6; j++) {
          const e = r * 0.27, a = (j / (1 + r * 6)) * TAU;
          k.move(Math.sin(e) * Math.cos(a) * 0.262, Math.sin(e) * Math.sin(a) * 0.262, Math.cos(e) * 0.186, 0, 0, 0, () => k.add(sphere(0.026, 6, 4, 0.6)));
        }
      });
      for (let j = 0; j < 3; j++) k.move(s * (0.5 + j * 0.13), 0.5 - j * 0.04, 0.8 - j * 0.07, -0.4, s * 0.5, 0, () => (k.style(STEEL).add(torus(0.05, 0.018, 12, 5)), k.style(GLOW, 1, 0).add(sphere(0.042, 10, 5))));
      k.move(s * 0.7, -0.04, 0.86, 0, 0, 0, () => {
        k.style(STEEL).move(0, 0, 0, PI / 2, 0, 0, () => k.add(lathe([[0.001, -0.32], [0.17, -0.32], [0.2, -0.28], [0.2, 0.28], [0.17, 0.32], [0.001, 0.32]], k.fine ? 18 : 8)));
        k.style(ACCENT).move(0, 0, 0, PI / 2, 0, 0, () => k.add(lathe([[0.001, -0.36], [0.09, -0.36], [0.09, 0.36], [0.001, 0.36]], 10)));
      });
      const j = s > 0 ? 0 : 1;
      k.bone(SKULL, J(j)).style(STEEL).ram([s * 1.04, 0.08, 0.05], [s * 0.36, 0.09, 0.34], 0.085, 1.0, CHROME, ACCENT);
      k.ram([s * 1.02, -0.22, 0.05], [s * 0.36, -0.1, 0.34], 0.07, 1.0);
      k.bone(SKULL);
      whip(k, [s * 0.44, 0.5, 0.84], [s * 0.75, 0.85, 1.5], [s * 0.3, 0.3, -0.2], 0.05, s * 1.7, 0.4);
      k.style(B).add(plate({ a: s > 0 ? rad(-30) : PI + rad(30), w: rad(46), z0: 0.62, z1: -0.24, r0: 0.86, r1: 0.92, t: 0.06, b: 0.026, nu: 4, nv: 2, R: (a) => 1 / Math.sqrt((Math.cos(a) / 1.18) ** 2 + (Math.sin(a) / 0.72) ** 2) }), 0.5);
    });
    // Scissor mandibles.
    for (const [j, s] of [[0, 1], [1, -1]] as const) {
      k.bone(J(j));
      const rows: [number, number, number, number][] = [[-0.12, 0, 0.17, 0.2], [0.16, 0.24, 0.21, 0.23], [0.44, 0.45, 0.19, 0.2], [0.82, 0.56, 0.17, 0.17], [1.22, 0.47, 0.14, 0.14], [1.6, 0.22, 0.1, 0.1], [1.86, -0.08, 0.045, 0.055], [1.98, -0.28, 0.006, 0.01]];
      k.style(A).add(loft(rows.map(([z, x, w, h]) => [[w, h * 0.5], [w * 0.55, h], [-w * 0.35, h * 0.8], [-w * 1.15, 0], [-w * 0.35, -h * 0.8], [w * 0.55, -h], [w, -h * 0.5]].map(([a, b]): V3 => [s * (x + a), b, z])), true, (_, q) => (q === 2 || q === 3 ? 1 : 0)), 0.5);
      // Raised spine and serrated inner edge.
      k.style(B).add(tube(rows.slice(1, 7).map(([z, x, w]): V3 => [s * (x + w * 0.75), 0, z]), (t) => 0.1 * (1 - t * 0.7), k.fine ? 8 : 5));
      for (const [z, x, w, l] of [[0.5, 0.45, 0.19, 0.34], [0.72, 0.53, 0.17, 0.2], [0.94, 0.55, 0.16, 0.38], [1.14, 0.5, 0.14, 0.2], [1.34, 0.4, 0.13, 0.3], [1.54, 0.27, 0.1, 0.18]]) for (const e of k.fine ? [0.07, -0.07] : [0]) k.style(TOOTH).move(s * (x - w * 0.9), e, z, 0, 0, s * (PI / 2) + (e ? Math.sign(e) * -s * 0.16 : 0), () => k.add(spike(l * (e < 0 ? 0.75 : 1), 0.07, 0.25, 5, 0.75, 3)));
      if (k.fine) for (let q = 0; q < 5; q++) k.style(STEEL).move(s * (0.3 + q * 0.07 - q * q * 0.012), 0.21 - q * 0.012, 0.2 + q * 0.2, -PI / 2, 0, 0, () => k.bolt(0.03));
      k.style(GLOW, 1, 0).add(tube([[s * 0.36, 0.21, 0.3], [s * 0.54, 0.18, 0.8], [s * 0.45, 0.14, 1.25]], 0.016, 4));
    }
    // Labrum above, palps below.
    k.bone(J(2));
    pin(k, 0.09, 0.8);
    k.style(B).add(beam([[-0.05, 0.02, 0.36, 0.08], [0.2, 0.04, 0.4, 0.08], [0.5, -0.04, 0.28, 0.06], [0.68, -0.14, 0.12, 0.035]]), 0.4);
    for (let q = -2; q <= 2; q++) k.style(TOOTH).move(q * 0.11, -0.06, 0.5 - Math.abs(q) * 0.06, 0.3, 0, PI, () => k.add(spike(0.17, 0.045, 0.3, 5, 0.8, 2)));
    for (const j of [3, 4]) {
      k.bone(J(j), J(j + 2));
      k.style(STEEL).add(beam([[-0.05, 0, 0.08, 0.08], [0.2, -0.02, 0.1, 0.09], [0.42, 0, 0.07, 0.06]]), 0.4);
      k.ram([0, -0.12, 0.02], [0, -0.09, 0.14], 0.035, 0.42);
      k.bone(J(j + 2));
      pin(k, 0.08, 0.2, ACCENT);
      k.style(A).add(beam([[0, 0, 0.06, 0.06], [0.2, -0.03, 0.075, 0.07], [0.4, 0, 0.045, 0.045]]), 0.4);
      k.style(TOOTH).move(0, 0, 0.36, 1.1, 0, 0, () => k.add(spike(0.36, 0.055, -0.5, 5, 0.8, 4)));
    }
  },
  pose(P, m) {
    const tw = 0.03 * Math.sin(m.t * 2.3) + 0.02 * Math.sin(m.t * 5.1);
    const a = mix(-0.15, 0.5, m.gape) + tw;
    P[1] = a;
    P[5] = -a;
    P[8] = mix(0.18, -0.6, m.gape) + tw;
    for (const [i, s] of [[3, 1], [4, -1]] as const) {
      const w = Math.sin(m.t * 3.1 + s) * 0.12;
      P[i * 4] = mix(-0.1, 0.5, m.gape) + w;
      P[i * 4 + 1] = s * mix(-0.1, 0.35, m.gape);
      P[(i + 2) * 4] = mix(-0.55, -0.15, m.gape) + Math.sin(m.t * 3.1 + s + 1) * 0.18;
    }
  },
};

// ─────────────────────────────────────────────────────────── Iris

const iris: MouthDef = {
  joints: [{ p: [0, 0, 0], parent: -1, rz: 0 }],
  build(k) {
    neck(k, 0.58, 0.74);
    const n = k.fine ? 56 : 20, F = 1.32;
    k.style(A).add(lathe([[0.6, -0.1], [0.94, -0.08], [1.04, 0.02], [1.06, 0.3], [1.0, 0.34], [1.0, 0.42], [1.08, 0.46], [1.12, 0.6], [1.12, 0.86], [1.06, 0.9], [1.06, 0.96], [1.16, 1.02], [1.24, 1.1], [1.26, 1.2], [1.24, F], [1.14, F + 0.05], [1.02, F + 0.03], [0.98, F - 0.04]], n), 0.45);
    gullet(k, [[0.98, F - 0.05], [0.94, 0.9], [0.8, 0.4], [0.5, -0.05], [0.36, -0.24], [0.02, -0.25]]);
    furnace(k, -0.14, 0.38);
    k.style(ACCENT).add(torus(1.0, 0.03, n, 6));
    k.move(0, 0, 0.38, 0, 0, 0, () => k.style(ACCENT).add(torus(1.02, 0.035, n, 6)));
    // Cooling fins, sight lamps, blade pins.
    const m = k.fine ? 40 : 14;
    for (let i = 0; i < m; i++) k.radial((i / m) * TAU, 1.11, 0.72, () => k.style(B).add(cbox(k.fine ? 0.022 : 0.05, 0.12, 0.34, 0.006)));
    for (let i = 0; i < 20; i++) k.radial((i / 20) * TAU, 1.12, F + 0.02, () => {
      if (i % 2) k.style(STEEL).bolt(0.05, 0.05);
      else k.style(GLOW, 1, 0).add(sphere(0.045, k.fine ? 10 : 6, 4, 0.7, 0, 1));
    });
    // Shutter: ten curved blades swing about pins on the rim.
    const N = 10, Ra = 0.95, sw = rad(69), steps = k.fine ? 10 : 5;
    for (let i = 0; i < N; i++) k.radial((i / N) * TAU, 1.0, F - 0.02, () => k.bound(BIND.GAPE, rad(57), [0, 0, 0], [0, 0, 1], () => k.move(0, 0, -0.012 * (i % 2), 0.05, 0.035, -rad(55.5), () => {
      const rings: V3[][] = [];
      for (let q = 0; q <= steps; q++) {
        const t = q / steps, a = sw * t, x = Ra * Math.sin(a), y = -Ra * (1 - Math.cos(a)), w = 0.04 + 0.37 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)) * (1 - 0.3 * t), nx = Math.sin(a), ny = Math.cos(a), h = 0.022;
        rings.push([[w, 0], [w * 0.86, h], [-w * 0.86, h], [-w, 0], [-w * 0.86, -h], [w * 0.86, -h]].map(([u, v]): V3 => [x + nx * u, y + ny * u, v]));
      }
      k.style(i % 2 ? STEEL : B).add(loft(rings, true, (_, j) => (j === 2 || j === 3 || j === 0 || j === 5 ? 1 : 0)), 0.35);
      for (let q = 2; q < steps; q++) if (k.fine || q % 2) {
        const [x, y] = [(rings[q][3][0] + rings[q][4][0]) / 2, (rings[q][3][1] + rings[q][4][1]) / 2];
        k.style(TOOTH).move(x, y, 0, 0, 0, PI - sw * (q / steps), () => k.add(spike(0.1, 0.03, 0, 4, 0.7, 2)));
      }
      k.style(ACCENT).move(0.02, 0, 0.02, 0, 0, 0, () => k.add(lathe([[0.055, 0], [0.055, 0.03], [0.04, 0.045], [0.001, 0.045]], k.fine ? 12 : 6)));
    })));
    // Swallowing hooks line the throat behind the shutter.
    for (const [i, z] of [1.08, 0.82, 0.56, 0.3, 0.06].entries()) hooks(k, 0.93 - i * 0.1, z, (k.fine ? 24 : 12) - i * 2, 0.3 - i * 0.03, 0.06, (i % 2 ? -1 : 1) * (0.35 + i * 0.2), 1.0);
    // Eight feeler whips.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a);
      k.radial(a, 1.24, 1.16, () => k.style(STEEL).add(sphere(0.11, k.fine ? 12 : 6, 6)));
      whip(k, [c * 1.24, s * 1.24, 1.18], [c * 0.1 - s * 0.12, s * 0.1 + c * 0.12, 1.5], [c * 0.85, s * 0.85, -0.25], 0.075, i * 0.9, 0.22, i % 2 === 0);
    }
  },
  pose() {},
};

// ─────────────────────────────────────────────────────────── Centipede

const centipede: MouthDef = {
  joints: [
    { p: [0.62, -0.34, 0.02], parent: -1, rz: 0 },
    { p: [-0.62, -0.34, 0.02], parent: -1, rz: 0 },
    { p: [0.62, 0, 0.92], parent: 0, rz: 0 },
    { p: [-0.62, 0, 0.92], parent: 1, rz: 0 },
    { p: [0, 0.3, 0.12], parent: -1, rz: 0 },
    { p: [0, -0.2, 0.62], parent: -1, rz: 0 },
  ],
  build(k) {
    neck(k, 0.36, 0.46);
    const oval = (w: number, u: number, d: number, z: number, y = 0, n = k.fine ? 28 : 12) => Array.from({ length: n }, (_, j): V3 => {
      const a = (j / n) * TAU, s = Math.sin(a);
      return [Math.cos(a) * w, y + s * (s > 0 ? u : d), z];
    });
    // Cradle under the hood: a wide slot fed by rollers.
    k.style(STEEL).add(loft([oval(0.5, 0.3, 0.32, -0.12), oval(0.92, 0.32, 0.46, 0.0), oval(1.02, 0.3, 0.46, 0.45), oval(0.88, 0.26, 0.4, 0.86), oval(0.76, 0.2, 0.32, 0.9), oval(0.66, 0.2, 0.26, 0.5), oval(0.4, 0.14, 0.18, 0.1)], true), 0.6);
    k.style(GLOW, 0.8, 0).move(0, -0.02, 0.16, 0, 0, 0, () => k.add(cbox(0.7, 0.16, 0.05, 0.03)));
    for (const [y, z, w, s] of [[0.13, 0.74, 0.62, 3], [-0.17, 0.72, 0.62, -3], [0.1, 0.46, 0.55, 3.6], [-0.13, 0.44, 0.55, -3.6]]) k.bound(BIND.SPIN, s, [0, y, z], [1, 0, 0], () => k.move(0, y, z, 0, PI / 2, 0, () => {
      k.style(STEEL, 0.9).add(lathe([[0.001, -w], [0.085, -w], [0.1, 0], [0.085, w], [0.001, w]], k.fine ? 14 : 7));
      const m = k.fine ? 9 : 5;
      for (let j = 0; j < m; j++) for (let e = 0; e < 4; e++) k.radial((e / 4) * TAU + j * 0.42, 0.08, -w * 0.88 + (j / (m - 1)) * w * 1.76, () => k.style(TOOTH, 0.95).add(spike(0.13, 0.04, 0.3, 4, 0.8, 2)));
    }));
    k.mirror((s) => {
      // Eye cluster of four, cheek plate, shoulder of the venom claw.
      for (const [x, y, z, r] of [[0.86, 0.12, 0.74, 0.1], [0.97, 0.1, 0.56, 0.085], [0.9, 0.0, 0.7, 0.07], [1.0, -0.02, 0.5, 0.06]]) k.move(s * x, y, z, 0, s * 0.8, 0, () => (k.style(DARK).add(torus(r, 0.022, k.fine ? 14 : 8, 5)), k.style(GLOW, 1, 0).add(sphere(r * 0.86, k.fine ? 12 : 6, 5, 0.7, 0, 1))));
      k.style(B).add(plate({ a: s > 0 ? rad(-24) : PI + rad(24), w: rad(50), z0: 0.6, z1: -0.28, r0: 0.94, r1: 0.98, t: 0.06, b: 0.026, nu: 5, nv: 2, R: (a) => 1 / Math.sqrt((Math.cos(a) / 1.06) ** 2 + (Math.sin(a) / 0.56) ** 2) }), 0.6);
      k.move(s * 0.62, -0.36, 0.02, PI / 2, 0, 0, () => k.style(ACCENT).add(lathe([[0.001, -0.24], [0.2, -0.24], [0.25, -0.16], [0.25, 0.16], [0.2, 0.24], [0.001, 0.24]], k.fine ? 18 : 8)));
      const j = s > 0 ? 0 : 1;
      k.bone(SKULL, J(j)).style(STEEL).ram([s * 1.0, -0.18, -0.14], [s * 0.5, 0.1, 0.5], 0.075, 0.95, CHROME, ACCENT);
      k.bone(SKULL, J(4)).ram([s * 0.45, 0.3, -0.12], [s * 0.42, 0.14, 0.3], 0.06, 0.6, CHROME, ACCENT);
      k.bone(SKULL);
      // Very long antennae.
      whip(k, [s * 0.4, 0.38, 0.86], [s * 1.7, 0.9, 1.9], [s * 0.35, 0.3, -0.35], 0.07, s * 1.9, 0.5);
    });
    // Venom claws: a thick upper arm, then a sickle fang on its own elbow.
    for (const [j, s] of [[0, 1], [1, -1]] as const) {
      k.bone(J(j), J(j + 2));
      const arm = [[-0.16, 0, 0.2, 0.2], [0.14, 0.24, 0.29, 0.26], [0.5, 0.5, 0.26, 0.23], [0.92, 0.62, 0.16, 0.17]];
      k.style(B).add(loft(arm.map(([z, x, w, h]) => Array.from({ length: k.fine ? 14 : 8 }, (_, q): V3 => {
        const a = (q / (k.fine ? 14 : 8)) * TAU;
        return [s * (x + Math.cos(a) * w), Math.sin(a) * h, z];
      }))), 0.7);
      k.style(A).add(tube(arm.map(([z, x, w]): V3 => [s * (x + w * 0.72), 0.06, z]), 0.09, k.fine ? 8 : 5));
      if (k.fine) for (const [z, x] of [[0.2, 0.06], [0.46, 0.27], [0.72, 0.4]]) k.style(TOOTH).move(s * x, 0, z, 0, 0, s * (PI / 2), () => k.add(spike(0.2, 0.06, 0.2, 5, 0.8, 3)));
      k.style(STEEL).ram([s * 0.3, 0.27, 0.12], [s * 0.05, 0.16, 0.24], 0.055, 0.85, CHROME, STEEL);
      k.bone(J(j + 2));
      k.move(0, 0, 0, PI / 2, 0, 0, () => k.style(ACCENT).add(lathe([[0.001, -0.2], [0.15, -0.2], [0.17, 0], [0.15, 0.2], [0.001, 0.2]], k.fine ? 14 : 7)));
      const fang: V3[] = [[0, 0, 0], [s * 0.12, 0, 0.3], [s * 0.06, 0, 0.66], [s * -0.2, 0, 0.98], [s * -0.56, -0.02, 1.16]];
      k.style(TOOTH).add(tube(fang, (t) => 0.165 * (1 - t) ** 0.75 + 0.008, k.fine ? 9 : 5), 0.7);
      // Lit venom channel along the outside of the fang.
      k.style(GLOW, 0.9, 0).add(tube(fang.slice(0, 4).map(([x, y, z], q): V3 => [x + s * (0.15 - q * 0.035), y, z]), 0.024, 5));
    }
    // Hood.
    k.bone(J(4));
    pin(k, 0.09, 0.9);
    const hood = (z0: number, z1: number, r: number, t: number, slot: number, w: number) => k.style(slot).add(plate({ a: PI / 2, w: rad(w), z0, z1, r0: 0.98 * r, r1: 0.9 * r, t, b: 0.035, nu: k.fine ? 14 : 6, nv: k.fine ? 5 : 2, crown: 0, R: (a) => 1 / Math.sqrt((Math.cos(a) / 1.14) ** 2 + (Math.sin(a) / 0.42) ** 2), front: (s) => -0.62 * s * s, back: (s) => 0.16 * s ** 4 }), 0.8);
    k.move(0, -0.3, 0, 0, 0, 0, () => {
      hood(1.12, -0.34, 1.02, 0.09, A, 172);
      if (k.fine) (hood(0.9, -0.1, 1.09, 0.045, B, 62), hood(0.7, 0.02, 1.13, 0.04, ACCENT, 14));
    });
    for (let q = -3; q <= 3; q++) k.style(TOOTH).move(q * 0.17, -0.0 - Math.abs(q) * 0.03, 0.98 - (q * 0.2) ** 2, 0.25, 0, PI, () => k.add(spike(0.24 - Math.abs(q) * 0.02, 0.055, 0.3, 5, 0.8, 3)));
    // Lower lip.
    k.bone(J(5));
    k.style(B).add(beam([[-0.1, -0.16, 0.5, 0.07], [0.2, -0.18, 0.46, 0.07], [0.42, -0.12, 0.3, 0.05]]), 0.5);
    for (let q = -2; q <= 2; q++) k.style(TOOTH).move(q * 0.15, -0.1, 0.34 - Math.abs(q) * 0.05, -0.25, 0, 0, () => k.add(spike(0.2, 0.05, 0.3, 5, 0.8, 3)));
  },
  pose(P, m) {
    const tw = 0.025 * Math.sin(m.t * 2.1), a = mix(-0.06, 0.52, m.gape) + tw;
    P[1] = a;
    P[5] = -a;
    const e = mix(-0.5, 0.12, m.gape) + 0.05 * Math.sin(m.t * 2.1 - 0.8);
    P[9] = e;
    P[13] = -e;
    P[16] = mix(0.02, -0.52, m.gape) + tw * 0.5;
    P[20] = mix(-0.05, 0.42, m.gape);
  },
};

export const MOUTHS: Record<SpeciesId, MouthDef> = { hexjaw, lotus, tricone, sawjaw, stag, iris, centipede };
