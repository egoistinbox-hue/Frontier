import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { SEABED_Y } from './SharkReefMaze.js';

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

// =========================================================================
// SHARED PROCEDURAL GEOMETRIES FOR HYPER-ROBOTIC APHID-TICK PEST BOTS!
// Faithful to both reference silhouettes:
//   - Huge bulbous translucent molten-amber pressurized fuel-tank abdomen (LatheGeometry teardrop)
//   - Bolted titanium exo-cage rib straps, waist collar bulkhead, rear pressure valve & fuel conduits
//   - Hunched dark-metallic faceted cephalothorax, ventral sternum, 4-lens crimson optics & rotary siphon jaws
//   - Twin 5-segment serrated robotic antennae + 6 heavy industrial arachnid legs (towering spiked rear pair!)
// =========================================================================

// 1. Sculpted Pear / Swollen Teardrop Pressurized Fuel-Tank Abdomen (Lathe along Y, rotated onto -Z!)
function createTeardropAbdomenGeo(radScale = 1.0, segs = 20) {
  const pts = [
    new THREE.Vector2(0.001, 0.00),  // Rear tail apex (mapped to z = -0.31)
    new THREE.Vector2(0.055 * radScale, 0.015),
    new THREE.Vector2(0.112 * radScale, 0.050),
    new THREE.Vector2(0.148 * radScale, 0.105),
    new THREE.Vector2(0.160 * radScale, 0.165), // Plump widest bulbous dome!
    new THREE.Vector2(0.152 * radScale, 0.225),
    new THREE.Vector2(0.128 * radScale, 0.275),
    new THREE.Vector2(0.094 * radScale, 0.315),
    new THREE.Vector2(0.068 * radScale, 0.340), // Clamps cleanly into bolted waist collar!
    new THREE.Vector2(0.001, 0.345),
  ];
  const g = new THREE.LatheGeometry(pts, segs);
  // Rotate so Y=0.345 sits at Z=+0.02 (collar) and Y=0 sits at Z=-0.325 (bulbous rear!)
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -0.325);
  g.scale(1.06, 0.94, 1.0);
  g.computeVertexNormals();
  return g;
}

const _abdomenShellGeo = createTeardropAbdomenGeo(1.0, 20);
const _abdomenCoreGeo  = createTeardropAbdomenGeo(0.68, 12);

// Bolted waist bulkhead collar & rear pressure relief valve
const _collarRingGeo   = new THREE.TorusGeometry(0.088, 0.022, 8, 16);
const _rearValveGeo    = new THREE.CylinderGeometry(0.042, 0.054, 0.036, 10);
_rearValveGeo.rotateX(Math.PI / 2);
const _boltGeo         = new THREE.CylinderGeometry(0.009, 0.009, 0.016, 6);

// Longitudinal Exo-Skeleton Rib Strap hugging the swollen teardrop fuel tank!
function createExoRibGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.072,  0.015),
    new THREE.Vector3(0, 0.132, -0.055),
    new THREE.Vector3(0, 0.158, -0.155),
    new THREE.Vector3(0, 0.122, -0.265),
    new THREE.Vector3(0, 0.038, -0.322),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.013, 6, false);
}
const _exoRibGeo = createExoRibGeo();

// Hydraulic Fuel-Transfer Hose running from front siphon pump into the amber fuel tank collar
function createFuelHoseGeo(side) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.055, -0.028,  0.175),
    new THREE.Vector3(side * 0.112, -0.012,  0.095),
    new THREE.Vector3(side * 0.098,  0.020,  0.010),
  ]);
  return new THREE.TubeGeometry(curve, 8, 0.009, 6, false);
}
const _hoseLGeo = createFuelHoseGeo(+1);
const _hoseRGeo = createFuelHoseGeo(-1);

// Hunched Faceted Cephalothorax Armor Plates, Ventral Sternum & Head Cowl
const _thoraxRearGeo  = new THREE.CylinderGeometry(0.082, 0.106, 0.115, 8);
_thoraxRearGeo.rotateX(Math.PI / 2);
_thoraxRearGeo.scale(1.04, 0.88, 1.0);

const _thoraxFrontGeo = new THREE.CylinderGeometry(0.058, 0.086, 0.095, 8);
_thoraxFrontGeo.rotateX(Math.PI / 2);
_thoraxFrontGeo.scale(1.02, 0.86, 1.0);

const _sternumGeo     = new THREE.BoxGeometry(0.135, 0.042, 0.21);
const _headCowlGeo    = new THREE.ConeGeometry(0.068, 0.115, 7);
_headCowlGeo.rotateX(Math.PI / 2);
_headCowlGeo.scale(1.02, 0.78, 1.0);

const _jawGeo         = new THREE.ConeGeometry(0.018, 0.072, 5);
_jawGeo.rotateX(Math.PI / 2);
const _drillGeo       = new THREE.ConeGeometry(0.024, 0.115, 7);
_drillGeo.rotateX(Math.PI / 2);
const _eyeMainGeo     = new THREE.SphereGeometry(0.016, 7, 6);
const _eyeMicroGeo    = new THREE.SphereGeometry(0.010, 6, 5);

// Segmented Serrated Robotic Antenna Segment
const _antSegGeo      = new THREE.CylinderGeometry(0.007, 0.011, 0.052, 6);
_antSegGeo.rotateX(Math.PI / 2);
_antSegGeo.translate(0, 0, 0.026);
const _antToothGeo    = new THREE.ConeGeometry(0.007, 0.020, 4);
const _antTipGeo      = new THREE.ConeGeometry(0.009, 0.036, 5);
_antTipGeo.rotateX(Math.PI / 2);
_antTipGeo.translate(0, 0, 0.018);

// Industrial Robotic Leg Components (Servo Drum Coxa, Armored Femur, Hydraulic Piston, Spiked Knee Spur, Serrated Tibia, Claws!)
const _coxaDrumGeo    = new THREE.CylinderGeometry(0.026, 0.026, 0.040, 8);
_coxaDrumGeo.rotateZ(Math.PI / 2);
const _jointPinGeo    = new THREE.CylinderGeometry(0.018, 0.018, 0.034, 8);
_jointPinGeo.rotateX(Math.PI / 2);

