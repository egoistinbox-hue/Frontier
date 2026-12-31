import * as T from 'three';
import { xrayUniforms } from './rig';

// HDR scene → half-resolution soft particles → bloom → sonar, sun haze, tone map.

const QUAD_V = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const tri = new T.BufferGeometry();
tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));

class Pass {
  scene = new T.Scene();
  constructor(public mat: T.ShaderMaterial) {
    const m = new T.Mesh(tri, mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
}
const mk = (uniforms: Record<string, { value: unknown }>, fragmentShader: string, extra: T.ShaderMaterialParameters = {}) => new Pass(new T.ShaderMaterial({ uniforms: uniforms as T.ShaderMaterialParameters['uniforms'], vertexShader: QUAD_V, fragmentShader, depthTest: false, depthWrite: false, ...extra }));

export class Post {
  main!: T.WebGLRenderTarget;
  fx!: T.WebGLRenderTarget;
  private mips: T.WebGLRenderTarget[] = [];
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private bright = mk({ tMain: { value: null }, tFx: { value: null } }, /* glsl */ `varying vec2 vU; uniform sampler2D tMain, tFx;
    void main() { vec4 f = texture2D(tFx, vU); vec3 c = min(texture2D(tMain, vU).rgb * (1. - f.a) + f.rgb, vec3(24.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 2.6, l), 1.); }`);
  private down = mk({ tS: { value: null }, uP: { value: new T.Vector2() } }, /* glsl */ `varying vec2 vU; uniform sampler2D tS; uniform vec2 uP;
    void main() { vec3 c = texture2D(tS, vU).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.) * uP; c += texture2D(tS, vU + o).rgb; } gl_FragColor = vec4(c / 8., 1.); }`);
  private up = mk({ tS: { value: null }, uP: { value: new T.Vector2() }, uK: { value: 1 } }, /* glsl */ `varying vec2 vU; uniform sampler2D tS; uniform vec2 uP; uniform float uK;
    void main() { vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture2D(tS, vU + vec2(i, j) * uP).rgb * float((2 - abs(i)) * (2 - abs(j))); gl_FragColor = vec4(c / 16. * uK, 1.); }`, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  u: Record<string, { value: any }> = {
    tMain: { value: null }, tFx: { value: null }, tBloom: { value: null }, tDepth: { value: null }, uInv: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() },
    uFogD: { value: 0.003 }, uExp: { value: 1 }, uT: { value: 0 }, uS: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uSC: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uBloom: { value: 0.5 },
  };
  private comp = mk(this.u, /* glsl */ `varying vec2 vU; uniform sampler2D tMain, tFx, tBloom, tDepth; uniform mat4 uInv; uniform vec3 uCam, uSun, uSunC; uniform float uFogD, uExp, uT, uBloom; uniform vec4 uS[6], uSC[6];
    vec3 aces(vec3 v) { v = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * v; v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * v, 0., 1.); }
    void main() {
      vec4 f = texture2D(tFx, vU); vec3 c = texture2D(tMain, vU).rgb; float z = texture2D(tDepth, vU).r;
      vec4 h = uInv * vec4(vU * 2. - 1., z * 2. - 1., 1.); vec3 w = h.xyz / h.w, d = w - uCam; float ds = length(d); d /= ds;
      float solid = step(z, .99999), fg = 1. - exp(-pow(ds * uFogD, 2.));
      c += uSunC * pow(max(dot(d, uSun), 0.), 9.) * fg * .16 * solid;
      for (int i = 0; i < 6; i++) if (uS[i].w > 0. && solid > .5) {
        // Sonar: a bright wavefront dragging contour lines across whatever it crosses.
        float r = distance(w, uS[i].xyz), fade = pow(1. - uS[i].w / uSC[i].w, .6), tail = smoothstep(uS[i].w - 26., uS[i].w, r) * step(r, uS[i].w), edge = smoothstep(1.5, 0., abs(r - uS[i].w));
        float ln = smoothstep(.12, .02, abs(fract(w.y * .7) - .5)), rg = smoothstep(.1, .02, abs(fract(r * .22) - .5));
        c += uSC[i].rgb * fade * (edge * 1.5 + tail * tail * (.1 + .5 * ln + .35 * rg));
      }
      c = c * (1. - f.a) + f.rgb;
      c += texture2D(tBloom, vU).rgb * uBloom;
      c = aces(c * uExp * 1.12);
      c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.06);
      vec2 q = vU - .5; c *= 1. - dot(q, q) * .55;
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
      gl_FragColor = vec4(c, 1.);
    }`);
  w = 0;
  h = 0;

  size(w: number, h: number, samples: number) {
    w = Math.max(2, w & ~1);
    h = Math.max(2, h & ~1);
    if (w === this.w && h === this.h && this.main?.samples === samples) return;
    this.w = w;
    this.h = h;
    this.main?.depthTexture?.dispose();
    this.main?.dispose();
    this.fx?.dispose();
    this.mips.forEach((m) => m.dispose());
    const opt = { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false } as const;
    this.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples });
    this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    this.fx = new T.WebGLRenderTarget(w / 2, h / 2, opt);
    this.mips = Array.from({ length: 5 }, (_, i) => new T.WebGLRenderTarget(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)), opt));
  }

  render(r: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera, fx: { scene: T.Scene; uniforms: Record<string, { value: unknown }> } | null) {
    const { u } = this;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(this.fx);
    r.setClearColor(0, 0);
    r.clear();
    if (fx) {
      fx.uniforms.uDepth.value = xrayUniforms.uDepth.value = this.main.depthTexture;
      xrayUniforms.uMain.value = this.main.texture;
      xrayUniforms.uNear.value = cam.near;
      xrayUniforms.uFar.value = cam.far;
      fx.uniforms.uNear.value = cam.near;
      fx.uniforms.uFar.value = cam.far;
      (fx.uniforms.uSun.value as T.Vector3).copy(u.uSun.value).transformDirection(cam.matrixWorldInverse);
      r.render(fx.scene, cam);
    }
    const go = (p: Pass, to: T.WebGLRenderTarget | null) => (r.setRenderTarget(to), r.render(p.scene, this.cam));
    const auto = r.autoClear;
    r.autoClear = false;
    this.bright.mat.uniforms.tMain.value = this.main.texture;
    this.bright.mat.uniforms.tFx.value = this.fx.texture;
    go(this.bright, this.mips[0]);
    for (let i = 1; i < 5; i++) {
      const s = this.mips[i - 1];
      this.down.mat.uniforms.tS.value = s.texture;
      this.down.mat.uniforms.uP.value.set(1 / s.width, 1 / s.height);
      go(this.down, this.mips[i]);
    }
    for (let i = 4; i > 0; i--) {
      const s = this.mips[i];
      this.up.mat.uniforms.tS.value = s.texture;
      this.up.mat.uniforms.uP.value.set(1 / s.width, 1 / s.height);
      this.up.mat.uniforms.uK.value = 0.85;
      go(this.up, this.mips[i - 1]);
    }
    u.tMain.value = this.main.texture;
    u.tFx.value = this.fx.texture;
    u.tBloom.value = this.mips[0].texture;
    u.tDepth.value = this.main.depthTexture;
    u.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    go(this.comp, null);
    r.autoClear = auto;
  }
}
