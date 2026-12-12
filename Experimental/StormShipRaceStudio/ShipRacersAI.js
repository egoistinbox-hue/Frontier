// ShipRacersAI.js — 4 Frontier Storm-Deck Racing Vehicles Fighting Ship Roll/Pitch/Yaw, Loose Sliding Cargo & Dropping Cranes!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { DECK_BOUNDS } from './StormOceanAndShip.js';

function buildRacerMesh(primaryColor, stripeColor, isHero = false) {
  const grp = new THREE.Group();
  const mBody = new THREE.MeshStandardMaterial({ color: primaryColor, flatShading: true, roughness: 0.36, metalness: 0.35 });
  const mStripe = new THREE.MeshStandardMaterial({ color: stripeColor, flatShading: true, roughness: 0.42 });
  const mDark = new THREE.MeshStandardMaterial({ color: 0x1a2026, flatShading: true, roughness: 0.65 });
  const mGlass = new THREE.MeshStandardMaterial({ color: 0x7beeff, roughness: 0.2, metalness: 0.55 });
  const mHead = new THREE.MeshStandardMaterial({ color: 0xfff8c8, emissive: 0xffe478, emissiveIntensity: 2.6 });
  const mTail = new THREE.MeshStandardMaterial({ color: 0xff2828, emissive: 0xff1111, emissiveIntensity: 1.8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 4.7), mBody);
  chassis.position.set(0, 0.86, 0);
  chassis.castShadow = true;
  grp.add(chassis);

  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 4.74), mStripe);
  hoodStripe.position.set(0, 1.24, 0);
  grp.add(hoodStripe);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 2.05), mDark);
  cabin.position.set(0, 1.54, -0.22);
  cabin.castShadow = true;
  grp.add(cabin);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 2.12), mGlass);
  glass.position.set(0, 1.56, -0.20);
  grp.add(glass);

  // Rear racing wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.55), mStripe);
  wing.position.set(0, 1.58, -2.05);
  grp.add(wing);

  // Bright piercing headlights + volumetric storm headlight cones on Hero car!
  for (const s of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.14), mHead);
    hl.position.set(s, 0.94, 2.38);
    grp.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.14), mTail);
    tl.position.set(s, 0.96, -2.38);
    grp.add(tl);
  }

  if (isHero) {
    const beamGeo = new THREE.ConeGeometry(2.2, 16, 10, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b3,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (const s of [-0.74, 0.74]) {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(s, 0.85, 10.4);
      grp.add(cone);
    }
  }

  const wheels = [];
  const wGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.44, 10);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.18, 1.48], [1.18, 1.48], [-1.18, -1.48], [1.18, -1.48]]) {
    const w = new THREE.Mesh(wGeo, mDark);
    w.position.set(wx, 0.54, wz);
    w.castShadow = true;
    grp.add(w);
    wheels.push(w);
  }

  return { grp, wheels };
}

export class ShipRacerFleet {
  constructor(ship, looseCargo, cranes) {
    this.ship = ship;
    this.looseCargo = looseCargo;
    this.cranes = cranes;
    this.parent = ship.shipRoot;

    this.manualHeroMode = false;
    this.input = { throttle: 0, steer: 0, boost: false };

    this.stats = {
      deckLaps: 0,
      cargoImpacts: 0,
      craneDropsEscaped: 0,
      heroSpeedKmh: 0,
    };

    this.racers = [];
    this._spawnFleet();
  }

  _spawnFleet() {
    const configs = [
      { name: 'Hero Interceptor', color: 0x00b4d8, stripe: 0xfff3b0, x: -4.5, z: -96, dir:  1, speed: 30.5, isHero: true },
      { name: 'Crimson Runner',   color: 0xe63946, stripe: 0xf1faee, x:  5.5, z: -76, dir:  1, speed: 28.0, isHero: false },
      { name: 'Volt GT',          color: 0xffb703, stripe: 0x1d242b, x:  4.0, z:  64, dir: -1, speed: 27.0, isHero: false },
      { name: 'Emerald Rally',    color: 0x2ec4b6, stripe: 0xffffff, x: -5.5, z:  22, dir: -1, speed: 26.5, isHero: false },
    ];

    for (const cfg of configs) {
      const { grp, wheels } = buildRacerMesh(cfg.color, cfg.stripe, cfg.isHero);
      this.parent.add(grp);
      this.racers.push({
        ...cfg,
        grp,
        wheels,
        vx: 0,
        vz: cfg.dir * cfg.speed * 0.7,
        heading: cfg.dir > 0 ? 0 : Math.PI,
        hitCooldown: 0,
        sprayCooldown: 0,
        laneTargetX: cfg.x,
      });
    }
    this.hero = this.racers[0];
  }

