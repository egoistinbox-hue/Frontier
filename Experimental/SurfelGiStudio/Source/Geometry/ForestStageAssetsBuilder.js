/*====================================================================================================================================
                                                   FORESTSTAGEASSETSBUILDER.JS
====================================================================================================================================*/
// Procedural Forest Stage Ecosystem Assets for WebGPU Surfel GI:
//   - Sculpted Velvet Cushion Moss Island + Damp River Pebbles + Woodland Puddle + Granite Outcrops
//   - Gnarled Fallen Weathered Mossy Log with Flaring Roots & Moss Caps
//   - Exact Y-up Port of Frontier's BotanicalGenerator.cpp `BuildFernGeometry` (1-pinnate SwordFern & 2-pinnate BrackenFern + Crosiers)

import { StudioMaterialCode } from "../Levels/StudioMaterialPalette.js";
import { StudioMeshBuilder } from "./StudioProceduralSurface.js?v=20261125f9";

const TAU = Math.PI * 2.0;
const GOLDEN_ANGLE = 2.399963229728653;
const DEG2RAD = Math.PI / 180.0;

function makeDetRng(seed) {
  let s = (seed >>> 0) ^ 0x4f3ea913;
  return {
    next01() {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296.0;
    },
    range(a, b) {
      return a + (b - a) * this.next01();
    },
    vary(base, spread) {
      return base + (this.next01() * 2.0 - 1.0) * spread;
    },
  };
}

function v3Norm(v, fb = [0, 1, 0]) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-7 ? [v[0] / l, v[1] / l, v[2] / l] : fb;
}
function v3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function v3AddScaled(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
function v3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function v3RotateAxis(v, axis, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const k = v3Norm(axis);
  const d = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
  const cr = v3Cross(k, v);
  return [
    v[0] * c + cr[0] * s + k[0] * d * (1.0 - c),
    v[1] * c + cr[1] * s + k[1] * d * (1.0 - c),
    v[2] * c + cr[2] * s + k[2] * d * (1.0 - c),
  ];
}
function smoothstep(e0, e1, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3.0 - 2.0 * t);
}

function pushEllipsoid(B, center, radii, nSegs, nRings, matSlot) {
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const ringPts = [];
  const ringNrms = [];
  for (let r = 0; r <= nRings; r++) {
    const phi = (r / nRings) * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const pts = [], nrms = [];
    for (let s = 0; s <= nSegs; s++) {
      const th = (s / nSegs) * TAU;
      const nx = sp * Math.cos(th), ny = cp, nz = sp * Math.sin(th);
      pts.push([cx + nx * rx, cy + ny * ry, cz + nz * rz]);
      nrms.push(v3Norm([nx / Math.max(1e-4, rx), ny / Math.max(1e-4, ry), nz / Math.max(1e-4, rz)]));
    }
    ringPts.push(pts);
    ringNrms.push(nrms);
  }
  for (let r = 0; r < nRings; r++) {
    for (let s = 0; s < nSegs; s++) {
      const p00 = ringPts[r][s],     p10 = ringPts[r][s + 1];
      const p01 = ringPts[r + 1][s], p11 = ringPts[r + 1][s + 1];
      const n00 = ringNrms[r][s],     n10 = ringNrms[r][s + 1];
      const n01 = ringNrms[r + 1][s], n11 = ringNrms[r + 1][s + 1];
      if (r > 0) B.pushTri(p00, p11, p10, n00, n11, n10, matSlot);
      if (r < nRings - 1) B.pushTri(p00, p01, p11, n00, n01, n11, matSlot);
    }
  }
}

/*------------------------------------------------------------------------------------------------------------------------------------
  1. SCULPTED VELVET MOSS STAGE FLOOR + CUSHION MOUNDS + PEBBLES + PUDDLE + ROCK OUTCROPS
------------------------------------------------------------------------------------------------------------------------------------*/
export function sampleMossFloorHeight(x, z, variant = "log") {
  const dx = x;
  const dz = z + 0.35;
  const rEllip = Math.hypot(dx * 0.92, dz * 1.05);

  // Outer fade to studio deck perimeter
  const islandMask = 1.0 - smoothstep(5.4, 8.2, rEllip);
  if (islandMask <= 0.001) return 0.0;

  // Flat stabilized moss bed right under the 4 vehicle tires (x in [-1.5, 1.5], z in [-2.6, 2.0])
  const tireBoxDist = Math.max(Math.abs(dx) - 1.35, Math.abs(dz) - 2.15);
  const moundMask = smoothstep(0.0, 1.55, tireBoxDist) * islandMask;

  // Multi-octave velvety bryophyte cushion pillows (rounded domes, never spiky grass!)
  const n1 = Math.sin(x * 1.15 + 0.4) * Math.cos(z * 1.08 - 0.3) * 0.5 + 0.5;
  const n2 = Math.sin(x * 2.45 - z * 1.95 + 1.2) * 0.5 + 0.5;
  const n3 = Math.cos(x * 4.3 + z * 3.8) * 0.5 + 0.5;
  const pillows = Math.pow(n1, 1.4) * 0.19 + Math.pow(n2, 1.6) * 0.085 + n3 * 0.025;

  let h = 0.042 * islandMask + pillows * moundMask;

  // Contoured granite rock ledges under the left/front tires so the vehicle sits with natural uneven off-road tilt
  const rockFl = Math.exp(-(((x - 1.56) * (x - 1.56)) / 0.64 + ((z + 0.60) * (z + 0.60)) / 0.58));
  const rockRl = Math.exp(-(((x + 0.90) * (x + 0.90)) / 0.58 + ((z + 1.59) * (z + 1.59)) / 0.54));
  const rockFr = Math.exp(-(((x - 0.94) * (x - 0.94)) / 0.50 + ((z - 0.91) * (z - 0.91)) / 0.50));
  h += (variant === "glade" ? 0.27 : 0.24) * rockFl + 0.14 * rockRl + 0.065 * rockFr;

  // Stage 2 ("glade") adds a subtle mossy shelf rise under/behind the vehicle + stream dip front-left
  if (variant === "glade") {
    const shelf = smoothstep(4.2, 1.2, Math.hypot(dx * 0.85, (dz - 0.2) * 0.95));
    h += shelf * 0.035;
    const dip = Math.exp(-((x + 1.85) * (x + 1.85) / 1.4 + (z - 2.25) * (z - 2.25) / 0.9));
    h = Math.max(0.014, h - dip * 0.045);
  } else {
    // Stage 1 subtle foreground stream depression on left
    const dip = Math.exp(-((x + 2.25) * (x + 2.25) / 1.6 + (z - 2.15) * (z - 2.15) / 1.1));
    h = Math.max(0.015, h - dip * 0.042);
  }
  return h;
}

