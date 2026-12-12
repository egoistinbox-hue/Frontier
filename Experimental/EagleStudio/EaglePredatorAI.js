import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Autonomous & Commandable Mountain-Apex Predator AI for the Feathered Eagle Bot:
 *  - PERCH_WAIT: Sits proudly on top of the Mountain Peak watching the canyon highway below for prey!
 *  - PERCH_LAUNCH: Unfurls wings, kicks off the mountain summit, and dives smoothly toward prey!
 *  - HIGH_SOAR: Silky-smooth banked thermal turns with natural roll/rudder/wing-dip coordination!
 *  - STOOP_DIVE: Multi-phase peregrine/eagle dive (roll-in -> tucked arrowhead stoop -> wide flare pull-out!)
 *  - Attack 1: Claw Grab & Sheer Cliff-Wall Slam
 *  - Attack 2: Boulder Grab & Ballistic Rock-Drop Bombardment
 *  - RETURN_TO_PERCH -> PERCH_LANDING -> PERCH_WAIT: Graceful flare landing back onto the Mountain Peak!
 */
export class EaglePredatorAI {
  constructor(rig, world, vehicle, scene) {
    this.rig = rig;
    this.world = world;
    this.vehicle = vehicle;
    this.scene = scene;

    // Start SITTING ON TOP OF THE MOUNTAIN PEAK waiting for prey!
    this.perchOrigin = (world.mountainPerch || new THREE.Vector3(0, 35.55, 0)).clone();
    // Root position so perched talons stand squarely on the rocky summit crag
    this.perchRootPos = this.perchOrigin.clone().add(new THREE.Vector3(0, 1.55, 0));

    this.position = this.perchRootPos.clone();
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.yaw = 0.2;
    this.yawRate = 0.0;
    this.pitch = 0.0;
    this.bank = 0.0;
    this.perchScanYaw = 0.0;

    this.state = 'PERCH_WAIT';
    this.stateTimer = 0;
    this.autoAttackEnabled = true;
    this.soarAngle = 0.2;
    this.nextAutoAttack = 'CLAW_SLAM'; // Alternates CLAW_SLAM <-> ROCK_DROP
    this.pendingAttack = 'CLAW_SLAM';
    this.perchWaitDuration = 5.5;
    this.autoCooldown = 3.8;

    // Carry state
    this.carriedBoulder = null;
    this.targetCliff = null;
    this.targetBoulderInfo = null;
    this.rockDropRemaining = 0;

    this.stats = {
      cliffSlams: 0,
      rocksDropped: 0,
      rockHits: 0,
      perchLandings: 1,
      lastEvent: 'Perched atop Mountain Peak — Scanning Canyon for Prey...',
    };

    this._tmpVec = new THREE.Vector3();
    this._talonWorld = new THREE.Vector3();
    this._syncTransform();
  }

  getTalonWorldPos() {
    this.rig.root.updateMatrixWorld(true);
    this.rig.talonSocket.getWorldPosition(this._talonWorld);
    return this._talonWorld;
  }

  /** Launches cleanly off the Mountain Peak before executing `targetAttack`! */
  _launchFromPerch(targetAttack, label) {
    this.pendingAttack = targetAttack;
    this.state = 'PERCH_LAUNCH';
    this.stateTimer = 0;
    // Face straight toward the moving Expedition Truck before kicking off the peak!
    const toTruck = this.vehicle.group.position.clone().sub(this.position);
    this.yaw = Math.atan2(toTruck.x, toTruck.z);
    this.velocity.set(Math.sin(this.yaw) * 11.0, 2.5, Math.cos(this.yaw) * 11.0);
    this.stats.lastEvent = label || 'Launching off Mountain Peak!';
  }

