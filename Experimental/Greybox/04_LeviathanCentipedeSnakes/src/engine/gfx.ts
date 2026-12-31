/** Shared uniforms, atmosphere, procedural textures and the material patching helper. */
import * as T from "three";
import { MAX_DEFORM, WORLD } from "./world";
import { clamp, Noise, Rng } from "./core";

export const PINGS = 6;

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new T.Vector3(0.4, 0.4, -0.8).normalize() },
  uSunCol: { value: new T.Color(1, 0.8, 0.6) },
  uDetail: { value: null as T.Texture | null },
  uDisturb: { value: null as T.Texture | null },
  uField: { value: null as T.Texture | null },
  uDeform: { value: new Float32Array(MAX_DEFORM * 4) },
  uPings: { value: Array.from({ length: PINGS }, () => new T.Vector4(0, 0, 0, 0)) },
  uPingC: { value: Array.from({ length: PINGS }, () => new T.Color(1, 1, 1)) },
};

// Height fog with sun in-scattering replaces the stock fog for every material in the scene.
T.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogV;
#endif`;
T.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogV = mvPosition.xyz;
#endif`;
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogV;
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
uniform vec3 uSunDir; uniform vec3 uSunCol;
vec4 airlight(){
  float d = length(vFogV); vec3 dir = normalize((vec4(vFogV,0.)*viewMatrix).xyz);
  float k=.011, y0=max(cameraPosition.y,0.)*k, dy=dir.y*d*k;
  float I = exp(-y0)*(abs(dy)>.001 ? (1.-exp(-dy))/dy : 1.);
  #ifdef FOG_EXP2
  float a = 1.-exp(-fogDensity*d*I);
  #else
  float a = 0.;
  #endif
  float s = max(dot(dir,uSunDir),0.);
  return vec4(mix(fogColor,uSunCol,.5*pow(s,6.)+.12*pow(s,2.)),clamp(a,0.,1.));
}
#endif`;
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
vec4 air = airlight(); gl_FragColor.rgb = mix(gl_FragColor.rgb, air.rgb, air.a);
#endif`;

export interface Patch {
  key: string;
  uniforms?: Record<string, { value: unknown }>;
  vPars?: string;
  vNormal?: string;
  vBegin?: string;
  vEnd?: string;
  fPars?: string;
  fColor?: string;
  fNormal?: string;
  fRough?: string;
  fEmissive?: string;
  replace?: [string, string][];
}

export function patch<M extends T.Material>(mat: M, o: Patch): M {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms);
    let v = s.vertexShader,
      f = s.fragmentShader;
    if (o.vPars) v = v.replace("#include <common>", "#include <common>\n" + o.vPars);
    if (o.vNormal) v = v.replace("#include <beginnormal_vertex>", o.vNormal);
    if (o.vBegin) v = v.replace("#include <begin_vertex>", o.vBegin);
    if (o.vEnd) v = v.replace("#include <fog_vertex>", "#include <fog_vertex>\n" + o.vEnd);
    if (o.fPars) f = f.replace("#include <common>", "#include <common>\n" + o.fPars);
    if (o.fColor) f = f.replace("#include <color_fragment>", "#include <color_fragment>\n" + o.fColor);
    if (o.fRough) f = f.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + o.fRough);
    if (o.fNormal) f = f.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + o.fNormal);
    if (o.fEmissive) f = f.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + o.fEmissive);
    for (const [a, b] of o.replace ?? []) f = f.replace(a, b);
    s.vertexShader = v;
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

/** Tileable noise: rg = surface normal, b = fine height, a = broad fbm. */
export function detailTexture(): T.DataTexture {
  const n = 512,
    noise = new Noise(new Rng(90210)),
    h = new Float32Array(n * n),
    data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) h[j * n + i] = noise.fbm((i / n) * 16, (j / n) * 16, 5, 16);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        dx = h[j * n + ((i + 1) % n)] - h[j * n + ((i - 1 + n) % n)],
        dy = h[((j + 1) % n) * n + i] - h[((j - 1 + n) % n) * n + i];
      data[k * 4] = clamp(128 - dx * 900, 0, 255);
      data[k * 4 + 1] = clamp(128 - dy * 900, 0, 255);
      data[k * 4 + 2] = clamp(128 + h[k] * 210, 0, 255);
      data[k * 4 + 3] = clamp(128 + noise.fbm((i / n) * 4, (j / n) * 4, 4, 4) * 215, 0, 255);
    }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Four scale variants: growth rings, keel striations, pores and hairline cracks. Alpha is cavity. */
