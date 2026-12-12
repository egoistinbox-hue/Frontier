import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const ANGLER_MODES = {
  FLASH_GRENADE:  { color: 0x62f8ff, glow: 0xb8ffff, label: 'FLASH GRENADE' },
  BLACKOUT_FLASH: { color: 0x7b61ff, glow: 0xc2b3ff, label: 'BLACKOUT + FLASH' },
  JAW_LUNGE:      { color: 0xffb833, glow: 0xffe48f, label: 'LURE + JAW LUNGE' },
};

/**
 * Clean flat-color stylized Deep-Sea Angler Fish Bot with:
 *  - Bulky predatory deep-sea torso & armored brow ridge
 *  - Hinged giant underbite jaw packed with 14 curved ivory needle fangs
 *  - Articulated overhanging forehead stalk (illicium) + swinging bioluminescent esca lantern bulb
 *  - Fluttering pectoral fins, spiny dorsal crest, and sweeping caudal tail
 */
export function createAnglerFishRig(mode = 'FLASH_GRENADE') {
  const cfg = ANGLER_MODES[mode] || ANGLER_MODES.FLASH_GRENADE;

  const bodyMat   = new THREE.MeshStandardMaterial({ color: 0x1e2a3b, roughness: 0.78, metalness: 0.08 });
  const bellyMat  = new THREE.MeshStandardMaterial({ color: 0x3b4f66, roughness: 0.80, metalness: 0.05 });
  const finMat    = new THREE.MeshStandardMaterial({ color: 0x151e2b, roughness: 0.72, metalness: 0.12, side: THREE.DoubleSide });
  const fangMat   = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.35, metalness: 0.05 });
  const eyeMat    = new THREE.MeshStandardMaterial({ color: 0xffe95c, emissive: 0xffd02b, emissiveIntensity: 1.5, roughness: 0.2 });
  const stalkMat  = new THREE.MeshStandardMaterial({ color: 0x2a3b52, roughness: 0.65, metalness: 0.15 });
  const bulbMat   = new THREE.MeshStandardMaterial({ color: cfg.glow, emissive: cfg.color, emissiveIntensity: 2.6, roughness: 0.15 });
  const haloMat   = new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.38, depthWrite: false });
  const mouthInMat = new THREE.MeshStandardMaterial({ color: 0x2b121c, roughness: 0.9 });

  const root = new THREE.Group();
  root.name = `AnglerFish_${mode}`;

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Main bulbous Angler Fish head/body (iconic oversized front cranium tapering to tail!)
  const torsoGeo = new THREE.SphereGeometry(0.95, 18, 14);
  torsoGeo.scale(0.94, 0.88, 1.28);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Underbelly plate
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 10), bellyMat);
  belly.scale.set(0.92, 0.65, 1.15);
  belly.position.set(0, -0.26, -0.05);
  bodyGroup.add(belly);

  // Heavy angry brow ridges over deep-set glowing eyes
  for (const sx of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.52), finMat);
    brow.position.set(sx * 0.56, 0.44, 0.58);
    brow.rotation.set(0.18, sx * -0.24, sx * -0.26);
    bodyGroup.add(brow);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), eyeMat);
    eye.position.set(sx * 0.58, 0.30, 0.68);
    bodyGroup.add(eye);
  }

  // Dark inner mouth cavity
  const mouthCav = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), mouthInMat);
  mouthCav.position.set(0, -0.08, 0.56);
  bodyGroup.add(mouthCav);

  // Upper jaw lip & 6 downward-curving needle fangs
  const fangGeo = new THREE.ConeGeometry(0.048, 0.34, 6);
  for (let i = 0; i < 6; i++) {
    const u = (i / 5) * 2 - 1;
    const f = new THREE.Mesh(fangGeo, fangMat);
    f.position.set(u * 0.56, 0.08 - Math.abs(u) * 0.08, 1.05 - Math.abs(u) * 0.28);
    f.rotation.set(Math.PI + 0.18, 0, u * 0.14);
    bodyGroup.add(f);
  }

  // Hinged Oversized Underbite Lower Jaw + 8 upward-curving razor fangs!
  const lowerJawPivot = new THREE.Group();
  lowerJawPivot.position.set(0, -0.22, 0.45);
  bodyGroup.add(lowerJawPivot);

  const jawGeo = new THREE.BoxGeometry(1.26, 0.28, 0.92);
  const jawMesh = new THREE.Mesh(jawGeo, bodyMat);
  jawMesh.position.set(0, -0.18, 0.42);
  jawMesh.castShadow = true;
  lowerJawPivot.add(jawMesh);

  for (let i = 0; i < 8; i++) {
    const u = (i / 7) * 2 - 1;
    const f = new THREE.Mesh(fangGeo, fangMat);
    const tall = 1.0 + (1 - Math.abs(u)) * 0.38;
    f.scale.set(1, tall, 1);
    f.position.set(u * 0.58, 0.02, 0.84 - Math.abs(u) * 0.32);
    f.rotation.set(-0.22, 0, -u * 0.15);
    lowerJawPivot.add(f);
  }

  // ===========================================================================
  // ICONIC OVERHANGING BIOLUMINESCENT LURE STALK (Illicium) & FLASH LANTERN BULB!
  // ===========================================================================
  const lureBasePivot = new THREE.Group();
  lureBasePivot.position.set(0, 0.62, 0.56);
  bodyGroup.add(lureBasePivot);

  // Curved arched dorsal antenna stalk reaching far out in front of the fangs!
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, 0.72, 0.28),
    new THREE.Vector3(0, 0.92, 0.96),
    new THREE.Vector3(0, 0.55, 1.48),
  ]);
  const stalkMesh = new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 14, 0.042, 7, false), stalkMat);
  stalkMesh.castShadow = true;
  lureBasePivot.add(stalkMesh);

  // Swinging lantern tip socket at end of stalk
  const lureTipPivot = new THREE.Group();
  lureTipPivot.position.set(0, 0.55, 1.48);
  lureBasePivot.add(lureTipPivot);

  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bulbMat);
  bulbMesh.scale.set(0.95, 1.18, 0.95);
  bulbMesh.position.y = -0.22;
  lureTipPivot.add(bulbMesh);

  // Glowing translucent esca halo + delicate luminous lure filaments
  const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), haloMat);
  haloMesh.position.y = -0.22;
  lureTipPivot.add(haloMesh);

  // Real dynamic PointLight on the lure bulb (illuminates the road & flares brilliantly during Flashbang!)
  const lureLight = new THREE.PointLight(cfg.color, 3.5, 18);
  lureLight.position.set(0, -0.22, 0);
  lureTipPivot.add(lureLight);

  // Hypnotic concentric lure attraction ring projected on road right beneath the glowing bulb!
  const lureRing = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.45, 32),
    new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide, transparent: true, opacity: 0.32 })
  );
  lureRing.rotation.x = -Math.PI / 2;
  root.add(lureRing);

  // Spiny Dorsal Crest Fins
  const spineGeo = new THREE.ConeGeometry(0.09, 0.62, 5);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(spineGeo, finMat);
    sp.position.set(0, 0.78 - i * 0.12, -0.15 - i * 0.28);
    sp.rotation.x = -0.58 - i * 0.10;
    bodyGroup.add(sp);
  }

  // Articulated Pectoral Side Fins
  const pecGeo = new THREE.ConeGeometry(0.36, 0.85, 4);
  pecGeo.rotateZ(Math.PI / 2);
  pecGeo.scale(1.0, 0.22, 1.0);
  const finPecL = new THREE.Group();
  finPecL.position.set(-0.86, -0.10, 0.05);
  const pecLMesh = new THREE.Mesh(pecGeo, finMat);
  pecLMesh.position.x = -0.35;
  finPecL.add(pecLMesh);
  bodyGroup.add(finPecL);

  const finPecR = new THREE.Group();
  finPecR.position.set(+0.86, -0.10, 0.05);
  const pecRMesh = new THREE.Mesh(pecGeo, finMat);
  pecRMesh.rotation.z = Math.PI;
  pecRMesh.position.x = +0.35;
  finPecR.add(pecRMesh);
  bodyGroup.add(finPecR);

  // Articulated Sweeping Caudal Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -1.08);
  bodyGroup.add(tailPivot);
  const tailStalk = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 8), bodyMat);
  tailStalk.rotation.x = -Math.PI / 2;
  tailStalk.position.z = -0.35;
  const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.82), finMat);
  tailBlade.position.z = -0.92;
  tailPivot.add(tailStalk, tailBlade);

  const lureWorldPos = new THREE.Vector3();

  return {
    root,
    bodyGroup,
    lowerJawPivot,
    lureBasePivot,
    lureTipPivot,
    bulbMesh,
    haloMesh,
    lureLight,
    lureRing,
    finPecL,
    finPecR,
    tailPivot,
    bulbMat,
    haloMat,
    mode,
    swimPhase: Math.random() * 6.28,
    jawOpen: 0.15,
    setMode(newMode) {
      this.mode = newMode;
      const c = ANGLER_MODES[newMode] || ANGLER_MODES.FLASH_GRENADE;
      bulbMat.color.setHex(c.glow);
      bulbMat.emissive.setHex(c.color);
      haloMat.color.setHex(c.color);
      lureLight.color.setHex(c.color);
      lureRing.material.color.setHex(c.color);
    },
    getLureWorldPos() {
      root.updateMatrixWorld(true);
      bulbMesh.getWorldPosition(lureWorldPos);
      return lureWorldPos;
    },
    updateAnim(dt, chargeLevel = 0, jawTarget = 0.18, lurePullActive = false) {
      this.swimPhase += dt * (3.6 + chargeLevel * 6.5);
      const k = 1 - Math.exp(-dt * 9.0);
      this.jawOpen += (jawTarget - this.jawOpen) * k;

      // Jaw snaps open menacingly during Flashbang charge & Ambush Lunge!
      lowerJawPivot.rotation.x = this.jawOpen;

      // Hypnotic pendulum swing of the glowing bioluminescent lure stalk!
      const swingRate = lurePullActive ? 4.4 : 2.3;
      const swingAmp = chargeLevel > 0.2 ? 0.08 : (lurePullActive ? 0.34 : 0.22);
      lureBasePivot.rotation.x = chargeLevel * 0.36; // Thrusts flash bulb straight forward at player!
      lureBasePivot.rotation.z = Math.sin(this.swimPhase * (swingRate / 3.6)) * swingAmp;
      lureTipPivot.rotation.z = Math.sin(this.swimPhase * (swingRate / 3.6) - 0.9) * swingAmp * 1.4;

      // Rapid strobing flashbang overcharge glow right before detonation!
      const strobe = chargeLevel > 0.15 ? (0.5 + 0.5 * Math.sin(this.swimPhase * 12.0)) : (0.5 + 0.5 * Math.sin(this.swimPhase * 1.8));
      const bulbScale = 1.0 + chargeLevel * (0.85 + strobe * 0.55);
      bulbMesh.scale.set(0.95 * bulbScale, 1.18 * bulbScale, 0.95 * bulbScale);
      haloMesh.scale.setScalar(1.0 + chargeLevel * 2.1 + strobe * 0.45);
      haloMat.opacity = 0.28 + chargeLevel * 0.55 + strobe * 0.15;
      bulbMat.emissiveIntensity = 2.4 + chargeLevel * (6.5 + strobe * 5.0);
      lureLight.intensity = 3.2 + chargeLevel * (12.0 + strobe * 10.0);

      // Fluttering pectoral fins & predatory tail swim
      const tailWave = Math.sin(this.swimPhase * 1.5);
      tailPivot.rotation.y = tailWave * (0.42 + chargeLevel * 0.25);
      finPecL.rotation.y = -0.3 + Math.sin(this.swimPhase * 2.2) * 0.35;
      finPecR.rotation.y = +0.3 - Math.sin(this.swimPhase * 2.2) * 0.35;

      // Ground lure / flash radius ring right beneath the bulb!
      lureRing.position.set(0, -root.position.y + 0.14, 1.8);
      lureRing.scale.setScalar(1.0 + (lurePullActive ? 1.4 : 0.0) + chargeLevel * 2.8 + strobe * 0.5);
      lureRing.material.opacity = 0.18 + (lurePullActive ? 0.24 : 0) + chargeLevel * 0.56;
    },
  };
}

