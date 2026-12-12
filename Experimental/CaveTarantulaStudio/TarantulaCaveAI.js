// TarantulaCaveAI.js — 360° Ceiling/Wall Stalker Tarantula AI + Cave Explorer Off-Road Car Navigating the Cobweb Maze!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { CAVE_CONFIG, sampleCaveCenterX, sampleCaveFloorY } from './CaveWorldAndMaze.js';

// Point-to-segment distance in XZ plane for messy cobweb wall & curtain collision
function distToSegXZ(px, pz, x0, z0, x1, z1) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const lenSq = dx * dx + dz * dz;
  let t = 0;
  if (lenSq > 1e-6) {
    t = THREE.MathUtils.clamp(((px - x0) * dx + (pz - z0) * dz) / lenSq, 0, 1);
  }
  const nx = x0 + t * dx;
  const nz = z0 + t * dz;
  return { dist: Math.hypot(px - nx, pz - nz), nx, nz };
}

export class CaveExplorerCar {
  constructor(scene, cave) {
    this.scene = scene;
    this.cave = cave;

    this.x = sampleCaveCenterX(-96);
    this.y = 0;
    this.z = -96;
    this.vx = 0;
    this.vz = 14;
    this.dir = 1;
    this.heading = 0;

    this.manualMode = false;
    this.input = { throttle: 0, steer: 0, boost: false };
    this.furBlindTimer = 0;
    this.webSlowTimer = 0;
    this.hitCooldown = 0;
    this.laneTargetX = 0;

    this.stats = {
      websTorn: 0,
      tripwiresTripped: 0,
      passedUnderTarantula: 0,
      speedKmh: 0,
    };

    this.root = new THREE.Group();
    this.wheels = [];
    this._buildCarWithHeadlights();
    this.scene.add(this.root);
  }

