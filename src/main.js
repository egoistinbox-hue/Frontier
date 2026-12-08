// ─────────────────────────────────────────────────────────────
//  Frontier — a library of living fish.
//  Canvas engine + DOM shell.
// ─────────────────────────────────────────────────────────────
import { SPECIES } from './data/species.js';
import { buildModel, drawFish } from './renderer/fish.js';
import { FishEntity } from './sim/fish.js';
import { Tank } from './sim/tank.js';
import { clamp, lerp, TAU } from './lib/math.js';
import './styles.css';

const BIOME_SPECIES = {
  river: ['carp', 'pike', 'trout', 'salmon', 'perch'],
  pond: ['koi', 'carp', 'tilapia', 'betta'],
  reef: ['clown', 'angelfish', 'bluetang', 'yellowtang', 'lionfish', 'mandarin', 'moorish', 'puffer'],
  deep: ['tuna', 'mahimahi', 'swordfish', 'whaleshark', 'greatwhite', 'salmon'],
};

const TAG = {
  carp: 'fresh', koi: 'fresh', tilapia: 'fresh', perch: 'fresh', salmon: 'fresh', trout: 'fresh', pike: 'fresh', neon: 'fresh', betta: 'fresh',
  clown: 'reef', angelfish: 'reef', moorish: 'reef', bluetang: 'reef', yellowtang: 'reef', lionfish: 'reef', mandarin: 'reef', puffer: 'reef',
  tuna: 'ocean', mahimahi: 'ocean', swordfish: 'ocean', whaleshark: 'ocean', greatwhite: 'ocean',
};

const STYLE_LABEL = {
  subcarangiform: 'Subcarangiform undulation',
  carangiform: 'Carangiform — tail-driven',
  thunniform: 'Thunniform — stiff-bodied, lunate tail',
  ostraciiform: 'Ostraciiform — pectoral sculling',
  esociform: 'Esociform — ambush flex',
};

// ───────────────────────────── engine ─────────────────────────────
const canvas = document.getElementById('tank');
const ctx = canvas.getContext('2d', { alpha: false });
const tank = new Tank('reef');
const entities = [];
let models = new Map();
let dpr = Math.min(1.5, window.devicePixelRatio || 1);
let W = 0;
let H = 0;
let selected = SPECIES[0];
let selectedVariant = 0;
let ambient = true;
let hintShown = false;
let last = performance.now();
let ambientTarget = 0;

function modelFor(sp, variant = 0) {
  const key = sp.id + ':' + variant;
  if (!models.has(key)) {
    const m = buildModel(sp, variant);
    m.seed = 1 + (sp.id.length * 7 + variant * 13);
    models.set(key, m);
  }
  return models.get(key);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  tank.resize(W, H);
  ambientTarget = desiredAmbientCount();
}

function desiredAmbientCount() {
  const area = (W * H) / (1440 * 820);
  return clamp(Math.round(6 * area), 4, 8);
}

// ───────────────────────────── spawning ─────────────────────────────
function spawn(sp, opts = {}) {
  const variant = opts.variant ?? 0;
  const m = modelFor(sp, variant);
  const e = new FishEntity(m, tank, {
    x: opts.x,
    y: opts.y,
    size: sp.swim.size * (0.86 + Math.random() * 0.3),
    schoolId: opts.schoolId ?? null,
  });
  e.variantIndex = variant;
  entities.push(e);
  return e;
}

