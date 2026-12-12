// ReefCorridorWorld.js — Endless Sunlit Reef Stampede Corridor + Agile Cubefield Hydro-Runner Craft

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export class ReefCorridorWorld {
  constructor(scene) {
    this.scene = scene;
    this.corridorHalfW = 15.0; // Navigable corridor: x in [-15, +15]
    this.scrollDist = 0;

    this._buildSkyAndLighting();
    this._buildWaterAndFloor();
    this._buildSpeedStreaks();
    this._buildScrollingReefWalls();
  }

  _buildSkyAndLighting() {
    this.scene.background = new THREE.Color(0x9ee5f5);
    this.scene.fog = new THREE.FogExp2(0x9be2f2, 0.0058);

    this.hemiLight = new THREE.HemisphereLight(0xd9f7ff, 0x1a7488, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 2.35);
    this.sunLight.position.set(36, 62, 24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 200;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Subtle cool cyan back-rim to pop orange tigerfish & ivory antlers head-on
    const rim = new THREE.DirectionalLight(0x66e8ff, 0.72);
    rim.position.set(-22, 18, -60);
    this.scene.add(rim);
  }

  _buildWaterAndFloor() {
    // Sunlit turquoise-sand reef bed below water
    const bedGeo = new THREE.PlaneGeometry(140, 320, 1, 1);
    bedGeo.rotateX(-Math.PI / 2);
    const bedMat = new THREE.MeshStandardMaterial({
      color: 0x168098,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.position.set(0, -1.65, -95);
    bed.receiveShadow = true;
    this.scene.add(bed);

    // Translucent crystal reef surface water plane
    const waterGeo = new THREE.PlaneGeometry(140, 320, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x18b4c9,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.72,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(0, 0.0, -95);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Subtle glowing turquoise lane edge boundary rails on the water surface (x = ±15)
    const railGeo = new THREE.BoxGeometry(0.32, 0.14, 280);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x8ef7ff,
      emissive: 0x22a8bd,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (this.corridorHalfW + 0.35), 0.05, -95);
      this.scene.add(rail);
    }
  }

  _buildSpeedStreaks() {
    // Endless scrolling bright caustic & water-current speed dashes so forward rush feels razor-fast!
    const count = 130;
    const geo = new THREE.BoxGeometry(0.18, 0.03, 5.2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbefbff,
      transparent: true,
      opacity: 0.42,
    });
    this.streakMesh = new THREE.InstancedMesh(geo, mat, count);
    this.streakData = [];
    this._dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const x = (Math.random() * 2 - 1) * (this.corridorHalfW - 0.6);
      const z = -220 + Math.random() * 250;
      const len = 0.65 + Math.random() * 1.45;
      const width = 0.7 + Math.random() * 1.2;
      this.streakData.push({ x, z, len, width });
    }
    this.scene.add(this.streakMesh);
  }

  _buildScrollingReefWalls() {
    // Recycled flanking flat-color coastal limestone cliffs, coral spires & distant arches
    this.wallChunks = [];
    const chunkCount = 16;
    const chunkSpacing = 16.5;
    this.chunkSpan = chunkCount * chunkSpacing;

    const rockColors = [0xd49c6a, 0xc48252, 0xb06e46, 0x8e725e];
    const coralColors = [0xff6b8b, 0xff9f43, 0x3bd6c6, 0xc77dff, 0xffd166];

    const rockMats = rockColors.map((c) => new THREE.MeshStandardMaterial({
      color: c, flatShading: true, roughness: 0.85,
    }));
    const coralMats = coralColors.map((c) => new THREE.MeshStandardMaterial({
      color: c, flatShading: true, roughness: 0.65,
    }));
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.65 });

    const rockGeoA = new THREE.DodecahedronGeometry(1, 0);
    const spireGeo = new THREE.ConeGeometry(1, 2.4, 6);
    const coralGeo = new THREE.OctahedronGeometry(1, 0);
    const foamGeo = new THREE.CylinderGeometry(1.1, 1.3, 0.08, 7);

    for (let i = 0; i < chunkCount; i++) {
      const grp = new THREE.Group();
      const zInit = 26 - i * chunkSpacing;
      grp.position.z = zInit;

      for (const side of [-1, 1]) {
        const seed = (i * 7 + (side > 0 ? 3 : 1)) % 11;
        // Main terraced coastal rock stack
        const rH = 5.5 + (seed % 5) * 2.4;
        const rW = 4.2 + (seed % 3) * 1.8;
        const rock = new THREE.Mesh(rockGeoA, rockMats[(i + (side > 0 ? 1 : 0)) % rockMats.length]);
        rock.scale.set(rW, rH, 5.2 + (seed % 4) * 1.1);
        rock.position.set(side * (this.corridorHalfW + 3.8 + (seed % 3) * 1.4), rH * 0.42 - 1.2, 0);
        rock.rotation.set(0.1 * side, seed * 0.5, 0.08 * side);
        rock.castShadow = true;
        rock.receiveShadow = true;
        grp.add(rock);

        // Tall background sea-stack spire for dramatic canyon depth
        const spireH = 8.0 + ((seed * 3) % 7) * 2.8;
        const spire = new THREE.Mesh(spireGeo, rockMats[(seed + 2) % rockMats.length]);
        spire.scale.set(3.4 + (seed % 3), spireH * 0.5, 3.6);
        spire.position.set(side * (this.corridorHalfW + 10.5 + (seed % 4) * 2.2), spireH * 0.45 - 1.5, -4.5);
        spire.rotation.y = seed * 0.8;
        grp.add(spire);

        // Vibrant flat-color coral cluster hugging the waterline edge
        for (let k = 0; k < 2; k++) {
          const coral = new THREE.Mesh(coralGeo, coralMats[(i * 2 + k + (side > 0 ? 2 : 0)) % coralMats.length]);
          const cs = 1.1 + ((seed + k) % 3) * 0.55;
          coral.scale.set(cs * 1.15, cs * 1.45, cs);
          coral.position.set(
            side * (this.corridorHalfW + 1.4 + k * 1.3),
            cs * 0.45 - 0.25,
            (k === 0 ? 3.2 : -3.8)
          );
          coral.rotation.set(0.2 * k, seed + k, -0.15 * side);
          grp.add(coral);
        }

        // Shoreline foam collar
        const foam = new THREE.Mesh(foamGeo, foamMat);
        foam.scale.set(rW * 0.95, 1, 4.4);
        foam.position.set(side * (this.corridorHalfW + 3.2), 0.04, 0);
        grp.add(foam);
      }

      // Every 5th chunk, add a soaring high natural sandstone Reef Arch high over the channel!
      if (i % 5 === 2) {
        const archMat = rockMats[1];
        const archGeo = new THREE.TorusGeometry(this.corridorHalfW + 5.0, 2.35, 6, 14, Math.PI);
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(0, 1.5, 0);
        arch.scale.set(1.0, 0.82, 1.15);
        grp.add(arch);
      }

      this.scene.add(grp);
      this.wallChunks.push(grp);
    }
  }

  update(dt, forwardSpeed) {
    this.scrollDist += forwardSpeed * dt;

    // Scroll speed streaks toward +Z
    const streakSpeed = forwardSpeed * 1.25;
    for (let i = 0; i < this.streakData.length; i++) {
      const s = this.streakData[i];
      s.z += streakSpeed * dt;
      if (s.z > 28) {
        s.z -= 250;
        s.x = (Math.random() * 2 - 1) * (this.corridorHalfW - 0.6);
      }
      this._dummy.position.set(s.x, 0.04, s.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(s.width, 1, s.len);
      this._dummy.updateMatrix();
      this.streakMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;

    // Scroll flanking coral canyon chunks seamlessly toward +Z
    for (let i = 0; i < this.wallChunks.length; i++) {
      const grp = this.wallChunks[i];
      grp.position.z += forwardSpeed * dt;
      if (grp.position.z > 32) {
        grp.position.z -= this.chunkSpan;
      }
    }
  }
}

/**
 * Agile Coastal Reef Hydro-Runner Craft (Player vehicle for Cubefield-style fish maze dodging)
 * Faces -Z (into the oncoming Horned Tigerfish swarm!).
 */
export class ReefRunnerCraft {
  constructor(scene, corridorHalfW = 15.0) {
    this.scene = scene;
    this.corridorHalfW = corridorHalfW;
    this.maxX = corridorHalfW - 1.85;

    this.x = 0;
    this.vx = 0;
    this.z = 0;
    this.bankAngle = 0;
    this.yawAngle = 0;
    this.bobPhase = 0;

    // Gameplay state
    this.baseSpeed = 30.0;
    this.forwardSpeed = 30.0;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.invulnTimer = 0;
    this.knockVx = 0;
    this.hitRollImpulse = 0;
    this.hull = 5;
    this.maxHull = 5;
    this.autoPilot = true;
    this.steerInput = 0; // -1 left, +1 right
    this.autoTargetX = 0;

    this.root = new THREE.Group();
    this.hullGroup = new THREE.Group();
    this.root.add(this.hullGroup);
    this.wheels = [];

    this._buildCraftMesh();
    this._buildWakeSprays();
    this.scene.add(this.root);
  }

  _buildCraftMesh() {
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xf4f9fc, flatShading: true, roughness: 0.42, metalness: 0.14 });
    const mTeal = new THREE.MeshStandardMaterial({ color: 0x0e8da8, flatShading: true, roughness: 0.45, metalness: 0.18 });
    const mSlate = new THREE.MeshStandardMaterial({ color: 0x20303b, flatShading: true, roughness: 0.65, metalness: 0.25 });
    const mGlass = new THREE.MeshStandardMaterial({ color: 0x5beaff, emissive: 0x105b73, emissiveIntensity: 0.45, flatShading: true, roughness: 0.2, metalness: 0.4 });
    const mGlow = new THREE.MeshStandardMaterial({ color: 0x8efbff, emissive: 0x22d9f5, emissiveIntensity: 1.4, roughness: 0.2 });
    const mAccent = new THREE.MeshStandardMaterial({ color: 0xffb703, flatShading: true, roughness: 0.45 });

    // Hydrofoil catamaran hull base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 3.15), mSlate);
    base.position.set(0, 0.42, 0.05);
    base.castShadow = true;
    this.hullGroup.add(base);

    // Sculpted white armored upper deck (tapered nose facing -Z)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.36, 2.35), mWhite);
    deck.position.set(0, 0.72, 0.18);
    deck.castShadow = true;
    this.hullGroup.add(deck);

    // Aerodynamic sloped front nose cone (-Z)
    const noseGeo = new THREE.ConeGeometry(0.92, 1.45, 4);
    noseGeo.rotateY(Math.PI / 4);
    noseGeo.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, mTeal);
    nose.scale.set(1.02, 0.56, 1.0);
    nose.position.set(0, 0.62, -1.55);
    nose.castShadow = true;
    this.hullGroup.add(nose);

    // Racing stripe accent
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 2.45), mAccent);
    stripe.position.set(0, 0.92, -0.05);
    this.hullGroup.add(stripe);

    // Forward-swept canopy cockpit
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.44, 1.32), mGlass);
    canopy.position.set(0, 1.04, 0.15);
    canopy.rotation.x = 0.12;
    canopy.castShadow = true;
    this.hullGroup.add(canopy);

    // Rear spoiler wing + dual side stabilizers
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.10, 0.42), mTeal);
    wing.position.set(0, 1.24, 1.32);
    wing.castShadow = true;
    this.hullGroup.add(wing);
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.32), mSlate);
      strut.position.set(s * 0.68, 1.02, 1.28);
      this.hullGroup.add(strut);

      // Front hydro-guard bull-bar fins
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.75), mAccent);
      bumper.position.set(s * 0.72, 0.48, -1.22);
      bumper.rotation.y = s * -0.25;
      this.hullGroup.add(bumper);

      // Rear twin hydro-thruster nozzles (glowing cyan!)
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.38, 8), mSlate);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(s * 0.42, 0.62, 1.62);
      this.hullGroup.add(nozzle);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.10, 8), mGlow);
      core.rotation.x = Math.PI / 2;
      core.position.set(s * 0.42, 0.62, 1.78);
      this.hullGroup.add(core);
    }

    // 4 wide amphibious paddle wheels spinning on water surface
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.38, 6);
    rimGeo.rotateZ(Math.PI / 2);
    const wheelCoords = [
      [-0.96, 0.38, -0.96],
      [ 0.96, 0.38, -0.96],
      [-1.00, 0.40,  0.96],
      [ 1.00, 0.40,  0.96],
    ];
    for (const [wx, wy, wz] of wheelCoords) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.add(new THREE.Mesh(wheelGeo, mSlate));
      wg.add(new THREE.Mesh(rimGeo, mAccent));
      this.hullGroup.add(wg);
      this.wheels.push(wg);
    }

    // Subtle glowing underglow / boost thruster light
    this.thrusterLight = new THREE.PointLight(0x38eeff, 2.2, 10);
    this.thrusterLight.position.set(0, 0.65, 2.2);
    this.hullGroup.add(this.thrusterLight);
  }

  _buildWakeSprays() {
    // Twin dynamic whitewater V-wake ribbons trailing behind craft
    const wakeGeo = new THREE.PlaneGeometry(0.55, 6.2);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe8fdff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    this.wakeLeft = new THREE.Mesh(wakeGeo, wakeMat);
    this.wakeRight = new THREE.Mesh(wakeGeo, wakeMat);
    this.wakeLeft.position.set(-1.15, 0.06, 4.1);
    this.wakeLeft.rotation.y = 0.14;
    this.wakeRight.position.set(1.15, 0.06, 4.1);
    this.wakeRight.rotation.y = -0.14;
    this.root.add(this.wakeLeft, this.wakeRight);
  }

  triggerBoost() {
    if (this.boostCooldown > 0) return false;
    this.boostTimer = 1.15;
    this.boostCooldown = 2.6;
    return true;
  }

  applyHit(fishX) {
    if (this.invulnTimer > 0) return false;
    this.invulnTimer = 1.35;
    const pushDir = this.x >= fishX ? 1 : -1;
    this.knockVx = pushDir * 19.0;
    this.hitRollImpulse = -pushDir * 0.65;
    this.forwardSpeed = Math.max(18, this.forwardSpeed * 0.65);
    this.hull = Math.max(0, this.hull - 1);
    return true;
  }

  resetRun() {
    this.x = 0;
    this.vx = 0;
    this.knockVx = 0;
    this.hitRollImpulse = 0;
    this.bankAngle = 0;
    this.yawAngle = 0;
    this.hull = this.maxHull;
    this.invulnTimer = 0;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.forwardSpeed = this.baseSpeed;
  }

  /**
   * Smart Cubefield Auto-Weave Pilot: scans upcoming charging Horned Tigerfish and chooses
   * the cleanest, highest-clearance weaving lane while keeping dramatic momentum!
   */
  computeAutoWeaveSteer(activeFishList, safeGuideX = 0) {
    // Evaluate 33 candidate X targets across [-maxX, +maxX] with immediate path-safety check
    const samples = 33;
    let bestX = this.x;
    let bestScore = -1e9;

    for (let i = 0; i < samples; i++) {
      const frac = i / (samples - 1);
      const candX = -this.maxX + frac * (this.maxX * 2);

      // Mild preference for smooth carving near current X and safe corridor guide
      let score = -Math.abs(candX - this.x) * 0.85 - Math.abs(candX - safeGuideX) * 0.15;
      const wallMargin = this.maxX - Math.abs(candX);
      if (wallMargin < 1.2) score -= (1.2 - wallMargin) * 4.0;

      for (let f = 0; f < activeFishList.length; f++) {
        const fish = activeFishList[f];
        if (!fish.active) continue;
        if (fish.z < -76 || fish.z > 3.5) continue;
        // Only dodge fish near waterline collision band (ignore deep submerged & high-leaping overhead fish!)
        if (fish.y !== undefined && (fish.y < -0.45 || fish.y > 1.95)) continue;

        const distZ = Math.max(0.25, -fish.z + 2.2);
        const dx = Math.abs(candX - fish.x);
        const dangerRadius = fish.hitRadius + 1.55;

        // Penalize landing inside a fish's lane
        if (dx < dangerRadius + 1.5) {
          const proximity = 1.0 - (distZ / 78.0);
          const urgency = 1.0 + proximity * proximity * 24.0;
          if (dx < dangerRadius) {
            score -= (dangerRadius - dx + 1.5) * 48.0 * urgency;
          } else {
            score -= (dangerRadius + 1.5 - dx) * 5.0 * urgency;
          }
        }

        // Prevent cutting sideways THROUGH an imminent fish (z in [-22, +2.5])!
        if (fish.z > -22 && fish.z < 2.5) {
          const minPathX = Math.min(this.x, candX) - dangerRadius * 0.72;
          const maxPathX = Math.max(this.x, candX) + dangerRadius * 0.72;
          if (fish.x > minPathX && fish.x < maxPathX) {
            const closeFactor = 1.0 - Math.max(0, -fish.z) / 22.0;
            score -= 180.0 * (0.4 + closeFactor * 2.5);
          }
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestX = candX;
      }
    }

    this.autoTargetX = THREE.MathUtils.lerp(this.autoTargetX, bestX, 0.42);
    const err = this.autoTargetX - this.x;
    return THREE.MathUtils.clamp(err * 0.62, -1, 1);
  }

  update(dt, speedMul = 1.0, activeFishList = [], safeGuideX = 0) {
    this.bobPhase += dt * 7.5;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    const targetSpeed = (this.baseSpeed * speedMul) + (this.boostTimer > 0 ? 18.0 : 0);
    this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, targetSpeed, Math.min(1, dt * 4.2));

    let steer = this.steerInput;
    if (this.autoPilot) {
      steer = this.computeAutoWeaveSteer(activeFishList, safeGuideX);
    }

    // Crisp Cubefield lateral carving acceleration + tight damping
    const maxLatSpeed = (this.boostTimer > 0 ? 31.0 : 24.5) * Math.max(0.85, Math.min(1.35, speedMul));
    const targetVx = steer * maxLatSpeed;
    const responsiveness = this.autoPilot ? 11.5 : 14.5;
    this.vx = THREE.MathUtils.lerp(this.vx, targetVx, Math.min(1, dt * responsiveness));

    this.knockVx *= Math.exp(-dt * 5.5);
    this.hitRollImpulse *= Math.exp(-dt * 6.5);

    this.x += (this.vx + this.knockVx) * dt;
    if (this.x < -this.maxX) {
      this.x = -this.maxX;
      this.vx = Math.max(0, this.vx);
    } else if (this.x > this.maxX) {
      this.x = this.maxX;
      this.vx = Math.min(0, this.vx);
    }

    // Dramatic Cubefield banking roll & subtle carve yaw!
    const targetBank = -THREE.MathUtils.clamp(this.vx / 22.0, -1, 1) * 0.46 + this.hitRollImpulse;
    const targetYaw = -THREE.MathUtils.clamp(this.vx / 26.0, -1, 1) * 0.24;
    this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, targetBank, Math.min(1, dt * 13));
    this.yawAngle = THREE.MathUtils.lerp(this.yawAngle, targetYaw, Math.min(1, dt * 12));

    const waterBob = Math.sin(this.bobPhase) * 0.055 + (this.boostTimer > 0 ? 0.14 : 0);
    this.root.position.set(this.x, waterBob, this.z);
    this.hullGroup.rotation.set(
      (this.boostTimer > 0 ? 0.08 : 0) + Math.sin(this.bobPhase * 0.7) * 0.02,
      this.yawAngle,
      this.bankAngle
    );

    // Invulnerability blink feedback on hit
    if (this.invulnTimer > 0) {
      this.hullGroup.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.hullGroup.visible = true;
    }

    // Spin amphibious paddle wheels
    const wheelSpin = dt * this.forwardSpeed * 0.9;
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].rotation.x -= wheelSpin;
    }

    // Boost thruster glow & wake intensity
    this.thrusterLight.intensity = this.boostTimer > 0 ? 6.0 : 2.2;
    const wakeScaleZ = 0.85 + (this.forwardSpeed / 36.0) * 0.65;
    this.wakeLeft.scale.set(1, 1, wakeScaleZ);
    this.wakeRight.scale.set(1, 1, wakeScaleZ);
  }
}
