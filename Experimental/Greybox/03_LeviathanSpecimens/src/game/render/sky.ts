import * as THREE from "three";
import { lerp, Rng } from "../core/util";
import type { Biome } from "../world/data";
import type { Mood } from "../world/level";
import { G, NOISE } from "./shared";

export interface SkyLook {
  sunDir: THREE.Vector3;
  sun: THREE.Color;
  power: number;
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  fog: THREE.Color;
  fogSun: THREE.Color;
  fogDensity: number;
  clouds: number;
  stars: number;
  exposure: number;
  env: number;
  dark: number;
}
const C = (h: number) => new THREE.Color(h);
export function skyLook(b: Biome, mood: Mood, key: string): SkyLook {
  const r = new Rng(key + "/sky");
  const az = r.range(0, Math.PI * 2);
  let el = r.range(38, 58),
    power = b.sunPower,
    dens = b.fogDensity,
    clouds = r.range(0.3, 0.6),
    stars = 0,
    exposure = 1,
    env = 0.85,
    dark = 0;
  const sun = C(b.sun),
    zenith = C(b.zenith),
    horizon = C(b.horizon),
    fog = C(b.fog);
  const ground = C(b.ground[1]).multiplyScalar(0.5);
  if (mood === "day") {
    exposure = 0.88;
    dens *= 0.72;
  }
  if (mood === "golden") {
    el = r.range(15, 25);
    sun.lerp(C(0xffa652), 0.55);
    horizon.lerp(C(0xffb469), 0.4);
    zenith.lerp(C(0x3a4f7c), 0.3);
    fog.lerp(C(0xe8a266), 0.35);
    if (b.id === "tundra") {
      sun.lerp(C(0xffeeda), 0.65);
      fog.lerp(C(0xc3d0da), 0.6);
    }
    power *= 1.05;
    env = 0.95;
    exposure = 1.1;
  } else if (mood === "dusk") {
    el = r.range(7, 12);
    sun.lerp(C(0xff6a30), 0.7);
    horizon.lerp(C(0xff7440), 0.6).multiplyScalar(0.8);
    zenith.lerp(C(0x1b2146), 0.8);
    // snow would turn candy pink under a red dusk, so it goes violet instead
    fog.lerp(C(b.id === "tundra" ? 0x5d5f86 : 0x8e4f4c), 0.6).multiplyScalar(0.62);
    if (b.id === "tundra") sun.lerp(C(0xffd9bd), 0.78);
    power *= 0.85;
    exposure = 1.35;
    env = 0.8;
    dark = 0.55;
  } else if (mood === "night") {
    el = r.range(32, 52);
    sun.set(0xa9c2ff);
    zenith.lerp(C(0x050816), 0.93);
    horizon.lerp(C(0x1a2c4a), 0.9);
    fog.lerp(C(0x142137), 0.88);
    power = 1.35;
    stars = 1;
    clouds *= 0.7;
    exposure = 1.75;
    env = 0.75;
    dark = 1;
    ground.multiplyScalar(0.2);
  } else if (mood === "storm") {
    el = r.range(30, 45);
    const l = C(0x7d868c);
    sun.lerp(C(0xcfd8de), 0.7);
    zenith.lerp(C(0x3d464d), 0.75);
    horizon.lerp(l, 0.7);
    fog.lerp(l, 0.62);
    power *= 0.36;
    dens *= 1.45;
    clouds = 1;
    exposure = 1.2;
    env = 1;
    dark = 0.35;
  }
  if (b.id === "volcanic") {
    exposure *= mood === "dusk" || mood === "night" ? 1.55 : 1.25;
    env *= 1.3;
  }
  if (mood === "storm") exposure *= 1.15;
  const e = (el * Math.PI) / 180;
  const sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
  const fogSun = fog.clone().lerp(sun, mood === "night" ? 0.12 : 0.55).multiplyScalar(mood === "storm" ? 1.05 : 1.25);
  return { sunDir, sun, power, zenith, horizon, ground, fog, fogSun, fogDensity: dens, clouds, stars, exposure, env, dark };
}

