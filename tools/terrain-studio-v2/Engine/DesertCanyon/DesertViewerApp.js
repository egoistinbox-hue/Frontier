/**
 * Zero-dependency WebGL2 flat-shaded PBR renderer & interactive viewer
 * for the 10 Procedural Desert Rocky Canyon Landscapes.
 *
 * Features:
 *   - 2048×2048 directional shadow map with 3×3 PCF soft filtering & normal bias.
 *   - Procedural atmospheric desert sky dome (zenith/mid/horizon + Mie sun halo).
 *   - Strictly flat textures (zero bitmap images):
 *       0 = Banded Flat (smooth sculpted terrain + crisp faceted rock breaks + flat strata bands)
 *       1 = Crisp Faceted (pure hard-edge dFdx/dFdy low-poly/flat-shaded triangles)
 *       2 = Clay Maquette (neutral warm gypsum clay for inspecting silhouette & falloff)
 *   - Analytic domain-warped wind-perpendicular ripples on windward sand slopes.
 *   - Semi-transparent turquoise/emerald water (depth absorption, flat foam rim,
 *     sky Fresnel reflection) + animated cascading waterfall curtain.
 *   - Orbit / pan / zoom + WASD/QE fly camera + 4 smooth camera presets + .OBJ export.
 */

import { DESERT_MAPS, buildDesertWorld, exportDesertWorldToObj } from './DesertMaps.js';
import { clamp, lerp, hexRgb, DEG2RAD } from './DesertNoise.js';

const SHADOW_RES = 2048;

/* ============================================================================
 *  MINIMAL MAT4 / VEC3 MATH (COLUMN-MAJOR FOR WEBGL)
 * ========================================================================== */

function mat4Identity()
{
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
}

function mat4Perspective(fovRad, aspect, near, far)
{
    const m = new Float32Array(16);
    const f = 1 / Math.tan(fovRad * 0.5);
    const nf = 1 / (near - far);
    m[0] = f / Math.max(0.05, aspect);
    m[5] = f;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = 2 * far * near * nf;
    return m;
}

function mat4Ortho(l, r, b, t, n, f)
{
    const m = new Float32Array(16);
    m[0] = 2 / (r - l);
    m[5] = 2 / (t - b);
    m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l);
    m[13] = -(t + b) / (t - b);
    m[14] = -(f + n) / (f - n);
    m[15] = 1;
    return m;
}

function mat4LookAt(eye, target, up = [0, 1, 0])
{
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1;
    zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz);
    if (xl < 1e-5) { xx = 1; xy = 0; xz = 0; }
    else { xx /= xl; xy /= xl; xz /= xl; }
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx;
    m[4] = xy; m[5] = yy; m[6] = zy;
    m[8] = xz; m[9] = yz; m[10] = zz;
    m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    m[15] = 1;
    return m;
}

function mat4Mul(a, b)
{
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++)
    {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4]     = a[0] * b0 + a[4] * b1 + a[8] * b2  + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2  + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
}

/* ============================================================================
 *  GLSL 300 ES SHADERS (FLAT PBR + SHADOWS + SKY + WATER)
 * ========================================================================== */

const SKY_VERT = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vNdc = p;
  gl_Position = vec4(p, 0.9999, 1.0);
}
`;

const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec2 uTanHalfFov;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uFogCol;
void main() {
  vec3 rd = normalize(uCamFwd + uCamRight * (vNdc.x * uTanHalfFov.x) + uCamUp * (vNdc.y * uTanHalfFov.y));
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 sky = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.24, h));
  sky = mix(sky, uSkyZenith, smoothstep(0.18, 0.82, h));
  // Warm atmospheric horizon band
  float hBand = exp(-abs(rd.y) * 14.0);
  sky = mix(sky, uFogCol * 1.08, hBand * 0.45);
  // Subtle solar Mie halo & crisp sun disc
  float sDot = max(dot(rd, uSunDir), 0.0);
  sky += uSunCol * pow(sDot, 12.0) * 0.28;
  sky += uSunCol * pow(sDot, 180.0) * 0.65;
  sky += uSunCol * smoothstep(0.99935, 0.99975, sDot) * 2.2;
  if (rd.y < 0.0) sky = mix(uFogCol, uFogCol * 0.88, clamp(-rd.y * 4.0, 0.0, 1.0));
  vec3 lin = pow(max(sky, vec3(0.0)), vec3(2.2));
  lin = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
  fragColor = vec4(pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;

const SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uLightVP;
void main() {
  gl_Position = uLightVP * vec4(aPos, 1.0);
}
`;

const SHADOW_FRAG = `#version 300 es
precision highp float;
void main() {}
`;

