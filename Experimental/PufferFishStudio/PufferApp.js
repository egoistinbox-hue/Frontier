import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { loadPufferGeometries } from './PufferRigAndInflation.js?v=20261210b';
import { CoastalCausewayWorld, CoastalTruck } from './CoastalCausewayAndTruck.js?v=20261210b';
import { PufferHazardManager } from './PufferHazardSystems.js?v=20261210b';
import { AnglerFishManager } from './AnglerFishRigAndAI.js?v=20261210b';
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
const clearSkyColor = new THREE.Color(0x9bd2f2);
const smokeSkyColor = new THREE.Color(0x1f252e);
const blackoutSkyColor = new THREE.Color(0x060b16);
scene.background = clearSkyColor.clone();
const baseFog = new THREE.FogExp2(0x9bd2f2, 0.0042);
scene.fog = baseFog;

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.2, 340);
camera.position.set(42, 12, 16);

const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x165a73, 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff6e0, 2.45);
sun.position.set(55, 78, 42);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 210;
sun.shadow.camera.left = -65;
sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65;
sun.shadow.camera.bottom = -65;
sun.shadow.bias = -0.0005;
scene.add(sun);

const world = new CoastalCausewayWorld(scene);
const truck = new CoastalTruck(scene, world.roadRadius);
const anglerMgr = new AnglerFishManager(scene, world, truck);
const ueCam = new UnrealCameraController(camera, canvas);

let hazards = null;
let cameraMode = 'TRUCK_CHASE'; // TRUCK_CHASE | WHEEL_CLOSE | ANGLER_CLOSE | AERIAL | FREE_UE5
let timeScale = 1.0;
let paused = false;

const smoothCamPos = new THREE.Vector3(42, 12, 16);
const smoothLookAt = new THREE.Vector3(35, 1.5, 0);

// HUD elements
const hudSpeed = document.getElementById('hud-speed');
const hudHull = document.getElementById('hud-hull');
const hudVis = document.getElementById('hud-vis');
const hudSpikes = document.getElementById('hud-spikes');
const hudExplosions = document.getElementById('hud-explosions');
const hudSmokes = document.getElementById('hud-smokes');
const hudFlashes = document.getElementById('hud-flashes');
const hudEvent = document.getElementById('hud-event');
const loadingBanner = document.getElementById('loading-banner');
const smokeOverlay = document.getElementById('smoke-overlay');
const flashOverlay = document.getElementById('flash-overlay');
const tireEls = {
  FL: document.getElementById('tire-FL'),
  FR: document.getElementById('tire-FR'),
  RL: document.getElementById('tire-RL'),
  RR: document.getElementById('tire-RR'),
};

function setCamMode(mode) {
  cameraMode = mode;
  ueCam.enabled = (mode === 'FREE_UE5');
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === mode);
  });
  if (mode === 'FREE_UE5') {
    ueCam.focusOn(truck.group.position, 14);
  }
}

