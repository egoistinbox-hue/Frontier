import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { SPINE_SEGMENTS, SPINE_TOTAL_LENGTH } from './DragonModelAndRig.js';
import { BRIDGE_DECK_Y } from './OceanAndBridgeWorld.js';

const SEG_STEP = SPINE_TOTAL_LENGTH / (SPINE_SEGMENTS - 1);

export class DragonBehaviorAI {
  constructor(world) {
    this.world = world;

    // Mode: 'underwater' (default 1st priority), 'sky_fire', 'amphibious'
    this.mode = 'underwater';
    this.phase = 'UNDERWATER_GLIDE';
    this.phaseTimer = 0;
    this.totalTime = 0;

    // Core flight / swim kinematics
    this.headPos = new THREE.Vector3(0, -13.5, -28);
    this.headVel = new THREE.Vector3(0, 0, 14);
    this.headForward = new THREE.Vector3(0, 0, 1);
    this.headUp = new THREE.Vector3(0, 1, 0);
    this.speed = 14.5;
    this.bankAngle = 0;

    // Realm & animation outputs
    this.realmBlend = 0.0; // 0 underwater, 1 sky fire-dragon
    this.wingDeploy = 0.14;
    this.wingBeatSpeed = 0.65;
    this.wingGlide = 0.5;
    this.jawOpen = 0.06;
    this.fireIntensity = 0.0;
    this.fireTargetDir = new THREE.Vector3(0, -0.35, 1).normalize();
    this.manualFireTimer = 0;

    // Target vehicle for aerial fire runs
    this.targetVehicle = null;
    this.strafePassesCompleted = 0;
    this.fireSecondsTotal = 0;
    this.underwaterTimeTotal = 0;
    this.skyTimeTotal = 0;
    this.wasBelowSurface = true;

    // Scratch vectors
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._desiredDir = new THREE.Vector3(0, 0, 1);
    this._swimPhase = 0;

    // Serpentine trail history (dense points behind head) & resampled 44 spine points
    this.trail = [];
    this.spinePoints = Array.from({ length: SPINE_SEGMENTS }, () => new THREE.Vector3());
    this._seedInitialTrail();
  }

  _seedInitialTrail() {
    this.trail.length = 0;
    // Populate 90 trail samples trailing cleanly behind starting head position
    for (let i = 0; i < 90; i++) {
      const dist = i * 0.52;
      const p = new THREE.Vector3(
        this.headPos.x + Math.sin(dist * 0.22) * 1.4,
        this.headPos.y + Math.cos(dist * 0.16) * 0.45,
        this.headPos.z - dist
      );
      this.trail.push(p);
    }
    this._resampleSpine(0);
  }

  setMode(newMode, instant = false) {
    if (newMode !== 'underwater' && newMode !== 'sky_fire' && newMode !== 'amphibious') return;
    this.mode = newMode;
    this.phaseTimer = 0;

    if (newMode === 'underwater') {
      if (instant || this.headPos.y > 4) {
        this.phase = 'OCEAN_PLUNGE';
        if (instant) {
          this.headPos.set(0, -13.5, -24);
          this.headForward.set(0, 0, 1);
          this.realmBlend = 0;
          this.wingDeploy = 0.14;
          this.phase = 'UNDERWATER_GLIDE';
          this._seedInitialTrail();
        }
      } else {
        this.phase = 'UNDERWATER_GLIDE';
      }
    } else if (newMode === 'sky_fire') {
      this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      if (instant) {
        this.headPos.set(-14, 30, -52);
        this.headForward.set(0.2, -0.1, 0.97).normalize();
        this.realmBlend = 1.0;
        this.wingDeploy = 1.0;
        this.phase = 'TARGET_DIVE_SWOOP';
        this._seedInitialTrail();
      } else if (this.headPos.y < 1.5) {
        this.phase = 'OCEAN_BREACH';
      } else {
        this.phase = 'TARGET_DIVE_SWOOP';
      }
    } else if (newMode === 'amphibious') {
      if (this.headPos.y < 1.0) {
        this.phase = 'UNDERWATER_GLIDE';
      } else {
        this.phase = 'TARGET_DIVE_SWOOP';
        this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      }
    }
  }

