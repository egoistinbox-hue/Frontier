import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { USER_BOAT_PARTS, BOAT_SCALE } from './UserBoatGeometryData.js?v=20261210f';

// CURATED NON-INTERSECTING VARIATIONS — NOW POWERED BY THE UNIFIED DUAL-SPINE HYDRO-DRIVE!
export const FRONT_VARIATIONS = [
  { id: 2,  code: 'F2',  name: 'Full Shark-Jaw (Unified Spine Drive)', desc: 'Windshield + Open 2 + Bow Walls lift as ONE solid sharp nose cone driven by twin sleek aerospace goose-neck arms from the side Hydro-Spine!' },
  { id: 4,  code: 'F4',  name: 'Twin Gullwing Window & Foredeck', desc: 'Windshield & Open 2 open UP like supercar gullwings via compact rail-mounted rotary torque hubs; bow walls fold outward cleanly.' },
  { id: 8,  code: 'F8',  name: 'Over-Roof Rollback Window & Visor', desc: 'Curved billet swing arms from the Front Rotary Hub arc Windshield & Open 2 +150° cleanly onto the cabin roof — zero clutter!' },
  { id: 9,  code: 'F9',  name: '3-Petal Lotus Jaw (Top Petal + Pontoons)', desc: 'Unified dorsal torque-arm lifts Windshield + Open 2 together while Left/Right bow faces fold flat onto the sand on flush sill hinges.' },
  { id: 10, code: 'F10', name: 'Dual-Axis Flip Prow + Flush Scissor Deck', desc: 'Twin curved billet boom arms clear the entire prow while a flush under-deck titanium scissor bridge lowers straight to sand.' }
];

export const REAR_VARIATIONS = [
  { id: 1,  code: 'R1',  name: 'Split Canopy + Unfolding Boot Ramp', desc: 'Rear Rotary Hub drives roof + canopy cleanly up via recessed billet links while the 2-stage Open Boot unfolds 180° completely flat!' },
  { id: 5,  code: 'R5',  name: 'Sliding Targa Roof + Pantograph + Boot', desc: 'Open.001 glides forward on flush titanium tracks; canopy rises flat on slim compact billet arms; 2-stage Boot unfolds flat!' },
  { id: 6,  code: 'R6',  name: 'Z-Accordion Canopy + Winch Boot Ramp', desc: 'Open.001 + Canopy fold into a tight Z-concertina while flush side-rail steel cables smoothly unfold the 2-stage Rear Boot flat!' },
  { id: 7,  code: 'R7',  name: 'Flush Scissor-Lift Boot Elevator', desc: 'Roof & canopy clear upward while the 2-stage Rear Boot unfolds dead-flat (0°) and lowers straight to ground on recessed titanium scissors!' },
  { id: 8,  code: 'R8',  name: 'Wrap-Around Side Pods + Boot Ramp', desc: 'Canopy splits into Left/Right wrap-around side pods driven by vertical rear torque-hubs while the 2-stage Boot unfolds flat!' },
  { id: 9,  code: 'R9',  name: 'Overhead-Slide Canopy + Low Boot Ramp', desc: 'Roof & canopy glide cleanly forward along the roof spine tracks as the 2-stage Rear Boot unfolds flat onto the dock!' },
  { id: 10, code: 'R10', name: 'Origami Airbrake Canopy + Boot Ramp', desc: 'Roof elevates cleanly on compact hidden columns while canopy sweeps into fighter-jet airbrakes and the 2-stage Boot unfolds flat!' }
];

function buildGeo(partData, pivot = null) {
  const srcPos = partData.positions;
  const srcNrm = partData.normals;
  const pos = new Float32Array(srcPos.length);
  const px = pivot ? pivot.x : 0, py = pivot ? pivot.y : 0, pz = pivot ? pivot.z : 0;
  for (let i = 0; i < srcPos.length; i += 3) {
    pos[i] = srcPos[i] - px;
    pos[i + 1] = srcPos[i + 1] - py;
    pos[i + 2] = srcPos[i + 2] - pz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(srcNrm.slice(), 3));
  return geo;
}

/**
 * Low-Profile Aerospace Flush Hinge Knuckle (Dark Billet Housing + Titanium Pin + Machined Bronze Bushing)
 */
function createFlushHinge(axis = 'x', scale = 1.0, mats) {
  const grp = new THREE.Group();
  const s = scale * BOAT_SCALE;
  const len = 0.34 * s;
  const rad = 0.044 * s;

  const axisGrp = new THREE.Group();
  if (axis === 'x') axisGrp.rotation.z = Math.PI * 0.5;
  if (axis === 'z') axisGrp.rotation.x = Math.PI * 0.5;
  grp.add(axisGrp);

  axisGrp.add(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, len * 1.18, 10), mats.titanium));
  const kGeo = new THREE.CylinderGeometry(rad, rad, len * 0.30, 10);
  for (const offset of [-0.30, 0.0, 0.30]) {
    const k = new THREE.Mesh(kGeo, Math.abs(offset) < 0.01 ? mats.bronze : mats.billet);
    k.position.y = offset * len;
    axisGrp.add(k);
  }
  return grp;
}

/**
 * Precision Rotary Hydraulic Torque-Drive Hub (Replaces bulky clusters of floating cylinders!)
 * Mounted flush into the Left/Right Hydro-Spine rails — houses a rotary hydraulic motor + bronze gear cap.
 */
function createRotaryDriveHub(mats) {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.10, 18), mats.billet);
  housing.rotation.z = Math.PI * 0.5;
  g.add(housing);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.115, 16), mats.titanium);
  ring.rotation.z = Math.PI * 0.5;
  g.add(ring);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 12), mats.bronze);
  cap.rotation.z = Math.PI * 0.5;
  g.add(cap);
  return g;
}

/**
 * Sleek Aerospace Articulated Billet Link / Micro-Actuator (replaces bulky yellow sticks!)
 * mode: 'billetArm' (sculpted milled gunmetal arm + bronze pins),
 *       'microHyd'  (slim dark-anodized micro-cylinder + brushed titanium rod),
 *       'cable'     (braided stainless tension cable)
 */
