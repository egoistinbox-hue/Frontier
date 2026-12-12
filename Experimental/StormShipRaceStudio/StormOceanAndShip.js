// StormOceanAndShip.js — Violent Stormy Ocean, Lightning, Driving Rain & 260m Pitching/Rolling/Yawing Container Ship

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const STORM_PRESETS = {
  gale:      { label: 'Gale Force (Rough Seas)',     rollAmp: 0.17, pitchAmp: 0.055, yawAmp: 0.065, waveAmp: 3.4, rainRate: 1.0 },
  hurricane: { label: 'Hurricane (Heavy Swells)',    rollAmp: 0.25, pitchAmp: 0.082, yawAmp: 0.095, waveAmp: 5.2, rainRate: 1.4 },
  typhoon:   { label: 'Super Typhoon (Extreme Roll)',rollAmp: 0.33, pitchAmp: 0.105, yawAmp: 0.130, waveAmp: 7.0, rainRate: 1.8 },
};

export const DECK_BOUNDS = {
  halfWidth: 19.5,   // Inner clear racing deck X ∈ [-19.5, +19.5]
  minZ: -112,        // Stern turnaround
  maxZ:  112,        // Bow turnaround
  deckY: 0.0,        // Ship-local steel deck height
};

export class StormOceanAndShip {
  constructor(scene, presetKey = 'hurricane') {
    this.scene = scene;
    this.presetKey = presetKey;
    this.preset = STORM_PRESETS[presetKey];

    this.time = 0;
    this.rogueWaveTimer = 0;
    this.rogueWaveDir = 1;
    this.lightningTimer = 4.2;
    this.lightningFlash = 0;

    // Live ship kinematics (exposed to loose cargo, cranes & racing cars!)
    this.roll = 0;       // Rotation around Z (side-to-side port/starboard tilt!)
    this.pitch = 0;      // Rotation around X (bow up/down!)
    this.yaw = 0;        // Rotation around Y (storm yaw twist!)
    this.heave = 0;      // Vertical wave rise/fall
    this.rollVel = 0;
    this.pitchVel = 0;
    this.yawVel = 0;
    this.prevRoll = 0;
    this.prevPitch = 0;
    this.prevYaw = 0;

    // Ship-local effective slope/inertial acceleration (m/s²) acting on loose cargo & cars!
    this.deckAccelX = 0;
    this.deckAccelZ = 0;

    this.shipRoot = new THREE.Group();
    this.scene.add(this.shipRoot);

    this._buildStormSkyAndLights();
    this._buildStormOcean();
    this._buildContainerShipHullAndBridge();
    this._buildRainAndDeckVFX();
  }

  setPreset(key) {
    if (!STORM_PRESETS[key]) return;
    this.presetKey = key;
    this.preset = STORM_PRESETS[key];
  }

  triggerRogueWave() {
    this.rogueWaveTimer = 5.4;
    this.rogueWaveDir = -this.rogueWaveDir;
    this.lightningFlash = 1.0;
    this.emitSprayBurst(0, 6, 118, 45, 22);
  }

