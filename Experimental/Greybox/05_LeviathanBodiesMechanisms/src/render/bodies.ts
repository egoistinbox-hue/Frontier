import { Kit, SLOT, BIND, plate, lathe, cbox, spike, tube, loft, torus, sphere, rad, type V3, type Soup } from './kit';
import type { SpeciesId } from '../sim/species';

// Trunk segments and tails for the six species, in units of body radius. +z is forward and each
// segment runs back to −L, where the next one's frame begins. Gaps are deliberate: they show the
// flexible core, the six-ram joint and the hoses doing real work as the body bends.

const { A, B, STEEL, DARK, CHROME, TOOTH, ACCENT, GLOW, CABLE, GLASS } = SLOT;
const PI = Math.PI;
const shade = (x: number, y: number) => 0.2 + 0.8 * Math.min(1, Math.max(0, (Math.hypot(x, y) - 0.48) / 0.4));

export interface BodyDef {
  L: number;
  /** Which variant segment i of n uses. */
  pick(i: number, n: number, vents: number): number;
  variants: number;
  seg(k: Kit, v: number): void;
  tail(k: Kit): void;
}

/** Chamfered beam: rows of [z, y, half width, half height]. */
export function beam(rows: number[][], ch = 0.32, wear = 1): Soup {
  return loft(rows.map(([z, y, w, h]) => [[w, h * (1 - ch)], [w * (1 - ch), h], [-w * (1 - ch), h], [-w, h * (1 - ch)], [-w, -h * (1 - ch)], [-w * (1 - ch), -h], [w * (1 - ch), -h], [w, -h * (1 - ch)]].map(([a, b]): V3 => [a, y + b, z])), true, (_, j) => (j % 2 === 0 ? 0 : wear));
}

/** Core, bulkhead, hexapod rams, hoses: the joint every species shares. */
function joint(k: Kit, L: number, o: { core?: number; ring?: number; hoses?: number[]; glow?: number[]; rams?: boolean } = {}) {
  const core = o.core ?? 0.54, ring = o.ring ?? 0.8;
  k.bone(0, 1);
  if (k.lod > 1) return;
  k.style(DARK, 0.9);
  k.bellows(core, k.fine ? 4 : 2, k.fine ? 22 : 10);
  k.style(STEEL, 1);
  k.add(lathe([[core * 0.88, 0.06], [ring - 0.05, 0.06], [ring, 0.02], [ring, -0.07], [ring - 0.05, -0.11], [core * 0.88, -0.11]], k.fine ? 32 : 12));
  if (k.fine) for (let i = 0; i < 12; i++) k.radial((i / 12) * PI * 2 + 0.13, (core + ring) / 2, 0.075, () => k.add(cbox(0.045, ring - core - 0.02, 0.05, 0.012)));
  if (o.rams !== false) {
    // Paired rams crossing at alternate angles form a hexapod, so the joint is driven in every axis.
    const R = ring - 0.09, n = k.fine ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const c = (i / n) * PI * 2 + 0.3, s = i % 2 ? 1 : -1, a = c + s * 0.2, b = c - s * 0.22;
      k.style(STEEL, 1.25);
      k.ram([Math.cos(a) * R, Math.sin(a) * R, -0.1], [Math.cos(b) * R, Math.sin(b) * R, 0.06], 0.045, L * 0.86);
    }
  }
  for (const [i, d] of (o.hoses ?? [20, 160, -30, 210, 60]).entries()) {
    if (!k.fine && i > 1) break;
    const a = rad(d), R = ring - 0.04;
    k.style(i % 2 ? DARK : CABLE, 1.6);
    k.hose((t) => [Math.cos(a + 0.13 * Math.sin(t * 6.28)) * (R + 0.06 * Math.sin(PI * t)), Math.sin(a + 0.13 * Math.sin(t * 6.28)) * (R + 0.06 * Math.sin(PI * t))], i % 3 === 0 ? 0.045 : 0.03, k.fine ? 7 : 3, k.fine ? 6 : 4);
  }
  for (const d of o.glow ?? []) {
    k.style(GLOW, 1, 0);
    k.hose(() => [Math.cos(rad(d)) * (core + 0.07), Math.sin(rad(d)) * (core + 0.07)], 0.032, 3, 5);
  }
}
/** Transverse grip ribs across the belly plate. */
function ribs(k: Kit, w: number, r: number, L: number, n = 4, slot: number = DARK) {
  if (!k.fine) return;
  for (let j = 0; j < n; j++) {
    k.style(slot, 1.2).add(plate({ a: -PI / 2, w, z0: -0.02 - (j * (L + 0.02)) / n, z1: -0.1 - (j * (L + 0.02)) / n, r0: r, r1: r, t: 0.055, b: 0.016, nu: 4, nv: 1, back: (s) => 0.05 * (1 - Math.abs(s)), front: (s) => 0.05 * (1 - Math.abs(s)) }));
  }
}
/** Distant hull: a tapered tube with the species' cross-section. */
function hull(k: Kit, L: number, slot: number, R: (a: number) => number = () => 1, n = 10) {
  k.bone(0, 1).style(slot, 1, 0.3);
  const ring = (r: number, z: number) => Array.from({ length: n }, (_, j): V3 => {
    const a = (j / n) * PI * 2 + PI / n;
    return [Math.cos(a) * r * R(a), Math.sin(a) * r * R(a), z];
  });
  k.add(loft([ring(0.9, 0.1), ring(1.02, -0.12), ring(1.07, -L - 0.12)], false), 0.9);
}
const bolts = (k: Kit, a: number, w: number, zs: number[], r: number, size = 0.03) => {
  if (!k.fine) return;
  for (const s of [-1, 1]) for (const z of zs) k.radial(a + (s * w) / 2, r, z, () => k.move(0, 0, 0, -PI / 2, 0, 0, () => k.bolt(size)));
};

