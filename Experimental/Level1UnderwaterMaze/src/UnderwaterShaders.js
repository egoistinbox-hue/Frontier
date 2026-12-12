import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * Shared GLSL for Level 1 Underwater Maze (Flat Marine Stone + Physical Water Optics + Day-to-Night):
 * - Physical Beer-Lambert water visibility, optical thickness/density & turbidity scattering
 * - Full Day -> Sunset -> Twilight -> Night (Moonlight & Starlight) lighting continuity
 * - Dual-layer domain-warped chromatic caustics projected from the overhead sea ceiling
 * - Dual vehicle headlights for phreatic caves & midnight underwater canyons
 */
export const INVERTED_OCEAN_COMMON_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uMoonDir;
uniform float uDaylight;
uniform float uTwilight;
uniform float uSurfaceY;
uniform float uCausticIntensity;
uniform float uCausticScale;
uniform float uWaterVisibility;
uniform float uWaterDensity;
uniform float uWaterTurbidity;
uniform float uStrataContrast;
uniform vec3 uHeadlightPosL;
uniform vec3 uHeadlightPosR;
uniform vec3 uHeadlightDir;
uniform float uHeadlightsOn;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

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
    p = rot * p * 2.03 + vec3(7.1, 11.3, 5.7);
    a *= 0.5;
  }
  return v;
}

float causticLayer(vec2 uv, float t) {
  vec2 p = uv;
  float w1 = sin(p.x * 1.35 + t * 0.85 + sin(p.y * 1.15 - t * 0.62) * 1.35);
  float w2 = sin(p.y * 1.48 - t * 0.74 + sin(p.x * 1.28 + t * 0.53) * 1.25);
  float w3 = sin((p.x * 0.82 - p.y * 0.94) * 1.65 + t * 0.95);
  float ridge1 = 1.0 - abs(w1 + w2 * 0.65) * 0.58;
  float ridge2 = 1.0 - abs(w2 - w3 * 0.70) * 0.58;
  return pow(clamp(ridge1 * ridge2, 0.0, 1.0), 6.2);
}

float causticNet(vec2 uv, float t) {
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  float c1 = causticLayer(uv * 0.42 * uCausticScale, t);
  float c2 = causticLayer((m * uv) * 0.82 * uCausticScale + vec2(4.7, -2.3), t * 1.22 + 3.1);
  return (c1 * 0.62 + c2 * 0.68) * 1.22;
}

vec3 sampleChromaticCaustics(vec3 worldPos, vec3 normal, float shadowFactor, float ao) {
  float activeLight = max(uDaylight, 0.05);
  vec3 lightDir = uDaylight > 0.04 ? normalize(vec3(uSunDir.x, max(uSunDir.y, 0.14), uSunDir.z)) : uMoonDir;
  float upDot = clamp(dot(normal, lightDir) * 0.76 + 0.24, 0.0, 1.0);
  if (upDot <= 0.001 || shadowFactor <= 0.001 || uCausticIntensity <= 0.001) return vec3(0.0);

  float depthFromSurface = max(uSurfaceY - worldPos.y, 1.0);
  vec2 proj = worldPos.xz + lightDir.xz / max(lightDir.y, 0.25) * depthFromSurface;

  float disp = 0.075 * clamp(depthFromSurface * 0.03, 0.35, 1.5);
  float t = uTime * 0.92;
  float r = causticNet(proj + vec2(disp, 0.0), t);
  float g = causticNet(proj, t);
  float b = causticNet(proj - vec2(disp, -disp * 0.6), t);

  float densityFade = exp(-max(depthFromSurface - 8.0, 0.0) * (0.008 + 0.012 * uWaterDensity + 0.010 * uWaterTurbidity));
  float mask = upDot * shadowFactor * smoothstep(0.10, 0.54, ao) * densityFade;
  vec3 tint = mix(vec3(0.28, 0.48, 0.82), vec3(0.95, 1.08, 1.18) * uSunColor, uDaylight);
  return vec3(r, g, b) * tint * mask * uCausticIntensity * (0.14 + 1.18 * uDaylight);
}