const OPAQUE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec3 aCol;
layout(location = 3) in vec4 aMeta; // (matId, ao, strata, rippleMask)
uniform mat4 uViewProj;
uniform mat4 uLightVP;
out vec3 vWorldPos;
out vec3 vSmoothNrm;
out vec3 vCol;
out vec4 vMeta;
out vec4 vShadowPos;
void main() {
  vWorldPos = aPos;
  vSmoothNrm = aNrm;
  vCol = aCol;
  vMeta = aMeta;
  vec3 biased = aPos + aNrm * 0.95;
  vShadowPos = uLightVP * vec4(biased, 1.0);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const OPAQUE_FRAG = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vWorldPos;
in vec3 vSmoothNrm;
in vec3 vCol;
in vec4 vMeta;
in vec4 vShadowPos;
out vec4 fragColor;

uniform sampler2DShadow uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogCol;
uniform float uFogDens;
uniform vec2 uWindDir;
uniform float uRippleStrength;
uniform int uShadingMode; // 0 = Banded Flat, 1 = Crisp Faceted, 2 = Clay Maquette
uniform float uSeed;

float sampleShadow(vec4 sp, float ndotl) {
  vec3 proj = sp.xyz / max(sp.w, 1e-5) * 0.5 + 0.5;
  if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 0.998) return 1.0;
  float bias = mix(0.0022, 0.0005, clamp(ndotl, 0.0, 1.0));
  float texel = 1.0 / ${SHADOW_RES.toFixed(1)};
  float acc = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      acc += texture(uShadowMap, vec3(proj.xy + vec2(float(dx), float(dy)) * texel * 1.35, proj.z - bias));
    }
  }
  return acc / 9.0;
}

void main() {
  float matId = vMeta.x;
  float ao = vMeta.y;
  float rippleW = vMeta.w;

  // Hard geometric face normal via screen-space derivatives
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 smoothN = normalize(vSmoothNrm);
  if (!gl_FrontFacing) {
    flatN = -flatN;
    smoothN = -smoothN;
  }

  vec3 N;
  if (uShadingMode == 1) {
    N = flatN;
  } else if (uShadingMode == 2) {
    N = normalize(mix(smoothN, flatN, matId > 3.5 ? 0.62 : 0.25));
  } else {
    // Banded Flat: silky dunes & graded roads, crisp sculptural bevels on 3D rocks & foliage
    float rockFacet = (matId > 4.5) ? 0.42 : ((matId > 3.5) ? 0.78 : 0.10);
    N = normalize(mix(smoothN, flatN, rockFacet));
  }

  vec3 albedo = (uShadingMode == 2)
    ? ((matId > 4.5) ? vec3(0.74, 0.70, 0.66) : ((matId > 1.5 && matId < 2.5) ? vec3(0.58, 0.56, 0.54) : vec3(0.84, 0.80, 0.75)))
    : vCol;

  float camDist = length(uCamPos - vWorldPos);

  // Subtle flat horizontal/banded mineral accent on cliffs & rocks (zero noise/bitmap texture!)
  if (uShadingMode != 2 && (matId > 4.5 || (matId < 0.5 && N.y < 0.72))) {
    float bandPhase = vWorldPos.y * 0.22 + vMeta.z * 3.1;
    float stepBand = smoothstep(0.42, 0.58, fract(bandPhase));
    float steep = 1.0 - smoothstep(0.55, 0.88, N.y);
    albedo *= mix(1.0, mix(0.91, 1.07, stepBand), steep * 0.55);
  }

  // Crisp analytic domain-warped wind-perpendicular ripples on dry windward sand slopes
  if (rippleW > 0.05 && uRippleStrength > 0.01 && uShadingMode != 1) {
    float distFade = (1.0 - smoothstep(140.0, 680.0, camDist)) * rippleW * uRippleStrength;
    if (distFade > 0.02) {
      vec2 wDir = normalize(uWindDir);
      vec2 wPerp = vec2(-wDir.y, wDir.x);
      float along = dot(vWorldPos.xz, wDir);
      float across = dot(vWorldPos.xz, wPerp);
      float warp = (sin(across * 0.082 + along * 0.015 + uSeed * 0.03) * 0.65
                  + sin(across * 0.19 - along * 0.034 + 1.4) * 0.35) * 3.2;
      float ph = fract((along + warp) * 0.24);
      float asym = ph < 0.76 ? (0.34 * (ph / 0.76)) : (-1.05 * (1.0 - (ph - 0.76) / 0.24));
      float rAmp = asym * 0.15 * distFade;
      N = normalize(N + vec3(wDir.x * rAmp, 0.0, wDir.y * rAmp));
      albedo *= (1.0 + asym * -0.048 * distFade);
    }
  }

  // Subtle flat center track stripes on graded dirt/asphalt road
  if (matId > 1.5 && matId < 2.5 && uShadingMode != 2) {
    albedo *= 0.96;
  }

  vec3 L = uSunDir;
  vec3 V = normalize(uCamPos - vWorldPos);
  float ndotl = max(dot(N, L), 0.0);
  float shadow = sampleShadow(vShadowPos, ndotl);

  // Convert sRGB flat mineral palette & sky tones to linear for faithful lighting
  vec3 albLin = pow(max(albedo, vec3(0.0)), vec3(2.2));
  vec3 sunLin = pow(max(uSunCol, vec3(0.0)), vec3(2.2));
  vec3 skyZLin = pow(max(uSkyZenith, vec3(0.0)), vec3(2.2));
  vec3 skyHLin = pow(max(uSkyHorizon, vec3(0.0)), vec3(2.2));
  vec3 fogLin = pow(max(uFogCol, vec3(0.0)), vec3(2.2));

  // Direct warm sunlight + cool hemisphere sky fill + warm desert ground bounce!
  vec3 direct = sunLin * ndotl * shadow * 2.15;
  float hemi = N.y * 0.5 + 0.5;
  vec3 skyFill = mix(skyHLin * 0.28, skyZLin * 0.42 + vec3(0.04, 0.06, 0.09), hemi);
  vec3 bounce = skyHLin * clamp(-N.y * 0.45 + 0.45, 0.0, 1.0) * 0.22;
  vec3 backRim = sunLin * pow(max(dot(-L, N), 0.0), 2.0) * 0.06 * (1.0 - shadow * 0.5);

  // Subtle broad specular glint on sunlit dry sand & rocks
  vec3 H = normalize(L + V);
  float specPow = (matId > 0.5 && matId < 1.5) ? 28.0 : 18.0;
  float specAmt = (matId > 0.5 && matId < 1.5) ? 0.045 : 0.022;
  vec3 spec = sunLin * pow(max(dot(N, H), 0.0), specPow) * specAmt * shadow;

  vec3 color = albLin * (direct + (skyFill + bounce + backRim) * ao) + spec;

  // Exponential distance + slight height-based desert atmospheric haze (blends seamlessly into sky!)
  float heightFade = exp(-max(0.0, vWorldPos.y) * 0.0020);
  float fogAmt = 1.0 - exp(-pow(camDist * uFogDens * (0.82 + 0.28 * heightFade), 1.32));
  fogAmt = clamp(fogAmt, 0.0, 1.0);
  color = mix(color, fogLin, fogAmt);

  // Clean ACES filmic tone mapping + sRGB gamma (identical to sky & water shaders)
  color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(color, 1.0);
}
`;

const WATER_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec3 aCol;
layout(location = 3) in vec4 aMeta; // (isWaterfall, depth, u, v)
uniform mat4 uViewProj;
uniform float uTime;
out vec3 vWorldPos;
out vec3 vCol;
out vec4 vMeta;
void main() {
  vec3 p = aPos;
  if (aMeta.x < 0.5) {
    float wave = sin(p.x * 0.16 + uTime * 1.4) * cos(p.z * 0.14 - uTime * 1.1) * 0.09;
    p.y += wave;
  }
  vWorldPos = p;
  vCol = aCol;
  vMeta = aMeta;
  gl_Position = uViewProj * vec4(p, 1.0);
}
`;

