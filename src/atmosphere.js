// atmosphere.js — Dynamic sky, sun/moon, fog, weather and time of day.
// Time of day drives sun position, palette, fog, and wildlife activity.
// Weather (clear / mist / rain / storm) transitions smoothly and is
// scheduled by the level seed unless the player locks it.

import * as THREE from 'three';
import { RNG, clamp, lerp, smoothstep } from './rng.js';

const STOPS = [
  { t: 0,    zen: 0x04070d, hor: 0x0a1218, sun: 0x000000, sunI: 0.0,  hS: 0x0a1220, hG: 0x04060a, fog: 0x0a120e, fogD: 0.020, night: 1.0 },
  { t: 5,    zen: 0x0a0f1a, hor: 0x1a2430, sun: 0x000000, sunI: 0.0,  hS: 0x101a28, hG: 0x060a08, fog: 0x0d1610, fogD: 0.021, night: 1.0 },
  { t: 6.5,  zen: 0x3a4a5e, hor: 0xc98a5a, sun: 0xffb060, sunI: 0.7,  hS: 0x4a5a6a, hG: 0x2a3020, fog: 0x5a6a50, fogD: 0.024, night: 0.3 },
  { t: 8,    zen: 0x5f7f74, hor: 0xb9c9a4, sun: 0xffd9a0, sunI: 1.5,  hS: 0x7a9a8a, hG: 0x3a4a2c, fog: 0x6d7f5e, fogD: 0.019, night: 0.0 },
  { t: 12,   zen: 0x6f9aa8, hor: 0xc4d4b8, sun: 0xfff2d8, sunI: 2.4,  hS: 0x9ab8a8, hG: 0x4a5c34, fog: 0x7d8f74, fogD: 0.012, night: 0.0 },
  { t: 16.5, zen: 0x6a92a0, hor: 0xc8cfae, sun: 0xffe8b8, sunI: 2.0,  hS: 0x92aa96, hG: 0x4c5c30, fog: 0x7a8a6c, fogD: 0.014, night: 0.0 },
  { t: 19,   zen: 0x4a5a7c, hor: 0xe89a52, sun: 0xff9a3c, sunI: 1.3,  hS: 0x6a7a8a, hG: 0x3c4a2c, fog: 0x5f6d52, fogD: 0.018, night: 0.15 },
  { t: 20.5, zen: 0x1a2438, hor: 0x6a4a44, sun: 0xc86a3a, sunI: 0.25, hS: 0x2a3a4e, hG: 0x141c12, fog: 0x2a352a, fogD: 0.021, night: 0.7 },
  { t: 22,   zen: 0x05080f, hor: 0x0c1420, sun: 0x000000, sunI: 0.0,  hS: 0x0c1424, hG: 0x05070a, fog: 0x0a120e, fogD: 0.020, night: 1.0 },
  { t: 24,   zen: 0x04070d, hor: 0x0a1218, sun: 0x000000, sunI: 0.0,  hS: 0x0a1220, hG: 0x04060a, fog: 0x0a120e, fogD: 0.020, night: 1.0 },
];

const WEATHER_TARGETS = {
  clear: { fogMul: 0.8, rainI: 0, windAmp: 0.35, mistI: 0.5, lightDim: 0 },
  mist:  { fogMul: 1.55, rainI: 0, windAmp: 0.25, mistI: 1.5, lightDim: 0.05 },
  rain:  { fogMul: 1.25, rainI: 1, windAmp: 0.7, mistI: 0.9, lightDim: 0.35 },
  storm: { fogMul: 1.05, rainI: 1.3, windAmp: 1.4, mistI: 0.7, lightDim: 0.55 },
};

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;
const SKY_FRAG = /* glsl */`
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunI;
uniform vec3 uMoonDir;
uniform float uNight;
uniform float uFlash;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 600.0) * 2.2 + pow(sd, 10.0) * 0.22) * uSunI;
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.72, 0.78, 0.9) * smoothstep(0.99925, 0.9996, md) * uNight * 0.85;
  col += vec3(0.5, 0.55, 0.7) * pow(md, 300.0) * uNight * 0.12;
  // Stars.
  vec3 cell = floor(d * 220.0);
  float sh = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  col += vec3(0.9, 0.95, 1.0) * step(0.9975, sh) * uNight * smoothstep(0.05, 0.3, d.y) * 0.8;
  // Lightning flash brightens the whole sky.
  col += vec3(0.75, 0.8, 0.95) * uFlash * 0.7;
  gl_FragColor = vec4(col, 1.0);
}
`;

