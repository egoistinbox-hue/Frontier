import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function flatMat(hex, rough = 0.78, metal = 0.22) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness: rough,
    metalness: metal,
    flatShading: true
  });
}

/**
 * 1. HIGH-DETAIL PILOTABLE SKY-DROP MILITARY TRANSPORT SHIP (Flat Untextured Procedural!)
 * Player can fly it directly: W/S throttle, A/D bank & turn, Q/E climb/descend, O ramp, R drop vehicle!
 */
export class AirDropTransportShip {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'AirDropTransportShip';
    scene.add(this.root);

    const hullMat = flatMat(0x6e7880, 0.76, 0.24);
    const darkMat = flatMat(0x353d44, 0.64, 0.42);
    const glassMat = flatMat(0x1b2934, 0.28, 0.68);
    const accentMat = flatMat(0x909ba5, 0.78, 0.18);
    const strutMat = flatMat(0xa5aeb6, 0.45, 0.62);

    // Main pressurized cargo fuselage (faceted heavy tactical airlifter profile)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.15, 20.5, 12), hullMat);
    body.rotation.x = Math.PI * 0.5;
    body.castShadow = true;
    this.root.add(body);

    // Dorsal avionics/spine ridge & fuselage structural ribs
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 17.5), accentMat);
    spine.position.set(0, 3.05, -0.4);
    this.root.add(spine);

    for (const rz of [-6.5, -2.0, 2.5, 6.8]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(3.04, 0.10, 5, 12), darkMat);
      band.position.z = rz;
      this.root.add(band);
    }

    // Tapered aerodynamic radar nose cone + multi-pane armored cockpit canopy
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.95, 6.6, 12), hullMat);
    nose.rotation.x = Math.PI * 0.5;
    nose.position.z = 13.5;
    nose.castShadow = true;
    this.root.add(nose);

    const radomeTip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 10), darkMat);
    radomeTip.rotation.x = Math.PI * 0.5;
    radomeTip.position.z = 16.4;
    this.root.add(radomeTip);

    const cockpitFrame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.38, 3.2), accentMat);
    cockpitFrame.position.set(0, 1.58, 10.6);
    cockpitFrame.rotation.x = 0.34;
    this.root.add(cockpitFrame);
    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.05, 2.65), glassMat);
    cockpitGlass.position.set(0, 1.66, 11.1);
    cockpitGlass.rotation.x = 0.36;
    this.root.add(cockpitGlass);

    // Heavy twin landing-gear side sponsons with recessed wheel-bay louvers
    for (const side of [-1, 1]) {
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.75, 10.4), accentMat);
      sponson.position.set(side * 3.15, -1.62, -0.5);
      sponson.castShadow = true;
      this.root.add(sponson);
      const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 6.8), darkMat);
      bayDoor.position.set(side * 3.82, -1.75, -0.5);
      this.root.add(bayDoor);
    }

    // Upswept rear tailcone + Tall Swept T-Tail Empennage with Rudder & Elevators
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(3.1, 10.2, 12), hullMat);
    tailCone.rotation.x = -Math.PI * 0.5;
    tailCone.position.set(0, 1.38, -14.8);
    this.root.add(tailCone);

    const vStab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 8.6, 5.6), hullMat);
    vStab.position.set(0, 6.0, -15.8);
    vStab.rotation.x = -0.28;
    vStab.castShadow = true;
    this.root.add(vStab);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.48, 3.4), accentMat);
    hStab.position.set(0, 9.9, -17.5);
    hStab.castShadow = true;
    this.root.add(hStab);

    // Wide High-Mounted Swept Wings (40m span) with flap track fairings & canted winglets
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.78, 4.6), accentMat);
      wing.position.set(side * 10.8, 2.65, 1.2);
      wing.rotation.y = side * -0.15;
      wing.rotation.z = side * -0.04;
      wing.castShadow = true;
      this.root.add(wing);

      for (const fx of [5.5, 10.8, 15.8]) {
        const fairing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 3.4, 6), darkMat);
        fairing.rotation.x = Math.PI * 0.5;
        fairing.position.set(side * fx, 2.15, -1.2 - fx * 0.14);
        this.root.add(fairing);
      }

      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.8, 2.35), darkMat);
      winglet.position.set(side * 20.4, 3.4, -0.35);
      winglet.rotation.z = side * -0.26;
      this.root.add(winglet);
    }

    // 4 Heavy Under-Wing Turboprop Engine Nacelles with Exhaust Ducts & Spinning 6-Blade Props!
    this.props = [];
    for (const px of [-14.2, -7.5, 7.5, 14.2]) {
      const pz = Math.abs(px) > 10 ? 1.8 : 2.9;
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 5.2, 10), darkMat);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(px, 1.55, pz);
      pod.castShadow = true;
      this.root.add(pod);

      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 1.6), hullMat);
      intake.position.set(px, 0.92, pz + 1.4);
      this.root.add(intake);

      const hub = new THREE.Group();
      hub.position.set(px, 1.55, pz + 2.75);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.05, 8), accentMat);
      spinner.rotation.x = Math.PI * 0.5;
      hub.add(spinner);
      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.25, 0.08), darkMat);
        const a = (b / 6) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
        blade.rotation.z = a + Math.PI * 0.5;
        hub.add(blade);
      }
      this.root.add(hub);
      this.props.push(hub);
    }

    // Articulated Hydraulic Rear Cargo Drop Ramp + Twin Hydraulic Actuator Pistons!
    this.cargoRampPivot = new THREE.Group();
    this.cargoRampPivot.position.set(0, -1.98, -9.8);
    const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.36, 5.5), darkMat);
    rampPlate.position.set(0, 0, -2.75);
    this.cargoRampPivot.add(rampPlate);
    for (const sx of [-1.75, 1.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 5.2), strutMat);
      rail.position.set(sx, 0.32, -2.6);
      this.cargoRampPivot.add(rail);
    }
    this.root.add(this.cargoRampPivot);

    const bayGlow = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.35), new THREE.MeshBasicMaterial({ color: 0xffb84d }));
    bayGlow.position.set(0, -0.35, -9.9);
    this.root.add(bayGlow);

    // Pilotable flight state
    this.pos = new THREE.Vector3(-14, 52, 56);
    this.yaw = Math.PI; // heading north (-Z) toward coastal fortress!
    this.pitch = 0;
    this.roll = 0;
    this.speed = 24.0;
    this.rampOpenTarget = 1.0;
    this.rampOpen = 1.0;
    this.root.position.copy(this.pos);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.set(0, this.yaw, 0);
  }

  toggleRamp() {
    this.rampOpenTarget = this.rampOpenTarget > 0.5 ? 0.0 : 1.0;
  }

  getDropReleasePose() {
    this.root.updateMatrixWorld(true);
    const pos = new THREE.Vector3(0, -2.4, -14.2).applyMatrix4(this.root.matrixWorld);
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
    return { pos, fwd, yaw: this.yaw, speed: this.speed };
  }

  update(time, dt, input = null) {
    const manual = input && input.active;
    if (manual) {
      // Full manual aircraft piloting!
      const throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
      const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const climb = (input.up ? 1 : 0) - (input.down ? 1 : 0);

      this.speed = THREE.MathUtils.clamp(this.speed + throttle * 20.0 * dt, 14.0, 50.0);
      this.yaw += turn * 1.15 * dt;
      this.roll = THREE.MathUtils.lerp(this.roll, -turn * 0.48, Math.min(1, dt * 4.5));
      this.pitch = THREE.MathUtils.lerp(this.pitch, climb * 0.28, Math.min(1, dt * 4.0));
      this.pos.y = THREE.MathUtils.clamp(this.pos.y + climb * 16.0 * dt, 24.0, 92.0);
    } else {
      // Smooth wide autopilot oval orbit over the beachhead & fortress!
      this.speed = THREE.MathUtils.lerp(this.speed, 22.0, Math.min(1, dt * 2.0));
      this.yaw += 0.16 * dt;
      this.roll = THREE.MathUtils.lerp(this.roll, -0.14, Math.min(1, dt * 3.0));
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 3.0));
      this.pos.y = THREE.MathUtils.lerp(this.pos.y, 54 + Math.sin(time * 0.7) * 1.5, Math.min(1, dt * 2.0));
    }

    this.pos.x += Math.sin(this.yaw) * this.speed * dt;
    this.pos.z += Math.cos(this.yaw) * this.speed * dt;

    // Gentle soft boundary wrap so you never lose the island/fortress
    if (Math.hypot(this.pos.x, this.pos.z) > 155) {
      const toCenter = Math.atan2(-this.pos.x, -this.pos.z);
      const diff = Math.atan2(Math.sin(toCenter - this.yaw), Math.cos(toCenter - this.yaw));
      this.yaw += Math.sign(diff) * Math.min(Math.abs(diff), 1.4 * dt);
    }

    this.rampOpen = THREE.MathUtils.lerp(this.rampOpen, this.rampOpenTarget, Math.min(1, dt * 4.0));
    this.cargoRampPivot.rotation.x = this.rampOpen * 0.62;

    this.root.position.copy(this.pos);
    this.root.rotation.set(this.pitch, this.yaw, this.roll);

    for (const p of this.props) {
      p.rotation.z += dt * (28.0 + this.speed * 0.45);
    }
  }
}