  /** Trigger Attack 1: Claw Grab & Cliff-Wall Slam! */
  triggerClawSlam() {
    this._dropAnyCarriedBoulderSilently();
    if (this.vehicle.state === 'GRABBED') return;
    if (this.vehicle.state !== 'DRIVING') this.vehicle.repairFull();
    if (this.state === 'PERCH_WAIT') {
      this._launchFromPerch('CLAW_SLAM', 'Prey Spotted! Launching from Peak for Claw Grab!');
      return;
    }
    this.state = 'CLAW_APPROACH_DIVE';
    this.stateTimer = 0;
    this.stats.lastEvent = 'Aerodynamic Stoop Dive for Claw Grab!';
  }

  /** Trigger Attack 2: Boulder Grab & Rock-Drop Bombardment! */
  triggerRockDrop(count = 1) {
    this._releaseVehicleIfGrabbed();
    this._dropAnyCarriedBoulderSilently();
    this.rockDropRemaining = count;
    if (this.state === 'PERCH_WAIT') {
      this._launchFromPerch('ROCK_DROP', 'Launching from Peak to Fetch Canyon Boulder!');
      return;
    }
    this.targetBoulderInfo = this.world.getNearestAvailableBoulder(this.position);
    this.state = 'ROCK_FETCH_DIVE';
    this.stateTimer = 0;
    this.stats.lastEvent = 'Diving to Cliff Ledge for Boulder!';
  }

  /** Trigger a dramatic high-speed Canyon Stoop Dive Flyby (showcases dive tuck & smooth pull-out turn!) */
  triggerStoopDiveShowcase() {
    this._releaseVehicleIfGrabbed();
    this._dropAnyCarriedBoulderSilently();
    if (this.state === 'PERCH_WAIT') {
      this._launchFromPerch('STOOP_SHOWCASE', 'Launching into High-Speed Canyon Stoop Dive!');
      return;
    }
    this.state = 'STOOP_SHOWCASE';
    this.stateTimer = 0;
    this.stats.lastEvent = 'High-Speed Peregrine Stoop Dive!';
  }

  /** Command Eagle to fly back and sit on top of the Mountain Peak waiting for prey! */
  returnToMountainPerch() {
    this._releaseVehicleIfGrabbed();
    this._dropAnyCarriedBoulderSilently();
    if (this.state === 'PERCH_WAIT') return;
    this.state = 'RETURN_TO_PERCH';
    this.stateTimer = 0;
    this.stats.lastEvent = 'Returning to Mountain Peak Lookout...';
  }

  /** Return to smooth high-altitude thermal soaring */
  returnToHighSoar() {
    this._releaseVehicleIfGrabbed();
    this._dropAnyCarriedBoulderSilently();
    if (this.state === 'PERCH_WAIT') {
      this._launchFromPerch('HIGH_SOAR', 'Launching from Mountain Peak to Soar!');
      return;
    }
    this.state = 'HIGH_SOAR';
    this.stateTimer = 0;
    this.autoCooldown = 5.5;
    this.stats.lastEvent = 'High-Altitude Smooth Thermal Soaring';
  }

  _releaseVehicleIfGrabbed() {
    if (this.vehicle.state === 'GRABBED') {
      this.vehicle.onThrownAtCliff(this.velocity.clone().multiplyScalar(0.6), this.world.getNearestCliffWall(this.position));
    }
  }

  _dropAnyCarriedBoulderSilently() {
    if (this.carriedBoulder) {
      this.scene.remove(this.carriedBoulder.mesh);
      this.carriedBoulder.mesh.geometry.dispose();
      this.carriedBoulder = null;
    }
  }

