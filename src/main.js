import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildHyena } from './hyena.js';
import { buildEnvironment } from './environment.js';
import './style.css';

const canvas = document.getElementById('scene');

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdccfae, 16, 46);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.05, 220);
const HOME = new THREE.Vector3(1.35, 0.82, 1.70);
const TARGET = new THREE.Vector3(0, 0.46, 0.02);
camera.position.copy(HOME);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 0.55;
controls.maxDistance = 9;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;
controls.zoomSpeed = 0.9;

// image-based lighting, so the coat and eyes pick up real reflections
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

// ---------------------------------------------------------------------------
// Light: late-afternoon savanna sun
// ---------------------------------------------------------------------------
const sun = new THREE.DirectionalLight(0xffe0b0, 3.0);
sun.position.set(3.2, 4.6, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -2.2;
sun.shadow.camera.right = 2.2;
sun.shadow.camera.top = 2.2;
sun.shadow.camera.bottom = -2.2;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 16;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.018;
scene.add(sun);
scene.add(sun.target);

const rim = new THREE.DirectionalLight(0xbfd6ea, 0.7);
rim.position.set(-3.5, 2.0, -3.0);
scene.add(rim);

scene.add(new THREE.HemisphereLight(0xcfe3f0, 0xa88a5c, 0.55));

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
const env = buildEnvironment(scene);

let hyena = null;
let jawOpen = false;
let wire = false;

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
const btnWalk = document.getElementById('btn-walk');
const btnJaw = document.getElementById('btn-jaw');
const btnSpin = document.getElementById('btn-spin');
const btnWire = document.getElementById('btn-wire');
const btnReset = document.getElementById('btn-reset');
const btnExport = document.getElementById('btn-export');

btnWalk.addEventListener('click', () => {
  if (!hyena) return;
  const walking = hyena.getMode() !== 'walk';
  hyena.setMode(walking ? 'walk' : 'idle');
  btnWalk.classList.toggle('active', walking);
});

btnJaw.addEventListener('click', () => {
  if (!hyena) return;
  jawOpen = !jawOpen;
  hyena.setJaw(jawOpen);
  btnJaw.classList.toggle('active', jawOpen);
});

btnSpin.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnSpin.classList.toggle('active', controls.autoRotate);
});

btnWire.addEventListener('click', () => {
  if (!hyena) return;
  wire = !wire;
  hyena.group.traverse((o) => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) if ('wireframe' in m) { m.wireframe = wire; m.needsUpdate = true; }
  });
  btnWire.classList.toggle('active', wire);
});

btnReset.addEventListener('click', () => {
  camera.position.copy(HOME);
  controls.target.copy(TARGET);
  controls.update();
});

btnExport.addEventListener('click', async () => {
  if (!hyena) return;
  btnExport.disabled = true;
  const label = btnExport.querySelector('span');
  const original = label ? label.textContent : '';
  if (label) label.textContent = 'Exporting…';
  try {
    const exporter = new GLTFExporter();
    const glb = await exporter.parseAsync(hyena.group, { binary: true, onlyVisible: true });
    const blob = new Blob([glb], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'spotted-hyena.glb';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (err) {
    console.error('GLB export failed', err);
    if (label) label.textContent = 'Export failed';
    setTimeout(() => { if (label) label.textContent = original; }, 2500);
  } finally {
    btnExport.disabled = false;
    if (label && label.textContent === 'Exporting…') label.textContent = original;
  }
});

controls.addEventListener('start', () => {
  controls.autoRotate = false;
  btnSpin.classList.remove('active');
});

// ---------------------------------------------------------------------------
// Resize
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Build the animal after the loading screen has painted
// ---------------------------------------------------------------------------
const loader = document.getElementById('loader');
const status = document.getElementById('loader-status');
const steps = [
  'Carving the skull…',
  'Sculpting the barrel chest…',
  'Growing the coat…',
  'Setting the ears and eyes…',
];

function setStatus(i) {
  if (status) status.textContent = steps[Math.min(i, steps.length - 1)];
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (hyena) hyena.update(dt);
  env.update(dt, t);
  controls.update();
  renderer.render(scene, camera);
}

requestAnimationFrame(() => {
  setStatus(0);
  setTimeout(() => {
    try {
      hyena = buildHyena();
      scene.add(hyena.group);
      setStatus(3);
      setTimeout(() => loader.classList.add('hidden'), 260);
    } catch (err) {
      console.error(err);
      if (status) status.textContent = 'Something went wrong building the model — see console.';
      return;
    }
  }, 60);
});

animate();
