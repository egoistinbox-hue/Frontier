import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

const COMMON_GLSL = /* glsl */ `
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

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
          mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
          mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(11.3, 7.1, 17.7);
      a *= 0.5;
    }
    return v;
  }

  float ridged3(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
      v += a * n * n;
      p = p * 2.12 + vec3(5.7, 13.1, 9.4);
      a *= 0.5;
    }
    return v;
  }

  float lightShaftIntensity(vec3 wp, vec3 shaftOrigin, vec3 shaftDir, float shaftRadius) {
    vec3 rel = wp - shaftOrigin;
    float proj = dot(rel, shaftDir);
    if (proj < -1.0) return 0.0;
    vec3 perp = rel - shaftDir * proj;
    float d = length(perp);
    float spread = shaftRadius + max(proj, 0.0) * 0.28;
    float radial = 1.0 - smoothstep(spread * 0.16, spread, d);
    return radial * smoothstep(-1.0, 2.0, proj);
  }

  vec3 thinFilmSilkShift(float cosTheta, float phaseOffset) {
    float opd = 2.6 * sqrt(max(0.05, 1.0 - cosTheta * cosTheta * 0.42)) + phaseOffset;
    return 0.5 + 0.5 * cos(opd * 4.0 + vec3(0.0, 2.05, 4.18));
  }
`;

/**
 * Pure 3D Geometric Silk Strand Shader:
 * - Screen-space minimum width clamping + energy-conserving coverage alpha eliminates dotted pixel breakup!
 * - Supports both crisp sub-millimeter fibers (thickness <= 1.0) and wide soft gossamer veil strands (thickness > 1.0)
 *   so thousands of real 3D ribbons optically fuse into milky, velvety spun-silk clouds and continuous membranes.
 */
