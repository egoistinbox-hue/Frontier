// Procedural spotted hyena (Crocuta crocuta) – pure geometry, no renderer deps.
// Units: metres in "design space".  +X = nose direction, +Y = up, +Z = animal's right.
// Built as a set of named meshes that share one continuous skin look.

import { Mesh, loft, ellipsoid, tube, weldMesh } from '../mesh.js';
import { catmullRomPoint, clamp, crSample, lerp, smoothstep, fbm, vnoise3 } from '../math.js';

// ---------------------------------------------------------------------------
// spine / torso
// ---------------------------------------------------------------------------
// s: 0 = tail root, 1 = base of neck.  A spotted hyena has high withers that
// slope steeply down to the rump, a deep barrel chest and a tucked waist.
const TORSO = [
  // x,     y,     halfWidth, up,    down
  [-0.640, 0.652, 0.070, 0.070, 0.062],
  [-0.610, 0.655, 0.150, 0.135, 0.125],
  [-0.545, 0.656, 0.196, 0.155, 0.150],
  [-0.450, 0.650, 0.214, 0.160, 0.163],
  [-0.340, 0.638, 0.219, 0.163, 0.170],
  [-0.230, 0.622, 0.220, 0.170, 0.176],
  [-0.120, 0.612, 0.230, 0.186, 0.186],
  [-0.010, 0.610, 0.243, 0.203, 0.196],
  [0.090, 0.614, 0.252, 0.218, 0.200],
  [0.190, 0.622, 0.254, 0.232, 0.196],
  [0.280, 0.632, 0.246, 0.245, 0.184],
  [0.360, 0.643, 0.228, 0.244, 0.170],
  [0.430, 0.657, 0.205, 0.230, 0.158],
  [0.490, 0.668, 0.184, 0.212, 0.150],
  [0.530, 0.676, 0.172, 0.200, 0.148],
];

// Column accessors with smooth interpolation.
const col = (i) => TORSO.map((r) => r[i]);
const CX = col(0), CY = col(1), CW = col(2), CU = col(3), CD = col(4);

export function torsoFrame(s) {
  return {
    x: crSample(CX, s),
    y: crSample(CY, s),
    w: crSample(CW, s),
    up: crSample(CU, s),
    dn: crSample(CD, s),
  };
}

// Slight superellipse so the cross-section reads as a ribcage rather than a sausage.
const ringExponent = (t) => 1.0;

export function buildTorso() {
  const ringsN = 76;
  const rings = [];
  for (let i = 0; i <= ringsN; i++) {
    const s = i / ringsN;
    const f = torsoFrame(s);
    // lateral axis is world Z, vertical axis is world Y; ring plane roughly in YZ
    rings.push({
      c: [f.x, f.y, 0],
      x: [0, 0, 1],
      y: [0, 1, 0],
      rx: f.w,
      ry: (f.up + f.dn) / 2,
    });
  }
  const m = loft(rings, 64, {
    name: 'torso',
    exponent: null,
    closedStart: true,
    closedEnd: true,
    shape(p, t, a, R) {
      const f = torsoFrame(t);
      // asymmetric vertical radius: more depth below the spine than above it
      const up = f.up, dn = f.dn;
      const sy = (p[1] - f.y);
      if (sy > 0) p[1] = f.y + sy * (up / ((up + dn) / 2));
      else p[1] = f.y + sy * (dn / ((up + dn) / 2));

      // --- anatomical sculpting ------------------------------------------
      const z = p[2];
      const lateral = Math.abs(z);
      const up01 = clamp((p[1] - f.y) / (up + 1e-6), -1, 1);

      // spine ridge: a soft crease along the top of the back
      if (up01 > 0.55) p[1] -= (up01 - 0.55) * f.up * 0.06;

      // shoulder blades / withers: broaden the top at the front of the barrel
      const wither = Math.exp(-Math.pow((t - 0.80) / 0.10, 2));
      p[1] += wither * (up01 > 0.4 ? 0.012 * (up01 - 0.4) : 0);

      // hamstring / rump muscle plates
      const rump = Math.exp(-Math.pow((t - 0.10) / 0.12, 2));
      const flankBand = Math.exp(-Math.pow((up01 + 0.15) / 0.5, 2));
      p[2] += Math.sign(z) * rump * flankBand * lateral / (f.w + 1e-6) * 0.018;

      // ribcage: gentle barrel swell on the lower flanks
      const rib = Math.exp(-Math.pow((t - 0.62) / 0.16, 2));
      const low = smoothstep(-0.1 - up01);
      p[2] += Math.sign(z) * rib * low * lateral / (f.w + 1e-6) * 0.012;

      // tuck-up of the belly between ribs and pelvis
      const tuck = Math.exp(-Math.pow((t - 0.36) / 0.13, 2));
      if (up01 < -0.35) p[1] += tuck * (up01 + 0.35) * 0.035;

      // surface irregularity so the silhouette is never mathematically perfect
      const n = fbm(p[0] * 9, p[1] * 9, p[2] * 9, 3) - 0.5;
      p[1] += n * 0.0045;
      p[2] += n * 0.004;
    },
  });
  return weldMesh(m, 2e-4);
}

