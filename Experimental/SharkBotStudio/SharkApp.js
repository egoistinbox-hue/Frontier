import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { createSharkMaterials, createReefMaterials, createOceanSandTexture, createOceanEnvMap } from './SharkMaterials.js';
import { createUnderwaterUniforms, injectUnderwaterCaustics, createVolumetricGodRays, createSunlitOceanSurface } from './SharkEnvironmentVFX.js';
import { buildSharkBotRig } from './SharkRigAndSwim.js';
import { createSharkReefMaze, SEABED_Y, SURFACE_Y } from './SharkReefMaze.js';
import { createUnderwaterVehicleConvoy } from './SharkVehicles.js';
import { createSharkWolfpack } from './SharkPackAI.js';
import { createReefTickSwarm, buildReefTickRig } from './ReefTickBot.js';

const SEABED_SIZE = 240;
const SEABED_REPEATS = 18;
const SEABED_TILE = SEABED_SIZE / SEABED_REPEATS;

const container = document.getElementById('viewport');
const tagLayer = document.getElementById('tagLayer');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#062438');
scene.fog = new THREE.FogExp2('#062438', 0.011);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.08, 320);
camera.position.set(16, 14, -26);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, -1, 0);
controls.minDistance = 0.55;
controls.maxDistance = 85;
controls.update();

// Ocean Lighting
const hemiLight = new THREE.HemisphereLight(0x6ad6f5, 0x041624, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xc2f2ff, 2.25);
sunLight.position.set(18, 34, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 4;
sunLight.shadow.camera.far = 110;
const sd = 42;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0006;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x28d6ff, 0.9);
rimLight.position.set(-18, 6, -16);
scene.add(rimLight);

scene.environment = createOceanEnvMap(renderer, 'reef');

// =========================================================================
// 1. REAL-TIME GLSL OPTICAL CAUSTICS, VOLUMETRIC GOD-RAYS & OCEAN SURFACE!
// =========================================================================
const underwaterUniforms = createUnderwaterUniforms();

const seabedTex = createOceanSandTexture();
const seabedMat = new THREE.MeshStandardMaterial({
  map: seabedTex,
  roughness: 0.88,
  metalness: 0.06,
});
// Real-time shimmering dual-layer optical caustics projected onto seabed!
injectUnderwaterCaustics(seabedMat, underwaterUniforms, 1.15);

const seabed = new THREE.Mesh(new THREE.PlaneGeometry(SEABED_SIZE, SEABED_SIZE), seabedMat);
seabed.rotation.x = -Math.PI / 2;
seabed.position.y = SEABED_Y;
seabed.receiveShadow = true;
scene.add(seabed);

// Proper Volumetric Sunbeam God-Ray Light Curtains (zero hard cone edges!)
const godRays = createVolumetricGodRays(underwaterUniforms);
scene.add(godRays.group);

// Sparkling Sunlit Overhead Ocean Surface (Snell's-window wave shader!)
const oceanSurface = createSunlitOceanSurface(underwaterUniforms);
scene.add(oceanSurface);

// 3D Marine Snow / Suspended Plankton Field
const SNOW_COUNT = 560;
const SNOW_SPAN_X = 64;
const SNOW_SPAN_Z = 110;
const snowPos = new Float32Array(SNOW_COUNT * 3);
for (let i = 0; i < SNOW_COUNT; i++) {
  snowPos[i * 3]     = (Math.random() - 0.5) * SNOW_SPAN_X;
  snowPos[i * 3 + 1] = SEABED_Y + 0.5 + Math.random() * (SURFACE_Y - SEABED_Y - 1.2);
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_SPAN_Z;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: 0xbaf2ff, size: 0.10, transparent: true, opacity: 0.52, depthWrite: false });
const marineSnow = new THREE.Points(snowGeo, snowMat);
scene.add(marineSnow);

// =========================================================================
// 2. BUBBLE WAKE, RAM-IMPACT SILT BURSTS & TICK FUEL-SIPHON VFX
// =========================================================================
const vfxGroup = new THREE.Group();
scene.add(vfxGroup);