export function createSilkStrandMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSilkColor: { value: new THREE.Color('#f5f7fb') },
      uDustColor: { value: new THREE.Color('#c9bda8') }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aStrandDir;
      attribute vec4 aStrandMeta; // x=u(0..1), y=pinWeight(0..1), z=thickness(0.04..1 crisp, >1.0 gossamer veil), w=seed
      attribute float aRibbonSide;

      uniform float uTime;
      uniform float uWindAmp;
      uniform float uThicknessScale;

      varying vec3 vWorldPos;
      varying vec3 vTangent;
      varying vec4 vMeta;
      varying float vEdge;
      varying float vCoverage;

      void main() {
        vec3 basePos = position;
        float pin = aStrandMeta.y;
        float seed = aStrandMeta.w;

        float flutter = sin(uTime * 1.9 + seed * 17.3 + basePos.x * 1.4 + basePos.z * 1.1) * 0.65
                      + sin(uTime * 4.2 + seed * 31.7 + basePos.y * 2.3) * 0.35;
        float gust = 0.6 + 0.4 * sin(uTime * 0.55 + basePos.x * 0.35);
        vec3 windDisp = vec3(1.0, 0.20, 0.70) * (flutter * gust * uWindAmp * pin * 0.028);

        vec4 wp = modelMatrix * vec4(basePos + windDisp, 1.0);
        vec3 tWorld = normalize(mat3(modelMatrix) * aStrandDir);

        vec3 viewDir = normalize(cameraPosition - wp.xyz);
        vec3 sideVec = cross(viewDir, tWorld);
        float sideLen = length(sideVec);
        sideVec = sideLen > 1e-4 ? (sideVec / sideLen) : vec3(0.0, 1.0, 0.0);

        float dist = length(cameraPosition - wp.xyz);
        float isVeil = step(1.001, aStrandMeta.z);
        float veilScale = mix(1.0, 4.2, isVeil);

        // Guaranteed >= 1.35px anti-aliased width at all distances so fibers never alias into dots!
        float minPxHalfW = dist * 0.00105;
        float physicalHalfW = mix(
          aStrandMeta.z * 0.0095,
          (aStrandMeta.z - 1.0) * 0.048,
          isVeil
        ) * uThicknessScale;

        float halfW = max(physicalHalfW, minPxHalfW);
        float coverage = clamp(pow(physicalHalfW / halfW, 0.55), 0.32, 1.0);

        wp.xyz += sideVec * (aRibbonSide * halfW);

        vWorldPos = wp.xyz;
        vTangent = tWorld;
        vMeta = aStrandMeta;
        vEdge = aRibbonSide;
        vCoverage = coverage * veilScale;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShaftOrigin;
      uniform vec3 uShaftDir;
      uniform float uShaftRadius;
      uniform float uShaftStrength;
      uniform float uIridescence;
      uniform float uSheenStrength;
      uniform float uDustAmount;
      uniform float uDensityScale;
      uniform vec3 uSilkColor;
      uniform vec3 uDustColor;

      varying vec3 vWorldPos;
      varying vec3 vTangent;
      varying vec4 vMeta;
      varying float vEdge;
      varying float vCoverage;

      ${COMMON_GLSL}

      void main() {
        vec3 T = normalize(vTangent);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float isVeil = step(1.001, vMeta.z);
        float rAbs = abs(vEdge);
        // Smooth Gaussian cross-section (soft smoky falloff for veils, crisp silky core for strands)
        float crossFalloff = mix(
          exp(-rAbs * rAbs * 2.1) * smoothstep(1.0, 0.15, rAbs),
          exp(-rAbs * rAbs * 3.4) * smoothstep(1.0, 0.0, rAbs),
          isVeil
        );

        vec3 sideDir = normalize(cross(V, T) + vec3(1e-4));
        vec3 N = normalize(V * sqrt(max(0.05, 1.0 - rAbs * rAbs)) + sideDir * vEdge);

        // Kajiya-Kay anisotropic specular + translucent forward/back scattering
        vec3 H = normalize(L + V);
        float tDotH = dot(T, H);
        float sinTH = sqrt(max(0.0, 1.0 - tDotH * tDotH));
        float tDotL = dot(T, L);
        float sinTL = sqrt(max(0.0, 1.0 - tDotL * tDotL));

        float specPrimary = pow(sinTH, mix(38.0, 14.0, isVeil)) * mix(1.35, 0.55, isVeil);
        float specBroad = pow(sinTH, 5.5) * 0.42;
        float backScatter = pow(max(dot(V, -L), 0.0), 2.2) * 0.92;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 1.6) * 0.34;

        float cosV = clamp(dot(T, V), -1.0, 1.0);
        vec3 iridCol = thinFilmSilkShift(cosV, vMeta.w * 3.1 + vWorldPos.y * 0.35);
        vec3 baseTint = mix(uSilkColor, uDustColor, clamp(uDustAmount * 0.36 * (1.0 - vMeta.z * 0.2), 0.0, 0.65));
        // Subtle cool opalescent tint in shadowy silk & warm ivory in sunbeams (Ref 4!)
        vec3 coolShadowTint = mix(baseTint, baseTint * vec3(0.86, 0.93, 1.06), 0.45);
        vec3 silkTint = mix(coolShadowTint, baseTint * (0.84 + 0.42 * iridCol), uIridescence * 0.65);

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 2.1;

        vec3 ambient = coolShadowTint * (uSkyColor * 0.62 + vec3(0.11)) * (0.55 + 0.30 * sinTL);
        vec3 scatter = silkTint * uSunColor * (0.64 * sinTL + backScatter + rim) * shaft;
        vec3 glint = mix(vec3(1.0), iridCol, uIridescence * 0.45) * uSunColor * (specPrimary + specBroad) * uSheenStrength * shaft;

        // Micro-fiber lengthwise texture inside veil ribbons so wide veils look like bundled micro-filaments
        float microStripe = mix(
          1.0,
          0.74 + 0.36 * noise2(vec2(vMeta.x * 26.0 + vMeta.w * 7.0, vEdge * 9.0 + vMeta.w * 3.0)),
          isVeil
        );
        float dustFleck = smoothstep(0.87, 0.98, noise3(vWorldPos * 16.0 + vMeta.w * 9.0)) * uDustAmount;
        vec3 col = (ambient + scatter + glint) * microStripe + uDustColor * dustFleck * 0.35;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.5, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.86, 0.0, 0.92));

        float crispOp = mix(0.26, 0.88, clamp(pow(vMeta.z, 0.72) * 1.15, 0.0, 1.0)) * clamp(vCoverage, 0.0, 1.0);
        float veilOp = clamp((vMeta.z - 1.0) * 0.095, 0.05, 0.24) * microStripe;
        float baseOp = mix(crispOp, veilOp, isVeil);

        float glintBoost = clamp((specPrimary + backScatter) * mix(0.28, 0.12, isVeil), 0.0, 0.42);
        float alpha = clamp((baseOp + glintBoost) * crossFalloff * (0.60 + 0.40 * uDensityScale), 0.0, 0.94);
        if (alpha < 0.008) discard;

        col = col / (col + vec3(0.84));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Prey Pods (inside silk cocoons) & Dimpled Translucent Egg Sacs (Refs 2 & 3)
 */
