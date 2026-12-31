import * as THREE from 'three';
import { Rng } from '../math';

const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 5;

/** Mud and grit thrown at the lens by nearby impacts. */
function lensTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 288;
  const g = c.getContext('2d')!, r = new Rng(31);
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 288);
  g.globalCompositeOperation = 'lighten';
  for (let i = 0; i < 130; i++) {
    const x = r.next() * 512, y = r.next() * 288, s = r.next() ** 4 * 13 + 1, v = r.range(80, 255);
    const e = Math.hypot(x / 256 - 1, y / 144 - 1); if (e < 0.6 && r.next() < 0.8) continue;
    // ragged clot: overlapping soft lobes thrown along one direction
    const dir = r.next() * 6.28;
    for (let k = 0; k < 9; k++) {
      const t = r.next(), a = dir + r.range(-0.5, 0.5), d = s * t * 2.2, q = s * (1 - t * 0.75) * r.range(0.35, 0.8), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, m = g.createRadialGradient(px, py, 0, px, py, q);
      m.addColorStop(0, `rgb(${v},${v},${v})`); m.addColorStop(0.55, `rgb(${v * 0.75},${v * 0.75},${v * 0.75})`); m.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = m; g.fillRect(px - q, py - q, q * 2, q * 2);
    }
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
  return t;
}

export interface PostParams { blur: number; aberration: number; dirt: number; hurt: number; slow: number; fade: number; letterbox: number; exposure: number }

/** HDR scene → half-res soft dust → bloom pyramid → graded composite. */
export class Post {
  readonly params: PostParams = { blur: 0, aberration: 0, dirt: 0, hurt: 0, slow: 0, fade: 0, letterbox: 0, exposure: 1 };
  private main!: THREE.WebGLRenderTarget;
  private dust!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private scene = new THREE.Scene();
  private pre: THREE.ShaderMaterial;
  private down: THREE.ShaderMaterial;
  private up: THREE.ShaderMaterial;
  private comp: THREE.ShaderMaterial;
  private time = 0;

