import { lerp, TAU } from "../core/util";
import { Forge, PAL, pol, type V3 } from "./forge";
import { SPECIES, type Strain } from "./species";

const { PI, sin, cos } = Math;
const arch = (v: number) => Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2));

/**
 * Body modules. Bone 0 is the segment itself, bone 1 the next one toward the
 * tail, so everything that bridges the joint (rams, hoses, bellows, sail) is
 * attached to both and works on its own as the spine bends.
 */

/** Vertebra, ball joint and structural hoop shared by most species. */
function spine(f: Forge, L: number, r: number, hoop: number, seg = 14) {
  if (f.detail > 1) return;
  f.paint(PAL.FRAME).lathe([[0, -L * 0.42], [r * 0.45, -L * 0.42], [r * 0.55, -L * 0.34], [r * 0.95, -L * 0.28], [r, -L * 0.14], [r * 0.7, -L * 0.06], [r * 0.7, L * 0.1], [r * 1.05, L * 0.16], [r * 1.05, L * 0.32], [r * 0.6, L * 0.4], [0, L * 0.42]], seg);
  f.paint(PAL.STEEL).at(0, 0, -L * 0.5).sphere(r * 0.48, 10).pop();
  if (hoop > 0) f.paint(PAL.FRAME).lathe([[hoop - 0.17, -0.15], [hoop - 0.03, -0.15], [hoop, -0.11], [hoop, 0.11], [hoop - 0.03, 0.15], [hoop - 0.17, 0.15], [hoop - 0.17, -0.15]], 28);
}
function webs(f: Forge, n: number, r0: number, r1: number, w = 0.07, d = 0.18) {
  if (f.detail > 0) return;
  f.paint(PAL.FRAME);
  for (let k = 0; k < n; k++) f.at(0, 0, 0, 0, 0, (k / n) * TAU + 0.2).boxAt((r0 + r1) / 2, 0, 0, r1 - r0, w, d, 0.015).pop();
}

function reaverSeg(f: Forge, st: Strain, heavy: boolean) {
  const L = SPECIES.reaver.pitch,
    P = st.plates,
    hero = f.detail === 0;
  spine(f, L, 0.36, 0.89);
  webs(f, 8, 0.3, 0.74);
  if (f.detail < 2) f.paint(PAL.GLOW, { glow: 0.9 }).at(0, 0, 0.2).torus(0.64, 0.024, 28, 6).pop();
  for (let k = 0; k < 4; k++) {
    const a = PI / 4 + (k * PI) / 2;
    f.piston(pol(0.58, a, -0.1), 0, pol(0.58, a, 0.12), 1, 0.058, L - 0.22);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.15;
    f.hose(pol(0.76, a, -0.13), 0, pol(0.76, a, 0.13), 1, k % 3 ? 0.032 : 0.046, -0.5);
  }
  for (let k = 0; k < P; k++) {
    const a = PI / 2 + (k * TAU) / P,
      half = (TAU / P) * 0.465;
    f.armour(pol(1, a, 0), 0.15).paint(heavy && k % 2 === 0 ? PAL.B : PAL.A);
    f.shell((u, v) => pol(0.95 + 0.15 * u + 0.03 * arch(v), a + (v - 0.5) * 2 * half, lerp(0.46, -0.62, u) - 0.07 * u * arch(v)), 4, 4, 0.075, { bevel: 0.06 });
    if (f.detail < 2) {
      f.paint(heavy ? PAL.FRAME : PAL.A);
      if (heavy && hero) {
        f.at(0, 0, 0, 0, 0, a - PI / 2);
        for (let q = 0; q < 4; q++) f.at(0, 1.08 + q * 0.012, 0.16 - q * 0.12, -0.35, 0, 0).box(half * 1.0, 0.035, 0.09, 0.01).pop();
        f.pop();
      } else f.shell((u, v) => pol(1.04 + 0.07 * u, a + (v - 0.5) * half * 1.05, lerp(0.24, -0.34, u)), 2, 3, 0.05, { bevel: 0.1 });
    }
    for (const s of [-1, 1]) for (const z of [0.34, -0.44]) f.bolt(pol(1.0 + (z < 0 ? 0.105 : 0.02), a + s * half * 0.74, z), pol(1, a, 0), 0.032, 0.026);
    const spike = k === 0 || (st.spikes > 1 && (k === 1 || k === P - 1)) || (st.spikes > 2 && k % 2 === 0 && heavy);
    if (spike) {
      const l = (k === 0 ? 0.78 : 0.56) * st.crest * (heavy ? 1.25 : 0.85);
      f.paint(PAL.TOOTH).toothAt(pol(1.08, a, -0.16), [cos(a) * 0.74, sin(a) * 0.74, -0.67], [0, 0, -1], l, 0.22, 0.15, 0.28);
    }
    f.armour(null);
  }
}

/** Flat oar blade growing sideways from its hinge. */
function oar(f: Forge, s: number, span: number, chord: number, sweep: number, th = 0.045) {
  f.shell(
    (u, v) => {
      const t = s > 0 ? v : 1 - v,
        c = chord * (1 - 0.5 * t * t);
      return [s * t * span, 0.05 * arch(u) * (1 - t), lerp(c * 0.6, -c, u) - sweep * t * t];
    },
    3,
    5,
    th,
    { bevel: 0.06 },
  );
}