// ─────────────────────────────────────────────────────────── Hexjaw

const hexjaw: BodyDef = {
  L: 0.74, variants: 3,
  pick: (i, _n, v) => (i % (v + 1) === v ? 1 : i % 3 === 0 ? 2 : 0),
  seg(k, v) {
    const L = this.L;
    k.shade = shade;
    if (k.lod > 1) {
      hull(k, L, A);
      k.style(B, 1);
      for (const d of [62, 118, -62, -118]) k.radial(rad(d), 1.0, -0.3, () => k.add(spike(0.42, 0.13, 0.9, 4, 0.7, 2)));
      return;
    }
    joint(k, L, { hoses: [8, 172, -12, 192, 14], glow: [-6, 186] });
    // Six plates leave an open bay down each flank.
    const P: [number, number, number][] = [[90, 46, A], [43, 40, A], [137, 40, A], [-43, 40, A], [-137, 40, A], [-90, 48, B]];
    P.forEach(([d, w, slot], i) => {
      const a = rad(d), W = rad(w), vent = v === 1 && (i === 1 || i === 2);
      k.style(slot, 1);
      k.add(plate({ a, w: W, z0: 0.12, z1: -L - 0.17, r0: 0.89, r1: 1.0, t: 0.085, b: 0.034, nu: k.fine ? 5 : 2, nv: k.fine ? 3 : 1, front: (s) => -0.09 * s * s, back: (s) => 0.13 * s * s * s * s, crown: 0.015 }));
      if (vent) {
        // Reactor segment: louvres with heat behind them.
        k.style(GLOW, 1, 0);
        k.add(plate({ a, w: W * 0.6, z0: -0.1, z1: -L * 0.86, r0: 0.93, r1: 1.0, t: 0.1, b: 0.01, nu: 2, nv: 1 }));
        k.style(STEEL);
        for (let j = 0; j < (k.fine ? 6 : 3); j++) k.radial(a, 1.05 + j * 0.014, -0.13 - j * (k.fine ? 0.1 : 0.2), () => k.move(0, 0.045, 0, 0.75, 0, 0, () => k.add(cbox(W * 0.66, 0.018, 0.13, 0.006))));
        for (const s of [-1, 1]) k.radial(a + s * W * 0.33, 1.06, -L * 0.45, () => k.add(cbox(0.06, 0.13, 0.66, 0.018)));
      } else if (k.fine) {
        k.style(i % 2 ? B : A);
        k.add(plate({ a, w: W * 0.62, z0: -0.06, z1: -L * 0.62, r0: 0.985, r1: 1.045, t: 0.045, b: 0.02, nu: 3, nv: 2, taper: [0.75, 1] }));
        k.style(STEEL);
        bolts(k, a, W * 0.78, [-0.1, -L * 0.78], 1.05);
        k.style(DARK, 0.6);
        for (let j = 0; j < 3; j++) k.radial(a, 1.09, -L * 0.7 - j * 0.05, () => k.add(cbox(W * 0.34, 0.03, 0.022, 0.005)));
      }
    });
    ribs(k, rad(34), 1.06, L, 4, STEEL);
    // Raked thorns on the ridge lines between plates.
    for (const d of [66.5, 113.5, -66.5, -113.5]) k.radial(rad(d), 0.97, -0.28, () => {
      const big = v === 2 && d > 0;
      k.style(STEEL);
      k.add(beam([[0.2, 0.02, 0.055, 0.05], [0.05, 0.05, 0.09, 0.09], [-0.32, 0.04, 0.075, 0.07], [-0.44, 0.0, 0.04, 0.03]]));
      k.style(TOOTH);
      k.move(0, 0.09, -0.04, 0, 0, 0, () => k.add(spike(big ? 0.44 : 0.3, big ? 0.12 : 0.085, big ? 1.15 : 1.3, k.fine ? 6 : 4, 0.72, k.fine ? 5 : 3)));
    });
    // Main flank actuator, exposed in the bay.
    if (k.fine) k.mirror((s) => {
      k.style(ACCENT, 1.3);
      k.ram([s * 0.83, 0.02, -0.08], [s * 0.83, -0.02, 0.05], 0.075, L * 0.8, CHROME, ACCENT);
    });
  },
  tail(k) {
    k.bone(0);
    const n = k.fine ? 28 : 10;
    k.style(STEEL).add(lathe([[0.4, 0.1], [0.95, 0.05], [1.0, -0.1], [0.9, -0.3], [0.7, -0.36]], n));
    k.bound(BIND.SPIN, 0.8, [0, 0, 0], [0, 0, 1], () => {
      k.style(A).add(lathe([[0.72, -0.34], [0.66, -0.6], [0.42, -1.5], [0.14, -2.4], [0.001, -2.7]], n));
      for (let q = 0; q < 2; q++) {
        const path: V3[] = [];
        for (let i = 0; i <= (k.fine ? 44 : 16); i++) {
          const t = i / (k.fine ? 44 : 16), a = t * 11 + q * PI, r = 0.72 * (1 - t) ** 0.85 + 0.03;
          path.push([Math.cos(a) * r, Math.sin(a) * r, -0.45 - t * 2.15]);
        }
        k.style(TOOTH).add(tube(path, (t) => 0.1 * (1 - t) + 0.02, 4));
      }
    });
  },
};

// ─────────────────────────────────────────────────────────── Lotus