  constructor(private r: THREE.WebGLRenderer, private samples: number, private dustScale: number) {
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const mk = (fs: string, u: Record<string, THREE.IUniform>, blend = false) => new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
      ...(blend ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}),
    });
    this.pre = mk(`varying vec2 vUv; uniform sampler2D tA, tD; uniform vec2 px;
vec3 s(vec2 u){ vec4 d = texture2D(tD, u); return min(texture2D(tA, u).rgb * (1. - d.a) + d.rgb, vec3(24.)); }
void main(){ vec3 c = (s(vUv + px * vec2(-1, -1)) + s(vUv + px * vec2(1, -1)) + s(vUv + px * vec2(-1, 1)) + s(vUv + px * vec2(1, 1))) * .25;
float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 2.4, l); gl_FragColor = vec4(c, 1.); }`, { tA: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() } });
    this.down = mk(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px;
void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.; c += texture2D(tA, vUv + px * vec2(-1, -1)).rgb + texture2D(tA, vUv + px * vec2(1, -1)).rgb + texture2D(tA, vUv + px * vec2(-1, 1)).rgb + texture2D(tA, vUv + px * vec2(1, 1)).rgb; gl_FragColor = vec4(c / 8., 1.); }`, { tA: { value: null }, px: { value: new THREE.Vector2() } });
    this.up = mk(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; uniform float k;
void main(){ vec3 c = vec3(0.); c += texture2D(tA, vUv + px * vec2(-1, -1)).rgb + texture2D(tA, vUv + px * vec2(1, -1)).rgb + texture2D(tA, vUv + px * vec2(-1, 1)).rgb + texture2D(tA, vUv + px * vec2(1, 1)).rgb;
c += 2. * (texture2D(tA, vUv + px * vec2(-1, 0)).rgb + texture2D(tA, vUv + px * vec2(1, 0)).rgb + texture2D(tA, vUv + px * vec2(0, 1)).rgb + texture2D(tA, vUv + px * vec2(0, -1)).rgb) + 4. * texture2D(tA, vUv).rgb; gl_FragColor = vec4(c / 16. * k, 1.); }`, { tA: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.85 } }, true);
    this.comp = mk(`varying vec2 vUv; uniform sampler2D tA, tD, tB, tL; uniform float uBlur, uAb, uDirt, uHurt, uSlow, uFade, uBox, uTime, uExp, uAspect;
vec3 s(vec2 u){ vec4 d = texture2D(tD, u); return texture2D(tA, u).rgb * (1. - d.a) + d.rgb; }
vec3 aces(vec3 x){ mat3 a = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
x = a * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(b * x, 0., 1.); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
void main(){
  vec2 c = vUv - .5; float r2 = dot(c * vec2(uAspect, 1.) * .8, c * vec2(uAspect, 1.) * .8);
  vec3 col;
  float edge = smoothstep(.02, .42, r2);
  if (uBlur > .01) { // speed smear, strongest at the frame edge
    col = vec3(0.); float w = 0., j = h(vUv);
    for (int i = 0; i < 7; i++) { float t = (float(i) + j) / 7.; vec2 u = vUv - c * t * uBlur * .16 * edge; col += s(u); w += 1.; }
    col /= w;
  } else col = s(vUv);
  if (uAb > .003) { vec2 o = c * uAb * .004 * (.3 + edge); col.r = s(vUv + o).r; col.b = s(vUv - o).b; }
  col += texture2D(tB, vUv).rgb * .16;
  float grit = texture2D(tL, vUv).r, m = smoothstep(1. - uDirt, 1.45 - uDirt, grit) * step(.01, uDirt);
  col = mix(col, vec3(.12, .072, .037) + col * .2, m * .85);
  col *= uExp * 1.06;
  col = aces(col);
  col = pow(col, vec3(1. / 2.2));
  float l = dot(col, vec3(.3, .59, .11));
  col = mix(vec3(l), col, 1.12 - uSlow * .5);
  col = mix(col, col * col * (3. - 2. * col), .32);
  col *= mix(vec3(.93, .985, 1.06), vec3(1.05, 1., .93), smoothstep(.12, .75, l));
  col *= 1. - .52 * smoothstep(.16, .82, r2) - uSlow * .2 * edge;
  col = mix(col, col * vec3(1., .5, .4) + vec3(.1, .012, 0.), uHurt * smoothstep(.12, .7, r2) * .7);
  col += (h(vUv + .37) - .5) * .032;
  col *= step(uBox * .12, vUv.y) * step(uBox * .12, 1. - vUv.y);
  gl_FragColor = vec4(mix(col, vec3(0.015, 0.01, 0.008), uFade), 1.);
}`, { tA: { value: null }, tD: { value: null }, tB: { value: null }, tL: { value: lensTexture() }, uBlur: { value: 0 }, uAb: { value: 0 }, uDirt: { value: 0 }, uHurt: { value: 0 }, uSlow: { value: 0 }, uFade: { value: 0 }, uBox: { value: 0 }, uTime: { value: 0 }, uExp: { value: 1 }, uAspect: { value: 1 } });
    this.quad = new THREE.Mesh(tri, this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  setSize(w: number, h: number) {
    this.main?.dispose(); this.dust?.dispose(); this.mips.forEach((m) => m.dispose());
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...hf, samples: this.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const dw = Math.max(1, Math.round(w * this.dustScale)), dh = Math.max(1, Math.round(h * this.dustScale));
    this.dust = new THREE.WebGLRenderTarget(dw, dh, { ...hf, depthBuffer: false });
    this.mips = [];
    for (let i = 0, a = w, b = h; i < LEVELS; i++) { a = Math.max(2, a >> (i ? 1 : 2)); b = Math.max(2, b >> (i ? 1 : 2)); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...hf, depthBuffer: false })); }
  }
  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }
  render(scene: THREE.Scene, camera: THREE.Camera, dust: { scene: THREE.Scene; uniforms: Record<string, THREE.IUniform> }, dt: number) {
    const { r, main, params: p } = this;
    this.time = (this.time + dt) % 61;
    r.autoClear = false;
    r.setRenderTarget(main); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera);
    dust.uniforms.uDepth.value = main.depthTexture; dust.uniforms.uRes.value.set(this.dust.width, this.dust.height);
    r.setRenderTarget(this.dust); r.setClearColor(0x000000, 0); r.clear(); r.render(dust.scene, camera);
    this.pre.uniforms.tA.value = main.texture; this.pre.uniforms.tD.value = this.dust.texture; this.pre.uniforms.px.value.set(1 / main.width, 1 / main.height);
    this.pass(this.pre, this.mips[0]);
    for (let i = 1; i < LEVELS; i++) { const s = this.mips[i - 1]; this.down.uniforms.tA.value = s.texture; this.down.uniforms.px.value.set(1 / s.width, 1 / s.height); this.pass(this.down, this.mips[i]); }
    for (let i = LEVELS - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.tA.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.mips[i - 1]); }
    const u = this.comp.uniforms;
    u.tA.value = main.texture; u.tD.value = this.dust.texture; u.tB.value = this.mips[0].texture;
    u.uBlur.value = p.blur; u.uAb.value = p.aberration; u.uDirt.value = p.dirt; u.uHurt.value = p.hurt; u.uSlow.value = p.slow; u.uFade.value = p.fade; u.uBox.value = p.letterbox; u.uTime.value = this.time; u.uExp.value = p.exposure; u.uAspect.value = main.width / main.height;
    this.pass(this.comp, null);
  }
}
