// DesertPitAndVehicle.js — Sunlit Desert Canyon Arena, VFX Pool & Physically Snappable Frontier Off-Road Vehicle

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export class DesertPitArena {
  constructor(scene) {
    this.scene = scene;
    this.arenaRadius = 56;
    this._buildLightingAndSky();
    this._buildTerrainAndMesas();
    this._buildVFXPool();
  }

  _buildLightingAndSky() {
    this.scene.background = new THREE.Color(0xd9b892);
    this.scene.fog = new THREE.FogExp2(0xd6b087, 0.0048);

    const hemi = new THREE.HemisphereLight(0xffebd0, 0x8f4e28, 1.0);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d0, 2.45);
    this.sun.position.set(52, 76, 38);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 220;
    const d = 68;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);

    const rim = new THREE.DirectionalLight(0xffaa55, 0.6);
    rim.position.set(-60, 20, -45);
    this.scene.add(rim);
  }

  _buildTerrainAndMesas() {
    // Packed desert arena floor (flat y = 0 inside r < 56 so crab-scuttle legs & skid tires sit crisp on the ground!)
    const geo = new THREE.PlaneGeometry(300, 300, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cCenter = new THREE.Color(0xd19152);
    const cOuter = new THREE.Color(0xb86d38);
    const cRim = new THREE.Color(0xe6ae6e);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const duneMask = THREE.MathUtils.smoothstep(r, 52, 115);
      const h = (Math.sin(x * 0.04) * Math.cos(z * 0.038) * 6.5 + Math.abs(Math.sin((x - z) * 0.025)) * 5.0) * duneMask;
      pos.setY(i, h);

      tmp.copy(cCenter).lerp(cOuter, duneMask * 0.65).lerp(cRim, Math.min(1, h / 10));
      // Subtle painted salvage pit ring at r ≈ 38
      const ring = Math.exp(-Math.pow((r - 38) / 2.2, 2));
      tmp.lerp(new THREE.Color(0x94522a), ring * 0.45);
      cols[i * 3 + 0] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
    }));
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Perimeter sandstone rock mesas & rusted industrial salvage beacons
    const rockA = new THREE.MeshStandardMaterial({ color: 0xa6542e, flatShading: true, roughness: 0.88 });
    const rockB = new THREE.MeshStandardMaterial({ color: 0x823e20, flatShading: true, roughness: 0.90 });
    const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1.0, 7);

    const coords = [
      [-68, -56, 18, 22], [64, -62, 20, 26], [-74, 18, 16, 19],
      [ 72,  22, 18, 24], [-48, 68, 15, 18], [52,  66, 17, 20],
      [  0, -82, 24, 30],
    ];
    for (let i = 0; i < coords.length; i++) {
      const [x, z, r, h] = coords[i];
      const m = new THREE.Mesh(mesaGeo, i % 2 === 0 ? rockA : rockB);
      m.scale.set(r, h, r * 0.85);
      m.position.set(x, h * 0.45 - 1.0, z);
      m.rotation.y = i * 0.9;
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  _buildVFXPool() {
    this.maxParticles = 240;
    const geo = new THREE.OctahedronGeometry(0.38, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.65 });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.particleMesh.frustumCulled = false;

    this.particles = [];
    const c0 = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 1,
        gravity: 16,
      });
      this.particleMesh.setColorAt(i, c0);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this._dummy = new THREE.Object3D();
    this._col = new THREE.Color();
    this.vfxTime = 0;
  }

  emitSparks(x, y, z, count = 18, speed = 14) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.45 + Math.random() * 0.85);
      p.vel.set(Math.cos(a) * s, 4.0 + Math.random() * 11.0, Math.sin(a) * s);
      p.life = 0.4 + Math.random() * 0.45;
      p.maxLife = p.life;
      p.scale = 0.45 + Math.random() * 0.65;
      p.gravity = 24;
      this._col.setHex(n % 2 === 0 ? 0xffe45e : 0xff5a18);
      this.particleMesh.setColorAt(i, this._col);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  emitDust(x, y, z, count = 8, scale = 1.6) {
    let n = 0;
    for (let i = 0; i < this.maxParticles && n < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 1.4, y + 0.3, z + (Math.random() - 0.5) * 1.4);
      const a = Math.random() * Math.PI * 2;
      const s = 2.0 + Math.random() * 5.0;
      p.vel.set(Math.cos(a) * s, 2.2 + Math.random() * 3.8, Math.sin(a) * s);
      p.life = 0.7 + Math.random() * 0.65;
      p.maxLife = p.life;
      p.scale = scale * (0.7 + Math.random() * 0.7);
      p.gravity = -1.2; // Dust rises softly!
      this._col.setHex(0xe5b278);
      this.particleMesh.setColorAt(i, this._col);
      n++;
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.vfxTime += dt;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.12 && p.gravity > 0) {
        p.pos.y = 0.12;
        p.vel.y *= -0.35;
        p.vel.x *= 0.65;
        p.vel.z *= 0.65;
      }
      const frac = p.life / p.maxLife;
      const sc = p.gravity < 0 ? p.scale * (1.4 - frac * 0.6) * Math.min(1, frac * 3) : p.scale * frac;
      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(this.vfxTime * 6 + i, this.vfxTime * 4, i);
      this._dummy.scale.setScalar(Math.max(0.01, sc));
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Physically Snappable Desert Off-Road Vehicle!
 * Built as TWO separable halves (frontHalf + rearHalf) that visibly buckle under pincer squeeze
 * and violently SNAP IN TWO when crushed by the Scorpion Bot's dual pincers!
 */