function krakenSeg(f: Forge, st: Strain, heavy: boolean) {
  const L = SPECIES.kraken.pitch,
    hero = f.detail === 0;
  spine(f, L, 0.34, 0.86);
  webs(f, 6, 0.28, 0.7);
  for (let k = 0; k < 4; k++) f.piston(pol(0.56, PI / 4 + (k * PI) / 2, -0.08), 0, pol(0.56, PI / 4 + (k * PI) / 2, 0.1), 1, 0.05, L - 0.18);
  for (let k = 0; k < 4; k++) f.hose(pol(0.72, (k / 4) * TAU, -0.12), 0, pol(0.72, (k / 4) * TAU, 0.12), 1, 0.036, -0.5);
  // fluted mantle: belly, flanks, back
  const plate = (a0: number, a1: number, pal: number, r: number, z1: number, tip: number, flutes: number, g = 0.12) => {
    f.armour(pol(1, (a0 + a1) / 2, 0), g).paint(pal, { rough: 0.33 });
    f.shell((u, v) => pol(r + 0.11 * u + 0.03 * Math.abs(sin(v * PI * flutes)) * (0.4 + 0.6 * u), lerp(a0, a1, v), lerp(0.4, z1, u) - tip * u * u * arch(v)), 3, flutes * 2, 0.06, { bevel: 0.05 });
  };
  plate(-PI * 0.84, -PI * 0.16, PAL.B, 0.89, -0.4, 0.08, 3, 0.08);
  plate(-PI * 0.2, PI * 0.2, PAL.A, 0.93, -0.46, 0.16, 3);
  plate(PI * 0.8, PI * 1.2, PAL.A, 0.93, -0.46, 0.16, 3);
  plate(PI * 0.13, PI * 0.87, heavy ? PAL.B : PAL.A, 0.97, -0.5, 0.22, 5, 0.16);
  f.armour(null);
  for (const s of [-1, 1]) {
    if (f.detail < 2)
      for (let q = 0; q < 3; q++) {
        const a = s > 0 ? 0.34 - q * 0.2 : PI - 0.34 + q * 0.2,
          p = pol(1.03 + (q === 1 ? 0.01 : 0), a, 0.06 - q * 0.14);
        f.armour([s, 0, 0], 0.12).paint(PAL.FRAME).aim(p, pol(1, a, 0)).lathe([[0.062, -0.02], [0.062, 0.02], [0.046, 0.026], [0.042, 0.012]], 9);
        f.paint(PAL.GLOW, { glow: 1.6 }).lathe([[0.044, 0.01], [0.025, 0.026, 0], [0, 0.03, 0]], 7).pop().armour(null);
      }
    // one oar per side per segment; the phase lag along the body makes the ripple
    f.paint(PAL.FRAME).at(s * 0.98, -0.1, 0, 0, PI / 2, 0).cyl(0.11, 0.16, 10).pop();
    f.fin([s * 1.03, -0.1, 0], 0.36 * s, -0.1 * s, 0, () => {
      f.paint(heavy ? PAL.A : PAL.B, { rough: 0.36 });
      oar(f, s, heavy ? 1.25 : 1.05, 0.46, 0.42);
      f.paint(PAL.STEEL).tube([[0, 0.03, 0.12], [s * 0.55, 0.05, -0.02], [s * (heavy ? 1.16 : 0.96), 0.03, -0.34]], 0.024, 5);
    });
  }
  if (heavy) {
    for (const s of [-1, 1]) {
      f.armour([s * 0.4, 1, -0.3], 0.3).paint(PAL.TOOTH).toothAt([s * 0.3, 1.02, -0.02], [s * 0.34, 0.8, -0.72], [0, 0, -1], 0.95 * st.crest, 0.17, 0.12, 0.3).armour(null);
      if (hero) f.paint(PAL.FRAME).aim([s * 0.72, 0.78, 0.0], [s * 0.6, 0.6, -0.55]).lathe([[0.075, -0.05], [0.09, 0], [0.09, 0.2], [0.11, 0.23], [0.11, 0.3], [0.07, 0.3], [0.06, 0.1]], 10).pop();
      // clamp feet
      f.paint(PAL.STEEL, { rough: 0.24 }).aim([s * 0.42, -0.9, -0.02], [s * 0.2, -1, 0], [0, 0, 1]).lathe([[0.09, 0], [0.16, 0], [0.19, 0.06], [0.15, 0.11], [0.09, 0.08]], 12).pop();
    }
  }
}

