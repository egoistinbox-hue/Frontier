import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { buildUserGoogleDriveBoat, FRONT_VARIATIONS, REAR_VARIATIONS } from './UserBoatAssembly.js?v=20261210f';
import { buildVehicleByPreset, VEHICLE_PRESETS } from './UserBoatVehicles.js?v=20261210f';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x98bdd6);
scene.fog = new THREE.FogExp2(0x98bdd6, 0.0045);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.08, 420);
camera.position.set(9.2, 4.4, 10.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 1.35, 1.8);
controls.maxPolarAngle = Math.PI * 0.495;

scene.add(new THREE.HemisphereLight(0xdff2ff, 0x61594c, 0.98));
const sun = new THREE.DirectionalLight(0xfff4de, 2.35);
sun.position.set(22, 32, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2; sun.shadow.camera.far = 100;
sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.bias = -0.0005;
scene.add(sun);

const fillLight = new THREE.DirectionalLight(0x9ac6eb, 0.68);
fillLight.position.set(-18, 12, -16);
scene.add(fillLight);

// --- COASTAL ENVIRONMENT ---
const envGroup = new THREE.Group();
scene.add(envGroup);
const concreteMat = new THREE.MeshStandardMaterial({ color: 0x6b7178, roughness: 0.88, metalness: 0.06 });
const sandMat     = new THREE.MeshStandardMaterial({ color: 0xcbb68d, roughness: 0.92, metalness: 0.02 });
const waterMat    = new THREE.MeshStandardMaterial({ color: 0x165678, roughness: 0.16, metalness: 0.45, transparent: true, opacity: 0.88 });

const rearPier = new THREE.Mesh(new THREE.BoxGeometry(12, 1.0, 32), concreteMat);
rearPier.position.set(0, -0.5, -18.5); rearPier.receiveShadow = true; envGroup.add(rearPier);

const frontBeach = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 38), sandMat);
frontBeach.position.set(0, -0.5, 23.2); frontBeach.receiveShadow = true; envGroup.add(frontBeach);

const oceanGeo = new THREE.PlaneGeometry(480, 480, 40, 40);
oceanGeo.rotateX(-Math.PI * 0.5);
const oceanMesh = new THREE.Mesh(oceanGeo, waterMat);
oceanMesh.position.y = -0.18; oceanMesh.receiveShadow = true; envGroup.add(oceanMesh);

const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
for (const sx of [-1.42, 1.42]) {
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 14), stripeMat);
  line.position.set(sx, 0.01, -11.5); envGroup.add(line);
}

// --- BUILD BOAT & VEHICLES ---
const boat = buildUserGoogleDriveBoat();
scene.add(boat.root);

// Ideal hydraulic seating lift height per vehicle so smaller cars' drivers sit dead-center at the boat's windshield line!
const IDEAL_SEAT_LIFT = {
  PICKUP_TRUCK: 0.00, // Already 1.97m tall -> eye-line right at boat windshield!
  HYPERCAR:     0.68, // Raises low 1.15m Hypercar +68cm -> driver aligns straight through boat front window!
  RECON_SUV:    0.26  // Raises mid 1.73m SUV +26cm -> aligns cleanly with windshield!
};

let currentPresetIdx = 0; // PICKUP_TRUCK default
let vehicle = buildVehicleByPreset(VEHICLE_PRESETS[currentPresetIdx]);
scene.add(vehicle.root);

const state = {
  frontVariant: 2, // Curated default: F2 (Shark-Jaw)
  rearVariant:  1, // Curated default: R1 (Boot-As-Ramp)
  frontTarget: 1.0,
  rearTarget:  1.0,
  frontOpen:   0.0,
  rearOpen:    0.0,
  autoSeatLift: true,
  seatLiftTarget: 0.0,
  seatLift: 0.0,
  cycleLoop: false,
  cycleTimer: 0,
  autoDemo: false,
  autoPhase: 0,
  vehicleZ: 1.15, // Parked cleanly inside bay with zero rear taillight overhang!
  vehicleX: 0,
  vehicleYaw: 0,
  vehicleSpeed: 0,
  steer: 0,
  camMode: 'ORBIT',
  camLerpTarget: null,
  camLerpPos: null
};