const lotusR = (a: number) => 1 / Math.sqrt((Math.cos(a) / 0.96) ** 2 + (Math.sin(a) / 1.04) ** 2);
const lotus: BodyDef = {
  L: 0.72, variants: 2,
  pick: (i) => i % 2,
  seg(k, v) {
    const L = this.L;
    k.shade = shade;
    if (k.lod > 1) {
      hull(k, L, v ? B : A, lotusR, 12);
      return;
    }
    joint(k, L, { hoses: [-60, 240, 0], glow: [0, 180] });
    const n = 9, off = v ? rad(20) : 0;
    for (let i = 0; i < n; i++) {
      // Chevron scutes, staggered ring to ring, hinged so the whole coat can flare.
      const a = PI / 2 + off + (i / n) * PI * 2, up = Math.sin(a), belly = up < -0.55, W = rad(44);
      const hinge: V3 = [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.1], axis: V3 = [-Math.sin(a), Math.cos(a), 0];
      const body = () => {
        k.style(belly ? B : (i + v) % 3 === 1 && !belly ? B : A);
        k.add(plate({ a, w: W, z0: 0.14, z1: -L - 0.06, r0: 0.86, r1: 1.0, t: 0.06, b: 0.028, nu: k.fine ? 6 : 2, nv: k.fine ? 3 : 1, back: (s) => -0.26 * (1 - Math.abs(s)) + 0.05 * s * s, front: (s) => -0.06 * s * s, R: lotusR, crown: 0.03 }), 0.5);
        if (belly) return;
        k.style(k.fine && i % 2 ? ACCENT : STEEL);
        k.radial(a, lotusR(a), 0, () => {
          k.add(beam([[0.06, -0.05, 0.022, 0.03], [-0.15, 0.045, 0.035, 0.045], [-L - 0.05, 0.1, 0.03, 0.045], [-L - 0.36, 0.09, 0.008, 0.012]]));
          if (!k.fine) return;
          k.style(DARK, 0.6);
          for (const s of [-1, 1]) k.move(s * 0.17, 0.052, -0.34, 0.07, s * 0.35, -s * 0.18, () => k.add(cbox(0.02, 0.03, 0.34, 0.006)));
          k.style(STEEL);
          for (const s of [-1, 1]) k.move(s * 0.2, 0.03, -0.06, -PI / 2, 0, 0, () => k.bolt(0.024));
        });
      };
      if (belly) body();
      else k.bound(BIND.FLARE, -0.42 * (0.35 + 0.65 * Math.max(0, up + 0.4)), hinge, axis, body);
    }
    // Lateral line of sensor slits.
    k.mirror((s) => k.move(s * 0.985, -0.02, -0.4, 0, 0, 0, () => {
      k.style(STEEL).add(cbox(0.08, 0.11, 0.42, 0.02));
      k.style(GLOW, 1, 0).add(cbox(0.1, 0.028, 0.32, 0.006));
    }));
  },
  tail(k) {
    k.bone(0);
    k.style(STEEL).add(lathe([[0.4, 0.1], [0.9, 0.05], [0.94, -0.2], [0.6, -0.5]], k.fine ? 24 : 10));
    for (let i = 0; i < 4; i++) {
      const a = rad(45 + i * 90);
      k.bound(BIND.FLARE, 0.7, [Math.cos(a) * 0.8, Math.sin(a) * 0.8, -0.2], [-Math.sin(a), Math.cos(a), 0], () => {
        k.style(i % 2 ? B : A).add(plate({ a, w: rad(86), z0: -0.15, z1: -2.1, r0: 0.86, r1: 0.12, t: 0.07, b: 0.03, nu: k.fine ? 6 : 2, nv: k.fine ? 5 : 2, crown: 0.06, taper: [1, 0.8] }));
        k.radial(a, 0.92, -0.4, () => k.style(TOOTH).move(0, 0, 0, -1.2, 0, 0, () => k.add(spike(0.9, 0.09, 0.2, 5, 0.6, 3))));
      });
    }
  },
};

// ─────────────────────────────────────────────────────────── Tricone

