// main.js — Frontier HMI OS shell: launcher, widgets, app window, settings.
// Android-style vehicle OS prototype (HTML/CSS/WebGPU) — apps are real, stateful
// modules registered below; the C++ port keeps this exact shell/app contract.

import { S, emit, onChange, resetAll, vehicleSpecs } from './store.js';
import { apps1 } from './apps1.js';
import { apps2, storeApps } from './apps2.js';

// ── App registry: id -> { title, sub, icon, tile, render } ────────────────────
const META = {
  configurator: { title: 'Configurator', icon: '🚗', tile: 'linear-gradient(140deg,#3a4152,#14161c)' },
  paint:        { title: 'Paint',        icon: '🎨', tile: 'linear-gradient(140deg,#c2410c,#7c2d12)' },
  audio:        { title: 'Audio',        icon: '🔊', tile: 'linear-gradient(140deg,#0e7490,#164e63)' },
  radio:        { title: 'Radio',        icon: '🎙️', tile: 'linear-gradient(140deg,#b91c1c,#7f1d1d)' },
  games:        { title: 'Game Centre',  icon: '🎮', tile: 'linear-gradient(140deg,#6d28d9,#312e81)' },
  store:        { title: 'Play Store',   icon: '🛍️', tile: 'linear-gradient(140deg,#15803d,#14532d)' },
  feed:         { title: 'Feed',         icon: '📰', tile: 'linear-gradient(140deg,#0369a1,#0c4a6e)' },
  nav:          { title: 'Navigation',   icon: '🧭', tile: 'linear-gradient(140deg,#0f766e,#134e4a)' },
  settings:     { title: 'Settings',     icon: '⚙️', tile: 'linear-gradient(140deg,#525252,#262626)' },
  weather:      { title: 'Weather',      icon: '🌦️', tile: 'linear-gradient(140deg,#2563eb,#06b6d4)' },
  obd:          { title: 'OBD',          icon: '🔧', tile: 'linear-gradient(140deg,#374151,#111827)' },
  dashcam:      { title: 'Dashcam',      icon: '📷', tile: 'linear-gradient(140deg,#7c2d12,#ea580c)' },
  conecrusher:  { title: 'Cone Crusher', icon: '🎯', tile: 'linear-gradient(140deg,#be185d,#f59e0b)' },
};
const REGISTRY = { ...apps1, ...apps2, ...storeApps };
// store-bundled apps open their host app where appropriate
REGISTRY.conecrusher = apps2.games;