/**
 * Samples the 4 wheel contact heights on the contoured forest rocks/moss and returns
 * the exact Y elevation, pitchRad (side-tilt around local X), and rollRad (fore-aft pitch around local Z).
 */
export function computeVehicleTerrainPose(cx, cz, yawRad, scale, variant = "log") {
  const cy = Math.cos(yawRad), sy = Math.sin(yawRad);
  const sampleWheel = (lx, lz) => {
    const wx = cx + (lx * cy + lz * sy) * scale;
    const wz = cz + (-lx * sy + lz * cy) * scale;
    return sampleMossFloorHeight(wx, wz, variant);
  };
  const hFL = sampleWheel( 1.7274, -1.0475);
  const hFR = sampleWheel( 1.7274,  1.0475);
  const hRL = sampleWheel(-1.6686, -1.0475);
  const hRR = sampleWheel(-1.6686,  1.0475);

  const avgFront = 0.5 * (hFL + hFR);
  const avgRear  = 0.5 * (hRL + hRR);
  const avgLeft  = 0.5 * (hFL + hRL);
  const avgRight = 0.5 * (hFR + hRR);

  const wheelbase = (1.7274 + 1.6686) * scale;
  const track     = (1.0475 * 2.0) * scale;

  const rollRad  = Math.atan2(avgFront - avgRear, wheelbase);
  const pitchRad = Math.atan2(avgLeft - avgRight, track);
  // Slight 1.4 cm tire sink into moss/stone contact
  const y        = 0.25 * (hFL + hFR + hRL + hRR) - 0.014;
  return { y, pitchRad, rollRad, wheelHeights: { hFL, hFR, hRL, hRR } };
}

