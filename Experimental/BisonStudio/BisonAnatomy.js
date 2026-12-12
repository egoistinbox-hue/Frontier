import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Deterministic PRNG so the bison's coat & hair tufts are 100% reproducible and NaN-free.
 */
function createRng(seedInit = 187409) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Procedural 512x512 combed fur albedo + bump/roughness canvas textures (safe in headless Node too).
 */
function createFurTextures() {
  if (typeof document === 'undefined') {
    return { coatMap: null, coatBump: null, hornMap: null };
  }

  // 1. Directional combed bison fur albedo + bump
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size; colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size; bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#3a2417';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  const rand = createRng(99173);
  for (let i = 0; i < 9500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 26;
    const ang = Math.PI * 0.5 + (rand() - 0.5) * 0.42; // downward-swept fur grain
    const w = 0.8 + rand() * 1.9;
    const shade = rand();
    const r = Math.round(34 + shade * 58);
    const g = Math.round(20 + shade * 38);
    const b = Math.round(12 + shade * 24);
    cCtx.strokeStyle = `rgba(${r},${g},${b},0.65)`;
    cCtx.lineWidth = w;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.quadraticCurveTo(
      x + Math.cos(ang + 0.18) * len * 0.5,
      y + Math.sin(ang + 0.18) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    cCtx.stroke();

    const bv = Math.round(65 + shade * 165);
    bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.7)`;
    bCtx.lineWidth = w;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  const coatMap = new THREE.CanvasTexture(colCanvas);
  coatMap.wrapS = coatMap.wrapT = THREE.RepeatWrapping;
  coatMap.repeat.set(3, 3);
  coatMap.colorSpace = THREE.SRGBColorSpace;

  const coatBump = new THREE.CanvasTexture(bumpCanvas);
  coatBump.wrapS = coatBump.wrapT = THREE.RepeatWrapping;
  coatBump.repeat.set(3, 3);

  // 2. Keratin horn growth-ring texture
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256; hCanvas.height = 256;
  const hCtx = hCanvas.getContext('2d');
  const grad = hCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#121010');
  grad.addColorStop(0.45, '#26211e');
  grad.addColorStop(1.0, '#3a322c');
  hCtx.fillStyle = grad;
  hCtx.fillRect(0, 0, 256, 256);
  for (let y = 110; y < 252; y += 5) {
    hCtx.fillStyle = y % 10 === 0 ? 'rgba(10,8,7,0.42)' : 'rgba(95,84,72,0.22)';
    hCtx.fillRect(0, y, 256, 2.5);
  }
  const hornMap = new THREE.CanvasTexture(hCanvas);
  hornMap.colorSpace = THREE.SRGBColorSpace;

  return { coatMap, coatBump, hornMap };
}

/**
 * Evaluates exact anatomical cross-section of an American Bull Bison torso along z in [-1.18, +1.02]
 * (+Z is forward toward the head; Y is height in meters relative to ground y = 0).
 *
 * Returns { centerY, halfW, topY, botY, humpFactor } so BOTH the lofted body mesh
 * AND the 3D instanced hair follicles sit on the EXACT SAME anatomical surface!
 */
export function sampleBisonTorsoProfile(z) {
  // Normalized coordinate u: 0 = tailhead/buttocks (-1.18m), 1 = chest/neck junction (+1.02m)
  const zMin = -1.18;
  const zMax = 1.02;
  const u = THREE.MathUtils.clamp((z - zMin) / (zMax - zMin), 0, 1);

  // 1. DORSAL LINE (top spine):
  // Authentic American Bison profile — NO round ball rump!
  // Steep towering thoracic hump peak (1.90m at z=+0.46m) -> slopes smoothly down across strong loin
  // -> subtle bony pelvic hook-bone crest (1.41m at z=-0.62m) -> clean 20-deg downward-sloping bovine croup to tailhead (1.24m)!
  const humpPeak = Math.exp(-Math.pow((z - 0.46) / 0.45, 2));
  const loinDip  = Math.exp(-Math.pow((z + 0.28) / 0.28, 2));
  const hipCrest = Math.exp(-Math.pow((z + 0.64) / 0.24, 2));
  const croupSlope = THREE.MathUtils.smoothstep(-z, 0.64, 1.18); // slopes cleanly down toward pin-bones/tailhead
  const rumpCap  = Math.pow(THREE.MathUtils.clamp((-1.04 - z) / 0.14, 0, 1), 1.6);
  const chestEndDrop = Math.pow(THREE.MathUtils.clamp((z - 0.80) / 0.24, 0, 1), 1.55);

  let topY = 1.40 - loinDip * 0.035 + hipCrest * 0.035 + humpPeak * 0.51;
  topY -= croupSlope * 0.17;
  topY -= rumpCap * 0.15;
  topY -= chestEndDrop * 0.26;

  // 2. VENTRAL LINE (belly, tucked flank & deep brisket):
  // High muscular buttocks arch under tail -> crisp tucked rear flank (0.91m ahead of stifle!) -> deep barrel ribcage & brisket (0.58m!)
  const brisketDrop = Math.exp(-Math.pow((z - 0.42) / 0.58, 2));
  const flankTuck   = Math.exp(-Math.pow((z + 0.46) / 0.26, 2));
  const buttockLift = Math.pow(THREE.MathUtils.clamp((-0.90 - z) / 0.28, 0, 1), 1.45);
  let botY = 0.81 - brisketDrop * 0.23 + flankTuck * 0.11;
  botY += buttockLift * 0.24;
  botY += chestEndDrop * 0.28;

  // 3. LATERAL HALF-WIDTH (broad powerful shoulders, leaner waist/flank, sculpted angular pelvis & thighs):
  const shoulderWidth = Math.exp(-Math.pow((z - 0.38) / 0.55, 2));
  const pelvisWidth   = Math.exp(-Math.pow((z + 0.76) / 0.34, 2));
  const waistPinch    = Math.exp(-Math.pow((z + 0.34) / 0.22, 2));
  const endTaper = Math.sin(Math.pow(u, 0.82) * Math.PI);
  const halfW = Math.max(
    0.03,
    (0.28 + shoulderWidth * 0.23 + pelvisWidth * 0.095 - waistPinch * 0.045) * Math.pow(Math.max(0.001, endTaper), 0.34)
  );

  return {
    u,
    topY,
    botY,
    centerY: (topY + botY) * 0.5,
    halfH: Math.max(0.03, (topY - botY) * 0.5),
    halfW,
    humpFactor: humpPeak,
    pelvisFactor: pelvisWidth
  };
}

/**
 * Evaluates a point on the bison torso loft for any (z, theta)
 * where theta = 0 is top spine (+Y), PI/2 is right side (+X), PI is bottom belly (-Y).
 */
export function evaluateBisonTorsoPoint(z, theta) {
  const prof = sampleBisonTorsoProfile(z);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Bison cross-section: slab-sided chest with narrow neural-spine ridge over the hump,
  // crisp upper-hip hook bones (tuber coxae) on the pelvis, and fuller muscled lower brisket/thighs!
  const ridgePinch = 1.0 - prof.humpFactor * 0.38 * Math.pow(Math.max(0, cosT), 3.2);
  const slabSide = 1.0 + 0.10 * Math.pow(Math.abs(sinT), 2.0) * (1.0 - Math.abs(cosT));
  const scapulaBulge = prof.humpFactor * 0.055 * Math.exp(-Math.pow(cosT - 0.25, 2) / 0.18);
  // Subtle squared bovine hip/croup shoulder contour on upper-outer rear pelvis
  const hipBoneContour = prof.pelvisFactor * 0.048 * Math.exp(-Math.pow(cosT - 0.55, 2) / 0.14);

  const x = sinT * (prof.halfW * ridgePinch * slabSide + scapulaBulge + hipBoneContour);
  const y = prof.centerY + cosT * prof.halfH;
  return { x, y, z, prof };
}

/**
 * Builds the continuous high-resolution organic sculpted Bison Torso & Shoulder Hump geometry
 * with vertex colors smoothly grading from dark chocolate brisket/cape to sun-bleached golden-umber hump
 * to sleeker chestnut-brown hindquarters!
 */
function buildSculptedTorsoGeometry(zSlices = 48, ringSegs = 36) {
  const zMin = -1.18;
  const zMax = 1.02;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const colHumpCrest = new THREE.Color(0x6e4729); // Sun-bleached golden-umber wool along top hump
  const colCapeDark  = new THREE.Color(0x2d1b10); // Thick dark espresso-brown shoulder cape & brisket
  const colHindCoat  = new THREE.Color(0x523420); // Sleeker warm chestnut-brown hindquarters
  const colBellyDark = new THREE.Color(0x1f130c); // Deep shadowed belly/brisket wool
  const tmpCol = new THREE.Color();

  for (let iz = 0; iz <= zSlices; iz++) {
    const vz = iz / zSlices;
    // Slight cosine clustering near ends for smooth rounded rump & chest caps
    const eased = 0.5 - 0.5 * Math.cos(vz * Math.PI);
    const z = zMin + eased * (zMax - zMin);

    for (let ir = 0; ir <= ringSegs; ir++) {
      const vr = ir / ringSegs;
      const theta = vr * Math.PI * 2;
      const pt = evaluateBisonTorsoPoint(z, theta);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(vz * 2.2, vr * 2.0);

      // Authentic American Bison fur-zone coloration:
      // Front half (cape: z > -0.15) is dark shaggy umber with sun-warmed golden hump ridge;
      // Rear half (hindquarters: z < -0.15) transitions cleanly into lighter sleeker chestnut coat!
      const capeMask = THREE.MathUtils.smoothstep(z, -0.32, 0.08);
      const topMask = Math.max(0, Math.cos(theta));
      const botMask = Math.max(0, -Math.cos(theta));

      tmpCol.copy(colHindCoat).lerp(colCapeDark, capeMask);
      tmpCol.lerp(colHumpCrest, capeMask * pt.prof.humpFactor * Math.pow(topMask, 1.4) * 0.85);
      tmpCol.lerp(colBellyDark, botMask * (0.45 + capeMask * 0.42));
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = ringSegs + 1;
  for (let iz = 0; iz < zSlices; iz++) {
    for (let ir = 0; ir < ringSegs; ir++) {
      const a = iz * stride + ir;
      const b = (iz + 1) * stride + ir;
      const c = (iz + 1) * stride + (ir + 1);
      const d = iz * stride + (ir + 1);
      // Outward-facing CCW triangle winding!
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth tapered organic limb segment (capsule-like lofted cylinder with custom top/bottom radii & ovality)
 */
function buildTaperedSegmentGeo(len, rTopX, rTopZ, rBotX, rBotZ, segs = 14, stacks = 8) {
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let iy = 0; iy <= stacks; iy++) {
    const t = iy / stacks; // 0 = top (y=0), 1 = bottom (y=-len)
    const y = -t * len;
    // Slight anatomical muscle fullness around upper-middle of each bone
    const muscle = 1.0 + Math.sin(t * Math.PI) * 0.11;
    const rx = THREE.MathUtils.lerp(rTopX, rBotX, t) * muscle;
    const rz = THREE.MathUtils.lerp(rTopZ, rBotZ, t) * muscle;
    for (let ir = 0; ir <= segs; ir++) {
      const ang = (ir / segs) * Math.PI * 2;
      pos.push(Math.sin(ang) * rx, y, Math.cos(ang) * rz);
      uvs.push(ir / segs, t);
    }
  }
  const stride = segs + 1;
  for (let iy = 0; iy < stacks; iy++) {
    for (let ir = 0; ir < segs; ir++) {
      const a = iy * stride + ir;
      const b = (iy + 1) * stride + ir;
      const c = (iy + 1) * stride + (ir + 1);
      const d = iy * stride + (ir + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single realistic Bison Horn sweeping OUTWARD, UPWARD, and INWARD at the sharp tip
 * with organic base thickness and subtle annular keratin ridges!
 */
function buildBisonHornGeometry(side = 1) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.00,  0.00,  0.00),
    new THREE.Vector3(side * 0.14, -0.02,  0.02),
    new THREE.Vector3(side * 0.25,  0.06,  0.05),
    new THREE.Vector3(side * 0.29,  0.19,  0.07),
    new THREE.Vector3(side * 0.25,  0.30,  0.06),
    new THREE.Vector3(side * 0.19,  0.36,  0.04)
  ]);

  const tubularSegs = 22;
  const radialSegs = 12;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const pos = [];
  const uvs = [];
  const idx = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Thick gnarled base tapering smoothly to a razor-sharp tip + annular horn growth ridges near base!
    const baseRadius = 0.062 * Math.pow(1.0 - t, 0.78) + 0.004;
    const ridge = t < 0.55 ? (1.0 + Math.sin(t * 48.0) * 0.06 * (1.0 - t / 0.55)) : 1.0;
    const r = baseRadius * ridge;

    for (let j = 0; j <= radialSegs; j++) {
      const phi = (j / radialSegs) * Math.PI * 2;
      const cx = Math.cos(phi) * r;
      const cy = Math.sin(phi) * r;
      pos.push(
        p.x + N.x * cx + B.x * cy,
        p.y + N.y * cx + B.y * cy,
        p.z + N.z * cx + B.z * cy
      );
      uvs.push(j / radialSegs, 1.0 - t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a precision sculpted Split Cloven Hoof (2 rounded keratin toes + 2 rear dewclaws!)
 */
function buildClovenHoofGroup(hoofMat) {
  const grp = new THREE.Group();
  const toeGeo = new THREE.CylinderGeometry(0.030, 0.044, 0.095, 10);
  for (const sx of [-1, 1]) {
    const toe = new THREE.Mesh(toeGeo, hoofMat);
    toe.scale.set(0.75, 1.0, 1.38);
    toe.position.set(sx * 0.025, -0.045, 0.018);
    toe.rotation.x = 0.14;
    toe.castShadow = true;
    grp.add(toe);

    // Rear dewclaw nodule just above fetlock
    const dew = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.035, 6), hoofMat);
    dew.position.set(sx * 0.024, 0.045, -0.046);
    dew.rotation.x = -0.35;
    grp.add(dew);
  }
  return grp;
}

/**
 * Builds a single curved 3D Shaggy Hair Lock geometry (tapered multi-segment curved wool clump)
 * used by our high-density THREE.InstancedMesh 3D Fur System!
 */
function buildCurvedHairLockGeometry() {
  // Crossed tapered curved lock (3-finned star profile so it reads lush & voluminous from EVERY camera angle!)
  const stacks = 4;
  const pos = [];
  const uvs = [];
  const idx = [];
  const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];

  let vOffset = 0;
  for (const finAng of angles) {
    const ca = Math.cos(finAng);
    const sa = Math.sin(finAng);
    for (let i = 0; i <= stacks; i++) {
      const t = i / stacks; // 0 = root, 1 = curved hanging tip
      const y = -t * 1.0;
      // Gentle natural gravity/curl curve outward & downward!
      const curlZ = Math.sin(t * Math.PI * 0.85) * 0.16;
      const halfW = (1.0 - Math.pow(t, 1.35)) * 0.24 + 0.008;

      pos.push(
        -ca * halfW, y, -sa * halfW + curlZ,
         ca * halfW, y,  sa * halfW + curlZ
      );
      uvs.push(0, t, 1, t);
    }
    for (let i = 0; i < stacks; i++) {
      const a = vOffset + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    vOffset += (stacks + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: Populate an InstancedMesh of 3D Shaggy Hair Locks attached directly to a bone/group!
 */
function createHairLayerMesh(hairGeo, hairMat, placements) {
  const mesh = new THREE.InstancedMesh(hairGeo, hairMat, placements.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const baseMats = [];
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.rx, p.ry, p.rz);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, p.color);
    baseMats.push({
      x: p.x, y: p.y, z: p.z,
      rx: p.rx, ry: p.ry, rz: p.rz,
      sx: p.sx, sy: p.sy, sz: p.sz,
      phase: p.phase,
      swayAmp: p.swayAmp
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { mesh, baseMats, maxCount: placements.length };
}

/**
 * BUILD COMPLETE REALISTIC AMERICAN BULL BISON (Bison bison)
 * -----------------------------------------------------------
 * Full sculpted anatomy + articulated ungulate skeleton + 3,800+ instanced 3D hair locks!
 */
export function buildRealisticBison(options = {}) {
  const seed = options.seed ?? 1874;
  const rand = createRng(seed);
  const { coatMap, coatBump, hornMap } = createFurTextures();

  const root = new THREE.Group();
  root.name = 'RealisticAmericanBison';

  // Ground-contact lift so all 4 split cloven hooves rest dead-flush on y = 0.000!
  const groundAnchor = new THREE.Group();
  groundAnchor.position.set(0, 0.131, 0);
  root.add(groundAnchor);

  // Spine root sits at center of gravity so animations can pitch/heave/sway the entire body cleanly!
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'BodyPivot';
  bodyPivot.position.set(0, 0, 0);
  groundAnchor.add(bodyPivot);

  // --- AAA PBR MATERIALS ---
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: coatMap,
    bumpMap: coatBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.02
  });

  const darkCoatMat = new THREE.MeshStandardMaterial({
    color: 0x261810,
    map: coatMap,
    bumpMap: coatBump,
    bumpScale: 0.028,
    roughness: 0.86,
    metalness: 0.03
  });

  const legCoatMat = new THREE.MeshStandardMaterial({
    color: 0x352216,
    map: coatMap,
    bumpMap: coatBump,
    bumpScale: 0.020,
    roughness: 0.82,
    metalness: 0.03
  });

  const muzzleMat = new THREE.MeshStandardMaterial({
    color: 0x1b191b,
    roughness: 0.34, // Realistic moist leathery rhinarium nose!
    metalness: 0.08
  });

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0x2a2623,
    map: hornMap,
    roughness: 0.36,
    metalness: 0.14
  });

  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x181615,
    roughness: 0.42,
    metalness: 0.12
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0d0907,
    roughness: 0.06,
    metalness: 0.25
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.90,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  // =========================================================================
  // 1. CONTINUOUS SCULPTED TORSO, THORACIC HUMP, RIBCAGE & HINDQUARTERS
  // =========================================================================
  const torsoGeo = buildSculptedTorsoGeometry(50, 38);
  const torsoMesh = new THREE.Mesh(torsoGeo, coatMat);
  torsoMesh.name = 'TorsoHumpSculpt';
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  // Sculpted Muscular Gluteus & Hamstring Haunch Pads seamlessly bridging pelvis into upper rear thighs!
  const haunchGeo = new THREE.SphereGeometry(0.30, 18, 14);
  haunchGeo.scale(0.62, 1.18, 1.24);
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeo, legCoatMat);
    haunch.position.set(side * 0.235, 1.07, -0.82);
    haunch.rotation.x = 0.26;
    haunch.castShadow = true;
    haunch.receiveShadow = true;
    bodyPivot.add(haunch);

    // Sculpted rear hamstring curve (semitendinosus) framing the buttocks below the pin-bones!
    const hamstring = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), legCoatMat);
    hamstring.scale.set(0.68, 1.35, 0.92);
    hamstring.position.set(side * 0.195, 1.02, -0.99);
    hamstring.rotation.x = 0.12;
    hamstring.castShadow = true;
    hamstring.receiveShadow = true;
    bodyPivot.add(hamstring);
  }

  // =========================================================================
  // 2. SHORT THICK MUSCULAR NECK + PRECISION SCULPTED SKULL, MUZZLE & HORNS
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.name = 'NeckPivot';
  neckPivot.position.set(0, 1.32, 0.82);
  bodyPivot.add(neckPivot);

  // Heavy muscular neck column tapering from deep chest into the skull base
  const neckGeo = buildTaperedSegmentGeo(0.56, 0.34, 0.42, 0.24, 0.30, 18, 10);
  neckGeo.rotateX(Math.PI * 0.56); // Angled slightly forward and downward like a real bull bison!
  const neckMesh = new THREE.Mesh(neckGeo, darkCoatMat);
  neckMesh.position.set(0, 0.04, -0.06);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  // Heavy dewlap / throat brisket mass under neck
  const dewlap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), darkCoatMat);
  dewlap.scale.set(0.75, 1.25, 1.25);
  dewlap.position.set(0, -0.26, 0.16);
  neckPivot.add(dewlap);

  // HEAD PIVOT (hangs low beneath the hump — iconic bulldozer profile!)
  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, -0.06, 0.44);
  headPivot.rotation.x = 0.56; // Natural downward grazing/resting head tilt (~32 deg)
  neckPivot.add(headPivot);

  // Broad Triangular Bison Cranium (wide across brow, tapering smoothly toward snout)
  const craniumGeo = buildTaperedSegmentGeo(0.52, 0.245, 0.23, 0.125, 0.115, 18, 10);
  const craniumMesh = new THREE.Mesh(craniumGeo, darkCoatMat);
  craniumMesh.position.set(0, 0.14, 0.04);
  craniumMesh.rotation.x = 0.12;
  craniumMesh.castShadow = true;
  headPivot.add(craniumMesh);

  // Broad Domed Forehead Poll (woolly skull crown between horns)
  const foreheadCrown = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), darkCoatMat);
  foreheadCrown.scale.set(1.06, 0.92, 0.95);
  foreheadCrown.position.set(0, 0.14, 0.06);
  foreheadCrown.castShadow = true;
  headPivot.add(foreheadCrown);

  // Prominent Cheek / Masseter Jaw Muscles
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), darkCoatMat);
    cheek.scale.set(0.78, 1.2, 1.1);
    cheek.position.set(side * 0.145, -0.05, -0.02);
    headPivot.add(cheek);
  }

  // Sculpted Broad Leathery Muzzle (Rhinarium) + Nostrils + Lower Jaw/Lip!
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), muzzleMat);
  muzzle.scale.set(1.08, 0.84, 0.94);
  muzzle.position.set(0, -0.37, 0.11);
  muzzle.castShadow = true;
  headPivot.add(muzzle);

  // Nostrils + breath-emitter anchor points!
  const nostrilAnchors = [];
  const nostrilGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const nostrilMat = new THREE.MeshStandardMaterial({ color: 0x090809, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const n = new THREE.Mesh(nostrilGeo, nostrilMat);
    n.scale.set(0.75, 1.2, 0.65);
    n.position.set(side * 0.068, -0.375, 0.215);
    n.rotation.y = side * 0.35;
    headPivot.add(n);
    nostrilAnchors.push(n);
  }

  // Lower jaw & chin anchor (mouth crease + beard root)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.20, -0.02);
  headPivot.add(jawPivot);
  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), darkCoatMat);
  lowerJaw.scale.set(0.95, 1.45, 0.85);
  lowerJaw.position.set(0, -0.15, 0.04);
  jawPivot.add(lowerJaw);

  // Deep-set Glossy Dark Eyes under Heavy Supraorbital Brow Ridges!
  const ears = [];
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), darkCoatMat);
    brow.scale.set(0.85, 0.65, 1.35);
    brow.position.set(side * 0.188, -0.02, 0.125);
    headPivot.add(brow);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), eyeMat);
    eye.position.set(side * 0.185, -0.052, 0.128);
    headPivot.add(eye);

    // Subtle glossy specular glint on the dark eye
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), new THREE.MeshBasicMaterial({ color: 0xe6e0d8 }));
    glint.position.set(side * 0.204, -0.044, 0.145);
    headPivot.add(glint);

    // Signature Sweeping Curved Black Bison Horns!
    const hornMesh = new THREE.Mesh(buildBisonHornGeometry(side), hornMat);
    hornMesh.position.set(side * 0.175, 0.16, 0.00);
    hornMesh.rotation.set(-0.22, 0, -side * 0.08);
    hornMesh.castShadow = true;
    headPivot.add(hornMesh);

    // Small Rounded Drooping Furry Ears set just behind & below the horn bases!
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.21, 0.09, -0.09);
    const earShell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), darkCoatMat);
    earShell.scale.set(1.45, 0.62, 0.58);
    earShell.position.set(side * 0.06, -0.02, -0.01);
    earShell.rotation.z = -side * 0.35;
    earPivot.add(earShell);
    headPivot.add(earPivot);
    ears.push({ pivot: earPivot, side });
  }

  // =========================================================================
  // 3. ARTICULATED 4-LIMB UNGULATE SKELETON (SLENDER LOWER CANNON + CLOVEN HOOVES!)
  // =========================================================================
  const legs = {};

  function buildForeleg(side, name) {
    const hip = new THREE.Group();
    hip.name = name + '_Shoulder';
    hip.position.set(side * 0.34, 1.18, 0.52);
    bodyPivot.add(hip);

    // Upper arm (Humerus) — bulky muscle tucked under shoulder wool
    const upper = new THREE.Mesh(buildTaperedSegmentGeo(0.42, 0.16, 0.20, 0.115, 0.135), darkCoatMat);
    upper.castShadow = true;
    hip.add(upper);

    // Forearm (Radius/Ulna) — wrapped in shaggy forearm pantaloons ("chaps")
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.39, 0.02);
    hip.add(elbow);
    const forearm = new THREE.Mesh(buildTaperedSegmentGeo(0.36, 0.112, 0.125, 0.062, 0.068), darkCoatMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Carpus (Front Knee) -> Slender Sinewy Cannon Bone (Metacarpus)
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0.0);
    elbow.add(knee);
    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), legCoatMat);
    knee.add(kneeJoint);
    const cannon = new THREE.Mesh(buildTaperedSegmentGeo(0.28, 0.052, 0.056, 0.044, 0.048), legCoatMat);
    cannon.castShadow = true;
    knee.add(cannon);

    // Fetlock + Pastern + Split Cloven Hoof
    const fetlock = new THREE.Group();
    fetlock.position.set(0, -0.27, 0.0);
    knee.add(fetlock);
    const fetJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), legCoatMat);
    fetlock.add(fetJoint);
    const pastern = new THREE.Mesh(buildTaperedSegmentGeo(0.095, 0.044, 0.046, 0.046, 0.050), legCoatMat);
    pastern.rotation.x = 0.28;
    fetlock.add(pastern);

    const hoof = buildClovenHoofGroup(hoofMat);
    hoof.position.set(0, -0.09, 0.028);
    fetlock.add(hoof);

    return { hip, elbow, knee, fetlock, hoof, side, isFront: true };
  }

  function buildHindleg(side, name) {
    const hip = new THREE.Group();
    hip.name = name + '_Hip';
    hip.position.set(side * 0.255, 1.11, -0.82);
    bodyPivot.add(hip);

    // Broad sculpted Upper Thigh (Femur + Quadriceps + Biceps Femoris) — seamlessly fills the hip-to-stifle contour!
    const upper = new THREE.Mesh(buildTaperedSegmentGeo(0.45, 0.165, 0.245, 0.105, 0.155, 16, 10), legCoatMat);
    upper.rotation.x = -0.24;
    upper.castShadow = true;
    upper.receiveShadow = true;
    hip.add(upper);

    // Stifle (Rear Knee) -> Tapered Muscular Gaskin (Tibia) + Sculpted Achilles Tendon Bridge down to the sharp Hock!
    const stifle = new THREE.Group();
    stifle.position.set(0, -0.41, 0.095);
    hip.add(stifle);

    const stifleCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), legCoatMat);
    stifleCap.scale.set(0.85, 1.0, 1.18);
    stifle.add(stifleCap);

    const gaskin = new THREE.Mesh(buildTaperedSegmentGeo(0.40, 0.098, 0.135, 0.056, 0.074, 14, 8), legCoatMat);
    gaskin.rotation.x = 0.44;
    gaskin.castShadow = true;
    gaskin.receiveShadow = true;
    stifle.add(gaskin);

    // Taut Achilles tendon cord running down the back edge of the gaskin right into the hock tip!
    const achilles = new THREE.Mesh(buildTaperedSegmentGeo(0.32, 0.032, 0.042, 0.024, 0.032, 8, 4), legCoatMat);
    achilles.position.set(0, -0.05, -0.075);
    achilles.rotation.x = 0.28;
    stifle.add(achilles);

    // Sharp Angular Rear Hock (Tarsus) -> Slender Sinewy Rear Cannon Bone (Metatarsus)
    const hock = new THREE.Group();
    hock.position.set(0, -0.35, -0.165);
    stifle.add(hock);
    const hockPoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), legCoatMat);
    hockPoint.scale.set(0.82, 1.15, 1.28);
    hockPoint.position.set(0, 0.015, -0.018);
    hock.add(hockPoint);
    const cannon = new THREE.Mesh(buildTaperedSegmentGeo(0.30, 0.048, 0.056, 0.041, 0.046, 12, 6), legCoatMat);
    cannon.rotation.x = -0.04;
    cannon.castShadow = true;
    cannon.receiveShadow = true;
    hock.add(cannon);

    // Fetlock + Pastern + Split Cloven Hoof
    const fetlock = new THREE.Group();
    fetlock.position.set(0, -0.29, 0.012);
    hock.add(fetlock);
    const fetJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), legCoatMat);
    fetlock.add(fetJoint);
    const pastern = new THREE.Mesh(buildTaperedSegmentGeo(0.095, 0.043, 0.045, 0.045, 0.049, 10, 4), legCoatMat);
    pastern.rotation.x = 0.28;
    fetlock.add(pastern);

    const hoof = buildClovenHoofGroup(hoofMat);
    hoof.position.set(0, -0.09, 0.028);
    fetlock.add(hoof);

    return { hip, elbow: stifle, knee: hock, fetlock, hoof, side, isFront: false };
  }

  legs.FL = buildForeleg(-1, 'FL');
  legs.FR = buildForeleg( 1, 'FR');
  legs.RL = buildHindleg(-1, 'RL');
  legs.RR = buildHindleg( 1, 'RR');

  // =========================================================================
  // 4. ARTICULATED 5-SEGMENT HANGING TAIL + SHAGGY BLACK SWITCH TUFT
  //    Anchored cleanly at the sloped pin-bone tailhead, draping naturally along the buttocks!
  // =========================================================================
  const tailSegments = [];
  let tailParent = bodyPivot;
  for (let i = 0; i < 5; i++) {
    const segPivot = new THREE.Group();
    if (i === 0) {
      segPivot.position.set(0, 1.21, -1.14);
      segPivot.rotation.x = 0.08;
    } else {
      segPivot.position.set(0, -0.105, 0);
    }
    const rTop = 0.042 * (1.0 - i * 0.14);
    const rBot = 0.036 * (1.0 - i * 0.14);
    const segMesh = new THREE.Mesh(buildTaperedSegmentGeo(0.115, rTop, rTop, rBot, rBot, 8, 3), legCoatMat);
    segMesh.castShadow = true;
    segPivot.add(segMesh);
    tailParent.add(segPivot);
    tailSegments.push(segPivot);
    tailParent = segPivot;
  }

  // =========================================================================
  // 5. TRUE MULTI-LAYER 3D INSTANCED SHAGGY HAIR & FUR SYSTEM (~4,350 LOCKS!)
  //    Smoothly transitions from long shaggy shoulder cape into sleek plush hindquarters!
  // =========================================================================
  const hairGeo = buildCurvedHairLockGeometry();
  const hairLayers = [];

  const cEspresso = new THREE.Color(0x1c110a);
  const cDarkUmber = new THREE.Color(0x321e11);
  const cWarmRust  = new THREE.Color(0x5b381e);
  const cSunGold   = new THREE.Color(0x7c532e);
  const cChestnut  = new THREE.Color(0x4e311d);

  // --- LAYER A: MASSIVE SHAGGY CAPE + FEATHERED TRANSITION + PLUSH HINDQUARTER FUR (2,650 locks on Torso!) ---
  const torsoHair = [];
  for (let i = 0; i < 2650; i++) {
    // 66% dense shaggy cape on front half, 34% tight sleek velvety coat over croup, flank & buttocks!
    const isFrontZone = i < 1750;
    const z = isFrontZone
      ? (-0.28 + rand() * 1.24)
      : (-1.12 + rand() * 0.90);
    const theta = (rand() - 0.5) * Math.PI * 2;
    const pt = evaluateBisonTorsoPoint(z, theta);

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Smooth cape-to-hindquarter feathering mask (NO abrupt jagged wall!)
    const capeBlend = THREE.MathUtils.smoothstep(z, -0.44, 0.14);

    const nx = sinT * 0.92;
    const ny = cosT * 0.92;
    const rxBase = pt.x - nx * 0.020;
    const ryBase = pt.y - ny * 0.020;

    const isBellyFringe = cosT < -0.52 && capeBlend > 0.35;
    const isHumpCrest = cosT > 0.52 && pt.prof.humpFactor > 0.35;

    // Smoothly interpolate length from lush 0.18-0.36m shoulder wool down to sleek 0.06-0.11m hind coat!
    const capeLen = isBellyFringe
      ? (0.26 + rand() * 0.17)
      : (0.16 + rand() * 0.15 + pt.prof.humpFactor * 0.08);
    const hindLen = 0.065 + rand() * 0.055;
    const len = THREE.MathUtils.lerp(hindLen, capeLen, capeBlend);
    const width = THREE.MathUtils.lerp(0.085 + rand() * 0.045, 0.13 + rand() * 0.10, capeBlend);

    // Hindquarter fur lies sleeker & swept slightly backward along the hip muscle contours!
    const outwardTilt = Math.atan2(sinT, Math.max(0.22, -cosT + 0.68));
    const col = new THREE.Color();
    const hindCol = cChestnut.clone().lerp(cWarmRust, Math.max(0, cosT) * 0.55 + rand() * 0.30);
    const capeCol = isHumpCrest
      ? cWarmRust.clone().lerp(cSunGold, 0.35 + rand() * 0.65)
      : (isBellyFringe ? cEspresso.clone().lerp(cDarkUmber, rand() * 0.45) : cDarkUmber.clone().lerp(cWarmRust, Math.max(0, cosT) * 0.65 + rand() * 0.25));
    col.copy(hindCol).lerp(capeCol, capeBlend);

    torsoHair.push({
      x: rxBase, y: ryBase, z,
      rx: THREE.MathUtils.lerp(-0.42, -0.20, capeBlend) + (rand() - 0.5) * (0.18 + capeBlend * 0.16),
      ry: (rand() - 0.5) * (0.38 + capeBlend * 0.28),
      rz: outwardTilt * (0.48 + capeBlend * 0.12) + (rand() - 0.5) * (0.20 + capeBlend * 0.15),
      sx: width, sy: len, sz: width,
      color: col,
      phase: rand() * Math.PI * 2,
      swayAmp: THREE.MathUtils.lerp(0.022, isBellyFringe ? 0.16 : 0.085, capeBlend)
    });
  }
  const torsoHairLayer = createHairLayerMesh(hairGeo, hairMat, torsoHair);
  bodyPivot.add(torsoHairLayer.mesh);
  hairLayers.push(torsoHairLayer);

  // --- LAYER B: HEAVY THROAT MANE & NECK SHAG (420 locks on NeckPivot!) ---
  const neckHair = [];
  for (let i = 0; i < 420; i++) {
    const t = rand();
    const ang = rand() * Math.PI * 2;
    const isThroat = Math.cos(ang) < -0.2;
    const radX = THREE.MathUtils.lerp(0.32, 0.22, t);
    const radY = THREE.MathUtils.lerp(0.38, 0.25, t);
    const x = Math.sin(ang) * radX;
    const y = Math.cos(ang) * radY - t * 0.14;
    const z = -0.02 + t * 0.44;
    const len = isThroat ? (0.28 + rand() * 0.20) : (0.18 + rand() * 0.14);
    const w = 0.13 + rand() * 0.10;
    const col = cEspresso.clone().lerp(cDarkUmber, isThroat ? rand() * 0.35 : 0.25 + rand() * 0.55);
    neckHair.push({
      x, y, z,
      rx: -0.15 + (rand() - 0.5) * 0.35,
      ry: (rand() - 0.5) * 0.8,
      rz: Math.sin(ang) * 0.45 + (rand() - 0.5) * 0.3,
      sx: w, sy: len, sz: w,
      color: col,
      phase: rand() * Math.PI * 2,
      swayAmp: isThroat ? 0.18 : 0.09
    });
  }
  const neckHairLayer = createHairLayerMesh(hairGeo, hairMat, neckHair);
  neckPivot.add(neckHairLayer.mesh);
  hairLayers.push(neckHairLayer);

  // --- LAYER C: ICONIC MATTED FOREHEAD WOOL CROWN + LONG FLOWING CHIN BEARD (620 locks on HeadPivot!) ---
  const headHair = [];
  // 1. Dense woolly forehead mop & brow crown (420 locks!)
  for (let i = 0; i < 420; i++) {
    const u = rand() * Math.PI * 2;
    const v = rand() * Math.PI * 0.62; // top/front dome of skull
    const x = Math.sin(v) * Math.cos(u) * 0.255;
    const y = 0.13 + Math.cos(v) * 0.215 - (rand() * 0.16);
    const z = 0.05 + Math.sin(v) * Math.sin(u) * 0.22;
    // Keep clear of eyes & bare moist muzzle!
    if (y < -0.14 && z > 0.10) continue;
    const len = 0.14 + rand() * 0.15;
    const w = 0.11 + rand() * 0.085;
    const col = cEspresso.clone().lerp(cDarkUmber, rand() * 0.45);
    headHair.push({
      x, y, z,
      rx: 0.25 + (rand() - 0.5) * 0.55,
      ry: (rand() - 0.5) * 1.2,
      rz: (x * 1.8) + (rand() - 0.5) * 0.45,
      sx: w, sy: len, sz: w,
      color: col,
      phase: rand() * Math.PI * 2,
      swayAmp: 0.06
    });
  }
  // 2. Signature Long Flowing Bull Bison Chin Beard (200 long tapered hanging locks!)
  for (let i = 0; i < 200; i++) {
    const x = (rand() - 0.5) * 0.20;
    const y = -0.22 - rand() * 0.16;
    const z = -0.06 + rand() * 0.18;
    const len = 0.28 + rand() * 0.24; // Long dramatic beard hanging beneath chin!
    const w = 0.085 + rand() * 0.075;
    const col = cEspresso.clone().lerp(cDarkUmber, rand() * 0.30);
    headHair.push({
      x, y, z,
      rx: -0.45 + (rand() - 0.5) * 0.25, // hangs vertically down in world space when head is tilted!
      ry: (rand() - 0.5) * 0.9,
      rz: (rand() - 0.5) * 0.28,
      sx: w, sy: len, sz: w,
      color: col,
      phase: rand() * Math.PI * 2,
      swayAmp: 0.22 // Beard sways dynamically with every head toss & gallop stride!
    });
  }
  const headHairLayer = createHairLayerMesh(hairGeo, hairMat, headHair);
  headPivot.add(headHairLayer.mesh);
  hairLayers.push(headHairLayer);

  // --- LAYER D: SHAGGY FORELEG PANTALOONS / "CHAPS" (220 locks per front forearm = 440 locks!) ---
  for (const legKey of ['FL', 'FR']) {
    const leg = legs[legKey];
    const chapHair = [];
    for (let i = 0; i < 220; i++) {
      const ang = rand() * Math.PI * 2;
      const t = rand(); // 0 = elbow, 1 = just above front knee
      const r = THREE.MathUtils.lerp(0.118, 0.072, t);
      const x = Math.sin(ang) * r;
      const y = -t * 0.30;
      const z = Math.cos(ang) * r;
      const len = 0.15 + (1.0 - t * 0.5) * 0.11 + rand() * 0.07;
      const w = 0.09 + rand() * 0.065;
      const col = cEspresso.clone().lerp(cDarkUmber, rand() * 0.45);
      chapHair.push({
        x, y, z,
        rx: Math.cos(ang) * 0.22 + (rand() - 0.5) * 0.2,
        ry: ang,
        rz: -Math.sin(ang) * 0.22 + (rand() - 0.5) * 0.2,
        sx: w, sy: len, sz: w,
        color: col,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.14
      });
    }
    const chapLayer = createHairLayerMesh(hairGeo, hairMat, chapHair);
    leg.elbow.add(chapLayer.mesh);
    hairLayers.push(chapLayer);
  }

  // --- LAYER D2: SLEEK SHORT FUR COAT OVER UPPER HIND THIGHS / HAMSTRINGS (160 locks x 2 = 320 locks!) ---
  for (const legKey of ['RL', 'RR']) {
    const leg = legs[legKey];
    const thighHair = [];
    for (let i = 0; i < 160; i++) {
      const ang = rand() * Math.PI * 2;
      const t = rand();
      const rx = THREE.MathUtils.lerp(0.155, 0.098, t);
      const rz = THREE.MathUtils.lerp(0.225, 0.140, t);
      const x = Math.sin(ang) * rx;
      const y = -t * 0.40;
      const z = Math.cos(ang) * rz + t * 0.09;
      const len = 0.070 + (1.0 - t) * 0.045 + rand() * 0.035;
      const w = 0.075 + rand() * 0.045;
      const col = cChestnut.clone().lerp(cWarmRust, rand() * 0.45);
      thighHair.push({
        x, y, z,
        rx: -0.22 + (rand() - 0.5) * 0.20,
        ry: ang,
        rz: -Math.sin(ang) * 0.18 + (rand() - 0.5) * 0.18,
        sx: w, sy: len, sz: w,
        color: col,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.025
      });
    }
    const thighLayer = createHairLayerMesh(hairGeo, hairMat, thighHair);
    leg.hip.add(thighLayer.mesh);
    hairLayers.push(thighLayer);
  }

  // --- LAYER E: BUSHY BLACK TAIL SWITCH TUFT (90 locks on Tail Tip!) ---
  const tailHair = [];
  for (let i = 0; i < 90; i++) {
    const ang = rand() * Math.PI * 2;
    const r = rand() * 0.042;
    const y = -0.02 - rand() * 0.14;
    const len = 0.20 + rand() * 0.18;
    const w = 0.065 + rand() * 0.045;
    tailHair.push({
      x: Math.sin(ang) * r,
      y,
      z: Math.cos(ang) * r,
      rx: (rand() - 0.5) * 0.28,
      ry: ang,
      rz: (rand() - 0.5) * 0.28,
      sx: w, sy: len, sz: w,
      color: cEspresso.clone().lerp(cDarkUmber, rand() * 0.22),
      phase: rand() * Math.PI * 2,
      swayAmp: 0.24
    });
  }
  const tailHairLayer = createHairLayerMesh(hairGeo, hairMat, tailHair);
  tailSegments[tailSegments.length - 1].add(tailHairLayer.mesh);
  hairLayers.push(tailHairLayer);

  const totalHairLocks = hairLayers.reduce((sum, l) => sum + l.maxCount, 0);

  // Reusable scratch object for dynamic hair-sway updates without per-frame GC allocations!
  const _dummy = new THREE.Object3D();

  function setHairDensity(ratio) {
    const r = THREE.MathUtils.clamp(ratio, 0, 1);
    for (const layer of hairLayers) {
      const cnt = Math.round(layer.maxCount * r);
      layer.mesh.count = cnt;
      layer.mesh.visible = cnt > 0;
    }
  }

  function setWireframeMode(enabled) {
    coatMat.wireframe = enabled;
    darkCoatMat.wireframe = enabled;
    legCoatMat.wireframe = enabled;
    muzzleMat.wireframe = enabled;
    hornMat.wireframe = enabled;
  }

  /**
   * Subtle live wind & stride-impact hair sway on beard, throat mane, belly fringe, chaps & tail switch!
   * Updates only swaying tufts cleanly & cheaply (~2 ms budget, zero allocations).
   */
  function updateHairSway(time, windStrength = 0.45, motionEnergy = 0.2) {
    const ampScale = (windStrength * 0.75 + motionEnergy * 1.15);
    if (ampScale < 0.01) return;

    // Animate dynamic layers (neck mane, head beard, foreleg chaps, tail switch, plus every 4th torso cape tuft)
    for (let li = 0; li < hairLayers.length; li++) {
      const layer = hairLayers[li];
      const count = layer.mesh.count;
      if (count === 0) continue;
      const step = li === 0 ? 4 : 1; // Torso cape ripples softly; beard/chaps/tail sway at 100% fidelity!
      for (let i = 0; i < count; i += step) {
        const b = layer.baseMats[i];
        const w1 = Math.sin(time * (2.6 + motionEnergy * 4.2) + b.phase);
        const w2 = Math.cos(time * (1.8 + motionEnergy * 3.0) + b.phase * 1.3);
        const sway = b.swayAmp * ampScale;
        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(b.rx + w1 * sway, b.ry, b.rz + w2 * sway * 0.85);
        _dummy.scale.set(b.sx, b.sy, b.sz);
        _dummy.updateMatrix();
        layer.mesh.setMatrixAt(i, _dummy.matrix);
      }
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    root,
    bodyPivot,
    torsoMesh,
    neckPivot,
    headPivot,
    jawPivot,
    ears,
    legs,
    tailSegments,
    nostrilAnchors,
    hairLayers,
    totalHairLocks,
    setHairDensity,
    setWireframeMode,
    updateHairSway
  };
}
