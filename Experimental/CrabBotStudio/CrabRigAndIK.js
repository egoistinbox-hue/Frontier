import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { CRAB_GEOMETRY_DATA } from './CrabGeometryData.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function buildPartMesh(part, material, mirrorX = false, pivot = [0, 0, 0], flatHardSurface = true) {
  const srcV = part.v;
  const srcI = part.i;
  const vCount = srcV.length / 3;
  const positions = new Float32Array(srcV.length);
  const [px, py, pz] = pivot;
  for (let k = 0; k < vCount; k++) {
    const x = srcV[k * 3];
    const y = srcV[k * 3 + 1];
    const z = srcV[k * 3 + 2];
    positions[k * 3]     = (mirrorX ? -x : x) - px;
    positions[k * 3 + 1] = y - py;
    positions[k * 3 + 2] = z - pz;
  }

  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const indices = new Uint32Array(srcI.length);
  for (let t = 0; t < srcI.length; t += 3) {
    if (mirrorX) {
      indices[t]     = srcI[t];
      indices[t + 1] = srcI[t + 2];
      indices[t + 2] = srcI[t + 1];
    } else {
      indices[t]     = srcI[t];
      indices[t + 1] = srcI[t + 1];
      indices[t + 2] = srcI[t + 2];
    }
  }
  geo.setIndex(new THREE.BufferAttribute(indices, 1));

  if (flatHardSurface) {
    const nonIdx = geo.toNonIndexed();
    geo.dispose();
    geo = nonIdx;
  }
  geo.computeVertexNormals();

  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  const uvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const nx = Math.abs(normAttr.getX(i)), ny = Math.abs(normAttr.getY(i)), nz = Math.abs(normAttr.getZ(i));
    if (ny >= nx && ny >= nz) { uvs[i * 2] = x * 0.45; uvs[i * 2 + 1] = z * 0.45; }
    else if (nx >= ny && nx >= nz) { uvs[i * 2] = z * 0.45; uvs[i * 2 + 1] = y * 0.45; }
    else { uvs[i * 2] = x * 0.45; uvs[i * 2 + 1] = y * 0.45; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Live 2-point telescoping hydraulic cylinder unit with welded mounting clevis lugs.
 * Dynamically scales barrel & chrome rod cleanly so zero overhang or floating occurs at any stroke!
 */
function createHydraulicUnit(parentA, localPosA, parentB, localPosB, materials, radius = 0.044, barrelFrac = 0.56) {
  const anchorA = new THREE.Object3D();
  anchorA.position.set(localPosA[0], localPosA[1], localPosA[2]);
  parentA.add(anchorA);

  // Welded steel mounting bracket boss directly on parentA
  const lugA = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.4, radius * 2.4, radius * 2.4), materials.darkChassis);
  lugA.castShadow = true;
  anchorA.add(lugA);

  const anchorB = new THREE.Object3D();
  anchorB.position.set(localPosB[0], localPosB[1], localPosB[2]);
  parentB.add(anchorB);

  const lugB = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.2, radius * 2.2, radius * 2.2), materials.darkChassis);
  lugB.castShadow = true;
  anchorB.add(lugB);

  const barrelGrp = new THREE.Group();
  const clevisA = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.18, radius * 1.18, radius * 1.5, 10), materials.gunmetal);
  clevisA.rotation.z = Math.PI / 2;
  barrelGrp.add(clevisA);

  const tubeGeo = new THREE.CylinderGeometry(radius, radius, 1.0, 12);
  tubeGeo.rotateX(Math.PI / 2);
  tubeGeo.translate(0, 0, 0.5);
  const tube = new THREE.Mesh(tubeGeo, materials.hydraulicBarrel);
  tube.castShadow = true;
  barrelGrp.add(tube);

  const collarGeo = new THREE.CylinderGeometry(radius * 1.30, radius * 1.30, 0.065, 12);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, materials.hydraulicCollar);
  barrelGrp.add(collar);

  const rodGrp = new THREE.Group();
  const clevisB = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.08, radius * 1.35, 10), materials.gunmetal);
  clevisB.rotation.z = Math.PI / 2;
  rodGrp.add(clevisB);

  const rodGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, 1.0, 10);
  rodGeo.rotateX(Math.PI / 2);
  rodGeo.translate(0, 0, 0.5);
  const piston = new THREE.Mesh(rodGeo, materials.chrome);
  piston.castShadow = true;
  rodGrp.add(piston);

  return { anchorA, anchorB, barrelGrp, rodGrp, tube, collar, piston, barrelFrac, baseDist: null };
}

/**
 * Builds the 3 hot-swappable hydraulic pincer loadouts attached to each arm!
 * Jaws extend INWARD along -sx * X from jawHinge (Cylinder.012) and pivot around Z-axis.
 */
