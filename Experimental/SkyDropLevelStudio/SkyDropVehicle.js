import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { getIslandHeight } from './SkyDropWorld.js';
import { RealisticParachuteSystem } from './ParachuteSimulation.js';

/**
 * Helper: Build a detailed sculpted vehicle body shell + suspension wishbones + alloy wheels + rear boot!
 * Shared cleanly between the Player's high-detail SkyDropVehicle and the 5 AI Squad Drop-Vehicles!
 */
function buildDetailedTacticalChassis(paintHex, includeFullMechanism = true) {
  const chassisPivot = new THREE.Group();

  const bodyMat   = new THREE.MeshPhysicalMaterial({ color: paintHex, roughness: 0.36, metalness: 0.38, clearcoat: 0.55 });
  const armorMat  = new THREE.MeshStandardMaterial({ color: 0x22282d, roughness: 0.58, metalness: 0.52 });
  const steelMat  = new THREE.MeshStandardMaterial({ color: 0x8f9aa4, roughness: 0.32, metalness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb8763e, roughness: 0.38, metalness: 0.72 });
  const shockMat  = new THREE.MeshStandardMaterial({ color: 0xc93824, roughness: 0.42, metalness: 0.45 });
  const tireMat   = new THREE.MeshStandardMaterial({ color: 0x171a1d, roughness: 0.90, metalness: 0.05 });
  const glassMat  = new THREE.MeshPhysicalMaterial({ color: 0x10202e, roughness: 0.12, metalness: 0.40, clearcoat: 1.0 });
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfff4c8 });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff3422 });
  const chuteMat  = new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.82, side: THREE.DoubleSide });

  // 1. Sculpted Main Armored Body Tub (recessed underside bay for retractable thruster rig!)
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.62, 5.25), bodyMat);
  upperBody.position.set(0, 1.18, 0);
  upperBody.castShadow = true;
  chassisPivot.add(upperBody);

  // Armored side rocker sills flanking the open underbody thruster bay!
  for (const side of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 4.45), armorMat);
    sill.position.set(side * 1.12, 0.74, 0.05);
    chassisPivot.add(sill);

    // Flared contoured front & rear wheel fender arches!
    for (const fz of [1.66, -1.56]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 1.48), armorMat);
      arch.position.set(side * 1.32, 1.18, fz);
      chassisPivot.add(arch);
    }

    // Side mirrors & tubular external roll-bar grab rails
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.14), armorMat);
    mirror.position.set(side * 1.36, 1.62, 1.02);
    chassisPivot.add(mirror);

    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.15, 6), steelMat);
    rail.rotation.x = Math.PI * 0.5;
    rail.position.set(side * 1.04, 2.28, 0.05);
    chassisPivot.add(rail);
  }

  // Sculpted Hood + Air-Intake Scoop + Slatted Front Radiator Grille + Headlights!
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.36, 1.82), bodyMat);
  hood.position.set(0, 1.56, 1.60);
  hood.rotation.x = 0.13;
  hood.castShadow = true;
  chassisPivot.add(hood);

  const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.78), armorMat);
  hoodScoop.position.set(0, 1.78, 1.48);
  chassisPivot.add(hoodScoop);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.44, 0.14), armorMat);
  grille.position.set(0, 1.16, 2.64);
  chassisPivot.add(grille);

  for (const hx of [-0.94, 0.94]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.12), headLightMat);
    hl.position.set(hx, 1.24, 2.63);
    chassisPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.10), tailLightMat);
    tl.position.set(hx, 1.26, -2.63);
    chassisPivot.add(tl);
  }

  // Armored Cabin Greenhouse + Sloped Windshield + Roof LED Lightbar
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.86, 2.02), armorMat);
  cab.position.set(0, 1.84, 0.10);
  cab.castShadow = true;
  chassisPivot.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.68, 0.12), glassMat);
  windshield.position.set(0, 1.86, 1.14);
  windshield.rotation.x = -0.34;
  chassisPivot.add(windshield);

  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.50, 0.34), steelMat);
  bullbar.position.set(0, 1.02, 2.78);
  chassisPivot.add(bullbar);

  // Forward Engine Block / Transmission Tunnel visibly connecting back toward the underbody PTO shaft!
  const engineSump = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.55), armorMat);
  engineSump.position.set(0, 0.74, 1.42);
  chassisPivot.add(engineSump);

  // Dual Rear Engine Exhaust Pipes + Flame Cones
  const exhaustFlames = [];
  const exhFlameMat = new THREE.MeshBasicMaterial({ color: 0xff9430, transparent: true, opacity: 0.88 });
  for (const sx of [-0.66, 0.66]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.58, 8), steelMat);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(sx, 0.92, -2.72);
    chassisPivot.add(pipe);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.05, 6), exhFlameMat);
    fl.rotation.x = -Math.PI * 0.5;
    fl.position.set(sx, 0.92, -3.32);
    fl.visible = false;
    chassisPivot.add(fl);
    exhaustFlames.push(fl);
  }

  // 2. RECESSED REAR BOOT COMPARTMENT + ARTICULATED HINGED TRUNK LID!
  const bootWell = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 1.45), new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.92 }));
  bootWell.position.set(0, 1.24, -1.72);
  chassisPivot.add(bootWell);

  const stowedPackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.95), chuteMat);
  stowedPackMesh.position.set(0, 1.22, -1.72);
  chassisPivot.add(stowedPackMesh);

  const bootLidPivot = new THREE.Group();
  bootLidPivot.position.set(0, 1.56, -0.98);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.14, 1.50), bodyMat);
  lidMesh.position.set(0, 0, -0.75);
  lidMesh.castShadow = true;
  bootLidPivot.add(lidMesh);
  chassisPivot.add(bootLidPivot);

  // 3. 4 HIGH-DETAIL SUSPENSION WISHBONES + COILOVERS + MULTI-SPOKE ALLOY OFF-ROAD WHEELS!
  const wheels = [];
  const frontPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.50, 16);
  tireGeo.rotateZ(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.53, 10);
  rimGeo.rotateZ(Math.PI * 0.5);
  const rotorGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10);
  rotorGeo.rotateZ(Math.PI * 0.5);

  for (const [wx, wz, isFront] of [[-1.44, 1.66, true], [1.44, 1.66, true], [-1.44, -1.56, false], [1.44, -1.56, false]]) {
    const side = Math.sign(wx);
    // Visible double-wishbone suspension arm + red coilover shock absorber!
    const wishbone = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.32), steelMat);
    wishbone.position.set(side * 0.96, 0.66, wz);
    chassisPivot.add(wishbone);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.62, 7), shockMat);
    shock.position.set(side * 1.02, 0.94, wz);
    shock.rotation.z = side * 0.24;
    chassisPivot.add(shock);

    const piv = new THREE.Group();
    piv.position.set(wx, 0.62, wz);
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.castShadow = true;
    w.add(new THREE.Mesh(rimGeo, steelMat));
    const rotor = new THREE.Mesh(rotorGeo, copperMat);
    rotor.position.x = -side * 0.22;
    w.add(rotor);
    piv.add(w);
    chassisPivot.add(piv);
    wheels.push(w);
    if (isFront) frontPivots.push(piv);
  }

  // =========================================================================
  // 4. HIGH-DETAIL ENGINE-DRIVEN RETRACTABLE UNDERBODY / BOOT THRUSTER MECHANISM!
  //    Folds completely INSIDE the underbody/rear-boot bay when stowed;
  //    slides DOWN & OUT via articulated scissor linkage & armored bay doors
  //    when parachute deploys, visibly powered by a spinning PTO driveshaft from the engine!
  // =========================================================================
  const underbodyDoors = [];
  const scissorArms = [];
  const thrusters = [];
  let thrusterCarriage = null;
  let ptoShaft = null;
  let impellers = [];

  if (includeFullMechanism) {
    // Twin Armored Sliding/Hinging Underbody Bay Doors covering the recess when stowed!
    for (const side of [-1, 1]) {
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * 0.90, 0.62, -0.55);
      const doorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.09, 3.05), armorMat);
      doorPlate.position.set(-side * 0.44, 0, 0);
      doorPivot.add(doorPlate);
      // Ribbed underbody heat-shield slats on door
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 2.75), steelMat);
      rib.position.set(-side * 0.44, -0.05, 0);
      doorPivot.add(rib);
      chassisPivot.add(doorPivot);
      underbodyDoors.push({ pivot: doorPivot, side });
    }

    // Telescoping Articulated Scissor Deployment Struts connecting boot/chassis frame -> thruster carriage!
    for (const [sx, sz] of [[-0.62, -1.45], [0.62, -1.45], [-0.62, 0.25], [0.62, 0.25]]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(sx, 0.88, sz);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.92, 0.14), steelMat);
      strut.position.y = -0.46;
      armPivot.add(strut);
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.78, 6), copperMat);
      piston.position.set(0, -0.38, 0.12);
      armPivot.add(piston);
      chassisPivot.add(armPivot);
      scissorArms.push(armPivot);
    }

    // Spinning Engine-to-Thruster PTO Driveshaft running straight from the front engine sump!
    const ptoPivot = new THREE.Group();
    ptoPivot.position.set(0, 0.76, 0.85);
    const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 2.15, 8), steelMat);
    shaftMesh.rotation.x = Math.PI * 0.5;
    shaftMesh.position.z = -1.05;
    // Keyway ridges so rotation is unmistakably visible!
    const spline = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.04, 1.85), copperMat);
    spline.position.z = -1.05;
    shaftMesh.add(spline);
    ptoPivot.add(shaftMesh);
    chassisPivot.add(ptoPivot);
    ptoShaft = { pivot: ptoPivot, shaft: shaftMesh };

    // RETRACTABLE UNDERBODY THRUSTER CARRIAGE (slides down & out from under the car/boot!)
    thrusterCarriage = new THREE.Group();
    thrusterCarriage.position.set(0, 0.86, -0.58); // Stowed inside bay at y=0.86 -> deploys down to y=0.22!
    chassisPivot.add(thrusterCarriage);

    // Central Cast-Steel Bevel PTO Transfer Gearbox (receives power from car's engine driveshaft!)
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.42, 0.96), armorMat);
    thrusterCarriage.add(gearbox);
    const gearboxCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.48, 8), steelMat);
    gearboxCap.rotation.z = Math.PI * 0.5;
    thrusterCarriage.add(gearboxCap);

    // Twin Engine-Driven High-Pressure Compressor Impeller Drums (spin with engine RPM!)
    for (const side of [-1, 1]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.58, 10), copperMat);
      drum.rotation.z = Math.PI * 0.5;
      drum.position.set(side * 0.72, 0.02, 0.0);
      thrusterCarriage.add(drum);

      const fanHub = new THREE.Group();
      fanHub.position.set(side * 1.02, 0.02, 0.0);
      for (let b = 0; b < 4; b++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.09), steelMat);
        bl.rotation.x = (b / 4) * Math.PI;
        fanHub.add(bl);
      }
      thrusterCarriage.add(fanHub);
      impellers.push(fanHub);

      // Longitudinal tubular titanium manifold rails connecting forward & aft underbody nozzles!
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.25, 8), steelMat);
      rail.rotation.x = Math.PI * 0.5;
      rail.position.set(side * 0.76, -0.02, -0.05);
      thrusterCarriage.add(rail);
    }

    // 4 UNDERBODY GIMBALED VECTOR-THRUST BELL NOZZLES (tucked cleanly under the chassis!)
    const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0xff7c1e, transparent: true, opacity: 0.92 });
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0x8cefff, transparent: true, opacity: 0.96 });
    const throatGlowMat = new THREE.MeshBasicMaterial({ color: 0xffaa38 });

    const nozzleCoords = [
      [-0.78,  0.88, -1, true],
      [ 0.78,  0.88,  1, true],
      [-0.78, -1.02, -1, false],
      [ 0.78, -1.02,  1, false]
    ];
    for (const [nx, nz, side, isFront] of nozzleCoords) {
      // Outer machined gimbal collar ring mounted underneath the carriage
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 12), steelMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(nx, -0.14, nz);
      thrusterCarriage.add(collar);

      // Articulated Ball-Joint Gimbal Pivot (swivels cleanly in Pitch & Yaw!)
      const gimbal = new THREE.Group();
      gimbal.position.set(nx, -0.16, nz);
      gimbal.rotation.order = 'YXZ';

      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), copperMat);
      gimbal.add(ball);

      // Segmented conical tungsten vector-thrust bell nozzle
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 0.52, 10, 1, true), armorMat);
      bell.position.y = -0.32;
      gimbal.add(bell);

      // Glowing inner tungsten throat liner
      const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.38, 10), throatGlowMat);
      liner.position.y = -0.30;
      gimbal.add(liner);

      // Twin micro hydraulic gimbal actuator rods on side of nozzle
      for (const asgn of [-1, 1]) {
        const act = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 5), steelMat);
        act.position.set(asgn * 0.24, -0.16, 0);
        act.rotation.z = asgn * 0.22;
        gimbal.add(act);
      }

      // Dual-Core Blazing Rocket Exhaust Plume firing straight out of the underbody bell nozzle!
      const flameGroup = new THREE.Group();
      flameGroup.position.y = -0.58;
      const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.25, 8), outerFlameMat);
      outerCone.rotation.x = Math.PI;
      outerCone.position.y = -1.10;
      flameGroup.add(outerCone);

      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.30, 6), innerFlameMat);
      innerCone.rotation.x = Math.PI;
      innerCone.position.y = -0.62;
      flameGroup.add(innerCone);

      flameGroup.visible = false;
      gimbal.add(flameGroup);

      thrusterCarriage.add(gimbal);
      thrusters.push({ gimbal, flameGroup, side, isFront });
    }
  }

  return {
    chassisPivot,
    bootLidPivot,
    stowedPackMesh,
    wheels,
    frontPivots,
    exhaustFlames,
    underbodyDoors,
    scissorArms,
    ptoShaft,
    impellers,
    thrusterCarriage,
    thrusters
  };
}