export function buildForestMossFloorSurface(variant = "log") {
  const C = StudioMaterialCode;
  const B = new StudioMeshBuilder(`ForestMossFloor_${variant}`);

  const minX = -8.4, maxX = 8.4;
  const minZ = -5.6, maxZ = 7.6;
  const nx = 68, nz = 56;
  const dx = (maxX - minX) / nx;
  const dz = (maxZ - minZ) / nz;

  const heights = new Float32Array((nx + 1) * (nz + 1));
  const normals = new Array((nx + 1) * (nz + 1));
  const idx = (ix, iz) => iz * (nx + 1) + ix;

  for (let iz = 0; iz <= nz; iz++) {
    const z = minZ + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * dx;
      heights[idx(ix, iz)] = sampleMossFloorHeight(x, z, variant);
    }
  }

  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const xm = Math.max(0, ix - 1), xp = Math.min(nx, ix + 1);
      const zm = Math.max(0, iz - 1), zp = Math.min(nz, iz + 1);
      const dhx = (heights[idx(xp, iz)] - heights[idx(xm, iz)]) / Math.max(1e-4, (xp - xm) * dx);
      const dhz = (heights[idx(ix, zp)] - heights[idx(ix, zm)]) / Math.max(1e-4, (zp - zm) * dz);
      normals[idx(ix, iz)] = v3Norm([-dhx, 1.0, -dhz]);
    }
  }

  for (let iz = 0; iz < nz; iz++) {
    const z0 = minZ + iz * dz;
    const z1 = z0 + dz;
    for (let ix = 0; ix < nx; ix++) {
      const x0 = minX + ix * dx;
      const x1 = x0 + dx;
      const h00 = heights[idx(ix, iz)];
      const h10 = heights[idx(ix + 1, iz)];
      const h11 = heights[idx(ix + 1, iz + 1)];
      const h01 = heights[idx(ix, iz + 1)];
      const hAvg = 0.25 * (h00 + h10 + h11 + h01);
      const n00 = normals[idx(ix, iz)];
      const n10 = normals[idx(ix + 1, iz)];
      const n11 = normals[idx(ix + 1, iz + 1)];
      const n01 = normals[idx(ix, iz + 1)];

      const cx = 0.5 * (x0 + x1), cz = 0.5 * (z0 + z1);
      const r = Math.hypot(cx * 0.92, (cz + 0.35) * 1.05);
      let mat = C.MossMid;
      const onRockFl = Math.hypot(cx - 1.56, cz + 0.60) < 0.66;
      const onRockRl = Math.hypot(cx + 0.90, cz + 1.59) < 0.58;
      const onRockFr = Math.hypot(cx - 0.94, cz - 0.91) < 0.50;
      if (r > 6.8 && hAvg < 0.015) {
        mat = C.ForestSoil;
      } else if (onRockFl || onRockRl || onRockFr) {
        mat = hAvg > 0.17 ? C.ForestRock : C.MossDeep;
      } else if (hAvg > 0.165) {
        mat = C.MossBright;
      } else if (hAvg < 0.048 && (Math.sin(cx * 2.1 + cz * 1.7) > 0.15)) {
        mat = C.MossDeep;
      }

      B.pushTri([x0, h00, z0], [x0, h01, z1], [x1, h11, z1], n00, n01, n11, mat);
      B.pushTri([x0, h00, z0], [x1, h11, z1], [x1, h10, z0], n00, n11, n10, mat);
    }
  }

  // Soft velvet moss cushion tufts scattered organically across the island (never under tire tracks!)
  const rng = makeDetRng(variant === "glade" ? 91823 : 44711);
  const cushionCount = 92;
  for (let i = 0; i < cushionCount; i++) {
    const ang = rng.range(0, TAU);
    const rad = rng.range(2.25, 6.2);
    const px = Math.cos(ang) * rad;
    const pz = Math.sin(ang) * rad * 0.86 - 0.3;
    if (Math.abs(px) < 1.55 && Math.abs(pz + 0.35) < 2.25) continue;
    const py = sampleMossFloorHeight(px, pz, variant);
    if (py < 0.025) continue;
    const rx = rng.range(0.22, 0.55);
    const rz = rng.range(0.20, 0.50);
    const ry = rng.range(0.055, 0.135);
    const mat = i % 3 === 0 ? C.MossBright : (i % 3 === 1 ? C.MossMid : C.MossDeep);
    pushEllipsoid(B, [px, py - ry * 0.25, pz], [rx, ry, rz], 10, 6, mat);
  }

  // Shallow specular woodland stream puddle front-left (matches both BAIC forest references)
  const puddleCx = variant === "glade" ? -1.85 : -2.25;
  const puddleCz = variant === "glade" ? 2.25 : 2.15;
  const puddleRx = variant === "glade" ? 1.38 : 1.18;
  const puddleRz = variant === "glade" ? 0.92 : 0.78;
  const puddleY = 0.024;
  const pSegs = 24;
  const upN = [0, 1, 0];
  for (let s = 0; s < pSegs; s++) {
    const a0 = (s / pSegs) * TAU;
    const a1 = ((s + 1) / pSegs) * TAU;
    const w0 = 1.0 + 0.12 * Math.sin(a0 * 3.0 + 0.4);
    const w1 = 1.0 + 0.12 * Math.sin(a1 * 3.0 + 0.4);
    B.pushTri(
      [puddleCx, puddleY, puddleCz],
      [puddleCx + Math.cos(a1) * puddleRx * w1, puddleY, puddleCz + Math.sin(a1) * puddleRz * w1],
      [puddleCx + Math.cos(a0) * puddleRx * w0, puddleY, puddleCz + Math.sin(a0) * puddleRz * w0],
      upN, upN, upN, C.ForestPuddle
    );
  }

  // Smooth damp river pebbles bordering the puddle & front edge
  for (let p = 0; p < 46; p++) {
    const a = (p / 46) * TAU + rng.vary(0, 0.12);
    const w = 1.0 + 0.14 * Math.sin(a * 3.0 + 0.4) + rng.range(0.0, 0.38);
    const px = puddleCx + Math.cos(a) * puddleRx * w;
    const pz = puddleCz + Math.sin(a) * puddleRz * w;
    const py = sampleMossFloorHeight(px, pz, variant);
    const sr = rng.range(0.055, 0.14);
    pushEllipsoid(B, [px, py + sr * 0.25, pz], [sr * 1.25, sr * 0.58, sr], 8, 6, C.RiverPebble);
  }

  // Moss-draped weathered granite boulders (including low flat rock slabs under FL & RL tires for realistic uneven tilt)
  const rockSpecs = variant === "glade"
    ? [
        { pos: [1.56, 0, -0.60], r: [0.64, 0.14, 0.52], yaw: 0.4, flushTop: true },
        { pos: [-0.90, 0, -1.59], r: [0.58, 0.11, 0.48], yaw: -0.3, flushTop: true },
        { pos: [0.94, 0, 0.91], r: [0.50, 0.08, 0.44], yaw: 0.2, flushTop: true },
        { pos: [-2.85, 0, 1.35], r: [0.68, 0.36, 0.54], yaw: 0.35 },
        { pos: [-3.45, 0, -0.35], r: [0.85, 0.48, 0.68], yaw: -0.42 },
        { pos: [2.75, 0, 1.65], r: [0.74, 0.42, 0.58], yaw: 0.72 },
        { pos: [3.25, 0, -1.05], r: [0.92, 0.56, 0.74], yaw: -0.24 },
        { pos: [1.55, 0, 2.75], r: [0.56, 0.28, 0.44], yaw: 1.1 },
        { pos: [-0.85, 0, 2.95], r: [0.48, 0.22, 0.38], yaw: 0.2 },
        { pos: [-4.25, 0, -2.55], r: [1.05, 0.66, 0.88], yaw: 0.55 },
        { pos: [4.35, 0, -2.35], r: [1.10, 0.68, 0.82], yaw: -0.65 },
      ]
    : [
        { pos: [1.56, 0, -0.60], r: [0.64, 0.14, 0.52], yaw: 0.4, flushTop: true },
        { pos: [-0.90, 0, -1.59], r: [0.58, 0.11, 0.48], yaw: -0.3, flushTop: true },
        { pos: [0.94, 0, 0.91], r: [0.50, 0.08, 0.44], yaw: 0.2, flushTop: true },
        { pos: [-3.35, 0, 1.25], r: [0.64, 0.34, 0.52], yaw: 0.42 },
        { pos: [-3.85, 0, -1.65], r: [0.82, 0.46, 0.66], yaw: -0.5 },
        { pos: [3.85, 0, -2.15], r: [0.88, 0.52, 0.72], yaw: 0.3 },
        { pos: [-1.15, 0, 3.05], r: [0.42, 0.20, 0.34], yaw: 0.85 },
      ];
  for (const rk of rockSpecs) {
    const gy = sampleMossFloorHeight(rk.pos[0], rk.pos[2], variant);
    const cy = rk.flushTop ? (gy - rk.r[1] * 0.85) : (gy + rk.r[1] * 0.45);
    pushEllipsoid(B, [rk.pos[0], cy, rk.pos[2]], rk.r, 12, 8, C.ForestRock);
    if (!rk.flushTop) {
      // Emerald moss cap perched across top of each perimeter boulder
      pushEllipsoid(B, [rk.pos[0] + 0.04, cy + rk.r[1] * 0.55, rk.pos[2] - 0.03],
        [rk.r[0] * 0.76, rk.r[1] * 0.42, rk.r[2] * 0.74], 10, 6, C.MossMid);
    }
  }

  return B.finish();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  2. GNARLED WEATHERED FALLEN MOSSY LOG (Hero Foreground Forest Prop)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildFallenMossyLogMesh(variant = "log") {
  const C = StudioMaterialCode;
  const B = new StudioMeshBuilder("ForestFallenMossyLog");

  const len = variant === "log" ? 3.55 : 2.35;
  const segs = 22;
  const ringSegs = 14;
  const baseR = variant === "log" ? 0.34 : 0.26;
  const tipR = variant === "log" ? 0.19 : 0.14;

  const spineAt = (t) => {
    const x = (t - 0.5) * len;
    const z = Math.sin(t * Math.PI * 1.15 - 0.4) * 0.24;
    const y = baseR * (1.0 - 0.32 * t) * 0.86 + Math.sin(t * Math.PI) * 0.04;
    return [x, y, z];
  };

  // Build furrowed organic trunk rings
  const rings = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = spineAt(t);
    const pNext = spineAt(Math.min(1.0, t + 0.02));
    const pPrev = spineAt(Math.max(0.0, t - 0.02));
    const tangent = v3Norm([pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]], [1, 0, 0]);
    const right = v3Norm(v3Cross([0, 1, 0], tangent), [0, 0, 1]);
    const up = v3Norm(v3Cross(tangent, right), [0, 1, 0]);
    const rMean = baseR * (1.0 - t) + tipR * t;
    const ring = [];
    for (let j = 0; j < ringSegs; j++) {
      const th = (j / ringSegs) * TAU;
      const barkFurrow = 1.0 + 0.08 * Math.sin(th * 5.0 + t * 4.0) + 0.05 * Math.cos(th * 9.0 - t * 6.0);
      const rad = rMean * barkFurrow;
      const offset = v3Add(v3AddScaled([0, 0, 0], right, Math.cos(th) * rad), v3AddScaled([0, 0, 0], up, Math.sin(th) * rad));
      ring.push({ pos: v3Add(p, offset), nrm: v3Norm(offset), th });
    }
    rings.push(ring);
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < ringSegs; j++) {
      const j1 = (j + 1) % ringSegs;
      const a = rings[i][j], b = rings[i + 1][j], c = rings[i + 1][j1], d = rings[i][j1];
      // Upper surface of log grows weathered mossy bark pads
      const isTopMoss = Math.sin(0.5 * (a.th + d.th)) > 0.35 && ((i + j) % 3 !== 0);
      const mat = isTopMoss ? C.MossMid : C.ForestBark;
      B.pushTri(a.pos, b.pos, c.pos, a.nrm, b.nrm, c.nrm, mat);
      B.pushTri(a.pos, c.pos, d.pos, a.nrm, c.nrm, d.nrm, mat);
    }
  }

  // End caps in exposed weathered heartwood
  for (const [ring, nrm, flip] of [
    [rings[0], [-1, 0, 0], true],
    [rings[segs], [1, 0, 0], false],
  ]) {
    let cx = 0, cy = 0, cz = 0;
    for (const v of ring) { cx += v.pos[0]; cy += v.pos[1]; cz += v.pos[2]; }
    const center = [cx / ringSegs, cy / ringSegs, cz / ringSegs];
    for (let j = 0; j < ringSegs; j++) {
      const j1 = (j + 1) % ringSegs;
      if (flip) {
        B.pushTri(center, ring[j1].pos, ring[j].pos, nrm, nrm, nrm, C.ForestHeartwood);
      } else {
        B.pushTri(center, ring[j].pos, ring[j1].pos, nrm, nrm, nrm, C.ForestHeartwood);
      }
    }
  }

  // Flaring gnarled deadwood root spurs at the thick butt end
  const rootEnd = spineAt(0.06);
  const rootSpecs = [
    [-0.52, -0.05, 0.38, 0.14, 0.055],
    [-0.48, -0.05, -0.34, 0.13, 0.05],
    [-0.22, 0.18, 0.42, 0.11, 0.045],
  ];
  for (const [dx, dy, dz, r0, r1] of rootSpecs) {
    const mid = [rootEnd[0] + dx * 0.5, rootEnd[1] + dy * 0.5 + 0.06, rootEnd[2] + dz * 0.5];
    const end = [rootEnd[0] + dx, Math.max(0.0, rootEnd[1] + dy), rootEnd[2] + dz];
    B.addTube(rootEnd, mid, r0, r0 * 0.68, 8, C.ForestBark);
    B.addTube(mid, end, r0 * 0.68, r1, 8, C.ForestBark);
  }

  // Two broken snag branch stubs + pillowy moss cushions draped over log spine
  const stubOrigin = spineAt(0.64);
  B.addTube(stubOrigin, [stubOrigin[0] + 0.34, stubOrigin[1] + 0.36, stubOrigin[2] - 0.18], 0.105, 0.062, 8, C.ForestBark);
  B.addTube(spineAt(0.38), [spineAt(0.38)[0] - 0.16, spineAt(0.38)[1] + 0.32, spineAt(0.38)[2] + 0.24], 0.092, 0.048, 8, C.ForestBark);

  for (const mt of [0.18, 0.36, 0.54, 0.72, 0.86]) {
    const p = spineAt(mt);
    const mr = (baseR * (1.0 - mt) + tipR * mt) * 0.78;
    pushEllipsoid(B, [p[0], p[1] + mr * 0.92, p[2]], [mr * 1.45, mr * 0.42, mr * 0.95], 8, 6, mt > 0.45 ? C.MossBright : C.MossMid);
  }

  return B.finish();
}