  _buildStormSkyAndLights() {
    this.baseBg = new THREE.Color(0x1b2938);
    this.flashBg = new THREE.Color(0x88b4d8);
    this.scene.background = this.baseBg.clone();
    this.scene.fog = new THREE.FogExp2(0x1c2b3b, 0.0034);

    this.hemi = new THREE.HemisphereLight(0x8fb5d6, 0x172633, 1.05);
    this.scene.add(this.hemi);

    this.sunLight = new THREE.DirectionalLight(0xc2dcf5, 1.85);
    this.sunLight.position.set(85, 115, 65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 360;
    const d = 145;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    // Warm ship deck floodlight fill so containers & cars pop crisply in the storm!
    this.deckFill = new THREE.DirectionalLight(0xffcf88, 0.72);
    this.deckFill.position.set(-60, 55, -80);
    this.scene.add(this.deckFill);

    this.lightningLight = new THREE.DirectionalLight(0xd8f0ff, 0);
    this.lightningLight.position.set(-120, 140, 90);
    this.scene.add(this.lightningLight);
  }

  _buildStormOcean() {
    this.oceanGeo = new THREE.PlaneGeometry(760, 760, 76, 76);
    this.oceanGeo.rotateX(-Math.PI / 2);
    const pos = this.oceanGeo.attributes.position;
    this.oceanBaseXZ = new Float32Array(pos.count * 2);
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      this.oceanBaseXZ[i * 2 + 0] = pos.getX(i);
      this.oceanBaseXZ[i * 2 + 1] = pos.getZ(i);
      cols[i * 3 + 0] = 0.08;
      cols[i * 3 + 1] = 0.22;
      cols[i * 3 + 2] = 0.30;
    }
    this.oceanGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.34,
      metalness: 0.24,
    });
    this.oceanMesh = new THREE.Mesh(this.oceanGeo, mat);
    this.oceanMesh.position.y = -11.5;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    this._cDeep = new THREE.Color(0x0b1f2e);
    this._cMid = new THREE.Color(0x164257);
    this._cFoam = new THREE.Color(0xcce6f2);
    this._cTmp = new THREE.Color();
  }

  _buildContainerShipHullAndBridge() {
    const mHullRed = new THREE.MeshStandardMaterial({ color: 0xa62c22, flatShading: true, roughness: 0.62, metalness: 0.30 });
    const mHullDark = new THREE.MeshStandardMaterial({ color: 0x24303c, flatShading: true, roughness: 0.56, metalness: 0.42 });
    const mDeck = new THREE.MeshStandardMaterial({ color: 0x3b4856, flatShading: true, roughness: 0.42, metalness: 0.38 });
    const mStripe = new THREE.MeshStandardMaterial({ color: 0xf4b41a, flatShading: true, roughness: 0.50 });
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xe6edf4, flatShading: true, roughness: 0.48 });
    const mGlowAmber = new THREE.MeshStandardMaterial({ color: 0xffd26a, emissive: 0xffa824, emissiveIntensity: 2.2 });
    const mGlowRed = new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff2211, emissiveIntensity: 2.4 });
    const mGlowGreen = new THREE.MeshStandardMaterial({ color: 0x2cff7a, emissive: 0x16e060, emissiveIntensity: 2.4 });

    // Main Cargo Deck (y = 0, width 44m, length 250m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 250), mDeck);
    deck.position.set(0, -0.7, 0);
    deck.receiveShadow = true;
    this.shipRoot.add(deck);

    // Lower Steel Hull + Red Anti-Fouling Underwater Hull
    const upperHull = new THREE.Mesh(new THREE.BoxGeometry(45.5, 9.5, 252), mHullDark);
    upperHull.position.set(0, -6.1, 0);
    this.shipRoot.add(upperHull);

    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(43.0, 9.0, 246), mHullRed);
    lowerHull.position.set(0, -15.0, 0);
    this.shipRoot.add(lowerHull);

    // Flared Dramatic Ship Bow (+Z = +125 .. +162)
    const bowShape = new THREE.CylinderGeometry(2.5, 23.0, 38, 4);
    bowShape.rotateY(Math.PI / 4);
    bowShape.rotateX(Math.PI / 2);
    bowShape.scale(0.98, 0.56, 1.0);
    const bow = new THREE.Mesh(bowShape, mHullDark);
    bow.position.set(0, -5.0, 143);
    this.shipRoot.add(bow);

    // Bow Forecastle Ramp Wall + Anchor Winches
    const bowWall = new THREE.Mesh(new THREE.BoxGeometry(44, 4.2, 8), mHullDark);
    bowWall.position.set(0, 1.8, 123);
    bowWall.castShadow = true;
    this.shipRoot.add(bowWall);

    // Steel Port & Starboard Bulwark Guardrails (loose sliding containers slam into these!)
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 250), mHullDark);
      rail.position.set(side * 21.6, 1.4, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.shipRoot.add(rail);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 250), mStripe);
      topBar.position.set(side * 21.6, 2.95, 0);
      this.shipRoot.add(topBar);
    }

    // Painted Racing Lanes & Cross-Deck Hazard Stripes on the Wet Steel Deck
    for (let z = -104; z <= 104; z += 14) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 6.2), mStripe);
      dash.position.set(0, 0.03, z);
      this.shipRoot.add(dash);
    }
    for (const s of [-12.5, 12.5]) {
      const sideLine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 224), mWhite);
      sideLine.position.set(s, 0.03, 0);
      this.shipRoot.add(sideLine);
    }

    // Fixed Stacked Outer Shipping Containers along recessed pockets (leaves wide cross-deck sliding zones!)
    const stackColors = [0xc93b2b, 0x2068a8, 0xd88c1e, 0x248252, 0x7c3e9c];
    const stackMats = stackColors.map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.54, metalness: 0.25 }));
    const fixedZones = [-94, -46, 2, 50, 96];
    let ci = 0;
    for (const fz of fixedZones) {
      for (const side of [-1, 1]) {
        const tiers = 2 + ((ci + 1) % 2);
        for (let t = 0; t < tiers; t++) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 13.5), stackMats[ci % stackMats.length]);
          box.position.set(side * 19.3, 1.65 + t * 3.25, fz);
          box.castShadow = true;
          box.receiveShadow = true;
          this.shipRoot.add(box);
          ci++;
        }
      }
    }

    // Towering Stern Bridge Superstructure (z = -134)
    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(40, 22, 18), mWhite);
    bridgeBase.position.set(0, 11, -134);
    bridgeBase.castShadow = true;
    this.shipRoot.add(bridgeBase);

    const bridgeWings = new THREE.Mesh(new THREE.BoxGeometry(48, 5.5, 9), mWhite);
    bridgeWings.position.set(0, 24.5, -131);
    bridgeWings.castShadow = true;
    this.shipRoot.add(bridgeWings);

    const bridgeWindows = new THREE.Mesh(new THREE.BoxGeometry(44, 2.2, 9.4), mGlowAmber);
    bridgeWindows.position.set(0, 24.8, -131);
    this.shipRoot.add(bridgeWindows);

    // Exhaust Funnel & Spinning Radar Mast
    const funnel = new THREE.Mesh(new THREE.BoxGeometry(8.5, 14, 10), mHullRed);
    funnel.position.set(0, 29, -142);
    funnel.castShadow = true;
    this.shipRoot.add(funnel);

    this.radarMast = new THREE.Group();
    this.radarMast.position.set(0, 32, -131);
    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 10, 6), mWhite);
    mastPole.position.y = -2;
    this.radarMast.add(mastPole);
    this.radarBar = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 1.1), mStripe);
    this.radarBar.position.y = 3.2;
    this.radarMast.add(this.radarBar);
    this.shipRoot.add(this.radarMast);

    // Port (Red) & Starboard (Green) Bridge Navigation Lamps
    const portLamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), mGlowRed);
    portLamp.position.set(-23.5, 25, -127);
    this.shipRoot.add(portLamp);
    const stbdLamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), mGlowGreen);
    stbdLamp.position.set(23.5, 25, -127);
    this.shipRoot.add(stbdLamp);
  }

  _buildRainAndDeckVFX() {
    // 1. Slanted Driving Storm Rain Streaks (world-space around ship!)
    this.rainCount = 460;
    const rainGeo = new THREE.CylinderGeometry(0.035, 0.035, 4.6, 4);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xbad9f0, transparent: true, opacity: 0.45 });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainDrops = [];
    for (let i = 0; i < this.rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 140,
        y: Math.random() * 85,
        z: (Math.random() - 0.5) * 260,
        spd: 55 + Math.random() * 35,
      });
    }
    this.scene.add(this.rainMesh);

    // 2. Ship-Local Sparks & Sea-Spray VFX Pool (attached to shipRoot so deck sparks & slams move with the deck!)
    this.maxParticles = 280;
    const pGeo = new THREE.OctahedronGeometry(0.45, 0);
    const pMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.5 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particles = [];
    const c0 = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, scale: 1, gravity: 24 });
      this.particleMesh.setColorAt(i, c0);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.shipRoot.add(this.particleMesh);

    this._dummy = new THREE.Object3D();
    this._pCol = new THREE.Color();
    this._bowSprayTimer = 0;
  }

  emitSparks(localX, localY, localZ, count = 18, speed = 16) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(localX, localY, localZ);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.9);
      p.vel.set(Math.cos(a) * s, 4.5 + Math.random() * 12.0, Math.sin(a) * s);
      p.life = 0.38 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.scale = 0.42 + Math.random() * 0.65;
      p.gravity = 28;
      this._pCol.setHex(n % 2 === 0 ? 0xffeb6b : 0xff621a);
      this.particleMesh.setColorAt(i, this._pCol);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  emitSprayBurst(localX, localY, localZ, count = 20, speed = 15) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(localX + (Math.random() - 0.5) * 10, localY, localZ + (Math.random() - 0.5) * 6);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(Math.cos(a) * s, 7.0 + Math.random() * 14.0, Math.sin(a) * s - 6.0);
      p.life = 0.75 + Math.random() * 0.65;
      p.maxLife = p.life;
      p.scale = 1.1 + Math.random() * 1.4;
      p.gravity = 18;
      this._pCol.setHex(0xd4edf7);
      this.particleMesh.setColorAt(i, this._pCol);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;
    const pr = this.preset;

    // 1. Rogue Wave Surge Boost!
    let rogueBoost = 0;
    if (this.rogueWaveTimer > 0) {
      this.rogueWaveTimer = Math.max(0, this.rogueWaveTimer - dt);
      rogueBoost = Math.sin((this.rogueWaveTimer / 5.4) * Math.PI);
    }

    // 2. Ship Roll (Side-to-Side!), Pitch (Bow Up/Down!), Yaw (Storm Twist!) & Heave!
    this.prevRoll = this.roll;
    this.prevPitch = this.pitch;
    this.prevYaw = this.yaw;

    const t = this.time;
    this.roll = (
      Math.sin(t * 0.72) * pr.rollAmp * 0.78 +
      Math.sin(t * 1.48 + 0.9) * pr.rollAmp * 0.34 +
      rogueBoost * this.rogueWaveDir * 0.16
    );
    this.pitch = (
      Math.sin(t * 0.54 + 0.4) * pr.pitchAmp * 0.75 +
      Math.cos(t * 1.18) * pr.pitchAmp * 0.32 +
      rogueBoost * 0.045
    );
    this.yaw = (
      Math.sin(t * 0.42 + 1.3) * pr.yawAmp * 0.72 +
      Math.sin(t * 0.96) * pr.yawAmp * 0.35 +
      rogueBoost * this.rogueWaveDir * 0.055
    );
    this.heave = Math.sin(t * 0.72 + 0.6) * (pr.waveAmp * 0.58) + rogueBoost * 3.6;

    const invDt = dt > 1e-4 ? 1 / dt : 60;
    this.rollVel = (this.roll - this.prevRoll) * invDt;
    this.pitchVel = (this.pitch - this.prevPitch) * invDt;
    this.yawVel = (this.yaw - this.prevYaw) * invDt;

    this.shipRoot.position.set(0, this.heave, 0);
    this.shipRoot.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.radarBar.rotation.y += dt * 2.4;

    // Exact Ship-Local Deck Tilt + Yaw-Whip Acceleration (drives loose cargo sliding & car drift!)
    // Positive roll (CCW around +Z) tilts +X side UP and -X side DOWN -> gravity pulls objects toward -X!
    const G = 28.0; // Exaggerated arcade-tactile storm gravity so container swings feel HUGE!
    this.deckAccelX = -Math.sin(this.roll) * G - this.yawVel * 9.5;
    this.deckAccelZ =  Math.sin(this.pitch) * G;

    // 3. Storm Lightning Flashes
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 4.5 + Math.random() * 6.5;
      this.lightningFlash = 1.0;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.8);
    this.lightningLight.intensity = this.lightningFlash * 5.2;
    this.scene.background.copy(this.baseBg).lerp(this.flashBg, this.lightningFlash * 0.65);

    // 4. Bow Wave-Slam Ocean Spray!
    this._bowSprayTimer -= dt;
    if (this._bowSprayTimer <= 0 && (this.pitch > pr.pitchAmp * 0.35 || rogueBoost > 0.25)) {
      this._bowSprayTimer = 0.55;
      this.emitSprayBurst((Math.random() - 0.5) * 26, 2.5, 114, 16, 17);
    }

    // 5. Dynamic Storm Ocean Mesh Waves
    const pos = this.oceanGeo.attributes.position;
    const cols = this.oceanGeo.attributes.color;
    const wAmp = pr.waveAmp * (1.0 + rogueBoost * 0.45);
    for (let i = 0; i < pos.count; i++) {
      const bx = this.oceanBaseXZ[i * 2 + 0];
      const bz = this.oceanBaseXZ[i * 2 + 1];
      const h = (
        Math.sin(bx * 0.036 + t * 1.65) * Math.cos(bz * 0.022 + t * 1.10) * wAmp +
        Math.sin((bx * 0.7 + bz * 0.6) * 0.052 - t * 2.35) * (wAmp * 0.42)
      );
      pos.setY(i, h);
      const crest = THREE.MathUtils.clamp((h + wAmp * 0.6) / (wAmp * 1.85), 0, 1);
      this._cTmp.copy(this._cDeep).lerp(this._cMid, crest);
      if (crest > 0.74) this._cTmp.lerp(this._cFoam, (crest - 0.74) / 0.26);
      cols.setXYZ(i, this._cTmp.r, this._cTmp.g, this._cTmp.b);
    }
    pos.needsUpdate = true;
    cols.needsUpdate = true;
    this.oceanGeo.computeVertexNormals();

    // 6. Slanted Driving Storm Rain Streaks
    const rainSpdMul = pr.rainRate;
    for (let i = 0; i < this.rainCount; i++) {
      const r = this.rainDrops[i];
      r.y -= r.spd * rainSpdMul * dt;
      r.x -= 18 * rainSpdMul * dt;
      r.z -= 28 * rainSpdMul * dt;
      if (r.y < -12) {
        r.y = 75 + Math.random() * 18;
        r.x = (Math.random() - 0.5) * 145;
        r.z = (Math.random() - 0.5) * 260;
      }
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0.36, 0, -0.24);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;

    // 7. Update Ship-Local Sparks & Sea-Spray VFX
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.15) {
        p.pos.y = 0.15;
        p.vel.y *= -0.35;
        p.vel.x *= 0.72;
        p.vel.z *= 0.72;
      }
      const frac = p.life / p.maxLife;
      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(t * 7 + i, t * 5, i);
      this._dummy.scale.setScalar(Math.max(0.02, p.scale * frac));
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }
}