/**
 * PLAYER SKY-DROP VEHICLE WITH HIGH-DETAIL ENGINE-DRIVEN RETRACTABLE UNDERBODY/BOOT THRUSTER MECHANISM
 * + REAL CLOTH-PHYSICS & MECHANICAL PARACHUTE DEPLOYMENT / ACCORDION FOLDING RIG!
 */
export class SkyDropVehicle {
  constructor(scene, cargoPlane, world) {
    this.scene = scene;
    this.cargoPlane = cargoPlane;
    this.world = world;

    this.root = new THREE.Group();
    this.root.name = 'SkyDropVehicle';
    scene.add(this.root);

    const rig = buildDetailedTacticalChassis(0x3a5d44, true);
    this.chassisPivot     = rig.chassisPivot;
    this.bootLidPivot     = rig.bootLidPivot;
    this.stowedPackMesh   = rig.stowedPackMesh;
    this.wheels           = rig.wheels;
    this.frontPivots      = rig.frontPivots;
    this.exhaustFlames    = rig.exhaustFlames;
    this.underbodyDoors   = rig.underbodyDoors;
    this.scissorArms      = rig.scissorArms;
    this.ptoShaft         = rig.ptoShaft;
    this.impellers        = rig.impellers;
    this.thrusterCarriage = rig.thrusterCarriage;
    this.thrusters        = rig.thrusters;
    this.root.add(this.chassisPivot);

    // REAL MECHANICAL + CLOTH-PHYSICS PARACHUTE SYSTEM!
    // Boot hardware (pneumatic mortar, twin motorized winch drums, accordion Z-folding paddles,
    // hydraulic compression ram) mounts directly inside the rear boot bay!
    this.parachute = new RealisticParachuteSystem(0xd95826, true);
    this.chassisPivot.add(this.parachute.bootMechGroup);
    this.chuteAnchor = this.parachute.canopyAnchor;
    this.root.add(this.chuteAnchor);

    // State & Kinematics
    this.state = 'IN_CARGO_BAY';
    this.localBayPos = new THREE.Vector3(0, 0, -4.0); // Center lane of the colossal 3-lane cargo hold!
    this.baySpeed = 0;

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.yawVel = 0;
    this.pitch = 0;
    this.roll = 0;
    this.groundSpeed = 0;

    this.chuteScale = 0;
    this.chutePhase = 'STOWED';
    this.bootOpen = 0;
    this.thrusterDeploy = 0; // 0.0 = cleanly stowed inside underbody/boot; 1.0 = fully extended below chassis!
    this.thrustersActive = false;
    this.thrusterPitch = 0.0;
    this.thrusterYaw = 0.0;
    this.gForce = 1.0;

    this.fxEvents = {
      rampLaunchImpulse: 0,
      canopySnapImpulse: 0,
      retractImpulse: 0,
      touchdownImpulse: 0
    };

    this.rampsDrivenOut = 0;
    this.chuteDeploys = 0;
    this.chuteRetracts = 0;
    this.bootPacksCompleted = 0;
    this.lastLandingZone = null;
    this.stateTimer = 0;

    this.resetInCargoBay();
  }