function createErgonomicLink(rootContainer, radius = 0.024, mode = 'billetArm', mats) {
  const grp = new THREE.Group();
  rootContainer.add(grp);

  if (mode === 'microHyd') {
    const bPiv = new THREE.Group();
    const rPiv = new THREE.Group();
    grp.add(bPiv, rPiv);

    const pinGeo = new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, radius * 2.4, 10);
    pinGeo.rotateZ(Math.PI * 0.5);
    bPiv.add(new THREE.Mesh(pinGeo, mats.bronze));
    rPiv.add(new THREE.Mesh(pinGeo, mats.bronze));

    const bGeo = new THREE.CylinderGeometry(radius, radius, 1, 10);
    bGeo.rotateX(Math.PI * 0.5); bGeo.translate(0, 0, 0.5);
    const barrel = new THREE.Mesh(bGeo, mats.billet);
    bPiv.add(barrel);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.22, radius * 1.22, 0.035, 10), mats.bronze);
    collar.rotation.x = Math.PI * 0.5;
    bPiv.add(collar);

    const rGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 1, 10);
    rGeo.rotateX(Math.PI * 0.5); rGeo.translate(0, 0, 0.5);
    const rod = new THREE.Mesh(rGeo, mats.titanium);
    rPiv.add(rod);

    return {
      group: grp,
      connect(vA, vB, visible = true) {
        grp.visible = visible;
        if (!visible) return;
        const dist = Math.max(0.10, vA.distanceTo(vB));
        const bLen = Math.max(0.08, dist * 0.54);
        const rLen = Math.max(0.08, dist * 0.62);
        const wA = vA.clone().applyMatrix4(rootContainer.matrixWorld);
        const wB = vB.clone().applyMatrix4(rootContainer.matrixWorld);
        bPiv.position.copy(vA); bPiv.lookAt(wB);
        barrel.scale.set(1, 1, bLen); collar.position.z = bLen;
        rPiv.position.copy(vB); rPiv.lookAt(wA);
        rod.scale.set(1, 1, rLen);
      }
    };
  } else {
    const piv = new THREE.Group();
    grp.add(piv);
    const isCable = mode === 'cable';
    const geo = isCable
      ? new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, 1, 8)
      : new THREE.BoxGeometry(radius * 1.5, radius * 2.2, 1);
    if (isCable) geo.rotateX(Math.PI * 0.5);
    geo.translate(0, 0, 0.5);
    const beam = new THREE.Mesh(geo, isCable ? mats.titanium : mats.billet);
    piv.add(beam);

    // Sleek recessed titanium center groove strip on billet arms!
    let inlay = null;
    if (!isCable) {
      const iGeo = new THREE.BoxGeometry(radius * 1.65, radius * 0.55, 0.78);
      iGeo.translate(0, 0, 0.5);
      inlay = new THREE.Mesh(iGeo, mats.titanium);
      piv.add(inlay);
      const pinGeo = new THREE.CylinderGeometry(radius * 1.1, radius * 1.1, radius * 2.4, 10);
      pinGeo.rotateZ(Math.PI * 0.5);
      piv.add(new THREE.Mesh(pinGeo, mats.bronze));
      const pinB = new THREE.Mesh(pinGeo, mats.bronze);
      piv.add(pinB);
      piv.userData.pinB = pinB;
    }

    return {
      group: grp,
      connect(vA, vB, visible = true) {
        grp.visible = visible;
        if (!visible) return;
        const dist = Math.max(0.08, vA.distanceTo(vB));
        const wB = vB.clone().applyMatrix4(rootContainer.matrixWorld);
        piv.position.copy(vA); piv.lookAt(wB);
        beam.scale.set(1, 1, dist);
        if (inlay) { inlay.scale.set(1, 1, dist); piv.userData.pinB.position.z = dist; }
      }
    };
  }
}