async function init() {
  try {
    const geos = await loadPufferGeometries('./puffer_meshes.bin?v=20261210b');
    hazards = new PufferHazardManager(scene, world, truck, geos);

    if (loadingBanner) {
      loadingBanner.textContent = 'Reef Hazard Level Loaded — Puffer Fish (Explode/Smoke/Spikes) + Angler Fish (Lure/Flash Grenade/Blackout/Lunge)';
      setTimeout(() => loadingBanner.classList.add('fade'), 3800);
    }

    // Puffer Fish triggers
    document.getElementById('btn-trig-explode').onclick = () => hazards.triggerMechanicAhead('EXPLODE');
    document.getElementById('btn-trig-smoke').onclick = () => hazards.triggerMechanicAhead('SMOKE_CLOUD');
    document.getElementById('btn-trig-spikes').onclick = () => hazards.triggerMechanicAhead('SPIKE_BARRAGE');

    // Angler Fish triggers
    document.getElementById('btn-angler-flash').onclick = () => anglerMgr.triggerAnglerAhead('FLASH_GRENADE');
    document.getElementById('btn-angler-blackout').onclick = () => anglerMgr.triggerAnglerAhead('BLACKOUT_FLASH');
    document.getElementById('btn-angler-lunge').onclick = () => anglerMgr.triggerAnglerAhead('JAW_LUNGE');

    document.getElementById('btn-repair-tires').onclick = () => {
      truck.repairAllTires();
      hazards.clearRoadSpikes();
      hazards.stats.lastEvent = 'Pit Stop Complete — All 4 Tires Replaced (35 PSI) & Spikes Cleared!';
    };

    const modeSel = document.getElementById('sel-mode');
    modeSel.onchange = () => hazards.setGlobalMode(modeSel.value);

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

    window.addEventListener('keydown', (e) => {
      if (!hazards) return;
      if (e.code === 'KeyF' && cameraMode === 'FREE_UE5') ueCam.focusOn(truck.group.position, 12);
      else if (e.code === 'Digit1') hazards.triggerMechanicAhead('EXPLODE');
      else if (e.code === 'Digit2') hazards.triggerMechanicAhead('SMOKE_CLOUD');
      else if (e.code === 'Digit3') hazards.triggerMechanicAhead('SPIKE_BARRAGE');
      else if (e.code === 'Digit4') anglerMgr.triggerAnglerAhead('FLASH_GRENADE');
      else if (e.code === 'Digit5') anglerMgr.triggerAnglerAhead('BLACKOUT_FLASH');
      else if (e.code === 'Digit6') anglerMgr.triggerAnglerAhead('JAW_LUNGE');
      else if (e.code === 'KeyR') {
        truck.repairAllTires();
        hazards.clearRoadSpikes();
      }
    });

    setCamMode('TRUCK_CHASE');
  } catch (err) {
    console.error(err);
    if (loadingBanner) loadingBanner.textContent = `Load error: ${err.message}`;
  }
}

function updateCamera(dt) {
  if (cameraMode === 'FREE_UE5') {
    ueCam.update(dt);
    return;
  }

  const tp = truck.group.position;
  const fwd = new THREE.Vector3(-Math.sin(truck.angle), 0, Math.cos(truck.angle));
  const right = new THREE.Vector3(Math.cos(truck.angle), 0, Math.sin(truck.angle));
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  if (cameraMode === 'TRUCK_CHASE') {
    desiredPos.copy(tp).addScaledVector(fwd, -12.5).addScaledVector(right, 3.2).add(new THREE.Vector3(0, 5.2, 0));
    desiredLook.copy(tp).addScaledVector(fwd, 6.5).add(new THREE.Vector3(0, 1.4, 0));
  } else if (cameraMode === 'WHEEL_CLOSE') {
    desiredPos.copy(tp).addScaledVector(fwd, 3.6).addScaledVector(right, 4.6).add(new THREE.Vector3(0, 1.45, 0));
    desiredLook.copy(tp).add(new THREE.Vector3(0, 0.85, 0));
  } else if (cameraMode === 'ANGLER_CLOSE') {
    // Focus close on the nearest Angler Fish bot & its glowing bioluminescent lure!
    let nearest = anglerMgr.anglers[0];
    let bestD = Infinity;
    for (const a of anglerMgr.anglers) {
      const d = a.rig.root.position.distanceTo(tp);
      if (d < bestD) { bestD = d; nearest = a; }
    }
    const ap = nearest.rig.root.position;
    const toTruck = tp.clone().sub(ap).setY(0).normalize();
    const side = new THREE.Vector3(toTruck.z, 0, -toTruck.x);
    desiredPos.copy(ap).addScaledVector(toTruck, 5.4).addScaledVector(side, 3.0).add(new THREE.Vector3(0, 1.5, 0));
    desiredLook.copy(ap).add(new THREE.Vector3(0, 0.2, 0));
  } else if (cameraMode === 'AERIAL') {
    desiredPos.copy(tp).addScaledVector(fwd, -16).add(new THREE.Vector3(0, 26, 0));
    desiredLook.copy(tp).addScaledVector(fwd, 5);
  }

  const k = 1 - Math.exp(-dt * 5.4);
  smoothCamPos.lerp(desiredPos, k);
  smoothLookAt.lerp(desiredLook, k * 1.15);

  const shake = world.cameraShake * 0.52;
  camera.position.copy(smoothCamPos);
  if (shake > 0.01) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(smoothLookAt);
}

