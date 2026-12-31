import * as THREE from 'three';
import { Rng, clamp, fbm, noise2, smooth } from '../math';
import { FOG_COLOR, SUN } from '../world/sky';

const DYN = THREE.DynamicDrawUsage;
/** Ring buffer of per-instance vec4s. The GPU integrates motion; the CPU only writes on spawn. */
class Ring {
  readonly geo = new THREE.InstancedBufferGeometry();
  readonly at: THREE.InstancedBufferAttribute[] = [];
  private head = 0;
  private lo = Infinity;
  private hi = -1;
  private wrapped = false;
  constructor(base: THREE.BufferGeometry, readonly cap: number, names: string[]) {
    this.geo.index = base.index;
    for (const [k, a] of Object.entries(base.attributes)) this.geo.setAttribute(k, a as THREE.BufferAttribute);
    for (const n of names) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(DYN); this.geo.setAttribute(n, a); this.at.push(a); }
    this.geo.instanceCount = cap;
    (this.at[0].array as Float32Array).fill(-1e4);
  }
  next() {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    if (this.head === 0) this.wrapped = true;
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
    return i;
  }
  flush() {
    if (this.hi < 0) return;
    const a = this.wrapped ? 0 : this.lo, b = this.wrapped ? this.cap : this.hi + 1;
    // ranges accumulate until three uploads them, so a skipped frame never loses particles
    for (const t of this.at) { t.addUpdateRange(a * 4, (b - a) * 4); t.needsUpdate = true; }
    this.lo = Infinity; this.hi = -1; this.wrapped = false;
  }
  clear() { for (const a of this.at) { (a.array as Float32Array).fill(-1e4); a.clearUpdateRanges(); a.addUpdateRange(0, a.array.length); a.needsUpdate = true; } }
}

