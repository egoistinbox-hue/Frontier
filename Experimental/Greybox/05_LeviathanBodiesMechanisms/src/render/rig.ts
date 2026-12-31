import * as T from 'three';

// One float texture holds every bone of every leviathan; one material draws them all.
// The vertex shader resolves linkages (rams, hoses, tracks, legs, saw chains) from bone pairs,
// so each frame the CPU only writes about a hundred transforms per animal.

/** Rows: leviathans 0–7, hangar 8, pickups 9–12, portals 13–19, then one per car in view. */
export const BONES = 192, CARS = 44, ROWS = 20 + CARS;
export const ROW = { HANGAR: 8, ITEM: 9, PORTAL: 13, RACER: 20 } as const;
export const SKULL = 152, MOUTH = 154, GLOBAL = 184;
const W = BONES * 3;

class Rig {
  data = new Float32Array(W * ROWS * 4);
  tex = new T.DataTexture(this.data, W, ROWS, T.RGBAFormat, T.FloatType);
  constructor() {
    this.tex.needsUpdate = true;
  }
  bone(row: number, b: number, x: number, y: number, z: number, s: number, q: T.Quaternion, ping: number, glow: number, wet: number) {
    const k = (row * W + b * 3) * 4, d = this.data;
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = s;
    d[k + 4] = q.x; d[k + 5] = q.y; d[k + 6] = q.z; d[k + 7] = q.w;
    d[k + 8] = ping; d[k + 9] = glow; d[k + 10] = wet; d[k + 11] = 0;
  }
  /** Row-wide values: slot 0 motion clocks, slot 1 mood, then paint. */
  global(row: number, i: number, a: number, b: number, c: number, d: number) {
    const k = (row * W + GLOBAL * 3 + i) * 4;
    this.data[k] = a; this.data[k + 1] = b; this.data[k + 2] = c; this.data[k + 3] = d;
  }
}
export const rig = new Rig();

export const rigUniforms = {
  uBones: { value: rig.tex as T.Texture },
  uDetail: { value: null as T.Texture | null },
  uDust: { value: new T.Color(0xb08a60) },
  uDustAmt: { value: 0.6 },
  uPing: { value: new T.Color(0x3fffd8) },
  uClock: { value: 0 },
};

