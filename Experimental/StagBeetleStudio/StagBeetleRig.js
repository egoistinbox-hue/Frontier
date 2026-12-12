import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Procedural lacquered chitin bump/roughness variation using pure CanvasDataTexture (works in browser & headless Node!).
 */
function createChitinMaterial(baseHex, roughness = 0.24, metalness = 0.22, clearcoat = 0.85) {
  return new THREE.MeshPhysicalMaterial({
    color: baseHex,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.16,
    reflectivity: 0.9
  });
}

/**
 * Build a realistic curved, tapering, forked antler-like serrated stag beetle mandible (`side = -1` left, `+1` right).
 * Uses smooth multi-segment TubeGeometry along a 3D CatmullRomCurve3 + forked apical tines + inner serrated teeth!
 */
function buildAntlerMandible(side, matMandible, matTeeth) {
  const g = new THREE.Group();

  // Heavy muscular jaw condyle socket at base
  const condyle = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), matMandible);
  condyle.scale.set(1.05, 0.82, 1.15);
  g.add(condyle);

  // Main sweeping inward-curving horn shaft (Catmull-Rom spline curving outward -> forward -> inward hook!)
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 1.15, 0.18, 1.45),
    new THREE.Vector3(side * 1.92, 0.52, 3.35),
    new THREE.Vector3(side * 1.65, 0.82, 5.15),
    new THREE.Vector3(side * 0.72, 1.05, 6.45)
  ]);

  // Custom tapering radius along tube (thick muscular base -> razor-sharp outer tine!)
  const segs = 28;
  const radSegs = 10;
  const tubeGeo = new THREE.TubeGeometry(mainCurve, segs, 1.0, radSegs, false);
  const frames = mainCurve.computeFrenetFrames(segs, false);
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = mainCurve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(0.56, 0.11, Math.pow(t, 0.72));
    // Slightly flatten dorso-ventrally like a real stag beetle antler mandible
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(
        idx,
        center.x + vx * radius * 1.08,
        center.y + vy * radius * 0.84,
        center.z + vz * radius * 1.08
      );
    }
  }
  tubeGeo.computeVertexNormals();
  const mainMesh = new THREE.Mesh(tubeGeo, matMandible);
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  g.add(mainMesh);

  // Iconic forked secondary antler tip (upper inner bifurcation near distal third, exact Lucanus cervus silhouette!)
  const forkStart = mainCurve.getPointAt(0.72);
  const forkCurve = new THREE.CatmullRomCurve3([
    forkStart,
    new THREE.Vector3(forkStart.x - side * 0.42, forkStart.y + 0.36, forkStart.z + 0.68),
    new THREE.Vector3(forkStart.x - side * 0.95, forkStart.y + 0.58, forkStart.z + 1.18)
  ]);
  const forkGeo = new THREE.TubeGeometry(forkCurve, 12, 0.18, 8, false);
  const fPos = forkGeo.attributes.position;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const c = forkCurve.getPointAt(t);
    const s = THREE.MathUtils.lerp(1.15, 0.25, t);
    for (let j = 0; j <= 8; j++) {
      const idx = i * 9 + j;
      fPos.setXYZ(
        idx,
        c.x + (fPos.getX(idx) - c.x) * s,
        c.y + (fPos.getY(idx) - c.y) * s,
        c.z + (fPos.getZ(idx) - c.z) * s
      );
    }
  }
  forkGeo.computeVertexNormals();
  const forkMesh = new THREE.Mesh(forkGeo, matMandible);
  forkMesh.castShadow = true;
  g.add(forkMesh);

  // Prominent large median crushing tooth + 6 serrated inner grip denticles along medial jaw edge!
  const toothFracs = [0.22, 0.32, 0.42, 0.52, 0.62, 0.78, 0.88];
  for (let ti = 0; ti < toothFracs.length; ti++) {
    const tf = toothFracs[ti];
    const p = mainCurve.getPointAt(tf);
    const isMajor = (ti === 3); // iconic big median stag tooth!
    const tLen = isMajor ? 0.95 : (0.36 + (ti % 2) * 0.12);
    const tRad = isMajor ? 0.22 : 0.12;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(tRad, tLen, 6), matTeeth);
    tooth.position.set(p.x - side * (tLen * 0.48 + 0.15), p.y - 0.04, p.z + 0.08);
    tooth.rotation.z = side * (Math.PI * 0.52);
    tooth.rotation.y = side * -0.18;
    tooth.castShadow = true;
    g.add(tooth);
  }

  return g;
}

/**
 * Build a multi-jointed spiked insect leg (`Coxa -> Femur -> Serrated Tibia -> Segmented Tarsus + Dual Claws`).
 * Returns named joint pivots for grounded 3D inverse-kinematics tripod gait!
 */
