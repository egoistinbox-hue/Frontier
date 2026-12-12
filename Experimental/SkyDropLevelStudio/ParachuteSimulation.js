import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * REALISTIC CLOTH-PHYSICS + MECHANICAL PARACHUTE DEPLOYMENT & FOLDING SYSTEM
 * --------------------------------------------------------------------------
 * Replaces rigid scaled box canopies with:
 *   1. Real Boot-Mounted Mechanical Hardware:
 *      - Pneumatic drogue mortar tube + spring-loaded ejection piston
 *      - Dual motorized counter-rotating Kevlar winch drums + brass ratchet gears
 *      - 4-point steel riser yoke & quick-release shackle frame
 *      - Twin hinged accordion Z-folding paddle arms
 *      - Hydraulic top compression plate that presses the folded pack before lid latch
 *   2. Real Multi-Stage Cloth-Physics & Aerodynamic Parachute Simulation:
 *      - Deformable 7-cell cambered Ram-Air Parafoil (top skin + bottom skin + 8 vertical ribs,
 *        live per-vertex cloth deformation + traveling aero-flutter + brake-line trailing-edge deflection!)
 *      - 24 dynamic suspension lines (BufferGeometry line segments updating every frame from the
 *        exact moving boot winch shackles through the sliding Reefing Slider up to the live cloth vertices!)
 *      - Sliding Dacron Reefing Slider with 4 corner grommets (rides UP on cinch, slides DOWN on inflation!)
 *      - Mortar-fired orange Drogue Pilot Chute + whipping bridle line
 *      - Full 7-stage physical lifecycle:
 *          STOWED -> MORTAR_EJECT -> LINE_STRETCH -> SLIDER_INFLATION -> FLIGHT_CLOTH_SIM
 *          -> SLIDER_CINCH_COLLAPSE -> WINCH_ACCORDION_FOLD -> RAM_COMPRESS_LATCH
 */

const SPAN_SEGS = 28; // 7 cells x 4 segments per cell -> crisp scalloped rib seams!
const CHORD_SEGS = 8; // Leading edge to trailing edge airfoil camber resolution
const NUM_CELLS = 7;

// Precompute canonical cambered Clark-Y-inspired ram-air parafoil airfoil cross-section
function airfoilTopY(v) {
  // v in [0..1] from leading edge (0) to trailing edge (1)
  return 0.56 * Math.sin(Math.pow(v, 0.72) * Math.PI) * (1.0 - 0.12 * v);
}
function airfoilBotY(v) {
  return -0.24 * Math.sin(Math.pow(v, 0.80) * Math.PI);
}

/**
 * Builds the deformable 3D Ram-Air Parafoil Cloth Geometry (top skin + bottom skin + 8 cell ribs)
 * with per-vertex UV/stripe colors and live vertex position buffer!
 */
