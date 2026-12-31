// Dust, dirt, splashes and ground marks. Particles are stateless: a spawn writes 16
// floats into a ring buffer and the GPU integrates the whole trajectory from there.
import * as THREE from 'three';
import { G, ambient, rand, vn } from './shared';

export const FOG_GLSL = /* glsl */ `
uniform vec3 uSun; uniform float uHaze; uniform sampler2D uSky;
vec3 inscatter(vec3 d){
  float m = max(dot(d, uSun), 0.); vec3 h = normalize(vec3(d.x, clamp(d.y, .02, .14), d.z));
  vec3 c = textureLod(uSky, vec2(atan(h.x, h.z) / 6.28318530718 + .5, asin(h.y) / 3.14159265 + .5), 4.5).rgb;
  vec3 dusty = vec3(.60, .40, .265) * (.72 + 1.15 * pow(m, 2.2)); return mix(c, dusty, .22 + .34 * uHaze) + vec3(1.2, .60, .24) * pow(m, 9.) * .45;
}
float fogAmount(float dist, float y0, float y1){ float h = exp(-max((y0 + y1) * .5 - 4., 0.) * .016); return 1. - exp(-pow(dist * (.00125 + .0021 * uHaze), 1.3) * h); }`;

function puffTexture() {
  const S = 128, N = S * 2, d = new Uint8Array(N * N * 4), h = new Float32Array(S * S);
  for (let cell = 0; cell < 4; cell++) {
    const o = cell * 37.7, blobs = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + cell, r = i ? 0.20 + 0.15 * Math.abs(vn(i * 3.1, cell * 7)) : 0; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.17 + 0.08 * vn(i * 5.3, cell * 3.1)]; });
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S; let m = 0;
      for (const [bx, by, br] of blobs) { const q = Math.hypot(u - bx, v - by) / br; m = Math.max(m, 1 - q * q * 0.55) as number; }
      let n = 0, a = 0.5, f = 4; for (let i = 0; i < 5; i++) { n += a * (0.5 + 0.5 * vn(u * f + o, v * f + o * 1.3)); a *= 0.5; f *= 2.07; }
      const edge = Math.max(0, 1 - Math.pow(Math.hypot(u - 0.5, v - 0.5) * 2.06, 2.6)); h[y * S + x] = Math.max(0, m) * (0.45 + 1.0 * n) * edge;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const at = (i: number, j: number) => h[Math.max(0, Math.min(S - 1, j)) * S + Math.max(0, Math.min(S - 1, i))];
      const nx = (at(x - 2, y) - at(x + 2, y)) * 3.2, ny = (at(x, y - 2) - at(x, y + 2)) * 3.2, l = Math.hypot(nx, ny, 1), k = ((y + (cell >> 1) * S) * N + x + (cell & 1) * S) * 4;
      const v = Math.min(1, h[y * S + x] * 1.15); d[k] = v * 255; d[k + 1] = Math.min(255, h[y * S + x] * 300); d[k + 2] = (nx / l * 0.5 + 0.5) * 255; d[k + 3] = (ny / l * 0.5 + 0.5) * 255;
    }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const enum Pal { Dust, Dirt, Water, Straw, Smoke, Steam, Fire }