// ---------------------------------------------------------------------------
// neck – thick, muscular, sloping down/forward from the withers
// ---------------------------------------------------------------------------
export function buildNeck() {
  const pts = [
    [0.500, 0.672],
    [0.560, 0.684],
    [0.620, 0.694],
    [0.680, 0.702],
    [0.740, 0.710],
    [0.790, 0.718],
  ];
  const rings = pts.map(([x, y], i) => {
    const t = i / (pts.length - 1);
    const r = lerp(0.168, 0.108, smoothstep(t * 0.95 + 0.02));
    return {
      c: [x, y - 0.012 * t, 0],
      x: [0, 0, 1],
      y: [0, 1, 0],
      rx: r * 0.94,
      ry: r * 1.06,
    };
  });
  const m = loft(rings, 48, {
    name: 'neck',
    exponent: null,
    closedStart: false,
    closedEnd: false,
    shape(p, t) {
      const up01 = clamp((p[1] - (0.672 + 0.046 * t)) / 0.18, -1, 1);
      // crest / mane ridge along the top of the neck
      if (up01 > 0.4) p[1] += (up01 - 0.4) * 0.028 * smoothstep(t * 1.3);
      // throat fullness
      if (up01 < -0.4) p[1] -= (up01 + 0.4) * 0.012;
      const n = fbm(p[0] * 11, p[1] * 11, p[2] * 11, 3) - 0.5;
      p[1] += n * 0.004;
    },
  });
  return m;
}

// ---------------------------------------------------------------------------
// head – broad cranium, heavy masseter, long blunt muzzle, rounded ears
// ---------------------------------------------------------------------------
const HEAD_C = [0.848, 0.726, 0];

export function buildCranium() {
  // Main skull mass. Flattened top, broad cheeks, tapering forward.
  const m = ellipsoid(HEAD_C, [0.118, 0.092, 0.086], 56, 40, {
    name: 'cranium',
    warp(p, phi, th) {
      const dx = p[0] - HEAD_C[0];
      const dy = p[1] - HEAD_C[1];
      const dz = p[2] - HEAD_C[2];
      // forehead: flatter on top, slight central furrow
      if (dy > 0) p[1] -= Math.pow(dy / 0.092, 2) * 0.014 * smoothstep((dx + 0.02) / 0.12);
      // heavy jaw muscle: bulge the lower rear sides
      const mass = smoothstep((0.03 - dx) / 0.11) * smoothstep((-dy + 0.03) / 0.09);
      p[2] += Math.sign(dz) * mass * 0.028;
      p[1] -= mass * 0.006;
      // occiput tucks in at the very back
      const back = smoothstep((-dx - 0.05) / 0.07);
      p[2] *= 1 - back * 0.18;
      // brow ridge above the eyes
      const brow = Math.exp(-Math.pow((dx - 0.052) / 0.045, 2)) * Math.exp(-Math.pow((dy - 0.036) / 0.03, 2));
      p[1] += brow * 0.012;
      p[2] += Math.sign(dz) * brow * Math.abs(dz) * 0.12;
      const n = fbm(p[0] * 14, p[1] * 14, p[2] * 14, 3) - 0.5;
      p[0] += n * 0.0022;
      p[1] += n * 0.002;
      p[2] += n * 0.002;
      return p;
    },
  });
  return m;
}

