import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Deterministic Mulberry32 PRNG for seeded procedural fortifications.
 */
export function createSeededRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure FLAT UNTEXTURED architectural resin / matte military steel palette.
 * High sculptural detail comes purely from crisp beveled 3D geometry & flat shading (ZERO textures).
 */
export function createFlatFortressPalette() {
  const mat = (hex, rough = 0.80, metal = 0.14) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: rough,
      metalness: metal,
      flatShading: true
    });

  return {
    concreteLight: mat(0xa8afb6, 0.84, 0.06),
    concreteMid:   mat(0x838b94, 0.86, 0.08),
    concreteDark:  mat(0x5b626b, 0.88, 0.10),
    concreteDeep:  mat(0x41474e, 0.90, 0.12),
    seawallTeal:   mat(0x8fa3a2, 0.82, 0.10),
    seawallTrim:   mat(0x637375, 0.80, 0.16),
    steelDark:     mat(0x32383e, 0.58, 0.48),
    steelGunmetal: mat(0x4f5861, 0.54, 0.52),
    steelBright:   mat(0x8b949d, 0.46, 0.62),
    railTurretGrn: mat(0x4b634f, 0.72, 0.24),
    sandbagTan:    mat(0x9f8c70, 0.92, 0.02),
    sandbagMid:    mat(0x8c795e, 0.93, 0.02),
    sandbagDark:   mat(0x75644d, 0.94, 0.02),
    bermEarth:     mat(0x5c6166, 0.95, 0.02),
    bermRimMoss:   mat(0x4f5b3a, 0.95, 0.02),
    duckboardIron: mat(0x697078, 0.78, 0.22),
    rubbleGrey:    mat(0x6f757c, 0.92, 0.04),
    wireMetal:     mat(0x9ca4ac, 0.42, 0.72)
  };
}

/**
 * Helper: Beveled extruded cross-section along X (length).
 */
function createExtrudedProfileX(pts2D, length, bevel = 0.06) {
  const shape = new THREE.Shape();
  shape.moveTo(pts2D[0][0], pts2D[0][1]);
  for (let i = 1; i < pts2D.length; i++) shape.lineTo(pts2D[i][0], pts2D[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1
  });
  geo.rotateY(Math.PI * 0.5);
  geo.translate(-length * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail plump pillowed sandbag geometry (sculpted pinched ends + soft rounded pillow crown, flat-shaded!)
 */
function createSculptedSandbagGeometry() {
  const geo = new THREE.BoxGeometry(1.32, 0.48, 0.78, 5, 3, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / 0.66;
    const ny = y / 0.24;
    const nz = z / 0.39;
    // Bulge center into a plump filled sack & pinch end seams!
    const endPinch = 1.0 - 0.36 * Math.pow(Math.abs(nx), 2.4);
    const crownBulge = 1.0 + 0.22 * (1.0 - nx * nx) * (1.0 - nz * nz);
    y = y * endPinch * crownBulge;
    z = z * (0.86 + 0.22 * (1.0 - nx * nx * 0.65) * (1.0 - ny * ny * 0.5));
    // Slight realistic sack sag along bottom
    if (y < 0) y *= 0.85;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail sculpted winged relief emblem (like the molded concrete emblems on Ref 1 & Ref 2 glacis walls!)
 */
function buildArmoredReliefEmblem(pal, scale = 1.0) {
  const g = new THREE.Group();
  // Central octagonal armored boss / skull-shield medallion
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.34 * scale, 0.14 * scale, 6), pal.concreteLight);
  boss.rotation.x = Math.PI * 0.5;
  g.add(boss);

  // Sculpted stepped eagle-wing chevron reliefs left & right
  for (const s of [-1, 1]) {
    for (let feather = 0; feather < 3; feather++) {
      const len = (0.88 - feather * 0.16) * scale;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.11 * scale, 0.09 * scale),
        pal.concreteLight
      );
      bar.position.set(s * (0.48 + len * 0.28 - feather * 0.08 * scale), (0.10 - feather * 0.13) * scale, 0);
      bar.rotation.z = s * (0.14 - feather * 0.06);
      g.add(bar);
    }
  }
  return g;
}

/**
 * True 3D Helical Concertina Razor Wire Coil (TubeGeometry along a dense 18-turn 3D helix + steel pickets!)
 * Faithfully matches the exact coiled wire loops lying outside the trench parapet in Image 2!
 */
export function buildConcertinaRazorWire(pal, length = 9.0, radius = 0.58) {
  const g = new THREE.Group();
  const turns = Math.max(10, Math.round(length * 2.1));
  const samples = turns * 10;
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const ang = t * turns * Math.PI * 2;
    const x = -length * 0.5 + t * length;
    const y = radius + Math.sin(ang) * radius;
    const z = Math.cos(ang) * radius * 0.92;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, samples, 0.032, 4, false);
  const wireMesh = new THREE.Mesh(tubeGeo, pal.wireMetal);
  wireMesh.castShadow = true;
  g.add(wireMesh);

  // Diagonal X-braced steel screw-pickets anchoring the concertina wire
  const stakeGeo = new THREE.CylinderGeometry(0.045, 0.055, radius * 2.35, 5);
  const picketCount = Math.max(3, Math.floor(length / 3.0) + 1);
  for (let p = 0; p < picketCount; p++) {
    const px = -length * 0.46 + (p / (picketCount - 1)) * (length * 0.92);
    const s1 = new THREE.Mesh(stakeGeo, pal.steelDark);
    s1.position.set(px, radius * 0.95, 0);
    s1.rotation.x = 0.26;
    g.add(s1);
  }
  return g;
}

/**
 * High-detail Twin-Barrel Heavy AA Autocannon Emplacement (matches right spur of Image 2!)
 */
export function buildTrenchAAAutocannon(pal) {
  const g = new THREE.Group();

  // Heavy bolted cruciform base plate & rotating pedestal
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.24, 8), pal.steelDark);
  basePlate.position.y = 0.12;
  g.add(basePlate);

  const turret = new THREE.Group();
  turret.position.y = 0.24;

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.05, 8), pal.steelGunmetal);
  pedestal.position.y = 0.52;
  turret.add(pedestal);

  // Sloped armored gun shield with twin barrel cutouts & sighting slot
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 0.16), pal.concreteMid);
  shield.position.set(0, 1.35, 0.42);
  shield.rotation.x = -0.22;
  shield.castShadow = true;
  turret.add(shield);

  // Gunner seat + elevation handwheel on side
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.52), pal.steelDark);
  seat.position.set(0, 0.85, -0.58);
  turret.add(seat);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 5, 10), pal.steelBright);
  wheel.position.set(0.62, 1.15, -0.15);
  wheel.rotation.y = Math.PI * 0.5;
  turret.add(wheel);

  // Twin long perforated autocannon barrels + ammo drum magazines + flash suppressors!
  const cradle = new THREE.Group();
  cradle.position.set(0, 1.42, 0.28);
  cradle.rotation.x = -0.28; // elevated ready for air/ground fire!
  for (const bx of [-0.30, 0.30]) {
    const breech = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1.15), pal.steelDark);
    breech.position.set(bx, 0, 0.05);
    cradle.add(breech);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 10), pal.steelGunmetal);
    drum.rotation.z = Math.PI * 0.5;
    drum.position.set(bx * 1.85, 0.12, -0.1);
    cradle.add(drum);

    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 8), pal.steelGunmetal);
    jacket.rotation.x = Math.PI * 0.5;
    jacket.position.set(bx, 0.04, 1.15);
    cradle.add(jacket);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 8), pal.steelBright);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(bx, 0.04, 2.65);
    barrel.castShadow = true;
    cradle.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 6), pal.steelDark);
    muzzle.rotation.x = -Math.PI * 0.5;
    muzzle.position.set(bx, 0.04, 3.88);
    cradle.add(muzzle);
  }
  turret.add(cradle);
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/**
 * IMAGE 2 LEFT (`4295fba8...`): High-Detail Circular Sandbag-Ringed Siege Howitzer Emplacement!
 * Faithfully reproduces:
 *   - Sculpted organic cratered berm mound with expanded steel grating plates & broken wheel debris
 *   - Multi-course staggered walls of plump pillowed sculpted sandbags
 *   - Curved concrete bunker casemate section on left flank with hexagonal bolted rooftop cupola
 *   - Detailed heavy multi-cylinder breech-loading artillery cannon with riveted side cheeks & recoil cylinders!
 */