/**
 * 2. DRIVABLE AIRDROP VEHICLE + PARACHUTE + GUIDE ROCKETS + BOOT AUTO-PACK RIG!
 * Drops from the Sky-Drop Transport Ship's LIVE position!
 *   - Freefall: Vehicle engine accelerates & NOSE-DIVES; guide rockets LOCKED OFF!
 *   - Parachute Enabled [P]: Rear boot opens, canopy blooms, guide-rockets unlock -> WASD glide steering!
 *   - Touchdown: Parachute packs itself into the rear boot/storage compartment & closes -> full WASD ground driving!
 */
export class AirdropVehicleRig {
  constructor(scene, dropShip) {
    this.scene = scene;
    this.dropShip = dropShip;

    this.root = new THREE.Group();
    this.root.name = 'AirdropVehicleRig';
    scene.add(this.root);

    this.vehicleGroup = new THREE.Group();
    this.root.add(this.vehicleGroup);

    const chassisMat = flatMat(0x566452, 0.76, 0.24);
    const armorMat = flatMat(0x3a4339, 0.78, 0.30);
    const wheelMat = flatMat(0x23262a, 0.90, 0.08);
    const hubMat = flatMat(0x7c848c, 0.55, 0.55);
    const chuteMat = flatMat(0xd9cfb8, 0.88, 0.04);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8b24, transparent: true, opacity: 0.92 });

    // Detailed flat armored tactical scout hull with sloped hood, wheel arches & skid plate
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.92, 4.95), chassisMat);
    hull.position.set(0, 0.95, 0);
    hull.castShadow = true;
    this.vehicleGroup.add(hull);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 1.65), armorMat);
    hood.position.set(0, 1.48, 1.42);
    hood.rotation.x = 0.14;
    this.vehicleGroup.add(hood);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.85, 2.05), armorMat);
    cab.position.set(0, 1.72, 0.08);
    cab.castShadow = true;
    this.vehicleGroup.add(cab);

    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.52, 0.36), flatMat(0x2a3036, 0.6, 0.5));
    bullbar.position.set(0, 0.98, 2.62);
    this.vehicleGroup.add(bullbar);

    // Recessed Rear Boot / Storage Compartment (where the parachute packs itself!)
    const bootBox = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.65, 1.32), flatMat(0x1b1e22, 0.9, 0.1));
    bootBox.position.set(0, 1.16, -1.62);
    this.vehicleGroup.add(bootBox);

    // Hinged Articulated Rear Boot / Trunk Lid!
    this.bootLidPivot = new THREE.Group();
    this.bootLidPivot.position.set(0, 1.50, -0.96);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.15, 1.36), chassisMat);
    lidMesh.position.set(0, 0, -0.68);
    this.bootLidPivot.add(lidMesh);
    this.vehicleGroup.add(this.bootLidPivot);

    // 4 Heavy Off-Road Wheels with Rim Hubs & Front Steering Pivots!
    this.wheels = [];
    this.frontWheelPivots = [];
    const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.46, 12);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.50, 8);
    hubGeo.rotateZ(Math.PI * 0.5);
    for (const [wx, wz, isFront] of [[-1.34, 1.6, true], [1.34, 1.6, true], [-1.34, -1.5, false], [1.34, -1.5, false]]) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.58, wz);
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.castShadow = true;
      w.add(new THREE.Mesh(hubGeo, hubMat));
      piv.add(w);
      this.vehicleGroup.add(piv);
      this.wheels.push(w);
      if (isFront) this.frontWheelPivots.push(piv);
    }

    // 4 Chassis-Mounted Directional Guide-Rocket Thrusters (ONLY active when Parachute is enabled!)
    this.thrusterFlames = [];
    const podGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.92, 8);
    const flameGeo = new THREE.ConeGeometry(0.26, 1.75, 6);
    for (const [rx, rz] of [[-1.38, 1.15], [1.38, 1.15], [-1.38, -1.15], [1.38, -1.15]]) {
      const pod = new THREE.Mesh(podGeo, hubMat);
      pod.position.set(rx, 1.15, rz);
      pod.rotation.x = 0.28;
      this.vehicleGroup.add(pod);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(rx, 0.22, rz - 0.36);
      flame.rotation.x = Math.PI + 0.28;
      flame.visible = false;
      this.vehicleGroup.add(flame);
      this.thrusterFlames.push(flame);
    }

    // Multi-Panel Parafoil Canopy + Tensioned Suspension Risers anchored to rear boot!
    this.chuteAnchor = new THREE.Group();
    this.chuteAnchor.position.set(0, 1.38, -1.62);
    this.root.add(this.chuteAnchor);

    this.canopyGroup = new THREE.Group();
    const canopyDome = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 2.25, 10, 1, true), chuteMat);
    canopyDome.position.y = 8.5;
    canopyDome.scale.set(1.26, 0.65, 0.90);
    this.canopyGroup.add(canopyDome);

    const canopyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 4.4, 1.15, 10), chuteMat);
    canopyCap.position.y = 9.7;
    canopyCap.scale.set(1.26, 0.8, 0.90);
    this.canopyGroup.add(canopyCap);

    const riserMat = flatMat(0x2a2d30, 0.9, 0.1);
    const riserGeo = new THREE.CylinderGeometry(0.035, 0.035, 8.7, 4);
    for (const [cx, cz] of [[-3.7, 2.1], [3.7, 2.1], [-3.7, -2.1], [3.7, -2.1]]) {
      const riser = new THREE.Mesh(riserGeo, riserMat);
      riser.position.set(cx * 0.5, 4.25, cz * 0.5);
      riser.lookAt(new THREE.Vector3(cx, 8.5, cz));
      riser.rotateX(Math.PI * 0.5);
      this.canopyGroup.add(riser);
    }
    this.chuteAnchor.add(this.canopyGroup);

    this.state = 'NOSE_DIVE_FREEFALL';
    this.pos = new THREE.Vector3(-14, 48, 44);
    this.vel = new THREE.Vector3(0, -5, -14);
    this.yaw = Math.PI;
    this.pitch = -0.35;
    this.roll = 0;
    this.groundSpeed = 0;
    this.chuteScale = 0;
    this.bootOpen = 0;
    this.thrustersActive = false;
    this.autoDemo = true;
    this.stateTimer = 0;

    this.dropsCompleted = 0;
    this.chuteDeployCount = 0;
    this.bootPacksCompleted = 0;

    this.resetDrop(false);
  }

  resetDrop(fromLiveShip = true) {
    this.state = 'NOSE_DIVE_FREEFALL';
    this.stateTimer = 0;
    if (fromLiveShip && this.dropShip) {
      this.dropShip.rampOpenTarget = 1.0;
      const pose = this.dropShip.getDropReleasePose();
      this.pos.copy(pose.pos);
      this.yaw = pose.yaw;
      this.vel.set(pose.fwd.x * (pose.speed * 0.65), -4.5, pose.fwd.z * (pose.speed * 0.65));
    } else {
      this.pos.set(-14, 51, 44);
      this.yaw = Math.PI;
      this.vel.set(0, -4.5, -14.0);
    }
    this.pitch = -0.35;
    this.roll = 0;
    this.groundSpeed = 0;
    this.chuteScale = 0;
    this.bootOpen = 0;
    this.thrustersActive = false;
    this.canopyGroup.visible = false;
  }

  deployParachute() {
    if (this.state === 'NOSE_DIVE_FREEFALL') {
      this.state = 'PARACHUTE_GLIDE_THRUST';
      this.stateTimer = 0;
      this.chuteDeployCount++;
      this.canopyGroup.visible = true;
    }
  }

  update(time, dt, input = null) {
    this.stateTimer += dt;
    const manual = input && input.active;
    const throttle = manual ? ((input.fwd ? 1 : 0) - (input.back ? 1 : 0)) : 0;
    const steer = manual ? ((input.left ? 1 : 0) - (input.right ? 1 : 0)) : 0;
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);

    if (this.state === 'NOSE_DIVE_FREEFALL') {
      // Vehicle engine accelerates & nose-dives! Guide rockets LOCKED OFF until parachute opens!
      this.thrustersActive = false;
      const engineAccel = manual ? (6.0 + Math.max(0, throttle) * 9.0) : 7.5;
      this.vel.x += fwdX * engineAccel * dt;
      this.vel.z += fwdZ * engineAccel * dt;
      this.vel.y -= 18.5 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, -0.78, Math.min(1, dt * 3.8));
      this.roll = THREE.MathUtils.lerp(this.roll, 0, Math.min(1, dt * 3));
      this.bootOpen = 0;
      this.chuteScale = 0;
      this.canopyGroup.visible = false;

      if (!manual && this.autoDemo && this.pos.y <= 27.5) {
        this.deployParachute();
      }
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        this.groundSpeed = Math.hypot(this.vel.x, this.vel.z) * 0.65;
        this.state = 'GROUND_DRIVE';
        this.stateTimer = 0;
      }
    } else if (this.state === 'PARACHUTE_GLIDE_THRUST') {
      // Parachute enabled -> rear boot opens, canopy blooms, AND guide-rockets unlock for glide steering!
      this.thrustersActive = true;
      this.bootOpen = THREE.MathUtils.lerp(this.bootOpen, 1.0, Math.min(1, dt * 8));
      this.chuteScale = THREE.MathUtils.lerp(this.chuteScale, 1.0, Math.min(1, dt * 5.2));
      this.canopyGroup.visible = true;

      const sTurn = manual ? steer : Math.sin(this.stateTimer * 1.5) * 0.45;
      this.yaw += sTurn * 1.45 * dt;
      const nfX = Math.sin(this.yaw), nfZ = Math.cos(this.yaw);
      const targetSpd = manual ? (16.0 + throttle * 8.0) : 16.5;
      this.vel.x = THREE.MathUtils.lerp(this.vel.x, nfX * targetSpd, Math.min(1, dt * 3.2));
      this.vel.z = THREE.MathUtils.lerp(this.vel.z, nfZ * targetSpd, Math.min(1, dt * 3.2));
      this.vel.y = THREE.MathUtils.lerp(this.vel.y, -6.0, Math.min(1, dt * 4.5));

      this.pos.addScaledVector(this.vel, dt);
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0.08, Math.min(1, dt * 4.5));
      this.roll = THREE.MathUtils.lerp(this.roll, -sTurn * 0.28, Math.min(1, dt * 4.0));

      if (this.pos.y <= 0.02) {
        this.pos.y = 0;
        this.vel.y = 0;
        this.groundSpeed = Math.hypot(this.vel.x, this.vel.z) * 0.72;
        this.state = 'TOUCHDOWN_REPACK_BOOT';
        this.stateTimer = 0;
        this.dropsCompleted++;
      }
    } else if (this.state === 'TOUCHDOWN_REPACK_BOOT') {
      // Touchdown! Release & pack parachute cleanly straight back inside the rear boot!
      this.thrustersActive = false;
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 8));
      this.roll = THREE.MathUtils.lerp(this.roll, 0, Math.min(1, dt * 8));
      this.groundSpeed = THREE.MathUtils.lerp(this.groundSpeed, manual ? throttle * 16 : 11.0, Math.min(1, dt * 2.5));
      this.yaw += steer * 1.8 * dt;
      this.pos.x += Math.sin(this.yaw) * this.groundSpeed * dt;
      this.pos.z += Math.cos(this.yaw) * this.groundSpeed * dt;
      this.pos.y = 0;

      const packProgress = Math.min(1, this.stateTimer / 1.35);
      this.chuteScale = Math.max(0.0, 1.0 - packProgress);
      this.canopyGroup.visible = this.chuteScale > 0.02;
      this.bootOpen = packProgress < 0.78 ? 1.0 : Math.max(0, (1.0 - packProgress) / 0.22);

      if (packProgress >= 1.0) {
        this.bootOpen = 0;
        this.chuteScale = 0;
        this.canopyGroup.visible = false;
        this.bootPacksCompleted++;
        this.state = 'GROUND_DRIVE';
        this.stateTimer = 0;
      }
    } else {
      // GROUND_DRIVE: Full player WASD driving across beach & through fortress breaches!
      this.thrustersActive = false;
      this.bootOpen = 0;
      this.canopyGroup.visible = false;
      this.pitch = THREE.MathUtils.lerp(this.pitch, 0, Math.min(1, dt * 8));
      this.roll = THREE.MathUtils.lerp(this.roll, 0, Math.min(1, dt * 8));

      if (manual) {
        const accel = throttle !== 0 ? throttle * 24.0 : -this.groundSpeed * 3.2;
        this.groundSpeed = THREE.MathUtils.clamp(this.groundSpeed + accel * dt, -12.0, 26.0);
        const turnSign = this.groundSpeed >= -0.2 ? 1 : -1;
        this.yaw += steer * 2.1 * turnSign * Math.min(1, Math.abs(this.groundSpeed) / 5.0 + 0.25) * dt;
      } else {
        this.groundSpeed = 12.5;
        if (this.autoDemo && (this.stateTimer > 3.2 || this.pos.z < -56)) {
          this.resetDrop(true);
        }
      }

      this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.groundSpeed * dt, -85, 46);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.groundSpeed * dt, -85, 58);
      this.pos.y = 0;
    }

    this.root.position.copy(this.pos);
    this.vehicleGroup.rotation.order = 'YXZ';
    this.vehicleGroup.rotation.set(this.pitch, this.yaw, this.roll);
    this.bootLidPivot.rotation.x = this.bootOpen * 1.42;

    for (const piv of this.frontWheelPivots) {
      piv.rotation.y = THREE.MathUtils.lerp(piv.rotation.y, steer * 0.45, Math.min(1, dt * 10));
    }

    this.canopyGroup.scale.setScalar(Math.max(0.01, this.chuteScale));
    this.chuteAnchor.rotation.y = this.yaw;
    this.chuteAnchor.rotation.z = Math.sin(time * 2.6) * 0.08 * this.chuteScale;

    const wheelSpin = dt * (this.state === 'GROUND_DRIVE' ? this.groundSpeed * 1.65 : 20.0);
    for (const w of this.wheels) w.rotation.x += wheelSpin;

    for (let i = 0; i < this.thrusterFlames.length; i++) {
      const fl = this.thrusterFlames[i];
      fl.visible = this.thrustersActive;
      if (this.thrustersActive) {
        fl.scale.set(1.0, 0.8 + 0.45 * Math.sin(time * 38 + i * 2.1), 1.0);
      }
    }
  }
}

