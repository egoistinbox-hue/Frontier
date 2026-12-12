import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { clamp, smoothstep, createRng } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import {
  createDefaultRock2Document,
  createRock2Layer,
  compileRock2Stack,
  bakeRock2StackQefMesh
} from '../../TerrainWorldEditor/Engine/RockCliff/RockFormationStackEngine.js';
import {
  createFlatSeabedMaterial,
  createRock2FlatMaterial
} from './UnderwaterShaders.js?v=3';

function distToSeg2D(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 <= 1e-6) return { dist: Math.hypot(x - ax, z - az), t: 0 };
  const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
  return { dist: Math.hypot(x - (ax + dx * t), z - (az + dz * t)), t };
}

function rock2MeshToBufferGeometry(baked) {
  const { mesh } = baked;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

let cachedRockLib = null;

/**
 * Bake and cache the Rock Formation 2.0 Pure-SDF asset library asynchronously
 * so the UI displays real-time progress without freezing the browser thread.
 */
async function buildRock2FormationLibraryAsync(onProgress) {
  if (cachedRockLib) return cachedRockLib;

  const bakeStarter = (starterId, resolution = 34) => {
    const doc = createDefaultRock2Document(starterId);
    const compiled = compileRock2Stack(doc);
    return rock2MeshToBufferGeometry(bakeRock2StackQefMesh(compiled, { resolution, taubinPasses: 1 }));
  };

  const specs = [
    { key: 'cliffOutcrop', label: 'Canyon Cliff Spline', fn: () => bakeStarter('stack-cliff-outcrop', 34) },
    { key: 'canyonOverhang', label: 'Overhang Escarpment', fn: () => bakeStarter('stack-canyon-swall', 36) },
    { key: 'sandstoneArch', label: '3D Sandstone Arch Span', fn: () => bakeStarter('stack-sandstone-arch', 36) },
    { key: 'faultCliff', label: 'Conjugate Shear Fault Cliff', fn: () => bakeStarter('stack-conjugate-fault-cliff', 36) },
    { key: 'basaltWall', label: 'Stepped Basalt Colonnade', fn: () => bakeStarter('stack-basalt-colonnade', 32) },
    { key: 'dikeFins', label: 'Volcanic Dike & Parallel Fins', fn: () => bakeStarter('stack-linear-dike-fins', 32) },
    { key: 'hoodooIsland', label: 'Bryce Hoodoo Amphitheater', fn: () => bakeStarter('stack-bryce-hoodoos', 32) },
    { key: 'cleavedBoulder', label: 'Cleaved Jigsaw Monolith', fn: () => bakeStarter('stack-cleaved-jigsaw-monolith', 36) },
    { key: 'pedestalRock', label: 'Balanced Pedestal & Yardang', fn: () => bakeStarter('stack-pedestal-outcrop', 36) },
    {
      key: 'caveTunnel',
      label: 'Boolean-Carved Cave Chamber',
      fn: () => {
        const caveDoc = {
          version: 2,
          name: 'Rock2 Underwater Cave Chamber',
          meshResolution: 40,
          layers: [
            createRock2Layer('cliff_block', {
              name: 'Massive Limestone Cave Massif',
              combineMode: 'union',
              stoneTone: 'limestone',
              seed: 4821,
              width: 15.0,
              height: 8.8,
              length: 17.5,
              cliffProfile: 'rampart',
              roundness: 0.16,
              batterTaper: 0.16,
              flatBottom: 0.96
            }),
            createRock2Layer('smooth_rock', {
              name: 'Main Drive-Through Cave Tunnel (Subtract)',
              isBoolean: true,
              booleanOp: 'subtract',
              combineMode: 'subtract',
              blendRadius: 0.35,
              stoneTone: 'sandstone',
              seed: 7119,
              posX: 0.0,
              posY: 0.35,
              posZ: 0.0,
              width: 7.4,
              height: 5.2,
              length: 23.0,
              roundness: 0.52,
              flatBottom: 0.1
            }),
            createRock2Layer('smooth_rock', {
              name: 'Overhead Godray Skylight Chimney (Subtract)',
              isBoolean: true,
              booleanOp: 'subtract',
              combineMode: 'subtract',
              blendRadius: 0.30,
              stoneTone: 'sandstone',
              seed: 8304,
              posX: 0.4,
              posY: 6.4,
              posZ: -1.2,
              yawDeg: 18,
              width: 3.8,
              height: 6.4,
              length: 4.4,
              roundness: 0.62
            }),
            createRock2Layer('rock_slab', {
              name: 'Side Canyon Window Alcove (Chamfer Subtract)',
              isBoolean: true,
              booleanOp: 'chamfer_subtract',
              combineMode: 'chamfer_subtract',
              blendRadius: 0.25,
              stoneTone: 'clay',
              seed: 9012,
              posX: 5.8,
              posY: 2.1,
              posZ: 1.8,
              yawDeg: -14,
              width: 6.2,
              height: 2.9,
              length: 4.5,
              roundness: 0.18
            })
          ]
        };
        const caveCompiled = compileRock2Stack(caveDoc);
        return rock2MeshToBufferGeometry(bakeRock2StackQefMesh(caveCompiled, { resolution: 40, taubinPasses: 1 }));
      }
    }
  ];

  const built = {};
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    if (onProgress) onProgress(`Baking Rock Formation 2.0 · ${sp.label} (${i + 1}/${specs.length})`, (i / specs.length) * 0.85);
    await yieldFrame();
    built[sp.key] = sp.fn();
  }

  cachedRockLib = built;
  return cachedRockLib;
}