export function scaleTexture(): T.DataTexture {
  const n = 512,
    c = n / 2,
    noise = new Noise(new Rng(7741)),
    h = new Float32Array(n * n),
    data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const q = (i < c ? 0 : 1) + (j < c ? 0 : 2),
        a = ((i % c) / c) * 2 - 1,
        t = (j % c) / c,
        warp = 0.09 * noise.at(a * 3 + q * 9, t * 5 + q * 4);
      const ring = Math.sqrt(a * a * 0.75 + t * t) + warp;
      let v = 0.5;
      v += 0.17 * Math.sin(ring * (44 + q * 7)) * (0.35 + 0.65 * t);
      v += 0.13 * Math.sin((a + warp * 0.6) * (46 + q * 5) + Math.sin(t * 7)) * (1 - t * 0.45);
      v += 0.24 * noise.fbm(a * 11 + q * 20, t * 13, 3);
      const crack = Math.abs(noise.at(a * 2.7 + q * 13, t * 3.4 + q));
      v -= 0.32 * (1 - clamp(crack / 0.035, 0, 1));
      const pit = noise.at(a * 26 + q * 31, t * 26);
      if (pit > 0.42) v -= (pit - 0.42) * 1.3;
      h[j * n + i] = v;
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        dx = h[j * n + Math.min(n - 1, i + 1)] - h[j * n + Math.max(0, i - 1)],
        dy = h[Math.min(n - 1, j + 1) * n + i] - h[Math.max(0, j - 1) * n + i];
      const nx = -dx * 3.1,
        ny = -dy * 3.1,
        l = Math.sqrt(nx * nx + ny * ny + 1);
      data[k * 4] = 127.5 + (127.5 * nx) / l;
      data[k * 4 + 1] = 127.5 + (127.5 * ny) / l;
      data[k * 4 + 2] = 127.5 + 127.5 / l;
      data[k * 4 + 3] = clamp(h[k] * 255, 0, 255);
    }
  const t = new T.DataTexture(data, n, n);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Ground / rock surfaces outside the terrain: world-space grain and strata so instances never look flat. */
export function rockMaterial(key: string, rough = 0.92, extra?: Partial<Patch>, params: T.MeshStandardMaterialParameters = {}) {
  return patch(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: rough, metalness: 0, ...params }), {
    key: "rock-" + key,
    vPars: "varying vec3 vWp;",
    vEnd: `vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
vWp=(modelMatrix*wq).xyz;`,
    fPars: "varying vec3 vWp; uniform sampler2D uDetail;",
    fColor: `vec3 fn=normalize(cross(dFdx(vWp),dFdy(vWp)));
vec2 rp = abs(fn.y)>.6 ? vWp.xz : (abs(fn.x)>abs(fn.z)? vWp.zy : vWp.xy);
vec4 rk=texture2D(uDetail,rp*.13), rh=texture2D(uDetail,rp*.57+.37); rk=mix(rk,rh,.42);
vec4 rl=texture2D(uDetail,vec2((vWp.x+vWp.z)*.006,vWp.y*.085));
diffuseColor.rgb*=(.62+.7*rk.b)*(.74+.5*rl.b);`,
    fNormal: `{vec2 e=(rk.rg-.5)*.9; vec3 up=abs(fn.y)>.6?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 t1=normalize(cross(up,fn)),t2=cross(fn,t1);
normal=normalize(normal+(viewMatrix*vec4(t1*e.x+t2*e.y,0.)).xyz);}`,
    ...extra,
  });
}

export function makeSky(top: T.Color, horizon: T.Color, sunCol: T.Color, cloud: number) {
  const uniforms = {
    ...U,
    uTop: { value: top },
    uHor: { value: horizon },
    uGlow: { value: sunCol },
    uCloud: { value: cloud },
    uLinear: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    fog: false,
    uniforms,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uTop,uHor,uGlow,uSunDir; uniform float uCloud,uLinear,uTime; uniform sampler2D uDetail;
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float s=max(dot(d,uSunDir),0.);
 vec3 c=mix(uHor,uTop,1.-exp(-y*3.1)); c=mix(c,uGlow,(.5*pow(s,6.)+.12*pow(s,2.))*exp(-y*1.2));
 vec2 q=d.xz/(y+.16); vec4 a=texture2D(uDetail,q*.021+uTime*.00035), b=texture2D(uDetail,q*.075-uTime*.0006), e=texture2D(uDetail,q*.23+3.);
 float m=a.a*.62+b.b*.28+e.b*.12; float cov=smoothstep(.62-uCloud*.3,.86-uCloud*.22,m)*smoothstep(.0,.16,y);
 vec2 g=normalize(uSunDir.xz+1e-4)*.35; float lit=clamp(.55+(m-(texture2D(uDetail,(q+g)*.021+uTime*.00035).a*.62+b.b*.28+e.b*.12))*3.4,0.,1.);
 vec3 cc=mix(mix(uTop,uHor,.45)*.62,mix(uHor,uGlow,.55)*1.06,lit); c=mix(c,cc,cov*.82);
 float disc=smoothstep(.99965,.99982,s)*(1.-cov); c+=uGlow*(disc*.9+pow(s,420.)*.3*(1.-cov*.8)+pow(s,60.)*.14*(1.-cov*.7));
 if(uLinear>.5){ c=pow(max(c,0.),vec3(2.2)); c+=pow(uGlow,vec3(2.2))*pow(s,60.)*7.; if(d.y<0.) c=pow(uHor,vec3(2.2))*.42; gl_FragColor=vec4(c,1.); }
 else gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.,1.); }`,
  });
  const mesh = new T.Mesh(new T.IcosahedronGeometry(10, 4), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export const FIELD_UV = `(p/${WORLD.toFixed(1)}+.5)`;