  triggerFireBreathNow() {
    this.manualFireTimer = 3.2;
    if (this.headPos.y < 3.0) {
      // Launch dramatically out of the ocean to attack the bridge!
      this.mode = 'sky_fire';
      this.phase = 'OCEAN_BREACH';
      this.phaseTimer = 0;
      this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
    } else {
      this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      this.phase = 'FIRE_STRAFE_RUN';
      this.phaseTimer = 0;
    }
  }

  update(dt) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.totalTime += clampedDt;
    this.phaseTimer += clampedDt;
    if (this.manualFireTimer > 0) this.manualFireTimer = Math.max(0, this.manualFireTimer - clampedDt);

    // Track ocean surface crossings -> trigger dramatic splash bursts!
    const nowBelow = this.headPos.y < 0.0;
    if (nowBelow !== this.wasBelowSurface) {
      this.world.triggerOceanSplash(this.headPos.x, this.headPos.z, nowBelow ? 1.15 : 1.35);
      this.wasBelowSurface = nowBelow;
    }

    if (nowBelow) this.underwaterTimeTotal += clampedDt;
    else this.skyTimeTotal += clampedDt;

    // Default outputs before phase overrides
    let targetSpeed = 16.0;
    let turnRate = 2.4;
    let targetRealm = nowBelow ? 0.0 : 1.0;
    let targetWingDeploy = nowBelow ? 0.14 : 1.0;
    let targetWingBeat = nowBelow ? 0.55 : 1.15;
    let targetWingGlide = nowBelow ? 0.72 : 0.15;
    let targetJaw = 0.08;
    let targetFire = 0.0;

    // Select waypoint & dragon phase behavior
    const wp = this._v1;

