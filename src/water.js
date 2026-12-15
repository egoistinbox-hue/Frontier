// water.js — Murky swamp water: custom shader with fresnel sky reflection,
// sun glint, wind-driven chop, and interactive ripple rings (player wading,
// rain, fish jumps, the alligator's wake all write into the same buffer).

import * as THREE from 'three';
import { WORLD_SIZE, WATER_LEVEL } from './terrain.js';

const MAX_RIPPLES = 24;

const VERT = /* glsl */`
uniform float uTime;
uniform float uWindAmp;
varying vec3 vWorldPos;
varying vec3 vNormalW;
#include <fog_pars_vertex>

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float w = sin(wp.x * 0.32 + uTime * 1.05) * 0.028
          + sin(wp.z * 0.47 - uTime * 0.85) * 0.022
          + sin((wp.x + wp.z) * 0.16 + uTime * 0.55) * 0.018;
  wp.y += w * (1.0 + uWindAmp * 2.2);
  vWorldPos = wp.xyz;
  // Analytic-ish normal from the same waves.
  float dx = cos(wp.x * 0.32 + uTime * 1.05) * 0.32 * 0.028
           + cos((wp.x + wp.z) * 0.16 + uTime * 0.55) * 0.16 * 0.018;
  float dz = cos(wp.z * 0.47 - uTime * 0.85) * 0.47 * 0.022
           + cos((wp.x + wp.z) * 0.16 + uTime * 0.55) * 0.16 * 0.018;
  float amp = 1.0 + uWindAmp * 2.2;
  vNormalW = normalize(vec3(-dx * amp, 1.0, -dz * amp));
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */`
uniform float uTime;
uniform float uWindAmp;
uniform float uRainI;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uDeepColor;
uniform vec4 uRipples[${MAX_RIPPLES}];
varying vec3 vWorldPos;
varying vec3 vNormalW;
#include <fog_pars_fragment>

void main() {
  vec2 p = vWorldPos.xz;
  vec2 d1 = normalize(vec2(1.0, 0.3));
  vec2 d2 = normalize(vec2(-0.6, 1.0));
  float w1 = sin(dot(p, d1) * 2.1 + uTime * 1.25);
  float w2 = sin(dot(p, d2) * 3.6 - uTime * 1.65);
  float w3 = sin(dot(p, vec2(0.3, -1.0)) * 6.4 + uTime * 2.2);
  float chop = 0.05 + uWindAmp * 0.10 + uRainI * 0.06;
  vec3 N = normalize(vec3(
    w1 * chop + w2 * chop * 0.8 + w3 * chop * 0.5,
    1.0,
    w2 * chop - w1 * chop * 0.7
  ));

  // Interactive ripple rings: expanding, fading wavefronts.
  float foam = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipples[i];
    float age = uTime - r.z;
    if (age < 0.0 || age > 3.2) continue;
    vec2 delta = p - r.xy;
    float dist = length(delta);
    float ring = sin(dist * 13.0 - age * 9.0)
               * exp(-dist * 0.5) * exp(-age * 1.5) * r.w;
    N.xz += (delta / max(dist, 0.001)) * ring * 0.4;
    foam += max(ring, 0.0) * 0.35;
  }
  N = normalize(N);

  vec3 V = normalize(cameraPosition - vWorldPos);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  fres = mix(0.25, 1.0, fres);

  vec3 col = mix(uDeepColor, uSkyColor, fres * 0.85);

  // Sun glint.
  vec3 R = reflect(-uSunDir, N);
  float spec = pow(max(dot(R, V), 0.0), 110.0);
  col += uSunColor * spec * 1.4;

  // Foam highlights on ripple crests + rain speckle.
  col += vec3(0.75, 0.82, 0.72) * foam * 0.5;
  float rainSpeckle = sin(p.x * 43.0 + uTime * 31.0) * sin(p.y * 39.0 - uTime * 27.0);
  col += vec3(0.6, 0.68, 0.62) * max(rainSpeckle, 0.0) * uRainI * 0.10;

  gl_FragColor = vec4(col, 0.93);
  #include <fog_fragment>
}
`;

export class Water {
  constructor() {
    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) ripples.push(new THREE.Vector4(0, 0, -100, 0));
    this.rippleIndex = 0;
    this.uniforms = {
      uTime: { value: 0 },
      uWindAmp: { value: 0.4 },
      uRainI: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(0xffe0b0) },
      uSkyColor: { value: new THREE.Color(0x8fa88a) },
      uDeepColor: { value: new THREE.Color(0x14200f) },
      uRipples: { value: ripples },
    };
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 96, 96);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, this.uniforms]),
      transparent: true,
      fog: true,
    });
    // UniformsUtils.merge clones values; re-point our handles at the live ones.
    this.uniforms = mat.uniforms;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.y = WATER_LEVEL;
    this.mesh.name = 'water';
    this.mesh.renderOrder = 2;
  }

  addRipple(x, z, strength = 0.6) {
    const r = this.uniforms.uRipples.value[this.rippleIndex];
    r.set(x, z, this.uniforms.uTime.value, strength);
    this.rippleIndex = (this.rippleIndex + 1) % MAX_RIPPLES;
  }

  update(t, env) {
    this.uniforms.uTime.value = t;
    this.uniforms.uWindAmp.value = env.windAmp;
    this.uniforms.uRainI.value = env.rainI;
    this.uniforms.uSunDir.value.copy(env.sunDir);
    this.uniforms.uSunColor.value.copy(env.sunColor);
    this.uniforms.uSkyColor.value.copy(env.skyColor);
    this.uniforms.uDeepColor.value.copy(env.deepColor);
  }
}
