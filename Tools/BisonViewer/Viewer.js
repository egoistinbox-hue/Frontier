import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const Host = document.getElementById('Viewport');
const StatsLine = document.getElementById('StatsLine');

const CaptureMode = new URLSearchParams(window.location.search).has('capture');
const Renderer = new THREE.WebGLRenderer({ antialias: !CaptureMode, preserveDrawingBuffer: CaptureMode, powerPreference: 'high-performance' });
Renderer.setPixelRatio(CaptureMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
Renderer.setSize(window.innerWidth, window.innerHeight);
Renderer.shadowMap.enabled = true;
Renderer.shadowMap.type = THREE.PCFSoftShadowMap;
Renderer.toneMapping = THREE.ACESFilmicToneMapping;
Renderer.toneMappingExposure = 1.15;
Host.appendChild(Renderer.domElement);

const Scene = new THREE.Scene();
Scene.background = new THREE.Color(0x0b0d12);
Scene.fog = new THREE.Fog(0x0b0d12, 8, 22);

const Camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.05, 100);
Camera.position.set(3.45, 1.48, 3.25);

const Controls = new OrbitControls(Camera, Renderer.domElement);
Controls.enableDamping = true;
Controls.target.set(0.0, 0.96, 0.16);

const Pmrem = new THREE.PMREMGenerator(Renderer);
Scene.environment = Pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// Studio 3-point + ground lighting
const Key = new THREE.DirectionalLight(0xfff1dc, 2.6);
Key.position.set(3.2, 4.5, 3.6);
Key.castShadow = true;
Key.shadow.mapSize.set(CaptureMode ? 1024 : 2048, CaptureMode ? 1024 : 2048);
Key.shadow.camera.near = 0.5;
Key.shadow.camera.far = 15;
Key.shadow.camera.left = -2.5;
Key.shadow.camera.right = 2.5;
Key.shadow.camera.top = 2.5;
Key.shadow.camera.bottom = -2.5;
Scene.add(Key);

const Fill = new THREE.DirectionalLight(0xbcd3ff, 0.9);
Fill.position.set(-3.2, 2.0, 1.6);
Scene.add(Fill);

const Rim = new THREE.DirectionalLight(0xffd79c, 1.35);
Rim.position.set(-1.5, 2.5, -3.5);
Scene.add(Rim);

Scene.add(new THREE.HemisphereLight(0xa5bcdf, 0x181512, 0.65));

const Ground = new THREE.Mesh(
  new THREE.CircleGeometry(12, 64),
  new THREE.MeshStandardMaterial({ color: 0x12151c, roughness: 0.9, metalness: 0.05 })
);
Ground.rotation.x = -Math.PI / 2;
Ground.receiveShadow = true;
Scene.add(Ground);

const Grid = new THREE.GridHelper(10, 20, 0x2b313f, 0x1a1e28);
Grid.position.y = 0.002;
Scene.add(Grid);

let Mixer = null;
let Actions = [];
let ActiveAction = null;
let BisonRoot = null;
let SkelHelper = null;
let HairMesh = null;
let Playing = true;
let Spin = false;
let Speed = 1.0;

window.SetViewerCamera = (preset) => {
  if (preset === 'threequarter') {
    Camera.position.set(3.45, 1.48, 3.25);
    Controls.target.set(0.0, 0.96, 0.16);
  } else if (preset === 'side') {
    Camera.position.set(4.1, 1.05, 0.15);
    Controls.target.set(0.0, 0.96, 0.15);
  } else if (preset === 'head') {
    Camera.position.set(1.25, 1.25, 2.40);
    Controls.target.set(0.0, 1.06, 1.22);
  } else if (preset === 'front') {
    Camera.position.set(0.0, 1.25, 3.45);
    Controls.target.set(0.0, 1.02, 0.45);
  }
  Controls.update();
};

window.SelectAnimationByName = (name, seekSec = null) => {
  const found = Actions.find((a) => a.getClip().name === name);
  if (!found) return;
  if (seekSec !== null && Mixer) {
    Mixer.stopAllAction();
    found.reset().setEffectiveWeight(1.0).play();
    ActiveAction = found;
    Mixer.update(seekSec);
  } else {
    if (ActiveAction && ActiveAction !== found) {
      ActiveAction.fadeOut(0.25);
    }
    found.reset().fadeIn(0.25).play();
    ActiveAction = found;
  }
  document.querySelectorAll('.anim-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.anim === name);
  });
};

