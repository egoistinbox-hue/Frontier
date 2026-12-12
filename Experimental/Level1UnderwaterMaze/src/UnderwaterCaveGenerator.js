import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { clamp, mix, smoothstep, smin, smax, fbm3D } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import { evaluateSparseSdf } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SparseSdfBrickGrid.js';
import {
  extractDualContourMesh,
  removeFloatingSpeckles,
  taubinSmoothCreasePreserving,
  buildGameReadyAttributes
} from '../../TerrainWorldEditor/Engine/RockCliff/Core/QefDualContour.js';

function distToPolyline3D(px, py, pz, pts) {
  let bestD = 1e6;
  let bestT = 0;
  let bestPt = pts[0];
  const segCount = pts.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len2 = dx * dx + dy * dy + dz * dz;
    const t = len2 > 1e-6 ? clamp(((px - a.x) * dx + (py - a.y) * dy + (pz - a.z) * dz) / len2, 0, 1) : 0;
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    const cz = a.z + dz * t;
    const d = Math.hypot(px - cx, py - cy, pz - cz);
    if (d < bestD) {
      bestD = d;
      bestT = (i + t) / segCount;
      bestPt = {
        x: cx,
        y: cy,
        z: cz,
        rx: mix(a.rx, b.rx, t),
        ry: mix(a.ry, b.ry, t)
      };
    }
  }
  return { dist: bestD, t: bestT, pt: bestPt };
}

function sdEllipsoidApprox(dx, dy, dz, rx, ry, rz) {
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return k0 * (k0 - 1.0) / Math.max(k1, 1e-5);
}

