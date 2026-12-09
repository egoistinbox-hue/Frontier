// UI wiring: tabs, presets, sliders, toggles, 3D labels, live telemetry

const PRESETS = {
  hero:    { pos: [36, 15, 40],    tgt: [0, 11.5, 4] },
  profile: { pos: [58, 10, 5],     tgt: [0, 11.5, 3] },
  top:     { pos: [2, 62, 8],      tgt: [0, 2, 2] },
  head:    { pos: [6.2, 30.5, -0.5], tgt: [0, 28, -8] },
  deck:    { pos: [7.5, 0.8, 14],  tgt: [0, 12, -2] },
  wake:    { pos: [-14, 4.5, 53],  tgt: [0, 1.5, 37] },
};

export function initUI({ state, mecha, camera, controls }) {
  const $ = (id) => document.getElementById(id);

  // ── Tabs ──
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + btn.dataset.tab));
    });
  });

  // ── Camera presets ──
  const presetBtns = document.querySelectorAll('#presetGrid button');
  function flyTo(name) {
    const p = PRESETS[name];
    if (!p) return;
    const fromPos = camera.position.clone(), fromTgt = controls.target.clone();
    const toPos = new (fromPos.constructor)(...p.pos), toTgt = new (fromTgt.constructor)(...p.tgt);
    const t0 = performance.now(), dur = 1100;
    function tick(now) {
      const k = Math.min((now - t0) / dur, 1);
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic
      camera.position.lerpVectors(fromPos, toPos, ease);
      controls.target.lerpVectors(fromTgt, toTgt, ease);
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === name));
  }
  presetBtns.forEach((b) => b.addEventListener('click', () => flyTo(b.dataset.preset)));

  // ── Exploded view slider ──
  const explode = $('explode'), explodeVal = $('explodeVal');
  explode.addEventListener('input', () => {
    const k = explode.value / 100;
    mecha.setExplode(k);
    explodeVal.textContent = explode.value + '%';
  });

  // ── Gait sliders ──
  const gait = $('gait'), gaitVal = $('gaitVal');
  gait.addEventListener('input', () => {
    state.gait = gait.value / 100;
    gaitVal.textContent = state.gait.toFixed(2) + '×';
  });
  const amp = $('amp'), ampVal = $('ampVal');
  amp.addEventListener('input', () => {
    state.amp = amp.value / 100;
    ampVal.textContent = state.amp.toFixed(2) + '×';
  });

  // ── Toggles ──
  $('tglLabels').addEventListener('change', (e) => { state.labels = e.target.checked; });
  $('tglXray').addEventListener('change', (e) => mecha.setXray(e.target.checked));
  $('tglWire').addEventListener('change', (e) => mecha.setWireframe(e.target.checked));
  $('tglRain').addEventListener('change', (e) => { state.rain = e.target.checked; });
  $('tglSpin').addEventListener('change', (e) => { state.spin = e.target.checked; });
  $('tglPause').addEventListener('change', (e) => { state.paused = e.target.checked; });

  // ── 3D component callout labels ──
  const labelLayer = $('labels');
  const labelEls = mecha.labelAnchors.map((a, i) => {
    const el = document.createElement('div');
    el.className = 'label';
    el.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> ${a.title} · ${a.sub}`;
    labelLayer.appendChild(el);
    return el;
  });
  const v = new (mecha.labelAnchors[0].obj.position.constructor)();
  function updateLabels() {
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < mecha.labelAnchors.length; i++) {
      const el = labelEls[i];
      if (!state.labels) { el.style.display = 'none'; continue; }
      mecha.labelAnchors[i].obj.getWorldPosition(v);
      v.project(camera);
      if (v.z > 1 || v.x < -1.05 || v.x > 1.05 || v.y < -1.05 || v.y > 1.05) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
      el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
    }
  }

  // ── Live hydraulic telemetry ──
  const tbLift = $('tbLift'), tbNeck = $('tbNeck'), tbJaw = $('tbJaw'), tbGrip = $('tbGrip'), tbStroke = $('tbStroke');
  const tvLift = $('tvLift'), tvNeck = $('tvNeck'), tvJaw = $('tvJaw'), tvGrip = $('tvGrip'), tvStroke = $('tvStroke');
  const chipPwr = $('chipPwr'), chipHull = $('chipHull');

  function updateTelemetry(time) {
    const ph = time * 1.05;
    const jaw = mecha.state.jawDeg;                    // ~6–23°
    const strokeMm = Math.min(mecha.state.strokeAvg * 1000, 240);
    const lift = 58 + 34 * Math.abs(Math.sin(ph * 2.0 + 0.8));
    const neck = 46 + 38 * Math.abs(Math.sin(ph * 1.35 + 2.1));
    const grip = 68 + 26 * (0.5 + 0.5 * Math.sin(ph * 2.0 + 0.85));
    const strokePct = Math.min(strokeMm / 1.5, 100); // full scale ≈ 150 mm

    tbLift.style.width = lift.toFixed(1) + '%';
    tbNeck.style.width = neck.toFixed(1) + '%';
    tbJaw.style.width = Math.min((jaw / 24) * 100, 100).toFixed(1) + '%';
    tbGrip.style.width = grip.toFixed(1) + '%';
    tbStroke.style.width = Math.max(strokePct, 4).toFixed(1) + '%';

    tvLift.textContent = (300 + lift * 1.35).toFixed(0) + ' bar';
    tvNeck.textContent = (210 + neck * 1.9).toFixed(0) + ' bar';
    tvJaw.textContent = jaw.toFixed(1) + '° · ' + (150 + jaw * 2.6).toFixed(0) + ' bar';
    tvGrip.textContent = (28 + grip * 0.115).toFixed(1) + ' t clamp';
    tvStroke.textContent = 'Δ ' + strokeMm.toFixed(0) + ' mm';

    chipPwr.textContent = (85 + Math.sin(time * 0.7) * 2.4).toFixed(0) + '%';
    chipHull.textContent = (97 + Math.sin(time * 0.4 + 1) * 1.2).toFixed(0) + '%';
  }

  return { updateLabels, updateTelemetry };
}