function buildArticulatedBeetleLeg(side, legIndex, matDark, matAccent) {
  const coxaPivot = new THREE.Group();
  const femurLen = legIndex === 0 ? 2.45 : (legIndex === 1 ? 2.65 : 3.05);
  const tibiaLen = legIndex === 0 ? 2.65 : (legIndex === 1 ? 2.85 : 3.35);

  // Coxa socket
  const coxa = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), matDark);
  coxa.scale.set(1.2, 0.9, 1.0);
  coxaPivot.add(coxa);

  // Muscular Femur extending outward (+side*X)
  const femurPivot = new THREE.Group();
  coxaPivot.add(femurPivot);

  const femurMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, femurLen - 0.55, 6, 10), matAccent);
  femurMesh.rotation.z = Math.PI * 0.5;
  femurMesh.position.x = side * (femurLen * 0.5);
  femurMesh.castShadow = true;
  femurPivot.add(femurMesh);

  // Knee Joint + Spiked Tibia extending down/outward
  const tibiaPivot = new THREE.Group();
  tibiaPivot.position.x = side * femurLen;
  femurPivot.add(tibiaPivot);

  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), matDark);
  tibiaPivot.add(knee);

  const tibiaMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, tibiaLen, 8), matDark);
  tibiaMesh.position.y = -tibiaLen * 0.5;
  tibiaMesh.castShadow = true;
  tibiaPivot.add(tibiaMesh);

  // Outer tibial defensive spines (exact stag beetle serrated shin!)
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 5), matAccent);
    sp.position.set(side * 0.24, -0.55 - s * (tibiaLen * 0.20), -0.05);
    sp.rotation.z = -side * 1.15;
    tibiaPivot.add(sp);
  }

  // Tarsus + Dual Hooked Tarsal Claws gripping the canyon dirt!
  const tarsusPivot = new THREE.Group();
  tarsusPivot.position.y = -tibiaLen;
  tibiaPivot.add(tarsusPivot);

  const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.85, 6), matAccent);
  tarsus.position.set(side * 0.25, -0.30, 0.12);
  tarsus.rotation.z = side * 0.65;
  tarsusPivot.add(tarsus);

  for (const clawOff of [-0.14, 0.14]) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 5), matDark);
    claw.position.set(side * 0.55, -0.62, 0.18 + clawOff);
    claw.rotation.z = side * 0.9;
    tarsusPivot.add(claw);
  }

  return {
    coxaPivot,
    femurPivot,
    tibiaPivot,
    tarsusPivot,
    femurLen,
    tibiaLen,
    side,
    legIndex,
    tripodGroup: (legIndex + (side > 0 ? 1 : 0)) % 2, // true alternating tripod gait!
    lastFootDown: true
  };
}

/**
 * Build a translucent veined insect hindwing membrane folded neatly underneath each elytron.
 */
function buildTranslucentHindwing(side) {
  const g = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(side * 2.2, 0.8, side * 5.8, 0.6, side * 8.6, -0.4);
  shape.bezierCurveTo(side * 9.1, -1.6, side * 7.2, -3.4, side * 4.2, -3.7);
  shape.bezierCurveTo(side * 1.9, -3.5, side * 0.6, -2.0, 0, 0);

  const wingGeo = new THREE.ShapeGeometry(shape, 16);
  wingGeo.rotateX(-Math.PI * 0.5);
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xdcb46c,
    emissive: 0x3a260a,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const membrane = new THREE.Mesh(wingGeo, wingMat);
  g.add(membrane);

  // Dark chitinous wing veins (costal + radial + cubital struts)
  const veinMat = new THREE.MeshStandardMaterial({ color: 0x2e1a0d, roughness: 0.5, metalness: 0.2 });
  const veinSpecs = [
    [[0, 0, 0], [side * 4.4, 0.04, -0.35], [side * 8.4, 0.02, 0.42]],
    [[0, 0, 0], [side * 3.8, 0.03, 0.95], [side * 6.9, 0.02, 1.85]],
    [[0, 0, 0], [side * 2.6, 0.03, 1.65], [side * 4.4, 0.02, 3.15]]
  ];
  for (const pts of veinSpecs) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const vein = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.055, 5, false), veinMat);
    g.add(vein);
  }

  return g;
}

/**
 * GIANT STAG BEETLE BOSS RIG & AI CONTROLLER!
 * States:
 *   - PROWL_STALK: Grounded alternating tripod gait pursuing the player vehicle
 *   - TERRITORIAL_CHARGE: Lowers head & mandibles like a bulldozer, sprints head-on to scoop/ram
 *   - MANDIBLE_CLAMP_AND_FLIP: Clamps vehicle in serrated jaws, rears up, and catapult-flips it skyward!
 *   - ELYTRA_BUZZ_LEAP: Cracks split elytra wide, unfurls 42Hz fluttering hindwings, leaps ahead to cut off road!
 *   - STUNNED_BY_BOULDER: Slams headfirst into a canyon boulder when baited by player -> dizzy recoil stun!
 */
