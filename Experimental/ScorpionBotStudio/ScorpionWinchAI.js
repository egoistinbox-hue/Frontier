// ScorpionWinchAI.js — 5-Phase Permanent TAIL Fish-Hook Winch -> Sideways Crab-Strafe Pull -> Front Pincer Grab & Snap!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export class ScorpionWinchAI {
  constructor(rig, car, arena) {
    this.rig = rig;
    this.car = car;
    this.arena = arena;

    this.x = 0;
    this.z = -6;
    this.vx = 0;
    this.vz = 0;
    this.heading = 0; // +Z faces the desert car!

    this.phase = 'STALK_AND_AIM';
    this.phaseTime = 0;
    this.strafeDir = 1;
    this.strafeSwitchTimer = 1.35;

    // Tail-launched barbed fish-hook & dynamic steel cable state
    this.hookActive = false;
    this.hookLatched = false;
    this.hookPos = new THREE.Vector3();
    this.cableLen = 28;
    this.cableTension = 0;

    // Telemetry metrics
    this.hooksLanded = 0;
    this.vehiclesSnapped = 0;
    this.strafeSwitches = 0;
    this.lastEventText = 'Locking Tail Fish-Hook Winch laser onto Frontier vehicle...';
    this._sparkCooldown = 0;
    this._dustCooldown = 0;
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
  }

  _setPhase(nextPhase, eventText) {
    this.phase = nextPhase;
    this.phaseTime = 0;
    if (eventText) this.lastEventText = eventText;
  }

  triggerFullSequence() {
    this.hookActive = false;
    this.hookLatched = false;
    this.x = 0;
    this.z = -8;
    this.vx = 0;
    this.vz = 0;
    this.heading = 0;
    this.car.resetCar((Math.random() - 0.5) * 8, 26);
    this._setPhase('STALK_AND_AIM', 'Aiming permanent Tail Fish-Hook Winch Launcher!');
  }

  fireTailHookNow() {
    if (this.car.state === 'SNAPPED' || this.car.state === 'GRABBED') {
      this.car.resetCar((Math.random() - 0.5) * 8, 26);
    }
    this.hookActive = true;
    this.hookLatched = false;
    this.rig.getTailWinchMuzzleWorldPos(this.hookPos);
    this.arena.emitSparks(this.hookPos.x, this.hookPos.y, this.hookPos.z, 18, 12);
    this._setPhase('LAUNCH_HOOK', 'BARBED TAIL FISH-HOOK FIRED! Locking onto vehicle bumper!');
  }

  triggerCrabStrafeYank() {
    if (this.car.state === 'SNAPPED' || this.car.state === 'GRABBED') {
      this.car.resetCar(this.x + 4, this.z + 24);
    }
    this.hookActive = true;
    this.hookLatched = true;
    this.car.state = 'HOOKED';
    this.cableLen = Math.max(16, Math.hypot(this.car.x - this.x, this.car.z - this.z));
    this.strafeDir = -this.strafeDir;
    this.strafeSwitchTimer = 1.35;
    this._setPhase('CRAB_STRAFE_REEL', 'TAIL WINCH PULL! Sidestepping left & right pulling hooked car!');
  }

  triggerInstantPincerSnap() {
    if (this.car.state === 'SNAPPED') {
      this.car.resetCar(this.x, this.z + 8);
    }
    this.hookActive = false;
    this.hookLatched = false;
    this.car.state = 'GRABBED';
    this.car.crushStrain = 0;
    this._setPhase('CRUSH_AND_SNAP', 'FRONT PINCERS LOCKED — Crushing & snapping vehicle in half!');
  }

  respawnVehicle() {
    this.hookActive = false;
    this.hookLatched = false;
    this.car.resetCar((Math.random() - 0.5) * 10, 26);
    this._setPhase('STALK_AND_AIM', 'Fresh Frontier vehicle deployed — aiming Tail Winch!');
  }

  update(dt) {
    this.phaseTime += dt;
    this._sparkCooldown = Math.max(0, this._sparkCooldown - dt);
    this._dustCooldown = Math.max(0, this._dustCooldown - dt);

    const dxToCar = this.car.x - this.x;
    const dzToCar = this.car.z - this.z;
    const distToCar = Math.hypot(dxToCar, dzToCar);
    if (this.car.state !== 'GRABBED' && this.car.state !== 'SNAPPED' && distToCar > 0.5) {
      const targetH = Math.atan2(dxToCar, dzToCar);
      let diff = targetH - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 4.6);
    }

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const leftX = Math.cos(this.heading);
    const leftZ = -Math.sin(this.heading);

    let desiredVx = 0;
    let desiredVz = 0;
    let pincerClampTarget = 0;
    let drumSpinSpeed = 0;
    let armReachTarget = 0;
    let tailAimPitchTarget = 0.08;
    let tailAimYawTarget = 0;
    let showLaser = false;

    if (this.phase === 'STALK_AND_AIM') {
      tailAimPitchTarget = 0.22;
      armReachTarget = 0.22;
      showLaser = true;

      const sideDir = Math.sin(this.phaseTime * 2.0) >= 0 ? 1 : -1;
      desiredVx = leftX * sideDir * 3.8 + (distToCar > 30 ? fwdX * 4.2 : 0);
      desiredVz = leftZ * sideDir * 3.8 + (distToCar > 30 ? fwdZ * 4.2 : 0);

      if (this.phaseTime >= 1.55) {
        this.hookActive = true;
        this.hookLatched = false;
        this.rig.getTailWinchMuzzleWorldPos(this.hookPos);
        this.arena.emitSparks(this.hookPos.x, this.hookPos.y, this.hookPos.z, 16, 10);
        this._setPhase('LAUNCH_HOOK', 'TAIL BARBED FISH-HOOK FIRED! Locking onto vehicle bumper!');
      }
    } else if (this.phase === 'LAUNCH_HOOK') {
      tailAimPitchTarget = 0.30;
      armReachTarget = 0.35;
      drumSpinSpeed = -20.0;

      const targetPos = this.car.getHookAnchorWorldPos(this._tmpB);
      const step = 76.0 * dt;
      const dHook = this.hookPos.distanceTo(targetPos);
      if (dHook <= step + 0.9) {
        this.hookPos.copy(targetPos);
        this.hookLatched = true;
        this.car.state = 'HOOKED';
        this.cableLen = Math.max(12.0, distToCar);
        this.hooksLanded++;
        this.strafeDir = (this.hooksLanded % 2 === 0) ? 1 : -1;
        this.strafeSwitchTimer = 1.35;
        this.arena.emitSparks(targetPos.x, targetPos.y, targetPos.z, 34, 16);
        this._setPhase('CRAB_STRAFE_REEL', 'TAIL HOOK LATCHED! Sidestepping LEFT & RIGHT while Tail Winch reels car in!');
      } else {
        this._tmpA.subVectors(targetPos, this.hookPos).normalize();
        this.hookPos.addScaledVector(this._tmpA, step);
      }
      this.cableTension = 0.35;
    } else if (this.phase === 'CRAB_STRAFE_REEL') {
      tailAimPitchTarget = 0.24 + this.cableTension * 0.14;
      tailAimYawTarget = -this.strafeDir * 0.14;
      armReachTarget = 0.55;
      drumSpinSpeed = 17.5;

      this.strafeSwitchTimer -= dt;
      if (this.strafeSwitchTimer <= 0 || Math.abs(this.x) > 22) {
        this.strafeDir = Math.abs(this.x) > 22 ? -Math.sign(this.x) : -this.strafeDir;
        this.strafeSwitchTimer = 1.30 + Math.random() * 0.45;
        this.strafeSwitches++;
        this.lastEventText = this.strafeDir > 0
          ? 'TAIL WINCH PULL: Stepping LEFT — yanking hooked car sideways across sand!'
          : 'TAIL WINCH PULL: Stepping RIGHT — whipping hooked car toward front pincers!';
      }

      const strafeSpeed = 10.6;
      desiredVx = leftX * this.strafeDir * strafeSpeed - fwdX * 1.2;
      desiredVz = leftZ * this.strafeDir * strafeSpeed - fwdZ * 1.2;

      this.cableLen = Math.max(7.2, this.cableLen - 5.2 * dt);

      this.car.getHookAnchorWorldPos(this.hookPos);
      const muzzlePos = this.rig.getTailWinchMuzzleWorldPos(this._tmpA);
      const toMuzzleX = muzzlePos.x - this.hookPos.x;
      const toMuzzleZ = muzzlePos.z - this.hookPos.z;
      const actualDist = Math.hypot(toMuzzleX, toMuzzleZ);

      if (actualDist > 0.1) {
        const stretch = Math.max(0, actualDist - this.cableLen);
        this.cableTension = THREE.MathUtils.clamp(0.45 + stretch * 0.25, 0, 1);
        const dirX = toMuzzleX / actualDist;
        const dirZ = toMuzzleZ / actualDist;
        const pullAccel = 26.0 + stretch * 22.0;
        const whipX = this.vx * 1.35;
        const whipZ = this.vz * 1.35;
        this.car.applyWinchPullForce(dirX * pullAccel + whipX, dirZ * pullAccel + whipZ, dt);
      }

      if (this._sparkCooldown <= 0) {
        this._sparkCooldown = 0.18;
        this.arena.emitSparks(this.hookPos.x, this.hookPos.y, this.hookPos.z, 4, 8);
      }

      if (distToCar <= 8.6 || this.phaseTime > 6.2) {
        this.hookActive = false;
        this.hookLatched = false;
        this._setPhase('CLOSE_PINCER_GRAB', 'VEHICLE REELED IN! Front Dual Crusher Pincers lunging to GRAB!');
      }
    } else if (this.phase === 'CLOSE_PINCER_GRAB') {
      tailAimPitchTarget = 0.18;
      armReachTarget = 0.90;
      pincerClampTarget = 0.25;

      if (distToCar > 5.4) {
        desiredVx = fwdX * 8.8;
        desiredVz = fwdZ * 8.8;
      }

      if (this.phaseTime >= 0.55 || distToCar <= 6.2) {
        this.car.state = 'GRABBED';
        this.car.crushStrain = 0;
        this.arena.emitSparks(this.car.x, 1.8, this.car.z, 26, 14);
        this._setPhase('CRUSH_AND_SNAP', 'FRONT PINCERS CLAMPED! Crushing vehicle chassis to breaking point...');
      }
    } else if (this.phase === 'CRUSH_AND_SNAP') {
      tailAimPitchTarget = 0.34;
      armReachTarget = 0.95;

      const crushFrac = THREE.MathUtils.clamp(this.phaseTime / 1.35, 0, 1);
      pincerClampTarget = 0.35 + crushFrac * 0.65;
      this.car.crushStrain = crushFrac;

      if (this._sparkCooldown <= 0 && crushFrac < 1.0) {
        this._sparkCooldown = 0.09;
        this.arena.emitSparks(this.car.x, this.car.y + 1.2, this.car.z, 8, 12);
      }

      if (this.phaseTime >= 1.38 && this.car.state === 'GRABBED') {
        this.car.snapInHalf(new THREE.Vector3(fwdX, 0, fwdZ));
        this.vehiclesSnapped++;
        this._setPhase('RESET_CELEBRATE', `SNAP!! Front pincers cracked car cleanly in half! (Snapped: ${this.vehiclesSnapped})`);
      }
    } else if (this.phase === 'RESET_CELEBRATE') {
      tailAimPitchTarget = Math.max(0, 0.30 - this.phaseTime * 0.12);
      pincerClampTarget = this.phaseTime < 0.55 ? 1.0 : 0.0;

      if (this.phaseTime >= 3.2) {
        const angle = (Math.random() - 0.5) * 0.8;
        this.car.resetCar(this.x + Math.sin(this.heading + angle) * 28, this.z + Math.cos(this.heading + angle) * 28);
        const r = Math.hypot(this.car.x, this.car.z);
        if (r > 36) {
          this.car.resetCar(0, 26);
          this.x = 0;
          this.z = -8;
          this.heading = 0;
        }
        this._setPhase('STALK_AND_AIM', 'Fresh Frontier vehicle detected — aiming Tail Fish-Hook Winch!');
      }
    }

    this.vx = THREE.MathUtils.lerp(this.vx, desiredVx, Math.min(1, dt * 7.0));
    this.vz = THREE.MathUtils.lerp(this.vz, desiredVz, Math.min(1, dt * 7.0));
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    const rScorp = Math.hypot(this.x, this.z);
    if (rScorp > 32) {
      const f = 32 / rScorp;
      this.x *= f;
      this.z *= f;
    }

    const localVx = this.vx * leftX + this.vz * leftZ;
    const localVz = this.vx * fwdX + this.vz * fwdZ;

    const moveSpeed = Math.hypot(this.vx, this.vz);
    if (moveSpeed > 3.5 && this._dustCooldown <= 0) {
      this._dustCooldown = 0.14;
      this.arena.emitDust(this.x, 0.1, this.z, 3, 1.35);
    }

    this.rig.root.position.set(this.x, 0, this.z);
    this.rig.root.rotation.set(0, this.heading, 0);
    this.rig.updateRig(dt, {
      localVx,
      localVz,
      pincerClampTarget,
      drumSpinSpeed,
      armReachTarget,
      tailAimPitchTarget,
      tailAimYawTarget,
    });

    this.car.update(dt, this.rig.root.position, this.rig.pincerGrabSocket);

    const laserTarget = showLaser ? this.car.getHookAnchorWorldPos(this._tmpB) : null;
    if (this.hookLatched) {
      this.car.getHookAnchorWorldPos(this.hookPos);
    }
    this.rig.updateCableAndHook(this.hookActive, this.hookPos, this.cableTension, showLaser, laserTarget);
  }
}
