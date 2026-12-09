// Head of a spotted hyena, sculpted in head-local coordinates.
// Local frame: +X forward (nose), +Y up, +Z to the animal's right.
// Origin: centre of the cranium.  Overall head length ~0.30 m.
import { Field, sdEllipsoid, sdCapsule, smin, smax } from '../geom/field.js';

export const HEAD_BOX = { min: [-0.135, -0.115, -0.100], max: [0.240, 0.090, 0.100] };

const V = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export function buildHeadField() {
  const f = new Field({ min: [-0.16, -0.14, -0.12], max: [0.26, 0.14, 0.12] }, 0.045);
  const ell = (c, r, k) =>
    f.add((x, y, z) => sdEllipsoid(x, y, z, c, r), [c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]], k);
  const cap = (a, b, ra, rb, k) =>
    f.add(
      (x, y, z) => sdCapsule(x, y, z, a, b, ra, rb),
      [Math.min(a[0] - ra, b[0] - rb), Math.min(a[1] - ra, b[1] - rb), Math.min(a[2] - ra, b[2] - rb)],
      [Math.max(a[0] + ra, b[0] + rb), Math.max(a[1] + ra, b[1] + rb), Math.max(a[2] + ra, b[2] + rb)],
      k
    );

  // ---- cranium: dome of the skull, narrower than it is long --------------
  ell([0.006, 0.004, 0], [0.072, 0.056, 0.052], 0.04);
  // occiput / back of the skull, where the neck attaches
  ell([-0.050, -0.002, 0], [0.036, 0.048, 0.046], 0.04);
  // forehead plate between and above the eyes
  ell([0.046, 0.020, 0], [0.040, 0.034, 0.045], 0.032);
  // low sagittal crest along the top centreline
  cap([-0.058, 0.048, 0], [0.020, 0.052, 0], 0.013, 0.015, 0.025);

  // ---- cheekbones and masseter: the widest point of the head -------------
  for (const s of [1, -1]) {
    // zygomatic arch, sweeping back from under the eye
    cap([0.052, -0.008, 0.046 * s], [-0.010, -0.016, 0.055 * s], 0.018, 0.019, 0.025);
    cap([-0.010, -0.016, 0.055 * s], [-0.062, -0.030, 0.042 * s], 0.019, 0.017, 0.025);
    // masseter sheet filling the cheek
    ell([-0.026, -0.038, 0.040 * s], [0.040, 0.028, 0.014], 0.026);
  }

  // ---- muzzle: long, deep at the base, blunt at the pad ------------------
  ell([0.096, -0.010, 0], [0.048, 0.040, 0.038], 0.03);
  cap([0.106, -0.012, 0], [0.188, -0.034, 0], 0.038, 0.028, 0.026);
  // squared-off front of the muzzle around the nose pad
  ell([0.196, -0.036, 0], [0.014, 0.020, 0.024], 0.016);
  // nasal bridge: a narrow ridge along the top of the snout
  cap([0.108, 0.014, 0], [0.186, -0.014, 0], 0.014, 0.010, 0.018);
  // whisker pads flanking the nose
  for (const s of [1, -1]) {
    ell([0.168, -0.042, 0.024 * s], [0.020, 0.014, 0.010], 0.012);
  }
  // upper lip line
  cap([0.100, -0.046, 0], [0.190, -0.048, 0], 0.024, 0.021, 0.02);
  // lower jaw: robust, squared off at the chin
  cap([0.090, -0.058, 0], [0.186, -0.056, 0], 0.028, 0.020, 0.022);
  ell([0.140, -0.060, 0], [0.040, 0.020, 0.028], 0.022);
  // lips close the mouth line along the side of the jaw
  for (const s of [1, -1]) {
    cap([0.066, -0.042, 0.030 * s], [0.166, -0.046, 0.022 * s], 0.011, 0.009, 0.01);
  }

  // ---- eyes -------------------------------------------------------------
  for (const s of [1, -1]) {
    // shallow dish for the eyeball, on the upper side of the skull
    f.sub(
      (x, y, z) => sdEllipsoid(x, y, z, [0.048, 0.022, 0.045 * s], [0.0106, 0.0090, 0.0048]),
      [0.036, 0.012, 0.038 * s],
      [0.060, 0.032, 0.052 * s],
      0.005
    );
    // brow ridge above the orbit
    ell([0.048, 0.040, 0.040 * s], [0.020, 0.010, 0.014], 0.014);
    // cheekbone under the eye
    ell([0.048, -0.004, 0.046 * s], [0.022, 0.013, 0.008], 0.012);
  }

  // ---- mouth crease -----------------------------------------------------
  f.sub(
    (x, y, z) => {
      const yLine = -0.0455 - (x - 0.10) * 0.02;
      const dist = Math.hypot(Math.abs(z) - (0.030 - (x - 0.10) * 0.09), y - yLine);
      return Math.max(dist - 0.0026, Math.abs(x - 0.132) - 0.044);
    },
    [0.080, -0.058, -0.042],
    [0.186, -0.032, 0.042],
    0.004
  );

  // ---- nostrils ---------------------------------------------------------
  for (const s of [1, -1]) {
    f.sub(
      (x, y, z) => sdEllipsoid(x, y, z, [0.206, -0.042, 0.0085 * s], [0.012, 0.008, 0.006]),
      [0.188, -0.056, 0.0],
      [0.222, -0.028, 0.017 * s],
      0.006
    );
  }
  return f;
}