export function buildHighDetailSandbagArtilleryPit(pal, rng) {
  const g = new THREE.Group();
  const radius = 5.4;

  // 1. Irregular organic mounded earth/rubble berm base (matches sculpted miniature base!)
  const moundGeo = new THREE.CylinderGeometry(radius + 0.9, radius + 1.95, 0.72, 18, 2);
  const mPos = moundGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    const x = mPos.getX(i), y = mPos.getY(i), z = mPos.getZ(i);
    const a = Math.atan2(z, x);
    const wobble = 1.0 + 0.08 * Math.sin(a * 3 + 0.5) + 0.05 * Math.cos(a * 5);
    mPos.setXYZ(i, x * wobble, y + (y > 0 ? Math.sin(a * 4) * 0.08 : 0), z * wobble);
  }
  moundGeo.computeVertexNormals();
  const mound = new THREE.Mesh(moundGeo, pal.bermEarth);
  mound.position.y = 0.36;
  mound.receiveShadow = true;
  g.add(mound);

  // Subtle dark outer moss/grass collar rim around berm base (Image 2 detail!)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(radius + 1.65, 0.24, 5, 20), pal.bermRimMoss);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = 0.16;
  g.add(collar);

  // 2. Perforated steel trench-matting grating floor inside the pit (individual cross-ribbed iron deck plates!)
  const deckSlab = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.55, radius - 0.55, 0.16, 16), pal.concreteDeep);
  deckSlab.position.y = 0.72;
  deckSlab.receiveShadow = true;
  g.add(deckSlab);

  for (let r = -3; r <= 3; r++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.45, 0.07, 0.26), pal.duckboardIron);
    slat.position.set(0, 0.82, r * 0.95);
    g.add(slat);
  }
  for (let c = -3; c <= 3; c++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, radius * 1.45), pal.steelDark);
    slat.position.set(c * 0.95, 0.83, 0);
    g.add(slat);
  }

  // 3. Left-flank curved concrete casemate bunker wall + bolted hexagonal cupola hatch (exact Image 2 top-left detail!)
  const bunkerArc = new THREE.Group();
  const bunkerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 0.25, radius + 0.35, 2.85, 8, 1, false, Math.PI * 0.62, Math.PI * 0.68),
    pal.concreteMid
  );
  bunkerWall.position.y = 2.05;
  bunkerWall.castShadow = true;
  bunkerArc.add(bunkerWall);

  // Armored bunker corner roof block & hexagonal cupola hatch
  const roofBlock = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.35, 2.95, 6), pal.concreteLight);
  roofBlock.position.set(-2.95, 2.1, -2.55);
  roofBlock.castShadow = true;
  bunkerArc.add(roofBlock);

  const cupolaRing = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 0.42, 8), pal.concreteDark);
  cupolaRing.position.set(-2.95, 3.75, -2.55);
  bunkerArc.add(cupolaRing);

  const cupolaHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.48, 8), pal.steelGunmetal);
  cupolaHatch.position.set(-2.95, 3.78, -2.55);
  bunkerArc.add(cupolaHatch);
  g.add(bunkerArc);

  // 4. Staggered 4-Course Curved Wall of Plump Sculpted Sandbags!
  const bagGeo = createSculptedSandbagGeometry();
  const bagMats = [pal.sandbagTan, pal.sandbagMid, pal.sandbagDark];
  for (let tier = 0; tier < 4; tier++) {
    const count = 24;
    const r = radius - 0.08 - tier * 0.08;
    const y = 0.92 + tier * 0.43;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (tier % 2) * 0.13;
      // Skip where the concrete bunker casemate sits (back-left) & narrow timber brace gap
      if (ang > Math.PI * 0.78 && ang < Math.PI * 1.28) continue;
      // Lower front firing embrasure notch on top 2 courses
      if (tier >= 2 && Math.abs(ang - Math.PI * 0.5) < 0.24) continue;

      const bag = new THREE.Mesh(bagGeo, bagMats[(i * 3 + tier) % 3]);
      bag.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      bag.rotation.y = -ang + Math.PI * 0.5;
      bag.rotation.z = ((i * 11 + tier * 7) % 5 - 2) * 0.035;
      bag.rotation.x = ((i * 5 + tier) % 3 - 1) * 0.025;
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }

  // Timber revetment beam & broken spoked steel wheel debris embedded outside the front sandbags (exact Image 2 detail!)
  const timber = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.36), pal.sandbagDark);
  timber.position.set(0, 1.85, radius - 0.15);
  g.add(timber);

  const debrisWheel = new THREE.Group();
  debrisWheel.position.set(-1.35, 0.72, radius + 0.72);
  debrisWheel.rotation.set(Math.PI * 0.44, 0.18, 0.12);
  debrisWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.11, 6, 12), pal.steelGunmetal));
  for (let sp = 0; sp < 6; sp++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.65, 0.08), pal.steelDark);
    spoke.rotation.z = (sp / 6) * Math.PI;
    debrisWheel.add(spoke);
  }
  g.add(debrisWheel);

  // 5. Heavy Multi-Cylinder Breech-Loading Siege Artillery Gun (exact Image 2 center cannon!)
  const gun = new THREE.Group();
  gun.position.set(0.15, 0.85, -0.35);

  // Heavy riveted base cradle & angled side trunnion cheek plates
  const cradleBase = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.65, 3.6), pal.steelDark);
  cradleBase.position.y = 0.32;
  gun.add(cradleBase);

  for (const sx of [-1.05, 1.05]) {
    const cheek = new THREE.Mesh(
      createExtrudedProfileX([[-1.6, 0], [1.8, 0], [1.3, 2.35], [-0.9, 2.35]], 0.38, 0.04),
      pal.concreteMid
    );
    cheek.rotation.y = Math.PI * 0.5;
    cheek.position.set(sx, 0.55, 0);
    cheek.castShadow = true;
    gun.add(cheek);

    // Elevation gear quadrant arc
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 5, 10, Math.PI * 0.65), pal.steelGunmetal);
    arc.position.set(sx * 1.18, 1.55, -0.25);
    arc.rotation.y = Math.PI * 0.5;
    gun.add(arc);
  }

  // Triple stacked hydraulic recoil cylinders + heavy main siege cannon barrel!
  const barrelPivot = new THREE.Group();
  barrelPivot.position.set(0, 2.25, 0.35);
  barrelPivot.rotation.x = -0.36; // dramatic siege elevation!

  const breechBlock = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.85), pal.steelGunmetal);
  breechBlock.position.set(0, 0, -0.55);
  barrelPivot.add(breechBlock);

  // Triple signature recoil recuperator cylinders under/above breech (Image 2 detail!)
  for (const [rx, ry] of [[-0.48, -0.45], [0.48, -0.45], [0, 0.62]]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.65, 10), pal.concreteLight);
    cyl.rotation.x = Math.PI * 0.5;
    cyl.position.set(rx, ry, 0.75);
    barrelPivot.add(cyl);
  }

  const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 5.2, 12), pal.steelDark);
  mainBarrel.rotation.x = Math.PI * 0.5;
  mainBarrel.position.set(0, 0.10, 2.55);
  mainBarrel.castShadow = true;
  barrelPivot.add(mainBarrel);

  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.95), pal.steelGunmetal);
  muzzleBrake.position.set(0, 0.10, 5.25);
  barrelPivot.add(muzzleBrake);

  gun.add(barrelPivot);
  g.add(gun);
  g.userData.turret = gun;

  return g;
}

/**
 * Helper: Push an oriented quad (2 triangles) into position/index arrays, automatically checking
 * winding order against `expectedNormal` so EVERY face normal is 100% outward-facing!
 */