export function createEggSacMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSacCoreColor: { value: new THREE.Color('#2c2826') },
      uSacWarmScatter: { value: new THREE.Color('#efe4cd') }
    },
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec4 aSacMeta; // x=pinWeight, y=warmth(0=cocoon prey core, 0.65=silk wrap, 1=egg sac), z=scale, w=seed
      uniform float uTime;
      uniform float uWindAmp;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vMeta;

      void main() {
        float sway = sin(uTime * 1.45 + aSacMeta.w * 11.0) * uWindAmp * aSacMeta.x * 0.028;
        vec3 pos = position + vec3(sway, 0.0, sway * 0.6);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vMeta = aSacMeta;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShaftOrigin;
      uniform vec3 uShaftDir;
      uniform float uShaftRadius;
      uniform float uShaftStrength;
      uniform vec3 uSacCoreColor;
      uniform vec3 uSacWarmScatter;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vMeta;

      ${COMMON_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Golf-ball dimple bump perturbation on egg sacs & lumpy silk creases on prey cocoons (Refs 2 & 3!)
        float dimpScale = mix(14.0, 26.0, step(0.8, vMeta.y));
        float bump = (fbm3(vWorldPos * dimpScale + vec3(vMeta.w * 7.0)) - 0.5) * 0.75
                   + (noise3(vWorldPos * dimpScale * 2.1) - 0.5) * 0.35;
        vec3 dpdx = dFdx(vWorldPos);
        vec3 dpdy = dFdy(vWorldPos);
        vec3 r1 = cross(dpdy, N);
        vec3 r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          N = normalize(N - sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2) * 0.65);
        }

        float ndv = max(dot(N, V), 0.0);
        float fuzzyRim = pow(1.0 - ndv, 1.75);
        float wrapLight = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);
        float backGlow = pow(max(dot(V, -L), 0.0), 2.0) * 0.90;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.8;

        vec3 silkSheathCol = vec3(0.86, 0.90, 0.96);
        vec3 baseCol = vMeta.y < 0.35
          ? uSacCoreColor
          : (vMeta.y < 0.85 ? mix(uSacCoreColor, silkSheathCol, (vMeta.y - 0.35) * 2.0) : uSacWarmScatter);
        baseCol *= 0.84 + 0.26 * (bump + 0.5);

        vec3 lit = baseCol * (uSkyColor * 0.55 + vec3(0.08) + uSunColor * (wrapLight * 0.92 + backGlow * vMeta.y) * shaft)
                 + mix(silkSheathCol, uSacWarmScatter, vMeta.y) * fuzzyRim * uSunColor * 0.42 * shaft;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.5, 0.0) * uFogDensity);
        lit = mix(lit, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        lit = lit / (lit + vec3(0.85));
        lit = pow(max(lit, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(lit, 0.99);
      }
    `
  });
}

/**
 * Craggy Granite, Fractured Cave Limestone, Wet Cobbles, Lichen & Gnarled Bark Shader
 */
export function createTerritorySubstrateMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    vertexColors: true,
    vertexShader: /* glsl */ `
      attribute float aAO;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vAO;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vColor = color;
        vAO = aAO;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uGroundColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShaftOrigin;
      uniform vec3 uShaftDir;
      uniform float uShaftRadius;
      uniform float uShaftStrength;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vAO;

      ${COMMON_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float coarse = fbm3(vWorldPos * 0.85);
        float strata = ridged3(vec3(vWorldPos.x * 1.4, vWorldPos.y * 3.1, vWorldPos.z * 1.4));
        float mid = fbm3(vWorldPos * 5.5);
        float fine = noise3(vWorldPos * 24.0);

        float bump = (strata - 0.45) * 0.72 + (mid - 0.5) * 0.55 + (fine - 0.5) * 0.34;
        vec3 dpdx = dFdx(vWorldPos);
        vec3 dpdy = dFdy(vWorldPos);
        float dbdx = dFdx(bump);
        float dbdy = dFdy(bump);
        vec3 r1 = cross(dpdy, N);
        vec3 r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          N = normalize(N - sign(det) * (dbdx * r1 + dbdy * r2) * 0.88);
        }

        float ao = clamp(vAO, 0.02, 1.0);
        float crevice = pow(ao, 1.95);

        // Micro-albedo variation: dark stone fracture seams, lichen flecks & damp wetness inside cave
        float seam = smoothstep(0.62, 0.88, strata);
        vec3 albedo = vColor * (0.58 + 0.48 * coarse + 0.24 * (mid - 0.5) + 0.16 * (fine - 0.5));
        albedo = mix(albedo, albedo * vec3(0.45, 0.44, 0.42), seam * 0.42);

        float inCave = smoothstep(0.0, -4.5, vWorldPos.z);
        float wetness = inCave * smoothstep(0.42, 0.75, mid);

        float ndl = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float shininess = mix(24.0, 72.0, wetness);
        float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.14, 0.52, wetness) * ndl * crevice;
        float rimWet = pow(1.0 - max(dot(N, V), 0.0), 3.0) * wetness * 0.20 * crevice;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.75;
        float hemi = 0.5 + 0.5 * N.y;
        vec3 ambient = albedo * mix(uGroundColor, uSkyColor, hemi) * mix(0.08, 0.82, crevice);
        vec3 fillDir = normalize(vec3(-L.x, 0.35, -L.z));
        vec3 fill = albedo * uSkyColor * max(dot(N, fillDir), 0.0) * 0.16 * crevice;
        vec3 direct = (albedo * 0.90 + vec3(spec)) * uSunColor * ndl * shaft * crevice + uSkyColor * rimWet;

        vec3 col = ambient + fill + direct;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.5, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.95));

        col = col / (col + vec3(0.85));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