// Ear: a thick, dished cup that opens forward and outward.  Built as a closed
// mesh: an inner (concave) sheet, an outer (convex) sheet, and a rounded rim.
export function buildEarGeometry(side = 1) {
  const pos = [], idx = [];
  const addV = (p) => (pos.push(p[0], p[1], p[2]), pos.length / 3 - 1);
  const rings = 14, segs = 60;
  const A = 0.048;  // half width across the ear
  const B = 0.058;  // half height up the ear
  const base = [-0.026, 0.024, 0.040 * side];
  // the ear surface normal (the direction the cup opens)
  const nrm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
  const N = nrm([0.42, 0.16, 0.90 * side]);
  const up0 = [0.0, 1.0, 0.0];
  let U = nrm([up0[1] * N[2] - up0[2] * N[1], up0[2] * N[0] - up0[0] * N[2], up0[0] * N[1] - up0[1] * N[0]]);
  let V = nrm([N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]]);
  // V should point up
  if (V[1] < 0) V = V.map((c) => -c);

  const sheetPt = (r, th, front) => {
    const ca = Math.cos(th), sa = Math.sin(th);
    // slightly egg-shaped outline, wider at the base
    const ex = A * ca * (1 - 0.10 * sa);
    const ey = B * sa;
    const rr = r;
    const k = Math.max(0, 1 - rr * rr);
    // concave dish toward the front, softly convex behind
    const off = front ? 0.006 - 0.016 * k : -0.010 - 0.008 * k;
    return [
      base[0] + U[0] * ex * rr + V[0] * ey * rr + N[0] * off,
      base[1] + U[1] * ex * rr + V[1] * ey * rr + N[1] * off,
      base[2] + U[2] * ex * rr + V[2] * ey * rr + N[2] * off,
    ];
  };

  const grids = [[], []];
  for (let f = 0; f < 2; f++) {
    // centre vertex of each sheet
    grids[f].push([addV(sheetPt(0, 0, f === 0))]);
    for (let i = 1; i <= rings; i++) {
      const r = Math.pow(i / rings, 0.9);
      const row = [];
      for (let j = 0; j < segs; j++) row.push(addV(sheetPt(r, (j / segs) * Math.PI * 2, f === 0)));
      grids[f].push(row);
    }
  }
  // fans + rings per sheet
  for (let f = 0; f < 2; f++) {
    const g = grids[f];
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % segs;
      if (f === 0) idx.push(g[0][0], g[1][j], g[1][j2]);
      else idx.push(g[0][0], g[1][j2], g[1][j]);
    }
    for (let i = 1; i < rings; i++)
      for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % segs;
        const a = g[i][j], b = g[i][j2], c = g[i + 1][j2], d = g[i + 1][j];
        if (f === 0) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
  }
  // rounded rim joining the two outer rings
  for (let j = 0; j < segs; j++) {
    const j2 = (j + 1) % segs;
    const a = grids[0][rings][j], b = grids[0][rings][j2];
    const c = grids[1][rings][j2], d = grids[1][rings][j];
    idx.push(a, b, c, a, c, d);
  }
  return { pos, idx };
}