function createParafoilClothMesh(stripeHex = 0xd95826) {
  const cols = SPAN_SEGS + 1;   // 29
  const rows = CHORD_SEGS + 1;  // 9
  const skinVerts = cols * rows; // 261 per skin
  const ribCount = NUM_CELLS + 1; // 8 vertical cell ribs
  const ribVertsPerRib = rows * 2; // top + bottom vertex per chord station
  const totalVerts = skinVerts * 2 + ribCount * ribVertsPerRib;

  const positions = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const meta = new Float32Array(totalVerts * 4); // [uNorm(-1..1), vNorm(0..1), layer(0=top,1=bot,2=ribTop,3=ribBot), cellIndex]

  const baseCol = new THREE.Color(0xf4ead2);
  const stripeCol = new THREE.Color(stripeHex);
  const ribCol = new THREE.Color(0xdcd0b6);
  const underCol = new THREE.Color(0xe3d6bc);

  // Fill vertex metadata & per-cell tactical stripe colors
  let vi = 0;
  for (let layer = 0; layer < 2; layer++) {
    for (let r = 0; r < rows; r++) {
      const v = r / CHORD_SEGS;
      for (let c = 0; c < cols; c++) {
        const u = (c / SPAN_SEGS) * 2.0 - 1.0; // -1..+1 across wingspan
        const cellIdx = Math.min(NUM_CELLS - 1, Math.floor((c / SPAN_SEGS) * NUM_CELLS));
        meta[vi * 4 + 0] = u;
        meta[vi * 4 + 1] = v;
        meta[vi * 4 + 2] = layer;
        meta[vi * 4 + 3] = cellIdx;

        const isStripe = cellIdx === 0 || cellIdx === NUM_CELLS - 1 || cellIdx === 3;
        const col = isStripe ? stripeCol : (layer === 0 ? baseCol : underCol);
        // Subtle darker shading near rib seams for authentic stitched ripstop nylon depth!
        const seamDist = Math.abs(((c % 4) / 4) - 0.5) * 2.0;
        const seamShade = 0.88 + 0.12 * (1.0 - Math.pow(seamDist, 3.0));
        colors[vi * 3 + 0] = col.r * seamShade;
        colors[vi * 3 + 1] = col.g * seamShade;
        colors[vi * 3 + 2] = col.b * seamShade;
        vi++;
      }
    }
  }

  // Internal vertical airfoil ribs (keeps the 7 ram-air cells visibly hollow & pressurized!)
  for (let rib = 0; rib < ribCount; rib++) {
    const u = (rib / NUM_CELLS) * 2.0 - 1.0;
    for (let r = 0; r < rows; r++) {
      const v = r / CHORD_SEGS;
      // Rib top edge
      meta[vi * 4 + 0] = u; meta[vi * 4 + 1] = v; meta[vi * 4 + 2] = 2; meta[vi * 4 + 3] = rib;
      colors[vi * 3 + 0] = ribCol.r; colors[vi * 3 + 1] = ribCol.g; colors[vi * 3 + 2] = ribCol.b;
      vi++;
      // Rib bottom edge
      meta[vi * 4 + 0] = u; meta[vi * 4 + 1] = v; meta[vi * 4 + 2] = 3; meta[vi * 4 + 3] = rib;
      colors[vi * 3 + 0] = ribCol.r * 0.85; colors[vi * 3 + 1] = ribCol.g * 0.85; colors[vi * 3 + 2] = ribCol.b * 0.85;
      vi++;
    }
  }

  // Build triangle indices
  const indices = [];
  // Top skin
  for (let r = 0; r < CHORD_SEGS; r++) {
    for (let c = 0; c < SPAN_SEGS; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  // Bottom skin (reverse winding)
  const botOff = skinVerts;
  for (let r = 0; r < CHORD_SEGS; r++) {
    for (let c = 0; c < SPAN_SEGS; c++) {
      const a = botOff + r * cols + c;
      const b = a + 1;
      const d = botOff + (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  // 8 vertical cell ribs
  const ribBase = skinVerts * 2;
  for (let rib = 0; rib < ribCount; rib++) {
    const rOff = ribBase + rib * ribVertsPerRib;
    for (let r = 0; r < CHORD_SEGS; r++) {
      const t0 = rOff + r * 2;
      const b0 = t0 + 1;
      const t1 = rOff + (r + 1) * 2;
      const b1 = t1 + 1;
      indices.push(t0, b0, t1, t1, b0, b1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  return { mesh, geo, positions, meta, totalVerts, cols, rows, skinVerts };
}

/**
 * Builds the 24 live dynamic suspension lines (6 span ribs x 4 chord lines A/B/C/D)
 * routed from the 4 boot riser shackles -> through the 4 Slider grommets -> to the moving cloth canopy!
 */
function createSuspensionLines() {
  // 6 span attachment columns (ribs 1..6) x 4 chord stations (A, B, C, D) = 24 lines
  // Each line has 2 segments: shackle -> slider grommet -> canopy bottom vertex = 48 segments (96 vertices)
  // Plus 2 steering brake lines (left/right trailing edge) + 1 drogue bridle = 51 segments (102 vertices)
  const lineSpecs = [];
  const ribIndices = [0, 1, 2, 5, 6, 7]; // outer & mid ribs (3 left, 3 right)
  const chordRows = [1, 3, 5, 7];        // A, B, C, D line attachment rows
  for (let ri = 0; ri < ribIndices.length; ri++) {
    const col = ribIndices[ri] * 4; // 0, 4, 8, 20, 24, 28
    const side = ri < 3 ? -1 : 1;
    for (let ci = 0; ci < chordRows.length; ci++) {
      const row = chordRows[ci];
      const isFront = ci < 2;
      lineSpecs.push({ col, row, side, isFront });
    }
  }
  const segCount = lineSpecs.length * 2 + 4; // 48 main line segs + 4 steering/bridle segs
  const posArr = new Float32Array(segCount * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0x22262b, transparent: true, opacity: 0.88 });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { lines, geo, posArr, lineSpecs };
}

/**
 * Complete Realistic Parachute + Boot Mechanical Hardware Rig!
 * Attach `rig.bootMechGroup` to `chassisPivot` inside the rear boot bay,
 * and `rig.canopyAnchor` to `vehicle.root` at the rear boot exit!
 */
export class RealisticParachuteSystem {
  constructor(stripeHex = 0xd95826, highDetail = true) {
    this.highDetail = highDetail;

    // 1. REAL BOOT-MOUNTED MECHANICAL HARDWARE (lives inside chassisPivot rear boot bay!)
    this.bootMechGroup = new THREE.Group();
    this.bootMechGroup.position.set(0, 1.12, -1.72);
    this.winchDrums = [];
    this.folderPaddles = [];
    this.mortarPiston = null;
    this.compressRam = null;
    this.buildBootHardware();

    // 2. LIVE CLOTH-PHYSICS CANOPY + LINES + SLIDER + DROGUE PILOT CHUTE (anchored above boot!)
    this.canopyAnchor = new THREE.Group();
    this.canopyAnchor.position.set(0, 1.44, -1.72);

    this.cloth = createParafoilClothMesh(stripeHex);
    this.canopyAnchor.add(this.cloth.mesh);

    this.susp = createSuspensionLines();
    this.canopyAnchor.add(this.susp.lines);

    // Rectangular Dacron Reefing Slider with 4 brass corner grommets (slides along lines!)
    this.sliderGroup = new THREE.Group();
    const sliderMat = new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.72, side: THREE.DoubleSide });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.32, metalness: 0.82 });
    const sliderCloth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 0.85), sliderMat);
    this.sliderGroup.add(sliderCloth);
    for (const [gx, gz] of [[-0.68, 0.38], [0.68, 0.38], [-0.68, -0.38], [0.68, -0.38]]) {
      const grom = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.024, 6, 10), brassMat);
      grom.rotation.x = Math.PI * 0.5;
      grom.position.set(gx, 0, gz);
      this.sliderGroup.add(grom);
    }
    this.canopyAnchor.add(this.sliderGroup);

    // Mortar-Ejected High-Vis Orange Drogue Pilot Chute (半球 umbrella + vent)
    this.drogueGroup = new THREE.Group();
    const drogueMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.75, side: THREE.DoubleSide });
    const drogueDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      drogueMat
    );
    this.drogueGroup.add(drogueDome);
    const drogueBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.045, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 })
    );
    drogueBand.rotation.x = Math.PI * 0.5;
    drogueBand.position.y = 0.08;
    this.drogueGroup.add(drogueBand);
    this.canopyAnchor.add(this.drogueGroup);

    // Phase & Physics State
    this.phase = 'STOWED';
    this.deployProgress = 0; // 0 = packed inside boot, 1 = fully inflated in flight
    this.retractProgress = 0; // 0 -> 1 during folding/retraction
    this.bootOpen = 0;
    this.winchAngle = 0;
    this.sliderY = 0.2;
    this.sliderHalfW = 0.68;
    this.sliderHalfD = 0.38;
    this.droguePos = new THREE.Vector3(0, 0.2, 0);
    this.canopyApex = new THREE.Vector3(0, 0.2, 0);
    this.stagesSeen = new Set(['STOWED']);

    this.resetStowed();
  }

  buildBootHardware() {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.34, metalness: 0.78 });
    const darkMat  = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55, metalness: 0.45 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.30, metalness: 0.85 });
    const kevlarMat = new THREE.MeshStandardMaterial({ color: 0xd6c38d, roughness: 0.82 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.42 });

    // Heavy recessed armored boot baseplate & 4-point riser shackle yoke
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 1.05), darkMat);
    this.bootMechGroup.add(basePlate);

    for (const [sx, sz] of [[-0.68, 0.36], [0.68, 0.36], [-0.68, -0.36], [0.68, -0.36]]) {
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 6, 10), steelMat);
      shackle.position.set(sx, 0.14, sz);
      this.bootMechGroup.add(shackle);
    }

    // Center Pneumatic Drogue Mortar Ejection Tube + Spring-Loaded Chrome Piston Ram!
    const mortarBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.46, 12), steelMat);
    mortarBarrel.position.set(0, 0.18, -0.28);
    this.bootMechGroup.add(mortarBarrel);
    const mortarCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.08, 12), hazardMat);
    mortarCollar.position.set(0, 0.38, -0.28);
    this.bootMechGroup.add(mortarCollar);

    this.mortarPiston = new THREE.Group();
    this.mortarPiston.position.set(0, 0.16, -0.28);
    const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.58, 8), steelMat);
    pistonRod.position.y = 0.26;
    this.mortarPiston.add(pistonRod);
    const pistonCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10), brassMat);
    pistonCap.position.y = 0.54;
    this.mortarPiston.add(pistonCap);
    this.bootMechGroup.add(this.mortarPiston);

    // Dual Motorized Counter-Rotating Kevlar Winch Drums + Toothed Brass Ratchet Gears!
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.52), darkMat);
      mount.position.set(side * 0.78, 0.18, 0.10);
      this.bootMechGroup.add(mount);

      const drumPivot = new THREE.Group();
      drumPivot.position.set(side * 0.62, 0.24, 0.10);

      // Spooled Kevlar line cylinder
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 12), kevlarMat);
      spool.rotation.z = Math.PI * 0.5;
      drumPivot.add(spool);

      // Machined steel drum flanges + spoke bars so rotation is unmistakably visible!
      for (const fx of [-0.13, 0.13]) {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 12), steelMat);
        flange.rotation.z = Math.PI * 0.5;
        flange.position.x = fx;
        drumPivot.add(flange);
      }
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.34, 0.05), brassMat);
      drumPivot.add(spoke);

      this.bootMechGroup.add(drumPivot);
      this.winchDrums.push({ pivot: drumPivot, side });
    }

    // Twin Hinged Accordion Z-Folding Paddle Arms (oscillate during folding to pleat the canopy!)
    for (const side of [-1, 1]) {
      const paddlePivot = new THREE.Group();
      paddlePivot.position.set(side * 0.84, 0.32, 0.02);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.42), steelMat);
      arm.position.set(-side * 0.28, 0, 0);
      paddlePivot.add(arm);

      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 8), hazardMat);
      roller.rotation.x = Math.PI * 0.5;
      roller.position.set(-side * 0.54, 0, 0);
      paddlePivot.add(roller);

      this.bootMechGroup.add(paddlePivot);
      this.folderPaddles.push({ pivot: paddlePivot, side });
    }

    // Hydraulic Top Compression Ram Plate (slides forward & presses folded pack flat before lid closes!)
    this.compressRam = new THREE.Group();
    this.compressRam.position.set(0, 0.52, 0.42);
    const ramPlate = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.62), steelMat);
    ramPlate.position.set(0, 0, -0.34);
    this.compressRam.add(ramPlate);
    for (const rx of [-0.42, 0.42]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 6), brassMat);
      strut.rotation.x = Math.PI * 0.5;
      strut.position.set(rx, 0.04, -0.18);
      this.compressRam.add(strut);
    }
    this.bootMechGroup.add(this.compressRam);
  }

  resetStowed() {
    this.phase = 'STOWED';
    this.deployProgress = 0;
    this.retractProgress = 0;
    this.bootOpen = 0;
    this.canopyAnchor.visible = false;
    this.drogueGroup.visible = false;
    this.sliderGroup.visible = false;
    this.animateBootHardware(0, 0, 0, 0);
  }

  beginDeploy() {
    this.phase = 'MORTAR_EJECT';
    this.deployProgress = 0.001;
    this.retractProgress = 0;
    this.canopyAnchor.visible = true;
    this.drogueGroup.visible = true;
    this.sliderGroup.visible = true;
    this.stagesSeen.add('MORTAR_EJECT');
  }

  beginRetract() {
    this.phase = 'SLIDER_CINCH_COLLAPSE';
    this.retractProgress = 0.001;
    this.canopyAnchor.visible = true;
    this.sliderGroup.visible = true;
    this.drogueGroup.visible = true;
    this.stagesSeen.add('SLIDER_CINCH_COLLAPSE');
  }

  animateBootHardware(dt, mortarExt, winchSpinRate, foldOsc, compressDown = 0) {
    this.winchAngle += winchSpinRate * dt;
    for (const wd of this.winchDrums) {
      wd.pivot.rotation.x = this.winchAngle * wd.side;
    }
    if (this.mortarPiston) {
      this.mortarPiston.position.y = 0.14 + mortarExt * 0.56;
    }
    for (const fp of this.folderPaddles) {
      // Stowed upright along boot walls (1.42 rad) -> sweep inward across cloth during Z-folding!
      const baseAngle = fp.side * (1.42 - Math.abs(foldOsc) * 0.95);
      fp.pivot.rotation.z = baseAngle + foldOsc * 0.42;
    }
    if (this.compressRam) {
      // Swings up out of the way when open, presses down flat over the folded pack during RAM_COMPRESS_LATCH!
      this.compressRam.rotation.x = THREE.MathUtils.lerp(-1.18, 0.12, compressDown);
      this.compressRam.position.y = THREE.MathUtils.lerp(0.56, 0.34, compressDown);
    }
  }

  /**
   * Evaluates live per-vertex cloth deformation for ALL 638+ parafoil vertices + 24 dynamic
   * suspension lines + sliding Reefing Slider + mortar-fired Drogue Pilot Chute!
   */
  solveClothAndLines(time, params) {
    const {
      liftHeight,     // 0.15m (inside boot) -> 10.6m (full flight altitude above boot)
      spanOpen,       // 0.08 (tightly cinched streamer) -> 1.0 (full 11.8m ram-air span)
      chordOpen,      // 0.12 -> 1.0 (full 4.7m chord)
      inflation,      // 0.0 (collapsed flat fabric) -> 1.0 (pressurized cambered airfoil cells)
      foldPleats,     // 0.0 -> 1.0 (physical accordion Z-fold S-pleats tucking into boot!)
      flutterAmp,     // live aerodynamic cloth ripple amplitude
      steerBrake,     // -1..+1 (pulls left/right trailing-edge steering brakes!)
      flareBrake,     // 0..1 (pulls both trailing edges down on aerodynamic flare!)
      sliderFrac,     // 0.0 (down near riser yoke) -> 1.0 (cinched high right under canopy!)
      drogueHeight,   // drogue height above canopy apex
      airspeed
    } = params;

    const fullHalfSpan = 5.95; // 11.9m total wingspan
    const fullChord = 4.65;
    const pos = this.cloth.positions;
    const meta = this.cloth.meta;
    const nVerts = this.cloth.totalVerts;

    const flutterFreq = 7.5 + Math.min(18.0, airspeed * 0.25);

    for (let i = 0; i < nVerts; i++) {
      const u = meta[i * 4 + 0];       // -1..+1 span
      const v = meta[i * 4 + 1];       //  0..1 chord (0=leading edge, 1=trailing edge)
      const layer = meta[i * 4 + 2];   // 0=top, 1=bot, 2=ribTop, 3=ribBot
      const cellIdx = meta[i * 4 + 3];

      const isTop = (layer === 0 || layer === 2);

      // Center-out progressive ram-air inflation (center cells fill first, wingtips bloom last!)
      const distFromCenter = Math.abs(u);
      const localSpanFactor = THREE.MathUtils.clamp(
        spanOpen * (1.18 - distFromCenter * 0.24),
        0.045,
        1.0
      );
      const localInflate = THREE.MathUtils.clamp(
        inflation * (1.25 - distFromCenter * 0.38),
        0.0,
        1.0
      );

      // Curved anhedral parafoil arch when inflated; vertical ribbon when streamed!
      let x = u * fullHalfSpan * localSpanFactor;
      const archDrop = Math.pow(distFromCenter, 2.0) * 1.55 * localSpanFactor * localInflate;

      // Airfoil thickness + scalloped cell billow between vertical ribs!
      const cellPhase = Math.abs(Math.sin(((u + 1.0) * 0.5) * NUM_CELLS * Math.PI));
      const billow = (0.78 + 0.30 * cellPhase) * localInflate;
      const thickY = isTop ? airfoilTopY(v) * billow : airfoilBotY(v) * billow;

      // Real Steering Brake & Flare Trailing-Edge Deflection!
      const tailFactor = THREE.MathUtils.smoothstep(v, 0.58, 1.0);
      const leftBrake  = Math.max(0,  steerBrake) * THREE.MathUtils.smoothstep(-u, 0.0, 0.85);
      const rightBrake = Math.max(0, -steerBrake) * THREE.MathUtils.smoothstep( u, 0.0, 0.85);
      const brakeDrop = (leftBrake + rightBrake + flareBrake * 0.85) * tailFactor * 0.82 * localInflate;

      // Live traveling cloth aero-flutter wave (leading edge -> trailing edge!)
      const wave1 = Math.sin(time * flutterFreq - v * 7.2 + u * 4.5);
      const wave2 = Math.cos(time * (flutterFreq * 1.37) - v * 11.0 - cellIdx * 1.3);
      const flutter = (wave1 * 0.65 + wave2 * 0.35) * flutterAmp * (0.25 + 0.75 * v);

      // Leading edge sits forward (+z), trailing edge aft (-z)
      let z = (0.42 - v) * fullChord * chordOpen + flutter * 0.35;
      let y = liftHeight - archDrop + thickY - brakeDrop + flutter * 0.28;

      // During line-stretch extraction (low inflation, high lift), cloth trails like a vertical flag!
      if (inflation < 0.35 && foldPleats < 0.05) {
        const streamer = 1.0 - inflation / 0.35;
        y += (0.5 - v) * 2.2 * streamer * (1.0 - chordOpen * 0.5);
        z -= 0.45 * streamer;
      }

      // REAL PHYSICAL ACCORDION Z-FOLD PLEATING INTO THE BOOT!
      // As the winch reels the collapsed canopy down into the boot throat, each chord & span strip
      // folds into crisp alternating S-pleats that compress neatly inside the 1.25m x 0.78m boot bay!
      if (foldPleats > 0.001) {
        const pleatIndex = v * 5.0; // 5 crisp Z-fold accordion layers
        const zSaw = Math.sin(pleatIndex * Math.PI);
        const foldX = u * 0.56;
        const foldZ = zSaw * 0.32;
        const foldY = 0.08 + v * 0.28 * (1.0 - foldPleats * 0.55) + (isTop ? 0.03 : 0.0);

        const fp = THREE.MathUtils.smoothstep(foldPleats, 0.0, 1.0);
        x = THREE.MathUtils.lerp(x, foldX, fp);
        y = THREE.MathUtils.lerp(y, foldY, fp);
        z = THREE.MathUtils.lerp(z, foldZ, fp);
      }

      pos[i * 3 + 0] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }

    this.cloth.geo.attributes.position.needsUpdate = true;
    this.cloth.geo.computeVertexNormals();

    // Update Canopy Apex & Sliding Reefing Slider Position!
    const apexIdx = Math.floor(this.cloth.rows * 0.4) * this.cloth.cols + Math.floor(this.cloth.cols * 0.5);
    this.canopyApex.set(pos[apexIdx * 3], pos[apexIdx * 3 + 1], pos[apexIdx * 3 + 2]);

    this.sliderY = THREE.MathUtils.lerp(Math.min(2.0, liftHeight * 0.35), Math.max(0.25, liftHeight - 0.9), sliderFrac);
    const sliderSpread = THREE.MathUtils.lerp(0.55, 1.0, spanOpen) * (1.0 - foldPleats * 0.65);
    this.sliderHalfW = 0.68 * sliderSpread;
    this.sliderHalfD = 0.38 * sliderSpread;
    this.sliderGroup.position.set(0, this.sliderY, -0.15 * (1.0 - foldPleats));
    this.sliderGroup.scale.set(sliderSpread, 1.0, sliderSpread);
    this.sliderGroup.visible = foldPleats < 0.85 && liftHeight > 0.45;

    // Update Mortar-Ejected Drogue Pilot Chute trailing above & slightly behind the canopy!
    const dSwayX = Math.sin(time * 5.2) * 0.35 * (drogueHeight > 0.5 ? 1 : 0);
    const dSwayZ = -0.75 - Math.cos(time * 4.1) * 0.25;
    this.droguePos.set(
      this.canopyApex.x + dSwayX,
      this.canopyApex.y + drogueHeight,
      this.canopyApex.z + dSwayZ * Math.min(1, drogueHeight * 0.4)
    );
    this.drogueGroup.position.copy(this.droguePos);
    const dScale = THREE.MathUtils.clamp(drogueHeight / 2.0, 0.08, 1.0) * (1.0 - foldPleats);
    this.drogueGroup.scale.setScalar(Math.max(0.01, dScale));
    this.drogueGroup.rotation.set(0.32 + Math.sin(time * 6.5) * 0.14, 0, Math.cos(time * 5.3) * 0.16);
    this.drogueGroup.visible = drogueHeight > 0.18 && foldPleats < 0.72;

    // Update ALL 24 Dynamic Suspension Lines + 2 Brake Lines + Drogue Bridle!
    const lPos = this.susp.posArr;
    const botOff = this.cloth.skinVerts;
    let lp = 0;

    for (let i = 0; i < this.susp.lineSpecs.length; i++) {
      const sp = this.susp.lineSpecs[i];
      const shackleX = sp.side * 0.66;
      const shackleY = 0.02;
      const shackleZ = sp.isFront ? 0.34 : -0.34;

      const gromX = sp.side * this.sliderHalfW;
      const gromY = this.sliderY;
      const gromZ = (sp.isFront ? this.sliderHalfD : -this.sliderHalfD) - 0.15 * (1.0 - foldPleats);

      const vIdx = botOff + sp.row * this.cloth.cols + sp.col;
      const cx = pos[vIdx * 3 + 0];
      const cy = pos[vIdx * 3 + 1];
      const cz = pos[vIdx * 3 + 2];

      // Segment 1: Boot winch shackle -> Reefing slider grommet
      lPos[lp++] = shackleX; lPos[lp++] = shackleY; lPos[lp++] = shackleZ;
      lPos[lp++] = gromX;    lPos[lp++] = gromY;    lPos[lp++] = gromZ;
      // Segment 2: Reefing slider grommet -> Exact moving cloth bottom vertex!
      lPos[lp++] = gromX;    lPos[lp++] = gromY;    lPos[lp++] = gromZ;
      lPos[lp++] = cx;       lPos[lp++] = cy;       lPos[lp++] = cz;
    }

    // 2 Steering Brake Lines (left & right trailing edge corners -> boot brake toggles)
    for (const [bCol, bSide] of [[2, -1], [SPAN_SEGS - 2, 1]]) {
      const vIdx = botOff + CHORD_SEGS * this.cloth.cols + bCol;
      lPos[lp++] = bSide * 0.52; lPos[lp++] = 0.05; lPos[lp++] = -0.35;
      lPos[lp++] = pos[vIdx * 3]; lPos[lp++] = pos[vIdx * 3 + 1]; lPos[lp++] = pos[vIdx * 3 + 2];
    }

    // Drogue Bridle Line (canopy apex -> drogue pilot chute!)
    lPos[lp++] = this.canopyApex.x; lPos[lp++] = this.canopyApex.y; lPos[lp++] = this.canopyApex.z;
    lPos[lp++] = this.droguePos.x;  lPos[lp++] = this.droguePos.y;  lPos[lp++] = this.droguePos.z;
    // Extra safety tether segment
    lPos[lp++] = 0; lPos[lp++] = 0; lPos[lp++] = -0.25;
    lPos[lp++] = 0; lPos[lp++] = Math.min(0.6, liftHeight * 0.2); lPos[lp++] = -0.25;

    this.susp.geo.attributes.position.needsUpdate = true;
    this.susp.lines.visible = liftHeight > 0.35 && foldPleats < 0.90;
  }

  /**
   * Steps the full physical Parachute Deployment, Flight Cloth Sim, & Mechanical Folding state machine!
   * Returns `{ bootOpen, stowPackVisible, phase, fullyPacked, deployFraction }`.
   */
  update(time, dt, mode, steer = 0, flare = 0, airspeed = 20, fastRetract = false) {
    if (mode === 'STOWED') {
      this.phase = 'STOWED';
      this.deployProgress = 0;
      this.retractProgress = 0;
      this.bootOpen = THREE.MathUtils.lerp(this.bootOpen, 0, Math.min(1, dt * 10));
      this.canopyAnchor.visible = false;
      this.animateBootHardware(dt, 0, 0, 0, 0);
      return { bootOpen: this.bootOpen, stowPackVisible: true, phase: this.phase, fullyPacked: true, deployFraction: 0 };
    }

    if (mode === 'DEPLOYING_OR_GLIDING') {
      // Advance physical multi-stage deployment (0 -> 1 over ~1.65 seconds)
      this.deployProgress = Math.min(1.0, this.deployProgress + dt / 1.65);
      const p = this.deployProgress;
      this.canopyAnchor.visible = true;

      let mortarExt = 0, winchSpin = 0;
      let liftH = 0.2, spanO = 0.08, chordO = 0.14, infl = 0, foldP = 0, flutter = 0.15, sliderF = 1.0, drogueH = 0.2;

      if (p < 0.16) {
        // STAGE 1: BOOT UNLOCK & PNEUMATIC MORTAR FIRES DROGUE PILOT CHUTE!
        const f = p / 0.16;
        this.phase = 'MORTAR_EJECT';
        this.stagesSeen.add(this.phase);
        this.bootOpen = Math.min(1.0, f * 1.45);
        mortarExt = Math.sin(f * Math.PI);
        winchSpin = 4.0 * f;
        liftH = 0.25 + f * 1.4;
        spanO = 0.07;
        chordO = 0.16;
        infl = 0.0;
        foldP = 1.0 - f * 0.7;
        flutter = 0.45;
        sliderF = 1.0;
        drogueH = 0.3 + f * 3.8;
      } else if (p < 0.40) {
        // STAGE 2: LINE STRETCH EXTRACTION (winches unspool rapidly, cloth streams upward!)
        const f = (p - 0.16) / 0.24;
        this.phase = 'LINE_STRETCH';
        this.stagesSeen.add(this.phase);
        this.bootOpen = 1.0;
        mortarExt = Math.max(0, 1.0 - f * 2.5);
        winchSpin = 28.0 * (1.0 - f * 0.35);
        liftH = THREE.MathUtils.lerp(1.65, 10.6, THREE.MathUtils.smoothstep(f, 0, 1));
        spanO = THREE.MathUtils.lerp(0.07, 0.20, f);
        chordO = THREE.MathUtils.lerp(0.16, 0.72, f);
        infl = f * 0.12;
        foldP = Math.max(0, 0.3 * (1.0 - f * 2.0));
        flutter = 0.62;
        sliderF = 1.0; // Reefing slider held high at canopy throat until cells inflate!
        drogueH = 4.1 + Math.sin(f * Math.PI) * 0.8;
      } else if (p < 0.82) {
        // STAGE 3: RAM-AIR CELL INFLATION & REEFING SLIDER DESCENT!
        const f = (p - 0.40) / 0.42;
        const ease = 1.0 - Math.pow(1.0 - f, 2.4);
        this.phase = 'SLIDER_INFLATION';
        this.stagesSeen.add(this.phase);
        this.bootOpen = 1.0;
        winchSpin = 8.0 * (1.0 - f);
        liftH = 10.6 + Math.sin(f * Math.PI) * 0.55; // opening shock surge!
        spanO = THREE.MathUtils.lerp(0.20, 1.0, ease);
        chordO = THREE.MathUtils.lerp(0.72, 1.0, ease);
        infl = THREE.MathUtils.lerp(0.12, 1.0, ease);
        flutter = THREE.MathUtils.lerp(0.55, 0.14, ease);
        // Slider visibly races DOWN the 24 suspension lines as the 7 cells bloom wide!
        sliderF = 1.0 - ease;
        drogueH = THREE.MathUtils.lerp(4.1, 2.6, f);
      } else {
        // STAGE 4: LIVE STEERABLE PARAFOIL CLOTH FLIGHT SIMULATION!
        this.phase = 'FLIGHT_CLOTH_SIM';
        this.stagesSeen.add(this.phase);
        this.bootOpen = 1.0;
        liftH = 10.6 + Math.sin(time * 2.3) * 0.16;
        spanO = 1.0;
        chordO = 1.0;
        infl = 1.0;
        flutter = 0.12 + Math.min(0.16, airspeed * 0.004);
        sliderF = 0.0;
        drogueH = 2.4;
      }

      this.animateBootHardware(dt, mortarExt, winchSpin, 0, 0);
      this.solveClothAndLines(time, {
        liftHeight: liftH,
        spanOpen: spanO,
        chordOpen: chordO,
        inflation: infl,
        foldPleats: foldP,
        flutterAmp: flutter,
        steerBrake: steer,
        flareBrake: flare,
        sliderFrac: sliderF,
        drogueHeight: drogueH,
        airspeed
      });

      return {
        bootOpen: this.bootOpen,
        stowPackVisible: p < 0.08,
        phase: this.phase,
        fullyPacked: false,
        deployFraction: infl
      };
    }

    // RETRACTING / MECHANICAL FOLDING INTO BOOT!
    const totalDur = fastRetract ? 1.05 : 1.75;
    this.retractProgress = Math.min(1.0, this.retractProgress + dt / totalDur);
    const r = this.retractProgress;
    this.canopyAnchor.visible = r < 0.92;

    let winchSpin = 0, foldOsc = 0, compressDown = 0;
    let liftH = 10.6, spanO = 1.0, chordO = 1.0, infl = 1.0, foldP = 0, flutter = 0.25, sliderF = 0, drogueH = 2.4;

    if (r < 0.32) {
      // STAGE 5: CANOPY DEPRESSURIZE & REEFING SLIDER CINCH UP LINES!
      const f = r / 0.32;
      this.phase = 'SLIDER_CINCH_COLLAPSE';
      this.stagesSeen.add(this.phase);
      this.bootOpen = 1.0;
      winchSpin = -14.0; // Winches engage reverse!
      liftH = THREE.MathUtils.lerp(10.6, 8.8, f);
      spanO = THREE.MathUtils.lerp(1.0, 0.14, THREE.MathUtils.smoothstep(f, 0, 1));
      chordO = THREE.MathUtils.lerp(1.0, 0.58, f);
      infl = 1.0 - f;
      flutter = 0.48 * (1.0 - f * 0.3);
      sliderF = f; // Slider shoots BACK UP to choke the cells closed!
      drogueH = THREE.MathUtils.lerp(2.4, 1.3, f);
    } else if (r < 0.78) {
      // STAGE 6: MOTORIZED WINCH REEL-IN & TWIN-PADDLE ACCORDION Z-FOLDING!
      const f = (r - 0.32) / 0.46;
      this.phase = 'WINCH_ACCORDION_FOLD';
      this.stagesSeen.add(this.phase);
      this.bootOpen = 1.0;
      winchSpin = -34.0; // High-torque winch drums rapidly wind in all 24 lines!
      // Folding paddles actively sweep left-right pleating the cloth into neat S-folds!
      foldOsc = Math.sin(f * Math.PI * 6.0) * Math.sin(f * Math.PI);
      liftH = THREE.MathUtils.lerp(8.8, 0.28, THREE.MathUtils.smoothstep(f, 0, 1));
      spanO = THREE.MathUtils.lerp(0.14, 0.08, f);
      chordO = THREE.MathUtils.lerp(0.58, 0.22, f);
      infl = 0.0;
      foldP = THREE.MathUtils.smoothstep(f, 0.25, 0.98);
      flutter = 0.26 * (1.0 - f);
      sliderF = 1.0 - f * 0.6;
      drogueH = Math.max(0.05, 1.3 * (1.0 - f * 1.4));
    } else {
      // STAGE 7: HYDRAULIC RAM COMPRESSION & ARMORED BOOT LID LATCH!
      const f = (r - 0.78) / 0.22;
      this.phase = 'RAM_COMPRESS_LATCH';
      this.stagesSeen.add(this.phase);
      winchSpin = -6.0 * (1.0 - f);
      compressDown = Math.sin(Math.min(1, f * 1.4) * Math.PI * 0.5);
      this.bootOpen = f < 0.40 ? 1.0 : Math.max(0, 1.0 - (f - 0.40) / 0.60);
      liftH = 0.20;
      spanO = 0.07;
      chordO = 0.16;
      infl = 0.0;
      foldP = 1.0;
      flutter = 0.0;
      sliderF = 0.2;
      drogueH = 0.0;
    }

    this.animateBootHardware(dt, 0, winchSpin, foldOsc, compressDown);
    if (this.canopyAnchor.visible) {
      this.solveClothAndLines(time, {
        liftHeight: liftH,
        spanOpen: spanO,
        chordOpen: chordO,
        inflation: infl,
        foldPleats: foldP,
        flutterAmp: flutter,
        steerBrake: 0,
        flareBrake: 0,
        sliderFrac: sliderF,
        drogueHeight: drogueH,
        airspeed
      });
    }

    const fullyPacked = r >= 1.0;
    if (fullyPacked) {
      this.phase = 'STOWED';
      this.deployProgress = 0;
      this.bootOpen = 0;
      this.canopyAnchor.visible = false;
    }
    return {
      bootOpen: this.bootOpen,
      stowPackVisible: r > 0.72,
      phase: this.phase,
      fullyPacked,
      deployFraction: Math.max(0, infl)
    };
  }
}
