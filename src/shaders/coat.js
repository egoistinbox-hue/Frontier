// Procedural coat: spotted-hyena markings, fur break-up and subtle wetness.
// Injected into a MeshStandardMaterial so we keep three's PBR lighting.

export const coatFunctions = /* glsl */ `
uniform float uSpots;
uniform float uFur;
uniform vec3 uSkinTop;
uniform vec3 uSkinBelly;
uniform vec3 uManeColor;
varying vec3 vWorldPos;
varying vec3 vObjPos;

// ---- hashing / noise -------------------------------------------------------
float hash31(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i + vec3(0.0,0.0,0.0)), hash31(i + vec3(1.0,0.0,0.0)), f.x),
                 mix(hash31(i + vec3(0.0,1.0,0.0)), hash31(i + vec3(1.0,1.0,0.0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0.0,0.0,1.0)), hash31(i + vec3(1.0,0.0,1.0)), f.x),
                 mix(hash31(i + vec3(0.0,1.0,1.0)), hash31(i + vec3(1.0,1.0,1.0)), f.x), f.y), f.z);
}
float fbm3(vec3 p) {
  return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03) + 0.125 * vnoise(p * 4.07) + 0.0625 * vnoise(p * 8.11);
}
// cellular distance field: the basis of the irregular blotches
float spots(vec3 p, float scale) {
  vec3 q = p * scale;
  vec3 i = floor(q);
  vec3 f = fract(q);
  float best = 8.0;
  for (int z = -1; z <= 1; z++)
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = vec3(hash31(i + g), hash31(i + g + 17.1), hash31(i + g + 41.7));
    vec3 r = g + o - f;
    float d = dot(r, r);
    if (d < best) best = d;
  }
  return sqrt(best);
}
`;

// Patch a MeshStandardMaterial with procedural skin/cote colouring.
export function applyCoat(material, uniforms) {
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vObjPos;
        varying vec3 vNormalW;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vObjPos = position;
        vNormalW = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${coatFunctions}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 p = vObjPos;
          float height = clamp((vWorldPos.y - 0.02) / 0.85, 0.0, 1.0);

          // --- base cote: sandy grey above, paler underside, dark points ----
          vec3 col = mix(uSkinBelly, uSkinTop, smoothstep(0.02, 0.55, height));
          // neck & shoulders slightly warmer, rump greyer
          col *= mix(vec3(1.06, 1.0, 0.92), vec3(0.94, 0.96, 1.0), smoothstep(0.1, 0.6, p.x));

          // --- dorsal mane: darker, coarser fur along the spine/neck ------
          float mane = smoothstep(0.02, 0.09, p.y - 0.72) * smoothstep(0.55, 0.95, 1.0 - abs(p.x - 0.05) * 1.4);
          float spine = smoothstep(0.10, 0.0, abs(p.z)) * smoothstep(0.60, 0.78, p.y);
          mane = max(mane, spine);
          col = mix(col, uManeColor, clamp(mane, 0.0, 1.0) * 0.85);

          // --- spots: round-ish blotches on the barrel, fading on the legs --
          float sAmt = uSpots;
          // spot size shrinks toward the legs and head
          float legFade = smoothstep(0.30, 0.06, vWorldPos.y);
          // warp the domain so the markings wander like fur, then find cells
          vec3 warp = vec3(fbm3(p * 7.0) - 0.5, fbm3(p * 7.0 + 11.0) - 0.5, fbm3(p * 7.0 + 21.0) - 0.5) * 0.055;
          vec3 q = p + warp;
          float spotField = spots(vec3(q.x, q.y * 1.42, q.z), 13.0);
          float blotch = smoothstep(0.30, 0.20, spotField);
          // break up the edges with noise so they look like real rosettes
          blotch *= smoothstep(0.35, 0.75, fbm3(p * 26.0));
          float spotMask = blotch * sAmt * (1.0 - legFade * 0.45);
          // face has no spots, just darker around the muzzle and eyes
          float headFade = smoothstep(0.70, 0.80, p.x);
          spotMask *= 1.0 - headFade;
          vec3 spotCol = vec3(0.10, 0.085, 0.080);
          col = mix(col, spotCol, clamp(spotMask, 0.0, 0.9));

          // --- dark lower legs, muzzle and ear tips -----------------------
          float legs = smoothstep(0.34, 0.14, vWorldPos.y);
          col = mix(col, vec3(0.16, 0.125, 0.105), legs * 0.75);

          float muzzle = smoothstep(0.74, 0.80, p.x) * (1.0 - smoothstep(0.50, 0.62, p.y));
          col = mix(col, vec3(0.28, 0.23, 0.20), muzzle * 0.7);

          // --- fur: fine directional strands ------------------------------
          vec3 flow = normalize(vec3(0.15, 0.6, 0.0) + 0.35 * vec3(fbm3(p * 9.0), 0.0, fbm3(p * 9.0 + 5.0)));
          float strand = fbm3(p * 90.0 + flow * 6.0);
          col *= 0.86 + 0.28 * strand;
          // sparse guard hairs catch the light
          col += vec3(0.10, 0.085, 0.07) * smoothstep(0.72, 0.95, fbm3(p * 60.0 + 3.0));

          diffuseColor.rgb = col;
        }`
      )
      // perturb the shading normal to fake fur
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 p = vObjPos;
          float e = 0.004;
          float n1 = fbm3(p * 120.0);
          float n2 = fbm3(p * 120.0 + vec3(e, 0.0, 0.0));
          float n3 = fbm3(p * 120.0 + vec3(0.0, e, 0.0));
          vec3 pert = vec3(n2 - n1, n3 - n1, 0.0) * uFur * 26.0;
          normal = normalize(normal + normalize((viewMatrix * vec4(pert, 0.0)).xyz));
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}

// Read the baked per-vertex ambient occlusion and multiply it into the
// indirect (environment + bounce) lighting term.  Multilayer materials compose
// their onBeforeCompile callbacks, hence the wrap.
export function applyVertexAO(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAO;')
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(0.45, 1.0, vAO);
        reflectedLight.indirectSpecular *= mix(0.55, 1.0, vAO);`
      );
  };
  material.needsUpdate = true;
  return material;
}
