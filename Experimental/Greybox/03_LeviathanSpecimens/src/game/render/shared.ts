import * as THREE from "three";

/** Uniforms shared by reference across every material, updated once per frame. */
export const MAX_PULSE = 6;
export const G = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) },
  uFogCol: { value: new THREE.Color(0xaaaaaa) },
  uFogSun: { value: new THREE.Color(0xffddaa) },
  uFogDen: { value: 0.003 },
  uFogFall: { value: 0.035 },
  uFogBase: { value: 0 },
  uDust: { value: new THREE.Color(0xccaa88) },
  uHeight: { value: null as THREE.Texture | null },
  uDeform: { value: null as THREE.Texture | null },
  /** Inspection cutaway: focus point and radius, 0 when off. */
  uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** x, z, radius, strength */
  uPulse: { value: Array.from({ length: MAX_PULSE }, () => new THREE.Vector4(0, 0, 0, 0)) },
};
export type Uniforms = Record<string, { value: unknown }>;

export const ATMOS = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uFogCol; uniform vec3 uFogSun; uniform float uFogDen; uniform float uFogFall; uniform float uFogBase;
vec3 atmos(vec3 col, vec3 wp){
  vec3 ray = wp - cameraPosition; float d = length(ray); vec3 rd = ray / max(d, 1e-3);
  float t = uFogFall * ray.y;
  float f = abs(t) > 1e-3 ? (1. - exp(-t)) / t : 1.;
  float od = uFogDen * d * (0.42 + exp(-uFogFall * clamp(cameraPosition.y - uFogBase, -12., 200.)) * f);
  float a = 1. - exp(-od * (0.35 + 0.65 * smoothstep(8., 170., d)));
  float s = max(dot(rd, uSunDir), 0.);
  vec3 fc = mix(uFogCol, uFogSun, 0.72 * pow(s, 5.));
  return mix(col, fc, clamp(a, 0., 1.));
}
`;
/** Dissolves ground between the camera and an inspected, buried creature. Needs NOISE. */
export const CUTAWAY = /* glsl */ `
uniform vec4 uCut;
void cutaway(vec3 wp){
  if (uCut.w <= 0.) return;
  vec3 ab = uCut.xyz - cameraPosition; float t = dot(wp - cameraPosition, ab) / dot(ab, ab);
  float d = distance(wp, cameraPosition + ab * clamp(t, 0., 1.));
  if (t < 1.35 && d < uCut.w * (.3 + .7 * clamp(t, 0., 1.)) + (h12(floor(gl_FragCoord.xy * .5)) - .5) * 1.4) discard;
}
`;
export const NOISE = /* glsl */ `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
`;

export interface Patch {
  key: string;
  uniforms?: Uniforms;
  vertexPars?: string;
  /** Runs before normals are used; may assign objectNormal. */
  normal?: string;
  /** Runs after begin_vertex; may assign transformed. */
  position?: string;
  fragPars?: string;
  color?: string;
  rough?: string;
  metal?: string;
  emissive?: string;
  ao?: string;
}

/** One place that injects atmosphere, world position and custom stages into a built-in material. */
export function patch<T extends THREE.Material>(m: T, p: Patch): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, p.uniforms ?? {});
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP;\n${p.vertexPars ?? ""}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${p.normal ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${p.position ?? ""}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 wpos = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          wpos = instanceMatrix * wpos;
          #endif
          vWP = (modelMatrix * wpos).xyz;
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP;\n${ATMOS}${NOISE}${p.fragPars ?? ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${p.color ?? ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${p.rough ?? ""}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${p.metal ?? ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${p.emissive ?? ""}`)
      .replace("#include <aomap_fragment>", `#include <aomap_fragment>\n${p.ao ?? ""}`)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = atmos(gl_FragColor.rgb, vWP);");
  };
  m.customProgramCacheKey = () => p.key;
  return m;
}
/** Matching depth pass for materials that move vertices. */
export function patchDepth(p: Pick<Patch, "key" | "uniforms" | "vertexPars" | "position">) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, p.uniforms ?? {});
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${p.vertexPars ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${p.position ?? ""}`);
  };
  m.customProgramCacheKey = () => p.key + ":depth";
  return m;
}