/*------------------------------------------------------------------------------------------------------------------------------------
  3. EXACT Y-UP PORT OF BOTANICALGENERATOR.CPP `BuildFernGeometry` (SwordFern & BrackenFern)
------------------------------------------------------------------------------------------------------------------------------------*/
const FERN_SPECIES_PRESETS = {
  SwordFern: {
    bipinnate: false,
    caudexH: 0.10,
    crownR: 0.09,
    crosierCount: 3,
    crosierH: 0.24,
    crosierTurns: 1.6,
    frondCount: 15,
    frondLength: 0.92,
    frondLengthVar: 0.18,
    frondWidth: 0.22,
    rosetteAngleDeg: 38.0,
    archDroopDeg: 62.0,
    archPower: 1.45,
    rachisTwistDeg: 14.0,
    rachisWaveDeg: 5.5,
    stipeFraction: 0.18,
    stipeRadius: 0.008,
    pinnaPairs: 15,
    pinnaAngleDeg: 74.0,
    bladeAspect: 0.24,
    camber: 0.16,
    auricle: 0.24,
    serration: 0.22,
  },
  BrackenFern: {
    bipinnate: true,
    caudexH: 0.08,
    crownR: 0.10,
    crosierCount: 2,
    crosierH: 0.26,
    crosierTurns: 1.4,
    frondCount: 10,
    frondLength: 1.05,
    frondLengthVar: 0.20,
    frondWidth: 0.48,
    rosetteAngleDeg: 32.0,
    archDroopDeg: 54.0,
    archPower: 1.35,
    rachisTwistDeg: 10.0,
    rachisWaveDeg: 7.0,
    stipeFraction: 0.28,
    stipeRadius: 0.0085,
    pinnaPairs: 10,
    pinnaAngleDeg: 68.0,
    bladeAspect: 0.34,
    camber: 0.12,
    auricle: 0.0,
    serration: 0.15,
  },
};