function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = clamp((pax * bax + pay * bay + paz * baz) / Math.max(bax * bax + bay * bay + baz * baz, 1e-6), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

/**
 * Generates a unique, continuous ~100m-long Pure-SDF Underwater Karst Cave System
 * sculpted directly via Sparse-Brick QEF Dual Contouring:
 * - Multi-ridge stratified limestone headland exterior (blends naturally into canyon walls)
 * - Winding multi-chamber phreatic tunnel with pinch-and-swell vaults
 * - Split interior grotto passage around a solid load-bearing natural karst pillar (`forked`)
 * - Angled cenote skylight chimneys & lateral surge-arch windows
 * - Phreatic water-current solution scallops (zero dry-land cracks)
 */
export function buildUnderwaterCaveSystemGeometry(variant = 'cathedral', seed = 4107) {
  const sOff = (seed % 97) * 1.37;
  const isForked = variant === 'forked';

  const bounds = {
    minX: isForked ? -31 : -27,
    maxX: isForked ? 31 : 27,
    minY: -3.2,
    maxY: 36,
    minZ: -52,
    maxZ: 52
  };

  // Main winding phreatic spine (for `forked`, curves clearly left around a central karst pillar)
  const mainPath = isForked
    ? [
        { x: 0.0,   y: 5.5, z: 55,  rx: 10.4, ry: 7.4 },
        { x: -3.8,  y: 6.2, z: 32,  rx: 8.2,  ry: 6.8 },
        { x: -11.4, y: 7.4, z: 10,  rx: 6.8,  ry: 7.6 },
        { x: -10.8, y: 7.6, z: -12, rx: 6.8,  ry: 7.6 },
        { x: -2.2,  y: 6.4, z: -34, rx: 8.2,  ry: 6.8 },
        { x: 0.0,   y: 5.5, z: -55, rx: 10.4, ry: 7.4 }
      ]
    : variant === 'cenote'
      ? [
          { x: 0.0,  y: 5.5, z: 55,  rx: 11.0, ry: 7.5 },
          { x: 4.5,  y: 6.8, z: 28,  rx: 10.0, ry: 7.8 },
          { x: 1.5,  y: 9.2, z: 0,   rx: 13.5, ry: 10.8 },
          { x: -4.2, y: 7.0, z: -28, rx: 9.6,  ry: 7.2 },
          { x: 0.0,  y: 5.5, z: -55, rx: 11.0, ry: 7.5 }
        ]
      : [
          { x: 0.0,  y: 5.5, z: 55,  rx: 10.8, ry: 7.6 },
          { x: -4.0, y: 6.4, z: 26,  rx: 9.5,  ry: 7.2 },
          { x: 2.0,  y: 8.4, z: 2,   rx: 12.2, ry: 10.0 },
          { x: 5.2,  y: 6.8, z: -24, rx: 9.4,  ry: 7.0 },
          { x: 0.0,  y: 5.5, z: -55, rx: 10.8, ry: 7.6 }
        ];

  // Secondary parallel passage leaving a solid ~8m natural karst pillar in the middle!
  const branchPath = isForked
    ? [
        { x: 1.5,   y: 6.0, z: 32,  rx: 7.4, ry: 6.4 },
        { x: 11.4,  y: 7.2, z: 10,  rx: 6.8, ry: 7.2 },
        { x: 11.0,  y: 7.4, z: -12, rx: 6.8, ry: 7.2 },
        { x: 1.5,   y: 6.2, z: -34, rx: 7.4, ry: 6.4 }
      ]
    : null;

  const skylights = variant === 'cenote'
    ? [
        { ax: 1.5, ay: 8.0, az: 2.0, bx: 4.5, by: 36.0, bz: -4.0, r: 7.0 },
        { ax: -3.0, ay: 6.5, az: -22.0, bx: -5.5, by: 34.0, bz: -26.0, r: 4.4 }
      ]
    : isForked
      ? [
          { ax: -9.0, ay: 7.2, az: 6.0, bx: -11.0, by: 34.0, bz: 4.0, r: 4.2 },
          { ax: 9.5,  ay: 7.2, az: -6.0, bx: 11.5,  by: 34.0, bz: -8.0, r: 4.4 }
        ]
      : [
          { ax: -1.5, ay: 7.2, az: 14.0, bx: -4.0, by: 34.0, bz: 10.0, r: 4.5 },
          { ax: 3.5, ay: 7.6, az: -12.0, bx: 6.5, by: 34.0, bz: -16.0, r: 5.0 }
        ];

  const sideWindows = [
    { ax: isForked ? 11.0 : 4.0, ay: 5.8, az: 16.0, bx: 32.0, by: 6.8, bz: 20.0, r: 4.8 },
    { ax: isForked ? -11.0 : -4.0, ay: 5.8, az: -16.0, bx: -32.0, by: 7.0, bz: -20.0, r: 5.0 }
  ];

  function evalCaveOuterMassif(x, y, z) {
    const warpX = (fbm3D(x * 0.045 + sOff, y * 0.05, z * 0.045, 3, 11) - 0.5) * 6.0;
    const warpZ = (fbm3D(x * 0.045 - sOff, y * 0.05, z * 0.045 + 9.2, 3, 23) - 0.5) * 6.0;
    const wx = x + warpX;
    const wz = z + warpZ;

    const heightT = clamp(y / 28.0, 0, 1);
    const strataStep = Math.sin(y * 0.68 + fbm3D(wx * 0.07, 0, wz * 0.07, 2, 31) * 3.2) * 0.85;
    const ridgeCrest = (fbm3D(wx * 0.05, wz * 0.04, sOff, 3, 41) - 0.5) * 8.5;

    const baseHalfW = isForked ? 28.5 : 24.5;
    const halfW = mix(baseHalfW, 14.0, Math.pow(heightT, 1.15)) + strataStep;
    const halfL = mix(49.5, 38.0, heightT * 0.7);
    const roofH = Math.min(27.5, 25.0 + ridgeCrest * 0.75 - Math.abs(wx) * 0.22 - Math.max(Math.abs(wz) - 34.0, 0.0) * 0.35);

    const dx = Math.abs(wx) - halfW;
    const dz = Math.abs(wz) - halfL;
    const dy = y - roofH;

    const boxD = Math.max(dx, dz, dy) + 0.12 * Math.min(Math.max(dx, dz), 0);
    const baseD = -2.2 - y;
    let dOuter = smax(boxD, baseD, 1.6);

    const ribOff = isForked ? 18.5 : 15.0;
    const rib1 = sdEllipsoidApprox(wx + ribOff, y - 4.5, wz - 12.0, 11.0, 12.0, 18.0);
    const rib2 = sdEllipsoidApprox(wx - ribOff, y - 5.0, wz + 10.0, 11.5, 13.0, 19.0);
    dOuter = smin(dOuter, rib1, 3.2);
    dOuter = smin(dOuter, rib2, 3.2);

    const rockRelief = (fbm3D(x * 0.11 + sOff, y * 0.22, z * 0.11, 3, 53) - 0.5) * 2.1;
    return dOuter + rockRelief;
  }

  function evalCaveVoids(x, y, z) {
    const seg = distToPolyline3D(x, y, z, mainPath);
    const dx = x - seg.pt.x;
    const dy = y - seg.pt.y;
    const dz = z - seg.pt.z;
    const normR = Math.hypot(dx / seg.pt.rx, dy / seg.pt.ry, dz / Math.max(seg.pt.rx, 8.0));
    let dVoid = (normR - 1.0) * Math.min(seg.pt.rx, seg.pt.ry);

    if (branchPath) {
      const bSeg = distToPolyline3D(x, y, z, branchPath);
      const bdx = x - bSeg.pt.x;
      const bdy = y - bSeg.pt.y;
      const bdz = z - bSeg.pt.z;
      const bNorm = Math.hypot(bdx / bSeg.pt.rx, bdy / bSeg.pt.ry, bdz / Math.max(bSeg.pt.rx, 8.0));
      const dBranch = (bNorm - 1.0) * Math.min(bSeg.pt.rx, bSeg.pt.ry);
      dVoid = smin(dVoid, dBranch, 1.8);
    }

    for (let i = 0; i < skylights.length; i++) {
      const sk = skylights[i];
      const dSky = sdCapsule(x, y, z, sk.ax, sk.ay, sk.az, sk.bx, sk.by, sk.bz, sk.r);
      dVoid = smin(dVoid, dSky, 2.2);
    }

    for (let i = 0; i < sideWindows.length; i++) {
      const sw = sideWindows[i];
      const dWin = sdCapsule(x, y, z, sw.ax, sw.ay, sw.az, sw.bx, sw.by, sw.bz, sw.r);
      dVoid = smin(dVoid, dWin, 1.8);
    }

    // Phreatic solution scallops + vaulted ceiling ribs (faded near floor so floor stays solidly driveable!)
    const wallMask = smoothstep(0.5, 3.2, y);
    const scallop = Math.abs(Math.sin(x * 0.28 + z * 0.22 + sOff) * Math.cos(z * 0.26 - y * 0.19)) * 1.40;
    const strataRib = Math.sin(y * 0.85 + fbm3D(x * 0.1, 0, z * 0.1, 2, 67) * 2.5) * 0.52;
    dVoid -= (scallop * 0.68 + strataRib * 0.48) * wallMask;

    // Solid flat-bottomed stone floor at local y = 0.0 (zero holes below y = 0)
    const floorCap = 0.05 - y;
    dVoid = Math.max(dVoid, floorCap);

    return dVoid;
  }

  function evalCaveSdf(x, y, z) {
    const outer = evalCaveOuterMassif(x, y, z);
    const voids = evalCaveVoids(x, y, z);
    return smax(outer, -voids, 1.35);
  }

  const voxelSize = 1.48;
  const sdf = evaluateSparseSdf(bounds, voxelSize, {
    positiveDisplacementBound: 2.2,
    negativeDisplacementBound: 2.2,
    fineDisplacementBound: 2.2,
    buildBrickContext() {
      return true;
    },
    evalMacro(wx, wy, wz) {
      return evalCaveSdf(wx, wy, wz);
    },
    evalFine(wx, wy, wz) {
      return evalCaveSdf(wx, wy, wz);
    }
  });

  const rawDc = extractDualContourMesh(sdf, { qefRegularization: 0.045 });
  const cleaned = removeFloatingSpeckles(rawDc.positions, rawDc.indices, rawDc.crease, 12);
  const smoothedPos = taubinSmoothCreasePreserving(cleaned.positions, cleaned.indices, cleaned.crease, 2);

  const mesh = buildGameReadyAttributes(smoothedPos, cleaned.indices, sdf, {
    creaseAngleDeg: 44,
    uvScale: 0.2,
    evalMaterial: (px, py, pz, nx, ny, nz, ao, cav, edg, outMat) => {
      const strata = Math.sin(py * 0.55 + fbm3D(px * 0.08, 0, pz * 0.08, 2, 79) * 3.0) * 0.5 + 0.5;
      const depthDark = smoothstep(2.0, 22.0, py);
      const r = mix(0.40, 0.70, strata * 0.5 + depthDark * 0.45);
      const g = mix(0.43, 0.69, strata * 0.45 + depthDark * 0.45);
      const b = mix(0.46, 0.64, strata * 0.35 + depthDark * 0.40);
      const shade = (0.76 + 0.24 * ao) * (1.0 - 0.22 * cav) + 0.06 * edg;
      outMat.r = clamp(r * shade, 0.06, 1.0);
      outMat.g = clamp(g * shade, 0.06, 1.0);
      outMat.b = clamp(b * shade, 0.06, 1.0);
      outMat.roughness = 0.80;
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates a high-resolution, craggy Pure-SDF Marine Sea Arch (`~12k-16k` tris)
 * with horizontal sedimentary limestone bedding steps, flared reef buttresses,
 * wave-cut tidal notches, and zero low-poly clay blobs.
 */
export function buildMarineSeaArchGeometry(variant = 'flying_buttress', seed = 4107) {
  const sOff = (seed % 89) * 1.73;
  const isBridge = variant === 'natural_bridge';

  const bounds = {
    minX: -27, maxX: 27,
    minY: -2.0, maxY: 23,
    minZ: -12, maxZ: 12
  };

  function evalArchSdf(x, y, z) {
    const warpX = (fbm3D(x * 0.08 + sOff, y * 0.09, z * 0.08, 3, 17) - 0.5) * 2.8;
    const warpZ = (fbm3D(x * 0.08 - sOff, y * 0.09, z * 0.08 + 7.1, 3, 29) - 0.5) * 2.4;
    const wx = x + warpX;
    const wz = z + warpZ;

    // Horizontal bedding ledge modulation
    const strata = Math.sin(y * 1.05 + fbm3D(wx * 0.12, 0, wz * 0.12, 2, 43) * 2.2) * 0.42;

    // Massive flared buttress piers on West & East canyon walls + tapered asymmetric bridge span
    const spanT = clamp(Math.abs(wx) / 18.0, 0, 1);
    const crownH = isBridge
      ? 16.5 - 1.2 * Math.cos(wx * 0.14) + (fbm3D(wx * 0.09, 0, wz * 0.09, 2, 61) - 0.5) * 2.8
      : 17.8 - 2.6 * (1.0 - spanT * spanT) + (fbm3D(wx * 0.09, 0, wz * 0.09, 2, 61) - 0.5) * 3.4;

    const archHalfThickZ = mix(4.2, 8.2, Math.pow(spanT, 1.3)) + strata * 0.65;
    const outerHalfX = 24.5;

    const dSpanBox = Math.max(
      Math.abs(wx) - outerHalfX,
      Math.abs(wz) - archHalfThickZ,
      y - crownH,
      -1.6 - y
    );

    // Flared asymmetric flanking karst buttresses
    const pierW = sdEllipsoidApprox(wx + 17.5, y - 5.2, wz - 0.8, 7.6, 12.5, 8.5);
    const pierE = sdEllipsoidApprox(wx - 17.8, y - 5.6, wz + 0.9, 7.8, 13.0, 8.8);
    let dOuter = smin(dSpanBox, pierW, 2.2);
    dOuter = smin(dOuter, pierE, 2.2);

    // Subtle limestone crag relief
    const relief = (fbm3D(x * 0.16 + sOff, y * 0.28, z * 0.16, 3, 73) - 0.5) * 1.35 + strata * 0.45;
    dOuter += relief;

    // Carved parabolic wave-cut sea-arch opening (wide vaulted throat + subtle tide-notch base)
    const openW = isBridge ? 11.8 : 11.2;
    const openH = isBridge ? 12.2 : 13.4;
    const archCenterX = isBridge ? -0.6 : 0.8;
    const dx = wx - archCenterX;
    const archCurveY = openH * (1.0 - Math.pow(clamp(Math.abs(dx) / openW, 0, 1.35), 2.15));
    const dArchY = y - archCurveY;
    const dSide = Math.abs(dx) - openW;
    // Also a smaller secondary tidal surge window in the thicker pier
    const surgeSide = sdCapsule(wx, y, wz, isBridge ? 14.5 : -14.8, 4.2, -10.0, isBridge ? 15.2 : -15.4, 4.8, 10.0, 2.4);

    let dVoid = smax(dSide, dArchY, 2.4);
    dVoid = smin(dVoid, surgeSide, 1.2);
    dVoid -= (fbm3D(x * 0.22 + sOff, y * 0.25, z * 0.22, 2, 83) - 0.5) * 1.1;

    return smax(dOuter, -dVoid, 1.25);
  }

  const voxelSize = 0.86;
  const sdf = evaluateSparseSdf(bounds, voxelSize, {
    positiveDisplacementBound: 1.8,
    negativeDisplacementBound: 1.8,
    fineDisplacementBound: 1.8,
    buildBrickContext() {
      return true;
    },
    evalMacro(wx, wy, wz) {
      return evalArchSdf(wx, wy, wz);
    },
    evalFine(wx, wy, wz) {
      return evalArchSdf(wx, wy, wz);
    }
  });

  const rawDc = extractDualContourMesh(sdf, { qefRegularization: 0.04 });
  const cleaned = removeFloatingSpeckles(rawDc.positions, rawDc.indices, rawDc.crease, 10);
  const smoothedPos = taubinSmoothCreasePreserving(cleaned.positions, cleaned.indices, cleaned.crease, 2);

  const mesh = buildGameReadyAttributes(smoothedPos, cleaned.indices, sdf, {
    creaseAngleDeg: 42,
    uvScale: 0.24,
    evalMaterial: (px, py, pz, nx, ny, nz, ao, cav, edg, outMat) => {
      const strata = Math.sin(py * 0.92 + fbm3D(px * 0.1, 0, pz * 0.1, 2, 91) * 2.4) * 0.5 + 0.5;
      const r = mix(0.44, 0.72, strata * 0.65);
      const g = mix(0.46, 0.70, strata * 0.60);
      const b = mix(0.47, 0.64, strata * 0.50);
      const shade = (0.74 + 0.26 * ao) * (1.0 - 0.24 * cav) + 0.07 * edg;
      outMat.r = clamp(r * shade, 0.06, 1.0);
      outMat.g = clamp(g * shade, 0.06, 1.0);
      outMat.b = clamp(b * shade, 0.06, 1.0);
      outMat.roughness = 0.78;
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
