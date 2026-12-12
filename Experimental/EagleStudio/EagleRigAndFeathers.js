import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { EAGLE_MESH_MANIFEST } from './EagleMeshManifest.js';

/**
 * Deterministic seeded PRNG so the 2,400+ layered feathers coat the Eagle identically every run.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a clean, realistic tapered bird-feather plume geometry (fur-like overlapping feather card
 * with central quill camber, soft organic vane profile, notched barb tip, root at (0,0,0) extending along -Z).
 */
function createRealFeatherPlumeGeometry() {
  const segs = 5;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = quill root, 1 = feather tip
    const z = -t; // unit length 1.0 along -Z (scaled per-instance!)
    // Realistic oval/teardrop raptor feather vane profile:
    // Narrow quill base -> full plush mid-vane -> graceful rounded-tapered tip!
    const wCurve = Math.sin(Math.pow(t, 0.65) * Math.PI) * (0.45 + 0.55 * (1.0 - 0.12 * t));
    const halfW = 0.24 * wCurve;
    const archY = Math.sin(t * Math.PI) * 0.065;
    const ridgeY = archY + 0.018 * (1.0 - t * 0.7);
    const edgeY = archY - 0.014 * Math.sin(t * Math.PI);

    positions.push(-halfW, edgeY, z);
    positions.push(0.0,    ridgeY, z);
    positions.push(+halfW, edgeY, z);

    uvs.push(0.0, t);
    uvs.push(0.5, t);
    uvs.push(1.0, t);

    if (i < segs) {
      const r0 = i * 3;
      const r1 = (i + 1) * 3;
      indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function decodePartGeometry(arrayBuffer, meta) {
  const qVerts = new Int16Array(arrayBuffer, meta.vOff, meta.vCount * 3);
  const indices = new Uint16Array(arrayBuffer, meta.iOff, meta.iCount);
  const positions = new Float32Array(meta.vCount * 3);
  const [mx, my, mz] = meta.min;
  const [sx, sy, sz] = meta.span;
  for (let i = 0; i < meta.vCount; i++) {
    positions[i * 3]     = mx + ((qVerts[i * 3] + 32767.0) / 65534.0) * sx;
    positions[i * 3 + 1] = my + ((qVerts[i * 3 + 1] + 32767.0) / 65534.0) * sy;
    positions[i * 3 + 2] = mz + ((qVerts[i * 3 + 2] + 32767.0) / 65534.0) * sz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a GPU-animated InstancedMesh feather coat from an array of feather descriptors:
 *   each item: { pos: Vector3, dir: Vector3, normal: Vector3, len, wid, role, shade, phase, flex }
 */
function buildInstancedFeatherLayer(parentGroup, featherList, plumeGeo, animMat, theme) {
  const count = featherList.length;
  if (count === 0) return null;

  // Clone geometry so each InstancedMesh carries its own per-instance aPhase & aFlex attributes!
  const geo = plumeGeo.clone();
  const phases = new Float32Array(count);
  const flexes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    phases[i] = featherList[i].phase;
    flexes[i] = featherList[i].flex;
  }
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  geo.setAttribute('aFlex', new THREE.InstancedBufferAttribute(flexes, 1));

  const mesh = new THREE.InstancedMesh(geo, animMat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const mat4 = new THREE.Matrix4();
  const xAxis = new THREE.Vector3();
  const yAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const f = featherList[i];
    // Feather geometry extends along -Z, so local +Z = -f.dir (opposite trailing direction), local +Y = outward normal!
    zAxis.copy(f.dir).normalize().negate();
    yAxis.copy(f.normal).normalize();
    xAxis.crossVectors(yAxis, zAxis);
    if (xAxis.lengthSq() < 1e-5) xAxis.set(1, 0, 0);
    xAxis.normalize();
    yAxis.crossVectors(zAxis, xAxis).normalize();

    mat4.makeBasis(xAxis, yAxis, zAxis);
    dummy.position.copy(f.pos);
    dummy.quaternion.setFromRotationMatrix(mat4);
    dummy.scale.set(f.wid, f.len * 0.75, f.len);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;

  const tmpCol = new THREE.Color();
  function recolor(t) {
    for (let i = 0; i < count; i++) {
      const f = featherList[i];
      const hex = t[f.role] ?? t.featherBody;
      tmpCol.setHex(hex);
      // Subtle flat natural plumage depth per feather so individual overlapping plumes read clearly!
      tmpCol.multiplyScalar(f.shade);
      mesh.setColorAt(i, tmpCol);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  recolor(theme);

  parentGroup.add(mesh);
  return { mesh, count, recolor };
}

/**
 * Samples `targetCount` overlapping fur-like real feathers directly onto a BufferGeometry's
 * actual surface triangles (area-weighted barycentric sampling), flowing cleanly backward
 * along the anatomical plumage stream (head -> neck -> chest/back -> tail)!
 */
function sampleSurfaceFeathers(sourceGeo, targetCount, rng, opts) {
  const posAttr = sourceGeo.attributes.position;
  const idx = sourceGeo.index;
  const triCount = idx ? idx.count / 3 : posAttr.count / 3;

  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();

  // Build CDF of triangle areas
  const areas = new Float32Array(triCount);
  let totalArea = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    vA.fromBufferAttribute(posAttr, i0);
    vB.fromBufferAttribute(posAttr, i1);
    vC.fromBufferAttribute(posAttr, i2);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    const a = nrm.crossVectors(e1, e2).length() * 0.5;
    totalArea += a;
    areas[t] = totalArea;
  }
  if (totalArea <= 1e-6) return [];

  const list = [];
  const pt = new THREE.Vector3();
  const flowDir = new THREE.Vector3();

  for (let k = 0; k < targetCount; k++) {
    // Binary search area-weighted triangle
    const r = rng() * totalArea;
    let lo = 0, hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (areas[mid] < r) lo = mid + 1; else hi = mid;
    }
    const i0 = idx ? idx.getX(lo * 3) : lo * 3;
    const i1 = idx ? idx.getX(lo * 3 + 1) : lo * 3 + 1;
    const i2 = idx ? idx.getX(lo * 3 + 2) : lo * 3 + 2;
    vA.fromBufferAttribute(posAttr, i0);
    vB.fromBufferAttribute(posAttr, i1);
    vC.fromBufferAttribute(posAttr, i2);

    let r1 = rng(), r2 = rng();
    if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
    pt.set(0, 0, 0).addScaledVector(vA, 1 - r1 - r2).addScaledVector(vB, r1).addScaledVector(vC, r2);

    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    nrm.crossVectors(e1, e2).normalize();
    // Ensure normal points outward from body centerline (0, 0, pt.z)
    const outHint = new THREE.Vector3(pt.x, pt.y + 0.05, 0);
    if (nrm.dot(outHint) < 0) nrm.negate();

    // Skip beak tip and eye sockets so face features stay razor sharp!
    if (opts.skipBeakAndEyes && pt.z > 1.58 && pt.y > 0.02 && Math.abs(pt.x) < 0.24) continue;

    // Anatomical feather flow direction: sweeps backward (-Z) & slightly outward along surface tangent!
    flowDir.set(pt.x * 0.16, -0.05, -1.0).normalize();
    // Project onto surface tangent plane + lift slightly outward (shingled fur-like overlap angle ~14°!)
    flowDir.addScaledVector(nrm, -flowDir.dot(nrm));
    if (flowDir.lengthSq() < 1e-4) flowDir.set(0, 0, -1);
    flowDir.normalize().addScaledVector(nrm, opts.shingleLift ?? 0.22).normalize();

    const cfg = opts.classify(pt, nrm, rng);
    if (!cfg) continue;

    list.push({
      pos: pt.clone().addScaledVector(nrm, 0.008),
      dir: flowDir.clone(),
      normal: nrm.clone(),
      len: cfg.len,
      wid: cfg.wid,
      role: cfg.role,
      shade: 0.86 + rng() * 0.26,
      phase: rng(),
      flex: cfg.flex,
    });
  }
  return list;
}

/**
 * Generates dense, layered, fur-like overlapping feather coats across EVERY wing & tail segment
 * PLUS the entire body, head, neck, chest, and leg thighs (~2,450 individual animated feathers!).
 */
function buildCompleteRealFeatherCoat(rig, rawGeos, animMat, theme) {
  const rng = mulberry32(20261210);
  const plumeGeo = createRealFeatherPlumeGeometry();
  const layers = [];

  // ---------------------------------------------------------------------------
  // 1) DENSE BODY, HEAD, NECK, BREAST & MANTLE PLUMAGE (~1,100 surface-hugged feathers!)
  // ---------------------------------------------------------------------------
  const bodyFeathers = [];
  if (rawGeos.bodyPlumage) {
    bodyFeathers.push(...sampleSurfaceFeathers(rawGeos.bodyPlumage, 1380, rng, {
      skipBeakAndEyes: true,
      shingleLift: 0.20,
      classify: (pt, nrm, rnd) => {
        // Head & Crown (z > 1.24): fine tight velvety head plumage + swept brow crest!
        if (pt.z > 1.22) {
          const isCrown = pt.y > 0.28;
          return {
            len: isCrown ? (0.24 + rnd() * 0.14) : (0.14 + rnd() * 0.08),
            wid: isCrown ? 0.34 : 0.24,
            role: 'featherHead',
            flex: isCrown ? 0.95 : 0.42,
          };
        }
        // Neck Ruff / Hackle Collar (0.78 < z <= 1.22): lush shingled golden/white hackles!
        if (pt.z > 0.78) {
          return {
            len: 0.28 + rnd() * 0.14,
            wid: 0.44,
            role: pt.z > 0.95 ? 'featherHead' : 'featherCovert',
            flex: 0.72,
          };
        }
        // Upper Back Mantle & Chest: dense plush overlapping raptor feathers!
        return {
          len: 0.34 + rnd() * 0.18,
          wid: 0.56,
          role: pt.y > 0.05 ? 'featherCovert' : 'featherBody',
          flex: 0.65,
        };
      },
    }));
  }
  if (rawGeos.bodyFace) {
    bodyFeathers.push(...sampleSurfaceFeathers(rawGeos.bodyFace, 240, rng, {
      skipBeakAndEyes: true,
      shingleLift: 0.16,
      classify: (pt, nrm, rnd) => ({
        len: 0.15 + rnd() * 0.08,
        wid: 0.24,
        role: 'featherHead',
        flex: 0.45,
      }),
    }));
  }
  layers.push(buildInstancedFeatherLayer(rig.bodyGroup, bodyFeathers, plumeGeo, animMat, theme));

  // ---------------------------------------------------------------------------
  // 2) FEATHERED UPPER THIGH "TROUSERS" ON LEFT & RIGHT LEGS (~110 feathers per leg)
  // ---------------------------------------------------------------------------
  for (const [legKey, legGroup] of [['legLeftArmor', rig.legL], ['legRightArmor', rig.legR]]) {
    if (!rawGeos[legKey]) continue;
    const legF = sampleSurfaceFeathers(rawGeos[legKey], 120, rng, {
      skipBeakAndEyes: false,
      shingleLift: 0.24,
      classify: (pt, nrm, rnd) => {
        // Only feather the upper thigh (y > -0.45 relative to hip pivot), keep scaly golden lower tarsus & talons bare!
        if (pt.y < -0.45) return null;
        return { len: 0.24 + rnd() * 0.10, wid: 0.38, role: 'featherBody', flex: 0.58 };
      },
    });
    const lyr = buildInstancedFeatherLayer(legGroup, legF, plumeGeo, animMat, theme);
    if (lyr) layers.push(lyr);
  }

  // ---------------------------------------------------------------------------
  // 3) LAYERED SHINGLED INNER WING COVERTS & SECONDARIES (~420 feathers per wing!)
  // ---------------------------------------------------------------------------
  for (const side of [-1, +1]) {
    const innerGroup = side < 0 ? rig.wingInnerL : rig.wingInnerR;
    const innerList = [];
    // Inner wing spans |x| from 0.0 .. 1.90 relative to wingInner shoulder pivot
    const rows = [
      // Row 0: Leading-edge plush lesser coverts (top & bottom)
      { count: 48, zOff: +0.34, len: 0.40, wid: 0.54, role: 'featherCovert', flex: 0.55, sweep: 0.14 },
      // Row 1: Median coverts overlapping Row 0
      { count: 42, zOff: +0.16, len: 0.56, wid: 0.66, role: 'featherCovert', flex: 0.72, sweep: 0.12 },
      // Row 2: Greater coverts bridging into flight feathers
      { count: 34, zOff: -0.04, len: 0.74, wid: 0.74, role: 'featherSecondary', flex: 0.92, sweep: 0.10 },
      // Row 3: Broad trailing secondary flight plumes!
      { count: 26, zOff: -0.24, len: 1.05, wid: 0.88, role: 'featherSecondary', flex: 1.25, sweep: 0.08 },
    ];
    for (const faceY of [+0.055, -0.045]) {
      for (const row of rows) {
        const isBottom = faceY < 0;
        const nCount = isBottom ? Math.round(row.count * 0.65) : row.count;
        for (let i = 0; i < nCount; i++) {
          const u = (i + 0.5) / nCount; // 0 = shoulder, 1 = elbow/wrist
          const lx = side * (u * 1.92);
          const lz = row.zOff + (1 - u) * 0.14 + (rng() - 0.5) * 0.06;
          const ly = faceY + (rng() - 0.5) * 0.02;
          const dir = new THREE.Vector3(side * row.sweep, isBottom ? -0.08 : 0.12, -1.0).normalize();
          const nrm = new THREE.Vector3(0, isBottom ? -1 : 1, 0);
          innerList.push({
            pos: new THREE.Vector3(lx, ly, lz),
            dir,
            normal: nrm,
            len: row.len * (0.92 + rng() * 0.18),
            wid: row.wid * (0.90 + rng() * 0.20),
            role: row.role,
            shade: (isBottom ? 0.80 : 0.90) + rng() * 0.22,
            phase: u * 0.8 + rng() * 0.35,
            flex: row.flex,
          });
        }
      }
    }
    layers.push(buildInstancedFeatherLayer(innerGroup, innerList, plumeGeo, animMat, theme));

    // -------------------------------------------------------------------------
    // 4) OUTER WING COVERTS, PRIMARIES & SLOTTED WINGTIP FINGERS (~260 feathers per wing!)
    // -------------------------------------------------------------------------
    const outerGroup = side < 0 ? rig.wingOuterL : rig.wingOuterR;
    const outerList = [];
    const oRows = [
      { count: 26, zOff: +0.26, len: 0.38, wid: 0.48, role: 'featherCovert',   flex: 0.65 },
      { count: 22, zOff: +0.08, len: 0.62, wid: 0.62, role: 'featherSecondary', flex: 0.95 },
      { count: 18, zOff: -0.10, len: 1.05, wid: 0.78, role: 'featherPrimary',   flex: 1.45 },
    ];
    for (const faceY of [+0.045, -0.04]) {
      const isBottom = faceY < 0;
      for (const row of oRows) {
        const nCount = isBottom ? Math.round(row.count * 0.6) : row.count;
        for (let i = 0; i < nCount; i++) {
          const u = (i + 0.5) / nCount; // 0 = wrist, 1 = wingtip (~2.35m)
          const lx = side * (u * 2.18);
          const lz = row.zOff - u * 0.22 + (rng() - 0.5) * 0.05;
          // Outward primary feathers fan progressively toward wingtip!
          const fanX = side * (0.12 + u * 0.72);
          const dir = new THREE.Vector3(fanX, isBottom ? -0.06 : 0.10, -(1.0 - u * 0.52)).normalize();
          outerList.push({
            pos: new THREE.Vector3(lx, faceY, lz),
            dir,
            normal: new THREE.Vector3(0, isBottom ? -1 : 1, 0),
            len: row.len * (1.05 - u * 0.16) * (0.94 + rng() * 0.14),
            wid: row.wid * (0.92 + rng() * 0.16),
            role: row.role,
            shade: (isBottom ? 0.82 : 0.92) + rng() * 0.18,
            phase: 0.4 + u * 0.9 + rng() * 0.25,
            flex: row.flex * (0.85 + u * 0.45),
          });
        }
      }
    }
    // 7 Long Graceful Slotted Wingtip "Finger" Primary Plumes at the very wingtip!
    for (let f = 0; f < 7; f++) {
      const t = f / 6;
      const tipX = side * (1.88 + (1 - Math.abs(t - 0.35)) * 0.42);
      const tipZ = 0.24 - t * 0.62;
      const fanAng = 0.12 + t * 0.75; // 0 = almost pure sideways, 1 = swept back
      const dir = new THREE.Vector3(side * Math.cos(fanAng), 0.14 + (1 - t) * 0.12, -Math.sin(fanAng)).normalize();
      outerList.push({
        pos: new THREE.Vector3(tipX, 0.02, tipZ),
        dir,
        normal: new THREE.Vector3(0, 1, 0),
        len: 1.48 - t * 0.28,
        wid: 0.76,
        role: 'featherPrimary',
        shade: 0.92 + (f % 2) * 0.10,
        phase: 0.7 + t * 0.5,
        flex: 1.85, // Tips flex & flutter visibly in the air!
      });
    }
    layers.push(buildInstancedFeatherLayer(outerGroup, outerList, plumeGeo, animMat, theme));
  }

  // ---------------------------------------------------------------------------
  // 5) LAYERED FANNED TAIL COVERTS & PLUMES (~115 feathers on tailGroup!)
  // ---------------------------------------------------------------------------
  const tailList = [];
  for (let row = 0; row < 3; row++) {
    const count = 13 + row * 4;
    const zPos = -0.02 - row * 0.22;
    const len = row === 2 ? 1.42 : (0.58 + row * 0.28);
    const wid = row === 2 ? 0.96 : 0.68;
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * 2 - 1; // -1..+1 fan
      const fanYaw = u * 0.54;
      const dir = new THREE.Vector3(Math.sin(fanYaw), 0.04, -Math.cos(fanYaw)).normalize();
      tailList.push({
        pos: new THREE.Vector3(u * (0.28 + row * 0.14), 0.06 - row * 0.02, zPos),
        dir,
        normal: new THREE.Vector3(0, 1, 0),
        len: len * (1.0 - Math.abs(u) * 0.14),
        wid,
        role: row === 0 ? 'featherCovert' : 'featherTail',
        shade: 0.90 + rng() * 0.16,
        phase: 0.5 + Math.abs(u) * 0.5 + rng() * 0.2,
        flex: row === 2 ? 1.35 : 0.70,
      });
    }
  }
  layers.push(buildInstancedFeatherLayer(rig.tailGroup, tailList, plumeGeo, animMat, theme));

  const validLayers = layers.filter(Boolean);
  const totalInstancedFeathers = validLayers.reduce((s, l) => s + l.count, 0);
  return {
    layers: validLayers,
    totalInstancedFeathers,
    recolorAll: (newTheme) => {
      for (const lyr of validLayers) lyr.recolor(newTheme);
    },
  };
}

/**
 * Adds animated articulated claw toes to each foot so talons visibly OPEN WIDE on approach,
 * CLAMP SHUT onto trucks/boulders, and GRIP firmly onto the Mountain Peak crag while perched!
 */
function buildArticulatedClawExtenders(legGroup, side, mats) {
  const clawHolder = new THREE.Group();
  clawHolder.position.set(0, -1.06, -0.14);
  legGroup.add(clawHolder);

  const claws = [];
  const clawAngles = [
    { yaw: -0.45 },
    { yaw: 0.0 },
    { yaw: +0.45 },
    { yaw: Math.PI },
  ];

  const seg1Geo = new THREE.CylinderGeometry(0.042, 0.032, 0.34, 7);
  seg1Geo.translate(0, -0.17, 0);
  const tipGeo = new THREE.ConeGeometry(0.034, 0.26, 7);
  tipGeo.rotateX(Math.PI);
  tipGeo.translate(0, -0.13, 0);

  for (const cfg of clawAngles) {
    const pivot = new THREE.Group();
    pivot.rotation.y = cfg.yaw;
    const upper = new THREE.Mesh(seg1Geo, mats.legGold);
    upper.rotation.x = 0.52;
    const tipPivot = new THREE.Group();
    tipPivot.position.set(0, -0.32, 0);
    const tip = new THREE.Mesh(tipGeo, mats.talonObsidian);
    tip.rotation.x = -0.68;
    tipPivot.add(tip);
    upper.add(tipPivot);
    pivot.add(upper);
    clawHolder.add(pivot);
    claws.push({ pivot, upper, tipPivot });
  }
  return { clawHolder, claws };
}

export async function loadEagleRig(matLib, binUrl = './eagle_meshes.bin?v=20261210b') {
  const resp = await fetch(binUrl);
  if (!resp.ok) throw new Error(`Failed to fetch ${binUrl}: ${resp.status}`);
  const buffer = await resp.arrayBuffer();

  const mats = matLib.mats;
  const root = new THREE.Group();
  root.name = 'EagleBotRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'EagleBody';
  root.add(bodyGroup);

  const P = EAGLE_MESH_MANIFEST.pivots;

  const tailGroup = new THREE.Group();
  tailGroup.position.set(...P.tail);
  bodyGroup.add(tailGroup);

  const legL = new THREE.Group();
  legL.position.set(...P.legL);
  bodyGroup.add(legL);

  const legR = new THREE.Group();
  legR.position.set(...P.legR);
  bodyGroup.add(legR);

  const wingInnerL = new THREE.Group();
  wingInnerL.position.set(...P.wingInnerL);
  bodyGroup.add(wingInnerL);

  const wingOuterL = new THREE.Group();
  wingOuterL.position.set(
    P.wingOuterL[0] - P.wingInnerL[0],
    P.wingOuterL[1] - P.wingInnerL[1],
    P.wingOuterL[2] - P.wingInnerL[2]
  );
  wingInnerL.add(wingOuterL);

  const wingInnerR = new THREE.Group();
  wingInnerR.position.set(...P.wingInnerR);
  bodyGroup.add(wingInnerR);

  const wingOuterR = new THREE.Group();
  wingOuterR.position.set(
    P.wingOuterR[0] - P.wingInnerR[0],
    P.wingOuterR[1] - P.wingInnerR[1],
    P.wingOuterR[2] - P.wingInnerR[2]
  );
  wingInnerR.add(wingOuterR);

  const pivotGroups = {
    root: bodyGroup,
    tail: tailGroup,
    legL,
    legR,
    wingInnerL,
    wingOuterL,
    wingInnerR,
    wingOuterR,
  };

  const meshes = {};
  const rawGeos = {};
  let totalTris = 0;
  for (const [partName, meta] of Object.entries(EAGLE_MESH_MANIFEST.parts)) {
    const geo = decodePartGeometry(buffer, meta);
    rawGeos[partName] = geo;
    const mat = mats[meta.mat] || mats.bodyBronze;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = partName;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivotGroups[meta.pivotKey].add(mesh);
    meshes[partName] = mesh;
    totalTris += meta.iCount / 3;
  }

  // Exact talon grab socket right between both feet
  const talonSocket = new THREE.Object3D();
  talonSocket.position.set(0, -1.95, 0.05);
  bodyGroup.add(talonSocket);

  // Subtle wingtip wind-streak ribbons that glow softly during high-speed stoop dives!
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const streakGeo = new THREE.PlaneGeometry(0.14, 4.2);
  streakGeo.rotateX(Math.PI / 2);
  streakGeo.translate(0, 0, -2.1);
  const streakL = new THREE.Mesh(streakGeo, streakMat);
  streakL.position.set(-2.35, 0.0, -0.2);
  wingOuterL.add(streakL);
  const streakR = new THREE.Mesh(streakGeo, streakMat);
  streakR.position.set(+2.35, 0.0, -0.2);
  wingOuterR.add(streakR);

  const clawsL = buildArticulatedClawExtenders(legL, -1, mats);
  const clawsR = buildArticulatedClawExtenders(legR, +1, mats);

  const rig = {
    root,
    bodyGroup,
    tailGroup,
    legL,
    legR,
    wingInnerL,
    wingOuterL,
    wingInnerR,
    wingOuterR,
    talonSocket,
    clawsL,
    clawsR,
    meshes,
    totalTris,
    flapPhase: 0,
    smoothedFlapAmp: 0.0,
    smoothedDiveTuck: 0.0,
    smoothedFlare: 0.0,
    smoothedPerchFold: 1.0,
    smoothedClawExtend: 1.0,
    smoothedClawGrip: 0.85,
    smoothedTurnRate: 0.0,
    smoothedScanYaw: 0.0,
    animTime: 0.0,
  };

  // Build 2,400+ GPU-animated fur-like real layered feathers over EVERY part of the Eagle!
  rig.featherCoat = buildCompleteRealFeatherCoat(rig, rawGeos, mats.instancedFeather, matLib.getTheme());
  matLib.onThemeChange((newTheme) => rig.featherCoat.recolorAll(newTheme));

  /**
   * Drives realistic golden-eagle flight, smooth banked turning, multi-phase stoop diving,
   * perched mountain sentry posture (folded wings + head/body scan), and live GPU feather airflow animation!
   */
  rig.updateKinematics = (params) => {
    const dt = Math.min(params.dt || 0.016, 0.05);
    rig.animTime += dt;

    const k = 1 - Math.exp(-dt * 6.8);
    rig.smoothedFlapAmp    += ((params.flapIntensity ?? 0.25) - rig.smoothedFlapAmp) * k;
    rig.smoothedDiveTuck   += ((params.diveTuck ?? 0.0) - rig.smoothedDiveTuck) * k;
    rig.smoothedFlare      += ((params.flareBrake ?? 0.0) - rig.smoothedFlare) * k;
    rig.smoothedPerchFold  += ((params.perchFold ?? 0.0) - rig.smoothedPerchFold) * k;
    rig.smoothedClawExtend += ((params.clawExtend ?? 0.0) - rig.smoothedClawExtend) * k;
    rig.smoothedClawGrip   += ((params.clawGrip ?? 0.0) - rig.smoothedClawGrip) * k;
    rig.smoothedTurnRate   += ((params.turnRate ?? 0.0) - rig.smoothedTurnRate) * (1 - Math.exp(-dt * 5.2));
    rig.smoothedScanYaw    += ((params.perchScanYaw ?? 0.0) - rig.smoothedScanYaw) * (1 - Math.exp(-dt * 3.2));

    const flap = rig.smoothedFlapAmp;
    const dive = rig.smoothedDiveTuck;
    const flare = rig.smoothedFlare;
    const perch = rig.smoothedPerchFold;
    const heavy = params.payloadHeavy || 0;
    const bank = params.bankAngle || 0;
    const turn = rig.smoothedTurnRate;
    const airspeed = params.airspeed || 0;

    // Wingbeat cadence: pauses gracefully when folded on the mountain peak!
    const activeFlap = flap * (1.0 - perch);
    const flapFreq = 0.82 + activeFlap * 0.78 + heavy * 0.24;
    rig.flapPhase += dt * flapFreq * Math.PI * 2;
    const s = Math.sin(rig.flapPhase);
    const c = Math.cos(rig.flapPhase);
    const flapVel = activeFlap * c;

    // -------------------------------------------------------------------------
    // FLIGHT WING KINEMATICS (Soar + Smooth Turn Asymmetry + Steep Dive Tuck + Flare)
    // -------------------------------------------------------------------------
    const turnAsym = Math.max(-0.28, Math.min(0.28, turn * 0.26));
    const innerLiftBase = 0.11 * (1 - dive) + activeFlap * (0.48 * s + 0.06);
    // Steep aerodynamic teardrop dive sweep!
    const innerSweepFlight = -dive * 0.76 + flare * 0.26 - activeFlap * 0.08 * c;
    const innerPitchFlight = flare * 0.44 - dive * 0.24 + activeFlap * 0.18 * c;

    const outerLag = Math.sin(rig.flapPhase - 1.25);
    const outerFoldFlight = -dive * 0.88 + activeFlap * (0.44 * outerLag - 0.10) + flare * 0.16;
    const outerSweepFlight = -dive * 0.48 - activeFlap * 0.14 * Math.max(0, c);
    const outerTwistFlight = activeFlap * 0.24 * c + flare * 0.22;

    // -------------------------------------------------------------------------
    // PERCHED FOLDED-WING POSTURE (Wings tucked neatly along flanks on Mountain Peak!)
    // -------------------------------------------------------------------------
    const perchInnerPitch = +0.42;
    const perchInnerSweep = -1.24; // Swept cleanly back alongside torso!
    const perchInnerLift  = -0.52; // Drooped neatly over flanks
    const perchOuterFold  = -0.45;
    const perchOuterSweep = -0.35;

    const pBlend = perch * perch * (3 - 2 * perch);
    const lerpV = (a, b) => a + (b - a) * pBlend;

    // Smooth asymmetric bank/turn wing dip: inside wing tucks slightly lower & swept, outside wing lifts cleanly!
    const bankLiftL = innerLiftBase - turnAsym * 0.65;
    const bankLiftR = innerLiftBase + turnAsym * 0.65;
    const bankSweepL = innerSweepFlight - Math.max(0, turnAsym) * 0.22;
    const bankSweepR = innerSweepFlight - Math.max(0, -turnAsym) * 0.22;

    wingInnerL.rotation.set(
      lerpV(innerPitchFlight, perchInnerPitch),
      lerpV(bankSweepL,       perchInnerSweep),
      -lerpV(bankLiftL,       perchInnerLift)
    );
    wingOuterL.rotation.set(
      lerpV(outerTwistFlight, 0.12),
      lerpV(outerSweepFlight, perchOuterSweep),
      -lerpV(outerFoldFlight, perchOuterFold)
    );

    wingInnerR.rotation.set(
      lerpV(innerPitchFlight, perchInnerPitch),
      -lerpV(bankSweepR,      perchInnerSweep),
      +lerpV(bankLiftR,       perchInnerLift)
    );
    wingOuterR.rotation.set(
      lerpV(outerTwistFlight, 0.12),
      -lerpV(outerSweepFlight, perchOuterSweep),
      +lerpV(outerFoldFlight, perchOuterFold)
    );

    // -------------------------------------------------------------------------
    // TAIL RUDDER ARTICULATION (Smooth Turning Rudder + Dive Narrowing + Perch Rest)
    // -------------------------------------------------------------------------
    const tailSpread = lerpV(1.0 + flare * 0.44 + heavy * 0.22 - dive * 0.38, 0.68);
    tailGroup.scale.set(tailSpread, 1.0, 1.0 + flare * 0.08);
    tailGroup.rotation.set(
      lerpV(-flare * 0.48 + dive * 0.16 - activeFlap * 0.06 * s, -0.38),
      lerpV(-turn * 0.24, 0.0), // Avian rudder yaw during smooth turns!
      lerpV(-bank * 0.44, 0.0)
    );

    // -------------------------------------------------------------------------
    // BODY POSTURE: Proud upright ~42° perched sentinel pose on Mountain Peak vs horizontal flight!
    // -------------------------------------------------------------------------
    const breathBob = perch * Math.sin(rig.animTime * 2.1) * 0.035;
    const flightBob = -activeFlap * 0.16 * s;
    bodyGroup.position.set(0, flightBob + breathBob, 0);
    bodyGroup.rotation.set(
      -0.68 * pBlend, // Proud upright golden-eagle perched stance (-39° nose-up!)
      rig.smoothedScanYaw * pBlend, // Alert predator scan across canyon below!
      0
    );

    // -------------------------------------------------------------------------
    // LEGS & GRASPING TALONS (Perched standing straight down vs Tucked in flight vs Extended to grab!)
    // -------------------------------------------------------------------------
    // When perched (pBlend = 1), counter-rotate legs by +0.68 so talons stand vertically straight onto the mountain crag!
    const flightLegPitch = 1.18 * (1 - rig.smoothedClawExtend) - 0.24 * rig.smoothedClawExtend;
    const legPitch = lerpV(flightLegPitch, +0.64);
    const legSplay = lerpV(0.08 + rig.smoothedClawExtend * (0.24 - rig.smoothedClawGrip * 0.14), 0.05);
    legL.rotation.set(legPitch, 0, -legSplay);
    legR.rotation.set(legPitch, 0, +legSplay);

    const sinL = Math.sin(legPitch);
    const cosL = Math.cos(legPitch);
    const legLen = 1.38;
    talonSocket.position.set(0, -0.58 - legLen * cosL, 0.05 - legLen * sinL);

    const grip = rig.smoothedClawGrip;
    for (const cSet of [clawsL, clawsR]) {
      for (const c of cSet.claws) {
        c.upper.rotation.x = 0.82 - grip * 0.62;
        c.tipPivot.rotation.x = -(0.22 + grip * 0.85);
      }
    }

    // Subtle white wingtip dive vapor streaks during steep high-speed stoop dives!
    const diveStreakAlpha = Math.max(0, (dive - 0.28) * 0.42) * Math.min(1, airspeed / 28.0) * (1 - pBlend);
    streakMat.opacity = diveStreakAlpha;

    // -------------------------------------------------------------------------
    // UPDATE GPU FEATHER SHADER UNIFORMS (animates all 2,400+ feathers smoothly in the air!)
    // -------------------------------------------------------------------------
    const u = matLib.featherUniforms;
    u.uTime.value = rig.animTime;
    u.uAirspeed.value = airspeed;
    u.uDiveTuck.value = dive;
    u.uFlare.value = flare;
    u.uFlapVel.value = flapVel;
    u.uBreeze.value = 0.45 + pBlend * 0.75; // Mountain summit breeze gently rustles perched feathers!
  };

  return rig;
}
