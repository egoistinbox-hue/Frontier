import * as THREE from "three";
import { Rng } from "../core/util";
import { G, patch, patchDepth } from "../render/shared";

export const MAX_LEV = 10;
export const MAX_BONES = 128;
export const TPB = 5; // texels per bone

export const levUniforms = {
  uFrames: { value: null as THREE.DataTexture | null },
  uPaint: { value: null as THREE.DataTexture | null },
  uDet: { value: null as THREE.Texture | null },
  uExplode: { value: 0 },
};

/** Places a vertex from bone frames. Shared by the lit, depth and x-ray passes. */
const PLACE = /* glsl */ `
uniform highp sampler2D uFrames; uniform float uExplode;
attribute vec4 aBone; attribute vec3 aAncA; attribute vec3 aAncB; attribute vec2 iSeg;
vec3 qr(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 fr(int b, int k){ return texelFetch(uFrames, ivec2(b * 5 + k, int(iSeg.x)), 0); }
void levPlace(out vec3 P, out vec3 N, out vec4 E, out vec4 S){
  int a = int(iSeg.y + aBone.x + .5), b = int(iSeg.y + aBone.y + .5), md = int(aBone.z + .5);
  vec4 ap = fr(a, 0), aq = fr(a, 1); E = fr(a, 2); S = fr(a, 3);
  if (md == 0) {
    vec3 p = position + aAncA * (E.x * aBone.w * 2.2 + uExplode);
    if (dot(aAncA, aAncA) > .01) {
      // Overlapping plates follow the bend: on the inside they telescope under each
      // other and lift clear, on the outside they close up over the opening gap.
      vec2 bend = fr(a, 4).xy, nd = p.xy / max(length(p.xy), .3);
      float side = clamp(dot(nd, bend), -.42, .42), in_ = max(side, 0.), out_ = max(-side, 0.);
      float rear = max(0., -p.z - .04), nose = max(0., p.z - .08);
      p.xy += nd * (rear * in_ * .85 - nose * in_ * .4 - rear * out_ * .4);
      p.z += rear * in_ * 1.75 - rear * out_ * .5;
    }
    P = ap.xyz + qr(aq, p * ap.w); N = qr(aq, normal); return;
  }
  if (md == 7) {
    float t = aAncB.y + aAncB.x * sin(6.2832 * (S.y + aBone.w)) + aAncB.x * -1.6 * S.z, c = cos(t), s = sin(t);
    vec3 p = aAncA + vec3(position.x * c - position.y * s, position.x * s + position.y * c, position.z);
    P = ap.xyz + qr(aq, p * ap.w); N = qr(aq, vec3(normal.x * c - normal.y * s, normal.x * s + normal.y * c, normal.z)); return;
  }
  if (md == 5 || md == 6) {
    // Two-bone IK in segment space with a travelling stance/swing gait.
    float L1 = aBone.w, L2 = L1 * 1.35, sd = sign(aAncA.x), ph = fract(S.y + aAncB.z);
    float st = ph < .62 ? mix(1., -1., ph / .62) : mix(-1., 1., smoothstep(0., 1., (ph - .62) / .38));
    float up = ph < .62 ? 0. : sin(3.14159 * (ph - .62) / .38);
    vec3 foot = vec3(aAncB.x - sd * .22 * up, aAncB.y + .42 * up, aAncA.z + st * .5);
    foot = mix(foot, aAncA + vec3(sd * .3, .12, -1.35), S.z);
    foot += aAncA * vec3(uExplode * .7, 0., 0.);
    vec3 hip = aAncA + vec3(sd * uExplode * .5, 0., 0.), d = foot - hip;
    float D = clamp(length(d), .12, (L1 + L2) * .995); vec3 dn = normalize(d); foot = hip + dn * D;
    float q = (L1 * L1 - L2 * L2 + D * D) / (2. * D), h = sqrt(max(L1 * L1 - q * q, 0.));
    vec3 pole = vec3(sd * .35, 1., .12); pole = normalize(pole - dn * dot(pole, dn));
    vec3 knee = hip + dn * q + pole * h;
    vec3 z = md == 5 ? normalize(knee - hip) : normalize(foot - knee), o = md == 5 ? hip : knee;
    vec3 x = normalize(cross(pole, z)), y = cross(z, x);
    P = ap.xyz + qr(aq, (o + x * position.x + y * position.y + z * position.z) * ap.w);
    N = qr(aq, x * normal.x + y * normal.y + z * normal.z); return;
  }
  vec4 bp = fr(b, 0), bq = fr(b, 1);
  if (md == 4) {
    vec3 p0 = ap.xyz + qr(aq, position * ap.w), p1 = bp.xyz + qr(bq, (position + aAncB) * bp.w);
    P = mix(p0, p1, aBone.w); N = normalize(mix(qr(aq, normal), qr(bq, normal), aBone.w)); return;
  }
  vec3 wa = ap.xyz + qr(aq, aAncA * ap.w), wb = bp.xyz + qr(bq, aAncB * bp.w), d = wb - wa;
  float l = max(length(d), 1e-4);
  if (md == 3) {
    vec3 ta = qr(aq, vec3(0., 0., 1.)) * (l * aBone.w), tb = qr(bq, vec3(0., 0., 1.)) * (l * aBone.w);
    vec3 sag = qr(aq, vec3(normalize(aAncA.xy + 1e-4), 0.)) * l * .12;
    vec3 c1 = wa + ta + sag, c2 = wb - tb + sag; float t = position.z, u = 1. - t;
    vec3 c = u*u*u*wa + 3.*u*u*t*c1 + 3.*u*t*t*c2 + t*t*t*wb;
    vec3 g = normalize(3.*u*u*(c1-wa) + 6.*u*t*(c2-c1) + 3.*t*t*(wb-c2) + 1e-5);
    vec3 x = normalize(cross(qr(aq, vec3(.13, 1., .21)), g)), y = cross(g, x);
    P = c + (x * position.x + y * position.y) * ap.w; N = x * normal.x + y * normal.y; return;
  }
  d /= l;
  vec3 x = normalize(cross(qr(aq, vec3(.17, .98, .11)), d)), y = cross(d, x);
  float sg = md == 1 ? 1. : -1.;
  P = (md == 1 ? wa : wb) + (x * position.x + y * position.y + d * sg * position.z) * ap.w;
  N = x * normal.x + y * normal.y + d * sg * normal.z;
}
`;

