import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadHyena } from './assets/loader.js';
import { applyCoat, applyVertexAO } from './shaders/coat.js';
import { buildEnvironment } from './env.js';

const canvas = document.getElementById('scene');
const loadingEl = document.getElementById('loading');
const progressEl = document.getElementById('progress');

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
// painted backdrop: warm pool behind the animal, cool falloff to the edges
{
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(470, 430, 60, 512, 512, 760);
  grd.addColorStop(0, '#4a443b');
  grd.addColorStop(0.42, '#2b2a28');
  grd.addColorStop(1, '#101113');
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}
scene.fog = new THREE.Fog(0x1a1a19, 7, 16);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.05, 60);
camera.position.set(1.55, 0.92, 2.15);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0.05, 0.46, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.55;
controls.maxDistance = 6;
controls.maxPolarAngle = Math.PI * 0.495;
controls.update();

// ------------------------------------------------------------------- lighting
scene.environment = buildEnvironment(renderer);
scene.environmentIntensity = 0.55;

const key = new THREE.DirectionalLight(0xffe6c4, 3.1);
key.position.set(-2.6, 3.4, 2.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 12;
key.shadow.camera.left = -1.6;
key.shadow.camera.right = 1.6;
key.shadow.camera.top = 1.6;
key.shadow.camera.bottom = -1.0;
key.shadow.bias = -0.0008;
key.shadow.normalBias = 0.012;
scene.add(key);

const rim = new THREE.DirectionalLight(0x9fc4ff, 1.35);
rim.position.set(2.4, 1.6, -2.6);
scene.add(rim);

const fill = new THREE.HemisphereLight(0xbfd4ff, 0x51412f, 0.55);
scene.add(fill);

// --------------------------------------------------------------------- ground
const groundGeo = new THREE.CircleGeometry(9, 96);
const groundMat = new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.42 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);



// ------------------------------------------------------------------ materials
const coatUniforms = {
  uSpots: { value: 1.0 },
  uFur: { value: 0.55 },
  uSkinTop: { value: new THREE.Color(0x9a8869) },
  uSkinBelly: { value: new THREE.Color(0xc9bda6) },
  uManeColor: { value: new THREE.Color(0x6d5c46) },
};

const skinMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.88,
  metalness: 0.0,
  envMapIntensity: 0.65,
});
applyCoat(skinMat, coatUniforms);
applyVertexAO(skinMat);

const lidMat = new THREE.MeshStandardMaterial({ color: 0x2a1d18, roughness: 0.55 });
const clawMat = new THREE.MeshStandardMaterial({ color: 0x16120f, roughness: 0.45 });
const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.28, metalness: 0.05 });