function pushOrientedQuad(positions, indices, a, b, c, d, expectedNormal) {
  const base = positions.length / 3;
  positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
  const e1 = new THREE.Vector3().subVectors(b, a);
  const e2 = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(e1, e2);
  if (n.dot(expectedNormal) >= 0) {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/**
 * Compute exact outward face frame (FaceT, FaceU, FaceN, hyp) for a dark-grey beveled-triangle
 * sloped wall running from 2D inner edge `pA -> pB` with horizontal outward normal `nOut`.
 *   - FaceT: unit tangent along wall (pA -> pB)
 *   - FaceU: unit vector running UP the sloped face from outer bottom toe (wOut, 0) to outer top rim (wRim, H)
 *   - FaceN: exact unit outward surface normal perpendicular to the sloped face!
 */
export function computeSlopedWallFrame(pA, pB, nOut, wRim, wOut, wallH) {
  const dx = pB.x - pA.x;
  const dz = pB.z - pA.z;
  const len = Math.hypot(dx, dz) || 1;
  const faceT = new THREE.Vector3(dx / len, 0, dz / len);
  const run = wOut - wRim;
  const hyp = Math.hypot(run, wallH) || 1;
  const faceU = new THREE.Vector3((-nOut.x * run) / hyp, wallH / hyp, (-nOut.z * run) / hyp).normalize();
  const faceN = new THREE.Vector3((nOut.x * wallH) / hyp, run / hyp, (nOut.z * wallH) / hyp).normalize();
  return { faceT, faceU, faceN, len, run, hyp };
}

/**
 * Build a WATERTIGHT MITERED DARK-GREY BEVELED-TRIANGLE GLACIS PRISM between 2D inner points `pA -> pB`.
 * Uses exact corner bisector miters (`miterA`, `miterB`) so adjacent straight walls and special angle
 * compartment walls lock together with ZERO gaps at ANY angle!
 */
function createMiteredGlacisPrism(pA, pB, nOut, miterA, miterB, wRim, wOut, wallH) {
  const dotA = Math.max(0.42, miterA.x * nOut.x + miterA.z * nOut.z);
  const dotB = Math.max(0.42, miterB.x * nOut.x + miterB.z * nOut.z);
  const sA = Math.min(2.35, 1.0 / dotA);
  const sB = Math.min(2.35, 1.0 / dotB);

  const aInBot  = new THREE.Vector3(pA.x, 0, pA.z);
  const aOutBot = new THREE.Vector3(pA.x + miterA.x * wOut * sA, 0, pA.z + miterA.z * wOut * sA);
  const aOutRim = new THREE.Vector3(pA.x + miterA.x * wRim * sA, wallH, pA.z + miterA.z * wRim * sA);
  const aInTop  = new THREE.Vector3(pA.x, wallH, pA.z);

  const bInBot  = new THREE.Vector3(pB.x, 0, pB.z);
  const bOutBot = new THREE.Vector3(pB.x + miterB.x * wOut * sB, 0, pB.z + miterB.z * wOut * sB);
  const bOutRim = new THREE.Vector3(pB.x + miterB.x * wRim * sB, wallH, pB.z + miterB.z * wRim * sB);
  const bInTop  = new THREE.Vector3(pB.x, wallH, pB.z);

  const frame = computeSlopedWallFrame(pA, pB, nOut, wRim, wOut, wallH);
  const nIn = new THREE.Vector3(-nOut.x, 0, -nOut.z);
  const nUp = new THREE.Vector3(0, 1, 0);
  const nDn = new THREE.Vector3(0, -1, 0);

  const positions = [];
  const indices = [];

  // 1. Sloped outer dark-grey glacis face (exact normal = frame.faceN)
  pushOrientedQuad(positions, indices, aOutBot, bOutBot, bOutRim, aOutRim, frame.faceN);
  // 2. Top parapet flat lip
  pushOrientedQuad(positions, indices, aInTop, aOutRim, bOutRim, bInTop, nUp);
  // 3. Inner vertical trench wall face
  pushOrientedQuad(positions, indices, aInBot, aInTop, bInTop, bInBot, nIn);
  // 4. Bottom footprint
  pushOrientedQuad(positions, indices, aInBot, bInBot, bOutBot, aOutBot, nDn);
  // 5. End caps at A and B
  pushOrientedQuad(positions, indices, aInBot, aOutBot, aOutRim, aInTop, frame.faceT.clone().negate());
  pushOrientedQuad(positions, indices, bInBot, bInTop, bOutRim, bOutBot, frame.faceT);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.slopedFaceNormal = frame.faceN.clone();
  return geo;
}

/**
 * Build a LIGHTER-GREY BEVELED REINFORCEMENT ARMOR PLATE seated DIRECTLY ON TOP OF THE
 * DARKER-GREY SLOPED FACE AT THE EXACT SAME SLOPE ANGLE (`dot(plateFrontNormal, darkFaceNormal) === 1.0`)!
 *
 * Every vertex is placed explicitly in the sloped face's orthonormal frame (FaceT, FaceU, FaceN):
 *   - Back base sits flush at d = -0.025 (zero floating gap)
 *   - Outer beveled reinforcement face sits strictly parallel on plane d = +thickness (EXACT SAME ANGLE!)
 *   - Tapered armored buttress shape: wider foot at bottom toe, chamfered bevel sides tapering up to parapet crest!
 */
function createSlopedFaceReinforcementPlate(pA, pB, nOut, wRim, wOut, wallH, uCenter, opts = {}) {
  const frame = computeSlopedWallFrame(pA, pB, nOut, wRim, wOut, wallH);
  const { faceT, faceU, faceN, hyp } = frame;

  const botW = opts.botW ?? 1.26;
  const topW = opts.topW ?? 0.68;
  const thickness = opts.thickness ?? 0.25;
  const bevelSide = opts.bevelSide ?? 0.16;
  const s0 = (opts.sStartFrac ?? 0.02) * hyp;
  const s1 = (opts.sEndFrac ?? 0.995) * hyp;

  // Origin on bottom toe edge at uCenter along pA -> pB
  const origin = new THREE.Vector3(
    pA.x + faceT.x * uCenter + nOut.x * wOut,
    0,
    pA.z + faceT.z * uCenter + nOut.z * wOut
  );

  const pt = (tOff, sOff, dOff) => new THREE.Vector3(
    origin.x + faceT.x * tOff + faceU.x * sOff + faceN.x * dOff,
    origin.y + faceT.y * tOff + faceU.y * sOff + faceN.y * dOff,
    origin.z + faceT.z * tOff + faceU.z * sOff + faceN.z * dOff
  );

  // Back quad (embedded 2.5cm inside darker-grey sloped face -> airtight flush contact!)
  const bBL = pt(-botW * 0.5, s0, -0.025);
  const bBR = pt( botW * 0.5, s0, -0.025);
  const bTR = pt( topW * 0.5, s1, -0.025);
  const bTL = pt(-topW * 0.5, s1, -0.025);

  // Front quad (strictly at d = +thickness -> GUARANTEED 100% IDENTICAL FACE ANGLE TO DARKER-GREY FACE!)
  const fBotHalf = Math.max(0.14, botW * 0.5 - bevelSide);
  const fTopHalf = Math.max(0.10, topW * 0.5 - bevelSide * 0.78);
  const fBL = pt(-fBotHalf, s0 + 0.14, thickness);
  const fBR = pt( fBotHalf, s0 + 0.14, thickness);
  const fTR = pt( fTopHalf, s1 - 0.10, thickness);
  const fTL = pt(-fTopHalf, s1 - 0.10, thickness);

  const positions = [];
  const indices = [];

  // Front outer face (EXACT SAME ANGLE AS DARK-GREY SLOPED FACE: normal === faceN!)
  pushOrientedQuad(positions, indices, fBL, fBR, fTR, fTL, faceN);
  // Left chamfer bevel
  pushOrientedQuad(positions, indices, bBL, fBL, fTL, bTL, faceT.clone().negate().add(faceN).normalize());
  // Right chamfer bevel
  pushOrientedQuad(positions, indices, bBR, bTR, fTR, fBR, faceT.clone().add(faceN).normalize());
  // Top chamfer bevel (meets parapet rim cleanly)
  pushOrientedQuad(positions, indices, bTL, fTL, fTR, bTR, faceU.clone().add(faceN).normalize());
  // Bottom toe bevel
  pushOrientedQuad(positions, indices, bBL, bBR, fBR, fBL, faceU.clone().negate().add(faceN).normalize());

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.isSlopedReinforcement = true;
  geo.userData.faceNormal = faceN.clone();
  return geo;
}

/**
 * Helper: Build a single dark-grey sloped beveled-triangle wall edge with ALL of its:
 *   - Mitered darker-grey beveled-triangle glacis base
 *   - Lighter-grey beveled armor reinforcement plates sitting FLUSH ON TOP OF THE FACE AT THE EXACT SAME ANGLE
 *   - Raised parapet top cap ribs, bolt-studs, and optional winged relief emblem flush on the sloped face
 *   - Interior trench revetment stanchions, horizontal shuttering slats & lower fire-step banquette!
 */
function buildDetailedGlacisWallEdge(pal, pA, pB, nOut, miterA, miterB, cfg = {}) {
  const g = new THREE.Group();
  const wRim = cfg.wRim ?? 0.58;
  const wOut = cfg.wOut ?? 3.05;
  const wallH = cfg.wallH ?? 2.65;
  const frame = computeSlopedWallFrame(pA, pB, nOut, wRim, wOut, wallH);
  const { faceT, faceU, faceN, len, hyp } = frame;

  // 1. Darker-grey beveled-triangle sloped glacis base!
  const baseGeo = createMiteredGlacisPrism(pA, pB, nOut, miterA, miterB, wRim, wOut, wallH);
  const baseMesh = new THREE.Mesh(baseGeo, pal.concreteDark);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.userData.role = 'glacis_base';
  baseMesh.userData.slopedFaceNormal = faceN.clone();
  g.add(baseMesh);

  // Compute safe interior margin from mitered ends so reinforcements never hang past a sharp corner
  const endMargin = Math.min(len * 0.24, cfg.endMargin ?? 0.95);
  const usableLen = Math.max(0, len - endMargin * 2);

  // 2. Lighter-grey reinforcement armor plates ON TOP OF the dark-grey sloped face (EXACT SAME FACE ANGLE!)
  const spacing = cfg.reinforcementSpacing ?? 2.25;
  const plateCount = cfg.forceSinglePlate
    ? 1
    : (usableLen >= 0.8 ? Math.max(1, Math.round(usableLen / spacing)) : (len >= 1.8 ? 1 : 0));

  for (let i = 0; i < plateCount; i++) {
    const uCenter = plateCount === 1
      ? len * 0.5
      : endMargin + ((i + 0.5) / plateCount) * usableLen;

    const plateGeo = createSlopedFaceReinforcementPlate(pA, pB, nOut, wRim, wOut, wallH, uCenter, {
      botW: Math.min(1.28, (usableLen / Math.max(1, plateCount)) * 0.62),
      topW: Math.min(0.72, (usableLen / Math.max(1, plateCount)) * 0.36),
      thickness: cfg.reinforcementThickness ?? 0.26,
      bevelSide: 0.15
    });
    const plateMesh = new THREE.Mesh(plateGeo, pal.concreteLight);
    plateMesh.castShadow = true;
    plateMesh.receiveShadow = true;
    plateMesh.userData.role = 'slope_reinforcement';
    plateMesh.userData.slopedFaceNormal = faceN.clone();
    plateMesh.userData.parentBaseNormal = faceN.clone();
    g.add(plateMesh);

    // Secondary raised armored center spine strap strictly on top of the reinforcement face (same angle!)
    const strapGeo = createSlopedFaceReinforcementPlate(pA, pB, nOut, wRim, wOut, wallH, uCenter, {
      botW: 0.34,
      topW: 0.22,
      thickness: (cfg.reinforcementThickness ?? 0.26) + 0.06,
      bevelSide: 0.05,
      sStartFrac: 0.10,
      sEndFrac: 0.95
    });
    const strapMesh = new THREE.Mesh(strapGeo, pal.concreteMid);
    strapMesh.userData.role = 'slope_reinforcement_rib';
    strapMesh.userData.slopedFaceNormal = faceN.clone();
    g.add(strapMesh);

    // Bolted parapet tie-down lug sitting cleanly on the top parapet lip directly above each reinforcement
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.24, 7), pal.concreteLight);
    stud.position.set(
      pA.x + faceT.x * uCenter + nOut.x * (wRim * 0.55),
      wallH + 0.12,
      pA.z + faceT.z * uCenter + nOut.z * (wRim * 0.55)
    );
    g.add(stud);
  }

  // Optional sculpted winged emblem flush on the sloped face (between reinforcements or centered!)
  if (cfg.withEmblem && len >= 2.6) {
    const emb = buildArmoredReliefEmblem(pal, cfg.emblemScale ?? 0.78);
    const uMid = len * 0.5;
    const midPt = new THREE.Vector3(
      pA.x + faceT.x * uMid + nOut.x * wOut,
      0,
      pA.z + faceT.z * uMid + nOut.z * wOut
    ).addScaledVector(faceU, hyp * 0.50).addScaledVector(faceN, (cfg.reinforcementThickness ?? 0.26) + 0.05);
    emb.position.copy(midPt);
    // Align emblem's local +Z strictly to faceN and +Y strictly to faceU!
    const basis = new THREE.Matrix4().makeBasis(faceT, faceU, faceN);
    emb.quaternion.setFromRotationMatrix(basis);
    g.add(emb);
  }

  // 3. Detailed Interior Trench Wall: chamfered vertical stanchions, recessed horizontal shuttering slats & fire-step!
  if (cfg.withInteriorDetail !== false && len >= 1.5) {
    const yawWall = Math.atan2(-faceT.z, faceT.x);
    const midX = (pA.x + pB.x) * 0.5;
    const midZ = (pA.z + pB.z) * 0.5;
    const nIn = new THREE.Vector3(-nOut.x, 0, -nOut.z);

    // Lower interior fire-step banquette along trench bottom
    const stepLen = Math.max(0.5, len - 0.35);
    const fireStep = new THREE.Mesh(new THREE.BoxGeometry(stepLen, 0.52, 0.44), pal.concreteDeep);
    fireStep.position.set(midX + nIn.x * 0.22, 0.56, midZ + nIn.z * 0.22);
    fireStep.rotation.y = yawWall;
    g.add(fireStep);

    const bayCount = Math.max(1, Math.floor(len / 2.25));
    const bayW = len / bayCount;
    for (let b = 0; b <= bayCount; b++) {
      const u = b * bayW;
      if (b > 0 && b < bayCount) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH - 0.32, 0.26), pal.concreteLight);
        pillar.position.set(pA.x + faceT.x * u + nIn.x * 0.06, wallH * 0.5 + 0.12, pA.z + faceT.z * u + nIn.z * 0.06);
        pillar.rotation.y = yawWall;
        g.add(pillar);
      }
      if (b < bayCount && bayW > 0.9) {
        const uMid = (b + 0.5) * bayW;
        for (let sh = 0; sh < 4; sh++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.40, 0.13, 0.10), pal.concreteMid);
          slat.position.set(
            pA.x + faceT.x * uMid + nIn.x * 0.04,
            0.94 + sh * 0.42,
            pA.z + faceT.z * uMid + nIn.z * 0.04
          );
          slat.rotation.y = yawWall;
          g.add(slat);
        }
      }
    }
  }

  return g;
}

/**
 * Helper: Exact 2D ray-ray intersection for mitered inner concave walls.
 */
function intersect2DRays(p1, d1, p2, d2) {
  const denom = d1.x * d2.z - d1.z * d2.x;
  if (Math.abs(denom) < 1e-5) {
    return { x: (p1.x + p2.x) * 0.5, z: (p1.z + p2.z) * 0.5 };
  }
  const dx = p2.x - p1.x;
  const dz = p2.z - p1.z;
  const t = (dx * d2.z - dz * d2.x) / denom;
  return { x: p1.x + d1.x * t, z: p1.z + d1.z * t };
}

/**
 * Helper: Extrude a custom 2D XZ polygon floor slab (height `thickness` starting at y = 0).
 */
