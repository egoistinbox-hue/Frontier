import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { createEagleMaterialLibrary } from './EagleMaterials.js?v=20261210b';
import { loadEagleRig } from './EagleRigAndFeathers.js?v=20261210b';
import { CanyonWorld, CanyonVehicle } from './CanyonWorldAndVehicle.js?v=20261210b';
import { EaglePredatorAI } from './EaglePredatorAI.js?v=20261210b';
import { UnrealCameraController } from './UnrealCameraController.js?v=20261210b';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8dcf0);
scene.fog = new THREE.FogExp2(0xd8c3ab, 0.0044);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 420);
camera.position.set(8, 39, 9);

const hemi = new THREE.HemisphereLight(0xd9ecff, 0x9c5a3c, 0.96);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff1d6, 2.55);
sun.position.set(68, 96, 46);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 240;
sun.shadow.camera.left = -85;
sun.shadow.camera.right = 85;
sun.shadow.camera.top = 85;
sun.shadow.camera.bottom = -85;
sun.shadow.bias = -0.0005;
scene.add(sun);

const rimLight = new THREE.DirectionalLight(0x88b8ff, 0.65);
rimLight.position.set(-60, 42, -55);
scene.add(rimLight);

const sunDisc = new THREE.Mesh(
  new THREE.SphereGeometry(7.5, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff4cc })
);
sunDisc.position.set(140, 175, 95);
scene.add(sunDisc);

const matLib = createEagleMaterialLibrary('golden');
const world = new CanyonWorld(scene, matLib.mats.canyonRock);
const vehicle = new CanyonVehicle(scene, world.roadRadius);
const ueCam = new UnrealCameraController(camera, canvas);

let eagleRig = null;
let eagleAI = null;
let cameraMode = 'EAGLE_CHASE'; // EAGLE_CHASE | FEATHER_CLOSE | PEAK_LOOKOUT | TRUCK_CHASE | FREE_UE5
let timeScale = 1.0;
let paused = false;

const smoothCamPos = new THREE.Vector3(7.5, 38.8, 8.5);
const smoothLookAt = new THREE.Vector3(0, 36.8, 0);

const hudState = document.getElementById('hud-state');
const hudAlt = document.getElementById('hud-alt');
const hudSpeed = document.getElementById('hud-speed');
const hudPayload = document.getElementById('hud-payload');
const hudHull = document.getElementById('hud-hull');
const hudSlams = document.getElementById('hud-slams');
const hudRocks = document.getElementById('hud-rocks');
const hudFeathers = document.getElementById('hud-feathers');
const hudEvent = document.getElementById('hud-event');
const hudStatus = document.getElementById('loading-banner');

function setCamMode(mode) {
  cameraMode = mode;
  ueCam.enabled = (mode === 'FREE_UE5');
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === mode);
  });
  if (mode === 'FREE_UE5' && eagleAI) {
    ueCam.focusOn(eagleAI.position, 10);
  }
}

