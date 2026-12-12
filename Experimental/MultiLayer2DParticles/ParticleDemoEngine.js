/*==========================================================================================================================================
                                                   PARTICLEDEMOENGINE.JS
==========================================================================================================================================*/
// WebGL2 Demo Engine:
// 1) Pure-SDF 3D Scene + G-Buffer Pass (writes SceneColor + WorldNormal/LinearDepth G-buffer)
// 2) 4-Layer 2D Screen-Space Particle Ping-Pong Simulation:
//    - Reprojects each 2D depth sheet using currViewProj * prevInvViewProj at layer depth Z_L
//    - Tests screen-space UV against SceneG(u, v) for occlusion + real 2D-to-3D surface hits:
//      * Rain: tilted 3D-normal splash ellipses + downhill screen-space runoff streaks
//      * Sparks: 2D normal reflection ricochet bounce + impact flash
//      * Snow: camera-locked surface cling + swirl
// 3) Instanced 2D Particle + Splash Renderer

function Mat4Perspective(FovYRad, Aspect, Near, Far)
{
    const F = 1.0 / Math.tan(FovYRad * 0.5);
    const Nf = 1.0 / (Near - Far);
    return new Float32Array([
        F / Aspect, 0, 0, 0,
        0, F, 0, 0,
        0, 0, (Far + Near) * Nf, -1,
        0, 0, 2 * Far * Near * Nf, 0
    ]);
}

function Mat4LookAt(Eye, Target, Up)
{
    let Zx = Eye[0] - Target[0], Zy = Eye[1] - Target[1], Zz = Eye[2] - Target[2];
    const Zl = Math.hypot(Zx, Zy, Zz) || 1.0;
    Zx /= Zl; Zy /= Zl; Zz /= Zl;

    let Xx = Up[1] * Zz - Up[2] * Zy;
    let Xy = Up[2] * Zx - Up[0] * Zz;
    let Xz = Up[0] * Zy - Up[1] * Zx;
    const Xl = Math.hypot(Xx, Xy, Xz) || 1.0;
    Xx /= Xl; Xy /= Xl; Xz /= Xl;

    const Yx = Zy * Xz - Zz * Xy;
    const Yy = Zz * Xx - Zx * Xz;
    const Yz = Zx * Xy - Zy * Xx;

    return new Float32Array([
        Xx, Yx, Zx, 0,
        Xy, Yy, Zy, 0,
        Xz, Yz, Zz, 0,
        -(Xx * Eye[0] + Xy * Eye[1] + Xz * Eye[2]),
        -(Yx * Eye[0] + Yy * Eye[1] + Yz * Eye[2]),
        -(Zx * Eye[0] + Zy * Eye[1] + Zz * Eye[2]),
        1
    ]);
}

function Mat4Multiply(A, B)
{
    const Out = new Float32Array(16);
    for (let C = 0; C < 4; ++C)
    {
        for (let R = 0; R < 4; ++R)
        {
            Out[C * 4 + R] =
                A[0 * 4 + R] * B[C * 4 + 0] +
                A[1 * 4 + R] * B[C * 4 + 1] +
                A[2 * 4 + R] * B[C * 4 + 2] +
                A[3 * 4 + R] * B[C * 4 + 3];
        }
    }
    return Out;
}

function Mat4Invert(M)
{
    const Out = new Float32Array(16);
    const a00 = M[0], a01 = M[1], a02 = M[2], a03 = M[3];
    const a10 = M[4], a11 = M[5], a12 = M[6], a13 = M[7];
    const a20 = M[8], a21 = M[9], a22 = M[10], a23 = M[11];
    const a30 = M[12], a31 = M[13], a32 = M[14], a33 = M[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (Math.abs(det) < 1e-12) return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    det = 1.0 / det;

    Out[0]  = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    Out[1]  = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    Out[2]  = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    Out[3]  = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    Out[4]  = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    Out[5]  = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    Out[6]  = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    Out[7]  = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    Out[8]  = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    Out[9]  = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    Out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    Out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    Out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    Out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    Out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    Out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return Out;
}

function CreateProgram(Gl, VsSrc, FsSrc, Label)
{
    const Compile = (Type, Src) =>
    {
        const S = Gl.createShader(Type);
        Gl.shaderSource(S, Src);
        Gl.compileShader(S);
        if (!Gl.getShaderParameter(S, Gl.COMPILE_STATUS))
        {
            const Err = Gl.getShaderInfoLog(S);
            Gl.deleteShader(S);
            throw new Error(`[${Label}] GLSL Compile Error: ${Err}`);
        }
        return S;
    };
    const Vs = Compile(Gl.VERTEX_SHADER, VsSrc);
    const Fs = Compile(Gl.FRAGMENT_SHADER, FsSrc);
    const Prog = Gl.createProgram();
    Gl.attachShader(Prog, Vs);
    Gl.attachShader(Prog, Fs);
    Gl.linkProgram(Prog);
    Gl.deleteShader(Vs);
    Gl.deleteShader(Fs);
    if (!Gl.getProgramParameter(Prog, Gl.LINK_STATUS))
    {
        throw new Error(`[${Label}] GLSL Link Error: ${Gl.getProgramInfoLog(Prog)}`);
    }
    return Prog;
}

function CreateTexture(Gl, W, H, IntFmt, Fmt, Type, Linear = false, Data = null)
{
    const T = Gl.createTexture();
    Gl.bindTexture(Gl.TEXTURE_2D, T);
    Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MIN_FILTER, Linear ? Gl.LINEAR : Gl.NEAREST);
    Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_MAG_FILTER, Linear ? Gl.LINEAR : Gl.NEAREST);
    Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_S, Gl.CLAMP_TO_EDGE);
    Gl.texParameteri(Gl.TEXTURE_2D, Gl.TEXTURE_WRAP_T, Gl.CLAMP_TO_EDGE);
    Gl.texImage2D(Gl.TEXTURE_2D, 0, IntFmt, W, H, 0, Fmt, Type, Data);
    Gl.bindTexture(Gl.TEXTURE_2D, null);
    return T;
}

const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
    vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
}
`;

// Pure-SDF 3D Scene outputting BOTH lit Color (location 0) and WorldNormal + LinearViewDepth G-Buffer (location 1)
const SCENE_GBUFFER_FS = `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;

uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uAspect;
uniform float uTanHalfFov;
uniform vec3 uSpherePos;
uniform vec3 uPrevSpherePos;
uniform mat4 uCurrViewProj;
uniform int uWeather; // 0 = rain, 1 = sparks, 2 = snow
uniform float uTime;

layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outG;      // xyz = world normal, w = linear view depth (1e5 for sky)
layout(location = 2) out vec4 outVelMat; // xy = object-only screen delta UV, z = object delta Z, w = matId

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
        mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm2(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
        s += a * noise2(p);
        p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.05 + vec2(17.1, 31.3);
        a *= 0.5;
    }
    return s;
}

float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCylinderArch(vec3 p, vec3 c, float rOuter, float rInner, float halfDepth) {
    vec3 q = p - c;
    float dRing = abs(length(q.xy) - (rOuter + rInner) * 0.5) - (rOuter - rInner) * 0.5;
    float dArch = max(dRing, -q.y - 0.3);
    float dBox = abs(q.z) - halfDepth;
    return max(dArch, dBox);
}

vec2 sceneSdf(vec3 p) {
    // Ground terrain: basin floor + stepped canyon ridges in back & sides
    float rDist = length(p.xz * vec2(0.85, 1.05));
    float ridge = smoothstep(7.5, 22.0, rDist) * (4.2 + 4.8 * fbm2(p.xz * 0.085));
    float cliffBack = smoothstep(-2.0, -18.0, p.z) * (3.5 + 3.2 * fbm2(p.xz * 0.14));
    float groundH = 0.35 * fbm2(p.xz * 0.25) + ridge + cliffBack;
    float dGround = (p.y - groundH) * 0.72;
    vec2 best = vec2(dGround, 1.0); // mat 1 = rock/terrain

    // Hero Movable Sphere
    float dSph = length(p - uSpherePos) - 1.65;
    if (dSph < best.x) best = vec2(dSph, 2.0); // mat 2 = hero coated sphere

    // Stone Monolith Slab (left-midground obstacle)
    float dMono = sdBox(p - vec3(-5.2, 2.6, -2.5), vec3(1.1, 3.0, 1.4)) - 0.14;
    if (dMono < best.x) best = vec2(dMono, 3.0);

    // Stone Arch Portal (right-midground obstacle - lets far particles show through the opening!)
    float dArch = sdCylinderArch(p, vec3(5.6, 0.2, -1.8), 3.6, 2.35, 0.85);
    if (dArch < best.x) best = vec2(dArch, 3.0);

    return best;
}

vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.025, 0.0);
    return normalize(vec3(
        sceneSdf(p + e.xyy).x - sceneSdf(p - e.xyy).x,
        sceneSdf(p + e.yxy).x - sceneSdf(p - e.yxy).x,
        sceneSdf(p + e.yyx).x - sceneSdf(p - e.yyx).x
    ));
}

float calcShadow(vec3 ro, vec3 rd) {
    float res = 1.0;
    float t = 0.12;
    for (int i = 0; i < 24; i++) {
        float h = sceneSdf(ro + rd * t).x;
        if (h < 0.015) return 0.15;
        res = min(res, 10.0 * h / t);
        t += clamp(h, 0.12, 1.4);
        if (t > 28.0) break;
    }
    return clamp(res, 0.15, 1.0);
}

void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 rd = normalize(uCamFwd + ndc.x * uAspect * uTanHalfFov * uCamRight + ndc.y * uTanHalfFov * uCamUp);

    // Atmospheric backdrop tuned per weather
    vec3 skyZen = (uWeather == 1) ? vec3(0.05, 0.04, 0.05) : (uWeather == 2 ? vec3(0.11, 0.15, 0.21) : vec3(0.06, 0.09, 0.13));
    vec3 skyHor = (uWeather == 1) ? vec3(0.14, 0.08, 0.05) : (uWeather == 2 ? vec3(0.28, 0.33, 0.39) : vec3(0.14, 0.19, 0.25));
    vec3 col = mix(skyHor, skyZen, clamp(rd.y * 1.4 + 0.15, 0.0, 1.0));
    float linearDepth = 100000.0;
    vec3 hitNormal = vec3(0.0, 1.0, 0.0);

    float t = 0.05;
    bool hit = false;
    float matId = 0.0;
    for (int i = 0; i < 84; i++) {
        vec3 p = uCamPos + rd * t;
        vec2 res = sceneSdf(p);
        if (res.x < 0.025) {
            hit = true;
            matId = res.y;
            break;
        }
        t += max(0.03, res.x * 0.85);
        if (t > 75.0) break;
    }

    if (hit) {
        vec3 hp = uCamPos + rd * t;
        hitNormal = calcNormal(hp);
        linearDepth = dot(hp - uCamPos, uCamFwd);

        vec3 sunDir = normalize(uWeather == 1 ? vec3(-0.6, 0.55, 0.5) : vec3(0.55, 0.72, 0.42));
        float sh = calcShadow(hp + hitNormal * 0.04, sunDir);
        float ndl = max(dot(hitNormal, sunDir), 0.0);

        vec3 albedo = vec3(0.22, 0.21, 0.20);
        float rough = 0.72;
        if (matId < 1.5) {
            float strata = sin(hp.y * 3.1 + fbm2(hp.xz * 0.35) * 2.5) * 0.5 + 0.5;
            albedo = mix(vec3(0.13, 0.14, 0.16), vec3(0.26, 0.22, 0.18), strata);
            if (uWeather == 0) {
                albedo *= 0.65; // wet dark rain rock
                rough = 0.26;
            } else if (uWeather == 2) {
                float snowMask = smoothstep(0.45, 0.82, hitNormal.y);
                albedo = mix(albedo, vec3(0.84, 0.88, 0.94), snowMask * 0.88);
                rough = mix(0.75, 0.42, snowMask);
            }
        } else if (matId < 2.5) {
            // Hero metallic-ceramic sphere target
            albedo = vec3(0.82, 0.84, 0.76);
            rough = uWeather == 0 ? 0.14 : 0.28;
            if (uWeather == 2) {
                float cap = smoothstep(0.35, 0.78, hitNormal.y);
                albedo = mix(albedo, vec3(0.90, 0.94, 0.98), cap * 0.75);
            }
        } else {
            albedo = vec3(0.32, 0.30, 0.28);
            rough = uWeather == 0 ? 0.25 : 0.60;
        }

        vec3 H = normalize(sunDir - rd);
        float specPow = mix(128.0, 12.0, rough);
        float spec = pow(max(dot(hitNormal, H), 0.0), specPow) * (1.0 - rough * 0.75);
        float fresnel = pow(1.0 - max(dot(hitNormal, -rd), 0.0), 4.0) * 0.35;

        vec3 sunCol = (uWeather == 1) ? vec3(1.4, 0.78, 0.42) : vec3(1.1, 1.06, 0.98);
        vec3 ambCol = skyHor * (0.45 + 0.55 * max(hitNormal.y, 0.0));
        col = albedo * (ambCol + sunCol * ndl * sh) + sunCol * spec * sh + skyHor * fresnel;

        // Subtle wet-sheen puddle shimmer on flat rain ground
        if (uWeather == 0 && matId < 1.5 && hitNormal.y > 0.88) {
            float rip = sin(hp.x * 9.0 + uTime * 7.0) * cos(hp.z * 9.0 - uTime * 6.0) * 0.04;
            col += skyHor * (0.28 + rip);
        }

        // Distance aerial haze
        float fog = 1.0 - exp(-max(t - 10.0, 0.0) * 0.022);
        col = mix(col, skyHor, clamp(fog, 0.0, 0.85));
    }

    // ACES Filmic tonemap
    col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
    outColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
    outG = vec4(hitNormal, linearDepth);

    vec4 velMat = vec4(0.0);
    if (hit) {
        vec3 objDeltaW = (matId > 1.5 && matId < 2.5) ? (uSpherePos - uPrevSpherePos) : vec3(0.0);
        vec2 objDeltaUv = vec2(0.0);
        float objDeltaZ = 0.0;
        if (dot(objDeltaW, objDeltaW) > 1e-8) {
            vec3 hp = uCamPos + rd * t;
            vec4 prevObjClip = uCurrViewProj * vec4(hp - objDeltaW, 1.0);
            if (prevObjClip.w > 0.05) {
                vec2 prevObjUv = (prevObjClip.xy / prevObjClip.w) * 0.5 + 0.5;
                objDeltaUv = vUv - prevObjUv;
            }
            objDeltaZ = dot(objDeltaW, uCamFwd);
        }
        velMat = vec4(objDeltaUv, objDeltaZ, matId);
    }
    outVelMat = velMat;
}
`;

// 2D Particle Ping-Pong Simulation Shader:
// Texture A (uPosStateTex): (u, v, vx_uv, vy_uv)
// Texture B (uMetaTex):     (kind [0=air, 1=splash/cling, 2=runoff, 3=bounced], timer, layerIdx [0..3], seedDepth)
const PARTICLE_INIT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform int uLayerCount;
uniform int uTexW;
uniform int uTexH;

layout(location = 0) out vec4 outPosState;
layout(location = 1) out vec4 outMeta;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    float idx = floor(vUv.y * float(uTexH)) * float(uTexW) + floor(vUv.x * float(uTexW));
    float total = max(1.0, float(uTexW * uTexH));
    float fracIdx = idx / total;
    // Weighted multi-plane distribution: dense far field (44%), mid (28%), hero contact (18%), subtle near-lens (10%)
    float layerIdx = (fracIdx < 0.44) ? 0.0 : ((fracIdx < 0.72) ? 1.0 : ((fracIdx < 0.90) ? 2.0 : 3.0));
    vec2 h1 = vec2(hash12(vUv * 137.1 + 1.3), hash12(vUv * 293.7 + 7.9));
    // Subtle gust clustering to break up grid uniformity
    h1.x = fract(h1.x + 0.08 * sin(h1.y * 6.28318 + idx * 0.017));
    float seedDepth = hash12(vUv * 541.3 + 19.7);
    outPosState = vec4(h1.x, h1.y, 0.0, -0.4);
    outMeta = vec4(0.0, seedDepth * 0.8, layerIdx, seedDepth);
}
`;