const boxR = (a: number) => 0.93 / Math.pow(Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6, 1 / 6);
const tricone: BodyDef = {
  L: 0.86, variants: 3,
  pick: (i, _n, v) => (i % (v + 2) === 2 ? 1 : i % 2 ? 2 : 0),
  seg(k, v) {
    const L = this.L;
    k.shade = shade;
    if (k.lod > 1) {
      hull(k, L, v === 2 ? B : A, boxR, 8);
      k.style(DARK);
      for (const d of [45, 135, -45, -135]) k.radial(rad(d), 1.08, -L * 0.45, () => k.add(cbox(0.36, 0.24, 0.72, 0.06)));
      return;
    }
    joint(k, L, { core: 0.56, ring: 0.82, hoses: [22, 158, -22, 202, 68], glow: [-20, 200] });
    // Slab armour on four faces.
    for (const [i, d] of [90, 0, 180, -90].entries()) {
      const a = rad(d), side = i === 1 || i === 2;
      k.style(i === 0 && v === 2 ? B : i === 3 ? STEEL : A);
      k.add(plate({ a, w: rad(side ? 40 : 48), z0: 0.1, z1: -L - 0.1, r0: 0.92, r1: 1.0, t: 0.085, b: 0.036, nu: k.fine ? 4 : 2, nv: 1, R: boxR, front: (s) => (Math.abs(s) > 0.8 ? -0.1 : 0), back: (s) => (Math.abs(s) > 0.8 ? 0.1 : 0) }), 0.35);
      if (!k.fine) continue;
      k.radial(a, 1.02, -L * 0.5, () => {
        if (side) {
          // Louvred cooling bank and a maintenance ladder.
          k.style(STEEL).add(cbox(0.4, 0.06, 0.6, 0.02));
          k.style(DARK, 0.5).add(cbox(0.33, 0.075, 0.52, 0.01));
          k.style(B);
          for (let j = 0; j < 6; j++) k.move(0, 0.035, -0.21 + j * 0.085, 0.6, 0, 0, () => k.add(cbox(0.32, 0.012, 0.075, 0.004)));
          k.style(ACCENT);
          for (const s of [-1, 1]) k.move(s * 0.26, 0.07, 0, 0, 0, 0, () => k.add(cbox(0.022, 0.022, 0.7, 0.006)));
        } else if (i === 0) {
          // Chevron hazard strips.
          for (let j = 0; j < 6; j++) for (const s of [-1, 1]) {
            k.style(j % 2 ? DARK : B, 1, 0.5);
            k.move(s * 0.13, 0.012, 0.3 - j * 0.11, 0, s * 0.6, 0, () => k.add(cbox(0.3, 0.016, 0.062, 0.004)));
          }
          k.style(STEEL);
          for (const s of [-1, 1]) for (const z of [0.36, -0.42]) k.move(s * 0.34, 0.0, z, -PI / 2, 0, 0, () => k.bolt(0.04));
        }
      });
    }
    // Four crawler tracks, one on each corner, gripping the bore.
    for (const d of [45, 135, -45, -135]) {
      const a = rad(d), hl = 0.27, R = 0.115;
      k.radial(a, 0.99, -L * 0.45, () => {
        k.style(STEEL, 1.1).add(cbox(0.2, 0.16, 0.62, 0.04));
        if (k.fine) for (const z of [-hl, 0, hl]) k.bound(BIND.SPIN, z === 0 ? 1.4 : 1, [0, 0, z], [1, 0, 0], () => k.move(0, 0, z, 0, PI / 2, 0, () => {
          k.style(ACCENT).add(lathe([[0.001, -0.17], [0.075, -0.17], [0.085, -0.15], [0.085, 0.15], [0.075, 0.17], [0.001, 0.17]], 10));
        }));
      });
      const c: V3 = [Math.cos(a) * 1.0, Math.sin(a) * 1.0, -L * 0.45], n = k.fine ? 18 : 9;
      for (let j = 0; j < n; j++) k.bound(BIND.TREAD, j / n, c, [hl, R, a - PI / 2], () => {
        k.style(j % 6 === 0 ? ACCENT : DARK, 1.6, 1);
        k.add(cbox(0.34, 0.035, k.fine ? 0.085 : 0.17, 0.01));
        if (k.fine) {
          k.style(STEEL, 1.2);
          k.add(cbox(0.3, 0.09, 0.024, 0.008));
        }
      });
    }
    if (v === 1) k.mirror((s) => {
      // Exhaust stacks.
      const p: V3[] = [[s * 0.42, 0.85, -0.3], [s * 0.46, 1.08, -0.34], [s * 0.5, 1.2, -0.46], [s * 0.5, 1.24, -0.72]];
      k.style(ACCENT).add(tube(p, 0.075, k.fine ? 10 : 5));
      k.style(GLOW, 1, 0).move(s * 0.5, 1.24, -0.72, 0, 0, 0, () => k.add(lathe([[0.001, -0.01], [0.055, -0.012]], 8)));
      if (k.fine) k.style(STEEL).move(s * 0.5, 1.23, -0.6, 0, 0, 0, () => k.add(torus(0.085, 0.018, 12, 5)));
    });
  },
  tail(k) {
    k.bone(0);
    k.style(A).add(loft([0.1, -0.1, -0.7, -1.0].map((z, i) => Array.from({ length: 16 }, (_, j): V3 => {
      const a = (j / 16) * PI * 2, r = [0.86, 0.98, 0.9, 0.66][i] * boxR(a);
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    }))), 0.5);
    for (const [x, y] of [[0.32, 0.3], [-0.32, 0.3], [0.32, -0.3], [-0.32, -0.3]]) k.move(x, y, -0.95, 0, 0, 0, () => {
      k.style(STEEL).add(lathe([[0.2, 0.05], [0.24, -0.02], [0.27, -0.42], [0.24, -0.45], [0.18, -0.2], [0.05, -0.1]], k.fine ? 16 : 8));
      k.style(GLOW, 1, 0).add(lathe([[0.001, -0.16], [0.17, -0.18]], 10));
    });
  },
};

// ─────────────────────────────────────────────────────────── Sawjaw

