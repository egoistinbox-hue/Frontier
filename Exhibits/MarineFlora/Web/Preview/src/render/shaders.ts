// GLSL of the live preview. Light, water and caustics follow WaterPortraitTracer.cpp; the surge follows CurrentDeformation.cpp line by line.

export const FULLSCREEN_VERTEX = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

const WATER_UNIFORMS = /* glsl */ `
uniform vec3 uSun, uSunlight, uZenith, uLevel, uDepths, uExtinction;
uniform sampler2D uCaustic;
uniform sampler2D uShadow;
uniform mat4 uShadowMatrix;
uniform float uClear, uTime, uShadowBias;
`;

const WATER_FUNCTIONS = /* glsl */ `
const float TAU = 6.28318530718;

vec3 waterRadiance(vec3 dir) {
  vec3 field = dir.z >= 0.0 ? mix(uLevel, uZenith, pow(dir.z, 1.15)) : mix(uLevel, uDepths, pow(-dir.z, 0.55));
  float glow = pow(max(0.0, dot(dir, uSun)), 9.0);
  return field + uZenith * (0.55 * glow);
}

float sunWeb(vec3 p) {
  vec2 q = p.xy - uSun.xy * (p.z / uSun.z);
  return 0.42 + 1.35 * texture(uCaustic, q * 0.95 + vec2(0.31, 0.17)).r + 0.75 * texture(uCaustic, q * 0.53 + vec2(0.70, 0.42)).g;
}

float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }

float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
                mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  return a * 2.0 - 1.0;
}

vec3 toShadow(vec3 p) { vec4 q = uShadowMatrix * vec4(p, 1.0); return q.xyz * 0.5 + 0.5; }

float shadowTap(vec3 q, float bias) {
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  return texture(uShadow, q.xy).r + bias < q.z ? 0.0 : 1.0;
}

const vec2 DISC[8] = vec2[8](vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621), vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893));

// x: soft sun visibility, y: how open the place is toward the bright water above
vec2 lightAccess(vec3 p, vec3 n) {
  vec3 q = toShadow(p + n * 0.006);
  float turn = hash12(gl_FragCoord.xy) * TAU;
  mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  float texel = 1.0 / float(textureSize(uShadow, 0).x);
  float sharp = 0.0, wide = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 d = spin * DISC[i];
    sharp += shadowTap(q + vec3(d * texel * 2.2, 0.0), uShadowBias);
    wide += shadowTap(q + vec3(d * texel * 36.0, 0.0), uShadowBias * 4.0);
  }
  return vec2(sharp, wide) * 0.125;
}

vec3 throughWater(vec3 radiance, vec3 dir, float dist) {
  vec3 pass = exp(-uExtinction * max(0.0, dist - uClear));
  return radiance * pass + waterRadiance(dir) * (1.0 - pass);
}
`;

export const PLANT_VERTEX = /* glsl */ `
in vec2 aNormal;
in vec4 aPigment;
in vec2 aMisc;
in vec4 aPlace;
in float aTurn;
uniform float uTime, uStrength, uPliancy, uStature, uSpan, uGrowth;
uniform mat4 uShadowMatrix;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vPigment;
out float vGrain;
out vec3 vRest;
flat out int vTissue;
const float TAU = 6.28318530718;

vec3 unfold(vec2 e) {
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}

// EvaluateSurgeOffset of CurrentDeformation.cpp
vec3 surgeOffset(vec3 p, float reach, float stature) {
  float lever = reach / stature;
  float bend = reach * lever / (0.35 + lever);
  float pace = TAU / 6.5;
  float phase = pace * uTime - 1.7 * lever - 0.35 * p.x;
  float surge = 0.62 * sin(phase) + 0.23 * sin(1.93 * phase + 1.3);
  float cross_ = 0.24 * sin(0.71 * phase + 2.1 + 0.4 * p.y);
  float drive = uPliancy * min(uStrength * 0.85, 0.85);
  float ripple = 5.5 / stature;
  float tempo = 2.6 + 1.4 / sqrt(max(stature, 0.05));
  float flutter = 0.030 * stature * lever * drive;
  float across = drive * bend;
  vec3 o = vec3(across * surge, across * cross_, 0.0);
  o.x += flutter * sin(tempo * uTime - ripple * p.z * 1.6 + ripple * p.y);
  o.y += flutter * sin(tempo * 0.83 * uTime - ripple * p.x * 1.4 + 1.7);
  o.z += flutter * 0.6 * sin(tempo * 1.21 * uTime - ripple * (p.x + p.y) * 1.2 + 0.6);
  o.z -= 0.5 * across * across * (surge * surge + cross_ * cross_) / max(reach, 0.05 * stature);
  return o;
}

void main() {
  float c = cos(aTurn), s = sin(aTurn);
  mat3 turn = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  float scale = aPlace.w * uGrowth;
  float reach01 = aMisc.y / 65535.0;
  vec3 metres = turn * position * scale;
  metres += surgeOffset(metres + vec3(aPlace.xy, 0.0), reach01 * uStature * scale, max(uStature * scale, 1.0e-4));
  vWorld = (metres + aPlace.xyz) / uSpan;
  vNormal = turn * unfold(aNormal);
  vPigment = aPigment.rgb * aPigment.rgb;
  vTissue = int(aPigment.a * 255.0 + 0.5);
  vGrain = aMisc.x / 32.0;
  vRest = position * (aPlace.w / uSpan);
#ifdef SHADOW_ONLY
  gl_Position = uShadowMatrix * vec4(vWorld, 1.0);
#else
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
#endif
}
`;