  resetInCargoBay() {
    if (this.cargoPlane) this.cargoPlane.resetForNewDrop();
    this.state = 'IN_CARGO_BAY';
    this.stateTimer = 0;
    this.localBayPos.set(0, 0, -4.5); // Center launch lane surrounded by 5 allied squad vehicles!
    this.baySpeed = 0;
    this.yaw = 0;
    this.yawVel = 0;
    this.pitch = 0;
    this.roll = 0;
    this.groundSpeed = 0;
    this.chuteScale = 0;
    this.chutePhase = 'STOWED';
    this.bootOpen = 0;
    this.thrusterDeploy = 0;
    this.thrustersActive = false;
    this.thrusterPitch = 0;
    this.thrusterYaw = 0;
    this.parachute.resetStowed();
    this.stowedPackMesh.visible = true;
    this.lastLandingZone = null;
    this.applyUnderbodyMechanismPose(0, 0, 0, 0, false);
    this.syncToCargoPlane();
  }

  syncToCargoPlane() {
    if (!this.cargoPlane) return;
    this.cargoPlane.root.updateMatrixWorld(true);
    const localY = this.cargoPlane.getLocalFloorY(this.localBayPos.z);
    const worldP = new THREE.Vector3(this.localBayPos.x, localY, this.localBayPos.z).applyMatrix4(this.cargoPlane.root.matrixWorld);
    this.pos.copy(worldP);
    this.root.position.copy(this.pos);
    const onRamp = this.localBayPos.z > this.cargoPlane.rampHingeZ;
    const rampPitch = onRamp ? this.cargoPlane.rampPivot.rotation.x : 0;
    this.chassisPivot.rotation.order = 'YXZ';
    this.chassisPivot.rotation.set(rampPitch, this.yaw, this.cargoPlane.root.rotation.z);
  }