export function buildMuzzle() {
  // Sections from the front of the cranium out to the nose pad.
  const sec = [
    // x,    y,     halfW, halfH, drop
    [0.905, 0.716, 0.083, 0.078, 0.000],
    [0.945, 0.710, 0.076, 0.072, 0.000],
    [0.980, 0.702, 0.067, 0.064, 0.001],
    [1.010, 0.694, 0.060, 0.057, 0.002],
    [1.038, 0.686, 0.054, 0.051, 0.003],
    [1.060, 0.680, 0.049, 0.046, 0.004],
    [1.078, 0.675, 0.045, 0.042, 0.004],
  ];
  const rings = sec.map(([x, y, w, h], i) => ({
    c: [x, y - 0.004 * i, 0],
    x: [0, 0, 1],
    y: [0, 1, 0],
    rx: w,
    ry: h,
  }));
  const m = loft(rings, 56, {
    name: 'muzzle',
    exponent: null,
    closedStart: false,
    closedEnd: true,
    shape(p, t) {
      const z = p[2];
      const x = p[0];
      const yc = lerp(0.716, 0.675, t);
      const dy = p[1] - yc;
      const hh = lerp(0.078, 0.042, t);
      const up01 = clamp(dy / (hh + 1e-6), -1, 1);
      // nasal bridge: slight camber, with a soft dip in the middle of the snout
      if (up01 > 0) {
        const dip = Math.exp(-Math.pow((t - 0.42) / 0.28, 2));
        p[1] -= up01 * dip * 0.006;
      }
      // lips / flews flare a little at the sides of the mouth
      const lip = smoothstep((0.055 - Math.abs(x - 1.030)) / 0.03) * smoothstep((-up01 - 0.1) / 0.5);
      p[2] += Math.sign(z) * lip * 0.007;
      // whicker pads (whisker roots) subtly raised
      const pad = Math.exp(-Math.pow((x - 1.045) / 0.022, 2)) * Math.exp(-Math.pow((up01 + 0.15) / 0.35, 2));
      p[2] += Math.sign(z) * pad * 0.004;
      const n = fbm(p[0] * 16, p[1] * 16, p[2] * 16, 2) - 0.5;
      p[1] += n * 0.0018;
      p[2] += n * 0.0016;
    },
  });
  return m;
}

export function buildJaw() {
  const sec = [
    [0.930, 0.664, 0.070, 0.040],
    [0.968, 0.656, 0.064, 0.039],
    [1.005, 0.648, 0.057, 0.036],
    [1.040, 0.640, 0.049, 0.032],
    [1.066, 0.634, 0.041, 0.028],
    [1.080, 0.632, 0.034, 0.024],
  ];
  const rings = sec.map(([x, y, w, h]) => ({
    c: [x, y, 0],
    x: [0, 0, 1],
    y: [0, 1, 0],
    rx: w,
    ry: h,
  }));
  const m = loft(rings, 48, {
    name: 'jaw',
    closedStart: true,
    closedEnd: true,
    shape(p, t) {
      const n = fbm(p[0] * 18, p[1] * 18, p[2] * 18, 2) - 0.5;
      p[0] += n * 0.0015;
      p[1] += n * 0.0015;
    },
  });
  return m;
}

export function buildNose() {
  const c = [1.084, 0.672, 0];
  const m = ellipsoid(c, [0.020, 0.021, 0.030], 40, 26, {
    name: 'nose',
    warp(p) {
      const dx = (p[0] - c[0]) / 0.020;
      const dz = (p[2] - c[2]) / 0.030;
      const dy = (p[1] - c[1]) / 0.021;
      // philtrum groove straight down the middle of the nose
      if (dy < 0.2) p[2] -= Math.sign(dz || 1) * Math.exp(-Math.pow(dz * 3.2, 2)) * 0.004;
      // flatten the front face of the pad
      if (dx > 0.2) p[0] -= Math.pow(dx - 0.2, 2) * 0.006;
      // nostrils – two deep dimples on the lower front
      const nos = Math.exp(-Math.pow((dz - 0.62) / 0.3, 2) - Math.pow((dy + 0.05) / 0.4, 2));
      p[0] -= nos * 0.008;
      p[1] += nos * 0.002;
      return p;
    },
  });
  return m;
}

// Eye socket geometry: eyeball + lids + brow.  Returned as separate meshes so
// each can take its own material.
export function buildEye(side) {
  const s = side; // +1 right, -1 left
  const c = [0.936, 0.7425, 0.0665 * s];
  const r = 0.0205;
  const ball = ellipsoid(c, [r, r, r * 0.96], 36, 24, { name: 'eyeball' });
  // eyelid rim: a torus-ish ring of flesh around the eye, thicker above
  const lid = new Mesh('lid');
  const segs = 40;
  const grid = [];
  const lidPts = [];
  const rot = 0.5; // eyelid opening angle
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    // elliptical lid opening, tilted
    let ex = Math.cos(th) * 0.030;
    let ey = Math.sin(th) * 0.021;
    // almond shape: sharpen the corners
    const al = Math.sign(ey) * Math.pow(Math.abs(ey) / 0.021, 1.0);
    lidPts.push([ex, ey * (0.75 + 0.25 * Math.abs(ex) / 0.03) + 0.001]);
  }
  const bulge = 0.010;
  for (let ringI = 0; ringI <= 4; ringI++) {
    const f = ringI / 4;
    const row = [];
    for (let i = 0; i <= segs; i++) {
      const [ex, ey] = lidPts[i];
      const scale = 1 + f * 0.5;
      // the opening edge sits on the eyeball; outer rings fold back onto the face
      const px = c[0] + ex * scale * 0.85;
      const py = c[1] + ey * scale * 0.85;
      const pz = c[2] + s * (Math.sqrt(Math.max(0, r * r - (ex * 0.85) ** 2 - (ey * 0.9) ** 2)) * (1 - f * 0.62) + f * 0.004);
      row.push(lid.addVertex([px, py, pz]));
    }
    grid.push(row);
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < segs; j++) lid.addQuad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
  return { ball, lid };
}

