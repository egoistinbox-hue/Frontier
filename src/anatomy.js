// Anatomy of a spotted hyena (Crocuta crocuta), expressed as signed
// distance fields.  Everything below is in metres: +Z is forward (nose),
// +Y is up, ground plane at y = 0.
//
// Reference proportions: shoulder height ~0.84 m, nose-to-tail-base ~1.2 m,
// deep barrel chest (sternum near 0.46 m), withers higher than the croup,
// tucked-up loin, forelegs longer than hindlegs, massive neck and skull,
// blunt muzzle, rounded ears, short tufted tail.
//
// The torso, neck and head are one fused surface.  Each limb and the tail are
// separate fields whose joints are buried inside the body, so they can swing
// without tearing the mesh.

import { capsule, ellipsoid, ellipsoidX, unionPruned, subtract } from './sdf.js';

// --- joint positions (left side; mirror x for the right) -------------------
export const FORE_LIMB = {
  shoulder: [-0.092, 0.615, 0.205],
  elbow: [-0.110, 0.420, 0.130],
  wrist: [-0.106, 0.155, 0.160],
  paw: [-0.100, 0.034, 0.178],
};

export const HIND_LIMB = {
  hip: [-0.100, 0.585, -0.345],
  stifle: [-0.118, 0.385, -0.272],
  hock: [-0.106, 0.200, -0.400],
  paw: [-0.102, 0.034, -0.362],
};

export const TAIL_BASE = [0, 0.664, -0.452];

// ---- torso ---------------------------------------------------------------
// Longitudinal profile: [z, topY, bottomY, halfWidth]
const TORSO = [
  [-0.500, 0.700, 0.606, 0.068], // tail root, small rump
  [-0.440, 0.716, 0.560, 0.100],
  [-0.380, 0.734, 0.536, 0.124],
  [-0.310, 0.749, 0.522, 0.138],
  [-0.230, 0.764, 0.514, 0.142],
  [-0.140, 0.783, 0.500, 0.142],
  [-0.050, 0.802, 0.484, 0.149],
  [0.030, 0.819, 0.470, 0.159],
  [0.100, 0.830, 0.464, 0.165], // ribcage, deepest point
  [0.170, 0.838, 0.470, 0.162], // withers, highest point
  [0.240, 0.826, 0.484, 0.154],
  [0.300, 0.806, 0.508, 0.142],
  [0.355, 0.790, 0.538, 0.128], // base of neck
  [0.405, 0.776, 0.572, 0.115],
  [0.450, 0.764, 0.606, 0.104],
  [0.490, 0.756, 0.632, 0.099],
];

// Resample the profile so the union of ellipsoids stays perfectly smooth.
function resample(profile, step = 0.024) {
  const out = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i], b = profile[i + 1];
    const n = Math.max(1, Math.round(Math.abs(b[0] - a[0]) / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      out.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
        a[3] + (b[3] - a[3]) * t,
      ]);
    }
  }
  out.push(profile[profile.length - 1].slice());
  return out;
}

function addTorso(parts) {
  for (const [z, top, bot, w] of resample(TORSO)) {
    parts.push({ fn: ellipsoid(0, (top + bot) / 2, z, w, (top - bot) / 2, 0.052), k: 0.030 });
  }
  // sternum / brisket, hanging between the forelegs
  parts.push({ fn: ellipsoid(0, 0.548, 0.148, 0.104, 0.090, 0.118), k: 0.035 });
  // shoulder blade + pectoral masses (the forelimbs plug into these)
  for (const s of [-1, 1]) {
    parts.push({ fn: ellipsoidX(s * 0.078, 0.585, 0.205, 0.060, 0.118, 0.086, 0.26), k: 0.030 });
    parts.push({ fn: ellipsoid(s * 0.064, 0.520, 0.205, 0.070, 0.064, 0.082), k: 0.032 });
    // deltoid / arm sleeve, hiding where the limb enters the body
    parts.push({ fn: ellipsoidX(s * 0.086, 0.545, 0.190, 0.056, 0.080, 0.072, 0.18), k: 0.030 });
  }
  // haunch + hamstring masses over the hip joints
  for (const s of [-1, 1]) {
    parts.push({ fn: ellipsoidX(s * 0.074, 0.515, -0.330, 0.094, 0.140, 0.110, -0.14), k: 0.028 });
    parts.push({ fn: ellipsoidX(s * 0.062, 0.470, -0.392, 0.056, 0.100, 0.066, -0.28), k: 0.028 });
    // thigh sleeve over the hip joint
    parts.push({ fn: ellipsoidX(s * 0.082, 0.500, -0.350, 0.070, 0.095, 0.090, -0.10), k: 0.028 });
  }
}