export class SnappableDesertCar {
  constructor(scene, arena) {
    this.scene = scene;
    this.arena = arena;

    this.x = 0;
    this.y = 0;
    this.z = 26;
    this.vx = 0;
    this.vz = 0;
    this.heading = Math.PI; // Faces Scorpion initially
    this.manualMode = false;
    this.input = { throttle: 0, steer: 0, boost: false };

    this.state = 'DRIVING'; // 'DRIVING' | 'HOOKED' | 'GRABBED' | 'SNAPPED'
    this.crushStrain = 0;   // 0..1 visible inward buckle right before snapping!
    this.snapTimer = 0;
    this.dustTimer = 0;
    this.autoEvadePhase = 0;

    // Two detached halves' physics state after snapping!
    this.frontPhys = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), angVel: new THREE.Vector3() };
    this.rearPhys  = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), angVel: new THREE.Vector3() };

    this.root = new THREE.Group();
    this.frontHalf = new THREE.Group();
    this.rearHalf = new THREE.Group();
    this.root.add(this.frontHalf, this.rearHalf);
    this.scene.add(this.root);

    // Separate world-space containers used once physically snapped apart
    this.snappedGroup = new THREE.Group();
    this.scene.add(this.snappedGroup);

    this.wheels = [];
    this.hookAnchor = new THREE.Group(); // Front bumper winch latch point!
    this._buildCarHalves();
    this.resetCar();
  }

  _buildCarHalves() {
    const mBody = new THREE.MeshStandardMaterial({ color: 0x1ea8d6, flatShading: true, roughness: 0.42, metalness: 0.25 });
    const mWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, flatShading: true, roughness: 0.46, metalness: 0.18 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x20252b, flatShading: true, roughness: 0.68, metalness: 0.35 });
    const mGlass = new THREE.MeshStandardMaterial({ color: 0x79ecff, roughness: 0.2, metalness: 0.5 });
    const mHead = new THREE.MeshStandardMaterial({ color: 0xfff7c2, emissive: 0xffe478, emissiveIntensity: 2.0 });
    const mTail = new THREE.MeshStandardMaterial({ color: 0xff2c2c, emissive: 0xff1111, emissiveIntensity: 1.4 });
    const mGlow = new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xff8800, emissiveIntensity: 1.2 });

    const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.46, 10);
    wheelGeo.rotateZ(Math.PI / 2);

    // ── FRONT HALF (z = 0 .. +2.55) ──
    const fChassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 2.35), mBody);
    fChassis.position.set(0, 0.94, 1.18);
    fChassis.castShadow = true;
    this.frontHalf.add(fChassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.32, 1.65), mWhite);
    hood.position.set(0, 1.42, 1.48);
    hood.castShadow = true;
    this.frontHalf.add(hood);

    const fCab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 0.92), mWhite);
    fCab.position.set(0, 1.72, 0.46);
    fCab.castShadow = true;
    this.frontHalf.add(fCab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.58, 0.98), mGlass);
    windshield.position.set(0, 1.74, 0.48);
    this.frontHalf.add(windshield);

    // Heavy front bumper + glowing winch tow-shackle ring!
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.42, 0.42), mDark);
    bumper.position.set(0, 0.76, 2.48);
    this.frontHalf.add(bumper);

    const towRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 10), mGlow);
    towRing.position.set(0, 0.82, 2.75);
    this.frontHalf.add(towRing);

    this.hookAnchor.position.set(0, 0.84, 2.75);
    this.frontHalf.add(this.hookAnchor);

    for (const s of [-0.78, 0.78]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.14), mHead);
      hl.position.set(s, 1.04, 2.38);
      this.frontHalf.add(hl);
      const w = new THREE.Mesh(wheelGeo, mDark);
      w.position.set(s * 1.56, 0.58, 1.62);
      w.castShadow = true;
      this.frontHalf.add(w);
      this.wheels.push(w);
    }

    // Glowing cracked seam bulkhead inside front half (exposed when snapped!)
    const fBreak = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 0.14), mGlow);
    fBreak.position.set(0, 1.0, 0.05);
    this.frontHalf.add(fBreak);

    // ── REAR HALF (z = -2.45 .. 0) ──
    const rChassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 2.35), mBody);
    rChassis.position.set(0, 0.94, -1.18);
    rChassis.castShadow = true;
    this.rearHalf.add(rChassis);

    const rCab = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 1.08), mWhite);
    rCab.position.set(0, 1.72, -0.54);
    rCab.castShadow = true;
    this.rearHalf.add(rCab);

    const bedBar = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.52, 0.28), mDark);
    bedBar.position.set(0, 1.58, -1.35);
    this.rearHalf.add(bedBar);

    const rBreak = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 0.14), mGlow);
    rBreak.position.set(0, 1.0, -0.05);
    this.rearHalf.add(rBreak);

    for (const s of [-0.78, 0.78]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.14), mTail);
      tl.position.set(s, 1.04, -2.38);
      this.rearHalf.add(tl);
      const w = new THREE.Mesh(wheelGeo, mDark);
      w.position.set(s * 1.56, 0.58, -1.56);
      w.castShadow = true;
      this.rearHalf.add(w);
      this.wheels.push(w);
    }
  }

  getHookAnchorWorldPos(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return this.hookAnchor.getWorldPosition(out);
  }

  resetCar(spawnX = 0, spawnZ = 27) {
    this.state = 'DRIVING';
    this.crushStrain = 0;
    this.snapTimer = 0;
    this.x = spawnX;
    this.y = 0;
    this.z = spawnZ;
    this.vx = 0;
    this.vz = 0;
    this.heading = Math.atan2(-spawnX, -spawnZ);

    // Re-attach both halves cleanly to this.root!
    this.root.add(this.frontHalf, this.rearHalf);
    this.frontHalf.position.set(0, 0, 0);
    this.frontHalf.rotation.set(0, 0, 0);
    this.rearHalf.position.set(0, 0, 0);
    this.rearHalf.rotation.set(0, 0, 0);

    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.heading, 0);
  }

  /**
   * Physically SNAPS the car cleanly in two halves, flinging frontHalf & rearHalf across the desert!
   */
  snapInHalf(scorpionForwardDir) {
    if (this.state === 'SNAPPED') return;
    this.state = 'SNAPPED';
    this.snapTimer = 3.8;

    this.root.updateMatrixWorld(true);
    const fWorldPos = new THREE.Vector3();
    const fWorldQuat = new THREE.Quaternion();
    const rWorldPos = new THREE.Vector3();
    const rWorldQuat = new THREE.Quaternion();
    this.frontHalf.getWorldPosition(fWorldPos);
    this.frontHalf.getWorldQuaternion(fWorldQuat);
    this.rearHalf.getWorldPosition(rWorldPos);
    this.rearHalf.getWorldQuaternion(rWorldQuat);

    // Detach into world-space snappedGroup so each broken half tumbles independently!
    this.snappedGroup.add(this.frontHalf, this.rearHalf);
    this.frontHalf.position.copy(fWorldPos);
    this.frontHalf.quaternion.copy(fWorldQuat);
    this.rearHalf.position.copy(rWorldPos);
    this.rearHalf.quaternion.copy(rWorldQuat);

    const side = new THREE.Vector3(-scorpionForwardDir.z, 0, scorpionForwardDir.x).normalize();

    this.frontPhys.pos.copy(fWorldPos);
    this.frontPhys.vel.set(
      scorpionForwardDir.x * 11 + side.x * 10,
      9.5,
      scorpionForwardDir.z * 11 + side.z * 10
    );
    this.frontPhys.rot.setFromQuaternion(fWorldQuat);
    this.frontPhys.angVel.set(4.5, 5.2, -3.8);

    this.rearPhys.pos.copy(rWorldPos);
    this.rearPhys.vel.set(
      scorpionForwardDir.x * 11 - side.x * 10,
      10.5,
      scorpionForwardDir.z * 11 - side.z * 10
    );
    this.rearPhys.rot.setFromQuaternion(rWorldQuat);
    this.rearPhys.angVel.set(-4.2, -5.8, 4.1);

    const mid = fWorldPos.clone().lerp(rWorldPos, 0.5);
    this.arena.emitSparks(mid.x, mid.y + 1.0, mid.z, 45, 19);
    this.arena.emitDust(mid.x, mid.y + 0.5, mid.z, 18, 2.4);
  }

  applyWinchPullForce(pullVecX, pullVecZ, dt) {
    this.vx += pullVecX * dt;
    this.vz += pullVecZ * dt;
  }

  update(dt, scorpionPos, grabSocket = null) {
    if (this.state === 'SNAPPED') {
      this.snapTimer -= dt;
      for (const [half, phys] of [[this.frontHalf, this.frontPhys], [this.rearHalf, this.rearPhys]]) {
        phys.vel.y -= 24.0 * dt;
        phys.pos.addScaledVector(phys.vel, dt);
        phys.rot.x += phys.angVel.x * dt;
        phys.rot.y += phys.angVel.y * dt;
        phys.rot.z += phys.angVel.z * dt;
        if (phys.pos.y < 0.75) {
          phys.pos.y = 0.75;
          phys.vel.y *= -0.32;
          phys.vel.x *= 0.78;
          phys.vel.z *= 0.78;
          phys.angVel.multiplyScalar(0.75);
        }
        half.position.copy(phys.pos);
        half.rotation.copy(phys.rot);
      }
      return;
    }

    if (this.state === 'GRABBED' && grabSocket) {
      // Locked tightly between the Scorpion's crushing dual pincers!
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      grabSocket.getWorldPosition(pos);
      grabSocket.getWorldQuaternion(quat);
      this.root.position.copy(pos);
      this.root.quaternion.copy(quat);
      // Sideways wedged between Left & Right pincers so the crush visibly buckles the car in the middle!
      const tremor = Math.sin(performance.now() * 0.07) * 0.08 * (0.3 + this.crushStrain);
      this.root.rotateY(Math.PI * 0.5 + tremor);
      this.root.rotateZ(0.14 * Math.sin(performance.now() * 0.04));
      this.x = pos.x;
      this.y = pos.y;
      this.z = pos.z;

      // Visible V-buckle bending right at the center seam before SNAPPING IN HALF!
      const bend = this.crushStrain * 0.44;
      this.frontHalf.rotation.set(bend, 0, 0);
      this.rearHalf.rotation.set(-bend, 0, 0);

      for (const w of this.wheels) w.rotation.x += dt * 30.0;
      return;
    }

    // DRIVING or HOOKED (fighting the Scorpion's winch pull!)
    this.frontHalf.rotation.set(0, 0, 0);
    this.rearHalf.rotation.set(0, 0, 0);
    this.autoEvadePhase += dt * 1.4;

    let accelFwd = 0;
    let steer = 0;
    if (this.manualMode) {
      accelFwd = this.input.throttle * (this.input.boost ? 28.0 : 18.0);
      steer = this.input.steer;
    } else if (this.state === 'HOOKED') {
      // Auto-Evade tries desperately to reverse & swerve away against the Scorpion's sideways winch yank!
      accelFwd = -10.5;
      steer = Math.sin(this.autoEvadePhase * 2.4) * 0.85;
    } else {
      // Cruising desert patrol arc around the arena in front of the Scorpion
      const desiredX = Math.sin(this.autoEvadePhase * 0.7) * 24;
      const desiredZ = 26 + Math.cos(this.autoEvadePhase * 0.5) * 9;
      const dx = desiredX - this.x;
      const dz = desiredZ - this.z;
      const desiredH = Math.atan2(dx, dz);
      let diff = desiredH - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = THREE.MathUtils.clamp(-diff * 1.6, -1, 1);
      accelFwd = 13.0;
    }

    this.heading -= steer * 2.1 * dt;
    this.vx += Math.sin(this.heading) * accelFwd * dt;
    this.vz += Math.cos(this.heading) * accelFwd * dt;

    // Ground tire drag
    const drag = Math.exp(-dt * (this.state === 'HOOKED' ? 2.1 : 2.6));
    this.vx *= drag;
    this.vz *= drag;

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Keep within desert arena ring
    const r = Math.hypot(this.x, this.z);
    if (r > this.arena.arenaRadius) {
      const f = this.arena.arenaRadius / r;
      this.x *= f;
      this.z *= f;
    }

    // When hooked by the front tow ring, the car's nose naturally whips toward the taut winch cable!
    if (this.state === 'HOOKED' && scorpionPos) {
      const toScorp = Math.atan2(scorpionPos.x - this.x, scorpionPos.z - this.z);
      let diff = toScorp - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 3.8);
    }

    const spd = Math.hypot(this.vx, this.vz);
    const rollTilt = THREE.MathUtils.clamp((this.vx * Math.cos(this.heading) - this.vz * Math.sin(this.heading)) * 0.028, -0.22, 0.22);

    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.set(0, this.heading, rollTilt, 'YXZ');

    for (const w of this.wheels) w.rotation.x += dt * (this.state === 'HOOKED' ? -18.0 : spd * 1.6);

    // Heavy tire-skid sand plumes when being yanked sideways by the crab-scuttling Scorpion!
    this.dustTimer -= dt;
    if (this.dustTimer <= 0 && (spd > 2.5 || this.state === 'HOOKED')) {
      this.dustTimer = this.state === 'HOOKED' ? 0.07 : 0.22;
      this.arena.emitDust(this.x, 0.2, this.z, this.state === 'HOOKED' ? 5 : 2, this.state === 'HOOKED' ? 1.85 : 1.1);
    }
  }
}
