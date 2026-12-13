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

  // Subtle volumetric light-shaft beam factor in cave/forest canopy
  float lightShaftIntensity(vec3 wp, vec3 shaftOrigin, vec3 shaftDir, float shaftRadius) {
    vec3 rel = wp - shaftOrigin;
    float proj = dot(rel, shaftDir);
    if (proj < -1.0) return 0.0;
    vec3 perp = rel - shaftDir * proj;
    float d = length(perp);
    float spread = shaftRadius + max(proj, 0.0) * 0.24;
    float radial = 1.0 - smoothstep(spread * 0.22, spread, d);
    return radial * smoothstep(-1.0, 2.5, proj);
  }

  vec3 thinFilmSilkShift(float cosTheta, float phaseOffset) {
    // Micro-cylinder soap-film iridescence per Xia et al. 2020 / SIGGRAPH 2024 silk findings
    float opd = 2.8 * sqrt(max(0.05, 1.0 - cosTheta * cosTheta * 0.42)) + phaseOffset;
    return 0.5 + 0.5 * cos(opd * 4.2 + vec3(0.0, 2.05, 4.18));
  }
`;

/**
 * 1D / Ribbon Silk Strands (Structural anchor ropes, catenary guy-lines, radial & spiral capture threads)
 */
export function createSilkStrandMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSilkColor: { value: new THREE.Color('#eef2f6') },
      uDustColor: { value: new THREE.Color('#b6aa96') }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aStrandDir;
      attribute vec4 aStrandMeta; // x=u(0..1), y=pinWeight(0..1), z=thickness(0.1..1.0), w=seed
      attribute float aRibbonSide; // -1 or +1 for screen/view aligned ribbon width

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

        // Organic air-draft micro-tremor (pinned at 0 at rock/tree attachment tips)
        float flutter = sin(uTime * 2.1 + seed * 17.3 + basePos.x * 1.4 + basePos.z * 1.1) * 0.65
                      + sin(uTime * 4.7 + seed * 31.7 + basePos.y * 2.3) * 0.35;
        float gust = 0.6 + 0.4 * sin(uTime * 0.55 + basePos.x * 0.35);
        vec3 windDisp = vec3(1.0, 0.25, 0.72) * (flutter * gust * uWindAmp * pin * 0.045);

        vec4 wp = modelMatrix * vec4(basePos + windDisp, 1.0);
        vec3 tWorld = normalize(mat3(modelMatrix) * aStrandDir);

        // Expand thin 3D billboarded fiber ribbon perpendicular to view & strand tangent
        vec3 viewDir = normalize(cameraPosition - wp.xyz);
        vec3 sideVec = cross(viewDir, tWorld);
        float sideLen = length(sideVec);
        sideVec = sideLen > 1e-4 ? (sideVec / sideLen) : vec3(0.0, 1.0, 0.0);

        float dist = length(cameraPosition - wp.xyz);
        // Prevent sub-pixel shimmering at distance while staying gossamer-thin up close
        float minPxWidth = dist * 0.0011;
        float physicalHalfWidth = aStrandMeta.z * 0.011 * uThicknessScale;
        float halfW = max(physicalHalfWidth, minPxWidth * (0.45 + 0.55 * aStrandMeta.z));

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

        // Cylindrical profile across ribbon width for smooth anti-aliased fiber edges
        float rAbs = abs(vEdge);
        float cylAlpha = smoothstep(1.0, 0.25, rAbs);

        // Micro-cylinder surface normal approximation across ribbon
        vec3 sideDir = normalize(cross(V, T) + vec3(1e-4));
        vec3 N = normalize(V * sqrt(max(0.05, 1.0 - rAbs * rAbs)) + sideDir * vEdge);

        // Kajiya-Kay anisotropic tangent highlight + broad fiber scattering
        vec3 H = normalize(L + V);
        float tDotH = dot(T, H);
        float sinTH = sqrt(max(0.0, 1.0 - tDotH * tDotH));
        float tDotL = dot(T, L);
        float sinTL = sqrt(max(0.0, 1.0 - tDotL * tDotL));

        float specPrimary = pow(sinTH, 44.0) * 1.45;
        float specBroad = pow(sinTH, 7.0) * 0.45;

        // Forward/backlit subsurface transmission through fibroin cylinder
        float backScatter = pow(max(dot(V, -L), 0.0), 2.8) * 0.95;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 1.8) * 0.35;

        // Thin-film spectral iridescence (dominant on fine capture/anchor silk under direct beam)
        float cosV = clamp(dot(T, V), -1.0, 1.0);
        vec3 iridCol = thinFilmSilkShift(cosV, vMeta.w * 3.1 + vWorldPos.y * 0.4);
        vec3 baseTint = mix(uSilkColor, uDustColor, clamp(uDustAmount * 0.55 * (1.0 - vMeta.z * 0.3), 0.0, 0.75));
        vec3 silkTint = mix(baseTint, baseTint * (0.75 + 0.55 * iridCol), uIridescence * (0.35 + 0.65 * (1.0 - vMeta.z * 0.5)));

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.9;

        vec3 ambient = silkTint * uSkyColor * (0.42 + 0.28 * sinTL);
        vec3 scatter = silkTint * uSunColor * (0.55 * sinTL + backScatter + rim) * shaft;
        vec3 glint = mix(vec3(1.0), iridCol, uIridescence * 0.55) * uSunColor * (specPrimary + specBroad) * uSheenStrength * shaft;

        // Dusty flecks clinging intermittently to older cobweb strands
        float dustFleck = smoothstep(0.84, 0.97, noise3(vWorldPos * 14.0 + vMeta.w * 9.0)) * uDustAmount;
        vec3 col = ambient + scatter + glint + uDustColor * dustFleck * 0.45;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 4.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        // Base opacity scales with strand thickness, grazing glint, and user density
        float baseOp = mix(0.26, 0.88, clamp(vMeta.z * 1.15, 0.0, 1.0));
        float glintBoost = clamp((specPrimary + backScatter) * 0.42, 0.0, 0.55);
        float alpha = clamp((baseOp + glintBoost) * cylAlpha * (0.55 + 0.45 * uDensityScale), 0.0, 0.96);
        if (alpha < 0.015) discard;

        col = col / (col + vec3(0.88));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * 2D Tensioned Gossamer Sheet Material (Funnel retreats, draped cave curtains, portal membranes)
 * Renders directional fibrous silk weave, concave tension streaks, rolled portal rims, & backlit scatter.
 */
export function createSilkSheetMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSilkColor: { value: new THREE.Color('#eef3f7') },
      uDustColor: { value: new THREE.Color('#b4a690') }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aSheetUV;
      attribute vec4 aSheetMeta;   // x=pinWeight, y=baseDensity(0.1..1.0), z=portalRim(0..1), w=seed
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
        float wave = sin(uTime * 1.85 + position.x * 1.6 + position.z * 1.4 + seed * 12.0) * 0.6
                   + cos(uTime * 3.4 - position.y * 2.1 + seed * 7.0) * 0.4;
        vec3 disp = normal * (wave * uWindAmp * pin * 0.036);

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

      // Procedural anisotropic fiber layer aligned to angle ang in sheet UV space
      float fiberLayer(vec2 uv, float ang, float freq, float sharpness, float warp) {
        float c = cos(ang);
        float s = sin(ang);
        vec2 r = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
        float w = noise2(r * vec2(1.4, 3.8)) * warp;
        float band = abs(sin((r.y + w) * freq));
        float thread = pow(clamp(1.0 - band, 0.0, 1.0), sharpness);
        float modLen = 0.55 + 0.45 * noise2(r * vec2(2.6, 9.0));
        return thread * modLen;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 T = normalize(vTensionDir - N * dot(vTensionDir, N) + vec3(1e-4));
        vec3 B = normalize(cross(N, T));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Multi-directional fibrous silk weave aligned to physical tension frame (T, B)
        vec2 uv = vec2(dot(vWorldPos, T), dot(vWorldPos, B)) * 1.45 + vec2(vMeta.w * 2.7, vMeta.w * 1.3);
        float f0 = fiberLayer(uv, 0.0, 20.0, 3.0, 0.34);
        float f1 = fiberLayer(uv + vec2(1.7, 3.1), 0.48, 25.0, 3.4, 0.30);
        float f2 = fiberLayer(uv + vec2(4.2, 0.9), -0.56, 29.0, 3.8, 0.28);
        float fFine = fiberLayer(uv * 2.0, 1.15, 38.0, 2.6, 0.20);
        float weave = clamp(f0 * 0.50 + f1 * 0.44 + f2 * 0.40 + fFine * 0.34, 0.0, 1.0);

        // Organic lacy micro-gaps / aging perforations (stronger on wispy curtains, closed on rolled portal rims)
        float holeField = noise3(vWorldPos * 2.8 + vec3(vMeta.w * 5.1));
        float fineLace = noise3(vWorldPos * 8.5 + vec3(1.4, 7.2, 3.8));
        float rimBoost = vMeta.z; // 0..1 rolled portal rim or funnel throat
        float baseDens = clamp(vMeta.y * uDensityScale + rimBoost * 0.65, 0.04, 1.35);

        float laceCutoff = mix(0.46, 0.12, clamp(baseDens, 0.0, 1.0));
        float poreMask = smoothstep(laceCutoff - 0.14, laceCutoff + 0.18, holeField * 0.68 + fineLace * 0.32 + weave * 0.36);

        // Rolled portal collar & funnel mouth get dense creamy spun-silk sheen
        float sheetAlpha = clamp((weave * 0.62 + 0.38 * baseDens) * poreMask * (0.20 + 0.80 * baseDens), 0.0, 0.96);
        sheetAlpha = mix(sheetAlpha, max(sheetAlpha, 0.86), rimBoost * 0.82);
        if (sheetAlpha < 0.018) discard;

        // Anisotropic Kajiya-Kay silk highlight + normal grazing sheen
        vec3 H = normalize(L + V);
        float tDotH = dot(T, H);
        float sinTH = sqrt(max(0.0, 1.0 - tDotH * tDotH));
        float specAniso = pow(sinTH, mix(24.0, 12.0, rimBoost)) * (0.35 + 0.75 * weave) * uSheenStrength;

        // Grazing Fresnel & subsurface backlit gossamer glow
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(1.0 - ndv, 2.1);
        float backTrans = pow(max(dot(V, -L), 0.0), 2.2) * (0.85 - 0.35 * rimBoost);
        float ndlWrap = clamp(dot(N, L) * 0.55 + 0.45, 0.0, 1.0);

        // Thin-film pearlescence on delicate curtains
        vec3 irid = thinFilmSilkShift(ndv, vMeta.w * 4.0 + weave * 1.4);
        float dust = smoothstep(0.68, 0.92, noise3(vWorldPos * 5.2)) * uDustAmount;
        vec3 albedo = mix(uSilkColor, uDustColor, clamp(dust * 0.65, 0.0, 0.75));
        albedo = mix(albedo, albedo * (0.78 + 0.48 * irid), uIridescence * (1.0 - rimBoost * 0.65));

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.75;

        // Deep funnel-mouth & portal-burrow ambient occlusion darkening
        float throatAO = mix(0.07, 1.0, smoothstep(0.05, 0.36, vSheetUV.x));

        vec3 ambient = albedo * uSkyColor * (0.38 + 0.32 * ndlWrap) * throatAO;
        vec3 direct = albedo * uSunColor * (ndlWrap * 0.72 + backTrans * 1.15 + fresnel * 0.45) * shaft * throatAO;
        vec3 spec = mix(vec3(1.0), irid, uIridescence * 0.35) * uSunColor * specAniso * shaft;

        vec3 col = ambient + direct + spec;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 4.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        col = col / (col + vec3(0.88));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, sheetAlpha);
      }
    `
  });
}