const WATER_FRAG = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vCol;
in vec4 vMeta;
out vec4 fragColor;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uFogCol;
uniform float uFogDens;
uniform float uTime;
void main() {
  float camDist = length(uCamPos - vWorldPos);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 color;
  float alpha;
  if (vMeta.x > 0.5) {
    // Animated stylized flat-banded waterfall curtain
    float u = vMeta.z, v = vMeta.w;
    float streak = sin(u * 26.0 + sin(v * 8.0 - uTime * 6.0) * 0.8) * 0.5 + 0.5;
    float flow = sin(v * 18.0 - uTime * 8.5 + u * 6.0) * 0.5 + 0.5;
    float foam = smoothstep(0.36, 0.72, streak * 0.65 + flow * 0.45);
    float splash = smoothstep(0.84, 1.0, v) + (1.0 - smoothstep(0.0, 0.10, v));
    color = mix(vCol * 0.92, vec3(0.96, 1.0, 1.0), clamp(foam * 0.65 + splash * 0.85, 0.0, 1.0));
    alpha = clamp(0.76 + splash * 0.22 - smoothstep(0.42, 0.50, abs(u - 0.5)) * 0.45, 0.28, 0.96);
  } else {
    float depth = vMeta.y;
    if (depth <= 0.005) discard;
    float r1 = sin(vWorldPos.x * 0.34 + vWorldPos.z * 0.21 + uTime * 1.8);
    float r2 = cos(vWorldPos.x * 0.19 - vWorldPos.z * 0.31 - uTime * 1.3);
    vec3 N = normalize(vec3((r1 + r2) * 0.045, 1.0, (r1 - r2) * 0.045));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, 0.45);
    float foamRim = (1.0 - smoothstep(0.08, 0.52, depth)) * (0.7 + 0.3 * sin(uTime * 2.4 + vWorldPos.x * 0.4 + vWorldPos.z * 0.4));
    vec3 H = normalize(uSunDir + V);
    vec3 spec = uSunCol * pow(max(dot(N, H), 0.0), 140.0) * 1.15;
    color = mix(vCol * (0.85 + 0.35 * max(dot(N, uSunDir), 0.0)), skyRefl, clamp(fres * 0.62, 0.06, 0.68));
    color = mix(color, vec3(0.92, 0.98, 0.97), clamp(foamRim * 0.78, 0.0, 0.82)) + spec;
    alpha = clamp(smoothstep(0.0, 0.45, depth) * 0.88 + foamRim * 0.25, 0.22, 0.94);
  }
  float fogAmt = clamp(1.0 - exp(-pow(camDist * uFogDens * 0.95, 1.32)), 0.0, 1.0);
  vec3 lin = mix(pow(max(color, vec3(0.0)), vec3(2.2)) * 1.15, pow(max(uFogCol, vec3(0.0)), vec3(2.2)), fogAmt);
  lin = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
  fragColor = vec4(pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2)), alpha);
}
`;

function compileShader(gl, type, src)
{
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
    {
        const log = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(`Shader compile error: ${log}`);
    }
    return sh;
}

function createProgram(gl, vsSrc, fsSrc)
{
    const prog = gl.createProgram();
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    {
        throw new Error(`Program link error: ${gl.getProgramInfoLog(prog)}`);
    }
    const uCache = new Map();
    return {
        prog,
        u(name)
        {
            let loc = uCache.get(name);
            if (loc === undefined) { loc = gl.getUniformLocation(prog, name); uCache.set(name, loc); }
            return loc;
        }
    };
}

function uploadMesh(gl, m)
{
    if (!m || m.triCount === 0) return null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const bufs = [];
    const bindAttr = (loc, data, size) =>
    {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        bufs.push(b);
    };
    bindAttr(0, m.pos, 3);
    bindAttr(1, m.nrm, 3);
    bindAttr(2, m.col, 3);
    bindAttr(3, m.meta, 4);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    bufs.push(ib);
    gl.bindVertexArray(null);
    return { vao, bufs, count: m.idx.length };
}

function disposeMesh(gl, gm)
{
    if (!gm) return;
    gl.deleteVertexArray(gm.vao);
    for (const b of gm.bufs) gl.deleteBuffer(b);
}

/* ============================================================================
 *  INTERACTIVE VIEWER APPLICATION
 * ========================================================================== */

export class DesertViewerApp
{
    constructor(canvas)
    {
        this.canvas = canvas;
        const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
        if (!gl) throw new Error('WebGL2 is required to view the 3D Desert Canyon landscapes.');
        this.gl = gl;

        this.progSky = createProgram(gl, SKY_VERT, SKY_FRAG);
        this.progShadow = createProgram(gl, SHADOW_VERT, SHADOW_FRAG);
        this.progOpaque = createProgram(gl, OPAQUE_VERT, OPAQUE_FRAG);
        this.progWater = createProgram(gl, WATER_VERT, WATER_FRAG);
        this.emptyVao = gl.createVertexArray();

        // 2048×2048 hardware-filtered PCF shadow map
        this.shadowTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_RES, SHADOW_RES);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        this.shadowFbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        // Viewer state
        this.mapIndex = 0;
        this.seed = DESERT_MAPS[0].defaultSeed;
        this.lightingKey = DESERT_MAPS[0].defaultLighting;
        this.shadingMode = 0; // 0 = Banded Flat, 1 = Crisp Faceted, 2 = Clay
        this.resolution = 288;
        this.windSteps = DESERT_MAPS[0].defaultWindSteps;
        this.rippleStrength = DESERT_MAPS[0].rippleStrength;
        this.showRoads = true;
        this.showWater = true;
        this.showProps = true;
        this.cameraPreset = 'hero';
        this.autoOrbit = false;
        this.shadowDirty = true;

        this.gpu = { terrain: null, apron: null, props: null, water: null };
        this.world = null;

        // Smooth damped orbit camera state
        this.cam = {
            yaw: 0.05, pitch: 0.14, dist: 340, target: [0, 24, -20],
            goalYaw: 0.05, goalPitch: 0.14, goalDist: 340, goalTarget: [0, 24, -20]
        };
        this.keys = new Set();
        this.drag = null;

        this._bindUrlParams();
        this._buildUi();
        this._bindInput();
        this.loadMap(this.mapIndex, this.seed, true, true);
        this._startLoop();
    }

    _bindUrlParams()
    {
        const sp = new URLSearchParams(window.location.search);
        const mParam = sp.get('map');
        if (mParam)
        {
            const byId = DESERT_MAPS.findIndex(m => m.id === mParam || String(m.index) === mParam);
            if (byId >= 0) this.mapIndex = byId;
        }
        const sParam = Number(sp.get('seed'));
        if (Number.isFinite(sParam) && sParam > 0) this.seed = Math.floor(sParam);
        else this.seed = DESERT_MAPS[this.mapIndex].defaultSeed;
    }

    _setCameraFromPreset(key, snap = false)
    {
        const map = DESERT_MAPS[this.mapIndex];
        const p = map.cameras[key] || map.cameras.hero;
        this.cameraPreset = key;
        let py = p.pos[1];
        if (this.world)
        {
            const gh = this.world.getH(p.pos[0], p.pos[2]);
            py = Math.max(py, gh + (key === 'ground' ? 10 : 20));
        }
        const dx = p.pos[0] - p.target[0];
        const dy = py - p.target[1];
        const dz = p.pos[2] - p.target[2];
        const dist = Math.hypot(dx, dy, dz);
        this.cam.goalYaw = Math.atan2(dx, dz);
        this.cam.goalPitch = clamp(Math.asin(clamp(dy / (dist || 1), -0.99, 0.99)), 0.02, 1.48);
        this.cam.goalDist = dist;
        this.cam.goalTarget = [...p.target];
        if (snap)
        {
            this.cam.yaw = this.cam.goalYaw;
            this.cam.pitch = this.cam.goalPitch;
            this.cam.dist = this.cam.goalDist;
            this.cam.target = [...p.target];
        }
        document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === key));
    }

    loadMap(index, seed = null, resetCamera = true, snapCamera = false)
    {
        this.mapIndex = ((index % DESERT_MAPS.length) + DESERT_MAPS.length) % DESERT_MAPS.length;
        const map = DESERT_MAPS[this.mapIndex];
        this.seed = seed !== null ? Math.max(1, Math.floor(seed)) : map.defaultSeed;
        this.lightingKey = map.defaultLighting;
        this.windSteps = map.defaultWindSteps;
        this.rippleStrength = map.rippleStrength;
        this._syncControlsFromState();
        this.rebuildWorld();
        if (resetCamera) this._setCameraFromPreset('hero', snapCamera);
        this._renderMapListActive();
    }

    rebuildWorld()
    {
        const gl = this.gl;
        const map = DESERT_MAPS[this.mapIndex];
        const world = buildDesertWorld(map, this.seed, {
            resolution: this.resolution,
            windSteps: this.windSteps,
            showRoads: this.showRoads,
            showWater: this.showWater,
            showProps: this.showProps
        });
        disposeMesh(gl, this.gpu.terrain);
        disposeMesh(gl, this.gpu.apron);
        disposeMesh(gl, this.gpu.props);
        disposeMesh(gl, this.gpu.water);
        this.gpu.terrain = uploadMesh(gl, world.terrain);
        this.gpu.apron = uploadMesh(gl, world.apron);
        this.gpu.props = uploadMesh(gl, world.props);
        this.gpu.water = uploadMesh(gl, world.water);
        this.world = world;
        this.shadowDirty = true;

        const statsEl = document.getElementById('dc-stats');
        if (statsEl)
        {
            statsEl.innerHTML = `
                <div><span>Grid</span><strong>${world.res} × ${world.res}</strong></div>
                <div><span>Triangles</span><strong>${(world.totalTris / 1000).toFixed(0)}k</strong></div>
                <div><span>Build</span><strong>${world.buildMs} ms</strong></div>
            `;
        }
        const badge = document.getElementById('dc-active-title');
        if (badge) badge.textContent = `${String(map.index).padStart(2, '0')} · ${map.name}`;
        const sub = document.getElementById('dc-active-sub');
        if (sub) sub.textContent = `${map.region} · Seed ${this.seed}`;
    }

    _buildUi()
    {
        const list = document.getElementById('dc-map-list');
        if (list)
        {
            list.innerHTML = '';
            DESERT_MAPS.forEach((m, idx) =>
            {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'dc-map-item';
                btn.dataset.idx = String(idx);
                btn.innerHTML = `
                    <span class="dc-swatch" style="background:${m.swatch}"></span>
                    <span class="dc-map-copy">
                        <span class="dc-map-name"><b>${String(m.index).padStart(2, '0')}</b> ${m.name}</span>
                        <span class="dc-map-tags">${m.tags.slice(0, 4).join(' · ')}</span>
                    </span>
                `;
                btn.addEventListener('click', () => this.loadMap(idx, null, true));
                list.appendChild(btn);
            });
        }

        const seedInput = document.getElementById('dc-seed-input');
        seedInput?.addEventListener('change', () =>
        {
            const v = parseInt(seedInput.value, 10);
            if (Number.isFinite(v) && v > 0) { this.seed = v; this.rebuildWorld(); }
        });
        document.getElementById('dc-seed-rand')?.addEventListener('click', () =>
        {
            this.seed = Math.floor(1000 + Math.random() * 89999);
            if (seedInput) seedInput.value = String(this.seed);
            this.rebuildWorld();
            this._renderMapListActive();
        });

        document.querySelectorAll('[data-shade]').forEach(b =>
        {
            b.addEventListener('click', () =>
            {
                this.shadingMode = Number(b.dataset.shade);
                this._syncControlsFromState();
            });
        });
        document.querySelectorAll('[data-light]').forEach(b =>
        {
            b.addEventListener('click', () =>
            {
                this.lightingKey = b.dataset.light;
                this.shadowDirty = true;
                this._syncControlsFromState();
            });
        });
        document.querySelectorAll('[data-res]').forEach(b =>
        {
            b.addEventListener('click', () =>
            {
                this.resolution = Number(b.dataset.res);
                this._syncControlsFromState();
                this.rebuildWorld();
            });
        });
        document.querySelectorAll('[data-cam]').forEach(b =>
        {
            b.addEventListener('click', () => this._setCameraFromPreset(b.dataset.cam, false));
        });

        const windRng = document.getElementById('dc-wind-steps');
        const windVal = document.getElementById('dc-wind-val');
        windRng?.addEventListener('input', () =>
        {
            this.windSteps = Number(windRng.value);
            if (windVal) windVal.textContent = `${this.windSteps} st`;
        });
        windRng?.addEventListener('change', () => this.rebuildWorld());

        const ripRng = document.getElementById('dc-ripple');
        const ripVal = document.getElementById('dc-ripple-val');
        ripRng?.addEventListener('input', () =>
        {
            this.rippleStrength = Number(ripRng.value) / 100;
            if (ripVal) ripVal.textContent = `${Math.round(this.rippleStrength * 100)}%`;
        });

        const bindToggle = (id, key, rebuild = true) =>
        {
            const el = document.getElementById(id);
            el?.addEventListener('click', () =>
            {
                this[key] = !this[key];
                el.classList.toggle('active', !!this[key]);
                if (rebuild) this.rebuildWorld();
            });
        };
        bindToggle('dc-tog-roads', 'showRoads', true);
        bindToggle('dc-tog-water', 'showWater', true);
        bindToggle('dc-tog-props', 'showProps', true);
        bindToggle('dc-tog-orbit', 'autoOrbit', false);

        document.getElementById('dc-prev-btn')?.addEventListener('click', () => this.loadMap(this.mapIndex - 1, null, true));
        document.getElementById('dc-next-btn')?.addEventListener('click', () => this.loadMap(this.mapIndex + 1, null, true));
        document.getElementById('dc-toggle-ui')?.addEventListener('click', () => document.body.classList.toggle('ui-hidden'));
        document.getElementById('dc-export-obj')?.addEventListener('click', () =>
        {
            if (!this.world) return;
            const obj = exportDesertWorldToObj(this.world);
            const blob = new Blob([obj], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${this.world.mapDef.id}_seed${this.seed}.obj`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
        });
    }

    _renderMapListActive()
    {
        const map = DESERT_MAPS[this.mapIndex];
        document.querySelectorAll('.dc-map-item').forEach(b => b.classList.toggle('active', Number(b.dataset.idx) === this.mapIndex));
        const desc = document.getElementById('dc-map-desc');
        if (desc) desc.textContent = map.subtitle;
        const quick = document.getElementById('dc-quick-seeds');
        if (quick)
        {
            quick.innerHTML = '';
            for (const s of map.quickSeeds)
            {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'dc-chip' + (this.seed === s ? ' active' : '');
                b.textContent = `#${s}`;
                b.addEventListener('click', () =>
                {
                    this.seed = s;
                    this._syncControlsFromState();
                    this.rebuildWorld();
                    this._renderMapListActive();
                });
                quick.appendChild(b);
            }
        }
    }

    _syncControlsFromState()
    {
        const si = document.getElementById('dc-seed-input');
        if (si) si.value = String(this.seed);
        document.querySelectorAll('[data-shade]').forEach(b => b.classList.toggle('active', Number(b.dataset.shade) === this.shadingMode));
        document.querySelectorAll('[data-light]').forEach(b => b.classList.toggle('active', b.dataset.light === this.lightingKey));
        document.querySelectorAll('[data-res]').forEach(b => b.classList.toggle('active', Number(b.dataset.res) === this.resolution));
        const wr = document.getElementById('dc-wind-steps');
        const wv = document.getElementById('dc-wind-val');
        if (wr) wr.value = String(this.windSteps);
        if (wv) wv.textContent = `${this.windSteps} st`;
        const rr = document.getElementById('dc-ripple');
        const rv = document.getElementById('dc-ripple-val');
        if (rr) rr.value = String(Math.round(this.rippleStrength * 100));
        if (rv) rv.textContent = `${Math.round(this.rippleStrength * 100)}%`;
        document.getElementById('dc-tog-roads')?.classList.toggle('active', this.showRoads);
        document.getElementById('dc-tog-water')?.classList.toggle('active', this.showWater);
        document.getElementById('dc-tog-props')?.classList.toggle('active', this.showProps);
        document.getElementById('dc-tog-orbit')?.classList.toggle('active', this.autoOrbit);
    }

    _bindInput()
    {
        const c = this.canvas;
        c.addEventListener('contextmenu', e => e.preventDefault());
        c.addEventListener('pointerdown', e =>
        {
            c.setPointerCapture(e.pointerId);
            this.autoOrbit = false;
            document.getElementById('dc-tog-orbit')?.classList.remove('active');
            this.drag = { id: e.pointerId, btn: e.button, x: e.clientX, y: e.clientY, shift: e.shiftKey };
        });
        c.addEventListener('pointermove', e =>
        {
            if (!this.drag || this.drag.id !== e.pointerId) return;
            const dx = e.clientX - this.drag.x;
            const dy = e.clientY - this.drag.y;
            this.drag.x = e.clientX; this.drag.y = e.clientY;
            if (this.drag.btn === 2 || this.drag.btn === 1 || this.drag.shift)
            {
                const panScale = this.cam.goalDist * 0.0014;
                const rx = Math.cos(this.cam.goalYaw), rz = -Math.sin(this.cam.goalYaw);
                this.cam.goalTarget[0] -= rx * dx * panScale;
                this.cam.goalTarget[2] -= rz * dx * panScale;
                this.cam.goalTarget[1] = clamp(this.cam.goalTarget[1] + dy * panScale, -10, 260);
            }
            else
            {
                this.cam.goalYaw -= dx * 0.0055;
                this.cam.goalPitch = clamp(this.cam.goalPitch + dy * 0.0052, 0.015, 1.48);
            }
        });
        c.addEventListener('pointerup', e =>
        {
            if (this.drag?.id === e.pointerId) { c.releasePointerCapture(e.pointerId); this.drag = null; }
        });
        c.addEventListener('wheel', e =>
        {
            e.preventDefault();
            const factor = Math.exp(e.deltaY * 0.0011);
            this.cam.goalDist = clamp(this.cam.goalDist * factor, 38, 1650);
        }, { passive: false });

        window.addEventListener('keydown', e =>
        {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            const k = e.key.toLowerCase();
            this.keys.add(k);
            if (k === 'arrowright') this.loadMap(this.mapIndex + 1, null, true);
            else if (k === 'arrowleft') this.loadMap(this.mapIndex - 1, null, true);
            else if (k === 'r') document.getElementById('dc-seed-rand')?.click();
            else if (k === 'h') document.body.classList.toggle('ui-hidden');
            else if (k === '1') this._setCameraFromPreset('hero');
            else if (k === '2') this._setCameraFromPreset('ground');
            else if (k === '3') this._setCameraFromPreset('aerial');
            else if (k === '4') this._setCameraFromPreset('falloff');
        });
        window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    }

    _getSunDir(light)
    {
        const az = light.az * DEG2RAD;
        const el = light.el * DEG2RAD;
        return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    }

    _renderShadowMap(lightVP)
    {
        const gl = this.gl;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
        gl.viewport(0, 0, SHADOW_RES, SHADOW_RES);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.useProgram(this.progShadow.prog);
        gl.uniformMatrix4fv(this.progShadow.u('uLightVP'), false, lightVP);
        for (const gm of [this.gpu.terrain, this.gpu.props])
        {
            if (!gm) continue;
            gl.bindVertexArray(gm.vao);
            gl.drawElements(gl.TRIANGLES, gm.count, gl.UNSIGNED_INT, 0);
        }
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.shadowDirty = false;
    }

    _startLoop()
    {
        let last = performance.now();
        const tick = now =>
        {
            const dt = Math.min(0.05, (now - last) * 0.001);
            last = now;
            this._updateCamera(dt);
            this._render(now * 0.001);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    _updateCamera(dt)
    {
        const cam = this.cam;
        if (this.autoOrbit) cam.goalYaw += dt * 0.14;
        // WASD / QE fly-panning relative to yaw
        const speed = (this.keys.has('shift') ? 260 : 120) * dt;
        const fx = -Math.sin(cam.goalYaw), fz = -Math.cos(cam.goalYaw);
        const rx = Math.cos(cam.goalYaw), rz = -Math.sin(cam.goalYaw);
        if (this.keys.has('w')) { cam.goalTarget[0] += fx * speed; cam.goalTarget[2] += fz * speed; }
        if (this.keys.has('s')) { cam.goalTarget[0] -= fx * speed; cam.goalTarget[2] -= fz * speed; }
        if (this.keys.has('d')) { cam.goalTarget[0] += rx * speed; cam.goalTarget[2] += rz * speed; }
        if (this.keys.has('a')) { cam.goalTarget[0] -= rx * speed; cam.goalTarget[2] -= rz * speed; }
        if (this.keys.has('e')) cam.goalTarget[1] = clamp(cam.goalTarget[1] + speed * 0.65, -10, 280);
        if (this.keys.has('q')) cam.goalTarget[1] = clamp(cam.goalTarget[1] - speed * 0.65, -10, 280);

        const k = 1 - Math.exp(-dt * 8.5);
        cam.yaw = lerp(cam.yaw, cam.goalYaw, k);
        cam.pitch = lerp(cam.pitch, cam.goalPitch, k);
        cam.dist = lerp(cam.dist, cam.goalDist, k);
        cam.target[0] = lerp(cam.target[0], cam.goalTarget[0], k);
        cam.target[1] = lerp(cam.target[1], cam.goalTarget[1], k);
        cam.target[2] = lerp(cam.target[2], cam.goalTarget[2], k);
    }

    _render(timeSec)
    {
        const gl = this.gl;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
        const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
        if (this.canvas.width !== w || this.canvas.height !== h)
        {
            this.canvas.width = w;
            this.canvas.height = h;
        }

        const map = DESERT_MAPS[this.mapIndex];
        const light = map.lighting[this.lightingKey] || map.lighting.golden;
        const sunDir = this._getSunDir(light);
        const sunCol = hexRgb(light.sun);
        const skyZ = hexRgb(light.skyZ);
        const skyM = hexRgb(light.skyM);
        const skyH = hexRgb(light.skyH);
        const fogCol = hexRgb(light.fog);

        const lightEye = [sunDir[0] * 780, sunDir[1] * 780 + 40, sunDir[2] * 780];
        const lightVP = mat4Mul(mat4Ortho(-590, 590, -590, 590, 120, 1650), mat4LookAt(lightEye, [0, 20, 0]));
        if (this.shadowDirty) this._renderShadowMap(lightVP);

        const cam = this.cam;
        const eye = [
            cam.target[0] + Math.cos(cam.pitch) * Math.sin(cam.yaw) * cam.dist,
            cam.target[1] + Math.sin(cam.pitch) * cam.dist,
            cam.target[2] + Math.cos(cam.pitch) * Math.cos(cam.yaw) * cam.dist
        ];
        // Prevent camera dipping under terrain
        if (this.world)
        {
            const ground = this.world.getH(eye[0], eye[2]);
            if (eye[1] < ground + 2.5) eye[1] = ground + 2.5;
        }

        const fov = 46 * DEG2RAD;
        const aspect = w / h;
        const proj = mat4Perspective(fov, aspect, 1.0, 11000.0);
        const view = mat4LookAt(eye, cam.target);
        const viewProj = mat4Mul(proj, view);

        gl.viewport(0, 0, w, h);
        gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        // 1. Procedural atmospheric desert sky dome
        let fx = cam.target[0] - eye[0], fy = cam.target[1] - eye[1], fz = cam.target[2] - eye[2];
        const fl = Math.hypot(fx, fy, fz) || 1;
        fx /= fl; fy /= fl; fz /= fl;
        let crx = -fz, cry = 0, crz = fx;
        const crl = Math.hypot(crx, cry, crz) || 1;
        crx /= crl; crz /= crl;
        const cux = cry * fz - crz * fy, cuy = crz * fx - crx * fz, cuz = crx * fy - cry * fx;
        const tanY = Math.tan(fov * 0.5);

        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(this.progSky.prog);
        gl.uniform3f(this.progSky.u('uCamFwd'), fx, fy, fz);
        gl.uniform3f(this.progSky.u('uCamRight'), crx, cry, crz);
        gl.uniform3f(this.progSky.u('uCamUp'), cux, cuy, cuz);
        gl.uniform2f(this.progSky.u('uTanHalfFov'), tanY * aspect, tanY);
        gl.uniform3fv(this.progSky.u('uSunDir'), sunDir);
        gl.uniform3fv(this.progSky.u('uSunCol'), sunCol);
        gl.uniform3fv(this.progSky.u('uSkyZenith'), skyZ);
        gl.uniform3fv(this.progSky.u('uSkyMid'), skyM);
        gl.uniform3fv(this.progSky.u('uSkyHorizon'), skyH);
        gl.uniform3fv(this.progSky.u('uFogCol'), fogCol);
        gl.bindVertexArray(this.emptyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // 2. Opaque terrain + infinite horizon apron + 3D rock formations & props
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.disable(gl.CULL_FACE); // Safe for double-sided fronds/vines & open shells; shader flips normal via gl_FrontFacing
        const po = this.progOpaque;
        gl.useProgram(po.prog);
        gl.uniformMatrix4fv(po.u('uViewProj'), false, viewProj);
        gl.uniformMatrix4fv(po.u('uLightVP'), false, lightVP);
        gl.uniform3fv(po.u('uCamPos'), eye);
        gl.uniform3fv(po.u('uSunDir'), sunDir);
        gl.uniform3fv(po.u('uSunCol'), sunCol);
        gl.uniform3fv(po.u('uSkyZenith'), skyZ);
        gl.uniform3fv(po.u('uSkyHorizon'), skyH);
        gl.uniform3fv(po.u('uFogCol'), fogCol);
        gl.uniform1f(po.u('uFogDens'), light.fogDens);
        gl.uniform2fv(po.u('uWindDir'), map.windDir);
        gl.uniform1f(po.u('uRippleStrength'), this.rippleStrength);
        gl.uniform1i(po.u('uShadingMode'), this.shadingMode);
        gl.uniform1f(po.u('uSeed'), this.seed * 0.01);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
        gl.uniform1i(po.u('uShadowMap'), 0);

        for (const gm of [this.gpu.apron, this.gpu.terrain, this.gpu.props])
        {
            if (!gm) continue;
            gl.bindVertexArray(gm.vao);
            gl.drawElements(gl.TRIANGLES, gm.count, gl.UNSIGNED_INT, 0);
        }

        // 3. Semi-transparent turquoise/emerald water & waterfall curtain
        if (this.gpu.water && this.showWater)
        {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            const pw = this.progWater;
            gl.useProgram(pw.prog);
            gl.uniformMatrix4fv(pw.u('uViewProj'), false, viewProj);
            gl.uniform3fv(pw.u('uCamPos'), eye);
            gl.uniform3fv(pw.u('uSunDir'), sunDir);
            gl.uniform3fv(pw.u('uSunCol'), sunCol);
            gl.uniform3fv(pw.u('uSkyZenith'), skyZ);
            gl.uniform3fv(pw.u('uSkyHorizon'), skyH);
            gl.uniform3fv(pw.u('uFogCol'), fogCol);
            gl.uniform1f(pw.u('uFogDens'), light.fogDens);
            gl.uniform1f(pw.u('uTime'), timeSec);
            gl.bindVertexArray(this.gpu.water.vao);
            gl.drawElements(gl.TRIANGLES, this.gpu.water.count, gl.UNSIGNED_INT, 0);
            gl.depthMask(true);
            gl.disable(gl.BLEND);
        }

        gl.bindVertexArray(null);
    }
}

window.addEventListener('DOMContentLoaded', () =>
{
    const canvas = document.getElementById('dc-canvas');
    if (canvas)
    {
        try
        {
            window.__desertApp = new DesertViewerApp(canvas);
        }
        catch (err)
        {
            const fb = document.getElementById('dc-error');
            if (fb) { fb.style.display = 'flex'; fb.textContent = String(err.message || err); }
            console.error(err);
        }
    }
});