  toggleParachute() {
    if (this.state === 'NOSE_DIVE_FREEFALL' || this.state === 'RETRACTING_TO_BOOT') {
      this.state = 'PARACHUTE_GLIDE_THRUST';
      this.stateTimer = 0;
      this.chuteDeploys++;
      this.parachute.beginDeploy();
      this.fxEvents.canopySnapImpulse = 1.0;
      return 'DEPLOYED';
    } else if (this.state === 'PARACHUTE_GLIDE_THRUST') {
      this.state = 'RETRACTING_TO_BOOT';
      this.stateTimer = 0;
      this.chuteRetracts++;
      this.thrustersActive = false;
      this.parachute.beginRetract();
      this.fxEvents.retractImpulse = 1.0;
      return 'RETRACTING';
    }
    return 'IGNORED';
  }

  /**
   * Animate the complete engine-driven retractable underbody/boot thruster carriage,
   * armored bay doors, scissor struts, spinning PTO driveshaft, twin compressor impellers,
   * and 4 gimbaled underbody vector-thrust nozzles!
   */
  applyUnderbodyMechanismPose(time, dt, throttle, steer, turbo) {
    const d = this.thrusterDeploy; // 0 = folded inside car, 1 = deployed down below chassis!

    // 1. Armored Underbody Bay Doors swing wide open first (`0..0.45`)!
    const doorFrac = THREE.MathUtils.clamp(d / 0.45, 0, 1);
    for (const dr of this.underbodyDoors) {
      dr.pivot.rotation.z = dr.side * doorFrac * 1.78;
    }

    // 2. Telescoping Underbody Carriage slides DOWN & slightly aft out of the boot/underbody cavity!
    const extendFrac = THREE.MathUtils.clamp((d - 0.12) / 0.88, 0, 1);
    this.thrusterCarriage.visible = d > 0.03;
    this.thrusterCarriage.position.set(
      0,
      THREE.MathUtils.lerp(0.92, 0.16, extendFrac),
      THREE.MathUtils.lerp(-0.92, -0.52, extendFrac)
    );

    // 3. Articulated Scissor Linkage Struts angle down with the extending carriage
    for (let i = 0; i < this.scissorArms.length; i++) {
      const arm = this.scissorArms[i];
      arm.visible = d > 0.04;
      arm.scale.y = 0.22 + extendFrac * 0.78;
      arm.rotation.x = (i < 2 ? 0.25 : -0.25) * (1.0 - extendFrac);
    }

    // 4. Engine-to-Thruster PTO Driveshaft angles smoothly down to match the gearbox & spins with car engine RPM!
    const engineRPM = 18.0 + Math.max(0, throttle) * 32.0 + (turbo ? 24.0 : 0);
    if (this.ptoShaft) {
      this.ptoShaft.pivot.visible = d > 0.04;
      this.ptoShaft.pivot.rotation.x = -extendFrac * 0.28;
      if (this.thrustersActive) {
        this.ptoShaft.shaft.rotation.y += engineRPM * dt;
      }
    }
    for (const imp of this.impellers) {
      if (this.thrustersActive) imp.rotation.x += engineRPM * 1.6 * dt;
    }

    // 5. 4 Gimbaled Underbody Vector-Thrust Bell Nozzles — TRUE DIFFERENTIAL ROCKET-THRUSTER STEERING!
    // Steering left/right visibly torques the car via opposing front/rear nozzle gimbal angles + asymmetric
    // rocket plume throttle (NOT car wheels turning in mid-air!).
    const fireReady = this.thrustersActive && extendFrac > 0.45;
    for (let i = 0; i < this.thrusters.length; i++) {
      const th = this.thrusters[i];
      if (fireReady) {
        // Yaw-couple rocket steering:
        //   - Left turn (steer > 0): right-side nozzles thrust harder aft, front-right + rear-left vector outward
        //     producing authentic counter-clockwise rocket torque!
        const yawTorqueSign = (th.isFront ? 1 : -1) * steer;
        const sideBoost = th.side * steer; // +1 on right nozzles when turning left
        const diffPitch = this.thrusterPitch + sideBoost * 0.42;
        const diffRoll  = this.thrusterYaw * 0.85 - yawTorqueSign * 0.52;

        th.gimbal.rotation.x = THREE.MathUtils.lerp(th.gimbal.rotation.x, 0.28 + diffPitch, Math.min(1, dt * 14));
        th.gimbal.rotation.z = THREE.MathUtils.lerp(th.gimbal.rotation.z, diffRoll, Math.min(1, dt * 14));
        th.flameGroup.visible = true;

        // Asymmetric rocket plume intensity so you literally SEE which underbody rockets fire to steer the car!
        const basePower = turbo ? 1.52 : (0.85 + Math.max(0, throttle) * 0.42);
        const rcsDelta = sideBoost * 0.55 + Math.abs(yawTorqueSign) * 0.22;
        const flicker = Math.max(0.32, basePower + rcsDelta + Math.sin(time * 48 + i * 1.7) * 0.20);
        th.flameGroup.scale.set(0.95 + Math.max(0, rcsDelta) * 0.35, flicker, 0.95 + Math.max(0, rcsDelta) * 0.35);
      } else {
        th.gimbal.rotation.x = THREE.MathUtils.lerp(th.gimbal.rotation.x, 0.0, Math.min(1, dt * 10));
        th.gimbal.rotation.z = THREE.MathUtils.lerp(th.gimbal.rotation.z, 0.0, Math.min(1, dt * 10));
        th.flameGroup.visible = false;
      }
    }
  }

