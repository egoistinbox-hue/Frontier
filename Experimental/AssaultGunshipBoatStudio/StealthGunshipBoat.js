import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { getOceanHeight, getBeachHeight, BEACH_START_Z } from './OceanBeachWorld.js';

/**
 * COMPACT 2x-CAR-SCALE STEALTH ASSAULT GUNSHIP BOAT (12.0m long x 4.5m beam!)
 * Car is 4.35m x 2.25m -> Ship wraps tightly around the car like a personal fast-attack stealth craft!
 *
 * Helper: Build a crisp custom-indexed faceted stealth bow half-jaw (Port: -1, Starboard: +1).
 * Hinge axis at (side * 2.18, 1.02, +2.35), tapering sharply to a razor-pointy V-stem at z = +6.45m!
 */
function buildPointyBowHalfJaw(side, materials) {
  const { lightCamo, midCamo, darkCamo, deckMat, steelMat, hazardMat } = materials;
  const jawPivot = new THREE.Group();
  const hx = side * 2.18;
  const hy = 1.02;
  const hz = 2.35;
  jawPivot.position.set(hx, hy, hz);

  const L = (sx, sy, sz) => [sx - hx, sy - hy, sz - hz];

  const pts = {
    // Hinge station (z = 2.35)
    k0: L(0.00,      -0.65, 2.35),
    c0: L(side*1.98,  0.32, 2.35),
    u0: L(side*2.18,  1.42, 2.35),
    d0: L(0.00,       1.42, 2.35),
    // Mid-bow station (z = 4.35)
    k1: L(0.00,      -0.42, 4.35),
    c1: L(side*1.28,  0.58, 4.35),
    u1: L(side*1.45,  1.60, 4.35),
    d1: L(0.00,       1.60, 4.35),
    // Razor-sharp pointy wave-piercing stealth bow tip (z = 6.45)
    kt: L(0.00,       0.18, 5.85),
    ut: L(0.00,       1.82, 6.48)
  };

  function makeQuad(a, b, c, d, mat) {
    const verts = new Float32Array([...a, ...b, ...c, ...d]);
    const idx = side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function makeTri(a, b, c, mat) {
    const verts = new Float32Array([...a, ...b, ...c]);
    const idx = side > 0 ? [0, 1, 2] : [0, 2, 1];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  // Faceted Splinter-Camo Outer Hull Panels
  jawPivot.add(makeQuad(pts.k0, pts.k1, pts.c1, pts.c0, darkCamo));
  jawPivot.add(makeTri(pts.k1, pts.kt, pts.c1, midCamo));
  jawPivot.add(makeQuad(pts.c0, pts.c1, pts.u1, pts.u0, lightCamo));
  jawPivot.add(makeTri(pts.c1, pts.kt, pts.ut, midCamo));
  jawPivot.add(makeTri(pts.c1, pts.ut, pts.u1, lightCamo));

  // Dark Charcoal Non-Skid Foredeck Halves (mate flush along x=0)
  jawPivot.add(makeQuad(pts.d0, pts.u0, pts.u1, pts.d1, deckMat));
  jawPivot.add(makeTri(pts.d1, pts.u1, pts.ut, deckMat));

  // Inner Structural Steel Ribbing & Watertight Compression Seal (revealed when bow splits open!)
  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 2.2), steelMat);
  rib.position.set(-side * 0.40, -0.12, 1.25);
  rib.rotation.y = side * 0.34;
  jawPivot.add(rib);

  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.15, 0.16), hazardMat);
  seal.position.set(-hx, -0.05, 0.25);
  jawPivot.add(seal);

  // Heavy exterior hinge knuckles
  for (const hyOff of [-0.42, 0.20]) {
    const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.32, 10), steelMat);
    kn.position.set(0, hyOff, 0);
    jawPivot.add(kn);
  }

  return jawPivot;
}

/**
 * Compact Remote Weapon Station (RWS) Autocannon Turret matching the reference patrol gunship!
 */
function buildRWSTurret(scale = 0.65) {
  const grp = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.45, metalness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x56606b, roughness: 0.35, metalness: 0.80 });
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd066 });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.42 * scale, 0.42 * scale, 10), darkMat);
  ped.position.y = 0.21 * scale;
  grp.add(ped);

  const yawHead = new THREE.Group();
  yawHead.position.y = 0.50 * scale;

  const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.68 * scale, 0.42 * scale, 0.86 * scale), darkMat);
  cradle.castShadow = true;
  yawHead.add(cradle);

  const optics = new THREE.Mesh(new THREE.BoxGeometry(0.24 * scale, 0.24 * scale, 0.32 * scale), steelMat);
  optics.position.set(0.40 * scale, 0.06 * scale, 0.12 * scale);
  yawHead.add(optics);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.075 * scale, 1.65 * scale, 8), steelMat);
  barrel.rotation.x = Math.PI * 0.5;
  barrel.position.set(0, 0.03 * scale, 1.12 * scale);
  yawHead.add(barrel);

  const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.20 * scale, 0.85 * scale, 6), flashMat);
  muzzleFlash.rotation.x = Math.PI * 0.5;
  muzzleFlash.position.set(0, 0.03 * scale, 2.25 * scale);
  muzzleFlash.visible = false;
  yawHead.add(muzzleFlash);

  grp.add(yawHead);
  return { root: grp, yawHead, muzzleFlash };
}

/**
 * Player Tactical Assault Vehicle (4.35m long x 2.25m wide x 1.88m tall)
 */