/**
 * Level 1 Inverted Underwater Maze World:
 * - ~3,600 m long × ~640 m wide meandering canyon basin with sweeping S-bends, twists, turns,
 *   and major Split-Level Forks (where one branch dives through a Rock 2.0 Boolean cave system
 *   while the parallel branch curves through wide Sandstone Arch canyons before rejoining).
 */
export async function buildMazeTerrainWorldAsync(sharedUniforms, config = {}, onProgress = null) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.0), 0.35, 1.6);
  const widthMult = clamp(Number(config.widthMult ?? 1.0), 0.7, 1.6);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 23.0), 14.0, 34.0);
  const rng = createRng(seed).float;

  const rockLib = await buildRock2FormationLibraryAsync(onProgress);
  if (onProgress) onProgress('Carving Winding 3.6 km Canyon Maze & Split Forks...', 0.90);
  await yieldFrame();

  const group = new THREE.Group();

  // Wide & Long Scale: ~3,600 m long × ~640 m wide!
  const halfLen = Math.round(1800 * lengthMult);
  const halfW = Math.round(320 * widthMult);
  const startZ = halfLen - 60;
  const endZ = -halfLen + 60;
  const spanZ = startZ - endZ;

  // =========================================================================
  // 1. MEANDERING S-BEND SPINE + MAJOR SPLIT-LEVEL FORKS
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
    // Dramatic meandering bends, S-curves & switchbacks spanning +-220 m!
    const macroBend = Math.sin(t * Math.PI * 3.5 + seed * 0.11) * (halfW * 0.44);
    const twistHarmonic = Math.cos(t * Math.PI * 8.2 + seed * 0.37) * (halfW * 0.24);
    const jitter = s === 0 || s === numSections ? 0 : (rng() - 0.5) * 44.0;
    const x = s === 0 ? 0 : clamp(macroBend + twistHarmonic + jitter, -halfW * 0.68, halfW * 0.68);
    const y = 0.4 + Math.sin(t * Math.PI * 5.0 + 0.4) * 2.4;
    waypoints.push({ x, z, y });
  }

  // Build meandering main spine + split-level forks!
  // Major Split Forks split the entire level into two distinct diverging canyons (~120-180 m apart!)
  // for 3 consecutive sections before rejoining at a canyon junction.
  const splitStarts = [3, 9, 15, 21, 27].filter((i) => i + 3 < numSections);
  const splitOwned = new Set();
  for (const st of splitStarts) {
    splitOwned.add(st);
    splitOwned.add(st + 1);
    splitOwned.add(st + 2);
  }

  for (let s = 0; s < numSections; s++) {
    if (splitOwned.has(s)) continue; // handled below as a multi-section wide Split Fork
    const a = waypoints[s];
    const b = waypoints[s + 1];

    // Add a midpoint curve bend so even single sections twist organically instead of rigid straight lines
    const midZ = (a.z + b.z) * 0.5;
    const perpBend = Math.sin(s * 1.9 + seed * 0.2) * 24.0;
    const mid = {
      x: clamp((a.x + b.x) * 0.5 + perpBend, -halfW * 0.72, halfW * 0.72),
      z: midZ,
      y: (a.y + b.y) * 0.5
    };

    lanes.push({ ax: a.x, az: a.z, ay: a.y, bx: mid.x, bz: mid.z, by: mid.y, radius: corridorWidth * 0.66 });
    lanes.push({ ax: mid.x, az: mid.z, ay: mid.y, bx: b.x, bz: b.z, by: b.y, radius: corridorWidth * 0.66 });

    if (s % 4 === 1) {
      archSegments.push({ a, b: mid });
    }
    if (s % 5 === 2) {
      caveSegments.push({ a: mid, b });
    }
  }

  // Generate the 5 Major Split-Level Forks (Diverging Wide Canyon vs Cave Branch!)
  for (let fi = 0; fi < splitStarts.length; fi++) {
    const st = splitStarts[fi];
    const jStart = waypoints[st];
    const jEnd = waypoints[st + 3];
    const dirSign = fi % 2 === 0 ? 1 : -1;

    // Fork A (Swings wide Left/Right through big bends & Sandstone Arches)
    // Fork B (Swings opposite side through Rock Formation 2.0 Boolean Cave Systems!)
    const spreadA = dirSign * (95 + rng() * 55);
    const spreadB = -dirSign * (95 + rng() * 55);

    const a1 = {
      x: clamp(waypoints[st + 1].x + spreadA * 0.85, -halfW * 0.80, halfW * 0.80),
      z: waypoints[st + 1].z,
      y: waypoints[st + 1].y + 0.8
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

    // Fork A lanes (scenic twisting arch canyon)
    lanes.push({ ax: jStart.x, az: jStart.z, ay: jStart.y, bx: a1.x, bz: a1.z, by: a1.y, radius: corridorWidth * 0.62 });
    lanes.push({ ax: a1.x, az: a1.z, ay: a1.y, bx: a2.x, bz: a2.z, by: a2.y, radius: corridorWidth * 0.62 });
    lanes.push({ ax: a2.x, az: a2.z, ay: a2.y, bx: jEnd.x, bz: jEnd.z, by: jEnd.y, radius: corridorWidth * 0.62 });
    archSegments.push({ a: a1, b: a2 });

    // Fork B lanes (dark cave tunnel route!)
    lanes.push({ ax: jStart.x, az: jStart.z, ay: jStart.y, bx: b1.x, bz: b1.z, by: b1.y, radius: corridorWidth * 0.58 });
    lanes.push({ ax: b1.x, az: b1.z, ay: b1.y, bx: b2.x, bz: b2.z, by: b2.y, radius: corridorWidth * 0.58 });
    lanes.push({ ax: b2.x, az: b2.z, ay: b2.y, bx: jEnd.x, bz: jEnd.z, by: jEnd.y, radius: corridorWidth * 0.58 });
    caveSegments.push({ a: b1, b: b2 });

    // Cross-connector gorge mid-split so players can weave between branches!
    if (fi % 2 === 0) {
      lanes.push({ ax: a1.x, az: a1.z, ay: a1.y, bx: b2.x, bz: b2.z, by: b2.y, radius: corridorWidth * 0.48 });
    }

    // Huge mountain rock island chain separating Fork A and Fork B!
    for (const frac of [0.32, 0.52, 0.72]) {
      const ix = (a1.x + b1.x) * 0.5 * (1 - frac) + (a2.x + b2.x) * 0.5 * frac;
      const iz = jStart.z + (jEnd.z - jStart.z) * frac;
      islandTargets.push({ x: ix, z: iz, scale: 4.5 + rng() * 2.2 });
    }
  }

  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  // =========================================================================
  // 2. BAKED SEABED HEIGHT & CORRIDOR GRID (640 m × 3,600 m)
  // =========================================================================
  const gridW = (halfW + 40) * 2;
  const gridL = (halfLen + 60) * 2;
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

      const dune = Math.sin(wx * 0.032 + wz * 0.018) * 0.65 + Math.cos(wx * 0.016 - wz * 0.028) * 0.55;
      const wallBlend = smoothstep(0.0, 28.0, bestCorridor);
      const rimLift = smoothstep(halfW * 0.84, halfW + 20.0, Math.abs(wx)) * 16.0;
      const y = laneFloorY + dune * (0.4 + 0.6 * wallBlend) + wallBlend * 8.5 + rimLift;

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

  // Flat/matte Seabed Terrain Mesh
  const segX = 150;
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
    aTrack[i] = 1.0 - smoothstep(-6.0, 5.0, dCor);
    aAO[i] = clamp(0.45 + 0.55 * (1.0 - smoothstep(0.0, 26.0, dCor)), 0.18, 1.0);
  }
  terrainGeo.setAttribute('aAO', new THREE.BufferAttribute(aAO, 1));
  terrainGeo.setAttribute('aTrackMask', new THREE.BufferAttribute(aTrack, 1));
  terrainGeo.computeVertexNormals();

  const terrainMat = createFlatSeabedMaterial(sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // =========================================================================
  // 3. POPULATE WINDING CANYONS, SPLIT ISLANDS, CAVES & ARCHES (ROCK 2.0)
  // =========================================================================
  const rockMat = createRock2FlatMaterial(sharedUniforms);
  const buckets = {
    cliffOutcrop: [],
    canyonOverhang: [],
    sandstoneArch: [],
    faultCliff: [],
    basaltWall: [],
    dikeFins: [],
    hoodooIsland: [],
    cleavedBoulder: [],
    pedestalRock: [],
    caveTunnel: []
  };

  function pushInstance(key, x, y, z, yaw, sx, sy, sz) {
    buckets[key].push({ pos: [x, y, z], yaw, scale: [sx, sy, sz] });
  }

  // A) Outer Basin Cliffs along West & East edges
  const wallKeys = ['cliffOutcrop', 'canyonOverhang', 'faultCliff', 'basaltWall'];
  const wallSteps = Math.round(92 * lengthMult);
  for (let i = 0; i <= wallSteps; i++) {
    const wz = startZ - (i / wallSteps) * spanZ;
    for (const side of [-1, 1]) {
      const wx = side * (halfW * 0.90 + (rng() - 0.5) * 32.0);
      const wy = surfaceHeight(wx, wz) - 1.5;
      const key = wallKeys[(i + (side > 0 ? 1 : 0)) % wallKeys.length];
      const yaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.65;
      const sc = 4.6 + rng() * 2.4;
      pushInstance(key, wx, wy, wz, yaw, sc * (1.0 + rng() * 0.4), sc * (0.95 + rng() * 0.45), sc);
    }
  }

  // B) Canyon-Flanking Rock Formation 2.0 Walls along the twisting corridor shoulders!
  //    This ensures every sweeping bend & switchback is framed by dramatic curving Rock 2.0 cliffs!
  const flankKeys = ['cliffOutcrop', 'canyonOverhang', 'faultCliff', 'basaltWall', 'dikeFins'];
  for (let li = 0; li < lanes.length; li++) {
    const ln = lanes[li];
    const dx = ln.bx - ln.ax;
    const dz = ln.bz - ln.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const laneYaw = Math.atan2(dx, dz);

    const steps = Math.max(1, Math.floor(len / 52));
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      for (const side of [-1, 1]) {
        if (rng() < 0.28) continue;
        const off = side * (ln.radius + 14.0 + rng() * 14.0);
        const wx = ln.ax + dx * t + nx * off;
        const wz = ln.az + dz * t + nz * off;
        const dCor = sampleGrid(corridorGrid, wx, wz);
        if (dCor > 4.2) {
          const wy = surfaceHeight(wx, wz) - 1.2;
          const key = flankKeys[(li + k + (side > 0 ? 1 : 0)) % flankKeys.length];
          const sc = 3.2 + rng() * 2.0;
          const yaw = laneYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.45;
          pushInstance(key, wx, wy, wz, yaw, sc, sc * (0.9 + rng() * 0.4), sc);
          wallColliders.push({ x: wx, z: wz, radius: sc * 3.2 });
        }
      }
    }
  }

  // C) Massive Split-Level Divider Islands (separating Fork A & Fork B!)
  const islandKeys = ['hoodooIsland', 'dikeFins', 'faultCliff', 'pedestalRock', 'cleavedBoulder'];
  for (let i = 0; i < islandTargets.length; i++) {
    const it = islandTargets[i];
    const dCor = sampleGrid(corridorGrid, it.x, it.z);
    if (dCor > 1.5) {
      const wy = surfaceHeight(it.x, it.z) - 1.0;
      const key = islandKeys[i % islandKeys.length];
      const sc = it.scale;
      pushInstance(key, it.x, wy, it.z, rng() * Math.PI * 2, sc * 1.2, sc, sc * 1.2);
      wallColliders.push({ x: it.x, z: it.z, radius: sc * 4.2 });
    }
  }

  // D) Rock Formation 2.0 Boolean-Carved Cave Tunnel Chains along meandering & split segments!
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
    const scale = 2.95;
    const chamberSpacing = 46.0;

    for (let k = 0; k < 2; k++) {
      const offsetAlong = (k - 0.5) * chamberSpacing;
      const cx = baseX + fwdX * offsetAlong;
      const cz = baseZ + fwdZ * offsetAlong;
      const cy = surfaceHeight(cx, cz) - 0.6;
      pushInstance('caveTunnel', cx, cy, cz, yaw, scale, scale, scale);

      for (const side of [-1, 1]) {
        for (const zOff of [-12, 0, 12]) {
          wallColliders.push({
            x: cx + rightX * (side * 16.0) + fwdX * zOff,
            z: cz + rightZ * (side * 16.0) + fwdZ * zOff,
            radius: 5.8
          });
        }
      }
    }

    caveConfigs.push({
      cx: baseX,
      cz: baseZ,
      floorY: surfaceHeight(baseX, baseZ),
      fwdX,
      fwdZ,
      yaw
    });
  }

  // E) Giant Rock Formation 2.0 Sandstone Arches spanning bends & split forks!
  const archConfigs = [];
  for (let ai = 0; ai < archSegments.length; ai++) {
    const seg = archSegments[ai];
    const dirX = seg.b.x - seg.a.x;
    const dirZ = seg.b.z - seg.a.z;
    const cx = (seg.a.x + seg.b.x) * 0.5;
    const cz = (seg.a.z + seg.b.z) * 0.5;
    const cy = surfaceHeight(cx, cz) - 0.8;
    const yaw = Math.atan2(dirX, dirZ);
    const sc = 4.8 + rng() * 1.1;
    pushInstance('sandstoneArch', cx, cy, cz, yaw, sc, sc, sc);

    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      wallColliders.push({
        x: cx + rightX * (side * sc * 5.2),
        z: cz + rightZ * (side * sc * 5.2),
        radius: sc * 1.4
      });
    }

    archConfigs.push({ cx, cz, floorY: surfaceHeight(cx, cz), yaw, scale: sc });
  }

  // F) Outer Basin Rock Massifs filling wide expanses between split canyons
  const pocketKeys = ['cleavedBoulder', 'dikeFins', 'pedestalRock', 'hoodooIsland', 'faultCliff'];
  const pocketAttempts = Math.round(320 * lengthMult * widthMult);
  for (let i = 0; i < pocketAttempts; i++) {
    const cz = endZ + rng() * spanZ;
    const cx = (rng() - 0.5) * (halfW * 1.82);
    const dCor = sampleGrid(corridorGrid, cx, cz);
    if (dCor > 8.5) {
      const cy = surfaceHeight(cx, cz) - 0.9;
      const key = pocketKeys[Math.floor(rng() * pocketKeys.length)];
      const sc = 2.8 + rng() * 2.6;
      pushInstance(key, cx, cy, cz, rng() * Math.PI * 2, sc, sc * (0.85 + rng() * 0.5), sc);
      if (dCor < 26.0) {
        wallColliders.push({ x: cx, z: cz, radius: sc * 3.1 });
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
  // 4. VEHICLE WALL COLLISION & 5 CAMERA PRESETS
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
      name: '1 · Entrance',
      pos: new THREE.Vector3(entrancePos.x + 2.0, entrancePos.y + 6.5, entrancePos.z + 24.0),
      lookAt: new THREE.Vector3(waypoints[1].x, waypoints[1].y + 11.0, waypoints[1].z + 25.0)
    },
    {
      name: '2 · Cave System',
      pos: new THREE.Vector3(
        firstCave.cx - firstCave.fwdX * 42.0,
        firstCave.floorY + 5.4,
        firstCave.cz - firstCave.fwdZ * 42.0
      ),
      lookAt: new THREE.Vector3(
        firstCave.cx + firstCave.fwdX * 22.0,
        firstCave.floorY + 6.5,
        firstCave.cz + firstCave.fwdZ * 22.0
      )
    },
    {
      name: '3 · Twin Arches',
      pos: new THREE.Vector3(firstArch.cx - 8.0, firstArch.floorY + 7.5, firstArch.cz + 46.0),
      lookAt: new THREE.Vector3(firstArch.cx + 2.0, firstArch.floorY + 11.0, firstArch.cz - 12.0)
    },
    {
      name: '4 · Split Fork',
      pos: new THREE.Vector3(splitJunc.x, splitJunc.y + 34.0, splitJunc.z + 55.0),
      lookAt: new THREE.Vector3(splitJunc.x, splitJunc.y + 4.0, splitJunc.z - 140.0)
    },
    {
      name: '5 · Overhead Sea',
      pos: new THREE.Vector3(entrancePos.x, entrancePos.y + 11.0, entrancePos.z + 10.0),
      lookAt: new THREE.Vector3(entrancePos.x - 24.0, 38.0, entrancePos.z - 85.0)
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
