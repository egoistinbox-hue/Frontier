// HDR frame: scene -> atmosphere -> reduced-resolution soft dust -> bloom + shafts -> grade.
import * as THREE from 'three';
import { FOG_GLSL } from './fx';
import { G, SUN } from './shared';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

export interface Look { haze: number; blur: number; aberration: number; vignette: number; exposure: number; saturation: number; fade: number; warp: number; dustGain: number }

export class Pipeline {
  readonly look: Look = { haze: 0.35, blur: 0, aberration: 0, vignette: 0.32, exposure: 1.0, saturation: 1.06, fade: 0, warp: 0, dustGain: 1 };
  private main!: THREE.WebGLRenderTarget; private dustRT!: THREE.WebGLRenderTarget; private comp!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; private shaft!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(tri); private cam = new THREE.Camera(); private w = 1; private h = 1;
  private mComp: THREE.ShaderMaterial; private mBright: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mShaft: THREE.ShaderMaterial; private mFinal: THREE.ShaderMaterial;
  private inv = new THREE.Matrix4(); private sunP = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer, private msaa: number, private dustScale: number) {
    this.quad.frustumCulled = false; const mk = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending });
    this.mComp = mk(`varying vec2 vUv; uniform sampler2D tScene, tDepth, tDust; uniform mat4 uInv; uniform vec3 uCam; uniform vec2 uNF; ${FOG_GLSL}
      void main(){ vec3 c = texture2D(tScene, vUv).rgb; float z = texture2D(tDepth, vUv).r;
        if (z < .999999) { vec4 p = uInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); p.xyz /= p.w; vec3 d = p.xyz - uCam; float l = length(d); c = mix(c, inscatter(d / l), min(.96, fogAmount(l, uCam.y, p.y))); }
        vec4 u = texture2D(tDust, vUv); gl_FragColor = vec4(min(c * (1. - u.a) + u.rgb, vec3(40.)), 1.); }`, { tScene: { value: null }, tDepth: { value: null }, tDust: { value: null }, uInv: { value: this.inv }, uCam: { value: new THREE.Vector3() }, uNF: { value: new THREE.Vector2() }, uSun: { value: SUN }, uHaze: { value: 0 }, uSky: G.uSky });
    this.mBright = mk(`varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) * 2. - 1.); vec3 s = texture2D(tMap, vUv + o * uPx).rgb; c += s / (1. + max(s.r, max(s.g, s.b)) * .12); } c *= .25; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.95, 2.4, l); gl_FragColor = vec4(min(c, vec3(9.)), 1.); }`, { tMap: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.mDown = mk('varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec3 c = texture2D(tMap, vUv).rgb * 4.; c += texture2D(tMap, vUv - uPx).rgb + texture2D(tMap, vUv + uPx).rgb + texture2D(tMap, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(tMap, vUv - vec2(uPx.x, -uPx.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }', { tMap: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.mUp = mk('varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; void main(){ vec3 c = texture2D(tMap, vUv + vec2(-uPx.x * 2., 0.)).rgb + texture2D(tMap, vUv + vec2(uPx.x * 2., 0.)).rgb + texture2D(tMap, vUv + vec2(0., uPx.y * 2.)).rgb + texture2D(tMap, vUv - vec2(0., uPx.y * 2.)).rgb; c += 2. * (texture2D(tMap, vUv + uPx).rgb + texture2D(tMap, vUv - uPx).rgb + texture2D(tMap, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(tMap, vUv - vec2(uPx.x, -uPx.y)).rgb); gl_FragColor = vec4(c / 12. * .82, 1.); }', { tMap: { value: null }, uPx: { value: new THREE.Vector2() } }, THREE.AdditiveBlending);
    this.mShaft = mk('varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uC; uniform float uK; void main(){ vec2 d = (uC - vUv) / 26.; vec2 p = vUv + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5); vec3 c = vec3(0.); float w = 1.; for (int i = 0; i < 24; i++) { c += texture2D(tMap, clamp(p, .001, .999)).rgb * w; w *= .945; p += d; } gl_FragColor = vec4(c / 14. * uK, 1.); }', { tMap: { value: null }, uC: { value: new THREE.Vector2() }, uK: { value: 0 } });
    this.mFinal = mk(`varying vec2 vUv; uniform sampler2D tMap, tBloom, tShaft; uniform float uTime, uBlur, uAb, uVig, uExp, uSat, uFade, uWarp, uFx; uniform vec2 uPx;
      vec3 aces(vec3 x){ const mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.); }
      float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 tap(vec2 u){ return texture2D(tMap, u).rgb; }
      vec3 fxaa(vec2 u){ vec3 m = tap(u); vec3 L = vec3(.299,.587,.114); float a = dot(min(tap(u + vec2(-1.,-1.) * uPx), 4.), L), b = dot(min(tap(u + vec2(1.,-1.) * uPx), 4.), L), c = dot(min(tap(u + vec2(-1.,1.) * uPx), 4.), L), d = dot(min(tap(u + uPx), 4.), L), e = dot(min(m, 4.), L); float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d))); if (hi - lo < max(.06, hi * .14)) return m; vec2 v = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float r = 1. / (min(abs(v.x), abs(v.y)) + max((a + b + c + d) * .03, .008)); v = clamp(v * r, -7., 7.) * uPx; return .5 * (tap(u + v * -.1667) + tap(u + v * .1667)); }
      void main(){ vec2 c = vUv - .5; float r = dot(c, c); vec2 u = vUv + c * r * uWarp; vec3 col;
        if (uBlur > .004) { col = vec3(0.); float j = hs(gl_FragCoord.xy + uTime), k = uBlur * smoothstep(.02, .32, r); for (int i = 0; i < 8; i++) { float s = (float(i) + j) / 8.; col += tap(u - c * s * k * .22); } col /= 8.; } else col = uFx > .5 ? fxaa(u) : tap(u);
        float ab = uAb * (.3 + r * 3.); if (ab > .0004) { col.r = tap(u + c * ab * .05).r; col.b = tap(u - c * ab * .05).b; }
        col += texture2D(tBloom, u).rgb * .16 + texture2D(tShaft, u).rgb;
        col *= uExp * (1. - uVig * smoothstep(.10, .62, r) * 1.1); col = aces(col * .92);
        float l = dot(col, vec3(.2126, .7152, .0722)); col = mix(vec3(l), col, uSat); col = mix(col, col * vec3(1.035, .995, .945) + vec3(.0, .004, .014) * (1. - l), .8);
        col = pow(max(col, 0.), vec3(1. / 2.2)); col += (hs(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .022; gl_FragColor = vec4(mix(col, vec3(.035, .022, .015), uFade), 1.); }`,
      { tMap: { value: null }, tBloom: { value: null }, tShaft: { value: null }, uTime: G.uTime, uBlur: { value: 0 }, uAb: { value: 0 }, uVig: { value: 0 }, uExp: { value: 1 }, uSat: { value: 1 }, uFade: { value: 0 }, uWarp: { value: 0 }, uFx: { value: msaa ? 0 : 1 }, uPx: { value: new THREE.Vector2() } });
  }
  setSize(w: number, h: number) {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (const t of [this.main, this.dustRT, this.comp, this.shaft, ...this.mips]) t?.dispose();
    const hf = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    const depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.msaa, depthTexture: depth });
    this.dustRT = new THREE.WebGLRenderTarget(Math.ceil(w * this.dustScale), Math.ceil(h * this.dustScale), hf); this.comp = new THREE.WebGLRenderTarget(w, h, hf);
    this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, hf)); }
    this.shaft = new THREE.WebGLRenderTarget(Math.max(4, w >> 2), Math.max(4, h >> 2), hf);
  }
  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.quad, this.cam); }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dust: { scene: THREE.Scene; material: THREE.ShaderMaterial }) {
    const r = this.r, L = this.look, auto = r.autoClear;
    r.setRenderTarget(this.main); r.autoClear = true; r.render(scene, camera);
    const du = dust.material.uniforms; du.tDepth.value = this.main.depthTexture; du.uRes.value.set(this.dustRT.width, this.dustRT.height); du.uNF.value.set(camera.near, camera.far); du.uHaze.value = L.haze; du.uGain.value = L.dustGain;
    r.setRenderTarget(this.dustRT); r.setClearColor(0, 0); r.render(dust.scene, camera); r.autoClear = false;
    this.inv.copy(camera.projectionMatrix).invert().premultiply(camera.matrixWorld);
    let u = this.mComp.uniforms; u.tScene.value = this.main.texture; u.tDepth.value = this.main.depthTexture; u.tDust.value = this.dustRT.texture; u.uCam.value.setFromMatrixPosition(camera.matrixWorld); u.uHaze.value = L.haze; this.pass(this.mComp, this.comp);
    u = this.mBright.uniforms; u.tMap.value = this.comp.texture; u.uPx.value.set(0.5 / this.w, 0.5 / this.h); this.pass(this.mBright, this.mips[0]);
    for (let i = 1; i < 6; i++) { u = this.mDown.uniforms; const s = this.mips[i - 1]; u.tMap.value = s.texture; u.uPx.value.set(1 / s.width, 1 / s.height); this.pass(this.mDown, this.mips[i]); }
    // God rays use a mid-level bright mip so they stay soft and cheap.
    const sp = this.sunP.copy(SUN).multiplyScalar(500).add(u.uCam?.value ?? camera.position).applyMatrix4(camera.matrixWorldInverse), front = sp.z < 0; sp.applyMatrix4(camera.projectionMatrix);
    u = this.mShaft.uniforms; u.tMap.value = this.mips[2].texture; u.uC.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); const off = Math.max(Math.abs(sp.x), Math.abs(sp.y)); u.uK.value = front ? 0.34 * Math.max(0, 1 - Math.max(0, off - 0.9) / 1.2) : 0; this.pass(this.mShaft, this.shaft);
    for (let i = 5; i > 0; i--) { u = this.mUp.uniforms; const s = this.mips[i]; u.tMap.value = s.texture; u.uPx.value.set(0.5 / s.width, 0.5 / s.height); this.pass(this.mUp, this.mips[i - 1]); }
    u = this.mFinal.uniforms; u.tMap.value = this.comp.texture; u.tBloom.value = this.mips[0].texture; u.tShaft.value = this.shaft.texture; u.uBlur.value = L.blur; u.uAb.value = L.aberration; u.uVig.value = L.vignette; u.uExp.value = L.exposure; u.uSat.value = L.saturation; u.uFade.value = L.fade; u.uWarp.value = L.warp; u.uPx.value.set(1 / this.w, 1 / this.h);
    this.pass(this.mFinal, null); r.autoClear = auto;
  }
  dispose() { for (const t of [this.main, this.dustRT, this.comp, this.shaft, ...this.mips]) t?.dispose(); }
}
