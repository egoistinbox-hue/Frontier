/*==========================================================================================================================================
                                                   ROCKSDFWINDEROSIONENGINE.JS
==========================================================================================================================================*/
// Pure-SDF 3D Rock Wind Erosion & Real-Time Simulation Engine for Rock Studio 2.0.
//
// Exact port of the 3D SDF Wind Erosion system from commit 5079e133744eef7bb3a8bd22cab148d1fc4e3325:
//   - `solveGodunov3D`, `redistanceSdfNarrowBand`, `structuralRockWeakness3D`
//     from `Reference-5079e133-TerrainStudio/src/geology/rain-erosion.js`
//   - `createSdfProcessTool`, `defaultParticleCount`, `erodeSdfWithWind`
//     from `Reference-5079e133-TerrainStudio/src/geology/sdf-erosion-suite.js`
//   - `evalRockHardness3D` from `Reference-5079e133-TerrainStudio/src/erosion/erosion-shaders.js`
//   - `Rock2WindSimulationSession` for real-time 60 FPS frame-by-frame simulation on Rock Studio 2.0's
//     3D SDF volume and QEF Dual-Contour mesh pipeline.

import {
  clamp,
  mix,
  smoothstep,
  createRng,
  scalarField3D,
  fbm3D,
} from './Core/SpatialNoise3D.js';

import {
  effectiveWindAzimuthDeg,
  effectiveWindAzimuthAtStep,
  normalizeWindAzimuthDeg,
  normalizeWindShiftMode,
  sampleWindDirectionSequenceDeg,
  windCyclesAtStep,
  describeWindRegime,
} from './WindRegime.js';

import { fbm2D, noise2D } from './WindFieldDebug.js';

const MAX_BRUSH_RADIUS = 3.0;
const BRUSH_OFFSETS_BY_RADIUS = new Map();

function getBrushOffsets(maxRadiusVoxels = 1.65) {
  const key = Math.round(clamp(maxRadiusVoxels, 1.0, MAX_BRUSH_RADIUS) * 100);
  let cached = BRUSH_OFFSETS_BY_RADIUS.get(key);
  if (cached) return cached;

  const r = key / 100;
  const rCeil = Math.ceil(r);
  const r2 = r * r;
  const list = [];
  for (let dz = -rCeil; dz <= rCeil; dz++) {
    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r2) continue;
        list.push({ dx, dy, dz, d: Math.sqrt(d2) });
      }
    }
  }
  BRUSH_OFFSETS_BY_RADIUS.set(key, list);
  return list;
}

/*==========================================================================================================================================
               1. NARROW-BAND 3D GODUNOV UPWIND EIKONAL REDISTANCING & STRUCTURAL ROCK WEAKNESS (from `rain-erosion.js`)
==========================================================================================================================================*/

/**
 * Solve the 3D quadratic Godunov upwind Eikonal update `|∇φ| = 1` for a single
 * node given its 6-neighbour one-sided minimums (`a <= b <= c`) and grid spacing `h`.
 */
export function solveGodunov3D(a, b, c, h) {
  let d = a + h;
  if (d <= b) return d;
  const sum2 = a + b;
  const disc2 = 2 * h * h - (a - b) * (a - b);
  d = 0.5 * (sum2 + Math.sqrt(Math.max(0, disc2)));
  if (d <= c) return d;
  const sum3 = a + b + c;
  const disc3 = 3 * h * h - (a - b) * (a - b) - (a - c) * (a - c) - (b - c) * (b - c);
  if (disc3 > 0) {
    return (sum3 + Math.sqrt(disc3)) / 3;
  }
  return d;
}

/**
 * Narrow-band Godunov Eikonal redistancing (`|∇φ| = 1`) restricted to the halo
 * of voxels modified between `beforeValues` and `sdf.values`.
 *
 * Why this matters:
 *   Repeated additive/subtractive brush strokes (`values[idx] += delta * w`)
 *   steepen or flatten `|∇φ|` away from 1, which degrades subsequent surface
 *   normal estimates, sphere-tracing step sizes, and Laplacian curvature checks.
 *   We pin all zero-crossing interface voxels (`φ_i * φ_nb <= 0`) so the carved
 *   rills and ledges do not drift, and relax only non-interface nodes inside
 *   `bandVoxels` of the modified region over `passes` Gauss-Seidel sweeps.
 */
export function redistanceSdfNarrowBand(sdf, beforeValues, bandVoxels = 3.0, passes = 2, dirtyBounds = null) {
  const gx = sdf.gx ?? (sdf.nx + 1);
  const gy = sdf.gy ?? (sdf.ny + 1);
  const gz = sdf.gz ?? (sdf.nz + 1);
  const strideY = sdf.strideY ?? gx;
  const strideZ = sdf.strideZ ?? (gx * gy);
  const h = sdf.voxelSize;
  const values = sdf.values;
  const total = values.length;
  const bandLimit = bandVoxels * h;
  const eps = h * 1e-4;

  const xMin = dirtyBounds ? Math.max(1, dirtyBounds.minX - 2) : 1;
  const xMax = dirtyBounds ? Math.min(gx - 2, dirtyBounds.maxX + 2) : gx - 2;
  const yMin = dirtyBounds ? Math.max(1, dirtyBounds.minY - 2) : 1;
  const yMax = dirtyBounds ? Math.min(gy - 2, dirtyBounds.maxY + 2) : gy - 2;
  const zMin = dirtyBounds ? Math.max(1, dirtyBounds.minZ - 2) : 1;
  const zMax = dirtyBounds ? Math.min(gz - 2, dirtyBounds.maxZ + 2) : gz - 2;
  if (xMin > xMax || yMin > yMax || zMin > zMax) return;

  // 1. Identify modified voxels and dilate by 1 voxel to form the active halo.
  const changed = new Uint8Array(total);
  let anyChanged = false;
  if (beforeValues && beforeValues.length === total) {
    for (let z = zMin; z <= zMax; z++) {
      const zOff = z * strideZ;
      for (let y = yMin; y <= yMax; y++) {
        const yzOff = zOff + y * strideY;
        for (let x = xMin; x <= xMax; x++) {
          const i = yzOff + x;
          if (Math.abs(values[i] - beforeValues[i]) > eps) {
            changed[i] = 1;
            anyChanged = true;
          }
        }
      }
    }
  } else {
    for (let z = zMin; z <= zMax; z++) {
      const zOff = z * strideZ;
      for (let y = yMin; y <= yMax; y++) {
        const yzOff = zOff + y * strideY;
        for (let x = xMin; x <= xMax; x++) {
          const i = yzOff + x;
          if (Math.abs(values[i]) <= bandLimit) {
            changed[i] = 1;
            anyChanged = true;
          }
        }
      }
    }
  }
  if (!anyChanged) return;

  const inHalo = new Uint8Array(total);
  const pinned = new Uint8Array(total);

  for (let z = zMin; z <= zMax; z++) {
    const zOff = z * strideZ;
    for (let y = yMin; y <= yMax; y++) {
      const yzOff = zOff + y * strideY;
      for (let x = xMin; x <= xMax; x++) {
        const idx = yzOff + x;
        const v = values[idx];
        if (!Number.isFinite(v) || Math.abs(v) > bandLimit) continue;

        if (
          changed[idx] ||
          changed[idx - 1] || changed[idx + 1] ||
          changed[idx - strideY] || changed[idx + strideY] ||
          changed[idx - strideZ] || changed[idx + strideZ]
        ) {
          inHalo[idx] = 1;
        } else {
          continue;
        }

        // Pin interface cells adjacent to a sign change so the zero-isosurface stays exact.
        const s = v >= 0 ? 1 : -1;
        if (
          (values[idx - 1] >= 0 ? 1 : -1) !== s ||
          (values[idx + 1] >= 0 ? 1 : -1) !== s ||
          (values[idx - strideY] >= 0 ? 1 : -1) !== s ||
          (values[idx + strideY] >= 0 ? 1 : -1) !== s ||
          (values[idx - strideZ] >= 0 ? 1 : -1) !== s ||
          (values[idx + strideZ] >= 0 ? 1 : -1) !== s
        ) {
          pinned[idx] = 1;
        }
      }
    }
  }

  for (let pass = 0; pass < passes; pass++) {
    for (let z = zMin; z <= zMax; z++) {
      const zOff = z * strideZ;
      for (let y = yMin; y <= yMax; y++) {
        const yzOff = zOff + y * strideY;
        for (let x = xMin; x <= xMax; x++) {
          const idx = yzOff + x;
          if (!inHalo[idx] || pinned[idx]) continue;

          const v = values[idx];
          const sign = v >= 0 ? 1 : -1;
          const absV = Math.abs(v);

          // Upwind neighbor distances toward the interface (same sign, smaller |φ|).
          const xm = values[idx - 1] * sign > 0 ? Math.abs(values[idx - 1]) : 1e6;
          const xp = values[idx + 1] * sign > 0 ? Math.abs(values[idx + 1]) : 1e6;
          const ym = values[idx - strideY] * sign > 0 ? Math.abs(values[idx - strideY]) : 1e6;
          const yp = values[idx + strideY] * sign > 0 ? Math.abs(values[idx + strideY]) : 1e6;
          const zm = values[idx - strideZ] * sign > 0 ? Math.abs(values[idx - strideZ]) : 1e6;
          const zp = values[idx + strideZ] * sign > 0 ? Math.abs(values[idx + strideZ]) : 1e6;

          let a = xm < xp ? xm : xp;
          let b = ym < yp ? ym : yp;
          let c = zm < zp ? zm : zp;

          // Sort a <= b <= c
          if (a > b) { const t = a; a = b; b = t; }
          if (b > c) { const t = b; b = c; c = t; }
          if (a > b) { const t = a; a = b; b = t; }

          if (a >= 1e5) continue;
          const eik = solveGodunov3D(a, b, c, h);
          // Blend 55% toward the Eikonal solution per pass for smooth, oscillation-free convergence.
          values[idx] = sign * (0.45 * absV + 0.55 * eik);
        }
      }
    }
  }
}

