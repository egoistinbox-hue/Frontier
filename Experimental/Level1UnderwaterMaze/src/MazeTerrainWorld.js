import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { evaluateSparseSdf } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SparseSdfBrickGrid.js';
import { extractDualContourMesh, removeFloatingSpeckles } from '../../TerrainWorldEditor/Engine/RockCliff/Core/QefDualContour.js';
import { fbm3D, ridged3D, smin, smax, smoothstep, clamp, createRng } from '../../TerrainWorldEditor/Engine/RockCliff/Core/SpatialNoise3D.js';
import {
  createInvertedTerrainMaterial,
  createRockFormationMaterial,
  createCoralReefMaterial
} from './UnderwaterShaders.js';

function distToSeg2D(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 <= 1e-6) return { dist: Math.hypot(x - ax, z - az), t: 0 };
  const t = clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
  return { dist: Math.hypot(x - (ax + dx * t), z - (az + dz * t)), t };
}

function buildBufferGeoFromDualContour(raw) {
  const cleaned = removeFloatingSpeckles(raw.positions, raw.indices, raw.crease, 10);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(cleaned.positions, 3));
  geo.setIndex(new THREE.BufferAttribute(cleaned.indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural Level 1 Inverted Underwater Maze World:
 * - Coherent forward corridor flow (+Z South Entrance -> -Z North Exit) that weaves naturally
 *   around karst rock islands, twin-branch loops, elevated reef shelves, and deep canyon splits.
 * - Rock Formation 2.0 Pure-SDF caves (with skylight shafts for godrays), sweeping rock arches,
 *   and stratified limestone buttresses via SparseSdfBrickGrid + QefDualContour.
 * - Multi-species coral reef ecosystem (Acropora shelves, brain/anemone mounds, staghorn clusters).
 */
export function buildMazeTerrainWorld(sharedUniforms, config = {}) {
  const seed = Number(config.seed ?? 4107) || 4107;
  const lengthMult = clamp(Number(config.lengthMult ?? 1.45), 0.9, 2.5);
  const corridorWidth = clamp(Number(config.corridorWidth ?? 13.5), 9.0, 18.0);
  const coralDensity = clamp(Number(config.coralDensity ?? 1.0), 0.2, 2.0);
  const rng = createRng(seed).float;

  const group = new THREE.Group();
  const halfLen = Math.round(165 * lengthMult); // z from +halfLen to -halfLen
  const startZ = halfLen - 10;
  const endZ = -halfLen + 10;
  const spanZ = startZ - endZ;

  // =========================================================================
  // 1. BRAIDED FORWARD MAZE GRAPH (+Z -> -Z with natural weaving & islands)
  // =========================================================================
  const numSections = Math.max(5, Math.round(5 * lengthMult));
  const lanes = [];
  const pillars = [];
  const shelves = [];
  const caveConfigs = [];
  const archConfigs = [];

  // Primary sinuous spine + alternating braided split-loop branches
  let prevCenter = { x: (rng() - 0.5) * 10, z: startZ, y: 0.4 };
  const waypoints = [{ ...prevCenter }];

  for (let s = 1; s <= numSections; s++) {
    const t = s / numSections;
    const z = startZ - t * spanZ;
    const sway = Math.sin(t * Math.PI * 3.2 + seed * 0.13) * 18.0 + (rng() - 0.5) * 14.0;
    const nextCenter = {
      x: clamp(sway, -34, 34),
      z,
      y: 0.4 + Math.sin(t * Math.PI * 2.4 + 0.7) * 1.15
    };
    waypoints.push(nextCenter);

    // Main weaving spine segment
    lanes.push({
      ax: prevCenter.x, az: prevCenter.z, ay: prevCenter.y,
      bx: nextCenter.x, bz: nextCenter.z, by: nextCenter.y,
      radius: corridorWidth * 0.58,
      isMain: true
    });

    // Braided side bypass loop + central weaving karst island pillar!
    const sideDir = (s % 2 === 0 ? 1 : -1);
    const midZ = (prevCenter.z + nextCenter.z) * 0.5;
    const midX = (prevCenter.x + nextCenter.x) * 0.5;
    const loopOffset = sideDir * (corridorWidth * 1.55 + 5.5 + rng() * 5.0);
    const loopNode = {
      x: clamp(midX + loopOffset, -68, 68),
      z: midZ + (rng() - 0.5) * 6.0,
      y: (prevCenter.y + nextCenter.y) * 0.5 + (s % 3 === 0 ? 1.85 : 0.25)
    };

    lanes.push({
      ax: prevCenter.x, az: prevCenter.z, ay: prevCenter.y,
      bx: loopNode.x, bz: loopNode.z, by: loopNode.y,
      radius: corridorWidth * 0.48,
      isMain: false
    });
    lanes.push({
      ax: loopNode.x, az: loopNode.z, ay: loopNode.y,
      bx: nextCenter.x, bz: nextCenter.z, by: nextCenter.y,
      radius: corridorWidth * 0.48,
      isMain: false
    });

    // Karst Rock Island Pillar inside the split loop so the player MUST weave left or right!
    const islandX = midX + sideDir * (corridorWidth * 0.68);
    const islandR = 4.4 + rng() * 2.2;
    pillars.push({
      x: islandX,
      z: midZ,
      radius: islandR,
      height: 15.0 + rng() * 8.0,
      rotY: rng() * Math.PI * 2,
      kind: s % 3
    });

    // Optional mid-course coral reef terrace ledge (driveable ramp shelf on opposite flank)
    if (s < numSections) {
      shelves.push({
        x: clamp(midX - sideDir * (corridorWidth * 0.85), -65, 65),
        z: midZ,
        rx: 9.0,
        rz: 16.0,
        h: nextCenter.y + 1.8
      });
    }

    // Place Rock Formation 2.0 Skylight Caves & Arches on alternating sections
    if (s === 1 || s === Math.floor(numSections * 0.55) || s === numSections - 1) {
      caveConfigs.push({
        cx: midX + sideDir * 3.0,
        cz: midZ,
        floorY: (prevCenter.y + nextCenter.y) * 0.5,
        rotY: Math.atan2(nextCenter.x - prevCenter.x, prevCenter.z - nextCenter.z),
        width: corridorWidth * 2.25,
        length: 34.0,
        height: 18.5,
        skylightOffset: sideDir * 3.5,
        skylightR: 6.2 + rng() * 1.8
      });
    } else if (s === 2 || s === Math.floor(numSections * 0.78)) {
      archConfigs.push({
        cx: midX,
        cz: midZ,
        floorY: (prevCenter.y + nextCenter.y) * 0.5,
        rotY: Math.atan2(nextCenter.x - prevCenter.x, prevCenter.z - nextCenter.z),
        span: corridorWidth * 1.85,
        height: 15.5
      });
    }

    prevCenter = nextCenter;
  }

  // Entrance & Exit Apron plazas
  const entrancePos = waypoints[0];
  const exitPos = waypoints[waypoints.length - 1];

  // =========================================================================
  // 2. ANALYTIC MAZE HEIGHTFIELD + 2D SPATIAL GRID FOR FAST VEHICLE QUERIES
  // =========================================================================
  const GRID_MIN_X = -112;
  const GRID_MAX_X = 112;
  const GRID_MIN_Z = endZ - 48;
  const GRID_MAX_Z = startZ + 48;
  const GRID_SPAN_X = GRID_MAX_X - GRID_MIN_X;
  const GRID_SPAN_Z = GRID_MAX_Z - GRID_MIN_Z;

  function evalMazeFloorAndWall(x, z) {
    let minCorridorD = 999.0;
    let wSum = 0.0;
    let hSum = 0.0;
    let mainMask = 0.0;

    for (let i = 0; i < lanes.length; i++) {
      const L = lanes[i];
      const minZ = Math.min(L.az, L.bz) - 24;
      const maxZ = Math.max(L.az, L.bz) + 24;
      if (z < minZ || z > maxZ) continue;
      const { dist, t } = distToSeg2D(x, z, L.ax, L.az, L.bx, L.bz);
      const d = dist - L.radius;
      minCorridorD = smin(minCorridorD, d, 3.6);
      const w = 1.0 / (dist * dist + 2.0);
      hSum += (L.ay + (L.by - L.ay) * t) * w;
      wSum += w;
      if (d < 1.2) mainMask = Math.max(mainMask, smoothstep(1.2, -1.8, d));
    }

    // Entrance & exit reef plazas
    const dEnt = Math.hypot(x - entrancePos.x, z - (entrancePos.z + 10)) - 20.0;
    const dExt = Math.hypot(x - exitPos.x, z - (exitPos.z - 12)) - 22.0;
    minCorridorD = smin(minCorridorD, dEnt, 4.5);
    minCorridorD = smin(minCorridorD, dExt, 4.5);

    const floorBase = (wSum > 0 ? hSum / wSum : 0.4) + Math.sin(x * 0.12 + z * 0.08) * 0.18;

    // Weaving karst island obstacles slightly raise rock bases inside the corridor
    let islandLift = 0.0;
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      if (Math.abs(z - p.z) > 16) continue;
      const dp = Math.hypot(x - p.x, z - p.z) - p.radius * 0.85;
      if (dp < 3.5) {
        islandLift = Math.max(islandLift, smoothstep(3.5, -1.0, dp) * 4.2);
      }
    }

    // Towering stratified abyssal canyon walls rising cleanly outside the braided corridors (Image #4)
    const nWall = fbm3D(x * 0.042, 0.0, z * 0.042, 3, seed) * 3.8;
    const wallBlend = smoothstep(-0.6, 8.5, minCorridorD + nWall * 0.45);
    const terraceStep = Math.floor((wallBlend * 4.2 + nWall * 0.25)) * 0.65;
    const canyonWallH = wallBlend * (17.5 + ridged3D(x * 0.028, 0.0, z * 0.028, 3, seed + 17) * 9.5) + terraceStep * wallBlend;

    // Gentle side reef terraces
    let shelfLift = 0.0;
    for (let i = 0; i < shelves.length; i++) {
      const sh = shelves[i];
      if (Math.abs(z - sh.z) > sh.rz + 6) continue;
      const e = Math.hypot((x - sh.x) / sh.rx, (z - sh.z) / sh.rz);
      if (e < 1.35) {
        shelfLift = Math.max(shelfLift, smoothstep(1.35, 0.55, e) * 1.45);
      }
    }

    // North Abyssal Exit Drop-off
    const exitDrop = smoothstep(exitPos.z - 8.0, exitPos.z - 42.0, z) * -6.5;

    const y = floorBase + canyonWallH + islandLift + shelfLift + exitDrop;
    return { y, wallBlend, corridorD: minCorridorD, trackMask: mainMask * (1.0 - wallBlend) };
  }

  // Build Terrain Mesh + baked Grid Sampler (`surfaceHeight` / `surfaceAt`)
  const segX = 164;
  const segZ = Math.round(240 * lengthMult);
  const vCountX = segX + 1;
  const vCountZ = segZ + 1;
  const heightGrid = new Float32Array(vCountX * vCountZ);
  const corridorGrid = new Float32Array(vCountX * vCountZ);

  const terrainGeo = new THREE.PlaneGeometry(GRID_SPAN_X, GRID_SPAN_Z, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const aoArr = new Float32Array(posAttr.count);
  const trackArr = new Float32Array(posAttr.count);

  const centerZ = (GRID_MIN_Z + GRID_MAX_Z) * 0.5;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) + centerZ;
    posAttr.setZ(i, z);

    const sample = evalMazeFloorAndWall(x, z);
    posAttr.setY(i, sample.y);
    heightGrid[i] = sample.y;
    corridorGrid[i] = sample.corridorD;
    trackArr[i] = sample.trackMask;

    // Estimate ambient occlusion inside deep canyon pockets & cave roofs
    let ao = clamp(0.95 - sample.wallBlend * 0.25 + smoothstep(-2.0, 12.0, sample.y) * 0.15, 0.22, 1.0);
    for (let c = 0; c < caveConfigs.length; c++) {
      const cv = caveConfigs[c];
      const dz = Math.abs(z - cv.cz);
      const dx = Math.abs(x - cv.cx);
      if (dz < cv.length * 0.52 && dx < cv.width * 0.52) {
        const skyD = Math.hypot(x - (cv.cx + cv.skylightOffset), z - cv.cz);
        const underSky = smoothstep(cv.skylightR + 3.5, cv.skylightR - 2.0, skyD);
        ao = Math.min(ao, 0.26 + underSky * 0.72);
      }
    }
    aoArr[i] = ao;
  }

  terrainGeo.setAttribute('aAO', new THREE.BufferAttribute(aoArr, 1));
  terrainGeo.setAttribute('aTrackMask', new THREE.BufferAttribute(trackArr, 1));
  terrainGeo.computeVertexNormals();

  const terrainMat = createInvertedTerrainMaterial(sharedUniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  function sampleGrid(grid, x, z) {
    const fx = clamp(((x - GRID_MIN_X) / GRID_SPAN_X) * segX, 0, segX - 1e-4);
    const fz = clamp(((z - GRID_MIN_Z) / GRID_SPAN_Z) * segZ, 0, segZ - 1e-4);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const i00 = iz * vCountX + ix;
    const v00 = grid[i00];
    const v10 = grid[i00 + 1];
    const v01 = grid[i00 + vCountX];
    const v11 = grid[i00 + vCountX + 1];
    return (v00 + (v10 - v00) * tx) + ((v01 + (v11 - v01) * tx) - (v00 + (v10 - v00) * tx)) * tz;
  }

  function surfaceHeight(x, z) {
    return sampleGrid(heightGrid, x, z);
  }

  function surfaceAt(x, z, _curY) {
    return sampleGrid(heightGrid, x, z);
  }

  // =========================================================================
  // 3. ROCK FORMATION 2.0 PURE-SDF CAVES, SKYLIGHTS, ARCHES & PILLARS
  // =========================================================================
  const rockMat = createRockFormationMaterial(sharedUniforms);

  // 3A. Bake Karst Caves with Carved Skylights (QefDualContour + SparseSdfBrickGrid!)
  for (let ci = 0; ci < caveConfigs.length; ci++) {
    const cv = caveConfigs[ci];
    const halfW = cv.width * 0.56;
    const halfL = cv.length * 0.55;
    const minY = cv.floorY - 2.0;
    const maxY = cv.floorY + cv.height;

    const bounds = {
      minX: -halfW, maxX: halfW,
      minY: 0, maxY: cv.height + 2.0,
      minZ: -halfL, maxZ: halfL
    };

    const sdf = evaluateSparseSdf(bounds, 1.45, {
      positiveDisplacementBound: 2.2,
      negativeDisplacementBound: 2.8,
      evalMacro(wx, wy, wz) {
        // Outer karst massif dome
        const dOuter = Math.hypot(wx / (halfW * 0.96), (wy - 3.0) / (cv.height * 0.88), wz / (halfL * 0.94)) - 1.0;
        let dSolid = dOuter * 11.0;

        // Carve wide drivable main canyon passage along local Z (floor clearance >= 10m!)
        const bendX = Math.sin(wz * 0.08 + ci) * 2.2;
        const dTunnel = Math.hypot((wx - bendX) / (corridorWidth * 0.72), (wy - 3.6) / 7.8) - 1.0;
        const dPassage = dTunnel * 7.5;

        // Carve dramatic overhead skylight shaft for volumetric godrays!
        const dSky = Math.hypot(wx - cv.skylightOffset, wz) - cv.skylightR;

        // Cut interior cavity + skylight out of the solid karst dome
        const dCut = smin(dPassage, dSky, 2.2);
        dSolid = smax(dSolid, -dCut, 1.8);
        // Keep floor cut open below y = 1.2 so road surface stays seamlessly exposed
        dSolid = smax(dSolid, 1.4 - wy, 1.0);
        return dSolid;
      },
      evalFine(wx, wy, wz, dMacro) {
        const strata = Math.sin(wy * 1.45 + fbm3D(wx * 0.14, 0, wz * 0.14, 2, seed + ci) * 2.6) * 0.42;
        const crag = (fbm3D(wx * 0.18, wy * 0.18, wz * 0.18, 3, seed + ci * 13) - 0.5) * 2.1;
        return dMacro + strata + crag;
      }
    });

    const raw = extractDualContourMesh(sdf, { qefRegularization: 0.08 });
    if (raw.indices.length > 0) {
      const caveGeo = buildBufferGeoFromDualContour(raw);
      const caveMesh = new THREE.Mesh(caveGeo, rockMat);
      caveMesh.position.set(cv.cx, minY + 1.2, cv.cz);
      caveMesh.rotation.y = cv.rotY;
      caveMesh.castShadow = true;
      caveMesh.receiveShadow = true;
      group.add(caveMesh);
    }
  }

  // 3B. Bake Twin Rock Formation 2.0 Natural Arches!
  for (let ai = 0; ai < archConfigs.length; ai++) {
    const ar = archConfigs[ai];
    const halfSpan = ar.span * 0.72;
    const bounds = {
      minX: -halfSpan, maxX: halfSpan,
      minY: -1.0, maxY: ar.height + 2.0,
      minZ: -9.5, maxZ: 9.5
    };

    const sdf = evaluateSparseSdf(bounds, 1.15, {
      positiveDisplacementBound: 1.8,
      negativeDisplacementBound: 2.2,
      evalMacro(wx, wy, wz) {
        const rMaj = halfSpan * 0.76;
        const archCenterY = 2.0;
        const ring = Math.abs(Math.hypot(wx * 0.88, (wy - archCenterY) * 1.05) - rMaj) - 3.2;
        const depthCut = Math.abs(wz) - 3.8;
        const archD = smax(ring, depthCut, 1.4);
        return smax(archD, 0.2 - wy, 0.8);
      },
      evalFine(wx, wy, wz, dMacro) {
        const strata = Math.sin(wy * 1.8 + wz * 0.22) * 0.34;
        const relief = (fbm3D(wx * 0.24, wy * 0.24, wz * 0.24, 3, seed + 200 + ai) - 0.5) * 1.65;
        return dMacro + strata + relief;
      }
    });

    const raw = extractDualContourMesh(sdf, { qefRegularization: 0.06 });
    if (raw.indices.length > 0) {
      const archGeo = buildBufferGeoFromDualContour(raw);
      const archMesh = new THREE.Mesh(archGeo, rockMat);
      archMesh.position.set(ar.cx, ar.floorY - 0.8, ar.cz);
      archMesh.rotation.y = ar.rotY;
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      group.add(archMesh);
    }
  }

  // 3C. Bake 3 Stratified Rock Formation 2.0 Pillar/Boulder Archetypes & Instance along Maze Islands + Rim Cliffs
  const pillarArchetypes = [];
  for (let k = 0; k < 3; k++) {
    const sdf = evaluateSparseSdf(
      { minX: -6.5, maxX: 6.5, minY: 0, maxY: 16.0, minZ: -6.5, maxZ: 6.5 },
      0.92,
      {
        positiveDisplacementBound: 1.5,
        negativeDisplacementBound: 1.8,
        evalMacro(wx, wy, wz) {
          const hNorm = clamp(wy / 14.5, 0, 1);
          const taper = 1.0 - hNorm * (0.35 + k * 0.12) + Math.sin(hNorm * Math.PI * 2.5 + k) * 0.15;
          const r = Math.hypot(wx * (1.0 + 0.15 * k), wz * (1.12 - 0.10 * k)) - 3.8 * taper;
          const cap = Math.max(wy - 14.2, -wy + 0.1);
          return smax(r, cap, 1.1);
        },
        evalFine(wx, wy, wz, dMacro) {
          const strata = Math.sin(wy * 1.95 + k * 1.3) * 0.32;
          const rockN = (fbm3D(wx * 0.32, wy * 0.25, wz * 0.32, 3, seed + 500 + k) - 0.5) * 1.45;
          return dMacro + strata + rockN;
        }
      }
    );
    const raw = extractDualContourMesh(sdf, { qefRegularization: 0.07 });
    if (raw.indices.length > 0) {
      pillarArchetypes.push(buildBufferGeoFromDualContour(raw));
    }
  }

  // Instance island pillars + decorative cliff buttresses
  const pillarGroups = [[], [], []];
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    const yBase = surfaceHeight(p.x, p.z) - 2.6;
    const sXZ = p.radius / 3.6;
    const sY = p.height / 14.0;
    pillarGroups[p.kind % pillarArchetypes.length].push({
      pos: [p.x, yBase, p.z],
      rotY: p.rotY,
      scale: [sXZ, sY, sXZ]
    });
  }

  // Add stratified boulders along canyon edges for natural rock clutter
  const boulderCount = Math.round(52 * lengthMult);
  for (let b = 0; b < boulderCount; b++) {
    const bz = endZ + rng() * spanZ;
    const bx = (rng() - 0.5) * 145;
    const dCor = sampleGrid(corridorGrid, bx, bz);
    if (dCor > -1.0 && dCor < 14.0) {
      const by = surfaceHeight(bx, bz) - 0.8;
      const sc = 0.45 + rng() * 0.85;
      pillarGroups[b % pillarArchetypes.length].push({
        pos: [bx, by, bz],
        rotY: rng() * Math.PI * 2,
        scale: [sc * (0.9 + rng() * 0.5), sc * (0.4 + rng() * 0.55), sc * (0.9 + rng() * 0.5)]
      });
    }
  }

  for (let k = 0; k < pillarArchetypes.length; k++) {
    const items = pillarGroups[k];
    if (!items.length) continue;
    const im = new THREE.InstancedMesh(pillarArchetypes[k], rockMat, items.length);
    im.castShadow = true;
    im.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
  }

  // =========================================================================
  // 4. CORAL REEF ECOSYSTEM (Acropora Shelf Plates, Brain Mounds, Staghorns)
  // =========================================================================
  buildCoralReefs(group, sharedUniforms, {
    rng, lengthMult, coralDensity, startZ, endZ, spanZ,
    surfaceHeight, sampleGrid, corridorGrid, archConfigs, lanes, pillars
  });

  // =========================================================================
  // 5. VEHICLE WALL/PILLAR COLLISION & CAMERA BOOKMARKS
  // =========================================================================
  function resolveWallCollision(x, z, radius = 1.4) {
    let outX = x;
    let outZ = z;
    let hitWall = false;

    // Push back softly from weaving island rock pillars
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const dx = outX - p.x;
      const dz = outZ - p.z;
      const dist = Math.hypot(dx, dz);
      const minDist = p.radius * 0.92 + radius;
      if (dist < minDist && dist > 1e-4) {
        const push = (minDist - dist) / dist;
        outX += dx * push;
        outZ += dz * push;
        hitWall = true;
      }
    }

    // Keep inside canyon corridor walls using corridorGrid gradient!
    const dCor = sampleGrid(corridorGrid, outX, outZ);
    if (dCor > -0.6) {
      const eps = 1.2;
      const gx = sampleGrid(corridorGrid, outX + eps, outZ) - sampleGrid(corridorGrid, outX - eps, outZ);
      const gz = sampleGrid(corridorGrid, outX, outZ + eps) - sampleGrid(corridorGrid, outX, outZ - eps);
      const gLen = Math.hypot(gx, gz) || 1.0;
      const pushMag = (dCor + 0.6) * 0.72;
      outX -= (gx / gLen) * pushMag;
      outZ -= (gz / gLen) * pushMag;
      hitWall = true;
    }

    return { x: outX, z: outZ, hit: hitWall };
  }

  const midWp = waypoints[Math.floor(waypoints.length * 0.5)] || entrancePos;
  const firstCave = caveConfigs[0] || midWp;
  const firstArch = archConfigs[0] || midWp;

  const presets = [
    {
      name: '1 · Entrance',
      pos: new THREE.Vector3(entrancePos.x + 1.5, entrancePos.y + 4.4, entrancePos.z + 20),
      lookAt: new THREE.Vector3(waypoints[1].x, waypoints[1].y + 8.2, waypoints[1].z + 18)
    },
    {
      name: '2 · Skylight Cave',
      pos: new THREE.Vector3(firstCave.cx, firstCave.floorY + 3.2, firstCave.cz + 15.5),
      lookAt: new THREE.Vector3(firstCave.cx + firstCave.skylightOffset * 0.35, firstCave.floorY + 5.6, firstCave.cz - 8)
    },
    {
      name: '3 · Twin Arches',
      pos: new THREE.Vector3(firstArch.cx - 3.0, firstArch.floorY + 4.0, firstArch.cz + 23),
      lookAt: new THREE.Vector3(firstArch.cx + 1.0, firstArch.floorY + 7.2, firstArch.cz - 6)
    },
    {
      name: '4 · Reef Canyon',
      pos: new THREE.Vector3(midWp.x - 14, midWp.y + 15.5, midWp.z + 28),
      lookAt: new THREE.Vector3(midWp.x + 3, midWp.y + 3.0, midWp.z - 26)
    },
    {
      name: '5 · Ocean Ceiling',
      pos: new THREE.Vector3(entrancePos.x, entrancePos.y + 8.5, entrancePos.z + 12),
      lookAt: new THREE.Vector3(entrancePos.x - 14.0, 24.5, entrancePos.z - 34)
    }
  ];

  return {
    group,
    seed,
    entrancePos,
    exitPos,
    waypoints,
    pillars,
    caveConfigs,
    archConfigs,
    surfaceHeight,
    surfaceAt,
    resolveWallCollision,
    presets
  };
}