async function init() {
  try {
    eagleRig = await loadEagleRig(matLib, './eagle_meshes.bin?v=20261210b');
    scene.add(eagleRig.root);
    eagleAI = new EaglePredatorAI(eagleRig, world, vehicle, scene);

    const fCount = eagleRig.featherCoat.totalInstancedFeathers;
    if (hudFeathers) hudFeathers.textContent = `${fCount.toLocaleString()} live GPU plumes`;
    if (hudStatus) {
      hudStatus.textContent = `Eagle Perched on Mountain Peak • ${fCount.toLocaleString()} Animated Flat-Color Feathers Active`;
      setTimeout(() => hudStatus.classList.add('fade'), 3600);
    }

    document.getElementById('btn-claw-slam').onclick = () => eagleAI.triggerClawSlam();
    document.getElementById('btn-rock-drop').onclick = () => eagleAI.triggerRockDrop(1);
    document.getElementById('btn-rock-barrage').onclick = () => eagleAI.triggerRockDrop(3);
    document.getElementById('btn-stoop-dive').onclick = () => eagleAI.triggerStoopDiveShowcase();
    document.getElementById('btn-perch').onclick = () => eagleAI.returnToMountainPerch();
    document.getElementById('btn-soar').onclick = () => eagleAI.returnToHighSoar();
    document.getElementById('btn-repair').onclick = () => vehicle.repairFull();

    const btnAuto = document.getElementById('btn-auto');
    btnAuto.onclick = () => {
      eagleAI.autoAttackEnabled = !eagleAI.autoAttackEnabled;
      btnAuto.textContent = eagleAI.autoAttackEnabled ? 'Auto-Hunt AI: ON' : 'Auto-Hunt AI: OFF';
      btnAuto.classList.toggle('active', eagleAI.autoAttackEnabled);
    };

    const btnSlow = document.getElementById('btn-slowmo');
    btnSlow.onclick = () => {
      timeScale = timeScale < 0.8 ? 1.0 : 0.35;
      btnSlow.textContent = timeScale < 0.8 ? 'Slow-Mo: 0.35x' : 'Speed: 1.0x';
      btnSlow.classList.toggle('active', timeScale < 0.8);
    };

    const btnPause = document.getElementById('btn-pause');
    btnPause.onclick = () => {
      paused = !paused;
      btnPause.textContent = paused ? 'Resume' : 'Pause';
      btnPause.classList.toggle('active', paused);
    };

    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.onclick = () => setCamMode(btn.dataset.cam);
    });

    const themeSel = document.getElementById('sel-theme');
    themeSel.onchange = () => matLib.applyTheme(themeSel.value);

    window.addEventListener('keydown', (e) => {
      if (!eagleAI) return;
      if (e.code === 'KeyF' && cameraMode === 'FREE_UE5') ueCam.focusOn(eagleAI.position, 10);
      else if (e.code === 'Digit1') eagleAI.triggerClawSlam();
      else if (e.code === 'Digit2') eagleAI.triggerRockDrop(1);
      else if (e.code === 'Digit3') eagleAI.returnToHighSoar();
      else if (e.code === 'Digit4') eagleAI.returnToMountainPerch();
      else if (e.code === 'Digit5') eagleAI.triggerStoopDiveShowcase();
    });

    setCamMode('EAGLE_CHASE');
  } catch (err) {
    console.error(err);
    if (hudStatus) hudStatus.textContent = `Load error: ${err.message}`;
  }
}