export class Atmosphere {
  constructor(scene, textures, seed, quality) {
    this.scene = scene;
    this.rng = new RNG(seed ^ 0x77aa1);
    this.timeOfDay = 7.3;
    this.weather = 'mist';
    this.weatherMode = 'auto';
    this.weatherTimer = this.rng.range(50, 110);
    this.cur = { ...WEATHER_TARGETS.mist };
    this.nightFactor = 0;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.moonDir = new THREE.Vector3(0, 1, 0);
    this.sunColor = new THREE.Color(0xffd9a0);
    this.skyColor = new THREE.Color(0xb9c9a4);
    this.deepColor = new THREE.Color(0x14200f);
    this.flash = 0;
    this.flashTimer = this.rng.range(3, 8);
    this.underwater = false;
    this.onWeatherChange = null;
    this.onThunder = null;
    this._splashAcc = 0;

    // Sky dome.
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x5f7f74) },
      uHorizon: { value: new THREE.Color(0xb9c9a4) },
      uSunDir: { value: this.sunDir },
      uSunColor: { value: this.sunColor },
      uSunI: { value: 1.5 },
      uMoonDir: { value: this.moonDir },
      uNight: { value: 0 },
      uFlash: { value: 0 },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 32, 16),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        uniforms: this.skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      }));
    sky.name = 'sky';
    scene.add(sky);
    this.sky = sky;

    // Lights.
    this.sun = new THREE.DirectionalLight(0xffd9a0, 1.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    this.sun.shadow.camera.left = -58;
    this.sun.shadow.camera.right = 58;
    this.sun.shadow.camera.top = 58;
    this.sun.shadow.camera.bottom = -58;
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 320;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0x7a9a8a, 0x3a4a2c, 0.85);
    scene.add(this.hemi);

    scene.fog = new THREE.FogExp2(0x6d7f5e, 0.019);

    // Drifting mist sprites.
    this.mists = [];
    const mistCount = quality.mistCount;
    for (let i = 0; i < mistCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures.mist, transparent: true, opacity: 0.12,
        depthWrite: false, color: 0xa8bca0,
      });
      const spr = new THREE.Sprite(mat);
      spr.position.set(this.rng.range(-90, 90), this.rng.range(0.6, 2.6), this.rng.range(-90, 90));
      spr.scale.set(this.rng.range(28, 58), this.rng.range(8, 15), 1);
      spr.userData = { base: this.rng.range(0.08, 0.2), drift: this.rng.range(0.4, 1.1) };
      scene.add(spr);
      this.mists.push(spr);
    }

    // Light shafts through the canopy.
    this.shafts = [];
    const shaftMat = new THREE.MeshBasicMaterial({
      map: textures.shaft, transparent: true, opacity: 0.08,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    for (let i = 0; i < 7; i++) {
      const geo = new THREE.PlaneGeometry(this.rng.range(4, 8), 36);
      const m = new THREE.Mesh(geo, shaftMat.clone());
      m.position.set(this.rng.range(-55, 55), 12, this.rng.range(-55, 55));
      m.userData.phase = this.rng.next() * Math.PI * 2;
      scene.add(m);
      this.shafts.push(m);
    }

    // Rain: line segments in a box around the camera.
    this.rainCount = quality.rainCount;
    const rainPos = new Float32Array(this.rainCount * 6);
    this.rainBase = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainBase[i * 3] = this.rng.range(-35, 35);
      this.rainBase[i * 3 + 1] = this.rng.range(0, 45);
      this.rainBase[i * 3 + 2] = this.rng.range(-35, 35);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xaebfb8, transparent: true, opacity: 0, depthWrite: false,
    });
    this.rain = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
  }

  setWeather(name) {
    if (name === 'auto') { this.weatherMode = 'auto'; return; }
    this.weatherMode = 'locked';
    if (this.weather !== name) {
      this.weather = name;
      if (this.onWeatherChange) this.onWeatherChange(name);
    }
  }

  _palette(h) {
    h = ((h % 24) + 24) % 24;
    let a = STOPS[0], b = STOPS[STOPS.length - 1];
    for (let i = 0; i < STOPS.length - 1; i++) {
      if (h >= STOPS[i].t && h <= STOPS[i + 1].t) { a = STOPS[i]; b = STOPS[i + 1]; break; }
    }
    const f = (h - a.t) / Math.max(b.t - a.t, 0.001);
    const mix = (ca, cb) => new THREE.Color(ca).lerp(new THREE.Color(cb), f);
    return {
      zen: mix(a.zen, b.zen), hor: mix(a.hor, b.hor),
      sun: mix(a.sun, b.sun), sunI: lerp(a.sunI, b.sunI, f),
      hS: mix(a.hS, b.hS), hG: mix(a.hG, b.hG),
      fog: mix(a.fog, b.fog), fogD: lerp(a.fogD, b.fogD, f),
      night: lerp(a.night, b.night, f),
    };
  }

  update(dt, t, playerPos, water) {
    // --- weather scheduling (seeded, non-deterministic per run) ---
    if (this.weatherMode === 'auto') {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = this.rng.range(70, 190);
        const roll = this.rng.next();
        const next = roll < 0.42 ? 'clear' : roll < 0.68 ? 'mist' : roll < 0.88 ? 'rain' : 'storm';
        if (next !== this.weather) {
          this.weather = next;
          if (this.onWeatherChange) this.onWeatherChange(next);
        }
      }
    }
    const target = WEATHER_TARGETS[this.weather];
    const k = 1 - Math.exp(-dt * 0.45);
    for (const key of Object.keys(target)) this.cur[key] = lerp(this.cur[key], target[key], k);

    // --- sun / moon geometry ---
    const h = this.timeOfDay;
    const theta = Math.PI * (h - 6) / 12;
    this.sunDir.set(Math.cos(theta) * 0.85, Math.sin(theta), 0.38).normalize();
    const thetaM = Math.PI * (((h + 24 - 18) % 24)) / 12;
    this.moonDir.set(Math.cos(thetaM) * 0.8, Math.sin(thetaM), -0.3).normalize();

    const pal = this._palette(h);
    this.nightFactor = pal.night;
    this.sunColor.copy(pal.sun);
    this.skyColor.copy(pal.hor);
    this.deepColor.copy(pal.hor).lerp(new THREE.Color(0x0d1a0e), 0.72);

    // --- lights ---
    const sunUp = this.sunDir.y > 0.02;
    const bodyDir = sunUp ? this.sunDir : this.moonDir;
    this.sun.position.copy(playerPos).addScaledVector(bodyDir, 150);
    this.sun.target.position.copy(playerPos);
    this.sun.target.updateMatrixWorld();
    if (sunUp) {
      this.sun.color.copy(pal.sun);
      this.sun.intensity = pal.sunI * (1 - this.cur.lightDim * 0.75);
    } else {
      this.sun.color.set(0x8fa8cc);
      this.sun.intensity = 0.22 * (1 - this.cur.lightDim * 0.5);
    }
    // Lightning flash.
    if (this.weather === 'storm') {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashTimer = this.rng.range(3, 11);
        this.flash = 1;
        if (this.onThunder) this.onThunder(this.rng.range(0.25, 2.4));
      }
    }
    this.flash *= Math.exp(-dt * 8);
    this.sun.intensity += this.flash * 2.6;
    this.hemi.color.copy(pal.hS);
    this.hemi.groundColor.copy(pal.hG);
    this.hemi.intensity = (0.55 + pal.night * 0.15) * (1 - this.cur.lightDim * 0.4) + this.flash * 0.8;

    // --- sky ---
    this.skyUniforms.uZenith.value.copy(pal.zen);
    this.skyUniforms.uHorizon.value.copy(pal.hor);
    this.skyUniforms.uSunDir.value.copy(bodyDir);
    this.skyUniforms.uSunColor.value.copy(sunUp ? pal.sun : new THREE.Color(0x8fa8cc));
    this.skyUniforms.uSunI.value = sunUp ? pal.sunI * 0.9 : 0.35;
    this.skyUniforms.uNight.value = pal.night;
    this.skyUniforms.uFlash.value = this.flash;

    // --- fog ---
    if (this.underwater) {
      this.scene.fog.color.set(0x0a2018);
      this.scene.fog.density = 0.085;
    } else {
      this.scene.fog.color.copy(pal.fog);
      this.scene.fog.density = pal.fogD * this.cur.fogMul;
    }

    // --- mist sprites drift with the wind ---
    const windX = Math.sin(t * 0.05) * 0.6 + 0.4;
    const mistTimeFactor = 0.55 + pal.night * 0.35 + smoothstep(6, 8, h) * (1 - smoothstep(9, 11, h)) * 0.5;
    for (const spr of this.mists) {
      spr.position.x += windX * this.cur.windAmp * spr.userData.drift * dt * 2.2;
      spr.position.z += Math.cos(t * 0.04) * this.cur.windAmp * spr.userData.drift * dt * 1.4;
      // Wrap around the player.
      if (spr.position.x - playerPos.x > 100) spr.position.x -= 200;
      if (spr.position.x - playerPos.x < -100) spr.position.x += 200;
      if (spr.position.z - playerPos.z > 100) spr.position.z -= 200;
      if (spr.position.z - playerPos.z < -100) spr.position.z += 200;
      spr.material.opacity = spr.userData.base * this.cur.mistI * mistTimeFactor;
      spr.material.color.copy(pal.fog).lerp(new THREE.Color(0xffffff), 0.25);
    }

    // --- light shafts ---
    const shaftI = clamp(this.sunDir.y, 0, 1) * 0.11 * (1 - this.cur.rainI) * (1 - this.cur.lightDim);
    for (const s of this.shafts) {
      s.material.opacity = shaftI * (0.7 + 0.3 * Math.sin(t * 0.3 + s.userData.phase));
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.sunDir.clone().negate());
      s.rotateY(s.userData.phase);
    }

    // --- rain ---
    const rainI = this.cur.rainI;
    this.rain.visible = rainI > 0.02;
    this.rainMat.opacity = rainI * 0.5;
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position;
      const wind = this.cur.windAmp;
      for (let i = 0; i < this.rainCount; i++) {
        let x = this.rainBase[i * 3], y = this.rainBase[i * 3 + 1], z = this.rainBase[i * 3 + 2];
        y -= dt * 24;
        x += dt * wind * 5;
        if (y < 0) {
          y += 45;
          x = playerPos.x + this.rng.range(-35, 35);
          z = playerPos.z + this.rng.range(-35, 35);
          this.rainBase[i * 3] = x; this.rainBase[i * 3 + 1] = y; this.rainBase[i * 3 + 2] = z;
        }
        pos.setXYZ(i * 2, x, y, z);
        pos.setXYZ(i * 2 + 1, x - wind * 0.35, y + 0.85, z);
      }
      pos.needsUpdate = true;
      // Rain splashes on the water surface.
      this._splashAcc += dt * rainI * 22;
      while (this._splashAcc > 1) {
        this._splashAcc -= 1;
        water.addRipple(
          playerPos.x + this.rng.range(-26, 26),
          playerPos.z + this.rng.range(-26, 26),
          0.22);
      }
    }

    this.sky.position.copy(playerPos);
  }

  setShadowSize(n) {
    this.sun.shadow.mapSize.set(n, n);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
  }

  getEnvForWater() {
    return {
      sunDir: this.sunDir.y > 0.02 ? this.sunDir : this.moonDir,
      sunColor: this.sunColor,
      skyColor: this.skyColor,
      deepColor: this.deepColor,
      windAmp: this.cur.windAmp,
      rainI: this.cur.rainI,
    };
  }
}