function createPolygonFloorSlab(ptsXZ, thickness, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(ptsXZ[0].x, -ptsXZ[0].z);
  for (let i = 1; i < ptsXZ.length; i++) shape.lineTo(ptsXZ[i].x, -ptsXZ[i].z);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * UNIVERSAL ARBITRARY-POLYLINE FORTIFICATION GENERATOR!
 * Given ANY polyline `rawPoints = [{x, z}, ...]` (straight, L-corner, Zig-Zag, V-salient, S-bend,
 * polygonal perimeter, or live user-drawn custom line):
 *   1. Draws continuous high-detail darker-grey beveled-triangle glacis trench walls along EVERY span,
 *      with lighter-grey armor reinforcement plates mounted FLUSH ON TOP OF THE FACE AT THE EXACT SAME ANGLE!
 *   2. Automatically detects EVERY bend angle vertex and trims adjacent straight spans cleanly so there
 *      are ZERO blocking overlaps, inserting a WATER-TIGHT SPECIAL ANGLE COMPARTMENT at EVERY bend:
 *        - `weapon_spur`: Flared hexagonal Twin-AA Heavy Autocannon Bastion Spur projecting along bend bisector!
 *        - `corner_casemate`: Covered Octagonal Armored Corner Pillbox with firing visors & 8-lug rooftop cupola!
 *        - `command_alcove`: Expanded reinforced firing-step & observation corner bay with overhead blast beams!
 *   3. Places optional True Hollow-Arched Covered Tunnel Bunkers along long straight spans + watertight beveled end-caps!
 */
export function buildFortificationAlongPolyline(pal, rawPoints, options = {}) {
  const g = new THREE.Group();
  g.name = 'PolylineFortificationNetwork';

  // Normalize & deduplicate consecutive points
  const pts = [];
  for (const rp of rawPoints || []) {
    const p = { x: rp.x, z: rp.z };
    if (pts.length === 0 || Math.hypot(p.x - pts[pts.length - 1].x, p.z - pts[pts.length - 1].z) > 0.6) {
      pts.push(p);
    }
  }
  if (pts.length < 2) return g;

  const trenchW = options.trenchWidth ?? 3.3;
  const wIn = trenchW * 0.5;
  const wallH = options.wallHeight ?? 2.65;
  const wRim = options.lipWidth ?? 0.58;
  const wOut = options.glacisWidth ?? 3.05;
  const segTypes = options.segmentTypes || [];
  const compTypes = options.compartmentTypes || [];
  const withRazorWire = options.withRazorWire !== false;
  const withEndCaps = options.endCaps !== false;

  const nPts = pts.length;
  const nSegs = nPts - 1;
  const dirs = [];
  const lens = [];
  const rightN = [];
  const leftN = [];

  for (let i = 0; i < nSegs; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const L = Math.hypot(dx, dz) || 1;
    const d = { x: dx / L, z: dz / L };
    dirs.push(d);
    lens.push(L);
    // In XZ (Y up): Right of d is (-d.z, d.x); Left of d is (d.z, -d.x)
    rightN.push({ x: -d.z, z: d.x });
    leftN.push({ x: d.z, z: -d.x });
  }

  // Analyze every interior vertex k to determine bend angle, trim distance & special compartment type
  const vertexInfo = new Array(nPts).fill(null);
  const trims = new Array(nPts).fill(0);
  // Store exact end miters for each straight span side so straight spans lock seamlessly to compartments!
  const spanMiterStartL = new Array(nSegs).fill(null);
  const spanMiterStartR = new Array(nSegs).fill(null);
  const spanMiterEndL = new Array(nSegs).fill(null);
  const spanMiterEndR = new Array(nSegs).fill(null);

  const compartmentLog = [];
  const turretsCreated = [];

  for (let k = 1; k < nPts - 1; k++) {
    const din = dirs[k - 1];
    const dout = dirs[k];
    const det = din.x * dout.z - din.z * dout.x; // > 0 => Right turn, < 0 => Left turn
    const dot = THREE.MathUtils.clamp(din.x * dout.x + din.z * dout.z, -1, 1);
    const turnAngle = Math.atan2(det, dot);
    const absTurn = Math.abs(turnAngle);

    if (absTurn < 0.12) {
      // Nearly collinear: simple mitered pass-through
      trims[k] = 0;
      const mR = new THREE.Vector2(rightN[k - 1].x + rightN[k].x, rightN[k - 1].z + rightN[k].z).normalize();
      const mL = new THREE.Vector2(leftN[k - 1].x + leftN[k].x, leftN[k - 1].z + leftN[k].z).normalize();
      spanMiterEndR[k - 1] = { x: mR.x, z: mR.y };
      spanMiterStartR[k]   = { x: mR.x, z: mR.y };
      spanMiterEndL[k - 1] = { x: mL.x, z: mL.y };
      spanMiterStartL[k]   = { x: mL.x, z: mL.y };
      continue;
    }

    const halfBend = Math.min(absTurn * 0.5, 1.12);
    const needed = (wIn + wOut) * Math.tan(halfBend) + 0.85;
    const maxSafe = Math.min(lens[k - 1], lens[k]) * 0.42;
    const trim = THREE.MathUtils.clamp(needed, Math.min(2.6, maxSafe), maxSafe);
    trims[k] = trim;

    // Pick authentic special compartment archetype for this bend vertex!
    let kind = compTypes[k - 1] || 'auto';
    if (kind === 'auto') {
      // Salient outward bends toward beach (+Z) get Heavy Weapon Spur or Corner Casemate; alternating bends get Command Alcove / Casemate!
      const bOutRaw = { x: din.x - dout.x, z: din.z - dout.z };
      const bLen = Math.hypot(bOutRaw.x, bOutRaw.z) || 1;
      const bOutZ = bOutRaw.z / bLen;
      if (bOutZ > 0.25 && k % 2 === 0) kind = 'weapon_spur';
      else if (k % 2 === 1) kind = 'corner_casemate';
      else kind = 'command_alcove';
    }

    vertexInfo[k] = { turnAngle, absTurn, rightTurn: turnAngle > 0, trim, kind };
  }

  // =========================================================================
  // 1. BUILD SPECIAL ANGLE COMPARTMENT AT EVERY BEND VERTEX k
  // =========================================================================
  for (let k = 1; k < nPts - 1; k++) {
    const info = vertexInfo[k];
    if (!info) continue;

    const V = pts[k];
    const din = dirs[k - 1];
    const dout = dirs[k];
    const trim = info.trim;
    const rightTurn = info.rightTurn;

    const pIn = { x: V.x - din.x * trim, z: V.z - din.z * trim };
    const pOut = { x: V.x + dout.x * trim, z: V.z + dout.z * trim };

    const nInConcave  = rightTurn ? rightN[k - 1] : leftN[k - 1];
    const nOutConcave = rightTurn ? rightN[k]     : leftN[k];
    const nInConvex   = rightTurn ? leftN[k - 1]  : rightN[k - 1];
    const nOutConvex  = rightTurn ? leftN[k]      : rightN[k];

    const inConcave  = { x: pIn.x  + nInConcave.x  * wIn, z: pIn.z  + nInConcave.z  * wIn };
    const outConcave = { x: pOut.x + nOutConcave.x * wIn, z: pOut.z + nOutConcave.z * wIn };
    const inConvex   = { x: pIn.x  + nInConvex.x   * wIn, z: pIn.z  + nInConvex.z   * wIn };
    const outConvex  = { x: pOut.x + nOutConvex.x  * wIn, z: pOut.z + nOutConvex.z  * wIn };

    // Exact convex outward bisector (pointing out from apex!) & across-chord tangent (inConvex -> outConvex)
    const bRawX = din.x - dout.x, bRawZ = din.z - dout.z;
    const bLen = Math.hypot(bRawX, bRawZ) || 1;
    const bOut = { x: bRawX / bLen, z: bRawZ / bLen };
    const outYaw = Math.atan2(bOut.x, bOut.z);

    const chordX = outConvex.x - inConvex.x, chordZ = outConvex.z - inConvex.z;
    const chordLen = Math.hypot(chordX, chordZ) || 1;
    const tAcross = { x: chordX / chordLen, z: chordZ / chordLen };
    const midC = { x: (inConvex.x + outConvex.x) * 0.5, z: (inConvex.z + outConvex.z) * 0.5 };
    const halfChord = chordLen * 0.5;

    const compGroup = new THREE.Group();
    compGroup.name = `AngleCompartment_${k}_${info.kind}`;

    // A) CONCAVE (INNER-BEND) MITERED WALL: connects inConcave -> mConcave -> outConcave cleanly!
    const mConcave = intersect2DRays(inConcave, din, outConcave, { x: -dout.x, z: -dout.z });
    const mConcaveBisRaw = { x: nInConcave.x + nOutConcave.x, z: nInConcave.z + nOutConcave.z };
    const mConcaveBisLen = Math.hypot(mConcaveBisRaw.x, mConcaveBisRaw.z) || 1;
    const mConcaveBis = { x: mConcaveBisRaw.x / mConcaveBisLen, z: mConcaveBisRaw.z / mConcaveBisLen };

    compGroup.add(buildDetailedGlacisWallEdge(pal, inConcave, mConcave, nInConcave, nInConcave, mConcaveBis, {
      wRim, wOut, wallH, forceSinglePlate: true, endMargin: 0.35
    }));
    compGroup.add(buildDetailedGlacisWallEdge(pal, mConcave, outConcave, nOutConcave, mConcaveBis, nOutConcave, {
      wRim, wOut, wallH, forceSinglePlate: true, endMargin: 0.35
    }));

    // Interior chamfered corner steel stanchion at concave vertex
    const innerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, wallH + 0.1, 6), pal.concreteLight);
    innerPost.position.set(mConcave.x, wallH * 0.5 + 0.05, mConcave.z);
    compGroup.add(innerPost);

    // B) CONVEX (OUTER-APEX) SPECIAL COMPARTMENT WALL CHAIN: [W0 (=inConvex) ... Wm (=outConvex)]
    let wallPts = [];
    let compWallH = wallH;
    let frontLoweredEdgeIdx = -1;

    if (info.kind === 'weapon_spur') {
      // FLARED HEXAGONAL TWIN-AA HEAVY WEAPON SPUR COMPARTMENT (Image 2 right corner!)
      const shW = Math.max(halfChord * 0.85, 2.35);
      const bayHalf = 2.05;
      wallPts = [
        inConvex,
        { x: midC.x - tAcross.x * shW + bOut.x * 1.45, z: midC.z - tAcross.z * shW + bOut.z * 1.45 },
        { x: midC.x - tAcross.x * bayHalf + bOut.x * 4.45, z: midC.z - tAcross.z * bayHalf + bOut.z * 4.45 },
        { x: midC.x + tAcross.x * bayHalf + bOut.x * 4.45, z: midC.z + tAcross.z * bayHalf + bOut.z * 4.45 },
        { x: midC.x + tAcross.x * shW + bOut.x * 1.45, z: midC.z + tAcross.z * shW + bOut.z * 1.45 },
        outConvex
      ];
      frontLoweredEdgeIdx = 2; // front parapet edge slightly recessed for clear twin-AA line of fire!
    } else if (info.kind === 'corner_casemate') {
      // COVERED ARMORED CORNER COMMAND PILLBOX / CASEMATE COMPARTMENT!
      const shW = Math.max(halfChord * 0.92, 2.65);
      const frontHalf = 1.95;
      wallPts = [
        inConvex,
        { x: midC.x - tAcross.x * shW + bOut.x * 1.15, z: midC.z - tAcross.z * shW + bOut.z * 1.15 },
        { x: midC.x - tAcross.x * frontHalf + bOut.x * 3.45, z: midC.z - tAcross.z * frontHalf + bOut.z * 3.45 },
        { x: midC.x + tAcross.x * frontHalf + bOut.x * 3.45, z: midC.z + tAcross.z * frontHalf + bOut.z * 3.45 },
        { x: midC.x + tAcross.x * shW + bOut.x * 1.15, z: midC.z + tAcross.z * shW + bOut.z * 1.15 },
        outConvex
      ];
      compWallH = wallH + 1.35;
    } else {
      // EXPANDED REINFORCED OBSERVATION & FIRING-STEP COMMAND ALCOVE COMPARTMENT!
      const frontHalf = Math.max(halfChord * 0.65, 1.85);
      wallPts = [
        inConvex,
        { x: midC.x - tAcross.x * frontHalf + bOut.x * 2.85, z: midC.z - tAcross.z * frontHalf + bOut.z * 2.85 },
        { x: midC.x + tAcross.x * frontHalf + bOut.x * 2.85, z: midC.z + tAcross.z * frontHalf + bOut.z * 2.85 },
        outConvex
      ];
    }

    // Compute exact outward unit normal for EVERY wall edge of the special compartment
    const edgeNormals = [];
    for (let e = 0; e < wallPts.length - 1; e++) {
      const a = wallPts[e], b = wallPts[e + 1];
      const ex = b.x - a.x, ez = b.z - a.z;
      const eL = Math.hypot(ex, ez) || 1;
      // Candidate normal perpendicular to edge; orient strictly outward (dot with bOut or away from V > 0)
      let nx = -ez / eL, nz = ex / eL;
      const eMidX = (a.x + b.x) * 0.5 - mConcave.x;
      const eMidZ = (a.z + b.z) * 0.5 - mConcave.z;
      if (nx * eMidX + nz * eMidZ < 0) {
        nx = -nx;
        nz = -nz;
      }
      edgeNormals.push({ x: nx, z: nz });
    }

    // Compute exact bisector miters at every vertex of the compartment wall chain — INCLUDING seamless lock with straight spans!
    const vMiters = [];
    for (let vi = 0; vi < wallPts.length; vi++) {
      const nPrev = vi === 0 ? nInConvex : edgeNormals[vi - 1];
      const nNext = vi === wallPts.length - 1 ? nOutConvex : edgeNormals[vi];
      const mx = nPrev.x + nNext.x, mz = nPrev.z + nNext.z;
      const mL = Math.hypot(mx, mz) || 1;
      vMiters.push({ x: mx / mL, z: mz / mL });
    }

    // Share exact boundary miters back with the incoming & outgoing straight trench spans!
    if (rightTurn) {
      spanMiterEndL[k - 1] = vMiters[0];
      spanMiterStartL[k]   = vMiters[vMiters.length - 1];
      spanMiterEndR[k - 1] = nInConcave;
      spanMiterStartR[k]   = nOutConcave;
    } else {
      spanMiterEndR[k - 1] = vMiters[0];
      spanMiterStartR[k]   = vMiters[vMiters.length - 1];
      spanMiterEndL[k - 1] = nInConcave;
      spanMiterStartL[k]   = nOutConcave;
    }

    // Build EVERY perimeter wall edge of the special angle compartment with darker-grey beveled glacis
    // + lighter-grey slope-matched face reinforcements!
    for (let e = 0; e < wallPts.length - 1; e++) {
      const eH = e === frontLoweredEdgeIdx ? compWallH * 0.78 : compWallH;
      const isShoulder = (info.kind === 'weapon_spur' && (e === 0 || e === wallPts.length - 2));
      const isFront = (e === Math.floor((wallPts.length - 1) / 2));

      compGroup.add(buildDetailedGlacisWallEdge(
        pal,
        wallPts[e],
        wallPts[e + 1],
        edgeNormals[e],
        vMiters[e],
        vMiters[e + 1],
        {
          wRim,
          wOut,
          wallH: eH,
          endMargin: 0.45,
          withEmblem: isShoulder || isFront,
          emblemScale: isFront ? 0.88 : 0.72
        }
      ));

      // For Covered Corner Casemate, mount recessed horizontal armored firing-slit visors on outer 3 faces!
      if (info.kind === 'corner_casemate' && e >= 1 && e <= wallPts.length - 3) {
        const a = wallPts[e], b = wallPts[e + 1];
        const eFrame = computeSlopedWallFrame(a, b, edgeNormals[e], wRim, wOut, eH);
        const slitW = Math.max(1.1, eFrame.len * 0.56);
        const midVisor = new THREE.Vector3(
          (a.x + b.x) * 0.5 + edgeNormals[e].x * wOut,
          0,
          (a.z + b.z) * 0.5 + edgeNormals[e].z * wOut
        ).addScaledVector(eFrame.faceU, eFrame.hyp * 0.74).addScaledVector(eFrame.faceN, 0.24);

        const visorGrp = new THREE.Group();
        visorGrp.position.copy(midVisor);
        const basis = new THREE.Matrix4().makeBasis(eFrame.faceT, eFrame.faceU, eFrame.faceN);
        visorGrp.quaternion.setFromRotationMatrix(basis);

        const slit = new THREE.Mesh(new THREE.BoxGeometry(slitW, 0.34, 0.22), pal.steelDark);
        visorGrp.add(slit);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(slitW + 0.32, 0.16, 0.34), pal.concreteLight);
        brow.position.set(0, 0.22, 0.06);
        visorGrp.add(brow);
        compGroup.add(visorGrp);
      }
    }

    // C) EXACT CUSTOM-FITTED POLYGONAL COMPARTMENT FLOOR SLAB (ZERO gaps, ZERO blocking walls!)
    const floorPoly = [inConcave, mConcave, outConcave, ...wallPts.slice().reverse()];
    const floorSlab = createPolygonFloorSlab(floorPoly, 0.42, pal.concreteDeep);
    compGroup.add(floorSlab);

    // Interior compartment duckboard steel grate hub centered at junction
    const deckCenter = {
      x: (midC.x + mConcave.x) * 0.5 + bOut.x * (info.kind === 'weapon_spur' ? 1.45 : 0.75),
      z: (midC.z + mConcave.z) * 0.5 + bOut.z * (info.kind === 'weapon_spur' ? 1.45 : 0.75)
    };
    const hubGrate = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.72, 0.10, 8), pal.duckboardIron);
    hubGrate.position.set(deckCenter.x, 0.46, deckCenter.z);
    compGroup.add(hubGrate);

    // D) SPECIAL COMPARTMENT INTERIOR EQUIPMENT & ROOF ARCHITECTURE!
    if (info.kind === 'weapon_spur') {
      const gunPos = { x: midC.x + bOut.x * 2.45, z: midC.z + bOut.z * 2.45 };
      const gunPad = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.36, 6), pal.steelDark);
      gunPad.position.set(gunPos.x, 0.58, gunPos.z);
      compGroup.add(gunPad);

      const aaGun = buildTrenchAAAutocannon(pal);
      aaGun.position.set(gunPos.x, 0.76, gunPos.z);
      aaGun.rotation.y = outYaw;
      compGroup.add(aaGun);
      if (aaGun.userData.turret) turretsCreated.push(aaGun.userData.turret);

      // Armored ammo crates tucked against shoulder cheeks inside spur bay
      for (const sgn of [-1, 1]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.55), pal.steelGunmetal);
        crate.position.set(
          midC.x + tAcross.x * sgn * 1.95 + bOut.x * 1.35,
          0.72,
          midC.z + tAcross.z * sgn * 1.95 + bOut.z * 1.35
        );
        crate.rotation.y = outYaw + sgn * 0.4;
        compGroup.add(crate);
      }
    } else if (info.kind === 'corner_casemate') {
      // Heavy chamfered armored corner bunker roof slab spanning the corner chamber!
      const roofPoly = [
        inConcave,
        mConcave,
        outConcave,
        ...wallPts.slice().reverse().map((wp, idx, arr) => {
          const vIdx = arr.length - 1 - idx;
          const m = vMiters[vIdx];
          return { x: wp.x + m.x * (wRim * 0.9), z: wp.z + m.z * (wRim * 0.9) };
        })
      ];
      const roofSlab = createPolygonFloorSlab(roofPoly, 0.48, pal.concreteMid);
      roofSlab.position.y = compWallH - 0.12;
      roofSlab.castShadow = true;
      compGroup.add(roofSlab);

      // 8-lug circular bolted rooftop cupola hatch (exact Image 1 detail!)
      const cupPos = { x: midC.x + bOut.x * 1.25, z: midC.z + bOut.z * 1.25 };
      const cupola = new THREE.Group();
      cupola.position.set(cupPos.x, compWallH + 0.42, cupPos.z);
      cupola.add(new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.20, 0.34, 12), pal.concreteLight));
      const innerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.38, 12), pal.concreteDark);
      innerRim.position.y = 0.02;
      cupola.add(innerRim);
      for (let lg = 0; lg < 8; lg++) {
        const a = (lg / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.30, 0.30), pal.concreteLight);
        lug.position.set(Math.cos(a) * 1.12, 0.02, Math.sin(a) * 1.12);
        lug.rotation.y = -a;
        cupola.add(lug);
      }
      compGroup.add(cupola);
    } else {
      // Command / Observation Alcove: raised steel observer platform, twin overhead blast I-beams & rangefinder!
      const obsPos = { x: midC.x + bOut.x * 1.55, z: midC.z + bOut.z * 1.55 };
      const stepDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 1.35), pal.steelDark);
      stepDeck.position.set(obsPos.x, 0.68, obsPos.z);
      stepDeck.rotation.y = outYaw;
      compGroup.add(stepDeck);

      // Armored comms/ammo locker + optical periscope/rangefinder post
      const locker = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.65), pal.steelGunmetal);
      locker.position.set(obsPos.x - tAcross.x * 0.95, 1.05, obsPos.z - tAcross.z * 0.95);
      locker.rotation.y = outYaw;
      compGroup.add(locker);

      const scopePost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.55, 6), pal.steelBright);
      scopePost.position.set(obsPos.x + tAcross.x * 0.45, 1.72, obsPos.z + tAcross.z * 0.45);
      compGroup.add(scopePost);
      const scopeBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.22), pal.steelDark);
      scopeBar.position.set(obsPos.x + tAcross.x * 0.45, 2.52, obsPos.z + tAcross.z * 0.45);
      scopeBar.rotation.y = outYaw;
      compGroup.add(scopeBar);

      // Heavy flanged overhead steel blast tie-beam spanning across the alcove mouth
      const beam = new THREE.Mesh(new THREE.BoxGeometry(chordLen + 0.8, 0.28, 0.34), pal.steelGunmetal);
      beam.position.set(midC.x, wallH - 0.14, midC.z);
      beam.rotation.y = Math.atan2(-tAcross.z, tAcross.x);
      compGroup.add(beam);
    }

    g.add(compGroup);
    compartmentLog.push({ vertexIndex: k, kind: info.kind, turnDeg: +(info.absTurn * 180 / Math.PI).toFixed(1), x: +V.x.toFixed(2), z: +V.z.toFixed(2) });
  }

  // =========================================================================
  // 2. BUILD STRAIGHT TRENCH SPANS BETWEEN TRIMMED ENDPOINTS (ZERO OVERLAP!)
  // =========================================================================
  let tunnelCount = 0;
  for (let i = 0; i < nSegs; i++) {
    const d = dirs[i];
    const rN = rightN[i];
    const lN = leftN[i];
    const tStart = trims[i];
    const tEnd = trims[i + 1];
    const segLen = lens[i] - tStart - tEnd;
    if (segLen < 0.8) continue;

    const A = { x: pts[i].x + d.x * tStart, z: pts[i].z + d.z * tStart };
    const B = { x: pts[i + 1].x - d.x * tEnd, z: pts[i + 1].z - d.z * tEnd };
    const mid = { x: (A.x + B.x) * 0.5, z: (A.z + B.z) * 0.5 };
    const yaw = Math.atan2(-d.z, d.x);

    let kind = segTypes[i] || 'auto';
    if (kind === 'auto') {
      kind = (segLen >= 10.5 && i % 2 === 1) ? 'tunnel_bunker' : 'trench_imperial';
    }

    // Left & Right inner wall lines
    const aL = { x: A.x + lN.x * wIn, z: A.z + lN.z * wIn };
    const bL = { x: B.x + lN.x * wIn, z: B.z + lN.z * wIn };
    const aR = { x: A.x + rN.x * wIn, z: A.z + rN.z * wIn };
    const bR = { x: B.x + rN.x * wIn, z: B.z + rN.z * wIn };

    // Both walls built with darker-grey beveled-triangle glacis + lighter-grey slope-matched face reinforcements!
    g.add(buildDetailedGlacisWallEdge(
      pal, aL, bL, lN,
      spanMiterStartL[i] || lN,
      spanMiterEndL[i]   || lN,
      { wRim, wOut, wallH, withEmblem: kind !== 'tunnel_bunker', endMargin: 0.85 }
    ));
    g.add(buildDetailedGlacisWallEdge(
      pal, aR, bR, rN,
      spanMiterStartR[i] || rN,
      spanMiterEndR[i]   || rN,
      { wRim, wOut, wallH, withEmblem: kind !== 'tunnel_bunker', endMargin: 0.85 }
    ));

    // Trench floor corridor + 5-slat steel duckboard deck tiles + overhead steel cross-struts
    const spanGroup = new THREE.Group();
    spanGroup.position.set(mid.x, 0, mid.z);
    spanGroup.rotation.y = yaw;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.12, 0.42, trenchW + 0.16), pal.concreteDeep);
    floor.position.y = 0.21;
    floor.receiveShadow = true;
    spanGroup.add(floor);

    const tileCount = Math.max(2, Math.floor(segLen / 2.35));
    const tileLen = (segLen - 0.3) / tileCount;
    for (let t = 0; t < tileCount; t++) {
      const tx = -segLen * 0.5 + 0.15 + (t + 0.5) * tileLen;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(tileLen - 0.14, 0.12, trenchW - 0.34), pal.steelDark);
      frame.position.set(tx, 0.44, 0);
      spanGroup.add(frame);
      for (let s = -2; s <= 2; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(tileLen * 0.14, 0.07, trenchW - 0.52), pal.duckboardIron);
        slat.position.set(tx + s * (tileLen * 0.17), 0.52, 0);
        spanGroup.add(slat);
      }
    }

    if (kind !== 'tunnel_bunker') {
      const strutCount = Math.max(1, Math.floor(segLen / 4.8));
      for (let s = 0; s < strutCount; s++) {
        const sx = strutCount === 1 ? 0 : -segLen * 0.34 + (s / (strutCount - 1)) * (segLen * 0.68);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, trenchW + 1.05), pal.steelGunmetal);
        beam.position.set(sx, wallH - 0.15, 0);
        spanGroup.add(beam);
        const topFlange = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, trenchW + 1.18), pal.concreteLight);
        topFlange.position.set(sx, wallH - 0.01, 0);
        spanGroup.add(topFlange);
      }

      if (withRazorWire && segLen >= 4.0) {
        // Place helical 3D concertina razor wire outside the +Z-facing glacis side
        const wireSide = rN.z >= lN.z ? 1 : -1;
        const wire = buildConcertinaRazorWire(pal, segLen * 0.72, 0.54);
        wire.position.set(0, 0.02, wireSide * (wIn + wOut + 1.05));
        spanGroup.add(wire);
      }
    } else if (segLen >= 7.5) {
      // REAL HOLLOW VAULTED ARCHED TUNNEL BUNKER straddling the straight trench span (Image 1 A/B/D!)
      tunnelCount++;
      const bLen = Math.min(segLen * 0.76, 10.2);
      const bH = wallH + 2.25;
      const archR = trenchW * 0.47;

      const bunkerShape = new THREE.Shape();
      bunkerShape.moveTo(-(wIn + wOut * 0.86), 0);
      bunkerShape.lineTo(wIn + wOut * 0.86, 0);
      bunkerShape.lineTo(wIn + 1.25, bH);
      bunkerShape.lineTo(-(wIn + 1.25), bH);
      bunkerShape.closePath();

      const archHole = new THREE.Path();
      archHole.moveTo(-archR, 0.38);
      archHole.lineTo(-archR, 1.92);
      archHole.absarc(0, 1.92, archR, Math.PI, 0, true);
      archHole.lineTo(archR, 0.38);
      archHole.closePath();
      bunkerShape.holes.push(archHole);

      const bunkerGeo = new THREE.ExtrudeGeometry(bunkerShape, {
        depth: bLen,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.07,
        bevelSegments: 1
      });
      bunkerGeo.rotateY(Math.PI * 0.5);
      bunkerGeo.translate(-bLen * 0.5, 0, 0);
      bunkerGeo.computeVertexNormals();

      const bunkerMesh = new THREE.Mesh(bunkerGeo, pal.concreteDark);
      bunkerMesh.castShadow = true;
      bunkerMesh.receiveShadow = true;
      spanGroup.add(bunkerMesh);

      // Slope-matched lighter-grey reinforcement pilasters, firing visors & winged emblems on both bunker faces!
      const bRun = (wIn + wOut * 0.86) - (wIn + 1.25);
      const bHyp = Math.hypot(bRun, bH);
      const bSlopeAng = Math.atan2(bRun, bH);
      for (const side of [-1, 1]) {
        const faceZMid = side * (wIn + 1.25 + bRun * 0.5 + 0.08);
        for (const px of [-bLen * 0.42, -bLen * 0.14, bLen * 0.14, bLen * 0.42]) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.42, bHyp * 0.96, 0.24), pal.concreteLight);
          pilaster.position.set(px, bH * 0.5, faceZMid);
          pilaster.rotation.x = side * bSlopeAng;
          spanGroup.add(pilaster);
        }
        const visor = new THREE.Mesh(new THREE.BoxGeometry(bLen * 0.60, 0.36, 0.24), pal.steelDark);
        visor.position.set(0, bH * 0.60, side * (wIn + 1.25 + bRun * 0.40 + 0.08));
        spanGroup.add(visor);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(bLen * 0.66, 0.18, 0.38), pal.concreteLight);
        brow.position.set(0, bH * 0.65, side * (wIn + 1.25 + bRun * 0.35 + 0.14));
        spanGroup.add(brow);
      }

      // 8-lug bolted circular rooftop cupola hatch!
      const cupola = new THREE.Group();
      cupola.position.set(0, bH + 0.08, 0);
      cupola.add(new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.22, 0.34, 12), pal.concreteLight));
      const innerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.38, 12), pal.concreteDark);
      innerRim.position.y = 0.02;
      cupola.add(innerRim);
      for (let lg = 0; lg < 8; lg++) {
        const a = (lg / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.32), pal.concreteLight);
        lug.position.set(Math.cos(a) * 1.14, 0.02, Math.sin(a) * 1.14);
        lug.rotation.y = -a;
        cupola.add(lug);
      }
      spanGroup.add(cupola);
    }

    g.add(spanGroup);
  }

  // =========================================================================
  // 3. WATERTIGHT BEVELED-TRIANGLE END-CAPS AT POLYLINE START & END (Image 1 A/D!)
  // =========================================================================
  if (withEndCaps) {
    const endSpecs = [
      { pt: pts[0], dirOut: { x: -dirs[0].x, z: -dirs[0].z }, lN: leftN[0], rN: rightN[0] },
      { pt: pts[nPts - 1], dirOut: dirs[nSegs - 1], lN: leftN[nSegs - 1], rN: rightN[nSegs - 1] }
    ];
    for (const es of endSpecs) {
      const eA = { x: es.pt.x + es.lN.x * wIn, z: es.pt.z + es.lN.z * wIn };
      const eB = { x: es.pt.x + es.rN.x * wIn, z: es.pt.z + es.rN.z * wIn };
      const mA = new THREE.Vector2(es.lN.x + es.dirOut.x, es.lN.z + es.dirOut.z).normalize();
      const mB = new THREE.Vector2(es.rN.x + es.dirOut.x, es.rN.z + es.dirOut.z).normalize();
      g.add(buildDetailedGlacisWallEdge(
        pal, eA, eB, es.dirOut,
        { x: mA.x, z: mA.y },
        { x: mB.x, z: mB.y },
        { wRim, wOut, wallH, forceSinglePlate: true, withEmblem: true, emblemScale: 0.72, endMargin: 0.25 }
      ));
    }
  }

  g.userData.compartments = compartmentLog;
  g.userData.turrets = turretsCreated;
  g.userData.aaTurret = turretsCreated[0] || null;
  g.userData.tunnelCount = tunnelCount;
  g.userData.spanCount = nSegs;
  return g;
}