/**
 * Manages Angler Fish Bots lurking next to & along the Coastal Causeway level:
 *  - Bioluminescent Hypnotic Lure Pull (tugs vehicle steering toward the glowing lantern!)
 *  - Flashbang Grenade Detonation (blinding screen flash + 3D starburst + truck disorientation!)
 *  - Abyssal Blackout Pulse (temporarily dims sky/road so only Angler lures glow before flashing!)
 *  - Ambush Jaw Lunge (darts out & snaps fangs at baited vehicles!)
 */
export class AnglerFishManager {
  constructor(scene, world, truck) {
    this.scene = scene;
    this.world = world;
    this.truck = truck;

    this.anglers = [];
    this.flashEffects = [];
    this.screenFlashIntensity = 0; // 0..1 -> drives full-screen flashbang white-out + blur!
    this.blackoutIntensity = 0;    // 0..1 -> plunges causeway into abyssal darkness before ambush!
    this.blackoutTimer = 0;
    this.lurePullActive = false;
    this.enabled = true;

    this.stats = {
      flashesTriggered: 0,
      blackoutsTriggered: 0,
      jawLunges: 0,
      lastEvent: '',
    };

    this._spawnSquad();
  }

  _spawnSquad() {
    // 3 Deep-Sea Angler Fish lurking along the shadowed edge of the Coastal Causeway (interleaved with Puffer Fish!)
    const defs = [
      { angle: 1.05, side: +1, mode: 'FLASH_GRENADE' },
      { angle: 3.15, side: -1, mode: 'BLACKOUT_FLASH' },
      { angle: 5.25, side: +1, mode: 'JAW_LUNGE' },
    ];
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const rig = createAnglerFishRig(d.mode);
      const r = this.world.roadRadius + d.side * 4.4;
      rig.root.position.set(Math.cos(d.angle) * r, 1.55, Math.sin(d.angle) * r);
      this.scene.add(rig.root);

      this.anglers.push({
        id: `Angler-${i + 1}`,
        rig,
        baseAngle: d.angle,
        side: d.side,
        lungeOffset: 0,
        hoverPhase: i * 1.9,
        state: 'LURKING', // LURKING | CHARGING_FLASH | LUNGING | COOLDOWN
        stateTimer: 0,
      });
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    for (const a of this.anglers) a.rig.root.visible = flag;
  }