export class Sky {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: G.uTime,
        uZen: { value: C(0) },
        uHor: { value: C(0) },
        uGnd: { value: C(0) },
        uFog: { value: C(0) },
        uFogSun: { value: C(0) },
        uSun: { value: C(0) },
        uDir: { value: new THREE.Vector3() },
        uCloud: { value: 0.5 },
        uStar: { value: 0 },
        uDisc: { value: 1 },
      },
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
      fragmentShader: `uniform float uTime, uCloud, uStar, uDisc; uniform vec3 uZen, uHor, uGnd, uFog, uFogSun, uSun, uDir; varying vec3 vD;
      ${NOISE}
      float cl(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += w * vnoise(p); p = p * 2.07 + 3.1; w *= .5; } return a; }
      void main(){
        vec3 d = normalize(vD); float y = d.y, s = max(dot(d, uDir), 0.);
        vec3 c = mix(uHor, uZen, pow(clamp(y, 0., 1.), .48));
        c += uSun * (pow(s, 6.) * .16 + pow(s, 48.) * .35) * (1. - .7 * uCloud * uCloud);
        if (uStar > 0. && y > 0.) {
          vec3 q = d * 210.; vec3 id = floor(q); float h = h12(id.xy + id.z * 17.3);
          float r = length(fract(q) - .5); c += uStar * step(.9965, h) * smoothstep(.36, .05, r) * vec3(.9, .95, 1.1) * smoothstep(0., .25, y) * (.6 + .4 * sin(uTime * 2. + h * 900.));
        }
        if (y > .01) {
          vec2 p = d.xz / (y + .16) * 1.5 + uTime * .0035;
          float n = cl(p), m = cl(p * 1.9 + n);
          float k = smoothstep(.62 - uCloud * .34, .98 - uCloud * .3, n * .75 + m * .32) * smoothstep(.015, .2, y);
          vec3 lit = mix(uHor * .75 + uZen * .3, uSun * .85 + uHor * .35, clamp(.35 + .8 * pow(s, 3.) + (m - .5) * .9, 0., 1.));
          c = mix(c, lit, k * .82);
        }
        float disc = smoothstep(.99935, .9997, s); c += uSun * disc * 26. * uDisc * (1. - .96 * step(.95, uCloud));
        vec3 f = mix(uFog, uFogSun, .72 * pow(s, 5.));
        c = mix(c, f, smoothstep(.17, -.01, y));
        c = mix(c, mix(f, uGnd, smoothstep(-.02, -.4, y)), step(y, 0.) * (1. - uDisc) );
        gl_FragColor = vec4(c, 1.);
      }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }
  apply(l: SkyLook) {
    const u = this.mat.uniforms;
    u.uZen.value = l.zenith;
    u.uHor.value = l.horizon;
    u.uGnd.value = l.ground;
    u.uFog.value = l.fog;
    u.uFogSun.value = l.fogSun;
    u.uSun.value = l.sun.clone().multiplyScalar(lerp(1, 1.25, l.power / 5));
    u.uDir.value = l.sunDir;
    u.uCloud.value = l.clouds;
    u.uStar.value = l.stars;
    G.uSunDir.value.copy(l.sunDir);
    G.uFogCol.value.copy(l.fog);
    G.uFogSun.value.copy(l.fogSun);
    G.uFogDen.value = l.fogDensity;
  }
  /** Prefilter the sky into a reflection/ambient probe. */
  bake(r: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
    const pm = new THREE.PMREMGenerator(r),
      s = new THREE.Scene();
    const m = new THREE.Mesh(this.mesh.geometry, this.mat);
    m.frustumCulled = false;
    s.add(m);
    this.mat.uniforms.uDisc.value = 0;
    const rt = pm.fromScene(s, 0.015, 0.1, 10);
    this.mat.uniforms.uDisc.value = 1;
    pm.dispose();
    return rt;
  }
}