const bubbleGeo = new THREE.SphereGeometry(0.12, 7, 7);
const bubbleMatBase = new THREE.MeshPhysicalMaterial({ color: 0xdff9ff, roughness: 0.1, transparent: true, opacity: 0.65 });
const siltGeo = new THREE.DodecahedronGeometry(0.30, 0);
const siltMatBase = new THREE.MeshStandardMaterial({ color: 0x7bc8d9, roughness: 0.85, transparent: true, opacity: 0.72 });

const bubbles = [];
const impactBursts = [];

function spawnBubble(x, y, z, scale = 1.0, vx = 0, vz = 0, tintHex = 0xdff9ff) {
  if (bubbles.length > 280) return;
  const mat = bubbleMatBase.clone();
  mat.color.setHex(tintHex);
  const m = new THREE.Mesh(bubbleGeo, mat);
  m.position.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * 0.25);
  m.scale.setScalar(scale * (0.45 + Math.random() * 0.75));
  vfxGroup.add(m);
  bubbles.push({ mesh: m, mat, vx, vy: 0.65 + Math.random() * 0.85, vz, age: 0, maxAge: 1.2 + Math.random() * 0.75 });
}

function spawnImpactVfx(hitPoint, nx, nz, strength) {
  const count = Math.min(22, Math.floor(12 + strength));
  for (let i = 0; i < count; i++) {
    const isBubble = i % 2 === 0;
    const mat = (isBubble ? bubbleMatBase : siltMatBase).clone();
    if (isBubble) mat.color.setHex(0xe8fdff);
    const m = new THREE.Mesh(isBubble ? bubbleGeo : siltGeo, mat);
    m.position.set(
      hitPoint.x + (Math.random() - 0.5) * 0.9,
      hitPoint.y + (Math.random() - 0.5) * 0.7,
      hitPoint.z + (Math.random() - 0.5) * 0.9
    );
    m.scale.setScalar(isBubble ? (0.8 + Math.random() * 1.3) : (0.6 + Math.random() * 1.2));
    vfxGroup.add(m);
    const ang = Math.random() * Math.PI * 2;
    const spd = 2.2 + Math.random() * 5.2;
    impactBursts.push({
      mesh: m, mat,
      vx: nx * 2.5 + Math.cos(ang) * spd,
      vy: 1.4 + Math.random() * 3.8,
      vz: nz * 2.5 + Math.sin(ang) * spd,
      age: 0, maxAge: 0.95 + Math.random() * 0.65,
      isBubble,
    });
  }
}

function spawnTickVfx(pos, kind) {
  if (kind === 'siphon') {
    spawnBubble(pos.x, pos.y + 0.14, pos.z, 0.55, 0, 0, 0x22f3ff);
  } else if (kind === 'latch') {
    for (let i = 0; i < 4; i++) spawnBubble(pos.x, pos.y, pos.z, 0.75, (Math.random() - 0.5) * 2.0, (Math.random() - 0.5) * 2.0, 0xffb347);
  } else if (kind === 'shake') {
    for (let i = 0; i < 6; i++) spawnBubble(pos.x, pos.y, pos.z, 0.85, (Math.random() - 0.5) * 4.0, (Math.random() - 0.5) * 4.0, 0xbef8ff);
  }
}

// =========================================================================
// 3. BUILD WOLFPACK AMBUSH WORLD + REEF TICK SWARM + SOLO INSPECTORS!
// =========================================================================
const sharkMaterials = createSharkMaterials();
const reefMaterials = createReefMaterials();

// Inject real-time underwater caustics onto Giant Ambush Boulders, Canyon Walls & Sharks!
injectUnderwaterCaustics(reefMaterials.boulder, underwaterUniforms, 1.05);
injectUnderwaterCaustics(reefMaterials.canyonWall, underwaterUniforms, 0.85);
injectUnderwaterCaustics(sharkMaterials.hullTan, underwaterUniforms, 0.55);
injectUnderwaterCaustics(sharkMaterials.bellyLight, underwaterUniforms, 0.45);

