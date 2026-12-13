import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

const STUDIO_NOISE_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uMicroGrain;
uniform float uStoneContrast;
uniform float uUnderwaterMode;
uniform float uCausticStrength;

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
      mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x),
      f.y
    ),
    mix(
      mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
      mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x),
      f.y
    ),
    f.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  mat3 rot = mat3(
     0.00,  0.80,  0.60,
    -0.80,  0.36, -0.48,
    -0.60, -0.48,  0.64
  );
  for (int i = 0; i < 3; i++) {
    v += a * vnoise3(p);
    p = rot * p * 2.04 + vec3(7.1, 11.3, 5.7);
    a *= 0.5;
  }
  return v;
}

float causticPattern(vec2 uv, float t) {
  float w1 = sin(uv.x * 1.4 + t * 0.85 + sin(uv.y * 1.15 - t * 0.62) * 1.35);
  float w2 = sin(uv.y * 1.5 - t * 0.74 + sin(uv.x * 1.28 + t * 0.53) * 1.25);
  float ridge = 1.0 - abs(w1 + w2 * 0.65) * 0.58;
  return pow(clamp(ridge, 0.0, 1.0), 5.5);
}
`;

export function createShowcaseRockMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.03,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'rock2-showcase-stone-v14';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute float aAO;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSdfAO;
      `)
      .replace('#include <worldpos_vertex>', /* glsl */ `
        #include <worldpos_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vSdfAO = clamp(aAO, 0.08, 1.0);
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSdfAO;
        ${STUDIO_NOISE_GLSL}
      `)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        vec3 srgbCol = clamp(diffuseColor.rgb, vec3(0.015), vec3(1.0));
        vec3 linCol = pow(srgbCol, vec3(2.15));
        float lum = dot(linCol, vec3(0.299, 0.587, 0.114));
        vec3 baseStone = mix(vec3(lum), linCol, clamp(uStoneContrast, 0.3, 1.5));

        // Subtle high-frequency mineral pore grain matching proof renderer
        float fineGrain = fbm3(vWorldPos * 3.8);
        float microSpeck = vnoise3(vWorldPos * 16.0);
        float toneMod = mix(0.84, 1.12, fineGrain) * mix(0.92, 1.08, microSpeck);

        diffuseColor.rgb = baseStone * toneMod * mix(1.0, 0.84, uUnderwaterMode);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        if (uMicroGrain > 0.001) {
          float eps = 0.025;
          vec3 p = vWorldPos * 4.4;
          float h0 = fbm3(p);
          float hx = fbm3(p + vec3(eps, 0.0, 0.0));
          float hy = fbm3(p + vec3(0.0, eps, 0.0));
          float hz = fbm3(p + vec3(0.0, 0.0, eps));
          vec3 gradW = vec3(hx - h0, hy - h0, hz - h0) / eps;
          vec3 bumpedW = normalize(vWorldNormal - gradW * (0.045 * uMicroGrain));
          normal = normalize((viewMatrix * vec4(bumpedW, 0.0)).xyz);
        }
      `)
      .replace('#include <aomap_fragment>', /* glsl */ `
        #include <aomap_fragment>
        float aoCrevice = pow(clamp(vSdfAO, 0.08, 1.0), 1.35);
        reflectedLight.indirectDiffuse *= aoCrevice;
        reflectedLight.indirectSpecular *= aoCrevice;
        reflectedLight.directDiffuse *= mix(0.32, 1.0, aoCrevice);
      `)
      .replace('#include <lights_fragment_end>', /* glsl */ `
        #include <lights_fragment_end>
        if (uUnderwaterMode > 0.01) {
          vec3 nW = normalize(vWorldNormal);
          float upDot = clamp(dot(nW, normalize(vec3(uSunDir.x, max(uSunDir.y, 0.25), uSunDir.z))), 0.0, 1.0);
          float c1 = causticPattern(vWorldPos.xz * 0.42, uTime * 0.85);
          float c2 = causticPattern(vWorldPos.xz * 0.78 + vec2(3.1, -1.7), uTime * 1.15);
          float cNet = (c1 * 0.6 + c2 * 0.6) * upDot * clamp(vSdfAO, 0.15, 1.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.55, 0.92, 1.0) * cNet * uCausticStrength * uUnderwaterMode;
        }
      `)
      .replace('#include <fog_fragment>', /* glsl */ `
        if (uUnderwaterMode > 0.01) {
          float dist = length(vWorldPos - cameraPosition);
          float ext = 1.0 - exp(-dist * 0.0042 * uUnderwaterMode);
          vec3 clearWaterTint = vec3(0.035, 0.165, 0.245);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, clearWaterTint, ext * 0.65);
        }
      `);
  };
  return mat;
}

export function createGalleryFloorMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.08
  });

  mat.customProgramCacheKey = () => 'rock2-showcase-floor-v14';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
      `)
      .replace('#include <worldpos_vertex>', /* glsl */ `
        #include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        ${STUDIO_NOISE_GLSL}
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        float grain = fbm3(vWorldPos * 0.85);
        vec2 grid = abs(fract(vWorldPos.xz / 6.0 - 0.5) - 0.5) / max(fwidth(vWorldPos.xz / 6.0), vec2(0.002));
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        vec3 baseSlate = mix(vec3(0.042, 0.048, 0.060), vec3(0.058, 0.066, 0.082), grain);
        vec3 uwFloor = mix(vec3(0.055, 0.085, 0.105), vec3(0.085, 0.125, 0.145), grain);
        vec3 col = mix(baseSlate, uwFloor, uUnderwaterMode);
        col += vec3(0.025, 0.032, 0.042) * line * 0.55;
        float fade = smoothstep(42.0, 118.0, length(vWorldPos.xz));
        vec3 horizonFog = mix(vec3(0.024, 0.028, 0.036), vec3(0.012, 0.068, 0.105), uUnderwaterMode);
        diffuseColor.rgb = mix(col, horizonFog, fade * 0.88);
      `)
      .replace('#include <lights_fragment_end>', /* glsl */ `
        #include <lights_fragment_end>
        if (uUnderwaterMode > 0.01) {
          float c1 = causticPattern(vWorldPos.xz * 0.42, uTime * 0.85);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.5, 0.9, 1.0) * c1 * 0.75 * uCausticStrength * uUnderwaterMode;
        }
      `);
  };
  return mat;
}

export function createStudioDomeMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: sharedUniforms.uSkyTop,
      uHorizonColor: sharedUniforms.uSkyHorizon,
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        float h = smoothstep(-0.15, 0.85, vDir.y);
        vec3 col = mix(uHorizonColor, uTopColor, h);
        float mu = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(mu, 18.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
