import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * Shared GLSL for Level 1 Inverted Underwater Maze (Flat Plain-Stone Phase 1):
 * - Dual-layer domain-warped chromatic caustics projected from the overhead sea ceiling
 * - Clean inverted air-cavity distance optics (air below, ocean above)
 * - Dual vehicle headlights for dark Rock Formation 2.0 cave interiors
 */
export const INVERTED_OCEAN_COMMON_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSurfaceY;
uniform float uCausticIntensity;
uniform float uCausticScale;
uniform float uHazeStrength;
uniform float uStrataContrast;
uniform vec3 uHeadlightPosL;
uniform vec3 uHeadlightPosR;
uniform vec3 uHeadlightDir;
uniform float uHeadlightsOn;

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

float causticLayer(vec2 uv, float t) {
  vec2 p = uv;
  float w1 = sin(p.x * 1.35 + t * 0.85 + sin(p.y * 1.15 - t * 0.62) * 1.35);
  float w2 = sin(p.y * 1.48 - t * 0.74 + sin(p.x * 1.28 + t * 0.53) * 1.25);
  float w3 = sin((p.x * 0.82 - p.y * 0.94) * 1.65 + t * 0.95);
  float ridge1 = 1.0 - abs(w1 + w2 * 0.65) * 0.58;
  float ridge2 = 1.0 - abs(w2 - w3 * 0.70) * 0.58;
  return pow(clamp(ridge1 * ridge2, 0.0, 1.0), 6.8);
}

float causticNet(vec2 uv, float t) {
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  float c1 = causticLayer(uv * 0.42 * uCausticScale, t);
  float c2 = causticLayer((m * uv) * 0.82 * uCausticScale + vec2(4.7, -2.3), t * 1.22 + 3.1);
  return (c1 * 0.62 + c2 * 0.68) * 1.22;
}

vec3 sampleChromaticCaustics(vec3 worldPos, vec3 normal, float shadowFactor, float ao) {
  float upDot = clamp(dot(normal, uSunDir) * 0.78 + 0.22, 0.0, 1.0);
  if (upDot <= 0.001 || shadowFactor <= 0.001 || uCausticIntensity <= 0.001) return vec3(0.0);

  float depthFromSurface = max(uSurfaceY - worldPos.y, 1.0);
  vec2 proj = worldPos.xz + uSunDir.xz / max(uSunDir.y, 0.24) * depthFromSurface;

  float disp = 0.08 * clamp(depthFromSurface * 0.03, 0.35, 1.6);
  float t = uTime * 0.95;
  float r = causticNet(proj + vec2(disp, 0.0), t);
  float g = causticNet(proj, t);
  float b = causticNet(proj - vec2(disp, -disp * 0.6), t);

  float distFade = exp(-max(depthFromSurface - 14.0, 0.0) * 0.0085);
  float mask = upDot * shadowFactor * smoothstep(0.08, 0.52, ao) * distFade;
  return vec3(r * 0.98, g * 1.10, b * 1.20) * mask * uCausticIntensity * 1.25;
}

// Inverted atmosphere: dry crisp air below the sea ceiling -> long sightlines across the 3.4 km basin
vec3 applyInvertedSeaOptics(vec3 surfaceRadiance, vec3 worldPos, vec3 camPos) {
  vec3 toFrag = worldPos - camPos;
  float dist = length(toFrag);
  vec3 viewDir = toFrag / max(dist, 1e-4);

  float hazeK = 0.00155 * max(uHazeStrength, 0.0);
  float fogAmt = 1.0 - exp(-max(dist - 24.0, 0.0) * hazeK);
  fogAmt = clamp(fogAmt, 0.0, 0.90);

  float mu = max(dot(viewDir, uSunDir), 0.0);
  float upGrad = smoothstep(-0.35, 0.72, viewDir.y);

  vec3 abyssMist = vec3(0.015, 0.065, 0.120);
  vec3 horizonMist = vec3(0.038, 0.195, 0.290);
  vec3 hazeCol = mix(abyssMist, horizonMist, upGrad) + vec3(0.11, 0.24, 0.23) * pow(mu, 5.0);

  return mix(surfaceRadiance, hazeCol, fogAmt);
}

