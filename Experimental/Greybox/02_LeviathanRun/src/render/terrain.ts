import * as T from 'three';
import { CELL, CELLS, GN, HALF, SIZE, type Level } from '../sim/level';
import { Noise, Rng, lerp, smooth } from '../sim/rng';

// Ground, water and the deformation map that lets leviathans plough, crack and crater both.

const RES = 1024;
export const BRUSH = { TRENCH: 0, CRACK: 1, CRATER: 2, FOAM: 3 } as const;

/**
 * World-space history of what has happened to the ground, painted on the GPU.
 * R trench depth · G crack · B loose soil or foam · A raised earth. Stamps combine with MAX, so
 * restamping is free of build-up, and everything settles slowly back.
 */
export class Deform {
  rt = new T.WebGLRenderTarget(RES, RES, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false });
  private n = 0;
  private cap = 420;
  private a = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4);
  private b = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4);
  private c = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4);
  private geo = new T.InstancedBufferGeometry();
  private scene = new T.Scene();
  private fadeScene = new T.Scene();
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private acc = 0;

  constructor(cracks: T.Texture) {
    this.geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, v] of [['iA', this.a], ['iB', this.b], ['iC', this.c]] as const) (v.setUsage(T.DynamicDrawUsage), this.geo.setAttribute(k, v));
    const m = new T.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      uniforms: { uCrack: { value: cracks } },
      vertexShader: /* glsl */ `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vP; varying vec4 vB; varying vec4 vC;
        void main() { vP = position.xy; vB = iB; vC = iC; float c = cos(iA.w), s = sin(iA.w); vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iA.z + iA.xy; gl_Position = vec4(q / ${HALF.toFixed(1)}, 0., 1.); }`,
      fragmentShader: /* glsl */ `uniform sampler2D uCrack; varying vec2 vP; varying vec4 vB; varying vec4 vC;
        void main() {
          float d = length(vP); if (d > 1.) discard;
          int k = int(vB.x + .5); vec4 o = vec4(0.);
          float wob = .07 * sin(atan(vP.y, vP.x) * 5. + vB.y * 9.) + .05 * sin(atan(vP.y, vP.x) * 11. - vB.y * 23.);
          if (k == 0) { float q = d + wob * .5; o = vec4(vC.r * smoothstep(.62, .12, q), 0., vC.b * smoothstep(1., .35, q), vC.a * smoothstep(.36, .66, q) * smoothstep(1., .7, q)); }
          else if (k == 1) {
            vec2 uv = (vP * .49 + .5 + vec2(mod(vB.y, 2.), floor(vB.y / 2.))) * .5;
            o.g = vC.g * texture2D(uCrack, uv).r * smoothstep(vB.z, vB.z - .16, d); o.b = vC.b * smoothstep(1., .2, d) * smoothstep(vB.z + .1, vB.z - .3, d);
          } else if (k == 2) { float q = d + wob; o = vec4(vC.r * smoothstep(.6, .2, q), 0., vC.b * smoothstep(1., .5, q), vC.a * smoothstep(.42, .6, q) * smoothstep(.98, .66, q)); }
          else o = vec4(0., 0., vC.b * smoothstep(1., .2, d), vC.a * smoothstep(.5, .75, d) * smoothstep(1., .8, d));
          gl_FragColor = o;
        }`,
    });
    const mesh = new T.Mesh(this.geo, m);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const fade = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.SrcAlphaFactor,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(.982, .992, .994, .985); }',
    }));
    fade.frustumCulled = false;
    this.fadeScene.add(fade);
  }
  stamp(kind: number, x: number, z: number, size: number, rot: number, r: number, g: number, b: number, a: number, p = 0, q = 0) {
    if (this.n >= this.cap) return;
    const i = this.n++ * 4;
    (this.a.array as Float32Array).set([x, z, size, rot], i);
    (this.b.array as Float32Array).set([kind, p, q, 0], i);
    (this.c.array as Float32Array).set([r, g, b, a], i);
  }
  flush(r: T.WebGLRenderer, dt: number) {
    const auto = r.autoClear, old = r.getRenderTarget();
    r.autoClear = false;
    r.setRenderTarget(this.rt);
    if ((this.acc += dt) > 0.25) {
      this.acc = 0;
      r.render(this.fadeScene, this.cam);
    }
    if (this.n) {
      this.geo.instanceCount = this.n;
      for (const t of [this.a, this.b, this.c]) (t.clearUpdateRanges(), t.addUpdateRange(0, this.n * 4), (t.needsUpdate = true));
      r.render(this.scene, this.cam);
      this.n = 0;
    }
    r.setRenderTarget(old);
    r.autoClear = auto;
  }
  clear(r: T.WebGLRenderer) {
    const old = r.getRenderTarget(), c = new T.Color();
    r.getClearColor(c);
    const a = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear(true, false, false);
    r.setClearColor(c, a);
    r.setRenderTarget(old);
    this.n = 0;
  }
}