function sampleCurveFrames(frames, t) {
  const n = frames.length - 1;
  const f = Math.max(0, Math.min(n - 1e-6, t * n));
  const i = Math.floor(f);
  const a = f - i;
  const f0 = frames[i], f1 = frames[Math.min(n, i + 1)];
  return {
    pos: [
      f0.pos[0] + (f1.pos[0] - f0.pos[0]) * a,
      f0.pos[1] + (f1.pos[1] - f0.pos[1]) * a,
      f0.pos[2] + (f1.pos[2] - f0.pos[2]) * a,
    ],
    dir: v3Norm([
      f0.dir[0] + (f1.dir[0] - f0.dir[0]) * a,
      f0.dir[1] + (f1.dir[1] - f0.dir[1]) * a,
      f0.dir[2] + (f1.dir[2] - f0.dir[2]) * a,
    ]),
    right: v3Norm([
      f0.right[0] + (f1.right[0] - f0.right[0]) * a,
      f0.right[1] + (f1.right[1] - f0.right[1]) * a,
      f0.right[2] + (f1.right[2] - f0.right[2]) * a,
    ]),
    up: v3Norm([
      f0.up[0] + (f1.up[0] - f0.up[0]) * a,
      f0.up[1] + (f1.up[1] - f0.up[1]) * a,
      f0.up[2] + (f1.up[2] - f0.up[2]) * a,
    ]),
  };
}

