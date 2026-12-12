import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/**
 * Unreal Engine 5 Style Viewport Camera Controller:
 *  - Right-Click Drag           : Smooth First-Person Free-Look (Yaw & Pitch in place)
 *  - Right-Click + W/A/S/D/Q/E  : Free-Fly Camera (Shift = 2.5x Boost; Scroll while RMB = adjust Fly Speed!)
 *  - Left-Click Drag (or Alt+L) : Orbit around Focus Target (NEVER fights user!)
 *  - Middle-Click Drag          : Viewport Pan
 *  - Scroll Wheel               : Smooth Exponential Zoom
 *  - F Key                      : Frame / Focus current target
 *
 * Supports smooth Delta-Anchor Attachment (`followAnchorDelta(deltaVec)`):
 * when attached to a moving Rover or Mosquito, moves camera + target rigidly with the vehicle
 * so the user can freely RMB-Fly, Look, Orbit, and Pan around moving actors with ZERO snap-back!
 */
export class UnrealCameraController {
  constructor(camera, domElement, onSpeedChange = null) {
    this.camera = camera;
    this.domElement = domElement;
    this.onSpeedChange = onSpeedChange;

    this.target = new THREE.Vector3(0, 1.2, 0);
    this.flySpeed = 6.5; // m/s (adjustable via Scroll while holding RMB, just like UE5!)
    this.lookSens = 0.0032;
    this.orbitSens = 0.0052;
    this.panSens = 0.0016;

    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._tmp = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    // Camera Euler angles (YXZ order: yaw around world Y, pitch around local X)
    this.yaw = 0;
    this.pitch = -0.35;
    this._syncAnglesFromCamera();

    this._rmb = false;
    this._lmb = false;
    this._mmb = false;
    this._lastX = 0;
    this._lastY = 0;
    this._keys = {};
    this._focusCallback = null;

    this._bindEvents();
  }

  get isFlying() { return this._rmb; }

  setFocusCallback(fn) { this._focusCallback = fn; }

  /**
   * Instantly places camera & look-at target (e.g. when switching Studio Modes or clicking a Camera Preset).
   */
  setView(posVec, targetVec) {
    this.camera.position.copy(posVec);
    this.target.copy(targetVec);
    this.camera.lookAt(this.target);
    this._syncAnglesFromCamera();
  }

  /**
   * Moves the entire camera + orbit pivot cleanly with a moving anchor's frame delta.
   * ZERO fighting with RMB look, WASD fly, orbit, or zoom!
   */
  applyAnchorDelta(dx, dy, dz) {
    this.camera.position.x += dx;
    this.camera.position.y += dy;
    this.camera.position.z += dz;
    this.target.x += dx;
    this.target.y += dy;
    this.target.z += dz;
  }

  _syncAnglesFromCamera() {
    this._euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = this._euler.y;
    this.pitch = clamp(this._euler.x, -Math.PI * 0.48, Math.PI * 0.48);
  }