function buildAssaultVehicleMesh() {
  const root = new THREE.Group();
  const bodyMat  = new THREE.MeshStandardMaterial({ color: 0x3b5c43, roughness: 0.48, metalness: 0.28 });
  const trimMat  = new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.56, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162430, roughness: 0.16, metalness: 0.88 });
  const tireMat  = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.92 });
  const rimMat   = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.32, metalness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x626c76, roughness: 0.34, metalness: 0.78 });
  const headMat  = new THREE.MeshBasicMaterial({ color: 0xfff5cc });
  const tailMat  = new THREE.MeshBasicMaterial({ color: 0xff2f20 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8424 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.54, 4.25), bodyMat);
  chassis.position.set(0, 0.80, 0);
  chassis.castShadow = true;
  root.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.24, 1.50), bodyMat);
  hood.position.set(0, 1.16, 1.28);
  hood.rotation.x = 0.08;
  root.add(hood);

  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.60), trimMat);
  scoop.position.set(0, 1.30, 1.24);
  root.add(scoop);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.68, 1.80), bodyMat);
  cab.position.set(0, 1.44, -0.18);
  cab.castShadow = true;
  root.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.54, 0.08), glassMat);
  windshield.position.set(0, 1.46, 0.78);
  windshield.rotation.x = -0.42;
  root.add(windshield);

  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.32, 0.20), trimMat);
  bullbar.position.set(0, 0.74, 2.18);
  root.add(bullbar);

  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.08), headMat);
    hl.position.set(sx, 0.96, 2.14);
    root.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
    tl.position.set(sx, 0.98, -2.14);
    root.add(tl);
  }

  const exhaustFlames = [];
  for (const sx of [-0.50, 0.50]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.48, 8), steelMat);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(sx, 0.58, -2.20);
    root.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.78, 7), flameMat);
    flame.rotation.x = -Math.PI * 0.5;
    flame.position.set(sx, 0.58, -2.74);
    flame.visible = false;
    root.add(flame);
    exhaustFlames.push(flame);
  }

  const wheels = [];
  const frontPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.40, 16);
  tireGeo.rotateZ(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 10);
  rimGeo.rotateZ(Math.PI * 0.5);

  for (const [wx, wz, isFront] of [[-1.05, 1.40, true], [1.05, 1.40, true], [-1.05, -1.40, false], [1.05, -1.40, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.48, wz);
    const wGrp = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wGrp.add(tire);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wGrp.add(rim);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.08), trimMat);
    wGrp.add(spoke);
    pivot.add(wGrp);
    root.add(pivot);
    wheels.push(wGrp);
    if (isFront) frontPivots.push(pivot);
  }

  return { root, wheels, frontPivots, exhaustFlames };
}

/**
 * COMPACT 2x-CAR-SCALE AMPHIBIOUS STEALTH ASSAULT GUNSHIP BOAT (12.0m x 4.5m)!
 * Exact splinter-camo stealth silhouette of the reference patrol gunship, tightly scaled around the car!
 */