  update(time, dt, input = {}) {
    this.stateTimer += dt;
    const throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const thrustPitchIn = (input.thrusterUp ? 1 : 0) - (input.thrusterDown ? 1 : 0);
    const thrustYawIn = (input.thrusterLeft ? 1 : 0) - (input.thrusterRight ? 1 : 0);
    const turbo = !!input.turbo;
    const prevVelY = this.vel.y;

    if (this.state === 'IN_CARGO_BAY') {
      this.thrustersActive = false;
      this.thrusterDeploy = THREE.MathUtils.lerp(this.thrusterDeploy, 0.0, Math.min(1, dt * 8));
      const accel = throttle !== 0 ? throttle * 22.0 : -this.baySpeed * 3.5;
      this.baySpeed = THREE.MathUtils.clamp(this.baySpeed + accel * dt, -8.0, 28.0);
      this.localBayPos.z += this.baySpeed * dt;
      // Wide 16.4m 3-lane hold — player can steer cleanly across lanes while rolling out!
      this.localBayPos.x = THREE.MathUtils.clamp(this.localBayPos.x + steer * 5.2 * dt, -6.4, 6.4);

      if (this.localBayPos.z < -23.0) {
        this.localBayPos.z = -23.0;
        this.baySpeed = Math.max(0, this.baySpeed);
      }
      const blockZ = this.cargoPlane.rampHingeZ - 1.2;
      if (this.cargoPlane.rampOpen < 0.65 && this.localBayPos.z > blockZ) {
        this.localBayPos.z = blockZ;
        this.baySpeed = Math.min(0, this.baySpeed);
      }

      this.syncToCargoPlane();
      this.vel.set(0, 0, this.baySpeed - this.cargoPlane.cruiseSpeed * 0.4);
      this.gForce = 1.0;

      const launchZ = this.cargoPlane.rampHingeZ + this.cargoPlane.rampLength - 0.5;
      if (this.localBayPos.z > launchZ && this.cargoPlane.rampOpen >= 0.65) {
        this.state = 'NOSE_DIVE_FREEFALL';
        this.stateTimer = 0;
        this.rampsDrivenOut++;
        this.vel.set(steer * 4.5, -7.5, Math.max(14.0, this.baySpeed * 0.9));
        this.yaw = 0;
        this.pitch = 0.25;
        this.fxEvents.rampLaunchImpulse = 1.0;
      }

      this.applyUnderbodyMechanismPose(time, dt, throttle, steer, turbo);
      for (const w of this.wheels) w.rotation.x += this.baySpeed * 1.6 * dt;
      for (const p of this.frontPivots) p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.42, Math.min(1, dt * 10));
      for (const fl of this.exhaustFlames) fl.visible = throttle > 0;
      return;
    }

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const groundY = Math.max(0.0, getIslandHeight(this.pos.x, this.pos.z));
    const airspeedNow = this.vel.length();