export const SHADOW_FRAGMENT = /* glsl */ `
out vec4 oColour;
void main() { oColour = vec4(1.0); }
`;

const SURFACE_LIGHT = /* glsl */ `
vec3 shadeSurface(vec3 world, vec3 n, vec3 pigment, float rough, float clear, float gloss, vec3 dir, float dist) {
  vec2 access = lightAccess(world, dot(n, uSun) >= 0.0 ? n : -n);
  float facing = dot(n, uSun);
  // Thin tissue above tints the light instead of blocking it
  vec3 veil = mix(vec3(0.085, 0.10, 0.07), vec3(1.0), access.x);
  vec3 sun = uSunlight * veil * sunWeb(world);
  vec3 glow = pow(pigment, vec3(0.68));
  vec3 reflected = pigment * sun * max(0.0, facing) * (1.0 - 0.45 * clear);
  float forward = 0.55 + 0.75 * pow(max(0.0, dot(dir, uSun)), 3.0);
  vec3 shone = glow * sun * clear * 0.95 * (max(0.0, -facing) + 0.10) * forward;
  float open = mix(0.34, 1.0, access.y);
  vec3 dome = mix(waterRadiance(normalize(n + vec3(0.0, 0.0, 0.35))) * 1.25, vec3(0.42, 0.42, 0.38) * (0.75 + 0.55 * clamp(n.z, 0.0, 1.0)), 0.45) * open;
  vec3 ambient = pigment * dome * (1.0 + 0.35 * clear) + glow * mix(uZenith, vec3(0.6, 0.6, 0.5), 0.6) * (0.16 * clear) * open;
  vec3 halfway = normalize(uSun - dir);
  float slope = rough * rough;
  float cosine = max(0.0, dot(n, halfway));
  float under = cosine * cosine * (slope * slope - 1.0) + 1.0;
  float peak = min(24.0, slope * slope / (3.14159 * under * under + 1.0e-7));
  float grazing = pow(1.0 - clamp(-dot(n, dir), 0.0, 1.0), 5.0);
  vec3 shine = sun * peak * (0.020 + 0.2 * grazing) * max(0.0, facing) * gloss * access.x;
  shine += waterRadiance(reflect(dir, n)) * (0.022 + 0.55 * grazing * (1.0 - rough)) * gloss * 1.4 * open;
  return throughWater(reflected + shone + ambient + shine, dir, dist);
}
`;