    if (this.phase === 'UNDERWATER_GLIDE') {
      // Majestic serpentine 3D figure-8 canyon weaving through coral arches!
      const t = this.totalTime * 0.24;
      const wx = Math.sin(t) * 24.0 + Math.sin(t * 2.3) * 7.5;
      const wz = Math.sin(t * 0.5) * 62.0 + Math.cos(t * 1.1) * 16.0;
      const wy = -13.5 + Math.sin(t * 1.7) * 6.2 + Math.cos(t * 0.9) * 2.0;
      wp.set(wx, THREE.MathUtils.clamp(wy, -23.5, -5.2), wz);

      this._desiredDir.subVectors(wp, this.headPos).normalize();
      targetSpeed = 15.5 + Math.sin(this.totalTime * 0.8) * 2.5;
      turnRate = 2.2;
      targetRealm = 0.0;
      targetWingDeploy = 0.14;
      targetWingBeat = 0.5;
      targetWingGlide = 0.78;
      targetJaw = 0.07 + 0.05 * Math.sin(this.totalTime * 1.8);

      // In amphibious mode, after ~7.5s underwater -> BREACH SKYWARD!
      if (this.mode === 'amphibious' && this.phaseTimer > 7.5) {
        this.phase = 'OCEAN_BREACH';
        this.phaseTimer = 0;
        this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      }
    } else if (this.phase === 'OCEAN_BREACH') {
      // Surge steeply up through y = 0 in a massive splash and unfold 24m wings!
      wp.set(
        THREE.MathUtils.clamp(this.headPos.x * 0.5, -18, 18),
        34.0,
        THREE.MathUtils.clamp(this.headPos.z + 24, -75, 75)
      );
      this._desiredDir.subVectors(wp, this.headPos).normalize();
      targetSpeed = 28.5;
      turnRate = 3.2;
      targetRealm = this.headPos.y > -2.0 ? 1.0 : 0.35;
      targetWingDeploy = this.headPos.y > 1.5 ? 1.0 : 0.22;
      targetWingBeat = 1.65; // powerful upward launch beats!
      targetWingGlide = 0.0;
      targetJaw = this.headPos.y > 3.0 ? 0.65 : 0.12; // triumphant skyward roar!

      if (this.headPos.y > 24.0 || this.phaseTimer > 3.4) {
        this.phase = 'TARGET_DIVE_SWOOP';
        this.phaseTimer = 0;
        this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      }
    } else if (this.phase === 'SKY_PATROL_BANK') {
      // Majestic circling dragon flight scanning bridge vehicles below
      const a = this.totalTime * 0.42;
      wp.set(Math.cos(a) * 44, 34 + Math.sin(a * 1.6) * 7.0, Math.sin(a) * 68);
      this._desiredDir.subVectors(wp, this.headPos).normalize();
      targetSpeed = 26.5;
      turnRate = 2.0;
      targetRealm = 1.0;
      targetWingDeploy = 1.0;
      targetWingBeat = 1.05;
      targetWingGlide = 0.48;
      targetJaw = 0.14;

      if (this.phaseTimer > 2.8) {
        this.targetVehicle = this.world.pickBridgeTargetVehicle(this.strafePassesCompleted % 2 === 0);
        this.phase = 'TARGET_DIVE_SWOOP';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'TARGET_DIVE_SWOOP') {
      // Dive swiftly into strafing alignment behind & above the moving target vehicle!
      if (!this.targetVehicle) this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      const tv = this.targetVehicle;
      // Aim for an entry gate 18m behind the vehicle & 11m above deck
      const gateZ = THREE.MathUtils.clamp(tv.z - tv.dirZ * 18, -130, 130);
      wp.set(tv.x * 0.85, BRIDGE_DECK_Y + 10.5, gateZ);

      this._desiredDir.subVectors(wp, this.headPos);
      const distToGate = this._desiredDir.length();
      this._desiredDir.normalize();

      targetSpeed = 33.5;
      turnRate = 3.6;
      targetRealm = 1.0;
      targetWingDeploy = 0.88; // slight dive tuck!
      targetWingBeat = 1.25;
      targetWingGlide = 0.65;
      targetJaw = 0.35; // charging fire throat!
      targetFire = distToGate < 26 ? 0.35 : 0.0;

      // Aim mouth down towards vehicle
      this.fireTargetDir.set(tv.x - this.headPos.x, (BRIDGE_DECK_Y + 0.8) - this.headPos.y, tv.z - this.headPos.z).normalize();

      if (distToGate < 22.0 || this.phaseTimer > 2.8) {
        this.phase = 'FIRE_STRAFE_RUN';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'FIRE_STRAFE_RUN') {
      // Low roaring swoop straight along the coastal bridge, torching moving cars below!
      if (!this.targetVehicle) this.targetVehicle = this.world.pickBridgeTargetVehicle(true);
      const tv = this.targetVehicle;

      // Fly slightly ahead of & 9m above the target vehicle along its bridge lane
      const leadZ = THREE.MathUtils.clamp(tv.z + tv.dirZ * 26, -150, 150);
      wp.set(tv.x * 0.65, BRIDGE_DECK_Y + 9.2, leadZ);
      this._desiredDir.subVectors(wp, this.headPos).normalize();

      // Aim volumetric fire stream right onto the target vehicle & bridge deck just ahead of it!
      const aimX = tv.x + Math.sin(this.totalTime * 3.8) * 2.2;
      const aimZ = tv.z + tv.dirZ * 4.5;
      this.fireTargetDir.set(
        aimX - this.headPos.x,
        (BRIDGE_DECK_Y + 0.6) - this.headPos.y,
        aimZ - this.headPos.z
      ).normalize();

      targetSpeed = 30.0;
      turnRate = 3.2;
      targetRealm = 1.0;
      targetWingDeploy = 1.0;
      targetWingBeat = 1.38;
      targetWingGlide = 0.12;
      targetJaw = 1.0;
      targetFire = 1.0;
      this.fireSecondsTotal += clampedDt;

      if (this.phaseTimer > 3.2 && this.manualFireTimer <= 0) {
        this.strafePassesCompleted++;
        this.phase = 'CLIMB_ROAR_PULLOUT';
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'CLIMB_ROAR_PULLOUT') {
      // Pull up steeply out of the fire strafe with powerful wingbeats
      const side = (this.strafePassesCompleted % 2 === 0) ? 1 : -1;
      wp.set(side * 34, 44.0, THREE.MathUtils.clamp(this.headPos.z + (this.headForward.z >= 0 ? 35 : -35), -95, 95));
      this._desiredDir.subVectors(wp, this.headPos).normalize();

      targetSpeed = 27.5;
      turnRate = 2.6;
      targetRealm = 1.0;
      targetWingDeploy = 1.0;
      targetWingBeat = 1.55;
      targetWingGlide = 0.05;
      targetJaw = 0.42;
      targetFire = this.phaseTimer < 0.45 ? 0.4 : 0.0;

      if (this.phaseTimer > 2.4) {
        if (this.mode === 'amphibious' || this.mode === 'underwater') {
          this.phase = 'OCEAN_PLUNGE';
        } else {
          this.phase = 'SKY_PATROL_BANK';
        }
        this.phaseTimer = 0;
      }
    } else if (this.phase === 'OCEAN_PLUNGE') {
      // Fold wings sleek & dive back through the ocean surface into Fish-Dragon mode!
      wp.set(this.headPos.x > 0 ? 22 : -22, -16.0, 0);
      this._desiredDir.subVectors(wp, this.headPos).normalize();

      targetSpeed = 29.0;
      turnRate = 3.0;
      targetRealm = this.headPos.y > 0.0 ? 0.65 : 0.0;
      targetWingDeploy = 0.16; // fold wings tight for streamlined splashdown!
      targetWingBeat = 0.65;
      targetWingGlide = 0.85;
      targetJaw = 0.08;

      if (this.headPos.y < -10.5 || this.phaseTimer > 3.6) {
        this.phase = 'UNDERWATER_GLIDE';
        this.phaseTimer = 0;
      }
    }

    // Manual fire override in sky
    if (this.manualFireTimer > 0 && this.headPos.y > 4.0) {
      targetJaw = 1.0;
      targetFire = 1.0;
      this.fireSecondsTotal += clampedDt;
    }

    // Smooth steering of headForward toward _desiredDir
    const prevFwd = this._v2.copy(this.headForward);
    this.headForward.lerp(this._desiredDir, Math.min(1, clampedDt * turnRate)).normalize();
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, clampedDt * 3.0));

    // Compute natural roll/bank angle into turns!
    const crossY = prevFwd.z * this.headForward.x - prevFwd.x * this.headForward.z;
    const desiredBank = THREE.MathUtils.clamp(crossY / Math.max(clampedDt, 0.008) * 0.55, -0.78, 0.78);
    this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, desiredBank, Math.min(1, clampedDt * 4.5));