let tickSwarm = null;
const reefMaze = createSharkReefMaze(reefMaterials);
const convoy = createUnderwaterVehicleConvoy(
  reefMaze,
  (hitPt, nx, nz, str) => {
    spawnImpactVfx(hitPt, nx, nz, str);
  },
  (vehicle) => {
    // Hydro-shock shake (SPACE or heavy swarm jolt) blasts ALL latched ticks off & triggers immediate thruster surge!
    if (tickSwarm) {
      const dropped = tickSwarm.shakeOffFromVehicle(vehicle, 99);
      vehicle.attachedTickCount = 0;
      vehicle.attachedTickDrag = 0;
      vehicle.staggerTimer = 0;
      vehicle.impVz = Math.max(0, vehicle.impVz);
      vehicle.speed = Math.max(vehicle.speed, vehicle.baseSpeed * 1.24);
      if (dropped > 0) {
        vehicle.joltBounceVel += 1.8;
        vehicle.joltRollVel += (Math.random() > 0.5 ? 1 : -1) * 3.2;
      }
    }
  }
);
// Inject subtle shimmering underwater caustics onto the Sub-Rover hull meshes!
convoy.root.traverse((obj) => {
  if (obj.isMesh && obj.material && obj.material.isMeshStandardMaterial) {
    injectUnderwaterCaustics(obj.material, underwaterUniforms, 0.52);
  }
});

const wolfpack = createSharkWolfpack(sharkMaterials, reefMaze, convoy, (bonkPos) => {
  spawnImpactVfx(bonkPos, 0, 0, 8.0);
});
tickSwarm = createReefTickSwarm(reefMaze, convoy, spawnTickVfx);

const wolfpackWorld = new THREE.Group();
wolfpackWorld.add(reefMaze.root, convoy.root, wolfpack.root, tickSwarm.root);
scene.add(wolfpackWorld);

// Solo Showcase Shark (for up-close turning / normal inspection)
const soloShark = buildSharkBotRig(sharkMaterials, { scale: 1.0, enableSpotLight: true });
soloShark.root.visible = false;
scene.add(soloShark.root);

// Solo Showcase Soccer-Ball-Sized Reef Leech-Tick Bot (mounted on a reef rock plinth for up-close inspection!)
const soloTickStage = new THREE.Group();
soloTickStage.visible = false;
const plinthGeo = new THREE.CylinderGeometry(0.65, 0.85, 0.25, 16);
const plinthMesh = new THREE.Mesh(plinthGeo, reefMaterials.boulder);
plinthMesh.position.y = -0.125;
plinthMesh.receiveShadow = true;
soloTickStage.add(plinthMesh);

// Scale-reference translucent soccer-ball outline ring (22cm diameter reference!)
const soloTickRig = buildReefTickRig(tickSwarm.sharedMats, 1.0);
soloTickStage.add(soloTickRig.root);
scene.add(soloTickStage);

// Projected HUD Role Tags for the 7 Wolfpack Sharks
const sharkTags = wolfpack.sharks.map((s) => {
  const el = document.createElement('div');
  el.className = 'shark-tag';
  el.innerHTML = `<span class="tag-cs">${s.callsign}</span> <span class="tag-st"></span>`;
  tagLayer.appendChild(el);
  return { el, stEl: el.querySelector('.tag-st'), shark: s };
});

// =========================================================================
// STUDIO STATE, MODES & CAMERAS
// =========================================================================
let studioMode = 'wolfpack'; // 'wolfpack' | 'soloTick' | 'soloTurn' | 'soloCruise'
let camMode = 'ambushChase'; // 'ambushChase' | 'roverClose' | 'overheadMaze' | 'sharkCam' | 'roverHood' | 'freeOrbit'
let speedMult = 1.0;
let showHeadlights = true;
let showRoleTags = true;
let showBubbles = true;
let soloAngle = 0;
let soloTickClock = 0;
let bubbleAccum = 0;

