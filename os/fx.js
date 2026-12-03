/* Frontier OS - 2D effects layer: ambient particles, pointer ripples, bursts and confetti.
 * Each design picks an ambient style (dust, embers, bubbles, pixels) and a burst shape. */
(function (F) {
  'use strict';
  var fx = F.fx = {};
  var cv, g, W = 0, H = 0, dpr = 1, ambient = [], bursts = [], cfg = null, lastMove = 0, last = 0;

  fx.start = function (c) {
    cfg = c.fx || {};
    cv = document.getElementById('fx');
    if (!cv) return;
    g = cv.getContext('2d');
    var fit = function () { dpr = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
    fit();
    window.addEventListener('resize', fit);
    var n = cfg.count || 46;
    for (var i = 0; i < n; i++) ambient.push(seed(true));
    window.addEventListener('pointermove', function (e) {
      var now = performance.now();
      if (now - lastMove < 55) return;
      lastMove = now;
      bursts.push(mk(e.clientX, e.clientY, cfg.trail || 'dot', 1, 0.5));
    });
    window.addEventListener('pointerdown', function (e) { fx.ripple(e.clientX, e.clientY); });
    last = performance.now();
    requestAnimationFrame(loop);
  };

  function col(i) { var c = (cfg.colors || ['#ffffff']); return c[i % c.length]; }
  function seed(any) {
    var kind = cfg.ambient || 'dust';
    return { x: Math.random() * W, y: any ? Math.random() * H : H + 20, s: 0.6 + Math.random() * 1.6, vx: (Math.random() - 0.5) * (kind === 'pixels' ? 30 : 12), vy: -(6 + Math.random() * (kind === 'embers' ? 42 : kind === 'bubbles' ? 22 : 14)), a: Math.random() * 6.283, w: 0.3 + Math.random(), c: Math.floor(Math.random() * 9), l: 0 };
  }
  function mk(x, y, kind, n, life) {
    var ps = [];
    for (var i = 0; i < n; i++) {
      var an = Math.random() * 6.283, sp = 40 + Math.random() * 220;
      ps.push({ x: x, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 30, l: (life || 0.9) * (0.6 + Math.random() * 0.6), m: life || 0.9, s: 1.5 + Math.random() * 3, c: Math.floor(Math.random() * 9), r: Math.random() * 6.283 });
    }
    return { kind: kind, ps: ps, ring: 0 };
  }
  fx.ripple = function (x, y) { bursts.push(mk(x, y, cfg.burst || 'spark', cfg.burstCount || 10, 0.8)); };
  fx.burstScreen = function () { for (var i = 0; i < 3; i++) bursts.push(mk(W * (0.2 + 0.3 * i), H * (0.3 + Math.random() * 0.4), cfg.burst || 'spark', 7, 0.9)); };
  fx.sparkle = function (el) { var r = el.getBoundingClientRect(); bursts.push(mk(r.left + r.width * 0.5, r.top + r.height * 0.5, cfg.burst || 'spark', 12, 0.9)); };
  fx.confetti = function () { for (var i = 0; i < 5; i++) bursts.push(mk(W * (0.15 + 0.175 * i), H * 0.35, 'confetti', 22, 1.6)); };

  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.hidden) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var kind = cfg.ambient || 'dust', i, p;
    for (i = 0; i < ambient.length; i++) {
      p = ambient[i];
      p.x += (p.vx + Math.sin(p.a + now * 0.0006 * p.w) * 10) * dt; p.y += p.vy * dt; p.a += dt * p.w;
      if (p.y < -30 || p.x < -40 || p.x > W + 40) { ambient[i] = seed(false); if (kind === 'pixels') { ambient[i].y = Math.random() * H; ambient[i].x = W + 20; } continue; }
      var al = cfg.alpha == null ? 0.5 : cfg.alpha, c = col(p.c);
      g.globalAlpha = al * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.a * 2)));
      if (kind === 'dust') { g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, p.s * 1.3, 0, 6.283); g.fill(); }
      else if (kind === 'embers') { g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 10; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.283); g.fill(); g.shadowBlur = 0; }
      else if (kind === 'bubbles') { g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, p.s * 5, 0, 6.283); g.stroke(); g.globalAlpha *= 0.25; g.fillStyle = c; g.fill(); }
      else { g.fillStyle = c; g.fillRect(p.x, p.y, p.s * 2.2, p.s * 2.2); g.globalAlpha *= 0.35; g.fillRect(p.x - p.s * 9, p.y, p.s * 9, 1); }
    }
    g.globalAlpha = 1;
    for (i = bursts.length - 1; i >= 0; i--) {
      var b = bursts[i]; b.ring += dt * 2.6;
      var alive = false;
      for (var j = 0; j < b.ps.length; j++) {
        p = b.ps[j];
        if (p.l <= 0) continue;
        alive = true;
        p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (b.kind === 'confetti' ? 320 : 180) * dt; p.vx *= 0.985; p.r += dt * 6;
        var k = Math.max(0, p.l / p.m);
        g.globalAlpha = k; g.fillStyle = g.strokeStyle = col(p.c);
        if (b.kind === 'spark') { g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); }
        else if (b.kind === 'ring') { g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, p.s * (2 - k), 0, 6.283); g.stroke(); }
        else if (b.kind === 'square' || b.kind === 'pixels') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.s, -p.s, p.s * 2, p.s * 2); g.restore(); }
        else if (b.kind === 'confetti') { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.s * 1.4, -p.s * 0.6, p.s * 2.8, p.s * 1.2); g.restore(); }
        else { g.beginPath(); g.arc(p.x, p.y, p.s * k + 0.6, 0, 6.283); g.fill(); }
      }
      if (b.kind === 'spark' || b.kind === 'ring') {
        var cx = b.ps[0] ? b.ps[0].x : 0, cy = b.ps[0] ? b.ps[0].y : 0;
        g.globalAlpha = Math.max(0, 0.5 - b.ring * 0.5); g.strokeStyle = col(0); g.lineWidth = 1.5;
        g.beginPath(); g.arc(cx, cy, 8 + b.ring * 46, 0, 6.283); g.stroke();
      }
      if (!alive) bursts.splice(i, 1);
    }
    g.globalAlpha = 1;
  }
})(window.FOS = window.FOS || {});