export const PLANT_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vPigment;
in float vGrain;
in vec3 vRest;
flat in int vTissue;
out vec4 oColour;
uniform float uWire;
${WATER_UNIFORMS}
${WATER_FUNCTIONS}
${SURFACE_LIGHT}
void main() {
  vec3 toward = vWorld - cameraPosition;
  float dist = length(toward);
  vec3 dir = toward / dist;
  vec3 n = normalize(vNormal);
  if (dot(n, dir) > 0.0 && gl_FrontFacing == false) n = -n;
  float rough = 0.88, clear = 0.0, gloss = 0.25;
  if (vTissue == 2)      { rough = 0.30; clear = 0.62; gloss = 1.0; }
  else if (vTissue == 0) { rough = 0.34; clear = 0.16; gloss = 1.0; }
  else if (vTissue == 7) { rough = 0.17; clear = 0.42; gloss = 1.7; }
  else if (vTissue == 8) { rough = 0.40; clear = 0.30; gloss = 1.0; }
  else if (vTissue == 5) { rough = 0.75; clear = 0.50; gloss = 0.4; }
  else if (vTissue == 9) { rough = 0.85; clear = 0.12; gloss = 0.35; }
  else if (vTissue == 6) { rough = 0.62; clear = 0.05; gloss = 0.6; }
  // Fine relief is read at the place of rest, so it rides with the moving tissue
  float fade = clamp(1.7 - dist * 0.24, 0.0, 1.0);
  vec3 pigment = vPigment;
  if (fade > 0.0) {
    vec3 cell = vRest * 260.0;
    vec3 bump = vec3(noise3(cell), noise3(cell + 17.3), noise3(cell + 41.7));
    float sharp = clamp(1.0 - length(fwidth(vRest)) * 170.0, 0.0, 1.0) * fade;
    n = normalize(n + bump * (vTissue == 7 ? 0.03 : 0.12) * sharp);
    pigment *= 1.0 + 0.16 * noise3(vRest * 180.0) * sharp + 0.10 * noise3(vRest * 34.0) * fade;
  }
  if (vGrain > 0.01) {
    float vein = abs(fract(vGrain) - 0.5) * 2.0;
    float sharp = clamp(1.0 - fwidth(vGrain) * 1.6, 0.0, 1.0);
    pigment *= mix(1.0, 0.82 + 0.30 * smoothstep(0.15, 0.75, vein), sharp);
  }
  pigment = max(pigment, vec3(0.002));
  vec3 colour = shadeSurface(vWorld, n, pigment, rough, clear, gloss, dir, dist);
  if (uWire > 0.5) colour = mix(colour, vec3(1.0, 0.86, 0.55), 0.55);
  oColour = vec4(colour, 1.0);
}
`;

export const GROUND_VERTEX = /* glsl */ `
in vec3 aTint;
in float aRock;
uniform mat4 uShadowMatrix;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vTint;
out float vRock;
void main() {
  vWorld = position;
  vNormal = normal;
  vTint = aTint;
  vRock = aRock;
#ifdef SHADOW_ONLY
  gl_Position = uShadowMatrix * vec4(position, 1.0);
#else
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
#endif
}
`;

export const GROUND_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vTint;
in float vRock;
out vec4 oColour;
${WATER_UNIFORMS}
${WATER_FUNCTIONS}
${SURFACE_LIGHT}
void main() {
  vec3 toward = vWorld - cameraPosition;
  float dist = length(toward);
  vec3 dir = toward / dist;
  vec3 n = normalize(vNormal);
  vec3 pigment = vTint;
  float near = clamp(1.4 - dist * 0.16, 0.0, 1.0);
  if (vRock > 0.5) {
    float crust = smoothstep(0.12, 0.42, noise3(vWorld * 17.0) * 0.8 + 0.6 * noise3(vWorld * 52.0) * 0.7);
    float turf = smoothstep(0.05, 0.40, noise3(vWorld * 13.0 + vec3(9.1, 2.0, 4.0)) * 0.8 + 0.4 * noise3(vWorld * 44.0));
    pigment = mix(pigment, vec3(0.40, 0.17, 0.21), 0.62 * crust);
    pigment = mix(pigment, vec3(0.13, 0.14, 0.045), 0.60 * turf * (1.0 - crust));
    pigment *= 0.80 + 0.45 * noise3(vWorld * 130.0) * near + 0.30 * noise3(vWorld * 380.0) * near;
    n = normalize(n + 0.5 * near * vec3(noise3(vWorld * 110.0), noise3(vWorld * 110.0 + 9.0), noise3(vWorld * 110.0 + 23.0)));
  } else {
    pigment *= 0.90 + 0.22 * noise3(vWorld * 420.0) * near + 0.14 * noise3(vWorld * 7.0);
    n = normalize(n + 0.18 * near * vec3(noise3(vWorld * 260.0), noise3(vWorld * 260.0 + 9.0), 0.0));
  }
  oColour = vec4(shadeSurface(vWorld, n, max(pigment, vec3(0.002)), 0.88, 0.0, 0.25, dir, dist), 1.0);
}
`;

