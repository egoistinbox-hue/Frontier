import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

export class ShowcaseController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.target = new THREE.Vector3(-0.5, 2.2, -1.0);
    this.desiredTarget = this.target.clone();

    this.spherical = new THREE.Spherical();
    this.desiredSpherical = new THREE.Spherical();

    this.keys = new Set();
    this.isDragging = false;
    this.dragButton = 0;
    this.lastX = 0;
    this.lastY = 0;

    this.setPose(new THREE.Vector3(0.5, 6.2, 16.5), new THREE.Vector3(-0.5, 2.2, -1.0), true);
    this._bindEvents();
  }

  setPose(pos, target, immediate = false) {
    this.desiredTarget.copy(target);
    const offset = new THREE.Vector3().subVectors(pos, target);
    this.desiredSpherical.setFromVector3(offset);
    if (immediate) {
      this.target.copy(target);
      this.spherical.copy(this.desiredSpherical);
      this._applyTransform();
    }
  }

  _bindEvents() {
    const el = this.domElement;
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.dragButton = e.button;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      if (this.dragButton === 2 || e.shiftKey) {
        // Pan target
        const panScale = this.desiredSpherical.radius * 0.0014;
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
        this.desiredTarget.addScaledVector(right, -dx * panScale);
        this.desiredTarget.addScaledVector(up, dy * panScale);
      } else {
        // Orbit
        this.desiredSpherical.theta -= dx * 0.0055;
        this.desiredSpherical.phi = THREE.MathUtils.clamp(
          this.desiredSpherical.phi - dy * 0.0055,
          0.12,
          Math.PI * 0.49
        );
      }
    });

    const endDrag = (e) => {
      this.isDragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = 1 + Math.sign(e.deltaY) * 0.11;
      this.desiredSpherical.radius = THREE.MathUtils.clamp(
        this.desiredSpherical.radius * factor,
        1.4,
        38.0
      );
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _applyTransform() {
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }

  update(dt) {
    const moveSpeed = 6.5 * dt;
    if (this.keys.size > 0) {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() > 1e-6) fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.desiredTarget.addScaledVector(fwd, moveSpeed);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.desiredTarget.addScaledVector(fwd, -moveSpeed);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.desiredTarget.addScaledVector(right, moveSpeed);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.desiredTarget.addScaledVector(right, -moveSpeed);
      if (this.keys.has('KeyE')) this.desiredTarget.y += moveSpeed * 0.7;
      if (this.keys.has('KeyQ')) this.desiredTarget.y -= moveSpeed * 0.7;
    }

    const alpha = 1 - Math.exp(-8.5 * Math.min(dt, 0.1));
    this.target.lerp(this.desiredTarget, alpha);
    this.spherical.radius = THREE.MathUtils.lerp(this.spherical.radius, this.desiredSpherical.radius, alpha);
    this.spherical.phi = THREE.MathUtils.lerp(this.spherical.phi, this.desiredSpherical.phi, alpha);

    // Shortest-angle lerp for theta
    let dTheta = this.desiredSpherical.theta - this.spherical.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    this.spherical.theta += dTheta * alpha;

    this._applyTransform();
  }
}