const VERT = /* glsl */ `
attribute vec4 aSurf; attribute vec4 aBind; attribute vec3 aPA; attribute vec3 aPB; attribute vec2 aInst;
uniform highp sampler2D uBones;
varying vec3 vTint; varying vec4 vMat; varying vec4 vSrf; varying vec2 vDuv; varying vec4 vEmit; varying float vPing;
vec4 tb(float b, int k) { return texelFetch(uBones, ivec2(int(b + .5) * 3 + k, int(aInst.y + .5)), 0); }
vec4 tg(int i) { return texelFetch(uBones, ivec2(${GLOBAL * 3} + i, int(aInst.y + .5)), 0); }
vec3 qrot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 axrot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
vec3 rP, rN; vec4 rFx;
void solveRig() {
  int ty = int(aBind.x + .5);
  float w = aBind.w, ia = aInst.x + aBind.y, ib = aInst.x + aBind.z;
  vec4 g0 = tg(0), g1 = tg(1), A0 = tb(ia, 0), A1 = tb(ia, 1);
  rFx = tb(ia, 2);
  vec3 p = position, n = normal;
  if (ty == 1) {
    // Hose or bellows: Hermite between two frames.
    vec4 B0 = tb(ib, 0), B1 = tb(ib, 1);
    float L = distance(A0.xyz, B0.xyz), t = w, t2 = t * t, t3 = t2 * t;
    vec3 a = A0.xyz + qrot(A1, vec3(p.xy * A0.w, 0.)), b = B0.xyz + qrot(B1, vec3(p.xy * B0.w, 0.));
    vec3 ta = qrot(A1, vec3(0., 0., -L)), te = qrot(B1, vec3(0., 0., -L));
    rP = a * (2. * t3 - 3. * t2 + 1.) + ta * (t3 - 2. * t2 + t) + b * (3. * t2 - 2. * t3) + te * (t3 - t2);
    rN = qrot(normalize(mix(A1, dot(A1, B1) < 0. ? -B1 : B1, t)), n);
    return;
  }
  if (ty == 2 || ty == 3) {
    // Hydraulic ram: the barrel is pinned to one bone, the rod to the other.
    vec4 B0 = tb(ib, 0), B1 = tb(ib, 1);
    vec3 a = A0.xyz + qrot(A1, aPA * A0.w), b = B0.xyz + qrot(B1, aPB * B0.w), d = normalize(b - a);
    vec3 s = normalize(cross(d, qrot(A1, vec3(.37, .81, .21)))), u = cross(s, d);
    float room = distance(a, b) / A0.w - .03;
    if (ty == 3) { a = b; d = -d; s = -s; }
    p.z = min(p.z, room);
    rP = a + (s * p.x + u * p.y + d * p.z) * A0.w;
    rN = s * n.x + u * n.y + d * n.z;
    return;
  }
  if (ty == 4) { float a = g0.x * w; p = aPA + axrot(p - aPA, aPB, a); n = axrot(n, aPB, a); }
  else if (ty == 5) { float a = g0.z * w; p = aPA + axrot(p - aPA, aPB, a); n = axrot(n, aPB, a); }
  else if (ty == 6) { float a = (g0.w + .06 * sin(g1.x * 1.4 - ia * .5)) * w; p = aPA + axrot(p - aPA, aPB, a); n = axrot(n, aPB, a); }
  else if (ty == 7) {
    // Walking leg: planted feet travel backwards at body speed, then swing; two-bone IK for the knee.
    float side = sign(aPA.x), ph = fract(g0.y * 1.42 + ia * .17 + (side > 0. ? 0. : .5)), st = .62, sd = .44;
    vec3 ft = aPB;
    if (ph < st) ft.z += sd * (.5 - ph / st); else { float u = (ph - st) / (1. - st); ft.z += sd * (u - .5); ft.y += .34 * sin(3.1416 * u); }
    vec3 dv = ft - aPA; float D = min(length(dv), 1.5), l1 = .66, l2 = .98;
    vec3 dr = dv / length(dv); float q = clamp((l1 * l1 - l2 * l2 + D * D) / (2. * D), -l1, l1), h = sqrt(max(0., l1 * l1 - q * q));
    vec3 bn = normalize(cross(dr, cross(vec3(0., 1., 0.), dr))), kn = aPA + dr * q + bn * h;
    vec3 s = w < .5 ? aPA : kn, e = w < .5 ? kn : aPA + dr * D, z = normalize(e - s), x = normalize(cross(bn, z)), y = cross(z, x);
    n = x * n.x + y * n.y + z * n.z; p = s + x * p.x + y * p.y + z * p.z;
  } else if (ty == 8) {
    // Crawler track: links run round a stadium loop, stationary where they grip.
    float hl = aPB.x, R = aPB.y, per = 4. * hl + 6.2832 * R, s = fract(w + g0.y / per) * per;
    vec3 c, up, tn;
    if (s < 2. * hl) { up = vec3(0., 1., 0.); tn = vec3(0., 0., -1.); c = vec3(0., R, hl - s); }
    else if (s < 2. * hl + 3.1416 * R) { float a = (s - 2. * hl) / R; up = vec3(0., cos(a), -sin(a)); tn = vec3(0., -sin(a), -cos(a)); c = vec3(0., 0., -hl) + up * R; }
    else if (s < 4. * hl + 3.1416 * R) { up = vec3(0., -1., 0.); tn = vec3(0., 0., 1.); c = vec3(0., -R, s - 3. * hl - 3.1416 * R); }
    else { float a = (s - 4. * hl - 3.1416 * R) / R; up = vec3(0., -cos(a), sin(a)); tn = vec3(0., sin(a), cos(a)); c = vec3(0., 0., hl) + up * R; }
    vec3 X = vec3(1., 0., 0.);
    p = c + X * p.x + up * p.y + tn * p.z; n = X * n.x + up * n.y + tn * n.z;
    float ca = cos(aPB.z), sa = sin(aPB.z);
    p = aPA + vec3(ca * p.x - sa * p.y, sa * p.x + ca * p.y, p.z); n = vec3(ca * n.x - sa * n.y, sa * n.x + ca * n.y, n.z);
  } else if (ty == 9) {
    // Saw chain: teeth follow the jaw outline and hide inside the cheeks at both ends.
    float u = fract(w + g0.x * aPB.z), z0 = aPA.x, z1 = aPA.y, w0 = aPB.x, w1 = aPB.y;
    vec3 c, tn;
    if (u < .45) { float t = u / .45; c = vec3(mix(w0, w1, t), aPA.z, mix(z0, z1, t)); tn = normalize(vec3(w1 - w0, 0., z1 - z0)); }
    else if (u < .55) { float a = (u - .45) * 31.416; c = vec3(w1 * cos(a), aPA.z, z1 + w1 * .85 * sin(a)); tn = normalize(vec3(-sin(a), 0., .85 * cos(a))); }
    else { float t = (u - .55) / .45; c = vec3(-mix(w1, w0, t), aPA.z, mix(z1, z0, t)); tn = normalize(vec3(-(w0 - w1), 0., z0 - z1)); }
    vec3 o = vec3(tn.z, 0., -tn.x);
    float k = smoothstep(0., .03, u) * smoothstep(1., .97, u);
    p = c + (o * p.x + vec3(0., p.y, 0.) + tn * p.z) * k; n = o * n.x + vec3(0., n.y, 0.) + tn * n.z;
  } else if (ty == 10) {
    // Feeler whip: motion grows with the square of the distance from its root.
    float t = aPA.x, t2 = t * t, f = g1.x;
    p += aPA.z * t2 * vec3(sin(f * 1.7 + t * 4.2 + aPA.y), cos(f * 1.35 + t * 3.4 + aPA.y * 1.7), .4 * sin(f * 1.1 + aPA.y)) + aPB * t2 * (g0.z * .95 + .12 * sin(f * .8 + aPA.y * 2.));
  }
  rP = A0.xyz + qrot(A1, p * A0.w);
  rN = qrot(A1, n);
}
void solvePaint() {
  int sl = int(aSurf.x * 25.5 + .5);
  vec4 mood = tg(1), glow = tg(7);
  vec3 c = vec3(.02); float m = .25, r = .78, d = 1., e = 0.;
  if (sl == 0) { c = tg(3).rgb; m = .42; r = .44; }
  else if (sl == 1) { c = tg(4).rgb; m = .36; r = .5; }
  else if (sl == 2) { c = tg(5).rgb; m = .86; r = .42; }
  else if (sl == 3) { c = vec3(.02, .02, .022); d = .35; }
  else if (sl == 4) { c = vec3(.72, .73, .76); m = 1.; r = .13; d = .1; }
  else if (sl == 5) { c = vec3(.5, .45, .37); m = .6; r = .3; d = .5; }
  else if (sl == 6) { c = tg(6).rgb; m = .92; r = .3; d = .7; }
  else if (sl == 7) { c = vec3(.012); m = 0.; r = .4; d = 0.; e = 1.; }
  else if (sl == 8) { c = tg(4).rgb * .4 + vec3(.05, .012, .006); m = .05; r = .5; d = .25; }
  else { c = vec3(.012, .014, .018); m = .15; r = .05; d = 0.; }
  float ia = aInst.x + aBind.y;
  vTint = c; vMat = vec4(m, r, d, sl < 2 ? 1. : 0.); vSrf = vec4(aSurf.yzw, rFx.z); vDuv = uv; vPing = rFx.x;
  float beat = ia > ${SKULL - 0.5} ? .85 + .15 * sin(mood.x * 6.) : .55 + .6 * pow(.5 + .5 * sin(mood.x * (1.6 + 2.6 * mood.z) - ia * .42), 3.);
  vEmit = vec4(glow.rgb, e * aSurf.y * glow.a * beat * (.35 + 1.1 * mood.z + 1.2 * mood.y) * (1. + rFx.y));
}
`;