const VARY = /* glsl */ `
varying vec3 vTone; varying vec4 vSurf; varying vec4 vEnvr; varying vec4 vStat; varying vec3 vWN;
`;

export function mechMaterial(det: DetailMaps) {
  levUniforms.uDet.value = det.detail;
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: det.normal, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 1 });
  return patch(m, {
    key: "mech",
    uniforms: levUniforms,
    vertexPars: `${PLACE}${VARY}
      attribute vec4 aMat; uniform highp sampler2D uPaint;`,
    normal: `vec3 lvP, lvN; vec4 lvE, lvS; levPlace(lvP, lvN, lvE, lvS); objectNormal = lvN; vWN = lvN;
      vTone = texelFetch(uPaint, ivec2(int(aMat.x + .5), int(iSeg.x)), 0).rgb; vSurf = vec4(aMat.x, aMat.y, aMat.z, aMat.w); vEnvr = lvE; vStat = lvS;`,
    position: "transformed = lvP;",
    fragPars: `${VARY} uniform sampler2D uDet; uniform float uTime; uniform vec3 uDust; vec4 gDet; float gWear; float gDust;`,
    color: `
      if (vStat.w > .01) { float hh = fract(52.9829 * fract(dot(gl_FragCoord.xy + floor(uTime * 12.) * 5.588, vec2(.06711, .00584)))); if (hh < vStat.w * .93) discard; }
      gDet = texture2D(uDet, vNormalMapUv);
      vec3 micro = texture2D(uDet, vNormalMapUv * 5.3 + .37).rgb;
      float glowing = step(1.5, vSurf.w);
      float edge = vSurf.w * (1. - glowing);
      float grime = clamp((1. - gDet.r) * 1.25 + (micro.g - .5) * .35, 0., 1.);
      gWear = smoothstep(.42, .72, edge * (.62 + .55 * gDet.b + .25 * micro.b) + gDet.b * .33 * (1. - gDet.r * .2)) * (1. - glowing);
      vec3 tone = vTone * (.8 + .36 * gDet.a) * (.9 + .2 * micro.g);
      tone = mix(tone, tone * vec3(.34, .29, .25), grime * .85);
      tone = mix(tone, vec3(.56, .54, .51) * (.75 + .4 * micro.b), gWear * step(vSurf.x, 3.5));
      // dust settles on upward faces and in recesses; leaves with speed and water
      float up = clamp(vWN.y * .5 + .5, 0., 1.);
      gDust = smoothstep(.52, .95, vEnvr.z * (.42 + .62 * up + .35 * grime) + (gDet.g - .5) * .34) * (1. - glowing);
      tone = mix(tone, uDust * (.8 + .35 * micro.g), gDust * .92);
      tone *= 1. - .42 * vEnvr.w;
      diffuseColor.rgb = tone;`,
    rough: `roughnessFactor = clamp(vSurf.y * (.68 + .62 * gDet.g) + (1. - gDet.r) * .25, .06, 1.);
      roughnessFactor = mix(roughnessFactor, .3, gWear * .8);
      roughnessFactor = mix(roughnessFactor, .97, gDust);
      roughnessFactor = mix(roughnessFactor, roughnessFactor * .32 + .03, vEnvr.w);`,
    metal: `metalnessFactor = mix(vSurf.z, 1., gWear * step(vSurf.x, 3.5)); metalnessFactor *= 1. - gDust;`,
    emissive: `
      float gl = max(vSurf.w - 2., 0.) * step(1.5, vSurf.w);
      totalEmissiveRadiance += vTone * gl * (1.5 + 2.6 * vEnvr.y + 11. * vEnvr.y * vEnvr.y * step(gl, .6)) * (1. - vStat.w);
      float hotSeam = smoothstep(.5, 1., vEnvr.y) * smoothstep(.45, .7, gDet.g + .25 * micro.g) * (1. - gDet.r);
      totalEmissiveRadiance += vec3(1., .2, .03) * hotSeam * .7 * step(1.5, vSurf.x) * step(vSurf.x, 2.5);
      vec3 vv = normalize(vViewPosition); float rim = pow(1. - abs(dot(normal, vv)), 2.2);
      totalEmissiveRadiance += vec3(.1, .75, .95) * vStat.x * (rim * 1.5 + .03 + .14 * step(.86, fract(vWP.y * 1.6 - uTime * 1.4)));
      totalEmissiveRadiance += vec3(.35, .6, .75) * vStat.w * rim * .7;`,
    ao: `float gA = mix(1., gDet.r, .8) * clamp(.45 + .55 * smoothstep(-.95, .4, vWN.y), 0., 1.);
      reflectedLight.indirectDiffuse *= gA; reflectedLight.indirectSpecular *= gA * mix(1., .35, gDust);`,
  });
}
export const mechDepth = () =>
  patchDepth({ key: "mech", uniforms: levUniforms, vertexPars: PLACE, position: "vec3 lvP, lvN; vec4 lvE, lvS; levPlace(lvP, lvN, lvE, lvS); transformed = lvP;" });