const PARTICLE_STEP_FS = `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;

uniform sampler2D uPosStateTex;
uniform sampler2D uMetaTex;
uniform sampler2D uSceneGTex;
uniform sampler2D uSceneVelTex;

uniform mat4 uPrevInvViewProj;
uniform mat4 uCurrViewProj;
uniform mat4 uCurrView;
uniform vec3 uPrevCamPos;
uniform vec3 uPrevCamFwd;

uniform int uArchMode;     // 0 = naive flat 2D, 1 = 4-layer parallax, 2 = 4-layer + SDF hit & bounce
uniform int uWeather;      // 0 = rain, 1 = sparks, 2 = snow
uniform float uDt;
uniform float uTime;
uniform float uReprojScale;
uniform float uContactBand;
uniform float uBounceEnergy;
uniform float uWindX;
uniform float uAspect;
uniform float uDollyZ;

layout(location = 0) out vec4 outPosState;
layout(location = 1) out vec4 outMeta;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 layerDepthBounds(int lyr) {
    if (lyr == 0) return vec2(20.0, 38.0);
    if (lyr == 1) return vec2(11.0, 20.0);
    if (lyr == 2) return vec2(5.0, 11.0);
    return vec2(1.8, 5.0);
}

vec2 reprojectUv(vec2 uv, float depthZ) {
    vec2 ndc = uv * 2.0 - 1.0;
    vec4 pNear = uPrevInvViewProj * vec4(ndc, -1.0, 1.0);
    vec4 pFar  = uPrevInvViewProj * vec4(ndc,  1.0, 1.0);
    pNear.xyz /= max(abs(pNear.w), 1e-5) * sign(pNear.w + 1e-6);
    pFar.xyz  /= max(abs(pFar.w),  1e-5) * sign(pFar.w  + 1e-6);
    vec3 ray = normalize(pFar.xyz - pNear.xyz);
    float cosF = max(0.25, dot(ray, uPrevCamFwd));
    vec3 worldP = uPrevCamPos + ray * (depthZ / cosF);
    vec4 clipNew = uCurrViewProj * vec4(worldP, 1.0);
    if (clipNew.w <= 0.05) return vec2(-10.0);
    return (clipNew.xy / clipNew.w) * 0.5 + 0.5;
}

void main() {
    vec4 ps = texture(uPosStateTex, vUv);
    vec4 meta = texture(uMetaTex, vUv);

    vec2 uv = ps.xy;
    vec2 vel = ps.zw;
    float kind = meta.x;   // 0=air, 1=splash/cling, 2=runoff, 3=bounced spark/deflected snow
    float timer = meta.y;
    int lyr = int(meta.z + 0.5);
    float zFrac = clamp(meta.w, 0.0, 0.9999);

    vec2 bounds = layerDepthBounds(lyr);
    float particleZ = (uArchMode == 0) ? 7.5 : mix(bounds.x, bounds.y, zFrac);
    float dt = clamp(uDt, 0.001, 0.045);

    vec4 gPre = texture(uSceneGTex, clamp(uv, vec2(0.002), vec2(0.998)));
    vec4 vPre = texture(uSceneVelTex, clamp(uv, vec2(0.002), vec2(0.998)));
    vec2 objDeltaUv = vPre.xy;
    float objDeltaZ = vPre.z;
    float matPre = vPre.w;
    vec2 objVelUv = objDeltaUv / dt;

    // Camera reprojection in 2D screen space (handles orbit, pan, AND zoom-in/out without clamping compression!)
    vec2 camDeltaUv = vec2(0.0);
    bool behindCam = false;
    if (uArchMode != 0 && uReprojScale > 0.001) {
        float reprojZ = (kind >= 0.5 && kind < 2.5 && gPre.w < 200.0) ? gPre.w : particleZ;
        vec2 reproj = reprojectUv(uv, reprojZ);
        if (reproj.x < -2.0) {
            behindCam = true;
        } else {
            camDeltaUv = (reproj - uv) * uReprojScale;
            if (kind < 0.5 && uDollyZ >= -0.002) {
                vec2 rDx = reprojectUv(uv + vec2(0.01, 0.0), reprojZ);
                vec2 rDy = reprojectUv(uv + vec2(0.0, 0.01), reprojZ);
                if (rDx.x > -2.0 && rDy.x > -2.0) {
                    vec2 dX = rDx - reproj;
                    vec2 dY = rDy - reproj;
                    float areaRatio = abs(dX.x * dY.y - dX.y * dY.x) / 0.0001;
                    if (areaRatio < 0.72) {
                        float thinProb = clamp((0.72 - areaRatio) * 1.15, 0.0, 0.65);
                        if (hash12(vUv * 41.9 + fract(uTime * 4.31) + float(lyr) * 0.17) < thinProb) {
                            behindCam = true;
                        }
                    }
                }
            }
        }
    }

    float zFracNext = zFrac;
    float speedScale = 7.5 / max(particleZ, 1.5);
    float randA = hash12(vUv * 313.7 + 5.1);
    float seedP = hash12(vUv * 197.3 + 7.7);
    float speedVar = mix(0.66, 1.44, randA);
    float gustWave = 0.82 + 0.34 * sin(uv.x * 7.2 - uTime * 1.35 + float(lyr) * 1.7 + uv.y * 2.1);

    if (kind < 0.5) {
        // Airborne particle motion purely in 2D UV space with organic speed & gust variation
        vec2 targetVel;
        if (uWeather == 0) {
            targetVel = vec2(uWindX * 0.28 * gustWave, -1.42) * (0.58 + 0.65 * speedScale) * speedVar;
        } else if (uWeather == 1) {
            float sw = sin(uTime * 4.5 + seedP * 28.0 + uv.y * 8.0) * 0.22;
            float vy = -0.46 - 0.38 * randA + 0.14 * cos(uTime * 3.1 + seedP * 19.0);
            targetVel = vec2(uWindX * 0.34 * gustWave + sw, vy) * (0.65 + 0.55 * speedScale);
        } else {
            float flutter = sin(uTime * 2.4 + seedP * 31.0 + uv.y * 5.0) * 0.18;
            targetVel = vec2(uWindX * 0.20 * gustWave + flutter, -0.24 - 0.16 * randA) * (0.65 + 0.50 * speedScale);
        }
        vel = mix(vel, targetVel, 0.35);
        uv += camDeltaUv + vel * dt;

        // Track live depth when camera dollies IN / OUT (zoom)
        if (uArchMode != 0 && abs(uDollyZ) > 1e-4) {
            float bandW = max(0.5, bounds.y - bounds.x);
            float zCurr = particleZ - uDollyZ;
            zFracNext = (zCurr - bounds.x) / bandW;
            if (zFracNext < 0.0) {
                // Zoomed IN past near slab edge -> recycle to back of slab near central view cone
                zFracNext = fract(zFracNext);
                uv = mix(vec2(0.08), vec2(0.92), vec2(hash12(vUv + uTime * 0.41), hash12(vUv.yx + uTime * 0.73)));
            } else if (zFracNext >= 1.0) {
                zFracNext = fract(zFracNext);
            }
            // Zooming OUT contracts UVs radially toward center; replenish newly exposed outer rim
            float zoomScale = particleZ / max(particleZ - uDollyZ, 0.8);
            if (uDollyZ < -0.001 && zoomScale < 0.999) {
                float edgeLoss = clamp(1.0 - zoomScale * zoomScale, 0.0, 0.45);
                if (hash12(vUv * 17.3 + fract(uTime * 3.17) + float(lyr) * 0.31) < edgeLoss) {
                    float m = (1.0 - zoomScale) * 0.5;
                    float rSide = hash12(vUv * 59.1 + fract(uTime * 5.11));
                    float r1 = hash12(vUv * 101.7 + fract(uTime * 2.71));
                    float r2 = hash12(vUv.yx * 83.9 + fract(uTime * 4.13));
                    if (rSide < 0.25)      uv = vec2(r1, mix(0.0, m, r2));
                    else if (rSide < 0.50) uv = vec2(r1, mix(1.0 - m, 1.0, r2));
                    else if (rSide < 0.75) uv = vec2(mix(0.0, m, r2), mix(m, 1.0 - m, r1));
                    else                   uv = vec2(mix(1.0 - m, 1.0, r2), mix(m, 1.0 - m, r1));
                    zFracNext = hash12(vUv + uTime * 0.19);
                }
            }
        }
    } else if (kind < 1.5) {
        // Surface Splash Ring (Rain) or Surface Cling (Snow) anchored on 3D object + moving object motion vector!
        uv += camDeltaUv + objDeltaUv;
        particleZ += objDeltaZ;
        zFracNext = clamp((particleZ - bounds.x) / max(0.5, bounds.y - bounds.x), 0.0, 0.9999);
        timer += dt;

        vec4 gAfter = texture(uSceneGTex, clamp(uv, vec2(0.002), vec2(0.998)));
        float hitBand = uContactBand * (0.45 + 0.12 * particleZ * 0.15);
        bool lostSurface = (matPre > 1.5) && (gAfter.w > 200.0 || abs(particleZ - gAfter.w) > hitBand * 1.9);

        float maxLife = (uWeather == 2) ? 0.65 : 0.24;
        if (lostSurface && uWeather == 2) {
            // Clinging snow sheds off edge when moving sphere slides out from under it
            kind = 0.0;
            timer = 0.0;
            vel = objVelUv * 0.35 + vec2(0.0, -0.22);
        } else if (timer >= maxLife || lostSurface) {
            kind = 0.0;
            timer = 0.0;
            uv = vec2(hash12(vUv + uTime * 0.37), 0.99);
            vel = vec2(uWindX * 0.2, -1.2);
        }
    } else if (kind < 2.5) {
        // Surface Runoff Droplet (slides along 3D gravity projected into 2D UV + rides moving object!)
        vec3 nW = gPre.xyz;
        vec3 grav = vec3(0.0, -1.0, 0.0);
        vec3 slideW = grav - nW * dot(grav, nW);
        vec2 slideView = (uCurrView * vec4(slideW, 0.0)).xy;
        slideView.x /= max(uAspect, 0.5);
        uv += camDeltaUv + objDeltaUv + slideView * (0.28 * dt * speedScale);
        particleZ += objDeltaZ;
        zFracNext = clamp((particleZ - bounds.x) / max(0.5, bounds.y - bounds.x), 0.0, 0.9999);
        vel = slideView * 0.45;
        timer += dt;
        if (timer >= 0.42 || gPre.w > 500.0) {
            kind = 0.0;
            timer = 0.0;
            uv = vec2(hash12(vUv + uTime * 0.61), 0.99);
        }
    } else {
        // Bounced Spark or Deflected Snow
        if (uWeather == 2) {
            vel = mix(vel, vec2(uWindX * 0.20, -0.24), clamp(dt * 3.2, 0.0, 1.0));
            uv += camDeltaUv + vel * dt;
            timer += dt;
            if (timer >= 0.42) {
                kind = 0.0;
                timer = 0.0;
            }
        } else {
            vel.y -= 1.35 * dt * speedScale;
            uv += camDeltaUv + vel * dt;
            timer += dt;
            if (timer >= 0.48) {
                kind = 0.0;
                timer = 0.0;
                uv = vec2(hash12(vUv + uTime * 0.83), 0.99);
            }
        }
    }

    // Wrap cleanly across screen edges so 2D layer density stays constant during fast camera motion
    bool wrapped = false;
    if (behindCam) {
        uv = vec2(hash12(vUv + fract(uTime * 2.13)), hash12(vUv.yx + fract(uTime * 3.71)));
        wrapped = true;
        if (kind >= 0.5) {
            kind = 0.0;
            timer = 0.0;
        }
    } else if (uv.x < 0.0 || uv.x >= 1.0 || uv.y < 0.0 || uv.y >= 1.0) {
        if (uArchMode != 0 && uDollyZ > 0.002 && (abs(camDeltaUv.x) + abs(camDeltaUv.y)) > 0.004 && kind < 0.5) {
            // During zoom-in radial expansion, re-seed wrapped particles smoothly into interior instead of edge banding
            uv = mix(vec2(0.06), vec2(0.94), vec2(hash12(vUv + fract(uTime * 1.9)), hash12(vUv.yx + fract(uTime * 2.3))));
        } else {
            uv = fract(uv);
        }
        wrapped = true;
        if (kind >= 0.5) {
            kind = 0.0;
            timer = 0.0;
        }
        if (uv.y > 0.96 || uv.y < 0.04) {
            uv.x = fract(uv.x + hash12(vUv + fract(uTime)) * 0.37);
        }
    }

    // 2D G-Buffer Collision Check (Mode 2: includes moving-object relative velocity & swept capture!)
    if (uArchMode == 2 && !wrapped && kind < 0.5) {
        vec4 gCell = texture(uSceneGTex, clamp(uv, vec2(0.002), vec2(0.998)));
        vec4 vCell = texture(uSceneVelTex, clamp(uv, vec2(0.002), vec2(0.998)));
        float sceneDepth = gCell.w;
        vec3 nW = normalize(gCell.xyz + vec3(0.0, 1e-5, 0.0));
        vec2 curObjDeltaUv = vCell.xy;
        float curObjDeltaZ = vCell.z;
        float curMat = vCell.w;
        vec2 curObjVelUv = curObjDeltaUv / dt;

        if (sceneDepth < 200.0) {
            float hitBand = uContactBand * (0.45 + 0.12 * particleZ * 0.15);
            float depthDiff = abs(particleZ - sceneDepth);
            bool movingSweep = (curMat > 1.5) && (particleZ >= sceneDepth - hitBand * 0.6) &&
                (particleZ <= sceneDepth + hitBand + max(0.0, -curObjDeltaZ) * 1.5) &&
                (length(curObjDeltaUv) + abs(curObjDeltaZ) > 0.0015);

            if (depthDiff < hitBand || movingSweep) {
                float trigger = hash12(uv * 91.3 + vUv * 47.1 + fract(uTime));
                vec2 nScreen = (uCurrView * vec4(nW, 0.0)).xy;
                nScreen.x /= max(uAspect, 0.5);
                float nLen = length(nScreen);
                vec2 n2 = nLen > 0.05 ? (nScreen / nLen) : vec2(0.0, 1.0);

                if (uWeather == 0) {
                    if (trigger < 0.55) {
                        kind = 1.0;
                        timer = 0.0;
                        vel = curObjVelUv;
                    } else if (nW.y < 0.96) {
                        kind = 2.0;
                        timer = 0.0;
                        vel = curObjVelUv;
                    }
                    if (curMat > 1.5) {
                        uv = clamp(uv + curObjDeltaUv * 0.5, vec2(0.005), vec2(0.995));
                    }
                } else if (uWeather == 1) {
                    // Relative-velocity ricochet: moving sphere bats/launches embers forward!
                    vec2 relVel = vel - curObjVelUv;
                    if (dot(relVel, n2) < 0.0 || movingSweep) {
                        vec2 refl = (dot(relVel, n2) < 0.0) ? reflect(relVel, n2) : (n2 * max(0.35, length(curObjVelUv)));
                        float jitter = (hash12(vUv + uTime) - 0.5) * 0.35;
                        vel = refl * (0.45 + uBounceEnergy * 0.65) + curObjVelUv * 1.05 + vec2(jitter, 0.12);
                        uv = clamp(uv + n2 * 0.010 + curObjDeltaUv, vec2(0.005), vec2(0.995));
                        kind = 3.0;
                        timer = 0.0;
                    }
                } else {
                    // Snow: sweeping sphere knocks snowflakes aside; slower/top surfaces cling!
                    if (curMat > 1.5 && length(curObjVelUv) > 0.14 && dot(n2, curObjVelUv) > 0.0) {
                        vel = curObjVelUv * 0.85 + n2 * 0.25 + vec2(0.0, 0.08);
                        uv = clamp(uv + n2 * 0.010 + curObjDeltaUv, vec2(0.005), vec2(0.995));
                        kind = 3.0;
                        timer = 0.0;
                    } else if (nW.y > 0.22 && trigger < 0.55) {
                        kind = 1.0;
                        timer = 0.0;
                        vel = curObjVelUv;
                    }
                }
            }
        }
    }

    outPosState = vec4(uv, vel);
    outMeta = vec4(kind, timer, float(lyr), zFracNext);
}
`;