function maelstromSeg(f: Forge, _st: Strain, heavy: boolean) {
  const L = SPECIES.maelstrom.pitch,
    hero = f.detail === 0;
  // ribbed hose running through the whole body
  const rib: [number, number, number][] = [];
  const n = 9;
  for (let k = 0; k <= n; k++) rib.push([k % 2 ? 0.86 : 0.75, 0.22 - ((L + 0.08) * k) / n, Math.max(0, Math.min(1, (k / n - 0.3) / 0.7))]);
  f.paint(PAL.RUBBER, { rough: 0.5 }).bellows(rib, 0, 1, [0, 0, L], 26);
  if (!heavy) {
    // nested cowl: wide at the back so the next one has room to swing inside it
    f.paint(PAL.A, { rough: 0.38 }).lathe([[1.08, -0.46], [1.13, -0.42], [1.11, -0.3], [0.96, 0.27], [0.9, 0.34], [0.85, 0.3], [1.0, -0.28], [1.03, -0.45], [1.08, -0.46]], 34);
    f.paint(PAL.B).at(0, 0, -0.2).torus(1.09, 0.026, 34, 6).pop();
    if (hero) {
      f.paint(PAL.FRAME);
      for (let k = 0; k < 12; k++) f.at(0, 0, 0, 0, 0, (k / 12) * TAU).at(1.06, 0, -0.02, 0, -0.26, 0).box(0.05, 0.09, 0.36, 0.012).pop().pop();
      for (let k = 0; k < 12; k++) f.bolt(pol(1.13, ((k + 0.5) / 12) * TAU, -0.36), pol(1, ((k + 0.5) / 12) * TAU, 0), 0.03, 0.026);
    }
  } else {
    // filter drum: slotted cage around a glowing core, louvres that open to vent
    f.paint(PAL.FRAME);
    for (const z of [0.27, -0.3]) f.lathe([[0.86, z - 0.07], [1.08, z - 0.07], [1.13, z - 0.03], [1.13, z + 0.03], [1.08, z + 0.07], [0.86, z + 0.07], [0.86, z - 0.07]], 34);
    f.paint(PAL.GLOW, { glow: 0.55 }).lathe([[0.88, -0.24], [0.88, 0.22]], 22);
    f.paint(PAL.STEEL);
    const m = hero ? 26 : 12;
    for (let k = 0; k < m; k++) f.at(0, 0, 0, 0, 0, (k / m) * TAU).boxAt(1.0, 0, -0.01, 0.1, 0.05, 0.46, 0.008).pop();
    for (let k = 0; k < 4; k++) {
      const a = PI / 4 + (k * PI) / 2;
      for (let q = 0; q < 3; q++) f.armour(pol(1, a, 0), 0.34).paint(PAL.B, { rough: 0.38 }).at(0, 0, 0, 0, 0, a - PI / 2).at(0, 1.13, 0.13 - q * 0.15, -0.5, 0, 0).box(0.62, 0.04, 0.18, 0.012).pop().pop();
      f.armour(null);
      f.paint(PAL.FRAME).aim(pol(1.06, a + PI / 4, -0.12), [cos(a + PI / 4) * 0.55, sin(a + PI / 4) * 0.55, -0.85]).lathe([[0.1, -0.12], [0.12, 0], [0.12, 0.3], [0.15, 0.34], [0.15, 0.44], [0.1, 0.44], [0.08, 0.12]], 12).pop();
    }
  }
  // external ducts bridge every joint
  for (const a of [PI * 0.32, PI * 0.68, PI * 1.28, PI * 1.72]) f.hose(pol(1.14, a, -0.06), 0, pol(1.14, a, 0.1), 1, 0.085, -0.45, 8);
  f.armour([0, 1, 0], 0.2).paint(heavy ? PAL.A : PAL.B, { rough: 0.38 });
  f.shell((u, v) => pol(1.15 + 0.07 * u + 0.05 * arch(v), PI / 2 + (v - 0.5) * lerp(0.62, 0.34, u), lerp(0.24, -0.5, u)), 3, 3, 0.06, { bevel: 0.08 });
  f.paint(PAL.FRAME).boxAt(0, 1.27, -0.1, 0.09, 0.12, 0.42, 0.03, [0.6, 0.6]);
  f.armour(null);
}