const _femurStdGeo    = new THREE.BoxGeometry(0.026, 0.155, 0.030);
_femurStdGeo.translate(0, 0.0775, 0);
const _tibiaStdGeo    = new THREE.ConeGeometry(0.016, 0.185, 5);
_tibiaStdGeo.rotateX(Math.PI);
_tibiaStdGeo.translate(0, -0.0925, 0);

// Iconic Heavy High-Arched Spiked Rear Jumping/Clamping Leg (matching Image 1's massive angled rear legs!)
const _femurRearGeo   = new THREE.BoxGeometry(0.038, 0.255, 0.044);
_femurRearGeo.translate(0, 0.1275, 0);
const _pistonRearGeo  = new THREE.CylinderGeometry(0.010, 0.010, 0.175, 6);
_pistonRearGeo.translate(0, 0.0875, 0);
const _kneeSpurGeo    = new THREE.ConeGeometry(0.018, 0.078, 4);
const _tibiaRearGeo   = new THREE.BoxGeometry(0.030, 0.255, 0.034);
_tibiaRearGeo.translate(0, -0.1275, 0);
const _clawGeo        = new THREE.ConeGeometry(0.011, 0.056, 4);
_clawGeo.rotateX(Math.PI / 2);
_clawGeo.translate(0, 0, 0.026);

/**
 * Builds one Soccer-Ball-Sized Hyper-Robotic Aphid-Tick Pest Bot!
 * Combines the iconic bulbous glowing amber fuel-tank abdomen & spiked rear legs (Image 1)
 * with the broad teardrop tick chassis & ventral 3-pair leg layout (Image 2),
 * heavily armored with titanium exo-ribs, bolted bulkheads, hydraulic pistons, rotary siphon drill & serrated robotic antennae!
 */