// Compute ambient water-column scatter color used identically by both distant surfaces and the ocean dome
vec3 computeWaterColumnScatter(vec3 viewDir, float avgDepth) {
  float upGrad = smoothstep(-0.42, 0.78, viewDir.y);

  // Clean turquoise-teal by day, moody slate-amber at dusk, deep pelagic navy at night
  vec3 dayAbyss   = vec3(0.008, 0.052, 0.095);
  vec3 dayShallow = mix(vec3(0.028, 0.255, 0.340), vec3(0.085, 0.310, 0.320), clamp(uWaterTurbidity * 0.65, 0.0, 1.0));
  vec3 duskTint   = vec3(0.16, 0.14, 0.18) * uTwilight;
  vec3 nightAbyss = vec3(0.002, 0.008, 0.020);
  vec3 nightTop   = vec3(0.010, 0.032, 0.068);

  vec3 dayScatter   = mix(dayAbyss, dayShallow, upGrad) + duskTint * (0.35 + 0.65 * upGrad);
  vec3 nightScatter = mix(nightAbyss, nightTop, upGrad);
  vec3 baseScatter  = mix(nightScatter, dayScatter, clamp(uDaylight * 1.12 + uTwilight * 0.25, 0.0, 1.0));

  // Depth-dependent spectral filtering from surface down to camera/fragment
  vec3 depthAtten = exp(-vec3(0.036, 0.014, 0.008) * max(avgDepth, 0.0) * max(uWaterDensity, 0.15) * 0.35);
  baseScatter *= mix(vec3(0.35, 0.55, 0.78), vec3(1.0), depthAtten);

  // Forward scattering halo toward sun or moon
  float sunMu = max(dot(viewDir, normalize(vec3(uSunDir.x, max(uSunDir.y, -0.05), uSunDir.z))), 0.0);
  float moonMu = max(dot(viewDir, uMoonDir), 0.0);
  vec3 sunGlow = mix(vec3(0.10, 0.30, 0.34), vec3(0.34, 0.22, 0.12), uTwilight) * pow(sunMu, 5.0) * uDaylight;
  vec3 moonGlow = vec3(0.04, 0.07, 0.13) * pow(moonMu, 7.0) * (1.0 - uDaylight);

  return baseScatter + (sunGlow + moonGlow) * (0.65 + 0.55 * uWaterTurbidity);
}

// Physical Beer-Lambert visibility, water thickness (optical density) & turbidity scattering
vec3 applyWaterColumnOptics(vec3 surfaceRadiance, vec3 worldPos, vec3 camPos) {
  vec3 toFrag = worldPos - camPos;
  float dist = length(toFrag);
  vec3 viewDir = toFrag / max(dist, 1e-4);

  float visDist = max(uWaterVisibility, 10.0);
  float thickness = max(uWaterDensity, 0.12);
  float turb = max(uWaterTurbidity, 0.0);

  // Beer-Lambert wavelength-selective extinction (red absorbs fastest -> cyan/blue penetrates further)
  // Tuned so default 135m visibility keeps 20-80m canyons crisp while still fading smoothly into the abyss
  float invVis = (1.12 / visDist) * (0.45 + 0.55 * thickness) * (1.0 + 0.55 * turb);
  vec3 sigmaExt = vec3(1.55, 0.85, 0.68) * invVis;
  vec3 transmittance = exp(-sigmaExt * max(dist - 8.0, 0.0));

  float avgDepth = max(uSurfaceY - 0.5 * (worldPos.y + camPos.y), 0.0);
  vec3 scatterCol = computeWaterColumnScatter(viewDir, avgDepth);

  // Subtle vertical Beer-Lambert spectral filtering at depth
  vec3 depthTint = exp(-vec3(0.015, 0.005, 0.003) * max(uSurfaceY - worldPos.y, 0.0) * thickness);
  vec3 filteredSurf = surfaceRadiance * mix(vec3(1.0), depthTint, 0.50);

  return filteredSurf * transmittance + scatterCol * (vec3(1.0) - transmittance);
}

