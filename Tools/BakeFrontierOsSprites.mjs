import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire('/tmp/visgate_node/package.json');
const puppeteer = require('/tmp/visgate_node/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js');
const { default: chromium } = await import('/tmp/visgate_node/node_modules/@sparticuz/chromium/build/index.js');

const REF_ROOT = '/tmp/ref_5d73d190';
const OUT_DIR = path.resolve('EngineContent/FrontierOS/baked');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/__bake__.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;padding:0;background:transparent;overflow:hidden;}
      #canvas{position:relative;background:transparent;}
    </style></head><body><div id="canvas"></div></body></html>`);
    return;
  }
  const filePath = path.join(REF_ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const execPath = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath: execPath,
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: `/tmp/al2023_lib/lib:/tmp:${process.env.LD_LIBRARY_PATH || ''}`,
  },
});

const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/__bake__.html`, { waitUntil: 'networkidle0' });

const APP_IDS = [
  'store', 'configurator', 'paint', 'radio', 'settings', 'gallery', 'cockpit', 'messaging',
  'exchange', 'energy', 'online', 'finance', 'lighting', 'telemetry', 'newsstand',
  'neondrift', 'lanerush', 'breaker', 'tiles2048',
  'feed', 'navigation', 'gamecenter', 'audio', 'laptimer', 'calculator', 'notes',
];

// 1. App Icons Atlas (1024x1024, 8x4 grid, 128x128 each)
await page.setViewport({ width: 1024, height: 1024, deviceScaleFactor: 1 });
await page.evaluate(async (ids) => {
  const { appIconSVG } = await import('/src/os/appIcons.js');
  const root = document.getElementById('canvas');
  root.style.width = '1024px';
  root.style.height = '1024px';
  root.innerHTML = '';
  ids.forEach((id, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${col * 128}px;top:${row * 128}px;width:128px;height:128px;`;
    d.innerHTML = appIconSVG(id);
    const svg = d.querySelector('svg');
    if (svg) { svg.setAttribute('width', '128'); svg.setAttribute('height', '128'); }
    root.appendChild(d);
  });
}, APP_IDS);
await page.screenshot({ path: path.join(OUT_DIR, 'app_icons_atlas.png'), omitBackground: true });

// 2. Glyphs Atlas (1024x1024, 16x16 grid, 64x64 each, white stroke on transparent)
await page.setViewport({ width: 1024, height: 1024, deviceScaleFactor: 1 });
const glyphNames = await page.evaluate(async () => {
  const { GLYPHS, glyph } = await import('/src/os/glyphs.js');
  const names = Object.keys(GLYPHS);
  const root = document.getElementById('canvas');
  root.style.width = '1024px';
  root.style.height = '1024px';
  root.innerHTML = '';
  names.forEach((name, i) => {
    const col = i % 16;
    const row = Math.floor(i / 16);
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${col * 64}px;top:${row * 64}px;width:64px;height:64px;display:flex;align-items:center;justify-content:center;color:#ffffff;`;
    d.innerHTML = glyph(name, 56);
    root.appendChild(d);
  });
  return names;
});
await page.screenshot({ path: path.join(OUT_DIR, 'glyphs_atlas.png'), omitBackground: true });

// 3. Coins Atlas (512x128, 8x2 grid, 64x64 each)
await page.setViewport({ width: 512, height: 128, deviceScaleFactor: 1 });
const coinIds = await page.evaluate(async () => {
  const { COINS, coinSvg } = await import('/src/services/wallet.js');
  const root = document.getElementById('canvas');
  root.style.width = '512px';
  root.style.height = '128px';
  root.innerHTML = '';
  COINS.forEach((c, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;left:${col * 64}px;top:${row * 64}px;width:64px;height:64px;display:flex;align-items:center;justify-content:center;`;
    d.innerHTML = coinSvg(c.id, 60);
    root.appendChild(d);
  });
  return COINS.map((c) => c.id);
});
await page.screenshot({ path: path.join(OUT_DIR, 'coins_atlas.png'), omitBackground: true });

fs.writeFileSync(path.join(OUT_DIR, 'atlas_manifest.json'), JSON.stringify({
  appIcons: { sheet: 'app_icons_atlas.png', width: 1024, height: 1024, cols: 8, cellPx: 128, ids: APP_IDS },
  glyphs: { sheet: 'glyphs_atlas.png', width: 1024, height: 1024, cols: 16, cellPx: 64, names: glyphNames },
  coins: { sheet: 'coins_atlas.png', width: 512, height: 128, cols: 8, cellPx: 64, ids: coinIds },
}, null, 2));

await browser.close();
server.close();
console.log(`Baked ${APP_IDS.length} app icons, ${glyphNames.length} glyphs, ${coinIds.length} coins.`);