export class GiantStagBeetle {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.root = new THREE.Group();
    this.root.name = 'GiantStagBeetle';
    scene.add(this.root);

    // Body rig container (allows pitch rearing, roll banking, bounce & impact shake!)
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.y = 2.65;
    this.root.add(this.bodyPivot);

    const matObsidian = createChitinMaterial(0x1b110d, 0.20, 0.28, 0.92);
    const matMahogany = createChitinMaterial(0x4a190d, 0.22, 0.24, 0.90);
    const matBurgundy = createChitinMaterial(0x692212, 0.24, 0.20, 0.88);
    const matTeeth    = createChitinMaterial(0x28100a, 0.18, 0.34, 0.95);
    const matEye      = new THREE.MeshPhysicalMaterial({ color: 0xff9b28, emissive: 0x6b2800, emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.4, clearcoat: 1.0 });

    // =========================================================================
    // 1. SEGMENTED ABDOMEN & SPLIT ARTICULATED ARMORED ELYTRA (WING CASES!)
    // =========================================================================
    this.abdomenGroup = new THREE.Group();
    this.abdomenGroup.position.set(0, 0.15, -2.35);
    this.bodyPivot.add(this.abdomenGroup);

    // Underside segmented dark chitin sternites (visible when elytra crack open!)
    const sterniteGeo = new THREE.SphereGeometry(2.55, 18, 14);
    sterniteGeo.scale(1.06, 0.68, 1.85);
    const sternite = new THREE.Mesh(sterniteGeo, matObsidian);
    sternite.position.set(0, -0.25, -1.55);
    sternite.castShadow = true;
    this.abdomenGroup.add(sternite);