// Instanced 2D Particle + Splash Renderer (draws straight from 2D simulation textures)
const PARTICLE_DRAW_VS = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uPosStateTex;
uniform sampler2D uMetaTex;
uniform sampler2D uSceneGTex;

uniform mat4 uPrevInvViewProj;
uniform mat4 uCurrViewProj;
uniform mat4 uCurrView;
uniform vec3 uPrevCamPos;
uniform vec3 uPrevCamFwd;

uniform int uTexW;
uniform int uTexH;
uniform int uArchMode;
uniform int uWeather;
uniform int uDebugMode;
uniform float uReprojScale;
uniform float uAspect;
uniform float uBounceEnergy;
uniform float uWindX;
uniform float uTime;
uniform float uTanHalfFov;

out vec2 vQuad;
out float vKind;
out float vTimer;
out float vLayer;
out float vOcc;
out float vRandAlpha;
out vec3 vNormalWorld;
out float vAspect;

float hash12Draw(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 layerDepthBounds(int lyr) {
    if (lyr == 0) return vec2(20.0, 38.0);
    if (lyr == 1) return vec2(11.0, 20.0);
    if (lyr == 2) return vec2(5.0, 11.0);
    return vec2(1.8, 5.0);
}

vec2 reprojectUv(vec2 uv, float depthZ) {
    vec2 ndc = uv * 2.0 - 1.0;
    vec4 pNear = uPrevInvViewProj * vec4(ndc, -1.0, 1.0);
    vec4 pFar  = uPrevInvViewProj * vec4(ndc,  1.0, 1.0);
    pNear.xyz /= max(abs(pNear.w), 1e-5) * sign(pNear.w + 1e-6);
    pFar.xyz  /= max(abs(pFar.w),  1e-5) * sign(pFar.w  + 1e-6);
    vec3 ray = normalize(pFar.xyz - pNear.xyz);
    float cosF = max(0.25, dot(ray, uPrevCamFwd));
    vec3 worldP = uPrevCamPos + ray * (depthZ / cosF);
    vec4 clipNew = uCurrViewProj * vec4(worldP, 1.0);
    if (clipNew.w <= 0.05) return uv;
    return (clipNew.xy / clipNew.w) * 0.5 + 0.5;
}

void main() {
    int pid = gl_InstanceID;
    int px = pid % uTexW;
    int py = pid / uTexW;
    vec2 fetchUv = (vec2(float(px), float(py)) + 0.5) / vec2(float(uTexW), float(uTexH));

    vec4 ps = texture(uPosStateTex, fetchUv);
    vec4 meta = texture(uMetaTex, fetchUv);

    vec2 uv = ps.xy;
    vec2 vel = ps.zw;
    float kind = meta.x;
    float timer = meta.y;
    int lyr = int(meta.z + 0.5);
    float zFrac = clamp(meta.w, 0.0, 0.9999);

    vec2 bounds = layerDepthBounds(lyr);
    float particleZ = (uArchMode == 0) ? 7.5 : mix(bounds.x, bounds.y, zFrac);
    float fovScale = 0.4452 / max(uTanHalfFov, 0.12);

    // Check G-Buffer Occlusion (Naive Flat 2D skips occlusion so you can see it clip!)
    vec4 gCell = texture(uSceneGTex, clamp(uv, vec2(0.002), vec2(0.998)));
    float sceneDepth = gCell.w;
    float occ = 1.0;
    if (uArchMode != 0 && kind < 0.5 && sceneDepth < 200.0 && particleZ > sceneDepth + 0.35) {
        occ = 0.0; // Behind 3D cliff/sphere/arch!
    }

    int vid = gl_VertexID;
    vec2 quad = vec2(
        (vid == 1 || vid == 3 || vid == 4) ? 1.0 : -1.0,
        (vid == 2 || vid == 4 || vid == 5) ? 1.0 : -1.0
    );

    vec2 ndcCenter = uv * 2.0 - 1.0;
    vec2 offsetNdc = vec2(0.0);

    float randSize = hash12Draw(fetchUv * 313.7 + 5.1);
    float randAlpha = hash12Draw(fetchUv * 617.3 + 11.9);
    float gustVis = 0.72 + 0.38 * sin(uv.x * 7.2 - uTime * 1.35 + float(lyr) * 1.7 + uv.y * 2.1);

    if (kind >= 0.5 && kind < 1.5 && uWeather == 0) {
        // Rain splash ellipse tilted by 3D surface normal!
        float life = clamp(timer / 0.24, 0.0, 1.0);
        float radius = (0.009 + 0.026 * life * (0.65 + uBounceEnergy * 0.5)) * clamp(10.0 / max(particleZ, 2.5), 0.38, 1.55);
        vec2 nScreen = (uCurrView * vec4(gCell.xyz, 0.0)).xy;
        float squash = mix(0.32, 0.95, clamp(abs(nScreen.y) * 0.2 + (1.0 - abs(gCell.xyz.y)), 0.0, 1.0));
        offsetNdc = vec2(quad.x * radius / max(uAspect, 0.5), quad.y * radius * squash);
    } else if (kind >= 0.5 && kind < 1.5 && uWeather == 2) {
        // Clinging snowflake
        float rad = (0.0055 + 0.0035 * randSize) * clamp(10.0 / max(particleZ, 2.5), 0.42, 1.4);
        offsetNdc = vec2(quad.x * rad / max(uAspect, 0.5), quad.y * rad);
    } else {
        // Airborne orientation: perspective-project 3D gravity + wind from particle's view-space position
        // so turning/orbiting NEVER slants streaks, and looking steeply down converges to the true 3D nadir!
        vec2 dir;
        if (kind < 0.5) {
            vec3 worldFall = (uWeather == 1)
                ? vec3(uWindX * 0.34 + (randSize - 0.5) * 0.24, -1.0, (randAlpha - 0.5) * 0.20)
                : vec3(uWindX * 0.28 + (randSize - 0.5) * 0.06, -1.0, (randAlpha - 0.5) * 0.05);
            vec3 fallView = (uCurrView * vec4(worldFall, 0.0)).xyz;
            vec3 pView = vec3(
                ndcCenter.x * uAspect * uTanHalfFov * particleZ,
                ndcCenter.y * uTanHalfFov * particleZ,
                -particleZ
            );
            vec3 pEnd = pView + fallView * 0.22;
            if (-pEnd.z > 0.15) {
                vec2 endNdc = vec2(
                    pEnd.x / (uAspect * uTanHalfFov * -pEnd.z),
                    pEnd.y / (uTanHalfFov * -pEnd.z)
                );
                dir = vec2((endNdc.x - ndcCenter.x) * uAspect, endNdc.y - ndcCenter.y);
            } else {
                dir = vec2(fallView.x, fallView.y);
            }
        } else {
            dir = vec2(vel.x * uAspect, vel.y);
        }
        float spd = length(dir);
        vec2 fwd = spd > 1e-4 ? (dir / spd) : vec2(0.0, -1.0);
        vec2 side = vec2(-fwd.y, fwd.x);

        // Screen-space minimum floor keeps Far Field (L0) crisp & dense while scaling with live zoom distance!
        float depthScale = (uArchMode == 0) ? 1.0 : clamp((9.5 / max(particleZ, 1.8)) * fovScale, 0.48, 2.05);
        float lenVar = mix(0.55, 1.55, randSize);
        float widVar = mix(0.68, 1.32, randAlpha);

        float len = (uWeather == 2)
            ? 0.0056 * depthScale * lenVar
            : max(0.011, (uWeather == 0 ? 0.017 : 0.012) * depthScale * lenVar);
        float wid = (uWeather == 2)
            ? 0.0056 * depthScale * widVar
            : max(0.0010, (uWeather == 0 ? 0.00115 : 0.0021) * depthScale * widVar);

        if (kind >= 2.5 && uWeather != 2) {
            len *= 1.45;
            wid *= 1.35;
        }
        vec2 localPx = fwd * (quad.x * len) + side * (quad.y * wid);
        offsetNdc = vec2(localPx.x / max(uAspect, 0.5), localPx.y);
    }

    vQuad = quad;
    vKind = kind;
    vTimer = timer;
    vLayer = float(lyr);
    vOcc = occ;
    vRandAlpha = clamp(mix(0.38, 1.0, randAlpha) * gustVis, 0.25, 1.15);
    vNormalWorld = gCell.xyz;
    vAspect = uAspect;
    gl_Position = vec4(ndcCenter + offsetNdc, 0.0, 1.0);
}
`;

const PARTICLE_DRAW_FS = `#version 300 es
precision highp float;
precision highp int;

uniform int uWeather;
uniform int uDebugMode;
uniform int uArchMode;

in vec2 vQuad;
in float vKind;
in float vTimer;
in float vLayer;
in float vOcc;
in float vRandAlpha;
in vec3 vNormalWorld;
in float vAspect;

out vec4 outColor;

vec3 layerColor(int lyr) {
    if (lyr == 0) return vec3(0.58, 0.77, 0.99); // L0 Far Blue
    if (lyr == 1) return vec3(0.43, 0.91, 0.72); // L1 Mid Mint
    if (lyr == 2) return vec3(0.99, 0.88, 0.28); // L2 Hero Contact Gold
    return vec3(0.98, 0.66, 0.83);               // L3 Near-Lens Pink
}

void main() {
    if (vOcc < 0.5) discard;
    int lyr = int(vLayer + 0.5);

    // Rain surface splash ring
    if (vKind >= 0.5 && vKind < 1.5 && uWeather == 0) {
        float r = length(vQuad);
        float life = clamp(vTimer / 0.24, 0.0, 1.0);
        float ring = exp(-pow((r - mix(0.25, 0.85, life)) * 7.5, 2.0));
        float alpha = ring * (1.0 - life) * 0.92;
        if (alpha < 0.02) discard;
        vec3 col = (uDebugMode == 1) ? vec3(1.0) : vec3(0.78, 0.90, 1.0);
        outColor = vec4(col * alpha, alpha);
        return;
    }

    // Snow cling
    if (vKind >= 0.5 && vKind < 1.5 && uWeather == 2) {
        float r2 = dot(vQuad, vQuad);
        if (r2 > 1.0) discard;
        float life = clamp(vTimer / 0.65, 0.0, 1.0);
        float alpha = (1.0 - r2) * (1.0 - life) * 0.85;
        vec3 col = (uDebugMode == 1) ? vec3(1.0) : vec3(0.92, 0.96, 1.0);
        outColor = vec4(col * alpha, alpha);
        return;
    }

    // Standard streak / spark / runoff / snowflake
    float r2 = dot(vQuad, vQuad);
    if (r2 > 1.0) discard;
    float soft = pow(1.0 - r2, (uWeather == 2) ? 1.4 : 0.85);

    vec3 col;
    float alpha;
    if (uDebugMode == 1) {
        col = (vKind >= 1.5) ? vec3(1.0, 1.0, 1.0) : layerColor(lyr);
        alpha = soft * 0.90 * vRandAlpha;
    } else if (uWeather == 0) {
        // Rain & runoff — strong visible far field (L0) + softer bokeh near-lens (L3)
        float depthFade = (uArchMode == 0) ? 0.52 : mix(0.48, 0.38, vLayer / 3.0);
        col = (vKind >= 1.5) ? vec3(0.84, 0.94, 1.0) : mix(vec3(0.62, 0.74, 0.88), vec3(0.76, 0.86, 0.96), vLayer / 3.0);
        alpha = soft * ((vKind >= 1.5) ? 0.90 : depthFade * vRandAlpha);
    } else if (uWeather == 1) {
        // Hot Embers & Bounced Sparks
        float hot = (vKind >= 2.5) ? (1.0 - clamp(vTimer / 0.48, 0.0, 1.0)) : 0.35;
        col = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.92, 0.58), hot);
        alpha = soft * mix(0.62, 1.0, hot) * ((vKind >= 2.5) ? 1.0 : vRandAlpha);
    } else {
        // Blizzard Snow
        float depthFade = (uArchMode == 0) ? 0.60 : mix(0.56, 0.78, vLayer / 3.0);
        col = vec3(0.90, 0.94, 1.0);
        alpha = soft * depthFade * vRandAlpha;
    }

    outColor = vec4(col * alpha, alpha);
}
`;

const BLIT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSceneColorTex;
uniform sampler2D uSceneGTex;
uniform int uDebugMode;
out vec4 outColor;

void main() {
    vec4 sc = texture(uSceneColorTex, vUv);
    if (uDebugMode == 1) {
        vec4 g = texture(uSceneGTex, vUv);
        float dBand = (g.w < 200.0) ? clamp(g.w / 40.0, 0.0, 1.0) : 1.0;
        vec3 tint = mix(vec3(0.18, 0.14, 0.06), vec3(0.04, 0.08, 0.16), dBand);
        outColor = vec4(mix(sc.rgb, tint, 0.35), 1.0);
    } else {
        outColor = sc;
    }
}
`;

