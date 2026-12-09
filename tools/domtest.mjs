// Exercise the browser-side code paths (loader + additive material patches)
// under jsdom with a stubbed WebGL context, so wiring errors surface headlessly.
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const dom = new JSDOM(`<!doctype html><html><body>
  <canvas id="scene"></canvas>
  <div id="loading"><div class="bar"><i></i></div><div id="progress"></div></div>
  <button data-view="threeQuarter" class="active"></button>
  <button data-toggle="spots" class="on"></button>
</body></html>`, { url: 'http://localhost/', pretendToBeVisual: true });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 0);
globalThis.cancelAnimationFrame = clearTimeout;

globalThis.window.devicePixelRatio = 1;
globalThis.window.innerWidth = 1280;
globalThis.window.innerHeight = 720;
dom.window.requestAnimationFrame = globalThis.requestAnimationFrame;

// fetch the baked asset from disk
const bin = fs.readFileSync('public/hyena.bin');
globalThis.fetch = async () => ({
  ok: true,
  status: 200,
  arrayBuffer: async () => bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
});
dom.window.fetch = globalThis.fetch;

// stub WebGL so three's renderer constructor can run
const stubCtx = new Proxy({}, {
  get(target, prop) {
    if (prop === 'getExtension') return () => null;
    if (prop === 'VERSION') return 0x1f02;
    if (prop === 'getParameter') return (p) => {
      if (p === 0x1f02 || p === 0x1f01 || p === 0x8b8c) return 'WebGL 2.0 (stub)';
      return 8;
    };
    if (prop === 'getShaderParameter') return () => true;
    if (prop === 'getProgramParameter') return () => true;
    if (prop === 'getShaderInfoLog' || prop === 'getProgramInfoLog') return () => '';
    if (prop === 'getActiveUniform' || prop === 'getActiveAttrib') return () => ({ name: 'x', size: 1, type: 5126 });
    if (prop === 'getShaderPrecisionFormat') return () => ({ precision: 23, rangeMin: 127, rangeMax: 127 });
    if (prop === 'getContextAttributes') return () => ({});
    if (prop === 'createTexture' || prop === 'createBuffer' || prop === 'createProgram') return () => ({});
    if (prop === 'getSupportedExtensions') return () => [];
    if (typeof prop === 'string' && prop.toUpperCase() === prop) return 1;
    return () => {};
  },
});
const stub2d = {
  createRadialGradient: () => ({ addColorStop() {} }),
  createLinearGradient: () => ({ addColorStop() {} }),
  fillRect() {}, fillStyle: '', globalAlpha: 1,
  drawImage() {}, beginPath() {}, arc() {}, fill() {},
  getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  putImageData() {},
};
dom.window.HTMLCanvasElement.prototype.getContext = function (type) {
  if (type === '2d') return stub2d;
  return stubCtx;
};

const t0 = Date.now();
try {
  await import('../src/main.js');
  console.log('main.js imported ok in', Date.now() - t0, 'ms');
} catch (e) {
  // a stubbed GL context can't run PMREM; anything before that is what we test
  console.log('main.js reached the GPU path then stopped (expected in jsdom):', e.message.slice(0, 90));
}

// let async boot + a few frames run
await new Promise((r) => setTimeout(r, 2500));

const { loadHyena } = await import('../src/assets/loader.js');
const asset = await loadHyena('/hyena.bin');
const tris = asset.parts.reduce((a, p) => a + p.idx.length / 3, 0);
const verts = asset.parts.reduce((a, p) => a + p.pos.length / 3, 0);
console.log('parts', asset.parts.length, 'verts', verts, 'tris', tris);
const skin = asset.parts[0];
const bad = [...skin.pos].some((v) => !Number.isFinite(v));
console.log('skin finite:', !bad, '· ao present:', !!skin.ao, '· bbox', 
  [0,1,2].map(k => {
    let mn=1e9, mx=-1e9;
    for (let i=k;i<skin.pos.length;i+=3){ mn=Math.min(mn,skin.pos[i]); mx=Math.max(mx,skin.pos[i]); }
    return `${mn.toFixed(2)}..${mx.toFixed(2)}`;
  }).join(' '));

// verify the additive material patch produced extra GLSL in the final shader
const THREE = await import('three');
const { applyCoat, applyVertexAO } = await import('../src/shaders/coat.js');
const mat = new THREE.MeshStandardMaterial();
applyCoat(mat, {
  uSpots: { value: 1 }, uFur: { value: 0.5 },
  uSkinTop: { value: new THREE.Color(1,1,1) },
  uSkinBelly: { value: new THREE.Color(1,1,1) },
  uManeColor: { value: new THREE.Color(1,1,1) },
});
applyVertexAO(mat);
const shader = {
  uniforms: {},
  vertexShader: '#include <common>\n#include <begin_vertex>\n#include <worldpos_vertex>',
  fragmentShader: '#include <common>\n#include <color_fragment>\n#include <normal_fragment_maps>\n#include <aomap_fragment>',
};
mat.onBeforeCompile(shader, {});
console.log('coat in fs:', shader.fragmentShader.includes('uSpots'),
            '· fur normals:', shader.fragmentShader.includes('uFur'),
            '· ao varying:', shader.fragmentShader.includes('vAO'),
            '· worldpos:', shader.vertexShader.includes('vWorldPos'));
