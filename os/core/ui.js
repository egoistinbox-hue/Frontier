/* Frontier OS - UI kernel: rendering helpers, components, router, global panels, simulation loop. */
(function (F) {
  'use strict';
  var U = F.util, S = F.state;
  var esc = U.esc;

  F.h = function (tag, attrs) {
    var s = '<' + tag, k;
    if (attrs) for (k in attrs) { var v = attrs[k]; if (v == null || v === false || k === 'html') continue; s += ' ' + k + '="' + esc(v) + '"'; }
    s += '>';
    var body = '';
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; body += Array.isArray(c) ? c.join('') : c; }
    if (attrs && attrs.html != null) body = attrs.html;
    return s + body + '</' + tag + '>';
  };
  var BRANDS = { bluetooth: 1, 'bluetooth-b': 1 };
  F.icon = function (name, cls) {
    name = String(name).replace(/^fa-/, '');
    return '<i class="' + (cls || (BRANDS[name] ? 'fa-brands' : 'fa-solid')) + ' fa-' + name + '" aria-hidden="true"></i>';
  };
  F.act = function (name, arg) { return { 'data-act': name, 'data-arg': arg == null ? '' : arg }; };
  F.btn = function (label, act, arg, cls, icon, extra) {
    var a = { type: 'button', 'class': 'btn ' + (cls || ''), 'data-act': act, 'data-arg': arg == null ? '' : arg };
    if (extra) for (var k in extra) a[k] = extra[k];
    return F.h('button', a, icon ? F.icon(icon) : null, label ? F.h('span', null, label) : null);
  };
  F.avatar = function (c, size) {
    return F.h('span', { 'class': 'avatar', style: '--h:' + c.hue + ';--s:' + (size || 40) + 'px' }, esc(c.initials));
  };
  F.appIcon = function (app, size) {
    return F.h('span', { 'class': 'app-icon', style: '--a:' + app.grad[0] + ';--b:' + app.grad[1] + ';--s:' + (size || 56) + 'px' }, F.icon(app.icon));
  };

  var fmt = {
    deg: function (v) { return Math.round(v) + '°'; },
    pct: function (v) { return Math.round(v) + '%'; },
    temp: function (v) { return (Math.round(v * 2) / 2).toFixed(1) + '°'; },
    kmh: function (v) { return Math.round(v) + ' km/h'; },
    ride: function (v) { return (v > 0 ? '+' : '') + (Math.round(v * 10) / 10).toFixed(1); },
    none: function (v) { return v; }
  };
  F.fmt = fmt;

  F.c = {
    slider: function (label, path, min, max, step, f, icon) {
      var v = U.get(S, path);
      return F.h('div', { 'class': 'slider' },
        F.h('div', { 'class': 'slider-head' }, icon ? F.icon(icon) : null, F.h('span', { 'class': 'slider-label' }, label),
          F.h('output', { 'class': 'slider-out', 'data-out': path }, fmt[f || 'none'](v))),
        F.h('input', { type: 'range', min: min, max: max, step: step, value: v, 'data-bind': path, 'data-fmt': f || 'none', style: '--p:' + ((v - min) / (max - min) * 100) + '%' }));
    },
    toggle: function (label, path, icon, onText, offText) {
      var on = !!U.get(S, path);
      return F.h('button', { type: 'button', 'class': 'toggle' + (on ? ' on' : ''), 'data-act': 'toggle', 'data-arg': path, title: label },
        icon ? F.icon(icon) : null, F.h('span', { 'class': 'toggle-label' }, label), F.h('em', null, on ? (onText || 'On') : (offText || 'Off')));
    },
    seg: function (path, options, cls) {
      var v = U.get(S, path);
      return F.h('div', { 'class': 'seg ' + (cls || ''), 'data-seg': path }, options.map(function (o) {
        return F.h('button', { type: 'button', 'class': o.id === v ? 'on' : '', 'data-act': 'seg', 'data-arg': path + ':' + o.id, title: o.name }, o.icon ? F.icon(o.icon) : null, F.h('span', null, o.name));
      }));
    },
    chips: function (path, options, act) {
      var v = U.get(S, path);
      return F.h('div', { 'class': 'chips' }, options.map(function (o) {
        return F.h('button', { type: 'button', 'class': 'chip' + (o.id === v ? ' on' : ''), 'data-act': act || 'chip', 'data-arg': path + ':' + o.id }, o.icon ? F.icon(o.icon) : null, o.name);
      }));
    },
    swatches: function (path, list, act) {
      var v = U.get(S, path);
      return F.h('div', { 'class': 'swatches' }, list.map(function (o) {
        return F.h('button', { type: 'button', 'class': 'swatch' + (o.hex.toLowerCase() === String(v).toLowerCase() ? ' on' : ''), 'data-act': act || 'swatch', 'data-arg': path + ':' + o.hex, title: o.name, style: '--c:' + o.hex });
      }));
    },
    stat: function (label, value, unit, cls, icon) {
      return F.h('div', { 'class': 'stat ' + (cls || '') }, icon ? F.icon(icon) : null, F.h('div', { 'class': 'stat-v' }, value, unit ? F.h('small', null, unit) : null), F.h('div', { 'class': 'stat-l' }, label));
    },
    card: function (cls, title, body, extra) {
      return F.h('section', { 'class': 'card ' + (cls || '') }, title ? F.h('header', { 'class': 'card-head' }, F.h('h3', null, title), extra || null) : null, body);
    }
  };

  // ------------------------------------------------------------------ store / router
  F.acts = {};
  F.on = function (name, fn) { F.acts[name] = fn; };
  F.listeners = [];
  F.onChange = function (fn) { F.listeners.push(fn); };
  F.set = function (path, value, opts) {
    var prev = U.get(S, path);
    U.set(S, path, value);
    if (!opts || !opts.silent) F.refresh();
    for (var i = 0; i < F.listeners.length; i++) F.listeners[i](path, value, prev);
    return value;
  };
  var pending = false;
  F.refresh = function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; F.renderScreen(); });
  };

  F.go = function (app, sub, id) {
    S.ui.app = app; S.ui.sub = sub || null; S.ui.id = id || null;
    F.closePanels();
    F.renderScreen(true);
    F.renderDock();
    if (F.fx) F.fx.burstScreen();
  };
  F.back = function () {
    if (S.ui.sub) { S.ui.sub = null; S.ui.id = null; F.renderScreen(true); }
    else if (S.ui.app !== 'home') F.go('home');
  };
  F.home = function () { F.go('home'); };
  F.closePanels = function () {
    S.ui.cc = false; S.ui.notif = false; S.ui.voice = false; S.ui.profile = false;
    F.renderPanels();
  };

  F.toast = function (text, icon, kind) {
    var box = document.getElementById('toasts');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = (icon ? F.icon(icon) : '') + '<span>' + esc(text) + '</span>';
    box.appendChild(el);
    if (F.fx) F.fx.sparkle(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 450); }, 3200);
  };

  F.sheet = function (o) {
    S.ui.sheet = o;
    F.renderPanels();
  };
  F.closeSheet = function () { S.ui.sheet = null; F.renderPanels(); };

  // ------------------------------------------------------------------ status bar / dock
  var APPS = [
    { id: 'home', name: 'Home', icon: 'fa-house' }, { id: 'vehicle', name: 'Vehicle', icon: 'fa-car-side' },
    { id: 'nav', name: 'Navigation', icon: 'fa-location-arrow' }, { id: 'messages', name: 'Messages', icon: 'fa-comment-dots' },
    { id: 'feed', name: 'Feed', icon: 'fa-newspaper' }, { id: 'store', name: 'Play Store', icon: 'fa-bag-shopping' },
    { id: 'games', name: 'Game Centre', icon: 'fa-gamepad' }
  ];
  F.APPS = APPS;
  F.unreadCount = function () { var n = 0; for (var k in S.messages.unread) n += S.messages.unread[k]; return n; };
  F.updateCount = function () { var n = 0; for (var k in S.store.updates) n++; return n; };

  F.renderStatus = function () {
    var el = document.getElementById('statusbar');
    if (!el) return;
    var d = new Date(), p = F.data.profiles.filter(function (x) { return x.id === S.system.profile; })[0];
    var sy = S.system, v = S.vehicle;
    var cls = function (on) { return 'sb-ind' + (on ? '' : ' off'); };
    el.innerHTML =
      F.h('div', { 'class': 'sb-left' },
        F.h('button', { type: 'button', 'class': 'sb-time', 'data-act': 'home' }, U.fmtTime(d)),
        F.h('span', { 'class': 'sb-date' }, d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })),
        F.h('span', { 'class': 'sb-weather' }, F.icon('sun'), sy.temp + '° ', sy.weather)) +
      F.h('div', { 'class': 'sb-right' },
        F.h('span', { 'class': cls(sy.wifi) }, F.icon('wifi')), F.h('span', { 'class': cls(sy.bt) }, F.icon('bluetooth-b', 'fa-brands')),
        F.h('span', { 'class': cls(sy.cell) }, F.icon('signal')), F.h('span', { 'class': cls(sy.gps) }, F.icon('location-crosshairs')),
        F.h('span', { 'class': 'sb-cabin' }, F.icon('temperature-half'), fmt.temp(S.climate.temp)),
        F.h('button', { type: 'button', 'class': 'sb-batt' + (v.charge < 20 ? ' low' : ''), 'data-act': 'go', 'data-arg': 'vehicle' }, F.icon('battery-three-quarters'), v.charge + '%'),
        F.h('button', { type: 'button', 'class': 'sb-btn sb-voice', 'data-act': 'voice', title: 'Voice' }, F.icon('microphone')),
        F.h('button', { type: 'button', 'class': 'sb-btn sb-notif' + (S.notifications.length ? ' has' : ''), 'data-act': 'notif', title: 'Notifications' }, F.icon('bell')),
        F.h('button', { type: 'button', 'class': 'sb-btn sb-cc', 'data-act': 'cc', title: 'Control centre' }, F.icon('sliders')),
        F.h('button', { type: 'button', 'class': 'sb-profile', 'data-act': 'profile', title: p.name }, F.avatar(p, 30)));
  };

  F.renderDock = function () {
    var el = document.getElementById('dock');
    if (!el) return;
    var unread = F.unreadCount(), upd = F.updateCount();
    el.innerHTML = APPS.map(function (a) {
      var badge = a.id === 'messages' && unread ? unread : a.id === 'store' && upd ? upd : 0;
      return F.h('button', { type: 'button', 'class': 'dock-btn' + (S.ui.app === a.id ? ' active' : ''), 'data-act': 'go', 'data-arg': a.id, title: a.name },
        F.h('span', { 'class': 'dock-ico' }, F.icon(a.icon), badge ? F.h('i', { 'class': 'badge' }, badge) : null),
        F.h('span', { 'class': 'dock-label' }, a.name));
    }).join('') + F.h('button', { type: 'button', 'class': 'dock-btn dock-cc', 'data-act': 'cc', title: 'Controls' }, F.h('span', { 'class': 'dock-ico' }, F.icon('sliders')), F.h('span', { 'class': 'dock-label' }, 'Controls'));
  };

  // ------------------------------------------------------------------ global panels
  F.renderCC = function () {
    var sy = S.system, cl = S.climate, v = S.vehicle, tr = F.data.tracks[S.media.track];
    var t = F.c.toggle, sy2 = sy;
    return F.h('div', { 'class': 'cc-inner' },
      F.h('header', { 'class': 'cc-head' }, F.h('h2', null, 'Controls'), F.h('button', { type: 'button', 'class': 'btn icon', 'data-act': 'panel-close' }, F.icon('xmark'))),
      F.h('div', { 'class': 'cc-grid' },
        t('Wi-Fi', 'system.wifi', 'wifi'), t('Bluetooth', 'system.bt', 'bluetooth-b'), t('Cellular', 'system.cell', 'signal'), t('GPS', 'system.gps', 'location-crosshairs'),
        t('Night mode', 'system.night', 'moon'), t('Valet', 'system.valet', 'key'), t('Sentry', 'system.sentry', 'shield-halved'), t('Defrost', 'climate.defrost', 'snowflake')),
      F.h('div', { 'class': 'cc-sliders' }, F.c.slider('Brightness', 'system.brightness', 10, 100, 1, 'pct', 'sun'), F.c.slider('Volume', 'system.volume', 0, 100, 1, 'pct', 'volume-high')),
      F.h('div', { 'class': 'cc-row cc-climate' },
        F.h('div', { 'class': 'cc-temp' }, F.btn('', 'temp', '-0.5', 'icon', 'minus'), F.h('div', { 'class': 'cc-temp-v' }, fmt.temp(cl.temp), F.h('small', null, 'Cabin')), F.btn('', 'temp', '0.5', 'icon', 'plus')),
        F.h('div', { 'class': 'cc-cl-col' }, F.h('label', null, 'Fan'), F.c.seg('climate.fan', [{ id: 1, name: '1' }, { id: 2, name: '2' }, { id: 3, name: '3' }])),
        F.h('div', { 'class': 'cc-cl-col' }, F.h('label', null, 'Seat heat'), F.c.seg('climate.seat', [{ id: 0, name: 'Off' }, { id: 1, name: '1' }, { id: 2, name: '2' }, { id: 3, name: '3' }]))),
      F.h('div', { 'class': 'cc-row cc-veh' },
        F.h('label', null, 'Drive'), F.c.seg('vehicle.driveMode', F.data.driveModes.map(function (m) { return { id: m.id, name: m.name }; }))),
      F.h('div', { 'class': 'cc-row cc-veh' },
        F.h('label', null, 'Ride height'), F.c.seg('vehicle.ride', [{ id: -1, name: 'Low' }, { id: 0, name: 'Normal' }, { id: 1, name: 'High' }])),
      F.h('div', { 'class': 'cc-row cc-veh' },
        F.h('label', null, 'Lights'), F.c.seg('vehicle.lights', [{ id: 0, name: 'Off' }, { id: 1, name: 'Position' }, { id: 2, name: 'Low' }, { id: 3, name: 'High' }])),
      F.h('div', { 'class': 'cc-row cc-quick' },
        F.btn('Lock', 'veh-lock', '', 'toggle-btn' + (v.locked ? ' on' : ''), v.locked ? 'lock' : 'lock-open'),
        F.btn('Hazard', 'veh-hazard', '', 'toggle-btn' + (v.hazard ? ' on' : ''), 'triangle-exclamation'),
        F.btn('Climate sync', 'toggle', 'climate.sync', 'toggle-btn' + (cl.sync ? ' on' : ''), 'arrows-left-right')),
      F.h('div', { 'class': 'cc-media' },
        F.h('div', { 'class': 'art', style: '--a:' + tr.art[0] + ';--b:' + tr.art[1] }),
        F.h('div', { 'class': 'cc-media-t' }, F.h('strong', null, tr.title), F.h('span', null, tr.artist)),
        F.btn('', 'media-prev', '', 'icon', 'backward-step'), F.btn('', 'media-play', '', 'icon play', S.media.playing ? 'pause' : 'play'), F.btn('', 'media-next', '', 'icon', 'forward-step')));
  };

  F.renderNotif = function () {
    return F.h('div', { 'class': 'notif-inner' },
      F.h('header', { 'class': 'cc-head' }, F.h('h2', null, 'Notifications'), F.h('button', { type: 'button', 'class': 'btn ghost', 'data-act': 'notif-clear' }, 'Clear')),
      F.h('div', { 'class': 'notif-list' }, S.notifications.length ? S.notifications.map(function (n) {
        return F.h('button', { type: 'button', 'class': 'notif-item', 'data-act': 'notif-open', 'data-arg': n.id }, F.h('span', { 'class': 'notif-ico' }, F.icon(n.icon)),
          F.h('span', { 'class': 'notif-body' }, F.h('strong', null, n.title), F.h('span', null, n.text), F.h('em', null, n.t)));
      }) : F.h('div', { 'class': 'empty' }, F.icon('bell-slash'), 'All clear')));
  };

  F.renderVoice = function () {
    var cmds = ['Navigate home', 'Set cabin to 22', 'Play music', 'Open games', 'Turn on hazards', 'Lock the car'];
    return F.h('div', { 'class': 'voice-inner' },
      F.h('div', { 'class': 'voice-orb' }, F.h('i'), F.h('i'), F.h('i'), F.h('i'), F.h('i'), F.h('i'), F.h('i')),
      F.h('h2', null, 'Listening'),
      F.h('p', { 'class': 'voice-hint' }, 'Try “navigate to the airport” or “set cabin to 22”.'),
      F.h('form', { 'class': 'voice-form', 'data-form': 'voice' }, F.h('input', { type: 'text', placeholder: 'Type a command', 'data-input': 'voice', autocomplete: 'off' }), F.btn('Run', 'voice-run', '', 'primary')),
      F.h('div', { 'class': 'chips' }, cmds.map(function (c) { return F.h('button', { type: 'button', 'class': 'chip', 'data-act': 'voice-cmd', 'data-arg': c }, c); })),
      F.btn('Close', 'panel-close', '', 'ghost'));
  };

  F.renderProfile = function () {
    var sy = S.system;
    return F.h('div', { 'class': 'profile-inner' },
      F.h('header', { 'class': 'cc-head' }, F.h('h2', null, 'Driver profile'), F.h('button', { type: 'button', 'class': 'btn icon', 'data-act': 'panel-close' }, F.icon('xmark'))),
      F.h('div', { 'class': 'profile-list' }, F.data.profiles.map(function (p) {
        return F.h('button', { type: 'button', 'class': 'profile-item' + (p.id === sy.profile ? ' on' : ''), 'data-act': 'profile-set', 'data-arg': p.id }, F.avatar(p, 44), F.h('span', null, F.h('strong', null, p.name), F.h('em', null, p.role)), p.id === sy.profile ? F.icon('check') : null);
      })),
      F.h('div', { 'class': 'profile-opts' }, F.c.toggle('Valet mode', 'system.valet', 'key'), F.c.toggle('Sentry', 'system.sentry', 'shield-halved'), F.c.toggle('Night mode', 'system.night', 'moon')),
      F.c.slider('Display brightness', 'system.brightness', 10, 100, 1, 'pct', 'sun'));
  };

  F.renderPanels = function () {
    var host = document.getElementById('panels');
    if (!host) return;
    var ui = S.ui, html = '';
    var any = ui.cc || ui.notif || ui.voice || ui.profile || ui.sheet;
    host.className = 'panels' + (any ? ' open' : '') + (ui.voice ? ' voice-on' : '');
    if (ui.cc) html += F.h('aside', { 'class': 'panel cc' }, F.renderCC());
    if (ui.notif) html += F.h('aside', { 'class': 'panel notif' }, F.renderNotif());
    if (ui.profile) html += F.h('aside', { 'class': 'panel profile' }, F.renderProfile());
    if (ui.voice) html += F.h('div', { 'class': 'voice' }, F.renderVoice());
    if (ui.sheet) {
      var o = ui.sheet;
      html += F.h('div', { 'class': 'sheet-wrap' }, F.h('div', { 'class': 'sheet ' + (o.cls || '') },
        F.h('header', { 'class': 'sheet-head' }, o.icon ? F.h('span', { 'class': 'sheet-ico' }, F.icon(o.icon)) : null, F.h('h2', null, o.title), F.h('button', { type: 'button', 'class': 'btn icon', 'data-act': 'sheet-close' }, F.icon('xmark'))),
        F.h('div', { 'class': 'sheet-body', html: o.body }), o.actions ? F.h('footer', { 'class': 'sheet-foot' }, o.actions) : null));
    }
    host.innerHTML = html;
  };

  // ------------------------------------------------------------------ screen rendering
  F.renderScreen = function (animate) {
    var el = document.getElementById('screen');
    if (!el) return;
    var app = S.ui.app, body = document.body;
    var act = document.activeElement, focusKey = act && act.dataset ? (act.dataset.input || act.dataset.focus) : null;
    var selStart = act && act.selectionStart != null ? act.selectionStart : null;
    var scroller = el.querySelector('.app-scroll'), top = scroller ? scroller.scrollTop : 0;
    var html;
    if (app === 'home') html = F.apps.home();
    else html = F.apps[app] ? F.apps[app]() : F.apps.home();
    el.innerHTML = html;
    el.className = 'screen app-' + app + (animate ? ' enter' : '');
    var sc2 = el.querySelector('.app-scroll');
    if (sc2 && top) sc2.scrollTop = top;
    if (focusKey) {
      var f = el.querySelector('[data-input="' + focusKey + '"]') || el.querySelector('[data-focus="' + focusKey + '"]');
      if (f) { f.focus(); if (selStart != null && f.setSelectionRange) { try { f.setSelectionRange(selStart, selStart); } catch (e) { } } }
    }
    var covered = !el.querySelector('.stage-slot');
    body.classList.toggle('covered', covered);
    if (F.viewer) F.viewer.setPaused(covered);
    F.updateStageSlot();
    if (F.apps.after) F.apps.after(app);
    F.renderDock();
    F.renderStatus();
  };

  F.updateStageSlot = function () {
    var slot = document.querySelector('.stage-slot');
    if (!slot || !F.viewer) return;
    var r = slot.getBoundingClientRect();
    F.viewer.setSafeRect({ left: r.left, right: window.innerWidth - r.right, top: r.top, bottom: window.innerHeight - r.bottom });
  };

  // ------------------------------------------------------------------ simulation
  F.syncVehicle = function () {
    var v = S.vehicle, t = v.twin;
    if (!F.viewer) return;
    F.viewer.setPaint(v.paint); F.viewer.setAccent(v.accent); F.viewer.setCaliper(v.caliper); F.viewer.setRim(v.rim);
    F.viewer.setState({
      steer: v.steer, ride: v.ride > 0 ? 0.07 * v.ride : 0.035 * v.ride, lights: v.lights, hazard: v.hazard, drive: v.drive == null ? v.speed : v.drive,
      xray: t === 'xray' ? 1 : 0, flow: t === 'airflow' ? 1 : 0, explode: t === 'exploded' ? 1 : 0, autoRotate: v.autoRotate ? 0.9 : 0,
      scan: v.ota.state === 'installing' ? v.ota.progress : (v.scan == null ? -1 : v.scan)
    });
  };

  F.tick = function () {
    var dt = 0.25, d = new Date();
    if (S.media.playing) { S.media.pos += dt; var tr = F.data.tracks[S.media.track]; if (S.media.pos >= tr.dur) { F.acts['media-next'](1); } }
    var nav = S.nav;
    if (nav.guiding && nav.route) {
      nav.speed = U.clamp(nav.speed + (Math.sin(d.getTime() / 2300) * 14 + 8) * dt, 28, 74);
      nav.progress += nav.speed / 3.6 * dt;
      if (nav.progress >= nav.route.length) {
        nav.guiding = false; nav.progress = 0; nav.speed = 0;
        F.toast('You have arrived at ' + nav.route.dest.name, 'flag-checkered');
        if (S.ui.app === 'nav') F.refresh();
      }
      if (S.ui.app === 'nav' && F.apps.navFrame) F.apps.navFrame(dt);
      else if (F.apps.navIdle) F.apps.navIdle();
    }
    S.vehicle.speed = nav.guiding ? nav.speed : 0;
    var ota = S.vehicle.ota;
    if (ota.state === 'downloading') {
      ota.progress = Math.min(1, ota.progress + dt * 0.085);
      if (ota.progress >= 1) { ota.state = 'ready'; ota.progress = 0; F.toast('Update downloaded. Install when parked.', 'circle-check'); if (S.ui.app === 'vehicle') F.refresh(); }
      else if (S.ui.app === 'vehicle' && S.ui.sub === 'update') F.refresh();
    } else if (ota.state === 'installing') {
      ota.progress = Math.min(1, ota.progress + dt * 0.07);
      F.syncVehicle();
      if (ota.progress >= 1) {
        ota.state = 'done'; ota.version = ota.next; ota.progress = 0; ota.lastCheck = 'Just now';
        F.syncVehicle(); F.toast('Software ' + ota.version + ' installed', 'circle-check', 'good');
        if (F.fx) F.fx.confetti();
        if (S.ui.app === 'vehicle') F.refresh();
      } else if (S.ui.app === 'vehicle') F.refresh();
    }
    var st = S.store.installing, changed = false;
    for (var id in st) {
      st[id] = Math.min(1, st[id] + dt * 0.22);
      if (st[id] >= 1) {
        delete st[id]; S.store.installed[id] = true; delete S.store.updates[id];
        var a = F.data.apps.filter(function (x) { return x.id === id; })[0];
        F.toast(a.name + ' installed', 'circle-check', 'good');
        if (F.fx) F.fx.confetti();
        changed = true;
      } else if (S.ui.app === 'store') changed = true;
    }
    if (changed) F.refresh();
    F.renderStatus();
    if (S.ui.app === 'home' || S.ui.app === 'nav' || S.ui.app === 'vehicle' || S.ui.app === 'egoist') F.syncVehicle();
  };

  F.runCommand = function (text) {
    var t = text.toLowerCase();
    var m;
    if ((m = t.match(/cabin to (\d+)/))) { S.climate.temp = U.clamp(+m[1], 16, 28); F.toast('Cabin set to ' + m[1] + '°', 'temperature-half'); }
    else if (t.indexOf('hazard') >= 0) { S.vehicle.hazard = true; F.toast('Hazards on', 'triangle-exclamation'); }
    else if (t.indexOf('lock') >= 0) { S.vehicle.locked = true; F.toast('Vehicle locked', 'lock'); }
    else if (t.indexOf('unlock') >= 0) { S.vehicle.locked = false; F.toast('Vehicle unlocked', 'lock-open'); }
    else if (t.indexOf('music') >= 0 || t.indexOf('play') >= 0) { S.media.playing = true; F.toast('Playing ' + F.data.tracks[S.media.track].title, 'play'); }
    else if (t.indexOf('pause') >= 0) { S.media.playing = false; F.toast('Paused', 'pause'); }
    else if (t.indexOf('game') >= 0) { F.go('games'); }
    else if (t.indexOf('message') >= 0) { F.go('messages'); }
    else if (t.indexOf('navigate') >= 0 || t.indexOf('route') >= 0) {
      var dest = 'home';
      F.data.pois.forEach(function (p) { if (t.indexOf(p.name.toLowerCase()) >= 0 || t.indexOf(p.id) >= 0) dest = p.id; });
      S.nav.dest = dest; F.acts['nav-route'] && F.acts['nav-route'](); F.go('nav');
      F.toast('Routing to ' + F.data.pois.filter(function (p) { return p.id === dest; })[0].name, 'location-arrow');
      return;
    }
    else { F.toast('Sorry, I did not catch that.', 'circle-question'); }
    F.refresh();
  };

  // ------------------------------------------------------------------ global actions
  F.on('go', function (a) { var p = String(a).split(':'); F.go(p[0], p[1] || null, p[2] || null); });
  F.on('home', function () { F.home(); });
  F.on('back', function () { F.back(); });
  F.on('cc', function () { S.ui.cc = !S.ui.cc; S.ui.notif = false; S.ui.profile = false; S.ui.voice = false; F.renderPanels(); });
  F.on('notif', function () { S.ui.notif = !S.ui.notif; S.ui.cc = false; S.ui.profile = false; S.ui.voice = false; F.renderPanels(); });
  F.on('voice', function () { S.ui.voice = !S.ui.voice; S.ui.cc = false; S.ui.notif = false; S.ui.profile = false; F.renderPanels(); if (S.ui.voice) setTimeout(function () { var i = document.querySelector('.voice-form input'); if (i) i.focus(); }, 60); });
  F.on('profile', function () { S.ui.profile = !S.ui.profile; S.ui.cc = false; S.ui.notif = false; S.ui.voice = false; F.renderPanels(); });
  F.on('panel-close', function () { F.closePanels(); });
  F.on('sheet-close', function () { F.closeSheet(); });
  F.on('notif-clear', function () { S.notifications = []; F.renderPanels(); F.renderStatus(); });
  F.on('notif-open', function (id) {
    var n = S.notifications.filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    S.notifications = S.notifications.filter(function (x) { return x.id !== id; });
    F.go(n.app);
  });
  F.on('profile-set', function (id) { S.system.profile = id; F.toast('Profile switched', 'user-check'); F.closePanels(); F.refresh(); });
  F.on('voice-cmd', function (c) { F.closePanels(); F.runCommand(c); });
  F.on('voice-run', function () { var i = document.querySelector('.voice-form input'); var v = i ? i.value.trim() : ''; F.closePanels(); if (v) F.runCommand(v); });
  F.on('toggle', function (path) {
    var v = !U.get(S, path);
    F.set(path, v);
    F.toast(U.get(S, path.replace(/\.\w+$/, '') + '.label') || path.split('.').pop().replace(/([A-Z])/g, ' $1') + (v ? ' on' : ' off'), v ? 'circle-check' : 'circle-minus');
    if (S.ui.cc || S.ui.profile) F.renderPanels();
    if (path.indexOf('vehicle.') === 0) F.syncVehicle();
  });
  F.on('seg', function (arg) {
    var p = arg.split(':'), path = p[0], raw = p[1], val = /^-?\d+(\.\d+)?$/.test(raw) ? +raw : raw;
    F.set(path, val);
    if (path.indexOf('vehicle.') === 0) F.syncVehicle();
    if (S.ui.cc) F.renderPanels();
    var sf = F.acts['seg:' + path];
    if (sf) sf(val);
  });
  F.on('temp', function (a) { S.climate.temp = U.clamp(S.climate.temp + (+a), 16, 28); F.refresh(); if (S.ui.cc) F.renderPanels(); });
  F.on('media-play', function () { S.media.playing = !S.media.playing; F.refresh(); if (S.ui.cc) F.renderPanels(); });
  F.on('media-next', function (a) { S.media.track = (S.media.track + (a === -1 ? F.data.tracks.length - 1 : 1)) % F.data.tracks.length; S.media.pos = 0; F.refresh(); if (S.ui.cc) F.renderPanels(); });
  F.on('media-prev', function () { if (S.media.pos > 4) S.media.pos = 0; else F.acts['media-next'](-1); });
  F.on('media-track', function (i) { S.media.track = +i; S.media.pos = 0; S.media.playing = true; F.refresh(); });

  F.bind = function () {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) { if (e.target.classList && (e.target.classList.contains('sheet-wrap') || e.target.classList.contains('voice'))) F.closePanels(); return; }
      var fn = F.acts[el.dataset.act];
      if (fn) { e.preventDefault(); fn(el.dataset.arg, el, e); }
    });
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (el.dataset && el.dataset.bind) {
        var path = el.dataset.bind, v = +el.value;
        U.set(S, path, v);
        el.style.setProperty('--p', ((v - el.min) / (el.max - el.min) * 100) + '%');
        var out = document.querySelector('[data-out="' + path + '"]');
        if (out) out.textContent = fmt[el.dataset.fmt || 'none'](v);
        var fn = F.acts['bind:' + path];
        if (fn) fn(v, el);
        if (path.indexOf('vehicle.') === 0) F.syncVehicle();
        if (path === 'system.brightness') document.documentElement.style.setProperty('--bright', v / 100);
        if (S.ui.cc && (path === 'system.volume' || path === 'system.brightness')) { var o2 = document.querySelector('.cc [data-out="' + path + '"]'); if (o2) o2.textContent = fmt.pct(v); }
      } else if (el.dataset && el.dataset.input) {
        var key = el.dataset.input;
        if (key === 'voice') return;
        S.ui.input = S.ui.input || {};
        S.ui.input[key] = el.value;
        var f2 = F.acts['input:' + key];
        if (f2) f2(el.value, el);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (S.ui.sheet || S.ui.cc || S.ui.notif || S.ui.voice || S.ui.profile) F.closePanels(); else F.back(); }
      if (e.key === 'Enter' && e.target.dataset && e.target.dataset.input === 'voice') { var v = e.target.value.trim(); if (v) { F.closePanels(); F.runCommand(v); } }
      if (e.key === 'Enter' && e.target.dataset && e.target.dataset.chat) { F.acts['msg-send'](); }
    });
    window.addEventListener('resize', function () { F.updateStageSlot(); });
  };

  // ------------------------------------------------------------------ boot
  F.boot = function (cfg) {
    F.cfg = cfg;
    document.documentElement.style.setProperty('--bright', S.system.brightness / 100);
    if (cfg.name) S.vehicle.name = cfg.name;
    if (cfg.app) S.ui.app = cfg.app;
    if (cfg.state) for (var k in cfg.state) S[k] = Object.assign(S[k] || {}, cfg.state[k]);
    F.bind();
    F.renderStatus();
    F.renderDock();
    F.renderScreen(true);
    F.renderPanels();
    F.viewer = new FrontierVehicle.Viewer(document.getElementById('stage'), { vehicle: cfg.vehicle, theme: cfg.stage, quality: cfg.quality });
    F.syncVehicle();
    F.updateStageSlot();
    F.viewer.setView(S.vehicle.view, true);
    if (F.fx) F.fx.start(cfg);
    setInterval(F.tick, 250);
    setTimeout(function () {
      S.ui.booting = false;
      document.body.classList.add('ready');
      if (cfg.onReady) cfg.onReady();
    }, cfg.bootDelay == null ? 900 : cfg.bootDelay);
  };
})(window.FOS = window.FOS || {});
