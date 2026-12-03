/* Frontier OS - Game Centre titles: Apex Drift (racer), Gridlock (merge puzzle), Orbit Dash (one-button arcade). */
(function (F) {
  'use strict';
  var S = F.state, h = F.h, icon = F.icon;
  var G = F.games = { current: null };
  var css = function (n, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(n); return (v || '').trim() || fb; };

  function score(v) { var a = document.getElementById('g-score'), b = document.getElementById('g-best'); if (a) a.textContent = Math.round(v).toLocaleString(); if (b) b.textContent = (S.games.best[G.current.id] || 0).toLocaleString(); }
  function gameOver(title, sub, sc) {
    var host = document.getElementById('game-host');
    if (!host) return;
    var o = document.createElement('div');
    o.className = 'game-over';
    o.innerHTML = h('div', { 'class': 'game-over-card' }, h('div', { 'class': 'game-over-ico' }, icon('trophy')), h('h2', null, title), h('p', null, sub),
      h('div', { 'class': 'game-over-score' }, h('span', null, 'Score'), h('strong', null, Math.round(sc).toLocaleString())),
      h('div', { 'class': 'row btn-row' }, F.btn('Play again', 'game-retry', '', 'primary', 'rotate-right'), F.btn('Exit', 'game-exit', '', 'ghost')));
    host.appendChild(o);
    F.finishGame(G.current.id, Math.round(sc));
    if (F.fx) F.fx.confetti();
  }
  F.on('game-retry', function () { var id = G.current.id; G.stop(); F.acts['game-open'](id); });
  function setup(id) {
    var host = document.getElementById('game-host');
    host.innerHTML = '';
    G.current = { id: id, raf: 0, keys: {}, on: true, clean: [] };
    var kd = function (e) { if (G.current && G.current.on) { G.current.keys[e.key] = true; if (G.current.key) G.current.key(e); } };
    var ku = function (e) { if (G.current) G.current.keys[e.key] = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    G.current.unbind = function () { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
    return host;
  }
  function canvas(host) {
    var cv = document.createElement('canvas');
    cv.className = 'game-canvas';
    host.appendChild(cv);
    var fit = function () { var r = host.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); cv._d = d; cv._w = r.width; cv._h = r.height; };
    fit();
    window.addEventListener('resize', fit);
    G.current.clean.push(function () { window.removeEventListener('resize', fit); });
    return cv;
  }

  // ------------------------------------------------------------------ Apex Drift
  function apex() {
    var host = setup('apex'), cv = canvas(host), g = cv.getContext('2d');
    var st = { t: 0, speed: 140, dist: 0, x: 0, tx: 0, score: 0, near: 0, cars: [], sparks: [], kerb: 0, shake: 0 };
    function spawn() { st.cars.push({ lane: [-0.66, 0, 0.66][Math.floor(Math.random() * 3)], z: 1, v: 0.25 + Math.random() * 0.3, hue: 190 + Math.random() * 160, passed: false }); }
    for (var i = 0; i < 3; i++) spawn();
    var ptr = function (e) { var r = cv.getBoundingClientRect(); st.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.4)); };
    cv.addEventListener('pointermove', ptr); cv.addEventListener('pointerdown', ptr);
    G.current.key = function (e) { if (e.key === 'ArrowLeft' || e.key === 'a') st.tx = Math.max(-1, st.tx - 0.4); if (e.key === 'ArrowRight' || e.key === 'd') st.tx = Math.min(1, st.tx + 0.4); if (e.key === 'ArrowUp') st.speed = Math.min(320, st.speed + 12); };
    var last = performance.now();
    function frame(now) {
      if (!G.current.on) return;
      G.current.raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var W = cv._w, H = cv._h, d = cv._d;
      st.t += dt; st.speed = Math.min(320, st.speed + dt * 7); st.dist += st.speed / 3.6 * dt; st.score += st.speed * dt * 0.25;
      var k = G.current.keys;
      if (k.ArrowLeft || k.a) st.tx = Math.max(-1, st.tx - dt * 2.2); if (k.ArrowRight || k.d) st.tx = Math.min(1, st.tx + dt * 2.2);
      st.x += (st.tx - st.x) * Math.min(1, dt * 9);
      st.shake = Math.max(0, st.shake - dt * 3);
      g.setTransform(d, 0, 0, d, 0, 0);
      var sx = (Math.random() - 0.5) * st.shake * 8, sy = (Math.random() - 0.5) * st.shake * 8;
      g.translate(sx, sy);
      var hz = H * 0.44, bot = H * 1.02, rw = W * 0.92, rn = W * 0.07;
      var sky = g.createLinearGradient(0, 0, 0, hz);
      sky.addColorStop(0, '#0b0620'); sky.addColorStop(0.55, '#3a1456'); sky.addColorStop(1, '#ff6a3d');
      g.fillStyle = sky; g.fillRect(-20, -20, W + 40, hz + 40);
      var sun = g.createRadialGradient(W / 2, hz - 6, 4, W / 2, hz - 6, H * 0.32);
      sun.addColorStop(0, 'rgba(255,230,170,1)'); sun.addColorStop(0.25, 'rgba(255,140,80,.75)'); sun.addColorStop(1, 'rgba(255,90,60,0)');
      g.fillStyle = sun; g.fillRect(0, 0, W, hz);
      g.fillStyle = '#1b0b33';
      for (var m = 0; m < 14; m++) { var mx = ((m * 137 - st.dist * 0.12) % (W + 300) + (W + 300)) % (W + 300) - 150, mh = 26 + ((m * 53) % 60); g.beginPath(); g.moveTo(mx - 120, hz + 2); g.lineTo(mx, hz - mh); g.lineTo(mx + 130, hz + 2); g.fill(); }
      g.fillStyle = '#12061f'; g.fillRect(-20, hz, W + 40, H - hz + 40);
      var road = g.createLinearGradient(0, hz, 0, H);
      road.addColorStop(0, '#2a1840'); road.addColorStop(1, '#151022');
      g.fillStyle = road; g.beginPath(); g.moveTo(W / 2 - rn, hz); g.lineTo(W / 2 + rn, hz); g.lineTo(W / 2 + rw / 2, bot); g.lineTo(W / 2 - rw / 2, bot); g.fill();
      var persp = function (z) { return 1 / (1 + z * 5); };
      var Y = function (z) { return hz + (bot - hz) * persp(z); }, X = function (l, z) { return W / 2 + l * (rn + (rw / 2 - rn) * persp(z)); };
      // kerbs + lane dashes
      for (var s = 0; s < 26; s++) {
        var z0 = ((s + (st.dist * 0.02) % 1) / 26), z1 = z0 + 1 / 26;
        var a = persp(z0), b = persp(z1), y0 = Y(z0), y1 = Y(z1);
        g.fillStyle = s % 2 ? 'rgba(255,60,120,.9)' : 'rgba(255,255,255,.85)';
        [-1.08, 1.08].forEach(function (l) { g.beginPath(); g.moveTo(X(l, z0), y0); g.lineTo(X(l + (l < 0 ? 0.07 : -0.07), z0), y0); g.lineTo(X(l + (l < 0 ? 0.07 : -0.07), z1), y1); g.lineTo(X(l, z1), y1); g.fill(); });
        if (s % 2) { g.fillStyle = 'rgba(120,230,255,.8)'; [-0.33, 0.33].forEach(function (l) { g.beginPath(); g.moveTo(X(l - 0.012, z0), y0); g.lineTo(X(l + 0.012, z0), y0); g.lineTo(X(l + 0.012, z1), y1); g.lineTo(X(l - 0.012, z1), y1); g.fill(); }); }
      }
      // traffic
      for (var c = st.cars.length - 1; c >= 0; c--) {
        var car = st.cars[c];
        car.z -= (st.speed / 3.6 * dt) / 260 * (1 - car.v * 0.55);
        if (car.z < -0.12) { st.cars.splice(c, 1); spawn(); continue; }
        if (!car.passed && car.z < 0.03) {
          car.passed = true;
          var dx = Math.abs(car.lane - st.x);
          if (dx < 0.42) { st.on = false; drawCar(g, X(st.x, 0), Y(0) - 10, persp(0) * W * 0.085, 0, true); gameOver('Crash!', 'You clipped traffic at ' + Math.round(st.speed) + ' km/h.', st.score); return; }
          if (dx < 0.8) { st.near++; st.score += 150; st.shake = 0.5; for (var q = 0; q < 14; q++) st.sparks.push({ x: X(st.x + (car.lane > st.x ? 0.3 : -0.3), 0), y: Y(0) - 30, vx: (Math.random() - 0.5) * 400, vy: -Math.random() * 260, l: 1 }); }
        }
        if (car.z > -0.1) drawCar(g, X(car.lane, Math.max(car.z, -0.1)), Y(Math.max(car.z, -0.1)) - 6, persp(Math.max(car.z, -0.1)) * W * 0.085, car.hue, false);
      }
      // player
      drawCar(g, X(st.x, 0), Y(0) - 10, W * 0.085, 0, true);
      // sparks
      for (var p = st.sparks.length - 1; p >= 0; p--) {
        var sp = st.sparks[p]; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 600 * dt; sp.l -= dt * 1.6;
        if (sp.l <= 0) { st.sparks.splice(p, 1); continue; }
        g.fillStyle = 'rgba(255,' + Math.round(180 + 60 * sp.l) + ',90,' + sp.l + ')'; g.fillRect(sp.x, sp.y, 3, 3);
      }
      // speed lines
      g.strokeStyle = 'rgba(255,255,255,' + Math.min(0.22, (st.speed - 120) / 900) + ')'; g.lineWidth = 1.5;
      for (var l2 = 0; l2 < 12; l2++) { var ang = l2 * 0.52 + st.t * 0.4, rr = H * (0.55 + ((l2 * 7) % 5) * 0.09); g.beginPath(); g.moveTo(W / 2 + Math.cos(ang) * rr * 0.6, hz + Math.sin(ang) * rr * 0.5 + 40); g.lineTo(W / 2 + Math.cos(ang) * rr, hz + Math.sin(ang) * rr * 0.85 + 40); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 13px ' + css('--font-ui', 'sans-serif'); g.textAlign = 'left';
      g.fillText(Math.round(st.speed) + ' km/h', 18, H - 18); g.textAlign = 'right'; g.fillText('Near misses ' + st.near, W - 18, H - 18);
      score(st.score);
    }
    G.current.raf = requestAnimationFrame(frame);
  }
  function drawCar(g, x, y, s, hue, me) {
    g.save(); g.translate(x, y); g.scale(s / 60, s / 60);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, 6, 46, 12, 0, 0, 6.283); g.fill();
    var body = g.createLinearGradient(0, -44, 0, 4);
    if (me) { body.addColorStop(0, '#ffe9a8'); body.addColorStop(0.5, '#ff7a3d'); body.addColorStop(1, '#c81e5a'); }
    else { body.addColorStop(0, 'hsl(' + hue + ',70%,72%)'); body.addColorStop(1, 'hsl(' + hue + ',70%,38%)'); }
    g.fillStyle = body; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-38, -18); g.lineTo(-26, -40); g.lineTo(26, -40); g.lineTo(38, -18); g.lineTo(34, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(10,10,30,.85)'; g.beginPath(); g.moveTo(-22, -34); g.lineTo(22, -34); g.lineTo(28, -20); g.lineTo(-28, -20); g.closePath(); g.fill();
    g.fillStyle = me ? '#fff' : '#ff2a4a';
    g.shadowColor = me ? '#fff' : '#ff2a4a'; g.shadowBlur = 18;
    g.fillRect(-32, -12, 14, 5); g.fillRect(18, -12, 14, 5); g.shadowBlur = 0;
    g.fillStyle = '#0a0a14'; g.fillRect(-40, -8, 8, 12); g.fillRect(32, -8, 8, 12);
    g.restore();
  }

  // ------------------------------------------------------------------ Gridlock
  function gridlock() {
    var host = setup('gridlock');
    host.innerHTML = h('div', { 'class': 'gl' }, h('div', { 'class': 'gl-board', id: 'gl-board' }), h('div', { 'class': 'gl-side' },
      h('div', { 'class': 'gl-help' }, icon('arrows-up-down-left-right'), h('span', null, 'Swipe or use the arrow keys to slide the grid. Equal tiles merge.')),
      h('div', { 'class': 'gl-pad' }, F.btn('', 'gl-move', 'up', 'icon', 'arrow-up'), F.btn('', 'gl-move', 'left', 'icon', 'arrow-left'), F.btn('', 'gl-move', 'down', 'icon', 'arrow-down'), F.btn('', 'gl-move', 'right', 'icon', 'arrow-right')),
      F.btn('New game', 'gl-new', '', 'ghost', 'rotate-right')));
    var board = host.querySelector('#gl-board');
    var N = 4, cells = [], sc = 0, uid = 1;
    for (var i = 0; i < N * N; i++) { var cEl = document.createElement('div'); cEl.className = 'gl-cell'; board.appendChild(cEl); }
    function add() {
      var free = []; for (var i = 0; i < N * N; i++) if (!cells[i]) free.push(i);
      if (!free.length) return;
      var pos = free[Math.floor(Math.random() * free.length)];
      cells[pos] = { id: uid++, v: Math.random() < 0.9 ? 2 : 4, el: null };
      render();
    }
    function render() {
      var seen = {};
      for (var i = 0; i < N * N; i++) {
        var t = cells[i]; if (!t) continue;
        if (!t.el) { t.el = document.createElement('div'); t.el.className = 'gl-tile v' + Math.min(t.v, 2048) + ' pop'; t.el.textContent = t.v; board.appendChild(t.el); t.el._v = t.v; }
        else if (t.el._v !== t.v) { t.el._v = t.v; t.el.textContent = t.v; t.el.className = 'gl-tile v' + Math.min(t.v, 2048) + ' pop'; }
        t.el.style.setProperty('--r', Math.floor(i / N)); t.el.style.setProperty('--c', i % N);
        seen[t.id] = 1;
      }
      Array.prototype.slice.call(board.querySelectorAll('.gl-tile')).forEach(function (el) { if (!el._id) el._id = -1; });
      for (var k = 0; k < cells.length; k++) if (cells[k]) cells[k].el._id = cells[k].id;
      Array.prototype.slice.call(board.querySelectorAll('.gl-tile')).forEach(function (el) { if (!seen[el._id]) el.remove(); });
      score(sc);
    }
    function line(arr) {
      var out = [], moved = false;
      for (var i = 0; i < arr.length; i++) if (arr[i]) out.push(arr[i]);
      for (i = 0; i < out.length - 1; i++) if (out[i].v === out[i + 1].v) { out[i] = { id: out[i].id, v: out[i].v * 2, el: out[i].el }; sc += out[i].v; out.splice(i + 1, 1); moved = true; }
      while (out.length < N) { out.push(null); moved = true; }
      for (i = 0; i < N; i++) if ((arr[i] && arr[i].id) !== (out[i] && out[i].id) || (arr[i] && out[i] && arr[i].v !== out[i].v)) moved = true;
      return { out: out, moved: moved };
    }
    function move(dir) {
      var moved = false, r, c, res;
      for (var k = 0; k < N; k++) {
        var idx = [];
        for (var j = 0; j < N; j++) {
          if (dir === 'left') idx.push(k * N + j); else if (dir === 'right') idx.push(k * N + (N - 1 - j));
          else if (dir === 'up') idx.push(j * N + k); else idx.push((N - 1 - j) * N + k);
        }
        var arr = idx.map(function (i) { return cells[i]; });
        res = line(arr);
        if (res.moved) moved = true;
        idx.forEach(function (i, n) { cells[i] = res.out[n]; });
      }
      if (!moved) return;
      add();
      var over = !cells.some(function (x) { return !x; }) && !canMove();
      if (over) setTimeout(function () { gameOver('No moves left', 'You reached the ' + Math.max.apply(0, cells.map(function (x) { return x ? x.v : 0; })) + ' tile.', sc); }, 350);
      else if (cells.some(function (x) { return x && x.v >= 2048; }) && !G.current.won) { G.current.won = true; F.toast('2048! Gridlock cleared.', 'trophy', 'good'); }
    }
    function canMove() {
      for (var i = 0; i < N * N; i++) {
        if (!cells[i]) return true;
        var r = Math.floor(i / N), c = i % N;
        if (c + 1 < N && cells[i + 1] && cells[i + 1].v === cells[i].v) return true;
        if (r + 1 < N && cells[i + N] && cells[i + N].v === cells[i].v) return true;
      }
      return false;
    }
    G.current.key = function (e) { var m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key]; if (m) { e.preventDefault(); move(m); } };
    F.acts['gl-move'] = function (d) { if (G.current && G.current.id === 'gridlock' && G.current.on) move(d); };
    F.acts['gl-new'] = function () { if (G.current && G.current.id === 'gridlock') { G.current.on = false; cancelAnimationFrame(G.current.raf); G.current.unbind(); F.acts['game-open']('gridlock'); } };
    var sx = 0, sy = 0;
    board.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
    board.addEventListener('pointerup', function (e) { var dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); });
    add(); add();
  }

  // ------------------------------------------------------------------ Orbit Dash
  function orbit() {
    var host = setup('orbit'), cv = canvas(host), g = cv.getContext('2d');
    var st = { t: 0, ring: 0, ang: -Math.PI / 2, spin: 1.6, obs: [], sc: 0, trail: [], spawnT: 0, flash: 0 };
    function spawn() { st.obs.push({ ring: Math.random() < 0.5 ? 0 : 1, a: st.ang + Math.PI * (1.1 + Math.random() * 0.5), w: 0.34 }); }
    var tap = function () { st.ring = 1 - st.ring; st.flash = 1; };
    cv.addEventListener('pointerdown', tap);
    G.current.key = function (e) { if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') { e.preventDefault(); tap(); } };
    var last = performance.now();
    function frame(now) {
      if (!G.current.on) return;
      G.current.raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      var W = cv._w, H = cv._h, d = cv._d, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36, r1 = R * 0.55, r2 = R;
      st.t += dt; st.spin = Math.min(3.6, st.spin + dt * 0.035); st.ang += st.spin * dt; st.flash = Math.max(0, st.flash - dt * 4);
      st.spawnT -= dt;
      if (st.spawnT <= 0) { spawn(); st.spawnT = Math.max(0.42, 1.05 - st.spin * 0.16); }
      g.setTransform(d, 0, 0, d, 0, 0);
      var bg = g.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.7);
      bg.addColorStop(0, '#1b1440'); bg.addColorStop(1, '#070512');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      [r1, r2].forEach(function (r, i) {
        g.strokeStyle = i === st.ring ? 'rgba(167,139,250,.95)' : 'rgba(255,255,255,.16)'; g.lineWidth = i === st.ring ? 5 : 3;
        g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.stroke();
      });
      var pr = st.ring ? r2 : r1;
      for (var i = st.obs.length - 1; i >= 0; i--) {
        var o = st.obs[i], da = o.a - st.ang, rr = o.ring ? r2 : r1;
        while (da < -Math.PI) da += 6.283; while (da > Math.PI) da -= 6.283;
        if (da < -0.5 && !o.done) { o.done = true; st.sc += 100; }
        if (da < -1.3) { st.obs.splice(i, 1); continue; }
        g.strokeStyle = '#ff5d8f'; g.lineWidth = 14; g.lineCap = 'round'; g.shadowColor = '#ff5d8f'; g.shadowBlur = 16;
        g.beginPath(); g.arc(cx, cy, rr, o.a - o.w / 2, o.a + o.w / 2); g.stroke(); g.shadowBlur = 0; g.lineCap = 'butt';
        if (!o.done && o.ring === st.ring && Math.abs(da) < o.w / 2 + 0.06) {
          st.on = false; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + Math.cos(st.ang) * pr, cy + Math.sin(st.ang) * pr, 16, 0, 6.283); g.fill();
          gameOver('Ring breached', 'You passed ' + Math.round(st.sc / 100) + ' gates.', st.sc); return;
        }
      }
      st.trail.push({ x: cx + Math.cos(st.ang) * pr, y: cy + Math.sin(st.ang) * pr, l: 1 });
      for (i = st.trail.length - 1; i >= 0; i--) { var t = st.trail[i]; t.l -= dt * 3.2; if (t.l <= 0) { st.trail.splice(i, 1); continue; } g.fillStyle = 'rgba(196,181,253,' + t.l * 0.5 + ')'; g.beginPath(); g.arc(t.x, t.y, 9 * t.l, 0, 6.283); g.fill(); }
      var px = cx + Math.cos(st.ang) * pr, py = cy + Math.sin(st.ang) * pr;
      g.shadowColor = '#a78bfa'; g.shadowBlur = 22 + st.flash * 20; g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 11 + st.flash * 5, 0, 6.283); g.fill(); g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 13px ' + css('--font-ui', 'sans-serif'); g.textAlign = 'center';
      g.fillText('Tap, click or press space to switch orbit', cx, H - 20);
      score(st.sc);
    }
    G.current.raf = requestAnimationFrame(frame);
  }

  G.mount = function (id) {
    if (G.current && G.current.id === id) return;
    G.stop();
    if (id === 'apex') apex(); else if (id === 'gridlock') gridlock(); else orbit();
  };
  G.stop = function () {
    if (!G.current) return;
    G.current.on = false; cancelAnimationFrame(G.current.raf);
    if (G.current.unbind) G.current.unbind();
    (G.current.clean || []).forEach(function (fn) { fn(); });
    G.current = null;
  };
})(window.FOS = window.FOS || {});
