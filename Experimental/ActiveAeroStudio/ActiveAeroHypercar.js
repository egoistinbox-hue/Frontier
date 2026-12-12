import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Dynamic Sleek Billet Hydraulic Actuator (Dark Anodized Cylinder + Brushed Chrome Piston + Bronze Pins)
 */
function createAeroHydraulicActuator(rootContainer, radius = 0.022, mats) {
  const grp = new THREE.Group();
  rootContainer.add(grp);

  const bPiv = new THREE.Group();
  const rPiv = new THREE.Group();
  grp.add(bPiv, rPiv);

  const pinGeo = new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, radius * 2.5, 10);
  pinGeo.rotateZ(Math.PI * 0.5);
  bPiv.add(new THREE.Mesh(pinGeo, mats.bronze));
  rPiv.add(new THREE.Mesh(pinGeo, mats.bronze));

  const bGeo = new THREE.CylinderGeometry(radius, radius, 1, 12);
  bGeo.rotateX(Math.PI * 0.5); bGeo.translate(0, 0, 0.5);
  const barrel = new THREE.Mesh(bGeo, mats.billet);
  bPiv.add(barrel);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.24, radius * 1.24, 0.028, 12), mats.bronze);
  collar.rotation.x = Math.PI * 0.5;
  bPiv.add(collar);

  const rGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 1, 12);
  rGeo.rotateX(Math.PI * 0.5); rGeo.translate(0, 0, 0.5);
  const rod = new THREE.Mesh(rGeo, mats.chrome);
  rPiv.add(rod);

  return {
    connect(vA, vB) {
      const dist = Math.max(0.06, vA.distanceTo(vB));
      const bLen = Math.max(0.05, dist * 0.54);
      const rLen = Math.max(0.05, dist * 0.62);
      const wA = vA.clone().applyMatrix4(rootContainer.matrixWorld);
      const wB = vB.clone().applyMatrix4(rootContainer.matrixWorld);
      bPiv.position.copy(vA); bPiv.lookAt(wB);
      barrel.scale.set(1, 1, bLen); collar.position.z = bLen;
      rPiv.position.copy(vB); rPiv.lookAt(wA);
      rod.scale.set(1, 1, rLen);
    }
  };
}

/**
 * Helper: Sculpted Asymmetric Cambered NACA-Style Carbon Airfoil Geometry (Extruded Profile!)
 */
