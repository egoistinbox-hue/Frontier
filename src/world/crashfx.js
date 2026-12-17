import * as THREE from 'three';
import { rng, TAU, clamp, lerp } from '../core/math.js';
import { makeSoftDiscTexture } from '../core/materials.js';

// ---------------------------------------------------------------------------
// crashfx.js — reusable crash-site particle systems.
//   smokeColumn(scene, opts)  billowing black/grey smoke rising from a fire
//   firePlume(scene, opts)    stacked additive flame billboards + glowing core
//   dustHaze(scene, opts)     low wind-blown dust / snow spindrift points
// All are animated in update(dt) and procedurally textured (radial gradient).
// ---------------------------------------------------------------------------

export function smokeColumn(scene, opts = {}) {
  const N = opts.count ?? 260;
  const r = rng(opts.seed ?? 5);
  const { x, y, z } = opts.origin;
  const wind = opts.wind ?? new THREE.Vector3(1.4, 0, 0.5);
  const height = opts.height ?? 34;         // total plume height (m)
  const life = opts.life ?? 20;             // seconds to rise through the plume
  const spread = opts.spread ?? 1.4;
  const startSize = opts.startSize ?? 2.6;
  const endSize = opts.endSize ?? 18;
  const dark = new THREE.Color(opts.darkHex ?? 0x1c1a18);
  const light = new THREE.Color(opts.lightHex ?? 0x8d8880);
  const glowC = new THREE.Color(opts.glowHex ?? 0xff6a1e);
  const windAmt = opts.windAmt ?? 0.75;

  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    seeds.push({
      age: r() * life, off: [r.range(-spread, spread), r.range(0, 0.8), r.range(-spread, spread)],
      sp: r.range(0.6, 1.4), ph: r.range(0, TAU), drift: r.range(0.55, 1.35), bright: r(),
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const tex = makeSoftDiscTexture(128, 0.0);
  tex.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uScale: { value: opts.sizeScale ?? 190 }, uOpacity: { value: opts.opacity ?? 0.16 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 color;
      varying vec3 vCol;
      uniform float uScale;
      void main() {
        vCol = color;
        vec4 mv = modelViewMatrix * vec4( position, 1.0 );
        gl_PointSize = clamp( aSize * uScale / max( 1.0, -mv.z ), 1.0, 512.0 );
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uOpacity;
      varying vec3 vCol;
      void main() {
        vec4 t = texture2D( uMap, gl_PointCoord );
        float a = t.a * t.a;
        gl_FragColor = vec4( vCol, a * uOpacity * smoothstep( 0.0, 0.18, t.a ) );
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const tmp = new THREE.Color();
  const nrm = wind.clone(); nrm.y = 0;
  if (nrm.lengthSq() > 1e-6) nrm.normalize(); else nrm.set(1, 0, 0);
  const sideV = new THREE.Vector3(-nrm.z, 0, nrm.x);

  function update(dt, time = 0) {
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      s.age += dt * s.sp;
      if (s.age > life) s.age -= life;
      const t = s.age / life;
      const h = Math.pow(t, 0.92) * height * s.drift;
      // plume bends downwind as it climbs, and rolls slowly around its own axis
      const drift = Math.pow(t, 1.6) * height * windAmt;
      const widen = (1 - t * 0.72);
      const sw = Math.sin(t * 4.0 + s.ph + time * 0.25) * (0.4 + t * height * 0.07);
      pos[i * 3] = x + s.off[0] * spread * widen + nrm.x * drift + sideV.x * sw;
      pos[i * 3 + 1] = y + h + s.off[1] * (1 + t * 1.5);
      pos[i * 3 + 2] = z + s.off[2] * spread * widen + nrm.z * drift + sideV.z * sw;
      // colour: glowing hot at the base, dark core mid-plume, grey & thin at the top
      const hot = Math.exp(-t * 16) * (0.5 + 0.5 * Math.sin(s.ph * 3 + time * 5.0));
      tmp.copy(dark).lerp(light, clamp(0.12 + t * 0.75 + s.bright * 0.22, 0, 1));
      tmp.lerp(glowC, clamp(hot, 0, 0.85) * (opts.glow ?? 0.6));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      size[i] = lerp(startSize, endSize, Math.pow(t, 0.6)) * (0.7 + 0.6 * s.drift);
      if (t > 0.82) size[i] *= 1 - (t - 0.82) * 2.2;     // fade the top out
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
  update(0.001, 0);
  return { points, update };
}

// Additive flame: a cluster of upward-licking sprites over a fire point.
export function firePlume(scene, opts = {}) {
  const N = opts.count ?? 34;
  const r = rng(opts.seed ?? 9);
  const { x, y, z } = opts.origin;
  const height = opts.height ?? 4.2;
  const width = opts.width ?? 1.5;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    seeds.push({ age: r() * 0.7, sp: r.range(0.55, 1.35), ox: r.range(-0.6, 0.6), oz: r.range(-0.6, 0.6), ph: r.range(0, TAU) });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const tex = makeSoftDiscTexture(96, 0.05);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uScale: { value: opts.sizeScale ?? 170 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute vec3 color; varying vec3 vCol; uniform float uScale;
      void main() { vCol = color; vec4 mv = modelViewMatrix * vec4( position, 1.0 );
        gl_PointSize = clamp( aSize * uScale / max( 1.0, -mv.z ), 1.0, 512.0 );
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying vec3 vCol;
      void main() {
        vec4 t = texture2D( uMap, gl_PointCoord );
        gl_FragColor = vec4( vCol * t.a, t.a );
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  const c0 = new THREE.Color(0xfff0b0), c1 = new THREE.Color(0xff7a1c), c2 = new THREE.Color(0x8f1c04);
  const tmp = new THREE.Color();

  function update(dt) {
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      s.age += dt * s.sp;
      if (s.age > 1) s.age -= 1;
      const t = s.age;
      const sway = Math.sin(t * 7.0 + s.ph) * width * 0.35 * t;
      pos[i * 3] = x + s.ox * width * (1 - t * 0.55) + sway;
      pos[i * 3 + 1] = y + t * height;
      pos[i * 3 + 2] = z + s.oz * width * (1 - t * 0.55) + Math.cos(t * 6.1 + s.ph) * width * 0.22 * t;
      if (t < 0.35) tmp.copy(c0).lerp(c1, t / 0.35);
      else tmp.copy(c1).lerp(c2, (t - 0.35) / 0.65);
      const fade = Math.pow(1 - t, 1.3);
      col[i * 3] = tmp.r * fade; col[i * 3 + 1] = tmp.g * fade; col[i * 3 + 2] = tmp.b * fade;
      size[i] = lerp(width * 1.6, width * 0.35, t) * (0.8 + 0.4 * Math.sin(s.ph));
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
  update(0.001);
  return { points, update };
}

// Low drifting dust / snow spindrift around the crash site.
export function dustHaze(scene, opts = {}) {
  const N = opts.count ?? 420;
  const r = rng(opts.seed ?? 4);
  const area = opts.area ?? 120;
  const windX = opts.windX ?? 4.0, windZ = opts.windZ ?? 1.5;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const seeds = [];
  const hex = new THREE.Color(opts.hex ?? 0xf0d8ae);
  const hex2 = new THREE.Color(opts.hex2 ?? 0xfff3e0);
  const tmp = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const s = { x: r.range(-area, area), z: r.range(-area, area), y: r.range(0.1, opts.maxH ?? 6), ph: r.range(0, TAU), sp: r.range(0.5, 1.5) };
    seeds.push(s);
    tmp.copy(hex).lerp(hex2, r());
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: opts.pointSize ?? 0.42, sizeAttenuation: true, vertexColors: true,
    map: makeSoftDiscTexture(64, 0.15), transparent: true, opacity: opts.opacity ?? 0.5,
    depthWrite: false, alphaTest: 0.02, blending: opts.blending ?? THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  const groundAt = opts.ground ?? (() => 0);

  function update(dt, time) {
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      s.x += windX * s.sp * dt;
      s.z += windZ * s.sp * dt;
      if (s.x > area) s.x -= area * 2;
      if (s.z > area) s.z -= area * 2;
      if (s.x < -area) s.x += area * 2;
      if (s.z < -area) s.z += area * 2;
      const gy = groundAt(s.x, s.z);
      pos[i * 3] = s.x;
      pos[i * 3 + 1] = gy + s.y + Math.sin(time * 1.2 * s.sp + s.ph) * 0.35;
      pos[i * 3 + 2] = s.z;
    }
    geo.attributes.position.needsUpdate = true;
  }
  update(0.001, 0);
  return { points, update };
}

// Stepped stack of additive cards for a fire: small, cheap, reads well at distance.
export function makeEmberLights(scene, sites) {
  const lights = [];
  for (const s of sites) {
    const l = new THREE.PointLight(s.color ?? 0xff7a2a, s.intensity ?? 40, s.distance ?? 26, 1.6);
    l.position.set(s.x, s.y, s.z);
    scene.add(l);
    lights.push({ light: l, base: s.intensity ?? 40, ph: Math.random() * TAU });
  }
  return {
    lights,
    update(dt, time) {
      for (const e of lights) {
        e.light.intensity = e.base * (0.78 + 0.22 * Math.sin(time * 7.3 + e.ph) + 0.1 * Math.sin(time * 17.1 + e.ph * 2));
      }
    },
  };
}