export function buildReefTickRig(sharedMats, scale = 1.0) {
  const root = new THREE.Group();
  root.name = 'RoboticAphidTickBot';
  root.scale.setScalar(scale);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.155;
  root.add(bodyGroup);

  // =========================================================================
  // 1. SWOLLEN TRANSLUCENT AMBER-ORANGE PRESSURIZED FUEL-TANK ABDOMEN + EXO-CAGE!
  // =========================================================================
  const abdomenGroup = new THREE.Group();
  abdomenGroup.position.set(0, 0.030, 0.010);
  abdomenGroup.rotation.x = 0.22; // Iconic upward rear pitch from Image 1 & Image 2!
  bodyGroup.add(abdomenGroup);

  // Per-tick glowing translucent pressurized fuel sac material (swells & glows hotter as it siphons!)
  const sacMat = new THREE.MeshPhysicalMaterial({
    color: 0xd95608,
    emissive: 0xff5a00,
    emissiveIntensity: 0.72,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
  });
  const fuelSac = new THREE.Mesh(_abdomenShellGeo, sacMat);
  fuelSac.castShadow = true;
  abdomenGroup.add(fuelSac);

  // Glowing inner plasma/fuel core visible INSIDE the translucent amber fuel tank!
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffb830,
    transparent: true,
    opacity: 0.75,
  });
  const fuelCore = new THREE.Mesh(_abdomenCoreGeo, coreMat);
  fuelCore.position.set(0, 0.005, -0.025);
  abdomenGroup.add(fuelCore);

  // Heavy Bolted Gunmetal Bulkhead Collar clamping the translucent amber tank to the thorax!
  const collarRing = new THREE.Mesh(_collarRingGeo, sharedMats.trim);
  collarRing.position.set(0, 0.005, 0.012);
  abdomenGroup.add(collarRing);

  for (let b = 0; b < 6; b++) {
    const ang = (b / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(_boltGeo, sharedMats.metal);
    bolt.position.set(Math.cos(ang) * 0.095, 0.005 + Math.sin(ang) * 0.095, 0.022);
    bolt.rotation.z = ang - Math.PI / 2;
    abdomenGroup.add(bolt);
  }

  // 3 Contoured Black-Titanium Exo-Skeleton Rib Straps hugging the translucent amber tank!
  const dorsalRib = new THREE.Mesh(_exoRibGeo, sharedMats.carapace);
  abdomenGroup.add(dorsalRib);
  const leftRib = new THREE.Mesh(_exoRibGeo, sharedMats.trim);
  leftRib.rotation.z = +1.05;
  abdomenGroup.add(leftRib);
  const rightRib = new THREE.Mesh(_exoRibGeo, sharedMats.trim);
  rightRib.rotation.z = -1.05;
  abdomenGroup.add(rightRib);

  // Rear Machined Pressure-Relief Valve Cap at tail apex
  const rearValve = new THREE.Mesh(_rearValveGeo, sharedMats.metal);
  rearValve.position.set(0, 0.005, -0.325);
  abdomenGroup.add(rearValve);

  // =========================================================================
  // 2. HUNCHED ARMORED BLACK-TITANIUM CEPHALOTHORAX, VENTRAL STERNUM & HEAD!
  // =========================================================================
  const thoraxRear = new THREE.Mesh(_thoraxRearGeo, sharedMats.carapace);
  thoraxRear.position.set(0, 0.020, 0.065);
  thoraxRear.rotation.x = 0.24;
  thoraxRear.castShadow = true;
  bodyGroup.add(thoraxRear);

  const thoraxFront = new THREE.Mesh(_thoraxFrontGeo, sharedMats.carapace);
  thoraxFront.position.set(0, -0.012, 0.145);
  thoraxFront.rotation.x = 0.34;
  thoraxFront.castShadow = true;
  bodyGroup.add(thoraxFront);

  // Dorsal spine bolts along cephalothorax armor plates (robotic plating detail!)
  for (let s = 0; s < 3; s++) {
    const spike = new THREE.Mesh(_boltGeo, sharedMats.metal);
    spike.position.set(0, 0.088 - s * 0.016, 0.045 + s * 0.042);
    bodyGroup.add(spike);
  }

  // Detailed Ventral Armored Mechanical Sternum Chassis (matching Image 2's underside!)
  const sternum = new THREE.Mesh(_sternumGeo, sharedMats.trim);
  sternum.position.set(0, -0.056, 0.045);
  bodyGroup.add(sternum);

  // Twin Armored Hydraulic Fuel-Transfer Hoses feeding from mandible pump into abdomen collar!
  bodyGroup.add(new THREE.Mesh(_hoseLGeo, sharedMats.metal));
  bodyGroup.add(new THREE.Mesh(_hoseRGeo, sharedMats.metal));

  // Robotic Faceted Head Cowl + 4-Lens Crimson Optical Sensor Array + Mandible Siphon-Drill!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, -0.042, 0.195);
  headGroup.rotation.x = 0.28;
  bodyGroup.add(headGroup);

  const headCowl = new THREE.Mesh(_headCowlGeo, sharedMats.carapace);
  headCowl.position.set(0, 0, 0.022);
  headGroup.add(headCowl);

  // 4-Lens Crimson Optical Sensor Array
  const eyeL = new THREE.Mesh(_eyeMainGeo, sharedMats.eye);
  eyeL.position.set(+0.042, 0.014, 0.042);
  const eyeR = new THREE.Mesh(_eyeMainGeo, sharedMats.eye);
  eyeR.position.set(-0.042, 0.014, 0.042);
  const eyeSubL = new THREE.Mesh(_eyeMicroGeo, sharedMats.eye);
  eyeSubL.position.set(+0.024, 0.028, 0.052);
  const eyeSubR = new THREE.Mesh(_eyeMicroGeo, sharedMats.eye);
  eyeSubR.position.set(-0.024, 0.028, 0.052);
  headGroup.add(eyeL, eyeR, eyeSubL, eyeSubR);

  // Articulated Robotic Chelicerae Mandibles + Central Spinning Rotary Fuel-Siphon Drill!
  const jawL = new THREE.Mesh(_jawGeo, sharedMats.metal);
  jawL.position.set(+0.032, -0.024, 0.068);
  jawL.rotation.y = -0.28;
  const jawR = new THREE.Mesh(_jawGeo, sharedMats.metal);
  jawR.position.set(-0.032, -0.024, 0.068);
  jawR.rotation.y = +0.28;
  headGroup.add(jawL, jawR);

  const drill = new THREE.Mesh(_drillGeo, sharedMats.metal);
  drill.position.set(0, -0.026, 0.095);
  headGroup.add(drill);

  // =========================================================================
  // 3. TWIN LONG 5-SEGMENT SERRATED ROBOTIC ANTENNAE (STRAIGHT FROM IMAGE 1!)
  // =========================================================================
  const antennae = [];
  for (const side of [-1, 1]) {
    const antRoot = new THREE.Group();
    antRoot.position.set(side * 0.036, 0.018, 0.052);
    antRoot.rotation.set(-0.22, side * 0.36, 0);
    headGroup.add(antRoot);

    let parentNode = antRoot;
    for (let seg = 0; seg < 5; seg++) {
      const segNode = new THREE.Group();
      if (seg > 0) segNode.position.set(0, 0, 0.046);
      segNode.rotation.set(seg < 2 ? -0.14 : +0.22, side * (seg < 2 ? 0.14 : 0.06), 0);
      const scaleS = 1.0 - seg * 0.13;
      const m = new THREE.Mesh(_antSegGeo, seg === 4 ? sharedMats.clawRed : sharedMats.trim);
      m.scale.setScalar(scaleS);
      segNode.add(m);

      // Serrated robotic sensor tooth on upper ridge of each segment
      if (seg < 4) {
        const tooth = new THREE.Mesh(_antToothGeo, sharedMats.clawRed);
        tooth.position.set(0, 0.011 * scaleS, 0.025);
        tooth.rotation.x = 0.55;
        segNode.add(tooth);
      } else {
        const tip = new THREE.Mesh(_antTipGeo, sharedMats.eye);
        tip.position.set(0, 0, 0.042);
        segNode.add(tip);
      }

      parentNode.add(segNode);
      parentNode = segNode;
    }
    antennae.push({ root: antRoot, side });
  }

  // =========================================================================
  // 4. 6 HEAVY INDUSTRIAL ARACHNID-MECH LEGS (TOWERING SPIKED REAR PAIR!)
  // =========================================================================
  const legs = [];
  // Matches Image 1 & Image 2: front & mid pairs compact forward-splayed; rear pair massive & high-arched!
  const legSpecs = [
    { z: +0.135, x: 0.072, y: -0.048, yaw: +0.62, isRear: false },
    { z: +0.055, x: 0.088, y: -0.046, yaw: +0.08, isRear: false },
    { z: -0.035, x: 0.105, y: -0.032, yaw: -0.54, isRear: true  },
  ];

  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const sp = legSpecs[k];
      const hip = new THREE.Group();
      hip.position.set(side * sp.x, sp.y, sp.z);
      hip.rotation.y = side * sp.yaw;
      bodyGroup.add(hip);

      // Cylindrical gunmetal rotary servo drum at hip socket
      const coxa = new THREE.Mesh(_coxaDrumGeo, sharedMats.metal);
      hip.add(coxa);

      const femur = new THREE.Group();
      hip.add(femur);

      const knee = new THREE.Group();

      if (sp.isRear) {
        // ICONIC HEAVY HIGH-ARCHED SPIKED ROBOTIC REAR LEG (IMAGE 1!)
        const fMesh = new THREE.Mesh(_femurRearGeo, sharedMats.carapace);
        fMesh.rotation.z = -side * 0.56; // Rises dramatically high beside the glowing amber abdomen!
        fMesh.castShadow = true;
        femur.add(fMesh);

        // Chrome hydraulic micro-piston mounted alongside the rear femur!
        const piston = new THREE.Mesh(_pistonRearGeo, sharedMats.metal);
        piston.position.set(side * 0.036, 0.025, 0);
        piston.rotation.z = -side * 0.62;
        femur.add(piston);

        // High-arched knee pivot + glowing amber servo pin + sharp dorsal metallic knee spur!
        knee.position.set(side * 0.138, 0.215, 0);
        femur.add(knee);

        const kPin = new THREE.Mesh(_jointPinGeo, sharedMats.amberTrim);
        knee.add(kPin);

        const kSpur = new THREE.Mesh(_kneeSpurGeo, sharedMats.metal);
        kSpur.position.set(side * 0.012, 0.042, -0.012);
        kSpur.rotation.set(-0.35, 0, -side * 0.28);
        knee.add(kSpur);

        // Heavy armored plunging rear tibia + crimson-tipped tri-claw foot!
        const tMesh = new THREE.Mesh(_tibiaRearGeo, sharedMats.trim);
        tMesh.rotation.z = side * 0.22;
        tMesh.castShadow = true;
        knee.add(tMesh);

        const foot = new THREE.Group();
        foot.position.set(side * 0.056, -0.245, 0);
        knee.add(foot);
        for (const cAng of [-0.36, 0.0, +0.36]) {
          const claw = new THREE.Mesh(_clawGeo, sharedMats.clawRed);
          claw.rotation.y = side * (Math.PI * 0.5) + cAng;
          claw.rotation.x = 0.28;
          foot.add(claw);
        }
      } else {
        // FRONT & MID COMPACT HYDRAULIC GRIPPING LEGS!
        const fMesh = new THREE.Mesh(_femurStdGeo, sharedMats.carapace);
        fMesh.rotation.z = -side * 1.02;
        fMesh.castShadow = true;
        femur.add(fMesh);

        knee.position.set(side * 0.132, 0.080, 0);
        femur.add(knee);

        const kPin = new THREE.Mesh(_jointPinGeo, sharedMats.amberTrim);
        kPin.scale.setScalar(0.78);
        knee.add(kPin);

        const tMesh = new THREE.Mesh(_tibiaStdGeo, sharedMats.trim);
        tMesh.rotation.z = side * 0.26;
        knee.add(tMesh);

        const foot = new THREE.Group();
        foot.position.set(side * 0.048, -0.175, 0);
        knee.add(foot);
        for (const cAng of [-0.28, +0.28]) {
          const claw = new THREE.Mesh(_clawGeo, sharedMats.clawRed);
          claw.scale.setScalar(0.82);
          claw.rotation.y = side * (Math.PI * 0.5) + cAng;
          claw.rotation.x = 0.25;
          foot.add(claw);
        }
      }

      legs.push({
        side,
        idx: k,
        isRear: sp.isRear,
        tripod: ((side > 0 ? 1 : 0) + k) % 2,
        baseYaw: side * sp.yaw,
        hip,
        femur,
        knee,
      });
    }
  }

  let gaitPhase = Math.random() * Math.PI * 2;

  function animateLegs(dt, crawlSpeed, isSiphoning, fuelFill) {
    const activeSpd = clamp(crawlSpeed, 0.0, 2.5);
    gaitPhase += dt * (isSiphoning ? 4.2 : (1.2 + activeSpd * 7.8));

    // Animate all 6 articulated industrial legs in a true GROUNDED alternating tripod:
    //  - Swing half (ph < PI): leg lifts cleanly UPWARD (+side * lift) and swings smoothly forward
    //  - Stance half (ph >= PI): claws stay planted flat on surface while pushing body backward!
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i];
      const ph = (gaitPhase + l.tripod * Math.PI) % (Math.PI * 2);
      const inSwing = ph < Math.PI;
      const moveWeight = clamp(activeSpd * 0.85, 0.0, 1.0);
      const swingSpan = (l.isRear ? 0.24 : 0.34) * moveWeight;
      const liftSpan  = (l.isRear ? 0.20 : 0.28) * moveWeight;

      if (isSiphoning) {
        // Clamped rock-solid onto vehicle hull while drilling & siphoning fuel (feet stay planted!)
        l.hip.rotation.y   = l.baseYaw;
        l.femur.rotation.z = l.side * (l.isRear ? 0.14 : 0.18);
        l.knee.rotation.z  = -l.side * (l.isRear ? 0.18 : 0.24);
      } else if (moveWeight < 0.04) {
        // Calm idle stance — all 6 feet resting solidly on surface, ZERO jitter!
        l.hip.rotation.y   = l.baseYaw;
        l.femur.rotation.z = 0.0;
        l.knee.rotation.z  = 0.0;
      } else if (inSwing) {
        // Clean upward step arc (+l.side lifts femur UP in +Y, -l.side tucks tibia slightly!)
        const u = ph / Math.PI; // 0 -> 1
        const lift  = Math.sin(u * Math.PI) * liftSpan;
        const sweep = (-0.5 + u) * swingSpan;
        l.hip.rotation.y   = l.baseYaw - l.side * sweep;
        l.femur.rotation.z = +l.side * lift;
        l.knee.rotation.z  = -l.side * lift * 0.65;
      } else {
        // Grounded stance push — feet stay planted flat on the floor/hull!
        const u = (ph - Math.PI) / Math.PI; // 0 -> 1
        const sweep = (0.5 - u) * swingSpan;
        l.hip.rotation.y   = l.baseYaw - l.side * sweep;
        l.femur.rotation.z = 0.0;
        l.knee.rotation.z  = 0.0;
      }
    }

    // Live twitching/scanning serrated robotic antennae & clamping mandibles!
    for (let a = 0; a < antennae.length; a++) {
      const ant = antennae[a];
      ant.root.rotation.x = -0.22 + Math.sin(gaitPhase * 0.75 + a * 1.7) * 0.10;
      ant.root.rotation.y = ant.side * (0.36 + Math.cos(gaitPhase * 0.6 + a) * 0.08);
    }

    // Swollen glowing molten-amber pressurized fuel-tank abdomen & rotary siphon drill!
    if (isSiphoning) {
      drill.rotation.z += dt * 24.0;
      const jawChomp = 0.08 * Math.sin(gaitPhase * 2.2);
      jawL.rotation.y = -0.22 + jawChomp;
      jawR.rotation.y = +0.22 - jawChomp;

      // Braced steady low stance (no erratic vertical bounce!)
      bodyGroup.position.y = 0.125;
      bodyGroup.rotation.x = 0.12;
      const pulse = 0.5 + 0.5 * Math.sin(gaitPhase * 1.8);
      const swell = 1.02 + fuelFill * 0.26 + pulse * 0.05;
      abdomenGroup.scale.set(swell, swell * 0.98, swell * 1.04);
      // Glowing superheated molten amber-orange -> incandescent gold as fuel fills up!
      sacMat.color.setHex(0xff7b00);
      sacMat.emissive.setHex(0xff5e00);
      sacMat.emissiveIntensity = 1.15 + fuelFill * 0.85 + pulse * 0.75;
      coreMat.color.setHex(fuelFill > 0.65 ? 0xfff0a0 : 0xffcc33);
    } else {
      drill.rotation.z += dt * 3.2;
      jawL.rotation.y = -0.28 + Math.sin(gaitPhase * 0.5) * 0.03;
      jawR.rotation.y = +0.28 - Math.sin(gaitPhase * 0.5) * 0.03;

      // ZERO awkward bobbing — steady level chassis height while tripod legs carry the weight cleanly!
      bodyGroup.position.y = 0.145;
      bodyGroup.rotation.x = 0.0;
      const swell = 0.96 + fuelFill * 0.24;
      abdomenGroup.scale.set(swell, swell * 0.96, swell);
      sacMat.color.setHex(0xd95608);
      sacMat.emissive.setHex(0xe84800);
      sacMat.emissiveIntensity = 0.62 + fuelFill * 0.55 + 0.20 * Math.sin(gaitPhase * 0.6);
      coreMat.color.setHex(0xffa820);
    }
  }

  return { root, bodyGroup, fuelSac, sacMat, drill, animateLegs };
}