export const groundUniforms = { uDeform: { value: null as T.Texture | null }, uNoise: { value: null as T.Texture | null }, uTime: { value: 0 }, uHeat: { value: null as T.Texture | null }, uHeatAmt: { value: 0 },
  uCones: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uConeB: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uConeOn: { value: 0 },
  uRings: { value: Array.from({ length: 10 }, () => new T.Vector4()) },
};

const KIND: Record<string, number> = { dunes: 0, canyon: 1, forest: 2, swamp: 2, city: 3, glacier: 4, ashlands: 5, coast: 6 };
const LIFT = 'float lift(vec4 d) { return d.a * 1.5 * (1. - d.r) - d.r * 3.4 - smoothstep(.1, .6, d.g) * .55; }';

function groundMaterial(lv: Level): T.MeshStandardMaterial {
  const g = lv.biome.ground, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: lv.biome.id === 'glacier' ? 0.62 : 0.96, metalness: 0 });
  const c = lv.city;
  const u = {
    ...groundUniforms, uKind: { value: KIND[lv.biome.id] }, uFacet: { value: lv.biome.facet }, uDeep: { value: new T.Color(g.deep) },
    uSoil: { value: new T.Color(lv.biome.id === 'city' ? 0x5d4a36 : g.cliff).lerp(new T.Color(g.b), 0.35) }, uGlow: { value: lv.biome.lava ? 1 : 0 },
    uCity: { value: c ? new T.Vector4(c.pitch, c.street, Math.cos(c.a), Math.sin(c.a)) : new T.Vector4(1, 0, 1, 0) }, uWater: { value: lv.water },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = (`uniform sampler2D uDeform; varying vec3 vW; ${LIFT}\n` + s.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>
      vW = position; vec4 df0 = texture2D(uDeform, position.xz / ${SIZE.toFixed(1)} + .5); df0.g = 0.; transformed.y += lift(df0);`);
    s.fragmentShader = (`uniform sampler2D uDeform, uNoise, uHeat; uniform vec3 uDeep, uSoil; uniform int uKind; uniform float uFacet, uGlow, uWater, uTime, uHeatAmt; uniform vec4 uCity, uCones[6], uConeB[6], uRings[10]; uniform float uConeOn; varying vec3 vW; ${LIFT}
      vec4 gDf; vec3 gBump; float gCrack; float gWet;\n` + s.fragmentShader)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      {
        vec2 q = vW.xz; float dist = length(vViewPosition), nr = 1. - smoothstep(25., 130., dist);
        gDf = texture2D(uDeform, q / ${SIZE.toFixed(1)} + .5);
        vec4 n1 = texture2D(uNoise, q * .0113), n2 = texture2D(uNoise, q * .071), n3 = texture2D(uNoise, q * .43);
        vec3 c = diffuseColor.rgb * (.8 + .24 * n1.x + .18 * n2.y + .16 * (n3.z - .5) * nr);
        gBump = vec3(n3.x - n3.y, 0., n3.z - n3.w) * .5 * nr + vec3(n2.x - n2.y, 0., n2.z - n2.w) * .3;
        gWet = 0.;
        if (uKind == 0 || uKind == 6) {
          // Wind ripples, stronger where the light rakes them.
          float w = q.x * .9 + q.y * .5 + (n2.x - .5) * 5., r = sin(w * 5.2);
          float k = nr * (uKind == 0 ? 1. : smoothstep(5., 1., vW.y)) * smoothstep(.2, .7, n1.y + .2);
          c *= 1. + .07 * r * k; gBump += vec3(.9, 0., .5) * cos(w * 5.2) * .42 * k;
        } else if (uKind == 1) {
          float band = sin(vW.y * 2.1 + (n2.x - .5) * 2.4) * .5 + .5, steep = smoothstep(1.5, 5., vW.y);
          c = mix(c, c * mix(vec3(.62, .52, .48), vec3(1.22, 1.14, 1.05), smoothstep(.25, .75, band)), steep * .75);
        } else if (uKind == 2) {
          c = mix(c, c * vec3(.62, .7, .5), smoothstep(.5, .85, n2.w) * .6);
          gBump += vec3(n3.w - .5, 0., n3.x - .5) * .8 * nr;
        } else if (uKind == 3) {
          vec2 e = vec2(q.x * uCity.z + q.y * uCity.w, -q.x * uCity.w + q.y * uCity.z), l = abs(e - floor(e / uCity.x + .5) * uCity.x);
          float hs = uCity.y * .5, rx = step(l.x, hs), rz = step(l.y, hs), road = max(rx, rz), walk = (1. - road) * step(min(l.x, l.y), hs + 2.4), both = rx * rz;
          vec3 asph = vec3(.062, .061, .063) * (.75 + .6 * n2.y + .3 * n1.z);
          c = mix(c, asph, road); c = mix(c, vec3(.27, .26, .245) * (.75 + .5 * n2.x) * (.86 + .14 * step(.05, fract(e.x * .5)) * step(.05, fract(e.y * .5))), walk);
          float curb = (1. - road) * step(min(l.x, l.y), hs + .28); c = mix(c, vec3(.42, .4, .37), curb * .7);
          float line = rx * (1. - rz) * step(l.x, .12) * step(.5, fract(e.y * .14)) + rz * (1. - rx) * step(l.y, .12) * step(.5, fract(e.x * .14));
          float zeb = rx * (1. - rz) * step(l.y, hs + 3.6) * step(.45, fract(e.x * .72)) + rz * (1. - rx) * step(l.x, hs + 3.6) * step(.45, fract(e.y * .72));
          c = mix(c, vec3(.5, .47, .4), clamp(line + zeb * .75, 0., 1.) * smoothstep(.25, .6, n2.z + .2) * .8 * (1. - both));
          gWet = road * smoothstep(.62, .7, n1.w) * .9;
          gBump *= 1. - road * .8;
        } else if (uKind == 4) {
          float ice = smoothstep(-1.9, -2.4, vW.y), v = abs(n1.z - .5) + .35 * abs(n2.x - .5);
          c = mix(c, vec3(.2, .42, .54) * (.8 + .5 * n2.y) + vec3(.55, .7, .78) * smoothstep(.035, .0, v), ice * .85); gWet = ice * .85; gBump *= 1. - .8 * ice;
          c += vec3(.5) * step(.985, fract(sin(dot(floor(q * 9.), vec2(12.9, 78.2))) * 43758.5)) * nr * (1. - ice);
        } else if (uKind == 5) {
          float hot = smoothstep(uWater + 2.6, uWater, vW.y), vein = smoothstep(.05, .0, abs(n2.x - .5) + .4 * abs(n1.y - .5) - .015);
          totalEmissiveRadiance += vec3(1., .24, .04) * vein * hot * (1.3 + .6 * sin(uTime * 1.3 + n1.x * 9.));
          c *= 1. - .35 * hot;
        }
        if (uWater > -100. && uGlow < .5) { float sh = smoothstep(uWater + .9, uWater + .1, vW.y); c *= 1. - .42 * sh; gWet = max(gWet, sh * .55); }
        float brk = smoothstep(.12, .75, gDf.b + (n2.y - .5) * .3);
        c = mix(c, uSoil * (.65 + .6 * n3.y), brk * .72);
        c = mix(c, c * .35, smoothstep(.1, .9, gDf.r));
        gCrack = smoothstep(.14, .5, gDf.g);
        c = mix(c, uDeep, gCrack);
        totalEmissiveRadiance += vec3(1., .2, .03) * uGlow * smoothstep(.45, .95, gDf.g) * 2.4;
        if (uHeatAmt > 0.) {
          float h = texture2D(uHeat, q / ${SIZE.toFixed(1)} + .5).r, k = smoothstep(.0, .5, h) * uHeatAmt, gr = step(.93, max(fract(q.x / 20.), fract(q.y / 20.)));
          c = mix(c, vec3(.95, .22, .06), k * (.32 + .3 * gr)); totalEmissiveRadiance += vec3(.9, .16, .03) * k * (.1 + .25 * gr);
        }
        if (uConeOn > .5) {
          // Vision sectors, exactly as wide and as long as the simulated sense.
          for (int i = 0; i < 6; i++) if (uCones[i].w > 0.) {
            vec2 e = q - uCones[i].xy; float d = length(e), an = abs(mod(atan(e.x, e.y) - uCones[i].z + 9.42478, 6.28319) - 3.14159), hf = uConeB[i].x;
            float in1 = step(d, uCones[i].w) * step(an, hf), rim = in1 * max(smoothstep(uCones[i].w - 1.4, uCones[i].w, d), smoothstep(hf - .9 / max(d, 1.), hf, an));
            vec3 hue = mix(vec3(1., .72, .25), vec3(1., .16, .07), uConeB[i].y);
            float hatch = step(.82, fract((d - uTime * 14.) / 9.));
            totalEmissiveRadiance += hue * (in1 * (.05 + .06 * hatch) * (1. - .5 * d / uCones[i].w) + rim * .5) * uConeB[i].z;
          }
          for (int i = 0; i < 10; i++) if (uRings[i].z > 0.) { float d = length(q - uRings[i].xy); totalEmissiveRadiance += vec3(.35, .7, 1.) * smoothstep(.55, .0, abs(d - uRings[i].z)) * .5 * uRings[i].w * step(.5, fract(atan(q.y - uRings[i].y, q.x - uRings[i].x) * 9.)); }
        }
        diffuseColor.rgb = c;
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, gWet);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      {
        vec3 fn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        if (dot(fn, normal) < 0.) fn = -fn;
        normal = normalize(mix(normal, fn, uFacet));
        vec2 uv = vW.xz / ${SIZE.toFixed(1)} + .5; float e = ${(SIZE / RES).toFixed(5)}, h0 = lift(gDf);
        vec3 gd = vec3(lift(texture2D(uDeform, uv + vec2(${(1 / RES).toFixed(7)}, 0.))) - h0, 0., lift(texture2D(uDeform, uv + vec2(0., ${(1 / RES).toFixed(7)}))) - h0) / e;
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        wn = normalize(wn - gd * .85 - gBump * .3 * (1. - gWet));
        normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
      }`);
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}