function pickAmbientSpecies(biome) {
  const ids = BIOME_SPECIES[biome] || BIOME_SPECIES.reef;
  const id = ids[Math.floor(Math.random() * ids.length)];
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

function seedTank() {
  entities.length = 0;
  const count = desiredAmbientCount();
  // a small shoal of one species, then a scattering of others on a
  // loose grid so nothing spawns on top of anything else.
  const shoalSp = pickAmbientSpecies(tank.biome);
  const big = shoalSp.swim.size > 1.4;
  const shoalSize = big ? 2 : 3 + Math.floor(Math.random() * 2);
  const cx = W * (0.42 + Math.random() * 0.24);
  const cy = H * (0.36 + Math.random() * 0.18);
  for (let i = 0; i < shoalSize; i++) {
    spawn(shoalSp, {
      x: cx + (i - shoalSize / 2) * tank.lenFor(shoalSp.swim.size) * 1.9,
      y: cy + (Math.random() - 0.5) * 110,
      schoolId: big ? null : 'shoal-a',
      variant: Math.floor(Math.random() * ((shoalSp.variants || [0]).length || 1)),
    });
  }
  const extras = count - shoalSize;
  let leviathans = 0;
  for (let i = 0; i < extras; i++) {
    let sp = pickAmbientSpecies(tank.biome);
    // only one of the big animals in the water at a time
    if (sp.swim.size > 1.4) {
      if (leviathans > 0) sp = pickAmbientSpecies(tank.biome === 'deep' ? 'reef' : tank.biome);
      else leviathans++;
    }
    const gx = 0.16 + ((i + 0.5) / Math.max(1, extras)) * 0.7;
    spawn(sp, {
      x: W * clamp(gx + (Math.random() - 0.5) * 0.12, 0.06, 0.94),
      y: H * (0.15 + Math.random() * 0.62),
    });
  }
}

// ───────────────────────────── render ─────────────────────────────
function draw(dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  tank.drawWater(ctx);
  tank.drawCaustics(ctx);
  tank.drawRays(ctx);
  tank.drawSchool(ctx);
  tank.drawPlankton(ctx);
  tank.drawScenery(ctx);

  // depth-sorted: smaller / higher fish sit further away
  const sorted = entities.slice().sort((a, b) => a.len - b.len);
  for (const e of sorted) {
    if (e.removed) continue;
    drawEntity(ctx, e);
  }

  tank.drawBubbles(ctx);
  tank.drawMotes(ctx);
  tank.drawVignette(ctx);
}

function drawEntity(ctx, e) {
  const m = e.model;
  const pose = e.pose();
  // depth feel: distant (small) fish are hazier and cool-tinted
  const depth = clamp(1 - (e.len - 30) / Math.max(80, tank.h * 0.5), 0, 1);
  const scale = e.len / 1.0;

  ctx.save();
  ctx.translate(e.x, e.y);

  // pitch: rotate slightly with vertical motion
  ctx.rotate(pose.pitch * 0.5);
  if (pose.facingLeft) ctx.scale(-1, 1);

  // body foreshortening while turning
  ctx.scale(pose.scaleX, 1);

  // soft contact shadow for a sense of volume
  ctx.save();
  ctx.scale(scale, scale);
  const sh = ctx.createRadialGradient(0, 0.2, 0, 0, 0.2, 0.42);
  sh.addColorStop(0, `rgba(0,0,0,${0.2 * (1 - depth * 0.4)})`);
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(0, 0.2, 0.42, 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.scale(scale, scale);
  ctx.globalAlpha = e.opacity * (0.82 + 0.18 * (1 - depth));

  drawFish(ctx, m, {
    t: e.t,
    stroke: e.stroke,
    blink: e.blink,
    mouth: e.mouth,
    def: e.def,
    pxLen: e.len,
  });
  ctx.restore();
}

// ───────────────────────────── interaction ─────────────────────────────
function tapWater(x, y) {
  let nearest = null;
  let bestD = Infinity;
  for (const e of entities) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) {
      bestD = d;
      nearest = e;
    }
  }
  if (nearest) {
    nearest.fear = 1;
    nearest.fearHeading = Math.atan2(nearest.y - y, nearest.x - x) * 0.8;
    nearest.speed = nearest.cruise * 2.1;
  }
  // ripple + burst of bubbles from the tap point
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * TAU;
    const r = Math.random() * 26;
    tank.bubble(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  for (const e of entities) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < 260) {
      e.fear = Math.max(e.fear, 1 - d / 260);
      e.fearHeading = Math.atan2(e.y - y, e.x - x) * 0.6;
      e.speed = Math.max(e.speed, e.cruise * (1 + (1 - d / 260)));
    }
  }
  ripples.push({ x, y, r: 6, life: 1 });
  if (!hintShown) {
    hintShown = true;
    document.getElementById('hint').classList.remove('show');
  }
}

const ripples = [];
function drawRipples(ctx, dt) {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += dt * 240;
    r.life -= dt * 0.85;
    if (r.life <= 0) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(190,245,240,${r.life * 0.4})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.42, 0, 0, TAU);
    ctx.stroke();
  }
}