export class Dust {
  readonly mesh: THREE.Mesh; readonly scene = new THREE.Scene(); readonly material: THREE.ShaderMaterial;
  private data: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private cursor = 0; private lo = 1e9; private hi = -1; scale = 1;
  constructor(readonly capacity: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = new Float32Array(capacity * 16); for (let i = 0; i < capacity; i++) this.data[i * 16 + 3] = -1e4;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 16); this.buf.setUsage(THREE.DynamicDrawUsage);
    ['aA', 'aB', 'aC', 'aD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = capacity;
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { ...G, uHaze: { value: 0 }, tPuff: { value: puffTexture() }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.3, 2400) }, uGain: { value: 1 } },
      vertexShader: `attribute vec4 aA, aB, aC, aD; uniform float uTime; uniform vec2 uWind; varying vec2 vUv; varying vec4 vI; varying vec3 vW; varying float vZ; varying vec2 vRot; varying float vPal; varying float vS;
        void main(){
          float age = uTime - aA.w, t = age / aB.w; if (t < 0. || t >= 1. || aB.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float k = max(aD.w, .01), e = (1. - exp(-k * age)) / k; vec3 p = aA.xyz + aB.xyz * e; p.y += aD.y * age - aD.z * age * age; p.xz += uWind * age * (1. - exp(-age * .7)) * 1.1;
          float s = mix(aC.x, aC.y, 1. - pow(1. - t, 2.4)), a = aC.w * 6.283 + (fract(aC.w * 7.13) - .5) * age * .7, c = cos(a), n = sin(a);
          vec4 mv = viewMatrix * vec4(p, 1.); float cd = -mv.z; mv.xy += mat2(c, n, -n, c) * position.xy * s;
          vW = (inverse(viewMatrix) * mv).xyz; vZ = -mv.z; vRot = vec2(c, n); vPal = aD.x; vS = s;
          float cell = floor(fract(aC.w * 13.7) * 4.); vUv = (position.xy * .5 + .5) * .5 + vec2(mod(cell, 2.), floor(cell / 2.)) * .5;
          vI = vec4(t, aC.z * smoothstep(0., .06 + .05 * step(2., aC.y), t) * smoothstep(1.6, 6.2 + s * .9, cd), fract(aC.w * 3.7), age); gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `precision highp float; varying vec2 vUv; varying vec4 vI; varying vec3 vW; varying float vZ; varying vec2 vRot; varying float vPal; varying float vS; uniform sampler2D tPuff, tDepth; uniform vec2 uRes, uNF; uniform float uFlash, uGain; ${FOG_GLSL}
        void main(){
          vec4 q = texture2D(tPuff, vUv); float t = vI.x, er = t * .62, den = smoothstep(er, er + .46, q.r); if (den < .004) discard;
          float z = texture2D(tDepth, gl_FragCoord.xy / uRes).r; float sz = uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x));
          float soft = clamp((sz - vZ) / (.12 + vS * .42), 0., 1.); float a = den * vI.y * (1. - t * t) * soft * uGain; if (a < .003) discard;
          vec2 nn = q.ba * 2. - 1.; vec3 n = normalize(vec3(vRot.x * nn.x - vRot.y * nn.y, vRot.y * nn.x + vRot.x * nn.y, .75)); vec3 sv = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
          float lit = clamp(dot(n, sv) * .62 + .42, 0., 1.); vec3 d = normalize(vW - cameraPosition); float fwd = pow(max(dot(d, uSun), 0.), 3.5), thin = 1. - .55 * den;
          vec3 al = vec3(.62, .42, .265), col; float em = 0.;
          if (vPal > .5 && vPal < 1.5) al = vec3(.40, .255, .15); else if (vPal > 1.5 && vPal < 2.5) al = vec3(.82, .80, .78); else if (vPal > 2.5 && vPal < 3.5) al = vec3(.80, .58, .26); else if (vPal > 3.5 && vPal < 4.5) al = vec3(.10, .09, .085); else if (vPal > 4.5 && vPal < 5.5) al = vec3(.92, .86, .82); else if (vPal > 5.5) { al = vec3(.12, .07, .04); em = 1.; }
          col = al * (vec3(.36, .37, .46) * (.75 + .5 * n.y) + vec3(1.95, 1.22, .66) * lit * (.45 + .55 * q.g) + vec3(3.0, 1.55, .62) * fwd * thin + vec3(.7, .8, 1.1) * uFlash);
          col += em * vec3(7., 2.6, .5) * pow(q.r, 2.) * (1. - smoothstep(.05, .5, t));
          float dist = length(vW - cameraPosition), f = fogAmount(dist, cameraPosition.y, vW.y); col = mix(col, inscatter(d), f);
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, alpha: number, pal: Pal = Pal.Dust, rise = 0.25, grav = 0, drag = 1.6) {
    const o = this.cursor * 16, d = this.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = G.uTime.value; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = alpha; d[o + 11] = Math.random(); d[o + 12] = pal; d[o + 13] = rise; d[o + 14] = grav; d[o + 15] = drag;
    this.lo = Math.min(this.lo, this.cursor); this.hi = Math.max(this.hi, this.cursor); this.cursor = (this.cursor + 1) % this.capacity; if (this.cursor === 0) { this.lo = 0; this.hi = this.capacity - 1; }
  }
  flush() { if (this.hi < 0) return; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * 16, (this.hi - this.lo + 1) * 16); this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
  clear() { for (let i = 0; i < this.capacity; i++) this.data[i * 16 + 3] = -1e4; this.lo = 0; this.hi = this.capacity - 1; }
}