  _applyAngles() {
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        this._rmb = true;
        this._syncAnglesFromCamera();
        el.setPointerCapture?.(e.pointerId);
      } else if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        this._mmb = true;
        el.setPointerCapture?.(e.pointerId);
      } else if (e.button === 0) {
        this._lmb = true;
        el.setPointerCapture?.(e.pointerId);
      }
      this._lastX = e.clientX;
      this._lastY = e.clientY;
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) this._rmb = false;
      if (e.button === 1) this._mmb = false;
      if (e.button === 0) { this._lmb = false; this._mmb = false; }
    });

    window.addEventListener('pointermove', (e) => {
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;

      if (this._rmb) {
        // UNREAL FREE-LOOK: rotate camera smoothly in-place & keep orbit target projected ahead!
        const dist = Math.max(0.5, this.camera.position.distanceTo(this.target));
        this.yaw   -= dx * this.lookSens;
        this.pitch  = clamp(this.pitch - dy * this.lookSens, -Math.PI * 0.48, Math.PI * 0.48);
        this._applyAngles();
        this._fwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.target.copy(this.camera.position).addScaledVector(this._fwd, dist);
      } else if (this._mmb) {
        // UNREAL VIEWPORT PAN: slide camera & target in camera right/up plane!
        const dist = Math.max(0.4, this.camera.position.distanceTo(this.target));
        const scale = dist * this.panSens;
        this._right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
        const camUp = this._tmp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
        this.camera.position.addScaledVector(this._right, -dx * scale);
        this.camera.position.addScaledVector(camUp,        dy * scale);
        this.target.addScaledVector(this._right,          -dx * scale);
        this.target.addScaledVector(camUp,                 dy * scale);
      } else if (this._lmb) {
        // SMOOTH ORBIT AROUND FOCUS TARGET (Alt+LMB or LMB Drag!)
        const offset = this._tmp.copy(this.camera.position).sub(this.target);
        const radius = Math.max(0.35, offset.length());
        let theta = Math.atan2(offset.x, offset.z);
        let phi = Math.acos(clamp(offset.y / radius, -1, 1));

        theta -= dx * this.orbitSens;
        phi = clamp(phi - dy * this.orbitSens, 0.06, Math.PI - 0.08);

        offset.set(
          radius * Math.sin(phi) * Math.sin(theta),
          radius * Math.cos(phi),
          radius * Math.sin(phi) * Math.cos(theta)
        );
        this.camera.position.copy(this.target).add(offset);
        this.camera.lookAt(this.target);
        this._syncAnglesFromCamera();
      }
    });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this._rmb) {
        // UNREAL FEATURE: Scroll Wheel while Right-Clicking adjusts Camera Fly Speed!
        const factor = e.deltaY < 0 ? 1.18 : 0.85;
        this.flySpeed = clamp(this.flySpeed * factor, 0.5, 45.0);
        if (this.onSpeedChange) this.onSpeedChange(this.flySpeed);
      } else {
        // Smooth exponential dolly zoom toward focus target!
        const offset = this._tmp.copy(this.camera.position).sub(this.target);
        const dist = offset.length();
        const nextDist = clamp(dist * Math.exp(e.deltaY * 0.0012), 0.32, 90.0);
        offset.setLength(nextDist);
        this.camera.position.copy(this.target).add(offset);
      }
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      this._keys[e.code] = true;
      if (e.code === 'KeyF' && this._focusCallback && !this._rmb) {
        this._focusCallback();
      }
    });
    window.addEventListener('keyup', (e) => {
      this._keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      this._rmb = this._lmb = this._mmb = false;
      this._keys = {};
    });
  }

  update(rawDt) {
    // UNREAL WASD + Q/E FREE-FLY (active whenever Right Mouse Button is held!)
    if (this._rmb) {
      const fwdIn   = (this._keys['KeyW'] || this._keys['ArrowUp'] ? 1 : 0) - (this._keys['KeyS'] || this._keys['ArrowDown'] ? 1 : 0);
      const rightIn = (this._keys['KeyD'] || this._keys['ArrowRight'] ? 1 : 0) - (this._keys['KeyA'] || this._keys['ArrowLeft'] ? 1 : 0);
      const upIn    = (this._keys['KeyE'] ? 1 : 0) - (this._keys['KeyQ'] ? 1 : 0);

      if (fwdIn !== 0 || rightIn !== 0 || upIn !== 0) {
        const boost = (this._keys['ShiftLeft'] || this._keys['ShiftRight']) ? 2.5 : 1.0;
        const step = this.flySpeed * boost * rawDt;
        this._fwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        this._right.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();

        this._tmp.set(0, 0, 0)
          .addScaledVector(this._fwd,   fwdIn * step)
          .addScaledVector(this._right, rightIn * step)
          .addScaledVector(this._up,    upIn * step);

        this.camera.position.add(this._tmp);
        this.target.add(this._tmp);
      }
    }
  }
}