/**
 * Evaluate a 3D lithologic weakness / erodibility multiplier in `[0.56, 1.48]`
 * driven by dipping strata planes (`dipAngle`, `strikeAngle`) and 3D domain-warped
 * rock competency (`jointDensity`, `cleavageSharpness`) — ZERO periodic sin/cos
 * grid planes so erosion never imprints axial waffle grooves on rock faces!
 */
export function structuralRockWeakness3D(wx, wy, wz, opts = {}) {
  const dipRad = ((opts.dipAngle ?? 8) * Math.PI) / 180;
  const strikeRad = ((opts.strikeAngle ?? 22) * Math.PI) / 180;
  const jointDensity = clamp(opts.jointDensity ?? 0.5, 0, 1);
  const cleavageSharpness = clamp(opts.cleavageSharpness ?? 0.6, 0, 1);
  const seedSalt = (opts.seedSalt ?? 17) | 0;

  // 1. Dipping sedimentary bedding coordinate with 3D organic warp
  const sinS = Math.sin(strikeRad);
  const cosS = Math.cos(strikeRad);
  const acrossStrike = wx * sinS + wz * cosS;
  const bedWarp = scalarField3D(wx * 0.22, wy * 0.22, wz * 0.22, seedSalt + 3) * 0.65;
  const stratCoord = wy * Math.cos(dipRad) + acrossStrike * Math.sin(dipRad) + bedWarp;
  const bedWave = Math.sin(stratCoord * 2.8);
  // Soft interbeds (bedWave < 0) erode faster; hard ledges (bedWave > 0) resist.
  const beddingWeakness = clamp(0.5 - 0.5 * bedWave, 0, 1);

  // 2. 3D domain-warped rock block competency (replaces axial sin*sin joint grid!)
  const freq = 0.26 + 0.34 * jointDensity;
  const wxW = wx * freq + 0.45 * scalarField3D(wx * 0.35, wy * 0.35, wz * 0.35, seedSalt + 11);
  const wyW = wy * freq + 0.45 * scalarField3D(wx * 0.35 + 7.1, wy * 0.35, wz * 0.35, seedSalt + 17);
  const wzW = wz * freq + 0.45 * scalarField3D(wx * 0.35, wy * 0.35 + 5.3, wz * 0.35, seedSalt + 23);
  const pocketWeakness = clamp(0.5 + 0.5 * scalarField3D(wxW, wyW, wzW, seedSalt + 31), 0, 1);

  const combined = 0.62 * beddingWeakness + 0.38 * pocketWeakness * (0.45 + 0.55 * cleavageSharpness);
  return clamp(0.62 + 0.78 * combined, 0.56, 1.48);
}

/**
 * Evaluates 3D Geological Bedrock Hardness in `[0.04, 0.99]` at world position `(wx, wy, wz)`.
 * Exact JS mirror of `evalRockHardness3D` from `Reference-5079e133-TerrainStudio/src/erosion/erosion-shaders.js`.
 */
export function evalRockHardness3D(wx, wy, wz, opts = {}) {
  const baseH = clamp(Number(opts.baseHardness ?? 0.66), 0.08, 0.96);
  const strataStr = clamp(Number(opts.strataStrength ?? 0.62), 0.0, 1.0);
  const strataFreq = clamp(Number(opts.strataFreq ?? 3.2), 0.2, 12.0);
  const faultWeak = clamp(Number(opts.faultWeakness ?? 0.28), 0.0, 1.0);
  const strikeRad = (Number(opts.strikeAngle ?? 24) * Math.PI) / 180;
  const dipRad = clamp((Number(opts.dipAngle ?? 12) * Math.PI) / 180, -1.35, 1.35);
  const reliefScale = Math.max(0.75, Number(opts.reliefScale ?? 4.5));
  const seedOff = Number(opts.seed ?? 13);
  const noiseAmount = clamp(Number(opts.hardnessNoiseAmount ?? 0), 0, 1);
  const noiseScale = clamp(Number(opts.hardnessNoiseScale ?? 1), 0.1, 8);

  const sinStrike = Math.sin(strikeRad);
  const cosStrike = Math.cos(strikeRad);
  const tanDip = Math.tan(dipRad);

  const sHorizX = wx / reliefScale;
  const sHorizZ = wz / reliefScale;
  const acrossStrike = wx * sinStrike + wz * cosStrike;
  const warp = (fbm2D(sHorizX * 2.2 + seedOff, sHorizZ * 2.2 + seedOff, 3, 0.55) - 0.5) * (reliefScale * 0.28);
  const stratY = wy + acrossStrike * tanDip + warp;

  const phase1 = (stratY / reliefScale) * strataFreq * 6.283185307179586;
  const phase2 = phase1 * 2.7 + 1.3;
  const squareLedge = smoothstep(-0.28, 0.28, Math.sin(phase1));
  const minorRib = 0.5 + 0.5 * Math.sin(phase2);
  const stratHard = mix(0.10, 0.96, 0.72 * squareLedge + 0.28 * minorRib);

  let h = mix(baseH, mix(baseH * 0.35 + 0.05, Math.min(0.98, baseH * 0.55 + 0.46), stratHard), strataStr);

  if (faultWeak > 0.01) {
    const fpX = (wx / reliefScale) * 0.55 + seedOff * 0.37;
    const fpZ = (wz / reliefScale) * 0.55 - seedOff * 0.23;
    const warpFX = noise2D(fpX * 1.9, fpZ * 1.9) * 0.55;
    const warpFZ = noise2D(fpX * 1.9 + 19.3, fpZ * 1.9 + 19.3) * 0.55;
    const fLine1 = Math.abs(Math.sin((fpX * 0.86 + fpZ * 0.51 + warpFX) * 3.14159));
    const fLine2 = Math.abs(Math.sin((fpX * -0.48 + fpZ * 0.88 + warpFZ) * 2.65));
    const faultGroove1 = 1.0 - smoothstep(0.0, 0.11, fLine1);
    const faultGroove2 = 1.0 - smoothstep(0.0, 0.09, fLine2);
    const faultMask = clamp(Math.max(faultGroove1, faultGroove2 * 0.85), 0.0, 1.0);
    h *= (1.0 - 0.78 * faultWeak * faultMask);
  }

  // A continuous 3D competency field gives adjacent grains and depth slices
  // coherent variation rather than random per-particle hardness.
  if (noiseAmount > 0) {
    const f = noiseScale / reliefScale;
    const n = scalarField3D(wx * f, wy * f, wz * f, Math.trunc(seedOff) + 271);
    h += n * noiseAmount * 0.32;
  }
  return clamp(h, 0.04, 0.99);
}

/** Sample the same hardness field used by the solver at 3D texture texel centers. */
export function buildRockHardnessDebugVolume(bounds, params = {}, resolution = 48) {
  const res = Math.max(8, Math.min(96, Math.round(resolution)));
  const options = buildWindErosionOptionsFromLayerParams(params, bounds).hardnessOpts;
  const values = new Float32Array(res * res * res * 4);
  const sx = (bounds.maxX - bounds.minX) / res;
  const sy = (bounds.maxY - bounds.minY) / res;
  const sz = (bounds.maxZ - bounds.minZ) / res;
  for (let z = 0; z < res; z++) for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
    const i = (x + y * res + z * res * res) * 4;
    values[i] = evalRockHardness3D(bounds.minX + (x + 0.5) * sx,
      bounds.minY + (y + 0.5) * sy, bounds.minZ + (z + 0.5) * sz, options);
  }
  return values;
}

/*==========================================================================================================================================
               2. 3D SDF PROCESS TOOL & `erodeSdfWithWind` (Exact port from `Reference-5079e133-TerrainStudio/src/geology/sdf-erosion-suite.js`)
==========================================================================================================================================*/

/**
 * Shared sampler / brush / ray-trace helper bound to a single SDF grid.
 */