  /** Immediately repositions an Angler Fish right ahead of the truck and executes its chosen ambush! */
  triggerAnglerAhead(mode = 'FLASH_GRENADE') {
    this.setEnabled(true);
    const chosen = this.anglers.find((a) => a.state === 'LURKING') || this.anglers[0];
    chosen.rig.setMode(mode);
    const aheadAng = this.truck.angle + (12.0 / this.world.roadRadius);
    chosen.baseAngle = aheadAng;
    chosen.side = 1;
    chosen.lungeOffset = 0;
    const r = this.world.roadRadius + 3.4;
    chosen.rig.root.position.set(Math.cos(aheadAng) * r, 1.55, Math.sin(aheadAng) * r);
    chosen.state = 'CHARGING_FLASH';
    chosen.stateTimer = 0.28;

    if (mode === 'BLACKOUT_FLASH') {
      this.blackoutTimer = 4.2;
      this.stats.blackoutsTriggered += 1;
      this.stats.lastEvent = 'ABYSSAL BLACKOUT! Angler Lure Charging Flashbang in the Dark!';
    } else if (mode === 'JAW_LUNGE') {
      this.stats.lastEvent = 'ANGLER LURE ACTIVE! Pulling Truck Toward Illuminated Jaws!';
    } else {
      this.stats.lastEvent = 'ANGLER FLASH GRENADE! Bioluminescent Bulb Overcharging!';
    }
  }

