import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * Shared GLSL for Level 1 Underwater Maze (Photorealistic Wet Marine Stone + Physical Water Optics):
 * - Rich wet-stone sedimentary strata, mineral pores, sand wave ripples & world-space micro-normal relief
 * - Zero vegetation/coral (pure geological rock, carbonate sand & cave limestone only)
 * - Physical Beer-Lambert water visibility, optical thickness/density & turbidity scattering
 * - Full Day -> Sunset -> Twilight -> Night (Moonlight & Starlight) lighting continuity
 * - Dual-layer domain-warped chromatic caustics + vehicle headlights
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
  for (int i = 0; i < 4; i++) {
    v += a * vnoise3(p);
    p = rot * p * 2.03 + vec3(7.1, 11.3, 5.7);
    a *= 0.5;
  }
  return v;
}

float sandRipplePattern(vec2 xz) {
  float warp = fbm3(vec3(xz * 0.18, 1.7)) * 4.5 + fbm3(vec3(xz * 0.52, 4.1)) * 1.4;
  float r1 = sin(xz.x * 3.1 + xz.y * 1.15 + warp);
  float r2 = sin(xz.x * 2.2 - xz.y * 1.45 + warp * 0.8) * 0.35;
  float patchFade = smoothstep(0.22, 0.78, fbm3(vec3(xz * 0.08, 9.3)));
  return mix(0.5, (r1 + r2) * 0.37 + 0.5, patchFade);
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
  vec3 lightDir = uDaylight > 0.04 ? normalize(vec3(uSunDir.x, max(uSunDir.y, 0.14), uSunDir.z)) : uMoonDir;
  float upDot = clamp(dot(normal, lightDir) * 0.78 + 0.22, 0.0, 1.0);
  if (upDot <= 0.001 || shadowFactor <= 0.001 || uCausticIntensity <= 0.001) return vec3(0.0);

  float depthFromSurface = max(uSurfaceY - worldPos.y, 1.0);
  vec2 proj = worldPos.xz + lightDir.xz / max(lightDir.y, 0.25) * depthFromSurface;

  float disp = 0.075 * clamp(depthFromSurface * 0.03, 0.35, 1.5);
  float t = uTime * 0.92;
  float r = causticNet(proj + vec2(disp, 0.0), t);
  float g = causticNet(proj, t);
  float b = causticNet(proj - vec2(disp, -disp * 0.6), t);

  float densityFade = exp(-max(depthFromSurface - 8.0, 0.0) * (0.009 + 0.012 * uWaterDensity + 0.010 * uWaterTurbidity));
  float mask = upDot * shadowFactor * smoothstep(0.12, 0.56, ao) * densityFade;
  vec3 tint = mix(vec3(0.24, 0.42, 0.78), vec3(0.92, 1.06, 1.15) * uSunColor, uDaylight);
  return vec3(r, g, b) * tint * mask * uCausticIntensity * (0.12 + 1.05 * uDaylight);
}

// Rich pelagic teal-navy water-column scatter (deep realistic contrast, zero milky white washout)
vec3 computeWaterColumnScatter(vec3 viewDir, float avgDepth) {
  float upGrad = smoothstep(-0.45, 0.76, viewDir.y);

  vec3 dayAbyss   = vec3(0.004, 0.028, 0.056);
  vec3 dayShallow = mix(vec3(0.016, 0.165, 0.238), vec3(0.055, 0.215, 0.225), clamp(uWaterTurbidity * 0.65, 0.0, 1.0));
  vec3 duskTint   = vec3(0.12, 0.10, 0.14) * uTwilight;
  vec3 nightAbyss = vec3(0.002, 0.007, 0.018);
  vec3 nightTop   = vec3(0.008, 0.026, 0.058);

  vec3 dayScatter   = mix(dayAbyss, dayShallow, upGrad) + duskTint * (0.35 + 0.65 * upGrad);
  vec3 nightScatter = mix(nightAbyss, nightTop, upGrad);
  vec3 baseScatter  = mix(nightScatter, dayScatter, clamp(uDaylight * 1.12 + uTwilight * 0.25, 0.0, 1.0));

  vec3 depthAtten = exp(-vec3(0.036, 0.014, 0.008) * max(avgDepth, 0.0) * max(uWaterDensity, 0.15) * 0.35);
  baseScatter *= mix(vec3(0.32, 0.52, 0.76), vec3(1.0), depthAtten);

  float sunMu = max(dot(viewDir, normalize(vec3(uSunDir.x, max(uSunDir.y, -0.05), uSunDir.z))), 0.0);
  float moonMu = max(dot(viewDir, uMoonDir), 0.0);
  vec3 sunGlow = mix(vec3(0.05, 0.19, 0.24), vec3(0.24, 0.14, 0.08), uTwilight) * pow(sunMu, 6.0) * uDaylight;
  vec3 moonGlow = vec3(0.03, 0.06, 0.11) * pow(moonMu, 7.0) * (1.0 - uDaylight);

  return baseScatter + (sunGlow + moonGlow) * (0.55 + 0.45 * uWaterTurbidity);
}