// Rounded hyena ear: a thick, slightly cupped disc that leans out and forward.
export function buildEar(side) {
  const s = side;
  const base = [0.796, 0.792, 0.070 * s];
  // ear plane basis: up-and-out
  const up = [0.10, 0.97, 0.22 * s];
  const outW = [0.86, -0.10, 0.50 * s];
  const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
  const U = norm(up), W = norm(outW);
  const N = norm([U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]]);
  const H = 0.098, Wd = 0.072;
  const layers = 3;
  const m = new Mesh('ear');
  const outer = [], inner = [];
  const ringN = 26, arcN = 40;
  // ear outline: rounded, slightly pointed toward the outer top corner
  const outline = (v) => {
    // v: 0 base -> 1 tip
    const ang = v * Math.PI;
    const w = Math.sin(Math.pow(v, 0.72) * Math.PI) * 1.0;
    return clamp(w, 0, 1);
  };
  for (let lay = 0; lay < layers; lay++) {
    const sideOff = (lay - 1) * 0.007;
    const grid = [];
    for (let i = 0; i <= ringN; i++) {
      const v = i / ringN;
      const row = [];
      const wv = outline(v);
      for (let j = 0; j <= arcN; j++) {
        const u = (j / arcN) * 2 - 1;
        const taper = Math.pow(1 - v, 0.55) * 0.45 + 0.55;
        const width = Wd * wv * taper;
        const cup = Math.cos(u * Math.PI * 0.5); // 1 at center, 0 at rim
        const bowl = -Math.pow(cup, 2.2) * 0.020 * (1 - v * 0.35) * (1 - Math.abs(sideOff) * 20);
        const p = [
          base[0] + W[0] * u * width + U[0] * v * H + N[0] * (sideOff + bowl),
          base[1] + W[1] * u * width + U[1] * v * H + N[1] * (sideOff + bowl),
          base[2] + W[2] * u * width + U[2] * v * H + N[2] * (sideOff + bowl),
        ];
        row.push(m.addVertex(p));
      }
      grid.push(row);
    }
    if (lay < layers - 1) {
      // connect layers at the rim so the ear has thickness
      const nextGridStart = m.vertCount;
      const next = [];
      for (let i = 0; i <= ringN; i++) {
        const v = i / ringN;
        const row = [];
        const wv = outline(v);
        const sideOff2 = (lay) * 0.007;
        for (let j = 0; j <= arcN; j++) {
          const u = (j / arcN) * 2 - 1;
          const taper = Math.pow(1 - v, 0.55) * 0.45 + 0.55;
          const width = Wd * wv * taper;
          const cup = Math.cos(u * Math.PI * 0.5);
          const bowl = -Math.pow(cup, 2.2) * 0.020 * (1 - v * 0.35);
          const p = [
            base[0] + W[0] * u * width + U[0] * v * H + N[0] * (sideOff2 + bowl),
            base[1] + W[1] * u * width + U[1] * v * H + N[1] * (sideOff2 + bowl),
            base[2] + W[2] * u * width + U[2] * v * H + N[2] * (sideOff2 + bowl),
          ];
          row.push(m.addVertex(p));
        }
        next.push(row);
      }
      for (let i = 0; i < ringN; i++) {
        for (let j = 0; j < arcN; j++) {
          m.addQuad(grid[i][j], grid[i][j + 1], next[i][j + 1], next[i][j]);
        }
      }
      // skip duplicate layer coordinates by continuing from the new grid
    }
    for (let i = 0; i < ringN; i++)
      for (let j = 0; j < arcN; j++) m.addQuad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]);
  }
  return weldMesh(m, 1e-4);
}

