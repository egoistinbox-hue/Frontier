import * as T from 'three';
import type { Level } from '../sim/level';

// Sky dome, light rig and image-based lighting for one level.

export interface Look {
  top: T.Color; mid: T.Color; low: T.Color; sun: T.Color; fog: T.Color; amb: T.Color; ground: T.Color;
  dir: T.Vector3; sunI: number; fogD: number; cloud: number; stars: number; exposure: number; dark: number;
}
export function lookOf(lv: Level): Look {
  const s = lv.biome.sky, n = lv.night, c = (h: number, k = 1) => new T.Color(h).multiplyScalar(k);
  const el = ((n ? 34 : s.el) * Math.PI) / 180;
  return {
    top: n ? c(0x0b1626) : c(s.top), mid: n ? c(0x1c2c40) : c(s.mid), low: n ? c(s.low, 0.12).lerp(c(0x33465c), 0.6) : c(s.low),
    sun: n ? c(0xa9c4ee) : c(s.sun), fog: n ? c(s.fog, 0.1).lerp(c(0x22324a), 0.55) : c(s.fog), amb: n ? c(s.amb, 0.3).lerp(c(0x4a6288), 0.4) : c(s.amb), ground: c(lv.biome.ground.a, n ? 0.12 : 0.55),
    dir: new T.Vector3(Math.cos(el) * Math.sin(lv.az), Math.sin(el), Math.cos(el) * Math.cos(lv.az)),
    sunI: n ? 1.9 : s.sunI, fogD: s.fogD, cloud: s.cloud, stars: n ? 1 : 0, exposure: n ? 1.75 : lv.biome.lava ? 1.15 : 1,
    dark: n ? 1 : s.el < 15 || lv.biome.id === 'swamp' ? 0.55 : 0.12,
  };
}

const FRAG = /* glsl */ `
varying vec3 vD; uniform vec3 uTop, uMid, uLow, uSun, uDir, uFog, uGround; uniform float uCloud, uStars, uTime, uEnv; uniform sampler2D uNoise;
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uDir), 0.);
  vec3 c = mix(uLow, uMid, smoothstep(0., .2, y)); c = mix(c, uTop, smoothstep(.12, .7, y));
  c += uSun * (pow(s, 5.) * .16 + pow(s, 48.) * .3);
  if (d.y > .01) {
    vec2 p = d.xz / (d.y + .17);
    float n = texture2D(uNoise, p * .05 + uTime * .0011).r * .6 + texture2D(uNoise, p * .14 - uTime * .0016).g * .4;
    float k = smoothstep(.78 - .5 * uCloud, 1.02 - .42 * uCloud, n), edge = smoothstep(.0, .2, d.y);
    vec3 lit = mix(uMid * .85, uLow * 1.05 + uSun * .28 * pow(s, 2.), smoothstep(.3, 1., n));
    c = mix(c, lit, k * .8 * edge);
    c += uStars * step(.9965, fract(sin(dot(floor(d * 210.), vec3(12.9, 78.2, 37.7))) * 43758.5)) * (1. - k) * smoothstep(.05, .4, d.y) * .8;
  }
  c += uSun * smoothstep(.9993, .99975, s) * (uEnv > .5 ? 0. : 9.);
  if (uEnv > .5) { c += uSun * smoothstep(.965, .995, s) * 7.; c = mix(c, uGround, smoothstep(.03, -.07, d.y)); }
  else c = mix(uFog, c, smoothstep(-.01, .13, d.y));
  gl_FragColor = vec4(c, 1.);
}`;

export class Sky {
  mesh: T.Mesh;
  sun = new T.DirectionalLight(0xffffff, 3);
  hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.5);
  look!: Look;
  private mat: T.ShaderMaterial;
  private env: T.WebGLRenderTarget | null = null;
  private pm: T.PMREMGenerator;

  constructor(r: T.WebGLRenderer, noise: T.Texture) {
    const u = () => new T.Color();
    this.mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: true,
      uniforms: { uTop: { value: u() }, uMid: { value: u() }, uLow: { value: u() }, uSun: { value: u() }, uFog: { value: u() }, uGround: { value: u() }, uDir: { value: new T.Vector3() }, uCloud: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 }, uEnv: { value: 0 }, uNoise: { value: noise } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: FRAG,
    });
    this.mesh = new T.Mesh(new T.SphereGeometry(10, 48, 32), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.pm = new T.PMREMGenerator(r);
    const s = this.sun.shadow;
    this.sun.castShadow = true;
    s.mapSize.set(2048, 2048);
    s.bias = -0.0006;
    s.normalBias = 0.12;
    s.camera.near = 1;
    s.camera.far = 420;
  }

  /** Point every light at a level and rebuild the reflection map. */
  apply(scene: T.Scene, look: Look) {
    this.look = look;
    const u = this.mat.uniforms;
    u.uTop.value.copy(look.top); u.uMid.value.copy(look.mid); u.uLow.value.copy(look.low); u.uSun.value.copy(look.sun); u.uFog.value.copy(look.fog);
    u.uGround.value.copy(look.ground); u.uDir.value.copy(look.dir); u.uCloud.value = look.cloud; u.uStars.value = look.stars;
    u.uEnv.value = 1;
    const s = new T.Scene(), m = new T.Mesh(this.mesh.geometry, this.mat);
    m.frustumCulled = false;
    s.add(m);
    const old = this.env;
    this.env = this.pm.fromScene(s, 0.02, 0.1, 100);
    old?.dispose();
    u.uEnv.value = 0;
    scene.environment = this.env.texture;
    scene.environmentIntensity = 0.95;
    scene.fog = new T.FogExp2(look.fog.getHex(), look.fogD);
    (scene.fog as T.FogExp2).color.copy(look.fog);
    this.sun.color.copy(look.sun);
    this.sun.intensity = look.sunI;
    this.hemi.color.copy(look.amb);
    this.hemi.groundColor.copy(look.ground);
    this.hemi.intensity = 0.55;
  }

  /** Keep the shadow box around what the camera is looking at, snapped to texels so it cannot shimmer. */
  follow(x: number, y: number, z: number, half: number, t: number) {
    this.mat.uniforms.uTime.value = t;
    const c = this.sun.shadow.camera, d = this.look.dir;
    if (c.right !== half) {
      c.left = c.bottom = -half;
      c.right = c.top = half;
      c.updateProjectionMatrix();
    }
    const q = (half * 2) / this.sun.shadow.mapSize.x, right = new T.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(right);
    const p = new T.Vector3(x, y, z), a = Math.round(p.dot(right) / q) * q, b = Math.round(p.dot(up) / q) * q, e = p.dot(d);
    p.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(d, e);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(d, 200);
    this.sun.target.updateMatrixWorld();
  }
}
