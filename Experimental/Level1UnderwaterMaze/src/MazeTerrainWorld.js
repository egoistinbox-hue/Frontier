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
} from './UnderwaterShaders.js';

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

let cachedRockLib = null;

/**
 * Bake and cache the Rock Formation 2.0 Pure-SDF asset library via RockFormationStackEngine.
 */
function buildRock2FormationLibrary() {
  if (cachedRockLib) return cachedRockLib;
  const bakeStarter = (starterId, resolution = 36, overrideFn = null) => {
    const doc = createDefaultRock2Document(starterId);
    if (overrideFn) overrideFn(doc);
    const compiled = compileRock2Stack(doc);
    return rock2MeshToBufferGeometry(bakeRock2StackQefMesh(compiled, { resolution, taubinPasses: 1 }));
  };

  // Custom Rock Formation 2.0 Boolean-Carved Cave Tunnel + Skylight Chimney + Side Portal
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
  const caveTunnelGeo = rock2MeshToBufferGeometry(bakeRock2StackQefMesh(caveCompiled, { resolution: 40, taubinPasses: 1 }));

  cachedRockLib = {
    cliffOutcrop: bakeStarter('stack-cliff-outcrop', 34),
    canyonOverhang: bakeStarter('stack-canyon-swall', 36),
    sandstoneArch: bakeStarter('stack-sandstone-arch', 36),
    faultCliff: bakeStarter('stack-conjugate-fault-cliff', 36),
    basaltWall: bakeStarter('stack-basalt-colonnade', 32),
    dikeFins: bakeStarter('stack-linear-dike-fins', 32),
    hoodooIsland: bakeStarter('stack-bryce-hoodoos', 32),
    cleavedBoulder: bakeStarter('stack-cleaved-jigsaw-monolith', 36),
    pedestalRock: bakeStarter('stack-pedestal-outcrop', 36),
    caveTunnel: caveTunnelGeo
  };
  return cachedRockLib;
}

/**
 * Level 1 Inverted Underwater Maze World (10× Longer & Wider Pure-SDF Rock Formation 2.0 Edition):
 * - ~3,400 m long (+Z South Entrance -> -Z North Exit) × ~290 m wide canyon basin.
 * - Multi-branching braided natural canyon corridors weaving around Rock Formation 2.0 islands,
 *   dike fins, basalt colonnades, sandstone arches, and Boolean-carved cave tunnel chains.
 * - Flat/plain-stone geological shading (zero vegetation, zero noisy textures).
 */