function updateCamera(dt) {
  if (!eagleAI) return;
  if (cameraMode === 'FREE_UE5') {
    ueCam.update(dt);
    return;
  }

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  if (cameraMode === 'EAGLE_CHASE') {
    const fwd = new THREE.Vector3(Math.sin(eagleAI.yaw), 0, Math.cos(eagleAI.yaw));
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    if (eagleAI.state === 'PERCH_WAIT' || eagleAI.state === 'PERCH_LANDING') {
      // Heroic dramatic over-the-shoulder mountain lookout framing (Eagle perched in foreground, prey road below!)
      desiredPos.copy(eagleAI.position)
        .addScaledVector(fwd, -5.8)
        .addScaledVector(right, 4.4)
        .add(new THREE.Vector3(0, 2.2, 0));
      desiredLook.copy(eagleAI.position).lerp(vehicle.group.position, 0.20).add(new THREE.Vector3(0, -0.3, 0));
    } else {
      desiredPos.copy(eagleAI.position)
        .addScaledVector(fwd, -13.5)
        .addScaledVector(right, 4.8)
        .add(new THREE.Vector3(0, 4.8, 0));
      desiredLook.copy(eagleAI.position);
      if (eagleAI.state === 'CLAW_APPROACH_DIVE' || eagleAI.state === 'ROCK_CARRY_INTERCEPT' || eagleAI.state === 'STOOP_SHOWCASE') {
        desiredLook.lerp(vehicle.group.position, 0.34);
      } else if (eagleAI.state === 'CLAW_CARRY_TO_CLIFF' && eagleAI.targetCliff) {
        desiredLook.lerp(eagleAI.targetCliff.point, 0.30);
      }
    }
  } else if (cameraMode === 'FEATHER_CLOSE') {
    const t = performance.now() * 0.00042;
    const fwd = new THREE.Vector3(Math.sin(eagleAI.yaw), 0, Math.cos(eagleAI.yaw));
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    desiredPos.copy(eagleAI.position)
      .addScaledVector(fwd, Math.cos(t) * 5.2 + 0.8)
      .addScaledVector(right, Math.sin(t) * 5.2)
      .add(new THREE.Vector3(0, 1.7 + Math.sin(t * 0.7) * 0.7, 0));
    desiredLook.copy(eagleAI.position).add(new THREE.Vector3(0, 0.15, 0));
  } else if (cameraMode === 'PEAK_LOOKOUT') {
    const p = eagleAI.perchRootPos;
    desiredPos.set(p.x + 8.5, p.y + 3.2, p.z + 8.5);
    desiredLook.copy(eagleAI.position).lerp(p, 0.45);
  } else if (cameraMode === 'TRUCK_CHASE') {
    const vPos = vehicle.group.position;
    const vFwd = vehicle.velocity.lengthSq() > 1
      ? vehicle.velocity.clone().setY(0).normalize()
      : new THREE.Vector3(-Math.sin(vehicle.angle), 0, Math.cos(vehicle.angle));
    desiredPos.copy(vPos).addScaledVector(vFwd, -13.5).add(new THREE.Vector3(0, 5.2, 0));
    desiredLook.copy(vPos).lerp(eagleAI.position, 0.38).add(new THREE.Vector3(0, 1.5, 0));
  }

  desiredPos.y = Math.max(2.2, desiredPos.y);
  const k = 1 - Math.exp(-dt * 4.5);
  smoothCamPos.lerp(desiredPos, k);
  smoothLookAt.lerp(desiredLook, k * 1.12);

  const shake = world.cameraShake * 0.48;
  camera.position.copy(smoothCamPos);
  if (shake > 0.01) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(smoothLookAt);
}

let lastT = performance.now();
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const rawDt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;

  const dt = paused ? 0 : rawDt * timeScale;

  if (eagleAI && dt > 0) {
    eagleAI.update(dt);
    const talonPos = eagleAI.getTalonWorldPos();
    vehicle.update(dt, world, talonPos, eagleAI.yaw, (impactPos, cliffWall) => {
      eagleAI.stats.lastEvent = `DIRECT CLIFF CRASH on ${cliffWall ? cliffWall.id : 'Canyon Wall'}!`;
    });
    world.update(dt, vehicle, (impactPos, rockVel) => {
      vehicle.onRockHit(impactPos, rockVel);
      eagleAI.stats.rockHits += 1;
      eagleAI.stats.lastEvent = 'DIRECT BOULDER HIT on Expedition Truck!';
    });
  }

  updateCamera(rawDt);
  renderer.render(scene, camera);

  if (eagleAI) {
    hudState.textContent = eagleAI.state.replace(/_/g, ' ');
    hudAlt.textContent = `${eagleAI.position.y.toFixed(1)} m`;
    hudSpeed.textContent = `${(eagleAI.velocity.length() * 3.6).toFixed(0)} km/h`;
    hudPayload.textContent = vehicle.state === 'GRABBED'
      ? '4x4 TRUCK (CLAMPED)'
      : eagleAI.carriedBoulder
        ? 'CANYON BOULDER'
        : eagleAI.state === 'PERCH_WAIT'
          ? 'MOUNTAIN CRAG'
          : 'NONE';
    hudHull.textContent = `${Math.round(vehicle.hull)}%`;
    hudSlams.textContent = `${eagleAI.stats.cliffSlams}`;
    hudRocks.textContent = `${eagleAI.stats.rockHits} / ${eagleAI.stats.rocksDropped}`;
    hudEvent.textContent = eagleAI.stats.lastEvent;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
animate();