/**
 * Backwards-compatible wrapper for continuous zig-zag trench networks.
 */
export function buildContinuousZigZagTrenchNetwork(pal, waypoints, segmentTypes, options = {}) {
  return buildFortificationAlongPolyline(pal, waypoints, {
    ...options,
    segmentTypes
  });
}

/**
 * REF 4 (`71da4dc6...`): High-Detail Modular Heavy Bastion Wall Segment
 * Multi-stepped sloped concrete glacis, massive chamfered projecting buttress piers with armored vertical I-ribs,
 * recessed battle-plate bays, crenellated firing parapet, and rear walkway stairs/fire-step!
 */
export function buildHighDetailBastionWall(pal, length = 12.6, height = 6.2, buttressCount = 3) {
  const g = new THREE.Group();

  // Main sloped concrete glacis body (exact Ref 4 profile!)
  const wallProf = [[-2.4, 0], [2.6, 0], [1.65, height], [-1.35, height]];
  const wallMesh = new THREE.Mesh(createExtrudedProfileX(wallProf, length, 0.05), pal.concreteMid);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  g.add(wallMesh);

  // Heavy flared concrete foundation plinth skirt
  const plinthProf = [[-2.8, 0], [3.05, 0], [2.6, 0.95], [-2.4, 0.95]];
  const plinth = new THREE.Mesh(createExtrudedProfileX(plinthProf, length + 0.16, 0.04), pal.concreteLight);
  g.add(plinth);

  // Upper armored crenellated firing parapet + beveled copings
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(length, 1.15, 0.82), pal.concreteLight);
  parapet.position.set(0, height + 0.58, 1.15);
  parapet.castShadow = true;
  g.add(parapet);

  // Rear armored fire-step deck & metal safety railing
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.32, 2.25), pal.concreteDark);
  deck.position.set(0, height - 0.14, -0.25);
  g.add(deck);

  // Chunky projecting vertical buttress piers with recessed steel channels & top crane-lug caps (Ref 4!)
  const span = length - 2.6;
  for (let i = 0; i < buttressCount; i++) {
    const bx = buttressCount === 1 ? 0 : -span * 0.5 + (i / (buttressCount - 1)) * span;
    const pierProf = [[-2.6, 0], [3.25, 0], [2.15, height + 1.05], [-1.5, height + 1.05]];
    const pier = new THREE.Mesh(createExtrudedProfileX(pierProf, 1.35, 0.05), pal.concreteLight);
    pier.position.set(bx, 0, 0);
    pier.castShadow = true;
    g.add(pier);

    // Deep vertical channel rib & heavy bolted reinforcement collar on front face of buttress
    const channel = new THREE.Mesh(new THREE.BoxGeometry(0.46, height + 0.65, 0.55), pal.concreteDark);
    channel.position.set(bx, height * 0.52, 2.52);
    channel.rotation.x = -0.17;
    g.add(channel);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.35, 1.15), pal.steelGunmetal);
    cap.position.set(bx, height + 1.18, 1.55);
    g.add(cap);
  }

  // Recessed armored plate framing panels between buttresses
  for (let i = 0; i < buttressCount - 1; i++) {
    const x0 = -span * 0.5 + (i / (buttressCount - 1)) * span;
    const x1 = -span * 0.5 + ((i + 1) / (buttressCount - 1)) * span;
    const cx = (x0 + x1) * 0.5;
    const panel = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) - 1.9, height * 0.55, 0.25), pal.concreteDark);
    panel.position.set(cx, height * 0.52, 2.02);
    panel.rotation.x = -0.155;
    g.add(panel);
  }

  return g;
}