function setStudioMode(mode) {
  studioMode = mode;
  const isPack = (mode === 'wolfpack');
  wolfpackWorld.visible = isPack;
  soloShark.root.visible = (mode === 'soloTurn' || mode === 'soloCruise');
  soloTickStage.visible = (mode === 'soloTick');
  tagLayer.style.display = (isPack && showRoleTags) ? 'block' : 'none';

  if (isPack) {
    if (camMode === 'freeOrbit') camMode = 'ambushChase';
  } else if (mode === 'soloTick') {
    camMode = 'freeOrbit';
    soloTickStage.position.set(0, 0.2, 0);
    camera.position.set(0.76, 0.54, 0.62);
    controls.target.set(0, 0.36, 0.02);
    controls.update();
  } else {
    camMode = 'freeOrbit';
    soloShark.root.position.set(0, 0.4, 0);
    soloShark.root.rotation.set(0, 0, 0);
    soloShark.setHeadlightsEnabled(showHeadlights);
    soloShark.setHeadlightMode('patrol');
    if (mode === 'soloTurn') {
      camera.position.set(0, 14.0, 18.0);
      controls.target.set(0, 0.2, 0);
    } else {
      camera.position.set(7.2, 2.6, 6.8);
      controls.target.set(0, 0.4, 0);
    }
    controls.update();
  }
  document.querySelectorAll('[data-studio]').forEach(b => b.classList.toggle('active', b.dataset.studio === mode));
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === camMode));
}

function setCamMode(cm) {
  camMode = cm;
  document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === cm));
}

function setOceanMood(mood) {
  const cfg = {
    reef:  { bg: '#062438', fog: 0.0110, sun: 0xc2f2ff, sunInt: 2.25, hemiSky: 0x6ad6f5, hemiGnd: 0x041624, rim: 0x28d6ff, caustInt: 1.10, caustCol: 0x7cf3ff, rayInt: 0.45, rayCol: 0x88f4ff, exp: 1.12 },
    abyss: { bg: '#02101d', fog: 0.0150, sun: 0x4ca8e8, sunInt: 1.35, hemiSky: 0x1d5885, hemiGnd: 0x02070f, rim: 0x1a9fff, caustInt: 0.55, caustCol: 0x38bdf8, rayInt: 0.24, rayCol: 0x38bdf8, exp: 1.05 },
    night: { bg: '#020b12', fog: 0.0165, sun: 0x4de6c8, sunInt: 0.85, hemiSky: 0x103c4d, hemiGnd: 0x010408, rim: 0x10f5c4, caustInt: 0.35, caustCol: 0x22ffc8, rayInt: 0.16, rayCol: 0x22ffc8, exp: 1.00 },
  }[mood] || {};

  scene.background.set(cfg.bg);
  scene.fog.color.set(cfg.bg);
  scene.fog.density = cfg.fog;
  sunLight.color.setHex(cfg.sun);
  sunLight.intensity = cfg.sunInt;
  hemiLight.color.setHex(cfg.hemiSky);
  hemiLight.groundColor.setHex(cfg.hemiGnd);
  rimLight.color.setHex(cfg.rim);
  underwaterUniforms.uCausticIntensity.value = cfg.caustInt;
  underwaterUniforms.uCausticColor.value.setHex(cfg.caustCol);
  underwaterUniforms.uRayIntensity.value = cfg.rayInt;
  underwaterUniforms.uRayColor.value.setHex(cfg.rayCol);
  renderer.toneMappingExposure = cfg.exp;
  scene.environment = createOceanEnvMap(renderer, mood);
  document.querySelectorAll('[data-mood]').forEach(b => b.classList.toggle('active', b.dataset.mood === mood));
}

// Wire UI
document.querySelectorAll('[data-studio]').forEach(b => b.addEventListener('click', () => setStudioMode(b.dataset.studio)));
document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => setCamMode(b.dataset.cam)));
document.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => setOceanMood(b.dataset.mood)));

const speedSlider = document.getElementById('speedSlider');
const speedVal = document.getElementById('speedVal');
if (speedSlider) {
  speedSlider.addEventListener('input', () => {
    speedMult = parseFloat(speedSlider.value);
    soloShark.state.speedScale = speedMult;
    if (speedVal) speedVal.textContent = speedMult.toFixed(2) + '×';
  });
}