function emitSculptedFernPinna(B, origin, pDir, pWidAx, pNorm, len, halfW, camber, auricle, serration, side, mat, segs = 4) {
  const rows = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const taper = Math.sin(Math.pow(Math.max(0.02, Math.min(0.99, u)), 0.62) * Math.PI);
    const ser = 1.0 - serration * 0.35 * (0.5 + 0.5 * Math.sin(u * Math.PI * 10.0));
    const aur = (u < 0.22 && auricle > 0.01) ? (1.0 + auricle * (1.0 - u / 0.22)) : 1.0;
    const wL = halfW * taper * ser * (side < 0 ? aur : 1.0);
    const wR = halfW * taper * ser * (side > 0 ? aur : 1.0);
    const arcDrop = -camber * len * u * u * 0.45;
    const mid = v3AddScaled(v3AddScaled(origin, pDir, u * len), pNorm, arcDrop);
    const keelLift = camber * halfW * 0.22 * (1.0 - u * 0.7);
    const ptC = v3AddScaled(mid, pNorm, -keelLift * 0.35);
    const ptL = v3AddScaled(mid, pWidAx, -wL);
    const ptR = v3AddScaled(mid, pWidAx,  wR);
    rows.push([ptL, ptC, ptR]);
  }
  for (let i = 0; i < segs; i++) {
    const [l0, c0, r0] = rows[i];
    const [l1, c1, r1] = rows[i + 1];
    B.pushTri(l0, c0, c1, pNorm, pNorm, pNorm, mat);
    B.pushTri(l0, c1, l1, pNorm, pNorm, pNorm, mat);
    B.pushTri(c0, r0, r1, pNorm, pNorm, pNorm, mat);
    B.pushTri(c0, r1, c1, pNorm, pNorm, pNorm, mat);
  }
}

