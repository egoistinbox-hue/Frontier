import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { buildActiveAeroHypercar } from './ActiveAeroHypercar.js?v=20261210b';
import { buildActiveAeroWindTunnel } from './ActiveAeroWindTunnel.js?v=20261210b';

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d131b);
scene.fog = new THREE.FogExp2(0x0d131b, 0.016);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.05, 240);
camera.position.set(4.8, 2.25, -4.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 0.72, -0.2);
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.6;
controls.maxDistance = 18;

// --- WIND-TUNNEL STUDIO LIGHTING (CRISP SHOWROOM SPECULAR HIGHLIGHTS ON CARBON & BILLET!) ---
scene.add(new THREE.HemisphereLight(0xd8eeff, 0x1a222c, 0.85));

const keyLight = new THREE.DirectionalLight(0xfff8ed, 2.6);
keyLight.position.set(8, 14, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1; keyLight.shadow.camera.far = 45;
keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8; keyLight.shadow.camera.bottom = -8;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x5ec6ff, 1.35);
rimLight.position.set(-9, 6, -10);
scene.add(rimLight);

const frontFill = new THREE.DirectionalLight(0xc8e4ff, 0.9);
frontFill.position.set(-5, 4, 10);
scene.add(frontFill);

// Overhead Wind-Tunnel Lightbox Bars
const lightBarMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
for (const lz of [-3.5, 0, 3.5]) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 0.35), lightBarMat);
  bar.position.set(0, 5.2, lz);
  scene.add(bar);
}

// --- HIGH-SPEED WIND-TUNNEL ROLLING ROAD (SCROLLS AT EXACT CAR SPEED!) ---
const roadCanvas = document.createElement('canvas');
roadCanvas.width = 512; roadCanvas.height = 512;
const ctx = roadCanvas.getContext('2d');
ctx.fillStyle = '#181e26';
ctx.fillRect(0, 0, 512, 512);
// Subtle asphalt grain & wind-tunnel calibration grid lines
ctx.strokeStyle = 'rgba(70, 130, 175, 0.22)';
ctx.lineWidth = 2;
for (let i = 0; i <= 512; i += 64) {
  ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
}
// Center dashed speed-line + outer cyan wind-tunnel boundary stripes
ctx.fillStyle = 'rgba(245, 190, 55, 0.65)';
ctx.fillRect(250, 40, 12, 180);
ctx.fillStyle = 'rgba(42, 195, 255, 0.55)';
ctx.fillRect(26, 0, 8, 512);
ctx.fillRect(478, 0, 8, 512);

const roadTex = new THREE.CanvasTexture(roadCanvas);
roadTex.wrapS = THREE.RepeatWrapping;
roadTex.wrapT = THREE.RepeatWrapping;
roadTex.repeat.set(3, 18);

const floorMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.48, metalness: 0.22 });
const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 180), floorMat);
floorMesh.rotation.x = -Math.PI * 0.5;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// --- BUILD HYPERCAR & REAL-TIME WIND-TUNNEL STREAMLINES ---
const car = buildActiveAeroHypercar();
scene.add(car.root);

const windTunnel = buildActiveAeroWindTunnel();
scene.add(windTunnel.root);

// --- DRIVING & WIND-TUNNEL PRESET STATE ---
const state = {
  presetMode: 'AUTO_CYCLE', // Starts in live Auto-Showcase so user immediately sees ALL aero modes actuate!
  speedKmh: 215,
  throttle: 0.5,
  brake: 0.0,
  steer: 0.0,
  showAirflow: true,
  showArrows: true,
  cycleTime: 0,
  camLerpPos: null,
  camLerpTarget: null
};

