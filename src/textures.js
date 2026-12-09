import * as THREE from 'three';

// Procedural storm-sky gradient (used as scene background texture)
export function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#10161d');
  grad.addColorStop(0.28, '#1d252e');
  grad.addColorStop(0.46, '#333e4a');
  grad.addColorStop(0.60, '#4d5866');
  grad.addColorStop(0.72, '#5f6a76');
  grad.addColorStop(0.80, '#6e7681');
  grad.addColorStop(0.88, '#57504b');   // faint warm murk near horizon
  grad.addColorStop(1.0, '#2a2c2e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Hazard chevron strip (every Nth armor plate gets this accent)
export function makeHazardTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c9a227';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#14161a';
  for (let x = -64; x < 300; x += 64) {
    g.beginPath();
    g.moveTo(x, 64); g.lineTo(x + 32, 0); g.lineTo(x + 56, 0); g.lineTo(x + 24, 64);
    g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.18)';
  for (let i = 0; i < 130; i++) g.fillRect(Math.random() * 256, Math.random() * 64, 2, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Soft radial glow sprite for eye bloom / wake foam
export function makeGlowSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(87,242,229,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, inner.replace(',1)', ',.8)'));
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Foam ring texture for the water-entry wake
export function makeWakeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,.95)');
  grad.addColorStop(0.35, 'rgba(220,235,240,.55)');
  grad.addColorStop(0.7, 'rgba(190,215,225,.18)');
  grad.addColorStop(1.0, 'rgba(190,215,225,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  // speckle
  for (let i = 0; i < 240; i++) {
    const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 92;
    g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    g.beginPath();
    g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, Math.random() * 3.4 + 0.6, 0, 7);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
