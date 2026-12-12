import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * Controlled Integrator Vehicle (ported from Experimental/UtahCliffs/src/Vehicle.js)
 * + Unreal Engine 6-DOF WASD Fly Camera & Chase Camera Controller.
 */
export class IntegratorVehicle {
  constructor(scene, world, sharedUniforms) {
    this.world = world;
    this.sharedUniforms = sharedUniforms;

    this.x = world.entrancePos.x;
    this.z = world.entrancePos.z + 10.0;
    this.heading = Math.PI; // Facing -Z (forward through the maze!)
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.y = world.surfaceHeight(this.x, this.z);
    this.vy = 0;
    this.grounded = true;
    this.steerVis = 0;
    this.wheelSpin = 0;
    this.pitch = 0;
    this.roll = 0;

    this.mesh = buildIntegratorCarMesh();
    scene.add(this.mesh);
    this.updateMesh();
    this.updateHeadlights();
  }

  setWorld(world, resetToStart = true) {
    this.world = world;
    if (resetToStart) {
      this.reset(world.entrancePos.x, world.entrancePos.z + 10.0, Math.PI);
    } else {
      this.y = world.surfaceHeight(this.x, this.z);
      this.updateMesh();
      this.updateHeadlights();
    }
  }

  forward() {
    return { x: Math.sin(this.heading), z: Math.cos(this.heading) };
  }

  update(dt, input) {
    const fwd = this.forward();
    let vF = this.vx * fwd.x + this.vz * fwd.z;
    let vLx = this.vx - vF * fwd.x;
    let vLz = this.vz - vF * fwd.z;

    const ahead = this.world.surfaceAt(this.x + fwd.x * 2.2, this.z + fwd.z * 2.2, this.y);
    const behind = this.world.surfaceAt(this.x - fwd.x * 2.2, this.z - fwd.z * 2.2, this.y);
    const slope = (ahead - behind) / 4.4;

    const accel = 18.0 * (this.grounded ? Math.max(0.28, 1 - Math.max(0, slope) * 1.15) : 0.15);
    const brake = 30.0;
    const maxF = 44.0;
    const maxR = 12.0;

    if (input.throttle > 0) vF += accel * input.throttle * dt * (vF < 0 ? 2.2 : 1.0);
    if (input.brake > 0) {
      if (vF > 0.4) vF -= brake * input.brake * dt;
      else vF = Math.max(-maxR, vF - 8.5 * input.brake * dt);
    }
    if (this.grounded) vF -= slope * 9.5 * dt;
    vF -= vF * 0.20 * dt + Math.sign(vF) * 0.35 * dt;
    if (Math.abs(vF) < 0.12 && input.throttle === 0 && input.brake === 0) vF = 0;
    vF = Math.max(-maxR, Math.min(maxF, vF));

    const steerTarget = (input.steer * 0.62) / (1.0 + Math.abs(vF) * 0.042);
    this.steerVis += (steerTarget - this.steerVis) * Math.min(1, dt * 9);
    const grip = input.handbrake ? 4.2 : 8.5;
    if (Math.abs(vF) > 0.05 && this.grounded) {
      const yawRate = (vF / 2.55) * Math.tan(this.steerVis) * (input.handbrake ? 1.25 : 1.0);
      this.heading -= yawRate * dt;
    }
    const latDecay = Math.exp(-(this.grounded ? grip : 0.4) * dt);
    vLx *= latDecay;
    vLz *= latDecay;

    const nf = this.forward();
    this.vx = nf.x * vF + vLx;
    this.vz = nf.z * vF + vLz;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.speed = vF;

    // Canyon wall & karst pillar soft slide collision
    const col = this.world.resolveWallCollision(this.x, this.z, 1.45);
    if (col.hit) {
      this.x = col.x;
      this.z = col.z;
      this.vx *= 0.72;
      this.vz *= 0.72;
    }

    // Terrain elevation & airborne physics
    const ground = this.world.surfaceAt(this.x, this.z, this.y);
    if (this.y <= ground + 0.04 && this.vy <= 0.1) {
      this.y = ground;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
      this.vy -= 24 * dt;
      this.y += this.vy * dt;
      if (this.y <= ground) {
        this.y = ground;
        this.vy = 0;
        this.grounded = true;
      }
    }

    // 4-patch attitude sampling
    const rx = -nf.z;
    const rz = nf.x;
    const hF = this.world.surfaceAt(this.x + nf.x * 1.4, this.z + nf.z * 1.4, this.y);
    const hR = this.world.surfaceAt(this.x - nf.x * 1.4, this.z - nf.z * 1.4, this.y);
    const hL = this.world.surfaceAt(this.x - rx * 0.9, this.z - rz * 0.9, this.y);
    const hRt = this.world.surfaceAt(this.x + rx * 0.9, this.z + rz * 0.9, this.y);
    const k = Math.min(1, dt * (this.grounded ? 9 : 2.5));
    this.pitch += (THREE.MathUtils.clamp(Math.atan2(hR - hF, 2.8), -0.6, 0.6) - this.pitch) * k;
    this.roll += (THREE.MathUtils.clamp(Math.atan2(hRt - hL, 1.8), -0.6, 0.6) - this.roll) * k;

    this.wheelSpin += (vF / 0.34) * dt;
    this.updateMesh();
    this.updateHeadlights();
  }

