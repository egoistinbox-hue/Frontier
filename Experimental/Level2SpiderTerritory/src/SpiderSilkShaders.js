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

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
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

  float lightShaftIntensity(vec3 wp, vec3 shaftOrigin, vec3 shaftDir, float shaftRadius) {
    vec3 rel = wp - shaftOrigin;
    float proj = dot(rel, shaftDir);
    if (proj < -1.0) return 0.0;
    vec3 perp = rel - shaftDir * proj;
    float d = length(perp);
    float spread = shaftRadius + max(proj, 0.0) * 0.25;
    float radial = 1.0 - smoothstep(spread * 0.20, spread, d);
    return radial * smoothstep(-1.0, 2.2, proj);
  }

  vec3 thinFilmSilkShift(float cosTheta, float phaseOffset) {
    float opd = 2.6 * sqrt(max(0.05, 1.0 - cosTheta * cosTheta * 0.42)) + phaseOffset;
    return 0.5 + 0.5 * cos(opd * 4.0 + vec3(0.0, 2.05, 4.18));
  }
`;

/**
 * 1D / Ribbon Silk Strands (Structural anchor cables, catenary arch rims, fine cobweb filaments)
 */
export function createSilkStrandMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSilkColor: { value: new THREE.Color('#f3f6fa') },
      uDustColor: { value: new THREE.Color('#bfb3a0') }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aStrandDir;
      attribute vec4 aStrandMeta; // x=u(0..1), y=pinWeight(0..1), z=thickness(0.06..1.0), w=seed
      attribute float aRibbonSide;

      uniform float uTime;
      uniform float uWindAmp;
      uniform float uThicknessScale;

      varying vec3 vWorldPos;
      varying vec3 vTangent;
      varying vec4 vMeta;
      varying float vEdge;

      void main() {
        vec3 basePos = position;
        float pin = aStrandMeta.y;
        float seed = aStrandMeta.w;

        float flutter = sin(uTime * 2.1 + seed * 17.3 + basePos.x * 1.4 + basePos.z * 1.1) * 0.65
                      + sin(uTime * 4.7 + seed * 31.7 + basePos.y * 2.3) * 0.35;
        float gust = 0.6 + 0.4 * sin(uTime * 0.55 + basePos.x * 0.35);
        vec3 windDisp = vec3(1.0, 0.25, 0.72) * (flutter * gust * uWindAmp * pin * 0.038);

        vec4 wp = modelMatrix * vec4(basePos + windDisp, 1.0);
        vec3 tWorld = normalize(mat3(modelMatrix) * aStrandDir);

        vec3 viewDir = normalize(cameraPosition - wp.xyz);
        vec3 sideVec = cross(viewDir, tWorld);
        float sideLen = length(sideVec);
        sideVec = sideLen > 1e-4 ? (sideVec / sideLen) : vec3(0.0, 1.0, 0.0);

        float dist = length(cameraPosition - wp.xyz);
        // Ultra-fine gossamer threads stay delicate up close & softly anti-aliased afar
        float minPxWidth = dist * 0.00085;
        float physicalHalfWidth = aStrandMeta.z * 0.0095 * uThicknessScale;
        float halfW = max(physicalHalfWidth, minPxWidth * (0.38 + 0.62 * aStrandMeta.z));

        wp.xyz += sideVec * (aRibbonSide * halfW);

        vWorldPos = wp.xyz;
        vTangent = tWorld;
        vMeta = aStrandMeta;
        vEdge = aRibbonSide;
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

      ${COMMON_GLSL}

      void main() {
        vec3 T = normalize(vTangent);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float rAbs = abs(vEdge);
        float cylAlpha = smoothstep(1.0, 0.15, rAbs);

        vec3 sideDir = normalize(cross(V, T) + vec3(1e-4));
        vec3 N = normalize(V * sqrt(max(0.05, 1.0 - rAbs * rAbs)) + sideDir * vEdge);

        vec3 H = normalize(L + V);
        float tDotH = dot(T, H);
        float sinTH = sqrt(max(0.0, 1.0 - tDotH * tDotH));
        float tDotL = dot(T, L);
        float sinTL = sqrt(max(0.0, 1.0 - tDotL * tDotL));

        float specPrimary = pow(sinTH, 42.0) * 1.35;
        float specBroad = pow(sinTH, 6.0) * 0.42;

        float backScatter = pow(max(dot(V, -L), 0.0), 2.5) * 0.90;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 1.8) * 0.35;

        float cosV = clamp(dot(T, V), -1.0, 1.0);
        vec3 iridCol = thinFilmSilkShift(cosV, vMeta.w * 3.1 + vWorldPos.y * 0.4);
        vec3 baseTint = mix(uSilkColor, uDustColor, clamp(uDustAmount * 0.45 * (1.0 - vMeta.z * 0.3), 0.0, 0.7));
        vec3 silkTint = mix(baseTint, baseTint * (0.78 + 0.50 * iridCol), uIridescence * (0.3 + 0.65 * (1.0 - vMeta.z * 0.45)));

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.95;

        vec3 ambient = silkTint * (uSkyColor * 0.55 + vec3(0.08)) * (0.52 + 0.30 * sinTL);
        vec3 scatter = silkTint * uSunColor * (0.58 * sinTL + backScatter + rim) * shaft;
        vec3 glint = mix(vec3(1.0), iridCol, uIridescence * 0.5) * uSunColor * (specPrimary + specBroad) * uSheenStrength * shaft;

        // Subtle intermittent silk-tuft / dust clumping along fine threads
        float dustFleck = smoothstep(0.86, 0.98, noise3(vWorldPos * 16.0 + vMeta.w * 9.0)) * uDustAmount;
        vec3 col = ambient + scatter + glint + uDustColor * dustFleck * 0.40;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        // Fine gossamer filaments are delicately translucent; thick anchor tendons stay bright & crisp
        float baseOp = mix(0.14, 0.86, clamp(pow(vMeta.z, 0.85) * 1.08, 0.0, 1.0));
        float glintBoost = clamp((specPrimary + backScatter) * 0.34, 0.0, 0.50);
        float alpha = clamp((baseOp + glintBoost) * cylAlpha * (0.55 + 0.45 * uDensityScale), 0.0, 0.95);
        if (alpha < 0.012) discard;

        col = col / (col + vec3(0.86));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * 2D Layered Spun-Silk Sheet & Gusset Material
 * Uses domain-warped anisotropic micro-fiber noise + lacy cellular tears + soft feathered borders
 * (No artificial grid stripes!)
 */
export function createSilkSheetMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSilkColor: { value: new THREE.Color('#f1f4f8') },
      uDustColor: { value: new THREE.Color('#b6aa94') }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aSheetUV;     // x=throatAO_coord(0..1), y=edgeFeather(0..1)
      attribute vec4 aSheetMeta;   // x=pinWeight, y=baseDensity(0..1.3), z=rimBoost(0..1), w=seed
      attribute vec3 aTensionDir;

      uniform float uTime;
      uniform float uWindAmp;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vTensionDir;
      varying vec2 vSheetUV;
      varying vec4 vMeta;

      void main() {
        float pin = aSheetMeta.x;
        float seed = aSheetMeta.w;
        float wave = sin(uTime * 1.7 + position.x * 1.5 + position.z * 1.3 + seed * 12.0) * 0.6
                   + cos(uTime * 3.1 - position.y * 2.0 + seed * 7.0) * 0.4;
        vec3 disp = normal * (wave * uWindAmp * pin * 0.032);

        vec4 wp = modelMatrix * vec4(position + disp, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vTensionDir = normalize(mat3(modelMatrix) * aTensionDir);
        vSheetUV = aSheetUV;
        vMeta = aSheetMeta;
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
      varying vec3 vWorldNormal;
      varying vec3 vTensionDir;
      varying vec2 vSheetUV;
      varying vec4 vMeta;

      ${COMMON_GLSL}

      // Organic non-periodic stretched micro-fiber wisps aligned to angle ang
      float organicFiberNoise(vec2 uv, float ang, float stretch, float scale) {
        float c = cos(ang);
        float s = sin(ang);
        vec2 r = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
        float warp = (noise2(r * 2.3) - 0.5) * 0.55;
        vec2 p = vec2(r.x * scale + warp, r.y * scale * stretch);
        float n = noise2(p);
        float n2 = noise2(p * 2.13 + vec2(4.7, 9.2));
        return smoothstep(0.32, 0.88, n * 0.62 + n2 * 0.38);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 T = normalize(vTensionDir - N * dot(vTensionDir, N) + vec3(1e-4));
        vec3 B = normalize(cross(N, T));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // World-space physical tension-aligned coordinates
        vec2 uv = vec2(dot(vWorldPos, T), dot(vWorldPos, B)) + vec2(vMeta.w * 3.1, vMeta.w * 1.9);

        // Multi-directional spun-silk felt (4 overlapping non-periodic fiber fields)
        float f0 = organicFiberNoise(uv, 0.0, 9.5, 2.6);
        float f1 = organicFiberNoise(uv + vec2(3.1, 1.4), 0.52, 11.0, 3.1);
        float f2 = organicFiberNoise(uv + vec2(1.9, 5.2), -0.61, 12.5, 3.4);
        float f3 = organicFiberNoise(uv + vec2(7.4, 2.8), 1.38, 14.0, 4.2);
        float felt = fbm2(uv * 3.2);
        float spunWeave = clamp(f0 * 0.32 + f1 * 0.28 + f2 * 0.26 + f3 * 0.22 + felt * 0.26, 0.0, 1.0);

        // Organic lacy holes & torn gossamer perforations (Refs 2, 3, 4!)
        float tearField = fbm3(vWorldPos * 2.4 + vec3(vMeta.w * 6.3));
        float fineGap = noise3(vWorldPos * 7.2 + vec3(2.1, 5.4, 1.7));
        float rimBoost = vMeta.z;
        float edgeFeather = clamp(vSheetUV.y, 0.0, 1.0); // 0 at soft feathered rim, 1 inside
        float baseDens = clamp(vMeta.y * uDensityScale * edgeFeather + rimBoost * 0.62, 0.0, 1.45);

        // Wispy outer margins dissolve cleanly into fibrous strands instead of hard polygon cuts
        float holeThresh = mix(0.56, 0.14, clamp(baseDens * 0.88, 0.0, 1.0));
        float laceMask = smoothstep(holeThresh - 0.16, holeThresh + 0.18, tearField * 0.62 + fineGap * 0.24 + spunWeave * 0.34);

        float sheetAlpha = clamp((spunWeave * 0.54 + felt * 0.28 + 0.28 * baseDens) * laceMask * (0.16 + 0.84 * baseDens), 0.0, 0.96);
        sheetAlpha = mix(sheetAlpha, max(sheetAlpha, 0.88), rimBoost * 0.78);
        if (sheetAlpha < 0.014) discard;

        // Soft Kajiya-Kay anisotropic sheen + fibrous cottony subsurface wrap
        vec3 H = normalize(L + V);
        float tDotH = dot(T, H);
        float sinTH = sqrt(max(0.0, 1.0 - tDotH * tDotH));
        float specAniso = pow(sinTH, mix(18.0, 9.0, rimBoost)) * (0.28 + 0.68 * spunWeave) * uSheenStrength;

        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndv, 2.0);
        float backTrans = pow(max(dot(V, -L), 0.0), 2.1) * (0.95 - 0.35 * rimBoost);
        float ndlWrap = clamp(dot(N, L) * 0.48 + 0.52, 0.0, 1.0);

        vec3 irid = thinFilmSilkShift(ndv, vMeta.w * 4.0 + spunWeave * 1.5);
        float dust = smoothstep(0.66, 0.93, noise3(vWorldPos * 5.0)) * uDustAmount;
        vec3 albedo = mix(uSilkColor, uDustColor, clamp(dust * 0.55, 0.0, 0.7));
        albedo = mix(albedo, albedo * (0.80 + 0.44 * irid), uIridescence * (1.0 - rimBoost * 0.6));

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.85;

        // Deep velvety dark tunnel throat (Ref 1 Funnel & Ref 4 Portals)
        float throatAO = mix(0.02, 1.0, smoothstep(0.06, 0.42, vSheetUV.x));

        vec3 ambient = albedo * (uSkyColor * 0.52 + vec3(0.09)) * (0.45 + 0.35 * ndlWrap) * throatAO;
        vec3 direct = albedo * uSunColor * (ndlWrap * 0.78 + backTrans * 1.25 + fresnel * 0.45) * shaft * throatAO;
        vec3 spec = mix(vec3(1.0), irid, uIridescence * 0.35) * uSunColor * specAniso * shaft * throatAO;

        vec3 col = ambient + direct + spec;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        col = col / (col + vec3(0.86));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, sheetAlpha);
      }
    `
  });
}

