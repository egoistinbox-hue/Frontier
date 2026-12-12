import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { ForestCanyonWorld, CanyonRallyBuggy } from './ForestCanyonWorld.js';
import { GiantStagBeetle } from './StagBeetleRig.js';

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
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb8cde0);
  scene.fog = new THREE.Fog(0xb8cde0, 120, 320);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.25, 500);
  camera.position.set(22, 16, 26);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.49;

  // Sun-dappled forest canyon golden-afternoon lighting (makes glossy chitin clearcoat gleam!)
  const hemi = new THREE.HemisphereLight(0xdff0ff, 0x465238, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d4, 2.35);
  sun.position.set(55, 86, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sDim = 92;
  sun.shadow.camera.left = -sDim;
  sun.shadow.camera.right = sDim;
  sun.shadow.camera.top = sDim;
  sun.shadow.camera.bottom = -sDim;
  sun.shadow.camera.near = 15;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight(0x7eb6e6, 0.85);
  rimLight.position.set(-55, 28, -45);
  scene.add(rimLight);

  const world = new ForestCanyonWorld(scene);
  const buggy = new CanyonRallyBuggy(scene, world);
  const beetle = new GiantStagBeetle(scene, world);

  // Camera modes: 'boss_action' | 'chase_car' | 'free_orbit'
  let camMode = 'boss_action';
  let paused = false;
  let simTime = 0;
  const keys = { fwd: false, back: false, left: false, right: false, boost: false };

  const btnDrive = document.getElementById('btn-drive');
  const btnCam = document.getElementById('btn-cam');
  const btnCharge = document.getElementById('btn-charge');
  const btnFlip = document.getElementById('btn-flip');
  const btnLeap = document.getElementById('btn-leap');
  const btnStun = document.getElementById('btn-stun');
  const btnReset = document.getElementById('btn-reset');
  const btnPause = document.getElementById('btn-pause');

  function updateButtons() {
    if (btnDrive) {
      btnDrive.textContent = buggy.autoDemo ? 'Drive Buggy [M] (Auto)' : 'Drive Buggy [M] (PLAYER)';
      btnDrive.classList.toggle('active', !buggy.autoDemo);
    }
    if (btnCam) {
      const names = { boss_action: 'Cam: Boss Action [C]', chase_car: 'Cam: Chase Buggy [C]', free_orbit: 'Cam: Free Orbit [C]' };
      btnCam.textContent = names[camMode];
    }
    if (controlsHint) {
      controlsHint.textContent = buggy.autoDemo
        ? 'AUTO-DEMO ACTIVE: Press [M] to Drive Buggy yourself (WASD + Space Boost) · Trigger Attacks [1] Charge · [2] Clamp & Flip · [3] Elytra Leap · [4] Boulder Stun!'
        : 'PLAYER DRIVING BUGGY: W/S Throttle · A/D Steer · Space Turbo Boost · Bait Beetle Charge into Mossy Boulders to STUN it!';
    }
  }

  function cycleCam() {
    const order = ['boss_action', 'chase_car', 'free_orbit'];
    camMode = order[(order.indexOf(camMode) + 1) % order.length];
    if (camMode === 'free_orbit') {
      camera.position.set(beetle.pos.x + 16, 11, beetle.pos.z + 18);
      controls.target.set(beetle.pos.x, 3.2, beetle.pos.z + 2);
    }
    updateButtons();
  }

  function toggleDrive() {
    buggy.autoDemo = !buggy.autoDemo;
    if (!buggy.autoDemo) camMode = 'chase_car';
    updateButtons();
  }

  if (btnDrive) btnDrive.onclick = toggleDrive;
  if (btnCam) btnCam.onclick = cycleCam;
  if (btnCharge) btnCharge.onclick = () => beetle.triggerCharge(buggy.pos);
  if (btnFlip) btnFlip.onclick = () => beetle.triggerClampAndFlip(buggy);
  if (btnLeap) btnLeap.onclick = () => beetle.triggerElytraBuzzLeap(buggy.pos);
  if (btnStun) btnStun.onclick = () => beetle.triggerBoulderStun();
  if (btnReset) btnReset.onclick = () => buggy.resetPosition();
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
    if (e.code === 'Digit1') beetle.triggerCharge(buggy.pos);
    if (e.code === 'Digit2') beetle.triggerClampAndFlip(buggy);
    if (e.code === 'Digit3') beetle.triggerElytraBuzzLeap(buggy.pos);
    if (e.code === 'Digit4') beetle.triggerBoulderStun();
    if (e.code === 'KeyR') buggy.resetPosition();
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

  updateButtons();

  let lastNow = performance.now();
  const desiredPos = new THREE.Vector3();
  const desiredTgt = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!paused) {
      simTime += dt;
      buggy.update(simTime, dt, keys, beetle);
      beetle.update(simTime, dt, buggy);
    }

    if (camMode === 'boss_action') {
      const midX = (beetle.pos.x * 0.65 + buggy.pos.x * 0.35);
      const midZ = (beetle.pos.z * 0.65 + buggy.pos.z * 0.35);
      const midY = Math.max(beetle.pos.y * 0.55, buggy.pos.y * 0.45) + 3.0;
      const dist = Math.hypot(beetle.pos.x - buggy.pos.x, beetle.pos.z - buggy.pos.z);
      const radius = THREE.MathUtils.clamp(dist * 0.85 + 22, 26, 48);
      desiredPos.set(midX + Math.sin(simTime * 0.16) * radius, midY + 13.5, midZ + Math.cos(simTime * 0.16) * radius);
      desiredTgt.set(midX, midY, midZ);
      camera.position.lerp(desiredPos, Math.min(1, dt * 3.5));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 5.0));
    } else if (camMode === 'chase_car') {
      const fx = Math.sin(buggy.yaw), fz = Math.cos(buggy.yaw);
      desiredPos.set(buggy.pos.x - fx * 17, Math.max(6.5, buggy.pos.y + 8.5), buggy.pos.z - fz * 17);
      desiredTgt.set(buggy.pos.x * 0.6 + beetle.pos.x * 0.4, Math.max(2.2, buggy.pos.y + 1.5), buggy.pos.z * 0.6 + beetle.pos.z * 0.4);
      camera.position.lerp(desiredPos, Math.min(1, dt * 4.5));
      controls.target.lerp(desiredTgt, Math.min(1, dt * 6.0));
    }

    controls.update();
    renderer.render(scene, camera);

    if (stateBadge) {
      stateBadge.textContent = beetle.state.replace(/_/g, ' ');
    }
    if (telemetryEl) {
      telemetryEl.innerHTML = [
        `<span><b>Beetle Alt:</b> ${beetle.pos.y.toFixed(1)} m</span>`,
        `<span><b>Elytra:</b> ${(beetle.elytraOpen * 100).toFixed(0)}%</span>`,
        `<span><b>Charges:</b> ${beetle.chargesStarted}</span>`,
        `<span><b>Vehicle Flips:</b> ${beetle.flipsCompleted}</span>`,
        `<span><b>Buzz Leaps:</b> ${beetle.leapsCompleted}</span>`,
        `<span><b>Boulder Stuns:</b> ${beetle.boulderStuns}</span>`
      ].join('');
    }
  }

  requestAnimationFrame(animate);
}

init();