export function buildUserGoogleDriveBoat() {
  const root = new THREE.Group();
  root.name = 'UserGoogleDriveBoat_UnifiedHydroSpine';

  // --- SLEEK AEROSPACE / SUPERCAR STEALTH MATERIALS (ZERO LOUD CONSTRUCTION-YELLOW CLUTTER!) ---
  const mats = {
    hullOuter:       new THREE.MeshStandardMaterial({ color: 0x363f49, roughness: 0.42, metalness: 0.58 }),
    doorPanel:       new THREE.MeshStandardMaterial({ color: 0x45505c, roughness: 0.38, metalness: 0.60 }),
    openAccent:      new THREE.MeshStandardMaterial({ color: 0x4d5a68, roughness: 0.36, metalness: 0.64 }),
    windshieldGlass: new THREE.MeshStandardMaterial({ color: 0x15283c, roughness: 0.12, metalness: 0.86 }),
    deckSteel:       new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.70, metalness: 0.46 }),
    treadway:        new THREE.MeshStandardMaterial({ color: 0x303841, roughness: 0.78, metalness: 0.38 }),
    billet:          new THREE.MeshStandardMaterial({ color: 0x1f262e, roughness: 0.28, metalness: 0.86 }),
    titanium:        new THREE.MeshStandardMaterial({ color: 0xcbd5e0, roughness: 0.18, metalness: 0.94 }),
    bronze:          new THREE.MeshStandardMaterial({ color: 0xc9822b, roughness: 0.30, metalness: 0.78 }),
    hydroGlow:       new THREE.MeshStandardMaterial({ color: 0x62e8ff, emissive: 0x20c8ff, emissiveIntensity: 1.5 }),
    ledWhite:        new THREE.MeshStandardMaterial({ color: 0xeefcff, emissive: 0x7aeaff, emissiveIntensity: 1.7 }),
    ledRed:          new THREE.MeshStandardMaterial({ color: 0xff4038, emissive: 0xff2218, emissiveIntensity: 2.0 }),
    ledGreen:        new THREE.MeshStandardMaterial({ color: 0x46ff88, emissive: 0x1ee666, emissiveIntensity: 2.0 }),
    rollerRubber:    new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.90, metalness: 0.12 })
  };

  const S = BOAT_SCALE;
  const DECK_Y   = 0.24;
  const FRONT_Z  = 6.29 * S;   // 4.28m
  const REAR_Z   = -3.78 * S;  // -2.57m
  const LID_Z    = 5.51 * S;   // 3.75m
  const LID_Y    = 2.47 * S;   // 1.68m
  const ROOF_Z   = 3.32 * S;   // 2.26m
  const ROOF_Y   = 3.74 * S;   // 2.54m
  const CANOPY_Z = 0.27 * S;   // 0.18m
  const CANOPY_Y = 3.70 * S;   // 2.52m
  const CHINE_X  = 2.57 * S;   // 1.75m
  const CHINE_Z  = 6.42 * S;   // 4.37m

  // --- 1. STATIC MAIN HULL BODY (`Plane.022`) ---
  const hullMesh = new THREE.Mesh(buildGeo(USER_BOAT_PARTS.mainHull), mats.hullOuter);
  hullMesh.castShadow = true; hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // =========================================================================
  // 2. UNIFIED DUAL-SPINE HYDRO-DRIVE ARCHITECTURE (PORT & STARBOARD!)
  //    Replaces 18 scattered hydraulic sticks with ONE sleek billet-aluminum hydraulic spine
  //    per side housing: Central Pressure Manifold + Front Rotary Hub + Rear Rotary Hub +
  //    Integrated Hydraulic Lines powering Front, Rear, AND Under-Floor Seating Lift!
  // =========================================================================
  const hydroSpineGrp = new THREE.Group();
  hydroSpineGrp.name = 'UnifiedDualHydroSpine';
  root.add(hydroSpineGrp);

  const SPINE_X = 1.47;
  const SPINE_Y = 1.08;
  const FRONT_HUB_Z = 3.38;
  const FRONT_HUB_Y = 1.28;
  const REAR_HUB_Z  = -1.72;
  const REAR_HUB_Y  = 1.10;

  for (const side of [-1, 1]) {
    // Sleek recessed master billet rail running seamlessly along the inner gunwale wall!
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 6.20), mats.billet);
    rail.position.set(side * SPINE_X, SPINE_Y, 0.85);
    hydroSpineGrp.add(rail);

    // Twin sleek titanium hydraulic pressure lines running cleanly along the spine face
    for (const dy of [-0.035, 0.035]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 5.4, 8), mats.titanium);
      pipe.rotation.x = Math.PI * 0.5;
      pipe.position.set(side * (SPINE_X - 0.055), SPINE_Y + dy, 0.85);
      hydroSpineGrp.add(pipe);
    }

    // Central Compact Hydraulic Accumulator & Distribution Manifold Pod (mid-wall, z = 0.85)
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.62), mats.billet);
    manifold.position.set(side * SPINE_X, SPINE_Y + 0.02, 0.85);
    hydroSpineGrp.add(manifold);
    const gaugeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.42), mats.hydroGlow);
    gaugeStrip.position.set(side * (SPINE_X - 0.068), SPINE_Y + 0.06, 0.85);
    hydroSpineGrp.add(gaugeStrip);

    // Downward feed line from central manifold into the under-floor Hydraulic Seating Lift!
    const downFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8), mats.titanium);
    downFeed.position.set(side * (SPINE_X - 0.04), SPINE_Y - 0.42, 0.85);
    hydroSpineGrp.add(downFeed);

    // FRONT PRECISION ROTARY TORQUE-DRIVE HUB (drives Windshield + Open 2 + Bow Doors!)
    const fHub = createRotaryDriveHub(mats);
    fHub.position.set(side * SPINE_X, FRONT_HUB_Y, FRONT_HUB_Z);
    hydroSpineGrp.add(fHub);

    // REAR PRECISION ROTARY TORQUE-DRIVE HUB (drives Roof + Canopy + Unfolding Boot Ramp!)
    const rHub = createRotaryDriveHub(mats);
    rHub.position.set(side * SPINE_X, REAR_HUB_Y, REAR_HUB_Z);
    hydroSpineGrp.add(rHub);
  }

  // --- 3. FLUSH UNDER-FLOOR ADAPTIVE HYDRAULIC SEATING LIFT (ZERO CLUTTER!) ---
  const subFloor = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.08, 6.86), mats.deckSteel);
  subFloor.position.set(0, DECK_Y - 0.10, (FRONT_Z + REAR_Z) * 0.5);
  subFloor.receiveShadow = true;
  root.add(subFloor);

  const seatLiftPlatform = new THREE.Group();
  seatLiftPlatform.name = 'FlushHydraulicSeatingPlatform';
  seatLiftPlatform.position.set(0, DECK_Y, 0.95);
  root.add(seatLiftPlatform);

  const liftDeckPlate = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.07, 6.40), mats.deckSteel);
  liftDeckPlate.position.set(0, -0.035, 0);
  liftDeckPlate.receiveShadow = true; liftDeckPlate.castShadow = true;
  seatLiftPlatform.add(liftDeckPlate);

  for (const side of [-1, 1]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 6.30), mats.treadway);
    tread.position.set(side * 0.86, 0.01, 0); tread.receiveShadow = true;
    seatLiftPlatform.add(tread);

    // Sleek dark billet platform edge trim with thin subtle cyan hydraulic status edge line!
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.075, 6.36), mats.billet);
    trim.position.set(side * 1.35, 0.01, 0);
    seatLiftPlatform.add(trim);
    const edgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 5.80), mats.hydroGlow);
    edgeGlow.position.set(side * 1.385, 0.015, 0);
    seatLiftPlatform.add(edgeGlow);
  }

  const liftRearRamp = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.045, 0.72), mats.billet);
  liftRearRamp.position.set(0, -0.03, -3.50); seatLiftPlatform.add(liftRearRamp);
  const liftFrontRamp = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.045, 0.72), mats.billet);
  liftFrontRamp.position.set(0, -0.03, 3.50); seatLiftPlatform.add(liftFrontRamp);

  // Recessed PTO Drive Rollers
  const ptoRollers = [];
  for (const rz of [-1.65, -1.28, 0.95, 1.32]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.30, 14), mats.rollerRubber);
    r.rotation.z = Math.PI * 0.5; r.position.set(0, -0.02, rz);
    seatLiftPlatform.add(r); ptoRollers.push(r);
  }

  // Sleek Under-Treadway Nested Titanium Scissor Equalizers (100% hidden beneath platform when lowered!)
  const underLiftLinks = [
    createErgonomicLink(root, 0.022, 'billetArm', mats),
    createErgonomicLink(root, 0.022, 'billetArm', mats),
    createErgonomicLink(root, 0.022, 'billetArm', mats),
    createErgonomicLink(root, 0.022, 'billetArm', mats),
    createErgonomicLink(root, 0.026, 'microHyd',  mats),
    createErgonomicLink(root, 0.026, 'microHyd',  mats)
  ];

  // Properly tucked ceiling LED strips
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 1.85), mats.ledWhite);
    strip.position.set(side * 0.90, ROOF_Y - 0.14, 1.18); root.add(strip);
  }
  const bayLight = new THREE.PointLight(0xd8f4ff, 3.2, 12);
  bayLight.position.set(0, ROOF_Y - 0.35, 1.0); root.add(bayLight);

  // Twin Recessed Stern Waterjets
  const waterjets = [];
  for (const sx of [-1.22, 1.22]) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.45, 14), mats.billet);
    sh.rotation.x = Math.PI * 0.5; sh.position.set(sx, 0.14, REAR_Z + 0.18); root.add(sh);
    const imp = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.04), mats.titanium);
    imp.position.set(sx, 0.14, REAR_Z - 0.02); root.add(imp); waterjets.push(imp);
  }

  // Navigation Beacons
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.24), mats.ledRed);
  pL.position.set(-1.90, LID_Y + 0.02, 3.05); root.add(pL);
  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.24), mats.ledGreen);
  sL.position.set( 1.90, LID_Y + 0.02, 3.05); root.add(sL);

  // =========================================================================
  // 4. MOVABLE `Boat.blend` PANELS
  // =========================================================================
  function makeMovablePiece(partKey, material) {
    const pivot = new THREE.Group();
    const offsetGrp = new THREE.Group();
    const mesh = new THREE.Mesh(buildGeo(USER_BOAT_PARTS[partKey]), material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    offsetGrp.add(mesh); pivot.add(offsetGrp); root.add(pivot);
    return {
      pivot, offsetGrp, mesh,
      setPivot(px, py, pz) {
        pivot.position.set(px, py, pz);
        offsetGrp.position.set(-px, -py, -pz);
        pivot.rotation.set(0, 0, 0);
      },
      mapPoint(x, y, z, out = new THREE.Vector3()) {
        out.set(x - pivot.position.x, y - pivot.position.y, z - pivot.position.z);
        out.applyEuler(pivot.rotation).add(pivot.position);
        return out;
      }
    };
  }

  const windshieldL = makeMovablePiece('windshieldLeft',  mats.windshieldGlass);
  const windshieldR = makeMovablePiece('windshieldRight', mats.windshieldGlass);
  const frontLidL   = makeMovablePiece('frontLidLeft',    mats.openAccent);
  const frontLidR   = makeMovablePiece('frontLidRight',   mats.openAccent);
  const bowDoorL    = makeMovablePiece('bowDoorLeft',     mats.doorPanel);
  const bowDoorR    = makeMovablePiece('bowDoorRight',    mats.doorPanel);
  const bowRampHull = makeMovablePiece('bowRamp',         mats.doorPanel);

  const roofL       = makeMovablePiece('roofHatchLeft',   mats.openAccent);
  const roofR       = makeMovablePiece('roofHatchRight',  mats.openAccent);
  const canopyL     = makeMovablePiece('rearCanopyLeft',  mats.openAccent);
  const canopyR     = makeMovablePiece('rearCanopyRight', mats.openAccent);

  // --- 2-STAGE UNFOLDING REAR BOOT RAMP (`Open` Wall + Deck split along exact 90° crease!) ---
  const rearBootPivot = new THREE.Group();
  rearBootPivot.name = 'RearBootWallRampPivot';
  rearBootPivot.position.set(0, DECK_Y, REAR_Z);
  root.add(rearBootPivot);

  const rearBootWallMesh = new THREE.Mesh(
    buildGeo(USER_BOAT_PARTS.rearBootWall, new THREE.Vector3(0, DECK_Y, REAR_Z)), mats.doorPanel
  );
  rearBootWallMesh.castShadow = true; rearBootWallMesh.receiveShadow = true;
  rearBootPivot.add(rearBootWallMesh);

  const wallTread = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.78, 0.045), mats.treadway);
  wallTread.position.set(0, 0.38, 0.02); wallTread.receiveShadow = true;
  rearBootPivot.add(wallTread);
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.065), mats.billet);
    c.position.set(side * 1.32, 0.38, 0.035); rearBootPivot.add(c);
  }

  const CREASE_Y = 0.97;
  const CREASE_Z = -2.68;
  const rearBootDeckPivot = new THREE.Group();
  rearBootDeckPivot.name = 'RearBootDeckUnfoldPivot';
  rearBootDeckPivot.position.set(0, CREASE_Y - DECK_Y, CREASE_Z - REAR_Z);
  rearBootPivot.add(rearBootDeckPivot);

  const rearBootDeckMesh = new THREE.Mesh(
    buildGeo(USER_BOAT_PARTS.rearBootDeck, new THREE.Vector3(0, CREASE_Y, CREASE_Z)), mats.doorPanel
  );
  rearBootDeckMesh.castShadow = true; rearBootDeckMesh.receiveShadow = true;
  rearBootDeckPivot.add(rearBootDeckMesh);

  // 4 Flush Aerospace Crease Hinges linking Wall <-> Deck
  for (const hx of [-1.25, -0.45, 0.45, 1.25]) {
    const ch = createFlushHinge('x', 0.95, mats);
    ch.position.set(hx, 0, 0); rearBootDeckPivot.add(ch);
  }

  const deckTread = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.045, 1.54), mats.treadway);
  deckTread.position.set(0, -0.02, 0.78); deckTread.receiveShadow = true;
  rearBootDeckPivot.add(deckTread);
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 1.54), mats.billet);
    c.position.set(side * 1.32, -0.035, 0.78); rearBootDeckPivot.add(c);
  }

  // Front Deployable Ramp / Scissor Deck
  const frontBridgePivot = new THREE.Group();
  frontBridgePivot.position.set(0, DECK_Y, FRONT_Z);
  root.add(frontBridgePivot);
  const frontDeckPlate = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.07, 2.55), mats.treadway);
  frontDeckPlate.position.set(0, -0.03, 1.28); frontDeckPlate.receiveShadow = true;
  frontBridgePivot.add(frontDeckPlate);
  for (const side of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 2.55), mats.billet);
    r.position.set(side * 1.35, 0.025, 1.28); frontBridgePivot.add(r);
  }
  const frontTeleGrp = new THREE.Group();
  frontBridgePivot.add(frontTeleGrp);
  const frontTelePlate = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.045, 1.45), mats.billet);
  frontTelePlate.position.set(0, -0.015, 0.72); frontTelePlate.receiveShadow = true;
  frontTeleGrp.add(frontTelePlate);

  // Sleek Recessed Roof Slide Tracks (for R5, R9)
  const rearSlideRails = new THREE.Group();
  root.add(rearSlideRails);
  for (const side of [-1, 1]) {
    const rr = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 3.1), mats.titanium);
    rr.position.set(side * 1.06, ROOF_Y + 0.03, ROOF_Z - 0.15);
    rearSlideRails.add(rr);
  }

  // Flush Hinge Pools
  const frontHingeGrp = new THREE.Group();
  const rearHingeGrp  = new THREE.Group();
  root.add(frontHingeGrp, rearHingeGrp);

  function rebuildFrontHinges(variant) {
    while (frontHingeGrp.children.length) frontHingeGrp.remove(frontHingeGrp.children[0]);
    if (variant !== 10) {
      for (const hx of [-1.05, -0.35, 0.35, 1.05]) {
        const h = createFlushHinge('x', 1.0, mats); h.position.set(hx, DECK_Y, FRONT_Z); frontHingeGrp.add(h);
      }
    }
    if ([2, 8, 9].includes(variant)) {
      for (const hx of [-0.95, 0, 0.95]) {
        const hw = createFlushHinge('x', 0.92, mats); hw.position.set(hx, ROOF_Y, ROOF_Z); frontHingeGrp.add(hw);
      }
    }
    if (variant === 8) {
      for (const side of [-1, 1]) {
        for (const hy of [0.65, 1.45]) {
          const h = createFlushHinge('y', 1.0, mats); h.position.set(side * CHINE_X, hy, CHINE_Z); frontHingeGrp.add(h);
        }
      }
    }
    if (variant === 4) {
      for (const side of [-1, 1]) {
        for (const hz of [ROOF_Z + 0.45, LID_Z + 0.65, LID_Z + 1.85]) {
          const h = createFlushHinge('z', 0.95, mats);
          h.position.set(side * 1.65, hz < LID_Z ? ROOF_Y - 0.15 : LID_Y, hz); frontHingeGrp.add(h);
        }
      }
    }
    if (variant === 9) {
      for (const side of [-1, 1]) {
        for (const hz of [FRONT_Z + 0.35, FRONT_Z + 1.45]) {
          const h = createFlushHinge('z', 1.0, mats); h.position.set(side * 1.58, DECK_Y + 0.05, hz); frontHingeGrp.add(h);
        }
      }
    }
  }

  function rebuildRearHinges(variant) {
    while (rearHingeGrp.children.length) rearHingeGrp.remove(rearHingeGrp.children[0]);
    for (const hx of [-1.05, -0.35, 0.35, 1.05]) {
      const h = createFlushHinge('x', 1.05, mats); h.position.set(hx, DECK_Y, REAR_Z); rearHingeGrp.add(h);
    }
    if ([1, 6, 7, 8].includes(variant)) {
      for (const hx of [-0.78, 0, 0.78]) {
        const h = createFlushHinge('x', 0.85, mats); h.position.set(hx, ROOF_Y, ROOF_Z); rearHingeGrp.add(h);
      }
    }
    if ([1, 6, 7].includes(variant)) {
      for (const hx of [-0.85, 0.85]) {
        const h = createFlushHinge('x', 0.88, mats); h.position.set(hx, CANOPY_Y, CANOPY_Z); rearHingeGrp.add(h);
      }
    }
    if (variant === 8) {
      for (const side of [-1, 1]) {
        for (const hy of [1.35, 2.25]) {
          const h = createFlushHinge('y', 1.0, mats); h.position.set(side * 1.84, hy, CANOPY_Z - 0.10); rearHingeGrp.add(h);
        }
      }
    }
    rearSlideRails.visible = (variant === 5 || variant === 9);
  }

  // --- ULTRA-CLEAN ERGONOMIC LINK POOLS (ORIGINATING DIRECTLY FROM THE FRONT & REAR ROTARY HUBS!) ---
  const frontLinks = {
    hubArmL:  createErgonomicLink(root, 0.025, 'billetArm', mats),
    hubArmR:  createErgonomicLink(root, 0.025, 'billetArm', mats),
    subHydL:  createErgonomicLink(root, 0.024, 'microHyd',  mats),
    subHydR:  createErgonomicLink(root, 0.024, 'microHyd',  mats),
    bar2L:    createErgonomicLink(root, 0.022, 'billetArm', mats),
    bar2R:    createErgonomicLink(root, 0.022, 'billetArm', mats)
  };
  const rearLinks = {
    hubArmL:  createErgonomicLink(root, 0.024, 'billetArm', mats),
    hubArmR:  createErgonomicLink(root, 0.024, 'billetArm', mats),
    bootLinkL:createErgonomicLink(root, 0.024, 'microHyd',  mats),
    bootLinkR:createErgonomicLink(root, 0.024, 'microHyd',  mats),
    bar2L:    createErgonomicLink(root, 0.022, 'billetArm', mats),
    bar2R:    createErgonomicLink(root, 0.022, 'billetArm', mats),
    cableL:   createErgonomicLink(root, 0.018, 'cable',     mats),
    cableR:   createErgonomicLink(root, 0.018, 'cable',     mats)
  };

  let curFrontVariant = 2;
  let curRearVariant  = 1;
  rebuildFrontHinges(curFrontVariant);
  rebuildRearHinges(curRearVariant);

  const hideAll = (pool) => { for (const k of Object.keys(pool)) pool[k].group.visible = false; };
  const mapBootPt = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyEuler(rearBootPivot.rotation).add(rearBootPivot.position);

  // =========================================================================
  // 5. UNIFIED SYNCHRONIZED KINEMATICS ENGINE
  // =========================================================================
  function updateMechanisms(rearOpen, frontOpen, frontVariant = 2, rearVariant = 1, seatLiftMeters = 0, engineRpm = 0, dt = 1 / 60) {
    if (frontVariant !== curFrontVariant) { curFrontVariant = frontVariant; rebuildFrontHinges(frontVariant); }
    if (rearVariant  !== curRearVariant)  { curRearVariant  = rearVariant;  rebuildRearHinges(rearVariant);  }

    const r = THREE.MathUtils.clamp(rearOpen, 0, 1);
    const f = THREE.MathUtils.clamp(frontOpen, 0, 1);
    const lift = THREE.MathUtils.clamp(seatLiftMeters, 0, 0.75);
    const ss = (x) => THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(x, 0, 1), 0, 1);

    root.updateMatrixWorld(true);
    hideAll(frontLinks);
    hideAll(rearLinks);

    // --- UPDATE FLUSH UNDER-FLOOR SEATING LIFT (HIDDEN UNDER TREADWAYS — ZERO CABIN CLUTTER!) ---
    seatLiftPlatform.position.y = DECK_Y + lift;
    const rampPitch = Math.atan2(lift, 0.72);
    liftRearRamp.rotation.x  = -rampPitch;
    liftRearRamp.position.y  = -0.03 - lift * 0.48;
    liftFrontRamp.rotation.x =  rampPitch;
    liftFrontRamp.position.y = -0.03 - lift * 0.48;

    const showLift = lift > 0.015;
    // Recessed titanium scissors & twin compact micro-pistons strictly under the left/right wheel tracks (x = ±0.92)!
    underLiftLinks[0].connect(new THREE.Vector3(-0.92, DECK_Y - 0.06, -0.35), new THREE.Vector3(-0.92, DECK_Y + lift - 0.04, 2.25), showLift);
    underLiftLinks[1].connect(new THREE.Vector3(-0.92, DECK_Y - 0.06,  2.25), new THREE.Vector3(-0.92, DECK_Y + lift - 0.04, -0.35), showLift);
    underLiftLinks[2].connect(new THREE.Vector3( 0.92, DECK_Y - 0.06, -0.35), new THREE.Vector3( 0.92, DECK_Y + lift - 0.04, 2.25), showLift);
    underLiftLinks[3].connect(new THREE.Vector3( 0.92, DECK_Y - 0.06,  2.25), new THREE.Vector3( 0.92, DECK_Y + lift - 0.04, -0.35), showLift);
    underLiftLinks[4].connect(new THREE.Vector3(-0.92, DECK_Y - 0.06,  0.95), new THREE.Vector3(-0.92, DECK_Y + lift - 0.04, 0.95), showLift);
    underLiftLinks[5].connect(new THREE.Vector3( 0.92, DECK_Y - 0.06,  0.95), new THREE.Vector3( 0.92, DECK_Y + lift - 0.04, 0.95), showLift);

    // =======================================================================
    // FRONT MECHANISM — ALL LINKS ORIGINATE CLEANLY FROM THE FRONT ROTARY HUBS!
    // =======================================================================
    const fHubL = new THREE.Vector3(-SPINE_X, FRONT_HUB_Y, FRONT_HUB_Z);
    const fHubR = new THREE.Vector3( SPINE_X, FRONT_HUB_Y, FRONT_HUB_Z);

    const fRampT = ss((f - 0.50) / 0.50);
    bowRampHull.setPivot(0, DECK_Y, FRONT_Z);
    bowRampHull.pivot.rotation.x = fRampT * 0.08;
    frontBridgePivot.position.set(0, DECK_Y, FRONT_Z);
    frontBridgePivot.rotation.set(fRampT * 0.072, 0, 0);
    frontTeleGrp.position.set(0, 0, 0.50 + fRampT * 1.95);

    if (frontVariant === 2) {
      // F2: Full Shark-Jaw — Driven cleanly by ONE sleek billet arm per side from the Front Rotary Hub!
      const tJaw = ss(f / 0.65);
      for (const p of [windshieldL, windshieldR, frontLidL, frontLidR, bowDoorL, bowDoorR]) {
        p.setPivot(0, ROOF_Y, ROOF_Z); p.pivot.rotation.x = -tJaw * 1.28;
      }
      frontLinks.hubArmL.connect(fHubL, windshieldL.mapPoint(-1.46, 1.82, LID_Z - 0.15));
      frontLinks.hubArmR.connect(fHubR, windshieldR.mapPoint( 1.46, 1.82, LID_Z - 0.15));
      frontLinks.subHydL.connect(new THREE.Vector3(-SPINE_X, 0.85, FRONT_HUB_Z + 0.35), bowRampHull.mapPoint(-1.35, DECK_Y + 0.04, FRONT_Z + 1.15));
      frontLinks.subHydR.connect(new THREE.Vector3( SPINE_X, 0.85, FRONT_HUB_Z + 0.35), bowRampHull.mapPoint( 1.35, DECK_Y + 0.04, FRONT_Z + 1.15));

    } else if (frontVariant === 4) {
      // F4: Twin Gullwing Window & Foredeck — Driven cleanly from Front Rotary Hubs!
      const tWing = ss(f / 0.50);
      const tSide = ss((f - 0.25) / 0.50);
      windshieldL.setPivot(-1.55, ROOF_Y - 0.2, ROOF_Z + 0.6); windshieldR.setPivot(1.55, ROOF_Y - 0.2, ROOF_Z + 0.6);
      windshieldL.pivot.rotation.z =  tWing * 1.52; windshieldR.pivot.rotation.z = -tWing * 1.52;
      frontLidL.setPivot(-1.68, LID_Y, LID_Z + 1.2); frontLidR.setPivot(1.68, LID_Y, LID_Z + 1.2);
      frontLidL.pivot.rotation.z =  tWing * 1.44; frontLidR.pivot.rotation.z = -tWing * 1.44;
      bowDoorL.setPivot(-1.62, DECK_Y + 0.05, CHINE_Z); bowDoorR.setPivot(1.62, DECK_Y + 0.05, CHINE_Z);
      bowDoorL.pivot.rotation.z =  tSide * 1.50; bowDoorR.pivot.rotation.z = -tSide * 1.50;

      frontLinks.hubArmL.connect(fHubL, windshieldL.mapPoint(-0.88, 2.08, ROOF_Z + 0.85));
      frontLinks.hubArmR.connect(fHubR, windshieldR.mapPoint( 0.88, 2.08, ROOF_Z + 0.85));
      frontLinks.subHydL.connect(fHubL, frontLidL.mapPoint(-1.05, LID_Y - 0.04, LID_Z + 0.85));
      frontLinks.subHydR.connect(fHubR, frontLidR.mapPoint( 1.05, LID_Y - 0.04, LID_Z + 0.85));

    } else if (frontVariant === 8) {
      // F8: Over-Roof Rollback — Twin clean billet swing arms from Front Rotary Hub + slim door link!
      const tRoll = ss(f / 0.55);
      const tDoors = ss((f - 0.25) / 0.48);
      windshieldL.setPivot(0, ROOF_Y + 0.06, ROOF_Z); windshieldR.setPivot(0, ROOF_Y + 0.06, ROOF_Z);
      windshieldL.pivot.rotation.x = -tRoll * 2.45; windshieldR.pivot.rotation.x = -tRoll * 2.45;
      frontLidL.setPivot(0, ROOF_Y + 0.30, LID_Z - 0.65); frontLidR.setPivot(0, ROOF_Y + 0.30, LID_Z - 0.65);
      frontLidL.pivot.rotation.x = -tRoll * 2.55; frontLidR.pivot.rotation.x = -tRoll * 2.55;
      bowDoorL.setPivot(-CHINE_X, 1.05, CHINE_Z); bowDoorR.setPivot(CHINE_X, 1.05, CHINE_Z);
      bowDoorL.pivot.rotation.y = -tDoors * 1.66; bowDoorR.pivot.rotation.y = tDoors * 1.66;

      frontLinks.hubArmL.connect(new THREE.Vector3(-SPINE_X, ROOF_Y + 0.22, LID_Z - 0.65), frontLidL.mapPoint(-1.48, LID_Y, LID_Z + 0.95));
      frontLinks.hubArmR.connect(new THREE.Vector3( SPINE_X, ROOF_Y + 0.22, LID_Z - 0.65), frontLidR.mapPoint( 1.48, LID_Y, LID_Z + 0.95));
      frontLinks.subHydL.connect(fHubL, bowDoorL.mapPoint(-1.45, 1.05, CHINE_Z + 1.05));
      frontLinks.subHydR.connect(fHubR, bowDoorR.mapPoint( 1.45, 1.05, CHINE_Z + 1.05));

    } else if (frontVariant === 9) {
      // F9: 3-Petal Lotus Jaw — Unified dorsal torque-arm + fold-down sand pontoons!
      const tLid = ss(f / 0.44);
      const tPetal = ss((f - 0.22) / 0.54);
      for (const p of [windshieldL, windshieldR, frontLidL, frontLidR]) {
        p.setPivot(0, ROOF_Y, ROOF_Z); p.pivot.rotation.x = -tLid * 1.36;
      }
      bowDoorL.setPivot(-1.58, DECK_Y + 0.05, FRONT_Z + 0.8); bowDoorR.setPivot(1.58, DECK_Y + 0.05, FRONT_Z + 0.8);
      bowDoorL.pivot.rotation.z =  tPetal * 1.50; bowDoorR.pivot.rotation.z = -tPetal * 1.50;

      frontLinks.hubArmL.connect(fHubL, windshieldL.mapPoint(-1.42, 1.88, LID_Z - 0.15));
      frontLinks.hubArmR.connect(fHubR, windshieldR.mapPoint( 1.42, 1.88, LID_Z - 0.15));
      frontLinks.subHydL.connect(fHubL, bowDoorL.mapPoint(-1.48, 1.18, FRONT_Z + 1.05));
      frontLinks.subHydR.connect(fHubR, bowDoorR.mapPoint( 1.48, 1.18, FRONT_Z + 1.05));

    } else if (frontVariant === 10) {
      // F10: Dual-Axis Crane-Flip Prow + Flush Titanium Scissor Bridge!
      const tFlip = ss(f / 0.56);
      const tLift = ss((f - 0.45) / 0.55);
      for (const p of [windshieldL, windshieldR, frontLidL, frontLidR, bowDoorL, bowDoorR]) {
        p.setPivot(0, ROOF_Y + 0.10, ROOF_Z - 0.25);
        p.pivot.rotation.x = -tFlip * 1.52;
        p.pivot.position.y = ROOF_Y + 0.10 + tFlip * 0.55;
      }
      const dropY = tLift * (DECK_Y - 0.04);
      bowRampHull.setPivot(0, DECK_Y, FRONT_Z);
      bowRampHull.pivot.position.y = DECK_Y - dropY;
      frontBridgePivot.position.set(0, DECK_Y - dropY, FRONT_Z);
      frontBridgePivot.rotation.set(0, 0, 0);
      frontTeleGrp.position.set(0, 0, 0.55 + tLift * 1.45);

      frontLinks.hubArmL.connect(fHubL, windshieldL.mapPoint(-1.46, 1.82, LID_Z - 0.10));
      frontLinks.hubArmR.connect(fHubR, windshieldR.mapPoint( 1.46, 1.82, LID_Z - 0.10));
      frontLinks.bar2L.connect(new THREE.Vector3(-1.22, 0.04, FRONT_Z + 0.25), new THREE.Vector3(-1.22, DECK_Y - dropY, FRONT_Z + 2.10));
      frontLinks.bar2R.connect(new THREE.Vector3( 1.22, 0.04, FRONT_Z + 0.25), new THREE.Vector3( 1.22, DECK_Y - dropY, FRONT_Z + 2.10));
    }

    // =======================================================================
    // REAR MECHANISM — ALL LINKS ORIGINATE CLEANLY FROM THE REAR ROTARY HUBS!
    // =======================================================================
    const rHubL = new THREE.Vector3(-SPINE_X, REAR_HUB_Y, REAR_HUB_Z);
    const rHubR = new THREE.Vector3( SPINE_X, REAR_HUB_Y, REAR_HUB_Z);

    const rBootT   = ss((r - 0.18) / 0.82);
    const rUnfoldT = ss((r - 0.30) / 0.70);
    rearBootPivot.position.set(0, DECK_Y, REAR_Z);
    rearBootPivot.rotation.set(-rBootT * 1.64, 0, 0);
    rearBootDeckPivot.rotation.set(-rUnfoldT * 1.56, 0, 0);

    if (rearVariant === 1) {
      const tCan = ss(r / 0.55);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.rotation.x = -tCan * 0.96; roofR.pivot.rotation.x = -tCan * 0.96;
      canopyL.setPivot(0, CANOPY_Y, CANOPY_Z); canopyR.setPivot(0, CANOPY_Y, CANOPY_Z);
      canopyL.pivot.rotation.x = tCan * 1.38; canopyR.pivot.rotation.x = tCan * 1.38;

      // JUST ONE sleek billet arm for canopy + ONE flush sill actuator for boot ramp per side!
      rearLinks.hubArmL.connect(rHubL, canopyL.mapPoint(-1.46, CANOPY_Y - 0.72, CANOPY_Z - 0.72));
      rearLinks.hubArmR.connect(rHubR, canopyR.mapPoint( 1.46, CANOPY_Y - 0.72, CANOPY_Z - 0.72));
      rearLinks.bootLinkL.connect(rHubL, mapBootPt(-1.42, 0.62, 0.04));
      rearLinks.bootLinkR.connect(rHubR, mapBootPt( 1.42, 0.62, 0.04));

    } else if (rearVariant === 5) {
      const tSlide = ss(r / 0.50);
      const tPanto = ss(r / 0.58);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.position.set(0, ROOF_Y + 0.06, ROOF_Z + tSlide * 1.95);
      roofR.pivot.position.set(0, ROOF_Y + 0.06, ROOF_Z + tSlide * 1.95);
      const dy = Math.sin(tPanto * 1.22) * 1.45;
      const dz = (1 - Math.cos(tPanto * 1.22)) * 0.85;
      canopyL.setPivot(0, CANOPY_Y, CANOPY_Z); canopyR.setPivot(0, CANOPY_Y, CANOPY_Z);
      canopyL.pivot.position.set(0, CANOPY_Y + dy, CANOPY_Z + dz);
      canopyR.pivot.position.set(0, CANOPY_Y + dy, CANOPY_Z + dz);

      rearLinks.hubArmL.connect(new THREE.Vector3(-SPINE_X, 1.42, CANOPY_Z + 0.25), canopyL.mapPoint(-1.46, CANOPY_Y - 0.45, CANOPY_Z - 0.15));
      rearLinks.hubArmR.connect(new THREE.Vector3( SPINE_X, 1.42, CANOPY_Z + 0.25), canopyR.mapPoint( 1.46, CANOPY_Y - 0.45, CANOPY_Z - 0.15));
      rearLinks.bar2L.connect(new THREE.Vector3(-SPINE_X, 1.42, CANOPY_Z - 0.45), canopyL.mapPoint(-1.46, CANOPY_Y - 0.45, CANOPY_Z - 0.85));
      rearLinks.bar2R.connect(new THREE.Vector3( SPINE_X, 1.42, CANOPY_Z - 0.45), canopyR.mapPoint( 1.46, CANOPY_Y - 0.45, CANOPY_Z - 0.85));
      rearLinks.bootLinkL.connect(rHubL, mapBootPt(-1.42, 0.62, 0.04));
      rearLinks.bootLinkR.connect(rHubR, mapBootPt( 1.42, 0.62, 0.04));

    } else if (rearVariant === 6) {
      const tFold = ss(r / 0.55);
      const rLen = ROOF_Z - CANOPY_Z;
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.rotation.x = -tFold * 1.15; roofR.pivot.rotation.x = -tFold * 1.15;
      const sy = ROOF_Y + Math.sin(tFold * 1.15) * rLen;
      const sz = ROOF_Z - Math.cos(tFold * 1.15) * rLen;
      canopyL.setPivot(0, CANOPY_Y, CANOPY_Z); canopyR.setPivot(0, CANOPY_Y, CANOPY_Z);
      canopyL.pivot.position.set(0, sy, sz); canopyR.pivot.position.set(0, sy, sz);
      canopyL.pivot.rotation.x = tFold * 1.05; canopyR.pivot.rotation.x = tFold * 1.05;

      rearLinks.hubArmL.connect(rHubL, canopyL.mapPoint(-1.42, CANOPY_Y - 0.55, CANOPY_Z - 0.45));
      rearLinks.hubArmR.connect(rHubR, canopyR.mapPoint( 1.42, CANOPY_Y - 0.55, CANOPY_Z - 0.45));
      rearLinks.cableL.connect(new THREE.Vector3(-SPINE_X, 1.85, REAR_HUB_Z), mapBootPt(-1.38, 0.72, 0.04));
      rearLinks.cableR.connect(new THREE.Vector3( SPINE_X, 1.85, REAR_HUB_Z), mapBootPt( 1.38, 0.72, 0.04));

    } else if (rearVariant === 7) {
      const tCan = ss(r / 0.45);
      const tFlat = ss((r - 0.22) / 0.40);
      const tDrop = ss((r - 0.58) / 0.42);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.rotation.x = -tCan * 1.02; roofR.pivot.rotation.x = -tCan * 1.02;
      canopyL.setPivot(0, CANOPY_Y, CANOPY_Z); canopyR.setPivot(0, CANOPY_Y, CANOPY_Z);
      canopyL.pivot.rotation.x = tCan * 1.48; canopyR.pivot.rotation.x = tCan * 1.48;

      const dropY = tDrop * (DECK_Y - 0.04);
      rearBootPivot.position.set(0, DECK_Y - dropY, REAR_Z);
      rearBootPivot.rotation.set(-tFlat * (Math.PI * 0.5), 0, 0);
      rearBootDeckPivot.rotation.set(-tFlat * (Math.PI * 0.5), 0, 0);

      rearLinks.hubArmL.connect(rHubL, canopyL.mapPoint(-1.46, CANOPY_Y - 0.72, CANOPY_Z - 0.72));
      rearLinks.hubArmR.connect(rHubR, canopyR.mapPoint( 1.46, CANOPY_Y - 0.72, CANOPY_Z - 0.72));
      rearLinks.bar2L.connect(new THREE.Vector3(-1.22, 0.04, REAR_Z - 0.25), new THREE.Vector3(-1.22, DECK_Y - dropY, REAR_Z - 2.15));
      rearLinks.bar2R.connect(new THREE.Vector3( 1.22, 0.04, REAR_Z - 0.25), new THREE.Vector3( 1.22, DECK_Y - dropY, REAR_Z - 2.15));

    } else if (rearVariant === 8) {
      const tPop = ss(r / 0.42);
      const tPod = ss((r - 0.14) / 0.62);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.rotation.x = -tPop * 0.92; roofR.pivot.rotation.x = -tPop * 0.92;
      canopyL.setPivot(-1.84, 1.65, CANOPY_Z - 0.10); canopyL.pivot.rotation.y =  tPod * 1.72;
      canopyR.setPivot( 1.84, 1.65, CANOPY_Z - 0.10); canopyR.pivot.rotation.y = -tPod * 1.72;

      rearLinks.hubArmL.connect(rHubL, canopyL.mapPoint(-1.42, 1.68, CANOPY_Z - 0.55));
      rearLinks.hubArmR.connect(rHubR, canopyR.mapPoint( 1.42, 1.68, CANOPY_Z - 0.55));
      rearLinks.bootLinkL.connect(rHubL, mapBootPt(-1.42, 0.62, 0.04));
      rearLinks.bootLinkR.connect(rHubR, mapBootPt( 1.42, 0.62, 0.04));

    } else if (rearVariant === 9) {
      const tSlide = ss(r / 0.50);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.position.set(0, ROOF_Y + 0.08, ROOF_Z + tSlide * 2.05);
      roofR.pivot.position.set(0, ROOF_Y + 0.08, ROOF_Z + tSlide * 2.05);
      canopyL.setPivot(0, CANOPY_Y, CANOPY_Z); canopyR.setPivot(0, CANOPY_Y, CANOPY_Z);
      canopyL.pivot.position.set(0, CANOPY_Y + tSlide * 0.45, CANOPY_Z + tSlide * 1.95);
      canopyR.pivot.position.set(0, CANOPY_Y + tSlide * 0.45, CANOPY_Z + tSlide * 1.95);
      canopyL.pivot.rotation.x = tSlide * 0.62; canopyR.pivot.rotation.x = tSlide * 0.62;

      rearLinks.bootLinkL.connect(rHubL, mapBootPt(-1.42, 0.62, 0.04));
      rearLinks.bootLinkR.connect(rHubR, mapBootPt( 1.42, 0.62, 0.04));

    } else if (rearVariant === 10) {
      const tRise = ss(r / 0.50);
      const tWing = ss((r - 0.12) / 0.55);
      roofL.setPivot(0, ROOF_Y, ROOF_Z); roofR.setPivot(0, ROOF_Y, ROOF_Z);
      roofL.pivot.position.set(0, ROOF_Y + tRise * 1.15, ROOF_Z);
      roofR.pivot.position.set(0, ROOF_Y + tRise * 1.15, ROOF_Z);
      canopyL.setPivot(-1.45, CANOPY_Y - 0.15, CANOPY_Z); canopyR.setPivot(1.45, CANOPY_Y - 0.15, CANOPY_Z);
      canopyL.pivot.rotation.set(tWing * 0.95, tWing * 0.58, tWing * 0.65);
      canopyR.pivot.rotation.set(tWing * 0.95, -tWing * 0.58, -tWing * 0.65);

      rearLinks.hubArmL.connect(rHubL, canopyL.mapPoint(-1.32, CANOPY_Y - 0.55, CANOPY_Z - 0.75));
      rearLinks.hubArmR.connect(rHubR, canopyR.mapPoint( 1.32, CANOPY_Y - 0.55, CANOPY_Z - 0.75));
      rearLinks.bootLinkL.connect(rHubL, mapBootPt(-1.42, 0.62, 0.04));
      rearLinks.bootLinkR.connect(rHubR, mapBootPt( 1.42, 0.62, 0.04));
    }

    if (Math.abs(engineRpm) > 0.01) {
      for (const rm of ptoRollers) rm.rotation.x += engineRpm * dt * 14.0;
      for (const wj of waterjets) wj.rotation.z += engineRpm * dt * 28.0;
    }

    return {
      frontMeta: FRONT_VARIATIONS.find(x => x.id === frontVariant) || FRONT_VARIATIONS[0],
      rearMeta:  REAR_VARIATIONS.find(x => x.id === rearVariant)   || REAR_VARIATIONS[0]
    };
  }

  function sampleDeckHeightAtLocalZ(z, rearOpen, frontOpen, seatLiftMeters = 0) {
    if (z >= -2.25 && z <= 4.15) return DECK_Y + seatLiftMeters;
    if (z >= REAR_Z && z < -2.25) return DECK_Y + seatLiftMeters * ((z - REAR_Z) / (-2.25 - REAR_Z));
    if (z > 4.15 && z <= FRONT_Z) return DECK_Y + seatLiftMeters * ((FRONT_Z - z) / (FRONT_Z - 4.15));
    if (z < REAR_Z && rearOpen > 0.82) return DECK_Y * (1.0 - THREE.MathUtils.clamp((REAR_Z - z) / 2.35, 0, 1));
    if (z > FRONT_Z && frontOpen > 0.82) return DECK_Y * (1.0 - THREE.MathUtils.clamp((z - FRONT_Z) / 3.90, 0, 1));
    return 0;
  }

  updateMechanisms(1, 1, 2, 1, 0, 0, 1 / 60);

  return {
    root,
    DECK_Y,
    FRONT_Z,
    REAR_Z,
    BAY_CLEAR: { width: 2.64, height: 2.28, length: 6.85 },
    updateMechanisms,
    sampleDeckHeightAtLocalZ
  };
}
