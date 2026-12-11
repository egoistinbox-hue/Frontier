#!/usr/bin/env node
// Ground-truth FrontierOS HTML Reference Capture for the Visual 1:1 Check Gate.
// Serves arena/5d73d190-frontier and captures deterministic 1920x1080 PNGs across
// shell chrome, themes, menus/overlays, all apps + sub-tabs, and all 8 screensavers.

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import puppeteer from '/tmp/visgate_node/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';

const chromium = (await import('/tmp/visgate_node/node_modules/@sparticuz/chromium/build/index.js')).default;

const REF_DIR = process.argv[2] || '/tmp/ref_5d73d190';
const OUT_DIR = process.argv[3] || path.resolve('Saved/VisualGate/Reference');
const FILTER = process.argv[4] || '';

fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.facet': 'application/octet-stream',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let full = path.join(rootDir, rel);
      if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
        full = path.join(full, 'index.html');
      }
      if (!fs.existsSync(full)) {
        res.writeHead(404);
        res.end('Not found: ' + rel);
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const needsSnap = (id) => {
  if (FILTER && !id.includes(FILTER)) return false;
  if (process.env.FORCE_RECAPTURE === '1') return true;
  return !fs.existsSync(path.join(OUT_DIR, `ref_${id}.png`));
};

const { server, port } = await startStaticServer(REF_DIR);
const BASE_URL = `http://127.0.0.1:${port}`;
console.log(`Serving ${REF_DIR} on ${BASE_URL}`);

const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath: exe,
  headless: chromium.headless,
  protocolTimeout: 120000,
  args: [
    ...chromium.args,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--window-size=1920,1080',
  ],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: `/tmp/al2023_lib/lib:/tmp:${process.env.LD_LIBRARY_PATH || ''}`,
  },
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
});

async function newFrontierPage(extraInitFn = null) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => {
    const FIXED_MS = Date.UTC(2026, 10, 25, 14, 32, 0);
    const OrigDate = Date;
    class FrozenDate extends OrigDate {
      constructor(...args) {
        if (args.length === 0) super(FIXED_MS);
        else super(...args);
      }
      static now() { return FIXED_MS; }
    }
    window.Date = FrozenDate;
    window.__rafPaused = false;
    const __pausedQueue = [];
    const origRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => {
      if (window.__rafPaused) {
        __pausedQueue.push(cb);
        return __pausedQueue.length;
      }
      return origRaf(cb);
    };
    window.__setRafPaused = (p) => {
      window.__rafPaused = p;
      if (!p) {
        while (__pausedQueue.length) {
          origRaf(__pausedQueue.shift());
        }
      }
    };
  });
  if (extraInitFn) await page.evaluateOnNewDocument(extraInitFn);
  await page.goto(`${BASE_URL}/index.html`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => !!window.FrontierOS?.wm && document.getElementById('boot')?.classList.contains('done'), { timeout: 20000 }).catch(() => {});
  await wait(300);
  return page;
}

async function snap(page, id) {
  if (!needsSnap(id)) return;
  const out = path.join(OUT_DIR, `ref_${id}.png`);
  await page.evaluate(() => window.__setRafPaused?.(true)).catch(() => {});
  await wait(50);
  await page.screenshot({ path: out, optimizeForSpeed: true });
  await page.evaluate(() => window.__setRafPaused?.(false)).catch(() => {});
  console.log(`Captured ${out}`);
}