    // Subtle organic serpentine head sway (stronger swimming underwater!)
    this._swimPhase += clampedDt * (3.2 + this.speed * 0.14);
    const swayAmt = (1.0 - this.realmBlend * 0.65) * 0.14;
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = this._v3.crossVectors(this.headForward, worldUp);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();

    const moveDir = this._v2.copy(this.headForward)
      .addScaledVector(right, Math.sin(this._swimPhase) * swayAmt)
      .normalize();

    this.headVel.copy(moveDir).multiplyScalar(this.speed);
    this.headPos.addScaledVector(this.headVel, clampedDt);

    // Keep within safe vertical bounds (above seabed & below ceiling)
    if (this.headPos.y < -25.5) {
      this.headPos.y = -25.5;
      if (this.headForward.y < 0.1) this.headForward.y = 0.2;
      this.headForward.normalize();
    }
    if (this.headPos.y > 68) {
      this.headPos.y = 68;
      if (this.headForward.y > -0.1) this.headForward.y = -0.2;
      this.headForward.normalize();
    }

    // Compute banked headUp
    const baseUp = new THREE.Vector3().crossVectors(right, this.headForward).normalize();
    this.headUp.copy(baseUp).applyAxisAngle(this.headForward, this.bankAngle).normalize();

    // Smooth blend parameters
    this.realmBlend = THREE.MathUtils.lerp(this.realmBlend, targetRealm, Math.min(1, clampedDt * 2.8));
    this.wingDeploy = THREE.MathUtils.lerp(this.wingDeploy, targetWingDeploy, Math.min(1, clampedDt * 3.8));
    this.wingBeatSpeed = THREE.MathUtils.lerp(this.wingBeatSpeed, targetWingBeat, Math.min(1, clampedDt * 4.0));
    this.wingGlide = THREE.MathUtils.lerp(this.wingGlide, targetWingGlide, Math.min(1, clampedDt * 4.0));
    this.jawOpen = THREE.MathUtils.lerp(this.jawOpen, targetJaw, Math.min(1, clampedDt * 7.0));
    this.fireIntensity = THREE.MathUtils.lerp(this.fireIntensity, targetFire, Math.min(1, clampedDt * 8.0));