// eye: procedural iris + pupil, shaded from the sphere's own normals
const eyeMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.06,
  metalness: 0.0,
  envMapIntensity: 1.5,
});
eyeMat.userData.gaze = { value: new THREE.Vector3(1.0, 0.06, 0.30).normalize() };
eyeMat.onBeforeCompile = (shader) => {
  shader.uniforms.uGaze = eyeMat.userData.gaze;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vEyeN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeN = normalize(normal);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec3 uGaze;\nvarying vec3 vEyeN;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec3 dir = normalize(vEyeN);
        vec3 g = normalize(uGaze);
        // angle away from the gaze axis
        float a = acos(clamp(dot(dir, g), -1.0, 1.0));
        float pupil = 1.0 - smoothstep(0.30, 0.36, a);
        float irisEdge = 1.0 - smoothstep(0.86, 0.96, a);
        // build a tangent frame around the gaze for radial iris fibres
        vec3 t1 = normalize(cross(g, vec3(0.0, 1.0, 0.0)));
        vec3 t2 = cross(g, t1);
        float ang = atan(dot(dir, t2), dot(dir, t1));
        float fib = 0.5 + 0.5 * sin(ang * 34.0 + 2.5 * sin(ang * 7.0));
        vec3 iris = mix(vec3(0.115, 0.062, 0.020), vec3(0.42, 0.255, 0.075), fib);
        iris *= 0.55 + 0.75 * smoothstep(0.9, 0.32, a);
        vec3 col = mix(iris, vec3(0.028, 0.022, 0.019), pupil);
        col *= irisEdge * 0.9 + 0.1;
        // dark limbal ring where the iris meets the lid
        col *= 1.0 - 0.5 * smoothstep(0.7, 0.9, a);
        diffuseColor.rgb = col;
      }`
    );
};
eyeMat.needsUpdate = true;

// ---------------------------------------------------------------- model build
let model = null;

function addPart(part, material) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(part.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(part.nrm, 3));
  if (part.ao) {
    const ao = new Float32Array(part.ao.length);
    for (let i = 0; i < part.ao.length; i++) ao[i] = part.ao[i] / 255;
    geo.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  }
  geo.setIndex(new THREE.BufferAttribute(part.idx, 1));
  if (part.idx.length === 0) {
    // whiskers: line segments
    geo.computeBoundingSphere();
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: 0.42 })
    );
    return lines;
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

async function boot() {
  try {
    progressEl.textContent = 'loading geometry…';
    const asset = await loadHyena('/hyena.bin');
    progressEl.textContent = 'assembling…';
    await new Promise((r) => setTimeout(r, 16));
    const group = new THREE.Group();
    for (const part of asset.parts) {
      const mat =
        part.mat === 'skin' ? skinMat
        : part.mat === 'eye' ? eyeMat
        : part.mat === 'lid' ? lidMat
        : part.mat === 'nose' ? noseMat
        : part.mat === 'claw' ? clawMat
        : null;
      const obj = addPart(part, mat);
      if (obj) group.add(obj);
    }
    // the model is authored facing +X; rotate so the camera's default view
    // shows a three-quarter front angle
    group.rotation.y = 0;
    scene.add(group);
    model = group;

    // bake vertex AO into the skin material by modulating roughness/colour
    loadingEl.classList.add('done');
    window.__hyenaReady = true;
    // slow reveal from a wider shot
    camera.position.set(2.6, 1.5, 3.4);
    controls.target.set(0.05, 0.42, 0);
    controls.update();
    setTimeout(() => flyTo('threeQuarter'), 260);
  } catch (err) {
    console.error(err);
    progressEl.textContent = 'could not load the model — ' + err.message;
    loadingEl.classList.add('error');
  }
}
boot();

// ------------------------------------------------------------------- resizing
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ animation
const clock = new THREE.Clock();
function tick() {
  const t = clock.getElapsedTime();
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// -------------------------------------------------------------------- presets
const views = {
  threeQuarter: { pos: [1.55, 0.92, 2.15], target: [0.05, 0.46, 0] },
  profile: { pos: [0.05, 0.62, 2.75], target: [0.05, 0.45, 0] },
  face: { pos: [1.55, 0.95, 0.95], target: [0.62, 0.84, 0.02] },
  rear: { pos: [-1.9, 0.85, -1.5], target: [0, 0.45, 0] },
  low: { pos: [1.1, 0.24, 2.4], target: [0.1, 0.45, 0] },
};
let anim = null;
function flyTo(name) {
  const v = views[name];
  if (!v) return;
  const startPos = camera.position.clone();
  const startTgt = controls.target.clone();
  const endPos = new THREE.Vector3(...v.pos);
  const endTgt = new THREE.Vector3(...v.target);
  const t0 = performance.now();
  const dur = 900;
  if (anim) cancelAnimationFrame(anim);
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    camera.position.lerpVectors(startPos, endPos, e);
    controls.target.lerpVectors(startTgt, endTgt, e);
    controls.update();
    if (k < 1) anim = requestAnimationFrame(step);
  };
  step();
}
document.querySelectorAll('[data-view]').forEach((el) => {
  el.addEventListener('click', () => flyTo(el.dataset.view));
});
document.querySelectorAll('[data-toggle]').forEach((el) => {
  el.addEventListener('click', () => {
    const key = el.dataset.toggle;
    if (key === 'spots') {
      coatUniforms.uSpots.value = coatUniforms.uSpots.value > 0.5 ? 0.0 : 1.0;
      el.classList.toggle('off', coatUniforms.uSpots.value < 0.5);
    }
    if (key === 'fur') {
      const on = coatUniforms.uFur.value > 0.2;
      coatUniforms.uFur.value = on ? 0.0 : 0.55;
      el.classList.toggle('off', on);
    }
    if (key === 'wire') {
      skinMat.wireframe = !skinMat.wireframe;
      el.classList.toggle('off', !skinMat.wireframe);
    }
    if (key === 'rotate') {
      autoRotate = !autoRotate;
      el.classList.toggle('off', !autoRotate);
    }
    if (key === 'shadow') {
      key.castShadow = !key.castShadow;
      el.classList.toggle('off', !key.castShadow);
    }
  });
});
let autoRotate = false;

// keyboard shortcuts
const keyMap = { 1: 'threeQuarter', 2: 'profile', 3: 'face', 4: 'low', 5: 'rear' };
window.addEventListener('keydown', (e) => {
  if (keyMap[e.key]) flyTo(keyMap[e.key]);
  if (e.key === ' ') { e.preventDefault(); autoRotate = !autoRotate; }
});

// gentle turntable when enabled
const spin = () => {
  if (autoRotate && model) model.rotation.y += 0.0035;
  requestAnimationFrame(spin);
};
spin();