  _buildCarWithHeadlights() {
    const mBody = new THREE.MeshStandardMaterial({ color: 0xe86b1a, flatShading: true, roughness: 0.40, metalness: 0.28 });
    const mCage = new THREE.MeshStandardMaterial({ color: 0x20262e, flatShading: true, roughness: 0.58 });
    const mGlass = new THREE.MeshStandardMaterial({ color: 0x8beeff, roughness: 0.2, metalness: 0.55 });
    const mLamp = new THREE.MeshStandardMaterial({ color: 0xfff8cf, emissive: 0xffe484, emissiveIntensity: 3.0 });
    const mTail = new THREE.MeshStandardMaterial({ color: 0xff2828, emissive: 0xff1111, emissiveIntensity: 1.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.78, 4.6), mBody);
    body.position.set(0, 0.88, 0);
    body.castShadow = true;
    this.root.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 2.0), mCage);
    cab.position.set(0, 1.56, -0.2);
    this.root.add(cab);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.50, 2.08), mGlass);
    glass.position.set(0, 1.58, -0.18);
    this.root.add(glass);

    // Roof Cave Light-Bar!
    const roofBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.25), mLamp);
    roofBar.position.set(0, 2.06, 0.45);
    this.root.add(roofBar);

    // Piercing Volumetric Headlight Cones + Live SpotLight illuminating the dark cobweb cave & gleaming tarantula eyes!
    const beamGeo = new THREE.ConeGeometry(4.2, 32, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff2c6,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (const s of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.16), mLamp);
      hl.position.set(s, 0.96, 2.34);
      this.root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.16), mTail);
      tl.position.set(s, 0.98, -2.34);
      this.root.add(tl);
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(s, 1.0, 18.2);
      this.root.add(cone);
    }

    this.headSpot = new THREE.SpotLight(0xfff1c4, 95, 78, Math.PI * 0.28, 0.45, 1.25);
    this.headSpot.position.set(0, 2.1, 1.8);
    this.headSpotTarget = new THREE.Object3D();
    this.headSpotTarget.position.set(0, 1.4, 34);
    this.root.add(this.headSpot, this.headSpotTarget);
    this.headSpot.target = this.headSpotTarget;

    const wGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.44, 10);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.18, 1.48], [1.18, 1.48], [-1.18, -1.48], [1.18, -1.48]]) {
      const w = new THREE.Mesh(wGeo, mCage);
      w.position.set(wx, 0.56, wz);
      this.root.add(w);
      this.wheels.push(w);
    }
  }

  reset() {
    this.z = -96;
    this.x = sampleCaveCenterX(this.z);
    this.vx = 0;
    this.vz = 14;
    this.dir = 1;
    this.heading = 0;
    this.furBlindTimer = 0;
    this.webSlowTimer = 0;
  }

  _pickMazeGapX() {
    // Find the nearest upcoming thick cobweb maze wall ahead and pick the widest clean gap around it!
    let nearestWall = null;
    let nearestDz = Infinity;
    for (const w of this.cave.webWalls) {
      const dz = (w.midZ - this.z) * this.dir;
      if (dz > -2.5 && dz < 34 && dz < nearestDz) {
        nearestDz = dz;
        nearestWall = w;
      }
    }
    const refZ = nearestWall ? nearestWall.midZ : (this.z + this.dir * 16);
    const cx = sampleCaveCenterX(refZ);
    const offsets = [-13.0, -9.5, -6.0, -2.5, 0, 2.5, 6.0, 9.5, 13.0];
    let bestX = cx;
    let bestScore = -1e9;

    for (const off of offsets) {
      const candX = cx + off;
      let score = -Math.abs(candX - this.x) * 0.14 - Math.abs(off) * 0.05;
      for (const w of this.cave.webWalls) {
        const dz = (w.midZ - this.z) * this.dir;
        if (dz > -3.0 && dz < 30.0) {
          const { dist } = distToSegXZ(candX, w.midZ, w.x0, w.z0, w.x1, w.z1);
          const weight = w === nearestWall ? 48.0 : 18.0;
          if (dist < 4.5) score -= (5.0 - dist) * weight;
        }
      }
      if (score > bestScore) { bestScore = score; bestX = candX; }
    }
    return bestX;
  }

  update(dt, eggSystem, tarantulaAI) {
    this.furBlindTimer = Math.max(0, this.furBlindTimer - dt);
    this.webSlowTimer = Math.max(0, this.webSlowTimer - dt);
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Slow down slightly if tiny spiderlings are swarming the tires or driving through sticky webs!
    const swarmDrag = Math.min(0.45, eggSystem.stats.spiderlingsOnCar * 0.05);
    const webDrag = this.webSlowTimer > 0 ? 0.35 : 0;
    const speedFactor = 1.0 - Math.min(0.62, swarmDrag + webDrag);

    let boostNow = false;
    if (this.manualMode) {
      boostNow = this.input.boost;
      const thrust = this.input.throttle * (boostNow ? 42.0 : 28.0) * speedFactor;
      const coughSteer = this.furBlindTimer > 0 ? Math.sin(performance.now() * 0.02) * 0.35 : 0;
      this.heading -= (this.input.steer + coughSteer) * 2.2 * dt;
      this.vx += Math.sin(this.heading) * thrust * dt;
      this.vz += Math.cos(this.heading) * thrust * dt;
      this.dir = Math.cos(this.heading) >= 0 ? 1 : -1;
      const drag = Math.exp(-dt * 1.9);
      this.vx *= drag;
      this.vz *= drag;
    } else {
      if (this.dir > 0 && this.z > 96) this.dir = -1;
      else if (this.dir < 0 && this.z < -96) this.dir = 1;

      const targetX = this._pickMazeGapX();
      this.laneTargetX = THREE.MathUtils.lerp(this.laneTargetX, targetX, Math.min(1, dt * 6.5));
      boostNow = eggSystem.stats.spiderlingsOnCar >= 4 || this.webSlowTimer > 0;

      const cruiseSpd = (boostNow ? 26.0 : 20.5) * speedFactor;
      const steerAx = (this.laneTargetX - this.x) * 6.8 - this.vx * 2.1;
      this.vx += steerAx * dt;
      this.vz += (this.dir * cruiseSpd - this.vz) * 3.0 * dt;

      const desiredH = Math.atan2(this.vx, this.vz);
      let diff = desiredH - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 6.5);
    }

    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Keep inside rocky cave walls
    const cx = sampleCaveCenterX(this.z);
    const maxOff = CAVE_CONFIG.roadHalfW - 1.5;
    if (this.x > cx + maxOff) { this.x = cx + maxOff; this.vx = -Math.abs(this.vx) * 0.35; }
    else if (this.x < cx - maxOff) { this.x = cx - maxOff; this.vx = Math.abs(this.vx) * 0.35; }
    this.z = THREE.MathUtils.clamp(this.z, -104, 104);

    // 1. Thick Cobweb Maze Walls deflect/slow cars softly like dense elastic silk!
    for (const w of this.cave.webWalls) {
      const { dist, nx, nz } = distToSegXZ(this.x, this.z, w.x0, w.z0, w.x1, w.z1);
      if (dist < 2.2) {
        const px = (this.x - nx) / Math.max(0.05, dist);
        const pz = (this.z - nz) / Math.max(0.05, dist);
        this.x = nx + px * 2.25;
        this.z = nz + pz * 2.25;
        this.vx = px * 6.5;
        this.vz *= 0.55;
        this.webSlowTimer = 0.7;
        this.cave.emitBurst(this.x, this.y + 1.1, this.z, 0xe4edf8, 8, 6, 0.35, 3);
      }
    }

    // 2. Thin Hanging Cobweb Curtains — TEAR OPEN dramatically in headlights when driven through!
    for (const c of this.cave.webCurtains) {
      if (c.torn) continue;
      const { dist } = distToSegXZ(this.x, this.z, c.x0, c.z0, c.x1, c.z1);
      if (dist < 2.1) {
        c.torn = true;
        c.tornTimer = 14.0;
        c.grp.visible = false;
        this.stats.websTorn++;
        if (!boostNow) this.webSlowTimer = 0.85;
        this.cave.emitBurst(this.x, this.y + 2.0, this.z, 0xe8f0fa, 22, 11, 0.55, 2.5);
      }
    }

    // 3. Silk Vibration Tripwires — twang & immediately alert the Giant Tarantula!
    for (const tw of this.cave.tripwires) {
      if (tw.cooldown <= 0 && Math.abs(this.z - tw.z) < 1.8) {
        tw.cooldown = 5.0;
        tw.pulse = 1.0;
        this.stats.tripwiresTripped++;
        if (tarantulaAI) tarantulaAI.onTripwireTriggered(this.x, this.z);
      }
    }

    // Check driving right underneath the Giant Tarantula's arched furry legs during a floor straddle!
    if (tarantulaAI && tarantulaAI.surface === 'FLOOR' && this.hitCooldown <= 0) {
      const dT = Math.hypot(this.x - tarantulaAI.pos.x, this.z - tarantulaAI.pos.z);
      if (dT < 4.5) {
        this.hitCooldown = 2.6;
        this.stats.passedUnderTarantula++;
      }
    }

    this.y = sampleCaveFloorY(this.x, this.z);
    const spd = Math.hypot(this.vx, this.vz);
    this.stats.speedKmh = Math.round(spd * 3.6);

    this.root.position.set(this.x, this.y + 0.05, this.z);
    this.root.rotation.set(0, this.heading, 0);
    for (const w of this.wheels) w.rotation.x += dt * spd * 1.65;

    return boostNow;
  }
}