/** Flying clods, splinters and sparks: instanced chunks on ballistic arcs. */
export class Clods {
  readonly mesh: THREE.Mesh; private data: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private cursor = 0; private lo = 1e9; private hi = -1;
  constructor(readonly capacity: number) {
    const src = new THREE.IcosahedronGeometry(1, 0), p = src.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.35 * vn(p.getX(i) * 9.1 + p.getY(i) * 3, p.getZ(i) * 7.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k); } src.computeVertexNormals();
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', src.attributes.normal);
    this.data = new Float32Array(capacity * 12); for (let i = 0; i < capacity; i++) this.data[i * 12 + 3] = -1e4;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12); this.buf.setUsage(THREE.DynamicDrawUsage); ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = capacity;
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = G.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aA, aB, aC; uniform float uTime; varying float vP; mat3 rot(vec3 a, float t){ float c = cos(t), s = sin(t); vec3 k = (1. - c) * a; return mat3(c + k.x * a.x, k.x * a.y + s * a.z, k.x * a.z - s * a.y, k.y * a.x - s * a.z, c + k.y * a.y, k.y * a.z + s * a.x, k.z * a.x + s * a.y, k.z * a.y - s * a.x, c + k.z * a.z); } mat3 clodR;`)
        .replace('#include <beginnormal_vertex>', `float age = uTime - aA.w, tf = min(max(age, 0.), aB.w); vec3 ax = normalize(vec3(fract(aC.z * 17.) - .5, fract(aC.z * 5.) - .5, fract(aC.z * 29.) - .5) + .001); clodR = rot(ax, tf * (6. + 16. * fract(aC.z * 41.)) + aC.z * 6.); vec3 objectNormal = clodR * normal;`)
        .replace('#include <begin_vertex>', `float lf = age / aC.y; float vis = (age >= 0. && lf < 1.) ? 1. - smoothstep(.75, 1., lf) : 0.; vec3 sc = aC.w > 1.5 && aC.w < 2.5 ? vec3(.28, .28, 3.4) : vec3(1.); vec3 transformed = clodR * (position * sc) * aC.x * vis; vP = aC.w; vec3 pp = aA.xyz + aB.xyz * tf - vec3(0., 9.8, 0.) * .5 * tf * tf; float bt = age - aB.w; if (bt > 0.) { float b2 = min(bt, .28); pp += aB.xyz * vec3(.22, 0., .22) * b2; pp.y += max(0., 1.5 * b2 - 9.8 * .5 * b2 * b2 * 1.1); } transformed *= smoothstep(.5, 2.6, length(pp - cameraPosition)); transformed += pp;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vP;').replace('#include <map_fragment>', `diffuseColor.rgb = vP < .5 ? vec3(.23, .135, .07) : vP < 1.5 ? vec3(.36, .22, .12) : vP < 2.5 ? vec3(.42, .27, .14) : vP < 3.5 ? vec3(.55, .42, .16) : vec3(.08);`)
        .replace('#include <emissivemap_fragment>', 'if (vP > 4.5) totalEmissiveRadiance += vec3(14., 6., 1.4);').replace('#include <aomap_fragment>', ambient('.5'));
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false;
  }
  /** pal: 0 wet earth, 1 dry earth, 2 splinter, 3 straw, 4 dark metal, 5 spark */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, ground: number, pal = 0, life = 0) {
    const o = this.cursor * 12, d = this.data, h = Math.max(0.01, y - ground), hit = (vy + Math.sqrt(Math.max(0.01, vy * vy + 2 * 9.8 * h))) / 9.8;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = G.uTime.value; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = hit; d[o + 8] = size; d[o + 9] = life || hit + 1.4; d[o + 10] = Math.random(); d[o + 11] = pal;
    this.lo = Math.min(this.lo, this.cursor); this.hi = Math.max(this.hi, this.cursor); this.cursor = (this.cursor + 1) % this.capacity; if (!this.cursor) { this.lo = 0; this.hi = this.capacity - 1; }
  }
  flush() { if (this.hi < 0) return; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * 12, (this.hi - this.lo + 1) * 12); this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
}