  resetRacers() {
    const starts = [
      { x: -4.5, z: -96, dir:  1 },
      { x:  5.5, z: -76, dir:  1 },
      { x:  4.0, z:  64, dir: -1 },
      { x: -5.5, z:  22, dir: -1 },
    ];
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      r.x = starts[i].x;
      r.z = starts[i].z;
      r.dir = starts[i].dir;
      r.vx = 0;
      r.vz = r.dir * r.speed * 0.7;
      r.heading = r.dir > 0 ? 0 : Math.PI;
      r.hitCooldown = 0;
    }
  }

  _pickSafeLaneX(racer, dropHazards) {
    // Evaluate candidate lanes across [-14, +14] to weave around sliding containers & red crane drop zones!
    const candidates = [-13.5, -9.0, -4.5, 0.0, 4.5, 9.0, 13.5];
    let bestX = 0;
    let bestScore = -1e9;
    const lookAhead = 34.0;

    for (const cx of candidates) {
      let score = -Math.abs(cx - racer.x) * 0.35 - Math.abs(cx) * 0.12;
      // Check loose deck containers ahead
      for (const it of this.looseCargo.items) {
        const dz = (it.z - racer.z) * racer.dir;
        if (dz > -3 && dz < lookAhead) {
          const predX = it.x + it.vx * Math.min(0.8, Math.max(0, dz / 32));
          const clearance = Math.abs(cx - predX) - (it.halfW + 1.8);
          if (clearance < 2.2) score -= (3.5 - clearance) * 28.0 / Math.max(4, dz * 0.25);
        }
      }
      // Check breaking cranes & red drop zones ahead
      for (const h of dropHazards) {
        const dz = (h.z - racer.z) * racer.dir;
        if (dz > -4 && dz < lookAhead + 8) {
          const clearance = Math.abs(cx - h.x) - (h.imminent ? h.radius : h.halfW + 1.9);
          if (clearance < 2.5) score -= (4.0 - clearance) * 34.0 / Math.max(4, dz * 0.22);
        }
      }
      if (score > bestScore) { bestScore = score; bestX = cx; }
    }
    return bestX;
  }

  update(dt) {
    const dropHazards = this.cranes.getActiveDropHazards();
    const maxCarX = DECK_BOUNDS.halfWidth - 2.0;

    for (const r of this.racers) {
      r.hitCooldown = Math.max(0, r.hitCooldown - dt);
      r.sprayCooldown = Math.max(0, r.sprayCooldown - dt);

      if (r.isHero && this.manualHeroMode) {
        // FULL MANUAL STORM-DECK DRIVING!
        const thrust = this.input.throttle * (this.input.boost ? 48.0 : 34.0);
        r.heading -= this.input.steer * 2.15 * dt;
        r.vx += Math.sin(r.heading) * thrust * dt;
        r.vz += Math.cos(r.heading) * thrust * dt;
        r.dir = Math.cos(r.heading) >= 0 ? 1 : -1;

        // Ship roll/pitch/yaw sideways storm drift pulls the player's car across the wet steel deck!
        r.vx += this.ship.deckAccelX * 0.58 * dt;
        r.vz += this.ship.deckAccelZ * 0.45 * dt;

        // Wet steel tire drag
        const drag = Math.exp(-dt * 1.45);
        r.vx *= drag;
        r.vz *= drag;
      } else {
        // SMART AUTO-RACER AI weaving continuously bow <-> stern through sliding containers & breaking cranes!
        if (r.dir > 0 && r.z > 104) {
          r.dir = -1;
          if (r.isHero) this.stats.deckLaps++;
        } else if (r.dir < 0 && r.z < -104) {
          r.dir = 1;
          if (r.isHero) this.stats.deckLaps++;
        }

        const safeX = this._pickSafeLaneX(r, dropHazards);
        r.laneTargetX = THREE.MathUtils.lerp(r.laneTargetX, safeX, Math.min(1, dt * 5.0));

        const targetVz = r.dir * r.speed;
        const steerAx = (r.laneTargetX - r.x) * 4.4 - r.vx * 1.8;
        // Feel the storm deck tilt + yaw whip trying to push the racer sideways!
        r.vx += (steerAx + this.ship.deckAccelX * 0.48) * dt;
        r.vz += ((targetVz - r.vz) * 2.6 + this.ship.deckAccelZ * 0.42) * dt;
        r.vx = THREE.MathUtils.clamp(r.vx, -20, 20);
        r.vz = THREE.MathUtils.clamp(r.vz, -38, 38);

        const desiredH = Math.atan2(r.vx, r.vz);
        let diff = desiredH - r.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        r.heading += diff * Math.min(1, dt * 7.5);
      }

      r.x += r.vx * dt;
      r.z += r.vz * dt;

      // Keep inside steel deck bulwarks (with guardrail scrape sparks!)
      if (r.x > maxCarX) {
        r.x = maxCarX;
        if (r.vx > 3.5) this.ship.emitSparks(maxCarX + 1.0, 0.9, r.z, 10, 12);
        r.vx = -Math.abs(r.vx) * 0.4;
      } else if (r.x < -maxCarX) {
        r.x = -maxCarX;
        if (r.vx < -3.5) this.ship.emitSparks(-maxCarX - 1.0, 0.9, r.z, 10, 12);
        r.vx = Math.abs(r.vx) * 0.4;
      }
      if (r.z > DECK_BOUNDS.maxZ) { r.z = DECK_BOUNDS.maxZ; r.vz = -Math.abs(r.vz) * 0.5; }
      if (r.z < DECK_BOUNDS.minZ) { r.z = DECK_BOUNDS.minZ; r.vz =  Math.abs(r.vz) * 0.5; }

      // Collision checks against LOOSE SLIDING / SWINGING CONTAINERS!
      if (r.hitCooldown <= 0) {
        for (const it of this.looseCargo.items) {
          const dx = r.x - it.x;
          const dz = r.z - it.z;
          const hitW = it.halfW + 1.35;
          const hitL = it.halfL + 2.35;
          if (Math.abs(dx) < hitW && Math.abs(dz) < hitL) {
            r.hitCooldown = 0.65;
            this.stats.cargoImpacts++;
            const pushSign = dx >= 0 ? 1 : -1;
            r.vx = pushSign * 14.0 + it.vx * 0.6;
            r.vz *= 0.45;
            r.x += pushSign * (hitW - Math.abs(dx) + 0.5);
            this.ship.emitSparks(r.x, 1.1, r.z, 22, 16);
            break;
          }
        }
      }

      // Collision / Near-Miss checks against DROPPING & SMASHED CRANE CARGO!
      for (const h of dropHazards) {
        const dx = r.x - h.x;
        const dz = r.z - h.z;
        const dist = Math.hypot(dx, dz);
        if (!h.imminent && r.hitCooldown <= 0 && Math.abs(dx) < h.halfW + 1.35 && Math.abs(dz) < h.halfL + 2.35) {
          r.hitCooldown = 0.7;
          this.stats.cargoImpacts++;
          const pushSign = dx >= 0 ? 1 : -1;
          r.vx = pushSign * 15.0;
          r.vz *= 0.4;
          this.ship.emitSparks(r.x, 1.2, r.z, 26, 17);
        } else if (h.imminent && h.y < 5.5 && dist < 8.5 && dist > 3.2 && r.hitCooldown <= 0) {
          r.hitCooldown = 0.8;
          this.stats.craneDropsEscaped++;
        }
      }

      const spd = Math.hypot(r.vx, r.vz);
      if (r.isHero) this.stats.heroSpeedKmh = Math.round(spd * 3.6);

      // Update mesh inside shipRoot (automatically pitches, rolls & yaws right on the wet steel deck!)
      const rollLean = THREE.MathUtils.clamp((r.vx * Math.cos(r.heading) - r.vz * Math.sin(r.heading)) * 0.025, -0.22, 0.22);
      r.grp.position.set(r.x, 0.05, r.z);
      r.grp.rotation.set(0, r.heading, rollLean, 'YXZ');

      for (const w of r.wheels) w.rotation.x += dt * spd * 1.7;

      // Rain-soaked tire roostertail spray behind speeding cars
      if (spd > 12 && r.sprayCooldown <= 0) {
        r.sprayCooldown = 0.16;
        this.ship.emitSprayBurst(r.x - Math.sin(r.heading) * 2.5, 0.4, r.z - Math.cos(r.heading) * 2.5, 2, 6);
      }
    }
  }
}
