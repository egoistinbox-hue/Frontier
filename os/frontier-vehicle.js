/* Frontier vehicle stage.
 * Decodes the FRV1 vehicle assets (assets/vehicles/*.js) and renders them with three.js:
 * studio floor with reflection, clear-coat paint, glass, emissive lamps, x-ray / exploded / airflow modes,
 * ambient motes and an OTA scan sweep.  No network access, works from file://.
 */
(function (global) {
  'use strict';
  var T = global.THREE;
  var GROUPS = ['paint', 'glass', 'rubber', 'rim', 'trim', 'interior', 'light_front', 'light_rear', 'accent', 'chrome',
    'plastic', 'brake', 'canopy', 'caliper'];
  var MAX_PARTS = 64;
  var VIEWS = {
    hero: { dir: [0.62, 0.22, 0.75], zoom: 1.0, target: [0, 0.5, 0] },
    side: { dir: [1, 0.12, 0.0], zoom: 1.0, target: [0, 0.55, 0] },
    rear: { dir: [-0.62, 0.25, -0.75], zoom: 1.0, target: [0, 0.5, 0] },
    front: { dir: [0.0, 0.14, 1], zoom: 0.95, target: [0, 0.55, 0] },
    top: { dir: [0.0, 1, 0.02], zoom: 0.95, target: [0, 0.3, 0] },
    quarter: { dir: [-0.8, 0.16, 0.58], zoom: 1.0, target: [0, 0.5, 0] },
    wheel: { dir: [0.85, 0.1, 0.5], zoom: 0.42, target: [0.75, 0.36, 0.62] },
    cabin: { dir: [0.5, 0.5, 0.7], zoom: 0.6, target: [0, 0.9, 0.1] }
  };

  function b64(s) {
    var bin = atob(s), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  function decodeVehicle(key) {
    var src = global.FRONTIER_VEHICLES && global.FRONTIER_VEHICLES[key];
    if (!src) throw new Error('vehicle asset missing: ' + key);
    var raw = T.unzlibSync(b64(src.data));
    var dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'FRV1') {
      throw new Error('bad vehicle asset: ' + key);
    }
    var flags = dv.getUint16(6, true), vc = dv.getUint32(8, true), tc = dv.getUint32(12, true), lc = dv.getUint32(16, true);
    var lo = [dv.getFloat32(20, true), dv.getFloat32(24, true), dv.getFloat32(28, true)];
    var hi = [dv.getFloat32(32, true), dv.getFloat32(36, true), dv.getFloat32(40, true)];
    var off = 48;
    function take(len) { var o = off; off = (off + len + 3) & ~3; return o; }
    var small = flags & 1;
    var posOff = take(vc * 6), nrmOff = take(vc * 4), idxOff = take(tc * 3 * (small ? 2 : 4)), triOff = take(tc * 2);
    var lineOff = lc ? take(lc * 12) : 0;
    var pos = new Float32Array(vc * 3), nrm = new Float32Array(vc * 3), span = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    for (var i = 0; i < vc; i++) {
      for (var k = 0; k < 3; k++) {
        pos[i * 3 + k] = lo[k] + dv.getUint16(posOff + i * 6 + k * 2, true) / 65535 * span[k];
        nrm[i * 3 + k] = dv.getInt8(nrmOff + i * 4 + k) / 127;
      }
    }
    var index = new Uint32Array(tc * 3);
    for (var j = 0; j < tc * 3; j++) {
      index[j] = small ? dv.getUint16(idxOff + j * 2, true) : dv.getUint32(idxOff + j * 4, true);
    }
    var tri = new Uint8Array(raw.buffer, raw.byteOffset + triOff, tc * 2);
    var lines = new Float32Array(lc * 6);
    for (var l = 0; l < lc * 6; l++) {
      var ax = l % 3;
      lines[l] = lo[ax] + dv.getUint16(lineOff + l * 2, true) / 65535 * span[ax];
    }
    return { key: key, meta: src.meta, vc: vc, tc: tc, lc: lc, lo: lo, hi: hi, pos: pos, nrm: nrm, index: index, tri: tri, lines: lines };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(cur, target, rate, dt) { return lerp(cur, target, 1 - Math.exp(-rate * dt)); }

  function softTexture(size, stops) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    var t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  var FLOOR_SHADER = {
    name: 'FrontierFloor',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uNear: { value: null }, uFar: { value: null }, uGrid: { value: null }, uStrength: { value: 0.55 },
      uScroll: { value: 0 }, uPulse: { value: 0 }, uPulseColor: { value: null }
    },
    vertexShader: [
      'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vPos;',
      'void main(){ vUv = textureMatrix * vec4(position, 1.0); vPos = (modelMatrix * vec4(position, 1.0)).xyz;',
      'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 color; uniform sampler2D tDiffuse; uniform vec3 uNear; uniform vec3 uFar; uniform vec3 uGrid;',
      'uniform float uStrength; uniform float uScroll; uniform float uPulse; uniform vec3 uPulseColor;',
      'varying vec4 vUv; varying vec3 vPos;',
      'void main(){',
      '  vec2 uv = vUv.xy / vUv.w;',
      '  vec3 refl = texture2D(tDiffuse, uv).rgb;',
      '  float d = length(vPos.xz);',
      '  float fade = 1.0 - smoothstep(2.2, 9.5, d);',
      '  vec3 base = mix(uFar, uNear, fade * fade);',
      '  vec2 gp = vec2(vPos.x, vPos.z + uScroll) * 1.25;',
      '  vec2 g = abs(fract(gp - 0.5) - 0.5) / max(fwidth(gp), vec2(1e-4));',
      '  float line = 1.0 - min(min(g.x, g.y), 1.0);',
      '  vec2 gp2 = vec2(vPos.x, vPos.z + uScroll) * 0.25;',
      '  vec2 g2 = abs(fract(gp2 - 0.5) - 0.5) / max(fwidth(gp2), vec2(1e-4));',
      '  float major = 1.0 - min(min(g2.x, g2.y), 1.0);',
      '  base += uGrid * (line * 0.10 + major * 0.22) * fade;',
      '  float ring = smoothstep(0.35, 0.0, abs(d - uPulse * 9.0)) * (1.0 - uPulse);',
      '  base += uPulseColor * ring * 0.8;',
      '  gl_FragColor = vec4(base + refl * uStrength * fade, 1.0);',
      '}'
    ].join('\n')
  };

  function Viewer(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.key = opts.vehicle || 'saloon';
    this.theme = Object.assign({
      skyTop: '#070b14', skyHorizon: '#18233a', floorNear: '#0b101a', grid: '#3aa0ff', accent: '#3aa0ff', accent2: '#ffffff',
      motes: { a: '#3aa0ff', b: '#ffffff', rise: 0.05, size: 9, opacity: 0.6, count: 520 },
      flow: { a: '#35c8ff', b: '#ffffff' }, xray: '#39d0ff', xrayWheel: '#ff9a3c',
      envIntensity: 0.45, exposure: 0.95, keyLight: 1.0, reflect: 0.5
    }, opts.theme || {});
    this.quality = Object.assign({ pixelRatio: Math.min(global.devicePixelRatio || 1, 2), msaa: 4, reflectSize: 1024, bloom: true }, opts.quality || {});
    this.target = { steer: 0, ride: 0, explode: 0, xray: 0, flow: 0, lights: 0, hazard: 0, scan: -1, drive: 0, paint: null, accent: null, rim: null, view: 'hero', autoRotate: 0 };
    this.cur = { steer: 0, ride: 0, explode: 0, xray: 0, flow: 0, lights: 0, hazard: 0, drive: 0, wheelSpin: 0, scroll: 0 };
    this.safe = null;
    this._last = performance.now();
    this.time = 0;
    this.frameMs = 16;
    this._frames = 0;
    this._slow = 0;
    this.onFrame = null;
    this._init();
  }

  Viewer.prototype._init = function () {
    var self = this, q = this.quality, th = this.theme;
    this.materials = this._materials();
    var renderer = this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(q.pixelRatio);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = th.exposure;
    renderer.outputColorSpace = T.SRGBColorSpace;
    var scene = this.scene = new T.Scene();
    var camera = this.camera = new T.PerspectiveCamera(30, 1.6, 0.1, 300);
    camera.position.set(4.5, 1.6, 5.5);
    var pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.035).texture;
    scene.environmentIntensity = th.envIntensity;
    pmrem.dispose();

    // sky dome
    var sky = new T.Mesh(new T.SphereGeometry(120, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new T.Color(th.skyTop) }, uHor: { value: new T.Color(th.skyHorizon) }, uTime: { value: 0 }, uAccent: { value: new T.Color(th.accent) } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uAccent; uniform float uTime; varying vec3 vDir;',
        'void main(){',
        '  float h = clamp(vDir.y * 1.6 + 0.05, 0.0, 1.0);',
        '  vec3 c = mix(uHor, uTop, pow(h, 0.55));',
        '  float band = exp(-pow((vDir.y - 0.02) * 9.0, 2.0));',
        '  float az = atan(vDir.z, vDir.x);',
        '  c += uAccent * band * (0.10 + 0.08 * sin(az * 3.0 + uTime * 0.25));',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    }));
    sky.renderOrder = -10;
    scene.add(sky);
    this.sky = sky;

    // lights
    var key = new T.DirectionalLight(0xffffff, th.keyLight);
    key.position.set(4, 7, 5);
    scene.add(key);
    var rim = new T.DirectionalLight(new T.Color(th.accent2), 0.8);
    rim.position.set(-5, 3, -6);
    scene.add(rim);
    var fill = new T.HemisphereLight(0xffffff, new T.Color(th.floorNear), 0.22);
    scene.add(fill);

    // floor
    var floor = this.floor = new T.Reflector(new T.CircleGeometry(14, 72), {
      clipBias: 0.003, textureWidth: q.reflectSize, textureHeight: q.reflectSize, color: 0x000000, shader: FLOOR_SHADER
    });
    floor.rotation.x = -Math.PI / 2;
    var fu = floor.material.uniforms;
    fu.uNear.value = new T.Color(th.floorNear);
    fu.uFar.value = new T.Color(th.skyHorizon);
    fu.uGrid.value = new T.Color(th.grid);
    fu.uStrength.value = th.reflect;
    fu.uPulseColor.value = new T.Color(th.accent);
    scene.add(floor);

    // contact shadow
    var shadowTex = softTexture(256, [[0, 'rgba(0,0,0,0.92)'], [0.45, 'rgba(0,0,0,0.7)'], [0.8, 'rgba(0,0,0,0.18)'], [1, 'rgba(0,0,0,0)']]);
    var shadow = this.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.004;
    shadow.renderOrder = 1;
    scene.add(shadow);

    // ambient motes
    this._initMotes();

    // post
    var size = new T.Vector2(2, 2);
    var rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: q.msaa });
    var composer = this.composer = new T.EffectComposer(renderer, rt);
    composer.addPass(new T.RenderPass(scene, camera));
    if (q.bloom) {
      this.bloom = new T.UnrealBloomPass(size, 0.16, 0.32, 3.4);
      composer.addPass(this.bloom);
    }
    composer.addPass(new T.OutputPass());

    // controls
    var controls = this.controls = new T.OrbitControls(camera, this.canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.2;
    controls.maxDistance = 22;
    controls.maxPolarAngle = Math.PI / 2 - 0.025;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.6;
    controls.target.set(0, 0.5, 0);
    controls.addEventListener('start', function () { self._cam = null; });

    this.carRoot = new T.Group();
    scene.add(this.carRoot);
    this._load(this.key);
    this.setView(this.target.view, true);
    this.resize();
    var onResize = function () { self.resize(); };
    global.addEventListener('resize', onResize);
    var loop = function () {
      if (self.paused) { self._raf = 0; return; }
      self._raf = requestAnimationFrame(loop);
      self.frame();
    };
    this._loop = loop;
    this._raf = requestAnimationFrame(loop);
  };
  // Rendering is skipped while the stage is fully covered by an app.
  Viewer.prototype.setPaused = function (p) {
    p = !!p;
    if (p === !!this.paused) return;
    this.paused = p;
    if (p) { cancelAnimationFrame(this._raf); this._raf = 0; }
    else { this._last = performance.now(); this._raf = requestAnimationFrame(this._loop); }
  };

  Viewer.prototype._initMotes = function () {
    var m = this.theme.motes, n = m.count || 500;
    var pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
      seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random(); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random();
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 2, 0), 30);
    var mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uSize: { value: m.size }, uRise: { value: m.rise }, uOpacity: { value: m.opacity },
        uA: { value: new T.Color(m.a) }, uB: { value: new T.Color(m.b) }, uScale: { value: 1 }
      },
      vertexShader: [
        'attribute vec4 aSeed; uniform float uTime; uniform float uSize; uniform float uRise; uniform float uScale; varying float vA; varying float vMix;',
        'void main(){',
        '  vec3 p = position;',
        '  float t = uTime * (0.35 + aSeed.x * 0.5);',
        '  p.y = mod(p.y + t * uRise, 5.0);',
        '  p.x += sin(t * 0.9 + aSeed.y * 6.283) * 0.35;',
        '  p.z += cos(t * 0.7 + aSeed.z * 6.283) * 0.35;',
        '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
        '  gl_PointSize = min(uSize * uScale * (0.35 + aSeed.w) * (6.0 / max(-mv.z, 0.5)), 26.0 * uScale);',
        '  vA = smoothstep(0.0, 0.5, p.y) * (1.0 - smoothstep(3.6, 5.0, p.y)) * (0.35 + 0.65 * aSeed.x);',
        '  vMix = aSeed.w;',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uA; uniform vec3 uB; uniform float uOpacity; varying float vA; varying float vMix;',
        'void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a;',
        '  gl_FragColor = vec4(mix(uA, uB, vMix) * a * vA * uOpacity, 1.0); }'
      ].join('\n')
    });
    var pts = this.motes = new T.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.scene.add(pts);
  };

  Viewer.prototype._materials = function () {
    var th = this.theme;
    var uniforms = this.explodeUniforms = { uExplode: { value: 0 }, uPartOffset: { value: [] } };
    for (var i = 0; i < MAX_PARTS; i++) uniforms.uPartOffset.value.push(new T.Vector3());
    function patch(mat) {
      mat.onBeforeCompile = function (shader) {
        shader.uniforms.uExplode = uniforms.uExplode;
        shader.uniforms.uPartOffset = uniforms.uPartOffset;
        shader.vertexShader = 'attribute float aPart;\nuniform float uExplode;\nuniform vec3 uPartOffset[' + MAX_PARTS + '];\n' +
          shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += uPartOffset[int(aPart + 0.5)] * uExplode;');
      };
      mat.customProgramCacheKey = function () { return 'frontier-explode'; };
      return mat;
    }
    var P = function (o) { return patch(new T.MeshPhysicalMaterial(o)); };
    var S = function (o) { return patch(new T.MeshStandardMaterial(o)); };
    var paint = this.paintMat = P({ color: 0xb3121d, metalness: 0.5, roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.11, envMapIntensity: 1.0 });
    var glass = this.glassMat = P({ color: 0x0a1018, metalness: 0.0, roughness: 0.03, transparent: true, opacity: 0.74, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, depthWrite: true });
    var mats = [
      paint, glass,
      S({ color: 0x0b0b0c, metalness: 0.0, roughness: 0.9 }),
      this.rimMat = S({ color: 0xb4bac4, metalness: 1.0, roughness: 0.24 }),
      S({ color: 0x111317, metalness: 0.7, roughness: 0.32 }),
      S({ color: 0x1c1b1a, metalness: 0.0, roughness: 0.85, side: T.DoubleSide }),
      this.headMat = P({ color: 0xdfe6ee, metalness: 0.2, roughness: 0.12, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0 }),
      this.tailMat = P({ color: 0x5c0808, metalness: 0.1, roughness: 0.2, clearcoat: 1, emissive: 0xff1408, emissiveIntensity: 0.12 }),
      this.accentMat = S({ color: 0x1c4dff, metalness: 0.65, roughness: 0.38 }),
      S({ color: 0xf2f4f7, metalness: 1.0, roughness: 0.07 }),
      S({ color: 0x0e0f11, metalness: 0.05, roughness: 0.68 }),
      S({ color: 0x70747a, metalness: 1.0, roughness: 0.42 }),
      P({ color: 0x05070a, metalness: 0.3, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
      this.caliperMat = S({ color: 0x1c4dff, metalness: 0.55, roughness: 0.4 })
    ];
    mats.forEach(function (m) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; m.userData.baseDepth = m.depthWrite; });
    return mats;
  };

  Viewer.prototype._load = function (key) {
    var data = this.data = decodeVehicle(key);
    var mats = this.materials;
    var root = this.carRoot;
    while (root.children.length) root.remove(root.children[0]);
    var posAttr = new T.BufferAttribute(data.pos, 3);
    var nrmAttr = new T.BufferAttribute(data.nrm, 3);
    var vpart = new Float32Array(data.vc);
    var tc = data.tc, tri = data.tri, index = data.index, i, t;
    for (t = 0; t < tc; t++) {
      if ((tri[t * 2] >> 4) === 0) {
        var p = tri[t * 2 + 1];
        vpart[index[t * 3]] = p; vpart[index[t * 3 + 1]] = p; vpart[index[t * 3 + 2]] = p;
      }
    }
    var partAttr = new T.BufferAttribute(vpart, 1);
    var buckets = {};
    for (t = 0; t < tc; t++) {
      var k = (tri[t * 2] >> 4) + ':' + (tri[t * 2] & 15);
      (buckets[k] || (buckets[k] = [])).push(index[t * 3], index[t * 3 + 1], index[t * 3 + 2]);
    }
    var body = this.body = new T.Group();
    root.add(body);
    var wheels = this.wheels = {};
    var meta = data.meta, self = this;
    var len = data.hi[2] - data.lo[2], wid = data.hi[0] - data.lo[0], hgt = data.hi[1];
    this.size = { length: len, width: wid, height: hgt };
    (meta.wheels || []).forEach(function (w) {
      var c = new T.Vector3(w.y, w.z, w.x);
      var node = new T.Group();
      node.position.copy(c);
      var steer = new T.Group(), spin = new T.Group();
      node.add(steer); steer.add(spin);
      root.add(node);
      wheels[w.id] = { root: node, steer: steer, spin: spin, center: c.clone(), base: c.clone(), front: w.axle === 'front', radius: w.radius, side: w.side };
    });
    Object.keys(buckets).forEach(function (bk) {
      var w = +bk.split(':')[0], g = +bk.split(':')[1];
      var geo = new T.BufferGeometry();
      var idx = new Uint32Array(buckets[bk]);
      if (w === 0) {
        geo.setAttribute('position', posAttr);
        geo.setAttribute('normal', nrmAttr);
        geo.setAttribute('aPart', partAttr);
        geo.setIndex(new T.BufferAttribute(idx, 1));
        geo.computeBoundingSphere();
        var mesh = new T.Mesh(geo, mats[g]);
        mesh.userData.group = g;
        if (g === 1) mesh.renderOrder = 3;
        body.add(mesh);
      } else {
        var wh = wheels[w];
        var rel = new Float32Array(data.pos.length);
        for (var i = 0; i < data.vc; i++) {
          rel[i * 3] = data.pos[i * 3] - wh.center.x;
          rel[i * 3 + 1] = data.pos[i * 3 + 1] - wh.center.y;
          rel[i * 3 + 2] = data.pos[i * 3 + 2] - wh.center.z;
        }
        geo.setAttribute('position', new T.BufferAttribute(rel, 3));
        geo.setAttribute('normal', nrmAttr);
        geo.setAttribute('aPart', new T.BufferAttribute(new Float32Array(data.vc), 1));
        geo.setIndex(new T.BufferAttribute(idx, 1));
        geo.computeBoundingSphere();
        var m2 = new T.Mesh(geo, mats[g]);
        m2.userData.group = g;
        wh.spin.add(m2);
      }
    });

    this.xrayLines = null;                                   // built on first use by _buildXray

    // exploded-view offsets
    var offs = this.explodeUniforms.uPartOffset.value;
    var ctr = new T.Vector3(0, hgt * 0.45, (data.hi[2] + data.lo[2]) / 2);
    var sum = {}, cnt = {};
    for (i = 0; i < data.vc; i++) {
      var pid = vpart[i];
      if (!pid) continue;
      var s = sum[pid] || (sum[pid] = new T.Vector3());
      s.x += data.pos[i * 3]; s.y += data.pos[i * 3 + 1]; s.z += data.pos[i * 3 + 2];
      cnt[pid] = (cnt[pid] || 0) + 1;
    }
    var custom = { 1: [0, 0.62, 0], 2: [0, 1.25, 0], 3: [0, 0.0, 0], 4: [0, 0.30, 0], 5: [0, -0.34, 0], 6: [0, 0.2, 0.7], 7: [0, 0.2, -0.7], 8: [0, 0.1, 0], 9: [0, -0.2, 0] };
    var isGeneric = !!meta.style;
    Object.keys(sum).forEach(function (pid) {
      var c = sum[pid].multiplyScalar(1 / cnt[pid]);
      if (isGeneric && custom[pid]) {
        offs[pid].set(custom[pid][0], custom[pid][1], custom[pid][2]);
      } else {
        var d = c.clone().sub(ctr);
        var m = d.length();
        if (m < 1e-3) d.set(0, 1, 0); else d.multiplyScalar(1 / m);
        offs[pid].copy(d).multiplyScalar(0.28 + 0.34 * m);
        if (offs[pid].y < 0.05 && d.y < 0.2) offs[pid].y += 0.22;
      }
    });
    Object.keys(wheels).forEach(function (id) {
      var wh = wheels[id];
      wh.explode = new T.Vector3((wh.side === 'L' ? 1 : -1) * 0.62, -0.06, 0);
    });

    // headlight beams + scan sweep
    var beamGeo = new T.CylinderGeometry(0.62, 0.05, 4.4, 28, 1, true);
    beamGeo.translate(0, 2.2, 0);
    var beamMat = this.beamMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { uColor: { value: new T.Color('#dfeeff') }, uOpacity: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; void main(){ float a = pow(1.0 - vUv.y, 1.6) * pow(abs(vN.z), 1.5) * uOpacity; gl_FragColor = vec4(uColor * a, 1.0); }'
    });
    this.beams = [];
    var bz = data.hi[2] - 0.16, bx = wid * 0.31, by = hgt * 0.50;
    [-1, 1].forEach(function (sx) {
      var b = new T.Mesh(beamGeo, beamMat);
      b.position.set(sx * bx, by, bz);
      b.rotation.x = Math.PI / 2 + 0.085;
      b.renderOrder = 7;
      b.visible = false;
      self.carRoot.add(b);
      self.beams.push(b);
    });
    var scan = this.scan = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { uColor: { value: new T.Color(this.theme.accent) }, uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;',
        'void main(){',
        '  float x = abs(vUv.x - 0.5) * 2.0; float y = vUv.y;',
        '  float edge = smoothstep(1.0, 0.55, x);',
        '  float base = exp(-y * 7.0) * 1.4 + exp(-abs(y - 0.5) * 3.0) * 0.10;',
        '  float bars = 0.75 + 0.25 * step(0.5, fract(y * 46.0 - uTime * 2.0));',
        '  gl_FragColor = vec4(uColor * base * edge * bars * uOpacity, 1.0);',
        '}'
      ].join('\n')
    }));
    scan.scale.set(wid * 1.9, hgt * 1.75, 1);
    scan.renderOrder = 8;
    scan.visible = false;
    root.add(scan);
    this.scanLight = new T.PointLight(new T.Color(this.theme.accent), 0, 6, 1.6);
    root.add(this.scanLight);

    this.shadow.scale.set(wid * 1.5, len * 1.34, 1);
    this.shadow.position.z = (data.hi[2] + data.lo[2]) / 2;
    this._initFlow();
    if (this.target.paint) this.setPaint(this.target.paint, true);
    if (this.target.accent) this.setAccent(this.target.accent, true);
    if (this.target.rim) this.setRim(this.target.rim, true);
    if (meta.defaults) {
      if (!this.target.paint) this.setPaint(meta.defaults.paint);
      if (!this.target.accent) this.setAccent(meta.defaults.accent);
      if (!this.target.rim) this.setRim(meta.defaults.rim);
      this.setCaliper(meta.defaults.caliper);
    }
    this._applyView(true);
  };

  // X-ray line work. The asset's feature curves go first (longest first), then the mesh edges of the shell and the wheels
  // fill what is left; a cap on how many lines may cross each grid cell keeps the wireframe readable instead of solid.
  // Wheel lines live in the wheel nodes so they steer, spin and explode with the wheels.
  Viewer.prototype._buildXray = function (len) {
    var data = this.data, self = this, pos = data.pos, index = data.index, tri = data.tri, tc = data.tc, lc = data.lc, L = data.lines;
    var rad = this.theme.xrayCell || Math.max(0.08, len * 0.026), cap = this.theme.xrayCap || 1;
    var cx = new T.Color(this.theme.xray), cw = new T.Color(this.theme.xrayWheel), cl = new T.Color('#ffd27a');
    var lo = data.lo, hi = data.hi, ox = lo[0] - rad, oy = lo[1] - rad, oz = lo[2] - rad;
    var nx = Math.ceil((hi[0] - lo[0]) / rad) + 3, ny = Math.ceil((hi[1] - lo[1]) / rad) + 3, nz = Math.ceil((hi[2] - lo[2]) / rad) + 3, nxy = nx * ny, nAll = nxy * nz;
    var cellOf = function (x, y, z) { return Math.floor((x - ox) / rad) + Math.floor((y - oy) / rad) * nx + Math.floor((z - oz) / rad) * nxy; };
    var sets = {}, grids = {};
    var tryAdd = function (id, ax, ay, az, bx, by, bz, c) {
      var set = sets[id] || (sets[id] = { pts: [], cols: [] }), g = grids[id] || (grids[id] = new Uint8Array(nAll));
      var dx = bx - ax, dy = by - ay, dz = bz - az, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.000225) return;
      var k, n, s, u;
      if (d2 < rad * rad) {                                        // short edge: its midpoint decides
        k = cellOf((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
        if (k < 0 || k >= nAll) return;
        n = g[k]; if (n >= cap) return;
        g[k] = n + 1;
      } else {
        var ns = Math.min(96, Math.ceil(Math.sqrt(d2) / (rad * 0.5)) + 1), keys = [], ok = true;
        for (s = 0; s < ns && ok; s++) {
          u = s / (ns - 1); k = cellOf(ax + dx * u, ay + dy * u, az + dz * u);
          if (k < 0 || k >= nAll || g[k] >= cap) ok = false; else if (keys.indexOf(k) < 0) keys.push(k);
        }
        if (!ok) return;
        for (s = 0; s < keys.length; s++) g[keys[s]]++;
      }
      set.pts.push(ax, ay, az, bx, by, bz); set.cols.push(c.r, c.g, c.b, c.r, c.g, c.b);
    };
    var t, i0, i1, i2, grp, wh, c, e, p0, p1, q;
    var edge = function (minLen) {
      for (t = 0; t < tc; t++) {
        grp = tri[t * 2] & 15; wh = tri[t * 2] >> 4;
        if (grp === 5) continue;                                   // cabin interior stays out of the wireframe
        c = wh ? cw : (grp === 6 || grp === 7 ? cl : cx);
        for (e = 0; e < 3; e++) {
          p0 = index[t * 3 + e] * 3; p1 = index[t * 3 + (e + 1) % 3] * 3;
          var dx = pos[p1] - pos[p0], dy = pos[p1 + 1] - pos[p0 + 1], dz = pos[p1 + 2] - pos[p0 + 2];
          if (dx * dx + dy * dy + dz * dz < minLen * minLen) continue;
          tryAdd(wh, pos[p0], pos[p0 + 1], pos[p0 + 2], pos[p1], pos[p1 + 1], pos[p1 + 2], c);
        }
      }
    };
    // feature curves: the nearest triangle (by centroid) says which group and which wheel a curve belongs to
    var order = [], llen = new Float32Array(lc), l, a;
    for (l = 0; l < lc; l++) { a = l * 6; llen[l] = Math.hypot(L[a + 3] - L[a], L[a + 4] - L[a + 1], L[a + 5] - L[a + 2]); order.push(l); }
    order.sort(function (p, r) { return llen[r] - llen[p]; });
    var hc = 0.08, hx = Math.ceil((hi[0] - lo[0]) / hc) + 3, hy = Math.ceil((hi[1] - lo[1]) / hc) + 3, hz = Math.ceil((hi[2] - lo[2]) / hc) + 3, hxy = hx * hy;
    var hgrid = new Array(hxy * hz);                               // per cell: [groupWheel, triangle, ...], one entry per group
    for (t = 0; t < tc; t++) {
      i0 = index[t * 3] * 3; i1 = index[t * 3 + 1] * 3; i2 = index[t * 3 + 2] * 3;
      var hk = Math.floor(((pos[i0] + pos[i1] + pos[i2]) / 3 - ox) / hc) + Math.floor(((pos[i0 + 1] + pos[i1 + 1] + pos[i2 + 1]) / 3 - oy) / hc) * hx +
        Math.floor(((pos[i0 + 2] + pos[i1 + 2] + pos[i2 + 2]) / 3 - oz) / hc) * hxy, gw = tri[t * 2];
      var list = hgrid[hk]; if (!list) hgrid[hk] = list = [];
      for (q = 0; q < list.length; q += 2) if (list[q] === gw) break;
      if (q >= list.length) list.push(gw, t);
    }
    var nearest = function (x, y, z) {
      var gx = Math.floor((x - ox) / hc), gy = Math.floor((y - oy) / hc), gz = Math.floor((z - oz) / hc), best = -1, bd = 1e9;
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
        var X = gx + dx, Y = gy + dy, Z = gz + dz;
        if (X < 0 || Y < 0 || Z < 0 || X >= hx || Y >= hy || Z >= hz) continue;
        var list = hgrid[X + Y * hx + Z * hxy]; if (!list) continue;
        for (var q2 = 0; q2 < list.length; q2 += 2) {
          var tt = list[q2 + 1]; i0 = index[tt * 3] * 3; i1 = index[tt * 3 + 1] * 3; i2 = index[tt * 3 + 2] * 3;
          var ex = (pos[i0] + pos[i1] + pos[i2]) / 3 - x, ey = (pos[i0 + 1] + pos[i1 + 1] + pos[i2 + 1]) / 3 - y, ez = (pos[i0 + 2] + pos[i1 + 2] + pos[i2 + 2]) / 3 - z, dd = ex * ex + ey * ey + ez * ez;
          if (dd < bd) { bd = dd; best = tt; }
        }
      }
      return best;
    };
    for (var o = 0; o < order.length; o++) {
      l = order[o]; a = l * 6;
      var nt = nearest((L[a] + L[a + 3]) / 2, (L[a + 1] + L[a + 4]) / 2, (L[a + 2] + L[a + 5]) / 2);
      if (nt < 0) continue;
      grp = tri[nt * 2] & 15; wh = tri[nt * 2] >> 4;
      if (grp === 5) continue;
      tryAdd(wh, L[a], L[a + 1], L[a + 2], L[a + 3], L[a + 4], L[a + 5], wh ? cw : (grp === 6 || grp === 7 ? cl : cx));
    }
    edge(0.2); edge(0);                                             // long mesh edges first, then the rest
    this._xrayOpacity = this.theme.xrayOpacity || 0.9;
    this.xrayLines = [];
    Object.keys(sets).forEach(function (id) {
      var set = sets[id]; if (!set.pts.length) return;
      var off = +id ? self.wheels[id].center : null, pts = new Float32Array(set.pts);
      if (off) for (var i = 0; i < pts.length; i += 3) { pts[i] -= off.x; pts[i + 1] -= off.y; pts[i + 2] -= off.z; }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pts, 3));
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(set.cols), 3));
      var lines = new T.LineSegments(geo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: self.theme.xrayAdditive ? T.AdditiveBlending : T.NormalBlending }));
      lines.frustumCulled = false; lines.renderOrder = 6; lines.visible = false;
      (off ? self.wheels[id].spin : self.body).add(lines);
      self.xrayLines.push(lines);
    });
    this.lines = this.xrayLines[0] || null;
  };

  Viewer.prototype._initFlow = function () {
    var n = this.flowN = 1500;
    var pos = new Float32Array(n * 6), alpha = new Float32Array(n * 2);
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new T.BufferAttribute(alpha, 1));
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 40);
    var mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uA: { value: new T.Color(this.theme.flow.a) }, uB: { value: new T.Color(this.theme.flow.b) }, uOpacity: { value: 0 } },
      vertexShader: 'attribute float aAlpha; varying float vA; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uA; uniform vec3 uB; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(mix(uA, uB, clamp(vA * 0.8, 0.0, 1.0)) * vA * uOpacity, 1.0); }'
    });
    var lines = this.flow = new T.LineSegments(geo, mat);
    lines.frustumCulled = false;
    lines.renderOrder = 9;
    lines.visible = false;
    this.scene.add(lines);
    var s = this.size, z0 = this.data.hi[2] + 3.2, z1 = this.data.lo[2] - 3.2;
    this.flowP = [];
    for (var i = 0; i < n; i++) this.flowP.push({ x: 0, y: 0, z: 0, s: 0.6 + Math.random() * 0.8 });
    this.flowBox = { cx: 0, cy: s.height * 0.5, cz: 0, ax: s.width * 0.53, ay: s.height * 0.56, az: s.length * 0.53, z0: z0, z1: z1 };
    for (i = 0; i < n; i++) this._spawn(i, true);
  };

  Viewer.prototype._spawn = function (i, anywhere) {
    var b = this.flowBox, p = this.flowP[i];
    p.x = (Math.random() - 0.5) * 4.6;
    p.y = 0.04 + Math.pow(Math.random(), 1.4) * 2.3;
    p.z = anywhere ? b.z0 + Math.random() * (b.z0 - b.z1) : b.z0 + Math.random() * 0.3;
  };

  Viewer.prototype._stepFlow = function (dt) {
    var b = this.flowBox, P = this.flowP, n = this.flowN;
    var pos = this.flow.geometry.attributes.position.array, al = this.flow.geometry.attributes.aAlpha.array;
    var speed = 2.4 + this.cur.drive * 0.06;
    for (var i = 0; i < n; i++) {
      var p = P[i];
      var qx = (p.x - b.cx) / b.ax, qy = (p.y - b.cy) / b.ay, qz = (p.z - b.cz) / b.az;
      var r = Math.sqrt(qx * qx + qy * qy + qz * qz) + 1e-4;
      var k = 1 / (2 * r * r * r), dot = -qz / r;
      var vx = -k * 3 * dot * qx / r, vy = -k * 3 * dot * qy / r, vz = -1 - k * (3 * dot * qz / r + 1);
      if (r < 1.02) { var s = 1.02 / r; qx *= s; qy *= s; qz *= s; p.x = b.cx + qx * b.ax; p.y = b.cy + qy * b.ay; p.z = b.cz + qz * b.az; }
      if (p.y < 0.03) { p.y = 0.03; vy = Math.abs(vy) * 0.3; }
      var st = dt * speed * p.s;
      p.x += vx * b.ax * st; p.y += vy * b.ay * st; p.z += vz * b.az * st;
      if (p.z < b.z1) this._spawn(i, false);
      var o = i * 6, tl = 0.11;
      pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z;
      pos[o + 3] = p.x - vx * b.ax * tl; pos[o + 4] = p.y - vy * b.ay * tl; pos[o + 5] = p.z - vz * b.az * tl;
      var fade = Math.min(1, (b.z0 - p.z) / 0.8) * Math.min(1, (p.z - b.z1) / 0.8);
      var sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
      al[i * 2] = Math.max(0, fade) * (0.25 + 0.5 * Math.min(1.6, sp) / 1.6);
      al[i * 2 + 1] = 0;
    }
    this.flow.geometry.attributes.position.needsUpdate = true;
    this.flow.geometry.attributes.aAlpha.needsUpdate = true;
  };

  Viewer.prototype.setVehicle = function (key) {
    if (key === this.key) return;
    this.key = key;
    this._load(key);
    this._applyView(false);
  };

  Viewer.prototype.setTheme = function (th) {
    Object.assign(this.theme, th);
    var t = this.theme, fu = this.floor.material.uniforms;
    this.sky.material.uniforms.uTop.value.set(t.skyTop);
    this.sky.material.uniforms.uHor.value.set(t.skyHorizon);
    this.sky.material.uniforms.uAccent.value.set(t.accent);
    fu.uNear.value.set(t.floorNear);
    fu.uFar.value.set(t.skyHorizon);
    fu.uGrid.value.set(t.grid);
    fu.uPulseColor.value.set(t.accent);
    fu.uStrength.value = t.reflect;
    this.motes.material.uniforms.uA.value.set(t.motes.a);
    this.motes.material.uniforms.uB.value.set(t.motes.b);
    this.motes.material.uniforms.uRise.value = t.motes.rise;
    this.motes.material.uniforms.uSize.value = t.motes.size;
    this.motes.material.uniforms.uOpacity.value = t.motes.opacity;
    this.flow.material.uniforms.uA.value.set(t.flow.a);
    this.flow.material.uniforms.uB.value.set(t.flow.b);
    (this.xrayLines || []).forEach(function (ln) { ln.material.color.set('#ffffff'); });
    this.scan.material.uniforms.uColor.value.set(t.accent);
    this.scanLight.color.set(t.accent);
    this.renderer.toneMappingExposure = t.exposure;
    this.scene.environmentIntensity = t.envIntensity;
  };

  Viewer.prototype.setPaint = function (hex) { this.target.paint = hex; this.paintMat.color.set(hex); };
  Viewer.prototype.setAccent = function (hex) { this.target.accent = hex; this.accentMat.color.set(hex); };
  Viewer.prototype.setRim = function (hex) { this.target.rim = hex; this.rimMat.color.set(hex); };
  Viewer.prototype.setCaliper = function (hex) { this.caliperMat.color.set(hex); };
  Viewer.prototype.setState = function (s) { Object.assign(this.target, s); };
  Viewer.prototype.setView = function (name, instant) { this.target.view = name; this._applyView(instant); };
  Viewer.prototype.pulse = function () { this._pulse = 0; };
  // The safe rect is the part of the canvas the vehicle should be centred in. When it changes the camera refits.
  Viewer.prototype.setSafeRect = function (r) {
    var o = this.safe;
    if (o && Math.abs(o.left - r.left) < 1 && Math.abs(o.right - r.right) < 1 && Math.abs(o.top - r.top) < 1 && Math.abs(o.bottom - r.bottom) < 1) return;
    this.safe = r;
    this.resize();
    if (this.size) this._applyView(false);
  };

  Viewer.prototype._fitDistance = function (zoom) {
    var w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    var r = this.safe || { left: 0, right: 0, top: 0, bottom: 0 };
    var fw = Math.max(0.3, (w - r.left - r.right) / w), fh = Math.max(0.3, (h - r.top - r.bottom) / h);
    var tanV = Math.tan(this.camera.fov * Math.PI / 360), tanH = tanV * (w / h);
    var need = Math.max(this.size.length * 1.42 / (fw * 2 * tanH), this.size.height * 2.7 / (fh * 2 * tanV));
    return Math.max(2.6, need) * zoom;
  };

  Viewer.prototype._applyView = function (instant) {
    var v = VIEWS[this.target.view] || VIEWS.hero;
    var tgt = new T.Vector3(v.target[0] * this.size.width * 0.5, v.target[1], v.target[2] * this.size.length);
    var d = new T.Vector3(v.dir[0], v.dir[1], v.dir[2]).normalize().multiplyScalar(this._fitDistance(v.zoom));
    var to = tgt.clone().add(d);
    if (instant) {
      this.camera.position.copy(to);
      this.controls.target.copy(tgt);
      this.controls.update();
      this._cam = null;
    } else {
      this._cam = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: to, t1: tgt, k: 0 };
    }
  };

  Viewer.prototype.resize = function () {
    var w = this.canvas.clientWidth || this.canvas.width || 2, h = this.canvas.clientHeight || this.canvas.height || 2;
    var pr = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    var r = this.safe;
    if (r) {
      var cx = (r.left + (w - r.right)) / 2, cy = (r.top + (h - r.bottom)) / 2;
      this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    this.motes.material.uniforms.uScale.value = h / 900 * pr;
    if (this.bloom) this.bloom.setSize(w * pr, h * pr);
    this._w = w; this._h = h;
  };

  Viewer.prototype.frame = function () {
    var now = performance.now(), raw = Math.max(0, (now - this._last) / 1000); this._last = now;
    var dt = Math.min(raw, 0.05), k = Math.min(raw, 0.4);
    this.time += dt;
    var tg = this.target, c = this.cur, i;
    // state easing and camera moves follow wall-clock time, so they finish on schedule even at a low frame rate
    c.steer = damp(c.steer, tg.steer, 6, k);
    c.ride = damp(c.ride, tg.ride, 3.5, k);
    c.explode = damp(c.explode, tg.explode, 2.6, k);
    c.xray = damp(c.xray, tg.xray, 4, k);
    c.flow = damp(c.flow, tg.flow, 3, k);
    c.lights = damp(c.lights, tg.lights, 8, k);
    c.drive = damp(c.drive, tg.drive, 2.2, k);
    var speedMs = c.drive / 3.6;
    c.wheelSpin += speedMs / 0.36 * dt;
    c.scroll += speedMs * dt;
    var self = this;

    // camera transition
    if (this._cam) {
      var cam = this._cam;
      cam.k = Math.min(1, cam.k + k / 1.15);
      var e = cam.k < 0.5 ? 4 * cam.k * cam.k * cam.k : 1 - Math.pow(-2 * cam.k + 2, 3) / 2;
      this.camera.position.lerpVectors(cam.p0, cam.p1, e);
      this.controls.target.lerpVectors(cam.t0, cam.t1, e);
      if (cam.k >= 1) this._cam = null;
    }
    this.controls.autoRotate = !!tg.autoRotate && !this._cam;
    this.controls.autoRotateSpeed = tg.autoRotate || 0;
    this.controls.update();

    // body + wheels
    this.body.position.y = c.ride;
    this.explodeUniforms.uExplode.value = c.explode;
    var steerRad = c.steer * Math.PI / 180;
    Object.keys(this.wheels).forEach(function (id) {
      var wh = self.wheels[id];
      wh.steer.rotation.y = wh.front ? steerRad : 0;
      wh.spin.rotation.x = c.wheelSpin;
      wh.root.position.copy(wh.base).addScaledVector(wh.explode, c.explode);
    });

    // lamps
    var haz = tg.hazard ? (Math.sin(this.time * 9.4) > 0 ? 1 : 0) : 0;
    var lv = c.lights;
    var head = lv < 0.05 ? 0 : lv < 1.2 ? 0.5 : lv < 2.2 ? 2.4 : 5.2;
    this.headMat.emissiveIntensity = Math.max(head, haz * 4.5);
    this.tailMat.emissiveIntensity = Math.max(0.12 + Math.min(lv, 1) * 0.9 + (lv > 1.2 ? 0.7 : 0), haz * 4.5);
    var beam = lv > 1.2 ? (lv > 2.2 ? 0.5 : 0.28) : 0;
    this.beamMat.uniforms.uOpacity.value = damp(this.beamMat.uniforms.uOpacity.value, beam, 6, dt);
    (this.beams || []).forEach(function (b) { b.visible = self.beamMat.uniforms.uOpacity.value > 0.01; });

    // x-ray
    var x = c.xray;
    if (x > 0.01 && !this.xrayLines) this._buildXray(this.size.length);
    var xl = this.xrayLines || [];
    for (var xi = 0; xi < xl.length; xi++) { xl[xi].material.opacity = x * this._xrayOpacity; xl[xi].visible = x > 0.01; }
    if (this._xrayApplied !== (x > 0.02)) {
      this._xrayApplied = x > 0.02;
      this.materials.forEach(function (m) {
        if (m === self.headMat || m === self.tailMat) return;
        m.transparent = self._xrayApplied ? true : m.userData.baseTransparent;
        m.opacity = self._xrayApplied ? Math.min(m.userData.baseOpacity, 0.16) : m.userData.baseOpacity;
        m.depthWrite = !self._xrayApplied;
        m.needsUpdate = true;
      });
    }
    this.shadow.material.opacity = 0.9 * (1 - x) * (1 - 0.5 * c.explode);

    // airflow
    this.flow.visible = c.flow > 0.01;
    if (this.flow.visible) {
      this.flow.material.uniforms.uOpacity.value = c.flow;
      this._stepFlow(dt);
    }

    // scan sweep (OTA)
    var scanOn = tg.scan >= 0;
    var so = this.scan.material.uniforms.uOpacity;
    so.value = damp(so.value, scanOn ? 1 : 0, 6, dt);
    this.scan.visible = so.value > 0.01;
    if (this.scan.visible) {
      var p = scanOn ? tg.scan : (this._scanP || 0);
      this._scanP = p;
      var z = this.data.hi[2] + 0.4 - (this.data.hi[2] - this.data.lo[2] + 0.8) * p;
      this.scan.position.set(0, this.size.height * 0.85, z);
      this.scan.material.uniforms.uTime.value = this.time;
      this.scanLight.position.set(0, this.size.height * 0.7, z);
      this.scanLight.intensity = so.value * 9;
    } else {
      this.scanLight.intensity = 0;
    }
    if (this._pulse !== undefined && this._pulse < 1) {
      this._pulse = Math.min(1, this._pulse + dt * 0.9);
      this.floor.material.uniforms.uPulse.value = this._pulse;
    } else {
      this.floor.material.uniforms.uPulse.value = 1;
    }
    this.floor.material.uniforms.uScroll.value = c.scroll;

    this.sky.material.uniforms.uTime.value = this.time;
    this.motes.material.uniforms.uTime.value = this.time;

    var t0 = performance.now();
    this.composer.render(dt);
    var ms = performance.now() - t0;
    this.frameMs = lerp(this.frameMs, ms, 0.08);
    if (this.onFrame) this.onFrame(dt, this);
    // adaptive quality
    if (++this._frames > 90 && this.quality.auto !== false) {
      if (this.frameMs > 45) this._slow++; else this._slow = Math.max(0, this._slow - 1);
      if (this._slow > 45) {
        this._slow = 0;
        if (this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.resize(); }
        else if (this.floor.visible) { this.floor.visible = false; this.floorFallback(); }
        else if (this.bloom) { this.bloom.enabled = false; }
      }
    }
  };

  Viewer.prototype.floorFallback = function () {
    if (this._fallback) return;
    var m = new T.Mesh(new T.CircleGeometry(14, 48), new T.MeshBasicMaterial({ color: new T.Color(this.theme.floorNear) }));
    m.rotation.x = -Math.PI / 2;
    this.scene.add(m);
    this._fallback = m;
  };

  Viewer.prototype.dispose = function () {
    cancelAnimationFrame(this._raf);
    this.renderer.dispose();
  };

  global.FrontierVehicle = { Viewer: Viewer, decode: decodeVehicle, GROUPS: GROUPS, VIEWS: VIEWS };
})(window);
