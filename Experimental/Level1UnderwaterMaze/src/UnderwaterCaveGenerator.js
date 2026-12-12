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
 * Generates 5 genuinely distinct ~100m Pure-SDF Underwater Karst Cave Systems:
 * 1. 'cathedral' : Grand sinuous phreatic cathedral tunnel + vaulted ribs + twin skylights
 * 2. 'forked'    : Bifurcated double-tunnel splitting around an ~8m central karst rock pillar
 * 3. 'cenote'    : Massive circular sunken cenote rotunda with 15m open sky-well & central altar spire
 * 4. 'labyrinth' : Sharp zig-zag canyon squeeze + twin side surge grottoes + stepped shelves
 * 5. 'columnar'  : Wide hypostyle pillared underwater hall with 4 staggered load-bearing karst columns
 */
export function buildUnderwaterCaveSystemGeometry(variant = 'cathedral', seed = 4107) {
  const sOff = (seed % 97) * 1.37;
  const isForked = variant === 'forked';
  const isCenote = variant === 'cenote';
  const isLabyrinth = variant === 'labyrinth';
  const isColumnar = variant === 'columnar';

  const wideHalfX = (isForked || isCenote || isColumnar) ? 34 : (isLabyrinth ? 31 : 27);
  const bounds = {
    minX: -wideHalfX,
    maxX: wideHalfX,
    minY: -3.2,
    maxY: 36,
    minZ: -52,
    maxZ: 52
  };

  let mainPath;
  if (isForked) {
    mainPath = [
      { x: 0.0,   y: 5.5, z: 55,  rx: 10.4, ry: 7.4 },
      { x: -3.8,  y: 6.2, z: 32,  rx: 8.2,  ry: 6.8 },
      { x: -11.4, y: 7.4, z: 10,  rx: 6.8,  ry: 7.6 },
      { x: -10.8, y: 7.6, z: -12, rx: 6.8,  ry: 7.6 },
      { x: -2.2,  y: 6.4, z: -34, rx: 8.2,  ry: 6.8 },
      { x: 0.0,   y: 5.5, z: -55, rx: 10.4, ry: 7.4 }
    ];
  } else if (isCenote) {
    mainPath = [
      { x: 0.0,  y: 5.5, z: 55,  rx: 9.8,  ry: 6.8 },
      { x: 2.0,  y: 6.5, z: 30,  rx: 10.5, ry: 7.4 },
      { x: 0.0,  y: 10.5, z: 0,  rx: 19.5, ry: 13.5 },
      { x: -2.0, y: 6.5, z: -30, rx: 10.5, ry: 7.4 },
      { x: 0.0,  y: 5.5, z: -55, rx: 9.8,  ry: 6.8 }
    ];
  } else if (isLabyrinth) {
    mainPath = [
      { x: 0.0,   y: 5.2, z: 55,  rx: 9.8, ry: 6.6 },
      { x: -10.5, y: 5.6, z: 26,  rx: 8.4, ry: 6.2 },
      { x: 10.8,  y: 6.2, z: 2,   rx: 8.8, ry: 6.4 },
      { x: -9.8,  y: 5.8, z: -24, rx: 8.4, ry: 6.2 },
      { x: 0.0,   y: 5.2, z: -55, rx: 9.8, ry: 6.6 }
    ];
  } else if (isColumnar) {
    mainPath = [
      { x: 0.0, y: 5.6, z: 55,  rx: 10.8, ry: 7.4 },
      { x: 0.0, y: 7.2, z: 26,  rx: 17.5, ry: 9.4 },
      { x: 0.0, y: 8.0, z: 0,   rx: 19.5, ry: 10.2 },
      { x: 0.0, y: 7.2, z: -26, rx: 17.5, ry: 9.4 },
      { x: 0.0, y: 5.6, z: -55, rx: 10.8, ry: 7.4 }
    ];
  } else {
    mainPath = [
      { x: 0.0,  y: 5.5, z: 55,  rx: 10.8, ry: 7.6 },
      { x: -4.0, y: 6.4, z: 26,  rx: 9.5,  ry: 7.2 },
      { x: 2.0,  y: 8.4, z: 2,   rx: 12.2, ry: 10.0 },
      { x: 5.2,  y: 6.8, z: -24, rx: 9.4,  ry: 7.0 },
      { x: 0.0,  y: 5.5, z: -55, rx: 10.8, ry: 7.6 }
    ];
  }

  const branchPath = isForked
    ? [
        { x: 1.5,   y: 6.0, z: 32,  rx: 7.4, ry: 6.4 },
        { x: 11.4,  y: 7.2, z: 10,  rx: 6.8, ry: 7.2 },
        { x: 11.0,  y: 7.4, z: -12, rx: 6.8, ry: 7.2 },
        { x: 1.5,   y: 6.2, z: -34, rx: 7.4, ry: 6.4 }
      ]
    : null;

  const skylights = isCenote
    ? [
        { ax: 0.0, ay: 10.0, az: 0.0, bx: 0.5, by: 38.0, bz: -1.0, r: 9.2 }
      ]
    : isForked
      ? [
          { ax: -9.5, ay: 7.2, az: 6.0, bx: -11.0, by: 36.0, bz: 4.0, r: 4.2 },
          { ax: 9.5,  ay: 7.2, az: -6.0, bx: 11.5, by: 36.0, bz: -8.0, r: 4.4 }
        ]
      : isColumnar
        ? [
            { ax: -7.5, ay: 8.0, az: 10.0, bx: -8.5, by: 36.0, bz: 8.0, r: 4.6 },
            { ax: 7.5,  ay: 8.0, az: -12.0, bx: 8.5, by: 36.0, bz: -14.0, r: 4.6 }
          ]
        : isLabyrinth
          ? [
              { ax: 9.5, ay: 6.5, az: 2.0, bx: 11.0, by: 36.0, bz: 0.0, r: 4.4 }
            ]
          : [
              { ax: -1.5, ay: 7.2, az: 14.0, bx: -4.0, by: 36.0, bz: 10.0, r: 4.5 },
              { ax: 3.5, ay: 7.6, az: -12.0, bx: 6.5, by: 36.0, bz: -16.0, r: 5.0 }
            ];

  const sideWindows = isLabyrinth
    ? [
        { ax: -10.5, ay: 5.5, az: 26.0, bx: -34.0, by: 6.5, bz: 28.0, r: 4.8 },
        { ax: 10.8,  ay: 5.8, az: 2.0,  bx: 34.0,  by: 6.8, bz: 4.0,  r: 5.2 },
        { ax: -9.8,  ay: 5.5, az: -24.0, bx: -34.0, by: 6.5, bz: -24.0, r: 4.8 }
      ]
    : [
        { ax: (isForked || isColumnar) ? 12.0 : 4.0, ay: 5.8, az: 16.0, bx: wideHalfX + 4, by: 6.8, bz: 20.0, r: 5.0 },
        { ax: (isForked || isColumnar) ? -12.0 : -4.0, ay: 5.8, az: -16.0, bx: -wideHalfX - 4, by: 7.0, bz: -20.0, r: 5.0 }
      ];

  // Staggered internal karst pillars for `columnar` hall, or central underwater altar rock for `cenote`
  const internalColumns = isColumnar
    ? [
        { x: -6.8, z: 16.0, r: 2.8 },
        { x: 6.8,  z: 4.0,  r: 3.0 },
        { x: -6.6, z: -10.0, r: 2.8 },
        { x: 6.6,  z: -22.0, r: 2.7 }
      ]
    : [];

  function evalCaveOuterMassif(x, y, z) {
    const warpX = (fbm3D(x * 0.045 + sOff, y * 0.05, z * 0.045, 3, 11) - 0.5) * 5.8;
    const warpZ = (fbm3D(x * 0.045 - sOff, y * 0.05, z * 0.045 + 9.2, 3, 23) - 0.5) * 5.8;
    const wx = x + warpX;
    const wz = z + warpZ;

    const heightT = clamp(y / 28.0, 0, 1);
    const strataStep = Math.sin(y * 0.68 + fbm3D(wx * 0.07, 0, wz * 0.07, 2, 31) * 3.2) * 0.85;
    const ridgeCrest = (fbm3D(wx * 0.05, wz * 0.04, sOff, 3, 41) - 0.5) * 7.5;

    const baseHalfW = (isForked || isColumnar || isCenote) ? 30.5 : (isLabyrinth ? 28.0 : 24.5);
    const halfW = mix(baseHalfW, 15.0, Math.pow(heightT, 1.15)) + strataStep;
    const halfL = mix(49.5, 38.0, heightT * 0.7);
    const roofH = Math.min(28.0, 25.5 + ridgeCrest * 0.7 - Math.abs(wx) * 0.20 - Math.max(Math.abs(wz) - 34.0, 0.0) * 0.35);

    const dx = Math.abs(wx) - halfW;
    const dz = Math.abs(wz) - halfL;
    const dy = y - roofH;

    const boxD = Math.max(dx, dz, dy) + 0.12 * Math.min(Math.max(dx, dz), 0);
    const baseD = -2.2 - y;
    let dOuter = smax(boxD, baseD, 1.6);

    const ribOff = (isForked || isColumnar || isCenote) ? 20.5 : 15.0;
    const rib1 = sdEllipsoidApprox(wx + ribOff, y - 4.5, wz - 12.0, 11.5, 12.5, 18.0);
    const rib2 = sdEllipsoidApprox(wx - ribOff, y - 5.0, wz + 10.0, 11.5, 13.0, 19.0);
    dOuter = smin(dOuter, rib1, 3.2);
    dOuter = smin(dOuter, rib2, 3.2);

    const rockRelief = (fbm3D(x * 0.11 + sOff, y * 0.22, z * 0.11, 3, 53) - 0.5) * 2.0;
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

    // Phreatic solution scallops + vaulted ceiling ribs
    const wallMask = smoothstep(0.5, 3.2, y);
    const scallop = Math.abs(Math.sin(x * 0.28 + z * 0.22 + sOff) * Math.cos(z * 0.26 - y * 0.19)) * 1.35;
    const strataRib = Math.sin(y * 0.85 + fbm3D(x * 0.1, 0, z * 0.1, 2, 67) * 2.5) * 0.50;
    dVoid -= (scallop * 0.65 + strataRib * 0.45) * wallMask;

    // Subtract solid rock structures INSIDE the cave void (central cenote altar OR columnar pillars!)
    if (isCenote) {
      const altar = sdEllipsoidApprox(x - 0.8, y - 1.2, z + 1.0, 5.2, 4.4, 4.8);
      const spire = sdCapsule(x, y, z, 0.8, 0.0, -1.0, 1.4, 7.6, -1.4, 2.2);
      const rockFeature = smin(altar, spire, 1.2);
      dVoid = smax(dVoid, -rockFeature, 1.0);
    }
    for (let i = 0; i < internalColumns.length; i++) {
      const col = internalColumns[i];
      const dCol = sdCapsule(x, y, z, col.x, -1.0, col.z, col.x + Math.sin(i) * 0.8, 28.0, col.z, col.r);
      const colRelief = (fbm3D(x * 0.18 + i, y * 0.32, z * 0.18, 2, 71) - 0.5) * 0.85;
      dVoid = smax(dVoid, -(dCol + colRelief), 1.4);
    }

    const floorCap = 0.05 - y;
    dVoid = Math.max(dVoid, floorCap);
    return dVoid;
  }

  function evalCaveSdf(x, y, z) {
    const outer = evalCaveOuterMassif(x, y, z);
    const voids = evalCaveVoids(x, y, z);
    return smax(outer, -voids, 1.35);
  }

  const voxelSize = 1.54;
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

  const rawDc = extractDualContourMesh(sdf, { qefRegularization: 0.04 });
  const cleaned = removeFloatingSpeckles(rawDc.positions, rawDc.indices, rawDc.crease, 24);
  const smoothedPos = taubinSmoothCreasePreserving(cleaned.positions, cleaned.indices, cleaned.crease, 1);

  const mesh = buildGameReadyAttributes(smoothedPos, cleaned.indices, sdf, {
    creaseAngleDeg: 44,
    uvScale: 0.2,
    evalMaterial: (px, py, pz, nx, ny, nz, ao, cav, edg, outMat) => {
      const strata = Math.sin(py * 0.55 + fbm3D(px * 0.08, 0, pz * 0.08, 2, 79) * 3.0) * 0.5 + 0.5;
      const depthDark = smoothstep(2.0, 22.0, py);
      const toneShift = isColumnar ? 0.86 : (isCenote ? 1.04 : 0.96);
      const r = mix(0.40, 0.70, strata * 0.5 + depthDark * 0.45) * toneShift;
      const g = mix(0.43, 0.69, strata * 0.45 + depthDark * 0.45) * toneShift;
      const b = mix(0.46, 0.64, strata * 0.35 + depthDark * 0.40) * toneShift;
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
 * Generates a thick, structurally solid Pure-SDF Marine Sea Arch (`~14k-17k` tris)
 * with 8+ meters of solid limestone lintel above the throat (zero spiderwebs/holes!),
 * horizontal bedding steps, flared reef buttresses, and grounded canyon-wall piers.
 */
export function buildMarineSeaArchGeometry(variant = 'flying_buttress', seed = 4107) {
  const sOff = (seed % 89) * 1.73;
  const isBridge = variant === 'natural_bridge';

  const bounds = {
    minX: -28, maxX: 28,
    minY: -2.5, maxY: 26,
    minZ: -13, maxZ: 13
  };

  function evalArchSdf(x, y, z) {
    const warpX = (fbm3D(x * 0.07 + sOff, y * 0.08, z * 0.07, 2, 17) - 0.5) * 2.0;
    const warpZ = (fbm3D(x * 0.07 - sOff, y * 0.08, z * 0.07 + 7.1, 2, 29) - 0.5) * 1.8;
    const wx = x + warpX;
    const wz = z + warpZ;

    const strata = Math.sin(y * 0.95 + fbm3D(wx * 0.11, 0, wz * 0.11, 2, 43) * 1.8) * 0.35;

    const spanT = clamp(Math.abs(wx) / 18.0, 0, 1);
    // Thick, continuous 8+ meter stone crown lintel over the arch throat (zero spiderweb thinning!)
    const crownH = isBridge
      ? 20.5 + 1.2 * spanT + (fbm3D(wx * 0.08, 0, wz * 0.08, 2, 61) - 0.5) * 1.6
      : 21.8 - 1.6 * (1.0 - spanT * spanT) + (fbm3D(wx * 0.08, 0, wz * 0.08, 2, 61) - 0.5) * 2.0;

    const archHalfThickZ = mix(5.8, 9.5, Math.pow(spanT, 1.2)) + strata * 0.45;
    const outerHalfX = 25.0;

    const dSpanBox = Math.max(
      Math.abs(wx) - outerHalfX,
      Math.abs(wz) - archHalfThickZ,
      y - crownH,
      -1.8 - y
    );

    const pierW = sdEllipsoidApprox(wx + 18.0, y - 5.5, wz - 0.6, 8.2, 13.5, 9.2);
    const pierE = sdEllipsoidApprox(wx - 18.0, y - 5.8, wz + 0.8, 8.4, 14.0, 9.4);
    let dOuter = smin(dSpanBox, pierW, 2.4);
    dOuter = smin(dOuter, pierE, 2.4);

    // Subtle limestone crag relief (kept well below lintel thickness)
    const relief = (fbm3D(x * 0.14 + sOff, y * 0.24, z * 0.14, 2, 73) - 0.5) * 0.68 + strata * 0.35;
    dOuter += relief;

    // Clean vaulted arch opening capped at 12.2m so crown stays ~8m solid rock
    const openW = isBridge ? 11.0 : 10.6;
    const openH = isBridge ? 11.4 : 12.2;
    const archCenterX = isBridge ? -0.5 : 0.6;
    const dx = wx - archCenterX;
    const archCurveY = openH * (1.0 - Math.pow(clamp(Math.abs(dx) / openW, 0, 1.35), 2.15));
    const dArchY = y - archCurveY;
    const dSide = Math.abs(dx) - openW;

    const dVoid = smax(dSide, dArchY, 2.2);
    return smax(dOuter, -dVoid, 1.2);
  }

  const voxelSize = 0.78;
  const sdf = evaluateSparseSdf(bounds, voxelSize, {
    positiveDisplacementBound: 1.6,
    negativeDisplacementBound: 1.6,
    fineDisplacementBound: 1.6,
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

  const rawDc = extractDualContourMesh(sdf, { qefRegularization: 0.035 });
  const cleaned = removeFloatingSpeckles(rawDc.positions, rawDc.indices, rawDc.crease, 45);
  const smoothedPos = taubinSmoothCreasePreserving(cleaned.positions, cleaned.indices, cleaned.crease, 1);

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
