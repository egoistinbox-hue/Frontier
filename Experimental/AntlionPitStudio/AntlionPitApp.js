import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import {
  AntlionFunnelArena,
  GiantAntlionPredator,
  DesertFunnelBuggy,
  FUNNEL_RADIUS
} from './AntlionPitSystem.js';

function init() {
  const container = document.getElementById('viewport');
  const stateBadge = document.getElementById('state-badge');
  const controlsHint = document.getElementById('controls-hint');
  const telemetryEl = document.getElementById('hud-telemetry');

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6c89e);
  scene.fog = new THREE.Fog(0xe6c89e, 95, 250);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.25, 450);
  camera.position.set(0, 26, 46);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.48;

  // Blazing high-contrast desert lighting emphasizing steep crater walls & jaws
  const hemi = new THREE.HemisphereLight(0xfff3d8, 0x8f663a, 1.0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe9bf, 2.4);
  sun.position.set(48, 72, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sDim = 56;
  sun.shadow.camera.left = -sDim;
  sun.shadow.camera.right = sDim;
  sun.shadow.camera.top = sDim;
  sun.shadow.camera.bottom = -sDim;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 200;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const arena = new AntlionFunnelArena(scene);
  const antlion = new GiantAntlionPredator(scene);
  const buggy = new DesertFunnelBuggy(scene);

  let camMode = 'funnel_overview'; // 'funnel_overview' | 'chase_car' | 'pit_closeup'
  let paused = false;
  let simTime = 0;
  const keys = { fwd: false, back: false, left: false, right: false, boost: false };

  const btnDrive = document.getElementById('btn-drive');
  const btnCam = document.getElementById('btn-cam');
  const btnSpray = document.getElementById('btn-spray');
  const btnSnap = document.getElementById('btn-snap');
  const btnRim = document.getElementById('btn-rim');
  const btnPause = document.getElementById('btn-pause');

  function updateUI() {
    if (btnDrive) {
      btnDrive.textContent = buggy.autoDemo ? 'Drive Buggy [M] (Auto)' : 'Drive Buggy [M] (PLAYER)';
      btnDrive.classList.toggle('active', !buggy.autoDemo);
    }
    if (btnCam) {
      const names = {
        funnel_overview: 'Cam: Funnel Rim View [C]',
        chase_car: 'Cam: Chase Buggy [C]',
        pit_closeup: 'Cam: Free Pit Close-Up [C]'
      };
      btnCam.textContent = names[camMode];
    }
    if (controlsHint) {
      controlsHint.textContent = buggy.autoDemo
        ? 'AUTO-DEMO: Watch Wall-of-Death Rim Riding & Pit Snap Escape! Press [M] to Drive yourself (WASD + Space Turbo Boost) · [1] Sand Spray · [2] Pit Snap!'
        : 'PLAYER DRIVING: W/S Gas · A/D Steer · Hold [SPACE] Turbo Boost to ride the rim or tear free if the Antlion clamps you!';
    }
  }

  function cycleCam() {
    const order = ['funnel_overview', 'chase_car', 'pit_closeup'];
    camMode = order[(order.indexOf(camMode) + 1) % order.length];
    if (camMode === 'pit_closeup') {
      camera.position.set(16, 4, 16);
      controls.target.set(0, -10.5, 0);
    }
    updateUI();
  }

  function toggleDrive() {
    buggy.autoDemo = !buggy.autoDemo;
    if (!buggy.autoDemo) camMode = 'chase_car';
    updateUI();
  }

  if (btnDrive) btnDrive.onclick = toggleDrive;
  if (btnCam) btnCam.onclick = cycleCam;
  if (btnSpray) btnSpray.onclick = () => antlion.triggerSandSpray(buggy.pos);
  if (btnSnap) btnSnap.onclick = () => antlion.triggerPitSnap(buggy);
  if (btnRim) btnRim.onclick = () => buggy.resetRimRide();
  if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft') {
      if (e.code === 'Space') e.preventDefault();
      keys.boost = true;
    }
    if (e.code === 'KeyM') toggleDrive();
    if (e.code === 'KeyC') cycleCam();
    if (e.code === 'Digit1') antlion.triggerSandSpray(buggy.pos);
    if (e.code === 'Digit2') antlion.triggerPitSnap(buggy);
    if (e.code === 'KeyR') buggy.resetRimRide();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.fwd = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.back = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'Space' || e.code === 'ShiftLeft') keys.boost = false;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  updateUI();

  let lastNow = performance.now();
  const desiredPos = new THREE.Vector3();
  const desiredTgt = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!paused) {
      simTime += dt;
      const tremor = antlion.state === 'AMBUSH_LURK' ? 0.85 : 1.75;
      arena.update(simTime, dt, tremor);
      buggy.update(simTime, dt, keys);
      antlion.update(simTime, dt, buggy, keys);
    }

    if (camMode === 'funnel_overview') {
      desiredPos.set(Math.sin(simTime * 0.14) * 44, 24, Math.cos(simTime * 0.14) * 44);
      desiredTgt.set(buggy.pos.x * 0.25, -5.5, buggy.pos.z * 0.25);
      camera.position.lerp(desiredPos, Math.min(1, dt * 3.0));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 4.5));
    } else if (camMode === 'chase_car') {
      const fx = Math.sin(buggy.yaw), fz = Math.cos(buggy.yaw);
      desiredPos.set(buggy.pos.x - fx * 15, buggy.pos.y + 8.5, buggy.pos.z - fz * 15);
      desiredTgt.set(buggy.pos.x * 0.72, buggy.pos.y - 1.5, buggy.pos.z * 0.72);
      camera.position.lerp(desiredPos, Math.min(1, dt * 4.5));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 6.0));
    }

    controls.update();
    renderer.render(scene, camera);

    if (stateBadge) {
      stateBadge.textContent = antlion.clampingCar
        ? `PIT SNAP AMBUSH — ESCAPE ${(antlion.escapeMeter * 100).toFixed(0)}% (HOLD SPACE!)`
        : antlion.state.replace(/_/g, ' ');
    }
    if (telemetryEl) {
      const r = Math.hypot(buggy.pos.x, buggy.pos.z);
      telemetryEl.innerHTML = [
        `<span><b>Crater Radius:</b> ${r.toFixed(1)} / ${FUNNEL_RADIUS} m</span>`,
        `<span><b>Rim Speed:</b> ${buggy.tangentialSpeed.toFixed(1)} m/s</span>`,
        `<span><b>Sand Pull:</b> ${buggy.inwardPullG.toFixed(2)} G</span>`,
        `<span><b>Sand Sprays:</b> ${antlion.sandSpraysFired} (Hits: ${antlion.sprayKnockbacks})</span>`,
        `<span><b>Pit Snaps:</b> ${antlion.pitSnapsTriggered} (Escapes: ${antlion.escapesSucceeded})</span>`
      ].join('');
    }
  }

  requestAnimationFrame(animate);
}

init();