// ---- head ---------------------------------------------------------------
export function headParts() {
  return [
    // cranium
    { fn: ellipsoid(0, 0.712, 0.575, 0.095, 0.083, 0.100), k: 0.026 },
    // occiput, rolling into the neck
    { fn: ellipsoid(0, 0.700, 0.505, 0.084, 0.074, 0.062), k: 0.030 },
    // forehead / brow platform
    { fn: ellipsoid(0, 0.748, 0.645, 0.072, 0.044, 0.048), k: 0.024 },
    // brow ridges
    { fn: ellipsoid(-0.051, 0.736, 0.652, 0.038, 0.024, 0.038), k: 0.018 },
    { fn: ellipsoid(0.051, 0.736, 0.652, 0.038, 0.024, 0.038), k: 0.018 },
    // cheek / masseter muscles
    { fn: ellipsoid(-0.072, 0.672, 0.600, 0.044, 0.058, 0.068), k: 0.024 },
    { fn: ellipsoid(0.072, 0.672, 0.600, 0.044, 0.058, 0.068), k: 0.024 },
    // muzzle: broad at the base, tapering to the nose
    { fn: ellipsoid(0, 0.706, 0.690, 0.048, 0.044, 0.055), k: 0.022 },
    { fn: ellipsoid(0, 0.702, 0.731, 0.042, 0.040, 0.040), k: 0.018 },
    { fn: ellipsoid(0, 0.700, 0.762, 0.034, 0.033, 0.026), k: 0.014 },
    // upper lip line
    { fn: ellipsoid(0, 0.688, 0.722, 0.040, 0.020, 0.055), k: 0.014 },
    // jaw flange / lower cheek
    { fn: ellipsoid(0, 0.664, 0.700, 0.042, 0.024, 0.060), k: 0.020 },
    // throat, tying the skull into the neck
    { fn: ellipsoid(0, 0.650, 0.560, 0.080, 0.070, 0.070), k: 0.028 },
  ];
}

// ---- limbs (each limb is its own field, joint buried in the body) --------
export function buildLimbField(kind, sign) {
  const parts = [];
  if (kind === 'fore') {
    const { shoulder: sh, elbow: el, wrist: wr, paw: pw } = FORE_LIMB;
    const s = sign;
    parts.push(
      { fn: capsule(s * sh[0], sh[1] + 0.055, sh[2] - 0.005, s * el[0], el[1], el[2], 0.060, 0.046), k: 0.028 },
      { fn: capsule(s * el[0], el[1], el[2], s * wr[0], wr[1], wr[2], 0.050, 0.030), k: 0.018 },
      { fn: capsule(s * wr[0], wr[1], wr[2], s * pw[0], pw[1] + 0.014, pw[2], 0.030, 0.027), k: 0.012 },
      // elbow point
      { fn: ellipsoid(s * el[0], el[1] + 0.010, el[2] - 0.018, 0.029, 0.036, 0.030), k: 0.014 },
      // forearm muscle belly
      { fn: ellipsoidX(s * wr[0], 0.330, 0.142, 0.036, 0.070, 0.038, 0.10), k: 0.018 },
      // pastern and paw pad
      { fn: ellipsoid(s * pw[0], 0.027, pw[2] + 0.002, 0.042, 0.021, 0.048), k: 0.012 }
    );
  } else {
    const { hip: hp, stifle: st, hock: hk, paw: pw } = HIND_LIMB;
    const s = sign;
    parts.push(
      { fn: capsule(s * hp[0], hp[1] + 0.065, hp[2] + 0.010, s * st[0], st[1], st[2], 0.076, 0.045), k: 0.026 },
      { fn: capsule(s * st[0], st[1], st[2], s * hk[0], hk[1], hk[2], 0.047, 0.028), k: 0.016 },
      { fn: capsule(s * hk[0], hk[1], hk[2], s * pw[0], pw[1] + 0.014, pw[2], 0.028, 0.025), k: 0.011 },
      // kneecap
      { fn: ellipsoid(s * st[0], st[1] + 0.004, st[2] + 0.012, 0.027, 0.032, 0.028), k: 0.012 },
      // point of hock, jutting back
      { fn: ellipsoid(s * hk[0], hk[1] + 0.010, hk[2] - 0.020, 0.021, 0.026, 0.024), k: 0.010 },
      // paw
      { fn: ellipsoid(s * pw[0], 0.027, pw[2] + 0.002, 0.040, 0.021, 0.046), k: 0.011 }
    );
  }
  return unionPruned(parts);
}