function waterMaterial(lv: Level, heights: T.Texture): T.MeshStandardMaterial {
  const lava = !!lv.biome.lava, m = new T.MeshStandardMaterial({ color: lava ? 0x120805 : lv.biome.waterCol, roughness: lava ? 0.7 : 0.07, metalness: 0, transparent: !lava, envMapIntensity: 1.1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, groundUniforms, { uH: { value: heights }, uLvl: { value: lv.water }, uLava: { value: lava ? 1 : 0 }, uMurk: { value: lv.biome.id === 'swamp' ? 1 : 0 } });
    s.vertexShader = (`uniform sampler2D uDeform; varying vec3 vW;\n` + s.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>
      vW = position; vec4 dw = texture2D(uDeform, position.xz / ${SIZE.toFixed(1)} + .5); if (max(abs(position.x), abs(position.z)) < ${HALF.toFixed(1)}) transformed.y += dw.a * .9;`);
    s.fragmentShader = (`uniform sampler2D uDeform, uNoise, uH; uniform float uTime, uLvl, uLava, uMurk; varying vec3 vW; vec3 wBump; float wFoam;\n` + s.fragmentShader)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      {
        vec2 q = vW.xz; bool inb = max(abs(q.x), abs(q.y)) < ${HALF.toFixed(1)};
        vec4 df = inb ? texture2D(uDeform, q / ${SIZE.toFixed(1)} + .5) : vec4(0.);
        vec4 a = texture2D(uNoise, q * .021 + uTime * vec2(.006, .004)), b = texture2D(uNoise, q * .063 - uTime * vec2(.009, .012)), f = texture2D(uNoise, q * .19 + uTime * .01);
        float dep = inb ? uLvl - texture2D(uH, q / ${SIZE.toFixed(1)} + .5).r : 14.;
        wBump = vec3(a.x - a.y + .7 * (b.x - b.y), 0., a.z - a.w + .7 * (b.z - b.w)) * (uMurk > .5 ? .22 : .5) * (1. - .78 * smoothstep(40., 260., length(vViewPosition)));
        if (uLava > .5) {
          float v = abs(a.x - .5) * 1.5 + abs(b.y - .5) * .9, h = smoothstep(.3, .0, v) + df.b * .8;
          diffuseColor.rgb = mix(vec3(.02, .012, .01), vec3(.12, .02, .0), h);
          totalEmissiveRadiance += mix(vec3(.55, .045, .004), vec3(2., .52, .07), smoothstep(.45, 1.1, h)) * smoothstep(.06, .6, h); wFoam = 0.;
        } else {
          float shore = smoothstep(.55, .05, dep + (f.x - .5) * .5) * step(.02, dep);
          wFoam = clamp(shore * (uMurk > .5 ? .25 : .8) + smoothstep(.18, .7, df.b + (f.y - .5) * .5), 0., 1.);
          vec3 c = mix(diffuseColor.rgb * 2.1 + vec3(.02, .05, .04), diffuseColor.rgb * .55, smoothstep(.0, 6., dep));
          diffuseColor.rgb = mix(c, vec3(.78, .82, .8), wFoam * .85);
          diffuseColor.a = max(wFoam, smoothstep(-.05, uMurk > .5 ? 1.1 : 2.6, dep) * .5 + .42) * smoothstep(-.02, .12, dep);
        }
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .85, wFoam);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 wn = normalize(vec3(0., 1., 0.) - wBump * .42); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }');
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}

export class Terrain {
  group = new T.Group();
  material: T.MeshStandardMaterial;
  private own: { dispose(): void }[] = [];

  constructor(public lv: Level) {
    this.material = groundMaterial(lv);
    this.own.push(this.material);
  }
  /** Resumable build: yields between chunks so it can be spread over many frames. */
  *build(): Generator<void> {
    const { lv } = this, { biome } = lv, g = biome.ground, rng = new Rng('paint' + lv.name + lv.idx), nz = new Noise(rng);
    const col = (h: number) => new T.Color(h), A = col(g.a), B = col(g.b), C = col(g.c), K = col(g.cliff), mud = col(0x4a3d29), lakeIce = col(0x9cc3d6), t = new T.Color();
    const CH = 8, Q = (CELLS * 2) / CH, V = Q + 1, st = CELL / 2, ix: number[] = [];
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
      const a = j * V + i;
      ix.push(a, a + V, a + 1, a + 1, a + V, a + V + 1);
    }
    const index = new T.Uint16BufferAttribute(ix, 1);
    for (let cz = 0; cz < CH; cz++) for (let cx = 0; cx < CH; cx++) {
      const p = new Float32Array(V * V * 3), n = new Float32Array(V * V * 3), c = new Float32Array(V * V * 3);
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
        const k = j * V + i, x = (cx * Q + i) * st - HALF, z = (cz * Q + j) * st - HALF, h = lv.height(x, z), e = CELL;
        const sx = (lv.height(x + e, z) - lv.height(x - e, z)) / (2 * e), sz = (lv.height(x, z + e) - lv.height(x, z - e)) / (2 * e), l = 1 / Math.hypot(sx, sz, 1), slope = Math.hypot(sx, sz);
        p.set([x, h, z], k * 3);
        n.set([-sx * l, l, -sz * l], k * 3);
        const m1 = nz.fbm(x * 0.018, z * 0.018, 3), m2 = nz.n2(x * 0.07, z * 0.07), over = h - lv.water;
        t.copy(A).lerp(B, smooth(-0.25, 0.35, m1)).lerp(C, smooth(0.15, 0.6, m2) * 0.55);
        if (biome.id === 'coast') t.lerp(B, smooth(2.6, 4.4, h + m2)).lerp(A, h < 2.6 ? 0.6 : 0);
        if (biome.id === 'forest' || biome.id === 'swamp') t.lerp(mud, smooth(1.9, 0.2, over + m2 * 0.7) * 0.8);
        if (biome.id === 'glacier') t.lerp(lakeIce, smooth(-1.6, -2.4, h) * 0.8);
        if (biome.id === 'dunes') t.lerp(C, smooth(5, 13, h) * 0.45);
        t.lerp(K, smooth(biome.id === 'dunes' ? 0.8 : 0.5, biome.id === 'dunes' ? 1.2 : 0.95, slope + m2 * 0.12) * 0.9);
        c.set([t.r, t.g, t.b], k * 3);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(p, 3));
      geo.setAttribute('normal', new T.BufferAttribute(n, 3));
      geo.setAttribute('color', new T.BufferAttribute(c, 3));
      geo.setIndex(index);
      geo.computeBoundingSphere();
      geo.boundingSphere!.radius += 6;
      const mesh = new T.Mesh(geo, this.material);
      mesh.receiveShadow = true;
      mesh.castShadow = biome.id === 'canyon' || biome.id === 'dunes' || biome.id === 'glacier';
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.own.push(geo);
      yield;
    }
    if (lv.water > -100) {
      const hf = new Uint16Array(GN * GN);
      for (let i = 0; i < hf.length; i++) hf[i] = T.DataUtils.toHalfFloat(lv.h[i]);
      const ht = new T.DataTexture(hf, GN, GN, T.RedFormat, T.HalfFloatType);
      ht.magFilter = ht.minFilter = T.LinearFilter;
      ht.needsUpdate = true;
      const plane = new T.PlaneGeometry(SIZE, SIZE, 150, 150).rotateX(-Math.PI / 2).translate(0, lv.water, 0), mat = waterMaterial(lv, ht), w = new T.Mesh(plane, mat);
      w.receiveShadow = true;
      w.renderOrder = 2;
      this.group.add(w);
      if (biome.id === 'coast') {
        const far = new T.Mesh(new T.RingGeometry(HALF, 1400, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2).translate(0, lv.water - 0.05, 0), mat);
        far.geometry.scale(Math.SQRT2, 1, Math.SQRT2);
        this.group.add(far);
        this.own.push(far.geometry);
      }
      this.own.push(plane, mat, ht);
    }
    this.horizon(rng, nz);
  }

  /** Low silhouettes beyond the playable rim, so the world does not end at a wall. */
  private horizon(rng: Rng, nz: Noise) {
    const { biome } = this.lv, P: number[] = [], I: number[] = [], C: number[] = [], N = 96, R = [208, 236, 290, 380, 520, 760, 1100], cliff = new T.Color(biome.ground.cliff).lerp(new T.Color(biome.ground.b), 0.4);
    if (biome.id === 'coast') return;
    const H = biome.id === 'canyon' ? 58 : biome.id === 'glacier' ? 95 : biome.id === 'ashlands' ? 85 : biome.id === 'dunes' ? 34 : biome.id === 'city' ? 16 : 40;
    R.forEach((r, j) => {
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), q = r * lerp(sq, 1, smooth(230, 420, r)), x = Math.cos(a) * q, z = Math.sin(a) * q;
        const n = nz.fbm(x * 0.0035 + 9, z * 0.0035, 3), k = smooth(200, 520, r);
        P.push(x, j === 0 ? -14 : H * (0.25 + 0.75 * k) * (0.55 + 0.9 * n) + 4 + rng.range(-1, 1) * 5 * k, z);
        C.push(cliff.r, cliff.g, cliff.b);
      }
    });
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < N; i++) {
      const a = j * N + i, b = j * N + ((i + 1) % N);
      I.push(a, b, a + N, b, b + N, a + N);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: T.DoubleSide });
    this.group.add(new T.Mesh(g, m));
    this.own.push(g, m);
    if (biome.id === 'city') {
      const b = new T.BoxGeometry().translate(0, 0.5, 0), bm = new T.MeshStandardMaterial({ color: 0x55504c, roughness: 1 }), im = new T.InstancedMesh(b, bm, 260), o = new T.Object3D();
      for (let i = 0; i < 260; i++) {
        const a = rng.f() * 6.283, r = rng.range(265, 620);
        o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        o.rotation.y = this.lv.city!.a * -1;
        o.scale.set(rng.range(12, 30), rng.range(14, 40) + 60 * rng.f() ** 4, rng.range(12, 30));
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      }
      this.group.add(im);
      this.own.push(b, bm, im);
    }
  }
  dispose() {
    for (const o of this.own) o.dispose();
  }
}