try {
  // 0. Boot screen
  if (needsSnap('boot')) {
    const pBoot = await browser.newPage();
    await pBoot.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await pBoot.goto(`${BASE_URL}/index.html`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await wait(120);
    await snap(pBoot, 'boot');
    await pBoot.close();
  }

  // 1. Shell states
  const shellIds = ['lock', 'home_graphite', 'home_black', 'home_day', 'drawer', 'shade', 'recents_empty', 'overlay_volume_hud', 'overlay_headsup'];
  if (shellIds.some(needsSnap)) {
    const p = await newFrontierPage();
    await snap(p, 'lock');
    await p.evaluate(() => {
      const lk = document.getElementById('lock');
      if (lk) lk.dispatchEvent(new PointerEvent('pointerdown', { clientX: 960, clientY: 500, bubbles: true }));
      if (lk) lk.dispatchEvent(new PointerEvent('pointerup', { clientX: 960, clientY: 500, bubbles: true }));
    });
    await wait(550);
    await snap(p, 'home_graphite');
    if (needsSnap('home_black')) {
      await p.evaluate(() => FrontierOS.settings.set('theme', 'graphite'));
      await wait(200);
      await snap(p, 'home_black');
    }
    if (needsSnap('home_day')) {
      await p.evaluate(() => FrontierOS.settings.set('theme', 'day'));
      await wait(200);
      await snap(p, 'home_day');
    }
    await p.evaluate(() => FrontierOS.settings.set('theme', 'midnight'));
    if (needsSnap('drawer')) {
      await p.evaluate(() => FrontierOS.launcher.openDrawer());
      await wait(350);
      await snap(p, 'drawer');
    }
    if (needsSnap('shade')) {
      await p.evaluate(() => { FrontierOS.launcher.closeDrawer(); FrontierOS.shade.show(); });
      await wait(350);
      await snap(p, 'shade');
      await p.evaluate(() => FrontierOS.shade.close());
    }
    if (needsSnap('recents_empty')) {
      await p.evaluate(() => FrontierOS.wm.overview());
      await wait(300);
      await snap(p, 'recents_empty');
      await p.evaluate(() => FrontierOS.wm.home());
    }
    if (needsSnap('overlay_volume_hud')) {
      await p.evaluate(() => FrontierOS.ui.volumeHud(0.68));
      await wait(150);
      await snap(p, 'overlay_volume_hud');
      await wait(1600);
    }
    if (needsSnap('overlay_headsup')) {
      await p.evaluate(() => FrontierOS.notifications.post({ app: 'settings', title: 'Track telemetry synced', text: 'Cloud save updated · 3.7.2 Graphite' }));
      await wait(200);
      await snap(p, 'overlay_headsup');
    }
    await p.close();
  }

  // 2. Apps
  const appIds = [
    'app_configurator_overview', 'app_configurator_suspension', 'app_configurator_drivetrain',
    'app_configurator_gearbox', 'app_configurator_tires', 'app_configurator_brakes',
    'app_configurator_aero', 'app_configurator_engine', 'app_paint_body', 'app_lighting',
    'app_cockpit_design0', 'app_cockpit_design1', 'app_cockpit_design2', 'app_cockpit_design3',
    'app_cockpit_design4', 'app_cockpit_display', 'app_energy', 'app_telemetry', 'app_store_featured',
    'app_settings_connection', 'app_settings_profile', 'app_settings_display', 'app_settings_style',
    'app_settings_sound', 'app_settings_notifications', 'app_settings_units', 'app_settings_apps',
    'app_settings_screensaver', 'app_settings_system', 'app_gallery', 'app_messaging', 'app_radio',
    'app_online', 'app_finance', 'app_exchange', 'app_newsstand', 'app_neondrift', 'app_lanerush',
    'app_breaker', 'app_tiles2048', 'recents_apps',
  ];
  if (appIds.some(needsSnap)) {
    const p = await newFrontierPage(() => {
      localStorage.setItem('frontier.os.welcomed', 'true');
      localStorage.setItem('frontier.os.settings', JSON.stringify({ lockScreen: false, animations: 'off', ui: 5 }));
    });
    await p.evaluate(() => {
      for (const id of ['telemetry', 'newsstand', 'neondrift', 'lanerush', 'breaker', 'tiles2048']) {
        FrontierOS.packages.installed.add(id);
      }
      FrontierOS.packages._save();
    });

    let prevAppId = null;
    const openApp = async (id, intent = {}) => {
      if (prevAppId && prevAppId !== id) {
        await p.evaluate((pid) => FrontierOS.wm.close(pid), prevAppId).catch(() => {});
      }
      prevAppId = id;
      await p.evaluate((appId, appIntent) => FrontierOS.launch(appId, appIntent), id, intent);
      await wait(350);
    };

    const cfgTabs = ['overview', 'suspension', 'drivetrain', 'gearbox', 'tires', 'brakes', 'aero', 'engine'];
    if (cfgTabs.some((t) => needsSnap(`app_configurator_${t}`))) {
      await openApp('configurator');
      await snap(p, 'app_configurator_overview');
      for (const tab of cfgTabs.slice(1)) {
        if (!needsSnap(`app_configurator_${tab}`)) continue;
        await p.evaluate((t) => {
          const btns = [...document.querySelectorAll('.window[data-app="configurator"] button')];
          btns.find((x) => x.textContent.trim().toLowerCase().includes(t === 'tires' ? 'tyre' : t))?.click();
        }, tab);
        await wait(250);
        await snap(p, `app_configurator_${tab}`);
      }
    }

    if (needsSnap('app_paint_body')) {
      await openApp('paint');
      await snap(p, 'app_paint_body');
    }

    if (needsSnap('app_lighting')) {
      await openApp('lighting');
      await snap(p, 'app_lighting');
    }

    if ([0, 1, 2, 3, 4].some((i) => needsSnap(`app_cockpit_design${i}`)) || needsSnap('app_cockpit_display')) {
      await openApp('cockpit');
      for (let i = 0; i < 5; i++) {
        if (!needsSnap(`app_cockpit_design${i}`)) continue;
        await p.evaluate((idx) => document.querySelectorAll('.window[data-app="cockpit"] .ck-card')[idx]?.click(), i);
        await wait(350);
        await snap(p, `app_cockpit_design${i}`);
      }
      if (needsSnap('app_cockpit_display')) {
        await p.evaluate(() => [...document.querySelectorAll('.window[data-app="cockpit"] button')].find((b) => b.textContent.trim() === 'Display')?.click());
        await wait(250);
        await snap(p, 'app_cockpit_display');
      }
    }

    for (const [sid, aid, intent] of [
      ['app_energy', 'energy', {}],
      ['app_telemetry', 'telemetry', {}],
      ['app_store_featured', 'store', {}],
      ['app_settings_connection', 'settings', { page: 'network' }],
      ['app_settings_profile', 'settings', { page: 'profile' }],
      ['app_settings_display', 'settings', { page: 'display' }],
      ['app_settings_style', 'settings', { page: 'style' }],
      ['app_settings_sound', 'settings', { page: 'sound' }],
      ['app_settings_notifications', 'settings', { page: 'notifications' }],
      ['app_settings_units', 'settings', { page: 'units' }],
      ['app_settings_apps', 'settings', { page: 'apps' }],
      ['app_settings_screensaver', 'settings', { page: 'screensaver' }],
      ['app_settings_system', 'settings', { page: 'system' }],
      ['app_gallery', 'gallery', {}],
      ['app_messaging', 'messaging', {}],
      ['app_radio', 'radio', {}],
      ['app_online', 'online', {}],
      ['app_finance', 'finance', {}],
      ['app_exchange', 'exchange', {}],
      ['app_newsstand', 'newsstand', {}],
      ['app_neondrift', 'neondrift', {}],
      ['app_lanerush', 'lanerush', {}],
      ['app_breaker', 'breaker', {}],
      ['app_tiles2048', 'tiles2048', {}],
    ]) {
      if (!needsSnap(sid)) continue;
      await openApp(aid, intent);
      await snap(p, sid);
    }

    if (needsSnap('recents_apps')) {
      if (prevAppId) await p.evaluate((pid) => FrontierOS.wm.close(pid), prevAppId).catch(() => {});
      await p.evaluate(() => {
        FrontierOS.launch('settings', { page: 'network' });
        FrontierOS.launch('gallery');
        FrontierOS.launch('radio');
      });
      await wait(300);
      await p.evaluate(() => FrontierOS.wm.overview());
      await wait(300);
      await snap(p, 'recents_apps');
    }
    await p.close();
  }

  // 3. Standalone Lobby
  if (needsSnap('lobby_page')) {
    const pLobby = await browser.newPage();
    await pLobby.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await pLobby.goto(`${BASE_URL}/lobby/index.html`, { waitUntil: 'networkidle0', timeout: 30000 });
    await wait(300);
    await snap(pLobby, 'lobby_page');
    await pLobby.close();
  }

  // 4. All 8 Screensavers
  const saverNames = ['filament', 'abyss', 'bloom', 'silk', 'rose', 'tulips', 'lilies', 'cherry'];
  for (let i = 1; i <= 8; i++) {
    const sid = `saver_${i}_${saverNames[i - 1]}`;
    if (!needsSnap(sid)) continue;
    const pSaver = await browser.newPage();
    await pSaver.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await pSaver.evaluateOnNewDocument(() => {
      const FIXED_MS = Date.UTC(2026, 10, 25, 14, 32, 0);
      const OrigDate = Date;
      class FrozenDate extends OrigDate {
        constructor(...args) { if (args.length === 0) super(FIXED_MS); else super(...args); }
        static now() { return FIXED_MS; }
      }
      window.Date = FrozenDate;
      window.__rafPaused = false;
      const origRaf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => (window.__rafPaused ? 0 : origRaf(cb));
      window.__setRafPaused = (p) => { window.__rafPaused = p; };
    });
    await pSaver.goto(`${BASE_URL}/screensavers/index.html?scene=${i}&q=low&t=3.5&clock=1&cycle=0`, { waitUntil: 'networkidle0', timeout: 30000 });
    await wait(250);
    await pSaver.keyboard.press('Space').catch(() => {});
    await wait(120);
    await snap(pSaver, sid);
    await pSaver.close();
  }
} finally {
  await browser.close();
  server.close();
}