function pyreSeg(f: Forge, st: Strain, heavy: boolean) {
  const L = SPECIES.pyre.pitch,
    hero = f.detail === 0;
  spine(f, L, 0.36, 0);
  if (f.detail < 2) f.paint(PAL.FRAME).lathe([[0.4, -0.34], [0.62, -0.34], [0.66, -0.3], [0.66, 0.3], [0.62, 0.34], [0.4, 0.34]], 20);
  // heated core, seen through the gaps between the fins
  f.paint(PAL.GLOW, { glow: 0.2 }).lathe([[0.69, -0.3], [0.69, 0.3]], 20);
  const arc0 = -PI * 0.12,
    arc1 = PI * 1.12,
    fins = hero ? 6 : f.detail === 1 ? 4 : 3;
  for (let k = 0; k < fins; k++) {
    const z = 0.29 - (0.58 * k) / (fins - 1);
    f.paint(k % 3 === 2 ? PAL.STEEL : PAL.FRAME, { rough: 0.4 }).lathe([[0.6, z - 0.02], [1.02, z - 0.02], [1.05, z], [1.02, z + 0.02], [0.6, z + 0.02]], 30, { a0: arc0, a1: arc1 });
  }
  for (let k = 0; k < 3; k++) f.piston(pol(0.54, -PI / 2 + (k - 1) * 0.9, -0.14), 0, pol(0.54, -PI / 2 + (k - 1) * 0.9, 0.14), 1, 0.055, L - 0.28);
  // belly skid
  f.armour([0, -1, 0], 0.12).paint(PAL.B).shell((u, v) => pol(0.93 + 0.08 * u, lerp(PI * 1.14, PI * 1.86, v), lerp(0.4, -0.5, u)), 3, 6, 0.07, { bevel: 0.05 });
  // shoulder plates sit proud of the fins
  for (const a of [PI * 0.5, PI * 0.22, PI * 0.78]) {
    const top = a === PI * 0.5;
    f.armour(pol(1, a, 0), top ? 0.24 : 0.16).paint(top === heavy ? PAL.B : PAL.A);
    f.shell((u, v) => pol(1.08 + 0.09 * u + 0.035 * arch(v), a + (v - 0.5) * lerp(0.74, top ? 0.4 : 0.6, u), lerp(0.36, -0.56, u) - 0.08 * u * arch(v)), 3, 4, 0.07, { bevel: 0.07 });
    if (hero) for (const s of [-1, 1]) f.bolt(pol(1.12, a + s * 0.26, 0.24), pol(1, a, 0), 0.034, 0.03);
    f.armour(null);
  }
  for (const s of [-1, 1]) {
    // flank fuel drums joined by flexible lines
    f.armour([s, -0.3, 0], 0.2).paint(PAL.B).at(s * 1.02, -0.36, 0).cyl(0.2, 0.52, 16, 0.045).pop();
    f.paint(PAL.STEEL);
    for (const z of [-0.15, 0.15]) f.at(s * 1.02, -0.36, z).torus(0.206, 0.02, 14, 5).pop();
    f.armour(null);
    f.hose([s * 1.02, -0.36, -0.22], 0, [s * 1.02, -0.36, 0.22], 1, 0.052, -0.4);
    f.hose([s * 0.8, 0.0, -0.2], 0, [s * 0.8, 0.0, 0.2], 1, 0.036, -0.4);
  }
  if (heavy) {
    for (const s of [-1, 1]) {
      f.aim([s * 0.3, 1.06, 0.02], [s * 0.26, 0.85, -0.62]);
      f.paint(PAL.STEEL, { rough: 0.44 }).lathe([[0.12, -0.1], [0.12, 0.6 * st.crest], [0.15, 0.64 * st.crest], [0.15, 0.78 * st.crest], [0.1, 0.78 * st.crest], [0.09, 0.3]], 12);
      f.paint(PAL.GLOW, { glow: 0.8 }).lathe([[0.09, 0.32], [0, 0.34]], 8).pop();
      f.paint(PAL.TOOTH).toothAt([s * 0.96, 0.32, -0.1], [s * 0.85, 0.28, -0.6], [0, 0, -1], 0.62 * st.crest, 0.17, 0.12, 0.25);
    }
  }
}