  reset(x, z, heading = Math.PI) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.vy = 0;
    this.grounded = true;
    this.y = this.world.surfaceHeight(x, z);
    this.pitch = 0;
    this.roll = 0;
    this.updateMesh();
    this.updateHeadlights();
  }

  updateMesh() {
    this.mesh.position.set(this.x, this.y, this.z);
    const f0 = this.forward();
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.y = Math.atan2(-f0.x, -f0.z);
    this.mesh.rotation.x = this.pitch;
    const w = this.mesh.userData.wheels;
    if (w) {
      for (const wheel of w) wheel.rotation.x = this.wheelSpin;
      if (w[0]) w[0].parent.rotation.y = this.steerVis * 0.9;
      if (w[1]) w[1].parent.rotation.y = this.steerVis * 0.9;
    }
    const latV = this.vx * f0.z - this.vz * f0.x;
    this.mesh.rotation.z = THREE.MathUtils.clamp(latV * 0.012, -0.06, 0.06) + this.roll;
  }

  updateHeadlights() {
    if (!this.sharedUniforms) return;
    const f = this.forward();
    const rx = -f.z;
    const rz = f.x;
    const noseY = this.y + 0.72 - Math.sin(this.pitch) * 1.9;
    this.sharedUniforms.uHeadlightPosL.value.set(this.x + f.x * 2.15 - rx * 0.62, noseY, this.z + f.z * 2.15 - rz * 0.62);
    this.sharedUniforms.uHeadlightPosR.value.set(this.x + f.x * 2.15 + rx * 0.62, noseY, this.z + f.z * 2.15 + rz * 0.62);
    this.sharedUniforms.uHeadlightDir.value.set(f.x, -0.14 - Math.sin(this.pitch) * 0.65, f.z).normalize();
  }
}

function buildIntegratorCarMesh() {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xe86b35, metalness: 0.62, roughness: 0.28, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16181d, metalness: 0.35, roughness: 0.68, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0x162433, metalness: 0.88, roughness: 0.12, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 4.15), paint);
  body.position.y = 0.55;
  body.castShadow = true;
  car.add(body);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.34, 0.90), paint);
  nose.position.set(0, 0.46, -1.95);
  nose.castShadow = true;
  car.add(nose);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.90), glass);
  cabin.position.set(0, 1.0, 0.25);
  cabin.castShadow = true;
  car.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 4.20), dark);
  stripe.position.set(0, 0.84, 0);
  car.add(stripe);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.07, 0.42), dark);
  wing.position.set(0, 1.02, 2.0);
  car.add(wing);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.10, 0.50), dark);
  splitter.position.set(0, 0.18, -2.2);
  car.add(splitter);

  const lensF = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.12, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe4a0, emissiveIntensity: 1.8 })
  );
  lensF.position.set(0, 0.62, -2.36);
  car.add(lensF);

  const lensR = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.11, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xb81a1a, emissiveIntensity: 1.0 })
  );
  lensR.position.set(0, 0.66, 2.09);
  car.add(lensR);

  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.92 });
  const wheels = [];
  for (const [wx, wz] of [[-0.82, -1.38], [0.82, -1.38], [-0.82, 1.38], [0.82, 1.38]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.34, wz);
    const wheel = new THREE.Mesh(wheelGeo, tyreMat);
    wheel.castShadow = true;
    pivot.add(wheel);
    car.add(pivot);
    wheels.push(wheel);
  }
  car.userData.wheels = wheels;
  return car;
}