canvas.addEventListener('pointerdown', (ev) => {
  const rect = canvas.getBoundingClientRect();
  tapWater(ev.clientX - rect.left, ev.clientY - rect.top);
});
canvas.addEventListener('pointermove', (ev) => {
  // fish get a little wary of the cursor — a subtle startle
  const rect = canvas.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  for (const e of entities) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < 110) {
      e.fear = Math.max(e.fear, 0.25 * (1 - d / 110));
      e.fearHeading = Math.atan2(e.y - y, e.x - x) * 0.25;
    }
  }
});

// ───────────────────────────── UI wiring ─────────────────────────────
const listEl = document.getElementById('species-list');
const cardEl = document.getElementById('card');
const previewCanvas = document.getElementById('preview');
const pctx = previewCanvas.getContext('2d');
let currentFilter = 'all';
let previewModel = null;
let previewT = 0;

function thumbFor(sp) {
  const wrap = document.createElement('div');
  wrap.className = 'sp-thumb';
  const c = document.createElement('canvas');
  c.width = 108;
  c.height = 60;
  wrap.appendChild(c);
  // draw on next frame so layout is settled
  requestAnimationFrame(() => {
    const g = c.getContext('2d');
    const m = modelFor(sp, 0);
    const def = m.def;
    def.amp = 0.035;
    def.phase = 1.4;
    g.clearRect(0, 0, 108, 60);
    g.save();
    g.translate(56, 31);
    const sc = sp.swim.size > 1 ? 74 : sp.swim.size > 0.4 ? 82 : 86;
    g.scale(sc, sc);
    drawFish(g, m, { t: 1.2, stroke: 0.18, blink: 0, mouth: 0, def, pxLen: 90 });
    g.restore();
  });
  return wrap;
}

function renderList() {
  listEl.innerHTML = '';
  const list = SPECIES.filter((s) => currentFilter === 'all' || TAG[s.id] === currentFilter);
  document.getElementById('count').textContent = `${SPECIES.length} specimens`;
  for (const sp of list) {
    const b = document.createElement('button');
    b.className = 'sp' + (sp.id === selected.id ? ' on' : '');
    b.dataset.id = sp.id;
    b.appendChild(thumbFor(sp));
    const txt = document.createElement('span');
    txt.className = 'sp-name';
    txt.innerHTML = `${sp.name}<span class="sp-latin">${sp.latin}</span>`;
    b.appendChild(txt);
    b.addEventListener('click', () => select(sp));
    listEl.appendChild(b);
  }
}

function select(sp) {
  selected = sp;
  selectedVariant = 0;
  previewModel = modelFor(sp, 0);
  for (const b of listEl.children) b.classList.toggle('on', b.dataset.id === sp.id);
  document.getElementById('c-name').textContent = sp.name;
  document.getElementById('c-latin').textContent = sp.latin;
  document.getElementById('c-fact').textContent = sp.fact;
  document.getElementById('c-habitat').textContent = sp.habitat;
  document.getElementById('c-size').textContent = sp.size;
  document.getElementById('c-diet').textContent = sp.diet;

  const chips = document.getElementById('c-chips');
  chips.innerHTML = '';
  const add = (t, hot) => {
    const c = document.createElement('span');
    c.className = 'chip' + (hot ? ' hot' : '');
    c.textContent = t;
    chips.appendChild(c);
  };
  add(TAG[sp.id] === 'fresh' ? 'Freshwater' : TAG[sp.id] === 'ocean' ? 'Open ocean' : 'Reef', false);
  add(sp.family, false);
  add(STYLE_LABEL[sp.swim.style] || sp.swim.style, false);

  document.getElementById('c-swim').textContent =
    `${(sp.swim.speed * 1.1).toFixed(1)} BL/s cruise · ${sp.swim.cadence.toFixed(2)} Hz` +
    (sp.swim.school > 0.5 ? ' · shoaling' : sp.swim.hover > 0.4 ? ' · hovers' : '');

  const vEl = document.getElementById('c-variants');
  vEl.innerHTML = '';
  if (sp.variants) {
    sp.variants.forEach((v, i) => {
      const b = document.createElement('button');
      b.textContent = v.name;
      if (i === 0) b.classList.add('on');
      b.addEventListener('click', () => {
        selectedVariant = i;
        previewModel = modelFor(sp, i);
        [...vEl.children].forEach((c, j) => c.classList.toggle('on', j === i));
      });
      vEl.appendChild(b);
    });
  }
  cardEl.classList.add('show');
}