  /** Detonates a full blinding Flashbang Grenade burst from the Angler's glowing esca bulb! */
  _detonateFlashbang(angler) {
    const pos = angler.rig.getLureWorldPos().clone();
    this.stats.flashesTriggered += 1;
    this.stats.lastEvent = 'FLASHBANG!! Angler Fish Blinded the Vehicle!';
    this.screenFlashIntensity = 1.0;
    this.world.cameraShake = Math.max(this.world.cameraShake, 0.95);

    // 1) Blinding Supernova White-Cyan Flash Sphere
    const flashSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.2, 2),
      new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 1.0, depthWrite: false })
    );
    flashSphere.position.copy(pos);
    this.scene.add(flashSphere);
    this.flashEffects.push({ mesh: flashSphere, life: 0.48, maxLife: 0.48, type: 'sphere' });

    // 2) Expanding Luminous Shock-Halo Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.8, 36),
      new THREE.MeshBasicMaterial({ color: 0x7efaff, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.20, pos.z);
    this.scene.add(ring);
    this.flashEffects.push({ mesh: ring, life: 0.62, maxLife: 0.62, type: 'ring' });

    // 3) 8-Ray Volumetric Starburst Light Spikes radiating from the flash bulb!
    const rayGeo = new THREE.ConeGeometry(0.24, 6.5, 5);
    const rayMat = new THREE.MeshBasicMaterial({ color: 0xcfffff, transparent: true, opacity: 0.9, depthWrite: false });
    const starGroup = new THREE.Group();
    starGroup.position.copy(pos);
    for (let i = 0; i < 8; i++) {
      const r = new THREE.Mesh(rayGeo, rayMat);
      r.rotation.set(Math.random() * Math.PI, (i / 8) * Math.PI * 2, Math.random() * Math.PI);
      starGroup.add(r);
    }
    this.scene.add(starGroup);
    this.flashEffects.push({ mesh: starGroup, mat: rayMat, geo: rayGeo, life: 0.42, maxLife: 0.42, type: 'star' });

    // 4) Blinding Flash PointLight illuminating the entire causeway!
    const flashLight = new THREE.PointLight(0xd8ffff, 38.0, 55);
    flashLight.position.copy(pos);
    this.scene.add(flashLight);
    this.flashEffects.push({ mesh: flashLight, life: 0.55, maxLife: 0.55, type: 'light' });

    // Disorient the blinded vehicle (momentary swerve jolt + blind slowdown!)
    if (pos.distanceTo(this.truck.group.position) < 22.0) {
      this.truck.applyFlashDisorient(1.0);
    }

    angler.state = 'COOLDOWN';
    angler.stateTimer = 0;
  }

  update(dt) {
    // Decay flashbang screen-blinding smoothly (sharp whiteout -> lingering dazzle recovery!)
    this.screenFlashIntensity = Math.max(0, this.screenFlashIntensity - dt * 0.44);

    // Abyssal blackout shroud timer
    if (this.blackoutTimer > 0) {
      this.blackoutTimer -= dt;
      this.blackoutIntensity = Math.min(1.0, this.blackoutIntensity + dt * 2.8);
    } else {
      this.blackoutIntensity = Math.max(0.0, this.blackoutIntensity - dt * 1.4);
    }

    const truckPos = this.truck.group.position;
    let anyLurePull = false;

    if (this.enabled) {
      for (const a of this.anglers) {
        a.hoverPhase += dt * 2.0;

        // Smooth radial lunge offset (slides out from reef edge into road during jaw ambush, then retreats!)
        const targetLunge = a.state === 'LUNGING' ? -3.4 * a.side : 0;
        a.lungeOffset += (targetLunge - a.lungeOffset) * Math.min(1, dt * 8.5);

        const r = this.world.roadRadius + a.side * 4.1 + a.lungeOffset;
        const hoverY = 1.55 + Math.sin(a.hoverPhase) * 0.25;
        a.rig.root.position.set(Math.cos(a.baseAngle) * r, hoverY, Math.sin(a.baseAngle) * r);
        a.rig.root.lookAt(truckPos.x, hoverY, truckPos.z);

        const dist = a.rig.root.position.distanceTo(truckPos);
        let charge = 0;
        let jawTarget = 0.16;
        let pulling = false;

        if (a.state === 'LURKING') {
          // Hypnotic Bioluminescent Lure pulls truck gently toward the Angler when within 9..20m!
          if (dist < 20.0 && dist > 6.5) {
            pulling = true;
            anyLurePull = true;
            this.truck.applyLurePull(a.rig.getLureWorldPos(), dt);
          }
          if (dist < 13.5) {
            a.state = 'CHARGING_FLASH';
            a.stateTimer = 0;
            if (a.rig.mode === 'BLACKOUT_FLASH') {
              this.blackoutTimer = 4.2;
              this.stats.blackoutsTriggered += 1;
              this.stats.lastEvent = 'ABYSSAL BLACKOUT! Angler Lure Flashing in the Dark!';
            }
          }
        } else if (a.state === 'CHARGING_FLASH') {
          a.stateTimer += dt;
          const chargeDur = a.rig.mode === 'JAW_LUNGE' ? 0.72 : 0.95;
          charge = Math.min(1.0, a.stateTimer / chargeDur);
          jawTarget = 0.28 + charge * 0.68; // Jaws open wide!
          pulling = true;
          anyLurePull = true;
          this.truck.applyLurePull(a.rig.getLureWorldPos(), dt * 1.35);

          if (a.stateTimer >= chargeDur || dist < 6.2) {
            if (a.rig.mode === 'JAW_LUNGE') {
              // Ambush Jaw Lunge + Mini-Flash!
              a.state = 'LUNGING';
              a.stateTimer = 0;
              this.stats.jawLunges += 1;
              this.stats.lastEvent = 'ANGLER JAW LUNGE! Ambush Strike from the Reef Edge!';
              if (dist < 10.5) {
                this.truck.applyExplosionBlast(a.rig.root.position, 0.72);
                this.screenFlashIntensity = Math.max(this.screenFlashIntensity, 0.55);
              }
            } else {
              this._detonateFlashbang(a);
            }
          }
        } else if (a.state === 'LUNGING') {
          a.stateTimer += dt;
          // Snap jaws violently SHUT on strike!
          jawTarget = a.stateTimer < 0.25 ? 0.02 : 0.22;
          charge = Math.max(0, 1 - a.stateTimer * 2.5);
          if (a.stateTimer > 0.75) {
            a.state = 'COOLDOWN';
            a.stateTimer = 0;
          }
        } else if (a.state === 'COOLDOWN') {
          a.stateTimer += dt;
          if (a.stateTimer > 7.0 && dist > 16.5) {
            a.state = 'LURKING';
            a.stateTimer = 0;
          }
        }

        a.rig.updateAnim(dt, charge, jawTarget, pulling);
      }
    }
    this.lurePullActive = anyLurePull;

    // Update 3D Flashbang VFX
    for (let i = this.flashEffects.length - 1; i >= 0; i--) {
      const fx = this.flashEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        if (fx.type === 'sphere' || fx.type === 'ring') {
          fx.mesh.geometry.dispose();
          fx.mesh.material.dispose();
        } else if (fx.type === 'star') {
          fx.geo.dispose();
          fx.mat.dispose();
        }
        this.flashEffects.splice(i, 1);
        continue;
      }
      const f = fx.life / fx.maxLife;
      if (fx.type === 'sphere') {
        fx.mesh.scale.setScalar(1.0 + (1 - f) * 10.5);
        fx.mesh.material.opacity = f * f;
      } else if (fx.type === 'ring') {
        fx.mesh.scale.setScalar(1.0 + (1 - f) * 12.0);
        fx.mesh.material.opacity = f * 0.9;
      } else if (fx.type === 'star') {
        fx.mesh.scale.setScalar(0.6 + (1 - f) * 2.6);
        fx.mesh.rotation.y += dt * 4.5;
        fx.mat.opacity = f;
      } else if (fx.type === 'light') {
        fx.mesh.intensity = 38.0 * f * f;
      }
    }
  }
}