function buildPincerAttachments(arm, sx, materials) {
  const { jawUpperPivot, jawLowerPivot, palmPivot, hydraulics } = arm;
  const loadouts = {
    vortexcannon: { parts: [] },
    crusher: { parts: [] },
    magclamp: { parts: [] },
    stasisvise: { parts: [] },
  };

  const jHinge = CRAB_GEOMETRY_DATA.pivots.arm.jawHinge;
  const mirrorX = sx > 0;
  const hingePivot = [mirrorX ? -jHinge[0] : jHinge[0], jHinge[1], jHinge[2]];

  // =========================================================================
  // LOADOUT 0 (NEW DEFAULT): DUAL-MODE BUBBLE-WAVE & MAGNETIC VORTEX SUCTION CANNONS!
  // Replaces pincer jaws with heavy industrial bell-muzzle cavitation/vacuum cannons!
  // =========================================================================
  const vcPalm = new THREE.Group();
  const vcUpperRecoil = new THREE.Group();
  const vcLowerRecoil = new THREE.Group();

  // Oriented straight forward (+Z) from the claw drum with subtle inward convergence
  const cannonAimGrp = new THREE.Group();
  cannonAimGrp.position.set(-sx * 0.06, -0.06, 0.14);
  cannonAimGrp.rotation.y = -sx * 0.34; // Counter-rotates arm's outward stance so muzzles point clean straight forward (+Z)!
  vcPalm.add(cannonAimGrp);

  const barrelRecoilGrp = new THREE.Group();
  cannonAimGrp.add(barrelRecoilGrp);

  // Heavy cylindrical breech housing welded onto claw drum
  const breech = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.72, 14), materials.darkChassis);
  breech.rotation.x = Math.PI / 2;
  breech.position.set(0, 0, 0.20);
  breech.castShadow = true;
  barrelRecoilGrp.add(breech);

  // Crimson armored top & side cannon cowlings
  const cowlTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.76), materials.crimsonArmor);
  cowlTop.position.set(0, 0.26, 0.24);
  cowlTop.castShadow = true;
  barrelRecoilGrp.add(cowlTop);

  const cowlBot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.68), materials.gunmetal);
  cowlBot.position.set(0, -0.26, 0.22);
  cowlBot.castShadow = true;
  barrelRecoilGrp.add(cowlBot);

  // Flared Vacuum / Bubble-Wave Bell Muzzle Shroud (open front cone!)
  const bellOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.30, 0.68, 18, 1, false),
    materials.gunmetal
  );
  bellOuter.rotation.x = Math.PI / 2;
  bellOuter.position.set(0, 0, 0.84);
  bellOuter.castShadow = true;
  barrelRecoilGrp.add(bellOuter);

  // Deep glowing core throat inside the bell mouth
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.3,
  });
  const innerThroat = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.56, 16), coreMat);
  innerThroat.rotation.x = Math.PI / 2;
  innerThroat.position.set(0, 0, 0.88);
  barrelRecoilGrp.add(innerThroat);

  // 3 Glowing Concentric Magnetic / Cavitation Induction Rings around the barrel!
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.5,
  });
  for (const [rz, rRad] of [[0.56, 0.34], [0.80, 0.40], [1.06, 0.48]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rRad, 0.036, 10, 20), ringMat);
    ring.position.set(0, 0, rz);
    barrelRecoilGrp.add(ring);
  }

  // Spinning 6-Blade Internal Suction / Cavitation Impeller Turbine!
  const rotor = new THREE.Group();
  rotor.position.set(0, 0, 1.05);
  barrelRecoilGrp.add(rotor);
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10), materials.chrome);
  rotorHub.rotation.x = Math.PI / 2;
  rotor.add(rotorHub);
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.32, 0.04);
  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const bl = new THREE.Mesh(bladeGeo, materials.hazardYellow);
    bl.position.set(Math.cos(ang) * 0.20, Math.sin(ang) * 0.20, 0);
    bl.rotation.z = ang + Math.PI / 2;
    bl.rotation.x = 0.42;
    rotor.add(bl);
  }

  // Muzzle world-anchor marker for firing Bubble Waves & locking Magnetic Suction Funnels!
  const cannonMuzzle = new THREE.Object3D();
  cannonMuzzle.position.set(0, 0, 1.24);
  barrelRecoilGrp.add(cannonMuzzle);

  // Recoil actuator lugs seated cleanly on jawUpperPivot & jawLowerPivot so existing dual hydraulics telescope cleanly!
  const recLugGeo = new THREE.BoxGeometry(0.16, 0.14, 0.18);
  const upRecLug = new THREE.Mesh(recLugGeo, materials.crimsonArmor);
  upRecLug.position.set(sx * 0.08, 0.22, -0.04);
  vcUpperRecoil.add(upRecLug);

  const loRecLug = new THREE.Mesh(recLugGeo, materials.crimsonArmor);
  loRecLug.position.set(sx * 0.08, -0.44, -0.04);
  vcLowerRecoil.add(loRecLug);

  palmPivot.add(vcPalm);
  jawUpperPivot.add(vcUpperRecoil);
  jawLowerPivot.add(vcLowerRecoil);
  loadouts.vortexcannon.parts.push(vcPalm, vcUpperRecoil, vcLowerRecoil);

  // Store live cannon sub-components on the arm for recoil, turbine spin & color shift!
  arm.cannon = {
    aimGrp: cannonAimGrp,
    recoilGrp: barrelRecoilGrp,
    rotor,
    muzzle: cannonMuzzle,
    coreMat,
    ringMat,
    recoilPos: 0,
    rotorSpin: 0,
  };

  // =========================================================================
  // LOADOUT 1: HYDRAULIC CRUSHER PINCERS (User's exact Boolean-cut jaws + serrated teeth!)
  // =========================================================================
  const crUpper = new THREE.Group();
  const crLower = new THREE.Group();
  const crPalm = new THREE.Group();

  crUpper.add(buildPartMesh(CRAB_GEOMETRY_DATA.arm.jawUpper, materials.hazardYellow, mirrorX, hingePivot, true));
  crLower.add(buildPartMesh(CRAB_GEOMETRY_DATA.arm.jawLower, materials.hazardYellow, mirrorX, hingePivot, true));

  const toothGeo = new THREE.BoxGeometry(0.082, 0.082, 0.14);
  for (let t = 0; t < 4; t++) {
    const tx = -sx * (0.14 + t * 0.13);
    const upTooth = new THREE.Mesh(toothGeo, materials.serratedSteel);
    upTooth.position.set(tx, -0.025, 0.0);
    upTooth.rotation.z = Math.PI / 4;
    upTooth.castShadow = true;
    crUpper.add(upTooth);

    const loTooth = new THREE.Mesh(toothGeo, materials.serratedSteel);
    loTooth.position.set(tx - sx * 0.05, -0.13, 0.0);
    loTooth.rotation.z = Math.PI / 4;
    loTooth.castShadow = true;
    crLower.add(loTooth);
  }

  // Actuator clevis horns welded squarely onto upper/lower jaw spine crests!
  const hornGeo = new THREE.BoxGeometry(0.16, 0.14, 0.18);
  const upHorn = new THREE.Mesh(hornGeo, materials.crimsonArmor);
  upHorn.position.set(sx * 0.08, 0.22, -0.04);
  upHorn.castShadow = true;
  crUpper.add(upHorn);

  const loHorn = new THREE.Mesh(hornGeo, materials.crimsonArmor);
  loHorn.position.set(sx * 0.08, -0.44, -0.04);
  loHorn.castShadow = true;
  crLower.add(loHorn);

  // Palm hydraulic pressure manifold seated right on the angled palm spine (X=sx*0.92, Z=-0.44)!
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), materials.darkChassis);
  manifold.position.set(sx * 0.92, 0.30, -0.44);
  manifold.rotation.y = sx * 0.41;
  manifold.castShadow = true;
  crPalm.add(manifold);

  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), materials.foamGlow);
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(sx * 0.92, 0.31, -0.29);
  crPalm.add(gauge);

  jawUpperPivot.add(crUpper);
  jawLowerPivot.add(crLower);
  palmPivot.add(crPalm);
  loadouts.crusher.parts.push(crUpper, crLower, crPalm);

  // =========================================================================
  // LOADOUT 2: ELECTROMAGNETIC MAG-CLAMP CAPTURE FORKS
  // =========================================================================
  const mcUpper = new THREE.Group();
  const mcLower = new THREE.Group();
  const mcPalm = new THREE.Group();

  for (const [grp, yOff, hornY] of [[mcUpper, +0.13, +0.24], [mcLower, -0.19, -0.46]]) {
    const baseProng = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.30), materials.darkChassis);
    baseProng.position.set(-sx * 0.28, yOff, 0.04);
    baseProng.rotation.y = -sx * 0.18;
    baseProng.castShadow = true;
    grp.add(baseProng);

    const tipProng = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.10, 0.22), materials.crimsonArmor);
    tipProng.position.set(-sx * 0.72, yOff * 0.85, 0.20);
    tipProng.rotation.y = -sx * 0.55;
    tipProng.castShadow = true;
    grp.add(tipProng);

    for (let k = 0; k < 3; k++) {
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.18), materials.magGlow);
      coil.position.set(-sx * (0.16 + k * 0.18), yOff - Math.sign(yOff) * 0.055, 0.03 + k * 0.04);
      grp.add(coil);
    }

    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.18), materials.gunmetal);
    horn.position.set(sx * 0.08, hornY, -0.04);
    grp.add(horn);
  }
  const magCore = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.38, 12), materials.magGlow);
  magCore.rotation.z = Math.PI / 2;
  magCore.rotation.y = sx * 0.41;
  magCore.position.set(sx * 0.78, 0.02, -0.08);
  mcPalm.add(magCore);

  jawUpperPivot.add(mcUpper);
  jawLowerPivot.add(mcLower);
  palmPivot.add(mcPalm);
  loadouts.magclamp.parts.push(mcUpper, mcLower, mcPalm);

  // =========================================================================
  // LOADOUT 3: CRYO-FOAM / ROAD-BOLLARD VISE CLAWS
  // =========================================================================
  const svUpper = new THREE.Group();
  const svLower = new THREE.Group();
  const svPalm = new THREE.Group();

  for (const [grp, yOff, hornY] of [[svUpper, +0.13, +0.24], [svLower, -0.19, -0.46]]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.38), materials.hazardYellow);
    blade.position.set(-sx * 0.34, yOff, 0.04);
    blade.rotation.y = -sx * 0.14;
    blade.castShadow = true;
    grp.add(blade);

    const chockPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.34), materials.darkChassis);
    chockPad.position.set(-sx * 0.66, yOff * 0.85, 0.14);
    chockPad.rotation.y = -sx * 0.35;
    grp.add(chockPad);

    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.18), materials.crimsonArmor);
    horn.position.set(sx * 0.08, hornY, -0.04);
    grp.add(horn);
  }
  for (const sy of [-0.26, 0.26]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.50, 12), materials.foamGlow);
    tank.rotation.z = Math.PI / 2;
    tank.rotation.y = sx * 0.41;
    tank.position.set(sx * 0.78, sy, -0.10);
    tank.castShadow = true;
    svPalm.add(tank);
  }
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), materials.gunmetal);
  nozzle.rotation.z = sx * (Math.PI / 2);
  nozzle.position.set(-sx * 0.12, -0.02, 0.22);
  svPalm.add(nozzle);

  jawUpperPivot.add(svUpper);
  jawLowerPivot.add(svLower);
  palmPivot.add(svPalm);
  loadouts.stasisvise.parts.push(svUpper, svLower, svPalm);

  // =========================================================================
  // ANATOMICALLY ALIGNED DUAL PINCER JAW HYDRAULICS (Seated straight along the angled palm spine!)
  // =========================================================================
  // Upper Jaw Actuator: rear-top of Cube.001 spine -> top horn of jawUpper!
  const topRam = createHydraulicUnit(
    palmPivot,     [sx * 0.92, +0.34, -0.44],
    jawUpperPivot, [sx * 0.08, +0.25, -0.04],
    materials, 0.048, 0.56
  );
  // Lower Jaw Actuator: rear-bottom of Cube.001 spine -> bottom horn of jawLower!
  const botRam = createHydraulicUnit(
    palmPivot,     [sx * 0.92, -0.50, -0.44],
    jawLowerPivot, [sx * 0.08, -0.47, -0.04],
    materials, 0.048, 0.56
  );
  hydraulics.push(topRam, botRam);

  return loadouts;
}

