/* Frontier OS - applications: Home, Vehicle, Navigation, Messages, Feed, Play Store, Game Centre.
 * All markup is semantic and theme-neutral; each design styles the same components differently. */
(function (F) {
  'use strict';
  var U = F.util, S = F.state, D = F.data, h = F.h, icon = F.icon, c = F.c, btn = F.btn;
  F.apps = {};
  function img(src) { return 'url(' + new URL(src, document.baseURI).href + ')'; }
  var byId = function (list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; };
  F.byId = byId;
  function paintName(hex) {
    var v = String(hex || '').toLowerCase();
    for (var i = 0; i < D.paints.length; i++) if (D.paints[i].hex.toLowerCase() === v) return D.paints[i].name;
    return 'Custom ' + v.toUpperCase();
  }

  function greeting() { var hh = new Date().getHours(); return hh < 12 ? 'Good morning' : hh < 18 ? 'Good afternoon' : 'Good evening'; }
  function profile() { return byId(D.profiles, S.system.profile); }
  function track() { return D.tracks[S.media.track]; }
  function turnIcon(kind) { return kind === 'left' ? 'arrow-turn-up' : kind === 'right' ? 'arrow-turn-up' : kind === 'arrive' ? 'flag-checkered' : 'arrow-up'; }

  // =================================================================== HOME
  F.apps.home = function () {
    var d = new Date(), tr = track(), v = S.vehicle, nav = S.nav, p = profile();
    var charge = v.charge, circ = 2 * Math.PI * 34;
    var unread = 0; for (var k in S.messages.unread) unread += S.messages.unread[k];
    var recent = D.contacts.slice(0, 2).map(function (ct) {
      var th = F.threads[ct.id], last = th[th.length - 1];
      return h('button', { type: 'button', 'class': 'w-msg-item', 'data-act': 'msg-open', 'data-arg': ct.id }, F.avatar(ct, 38),
        h('span', { 'class': 'w-msg-body' }, h('strong', null, ct.name), h('span', null, last.text)),
        S.messages.unread[ct.id] ? h('i', { 'class': 'badge' }, S.messages.unread[ct.id]) : null);
    });
    var art = D.articles[0];
    var picks = D.apps.filter(function (a) { return !S.store.installed[a.id] && !a.core; }).slice(0, 3);
    var route = nav.route;
    return h('div', { 'class': 'home' },
      h('div', { 'class': 'stage-slot' }),

      h('article', { 'class': 'widget w-clock' },
        h('div', { 'class': 'w-kicker' }, greeting() + ', ' + p.name),
        h('div', { 'class': 'w-time' }, U.fmtTime(d)),
        h('div', { 'class': 'w-date' }, d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })),
        h('div', { 'class': 'w-weather' }, icon('sun'), h('b', null, S.system.temp + '°'), S.system.weather, h('span', null, 'H 27°  L 15°'))),

      h('article', { 'class': 'widget w-vehicle' },
        h('header', { 'class': 'w-head' }, h('h3', null, v.name), h('span', { 'class': 'pill' + (v.locked ? '' : ' warn') }, icon(v.locked ? 'lock' : 'lock-open'), v.locked ? 'Locked' : 'Unlocked')),
        h('div', { 'class': 'veh-gauges' },
          h('div', { 'class': 'ring' }, h('svg', { viewBox: '0 0 80 80', html: '<circle cx="40" cy="40" r="34" class="ring-bg"/><circle cx="40" cy="40" r="34" class="ring-fg" stroke-dasharray="' + (circ * charge / 100).toFixed(1) + ' ' + circ.toFixed(1) + '"/>' }), h('div', { 'class': 'ring-v' }, charge, h('small', null, '%'))),
          c.stat('Range', v.range, 'km', '', 'road'),
          c.stat('Cabin', F.fmt.temp(S.climate.temp), '', '', 'temperature-half')),
        h('div', { 'class': 'veh-alert' }, icon('triangle-exclamation'), h('span', null, 'Front right tyre 1.9 bar'), btn('Check', 'go', 'vehicle:status', 'ghost sm')),
        h('div', { 'class': 'veh-stance' },
          h('span', null, h('small', null, 'Pitch'), v.pitch + '°'), h('span', null, h('small', null, 'Roll'), v.roll + '°'),
          h('span', null, h('small', null, 'Altitude'), v.altitude + ' m'), h('span', null, h('small', null, 'Bearing'), 'N' + v.bearing + '°E')),
        h('div', { 'class': 'veh-btns' },
          btn(v.locked ? 'Unlock' : 'Lock', 'veh-lock', '', 'toggle-btn' + (v.locked ? ' on' : ''), v.locked ? 'lock' : 'lock-open'),
          btn(['Off', 'Position', 'Low', 'High'][v.lights], 'veh-lights', '', 'toggle-btn' + (v.lights ? ' on' : ''), 'lightbulb'),
          btn('Hazard', 'veh-hazard', '', 'toggle-btn' + (v.hazard ? ' on' : ''), 'triangle-exclamation'),
          h('div', { 'class': 'stepper' }, btn('', 'temp', '-0.5', 'icon', 'minus'), h('span', null, F.fmt.temp(S.climate.temp)), btn('', 'temp', '0.5', 'icon', 'plus')))),

      h('article', { 'class': 'widget w-media' },
        h('div', { 'class': 'art', style: '--a:' + tr.art[0] + ';--b:' + tr.art[1] }, icon('music')),
        h('div', { 'class': 'w-media-t' }, h('strong', null, tr.title), h('span', null, tr.artist + ' · ' + tr.album)),
        h('div', { 'class': 'bar' }, h('i', { style: 'width:' + (S.media.pos / tr.dur * 100).toFixed(1) + '%' })),
        h('div', { 'class': 'w-media-c' }, h('span', null, U.fmtDur(S.media.pos)), h('span', null, U.fmtDur(tr.dur)),
          h('div', { 'class': 'w-media-btns' }, btn('', 'media-prev', '', 'icon', 'backward-step'), btn('', 'media-play', '', 'icon play', S.media.playing ? 'pause' : 'play'), btn('', 'media-next', '', 'icon', 'forward-step')))),

      h('article', { 'class': 'widget w-nav' },
        route ? h('div', { 'class': 'w-nav-turn' }, h('span', { 'class': 'turn-ico' }, icon(turnIcon(route.turns[0] ? route.turns[0].kind : 'straight'))),
          h('div', null, h('strong', null, route.turns[0] ? Math.round(route.turns[0].at) + ' m' : 'Straight on'), h('span', null, route.turns[0] ? route.turns[0].to : route.dest.name)))
          : h('div', { 'class': 'w-nav-turn' }, h('span', { 'class': 'turn-ico' }, icon('location-dot')), h('div', null, h('strong', null, 'Where to?'), h('span', null, 'Traffic is light'))),
        h('div', { 'class': 'w-nav-meta' }, route ? h('span', null, icon('clock'), route.eta + ' min') : null, route ? h('span', null, icon('route'), route.km + ' km') : null, route ? h('span', null, icon('charging-station'), '1 stop') : null),
        route ? btn(nav.guiding ? 'Guidance active' : 'Start guidance', 'nav-start', '', 'primary', 'location-arrow') : btn('Open map', 'go', 'nav', 'primary', 'map')),

      h('article', { 'class': 'widget w-msg' },
        h('header', { 'class': 'w-head' }, h('h3', null, 'Messages'), unread ? h('span', { 'class': 'pill' }, unread + ' new') : null),
        h('div', { 'class': 'w-msg-list' }, recent), btn('Open', 'go', 'messages', 'ghost sm')),

      h('article', { 'class': 'widget w-feed', 'data-act': 'feed-open', 'data-arg': art.id, style: '--img:' + img(art.img) },
        h('div', { 'class': 'w-feed-body' }, h('span', { 'class': 'w-kicker' }, 'Feed · Issue ' + D.issues[0].no), h('h3', null, art.title), h('p', null, art.dek), h('span', { 'class': 'w-feed-meta' }, art.read + ' read', icon('arrow-right')))),

      h('article', { 'class': 'widget w-store' },
        h('header', { 'class': 'w-head' }, h('h3', null, 'Play Store'), btn('Browse', 'go', 'store', 'ghost sm')),
        h('div', { 'class': 'w-store-list' }, picks.map(function (a) {
          return h('div', { 'class': 'w-store-item' }, F.appIcon(a, 44), h('span', null, h('strong', null, a.name), h('em', null, a.cat + ' · ' + a.size)),
            S.store.installing[a.id] != null ? h('span', { 'class': 'mini-bar' }, h('i', { style: 'width:' + Math.round(S.store.installing[a.id] * 100) + '%' })) : btn('Get', 'store-install', a.id, 'sm primary'));
        }))),

      h('article', { 'class': 'widget w-games' },
        h('header', { 'class': 'w-head' }, h('h3', null, 'Game Centre'), h('span', { 'class': 'pill' }, 'Lv ' + S.games.level)),
        h('div', { 'class': 'w-games-row' }, D.games.slice(0, 2).map(function (g) {
          return h('button', { type: 'button', 'class': 'w-game', 'data-act': 'game-open', 'data-arg': g.id, style: '--a:' + g.grad[0] + ';--b:' + g.grad[1] }, icon(g.icon), h('strong', null, g.name), h('em', null, 'Best ' + S.games.best[g.id]));
        }))),

      h('article', { 'class': 'widget w-quick' },
        h('div', { 'class': 'w-quick-grid' },
          c.toggle('Wi-Fi', 'system.wifi', 'wifi'), c.toggle('Bluetooth', 'system.bt', 'bluetooth-b'), c.toggle('Defrost', 'climate.defrost', 'snowflake'), c.toggle('Night', 'system.night', 'moon')),
        c.seg('vehicle.driveMode', D.driveModes.map(function (m) { return { id: m.id, name: m.name, icon: m.icon }; }))));
  };

  // =================================================================== VEHICLE
  F.apps.vehicle = function () {
    var v = S.vehicle, sub = S.ui.sub || 'drive', ota = v.ota;
    var tabs = [['drive', 'Drive', 'gauge-high'], ['style', 'Style', 'palette'], ['status', 'Status', 'heart-pulse'], ['update', 'Update', 'download'], ['twin', 'Digital twin', 'cube']];
    var body = '';
    if (sub === 'drive') {
      body = h('div', { 'class': 'panel-body' },
        c.card('', 'Drive mode', c.seg('vehicle.driveMode', D.driveModes.map(function (m) { return { id: m.id, name: m.name, icon: m.icon }; }), 'seg-big')),
        c.card('', 'Chassis', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Ride height'), c.seg('vehicle.ride', [{ id: -1, name: 'Low' }, { id: 0, name: 'Normal' }, { id: 1, name: 'High' }])),
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Regeneration'), c.seg('vehicle.regen', [{ id: 'low', name: 'Low' }, { id: 'auto', name: 'Auto' }, { id: 'high', name: 'High' }])),
          c.slider('Steering angle', 'vehicle.steer', -30, 30, 1, 'deg', 'steering-wheel'))),
        c.card('', 'Lights & access', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Headlights'), c.seg('vehicle.lights', [{ id: 0, name: 'Off' }, { id: 1, name: 'Position' }, { id: 2, name: 'Low' }, { id: 3, name: 'High' }])),
          h('div', { 'class': 'row btn-row' },
            btn(v.locked ? 'Locked' : 'Unlocked', 'veh-lock', '', 'toggle-btn' + (v.locked ? ' on' : ''), v.locked ? 'lock' : 'lock-open'),
            btn('Hazard lights', 'veh-hazard', '', 'toggle-btn' + (v.hazard ? ' on' : ''), 'triangle-exclamation'),
            btn('Sentry', 'toggle', 'system.sentry', 'toggle-btn' + (S.system.sentry ? ' on' : ''), 'shield-halved')))),
        c.card('', 'Energy', h('div', { 'class': 'rows' },
          h('div', { 'class': 'stats-row' }, c.stat('Charge', v.charge, '%', '', 'battery-three-quarters'), c.stat('Range', v.range, 'km', '', 'road'), c.stat('Limit', v.chargeLimit, '%', '', 'plug-circle-bolt')),
          c.slider('Charge limit', 'vehicle.chargeLimit', 50, 100, 5, 'pct', 'charging-station'))));
    } else if (sub === 'style') {
      var pname = paintName(v.paint);
      body = h('div', { 'class': 'panel-body' },
        c.card('', 'Paint', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Colour'), h('span', { 'class': 'row-value' }, pname), h('input', { type: 'color', 'class': 'color-input', value: v.paint, 'data-input': 'paint', title: 'Custom colour' })),
          c.swatches('vehicle.paint', D.paints, 'veh-paint'))),
        c.card('', 'Accent', c.swatches('vehicle.accent', D.accents, 'veh-paint')),
        c.card('', 'Brake calipers', c.swatches('vehicle.caliper', D.calipers, 'veh-paint')),
        c.card('', 'Wheels', c.swatches('vehicle.rim', D.rims, 'veh-paint')),
        h('div', { 'class': 'row btn-row' }, btn('Reset to factory', 'veh-reset', '', 'ghost', 'rotate-left'), btn('Save to profile', 'veh-save', '', 'primary', 'bookmark')));
    } else if (sub === 'status') {
      var names = ['Front left', 'Front right', 'Rear left', 'Rear right'];
      body = h('div', { 'class': 'panel-body' },
        c.card('', 'Tyre pressure', h('div', { 'class': 'tyre-grid' }, v.tyres.map(function (t, i) {
          return h('div', { 'class': 'tyre' + (t < 2.2 ? ' warn' : '') }, h('span', { 'class': 'tyre-name' }, names[i]), h('strong', null, t.toFixed(1), h('small', null, 'bar')), t < 2.2 ? icon('triangle-exclamation') : icon('circle-check'));
        })), h('p', { 'class': 'hint' }, 'Recommended 2.5 bar. Front right is low.')),
        c.card('', 'Stance', h('div', { 'class': 'stats-row' }, c.stat('Pitch', v.pitch, '°', '', 'angles-up'), c.stat('Roll', v.roll, '°', '', 'angles-right'), c.stat('Altitude', v.altitude, 'm', '', 'mountain'), c.stat('Bearing', 'N' + v.bearing + '°E', '', '', 'compass'))),
        c.card('', 'Systems', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Battery'), h('span', { 'class': 'row-value' }, v.charge + '% · 31.2°C')),
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Odometer'), h('span', { 'class': 'row-value' }, '18,402 km')),
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Next service'), h('span', { 'class': 'row-value' }, 'in 6,600 km')),
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Cabin filter'), h('span', { 'class': 'row-value' }, 'Good · 82%'))),
          btn('Run health check', 'veh-check', '', 'primary', 'stethoscope')));
    } else if (sub === 'update') {
      var steps = [['download', 'Download', 'cloud-arrow-down'], ['verify', 'Verify', 'shield-check'], ['install', 'Install', 'box-open'], ['restart', 'Restart', 'rotate']];
      var order = ['downloading', 'ready', 'installing', 'done'], cur = order.indexOf(ota.state);
      var st = ota.state;
      var action = st === 'idle' ? btn('Check for updates', 'ota-check', '', 'primary', 'magnifying-glass')
        : st === 'checking' ? h('div', { 'class': 'ota-status' }, icon('circle-notch fa-spin'), 'Checking…')
        : st === 'downloading' ? h('div', { 'class': 'ota-prog' }, h('div', { 'class': 'bar' }, h('i', { style: 'width:' + Math.round(ota.progress * 100) + '%' })), h('span', null, Math.round(ota.progress * 100) + '% · 1.2 GB of 2.4 GB'))
        : st === 'ready' ? h('div', { 'class': 'row btn-row' }, btn('Install now', 'ota-install', '', 'primary', 'download'), btn('Later', 'ota-later', '', 'ghost'))
        : st === 'installing' ? h('div', { 'class': 'ota-prog' }, h('div', { 'class': 'bar' }, h('i', { style: 'width:' + Math.round(ota.progress * 100) + '%' })), h('span', null, 'Installing · ' + Math.round(ota.progress * 100) + '%'))
        : h('div', { 'class': 'ota-status good' }, icon('circle-check'), 'Up to date');
      body = h('div', { 'class': 'panel-body' },
        c.card('ota-card', 'Software', h('div', { 'class': 'rows' },
          h('div', { 'class': 'ota-ver' }, h('div', null, h('small', null, 'Installed'), h('strong', null, ota.version)), h('div', { 'class': 'ota-arrow' }, icon('arrow-right')), h('div', null, h('small', null, 'Available'), h('strong', null, ota.next))),
          h('div', { 'class': 'ota-steps' }, steps.map(function (s, i) {
            var cls = st === 'done' ? 'done' : (i < cur ? 'done' : i === cur ? 'active' : '');
            if (st === 'idle' || st === 'checking') cls = '';
            if (st === 'ready' && i === 0) cls = 'done';
            return h('div', { 'class': 'ota-step ' + cls }, h('span', { 'class': 'ota-ico' }, icon(s[2])), h('span', null, s[1]));
          })),
          action,
          h('p', { 'class': 'hint' }, 'Last checked ' + ota.lastCheck + ' · Vehicle must be parked to install.'))),
        c.card('', 'What is new in ' + ota.next, h('div', { 'class': 'notes' }, D.releaseNotes.map(function (n) {
          return h('div', { 'class': 'note' }, h('span', { 'class': 'note-tag' }, n[1]), h('p', null, n[2]));
        }))));
    } else {
      var views = [['hero', 'Front'], ['side', 'Side'], ['rear', 'Rear'], ['quarter', 'Quarter'], ['top', 'Top'], ['wheel', 'Wheel']];
      body = h('div', { 'class': 'panel-body' },
        c.card('', 'Mode', c.seg('vehicle.twin', [{ id: 'studio', name: 'Studio', icon: 'camera' }, { id: 'xray', name: 'X-ray', icon: 'x-ray' }, { id: 'airflow', name: 'Airflow', icon: 'wind' }, { id: 'exploded', name: 'Explode', icon: 'cubes' }], 'seg-big')),
        c.card('', 'Camera', h('div', { 'class': 'chips' }, views.map(function (vw) {
          return h('button', { type: 'button', 'class': 'chip' + (v.view === vw[0] ? ' on' : ''), 'data-act': 'veh-view', 'data-arg': vw[0] }, vw[1]);
        }))),
        c.card('', 'Stage', h('div', { 'class': 'rows' },
          c.toggle('Turntable', 'vehicle.autoRotate', 'rotate'),
          h('div', { 'class': 'row btn-row' }, btn('Scan vehicle', 'veh-scan', '', 'primary', 'barcode'), btn('Pulse floor', 'veh-pulse', '', 'ghost', 'circle-radiation')))),
        h('p', { 'class': 'hint' }, 'Drag the vehicle to orbit, scroll or pinch to zoom. X-ray, airflow and exploded views are computed live from the vehicle geometry.'));
    }
    return h('section', { 'class': 'app app-vehicle' },
      h('header', { 'class': 'app-head' },
        h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Vehicle'), h('h1', { 'class': 'app-title' }, v.name)),
        h('nav', { 'class': 'app-tabs' }, tabs.map(function (t) {
          return h('button', { type: 'button', 'class': 'tab' + (sub === t[0] ? ' on' : ''), 'data-act': 'veh-tab', 'data-arg': t[0] }, icon(t[2]), h('span', null, t[1]));
        }))),
      h('div', { 'class': 'app-body' }, h('div', { 'class': 'stage-slot' }), h('div', { 'class': 'panel app-scroll' }, body)));
  };

  F.on('veh-tab', function (a) { S.ui.sub = a; F.renderScreen(true); });
  F.on('veh-paint', function (a) { var p = a.split(':'), v = U.get(S, p[0]); F.set(p[0], p[1]); if (p[0] === 'vehicle.paint' && v !== p[1]) F.toast('Paint: ' + paintName(p[1]), 'palette'); F.syncVehicle(); });
  F.on('input:paint', function (val) { S.vehicle.paint = val; F.syncVehicle(); });
  F.on('veh-lock', function () { S.vehicle.locked = !S.vehicle.locked; F.toast(S.vehicle.locked ? 'Vehicle locked' : 'Vehicle unlocked', S.vehicle.locked ? 'lock' : 'lock-open'); F.refresh(); if (S.ui.cc) F.renderPanels(); });
  F.on('veh-lights', function () { S.vehicle.lights = (S.vehicle.lights + 1) % 4; F.refresh(); F.syncVehicle(); if (S.ui.cc) F.renderPanels(); });
  F.on('veh-hazard', function () { S.vehicle.hazard = !S.vehicle.hazard; F.refresh(); F.syncVehicle(); if (S.ui.cc) F.renderPanels(); });
  F.on('veh-view', function (a) { S.vehicle.view = a; if (F.viewer) F.viewer.setView(a); F.refresh(); });
  F.on('veh-scan', function () { if (!F.viewer || F._scan) return; var t = 0; S.vehicle.scan = 0; F.toast('Scanning vehicle', 'barcode'); F._scan = setInterval(function () { t += 0.02; S.vehicle.scan = t >= 1 ? -1 : t; if (t >= 1 || S.ui.app !== 'vehicle') { clearInterval(F._scan); F._scan = null; S.vehicle.scan = -1; } F.syncVehicle(); }, 40); });
  F.on('veh-pulse', function () { if (F.viewer) F.viewer.pulse(); });
  F.on('veh-reset', function () { var v = S.vehicle; v.paint = '#b3121d'; v.accent = '#e8b923'; v.caliper = '#1c4dff'; v.rim = '#c3c8d0'; F.syncVehicle(); F.refresh(); F.toast('Factory colours restored', 'rotate-left'); });
  F.on('veh-save', function () { F.toast('Saved to ' + profile().name + '’s profile', 'bookmark', 'good'); });
  F.on('veh-check', function (a, el) {
    el.disabled = true; el.innerHTML = icon('circle-notch fa-spin') + '<span>Checking…</span>';
    setTimeout(function () { F.toast('Health check complete: 1 item needs attention', 'stethoscope'); F.refresh(); }, 1600);
  });
  F.on('ota-check', function () { S.vehicle.ota.state = 'checking'; F.refresh(); setTimeout(function () { S.vehicle.ota.state = 'downloading'; S.vehicle.ota.progress = 0; F.refresh(); F.toast('Update ' + S.vehicle.ota.next + ' found', 'download'); }, 1300); });
  F.on('ota-install', function () { S.vehicle.ota.state = 'installing'; S.vehicle.ota.progress = 0; F.refresh(); F.syncVehicle(); F.toast('Installing. You can keep using the cabin.', 'box-open'); });
  F.on('ota-later', function () { S.vehicle.ota.state = 'idle'; S.vehicle.ota.progress = 0; F.refresh(); F.toast('Update postponed', 'clock'); });
  F.on('bind:vehicle.chargeLimit', function () { var o = document.querySelector('.stats-row .stat:nth-child(3) .stat-v'); if (o) o.firstChild.nodeValue = S.vehicle.chargeLimit; });

  // =================================================================== NAVIGATION
  var MAP = { cols: 12, rows: 9, unit: 420, edges: null, parks: [[2, 3, 3, 4], [8, 5, 9, 6], [0, 1, 1, 2]], river: [[4.35, -0.6], [4.7, 1.5], [5.25, 3.6], [5.05, 5.8], [5.5, 8.6], [5.8, 9.6]] };
  function buildMap() {
    var rng = (function (s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; })(20261203);
    var E = [], i, j;
    for (i = 0; i < MAP.cols; i++) for (j = 0; j < MAP.rows; j++) {
      var majorH = j % 3 === 0, majorV = i % 3 === 0;
      if (i + 1 < MAP.cols) E.push({ a: [i, j], b: [i + 1, j], major: majorH, k: 0.85 + rng() * 0.3 });
      if (j + 1 < MAP.rows) E.push({ a: [i, j], b: [i, j + 1], major: majorV, k: 0.85 + rng() * 0.3 });
    }
    var deg = {};
    E.forEach(function (e) { deg[e.a.join()] = (deg[e.a.join()] || 0) + 1; deg[e.b.join()] = (deg[e.b.join()] || 0) + 1; });
    MAP.edges = E.filter(function (e) {
      if (e.major || e.k > 1.02) return true;
      var a = e.a.join(), b = e.b.join();
      if ((deg[a] || 0) <= 2 || (deg[b] || 0) <= 2) return true;
      deg[a]--; deg[b]--; return false;
    });
    MAP.adj = {};
    MAP.edges.forEach(function (e) {
      var a = e.a.join(), b = e.b.join();
      (MAP.adj[a] || (MAP.adj[a] = [])).push({ to: b, e: e });
      (MAP.adj[b] || (MAP.adj[b] = [])).push({ to: a, e: e });
    });
  }
  function street(a, b) { return a[0] === b[0] ? 'Avenue ' + (a[0] + 1) : 'Street ' + String.fromCharCode(65 + a[1]); }
  function routeTo(destId, option) {
    var dest = byId(D.pois, destId), start = [2, 6];
    var goal = [dest.x, dest.y], s = start.join(), g = goal.join();
    var dist = {}, prev = {}, open = [s], k;
    for (k in MAP.adj) dist[k] = Infinity;
    dist[s] = 0;
    var heur = function (n) { var p = n.split(',').map(Number); return Math.abs(p[0] - goal[0]) + Math.abs(p[1] - goal[1]); };
    while (open.length) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (dist[open[i]] + heur(open[i]) < dist[open[bi]] + heur(open[bi])) bi = i;
      var cur = open.splice(bi, 1)[0];
      if (cur === g) break;
      MAP.adj[cur].forEach(function (nb) {
        var w = option === 'short' ? 1 : option === 'eco' ? (nb.e.major ? 0.8 : 1.25) * nb.e.k : (nb.e.major ? 0.7 : 1.1) * nb.e.k;
        var nd = dist[cur] + w;
        if (nd < dist[nb.to]) { dist[nb.to] = nd; prev[nb.to] = cur; if (open.indexOf(nb.to) < 0) open.push(nb.to); }
      });
    }
    var pts = [], n = g;
    while (n) { pts.unshift(n.split(',').map(Number)); n = prev[n]; }
    if (pts.length < 2) pts = [start, goal];
    var len = 0, turns = [];
    for (i = 1; i < pts.length; i++) {
      var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      len += Math.sqrt(dx * dx + dy * dy) * MAP.unit;
      if (i < pts.length - 1) {
        var nx = pts[i + 1][0] - pts[i][0], ny = pts[i + 1][1] - pts[i][1];
        var cr = dx * ny - dy * nx;
        if (Math.abs(cr) > 0.01) turns.push({ at: len, kind: cr > 0 ? 'right' : 'left', to: street(pts[i], pts[i + 1]), from: street(pts[i - 1], pts[i]) });
      }
    }
    turns.push({ at: len, kind: 'arrive', to: dest.name, from: '' });
    var km = len / 1000, speed = option === 'eco' ? 38 : option === 'short' ? 41 : 44;
    return { pts: pts, length: len, turns: turns, dest: dest, km: km.toFixed(1), eta: Math.max(1, Math.round(km / speed * 60 + turns.length * 0.4)) };
  }
  function routePos(route, prog) {
    var acc = 0;
    for (var i = 1; i < route.pts.length; i++) {
      var a = route.pts[i - 1], b = route.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * MAP.unit;
      if (prog <= acc + l || i === route.pts.length - 1) {
        var t = U.clamp((prog - acc) / l, 0, 1);
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, hx: b[0] - a[0], hy: b[1] - a[1], seg: i, dist: acc + t * l };
      }
      acc += l;
    }
    return { x: route.pts[0][0], y: route.pts[0][1], hx: 1, hy: 0, seg: 1, dist: 0 };
  }
  F.routePos = routePos;

  F.apps.nav = function () {
    var nav = S.nav, r = nav.route;
    var q = (nav.query || '').toLowerCase();
    var pois = D.pois.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; });
    var next = null;
    if (r) for (var i = 0; i < r.turns.length; i++) if (r.turns[i].at > nav.progress) { next = r.turns[i]; break; }
    var side = h('div', { 'class': 'nav-side app-scroll' },
      h('div', { 'class': 'search' }, icon('magnifying-glass'), h('input', { type: 'text', placeholder: 'Search places', value: nav.query, 'data-input': 'navq', autocomplete: 'off' }), nav.query ? btn('', 'nav-clear', '', 'icon sm', 'xmark') : null),
      h('div', { 'class': 'chips' }, nav.recent.map(function (id) { var p = byId(D.pois, id); return h('button', { type: 'button', 'class': 'chip' + (nav.dest === id ? ' on' : ''), 'data-act': 'nav-dest', 'data-arg': id }, icon(p.icon), p.name); })),
      r ? c.card('route-card', '', h('div', { 'class': 'rows' },
        h('div', { 'class': 'route-dest' }, F.appIcon({ icon: r.dest.icon, grad: ['hsl(' + r.dest.hue + ',70%,55%)', 'hsl(' + (r.dest.hue + 40) + ',70%,45%)'] }, 48), h('div', null, h('strong', null, r.dest.name), h('span', null, r.km + ' km · ' + r.eta + ' min · via ' + (r.pts.length > 2 ? street(r.pts[1], r.pts[2]) : street(r.pts[0], r.pts[1]))))),
        c.seg('nav.option', [{ id: 'fast', name: 'Fastest', icon: 'bolt' }, { id: 'short', name: 'Shortest', icon: 'ruler' }, { id: 'eco', name: 'Eco', icon: 'leaf' }]),
        h('div', { 'class': 'row btn-row' }, nav.guiding ? btn('End guidance', 'nav-stop', '', 'danger', 'stop') : btn('Start guidance', 'nav-start', '', 'primary', 'location-arrow'), btn('Swap', 'nav-swap', '', 'ghost', 'arrows-rotate')))) : null,
      h('div', { 'class': 'poi-list' }, pois.map(function (p) {
        return h('button', { type: 'button', 'class': 'poi' + (nav.dest === p.id ? ' on' : ''), 'data-act': 'nav-dest', 'data-arg': p.id }, F.appIcon({ icon: p.icon, grad: ['hsl(' + p.hue + ',70%,55%)', 'hsl(' + (p.hue + 40) + ',70%,45%)'] }, 40), h('span', null, h('strong', null, p.name), h('em', null, (Math.abs(p.x - 2) + Math.abs(p.y - 6)) * MAP.unit / 1000 > 0 ? ((Math.abs(p.x - 2) + Math.abs(p.y - 6)) * MAP.unit / 1000).toFixed(1) + ' km away' : 'Here')), icon('chevron-right'));
      })));
    var over = h('div', { 'class': 'map-over' },
      r && next ? h('div', { 'class': 'turn-banner' }, h('span', { 'class': 'turn-ico big' }, icon(turnIcon(next.kind))), h('div', null, h('strong', null, next.kind === 'arrive' ? 'Arrive' : Math.max(0, Math.round(next.at - nav.progress)) + ' m'), h('span', null, next.kind === 'arrive' ? next.to : 'onto ' + next.to))) : null,
      r && nav.guiding ? h('div', { 'class': 'eta-bar' }, h('span', null, icon('clock'), Math.max(1, Math.round(r.eta * (1 - nav.progress / r.length))) + ' min'), h('span', null, icon('road'), Math.max(0, (r.length - nav.progress) / 1000).toFixed(1) + ' km'), h('span', { 'class': 'limit' }, '60'), h('span', { 'class': 'speedo' }, Math.round(nav.speed), h('small', null, 'km/h'))) : null,
      h('div', { 'class': 'map-tools' }, btn('', 'nav-zoom', '1', 'icon', 'plus'), btn('', 'nav-zoom', '-1', 'icon', 'minus'), btn('', 'nav-heading', '', 'icon' + (nav.headingUp ? ' on' : ''), 'compass'), btn('', 'nav-recenter', '', 'icon', 'crosshairs')));
    return h('section', { 'class': 'app app-nav' },
      h('header', { 'class': 'app-head' }, h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Navigation'), h('h1', { 'class': 'app-title' }, r ? r.dest.name : 'Where to?'))),
      h('div', { 'class': 'app-body' }, side, h('div', { 'class': 'map-wrap' }, h('canvas', { id: 'map' }), over)));
  };

  function cssVar(name, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(name); return (v || '').trim() || fb; }
  F.apps.navDraw = function () {
    var cv = document.getElementById('map');
    if (!cv) return;
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    var g = cv.getContext('2d'), nav = S.nav, W = r.width, H = r.height, route = nav.route;
    var land = cssVar('--map-land', '#10151f'), road = cssVar('--map-road', '#2a3344'), major = cssVar('--map-major', '#3d4a63'), water = cssVar('--map-water', '#16324f'), park = cssVar('--map-park', '#17352a'), acc = cssVar('--accent', '#3aa0ff');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = land; g.fillRect(0, 0, W, H);
    var pos = route ? routePos(route, nav.guiding ? nav.progress : 0) : { x: 2, y: 6, hx: 1, hy: 0 };
    var cx, cy, s, rot = 0;
    if (nav.guiding && route) {
      cx = pos.x; cy = pos.y; s = Math.min(W, H) / 5.2 * nav.zoom;
      if (nav.headingUp) rot = -Math.atan2(pos.hy, pos.hx) - Math.PI / 2;
    } else if (route) {
      var xs = route.pts.map(function (p) { return p[0]; }), ys = route.pts.map(function (p) { return p[1]; });
      cx = (Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2; cy = (Math.min.apply(0, ys) + Math.max.apply(0, ys)) / 2;
      s = Math.min(W / (Math.max.apply(0, xs) - Math.min.apply(0, xs) + 2.6), H / (Math.max.apply(0, ys) - Math.min.apply(0, ys) + 2.6)) * nav.zoom;
    } else { cx = 5.5; cy = 4; s = Math.min(W / 14, H / 11) * nav.zoom; }
    nav._v = { cx: cx, cy: cy, s: s, rot: rot, W: W, H: H };
    g.translate(W / 2, H / 2); g.rotate(rot); g.scale(s, s); g.translate(-cx, -cy);
    var px = 1 / s;
    // blocks
    g.fillStyle = road; g.globalAlpha = 0.22;
    for (var i = -3; i < MAP.cols + 2; i++) for (var j = -3; j < MAP.rows + 2; j++) g.fillRect(i + 0.16, j + 0.16, 0.68, 0.68);
    g.globalAlpha = 1;
    MAP.parks.forEach(function (p) { g.fillStyle = park; g.fillRect(p[0] + 0.08, p[1] + 0.08, p[2] - p[0] + 0.84, p[3] - p[1] + 0.84); });
    g.strokeStyle = water; g.lineWidth = 0.42; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); MAP.river.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
    g.lineCap = 'butt';
    MAP.edges.forEach(function (e) {
      g.strokeStyle = e.major ? major : road; g.lineWidth = (e.major ? 0.17 : 0.1);
      g.beginPath(); g.moveTo(e.a[0], e.a[1]); g.lineTo(e.b[0], e.b[1]); g.stroke();
    });
    if (route) {
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = acc; g.globalAlpha = 0.25; g.lineWidth = 0.34; g.beginPath();
      route.pts.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
      g.globalAlpha = 1; g.lineWidth = 0.13; g.strokeStyle = acc; g.stroke();
      g.strokeStyle = '#ffffff'; g.globalAlpha = 0.55; g.lineWidth = 0.035; g.setLineDash([0.12, 0.1]); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 1; g.lineCap = 'butt';
    }
    var fz = 0.34 / s * Math.max(0.7, Math.min(1.4, s / 60));
    D.pois.forEach(function (p) {
      var on = route && route.dest.id === p.id;
      g.fillStyle = on ? acc : 'hsl(' + p.hue + ',65%,55%)';
      g.beginPath(); g.arc(p.x, p.y, (on ? 0.3 : 0.22), 0, 6.283); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 0.085, 0, 6.283); g.fill();
      if (s > 34) {
        g.save(); g.translate(p.x, p.y - 0.42); g.rotate(-rot); g.font = '600 ' + fz.toFixed(3) + 'px ' + cssVar('--font-ui', 'sans-serif'); g.textAlign = 'center';
        var tw = g.measureText(p.name).width; g.fillStyle = 'rgba(8,12,20,.72)'; g.fillRect(-tw / 2 - 0.06, -fz * 0.95, tw + 0.12, fz * 1.3);
        g.fillStyle = '#fff'; g.fillText(p.name, 0, 0); g.restore();
      }
    });
    // vehicle marker
    var t = (Date.now() % 1600) / 1600;
    g.save(); g.translate(pos.x, pos.y); g.rotate(Math.atan2(pos.hy, pos.hx));
    g.strokeStyle = acc; g.globalAlpha = 1 - t; g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.25 + t * 0.5, 0, 6.283); g.stroke();
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0.34, 0); g.lineTo(-0.22, 0.2); g.lineTo(-0.1, 0); g.lineTo(-0.22, -0.2); g.closePath(); g.fill();
    g.strokeStyle = acc; g.lineWidth = 0.05; g.stroke(); g.restore();
  };
  F.apps.navFrame = function () { F.apps.navDraw(); };
  F.apps.navIdle = function () { };
  F.apps.after = function (app) {
    if (app === 'nav') {
      requestAnimationFrame(function () {
        F.apps.navDraw();
        var cv = document.getElementById('map');
        if (cv && !cv._bound) {
          cv._bound = true;
          cv.addEventListener('click', function (e) {
            var r = cv.getBoundingClientRect(), nav = S.nav, v = nav._v;
            if (!v || nav.guiding || !nav.route) return;
            var dx = (e.clientX - r.left - v.W / 2) / v.s, dy = (e.clientY - r.top - v.H / 2) / v.s;
            var cs = Math.cos(-v.rot), sn = Math.sin(-v.rot);
            var wx = v.cx + dx * cs - dy * sn, wy = v.cy + dx * sn + dy * cs, best = null, bd = 1e9;
            D.pois.forEach(function (p) { var d = Math.hypot(p.x - wx, p.y - wy); if (d < bd) { bd = d; best = p; } });
            if (best && bd * v.s < 30) F.acts['nav-dest'](best.id);
          });
        }
      });
    }
    if (app === 'games' && S.games.active && F.games) F.games.mount(S.games.active);
  };
  F.on('nav-route', function () { S.nav.route = routeTo(S.nav.dest, S.nav.option); S.nav.progress = 0; });
  F.on('nav-dest', function (id) {
    S.nav.dest = id; S.nav.guiding = false;
    S.nav.recent = [id].concat(S.nav.recent.filter(function (x) { return x !== id; })).slice(0, 4);
    F.acts['nav-route'](); F.refresh();
  });
  F.on('seg:nav.option', function (v) { S.nav.option = v; F.acts['nav-route'](); F.refresh(); });
  F.on('nav-swap', function () { var d = S.nav.dest; S.nav.dest = d === 'home' ? 'work' : 'home'; F.acts['nav-route'](); F.refresh(); });
  F.on('nav-start', function () {
    if (!S.nav.route) F.acts['nav-route']();
    S.nav.guiding = true; S.nav.progress = 0; S.nav.speed = 30;
    F.toast('Guidance started', 'location-arrow');
    if (S.ui.app !== 'nav') F.go('nav'); else F.refresh();
  });
  F.on('nav-stop', function () { S.nav.guiding = false; S.nav.progress = 0; S.nav.speed = 0; F.refresh(); });
  F.on('nav-zoom', function (a) { S.nav.zoom = U.clamp(S.nav.zoom * (a === '1' ? 1.25 : 0.8), 0.5, 3); F.apps.navDraw(); });
  F.on('nav-heading', function () { S.nav.headingUp = !S.nav.headingUp; F.refresh(); });
  F.on('nav-recenter', function () { S.nav.zoom = 1; F.apps.navDraw(); });
  F.on('nav-clear', function () { S.nav.query = ''; F.refresh(); });
  F.on('input:navq', function (v) { S.nav.query = v; F.refresh(); });
  F.buildMap = buildMap; F.MAP = MAP;
  buildMap();
  S.nav.route = routeTo(S.nav.dest, S.nav.option);

  // =================================================================== MESSAGES
  F.apps.messages = function () {
    var m = S.messages, id = S.ui.sub === 'thread' ? S.ui.id : null;
    if (id) {
      var ct = byId(D.contacts, id), th = F.threads[id];
      var day = null;
      return h('section', { 'class': 'app app-messages thread' },
        h('header', { 'class': 'app-head' }, btn('', 'back', '', 'icon', 'chevron-left'), F.avatar(ct, 44),
          h('div', { 'class': 'app-titles' }, h('h1', { 'class': 'app-title' }, ct.name), h('div', { 'class': 'app-kicker' }, m.typing === id ? 'typing…' : ct.status)),
          h('div', { 'class': 'app-actions' }, btn('', 'msg-call', id, 'icon', 'phone'), btn('', 'msg-video', id, 'icon', 'video'))),
        h('div', { 'class': 'app-body' },
          h('div', { 'class': 'chat app-scroll' },
            h('div', { 'class': 'chat-day' }, 'Today'),
            th.map(function (msg, i) {
              return h('div', { 'class': 'bubble-row ' + msg.from + (msg.fresh ? ' fresh' : '') },
                msg.from === 'them' ? F.avatar(ct, 30) : null,
                h('div', { 'class': 'bubble ' + msg.from + (msg.voice ? ' voice-note' : '') },
                  msg.voice ? h('div', { 'class': 'wave' }, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(function (k) { return h('i', { style: '--h:' + (20 + ((k * 37) % 60)) + '%' }); })) : null,
                  msg.text ? h('p', null, msg.text) : null,
                  h('span', { 'class': 'bubble-meta' }, msg.t, msg.react ? h('em', { 'class': 'react' }, msg.react) : null)),
                msg.from === 'me' ? h('button', { type: 'button', 'class': 'react-btn', 'data-act': 'msg-react', 'data-arg': id + ':' + i }, icon('face-smile')) : null);
            }),
            m.typing === id ? h('div', { 'class': 'bubble-row them' }, F.avatar(ct, 30), h('div', { 'class': 'bubble them typing' }, h('i'), h('i'), h('i'))) : null),
          h('div', { 'class': 'chat-foot' },
            h('div', { 'class': 'chips quick' }, D.quickReplies.map(function (q) { return h('button', { type: 'button', 'class': 'chip', 'data-act': 'msg-quick', 'data-arg': q }, q); })),
            h('div', { 'class': 'composer' }, btn('', 'msg-emoji', '', 'icon', 'face-smile'), btn('', 'msg-voice', id, 'icon', 'microphone'),
              h('input', { type: 'text', placeholder: 'Message ' + ct.name, 'data-input': 'chat', 'data-chat': '1', autocomplete: 'off' }),
              btn('', 'msg-send', '', 'primary icon', 'paper-plane')))));
    }
    var q = (m.query || '').toLowerCase();
    var list = D.contacts.filter(function (ct) {
      var last = F.threads[ct.id][F.threads[ct.id].length - 1];
      return !q || ct.name.toLowerCase().indexOf(q) >= 0 || last.text.toLowerCase().indexOf(q) >= 0;
    });
    return h('section', { 'class': 'app app-messages' },
      h('header', { 'class': 'app-head' }, h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Messages'), h('h1', { 'class': 'app-title' }, 'Conversations')),
        h('div', { 'class': 'app-actions' }, h('div', { 'class': 'search' }, icon('magnifying-glass'), h('input', { type: 'text', placeholder: 'Search', value: m.query, 'data-input': 'msgq', autocomplete: 'off' })), btn('New', 'msg-new', '', 'primary', 'pen-to-square'))),
      h('div', { 'class': 'app-body' }, h('div', { 'class': 'thread-list app-scroll' }, list.map(function (ct) {
        var th = F.threads[ct.id], last = th[th.length - 1], un = m.unread[ct.id] || 0;
        return h('button', { type: 'button', 'class': 'thread-item' + (un ? ' unread' : ''), 'data-act': 'msg-open', 'data-arg': ct.id }, F.avatar(ct, 52),
          h('span', { 'class': 'thread-body' }, h('span', { 'class': 'thread-top' }, h('strong', null, ct.name), h('em', null, last.t)), h('span', { 'class': 'thread-snippet' }, (last.from === 'me' ? 'You: ' : '') + (last.voice ? 'Voice message' : last.text))),
          un ? h('i', { 'class': 'badge' }, un) : null);
      }))));
  };
  F.on('msg-open', function (id) { S.messages.unread[id] = 0; S.ui.app = 'messages'; S.ui.sub = 'thread'; S.ui.id = id; F.renderScreen(true); F.renderDock(); });
  F.on('msg-new', function () {
    F.sheet({ title: 'New message', icon: 'pen-to-square', body: h('div', { 'class': 'contact-pick' }, D.contacts.map(function (ct) { return h('button', { type: 'button', 'class': 'profile-item', 'data-act': 'msg-open', 'data-arg': ct.id }, F.avatar(ct, 40), h('span', null, h('strong', null, ct.name), h('em', null, ct.status))); })) });
  });
  F.on('msg-send', function (a, el, ev) {
    var id = S.ui.id, inp = document.querySelector('[data-input="chat"]');
    if (!inp || !inp.value.trim()) return;
    F.sendMessage(id, inp.value.trim());
  });
  F.sendMessage = function (id, text, voice) {
    var now = new Date();
    F.threads[id].push({ from: 'me', text: text, voice: !!voice, t: U.fmtTime(now), fresh: true });
    S.messages.draft[id] = '';
    F.refresh();
    var sc = document.querySelector('.chat'); if (sc) sc.scrollTop = sc.scrollHeight;
    setTimeout(function () { S.messages.typing = id; if (S.ui.app === 'messages') F.refresh(); }, 900);
    setTimeout(function () {
      S.messages.typing = null;
      var rs = D.replies[id] || D.replies.mia;
      F.threads[id].push({ from: 'them', text: rs[Math.floor(Math.random() * rs.length)], t: U.fmtTime(new Date()), fresh: true });
      if (S.ui.app !== 'messages' || S.ui.id !== id) { S.messages.unread[id] = (S.messages.unread[id] || 0) + 1; F.toast(byId(D.contacts, id).name + ': ' + F.threads[id][F.threads[id].length - 1].text, 'comment-dots'); }
      F.refresh();
      var sc2 = document.querySelector('.chat'); if (sc2) sc2.scrollTop = sc2.scrollHeight;
    }, 2600);
  };
  F.on('msg-quick', function (t) { if (S.ui.id) F.sendMessage(S.ui.id, t); });
  F.on('msg-voice', function (id) { F.sendMessage(id, '', true); F.toast('Voice message sent', 'microphone'); });
  F.on('msg-react', function (a) {
    var p = a.split(':'), id = p[0], i = +p[1], msg = F.threads[id][i];
    if (!msg) return;
    var set = ['♥', '👍', '😂', '🔥'];
    msg.react = set[(set.indexOf(msg.react) + 1) % set.length];
    F.refresh();
  });
  F.on('msg-emoji', function () { var inp = document.querySelector('[data-input="chat"]'); if (inp) { inp.value += ' 😊'; inp.focus(); } });
  F.on('msg-call', function (id) { F.toast('Calling ' + byId(D.contacts, id).name + '…', 'phone'); });
  F.on('msg-video', function (id) { F.toast('Video call with ' + byId(D.contacts, id).name + '…', 'video'); });
  F.on('input:msgq', function (v) { S.messages.query = v; F.refresh(); });

  // =================================================================== FEED
  F.apps.feed = function () {
    var f = S.feed, sub = S.ui.sub, issue = byId(D.issues, f.issue);
    if (sub === 'article') {
      var a = byId(D.articles, S.ui.id) || D.articles[0], nxt = D.articles[(D.articles.indexOf(a) + 1) % D.articles.length], bm = f.bookmarks.indexOf(a.id) >= 0;
      var head = h('header', { 'class': 'app-head' }, btn('', 'back', '', 'icon', 'chevron-left'),
        h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, a.cat + ' · ' + a.read + ' read'), h('h1', { 'class': 'app-title' }, a.title)),
        h('div', { 'class': 'app-actions' }, btn('', 'feed-font', '', 'icon', 'text-height'), btn('', 'feed-bookmark', a.id, 'icon' + (bm ? ' on' : ''), 'bookmark'), btn('', 'feed-share', a.id, 'icon', 'share-nodes')));
      var nextBtn = h('button', { type: 'button', 'data-act': 'feed-open', 'data-arg': nxt.id, style: '--img:' + img(nxt.img) }, h('strong', null, nxt.title), h('em', null, nxt.cat + ' · ' + nxt.read));
      var body = h('article', { 'class': 'mag-reader app-scroll', style: '--hue:' + a.hue + ';--fs:' + f.fontSize },
        h('figure', { 'class': 'mag-hero', style: '--img:' + img(a.img) }),
        h('div', { 'class': 'mag-byline' }, h('span', null, 'By ' + a.author), h('span', null, issue.date)),
        h('p', { 'class': 'mag-dek' }, a.dek),
        a.body.map(function (p, i) { return i === 0 ? h('p', { 'class': 'mag-drop' }, p) : h('p', null, p); }),
        h('blockquote', { 'class': 'mag-quote' }, a.quote),
        h('div', { 'class': 'mag-next' }, h('span', null, 'Next'), nextBtn));
      return h('section', { 'class': 'app app-feed reader' }, head, h('div', { 'class': 'app-body' }, body));
    }
    if (sub === 'refs') {
      return h('section', { 'class': 'app app-feed refs' },
        h('header', { 'class': 'app-head' }, btn('', 'back', '', 'icon', 'chevron-left'), h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Design research'), h('h1', { 'class': 'app-title' }, 'Reference boards'))),
        h('div', { 'class': 'app-body' }, h('div', { 'class': 'ref-grid app-scroll' },
          h('p', { 'class': 'ref-intro' }, 'The thirteen boards that shaped this interface. Open any board to see what was taken from it.'),
          D.refs.map(function (r, i) {
            return h('button', { type: 'button', 'class': 'ref-card', 'data-act': 'feed-ref', 'data-arg': i, style: '--img:' + img('assets/reference/' + r[0]) },
              h('span', { 'class': 'ref-no' }, U.pad(i + 1)), h('span', { 'class': 'ref-cap' }, h('strong', null, r[1]), h('em', null, r[2])));
          }))));
    }
    var cats = ['All', 'Wheels', 'Design', 'Travel', 'Architecture', 'Culture'];
    var list = D.articles.filter(function (a) { return f.cat === 'All' || a.cat === f.cat; });
    var hero = list[0], rest = list.slice(1);
    var head = h('header', { 'class': 'app-head' },
      h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Feed · ' + issue.date), h('h1', { 'class': 'app-title' }, issue.title)),
      h('div', { 'class': 'app-actions' }, btn('Reference boards', 'feed-refs', '', 'ghost', 'images')));
    var issues = h('div', { 'class': 'mag-issues' }, D.issues.map(function (is) {
      return h('button', { type: 'button', 'class': 'mag-issue' + (is.id === f.issue ? ' on' : ''), 'data-act': 'feed-issue', 'data-arg': is.id, style: '--img:' + img(is.cover) + ';--c:' + is.accent },
        h('span', null, 'No. ' + is.no), h('strong', null, is.title), h('em', null, is.date));
    }));
    var chips = h('div', { 'class': 'chips' }, cats.map(function (ct) { return h('button', { type: 'button', 'class': 'chip' + (f.cat === ct ? ' on' : ''), 'data-act': 'feed-cat', 'data-arg': ct }, ct); }));
    var lead = hero ? h('button', { type: 'button', 'class': 'mag-lead', 'data-act': 'feed-open', 'data-arg': hero.id, style: '--img:' + img(hero.img) + ';--hue:' + hero.hue },
      h('span', { 'class': 'mag-tag' }, hero.cat), h('h2', null, hero.title), h('p', null, hero.dek), h('em', null, hero.author + ' · ' + hero.read + ' read')) : null;
    var grid = h('div', { 'class': 'mag-grid' }, rest.map(function (a) {
      return h('button', { type: 'button', 'class': 'mag-card', 'data-act': 'feed-open', 'data-arg': a.id, style: '--img:' + img(a.img) + ';--hue:' + a.hue },
        h('span', { 'class': 'mag-tag' }, a.cat), h('h3', null, a.title), h('p', null, a.dek), h('em', null, a.read));
    }));
    return h('section', { 'class': 'app app-feed' }, head, h('div', { 'class': 'app-body' }, h('div', { 'class': 'mag app-scroll' }, issues, chips, lead, grid)));
  };
  F.on('feed-open', function (id) { S.ui.app = 'feed'; S.ui.sub = 'article'; S.ui.id = id; F.renderScreen(true); F.renderDock(); });
  F.on('feed-refs', function () { S.ui.sub = 'refs'; S.ui.id = null; F.renderScreen(true); });
  F.on('feed-issue', function (id) { S.feed.issue = id; F.refresh(); });
  F.on('feed-cat', function (c) { S.feed.cat = c; F.refresh(); });
  F.on('feed-font', function () { S.feed.fontSize = S.feed.fontSize >= 1.3 ? 0.9 : S.feed.fontSize + 0.2; F.refresh(); });
  F.on('feed-bookmark', function (id) {
    var b = S.feed.bookmarks, i = b.indexOf(id);
    if (i >= 0) b.splice(i, 1); else { b.push(id); F.toast('Saved to reading list', 'bookmark'); }
    F.refresh();
  });
  F.on('feed-share', function (id) { F.toast('Link copied to clipboard', 'share-nodes'); });
  F.on('feed-ref', function (i) {
    var r = D.refs[+i];
    F.sheet({ title: r[1], icon: 'image', cls: 'ref-sheet', body: h('div', { 'class': 'ref-view' }, h('img', { src: 'assets/reference/' + r[0], alt: r[1] }), h('p', null, r[2]), h('p', { 'class': 'hint' }, 'Board ' + U.pad(+i + 1) + ' of ' + D.refs.length)) });
  });

  // =================================================================== PLAY STORE
  function appButton(a) {
    var st = S.store;
    if (st.installing[a.id] != null) return h('span', { 'class': 'mini-bar' }, h('i', { style: 'width:' + Math.round(st.installing[a.id] * 100) + '%' }));
    if (st.installed[a.id]) return btn(st.updates[a.id] ? 'Update' : 'Open', st.updates[a.id] ? 'store-update' : 'store-open', a.id, 'sm' + (st.updates[a.id] ? ' primary' : ' ghost'));
    return btn('Install', 'store-install', a.id, 'sm primary');
  }
  F.apps.store = function () {
    var st = S.store, q = (st.query || '').toLowerCase();
    var cats = ['All', 'Mobility', 'Media', 'Productivity', 'Games', 'Weather', 'Social', 'Reading', 'Personalise', 'Finance', 'Health', 'Family'];
    var list = D.apps.filter(function (a) { return (st.cat === 'All' || a.cat === st.cat) && (!q || a.name.toLowerCase().indexOf(q) >= 0 || a.desc.toLowerCase().indexOf(q) >= 0); });
    var feat = byId(D.apps, 'themes'), upd = D.apps.filter(function (a) { return st.updates[a.id]; });
    return h('section', { 'class': 'app app-store' },
      h('header', { 'class': 'app-head' }, h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Play Store'), h('h1', { 'class': 'app-title' }, 'Discover')),
        h('div', { 'class': 'app-actions' }, h('div', { 'class': 'search' }, icon('magnifying-glass'), h('input', { type: 'text', placeholder: 'Search apps', value: st.query, 'data-input': 'storeq', autocomplete: 'off' })))),
      h('div', { 'class': 'app-body' }, h('div', { 'class': 'store app-scroll' },
        h('div', { 'class': 'chips' }, cats.map(function (ct) { return h('button', { type: 'button', 'class': 'chip' + (st.cat === ct ? ' on' : ''), 'data-act': 'store-cat', 'data-arg': ct }, ct); })),
        !q && st.cat === 'All' ? h('div', { 'class': 'store-hero', style: '--a:' + feat.grad[0] + ';--b:' + feat.grad[1] },
          h('div', { 'class': 'store-hero-t' }, h('span', { 'class': 'w-kicker' }, 'App of the day'), h('h2', null, feat.name), h('p', null, feat.desc), h('div', { 'class': 'row btn-row' }, appButton(feat), btn('Details', 'store-app', feat.id, 'ghost'))),
          h('div', { 'class': 'store-hero-art' }, F.appIcon(feat, 120))) : null,
        upd.length ? h('div', { 'class': 'store-sec' }, h('h3', null, 'Updates available'), h('div', { 'class': 'store-list' }, upd.map(function (a) {
          return h('div', { 'class': 'store-row' }, F.appIcon(a, 52), h('span', { 'class': 'store-meta' }, h('strong', null, a.name), h('em', null, 'Update ' + st.updates[a.id] + ' · ' + a.size)), appButton(a));
        }))) : null,
        h('div', { 'class': 'store-sec' }, h('h3', null, st.cat === 'All' && !q ? 'Recommended' : 'Results'), h('div', { 'class': 'store-grid' }, list.map(function (a) {
          return h('div', { 'class': 'store-tile' }, h('button', { type: 'button', 'class': 'store-tile-main', 'data-act': 'store-app', 'data-arg': a.id }, F.appIcon(a, 60),
            h('span', { 'class': 'store-meta' }, h('strong', null, a.name), h('em', null, a.cat), h('span', { 'class': 'stars' }, icon('star'), a.rating.toFixed(1)))), appButton(a));
        }))))));
  };
  F.on('store-cat', function (c) { S.store.cat = c; F.refresh(); });
  F.on('input:storeq', function (v) { S.store.query = v; F.refresh(); });
  F.on('store-install', function (id) { S.store.installing[id] = 0.02; F.toast('Downloading ' + byId(D.apps, id).name, 'download'); F.refresh(); });
  F.on('store-update', function (id) { S.store.installing[id] = 0.02; F.refresh(); });
  F.on('store-open', function (id) {
    var a = byId(D.apps, id);
    if (a.core) { F.go(a.core); return; }
    F.sheet({ title: a.name, icon: a.icon, body: h('div', { 'class': 'app-preview' }, F.appIcon(a, 96), h('p', null, a.desc), h('p', { 'class': 'hint' }, 'This build ships a preview of ' + a.name + '. The full app installs from the store.')) });
  });
  F.on('store-uninstall', function (id) { delete S.store.installed[id]; F.toast(byId(D.apps, id).name + ' uninstalled', 'trash'); F.closeSheet(); F.refresh(); });
  F.on('store-app', function (id) {
    var a = byId(D.apps, id), inst = S.store.installed[a.id];
    F.sheet({
      title: a.name, icon: a.icon, cls: 'app-sheet',
      body: h('div', { 'class': 'app-detail' },
        h('div', { 'class': 'app-detail-top' }, F.appIcon(a, 84), h('div', null, h('strong', null, a.name), h('em', null, 'Frontier Labs · ' + a.cat), h('div', { 'class': 'app-facts' }, h('span', null, icon('star'), a.rating.toFixed(1)), h('span', null, icon('download'), a.size), h('span', null, icon('shield-halved'), 'Verified')))),
        h('div', { 'class': 'app-shots' }, [0, 1, 2].map(function (k) { return h('div', { 'class': 'app-shot', style: '--a:' + a.grad[k % 2] + ';--b:' + a.grad[(k + 1) % 2] + ';--k:' + k }, icon(a.icon)); })),
        h('p', null, a.desc),
        h('h4', null, 'What you get'), h('ul', null, h('li', null, 'Designed for the driving cabin, with large targets and night mode.'), h('li', null, 'Works offline and resumes where you left off.'), h('li', null, 'Updates automatically when parked.'))),
      actions: h('div', { 'class': 'row btn-row' }, S.store.installing[a.id] != null ? h('span', { 'class': 'mini-bar' }, h('i', { style: 'width:' + Math.round(S.store.installing[a.id] * 100) + '%' })) : inst ? btn('Open', 'store-open', a.id, 'primary', 'arrow-up-right') : btn('Install', 'store-install', a.id, 'primary', 'download'), inst && !a.core ? btn('Uninstall', 'store-uninstall', a.id, 'ghost', 'trash') : null)
    });
  });

  // =================================================================== GAME CENTRE
  F.apps.games = function () {
    var g = S.games, active = g.active, tab = S.ui.sub || 'library';
    if (active) {
      var gm = byId(D.games, active);
      return h('section', { 'class': 'app app-games playing' },
        h('header', { 'class': 'app-head' }, btn('', 'game-exit', '', 'icon', 'xmark'), h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, gm.genre), h('h1', { 'class': 'app-title' }, gm.name)),
          h('div', { 'class': 'app-actions' }, h('div', { 'class': 'game-score' }, h('small', null, 'Score'), h('strong', { id: 'g-score' }, '0')), h('div', { 'class': 'game-score' }, h('small', null, 'Best'), h('strong', { id: 'g-best' }, g.best[active])))),
        h('div', { 'class': 'app-body' }, h('div', { 'class': 'game-stage' }, h('div', { id: 'game-host', 'class': 'game-host' }))));
    }
    var p = profile();
    var body;
    if (tab === 'leaders') {
      var lg = S.ui.id || 'apex';
      body = h('div', { 'class': 'lb' },
        h('div', { 'class': 'chips' }, D.games.map(function (x) { return h('button', { type: 'button', 'class': 'chip' + (x.id === lg ? ' on' : ''), 'data-act': 'game-lb', 'data-arg': x.id }, x.name); })),
        h('div', { 'class': 'lb-list' }, (function () {
          var rows = D.leaders[lg].map(function (r) { return { n: r[0], s: r[0] === p.name ? Math.max(r[1], g.best[lg]) : r[1], me: r[0] === p.name }; });
          if (!rows.some(function (r) { return r.me; })) rows.push({ n: p.name, s: g.best[lg], me: true });
          rows.sort(function (a, b) { return b.s - a.s; });
          return rows.map(function (r, i) { return h('div', { 'class': 'lb-row' + (r.me ? ' me' : '') }, h('span', { 'class': 'lb-rank' }, i + 1), h('span', { 'class': 'lb-name' }, r.n), h('span', { 'class': 'lb-score' }, r.s.toLocaleString())); });
        })()));
    } else if (tab === 'awards') {
      body = h('div', { 'class': 'ach-list' }, D.achievements.map(function (a) {
        var done = a.done || g.scores[a.id];
        return h('div', { 'class': 'ach' + (done ? ' done' : '') }, h('span', { 'class': 'ach-ico' }, icon(a.icon)), h('span', null, h('strong', null, a.name), h('em', null, a.desc)), h('span', { 'class': 'ach-xp' }, done ? icon('check') : '+120 XP'));
      }));
    } else {
      body = h('div', { 'class': 'game-grid' }, D.games.map(function (x) {
        return h('div', { 'class': 'game-tile', style: '--a:' + x.grad[0] + ';--b:' + x.grad[1] },
          h('div', { 'class': 'game-art' }, icon(x.icon)), h('div', { 'class': 'game-meta' }, h('strong', null, x.name), h('em', null, x.genre + ' · ' + x.players + ' players'), h('p', null, x.desc)),
          h('div', { 'class': 'game-foot' }, h('span', null, 'Best ' + g.best[x.id].toLocaleString()), btn('Play', 'game-open', x.id, 'primary', 'play')));
      }));
    }
    return h('section', { 'class': 'app app-games' },
      h('header', { 'class': 'app-head' }, h('div', { 'class': 'app-titles' }, h('div', { 'class': 'app-kicker' }, 'Game Centre'), h('h1', { 'class': 'app-title' }, 'Play')),
        h('nav', { 'class': 'app-tabs' }, [['library', 'Library', 'gamepad'], ['leaders', 'Leaderboards', 'ranking-star'], ['awards', 'Achievements', 'medal']].map(function (t) {
          return h('button', { type: 'button', 'class': 'tab' + (tab === t[0] ? ' on' : ''), 'data-act': 'game-tab', 'data-arg': t[0] }, icon(t[2]), h('span', null, t[1]));
        }))),
      h('div', { 'class': 'app-body' }, h('div', { 'class': 'games app-scroll' },
        h('div', { 'class': 'gamer' }, F.avatar(p, 56), h('div', { 'class': 'gamer-t' }, h('strong', null, p.name), h('span', null, 'Level ' + g.level + ' · ' + g.xp.toLocaleString() + ' XP')), h('div', { 'class': 'gamer-bar' }, h('i', { style: 'width:' + ((g.xp % 500) / 5) + '%' }))),
        body)));
  };
  F.on('game-tab', function (t) { S.ui.sub = t; S.ui.id = null; F.renderScreen(true); });
  F.on('game-lb', function (id) { S.ui.id = id; F.refresh(); });
  F.on('game-open', function (id) { S.games.active = id; S.ui.app = 'games'; S.ui.sub = 'library'; F.renderScreen(true); });
  F.on('game-exit', function () { if (F.games) F.games.stop(); S.games.active = null; F.renderScreen(true); });
  F.finishGame = function (id, score) {
    var g = S.games;
    if (score > (g.best[id] || 0)) { g.best[id] = score; g.xp += 120; F.toast('New best: ' + score.toLocaleString(), 'trophy', 'good'); if (F.fx) F.fx.confetti(); }
    if (id === 'apex' && score > 3000) g.scores.near = true;
    if (id === 'gridlock' && score > 10000) g.scores.win = true;
    if (id === 'orbit' && score > 1500) g.scores.orb = true;
  };
})(window.FOS = window.FOS || {});
