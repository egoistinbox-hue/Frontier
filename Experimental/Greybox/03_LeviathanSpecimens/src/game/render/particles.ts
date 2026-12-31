import * as THREE from "three";
import { Noise, Rng, smooth } from "../core/util";
import { GROUND } from "./ground.glsl";
import { ATMOS, G, patch } from "./shared";

export const P = { DUST: 0, SMOKE: 1, SPARK: 2, EMBER: 3, DROP: 4, FIRE: 5, LEAF: 6, MIST: 7, INFLOW: 8, RING: 9, FLAKE: 10, FLAME: 11, DRAWN: 12 } as const;
const CAP = 5200;

/** 2x2 atlas of lit puffs: RG = normal, B = density. */
function puffs() {
  const S = 128,
    N = S * 2,
    d = new Uint8Array(N * N * 4),
    H = new Float32Array(S * S);
  for (let t = 0; t < 4; t++) {
    const n = new Noise(new Rng("puff" + t));
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = (x / S) * 2 - 1,
          v = (y / S) * 2 - 1,
          r = Math.hypot(u, v);
        const f = 0.5 + 0.5 * n.fbm(u * 1.7 + 3, v * 1.7, 5, 0.58);
        const bill = 1 - Math.abs(n.fbm(u * 2.6, v * 2.6 + 9, 3));
        H[y * S + x] = Math.max(0, Math.min(1, (1 - smooth(0.25, 0.98, r)) * (0.35 + 0.95 * f) * (0.7 + 0.35 * bill)));
      }
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const at = (a: number, b: number) => H[Math.max(0, Math.min(S - 1, b)) * S + Math.max(0, Math.min(S - 1, a))];
        const u = (x / S) * 2 - 1,
          v = (y / S) * 2 - 1;
        const gx = (at(x - 2, y) - at(x + 2, y)) * 2.4 + u * 0.75,
          gy = (at(x, y - 2) - at(x, y + 2)) * 2.4 + v * 0.75,
          l = Math.hypot(gx, gy, 0.75);
        const k = ((y + (t >> 1) * S) * N + x + (t & 1) * S) * 4;
        d[k] = 128 + (gx / l) * 127;
        d[k + 1] = 128 + (gy / l) * 127;
        d[k + 2] = 255 * H[y * S + x];
        d[k + 3] = 255;
      }
  }
  const x = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  x.magFilter = THREE.LinearFilter;
  x.minFilter = THREE.LinearMipmapLinearFilter;
  x.generateMipmaps = true;
  x.needsUpdate = true;
  return x;
}

/** Ring buffer that uploads only the slots written this frame. */
class Ring {
  readonly at: THREE.InstancedBufferAttribute[];
  head = 0;
  private from = 0;
  private n = 0;
  readonly cap: number;
  constructor(cap: number, k: number) {
    this.cap = cap;
    this.at = Array.from({ length: k }, () => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4).fill(-1e6), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute);
  }
  next() {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    this.n++;
    return i * 4;
  }
  flush() {
    if (!this.n) return;
    // ranges accumulate until three uploads them, so skipped frames lose nothing
    for (const a of this.at) {
      if (this.n >= this.cap) a.addUpdateRange(0, this.cap * 4);
      else if (this.from + this.n <= this.cap) a.addUpdateRange(this.from * 4, this.n * 4);
      else {
        a.addUpdateRange(this.from * 4, (this.cap - this.from) * 4);
        a.addUpdateRange(0, (this.from + this.n - this.cap) * 4);
      }
      a.needsUpdate = true;
    }
    this.from = this.head;
    this.n = 0;
  }
  clear() {
    for (const a of this.at) (a.array as Float32Array).fill(-1e6);
    this.n = this.cap;
  }
}

/**
 * Stateless GPU particles. The CPU writes a birth record once; motion, drag,
 * dissolve, lighting and soft contact with the terrain all happen in shaders,
 * and smoke, sparks and fire share a single premultiplied draw call.
 */