/**
 * Evaluates a point + outward surface normal on a Sub-Rover's 3D chassis in local chassis coords
 * so latched Reef Leech-Ticks can genuinely CRAWL smoothly across the hood, roof, sides & rear deck!
 * Parameterized by `(u, v)` where:
 *   u in [-1, +1] wraps smoothly across left-side (-1) -> top/roof (0) -> right-side (+1)
 *   v in [-1, +1] travels smoothly along rear deck (-1) -> cockpit -> front hood (+1)!
 */
function sampleVehicleHullSurface(u, v, outPos, outNorm) {
  const z = v * 1.88; // Rear thruster deck (-1.88) to sloped nose (+1.88)
  const absU = Math.abs(u);
  const sU = u >= 0 ? 1 : -1;

  // Cockpit dome height profile (raised cabin in middle v in [-0.45, +0.58])
  const inCabin = (v > -0.45 && v < 0.58) ? Math.cos(((v - 0.065) / 0.515) * (Math.PI * 0.5)) : 0.0;
  const topY = 1.28 + Math.max(0, inCabin) * 0.58;

  if (absU < 0.52) {
    // Crawling across hood, cabin roof, or rear deck (top surface!)
    const x = (u / 0.52) * (inCabin > 0.25 ? 0.85 : 1.02);
    outPos.set(x, topY, z);
    outNorm.set(0, 1, 0);
  } else {
    // Crawling smoothly down the left/right armored flanks & ballast pods!
    const sideT = (absU - 0.52) / 0.48; // 0 (top shoulder) -> 1 (lower flank)
    const x = sU * (1.08 + Math.sin(sideT * Math.PI) * 0.16);
    const y = topY - sideT * (topY - 0.72);
    outPos.set(x, y, z);
    outNorm.set(sU * 0.94, 0.34 * (1 - sideT), 0).normalize();
  }
}

