import * as THREE from "three";

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Antialiased HDR target followed by a single grading pass. Nothing bleeds or glows past its own edges. */
export class Post {
  private rt!: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly final: THREE.ShaderMaterial;
  private w = 0;
  private h = 0;
  private samples = 4;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.final = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: `uniform sampler2D t; uniform float uExp, uTime, uSat; varying vec2 vUv;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // ACES fit applied through a hue-preserving mix, so bright lamps and flames keep their colour
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){
        vec2 q = vUv - .5; float r2 = dot(q, q);
        vec3 c = max(texture2D(t, vUv).rgb, 0.) * uExp * .92;
        float pk = max(c.r, max(c.g, c.b)) + 1e-4; vec3 hue = c / pk; float tp = aces(vec3(pk)).r;
        c = mix(aces(c), hue * tp, .45);
        c = pow(c, vec3(1. / 2.2));
        float l = dot(c, vec3(.299, .587, .114));
        c = mix(vec3(l), c, uSat);
        c = mix(c, c * c * (3. - 2. * c), .3);
        c = mix(c, c * vec3(.965, .99, 1.04), (1. - l) * .5);
        c *= 1. - r2 * .5;
        c += (h(gl_FragCoord.xy + fract(uTime) * 311.) - .5) * .018;
        gl_FragColor = vec4(c, 1.);
      }`,
      uniforms: { t: { value: null }, uExp: { value: 1 }, uTime: { value: 0 }, uSat: { value: 1.06 } },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(g, this.final);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }
  resize(w: number, h: number, samples: number) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h && samples === this.samples && this.rt) return;
    this.w = w;
    this.h = h;
    this.samples = samples;
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, stencilBuffer: false });
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    const shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    this.final.uniforms.t.value = this.rt.texture;
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
    r.shadowMap.autoUpdate = shadows;
  }
  dispose() {
    this.rt?.dispose();
  }
}
