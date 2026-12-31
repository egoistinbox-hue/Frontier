import * as THREE from "three";
import { G } from "./shared";

const SIZE = 1024,
  CAP = 420;

/**
 * GPU ground memory. Stamps are blended into one texture that the terrain
 * reads for displacement and shading:
 *   R trench depth, G fracture, B churned soil / foam, A raised mound.
 * No pixel is ever touched on the CPU.
 */
export class Deform {
  readonly rt: THREE.WebGLRenderTarget;
  private a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  private b = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  private n = 0;
  private scene = new THREE.Scene();
  private fade = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-240, 240, -240, 240, -1, 1);
  private geo: THREE.InstancedBufferGeometry;
  private rate: THREE.Vector4;
  private debt = [0, 0, 0, 0];
  private dirty = true;
  /** Channel lifetimes in seconds. */
  life = [70, 80, 46, 7];
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    G.uDeform.value = this.rt.texture;
    const q = new THREE.PlaneGeometry(2, 2);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = q.index;
    this.geo.setAttribute("position", q.attributes.position);
    this.geo.setAttribute("iA", this.a.setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("iB", this.b.setUsage(THREE.DynamicDrawUsage));
    const stamp = new THREE.Mesh(
      this.geo,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 iA, iB; varying vec2 q; varying vec4 c; varying float k; varying float s;
          void main(){ q = position.xy; c = iB; k = iA.w; s = iA.x * .37 + iA.y * .11; gl_Position = vec4((iA.xy + position.xy * iA.z) / 240., 0., 1.); }`,
        fragmentShader: `varying vec2 q; varying vec4 c; varying float k; varying float s;
          float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          void main(){
            float r = length(q), a = atan(q.y, q.x);
            r += (vn(vec2(a * 2.2 + s, s)) - .5) * .28 * k;
            if (r > 1.) discard;
            float f = 1. - smoothstep(.25, 1., r), lip = smoothstep(.45, .72, r) * (1. - smoothstep(.72, 1., r));
            // k = 1: impact with radial fractures and a raised rim, k = 0: soft brush
            float ray = pow(vn(vec2(a * 5.5 + s * 3., r * 1.5 + s)), 1.5) * 1.7;
            gl_FragColor = vec4(c.r * f, c.g * mix(f, (1. - r) * (.5 + ray), k), c.b * f, c.a * mix(f, lip * 1.4, k));
          }`,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendEquationAlpha: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    );
    stamp.frustumCulled = false;
    this.scene.add(stamp);
    this.rate = new THREE.Vector4();
    const f = new THREE.Mesh(
      q,
      new THREE.ShaderMaterial({
        uniforms: { v: { value: this.rate } },
        vertexShader: `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: `uniform vec4 v; void main(){ gl_FragColor = v; }`,
        blending: THREE.CustomBlending,
        blendEquation: THREE.ReverseSubtractEquation,
        blendEquationAlpha: THREE.ReverseSubtractEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    );
    f.frustumCulled = false;
    this.fade.add(f);
  }
  clear() {
    this.dirty = true;
    this.n = 0;
  }
  stamp(x: number, z: number, r: number, trench: number, crack: number, churn: number, mound: number, impact = 0) {
    if (this.n >= CAP) return;
    const i = this.n++ * 4;
    this.a.array.set([x, z, r, impact], i);
    this.b.array.set([trench, crack, churn, mound], i);
  }
  flush(r: THREE.WebGLRenderer, dt: number) {
    const old = r.getRenderTarget(),
      ac = r.autoClear;
    if (this.dirty) {
      const c = r.getClearColor(new THREE.Color()),
        a = r.getClearAlpha();
      r.setRenderTarget(this.rt);
      r.setClearColor(0, 0);
      r.clear(true, false, false);
      r.setClearColor(c, a);
      this.dirty = false;
    }
    let due = false;
    const d = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      this.debt[k] += (255 * dt) / this.life[k];
      if (this.debt[k] >= 1) {
        d[k] = Math.floor(this.debt[k]);
        this.debt[k] -= d[k];
        due = true;
      }
    }
    if (due || this.n) {
      r.setRenderTarget(this.rt);
      r.autoClear = false;
      if (due) {
        this.rate.set(d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255);
        r.render(this.fade, this.cam);
      }
      if (this.n) {
        this.geo.instanceCount = this.n;
        for (const t of [this.a, this.b]) {
          t.clearUpdateRanges();
          t.addUpdateRange(0, this.n * 4);
          t.needsUpdate = true;
        }
        r.render(this.scene, this.cam);
        this.n = 0;
      }
    }
    r.setRenderTarget(old);
    r.autoClear = ac;
  }
}
