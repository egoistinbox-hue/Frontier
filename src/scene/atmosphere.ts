import * as THREE from 'three';
import { createRng } from './rng';
import type { AnimatedRig, LightingMood } from './types';

export interface AtmosphereHandles {
  group: THREE.Group;
  rig?: AnimatedRig;
  applyMood: (mood: LightingMood, sunDir: THREE.Vector3) => void;
}

/**
 * Pure procedural GLSL atmospheric sky dome (zero textures, zero AI images!).
 * Renders smooth zenith-to-horizon-to-ground gradient, Mie sun halo, and crisp sun disc.
 */
export function buildSkyDome(initialMood: LightingMood, isOcean = false): AtmosphereHandles {
  const group = new THREE.Group();
  group.name = 'FX_SkyDome';

  const uniforms = {
    uZenith: { value: new THREE.Color(initialMood.skyZenith) },
    uHorizon: { value: new THREE.Color(initialMood.skyHorizon) },
    uGround: { value: new THREE.Color(initialMood.skyGround) },
    uSunColor: { value: new THREE.Color(initialMood.sunDiscColor) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.4, 0.6).normalize() },
    uTime: { value: 0 },
    uIsOcean: { value: isOcean ? 1.0 : 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uIsOcean;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float y = d.y;
        vec3 col;
        if (uIsOcean > 0.5) {
          // Underwater Snell's window brightening overhead + abyssal indigo below
          float up = clamp(y, 0.0, 1.0);
          col = mix(uHorizon, uZenith, pow(up, 0.68));
          col = mix(col, uGround, smoothstep(0.02, -0.45, y));
          // Snell's window circular refraction aperture (critical angle ~48.6 deg -> y ~ 0.66)
          float snell = smoothstep(0.56, 0.90, y);
          float ripple = sin(d.x * 26.0 + uTime * 1.1) * cos(d.z * 24.0 - uTime * 0.9) * 0.08 + 0.92;
          col += uSunColor * snell * 0.28 * ripple;
          float sunAmt = max(dot(d, uSunDir), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.42;
        } else {
          // Crisp atmospheric desert / studio gradient sky
          float up = clamp(y, 0.0, 1.0);
          float hazeBand = exp(-abs(y) * 9.5);
          col = mix(uHorizon, uZenith, pow(up, 0.56));
          col = mix(col, uGround, smoothstep(0.0, -0.22, y));
          float sunAmt = max(dot(d, uSunDir), 0.0);
          // Warm Mie scattering halo near sun
          col += uSunColor * pow(sunAmt, 6.0) * 0.24 * (0.4 + 0.6 * hazeBand);
          col += uSunColor * pow(sunAmt, 64.0) * 0.45;
          // Crisp solar disc
          float disc = smoothstep(0.9992, 0.9997, sunAmt);
          col = mix(col, uSunColor * 2.2, disc);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), mat);
  dome.name = 'FX_SkySphere';
  dome.frustumCulled = false;
  group.add(dome);

  const rig: AnimatedRig = {
    update(elapsed: number) {
      uniforms.uTime.value = elapsed;
    },
  };

  const applyMood = (mood: LightingMood, sunDir: THREE.Vector3) => {
    uniforms.uZenith.value.set(mood.skyZenith);
    uniforms.uHorizon.value.set(mood.skyHorizon);
    uniforms.uGround.value.set(mood.skyGround);
    uniforms.uSunColor.value.set(mood.sunDiscColor);
    uniforms.uSunDir.value.copy(sunDir).normalize();
  };

  return { group, rig, applyMood };
}

/**
 * Pure procedural undulating overhead ocean surface seen from below (Snell's window +
 * shimmering wave facets, zero image textures!).
 */
export function buildOceanSurfaceCanopy(yLevel = 34): { group: THREE.Group; rig: AnimatedRig; setColor: (c: string) => void } {
  const group = new THREE.Group();
  group.name = 'FX_OceanSurfaceCanopy';
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#7ae8ed') },
  };
  const geo = new THREE.PlaneGeometry(300, 300, 72, 72);
  geo.rotateX(Math.PI * 0.5); // face downward (-Y)
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vWave;
      varying float vDist;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.14 + uTime * 0.9) * cos(p.z * 0.11 - uTime * 0.7);
        float w2 = sin((p.x + p.z) * 0.27 - uTime * 1.35) * 0.45;
        float w3 = cos((p.x * 0.41 - p.z * 0.36) + uTime * 1.8) * 0.22;
        float w = w1 + w2 + w3;
        p.y += w * 0.85;
        vWave = w;
        vDist = length(p.xz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vWave;
      varying float vDist;
      void main() {
        float fade = 1.0 - smoothstep(28.0, 125.0, vDist);
        float crest = smoothstep(-0.2, 1.35, vWave);
        float alpha = fade * (0.04 + crest * 0.24);
        gl_FragColor = vec4(uColor * (0.75 + crest * 0.9), alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yLevel;
  group.add(mesh);

  return {
    group,
    rig: { update(elapsed) { uniforms.uTime.value = elapsed; } },
    setColor(c: string) { uniforms.uColor.value.set(c); },
  };
}

/**
 * Soft additive angled volumetric underwater god-ray light shafts piercing down
 * from the ocean surface onto the sunken shipwrecks (pure Fresnel gradient GLSL).
 */
export function buildGodRays(
  shafts: Array<{ x: number; z: number; topR: number; botR: number; height: number; phase: number }>,
  initialColor = '#8cf2f5',
  initialOpacity = 0.16
): { group: THREE.Group; rig: AnimatedRig; applyMood: (mood: LightingMood) => void } {
  const group = new THREE.Group();
  group.name = 'FX_VolumetricGodRays';

  const uniforms = {
    uColor: { value: new THREE.Color(initialColor) },
    uOpacity: { value: initialOpacity },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // Soft radial edge falloff so cones never show hard silhouette edges
        float edge = pow(abs(dot(vNormalV, vViewDir)), 1.9);
        // Smooth vertical fade at both top and bottom
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        // Subtle animated ray striations
        float streak = 0.65 + 0.35 * sin(vUv.x * 18.85 + uTime * 0.45);
        float a = edge * vFade * streak * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  shafts.forEach((s, i) => {
    const geo = new THREE.CylinderGeometry(s.topR, s.botR, s.height, 18, 1, true);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `GodRay_${i}`;
    mesh.position.set(s.x, 12, s.z);
    mesh.rotation.set(0.18, s.phase, -0.24);
    mesh.userData.phase = s.phase;
    group.add(mesh);
  });

  return {
    group,
    rig: {
      update(elapsed) {
        uniforms.uTime.value = elapsed;
        for (let i = 0; i < group.children.length; i++) {
          const m = group.children[i];
          const ph = m.userData.phase as number;
          m.rotation.z = -0.24 + Math.sin(elapsed * 0.25 + ph) * 0.025;
        }
      },
    },
    applyMood(mood) {
      if (mood.godRayColor) uniforms.uColor.value.set(mood.godRayColor);
      uniforms.uOpacity.value = mood.godRayOpacity ?? 0.14;
    },
  };
}

/**
 * Pure GLSL soft circular suspended dust motes (desert) or marine snow (ocean).
 * Zero image textures!
 */
export function buildSuspendedParticles(
  mode: 'dust' | 'marine-snow',
  count = 480
): { group: THREE.Group; rig: AnimatedRig } {
  const group = new THREE.Group();
  group.name = mode === 'dust' ? 'FX_DesertDust' : 'FX_MarineSnow';
  const rng = createRng(mode === 'dust' ? 1234 : 5678);

  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rng() - 0.5) * 115;
    positions[i * 3 + 1] = mode === 'dust' ? rng() * 26 : -12 + rng() * 44;
    positions[i * 3 + 2] = (rng() - 0.5) * 115;
    phases[i] = rng() * Math.PI * 2;
    sizes[i] = mode === 'dust' ? 1.8 + rng() * 2.8 : 2.2 + rng() * 3.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(mode === 'dust' ? '#f0d8b4' : '#b8f0f2') },
    uOpacity: { value: mode === 'dust' ? 0.34 : 0.42 },
    uIsDust: { value: mode === 'dust' ? 1.0 : 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      uniform float uIsDust;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        if (uIsDust > 0.5) {
          p.x = mod(p.x + uTime * 1.65 + 57.5, 115.0) - 57.5;
          p.y += sin(uTime * 0.7 + aPhase) * 0.55;
          p.z += cos(uTime * 0.5 + aPhase * 1.3) * 0.45;
        } else {
          p.y = mod(p.y - uTime * 0.28 + 12.0, 44.0) - 12.0;
          p.x += sin(uTime * 0.45 + aPhase) * 0.75;
          p.z += cos(uTime * 0.38 + aPhase * 1.1) * 0.75;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp(aSize * (58.0 / dist), 1.0, 7.0);
        vAlpha = smoothstep(95.0, 18.0, dist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float soft = smoothstep(0.5, 0.1, r);
        gl_FragColor = vec4(uColor, soft * vAlpha * uOpacity);
      }
    `,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);

  return {
    group,
    rig: { update(elapsed) { uniforms.uTime.value = elapsed; } },
  };
}