export class ParticleDemoEngine
{
    constructor(Canvas)
    {
        this.canvas = Canvas;
        const Gl = Canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, preserveDrawingBuffer: true });
        if (!Gl) throw new Error('WebGL2 is required for the Multi-Layer 2D Particle Demo.');
        this.gl = Gl;
        this.extFloat = Gl.getExtension('EXT_color_buffer_float');
        const Dbg = Gl.getExtension('WEBGL_debug_renderer_info');
        const RName = Dbg ? String(Gl.getParameter(Dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
        this.isSoftwareGl = /swiftshader|llvmpipe|software/i.test(RName + ' ' + String(Gl.getParameter(Gl.RENDERER) || ''));

        // Camera spherical orbit + pan target
        this.target = [0.0, 2.4, 0.0];
        this.yaw = 0.42;
        this.pitch = 0.24;
        this.distance = 14.5;
        this.fovDeg = 48.0;

        // Movable 3D Sphere target
        this.spherePos = [0.0, 3.4, 1.5];
        this.prevSpherePos = [0.0, 3.4, 1.5];

        // Demo controls
        this.archMode = 2;     // 0=naive, 1=parallax, 2=collide
        this.weather = 0;      // 0=rain, 1=sparks, 2=snow
        this.debugMode = false;
        this.particlesPerLayer = 1024;
        this.layerCount = 4;
        this.reprojScale = 1.0;
        this.contactBand = 2.4;
        this.bounceEnergy = 0.68;
        this.windX = 0.35;

        this.time = 0.0;
        this.activeImpactsEstimate = 0;
        this._frameCount = 0;

        this.emptyVao = Gl.createVertexArray();
        this.progScene = CreateProgram(Gl, FULLSCREEN_VS, SCENE_GBUFFER_FS, 'SceneGBuffer');
        this.progInit = CreateProgram(Gl, FULLSCREEN_VS, PARTICLE_INIT_FS, 'ParticleInit');
        this.progStep = CreateProgram(Gl, FULLSCREEN_VS, PARTICLE_STEP_FS, 'ParticleStep');
        this.progDraw = CreateProgram(Gl, PARTICLE_DRAW_VS, PARTICLE_DRAW_FS, 'ParticleDraw');
        this.progBlit = CreateProgram(Gl, FULLSCREEN_VS, BLIT_FS, 'SceneBlit');

        this.gW = 0;
        this.gH = 0;
        this.sceneColorTex = null;
        this.sceneGTex = null;
        this.sceneVelTex = null;
        this.sceneFbo = null;

        this.texW = 128;
        this.texH = 64;
        this.ping = 0;
        this.posStateTex = [null, null];
        this.metaTex = [null, null];
        this.simFbo = [null, null];
        this.sampleImpactBuf = new Float32Array(128 * 4);

        this.prevCamPos = [0, 0, 0];
        this.prevCamFwd = [0, 0, -1];
        this.prevTarget = [...this.target];
        this.prevDistance = this.distance;
        this.prevInvViewProj = new Float32Array(16);
        this.hasPrevCamera = false;

        this._allocateParticleTextures(this.particlesPerLayer);
    }

    get totalParticles()
    {
        return this.particlesPerLayer * this.layerCount;
    }

    setParticlesPerLayer(Count)
    {
        const Clamped = Math.max(256, Math.min(4096, Math.round(Count / 64) * 64));
        if (Clamped === this.particlesPerLayer && this.posStateTex[0]) return;
        this.particlesPerLayer = Clamped;
        this._allocateParticleTextures(Clamped);
    }

    _allocateParticleTextures(PerLayer)
    {
        const Gl = this.gl;
        const Total = PerLayer * this.layerCount;
        this.texW = 128;
        this.texH = Math.max(8, Math.ceil(Total / this.texW));

        for (let i = 0; i < 2; ++i)
        {
            if (this.posStateTex[i]) Gl.deleteTexture(this.posStateTex[i]);
            if (this.metaTex[i]) Gl.deleteTexture(this.metaTex[i]);
            if (this.simFbo[i]) Gl.deleteFramebuffer(this.simFbo[i]);

            const IntFmt = this.extFloat ? Gl.RGBA32F : Gl.RGBA16F;
            const Type = this.extFloat ? Gl.FLOAT : Gl.HALF_FLOAT;
            this.posStateTex[i] = CreateTexture(Gl, this.texW, this.texH, IntFmt, Gl.RGBA, Type, false);
            this.metaTex[i] = CreateTexture(Gl, this.texW, this.texH, IntFmt, Gl.RGBA, Type, false);

            const Fbo = Gl.createFramebuffer();
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, Fbo);
            Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT0, Gl.TEXTURE_2D, this.posStateTex[i], 0);
            Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT1, Gl.TEXTURE_2D, this.metaTex[i], 0);
            Gl.drawBuffers([Gl.COLOR_ATTACHMENT0, Gl.COLOR_ATTACHMENT1]);
            this.simFbo[i] = Fbo;
        }
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null);

        // Seed initial 2D particle sheet positions
        Gl.bindVertexArray(this.emptyVao);
        Gl.viewport(0, 0, this.texW, this.texH);
        Gl.useProgram(this.progInit);
        Gl.uniform1i(Gl.getUniformLocation(this.progInit, 'uLayerCount'), this.layerCount);
        Gl.uniform1i(Gl.getUniformLocation(this.progInit, 'uTexW'), this.texW);
        Gl.uniform1i(Gl.getUniformLocation(this.progInit, 'uTexH'), this.texH);
        for (let i = 0; i < 2; ++i)
        {
            Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.simFbo[i]);
            Gl.drawArrays(Gl.TRIANGLES, 0, 3);
        }
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null);
        this.ping = 0;
    }

    _ensureSceneGBuffer(W, H)
    {
        if (this.gW === W && this.gH === H && this.sceneFbo) return;
        const Gl = this.gl;
        if (this.sceneColorTex) Gl.deleteTexture(this.sceneColorTex);
        if (this.sceneGTex) Gl.deleteTexture(this.sceneGTex);
        if (this.sceneVelTex) Gl.deleteTexture(this.sceneVelTex);
        if (this.sceneFbo) Gl.deleteFramebuffer(this.sceneFbo);

        this.gW = W;
        this.gH = H;
        this.sceneColorTex = CreateTexture(Gl, W, H, Gl.RGBA8, Gl.RGBA, Gl.UNSIGNED_BYTE, true);
        const GIntFmt = this.extFloat ? Gl.RGBA32F : Gl.RGBA16F;
        const GType = this.extFloat ? Gl.FLOAT : Gl.HALF_FLOAT;
        this.sceneGTex = CreateTexture(Gl, W, H, GIntFmt, Gl.RGBA, GType, false);
        this.sceneVelTex = CreateTexture(Gl, W, H, GIntFmt, Gl.RGBA, GType, false);

        const Fbo = Gl.createFramebuffer();
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, Fbo);
        Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT0, Gl.TEXTURE_2D, this.sceneColorTex, 0);
        Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT1, Gl.TEXTURE_2D, this.sceneGTex, 0);
        Gl.framebufferTexture2D(Gl.FRAMEBUFFER, Gl.COLOR_ATTACHMENT2, Gl.TEXTURE_2D, this.sceneVelTex, 0);
        Gl.drawBuffers([Gl.COLOR_ATTACHMENT0, Gl.COLOR_ATTACHMENT1, Gl.COLOR_ATTACHMENT2]);
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null);
        this.sceneFbo = Fbo;
    }

    getCameraMatrices(Aspect)
    {
        const CosP = Math.cos(this.pitch), SinP = Math.sin(this.pitch);
        const CosY = Math.cos(this.yaw), SinY = Math.sin(this.yaw);
        const Eye = [
            this.target[0] + this.distance * CosP * SinY,
            this.target[1] + this.distance * SinP,
            this.target[2] + this.distance * CosP * CosY
        ];
        let Fx = this.target[0] - Eye[0], Fy = this.target[1] - Eye[1], Fz = this.target[2] - Eye[2];
        const Fl = Math.hypot(Fx, Fy, Fz) || 1.0;
        Fx /= Fl; Fy /= Fl; Fz /= Fl;

        let Rx = -Fz, Ry = 0.0, Rz = Fx;
        const Rl = Math.hypot(Rx, Ry, Rz) || 1.0;
        Rx /= Rl; Rz /= Rl;

        const Ux = Ry * Fz - Rz * Fy;
        const Uy = Rz * Fx - Rx * Fz;
        const Uz = Rx * Fy - Ry * Fx;

        const FovRad = (this.fovDeg * Math.PI) / 180.0;
        const Proj = Mat4Perspective(FovRad, Aspect, 0.25, 250.0);
        const View = Mat4LookAt(Eye, this.target, [0, 1, 0]);
        const ViewProj = Mat4Multiply(Proj, View);
        const InvViewProj = Mat4Invert(ViewProj);
        return {
            eye: Eye,
            fwd: [Fx, Fy, Fz],
            right: [Rx, Ry, Rz],
            up: [Ux, Uy, Uz],
            tanHalfFov: Math.tan(FovRad * 0.5),
            view: View,
            viewProj: ViewProj,
            invViewProj: InvViewProj
        };
    }

    stepAndRender(DtSec)
    {
        const El = this.canvas;
        const Rect = El.getBoundingClientRect();
        if (Rect.width < 4 || Rect.height < 4) return;
        const Dpr = this.isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio || 1, 2);
        const W = Math.max(1, Math.round(Rect.width * Dpr));
        const H = Math.max(1, Math.round(Rect.height * Dpr));
        if (El.width !== W || El.height !== H) { El.width = W; El.height = H; }

        const Gl = this.gl;
        const Aspect = W / Math.max(1, H);
        const Cam = this.getCameraMatrices(Aspect);
        if (!this.hasPrevCamera)
        {
            this.prevCamPos = [...Cam.eye];
            this.prevCamFwd = [...Cam.fwd];
            this.prevTarget = [...this.target];
            this.prevDistance = this.distance;
            this.prevInvViewProj = new Float32Array(Cam.invViewProj);
            this.prevSpherePos = [...this.spherePos];
            this.hasPrevCamera = true;
        }

        const TargetFwd =
            (this.target[0] - this.prevTarget[0]) * Cam.fwd[0] +
            (this.target[1] - this.prevTarget[1]) * Cam.fwd[1] +
            (this.target[2] - this.prevTarget[2]) * Cam.fwd[2];
        const DollyZ = ((this.prevDistance - this.distance) + TargetFwd) * this.reprojScale;

        this.time += DtSec;
        this._ensureSceneGBuffer(W, H);
        Gl.bindVertexArray(this.emptyVao);
        Gl.disable(Gl.DEPTH_TEST);
        Gl.disable(Gl.BLEND);

        // 1. Render 3D Pure-SDF Scene + WorldNormal/LinearDepth + Object Motion Vector G-Buffer
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.sceneFbo);
        Gl.viewport(0, 0, W, H);
        Gl.useProgram(this.progScene);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uCamPos'), Cam.eye);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uCamFwd'), Cam.fwd);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uCamRight'), Cam.right);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uCamUp'), Cam.up);
        Gl.uniform1f(Gl.getUniformLocation(this.progScene, 'uAspect'), Aspect);
        Gl.uniform1f(Gl.getUniformLocation(this.progScene, 'uTanHalfFov'), Cam.tanHalfFov);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uSpherePos'), this.spherePos);
        Gl.uniform3fv(Gl.getUniformLocation(this.progScene, 'uPrevSpherePos'), this.prevSpherePos);
        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progScene, 'uCurrViewProj'), false, Cam.viewProj);
        Gl.uniform1i(Gl.getUniformLocation(this.progScene, 'uWeather'), this.weather);
        Gl.uniform1f(Gl.getUniformLocation(this.progScene, 'uTime'), this.time);
        Gl.drawArrays(Gl.TRIANGLES, 0, 3);

        // 2. Step 4-Layer 2D Screen-Space Particle Ping-Pong Simulation
        const NextPing = 1 - this.ping;
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, this.simFbo[NextPing]);
        Gl.viewport(0, 0, this.texW, this.texH);
        Gl.useProgram(this.progStep);

        Gl.activeTexture(Gl.TEXTURE0);
        Gl.bindTexture(Gl.TEXTURE_2D, this.posStateTex[this.ping]);
        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uPosStateTex'), 0);

        Gl.activeTexture(Gl.TEXTURE1);
        Gl.bindTexture(Gl.TEXTURE_2D, this.metaTex[this.ping]);
        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uMetaTex'), 1);

        Gl.activeTexture(Gl.TEXTURE2);
        Gl.bindTexture(Gl.TEXTURE_2D, this.sceneGTex);
        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uSceneGTex'), 2);

        Gl.activeTexture(Gl.TEXTURE3);
        Gl.bindTexture(Gl.TEXTURE_2D, this.sceneVelTex);
        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uSceneVelTex'), 3);

        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progStep, 'uPrevInvViewProj'), false, this.prevInvViewProj);
        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progStep, 'uCurrViewProj'), false, Cam.viewProj);
        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progStep, 'uCurrView'), false, Cam.view);
        Gl.uniform3fv(Gl.getUniformLocation(this.progStep, 'uPrevCamPos'), this.prevCamPos);
        Gl.uniform3fv(Gl.getUniformLocation(this.progStep, 'uPrevCamFwd'), this.prevCamFwd);

        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uArchMode'), this.archMode);
        Gl.uniform1i(Gl.getUniformLocation(this.progStep, 'uWeather'), this.weather);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uDt'), DtSec);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uTime'), this.time);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uReprojScale'), this.reprojScale);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uContactBand'), this.contactBand);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uBounceEnergy'), this.bounceEnergy);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uWindX'), this.windX);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uAspect'), Aspect);
        Gl.uniform1f(Gl.getUniformLocation(this.progStep, 'uDollyZ'), DollyZ);
        Gl.drawArrays(Gl.TRIANGLES, 0, 3);

        this.ping = NextPing;

        // Lightweight periodic sample of active surface impacts (1 row readback every 10 frames)
        this._frameCount++;
        if (this._frameCount % 10 === 0 && this.extFloat)
        {
            Gl.readBuffer(Gl.COLOR_ATTACHMENT1);
            Gl.readPixels(0, 0, this.texW, 1, Gl.RGBA, Gl.FLOAT, this.sampleImpactBuf);
            let Hits = 0;
            for (let i = 0; i < this.texW; ++i)
            {
                if (this.sampleImpactBuf[i * 4] >= 0.5) Hits++;
            }
            this.activeImpactsEstimate = Math.round((Hits / this.texW) * this.totalParticles);
        }

        // 3. Composite SceneColor to Default Framebuffer
        Gl.bindFramebuffer(Gl.FRAMEBUFFER, null);
        Gl.viewport(0, 0, W, H);
        Gl.useProgram(this.progBlit);
        Gl.activeTexture(Gl.TEXTURE0);
        Gl.bindTexture(Gl.TEXTURE_2D, this.sceneColorTex);
        Gl.uniform1i(Gl.getUniformLocation(this.progBlit, 'uSceneColorTex'), 0);
        Gl.activeTexture(Gl.TEXTURE1);
        Gl.bindTexture(Gl.TEXTURE_2D, this.sceneGTex);
        Gl.uniform1i(Gl.getUniformLocation(this.progBlit, 'uSceneGTex'), 1);
        Gl.uniform1i(Gl.getUniformLocation(this.progBlit, 'uDebugMode'), this.debugMode ? 1 : 0);
        Gl.drawArrays(Gl.TRIANGLES, 0, 3);

        // 4. Draw 4-Layer 2D Particles + Impact Splashes/Ricochets Over Composite
        Gl.enable(Gl.BLEND);
        Gl.blendFunc(Gl.ONE, Gl.ONE_MINUS_SRC_ALPHA);
        Gl.useProgram(this.progDraw);

        Gl.activeTexture(Gl.TEXTURE0);
        Gl.bindTexture(Gl.TEXTURE_2D, this.posStateTex[this.ping]);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uPosStateTex'), 0);

        Gl.activeTexture(Gl.TEXTURE1);
        Gl.bindTexture(Gl.TEXTURE_2D, this.metaTex[this.ping]);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uMetaTex'), 1);

        Gl.activeTexture(Gl.TEXTURE2);
        Gl.bindTexture(Gl.TEXTURE_2D, this.sceneGTex);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uSceneGTex'), 2);

        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progDraw, 'uPrevInvViewProj'), false, this.prevInvViewProj);
        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progDraw, 'uCurrViewProj'), false, Cam.viewProj);
        Gl.uniformMatrix4fv(Gl.getUniformLocation(this.progDraw, 'uCurrView'), false, Cam.view);
        Gl.uniform3fv(Gl.getUniformLocation(this.progDraw, 'uPrevCamPos'), this.prevCamPos);
        Gl.uniform3fv(Gl.getUniformLocation(this.progDraw, 'uPrevCamFwd'), this.prevCamFwd);

        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uTexW'), this.texW);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uTexH'), this.texH);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uArchMode'), this.archMode);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uWeather'), this.weather);
        Gl.uniform1i(Gl.getUniformLocation(this.progDraw, 'uDebugMode'), this.debugMode ? 1 : 0);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uReprojScale'), this.reprojScale);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uAspect'), Aspect);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uBounceEnergy'), this.bounceEnergy);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uWindX'), this.windX);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uTime'), this.time);
        Gl.uniform1f(Gl.getUniformLocation(this.progDraw, 'uTanHalfFov'), Cam.tanHalfFov);

        const DrawCount = (this.archMode === 0) ? this.particlesPerLayer : this.totalParticles;
        Gl.drawArraysInstanced(Gl.TRIANGLES, 0, 6, DrawCount);
        Gl.disable(Gl.BLEND);

        // Save current camera & object positions as next frame's previous state
        this.prevCamPos = [...Cam.eye];
        this.prevCamFwd = [...Cam.fwd];
        this.prevTarget = [...this.target];
        this.prevDistance = this.distance;
        this.prevInvViewProj = new Float32Array(Cam.invViewProj);
        this.prevSpherePos = [...this.spherePos];
    }
}
