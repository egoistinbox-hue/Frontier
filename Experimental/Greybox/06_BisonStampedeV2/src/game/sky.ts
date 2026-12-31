// Golden-hour sky with a dry thunderstorm, baked once and used for image-based light.
import * as THREE from 'three';
import { G, SUN, SUN_COLOR } from './shared';

const SKY_GLSL = /* glsl */ `
uniform vec3 uSun;
float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 7; i++) { s += a * n(p); p = mat2(1.62,1.18,-1.18,1.62) * p; a *= .5; } return s; }
vec3 atmosphere(vec3 d){
  float y = max(d.y, 0.), m = max(dot(d, uSun), 0.), az = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), 0.);
  vec3 zen = vec3(.095, .20, .42), mid = vec3(.40, .46, .56), hor = mix(vec3(.60, .46, .46), vec3(1.55, .80, .36), pow(az, 1.6));
  vec3 c = mix(hor, mid, smoothstep(0., .20, y)); c = mix(c, zen, smoothstep(.12, .75, y));
  c += vec3(1.5, .72, .26) * pow(m, 7.) * .55 + vec3(2.2, 1.3, .6) * pow(m, 60.) * .7;
  return c;
}`;

export class Sky {
  readonly dome: THREE.Mesh; readonly sun: THREE.DirectionalLight; readonly hemi: THREE.HemisphereLight; env!: THREE.Texture;
  private flashT = 9; private flashDir = new THREE.Vector3(-0.5, 0.2, 0.8); private mat: THREE.ShaderMaterial;
  constructor(r: THREE.WebGLRenderer, shadow: number) {
    const rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); G.uSky.value = rt.texture;
    const bake = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN } }, depthTest: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; ${SKY_GLSL}
        void main(){
          float a = (vUv.x - .5) * 6.28318530718, el = (vUv.y - .5) * 3.14159265; vec3 d = vec3(sin(a) * cos(el), sin(el), cos(a) * cos(el));
          vec3 c = atmosphere(d); float m = max(dot(d, uSun), 0.);
          if (d.y > -.02) {
            float y = d.y + .10; vec2 p = d.xz / y; vec2 w = vec2(fbm(p * .55 + 3.), fbm(p * .55 + 9.)) - .5;
            vec2 q = p * vec2(.62, .40) + w * 1.6; float den = fbm(q + 1.7), lit = fbm(q + 1.7 + normalize(uSun.xz) * .16);
            float cov = smoothstep(.47, .74, den) * smoothstep(-.01, .10, d.y), shade = clamp((den - lit) * 5.5 + .52, 0., 1.);
            vec3 lo = vec3(.34, .27, .34), hi = mix(vec3(1.25, .74, .48), vec3(3.0, 1.65, .75), pow(m, 3.));
            c = mix(c, mix(lo, hi, shade), cov * .88);
            // High cirrus.
            float ci = smoothstep(.50, .82, fbm(p * vec2(.22, 1.1) + w * .8 + 20.)); c += vec3(1., .62, .40) * ci * .22 * smoothstep(.08, .3, d.y);
            // Storm shelf opposite the sun.
            float st = smoothstep(.25, .95, dot(normalize(d.xz + 1e-5), normalize(vec2(-.62, .55)))), ed = fbm(vec2(a * 5., d.y * 6.) + 4.);
            float shelf = st * smoothstep(.36 + .22 * ed, .16 + .12 * ed, d.y); vec3 dk = mix(vec3(.135, .125, .165), vec3(.32, .25, .26), ed * smoothstep(.0, .3, d.y));
            float rain = st * smoothstep(.18, .0, d.y) * (.55 + .45 * n(vec2(a * 38. + d.y * 9., 1.))); c = mix(c, dk, shelf * .92); c = mix(c, vec3(.30, .245, .26), rain * .55);
          } else c = mix(c, vec3(.42, .30, .21), .8);
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bake), cam = new THREE.Camera(); quad.frustumCulled = false;
    r.setRenderTarget(rt); r.render(quad, cam); r.setRenderTarget(null); bake.dispose();
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { tSky: { value: rt.texture }, uSun: { value: SUN }, uFlash: G.uFlash, uDir: { value: this.flashDir }, uSeed: { value: 0 }, uTime: G.uTime },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform sampler2D tSky; uniform vec3 uSun, uDir; uniform float uFlash, uSeed, uTime;
        float h1(float x){ return fract(sin(x * 91.17 + uSeed * 7.3) * 4371.5); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f*f*(3.-2.*f)); }
        void main(){ vec3 d = normalize(vD); float u = atan(d.x, d.z) / 6.28318530718 + .5; vec3 c = texture2D(tSky, vec2(u, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5)).rgb;
          float m = dot(d, uSun); c += vec3(9., 5.4, 2.6) * smoothstep(.99955, .99982, m) + vec3(1., .5, .2) * pow(max(m, 0.), 220.) * .8;
          if (uFlash > .001) { float glow = pow(max(dot(d, uDir), 0.), 5.); c += vec3(.75, .82, 1.15) * uFlash * glow * 1.6;
            float a = atan(d.x, d.z) - atan(uDir.x, uDir.z), y = d.y; float jag = (n1(y * 22.) - .5) * .09 + (n1(y * 70.) - .5) * .03; float bolt = smoothstep(.0052, .0008, abs(a - jag)) * step(0., y) * step(y, .34);
            float br = smoothstep(.0032, .0006, abs(a - jag - (.17 - y) * .55 - (n1(y * 50. + 9.) - .5) * .03)) * step(.03, y) * step(y, .17); c += vec3(5., 6., 9.) * (bolt + br * .6) * uFlash; }
          gl_FragColor = vec4(c, 1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 90;
    const scene = new THREE.Scene(); const d2 = this.dome.clone(); (d2.material as THREE.ShaderMaterial) = this.mat; scene.add(d2);
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(scene, 0.02, 0.1, 100).texture; pm.dispose();
    this.sun = new THREE.DirectionalLight(SUN_COLOR, 7.2); this.sun.castShadow = shadow > 0;
    if (shadow) { this.sun.shadow.mapSize.set(shadow, shadow); const c = this.sun.shadow.camera; c.left = -52; c.right = 52; c.top = 46; c.bottom = -46; c.near = 1; c.far = 260; this.sun.shadow.normalBias = 0.06; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 2; }
    this.hemi = new THREE.HemisphereLight(0xb4c4e0, 0x93683f, 0.95);
  }
  /** Keep the shadow frustum on the action, snapped to texels. */
  follow(x: number, y: number, z: number, focus: THREE.Vector3) {
    const s = this.sun, texel = 104 / Math.max(1, s.shadow.mapSize.x), f = new THREE.Vector3(x + (focus.x - x) * 0.4, y, z + (focus.z - z) * 0.4);
    const right = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), up = SUN.clone().cross(right);
    const a = Math.round(f.dot(right) / texel) * texel, b = Math.round(f.dot(up) / texel) * texel, c = f.dot(SUN);
    f.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(SUN, c);
    s.target.position.copy(f); s.position.copy(f).addScaledVector(SUN, 130); s.target.updateMatrixWorld();
  }
  strike(dir?: THREE.Vector3) { this.flashT = 0; this.mat.uniforms.uSeed.value = Math.random() * 50; if (dir) this.flashDir.copy(dir).normalize(); else { const a = -0.9 + Math.random() * 1.1; this.flashDir.set(Math.sin(a), 0.16, Math.cos(a)).normalize(); } }
  update(dt: number) {
    this.flashT += dt; const t = this.flashT;
    const f = t < 0.9 ? Math.max(Math.exp(-t * 14), 0.8 * Math.exp(-Math.abs(t - 0.13) * 26), 0.55 * Math.exp(-Math.abs(t - 0.34) * 18)) : 0;
    G.uFlash.value = f; this.hemi.intensity = 0.95 + f * 2.6;
  }
}