export function createSdfProcessTool(sdf, opts = {}) {
  if (!sdf.values && typeof sdf.evalFn === 'function' && sdf.bounds) {
    const r = Math.max(8, Math.round(sdf.res || 28));
    const b = sdf.bounds;
    const hx = (b.maxX - b.minX) / Math.max(1, r - 1);
    const hy = (b.maxY - b.minY) / Math.max(1, r - 1);
    const hz = (b.maxZ - b.minZ) / Math.max(1, r - 1);
    const h = Math.cbrt(hx * hy * hz);
    const strideY = r;
    const strideZ = r * r;
    const values = new Float32Array(r * r * r);
    const initialPhi = new Float32Array(r * r * r);
    for (let iz = 0; iz < r; iz++) {
      const wz = b.minZ + iz * hz;
      for (let iy = 0; iy < r; iy++) {
        const wy = b.minY + iy * hy;
        for (let ix = 0; ix < r; ix++) {
          const wx = b.minX + ix * hx;
          const idx = ix + iy * strideY + iz * strideZ;
          const d = sdf.evalFn(wx, wy, wz);
          values[idx] = d;
          initialPhi[idx] = d;
        }
      }
    }
    sdf.nx = r - 1; sdf.ny = r - 1; sdf.nz = r - 1;
    sdf.gx = r; sdf.gy = r; sdf.gz = r;
    sdf.strideY = strideY; sdf.strideZ = strideZ;
    sdf.originX = b.minX; sdf.originY = b.minY; sdf.originZ = b.minZ;
    sdf.voxelSize = h; sdf.voxelSizeX = hx; sdf.voxelSizeY = hy; sdf.voxelSizeZ = hz;
    sdf.values = values;
    sdf.initialPhi = initialPhi;
    sdf.groundY = b.minY + hy * 1.5;
    sdf.meshBounds = {
      minX: b.minX + hx * 2, minY: b.minY + hy * 1.5, minZ: b.minZ + hz * 2,
      maxX: b.maxX - hx * 2, maxY: b.maxY - hy * 2, maxZ: b.maxZ - hz * 2,
    };
  }
  const {
    nx, ny, nz,
    originX, originY, originZ,
    voxelSize, values,
  } = sdf;
  const gx = sdf.gx ?? (nx + 1);
  const gy = sdf.gy ?? (ny + 1);
  const gz = sdf.gz ?? (nz + 1);
  const strideY = sdf.strideY ?? gx;
  const strideZ = sdf.strideZ ?? (gx * gy);
  const h = voxelSize;
  const hx = sdf.voxelSizeX || h;
  const hy = sdf.voxelSizeY || h;
  const hz = sdf.voxelSizeZ || h;
  const ensure = sdf.ensureSample || null;
  const groundY = sdf.groundY ?? (sdf.meshBounds ? sdf.meshBounds.minY : originY + hy * 2);

  // Per-node carve cap prevents any single voxel from being drilled into a pinhole.
  const carveTotals = opts.carveTotals || new Float32Array(values.length);
  const maxCarveDepth = opts.maxCarveDepth ?? h * 6.5;
  const onModifyVoxel = opts.onModifyVoxel || null;

  function at(ix, iy, iz) {
    const cx = ix < 0 ? 0 : ix >= gx ? gx - 1 : ix;
    const cy = iy < 0 ? 0 : iy >= gy ? gy - 1 : iy;
    const cz = iz < 0 ? 0 : iz >= gz ? gz - 1 : iz;
    const idx = cx + cy * strideY + cz * strideZ;
    let v = values[idx];
    if (Number.isNaN(v)) {
      v = ensure ? ensure(cx, cy, cz) : h * 4;
    }
    return v;
  }

  const sampleResult = { phi: 0, gx: 0, gy: 1, gz: 0 };

  function sampleGrad(wx, wy, wz) {
    const fx = (wx - originX) / hx;
    const fy = (wy - originY) / hy;
    const fz = (wz - originZ) / hz;
    if (fx < 1 || fx >= gx - 2 || fy < 1 || fy >= gy - 2 || fz < 1 || fz >= gz - 2) {
      sampleResult.phi = h * 4;
      sampleResult.gx = 0; sampleResult.gy = 1; sampleResult.gz = 0;
      return sampleResult;
    }
    const ix = fx | 0;
    const iy = fy | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;

    const c000 = at(ix, iy, iz);
    const c100 = at(ix + 1, iy, iz);
    const c010 = at(ix, iy + 1, iz);
    const c110 = at(ix + 1, iy + 1, iz);
    const c001 = at(ix, iy, iz + 1);
    const c101 = at(ix + 1, iy, iz + 1);
    const c011 = at(ix, iy + 1, iz + 1);
    const c111 = at(ix + 1, iy + 1, iz + 1);

    const mx = 1 - tx, my = 1 - ty, mz = 1 - tz;
    const c00 = c000 * mx + c100 * tx;
    const c10 = c010 * mx + c110 * tx;
    const c01 = c001 * mx + c101 * tx;
    const c11 = c011 * mx + c111 * tx;
    const c0 = c00 * my + c10 * ty;
    const c1 = c01 * my + c11 * ty;

    const dcdx0 = (c100 - c000) * my + (c110 - c010) * ty;
    const dcdx1 = (c101 - c001) * my + (c111 - c011) * ty;
    const dcdy0 = c10 - c00;
    const dcdy1 = c11 - c01;

    sampleResult.phi = c0 * mz + c1 * tz;
    sampleResult.gx = (dcdx0 * mz + dcdx1 * tz) / hx;
    sampleResult.gy = (dcdy0 * mz + dcdy1 * tz) / hy;
    sampleResult.gz = (c1 - c0) / hz;
    return sampleResult;
  }

  function sampleOnly(wx, wy, wz) {
    return sampleGrad(wx, wy, wz).phi;
  }

  function laplacianAt(wx, wy, wz) {
    const ix = Math.round((wx - originX) / hx);
    const iy = Math.round((wy - originY) / hy);
    const iz = Math.round((wz - originZ) / hz);
    if (ix < 1 || ix >= gx - 1 || iy < 1 || iy >= gy - 1 || iz < 1 || iz >= gz - 1) return 0;
    const c = at(ix, iy, iz);
    return (
      at(ix + 1, iy, iz) + at(ix - 1, iy, iz) +
      at(ix, iy + 1, iz) + at(ix, iy - 1, iz) +
      at(ix, iy, iz + 1) + at(ix, iy, iz - 1) - 6 * c
    ) / (h * h);
  }

  function protectionMultiplier(wx, wy, wz, nnx, nny, nnz, pOpts = {}) {
    const edgeProtection = clamp(pOpts.edgeProtection ?? 0.7, 0, 1);
    let hardness = 0.6;
    if (pOpts.hardnessAt) {
      const hv = pOpts.hardnessAt(wx, wy, wz);
      if (Number.isFinite(hv)) hardness = clamp(hv, 0, 1);
    }
    let m = 1 / (0.35 + 2.6 * hardness * hardness);

    // Convex ridge / arris protection (lap > 0 means outward-sticking edge)
    const lap = laplacianAt(wx, wy, wz) * h;
    if (lap > 0.22) {
      const k = clamp((lap - 0.22) * 0.78, 0, 1);
      m *= Math.exp(-edgeProtection * 2.4 * k) * (1 - edgeProtection * 0.68 * k);
    } else if (lap < -0.10) {
      // Mild concave concentration in existing hollows/flutes
      m *= 1 + 0.16 * clamp((-lap - 0.10) * 0.45, 0, 1);
    }
    if (pOpts.dipAngle !== undefined || pOpts.jointDensity !== undefined) {
      m *= structuralRockWeakness3D(wx, wy, wz, pOpts);
    }

    // Thin-wall / arch-span protection
    const behind = sampleOnly(wx - nnx * 3 * h, wy - nny * 3 * h, wz - nnz * 3 * h);
    if (behind > -1.6 * h) m *= 0.22;
    return m;
  }

  function applyBrushAt(wx, wy, wz, delta, radiusVoxels = 1.65) {
    if (Math.abs(delta) < 1e-8) return 0;
    const cix = Math.round((wx - originX) / hx);
    const ciy = Math.round((wy - originY) / hy);
    const ciz = Math.round((wz - originZ) / hz);
    const minIy = Math.max(2, Math.ceil((groundY + hy * 0.5 - originY) / hy));
    const offsets = getBrushOffsets(radiusVoxels);
    const invR = 1 / Math.max(0.5, radiusVoxels);
    let totalChange = 0;

    for (let i = 0; i < offsets.length; i++) {
      const { dx, dy, dz, d } = offsets[i];
      if (d > radiusVoxels) continue;
      const ix = cix + dx;
      const iy = ciy + dy;
      const iz = ciz + dz;
      if (ix < 2 || ix >= gx - 2 || iy < minIy || iy >= gy - 2 || iz < 2 || iz >= gz - 2) continue;

      const idx = ix + iy * strideY + iz * strideZ;
      if (Number.isNaN(values[idx])) ensure?.(ix, iy, iz);
      if (Number.isNaN(values[idx])) continue;

      const u = d * invR;
      const t = 1 - u * u;
      const w = t * t;
      let stepDelta = delta * w;

      if (stepDelta > 0) {
        const prevCarve = carveTotals[idx];
        if (prevCarve >= maxCarveDepth) continue;
        const remain = maxCarveDepth - prevCarve;
        const damp = remain / maxCarveDepth;
        stepDelta = Math.min(stepDelta * damp, remain);
        carveTotals[idx] = prevCarve + stepDelta;
      } else {
        // Cap deposition so lee piles don't balloon into floating blobs
        const minAllowed = -h * 3.0;
        if (values[idx] + stepDelta < minAllowed) {
          stepDelta = Math.max(0, minAllowed - values[idx]);
        }
      }

      values[idx] += stepDelta;
      totalChange += stepDelta;
      if (onModifyVoxel && Math.abs(stepDelta) > 1e-8) {
        onModifyVoxel(ix, iy, iz, idx, stepDelta);
      }
    }
    return totalChange;
  }

  /**
   * Sphere-trace a ray `(ox, oy, oz) + t*(dx, dy, dz)` until it hits the rock
   * surface (`phi <= hitEps`). Returns `{ x, y, z, nx, ny, nz, t } | null`.
   */
  function traceRay(ox, oy, oz, dx, dy, dz, maxDist, hitEps = h * 0.28) {
    let t = 0;
    const minStep = h * 0.35;
    for (let s = 0; s < 96 && t < maxDist; s++) {
      const px = ox + dx * t;
      const py = oy + dy * t;
      const pz = oz + dz * t;
      const sr = sampleGrad(px, py, pz);
      if (sr.phi <= hitEps) {
        const gl = Math.hypot(sr.gx, sr.gy, sr.gz) || 1;
        return {
          x: px - (sr.gx / gl) * sr.phi,
          y: py - (sr.gy / gl) * sr.phi,
          z: pz - (sr.gz / gl) * sr.phi,
          nx: sr.gx / gl,
          ny: sr.gy / gl,
          nz: sr.gz / gl,
          t,
        };
      }
      t += Math.max(minStep, Math.min(sr.phi * 0.75, h * 2.5));
    }
    return null;
  }

  /** Project a point within the narrow band back onto `phi = 0`. */
  const projResult = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, phi: 0, valid: false };
  function projectToSurface(px, py, pz) {
    let x = px, y = py, z = pz;
    let nxOut = 0, nyOut = 1, nzOut = 0;
    let phi = 0;
    for (let k = 0; k < 2; k++) {
      const sr = sampleGrad(x, y, z);
      phi = sr.phi;
      if (Math.abs(phi) > h * 2.8) {
        projResult.valid = false;
        return projResult;
      }
      const gl = Math.hypot(sr.gx, sr.gy, sr.gz);
      if (gl < 1e-6) {
        projResult.valid = false;
        return projResult;
      }
      nxOut = sr.gx / gl;
      nyOut = sr.gy / gl;
      nzOut = sr.gz / gl;
      x -= nxOut * clamp(phi, -h * 0.85, h * 0.85);
      y -= nyOut * clamp(phi, -h * 0.85, h * 0.85);
      z -= nzOut * clamp(phi, -h * 0.85, h * 0.85);
    }
    projResult.x = x; projResult.y = y; projResult.z = z;
    projResult.nx = nxOut; projResult.ny = nyOut; projResult.nz = nzOut;
    projResult.phi = phi;
    projResult.valid = true;
    return projResult;
  }

  return {
    sdf,
    values,
    initialPhi: sdf.initialPhi || null,
    idx: (ix, iy, iz) => ix + iy * strideY + iz * strideZ,
    get: (ix, iy, iz) => at(ix, iy, iz),
    h,
    hx, hy, hz,
    gx, gy, gz,
    strideY, strideZ,
    groundY,
    carveTotals,
    at,
    sampleGrad,
    sampleOnly,
    laplacianAt,
    protectionMultiplier,
    applyBrushAt,
    traceRay,
    projectToSurface,
  };
}