// ── Settings app (OS-level) ───────────────────────────────────────────────────
const settingsApp = {
  title: 'Settings', sub: 'OS · theme · display · data',
  render(body, api) {
    body.innerHTML = `
      <div class="grid2">
        <div class="card"><h3>APPEARANCE</h3><div id="setAccent"></div><div id="setWall"></div><div id="setFont"></div><div id="setBright"></div></div>
        <div>
          <div class="card"><h3>SYSTEM</h3>
            <div class="listrow"><div style="flex:1">Reduce motion<div class="dim small">Calms transitions and turntable spin</div></div><label class="switch"><input type="checkbox" id="motionTgl" ${S.settings.motion ? '' : 'checked'}><i></i></label></div>
            <div class="listrow"><div style="flex:1">Frontier OS<div class="dim small">Prototype build 13 · HTML/WebGPU → C++ path</div></div><span class="chip">v0.13</span></div>
            <div class="listrow"><div style="flex:1">Storage<div class="dim small">Apps & vehicle data</div></div><span class="dim">1.2 GB</span></div>
          </div>
          <div class="card"><h3>DATA</h3>
            <div class="small dim" style="margin-bottom:10px">Reset clears configuration, paint, installed store apps and best lap.</div>
            <button class="btn danger" id="resetBtn">Reset HMI to factory</button>
          </div>
        </div>
      </div>`;
    const accents = [['#ff6a1a', 'Ember'], ['#3d9be8', 'Glacier'], ['#43d17c', 'Forest'], ['#b78bff', 'Violet'], ['#ff4545', 'Race Red']];
    const acc = document.createElement('div');
    acc.innerHTML = '<div class="small dim" style="margin:8px 0">ACCENT THEME</div>';
    const row = document.createElement('div'); row.className = 'row';
    for (const [c] of accents) {
      const sw = document.createElement('button');
      sw.className = 'swatch' + (S.settings.accent === c ? ' on' : '');
      sw.style.background = c;
      sw.onclick = () => { S.settings.accent = c; emit(); api.renderApp('settings'); };
      row.appendChild(sw);
    }
    acc.appendChild(row);
    body.querySelector('#setAccent').appendChild(acc);

    const wall = document.createElement('div');
    wall.innerHTML = '<div class="small dim" style="margin:12px 0 6px">WALLPAPER</div>';
    const seg = document.createElement('div'); seg.className = 'seg';
    for (const w of ['carbon', 'sunset', 'ocean', 'forest']) {
      const b = document.createElement('button');
      b.textContent = w[0].toUpperCase() + w.slice(1);
      if (S.settings.wallpaper === w) b.className = 'on';
      b.onclick = () => { S.settings.wallpaper = w; emit(); api.renderApp('settings'); };
      seg.appendChild(b);
    }
    wall.appendChild(seg);
    body.querySelector('#setWall').appendChild(wall);

    const font = document.createElement('div');
    font.innerHTML = '<div class="small dim" style="margin:12px 0 6px">FONT SIZE</div>';
    const fr = document.createElement('input');
    fr.type = 'range'; fr.min = 0.85; fr.max = 1.25; fr.step = 0.05; fr.value = S.settings.fontScale;
    fr.oninput = () => { S.settings.fontScale = +fr.value; emit(); };
    font.appendChild(fr);
    body.querySelector('#setFont').appendChild(font);

    const bright = document.createElement('div');
    bright.innerHTML = '<div class="small dim" style="margin:12px 0 6px">DISPLAY BRIGHTNESS</div>';
    const br = document.createElement('input');
    br.type = 'range'; br.min = 40; br.max = 100; br.value = S.settings.brightness;
    br.oninput = () => { S.settings.brightness = +br.value; emit(); };
    bright.appendChild(br);
    body.querySelector('#setBright').appendChild(bright);

    body.querySelector('#motionTgl').onchange = (e) => { S.settings.motion = !e.target.checked; emit(); };
    body.querySelector('#resetBtn').onclick = () => { resetAll(); api.toast('Factory reset complete'); api.goHome(); };
    return null;
  },
};
REGISTRY.settings = settingsApp;
META.settings.sub = 'OS settings';

// ── Shell ─────────────────────────────────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const display = $('display');
let cleanup = null;
let currentApp = null;

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2400);
}

const api = {
  open: (id) => openApp(id),
  toast,
  renderApp: (id) => openApp(id),
  goHome: () => goHome(),
};

function applySettings() {
  document.documentElement.style.setProperty('--accent', S.settings.accent);
  display.style.setProperty('--font-scale', S.settings.fontScale);
  $('wallpaper').className = S.settings.wallpaper;
  $('brightness-veil').style.opacity = String(1 - S.settings.brightness / 100);
}