const flexSlider = document.getElementById('flexSlider');
const flexVal = document.getElementById('flexVal');
if (flexSlider) {
  flexSlider.addEventListener('input', () => {
    const fv = parseFloat(flexSlider.value);
    wolfpack.setFlexScale(fv);
    soloShark.state.flexScale = fv;
    if (flexVal) flexVal.textContent = fv.toFixed(2) + '×';
  });
}

const btnDrive = document.getElementById('btnPlayerDrive');
if (btnDrive) {
  btnDrive.addEventListener('click', () => {
    const next = !convoy.isPlayerControl;
    convoy.setPlayerControl(next);
    btnDrive.classList.toggle('active', next);
    btnDrive.textContent = next ? 'Drive Rover (WASD): ON' : 'Drive Rover (WASD): OFF';
    if (next && studioMode === 'wolfpack') setCamMode('ambushChase');
  });
}

const btnShake = document.getElementById('btnShakeTicks');
if (btnShake) {
  btnShake.addEventListener('click', () => {
    const lead = convoy.vehicles[0];
    const dropped = tickSwarm.shakeOffFromVehicle(lead, 99);
    lead.attachedTickCount = 0;
    lead.attachedTickDrag = 0;
    lead.staggerTimer = 0;
    lead.impVz = Math.max(0, lead.impVz);
    lead.speed = Math.max(lead.speed, lead.baseSpeed * 1.24);
    if (dropped > 0) {
      lead.joltBounceVel += 1.9;
      lead.joltRollVel += 3.4;
    }
  });
}

const btnRefuel = document.getElementById('btnRefuel');
if (btnRefuel) {
  btnRefuel.addEventListener('click', () => {
    for (const v of convoy.vehicles) v.fuel = 100.0;
  });
}

const btnHL = document.getElementById('btnHeadlights');
if (btnHL) {
  btnHL.addEventListener('click', () => {
    showHeadlights = !showHeadlights;
    wolfpack.setHeadlightsEnabled(showHeadlights);
    soloShark.setHeadlightsEnabled(showHeadlights);
    btnHL.classList.toggle('active', showHeadlights);
    btnHL.textContent = showHeadlights ? 'Shark Headlights: ON' : 'Shark Headlights: OFF';
  });
}

const btnTags = document.getElementById('btnRoleTags');
if (btnTags) {
  btnTags.addEventListener('click', () => {
    showRoleTags = !showRoleTags;
    tagLayer.style.display = (studioMode === 'wolfpack' && showRoleTags) ? 'block' : 'none';
    btnTags.classList.toggle('active', showRoleTags);
    btnTags.textContent = showRoleTags ? 'Role Tags: ON' : 'Role Tags: OFF';
  });
}

const btnReset = document.getElementById('btnResetHunt');
if (btnReset) {
  btnReset.addEventListener('click', () => {
    reefMaze.reset();
    convoy.reset();
    wolfpack.reset();
    tickSwarm.reset();
    wolfpack.stats.totalRams = 0;
    wolfpack.stats.sharkOverlapCount = 0;
  });
}

