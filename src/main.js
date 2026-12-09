import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildMecha } from './mecha.js';
import { createOcean, createRocks, createRain } from './environment.js';
import { makeSkyTexture } from './textures.js';
import { initUI } from './ui.js';

// ── Renderer ────────────────────────────────────────────────
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

// ── Scene & atmosphere ──────────────────────────────────────
const scene = new THREE.Scene();
scene.background = makeSkyTexture();
scene.fog = new THREE.Fog(0x39424d, 85, 330);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(36, 15, 40);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 11.5, 4);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 5;
controls.maxDistance = 170;
controls.maxPolarAngle = 1.54;

// ── Lighting: storm key + cyan rim ─────────────────────────
const hemi = new THREE.HemisphereLight(0x55636f, 0x0a0d12, 0.75);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xd4dde8, 1.25);
keyLight.position.set(26, 46, 20);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -48;
keyLight.shadow.camera.right = 48;
keyLight.shadow.camera.top = 48;
keyLight.shadow.camera.bottom = -30;
keyLight.shadow.camera.far = 140;
keyLight.shadow.bias = -0.0006;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x57f2e5, 0.85);
rimLight.position.set(-26, 20, -34);
scene.add(rimLight);

const bounceLight = new THREE.DirectionalLight(0x8a97a8, 0.3);
bounceLight.position.set(-10, 6, 30);
scene.add(bounceLight);

// ── World ───────────────────────────────────────────────────
const ocean = createOcean();
scene.add(ocean.mesh);
scene.add(createRocks());
const rain = createRain(850);
scene.add(rain.lines);

const mecha = buildMecha();
scene.add(mecha.group);

// ── Shared state + UI ──────────────────────────────────────
const state = {
  gait: 1.0, amp: 1.1,
  labels: true, rain: true, spin: false, paused: false,
};
const ui = initUI({ state, mecha, camera, controls });

// ── Resize ──────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Frame loop ──────────────────────────────────────────────
const clock = new THREE.Clock();
let gaitTime = 0;
let flash = 0;
let telemetryAccum = 0;
let firstFrame = true;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const tReal = clock.elapsedTime;

  // animation time (freezable independently of storm sim)
  if (!state.paused) gaitTime += dt * state.gait;
  mecha.motion.amp = state.amp;
  mecha.update(dt, gaitTime);

  // ocean + rain keep moving even when the gait is frozen
  ocean.update(tReal);
  rain.lines.visible = state.rain;
  if (state.rain) rain.update(dt);

  // lightning: rare flash, fast decay
  if (Math.random() < dt * 0.5) flash = 1.0;
  if (flash > 0.001) {
    flash = Math.max(0, flash - dt * 1.6);
    keyLight.intensity = 1.25 + flash * 2.6;
    rimLight.intensity = 0.85 + flash * 1.4;
  } else {
    keyLight.intensity = 1.25;
    rimLight.intensity = 0.85;
  }

  // slow showcase orbit
  if (state.spin) {
    const off = camera.position.clone().sub(controls.target);
    const a = dt * 0.16;
    const cos = Math.cos(a), sin = Math.sin(a);
    const x = off.x * cos - off.z * sin, z = off.x * sin + off.z * cos;
    off.x = x; off.z = z;
    camera.position.copy(controls.target).add(off);
  }

  controls.update();
  renderer.render(scene, camera);

  ui.updateLabels();
  telemetryAccum += dt;
  if (telemetryAccum > 0.12) {
    telemetryAccum = 0;
    ui.updateTelemetry(gaitTime);
  }

  if (firstFrame) {
    firstFrame = false;
    document.getElementById('loading').classList.add('done');
  }
}
animate();