export function buildProceduralFernPlantMesh(speciesName = "SwordFern", seed = 101, scale = 1.0) {
  const C = StudioMaterialCode;
  const sp = FERN_SPECIES_PRESETS[speciesName] || FERN_SPECIES_PRESETS.SwordFern;
  const rng = makeDetRng(seed);
  const B = new StudioMeshBuilder(`Botanical_${speciesName}_${seed}`, { scale });
  const upY = [0, 1, 0];

  // 1. Fibrous Rhizome Crown
  pushEllipsoid(B, [0, sp.caudexH * 0.45, 0], [sp.crownR * 1.15, sp.caudexH * 1.15, sp.crownR * 1.15], 8, 5, C.ForestBark);

  // 2. Coiled Fiddlehead Crosiers
  for (let c = 0; c < sp.crosierCount; c++) {
    const az = c * GOLDEN_ANGLE + rng.range(0, 0.45);
    const outH = [Math.cos(az), 0, Math.sin(az)];
    const rgt = v3Norm(v3Cross(upY, outH));
    const steps = 12;
    let cur = [outH[0] * sp.crownR * 0.32, sp.caudexH * 0.72, outH[2] * sp.crownR * 0.32];
    let dir = v3Norm(v3AddScaled(upY, outH, 0.22));
    const segL = sp.crosierH / steps;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const curlRate = t > 0.38 ? (sp.crosierTurns * TAU / steps) * 1.28 : 0.08;
      const nextDir = v3Norm(v3RotateAxis(dir, rgt, -curlRate));
      const nextPos = v3AddScaled(cur, nextDir, segL * (1.0 - 0.48 * t));
      const r0 = sp.stipeRadius * (1.1 - 0.7 * t);
      const r1 = sp.stipeRadius * (1.1 - 0.7 * (s + 1) / steps);
      B.addTube(cur, nextPos, r0, r1, 5, C.FernFrondYoung, false);
      dir = nextDir;
      cur = nextPos;
    }
  }

  // 3. Golden-Angle Spiral Rosette of Arching Fronds + Pinnae / Bipinnate Pinnules
  const frondCount = sp.frondCount;
  const rachisSteps = 12;
  const nPairs = sp.pinnaPairs;

  for (let fi = 0; fi < frondCount; fi++) {
    const age01 = fi / Math.max(1, frondCount - 1);
    const az = fi * GOLDEN_ANGLE + rng.vary(0, 0.12);
    const outH = [Math.cos(az), 0, Math.sin(az)];
    const rgt0 = v3Norm(v3Cross(upY, outH));

    const tiltRad = Math.max(8, Math.min(82, sp.rosetteAngleDeg * (0.52 + 0.76 * age01) + rng.vary(0, 4.5))) * DEG2RAD;
    const L = sp.frondLength * (0.76 + 0.30 * Math.sin(age01 * Math.PI * 0.72 + 0.25)) * (1.0 + rng.vary(0, sp.frondLengthVar));
    const droopRad = (sp.archDroopDeg * (0.58 + 0.66 * age01) + rng.vary(0, 6.5)) * DEG2RAD;
    const twistRad = rng.vary(0, sp.rachisTwistDeg) * DEG2RAD;
    const waveRad = sp.rachisWaveDeg * DEG2RAD;
    const phase = rng.next01();

    let cur = [
      outH[0] * sp.crownR * (0.38 + 0.62 * age01),
      sp.caudexH * (0.92 - 0.32 * age01),
      outH[2] * sp.crownR * (0.38 + 0.62 * age01),
    ];
    let dir = v3Norm(v3AddScaled([0, Math.cos(tiltRad), 0], outH, Math.sin(tiltRad)));
    let rgt = rgt0;

    const frs = [];
    const stepL = L / rachisSteps;
    for (let s = 0; s <= rachisSteps; s++) {
      const t = s / rachisSteps;
      const up = v3Norm(v3Cross(dir, rgt));
      frs.push({ pos: cur, dir, right: rgt, up });
      if (s < rachisSteps) {
        const t1 = (s + 1) / rachisSteps;
        let dPitch = droopRad * (Math.pow(t1, sp.archPower) - Math.pow(t, sp.archPower));
        if (cur[1] < 0.06 && t > 0.42) dPitch *= 0.30;
        const dYaw = (Math.sin(t1 * Math.PI * 2.2 + phase * TAU) - Math.sin(t * Math.PI * 2.2 + phase * TAU)) * waveRad;
        const dRoll = (t1 - t) * twistRad;
        dir = v3Norm(v3RotateAxis(dir, rgt, dPitch));
        dir = v3Norm(v3RotateAxis(dir, up, dYaw));
        rgt = v3Norm(v3RotateAxis(rgt, dir, dRoll));
        cur = v3AddScaled(cur, dir, stepL);
      }
    }

    const frondMat = age01 < 0.38 ? C.FernFrondYoung : C.FernFrondBase;
    const stipeR = sp.stipeRadius * (0.85 + 0.25 * age01);
    for (let s = 0; s < rachisSteps; s++) {
      const t0 = s / rachisSteps, t1 = (s + 1) / rachisSteps;
      const matSeg = t0 < sp.stipeFraction ? C.ForestBark : frondMat;
      B.addTube(frs[s].pos, frs[s + 1].pos, stipeR * (1.0 - 0.82 * t0), stipeR * (1.0 - 0.82 * t1), 5, matSeg, false);
    }

    const s0 = sp.stipeFraction;
    for (let pi = 0; pi < nPairs; pi++) {
      for (const side of [-1, 1]) {
        const uLeaf = Math.max(0.01, Math.min(0.985, (pi + 0.45) / nPairs + (side > 0 ? 0.16 : -0.16) / nPairs));
        const tR = s0 + (1.0 - s0) * uLeaf;
        const rf = sampleCurveFrames(frs, tR);
        const env = sp.bipinnate
          ? Math.max(0.08, Math.pow(Math.sin(Math.pow(uLeaf, 0.68) * Math.PI), 0.78))
          : Math.max(0.08, (0.42 + 0.58 * smoothstep(0.0, 0.22, uLeaf)) * Math.pow(1.0 - Math.pow(uLeaf, 1.65), 0.68));
        const pLen = Math.max(0.018, sp.frondWidth * (sp.bipinnate ? 0.56 : 0.52) * env * (1.0 + rng.vary(0, 0.06)));
        const insRad = (sp.pinnaAngleDeg * (1.06 - 0.50 * uLeaf) + rng.vary(0, 3.0)) * DEG2RAD;
        const dihRad = (12.0 - 14.0 * age01 + 6.0 * (1.0 - uLeaf)) * DEG2RAD;
        let pDir = v3Norm(v3Add(v3AddScaled([0, 0, 0], rf.dir, Math.cos(insRad)), v3AddScaled([0, 0, 0], rf.right, side * Math.sin(insRad))));
        pDir = v3Norm(v3RotateAxis(pDir, rf.dir, side * dihRad));
        const pWidAx = v3Norm(v3Cross(rf.up, pDir));
        const pNorm = v3Norm(v3Cross(pDir, pWidAx));

        if (!sp.bipinnate) {
          const pWid = pLen * sp.bladeAspect;
          emitSculptedFernPinna(B, rf.pos, pDir, pWidAx, pNorm, pLen, pWid * 0.5, sp.camber, sp.auricle, sp.serration, side, frondMat, 3);
        } else {
          const nSub = Math.max(3, Math.round(5.5 * (0.35 + 0.65 * env)));
          for (let si = 0; si < nSub; si++) {
            const su = (si + 0.4) / nSub;
            const sPos = v3AddScaled(rf.pos, pDir, su * pLen);
            const sEnv = Math.sin(Math.PI * Math.pow(Math.max(0.05, Math.min(0.96, su)), 0.70));
            const subLen = Math.max(0.014, pLen * 0.34 * Math.max(0.28, sEnv));
            const subWid = subLen * 0.44;
            for (const sSide of [-1, 1]) {
              const subDir = v3Norm(v3Add(v3AddScaled([0, 0, 0], pDir, 0.58), v3AddScaled([0, 0, 0], pWidAx, sSide * 0.81)));
              const subW = v3Norm(v3Cross(pNorm, subDir));
              const subN = v3Norm(v3Cross(subDir, subW));
              emitSculptedFernPinna(B, sPos, subDir, subW, subN, subLen, subWid * 0.5, sp.camber, 0.0, 0.15, sSide, frondMat, 2);
            }
          }
        }
      }
    }
  }

  return B.finish();
}