function focusCamera(camId) {
  if (camId === 'REAR_SPOILER') {
    state.camLerpPos = new THREE.Vector3(2.35, 1.65, -3.85);
    state.camLerpTarget = new THREE.Vector3(0, 1.05, -2.05);
  } else if (camId === 'FRONT_CANARDS') {
    state.camLerpPos = new THREE.Vector3(2.15, 0.92, 3.45);
    state.camLerpTarget = new THREE.Vector3(0, 0.38, 1.98);
  } else if (camId === 'SIDE_TUNNEL') {
    state.camLerpPos = new THREE.Vector3(5.6, 1.25, 0.0);
    state.camLerpTarget = new THREE.Vector3(0, 0.65, 0.0);
  } else if (camId === 'TOP_AERO') {
    state.camLerpPos = new THREE.Vector3(0.1, 6.2, -0.5);
    state.camLerpTarget = new THREE.Vector3(0, 0.4, 0.0);
  } else if (camId === 'OVERVIEW') {
    state.camLerpPos = new THREE.Vector3(4.8, 2.25, -4.6);
    state.camLerpTarget = new THREE.Vector3(0, 0.72, -0.2);
  }
}
controls.addEventListener('start', () => { state.camLerpPos = null; state.camLerpTarget = null; });

function setPreset(mode) {
  state.presetMode = mode;
  state.cycleTime = 0;
  updateButtons();
}

// --- KEYBOARD LIVE DRIVING INPUT ---
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    state.presetMode = 'MANUAL';
    updateButtons();
  }
  if (e.code === 'Digit1') setPreset('PARKED');
  if (e.code === 'Digit2') setPreset('ACCEL_DRS');
  if (e.code === 'Digit3') setPreset('HIGH_SPEED');
  if (e.code === 'Digit4') setPreset('BRAKE_AIRBRAKE');
  if (e.code === 'Digit5') setPreset('TURN_LEFT');
  if (e.code === 'Digit6') setPreset('TURN_RIGHT');
  if (e.code === 'Digit7') setPreset('AUTO_CYCLE');
  if (e.code === 'KeyF') { state.showAirflow = !state.showAirflow; windTunnel.root.visible = state.showAirflow; updateButtons(); }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// --- HUD BINDINGS ---
const el = {
  speedVal: document.getElementById('speedVal'),
  modeVal:  document.getElementById('modeVal'),
  wingTelemetry:   document.getElementById('wingTelemetry'),
  canardTelemetry: document.getElementById('canardTelemetry'),
  forceTelemetry:  document.getElementById('forceTelemetry'),
  speedSlider:     document.getElementById('speedSlider'),
  btnFlow:         document.getElementById('btnFlow')
};

function updateButtons() {
  document.querySelectorAll('[data-mode]').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.presetMode);
  });
  if (el.btnFlow) el.btnFlow.classList.toggle('active', state.showAirflow);
}

document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setPreset(b.dataset.mode)));
document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => focusCamera(b.dataset.cam)));
if (el.btnFlow) el.btnFlow.onclick = () => { state.showAirflow = !state.showAirflow; windTunnel.root.visible = state.showAirflow; updateButtons(); };
if (el.speedSlider) el.speedSlider.oninput = (e) => {
  state.presetMode = 'MANUAL';
  state.speedKmh = parseFloat(e.target.value);
  updateButtons();
};

updateButtons();

