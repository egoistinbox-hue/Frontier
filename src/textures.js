// Procedural textures for the scene — canvas-generated eyes, ground and grass.
// Seeded RNG so the coat is identical on every load.

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

export function makeEyeTexture(THREE) {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const rand = mulberry32(42);
  const cx = size / 2, cy = size / 2;

  // iris base — amber / hazel
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, cx);
  g.addColorStop(0, '#5a3a14');
  g.addColorStop(0.35, '#8a5f22');
  g.addColorStop(0.7, '#c08a2e');
  g.addColorStop(1, '#3d2708');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, cx, 0, Math.PI * 2); ctx.fill();

  // radial streaks
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const r0 = 18 + rand() * 20;
    const r1 = 60 + rand() * 55;
    ctx.strokeStyle = rand() > 0.5 ? '#e0aa3e' : '#6b4416';
    ctx.globalAlpha = 0.12 + rand() * 0.3;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // dark limbal ring
  ctx.strokeStyle = '#1c1206';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, cx - 6, 0, Math.PI * 2); ctx.stroke();

  // pupil
  ctx.fillStyle = '#050302';
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Dry savanna ground: cracked dusty earth with grass speckle.
// ---------------------------------------------------------------------------
export function makeGroundTexture(THREE) {
  const size = 1024;
  const [c, ctx] = makeCanvas(size);
  const rand = mulberry32(777);
  ctx.fillStyle = '#b99c6e';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size, y = rand() * size, r = 30 + rand() * 130;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? '#c9ad7d' : '#a8895c';
    g.addColorStop(0, tone + '66');
    g.addColorStop(1, tone + '00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // speckle
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#8f744c' : '#d3ba8a';
    ctx.globalAlpha = 0.15 + rand() * 0.3;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  ctx.globalAlpha = 1;
  // dry grass strokes
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size, y = rand() * size;
    ctx.strokeStyle = rand() > 0.4 ? '#9a8a4f' : '#7d6f3a';
    ctx.globalAlpha = 0.2 + rand() * 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 8, y - 4 - rand() * 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // cracks
  ctx.strokeStyle = '#7a6238';
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 40; i++) {
    let x = rand() * size, y = rand() * size;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 40; y += (rand() - 0.5) * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Single dry grass blade tuft (alpha card texture).
// ---------------------------------------------------------------------------
export function makeGrassTexture(THREE) {
  const w = 128, h = 128;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const rand = mulberry32(99);
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x0 = w / 2 + (rand() - 0.5) * 26;
    const bend = (rand() - 0.5) * 46;
    const topY = 6 + rand() * 34;
    const topX = x0 + bend;
    ctx.strokeStyle = rand() > 0.35 ? '#a08c4e' : '#7d6f3a';
    ctx.globalAlpha = 0.75 + rand() * 0.25;
    ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, h);
    ctx.quadraticCurveTo(x0 + bend * 0.3, h * 0.55, topX, topY);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
