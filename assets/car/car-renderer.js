/* ============================================================================
   FRONTIER CAR VIEWER — renders the decoded ControlVehicle ("Controlled
   Integrator") mesh from assets/car/car-data.js with raw WebGL.
   Shared by LUMEN OS / APEX OS / TERRA OS. Each OS themes paint, accent,
   lighting and pedestal around the same authentic 25,068-triangle model.
   ========================================================================== */
(function () {
  "use strict";

  var MAT_PAINT = 0, MAT_GLASS = 1, MAT_PLASTIC = 2, MAT_CANOPY = 3,
      MAT_CAP = 4, MAT_DISC = 5, MAT_TRIM = 6, MAT_HEAD = 7, MAT_TAIL = 8,
      MAT_ALLOY = 9, MAT_RUBBER = 10;

  function hexToRgb(hex) {
    var h = (hex || "#888888").replace("#", "");
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    var n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  /* ---- tiny mat4 ---- */
  function m4Ident() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); }
  function m4Mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
    }
    return o;
  }
  function m4Perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far);
    o[11] = -1; o[14] = (2 * far * near) / (near - far);
    return o;
  }
  function m4LookAt(eye, center, up) {
    var zx = eye[0]-center[0], zy = eye[1]-center[1], zz = eye[2]-center[2];
    var l = Math.hypot(zx, zy, zz); zx/=l; zy/=l; zz/=l;
    var xx = up[1]*zz - up[2]*zy, xy = up[2]*zx - up[0]*zz, xz = up[0]*zy - up[1]*zx;
    l = Math.hypot(xx, xy, xz) || 1; xx/=l; xy/=l; xz/=l;
    var yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
    return new Float32Array([
      xx, yx, zx, 0,  xy, yy, zy, 0,  xz, yz, zz, 0,
      -(xx*eye[0]+xy*eye[1]+xz*eye[2]),
      -(yx*eye[0]+yy*eye[1]+yz*eye[2]),
      -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1]);
  }
  function m4Translate(x, y, z) {
    var o = m4Ident(); o[12] = x; o[13] = y; o[14] = z; return o;
  }

  /* ---- shader (GLSL ES 1.00 so it runs on webgl1 + webgl2) ---- */
  var VS = [
    "attribute vec3 aPos;",
    "attribute vec3 aNrm;",
    "attribute float aMat;",
    "uniform mat4 uProj, uView, uModel;",
    "uniform vec3 uMount;",
    "uniform float uMirror;",
    "varying vec3 vN; varying vec3 vW; varying float vMat;",
    "void main() {",
    "  vec3 p = vec3(aPos.x, aPos.y, aPos.z * uMirror) + uMount;",
    "  vec3 n = normalize(vec3(aNrm.x, aNrm.y, aNrm.z * uMirror));",
    "  vec4 w = uModel * vec4(p, 1.0);",
    "  vW = w.xyz;",
    "  vN = normalize((uModel * vec4(n, 0.0)).xyz);",
    "  vMat = aMat;",
    "  gl_Position = uProj * uView * w;",
    "}"
  ].join("\n");

  var FS = [
    "precision mediump float;",
    "varying vec3 vN; varying vec3 vW; varying float vMat;",
    "uniform vec3 uEye;",
    "uniform vec3 uPaint, uAccent, uRim, uGlass;",
    "uniform float uHead, uTail, uReflect, uExposure;",
    "uniform vec3 uKeyDir, uKeyCol, uFillDir, uFillCol, uSkyCol, uGndCol;",
    "vec3 matCol(float m, out float spec, out float shine, out vec3 emis) {",
    "  spec = 0.3; shine = 32.0; emis = vec3(0.0);",
    "  if (m < 0.5)      { spec = 1.0;  shine = 110.0; return uPaint; }",           // 0 paint
    "  else if (m < 1.5) { spec = 1.2;  shine = 160.0; return uGlass; }",           // 1 glass
    "  else if (m < 2.5) { spec = 0.12; shine = 18.0;  return vec3(0.075,0.08,0.09); }", // 2 plastic
    "  else if (m < 3.5) { spec = 1.0;  shine = 130.0; return vec3(0.045,0.05,0.065); }", // 3 canopy
    "  else if (m < 4.5) { spec = 0.8;  shine = 70.0;  emis = uAccent * 0.55; return mix(vec3(0.55), uAccent, 0.65); }", // 4 cap
    "  else if (m < 5.5) { spec = 0.75; shine = 46.0;  return vec3(0.42,0.44,0.48); }",   // 5 disc
    "  else if (m < 6.5) { spec = 0.35; shine = 40.0;  return vec3(0.06,0.065,0.075); }", // 6 trim
    "  else if (m < 7.5) { spec = 0.6;  shine = 90.0;  emis = vec3(0.85,0.95,1.0) * uHead; return vec3(0.7,0.75,0.8); }", // 7 head
    "  else if (m < 8.5) { spec = 0.6;  shine = 90.0;  emis = vec3(1.0,0.08,0.12) * uTail; return vec3(0.35,0.03,0.05); }", // 8 tail
    "  else if (m < 9.5) { spec = 0.95; shine = 80.0;  return uRim; }",              // 9 alloy
    "  spec = 0.22; shine = 16.0; return vec3(0.05,0.052,0.058);",                   // 10 rubber
    "}",
    "void main() {",
    "  vec3 N = normalize(vN);",
    "  vec3 V = normalize(uEye - vW);",
    "  if (!gl_FrontFacing) N = -N;",
    "  float spec; float shine; vec3 emis;",
    "  vec3 alb = matCol(vMat, spec, shine, emis);",
    "  float m = vMat;",
    "  if (m > 0.5 && m < 1.5) alb *= 0.9;",
    "  vec3 L1 = normalize(uKeyDir);",
    "  vec3 L2 = normalize(uFillDir);",
    "  float d1 = max(dot(N, L1), 0.0);",
    "  float d2 = max(dot(N, L2), 0.0);",
    "  vec3 amb = mix(uGndCol, uSkyCol, N.y * 0.5 + 0.5);",
    "  vec3 H1 = normalize(L1 + V);",
    "  vec3 H2 = normalize(L2 + V);",
    "  float s1 = pow(max(dot(N, H1), 0.0), shine) * spec;",
    "  float s2 = pow(max(dot(N, H2), 0.0), shine) * spec * 0.45;",
    "  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);",
    "  vec3 col = alb * (amb + uKeyCol * d1 + uFillCol * d2);",
    "  col += (uKeyCol * s1 + uFillCol * s2);",
    "  col += fres * mix(vec3(0.35,0.5,0.65), uPaint * 0.6 + vec3(0.25), 0.4) * (m < 0.5 ? 0.55 : 0.3);",
    "  col += emis;",
    "  col *= uExposure;",
    "  col = col / (col + vec3(0.85));",           // tonemap
    "  col = pow(col, vec3(0.4545));",              // gamma
    "  float a = 1.0;",
    "  if (uReflect > 0.5) { a = clamp(0.34 * exp(vW.y * 1.35), 0.0, 0.34); }",
    "  gl_FragColor = vec4(col, a);",
    "}"
  ].join("\n");

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error("shader: " + gl.getShaderInfoLog(s));
    }
    return s;
  }

  function b64ToBytes(b64) {
    var bin = atob(b64), n = bin.length, out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodePart(data, quant) {
    var v = data.verts;
    var pos = new Float32Array(v * 3);
    var nrm = new Float32Array(v * 3);
    var mat = new Float32Array(v);
    var pb = new Int16Array(b64ToBytes(data.pos).buffer);
    var nb = new Int8Array(b64ToBytes(data.nrm).buffer);
    var mb = new Uint8Array(b64ToBytes(data.mat).buffer);
    for (var i = 0; i < v; i++) {
      pos[i*3]   = pb[i*3]   * quant.qscale + quant.min[0];
      pos[i*3+1] = pb[i*3+1] * quant.qscale + quant.min[1];
      pos[i*3+2] = pb[i*3+2] * quant.qscale + quant.min[2];
      nrm[i*3] = nb[i*3] / 127; nrm[i*3+1] = nb[i*3+1] / 127; nrm[i*3+2] = nb[i*3+2] / 127;
      mat[i] = mb[i];
    }
    return { pos: pos, nrm: nrm, mat: mat, count: v };
  }

  function makeBuffer(gl, part) {
    function buf(target, arr) {
      var b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, arr, gl.STATIC_DRAW);
      return b;
    }
    return {
      pos: buf(gl.ARRAY_BUFFER, part.pos),
      nrm: buf(gl.ARRAY_BUFFER, part.nrm),
      mat: buf(gl.ARRAY_BUFFER, part.mat),
      count: part.count
    };
  }

  window.FrontierCar = {
    /**
     * create(canvas, opts)
     * opts: { paint, accent, rim, glass, autoRotate, reflect, pitch(deg),
     *         fov, distance, targetY, exposure, keyDir, keyCol, fillCol,
     *         skyCol, gndCol, headlight(0..1), taillight(0..1), onReady }
     */
    create: function (canvas, opts) {
      opts = opts || {};
      function fallback() {
        // no WebGL / no mesh data: show the authored wireframe poster instead
        var img = opts.fallbackImg != null ? opts.fallbackImg
          : "assets/refs/1a277bc01141aefc6886022c4fc79849.jpg";
        canvas.style.backgroundImage = "url('" + img + "')";
        canvas.style.backgroundSize = "cover";
        canvas.style.backgroundPosition = "center";
        canvas.style.opacity = "1";
        canvas.style.filter = "saturate(.7) brightness(.85)";
        if (opts.onReady) opts.onReady(false);
        return null;
      }
      var data = window.FRONTIER_CAR_DATA;
      if (!data) return fallback();

      var gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false })
            || canvas.getContext("experimental-webgl", { antialias: true, alpha: true });
      if (!gl) return fallback();

      var prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);

      var A = {
        pos: gl.getAttribLocation(prog, "aPos"),
        nrm: gl.getAttribLocation(prog, "aNrm"),
        mat: gl.getAttribLocation(prog, "aMat")
      };
      var U = {};
      ["uProj","uView","uModel","uMount","uMirror","uEye","uPaint","uAccent","uRim","uGlass",
       "uHead","uTail","uReflect","uExposure","uKeyDir","uKeyCol","uFillDir","uFillCol",
       "uSkyCol","uGndCol"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

      var quant = data.meta.quant;
      var bodyPart = decodePart(data.body, quant);
      var rimPart = decodePart(data.rim, quant);
      var tyrePart = decodePart(data.tyre, quant);

      // merge rim + tyre into one wheel buffer (material attribute keeps them distinct)
      var wheelCount = rimPart.count + tyrePart.count;
      var wheel = {
        pos: new Float32Array(wheelCount * 3),
        nrm: new Float32Array(wheelCount * 3),
        mat: new Float32Array(wheelCount),
        count: wheelCount
      };
      wheel.pos.set(rimPart.pos, 0); wheel.pos.set(tyrePart.pos, rimPart.count * 3);
      wheel.nrm.set(rimPart.nrm, 0); wheel.nrm.set(tyrePart.nrm, rimPart.count * 3);
      wheel.mat.set(rimPart.mat, 0); wheel.mat.set(tyrePart.mat, rimPart.count);

      var bodyBuf = makeBuffer(gl, bodyPart);
      var wheelBuf = makeBuffer(gl, wheel);

      var mounts = data.meta.mounts.map(function (m) {
        return {
          x: m[0],
          y: m[2] - data.meta.rebase[0] + data.meta.rebase[1],
          z: -m[1],
          mirror: m[3] ? -1 : 1
        };
      });
      var rimScale = data.meta.rimScale;

      /* ---- theme state ---- */
      var theme = {
        paint: hexToRgb(opts.paint || "#9ad7c5"),
        accent: hexToRgb(opts.accent || "#59f3d0"),
        rim: hexToRgb(opts.rim || "#b9c0c9"),
        glass: hexToRgb(opts.glass || "#0a0f16"),
        exposure: opts.exposure || 1.0,
        headlight: opts.headlight != null ? opts.headlight : 0.35,
        taillight: opts.taillight != null ? opts.taillight : 0.5,
        keyDir: opts.keyDir || [-0.45, 0.85, 0.5],
        keyCol: opts.keyCol || [1.05, 1.0, 0.94],
        fillDir: opts.fillDir || [0.7, 0.25, -0.6],
        fillCol: opts.fillCol || [0.22, 0.3, 0.42],
        skyCol: opts.skyCol || [0.24, 0.28, 0.36],
        gndCol: opts.gndCol || [0.05, 0.055, 0.07]
      };

      /* ---- camera state ---- */
      var yaw = (opts.yaw != null ? opts.yaw : -0.6);
      var pitch = (opts.pitch != null ? opts.pitch : 14) * Math.PI / 180;
      var targetY = opts.targetY != null ? opts.targetY : 0.62;
      var fov = (opts.fov || 30) * Math.PI / 180;
      var dist = opts.distance || 8.6;
      var autoRotate = opts.autoRotate !== false;
      var reflect = opts.reflect !== false;
      var rotSpeed = opts.rotSpeed || 0.12;
      var vel = 0, dragging = false, lastX = 0, lastT = 0, idleT = 0;
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) autoRotate = false;

      /* ---- pointer interaction ---- */
      function onDown(e) {
        dragging = true; idleT = 0;
        lastX = e.clientX; lastT = performance.now(); vel = 0;
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        canvas.style.cursor = "grabbing";
      }
      function onMove(e) {
        if (!dragging) return;
        var now = performance.now();
        var dx = e.clientX - lastX;
        var dt = Math.max(1, now - lastT);
        yaw -= dx * 0.008;
        vel = (-dx * 0.008) / (dt / 1000);
        lastX = e.clientX; lastT = now;
      }
      function onUp() {
        dragging = false;
        canvas.style.cursor = "grab";
      }
      canvas.style.cursor = "grab";
      canvas.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);

      /* ---- resize ---- */
      var W = 1, H = 1, dpr = 1;
      function resize() {
        var r = canvas.getBoundingClientRect();
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = Math.max(2, Math.round(r.width * dpr));
        H = Math.max(2, Math.round(r.height * dpr));
        if (canvas.width !== W || canvas.height !== H) {
          canvas.width = W; canvas.height = H;
        }
        gl.viewport(0, 0, W, H);
      }
      if (window.ResizeObserver) {
        new ResizeObserver(resize).observe(canvas);
      } else {
        window.addEventListener("resize", resize);
      }
      resize();

      /* ---- draw ---- */
      function bindAttribs(buf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos);
        gl.enableVertexAttribArray(A.pos);
        gl.vertexAttribPointer(A.pos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.nrm);
        gl.enableVertexAttribArray(A.nrm);
        gl.vertexAttribPointer(A.nrm, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.mat);
        gl.enableVertexAttribArray(A.mat);
        gl.vertexAttribPointer(A.mat, 1, gl.FLOAT, false, 0, 0);
      }

      function setCommonUniforms(eye) {
        gl.uniform3fv(U.uEye, eye);
        gl.uniform3fv(U.uPaint, theme.paint);
        gl.uniform3fv(U.uAccent, theme.accent);
        gl.uniform3fv(U.uRim, theme.rim);
        gl.uniform3fv(U.uGlass, theme.glass);
        gl.uniform1f(U.uHead, theme.headlight);
        gl.uniform1f(U.uTail, theme.taillight);
        gl.uniform1f(U.uExposure, theme.exposure);
        gl.uniform3fv(U.uKeyDir, theme.keyDir);
        gl.uniform3fv(U.uKeyCol, theme.keyCol);
        gl.uniform3fv(U.uFillDir, theme.fillDir);
        gl.uniform3fv(U.uFillCol, theme.fillCol);
        gl.uniform3fv(U.uSkyCol, theme.skyCol);
        gl.uniform3fv(U.uGndCol, theme.gndCol);
      }

      var REFLECT_M = new Float32Array([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,0,0,1]);
      function drawPass(ident, reflectPass) {
        gl.uniform1f(U.uReflect, reflectPass ? 1 : 0);
        // body
        gl.uniformMatrix4fv(U.uModel, false, reflectPass ? REFLECT_M : ident);
        gl.uniform3f(U.uMount, 0, 0, 0);
        gl.uniform1f(U.uMirror, 1);
        bindAttribs(bodyBuf);
        gl.drawArrays(gl.TRIANGLES, 0, bodyBuf.count);
        // wheels
        for (var i = 0; i < 4; i++) {
          var m = mounts[i];
          var mirror = reflectPass ? -m.mirror : m.mirror;
          gl.frontFace(reflectPass || m.mirror < 0 ? gl.CW : gl.CCW);
          gl.uniformMatrix4fv(U.uModel, false, reflectPass ? REFLECT_M : ident);
          gl.uniform3f(U.uMount, m.x, m.y, m.z);
          gl.uniform1f(U.uMirror, mirror);
          bindAttribs(wheelBuf);
          gl.drawArrays(gl.TRIANGLES, 0, wheelBuf.count);
        }
      }

      var start = performance.now();
      var readyFired = false;

      function frame(now) {
        if (canvas.isConnected === false) return;
        var dt = Math.min(0.05, (now - start) / 1000);
        start = now;

        if (!dragging) {
          if (Math.abs(vel) > 0.001) {
            yaw += vel * dt;
            vel *= Math.pow(0.06, dt);
          } else if (autoRotate) {
            idleT += dt;
            if (idleT > 1.6) yaw += rotSpeed * dt;
          }
        }

        resize();
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);

        var cp = Math.cos(pitch), sp = Math.sin(pitch);
        var eye = [
          Math.sin(yaw) * cp * dist,
          targetY + sp * dist,
          Math.cos(yaw) * cp * dist
        ];
        var proj = m4Perspective(fov, W / H, 0.1, 60);
        var view = m4LookAt(eye, [0, targetY, 0], [0, 1, 0]);

        gl.useProgram(prog);
        gl.uniformMatrix4fv(U.uProj, false, proj);
        gl.uniformMatrix4fv(U.uView, false, view);
        setCommonUniforms(eye);

        var ident = m4Ident();
        if (reflect) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.disable(gl.CULL_FACE);
          drawPass(ident, true);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
        gl.enable(gl.CULL_FACE);
        drawPass(ident, false);

        if (!readyFired) {
          readyFired = true;
          if (opts.onReady) opts.onReady(true);
          canvas.classList.add("car-ready");
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);

      /* ---- public API ---- */
      return {
        setPaint: function (hex) { theme.paint = hexToRgb(hex); },
        setAccent: function (hex) { theme.accent = hexToRgb(hex); },
        setRim: function (hex) { theme.rim = hexToRgb(hex); },
        setGlass: function (hex) { theme.glass = hexToRgb(hex); },
        setHeadlights: function (on) { theme.headlight = on ? 1.0 : 0.12; },
        setExposure: function (v) { theme.exposure = v; },
        setAutoRotate: function (on) { autoRotate = !!on; },
        setReflect: function (on) { reflect = !!on; },
        nudgeYaw: function (d) { yaw += d; },
        getYaw: function () { return yaw; },
        dispose: function () {
          canvas.removeEventListener("pointerdown", onDown);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        }
      };
    }
  };
})();