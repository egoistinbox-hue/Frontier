import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * Shared GLSL for Level 1 Inverted Underwater Maze:
 * - Dual-layer domain-warped chromatic caustics projected from the overhead sea ceiling
 * - Crisp inverted air-cavity distance optics (air below, ocean above)
 * - Dual vehicle headlights for dark cave interiors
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
    p = rot * p * 2.04 + vec3(13.1, 7.7, 3.9);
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
  return pow(clamp(ridge1 * ridge2, 0.0, 1.0), 6.8);
}

float causticNet(vec2 uv, float t) {
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  float c1 = causticLayer(uv * 0.48 * uCausticScale, t);
  float c2 = causticLayer((m * uv) * 0.90 * uCausticScale + vec2(4.7, -2.3), t * 1.22 + 3.1);
  return (c1 * 0.62 + c2 * 0.68) * 1.25;
}

vec3 sampleChromaticCaustics(vec3 worldPos, vec3 normal, float shadowFactor, float ao) {
  float upDot = clamp(dot(normal, uSunDir) * 0.78 + 0.22, 0.0, 1.0);
  if (upDot <= 0.001 || shadowFactor <= 0.001 || uCausticIntensity <= 0.001) return vec3(0.0);

  float depthFromSurface = max(uSurfaceY - worldPos.y, 1.0);
  vec2 proj = worldPos.xz + uSunDir.xz / max(uSunDir.y, 0.24) * depthFromSurface;

  float disp = 0.075 * clamp(depthFromSurface * 0.035, 0.35, 1.5);
  float t = uTime * 0.95;
  float r = causticNet(proj + vec2(disp, 0.0), t);
  float g = causticNet(proj, t);
  float b = causticNet(proj - vec2(disp, -disp * 0.6), t);

  float distFade = exp(-max(depthFromSurface - 10.0, 0.0) * 0.012);
  float mask = upDot * shadowFactor * smoothstep(0.10, 0.58, ao) * distFade;
  return vec3(r * 0.98, g * 1.10, b * 1.20) * mask * uCausticIntensity * 1.35;
}

// Inverted atmosphere: dry crisp air below the sea ceiling -> clean visibility with rich oceanic aerial perspective
vec3 applyInvertedSeaOptics(vec3 surfaceRadiance, vec3 worldPos, vec3 camPos) {
  vec3 toFrag = worldPos - camPos;
  float dist = length(toFrag);
  vec3 viewDir = toFrag / max(dist, 1e-4);

  float hazeK = 0.0042 * max(uHazeStrength, 0.0);
  float fogAmt = 1.0 - exp(-max(dist - 12.0, 0.0) * hazeK);
  fogAmt = clamp(fogAmt, 0.0, 0.88);

  float mu = max(dot(viewDir, uSunDir), 0.0);
  float upGrad = smoothstep(-0.35, 0.72, viewDir.y);

  vec3 abyssMist = vec3(0.014, 0.062, 0.118);
  vec3 horizonMist = vec3(0.036, 0.190, 0.285);
  vec3 hazeCol = mix(abyssMist, horizonMist, upGrad) + vec3(0.12, 0.26, 0.24) * pow(mu, 5.0);

  return mix(surfaceRadiance, hazeCol, fogAmt);
}