/**
 * REF 4 (`71da4dc6...` right): High-Detail Corner Turret-Ring Bastion Module
 */
export function buildHighDetailTurretBastion(pal, radius = 4.9, height = 6.6) {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.76, radius, height, 6), pal.concreteMid);
  base.position.y = height * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.98, radius * 1.10, 1.05, 6), pal.concreteLight);
  plinth.position.y = 0.52;
  g.add(plinth);

  // Heavy angled corner buttress fins
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.05, height + 0.45, 0.95), pal.concreteLight);
    rib.position.set(Math.cos(a) * radius * 0.86, height * 0.52, Math.sin(a) * radius * 0.86);
    rib.rotation.y = -a + Math.PI * 0.5;
    g.add(rib);
  }

  // Stepped circular recessed turret-ring well
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.66, 0.92, 16), pal.concreteLight);
  ring.position.y = height + 0.46;
  g.add(ring);

  const well = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.96, 16), pal.steelDark);
  well.position.y = height + 0.48;
  g.add(well);

  const turret = buildTwinBarrelTurret(pal, 1.05);
  turret.position.y = height + 0.95;
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

/**
 * High-Detail Twin-Barrel Coastal / Bastion Heavy Artillery Turret
 */
export function buildTwinBarrelTurret(pal, scale = 1.0, bodyMat = null) {
  const g = new THREE.Group();
  const housingMat = bodyMat || pal.steelGunmetal;

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.55 * scale, 1.85 * scale, 0.95 * scale, 12), pal.steelDark);
  ring.position.y = 0.48 * scale;
  g.add(ring);

  // Sloped faceted armored turret housing (beveled front glacis + side stowage racks + rear counter-weight bustle)
  const hullProf = [[-2.3 * scale, 0], [2.1 * scale, 0], [1.45 * scale, 1.85 * scale], [-2.0 * scale, 1.85 * scale]];
  const turretBody = new THREE.Mesh(createExtrudedProfileX(hullProf, 3.25 * scale, 0.08 * scale), housingMat);
  turretBody.rotation.y = Math.PI * 0.5;
  turretBody.position.y = 0.92 * scale;
  turretBody.castShadow = true;
  g.add(turretBody);

  // Rooftop commander cupola & optical rangefinder ears
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.62 * scale, 0.72 * scale, 0.52 * scale, 8), pal.steelDark);
  cupola.position.set(0.65 * scale, 2.95 * scale, -0.45 * scale);
  g.add(cupola);
  const rangefinder = new THREE.Mesh(new THREE.BoxGeometry(3.85 * scale, 0.42 * scale, 0.46 * scale), pal.steelDark);
  rangefinder.position.set(0, 2.62 * scale, -0.85 * scale);
  g.add(rangefinder);

  const barrels = new THREE.Group();
  barrels.position.set(0, 1.85 * scale, 1.45 * scale);
  for (const bx of [-0.62 * scale, 0.62 * scale]) {
    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.75 * scale, 0.85 * scale, 1.45 * scale), pal.steelDark);
    mantlet.position.set(bx, 0, 0.45 * scale);
    barrels.add(mantlet);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.34 * scale, 1.85 * scale, 10), housingMat);
    sleeve.rotation.x = Math.PI * 0.5;
    sleeve.position.set(bx, 0, 1.85 * scale);
    barrels.add(sleeve);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 4.2 * scale, 10), housingMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(bx, 0, 4.6 * scale);
    barrel.castShadow = true;
    barrels.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.27 * scale, 0.21 * scale, 0.62 * scale, 10), pal.steelDark);
    muzzle.rotation.x = Math.PI * 0.5;
    muzzle.position.set(bx, 0, 6.8 * scale);
    barrels.add(muzzle);
  }
  barrels.rotation.x = -0.09;
  g.add(barrels);
  g.userData.barrels = barrels;
  return g;
}

