import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function makeCausewayAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#363b44';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect((i * 89) % 256, (i * 151) % 512, 3, 4);
  }
  // White edge lines + cyan-yellow coastal hazard dashes
  ctx.fillStyle = '#d7e0ec';
  ctx.fillRect(14, 0, 7, 512);
  ctx.fillRect(235, 0, 7, 512);
  ctx.fillStyle = '#f2c144';
  for (let y = 12; y < 512; y += 56) ctx.fillRect(124, y, 8, 30);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CoastalCausewayWorld {
  constructor(scene) {
    this.scene = scene;
    this.roadRadius = 35.0;
    this.cameraShake = 0;
    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Shimmering Coastal Ocean Surface
    const oceanGeo = new THREE.PlaneGeometry(320, 320, 48, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0c6e8c,
      roughness: 0.24,
      metalness: 0.35,
    });
    this.ocean = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.ocean.position.y = -1.6;
    this.ocean.receiveShadow = true;
    this.scene.add(this.ocean);

    // Circular Coastal Causeway Road Deck (radius 35m, width 12m, elevated slightly over reef water!)
    const segs = 96;
    const innerR = this.roadRadius - 6.0;
    const outerR = this.roadRadius + 6.0;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * innerR, 0.0, sa * innerR);
      pos.push(ca * outerR, 0.0, sa * outerR);
      uvs.push(0, i / segs);
      uvs.push(1, i / segs);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const deck = new THREE.Mesh(
      rGeo,
      new THREE.MeshStandardMaterial({ map: makeCausewayAsphaltTexture(), roughness: 0.82, metalness: 0.06 })
    );
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Concrete deck underside skirt & bridge pilings
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x86909c, roughness: 0.88, metalness: 0.08 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x56606e, roughness: 0.55, metalness: 0.45 });
    const postGeo = new THREE.BoxGeometry(0.45, 1.05, 0.45);
    const pilingGeo = new THREE.CylinderGeometry(0.75, 0.9, 3.2, 10);

    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      for (const r of [innerR - 0.35, outerR + 0.35]) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(Math.cos(a) * r, 0.52, Math.sin(a) * r);
        post.lookAt(0, 0.52, 0);
        post.castShadow = true;
        this.scene.add(post);
      }
      if (i % 2 === 0) {
        const p = new THREE.Mesh(pilingGeo, concreteMat);
        p.position.set(Math.cos(a) * this.roadRadius, -1.6, Math.sin(a) * this.roadRadius);
        this.scene.add(p);
      }
    }

    // Center Coral Reef Island Lagoon & Beacon Lighthouse
    const islandGeo = new THREE.ConeGeometry(16, 4.8, 18);
    const island = new THREE.Mesh(
      islandGeo,
      new THREE.MeshStandardMaterial({ color: 0x9c8b68, roughness: 0.95 })
    );
    island.position.set(0, 0.4, 0);
    island.scale.set(1.0, 0.65, 1.0);
    island.receiveShadow = true;
    this.scene.add(island);

    // Scenic reef rocks around outer sea
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c6870, roughness: 0.9 });
    const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.22;
      const r = 56 + (i % 3) * 9;
      const rk = new THREE.Mesh(rockGeo, rockMat);
      rk.position.set(Math.cos(a) * r, -0.4, Math.sin(a) * r);
      rk.scale.set(1.5 + (i % 2), 0.7 + (i % 3) * 0.45, 1.3);
      rk.castShadow = true;
      this.scene.add(rk);
    }
  }

  update(dt, t) {
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.4);
    // Gentle animated sea shimmer
    this.ocean.position.y = -1.55 + Math.sin(t * 1.4) * 0.14;
  }
}

/**
 * 4x4 Coastal Expedition Truck with INDIVIDUAL 4-TIRE PUNCTURE PHYSICS:
 *  - Each tire (FL, FR, RL, RR) can be punctured independently by flying OR road-embedded puffer spikes!
 *  - Punctured tires visibly FLATTEN, WOBBLE, HISS air puffs, throw RIM-SCRAPE SPARKS, sag the truck corner, and cut top speed!
 *  - Reacts physically to Puffer Explosion blast knockback & Smoke Cloud obscuration!
 */