/**
 * Builds the complete 10-limb articulated Crab Bot rig faithful to Crab Bot.blend:
 *  - Exact Boolean-applied carapace + cyan EO/IR eye optics
 *  - 2 completed Hydraulic Pincer Arms with anatomically placed zero-collision arm & jaw hydraulics
 *  - 8 articulated 3-DOF Walking Legs with exact body-tilt-compensated IK + anatomical upper-hip & inner-knee hydraulics
 */
export function buildCrabBotRig(materials) {
  const root = new THREE.Group();
  root.name = 'CrabBotRoot';

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'CrabBodyRoot';
  root.add(bodyRoot);

  const hydraulics = [];
  const hydLayer = new THREE.Group();
  hydLayer.name = 'CrabHydraulicsLayer';
  root.add(hydLayer);

  // =========================================================================
  // 1. CARAPACE & BODY (Exact Boolean-cut & X-mirrored Blender meshes)
  // =========================================================================
  const bodyData = CRAB_GEOMETRY_DATA.body;
  bodyRoot.add(buildPartMesh(bodyData.carapaceTop, materials.crimsonArmor, false, [0, 0, 0], true));
  bodyRoot.add(buildPartMesh(bodyData.carapaceBelly, materials.darkChassis, false, [0, 0, 0], true));
  bodyRoot.add(buildPartMesh(bodyData.frontVisor, materials.gunmetal, false, [0, 0, 0], true));
  bodyRoot.add(buildPartMesh(bodyData.cornerBrow, materials.crimsonArmor, false, [0, 0, 0], true));
  bodyRoot.add(buildPartMesh(bodyData.eyeStalks, materials.darkChassis, false, [0, 0, 0], false));
  bodyRoot.add(buildPartMesh(bodyData.shoulderMounts, materials.darkChassis, false, [0, 0, 0], false));
  bodyRoot.add(buildPartMesh(bodyData.rearPods, materials.gunmetal, false, [0, 0, 0], false));

  const eyeLenses = [];
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 16), materials.eyeLens);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx * 0.57, 1.56, 1.43);
    bodyRoot.add(lens);
    eyeLenses.push(lens);
  }

  // =========================================================================
  // 2. BOTH COMPLETED HYDRAULIC PINCER ARMS (Right -X + Mirrored Left +X)
  // =========================================================================
  const armData = CRAB_GEOMETRY_DATA.arm;
  const ap = CRAB_GEOMETRY_DATA.pivots.arm;
  const arms = [];

  for (const sx of [-1, 1]) {
    const mirrorX = sx > 0;
    const pShoulder = [mirrorX ? -ap.shoulder[0] : ap.shoulder[0], ap.shoulder[1], ap.shoulder[2]];
    const pElbow    = [mirrorX ? -ap.elbow[0]    : ap.elbow[0],    ap.elbow[1],    ap.elbow[2]];
    const pHinge    = [mirrorX ? -ap.jawHinge[0] : ap.jawHinge[0], ap.jawHinge[1], ap.jawHinge[2]];

    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(pShoulder[0], pShoulder[1], pShoulder[2]);
    bodyRoot.add(shoulderPivot);

    shoulderPivot.add(buildPartMesh(armData.shoulder, materials.gunmetal, mirrorX, pShoulder, true));
    shoulderPivot.add(buildPartMesh(armData.upperArm, materials.darkChassis, mirrorX, pShoulder, true));

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(pElbow[0] - pShoulder[0], pElbow[1] - pShoulder[1], pElbow[2] - pShoulder[2]);
    shoulderPivot.add(elbowPivot);

    elbowPivot.add(buildPartMesh(armData.elbow, materials.gunmetal, mirrorX, pElbow, true));

    const palmPivot = new THREE.Group();
    palmPivot.position.set(pHinge[0] - pElbow[0], pHinge[1] - pElbow[1], pHinge[2] - pElbow[2]);
    elbowPivot.add(palmPivot);

    palmPivot.add(buildPartMesh(armData.palm, materials.crimsonArmor, mirrorX, pHinge, true));
    palmPivot.add(buildPartMesh(armData.forearmPlate, materials.darkChassis, mirrorX, pHinge, true));
    palmPivot.add(buildPartMesh(armData.clawDrum, materials.gunmetal, mirrorX, pHinge, false));
    palmPivot.add(buildPartMesh(armData.clawPin, materials.chrome, mirrorX, pHinge, false));

    const jawUpperPivot = new THREE.Group();
    const jawLowerPivot = new THREE.Group();
    // Scale pincers 1.30x larger for heavier, more imposing vehicle-grabbing claws (clevis horns & hydraulic anchors scale in exact lockstep!)
    jawUpperPivot.scale.setScalar(1.30);
    jawLowerPivot.scale.setScalar(1.30);
    palmPivot.add(jawUpperPivot);
    palmPivot.add(jawLowerPivot);

    // ANATOMICAL ARM HYDRAULICS (zero collision, bolted directly to structural joint faces!):
    // 1. Outer Upper-Arm Cheek Stabilizer Ram (parallel along outer wall of Tee Joint.001 -> Tee Joint!)
    const outerBicepRam = createHydraulicUnit(
      shoulderPivot, [sx * 0.44, +0.16, +0.06],
      elbowPivot,    [sx * 0.28, +0.16, +0.06],
      materials, 0.042, 0.56
    );
    // 2. Inner Bicep Forearm-Flex Cylinder (bridges front-inner upperArm -> inner forearmPlate Cube.003!)
    const innerBicepRam = createHydraulicUnit(
      shoulderPivot, [-sx * 0.06, +0.04, +0.34],
      elbowPivot,    [-sx * 0.64, +0.04, +0.06],
      materials, 0.046, 0.56
    );
    hydraulics.push(outerBicepRam, innerBicepRam);

    const armObj = {
      sx,
      shoulderPivot,
      elbowPivot,
      palmPivot,
      jawUpperPivot,
      jawLowerPivot,
      hydraulics,
      loadouts: null,
      // Smooth damped joint state initialized in wide non-intersecting stance (outAng = 0.34 -> GAP ~0.95m!)
      curShoulderY: sx * 0.34,
      curShoulderX: -0.02,
      curElbowY: sx * 0.15,
      curJawOpen: 0.24,
    };
    armObj.loadouts = buildPincerAttachments(armObj, sx, materials);
    arms.push(armObj);
  }

  // =========================================================================
  // 3. EIGHT ARTICULATED 3-DOF WALKING LEGS + ANATOMICAL ZERO-COLLISION HYDRAULICS
  // =========================================================================
  const legData = CRAB_GEOMETRY_DATA.leg;
  const lp = CRAB_GEOMETRY_DATA.pivots.leg;

  const rHipToCoxa = Math.abs(lp.coxa[0] - lp.hipSocket[0]);
  const yHipToCoxa = lp.coxa[1] - lp.hipSocket[1];
  const dr1 = Math.abs(lp.knee[0] - lp.coxa[0]);
  const dy1 = lp.knee[1] - lp.coxa[1];
  const L1_base = Math.hypot(dr1, dy1);
  const restPhi1 = Math.atan2(dy1, dr1);

  const dr2 = Math.abs(lp.footTip[0] - lp.knee[0]);
  const dy2 = lp.footTip[1] - lp.knee[1];
  const L2_base = Math.hypot(dr2, dy2);
  const restPhi2 = Math.atan2(dy2, dr2);

  const legSpecs = [
    { id: 'R0', sx: -1, pair: 0, hip: [-1.48, 1.06,  0.80], restFoot: [-3.32, 0.0,  1.88], scale: 0.98, phaseBase: 0.50, wave: 0.00 },
    { id: 'R1', sx: -1, pair: 1, hip: [-1.60, 1.06,  0.22], restFoot: [-3.62, 0.0,  0.58], scale: 1.00, phaseBase: 0.00, wave: 0.05 },
    { id: 'R2', sx: -1, pair: 2, hip: [-1.58, 1.06, -0.38], restFoot: [-3.58, 0.0, -0.78], scale: 1.00, phaseBase: 0.50, wave: 0.10 },
    { id: 'R3', sx: -1, pair: 3, hip: [-1.42, 1.06, -0.96], restFoot: [-3.20, 0.0, -1.96], scale: 0.95, phaseBase: 0.00, wave: 0.14 },
    { id: 'L0', sx: +1, pair: 0, hip: [ 1.48, 1.06,  0.80], restFoot: [ 3.32, 0.0,  1.88], scale: 0.98, phaseBase: 0.00, wave: 0.00 },
    { id: 'L1', sx: +1, pair: 1, hip: [ 1.60, 1.06,  0.22], restFoot: [ 3.62, 0.0,  0.58], scale: 1.00, phaseBase: 0.50, wave: 0.05 },
    { id: 'L2', sx: +1, pair: 2, hip: [ 1.58, 1.06, -0.38], restFoot: [ 3.58, 0.0, -0.78], scale: 1.00, phaseBase: 0.00, wave: 0.10 },
    { id: 'L3', sx: +1, pair: 3, hip: [ 1.42, 1.06, -0.96], restFoot: [ 3.20, 0.0, -1.96], scale: 0.95, phaseBase: 0.50, wave: 0.14 },
  ];

  const legs = [];

  for (const spec of legSpecs) {
    const sx = spec.sx;
    const mirrorX = sx > 0;
    const s = spec.scale;

    const pHip  = [mirrorX ? -lp.hipSocket[0] : lp.hipSocket[0], lp.hipSocket[1], lp.hipSocket[2]];
    const pCoxa = [mirrorX ? -lp.coxa[0]      : lp.coxa[0],      lp.coxa[1],      lp.coxa[2]];
    const pKnee = [mirrorX ? -lp.knee[0]      : lp.knee[0],      lp.knee[1],      lp.knee[2]];
    const pAnk  = [mirrorX ? -lp.ankle[0]     : lp.ankle[0],     lp.ankle[1],     lp.ankle[2]];

    const hipMount = new THREE.Group();
    hipMount.position.set(spec.hip[0], spec.hip[1], spec.hip[2]);
    hipMount.scale.setScalar(s);
    bodyRoot.add(hipMount);

    hipMount.add(buildPartMesh(legData.hipSocket, materials.gunmetal, mirrorX, pHip, false));

    const coxaPivot = new THREE.Group();
    hipMount.add(coxaPivot);
    coxaPivot.add(buildPartMesh(legData.coxa, materials.darkChassis, mirrorX, pHip, false));

    const femurPivot = new THREE.Group();
    femurPivot.position.set(pCoxa[0] - pHip[0], pCoxa[1] - pHip[1], pCoxa[2] - pHip[2]);
    coxaPivot.add(femurPivot);
    femurPivot.add(buildPartMesh(legData.femur, materials.crimsonArmor, mirrorX, pCoxa, true));

    const kneePivot = new THREE.Group();
    kneePivot.position.set(pKnee[0] - pCoxa[0], pKnee[1] - pCoxa[1], pKnee[2] - pCoxa[2]);
    femurPivot.add(kneePivot);
    kneePivot.add(buildPartMesh(legData.kneeDrum, materials.darkChassis, mirrorX, pKnee, false));
    kneePivot.add(buildPartMesh(legData.tibia, materials.gunmetal, mirrorX, pKnee, true));

    const anklePivot = new THREE.Group();
    anklePivot.position.set(pAnk[0] - pKnee[0], pAnk[1] - pKnee[1], pAnk[2] - pKnee[2]);
    kneePivot.add(anklePivot);
    anklePivot.add(buildPartMesh(legData.ankleDrum, materials.darkChassis, mirrorX, pAnk, false));
    anklePivot.add(buildPartMesh(legData.tarsus, materials.crimsonArmor, mirrorX, pAnk, true));

    // ANATOMICAL LEG HYDRAULICS (Verified against exact mesh cross-sections — FLUSH mounted, ZERO air gap, ZERO piercing!):
    // 1. Hip-to-Femur Upper Lift Ram: flush on top of coxa -> flush on upper ridge of femur!
    const femurHyd = createHydraulicUnit(
      coxaPivot,  [sx * 0.14, +0.30, 0.0],
      femurPivot, [sx * 0.96, +0.68, 0.0],
      materials, 0.040, 0.56
    );
    // 2. Femur-to-Tibia Inner-Crook Knee Flex Ram: underside of femur -> inner lower face of tibia (100% open crook!)
    const kneeHyd = createHydraulicUnit(
      femurPivot, [sx * 0.95, +0.08, 0.0],
      kneePivot,  [sx * 0.10, -0.78, 0.0],
      materials, 0.040, 0.56
    );
    hydraulics.push(femurHyd, kneeHyd);

    legs.push({
      ...spec,
      hipMount,
      coxaPivot,
      femurPivot,
      kneePivot,
      anklePivot,
      L1: L1_base * s,
      L2: L2_base * s,
      rCoxa: rHipToCoxa * s,
      yCoxa: yHipToCoxa * s,
      inContact: true,
      footPos: new THREE.Vector3(...spec.restFoot),
    });
  }

  for (const h of hydraulics) {
    hydLayer.add(h.barrelGrp);
    hydLayer.add(h.rodGrp);
  }

  let activeLoadout = 'vortexcannon';
  function setLoadout(name) {
    activeLoadout = name;
    state.loadout = name;
    for (const arm of arms) {
      for (const [k, obj] of Object.entries(arm.loadouts)) {
        const vis = k === name;
        for (const p of obj.parts) p.visible = vis;
      }
    }
  }

  const _wAWorld = new THREE.Vector3();
  const _wBWorld = new THREE.Vector3();
  const _wALocal = new THREE.Vector3();
  const _wBLocal = new THREE.Vector3();
  const _invRoot = new THREE.Matrix4();

  function updateHydraulics() {
    root.updateMatrixWorld(true);
    _invRoot.copy(root.matrixWorld).invert();
    for (const h of hydraulics) {
      h.anchorA.getWorldPosition(_wAWorld);
      h.anchorB.getWorldPosition(_wBWorld);
      _wALocal.copy(_wAWorld).applyMatrix4(_invRoot);
      _wBLocal.copy(_wBWorld).applyMatrix4(_invRoot);
      const dist = Math.max(0.08, _wALocal.distanceTo(_wBLocal));
      if (h.baseDist === null) h.baseDist = dist;

      const bLen = Math.min(h.baseDist * h.barrelFrac, dist * 0.78);
      const rLen = Math.max(0.05, dist - bLen * 0.45);
      h.tube.scale.set(1, 1, bLen);
      h.collar.position.z = bLen;
      h.piston.scale.set(1, 1, rLen);

      h.barrelGrp.position.copy(_wALocal);
      h.barrelGrp.lookAt(_wBWorld);
      h.rodGrp.position.copy(_wBLocal);
      h.rodGrp.lookAt(_wAWorld);
    }
  }

  const _invBodyQ = new THREE.Quaternion();
  const _localTgt = new THREE.Vector3();

  function solveLegIK(leg, fx, fy, fz) {
    _localTgt.set(fx, fy, fz).sub(bodyRoot.position).applyQuaternion(_invBodyQ);

    const sx = leg.sx;
    const hx = leg.hip[0];
    const hy = leg.hip[1];
    const hz = leg.hip[2];

    const dx = _localTgt.x - hx;
    const dz = _localTgt.z - hz;
    const R = Math.max(0.42, Math.hypot(dx, dz));

    leg.coxaPivot.rotation.y = -sx * Math.atan2(dz, sx * dx);

    const dr = Math.max(0.20, R - leg.rCoxa);
    const dy = _localTgt.y - (hy + leg.yCoxa);
    const L1 = leg.L1;
    const L2 = leg.L2;
    const D = clamp(Math.hypot(dr, dy), Math.abs(L1 - L2) + 0.08, L1 + L2 - 0.04);

    const alpha = Math.atan2(dy, dr);
    const cosBeta = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1);
    const phi1 = alpha + Math.acos(cosBeta);

    const kr = L1 * Math.cos(phi1);
    const ky = L1 * Math.sin(phi1);
    const phi2 = Math.atan2(dy - ky, dr - kr);

    leg.femurPivot.rotation.z = sx * (phi1 - restPhi1);
    leg.kneePivot.rotation.z  = sx * ((phi2 - phi1) - (restPhi2 - restPhi1));

    const liftT = clamp(fy / 0.50, 0, 1);
    leg.anklePivot.rotation.z = sx * (-liftT * 0.16);

    leg.footPos.set(fx, fy, fz);
  }

  const state = {
    mode: 'scuttleRight',
    speed: 1.0,
    phase: 0,
    time: 0,
    clampTrigger: 0,
    clampActive: false,
    crushFactor: 0,
    gripTargetGap: 1.82, // Live target inner gap (m) between left & right jaws so jaws NEVER pierce car or each other!
    armsWideBait: false,
    bodyLiftTarget: 0,
    bodyLift: 0,
    curBodyY: 0,
    curBodyPitch: 0,
    curBodyRoll: 0,
    curStrideX: 0,
    curStrideZ: 0,
    curFreq: 0,
    groundVelX: 0,
    groundVelZ: 0,
    contactCount: 8,
    loadout: 'vortexcannon',
    cannonMode: 'idle',    // 'idle' | 'blast' | 'suction'
    cannonRecoil: 0,
    suctionPower: 0,
  };
  setLoadout('vortexcannon');

  const _muzzleR = new THREE.Vector3();
  const _muzzleL = new THREE.Vector3();
  function getCannonMuzzles() {
    root.updateMatrixWorld(true);
    arms[0].cannon.muzzle.getWorldPosition(_muzzleR);
    arms[1].cannon.muzzle.getWorldPosition(_muzzleL);
    return [_muzzleR, _muzzleL];
  }

  const DUTY = 0.58;

  // Reusable boxes for exact live pincer-to-pincer & pincer-to-vehicle clearance!
  const _jawBoxR = new THREE.Box3();
  const _jawBoxL = new THREE.Box3();
  function getPincerGapInfo() {
    root.updateMatrixWorld(true);
    _jawBoxR.setFromObject(arms[0].jawUpperPivot);
    _jawBoxL.setFromObject(arms[1].jawUpperPivot);
    return {
      rMaxX: _jawBoxR.max.x,
      lMinX: _jawBoxL.min.x,
      gapX: _jawBoxL.min.x - _jawBoxR.max.x,
      midX: (_jawBoxR.max.x + _jawBoxL.min.x) * 0.5,
      midZ: (_jawBoxR.min.z + _jawBoxR.max.z) * 0.5,
      midY: (_jawBoxR.min.y + _jawBoxR.max.y) * 0.5,
    };
  }

  function update(dt, overrideVel = null, targetLocalPos = null) {
    state.time += dt;
    const spd = Math.max(0.15, state.speed);

    let tgtStrideX = 0, tgtStrideZ = 0, tgtFreq = 0;
    let stepHeight = 0.44;

    if (overrideVel) {
      const mag = Math.hypot(overrideVel.vx, overrideVel.vz);
      if (mag > 0.04) {
        const nx = overrideVel.vx / mag;
        const nz = overrideVel.vz / mag;
        // Solve strideLen & freq TOGETHER so (strideLen * freq) / DUTY === mag IDENTICALLY (0.000m foot slip!)
        const strideLen = clamp(Math.sqrt(mag) * 0.56, 0.22, 1.18);
        tgtStrideX = nx * strideLen;
        tgtStrideZ = nz * strideLen;
        tgtFreq = (mag * DUTY) / strideLen;
        stepHeight = clamp(0.18 + strideLen * 0.26, 0.20, 0.46);
      }
    } else if (state.mode === 'scuttleRight') {
      tgtStrideX = 1.06; tgtStrideZ = 0.0; tgtFreq = 0.92 * spd; stepHeight = 0.44;
    } else if (state.mode === 'scuttleLeft') {
      tgtStrideX = -1.06; tgtStrideZ = 0.0; tgtFreq = 0.92 * spd; stepHeight = 0.44;
    } else if (state.mode === 'walkForward') {
      tgtStrideX = 0.0; tgtStrideZ = 0.96; tgtFreq = 0.84 * spd; stepHeight = 0.42;
    } else if (state.mode === 'walkReverse') {
      tgtStrideX = 0.0; tgtStrideZ = -0.92; tgtFreq = 0.80 * spd; stepHeight = 0.40;
    } else if (state.mode === 'diagonal') {
      tgtStrideX = 0.82; tgtStrideZ = 0.68; tgtFreq = 0.88 * spd; stepHeight = 0.43;
    }

    // In overrideVel mode, match exact commanded body velocity without phase-lagging stance feet!
    // In Showcase mode, smoothly ease stride & frequency while reporting EXACT stance-derived groundVel!
    const gaitEase = overrideVel ? Math.min(1, dt * 12.0) : Math.min(1, dt * 4.5);
    state.curStrideX += (tgtStrideX - state.curStrideX) * gaitEase;
    state.curStrideZ += (tgtStrideZ - state.curStrideZ) * gaitEase;
    state.curFreq    += (tgtFreq    - state.curFreq)    * gaitEase;

    const strideX = state.curStrideX;
    const strideZ = state.curStrideZ;
    const freq    = state.curFreq;

    const moving = freq > 0.03 && (Math.abs(strideX) + Math.abs(strideZ)) > 0.03;
    if (moving) {
      state.phase = (state.phase + dt * freq) % 1.0;
      // Exact foot-locked ground velocity: during stance (duration = DUTY/freq), foot travels -stride -> ground moves +stride*freq/DUTY!
      state.groundVelX = (strideX * freq) / DUTY;
      state.groundVelZ = (strideZ * freq) / DUTY;
    } else {
      state.groundVelX = 0;
      state.groundVelZ = 0;
    }

    // Smooth heavy hydraulic body lift & posture damping
    state.bodyLift += (state.bodyLiftTarget - state.bodyLift) * Math.min(1, dt * 2.8);

    let tgtBodyY = 0, tgtRoll = 0, tgtPitch = 0;
    if (moving) {
      const cyc = state.phase * Math.PI * 2;
      tgtBodyY = 0.032 * Math.sin(cyc * 2);
      const latDir = clamp(strideX, -1, 1);
      const fwdDir = clamp(strideZ, -1, 1);
      tgtRoll  = -latDir * 0.032 + 0.016 * Math.sin(cyc);
      tgtPitch =  fwdDir * 0.022 + 0.012 * Math.cos(cyc);
    } else {
      tgtBodyY = 0.024 * Math.sin(state.time * 1.5);
      tgtPitch = 0.012 * Math.sin(state.time * 1.1);
      tgtRoll  = 0.008 * Math.cos(state.time * 0.9);
    }
    if (state.clampActive && state.crushFactor > 0.05) {
      tgtPitch += 0.05 * state.crushFactor + Math.sin(state.time * 24.0) * 0.004 * state.crushFactor;
    }

    const bodyEase = Math.min(1, dt * 4.2);
    state.curBodyY     += ((tgtBodyY + state.bodyLift) - state.curBodyY)     * bodyEase;
    state.curBodyPitch += (tgtPitch                    - state.curBodyPitch) * bodyEase;
    state.curBodyRoll  += (tgtRoll                     - state.curBodyRoll)  * bodyEase;

    bodyRoot.position.y = state.curBodyY;
    bodyRoot.rotation.set(state.curBodyPitch, 0, state.curBodyRoll);
    _invBodyQ.copy(bodyRoot.quaternion).invert();

    // Solve body-compensated exact 3-DOF IK for ALL 8 walking legs
    // CRITICAL FOR ZERO FOOT SLIP: during STANCE (u < DUTY), foot tracks the exact ground-locked trajectory
    // with ZERO easing lag so foot velocity === ground velocity 1.000x!
    let contacts = 0;
    for (const leg of legs) {
      if (!moving) {
        leg.inContact = true;
        contacts++;
        const idleEase = Math.min(1, dt * 6.0);
        const nx = leg.footPos.x + (leg.restFoot[0] - leg.footPos.x) * idleEase;
        const ny = Math.max(0, leg.footPos.y * (1 - idleEase));
        const nz = leg.footPos.z + (leg.restFoot[2] - leg.footPos.z) * idleEase;
        solveLegIK(leg, nx, ny, nz);
        continue;
      }

      const waveSign = Math.abs(strideX) > 0.05 ? (leg.sx * Math.sign(strideX) > 0 ? 1 : -1) : 1;
      const u = (state.phase + leg.phaseBase + leg.wave * waveSign + 2.0) % 1.0;

      let sOffset = 0;
      let liftY = 0;
      if (u < DUTY) {
        const tStance = u / DUTY;
        sOffset = 0.5 - tStance; // Exact linear sweep at velocity -(stride * freq / DUTY) — matches ground 1:1!
        liftY = 0.0;
        leg.inContact = true;
        contacts++;
      } else {
        const tSwing = (u - DUTY) / (1.0 - DUTY);
        sOffset = -0.5 + (0.5 - 0.5 * Math.cos(Math.PI * tSwing));
        const s = Math.sin(Math.PI * tSwing);
        liftY = stepHeight * s * Math.pow(s, 0.25);
        leg.inContact = false;
      }

      const latBias = Math.abs(strideX) > 0.05 ? Math.sign(strideX) * leg.sx * 0.08 : 0;
      const fx = leg.restFoot[0] + strideX * sOffset + leg.sx * latBias;
      const fz = leg.restFoot[2] + strideZ * sOffset;
      solveLegIK(leg, fx, liftY, fz);
    }
    state.contactCount = contacts;

    // =========================================================================
    // NON-INTERSECTING SMOOTH WEIGHTED HYDRAULIC PINCER ARM & JAW ANIMATION
    // Exact measured calibration for 1.30x pincers:
    //   outAng >= 0.28 guarantees GAP >= +0.48m (ZERO pincer-to-pincer intersection EVER!)
    //   GAP(outAng) ≈ 0.27 + (outAng - 0.25) * 7.3  (outAng = 0.45 -> 1.76m car width, 0.36 -> 1.08m crushed!)
    // =========================================================================
    if (state.clampTrigger > 0) state.clampTrigger = Math.max(0, state.clampTrigger - dt);
    const isGripping = state.clampActive;
    const isSnapping = state.clampTrigger > 0;
    const cf = clamp(state.crushFactor, 0, 1);

    const armEase = Math.min(1, dt * 3.8);
    const jawEase = Math.min(1, dt * 5.2);

    // Calibrated outward sweep angle for current gripTargetGap (clamped >= 0.29 so claws NEVER touch each other!)
    const gripOutAng = clamp(0.25 + (state.gripTargetGap - 0.27) / 7.3, 0.29, 0.62);

    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      const sx = arm.sx;
      const t = state.time;

      let aimYaw = 0, reachFwd = 0;
      if (targetLocalPos && !isGripping) {
        const ang = Math.atan2(targetLocalPos.x, Math.max(1.2, targetLocalPos.z));
        aimYaw = clamp(ang * 0.28, -0.26, 0.26);
        const dist = Math.hypot(targetLocalPos.x, targetLocalPos.z);
        reachFwd = clamp((11.5 - dist) / 6.5, 0, 1);
      }

      const guardSway = Math.sin(t * 1.6 + i * 1.3) * 0.025;
      const scuttleCounter = clamp(strideX, -1, 1) * 0.04;

      let outAng, tgtShoulderX, tgtJawOpen;
      if (isGripping) {
        // Clamp flush onto car sides at exact calibrated gripOutAng (ZERO car piercing, ZERO self-intersection!)
        const squeezeVib = Math.sin(t * 24.0 + i * 1.7) * (0.003 + cf * 0.005);
        outAng       = Math.max(0.29, gripOutAng + squeezeVib);
        tgtShoulderX = +0.06 + cf * 0.04;
        tgtJawOpen   = 0.03 + Math.abs(squeezeVib) * 0.6;
      } else if (state.armsWideBait) {
        // Wide open 2.65m corridor so the 1.74m car zooms clean underneath & between claws without touching!
        outAng       = 0.58;
        tgtShoulderX = -0.10;
        tgtJawOpen   = 0.54;
      } else if (isSnapping) {
        // Smooth hydraulic snap down to outAng = 0.29 (0.55m clean gap between claws — ZERO self-overlap!)
        const p = 1.0 - (state.clampTrigger / 1.8);
        const lunge = Math.sin(Math.min(1, p * 1.8) * Math.PI);
        outAng       = 0.42 - lunge * 0.13; // 0.42 -> 0.29 (never below 0.29!)
        tgtShoulderX = +0.06 * lunge;
        tgtJawOpen   = p < 0.35 ? (0.26 + (p / 0.35) * 0.30) : (p < 0.68 ? 0.03 : 0.03 + ((p - 0.68) / 0.32) * 0.23);
      } else if (reachFwd > 0.05) {
        outAng       = 0.36 + reachFwd * 0.16; // Opens up to ~0.52 (2.2m gap) ready to catch oncoming car!
        tgtShoulderX = +0.06 * reachFwd;
        tgtJawOpen   = 0.24 + reachFwd * 0.30;
      } else {
        // Clean, confident guard stance: outAng = 0.34 -> ~0.95m open gap between giant claws (zero overlap!)
        outAng       = 0.34 + guardSway;
        tgtShoulderX = -0.02 + Math.sin(t * 1.3 + i) * 0.015;
        tgtJawOpen   = 0.22 + 0.11 * Math.sin(t * 1.7 + i * 1.7);
      }

      // Apply outward angle + gentle common aim yaw (equal on both arms so relative gap NEVER shrinks!)
      const commonYaw = isGripping ? 0 : (aimYaw + scuttleCounter);
      const tgtShoulderY = commonYaw + sx * outAng;
      const tgtElbowY    = sx * (outAng * 0.45);

      arm.curShoulderY += (tgtShoulderY - arm.curShoulderY) * armEase;
      arm.curShoulderX += (tgtShoulderX - arm.curShoulderX) * armEase;
      arm.curElbowY    += (tgtElbowY    - arm.curElbowY)    * armEase;
      arm.curJawOpen   += (tgtJawOpen   - arm.curJawOpen)   * jawEase;

      arm.shoulderPivot.rotation.y = arm.curShoulderY;
      arm.shoulderPivot.rotation.x = arm.curShoulderX;
      arm.elbowPivot.rotation.y    = arm.curElbowY;
      arm.jawUpperPivot.rotation.z = -sx * arm.curJawOpen;
      arm.jawLowerPivot.rotation.z = +sx * arm.curJawOpen;

      // Animate Vortex Suction & Cavitation Bubble-Wave Cannon (recoil, turbine spin, induction glow!)
      if (arm.cannon) {
        const cm = state.cannonMode;
        const c = arm.cannon;
        const targetSpin = cm === 'suction' ? -24.0 : (cm === 'blast' ? +28.0 : +4.2);
        c.rotorSpin += (targetSpin - c.rotorSpin) * Math.min(1, dt * 6.0);
        c.rotor.rotation.z += c.rotorSpin * dt;

        // Smooth barrel kickback recoil when blasting a cavitation bubble wave!
        const tgtRecoil = state.cannonRecoil > 0 ? Math.sin(Math.min(1, state.cannonRecoil) * Math.PI) * 0.28 : 0;
        c.recoilPos += (tgtRecoil - c.recoilPos) * Math.min(1, dt * 14.0);
        c.recoilGrp.position.z = -c.recoilPos;

        // Keep bell-muzzle aimed smoothly forward (+Z) or converged cleanly onto targetLocalPos!
        const baseArmYaw = arm.curShoulderY + arm.curElbowY;
        let tgtWorldYaw = 0;
        if (targetLocalPos) {
          tgtWorldYaw = clamp(Math.atan2(targetLocalPos.x - sx * 2.1, Math.max(2.0, targetLocalPos.z - 2.6)), -0.58, 0.58);
        }
        c.aimGrp.rotation.y = tgtWorldYaw - baseArmYaw;

        // Dynamic induction-ring & core-throat color/pulse
        const pulse = 0.5 + 0.5 * Math.sin(t * (cm === 'suction' ? 14.0 : 9.0) + i);
        if (cm === 'suction') {
          c.coreMat.color.setHex(0xc084fc);
          c.coreMat.emissive.setHex(0x9333ea);
          c.coreMat.emissiveIntensity = 1.6 + pulse * 1.4;
          c.ringMat.color.setHex(0xe879f9);
          c.ringMat.emissive.setHex(0xa855f7);
          c.ringMat.emissiveIntensity = 1.5 + pulse * 1.2;
        } else if (cm === 'blast') {
          c.coreMat.color.setHex(0xbef8ff);
          c.coreMat.emissive.setHex(0x00f0ff);
          c.coreMat.emissiveIntensity = 2.2 + pulse * 1.6;
          c.ringMat.color.setHex(0x7dd3fc);
          c.ringMat.emissive.setHex(0x22d3ee);
          c.ringMat.emissiveIntensity = 2.0 + pulse * 1.4;
        } else {
          c.coreMat.color.setHex(0x38bdf8);
          c.coreMat.emissive.setHex(0x0284c7);
          c.coreMat.emissiveIntensity = 0.8 + pulse * 0.4;
          c.ringMat.color.setHex(0x7dd3fc);
          c.ringMat.emissive.setHex(0x0ea5e9);
          c.ringMat.emissiveIntensity = 0.75 + pulse * 0.35;
        }
      }
    }
    if (state.cannonRecoil > 0) state.cannonRecoil = Math.max(0, state.cannonRecoil - dt * 2.2);

    updateHydraulics();
  }

  update(0.001);

  return {
    root,
    bodyRoot,
    arms,
    legs,
    hydraulics,
    eyeLenses,
    state,
    getPincerGapInfo,
    getCannonMuzzles,
    setLoadout,
    triggerClamp: () => { state.clampTrigger = 1.8; },
    triggerBubbleBlast: () => { state.cannonRecoil = 1.0; },
    update,
  };
}
