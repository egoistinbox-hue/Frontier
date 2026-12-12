import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { clamp, smoothstep, createRng } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import { buildUnderwaterRockLibraryAsync } from './UnderwaterRockLibrary.js?v=5';
import {
  createFlatSeabedMaterial,
  createRock2FlatMaterial
} from './UnderwaterShaders.js?v=5';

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
 * Level 1 Inverted Underwater Maze World:
 * - ~3,480 m long x ~640 m wide meandering marine canyon labyrinth with sweeping S-bends,
 *   switchbacks, 5 Split-Level Forks, continuous 20-32m karst canyon walls,
 *   Boolean-carved phreatic sea-cave chains, and wave-bored marine sea arches.
 * - 100% custom-sculpted Rock Formation 2.0 underwater geology (zero land presets, zero dry-land cracks, zero flora).
 */
export async function buildMazeTerrainWorldAsync(sharedUniforms, config = {}, onProgress = null) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.0), 0.35, 1.6);
  const widthMult = clamp(Number(config.widthMult ?? 1.0), 0.7, 1.6);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 23.0), 14.0, 34.0);
  const rng = createRng(seed).float;

  const rockLib = await buildUnderwaterRockLibraryAsync(onProgress);
  if (onProgress) onProgress('Sculpting 3.5 km Winding Karst Canyons & Phreatic Sea Caves...', 0.88);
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

  for (let s = 0; s < numSections; s++) {
    if (splitOwned.has(s)) continue;
    const a = waypoints[s];
    const b = waypoints[s + 1];

    const midZ = (a.z + b.z) * 0.5;
    const perpBend = s === 0 ? 12.0 : Math.sin(s * 1.9 + seed * 0.2) * 24.0;
    const mid = {
      x: clamp((a.x + b.x) * 0.5 + perpBend, -halfW * 0.72, halfW * 0.72),
      z: midZ,
      y: (a.y + b.y) * 0.5
    };

    lanes.push({ ax: a.x, az: a.z, ay: a.y, bx: mid.x, bz: mid.z, by: mid.y, radius: corridorWidth * 0.66 });
    lanes.push({ ax: mid.x, az: mid.z, ay: mid.y, bx: b.x, bz: b.z, by: b.y, radius: corridorWidth * 0.66 });

    if (s === 0 || s % 4 === 1) {
      archSegments.push({ a, b: mid });
    }
    if (s === 1 || s % 5 === 2) {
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

    for (const frac of [0.30, 0.50, 0.70]) {
      const ix = (a1.x + b1.x) * 0.5 * (1 - frac) + (a2.x + b2.x) * 0.5 * frac;
      const iz = jStart.z + (jEnd.z - jStart.z) * frac;
      islandTargets.push({ x: ix, z: iz, scale: 4.8 + rng() * 2.4 });
    }
  }

  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  // =========================================================================
  // 2. SCULPTED ENCLOSING SEABED CANYON RELIEF (20-32m KARST WALLS)
  // =========================================================================
  const gridW = (halfW + 60) * 2;
  const gridL = (halfLen + 80) * 2;
  const gNx = 160;
  const gNz = 460;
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

      // Smooth undulating sand swells on canyon floor + steep enclosing 22m karst canyon walls
      const swell = Math.sin(wx * 0.028 + wz * 0.017) * 0.75 + Math.cos(wx * 0.014 - wz * 0.025) * 0.65;
      const canyonSlope = smoothstep(0.0, 26.0, bestCorridor);
      const ridgeVar = 1.0 + 0.30 * Math.sin(wx * 0.022) * Math.cos(wz * 0.019);
      const rimLift = smoothstep(halfW * 0.80, halfW + 30.0, Math.abs(wx)) * 18.0;

      const y = laneFloorY + swell * (0.35 + 0.85 * canyonSlope) + canyonSlope * 21.5 * ridgeVar + rimLift;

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

  const segX = 160;
  const segZ = 580;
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
  // 3. POPULATE WITH CUSTOM UNDERWATER ROCK 2.0 FORMATIONS
  // =========================================================================
  const rockMat = createRock2FlatMaterial(sharedUniforms);
  const buckets = {
    karstSeaWall: [],
    surgeCanyonWall: [],
    submergedSeaArch: [],
    cenoteBridgeArch: [],
    phreaticCaveTunnel: [],
    grottoChamber: [],
    pillowBasaltMound: [],
    waveSmoothedBoulders: [],
    seaStackPinnacle: [],
    karstShelfOverhang: []
  };

  function pushInstance(key, x, y, z, yaw, sx, sy, sz) {
    buckets[key].push({ pos: [x, y, z], yaw, scale: [sx, sy, sz] });
  }

  // A) Towering Continuous Outer Basin Sea-Cliffs along West & East edges
  const outerKeys = ['karstSeaWall', 'surgeCanyonWall', 'seaStackPinnacle', 'karstShelfOverhang'];
  const wallSteps = Math.round(96 * lengthMult);
  for (let i = 0; i <= wallSteps; i++) {
    const wz = startZ - (i / wallSteps) * spanZ;
    for (const side of [-1, 1]) {
      const wx = side * (halfW * 0.90 + (rng() - 0.5) * 28.0);
      const wy = surfaceHeight(wx, wz) - 2.5;
      const key = outerKeys[(i + (side > 0 ? 1 : 0)) % outerKeys.length];
      const yaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.55;
      const sc = 3.2 + rng() * 1.4;
      pushInstance(key, wx, wy, wz, yaw, sc * (1.05 + rng() * 0.35), sc * (0.95 + rng() * 0.35), sc);
    }
  }

  // B) Continuous Undercut Karst Sea-Cliff & Reef Shelf Shoulders framing EVERY twisting corridor!
  const flankKeys = ['karstSeaWall', 'surgeCanyonWall', 'karstShelfOverhang', 'waveSmoothedBoulders', 'pillowBasaltMound'];
  for (let li = 0; li < lanes.length; li++) {
    const ln = lanes[li];
    const dx = ln.bx - ln.ax;
    const dz = ln.bz - ln.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const laneYaw = Math.atan2(dx, dz);

    const steps = Math.max(2, Math.floor(len / 34));
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      for (const side of [-1, 1]) {
        if (rng() < 0.14) continue;
        const off = side * (ln.radius + 9.0 + rng() * 11.0);
        const wx = ln.ax + dx * t + nx * off;
        const wz = ln.az + dz * t + nz * off;
        const dCor = sampleGrid(corridorGrid, wx, wz);
        if (dCor > 2.5) {
          const laneY = ln.ay + (ln.by - ln.ay) * t;
          const wy = Math.min(surfaceHeight(wx, wz), laneY + 1.2) - 2.4;
          const key = flankKeys[(li + k + (side > 0 ? 1 : 0)) % flankKeys.length];
          const sc = 2.6 + rng() * 1.1;
          const yaw = laneYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.45;
          pushInstance(key, wx, wy, wz, yaw, sc, sc * (0.92 + rng() * 0.32), sc);
          wallColliders.push({ x: wx, z: wz, radius: sc * 2.8 });
        }
      }
    }
  }

  // C) Split-Level Divider Reef Massifs & Sea Stacks separating Fork A & Fork B
  const islandKeys = ['seaStackPinnacle', 'waveSmoothedBoulders', 'karstShelfOverhang', 'pillowBasaltMound'];
  for (let i = 0; i < islandTargets.length; i++) {
    const it = islandTargets[i];
    const dCor = sampleGrid(corridorGrid, it.x, it.z);
    if (dCor > 1.0) {
      const wy = surfaceHeight(it.x, it.z) - 2.0;
      const key = islandKeys[i % islandKeys.length];
      const sc = it.scale;
      pushInstance(key, it.x, wy, it.z, rng() * Math.PI * 2, sc * 1.25, sc * 1.05, sc * 1.25);
      wallColliders.push({ x: it.x, z: it.z, radius: sc * 4.0 });
    }
  }

  // D) Multi-Chamber Chained Phreatic Sea-Cave & Vaulted Grotto Systems (Boolean Rock 2.0)
  const caveConfigs = [];
  for (let ci = 0; ci < caveSegments.length; ci++) {
    const seg = caveSegments[ci];
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const segLen = Math.hypot(dirX, dirZ) || 1;
    const yaw = Math.atan2(dirX, dirZ);
    const fwdX = dirX / segLen;
    const fwdZ = dirZ / segLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const baseX = (seg.a.x + seg.b.x) * 0.5;
    const baseZ = (seg.a.z + seg.b.z) * 0.5;
    const scale = 2.35;
    const chamberSpacing = 36.0;

    // 3 chained chambers per sea-cave system (~135 m continuous cave tunnel!)
    for (let k = 0; k < 3; k++) {
      const offsetAlong = (k - 1.0) * chamberSpacing;
      const cx = baseX + fwdX * offsetAlong;
      const cz = baseZ + fwdZ * offsetAlong;
      const cy = ((seg.a.y + seg.b.y) * 0.5) - 0.8;
      const key = k === 1 ? 'grottoChamber' : 'phreaticCaveTunnel';
      pushInstance(key, cx, cy, cz, yaw, scale, scale, scale);

      for (const side of [-1, 1]) {
        for (const zOff of [-12, 0, 12]) {
          wallColliders.push({
            x: cx + rightX * (side * 16.5) + fwdX * zOff,
            z: cz + rightZ * (side * 16.5) + fwdZ * zOff,
            radius: 5.5
          });
        }
      }
    }

    caveConfigs.push({
      cx: baseX,
      cz: baseZ,
      floorY: (seg.a.y + seg.b.y) * 0.5,
      fwdX,
      fwdZ,
      yaw
    });
  }

  // E) Sweeping Submerged Sea Arches & Split-Level Reef Bridges spanning bends & forks
  const archConfigs = [];
  for (let ai = 0; ai < archSegments.length; ai++) {
    const seg = archSegments[ai];
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const cx = (seg.a.x + seg.b.x) * 0.5;
    const cz = (seg.a.z + seg.b.z) * 0.5;
    const cy = ((seg.a.y + seg.b.y) * 0.5) - 1.2;
    const yaw = Math.atan2(dirX, dirZ);
    const sc = 2.75 + rng() * 0.55;
    const key = ai % 2 === 0 ? 'submergedSeaArch' : 'cenoteBridgeArch';
    pushInstance(key, cx, cy, cz, yaw, sc, sc, sc);

    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      wallColliders.push({
        x: cx + rightX * (side * sc * 7.2),
        z: cz + rightZ * (side * sc * 7.2),
        radius: sc * 1.8
      });
    }

    archConfigs.push({ cx, cz, floorY: (seg.a.y + seg.b.y) * 0.5, yaw, scale: sc });
  }

  // F) Submarine Pillow-Basalt Mounds & Rounded Reef Boulders across basin mesas
  const pocketKeys = ['waveSmoothedBoulders', 'pillowBasaltMound', 'seaStackPinnacle', 'karstShelfOverhang'];
  const pocketAttempts = Math.round(340 * lengthMult * widthMult);
  for (let i = 0; i < pocketAttempts; i++) {
    const cz = endZ + rng() * spanZ;
    const cx = (rng() - 0.5) * (halfW * 1.82);
    const dCor = sampleGrid(corridorGrid, cx, cz);
    if (dCor > 7.5) {
      const cy = surfaceHeight(cx, cz) - 1.8;
      const key = pocketKeys[Math.floor(rng() * pocketKeys.length)];
      const sc = 3.4 + rng() * 2.8;
      pushInstance(key, cx, cy, cz, rng() * Math.PI * 2, sc, sc * (0.85 + rng() * 0.5), sc);
      if (dCor < 24.0) {
        wallColliders.push({ x: cx, z: cz, radius: sc * 2.8 });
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
      dummy.rotation.set(0, it.yaw, 0);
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
  const firstArch = archConfigs[0] || { cx: waypoints[1].x, cz: waypoints[1].z, floorY: waypoints[1].y };
  const splitJunc = waypoints[splitStarts[0] ?? 3] || waypoints[2];

  const presets = [
    {
      name: '1 · Entrance Canyon',
      pos: new THREE.Vector3(entrancePos.x + 1.0, entrancePos.y + 7.2, entrancePos.z + 31.0),
      lookAt: new THREE.Vector3(firstArch.cx, firstArch.floorY + 5.2, firstArch.cz)
    },
    {
      name: '2 · Phreatic Sea Cave',
      pos: new THREE.Vector3(
        firstCave.cx - firstCave.fwdX * 64.0,
        firstCave.floorY + 5.2,
        firstCave.cz - firstCave.fwdZ * 64.0
      ),
      lookAt: new THREE.Vector3(
        firstCave.cx + firstCave.fwdX * 14.0,
        firstCave.floorY + 4.8,
        firstCave.cz + firstCave.fwdZ * 14.0
      )
    },
    {
      name: '3 · Sea Arch & Reef',
      pos: new THREE.Vector3(firstArch.cx - 3.0, firstArch.floorY + 5.6, firstArch.cz + 38.0),
      lookAt: new THREE.Vector3(firstArch.cx + 1.5, firstArch.floorY + 7.5, firstArch.cz - 22.0)
    },
    {
      name: '4 · Split-Level Fork',
      pos: new THREE.Vector3(splitJunc.x, splitJunc.y + 38.0, splitJunc.z + 82.0),
      lookAt: new THREE.Vector3(splitJunc.x, splitJunc.y + 2.0, splitJunc.z - 140.0)
    },
    {
      name: '5 · Overhead Sea',
      pos: new THREE.Vector3(entrancePos.x + 1.5, entrancePos.y + 8.0, entrancePos.z + 18.0),
      lookAt: new THREE.Vector3(firstArch.cx - 6.0, 34.0, firstArch.cz - 28.0)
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