    if (this.state === 'NOSE_DIVE_FREEFALL') {
      this.thrustersActive = false;
      this.thrusterDeploy = THREE.MathUtils.lerp(this.thrusterDeploy, 0.0, Math.min(1, dt * 7.5));
      const pRes = this.parachute.update(time, dt, 'STOWED', 0, 0, airspeedNow, false);
      this.bootOpen = pRes.bootOpen;
      this.chuteScale = pRes.deployFraction;
      this.chutePhase = pRes.phase;
      this.stowedPackMesh.visible = pRes.stowPackVisible;

      this.yaw += steer * 0.85 * dt;
      const engineBoost = Math.max(0, throttle) * 16.0;
      this.vel.x += fwdX * (4.0 + engineBoost * 0.55) * dt;
      this.vel.z += fwdZ * (4.0 + engineBoost * 0.55) * dt;
      this.vel.y -= (24.0 + engineBoost * 0.9) * dt;
      this.vel.y = Math.max(this.vel.y, -92.0);
      this.vel.x *= Math.max(0, 1.0 - dt * 0.35);
      this.vel.z *= Math.max(0, 1.0 - dt * 0.35);

      this.pos.addScaledVector(this.vel, dt);
      const divePitch = THREE.MathUtils.clamp(-this.vel.y * 0.015 + 0.18, 0.25, 1.15);
      this.pitch = THREE.MathUtils.lerp(this.pitch, divePitch, Math.min(1, dt * 3.8));
      this.roll = THREE.MathUtils.lerp(this.roll, -steer * 0.42, Math.min(1, dt * 4.5));

      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.groundSpeed = Math.hypot(this.vel.x, this.vel.z) * 0.5;
        this.fxEvents.touchdownImpulse = 1.0;
        this.evaluateLandingZone();
        this.state = 'GROUND_DRIVE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'PARACHUTE_GLIDE_THRUST') {
      // Real multi-stage cloth-physics deployment (Mortar -> Line Stretch -> Slider Inflation -> Live Cloth Flight!)
      const flareBrake = THREE.MathUtils.clamp(-this.thrusterPitch * 0.9 + (throttle < 0 ? 0.5 : 0), 0, 1);
      const pRes = this.parachute.update(time, dt, 'DEPLOYING_OR_GLIDING', steer, flareBrake, airspeedNow, false);
      this.bootOpen = pRes.bootOpen;
      this.chuteScale = pRes.deployFraction;
      this.chutePhase = pRes.phase;
      this.stowedPackMesh.visible = pRes.stowPackVisible;

      this.thrustersActive = true;
      this.thrusterDeploy = THREE.MathUtils.lerp(this.thrusterDeploy, 1.0, Math.min(1, dt * 5.2));

      if (thrustPitchIn !== 0) {
        this.thrusterPitch = THREE.MathUtils.clamp(this.thrusterPitch + thrustPitchIn * 1.45 * dt, -0.85, 0.85);
      } else {
        this.thrusterPitch = THREE.MathUtils.lerp(this.thrusterPitch, throttle * 0.55, Math.min(1, dt * 3.5));
      }
      if (thrustYawIn !== 0) {
        this.thrusterYaw = THREE.MathUtils.clamp(this.thrusterYaw + thrustYawIn * 1.55 * dt, -0.78, 0.78);
      } else {
        this.thrusterYaw = THREE.MathUtils.lerp(this.thrusterYaw, steer * 0.42, Math.min(1, dt * 4.0));
      }

      // Rocket-thruster yaw angular momentum (smooth RCS rotational torque, NOT instant car wheel steering!)
      const rcsTorque = steer * 4.4 * (0.35 + 0.65 * this.thrusterDeploy);
      this.yawVel = THREE.MathUtils.lerp(this.yawVel, rcsTorque * 0.42, Math.min(1, dt * 4.5));
      this.yaw += this.yawVel * dt;
      const nfX = Math.sin(this.yaw), nfZ = Math.cos(this.yaw);
      const nrX = nfZ, nrZ = -nfX;

      const thrustMag = turbo ? 46.0 : (24.0 + Math.max(0, throttle) * 14.0);
      const fwdThrust = (0.45 + Math.sin(this.thrusterPitch) * 0.85) * thrustMag;
      const sideThrust = -Math.sin(this.thrusterYaw) * thrustMag * 0.72;
      const flareLift = Math.max(0, -this.thrusterPitch) * 7.8 + (turbo ? 3.5 : 0);

      const targetVx = nfX * (16.0 + fwdThrust * 0.65) + nrX * sideThrust;
      const targetVz = nfZ * (16.0 + fwdThrust * 0.65) + nrZ * sideThrust;
      const targetVy = THREE.MathUtils.clamp(-11.5 + flareLift - Math.max(0, this.thrusterPitch) * 4.5, -18.0, -2.8);

      // Braking deceleration scales physically with real canopy cell inflation!
      const inflFactor = 0.25 + 0.75 * this.chuteScale;
      const brakeBlend = Math.min(1, dt * (this.stateTimer < 1.25 ? 4.8 : 2.8) * inflFactor);
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, targetVx, brakeBlend);
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, targetVz, brakeBlend);
      this.vel.y = THREE.MathUtils.lerp(this.vel.y, targetVy, Math.min(1, dt * 4.6 * inflFactor));

      this.pos.addScaledVector(this.vel, dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, this.thrusterPitch * 0.24 - 0.08, Math.min(1, dt * 4.5));
      this.roll = THREE.MathUtils.lerp(this.roll, -steer * 0.34 + this.thrusterYaw * 0.22, Math.min(1, dt * 4.5));

      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.groundSpeed = Math.hypot(this.vel.x, this.vel.z) * 0.72;
        this.thrustersActive = false;
        this.parachute.beginRetract();
        this.fxEvents.touchdownImpulse = 1.0;
        this.evaluateLandingZone();
        this.state = 'TOUCHDOWN_REPACK_BOOT';
        this.stateTimer = 0;
      }
    } else if (this.state === 'RETRACTING_TO_BOOT') {
      // Mid-air retract: slider cinches canopy, winches reel lines in, paddles accordion-fold cloth into boot!
      this.thrustersActive = false;
      const pRes = this.parachute.update(time, dt, 'RETRACTING', 0, 0, airspeedNow, true);
      this.bootOpen = pRes.bootOpen;
      this.chuteScale = pRes.deployFraction;
      this.chutePhase = pRes.phase;
      this.stowedPackMesh.visible = pRes.stowPackVisible;
      this.thrusterDeploy = Math.max(0, 1.0 - this.parachute.retractProgress * 1.35);

      this.vel.y -= 22.0 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0.55, Math.min(1, dt * 4.5));

      if (this.pos.y <= groundY) {
        this.pos.y = groundY;
        this.vel.y = 0;
        this.bootOpen = 0;
        this.chuteScale = 0;
        this.thrusterDeploy = 0;
        this.parachute.resetStowed();
        this.stowedPackMesh.visible = true;
        this.bootPacksCompleted++;
        this.fxEvents.touchdownImpulse = 1.0;
        this.evaluateLandingZone();
        this.state = 'GROUND_DRIVE';
        this.stateTimer = 0;
      } else if (pRes.fullyPacked) {
        this.bootOpen = 0;
        this.chuteScale = 0;
        this.thrusterDeploy = 0;
        this.stowedPackMesh.visible = true;
        this.bootPacksCompleted++;
        this.state = 'NOSE_DIVE_FREEFALL';
        this.stateTimer = 0;
      }
    } else if (this.state === 'TOUCHDOWN_REPACK_BOOT') {
      this.thrustersActive = false;
      const pRes = this.parachute.update(time, dt, 'RETRACTING', 0, 0, Math.abs(this.groundSpeed), false);
      this.bootOpen = pRes.bootOpen;
      this.chuteScale = pRes.deployFraction;
      this.chutePhase = pRes.phase;
      this.stowedPackMesh.visible = pRes.stowPackVisible;
      this.thrusterDeploy = Math.max(0, 1.0 - this.parachute.retractProgress * 1.5);

      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 8));
      this.roll = THREE.MathUtils.lerp(this.roll, 0, Math.min(1, dt * 8));
      this.groundSpeed = THREE.MathUtils.lerp(this.groundSpeed, throttle * 20, Math.min(1, dt * 2.4));
      this.yaw += steer * 1.9 * dt;
      this.pos.x += Math.sin(this.yaw) * this.groundSpeed * dt;
      this.pos.z += Math.cos(this.yaw) * this.groundSpeed * dt;
      this.pos.y = Math.max(0, getIslandHeight(this.pos.x, this.pos.z));
      this.vel.set(Math.sin(this.yaw) * this.groundSpeed, 0, Math.cos(this.yaw) * this.groundSpeed);

      if (pRes.fullyPacked) {
        this.bootOpen = 0;
        this.chuteScale = 0;
        this.thrusterDeploy = 0;
        this.stowedPackMesh.visible = true;
        this.bootPacksCompleted++;
        this.state = 'GROUND_DRIVE';
        this.stateTimer = 0;
      }
    } else {
      this.thrustersActive = false;
      this.thrusterDeploy = THREE.MathUtils.lerp(this.thrusterDeploy, 0, Math.min(1, dt * 10));
      const pRes = this.parachute.update(time, dt, 'STOWED', 0, 0, Math.abs(this.groundSpeed), false);
      this.bootOpen = pRes.bootOpen;
      this.chutePhase = pRes.phase;
      this.stowedPackMesh.visible = true;
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 8));
      this.roll = THREE.MathUtils.lerp(this.roll, -steer * 0.08, Math.min(1, dt * 8));

      const maxSpd = turbo ? 40.0 : 28.0;
      const accel = throttle !== 0 ? throttle * (turbo ? 38.0 : 24.0) : -this.groundSpeed * 3.0;
      this.groundSpeed = THREE.MathUtils.clamp(this.groundSpeed + accel * dt, -14.0, maxSpd);
      const turnDir = this.groundSpeed >= -0.2 ? 1 : -1;
      this.yaw += steer * 2.1 * turnDir * Math.min(1, Math.abs(this.groundSpeed) / 6.0 + 0.25) * dt;

      this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.groundSpeed * dt, -240, 240);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.groundSpeed * dt, -240, 240);
      this.pos.y = Math.max(0, getIslandHeight(this.pos.x, this.pos.z));
      this.vel.set(Math.sin(this.yaw) * this.groundSpeed, 0, Math.cos(this.yaw) * this.groundSpeed);
    }

    const accY = (this.vel.y - prevVelY) / Math.max(0.001, dt);
    this.gForce = THREE.MathUtils.lerp(this.gForce, 1.0 + accY / 9.81, Math.min(1, dt * 6));

    this.root.position.copy(this.pos);
    this.chassisPivot.rotation.order = 'YXZ';
    this.chassisPivot.rotation.set(this.pitch, this.yaw, this.roll);
    this.bootLidPivot.rotation.x = this.bootOpen * 1.52;

    // Anchor cloth canopy cleanly to the boot exit with gentle aerodynamic pendulum sway (NO rigid box scaling!)
    this.chuteAnchor.rotation.order = 'YXZ';
    this.chuteAnchor.rotation.set(
      this.pitch * 0.30 + Math.sin(time * 2.2) * 0.035 * this.chuteScale,
      this.yaw,
      this.roll * 0.58 + Math.cos(time * 1.9) * 0.042 * this.chuteScale
    );

    this.applyUnderbodyMechanismPose(time, dt, throttle, steer, turbo);

    const onGround = this.state === 'GROUND_DRIVE' || this.state === 'TOUCHDOWN_REPACK_BOOT';
    const wheelRate = onGround
      ? this.groundSpeed * 1.6
      : (this.thrustersActive ? (14.0 + Math.max(0, throttle) * 24.0) : 2.5);
    for (const w of this.wheels) w.rotation.x += wheelRate * dt;
    // Front wheels ONLY steer on the ground! In mid-air, wheels stay locked dead-straight (0 rad)
    // because the 4 underbody rocket thrusters steer the car!
    const targetWheelSteer = onGround ? steer * 0.45 : 0.0;
    for (const p of this.frontPivots) p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, targetWheelSteer, Math.min(1, dt * 12));
    for (const fl of this.exhaustFlames) {
      fl.visible = throttle > 0 || turbo;
      if (fl.visible) fl.scale.set(1, 0.8 + Math.sin(time * 36) * 0.35, 1);
    }
  }

  evaluateLandingZone() {
    if (!this.world || !this.world.dropZones) return;
    let best = null, bestDist = Infinity;
    for (const dz of this.world.dropZones) {
      const d = Math.hypot(this.pos.x - dz.x, this.pos.z - dz.z);
      if (d < bestDist) { bestDist = d; best = dz; }
    }
    if (best) {
      this.lastLandingZone = {
        name: best.name,
        distanceM: +bestDist.toFixed(1),
        bullseye: bestDist <= best.radius
      };
    }
  }
}

