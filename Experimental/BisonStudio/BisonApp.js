import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { buildRealisticBison } from './BisonAnatomy.js?v=20261210d';
import { BISON_ANIMS, BisonAnimator, BisonVfxPool } from './BisonAnimations.js?v=20261210d';

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}

function createPrairieSky() {
  const geo = new THREE.SphereGeometry(320, 28, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x284e78) },
      uMid: { value: new THREE.Color(0xc99c72) },
      uBot: { value: new THREE.Color(0x6b5642) },
      uSun: { value: new THREE.Color(0xffe1a6) },
      uSunDir: { value: new THREE.Vector3(0.62, 0.24, -0.75).normalize() }
    },
    vertexShader: `
      varying vec3 vD;
      void main() {
        vD = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vD;
      uniform vec3 uTop, uMid, uBot, uSun, uSunDir;
      void main() {
        vec3 d = normalize(vD);
        float h = clamp(d.y, -0.25, 1.0);
        vec3 col = h >= 0.0
          ? mix(uMid, uTop, pow(h, 0.55))
          : mix(uMid, uBot, clamp(-h * 4.0, 0.0, 1.0));
        float sd = max(dot(d, uSunDir), 0.0);
        col += uSun * pow(sd, 12.0) * 0.55;
        col += uSun * smoothstep(0.996, 0.9995, sd) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a single natural curved 7-blade Prairie Grass Cluster geometry (NO ugly single cones!)
 */
function buildPrairieGrassClusterGeometry() {
  const pos = [];
  const uvs = [];
  const idx = [];
  const blades = 7;
  const segs = 3;
  let vOff = 0;

  for (let b = 0; b < blades; b++) {
    const yaw = (b / blades) * Math.PI * 2 + (b % 2) * 0.35;
    const ca = Math.cos(yaw);
    const sa = Math.sin(yaw);
    const baseR = 0.03 + (b % 3) * 0.03;
    const h = 0.30 + (b % 3) * 0.11;
    const bend = 0.14 + (b % 2) * 0.09;
    const baseW = 0.018;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const y = t * h;
      const out = baseR + t * t * bend;
      const w = baseW * (1.0 - t * 0.92);
      // Perpendicular width vector (-sa, ca)
      const cx = ca * out;
      const cz = sa * out;
      pos.push(cx - sa * w, y, cz + ca * w,  cx + sa * w, y, cz - ca * w);
      uvs.push(0, t, 1, t);
    }
    for (let s = 0; s < segs; s++) {
      const a = vOff + s * 2;
      idx.push(a, a + 1, a + 2,  a + 1, a + 3, a + 2);
    }
    vOff += (segs + 1) * 2;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createPrairieGroundTexture() {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6c5a41';
  ctx.fillRect(0, 0, size, size);
  let seed = 77193;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 5.5;
    const pick = rand();
    ctx.fillStyle = pick < 0.38
      ? 'rgba(92, 82, 48, 0.35)'
      : (pick < 0.72 ? 'rgba(132, 108, 72, 0.28)' : 'rgba(68, 52, 36, 0.32)');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds Golden-Hour Yellowstone Prairie Ground + 900 Natural Multi-Blade Grass Clusters + Distant Mesa Hills!
 */
function buildPrairieEnvironment(scene) {
  const groundTex = createPrairieGroundTexture();
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundTex,
    roughness: 0.96,
    metalness: 0.02
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(140, 48), groundMat);
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle dusty earth clearing ring directly under the hero bison
  const dirtPatch = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x5d4c37, roughness: 0.98 })
  );
  dirtPatch.rotation.x = -Math.PI * 0.5;
  dirtPatch.position.y = 0.005;
  dirtPatch.receiveShadow = true;
  scene.add(dirtPatch);

  // 900 Natural Multi-Blade Curved Golden Prairie Grass Clusters surrounding the clearing!
  // Stored with base transforms so they scroll seamlessly backward at the bison's exact hoof speed!
  const clusterGeo = buildPrairieGrassClusterGeometry();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, side: THREE.DoubleSide });
  const grassCount = 900;
  const grassMesh = new THREE.InstancedMesh(clusterGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;

  let seed = 314159;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const dummy = new THREE.Object3D();
  const cA = new THREE.Color(0x8a7942);
  const cB = new THREE.Color(0xb29855);
  const cC = new THREE.Color(0x646838);
  const grassData = [];

  for (let i = 0; i < grassCount; i++) {
    // Keep a narrow 2.6m clear dirt trail directly under the bison's hooves while framing both flanks!
    let x = (rand() - 0.5) * 56.0;
    const z = (rand() - 0.5) * 64.0;
    if (Math.abs(x) < 2.2) x += (x >= 0 ? 2.2 : -2.2);
    const rx = (rand() - 0.5) * 0.14;
    const ry = rand() * Math.PI * 2;
    const rz = (rand() - 0.5) * 0.14;
    const sx = 0.75 + rand() * 1.15;
    const sy = 0.60 + rand() * 0.95;

    dummy.position.set(x, 0, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    const col = i % 3 === 0 ? cC.clone().lerp(cA, rand()) : cA.clone().lerp(cB, rand());
    grassMesh.setColorAt(i, col);
    grassData.push({ x, z, rx, ry, rz, sx, sy });
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // Distant atmospheric prairie ridge hills along the horizon
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x5c5146, roughness: 0.96 });
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const dist = 95 + (i % 3) * 18;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 4) * 10, 14 + (i % 3) * 7, 7), ridgeMat);
    hill.position.set(Math.cos(ang) * dist, 5.5, Math.sin(ang) * dist);
    hill.scale.set(1.6, 0.7, 1.0);
    scene.add(hill);
  }

  let scrollZ = 0;
  function updateGroundScroll(dt, groundSpeed) {
    if (groundSpeed <= 0.001) return;
    scrollZ += groundSpeed * dt;
    // Scroll procedural prairie earth texture UV at exact matching ground speed!
    if (groundTex) {
      // Plane radius = 140m -> diameter 280m across 22 UV repeats -> 12.73m per UV repeat
      groundTex.offset.y = (scrollZ / 12.73) % 1.0;
    }
    // Wrap prairie grass clusters seamlessly from +32m -> -32m along Z!
    for (let i = 0; i < grassCount; i++) {
      const g = grassData[i];
      let z = g.z - scrollZ;
      z = ((((z + 32) % 64) + 64) % 64) - 32;
      dummy.position.set(g.x, 0, z);
      dummy.rotation.set(g.rx, g.ry, g.rz);
      dummy.scale.set(g.sx, g.sy, g.sx);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
  }

  return { grassMesh, updateGroundScroll };
}

export async function startBisonStudio(loader = window.__bisonLoader) {
  const step = (pct, msg) => { if (loader && loader.setStep) loader.setStep(pct, msg); };
  const fail = (title, err) => {
    const detail = (err && (err.stack || err.message)) ? (err.stack || err.message) : String(err);
    if (loader && loader.showError) loader.showError(title, detail);
    console.error(title, err);
  };

  try {
    step(20, 'Step 2/4: Initializing AAA Golden-Hour WebGL2 Studio...');
    await nextFrame();

    const container = document.getElementById('viewport');
    container.innerHTML = '';

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xa88a6a, 42, 185);
    scene.add(createPrairieSky());

    // Golden-Hour 3-Point Wildlife Lighting (Sun Key + Warm Rim catching shaggy hair + Sky Bounce!)
    const hemi = new THREE.HemisphereLight(0xb8d4f0, 0x5c4630, 1.05);
    scene.add(hemi);

    const keySun = new THREE.DirectionalLight(0xffe6bd, 2.55);
    keySun.position.set(10, 11, 8);
    keySun.castShadow = true;
    keySun.shadow.mapSize.set(2048, 2048);
    keySun.shadow.bias = -0.0005;
    const sd = 8.5;
    keySun.shadow.camera.left = -sd; keySun.shadow.camera.right = sd;
    keySun.shadow.camera.top = sd;   keySun.shadow.camera.bottom = -sd;
    scene.add(keySun);

    // Warm Sunset Rim Light behind the hump so the wool cape & chin beard catch golden backlight!
    const rimLight = new THREE.DirectionalLight(0xffb868, 1.55);
    rimLight.position.set(-8, 6, -11);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x9ac0e8, 0.55);
    fillLight.position.set(-9, 4, 6);
    scene.add(fillLight);

    const prairieEnv = buildPrairieEnvironment(scene);

    step(55, 'Step 3/4: Sculpting Realistic Bison Anatomy & 4,540 3D Hair Locks...');
    await nextFrame();

    const vfx = new BisonVfxPool(scene, 160);
    const heroBison = buildRealisticBison({ seed: 1874 });
    scene.add(heroBison.root);
    const heroAnim = new BisonAnimator(heroBison, vfx);
    heroAnim.setMode('HEAVY_WALK');

    // Optional 2 companion herd bisons (hidden until user clicks Herd Mode!)
    const companions = [];
    const compConfigs = [
      { x: -3.2, z: -2.4, scale: 0.90, seed: 2021, phaseOffset: 0.7 },
      { x:  3.3, z: -3.1, scale: 0.84, seed: 3099, phaseOffset: 1.5 }
    ];
    for (const cfg of compConfigs) {
      const cb = buildRealisticBison({ seed: cfg.seed });
      cb.root.position.set(cfg.x, 0, cfg.z);
      cb.root.scale.setScalar(cfg.scale);
      cb.root.visible = false;
      scene.add(cb.root);
      const ca = new BisonAnimator(cb, vfx);
      ca.time = cfg.phaseOffset;
      ca.setMode('HEAVY_WALK');
      companions.push({ bison: cb, anim: ca });
    }

    step(88, 'Step 4/4: Configuring Camera Presets, Hair Controls & GLB Exporter...');
    await nextFrame();

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 450);
    camera.position.set(3.4, 1.85, 3.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.15, 0.15);
    controls.minDistance = 1.3;
    controls.maxDistance = 18.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();

    // --- STUDIO STATE ---
    let hairMode = 0; // 0 = Ultra 100%, 1 = Medium 50%, 2 = Bare Sculpt Anatomy 0%
    const hairRatios = [1.0, 0.5, 0.0];
    const hairLabels = ['Hair: Full Shaggy (100%) [F]', 'Hair: Trimmed (50%) [F]', 'Hair: Bare Anatomy (0%) [F]'];

    let wireframeOn = false;
    let turntableOn = false;
    let herdModeOn = false;
    let paused = false;

    const animButtons = BISON_ANIMS.map((name, i) => ({
      name,
      el: document.getElementById(`btn-anim-${i}`)
    }));
    const btnHair = document.getElementById('btn-hair');
    const btnWire = document.getElementById('btn-wire');
    const btnTurn = document.getElementById('btn-turntable');
    const btnHerd = document.getElementById('btn-herd');
    const btnExport = document.getElementById('btn-export');
    const btnPause = document.getElementById('btn-pause');
    const sliderSpeed = document.getElementById('slider-speed');
    const sliderWind = document.getElementById('slider-wind');
    const telemetryEl = document.getElementById('hud-telemetry');
    const modeBadge = document.getElementById('mode-badge');

    const camPresets = {
      hero:    { pos: [3.4, 1.85, 3.3],  tgt: [0.0, 1.15, 0.15] },
      head:    { pos: [1.35, 1.38, 2.55], tgt: [0.0, 1.18, 1.18] },
      profile: { pos: [4.6, 1.35, 0.0],  tgt: [0.0, 1.15, 0.0] },
      rear:    { pos: [-2.6, 1.75, -3.2], tgt: [0.0, 1.15, -0.1] }
    };

    function setCameraPreset(key) {
      const p = camPresets[key];
      if (!p) return;
      camera.position.set(...p.pos);
      controls.target.set(...p.tgt);
      controls.update();
    }

    function setAnimMode(name) {
      heroAnim.setMode(name);
      for (const c of companions) c.anim.setMode(name);
      updateUI();
    }

    function cycleHair() {
      hairMode = (hairMode + 1) % 3;
      const ratio = hairRatios[hairMode];
      heroBison.setHairDensity(ratio);
      for (const c of companions) c.bison.setHairDensity(ratio);
      updateUI();
    }

    function toggleWireframe() {
      wireframeOn = !wireframeOn;
      heroBison.setWireframeMode(wireframeOn);
      for (const c of companions) c.bison.setWireframeMode(wireframeOn);
      updateUI();
    }

    function toggleHerd() {
      herdModeOn = !herdModeOn;
      for (const c of companions) c.bison.root.visible = herdModeOn;
      if (herdModeOn) {
        camera.position.set(6.2, 2.8, 6.2);
        controls.target.set(0, 1.15, -0.8);
      } else {
        setCameraPreset('hero');
      }
      updateUI();
    }

    function updateUI() {
      if (modeBadge) modeBadge.textContent = `ANIM: ${heroAnim.mode.replaceAll('_', ' ')}`;
      animButtons.forEach(({ name, el }) => {
        if (el) el.classList.toggle('active', heroAnim.mode === name);
      });
      if (btnHair) {
        btnHair.textContent = hairLabels[hairMode];
        btnHair.classList.toggle('active', hairMode === 0);
      }
      if (btnWire) btnWire.classList.toggle('active', wireframeOn);
      if (btnTurn) btnTurn.classList.toggle('active', turntableOn);
      if (btnHerd) {
        btnHerd.textContent = herdModeOn ? 'Herd Mode: 3 Bisons [H]' : 'Herd Mode: 1 Hero [H]';
        btnHerd.classList.toggle('active', herdModeOn);
      }
    }

    animButtons.forEach(({ name, el }) => { if (el) el.onclick = () => setAnimMode(name); });
    if (btnHair) btnHair.onclick = cycleHair;
    if (btnWire) btnWire.onclick = toggleWireframe;
    if (btnTurn) btnTurn.onclick = () => { turntableOn = !turntableOn; updateUI(); };
    if (btnHerd) btnHerd.onclick = toggleHerd;
    if (btnPause) btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? 'Resume' : 'Pause'; };

    for (const key of Object.keys(camPresets)) {
      const btn = document.getElementById(`btn-cam-${key}`);
      if (btn) btn.onclick = () => setCameraPreset(key);
    }

    if (sliderSpeed) {
      sliderSpeed.oninput = () => {
        const v = parseFloat(sliderSpeed.value);
        heroAnim.speedScale = v;
        for (const c of companions) c.anim.speedScale = v;
      };
    }
    if (sliderWind) {
      sliderWind.oninput = () => {
        const v = parseFloat(sliderWind.value);
        heroAnim.windStrength = v;
        for (const c of companions) c.anim.windStrength = v;
      };
    }

    if (btnExport) {
      btnExport.onclick = () => {
        btnExport.textContent = 'Exporting .GLB...';
        const exporter = new GLTFExporter();
        exporter.parse(
          heroBison.root,
          (result) => {
            const blob = new Blob([result], { type: 'model/gltf-binary' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Realistic_American_Bison.glb';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            btnExport.textContent = 'Export .GLB';
          },
          (err) => {
            console.error('GLB Export Error:', err);
            btnExport.textContent = 'Export Failed';
          },
          { binary: true }
        );
      };
    }

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.slice(5), 10) - 1;
        if (idx >= 0 && idx < BISON_ANIMS.length) setAnimMode(BISON_ANIMS[idx]);
      }
      if (e.code === 'KeyF') cycleHair();
      if (e.code === 'KeyW') toggleWireframe();
      if (e.code === 'KeyH') toggleHerd();
      if (e.code === 'KeyT') { turntableOn = !turntableOn; updateUI(); }
      if (e.code === 'Space') { paused = !paused; if (btnPause) btnPause.textContent = paused ? 'Resume' : 'Pause'; }
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    updateUI();

    let lastNow = performance.now();
    let firstFrameDone = false;

    function animate(now) {
      requestAnimationFrame(animate);
      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;

        if (!paused) {
          heroAnim.update(dt);
          if (herdModeOn) {
            for (const c of companions) c.anim.update(dt);
          }
          // Scroll prairie earth & grass clusters at exact hoof stance speed (only when not turntable-rotating!)
          if (!turntableOn) {
            prairieEnv.updateGroundScroll(dt, heroAnim.groundSpeed);
          }
          vfx.update(dt, turntableOn ? 0 : heroAnim.groundSpeed);
          if (turntableOn) {
            heroBison.root.rotation.y += dt * 0.42;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        if (!firstFrameDone) {
          firstFrameDone = true;
          if (loader && loader.done) loader.done('Realistic American Bison Ready');
        }

        if (telemetryEl) {
          const activeLocks = Math.round(heroBison.totalHairLocks * hairRatios[hairMode]) * (herdModeOn ? 3 : 1);
          telemetryEl.innerHTML = [
            `<span><b>SPECIES:</b> American Bull Bison (2.95 m × 1.92 m hump)</span>`,
            `<span><b>3D HAIR LOCKS:</b> ${activeLocks.toLocaleString()}</span>`,
            `<span><b>ANIMATION:</b> ${heroAnim.mode.replaceAll('_', ' ')}</span>`,
            `<span><b>SPEED:</b> ${heroAnim.speedScale.toFixed(1)}×</span>`
          ].join('');
        }
      } catch (err) {
        fail('BISON RENDER ERROR', err);
      }
    }

    requestAnimationFrame(animate);
  } catch (err) {
    fail('BISON STUDIO INIT ERROR', err);
  }
}