vec3 evalSpotLamp(vec3 lampPos, vec3 lampDir, vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float rough) {
  vec3 toL = lampPos - worldPos;
  float dist = length(toL);
  if (dist > 62.0) return vec3(0.0);
  vec3 L = toL / max(dist, 1e-4);
  float spot = smoothstep(0.70, 0.94, dot(-L, normalize(lampDir)));
  if (spot <= 0.001) return vec3(0.0);
  float atten = spot / (1.0 + 0.032 * dist + 0.0045 * dist * dist);
  float ndl = max(dot(normal, L), 0.0);
  vec3 H = normalize(L + viewDir);
  float spec = pow(max(dot(normal, H), 0.0), mix(72.0, 12.0, rough)) * mix(0.28, 0.04, rough);
  vec3 beamCol = vec3(1.85, 1.72, 1.45) * 2.2;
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
  float occSafe = clamp(vOccVal, 0.06, 1.0);
  vec3 caustics = sampleChromaticCaustics(vWorldPos, surfN, sunVis, occSafe);
  outgoingLight += diffuseColor.rgb * caustics * 1.45;
  outgoingLight += computeVehicleHeadlights(vWorldPos, surfN, viewDirW, diffuseColor.rgb, roughnessFactor);
  outgoingLight = applyInvertedSeaOptics(outgoingLight, vWorldPos, cameraPosition);
`;

export function createInvertedTerrainMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-underwater-terrain-v1';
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

        float sandRipplePattern(vec2 xz) {
          vec2 p = xz * 1.45;
          float warp = fbm3(vec3(xz * 0.14, 1.7)) * 2.2;
          float r1 = sin(p.x * 2.1 + p.y * 0.65 + warp);
          float r2 = sin(p.x * 1.7 - p.y * 1.05 + warp * 0.75) * 0.35;
          return (r1 + r2) * 0.5 + 0.5;
        }
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 geoN = normalize(vWorldNormal);
        float ao = clamp(vOccVal, 0.06, 1.0);
        float upSlope = clamp(geoN.y, 0.0, 1.0);
        float macro = fbm3(vWorldPos * 0.12);
        float detail = fbm3(vWorldPos * 1.25);

        // Pale carbonate reef sand on gentle canyon floors & weaving tracks; golden-karst cliff walls elsewhere
        float sandMask = smoothstep(0.68, 0.90, upSlope + (macro - 0.5) * 0.18 + vTrack * 0.16);
        vSandMask = sandMask;

        float ripple = sandRipplePattern(vWorldPos.xz);
        vec3 sandBright = vec3(0.45, 0.47, 0.39);
        vec3 sandDark = vec3(0.19, 0.26, 0.26);
        vec3 sandCol = mix(sandDark, sandBright, ripple) * (0.92 + 0.15 * vnoise3(vWorldPos * 14.0));

        // Stratified golden sandstone & deep abyssal slate-limestone (referencing Images #4 & #5)
        float strataWave = sin(vWorldPos.y * 1.35 + macro * 4.2 + fbm3(vWorldPos * 0.45) * 1.6) * 0.5 + 0.5;
        float strataSharp = mix(0.5, strataWave, clamp(uStrataContrast, 0.0, 1.6));
        vec3 cliffDark = vec3(0.055, 0.105, 0.165);
        vec3 cliffWarm = vec3(0.42, 0.32, 0.20);
        vec3 cliffShelf = vec3(0.22, 0.27, 0.27);
        vec3 rockCol = mix(cliffDark, cliffWarm, strataSharp);
        rockCol = mix(rockCol, cliffShelf, smoothstep(0.35, 0.78, detail) * 0.42);

        // Crustose coralline pink/magenta encrustation on sunlit reef ledges
        float algae = smoothstep(0.50, 0.74, fbm3(vWorldPos * 0.36 + vec3(5.2, 2.1, -3.4)));
        float sunlit = smoothstep(0.28, 0.72, ao) * smoothstep(-4.0, 10.0, vWorldPos.y);
        rockCol = mix(rockCol, vec3(0.54, 0.16, 0.32), algae * sunlit * 0.52);

        // Subtle track guide warmth on the woven road sand
        sandCol = mix(sandCol, vec3(0.50, 0.48, 0.38), vTrack * 0.28);

        diffuseColor.rgb = mix(rockCol, sandCol, sandMask) * mix(0.32, 1.0, ao);
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(0.86, 0.66, vSandMask);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        {
          float eps = 0.04;
          vec3 p = vWorldPos;
          float h0 = mix(fbm3(p * 1.8) * 0.55, sandRipplePattern(p.xz) * 0.20, vSandMask);
          float hx = mix(fbm3((p + vec3(eps,0,0)) * 1.8) * 0.55, sandRipplePattern(p.xz + vec2(eps,0)) * 0.20, vSandMask);
          float hz = mix(fbm3((p + vec3(0,0,eps)) * 1.8) * 0.55, sandRipplePattern(p.xz + vec2(0,eps)) * 0.20, vSandMask);
          float hy = fbm3((p + vec3(0,eps,0)) * 1.8) * 0.55 * (1.0 - vSandMask);
          vec3 gradW = vec3(hx - h0, hy - h0, hz - h0) / eps;
          vec3 bumped = normalize(vWorldNormal - gradW * 0.32);
          normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);
        }
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}

export function createRockFormationMaterial(sharedUniforms) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04,
    side: THREE.FrontSide
  });

  mat.customProgramCacheKey = () => 'inv-rock2-strata-v1';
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
        vOccVal = clamp(0.35 + 0.65 * smoothstep(-4.0, 12.0, wp.y), 0.18, 1.0);
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
        ${INVERTED_OCEAN_COMMON_GLSL}
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 geoN = normalize(vWorldNormal);
        float macro = fbm3(vWorldPos * 0.15);
        float fine = fbm3(vWorldPos * 1.45);
        float strata = sin(vWorldPos.y * 1.75 + macro * 3.8 + fine * 1.1) * 0.5 + 0.5;
        float bed = mix(0.5, smoothstep(0.20, 0.82, strata), clamp(uStrataContrast, 0.0, 1.6));

        vec3 slate = vec3(0.08, 0.13, 0.19);
        vec3 amber = vec3(0.46, 0.33, 0.20);
        vec3 cream = vec3(0.34, 0.38, 0.35);
        vec3 col = mix(slate, amber, bed);
        col = mix(col, cream, smoothstep(0.65, 0.95, geoN.y) * 0.35);

        // Magenta/plum cave coralline encrustation on arches & ledges (Image #3 & #5)
        float coralline = smoothstep(0.52, 0.76, fbm3(vWorldPos * 0.34 + vec3(-4.1, 1.8, 9.3)));
        col = mix(col, vec3(0.56, 0.22, 0.42), coralline * 0.46);
        col *= (0.76 + 0.42 * fine);
        diffuseColor.rgb = col;
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        {
          float eps = 0.035;
          vec3 p = vWorldPos * 1.65;
          float b0 = fbm3(p);
          float bx = fbm3(p + vec3(eps * 1.65, 0, 0));
          float by = fbm3(p + vec3(0, eps * 1.65, 0));
          float bz = fbm3(p + vec3(0, 0, eps * 1.65));
          vec3 grad = vec3(bx - b0, by - b0, bz - b0) / eps;
          vec3 wN = normalize(vWorldNormal - grad * 0.24);
          normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
        }
      `)
      .replace('#include <opaque_fragment>', `${CAUSTIC_SUN_INJECT_FRAG}\n#include <opaque_fragment>`);
  };
  return mat;
}

export function createCoralReefMaterial(sharedUniforms, options = {}) {
  const { roughness = 0.58, emissiveGlow = 0.16, doubleSided = true } = options;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness,
    metalness: 0.04,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide
  });

  mat.customProgramCacheKey = () => `inv-coral-${roughness}-${emissiveGlow}`;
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
        vOccVal = 0.82;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vOccVal;
        ${INVERTED_OCEAN_COMMON_GLSL}
      `)
      .replace('#include <map_fragment>', /* glsl */ `
        float pores = vnoise3(vWorldPos * 9.5);
        diffuseColor.rgb *= (0.84 + 0.30 * pores);
      `)
      .replace('#include <opaque_fragment>', /* glsl */ `
        vec3 nW = normalize(vWorldNormal);
        float backLit = pow(clamp(dot(normalize(cameraPosition - vWorldPos), -uSunDir), 0.0, 1.0), 2.5);
        outgoingLight += diffuseColor.rgb * (${emissiveGlow.toFixed(2)} + 0.32 * backLit);
        ${CAUSTIC_SUN_INJECT_FRAG}
        #include <opaque_fragment>
      `);
  };
  return mat;
}