    // Push head position onto trail & resample the 44-segment serpentine spine with travelling swim wave!
    this._pushTrailPoint(this.headPos);
    this._resampleSpine(this._swimPhase);
  }

  _pushTrailPoint(pt) {
    if (this.trail.length === 0 || this.trail[0].distanceToSquared(pt) >= 0.12) {
      this.trail.unshift(pt.clone());
      if (this.trail.length > 260) this.trail.pop();
    } else {
      this.trail[0].copy(pt);
    }
  }

  _resampleSpine(swimPhase) {
    // Walk trail by exact arc length SEG_STEP per segment
    let tIdx = 0;
    let accum = 0;
    this.spinePoints[0].copy(this.headPos);

    for (let s = 1; s < SPINE_SEGMENTS; s++) {
      const targetDist = s * SEG_STEP;
      while (tIdx < this.trail.length - 2) {
        const segLen = this.trail[tIdx].distanceTo(this.trail[tIdx + 1]);
        if (accum + segLen >= targetDist) {
          const frac = (targetDist - accum) / Math.max(segLen, 1e-5);
          this.spinePoints[s].lerpVectors(this.trail[tIdx], this.trail[tIdx + 1], frac);
          break;
        }
        accum += segLen;
        tIdx++;
      }
      if (tIdx >= this.trail.length - 2) {
        // Extrapolate smoothly if trail short
        const last = this.trail[this.trail.length - 1];
        const prev = this.trail[Math.max(0, this.trail.length - 2)];
        const dir = this._v1.subVectors(last, prev);
        if (dir.lengthSq() < 1e-5) dir.copy(this.headForward).negate();
        else dir.normalize();
        this.spinePoints[s].copy(this.spinePoints[s - 1]).addScaledVector(dir, SEG_STEP);
      }
    }

    // Add graceful travelling lateral + subtle vertical serpentine fish-dragon wave along body (zero at neck, sweeping at tail!)
    const worldUp = new THREE.Vector3(0, 1, 0);
    const waveScale = THREE.MathUtils.lerp(1.45, 0.62, this.realmBlend); // lush wide S-waves underwater, tighter aerodynamic waves in flight
    for (let s = 1; s < SPINE_SEGMENTS; s++) {
      const u = s / (SPINE_SEGMENTS - 1);
      const fwd = this._v1.subVectors(this.spinePoints[s - 1], this.spinePoints[s]);
      if (fwd.lengthSq() < 1e-5) continue;
      fwd.normalize();
      const side = this._v2.crossVectors(fwd, worldUp);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      else side.normalize();

      const env = Math.pow(u, 1.35) * waveScale;
      const latWave = Math.sin(swimPhase - u * 8.6) * env;
      const vertWave = Math.cos(swimPhase * 0.72 - u * 6.4) * env * 0.28;
      this.spinePoints[s].addScaledVector(side, latWave);
      this.spinePoints[s].y += vertWave;
    }
  }

  getRigState(onFireHit) {
    return {
      spinePoints: this.spinePoints,
      headPos: this.headPos,
      headForward: this.headForward,
      headUp: this.headUp,
      speed: this.speed,
      realmBlend: this.realmBlend,
      wingDeploy: this.wingDeploy,
      wingBeatSpeed: this.wingBeatSpeed,
      wingGlide: this.wingGlide,
      jawOpen: this.jawOpen,
      fireIntensity: this.fireIntensity,
      fireTargetDir: this.fireTargetDir,
      onFireHit
    };
  }
}