// ---------------------------------------------------------------------------
// legs
// ---------------------------------------------------------------------------
// Foreleg: scapula high on the ribcage, elbow tucked back, sturdy cannon bone.
export function buildForeleg(side) {
  const s = side;
  const shoulder = [0.245, 0.735, 0.112 * s];
  const elbow = [0.232, 0.500, 0.148 * s];
  const carpus = [0.276, 0.215, 0.140 * s];
  const pastern = [0.286, 0.088, 0.136 * s];
  const pts = [shoulder, [0.208, 0.640, 0.128 * s], elbow, [0.246, 0.395, 0.144 * s], carpus, pastern];
  const radii = [0.118, 0.098, 0.072, 0.060, 0.040, 0.036];
  const m = tube(pts, radii, 36, { name: 'foreleg', samples: 40, squash: (t) => lerp(1.0, 0.92, t) });
  return m;
}

export function buildHindleg(side) {
  const s = side;
  const hip = [-0.470, 0.672, 0.118 * s];
  const stifle = [-0.372, 0.455, 0.152 * s];
  const hock = [-0.492, 0.210, 0.126 * s];
  const pastern = [-0.452, 0.090, 0.130 * s];
  const pts = [hip, [-0.430, 0.600, 0.140 * s], stifle, [-0.436, 0.330, 0.140 * s], hock, pastern];
  const radii = [0.130, 0.108, 0.072, 0.056, 0.036, 0.034];
  const m = tube(pts, radii, 36, { name: 'hindleg', samples: 40, squash: (t) => lerp(1.0, 0.92, t) });
  return m;
}

export function buildPaw(x, z, scale, name = 'paw') {
  // Main pad mass, slightly splayed.
  const m = new Mesh(name);
  const pad = ellipsoid([x, 0.036 * scale, z], [0.058 * scale, 0.036 * scale, 0.050 * scale], 36, 20, {
    name: 'padmass',
    warp(p) {
      p[1] = Math.max(p[1], 0.002);
      return p;
    },
  });
  m.merge(pad);
  // toes: four, arranged in a fan in front of the pad
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const ang = (t - 0.5) * 1.15;
    const tx = x + Math.cos(ang) * 0.052 * scale;
    const tz = z + Math.sin(ang) * 0.052 * scale;
    const toe = ellipsoid([tx, 0.026 * scale, tz], [0.032 * scale, 0.026 * scale, 0.021 * scale], 28, 16, {
      name: 'toe',
      warp(p) {
        p[1] = Math.max(p[1], 0.002);
        return p;
      },
    });
    m.merge(toe);
    // claw
    const claw = ellipsoid(
      [tx + Math.cos(ang) * 0.020 * scale, 0.017 * scale, tz + Math.sin(ang) * 0.020 * scale],
      [0.020 * scale, 0.010 * scale, 0.008 * scale],
      20,
      12,
      { name: 'claw' }
    );
    m.merge(claw);
  }
  return m;
}

// ---------------------------------------------------------------------------
// tail – short, bushy, hanging with a gentle S
// ---------------------------------------------------------------------------
export function buildTail() {
  const pts = [
    [-0.628, 0.664, 0],
    [-0.680, 0.628, 0],
    [-0.722, 0.560, 0],
    [-0.748, 0.470, 0],
    [-0.762, 0.378, 0],
    [-0.770, 0.300, 0],
  ];
  const radii = [0.062, 0.052, 0.045, 0.040, 0.036, 0.024];
  return tube(pts, radii, 28, { name: 'tail', samples: 34, squash: () => 0.95 });
}

// ---------------------------------------------------------------------------
// assembly
// ---------------------------------------------------------------------------
export function buildHyena() {
  const parts = [];
  const add = (mesh, kind, extra = {}) => parts.push({ mesh, kind, ...extra });

  add(buildTorso(), 'torso');
  add(buildNeck(), 'neck');
  add(buildCranium(), 'head');
  add(buildMuzzle(), 'muzzle');
  add(buildJaw(), 'jaw');
  add(buildNose(), 'nose');
  add(buildTail(), 'tail');

  for (const s of [1, -1]) {
    const eye = buildEye(s);
    add(eye.ball, 'eye', { side: s });
    add(eye.lid, 'lid', { side: s });
    add(buildEar(s), 'ear', { side: s });
    add(buildForeleg(s), 'foreleg', { side: s });
    add(buildHindleg(s), 'hindleg', { side: s });
    add(buildPaw(0.300, 0.140 * s, 1.0, 'forepaw'), 'forepaw', { side: s });
    add(buildPaw(-0.446, 0.132 * s, 0.94, 'hindpaw'), 'hindpaw', { side: s });
  }
  return parts;
}