/**
 * ALLIED MULTI-VEHICLE SKY-DROP SQUADRON (5 AI Vehicles Jumping Out of the Giant Cargo Plane With You!)
 * Parked alongside & ahead of the player in the 3-lane Super-Lifter hold -> drive out the massive ramp
 * in staggered formation -> freefall through the realistic cumulus clouds -> deploy parachutes & underbody
 * thrusters -> repack chutes into their boots on touchdown and spread across the island!
 */
export class AllySquadDropSystem {
  constructor(scene, cargoPlane) {
    this.scene = scene;
    this.cargoPlane = cargoPlane;
    this.root = new THREE.Group();
    this.root.name = 'AllySquadDropSystem';
    scene.add(this.root);

    const specs = [
      { laneX: -4.6, startZ:  8.5, delay: 0.7, paint: 0x8f7d58, stripe: 0x2685d9, deployAlt: 540, targetX: -38, targetZ:  45 },
      { laneX:  4.6, startZ:  8.5, delay: 1.5, paint: 0x45586d, stripe: 0xf0b224, deployAlt: 495, targetX:  42, targetZ:  30 },
      { laneX:  0.0, startZ:  5.5, delay: 2.3, paint: 0x7d3a2c, stripe: 0x24c778, deployAlt: 440, targetX:   8, targetZ:  18 },
      { laneX: -4.6, startZ: -3.5, delay: 3.4, paint: 0x5c6369, stripe: 0xd94228, deployAlt: 380, targetX: -62, targetZ: 105 },
      { laneX:  4.6, startZ: -3.5, delay: 4.3, paint: 0x4f6845, stripe: 0x42c2f5, deployAlt: 330, targetX:  82, targetZ: -25 }
    ];

    this.allies = [];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const vRoot = new THREE.Group();
      const rig = buildDetailedTacticalChassis(sp.paint, false);
      vRoot.add(rig.chassisPivot);

      // Compact underbody thruster glow cones for each AI ally when gliding!
      const glowGroup = new THREE.Group();
      const flMat = new THREE.MeshBasicMaterial({ color: 0xff8528 });
      for (const [nx, nz] of [[-0.75, 0.8], [0.75, 0.8], [-0.75, -0.9], [0.75, -0.9]]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.85, 6), flMat);
        cone.rotation.x = Math.PI;
        cone.position.set(nx, -0.65, nz);
        glowGroup.add(cone);
      }
      glowGroup.visible = false;
      rig.chassisPivot.add(glowGroup);

      const parachute = new RealisticParachuteSystem(sp.stripe, false);
      rig.chassisPivot.add(parachute.bootMechGroup);
      const chuteAnchor = parachute.canopyAnchor;
      vRoot.add(chuteAnchor);

      this.root.add(vRoot);
      this.allies.push({
        id: i,
        spec: sp,
        root: vRoot,
        rig,
        glowGroup,
        parachute,
        chuteAnchor,
        state: 'IN_CARGO_BAY',
        timer: 0,
        localZ: sp.startZ,
        baySpeed: 0,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: 0,
        pitch: 0,
        roll: 0,
        chuteScale: 0,
        bootOpen: 0
      });
    }

    this.alliesLaunched = 0;
    this.resetAll();
  }

  resetAll() {
    this.alliesLaunched = 0;
    for (const a of this.allies) {
      a.state = 'IN_CARGO_BAY';
      a.timer = 0;
      a.localZ = a.spec.startZ;
      a.baySpeed = 0;
      a.yaw = 0;
      a.pitch = 0;
      a.roll = 0;
      a.chuteScale = 0;
      a.bootOpen = 0;
      a.parachute.resetStowed();
      a.glowGroup.visible = false;
      a.rig.stowedPackMesh.visible = true;
      a.rig.bootLidPivot.rotation.x = 0;
      this.syncAllyToPlane(a);
    }
  }

  syncAllyToPlane(a) {
    this.cargoPlane.root.updateMatrixWorld(true);
    const ly = this.cargoPlane.getLocalFloorY(a.localZ);
    const wp = new THREE.Vector3(a.spec.laneX, ly, a.localZ).applyMatrix4(this.cargoPlane.root.matrixWorld);
    a.pos.copy(wp);
    a.root.position.copy(wp);
    const onRamp = a.localZ > this.cargoPlane.rampHingeZ;
    a.rig.chassisPivot.rotation.set(onRamp ? this.cargoPlane.rampPivot.rotation.x : 0, 0, this.cargoPlane.root.rotation.z);
  }

  update(time, dt) {
    const launchZ = this.cargoPlane.rampHingeZ + this.cargoPlane.rampLength - 0.5;
    for (const a of this.allies) {
      a.timer += dt;

      if (a.state === 'IN_CARGO_BAY') {
        if (this.cargoPlane.rampOpen >= 0.72 && a.timer >= a.spec.delay) {
          a.baySpeed = Math.min(24.0, a.baySpeed + 18.0 * dt);
          a.localZ += a.baySpeed * dt;
          for (const w of a.rig.wheels) w.rotation.x += a.baySpeed * 1.5 * dt;
          for (const fl of a.rig.exhaustFlames) fl.visible = true;
        }
        this.syncAllyToPlane(a);
        if (a.localZ > launchZ) {
          a.state = 'NOSE_DIVE_FREEFALL';
          a.timer = 0;
          a.vel.set((a.spec.laneX) * 0.65, -7.5, 16.0);
          this.alliesLaunched++;
        }
        continue;
      }

      const groundY = Math.max(0.0, getIslandHeight(a.pos.x, a.pos.z));
      if (a.state === 'NOSE_DIVE_FREEFALL') {
        a.vel.y = Math.max(-78.0, a.vel.y - 23.0 * dt);
        a.pos.addScaledVector(a.vel, dt);
        a.pitch = THREE.MathUtils.lerp(a.pitch, 0.85, Math.min(1, dt * 3.0));
        if (a.pos.y <= a.spec.deployAlt) {
          a.state = 'PARACHUTE_GLIDE';
          a.timer = 0;
          a.parachute.beginDeploy();
        }
      } else if (a.state === 'PARACHUTE_GLIDE') {
        const dx = a.spec.targetX - a.pos.x;
        const dz = a.spec.targetZ - a.pos.z;
        const desiredYaw = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(desiredYaw - a.yaw), Math.cos(desiredYaw - a.yaw));
        a.yaw += THREE.MathUtils.clamp(diff, -1.2 * dt, 1.2 * dt);

        const pRes = a.parachute.update(time, dt, 'DEPLOYING_OR_GLIDING', THREE.MathUtils.clamp(diff, -1, 1), 0, a.vel.length(), false);
        a.bootOpen = pRes.bootOpen;
        a.chuteScale = pRes.deployFraction;
        a.rig.stowedPackMesh.visible = pRes.stowPackVisible;
        a.glowGroup.visible = true;

        a.vel.x = THREE.MathUtils.lerp(a.vel.x, Math.sin(a.yaw) * 20.0, Math.min(1, dt * 2.5));
        a.vel.z = THREE.MathUtils.lerp(a.vel.z, Math.cos(a.yaw) * 20.0, Math.min(1, dt * 2.5));
        a.vel.y = THREE.MathUtils.lerp(a.vel.y, -10.5, Math.min(1, dt * 4.5));
        a.pos.addScaledVector(a.vel, dt);
        a.pitch = THREE.MathUtils.lerp(a.pitch, -0.05, Math.min(1, dt * 4.0));
        a.roll = THREE.MathUtils.lerp(a.roll, -diff * 0.25, Math.min(1, dt * 4.0));

        if (a.pos.y <= groundY) {
          a.pos.y = groundY;
          a.vel.y = 0;
          a.glowGroup.visible = false;
          a.parachute.beginRetract();
          a.state = 'TOUCHDOWN_PACK';
          a.timer = 0;
        }
      } else if (a.state === 'TOUCHDOWN_PACK') {
        const pRes = a.parachute.update(time, dt, 'RETRACTING', 0, 0, 9.0, false);
        a.bootOpen = pRes.bootOpen;
        a.chuteScale = pRes.deployFraction;
        a.rig.stowedPackMesh.visible = pRes.stowPackVisible;
        a.pitch = THREE.MathUtils.lerp(a.pitch, 0, Math.min(1, dt * 8));
        a.roll = THREE.MathUtils.lerp(a.roll, 0, Math.min(1, dt * 8));
        a.pos.x += Math.sin(a.yaw) * 9.0 * dt;
        a.pos.z += Math.cos(a.yaw) * 9.0 * dt;
        a.pos.y = Math.max(0, getIslandHeight(a.pos.x, a.pos.z));
        if (pRes.fullyPacked) {
          a.state = 'GROUND_PATROL';
          a.bootOpen = 0;
          a.chuteScale = 0;
        }
      } else {
        a.yaw += 0.22 * dt;
        a.pos.x = THREE.MathUtils.clamp(a.pos.x + Math.sin(a.yaw) * 10.5 * dt, -180, 180);
        a.pos.z = THREE.MathUtils.clamp(a.pos.z + Math.cos(a.yaw) * 10.5 * dt, -180, 180);
        a.pos.y = Math.max(0, getIslandHeight(a.pos.x, a.pos.z));
      }

      a.root.position.copy(a.pos);
      a.rig.chassisPivot.rotation.order = 'YXZ';
      a.rig.chassisPivot.rotation.set(a.pitch, a.yaw, a.roll);
      a.rig.bootLidPivot.rotation.x = a.bootOpen * 1.50;
      a.chuteAnchor.rotation.set(0, a.yaw, a.roll * 0.5);
      for (const w of a.rig.wheels) w.rotation.x += dt * 14;
    }
  }
}