const sawR = (a: number) => 1 / Math.sqrt((Math.cos(a) / 0.86) ** 2 + (Math.sin(a) / (Math.sin(a) > 0 ? 1.1 : 0.94)) ** 2);
const sail = (h: number, k: Kit) => loft([0, 0.35, 0.7, 1].map((t) => {
  const z = -0.62 * t * t * 1.3, w = 0.055 * (1 - t) + 0.006, c = 0.34 * (1 - t * 0.72) + 0.02;
  return [[0, h * t, z + c], [w, h * t, z + c * 0.2], [w * 0.8, h * t, z - c * 0.7], [0, h * t, z - c], [-w * 0.8, h * t, z - c * 0.7], [-w, h * t, z + c * 0.2]] as V3[];
}), true, (_, j) => (j === 0 || j === 5 ? 0.9 : k.fine ? 0.1 : 0));
const sawjaw: BodyDef = {
  L: 0.78, variants: 3,
  pick: (i) => (i % 5 === 2 ? 2 : i % 2),
  seg(k, v) {
    const L = this.L, h = v === 1 ? 0.36 : 0.5;
    k.shade = shade;
    if (k.lod > 1) {
      hull(k, L, A, sawR, 10);
      k.style(B).move(0, 1.05, -0.3, 0, 0, 0, () => k.add(sail(h, k)));
      return;
    }
    joint(k, L, { core: 0.52, ring: 0.76, hoses: [-28, 208, 4, 176, 30], glow: [2, 178] });
    k.mirror((s) => {
      // Three long lamellae a side, each lapping the one below.
      for (const [i, [d, w]] of [[62, 42], [22, 34], [-38, 46]].entries()) {
        const a = s > 0 ? rad(d) : PI - rad(d);
        k.style(i === 2 ? B : A);
        k.add(plate({ a, w: rad(w), z0: 0.14, z1: -L - 0.2, r0: 0.88 + 0.015 * (2 - i), r1: 0.99 + 0.02 * (2 - i), t: 0.065, b: 0.03, nu: k.fine ? 5 : 2, nv: k.fine ? 3 : 1, R: sawR, back: (q) => -0.12 * s * q, front: (q) => -0.1 * s * q }), 0.5);
        if (k.fine && i < 2) {
          k.style(ACCENT, 1);
          k.add(plate({ a: a + s * 0.02, w: rad(w * 0.3), z0: -0.12, z1: -L * 0.82, r0: 0.96, r1: 1.045, t: 0.035, b: 0.014, nu: 2, nv: 1, R: sawR, taper: [0.4, 1] }));
        }
      }
      if (k.fine) for (let j = 0; j < 4; j++) k.radial(s > 0 ? rad(-8) : PI - rad(-8), 0.88, -0.1 - j * 0.15, () => {
        k.style(DARK, 0.7).move(0, 0.02, 0, 0.5, 0, 0, () => k.add(cbox(0.2, 0.02, 0.1, 0.006)));
        k.style(GLOW, 1, 0).move(0, -0.01, -0.04, 0, 0, 0, () => k.add(cbox(0.14, 0.012, 0.03, 0.003)));
      });
    });
    k.style(STEEL).add(plate({ a: -PI / 2, w: rad(66), z0: 0.12, z1: -L - 0.14, r0: 0.88, r1: 0.98, t: 0.055, b: 0.025, nu: k.fine ? 5 : 2, nv: 1, R: sawR }));
    ribs(k, rad(40), 0.965, L, 5, ACCENT);
    // Dorsal keel carries a sail blade on every segment.
    k.style(STEEL).add(beam([[0.14, 1.0, 0.1, 0.06], [-0.2, 1.08, 0.14, 0.08], [-L - 0.05, 1.1, 0.12, 0.07]]));
    k.style(v === 1 ? A : B).move(0, 1.1, -0.28, 0, 0, 0, () => k.add(sail(h, k), 0.5));
    if (k.fine) k.mirror((s) => k.style(STEEL).move(s * 0.1, 1.13, -0.3, 0, 0, 0, () => k.ram([0, 0, 0.25], [0, 0.0, 0.25], 0.028, L * 0.8)));
    if (v === 2) k.mirror((s) => {
      // Steering fins.
      k.bound(BIND.FLARE, -s * 0.7, [s * 0.8, -0.2, -0.2], [0, 0, 1], () => {
        k.style(A).move(s * 0.82, -0.24, -0.25, 0, 0, s * -1.75, () => k.add(sail(0.74, k), 0.5));
        k.style(ACCENT).move(s * 0.82, -0.22, -0.22, 0, 0, 0, () => k.add(sphere(0.12, k.fine ? 12 : 6, k.fine ? 8 : 4)));
      });
    });
  },
  tail(k) {
    k.bone(0);
    k.style(A).add(loft([[0.1, 0.9], [-0.4, 0.8], [-1.3, 0.42], [-2.0, 0.16]].map(([z, r]) => Array.from({ length: 12 }, (_, j): V3 => {
      const a = (j / 12) * PI * 2;
      return [Math.cos(a) * r * sawR(a), Math.sin(a) * r * sawR(a), z];
    }))), 0.7);
    // Caudal blade.
    for (const s of [1, -1]) k.move(0, s * 0.16, -1.5, s > 0 ? 0 : PI, s > 0 ? 0 : PI, 0, () => k.style(s > 0 ? B : STEEL).add(sail(s > 0 ? 1.7 : 1.15, k), 0.5), 1);
    k.mirror((s) => k.style(ACCENT).ram([s * 0.4, 0.2, -0.3], [s * 0.2, 0.2, 0.4], 0.05, 0.6));
  },
};

// ─────────────────────────────────────────────────────────── Stag