/**
 * 3. PLAYER-DRIVABLE VEHICLE-POWERED AMPHIBIOUS LANDING GUNSHIP (Beach Landing + River Crossing!)
 * Player drives this ship directly WITH THE DOCKED VEHICLE'S ENGINE (W/S throttle, A/D rudder steer, F/Space fire guns!)
 */
export class VehiclePoweredGunship {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'VehiclePoweredGunship';
    scene.add(this.root);

    const hullMat = flatMat(0x5b646d, 0.76, 0.30);
    const deckMat = flatMat(0x454d55, 0.84, 0.24);
    const steelMat = flatMat(0x2c3238, 0.58, 0.52);
    const brightMat = flatMat(0x8c96a0, 0.48, 0.62);
    const carMat = flatMat(0xb84a27, 0.76, 0.24);

    // Armored faceted assault hull with sloped chine sponsons
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.6, 14.2), hullMat);
    lowerHull.position.y = 0.88;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.root.add(lowerHull);

    // Heavy armored articulated beach-landing bow ramp + twin steel lifting chains
    const bowRamp = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.55, 0.48), steelMat);
    bowRamp.position.set(0, 1.62, 7.25);
    bowRamp.rotation.x = 0.24;
    this.root.add(bowRamp);

    for (const side of [-1, 1]) {
      // Heavy sloped armored port & starboard gunwales with vision slits & external ribs
      const bulwark = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.95, 13.4), hullMat);
      bulwark.position.set(side * 2.8, 2.35, -0.2);
      bulwark.castShadow = true;
      this.root.add(bulwark);

      for (const rz of [-4.5, -1.5, 1.5, 4.5]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.85, 0.35), brightMat);
        rib.position.set(side * 3.45, 2.35, rz);
        this.root.add(rib);
      }

      // Armored rear shrouded hydro-jet propeller drive nacelles + twin steering rudders!
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.12, 2.0, 12, 1, true), steelMat);
      shroud.rotation.x = Math.PI * 0.5;
      shroud.position.set(side * 2.15, 1.15, -7.65);
      this.root.add(shroud);
    }

    this.propellers = [];
    this.rudders = [];
    for (const side of [-1, 1]) {
      const pGroup = new THREE.Group();
      pGroup.position.set(side * 2.15, 1.15, -7.75);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.68, 0.08), brightMat);
        blade.rotation.z = (b / 4) * Math.PI * 2;
        pGroup.add(blade);
      }
      this.root.add(pGroup);
      this.propellers.push(pGroup);

      const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.95), steelMat);
      rudder.position.set(side * 2.15, 1.05, -8.85);
      this.root.add(rudder);
      this.rudders.push(rudder);
    }

    // Center Vehicle Drive-In Cradle Deck + 4 Spinning Steel PTO Wheel-Roller Drums!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 11.2), deckMat);
    deck.position.set(0, 1.66, -0.3);
    this.root.add(deck);

    this.ptoRollers = [];
    const rollerGeo = new THREE.CylinderGeometry(0.30, 0.30, 3.8, 10);
    rollerGeo.rotateZ(Math.PI * 0.5);
    for (const rz of [1.85, 1.15, -1.15, -1.85]) {
      const r = new THREE.Mesh(rollerGeo, brightMat);
      r.position.set(0, 1.72, rz);
      this.root.add(r);
      this.ptoRollers.push(r);
    }

    // Rear embarkation ramp for river crossings
    const rearRamp = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 2.9), steelMat);
    rearRamp.position.set(0, 1.38, -8.1);
    rearRamp.rotation.x = 0.22;
    this.root.add(rearRamp);

    // Docked Player Vehicle powering the gunship directly from its wheel rollers!
    const dockedCar = new THREE.Group();
    dockedCar.position.set(0, 1.88, 0);
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.90, 4.65), carMat);
    cBody.position.y = 0.85;
    cBody.castShadow = true;
    dockedCar.add(cBody);
    const cCab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.76, 2.0), steelMat);
    cCab.position.set(0, 1.60, -0.2);
    dockedCar.add(cCab);
    this.carWheels = [];
    this.carFrontPivots = [];
    const cwGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.44, 12);
    cwGeo.rotateZ(Math.PI * 0.5);
    for (const [wx, wz, isFront] of [[-1.25, 1.5, true], [1.25, 1.5, true], [-1.25, -1.5, false], [1.25, -1.5, false]]) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.54, wz);
      const w = new THREE.Mesh(cwGeo, flatMat(0x1f2226, 0.9, 0.05));
      piv.add(w);
      dockedCar.add(piv);
      this.carWheels.push(w);
      if (isFront) this.carFrontPivots.push(piv);
    }
    this.root.add(dockedCar);

    // 4 Heavy Weapons Mounts: Twin Bow Heavy Autocannons + Port/Starboard Side Rotary Gun Turrets!
    this.gunTurrets = [];
    this.muzzleFlashes = [];
    const flashGeo = new THREE.ConeGeometry(0.42, 1.65, 6);
    flashGeo.rotateX(Math.PI * 0.5);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd15c });

    for (const ms of [
      { x: -2.55, y: 3.48, z:  4.8, scale: 1.05 },
      { x:  2.55, y: 3.48, z:  4.8, scale: 1.05 },
      { x: -2.85, y: 3.38, z: -1.8, scale: 0.88 },
      { x:  2.85, y: 3.38, z: -1.8, scale: 0.88 }
    ]) {
      const tg = new THREE.Group();
      tg.position.set(ms.x, ms.y, ms.z);
      tg.add(new THREE.Mesh(new THREE.BoxGeometry(1.18 * ms.scale, 0.90 * ms.scale, 1.55 * ms.scale), steelMat));
      for (const bx of [-0.25 * ms.scale, 0.25 * ms.scale]) {
        const brl = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * ms.scale, 0.12 * ms.scale, 3.0 * ms.scale, 8), brightMat);
        brl.rotation.x = Math.PI * 0.5;
        brl.position.set(bx, 0.05, 1.6 * ms.scale);
        tg.add(brl);
      }
      const fl = new THREE.Mesh(flashGeo, flashMat);
      fl.position.set(0, 0.05, 3.35 * ms.scale);
      fl.visible = false;
      tg.add(fl);
      this.root.add(tg);
      this.gunTurrets.push(tg);
      this.muzzleFlashes.push(fl);
    }

    // Drivable naval/amphibious kinematics
    this.pos = new THREE.Vector3(16, -0.35, 62);
    this.yaw = Math.PI; // facing beach (-Z)!
    this.speed = 0;
    this.rudderAngle = 0;
    this.fireTimer = 0;
    this.shotsFired = 0;
    this.root.position.copy(this.pos);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.yaw;
  }

  fireCannons() {
    this.fireTimer = 1.25;
    this.shotsFired += 4;
  }

  update(time, dt, input = null) {
    const manual = input && input.active;
    let throttle = 0;
    let steer = 0;

    if (manual) {
      throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
      steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      if (input.fire && this.fireTimer < 0.2) this.fireCannons();

      const accel = throttle !== 0 ? throttle * 16.0 : -this.speed * 1.8;
      this.speed = THREE.MathUtils.clamp(this.speed + accel * dt, -9.0, 20.0);
      this.rudderAngle = THREE.MathUtils.lerp(this.rudderAngle, steer * 0.55, Math.min(1, dt * 7));
      const turnDir = this.speed >= -0.2 ? 1 : -1;
      this.yaw += steer * 1.15 * turnDir * (0.35 + Math.min(1, Math.abs(this.speed) / 8.0)) * dt;

      this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.speed * dt, -90, 42);
      // Can drive cleanly across the open ocean AND right up onto the beach shore!
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.speed * dt, 12, 138);
    } else {
      // Gentle idle surf patrol when player is piloting another craft
      this.speed = Math.cos(time * 0.42) * 4.2;
      this.pos.z = 62 + Math.sin(time * 0.42) * 7.5;
      this.rudderAngle = Math.sin(time * 0.6) * 0.12;
    }

    // Amphibious surf buoyancy in water (z > 48) vs steady grounded ride on sand (z <= 48)!
    const waterBlend = THREE.MathUtils.clamp((this.pos.z - 42) / 14, 0, 1);
    this.pos.y = THREE.MathUtils.lerp(0.05, -0.35 + Math.sin(time * 2.1) * 0.24, waterBlend);
    this.root.position.copy(this.pos);
    this.root.rotation.set(
      Math.cos(time * 1.9) * 0.03 * waterBlend,
      this.yaw,
      (Math.sin(time * 1.65) * 0.045 * waterBlend) - this.rudderAngle * 0.14
    );

    // Docked vehicle engine visibly spins tires -> spins PTO rollers -> drives rear propellers!
    const engineRPM = Math.abs(this.speed) * 1.4 + (manual ? (throttle !== 0 ? 8.0 : 2.5) : 7.0);
    const spinSign = this.speed >= -0.1 ? 1 : -1;
    for (const w of this.carWheels) w.rotation.x += dt * engineRPM * spinSign;
    for (const r of this.ptoRollers) r.rotation.x -= dt * engineRPM * 1.45 * spinSign;
    for (const p of this.propellers) p.rotation.z += dt * engineRPM * 2.5 * spinSign;
    for (const piv of this.carFrontPivots) piv.rotation.y = this.rudderAngle * 0.7;
    for (const rud of this.rudders) rud.rotation.y = -this.rudderAngle;

    if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
    for (let i = 0; i < this.gunTurrets.length; i++) {
      const tg = this.gunTurrets[i];
      tg.rotation.y = manual ? this.rudderAngle * 0.4 : Math.sin(time * 1.1 + i * 0.8) * 0.35;
      this.muzzleFlashes[i].visible = this.fireTimer > 0 && Math.floor(time * 18 + i) % 2 === 0;
    }
  }
}

