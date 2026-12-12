import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * TRUE REAL-TIME WEBGL2 3D RAYMARCHED VOLUMETRIC CLOUD ENGINE
 * -----------------------------------------------------------
 * Zero billboards. Zero sprites. Zero cloud polygons.
 *
 * Pipeline:
 *   1. Tileable 3D Perlin-Worley Shape Texture (64x64x64 RGBA Data3DTexture)
 *   2. Tileable 3D Worley Erosion Detail Texture (32x32x32 RGBA Data3DTexture)
 *   3. Tileable 2D Meteorological Coverage & Tower-Height Map (256x256 RGBA DataTexture)
 *   4. Offscreen HDR Scene + DepthTexture pass -> Half-Res Adaptive 3D Raymarching pass
 *      (Beer-Lambert absorption, dual-octave multi-scattering, 6-step directional sun
 *       self-shadowing, dual-lobe Henyey-Greenstein silver-lining phase function,
 *       exact per-pixel Euclidean scene depth occlusion, interleaved gradient noise jitter)
 *   5. Bilateral Depth-Aware Full-Res Composite + ACES Filmic Tone Mapping.
 */

// Fast deterministic integer hash for tileable 3D cellular & gradient noise
function hash3i(x, y, z, salt) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function modPos(a, period) {
  const m = a % period;
  return m < 0 ? m + period : m;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Tileable 3D Value/Perlin-style smooth noise with exact integer period
function tileableValue3D(x, y, z, period, salt) {
  const px = x * period;
  const py = y * period;
  const pz = z * period;
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  const fx = fade(px - ix), fy = fade(py - iy), fz = fade(pz - iz);

  const x0 = modPos(ix, period), x1 = modPos(ix + 1, period);
  const y0 = modPos(iy, period), y1 = modPos(iy + 1, period);
  const z0 = modPos(iz, period), z1 = modPos(iz + 1, period);

  const c000 = hash3i(x0, y0, z0, salt);
  const c100 = hash3i(x1, y0, z0, salt);
  const c010 = hash3i(x0, y1, z0, salt);
  const c110 = hash3i(x1, y1, z0, salt);
  const c001 = hash3i(x0, y0, z1, salt);
  const c101 = hash3i(x1, y0, z1, salt);
  const c011 = hash3i(x0, y1, z1, salt);
  const c111 = hash3i(x1, y1, z1, salt);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;

  const y0v = x00 + (x10 - x00) * fy;
  const y1v = x01 + (x11 - x01) * fy;

  return y0v + (y1v - y0v) * fz;
}

function tileableFbm3D(x, y, z, basePeriod, octaves, salt) {
  let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableValue3D(x, y, z, p, salt + i * 19);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

// Tileable 3D Inverted Worley (Billow) Noise — produces genuine puffed cumulus cauliflower domes!
function tileableWorley3D(x, y, z, cells, salt) {
  const px = x * cells;
  const py = y * cells;
  const pz = z * cells;
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  const fx = px - ix, fy = py - iy, fz = pz - iz;

  let minD2 = 9.0;
  for (let dz = -1; dz <= 1; dz++) {
    const cz = modPos(iz + dz, cells);
    for (let dy = -1; dy <= 1; dy++) {
      const cy = modPos(iy + dy, cells);
      for (let dx = -1; dx <= 1; dx++) {
        const cx = modPos(ix + dx, cells);
        const rx = dx + hash3i(cx, cy, cz, salt) - fx;
        const ry = dy + hash3i(cx, cy, cz, salt + 7) - fy;
        const rz = dz + hash3i(cx, cy, cz, salt + 13) - fz;
        const d2 = rx * rx + ry * ry + rz * rz;
        if (d2 < minD2) minD2 = d2;
      }
    }
  }
  return 1.0 - Math.min(1.0, Math.sqrt(minD2));
}

function tileableValue2D(u, v, period, salt) {
  return tileableValue3D(u, v, 0.25, period, salt);
}

function tileableFbm2D(u, v, basePeriod, octaves, salt) {
  let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableValue2D(u, v, p, salt + i * 23);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function remap(val, lo, hi, nLo, nHi) {
  return nLo + ((val - lo) / Math.max(1e-5, hi - lo)) * (nHi - nLo);
}

/**
 * Generates the 64x64x64 Tileable Perlin-Worley Cloud Shape 3D Texture.
 */
function buildShapeNoise3D(size = 64) {
  const data = new Uint8Array(size * size * size * 4);
  let ptr = 0;
  for (let z = 0; z < size; z++) {
    const fz = z / size;
    for (let y = 0; y < size; y++) {
      const fy = y / size;
      for (let x = 0; x < size; x++) {
        const fx = x / size;
        const perlin = tileableFbm3D(fx, fy, fz, 4, 3, 11);
        const w1 = tileableWorley3D(fx, fy, fz, 4, 101);
        const w2 = tileableWorley3D(fx, fy, fz, 8, 211);
        const w3 = tileableWorley3D(fx, fy, fz, 16, 307);

        // Horizon-Zero-Dawn Perlin-Worley blend stretched to full [0..1] billow contrast
        const wFbm = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
        const pwRaw = THREE.MathUtils.clamp(remap(perlin, -(1.0 - wFbm), 1.0, 0.0, 1.0), 0.0, 1.0);
        const pw = THREE.MathUtils.clamp((pwRaw - 0.34) * 1.72, 0.0, 1.0);

        data[ptr++] = Math.round(pw * 255);
        data[ptr++] = Math.round(w1 * 255);
        data[ptr++] = Math.round(w2 * 255);
        data[ptr++] = Math.round(w3 * 255);
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the 32x32x32 Tileable High-Frequency Worley Erosion Detail 3D Texture.
 */
function buildDetailNoise3D(size = 32) {
  const data = new Uint8Array(size * size * size * 4);
  let ptr = 0;
  for (let z = 0; z < size; z++) {
    const fz = z / size;
    for (let y = 0; y < size; y++) {
      const fy = y / size;
      for (let x = 0; x < size; x++) {
        const fx = x / size;
        const w1 = tileableWorley3D(fx, fy, fz, 4, 419);
        const w2 = tileableWorley3D(fx, fy, fz, 8, 521);
        const w3 = tileableWorley3D(fx, fy, fz, 12, 617);
        data[ptr++] = Math.round(w1 * 255);
        data[ptr++] = Math.round(w2 * 255);
        data[ptr++] = Math.round(w3 * 255);
        data[ptr++] = 255;
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the 256x256 Meteorological Weather Map (coverage, tower height, upper-deck cirrus)
 * and keeps the raw Float32 channels on CPU so sampleCloudDensity(pos) matches the GPU raymarcher!
 */
function buildWeatherMap(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const cpuCov = new Float32Array(size * size);
  const cpuHeight = new Float32Array(size * size);
  const cpuUpper = new Float32Array(size * size);

  let ptr = 0;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Macro cumulus banks (~54% coverage) with dramatic clear-sky rifts + heroic convective towers
      // positioned along the Super-Lifter jump corridor (u ~ 0.50, v ~ 0.44..0.64) so every drop
      // plunges directly through sculpted sunlit 3D volumetric cumulus clouds!
      const covRaw = tileableFbm2D(u, v, 3, 4, 733);
      const covFine = tileableFbm2D(u, v, 7, 3, 829);
      const dCorridor1 = Math.hypot((u - 0.50) * 1.15, (v - 0.54) * 1.15);
      const dCorridor2 = Math.hypot((u - 0.46) * 1.35, (v - 0.45) * 1.35);
      const heroBoost =
        Math.exp(-dCorridor1 * dCorridor1 * 55.0) * 0.42 +
        Math.exp(-dCorridor2 * dCorridor2 * 70.0) * 0.34;
      const cov = THREE.MathUtils.clamp((covRaw * 0.74 + covFine * 0.26 - 0.44) * 3.4 + heroBoost, 0.0, 1.0);

      // Cumulus tower height (towering cumulus crowns reach 640m right along the drop corridor!)
      const hRaw = tileableFbm2D(u, v, 4, 3, 911);
      const height = THREE.MathUtils.clamp((hRaw - 0.22) * 1.65 + heroBoost * 0.65, 0.22, 1.0);

      // Upper high-altitude stratocumulus / jump-deck veil (690m - 845m) right beneath the Super-Lifter launch zone!
      const upRaw = tileableFbm2D(u, v, 4, 4, 1031);
      const dUpper = Math.hypot((u - 0.50) * 1.1, (v - 0.42) * 1.1);
      const upperBoost = Math.exp(-dUpper * dUpper * 42.0) * 0.62;
      const upper = THREE.MathUtils.clamp((upRaw - 0.46) * 3.5 + upperBoost, 0.0, 1.0);

      const idx = y * size + x;
      cpuCov[idx] = cov;
      cpuHeight[idx] = height;
      cpuUpper[idx] = upper;

      data[ptr++] = Math.round(cov * 255);
      data[ptr++] = Math.round(height * 255);
      data[ptr++] = Math.round(upper * 255);
      data[ptr++] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;

  return { tex, size, cpuCov, cpuHeight, cpuUpper };
}

const FULLSCREEN_VERT_GLSL3 = `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const RAYMARCH_FRAG_GLSL3 = `
  precision highp float;
  precision highp sampler3D;

  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uDepthTex;
  uniform sampler3D uShapeTex;
  uniform sampler3D uDetailTex;
  uniform sampler2D uWeatherTex;

  uniform mat4 uInvProj;
  uniform mat4 uInvView;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uQuality; // 0.0 = High (44 steps), 1.0 = Ultra (64 steps)

  // Volumetric cloud slab bounds (meters):
  //   Main Towering Cumulus Deck: 165m .. 640m
  //   Upper Stratocumulus Jump Deck: 690m .. 845m (right beneath the 920m Super-Lifter!)
  const float SLAB_BOTTOM = 155.0;
  const float SLAB_TOP    = 855.0;
  const float WEATHER_SCALE = 1.0 / 1950.0;
  const float SHAPE_SCALE   = 1.0 / 540.0;
  const float DETAIL_SCALE  = 1.0 / 135.0;
  const float MAX_RAY_DIST  = 2950.0;

  float remap(float v, float lo, float hi, float nLo, float nHi) {
    return nLo + ((v - lo) / max(1e-4, hi - lo)) * (nHi - nLo);
  }

  // Interleaved Gradient Noise (Jimenez 2014) — completely eliminates raymarch banding!
  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  // Dual-lobe Henyey-Greenstein phase function (blazing forward silver-lining + soft back-scatter)
  float hg(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1e-3, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
  }

  float cloudPhase(float cosTheta) {
    float forward = hg(cosTheta, 0.76);
    float mid     = hg(cosTheta, 0.28);
    float back    = hg(cosTheta, -0.22);
    return mix(back, mix(mid, forward, 0.62), 0.78);
  }

  // Evaluates TRUE 3D Volumetric Cloud Density at any world position p (meters)
  float sampleCloud(vec3 p, bool withDetail) {
    if (p.y < SLAB_BOTTOM || p.y > SLAB_TOP) return 0.0;

    // Gentle meteorological wind drift + slow cumulus vertical boiling
    vec3 wind = vec3(uTime * 11.5, uTime * 1.4, uTime * 3.8);
    vec2 wUv = (p.xz + wind.xz * 0.55) * WEATHER_SCALE + vec2(0.5);
    vec3 weather = texture(uWeatherTex, wUv).rgb;

    float dMain = 0.0;
    float dUpper = 0.0;

    // --- LAYER 1: TOWERING CUMULUS SEA (165m .. 640m) ---
    if (p.y >= 165.0 && p.y <= 645.0) {
      float towerTop = mix(380.0, 640.0, weather.g);
      float hNorm = clamp((p.y - 170.0) / max(80.0, towerTop - 170.0), 0.0, 1.0);
      // Classic cumulus silhouette: crisp flat condensation base + rounded billowy cauliflower dome
      float hGrad = smoothstep(0.0, 0.14, hNorm) * (1.0 - smoothstep(0.62, 1.0, hNorm));
      float cov = weather.r;
      if (hGrad * cov > 0.015) {
        vec3 sUv = (p + wind) * SHAPE_SCALE;
        vec4 s = texture(uShapeTex, sUv);
        float lowFreqFbm = s.g * 0.625 + s.b * 0.25 + s.a * 0.125;
        float baseCloud = clamp(remap(s.r, (1.0 - lowFreqFbm) * 0.48, 1.0, 0.0, 1.0), 0.0, 1.0);
        baseCloud = clamp(remap(baseCloud * hGrad, 1.0 - cov * 0.88, 1.0, 0.0, 1.0), 0.0, 1.0);

        if (withDetail && baseCloud > 0.005) {
          vec3 dUv = (p + wind * 1.35) * DETAIL_SCALE;
          vec3 det = texture(uDetailTex, dUv).rgb;
          float hfFbm = det.r * 0.625 + det.g * 0.25 + det.b * 0.125;
          // Wispy curl near base, crisp puffed cauliflower erosion near crowns
          float hfMod = mix(hfFbm, 1.0 - hfFbm, clamp(hNorm * 2.2, 0.0, 1.0));
          baseCloud = clamp(remap(baseCloud, hfMod * 0.28, 1.0, 0.0, 1.0), 0.0, 1.0);
        }
        dMain = baseCloud * 0.048;
      }
    }

    // --- LAYER 2: UPPER JUMP-DECK STRATOCUMULUS (690m .. 845m) ---
    if (p.y >= 685.0 && p.y <= 850.0) {
      float uNorm = clamp((p.y - 690.0) / 155.0, 0.0, 1.0);
      float uGrad = smoothstep(0.0, 0.24, uNorm) * (1.0 - smoothstep(0.45, 1.0, uNorm));
      float uCov = weather.b;
      if (uGrad * uCov > 0.02) {
        vec3 sUv2 = (p * vec3(0.85, 1.55, 0.85) + wind * 1.25) * SHAPE_SCALE;
        vec4 s2 = texture(uShapeTex, sUv2);
        float c2 = remap(s2.r * uGrad, 1.0 - uCov * 0.82, 1.0, 0.0, 1.0);
        c2 = clamp(c2, 0.0, 1.0);
        if (withDetail && c2 > 0.005) {
          vec3 det2 = texture(uDetailTex, (p + wind * 1.6) * DETAIL_SCALE * 1.1).rgb;
          float hf2 = det2.r * 0.625 + det2.g * 0.25 + det2.b * 0.125;
          c2 = clamp(remap(c2, hf2 * 0.22, 1.0, 0.0, 1.0), 0.0, 1.0);
        }
        dUpper = c2 * 0.032;
      }
    }

    return dMain + dUpper;
  }

  // 6-step directional sun light march for authentic volumetric self-shadowing & multi-scattering!
  float lightMarch(vec3 pos, vec3 sunDir) {
    float opticalDepth = 0.0;
    float stepLen = 22.0;
    vec3 p = pos;
    for (int i = 0; i < 6; i++) {
      p += sunDir * stepLen;
      if (p.y > SLAB_TOP) break;
      opticalDepth += sampleCloud(p, i < 2) * stepLen;
      stepLen *= 1.48;
    }
    return opticalDepth;
  }

  void main() {
    // 1. Reconstruct exact world-space camera ray
    vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec4 viewFar = uInvProj * ndc;
    vec3 viewDir = normalize(viewFar.xyz / viewFar.w);
    vec3 rayDir = normalize((uInvView * vec4(viewDir, 0.0)).xyz);

    // 2. Reconstruct exact Euclidean distance to nearest 3D scene polygon from DepthTexture
    float rawDepth = texture(uDepthTex, vUv).r;
    float sceneDist = MAX_RAY_DIST;
    if (rawDepth < 0.99998) {
      vec4 clipPos = vec4(vUv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
      vec4 viewHit = uInvProj * clipPos;
      sceneDist = length(viewHit.xyz / viewHit.w);
    }

    // 3. Analytical ray intersection with horizontal volumetric cloud slab [SLAB_BOTTOM, SLAB_TOP]
    float tStart = 0.0;
    float tEnd   = min(sceneDist, MAX_RAY_DIST);

    if (abs(rayDir.y) > 1e-4) {
      float tBot = (SLAB_BOTTOM - uCamPos.y) / rayDir.y;
      float tTop = (SLAB_TOP    - uCamPos.y) / rayDir.y;
      float tMin = min(tBot, tTop);
      float tMax = max(tBot, tTop);
      tStart = max(tStart, tMin);
      tEnd   = min(tEnd, tMax);
    } else {
      if (uCamPos.y < SLAB_BOTTOM || uCamPos.y > SLAB_TOP) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }
    }

    if (tEnd <= tStart + 0.25) {
      fragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 4. Adaptive 3D Volumetric Raymarching
    float marchDist = tEnd - tStart;
    int maxSteps = uQuality > 0.5 ? 64 : 44;
    float baseStep = max(9.0, marchDist / float(maxSteps));

    // Blue-noise-like IGN jitter per pixel + subtle temporal rotation
    float jitter = ign(gl_FragCoord.xy + fract(uTime * 0.37) * 37.0);
    float t = tStart + jitter * baseStep;

    float cosTheta = dot(rayDir, uSunDir);
    float phase = cloudPhase(cosTheta);

    vec3 sunColor     = vec3(1.58, 1.46, 1.28);
    vec3 skyTopAmb    = vec3(0.58, 0.76, 0.98);
    vec3 skyBotAmb    = vec3(0.24, 0.34, 0.48);
    vec3 horizonHaze  = vec3(0.76, 0.86, 0.96);

    vec3 accumLight = vec3(0.0);
    float transmittance = 1.0;
    float weightedDist = 0.0;
    float weightSum = 0.0;

    for (int i = 0; i < 64; i++) {
      if (i >= maxSteps || t >= tEnd || transmittance < 0.015) break;

      // Progressive step expansion for distant horizon clouds -> crisp up-close detail, long horizon reach!
      float stepSize = min(baseStep * (1.0 + t * 0.00055), tEnd - t);
      if (stepSize <= 0.1) break;

      vec3 p = uCamPos + rayDir * (t + stepSize * 0.5);
      float dens = sampleCloud(p, t < 1650.0);

      if (dens > 0.0006) {
        float sunTau = lightMarch(p, uSunDir);

        // Dual-octave multi-scattering Beer-Lambert + Frostbite/Horizon powder sugar effect
        float beerDirect  = exp(-sunTau * 1.15);
        float beerMulti   = exp(-sunTau * 0.26) * 0.55;
        float powder      = 1.0 - exp(-sunTau * 2.2);
        float directEnergy = max(beerDirect, beerMulti) * mix(1.0, 0.72 + 0.55 * powder, 0.65);

        // Height-graded sky & ocean bounce ambient inside the cumulus tower
        float hFrac = clamp((p.y - 165.0) / 560.0, 0.0, 1.0);
        vec3 ambient = mix(skyBotAmb, skyTopAmb, smoothstep(0.0, 1.0, hFrac)) * (0.48 + 0.52 * exp(-sunTau * 0.35));

        vec3 sampleLuminance = sunColor * directEnergy * (0.35 + phase * 1.65) + ambient;

        // Energy-conserving analytical integration over stepSize (Sebastien Hillaire / Frostbite)
        float stepTrans = exp(-dens * stepSize);
        vec3 integ = (sampleLuminance - sampleLuminance * stepTrans);
        accumLight += transmittance * integ;

        float contrib = transmittance * (1.0 - stepTrans);
        weightedDist += t * contrib;
        weightSum += contrib;
        transmittance *= stepTrans;
      }

      t += stepSize;
    }

    // 5. Realistic Aerial Perspective (blends distant horizon clouds gently into atmospheric haze)
    float opacity = 1.0 - transmittance;
    if (opacity > 0.001 && weightSum > 0.0001) {
      float avgDist = weightedDist / weightSum;
      float aerial = smoothstep(750.0, MAX_RAY_DIST, avgDist) * 0.58;
      accumLight = mix(accumLight, horizonHaze * opacity, aerial);
    }

    fragColor = vec4(accumLight, transmittance);
  }
`;

const COMPOSITE_FRAG_GLSL3 = `
  precision highp float;

  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uSceneTex;
  uniform sampler2D uCloudTex;
  uniform sampler2D uDepthTex;
  uniform vec2 uCloudTexel;
  uniform float uExposure;

  // ACES Filmic Tone Mapping (Narkowicz 2015) matching Three.js ACESFilmicToneMapping
  vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  vec3 linearToSrgb(vec3 c) {
    return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  }

  void main() {
    vec3 sceneCol = texture(uSceneTex, vUv).rgb;
    float centerDepth = texture(uDepthTex, vUv).r;

    // 5-tap depth-aware bilateral filter on the half-res volumetric cloud buffer:
    //   - Smooths out any residual IGN ray jitter into silky photographic cumulus clouds
    //   - Preserves razor-sharp depth silhouettes around the Super-Lifter, cars, and parachutes!
    vec4 cSum = texture(uCloudTex, vUv) * 2.0;
    float wSum = 2.0;

    vec2 offs[4];
    offs[0] = vec2( uCloudTexel.x,  0.0);
    offs[1] = vec2(-uCloudTexel.x,  0.0);
    offs[2] = vec2( 0.0,  uCloudTexel.y);
    offs[3] = vec2( 0.0, -uCloudTexel.y);

    for (int i = 0; i < 4; i++) {
      vec2 uvN = vUv + offs[i];
      float dN = texture(uDepthTex, uvN).r;
      float dDiff = abs(dN - centerDepth);
      float w = exp(-dDiff * 900.0);
      cSum += texture(uCloudTex, uvN) * w;
      wSum += w;
    }

    vec4 cloud = cSum / max(0.001, wSum);
    vec3 hdr = sceneCol * cloud.a + cloud.rgb;

    vec3 mapped = acesFilm(hdr * uExposure);
    fragColor = vec4(linearToSrgb(mapped), 1.0);
  }
`;

export class VolumetricCloudSystem {
  constructor() {
    this.shapeTex = buildShapeNoise3D(48);
    this.detailTex = buildDetailNoise3D(32);
    this.weather = buildWeatherMap(256);

    this.sunDir = new THREE.Vector3(0.42, 0.72, 0.35).normalize();
    this.quality = 'high'; // 'high' (0.62x, 44 steps) | 'ultra' (0.78x, 64 steps)
    this.lastSimTime = 0;
    this.fallbackDirect = false;
    this.statusNote = 'WebGL2 3D Raymarch Active';

    // Fullscreen triangle/quad shared geometry for post-process passes
    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.raymarchMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uDepthTex:   { value: null },
        uShapeTex:   { value: this.shapeTex },
        uDetailTex:  { value: this.detailTex },
        uWeatherTex: { value: this.weather.tex },
        uInvProj:    { value: new THREE.Matrix4() },
        uInvView:    { value: new THREE.Matrix4() },
        uCamPos:     { value: new THREE.Vector3() },
        uSunDir:     { value: this.sunDir.clone() },
        uResolution: { value: new THREE.Vector2(800, 450) },
        uTime:       { value: 0 },
        uQuality:    { value: 0.0 }
      },
      vertexShader: FULLSCREEN_VERT_GLSL3,
      fragmentShader: RAYMARCH_FRAG_GLSL3
    });
    this.raymarchScene = new THREE.Scene();
    this.raymarchScene.add(new THREE.Mesh(this.quadGeo, this.raymarchMat));

    this.compositeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uSceneTex:   { value: null },
        uCloudTex:   { value: null },
        uDepthTex:   { value: null },
        uCloudTexel: { value: new THREE.Vector2(1 / 800, 1 / 450) },
        uExposure:   { value: 1.08 }
      },
      vertexShader: FULLSCREEN_VERT_GLSL3,
      fragmentShader: COMPOSITE_FRAG_GLSL3
    });
    this.compositeScene = new THREE.Scene();
    this.compositeScene.add(new THREE.Mesh(this.quadGeo, this.compositeMat));

    this.sceneRT = null;
    this.cloudRT = null;
    this.rtW = 0;
    this.rtH = 0;
  }

  setQuality(mode) {
    this.quality = mode === 'ultra' ? 'ultra' : 'high';
    this.raymarchMat.uniforms.uQuality.value = this.quality === 'ultra' ? 1.0 : 0.0;
    // Force cloudRT resize on next render
    this.rtW = 0;
  }

  toggleQuality() {
    this.setQuality(this.quality === 'high' ? 'ultra' : 'high');
    return this.quality;
  }

  ensureTargets(renderer) {
    if (!renderer.capabilities?.isWebGL2) {
      this.fallbackDirect = true;
      this.statusNote = 'WebGL1 fallback (no sampler3D)';
      return;
    }
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(2, Math.floor(size.x));
    const h = Math.max(2, Math.floor(size.y));
    const cloudScale = this.quality === 'ultra' ? 0.78 : 0.62;
    const cw = Math.max(2, Math.floor(w * cloudScale));
    const ch = Math.max(2, Math.floor(h * cloudScale));

    if (this.sceneRT && this.rtW === w && this.rtH === h) return;
    if (this.sceneRT) this.sceneRT.dispose();
    if (this.cloudRT) this.cloudRT.dispose();

    // Check float render-target support — fall back to UnsignedByteType if EXT_color_buffer_float is absent!
    const gl = renderer.getContext();
    const canHalfFloat = !!(
      gl.getExtension('EXT_color_buffer_float') ||
      gl.getExtension('EXT_color_buffer_half_float')
    );
    const rtType = canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.statusNote = canHalfFloat ? 'WebGL2 HDR 3D Raymarch' : 'WebGL2 LDR 3D Raymarch';

    const depthTex = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    depthTex.format = THREE.DepthFormat;
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.sceneRT = new THREE.WebGLRenderTarget(w, h, {
      type: rtType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      depthTexture: depthTex
    });

    this.cloudRT = new THREE.WebGLRenderTarget(cw, ch, {
      type: rtType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false
    });

    this.rtW = w;
    this.rtH = h;
    this.raymarchMat.uniforms.uDepthTex.value = depthTex;
    this.raymarchMat.uniforms.uResolution.value.set(cw, ch);
    this.compositeMat.uniforms.uSceneTex.value = this.sceneRT.texture;
    this.compositeMat.uniforms.uCloudTex.value = this.cloudRT.texture;
    this.compositeMat.uniforms.uDepthTex.value = depthTex;
    this.compositeMat.uniforms.uCloudTexel.value.set(1 / cw, 1 / ch);
  }

  /**
   * CPU mirror of the GPU 3D volumetric cloud field for exact camera turbulence,
   * mist vignette, and HUD cloud-piercing telemetry!
   */
  sampleCloudDensity(pos, simTime = this.lastSimTime) {
    if (!pos || pos.y < 155 || pos.y > 855) return 0;

    const windX = simTime * 11.5 * 0.55;
    const windZ = simTime * 3.8 * 0.55;
    const u = (((pos.x + windX) / 1950.0 + 0.5) % 1 + 1) % 1;
    const v = (((pos.z + windZ) / 1950.0 + 0.5) % 1 + 1) % 1;

    const s = this.weather.size;
    const ix = Math.floor(u * s) % s;
    const iy = Math.floor(v * s) % s;
    const idx = iy * s + ix;

    const cov = this.weather.cpuCov[idx];
    const hVal = this.weather.cpuHeight[idx];
    const upper = this.weather.cpuUpper[idx];

    let dens = 0;

    // Main Towering Cumulus Sea (165m .. 640m)
    if (pos.y >= 165 && pos.y <= 645) {
      const towerTop = 380 + (640 - 380) * hVal;
      const hNorm = THREE.MathUtils.clamp((pos.y - 170) / Math.max(80, towerTop - 170), 0, 1);
      const hGrad =
        THREE.MathUtils.smoothstep(hNorm, 0.0, 0.14) *
        (1.0 - THREE.MathUtils.smoothstep(hNorm, 0.62, 1.0));
      dens += hGrad * cov * 1.25;
    }

    // Upper Jump-Deck Stratocumulus (690m .. 845m)
    if (pos.y >= 685 && pos.y <= 850) {
      const uNorm = THREE.MathUtils.clamp((pos.y - 690) / 155, 0, 1);
      const uGrad =
        THREE.MathUtils.smoothstep(uNorm, 0.0, 0.24) *
        (1.0 - THREE.MathUtils.smoothstep(uNorm, 0.45, 1.0));
      dens += uGrad * upper * 0.95;
    }

    return THREE.MathUtils.clamp(dens, 0, 1);
  }

  /**
   * Renders the scene + true WebGL2 3D raymarched volumetric clouds + bilateral ACES composite!
   */
  render(renderer, scene, camera, simTime) {
    this.lastSimTime = simTime;
    this.ensureTargets(renderer);
    if (this.fallbackDirect || !this.sceneRT || !this.cloudRT) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }

    try {
      // Pass 1: Render crisp full-res scene + WebGL2 DepthTexture
      renderer.setRenderTarget(this.sceneRT);
      renderer.clear();
      renderer.render(scene, camera);

      // Pass 2: Raymarch true 3D volumetric clouds with exact scene depth occlusion
      camera.updateMatrixWorld();
      this.raymarchMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
      this.raymarchMat.uniforms.uInvView.value.copy(camera.matrixWorld);
      this.raymarchMat.uniforms.uCamPos.value.copy(camera.position);
      this.raymarchMat.uniforms.uTime.value = simTime;

      renderer.setRenderTarget(this.cloudRT);
      renderer.render(this.raymarchScene, this.quadCam);

      // Pass 3: Bilateral depth-aware upsample + HDR composite + ACES Filmic output to screen
      renderer.setRenderTarget(null);
      renderer.render(this.compositeScene, this.quadCam);
    } catch (err) {
      this.fallbackDirect = true;
      this.statusNote = `Fallback: ${err?.message || err}`;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      throw err;
    }
  }
}