function scytherSeg(f: Forge, st: Strain, heavy: boolean) {
  const L = SPECIES.scyther.pitch,
    hero = f.detail === 0;
  if (f.detail < 2) {
    f.at(0, 0, 0, 0, 0, 0, [1, 0.62, 1]);
    spine(f, L, 0.4, 0, 14);
    f.pop();
    f.paint(PAL.FRAME).loft([0.3, 0.12, -0.12, -0.3].map((z, i) => Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * TAU,
        q = i === 0 || i === 3 ? 0.88 : 0.96;
      return [cos(a) * 0.94 * q, sin(a) * 0.4 * q, z] as V3;
    })), { smooth: true, capA: true, capB: true });
  }
  for (const s of [-1, 1]) {
    f.piston([s * 0.52, 0.05, -0.28], 0, [s * 0.52, 0.05, 0.28], 1, 0.055, L - 0.56);
    f.piston([s * 0.2, 0.2, -0.28], 0, [s * 0.2, 0.2, 0.28], 1, 0.04, L - 0.56);
    f.hose([s * 0.7, -0.12, -0.28], 0, [s * 0.7, -0.12, 0.28], 1, 0.04, -0.5);
    f.hose([s * 0.34, -0.2, -0.28], 0, [s * 0.34, -0.2, 0.28], 1, 0.032, -0.5);
  }
  f.armour([0, 1, 0], 0.16).paint(PAL.A);
  f.shell((u, v) => {
    const a = lerp(-0.16, PI + 0.16, v),
      k = 1 + 0.07 * u;
    return [cos(a) * 1.14 * k, 0.03 + Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.66) * 0.5 * k, lerp(0.52, -0.6, u) - 0.12 * u * Math.abs(cos(a)) ** 3];
  }, 4, 10, 0.07, { bevel: 0.045 });
  f.armour([0, 1, 0], 0.24).paint(PAL.B);
  f.shell((u, v) => {
    const a = lerp(PI * 0.3, PI * 0.7, v);
    return [cos(a) * (heavy ? 1.2 : 0.9), 0.1 + Math.pow(sin(a), 0.66) * 0.5 + 0.02 * u, lerp(0.36, -0.52, u)];
  }, 3, 4, 0.05, { bevel: 0.07 });
  if (hero) {
    f.paint(PAL.FRAME);
    for (const s of [-1, 1]) {
      f.boxAt(s * 0.6, 0.53, -0.06, 0.06, 0.07, 0.74, 0.018);
      for (const z of [0.36, -0.36]) f.bolt([s * 0.82, 0.42, z], [s * 0.4, 1, 0], 0.034, 0.028);
    }
    for (let q = 0; q < 3; q++) f.boxAt(0, 0.66, 0.2 - q * 0.16, 0.34, 0.03, 0.05, 0.01);
  }
  for (const s of [-1, 1]) {
    f.paint(PAL.TOOTH).toothAt([s * 1.12, 0.05, -0.4], [s * 0.72, 0.1, -0.75], [0, 0, -1], (heavy ? 0.62 : 0.4) * st.crest, 0.16, 0.09, 0.2);
    if (heavy) f.toothAt([s * 0.42, 0.54, -0.2], [s * 0.3, 0.85, -0.6], [0, 0, -1], 0.5 * st.crest, 0.13, 0.1, 0.3);
  }
  f.armour([0, -1, 0], 0.14).paint(PAL.FRAME);
  f.shell((u, v) => {
    const a = lerp(PI * 1.14, PI * 1.86, v);
    return [cos(a) * 0.98, 0.02 + sin(a) * 0.46, lerp(0.4, -0.52, u)];
  }, 3, 6, 0.05, { bevel: 0.05 });
  f.armour(null);
  // legs: turret, femur with ram, bladed tibia
  for (const s of [-1, 1]) {
    f.paint(PAL.FRAME).at(s * 0.98, -0.14, 0.02, 0, PI / 2, 0).cyl(0.21, 0.26, 14, 0.03).pop();
    if (f.detail < 2) f.paint(PAL.GLOW, { glow: 1.2 }).at(s * 1.08, -0.14, 0.02, 0, PI / 2, 0).torus(0.15, 0.018, 16, 5).pop();
    const l1 = 0.86,
      l2 = l1 * 1.35;
    f.leg(
      [s * 1.08, -0.14, 0.02],
      s * 2.12,
      -0.9,
      s > 0 ? 0 : 0.5,
      l1,
      () => {
        f.paint(PAL.FRAME).hexa([[-0.09, -0.09, -0.05], [0.09, -0.09, -0.05], [-0.1, 0.11, -0.05], [0.1, 0.11, -0.05], [-0.07, -0.06, l1], [0.07, -0.06, l1], [-0.07, 0.07, l1], [0.07, 0.07, l1]], 0.018);
        f.paint(PAL.A).shell((u, v) => [(v - 0.5) * lerp(0.3, 0.2, u), 0.13 + 0.06 * arch(v), lerp(0.05, l1 - 0.04, u)], 3, 3, 0.04, { bevel: 0.07 });
        f.paint(PAL.STEEL).at(0, -0.12, l1 * 0.45).cyl(0.035, l1 * 0.7, 8).pop();
        f.paint(PAL.STEEL).at(0, 0, l1, 0, PI / 2, 0).cyl(0.1, 0.24, 12).pop();
      },
      () => {
        f.paint(PAL.FRAME).loft([[0, 0.085, 0.1], [0.2, 0.09, 0.12], [0.62, 0.06, 0.08], [l2 * 0.8, 0.04, 0.05]].map(([z, w, h]) => [[w, -h, z], [w, h * 0.5, z], [0, h * 1.25, z], [-w, h * 0.5, z], [-w, -h, z]] as V3[]), { capB: true });
        f.paint(PAL.TOOTH).at(0, 0, l2 * 0.72).tooth(l2 * 0.32, 0.11, 0.12, -0.12).pop();
        f.paint(PAL.B).shell((u, v) => [(v - 0.5) * lerp(0.22, 0.1, u), 0.15 - 0.05 * u + 0.03 * arch(v), lerp(0.05, l2 * 0.62, u)], 3, 2, 0.035, { bevel: 0.08 });
      },
    );
  }
}

function bloomSeg(f: Forge, st: Strain, heavy: boolean) {
  const L = SPECIES.bloom.pitch,
    hero = f.detail === 0;
  spine(f, L, 0.32, 0.8);
  if (hero) {
    f.paint(PAL.RUBBER, { rough: 0.35 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + 0.17;
      f.hose(pol(0.72 - (k % 3) * 0.06, a, -0.1), 0, pol(0.72 - (k % 3) * 0.06, a, 0.1), 1, 0.05 - (k % 3) * 0.008, -0.5);
    }
  }
  for (let k = 0; k < 3; k++) f.piston(pol(0.55, PI / 2 + PI / 3 + (k * TAU) / 3, -0.08), 0, pol(0.55, PI / 2 + PI / 3 + (k * TAU) / 3, 0.1), 1, 0.045, L - 0.18);
  for (let k = 0; k < 3; k++) {
    const a = PI / 2 + (k * TAU) / 3,
      b = a + PI / 3;
    // embers hidden under the shingles, revealed by flaring
    if (f.detail < 2) f.paint(PAL.GLOW, { glow: 1.4 }).at(0, 0, 0.05).torus(0.86, 0.022, 10, 5, a - 0.42, a + 0.42).pop();
    f.armour(pol(1, b, -0.2), 0.2).paint(PAL.B, { rough: 0.34 });
    f.shell((u, v) => pol(0.89 + 0.1 * u + 0.03 * arch(v), b + (v - 0.5) * 2 * lerp(0.56, 0.3, u * u), lerp(0.4, -0.62, u)), 3, 4, 0.055, { bevel: 0.06 });
    f.armour(pol(1, a, -0.25), 0.46).paint(PAL.A, { rough: 0.28 });
    f.shell((u, v) => pol(0.95 + 0.17 * u + 0.09 * (1 - Math.abs(2 * v - 1)) * (1 - 0.5 * u), a + (v - 0.5) * 2 * lerp(0.74, 0.07, Math.pow(u, 1.5)), lerp(0.44, -1.12, u)), 6, 4, 0.05, { bevel: 0.045 });
    if (hero) {
      f.paint(PAL.STEEL);
      f.tube([0, 0.3, 0.6, 0.9].map((u) => pol(1.045 + 0.15 * u, a, lerp(0.34, -0.96, u))), 0.016, 5);
      f.paint(PAL.FRAME);
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) f.at(0, 0, 0, 0, 0, a - PI / 2 + s * (0.36 - q * 0.07)).boxAt(0, 1.0 + q * 0.03, 0.18 - q * 0.17, 0.05, 0.03, 0.12, 0.008).pop();
    }
    f.armour(null);
  }
  if (heavy) {
    f.armour([0, 1, -0.4], 0.5).paint(PAL.STEEL, { rough: 0.2 }).toothAt([0, 1.02, 0.05], [0, 0.72, -0.72], [0, 0, -1], 1.25 * st.crest, 0.07, 0.24, 0.3);
    for (const s of [-1, 1]) f.armour([s, -0.4, -0.4], 0.4).toothAt(pol(1.02, s > 0 ? -0.42 : PI + 0.42, 0), [s * 0.7, -0.3, -0.7], [0, 0, -1], 0.9 * st.crest, 0.06, 0.18, 0.3);
    f.armour(null);
  }
}