/**
 * Suspended Silk-Wrapped Prey Cocoons & Glowing Egg Sac Clusters (Photos 2 & 3)
 */
export function createEggSacMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uSacCoreColor: { value: new THREE.Color('#e9dfc7') },
      uSacWarmScatter: { value: new THREE.Color('#d8b47c') }
    },
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec4 aSacMeta; // x=pinWeight, y=warmth(0=prey cocoon, 1=egg sac), z=scale, w=seed
      uniform float uTime;
      uniform float uWindAmp;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vMeta;

      void main() {
        float sway = sin(uTime * 1.45 + aSacMeta.w * 11.0) * uWindAmp * aSacMeta.x * 0.04;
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

        // Wrapped silk fiber striations + bumpy prey/egg silhouette
        float silkWrap = fbm3(vWorldPos * 14.0 + vec3(vMeta.w * 7.0));
        float darkBody = smoothstep(0.42, 0.86, fbm3(vWorldPos * 5.2 + vec3(3.1))) * (1.0 - vMeta.y);
        float ndv = max(dot(N, V), 0.0);
        float fuzzyRim = pow(1.0 - ndv, 2.0);
        float wrapLight = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float backGlow = pow(max(dot(V, -L), 0.0), 2.0) * 0.85;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.6;

        vec3 baseCol = mix(uSacCoreColor, vec3(0.45, 0.42, 0.40), darkBody * 0.55);
        baseCol = mix(baseCol, uSacWarmScatter, vMeta.y * (0.40 + 0.35 * (1.0 - silkWrap)));
        baseCol *= 0.82 + 0.32 * silkWrap;

        vec3 lit = baseCol * (uSkyColor * 0.45 + uSunColor * (wrapLight * 0.85 + backGlow) * shaft)
                 + uSacCoreColor * fuzzyRim * uSunColor * 0.42 * shaft;

        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 4.0, 0.0) * uFogDensity);
        lit = mix(lit, uFogColor, clamp(fog * 0.85, 0.0, 0.92));

        lit = lit / (lit + vec3(0.88));
        lit = pow(max(lit, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(lit, 0.95);
      }
    `
  });
}

/**
 * Cave Rock, Mossy Crevice & Gnarled Deadwood Bark Shader (with Volumetric Shaft + AO)
 */
export function createTerritorySubstrateMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms
    },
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
        float mid = fbm3(vWorldPos * 3.6);
        float fine = noise3(vWorldPos * 15.0);

        // Derivative bump perturbation for crisp granite/cave fractures & bark grain
        float bump = (mid - 0.5) * 0.55 + (fine - 0.5) * 0.35;
        vec3 dpdx = dFdx(vWorldPos);
        vec3 dpdy = dFdy(vWorldPos);
        float dbdx = dFdx(bump);
        float dbdy = dFdy(bump);
        vec3 r1 = cross(dpdy, N);
        vec3 r2 = cross(N, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          N = normalize(N - sign(det) * (dbdx * r1 + dbdy * r2) * 0.38);
        }

        float ao = clamp(vAO, 0.08, 1.0);
        float crevice = pow(ao, 1.65);

        vec3 albedo = vColor * (0.68 + 0.42 * coarse + 0.16 * (fine - 0.5));
        float ndl = max(dot(N, L), 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.14 * ndl * crevice;

        float shaft = 1.0 + lightShaftIntensity(vWorldPos, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.4;
        float hemi = 0.5 + 0.5 * N.y;
        vec3 ambient = albedo * mix(uGroundColor, uSkyColor, hemi) * mix(0.20, 0.92, crevice);
        vec3 fillDir = normalize(vec3(-L.x, 0.35, -L.z));
        vec3 fill = albedo * uSkyColor * max(dot(N, fillDir), 0.0) * 0.20 * crevice;
        vec3 direct = (albedo * 0.88 + vec3(spec)) * uSunColor * ndl * shaft;

        vec3 col = ambient + fill + direct;
        float dist = length(cameraPosition - vWorldPos);
        float fog = 1.0 - exp(-max(dist - 6.0, 0.0) * uFogDensity);
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.94));

        col = col / (col + vec3(0.88));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

/**
 * Volumetric Cave Light Shaft Cone (Photo 3 atmosphere)
 */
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
        float alpha = edgeFade * verticalFade * streaks * clamp(uShaftStrength, 0.0, 2.0) * 0.085;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uSunColor * alpha, alpha);
      }
    `
  });
}

/**
 * Floating Cave Dust / Spore Motes illuminated by light shafts
 */
export function createDustMotesMaterial(sharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...sharedUniforms },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aMoteMeta; // x=size, y=phase, z=speed, w=brightness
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
        float beam = 0.22 + lightShaftIntensity(wp, uShaftOrigin, uShaftDir, uShaftRadius) * uShaftStrength * 1.4;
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

/**
 * Sky / Cave Atmosphere Background Dome
 */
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
        col = col / (col + vec3(0.88));
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