function switchVehiclePreset(nextIdx) {
  const pos = vehicle.root.position.clone();
  const rot = vehicle.root.rotation.clone();
  scene.remove(vehicle.root);
  currentPresetIdx = (nextIdx + VEHICLE_PRESETS.length) % VEHICLE_PRESETS.length;
  vehicle = buildVehicleByPreset(VEHICLE_PRESETS[currentPresetIdx]);
  vehicle.root.position.copy(pos);
  vehicle.root.rotation.copy(rot);
  scene.add(vehicle.root);
  updateHud();
}

function focusCamera(preset) {
  state.camMode = preset === 'CHASE' ? 'CHASE' : 'ORBIT';
  if (preset === 'FRONT') {
    state.camLerpPos = new THREE.Vector3(6.8, 3.3, 9.8);
    state.camLerpTarget = new THREE.Vector3(0, 1.35, 4.6);
  } else if (preset === 'REAR') {
    state.camLerpPos = new THREE.Vector3(-6.4, 3.2, -8.2);
    state.camLerpTarget = new THREE.Vector3(0, 1.15, -2.6);
  } else if (preset === 'SIDE') {
    state.camLerpPos = new THREE.Vector3(11.6, 2.5, 1.4);
    state.camLerpTarget = new THREE.Vector3(0, 1.25, 1.4);
  } else if (preset === 'TOP') {
    state.camLerpPos = new THREE.Vector3(0.1, 11.4, 1.6);
    state.camLerpTarget = new THREE.Vector3(0, 0.8, 1.6);
  } else if (preset === 'SPINE') {
    state.camLerpPos = new THREE.Vector3(4.2, 2.35, 3.8);
    state.camLerpTarget = new THREE.Vector3(-1.45, 1.15, 0.85);
  } else if (preset === 'OVERVIEW') {
    state.camLerpPos = new THREE.Vector3(9.2, 4.4, 10.6);
    state.camLerpTarget = new THREE.Vector3(0, 1.35, 1.8);
  }
}

controls.addEventListener('start', () => { state.camLerpPos = null; state.camLerpTarget = null; });

function selectFrontVariant(v, autoFocus = true) {
  state.frontVariant = v;
  state.autoDemo = false;
  state.frontOpen = 0.0; state.frontTarget = 1.0;
  if (autoFocus) focusCamera('FRONT');
  updateHud();
}

function selectRearVariant(v, autoFocus = true) {
  state.rearVariant = v;
  state.autoDemo = false;
  state.rearOpen = 0.0; state.rearTarget = 1.0;
  if (autoFocus) focusCamera('REAR');
  updateHud();
}

function startDriveThroughDemo() {
  state.autoDemo = !state.autoDemo;
  state.cycleLoop = false;
  if (state.autoDemo) {
    state.vehicleX = 0; state.vehicleZ = -7.8; state.vehicleYaw = 0; state.vehicleSpeed = 0;
    state.autoPhase = 0;
    state.rearTarget = 1; state.frontTarget = 0;
    focusCamera('OVERVIEW');
  }
  updateHud();
}

function parkInsideBay() {
  state.autoDemo = false;
  state.vehicleX = 0; state.vehicleZ = 1.15; state.vehicleYaw = 0; state.vehicleSpeed = 0;
  updateHud();
}

// --- POPULATE CURATED FRONT (5) & REAR (7) BUTTONS ---
const frontGrid = document.getElementById('frontGrid');
const rearGrid  = document.getElementById('rearGrid');

FRONT_VARIATIONS.forEach((fv) => {
  const b = document.createElement('button');
  b.className = 'var-btn';
  b.dataset.fid = String(fv.id);
  b.innerHTML = `<b>${fv.code}</b><span>${fv.name.split('(')[0].trim()}</span>`;
  b.title = fv.desc;
  b.onclick = () => selectFrontVariant(fv.id, true);
  frontGrid.appendChild(b);
});

REAR_VARIATIONS.forEach((rv) => {
  const b = document.createElement('button');
  b.className = 'var-btn';
  b.dataset.rid = String(rv.id);
  b.innerHTML = `<b>${rv.code}</b><span>${rv.name.split('(')[0].trim()}</span>`;
  b.title = rv.desc;
  b.onclick = () => selectRearVariant(rv.id, true);
  rearGrid.appendChild(b);
});