export class Particles {
  readonly mesh: THREE.Mesh;
  private ring = new Ring(CAP, 4);
  readonly u = { uPuff: { value: puffs() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.5, 0.5, 0.5) }, uWater: { value: -999 }, uWind: { value: new THREE.Vector3(1.2, 0, 0.5) } };
  scale = 1;
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2),
      g = new THREE.InstancedBufferGeometry();
    g.index = q.index;
    g.setAttribute("position", q.attributes.position);
    ["iP", "iV", "iS", "iC"].forEach((n, i) => g.setAttribute(n, this.ring.at[i]));
    g.instanceCount = CAP;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...G, ...this.u },
        vertexShader: `uniform float uTime, uWater; uniform vec3 uWind; attribute vec4 iP, iV, iS, iC; varying vec2 q, uvA; varying vec4 c; varying vec3 vW; varying float vU, vT, vSz; ${GROUND}
        void main(){
          float age = uTime - iP.w, life = iV.w, u = age / life; vT = iS.w; vU = u;
          if (age < 0. || u >= 1.) { gl_Position = vec4(3., 3., 3., 1.); return; }
          int t = int(iS.w + .5); float k = 1.6, g = .35, wind = .5;
          if (t == 1) { k = 1.; g = 2.6; wind = 1.; } else if (t == 2) { k = .5; g = -17.; wind = 0.; } else if (t == 3) { k = .8; g = .9; wind = 1.4; } else if (t == 4) { k = .15; g = -17.; wind = 0.; }
          else if (t == 5) { k = 3.2; g = 3.; wind = .2; } else if (t == 6) { k = 1.4; g = -4.5; wind = .8; } else if (t == 7) { k = .6; g = .1; wind = .7; } else if (t == 10) { k = .3; g = -.6; wind = 1.6; } else if (t == 11) { k = 1.15; g = 6.5; wind = .2; }
          vec3 p = iP.xyz, v = iV.xyz; float e = exp(-k * age);
          if (t == 8 || t == 12) {
            // drawn in: a spiral that tightens as it nears the intake
            vec3 ax = normalize(v - p), e1 = normalize(cross(ax, vec3(.01, 1., .02))), e2 = cross(ax, e1);
            float w = iS.z * 6.28 + u * u * 8., rr = 4. * u * (1. - u) * (.5 + 1.8 * iS.z);
            p = mix(p, v, u * u) + (e1 * cos(w) + e2 * sin(w)) * rr;
          }
          else { p += v * (1. - e) / k + uWind * wind * age * smoothstep(0., 2., age); p.y += .5 * g * age * age / (1. + (t == 2 || t == 4 ? .1 : .9) * k * age); }
          if (t == 3 || t == 6 || t == 10) p += vec3(sin(age * 2.1 + iS.z * 9.), sin(age * 2.7 + iS.z * 5.) * .4, cos(age * 1.8 + iS.z * 7.)) * (t == 10 ? .5 : .35) * min(age, 1.5);
          float gy = max(groundY(p.xz), uWater); if (t == 2 || t == 4 || t == 6) p.y = max(p.y, gy + .06);
          float s = mix(iS.x, iS.y, 1. - (1. - u) * (1. - u)); vSz = s; q = position.xy; vec4 m = viewMatrix * vec4(p, 1.);
          if (t == 2 || t == 4 || t == 8) {
            vec3 vel = t == 8 ? (v - iP.xyz) * 2. * u / life : v * e + vec3(0., g * age, 0.); vec3 vv = mat3(viewMatrix) * vel; vec2 d = normalize(vv.xy + 1e-4); float L = clamp(length(vv.xy) * (t == 4 ? .035 : .05), 1., 14.);
            m.xy += (d * position.y * L + vec2(-d.y, d.x) * position.x) * s;
          } else { float a = iS.z * 6.28 + (t < 2 || t == 11 ? age * (fract(iS.z * 7.) - .5) * .7 : 0.); float cs = cos(a), sn = sin(a); m.xy += vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * s; q = vec2(position.x, position.y); }
          vec2 cell = vec2(floor(fract(iS.z * 3.7) * 2.), floor(fract(iS.z * 5.3) * 2.)); uvA = (position.xy * .48 + .5 + cell) * .5;
          vW = (inverse(viewMatrix) * m).xyz; c = iC; float vd = -m.z; if (t < 2 || t == 7 || t == 12) c.a *= smoothstep(1., 7., vd);
          gl_Position = projectionMatrix * m;
        }`,
        fragmentShader: `uniform sampler2D uPuff; uniform vec3 uSunCol, uAmb; uniform float uWater; varying vec2 q, uvA; varying vec4 c; varying vec3 vW; varying float vU, vT, vSz; ${ATMOS} ${GROUND}
        void main(){
          int t = int(vT + .5); float r = length(q);
          if (t == 2 || t == 4 || t == 8) { float a = (1. - abs(q.x)) * (1. - q.y * q.y) * c.a * (1. - vU * vU); if (a < .01) discard;
            if (t == 4 || t == 8) { vec3 col = atmos(c.rgb * (uAmb + uSunCol * .5), vW); gl_FragColor = vec4(col * a, a); } else gl_FragColor = vec4(c.rgb * a, 0.); return; }
          if (t == 3) { float a = smoothstep(1., .1, r) * c.a * smoothstep(0., .1, vU) * (1. - vU); gl_FragColor = vec4(c.rgb * a, 0.); return; }
          if (t == 9) { float a = smoothstep(.075, 0., abs(r - .9)) * (1. - vU) * (1. - vU) * c.a; gl_FragColor = vec4(c.rgb * a, 0.); return; }
          if (t == 6 || t == 10) { if (r > .8) discard; float a = c.a * smoothstep(1., .85, vU) * smoothstep(0., .08, vU) * (t == 10 ? smoothstep(.8, .2, r) : 1.); gl_FragColor = vec4(atmos(c.rgb * (uAmb + uSunCol * .55), vW) * a, a); return; }
          vec4 s = texture2D(uPuff, uvA); float d = s.b;
          if (t == 5) { float h = smoothstep(vU * .85, vU * .85 + .35, d); vec3 f = mix(vec3(1., .16, .02), vec3(1., .75, .28), h * (1. - vU)); gl_FragColor = vec4(f * h * c.a * 5. * (1. - vU), h * .35 * vU); return; }
          if (t == 11) {
            // burns from white-gold through orange to soot, eaten away from the edges
            float h = smoothstep(vU * .74 + .1, vU * .74 + .62, d), heat = h * (1. - vU * .9), soot = smoothstep(.55, 1., vU);
            vec3 f = mix(vec3(.7, .045, .005), vec3(1., .27, .02), smoothstep(0., .4, heat)); f = mix(f, vec3(1., .62, .16), smoothstep(.4, .95, heat));
            float a = h * c.a * smoothstep(0., .05, vU);
            gl_FragColor = vec4((f * (.75 + 1.9 * heat * heat) * (1. - soot) + uAmb * .05 * soot) * a, a * mix(.55, .7, soot)); return;
          }
          float cut = vU * vU * .62, a = smoothstep(cut, cut + .42, d) * c.a * smoothstep(0., .06, vU) * (1. - smoothstep(.55, 1., vU));
          a *= smoothstep(0., vSz * .38 + .25, vW.y - max(groundY(vW.xz), uWater) + .12);
          if (a < .004) discard;
          vec3 n = vec3(s.rg * 2. - 1., 0.); n.z = sqrt(max(0., 1. - dot(n, n))); vec3 sv = normalize((viewMatrix * vec4(uSunDir, 0.)).xyz); vec3 rd = normalize(vW - cameraPosition);
          float l = clamp(dot(n, sv) * .55 + .45, 0., 1.), back = pow(max(dot(rd, uSunDir), 0.), 5.) * (1. - d) * 1.4;
          vec3 col = c.rgb * (uAmb * (.62 + .38 * n.y) + uSunCol * (l * .62 + back)); col = atmos(col, vW);
          gl_FragColor = vec4(col * a, a);
        }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }
  add(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a: number, delay = 0) {
    const i = this.ring.next(),
      [p, v, s, c] = this.ring.at.map((q) => q.array as Float32Array);
    p[i] = x;
    p[i + 1] = y;
    p[i + 2] = z;
    p[i + 3] = G.uTime.value + delay;
    v[i] = vx;
    v[i + 1] = vy;
    v[i + 2] = vz;
    v[i + 3] = life;
    s[i] = s0;
    s[i + 1] = s1;
    s[i + 2] = Math.random();
    s[i + 3] = t;
    c[i] = r;
    c[i + 1] = g;
    c[i + 2] = b;
    c[i + 3] = a;
  }
  flush() {
    this.ring.flush();
  }
  clear() {
    this.ring.clear();
  }
}

/** Thousands of tumbling chips with one analytic bounce, resolved entirely on the GPU. */
export class Chips {
  readonly mesh: THREE.Mesh;
  private ring = new Ring(1800, 4);
  constructor() {
    const src = new THREE.IcosahedronGeometry(1, 0),
      g = new THREE.InstancedBufferGeometry(),
      a = src.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const h = Math.sin(a.getX(i) * 91.7 + a.getY(i) * 47.3 + a.getZ(i) * 13.1) * 0.28 + 0.86;
      a.setXYZ(i, a.getX(i) * h, a.getY(i) * h * 0.72, a.getZ(i) * h);
    }
    src.computeVertexNormals();
    g.setAttribute("position", a);
    g.setAttribute("normal", src.attributes.normal);
    ["iP", "iV", "iS", "iC"].forEach((n, i) => g.setAttribute(n, this.ring.at[i]));
    g.instanceCount = this.ring.cap;
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 }), {
      key: "chips",
      vertexPars: `uniform float uTime; attribute vec4 iP, iV, iS, iC; varying vec3 vCh; mat3 rt(vec3 a, float t){ float c = cos(t), s = sin(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.x*a.z-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.x*a.z+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }`,
      normal: `float cAge = uTime - iP.w, cHit = iV.w; float cT = min(cAge, cHit + .5); vec3 cAx = normalize(vec3(sin(iS.z * 37.), .4, cos(iS.z * 53.))); mat3 cR = rt(cAx, cT * (6. + 9. * iS.z)); objectNormal = cR * normal; vCh = iC.rgb;`,
      position: `{ float s = iS.x * (1. - smoothstep(iS.y * .8, iS.y, cAge)); vec3 p = iP.xyz, v = iV.xyz; float g = -17.;
        if (cAge < 0. || cAge > iS.y) { transformed = vec3(0., -9999., 0.); }
        else { float t1 = min(cAge, cHit); p += v * t1; p.y += .5 * g * t1 * t1;
          if (cAge > cHit) { float vy = -(v.y + g * cHit) * .3, T = 2. * vy / 17., t2 = min(cAge - cHit, T); p.xz += v.xz * .38 * t2; p.y += vy * t2 + .5 * g * t2 * t2; }
          transformed = p + cR * position * s; } }`,
      fragPars: "varying vec3 vCh;",
      color: "diffuseColor.rgb = vCh;",
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: THREE.Color, ground: (x: number, z: number) => number, delay = 0) {
    let t = (vy + Math.sqrt(Math.max(0.01, vy * vy + 34 * Math.max(0.01, y - ground(x, z))))) / 17;
    const h = ground(x + vx * t, z + vz * t);
    t = (vy + Math.sqrt(Math.max(0.01, vy * vy + 34 * Math.max(0.01, y - h)))) / 17;
    const i = this.ring.next(),
      [p, v, s, q] = this.ring.at.map((k) => k.array as Float32Array),
      f = 0.75 + Math.random() * 0.5;
    p[i] = x;
    p[i + 1] = y;
    p[i + 2] = z;
    p[i + 3] = G.uTime.value + delay;
    v[i] = vx;
    v[i + 1] = vy;
    v[i + 2] = vz;
    v[i + 3] = t;
    s[i] = size;
    s[i + 1] = life;
    s[i + 2] = Math.random();
    s[i + 3] = 0;
    q[i] = c.r * f;
    q[i + 1] = c.g * f;
    q[i + 2] = c.b * f;
    q[i + 3] = 1;
  }
  flush() {
    this.ring.flush();
  }
  clear() {
    this.ring.clear();
  }
}
