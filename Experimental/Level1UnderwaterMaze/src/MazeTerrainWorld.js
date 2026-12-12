import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { clamp, mix, smoothstep, createRng, fbm3D, ridged3D } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import { buildUnderwaterRockLibraryAsync } from './UnderwaterRockLibrary.js?v=8';
import {
  createFlatSeabedMaterial,
  createRock2FlatMaterial
} from './UnderwaterShaders.js?v=8';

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
 * Level 1 Inverted Underwater Maze World (v6):
 * - ~3,480 m long x ~640 m wide meandering marine karst labyrinth with sweeping S-bends,
 *   switchbacks, 5 Split-Level Forks, and sculpted ridge canyon walls.
 * - Continuous ~100m Pure-SDF Dual-Contour Underwater Cave Systems (`caveCathedral`, `caveForked`, `caveCenote`)
 *   with bifurcated passages, internal load-bearing karst pillars, cenote skylights & phreatic scallops.
 * - Three-tier geological rock placement: strike-aligned hogback canyon ridges embedded deep into slopes,
 *   split-fork sea-stack headland prows, wall-anchored marine arches, and basal reef talus aprons.
 */
export async function buildMazeTerrainWorldAsync(sharedUniforms, config = {}, onProgress = null) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.0), 0.35, 1.6);
  const widthMult = clamp(Number(config.widthMult ?? 1.0), 0.7, 1.6);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 23.0), 14.0, 34.0);
  const rng = createRng(seed).float;

  const rockLib = await buildUnderwaterRockLibraryAsync(seed, onProgress);
  if (onProgress) onProgress('Sculpting 3.5 km Winding Ridges & Placing Marine Geology...', 0.90);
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

  // Entrance staging apron so both Vehicle (z+10) and Preset 1 camera (z+28) sit inside the carved canyon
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
    if (s === 1 || (s >= 6 && s % 6 === 2)) {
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

    // Splitter headland promontory nose right between Fork A & Fork B
    forkHeadlands.push({
      x: (a1.x + b1.x) * 0.5,
      z: jStart.z - 55.0,
      yaw: Math.atan2(jEnd.x - jStart.x, jEnd.z - jStart.z)
    });

    for (const frac of [0.28, 0.50, 0.72]) {
      const ix = (a1.x + b1.x) * 0.5 * (1 - frac) + (a2.x + b2.x) * 0.5 * frac;
      const iz = jStart.z + (jEnd.z - jStart.z) * frac;
      islandTargets.push({ x: ix, z: iz, scale: 2.8 + rng() * 1.4 });
    }
  }

  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  // Pre-compute cave centers so terrain can recess under cave floors and rise as a massif around them
  const caveMeta = caveSegments.map((seg, ci) => {
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const segLen = Math.hypot(dirX, dirZ) || 1;
    return {
      cx: (seg.a.x + seg.b.x) * 0.5,
      cz: (seg.a.z + seg.b.z) * 0.5,
      floorY: (seg.a.y + seg.b.y) * 0.5,
      fwdX: dirX / segLen,
      fwdZ: dirZ / segLen,
      yaw: Math.atan2(dirX, dirZ),
      variantIdx: ci % 3
    };
  });

  // =========================================================================
  // 2. SCULPTED GEOLOGICAL KARST RIDGE SEABED (MULTI-OCTAVE FBM + RIDGES)
  // =========================================================================
  const gridW = (halfW + 70) * 2;
  const gridL = (halfLen + 80) * 2;
  const gNx = 190;
  const gNz = 540;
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

      // Natural rippled sand floor inside corridors + stepped multi-octave karst ridges outside
      const floorRipple = (fbm3D(wx * 0.032, 0.0, wz * 0.032, 2, 13) - 0.5) * 1.4;
      const canyonSlope = smoothstep(-1.0, 26.0, bestCorridor);
      const ridgeNoise = ridged3D(wx * 0.015, 0.0, wz * 0.015, 3, seed % 99);
      const terraceRaw = smoothstep(0.15, 0.92, canyonSlope) * (19.0 + 13.0 * ridgeNoise);
      // Quantize subtle karst limestone bench steps along canyon slopes
      const terraceStep = Math.sin(terraceRaw * 0.65) * 0.9 * canyonSlope;
      const rimLift = smoothstep(halfW * 0.80, halfW + 35.0, Math.abs(wx)) * 18.0;

      let y = laneFloorY + floorRipple * (0.4 + 0.6 * canyonSlope) + terraceRaw + terraceStep + rimLift;

      // Ensure cave interior floor stays cleanly 1.85m below the solid Dual-Contour stone cave floor
      for (let ci = 0; ci < caveMeta.length; ci++) {
        const cm = caveMeta[ci];
        const dx = wx - cm.cx;
        const dz = wz - cm.cz;
        const along = dx * cm.fwdX + dz * cm.fwdZ;
        const across = Math.abs(-dx * cm.fwdZ + dz * cm.fwdX);
        if (Math.abs(along) < 56.0 && across < 18.0) {
          const caveMask = (1.0 - smoothstep(42.0, 56.0, Math.abs(along))) * (1.0 - smoothstep(12.0, 18.0, across));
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

  const segX = 180;
  const segZ = 620;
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
  // 3. THREE-TIER GEOLOGICAL ROCK & CONTINUOUS CAVE PLACEMENT
  // =========================================================================
  const rockMat = createRock2FlatMaterial(sharedUniforms);
  const buckets = {
    tiltedMarineHogbackA: [],
    tiltedMarineHogbackB: [],
    karstSpireCluster: [],
    marineBasaltTerrace: [],
    sculptedSeaArchA: [],
    sculptedSeaArchB: [],
    reefTalusCluster: [],
    pillowLavaOutcrop: [],
    caveCathedral: [],
    caveForked: [],
    caveCenote: []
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

  // TIER 1: Continuous ~100m Pure-SDF Karst Cave Systems (true 1:1 scale, zero stretching)
  const caveKeys = ['caveCathedral', 'caveForked', 'caveCenote'];
  const caveConfigs = [];
  for (let ci = 0; ci < caveMeta.length; ci++) {
    const cm = caveMeta[ci];
    const key = caveKeys[cm.variantIdx];
    pushInstance(key, cm.cx, cm.floorY, cm.cz, cm.yaw, 1.0, 1.0, 1.0);

    const rightX = -cm.fwdZ;
    const rightZ = cm.fwdX;
    for (const side of [-1, 1]) {
      for (let zOff = -36; zOff <= 36; zOff += 14) {
        wallColliders.push({
          x: cm.cx + rightX * (side * 13.5) + cm.fwdX * zOff,
          z: cm.cz + rightZ * (side * 13.5) + cm.fwdZ * zOff,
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
      yaw: cm.yaw
    });
  }

  // TIER 2A: Wall-Anchored Pure-SDF Marine Sea Arches (~54m wide at 1:1 true scale)
  const archConfigs = [];
  for (let ai = 0; ai < archSegments.length; ai++) {
    const seg = archSegments[ai];
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const cx = (seg.a.x + seg.b.x) * 0.5;
    const cz = (seg.a.z + seg.b.z) * 0.5;
    if (nearAnyCave(cx, cz, 28.0)) continue;

    const floorY = (seg.a.y + seg.b.y) * 0.5;
    const yaw = Math.atan2(dirX, dirZ) + (rng() - 0.5) * 0.16;
    const sc = 1.05 + rng() * 0.18;
    const key = ai % 2 === 0 ? 'sculptedSeaArchA' : 'sculptedSeaArchB';
    // Sink piers solidly below floor so arch buttresses grow out of the canyon walls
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

  // TIER 2B: Strike-Aligned Hogback Ridges, Spires & Basalt Terraces embedded into canyon slopes
  const ridgeKeys = ['tiltedMarineHogbackA', 'tiltedMarineHogbackB', 'marineBasaltTerrace', 'karstSpireCluster'];
  for (let li = 0; li < lanes.length; li++) {
    const ln = lanes[li];
    const dx = ln.bx - ln.ax;
    const dz = ln.bz - ln.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const laneYaw = Math.atan2(dx, dz);

    const steps = Math.max(1, Math.floor(len / 28));
    for (let k = 0; k < steps; k++) {
      const t = clamp((k + 0.2 + rng() * 0.6) / steps, 0.08, 0.92);
      for (const side of [-1, 1]) {
        if (rng() < 0.20) continue;
        const off = side * (ln.radius + 7.2 + rng() * 11.5);
        const wx = ln.ax + dx * t + nx * off;
        const wz = ln.az + dz * t + nz * off;
        if (nearAnyCave(wx, wz, 26.0)) continue;

        const dCor = sampleGrid(corridorGrid, wx, wz);
        if (dCor > 2.2 && canPlaceMeso(wx, wz, 11.0)) {
          const laneY = ln.ay + (ln.by - ln.ay) * t;
          const surfY = surfaceHeight(wx, wz);
          const surfInner = surfaceHeight(wx - nx * side * 5.0, wz - nz * side * 5.0);
          const wy = Math.min(surfY, surfInner, laneY + 1.8) - 3.4;
          const key = ridgeKeys[(li + k + (side > 0 ? 1 : 0)) % ridgeKeys.length];
          const sc = 1.75 + rng() * 0.85;
          const strikeYaw = laneYaw + side * (0.32 + rng() * 0.42);
          const pitch = (rng() - 0.5) * 0.12;
          const roll = (rng() - 0.5) * 0.12;
          pushInstance(key, wx, wy, wz, strikeYaw, sc * (1.0 + rng() * 0.25), sc * (0.95 + rng() * 0.30), sc, pitch, roll);
          placedMeso.push({ x: wx, z: wz, r: 10.5 });
          wallColliders.push({ x: wx, z: wz, radius: sc * 3.0 });
        }
      }
    }
  }

  // TIER 2C: Split-Fork Headland Prows & Sea-Stack Clusters on bifurcation ridges
  for (let i = 0; i < forkHeadlands.length; i++) {
    const fh = forkHeadlands[i];
    const dCor = sampleGrid(corridorGrid, fh.x, fh.z);
    if (dCor > 2.5 && !nearAnyCave(fh.x, fh.z, 24.0)) {
      const wy = surfaceHeight(fh.x, fh.z) - 3.0;
      const sc = 2.9 + rng() * 0.8;
      pushInstance('karstSpireCluster', fh.x, wy, fh.z, fh.yaw + (rng() - 0.5) * 0.6, sc, sc * 1.1, sc);
      placedMeso.push({ x: fh.x, z: fh.z, r: 14.0 });
      wallColliders.push({ x: fh.x, z: fh.z, radius: sc * 3.6 });
    }
  }

  for (let i = 0; i < islandTargets.length; i++) {
    const it = islandTargets[i];
    if (nearAnyCave(it.x, it.z, 26.0)) continue;
    const dCor = sampleGrid(corridorGrid, it.x, it.z);
    if (dCor > 4.0 && canPlaceMeso(it.x, it.z, 15.0)) {
      const wy = surfaceHeight(it.x, it.z) - 3.2;
      const key = i % 2 === 0 ? 'karstSpireCluster' : 'tiltedMarineHogbackA';
      const sc = it.scale;
      pushInstance(key, it.x, wy, it.z, rng() * Math.PI * 2, sc, sc * 1.05, sc);
      placedMeso.push({ x: it.x, z: it.z, r: 13.0 });
      wallColliders.push({ x: it.x, z: it.z, radius: sc * 3.4 });
    }
  }

  // Outer Basin Rim Ridges along West & East boundaries
  const wallSteps = Math.round(78 * lengthMult);
  for (let i = 0; i <= wallSteps; i++) {
    const wz = startZ - (i / wallSteps) * spanZ;
    for (const side of [-1, 1]) {
      const wx = side * (halfW * 0.88 + (rng() - 0.5) * 26.0);
      if (canPlaceMeso(wx, wz, 18.0)) {
        const wy = surfaceHeight(wx, wz) - 4.0;
        const key = ridgeKeys[(i + (side > 0 ? 1 : 0)) % ridgeKeys.length];
        const sc = 2.8 + rng() * 1.4;
        const yaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.7;
        pushInstance(key, wx, wy, wz, yaw, sc * 1.2, sc, sc);
        placedMeso.push({ x: wx, z: wz, r: 16.0 });
      }
    }
  }

  // TIER 3: Basal Reef Talus & Pillow-Lava Point-Bar Boulders along cliff toes
  const talusKeys = ['reefTalusCluster', 'pillowLavaOutcrop'];
  const talusAttempts = Math.round(380 * lengthMult * widthMult);
  for (let i = 0; i < talusAttempts; i++) {
    const cz = endZ + rng() * spanZ;
    const cx = (rng() - 0.5) * (halfW * 1.80);
    if (nearAnyCave(cx, cz, 24.0)) continue;
    const dCor = sampleGrid(corridorGrid, cx, cz);
    // Concentrate talus along canyon toes (dCor 0..10m) and upper mesa ridges (dCor > 14m)
    if (dCor > 0.8 && (dCor < 12.0 || dCor > 16.0) && canPlaceMeso(cx, cz, 7.5)) {
      const cy = surfaceHeight(cx, cz) - 1.4;
      const key = talusKeys[Math.floor(rng() * talusKeys.length)];
      const sc = 1.25 + rng() * 1.15;
      pushInstance(
        key,
        cx,
        cy,
        cz,
        rng() * Math.PI * 2,
        sc * (0.9 + rng() * 0.3),
        sc * (0.85 + rng() * 0.3),
        sc * (0.9 + rng() * 0.3),
        (rng() - 0.5) * 0.16,
        (rng() - 0.5) * 0.16
      );
      placedMeso.push({ x: cx, z: cz, r: 6.5 });
      if (dCor < 14.0) {
        wallColliders.push({ x: cx, z: cz, radius: sc * 2.4 });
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
  // 4. VEHICLE WALL COLLISION & 5 CINEMATIC CAMERA PRESETS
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

  const midWp = waypoints[Math.floor(waypoints.length * 0.5)] || entrancePos;
  const firstCave = caveConfigs[0] || { cx: midWp.x, cz: midWp.z, floorY: midWp.y, fwdX: 0, fwdZ: -1 };
  const forkedCave = caveConfigs.find((_, i) => i % 3 === 1) || firstCave;
  const firstArch = archConfigs[0] || { cx: waypoints[1].x, cz: waypoints[1].z, floorY: waypoints[1].y };
  const splitJunc = waypoints[splitStarts[0] ?? 3] || waypoints[2];

  const presets = [
    {
      name: '1 · Entrance Canyon',
      pos: new THREE.Vector3(entrancePos.x + 1.8, entrancePos.y + 8.4, entrancePos.z + 28.0),
      lookAt: new THREE.Vector3(firstArch.cx, firstArch.floorY + 7.2, firstArch.cz)
    },
    {
      name: '2 · Phreatic Sea Cave',
      pos: new THREE.Vector3(
        firstCave.cx - firstCave.fwdX * 32.0,
        firstCave.floorY + 5.8,
        firstCave.cz - firstCave.fwdZ * 32.0
      ),
      lookAt: new THREE.Vector3(
        firstCave.cx + firstCave.fwdX * 16.0,
        firstCave.floorY + 6.2,
        firstCave.cz + firstCave.fwdZ * 16.0
      )
    },
    {
      name: '3 · Forked Cave Grotto',
      pos: new THREE.Vector3(
        forkedCave.cx - forkedCave.fwdX * 32.0,
        forkedCave.floorY + 6.4,
        forkedCave.cz - forkedCave.fwdZ * 32.0
      ),
      lookAt: new THREE.Vector3(
        forkedCave.cx + forkedCave.fwdX * 12.0,
        forkedCave.floorY + 6.6,
        forkedCave.cz + forkedCave.fwdZ * 12.0
      )
    },
    {
      name: '4 · Split-Level Fork',
      pos: new THREE.Vector3(splitJunc.x, splitJunc.y + 18.5, splitJunc.z + 26.0),
      lookAt: new THREE.Vector3(splitJunc.x, splitJunc.y + 4.5, splitJunc.z - 85.0)
    },
    {
      name: '5 · Overhead Sea',
      pos: new THREE.Vector3(entrancePos.x - 1.5, entrancePos.y + 8.5, entrancePos.z + 18.0),
      lookAt: new THREE.Vector3(firstArch.cx - 4.0, 42.0, firstArch.cz - 22.0)
    }
  ];

  return {
    group,
    seed,
    totalLengthM: Math.round(spanZ),
    totalWidthM: halfW * 2,
    entrancePos,
    exitPos,
    waypoints,
    caveConfigs,
    archConfigs,
    surfaceHeight,
    surfaceAt,
    resolveWallCollision,
    presets
  };
}