/**
 * REF 5 (`3351e48a...`): High-Detail Towering Fortress Gatehouse
 */
export function buildHighDetailGatehouse(pal) {
  const g = new THREE.Group();
  const h = 12.2;

  for (const side of [-1, 1]) {
    const prof = [[-4.2, 0], [4.4, 0], [3.1, h], [-2.8, h]];
    const tower = new THREE.Mesh(createExtrudedProfileX(prof, 5.6, 0.08), pal.concreteMid);
    tower.position.set(side * 6.8, 0, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    // Tall vertical buttress fins framing the gate archway
    const finProf = [[-4.4, 0], [5.1, 0], [3.5, h + 1.1], [-2.9, h + 1.1]];
    const fin = new THREE.Mesh(createExtrudedProfileX(finProf, 1.5, 0.06), pal.concreteLight);
    fin.position.set(side * 4.5, 0, 0);
    g.add(fin);

    // Twin rooftop bastion turrets
    const t = buildTwinBarrelTurret(pal, 0.88);
    t.position.set(side * 6.8, h + 0.1, 0);
    g.add(t);
  }

  // Hollow arched upper gatehouse lintel spanning between twin towers!
  const archShape = new THREE.Shape();
  archShape.moveTo(-4.6, 0);
  archShape.lineTo(4.6, 0);
  archShape.lineTo(4.6, h - 0.8);
  archShape.lineTo(-4.6, h - 0.8);
  archShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-3.6, 0);
  hole.lineTo(-3.6, 4.4);
  hole.absarc(0, 4.4, 3.6, Math.PI, 0, true);
  hole.lineTo(3.6, 0);
  hole.closePath();
  archShape.holes.push(hole);

  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 6.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 1 });
  archGeo.translate(0, 0, -3.1);
  archGeo.computeVertexNormals();
  const lintel = new THREE.Mesh(archGeo, pal.concreteMid);
  lintel.castShadow = true;
  g.add(lintel);

  // Heavy ribbed armored steel blast gate recessed inside the archway
  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(7.3, 8.0, 0.85), pal.steelDark);
  gateDoor.position.set(0, 4.0, -0.45);
  g.add(gateDoor);
  for (const by of [1.6, 3.2, 4.8, 6.4]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.36, 1.15), pal.steelGunmetal);
    beam.position.set(0, by, -0.42);
    g.add(beam);
  }
  return g;
}

/**
 * REF 3 (`4d2278d7...` — TANKHEAD): Colossal Twin-Locomotive Coastal Rail-Cannon Carriage!
 */
export function buildCoastalRailCannonCarriage(pal) {
  const g = new THREE.Group();

  for (const sx of [-2.45, 2.45]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.35, 12.2), pal.steelDark);
    bogie.position.set(sx, 1.55, 0);
    bogie.castShadow = true;
    g.add(bogie);

    // Armored boiler nose cylinders & radiator grilles
    const noseF = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.96, 3.4, 10), pal.railTurretGrn);
    noseF.rotation.x = Math.PI * 0.5;
    noseF.position.set(sx, 1.65, 6.6);
    g.add(noseF);

    const noseR = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 2.8, 10), pal.steelGunmetal);
    noseR.rotation.x = Math.PI * 0.5;
    noseR.position.set(sx, 1.65, -6.2);
    g.add(noseR);

    for (const wz of [-4.6, -2.0, 2.0, 4.6]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.42, 10), pal.steelBright);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(sx, 0.65, wz);
      g.add(wheel);
    }
  }

  // Braced steel gantry superstructure uniting the twin rail locomotives
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.55, 8.0), pal.steelGunmetal);
  gantry.position.set(0, 4.3, 0);
  gantry.castShadow = true;
  g.add(gantry);

  // Massive Tankhead Olive-Green Twin-Barrel Heavy Coastal Turret
  const turret = buildTwinBarrelTurret(pal, 1.80, pal.railTurretGrn);
  turret.position.set(0, 6.1, 0);
  turret.rotation.y = Math.PI * 0.5;
  g.add(turret);
  g.userData.turret = turret;
  return g;
}

