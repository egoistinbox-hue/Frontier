// Offline screenshot renderer: boots the built app in headless Chromium
// (SwiftShader WebGL2) and captures every camera preset for both scenes.
//
//   node tools/shoot.mjs                 → every shot, both scenes
//   node tools/shoot.mjs desert 0 2      → desert, shots 0 and 2
//   node tools/shoot.mjs ocean           → all ocean shots
//
// Output: shots/<scene>-<idx>-<id>.jpg  (1280×720, JPEG q92)

import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright-core';
import { createServer } from 'vite';
import { brotliDecompressSync } from 'node:zlib';
import { mkdirSync, writeFileSync, existsSync, rmSync, readFileSync } from 'node:fs';
const readFileSyncUtf8Buf = (p) => readFileSync(p);
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const camArg = args.find((a) => a.startsWith('--cam='));
let customCam = null;
if (camArg) {
  const [px, py, pz, lx, ly, lz, fov] = camArg.slice(6).split(',').map(Number);
  customCam = { pos: [px, py, pz], look: [lx, ly, lz], fov: fov || 50 };
}
const SCENE_KEYS = ['desert', 'ocean', 'crashDesert', 'crashCity', 'crashSnow'];
const onlyScene = args[0] && SCENE_KEYS.includes(args[0]) ? args[0] : null;
const onlyShots = args.slice(onlyScene ? 1 : 0).map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n));
const customIdx = args.indexOf('--cam=');

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'shots');
mkdirSync(OUT, { recursive: true });

// --- prepare the bundled chromium's shard libs (nss/nspr) in a temp dir ---------
const TMP = path.join(os.tmpdir(), 'frontier-cr');
if (!existsSync(path.join(TMP, 'lib', 'libnss3.so'))) {
  mkdirSync(TMP, { recursive: true });
  const binDir = path.join(ROOT, 'node_modules', '@sparticuz', 'chromium', 'bin');
  const untar = (name) => {
    const tar = path.join(TMP, name + '.tar');
    const br = readFileSyncUtf8Buf(path.join(binDir, name + '.tar.br')); writeFileSync(tar, brotliDecompressSync(new Uint8Array(br)));
    execFileSync('tar', ['xf', tar, '-C', TMP]);
    rmSync(tar, { force: true });
  };
  untar('al2023');
  mkdirSync(path.join(TMP, 'sw'), { recursive: true });
  const swTar = path.join(TMP, 'sw.tar');
  writeFileSync(swTar, brotliDecompressSync(new Uint8Array(readFileSyncUtf8Buf(path.join(binDir, 'swiftshader.tar.br')))));
  execFileSync('tar', ['xf', swTar, '-C', path.join(TMP, 'sw')]);
  rmSync(swTar, { force: true });
}
process.env.LD_LIBRARY_PATH = [path.join(TMP, 'lib'), process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');

// --- static server (vite preview of the build output, or dev middleware) --------
const server = await createServer({
  root: ROOT,
  server: { port: 0, host: '127.0.0.1', strictPort: false },
  logLevel: 'error',
});
await server.listen();
const port = server.config.server.port || server.httpServer.address().port;
const base = `http://127.0.0.1:${port}`;
console.log('vite server on', base);

const execPath = await chromium.executablePath();
const browser = await pw.launch({
  executablePath: execPath,
  args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));

const mode = onlyScene || 'desert';
async function loadScene(scene) {
  const t0 = Date.now();
  await page.goto(`${base}/?scene=${scene}&shot=1`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.__READY === true', null, { timeout: 240000 });
  console.log(`loaded ${scene} in ${Date.now() - t0} ms`);
}
await loadScene(mode);
console.log('NaN scan:', JSON.stringify(await page.evaluate(() => window.__NAN())));

// presets come from the page itself so they never drift from the app
const presets = await page.evaluate(async () => {
  const m = await import('/src/world/presets.js');
  return m.cameraPresets;
});

let idxs = presets[mode].map((_, i) => i);
if (onlyShots.length) idxs = idxs.filter((i) => onlyShots.includes(i));

if (customCam) {
  await page.evaluate(([m, ix, cam]) => window.__GOTO(m, ix, cam), [mode, onlyShots[0] ?? 0, customCam]);
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__RENDER());
  const file = path.join(OUT, `custom-${mode}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
  console.log('saved', path.relative(ROOT, file));
} else for (const i of idxs) {
  const ok = await page.evaluate(([m, ix]) => window.__GOTO(m, ix), [mode, i]);
  if (!ok) { console.log('shot failed', i); continue; }
  await page.waitForTimeout(350);
  await page.evaluate(() => window.__RENDER());
  const p = presets[mode][i];
  const file = path.join(OUT, `${mode}-${String(i).padStart(2, '0')}-${p.id}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
  console.log('saved', path.relative(ROOT, file));
}

await browser.close();
await server.close();
process.exit(0);