const stagR = (a: number) => 1 / Math.sqrt((Math.cos(a) / 1.08) ** 2 + (Math.sin(a) / (Math.sin(a) > 0 ? 0.78 : 0.62)) ** 2);
const stag: BodyDef = {
  L: 0.82, variants: 2,
  pick: (i) => i % 2,
  seg(k, v) {
    const L = this.L;
    k.shade = (x, y) => shade(x * 0.95, y * 1.35);
    const leg = (s: number) => {
      const hip: V3 = [s * 0.8, -0.2, -0.36], foot: V3 = [s * 1.56, -0.92, -0.36];
      k.style(STEEL, 1);
      k.bound(BIND.LEG, 0, hip, foot, () => {
        k.style(B).add(beam([[-0.06, 0, 0.1, 0.1], [0.16, 0.02, 0.13, 0.13], [0.5, 0.01, 0.09, 0.09], [0.66, 0, 0.06, 0.06]]));
        if (k.fine) {
          k.style(CHROME).move(0, 0.13, 0.12, 0, 0, 0, () => k.add(lathe([[0.03, 0], [0.03, 0.44]], 8)));
          k.style(STEEL).move(0, 0.13, 0.08, 0, 0, 0, () => k.add(lathe([[0.001, 0], [0.05, 0.01], [0.05, 0.24], [0.03, 0.26]], 8)));
        }
        k.style(ACCENT).move(0, 0, 0.66, 0, PI / 2, 0, () => k.add(lathe([[0.001, -0.1], [0.085, -0.1], [0.1, -0.07], [0.1, 0.07], [0.085, 0.1], [0.001, 0.1]], k.fine ? 12 : 6)));
      });
      k.bound(BIND.LEG, 1, hip, foot, () => {
        k.style(A).add(beam([[0, 0, 0.06, 0.08], [0.2, 0.03, 0.075, 0.105], [0.62, 0, 0.045, 0.06], [0.84, 0, 0.03, 0.035]]));
        k.style(TOOTH).add(beam([[0.76, 0, 0.034, 0.04], [0.9, -0.01, 0.028, 0.034], [1.04, -0.03, 0.004, 0.004]]));
        if (k.fine) for (let j = 0; j < 4; j++) k.move(0, -0.06 - 0.01 * j, 0.26 + j * 0.12, 0, 0, PI, () => k.add(spike(0.07, 0.022, 0.4, 4, 0.8, 2)));
      });
    };
    if (k.lod > 1) {
      hull(k, L, A, stagR, 10);
      k.mirror(leg);
      return;
    }
    joint(k, L, { core: 0.42, ring: 0.62, hoses: [-20, 200, -60, 240], glow: [-14, 194] });
    // One broad tergite with raised ribs and swept corner spines.
    k.style(A).add(plate({ a: PI / 2, w: rad(158), z0: 0.16, z1: -L - 0.2, r0: 0.9, r1: 1.02, t: 0.075, b: 0.034, nu: k.fine ? 16 : 6, nv: k.fine ? 3 : 1, R: stagR, back: (s) => 0.12 * (1 - s * s) - 0.14 * s * s * s * s, front: (s) => -0.1 * s * s }), 0.7);
    for (const d of [90, 58, 122, 30, 150]) {
      if (!k.fine && d !== 90) continue;
      k.style(d === 90 ? ACCENT : v ? B : A).add(plate({ a: rad(d), w: rad(d === 90 ? 9 : 12), z0: 0.02, z1: -L - 0.08, r0: 0.96, r1: 1.09, t: 0.045, b: 0.02, nu: 2, nv: 2, R: stagR, taper: [0.55, 1] }), 0.6);
    }
    if (k.fine) for (let j = 0; j < 7; j++) for (const s of [-1, 1]) k.radial(PI / 2 + s * (0.26 + (j % 2) * 0.12), 0.88, -0.14 - j * 0.1, () => k.style(DARK, 0.7).add(cbox(0.05, 0.03, 0.05, 0.012)));
    k.mirror((s) => {
      k.move(s * 1.02, 0.12, -L - 0.02, 0, 0, 0, () => k.style(TOOTH).move(0, 0, 0, -1.25, 0, -s * 0.75, () => k.add(spike(0.42, 0.085, 0.3, k.fine ? 6 : 4, 0.6, 3))));
      // Pleura and leg sockets.
      const a = s > 0 ? rad(-16) : PI + rad(16);
      k.style(B).add(plate({ a, w: rad(26), z0: 0.02, z1: -L * 0.92, r0: 0.86, r1: 0.92, t: 0.05, b: 0.022, nu: 2, nv: 1, R: stagR }));
      k.style(STEEL).move(s * 0.76, -0.2, -0.36, 0, 0, 0, () => k.add(sphere(0.17, k.fine ? 14 : 8, k.fine ? 9 : 5)));
      if (k.fine) k.style(GLOW, 1, 0).move(s * 0.93, -0.06, -0.1, 0, 0, 0, () => k.add(cbox(0.04, 0.03, 0.12, 0.006)));
      leg(s);
    });
    k.style(STEEL).add(plate({ a: -PI / 2, w: rad(96), z0: 0.1, z1: -L - 0.1, r0: 0.88, r1: 0.96, t: 0.06, b: 0.026, nu: k.fine ? 6 : 2, nv: 1, R: stagR }));
    ribs(k, rad(60), 0.655, L, 4, B);
  },
  tail(k) {
    k.bone(0);
    k.style(A).add(loft([[0.1, 0.92], [-0.3, 0.9], [-0.8, 0.6], [-1.0, 0.3]].map(([z, r]) => Array.from({ length: 14 }, (_, j): V3 => {
      const a = (j / 14) * PI * 2;
      return [Math.cos(a) * r * stagR(a), Math.sin(a) * r * stagR(a), z];
    }))), 0.7);
    // Earwig forceps.
    k.mirror((s) => k.bound(BIND.FLARE, s * 0.5, [s * 0.4, 0, -0.8], [0, 1, 0], () => {
      const p: V3[] = [[s * 0.4, 0, -0.75], [s * 0.72, 0.02, -1.2], [s * 0.74, 0.05, -1.8], [s * 0.42, 0.1, -2.3], [s * 0.05, 0.14, -2.5]];
      k.style(B).add(tube(p, (t) => 0.17 * (1 - t) ** 0.7 + 0.012, k.fine ? 8 : 5));
      if (k.fine) k.style(TOOTH).move(s * 0.62, 0.05, -1.75, 0, 0, s * PI / 2, () => k.add(spike(0.2, 0.05, 0.2, 5)));
      k.style(ACCENT).ram([s * 0.55, 0.2, -0.3], [s * 0.6, 0.06, -1.2], 0.05, 0.7);
    }));
  },
};

// ─────────────────────────────────────────────────────────── Iris