/**
 * Dual-mode Controller:
 * - 'fly': Unreal Engine 6-DOF WASD FlyCam (RMB/LMB drag look, WASD move, E/Space up, Q/C down, Shift sprint, Wheel speed)
 * - 'drive': Controlled Integrator Vehicle + 3rd-person Chase Camera (WASD/Arrows drive, Space handbrake, R reset)
 */
export function createUnrealAndVehicleController(camera, domElement, vehicle, world, onStateChange) {
  let activeWorld = world;
  let mode = 'fly'; // 'fly' | 'drive'
  let flySpeedMult = 2.8;
  let chaseDistance = 10.5;
  let chaseYawOffset = 0;
  let chasePitchOffset = 0.24;

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const flyVelocity = new THREE.Vector3();
  const chasePos = new THREE.Vector3();
  const chaseLook = new THREE.Vector3();

  let transT = 1.0;
  const transFromPos = new THREE.Vector3();
  const transToPos = new THREE.Vector3();
  const transFromQuat = new THREE.Quaternion();
  const transToQuat = new THREE.Quaternion();

  const keyState = {
    w: false, a: false, s: false, d: false,
    up: false, down: false, left: false, right: false,
    q: false, e: false, c: false, space: false, shift: false
  };

  let dragging = false;
  let prevX = 0;
  let prevY = 0;

  function notify() {
    if (onStateChange) {
      onStateChange({ mode, flySpeedMult, chaseDistance });
    }
  }

  function applyPreset(preset, instant = false) {
    if (!preset) return;
    const m = new THREE.Matrix4().lookAt(preset.pos, preset.lookAt, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    if (instant) {
      camera.position.copy(preset.pos);
      camera.quaternion.copy(q);
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      transT = 1.0;
    } else {
      transFromPos.copy(camera.position);
      transFromQuat.copy(camera.quaternion);
      transToPos.copy(preset.pos);
      transToQuat.copy(q);
      transT = 0.0;
    }
  }

  function setMode(nextMode) {
    mode = nextMode === 'drive' ? 'drive' : 'fly';
    if (mode === 'fly') {
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
    } else {
      chaseYawOffset = 0;
      chasePitchOffset = 0.24;
      const f = vehicle.forward();
      chasePos.set(vehicle.x - f.x * chaseDistance, vehicle.y + 3.6, vehicle.z - f.z * chaseDistance);
      chaseLook.set(vehicle.x + f.x * 5.0, vehicle.y + 1.4, vehicle.z + f.z * 5.0);
    }
    notify();
  }

  function onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    if (k === 'w') keyState.w = true;
    else if (k === 'a') keyState.a = true;
    else if (k === 's') keyState.s = true;
    else if (k === 'd') keyState.d = true;
    else if (k === 'arrowup') keyState.up = true;
    else if (k === 'arrowdown') keyState.down = true;
    else if (k === 'arrowleft') keyState.left = true;
    else if (k === 'arrowright') keyState.right = true;
    else if (k === 'q') keyState.q = true;
    else if (k === 'e') keyState.e = true;
    else if (k === 'c') keyState.c = true;
    else if (k === ' ') { keyState.space = true; if (mode === 'drive') e.preventDefault(); }
    else if (k === 'shift') keyState.shift = true;
    else if (k === 'v') setMode(mode === 'fly' ? 'drive' : 'fly');
    else if (k === 'r' && mode === 'drive') {
      vehicle.reset(activeWorld.entrancePos.x, activeWorld.entrancePos.z + 10.0, Math.PI);
    }
  }

  function onKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'w') keyState.w = false;
    else if (k === 'a') keyState.a = false;
    else if (k === 's') keyState.s = false;
    else if (k === 'd') keyState.d = false;
    else if (k === 'arrowup') keyState.up = false;
    else if (k === 'arrowdown') keyState.down = false;
    else if (k === 'arrowleft') keyState.left = false;
    else if (k === 'arrowright') keyState.right = false;
    else if (k === 'q') keyState.q = false;
    else if (k === 'e') keyState.e = false;
    else if (k === 'c') keyState.c = false;
    else if (k === ' ') keyState.space = false;
    else if (k === 'shift') keyState.shift = false;
  }

  function onPointerDown(e) {
    dragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    try { domElement.setPointerCapture(e.pointerId); } catch {}
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;

    if (mode === 'fly') {
      transT = 1.0;
      euler.y -= dx * 0.0026;
      euler.x = THREE.MathUtils.clamp(euler.x - dy * 0.0024, -1.48, 1.48);
      camera.quaternion.setFromEuler(euler);
    } else {
      chaseYawOffset -= dx * 0.0042;
      chasePitchOffset = THREE.MathUtils.clamp(chasePitchOffset + dy * 0.0035, 0.06, 0.92);
    }
  }

  function onPointerUp(e) {
    dragging = false;
    try { domElement.releasePointerCapture(e.pointerId); } catch {}
  }

  function onWheel(e) {
    e.preventDefault();
    if (mode === 'fly') {
      flySpeedMult = THREE.MathUtils.clamp(flySpeedMult * Math.exp(-e.deltaY * 0.0009), 0.4, 20.0);
    } else {
      chaseDistance = THREE.MathUtils.clamp(chaseDistance * Math.exp(e.deltaY * 0.0008), 5.0, 26.0);
    }
    notify();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);
  domElement.addEventListener('wheel', onWheel, { passive: false });

  function update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    if (transT < 1.0 && mode === 'fly') {
      transT = Math.min(1.0, transT + clampedDt * 1.85);
      const s = transT * transT * (3.0 - 2.0 * transT);
      camera.position.lerpVectors(transFromPos, transToPos, s);
      camera.quaternion.slerpQuaternions(transFromQuat, transToQuat, s);
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      return;
    }

    if (mode === 'fly') {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const move = new THREE.Vector3();

      if (keyState.w || keyState.up) move.add(fwd);
      if (keyState.s || keyState.down) move.sub(fwd);
      if (keyState.d || keyState.right) move.add(right);
      if (keyState.a || keyState.left) move.sub(right);
      if (keyState.e || keyState.space) move.y += 1.0;
      if (keyState.q || keyState.c) move.y -= 1.0;

      if (move.lengthSq() > 1e-6) move.normalize();
      const speed = 32.0 * flySpeedMult * (keyState.shift ? 2.8 : 1.0);
      flyVelocity.lerp(move.multiplyScalar(speed), Math.min(1.0, clampedDt * 12.0));
      camera.position.addScaledVector(flyVelocity, clampedDt);

      // Keep Unreal camera cleanly above seabed floor
      const floorY = activeWorld.surfaceHeight(camera.position.x, camera.position.z);
      if (camera.position.y < floorY + 1.1) {
        camera.position.y = floorY + 1.1;
      }
    } else {
      // Controlled Integrator Vehicle input
      const input = {
        throttle: (keyState.w || keyState.up) ? 1 : 0,
        brake: (keyState.s || keyState.down) ? 1 : 0,
        steer: ((keyState.a || keyState.left) ? -1 : 0) + ((keyState.d || keyState.right) ? 1 : 0),
        handbrake: keyState.space
      };
      vehicle.update(clampedDt, input);

      // Smooth 3rd-person chase camera behind integrator car
      const f = vehicle.forward();
      const baseYaw = Math.atan2(f.x, f.z) + chaseYawOffset;
      const horiz = chaseDistance * Math.cos(chasePitchOffset);
      const vert = chaseDistance * Math.sin(chasePitchOffset) + 1.4;
      const desiredPos = new THREE.Vector3(
        vehicle.x - Math.sin(baseYaw) * horiz,
        vehicle.y + vert,
        vehicle.z - Math.cos(baseYaw) * horiz
      );
      const groundAtCam = activeWorld.surfaceHeight(desiredPos.x, desiredPos.z);
      if (desiredPos.y < groundAtCam + 1.2) desiredPos.y = groundAtCam + 1.2;

      const camK = 1.0 - Math.exp(-8.5 * clampedDt);
      chasePos.lerp(desiredPos, camK);
      const desiredLook = new THREE.Vector3(vehicle.x + f.x * 5.0, vehicle.y + 1.4, vehicle.z + f.z * 5.0);
      chaseLook.lerp(desiredLook, camK);

      camera.position.copy(chasePos);
      camera.lookAt(chaseLook);
    }
  }

  return {
    update,
    setMode,
    getMode: () => mode,
    setFlySpeedMult(v) { flySpeedMult = THREE.MathUtils.clamp(v, 0.4, 20.0); notify(); },
    setChaseDistance(v) { chaseDistance = THREE.MathUtils.clamp(v, 5.0, 26.0); notify(); },
    getFlySpeedMult: () => flySpeedMult,
    getChaseDistance: () => chaseDistance,
    applyPreset,
    setWorld(w) { activeWorld = w; }
  };
}