  /**
   * Critically-damped smooth aerodynamic turning & velocity steering:
   *  - Eliminates jerky heading snaps by smoothing angular yawRate first
   *  - Drives realistic banking roll (`bank`) and rudder yawRate cleanly into every turn!
   */
  _steerSmoothFlight(targetPos, targetSpeed, maxTurnRadSec, accelRate, dt) {
    const toT = this._tmpVec.subVectors(targetPos, this.position);
    const dist = toT.length();
    if (dist < 0.001) return 0;

    // Desired horizontal heading & vertical climb/dive angle
    const horizDist = Math.hypot(toT.x, toT.z);
    const desiredYaw = horizDist > 0.35 ? Math.atan2(toT.x, toT.z) : this.yaw;
    const dYaw = angleDiff(desiredYaw, this.yaw);

    // Critically damped angular turn-rate -> silky smooth organic bird turns!
    const desiredYawRate = clamp(dYaw * 2.4, -maxTurnRadSec, maxTurnRadSec);
    this.yawRate = lerp(this.yawRate, desiredYawRate, 1 - Math.exp(-dt * 4.6));
    this.yaw += this.yawRate * dt;

    // Desired flight pitch (positive = nose down dive, negative = nose up climb)
    const desiredSlopePitch = clamp(-Math.atan2(toT.y, Math.max(1.8, horizDist)), -0.75, 0.92);
    this.pitch = lerp(this.pitch, desiredSlopePitch, 1 - Math.exp(-dt * 4.4));

    // Smooth aerodynamic roll banking cleanly INTO the turn!
    const targetBank = clamp(-this.yawRate * 0.56, -0.82, 0.82);
    this.bank = lerp(this.bank, targetBank, 1 - Math.exp(-dt * 4.2));

    // Construct forward velocity along smoothed aerodynamic heading & pitch, blended with target pull
    const curSpd = Math.max(8.0, this.velocity.length());
    const nextSpd = lerp(curSpd, targetSpeed, 1 - Math.exp(-dt * accelRate));
    const cosP = Math.cos(this.pitch);
    const fwdVel = new THREE.Vector3(
      Math.sin(this.yaw) * cosP * nextSpd,
      -Math.sin(this.pitch) * nextSpd,
      Math.cos(this.yaw) * cosP * nextSpd
    );
    // Gentle lateral correction when close to precision grab/landing target
    const directVel = toT.clone().divideScalar(dist).multiplyScalar(nextSpd);
    const directBlend = dist < 8.5 ? 0.38 : 0.14;
    this.velocity.lerp(fwdVel.lerp(directVel, directBlend), 1 - Math.exp(-dt * 7.5));

    this.position.addScaledVector(this.velocity, dt);
    if (this.position.y < 3.6) this.position.y = 3.6;

    return dist;
  }

  _syncTransform() {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.order = 'YXZ';
    this.rig.root.rotation.set(this.pitch, this.yaw, this.bank);
  }