/**
 * Procedural Arachnid Material (segmented chitin + fuzzy hair rim + subtle leg banding)
 */
export function createSpiderMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    vertexColors: true,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vColor = color;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShaftOrigin;
      uniform vec3 uShaftDir;
      uniform float uShaftRadius;
      uniform float uShaftStrength;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;

      ${COMMON_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float hairs = noise3(vWorldPos * 85.0);
        vec3 albedo = vColor * (0.78 + 0.36 * hairs);

        float ndl = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0) * 0.34 * ndl;
        float fuzzyRim = pow(1.0 - max(dot(N, V), 0.0), 2.1) * 0.48;
        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.4;

        vec3 col = albedo * (uSkyColor * 0.45 + vec3(0.06) + uSunColor * ndl * 0.92 * shaft)
                 + vec3(spec) * uSunColor * shaft
                 + mix(albedo, uSunColor, 0.4) * fuzzyRim * shaft;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.5, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.88, 0.0, 0.92));

        col = col / (col + vec3(0.85));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

export function createVolumetricShaftMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      uniform float uShaftStrength;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      ${COMMON_GLSL}
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edgeFade = pow(abs(dot(normalize(vWorldNormal), V)), 1.65);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float streaks = 0.72 + 0.28 * noise2(vec2(vUv.x * 16.0 + uTime * 0.05, vUv.y * 2.5));
        float alpha = edgeFade * verticalFade * streaks * clamp(uShaftStrength, 0.0, 2.0) * 0.14;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uSunColor * alpha, alpha);
      }
    `
  });
}

export function createDustMotesMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMoteMeta;
      uniform float uTime;
      uniform vec3 uShaftOrigin;
      uniform vec3 uShaftDir;
      uniform float uShaftRadius;
      uniform float uShaftStrength;
      varying float vAlpha;

      ${COMMON_GLSL}

      void main() {
        float t = uTime * aMoteMeta.z + aMoteMeta.y * 6.283;
        vec3 p = position + vec3(
          sin(t * 0.9 + position.y) * 0.22,
          sin(t * 0.65 + position.x) * 0.18 + mod(uTime * 0.06 * aMoteMeta.z, 1.2) - 0.6,
          cos(t * 0.8 + position.z) * 0.22
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((aMoteMeta.x * 24.0) / max(1.0, -mv.z), 1.5, 9.0);
        gl_Position = projectionMatrix * mv;

        vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
        float beam = 0.25 + lightShaftIntensity(wp, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.5;
        vAlpha = beam * aMoteMeta.w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(uSunColor * glow * vAlpha, glow * vAlpha);
      }
    `
  });
}

export function createTerritoryDomeMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -1.0, 1.0);
        vec3 col = up >= 0.0
          ? mix(uHorizonColor, uZenithColor, pow(up, 0.62))
          : mix(uHorizonColor, uNadirColor, pow(-up, 0.65));
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 16.0) * 0.25;
        col = col / (col + vec3(0.85));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
