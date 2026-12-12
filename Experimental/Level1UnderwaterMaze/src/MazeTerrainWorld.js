import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { clamp, mix, smoothstep, createRng, fbm3D, ridged3D } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import { buildUnderwaterRockLibraryAsync } from './UnderwaterRockLibrary.js?v=13';
import {
  createFlatSeabedMaterial,
  createRock2FlatMaterial
} from './UnderwaterShaders.js?v=13';

function distToSeg2D(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 <= 1e-6) return { dist: Math.hypot(x - ax, z - az), t: 0 };
  const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
  return { dist: Math.hypot(x - (ax + dx * t), z - (az + dz * t)), t };
}

const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Level 1 Inverted Underwater Maze World (v9):
 * - ~3,480 m x ~640 m meandering karst labyrinth with 5 Split-Level Forks & 2D minimap export.
 * - Full Rock Formation 2.0 suite: curved spline canyon cliffs, overhang escarpments, terraced mesas,
 *   promontory prows, tilted hogbacks, karst spires, basalt colonnades, hoodoo clusters, pedestal stacks,
 *   megalith boulders, mixed boulder ridges, smooth marine cobbles, and talus fans.
 * - 2 thick Pure-SDF Marine Sea Arches (zero spiderwebs) & 5 Distinct ~100m Cave Systems:
 *   (`cathedral`, `forked`, `cenote`, `labyrinth`, `columnar`).
 */