const FRAG_HEAD = /* glsl */ `
uniform sampler2D uDetail; uniform vec3 uDust; uniform float uDustAmt; uniform vec3 uPing; uniform float uClock;
varying vec3 vTint; varying vec4 vMat; varying vec4 vSrf; varying vec2 vDuv; varying vec4 vEmit; varying float vPing;
float rigAO = 1.;
`;
const FRAG_SURFACE = /* glsl */ `
#include <normal_fragment_maps>
{
  vec4 dt = texture2D(uDetail, vDuv);
  float gr = texture2D(uDetail, vDuv * .17 + vSrf.z * 3.1).w;
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDuv), s1 = dFdy(vDuv);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), tt = q1p * s0.x + q0p * s1.x, bb = q1p * s0.y + q0p * s1.y;
  float det = max(dot(tt, tt), dot(bb, bb)), sc = det == 0. ? 0. : inversesqrt(det);
  vec2 dn = (dt.xy * 2. - 1.) * vMat.z * 1.25;
  normal = normalize(tt * (dn.x * sc) + bb * (dn.y * sc) + normal);
  float cav = mix(1., dt.z, vMat.z);
  // Paint wears through on bevels first, then in chips across the faces.
  float wear = vSrf.y * smoothstep(.22, .6, gr + (dt.w - .5) * .5);
  float chip = vMat.w * smoothstep(.76, .83, dt.w * .5 + gr * .62);
  float bare = clamp(wear + chip, 0., 1.);
  vec3 col = vTint * (.8 + .4 * vSrf.z) * (.66 + .62 * gr);
  col = mix(col, col * vec3(.5, .38, .3), smoothstep(.5, .15, gr) * .55 * vMat.w);
  col = mix(col, vec3(.44, .41, .37), bare * .88);
  float mt = mix(vMat.x, .96, bare), ro = mix(vMat.y + (dt.w - .5) * .26 * vMat.z, .27, bare);
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  float dust = uDustAmt * smoothstep(.1, 1.05, wn.y * .8 + (gr - .5) * .8 + (1. - cav) * .55) * step(vEmit.w, .001);
  col = mix(col, uDust * (.75 + .4 * dt.w), dust); mt *= 1. - dust; ro = mix(ro, .93, dust);
  ro = mix(ro, .1, vSrf.w * .8); col *= 1. - .4 * vSrf.w;
  diffuseColor.rgb = col * cav; roughnessFactor = clamp(ro, .05, 1.); metalnessFactor = mt;
  totalEmissiveRadiance += vEmit.rgb * vEmit.w;
  rigAO = vSrf.x * cav;
}`;
const FRAG_AO = /* glsl */ `
reflectedLight.indirectDiffuse *= rigAO; reflectedLight.indirectSpecular *= rigAO * rigAO;
reflectedLight.directDiffuse *= mix(1., rigAO, .55); reflectedLight.directSpecular *= mix(1., rigAO, .75);`;
const FRAG_PING = /* glsl */ `
if (vPing > .001) {
  float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
  outgoingLight += uPing * vPing * .32 * fr;
}
#include <opaque_fragment>
// Alpha marks machinery, so the sonar outline can skip anything already in plain view.
gl_FragColor.a = .5;`;