const iris: BodyDef = {
  L: 0.72, variants: 2,
  pick: (i, _n, v) => (i % v === 0 ? 1 : 0),
  seg(k, v) {
    const L = this.L;
    k.shade = shade;
    if (k.lod > 1) {
      k.bone(0, 1).style(A, 1, 0.4);
      k.add(lathe([[0.82, 0.08], [1.02, 0.02], [1.05, -0.24], [0.82, -0.34], [0.8, -L]], 10), 0.9);
      k.style(GLOW, 1, 0).add(lathe([[0.83, -0.4], [0.83, -0.6]], 10));
      return;
    }
    joint(k, L, { core: 0.6, ring: 0.84, hoses: [], rams: false });
    // Pressure hoop with a grooved crown.
    k.style(A).add(lathe([[0.78, 0.12], [0.92, 0.12], [1.0, 0.07], [1.02, 0.02], [1.02, -0.07], [0.975, -0.09], [0.975, -0.13], [1.02, -0.15], [1.02, -0.26], [0.99, -0.31], [0.9, -0.35], [0.78, -0.35]], k.fine ? 44 : 16), 0.45);
    if (k.fine) {
      k.style(STEEL);
      for (let i = 0; i < 16; i++) k.radial((i / 16) * PI * 2, 0.965, 0.0, () => k.move(0, 0.05, -0.21, -PI / 2, 0, 0, () => k.bolt(0.026)));
      k.style(ACCENT).add(torus(0.985, 0.017, 44, 5));
    }
    // Lit fluid windows between longitudinal ribs. The ribs flex with the joint.
    const n = 8;
    k.style(GLOW, 0.55, 0).add(lathe([[0.72, -0.34], [0.75, -0.42], [0.75, -L + 0.06], [0.72, -L + 0.12]], k.fine ? 32 : 12));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + PI / n;
      k.style(i % 2 ? B : STEEL, 1.4);
      k.radial(a, 0.86, -0.54, () => k.add(beam([[0.24, 0.02, 0.07, 0.07], [0.1, 0.05, 0.05, 0.05], [-0.16, 0.05, 0.05, 0.05], [-0.28, 0.02, 0.07, 0.07]])));
      k.style(GLASS, 1.6, 0).add(plate({ a: a + PI / n, w: rad(24), z0: -0.36, z1: -0.41, r0: 0.86, r1: 0.86, t: 0.02, b: 0.006, nu: 1, nv: 1 }));
      if (k.fine || i % 2) {
        k.style(i % 2 ? CABLE : DARK, 1.6);
        k.hose((t) => [Math.cos(a + PI / n) * (0.9 + 0.05 * Math.sin(PI * t)), Math.sin(a + PI / n) * (0.9 + 0.05 * Math.sin(PI * t))], 0.028, k.fine ? 6 : 3, 5);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = rad(45 + i * 90);
      k.style(STEEL, 1.5).ram([Math.cos(a) * 0.9, Math.sin(a) * 0.9, -0.32], [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.1], 0.05, 0.36);
    }
    if (v === 1) {
      // Radiator collar.
      const m = k.fine ? 36 : 12;
      k.style(B);
      for (let i = 0; i < m; i++) k.radial((i / m) * PI * 2, 1.06, -0.09, () => k.add(cbox(k.fine ? 0.02 : 0.05, 0.14, 0.24, 0.006)));
      k.style(STEEL).add(torus(1.12, 0.02, k.fine ? 40 : 14, 5));
    }
  },
  tail(k) {
    k.bone(0);
    k.style(A).add(lathe([[0.5, 0.1], [0.95, 0.06], [1.0, -0.1], [0.86, -0.4], [0.5, -0.8], [0.3, -0.9], [0.001, -0.92]], k.fine ? 28 : 12), 0.7);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      whip(k, [Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.72], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1.9], [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0], 0.09, i * 1.3, 0.45);
    }
  },
};

// ─────────────────────────────────────────────────────────── Centipede