// Physical Beer-Lambert visibility, water thickness (optical density) & turbidity scattering
vec3 applyWaterColumnOptics(vec3 surfaceRadiance, vec3 worldPos, vec3 camPos) {
  vec3 toFrag = worldPos - camPos;
  float dist = length(toFrag);
  vec3 viewDir = toFrag / max(dist, 1e-4);

  float visDist = max(uWaterVisibility, 10.0);
  float thickness = max(uWaterDensity, 0.12);
  float turb = max(uWaterTurbidity, 0.0);

  float invVis = (1.15 / visDist) * (0.45 + 0.55 * thickness) * (1.0 + 0.55 * turb);
  vec3 sigmaExt = vec3(1.58, 0.86, 0.68) * invVis;
  vec3 transmittance = exp(-sigmaExt * max(dist - 6.0, 0.0));

  float avgDepth = max(uSurfaceY - 0.5 * (worldPos.y + camPos.y), 0.0);
  vec3 scatterCol = computeWaterColumnScatter(viewDir, avgDepth);

  vec3 depthTint = exp(-vec3(0.018, 0.006, 0.003) * max(uSurfaceY - worldPos.y, 0.0) * thickness);
  vec3 filteredSurf = surfaceRadiance * mix(vec3(1.0), depthTint, 0.52);

  return filteredSurf * transmittance + scatterCol * (vec3(1.0) - transmittance);
}