export async function buildMazeTerrainWorldAsync(sharedUniforms, config = {}, onProgress = null) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.0), 0.35, 1.6);
  const widthMult = clamp(Number(config.widthMult ?? 1.0), 0.7, 1.6);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 23.0), 14.0, 34.0);
  const rng = createRng(seed).float;

  const rockLib = await buildUnderwaterRockLibraryAsync(seed, onProgress);
  if (onProgress) onProgress('Building 3.5 km Cliff Walls, Boulder Fields & 5 Cave Systems...', 0.90);
  await yieldFrame();

  const group = new THREE.Group();

  const halfLen = Math.round(1800 * lengthMult);
  const halfW = Math.round(320 * widthMult);
  const startZ = halfLen - 60;
  const endZ = -halfLen + 60;
  const spanZ = startZ - endZ;

  // =========================================================================
  // 1. MEANDERING S-BEND SPINE + 5 MAJOR SPLIT-LEVEL FORKS
  // =========================================================================
  const numSections = Math.max(20, Math.round(32 * lengthMult));
  const lanes = [];
  const caveSegments = [];
  const archSegments = [];
  const forkHeadlands = [];
  const islandTargets = [];
  const wallColliders = [];

  const waypoints = [];
  for (let s = 0; s <= numSections; s++) {
    const t = s / numSections;
    const z = startZ - t * spanZ;
    const macroBend = Math.sin(t * Math.PI * 3.5 + seed * 0.11) * (halfW * 0.44);
    const twistHarmonic = Math.cos(t * Math.PI * 8.2 + seed * 0.37) * (halfW * 0.24);
    const jitter = s === 0 || s === numSections ? 0 : (rng() - 0.5) * 42.0;
    const x = s === 0 ? 0 : clamp(macroBend + twistHarmonic + jitter, -halfW * 0.68, halfW * 0.68);
    const y = 0.4 + Math.sin(t * Math.PI * 5.0 + 0.4) * 2.2;
    waypoints.push({ x, z, y });
  }

  const splitStarts = [3, 9, 15, 21, 27].filter((i) => i + 3 < numSections);
  const splitOwned = new Set();
  for (const st of splitStarts) {
    splitOwned.add(st);
    splitOwned.add(st + 1);
    splitOwned.add(st + 2);
  }

  // Entrance staging apron so both Vehicle (z+10) and Preset 1 camera (z+28) sit inside the canyon
  lanes.push({
    ax: waypoints[0].x,
    az: waypoints[0].z + 58.0,
    ay: waypoints[0].y,
    bx: waypoints[0].x,
    bz: waypoints[0].z,
    by: waypoints[0].y,
    radius: corridorWidth * 0.72
  });

  for (let s = 0; s < numSections; s++) {
    if (splitOwned.has(s)) continue;
    const a = waypoints[s];
    const b = waypoints[s + 1];

    const midZ = (a.z + b.z) * 0.5;
    const perpBend = s === 0 ? 6.0 : Math.sin(s * 1.9 + seed * 0.2) * 22.0;
    const mid = {
      x: clamp((a.x + b.x) * 0.5 + perpBend, -halfW * 0.72, halfW * 0.72),
      z: midZ,
      y: (a.y + b.y) * 0.5
    };

    lanes.push({ ax: a.x, az: a.z, ay: a.y, bx: mid.x, bz: mid.z, by: mid.y, radius: corridorWidth * 0.66 });
    lanes.push({ ax: mid.x, az: mid.z, ay: mid.y, bx: b.x, bz: b.z, by: b.y, radius: corridorWidth * 0.66 });

    if (s === 0) {
      archSegments.push({ a: mid, b });
    } else if (s % 4 === 1) {
      archSegments.push({ a, b: mid });
    }
    if (s === 1 || (s >= 6 && s % 4 === 2)) {
      caveSegments.push({ a: mid, b });
    }
  }

  for (let fi = 0; fi < splitStarts.length; fi++) {
    const st = splitStarts[fi];
    const jStart = waypoints[st];
    const jEnd = waypoints[st + 3];
    const dirSign = fi % 2 === 0 ? 1 : -1;

    const spreadA = dirSign * (96 + rng() * 52);
    const spreadB = -dirSign * (96 + rng() * 52);

    const a1 = {
      x: clamp(waypoints[st + 1].x + spreadA * 0.85, -halfW * 0.80, halfW * 0.80),
      z: waypoints[st + 1].z,
      y: waypoints[st + 1].y + 1.0
    };
    const a2 = {
      x: clamp(waypoints[st + 2].x + spreadA, -halfW * 0.80, halfW * 0.80),
      z: waypoints[st + 2].z,
      y: waypoints[st + 2].y - 0.5
    };

    const b1 = {
      x: clamp(waypoints[st + 1].x + spreadB * 0.85, -halfW * 0.80, halfW * 0.80),
      z: waypoints[st + 1].z,
      y: waypoints[st + 1].y - 0.4
    };
    const b2 = {
      x: clamp(waypoints[st + 2].x + spreadB, -halfW * 0.80, halfW * 0.80),
      z: waypoints[st + 2].z,
      y: waypoints[st + 2].y + 0.6
    };

    lanes.push({ ax: jStart.x, az: jStart.z, ay: jStart.y, bx: a1.x, bz: a1.z, by: a1.y, radius: corridorWidth * 0.64 });
    lanes.push({ ax: a1.x, az: a1.z, ay: a1.y, bx: a2.x, bz: a2.z, by: a2.y, radius: corridorWidth * 0.64 });
    lanes.push({ ax: a2.x, az: a2.z, ay: a2.y, bx: jEnd.x, bz: jEnd.z, by: jEnd.y, radius: corridorWidth * 0.64 });
    archSegments.push({ a: a1, b: a2 });

    lanes.push({ ax: jStart.x, az: jStart.z, ay: jStart.y, bx: b1.x, bz: b1.z, by: b1.y, radius: corridorWidth * 0.58 });
    lanes.push({ ax: b1.x, az: b1.z, ay: b1.y, bx: b2.x, bz: b2.z, by: b2.y, radius: corridorWidth * 0.58 });
    lanes.push({ ax: b2.x, az: b2.z, ay: b2.y, bx: jEnd.x, bz: jEnd.z, by: jEnd.y, radius: corridorWidth * 0.58 });
    caveSegments.push({ a: b1, b: b2 });

    if (fi % 2 === 0) {
      lanes.push({ ax: a1.x, az: a1.z, ay: a1.y, bx: b2.x, bz: b2.z, by: b2.y, radius: corridorWidth * 0.48 });
    }

    forkHeadlands.push({
      x: (a1.x + b1.x) * 0.5,
      z: jStart.z - 55.0,
      yaw: Math.atan2(jEnd.x - jStart.x, jEnd.z - jStart.z)
    });

    for (const frac of [0.28, 0.50, 0.72]) {
      const ix = (a1.x + b1.x) * 0.5 * (1 - frac) + (a2.x + b2.x) * 0.5 * frac;
      const iz = jStart.z + (jEnd.z - jStart.z) * frac;
      islandTargets.push({ x: ix, z: iz, scale: 2.2 + rng() * 1.1 });
    }
  }

  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  const caveTypes = [
    { key: 'caveCathedral', variant: 'cathedral', label: 'Cathedral' },
    { key: 'caveForked',    variant: 'forked',    label: 'Forked' },
    { key: 'caveCenote',    variant: 'cenote',    label: 'Cenote' },
    { key: 'caveLabyrinth', variant: 'labyrinth', label: 'Labyrinth' },
    { key: 'caveColumnar',  variant: 'columnar',  label: 'Columnar' }
  ];

  // Order caves along maze so Preset 2..5 sample distinct types early on!
  const caveMeta = caveSegments.map((seg, ci) => {
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const segLen = Math.hypot(dirX, dirZ) || 1;
    const ct = caveTypes[ci % caveTypes.length];
    return {
      cx: (seg.a.x + seg.b.x) * 0.5,
      cz: (seg.a.z + seg.b.z) * 0.5,
      floorY: (seg.a.y + seg.b.y) * 0.5,
      fwdX: dirX / segLen,
      fwdZ: dirZ / segLen,
      yaw: Math.atan2(dirX, dirZ),
      key: ct.key,
      variant: ct.variant,
      label: ct.label
    };
  });

  // =========================================================================
  // 2. SCULPTED TERRACED KARST CANYON SEABED (STEPPED STRATA + RIDGED WALLS)
  // =========================================================================
  const gridW = (halfW + 70) * 2;
  const gridL = (halfLen + 80) * 2;
  const gNx = 240;
  const gNz = 720;
  const heightGrid = new Float32Array(gNx * gNz);
  const corridorGrid = new Float32Array(gNx * gNz);

  for (let iz = 0; iz < gNz; iz++) {
    const wz = (iz / (gNz - 1) - 0.5) * gridL;
    for (let ix = 0; ix < gNx; ix++) {
      const wx = (ix / (gNx - 1) - 0.5) * gridW;

      let bestCorridor = 1e6;
      let laneFloorY = 0.4;
      for (let li = 0; li < lanes.length; li++) {
        const ln = lanes[li];
        const seg = distToSeg2D(wx, wz, ln.ax, ln.az, ln.bx, ln.bz);
        const signedD = seg.dist - ln.radius;
        if (signedD < bestCorridor) {
          bestCorridor = signedD;
          laneFloorY = ln.ay + (ln.by - ln.ay) * seg.t;
        }
      }

      const floorRipple = (fbm3D(wx * 0.036, 0.0, wz * 0.036, 2, 13) - 0.5) * 1.1;
      // Crisper canyon drop-off + geological stepped horizontal strata shelves (04 CLIFFS / 08 CANYONS)
      const canyonSlope = smoothstep(-0.8, 16.5, bestCorridor);
      const ridgeNoise = ridged3D(wx * 0.017, 0.0, wz * 0.017, 3, seed % 99);
      const wallHeight = 20.5 + 12.5 * ridgeNoise;
      const rawWall = smoothstep(0.08, 0.94, canyonSlope) * wallHeight;
      const benchH = 3.6;
      const benchFrac = (rawWall / benchH) - Math.floor(rawWall / benchH);
      const terracedWall = (Math.floor(rawWall / benchH) + smoothstep(0.18, 0.78, benchFrac)) * benchH;
      const wallFinal = mix(rawWall, terracedWall, 0.58 * canyonSlope);
      const rimLift = smoothstep(halfW * 0.80, halfW + 35.0, Math.abs(wx)) * 18.0;

      let y = laneFloorY + floorRipple * (0.32 + 0.68 * canyonSlope) + wallFinal + rimLift;

      // Recess terrain cleanly beneath all 5 cave systems so floor stays solid stone
      for (let ci = 0; ci < caveMeta.length; ci++) {
        const cm = caveMeta[ci];
        const dx = wx - cm.cx;
        const dz = wz - cm.cz;
        const along = dx * cm.fwdX + dz * cm.fwdZ;
        const across = Math.abs(-dx * cm.fwdZ + dz * cm.fwdX);
        const hw = (cm.variant === 'forked' || cm.variant === 'cenote' || cm.variant === 'columnar') ? 22.0 : 18.0;
        if (Math.abs(along) < 56.0 && across < hw) {
          const caveMask = (1.0 - smoothstep(42.0, 56.0, Math.abs(along))) * (1.0 - smoothstep(hw - 6.0, hw, across));
          y = mix(y, cm.floorY - 1.85, caveMask);
        }
      }

      const idx = iz * gNx + ix;
      heightGrid[idx] = y;
      corridorGrid[idx] = bestCorridor;
    }
  }

  function sampleGrid(grid, x, z) {
    const fx = clamp((x / gridW + 0.5) * (gNx - 1), 0, gNx - 1.001);
    const fz = clamp((z / gridL + 0.5) * (gNz - 1), 0, gNz - 1.001);
    const ix = fx | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const tz = fz - iz;
    const i00 = iz * gNx + ix;
    const i10 = i00 + 1;
    const i01 = i00 + gNx;
    const i11 = i01 + 1;
    return (
      (grid[i00] * (1 - tx) + grid[i10] * tx) * (1 - tz) +
      (grid[i01] * (1 - tx) + grid[i11] * tx) * tz
    );
  }

  function surfaceHeight(x, z) {
    return sampleGrid(heightGrid, x, z);
  }

  function surfaceAt(x, z) {
    return surfaceHeight(x, z);
  }

  const segX = 240;
  const segZ = 760;
  const terrainGeo = new THREE.PlaneGeometry(gridW, gridL, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const aAO = new Float32Array(tPos.count);
  const aTrack = new Float32Array(tPos.count);

  for (let i = 0; i < tPos.count; i++) {
    const wx = tPos.getX(i);
    const wz = tPos.getZ(i);
    const wy = surfaceHeight(wx, wz);
    tPos.setY(i, wy);
    const dCor = sampleGrid(corridorGrid, wx, wz);
    aTrack[i] = 1.0 - smoothstep(-5.5, 4.5, dCor);
    aAO[i] = clamp(0.42 + 0.58 * (1.0 - smoothstep(0.0, 26.0, dCor)), 0.16, 1.0);
  }
  terrainGeo.setAttribute('aAO', new THREE.BufferAttribute(aAO, 1));
  terrainGeo.setAttribute('aTrackMask', new THREE.BufferAttribute(aTrack, 1));
  terrainGeo.computeVertexNormals();

  const terrainMat = createFlatSeabedMaterial(sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // =========================================================================
  // 3. COMPLETE ROCK 2.0 CLIFFS, BOULDERS, ARCHES & 5 DISTINCT CAVE SYSTEMS
  // =========================================================================
  const rockMat = createRock2FlatMaterial(sharedUniforms);
  const buckets = {
    canyonCliffWallA: [],
    canyonCliffWallB: [],
    mesaTerraceCliff: [],
    promontoryProwCliff: [],
    fracturedLedgeWall: [],
    tiltedMarineHogbackA: [],
    karstSpireCluster: [],
    marineBasaltTerrace: [],
    angularReefCrag: [],
    megalithBoulder: [],
    variedBoulderField: [],
    brokenSlabCluster: [],
    reefTalusCluster: [],
    sculptedSeaArchA: [],
    sculptedSeaArchB: [],
    caveCathedral: [],
    caveForked: [],
    caveCenote: [],
    caveLabyrinth: [],
    caveColumnar: []
  };

  const placedMeso = [];
  function canPlaceMeso(x, z, minSpacing) {
    for (let i = 0; i < placedMeso.length; i++) {
      const p = placedMeso[i];
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < (minSpacing + p.r) * (minSpacing + p.r)) return false;
    }
    return true;
  }

  function nearAnyCave(x, z, pad = 34.0) {
    for (let i = 0; i < caveMeta.length; i++) {
      const cm = caveMeta[i];
      const dx = x - cm.cx;
      const dz = z - cm.cz;
      const along = Math.abs(dx * cm.fwdX + dz * cm.fwdZ);
      const across = Math.abs(-dx * cm.fwdZ + dz * cm.fwdX);
      if (along < 58.0 && across < pad) return true;
    }
    return false;
  }

  function pushInstance(key, x, y, z, yaw, sx, sy, sz, pitch = 0, roll = 0) {
    buckets[key].push({ pos: [x, y, z], rot: [pitch, yaw, roll], scale: [sx, sy, sz] });
  }

  // TIER 1: 5 Distinct ~100m Pure-SDF Karst Cave Systems
  const caveConfigs = [];
  for (let ci = 0; ci < caveMeta.length; ci++) {
    const cm = caveMeta[ci];
    pushInstance(cm.key, cm.cx, cm.floorY, cm.cz, cm.yaw, 1.0, 1.0, 1.0);

    const rightX = -cm.fwdZ;
    const rightZ = cm.fwdX;
    const wallSideX = (cm.variant === 'forked' || cm.variant === 'columnar' || cm.variant === 'cenote') ? 19.0 : 14.0;
    for (const side of [-1, 1]) {
      for (let zOff = -36; zOff <= 36; zOff += 14) {
        wallColliders.push({
          x: cm.cx + rightX * (side * wallSideX) + cm.fwdX * zOff,
          z: cm.cz + rightZ * (side * wallSideX) + cm.fwdZ * zOff,
          radius: 4.8
        });
      }
    }

    caveConfigs.push({
      cx: cm.cx,
      cz: cm.cz,
      floorY: cm.floorY,
      fwdX: cm.fwdX,
      fwdZ: cm.fwdZ,
      yaw: cm.yaw,
      variant: cm.variant,
      label: cm.label
    });
  }

  // TIER 2A: Thick Solid Pure-SDF Marine Sea Arches (~54m wide, zero spiderwebs)
  const archConfigs = [];
  for (let ai = 0; ai < archSegments.length; ai++) {
    const seg = archSegments[ai];
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const cx = (seg.a.x + seg.b.x) * 0.5;
    const cz = (seg.a.z + seg.b.z) * 0.5;
    if (nearAnyCave(cx, cz, 28.0)) continue;

    const floorY = (seg.a.y + seg.b.y) * 0.5;
    const yaw = Math.atan2(dirX, dirZ) + (rng() - 0.5) * 0.14;
    const sc = 1.05 + rng() * 0.16;
    const key = ai % 2 === 0 ? 'sculptedSeaArchA' : 'sculptedSeaArchB';
    pushInstance(key, cx, floorY - 0.6, cz, yaw, sc, sc, sc);
    placedMeso.push({ x: cx, z: cz, r: 16.0 });

    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      wallColliders.push({
        x: cx + rightX * (side * sc * 15.5),
        z: cz + rightZ * (side * sc * 15.5),
        radius: sc * 4.5
      });
    }

    archConfigs.push({ cx, cz, floorY, yaw, scale: sc });
  }

  // TIER 2B: Proper Towering Canyon Cliff Walls lining BOTH canyon walls
  const cliffKeys = ['canyonCliffWallA', 'canyonCliffWallB', 'mesaTerraceCliff', 'promontoryProwCliff', 'fracturedLedgeWall'];
  const featureKeys = [
    'tiltedMarineHogbackA',
    'karstSpireCluster',
    'marineBasaltTerrace',
    'angularReefCrag'
  ];

  for (let li = 0; li < lanes.length; li++) {
    const ln = lanes[li];
    const dx = ln.bx - ln.ax;
    const dz = ln.bz - ln.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const laneYaw = Math.atan2(dx, dz);

    // 1. Primary Canyon Cliff Walls hugging canyon edges cleanly
    const cliffSteps = Math.max(1, Math.floor(len / 24));
    for (let k = 0; k < cliffSteps; k++) {
      const t = clamp((k + 0.35 + rng() * 0.30) / cliffSteps, 0.08, 0.92);
      for (const side of [-1, 1]) {
        if (rng() < 0.14) continue;
        const off = side * (ln.radius + 7.0 + rng() * 7.5);
        const wx = ln.ax + dx * t + nx * off;
        const wz = ln.az + dz * t + nz * off;
        if (nearAnyCave(wx, wz, 28.0)) continue;

        const dCor = sampleGrid(corridorGrid, wx, wz);
        if (dCor > 2.4 && canPlaceMeso(wx, wz, 10.0)) {
          const laneY = ln.ay + (ln.by - ln.ay) * t;
          const surfY = surfaceHeight(wx, wz);
          const surfInner = surfaceHeight(wx - nx * side * 6.5, wz - nz * side * 6.5);
          const wy = Math.min(surfY, surfInner, laneY) - 4.2;

          // Mix proper canyon cliffs (68%) with geological stacks/basalt/hogbacks/crags (32%)
          const useCliff = ((li + k + (side > 0 ? 1 : 0)) % 3) !== 2;
          const key = useCliff
            ? cliffKeys[(li * 2 + k + (side > 0 ? 1 : 0)) % cliffKeys.length]
            : featureKeys[(li + k * 2 + (side > 0 ? 2 : 0)) % featureKeys.length];

          const sc = useCliff ? (1.78 + rng() * 0.65) : (1.65 + rng() * 0.68);
          const wallFaceYaw = laneYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.32;
          const yaw = useCliff ? wallFaceYaw : (laneYaw + side * (0.35 + rng() * 0.45));
          pushInstance(key, wx, wy, wz, yaw, sc * (0.95 + rng() * 0.25), sc * (0.95 + rng() * 0.28), sc, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.08);
          placedMeso.push({ x: wx, z: wz, r: 9.5 });
          wallColliders.push({ x: wx, z: wz, radius: sc * 3.4 });
        }
      }
    }
  }

  // TIER 2C: Split-Fork Promontory Headland Prows & Mid-Channel Islands
  for (let i = 0; i < forkHeadlands.length; i++) {
    const fh = forkHeadlands[i];
    const dCor = sampleGrid(corridorGrid, fh.x, fh.z);
    if (dCor > 2.2 && !nearAnyCave(fh.x, fh.z, 26.0)) {
      const wy = surfaceHeight(fh.x, fh.z) - 3.0;
      const sc = 2.3 + rng() * 0.6;
      pushInstance('promontoryProwCliff', fh.x, wy, fh.z, fh.yaw, sc, sc * 1.15, sc);
      placedMeso.push({ x: fh.x, z: fh.z, r: 12.0 });
      wallColliders.push({ x: fh.x, z: fh.z, radius: sc * 3.4 });
    }
  }

  for (let i = 0; i < islandTargets.length; i++) {
    const it = islandTargets[i];
    if (nearAnyCave(it.x, it.z, 26.0)) continue;
    const dCor = sampleGrid(corridorGrid, it.x, it.z);
    if (dCor > 3.5 && canPlaceMeso(it.x, it.z, 13.0)) {
      const wy = surfaceHeight(it.x, it.z) - 3.0;
      const key = i % 3 === 0 ? 'karstSpireCluster' : (i % 3 === 1 ? 'mesaTerraceCliff' : 'angularReefCrag');
      const sc = it.scale;
      pushInstance(key, it.x, wy, it.z, rng() * Math.PI * 2, sc, sc * 1.05, sc);
      placedMeso.push({ x: it.x, z: it.z, r: 11.5 });
      wallColliders.push({ x: it.x, z: it.z, radius: sc * 3.2 });
    }
  }

  // Outer Basin Rim Cliffs along West & East boundaries
  const wallSteps = Math.round(80 * lengthMult);
  for (let i = 0; i <= wallSteps; i++) {
    const wz = startZ - (i / wallSteps) * spanZ;
    for (const side of [-1, 1]) {
      const wx = side * (halfW * 0.88 + (rng() - 0.5) * 24.0);
      if (canPlaceMeso(wx, wz, 16.0)) {
        const wy = surfaceHeight(wx, wz) - 3.4;
        const key = cliffKeys[(i + (side > 0 ? 1 : 0)) % cliffKeys.length];
        const sc = 2.4 + rng() * 1.1;
        const yaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.55;
        pushInstance(key, wx, wy, wz, yaw, sc * 1.15, sc, sc);
        placedMeso.push({ x: wx, z: wz, r: 15.0 });
      }
    }
  }

  // TIER 3: Rich Proper Angular Boulder Fields, Broken Slabs & Reef Talus Aprons
  const boulderKeys = ['megalithBoulder', 'variedBoulderField', 'brokenSlabCluster', 'reefTalusCluster'];
  const boulderAttempts = Math.round(720 * lengthMult * widthMult);
  for (let i = 0; i < boulderAttempts; i++) {
    const cz = endZ + rng() * spanZ;
    const cx = (rng() - 0.5) * (halfW * 1.82);
    if (nearAnyCave(cx, cz, 24.0)) continue;
    const dCor = sampleGrid(corridorGrid, cx, cz);
    // Concentrate boulders right along the cliff toe transition (-3m..+9m) and upper benches (>15m)
    if ((dCor > -2.5 && dCor < 9.5) || dCor > 15.0) {
      if (canPlaceMeso(cx, cz, 5.2)) {
        const cy = surfaceHeight(cx, cz) - 0.9;
        const key = boulderKeys[Math.floor(rng() * boulderKeys.length)];
        const sc = dCor < 2.0 ? (0.85 + rng() * 0.55) : (1.15 + rng() * 0.95);
        pushInstance(
          key,
          cx,
          cy,
          cz,
          rng() * Math.PI * 2,
          sc * (0.9 + rng() * 0.25),
          sc * (0.85 + rng() * 0.25),
          sc * (0.9 + rng() * 0.25),
          (rng() - 0.5) * 0.14,
          (rng() - 0.5) * 0.14
        );
        placedMeso.push({ x: cx, z: cz, r: 4.8 });
        if (dCor > 0.5 && dCor < 12.0) {
          wallColliders.push({ x: cx, z: cz, radius: sc * 2.1 });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  for (const [key, list] of Object.entries(buckets)) {
    if (!list.length) continue;
    const geo = rockLib[key];
    const im = new THREE.InstancedMesh(geo, rockMat, list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
      dummy.rotation.set(it.rot[0], it.rot[1], it.rot[2]);
      dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }

  // =========================================================================
  // 4. VEHICLE WALL COLLISION & 6 CINEMATIC CAMERA PRESETS
  // =========================================================================
  function resolveWallCollision(x, z, radius = 1.45) {
    let outX = x;
    let outZ = z;
    let hitWall = false;

    for (let i = 0; i < wallColliders.length; i++) {
      const c = wallColliders[i];
      const dx = outX - c.x;
      const dz = outZ - c.z;
      const dist2 = dx * dx + dz * dz;
      const minDist = c.radius + radius;
      if (dist2 < minDist * minDist && dist2 > 1e-6) {
        const dist = Math.sqrt(dist2);
        const push = (minDist - dist) / dist;
        outX += dx * push;
        outZ += dz * push;
        hitWall = true;
      }
    }

    const dCor = sampleGrid(corridorGrid, outX, outZ);
    if (dCor > 8.0) {
      const eps = 1.8;
      const gx = sampleGrid(corridorGrid, outX + eps, outZ) - sampleGrid(corridorGrid, outX - eps, outZ);
      const gz = sampleGrid(corridorGrid, outX, outZ + eps) - sampleGrid(corridorGrid, outX, outZ - eps);
      const gLen = Math.hypot(gx, gz) || 1.0;
      const pushMag = (dCor - 8.0) * 0.65;
      outX -= (gx / gLen) * pushMag;
      outZ -= (gz / gLen) * pushMag;
      hitWall = true;
    }

    return { x: outX, z: outZ, hit: hitWall };
  }

  const findCave = (variant, fallbackIdx = 0) =>
    caveConfigs.find((c) => c.variant === variant) || caveConfigs[fallbackIdx] || {
      cx: waypoints[1].x, cz: waypoints[1].z, floorY: waypoints[1].y, fwdX: 0, fwdZ: -1
    };

  const cCathedral = findCave('cathedral', 0);
  const cForked    = findCave('forked', 1);
  const cCenote    = findCave('cenote', 2);
  const cColumnar  = findCave('columnar', 4);
  const firstArch  = archConfigs[0] || { cx: waypoints[1].x, cz: waypoints[1].z, floorY: waypoints[1].y };
  const splitJunc  = waypoints[splitStarts[0] ?? 3] || waypoints[2];

  const presets = [
    {
      name: '1 · Entrance Cliffs',
      pos: new THREE.Vector3(entrancePos.x + 1.8, entrancePos.y + 8.4, entrancePos.z + 28.0),
      lookAt: new THREE.Vector3(firstArch.cx, firstArch.floorY + 7.2, firstArch.cz)
    },
    {
      name: '2 · Cathedral Cave',
      pos: new THREE.Vector3(
        cCathedral.cx - cCathedral.fwdX * 32.0,
        cCathedral.floorY + 5.8,
        cCathedral.cz - cCathedral.fwdZ * 32.0
      ),
      lookAt: new THREE.Vector3(
        cCathedral.cx + cCathedral.fwdX * 16.0,
        cCathedral.floorY + 6.2,
        cCathedral.cz + cCathedral.fwdZ * 16.0
      )
    },
    {
      name: '3 · Forked Cave',
      pos: new THREE.Vector3(
        cForked.cx - cForked.fwdX * 32.0,
        cForked.floorY + 6.4,
        cForked.cz - cForked.fwdZ * 32.0
      ),
      lookAt: new THREE.Vector3(
        cForked.cx + cForked.fwdX * 12.0,
        cForked.floorY + 6.6,
        cForked.cz + cForked.fwdZ * 12.0
      )
    },
    {
      name: '4 · Cenote Dome',
      pos: new THREE.Vector3(
        cCenote.cx - cCenote.fwdX * 26.0,
        cCenote.floorY + 7.0,
        cCenote.cz - cCenote.fwdZ * 26.0
      ),
      lookAt: new THREE.Vector3(
        cCenote.cx + cCenote.fwdX * 4.0,
        cCenote.floorY + 11.5,
        cCenote.cz + cCenote.fwdZ * 4.0
      )
    },
    {
      name: '5 · Pillared Hall',
      pos: new THREE.Vector3(
        cColumnar.cx - cColumnar.fwdX * 30.0,
        cColumnar.floorY + 6.4,
        cColumnar.cz - cColumnar.fwdZ * 30.0
      ),
      lookAt: new THREE.Vector3(
        cColumnar.cx + cColumnar.fwdX * 12.0,
        cColumnar.floorY + 6.8,
        cColumnar.cz + cColumnar.fwdZ * 12.0
      )
    },
    {
      name: '6 · Split Fork & Sea',
      pos: new THREE.Vector3(splitJunc.x, splitJunc.y + 18.5, splitJunc.z + 26.0),
      lookAt: new THREE.Vector3(splitJunc.x, splitJunc.y + 4.5, splitJunc.z - 85.0)
    }
  ];

  return {
    group,
    seed,
    totalLengthM: Math.round(spanZ),
    totalWidthM: halfW * 2,
    halfLen,
    halfW,
    entrancePos,
    exitPos,
    waypoints,
    lanes,
    caveConfigs,
    archConfigs,
    surfaceHeight,
    surfaceAt,
    resolveWallCollision,
    presets
  };
}
