import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

export function createShowcaseController(camera, canvas, world, onStateChange) {
  let curWorld = world;
  let mode = 'orbit'; // 'orbit' | 'fly'
  let activeIndex = 0;
  let autoRotate = false;
  let flySpeedMult = 1.8;

  const target = new THREE.Vector3(0, 3.2, 0);
  const desiredTarget = new THREE.Vector3(0, 3.2, 0);
  let orbitYaw = 38 * (Math.PI / 180);
  let orbitPitch = 18 * (Math.PI / 180);
  let orbitDist = 15.2;
  let desiredYaw = orbitYaw;
  let desiredPitch = orbitPitch;
  let desiredDist = orbitDist;

  let flyYaw = 0;
  let flyPitch = -0.22;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const keys = new Set();

  function frameExhibit(idx, instant = false) {
    const ex = curWorld.exhibits[idx] || curWorld.exhibits[0];
    if (!ex) return;
    activeIndex = ex.index;

    if (curWorld.lineupMode && curWorld.lineupFocus) {
      const lf = curWorld.lineupFocus;
      desiredTarget.copy(lf.center);
      desiredYaw = (ex.spec.camYawDeg ?? 28) * (Math.PI / 180);
      const minPitch = lf.tier === 'all10' ? 24 : 18;
      desiredPitch = Math.max(minPitch, (ex.spec.camPitchDeg ?? 16)) * (Math.PI / 180);
      const widthMult = lf.tier === 'all10' ? 1.12 : 1.02;
      desiredDist = Math.max(48.0, (lf.totalWidth || 68) * widthMult);
    } else {
      desiredTarget.set(
        ex.x + ex.centerOffset.x,
        ex.centerOffset.y,
        ex.z + ex.centerOffset.z
      );
      desiredYaw = (ex.spec.camYawDeg ?? 36) * (Math.PI / 180);
      desiredPitch = (ex.spec.camPitchDeg ?? 18) * (Math.PI / 180);
      desiredDist = Math.max(8.5, (ex.radius || 5.2) * 2.45);
    }

    if (instant) {
      target.copy(desiredTarget);
      orbitYaw = desiredYaw;
      orbitPitch = desiredPitch;
      orbitDist = desiredDist;
      applyOrbitTransform();
    }
    if (onStateChange) onStateChange();
  }

  function applyOrbitTransform() {
    const cp = Math.cos(orbitPitch);
    const sp = Math.sin(orbitPitch);
    const sy = Math.sin(orbitYaw);
    const cy = Math.cos(orbitYaw);
    camera.position.set(
      target.x + orbitDist * cp * sy,
      Math.max(0.6, target.y + orbitDist * sp),
      target.z + orbitDist * cp * cy
    );
    camera.lookAt(target);
  }

  function setMode(nextMode) {
    if (nextMode !== 'orbit' && nextMode !== 'fly') return;
    if (mode === nextMode) return;
    mode = nextMode;
    if (mode === 'fly') {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      flyYaw = Math.atan2(-fwd.x, -fwd.z);
      flyPitch = Math.asin(THREE.MathUtils.clamp(fwd.y, -0.95, 0.95));
    } else {
      frameExhibit(activeIndex, false);
    }
    if (onStateChange) onStateChange();
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.button !== 2) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (mode === 'orbit') {
      desiredYaw -= dx * 0.0072;
      desiredPitch = THREE.MathUtils.clamp(desiredPitch + dy * 0.0062, -0.25, 1.32);
    } else {
      flyYaw -= dx * 0.0042;
      flyPitch = THREE.MathUtils.clamp(flyPitch - dy * 0.0042, -1.42, 1.42);
    }
  }

  function onPointerUp() {
    dragging = false;
  }

  function onWheel(e) {
    e.preventDefault();
    if (mode === 'orbit') {
      const factor = e.deltaY > 0 ? 1.10 : 0.91;
      desiredDist = THREE.MathUtils.clamp(desiredDist * factor, 4.2, 380.0);
    } else {
      flySpeedMult = THREE.MathUtils.clamp(flySpeedMult * (e.deltaY > 0 ? 0.88 : 1.14), 0.3, 6.0);
      if (onStateChange) onStateChange();
    }
  }

  function onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'v') setMode(mode === 'orbit' ? 'fly' : 'orbit');
    else if (k === 'r') {
      autoRotate = !autoRotate;
      if (onStateChange) onStateChange();
    } else if (e.key === 'ArrowRight' || k === ']') {
      frameExhibit((activeIndex + 1) % curWorld.exhibits.length, false);
    } else if (e.key === 'ArrowLeft' || k === '[') {
      frameExhibit((activeIndex - 1 + curWorld.exhibits.length) % curWorld.exhibits.length, false);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(dt) {
    const dtClamped = Math.min(dt, 0.06);
    if (mode === 'orbit') {
      if (autoRotate && !dragging) {
        desiredYaw += dtClamped * 0.34;
      }
      const k = 1.0 - Math.exp(-dtClamped * 9.5);
      target.lerp(desiredTarget, k);
      orbitYaw += (desiredYaw - orbitYaw) * k;
      orbitPitch += (desiredPitch - orbitPitch) * k;
      orbitDist += (desiredDist - orbitDist) * k;
      applyOrbitTransform();
    } else {
      const euler = new THREE.Euler(flyPitch, flyYaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);

      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const move = new THREE.Vector3();
      if (keys.has('w') || keys.has('arrowup')) move.add(fwd);
      if (keys.has('s') || keys.has('arrowdown')) move.sub(fwd);
      if (keys.has('d')) move.add(right);
      if (keys.has('a')) move.sub(right);
      if (keys.has('e') || keys.has(' ')) move.y += 1;
      if (keys.has('q') || keys.has('c')) move.y -= 1;

      if (move.lengthSq() > 1e-6) {
        move.normalize();
        const boost = keys.has('shift') ? 2.6 : 1.0;
        camera.position.addScaledVector(move, dtClamped * 14.0 * flySpeedMult * boost);
        camera.position.y = Math.max(0.8, camera.position.y);
      }
    }
  }

  frameExhibit(0, true);

  return {
    update,
    frameExhibit,
    setMode,
    getMode: () => mode,
    getActiveIndex: () => activeIndex,
    getTarget: () => target,
    isAutoRotate: () => autoRotate,
    setAutoRotate(v) { autoRotate = !!v; if (onStateChange) onStateChange(); },
    getFlySpeedMult: () => flySpeedMult,
    setFlySpeedMult(v) { flySpeedMult = Number(v) || 1.8; },
    setWorld(nextWorld) {
      curWorld = nextWorld;
      frameExhibit(Math.min(activeIndex, curWorld.exhibits.length - 1), true);
    }
  };
}