export const FORE_BOUNDS = { min: [-0.19, -0.02, 0.02], max: [0.19, 0.70, 0.30] };
export const HIND_BOUNDS = { min: [-0.22, -0.02, -0.50], max: [0.22, 0.68, -0.18] };

// ---- tail ---------------------------------------------------------------
export function buildTailField() {
  return unionPruned([
    { fn: capsule(0, 0.664, -0.452, 0, 0.628, -0.516, 0.046, 0.036), k: 0.022 },
    { fn: capsule(0, 0.628, -0.516, 0, 0.570, -0.552, 0.036, 0.029), k: 0.013 },
    { fn: capsule(0, 0.570, -0.552, 0, 0.510, -0.556, 0.029, 0.022), k: 0.009 },
  ]);
}

export const TAIL_BOUNDS = { min: [-0.06, 0.49, -0.60], max: [0.06, 0.70, -0.43] };

// ---- the fused torso + neck + head --------------------------------------
export function buildBodyField() {
  const parts = [];
  addTorso(parts);
  parts.push(...headParts());
  const body = unionPruned(parts);
  // eye sockets, so the eyeballs sit in a recess rather than on a bulge
  return subtract(body, [
    ellipsoid(-0.056, 0.726, 0.662, 0.026, 0.023, 0.020),
    ellipsoid(0.056, 0.726, 0.662, 0.026, 0.023, 0.020),
  ]);
}

// Bounds for the meshing grid (no limbs, no tail).
export const BODY_BOUNDS = {
  min: [-0.22, 0.40, -0.56],
  max: [0.22, 0.88, 0.82],
};

// ---- jaw (lower mandible), a separate field so it can swing open --------
export function buildJawField() {
  return unionPruned([
    { fn: ellipsoid(0, 0.6575, 0.706, 0.034, 0.0225, 0.058), k: 0.016 },
    { fn: ellipsoid(0, 0.6605, 0.750, 0.027, 0.019, 0.024), k: 0.014 },
    { fn: capsule(-0.032, 0.661, 0.668, -0.037, 0.658, 0.736, 0.021, 0.016), k: 0.014 },
    { fn: capsule(0.032, 0.661, 0.668, 0.037, 0.658, 0.736, 0.021, 0.016), k: 0.014 },
    // ascending ramus, hidden inside the cheek
    { fn: capsule(-0.039, 0.657, 0.668, -0.044, 0.702, 0.634, 0.020, 0.018), k: 0.014 },
    { fn: capsule(0.039, 0.657, 0.668, 0.044, 0.702, 0.634, 0.020, 0.018), k: 0.014 },
  ]);
}

export const JAW_BOUNDS = {
  min: [-0.068, 0.615, 0.610],
  max: [0.068, 0.730, 0.800],
};