function renderHome() {
  const sp = vehicleSpecs();
  $('w-vehicle').innerHTML = `
    <h4>VEHICLE · ${S.config.drivetrain} · ${S.config.rideMode.toUpperCase()}</h4>
    <div class="corner-readouts">
      <div class="psi">FL<b>35</b>psi</div><div class="car-top">🚙</div><div class="psi">FR<b>35</b>psi</div>
      <div class="psi">RL<b>35</b>psi</div><div class="small dim" style="text-align:center">${sp.groundClearance} mm clearance<br>${sp.power} hp · ${sp.zeroToHundred.toFixed(1)}s</div><div class="psi">RR<b>35</b>psi</div>
    </div>
    <div class="row" style="margin-top:10px">
      <button class="btn ghost" id="lockBtn" style="padding:7px 13px">${S.locked ? '🔒 Locked' : '🔓 Unlocked'}</button>
      <button class="btn ghost" id="cfgBtn" style="padding:7px 13px">Configure</button>
      <span class="chip" style="background:${S.paint.color};color:#fff">${S.paint.finish} paint</span>
    </div>`;
  $('lockBtn').onclick = () => { S.locked = !S.locked; emit(); toast(S.locked ? 'Vehicle locked' : 'Vehicle unlocked'); };
  $('cfgBtn').onclick = () => openApp('configurator');

  $('w-nav').innerHTML = `
    <h4>NAVIGATION</h4>
    <div class="big">Deadwood</div>
    <div class="sub">Main Gate · 12.4 km · ETA 17 min</div>
    <div class="sub">⚠ Falling-tree reports on Forest Rd</div>
    <button class="btn ghost" style="margin-top:10px;padding:7px 13px" onclick="void(0)" id="navBtn">Open Navigation</button>`;
  $('navBtn').onclick = () => openApp('nav');

  $('w-lobby').innerHTML = `
    <h4>LOBBY · GAME CENTRE</h4>
    <div class="big">4/6</div>
    <div class="sub">players waiting · 3 ready</div>
    <div class="sub">${S.bestLapMs ? `Your best lap ${(S.bestLapMs / 1000).toFixed(1)}s` : 'No lap time yet — set one!'}</div>
    <button class="btn ghost" style="margin-top:10px;padding:7px 13px" id="lobbyBtn">Enter Game Centre</button>`;
  $('lobbyBtn').onclick = () => openApp('games');

  const grid = $('icon-grid');
  grid.innerHTML = '';
  const order = ['configurator', 'paint', 'nav', 'radio', 'games', 'feed', 'audio', 'store', 'weather', 'obd', 'dashcam', 'settings'];
  for (const id of order) {
    if (!S.installed.includes(id) || !REGISTRY[id]) continue;
    const m = META[id];
    const b = document.createElement('button');
    b.className = 'app-icon';
    b.innerHTML = `<div class="tile" style="background:${m.tile}">${m.icon}</div><span>${m.title}</span>`;
    b.onclick = () => openApp(id);
    grid.appendChild(b);
  }
  const dock = $('dock');
  dock.innerHTML = '';
  for (const id of ['configurator', 'paint', 'radio', 'games', 'settings']) {
    if (!REGISTRY[id]) continue;
    const m = META[id];
    const b = document.createElement('button');
    b.className = 'app-icon';
    b.innerHTML = `<div class="tile" style="background:${m.tile}">${m.icon}</div><span>${m.title}</span>`;
    b.onclick = () => openApp(id);
    dock.appendChild(b);
  }
}

function openApp(id) {
  const app = REGISTRY[id];
  if (!app) { toast('App not installed'); return; }
  if (cleanup) { cleanup(); cleanup = null; }
  currentApp = id;
  $('home').classList.add('hidden');
  $('dock').classList.add('hidden');
  const win = $('app-window');
  win.classList.remove('hidden');
  $('app-title').textContent = app.title || META[id]?.title || id;
  $('app-sub').textContent = app.sub || META[id]?.sub || '';
  $('app-chip').textContent = (META[id]?.title || 'APP').toUpperCase();
  const bodyEl = $('app-body');
  bodyEl.innerHTML = '';
  bodyEl.scrollTop = 0;
  cleanup = app.render(bodyEl, api) || null;
}

function goHome() {
  if (cleanup) { cleanup(); cleanup = null; }
  currentApp = null;
  $('app-window').classList.add('hidden');
  $('home').classList.remove('hidden');
  $('dock').classList.remove('hidden');
  renderHome();
}

$('backBtn').onclick = goHome;
$('homebar').onclick = goHome;
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && currentApp) goHome(); });

function tickClock() {
  const d = new Date();
  $('sb-clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
setInterval(tickClock, 1000);
tickClock();

onChange(() => { applySettings(); if (!currentApp) renderHome(); });
applySettings();
renderHome();