/**
 * Silk-Wrapped Cocoons & Dimpled Papery Egg Sacs (Refs 2 & 3)
 */
export function createEggSacMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSacCoreColor: { value: new THREE.Color('#eef1f6') },
      uSacWarmScatter: { value: new THREE.Color('#e3c898') }
    },
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec4 aSacMeta; // x=pinWeight, y=warmth(0=silky prey cocoon, 1=egg sac), z=scale, w=seed
      uniform float uTime;
      uniform float uWindAmp;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vMeta;

      void main() {
        float sway = sin(uTime * 1.45 + aSacMeta.w * 11.0) * uWindAmp * aSacMeta.x * 0.035;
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

        // Tight wrapped silk striations + dark prey silhouette showing through thin cocoon spots (Ref 2!)
        float silkWrap = fbm3(vWorldPos * vec3(14.0, 32.0, 14.0) + vec3(vMeta.w * 7.0));
        float darkPrey = smoothstep(0.46, 0.78, fbm3(vWorldPos * 4.2 + vec3(3.1, 1.7, 5.2))) * (1.0 - vMeta.y);
        // Dimpled papery egg-sac texture (Ref 3!)
        float dimple = noise3(vWorldPos * 22.0) * 0.22 * vMeta.y;

        float ndv = max(dot(N, V), 0.0);
        float fuzzyRim = pow(1.0 - ndv, 1.65);
        float wrapLight = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0);
        float backGlow = pow(max(dot(V, -L), 0.0), 2.0) * 0.90;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.7;

        vec3 baseCol = mix(uSacCoreColor, vec3(0.08, 0.09, 0.12), darkPrey * 0.78);
        baseCol = mix(baseCol, uSacWarmScatter, vMeta.y * (0.35 + 0.35 * (1.0 - silkWrap)));
        baseCol *= 0.80 + 0.36 * silkWrap - dimple;

        vec3 lit = baseCol * (uSkyColor * 0.58 + vec3(0.08) + uSunColor * (wrapLight * 0.90 + backGlow) * shaft)
                 + uSacCoreColor * fuzzyRim * (uSunColor * 0.45 + uSkyColor * 0.3) * shaft;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 5.0, 0.0) * uFogDensity);
        lit = mix(lit, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        lit = lit / (lit + vec3(0.86));
        lit = pow(max(lit, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(lit, 0.96);
      }
    `
  });
}

/**
 * Cave Rock, Mossy Crevice & Gnarled Deadwood Bark Shader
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

        float coarse = fbm3(vWorldPos * 0.95);
        float mid = fbm3(vWorldPos * 3.8);
        float fine = noise3(vWorldPos * 16.0);

        float bump = (mid - 0.5) * 0.60 + (fine - 0.5) * 0.35;
        vec3 dpdx = dFdx(vWorldPos);
        vec3 dpdy = dFdy(vWorldPos);
        float dbdx = dFdx(bump);
        float dbdy = dFdy(bump);
        vec3 r1 = cross(dpdy, N);
        vec3 r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          N = normalize(N - sign(det) * (dbdx * r1 + dbdy * r2) * 0.44);
        }

        float ao = clamp(vAO, 0.06, 1.0);
        float crevice = pow(ao, 1.65);

        vec3 albedo = vColor * (0.64 + 0.46 * coarse + 0.18 * (fine - 0.5));
        float ndl = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.15 * ndl * crevice;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.5;
        float hemi = 0.5 + 0.5 * N.y;
        vec3 ambient = albedo * mix(uGroundColor, uSkyColor, hemi) * mix(0.16, 0.88, crevice);
        vec3 fillDir = normalize(vec3(-L.x, 0.35, -L.z));
        vec3 fill = albedo * uSkyColor * max(dot(N, fillDir), 0.0) * 0.18 * crevice;
        vec3 direct = (albedo * 0.88 + vec3(spec)) * uSunColor * ndl * shaft;

        vec3 col = ambient + fill + direct;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 6.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.94));

        col = col / (col + vec3(0.86));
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
        float alpha = edgeFade * verticalFade * streaks * clamp(uShaftStrength, 0.0, 2.0) * 0.11;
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
        col = col / (col + vec3(0.86));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