vec3 evalSpotLamp(vec3 lampPos, vec3 lampDir, vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float rough) {
  vec3 toL = lampPos - worldPos;
  float dist = length(toL);
  if (dist > 85.0) return vec3(0.0);
  vec3 L = toL / max(dist, 1e-4);
  float spot = smoothstep(0.66, 0.92, dot(-L, normalize(lampDir)));
  if (spot <= 0.001) return vec3(0.0);
  float atten = spot / (1.0 + 0.022 * dist + 0.0024 * dist * dist);
  float ndl = max(dot(normal, L), 0.0);
  vec3 H = normalize(L + viewDir);
  float spec = pow(max(dot(normal, H), 0.0), mix(56.0, 12.0, rough)) * mix(0.22, 0.04, rough);
  vec3 beamCol = vec3(1.90, 1.75, 1.48) * 2.4;
  return (albedo * ndl + spec) * beamCol * atten;
}

vec3 computeVehicleHeadlights(vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float rough) {
  if (uHeadlightsOn < 0.5) return vec3(0.0);
  return evalSpotLamp(uHeadlightPosL, uHeadlightDir, worldPos, normal, viewDir, albedo, rough)
       + evalSpotLamp(uHeadlightPosR, uHeadlightDir, worldPos, normal, viewDir, albedo, rough);
}
`;

const CAUSTIC_SUN_INJECT_FRAG = /* glsl */ `
  vec3 viewDirW = normalize(cameraPosition - vWorldPos);
  vec3 surfN = normalize(vWorldNormal);
  float sunVis = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow dirShadow0 = directionalLightShadows[ 0 ];
    sunVis = receiveShadow ? getShadow( directionalShadowMap[ 0 ], dirShadow0.shadowMapSize, dirShadow0.shadowIntensity, dirShadow0.shadowBias, dirShadow0.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
  #endif
  float occSafe = clamp(vOccVal, 0.08, 1.0);
  vec3 caustics = sampleChromaticCaustics(vWorldPos, surfN, sunVis, occSafe);
  outgoingLight += diffuseColor.rgb * caustics * 1.35;
  outgoingLight += computeVehicleHeadlights(vWorldPos, surfN, viewDirW, diffuseColor.rgb, roughnessFactor);
  outgoingLight = applyInvertedSeaOptics(outgoingLight, vWorldPos, cameraPosition);
`;

/**
 * Clean flat/matte seabed terrain floor material (no busy rock/sand textures, just clean geological form & caustics).
 */
export function createFlatSeabedMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-flat-seabed-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute float aAO;
        attribute float aTrackMask;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
        varying float vTrack;
      `)
      .replace('#include <worldpos_vertex>', /* glsl */ `
        #include <worldpos_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vOccVal = aAO;
        vTrack = aTrackMask;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
        varying float vTrack;
        ${INVERTED_OCEAN_COMMON_GLSL}
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 geoN = normalize(vWorldNormal);
        float ao = clamp(vOccVal, 0.12, 1.0);
        float slopeFlat = smoothstep(0.55, 0.90, geoN.y);
        vec3 trackSand = vec3(0.46, 0.44, 0.37);
        vec3 floorStone = vec3(0.28, 0.31, 0.30);
        vec3 wallStone = vec3(0.21, 0.22, 0.24);
        vec3 baseCol = mix(wallStone, mix(floorStone, trackSand, vTrack * 0.85), slopeFlat);
        diffuseColor.rgb = baseCol * mix(0.42, 1.0, ao);
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}

/**
 * Clean flat/plain-stone Rock Formation 2.0 QEF Dual-Contour Material:
 * Uses the exact baked stone-tone vertex colors (`vertexColors: true`) from `bakeRock2StackQefMesh`
 * with zero procedural stripe textures, plus subtle elevation depth & projected caustics/headlights.
 */
export function createRock2FlatMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.03,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-rock2-flat-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
      `)
      .replace('#include <worldpos_vertex>', /* glsl */ `
        #include <worldpos_vertex>
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vec4 wp = m * vec4(transformed, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(m) * objectNormal);
        vOccVal = clamp(0.32 + 0.68 * smoothstep(-3.0, 14.0, wp.y), 0.16, 1.0);
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
        ${INVERTED_OCEAN_COMMON_GLSL}
      `)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        // Convert Rock Formation 2.0 sRGB vertex albedos to linear space for accurate stone tones
        vec3 srgbCol = clamp(diffuseColor.rgb, vec3(0.02), vec3(1.0));
        vec3 linCol = pow(srgbCol, vec3(2.2));
        float lum = dot(linCol, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(lum), linCol, clamp(uStrataContrast, 0.2, 1.5)) * 0.92;
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}