/**
 * 4. BASIC-SHAPED AI SIEGE / BREACHING TANKS (Non-player controlled!)
 */
export class AISiegeTankSquad {
  constructor(scene, fortress) {
    this.scene = scene;
    this.fortress = fortress;
    this.root = new THREE.Group();
    this.root.name = 'AISiegeTankSquad';
    scene.add(this.root);

    this.tanks = [];
    this.breachesCreated = 0;

    const hullMat = flatMat(0x525d4c, 0.82, 0.22);
    const trackMat = flatMat(0x2b2f33, 0.88, 0.18);
    const bladeMat = flatMat(0x6e757a, 0.72, 0.42);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffb838 });

    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 6.4), hullMat);
      hull.position.y = 1.25;
      hull.castShadow = true;
      g.add(hull);

      for (const sx of [-1.95, 1.95]) {
        const trk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 6.9), trackMat);
        trk.position.set(sx, 0.65, 0);
        trk.castShadow = true;
        g.add(trk);
      }

      const blade = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.45, 0.55), bladeMat);
      blade.position.set(0, 0.88, 3.55);
      blade.rotation.x = -0.32;
      g.add(blade);

      const turret = new THREE.Group();
      turret.position.set(0, 2.35, -0.35);
      const tBody = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.15, 3.15), hullMat);
      tBody.castShadow = true;
      turret.add(tBody);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 4.8, 8), trackMat);
      cannon.rotation.x = Math.PI * 0.5;
      cannon.position.set(0, 0.12, 3.2);
      turret.add(cannon);

      const flash = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), flashMat);
      flash.position.set(0, 0.12, 5.8);
      flash.visible = false;
      turret.add(flash);

      g.add(turret);
      this.root.add(g);

      this.tanks.push({
        id: i,
        mesh: g,
        turret,
        flash,
        bayIdx: i,
        x: i === 0 ? -18 : 18,
        z: 36 + i * 8,
        state: 'CHARGING_WALL',
        fireCooldown: 0.4 + i * 0.45,
        flashTimer: 0
      });
    }

    this.resetCharge();
  }

  resetCharge() {
    this.fortress.resetBreaches();
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      const bay = this.fortress.breachableBays[i];
      t.x = bay ? bay.x : (i === 0 ? -18 : 18);
      t.z = 34 + i * 6;
      t.state = 'CHARGING_WALL';
      t.fireCooldown = 0.35 + i * 0.3;
      t.flashTimer = 0;
      t.mesh.position.set(t.x, 0, t.z);
      t.mesh.rotation.y = Math.PI;
    }
  }

  update(time, dt) {
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      const bay = this.fortress.breachableBays[i];
      if (!bay) continue;

      t.x = THREE.MathUtils.lerp(t.x, bay.x, Math.min(1, dt * 2.5));
      t.flashTimer = Math.max(0, t.flashTimer - dt);
      t.flash.visible = t.flashTimer > 0;

      if (t.state === 'CHARGING_WALL') {
        t.z -= 7.8 * dt;
        t.fireCooldown -= dt;
        if (t.fireCooldown <= 0 && t.z < 18) {
          t.fireCooldown = 0.85;
          t.flashTimer = 0.14;
          if (this.fortress.damageBreachBay(bay, 38)) {
            this.breachesCreated++;
            t.state = 'PUSHING_THROUGH_BREACH';
          }
        }
        if (t.z <= bay.z + 10.5 && !bay.breached) t.state = 'SHELLING_WALL';
      } else if (t.state === 'SHELLING_WALL') {
        t.fireCooldown -= dt;
        if (t.fireCooldown <= 0) {
          t.fireCooldown = 0.72;
          t.flashTimer = 0.16;
          if (this.fortress.damageBreachBay(bay, 45)) {
            this.breachesCreated++;
            t.state = 'PUSHING_THROUGH_BREACH';
          }
        }
      } else {
        t.z -= 6.8 * dt;
        if (t.z < bay.z - 22) {
          t.z = 36;
          this.fortress.resetBreaches();
          t.state = 'CHARGING_WALL';
        }
      }

      const recoil = t.flashTimer > 0 ? 0.35 : 0;
      t.mesh.position.set(t.x, Math.sin(time * 28 + i) * 0.03, t.z + recoil);
    }
  }
}