let lastT = performance.now();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const rawDt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;

  const dt = paused ? 0 : rawDt * timeScale;
  elapsed += dt;

  if (dt > 0) {
    world.update(dt, elapsed);
    truck.update(dt);
    if (hazards) hazards.update(dt, elapsed);
    anglerMgr.update(dt);
  }

  // Dynamic environment effects: Puffer Smoke Cloud + Angler Abyssal Blackout + Angler Flashbang White-Out!
  const sm = truck.inSmokeIntensity;
  const bk = anglerMgr.blackoutIntensity;
  const fl = anglerMgr.screenFlashIntensity;

  scene.background.copy(clearSkyColor)
    .lerp(smokeSkyColor, sm * 0.82)
    .lerp(blackoutSkyColor, bk * 0.92);
  baseFog.color.copy(scene.background);
  baseFog.density = 0.0042 + sm * 0.032 + bk * 0.018;

  // Dim ambient sunlight during Angler Abyssal Blackout so ONLY the glowing bioluminescent lures & headlights shine!
  sun.intensity = 2.45 * (1.0 - bk * 0.86);
  hemi.intensity = 0.95 * (1.0 - bk * 0.72);
  // Brighten truck headlights automatically inside blackout OR smoke!
  const beamBoost = Math.max(sm, bk);
  for (const b of truck.headlightBeams) b.material.opacity = 0.09 + beamBoost * 0.38;

  if (smokeOverlay) smokeOverlay.style.opacity = (sm * 0.62).toFixed(2);
  if (flashOverlay) {
    // Sharp blinding white-cyan flashbang wash that smoothly decays!
    const op = Math.min(0.95, fl * fl * 1.15);
    flashOverlay.style.opacity = op.toFixed(3);
  }
  // Subtle disorientation blur right after flashbang detonation!
  canvas.style.filter = fl > 0.15 ? `blur(${(fl * 5.5).toFixed(1)}px) brightness(${(1 + fl * 0.55).toFixed(2)})` : 'none';

  updateCamera(rawDt);
  renderer.render(scene, camera);

  // Update HUD telemetry & 4-Tire Pressure Monitor
  hudSpeed.textContent = `${(truck.speed * 3.6).toFixed(0)} km/h`;
  hudHull.textContent = `${Math.round(truck.hull)}%`;

  if (fl > 0.25) {
    hudVis.textContent = 'FLASH-BLINDED!!';
    hudVis.style.color = '#80ffff';
  } else if (sm > 0.25) {
    hudVis.textContent = 'SMOKE OBSCURED!';
    hudVis.style.color = '#b388ff';
  } else if (bk > 0.25) {
    hudVis.textContent = 'ABYSSAL BLACKOUT!';
    hudVis.style.color = '#7b8cff';
  } else if (anglerMgr.lurePullActive) {
    hudVis.textContent = 'LURE PULLING!';
    hudVis.style.color = '#ffd24c';
  } else {
    hudVis.textContent = 'CLEAR';
    hudVis.style.color = '#7ef5b4';
  }

  for (const t of truck.tires) {
    const el = tireEls[t.id];
    if (!el) continue;
    el.classList.toggle('flat', t.punctured);
    el.textContent = t.punctured ? `${t.id}: FLAT! (${Math.round(t.psi)})` : `${t.id}: ${Math.round(t.psi)} PSI`;
  }

  if (hazards) {
    hudExplosions.textContent = `${hazards.stats.explosions}`;
    hudSmokes.textContent = `${hazards.stats.smokeClouds}`;
    hudSpikes.textContent = `${hazards.roadSpikes.length} live / ${hazards.stats.tiresPunctured} flats`;
    hudFlashes.textContent = `${anglerMgr.stats.flashesTriggered} / ${anglerMgr.stats.jawLunges}`;
    hudEvent.textContent = anglerMgr.stats.lastEvent && (fl > 0.05 || bk > 0.05 || anglerMgr.lurePullActive)
      ? anglerMgr.stats.lastEvent
      : hazards.stats.lastEvent;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
animate();