/** Sonar hologram: draws only what is hidden behind terrain or structures. */
export function xrayMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...levUniforms, uTime: G.uTime },
    vertexShader: `${PLACE} varying float vS; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec3 P, N; vec4 E, S; levPlace(P, N, E, S); vS = S.x; vW = P; vec4 mv = viewMatrix * vec4(P, 1.); vN = mat3(viewMatrix) * N; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying float vS; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ float r = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
        float l = .55 + .45 * step(.5, fract(vW.y * 1.3 + vW.x * .2 - uTime * .9));
        gl_FragColor = vec4(vec3(.08, .62, .85) * (r * 1.25 + .1) * l * vS, 1.); }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.GreaterDepth,
  });
}

export interface DetailMaps {
  normal: THREE.DataTexture;
  detail: THREE.DataTexture;
}
/**
 * Tileable hull plating: recursive panel splits with seams, rivets, vents and
 * scratches. R = cavity, G = roughness, B = scratches, A = panel tone.
 */
export function detailMaps(size = 512): DetailMaps {
  const r = new Rng("plating"),
    N = size,
    W = N - 1;
  const H = new Float32Array(N * N).fill(0.5),
    C = new Float32Array(N * N).fill(1),
    S = new Float32Array(N * N),
    T = new Float32Array(N * N).fill(0.5);
  const px = N / 512;
  const each = (x0: number, y0: number, x1: number, y1: number, f: (k: number, x: number, y: number) => void) => {
    for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) f((y & W) * N + (x & W), x, y);
  };
  const panel = (x0: number, y0: number, x1: number, y1: number, d: number) => {
    const w = x1 - x0,
      h = y1 - y0;
    if (d < 6 && (w > 150 * px || h > 150 * px || (d < 4 && r.chance(0.72))) && Math.max(w, h) > 60 * px) {
      const t = r.range(0.3, 0.7);
      if (w * r.range(0.7, 1.3) > h) {
        const m = Math.round(x0 + w * t);
        panel(x0, y0, m, y1, d + 1);
        panel(m, y0, x1, y1, d + 1);
      } else {
        const m = Math.round(y0 + h * t);
        panel(x0, y0, x1, m, d + 1);
        panel(x0, m, x1, y1, d + 1);
      }
      return;
    }
    const lift = r.range(-0.1, 0.1),
      tone = r.range(0.3, 0.75);
    each(x0, y0, x1, y1, (k, x, y) => {
      const e = Math.min(x - x0, y - y0, x1 - 1 - x, y1 - 1 - y) / px;
      H[k] += lift + (e < 1.6 ? -0.55 : e < 4 ? -0.16 : 0);
      C[k] = Math.min(C[k], e < 1.6 ? 0.18 : e < 7 ? 0.5 + e * 0.07 : 1);
      T[k] = tone;
      if (e > 2 && e < 4.5) S[k] = Math.max(S[k], 0.5);
    });
    const kind = r.next();
    if (kind < 0.16 && w > 60 * px && h > 40 * px) {
      const n = Math.floor((h - 22 * px) / (9 * px));
      for (let i = 0; i < n; i++)
        each(x0 + 13 * px, y0 + (13 + i * 9) * px, x1 - 13 * px, y0 + (18 + i * 9) * px, (k, _x, y) => {
          const f = (y - (y0 + (13 + i * 9) * px)) / (5 * px);
          H[k] -= 0.5 * (1 - f);
          C[k] = Math.min(C[k], 0.25 + 0.55 * f);
        });
    } else if (kind < 0.36 && Math.min(w, h) > 50 * px) {
      const q = 12 * px;
      each(x0 + q, y0 + q, x1 - q, y1 - q, (k, x, y) => {
        const e = Math.min(x - x0 - q, y - y0 - q, x1 - q - 1 - x, y1 - q - 1 - y) / px;
        H[k] += e < 1.5 ? 0.05 : 0.22;
        if (e < 2) S[k] = Math.max(S[k], 0.75);
        T[k] = Math.min(1, tone + 0.12);
      });
    }
    // rivets
    const step = r.range(19, 32) * px;
    const dot = (cx: number, cy: number) =>
      each(cx - 4 * px, cy - 4 * px, cx + 5 * px, cy + 5 * px, (k, x, y) => {
        const d2 = Math.hypot(x - cx, y - cy) / px;
        if (d2 < 2.7) {
          H[k] += 0.42 * Math.sqrt(1 - (d2 / 2.7) ** 2);
          S[k] = Math.max(S[k], 0.8);
        } else if (d2 < 4) C[k] = Math.min(C[k], 0.55);
      });
    if (w > 34 * px && h > 34 * px && r.chance(0.75)) {
      for (let x = x0 + 8 * px; x < x1 - 6 * px; x += step) {
        dot(x, y0 + 8 * px);
        dot(x, y1 - 8 * px);
      }
    }
  };
  panel(0, 0, N, N, 0);
  for (let i = 0; i < 520; i++) {
    let x = r.range(0, N),
      y = r.range(0, N);
    const a = r.range(-0.5, 0.5) + (r.chance(0.3) ? 1.5 : 0),
      l = r.range(6, 60) * px,
      v = r.range(0.3, 1);
    for (let t = 0; t < l; t++) {
      const k = ((y | 0) & W) * N + ((x | 0) & W);
      S[k] = Math.max(S[k], v * Math.sin((t / l) * Math.PI));
      H[k] -= 0.04;
      x += Math.cos(a);
      y += Math.sin(a);
    }
  }
  // tileable value noise
  const cell = (n: number) => {
    const g = Float32Array.from({ length: n * n }, () => r.next());
    return (x: number, y: number) => {
      const u = (x / N) * n,
        v = (y / N) * n,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j,
        s = a * a * (3 - 2 * a),
        t = b * b * (3 - 2 * b);
      const q = (p: number, o: number) => g[(((o % n) + n) % n) * n + (((p % n) + n) % n)];
      return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
    };
  };
  const n1 = cell(8),
    n2 = cell(24),
    n3 = cell(72);
  const nrm = new Uint8Array(N * N * 4),
    det = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      const f = 0.5 * n1(x, y) + 0.3 * n2(x, y) + 0.2 * n3(x, y);
      const l = H[y * N + ((x - 1) & W)],
        q = H[y * N + ((x + 1) & W)],
        u = H[((y - 1) & W) * N + x],
        d = H[((y + 1) & W) * N + x];
      let nx = (l - q) * 1.5 + (n3(x - 1, y) - n3(x + 1, y)) * 0.16,
        ny = (u - d) * 1.5 + (n3(x, y - 1) - n3(x, y + 1)) * 0.16;
      const m = 1 / Math.hypot(nx, ny, 1);
      nx *= m;
      ny *= m;
      nrm[k * 4] = nx * 127 + 128;
      nrm[k * 4 + 1] = ny * 127 + 128;
      nrm[k * 4 + 2] = m * 127 + 128;
      nrm[k * 4 + 3] = 255;
      det[k * 4] = 255 * Math.min(1, C[k] * (0.82 + 0.3 * f));
      det[k * 4 + 1] = 255 * f;
      det[k * 4 + 2] = 255 * Math.min(1, S[k] * (0.45 + 0.9 * n2(x, y)));
      det[k * 4 + 3] = 255 * T[k];
    }
  const tex = (data: Uint8Array) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { normal: tex(nrm), detail: tex(det) };
}