/**
 * Manages a living Swarm of 28 Soccer-Ball-Sized Parasitic Reef Leech-Ticks!
 *  - ~16 cling to the Giant Ambush Boulders & reef objects: when a vehicle touches/brushes past the rock
 *    (or gets rammed into a boulder by a Shark!), those pests leap off the rock and latch onto the vehicle!
 *  - ~12 scuttle across the sandy seabed choke-gates: when a vehicle drives near them, they spring onto the hull!
 *  - Once latched, they CRAWL dynamically across the vehicle's hood, roof & flanks, clamping down to siphon FUEL
 *    and dragging down the vehicle's top speed!
 */
export function createReefTickSwarm(reefMaze, convoy, onTickVfx) {
  const root = new THREE.Group();
  root.name = 'ReefTickSwarm';

  const sharedMats = {
    carapace:  new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.30, metalness: 0.78 }),
    trim:      new THREE.MeshStandardMaterial({ color: 0x2a313c, roughness: 0.36, metalness: 0.74 }),
    metal:     new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.20, metalness: 0.92 }),
    amberTrim: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.65 }),
    clawRed:   new THREE.MeshStandardMaterial({ color: 0xc22b1e, emissive: 0x6b1108, emissiveIntensity: 0.45, roughness: 0.32, metalness: 0.62 }),
    eye:       new THREE.MeshBasicMaterial({ color: 0xff2e24 }),
  };

  // 4 Parasite Sub-Types — each tick slows vehicles gently (1.0% to 3.0% per tick, NEVER > 5%!)
  const PARASITE_TYPES = [
    { name: 'Scout Aphid',    dragRate: 0.010, scale: 0.88, drainRate: 1.6 }, // 1.0% slow/tick (10 ticks = -10%)
    { name: 'Siphon Tick',    dragRate: 0.015, scale: 0.97, drainRate: 2.1 }, // 1.5% slow/tick
    { name: 'Mag-Clamp Tick', dragRate: 0.020, scale: 1.06, drainRate: 2.5 }, // 2.0% slow/tick
    { name: 'Heavy Leech',    dragRate: 0.030, scale: 1.15, drainRate: 3.1 }, // 3.0% slow/tick (heaviest class)
  ];

  const TOTAL_TICKS = 28;
  const ticks = [];

  for (let i = 0; i < TOTAL_TICKS; i++) {
    const pType = PARASITE_TYPES[i % PARASITE_TYPES.length];
    const rig = buildReefTickRig(sharedMats, pType.scale);
    root.add(rig.root);
    ticks.push({
      id: i,
      typeName: pType.name,
      dragRate: pType.dragRate,   // 0.010 | 0.015 | 0.020 | 0.030 (1%–3% per tick!)
      drainRate: pType.drainRate,
      rig,
      // 'ON_BOULDER' | 'ON_SEABED' | 'LEAPING' | 'LATCHED' | 'SHAKEN_OFF'
      state: (i < 16) ? 'ON_BOULDER' : 'ON_SEABED',
      pos: new THREE.Vector3(0, SEABED_Y, 0),
      vel: new THREE.Vector3(),
      heading: Math.random() * Math.PI * 2,
      // Boulder perch data
      boulderRef: null,
      boulderSegIdx: -999,
      perchAngle: Math.random() * Math.PI * 2,
      perchY: 0.8 + Math.random() * 2.2,
      perchDriftDir: (i % 2 === 0) ? 1 : -1,
      // Leap arc data
      leapT: 0,
      leapDur: 0.45,
      leapStart: new THREE.Vector3(),
      targetVehicle: null,
      // Latched hull-crawling state (u, v surface coords on vehicle chassis!)
      hullU: (Math.random() - 0.5) * 1.4,
      hullV: (Math.random() - 0.5) * 1.5,
      goalU: 0,
      goalV: 0,
      siphonTimer: 0,
      crawlTimer: 1.0 + Math.random() * 1.5,
      isSiphoning: false,
      fuelFill: 0.0,
      shakeTimer: 0,
      bubbleTimer: Math.random(),
    });
  }

  function assignTickToAheadSpot(tk, aheadOfZ) {
    // Reparent back to swarm root if previously attached to a vehicle chassis!
    if (tk.rig.root.parent !== root) {
      root.add(tk.rig.root);
    }
    tk.targetVehicle = null;
    tk.isSiphoning = false;
    tk.fuelFill = 0;
    tk.rig.root.rotation.set(0, 0, 0);

    // Find boulders ahead of `aheadOfZ` (non-wall reef ambush boulders!)
    const candidates = [];
    for (const seg of reefMaze.segments) {
      for (const b of seg.boulders) {
        if (!b.isWall && b.z > aheadOfZ + 4.0 && b.z < aheadOfZ + 95.0) {
          candidates.push({ b, segIdx: seg.segIdx });
        }
      }
    }

    if (tk.id < 16 && candidates.length > 0) {
      const pick = candidates[(tk.id * 7 + Math.floor(Math.random() * candidates.length)) % candidates.length];
      tk.state = 'ON_BOULDER';
      tk.boulderRef = pick.b;
      tk.boulderSegIdx = pick.segIdx;
      // Perch on the inner corridor-facing side of the boulder so vehicles passing/brushing the rock trigger them!
      const sideToCenter = Math.atan2(-pick.b.x, -2.0);
      tk.perchAngle = sideToCenter + (Math.random() - 0.5) * 1.9;
      tk.perchY = 0.65 + Math.random() * 2.1;
      tk.pos.set(
        pick.b.x + Math.cos(tk.perchAngle) * (pick.b.radius + 0.05),
        SEABED_Y + tk.perchY,
        pick.b.z + Math.sin(tk.perchAngle) * (pick.b.radius + 0.05)
      );
    } else {
      // Scuttle on the sandy reef corridor floor near the maze centerline!
      tk.state = 'ON_SEABED';
      tk.boulderRef = null;
      const z = aheadOfZ + 12.0 + Math.random() * 68.0;
      const cx = reefMaze.getMazeCenterlineX(z);
      tk.pos.set(cx + (Math.random() - 0.5) * 11.5, SEABED_Y, z);
      reefMaze.enforceBoulderClearance(tk.pos, 0.5);
    }
    tk.rig.root.position.copy(tk.pos);
  }

  function reset() {
    const leadZ = convoy.vehicles[0].pos.z;
    for (const tk of ticks) {
      assignTickToAheadSpot(tk, leadZ);
    }
    for (const v of convoy.vehicles) {
      v.attachedTickCount = 0;
    }
  }

  /**
   * Shakes off latched ticks from a vehicle (triggered by Hydro-Shock Shake [SPACE] or a massive Shark Ram!)
   */
  function shakeOffFromVehicle(vehicle, maxToDrop = 2) {
    let dropped = 0;
    const wPos = new THREE.Vector3();
    for (const tk of ticks) {
      if (dropped >= maxToDrop) break;
      if (tk.state === 'LATCHED' && tk.targetVehicle === vehicle) {
        tk.rig.root.getWorldPosition(wPos);
        root.add(tk.rig.root);
        tk.pos.copy(wPos);
        tk.rig.root.position.copy(wPos);
        tk.state = 'SHAKEN_OFF';
        tk.shakeTimer = 1.6;
        const ang = Math.random() * Math.PI * 2;
        tk.vel.set(Math.cos(ang) * 5.2, 2.8 + Math.random() * 2.2, Math.sin(ang) * 5.2);
        tk.targetVehicle = null;
        tk.isSiphoning = false;
        dropped++;
        if (onTickVfx) onTickVfx(wPos, 'shake');
      }
    }
    return dropped;
  }

  const _up = new THREE.Vector3(0, 1, 0);
  const _nrm = new THREE.Vector3();
  const _surfPos = new THREE.Vector3();
  const _surfPos2 = new THREE.Vector3();
  const _surfNrm2 = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _basis = new THREE.Matrix4();
  const _wGoal = new THREE.Vector3();
  const _wPos = new THREE.Vector3();

  const stats = {
    totalLatched: 0,
    leadLatched: 0,
    totalFuelDrained: 0,
    boulderTransfers: 0,
    seabedTransfers: 0,
  };

  function update(dt, speedMult = 1.0) {
    const lead = convoy.vehicles[0];

    // Reset per-vehicle latched tick counts & exact cumulative drag before tallying
    for (const v of convoy.vehicles) {
      v.attachedTickCount = 0;
      v.attachedTickDrag = 0;
    }
    stats.totalLatched = 0;

    for (let i = 0; i < ticks.length; i++) {
      const tk = ticks[i];

      // Recycle any unattached tick that fell far behind the convoy back ahead in the continuous reef maze!
      if ((tk.state === 'ON_BOULDER' || tk.state === 'ON_SEABED') && tk.pos.z < lead.pos.z - 46.0) {
        assignTickToAheadSpot(tk, lead.pos.z + 22.0);
      }

      if (tk.state === 'ON_BOULDER') {
        const b = tk.boulderRef;
        if (!b || b.z < lead.pos.z - 46.0) {
          assignTickToAheadSpot(tk, lead.pos.z + 22.0);
          continue;
        }
        // Crawl slowly around the giant rock surface waiting for a vehicle to brush near/touch the rock!
        tk.perchAngle += dt * 0.22 * tk.perchDriftDir * speedMult;
        const r = b.radius + 0.04;
        const nx = Math.cos(tk.perchAngle);
        const nz = Math.sin(tk.perchAngle);
        tk.pos.set(b.x + nx * r, SEABED_Y + tk.perchY, b.z + nz * r);

        // Orient tick flush against the curved boulder rock wall!
        _nrm.set(nx, 0.12, nz).normalize();
        _fwd.set(-nz * tk.perchDriftDir, 0, nx * tk.perchDriftDir).normalize();
        _right.crossVectors(_nrm, _fwd).normalize();
        _fwd.crossVectors(_right, _nrm).normalize();
        _basis.makeBasis(_right, _nrm, _fwd);
        tk.rig.root.position.copy(tk.pos);
        tk.rig.root.quaternion.setFromRotationMatrix(_basis);
        tk.rig.animateLegs(dt, 0.55 * speedMult, false, 0.0);

        // Check if ANY vehicle touches / brushes closely past THIS boulder (or passes right beside the perched tick)!
        for (const v of convoy.vehicles) {
          if (v.attachedTickCount >= 12) continue;
          const dToBoulder = Math.hypot(v.pos.x - b.x, v.pos.z - b.z);
          const dToTick = Math.hypot(v.pos.x - tk.pos.x, v.pos.z - tk.pos.z);
          const brushedRock = dToBoulder < (b.radius + v.radius + 4.2);
          if (brushedRock || dToTick < 5.8) {
            // LEAP OFF THE BOULDER ONTO THE VEHICLE!
            tk.state = 'LEAPING';
            tk.leapT = 0;
            tk.leapDur = 0.36 + Math.random() * 0.16;
            tk.leapStart.copy(tk.pos);
            tk.targetVehicle = v;
            tk.hullU = (Math.random() - 0.5) * 1.45;
            tk.hullV = (Math.random() - 0.5) * 1.55;
            stats.boulderTransfers++;
            break;
          }
        }
      } else if (tk.state === 'ON_SEABED') {
        // Scuttle around on the sandy reef floor & rush toward passing vehicles!
        let nearestV = null, nearestD = 1e9;
        for (const v of convoy.vehicles) {
          if (v.attachedTickCount >= 12) continue;
          const d = Math.hypot(v.pos.x - tk.pos.x, v.pos.z - tk.pos.z);
          if (d < nearestD) { nearestD = d; nearestV = v; }
        }

        if (nearestV && nearestD < 11.5) {
          // Scuttle aggressively toward the approaching Sub-Rover!
          const tx = nearestV.pos.x - tk.pos.x;
          const tz = nearestV.pos.z - tk.pos.z;
          tk.heading = Math.atan2(tx, tz);
          const rushSpd = 4.2 * speedMult;
          tk.pos.x += Math.sin(tk.heading) * rushSpd * dt;
          tk.pos.z += Math.cos(tk.heading) * rushSpd * dt;
          tk.rig.animateLegs(dt, 1.35 * speedMult, false, 0.0);

          if (nearestD < nearestV.radius + 1.85) {
            tk.state = 'LEAPING';
            tk.leapT = 0;
            tk.leapDur = 0.34 + Math.random() * 0.14;
            tk.leapStart.copy(tk.pos);
            tk.targetVehicle = nearestV;
            tk.hullU = (Math.random() - 0.5) * 1.55;
            tk.hullV = (Math.random() - 0.5) * 1.65;
            stats.seabedTransfers++;
          }
        } else {
          // Idle scuttle wander on the reef seabed
          tk.heading += Math.sin(tk.id * 3.1 + performance.now() * 0.001) * dt * 0.7;
          tk.pos.x += Math.sin(tk.heading) * 0.75 * dt;
          tk.pos.z += Math.cos(tk.heading) * 0.75 * dt;
          tk.rig.animateLegs(dt, 0.45 * speedMult, false, 0.0);
        }
        tk.pos.y = SEABED_Y;
        tk.rig.root.position.copy(tk.pos);
        tk.rig.root.rotation.set(0, tk.heading, 0);
      } else if (tk.state === 'LEAPING') {
        const v = tk.targetVehicle;
        if (!v) { assignTickToAheadSpot(tk, lead.pos.z + 20); continue; }
        tk.leapT += dt / tk.leapDur;
        sampleVehicleHullSurface(tk.hullU, tk.hullV, _surfPos, _nrm);
        _wGoal.copy(_surfPos).applyMatrix4(v.rig.chassis.matrixWorld);

        const u = clamp(tk.leapT, 0, 1);
        const arc = 4 * u * (1 - u) * 1.35;
        tk.pos.lerpVectors(tk.leapStart, _wGoal, u);
        tk.pos.y += arc;
        tk.rig.root.position.copy(tk.pos);
        tk.rig.root.lookAt(_wGoal);
        tk.rig.animateLegs(dt, 1.8, false, 0.0);

        if (u >= 1.0) {
          // LATCH ONTO THE VEHICLE CHASSIS!
          tk.state = 'LATCHED';
          v.rig.chassis.add(tk.rig.root);
          tk.goalU = clamp(tk.hullU + (Math.random() - 0.5) * 0.9, -0.92, 0.92);
          tk.goalV = clamp(tk.hullV + (Math.random() - 0.5) * 0.9, -0.88, 0.88);
          tk.crawlTimer = 1.2 + Math.random() * 1.6;
          tk.siphonTimer = 0;
          tk.isSiphoning = false;
          if (onTickVfx) onTickVfx(_wGoal, 'latch');
        }
      } else if (tk.state === 'LATCHED') {
        const v = tk.targetVehicle;
        if (!v) { assignTickToAheadSpot(tk, lead.pos.z + 20); continue; }
        v.attachedTickCount++;
        v.attachedTickDrag = (v.attachedTickDrag || 0) + tk.dragRate;
        stats.totalLatched++;

        // Alternate between CRAWLING around the vehicle hull & CLAMPING DOWN TO SIPHON FUEL!
        let crawlSpeed = 0.0;
        if (tk.isSiphoning) {
          tk.siphonTimer -= dt;
          // Actively drain fuel from the vehicle while pulsing the swollen siphon sac!
          const drained = (tk.drainRate || 2.1) * dt * speedMult;
          v.fuel = Math.max(0, v.fuel - drained);
          stats.totalFuelDrained += drained;
          tk.fuelFill = Math.min(1.0, tk.fuelFill + dt * 0.25);

          tk.bubbleTimer -= dt;
          if (tk.bubbleTimer <= 0) {
            tk.bubbleTimer = 0.55 + Math.random() * 0.45;
            if (onTickVfx) {
              tk.rig.root.getWorldPosition(_wPos);
              onTickVfx(_wPos, 'siphon');
            }
          }

          if (tk.siphonTimer <= 0) {
            tk.isSiphoning = false;
            tk.goalU = clamp((Math.random() - 0.5) * 1.82, -0.92, 0.92);
            tk.goalV = clamp((Math.random() - 0.5) * 1.72, -0.88, 0.88);
            tk.crawlTimer = 1.4 + Math.random() * 2.0;
          }
        } else {
          // Actively CRAWL smoothly along the vehicle's 3D hood, roof & armored flanks!
          const du = tk.goalU - tk.hullU;
          const dv = tk.goalV - tk.hullV;
          const d = Math.hypot(du, dv);
          const stepSpd = 0.42 * speedMult;
          if (d > 0.04) {
            const step = Math.min(d, stepSpd * dt);
            tk.hullU += (du / d) * step;
            tk.hullV += (dv / d) * step;
            crawlSpeed = 1.15;
          } else {
            tk.crawlTimer -= dt * 2.2;
          }
          tk.crawlTimer -= dt;
          if (tk.crawlTimer <= 0) {
            tk.isSiphoning = true;
            tk.siphonTimer = 2.0 + Math.random() * 2.2;
          }
        }

        // Compute exact surface position + tangent crawl heading + outward surface normal on the vehicle hull!
        sampleVehicleHullSurface(tk.hullU, tk.hullV, _surfPos, _nrm);
        const duDir = tk.goalU - tk.hullU;
        const dvDir = tk.goalV - tk.hullV;
        const dDir = Math.max(0.01, Math.hypot(duDir, dvDir));
        sampleVehicleHullSurface(
          clamp(tk.hullU + (duDir / dDir) * 0.06, -0.96, 0.96),
          clamp(tk.hullV + (dvDir / dDir) * 0.06, -0.94, 0.94),
          _surfPos2,
          _surfNrm2
        );
        _fwd.subVectors(_surfPos2, _surfPos);
        // Project forward vector cleanly onto hull tangent plane!
        _fwd.addScaledVector(_nrm, -_fwd.dot(_nrm));
        if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
        _fwd.normalize();
        _right.crossVectors(_nrm, _fwd).normalize();
        _fwd.crossVectors(_right, _nrm).normalize();

        _basis.makeBasis(_right, _nrm, _fwd);
        tk.rig.root.position.copy(_surfPos);
        tk.rig.root.quaternion.setFromRotationMatrix(_basis);
        tk.rig.animateLegs(dt, crawlSpeed, tk.isSiphoning, tk.fuelFill);
      } else if (tk.state === 'SHAKEN_OFF') {
        // Flung spinning through the water after a Hydro-Shock Shake or massive Shark Ram!
        tk.shakeTimer -= dt;
        tk.vel.multiplyScalar(Math.exp(-dt * 2.2));
        tk.vel.y -= 3.8 * dt;
        tk.pos.addScaledVector(tk.vel, dt);
        if (tk.pos.y < SEABED_Y) {
          tk.pos.y = SEABED_Y;
          tk.vel.y = 0;
        }
        tk.rig.root.position.copy(tk.pos);
        tk.rig.root.rotation.x += dt * 4.5;
        tk.rig.root.rotation.z += dt * 3.8;
        tk.rig.animateLegs(dt, 1.5, false, tk.fuelFill);
        if (tk.shakeTimer <= 0) {
          assignTickToAheadSpot(tk, lead.pos.z + 26.0);
        }
      }
    }

    stats.leadLatched = lead.attachedTickCount || 0;
  }

  reset();

  return {
    root,
    ticks,
    stats,
    sharedMats,
    update,
    reset,
    shakeOffFromVehicle,
  };
}