export function buildCzechHedgehog(pal, scale = 1.0) {
  const g = new THREE.Group();
  const beamGeo = new THREE.BoxGeometry(0.24 * scale, 2.9 * scale, 0.24 * scale);
  for (const [rx, ry, rz] of [[0.65, 0, 0.65], [-0.65, 0.4, 0.55], [0.25, -0.5, -0.78]]) {
    const b = new THREE.Mesh(beamGeo, pal.steelDark);
    b.position.y = 1.0 * scale;
    b.rotation.set(rx, ry, rz);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

/**
 * Seeded Procedural Impenetrable Coastal Mega-Fortress Generator (v2 — High-Detail Reference-Accurate!)
 */
export class ProceduralImpenetrableFortress {
  constructor(scene, seed = 1944) {
    this.scene = scene;
    this.pal = createFlatFortressPalette();
    this.root = new THREE.Group();
    this.root.name = 'ProceduralFortressRoot';
    scene.add(this.root);

    this.seed = seed;
    this.turrets = [];
    this.railCarriages = [];
    this.breachableBays = [];
    this.propCounts = {};

    this.generate(seed);
  }

  generate(seed) {
    this.seed = seed;
    const rng = createSeededRng(seed);

    while (this.root.children.length > 0) this.root.remove(this.root.children[0]);
    this.turrets.length = 0;
    this.railCarriages.length = 0;
    this.breachableBays.length = 0;

    const counts = {
      seawallBlocks: 0,
      railCannons: 0,
      bastionSegments: 0,
      turretBastions: 0,
      trenchSpans: 0,
      tunnelBunkers: 0,
      sandbagPits: 0,
      hedgehogs: 0
    };

    // =========================================================================
    // LAYER 1: TANKHEAD COASTAL MEGA-SEAWALL + RAIL ARTILLERY PROMENADE (Ref 3)
    // =========================================================================
    const seawallX = 56;
    const wallSpanZ = 140;
    const segLen = 20;
    for (let i = 0; i < wallSpanZ / segLen; i++) {
      const z = -wallSpanZ * 0.5 + (i + 0.5) * segLen;
      const wallH = 17.0 + Math.floor(rng() * 2) * 1.5;

      const block = new THREE.Mesh(new THREE.BoxGeometry(10.0, wallH, segLen - 0.35), this.pal.seawallTeal);
      block.position.set(seawallX + 5, wallH * 0.5, z);
      block.castShadow = true;
      block.receiveShadow = true;
      this.root.add(block);
      counts.seawallBlocks++;

      // Vertical plate-joint ribs, recessed armor bands & staggered casemate firing slits
      for (const rz of [-segLen * 0.46, 0, segLen * 0.46]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.75, wallH + 0.5, 0.92), this.pal.seawallTrim);
        rib.position.set(seawallX + 0.08, wallH * 0.5, z + rz);
        this.root.add(rib);
      }
      for (let row = 0; row < 2; row++) {
        for (let col = -1; col <= 1; col++) {
          const slit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 1.65), this.pal.steelDark);
          slit.position.set(seawallX + 0.06, 6.2 + row * 5.4, z + col * 5.2 + row * 1.6);
          this.root.add(slit);
        }
      }

      const deck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.4, segLen), this.pal.concreteMid);
      deck.position.set(seawallX - 5.6, 2.2, z);
      deck.receiveShadow = true;
      this.root.add(deck);
    }

    // Twin steel rail tracks + crossties on upper seawall & lower coastal promenade
    for (const [rx, ry] of [[seawallX + 3.0, 17.2], [seawallX + 7.0, 17.2], [seawallX - 8.1, 4.55], [seawallX - 3.1, 4.55]]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, wallSpanZ + 6), this.pal.steelDark);
      rail.position.set(rx, ry, 0);
      this.root.add(rail);
    }
    for (let tz = -wallSpanZ * 0.5; tz <= wallSpanZ * 0.5; tz += 2.6) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 0.42), this.pal.concreteDark);
      tie.position.set(seawallX - 5.6, 4.46, tz);
      this.root.add(tie);
    }

    for (let r = 0; r < 2; r++) {
      const carriage = buildCoastalRailCannonCarriage(this.pal);
      const baseZ = (r === 0 ? -28 : 26) + (rng() - 0.5) * 14;
      carriage.position.set(seawallX - 5.6, 4.65, baseZ);
      carriage.rotation.y = Math.PI;
      this.root.add(carriage);
      this.railCarriages.push({ mesh: carriage, baseZ, phase: rng() * Math.PI * 2 });
      if (carriage.userData.turret) this.turrets.push(carriage.userData.turret);
      counts.railCannons++;
    }
    for (let u = 0; u < 3; u++) {
      const ut = buildTwinBarrelTurret(this.pal, 1.3, this.pal.railTurretGrn);
      ut.position.set(seawallX + 5.0, 17.3, -46 + u * 46 + (rng() - 0.5) * 10);
      ut.rotation.y = -Math.PI * 0.5;
      this.root.add(ut);
      this.turrets.push(ut);
      counts.railCannons++;
    }

    // =========================================================================
    // LAYER 2: HEAVY BASTION FORTRESS WALL LINE + GATEHOUSE + BREACH BAYS (Refs 4 & 5)
    // =========================================================================
    const mainWallZ = -38;
    const gateShiftX = Math.round((rng() - 0.5) * 12);

    const gatehouse = buildHighDetailGatehouse(this.pal);
    gatehouse.position.set(gateShiftX, 0, mainWallZ);
    this.root.add(gatehouse);

    const wallSlots = [
      { x: gateShiftX - 18.5, breachable: true },
      { x: gateShiftX - 31.8, breachable: false },
      { x: gateShiftX + 18.5, breachable: true },
      { x: gateShiftX + 31.8, breachable: false }
    ];
    for (const slot of wallSlots) {
      if (slot.x > seawallX - 18 || slot.x < -58) continue;
      const seg = buildHighDetailBastionWall(this.pal, 12.6, 6.4, 3);
      seg.position.set(slot.x, 0, mainWallZ);
      this.root.add(seg);
      counts.bastionSegments++;

      if (slot.breachable) {
        const rubbleGroup = new THREE.Group();
        rubbleGroup.position.set(slot.x, 0, mainWallZ);
        rubbleGroup.visible = false;
        for (let k = 0; k < 18; k++) {
          const chunk = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.85 + rng() * 1.15, 0),
            k % 2 === 0 ? this.pal.concreteDark : this.pal.rubbleGrey
          );
          const sideSign = k % 2 === 0 ? 1 : -1;
          chunk.position.set(sideSign * (3.8 + rng() * 2.8), 0.55 + rng() * 1.4, (rng() - 0.5) * 4.6);
          chunk.rotation.set(rng() * 3, rng() * 3, rng() * 3);
          rubbleGroup.add(chunk);
        }
        this.root.add(rubbleGroup);

        this.breachableBays.push({
          x: slot.x,
          z: mainWallZ,
          intactMesh: seg,
          rubbleMesh: rubbleGroup,
          hp: 100,
          breached: false
        });
      }
    }

    for (const bx of [gateShiftX - 25.2, gateShiftX + 25.2, -45]) {
      if (bx > seawallX - 16) continue;
      const bastion = buildHighDetailTurretBastion(this.pal, 4.9, 6.8);
      bastion.position.set(bx, 0, mainWallZ + 1.8);
      this.root.add(bastion);
      if (bastion.userData.turret) this.turrets.push(bastion.userData.turret);
      counts.turretBastions++;
    }

    // =========================================================================
    // LAYER 3: POLYLINE-DRIVEN ZIG-ZAG TRENCH NETWORK + SLOPE-MATCHED FACE REINFORCEMENTS
    //          + SPECIAL ANGLE COMPARTMENTS AT EVERY BEND + SANDBAG ARTILLERY PITS!
    // =========================================================================
    const zigZ = -8 + (rng() - 0.5) * 5;
    const zigAmp = 8.5 + rng() * 3.5;

    this.activePolyline = [
      new THREE.Vector3(-44, 0, zigZ + 4),
      new THREE.Vector3(-27, 0, zigZ - zigAmp * 0.65),
      new THREE.Vector3(-10, 0, zigZ + zigAmp * 0.60),
      new THREE.Vector3(  8, 0, zigZ - zigAmp * 0.72),
      new THREE.Vector3( 24, 0, zigZ + zigAmp * 0.58),
      new THREE.Vector3( 38, 0, zigZ - zigAmp * 0.35)
    ];

    this.polylineGroup = new THREE.Group();
    this.polylineGroup.name = 'ActivePolylineFortification';
    this.root.add(this.polylineGroup);

    this.polylineTurrets = [];
    this.setPolylineFortification(this.activePolyline, {
      trenchWidth: 3.3,
      wallHeight: 2.65,
      lipWidth: 0.58,
      glacisWidth: 3.05,
      segmentTypes: ['trench_imperial', 'tunnel_bunker', 'trench_imperial', 'tunnel_bunker', 'trench_imperial'],
      compartmentTypes: ['corner_casemate', 'weapon_spur', 'command_alcove', 'weapon_spur']
    });
    counts.trenchSpans = this.lastPolylineSummary.spanCount;
    counts.tunnelBunkers = this.lastPolylineSummary.tunnelCount;
    counts.angleCompartments = this.lastPolylineSummary.compartments.length;

    // 2 High-Detail Circular Sandbag-Ringed Heavy Siege Artillery Pits nestled right in the zig-zag bays (exact Image 2 layout!)
    const pitLocations = [
      { x: -25 + (rng() - 0.5) * 3, z: zigZ + 12.2 },
      { x:  18 + (rng() - 0.5) * 3, z: zigZ + 12.5 }
    ];
    for (const loc of pitLocations) {
      const pit = buildHighDetailSandbagArtilleryPit(this.pal, rng);
      pit.position.set(loc.x, 0, loc.z);
      this.root.add(pit);
      if (pit.userData.turret) this.turrets.push(pit.userData.turret);
      counts.sandbagPits++;
    }

    // =========================================================================
    // LAYER 4: BEACH ANTI-TANK CZECH HEDGEHOGS (Ref 3)
    // =========================================================================
    for (let h = 0; h < 26; h++) {
      const hx = -44 + rng() * 82;
      const hz = 18 + rng() * 26;
      if (Math.abs(hx - (gateShiftX - 18.5)) < 6.0 || Math.abs(hx - (gateShiftX + 18.5)) < 6.0) continue;
      const hog = buildCzechHedgehog(this.pal, 0.85 + rng() * 0.35);
      hog.position.set(hx, 0, hz);
      hog.rotation.y = rng() * Math.PI * 2;
      this.root.add(hog);
      counts.hedgehogs++;
    }

    this.propCounts = counts;
  }

  /**
   * Draw / regenerate the trench fortification along ANY arbitrary polyline `points = [{x, z}, ...]`.
   * Automatically inserts Special Angle Compartments at every bend vertex and trims straight spans cleanly!
   */
  setPolylineFortification(points, options = {}) {
    if (!this.polylineGroup) {
      this.polylineGroup = new THREE.Group();
      this.root.add(this.polylineGroup);
    }
    while (this.polylineGroup.children.length) {
      this.polylineGroup.remove(this.polylineGroup.children[0]);
    }
    this.activePolyline = points.map((p) => ({ x: p.x, z: p.z }));
    const net = buildFortificationAlongPolyline(this.pal, this.activePolyline, {
      trenchWidth: 3.3,
      wallHeight: 2.65,
      lipWidth: 0.58,
      glacisWidth: 3.05,
      ...options
    });
    this.polylineGroup.add(net);
    this.polylineTurrets = net.userData.turrets || [];
    this.lastPolylineSummary = {
      vertexCount: this.activePolyline.length,
      spanCount: net.userData.spanCount || 0,
      tunnelCount: net.userData.tunnelCount || 0,
      compartments: net.userData.compartments || []
    };
    if (this.propCounts) {
      this.propCounts.trenchSpans = this.lastPolylineSummary.spanCount;
      this.propCounts.tunnelBunkers = this.lastPolylineSummary.tunnelCount;
      this.propCounts.angleCompartments = this.lastPolylineSummary.compartments.length;
    }
    return this.lastPolylineSummary;
  }

  damageBreachBay(bay, amount) {
    if (!bay || bay.breached) return false;
    bay.hp = Math.max(0, bay.hp - amount);
    if (bay.hp <= 0) {
      bay.breached = true;
      bay.intactMesh.visible = false;
      bay.rubbleMesh.visible = true;
      return true;
    }
    return false;
  }

  resetBreaches() {
    for (const bay of this.breachableBays) {
      bay.hp = 100;
      bay.breached = false;
      bay.intactMesh.visible = true;
      bay.rubbleMesh.visible = false;
    }
  }

  update(time, dt) {
    for (const rc of this.railCarriages) {
      rc.mesh.position.z = rc.baseZ + Math.sin(time * 0.25 + rc.phase) * 9.5;
    }
    const allTurrets = this.turrets.concat(this.polylineTurrets || []);
    for (let i = 0; i < allTurrets.length; i++) {
      const t = allTurrets[i];
      if (t.userData.baseRotY === undefined) t.userData.baseRotY = t.rotation.y;
      t.rotation.y = t.userData.baseRotY + Math.sin(time * 0.45 + i * 1.3) * 0.30;
    }
  }
}
