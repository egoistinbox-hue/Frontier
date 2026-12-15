// textures.js — Procedural canvas textures. No external image assets:
// bark, mud, moss, leaves, reeds, lily pads, wood rings, glow sprites, mist.
// All generated from the level seed so materials vary between expeditions.

import * as THREE from 'three';
import { RNG } from './rng.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeat = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = 4;
  return tex;
}

function speckle(ctx, w, h, rng, count, alpha, light) {
  for (let i = 0; i < count; i++) {
    const v = rng.next();
    ctx.fillStyle = v < 0.5
      ? `rgba(0,0,0,${alpha * rng.next()})`
      : `rgba(${light},${alpha * rng.next()})`;
    ctx.fillRect(rng.next() * w, rng.next() * h, rng.range(1, 3), rng.range(1, 3));
  }
}

function barkTexture(rng) {
  const w = 512, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#3d3222');
  g.addColorStop(0.5, '#4a3d28');
  g.addColorStop(1, '#372c1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Long vertical furrows — the dominant cypress-bark feature.
  for (let i = 0; i < 340; i++) {
    const x = rng.next() * w;
    const dark = rng.chance(0.62);
    ctx.strokeStyle = dark
      ? `rgba(18,13,7,${rng.range(0.15, 0.5)})`
      : `rgba(122,102,70,${rng.range(0.1, 0.32)})`;
    ctx.lineWidth = rng.range(1, 5);
    ctx.beginPath();
    ctx.moveTo(x, -10);
    let cx = x;
    for (let y = 0; y <= h + 20; y += 42) {
      cx += rng.range(-7, 7);
      ctx.lineTo(cx, y);
    }
    ctx.stroke();
  }
  // Horizontal cracks / lenticel dashes.
  for (let i = 0; i < 130; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    ctx.strokeStyle = `rgba(15,10,5,${rng.range(0.2, 0.45)})`;
    ctx.lineWidth = rng.range(1, 2.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(8, 34), y + rng.range(-3, 3));
    ctx.stroke();
  }
  // Moss / algae patches, greener toward the bottom of the tile.
  for (let i = 0; i < 90; i++) {
    const x = rng.next() * w, y = h * (0.35 + rng.next() * 0.65);
    const r = rng.range(8, 42);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(74,96,52,${rng.range(0.1, 0.3)})`);
    rg.addColorStop(1, 'rgba(74,96,52,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Knots.
  for (let i = 0; i < 7; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    for (let r = 9; r > 1; r -= 2) {
      ctx.strokeStyle = `rgba(20,14,8,${0.25 + (9 - r) * 0.04})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  speckle(ctx, w, h, rng, 5200, 0.16, '210,190,150');
  return toTexture(c);
}

function mudTexture(rng) {
  const w = 512, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4c3d2a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = rng.next() * w, y = rng.next() * h, r = rng.range(6, 46);
    const dark = rng.chance(0.55);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, dark ? `rgba(38,29,18,${rng.range(0.12, 0.3)})` : `rgba(96,80,54,${rng.range(0.1, 0.26)})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Small stones and shell grit.
  for (let i = 0; i < 700; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    ctx.fillStyle = rng.chance(0.5) ? `rgba(150,140,120,${rng.range(0.15, 0.5)})` : `rgba(20,15,9,${rng.range(0.2, 0.5)})`;
    ctx.beginPath(); ctx.arc(x, y, rng.range(0.6, 2.2), 0, Math.PI * 2); ctx.fill();
  }
  // Rootlets and twig fragments.
  for (let i = 0; i < 120; i++) {
    const x = rng.next() * w, y = rng.next() * h;
    ctx.strokeStyle = `rgba(30,22,12,${rng.range(0.2, 0.45)})`;
    ctx.lineWidth = rng.range(0.7, 1.6);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + rng.range(-16, 16), y + rng.range(-16, 16), x + rng.range(-30, 30), y + rng.range(-30, 30));
    ctx.stroke();
  }
  speckle(ctx, w, h, rng, 4200, 0.14, '190,170,130');
  return toTexture(c);
}

function leafClusterTexture(rng) {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const greens = ['#2e4a22', '#3d5c2a', '#4f7034', '#5d7f3c', '#6d8f46', '#7ba24f'];
  for (let i = 0; i < 90; i++) {
    const x = w / 2 + rng.gaussian() * 52;
    const y = h / 2 + rng.gaussian() * 52;
    const len = rng.range(16, 34), wid = len * rng.range(0.32, 0.45);
    const ang = rng.next() * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = rng.pick(greens);
    ctx.globalAlpha = rng.range(0.75, 1);
    ctx.beginPath();
    ctx.moveTo(0, -len / 2);
    ctx.quadraticCurveTo(wid / 2, -len * 0.1, 0, len / 2);
    ctx.quadraticCurveTo(-wid / 2, -len * 0.1, 0, -len / 2);
    ctx.fill();
    // midrib
    ctx.strokeStyle = 'rgba(220,235,180,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -len / 2); ctx.lineTo(0, len / 2); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return toTexture(c, { repeat: false });
}

function reedTexture(rng, blades, hgt, hueA, hueB) {
  const w = 128, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < blades; i++) {
    const x = rng.next() * w;
    const bh = hgt * rng.range(0.55, 1);
    const lean = rng.range(-14, 14);
    const g = ctx.createLinearGradient(0, h, 0, h - bh);
    g.addColorStop(0, hueA);
    g.addColorStop(1, hueB);
    ctx.strokeStyle = g;
    ctx.lineWidth = rng.range(1.6, 3.4);
    ctx.beginPath();
    ctx.moveTo(x, h + 4);
    ctx.quadraticCurveTo(x + lean * 0.4, h - bh * 0.6, x + lean, h - bh);
    ctx.stroke();
  }
  return toTexture(c, { repeat: false });
}

function mossStrandTexture(rng) {
  const w = 64, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = 6 + rng.next() * (w - 12);
    const len = h * rng.range(0.45, 1);
    const sway = rng.range(-10, 10);
    ctx.strokeStyle = rng.chance(0.5)
      ? `rgba(122,138,96,${rng.range(0.5, 0.95)})`
      : `rgba(90,108,70,${rng.range(0.5, 0.95)})`;
    ctx.lineWidth = rng.range(1, 2.6);
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.quadraticCurveTo(x + sway * 0.3, len * 0.55, x + sway, len);
    ctx.stroke();
  }
  return toTexture(c, { repeat: false });
}

function lilyPadTexture(rng) {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, R = w * 0.47;
  // Irregular disc with a wedge notch.
  ctx.beginPath();
  const notch = 0.42;
  ctx.arc(cx, cy, R, notch, Math.PI * 2 - notch);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, R);
  g.addColorStop(0, '#4d7a38');
  g.addColorStop(0.7, '#3d6630');
  g.addColorStop(1, '#2c4f26');
  ctx.fillStyle = g;
  ctx.fill();
  // Veins radiating from the notch.
  ctx.strokeStyle = 'rgba(190,220,150,0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    const a = notch + (Math.PI * 2 - notch * 2) * (i / 13);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R * 0.96, cy + Math.sin(a) * R * 0.96);
    ctx.stroke();
  }
  // Edge wear + speckle.
  ctx.strokeStyle = 'rgba(140,110,60,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 2, notch + 0.2, Math.PI * 2 - notch - 0.2);
  ctx.stroke();
  speckle(ctx, w, h, rng, 500, 0.12, '200,230,160');
  return toTexture(c, { repeat: false });
}

function woodRingsTexture(rng) {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a6f48';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2 + rng.range(-14, 14), cy = h / 2 + rng.range(-14, 14);
  for (let r = 6; r < w * 0.75; r += rng.range(5, 11)) {
    ctx.strokeStyle = rng.chance(0.7)
      ? `rgba(96,72,40,${rng.range(0.35, 0.7)})`
      : `rgba(190,160,110,${rng.range(0.3, 0.6)})`;
    ctx.lineWidth = rng.range(1, 2.6);
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.25) {
      const rr = r + Math.sin(a * 3 + r) * 1.6;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Radial cracks.
  for (let i = 0; i < 9; i++) {
    const a = rng.next() * Math.PI * 2;
    ctx.strokeStyle = `rgba(50,36,18,${rng.range(0.4, 0.7)})`;
    ctx.lineWidth = rng.range(0.8, 1.8);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * w * 0.5, cy + Math.sin(a) * w * 0.5);
    ctx.stroke();
  }
  speckle(ctx, w, h, rng, 1600, 0.12, '220,200,160');
  return toTexture(c, { repeat: false });
}

function radialGlowTexture(rng, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const w = 128, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return toTexture(c, { repeat: false });
}

function mistTexture(rng) {
  const w = 256, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  // Cluster of offset soft blobs -> irregular puff.
  for (let i = 0; i < 22; i++) {
    const x = w / 2 + rng.gaussian() * 52;
    const y = h / 2 + rng.gaussian() * 30;
    const r = rng.range(26, 66);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${rng.range(0.10, 0.22)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return toTexture(c, { repeat: false });
}

function shaftTexture(rng) {
  const w = 64, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,240,0.85)');
  g.addColorStop(1, 'rgba(255,255,240,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Feather the sides.
  const side = ctx.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.25, 'rgba(0,0,0,0)');
  side.addColorStop(0.75, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, w, h);
  return toTexture(c, { repeat: false });
}

export function createTextures(seed) {
  const rng = new RNG(seed ^ 0x9e3779b9);
  return {
    bark: barkTexture(rng.fork()),
    mud: mudTexture(rng.fork()),
    leaf: leafClusterTexture(rng.fork()),
    reed: reedTexture(rng.fork(), 26, 250, '#3f5a28', '#8fa055'),
    grass: reedTexture(rng.fork(), 34, 150, '#465f2c', '#9db35e'),
    moss: mossStrandTexture(rng.fork()),
    lily: lilyPadTexture(rng.fork()),
    wood: woodRingsTexture(rng.fork()),
    glow: radialGlowTexture(rng.fork()),
    mist: mistTexture(rng.fork()),
    shaft: shaftTexture(rng.fork()),
  };
}