/** Hoofprints and tyre tracks laid on the terrain. */
export class Marks {
  readonly mesh: THREE.Mesh; private data: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private cursor = 0; private lo = 1e9; private hi = -1;
  constructor(readonly capacity: number) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d')!; k.clearRect(0, 0, 256, 128); k.filter = 'blur(2px)'; k.fillStyle = '#fff';
    for (const s of [-1, 1]) { k.beginPath(); k.ellipse(64 + s * 19, 64, 15, 40, s * 0.13, 0, 7); k.fill(); }
    k.filter = 'blur(1.5px)'; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { k.save(); k.translate(192 + s * 24, 11 + i * 21.3 + (s > 0 ? 9 : 0)); k.rotate(s * 0.42); k.fillRect(-21, -5.5, 42, 11); k.restore(); } k.fillStyle = 'rgba(255,255,255,.32)'; k.fillRect(144, 0, 96, 128);
    const tex = new THREE.CanvasTexture(c), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.data = new Float32Array(capacity * 12); for (let i = 0; i < capacity; i++) this.data[i * 12 + 3] = -1e4;
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12); this.buf.setUsage(THREE.DynamicDrawUsage); ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = capacity;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { ...G, tMark: { value: tex } },
      vertexShader: `attribute vec4 aA, aB, aC; uniform float uTime; varying vec2 vU; varying float vA; void main(){ float age = uTime - aA.w; if (age < 0. || age > 26.) { gl_Position = vec4(2.,2.,2.,1.); return; } vec3 n = aB.xyz, f = normalize(vec3(sin(aB.w), 0., cos(aB.w))); vec3 l = normalize(cross(n, f)); f = cross(l, n); vec3 p = aA.xyz + n * .022 + l * position.x * aC.x + f * position.z * aC.y; vU = (position.xz * vec2(.5, .5) + .5) * vec2(.5, 1.) + vec2(aC.z * .5, 0.); vA = aC.w * (1. - smoothstep(14., 26., age)); vec4 mv = viewMatrix * vec4(p, 1.); vA *= 1. - smoothstep(38., 60., -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec2 vU; varying float vA; uniform sampler2D tMark; void main(){ float a = texture2D(tMark, vU).a * vA; if (a < .01) discard; gl_FragColor = vec4(.10, .06, .035, a); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  emit(x: number, y: number, z: number, n: THREE.Vector3, yaw: number, w: number, l: number, kind: 0 | 1, alpha: number) {
    const o = this.cursor * 12, d = this.data; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = G.uTime.value; d[o + 4] = n.x; d[o + 5] = n.y; d[o + 6] = n.z; d[o + 7] = yaw; d[o + 8] = w; d[o + 9] = l; d[o + 10] = kind; d[o + 11] = alpha;
    this.lo = Math.min(this.lo, this.cursor); this.hi = Math.max(this.hi, this.cursor); this.cursor = (this.cursor + 1) % this.capacity; if (!this.cursor) { this.lo = 0; this.hi = this.capacity - 1; }
  }
  flush() { if (this.hi < 0) return; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(this.lo * 12, (this.hi - this.lo + 1) * 12); this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
}

/** High-level recipes. */
export class Effects {
  readonly dust: Dust; readonly clods: Clods; readonly marks: Marks; amount: number; private up = new THREE.Vector3(0, 1, 0);
  constructor(q: number) { this.amount = q; this.dust = new Dust(Math.round(4200 * q)); this.clods = new Clods(Math.round(1300 * q)); this.marks = new Marks(Math.round(1500 * q)); }
  flush() { this.dust.flush(); this.clods.flush(); this.marks.flush(); }
  hoof(x: number, y: number, z: number, vx: number, vz: number, power: number, near: number, water: number) {
    const k = this.amount;
    if (water > 0.08) {
      if (Math.random() < k * near) for (let i = 0; i < 2; i++) this.dust.emit(x + rand(-.2, .2), y + water, z + rand(-.2, .2), vx * .35 + rand(-1.6, 1.6), rand(2.4, 5) * power, vz * .35 + rand(-1.6, 1.6), rand(.5, .9), .2, rand(.7, 1.4), .55, Pal.Water, 0, 5.2, .7);
      if (near > .5) this.clods.emit(x, y + water, z, vx * .4 + rand(-2, 2), rand(3, 6), vz * .4 + rand(-2, 2), rand(.015, .04), y, 4, .8);
      return;
    }
    if (Math.random() < (.30 + .70 * near) * k) this.dust.emit(x, y + .10, z, vx * .10 + rand(-.9, .9), rand(.5, 1.6) * power, vz * .10 + rand(-.9, .9), rand(.7, 1.5), .16, rand(.7, 1.5) * (0.7 + .4 * power), .34 + .1 * near, Math.random() < .3 ? Pal.Dirt : Pal.Dust, .3, .1, 2.4);
    if (near > .45) { const n = Math.round(rand(.4, 2.6) * near * k * power); for (let i = 0; i < n; i++) this.clods.emit(x, y + .05, z, -vx * rand(.02, .22) + rand(-1.5, 1.5), rand(1.6, 5.4) * power, -vz * rand(.02, .22) + rand(-1.5, 1.5), rand(.015, .062), y, Math.random() < .5 ? 0 : 1); }
  }
  print(x: number, y: number, z: number, n: THREE.Vector3, yaw: number, s: number) { this.marks.emit(x, y, z, n, yaw, .13 * s, .16 * s, 0, .55); }
  /** Rolling wall of dust that trails a running animal. */
  wake(x: number, y: number, z: number, vx: number, vz: number, size: number, alpha: number) {
    this.dust.emit(x + rand(-.6, .6), y + rand(.3, .9), z + rand(-.6, .6), vx * rand(.10, .34) + rand(-.8, .8), rand(.5, 1.5), vz * rand(.10, .34) + rand(-.8, .8), rand(2.8, 5.4), size * .35, size * rand(1.6, 2.8), alpha, Pal.Dust, rand(.35, 1.05), 0, .75);
  }
  burst(x: number, y: number, z: number, vx: number, vz: number, power: number, pal: Pal = Pal.Dust) {
    const n = Math.round(9 * power * this.amount); for (let i = 0; i < n; i++) { const a = rand(6.28), s = rand(1, 5.5) * power; this.dust.emit(x, y + rand(.1, .6), z, vx * .3 + Math.cos(a) * s, rand(.6, 3.4) * power, vz * .3 + Math.sin(a) * s, rand(.8, 2.3), .35, rand(1.2, 3) * power, .5, pal, .35, .15, 2.1); }
    const c = Math.round(12 * power * this.amount); for (let i = 0; i < c; i++) this.clods.emit(x + rand(-.4, .4), y + .2, z + rand(-.4, .4), vx * .4 + rand(-4, 4) * power, rand(2, 7.5) * power, vz * .4 + rand(-4, 4) * power, rand(.02, .10), y - .1, Math.random() < .5 ? 0 : 1);
  }
  sparks(x: number, y: number, z: number, vx: number, vz: number, n: number) { for (let i = 0; i < n; i++) this.clods.emit(x, y, z, vx * .5 + rand(-5, 5), rand(1, 6), vz * .5 + rand(-5, 5), rand(.012, .026), y - 1, 5, rand(.25, .6)); }
  splinters(x: number, y: number, z: number, vx: number, vz: number, n: number, pal = 2) { for (let i = 0; i < n * this.amount; i++) this.clods.emit(x + rand(-.5, .5), y + rand(-.3, .5), z + rand(-.5, .5), vx * rand(.3, .9) + rand(-4, 4), rand(1.5, 7), vz * rand(.3, .9) + rand(-4, 4), rand(.03, .09), y - .8, pal); }
  splash(x: number, y: number, z: number, vx: number, vz: number, power: number) {
    const n = Math.round(7 * power * this.amount); for (let i = 0; i < n; i++) this.dust.emit(x + rand(-.5, .5), y, z + rand(-.5, .5), vx * .45 + rand(-3, 3) * power, rand(2.5, 6.5) * power, vz * .45 + rand(-3, 3) * power, rand(.6, 1.15), .3, rand(1.1, 2.4) * power, .6, Pal.Water, 0, 5, .6);
  }
  snort(x: number, y: number, z: number, vx: number, vz: number) { for (let i = 0; i < 3; i++) this.dust.emit(x, y, z, vx + rand(-.7, .7), rand(-1.2, .2), vz + rand(-.7, .7), rand(.5, .9), .08, rand(.45, .8), .42, Pal.Steam, .4, 0, 2.6); }
  track(x: number, y: number, z: number, n: THREE.Vector3 | null, yaw: number, len: number, a: number) { this.marks.emit(x, y, z, n ?? this.up, yaw, .17, len, 1, a); }
}