function titanSeg(f: Forge, _st: Strain, heavy: boolean) {
  const L = SPECIES.titan.pitch,
    hero = f.detail === 0;
  f.paint(PAL.FRAME).lathe([[0.55, -0.4], [0.88, -0.4], [0.97, -0.32], [0.97, 0.32], [0.88, 0.4], [0.55, 0.4]], 8, { flat: true, a0: PI / 8, a1: PI / 8 + TAU });
  f.paint(PAL.RUBBER).bellows([[0.8, -0.38, 0], [0.88, -0.42, 0.12], [0.76, -0.46, 0.33], [0.88, -0.5, 0.55], [0.76, -0.54, 0.78], [0.86, -0.58, 0.9], [0.8, -0.62, 1]], 0, 1, [0, 0, L], 24);
  for (let k = 0; k < 4; k++) f.piston(pol(0.93, (k * PI) / 2 + PI / 8, -0.36), 0, pol(0.93, (k * PI) / 2 + PI / 8, 0.36), 1, 0.06, L - 0.72);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU,
      shoe = k % 2 === 1;
    f.at(0, 0, 0, 0, 0, a - PI / 2);
    if (shoe) {
      // gripper shoe: extends to brace against tunnel walls
      f.armour([0, 1, 0], 0.34);
      f.paint(PAL.FRAME);
      for (const z of [-0.18, 0.18]) f.at(0, 0.92, z, PI / 2, 0, 0).cyl(0.07, 0.34, 10).pop();
      f.paint(heavy ? PAL.B : PAL.A).at(0, 1.03, 0).box(0.66, 0.15, 0.7, 0.04).pop();
      f.paint(PAL.STEEL, { rough: 0.35 });
      const n = f.detail > 0 ? 3 : 6;
      for (let q = 0; q < n; q++) f.at(0, 1.135, -0.28 + (q * 0.56) / (n - 1)).box(0.62, 0.09, 0.055, 0.014).pop();
    } else {
      f.armour([0, 1, 0], 0.12).paint(k % 4 === 0 ? PAL.A : PAL.B);
      f.at(0, 0.945, 0).box(0.6, 0.1, 0.62, 0.035).pop();
      if (hero) {
        f.paint(PAL.FRAME);
        if (k % 4 === 0) for (let q = -2; q <= 2; q++) f.boxAt(0, 1.0, q * 0.1, 0.44, 0.045, 0.045, 0.01);
        else {
          f.paint(PAL.A);
          for (let q = -2; q <= 2; q++) f.at(q * 0.115, 1.0, 0, 0, 0.55, 0).box(0.05, 0.015, 0.56, 0.004).pop();
        }
        for (const s of [-1, 1]) for (const z of [-0.25, 0.25]) f.bolt([s * 0.25, 0.995, z], [0, 1, 0], 0.032, 0.026);
      }
    }
    f.armour(null);
    if (hero && k % 2 === 0) f.paint(PAL.STEEL, { rough: 0.4 }).tube([[0.36, 0.9, -0.38], [0.4, 0.93, 0], [0.36, 0.9, 0.38]], 0.032, 6);
    f.pop();
  }
  if (f.detail < 2)
    for (const s of [-1, 1]) f.paint(PAL.GLOW, { glow: 1.6 }).at(s * 0.99, 0.12, 0.3, 0, PI / 2, 0).cyl(0.05, 0.05, 8).pop();
  if (heavy) {
    for (const s of [-1, 1]) {
      f.paint(PAL.STEEL, { rough: 0.45 }).aim([s * 0.22, 1.0, 0.05], [s * 0.12, 1, -0.55]).lathe([[0.12, -0.05], [0.12, 0.62], [0.16, 0.66], [0.16, 0.78], [0.11, 0.78], [0.1, 0.4]], 12);
      if (hero) f.paint(PAL.FRAME).at(0, 0, 0.3).torus(0.13, 0.022, 14, 5).pop();
      f.pop();
      f.armour([s, 0, 0], 0.2).paint(PAL.FRAME);
      for (let q = 0; q < (hero ? 7 : 3); q++) f.boxAt(s * 1.04, -0.02, -0.27 + q * (hero ? 0.09 : 0.25), 0.2, 0.42, 0.028, 0);
      f.armour(null);
    }
  }
}

