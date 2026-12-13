import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

export const SUBSEA_STONE_VS = /* glsl */ `
  attribute float aAO;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColor;
  varying float vAO;

  void main() {
    #ifdef USE_INSTANCING
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
    #endif
    vWorldPos = wp.xyz;
    vColor = color;
    vAO = aAO;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SUBSEA_STONE_FS = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uGroundColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uFogStartOffset;
  uniform float uCausticTime;
  uniform float uUnderwaterMode;
  uniform float uSedimentAmount;
  uniform vec3 uSedimentColor;
  uniform vec3 uRockTint;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vColor;
  varying float vAO;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.05 + vec3(13.7, 7.3, 19.1);
      a *= 0.5;
    }
    return v;
  }

  float causticPattern(vec2 uv, float t) {
    vec2 p = uv * 0.42;
    float c1 = sin(p.x * 2.1 + t * 0.72 + sin(p.y * 1.9 - t * 0.55));
    float c2 = sin(p.y * 2.4 - t * 0.61 + sin(p.x * 2.2 + t * 0.48));
    float c3 = sin((p.x + p.y) * 1.7 + t * 0.52);
    float w = abs(c1 * c2 + c3 * 0.35);
    return pow(clamp(1.0 - w * 0.65, 0.0, 1.0), 4.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Multi-scale mineral grain, vesicular pores, & fine marine micro-relief
    float grainCoarse = fbm3(vWorldPos * 1.15);
    float grainMid = fbm3(vWorldPos * 3.8);
    float grainFine = noise3(vWorldPos * 14.5);
    float pores = smoothstep(0.64, 0.86, noise3(vWorldPos * 9.5));

    // Perturb normal subtly via screen-space derivatives of procedural mineral field
    float bumpScalar = (grainMid - 0.5) * 0.45 + (grainFine - 0.5) * 0.32 - pores * 0.18;
    vec3 dpdx = dFdx(vWorldPos);
    vec3 dpdy = dFdy(vWorldPos);
    float dbdx = dFdx(bumpScalar);
    float dbdy = dFdy(bumpScalar);
    vec3 r1 = cross(dpdy, N);
    vec3 r2 = cross(N, dpdx);
    float det = dot(dpdx, r1);
    if (abs(det) > 1e-6) {
      vec3 surfGrad = sign(det) * (dbdx * r1 + dbdy * r2);
      N = normalize(N - surfGrad * 0.34);
    }

    // Wet subsea rock albedo modulation: keep fractures dark, mineral faces rich
    float ao = clamp(vAO, 0.06, 1.0);
    float crevice = pow(ao, 1.85);

    vec3 rockBase = vColor * uRockTint * (0.68 + grainCoarse * 0.36 + (grainFine - 0.5) * 0.14);
    rockBase *= mix(0.66, 1.02, clamp(1.0 - pores * 0.55, 0.0, 1.0));

    // Upward-facing pelagic silt / carbonate sediment dusting (selective to flat tops & hollows!)
    float upBias = clamp(N.y, 0.0, 1.0);
    float sedNoise = fbm3(vWorldPos * 0.95 + vec3(4.2, 0.0, 7.1));
    float sedMask = smoothstep(0.64, 0.92, upBias + (sedNoise - 0.50) * 0.28)
                  * smoothstep(0.45, 0.88, ao)
                  * clamp(uSedimentAmount, 0.0, 1.0);
    // Light silt collar right at seabed sand contact
    float skirtDust = (1.0 - smoothstep(0.0, 0.75, max(vWorldPos.y, 0.0))) * smoothstep(0.25, 0.80, upBias) * 0.48;
    float totalSed = clamp(max(sedMask, skirtDust * uSedimentAmount), 0.0, 0.85);

    vec3 albedo = mix(rockBase, uSedimentColor * (0.86 + grainFine * 0.16), totalSed);

    // Subtle dark wet mineral sheen on exposed rock (less on sediment)
    vec3 H = normalize(L + V);
    float ndl = max(dot(N, L), 0.0);
    float specPower = mix(34.0, 10.0, totalSed);
    float specAmp = mix(0.16, 0.02, totalSed) * smoothstep(0.30, 0.85, ao);
    float spec = pow(max(dot(N, H), 0.0), specPower) * specAmp * ndl;

    // Key sun + underwater sky/seabed hemisphere bounce + back rim for silhouette clarity
    float hemi = 0.5 + 0.5 * N.y;
    vec3 skyBounce = mix(uGroundColor, uSkyColor, hemi);
    vec3 ambient = albedo * skyBounce * mix(0.22, 0.92, crevice);

    // Soft wrap fill from opposite azimuth so overhangs/undercuts remain readable
    vec3 fillDir = normalize(vec3(-L.x, 0.32, -L.z));
    float fillNdl = max(dot(N, fillDir), 0.0);
    vec3 fill = albedo * uSkyColor * fillNdl * 0.22 * crevice;

    // Solar caustics on upward surfaces when in clear subsea mode
    float caustic = 0.0;
    if (uUnderwaterMode > 0.5) {
      float c = causticPattern(vWorldPos.xz + vWorldPos.y * 0.16, uCausticTime);
      caustic = c * smoothstep(0.18, 0.85, N.y) * smoothstep(0.40, 0.92, ao) * 0.24;
    }

    vec3 direct = (albedo * (1.0 / 3.14159265) * 2.85 + vec3(spec)) * uSunColor * ndl;
    vec3 lit = ambient + fill + direct + albedo * uSunColor * caustic;

    // Gentle distance water depth tint (keeps foreground rock crystal-clear, fades distant horizon smoothly)
    float dist = length(cameraPosition - vWorldPos);
    float fogStart = (uUnderwaterMode > 0.5 ? 18.0 : 50.0) + uFogStartOffset;
    float fogSpan = max(dist - fogStart, 0.0);
    float fogAmt = 1.0 - exp(-fogSpan * uFogDensity);
    float heightClear = smoothstep(-2.0, 16.0, vWorldPos.y);
    float horizonFog = clamp(fogAmt * mix(1.0, 0.78, heightClear), 0.0, 0.94);
    vec3 col = mix(lit, uFogColor, horizonFog);

    // Filmic tone-map & gamma
    col = col / (col + vec3(0.88));
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const SEABED_VS = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vElevation;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vElevation = position.y;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SEABED_FS = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uFogStartOffset;
  uniform float uCausticTime;
  uniform float uUnderwaterMode;
  uniform vec3 uSandLight;
  uniform vec3 uSandDark;
  uniform float uSandMode; // 0 = volcanic pelagic silt/basalt gravel, 1 = carbonate reef sand

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vElevation;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  float causticPattern(vec2 uv, float t) {
    vec2 p = uv * 0.42;
    float c1 = sin(p.x * 2.1 + t * 0.72 + sin(p.y * 1.9 - t * 0.55));
    float c2 = sin(p.y * 2.4 - t * 0.61 + sin(p.x * 2.2 + t * 0.48));
    float w = abs(c1 * c2);
    return pow(clamp(1.0 - w * 0.7, 0.0, 1.0), 4.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec2 p = vWorldPos.xz;

    // Fine current sand ripples + scattered dark volcanic/coral shell grit
    float ripplePhase = p.x * 2.2 + p.y * 0.75 + fbm2(p * 0.35) * 3.8;
    float ripple = sin(ripplePhase) * 0.5 + 0.5;
    float grain = noise2(p * 18.0);
    float grit = smoothstep(0.72, 0.92, noise2(p * 5.4));
    float patchVar = fbm2(p * 0.24);

    // Perturb seabed normal with ripple gradient
    float rDeriv = cos(ripplePhase) * 0.08 + (grain - 0.5) * 0.04;
    N = normalize(N + vec3(rDeriv, 0.0, rDeriv * 0.35));

    vec3 sandCol = mix(uSandDark, uSandLight, clamp(patchVar * 0.65 + ripple * 0.28 + (grain - 0.5) * 0.12, 0.0, 1.0));
    // Dark basalt/coral gravel flecks in troughs & near rock mound
    vec3 gravelCol = mix(vec3(0.10, 0.11, 0.12), vec3(0.24, 0.23, 0.20), uSandMode);
    sandCol = mix(sandCol, gravelCol, grit * mix(0.45, 0.22, uSandMode));

    // Gentle AO darkening around center rock contact footprint
    float rDist = length(p);
    float contactAO = mix(0.78, 1.0, smoothstep(1.2, 6.2, rDist));

    vec3 L = normalize(uSunDir);
    float ndl = max(dot(N, L), 0.0);
    float caustic = uUnderwaterMode > 0.5 ? causticPattern(p, uCausticTime) * 0.32 : 0.0;

    vec3 lit = sandCol * contactAO * (uSkyColor * 0.42 + uSunColor * (ndl * 0.85 + caustic));

    float dist = length(cameraPosition - vWorldPos);
    float fogStart = (uUnderwaterMode > 0.5 ? 16.0 : 45.0) + uFogStartOffset;
    float fogSpan = max(dist - fogStart, 0.0);
    float fogAmt = 1.0 - exp(-fogSpan * max(uFogDensity, 0.022));
    float farHorizon = smoothstep(55.0 + uFogStartOffset, 145.0 + uFogStartOffset, dist);
    vec3 col = mix(lit, uFogColor, clamp(max(fogAmt, farHorizon), 0.0, 1.0));

    col = col / (col + vec3(0.88));
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const SUBSEA_DOME_VS = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SUBSEA_DOME_FS = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uNadirColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uUnderwaterMode;

  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float up = clamp(d.y, -1.0, 1.0);
    vec3 col = up >= 0.0
      ? mix(uHorizonColor, uZenithColor, pow(up, 0.58))
      : mix(uHorizonColor, uNadirColor, pow(-up, 0.65));

    // Subtle sunlit pelagic surface glow / Snell's window overhead
    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, uUnderwaterMode > 0.5 ? 7.0 : 28.0) * (uUnderwaterMode > 0.5 ? 0.34 : 0.42);
    col += uSunColor * halo;

    col = col / (col + vec3(0.88));
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSubseaRockMaterial(uniforms, overrides = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: uniforms.uSunDir,
      uSunColor: uniforms.uSunColor,
      uSkyColor: uniforms.uSkyColor,
      uGroundColor: uniforms.uGroundColor,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uFogStartOffset: uniforms.uFogStartOffset || { value: 0.0 },
      uCausticTime: uniforms.uCausticTime,
      uUnderwaterMode: uniforms.uUnderwaterMode,
      uSedimentAmount: { value: overrides.sedimentAmount ?? 0.72 },
      uSedimentColor: { value: (overrides.sedimentColor ?? new THREE.Color('#aca99c')).clone() },
      uRockTint: { value: (overrides.rockTint ?? new THREE.Color('#ffffff')).clone() }
    },
    vertexShader: SUBSEA_STONE_VS,
    fragmentShader: SUBSEA_STONE_FS,
    vertexColors: true,
    extensions: { derivatives: true }
  });
}

export function createSubseaSeabedMaterial(uniforms, overrides = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: uniforms.uSunDir,
      uSunColor: uniforms.uSunColor,
      uSkyColor: uniforms.uSkyColor,
      uFogColor: uniforms.uFogColor,
      uFogDensity: uniforms.uFogDensity,
      uFogStartOffset: uniforms.uFogStartOffset || { value: 0.0 },
      uCausticTime: uniforms.uCausticTime,
      uUnderwaterMode: uniforms.uUnderwaterMode,
      uSandLight: { value: (overrides.sandLight ?? new THREE.Color('#a8a596')).clone() },
      uSandDark: { value: (overrides.sandDark ?? new THREE.Color('#5a6266')).clone() },
      uSandMode: { value: overrides.sandMode ?? 0.5 }
    },
    vertexShader: SEABED_VS,
    fragmentShader: SEABED_FS
  });
}

export function createSubseaDomeMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uZenithColor: uniforms.uZenithColor,
      uHorizonColor: uniforms.uHorizonColor,
      uNadirColor: uniforms.uNadirColor,
      uSunDir: uniforms.uSunDir,
      uSunColor: uniforms.uSunColor,
      uUnderwaterMode: uniforms.uUnderwaterMode
    },
    vertexShader: SUBSEA_DOME_VS,
    fragmentShader: SUBSEA_DOME_FS,
    side: THREE.BackSide,
    depthWrite: false
  });
}