export function defaultParticleCount(sdf, baseAt64, amount) {
  const maxDim = Math.max(sdf.nx, sdf.ny, sdf.nz);
  const scale = Math.pow(maxDim / 64, 1.55);
  return Math.round(clamp(baseAt64 * scale * (0.45 + 0.85 * amount), 250, 28000));
}

/**
 * Saltating-grain wind abrasion & lee deposition on a 3D SDF.
 * Exact port of `erodeSdfWithWind` from `Reference-5079e133-TerrainStudio/src/geology/sdf-erosion-suite.js`.
 *
 * Options:
 *   amount           0..1   overall intensity
 *   azimuthDeg       -180..180 prevailing wind direction (blowing TOWARD)
 *   shiftMode        'fixed'|'variable'|'sectors'|'rotate' (or 0..3; default 'variable')
 *   shiftRangeDeg    0..180 directional spread around `azimuthDeg` (default 180)
 *   shiftCycles      number of weather-pattern cycles across the bake (default 2)
 *   turbulence       0..1   gust wander & cross-slope deflection (default 0.36)
 *   abrasion         0.2..2.5 windward face wear (default 1.0)
 *   deposition       0.05..2.0 lee-shadow deposition (default 0.42)
 *   streamlining     0..1   obstacle wrap & tangential flank wear (default 0.58)
 *   curtainHeight    0.1..1.0 basal saltation curtain height fraction (default 0.38)
 *   fluting          0..1   wind-parallel groove contrast (default 0.48)
 *   edgeProtection   0..1   convex-edge resistance (default 0.68)
 *   hardnessAt       (x,y,z) => 0..1 | null
 *   seed             number
 */
