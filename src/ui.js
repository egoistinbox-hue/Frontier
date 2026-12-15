// ui.js — DOM interface: start screen, HUD (vitals, objective, compass,
// minimap, time/weather chips), pause menu, completion screen, toasts.

import { WORLD_SIZE, WATER_LEVEL } from './terrain.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(cb) {
    this.cb = cb;
    this.el = {};
    for (const id of [
      'loading-screen', 'loading-bar', 'loading-text',
      'start-screen', 'seed-input', 'seed-random', 'quality-select', 'start-btn',
      'hud', 'objective', 'health-fill', 'stamina-fill', 'mode-label',
      'compass', 'minimap', 'time-chip', 'weather-chip', 'seed-chip',
      'prompt', 'toasts', 'damage-vignette', 'fade', 'vignette',
      'pause-menu', 'resume-btn', 'pause-seed-input', 'pause-seed-random',
      'regenerate-btn', 'time-slider', 'autocycle-check', 'weather-select',
      'pause-quality-select', 'mute-check', 'quit-btn',
      'complete-screen', 'complete-stats', 'new-expedition-btn', 'replay-seed-btn',
    ]) this.el[id] = $(id);

    this.el['start-btn'].addEventListener('click', () => {
      cb.onStart(this.el['seed-input'].value.trim() || 'sunken-cypress-0000', this.el['quality-select'].value);
    });
    this.el['seed-random'].addEventListener('click', () => cb.onRandomSeed(this.el['seed-input']));
    this.el['resume-btn'].addEventListener('click', () => cb.onResume());
    this.el['regenerate-btn'].addEventListener('click', () => {
      cb.onRegenerate(this.el['pause-seed-input'].value.trim() || 'sunken-cypress-0000');
    });
    this.el['pause-seed-random'].addEventListener('click', () => cb.onRandomSeed(this.el['pause-seed-input']));
    this.el['time-slider'].addEventListener('input', (e) => cb.onTimeChange(parseFloat(e.target.value)));
    this.el['autocycle-check'].addEventListener('change', (e) => cb.onAutoCycle(e.target.checked));
    this.el['weather-select'].addEventListener('change', (e) => cb.onWeatherChange(e.target.value));
    this.el['pause-quality-select'].addEventListener('change', (e) => cb.onQualityChange(e.target.value));
    this.el['mute-check'].addEventListener('change', (e) => cb.onMute(e.target.checked));
    this.el['quit-btn'].addEventListener('click', () => cb.onQuitToMenu());
    this.el['new-expedition-btn'].addEventListener('click', () => cb.onNewExpedition());
    this.el['replay-seed-btn'].addEventListener('click', () => cb.onReplaySeed());
    document.querySelectorAll('[data-time]').forEach((b) => {
      b.addEventListener('click', () => {
        const v = parseFloat(b.dataset.time);
        this.el['time-slider'].value = v;
        cb.onTimeChange(v);
      });
    });
    this._minimapBase = null;
    this._toastCount = 0;
  }

  showLoading(pct, text) {
    this.el['loading-screen'].classList.remove('hidden');
    this.el['loading-bar'].style.width = `${Math.round(pct * 100)}%`;
    this.el['loading-text'].textContent = text;
  }
  hideLoading() { this.el['loading-screen'].classList.add('hidden'); }
  showStart() { this.el['start-screen'].classList.remove('hidden'); }
  hideStart() { this.el['start-screen'].classList.add('hidden'); }
  showHUD() { this.el['hud'].classList.remove('hidden'); }
  hideHUD() { this.el['hud'].classList.add('hidden'); }
  showPause() { this.el['pause-menu'].classList.remove('hidden'); }
  hidePause() { this.el['pause-menu'].classList.add('hidden'); }
  showComplete(stats) {
    this.el['complete-stats'].innerHTML = stats;
    this.el['complete-screen'].classList.remove('hidden');
  }
  hideComplete() { this.el['complete-screen'].classList.add('hidden'); }

  setSeedInputs(seed) {
    this.el['seed-input'].value = seed;
    this.el['pause-seed-input'].value = seed;
    this.el['seed-chip'].textContent = `Seed: ${seed}`;
  }

  setObjective(n, total) {
    this.el['objective'].textContent = `Wisps gathered: ${n} / ${total}`;
  }

  setPrompt(text) {
    if (!text) { this.el['prompt'].classList.add('hidden'); return; }
    this.el['prompt'].textContent = text;
    this.el['prompt'].classList.remove('hidden');
  }

  toast(msg) {
    const box = this.el['toasts'];
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = msg;
    box.appendChild(div);
    setTimeout(() => div.classList.add('show'), 10);
    setTimeout(() => {
      div.classList.remove('show');
      setTimeout(() => div.remove(), 500);
    }, 4200);
  }

  damageFlash() {
    this._flashUntil = performance.now() + 140;
    this.el['damage-vignette'].style.opacity = '0.6';
  }

  fadeToBlack(cb) {
    const f = this.el['fade'];
    f.style.opacity = '1';
    setTimeout(() => {
      if (cb) cb();
      setTimeout(() => { f.style.opacity = '0'; }, 350);
    }, 450);
  }

  updateHUD(player, atmosphere, t) {
    this.el['health-fill'].style.width = `${Math.max(0, player.health)}%`;
    this.el['stamina-fill'].style.width = `${Math.max(0, player.stamina)}%`;
    const modeText = player.mode === 'land' ? 'On land' : player.mode === 'wade' ? 'Wading' : 'Swimming';
    const modeEl = this.el['mode-label'];
    if (modeEl.textContent !== modeText) modeEl.textContent = modeText;
    modeEl.className = `mode mode-${player.mode}`;
    const hh = Math.floor(atmosphere.timeOfDay) % 24;
    const mm = Math.floor((atmosphere.timeOfDay % 1) * 60);
    this.el['time-chip'].textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    this.el['weather-chip'].textContent = atmosphere.weather[0].toUpperCase() + atmosphere.weather.slice(1);
    // Low-health pulse.
    const low = player.health < 30 ? 0.22 + 0.14 * Math.sin(t * 4) : 0;
    this.el['damage-vignette'].style.opacity = low > 0 ? String(low) : this.el['damage-vignette'].style.opacity;
    if (low === 0 && parseFloat(this.el['damage-vignette'].style.opacity || '0') > 0.05) {
      this.el['damage-vignette'].style.opacity = '0';
    }
  }

  prerenderMinimap(terrain) {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        const x = (px / S - 0.5) * WORLD_SIZE;
        const z = (py / S - 0.5) * WORLD_SIZE;
        const h = terrain.getHeight(x, z);
        let r, g, b;
        if (h < WATER_LEVEL - 0.8) { r = 10; g = 22; b = 14; }
        else if (h < WATER_LEVEL) { r = 24; g = 48; b = 28; }
        else if (h < 0.6) { r = 52; g = 70; b = 38; }
        else { r = 78; g = 94; b = 52; }
        const i = (py * S + px) * 4;
        img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this._minimapBase = c;
  }

  drawMinimap(playerPos, yaw, wisps, gator, gatorActive) {
    const canvas = this.el['minimap'];
    const ctx = canvas.getContext('2d');
    const S = canvas.width;
    if (this._minimapBase) ctx.drawImage(this._minimapBase, 0, 0);
    const toMap = (x, z) => [(x / WORLD_SIZE + 0.5) * S, (z / WORLD_SIZE + 0.5) * S];
    // Wisps.
    ctx.fillStyle = '#bfe8d0';
    for (const w of wisps) {
      if (w.collected) continue;
      const [mx, my] = toMap(w.pos.x, w.pos.z);
      ctx.beginPath(); ctx.arc(mx, my, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // Alligator when it's hunting.
    if (gatorActive && gator) {
      const [gx, gy] = toMap(gator.pos.x, gator.pos.z);
      ctx.fillStyle = '#e0483a';
      ctx.beginPath(); ctx.arc(gx, gy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    // Player arrow.
    const [px, py] = toMap(playerPos.x, playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)) + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6); ctx.lineTo(4, 5); ctx.lineTo(-4, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawCompass(yaw, nearestWispAngle) {
    const canvas = this.el['compass'];
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const pxPerDeg = W / 90;
    const center = W / 2;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let deg = -90; deg <= 90; deg += 5) {
      const worldDeg = ((-yaw * 180 / Math.PI) % 360 + 360) % 360 + deg;
      const x = center + deg * pxPerDeg;
      const norm = ((worldDeg % 360) + 360) % 360;
      if (norm % 90 === 0) {
        const label = ['N', 'E', 'S', 'W'][norm / 90];
        ctx.fillStyle = label === 'N' ? '#e8a05a' : '#dfe8d8';
        ctx.fillText(label, x, H - 5);
      } else if (norm % 15 === 0) {
        ctx.fillStyle = 'rgba(220,230,210,0.5)';
        ctx.fillRect(x - 0.5, H - 9, 1, 5);
      }
    }
    // Nearest-wisp marker.
    if (nearestWispAngle !== null && nearestWispAngle !== undefined) {
      let rel = ((nearestWispAngle - yaw) * 180 / Math.PI) % 360;
      if (rel > 180) rel -= 360;
      if (rel < -180) rel += 360;
      if (Math.abs(rel) < 45) {
        const x = center + rel * pxPerDeg;
        ctx.fillStyle = '#bfe8d0';
        ctx.beginPath();
        ctx.moveTo(x, 3); ctx.lineTo(x + 4, 8); ctx.lineTo(x - 4, 8);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(center - 1, 0, 2, 4);
  }
}
