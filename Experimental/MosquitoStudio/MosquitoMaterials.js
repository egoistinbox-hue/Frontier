import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function createWingMembraneTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Translucent smoky iridescent insect-mech membrane gradient
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0.0, 'rgba(34, 44, 58, 0.72)');
  grad.addColorStop(0.35, 'rgba(130, 175, 205, 0.36)');
  grad.addColorStop(0.7, 'rgba(215, 165, 110, 0.32)');
  grad.addColorStop(1.0, 'rgba(95, 140, 175, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Dark carbon chitin primary & secondary aerodynamic veins
  ctx.strokeStyle = 'rgba(18, 22, 28, 0.85)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    ctx.lineWidth = i < 3 ? 5.5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(20, 60 + i * 24);
    ctx.bezierCurveTo(180, 30 + i * 48, 340, 80 + i * 44, 498, 25 + i * 56);
    ctx.stroke();
  }

  // Fine cross-vein cellular honeycomb mesh
  ctx.strokeStyle = 'rgba(28, 34, 42, 0.36)';
  ctx.lineWidth = 1.25;
  for (let x = 40; x < 490; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 28, 498);
    ctx.stroke();
  }
  for (let y = 30; y < 490; y += 44) {
    ctx.beginPath();
    ctx.moveTo(15, y);
    ctx.lineTo(498, y + 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarbonPanelBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle brushed stealth titanium micro-grain + seam lines
  for (let y = 0; y < 256; y += 2) {
    const v = 120 + Math.floor((Math.sin(y * 0.7) * 0.5 + 0.5) * 16);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.strokeStyle = '#525252';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.beginPath();
  ctx.moveTo(12, 128);
  ctx.lineTo(244, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createMosquitoMaterials() {
  const bumpTex = (typeof document !== 'undefined') ? createCarbonPanelBumpTexture() : null;
  const wingTex = (typeof document !== 'undefined') ? createWingMembraneTexture() : null;

  return {
    dark: new THREE.MeshStandardMaterial({
      color: 0x1b2029,
      roughness: 0.34,
      metalness: 0.74,
      bumpMap: bumpTex,
      bumpScale: 0.008,
    }),
    amber: new THREE.MeshStandardMaterial({
      color: 0xff8c1a,
      emissive: 0x6b2c00,
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.52,
    }),
    crimson: new THREE.MeshStandardMaterial({
      color: 0xbe1e1a,
      emissive: 0x260404,
      emissiveIntensity: 0.25,
      roughness: 0.36,
      metalness: 0.56,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe6eef7,
      roughness: 0.14,
      metalness: 0.96,
    }),
    eye: new THREE.MeshStandardMaterial({
      color: 0x22070c,
      emissive: 0xc81828,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.45,
    }),
    wing: new THREE.MeshStandardMaterial({
      color: 0xd8eaf6,
      map: wingTex,
      emissive: 0x233848,
      emissiveIntensity: 0.18,
      roughness: 0.16,
      metalness: 0.22,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    wingBlur: new THREE.MeshBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };
}

export function createHighwayRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Sun-baked desert asphalt + gravel shoulders
  ctx.fillStyle = '#31353c';
  ctx.fillRect(0, 0, 512, 512);

  // Sandy desert shoulders on left/right edges
  ctx.fillStyle = '#8b7355';
  ctx.fillRect(0, 0, 68, 512);
  ctx.fillRect(444, 0, 68, 512);

  // Asphalt aggregate speckle
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = (x < 68 || x > 444) ? (120 + Math.random() * 45) : (38 + Math.random() * 26);
    ctx.fillStyle = `rgba(${v},${v * 0.94},${v * 0.86},0.45)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp edge lines & dashed amber highway centerline
  ctx.fillStyle = '#d4dae2';
  ctx.fillRect(78, 0, 6, 512);
  ctx.fillRect(428, 0, 6, 512);

  ctx.fillStyle = '#f5a623';
  for (let y = 12; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 36);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1b2434);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(24, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x2d4363, side: THREE.BackSide })
  );
  envScene.add(skyDome);

  const lightPanels = [
    { pos: [10, 12, 10], col: 0xfff3de, s: [12, 5, 1] },
    { pos: [-12, 8, -8], col: 0x62b4ff, s: [10, 4, 1] },
    { pos: [0, 14, -10], col: 0xffc68a, s: [14, 4, 1] },
  ];
  for (const lp of lightPanels) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(lp.s[0], lp.s[1], lp.s[2]),
      new THREE.MeshBasicMaterial({ color: lp.col })
    );
    m.position.set(...lp.pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