export function erodeSdfWithWind(sdf, options = {}) {
  if (sdf && sdf.sdf && typeof sdf.traceRay === 'function') {
    options = { ...options, tool: sdf };
    sdf = sdf.sdf;
  }
  const amount = clamp(options.amount ?? options.erosionRate ?? 0.5, 0, 1);
  if (amount <= 1e-4) return { particles: 0, steps: 0, erodedVolume: 0, depositedVolume: 0 };

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const h = sdf.voxelSize;
  const BRUSH_R = 1.64;
  const rng = options.rng || createRng(`${options.seed ?? 1337}:sdf-wind`);
  const seedSalt = (rng.int(1, 100000) | 0);

  const azimuthDeg = normalizeWindAzimuthDeg(options.azimuthDeg ?? options.windAzimuthDeg ?? options.windAzimuth ?? -28);
  const shiftMode = normalizeWindShiftMode(options.shiftMode ?? options.windShiftMode ?? 'variable');
  const shiftRangeDeg = clamp(options.shiftRangeDeg ?? options.windShiftRangeDeg ?? options.windShiftRange ?? 180, 0, 180);
  const shiftCycles = clamp(options.shiftCycles ?? 2.0, 0.5, 12.0);
  const windRegime = {
    windAzimuth: azimuthDeg,
    windShiftMode: shiftMode,
    windShiftRange: shiftRangeDeg,
    windShiftPeriod: options.shiftPeriodSteps ?? options.windShiftPeriodSteps ?? options.windShiftPeriod ?? 720,
    seed: options.seed ?? 1337,
  };

  const turbulence = options.straightFlow ? 0 : clamp(options.turbulence ?? 0.36, 0, 1);
  const abrasion = clamp(options.abrasion ?? options.abrasionStrength ?? 1.0, 0.2, 2.5);
  const deposition = clamp(options.deposition ?? options.depositionStrength ?? 0.42, 0.05, 2.0);
  const streamlining = options.straightFlow ? 0 : clamp(options.streamlining ?? 0.58, 0, 1);
  const curtainHeight = clamp(options.curtainHeight ?? 0.38, 0.1, 1.0);
  const fluting = clamp(options.fluting ?? options.flutingStrength ?? 0.48, 0, 1);
  const edgeProtection = clamp(options.edgeProtection ?? 0.68, 0, 1);
  const sandSupply = options.sandSupply !== undefined ? clamp(Number(options.sandSupply) || 0, 0, 1.2) : 0;
  const deflation = clamp(options.deflation ?? options.deflationStrength ?? 0.68, 0, 1.5);

  const tool = options.tool || createSdfProcessTool(sdf, {
    maxCarveDepth: h * (2.0 + 8.0 * amount),
    carveTotals: options.carveTotals,
    onModifyVoxel: options.onModifyVoxel,
  });
  const preWindValues = options.skipRedistance ? null : new Float32Array(sdf.values);
  const b = sdf.meshBounds || {
    minX: sdf.originX + h * 3,
    minY: sdf.originY + h * 2,
    minZ: sdf.originZ + h * 3,
    maxX: sdf.originX + (sdf.nx - 3) * (sdf.voxelSizeX || h),
    maxY: sdf.originY + (sdf.ny - 3) * (sdf.voxelSizeY || h),
    maxZ: sdf.originZ + (sdf.nz - 3) * (sdf.voxelSizeZ || h),
  };

  const cx = 0.5 * (b.minX + b.maxX);
  const cz = 0.5 * (b.minZ + b.maxZ);
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanY = Math.max(1, b.maxY - b.minY);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const diagXZ = 0.55 * Math.hypot(spanX, spanZ) + h * 2;
  const maxRayDist = diagXZ * 2.3;

  const particleCount = options.particleCount ?? (options.steps != null
    ? Math.max(0, Math.round(Number(options.steps) * 140))
    : defaultParticleCount(sdf, 7000, amount));
  const maxSteps = Math.round(clamp(Math.max(sdf.nx, sdf.ny, sdf.nz) * 1.35, 48, 190));
  const stepDist = h * 0.62;
  const carveScale = h * 0.015 * (0.4 + 0.9 * amount) * abrasion;
  const depositScale = h * 0.0085 * (0.35 + 0.75 * amount) * deposition;

  const recordTrails = !!options.recordTrails;
  const maxTrails = options.maxTrails ?? 36;
  const trails = recordTrails ? [] : null;

  let hitParticles = 0;
  let totalSteps = 0;
  let erodedVolume = 0;
  let depositedVolume = 0;
  let abrasionEvents = 0;
  let depositionEvents = 0;
  const sectorCounts = options.sectorCounts || new Array(8).fill(0);
  const phaseStart = options.phaseStart ?? null;
  const phaseSpan = options.phaseSpan ?? (options.steps != null && (options.shiftPeriodSteps ?? options.windShiftPeriodSteps ?? options.windShiftPeriod) != null
    ? Math.max(0, Number(options.steps)) / Math.max(1, Number(windRegime.windShiftPeriod))
    : shiftCycles);

  for (let p = 0; p < particleCount; p++) {
    // Advance through the wind-direction regime across the particle budget so
    // shifting / variable / rotating winds expose all faces configured by the
    // regime rather than locking every grain to one windward side.
    const regimeFraction = particleCount > 1 ? p / (particleCount - 1) : 0;
    const phaseVal = phaseStart !== null
      ? (phaseStart + regimeFraction * phaseSpan)
      : (regimeFraction * shiftCycles);
    const particleAzimuthDeg = effectiveWindAzimuthDeg(windRegime, phaseVal);
    const relSectorDeg = normalizeWindAzimuthDeg(particleAzimuthDeg - azimuthDeg);
    const sectorIdx = clamp(Math.floor(((relSectorDeg + 180 + 22.5) % 360) / 45), 0, 7);
    sectorCounts[sectorIdx] += 1;

    const az = (particleAzimuthDeg * Math.PI) / 180;
    const baseWindX = Math.cos(az);
    const baseWindZ = Math.sin(az);
    const perpX = -baseWindZ;
    const perpZ = baseWindX;

    // Bias spawn heights toward the lower saltation curtain while still allowing upper-cliff suspension grains
    const uH = rng.float();
    const hFrac = uH < 0.68
      ? Math.pow(uH / 0.68, 1.35) * Math.min(0.85, curtainHeight * 1.45)
      : rng.range(0.05, 0.98);
    const py0 = b.minY + hFrac * spanY;
    const lateral = rng.range(-diagXZ * 0.92, diagXZ * 0.92);

    const ox = cx - baseWindX * diagXZ + perpX * lateral;
    const oz = cz - baseWindZ * diagXZ + perpZ * lateral;

    const hit = tool.traceRay(ox, py0, oz, baseWindX, options.straightFlow ? 0 : rng.range(-0.06, 0.04), baseWindZ, maxRayDist);
    if (!hit) continue;

    hitParticles++;
    let px = hit.x;
    let py = hit.y;
    let pz = hit.z;
    let vx = baseWindX;
    let vy = 0;
    let vz = baseWindZ;
    let speed = rng.range(0.78, 1.25);
    let sediment = sandSupply > 0 ? sandSupply * 0.16 * (0.65 + 0.55 * deflation) : 0;
    let attached = true;

    const shouldRecord = recordTrails && trails.length < maxTrails && (p % Math.max(1, Math.floor(particleCount / maxTrails)) === 0);
    const trailPts = shouldRecord ? [{ x: ox, y: py0, z: oz, kind: 'spawn' }, { x: px, y: py, z: pz, kind: 'hit' }] : null;

    for (let step = 0; step < maxSteps; step++) {
      totalSteps++;

      // 3D gust wander (continuous FBM-like coherent perturbation)
      const yawNoise = scalarField3D(px * 0.16 + 17.3, py * 0.12 - 4.1, pz * 0.16 + 9.7, seedSalt);
      const pitchNoise = scalarField3D(px * 0.18 - 11.2, py * 0.18 + 6.5, pz * 0.18 - 3.3, seedSalt + 71);
      const gustYaw = yawNoise * turbulence * 0.55;
      const cg = Math.cos(gustYaw), sg = Math.sin(gustYaw);
      const gxW = baseWindX * cg - baseWindZ * sg;
      const gzW = baseWindX * sg + baseWindZ * cg;
      const gyW = options.straightFlow ? 0 : pitchNoise * turbulence * 0.18 - 0.03; // optional settling

      vx = vx * 0.55 + gxW * 0.45;
      vy = vy * 0.55 + gyW * 0.45;
      vz = vz * 0.55 + gzW * 0.45;
      const vLen0 = Math.hypot(vx, vy, vz) || 1;
      vx /= vLen0; vy /= vLen0; vz /= vLen0;

      const sr = tool.sampleGrad(px, py, pz);
      const qPhi = sr.phi;

      if (Math.abs(qPhi) <= h * 1.65) {
        const proj = tool.projectToSurface(px, py, pz);
        if (proj.valid) {
          if (attached || qPhi <= h * 0.32) {
            px = proj.x; py = proj.y; pz = proj.z;
            attached = true;
          }
          const nnx = proj.nx, nny = proj.ny, nnz = proj.nz;

          // Obstacle wrap: project velocity onto tangent plane around the rock face
          const dotVN = vx * nnx + vy * nny + vz * nnz;
          if (dotVN < 0 && !options.straightFlow) {
            // Remove into-solid component; streamlining controls how cleanly flow wraps vs stalls
            const block = 0.25 + 0.72 * streamlining;
            vx -= nnx * dotVN * block;
            vy -= nny * dotVN * block;
            vz -= nnz * dotVN * block;
            // Split head-on stagnation around the side of the rock
            const side = (vx * perpX + vz * perpZ) >= 0 ? 1 : -1;
            vx += perpX * side * (-dotVN) * streamlining * 0.38;
            vz += perpZ * side * (-dotVN) * streamlining * 0.38;
            const vl = Math.hypot(vx, vy, vz) || 1;
            vx /= vl; vy /= vl; vz /= vl;
          }

          // Windward head-on + tangential flank exposure
          const windDotN = gxW * nnx + gyW * nny + gzW * nnz;
          const headOn = clamp(-windDotN, 0, 1);
          const tangential = Math.sqrt(Math.max(0, 1 - windDotN * windDotN));
          const steepness = Math.sqrt(Math.max(0, 1 - nny * nny));
          let exposure = Math.pow(headOn, 1.3) + streamlining * 0.55 * tangential * (0.25 + 0.75 * steepness);

          // Upwind SDF shelter check: if upwind points are inside solid rock, this face is in a wind shadow
          let shelter = 0;
          for (const back of [2, 5, 9]) {
            const upPhi = tool.sampleOnly(px - baseWindX * back * h, py, pz - baseWindZ * back * h);
            if (upPhi < 0) shelter += 0.34;
          }
          shelter = clamp(shelter, 0, 1);
          exposure *= (1 - 0.82 * shelter);

          // Lee wake separation
          const lee = windDotN > 0.08 || shelter > 0.5;
          if (windDotN > 0.20 && shelter > 0.42) {
            // Detach ballistic grain into the lee wake
            attached = false;
          }

          const heightN = clamp((py - b.minY) / spanY, 0, 1);
          const curtainBoost = 1 + 0.80 * (1 - smoothstep(0, curtainHeight, heightN));
          speed = clamp(speed * (0.94 + 0.14 * exposure) * (1 - 0.25 * shelter), 0.25, 1.75);

          const capacity = speed * (0.22 + 0.78 * exposure) * (0.75 + 0.35 * deflation);

          if (lee && sediment > capacity * 0.45) {
            // Deposit sand only on gentler lee shelves / basal aprons (not vertical overhangs)
            const canHold = clamp((nny - 0.25) / 0.65, 0, 1);
            if (canHold > 0.05) {
              const dep = Math.min(sediment - capacity * 0.35, 0.28) * depositScale * canHold;
              const ch = tool.applyBrushAt(px, py, pz, -dep, BRUSH_R);
              if (ch < 0) {
                depositedVolume += -ch;
                depositionEvents++;
                sediment = Math.max(0, sediment - dep / Math.max(depositScale, 1e-6));
                if (trailPts) trailPts.push({ x: px, y: py, z: pz, kind: 'deposit' });
              }
            }
          } else if (exposure > 0.035 && sediment < capacity) {
            // 3D domain-warped aeolian pocket/scallop variation (no periodic sin waves!)
            const aeolianWarp = scalarField3D(px * 0.34 + 5.1, py * 0.34 - 2.7, pz * 0.34 + 8.9, seedSalt + 109);
            const pocket = clamp(
              0.5 + 0.5 * scalarField3D(
                px * 0.52 + aeolianWarp * 0.45,
                py * 0.68 + aeolianWarp * 0.35,
                pz * 0.52 - aeolianWarp * 0.45,
                seedSalt + 113
              ),
              0,
              1
            );
            const fluteFactor = 1 + fluting * 0.42 * pocket;
            const prot = tool.protectionMultiplier(px, py, pz, nnx, nny, nnz, {
              edgeProtection,
              hardnessAt: options.hardnessAt,
              dipAngle: options.dipAngle,
              strikeAngle: options.strikeAngle,
              jointDensity: options.jointDensity,
              cleavageSharpness: options.cleavageSharpness,
              seedSalt,
            });
            const toolEffect = 0.55 + 1.25 * clamp(sediment / Math.max(0.08, capacity), 0, 1);
            const abrade = carveScale * exposure * speed * curtainBoost * fluteFactor * toolEffect * prot;
            const ch = tool.applyBrushAt(px, py, pz, abrade, BRUSH_R);
            if (ch > 0) {
              erodedVolume += ch;
              abrasionEvents++;
              sediment = Math.min(capacity * 1.35, sediment + (abrade / Math.max(carveScale, 1e-6)) * 0.24 * (0.7 + 0.45 * deflation));
              if (trailPts && (step % 3 === 0)) trailPts.push({ x: px, y: py, z: pz, kind: 'abrade' });
            }
          }
        }
      } else {
        attached = false;
      }

      px += vx * stepDist;
      py += vy * stepDist;
      pz += vz * stepDist;
      if (trailPts && (step % 4 === 0)) {
        trailPts.push({ x: px, y: py, z: pz, kind: attached ? 'surface' : 'wake' });
      }
      if (
        px < b.minX - h * 4 || px > b.maxX + h * 4 ||
        py < b.minY - h * 2 || py > b.maxY + h * 4 ||
        pz < b.minZ - h * 4 || pz > b.maxZ + h * 4
      ) {
        break;
      }
    }

    if (trailPts && trailPts.length >= 3) {
      trails.push(trailPts);
    }
  }

  // Restore unit-gradient Eikonal signed distance in the narrow band of wind-sculpted cells.
  if (!options.skipRedistance && preWindValues) {
    redistanceSdfNarrowBand(sdf, preWindValues, 3.0, 2, options.dirtyBounds || null);
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const totalSectorParticles = sectorCounts.reduce((a, c) => a + c, 0) || 1;
  return {
    particlesRequested: particleCount,
    particles: hitParticles,
    steps: totalSteps,
    erodedVolume,
    depositedVolume,
    abrasionEvents,
    depositionEvents,
    directionMode: shiftMode,
    directionRangeDeg: shiftMode === 'fixed' ? 0 : shiftRangeDeg,
    directionCycles: shiftMode === 'fixed' ? 1 : shiftCycles,
    directionSamplesDeg: sampleWindDirectionSequenceDeg(windRegime, 8, shiftCycles),
    directionSectorOffsetsDeg: [-180, -135, -90, -45, 0, 45, 90, 135],
    directionSectorCounts: sectorCounts,
    directionSectorShares: sectorCounts.map((c) => Number((c / totalSectorParticles).toFixed(4))),
    trails,
    elapsedMs: Math.round(t1 - t0),
  };
}

/*==========================================================================================================================================
               3. DEFAULT `'wind_erosion'` SIMULATION LAYER PARAMETERS (Mirroring `5079e133`'s `wind-erosion` Layer)
==========================================================================================================================================*/

export const DEFAULT_ROCK2_WIND_LAYER_PARAMS = Object.freeze({
  windShiftMode: 0,         // 0=Fixed, 1=Variable wind rose, 2=Weather fronts, 3=Full wind rose
  windStraightFlow: true,   // Keep the chosen flow direction instead of local gust / obstacle steering
  bakeSteps: 0,             // 0 = Live sim, >0 = Stack Bake Steps (0..160)
  windAzimuth: -28,         // Prevailing Direction (-180..180 deg)
  windShiftRange: 180,      // Directional Spread (0..180 deg)
  windShiftPeriod: 720,     // Weather Pattern Period (240..3600 steps)
  windSpeed: 0.58,          // Wind Speed (0..1.4)
  windErosionRate: 0.78,    // Erosion Rate (0..1.5)
  windAbrasion: 0.72,       // Rock Abrasion (0..1.5)
  windDeflation: 0.68,      // Sand Deflation (0..1.5)
  windDeposition: 0.66,     // Lee Deposition (0..1.5)
  windTurbulence: 0.0,      // Start with straight prevailing wind; optional gust wander (0..1.0)
  windGustiness: 0.48,      // Gustiness (0..1.0)
  windSandSupply: 0.54,     // Upwind Sand Supply (0..1.2)
  windCurtainHeight: 0.26,  // Saltation Curtain Height (0.05..1.0)
  windStreamlining: 0.58,   // Wrap / Streamlining (0..1.0)
  windFluting: 0.46,        // Wind Fluting (0..1.0)
  dryAeolianMode: 0.55,     // Dry Desert Mode (0..1.0)
  edgeProtection: 0.68,     // Sharp Arris Protection (0..1.0)
  rockHardness: 0.64,       // Base resistance (0.08..0.96)
  hardnessNoiseAmount: 0.4, // 3D heterogeneous mineral strength (0..1)
  hardnessNoiseScale: 2.2,  // Size of 3D strength patches
  faultWeakness: 0.28,      // Weaker fractures (0..1)
  strataStrength: 0.62,     // Differential Strata Hardness (0..1.0)
  strataFreq: 3.2,          // Bedding Ledge Frequency (0.5..8.0)
  dipAngle: 12,             // Bedding Dip Angle (0..75 deg)
  strikeAngle: 24,          // Bedding Strike Angle (-180..180 deg)
  showWindDebug: true,      // Show Wind Flow Debug vector field overlay
  showSaltationTrails: false,// Optional individual grain paths; these are not the prevailing wind direction
  seed: 1337,
});

/** Rock Studio wind always follows the chosen direction, including legacy saved layers. */
export function normalizeRock2WindDirectionParams(params = {}) {
  return { ...DEFAULT_ROCK2_WIND_LAYER_PARAMS, ...(params || {}), windShiftMode: 0, windStraightFlow: true };
}

/**
 * Translates a `'wind_erosion'` (`'wind-erosion'`) Simulation Layer's parameters
 * into `erodeSdfWithWind` options.
 */
export function buildWindErosionOptionsFromLayerParams(params = {}, bounds = null) {
  const p = normalizeRock2WindDirectionParams(params);
  const windSpeed = clamp(Number(p.windSpeed ?? 0.58), 0.0, 1.4);
  const erosionRate = clamp(Number(p.windErosionRate ?? 0.78), 0.0, 1.5);
  const abrasionRaw = clamp(Number(p.windAbrasion ?? 0.72), 0.0, 1.5);
  const depositionRaw = clamp(Number(p.windDeposition ?? 0.66), 0.0, 1.5);
  const deflationRaw = clamp(Number(p.windDeflation ?? 0.68), 0.0, 1.5);
  const turbulenceRaw = clamp(Number(p.windTurbulence ?? 0.34), 0.0, 1.0);
  const gustinessRaw = clamp(Number(p.windGustiness ?? 0.48), 0.0, 1.0);
  const sandSupplyRaw = clamp(Number(p.windSandSupply ?? 0.54), 0.0, 1.2);
  const curtainHeightRaw = clamp(Number(p.windCurtainHeight ?? 0.26), 0.05, 1.0);
  const streamliningRaw = clamp(Number(p.windStreamlining ?? 0.58), 0.0, 1.0);
  const flutingRaw = clamp(Number(p.windFluting ?? 0.46), 0.0, 1.0);
  const dryModeRaw = clamp(Number(p.dryAeolianMode ?? 0.55), 0.0, 1.0);
  const edgeProtRaw = clamp(Number(p.edgeProtection ?? 0.68), 0.0, 1.0);

  const amount = clamp(
    erosionRate * (0.42 + 0.68 * windSpeed) * (0.80 + 0.30 * dryModeRaw),
    0.0,
    1.0
  );
  const abrasion = clamp(
    0.20 + abrasionRaw * (0.55 + 0.75 * erosionRate) * (0.55 + 0.65 * windSpeed) * (0.82 + 0.32 * sandSupplyRaw),
    0.20,
    2.50
  );
  const deposition = clamp(
    0.05 + depositionRaw * (0.45 + 0.55 * sandSupplyRaw) * (0.75 + 0.35 * dryModeRaw),
    0.05,
    2.00
  );
  const straightFlow = p.windStraightFlow !== false;
  const turbulence = clamp(
    (straightFlow ? 0 : turbulenceRaw) * (0.65 + 0.55 * gustinessRaw),
    0.0,
    1.0
  );

  const reliefScale = bounds
    ? Math.max(1.5, (bounds.maxY - bounds.minY) * 0.85)
    : 4.5;
  const hardnessOpts = {
    baseHardness: clamp(Number(p.rockHardness ?? 0.64), 0.08, 0.96),
    hardnessNoiseAmount: clamp(Number(p.hardnessNoiseAmount ?? 0.4), 0, 1),
    hardnessNoiseScale: clamp(Number(p.hardnessNoiseScale ?? 2.2), 0.1, 8),
    strataStrength: clamp(Number(p.strataStrength ?? 0.62), 0, 1),
    strataFreq: clamp(Number(p.strataFreq ?? 3.2), 0.5, 8.0),
    faultWeakness: clamp(Number(p.faultWeakness ?? 0.28), 0, 1),
    dipAngle: Number(p.dipAngle ?? 12),
    strikeAngle: Number(p.strikeAngle ?? 24),
    reliefScale,
    seed: Number(p.seed ?? 1337),
  };

  return {
    amount,
    azimuthDeg: normalizeWindAzimuthDeg(p.windAzimuth ?? -28),
    shiftMode: normalizeWindShiftMode(p.windShiftMode ?? 1),
    shiftRangeDeg: clamp(Number(p.windShiftRange ?? 180), 0, 180),
    shiftPeriodSteps: clamp(Number(p.windShiftPeriod ?? 720), 240, 3600),
    turbulence,
    straightFlow,
    abrasion,
    deposition,
    deflation: deflationRaw,
    sandSupply: sandSupplyRaw,
    streamlining: straightFlow ? 0 : streamliningRaw,
    curtainHeight: clamp(curtainHeightRaw * 1.25, 0.10, 1.0),
    fluting: flutingRaw,
    edgeProtection: edgeProtRaw,
    dipAngle: hardnessOpts.dipAngle,
    strikeAngle: hardnessOpts.strikeAngle,
    jointDensity: 0.52,
    cleavageSharpness: 0.62,
    hardnessAt: (wx, wy, wz) => evalRockHardness3D(wx, wy, wz, hardnessOpts),
    hardnessOpts,
    seed: Number(p.seed ?? 1337),
  };
}

/*==========================================================================================================================================
               4. REAL-TIME 3D SDF WIND EROSION SIMULATION SESSION (`Rock2WindSimulationSession`)
==========================================================================================================================================*/

export class Rock2WindSimulationSession {
  /**
   * @param {object} opts
   * @param {object} opts.bounds         `{ minX, minY, minZ, maxX, maxY, maxZ }`
   * @param {Function} opts.evalBaseSdf  `(wx, wy, wz, outColor) => number`
   * @param {number} [opts.resolution=84]
   * @param {Float32Array} [opts.initialRgbaVolume=null] Optional GPU-baked `(d, r, g, b)` volume
   */
  constructor(opts = {}) {
    const bounds = opts.bounds || { minX: -4, minY: 0, minZ: -4, maxX: 4, maxY: 6, maxZ: 4 };
    const res = clamp(Math.round(opts.resolution ?? opts.res ?? 84), 20, 112);

    this.bounds = { ...bounds };
    this.res = res;
    this.resolution = res;
    const gx = res, gy = res, gz = res;
    const nx = gx - 1, ny = gy - 1, nz = gz - 1;
    const strideY = gx;
    const strideZ = gx * gy;
    const total = gx * gy * gz;

    const spanX = Math.max(0.5, bounds.maxX - bounds.minX);
    const spanY = Math.max(0.5, bounds.maxY - bounds.minY);
    const spanZ = Math.max(0.5, bounds.maxZ - bounds.minZ);

    // Match RockFormation2Viewport's 3D texture texel centers `(i + 0.5) / res`
    const hx = spanX / gx;
    const hy = spanY / gy;
    const hz = spanZ / gz;
    const hMean = Math.cbrt(hx * hy * hz);
    const originX = bounds.minX + 0.5 * hx;
    const originY = bounds.minY + 0.5 * hy;
    const originZ = bounds.minZ + 0.5 * hz;

    const values = new Float32Array(total);
    const baseValues = new Float32Array(total);
    const rgbaVolume = new Float32Array(total * 4);
    const baseRgbaVolume = new Float32Array(total * 4);
    const abrasionField = new Float32Array(total);
    const depositionField = new Float32Array(total);
    const carveTotals = new Float32Array(total);

    const evalBaseSdf = opts.evalBaseSdf || (() => 10.0);

    if (opts.initialRgbaVolume && opts.initialRgbaVolume.length === total * 4) {
      rgbaVolume.set(opts.initialRgbaVolume);
      baseRgbaVolume.set(opts.initialRgbaVolume);
      for (let i = 0; i < total; i++) {
        const d = rgbaVolume[i * 4];
        values[i] = d;
        baseValues[i] = d;
      }
    } else {
      // Fast 4^3 brick-culled evaluation of the pre-wind rock SDF & stone color
      const BRICK = 4;
      const bnx = Math.ceil(gx / BRICK);
      const bny = Math.ceil(gy / BRICK);
      const bnz = Math.ceil(gz / BRICK);
      const brickHalfDiag = Math.hypot(BRICK * hx, BRICK * hy, BRICK * hz) * 0.65 + hMean * 3.5;
      const tmpCol = { r: 0.58, g: 0.57, b: 0.55 };

      for (let bz = 0; bz < bnz; bz++) {
        const czIdx = Math.min(gz - 1, bz * BRICK + 2);
        const cwz = originZ + czIdx * hz;
        for (let by = 0; by < bny; by++) {
          const cyIdx = Math.min(gy - 1, by * BRICK + 2);
          const cwy = originY + cyIdx * hy;
          for (let bx = 0; bx < bnx; bx++) {
            const cxIdx = Math.min(gx - 1, bx * BRICK + 2);
            const cwx = originX + cxIdx * hx;
            const dCenter = evalBaseSdf(cwx, cwy, cwz, tmpCol);
            const isNarrow = Math.abs(dCenter) <= brickHalfDiag;

            const x0 = bx * BRICK, x1 = Math.min(gx - 1, x0 + BRICK - 1);
            const y0 = by * BRICK, y1 = Math.min(gy - 1, y0 + BRICK - 1);
            const z0 = bz * BRICK, z1 = Math.min(gz - 1, z0 + BRICK - 1);

            if (!isNarrow) {
              const fillD = dCenter > 0 ? Math.min(dCenter, hMean * 5.0) : Math.max(dCenter, -hMean * 5.0);
              const cr = tmpCol.r, cg = tmpCol.g, cb = tmpCol.b;
              for (let iz = z0; iz <= z1; iz++) {
                const zOff = iz * strideZ;
                for (let iy = y0; iy <= y1; iy++) {
                  const yzOff = zOff + iy * strideY;
                  for (let ix = x0; ix <= x1; ix++) {
                    const idx = yzOff + ix;
                    values[idx] = fillD;
                    baseValues[idx] = fillD;
                    const p4 = idx * 4;
                    rgbaVolume[p4] = fillD;
                    rgbaVolume[p4 + 1] = cr;
                    rgbaVolume[p4 + 2] = cg;
                    rgbaVolume[p4 + 3] = cb;
                    baseRgbaVolume[p4] = fillD;
                    baseRgbaVolume[p4 + 1] = cr;
                    baseRgbaVolume[p4 + 2] = cg;
                    baseRgbaVolume[p4 + 3] = cb;
                  }
                }
              }
            } else {
              for (let iz = z0; iz <= z1; iz++) {
                const wz = originZ + iz * hz;
                const zOff = iz * strideZ;
                for (let iy = y0; iy <= y1; iy++) {
                  const wy = originY + iy * hy;
                  const yzOff = zOff + iy * strideY;
                  for (let ix = x0; ix <= x1; ix++) {
                    const wx = originX + ix * hx;
                    const idx = yzOff + ix;
                    const d = evalBaseSdf(wx, wy, wz, tmpCol);
                    values[idx] = d;
                    baseValues[idx] = d;
                    const p4 = idx * 4;
                    rgbaVolume[p4] = d;
                    rgbaVolume[p4 + 1] = tmpCol.r;
                    rgbaVolume[p4 + 2] = tmpCol.g;
                    rgbaVolume[p4 + 3] = tmpCol.b;
                    baseRgbaVolume[p4] = d;
                    baseRgbaVolume[p4 + 1] = tmpCol.r;
                    baseRgbaVolume[p4 + 2] = tmpCol.g;
                    baseRgbaVolume[p4 + 3] = tmpCol.b;
                  }
                }
              }
            }
          }
        }
      }
    }

    this.sdf = {
      nx, ny, nz,
      gx, gy, gz,
      strideY, strideZ,
      originX, originY, originZ,
      voxelSize: hMean,
      voxelSizeX: hx,
      voxelSizeY: hy,
      voxelSizeZ: hz,
      values,
      baseValues,
      rgbaVolume,
      baseRgbaVolume,
      abrasionField,
      depositionField,
      carveTotals,
      groundY: Math.max(0.0, bounds.minY + hy * 1.5),
      meshBounds: {
        minX: bounds.minX + hx * 2.5,
        minY: Math.max(0.0, bounds.minY + hy * 1.5),
        minZ: bounds.minZ + hz * 2.5,
        maxX: bounds.maxX - hx * 2.5,
        maxY: bounds.maxY - hy * 2.5,
        maxZ: bounds.maxZ - hz * 2.5,
      },
    };

    this.stepCount = 0;
    this.res = this.resolution;
    this.particlesSimulated = 0;
    this.erodedVolume = 0;
    this.depositedVolume = 0;
    this.abrasionEvents = 0;
    this.depositionEvents = 0;
    this.sectorCounts = new Array(8).fill(0);
    this.activeTrails = [];
    this.lastStepStats = null;
    this.liveParams = { ...DEFAULT_ROCK2_WIND_LAYER_PARAMS };
  }

  /**
   * Reset the simulation back to the pristine pre-wind rock SDF in 0 ms.
   */
  reset() {
    this.sdf.values.set(this.sdf.baseValues);
    this.sdf.rgbaVolume.set(this.sdf.baseRgbaVolume);
    this.sdf.abrasionField.fill(0);
    this.sdf.depositionField.fill(0);
    this.sdf.carveTotals.fill(0);
    this.stepCount = 0;
    this.particlesSimulated = 0;
    this.erodedVolume = 0;
    this.depositedVolume = 0;
    this.abrasionEvents = 0;
    this.depositionEvents = 0;
    this.sectorCounts.fill(0);
    this.activeTrails = [];
    this.lastStepStats = null;
  }

  /**
   * Update live wind parameters during a running season without erasing the
   * rock volume already eroded (mirrors `5079e133`'s `applyLiveWindLayerParams`).
   */
  applyLiveWindLayerParams(params = {}) {
    this.liveParams = normalizeRock2WindDirectionParams({ ...this.liveParams, ...(params || {}) });
    return true;
  }

  setParams(params = {}) {
    return this.applyLiveWindLayerParams(params);
  }

  /**
   * Advance the real-time 3D SDF Wind Erosion simulation by `stepsToAdvance` steps
   * using `5079e133`'s exact `erodeSdfWithWind` physics law and `wind-regime.js` schedule.
   */
  stepRealtime(layerParams = {}, stepsToAdvance = 1, particlesPerStep = 140) {
    this.liveParams = normalizeRock2WindDirectionParams({ ...this.liveParams, ...(layerParams || {}) });
    const p = this.liveParams;
    const windOpts = buildWindErosionOptionsFromLayerParams(p, this.bounds);
    if (windOpts.amount <= 1e-4) {
      return { dirtyZMin: -1, dirtyZMax: -1, stepCount: this.stepCount };
    }

    const sdf = this.sdf;
    const h = sdf.voxelSize;
    const maxCarveDepth = h * (3.5 + 11.5 * windOpts.amount);
    const steps = clamp(Math.round(stepsToAdvance), 1, 200);
    const totalParticles = Math.max(24, Math.round(particlesPerStep * steps));

    const startStep = this.stepCount;
    const endStep = startStep + steps;
    this.stepCount = endStep;

    const phaseStart = windCyclesAtStep(p, startStep);
    const phaseEnd = windCyclesAtStep(p, endStep);
    const phaseSpan = Math.max(1e-5, phaseEnd - phaseStart);

    const dirtyBounds = {
      minX: sdf.gx, maxX: -1,
      minY: sdf.gy, maxY: -1,
      minZ: sdf.gz, maxZ: -1,
    };

    const hardnessOpts = windOpts.hardnessOpts;
    const onModifyVoxel = (ix, iy, iz, idx, stepDelta) => {
      if (ix < dirtyBounds.minX) dirtyBounds.minX = ix;
      if (ix > dirtyBounds.maxX) dirtyBounds.maxX = ix;
      if (iy < dirtyBounds.minY) dirtyBounds.minY = iy;
      if (iy > dirtyBounds.maxY) dirtyBounds.maxY = iy;
      if (iz < dirtyBounds.minZ) dirtyBounds.minZ = iz;
      if (iz > dirtyBounds.maxZ) dirtyBounds.maxZ = iz;

      if (stepDelta > 0) {
        sdf.abrasionField[idx] += stepDelta;
      } else if (stepDelta < 0) {
        sdf.depositionField[idx] += -stepDelta;
      }
    };

    const tool = createSdfProcessTool(sdf, {
      maxCarveDepth,
      carveTotals: sdf.carveTotals,
      onModifyVoxel,
    });

    const stats = erodeSdfWithWind(sdf, {
      ...windOpts,
      tool,
      particleCount: totalParticles,
      phaseStart,
      phaseSpan,
      sectorCounts: this.sectorCounts,
      dirtyBounds,
      recordTrails: !!p.showSaltationTrails,
      maxTrails: 28,
      seed: (Number(p.seed) || 1337) + startStep * 131,
    });

    this.particlesSimulated += stats.particles;
    this.erodedVolume += stats.erodedVolume;
    this.depositedVolume += stats.depositedVolume;
    this.abrasionEvents += stats.abrasionEvents;
    this.depositionEvents += stats.depositionEvents;
    if (stats.trails && stats.trails.length > 0) {
      this.activeTrails = stats.trails;
    }
    this.lastStepStats = stats;

    // Sync modified narrow-band Z-slices into `rgbaVolume` (both Eikonal-redistanced
    // signed distance `d` and wind-abraded / lee-sand-deposited stone color).
    if (dirtyBounds.minZ <= dirtyBounds.maxZ) {
      const z0 = Math.max(0, dirtyBounds.minZ - 2);
      const z1 = Math.min(sdf.gz - 1, dirtyBounds.maxZ + 2);
      const y0 = Math.max(0, dirtyBounds.minY - 2);
      const y1 = Math.min(sdf.gy - 1, dirtyBounds.maxY + 2);
      const x0 = Math.max(0, dirtyBounds.minX - 2);
      const x1 = Math.min(sdf.gx - 1, dirtyBounds.maxX + 2);
      const invH = 1 / Math.max(1e-5, h);

      for (let iz = z0; iz <= z1; iz++) {
        const wz = sdf.originZ + iz * sdf.voxelSizeZ;
        const zOff = iz * sdf.strideZ;
        for (let iy = y0; iy <= y1; iy++) {
          const wy = sdf.originY + iy * sdf.voxelSizeY;
          const yzOff = zOff + iy * sdf.strideY;
          for (let ix = x0; ix <= x1; ix++) {
            const idx = yzOff + ix;
            const p4 = idx * 4;
            const dNow = sdf.values[idx];
            sdf.rgbaVolume[p4] = dNow;

            const abr = sdf.abrasionField[idx];
            const dep = sdf.depositionField[idx];
            if (abr > 1e-5 || dep > 1e-5) {
              const wx = sdf.originX + ix * sdf.voxelSizeX;
              let r = sdf.baseRgbaVolume[p4 + 1];
              let g = sdf.baseRgbaVolume[p4 + 2];
              let b = sdf.baseRgbaVolume[p4 + 3];

              if (abr > 1e-5) {
                const wAbr = clamp(abr * invH * 0.55, 0, 0.88);
                const hard = evalRockHardness3D(wx, wy, wz, hardnessOpts);
                // Hard caprock ribs polish brighter; recessed softer beds darken with warm ochre patina
                const shade = 0.78 + 0.34 * hard;
                const polR = clamp(r * shade + 0.04 * hard, 0.05, 1.0);
                const polG = clamp(g * (shade * 0.97) + 0.025 * hard, 0.04, 1.0);
                const polB = clamp(b * (shade * 0.92) + 0.01 * hard, 0.04, 1.0);
                r = mix(r, polR, wAbr);
                g = mix(g, polG, wAbr);
                b = mix(b, polB, wAbr);
              }
              if (dep > 1e-5 && dep > abr * 0.35) {
                const wDep = clamp((dep - abr * 0.25) * invH * 0.85, 0, 0.85);
                // Warm aeolian sand tone on lee shelves & basal aprons
                r = mix(r, 0.78, wDep);
                g = mix(g, 0.66, wDep);
                b = mix(b, 0.47, wDep);
              }

              sdf.rgbaVolume[p4 + 1] = r;
              sdf.rgbaVolume[p4 + 2] = g;
              sdf.rgbaVolume[p4 + 3] = b;
            }
          }
        }
      }

      return {
        dirtyZMin: z0,
        dirtyZMax: z1,
        stepCount: this.stepCount,
        currentAzimuthDeg: effectiveWindAzimuthAtStep(p, this.stepCount),
        stats: this.getSummaryStats(),
      };
    }

    return {
      dirtyZMin: -1,
      dirtyZMax: -1,
      stepCount: this.stepCount,
      currentAzimuthDeg: effectiveWindAzimuthAtStep(p, this.stepCount),
      stats: this.getSummaryStats(),
    };
  }

  /**
   * Trilinearly sample the wind-eroded SDF delta `Δd = d_eroded - d_base` and
   * modified stone color at `(wx, wy, wz)` so CPU QEF Dual-Contour meshing
   * (`bakeRock2StackQefMesh`) and ray-picking reflect the exact real-time wind erosion!
   */
  sampleDeltaAndColor(wx, wy, wz, outColor = null) {
    if (this.stepCount <= 0) return 0.0;
    const sdf = this.sdf;
    const fx = (wx - sdf.originX) / sdf.voxelSizeX;
    const fy = (wy - sdf.originY) / sdf.voxelSizeY;
    const fz = (wz - sdf.originZ) / sdf.voxelSizeZ;
    if (fx < 0 || fx >= sdf.gx - 1 || fy < 0 || fy >= sdf.gy - 1 || fz < 0 || fz >= sdf.gz - 1) {
      return 0.0;
    }

    const ix = fx | 0;
    const iy = fy | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;
    const mx = 1 - tx, my = 1 - ty, mz = 1 - tz;

    const sY = sdf.strideY;
    const sZ = sdf.strideZ;
    const i000 = ix + iy * sY + iz * sZ;
    const i100 = i000 + 1;
    const i010 = i000 + sY;
    const i110 = i010 + 1;
    const i001 = i000 + sZ;
    const i101 = i001 + 1;
    const i011 = i001 + sY;
    const i111 = i011 + 1;

    const vals = sdf.values;
    const base = sdf.baseValues;
    const d000 = vals[i000] - base[i000];
    const d100 = vals[i100] - base[i100];
    const d010 = vals[i010] - base[i010];
    const d110 = vals[i110] - base[i110];
    const d001 = vals[i001] - base[i001];
    const d101 = vals[i101] - base[i101];
    const d011 = vals[i011] - base[i011];
    const d111 = vals[i111] - base[i111];

    const c00 = d000 * mx + d100 * tx;
    const c10 = d010 * mx + d110 * tx;
    const c01 = d001 * mx + d101 * tx;
    const c11 = d011 * mx + d111 * tx;
    const deltaD = (c00 * my + c10 * ty) * mz + (c01 * my + c11 * ty) * tz;

    if (outColor && (Math.abs(deltaD) > 1e-4 || sdf.abrasionField[i000] > 1e-4 || sdf.depositionField[i000] > 1e-4)) {
      const p4 = i000 * 4;
      outColor.r = sdf.rgbaVolume[p4 + 1];
      outColor.g = sdf.rgbaVolume[p4 + 2];
      outColor.b = sdf.rgbaVolume[p4 + 3];
    }
    return deltaD;
  }

  getSummaryStats() {
    const p = this.liveParams;
    const totalSector = this.sectorCounts.reduce((a, b) => a + b, 0) || 1;
    const currentAzimuthDeg = effectiveWindAzimuthAtStep(p, this.stepCount);
    const regimeDesc = describeWindRegime(p, this.stepCount);
    return {
      stepCount: this.stepCount,
      cycles: Number(windCyclesAtStep(p, this.stepCount).toFixed(2)),
      currentAzimuthDeg: Number(currentAzimuthDeg.toFixed(1)),
      prevailingAzimuthDeg: Number(normalizeWindAzimuthDeg(p.windAzimuth ?? -28).toFixed(1)),
      directionMode: regimeDesc.mode,
      directionSummary: regimeDesc.summary,
      particlesSimulated: this.particlesSimulated,
      erodedVolume: Number(this.erodedVolume.toFixed(4)),
      depositedVolume: Number(this.depositedVolume.toFixed(4)),
      abrasionEvents: this.abrasionEvents,
      depositionEvents: this.depositionEvents,
      directionSectorOffsetsDeg: [-180, -135, -90, -45, 0, 45, 90, 135],
      directionSectorCounts: [...this.sectorCounts],
      directionSectorShares: this.sectorCounts.map((c) => Number((c / totalSector).toFixed(4))),
    };
  }
}