function drawPreview(dt) {
  if (!previewModel) return;
  previewT += dt;
  const w = previewCanvas.width;
  const h = previewCanvas.height;
  pctx.clearRect(0, 0, w, h);
  const m = previewModel;
  m.def.amp = 0.045;
  m.def.phase += dt * 1.5;
  m.def.C = Math.sin(previewT * 0.7) * 0.02;
  pctx.save();
  pctx.translate(w * 0.52, h * 0.54);
  pctx.scale(w * 0.66, w * 0.66);
  drawFish(pctx, m, { t: previewT, stroke: (previewT * 0.9) % 1, blink: 0, mouth: 0, def: m.def, pxLen: w * 0.66 });
  pctx.restore();
}

document.getElementById('biomes').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  [...b.parentElement.children].forEach((x) => x.classList.toggle('on', x === b));
  tank.biome = b.dataset.biome;
  seedTank();
});

document.getElementById('filters').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  currentFilter = b.dataset.filter;
  [...b.parentElement.children].forEach((x) => x.classList.toggle('on', x === b));
  renderList();
});

document.getElementById('btn-add').addEventListener('click', () => {
  const sp = selected;
  spawn(sp, {
    x: tank.w * 0.08,
    y: H * (0.25 + Math.random() * 0.4),
    variant: selectedVariant,
  });
  // a little welcome spray
  const last = entities[entities.length - 1];
  for (let i = 0; i < 8; i++) tank.bubble(last.x + (Math.random() - 0.5) * 30, last.y);
});

document.getElementById('btn-tap').addEventListener('click', () => {
  tapWater(W * 0.55, H * 0.45);
});

const btnAmbient = document.getElementById('btn-ambient');
btnAmbient.addEventListener('click', () => {
  ambient = !ambient;
  btnAmbient.classList.toggle('on', ambient);
  btnAmbient.setAttribute('aria-pressed', String(ambient));
  if (!ambient) {
    for (const e of entities) e.fadeOut = true;
  } else {
    seedTank();
  }
});

// keyboard: ← → to browse the library, Enter to release the selection
window.addEventListener('keydown', (ev) => {
  if (about.open) return;
  const list = SPECIES.filter((s) => currentFilter === 'all' || TAG[s.id] === currentFilter);
  if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
    ev.preventDefault();
    const i = list.findIndex((s) => s.id === selected.id);
    select(list[(i + 1) % list.length]);
    listEl.children[(i + 1) % list.length]?.scrollIntoView({ block: 'nearest' });
  } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
    ev.preventDefault();
    const i = list.findIndex((s) => s.id === selected.id);
    const j = (i - 1 + list.length) % list.length;
    select(list[j]);
    listEl.children[j]?.scrollIntoView({ block: 'nearest' });
  } else if (ev.key === 'Enter') {
    document.getElementById('btn-add').click();
  }
});

const about = document.getElementById('about');
document.getElementById('btn-info').addEventListener('click', () => about.showModal());
document.getElementById('about-close').addEventListener('click', () => about.close());

window.addEventListener('resize', () => {
  resize();
  seedTank();
});

// ───────────────────────────── boot ─────────────────────────────
resize();
seedTank();
renderList();
select(SPECIES.find((s) => s.id === 'clown'));
setTimeout(() => {
  if (!hintShown) document.getElementById('hint').classList.add('show');
  setTimeout(() => document.getElementById('hint').classList.remove('show'), 7000);
}, 2200);

// draw ripples on top of everything
const origDraw = draw;
function drawWithRipples(dt) {
  origDraw(dt);
  drawRipples(ctx, dt);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tank.update(dt);
  for (const e of entities) if (!e.removed) e.update(dt, tank, entities);
  for (let i = entities.length - 1; i >= 0; i--) if (entities[i].removed) entities.splice(i, 1);
  if (ambient) {
    const live = entities.filter((e) => !e.fadeOut).length;
    if (live < ambientTarget && Math.random() < dt * 0.8) {
      spawn(pickAmbientSpecies(tank.biome), { x: W * 0.06, y: H * (0.25 + Math.random() * 0.45) });
    }
  }
  drawWithRipples(dt);
  drawPreview(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