export class StealthGunshipSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.shipRoot = new THREE.Group();
    this.shipRoot.name = 'StealthGunshipBoat';
    scene.add(this.shipRoot);

    this.hullPivot = new THREE.Group();
    this.shipRoot.add(this.hullPivot);

    const materials = {
      lightCamo:  new THREE.MeshStandardMaterial({ color: 0xcbd5df, roughness: 0.46, metalness: 0.16 }),
      midCamo:    new THREE.MeshStandardMaterial({ color: 0x7e8d9c, roughness: 0.50, metalness: 0.22 }),
      darkCamo:   new THREE.MeshStandardMaterial({ color: 0x4b5866, roughness: 0.54, metalness: 0.26 }),
      deckMat:    new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.84, metalness: 0.10 }),
      glassMat:   new THREE.MeshStandardMaterial({ color: 0x0d151d, roughness: 0.14, metalness: 0.90 }),
      whiteMat:   new THREE.MeshStandardMaterial({ color: 0xeff4f8, roughness: 0.36, metalness: 0.10 }),
      steelMat:   new THREE.MeshStandardMaterial({ color: 0x6c7782, roughness: 0.32, metalness: 0.82 }),
      bronzeMat:  new THREE.MeshStandardMaterial({ color: 0xb8893c, roughness: 0.30, metalness: 0.86 }),
      hazardMat:  new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.42, metalness: 0.20 }),
      buoyMat:    new THREE.MeshStandardMaterial({ color: 0xff5e1f, roughness: 0.55 }),
      missileMat: new THREE.MeshStandardMaterial({ color: 0x353c44, roughness: 0.48, metalness: 0.45 })
    };

    this.dynoRollers = [];
    this.wheelClamps = [];
    this.marineShafts = [];
    this.gearFlywheels = [];
    this.waterjets = [];
    this.bowLockPins = [];
    this.bowHydraulicRams = [];
    this.tunnelLights = [];
    this.turrets = [];
    this.radarBar = null;
    this.bowTurretCrane = null;
    this.portBowJaw = null;
    this.starboardBowJaw = null;
    this.innerRampPivot = null;
    this.rampExtensionMesh = null;
    this.rampWinchDrums = [];

    // Car sits snugly inside the central/aft well deck at z = -1.65m!
    this.dockZ = -1.65;

    this.buildStealthGunshipHull(materials);
    this.buildCarEngineRollerDock(materials);
    this.buildPointyClamshellBowMechanism(materials);

    this.carMesh = buildAssaultVehicleMesh();
    scene.add(this.carMesh.root);

    this.projectiles = [];
    this.projGeo = new THREE.SphereGeometry(0.14, 6, 5);
    this.projMat = new THREE.MeshBasicMaterial({ color: 0xffd24c });
    this.fireCooldown = 0;

    // State & Kinematics
    this.mode = 'SAILING_BY_CAR_ENGINE';
    this.shipPos = new THREE.Vector3(0, 0, -10);
    this.shipYaw = 0;
    this.shipSpeed = 0;
    this.shipPitch = 0;
    this.shipRoll = 0;
    this.isBeached = false;

    this.bowOpenTarget = 0;
    this.bowOpenProgress = 0;
    this.bowStage = 'BOW_LOCKED_SHARP';
    this.bowStagesSeen = new Set(['BOW_LOCKED_SHARP']);

    this.carLocalX = 0;
    this.carLocalZ = this.dockZ;
    this.carDeckSpeed = 0;

    this.carPos = new THREE.Vector3();
    this.carYaw = 0;
    this.carSpeed = 0;
    this.engineRPM = 0;
    this.waterjetSteer = 0;

    this.beachingsCount = 0;
    this.bowCyclesCompleted = 0;
    this.beachExitsCount = 0;
    this.reboardsCount = 0;
    this.shotsFired = 0;

    this.syncCarToShip();
  }

  buildStealthGunshipHull(m) {
    // --- A. COMPACT FACETED STEALTH HULL (z = -5.65 .. +2.35 -> 8.0m body + 4.1m pointy bow = 12.1m total!) ---
    // Beam = 4.45m (~2x car width of 2.25m!). Deck height = 1.02m!
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.02, 8.0), m.darkCamo);
    lowerHull.position.set(0, 0.04, -1.65);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.hullPivot.add(lowerHull);

    // Continuous Dark-Charcoal Armored Vehicle Floor Deck (y = 1.02m, clear inner bay width = 2.95m!)
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 8.0), m.deckMat);
    mainDeck.position.set(0, 0.93, -1.65);
    mainDeck.receiveShadow = true;
    this.hullPivot.add(mainDeck);

    // Flared Stealth Chined Hull Sides + Geometric Naval Splinter Camo Panels!
    for (const side of [-1, 1]) {
      const chine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.84, 8.0), m.midCamo);
      chine.position.set(side * 2.12, 0.50, -1.65);
      chine.rotation.z = -side * 0.22;
      chine.castShadow = true;
      this.hullPivot.add(chine);

      const topside = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.02, 8.0), m.lightCamo);
      topside.position.set(side * 2.16, 1.32, -1.65);
      topside.rotation.z = side * 0.16;
      topside.castShadow = true;
      this.hullPivot.add(topside);

      // Splinter-camo dazzle patches
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 2.8), m.darkCamo);
      p1.position.set(side * 2.38, 1.15, -3.5);
      p1.rotation.z = side * 0.16;
      this.hullPivot.add(p1);

      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 2.4), m.midCamo);
      p2.position.set(side * 2.38, 1.35, 0.65);
      p2.rotation.z = side * 0.16;
      this.hullPivot.add(p2);

      // Sleek recessed stealth hull portholes along midships
      for (let w = 0; w < 3; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.30), m.glassMat);
        win.position.set(side * 2.32, 1.56, -0.2 + w * 0.92);
        this.hullPivot.add(win);
      }
    }

    // --- B. COMPACT SLEEK ARCHED STEALTH BRIDGE CANOPY (straddles cleanly above the 2.25m x 1.88m car!) ---
    // Two slender armored side pillars at x = +/-1.82m -> leaves 2.92m wide x 2.18m tall drive-through clearance!
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.24, 3.05), m.lightCamo);
      pier.position.set(side * 1.82, 2.14, 0.72);
      pier.castShadow = true;
      this.hullPivot.add(pier);

      // Sloped forward stealth cowl fairing
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 1.25), m.midCamo);
      fairing.position.set(side * 1.80, 1.88, 2.25);
      fairing.rotation.x = 0.45;
      this.hullPivot.add(fairing);
    }

    // Raised Bridge Floor Deck spanning cleanly OVER the car (ceiling at y = 3.22m -> 2.20m clear headroom!)
    const bridgeFloor = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.22, 3.05), m.midCamo);
    bridgeFloor.position.set(0, 3.32, 0.72);
    bridgeFloor.castShadow = true;
    this.hullPivot.add(bridgeFloor);

    // Panoramic Forward-Raked Dark Bridge Windows
    const winFront = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.56, 0.16), m.glassMat);
    winFront.position.set(0, 3.68, 2.08);
    winFront.rotation.x = -0.34;
    this.hullPivot.add(winFront);

    for (const side of [-1, 1]) {
      const winSide = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 2.15), m.glassMat);
      winSide.position.set(side * 1.88, 3.68, 1.02);
      winSide.rotation.z = side * 0.16;
      this.hullPivot.add(winSide);
    }

    // Signature White/Ice-Grey Stealth Bridge Roof + Center Radome Dome (matches reference photo!)
    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.26, 2.55), m.whiteMat);
    bridgeRoof.position.set(0, 4.08, 0.92);
    bridgeRoof.castShadow = true;
    this.hullPivot.add(bridgeRoof);

    const roofCamo = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.04, 1.45), m.lightCamo);
    roofCamo.position.set(-0.85, 4.22, 0.85);
    this.hullPivot.add(roofCamo);

    const radome = new THREE.Mesh(new THREE.SphereGeometry(0.40, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), m.darkCamo);
    radome.position.set(0, 4.21, 1.05);
    this.hullPivot.add(radome);

    // Overhead Tunnel Guide Light Strips (amber -> bright GREEN when pointy bow splits open!)
    for (const tz of [-0.3, 0.85, 1.95]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.06, 0.20),
        new THREE.MeshBasicMaterial({ color: 0xffaa22 })
      );
      strip.position.set(0, 3.19, tz);
      this.hullPivot.add(strip);
      this.tunnelLights.push(strip);
    }

    // --- C. COMPACT MIDSHIPS GUN BAY + STEALTH RADAR MAST + TWIN SIDE WING TURRETS & ORANGE BUOYS ---
    const midTurret = buildRWSTurret(0.68);
    midTurret.root.position.set(0, 3.44, -0.45);
    this.hullPivot.add(midTurret.root);
    this.turrets.push(midTurret);

    // Compact Stealth Lattice Radar Mast rising off the aft bridge arch
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.30, 2.35, 6), m.lightCamo);
    mast.position.set(0, 5.15, -0.45);
    mast.castShadow = true;
    this.hullPivot.add(mast);

    const yard = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.10, 0.16), m.midCamo);
    yard.position.set(0, 5.65, -0.45);
    this.hullPivot.add(yard);

    this.radarBar = new THREE.Group();
    this.radarBar.position.set(0, 6.38, -0.45);
    this.radarBar.add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 0.16), m.missileMat));
    this.hullPivot.add(this.radarBar);

    // Twin Aft Wing Pods + Side RWS Turrets + Orange Lifebuoys (signature reference details!)
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 1.45), m.lightCamo);
      pod.position.set(side * 1.88, 2.15, -1.55);
      pod.castShadow = true;
      this.hullPivot.add(pod);

      const wingTurret = buildRWSTurret(0.54);
      wingTurret.root.position.set(side * 1.86, 2.86, -1.52);
      this.hullPivot.add(wingTurret.root);
      this.turrets.push(wingTurret);

      const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 8, 14), m.buoyMat);
      buoy.rotation.y = Math.PI * 0.5;
      buoy.position.set(side * 2.30, 2.18, -1.90);
      this.hullPivot.add(buoy);
    }

    // --- D. TWIN CANTED QUAD-CELL ANTI-SHIP MISSILE PODS AT STERN QUARTERS! ---
    for (const side of [-1, 1]) {
      const launcher = new THREE.Group();
      launcher.position.set(side * 1.82, 2.02, -4.65);
      launcher.rotation.set(0.32, side * 0.10, 0);

      for (const dy of [-0.24, 0.24]) {
        const cell = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 2.45), m.missileMat);
        cell.position.y = dy;
        cell.castShadow = true;
        launcher.add(cell);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.02, 0.24), m.steelMat);
      frame.position.z = 0.85;
      launcher.add(frame);
      this.hullPivot.add(launcher);
    }

    // Stern Transom
    const transom = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.18, 0.38), m.darkCamo);
    transom.position.set(0, 0.58, -5.62);
    this.hullPivot.add(transom);
  }

  /**
   * REAL MECHANISM #1: CAR-ENGINE ROLLER-DOCK MARINE PTO DRIVETRAIN (tightly integrated beneath car!)
   */
  buildCarEngineRollerDock(m) {
    const dockGroup = new THREE.Group();
    dockGroup.position.set(0, 1.03, this.dockZ);
    this.hullPivot.add(dockGroup);

    // Hazard Safety Perimeter Frame around the Car-Engine Roller Cradle
    for (const fz of [-2.05, 2.05]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.05, 0.12), m.hazardMat);
      f.position.set(0, 0.025, fz);
      dockGroup.add(f);
    }
    for (const fx of [-1.42, 1.42]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 4.22), m.hazardMat);
      f.position.set(fx, 0.025, 0);
      dockGroup.add(f);
    }

    // 4 Knurled Steel Dynamometer Rollers + Hydraulic Wheel-Lock Clamps aligned directly under car's 4 tires!
    const rollerGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.62, 14);
    rollerGeo.rotateZ(Math.PI * 0.5);
    for (const [rx, rz] of [[-1.05, 1.40], [1.05, 1.40], [-1.05, -1.40], [1.05, -1.40]]) {
      const rPivot = new THREE.Group();
      rPivot.position.set(rx, -0.05, rz);
      rPivot.add(new THREE.Mesh(rollerGeo, m.steelMat));
      for (let k = 0; k < 4; k++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.05), m.bronzeMat);
        bar.rotation.x = (k / 4) * Math.PI;
        rPivot.add(bar);
      }
      dockGroup.add(rPivot);
      this.dynoRollers.push(rPivot);

      const clampPivot = new THREE.Group();
      clampPivot.position.set(rx + (rx < 0 ? -0.34 : 0.34), 0.05, rz);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.48), m.hazardMat);
      jaw.position.y = 0.21;
      clampPivot.add(jaw);
      dockGroup.add(clampPivot);
      this.wheelClamps.push({ pivot: clampPivot, side: rx < 0 ? -1 : 1 });
    }

    // Exposed Bevel Marine Transfer Gearbox + Spinning Flywheels + Twin Bronze Marine Driveshafts!
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.36, 0.62), m.steelMat);
    gearbox.position.set(0, 0.06, -2.28);
    dockGroup.add(gearbox);

    for (const side of [-1, 1]) {
      const fw = new THREE.Group();
      fw.position.set(side * 0.78, 0.14, -2.35);
      fw.add(new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.05, 6, 12), m.bronzeMat));
      fw.add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.07), m.steelMat));
      dockGroup.add(fw);
      this.gearFlywheels.push(fw);

      const shaft = new THREE.Group();
      shaft.position.set(side * 0.78, 0.04, -3.28);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.85, 10), m.bronzeMat);
      rod.rotation.x = Math.PI * 0.5;
      shaft.add(rod);
      for (const cz of [-0.55, 0.0, 0.55]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.16), m.steelMat);
        col.position.z = cz;
        shaft.add(col);
      }
      dockGroup.add(shaft);
      this.marineShafts.push(shaft);
    }

    // Twin Articulating Stern Hydro-Waterjet Steering Nozzles + Foaming Jet Plumes!
    const jetFoamMat = new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.78 });
    for (const side of [-1, 1]) {
      const nozzlePivot = new THREE.Group();
      nozzlePivot.position.set(side * 0.85, 0.42, -5.85);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.74, 12), m.steelMat);
      bucket.rotation.x = Math.PI * 0.5;
      bucket.position.z = -0.28;
      nozzlePivot.add(bucket);

      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.6, 10), jetFoamMat);
      plume.rotation.x = -Math.PI * 0.5;
      plume.position.z = -2.65;
      plume.visible = false;
      nozzlePivot.add(plume);

      this.hullPivot.add(nozzlePivot);
      this.waterjets.push({ pivot: nozzlePivot, plume });
    }
  }

  /**
   * REAL MECHANISM #2: RAZOR-SHARP POINTY BOW CLAMSHELL SPLIT (96 deg) + SWING-ASIDE TURRET CRANE
   * + WATERTIGHT INNER RAMP + 2-STAGE TELESCOPING SERRATED BEACH EXTENSION TONGUE!
   */
  buildPointyClamshellBowMechanism(m) {
    this.portBowJaw = buildPointyBowHalfJaw(-1, m);
    this.starboardBowJaw = buildPointyBowHalfJaw(1, m);
    this.hullPivot.add(this.portBowJaw);
    this.hullPivot.add(this.starboardBowJaw);

    // Chrome Hydraulic Clamshell Opener Rams mounted on the bow shoulders
    for (const side of [-1, 1]) {
      const ramPivot = new THREE.Group();
      ramPivot.position.set(side * 1.65, 1.38, 2.00);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.25, 8), m.steelMat);
      cyl.rotation.x = Math.PI * 0.5;
      cyl.position.z = 0.58;
      ramPivot.add(cyl);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), m.bronzeMat);
      rod.rotation.x = Math.PI * 0.5;
      rod.position.z = 1.32;
      ramPivot.add(rod);
      this.hullPivot.add(ramPivot);
      this.bowHydraulicRams.push({ pivot: ramPivot, rod, side });
    }

    // 6 Retractable Centerline Hydraulic Bow-Seam Locking Bolts
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8), m.hazardMat);
        pin.rotation.z = Math.PI * 0.5;
        pin.position.set(side * 0.20, 2.52, 2.75 + i * 0.85);
        this.hullPivot.add(pin);
        this.bowLockPins.push({ mesh: pin, side, baseX: side * 0.20 });
      }
    }

    // Bow RWS Autocannon on Starboard Hydraulic Swing-Arm Crane (swings 95 deg aside before bow splits!)
    this.bowTurretCrane = new THREE.Group();
    this.bowTurretCrane.position.set(1.48, 2.48, 3.10);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.30), m.steelMat);
    craneArm.position.set(-0.78, 0.05, 0.55);
    craneArm.rotation.y = 0.34;
    this.bowTurretCrane.add(craneArm);

    const bowTurret = buildRWSTurret(0.65);
    bowTurret.root.position.set(-1.48, 0.12, 1.05); // Centered at x = 0, z = 4.15 on pointed foredeck!
    this.bowTurretCrane.add(bowTurret.root);
    this.turrets.push(bowTurret);
    this.hullPivot.add(this.bowTurretCrane);

    // Watertight Inner Armored Assault Ramp (2.78m wide x 3.2m long) + 2-Stage Telescoping Beach Tongue (+2.4m!)
    this.innerRampPivot = new THREE.Group();
    this.innerRampPivot.position.set(0, 1.02, 2.32);

    const mainLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.78, 3.25, 0.20), m.steelMat);
    mainLeaf.position.set(0, 1.62, 0);
    mainLeaf.castShadow = true;
    mainLeaf.receiveShadow = true;
    this.innerRampPivot.add(mainLeaf);

    for (let t = 0; t < 6; t++) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.11, 0.06), m.deckMat);
      tread.position.set(0, 0.42 + t * 0.48, -0.11);
      this.innerRampPivot.add(tread);
    }
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.25, 0.36), m.hazardMat);
      curb.position.set(side * 1.40, 1.62, -0.12);
      this.innerRampPivot.add(curb);
    }

    // Nested 2-Stage Telescoping Serrated Steel Beach Tongue!
    this.rampExtensionMesh = new THREE.Group();
    this.rampExtensionMesh.position.set(0, 1.25, -0.02);
    const extPlate = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.55, 0.14), m.darkCamo);
    extPlate.position.y = 1.28;
    extPlate.castShadow = true;
    extPlate.receiveShadow = true;
    this.rampExtensionMesh.add(extPlate);

    for (let k = -3; k <= 3; k++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 4), m.hazardMat);
      tooth.position.set(k * 0.36, 2.68, 0);
      this.rampExtensionMesh.add(tooth);
    }
    this.innerRampPivot.add(this.rampExtensionMesh);
    this.hullPivot.add(this.innerRampPivot);

    // Overhead Motorized Ramp Winch Drums inside the bow portal arch
    for (const side of [-1, 1]) {
      const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10), m.bronzeMat);
      winch.rotation.z = Math.PI * 0.5;
      winch.position.set(side * 1.48, 3.05, 2.28);
      this.hullPivot.add(winch);
      this.rampWinchDrums.push(winch);
    }
  }

  toggleBowMechanism() {
    this.bowOpenTarget = this.bowOpenTarget > 0.5 ? 0 : 1;
    return this.bowOpenTarget > 0.5 ? 'OPENING_POINTY_BOW' : 'CLOSING_POINTY_BOW';
  }

  jumpToBeachLanding() {
    this.shipPos.set(0, 0.32, 163.0);
    this.shipYaw = 0;
    this.shipSpeed = 0;
    this.isBeached = true;
    this.mode = 'SAILING_BY_CAR_ENGINE';
    this.carLocalX = 0;
    this.carLocalZ = this.dockZ;
    this.carDeckSpeed = 0;
    this.bowOpenTarget = 1;
    this.syncCarToShip();
  }

  resetToOpenOcean() {
    this.mode = 'SAILING_BY_CAR_ENGINE';
    this.shipPos.set(0, 0, -10);
    this.shipYaw = 0;
    this.shipSpeed = 0;
    this.shipPitch = 0;
    this.shipRoll = 0;
    this.isBeached = false;
    this.bowOpenTarget = 0;
    this.bowOpenProgress = 0;
    this.bowStage = 'BOW_LOCKED_SHARP';
    this.carLocalX = 0;
    this.carLocalZ = this.dockZ;
    this.carDeckSpeed = 0;
    this.carSpeed = 0;
    this.syncCarToShip();
  }

  fireWeapons() {
    if (this.fireCooldown > 0) return;
    this.fireCooldown = 0.14;
    this.shotsFired++;
    this.shipRoot.updateMatrixWorld(true);

    for (const tur of this.turrets) {
      tur.muzzleFlash.visible = true;
      const wp = new THREE.Vector3(0, 0.03, 1.7).applyMatrix4(tur.yawHead.matrixWorld);
      const dir = new THREE.Vector3(0, 0.02, 1).transformDirection(tur.yawHead.matrixWorld).normalize();
      const mesh = new THREE.Mesh(this.projGeo, this.projMat);
      mesh.position.copy(wp);
      this.scene.add(mesh);
      this.projectiles.push({ mesh, vel: dir.multiplyScalar(145.0), life: 1.5 });
    }
  }

  getRampFloorY(localZ) {
    if (localZ <= 2.32) return 1.02;
    const distPastHinge = localZ - 2.32;
    const rampAngleFromHoriz = Math.max(0.05, this.innerRampPivot.rotation.x - Math.PI * 0.5);
    return 1.02 - Math.sin(rampAngleFromHoriz) * distPastHinge;
  }

  syncCarToShip() {
    this.shipRoot.updateMatrixWorld(true);
    const ly = this.getRampFloorY(this.carLocalZ);
    const localP = new THREE.Vector3(this.carLocalX, ly, this.carLocalZ);
    localP.applyMatrix4(this.hullPivot.matrixWorld);
    this.carPos.copy(localP);
    this.carMesh.root.position.copy(this.carPos);

    const onRamp = this.carLocalZ > 2.32;
    const rampSlope = onRamp ? Math.max(0, this.innerRampPivot.rotation.x - Math.PI * 0.5) : 0;
    this.carMesh.root.rotation.order = 'YXZ';
    this.carMesh.root.rotation.set(this.shipPitch + rampSlope, this.shipYaw, this.shipRoll);
    this.carYaw = this.shipYaw;
  }

  updateBowMechanism(dt) {
    const prev = this.bowOpenProgress;
    const rate = 0.36;
    if (this.bowOpenTarget > this.bowOpenProgress) {
      this.bowOpenProgress = Math.min(this.bowOpenTarget, this.bowOpenProgress + rate * dt);
    } else if (this.bowOpenTarget < this.bowOpenProgress) {
      this.bowOpenProgress = Math.max(this.bowOpenTarget, this.bowOpenProgress - rate * dt);
    }
    if (prev < 0.99 && this.bowOpenProgress >= 0.99) this.bowCyclesCompleted++;

    const p = this.bowOpenProgress;

    // Stage 1 (0.00..0.24): Bow Turret Crane lifts & swings 95 deg outward to starboard + 6 lock pins retract!
    const s1 = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(p / 0.24, 0, 1), 0, 1);
    if (this.bowTurretCrane) {
      this.bowTurretCrane.position.y = 2.48 + s1 * 0.34;
      this.bowTurretCrane.rotation.y = -s1 * 1.66;
    }
    for (const lp of this.bowLockPins) {
      lp.mesh.position.x = lp.baseX + lp.side * s1 * 0.45;
    }

    // Stage 2 (0.22..0.58): Both Sharp Pointy Clamshell Bow Halves split down centerline & swing 96 deg wide!
    const s2 = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((p - 0.22) / 0.36, 0, 1), 0, 1);
    const jawAngle = s2 * 1.68;
    this.portBowJaw.rotation.y = -jawAngle;
    this.starboardBowJaw.rotation.y = jawAngle;
    for (const ram of this.bowHydraulicRams) {
      ram.pivot.rotation.y = ram.side * s2 * 0.50;
      ram.rod.position.z = 1.32 + s2 * 0.65;
    }

    // Stage 3 (0.56..0.88): Watertight Inner Ramp lowers onto beach + 2-Stage Telescoping Tongue slides out!
    const rampDrop = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((p - 0.56) / 0.22, 0, 1), 0, 1);
    const tongueExt = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((p - 0.72) / 0.18, 0, 1), 0, 1);
    this.innerRampPivot.rotation.x = rampDrop * 1.75; // ~100 deg forward onto beach sand
    this.rampExtensionMesh.position.y = THREE.MathUtils.lerp(0.65, 3.15, tongueExt);
    for (const wd of this.rampWinchDrums) wd.rotation.x = rampDrop * 10.0;

    // Stage 4 (0.85..1.00): Roller-dock tire clamps fold flat & tunnel lights switch to GREEN!
    const clampsOpen = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((p - 0.85) / 0.15, 0, 1), 0, 1);
    for (const cl of this.wheelClamps) cl.pivot.rotation.z = cl.side * clampsOpen * 1.52;
    const readyGreen = p >= 0.96;
    for (const tl of this.tunnelLights) {
      tl.material.color.setHex(readyGreen ? 0x3cff88 : (p > 0.02 ? 0xff9d22 : 0x6a7888));
    }

    if (p <= 0.01) this.bowStage = 'BOW_LOCKED_SHARP';
    else if (p < 0.24) this.bowStage = 'TURRET_CRANE_AND_LOCKS';
    else if (p < 0.58) this.bowStage = 'CLAMSHELL_SPLIT_96DEG';
    else if (p < 0.86) this.bowStage = 'RAMP_DROP_AND_TELESCOPE';
    else if (p < 0.99) this.bowStage = 'CLAMPS_RELEASE';
    else this.bowStage = 'BOW_OPEN_DRIVE_OUT';
    this.bowStagesSeen.add(this.bowStage);
  }

  update(time, dt, input = {}) {
    const throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const turbo = !!input.turbo;

    if (this.radarBar) this.radarBar.rotation.y += dt * 3.8;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (input.fire) this.fireWeapons();
    for (const tur of this.turrets) {
      tur.muzzleFlash.visible = this.fireCooldown > 0.08;
      tur.yawHead.rotation.y = Math.sin(time * 0.7) * 0.28 + steer * 0.35;
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.mesh.position.addScaledVector(pr.vel, dt);
      if (pr.life <= 0) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    this.updateBowMechanism(dt);

    const wasBeached = this.isBeached;
    const bowTipZ = this.shipPos.z + Math.cos(this.shipYaw) * 6.2;
    const bowBeachH = getBeachHeight(this.shipPos.x + Math.sin(this.shipYaw) * 6.2, bowTipZ);
    const midBeachH = getBeachHeight(this.shipPos.x, this.shipPos.z);

    if (this.mode === 'SAILING_BY_CAR_ENGINE') {
      if (this.bowOpenProgress >= 0.96 && throttle > 0) {
        this.mode = 'DRIVING_OUT_ON_DECK';
        this.carDeckSpeed = 2.0;
      } else {
        const maxShipSpd = turbo ? 30.0 : 22.0;
        const canMoveFwd = bowBeachH < 1.15 || throttle < 0;
        const accel = throttle !== 0
          ? (canMoveFwd ? throttle * (turbo ? 18.0 : 13.0) : -this.shipSpeed * 6.0)
          : -this.shipSpeed * 1.55;
        this.shipSpeed = THREE.MathUtils.clamp(this.shipSpeed + accel * dt, -10.0, maxShipSpd);

        if (bowBeachH >= 0.28 && this.shipSpeed > 0) {
          this.shipSpeed = Math.max(0, this.shipSpeed - 15.0 * dt);
        }

        this.waterjetSteer = THREE.MathUtils.lerp(this.waterjetSteer, steer * 0.62, Math.min(1, dt * 8));
        const turnEff = Math.min(1, Math.abs(this.shipSpeed) / 4.5 + 0.14) * (this.shipSpeed >= -0.3 ? 1 : -1);
        if (!this.isBeached || Math.abs(this.shipSpeed) > 1.0) {
          this.shipYaw += steer * 1.05 * turnEff * dt;
        }

        this.shipPos.x = THREE.MathUtils.clamp(this.shipPos.x + Math.sin(this.shipYaw) * this.shipSpeed * dt, -220, 220);
        this.shipPos.z = THREE.MathUtils.clamp(this.shipPos.z + Math.cos(this.shipYaw) * this.shipSpeed * dt, -220, 172);

        this.engineRPM = (Math.abs(this.shipSpeed) * 1.45 + Math.abs(throttle) * (turbo ? 14.0 : 8.5));
        const dirSign = (throttle < 0 || this.shipSpeed < -0.5) ? -1 : 1;
        const spinDelta = this.engineRPM * dirSign * dt;

        for (const w of this.carMesh.wheels) w.rotation.x += spinDelta;
        for (const p of this.carMesh.frontPivots) p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, 0, Math.min(1, dt * 10));
        for (const dr of this.dynoRollers) dr.rotation.x -= spinDelta * 1.65;
        for (const fw of this.gearFlywheels) fw.rotation.z += spinDelta * 2.2;
        for (const sh of this.marineShafts) sh.rotation.z += spinDelta * 2.6;

        for (const wj of this.waterjets) {
          wj.pivot.rotation.y = -this.waterjetSteer;
          wj.plume.visible = Math.abs(this.shipSpeed) > 1.0 || Math.abs(throttle) > 0.1;
          if (wj.plume.visible) {
            const pScale = 0.45 + Math.min(1.5, Math.abs(this.shipSpeed) / 14.0 + (turbo ? 0.45 : 0)) + Math.sin(time * 38) * 0.14;
            wj.plume.scale.set(0.85, pScale, 0.85);
          }
        }
        for (const fl of this.carMesh.exhaustFlames) {
          fl.visible = Math.abs(throttle) > 0 || turbo;
          if (fl.visible) fl.scale.set(1, 0.75 + Math.sin(time * 42) * 0.35 + (turbo ? 0.65 : 0), 1);
        }
      }
    } else {
      this.shipSpeed = THREE.MathUtils.lerp(this.shipSpeed, 0, Math.min(1, dt * 4));
      for (const wj of this.waterjets) wj.plume.visible = false;
    }

    const newBowZ = this.shipPos.z + Math.cos(this.shipYaw) * 6.2;
    const newBowBeachH = getBeachHeight(this.shipPos.x + Math.sin(this.shipYaw) * 6.2, newBowZ);
    this.isBeached = newBowBeachH >= 0.05 || this.shipPos.z >= BEACH_START_Z + 8.0;
    if (!wasBeached && this.isBeached) this.beachingsCount++;

    const waveMid  = getOceanHeight(this.shipPos.x, this.shipPos.z, time);
    const waveBow  = getOceanHeight(this.shipPos.x + Math.sin(this.shipYaw) * 5.5, this.shipPos.z + Math.cos(this.shipYaw) * 5.5, time);
    const wavePort = getOceanHeight(this.shipPos.x - Math.cos(this.shipYaw) * 2.0, this.shipPos.z + Math.sin(this.shipYaw) * 2.0, time);

    const targetY = this.isBeached
      ? Math.max(waveMid + 0.08, Math.max(midBeachH + 0.55, newBowBeachH * 0.40))
      : waveMid + 0.08;
    this.shipPos.y = THREE.MathUtils.lerp(this.shipPos.y, targetY, Math.min(1, dt * 6));

    const targetPitch = this.isBeached
      ? -0.055
      : THREE.MathUtils.clamp((waveMid - waveBow) * 0.14 - this.shipSpeed * 0.0055, -0.22, 0.22);
    const targetRoll = this.isBeached
      ? 0.0
      : THREE.MathUtils.clamp((wavePort - waveMid) * 0.22 - steer * (this.shipSpeed / 22.0) * 0.22, -0.30, 0.30);

    this.shipPitch = THREE.MathUtils.lerp(this.shipPitch, targetPitch, Math.min(1, dt * 5));
    this.shipRoll  = THREE.MathUtils.lerp(this.shipRoll,  targetRoll,  Math.min(1, dt * 5));

    this.shipRoot.position.copy(this.shipPos);
    this.hullPivot.rotation.order = 'YXZ';
    this.hullPivot.rotation.set(this.shipPitch, this.shipYaw, this.shipRoll);

    if (this.mode === 'SAILING_BY_CAR_ENGINE') {
      this.carLocalX = 0;
      this.carLocalZ = this.dockZ;
      this.syncCarToShip();
    } else if (this.mode === 'DRIVING_OUT_ON_DECK') {
      const accel = throttle !== 0 ? throttle * 16.0 : -this.carDeckSpeed * 4.0;
      this.carDeckSpeed = THREE.MathUtils.clamp(this.carDeckSpeed + accel * dt, -9.0, 13.0);
      this.carLocalZ += this.carDeckSpeed * dt;
      this.carLocalX = THREE.MathUtils.clamp(this.carLocalX + steer * 1.8 * dt, -0.45, 0.45);

      if (this.carLocalZ <= this.dockZ) {
        this.carLocalZ = this.dockZ;
        this.carLocalX = 0;
        this.carDeckSpeed = 0;
        this.mode = 'SAILING_BY_CAR_ENGINE';
      }
      if (this.bowOpenProgress < 0.90 && this.carLocalZ > 0.2) {
        this.carLocalZ = 0.2;
        this.carDeckSpeed = Math.min(0, this.carDeckSpeed);
      }

      this.syncCarToShip();
      for (const w of this.carMesh.wheels) w.rotation.x += this.carDeckSpeed * 1.8 * dt;
      for (const p of this.carMesh.frontPivots) p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.35, Math.min(1, dt * 10));
      for (const fl of this.carMesh.exhaustFlames) fl.visible = throttle > 0;

      // Exit off the tip of the telescoping serrated beach ramp (z = 8.1m) onto the beach!
      if (this.carLocalZ >= 8.1 && this.bowOpenProgress >= 0.95) {
        this.mode = 'BEACH_FREE_DRIVE';
        this.carSpeed = Math.max(8.0, this.carDeckSpeed);
        this.carYaw = this.shipYaw;
        this.beachExitsCount++;
      }
    } else if (this.mode === 'BEACH_FREE_DRIVE') {
      const maxSpd = turbo ? 36.0 : 25.0;
      const accel = throttle !== 0 ? throttle * (turbo ? 34.0 : 22.0) : -this.carSpeed * 3.0;
      this.carSpeed = THREE.MathUtils.clamp(this.carSpeed + accel * dt, -12.0, maxSpd);
      const turnDir = this.carSpeed >= -0.2 ? 1 : -1;
      this.carYaw += steer * 2.1 * turnDir * Math.min(1, Math.abs(this.carSpeed) / 6.0 + 0.25) * dt;

      const nextX = THREE.MathUtils.clamp(this.carPos.x + Math.sin(this.carYaw) * this.carSpeed * dt, -220, 220);
      const nextZ = THREE.MathUtils.clamp(this.carPos.z + Math.cos(this.carYaw) * this.carSpeed * dt, 152, 340);
      this.carPos.set(nextX, Math.max(0.05, getBeachHeight(nextX, nextZ)), nextZ);

      this.carMesh.root.position.copy(this.carPos);
      this.carMesh.root.rotation.order = 'YXZ';
      this.carMesh.root.rotation.set(0, this.carYaw, -steer * 0.06);
      for (const w of this.carMesh.wheels) w.rotation.x += this.carSpeed * 1.8 * dt;
      for (const p of this.carMesh.frontPivots) p.rotation.y = THREE.MathUtils.lerp(p.rotation.y, steer * 0.45, Math.min(1, dt * 10));
      for (const fl of this.carMesh.exhaustFlames) fl.visible = throttle > 0 || turbo;

      if (this.bowOpenProgress >= 0.95) {
        const rampTipWorld = new THREE.Vector3(0, 0, 8.4).applyMatrix4(this.hullPivot.matrixWorld);
        if (Math.hypot(this.carPos.x - rampTipWorld.x, this.carPos.z - rampTipWorld.z) < 4.0 && throttle < 0) {
          this.mode = 'DRIVING_OUT_ON_DECK';
          this.carLocalX = 0;
          this.carLocalZ = 7.2;
          this.carDeckSpeed = -6.0;
          this.reboardsCount++;
        }
      }
    }
  }
}