const btnExport = document.getElementById('btnExportGlb');
if (btnExport) {
  btnExport.addEventListener('click', () => {
    const targetObj = (studioMode === 'soloTick') ? soloTickRig.root : ((studioMode === 'wolfpack') ? wolfpack.sharks[0].rig.root : soloShark.root);
    const fname = (studioMode === 'soloTick') ? 'ReefTickPestBot.glb' : 'HammerheadSharkBot.glb';
    const exporter = new GLTFExporter();
    exporter.parse(targetObj, (result) => {
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, (err) => console.error('GLB export error:', err), { binary: true });
  });
}

const elTrap     = document.getElementById('telTrap');
const elRams     = document.getElementById('telRams');
const elTicks    = document.getElementById('telTicks');
const elFuelTxt  = document.getElementById('telFuelTxt');
const elFuelFill = document.getElementById('telFuelFill');
const elSpeed    = document.getElementById('telSpeed');

const _wTail = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _tgtGoal = new THREE.Vector3();
const _proj = new THREE.Vector3();

let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;
  elapsed += dt;

  // Drive ALL real-time underwater GLSL shaders (Optical Caustics, Volumetric God-Rays, Ocean Surface!)
  underwaterUniforms.uTime.value = elapsed;

  let focusX = 0, focusY = 0, focusZ = 0;

  if (studioMode === 'wolfpack') {
    const lead = convoy.vehicles[0];
    reefMaze.updateStream(lead.pos.z);
    convoy.update(dt, speedMult);
    wolfpack.update(dt, speedMult);
    tickSwarm.update(dt, speedMult);

    focusX = lead.pos.x;
    focusY = SEABED_Y + 1.8;
    focusZ = lead.pos.z;

    if (showBubbles) {
      bubbleAccum += dt * 16.0;
      if (bubbleAccum >= 1.0) {
        const sIdx = Math.floor(elapsed * 20) % wolfpack.sharks.length;
        bubbleAccum -= 1.0;
        const sh = wolfpack.sharks[sIdx];
        sh.rig.tailTipMarker.getWorldPosition(_wTail);
        spawnBubble(_wTail.x, _wTail.y, _wTail.z, 0.78 + sh.speed * 0.04);
      }
    }

    // Dynamic Tactical Cameras
    if (camMode === 'ambushChase') {
      _camGoal.set(lead.pos.x * 0.55 + 11.0, SEABED_Y + 12.8, lead.pos.z - 20.5);
      _tgtGoal.set(lead.pos.x * 0.7, SEABED_Y + 1.8, lead.pos.z + 10.0);
      camera.position.lerp(_camGoal, Math.min(1, dt * 3.2));
      controls.target.lerp(_tgtGoal, Math.min(1, dt * 4.2));
    } else if (camMode === 'roverClose') {
      // Close-up orbiting chase on Lead Rover so you can clearly see Soccer-Ball Reef Ticks crawling all over the hood & roof!
      const fx = Math.sin(lead.heading), fz = Math.cos(lead.heading);
      const rx = Math.cos(lead.heading), rz = -Math.sin(lead.heading);
      _camGoal.set(lead.pos.x + rx * 4.2 - fx * 3.8, SEABED_Y + 3.4, lead.pos.z + rz * 4.2 - fz * 3.8);
      _tgtGoal.set(lead.pos.x, SEABED_Y + 1.4, lead.pos.z + fz * 0.4);
      camera.position.lerp(_camGoal, Math.min(1, dt * 4.8));
      controls.target.lerp(_tgtGoal, Math.min(1, dt * 5.8));
    } else if (camMode === 'overheadMaze') {
      _camGoal.set(lead.pos.x * 0.35, SEABED_Y + 45.0, lead.pos.z - 6.0);
      _tgtGoal.set(lead.pos.x * 0.35, SEABED_Y + 1.0, lead.pos.z + 10.0);
      camera.position.lerp(_camGoal, Math.min(1, dt * 3.5));
      controls.target.lerp(_tgtGoal, Math.min(1, dt * 4.5));
    } else if (camMode === 'sharkCam') {
      const activeSh = wolfpack.sharks.find(s => s.ambushState === 'SPRINGING') || wolfpack.sharks[0];
      const bx = Math.sin(activeSh.heading), bz = Math.cos(activeSh.heading);
      _camGoal.set(activeSh.pos.x - bx * 10.2, activeSh.pos.y + 3.2, activeSh.pos.z - bz * 10.2);
      _tgtGoal.set(activeSh.pos.x + bx * 5.0, activeSh.pos.y - 0.3, activeSh.pos.z + bz * 5.0);
      camera.position.lerp(_camGoal, Math.min(1, dt * 4.5));
      controls.target.lerp(_tgtGoal, Math.min(1, dt * 5.5));
    } else if (camMode === 'roverHood') {
      const fx = Math.sin(lead.heading), fz = Math.cos(lead.heading);
      _camGoal.set(lead.pos.x - fx * 6.5, SEABED_Y + 3.4, lead.pos.z - fz * 6.5);
      _tgtGoal.set(lead.pos.x + fx * 14.0, SEABED_Y + 1.8, lead.pos.z + fz * 14.0);
      camera.position.lerp(_camGoal, Math.min(1, dt * 5.0));
      controls.target.lerp(_tgtGoal, Math.min(1, dt * 6.0));
    } else if (camMode === 'freeOrbit') {
      const dz = lead.vel.z * dt;
      controls.target.z += dz;
      camera.position.z += dz;
    }

    // Update 2D Projected Tactical Role Tags
    if (showRoleTags) {
      const w = window.innerWidth, h = window.innerHeight;
      for (const t of sharkTags) {
        _proj.set(t.shark.pos.x, t.shark.pos.y + 2.2, t.shark.pos.z);
        _proj.project(camera);
        if (_proj.z < 1.0 && _proj.x > -1.05 && _proj.x < 1.05 && _proj.y > -1.05 && _proj.y < 1.05) {
          t.el.style.display = 'flex';
          t.el.style.transform = `translate(${((_proj.x * 0.5 + 0.5) * w).toFixed(0)}px, ${((-_proj.y * 0.5 + 0.5) * h).toFixed(0)}px) translate(-50%, -100%)`;
          t.stEl.textContent = t.shark.stateTag;
          t.el.classList.toggle('strike', t.shark.hlMode === 'attack');
          t.el.classList.toggle('stealth', t.shark.hlMode === 'stealth');
        } else {
          t.el.style.display = 'none';
        }
      }
    }

    // Live Telemetry (including Lead Rover Fuel Gauge & Latched Reef Ticks!)
    const fuelPct = Math.round(lead.fuel);
    if (elTrap) elTrap.textContent = wolfpack.stats.trapPhase;
    if (elRams) elRams.textContent = `${wolfpack.stats.totalRams} (${wolfpack.stats.oncomingRams} head-on · ${wolfpack.stats.overheadRams} dive)`;
    const leadDragPct = ((lead.attachedTickDrag || 0) * 100).toFixed(1);
    if (elTicks) elTicks.textContent = `${lead.attachedTickCount} on Lead (-${leadDragPct}% spd · ${tickSwarm.stats.totalLatched} total)`;
    if (elSpeed) elSpeed.textContent = `Rover ${lead.speed.toFixed(1)} · Sharks ${wolfpack.stats.maxSharkSpeed.toFixed(1)} m/s`;
    if (elFuelTxt) elFuelTxt.textContent = `${fuelPct}%`;
    if (elFuelFill) {
      elFuelFill.style.width = `${fuelPct}%`;
      elFuelFill.style.background = fuelPct > 45 ? 'linear-gradient(90deg,#0ea5e9,#22f3ff)' : (fuelPct > 20 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#dc2626,#f87171)');
    }
  } else if (studioMode === 'soloTick') {
    // Up-Close Inspection of Soccer-Ball-Sized Reef Leech-Tick Bot alternating between Scuttling & Fuel Siphoning!
    soloTickClock = (soloTickClock + dt * speedMult) % 6.0;
    const isSiphon = soloTickClock > 3.2;
    const fill = isSiphon ? (soloTickClock - 3.2) / 2.8 : Math.max(0, 1 - soloTickClock * 0.6);
    if (!isSiphon) {
      const ang = soloTickClock * 1.4;
      soloTickRig.root.position.set(Math.cos(ang) * 0.22, 0.0, Math.sin(ang) * 0.22);
      soloTickRig.root.rotation.set(0, -ang, 0);
    }
    soloTickRig.animateLegs(dt, isSiphon ? 0.0 : 1.05 * speedMult, isSiphon, fill);
    if (isSiphon && Math.random() < dt * 5.0) {
      spawnBubble(soloTickRig.root.position.x, soloTickStage.position.y + 0.25, soloTickRig.root.position.z, 0.28, 0, 0, 0x22f3ff);
    }
    if (elTrap) elTrap.textContent = isSiphon ? 'Reef Tick: SIPHONING FUEL' : 'Reef Tick: CRAWLING (6-Leg Tripod)';
    if (elTicks) elTicks.textContent = 'Ø 26 cm (Soccer-Ball Scale)';
    if (elSpeed) elSpeed.textContent = isSiphon ? 'Clamped' : 'Scuttling';
  } else {
    // Solo Shark Showcase Modes
    if (studioMode === 'soloTurn') {
      const r = 9.0;
      const spd = 7.8 * speedMult;
      const yawRate = spd / r;
      soloAngle = (soloAngle + dt * yawRate) % (Math.PI * 2);
      soloShark.root.position.set(Math.cos(soloAngle) * r, 0.4 + Math.sin(soloAngle * 2) * 0.5, -Math.sin(soloAngle) * r);
      soloShark.root.rotation.set(0, soloAngle, 0);
      soloShark.update(dt, { speed: spd, yawRate: +yawRate, pitchAngle: 0 });
    } else {
      soloShark.root.position.set(0, 0.4, 0);
      soloShark.root.rotation.set(0, 0, 0);
      soloShark.state.mode = 'cruise';
      soloShark.update(dt);
    }
    if (showBubbles) {
      bubbleAccum += dt * 10.0;
      if (bubbleAccum >= 1.0) {
        bubbleAccum -= 1.0;
        soloShark.tailTipMarker.getWorldPosition(_wTail);
        spawnBubble(_wTail.x, _wTail.y, _wTail.z, 0.85);
      }
    }
    if (elTrap) elTrap.textContent = 'Solo Shark Inspection';
    if (elSpeed) elSpeed.textContent = `${soloShark.state.swimSpeed.toFixed(1)} m/s`;
  }

  // Keep Seabed, Volumetric God-Rays, Ocean Surface, Sun Shadows & Marine Snow locked cleanly in World Space!
  const snappedZ = Math.floor(focusZ / SEABED_TILE) * SEABED_TILE;
  seabed.position.z = snappedZ;
  oceanSurface.position.z = focusZ;
  godRays.update(elapsed, focusZ);

  sunLight.position.set(focusX + 18, 34, focusZ + 18);
  sunLight.target.position.set(focusX, SEABED_Y + 2, focusZ + 4);
  sunLight.target.updateMatrixWorld();

  const spArr = snowGeo.attributes.position.array;
  const minZ = focusZ - SNOW_SPAN_Z * 0.5;
  const maxZ = focusZ + SNOW_SPAN_Z * 0.5;
  for (let i = 0; i < SNOW_COUNT; i++) {
    let pz = spArr[i * 3 + 2];
    if (studioMode !== 'wolfpack') pz -= (studioMode === 'soloTick' ? 0.6 : soloShark.state.swimSpeed) * dt;
    while (pz < minZ) pz += SNOW_SPAN_Z;
    while (pz > maxZ) pz -= SNOW_SPAN_Z;
    spArr[i * 3 + 2] = pz;
  }
  snowGeo.attributes.position.needsUpdate = true;

  // Update Wake Bubbles & Impact Silt Bursts
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.age += dt;
    b.mesh.position.x += b.vx * dt;
    b.mesh.position.y += b.vy * dt;
    b.mesh.position.z += b.vz * dt;
    b.mat.opacity = 0.65 * Math.max(0, 1 - b.age / b.maxAge);
    if (b.age >= b.maxAge || b.mesh.position.y > SURFACE_Y) {
      vfxGroup.remove(b.mesh); b.mat.dispose(); bubbles.splice(i, 1);
    }
  }
  for (let i = impactBursts.length - 1; i >= 0; i--) {
    const p = impactBursts[i];
    p.age += dt;
    p.vx *= Math.exp(-dt * 2.4);
    p.vz *= Math.exp(-dt * 2.4);
    p.vy += (p.isBubble ? 1.8 : -2.2) * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y = Math.max(SEABED_Y + 0.15, p.mesh.position.y + p.vy * dt);
    p.mesh.position.z += p.vz * dt;
    p.mesh.scale.multiplyScalar(1 + dt * 0.45);
    p.mat.opacity = 0.75 * Math.max(0, 1 - p.age / p.maxAge);
    if (p.age >= p.maxAge) {
      vfxGroup.remove(p.mesh); p.mat.dispose(); impactBursts.splice(i, 1);
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setStudioMode('wolfpack');
setCamMode('ambushChase');
requestAnimationFrame(animate);