const Loader = new GLTFLoader();
Loader.load('/Content/Geometry/Creatures/AmericanBison.glb', (gltf) => {
  BisonRoot = gltf.scene;
  let totalTris = 0;
  BisonRoot.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      // Three.js splits multi-primitive glTF meshes into child meshes
      if (obj.material && obj.material.name === 'BisonGroomedHair') {
        HairMesh = obj;
      }
      if (obj.geometry && obj.geometry.index) {
        totalTris += obj.geometry.index.count / 3;
      }
    }
  });
  Scene.add(BisonRoot);

  SkelHelper = new THREE.SkeletonHelper(BisonRoot);
  SkelHelper.visible = false;
  Scene.add(SkelHelper);

  Mixer = new THREE.AnimationMixer(BisonRoot);
  const AnimList = document.getElementById('AnimList');
  gltf.animations.forEach((clip, idx) => {
    const action = Mixer.clipAction(clip);
    Actions.push(action);
    const btn = document.createElement('button');
    btn.className = `anim-btn ${idx === 0 ? 'active' : ''}`;
    btn.dataset.anim = clip.name;
    btn.textContent = `${clip.name} (${clip.duration.toFixed(2)}s)`;
    btn.onclick = () => window.SelectAnimationByName(clip.name);
    AnimList.appendChild(btn);
  });
  if (Actions.length > 0) {
    ActiveAction = Actions[0];
    ActiveAction.play();
  }
  StatsLine.textContent = `${Math.round(totalTris).toLocaleString()} tris · 28 bones · ${gltf.animations.length} animations`;
  window.__BISON_READY = true;
}, undefined, (err) => {
  StatsLine.textContent = `Load failed: ${err.message}`;
});

document.getElementById('BtnPlayPause').onclick = (e) => {
  Playing = !Playing;
  e.target.textContent = Playing ? 'Playing' : 'Paused';
  e.target.classList.toggle('active', Playing);
};
document.getElementById('BtnFur').onclick = (e) => {
  if (!HairMesh) return;
  HairMesh.visible = !HairMesh.visible;
  e.target.textContent = `Fur Cards: ${HairMesh.visible ? 'ON' : 'OFF'}`;
  e.target.classList.toggle('active', HairMesh.visible);
};
document.getElementById('BtnSkeleton').onclick = (e) => {
  if (!SkelHelper) return;
  SkelHelper.visible = !SkelHelper.visible;
  e.target.textContent = `Skeleton: ${SkelHelper.visible ? 'ON' : 'OFF'}`;
  e.target.classList.toggle('active', SkelHelper.visible);
};
document.getElementById('BtnSpin').onclick = (e) => {
  Spin = !Spin;
  e.target.textContent = `Turntable: ${Spin ? 'ON' : 'OFF'}`;
  e.target.classList.toggle('active', Spin);
};
document.getElementById('SpeedRange').oninput = (e) => {
  Speed = parseFloat(e.target.value);
  document.getElementById('SpeedVal').textContent = `${Speed.toFixed(1)}x`;
};
document.querySelectorAll('.cam-btn').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.cam-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    window.SetViewerCamera(b.dataset.cam);
  };
});

window.addEventListener('resize', () => {
  Camera.aspect = window.innerWidth / window.innerHeight;
  Camera.updateProjectionMatrix();
  Renderer.setSize(window.innerWidth, window.innerHeight);
});

window.RenderNow = (advanceSec = 0) => {
  if (Mixer && advanceSec > 0) {
    Mixer.update(advanceSec);
  }
  Controls.update();
  Renderer.render(Scene, Camera);
};

const Clock = new THREE.Clock();
function Animate() {
  if (!CaptureMode) {
    requestAnimationFrame(Animate);
  }
  const dt = Math.min(Clock.getDelta(), 0.05);
  if (Mixer && Playing && !CaptureMode) {
    Mixer.update(dt * Speed);
  }
  if (BisonRoot && Spin) {
    BisonRoot.rotation.y += dt * 0.45;
  }
  Controls.update();
  Renderer.render(Scene, Camera);
}
if (!CaptureMode) {
  Animate();
}