function createAirfoilGeometry(span, chord, thickness, camber = 0.03) {
  const shape = new THREE.Shape();
  const steps = 18;
  // Upper surface (leading edge x=+chord/2 -> trailing edge x=-chord/2)
  shape.moveTo(chord * 0.5, 0);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = chord * (0.5 - t);
    const yt = 5 * thickness * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1015 * t * t * t * t);
    const yc = -camber * Math.sin(t * Math.PI); // inverted airfoil for downforce!
    shape.lineTo(x, yc + yt * 0.65);
  }
  // Lower surface back to leading edge
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const x = chord * (0.5 - t);
    const yt = 5 * thickness * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t * t * t - 0.1015 * t * t * t * t);
    const yc = -camber * Math.sin(t * Math.PI);
    shape.lineTo(x, yc - yt * 1.15);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  // Orient so span is along X [-span/2..+span/2], chord along Z [+chord/2 rounded leading edge .. -chord/2 sharp trailing edge], thickness along Y
  geo.translate(0, 0, -span * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * BUILDS AN AAA HYPERCAR WITH FULL MULTI-AXIS HYDRAULIC ACTIVE AERO:
 *   1. Dual-Pylon Telescoping + Tilting Hydraulic Rear Wing & Split Independent Airbrake Flaps
 *   2. 4x Independently Variable Front Carbon Canards (Upper + Lower Left/Right) on Micro-Billet Rotary Servos
 *   3. 2x Front Hood Active Aero Flaps (Pagani Huayra style)
 *   4. Glowing Carbon-Ceramic Brake Discs + Active LED Brake Lightbar + Suspension Dive/Squat/Roll!
 */
export function buildActiveAeroHypercar() {
  const root = new THREE.Group();
  root.name = 'ActiveAeroHypercar';

  const chassis = new THREE.Group();
  root.add(chassis);

  const mats = {
    paint:      new THREE.MeshStandardMaterial({ color: 0xc91e24, roughness: 0.16, metalness: 0.72 }),
    carbon:     new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.26, metalness: 0.52 }),
    carbonMatte:new THREE.MeshStandardMaterial({ color: 0x1d2229, roughness: 0.42, metalness: 0.40 }),
    glass:      new THREE.MeshStandardMaterial({ color: 0x091420, roughness: 0.06, metalness: 0.96 }),
    billet:     new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.26, metalness: 0.88 }),
    chrome:     new THREE.MeshStandardMaterial({ color: 0xe6eef6, roughness: 0.12, metalness: 0.97 }),
    bronze:     new THREE.MeshStandardMaterial({ color: 0xd48d2a, roughness: 0.28, metalness: 0.80 }),
    tire:       new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.88 }),
    rim:        new THREE.MeshStandardMaterial({ color: 0x8e98a6, roughness: 0.22, metalness: 0.90 }),
    caliper:    new THREE.MeshStandardMaterial({ color: 0xeb9c16, roughness: 0.30, metalness: 0.65 }),
    brakeDisc:  new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.42, metalness: 0.85, emissive: 0xff3a00, emissiveIntensity: 0.0 }),
    headlight:  new THREE.MeshStandardMaterial({ color: 0xf4fcff, emissive: 0xdaf4ff, emissiveIntensity: 2.2 }),
    taillight:  new THREE.MeshStandardMaterial({ color: 0xff2218, emissive: 0xff1a12, emissiveIntensity: 1.5 }),
    aeroEdge:   new THREE.MeshStandardMaterial({ color: 0x29c8ff, emissive: 0x16aaff, emissiveIntensity: 0.9 })
  };

  // =========================================================================
  // 1. SCULPTED AERODYNAMIC HYPERCAR BODY (4.76m L × 2.08m W × 1.14m H)
  // =========================================================================
  // Carbon Underbody Venturi Floor & Front Splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.065, 4.74), mats.carbon);
  splitter.position.set(0, 0.15, 0.02);
  splitter.castShadow = true; splitter.receiveShadow = true;
  chassis.add(splitter);

  // Rear Venturi Diffuser Fins
  for (const dx of [-0.62, -0.32, 0, 0.32, 0.62]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.72), mats.carbon);
    fin.position.set(dx, 0.22, -2.06);
    fin.rotation.x = 0.22;
    chassis.add(fin);
  }

  // Sculpted Main Wedge Fuselage (Extruded side profile for sleek organic hypercar silhouette!)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.34, 0.18);
  bodyShape.lineTo( 2.38, 0.16); // sharp nose splitter
  bodyShape.lineTo( 2.22, 0.44); // low wedge nose
  bodyShape.lineTo( 1.25, 0.68); // hood crest
  bodyShape.lineTo( 0.45, 1.08); // sleek windshield rake
  bodyShape.lineTo(-0.55, 1.10); // teardrop roof
  bodyShape.lineTo(-1.75, 0.80); // fastback engine deck
  bodyShape.lineTo(-2.30, 0.74); // rear kammback lip
  bodyShape.lineTo(-2.34, 0.18);

  const centerBodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.54, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.09, bevelSegments: 4
  });
  centerBodyGeo.translate(0, 0, -0.77);
  centerBodyGeo.rotateY(-Math.PI * 0.5);
  const centerBody = new THREE.Mesh(centerBodyGeo, mats.paint);
  centerBody.castShadow = true; centerBody.receiveShadow = true;
  chassis.add(centerBody);

  // Muscular Wide Front & Rear Fender Haunches (2.06m full track!)
  for (const side of [-1, 1]) {
    // Front fender haunch
    const fFender = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 1.85), mats.paint);
    fFender.position.set(side * 0.80, 0.46, 1.32);
    fFender.castShadow = true;
    chassis.add(fFender);

    // Front fender nose taper
    const fSlope = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.85), mats.paint);
    fSlope.position.set(side * 0.80, 0.52, 1.98);
    fSlope.rotation.x = 0.28;
    chassis.add(fSlope);

    // Sculpted Carbon Side Aero Skirt + Air Intake Duct
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 1.95), mats.carbon);
    skirt.position.set(side * 0.88, 0.30, 0.0);
    chassis.add(skirt);

    // Wide Rear Haunch Fender
    const rFender = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.54, 1.85), mats.paint);
    rFender.position.set(side * 0.81, 0.52, -1.35);
    rFender.castShadow = true;
    chassis.add(rFender);

    // Sharp LED Headlights
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.22), mats.headlight);
    hl.position.set(side * 0.74, 0.55, 2.26);
    hl.rotation.y = side * 0.22;
    chassis.add(hl);
  }

  // Wrap-around Jet-Fighter Smoked Glass Canopy
  const canopyGeo = new THREE.SphereGeometry(0.76, 24, 16);
  canopyGeo.scale(0.95, 0.54, 1.55);
  const canopy = new THREE.Mesh(canopyGeo, mats.glass);
  canopy.position.set(0, 0.82, 0.10);
  canopy.castShadow = true;
  chassis.add(canopy);

  // Carbon Engine Bay Louver Spine
  const engineSpine = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 1.25), mats.carbon);
  engineSpine.position.set(0, 0.84, -1.18);
  engineSpine.rotation.x = -0.16;
  chassis.add(engineSpine);

  // Full-Width Active LED Tail & Airbrake Lightbar + Quad Titanium Exhausts
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.065, 0.06), mats.taillight);
  tailBar.position.set(0, 0.68, -2.35);
  chassis.add(tailBar);

  for (const ex of [-0.26, -0.10, 0.10, 0.26]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.18, 12), mats.chrome);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(ex, 0.42, -2.36);
    chassis.add(pipe);
  }

  // --- WHEELS + GLOWING CARBON-CERAMIC BRAKE DISCS ---
  const wheels = [];
  const frontWheelPivots = [];
  const wheelCoords = [
    [-0.95, 1.44, true, 0.35], [0.95, 1.44, true, 0.35],
    [-0.98, -1.40, false, 0.37], [0.98, -1.40, false, 0.37]
  ];
  for (const [wx, wz, isFront, rad] of wheelCoords) {
    const piv = new THREE.Group();
    piv.position.set(wx, rad, wz);
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.31, 24), mats.tire);
    tire.rotation.z = Math.PI * 0.5; tire.castShadow = true;
    wg.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.68, rad * 0.68, 0.325, 16), mats.rim);
    rim.rotation.z = Math.PI * 0.5;
    wg.add(rim);

    // 5-Spoke forged supercar wheel pattern
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.335, rad * 1.24, 0.042), mats.billet);
      sp.rotation.x = (s / 5) * Math.PI;
      wg.add(sp);
    }

    // Glowing Carbon-Ceramic Brake Rotor & Caliper (visibly glows molten orange under Hard Braking!)
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.58, rad * 0.58, 0.05, 20), mats.brakeDisc);
    disc.rotation.z = Math.PI * 0.5;
    disc.position.x = -Math.sign(wx) * 0.04;
    wg.add(disc);

    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.12, rad * 0.52, 0.16), mats.caliper);
    cal.position.set(-Math.sign(wx) * 0.03, 0.02, isFront ? -rad * 0.42 : rad * 0.42);
    piv.add(cal);

    piv.add(wg);
    root.add(piv);
    wheels.push(wg);
    if (isFront) frontWheelPivots.push(piv);
  }

  // =========================================================================
  // 2. HYDRAULIC ACTIVE REAR SPOILER / AIRBRAKE WING (PURE X-AXIS ANGLE ONLY!)
  //    Fixed CNC billet swan-neck pylons + dual hydraulic pitch rams!
  //    Spoiler NEVER shifts position or tilts sideways — it ONLY rotates around
  //    the wheel rotation axis (X-axis pitch angle: -4° DRS -> +16° High-Speed -> +62° Airbrake)!
  // =========================================================================
  for (const side of [-1, 1]) {
    // Recessed Billet Deck Mount Base
    const well = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.44), mats.billet);
    well.position.set(side * 0.58, 0.79, -1.96);
    chassis.add(well);

    // Rigid Swept CNC Billet Upright Pylon (fixed aerodynamic height, zero vertical shift!)
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.22), mats.billet);
    pylon.position.set(side * 0.58, 0.94, -2.02);
    pylon.rotation.x = -0.22;
    pylon.castShadow = true;
    chassis.add(pylon);

    // Precision Bronze Main Hinge Pin (aligned straight along the X-axis — wheel rotation axis!)
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 12), mats.bronze);
    hingePin.rotation.z = Math.PI * 0.5;
    hingePin.position.set(side * 0.58, 1.08, -2.06);
    chassis.add(hingePin);
  }

  // Fixed Wing Pivot Carrier (pure X-axis rotation ONLY — zero translation, zero Z-roll, zero Y-yaw!)
  const rearWingCarrier = new THREE.Group();
  rearWingCarrier.name = 'HydraulicRearWingCarrier';
  rearWingCarrier.position.set(0, 1.08, -2.06);
  chassis.add(rearWingCarrier);

  // Main Carbon Cambered Airfoil Blade (rotates ONLY along X-axis: -4° DRS -> +16° Optimal -> +62° Airbrake!)
  const rearWingPitchPivot = new THREE.Group();
  rearWingCarrier.add(rearWingPitchPivot);

  const mainBlade = new THREE.Mesh(createAirfoilGeometry(1.98, 0.38, 0.054, 0.028), mats.carbon);
  mainBlade.position.set(0, 0.02, -0.04);
  mainBlade.castShadow = true;
  rearWingPitchPivot.add(mainBlade);

  // Subtle cyan trailing-edge aero trim strip
  const mainEdge = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.014, 0.02), mats.aeroEdge);
  mainEdge.position.set(0, 0.028, -0.225);
  rearWingPitchPivot.add(mainEdge);

  // Sculpted Carbon Wing Endplates (Left & Right)
  for (const side of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.24, 0.56), mats.carbon);
    ep.position.set(side * 1.00, 0.00, -0.06);
    ep.castShadow = true;
    rearWingPitchPivot.add(ep);
    const epAccent = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.025, 0.48), mats.paint);
    epAccent.position.set(side * 1.00, 0.08, -0.06);
    rearWingPitchPivot.add(epAccent);

    // Billet CNC Pivot Clevis Brackets under the wing blade
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.28), mats.billet);
    mount.position.set(side * 0.58, -0.04, -0.04);
    rearWingPitchPivot.add(mount);
  }

  // INDEPENDENT SPLIT LEFT & RIGHT TRAILING ACTIVE FLAPS (Driver POV: +X = Left, -X = Right)
  const rearFlapL = new THREE.Group();
  const rearFlapR = new THREE.Group();
  rearFlapL.position.set( 0.48, 0.035, -0.23);
  rearFlapR.position.set(-0.48, 0.035, -0.23);
  rearWingPitchPivot.add(rearFlapL, rearFlapR);

  const flapGeo = createAirfoilGeometry(0.92, 0.16, 0.028, 0.014);
  const flapMeshL = new THREE.Mesh(flapGeo, mats.carbonMatte); flapMeshL.position.z = -0.08; rearFlapL.add(flapMeshL);
  const flapMeshR = new THREE.Mesh(flapGeo, mats.carbonMatte); flapMeshR.position.z = -0.08; rearFlapR.add(flapMeshR);

  // 2 Heavy-Duty Hydraulic Pitch/Airbrake Cylinders driving pure X-axis rotation of the Rear Wing!
  const rearPitchHydL = createAeroHydraulicActuator(chassis, 0.028, mats);
  const rearPitchHydR = createAeroHydraulicActuator(chassis, 0.028, mats);

  // =========================================================================
  // 3. VARIABLE FRONT CANARDS (4x INDEPENDENT CARBON CANARDS — PURE X-AXIS ONLY!)
  //    Upper & Lower Left/Right front bumper cheek dive-planes on horizontal X-axis billet axles!
  //    NEVER tilt sideways (rotation.z = 0) and NEVER yaw/sweep (rotation.y = 0):
  //    They ONLY rotate along the wheel rotation direction (X-axis angle of attack)!
  // =========================================================================
  function buildVariableCanard(side, yPos, zPos, width, chord, name) {
    const baseMount = new THREE.Group();
    baseMount.name = name;
    baseMount.position.set(side * 0.99, yPos, zPos);
    chassis.add(baseMount);

    // Visible CNC Billet Rotary Hydraulic Servo Housing aligned straight along the X-axis!
    const servo = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.055, 14), mats.billet);
    servo.rotation.z = Math.PI * 0.5;
    baseMount.add(servo);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.075, 10), mats.bronze);
    pin.rotation.z = Math.PI * 0.5;
    baseMount.add(pin);

    // Single-axis X-pivot (exact same rotation axis as the car's spinning wheels!)
    const pitchPivot = new THREE.Group();
    baseMount.add(pitchPivot);

    // Sculpted carbon-fiber dive-plane canard blade + upturned vortex-generating winglet tip!
    const blade = new THREE.Mesh(createAirfoilGeometry(width, chord, 0.024, 0.012), mats.carbon);
    blade.position.set(side * (width * 0.5 + 0.02), 0, 0);
    blade.castShadow = true;
    pitchPivot.add(blade);

    // Sleek upturned vortex winglet tip + cyan aero accent edge!
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.095, chord * 0.88), mats.carbon);
    tip.position.set(side * (width + 0.02), 0.042, -0.02);
    pitchPivot.add(tip);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.012, 0.016), mats.aeroEdge);
    accent.position.set(side * (width * 0.5 + 0.02), 0.008, chord * 0.45);
    pitchPivot.add(accent);

    // Micro-hydraulic pushrod actuator driving pure X-axis rotation of each canard!
    const microHyd = createAeroHydraulicActuator(chassis, 0.014, mats);

    return { baseMount, pitchPivot, microHyd, side, yPos, zPos };
  }

  const canards = {
    upperL: buildVariableCanard( 1, 0.43, 2.02, 0.24, 0.26, 'CanardUpperLeft'),
    upperR: buildVariableCanard(-1, 0.43, 2.02, 0.24, 0.26, 'CanardUpperRight'),
    lowerL: buildVariableCanard( 1, 0.25, 2.16, 0.28, 0.30, 'CanardLowerLeft'),
    lowerR: buildVariableCanard(-1, 0.25, 2.16, 0.28, 0.30, 'CanardLowerRight')
  };

  // --- 4. DUAL FRONT HOOD ACTIVE AERO FLAPS (PURE X-AXIS ANGLE ONLY! +X = Left, -X = Right) ---
  const frontFlapL = new THREE.Group();
  const frontFlapR = new THREE.Group();
  frontFlapL.position.set( 0.46, 0.54, 1.76);
  frontFlapR.position.set(-0.46, 0.54, 1.76);
  chassis.add(frontFlapL, frontFlapR);

  for (const [grp] of [[frontFlapL], [frontFlapR]]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.34), mats.carbon);
    fl.position.set(0, 0.012, -0.17);
    fl.castShadow = true;
    grp.add(fl);
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), mats.bronze);
    hinge.rotation.z = Math.PI * 0.5;
    grp.add(hinge);
  }
  const frontFlapHydL = createAeroHydraulicActuator(chassis, 0.014, mats);
  const frontFlapHydR = createAeroHydraulicActuator(chassis, 0.014, mats);

  // =========================================================================
  // 5. LIVE AERODYNAMIC CONTROL LAW & HYDRAULIC KINEMATICS SOLVER
  //    Inputs: speedKmh [0..360], throttle [0..1], brake [0..1], steer [-1..+1] (+1=Left, -1=Right)
  //    ALL aero surfaces rotate STRICTLY along the X-axis (wheel rotation direction) ONLY!
  // =========================================================================
  const aero = {
    wingPitch: 0.0,    // [deg]: -4 (DRS) .. +16 (High-Speed Optimal) .. +62 (Airbrake)
    flapPitchL: 0.0,   // [deg]: pure X-axis rotation
    flapPitchR: 0.0,   // [deg]: pure X-axis rotation
    canardPitchL: 0.0, // [deg]: 0 (Parked) .. +1 (Accel DRS) .. +16 (Cruise) .. +36 (Outer Turn) .. +50 (Brake)
    canardPitchR: 0.0,
    frontFlapL: 0.0,
    frontFlapR: 0.0,
    modeLabel: 'STOWED',
    frontDownforceKg: 0,
    rearDownforceKg: 0,
    dragKg: 0
  };

  function updateAero(speedKmh, throttle, brake, steer, dt = 1 / 60) {
    const turnAbs = Math.abs(steer);
    const turnLeft = Math.max(0, steer);   // +1 turning Left  -> Right side is OUTSIDE tire!
    const turnRight = Math.max(0, -steer); // -1 turning Right -> Left side is OUTSIDE tire!

    let tgtWingPitch = 0.0;
    let tgtFlapL = 0.0, tgtFlapR = 0.0;
    let tgtCanPitchL = 0.0, tgtCanPitchR = 0.0;
    let tgtFrontFlapL = 0.0, tgtFrontFlapR = 0.0;

    if (brake > 0.15 && speedKmh > 35) {
      // --- HARD BRAKING AIRBRAKE MODE (PURE X-AXIS ANGLE: 62° WING + 50° CANARDS!) ---
      const b = THREE.MathUtils.clamp(brake, 0, 1);
      tgtWingPitch = 62.0 * b;
      tgtFlapL = 18.0 * b;
      tgtFlapR = 18.0 * b;
      tgtCanPitchL = 50.0 * b;
      tgtCanPitchR = 50.0 * b;
      tgtFrontFlapL = 44.0 * b;
      tgtFrontFlapR = 44.0 * b;
      aero.modeLabel = 'FULL HYDRAULIC AIRBRAKE (62° WING · 50° CANARDS)';
    } else if (speedKmh < 45 && turnAbs < 0.1) {
      // --- PARKED / LOW SPEED (NEUTRAL 0° ANGLE!) ---
      aero.modeLabel = 'PARKED / LOW-SPEED NEUTRAL (0°)';
    } else if (turnAbs > 0.15 && speedKmh > 50) {
      // --- HIGH-SPEED CORNERING (PURE X-AXIS DIFFERENTIAL ANGLES — ZERO TILT!) ---
      const cFactor = THREE.MathUtils.clamp((speedKmh - 40) / 160, 0.35, 1.0);
      tgtWingPitch = 22.0 * cFactor; // Deeper downforce angle along X-axis, zero sideways roll!
      // Split rear flaps vary pure X-axis angle for corner balance
      tgtFlapL = (8 + turnLeft * 18 - turnRight * 4) * cFactor;
      tgtFlapR = (8 + turnRight * 18 - turnLeft * 4) * cFactor;

      // Variable Canards rotate PURELY along the wheel X-axis:
      // OUTSIDE corner canards pitch steeper (+36°) for front turn-in grip; INSIDE flatten (+6°)!
      tgtCanPitchL = (6 + turnRight * 30 + turnLeft * 2) * cFactor;
      tgtCanPitchR = (6 + turnLeft  * 30 + turnRight * 2) * cFactor;

      tgtFrontFlapL = (turnRight * 26 + turnLeft * 4) * cFactor;
      tgtFrontFlapR = (turnLeft  * 26 + turnRight * 4) * cFactor;
      aero.modeLabel = steer > 0
        ? 'CORNERING LEFT — RIGHT CANARDS +36° · LEFT +8° (PURE X-AXIS)'
        : 'CORNERING RIGHT — LEFT CANARDS +36° · RIGHT +8° (PURE X-AXIS)';
    } else if (throttle > 0.65 && speedKmh > 250) {
      // --- EXTREME ACCELERATION / TOP-SPEED DRS LOW-DRAG MODE (> 250 km/h) ---
      tgtWingPitch = -4.0; // Flat low-drag DRS angle along X-axis!
      tgtFlapL = -4.0;
      tgtFlapR = -4.0;
      tgtCanPitchL = 1.0;  // Canards pitched flat into the wind for minimum drag!
      tgtCanPitchR = 1.0;
      aero.modeLabel = 'TOP-SPEED DRS LOW-DRAG (-4° WING · 1° CANARDS)';
    } else {
      // --- HIGH-SPEED OPTIMAL SPOILER ANGLE (PERFECT DOWNFORCE-TO-DRAG BALANCE!) ---
      const hs = THREE.MathUtils.clamp((speedKmh - 45) / 175, 0.25, 1.0);
      tgtWingPitch = 6.0 + hs * 10.0;  // Optimal +16° high-speed downforce angle!
      tgtFlapL = 4.0 + hs * 8.0;
      tgtFlapR = 4.0 + hs * 8.0;
      tgtCanPitchL = 6.0 + hs * 11.0;  // Optimal +17° front vortex balance!
      tgtCanPitchR = 6.0 + hs * 11.0;
      tgtFrontFlapL = hs * 8.0;
      tgtFrontFlapR = hs * 8.0;
      aero.modeLabel = throttle > 0.4
        ? 'ACCELERATING — DYNAMIC SPEED-TRACKED AERO ANGLE'
        : 'HIGH-SPEED OPTIMAL SPOILER POSITION (+16° WING · +17° CANARDS)';
    }

    // Fast responsive hydraulic slew rate (airbrake deploys in ~0.22s!)
    const slew = (brake > 0.2 ? 12.0 : 6.5) * dt;
    aero.wingPitch    = THREE.MathUtils.lerp(aero.wingPitch,    tgtWingPitch,  slew);
    aero.flapPitchL   = THREE.MathUtils.lerp(aero.flapPitchL,   tgtFlapL,      slew);
    aero.flapPitchR   = THREE.MathUtils.lerp(aero.flapPitchR,   tgtFlapR,      slew);
    aero.canardPitchL = THREE.MathUtils.lerp(aero.canardPitchL, tgtCanPitchL,  slew);
    aero.canardPitchR = THREE.MathUtils.lerp(aero.canardPitchR, tgtCanPitchR,  slew);
    aero.frontFlapL   = THREE.MathUtils.lerp(aero.frontFlapL,   tgtFrontFlapL, slew);
    aero.frontFlapR   = THREE.MathUtils.lerp(aero.frontFlapR,   tgtFrontFlapR, slew);

    // Realistic chassis pitch dive/squat + outward centrifugal corner body roll!
    // (+Z forward, +X driver's Left: turning Left steer=+1 pushes weight to Right -X => +Z roll dips -X down!)
    const pitchSusp = (brake * 0.024) - (throttle * 0.014);
    const rollSusp  = steer * 0.022 * THREE.MathUtils.clamp(speedKmh / 180, 0, 1);
    chassis.rotation.x = THREE.MathUtils.lerp(chassis.rotation.x, pitchSusp, 8 * dt);
    chassis.rotation.z = THREE.MathUtils.lerp(chassis.rotation.z, rollSusp,  8 * dt);

    // Brake disc thermal glow & brake light intensity
    mats.brakeDisc.emissiveIntensity = THREE.MathUtils.lerp(mats.brakeDisc.emissiveIntensity, brake * (speedKmh > 30 ? 3.2 : 0.4), 6 * dt);
    mats.taillight.emissiveIntensity = 1.4 + brake * 3.8;

    // --- APPLY PURE X-AXIS ROTATION ONLY TO HYDRAULIC REAR SPOILER ---
    // Positive +X rotation in Three.js right-handed space (+Z forward, +Y up):
    //   y' = y*cos(θ) - z*sin(θ)
    //   => Trailing edge (z < 0) tilts UP (+Y), Leading edge (z > 0) dips DOWN (-Y)
    //   => Oncoming wind (+Z -> -Z) slams into the TOP face for true Downforce & Airbrake Drag!
    const deg = THREE.MathUtils.DEG2RAD;
    rearWingCarrier.rotation.set(0, 0, 0);
    rearWingPitchPivot.rotation.set(aero.wingPitch * deg, 0, 0);
    rearFlapL.rotation.set(aero.flapPitchL * deg, 0, 0);
    rearFlapR.rotation.set(aero.flapPitchR * deg, 0, 0);

    // Update Rear Wing Dual Hydraulic Pitch Actuators (extend UPWARD as trailing edge pitches UP!)
    chassis.updateMatrixWorld(true);
    const invChassis = new THREE.Matrix4().copy(chassis.matrixWorld).invert();
    const toChassis = (obj, lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(obj.matrixWorld).applyMatrix4(invChassis);

    rearPitchHydL.connect(new THREE.Vector3( 0.58, 0.78, -2.18), toChassis(rearWingPitchPivot,  0.58, -0.02, -0.17));
    rearPitchHydR.connect(new THREE.Vector3(-0.58, 0.78, -2.18), toChassis(rearWingPitchPivot, -0.58, -0.02, -0.17));

    // --- APPLY PURE X-AXIS ROTATION ONLY TO ALL 4 VARIABLE FRONT CANARDS ---
    // Positive +X rotation: front edge (+Z) dips LOW, rear edge (-Z) pitches HIGH to scoop air UP and press nose DOWN!
    // Driver POV: +X (side > 0) = Left, -X (side < 0) = Right.
    for (const c of Object.values(canards)) {
      const isLeft = c.side > 0;
      const pDeg = isLeft ? aero.canardPitchL : aero.canardPitchR;
      c.pitchPivot.rotation.set(pDeg * deg, 0, 0);
      c.baseMount.updateMatrixWorld(true);
      const anchorBody = new THREE.Vector3(c.side * 0.96, c.yPos - 0.06, c.zPos - 0.16);
      const anchorBlade = toChassis(c.pitchPivot, c.side * 0.11, -0.01, -0.09);
      c.microHyd.connect(anchorBody, anchorBlade);
    }

    // --- APPLY PURE X-AXIS ROTATION ONLY TO FRONT HOOD ACTIVE FLAPS ---
    // Positive +X rotation: rear edge of hood flap (z = -0.34) lifts UP into oncoming air!
    frontFlapL.rotation.set(aero.frontFlapL * deg, 0, 0);
    frontFlapR.rotation.set(aero.frontFlapR * deg, 0, 0);
    frontFlapL.updateMatrixWorld(true);
    frontFlapR.updateMatrixWorld(true);
    frontFlapHydL.connect(new THREE.Vector3( 0.46, 0.44, 1.56), toChassis(frontFlapL, 0, -0.01, -0.22));
    frontFlapHydR.connect(new THREE.Vector3(-0.46, 0.44, 1.56), toChassis(frontFlapR, 0, -0.01, -0.22));

    // Spin wheels & steer front wheel pivots
    const vMs = speedKmh / 3.6;
    for (const w of wheels) w.rotation.x += (vMs / 0.36) * dt;
    for (const fp of frontWheelPivots) fp.rotation.y = THREE.MathUtils.lerp(fp.rotation.y, steer * 0.36, 10 * dt);

    // Compute Real-Time Physics Aero Downforce & Drag (scales with v^2!)
    const q = (vMs * vMs) * 0.0012;
    const avgCanPitch = (aero.canardPitchL + aero.canardPitchR) * 0.5;
    const avgFlap = (aero.frontFlapL + aero.frontFlapR) * 0.5;
    aero.frontDownforceKg = Math.round(q * (12 + avgCanPitch * 1.45 + avgFlap * 1.1));
    aero.rearDownforceKg  = Math.round(q * (24 + Math.max(0, aero.wingPitch) * 2.2));
    aero.dragKg           = Math.round(q * (14 + Math.pow(Math.max(0, aero.wingPitch) / 15, 1.7) * 16 + Math.pow(avgCanPitch / 20, 1.5) * 9));

    return aero;
  }

  updateAero(0, 0, 0, 0, 1 / 60);

  return {
    root,
    chassis,
    aero,
    updateAero
  };
}