export class CoastalTruck {
  constructor(scene, roadRadius = 35.0) {
    this.scene = scene;
    this.roadRadius = roadRadius;
    this.group = new THREE.Group();
    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.angle = 0.0;
    this.baseSpeed = 12.8;
    this.speed = 12.8;
    this.lateralOffset = 0; // offset from road centerline (knocked sideways by blasts or flat-tire pull!)
    this.lateralVel = 0;
    this.verticalOffset = 0;
    this.verticalVel = 0;
    this.hull = 100;
    this.inSmokeIntensity = 0;
    this.flashBlindTimer = 0;
    this.joltPitch = 0;
    this.joltRoll = 0;

    // 4 Independent Tires: FL, FR, RL, RR
    this.tires = [];
    this._sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.35);
    this._sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc845 });
    this._hissGeo = new THREE.SphereGeometry(0.18, 6, 6);
    this._hissMat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.75 });
    this._embeddedSpikeGeo = new THREE.ConeGeometry(0.045, 0.42, 6);
    this._embeddedSpikeMat = new THREE.MeshStandardMaterial({ color: 0xffcc22, metalness: 0.85, roughness: 0.2 });
    this.fxParticles = [];

    this._buildTruck();
    this._syncPose(0);
    scene.add(this.group);
  }

  _buildTruck() {
    const paintMat = new THREE.MeshStandardMaterial({ color: 0x2688c9, roughness: 0.34, metalness: 0.42 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.48, metalness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x122230, roughness: 0.12, metalness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xb0bac8, roughness: 0.26, metalness: 0.82 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.82, 4.7), paintMat);
    body.position.set(0, 0.98, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    this.chassisGroup.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.88, 2.2), paintMat);
    cab.position.set(0, 1.78, 0.25);
    cab.castShadow = true;
    this.chassisGroup.add(cab);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.64, 2.24), glassMat);
    glass.position.set(0, 1.82, 0.25);
    this.chassisGroup.add(glass);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.38, 0.34), trimMat);
    bumper.position.set(0, 0.78, 2.46);
    this.chassisGroup.add(bumper);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 2.0), trimMat);
    rack.position.set(0, 2.28, 0.15);
    this.chassisGroup.add(rack);

    // Headlights + volumetric headlight cones (brighten inside Puffer Smoke Clouds!)
    this.headlightBeams = [];
    const beamGeo = new THREE.ConeGeometry(1.65, 9.5, 14, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    beamGeo.translate(0, 0, 4.75);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff2c2,
      transparent: true,
      opacity: 0.10,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const sx of [-0.74, 0.74]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.10), headMat);
      hl.position.set(sx, 1.08, 2.36);
      this.chassisGroup.add(hl);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(sx, 1.04, 2.38);
      this.chassisGroup.add(beam);
      this.headlightBeams.push(beam);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.10), tailMat);
      tl.position.set(sx, 1.08, -2.36);
      this.chassisGroup.add(tl);
    }

    // 4 Individually Puncturable Tires!
    const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.44, 20);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.46, 12);
    hubGeo.rotateZ(Math.PI / 2);

    const defs = [
      { id: 'FL', x: -1.14, y: 0.56, z: +1.50, side: -1, front: +1 },
      { id: 'FR', x: +1.14, y: 0.56, z: +1.50, side: +1, front: +1 },
      { id: 'RL', x: -1.14, y: 0.56, z: -1.50, side: -1, front: -1 },
      { id: 'RR', x: +1.14, y: 0.56, z: -1.50, side: +1, front: -1 },
    ];
    for (const d of defs) {
      const holder = new THREE.Group();
      holder.position.set(d.x, d.y, d.z);
      const spinGroup = new THREE.Group();
      holder.add(spinGroup);

      const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.9, metalness: 0.06 });
      const tireMesh = new THREE.Mesh(wheelGeo, tireMat);
      tireMesh.castShadow = true;
      const hubMesh = new THREE.Mesh(hubGeo, rimMat);
      spinGroup.add(tireMesh, hubMesh);
      this.group.add(holder);

      this.tires.push({
        id: d.id,
        side: d.side,
        front: d.front,
        baseY: d.y,
        holder,
        spinGroup,
        tireMesh,
        tireMat,
        punctured: false,
        psi: 35,
        wobblePhase: Math.random() * 6.28,
        sparkCooldown: 0,
        hissTimer: 0,
        embeddedSpikes: [],
        worldPos: new THREE.Vector3(),
      });
    }
  }

  getFlatTireCount() {
    return this.tires.reduce((acc, t) => acc + (t.punctured ? 1 : 0), 0);
  }

  /** Punctures a specific tire (0..3) and visibly embeds a razor metallic puffer spike into the rubber tread! */
  punctureTire(tireIndex) {
    const t = this.tires[tireIndex];
    if (!t) return false;
    const wasFlat = t.punctured;
    t.punctured = true;
    t.hissTimer = 2.6;
    // Visually embed a rotating metal spike right into the rubber tire tread (max 3 per tire)!
    if (t.embeddedSpikes.length < 3) {
      const sp = new THREE.Mesh(this._embeddedSpikeGeo, this._embeddedSpikeMat);
      const ang = Math.random() * Math.PI * 2;
      sp.position.set(t.side * 0.08, Math.cos(ang) * 0.52, Math.sin(ang) * 0.52);
      sp.rotation.x = ang;
      t.spinGroup.add(sp);
      t.embeddedSpikes.push(sp);
    }
    // Slight chassis jolt on puncture
    this.joltRoll += t.side * 0.14;
    this.joltPitch += t.front * 0.08;
    return !wasFlat;
  }

  /** Applies explosive shockwave blast knockback from a detonating Puffer Fish Bot! */
  applyExplosionBlast(blastPos, strength = 1.0) {
    const toTruck = this.group.position.clone().sub(blastPos);
    const dist = Math.max(1.5, toTruck.length());
    const falloff = Math.max(0.25, 1.0 - dist / 18.0) * strength;
    // Project lateral push onto radial vector
    const radial = new THREE.Vector3(Math.cos(this.angle), 0, Math.sin(this.angle));
    const latPush = toTruck.normalize().dot(radial);
    this.lateralVel += (latPush >= 0 ? 1 : -1) * (8.5 + 6.5 * falloff);
    this.verticalVel = Math.max(this.verticalVel, 5.2 * falloff);
    this.joltRoll += (latPush >= 0 ? -0.38 : 0.38) * falloff;
    this.joltPitch += (Math.random() - 0.5) * 0.35 * falloff;
    this.speed = Math.max(3.5, this.speed * (1 - 0.45 * falloff));
    this.hull = Math.max(10, this.hull - Math.round(22 * falloff));
  }

  /** Hypnotic bioluminescent lure pull: gently tugs the truck sideways toward the glowing Angler bulb! */
  applyLurePull(lureWorldPos, dt) {
    const radial = new THREE.Vector3(Math.cos(this.angle), 0, Math.sin(this.angle));
    const toLure = lureWorldPos.clone().sub(this.group.position);
    const latSign = toLure.dot(radial) >= 0 ? 1 : -1;
    this.lateralVel += latSign * 4.8 * dt;
  }

  /** Flashbang grenade disorientation: causes momentary steering swerve & cautious blind slowdown! */
  applyFlashDisorient(strength = 1.0) {
    this.flashBlindTimer = Math.max(this.flashBlindTimer, 2.2 * strength);
    this.lateralVel += (Math.random() > 0.5 ? 1 : -1) * 5.2 * strength;
    this.joltRoll += (Math.random() - 0.5) * 0.22 * strength;
    this.speed = Math.max(4.5, this.speed * 0.62);
  }

  /** Pit-stop: replaces all flat tires, removes embedded spikes, restores 35 PSI & full hull! */
  repairAllTires() {
    this.hull = 100;
    for (const t of this.tires) {
      t.punctured = false;
      t.psi = 35;
      t.hissTimer = 0;
      t.holder.position.y = t.baseY;
      t.holder.rotation.set(0, 0, 0);
      t.tireMesh.scale.set(1, 1, 1);
      t.tireMat.color.setHex(0x1a1d22);
      for (const sp of t.embeddedSpikes) t.spinGroup.remove(sp);
      t.embeddedSpikes.length = 0;
    }
  }

  _spawnTireFx(worldPos, isHiss) {
    const m = new THREE.Mesh(
      isHiss ? this._hissGeo : this._sparkGeo,
      isHiss ? this._hissMat.clone() : this._sparkMat
    );
    m.position.copy(worldPos);
    const vel = isHiss
      ? new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.2 + Math.random() * 2.0, (Math.random() - 0.5) * 3.5)
      : new THREE.Vector3((Math.random() - 0.5) * 6.5, 2.2 + Math.random() * 4.0, (Math.random() - 0.5) * 6.5);
    this.scene.add(m);
    this.fxParticles.push({ mesh: m, vel, life: isHiss ? 0.55 : 0.35, maxLife: isHiss ? 0.55 : 0.35, isHiss });
  }

  _syncPose(dt) {
    const r = this.roadRadius + this.lateralOffset;
    const x = Math.cos(this.angle) * r;
    const z = Math.sin(this.angle) * r;
    const tx = -Math.sin(this.angle);
    const tz = Math.cos(this.angle);
    this.group.position.set(x, this.verticalOffset, z);
    this.group.rotation.set(0, Math.atan2(tx, tz), 0);
  }

  update(dt) {
    // Compute effective target speed based on flat tires, smoke cloud obscuration & flashbang blindness!
    const flats = this.getFlatTireCount();
    const flatMult = Math.max(0.30, 1.0 - flats * 0.18);
    const smokeMult = 1.0 - this.inSmokeIntensity * 0.36;
    if (this.flashBlindTimer > 0) {
      this.flashBlindTimer = Math.max(0, this.flashBlindTimer - dt);
      // Slight disoriented weave while flash-blinded!
      this.lateralVel += Math.sin(this.flashBlindTimer * 11.0) * 6.0 * dt;
    }
    const blindMult = this.flashBlindTimer > 0 ? 0.68 : 1.0;
    const targetSpeed = this.baseSpeed * flatMult * smokeMult * blindMult;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 2.4);

    // Advance along causeway loop
    const omega = this.speed / Math.max(20, this.roadRadius + this.lateralOffset);
    this.angle = (this.angle + omega * dt) % (Math.PI * 2);

    // Lateral blast knockback + spring return to causeway lane (clamped safely inside concrete barriers!)
    this.lateralVel += (-this.lateralOffset * 4.5 - this.lateralVel * 3.2) * dt;
    this.lateralOffset = Math.max(-4.3, Math.min(4.3, this.lateralOffset + this.lateralVel * dt));

    // Vertical explosion hop & landing bounce
    if (this.verticalOffset > 0 || this.verticalVel > 0) {
      this.verticalVel -= 19.5 * dt;
      this.verticalOffset += this.verticalVel * dt;
      if (this.verticalOffset <= 0) {
        this.verticalOffset = 0;
        this.verticalVel = this.verticalVel < -3 ? -this.verticalVel * 0.25 : 0;
      }
    }

    this._syncPose(dt);

    // Headlight glow intensifies inside Puffer Smoke Clouds!
    const beamOp = 0.09 + this.inSmokeIntensity * 0.34;
    for (const b of this.headlightBeams) b.material.opacity = beamOp;

    // Update each of the 4 tires independently!
    let sagRoll = 0;
    let sagPitch = 0;
    let sagY = 0;
    const spinStep = (this.speed * dt) / 0.56;

    this.group.updateMatrixWorld(true);
    for (const t of this.tires) {
      t.spinGroup.rotation.x += spinStep;
      t.holder.getWorldPosition(t.worldPos);

      if (t.punctured) {
        // Rapidly bleed air pressure down to 0 PSI
        t.psi = Math.max(0, t.psi - dt * 22);
        t.wobblePhase += dt * (11.0 + this.speed * 0.8);
        const flatFrac = 1.0 - t.psi / 35.0;

        // Visibly squashed/flattened tire + eccentric rim wobble!
        t.tireMesh.scale.set(1.12 * flatFrac + (1 - flatFrac), 1.0 - 0.26 * flatFrac, 1.0 - 0.10 * flatFrac);
        t.holder.position.y = t.baseY - 0.14 * flatFrac + Math.sin(t.wobblePhase) * 0.045 * flatFrac;
        t.holder.rotation.z = Math.sin(t.wobblePhase) * 0.22 * flatFrac;
        t.tireMat.color.setHex(0x2a2020);

        // Chassis visibly sags & wobbles toward each punctured wheel!
        sagRoll += -t.side * 0.068 * flatFrac + Math.sin(t.wobblePhase) * 0.025 * flatFrac;
        sagPitch += t.front * 0.045 * flatFrac;
        sagY -= 0.045 * flatFrac;

        // Hissing air jet right after puncture!
        if (t.hissTimer > 0) {
          t.hissTimer -= dt;
          if (Math.random() < dt * 18) {
            this._spawnTireFx(t.worldPos.clone().add(new THREE.Vector3(0, 0.05, 0)), true);
          }
        }
        // Metallic rim-scrape sparks off the causeway asphalt while driving flat!
        t.sparkCooldown -= dt;
        if (this.speed > 2.2 && t.sparkCooldown <= 0) {
          t.sparkCooldown = 0.09 + Math.random() * 0.12;
          this._spawnTireFx(new THREE.Vector3(t.worldPos.x, 0.08, t.worldPos.z), false);
        }
      }
    }

    // Smoothly blend chassis jolts + flat-tire corner sag
    this.joltRoll += (0 - this.joltRoll) * Math.min(1, dt * 6.5);
    this.joltPitch += (0 - this.joltPitch) * Math.min(1, dt * 6.5);
    this.chassisGroup.position.y = sagY;
    this.chassisGroup.rotation.set(sagPitch + this.joltPitch, 0, sagRoll + this.joltRoll);

    // Update tire hiss & rim-spark particles
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.isHiss) p.mesh.material.dispose();
        this.fxParticles.splice(i, 1);
        continue;
      }
      const f = p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.isHiss) {
        p.mesh.scale.addScalar(dt * 2.2);
        p.mesh.material.opacity = f * 0.72;
      } else {
        p.vel.y -= 16 * dt;
        p.mesh.scale.setScalar(f);
      }
    }
  }
}