export function buildForestFernClusterSurface(variant = "log") {
  // Deterministic lush woodland fern placement around the moss mounds, log & rock outcrops
  const placements = variant === "glade"
    ? [
        { sp: "SwordFern",   x: -3.15, z: -2.45, s: 1.15, seed: 201 },
        { sp: "BrackenFern", x: -4.25, z: -1.15, s: 1.20, seed: 202 },
        { sp: "SwordFern",   x: -3.55, z:  0.65, s: 0.98, seed: 203 },
        { sp: "SwordFern",   x: -2.45, z:  2.45, s: 0.84, seed: 204 },
        { sp: "BrackenFern", x:  3.15, z: -2.65, s: 1.18, seed: 205 },
        { sp: "SwordFern",   x:  4.05, z: -1.35, s: 1.12, seed: 206 },
        { sp: "SwordFern",   x:  3.35, z:  0.45, s: 0.95, seed: 207 },
        { sp: "BrackenFern", x:  2.65, z:  2.35, s: 0.92, seed: 208 },
        { sp: "SwordFern",   x:  1.45, z:  2.85, s: 0.78, seed: 209 },
        { sp: "SwordFern",   x: -1.65, z: -3.55, s: 1.05, seed: 210 },
        { sp: "BrackenFern", x:  0.85, z: -3.75, s: 1.10, seed: 211 },
        { sp: "SwordFern",   x:  2.45, z: -3.45, s: 1.02, seed: 212 },
        { sp: "SwordFern",   x: -4.65, z: -3.05, s: 1.25, seed: 213 },
        { sp: "BrackenFern", x:  4.65, z: -3.15, s: 1.22, seed: 214 },
        { sp: "SwordFern",   x: -0.45, z:  3.25, s: 0.74, seed: 215 },
        { sp: "SwordFern",   x:  3.85, z:  1.85, s: 0.88, seed: 216 },
      ]
    : [
        { sp: "SwordFern",   x: -3.45, z: -2.35, s: 1.12, seed: 101 },
        { sp: "BrackenFern", x: -4.35, z: -0.95, s: 1.18, seed: 102 },
        { sp: "SwordFern",   x: -3.65, z:  0.85, s: 0.96, seed: 103 },
        { sp: "SwordFern",   x: -2.65, z:  2.35, s: 0.82, seed: 104 },
        { sp: "BrackenFern", x:  3.25, z: -2.55, s: 1.15, seed: 105 },
        { sp: "SwordFern",   x:  4.15, z: -1.15, s: 1.08, seed: 106 },
        { sp: "SwordFern",   x:  3.85, z:  0.55, s: 0.96, seed: 107 },
        { sp: "BrackenFern", x:  3.65, z:  2.15, s: 0.94, seed: 108 },
        { sp: "SwordFern",   x:  1.65, z:  2.75, s: 0.78, seed: 109 },
        { sp: "SwordFern",   x: -1.85, z: -3.45, s: 1.04, seed: 110 },
        { sp: "BrackenFern", x:  0.95, z: -3.65, s: 1.08, seed: 111 },
        { sp: "SwordFern",   x:  2.35, z: -3.35, s: 0.98, seed: 112 },
        { sp: "SwordFern",   x: -4.55, z: -2.85, s: 1.20, seed: 113 },
        { sp: "BrackenFern", x:  4.55, z: -2.95, s: 1.18, seed: 114 },
        { sp: "SwordFern",   x:  4.25, z:  2.75, s: 0.90, seed: 115 },
        { sp: "SwordFern",   x: -3.95, z:  2.05, s: 0.86, seed: 116 },
      ];

  const merged = new StudioMeshBuilder(`ForestFernCluster_${variant}`);
  for (const p of placements) {
    const fern = buildProceduralFernPlantMesh(p.sp, p.seed, p.s);
    const fy = sampleMossFloorHeight(p.x, p.z, variant) - 0.015;
    const nV = fern.positions.length / 3;
    for (let i = 0; i < nV; i++) {
      merged.positions.push(
        fern.positions[i * 3 + 0] + p.x,
        fern.positions[i * 3 + 1] + fy,
        fern.positions[i * 3 + 2] + p.z
      );
      merged.normals.push(
        fern.normals[i * 3 + 0],
        fern.normals[i * 3 + 1],
        fern.normals[i * 3 + 2]
      );
    }
    for (let i = 0; i < fern.materialSlots.length; i++) {
      merged.materialSlots.push(fern.materialSlots[i]);
    }
  }
  return merged.finish();
}
