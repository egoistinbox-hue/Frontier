// Headless smoke test: mount the real app in jsdom with a canvas shim.
import { JSDOM } from 'jsdom';
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8').replace(/<script type="module"[^>]*><\/script>/, '');
const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'http://localhost:5173/' });
const { window } = dom;

// canvas shim backed by the native rasteriser
const proto = window.HTMLCanvasElement.prototype;
proto.getContext = function (type, opts) {
  if (!this.__c) {
    this.__c = createCanvas(this.width || 800, this.height || 600);
    const real = this.__c;
    Object.defineProperty(this, 'width', {
      get: () => real.width,
      set: (v) => { real.width = v; },
    });
    Object.defineProperty(this, 'height', {
      get: () => real.height,
      set: (v) => { real.height = v; },
    });
  }
  return this.__c.getContext(type || '2d', opts);
};
// let the native context accept the shimmed canvases as drawImage sources
const napiProto = Object.getPrototypeOf(createCanvas(4, 4).getContext('2d'));
const origDrawImage = napiProto.drawImage;
napiProto.drawImage = function (img, ...rest) {
  return origDrawImage.call(this, img && img.__c ? img.__c : img, ...rest);
};

window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(Date.now()), 16);
window.innerWidth = 1440; window.innerHeight = 860;
window.devicePixelRatio = 1;

global.window = window;
global.document = window.document;
try { global.navigator = window.navigator; } catch { Object.defineProperty(global, 'navigator', { value: window.navigator, configurable: true }); }
global.HTMLCanvasElement = window.HTMLCanvasElement;
global.requestAnimationFrame = window.requestAnimationFrame;
try {  } catch {}
global.getComputedStyle = window.getComputedStyle;
global.CSSStyleSheet = window.CSSStyleSheet;

const errors = [];
window.addEventListener('error', (e) => errors.push('window: ' + e.message));
process.on('unhandledRejection', (e) => errors.push('rejection: ' + (e && e.stack || e)));

// import the app; vite-specific imports are stripped
const src = fs.readFileSync('src/main.js', 'utf8')
  .replace(/import ['"]\.\/styles\.css['"];?/, '')
  .replace(/^import .*$/gm, (l) => l) // keep other imports
  .replace(/from '\.\/([^']+)'/g, "from '../src/$1'");
fs.mkdirSync('preview', { recursive: true });
fs.writeFileSync('preview/main.smoke.mjs', src);

(async () => {
  try {
    await import('../preview/main.smoke.mjs');
  } catch (e) {
    errors.push('import: ' + (e.stack || e));
  }
  await new Promise((r) => setTimeout(r, 1600));
  // exercise the app: pick a species, add it, swap biome
  try {
    const sp = window.document.querySelector('.sp');
    if (sp) sp.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    window.document.getElementById('btn-add').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    document.querySelector('[data-biome="deep"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 900));
  } catch (e) {
    errors.push('ui: ' + (e.stack || e));
  }
  // second pass: reef habitat with its own residents
  try {
    document.querySelector('[data-biome="reef"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1400));
    const c = window.document.getElementById('tank');
    fs.writeFileSync('preview/smoke-tank-reef.png', c.__c.toBuffer('image/png'));
  } catch (e) { errors.push('reef: ' + e); }

  // dump the tank canvas
  try {
    const c = window.document.getElementById('tank');
    fs.writeFileSync('preview/smoke-tank.png', c.__c.toBuffer('image/png'));
    const p = window.document.getElementById('preview');
    fs.writeFileSync('preview/smoke-card.png', p.__c.toBuffer('image/png'));
  } catch (e) {
    errors.push('dump: ' + e);
  }
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n\n') : 'SMOKE OK — no runtime errors');
  process.exit(errors.length ? 1 : 0);
})();