function lampreySeg(f: Forge, _st: Strain, heavy: boolean) {
  const L = SPECIES.lamprey.pitch,
    hero = f.detail === 0;
  f.paint(PAL.FRAME).lathe([[0.72, -0.12], [0.98, -0.12], [1.03, -0.07], [1.03, 0.07], [0.98, 0.12], [0.72, 0.12]], 30);
  f.paint(PAL.RUBBER, { rough: 0.5 }).bellows([[0.86, -0.1, 0], [0.96, -0.15, 0.08], [0.84, -0.2, 0.22], [0.97, -0.25, 0.4], [0.84, -0.3, 0.5], [0.97, -0.35, 0.62], [0.84, -0.4, 0.8], [0.95, -0.45, 0.93], [0.86, -0.5, 1]], 0, 1, [0, 0, L], 26);
  for (let k = 0; k < 3; k++) f.piston(pol(1.05, PI / 2 + (k * TAU) / 3 + 0.5, -0.06), 0, pol(1.05, PI / 2 + (k * TAU) / 3 + 0.5, 0.06), 1, 0.038, L - 0.12);
  const n = f.detail > 1 ? 4 : 8;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + PI / 8;
    f.paint(PAL.STEEL).at(0, 0, 0, 0, 0, a - PI / 2).boxAt(0, 1.06, 0, 0.12, 0.09, 0.18, 0.02).pop();
    f.bolt(pol(1.105, a, 0), pol(1, a, 0), 0.032, 0.028);
  }
  // saddle plates
  for (let k = 0; k < 3; k++) {
    const a = PI / 2 + (k - 1) * 1.02;
    f.armour(pol(1, a, 0), 0.16).paint(k === 1 ? PAL.B : PAL.A);
    f.shell((u, v) => pol(1.07 + 0.08 * u + 0.02 * arch(v), a + (v - 0.5) * 0.9 * (1 - 0.2 * u), lerp(0.24, -0.5, u) - 0.08 * u * arch(v)), 3, 4, 0.05, { bevel: 0.07 });
    if (hero) f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, a - PI / 2).boxAt(0, 1.14, -0.06, 0.1, 0.035, 0.36, 0.01).pop();
    f.armour(null);
  }
  if (heavy)
    for (const s of [-1, 1]) {
      const a = s > 0 ? -0.2 : PI + 0.2;
      f.at(0, 0, 0, 0, 0, a - PI / 2);
      f.paint(PAL.FRAME).boxAt(0, 1.02, -0.04, 0.62, 0.16, 0.46, 0.03);
      for (let q = -1; q <= 1; q++) {
        if (f.detail < 2) f.paint(PAL.GLOW, { glow: 1.6 }).boxAt(q * 0.18, 1.105, -0.04, 0.09, 0.01, 0.36, 0);
        f.armour([0, 1, 0], 0.3).paint(PAL.B).at(q * 0.18 + 0.045, 1.13, -0.04, 0, 0, 0.5).box(0.12, 0.022, 0.38, 0.006).pop().armour(null);
      }
      f.pop();
      if (hero) for (let q = 0; q < 2; q++) f.paint(PAL.RUBBER).tube([pol(1.02, -PI / 2 + s * (0.3 + q * 0.3), 0), pol(1.3, -PI / 2 + s * (0.4 + q * 0.3), -0.35), pol(1.36, -PI / 2 + s * (0.5 + q * 0.32), -0.85), pol(1.2, -PI / 2 + s * (0.52 + q * 0.32), -1.35)], (t) => 0.05 * (1 - 0.8 * t), 6);
    }
}

const SEGS = { reaver: reaverSeg, kraken: krakenSeg, scyther: scytherSeg, bloom: bloomSeg, titan: titanSeg, lamprey: lampreySeg, maelstrom: maelstromSeg, pyre: pyreSeg };
export function buildSegment(st: Strain, heavy: boolean, detail: number) {
  const f = new Forge(detail);
  f.bone(0);
  SEGS[st.species](f, st, heavy);
  return f;
}