const el = {
  frontDesc: document.getElementById('frontDesc'),
  rearDesc: document.getElementById('rearDesc'),
  sliderFront: document.getElementById('sliderFront'),
  sliderRear: document.getElementById('sliderRear'),
  sliderLift: document.getElementById('sliderLift'),
  btnFrontToggle: document.getElementById('btnFrontToggle'),
  btnRearToggle: document.getElementById('btnRearToggle'),
  btnAutoLift: document.getElementById('btnAutoLift'),
  btnCycle: document.getElementById('btnCycle'),
  btnDemo: document.getElementById('btnDemo'),
  btnVeh: document.getElementById('btnVeh'),
  btnPark: document.getElementById('btnPark'),
  selectionBadge: document.getElementById('selectionBadge'),
  clearanceBadge: document.getElementById('clearanceBadge')
};

function updateHud() {
  const fv = FRONT_VARIATIONS.find(x => x.id === state.frontVariant) || FRONT_VARIATIONS[0];
  const rv = REAR_VARIATIONS.find(x => x.id === state.rearVariant)   || REAR_VARIATIONS[0];

  frontGrid.querySelectorAll('.var-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.fid) === state.frontVariant));
  rearGrid.querySelectorAll('.var-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.rid) === state.rearVariant));

  el.frontDesc.innerHTML = `<b>${fv.code}: ${fv.name}</b><br>${fv.desc}`;
  el.rearDesc.innerHTML  = `<b>${rv.code}: ${rv.name}</b><br>${rv.desc}`;

  el.btnFrontToggle.classList.toggle('active', state.frontTarget > 0.5);
  el.btnRearToggle.classList.toggle('active', state.rearTarget > 0.5);
  el.btnAutoLift.classList.toggle('active', state.autoSeatLift);
  el.btnCycle.classList.toggle('active', state.cycleLoop);
  el.btnDemo.classList.toggle('active', state.autoDemo);
  el.btnVeh.textContent = `[V] Vehicle: ${VEHICLE_PRESETS[currentPresetIdx]}`;

  const liftCm = Math.round(state.seatLift * 100);
  const eyeTopY = (boat.DECK_Y + state.seatLift + vehicle.dims.height).toFixed(2);
  el.selectionBadge.textContent = `SELECTED: Front ${fv.code} + Rear ${rv.code} (Actual Boot-As-Ramp)`;
  el.clearanceBadge.textContent = `${vehicle.dims.label} | Hydraulic Seat Lift: +${liftCm}cm (Vehicle Top: ${eyeTopY}m / Roof: 2.54m)`;
}

el.btnFrontToggle.onclick = () => { state.cycleLoop = false; state.autoDemo = false; state.frontTarget = state.frontTarget > 0.5 ? 0 : 1; updateHud(); };
el.btnRearToggle.onclick  = () => { state.cycleLoop = false; state.autoDemo = false; state.rearTarget  = state.rearTarget  > 0.5 ? 0 : 1; updateHud(); };
el.btnAutoLift.onclick    = () => { state.autoSeatLift = !state.autoSeatLift; updateHud(); };
el.btnCycle.onclick       = () => { state.autoDemo = false; state.cycleLoop = !state.cycleLoop; state.cycleTimer = 0; updateHud(); };
el.btnDemo.onclick        = () => startDriveThroughDemo();
el.btnVeh.onclick         = () => switchVehiclePreset(currentPresetIdx + 1);
el.btnPark.onclick        = () => parkInsideBay();
el.sliderFront.oninput    = (e) => { state.cycleLoop = false; state.autoDemo = false; state.frontTarget = parseFloat(e.target.value); state.frontOpen = state.frontTarget; updateHud(); };
el.sliderRear.oninput     = (e) => { state.cycleLoop = false; state.autoDemo = false; state.rearTarget  = parseFloat(e.target.value); state.rearOpen  = state.rearTarget;  updateHud(); };
el.sliderLift.oninput     = (e) => { state.autoSeatLift = false; state.seatLiftTarget = parseFloat(e.target.value); state.seatLift = state.seatLiftTarget; updateHud(); };

document.querySelectorAll('[data-cam]').forEach(btn => btn.addEventListener('click', () => focusCamera(btn.dataset.cam)));

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyV') switchVehiclePreset(currentPresetIdx + 1);
  if (e.code === 'KeyL') { state.autoSeatLift = !state.autoSeatLift; updateHud(); }
  if (e.code === 'KeyC') { state.autoDemo = false; state.cycleLoop = !state.cycleLoop; updateHud(); }
  if (e.code === 'KeyD') startDriveThroughDemo();
  if (e.code === 'KeyP') parkInsideBay();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

updateHud();

// --- ANIMATION LOOP ---
const clock = new THREE.Clock();
let elapsed = 0;

function stepAutoDemo(dt) {
  // Phase 0: Open Rear Boot-As-Ramp -> Phase 1: Drive Vehicle IN up the Rear Boot ->
  // Phase 2: Seal Boat & RAISE Hydraulic Seat Lift for smaller cars (Hypercar/SUV aligns to front window!) ->
  // Phase 3: Lower Hydraulic Seat Lift & Open Front Bow + Windshield -> Phase 4: Drive OUT onto Beach -> Swap Vehicle!
  if (state.autoPhase === 0) {
    state.rearTarget = 1; state.frontTarget = 0;
    state.seatLiftTarget = 0;
    if (state.rearOpen > 0.96) state.autoPhase = 1;
  } else if (state.autoPhase === 1) {
    state.vehicleSpeed = 3.2;
    state.vehicleZ += state.vehicleSpeed * dt;
    if (state.vehicleZ >= 1.15) { state.vehicleZ = 1.15; state.vehicleSpeed = 0; state.autoPhase = 2; state.phaseTimer = 0; }
  } else if (state.autoPhase === 2) {
    state.rearTarget = 0; state.frontTarget = 0;
    // Automatically raise Hydraulic Seating Platform to ideal windshield height once docked!
    state.seatLiftTarget = IDEAL_SEAT_LIFT[VEHICLE_PRESETS[currentPresetIdx]] || 0;
    state.phaseTimer = (state.phaseTimer || 0) + dt;
    if (state.rearOpen < 0.04 && state.phaseTimer > 2.4) state.autoPhase = 3;
  } else if (state.autoPhase === 3) {
    // Lower Hydraulic Seating Platform flush with ramp + open Front Bow & Windshield!
    state.seatLiftTarget = 0;
    state.frontTarget = 1;
    if (state.frontOpen > 0.96 && state.seatLift < 0.02) state.autoPhase = 4;
  } else if (state.autoPhase === 4) {
    state.vehicleSpeed = 3.6;
    state.vehicleZ += state.vehicleSpeed * dt;
    if (state.vehicleZ >= 12.2) {
      switchVehiclePreset(currentPresetIdx + 1);
      state.vehicleZ = -7.8; state.vehicleSpeed = 0; state.autoPhase = 0;
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  if (state.cycleLoop) {
    state.cycleTimer += dt * 0.55;
    const wave = 0.5 - 0.5 * Math.cos(state.cycleTimer * Math.PI);
    state.frontTarget = wave; state.rearTarget = wave;
    state.frontOpen = wave; state.rearOpen = wave;
  } else {
    const spd = 0.58;
    if (Math.abs(state.frontOpen - state.frontTarget) > 0.001) {
      state.frontOpen += Math.sign(state.frontTarget - state.frontOpen) * Math.min(Math.abs(state.frontTarget - state.frontOpen), spd * dt);
    }
    if (Math.abs(state.rearOpen - state.rearTarget) > 0.001) {
      state.rearOpen += Math.sign(state.rearTarget - state.rearOpen) * Math.min(Math.abs(state.rearTarget - state.rearOpen), spd * dt);
    }
  }

  // Adaptive Hydraulic Seating Lift:
  // When Auto-Lift is ON and the car is parked inside the bay (not driving across the end sills),
  // automatically raise smaller cars (Hypercar +68cm, Recon SUV +26cm) to windshield eye-line!
  if (!state.autoDemo && state.autoSeatLift) {
    const insideBay = Math.abs(state.vehicleX) < 1.3 && state.vehicleZ > -1.0 && state.vehicleZ < 3.0 && Math.abs(state.vehicleSpeed) < 0.4;
    state.seatLiftTarget = insideBay ? (IDEAL_SEAT_LIFT[VEHICLE_PRESETS[currentPresetIdx]] || 0) : 0;
  }
  const liftSpd = 0.55;
  if (Math.abs(state.seatLift - state.seatLiftTarget) > 0.001) {
    state.seatLift += Math.sign(state.seatLiftTarget - state.seatLift) * Math.min(Math.abs(state.seatLiftTarget - state.seatLift), liftSpd * dt);
  }

  if (document.activeElement !== el.sliderFront) el.sliderFront.value = state.frontOpen.toFixed(2);
  if (document.activeElement !== el.sliderRear)  el.sliderRear.value  = state.rearOpen.toFixed(2);
  if (document.activeElement !== el.sliderLift)  el.sliderLift.value  = state.seatLift.toFixed(2);

  let engineRpm = 0;
  if (state.autoDemo) {
    stepAutoDemo(dt);
    if (state.autoPhase === 2 && state.rearOpen < 0.1) engineRpm = 1.6;
  } else {
    const accel = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const steerIn = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);
    state.steer = THREE.MathUtils.lerp(state.steer, steerIn * 0.40, 8 * dt);
    state.vehicleSpeed = THREE.MathUtils.lerp(state.vehicleSpeed, accel * 6.5, (accel !== 0 ? 3.5 : 6.0) * dt);

    if (Math.abs(state.vehicleSpeed) > 0.04) state.vehicleYaw += state.steer * (state.vehicleSpeed / 3.2) * dt;
    const nextX = state.vehicleX + Math.sin(state.vehicleYaw) * state.vehicleSpeed * dt;
    const nextZ = state.vehicleZ + Math.cos(state.vehicleYaw) * state.vehicleSpeed * dt;

    let blocked = false;
    if (Math.abs(nextX) < 1.6) {
      if (state.vehicleZ < boat.REAR_Z && nextZ >= boat.REAR_Z && state.rearOpen < 0.82) blocked = true;
      if (state.vehicleZ > boat.REAR_Z && nextZ <= boat.REAR_Z && state.rearOpen < 0.82) blocked = true;
      if (state.vehicleZ < boat.FRONT_Z && nextZ >= boat.FRONT_Z && state.frontOpen < 0.82) blocked = true;
      if (state.vehicleZ > boat.FRONT_Z && nextZ <= boat.FRONT_Z && state.frontOpen < 0.82) blocked = true;
    }
    if (!blocked) {
      state.vehicleX = THREE.MathUtils.clamp(nextX, -8, 8);
      state.vehicleZ = THREE.MathUtils.clamp(nextZ, -16, 22);
    } else {
      state.vehicleSpeed *= -0.2;
    }
  }

  boat.updateMechanisms(state.rearOpen, state.frontOpen, state.frontVariant, state.rearVariant, state.seatLift, engineRpm, dt);

  let vy = 0, pitch = 0;
  if (Math.abs(state.vehicleX) < 1.65) {
    vy = boat.sampleDeckHeightAtLocalZ(state.vehicleZ, state.rearOpen, state.frontOpen, state.seatLift);
    const vyF = boat.sampleDeckHeightAtLocalZ(state.vehicleZ + 0.85, state.rearOpen, state.frontOpen, state.seatLift);
    const vyB = boat.sampleDeckHeightAtLocalZ(state.vehicleZ - 0.85, state.rearOpen, state.frontOpen, state.seatLift);
    pitch = -Math.atan2(vyF - vyB, 1.7);
  }
  vehicle.root.position.set(state.vehicleX, vy, state.vehicleZ);
  vehicle.root.rotation.set(pitch, state.vehicleYaw, 0, 'YXZ');

  for (const w of vehicle.wheels) w.rotation.x += state.vehicleSpeed * dt * 2.4;
  for (const fp of vehicle.frontPivots) fp.rotation.y = state.steer;

  oceanMesh.position.y = -0.18 + Math.sin(elapsed * 1.4) * 0.03;

  if (state.camLerpPos && state.camLerpTarget) {
    camera.position.lerp(state.camLerpPos, 5.5 * dt);
    controls.target.lerp(state.camLerpTarget, 6.0 * dt);
    if (camera.position.distanceTo(state.camLerpPos) < 0.06) {
      state.camLerpPos = null; state.camLerpTarget = null;
    }
  }
  controls.update();

  // Keep live lift readout current when lifting/lowering
  const liftCm = Math.round(state.seatLift * 100);
  const eyeTopY = (boat.DECK_Y + state.seatLift + vehicle.dims.height).toFixed(2);
  el.clearanceBadge.textContent = `${vehicle.dims.label} | Hydraulic Seat Lift: +${liftCm}cm (Vehicle Top: ${eyeTopY}m / Roof: 2.54m)`;

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const loader = document.getElementById('loader');
if (loader) loader.style.display = 'none';
animate();