const centR = (a: number) => 1 / Math.sqrt((Math.cos(a) / 1.06) ** 2 + (Math.sin(a) / (Math.sin(a) > 0 ? 0.62 : 0.5)) ** 2);
const centipede: BodyDef = {
  L: 0.66, variants: 2,
  pick: (i) => i % 2,
  seg(k, v) {
    const L = this.L;
    k.shade = (x, y) => shade(x * 0.95, y * 1.7);
    // Long hooked legs held out to the side; the shader runs the wave down the body.
    const leg = (s: number) => {
      const hip: V3 = [s * 0.84, -0.12, -0.3], foot: V3 = [s * 1.68, -0.74, -0.3 - (v ? 0.1 : -0.06)];
      k.bound(BIND.LEG, 0, hip, foot, () => {
        k.style(B).add(beam([[-0.05, 0, 0.085, 0.085], [0.2, 0.02, 0.105, 0.1], [0.52, 0.01, 0.075, 0.075], [0.66, 0, 0.05, 0.05]]), 0.5);
        k.style(STEEL).move(0, 0, 0.66, 0, PI / 2, 0, () => k.add(lathe([[0.001, -0.07], [0.065, -0.07], [0.075, 0], [0.065, 0.07], [0.001, 0.07]], k.fine ? 10 : 5)));
        if (k.fine) k.style(CHROME).move(0, 0.11, 0.1, 0, 0, 0, () => k.add(lathe([[0.024, 0], [0.024, 0.46]], 7)));
      });
      k.bound(BIND.LEG, 1, hip, foot, () => {
        k.style(B).add(beam([[0, 0, 0.045, 0.06], [0.22, 0.02, 0.06, 0.08], [0.6, 0, 0.035, 0.045], [0.78, 0, 0.024, 0.028]]), 0.5);
        k.style(TOOTH).add(beam([[0.72, 0, 0.03, 0.034], [0.88, -0.01, 0.02, 0.024], [1.04, -0.04, 0.003, 0.003]]), 0.5);
      });
    };
    if (k.lod > 1) {
      hull(k, L, v ? A : STEEL, centR, 8);
      k.mirror(leg);
      return;
    }
    joint(k, L, { core: 0.34, ring: 0.5, hoses: [-18, 198, 60], glow: [-24, 204] });
    // Alternating long and short tergites, rounded behind, each lapping the next.
    const lap = v ? 0.26 : 0.08;
    k.style(A).add(plate({ a: PI / 2, w: rad(150), z0: 0.12, z1: -L - lap, r0: 0.9, r1: v ? 1.06 : 0.98, t: 0.07, b: 0.034, nu: k.fine ? 16 : 6, nv: k.fine ? 4 : 1, R: centR, crown: 0.02, front: (s) => -0.16 * s ** 4, back: (s) => 0.2 * s ** 4 - 0.05 * (1 - s * s) }), 0.8);
    if (k.fine) {
      // Two long grooves and a raised keel, as on the real animal.
      for (const d of [72, 108]) k.style(DARK, 0.6).add(plate({ a: rad(d), w: rad(3), z0: 0.02, z1: -L, r0: 0.95, r1: 1.05, t: 0.035, b: 0.008, nu: 1, nv: 1, R: centR }));
      k.style(v ? ACCENT : A).add(plate({ a: PI / 2, w: rad(15), z0: 0.0, z1: -L * 0.92, r0: 0.96, r1: 1.07, t: 0.05, b: 0.018, nu: 3, nv: 2, R: centR, taper: [0.5, 1] }), 0.6);
      for (const s of [-1, 1]) for (const z of [-0.08, -L * 0.8]) k.radial(PI / 2 + s * 0.75, centR(PI / 2 + s * 0.75) * 1.03, z, () => k.style(STEEL).move(0, 0.02, 0, -PI / 2, 0, 0, () => k.bolt(0.028)));
    }
    k.mirror((s) => {
      // Rolled plate edge, spiracle, hip socket.
      k.style(ACCENT).add(tube([[s * 0.98, 0.14, 0.04], [s * 1.08, 0.12, -L * 0.5], [s * 1.02, 0.13, -L - lap * 0.5]], 0.045, k.fine ? 7 : 4));
      k.move(s * 0.86, -0.1, -0.3, 0, 0, 0, () => k.style(STEEL).add(sphere(0.15, k.fine ? 12 : 6, k.fine ? 8 : 4)));
      if (k.fine && v) k.style(GLOW, 0.9, 0).move(s * 0.97, 0.03, -0.12, 0, 0, 0, () => k.add(sphere(0.045, 8, 5, 0.7)));
      leg(s);
    });
    k.style(STEEL).add(plate({ a: -PI / 2, w: rad(104), z0: 0.06, z1: -L - 0.04, r0: 0.9, r1: 0.98, t: 0.055, b: 0.024, nu: k.fine ? 7 : 3, nv: 1, R: centR }), 0.6);
    ribs(k, rad(56), 0.52, L, 3, B);
  },
  tail(k) {
    k.bone(0);
    k.style(A).add(loft([[0.1, 0.9], [-0.35, 0.95], [-0.85, 0.62], [-1.05, 0.25]].map(([z, r]) => Array.from({ length: 14 }, (_, j): V3 => {
      const a = (j / 14) * PI * 2;
      return [Math.cos(a) * r * centR(a), Math.sin(a) * r * centR(a), z];
    }))), 0.7);
    // The last pair of legs trails behind as a long armed fork.
    k.mirror((s) => k.bound(BIND.FLARE, s * 0.45, [s * 0.45, 0, -0.8], [0, 1, 0], () => {
      const p: V3[] = [[s * 0.42, 0, -0.75], [s * 0.85, 0.16, -1.25], [s * 1.05, 0.2, -1.95], [s * 0.95, 0.1, -2.7], [s * 0.7, -0.05, -3.3]];
      k.style(B).add(tube(p, (t) => 0.13 * (1 - t) ** 0.6 + 0.01, k.fine ? 8 : 5));
      for (const i of [1, 2, 3]) k.style(STEEL).move(...p[i], 0, 0, 0, () => k.add(sphere(0.125 - i * 0.02, k.fine ? 10 : 5, 5)));
      if (k.fine) for (const i of [1, 2]) k.style(TOOTH).move(p[i][0] - s * 0.06, p[i][1], p[i][2] - 0.3, 0, 0, s * PI / 2, () => k.add(spike(0.24, 0.045, 0.6, 5)));
    }));
  },
};

/** Segmented feeler from `a` along `d`. Motion comes from the shader. */
export function whip(k: Kit, a: V3, d: V3, flare: V3, r: number, phase: number, amp: number, claw = false) {
  const n = k.fine ? 14 : 6, len = Math.hypot(...d), rx = -Math.asin(d[1] / len), ry = Math.atan2(d[0], d[2]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, R = r * (1 - 0.72 * t);
    k.bound(BIND.WHIP, 0, [t, phase, amp], flare, () => {
      k.style(i % 4 === 3 ? ACCENT : i % 2 ? STEEL : DARK, 1);
      k.move(a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t, 0, 0, 0, () => k.move(0, 0, 0, 0, ry, 0, () => k.move(0, 0, 0, rx, 0, 0, () => {
        const h = (len / n) * 0.62;
        k.add(lathe([[R * 0.7, -h], [R, -h * 0.6], [R, h * 0.6], [R * 0.7, h]], k.fine ? 8 : 5), 0.7);
        if (i === n - 1) {
          if (claw) k.style(TOOTH).move(0, 0, h * 0.6, PI / 2, 0, 0, () => k.add(spike(0.24, 0.05, 0.6, 5, 0.7, 4)));
          else k.style(GLOW, 1, 0).move(0, 0, h, 0, 0, 0, () => k.add(sphere(R * 1.25, 8, 6)));
        }
      })));
    });
  }
}

export const BODIES: Record<SpeciesId, BodyDef> = { hexjaw, lotus, tricone, sawjaw, stag, iris, centipede };