export const rigMaterial = new T.MeshStandardMaterial({ side: T.DoubleSide, envMapIntensity: 1.15 });
rigMaterial.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, rigUniforms);
  s.vertexShader = (VERT + s.vertexShader)
    .replace('#include <beginnormal_vertex>', 'solveRig(); solvePaint(); vec3 objectNormal = rN;')
    .replace('#include <begin_vertex>', 'vec3 transformed = rP;');
  s.fragmentShader = (FRAG_HEAD + s.fragmentShader)
    .replace('#include <normal_fragment_maps>', FRAG_SURFACE)
    .replace('#include <aomap_fragment>', FRAG_AO)
    .replace('#include <opaque_fragment>', FRAG_PING);
};
export const rigDepth = new T.MeshDepthMaterial({ side: T.DoubleSide });
rigDepth.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, rigUniforms);
  s.vertexShader = (VERT + s.vertexShader).replace('#include <begin_vertex>', 'solveRig(); vec3 transformed = rP;');
};

/**
 * Sonar silhouette, drawn with the particles so it can read scene depth. Only parts that sit well
 * behind something else show, which keeps it off bodies that are already in plain view.
 */
export const xrayUniforms = { ...rigUniforms, uDepth: { value: null as T.Texture | null }, uMain: { value: null as T.Texture | null }, uNear: { value: 0.1 }, uFar: { value: 1000 } };
export const rigXray = new T.ShaderMaterial({
  uniforms: xrayUniforms,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor,
  vertexShader: VERT + /* glsl */ `
    varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main() { solveRig(); solvePaint(); vec4 mv = viewMatrix * vec4(rP, 1.); vN = (viewMatrix * vec4(rN, 0.)).xyz; vV = -mv.xyz; vW = rP; gl_Position = projectionMatrix * mv; if (vPing < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: /* glsl */ `
    precision highp float; uniform sampler2D uDepth, uMain; uniform float uNear, uFar, uClock; uniform vec3 uPing; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vPing;
    void main() {
      float z = texelFetch(uDepth, ivec2(gl_FragCoord.xy * 2.), 0).r, sd = (uNear * uFar) / (uFar - z * (uFar - uNear)), behind = smoothstep(3.5, 6.5, vV.z - sd);
      if (behind <= 0. || texelFetch(uMain, ivec2(gl_FragCoord.xy * 2.), 0).a < .75) discard;
      float f = 1. - abs(dot(normalize(vN), normalize(vV))), scan = .75 + .25 * sin(vW.y * 5. - uClock * 5.);
      gl_FragColor = vec4(uPing * (pow(f, 2.2) * .62 + .03) * scan * behind * smoothstep(0., .5, vPing), 0.);
    }`,
});