// --- MAIN SIMULATION LOOP ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.presetMode === 'MANUAL') {
    const gas   = (keys['KeyW'] || keys['ArrowUp']) ? 1 : 0;
    const brk   = (keys['KeyS'] || keys['ArrowDown'] || keys['Space']) ? 1 : 0;
    const strIn = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);

    state.throttle = THREE.MathUtils.lerp(state.throttle, gas, 8 * dt);
    state.brake    = THREE.MathUtils.lerp(state.brake, brk, 12 * dt);
    state.steer    = THREE.MathUtils.lerp(state.steer, strIn, 7 * dt);

    if (gas > 0) state.speedKmh = Math.min(350, state.speedKmh + (95 - state.speedKmh * 0.16) * dt);
    else if (brk > 0) state.speedKmh = Math.max(0, state.speedKmh - (165 + state.speedKmh * 0.45) * dt);
    else state.speedKmh = Math.max(0, state.speedKmh - 12 * dt);

  } else if (state.presetMode === 'PARKED') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 0, 4 * dt);
    state.throttle = 0; state.brake = 0; state.steer = 0;
  } else if (state.presetMode === 'ACCEL_DRS') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 325, 3 * dt);
    state.throttle = 1.0; state.brake = 0; state.steer = 0;
  } else if (state.presetMode === 'HIGH_SPEED') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 215, 3 * dt);
    state.throttle = 0.25; state.brake = 0; state.steer = 0;
  } else if (state.presetMode === 'BRAKE_AIRBRAKE') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 240, 4 * dt); // Held at 240 km/h in wind-tunnel for continuous inspection!
    state.throttle = 0; state.brake = 1.0; state.steer = 0;
  } else if (state.presetMode === 'TURN_LEFT') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 200, 3 * dt);
    state.throttle = 0.45; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, 1.0, 6 * dt);
  } else if (state.presetMode === 'TURN_RIGHT') {
    state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 200, 3 * dt);
    state.throttle = 0.45; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, -1.0, 6 * dt);
  } else if (state.presetMode === 'AUTO_CYCLE') {
    // Live 20-second Wind-Tunnel Aero Showcase Cycle:
    // 0-4s: High-Speed Perfect Downforce -> 4-8s: Full Accel DRS -> 8-12s: Hard Left Turn -> 12-16s: Hard Right Turn -> 16-20s: Full Airbrake!
    state.cycleTime = (state.cycleTime + dt) % 20.0;
    const t = state.cycleTime;
    if (t < 4.0) {
      state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 215, 3 * dt);
      state.throttle = 0.25; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, 0, 5 * dt);
    } else if (t < 8.0) {
      state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 330, 3 * dt);
      state.throttle = 1.0; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, 0, 5 * dt);
    } else if (t < 12.0) {
      state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 205, 3 * dt);
      state.throttle = 0.4; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, 1.0, 5 * dt);
    } else if (t < 16.0) {
      state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 205, 3 * dt);
      state.throttle = 0.4; state.brake = 0; state.steer = THREE.MathUtils.lerp(state.steer, -1.0, 5 * dt);
    } else {
      state.speedKmh = THREE.MathUtils.lerp(state.speedKmh, 245, 3 * dt);
      state.throttle = 0; state.brake = 1.0; state.steer = THREE.MathUtils.lerp(state.steer, 0, 6 * dt);
    }
  }

  // Update Hypercar Active Aero Hydraulics + Wind-Tunnel Airflow!
  const aero = car.updateAero(state.speedKmh, state.throttle, state.brake, state.steer, dt);
  windTunnel.updateFlow(aero, state.speedKmh, dt);

  // Scroll wind-tunnel rolling road texture cleanly at exact car speed!
  roadTex.offset.y += (state.speedKmh / 3.6) * dt * 0.10;

  // Smooth camera presets
  if (state.camLerpPos && state.camLerpTarget) {
    camera.position.lerp(state.camLerpPos, 5.5 * dt);
    controls.target.lerp(state.camLerpTarget, 6.0 * dt);
    if (camera.position.distanceTo(state.camLerpPos) < 0.04) {
      state.camLerpPos = null; state.camLerpTarget = null;
    }
  }
  controls.update();

  // Update Live Telemetry Readouts
  if (el.speedVal) el.speedVal.textContent = `${Math.round(state.speedKmh)} km/h`;
  if (el.modeVal)  el.modeVal.textContent  = aero.modeLabel;
  if (el.speedSlider && document.activeElement !== el.speedSlider) el.speedSlider.value = Math.round(state.speedKmh);
  if (el.wingTelemetry) {
    el.wingTelemetry.textContent = `Wing Angle (X-Axis Only): ${aero.wingPitch.toFixed(1)}° · Rear Flaps L/R: ${aero.flapPitchL.toFixed(1)}° / ${aero.flapPitchR.toFixed(1)}° (Zero Tilt / Fixed Height)`;
  }
  if (el.canardTelemetry) {
    el.canardTelemetry.textContent = `Canards Angle (X-Axis Only) — Left: ${aero.canardPitchL.toFixed(1)}° · Right: ${aero.canardPitchR.toFixed(1)}° · Hood Flaps: ${aero.frontFlapL.toFixed(0)}° / ${aero.frontFlapR.toFixed(0)}°`;
  }
  if (el.forceTelemetry) {
    const totalDf = aero.frontDownforceKg + aero.rearDownforceKg;
    const bal = totalDf > 0 ? Math.round((aero.frontDownforceKg / totalDf) * 100) : 50;
    el.forceTelemetry.textContent = `Front DF: ${aero.frontDownforceKg} kg · Rear DF: ${aero.rearDownforceKg} kg (${bal}/${100 - bal}% F/R) · Aero Drag: ${aero.dragKg} kg`;
  }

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
