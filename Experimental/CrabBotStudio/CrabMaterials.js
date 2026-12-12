import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function makeArmorCanvas(baseHex, accentHex, scratchHex, stripes = false) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal / ceramic panel grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 8 + Math.random() * 36;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, len, 1.5);
  }

  // Panel seams + rivets
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  for (const pos of [128, 256, 384]) {
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(512, pos); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, 512); ctx.stroke();
  }
  ctx.fillStyle = scratchHex;
  for (let r = 0; r < 64; r++) {
    const rx = (r % 8) * 64 + 12;
    const ry = Math.floor(r / 8) * 64 + 12;
    ctx.beginPath(); ctx.arc(rx, ry, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  // Optional diagonal hazard caution stripes
  if (stripes) {
    ctx.save();
    ctx.fillStyle = '#181a1f';
    for (let x = -512; x < 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 28, 0);
      ctx.lineTo(x - 160 + 28, 512); ctx.lineTo(x - 160, 512);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCrabFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');

  // Heavy proving-ground asphalt/concrete slab
  ctx.fillStyle = '#1c212b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 2.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, s, s);
  }

  // Crisp 2D grid tiles (both X and Z lines clearly readable so sideways AND forward foot lock is obvious!)
  ctx.strokeStyle = 'rgba(130, 155, 190, 0.22)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }

  // Subtle sub-grid
  ctx.strokeStyle = 'rgba(100, 120, 150, 0.10)';
  ctx.lineWidth = 1;
  for (let p = 64; p < 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }

  // Corner crosshairs for foot-planting ground reference
  ctx.strokeStyle = 'rgba(235, 175, 55, 0.40)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx < 512; gx += 128) {
    for (let gy = 0; gy < 512; gy += 128) {
      ctx.beginPath(); ctx.moveTo(gx + 10, gy); ctx.lineTo(gx + 22, gy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, gy + 10); ctx.lineTo(gx, gy + 22); ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createCrabMaterials() {
  const redTex = makeArmorCanvas('#b51e1c', '#5e0f0e', '#d6473d', false);
  const darkTex = makeArmorCanvas('#1f242c', '#101318', '#4b5565', false);
  const gunTex = makeArmorCanvas('#4c5460', '#272c35', '#7e8897', false);
  const hazTex = makeArmorCanvas('#e3a718', '#7d5607', '#ffd66b', true);

  return {
    crimsonArmor: new THREE.MeshStandardMaterial({
      map: redTex, color: 0xd92b27, metalness: 0.42, roughness: 0.36,
    }),
    darkChassis: new THREE.MeshStandardMaterial({
      map: darkTex, color: 0x222730, metalness: 0.62, roughness: 0.46,
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      map: gunTex, color: 0x5c6573, metalness: 0.72, roughness: 0.34,
    }),
    hazardYellow: new THREE.MeshStandardMaterial({
      map: hazTex, color: 0xf4b928, metalness: 0.35, roughness: 0.42,
    }),
    solidYellow: new THREE.MeshStandardMaterial({
      color: 0xf0b41d, metalness: 0.38, roughness: 0.36,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe6edf7, metalness: 0.96, roughness: 0.12,
    }),
    hydraulicBarrel: new THREE.MeshStandardMaterial({
      color: 0x262d38, metalness: 0.78, roughness: 0.28,
    }),
    hydraulicCollar: new THREE.MeshStandardMaterial({
      color: 0xb9221f, metalness: 0.55, roughness: 0.32,
    }),
    serratedSteel: new THREE.MeshStandardMaterial({
      color: 0x9aa4b2, metalness: 0.88, roughness: 0.22,
    }),
    rubberHose: new THREE.MeshStandardMaterial({
      color: 0x14171c, metalness: 0.10, roughness: 0.85,
    }),
    eyeLens: new THREE.MeshStandardMaterial({
      color: 0x16d9ff, emissive: 0x0ec8ff, emissiveIntensity: 2.2,
      metalness: 0.2, roughness: 0.08,
    }),
    magGlow: new THREE.MeshStandardMaterial({
      color: 0x38e8ff, emissive: 0x18c4ff, emissiveIntensity: 2.4,
      metalness: 0.15, roughness: 0.15,
    }),
    foamGlow: new THREE.MeshStandardMaterial({
      color: 0xffa629, emissive: 0xff7b00, emissiveIntensity: 2.1,
      metalness: 0.15, roughness: 0.20,
    }),
    thrusterGlow: new THREE.MeshStandardMaterial({
      color: 0xff5a2a, emissive: 0xff3c14, emissiveIntensity: 1.9,
      metalness: 0.1, roughness: 0.2,
    }),
  };
}

export function createCrabEnvMap(renderer, mood = 'hangar') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const configs = {
    hangar: { top: 0x3b4d68, mid: 0x1c2432, bot: 0x0e121a, light1: 0xd8ecff, light2: 0xffbe88 },
    desert: { top: 0x8bb9e8, mid: 0xd9b38c, bot: 0x6e5138, light1: 0xfff1d4, light2: 0xffc88a },
    night:  { top: 0x0c172b, mid: 0x09101c, bot: 0x04070d, light1: 0x5da9ff, light2: 0xff5e42 },
  };
  const cfg = configs[mood] || configs.hangar;

  const skyGeo = new THREE.SphereGeometry(40, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ color: cfg.mid, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));

  const panelGeo = new THREE.PlaneGeometry(18, 8);
  const p1 = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: cfg.light1, side: THREE.DoubleSide }));
  p1.position.set(12, 16, 10); p1.lookAt(0, 0, 0);
  envScene.add(p1);

  const p2 = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: cfg.light2, side: THREE.DoubleSide }));
  p2.position.set(-14, 10, -10); p2.lookAt(0, 0, 0);
  envScene.add(p2);

  const pTop = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: cfg.top, side: THREE.DoubleSide }));
  pTop.position.set(0, 22, 0); pTop.rotation.x = Math.PI / 2;
  envScene.add(pTop);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