  update(dt) {
    this.stateTimer += dt;

    let flapIntensity = 0.22;
    let diveTuck = 0.0;
    let flareBrake = 0.0;
    let perchFold = 0.0;
    let clawExtend = 0.0;
    let clawGrip = 0.0;
    let payloadHeavy = 0.0;

    // =========================================================================
    // STATE 0: PERCHED ON TOP OF THE MOUNTAIN PEAK WAITING FOR PREY!
    // =========================================================================
    if (this.state === 'PERCH_WAIT') {
      this.position.lerp(this.perchRootPos, 1 - Math.exp(-dt * 8.0));
      this.velocity.set(0, 0, 0);
      this.pitch = lerp(this.pitch, 0.0, 1 - Math.exp(-dt * 6.0));
      this.bank  = lerp(this.bank,  0.0, 1 - Math.exp(-dt * 6.0));
      this.yawRate = lerp(this.yawRate, 0.0, 1 - Math.exp(-dt * 6.0));

      // Track the moving Expedition Truck below with smooth alert predator gaze!
      const toTruck = this.vehicle.group.position.clone().sub(this.position);
      const trackYaw = Math.atan2(toTruck.x, toTruck.z);
      const dYaw = angleDiff(trackYaw, this.yaw);
      this.yaw += clamp(dYaw, -0.65 * dt, 0.65 * dt);
      // Subtle inquisitive side-to-side head/body sentry scan while perched
      this.perchScanYaw = Math.sin(this.stateTimer * 1.15) * 0.24 + clamp(dYaw * 0.45, -0.32, 0.32);

      perchFold = 1.0;
      flapIntensity = 0.0;
      clawExtend = 1.0;
      clawGrip = 0.85; // Talons firmly gripping rocky summit crag!

      if (this.autoAttackEnabled && this.vehicle.state === 'DRIVING' && this.stateTimer >= this.perchWaitDuration) {
        if (this.nextAutoAttack === 'CLAW_SLAM') {
          this.nextAutoAttack = 'ROCK_DROP';
          this._launchFromPerch('CLAW_SLAM', 'Prey Locked! Diving off Mountain Peak for Claw Grab!');
        } else {
          this.nextAutoAttack = 'CLAW_SLAM';
          this._launchFromPerch('ROCK_DROP', 'Prey Locked! Launching from Peak for Boulder Drop!');
        }
      }
    }

    // =========================================================================
    // STATE 1: LAUNCH OFF MOUNTAIN PEAK (Unfurl 10m Wings + Powerful Kick-Off!)
    // =========================================================================
    else if (this.state === 'PERCH_LAUNCH') {
      const launchTarget = this.position.clone().add(
        new THREE.Vector3(Math.sin(this.yaw) * 26, -2.5, Math.cos(this.yaw) * 26)
      );
      this._steerSmoothFlight(launchTarget, 22.0, 1.8, 3.2, dt);

      perchFold = Math.max(0.0, 1.0 - this.stateTimer * 2.2);
      flapIntensity = 1.25;
      clawExtend = Math.max(0.0, 1.0 - this.stateTimer * 1.6);

      if (this.stateTimer > 0.95) {
        if (this.pendingAttack === 'CLAW_SLAM') {
          this.state = 'CLAW_APPROACH_DIVE';
          this.stateTimer = 0;
          this.stats.lastEvent = 'Steep Aerodynamic Stoop Dive on Truck!';
        } else if (this.pendingAttack === 'ROCK_DROP') {
          this.targetBoulderInfo = this.world.getNearestAvailableBoulder(this.position);
          this.state = 'ROCK_FETCH_DIVE';
          this.stateTimer = 0;
          this.stats.lastEvent = 'Diving to Cliff Ledge for Boulder!';
        } else if (this.pendingAttack === 'STOOP_SHOWCASE') {
          this.state = 'STOOP_SHOWCASE';
          this.stateTimer = 0;
          this.stats.lastEvent = 'High-Speed Peregrine Stoop Dive!';
        } else {
          this.soarAngle = Math.atan2(this.position.z, this.position.x);
          this.state = 'HIGH_SOAR';
          this.stateTimer = 0;
          this.autoCooldown = 5.0;
          this.stats.lastEvent = 'High-Altitude Smooth Thermal Soaring';
        }
      }
    }

    // =========================================================================
    // STATE 2: HIGH-ALTITUDE THERMAL SOARING (Silky-Smooth Banked Turns!)
    // =========================================================================
    else if (this.state === 'HIGH_SOAR') {
      this.soarAngle = (this.soarAngle + dt * 0.32) % (Math.PI * 2);
      const soarR = 41 + Math.sin(this.soarAngle * 2.0) * 6.0;
      const soarY = 30.0 + Math.sin(this.soarAngle * 1.5) * 3.8;
      const target = new THREE.Vector3(Math.cos(this.soarAngle) * soarR, soarY, Math.sin(this.soarAngle) * soarR);
      this._steerSmoothFlight(target, 19.5, 1.45, 2.2, dt);

      flapIntensity = 0.14 + 0.24 * Math.max(0, Math.sin(this.stateTimer * 0.78));

      if (this.autoAttackEnabled && this.vehicle.state === 'DRIVING') {
        this.autoCooldown -= dt;
        if (this.autoCooldown <= 0) {
          if (this.nextAutoAttack === 'CLAW_SLAM') {
            this.nextAutoAttack = 'ROCK_DROP';
            this.triggerClawSlam();
          } else {
            this.nextAutoAttack = 'CLAW_SLAM';
            this.triggerRockDrop(1);
          }
        }
      }
    }

    // =========================================================================
    // STATE 3: STOOP DIVE SHOWCASE (Steep Teardrop Dive -> Low Canyon Swoop -> Smooth Pull-Up!)
    // =========================================================================
    else if (this.state === 'STOOP_SHOWCASE') {
      const pred = this.vehicle.predictPosition(0.5);
      if (this.stateTimer < 2.2) {
        const diveGoal = new THREE.Vector3(pred.x, 5.8, pred.z);
        const dist = this._steerSmoothFlight(diveGoal, 36.5, 2.0, 4.0, dt);
        diveTuck = clamp((this.position.y - 8.5) / 14.0, 0.25, 1.0);
        flapIntensity = 0.10;
        flareBrake = dist < 11.0 ? clamp((11.0 - dist) / 6.0, 0, 1) : 0.0;
        if (dist < 7.5 || this.position.y < 7.2) {
          this.stateTimer = 2.25;
          this.stats.lastEvent = 'Pulling Out of Stoop Dive — Climbing Back to Peak!';
        }
      } else {
        this.state = 'RETURN_TO_PERCH';
        this.stateTimer = 0;
      }
    }

    // =========================================================================
    // ATTACK 1: CLAW GRAB & SHEER CLIFF-WALL SLAM
    // =========================================================================
    else if (this.state === 'CLAW_APPROACH_DIVE') {
      const distNow = this.position.distanceTo(this.vehicle.group.position);
      const leadT = Math.min(0.60, distNow / 35.0);
      const predPos = this.vehicle.predictPosition(leadT);
      const grabGoal = new THREE.Vector3(predPos.x, 4.35, predPos.z);

      const close = distNow < 11.5;
      const spd = close ? 19.0 : 35.0;
      this._steerSmoothFlight(grabGoal, spd, close ? 2.8 : 2.1, close ? 4.8 : 3.6, dt);

      // True multi-phase eagle stoop dive: tucked teardrop high -> wide flare & talons forward near truck!
      diveTuck = close ? 0.0 : clamp((this.position.y - 8.0) / 15.0, 0.15, 1.0);
      flareBrake = close ? clamp((11.5 - distNow) / 7.5, 0.0, 1.0) : 0.0;
      flapIntensity = close ? 0.95 : 0.12;
      clawExtend = distNow < 16.5 ? 1.0 : 0.15;

      const roofDist = this.getTalonWorldPos().distanceTo(
        new THREE.Vector3(this.vehicle.group.position.x, 2.40, this.vehicle.group.position.z)
      );
      if (roofDist < 3.6 || (distNow < 5.0 && this.position.y < 6.4)) {
        this.vehicle.onGrabbedByEagle();
        this.targetCliff = this.world.getNearestCliffWall(this.position);
        this.state = 'CLAW_CARRY_TO_CLIFF';
        this.stateTimer = 0;
        this.stats.lastEvent = `VEHICLE GRABBED! Hauling to ${this.targetCliff.id}!`;
      } else if (this.stateTimer > 8.5) {
        this.returnToMountainPerch();
      }
    }

    else if (this.state === 'CLAW_CARRY_TO_CLIFF') {
      const cw = this.targetCliff;
      const slamReleasePoint = cw.point.clone().addScaledVector(cw.inwardNormal, 11.5);
      slamReleasePoint.y = Math.max(13.5, Math.min(18.5, cw.height * 0.52));

      const phaseTarget = this.stateTimer < 1.15
        ? this.position.clone().lerp(slamReleasePoint, 0.45).setY(15.5)
        : slamReleasePoint;

      const distToRelease = this._steerSmoothFlight(phaseTarget, 21.5, 2.3, 3.6, dt);

      flapIntensity = 1.42;
      payloadHeavy = 1.0;
      clawExtend = 1.0;
      clawGrip = 1.0;

      if ((distToRelease < 4.5 && this.stateTimer > 1.35) || this.stateTimer > 5.2) {
        const impactTarget = cw.point.clone();
        impactTarget.y = Math.max(7.5, this.position.y - 3.0);
        const throwDir = impactTarget.sub(this.vehicle.group.position).normalize();
        const throwVel = throwDir.multiplyScalar(25.5);
        throwVel.y += 2.2;

        this.vehicle.onThrownAtCliff(throwVel, cw);
        this.stats.cliffSlams += 1;
        this.stats.lastEvent = `CLIFF SLAM! Truck hurled into ${cw.id}! Returning to Peak...`;

        // Smooth banking pull-up away from the cliff wall
        this.velocity.copy(cw.inwardNormal).multiplyScalar(17.0);
        this.velocity.y = 10.5;
        this.state = 'RETURN_TO_PERCH';
        this.stateTimer = 0;
      }
    }

    // =========================================================================
    // ATTACK 2: BOULDER GRAB & BALLISTIC ROCK-DROP BOMBARDMENT
    // =========================================================================
    else if (this.state === 'ROCK_FETCH_DIVE') {
      if (!this.targetBoulderInfo) {
        this.targetBoulderInfo = this.world.getNearestAvailableBoulder(this.position);
      }
      const rockObj = this.targetBoulderInfo.rock;
      const grabPos = rockObj.homePos.clone().add(new THREE.Vector3(0, 2.35, 0));
      const dist = this._steerSmoothFlight(grabPos, 25.5, 2.4, 3.8, dt);

      const close = dist < 10.5;
      diveTuck = close ? 0.0 : clamp((this.position.y - grabPos.y) / 14.0, 0.0, 0.85);
      flareBrake = close ? clamp((10.5 - dist) / 6.5, 0.0, 1.0) : 0.0;
      flapIntensity = close ? 1.0 : 0.28;
      clawExtend = dist < 14.5 ? 1.0 : 0.15;

      if (dist < 3.4 || this.stateTimer > 6.8) {
        rockObj.available = false;
        rockObj.mesh.visible = false;
        rockObj.respawnTimer = 9.5;

        const carriedMesh = rockObj.mesh.clone();
        carriedMesh.visible = true;
        this.scene.add(carriedMesh);
        this.carriedBoulder = { mesh: carriedMesh, radius: rockObj.radius, ledgeRock: rockObj };

        this.state = 'ROCK_CARRY_INTERCEPT';
        this.stateTimer = 0;
        this.stats.lastEvent = 'Boulder Gripped! Turning onto Ballistic Intercept!';
      }
    }

    else if (this.state === 'ROCK_CARRY_INTERCEPT') {
      const dropAlt = 21.0;
      const h = Math.max(4.0, this.position.y - 1.5);
      const tFall = Math.sqrt((2 * h) / 18.5);
      const predVehAtImpact = this.vehicle.predictPosition(tFall);
      const releaseGoal = new THREE.Vector3(
        predVehAtImpact.x - this.velocity.x * tFall * 0.72,
        dropAlt,
        predVehAtImpact.z - this.velocity.z * tFall * 0.72
      );

      this._steerSmoothFlight(releaseGoal, 22.0, 2.3, 3.6, dt);

      flapIntensity = 1.15;
      payloadHeavy = 0.65;
      clawExtend = 1.0;
      clawGrip = 1.0;

      const talonPos = this.getTalonWorldPos();
      const curFallT = Math.sqrt((2 * Math.max(2.0, talonPos.y - 1.5)) / 18.5);
      const rockLandX = talonPos.x + this.velocity.x * 0.72 * curFallT;
      const rockLandZ = talonPos.z + this.velocity.z * 0.72 * curFallT;
      const vehAtLand = this.vehicle.predictPosition(curFallT);
      const missDist = Math.hypot(rockLandX - vehAtLand.x, rockLandZ - vehAtLand.z);

      if ((this.position.y > 15.0 && missDist < 3.2 && this.stateTimer > 1.0) || this.stateTimer > 6.8) {
        const releaseVel = new THREE.Vector3(
          (vehAtLand.x - talonPos.x) / Math.max(0.45, curFallT),
          -1.2,
          (vehAtLand.z - talonPos.z) / Math.max(0.45, curFallT)
        );
        const maxH = 21.0;
        const hSpd = Math.hypot(releaseVel.x, releaseVel.z);
        if (hSpd > maxH) {
          releaseVel.x *= maxH / hSpd;
          releaseVel.z *= maxH / hSpd;
        }
        const rad = this.carriedBoulder ? this.carriedBoulder.radius : 1.15;
        this._dropAnyCarriedBoulderSilently();
        this.world.spawnFallingBoulder(talonPos.clone(), releaseVel, rad);
        this.stats.rocksDropped += 1;
        this.stats.lastEvent = 'BOMBS AWAY! Boulder Dropped — Returning to Mountain Peak!';

        this.rockDropRemaining = Math.max(0, this.rockDropRemaining - 1);
        if (this.rockDropRemaining > 0) {
          this.targetBoulderInfo = this.world.getNearestAvailableBoulder(this.position);
          this.state = 'ROCK_FETCH_DIVE';
          this.stateTimer = 0;
        } else {
          this.state = 'RETURN_TO_PERCH';
          this.stateTimer = 0;
        }
      }
    }

    // =========================================================================
    // RETURN TO MOUNTAIN PEAK & GRACEFUL FLARE LANDING BACK ON SUMMIT CRAG!
    // =========================================================================
    else if (this.state === 'RETURN_TO_PERCH') {
      // Approach smoothly slightly above the summit crag before flaring into touchdown
      const approachGoal = this.perchRootPos.clone().add(new THREE.Vector3(0, 3.2, 0));
      const dist = this._steerSmoothFlight(approachGoal, 20.0, 2.0, 3.0, dt);

      flapIntensity = this.position.y < 34.0 ? 1.18 : 0.65;
      flareBrake = dist < 12.0 ? clamp((12.0 - dist) / 9.0, 0.0, 0.85) : 0.0;
      clawExtend = dist < 11.0 ? 1.0 : 0.0;

      if (dist < 5.5 || this.stateTimer > 7.5) {
        this.state = 'PERCH_LANDING';
        this.stateTimer = 0;
        this.stats.lastEvent = 'Flaring Wide to Land on Mountain Peak!';
      }
    }

    else if (this.state === 'PERCH_LANDING') {
      const k = 1 - Math.exp(-dt * 4.2);
      this.position.lerp(this.perchRootPos, k);
      this.velocity.multiplyScalar(Math.exp(-dt * 5.0));
      this.pitch = lerp(this.pitch, 0.0, k);
      this.bank  = lerp(this.bank,  0.0, k);
      this.yawRate = lerp(this.yawRate, 0.0, k);

      const dist = this.position.distanceTo(this.perchRootPos);
      const settle = clamp(1.0 - dist / 4.2, 0.0, 1.0);
      flareBrake = (1.0 - settle) * 1.0;
      flapIntensity = (1.0 - settle) * 0.95;
      perchFold = settle;
      clawExtend = 1.0;
      clawGrip = settle * 0.85;

      if (dist < 0.22 || this.stateTimer > 2.2) {
        this.position.copy(this.perchRootPos);
        this.state = 'PERCH_WAIT';
        this.stateTimer = 0;
        this.perchWaitDuration = 5.0;
        this.stats.perchLandings += 1;
        this.stats.lastEvent = 'Perched on Mountain Peak — Waiting for Prey...';
      }
    }

    this._syncTransform();
    this.rig.updateKinematics({
      dt,
      airspeed: this.velocity.length(),
      flapIntensity,
      diveTuck,
      flareBrake,
      perchFold,
      bankAngle: this.bank,
      turnRate: this.yawRate,
      perchScanYaw: this.perchScanYaw,
      clawExtend,
      clawGrip,
      payloadHeavy,
    });

    if (this.carriedBoulder) {
      const tp = this.getTalonWorldPos();
      this.carriedBoulder.mesh.position.set(tp.x, tp.y - this.carriedBoulder.radius * 0.45, tp.z);
      this.carriedBoulder.mesh.rotation.y = this.yaw;
    }
  }
}
