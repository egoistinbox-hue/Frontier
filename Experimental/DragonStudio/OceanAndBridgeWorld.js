import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const BRIDGE_DECK_Y = 11.2;
export const BRIDGE_HALF_WIDTH = 10.5;
export const BRIDGE_HALF_LENGTH = 175;
export const OCEAN_FLOOR_Y = -32.0;

/**
 * Dual-Realm Environment:
 *   Below y = 0 : Sunlit Underwater Coral Canyon, Arches, Swaying Kelp, Bubbles, Reef Fish School
 *   Above y = 0 : Coastal Sea-Bridge Highway with 11 Moving Vehicles that react & catch fire under Dragon attacks!
 */
export class OceanAndBridgeWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'OceanAndBridgeWorld';
    scene.add(this.root);

    this.vehicles = [];
    this.groundFires = [];
    this.splashes = [];
    this.vehiclesTorchedTotal = 0;
    this.activeFirePatches = 0;
    this.breachSplashesTriggered = 0;

    this._buildOceanSurfaceAndFloor();
    this._buildUnderwaterReefAndKelp();
    this._buildReefFishSchool();
    this._buildCoastalSeaBridge();
    this._buildMovingVehicles();
    this._buildFireAndSplashPools();

    this._mat4 = new THREE.Matrix4();
    this._quat = new THREE.Quaternion();
    this._scaleV = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
  }

  _buildOceanSurfaceAndFloor() {
    // 1. Animated translucent ocean surface at y = 0 (visible from both above and below!)
    const waterGeo = new THREE.PlaneGeometry(520, 520, 56, 56);
    waterGeo.rotateX(-Math.PI * 0.5);
    this.waterGeo = waterGeo;
    this.waterBaseY = new Float32Array(waterGeo.attributes.position.count);

    this.waterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x0d7c94),
      roughness: 0.16,
      metalness: 0.35,
      transparent: true,
      opacity: 0.66,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x063848),
      emissiveIntensity: 0.32
    });
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);

    // 2. Sculpted Underwater Seabed Canyon (y = -32 m with coral ridges & central swim channel!)
    const floorGeo = new THREE.PlaneGeometry(460, 460, 52, 52);
    floorGeo.rotateX(-Math.PI * 0.5);
    const fpos = floorGeo.attributes.position;
    for (let i = 0; i < fpos.count; i++) {
      const x = fpos.getX(i);
      const z = fpos.getZ(i);
      const canyonWall = Math.min(14, Math.pow(Math.max(0, Math.abs(x) - 34) / 28, 1.65) * 9.5);
      const dunes = Math.sin(x * 0.065) * Math.cos(z * 0.055) * 2.4 + Math.sin((x + z) * 0.11) * 0.9;
      fpos.setY(i, OCEAN_FLOOR_Y + canyonWall + dunes);
    }
    floorGeo.computeVertexNormals();
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x164a56),
      roughness: 0.88,
      metalness: 0.08
    });
    this.seabedMesh = new THREE.Mesh(floorGeo, floorMat);
    this.seabedMesh.receiveShadow = true;
    this.root.add(this.seabedMesh);

    // 3. Sunlit Underwater Volumetric God-Ray Shafts piercing down from y = 0
    this.godRays = [];
    const rayGeo = new THREE.ConeGeometry(8.5, 34, 12, 1, true);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x62f0ff,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const rayCoords = [
      [-18, -14, -35], [22, -14, -18], [-12, -14, 15],
      [16, -14, 42], [-28, -14, 52], [4, -14, -62]
    ];
    for (const [rx, ry, rz] of rayCoords) {
      const m = new THREE.Mesh(rayGeo, rayMat);
      m.position.set(rx, ry, rz);
      m.rotation.z = 0.14;
      m.rotation.x = -0.08;
      this.root.add(m);
      this.godRays.push(m);
    }
  }

  _buildUnderwaterReefAndKelp() {
    // 1. Giant Underwater Stone Reef Arches (Fish-Dragon weaves smoothly through & around them!)
    const rockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1b4550),
      roughness: 0.86,
      metalness: 0.12
    });
    const coralColors = [0xff6b82, 0x3ef0c6, 0xffaa42, 0x9b7aff, 0x45d4ff];
    const archDefs = [
      { x: 0,   z: -42, rotY: 0.12, r: 19 },
      { x: -16, z:  18, rotY: -0.35, r: 17 },
      { x: 18,  z:  56, rotY: 0.42, r: 18 }
    ];
    for (const ad of archDefs) {
      const archGeo = new THREE.TorusGeometry(ad.r, 3.2, 8, 20, Math.PI);
      const arch = new THREE.Mesh(archGeo, rockMat);
      arch.position.set(ad.x, OCEAN_FLOOR_Y + 1.5, ad.z);
      arch.rotation.y = ad.rotY;
      this.root.add(arch);
    }

    // Glowing coral outcrops & rocky pinnacles flanking the swim canyon
    const coralGeo = new THREE.DodecahedronGeometry(1.0, 0);
    for (let i = 0; i < 48; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      const x = side * (22 + ((i * 19) % 44));
      const z = -110 + (i / 48) * 220;
      const h = 3.5 + ((i * 13) % 10);
      const pillar = new THREE.Mesh(coralGeo, rockMat);
      pillar.position.set(x, OCEAN_FLOOR_Y + h * 0.45, z);
      pillar.scale.set(2.4 + (i % 4), h, 2.2 + ((i * 3) % 3));
      this.root.add(pillar);

      // Glowing sea-fan / bioluminescent coral cap
      const cMat = new THREE.MeshStandardMaterial({
        color: coralColors[i % coralColors.length],
        emissive: coralColors[i % coralColors.length],
        emissiveIntensity: 0.45,
        roughness: 0.55
      });
      const cap = new THREE.Mesh(coralGeo, cMat);
      cap.position.set(x + (side * -1.4), OCEAN_FLOOR_Y + h * 0.92, z);
      cap.scale.set(1.5, 1.3, 1.5);
      this.root.add(cap);
    }

    // 2. Swaying Giant Underwater Kelp Ribbons
    this.kelpStrands = [];
    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x169876,
      emissive: 0x063d34,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 38; i++) {
      const side = (i % 2 === 0) ? 1 : -1;
      const x = side * (16 + ((i * 23) % 38));
      const z = -100 + ((i * 17) % 200);
      const height = 10 + ((i * 7) % 13);
      const kGeo = new THREE.PlaneGeometry(1.15, height, 1, 8);
      kGeo.translate(0, height * 0.5, 0);
      const mesh = new THREE.Mesh(kGeo, kelpMat);
      mesh.position.set(x, OCEAN_FLOOR_Y + 0.5, z);
      mesh.rotation.y = (i * 0.9) % Math.PI;
      this.root.add(mesh);
      this.kelpStrands.push({ mesh, geo: kGeo, height, phase: i * 0.77 });
    }

    // 3. Rising Underwater Bubble Plumes
    const BUBBLE_COUNT = 180;
    const bubGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const bubMat = new THREE.MeshBasicMaterial({
      color: 0xb6f8ff,
      transparent: true,
      opacity: 0.48
    });
    this.bubbleMesh = new THREE.InstancedMesh(bubGeo, bubMat, BUBBLE_COUNT);
    this.bubbleMesh.frustumCulled = false;
    this.root.add(this.bubbleMesh);
    this.bubbles = Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
      x: (((i * 37) % 100) - 50) * 1.3,
      y: OCEAN_FLOOR_Y + ((i * 19) % 30),
      z: (((i * 61) % 160) - 80) * 1.2,
      speed: 2.2 + ((i * 13) % 30) * 0.12,
      size: 0.45 + ((i * 7) % 10) * 0.14,
      phase: i * 0.63
    }));
  }

  _buildReefFishSchool() {
    const FISH_COUNT = 85;
    const fishGeo = new THREE.ConeGeometry(0.24, 1.05, 5);
    fishGeo.rotateX(Math.PI * 0.5);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0x54f0ff,
      emissive: 0x1688aa,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.5
    });
    this.reefFishMesh = new THREE.InstancedMesh(fishGeo, fishMat, FISH_COUNT);
    this.reefFishMesh.frustumCulled = false;
    this.root.add(this.reefFishMesh);

    const col = new THREE.Color();
    this.reefFish = Array.from({ length: FISH_COUNT }, (_, i) => {
      col.setHSL(0.46 + (i % 7) * 0.035, 0.85, 0.62);
      this.reefFishMesh.setColorAt(i, col);
      return {
        angle: (i / FISH_COUNT) * Math.PI * 2,
        radius: 14 + (i % 15) * 1.8,
        yBase: -22 + (i % 13) * 1.35,
        speed: 0.24 + (i % 9) * 0.025,
        pos: new THREE.Vector3(),
        dir: new THREE.Vector3(0, 0, 1),
        evade: new THREE.Vector3()
      };
    });
    if (this.reefFishMesh.instanceColor) this.reefFishMesh.instanceColor.needsUpdate = true;
  }

  _buildCoastalSeaBridge() {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.85, metalness: 0.1 });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.92, metalness: 0.06 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf0c248 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x7b8896, roughness: 0.45, metalness: 0.65 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd685 });

    // Main 4-lane Sea-Bridge Highway Deck (y = 11.2, width = 21 m, length = 350 m)
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 1.4, BRIDGE_HALF_LENGTH * 2),
      asphaltMat
    );
    deck.position.set(0, BRIDGE_DECK_Y - 0.7, 0);
    deck.receiveShadow = true;
    this.root.add(deck);

    // Yellow center divider double stripe
    for (const sx of [-0.22, 0.22]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, BRIDGE_HALF_LENGTH * 2), stripeMat);
      line.position.set(sx, BRIDGE_DECK_Y + 0.03, 0);
      this.root.add(line);
    }

    // Side concrete curbs & steel guardrails
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, BRIDGE_HALF_LENGTH * 2), concreteMat);
      curb.position.set(side * (BRIDGE_HALF_WIDTH - 0.35), BRIDGE_DECK_Y + 0.52, 0);
      this.root.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, BRIDGE_HALF_LENGTH * 2), railMat);
      rail.position.set(side * (BRIDGE_HALF_WIDTH - 0.15), BRIDGE_DECK_Y + 1.45, 0);
      this.root.add(rail);
    }

    // Concrete Bridge Piers extending all the way down to the seabed + overhead street lamp pylons!
    const pierHeight = (BRIDGE_DECK_Y - OCEAN_FLOOR_Y) + 4;
    for (let z = -150; z <= 150; z += 30) {
      for (const px of [-7.5, 7.5]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, pierHeight, 3.6), concreteMat);
        pier.position.set(px, OCEAN_FLOOR_Y + pierHeight * 0.5 - 2, z);
        this.root.add(pier);
      }
      // Crossbeam cap
      const cap = new THREE.Mesh(new THREE.BoxGeometry(21.5, 1.8, 4.2), concreteMat);
      cap.position.set(0, BRIDGE_DECK_Y - 2.1, z);
      this.root.add(cap);

      // Street light poles on both sides
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6), railMat);
        pole.position.set(side * (BRIDGE_HALF_WIDTH - 0.35), BRIDGE_DECK_Y + 3.6, z);
        this.root.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), railMat);
        arm.position.set(side * (BRIDGE_HALF_WIDTH - 1.35), BRIDGE_DECK_Y + 6.5, z);
        this.root.add(arm);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.35), lampMat);
        bulb.position.set(side * (BRIDGE_HALF_WIDTH - 2.1), BRIDGE_DECK_Y + 6.38, z);
        this.root.add(bulb);
      }
    }

    // Coastal cliff headlands framing north & south bridge approaches
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x3b4448, roughness: 0.92 });
    const cliffGeo = new THREE.DodecahedronGeometry(26, 1);
    for (const cz of [-195, 195]) {
      for (const cx of [-34, 34]) {
        const c = new THREE.Mesh(cliffGeo, cliffMat);
        c.position.set(cx, 6, cz);
        c.scale.set(1.6, 1.3, 1.2);
        this.root.add(c);
      }
    }
  }

  _buildMovingVehicles() {
    const specs = [
      // Hero Sports Interceptor (lane +1, speeding north)
      { isHero: true,  laneX:  3.6, dirZ:  1, z: -45, speed: 29.0, color: 0xe6352b, type: 'hero' },
      // Convoy Traffic (both directions across 4 lanes!)
      { isHero: false, laneX:  7.2, dirZ:  1, z: -115, speed: 20.5, color: 0x2f7ac9, type: 'truck' },
      { isHero: false, laneX:  3.6, dirZ:  1, z:   18, speed: 24.0, color: 0xe3a826, type: 'sedan' },
      { isHero: false, laneX:  7.2, dirZ:  1, z:   78, speed: 19.0, color: 0xdfe4ea, type: 'tanker' },
      { isHero: false, laneX:  3.6, dirZ:  1, z:  132, speed: 23.5, color: 0x34a86e, type: 'sedan' },
      { isHero: false, laneX: -3.6, dirZ: -1, z:  120, speed: 25.0, color: 0xdc5e18, type: 'sedan' },
      { isHero: false, laneX: -7.2, dirZ: -1, z:   58, speed: 19.5, color: 0x6b7c93, type: 'truck' },
      { isHero: false, laneX: -3.6, dirZ: -1, z:  -12, speed: 24.5, color: 0x9b5de5, type: 'sedan' },
      { isHero: false, laneX: -7.2, dirZ: -1, z:  -78, speed: 18.5, color: 0xf4f6f8, type: 'tanker' },
      { isHero: false, laneX: -3.6, dirZ: -1, z: -136, speed: 23.0, color: 0x16b8b0, type: 'sedan' },
      { isHero: false, laneX:  7.2, dirZ:  1, z:  -18, speed: 21.5, color: 0xc94277, type: 'truck' }
    ];

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.15, metalness: 0.85 });
    const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const fireConeGeo = new THREE.ConeGeometry(1.15, 2.8, 7);

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: sp.color,
        roughness: sp.isHero ? 0.25 : 0.42,
        metalness: sp.isHero ? 0.65 : 0.35
      });

      const len = sp.type === 'tanker' ? 8.8 : (sp.type === 'truck' ? 6.2 : 4.7);
      const wid = sp.type === 'tanker' ? 2.5 : 2.1;
      const hgt = sp.type === 'tanker' ? 2.4 : (sp.type === 'truck' ? 1.8 : 1.15);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, hgt * 0.65, len), bodyMat);
      chassis.position.y = 0.65 + hgt * 0.32;
      chassis.castShadow = true;
      g.add(chassis);

      if (sp.type === 'tanker') {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, len * 0.66, 12), new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.7, roughness: 0.28 }));
        tank.rotation.x = Math.PI * 0.5;
        tank.position.set(0, 1.75, -0.9);
        g.add(tank);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.94, 1.5, 2.1), bodyMat);
        cab.position.set(0, 1.75, len * 0.36);
        g.add(cab);
      } else {
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, hgt * 0.62, len * 0.46), glassMat);
        cabin.position.set(0, 0.72 + hgt * 0.72, sp.type === 'truck' ? 0.85 : -0.15);
        g.add(cabin);
      }

      // Wheels
      for (const wx of [-wid * 0.48, wid * 0.48]) {
        for (const wz of [-len * 0.32, len * 0.32]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(wx, 0.42, wz);
          g.add(w);
        }
      }

      // Headlights + Taillights
      for (const lx of [-wid * 0.34, wid * 0.34]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.1), headLightMat);
        hl.position.set(lx, 0.88, len * 0.5 + 0.04);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.1), tailLightMat);
        tl.position.set(lx, 0.88, -len * 0.5 - 0.04);
        g.add(tl);
      }

      // Live Burn Flame Plume (visible when dragon breathes fire onto this vehicle!)
      const burnMat = new THREE.MeshBasicMaterial({
        color: 0xff6a14,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const burnFlame = new THREE.Mesh(fireConeGeo, burnMat);
      burnFlame.position.set(0, hgt + 1.2, 0);
      burnFlame.visible = false;
      g.add(burnFlame);

      const burnCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.68, 1.85, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff08a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      burnCore.position.set(0, hgt + 0.85, 0);
      burnCore.visible = false;
      g.add(burnCore);

      g.position.set(sp.laneX, BRIDGE_DECK_Y, sp.z);
      g.rotation.y = sp.dirZ > 0 ? 0 : Math.PI;
      this.root.add(g);

      this.vehicles.push({
        id: i,
        ...sp,
        mesh: g,
        bodyMat,
        baseColor: new THREE.Color(sp.color),
        burnFlame,
        burnCore,
        x: sp.laneX,
        z: sp.z,
        curSpeed: sp.speed,
        swerveOffset: 0,
        swerveTarget: 0,
        burnTimer: 0,
        spinOut: 0
      });
    }
  }

  _buildFireAndSplashPools() {
    // 1. Scorching Ground Fire Patches left on the Sea-Bridge by the Dragon's fire breath
    const MAX_PATCHES = 36;
    const patchGeo = new THREE.ConeGeometry(1.5, 2.6, 7);
    const patchMat = new THREE.MeshBasicMaterial({
      color: 0xff7016,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.firePatchMesh = new THREE.InstancedMesh(patchGeo, patchMat, MAX_PATCHES);
    this.firePatchMesh.frustumCulled = false;
    this.root.add(this.firePatchMesh);

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PATCHES; i++) {
      this.firePatchMesh.setMatrixAt(i, zeroMat);
      this.groundFires.push({ active: false, x: 0, z: 0, age: 0, life: 4.5, radius: 1.0 });
    }
    this.firePatchMesh.instanceMatrix.needsUpdate = true;
    this._patchCursor = 0;

    // 2. Ocean Breach & Plunge Water Splash Spray Particles!
    const MAX_SPLASH = 140;
    const spGeo = new THREE.IcosahedronGeometry(0.55, 0);
    const spMat = new THREE.MeshBasicMaterial({
      color: 0xdffbff,
      transparent: true,
      opacity: 0.78
    });
    this.splashMesh = new THREE.InstancedMesh(spGeo, spMat, MAX_SPLASH);
    this.splashMesh.frustumCulled = false;
    this.root.add(this.splashMesh);
    for (let i = 0; i < MAX_SPLASH; i++) {
      this.splashMesh.setMatrixAt(i, zeroMat);
      this.splashes.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), age: 0, life: 1.5, size: 1 });
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;
    this._splashCursor = 0;
  }

  /**
   * Called when Dragon's fire breath impacts the bridge deck or vehicles!
   */
  applyFireImpact(worldPos) {
    // Check if near any vehicle -> ignite it & cause panic swerve!
    for (const v of this.vehicles) {
      const dx = worldPos.x - v.x;
      const dz = worldPos.z - v.z;
      if (dx * dx + dz * dz < 42) {
        if (v.burnTimer <= 0.1) {
          this.vehiclesTorchedTotal++;
        }
        v.burnTimer = Math.max(v.burnTimer, 5.2);
        v.swerveTarget = (v.x >= 0 ? 1 : -1) * (Math.random() > 0.5 ? 1.8 : -1.8);
        v.spinOut = Math.min(1.0, v.spinOut + 0.35);
      }
    }

    // Spawn blazing fire patch on bridge asphalt (throttled spacing)
    if (Math.abs(worldPos.x) <= BRIDGE_HALF_WIDTH - 0.8 && Math.abs(worldPos.z) <= BRIDGE_HALF_LENGTH - 4) {
      let tooClose = false;
      for (const gf of this.groundFires) {
        if (gf.active && Math.hypot(gf.x - worldPos.x, gf.z - worldPos.z) < 3.4) {
          gf.age = Math.max(0, gf.age - 0.6); // stoke existing flame!
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        const gf = this.groundFires[this._patchCursor];
        this._patchCursor = (this._patchCursor + 1) % this.groundFires.length;
        gf.active = true;
        gf.x = worldPos.x;
        gf.z = worldPos.z;
        gf.age = 0;
        gf.life = 4.5 + Math.random() * 2.5;
        gf.radius = 0.85 + Math.random() * 0.65;
      }
    }
  }

  /**
   * Trigger a towering foam/water splash burst when Dragon breaches out of or plunges into the ocean!
   */
  triggerOceanSplash(x, z, intensity = 1.0) {
    this.breachSplashesTriggered++;
    const count = Math.floor(42 * intensity);
    for (let i = 0; i < count; i++) {
      const sp = this.splashes[this._splashCursor];
      this._splashCursor = (this._splashCursor + 1) % this.splashes.length;
      sp.active = true;
      sp.age = 0;
      sp.life = 1.0 + Math.random() * 1.1;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 4.2;
      sp.pos.set(x + Math.cos(ang) * rad, 0.3, z + Math.sin(ang) * rad);
      const outSpd = (6 + Math.random() * 13) * intensity;
      sp.vel.set(Math.cos(ang) * outSpd, (11 + Math.random() * 17) * intensity, Math.sin(ang) * outSpd);
      sp.size = (0.7 + Math.random() * 1.6) * intensity;
    }
  }

  getHeroVehicle() {
    return this.vehicles[0];
  }

  /**
   * Pick a good moving target vehicle near the middle of the sea-bridge for Dragon fire runs!
   */
  pickBridgeTargetVehicle(preferHero = false) {
    if (preferHero && Math.abs(this.vehicles[0].z) < 120) {
      return this.vehicles[0];
    }
    let best = this.vehicles[0];
    let bestScore = Infinity;
    for (const v of this.vehicles) {
      const score = Math.abs(v.z) + (v.burnTimer > 0.5 ? 65 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  update(time, dt, dragonHeadPos) {
    // 1. Animate Ocean Surface Waves
    const wpos = this.waterGeo.attributes.position;
    for (let i = 0; i < wpos.count; i++) {
      const x = wpos.getX(i);
      const z = wpos.getZ(i);
      const y = Math.sin(x * 0.055 + time * 1.4) * 0.52
              + Math.cos(z * 0.048 - time * 1.15) * 0.46
              + Math.sin((x + z) * 0.08 + time * 2.1) * 0.22;
      wpos.setY(i, y);
    }
    wpos.needsUpdate = true;
    this.waterGeo.computeVertexNormals();

    // 2. Sway Underwater Giant Kelp
    for (const k of this.kelpStrands) {
      const kp = k.geo.attributes.position;
      for (let i = 0; i < kp.count; i++) {
        const y = kp.getY(i);
        const u = y / k.height;
        kp.setZ(i, Math.sin(time * 1.6 + k.phase - u * 3.2) * (1.25 * u * u));
      }
      kp.needsUpdate = true;
    }

    // 3. Rise Underwater Bubbles
    const identityQ = this._quat.identity();
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y += b.speed * dt;
      if (b.y > -0.4) b.y = OCEAN_FLOOR_Y + 0.5;
      const bx = b.x + Math.sin(time * 2.2 + b.phase) * 0.65;
      const bz = b.z + Math.cos(time * 1.9 + b.phase) * 0.65;
      this._v1.set(bx, b.y, bz);
      this._scaleV.setScalar(b.size);
      this._mat4.compose(this._v1, identityQ, this._scaleV);
      this.bubbleMesh.setMatrixAt(i, this._mat4);
    }
    this.bubbleMesh.instanceMatrix.needsUpdate = true;

    // 4. Update Ambient Reef Fish School (parts organically around the Fish-Dragon!)
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < this.reefFish.length; i++) {
      const rf = this.reefFish[i];
      rf.angle += rf.speed * dt;
      const tx = Math.cos(rf.angle) * rf.radius;
      const tz = Math.sin(rf.angle) * (rf.radius * 1.85);
      const ty = rf.yBase + Math.sin(time * 1.4 + i) * 1.4;
      rf.pos.set(tx, ty, tz);

      // Part away smoothly if Dragon swims nearby
      if (dragonHeadPos && dragonHeadPos.y < 1.0) {
        this._v1.subVectors(rf.pos, dragonHeadPos);
        const dSq = this._v1.lengthSq();
        if (dSq < 196 && dSq > 0.01) {
          const push = (14.0 - Math.sqrt(dSq)) * 0.72;
          rf.evade.lerp(this._v1.normalize().multiplyScalar(push), Math.min(1, dt * 6));
        } else {
          rf.evade.multiplyScalar(1.0 - Math.min(1, dt * 2.2));
        }
        rf.pos.add(rf.evade);
      }

      rf.dir.set(-Math.sin(rf.angle) * rf.radius, 0, Math.cos(rf.angle) * rf.radius * 1.85).normalize();
      this._quat.setFromUnitVectors(zAxis, rf.dir);
      this._scaleV.setScalar(1.0);
      this._mat4.compose(rf.pos, this._quat, this._scaleV);
      this.reefFishMesh.setMatrixAt(i, this._mat4);
    }
    this.reefFishMesh.instanceMatrix.needsUpdate = true;

    // 5. Update 11 Moving Vehicles on the Coastal Sea-Bridge!
    for (const v of this.vehicles) {
      // Panic dodge if Dragon is swooping low overhead!
      let panicBoost = 1.0;
      if (dragonHeadPos && dragonHeadPos.y > 8 && dragonHeadPos.y < 32) {
        const dz = Math.abs(dragonHeadPos.z - v.z);
        if (dz < 28 && Math.abs(dragonHeadPos.x - v.x) < 16) {
          panicBoost = 1.28;
          if (Math.abs(v.swerveTarget) < 0.2) {
            v.swerveTarget = (v.x > dragonHeadPos.x ? 1 : -1) * 1.4;
          }
        }
      }

      // Burn reaction (slows down slightly, scorches dark, flickers roaring fire!)
      if (v.burnTimer > 0) {
        v.burnTimer = Math.max(0, v.burnTimer - dt);
        v.burnFlame.visible = true;
        v.burnCore.visible = true;
        const flk = 0.82 + 0.35 * Math.sin(time * 28 + v.id * 3);
        const fade = Math.min(1, v.burnTimer * 0.6);
        v.burnFlame.scale.set(flk * fade, (0.9 + 0.4 * Math.cos(time * 23 + v.id)) * fade, flk * fade);
        v.burnCore.scale.set(flk * fade, flk * fade, flk * fade);
        v.bodyMat.color.lerpColors(v.baseColor, new THREE.Color(0x281c18), 0.65 * fade);
        v.curSpeed = THREE.MathUtils.lerp(v.curSpeed, v.speed * 0.58, Math.min(1, dt * 3));
      } else {
        v.burnFlame.visible = false;
        v.burnCore.visible = false;
        v.bodyMat.color.lerp(v.baseColor, Math.min(1, dt * 1.5));
        v.curSpeed = THREE.MathUtils.lerp(v.curSpeed, v.speed * panicBoost, Math.min(1, dt * 2.5));
        v.swerveTarget *= Math.max(0, 1 - dt * 1.2);
      }

      v.spinOut = Math.max(0, v.spinOut - dt * 0.9);
      v.swerveOffset = THREE.MathUtils.lerp(v.swerveOffset, v.swerveTarget, Math.min(1, dt * 4.0));
      v.x = THREE.MathUtils.clamp(v.laneX + v.swerveOffset, -BRIDGE_HALF_WIDTH + 1.8, BRIDGE_HALF_WIDTH - 1.8);
      v.z += v.dirZ * v.curSpeed * dt;

      // Seamless highway wrap-around
      if (v.z > BRIDGE_HALF_LENGTH - 6) v.z = -BRIDGE_HALF_LENGTH + 6;
      if (v.z < -BRIDGE_HALF_LENGTH + 6) v.z = BRIDGE_HALF_LENGTH - 6;

      v.mesh.position.set(v.x, BRIDGE_DECK_Y, v.z);
      const baseYaw = v.dirZ > 0 ? 0 : Math.PI;
      const swayYaw = (v.swerveTarget - v.swerveOffset) * 0.14 * v.dirZ + Math.sin(time * 12 + v.id) * v.spinOut * 0.28;
      v.mesh.rotation.y = baseYaw + swayYaw;
    }

    // 6. Update Blazing Scorched Ground Fire Patches on Bridge
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    let activePatches = 0;
    for (let i = 0; i < this.groundFires.length; i++) {
      const gf = this.groundFires[i];
      if (!gf.active) {
        this.firePatchMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      gf.age += dt;
      if (gf.age >= gf.life) {
        gf.active = false;
        this.firePatchMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      activePatches++;
      const t = gf.age / gf.life;
      const fade = t < 0.15 ? (t / 0.15) : (1.0 - (t - 0.15) / 0.85);
      const flicker = 0.85 + 0.3 * Math.sin(time * 24 + i * 2.1);
      this._v1.set(gf.x, BRIDGE_DECK_Y + 0.85 * fade * flicker, gf.z);
      this._quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), time * 3.5 + i);
      this._scaleV.set(gf.radius * fade, gf.radius * fade * flicker, gf.radius * fade);
      this._mat4.compose(this._v1, this._quat, this._scaleV);
      this.firePatchMesh.setMatrixAt(i, this._mat4);
    }
    this.activeFirePatches = activePatches;
    this.firePatchMesh.instanceMatrix.needsUpdate = true;

    // 7. Update Ocean Breach / Plunge Splash Particles
    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      if (!sp.active) {
        this.splashMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      sp.age += dt;
      if (sp.age >= sp.life || sp.pos.y < -1.0) {
        sp.active = false;
        this.splashMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      sp.pos.addScaledVector(sp.vel, dt);
      sp.vel.y -= 24.0 * dt;
      const sc = sp.size * (1.0 - (sp.age / sp.life) * 0.7);
      this._quat.identity();
      this._scaleV.setScalar(sc);
      this._mat4.compose(sp.pos, this._quat, this._scaleV);
      this.splashMesh.setMatrixAt(i, this._mat4);
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;
  }
}
