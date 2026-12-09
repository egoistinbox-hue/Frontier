// Anatomical definition of a spotted hyena (Crocuta crocuta) as a signed
// distance field, in metres.  X = forward, Y = up, Z = right.
//
// Proportions are taken from adult female spotted hyenas: shoulder height
// ~0.80 m, nose-to-tail-base ~1.62 m, head carried level with or slightly
// above the withers, long slender legs, deep brisket, high withers sloping
// gently down to the rump, heavy neck with a shaggy crest.

import { Field, sdEllipsoid, sdCapsule, smin } from '../geom/field.js';
import { buildHeadField } from './head.js';

const normalizeV = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const BODY_BOX = { min: [-0.80, -0.006, -0.245], max: [0.92, 0.99, 0.245] };

// A little half-body builder: every op is mirrored across Z when s = ±1.
export function buildHyenaField(opts = {}) {
  const f = new Field({ min: [-0.88, -0.08, -0.32], max: [0.98, 1.06, 0.32] }, 0.085);
  const ell = (c, r, k, lo = null, hi = null) => {
    f.add(
      (x, y, z) => sdEllipsoid(x, y, z, c, r),
      lo || [c[0] - r[0], c[1] - r[1], c[2] - r[2]],
      hi || [c[0] + r[0], c[1] + r[1], c[2] + r[2]],
      k
    );
  };
  const cap = (a, b, ra, rb, k) => {
    const lo = [
      Math.min(a[0] - ra, b[0] - rb),
      Math.min(a[1] - ra, b[1] - rb),
      Math.min(a[2] - ra, b[2] - rb),
    ];
    const hi = [
      Math.max(a[0] + ra, b[0] + rb),
      Math.max(a[1] + ra, b[1] + rb),
      Math.max(a[2] + ra, b[2] + rb),
    ];
    f.add((x, y, z) => sdCapsule(x, y, z, a, b, ra, rb), lo, hi, k);
  };
  const mir = (s) => (p) => [p[0], p[1], p[2] * s];

  // ------------------------------------------------------------------ torso
  // rump -> waist -> ribcage -> chest.  Each entry: centre, radii, blend.
  const torso = [
    [[-0.520, 0.590, 0], [0.145, 0.140, 0.130], 0.06], // pelvis / rump
    [[-0.380, 0.570, 0], [0.160, 0.160, 0.128], 0.07], // loin
    [[-0.180, 0.560, 0], [0.180, 0.190, 0.145], 0.07], // rear ribs
    [[0.030, 0.565, 0], [0.200, 0.215, 0.158], 0.07], // barrel
    [[0.230, 0.600, 0], [0.170, 0.190, 0.150], 0.07], // chest / brisket
    [[0.330, 0.655, 0], [0.120, 0.140, 0.130], 0.07], // breast
  ];
  for (const [c, r, k] of torso) ell(c, r, k);

  // slight flattening of the back between the withers and the rump
  ell([-0.230, 0.640, 0], [0.230, 0.070, 0.130], 0.09);
  // brisket: the deep keel between the forelegs
  ell([0.238, 0.455, 0], [0.105, 0.085, 0.088], 0.07);
  // spine ridge / withers: a soft crest running the length of the back
  cap([-0.545, 0.680, 0], [0.115, 0.775, 0], 0.042, 0.050, 0.085);
  cap([-0.200, 0.750, 0], [0.200, 0.735, 0], 0.048, 0.046, 0.05);
  // small of the back hollows slightly behind the ribs
  // (handled by the placement of the ellipsoids rather than a subtraction)

  // --------------------------------------------------------------- neck/mane
  // Thick, sloping up and forward to the head.  The crest of longer fur
  // continues the withers up the top of the neck.
  cap([0.170, 0.742, 0], [0.628, 0.822, 0], 0.150, 0.082, 0.10);
  // throat / underside fullness
  cap([0.250, 0.578, 0], [0.640, 0.768, 0], 0.094, 0.060, 0.085);
  // mane crest along the top of the neck
  cap([0.075, 0.800, 0], [0.624, 0.872, 0], 0.060, 0.028, 0.05);
ell([0.360, 0.846, 0], [0.135, 0.040, 0.050], 0.06);

  // ------------------------------------------------------------------ skull
  const S = [0.655, 0.862, 0];
  ell(S, [0.098, 0.082, 0.076], 0.05);
  // forehead / cranium top, flattened and slightly domed
  ell([0.648, 0.900, 0], [0.082, 0.045, 0.068], 0.045);
  // zygomatic + masseter masses: broad cheeks
  for (const s of [1, -1]) {
    const M = mir(s);
    ell(M([0.648, 0.820, 0.054]), [0.080, 0.062, 0.030], 0.04);
    // brow ridge
    ell(M([0.706, 0.888, 0.048]), [0.044, 0.024, 0.028], 0.03);
  }
  // muzzle: deep at the base, tapering to the nose pad
  cap([0.700, 0.848, 0], [0.834, 0.818, 0], 0.062, 0.038, 0.04);
  ell([0.760, 0.832, 0], [0.060, 0.050, 0.050], 0.03);
  // philtrum / upper lip line
  cap([0.706, 0.800, 0], [0.842, 0.796, 0], 0.048, 0.030, 0.025);
  // lower jaw and chin
  cap([0.690, 0.792, 0], [0.836, 0.796, 0], 0.050, 0.030, 0.03);
  ell([0.742, 0.780, 0], [0.055, 0.040, 0.048], 0.03);
  // flews: soft lip fullness at the corners of the mouth
  for (const s of [1, -1]) {
    const M = mir(s);
    ell(M([0.760, 0.790, 0.040]), [0.052, 0.026, 0.020], 0.022);
  }
  // stop between forehead and muzzle – a subtle dip, not a hard edge
  for (const s of [1, -1]) {
    const M = mir(s);
    f.sub(
      (x, y, z) => sdEllipsoid(x, y, z, M([0.712, 0.918, 0.050]), [0.030, 0.022, 0.026]),
      [0.68, 0.89, 0.02 * s],
      [0.75, 0.95, 0.08 * s],
      0.02
    );
  }

  // ------------------------------------------------------------------- ears
  // Broad, rounded, shallow bowls.  A thin shell is subtracted from the front
  // to make the cup, with a thick rim running around the outside.
  for (const s of [1, -1]) {
    const ec = [0.640, 0.888, 0.062 * s];
    const R = 0.066;
    // local frame: E1 points up-and-out, E2 forward, N out of the ear face
    const E1 = normalizeV([0.30 * s, 0.95, 0.10 * s]);
    const E2 = normalizeV([0.94, -0.28, 0.0]);
    const N = normalizeV([
      E1[1] * E2[2] - E1[2] * E2[1],
      E1[2] * E2[0] - E1[0] * E2[2],
      E1[0] * E2[1] - E1[1] * E2[0],
    ]);
    f.add(
      (x, y, z) => {
        const dx = x - ec[0], dy = y - ec[1], dz = z - ec[2];
        const a = dx * E1[0] + dy * E1[1] + dz * E1[2]; // up the ear
        const b = dx * E2[0] + dy * E2[1] + dz * E2[2]; // across
        const n = dx * N[0] + dy * N[1] + dz * N[2];    // thickness
        // outline: slightly egg-shaped, wider at the base
        const wid = 1.0 - 0.18 * clamp(a / R, -1, 1);
        const outer = Math.hypot(b * wid, a * 0.97) - R;
        const shell = Math.max(outer, Math.abs(n) - 0.014);
        // cup: inner disc, only in the front half of the shell
        const inner = Math.hypot(b * wid * 1.02, a) - (R - 0.022);
        const cup = Math.min(inner, n + 0.004);
        return Math.max(shell, -cup);
      },
      [ec[0] - R - 0.03, ec[1] - R - 0.03, ec[2] - R - 0.03],
      [ec[0] + R + 0.03, ec[1] + R + 0.03, ec[2] + R + 0.03],
      0.008
    );
  }

  // ------------------------------------------------------------------- legs
  const fore = [
    [0.150, 0.705, 0.098, 0.082, 0.070], // scapula top
    [0.120, 0.560, 0.104, 0.074, 0.060], // shoulder joint -> upper arm
    [0.112, 0.400, 0.116, 0.052, 0.043], // elbow
    [0.120, 0.240, 0.114, 0.034, 0.032], // forearm -> carpus
    [0.128, 0.115, 0.113, 0.028, 0.027], // cannon
    [0.136, 0.055, 0.112, 0.027, 0.027], // pastern
  ];
  const hind = [
    [-0.500, 0.645, 0.090, 0.104, 0.084], // hip / gluteal
    [-0.425, 0.520, 0.112, 0.088, 0.068], // thigh
    [-0.360, 0.395, 0.126, 0.060, 0.050], // stifle
    [-0.448, 0.255, 0.114, 0.038, 0.031], // tibia -> hock
    [-0.482, 0.150, 0.108, 0.028, 0.027], // metatarsus
    [-0.488, 0.060, 0.106, 0.026, 0.026],
  ];
  for (const s of [1, -1]) {
    const M = mir(s);
    for (let i = 0; i < fore.length - 1; i++) {
      const a = fore[i], b = fore[i + 1];
      cap(M([a[0], a[1], a[2]]), M([b[0], b[1], b[2]]), a[3], b[4], 0.05);
    }
    for (let i = 0; i < hind.length - 1; i++) {
      const a = hind[i], b = hind[i + 1];
      cap(M([a[0], a[1], a[2]]), M([b[0], b[1], b[2]]), a[3], b[4], 0.05);
    }

    // --- muscle masses
    // shoulder blade plate, visible under the skin
    ell(M([0.075, 0.680, 0.098]), [0.100, 0.120, 0.046], 0.08);
    // upper arm / triceps
    ell(M([0.072, 0.480, 0.110]), [0.064, 0.115, 0.044], 0.06);
    // forearm belly
    ell(M([0.120, 0.300, 0.114]), [0.045, 0.085, 0.038], 0.05);
    // thigh (quadriceps + hamstring), the biggest mass in the hindquarter
    ell(M([-0.430, 0.500, 0.098]), [0.115, 0.140, 0.062], 0.08);
    ell(M([-0.535, 0.548, 0.088]), [0.082, 0.112, 0.058], 0.08);
    // calf
    ell(M([-0.410, 0.330, 0.112]), [0.050, 0.080, 0.040], 0.05);
    // point of the hock, slightly proud
    ell(M([-0.452, 0.262, 0.108]), [0.030, 0.032, 0.030], 0.02);

    // --- paws: pad + four toes with claws
    const paw = (cx, cz, sc) => {
      ell([cx, 0.040 * sc, cz], [0.050 * sc, 0.040 * sc, 0.044 * sc], 0.028);
      for (let i = 0; i < 4; i++) {
        const a = ((i - 1.5) / 3) * 0.85;
        const tx = cx + Math.cos(a) * 0.040 * sc;
        const tz = cz + Math.sin(a) * 0.041 * sc;
        ell([tx, 0.026 * sc, tz], [0.028 * sc, 0.024 * sc, 0.018 * sc], 0.016);
        // claw – small, blunt, slightly raised
        ell([tx + 0.018 * sc, 0.020 * sc, tz + Math.sin(a) * 0.014 * sc], [0.016 * sc, 0.011 * sc, 0.009 * sc], 0.01);
      }
    };
    paw(M([0.142, 0, 0.112])[0], 0.112 * s, 1.0);
    paw(M([-0.486, 0, 0.106])[0], 0.106 * s, 0.95);
  }

  // ------------------------------------------------------------------- head
  // The head field is authored in head-local space; place it on the neck with a
  // small pitch so the muzzle sits slightly below the eyes, as in life.
  const headField = buildHeadField();
  const HEAD_ORG = [0.668, 0.845, 0];
  const PITCH = -0.10; // nose down a touch
  const cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  f.add(
    (x, y, z) => {
      const dx = x - HEAD_ORG[0], dy = y - HEAD_ORG[1], dz = z - HEAD_ORG[2];
      const lx = dx * cp - dy * sp;
      const ly = dx * sp + dy * cp;
      return headField.eval(lx, ly, dz);
    },
    [HEAD_ORG[0] - 0.20, HEAD_ORG[1] - 0.20, -0.12],
    [HEAD_ORG[0] + 0.26, HEAD_ORG[1] + 0.14, 0.12],
    0.02
  );

  // ------------------------------------------------------------------- tail
  // Short, thick at the base, hanging close to the rump – typical of Crocuta.
  cap([-0.585, 0.635, 0], [-0.640, 0.545, 0], 0.044, 0.032, 0.025);
  cap([-0.640, 0.545, 0], [-0.652, 0.440, 0], 0.032, 0.021, 0.02);
  ell([-0.656, 0.410, 0], [0.021, 0.030, 0.021], 0.02);

  return f;
}