vec3 evalSpotLamp(vec3 lampPos, vec3 lampDir, vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float rough) {
  vec3 toL = lampPos - worldPos;
  float dist = length(toL);
  float maxRange = mix(115.0, 52.0, clamp(uWaterTurbidity * 0.55, 0.0, 0.85));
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

const UNDERWATER_LIGHTS_END_GLSL = /* glsl */ `
  #include <lights_fragment_end>
  {
    float sunVis = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      DirectionalLightShadow dirShadow0 = directionalLightShadows[ 0 ];
      sunVis = receiveShadow ? getShadow( directionalShadowMap[ 0 ], dirShadow0.shadowMapSize, dirShadow0.shadowIntensity, dirShadow0.shadowBias, dirShadow0.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
    #endif
    float waterDepth = max(uSurfaceY - vWorldPos.y, 0.5);
    vec3 sunDepthFilter = exp(-vec3(0.048, 0.013, 0.007) * waterDepth * 0.36 * max(uWaterDensity, 0.25));
    reflectedLight.directDiffuse *= sunDepthFilter;
    reflectedLight.directSpecular *= sunDepthFilter;

    vec3 surfN = normalize((inverse(viewMatrix) * vec4(normal, 0.0)).xyz);
    vec3 viewDirW = normalize(cameraPosition - vWorldPos);
    float occSafe = clamp(vOccVal, 0.08, 1.0);
    vec3 caustics = sampleChromaticCaustics(vWorldPos, surfN, sunVis, occSafe);
    reflectedLight.directDiffuse += diffuseColor.rgb * caustics * sunDepthFilter * 1.15;
    reflectedLight.directDiffuse += computeVehicleHeadlights(vWorldPos, surfN, viewDirW, diffuseColor.rgb, roughnessFactor);
  }
`;

/**
 * Photorealistic Seabed Floor & Stratified Bedrock Canyon Slope Material:
 * - Rippled carbonate reef sand on canyon tracks (with real ripple normal relief & sand grain)
 * - Stratified porous dark marine limestone/basalt on steep canyon slopes (pure geology, no vegetation)
 * - Deep SDF ambient occlusion in crevices + depth-filtered sunlight + caustics + headlights
 */
export function createFlatSeabedMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-photoreal-seabed-v11';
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
        float vSandMask;
        ${INVERTED_OCEAN_COMMON_GLSL}
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 geoN = normalize(vWorldNormal);
        float ao = clamp(vOccVal, 0.08, 1.0);
        float upSlope = clamp(geoN.y, 0.0, 1.0);
        float noiseBreak = fbm3(vWorldPos * 0.16);
        float sandMask = smoothstep(0.62, 0.88, upSlope + (noiseBreak - 0.5) * 0.22) * mix(0.28, 1.0, vTrack);
        vSandMask = sandMask;

        // Fine organic carbonate sand with subtle mineral grain
        float ripple = sandRipplePattern(vWorldPos.xz);
        float grain = vnoise3(vWorldPos * 14.0);
        float sandMacro = fbm3(vWorldPos * 0.07);
        vec3 sandLight = vec3(0.41, 0.42, 0.39);
        vec3 sandTrough = vec3(0.33, 0.35, 0.33);
        vec3 sandCol = mix(sandTrough, sandLight, ripple) * (0.90 + 0.18 * grain) * (0.88 + 0.22 * sandMacro);

        // Stratified porous marine limestone & dark basaltic canyon wall bedrock
        float rockMacro = fbm3(vWorldPos * 0.09);
        float rockPores = fbm3(vWorldPos * 1.15);
        float strata = sin(vWorldPos.y * 1.35 + rockMacro * 4.5) * 0.5 + 0.5;
        vec3 wallCol = mix(vec3(0.11, 0.14, 0.16), vec3(0.24, 0.26, 0.25), rockMacro);
        wallCol = mix(wallCol, vec3(0.06, 0.08, 0.10), (1.0 - strata) * 0.46);
        wallCol *= (0.70 + 0.54 * rockPores);

        diffuseColor.rgb = mix(wallCol, sandCol, sandMask);
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(0.88, 0.74, vSandMask);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        {
          float eps = 0.05;
          vec3 p = vWorldPos;
          float h0 = mix(fbm3(p * 1.35) * 0.72, sandRipplePattern(p.xz) * 0.08, vSandMask);
          float hx = mix(fbm3((p + vec3(eps, 0.0, 0.0)) * 1.35) * 0.72, sandRipplePattern(p.xz + vec2(eps, 0.0)) * 0.08, vSandMask);
          float hy = fbm3((p + vec3(0.0, eps, 0.0)) * 1.35) * 0.72 * (1.0 - vSandMask);
          float hz = mix(fbm3((p + vec3(0.0, 0.0, eps)) * 1.35) * 0.72, sandRipplePattern(p.xz + vec2(0.0, eps)) * 0.08, vSandMask);
          vec3 gradW = vec3(hx - h0, hy - h0, hz - h0) / eps;
          vec3 bumpedW = normalize(vWorldNormal - gradW * 0.28);
          normal = normalize((viewMatrix * vec4(bumpedW, 0.0)).xyz);
        }
      `)
      .replace('#include <aomap_fragment>', /* glsl */ `
        #include <aomap_fragment>
        float sdfAO = clamp(vOccVal, 0.08, 1.0);
        reflectedLight.indirectDiffuse *= sdfAO;
        reflectedLight.indirectSpecular *= sdfAO;
      `)
      .replace('#include <lights_fragment_end>', UNDERWATER_LIGHTS_END_GLSL)
      .replace('#include <fog_fragment>', /* glsl */ `
        gl_FragColor.rgb = applyWaterColumnOptics(gl_FragColor.rgb, vWorldPos, cameraPosition);
      `);
  };
  return mat;
}

/**
 * Photorealistic Wet Marine Stone Material for Rock Formation 2.0 Cliffs, Boulders, Arches & Caves:
 * - Preserves QEF Dual-Contour vertex albedos & crevices, lowers wet-stone albedo (0.58x)
 * - Adds 3D triplanar rock grain, bedding strata bands, mineral pore pitting, and crisp 0.32 micro-normal relief
 * - Zero coral/vegetation, strong real-time AO & depth-filtered underwater shading
 */
export function createRock2FlatMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-photoreal-rock2-v11';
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
        vOccVal = clamp(0.24 + 0.76 * smoothstep(-2.0, 14.0, wp.y), 0.12, 1.0);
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
        // Harmonize warm dry stone tones into cool wet submarine limestone/slate/basalt
        vec3 marineTone = mix(linCol, vec3(lum) * vec3(0.86, 0.96, 1.00), 0.44);
        vec3 baseStone = mix(vec3(lum), marineTone, clamp(uStrataContrast, 0.2, 1.5));

        // 3D mineral pore grain, sedimentary bedding strata & marine patina (pure stone, zero plant color)
        float macro = fbm3(vWorldPos * 0.14);
        float pores = fbm3(vWorldPos * 1.75);
        float strata = sin(vWorldPos.y * 1.42 + macro * 4.2) * 0.5 + 0.5;
        float creviceShade = mix(0.62, 1.10, pores) * mix(0.76, 1.06, strata);

        // Wet submerged stone has lower diffuse reflectance matching dark wet marine canyon bedrock
        diffuseColor.rgb = baseStone * creviceShade * 0.34;
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        {
          float eps = 0.045;
          vec3 p = vWorldPos * 1.65;
          float h0 = fbm3(p);
          float hx = fbm3(p + vec3(eps, 0.0, 0.0));
          float hy = fbm3(p + vec3(0.0, eps, 0.0));
          float hz = fbm3(p + vec3(0.0, 0.0, eps));
          vec3 gW = vec3(hx - h0, hy - h0, hz - h0) / eps;
          vec3 bumpedW = normalize(vWorldNormal - gW * 0.24);
          normal = normalize((viewMatrix * vec4(bumpedW, 0.0)).xyz);
        }
      `)
      .replace('#include <aomap_fragment>', /* glsl */ `
        #include <aomap_fragment>
        float sdfAO = clamp(vOccVal, 0.12, 1.0);
        reflectedLight.indirectDiffuse *= sdfAO;
        reflectedLight.indirectSpecular *= sdfAO;
      `)
      .replace('#include <lights_fragment_end>', UNDERWATER_LIGHTS_END_GLSL)
      .replace('#include <fog_fragment>', /* glsl */ `
        gl_FragColor.rgb = applyWaterColumnOptics(gl_FragColor.rgb, vWorldPos, cameraPosition);
      `);
  };
  return mat;
}