export function buildMazeTerrainWorld(sharedUniforms, config = {}) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.0), 0.35, 1.6);
  const widthMult = clamp(Number(config.widthMult ?? 1.0), 0.7, 1.6);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 22.0), 14.0, 32.0);
  const rng = createRng(seed).float;

  const group = new THREE.Group();
  const rockLib = buildRock2FormationLibrary();

  // 10× scale: 3,400 m long × 290 m wide at default 1.0×!
  const halfLen = Math.round(1700 * lengthMult);
  const halfW = Math.round(145 * widthMult);
  const startZ = halfLen - 45;
  const endZ = -halfLen + 45;
  const spanZ = startZ - endZ;

  // =========================================================================
  // 1. WIDE BRAIDED MULTI-BRANCH NATURAL MAZE GRAPH (+Z -> -Z)
  // =========================================================================
  const numSections = Math.max(18, Math.round(28 * lengthMult));
  const lanes = [];
  const caveConfigs = [];
  const archConfigs = [];
  const wallColliders = []; // { x, z, radius } for islands, canyon piers & cave side walls

  let prevCenter = { x: (rng() - 0.5) * 24, z: startZ, y: 0.4 };
  const waypoints = [{ ...prevCenter }];

  for (let s = 1; s <= numSections; s++) {
    const t = s / numSections;
    const z = startZ - t * spanZ;
    const sway = Math.sin(t * Math.PI * 5.2 + seed * 0.17) * (halfW * 0.36) + (rng() - 0.5) * 32.0;
    const nextCenter = {
      x: clamp(sway, -halfW * 0.52, halfW * 0.52),
      z,
      y: 0.4 + Math.sin(t * Math.PI * 4.2 + 0.6) * 2.2
    };
    waypoints.push(nextCenter);

    // Primary winding spine
    lanes.push({
      ax: prevCenter.x, az: prevCenter.z, ay: prevCenter.y,
      bx: nextCenter.x, bz: nextCenter.z, by: nextCenter.y,
      radius: corridorWidth * 0.64
    });

    // Wide left/right braided bypass branches (every section weaves around big Rock 2.0 islands!)
    const sideDir = s % 2 === 0 ? 1 : -1;
    const midZ = (prevCenter.z + nextCenter.z) * 0.5;
    const midX = (prevCenter.x + nextCenter.x) * 0.5;
    const loopSpread = sideDir * (corridorWidth * 2.0 + 18.0 + rng() * 26.0);
    const loopNode = {
      x: clamp(midX + loopSpread, -halfW * 0.78, halfW * 0.78),
      z: midZ + (rng() - 0.5) * 14.0,
      y: (prevCenter.y + nextCenter.y) * 0.5 + (rng() - 0.5) * 1.4
    };
    lanes.push({
      ax: prevCenter.x, az: prevCenter.z, ay: prevCenter.y,
      bx: loopNode.x, bz: loopNode.z, by: loopNode.y,
      radius: corridorWidth * 0.54
    });
    lanes.push({
      ax: loopNode.x, az: loopNode.z, ay: loopNode.y,
      bx: nextCenter.x, bz: nextCenter.z, by: nextCenter.y,
      radius: corridorWidth * 0.54
    });

    // Opposite secondary pocket canyon on every 3rd section for extra maze depth
    if (s % 3 === 1) {
      const oppSpread = -sideDir * (corridorWidth * 1.85 + 20.0 + rng() * 20.0);
      const oppNode = {
        x: clamp(midX + oppSpread, -halfW * 0.78, halfW * 0.78),
        z: midZ,
        y: (prevCenter.y + nextCenter.y) * 0.5 + 0.8
      };
      lanes.push({
        ax: prevCenter.x, az: prevCenter.z, ay: prevCenter.y,
        bx: oppNode.x, bz: oppNode.z, by: oppNode.y,
        radius: corridorWidth * 0.48
      });
      lanes.push({
        ax: oppNode.x, az: oppNode.z, ay: oppNode.y,
        bx: nextCenter.x, bz: nextCenter.z, by: nextCenter.y,
        radius: corridorWidth * 0.48
      });
    }

    prevCenter = nextCenter;
  }

  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  // =========================================================================
  // 2. BAKED SEABED HEIGHT & CORRIDOR GRID (290 m × 3,400 m)
  // =========================================================================
  const gridW = (halfW + 30) * 2;
  const gridL = (halfLen + 50) * 2;
  const gNx = 128;
  const gNz = 420;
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

      // Gently undulating seabed inside lanes; soft rising basin berm outside outer rim
      const dune = Math.sin(wx * 0.045 + wz * 0.025) * 0.55 + Math.cos(wx * 0.022 - wz * 0.038) * 0.45;
      const wallBlend = smoothstep(0.0, 26.0, bestCorridor);
      const rimLift = smoothstep(halfW * 0.78, halfW + 18.0, Math.abs(wx)) * 14.0;
      const y = laneFloorY + dune * (0.4 + 0.6 * wallBlend) + wallBlend * 6.5 + rimLift;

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

  function surfaceAt(x, z, refY = 0) {
    return surfaceHeight(x, z);
  }

  // Build flat/matte Seabed Terrain Mesh
  const segX = 128;
  const segZ = 560;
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
    aAO[i] = clamp(0.45 + 0.55 * (1.0 - smoothstep(0.0, 22.0, dCor)), 0.18, 1.0);
  }
  terrainGeo.setAttribute('aAO', new THREE.BufferAttribute(aAO, 1));
  terrainGeo.setAttribute('aTrackMask', new THREE.BufferAttribute(aTrack, 1));
  terrainGeo.computeVertexNormals();

  const terrainMat = createFlatSeabedMaterial(sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // =========================================================================
  // 3. POPULATE THE 3.4 KM × 290 M MAZE WITH TRUE ROCK FORMATION 2.0 MESHES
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

  // A) Continuous Outer Canyon Basin Walls along West & East rims (Rock 2.0 Cliff & Basalt Walls!)
  const wallKeys = ['cliffOutcrop', 'canyonOverhang', 'faultCliff', 'basaltWall'];
  const wallSteps = Math.round(86 * lengthMult);
  for (let i = 0; i <= wallSteps; i++) {
    const wz = startZ - (i / wallSteps) * spanZ;
    for (const side of [-1, 1]) {
      const wx = side * (halfW * 0.88 + (rng() - 0.5) * 26.0);
      const wy = surfaceHeight(wx, wz) - 1.5;
      const key = wallKeys[(i + (side > 0 ? 1 : 0)) % wallKeys.length];
      const yaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.6;
      const sc = 4.2 + rng() * 2.2;
      pushInstance(key, wx, wy, wz, yaw, sc * (1.0 + rng() * 0.4), sc * (0.95 + rng() * 0.45), sc);
    }
  }

  // B) Maze Divider Rock Islands (inside split-loops between main & bypass lanes!)
  const islandKeys = ['hoodooIsland', 'dikeFins', 'faultCliff', 'pedestalRock', 'cliffOutcrop', 'cleavedBoulder'];
  for (let s = 1; s <= numSections; s++) {
    const prevWp = waypoints[s - 1];
    const nextWp = waypoints[s];
    const sideDir = s % 2 === 0 ? 1 : -1;
    const midX = (prevWp.x + nextWp.x) * 0.5 + sideDir * (corridorWidth * 0.96 + 6.0);
    const midZ = (prevWp.z + nextWp.z) * 0.5;
    const dCor = sampleGrid(corridorGrid, midX, midZ);
    if (dCor > -2.0) {
      const wy = surfaceHeight(midX, midZ) - 0.8;
      const key = islandKeys[s % islandKeys.length];
      const sc = 3.2 + rng() * 1.8;
      const yaw = rng() * Math.PI * 2;
      pushInstance(key, midX, wy, midZ, yaw, sc, sc * (0.95 + rng() * 0.4), sc);
      wallColliders.push({ x: midX, z: midZ, radius: sc * 4.0 });
    }
  }

  // C) Rock Formation 2.0 Boolean-Carved Cave Tunnel Systems along the main spine!
  //    Each cave system chains 2–3 cave chambers end-to-end (~110–150 m drive-through tunnels!)
  const caveSections = [2, 6, 11, 16, 21, 25].filter((idx) => idx < waypoints.length - 1);
  for (let ci = 0; ci < caveSections.length; ci++) {
    const idx = caveSections[ci];
    const wpA = waypoints[idx];
    const wpB = waypoints[idx + 1];
    const dirX = wpB.x - wpA.x;
    const dirZ = wpB.z - wpA.z;
    const segLen = Math.hypot(dirX, dirZ) || 1;
    const yaw = Math.atan2(dirX, dirZ);

    const chamberCount = 2;
    const scale = 2.85;
    const chamberSpacing = 45.0;
    const midT = 0.5;
    const baseX = wpA.x + dirX * midT;
    const baseZ = wpA.z + dirZ * midT;
    const fwdX = dirX / segLen;
    const fwdZ = dirZ / segLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    for (let k = 0; k < chamberCount; k++) {
      const offsetAlong = (k - (chamberCount - 1) * 0.5) * chamberSpacing;
      const cx = baseX + fwdX * offsetAlong;
      const cz = baseZ + fwdZ * offsetAlong;
      const cy = surfaceHeight(cx, cz) - 0.6;
      pushInstance('caveTunnel', cx, cy, cz, yaw, scale, scale, scale);

      // Register left and right solid cave side walls while keeping center tunnel wide open!
      for (const side of [-1, 1]) {
        for (const zOff of [-12, 0, 12]) {
          wallColliders.push({
            x: cx + rightX * (side * 15.5) + fwdX * zOff,
            z: cz + rightZ * (side * 15.5) + fwdZ * zOff,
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

  // D) Giant Rock Formation 2.0 Sandstone Arches spanning across canyons!
  const archSections = [1, 4, 8, 13, 18, 23, 27].filter((idx) => idx < waypoints.length - 1);
  for (let ai = 0; ai < archSections.length; ai++) {
    const idx = archSections[ai];
    const wpA = waypoints[idx];
    const wpB = waypoints[idx + 1];
    const cx = (wpA.x + wpB.x) * 0.5;
    const cz = (wpA.z + wpB.z) * 0.5;
    const cy = surfaceHeight(cx, cz) - 0.8;
    const yaw = Math.atan2(wpB.x - wpA.x, wpB.z - wpA.z);
    const sc = 4.6 + rng() * 1.2;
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

    archConfigs.push({
      cx,
      cz,
      floorY: surfaceHeight(cx, cz),
      yaw,
      scale: sc
    });
  }

  // E) Scatter additional Rock Formation 2.0 Dike Fins, Fault Cliffs & Monoliths in outer pockets
  const pocketKeys = ['cleavedBoulder', 'dikeFins', 'pedestalRock', 'hoodooIsland', 'faultCliff'];
  const pocketAttempts = Math.round(240 * lengthMult * widthMult);
  for (let i = 0; i < pocketAttempts; i++) {
    const cz = endZ + rng() * spanZ;
    const cx = (rng() - 0.5) * (halfW * 1.78);
    const dCor = sampleGrid(corridorGrid, cx, cz);
    if (dCor > 4.5) {
      const cy = surfaceHeight(cx, cz) - 0.9;
      const key = pocketKeys[Math.floor(rng() * pocketKeys.length)];
      const sc = 2.6 + rng() * 2.4;
      pushInstance(key, cx, cy, cz, rng() * Math.PI * 2, sc, sc * (0.85 + rng() * 0.5), sc);
      if (dCor < 24.0) {
        wallColliders.push({ x: cx, z: cz, radius: sc * 3.1 });
      }
    }
  }

  // Build InstancedMeshes for all Rock Formation 2.0 archetypes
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
  // 4. VEHICLE WALL / CAVE-PIER COLLISION & 5 WIDE-WORLD CAMERA PRESETS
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

    // Soft basin outer boundary clamp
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
  const secondArch = archConfigs[Math.min(2, archConfigs.length - 1)] || firstArch;

  const presets = [
    {
      name: '1 · Entrance',
      pos: new THREE.Vector3(entrancePos.x + 2.0, entrancePos.y + 6.0, entrancePos.z + 24.0),
      lookAt: new THREE.Vector3(waypoints[1].x, waypoints[1].y + 12.0, waypoints[1].z + 30.0)
    },
    {
      name: '2 · Cave System',
      pos: new THREE.Vector3(
        firstCave.cx - firstCave.fwdX * 38.0,
        firstCave.floorY + 5.2,
        firstCave.cz - firstCave.fwdZ * 38.0
      ),
      lookAt: new THREE.Vector3(
        firstCave.cx + firstCave.fwdX * 22.0,
        firstCave.floorY + 6.5,
        firstCave.cz + firstCave.fwdZ * 22.0
      )
    },
    {
      name: '3 · Twin Arches',
      pos: new THREE.Vector3(firstArch.cx - 8.0, firstArch.floorY + 7.5, firstArch.cz + 48.0),
      lookAt: new THREE.Vector3(firstArch.cx + 2.0, firstArch.floorY + 11.0, firstArch.cz - 10.0)
    },
    {
      name: '4 · Wide Basin',
      pos: new THREE.Vector3(midWp.x - 42.0, midWp.y + 30.0, midWp.z + 95.0),
      lookAt: new THREE.Vector3(secondArch.cx, midWp.y + 5.0, midWp.z - 80.0)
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
