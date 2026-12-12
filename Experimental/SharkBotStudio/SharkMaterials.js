import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function createBrushedHullTexture(baseHex, streakHex, grain = 0.08) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  ctx.globalAlpha = grain;
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? streakHex : '#000000';
    const x = rnd() * size;
    const y = rnd() * size;
    const w = 18 + rnd() * 64;
    ctx.fillRect(x, y, w, 1 + rnd() * 1.5);
  }
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = '#0b0e12';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReefRockTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1b303d';
  ctx.fillRect(0, 0, size, size);

  let seed = 7331;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  // Layered sedimentary reef striations + coral lichen patches
  for (let y = 0; y < size; y += 3) {
    const shade = 22 + Math.floor(14 * Math.sin(y * 0.12) + rnd() * 10);
    ctx.fillStyle = `rgb(${shade}, ${shade + 16}, ${shade + 24})`;
    ctx.fillRect(0, y, size, 3);
  }
  for (let i = 0; i < 240; i++) {
    const x = rnd() * size, y = rnd() * size, r = 4 + rnd() * 14;
    ctx.fillStyle = rnd() > 0.72 ? 'rgba(34, 118, 122, 0.22)' : 'rgba(10, 20, 28, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSharkMaterials() {
  const hullTex = createBrushedHullTexture('#87785c', '#b5a685', 0.10);
  const bellyTex = createBrushedHullTexture('#dce3ec', '#ffffff', 0.07);
  const gunTex = createBrushedHullTexture('#4c5662', '#828e9e', 0.10);

  return {
    hullTan: new THREE.MeshStandardMaterial({
      map: hullTex,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.36,
    }),
    bellyLight: new THREE.MeshStandardMaterial({
      map: bellyTex,
      color: 0xf4f8fc,
      roughness: 0.28,
      metalness: 0.24,
    }),
    darkVent: new THREE.MeshStandardMaterial({
      color: 0x131820,
      roughness: 0.46,
      metalness: 0.54,
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      map: gunTex,
      color: 0xc6cfd9,
      roughness: 0.30,
      metalness: 0.72,
    }),
  };
}

export function createReefMaterials() {
  const rockTex = createReefRockTexture();
  return {
    boulder: new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x5c7c8a,
      roughness: 0.90,
      metalness: 0.06,
      flatShading: true,
    }),
    canyonWall: new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x3b5866,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    }),
    coralAccentA: new THREE.MeshStandardMaterial({
      color: 0x1a7f8a,
      emissive: 0x0a3842,
      emissiveIntensity: 0.45,
      roughness: 0.78,
    }),
    coralAccentB: new THREE.MeshStandardMaterial({
      color: 0xb85842,
      emissive: 0x3b1812,
      emissiveIntensity: 0.35,
      roughness: 0.80,
    }),
  };
}

export function createOceanSandTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Natural deep-ocean sandy seabed base (real-time GLSL shader projects crisp animated caustics on top!)
  ctx.fillStyle = '#0d2636';
  ctx.fillRect(0, 0, size, size);

  let seed = 9187;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Smooth tileable underwater sand ripples
  for (let y = 0; y < size; y += 2) {
    const wave = 0.5 + 0.5 * Math.sin((y / size) * Math.PI * 16);
    const r = Math.round(14 + wave * 14);
    const g = Math.round(42 + wave * 24);
    const b = Math.round(58 + wave * 26);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);
  }
  // Organic sand grain & subtle pebbles
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * size, y = rnd() * size;
    const rad = 0.8 + rnd() * 2.2;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(62, 118, 138, 0.16)' : 'rgba(5, 16, 26, 0.22)';
    ctx.fillRect(x, y, rad, rad);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const createOceanCausticsTexture = createOceanSandTexture;

export function createOceanEnvMap(renderer, mood = 'reef') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const palettes = {
    reef:  { top: 0x38bddb, mid: 0x0d4f6e, bot: 0x051a2a, sun: 0xbff6ff },
    abyss: { top: 0x0b2c46, mid: 0x041322, bot: 0x01070f, sun: 0x38bdf8 },
    night: { top: 0x061b29, mid: 0x020c14, bot: 0x010408, sun: 0x22ffc8 },
  };
  const pal = palettes[mood] || palettes.reef;

  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      cTop: { value: new THREE.Color(pal.top) },
      cMid: { value: new THREE.Color(pal.mid) },
      cBot: { value: new THREE.Color(pal.bot) },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 cTop, cMid, cBot; varying vec3 vPos; void main(){ float h = vPos.y; vec3 col = h > 0.0 ? mix(cMid, cTop, pow(h, 0.7)) : mix(cMid, cBot, pow(-h, 0.7)); gl_FragColor = vec4(col, 1.0); }`,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: pal.sun }));
  sunOrb.position.set(10, 32, 12);
  envScene.add(sunOrb);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  skyGeo.dispose();
  skyMat.dispose();
  return rt.texture;
}