// Same series as EvaluateCaustic, one period per tile, animated
export const CAUSTIC_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 oColour;
uniform float uTime;
float web(vec2 uv, float phase) {
  vec2 p = mod(uv * 6.28318530718, 6.28318530718) - 250.0;
  vec2 i = p;
  float sum = 1.0;
  for (int turn = 0; turn < 4; turn++) {
    float t = phase * (1.0 - 3.5 / float(turn + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    vec2 d = vec2(p.x * 0.005 / sin(i.x + t), p.y * 0.005 / cos(i.y + t));
    sum += 1.0 / max(1.0e-4, length(d));
  }
  sum = 1.17 - pow(sum / 4.0, 1.4);
  return min(1.0, pow(abs(sum), 8.0));
}
void main() { oColour = vec4(web(vUv, 7.3 + uTime * 0.42), web(vUv, 3.1 + uTime * 0.30), 0.0, 1.0); }
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 oColour;
uniform mat4 uUnproject;
uniform vec3 uEye;
${WATER_UNIFORMS}
${WATER_FUNCTIONS}
void main() {
  vec4 far = uUnproject * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(far.xyz / far.w - uEye);
  vec3 colour = waterRadiance(dir);
  // The underside of the surface, seen when looking up
  float up = smoothstep(0.30, 0.95, dir.z);
  if (up > 0.0) {
    vec2 q = dir.xy / max(dir.z, 0.2);
    float shimmer = texture(uCaustic, q * 0.23 + uTime * 0.004).r + 0.6 * texture(uCaustic, q * 0.11 - uTime * 0.003).g;
    colour += uZenith * shimmer * up * 1.3;
  }
  oColour = vec4(colour, 1.0);
}
`;

export const SHAFT_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 oColour;
uniform sampler2D uDepth;
uniform mat4 uUnproject;
uniform vec3 uEye;
uniform float uShafts;
${WATER_UNIFORMS}
${WATER_FUNCTIONS}
void main() {
  float depth = texture(uDepth, vUv).r;
  vec4 hit = uUnproject * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
  vec3 toward = hit.xyz / hit.w - uEye;
  float farthest = min(length(toward), 6.0);
  vec3 dir = normalize(toward);
  const int STEPS = 22;
  float jitter = hash12(gl_FragCoord.xy + fract(uTime) * 61.0);
  float shaft = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float along = farthest * (float(i) + jitter) / float(STEPS);
    vec3 p = uEye + dir * along;
    float w = sunWeb(p * 0.55) - 0.42;
    shaft += 1.6 * w * w * exp(-0.20 * along) * mix(0.18, 1.0, shadowTap(toShadow(p), 0.002));
  }
  shaft *= farthest / float(STEPS) * 0.10 * uShafts * (0.35 + pow(max(0.0, dot(dir, uSun)), 2.0) + 0.5 * clamp(dir.z + 0.35, 0.0, 1.0));
  oColour = vec4((uZenith + vec3(0.04, 0.04, 0.03)) * shaft, 1.0);
}
`;

export const GLARE_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 oColour;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uThreshold;
void main() {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float weight = exp(-float(i * i) / 16.0);
    vec3 tap = min(texture(uSource, vUv + uStep * float(i)).rgb, vec3(6.0));
    float peak = max(tap.r, max(tap.g, tap.b));
    sum += tap * weight * (uThreshold > 0.0 ? smoothstep(uThreshold, uThreshold * 2.2, peak) : 1.0);
    total += weight;
  }
  oColour = vec4(sum / total, 1.0);
}
`;

export const FINISH_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 oColour;
uniform sampler2D uScene, uShaftMap, uGlare;
uniform float uExposure, uTime;
uniform vec2 uShaftTexel;
float curve(float x) { x = max(0.0, x) * 0.72; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 away = (vUv - 0.5) * 2.0;
  vec2 fringe = away * dot(away, away) * 0.0009;
  vec3 colour = vec3(texture(uScene, vUv + fringe).r, texture(uScene, vUv).g, texture(uScene, vUv - fringe).b);
  vec3 shaft = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) shaft += texture(uShaftMap, vUv + vec2(x, y) * uShaftTexel * 1.4).rgb;
  colour += shaft / 9.0 + texture(uGlare, vUv).rgb * 0.16;
  colour *= uExposure * (1.0 - 0.17 * dot(away, away));
  colour = vec3(curve(colour.r), curve(colour.g), curve(colour.b));
  colour = mix(colour * 12.92, 1.055 * pow(colour, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, colour));
  colour += (grain(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) / 160.0;
  oColour = vec4(colour, 1.0);
}
`;

export const SNOW_VERTEX = /* glsl */ `
in float aSize;
uniform float uTime, uPixels;
out float vFade;
void main() {
  // Wrap a box of drifting particles around the lens
  vec3 drift = position + vec3(uTime * 0.030, sin(uTime * 0.2 + position.x * 9.0) * 0.02, -uTime * 0.012);
  vec3 cell = cameraPosition + (fract((drift - cameraPosition) / 5.0 + 0.5) - 0.5) * 5.0;
  vec4 eye = viewMatrix * vec4(cell, 1.0);
  float dist = max(0.05, -eye.z);
  vFade = smoothstep(0.08, 0.45, dist) * (1.0 - smoothstep(1.6, 2.5, dist));
  gl_Position = projectionMatrix * eye;
  gl_PointSize = clamp(uPixels * aSize / dist, 1.0, 9.0);
}
`;

export const SNOW_FRAGMENT = /* glsl */ `
precision highp float;
in float vFade;
out vec4 oColour;
uniform vec3 uTint;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  oColour = vec4(uTint * vFade * smoothstep(1.0, 0.1, r) * 0.5, 1.0);
}
`;
