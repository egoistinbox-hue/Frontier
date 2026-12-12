import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { createPufferBotInstance, PUFFER_ROLE_COLORS } from './PufferRigAndInflation.js?v=20261210a';

/**
 * Manages the Puffer Fish Bot squad and ALL 3 proximity defense mechanics:
 *  1) PROXIMITY EXPLOSION: rapidly over-inflates & detonates with fireball, shockwave ring & truck blast knockback!
 *  2) SMOKE CLOUD RELEASE: vents billowing dark obscuring smoke/ink clouds that blanket the causeway & vehicle!
 *  3) RADIAL SPIKE BARRAGE & TIRE PUNCTURE: shoots 48 barbed metal spikes everywhere — sticking in road & puncturing truck tires!
 */
export class PufferHazardManager {
  constructor(scene, world, truck, templateGeos) {
    this.scene = scene;
    this.world = world;
    this.truck = truck;
    this.templateGeos = templateGeos;

    this.puffers = [];
    this.flyingSpikes = [];
    this.roadSpikes = [];
    this.smokeClouds = [];
    this.blastEffects = [];
    this.globalMode = 'MIXED'; // MIXED | EXPLODE | SMOKE_CLOUD | SPIKE_BARRAGE

    this.stats = {
      explosions: 0,
      smokeClouds: 0,
      spikesFired: 0,
      tiresPunctured: 0,
      lastEvent: 'Coastal Causeway Patrol — Approach a Puffer Bot!',
    };

    // Shared VFX geometries
    this._spikeGeo = new THREE.ConeGeometry(0.068, 0.68, 6);
    this._spikeGeo.translate(0, 0.34, 0);
    this._spikeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      emissive: 0xffaa00,
      emissiveIntensity: 0.45,
      metalness: 0.88,
      roughness: 0.18,
    });
    this._smokeGeo = new THREE.IcosahedronGeometry(1.45, 1);
    this._sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.55);
    this._sparkMatA = new THREE.MeshBasicMaterial({ color: 0xffd152 });
    this._sparkMatB = new THREE.MeshBasicMaterial({ color: 0xff4518 });
    this._upVec = new THREE.Vector3(0, 1, 0);

    this._spawnInitialSquad();
  }

  _spawnInitialSquad() {
    // 6 Puffer Fish Bots spaced cleanly around the Coastal Causeway (2 of each defense mechanic!)
    const roles = ['SPIKE_BARRAGE', 'SMOKE_CLOUD', 'EXPLODE', 'SPIKE_BARRAGE', 'SMOKE_CLOUD', 'EXPLODE'];
    for (let i = 0; i < roles.length; i++) {
      const ang = (i / roles.length) * Math.PI * 2 + 0.58;
      const laneOff = (i % 2 === 0 ? -1.4 : 1.4);
      const r = this.world.roadRadius + laneOff;
      const bot = createPufferBotInstance(this.templateGeos, roles[i]);
      bot.root.position.set(Math.cos(ang) * r, 1.45, Math.sin(ang) * r);
      this.scene.add(bot.root);

      this.puffers.push({
        id: `Puffer-${i + 1}`,
        bot,
        baseAngle: ang,
        laneOff,
        hoverPhase: i * 1.1,
        state: 'PATROL', // PATROL | INFLATING | COOLDOWN | RESPAWNING
        stateTimer: 0,
        respawnTimer: 0,
      });
    }
  }

  setGlobalMode(mode) {
    this.globalMode = mode;
    const defaultOrder = ['SPIKE_BARRAGE', 'SMOKE_CLOUD', 'EXPLODE', 'SPIKE_BARRAGE', 'SMOKE_CLOUD', 'EXPLODE'];
    for (let i = 0; i < this.puffers.length; i++) {
      const targetRole = mode === 'MIXED' ? defaultOrder[i] : mode;
      this.puffers[i].bot.setRole(targetRole);
      if (this.puffers[i].state === 'RESPAWNING') {
        this.puffers[i].respawnTimer = 0.2;
      }
    }
    this.stats.lastEvent = `Puffer Defense Mode -> ${mode.replace('_', ' ')}`;
  }

  /** Moves the nearest ready puffer right ahead of the truck and immediately triggers the chosen mechanic! */
  triggerMechanicAhead(role) {
    // Pick a puffer (prefer one in PATROL or COOLDOWN)
    let chosen = this.puffers.find((p) => p.state === 'PATROL') || this.puffers[0];
    chosen.bot.setRole(role);
    chosen.bot.root.visible = true;
    // Place ~11.5m directly ahead of the moving truck along the causeway!
    const aheadAng = this.truck.angle + (11.5 / this.world.roadRadius);
    chosen.baseAngle = aheadAng;
    chosen.laneOff = 0.0;
    chosen.bot.root.position.set(
      Math.cos(aheadAng) * this.world.roadRadius,
      1.45,
      Math.sin(aheadAng) * this.world.roadRadius
    );
    chosen.state = 'INFLATING';
    chosen.stateTimer = 0.55; // Already puffing up rapidly so user sees immediate drama!
    this.stats.lastEvent = `Puffer inflating ahead -> ${PUFFER_ROLE_COLORS[role].label}!`;
  }

  clearRoadSpikes() {
    for (const rs of this.roadSpikes) this.scene.remove(rs.mesh);
    this.roadSpikes.length = 0;
  }

  // =========================================================================
  // MECHANIC 1: PROXIMITY EXPLOSION
  // =========================================================================
  _detonateExplosion(puffer) {
    const pos = puffer.bot.root.position.clone();
    this.stats.explosions += 1;
    this.stats.lastEvent = 'BOOM! Puffer Fish Proximity Explosion!';
    this.world.cameraShake = 1.25;

    // 1) Blinding Expanding Fireball Core
    const fireball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.4, 2),
      new THREE.MeshBasicMaterial({ color: 0xff7b22, transparent: true, opacity: 0.95 })
    );
    fireball.position.copy(pos);
    this.scene.add(fireball);
    this.blastEffects.push({ mesh: fireball, vel: new THREE.Vector3(), life: 0.55, maxLife: 0.55, type: 'fireball' });

    // 2) Expanding Ground Shockwave Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 2.0, 36),
      new THREE.MeshBasicMaterial({ color: 0xff5226, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.16, pos.z);
    this.scene.add(ring);
    this.blastEffects.push({ mesh: ring, vel: new THREE.Vector3(), life: 0.60, maxLife: 0.60, type: 'ring' });

    // 3) 44 Explosive Sparks & Debris
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(this._sparkGeo, i % 2 === 0 ? this._sparkMatA : this._sparkMatB);
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 18;
      const vel = new THREE.Vector3(Math.cos(a) * spd, 4 + Math.random() * 14, Math.sin(a) * spd);
      this.scene.add(m);
      this.blastEffects.push({ mesh: m, vel, life: 0.5 + Math.random() * 0.55, maxLife: 1.05, type: 'spark' });
    }

    // 4) Blast Smoke Billows
    for (let i = 0; i < 12; i++) {
      const sm = new THREE.Mesh(
        this._smokeGeo,
        new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 1.0, transparent: true, opacity: 0.72 })
      );
      sm.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 2.5, Math.random() * 1.2, (Math.random() - 0.5) * 2.5));
      const vel = new THREE.Vector3((Math.random() - 0.5) * 8, 2.5 + Math.random() * 4.5, (Math.random() - 0.5) * 8);
      this.scene.add(sm);
      this.blastEffects.push({ mesh: sm, vel, life: 1.4 + Math.random() * 0.8, maxLife: 2.2, type: 'smoke' });
    }

    // Apply physical shockwave knockback to the Coastal Truck!
    if (pos.distanceTo(this.truck.group.position) < 18.5) {
      this.truck.applyExplosionBlast(pos, 1.15);
    }

    // Hide blown-up puffer & schedule clean respawn
    puffer.bot.root.visible = false;
    puffer.state = 'RESPAWNING';
    puffer.respawnTimer = 6.5;
  }

  // =========================================================================
  // MECHANIC 2: SMOKE / INK CLOUD RELEASE
  // =========================================================================
  _releaseSmokeCloud(puffer) {
    const origin = puffer.bot.root.position.clone();
    this.stats.smokeClouds += 1;
    this.stats.lastEvent = 'PUFFER SMOKE CLOUD! Visibility Obscured!';

    const puffs = [];
    for (let i = 0; i < 26; i++) {
      const shade = i % 3 === 0 ? 0x1b222c : i % 3 === 1 ? 0x262038 : 0x193236;
      const mat = new THREE.MeshStandardMaterial({
        color: shade,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      });
      const m = new THREE.Mesh(this._smokeGeo, mat);
      const ang = (i / 26) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.5 + Math.random() * 6.5;
      m.position.copy(origin);
      m.scale.setScalar(0.8 + Math.random() * 0.8);
      this.scene.add(m);
      puffs.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 0.8 + Math.random() * 2.4, Math.sin(ang) * spd),
        targetScale: 3.0 + Math.random() * 2.6,
        spin: (Math.random() - 0.5) * 1.4,
      });
    }

    this.smokeClouds.push({
      center: origin,
      radius: 11.5,
      age: 0,
      duration: 8.5,
      puffs,
    });

    puffer.state = 'COOLDOWN';
    puffer.stateTimer = 0;
  }

  // =========================================================================
  // MECHANIC 3: RADIAL SPIKE BARRAGE EVERYWHERE & TIRE PUNCTURE
  // =========================================================================
  _fireSpikeBarrage(puffer) {
    const origin = puffer.bot.root.position.clone();
    const spikeCount = 48;
    this.stats.spikesFired += spikeCount;
    this.stats.lastEvent = 'SPIKE BARRAGE! 48 Razor Spikes Ejected Everywhere!';
    this.world.cameraShake = Math.max(this.world.cameraShake, 0.55);

    const truckPos = this.truck.group.position.clone();
    const toTruck = truckPos.clone().sub(origin);
    const truckYaw = Math.atan2(toTruck.x, toTruck.z);

    for (let i = 0; i < spikeCount; i++) {
      const m = new THREE.Mesh(this._spikeGeo, this._spikeMat);
      m.castShadow = true;

      let vel;
      if (i < 12) {
        // 12 spikes fan directly across the oncoming truck's wheels & road path ahead!
        const spread = ((i / 11) - 0.5) * 0.85;
        const a = truckYaw + spread;
        const spd = 14.0 + Math.random() * 9.0;
        vel = new THREE.Vector3(Math.sin(a) * spd, 2.2 + Math.random() * 3.8, Math.cos(a) * spd);
      } else {
        // 36 spikes erupt in full 360-degree radial chaos everywhere across the causeway!
        const a = ((i - 12) / 36) * Math.PI * 2 + Math.random() * 0.18;
        const spd = 6.5 + Math.random() * 14.5;
        vel = new THREE.Vector3(Math.sin(a) * spd, 3.2 + Math.random() * 6.5, Math.cos(a) * spd);
      }

      m.position.copy(origin).addScaledVector(vel.clone().normalize(), 1.1);
      m.quaternion.setFromUnitVectors(this._upVec, vel.clone().normalize());
      this.scene.add(m);
      this.flyingSpikes.push({ mesh: m, vel, age: 0 });
    }

    puffer.state = 'COOLDOWN';
    puffer.stateTimer = 0;
  }

  update(dt, elapsed) {
    const truckPos = this.truck.group.position;

    // 1) Update all 6 Puffer Fish Bots
    for (const p of this.puffers) {
      p.hoverPhase += dt * 2.2;

      if (p.state === 'RESPAWNING') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.bot.root.visible = true;
          p.bot.inflation = 0;
          p.state = 'PATROL';
          p.stateTimer = 0;
        }
        continue;
      }

      // Gentle buoyant hover along the causeway lane
      const driftAng = p.baseAngle + Math.sin(p.hoverPhase * 0.35) * 0.05;
      const r = this.world.roadRadius + p.laneOff + Math.cos(p.hoverPhase * 0.5) * 0.8;
      const hoverY = 1.45 + Math.sin(p.hoverPhase) * 0.28;
      p.bot.root.position.set(Math.cos(driftAng) * r, hoverY, Math.sin(driftAng) * r);
      // Turn to face approaching truck menacingly!
      p.bot.root.lookAt(truckPos.x, hoverY, truckPos.z);

      const distToTruck = p.bot.root.position.distanceTo(truckPos);
      let targetInflation = 0.0;
      let alertLevel = 0.0;
      let spinesRetracted = false;

      if (p.state === 'PATROL') {
        if (distToTruck < 14.5) {
          p.state = 'INFLATING';
          p.stateTimer = 0;
        }
      } else if (p.state === 'INFLATING') {
        p.stateTimer += dt;
        const chargeDur = p.bot.role === 'EXPLODE' ? 1.05 : 0.85;
        const frac = Math.min(1.0, p.stateTimer / chargeDur);
        targetInflation = p.bot.role === 'EXPLODE' ? (0.4 + frac * 0.95) : (0.3 + frac * 0.85);
        alertLevel = 0.3 + frac * 0.7;

        if (p.stateTimer >= chargeDur || distToTruck < 5.5) {
          if (p.bot.role === 'EXPLODE') {
            this._detonateExplosion(p);
          } else if (p.bot.role === 'SMOKE_CLOUD') {
            this._releaseSmokeCloud(p);
          } else {
            this._fireSpikeBarrage(p);
          }
        }
      } else if (p.state === 'COOLDOWN') {
        p.stateTimer += dt;
        targetInflation = 0.0;
        spinesRetracted = p.bot.role === 'SPIKE_BARRAGE' && p.stateTimer < 3.5;
        if (p.stateTimer > 6.5 && distToTruck > 17.0) {
          p.state = 'PATROL';
          p.stateTimer = 0;
        }
      }

      p.bot.updateAnim(dt, targetInflation, alertLevel, spinesRetracted);
    }

    // 2) Update Flying Spikes -> direct tire hits OR embed upright into the causeway asphalt!
    for (let i = this.flyingSpikes.length - 1; i >= 0; i--) {
      const fs = this.flyingSpikes[i];
      fs.age += dt;
      fs.vel.y -= 17.5 * dt;
      fs.mesh.position.addScaledVector(fs.vel, dt);
      if (fs.vel.lengthSq() > 0.1) {
        fs.mesh.quaternion.setFromUnitVectors(this._upVec, fs.vel.clone().normalize());
      }

      // Check direct flying hit against each of the 4 vehicle tires!
      let hitTire = false;
      for (let ti = 0; ti < this.truck.tires.length; ti++) {
        const tire = this.truck.tires[ti];
        if (fs.mesh.position.distanceTo(tire.worldPos) < 1.15) {
          if (this.truck.punctureTire(ti)) {
            this.stats.tiresPunctured += 1;
            this.stats.lastEvent = `TIRE PUNCTURED (${tire.id}) by Puffer Spike!`;
          }
          hitTire = true;
          break;
        }
      }

      if (hitTire || fs.age > 3.5) {
        this.scene.remove(fs.mesh);
        this.flyingSpikes.splice(i, 1);
        continue;
      }

      // Check landing on the Coastal Causeway asphalt deck -> STICK UPRIGHT as a live road spike!
      if (fs.mesh.position.y <= 0.06) {
        const r = Math.hypot(fs.mesh.position.x, fs.mesh.position.z);
        if (r >= this.world.roadRadius - 5.8 && r <= this.world.roadRadius + 5.8 && this.roadSpikes.length < 95) {
          fs.mesh.position.y = 0.0;
          // Angle upright slightly like a deadly caltrop spike stuck in the road!
          fs.mesh.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * 6.28, (Math.random() - 0.5) * 0.35);
          this.roadSpikes.push({ mesh: fs.mesh, pos: fs.mesh.position.clone(), life: 16.0 });
        } else {
          this.scene.remove(fs.mesh);
        }
        this.flyingSpikes.splice(i, 1);
      }
    }

    // 3) Update Road-Embedded Spikes -> puncture ANY wheel that rolls over them!
    for (let i = this.roadSpikes.length - 1; i >= 0; i--) {
      const rs = this.roadSpikes[i];
      rs.life -= dt;
      if (rs.life <= 0) {
        this.scene.remove(rs.mesh);
        this.roadSpikes.splice(i, 1);
        continue;
      }
      let triggered = false;
      for (let ti = 0; ti < this.truck.tires.length; ti++) {
        const tire = this.truck.tires[ti];
        const dx = tire.worldPos.x - rs.pos.x;
        const dz = tire.worldPos.z - rs.pos.z;
        if (dx * dx + dz * dz < 1.05 * 1.05 && this.truck.verticalOffset < 0.5) {
          if (this.truck.punctureTire(ti)) {
            this.stats.tiresPunctured += 1;
            this.stats.lastEvent = `ROAD SPIKE PUNCTURED ${tire.id} TIRE!`;
          }
          triggered = true;
          break;
        }
      }
      if (triggered) {
        this.scene.remove(rs.mesh);
        this.roadSpikes.splice(i, 1);
      }
    }

    // 4) Update Volumetric Smoke / Ink Clouds & check vehicle obscuration!
    let smokeCover = 0;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.age += dt;
      const frac = sc.age / sc.duration;
      if (frac >= 1.0) {
        for (const pf of sc.puffs) {
          this.scene.remove(pf.mesh);
          pf.mesh.material.dispose();
        }
        this.smokeClouds.splice(i, 1);
        continue;
      }
      // Fade in fast, linger thick & dense, dissipate cleanly at end
      const opacityFactor = frac < 0.12 ? frac / 0.12 : frac > 0.72 ? (1.0 - frac) / 0.28 : 1.0;
      for (const pf of sc.puffs) {
        pf.vel.multiplyScalar(Math.exp(-dt * 1.45));
        pf.mesh.position.addScaledVector(pf.vel, dt);
        pf.mesh.position.y = Math.max(0.8, pf.mesh.position.y + dt * 0.22);
        pf.mesh.rotation.y += pf.spin * dt;
        const curS = pf.mesh.scale.x;
        pf.mesh.scale.setScalar(curS + (pf.targetScale - curS) * Math.min(1, dt * 2.2));
        pf.mesh.material.opacity = opacityFactor * 0.78;
      }
      const d = truckPos.distanceTo(sc.center);
      if (d < sc.radius) {
        smokeCover = Math.max(smokeCover, (1.0 - d / sc.radius) * opacityFactor);
      }
    }
    this.truck.inSmokeIntensity += (smokeCover - this.truck.inSmokeIntensity) * Math.min(1, dt * 4.5);

    // 5) Update Explosion Blast VFX
    for (let i = this.blastEffects.length - 1; i >= 0; i--) {
      const fx = this.blastEffects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.scene.remove(fx.mesh);
        if (fx.type !== 'spark') {
          fx.mesh.material.dispose();
          if (fx.type === 'fireball' || fx.type === 'ring') fx.mesh.geometry.dispose();
        }
        this.blastEffects.splice(i, 1);
        continue;
      }
      const f = fx.life / fx.maxLife;
      if (fx.type === 'fireball') {
        fx.mesh.scale.setScalar(1.0 + (1 - f) * 5.2);
        fx.mesh.material.opacity = f * 0.95;
      } else if (fx.type === 'ring') {
        fx.mesh.scale.setScalar(1.0 + (1 - f) * 9.5);
        fx.mesh.material.opacity = f * 0.9;
      } else if (fx.type === 'spark') {
        fx.vel.y -= 22 * dt;
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.mesh.scale.setScalar(f);
      } else if (fx.type === 'smoke') {
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.vel.multiplyScalar(Math.exp(-dt * 1.8));
        fx.mesh.scale.addScalar(dt * 2.6);
        fx.mesh.material.opacity = f * 0.68;
      }
    }
  }
}