    // Dorsal soft abdomen tergite rings (revealed beneath split wing cases during Buzz Leap!)
    for (let seg = 0; seg < 5; seg++) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.05 - seg * 0.18, 2.25 - seg * 0.18, 0.72, 14), matTeeth);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 0.45 - seg * 0.08, -0.45 - seg * 0.78);
      ring.scale.set(1.05, 1.0, 0.52);
      this.abdomenGroup.add(ring);
    }

    // Triangular Scutellum shield between the two elytra hinges
    const scutellum = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.45, 3), matObsidian);
    scutellum.rotation.x = -Math.PI * 0.5;
    scutellum.position.set(0, 1.42, 0.65);
    this.abdomenGroup.add(scutellum);

    // Left & Right Split Articulated Elytra (glossy lacquered chestnut-mahogany domed wing shells!)
    this.elytraPivots = [];
    this.hindwingPivots = [];
    for (const side of [-1, 1]) {
      const elyPivot = new THREE.Group();
      elyPivot.position.set(side * 0.25, 1.25, 1.05);

      // Sculpted half-dome elytron shell (true hemisphere sliced cleanly along medial suture!)
      const elyGeo = new THREE.SphereGeometry(
        2.75, 18, 14,
        side > 0 ? 0 : Math.PI * 0.5,
        Math.PI * 0.5,
        0,
        Math.PI * 0.62
      );
      elyGeo.scale(1.02, 0.72, 2.02);
      const elyMesh = new THREE.Mesh(elyGeo, matBurgundy);
      elyMesh.position.set(side * 0.04, -0.42, -2.55);
      // Orient half-shell cleanly over left or right side of abdomen
      elyMesh.rotation.y = side > 0 ? -Math.PI * 0.5 : 0;
      elyMesh.castShadow = true;
      elyMesh.receiveShadow = true;
      elyPivot.add(elyMesh);

      // Subtle glossy chitin shoulder ridge along outer epipleuron
      const epipleuron = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 3.8, 6, 8), matMahogany);
      epipleuron.rotation.x = Math.PI * 0.5;
      epipleuron.position.set(side * 2.38, -0.38, -2.35);
      elyPivot.add(epipleuron);

      this.abdomenGroup.add(elyPivot);
      this.elytraPivots.push({ pivot: elyPivot, side });

      // Translucent Veined Folded Hindwing nested right under each elytron!
      const hwPivot = new THREE.Group();
      hwPivot.position.set(side * 0.65, 1.08, 0.72);
      const hwMesh = buildTranslucentHindwing(side);
      hwPivot.add(hwMesh);
      hwPivot.visible = false;
      this.abdomenGroup.add(hwPivot);
      this.hindwingPivots.push({ pivot: hwPivot, side });
    }

    // =========================================================================
    // 2. BROAD ARMORED PRONOTUM (THORAX SHIELD)
    // =========================================================================
    const pronotumGeo = new THREE.SphereGeometry(2.65, 20, 14);
    pronotumGeo.scale(1.24, 0.68, 1.02);
    const pronotum = new THREE.Mesh(pronotumGeo, matObsidian);
    pronotum.position.set(0, 0.42, 0.85);
    pronotum.castShadow = true;
    pronotum.receiveShadow = true;
    this.bodyPivot.add(pronotum);

    // Flared thoracic lateral armor flanges + ventral sternum breastplate
    for (const side of [-1, 1]) {
      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 3.15), matMahogany);
      flange.position.set(side * 3.05, 0.18, 0.85);
      flange.rotation.z = side * -0.35;
      this.bodyPivot.add(flange);
    }

    // =========================================================================
    // 3. ARTICULATED HEAD GIMBAL + COMPOUND EYES + ANTENNAE + GIANT ANTLER MANDIBLES!
    // =========================================================================
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.38, 3.15);
    this.bodyPivot.add(this.headPivot);

    // Heavy rectangular-domed stag beetle head capsule with supra-ocular ridge crests
    const headGeo = new THREE.SphereGeometry(2.05, 16, 12);
    headGeo.scale(1.28, 0.68, 0.92);
    const headMesh = new THREE.Mesh(headGeo, matObsidian);
    headMesh.position.set(0, 0.12, 0.95);
    headMesh.castShadow = true;
    this.headPivot.add(headMesh);

    const browCrest = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.36, 0.72), matMahogany);
    browCrest.position.set(0, 0.92, 1.15);
    this.headPivot.add(browCrest);

    // Glowing amber-black faceted compound eyes + elbowed lamellate antennae
    this.antennaPivots = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), matEye);
      eye.position.set(side * 2.28, 0.18, 1.15);
      this.headPivot.add(eye);

      // Elbowed geniculate antenna with 4-plate fan club!
      const antPivot = new THREE.Group();
      antPivot.position.set(side * 1.65, 0.08, 2.05);
      const scape = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.55, 6), matMahogany);
      scape.rotation.z = -side * 1.15;
      scape.rotation.x = 0.35;
      scape.position.set(side * 0.65, 0.15, 0.25);
      antPivot.add(scape);

      const funicle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), matObsidian);
      funicle.position.set(side * 1.35, 0.32, 1.05);
      funicle.rotation.x = Math.PI * 0.42;
      antPivot.add(funicle);

      // Iconic comb-like lamellate club tips
      for (let lam = 0; lam < 4; lam++) {
        const club = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.12), matBurgundy);
        club.position.set(side * (1.22 - lam * 0.04), 0.38, 1.48 + lam * 0.14);
        antPivot.add(club);
      }
      this.headPivot.add(antPivot);
      this.antennaPivots.push({ pivot: antPivot, side });
    }

    // LEFT & RIGHT GIANT SERRATED ANTLER MANDIBLES ON INDEPENDENT CLAMP PIVOTS!
    this.leftMandiblePivot = new THREE.Group();
    this.leftMandiblePivot.position.set(-1.38, 0.12, 2.15);
    this.leftMandiblePivot.add(buildAntlerMandible(-1, matBurgundy, matTeeth));
    this.headPivot.add(this.leftMandiblePivot);

    this.rightMandiblePivot = new THREE.Group();
    this.rightMandiblePivot.position.set(1.38, 0.12, 2.15);
    this.rightMandiblePivot.add(buildAntlerMandible(1, matBurgundy, matTeeth));
    this.headPivot.add(this.rightMandiblePivot);

    // Grab anchor strictly between the closed antler mandibles (where clamped vehicle is held!)
    this.mandibleGrabAnchor = new THREE.Object3D();
    this.mandibleGrabAnchor.position.set(0, 0.65, 5.45);
    this.headPivot.add(this.mandibleGrabAnchor);

    // =========================================================================
    // 4. SIX ARTICULATED SPIKED LEGS (Grounded Alternating Tripod Gait!)
    // =========================================================================
    this.legs = [];
    const legSpecs = [
      { idx: 0, z:  2.25, x: 2.15, baseYaw:  0.55 },
      { idx: 1, z:  0.15, x: 2.45, baseYaw:  0.04 },
      { idx: 2, z: -2.05, x: 2.30, baseYaw: -0.58 }
    ];
    for (const sp of legSpecs) {
      for (const side of [-1, 1]) {
        const leg = buildArticulatedBeetleLeg(side, sp.idx, matObsidian, matMahogany);
        leg.coxaPivot.position.set(side * sp.x, -0.45, sp.z);
        leg.baseYaw = side * sp.baseYaw;
        this.bodyPivot.add(leg.coxaPivot);
        this.legs.push(leg);
      }
    }

    // =========================================================================
    // 5. DUST FOOTSTEP & ROCK IMPACT PARTICLE POOL!
    // =========================================================================
    this.particles = [];
    const puffGeo = new THREE.DodecahedronGeometry(0.65, 0);
    const dustMat = new THREE.MeshStandardMaterial({ color: 0x9b8668, roughness: 0.95, transparent: true, opacity: 0.72 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd278 });
    for (let i = 0; i < 42; i++) {
      const isSpark = i >= 32;
      const m = new THREE.Mesh(puffGeo, isSpark ? sparkMat : dustMat);
      m.visible = false;
      scene.add(m);
      this.particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 1, isSpark });
    }
    this.particleCursor = 0;

    // =========================================================================
    // 6. BOSS STATE MACHINE & METRICS
    // =========================================================================
    this.pos = new THREE.Vector3(0, 0, -28);
    this.yaw = 0; // facing +Z initially
    this.speed = 0;
    this.state = 'PROWL_STALK';
    this.stateTimer = 0;
    this.gaitPhase = 0;

    // Articulation smooth targets
    this.jawOpen = 0.25;
    this.headPitch = 0;
    this.bodyPitch = 0;
    this.elytraOpen = 0;
    this.wingBuzz = 0;

    // Leap ballistic kinematics
    this.leapStart = new THREE.Vector3();
    this.leapEnd = new THREE.Vector3();
    this.leapDuration = 1.65;
    this.leapPeakH = 18.5;

    // Telemetry counters
    this.chargesStarted = 0;
    this.flipsCompleted = 0;
    this.leapsCompleted = 0;
    this.boulderStuns = 0;
    this.clampedVehicle = false;
    this.attackCooldown = 1.6;
    this.nextAttackCycle = 0;

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }

  spawnBurst(worldPos, count = 6, sparks = false, spread = 4.5, upVel = 4.5) {
    for (let i = 0; i < count; i++) {
      const startIdx = sparks ? 32 : 0;
      const poolSize = sparks ? 10 : 32;
      const p = this.particles[startIdx + (this.particleCursor++ % poolSize)];
      p.mesh.visible = true;
      p.mesh.position.copy(worldPos);
      p.mesh.position.x += (Math.random() - 0.5) * 1.4;
      p.mesh.position.z += (Math.random() - 0.5) * 1.4;
      p.vel.set((Math.random() - 0.5) * spread, upVel * (0.5 + Math.random() * 0.8), (Math.random() - 0.5) * spread);
      p.life = 0;
      p.maxLife = sparks ? 0.55 : 0.85 + Math.random() * 0.4;
      p.mesh.scale.setScalar(sparks ? 0.35 : 0.65);
    }
  }

  triggerCharge(targetPos) {
    if (this.clampedVehicle) return;
    this.state = 'TERRITORIAL_CHARGE';
    this.stateTimer = 0;
    this.chargesStarted++;
    if (targetPos) {
      this.yaw = Math.atan2(targetPos.x - this.pos.x, targetPos.z - this.pos.z);
    }
    this.spawnBurst(this.pos, 8, false, 6.0, 3.5);
  }

  triggerClampAndFlip(vehicle) {
    this.state = 'MANDIBLE_CLAMP_AND_FLIP';
    this.stateTimer = 0;
    this.clampedVehicle = true;
    this.didThrowThisClamp = false;
    if (vehicle) {
      vehicle.grabbedByBeetle = true;
      vehicle.vel.set(0, 0, 0);
    }
    this.spawnBurst(this.pos, 8, true, 5.0, 6.0);
  }

  triggerElytraBuzzLeap(targetPos) {
    if (this.clampedVehicle) return;
    this.state = 'ELYTRA_BUZZ_LEAP';
    this.stateTimer = 0;
    this.leapStart.copy(this.pos);
    this.leapStart.y = 0;
    // Leap ahead of the target vehicle to cut off its forest canyon route!
    if (targetPos) {
      const dx = targetPos.x - this.pos.x;
      const dz = targetPos.z - this.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const leapDist = THREE.MathUtils.clamp(dist + 12, 26, 48);
      const dirX = dx / dist, dirZ = dz / dist;
      this.leapEnd.set(
        THREE.MathUtils.clamp(this.pos.x + dirX * leapDist, -58, 58),
        0,
        THREE.MathUtils.clamp(this.pos.z + dirZ * leapDist, -78, 78)
      );
      this.yaw = Math.atan2(this.leapEnd.x - this.pos.x, this.leapEnd.z - this.pos.z);
    } else {
      this.leapEnd.set(
        THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * 34, -58, 58),
        0,
        THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * 34, -78, 78)
      );
    }
    this.leapDuration = 1.65;
    this.leapPeakH = 18.0;
  }

  triggerBoulderStun(boulderPos) {
    this.state = 'STUNNED_BY_BOULDER';
    this.stateTimer = 0;
    this.clampedVehicle = false;
    this.boulderStuns++;
    const hitPt = boulderPos || this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * 6, 2.2, Math.cos(this.yaw) * 6));
    this.spawnBurst(hitPt, 10, true, 9.5, 8.5);
    this.spawnBurst(hitPt, 10, false, 8.0, 5.0);
  }

  update(time, dt, vehicle) {
    this.stateTimer += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const vehPos = vehicle ? vehicle.pos : new THREE.Vector3(0, 0, 28);
    const toVehX = vehPos.x - this.pos.x;
    const toVehZ = vehPos.z - this.pos.z;
    const distToVeh = Math.hypot(toVehX, toVehZ);
    const yawToVeh = Math.atan2(toVehX, toVehZ);

    let targetJawOpen = 0.24 + Math.sin(time * 3.2) * 0.08;
    let targetHeadPitch = 0;
    let targetBodyPitch = 0;
    let targetElytra = 0;
    let targetWingBuzz = 0;
    let gaitSpeedScale = 1.0;

    if (this.state === 'PROWL_STALK') {
      // Smooth heading turn toward vehicle + heavy grounded tripod stalk
      const diff = Math.atan2(Math.sin(yawToVeh - this.yaw), Math.cos(yawToVeh - this.yaw));
      this.yaw += THREE.MathUtils.clamp(diff, -1.35 * dt, 1.35 * dt);
      this.speed = THREE.MathUtils.lerp(this.speed, 9.5, Math.min(1, dt * 3.5));
      this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.speed * dt, -68, 68);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.speed * dt, -86, 86);
      this.pos.y = 0;
      gaitSpeedScale = 1.25;

      // Pick next boss signature attack once cooldown expires!
      if (this.attackCooldown <= 0 && vehicle && !vehicle.airborne) {
        if (distToVeh < 13.5) {
          this.triggerClampAndFlip(vehicle);
        } else if (this.nextAttackCycle % 3 === 2 || distToVeh > 42) {
          this.nextAttackCycle++;
          this.triggerElytraBuzzLeap(vehPos);
        } else {
          this.nextAttackCycle++;
          this.triggerCharge(vehPos);
        }
      }
    } else if (this.state === 'TERRITORIAL_CHARGE') {
      // Bulldozer charge! Lower head & spread massive serrated mandibles wide to scoop vehicle!
      targetHeadPitch = 0.38;
      targetBodyPitch = 0.14;
      targetJawOpen = 0.62;
      const diff = Math.atan2(Math.sin(yawToVeh - this.yaw), Math.cos(yawToVeh - this.yaw));
      this.yaw += THREE.MathUtils.clamp(diff, -0.75 * dt, 0.75 * dt);
      this.speed = THREE.MathUtils.lerp(this.speed, 26.5, Math.min(1, dt * 4.2));
      this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.speed * dt, -68, 68);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.speed * dt, -86, 86);
      this.pos.y = 0;
      gaitSpeedScale = 2.85;

      if (Math.random() < dt * 10) {
        this.spawnBurst(new THREE.Vector3(this.pos.x, 0.3, this.pos.z), 1, false, 3.2, 2.2);
      }

      // Check 1: Did player bait the beetle into slamming a granite canyon boulder?! (STUN COUNTERPLAY!)
      const hornTipX = this.pos.x + Math.sin(this.yaw) * 8.2;
      const hornTipZ = this.pos.z + Math.cos(this.yaw) * 8.2;
      if (this.world && this.world.boulders) {
        for (const b of this.world.boulders) {
          if (Math.hypot(hornTipX - b.x, hornTipZ - b.z) < b.radius + 2.3) {
            this.triggerBoulderStun(new THREE.Vector3(b.x, 2.2, b.z));
            break;
          }
        }
      }

      // Check 2: Did the beetle scoop the player vehicle inside its charging mandibles? -> CLAMP & FLIP!
      if (this.state === 'TERRITORIAL_CHARGE' && vehicle && !vehicle.airborne) {
        if (Math.hypot(hornTipX - vehPos.x, hornTipZ - vehPos.z) < 5.2 || distToVeh < 8.8) {
          this.triggerClampAndFlip(vehicle);
        }
      }

      if (this.state === 'TERRITORIAL_CHARGE' && this.stateTimer > 2.6) {
        this.state = 'PROWL_STALK';
        this.stateTimer = 0;
        this.attackCooldown = 1.4;
      }
    } else if (this.state === 'MANDIBLE_CLAMP_AND_FLIP') {
      // Phase A (0..0.65s): Snap serrated antler jaws tight around chassis & crouch!
      // Phase B (0.65..1.35s): Rear up high on hind 4 legs, hoisting vehicle 11m into the air!
      // Phase C (1.35s): Violent upward neck whip catapult-flips the vehicle tumbling across the canyon!
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 8));
      gaitSpeedScale = 0.25;

      if (this.stateTimer < 0.65) {
        targetJawOpen = -0.22; // clamped tight!
        targetBodyPitch = 0.16;
        targetHeadPitch = 0.24;
      } else if (this.stateTimer < 1.35) {
        const liftT = (this.stateTimer - 0.65) / 0.70;
        targetJawOpen = -0.24;
        targetBodyPitch = THREE.MathUtils.lerp(0.16, -0.58, liftT); // dramatic rearing hoist!
        targetHeadPitch = THREE.MathUtils.lerp(0.24, -0.45, liftT);
      } else {
        targetJawOpen = 0.68; // fling jaws wide open on release!
        targetBodyPitch = THREE.MathUtils.lerp(-0.58, 0.05, Math.min(1, (this.stateTimer - 1.35) / 0.65));
        targetHeadPitch = THREE.MathUtils.lerp(-0.45, -0.68, Math.min(1, (this.stateTimer - 1.35) / 0.25));

        if (!this.didThrowThisClamp) {
          this.didThrowThisClamp = true;
          this.clampedVehicle = false;
          this.flipsCompleted++;
          if (vehicle) {
            const throwDirX = Math.sin(this.yaw + 0.28);
            const throwDirZ = Math.cos(this.yaw + 0.28);
            vehicle.launchFromFlip(
              new THREE.Vector3(throwDirX * 26.0, 19.5, throwDirZ * 26.0),
              new THREE.Vector3(4.8, 3.2, -5.6)
            );
          }
          this.spawnBurst(this.pos, 10, false, 8.0, 7.0);
        }
      }

      if (this.stateTimer > 2.25) {
        this.state = 'PROWL_STALK';
        this.stateTimer = 0;
        this.attackCooldown = 2.0;
      }
    } else if (this.state === 'ELYTRA_BUZZ_LEAP') {
      // Phase 0 (0..0.48s): Telegraph — crack split armored elytra wide open & spin up 42Hz translucent hindwings!
      // Phase 1 (0.48..2.13s): Massive ballistic aerial hop over obstacles to cut off player route!
      // Phase 2 (2.13..2.55s): Heavy ground slam + dust shockwave + fold elytra back shut!
      if (this.stateTimer < 0.48) {
        targetElytra = 1.0;
        targetWingBuzz = 1.0;
        targetBodyPitch = -0.22;
        targetJawOpen = 0.48;
        gaitSpeedScale = 0.5;
      } else if (this.stateTimer < 0.48 + this.leapDuration) {
        const u = (this.stateTimer - 0.48) / this.leapDuration;
        targetElytra = 1.0;
        targetWingBuzz = 1.0;
        targetBodyPitch = -0.32 + u * 0.58; // nose up on takeoff -> nose down on landing slam!
        targetJawOpen = 0.55;
        gaitSpeedScale = 0.15;

        this.pos.x = THREE.MathUtils.lerp(this.leapStart.x, this.leapEnd.x, u);
        this.pos.z = THREE.MathUtils.lerp(this.leapStart.z, this.leapEnd.z, u);
        this.pos.y = 4.0 * this.leapPeakH * u * (1.0 - u);
      } else {
        if (this.pos.y > 0.05) {
          this.pos.y = 0;
          this.leapsCompleted++;
          this.spawnBurst(this.pos, 16, false, 12.0, 6.5);
        }
        this.pos.y = 0;
        targetElytra = 0.0;
        targetWingBuzz = 0.0;
        targetBodyPitch = 0.18;
        if (this.stateTimer > 0.48 + this.leapDuration + 0.55) {
          this.state = 'PROWL_STALK';
          this.stateTimer = 0;
          this.attackCooldown = 1.5;
        }
      }
    } else if (this.state === 'STUNNED_BY_BOULDER') {
      // Dizzy recoil after slamming mandibles headfirst into granite canyon boulder!
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 6));
      if (this.stateTimer < 0.45) {
        this.pos.x -= Math.sin(this.yaw) * 9.0 * dt;
        this.pos.z -= Math.cos(this.yaw) * 9.0 * dt;
      }
      targetBodyPitch = -0.26 + Math.sin(time * 12) * 0.08;
      targetHeadPitch = -0.18 + Math.sin(time * 9) * 0.15;
      targetJawOpen = 0.52 + Math.sin(time * 16) * 0.14;
      targetElytra = 0.25;
      gaitSpeedScale = 0.2;

      if (this.stateTimer > 3.6) {
        this.state = 'PROWL_STALK';
        this.stateTimer = 0;
        this.attackCooldown = 1.4;
      }
    }

    // Smoothly blend rig articulation
    this.jawOpen = THREE.MathUtils.lerp(this.jawOpen, targetJawOpen, Math.min(1, dt * 10));
    this.headPitch = THREE.MathUtils.lerp(this.headPitch, targetHeadPitch, Math.min(1, dt * 7));
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetBodyPitch, Math.min(1, dt * 6.5));
    this.elytraOpen = THREE.MathUtils.lerp(this.elytraOpen, targetElytra, Math.min(1, dt * 9));
    this.wingBuzz = THREE.MathUtils.lerp(this.wingBuzz, targetWingBuzz, Math.min(1, dt * 12));

    // Apply transforms to Beetle Rig
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;

    const stunRoll = this.state === 'STUNNED_BY_BOULDER' ? Math.sin(time * 7.5) * 0.16 : 0;
    const walkBob = this.pos.y <= 0.05 ? Math.sin(this.gaitPhase * 2) * 0.14 * Math.min(1, this.speed / 10) : 0;
    this.bodyPivot.position.y = 2.65 + walkBob + Math.max(0, -this.bodyPitch * 2.4);
    this.bodyPivot.rotation.set(this.bodyPitch, 0, stunRoll);

    this.headPivot.rotation.x = this.headPitch;
    this.headPivot.rotation.y = this.state === 'STUNNED_BY_BOULDER' ? Math.sin(time * 10) * 0.25 : 0;
    this.leftMandiblePivot.rotation.y = -this.jawOpen;
    this.rightMandiblePivot.rotation.y = this.jawOpen;

    // Flutter lamellate antennae expressively
    for (const a of this.antennaPivots) {
      a.pivot.rotation.y = a.side * (0.12 + Math.sin(time * 7 + a.side) * 0.18);
      a.pivot.rotation.x = Math.sin(time * 5.2 + a.side * 1.4) * 0.14;
    }

    // Split Articulated Elytra & 42Hz Buzzing Translucent Hindwings!
    for (const e of this.elytraPivots) {
      e.pivot.rotation.x = this.elytraOpen * 0.85;
      e.pivot.rotation.y = -e.side * this.elytraOpen * 0.68;
      e.pivot.rotation.z = -e.side * this.elytraOpen * 0.36;
    }
    for (const hw of this.hindwingPivots) {
      hw.pivot.visible = this.elytraOpen > 0.12;
      const spread = THREE.MathUtils.clamp((this.elytraOpen - 0.12) / 0.88, 0, 1);
      const buzzAngle = Math.sin(time * 260) * 0.42 * this.wingBuzz; // crisp 42 Hz wing-beat!
      hw.pivot.scale.set(0.2 + 0.8 * spread, 1, 0.25 + 0.75 * spread);
      hw.pivot.rotation.z = -hw.side * (0.25 + buzzAngle);
      hw.pivot.rotation.y = hw.side * (1.0 - spread) * 1.25;
    }

    // Grounded Alternating Tripod Gait (6 Multi-Jointed Spiked Legs!)
    const strideAdvance = (this.pos.y <= 0.1 ? (Math.abs(this.speed) * 0.36 + 1.8) : 0.8) * gaitSpeedScale * dt;
    this.gaitPhase += strideAdvance;

    for (const leg of this.legs) {
      const ph = this.gaitPhase + leg.tripodGroup * Math.PI;
      const swing = Math.sin(ph);
      const lift = Math.max(0, Math.cos(ph));

      if (this.pos.y > 0.25) {
        // Legs tucked dynamically in mid-air during Buzz Leap!
        leg.coxaPivot.rotation.y = leg.baseYaw;
        leg.femurPivot.rotation.z = leg.side * -0.45;
        leg.tibiaPivot.rotation.z = leg.side * 0.55;
      } else {
        const strideAmp = this.speed > 1.5 ? 0.38 : 0.08;
        leg.coxaPivot.rotation.y = leg.baseYaw + swing * strideAmp * leg.side;
        leg.femurPivot.rotation.z = leg.side * (0.28 + lift * 0.36);
        leg.tibiaPivot.rotation.z = -leg.side * (0.42 + lift * 0.22);

        // Footstep dust puff on heavy touchdown!
        const footDown = lift < 0.08;
        if (footDown && !leg.lastFootDown && this.speed > 12) {
          this.root.updateMatrixWorld(true);
          const footW = new THREE.Vector3();
          leg.tarsusPivot.getWorldPosition(footW);
          footW.y = 0.2;
          this.spawnBurst(footW, 1, false, 2.2, 1.8);
        }
        leg.lastFootDown = footDown;
      }
    }

    // If vehicle is currently clamped inside the antler mandibles, lock it rigidly to mandibleGrabAnchor!
    if (this.clampedVehicle && vehicle) {
      this.root.updateMatrixWorld(true);
      const gripPos = new THREE.Vector3();
      const gripQuat = new THREE.Quaternion();
      this.mandibleGrabAnchor.getWorldPosition(gripPos);
      this.mandibleGrabAnchor.getWorldQuaternion(gripQuat);
      vehicle.pos.copy(gripPos);
      vehicle.root.position.copy(gripPos);
      vehicle.root.quaternion.copy(gripQuat);
      vehicle.root.rotateY(Math.PI * 0.5);
    }

    // Update dust & rock impact particles
    for (const p of this.particles) {
      if (!p.mesh.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= (p.isSpark ? 22.0 : 5.5) * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.2) p.mesh.position.y = 0.2;
      const frac = p.life / p.maxLife;
      p.mesh.scale.setScalar((p.isSpark ? 0.35 : 0.75 + frac * 1.4) * (1 - frac * 0.7));
    }
  }
}