/**
 * GIANT PROCEDURAL FURRY CAVE TARANTULA AI
 * - Sprints across the cave CEILING, SIDE WALLS, and FLOOR (`360°` surface alignment!)
 * - Ceiling Drop-Ambush (pebble telegraph -> drops onto cave road straddling passage so players boost under its legs!)
 * - Urticating Hair Cloud Barrage (rears up & kicks furry abdomen!)
 * - Egg-Hatch Stomp (ruptures floor egg sacs to spawn tiny spiderling swarms!)
 */
export class TarantulaCaveAI {
  constructor(rig, cave, eggs, car) {
    this.rig = rig;
    this.cave = cave;
    this.eggs = eggs;
    this.car = car;

    this.surface = 'CEILING'; // 'FLOOR' | 'LEFT_WALL' | 'RIGHT_WALL' | 'CEILING'
    this.phase = 'CEILING_STALK';
    this.phaseTimer = 0;

    this.pos = new THREE.Vector3(sampleCaveCenterX(-40), CAVE_CONFIG.ceilingY - 1.5, -40);
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.smoothUp = new THREE.Vector3(0, -1, 0); // Starts upside-down on the dark cave ceiling!

    // Glowing ceiling drop-ambush dust/pebble telegraph ring on the cave floor!
    const ringGeo = new THREE.RingGeometry(4.2, 5.2, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.dropWarnMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xff9b26, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    this.dropWarnMesh.visible = false;
    this.cave.scene.add(this.dropWarnMesh);

    this.dropTarget = new THREE.Vector3();
    this.stats = {
      ambushDrops: 0,
      furCloudsKicked: 0,
      surfaceLabel: 'CEILING',
      lastEvent: 'GIANT TARANTULA STALKING CEILING ABOVE COBWEB MAZE...',
    };
  }

  onTripwireTriggered(tx, tz) {
    if (this.phase === 'CEILING_STALK' && this.phaseTimer > 1.8) {
      this.dropTarget.set(tx, sampleCaveFloorY(tx, tz), tz + this.car.dir * 18);
      this.phase = 'DROP_TELEGRAPH';
      this.phaseTimer = 0;
      this.stats.lastEvent = 'SILK TRIPWIRE VIBRATED! TARANTULA LOCKING ON FROM CEILING!';
    }
  }

  triggerCeilingDropAmbush() {
    const tz = THREE.MathUtils.clamp(this.car.z + this.car.dir * 20, -86, 86);
    const tx = sampleCaveCenterX(tz);
    this.dropTarget.set(tx, sampleCaveFloorY(tx, tz), tz);
    this.surface = 'CEILING';
    this.pos.set(tx, CAVE_CONFIG.ceilingY - 1.6, tz);
    this.phase = 'DROP_TELEGRAPH';
    this.phaseTimer = 0;
    this.stats.lastEvent = 'CEILING DROP AMBUSH! WATCH FALLING DUST — DRIVE UNDER ITS LEGS!';
  }

  triggerUrticatingFurBarrage() {
    const tz = THREE.MathUtils.clamp(this.car.z + this.car.dir * 18, -86, 86);
    const tx = sampleCaveCenterX(tz);
    this.surface = 'FLOOR';
    this.pos.set(tx, sampleCaveFloorY(tx, tz), tz);
    this.phase = 'URTICATING_FUR_KICK';
    this.phaseTimer = 0;
    this._furKickedThisPhase = false;
    this.stats.lastEvent = 'TARANTULA REARING UP — KICKING URTICATING FUR CLOUD!';
  }

  cycleSurface() {
    const order = ['CEILING', 'RIGHT_WALL', 'FLOOR', 'LEFT_WALL'];
    this.surface = order[(order.indexOf(this.surface) + 1) % order.length];
    this.phase = 'CEILING_STALK';
    this.phaseTimer = 0;
    this.stats.lastEvent = `TARANTULA CRAWLING ON CAVE ${this.surface.replace('_', ' ')}!`;
  }

  _getSurfacePointAndNormal(surface, z) {
    const cx = sampleCaveCenterX(z);
    if (surface === 'CEILING') {
      return {
        pt: new THREE.Vector3(cx, CAVE_CONFIG.ceilingY - 1.5, z),
        up: new THREE.Vector3(0, -1, 0),
      };
    } else if (surface === 'RIGHT_WALL') {
      return {
        pt: new THREE.Vector3(cx + CAVE_CONFIG.radiusX - 3.6, 8.5, z),
        up: new THREE.Vector3(-0.92, -0.35, 0).normalize(),
      };
    } else if (surface === 'LEFT_WALL') {
      return {
        pt: new THREE.Vector3(cx - CAVE_CONFIG.radiusX + 3.6, 8.5, z),
        up: new THREE.Vector3(0.92, -0.35, 0).normalize(),
      };
    }
    return {
      pt: new THREE.Vector3(cx, sampleCaveFloorY(cx, z), z),
      up: new THREE.Vector3(0, 1, 0),
    };
  }

  update(dt) {
    this.phaseTimer += dt;
    let rearUpTarget = 0;
    let kickFurTarget = 0;
    let fangFlareTarget = 0;
    let targetUp = new THREE.Vector3(0, 1, 0);
    let moveSpeed = 0;

    if (this.phase === 'CEILING_STALK') {
      this.dropWarnMesh.visible = false;
      const targetZ = THREE.MathUtils.clamp(this.car.z + this.car.dir * 22, -92, 92);
      const { pt, up } = this._getSurfacePointAndNormal(this.surface, targetZ);
      targetUp.copy(up);

      const delta = new THREE.Vector3().subVectors(pt, this.pos);
      const d = delta.length();
      if (d > 0.4) {
        const spd = Math.min(26.0, d * 2.6);
        delta.divideScalar(d);
        this.pos.addScaledVector(delta, spd * dt);
        moveSpeed = spd;
        this.heading = Math.atan2(this.car.x - this.pos.x, this.car.z - this.pos.z);
      }

      if (this.phaseTimer >= 5.2) {
        // Alternate dramatically between Ceiling Drop-Ambush & Wall/Ceiling sprints!
        this.triggerCeilingDropAmbush();
      }
    } else if (this.phase === 'DROP_TELEGRAPH') {
      this.surface = 'CEILING';
      targetUp.set(0, -1, 0);
      fangFlareTarget = 0.9;
      this.pos.x = THREE.MathUtils.lerp(this.pos.x, this.dropTarget.x, Math.min(1, dt * 6));
      this.pos.z = THREE.MathUtils.lerp(this.pos.z, this.dropTarget.z, Math.min(1, dt * 6));
      this.pos.y = CAVE_CONFIG.ceilingY - 1.5;

      // Show glowing warning dust circle on cave floor + shower falling pebbles!
      this.dropWarnMesh.visible = true;
      this.dropWarnMesh.position.set(this.dropTarget.x, this.dropTarget.y + 0.16, this.dropTarget.z);
      const s = 1.25 - Math.min(1, this.phaseTimer / 1.15) * 0.45;
      this.dropWarnMesh.scale.setScalar(s);
      if (Math.random() < 0.35) {
        this.cave.emitBurst(this.pos.x, this.pos.y - 1.5, this.pos.z, 0xa89b8d, 2, 4, 0.32, 16);
      }

      if (this.phaseTimer >= 1.15) {
        this.phase = 'DROPPING';
        this.phaseTimer = 0;
        this.vel.set(0, -6, 0);
        this.stats.ambushDrops++;
      }
    } else if (this.phase === 'DROPPING') {
      targetUp.set(0, 1, 0);
      fangFlareTarget = 1.0;
      this.vel.y -= 36.0 * dt;
      this.pos.y += this.vel.y * dt;
      const gY = sampleCaveFloorY(this.pos.x, this.pos.z);
      if (this.pos.y <= gY) {
        this.pos.y = gY;
        this.surface = 'FLOOR';
        this.dropWarnMesh.visible = false;
        this.cave.emitBurst(this.pos.x, gY + 0.6, this.pos.z, 0xc9b8a3, 28, 14, 0.72, 14);
        // Stomp shockwave hatches nearby spider egg sacs!
        const hatched = this.eggs.hatchEggsNear(this.pos.x, this.pos.z, 30);
        this.phase = 'FLOOR_STRADDLE';
        this.phaseTimer = 0;
        this.stats.lastEvent = hatched > 0
          ? `TARANTULA SLAMMED ROAD! ${hatched} EGG SACS HATCHING — BOOST UNDER ITS LEGS!`
          : 'TARANTULA STRADDLING CAVE ROAD — BOOST UNDER ITS ARCHED FURRY LEGS!';
      }
    } else if (this.phase === 'FLOOR_STRADDLE') {
      this.surface = 'FLOOR';
      targetUp.set(0, 1, 0);
      fangFlareTarget = 0.7;
      this.heading = Math.atan2(this.car.x - this.pos.x, this.car.z - this.pos.z);
      if (this.phaseTimer >= 2.2) {
        this.phase = 'URTICATING_FUR_KICK';
        this.phaseTimer = 0;
        this._furKickedThisPhase = false;
        this.stats.lastEvent = 'TARANTULA REARING UP — LAUNCHING URTICATING FUR CLOUD!';
      }
    } else if (this.phase === 'URTICATING_FUR_KICK') {
      this.surface = 'FLOOR';
      targetUp.set(0, 1, 0);
      rearUpTarget = 1.0;
      kickFurTarget = 1.0;
      fangFlareTarget = 1.0;
      this.heading = Math.atan2(this.car.x - this.pos.x, this.car.z - this.pos.z);

      if (!this._furKickedThisPhase && this.phaseTimer >= 0.35) {
        this._furKickedThisPhase = true;
        const dx = this.car.x - this.pos.x;
        const dz = this.car.z - this.pos.z;
        const l = Math.max(1, Math.hypot(dx, dz));
        this.cave.emitUrticatingFurCloud(this.pos.x, this.pos.y + 3.4, this.pos.z, dx / l, dz / l);
        this.stats.furCloudsKicked++;
        if (l < 24) this.car.furBlindTimer = 1.8;
      }

      if (this.phaseTimer >= 2.3) {
        // Scramble back up onto a side wall or the dark cave ceiling!
        this.surface = Math.random() < 0.55 ? 'CEILING' : (Math.random() < 0.5 ? 'LEFT_WALL' : 'RIGHT_WALL');
        this.phase = 'CEILING_STALK';
        this.phaseTimer = 0;
        this.stats.lastEvent = `TARANTULA SCRAMBLING BACK UP TO CAVE ${this.surface.replace('_', ' ')}!`;
      }
    }

    // Smoothly align Tarantula's local +Y up-axis to the cave floor, side wall, or upside-down ceiling!
    this.smoothUp.lerp(targetUp, Math.min(1, dt * 6.5)).normalize();
    const fwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    // Project forward cleanly onto surface tangent plane
    fwd.addScaledVector(this.smoothUp, -fwd.dot(this.smoothUp));
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(this.smoothUp, fwd).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, this.smoothUp, fwd);

    this.rig.root.position.copy(this.pos);
    this.rig.root.quaternion.setFromRotationMatrix(basis);

    this.rig.updateRig(dt, {
      moveSpeed,
      rearUpTarget,
      kickFurTarget,
      fangFlareTarget,
    });

    this.stats.surfaceLabel = this.surface.replace('_', ' ');
  }
}