vec3 evalSpotLamp(vec3 lampPos, vec3 lampDir, vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float rough) {
  vec3 toL = lampPos - worldPos;
  float dist = length(toL);
  float maxRange = mix(110.0, 52.0, clamp(uWaterTurbidity * 0.55, 0.0, 0.85));
  if (dist > maxRange) return vec3(0.0);
  vec3 L = toL / max(dist, 1e-4);
  float spot = smoothstep(0.64, 0.93, dot(-L, normalize(lampDir)));
  if (spot <= 0.001) return vec3(0.0);
  float atten = spot / (1.0 + 0.018 * dist + 0.0018 * dist * dist);
  vec3 beamAbsorb = exp(-vec3(0.032, 0.014, 0.010) * dist * max(uWaterDensity, 0.25));
  float ndl = max(dot(normal, L), 0.0);
  vec3 H = normalize(L + viewDir);
  float spec = pow(max(dot(normal, H), 0.0), mix(52.0, 12.0, rough)) * mix(0.24, 0.05, rough);
  vec3 beamCol = vec3(2.15, 1.98, 1.70) * mix(2.2, 3.6, 1.0 - uDaylight);
  return (albedo * ndl + spec) * beamCol * atten * beamAbsorb;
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
  outgoingLight += diffuseColor.rgb * caustics * 1.25;
  outgoingLight += computeVehicleHeadlights(vWorldPos, surfN, viewDirW, diffuseColor.rgb, roughnessFactor);
  outgoingLight = applyWaterColumnOptics(outgoingLight, vWorldPos, cameraPosition);
`;

/**
 * Clean flat/matte seabed floor material (carbonate sand canyon track + marine limestone floor,
 * zero busy textures, crisp caustics & physical water optics).
 */
export function createFlatSeabedMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-flat-seabed-v3';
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
        float ao = clamp(vOccVal, 0.14, 1.0);
        float slopeFlat = smoothstep(0.45, 0.88, geoN.y);
        vec3 trackSand = vec3(0.42, 0.43, 0.39);
        vec3 floorLimestone = vec3(0.28, 0.32, 0.33);
        vec3 wallLimestone = vec3(0.20, 0.24, 0.27);
        vec3 baseCol = mix(wallLimestone, mix(floorLimestone, trackSand, vTrack * 0.82), slopeFlat);
        diffuseColor.rgb = baseCol * mix(0.42, 1.0, ao);
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}

/**
 * Clean flat/matte Rock Formation 2.0 Marine Stone Material:
 * Converts QEF Dual-Contour sRGB vertex albedos to linear space with wet underwater stone roughness,
 * zero procedural cracks/stripes, plus caustics, headlights, and physical water optics.
 */
export function createRock2FlatMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-rock2-flat-v3';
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
        vOccVal = clamp(0.28 + 0.72 * smoothstep(-2.0, 16.0, wp.y), 0.14, 1.0);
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
        vec3 srgbCol = clamp(diffuseColor.rgb, vec3(0.02), vec3(1.0));
        vec3 linCol = pow(srgbCol, vec3(2.2));
        float lum = dot(linCol, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(lum), linCol, clamp(uStrataContrast, 0.2, 1.5)) * 0.88;
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        // Subtle flat-stone micro-normal stone grain (zero textures/stripes, just crisp matte relief)
        {
          float eps = 0.08;
          vec3 p = vWorldPos * 0.85;
          float h0 = vnoise3(p);
          float hx = vnoise3(p + vec3(eps, 0.0, 0.0));
          float hy = vnoise3(p + vec3(0.0, eps, 0.0));
          float hz = vnoise3(p + vec3(0.0, 0.0, eps));
          vec3 gW = vec3(hx - h0, hy - h0, hz - h0) / eps;
          vec3 bumpedW = normalize(vWorldNormal - gW * 0.09);
          normal = normalize((viewMatrix * vec4(bumpedW, 0.0)).xyz);
        }
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}
