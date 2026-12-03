/* Frontier Egoist - the car page. A showroom around the Egoist asset: finish, motion and specification,
 * built on the same core (data, UI kernel, effects, vehicle stage) as the OS designs. */
(function (F) {
  'use strict';
  var S = F.state, D = F.data, U = F.util, h = F.h, c = F.c, btn = F.btn, icon = F.icon;
  F.apps = F.apps || {};   /* this page does not load os/core/apps.js */
  var VIEWS = [['hero', 'Front'], ['side', 'Side'], ['rear', 'Rear'], ['quarter', 'Quarter'], ['top', 'Top'], ['wheel', 'Wheel'], ['cabin', 'Cabin']];
  var MODES = [{ id: 'studio', name: 'Studio', icon: 'camera' }, { id: 'xray', name: 'X-ray', icon: 'x-ray' }, { id: 'airflow', name: 'Airflow', icon: 'wind' }, { id: 'exploded', name: 'Exploded', icon: 'cubes' }];
  var TABS = [['design', 'Design', 'palette'], ['motion', 'Motion', 'gauge-high'], ['specs', 'Specification', 'ruler-combined']];

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function num(v, d) { return Number(v).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function asset() { return (F.viewer && F.viewer.data) || null; }
  function meta() { var d = asset(); return (d && d.meta) || (window.FRONTIER_VEHICLES && window.FRONTIER_VEHICLES.egoist && window.FRONTIER_VEHICLES.egoist.meta) || {}; }
  function dims() {
    var m = meta(), w = m.wheels || [], d = asset(), size = m.size || [0, 0, 0];
    var fr = w.filter(function (x) { return x.axle === 'front'; }), re = w.filter(function (x) { return x.axle === 'rear'; });
    return {
      length: size[0], width: size[1], height: size[2],
      wheelbase: fr.length && re.length ? Math.abs(fr[0].x - re[0].x) : 0,
      trackF: fr.length > 1 ? Math.abs(fr[0].y - fr[1].y) : 0, trackR: re.length > 1 ? Math.abs(re[0].y - re[1].y) : 0,
      diaF: fr.length ? fr[0].radius * 2 : 0, diaR: re.length ? re[0].radius * 2 : 0,
      tris: d ? d.tc : 0, verts: d ? d.vc : 0, lines: d ? d.lc : 0, parts: m.parts || 0, source: m.source || ''
    };
  }

  function specRow(label, value, unit) {
    return h('div', { 'class': 'spec-row' }, h('span', null, label), h('strong', null, value, unit ? h('small', null, unit) : null));
  }
  function paintName() {
    var v = String(S.vehicle.paint || '').toLowerCase();
    for (var i = 0; i < D.paints.length; i++) if (D.paints[i].hex.toLowerCase() === v) return D.paints[i].name;
    return 'Custom ' + v.toUpperCase();
  }

  F.apps.egoist = function () {
    var v = S.vehicle, sub = S.ui.sub || 'design', g = dims(), body;
    if (sub === 'motion') {
      body = h('div', { 'class': 'eg-body' },
        c.card('', 'Lights', h('div', { 'class': 'rows' },
          c.seg('vehicle.lights', [{ id: 0, name: 'Off' }, { id: 1, name: 'Position' }, { id: 2, name: 'Low' }, { id: 3, name: 'High' }]),
          h('div', { 'class': 'row btn-row' }, btn('Hazard lights', 'veh-hazard', '', 'toggle-btn' + (v.hazard ? ' on' : ''), 'triangle-exclamation'), btn('Turntable', 'toggle', 'vehicle.autoRotate', 'toggle-btn' + (v.autoRotate ? ' on' : ''), 'rotate')))),
        c.card('', 'Chassis', h('div', { 'class': 'rows' },
          c.slider('Steering angle', 'vehicle.steer', -30, 30, 1, 'deg', 'steering-wheel'),
          c.slider('Ride height', 'vehicle.ride', -1, 1, 0.1, 'ride', 'arrows-up-down'),
          c.slider('Road speed', 'vehicle.drive', 0, 120, 1, 'kmh', 'gauge-high'))),
        c.card('', 'Stage', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row btn-row' }, btn('Scan vehicle', 'veh-scan', '', 'primary', 'barcode'), btn('Pulse floor', 'veh-pulse', '', 'ghost', 'circle-radiation')),
          h('p', { 'class': 'hint' }, 'Drag the car to orbit, scroll or pinch to zoom. Road speed spins the wheels and scrolls the floor.'))));
    } else if (sub === 'specs') {
      body = h('div', { 'class': 'eg-body' },
        c.card('', 'Dimensions', h('div', { 'class': 'specs' },
          specRow('Length', num(g.length, 2), 'm'), specRow('Width', num(g.width, 2), 'm'), specRow('Height', num(g.height, 2), 'm'),
          specRow('Wheelbase', num(g.wheelbase, 2), 'm'), specRow('Track front', num(g.trackF, 2), 'm'), specRow('Track rear', num(g.trackR, 2), 'm'),
          specRow('Wheel diameter front', num(g.diaF, 2), 'm'), specRow('Wheel diameter rear', num(g.diaR, 2), 'm'))),
        c.card('', 'Model', h('div', { 'class': 'eg-sub' },
          h('div', { 'class': 'specs' },
            specRow('Triangles', num(g.tris, 0)), specRow('Vertices', num(g.verts, 0)), specRow('Feature lines', num(g.lines, 0)), specRow('Parts', num(g.parts, 0))),
          h('p', { 'class': 'hint mono' }, g.source))),
        h('p', { 'class': 'hint' }, 'Every figure is measured from the vehicle asset itself. Nothing here is a performance claim.'));
    } else {
      body = h('div', { 'class': 'eg-body' },
        c.card('', 'Paint', h('div', { 'class': 'rows' },
          h('div', { 'class': 'row' }, h('span', { 'class': 'row-label' }, 'Colour'), h('span', { 'class': 'row-value' }, paintName()), h('input', { type: 'color', 'class': 'color-input', value: v.paint, 'data-input': 'paint', title: 'Custom colour' })),
          c.swatches('vehicle.paint', D.paints, 'veh-paint'))),
        c.card('', 'Accent', c.swatches('vehicle.accent', D.accents, 'veh-paint')),
        c.card('', 'Wheels', c.swatches('vehicle.rim', D.rims, 'veh-paint')),
        h('div', { 'class': 'row btn-row' }, btn('Reset to factory', 'veh-reset', '', 'ghost', 'rotate-left'), btn('Save configuration', 'eg-save', '', 'primary', 'bookmark')));
    }
    var views = h('div', { 'class': 'chips' }, VIEWS.map(function (vw) {
      return h('button', { type: 'button', 'class': 'chip' + (v.view === vw[0] ? ' on' : ''), 'data-act': 'veh-view', 'data-arg': vw[0] }, vw[1]);
    }));
    var modes = c.seg('vehicle.twin', MODES);
    return h('section', { 'class': 'app app-egoist' },
      h('header', { 'class': 'eg-top' },
        h('div', { 'class': 'eg-brand' }, h('span', { 'class': 'eg-mark' }, 'Frontier'), h('span', { 'class': 'eg-name' }, 'Egoist'), h('span', { 'class': 'pill' }, 'Concept study')),
        h('div', { 'class': 'eg-top-right' }, h('span', { 'class': 'eg-clock' }, U.fmtTime(new Date())), btn('Save configuration', 'eg-save', '', 'primary sm', 'bookmark'))),
      h('div', { 'class': 'stage-slot' }),
      h('div', { 'class': 'eg-hero' },
        h('div', { 'class': 'eg-title' }, h('div', { 'class': 'app-kicker' }, 'Studio'), h('h1', null, 'Egoist'), h('p', null, 'Change the finish, look through the body with x-ray, follow the airflow or take it apart.')),
        h('div', { 'class': 'eg-stats' },
          c.stat('Length', num(g.length, 2), 'm'), c.stat('Width', num(g.width, 2), 'm'), c.stat('Height', num(g.height, 2), 'm'),
          c.stat('Wheelbase', num(g.wheelbase, 2), 'm'), c.stat('Triangles', num(g.tris, 0)))),
      h('footer', { 'class': 'eg-bar' }, views, modes),
      h('aside', { 'class': 'eg-panel' },
        h('nav', { 'class': 'app-tabs' }, TABS.map(function (t) {
          return h('button', { type: 'button', 'class': 'tab' + (sub === t[0] ? ' on' : ''), 'data-act': 'eg-tab', 'data-arg': t[0] }, icon(t[2]), h('span', null, t[1]));
        })),
        h('div', { 'class': 'eg-scroll app-scroll' }, body)));
  };

  F.on('eg-tab', function (t) { S.ui.sub = t; F.renderScreen(true); });
  F.on('eg-save', function () { F.toast('Configuration saved to your profile', 'bookmark', 'good'); if (F.fx) F.fx.confetti(); });
  F.on('veh-paint', function (a) {
    var p = a.split(':'), before = U.get(S, p[0]);
    F.set(p[0], p[1]);
    if (p[0] === 'vehicle.paint' && before !== p[1]) F.toast('Paint: ' + ((byId(D.paints, p[1]) || { name: 'Custom' }).name), 'palette');
    F.syncVehicle();
  });
  F.on('input:paint', function (val) { S.vehicle.paint = val; F.syncVehicle(); });
  F.on('veh-reset', function () {
    var v = S.vehicle, d = meta().defaults || {};
    v.paint = d.paint || '#b3121d'; v.accent = d.accent || '#e8b923'; v.caliper = d.caliper || '#1c4dff'; v.rim = d.rim || '#c3c8d0';
    F.syncVehicle(); F.refresh(); F.toast('Factory colours restored', 'rotate-left');
  });
  F.on('veh-view', function (a) { S.vehicle.view = a; if (F.viewer) F.viewer.setView(a); F.refresh(); });
  F.on('veh-hazard', function () { S.vehicle.hazard = !S.vehicle.hazard; F.refresh(); F.syncVehicle(); });
  F.on('veh-scan', function () {
    if (!F.viewer || F._scan) return;
    var t = 0; S.vehicle.scan = 0; F.toast('Scanning vehicle', 'barcode');
    F._scan = setInterval(function () { t += 0.02; S.vehicle.scan = t >= 1 ? -1 : t; if (t >= 1) { clearInterval(F._scan); F._scan = null; S.vehicle.scan = -1; } F.syncVehicle(); }, 40);
  });
  F.on('veh-pulse', function () { if (F.viewer) F.viewer.pulse(); });
  F.on('toggle', function (path) { F.set(path, !U.get(S, path)); if (path.indexOf('vehicle.') === 0) F.syncVehicle(); });
  F.on('seg', function (arg) {
    var p = arg.split(':'), path = p[0], raw = p[1], val = /^-?\d+(\.\d+)?$/.test(raw) ? +raw : raw;
    F.set(path, val);
    if (path.indexOf('vehicle.') === 0) F.syncVehicle();
  });
  F.apps.after = function () { };
})(window.FOS = window.FOS || {});