/** Four billowing puffs: RG = view-space normal, B = density. Lets every sprite be lit by the sun. */
function puffAtlas() {
  const S = 160, N = S * 2, data = new Uint8Array(N * N * 4), r = new Rng(77);
  for (let f = 0; f < 4; f++) {
    const balls = Array.from({ length: 17 }, () => { const a = r.next() * 6.283, d = Math.sqrt(r.next()) * 0.56; return [Math.cos(a) * d, Math.sin(a) * d, r.range(0.26, 0.5)]; });
    const h = new Float32Array(S * S), off = f * 31.7;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1;
      let s = 0;
      for (const b of balls) { const d = ((u - b[0]) ** 2 + (v - b[1]) ** 2) / (b[2] * b[2]); if (d < 1) s += (1 - d) ** 2 * b[2]; }
      const n = fbm(u * 2.6 + off + noise2(u * 3, v * 3 + off) * 0.4, v * 2.6 + off, 4);
      h[y * S + x] = Math.max(0, s * 0.95 + n * 0.62 * Math.min(1, s * 2.4)) * smooth(1, 0.72, Math.hypot(u, v));
    }
    const X = (f % 2) * S, Y = (f >> 1) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const g = (a: number, b: number) => h[clamp(b, 0, S - 1) * S + clamp(a, 0, S - 1)];
      const dx = (g(x - 3, y) - g(x + 3, y)) * 3.6, dy = (g(x, y - 3) - g(x, y + 3)) * 3.6, l = Math.hypot(dx, dy, 1), o = ((Y + y) * N + X + x) * 4;
      data[o] = ((dx / l) * 0.5 + 0.5) * 255; data[o + 1] = ((dy / l) * 0.5 + 0.5) * 255; data[o + 2] = clamp(h[y * S + x] * 1.25) * 255; data[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ dust */
export class Dust {
  readonly scene = new THREE.Scene();
  readonly uniforms: Record<string, THREE.IUniform>;
  private ring: Ring;
  private time = 0;
  constructor(cap: number) {
    this.ring = new Ring(new THREE.PlaneGeometry(1, 1), cap, ['aA', 'aB', 'aC', 'aD']);
    this.uniforms = {
      uTime: { value: 0 }, uAtlas: { value: puffAtlas() }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.3, 3000) },
      uSunV: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(1.1, 0.25, -0.7) }, uFog: { value: FOG_COLOR }, uDens: { value: 0.0022 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `
attribute vec4 aA, aB, aC, aD; uniform float uTime; uniform vec3 uWind;
varying vec2 vUv; varying vec4 vC; varying vec3 vP; varying float vS; varying vec2 vR;
void main(){
  float t = uTime - aA.w, u = t / aB.w;
  if (t < 0.0 || u >= 1.0 || aA.x < -9000.0) { gl_Position = vec4(3., 3., 3., 1.); return; }
  float s = aC.w, k = (1.0 - exp(-2.1 * t)) / 2.1;
  vec3 p = aA.xyz + aB.xyz * k + uWind * t * (0.35 + 0.65 * fract(s * 7.3)) + vec3(0., 0.3 * aC.y * u, 0.);
  float size = mix(aC.x, aC.y, 1.0 - pow(1.0 - u, 2.4));
  p.y = max(p.y, aA.y + size * 0.14);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float a = s * 6.283 + t * (s - 0.5) * 0.9, c = cos(a), n = sin(a);
  mv.xy += mat2(c, n, -n, c) * position.xy * size;
  vP = mv.xyz; vS = size; vR = vec2(c, n);
  float f = floor(s * 3.999); vUv = (position.xy + 0.5) * 0.496 + 0.002 + vec2(mod(f, 2.0), floor(f / 2.0)) * 0.5;
  vC = vec4(aD.rgb, aC.z * smoothstep(0.0, 0.07, u) * pow(1.0 - u, 1.25) * smoothstep(0.8, 4.5, -mv.z));
  // a puff that would fill the frame costs the most and hides the most: let it thin out instead
  vC.a *= 1.0 - smoothstep(0.55, 1.15, size / max(0.5, -mv.z));
  if (vC.a < 0.003) { gl_Position = vec4(3., 3., 3., 1.); return; }
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: `
uniform sampler2D uAtlas, uDepth; uniform vec2 uRes, uNF; uniform vec3 uSunV, uFog; uniform float uDens;
varying vec2 vUv; varying vec4 vC; varying vec3 vP; varying float vS; varying vec2 vR;
void main(){
  vec4 tx = texture2D(uAtlas, vUv);
  float a = tx.b * vC.a; if (a < 0.003) discard;
  float z = texture2D(uDepth, gl_FragCoord.xy / uRes).r * 2.0 - 1.0;
  float sz = 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - z * (uNF.y - uNF.x));
  a *= clamp((sz + vP.z) / (vS * 0.3 + 0.15), 0.0, 1.0); if (a < 0.003) discard;
  vec2 n2 = tx.rg * 2.0 - 1.0; n2 = mat2(vR.x, vR.y, -vR.y, vR.x) * n2;
  vec3 n = vec3(n2, sqrt(max(0.0, 1.0 - dot(n2, n2))));
  float body = smoothstep(-0.75, 0.9, dot(n, uSunV)), d = length(vP), fw = pow(max(dot(vP / d, uSunV), 0.0), 4.0);
  // single scattering guess: thin edges glow when looking into the sun, cores stay earthy
  vec3 lit = vC.rgb * (mix(vec3(0.36, 0.35, 0.40), vec3(2.7, 2.0, 1.28), body * (1.0 - 0.35 * tx.b)) + vec3(2.6, 1.85, 1.1) * fw * (1.05 - 0.8 * tx.b));
  float ff = 1.0 - exp(-uDens * d); lit = mix(lit, mix(uFog, vec3(1.45, 0.95, 0.5), fw * 0.7), ff);
  gl_FragColor = vec4(lit * a, a);
}`,
    });
    const m = new THREE.Mesh(this.ring.geo, mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, alpha: number, r = 0.56, g = 0.4, b = 0.25) {
    const i = this.ring.next() * 4, [A, B, C, D] = this.ring.at.map((a) => a.array as Float32Array);
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = this.time;
    B[i] = vx; B[i + 1] = vy; B[i + 2] = vz; B[i + 3] = life;
    C[i] = s0; C[i + 1] = s1; C[i + 2] = alpha; C[i + 3] = Math.random();
    const j = 0.88 + Math.random() * 0.24; D[i] = r * j; D[i + 1] = g * j; D[i + 2] = b * j; D[i + 3] = 0;
  }
  update(dt: number, camera: THREE.PerspectiveCamera) {
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uNF.value.set(camera.near, camera.far);
    this.uniforms.uSunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse);
    this.ring.flush();
  }
  clear() { this.ring.clear(); }
}

/* ------------------------------------------------------------------ dirt clods + sparks */
export class Clods {
  readonly mesh: THREE.Mesh;
  private ring: Ring;
  private time = 0;
  private u = { uTime: { value: 0 } };
  constructor(cap: number) {
    const g = new THREE.OctahedronGeometry(1, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * Math.abs(noise2(p.getX(i) * 3.1 + 5, p.getY(i) * 2.7 + p.getZ(i) * 3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); }
    g.computeVertexNormals(); g.deleteAttribute('uv');
    this.ring = new Ring(g, cap, ['aA', 'aB', 'aC']);
    const s = `vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})`;
    this.mesh = new THREE.Mesh(this.ring.geo, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `
attribute vec4 aA, aB, aC; uniform float uTime; varying vec3 vCol;
mat3 rot(vec3 a, float t){ float c = cos(t), s = sin(t), k = 1. - c; return mat3(a.x*a.x*k+c, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s, a.y*a.y*k+c, a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, a.z*a.z*k+c); }
void main(){
  float t = uTime - aA.w;
  if (t < 0.0 || t > aB.w || aA.x < -9000.0) { gl_Position = vec4(3., 3., 3., 1.); return; }
  bool spark = aC.z > 2.0;
  vec3 v = aB.xyz; float g = spark ? 9.0 : 15.0, land = (v.y + sqrt(v.y * v.y + 2.0 * g * max(aC.w, 0.02))) / g, tt = min(t, land);
  vec3 p = aA.xyz + vec3(v.x, 0., v.z) * (1.0 - exp(-0.5 * tt)) / 0.5; p.y += v.y * tt - 0.5 * g * tt * tt;
  p.xz += v.xz * 0.12 * (1.0 - exp(-6.0 * max(0.0, t - land)));
  float fade = 1.0 - smoothstep(aB.w * 0.75, aB.w, t);
  vec3 ax = normalize(vec3(sin(aC.y * 40.), cos(aC.y * 23.), sin(aC.y * 71. + 1.)));
  mat3 R = rot(ax, aC.y * 9. + tt * (6. + aC.y * 16.));
  vec3 q = R * position * aC.x * fade, n = R * normal;
  if (spark) { vec3 d = normalize(v - vec3(0., g * tt, 0.)); q = position * aC.x * 0.4 * fade + d * dot(position, d) * aC.x * 5.0 * fade; vCol = vec3(5., 2.0, 0.5) * fade; }
  else vCol = mix(vec3(0.20, 0.125, 0.07), vec3(0.42, 0.28, 0.16), fract(aC.y * 13.)) * aC.z * (vec3(0.5, 0.52, 0.6) + vec3(2.6, 2.0, 1.35) * max(dot(n, ${s}), 0.0));
  vec4 mv = viewMatrix * vec4(p + q * smoothstep(1.2, 4.5, distance(p, cameraPosition)), 1.0); // nothing blocks the lens
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: 'varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.0); }',
    }));
    this.mesh.frustumCulled = false;
  }
  /** `drop`: height of the spawn point above ground, so chunks land instead of sinking. tone > 2 makes a spark. */
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, tone = 1, drop = 0.05) {
    const i = this.ring.next() * 4, [A, B, C] = this.ring.at.map((a) => a.array as Float32Array);
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = this.time; B[i] = vx; B[i + 1] = vy; B[i + 2] = vz; B[i + 3] = life;
    C[i] = size; C[i + 1] = Math.random(); C[i + 2] = tone; C[i + 3] = drop;
  }
  update(dt: number) { this.time += dt; this.u.uTime.value = this.time; this.ring.flush(); }
  clear() { this.ring.clear(); }
}

/* ------------------------------------------------------------------ hoof prints, tyre tracks, gouges */
export class Marks {
  readonly mesh: THREE.Mesh;
  private ring: Ring;
  private time = 0;
  private u = { uTime: { value: 0 } };
  constructor(cap: number) {
    this.ring = new Ring(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cap, ['aA', 'aB', 'aC']);
    this.mesh = new THREE.Mesh(this.ring.geo, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `
attribute vec4 aA, aB, aC; uniform float uTime; varying vec2 vUv; varying vec2 vK; varying float vL;
void main(){
  float t = uTime - aC.w;
  if (aA.x < -9000.0 || t > 16.0) { gl_Position = vec4(3., 3., 3., 1.); return; }
  float c = cos(aA.w), s = sin(aA.w); vec3 p = position * vec3(aB.x, 0., aB.y);
  p = vec3(p.x * c + p.z * s, 0., -p.x * s + p.z * c); p.y = p.x * aC.x + p.z * aC.y + 0.025;
  vec4 mv = viewMatrix * vec4(aA.xyz + p, 1.0);
  vUv = vec2(position.x, position.z) * 2.0; vL = aB.y; vK = vec2(aB.z, aB.w * (1.0 - smoothstep(9.0, 16.0, t)) * smoothstep(120.0, 60.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: `
varying vec2 vUv; varying vec2 vK; varying float vL;
void main(){
  float a;
  if (vK.x < 0.5) { // cloven print: two toes with a ridge between them
    vec2 q = vUv; float t = length(vec2((abs(q.x) - 0.44) / 0.4, (q.y - 0.08) / 0.82)); a = 1.0 - smoothstep(0.62, 1.0, t);
    a = max(a, 0.45 * (1.0 - smoothstep(0.5, 1.0, length(q))));
  } else if (vK.x < 1.5) { // tread
    float e = 1.0 - smoothstep(0.72, 1.0, abs(vUv.x)); a = e * (0.5 + 0.5 * step(0.5, fract(vUv.y * vL * 2.4 + abs(vUv.x) * 0.9)));
  } else { a = (1.0 - smoothstep(0.2, 1.0, length(vUv))) * 1.2; }
  gl_FragColor = vec4(vec3(0.085, 0.05, 0.028), a * vK.y);
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  /** kind 0: hoof, 1: tyre, 2: scorched/dug patch */
  add(kind: number, x: number, y: number, z: number, yaw: number, w: number, l: number, alpha: number, gx = 0, gz = 0) {
    const i = this.ring.next() * 4, [A, B, C] = this.ring.at.map((a) => a.array as Float32Array);
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = yaw; B[i] = w; B[i + 1] = l; B[i + 2] = kind; B[i + 3] = alpha; C[i] = gx; C[i + 1] = gz; C[i + 2] = 0; C[i + 3] = this.time;
  }
  update(dt: number) { this.time += dt; this.u.uTime.value = this.time; this.ring.flush(); }
  clear() { this.ring.clear(); }
}