/** Tail caps hang from the last segment, so they are modelled several radii long. */
export function buildTail(st: Strain, detail: number) {
  const f = new Forge(detail);
  f.bone(0);
  switch (st.species) {
    case "reaver":
      f.paint(PAL.FRAME).lathe([[0, 0.4], [0.9, 0.4], [1.0, 0.2], [0.9, -0.6], [0.6, -1.6], [0.3, -3], [0, -3.6]].map(([r, z]) => [r, z] as [number, number]).reverse(), 14);
      for (let k = 0; k < 4; k++) f.paint(PAL.TOOTH).toothAt(pol(0.7, (k / 4) * TAU + PI / 4, -0.9), [cos((k / 4) * TAU + PI / 4), sin((k / 4) * TAU + PI / 4), -1.4], [0, 0, -1], 2.4, 0.5, 0.22, 0.2);
      break;
    case "kraken":
      f.paint(PAL.FRAME).lathe([[0, -3.2], [0.3, -2], [0.8, -0.4], [0.92, 0.35], [0, 0.4]], 14);
      for (const s of [-1, 1]) {
        f.paint(PAL.B, { rough: 0.36 }).at(0, 0, -1.0);
        oar(f, s, 3.1, 1.7, 1.3, 0.09);
        f.pop();
        f.paint(PAL.STEEL).tube([[s * 0.3, 0.03, -0.6], [s * 1.5, 0.05, -1.2], [s * 2.8, 0.03, -2.5]], 0.05, 6);
      }
      f.paint(PAL.TOOTH).toothAt([0, 0, -2.6], [0, 0.05, -1], [0, 1, 0], 2.2, 0.3, 0.24, 0.1);
      break;
    case "maelstrom":
      // the far end of the airflow: a vaned exhaust
      f.paint(PAL.A).lathe([[0.7, -1.9], [0.78, -1.95], [0.86, -1.8], [1.0, -0.7], [1.0, 0.2], [0.8, 0.4], [0, 0.4]], 26);
      f.paint(PAL.GLOW, { glow: 0.9 }).lathe([[0, -1.25], [0.66, -1.3]], 20);
      f.paint(PAL.STEEL);
      for (let k = 0; k < 14; k++) f.at(0, 0, -1.6, 0, 0, (k / 14) * TAU).at(0.42, 0, 0, 0.6, 0, 0).box(0.62, 0.03, 0.3, 0.006).pop().pop();
      for (let k = 0; k < 4; k++) f.paint(PAL.B).at(0, 0, 0, 0, 0, (k / 4) * TAU + PI / 4).shell((u, v) => [1.0 + v * 1.1, 0.04 * arch(u) * (1 - v), lerp(-0.2 - 0.7 * v, -1.7 - 0.5 * v, u)], 3, 4, 0.07, { bevel: 0.06 }).pop();
      break;
    case "pyre":
      // reserve tank and flare stack
      f.paint(PAL.B).at(0, 0, -0.9).sphere(1.0, 20, 1.25).pop();
      f.paint(PAL.FRAME);
      for (const z of [-0.4, -1.4]) f.at(0, 0, z).torus(0.92, 0.06, 26, 6).pop();
      f.lathe([[0.14, -3.4], [0.2, -3.45], [0.22, -3.2], [0.2, -2.2], [0.42, -1.9]], 14);
      f.paint(PAL.GLOW, { glow: 1.4 }).lathe([[0, -3.25], [0.15, -3.3]], 10);
      for (let k = 0; k < 4; k++) f.paint(PAL.A).at(0, 0, 0, 0, 0, (k / 4) * TAU).boxAt(1.06, 0, -0.9, 0.24, 0.12, 1.5, 0.04).pop();
      break;
    case "scyther":
      f.paint(PAL.FRAME).at(0, 0, 0, 0, 0, 0, [1, 0.55, 1]).lathe([[0, -1.6], [0.6, -1.0], [1.0, 0], [0.9, 0.5], [0, 0.5]], 14).pop();
      for (const s of [-1, 1]) f.paint(PAL.TOOTH).toothAt([s * 0.5, 0, -0.9], [s * 0.45, 0.1, -1], [-s, 0, 0], 3.2, 0.42, 0.3, 0.3);
      break;
    case "bloom":
      f.paint(PAL.FRAME).lathe([[0, -1.2], [0.5, -0.8], [0.85, 0.2], [0, 0.4]], 12);
      f.paint(PAL.STEEL, { rough: 0.18 }).toothAt([0, 0, -0.6], [0, 0.05, -1], [0, 1, 0], 6.2, 0.34, 1.0, 0.08);
      for (let k = 0; k < 3; k++) f.paint(PAL.A).toothAt(pol(0.7, PI / 2 + (k / 3) * TAU, -0.2), [cos(PI / 2 + (k / 3) * TAU) * 0.5, sin(PI / 2 + (k / 3) * TAU) * 0.5, -1], [0, 0, -1], 2.6, 0.6, 0.2, 0);
      break;
    case "titan":
      f.paint(PAL.FRAME).lathe([[0.5, -1.3], [0.86, -1.35], [0.95, -1.2], [0.8, -0.8], [1.0, -0.4], [1.05, 0.3], [0, 0.4]], 16);
      f.paint(PAL.GLOW, { glow: 1.8 }).at(0, 0, -1.1).lathe([[0, 0.02], [0.62, 0]], 16).pop();
      for (let k = 0; k < 4; k++) f.paint(PAL.A).at(0, 0, 0, 0, 0, (k / 4) * TAU + PI / 4).boxAt(1.2, 0, -0.5, 0.7, 0.14, 1.2, 0.04).pop();
      break;
    default:
      f.paint(PAL.RUBBER).lathe([[0, -4.2], [0.3, -2.8], [0.7, -1], [0.9, 0.3], [0, 0.4]], 12);
      f.paint(PAL.B, { rough: 0.45 }).shell((u, v) => [0.05 * arch(u) * arch(v), (v - 0.5) * 3 * (0.35 + 0.65 * sin(PI * Math.min(1, u * 0.8 + 0.1))), lerp(0, -5, u)], 6, 6, 0.08, { bevel: 0.05 });
  }
  return f;
}