function buildCoralReefs(group, sharedUniforms, ctx) {
  const { rng, lengthMult, coralDensity, surfaceHeight, sampleGrid, corridorGrid, archConfigs, lanes, pillars } = ctx;

  // 1. Tabular Acropora Shelf Coral Geometry (disc plate with pale rim, Image #1 & #3)
  const shelfGeo = new THREE.CylinderGeometry(1.5, 0.35, 0.22, 18, 2);
  const sPos = shelfGeo.attributes.position;
  const sCol = new Float32Array(sPos.count * 3);
  const cShelfInner = new THREE.Color(0x6b5a34);
  const cShelfRim = new THREE.Color(0xd7f4ec);
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i), y = sPos.getY(i), z = sPos.getZ(i);
    const r = Math.hypot(x, z);
    const wave = Math.sin(Math.atan2(z, x) * 5.0) * 0.14;
    sPos.setX(i, x * (1.0 + wave));
    sPos.setZ(i, z * (1.0 + wave));
    if (y > 0) sPos.setY(i, y + Math.sin(r * 2.2) * 0.06);
    const rimT = smoothstep(0.65, 1.45, r);
    const c = cShelfInner.clone().lerp(cShelfRim, rimT);
    sCol[i * 3] = c.r; sCol[i * 3 + 1] = c.g; sCol[i * 3 + 2] = c.b;
  }
  shelfGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  shelfGeo.computeVertexNormals();

  // 2. Bulbous Brain / Anemone Mound Geometry (Image #1 bottom-left)
  const brainGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const bPos = brainGeo.attributes.position;
  const bCol = new Float32Array(bPos.count * 3);
  const cBrainLo = new THREE.Color(0x6a3418);
  const cBrainHi = new THREE.Color(0xe6be68);
  for (let i = 0; i < bPos.count; i++) {
    let x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
    const ridge = Math.sin(x * 7.5 + y * 5.0) * Math.cos(z * 7.5) * 0.12;
    const sc = 1.0 + ridge;
    if (y < 0) y *= 0.45;
    bPos.setXYZ(i, x * sc, y * sc * 0.78, z * sc);
    const hT = clamp(y * 0.8 + 0.35 + ridge * 2.0, 0, 1);
    const c = cBrainLo.clone().lerp(cBrainHi, hT);
    bCol[i * 3] = c.r; bCol[i * 3 + 1] = c.g; bCol[i * 3 + 2] = c.b;
  }
  brainGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  brainGeo.computeVertexNormals();

  // 3. Branching Staghorn Coral Cluster (vivid pink/magenta/coral antlers, Image #1 & #5)
  const stagGeos = [];
  const branchMat = new THREE.Matrix4();
  const cStagBase = new THREE.Color(0xa82248);
  const cStagTip = new THREE.Color(0xff7ba8);
  for (let b = 0; b < 5; b++) {
    const g = new THREE.ConeGeometry(0.18, 1.65 + (b % 2) * 0.45, 7, 3);
    g.translate(0, 0.82, 0);
    const ang = (b / 5) * Math.PI * 2;
    const tilt = b === 0 ? 0.08 : 0.48;
    branchMat.makeRotationFromEuler(new THREE.Euler(Math.sin(ang) * tilt, 0, Math.cos(ang) * tilt));
    g.applyMatrix4(branchMat);
    const gp = g.attributes.position;
    const gc = new Float32Array(gp.count * 3);
    for (let i = 0; i < gp.count; i++) {
      const t = clamp(gp.getY(i) / 1.75, 0, 1);
      const col = cStagBase.clone().lerp(cStagTip, t);
      gc[i * 3] = col.r; gc[i * 3 + 1] = col.g; gc[i * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(gc, 3));
    stagGeos.push(g);
  }
  const mergedStag = mergeSimpleGeometries(stagGeos);

  const shelfMat = createCoralReefMaterial(sharedUniforms, { roughness: 0.56, emissiveGlow: 0.24 });
  const brainMat = createCoralReefMaterial(sharedUniforms, { roughness: 0.64, emissiveGlow: 0.20 });
  const stagMat = createCoralReefMaterial(sharedUniforms, { roughness: 0.50, emissiveGlow: 0.34 });

  const shelfMatrices = [];
  const shelfColors = [];
  const brainMatrices = [];
  const stagMatrices = [];
  const stagColors = [];

  const dummy = new THREE.Object3D();

  function placeCoralAt(cx, cz, forceShelfBias = 0) {
    const cy = surfaceHeight(cx, cz);
    if (cy > 14.0) return;
    const kind = rng() - forceShelfBias * 0.2;
    if (kind < 0.40) {
      const sc = 1.05 + rng() * 1.65;
      dummy.position.set(cx, cy + 0.42 + rng() * 0.85, cz);
      dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
      dummy.scale.set(sc, sc * (0.75 + rng() * 0.45), sc);
      dummy.updateMatrix();
      shelfMatrices.push(dummy.matrix.clone());
      const tint = rng() < 0.42 ? new THREE.Color(0xff84a8) : (rng() < 0.5 ? new THREE.Color(0x98f2d8) : new THREE.Color(0xf6be8c));
      shelfColors.push(tint);
    } else if (kind < 0.72) {
      const sc = 0.95 + rng() * 1.45;
      dummy.position.set(cx, cy + 0.15, cz);
      dummy.rotation.set((rng() - 0.5) * 0.24, rng() * Math.PI * 2, (rng() - 0.5) * 0.24);
      dummy.scale.set(sc * (0.9 + rng() * 0.35), sc * 0.85, sc * (0.9 + rng() * 0.35));
      dummy.updateMatrix();
      brainMatrices.push(dummy.matrix.clone());
    } else {
      const sc = 1.05 + rng() * 1.55;
      dummy.position.set(cx, cy - 0.06, cz);
      dummy.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
      dummy.scale.set(sc, sc * (0.9 + rng() * 0.5), sc);
      dummy.updateMatrix();
      stagMatrices.push(dummy.matrix.clone());
      const stCol = rng() < 0.48 ? new THREE.Color(0xff6b9e) : (rng() < 0.5 ? new THREE.Color(0xff8448) : new THREE.Color(0x46e6cc));
      stagColors.push(stCol);
    }
  }

  // Place dense reef gardens directly along every maze corridor flank!
  const perLane = Math.round(18 * coralDensity);
  for (let li = 0; li < lanes.length; li++) {
    const ln = lanes[li];
    const dx = ln.bx - ln.ax;
    const dz = ln.bz - ln.az;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    for (let k = 0; k < perLane; k++) {
      const t = rng();
      const side = rng() < 0.5 ? 1 : -1;
      const offset = side * (ln.radius * (0.68 + rng() * 0.68));
      const cx = ln.ax + dx * t + nx * offset;
      const cz = ln.az + dz * t + nz * offset;
      const dCor = sampleGrid(corridorGrid, cx, cz);
      if (dCor > -1.8 && dCor < 9.5) {
        placeCoralAt(cx, cz, 0.1);
      }
    }
  }

  // Ring every karst rock island pillar with vibrant reef colonies!
  for (let pi = 0; pi < pillars.length; pi++) {
    const p = pillars[pi];
    const ringCount = Math.round(9 * coralDensity * lengthMult * 0.75);
    for (let k = 0; k < ringCount; k++) {
      const ang = (k / ringCount) * Math.PI * 2 + rng() * 0.4;
      const r = p.radius * (0.95 + rng() * 0.55);
      placeCoralAt(p.x + Math.cos(ang) * r, p.z + Math.sin(ang) * r, 0.15);
    }
  }

  // Hang salmon-pink coral shelves under the arches (Image #3!)
  for (let a = 0; a < archConfigs.length; a++) {
    const ar = archConfigs[a];
    for (let k = 0; k < 14; k++) {
      const ang = (k / 13 - 0.5) * 2.1;
      const ax = ar.cx + Math.sin(ang) * ar.span * 0.56;
      const ay = ar.floorY + 5.2 + Math.cos(ang) * 5.2;
      const az = ar.cz + (rng() - 0.5) * 4.5;
      dummy.position.set(ax, ay, az);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const sc = 1.05 + rng() * 1.1;
      dummy.scale.set(sc, sc * 0.78, sc);
      dummy.updateMatrix();
      shelfMatrices.push(dummy.matrix.clone());
      shelfColors.push(new THREE.Color(0xff7898));
    }
  }

  addInstancedCoral(group, shelfGeo, shelfMat, shelfMatrices, shelfColors);
  addInstancedCoral(group, brainGeo, brainMat, brainMatrices, null);
  addInstancedCoral(group, mergedStag, stagMat, stagMatrices, stagColors);
}

function addInstancedCoral(group, geo, mat, matrices, colors) {
  if (!matrices.length) return;
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  im.castShadow = true;
  im.receiveShadow = true;
  for (let i = 0; i < matrices.length; i++) {
    im.setMatrixAt(i, matrices[i]);
    if (colors) im.setColorAt(i, colors[i]);
  }
  im.instanceMatrix.needsUpdate = true;
  if (colors && im.instanceColor) im.instanceColor.needsUpdate = true;
  group.add(im);
}

function mergeSimpleGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const gp = g.attributes.position;
    const gn = g.attributes.normal;
    const gc = g.attributes.color;
    pos.set(gp.array, vOff * 3);
    if (gn) nrm.set(gn.array, vOff * 3);
    if (gc) col.set(gc.array, vOff * 3);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
      iOff += gi.length;
    } else {
      for (let k = 0; k < gp.count; k++) idx[iOff + k] = k + vOff;
      iOff += gp.count;
    }
    vOff += gp.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeVertexNormals();
  return out;
}
