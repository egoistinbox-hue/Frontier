import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Flat-shaded procedural PBR material.
// The look is intentionally "flat material + vertex colour + vertex masks":
// every mesh is a single material, all surface variation comes from the
// per-vertex colour/mask attributes baked by the procedural generators plus a
// tiny view-dependent Fresnel sheen and macro roughness modulation computed in
// world space. No textures, no decals, no AI imagery anywhere in the pipeline.
// ---------------------------------------------------------------------------

const COMMON_VERT_PARS = /* glsl */ `
attribute vec4 aAux;
varying vec4 vAux;
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec2 vPuv;
`;

const COMMON_VERT = /* glsl */ `
vAux = aAux;
vPuv = uv;
vWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vWNormal = normalize( mat3( modelMatrix ) * objectNormal );
`;

const COMMON_FRAG_PARS = /* glsl */ `
varying vec4 vAux;
varying vec3 vWPos;
varying vec3 vWNormal;
varying vec2 vPuv;

// Cheap hash-based 3D value noise for world-space macro variation.
float fHash( vec3 p ) {
  p = fract( p * 0.1031 );
  p += dot( p, p.yzx + 33.33 );
  return fract( ( p.x + p.y ) * p.z );
}
float fNoise( vec3 p ) {
  vec3 i = floor( p );
  vec3 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  float n000 = fHash( i );
  float n100 = fHash( i + vec3( 1,0,0 ) );
  float n010 = fHash( i + vec3( 0,1,0 ) );
  float n110 = fHash( i + vec3( 1,1,0 ) );
  float n001 = fHash( i + vec3( 0,0,1 ) );
  float n101 = fHash( i + vec3( 1,0,1 ) );
  float n011 = fHash( i + vec3( 0,1,1 ) );
  float n111 = fHash( i + vec3( 1,1,1 ) );
  return mix( mix( mix( n000, n100, f.x ), mix( n010, n110, f.x ), f.y ),
              mix( mix( n001, n101, f.x ), mix( n011, n111, f.x ), f.y ), f.z );
}
float fFbm( vec3 p ) {
  return fNoise( p ) * 0.55 + fNoise( p * 2.37 + 11.3 ) * 0.3 + fNoise( p * 5.11 + 7.7 ) * 0.15;
}
`;

export function createSurfaceMaterial(opts = {}) {
  // opts.worldPanel = true → plate seams are projected in world space so the
  // seam grid stays perfectly regular on curved hull plating (no UV bunching).
  const worldPanel = !!opts.worldPanel;
  const env = {
    uWaterY: { value: opts.waterY ?? -1000 },
    uWetBand: { value: opts.wetBand ?? 0.9 },
    uWetStrength: { value: opts.wetStrength ?? 1.0 },
    uUnderwaterTint: { value: new THREE.Color(opts.underwaterTint ?? 0x4fa6b8) },
    uRustColor: { value: new THREE.Color(opts.rustColor ?? 0x7a3a17) },
    uRustLight: { value: new THREE.Color(opts.rustLight ?? 0xb46a2c) },
    uPanel: { value: opts.panel ?? 1.0 },
    uSheen: { value: opts.sheen ?? 0.22 },
    uSandDust: { value: opts.sandDust ?? 0.0 },
    uSandColor: { value: new THREE.Color(opts.sandColor ?? 0xd2a86a) },
    uBioColor: { value: new THREE.Color(opts.bioColor ?? 0x6f7d52) },
    uMacroScale: { value: opts.macroScale ?? 1.0 },
  };

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: opts.flatShading ?? true,
    roughness: opts.roughness ?? 0.86,
    metalness: opts.metalness ?? 0.0,
    envMapIntensity: opts.envMapIntensity ?? 0.75,
    side: opts.side ?? THREE.FrontSide,
  });

  mat.userData.env = env;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, env);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${COMMON_VERT}`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON_FRAG_PARS}\nuniform float uWaterY;\nuniform float uWetBand;\nuniform float uWetStrength;\nuniform vec3 uUnderwaterTint;\nuniform vec3 uRustColor;\nuniform vec3 uRustLight;\nuniform float uPanel;\nuniform float uSheen;\nuniform float uSandDust;\nuniform vec3 uSandColor;\nuniform vec3 uBioColor;\nuniform float uMacroScale;\n#ifdef FRONTIER_CAUSTICS\nuniform float uCaustic;\nuniform float uTime;\n#endif`)
      // --- world-space surface breakup evaluated right after the base colour ---
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // ---- world-space macro variation (breaks up flat vertex colour) ----
        float wN1 = fFbm( vWPos * 0.21 * uMacroScale );
        float wN2 = fFbm( vWPos * 0.9 * uMacroScale + 17.0 );
        float upness = clamp( vWNormal.y * 0.5 + 0.5, 0.0, 1.0 );
        // subtle altitude/horizontal streaks: vertical faces get wind/salt drag lines
        float streaks = fNoise( vec3( vWPos.x * 2.6, vWPos.y * 0.22, vWPos.z * 2.6 ) );

        // ---- rust & salt (mask in aAux.y) ----
        float rustMask = vAux.y * smoothstep( 0.28, 0.78, wN2 + vAux.y * 0.35 );
        vec3 rustCol = mix( uRustColor, uRustLight, wN1 );
        diffuseColor.rgb = mix( diffuseColor.rgb, rustCol, clamp( rustMask * 1.2, 0.0, 0.92 ) );

        // ---- waterline wet band & salt creep ----
        float belowWater = 1.0 - smoothstep( uWaterY - 0.15, uWaterY + 0.15, vWPos.y );
        float wetBand = 1.0 - smoothstep( uWaterY, uWaterY + uWetBand, vWPos.y );
        diffuseColor.rgb *= mix( 1.0, 0.62, wetBand * uWetStrength * 0.75 );
        // pale salt tide-line just above the wet band
        float tideLine = smoothstep( uWaterY + uWetBand * 0.55, uWaterY + uWetBand * 0.85, vWPos.y )
                       * ( 1.0 - smoothstep( uWaterY + uWetBand * 0.85, uWaterY + uWetBand * 1.05, vWPos.y ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.88, 0.84 ), tideLine * 0.35 * uWetStrength * ( 0.4 + streaks * 0.6 ) );

        // ---- sand dusting for upward faces near the ground ----
        float dust = uSandDust * upness * smoothstep( 0.35, 0.75, wN1 + upness * 0.25 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uSandColor, dust );

        // ---- bio growth under water (aAux.w) ----
        float under = belowWater * ( 0.35 + 0.65 * vAux.w );
        float bio = smoothstep( 0.35, 0.8, wN1 * 0.6 + wN2 * 0.5 + vAux.w * 0.3 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uBioColor, clamp( bio * under * ( 0.35 + 0.65 * upness ), 0.0, 0.75 ) );

        // ---- wear / edge scuff (aAux.z) ----
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.28 + vec3( 0.045 ), vAux.z * 0.55 );

        // ---- baked AO (aAux.x) ----
        diffuseColor.rgb *= mix( 0.34, 1.0, vAux.x );
        `
      )
      // --- procedural panel seams from world-space uv (no textures) ---
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // ---- procedural plate seams + roughness modulation ----
        ${worldPanel ? `
        // world-projected plate grid: seams stay regular on curved hull plating
        vec2 puv = vec2( vWPos.x + vWPos.z, vWPos.y + vWPos.z * 0.31 ) * uPanel * 0.36;
        ` : `
        vec2 puv = vPuv * uPanel * 0.42;
        `}
        vec2 pg = abs( fract( puv ) - 0.5 );
        float seamLine = smoothstep( 0.462, 0.5, max( pg.x, pg.y ) );
        // every plate gets a subtle tone shift + rivet-like corner dots
        float plateId = fract( sin( dot( floor( puv ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        diffuseColor.rgb *= 0.93 + plateId * 0.12;
        roughnessFactor = clamp( roughnessFactor + ( wN2 - 0.5 ) * 0.26 + rustMask * 0.12 - wetBand * 0.3 * uWetStrength, 0.16, 1.0 );
        diffuseColor.rgb *= 1.0 - seamLine * 0.16 * uPanel;
        diffuseColor.rgb *= 1.0 + ( wN1 - 0.5 ) * 0.22;
        `
      )
      // --- Fresnel sheen: cheap view-dependent lift that sells wet/oily metal ---
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 vDir = normalize( vViewPosition );
          float fres = pow( 1.0 - clamp( dot( normalize( vWNormal ), vDir ), 0.0, 1.0 ), 3.5 );
          outgoingLight += fres * uSheen * ( 0.35 + 0.65 * wetBand * uWetStrength ) * vec3( 0.55, 0.66, 0.74 );
        }
        #ifdef FRONTIER_CAUSTICS
        {
          // Faux caustics: two counter-phased noise fields that only bite below
          // the water line. Subtle, additive, and completely procedural.
          float cMask = 1.0 - smoothstep( uWaterY - 0.5, uWaterY + 0.2, vWPos.y );
          vec3 cp = vWPos * 0.55 + vec3( 0.0, uTime * 0.09, 0.0 );
          float c1 = fNoise( cp );
          float c2 = fNoise( cp * 1.9 - vec3( 0.0, uTime * 0.06, 11.0 ) );
          float c3 = fNoise( cp * 3.1 + vec3( 7.0, uTime * 0.045, 0.0 ) );
          float caust = smoothstep( 0.52, 0.78, c1 * 0.5 + c2 * 0.32 + c3 * 0.25 );
          float cUp = clamp( vWNormal.y * 0.6 + 0.55, 0.0, 1.0 );
          outgoingLight += caust * cMask * cUp * uCaustic * vec3( 0.55, 0.95, 0.9 );
        }
        #endif
        #include <opaque_fragment>`
      );
  };

  mat.customProgramCacheKey = () => (worldPanel ? 'frontier-surface-wp-v2' : 'frontier-surface-v2');
  return mat;
}

// Shared palette of surface looks used across the wreck scenes.
export const LOOKS = {
  ship: {
    roughness: 0.84,
    metalness: 0.22,
    sheen: 0.3,
    panel: 1.0,
  },
  dune: {
    roughness: 0.96,
    metalness: 0.0,
    sheen: 0.06,
    panel: 0.0,
    envMapIntensity: 0.45,
  },
  reef: {
    roughness: 0.9,
    metalness: 0.1,
    sheen: 0.14,
    panel: 0.0,
    envMapIntensity: 0.4,
  },
};

// Billboard/particle material factory for flat-coloured FX (spray, dust, snow, plankton)
export function createParticleMaterial(opts = {}) {
  return new THREE.PointsMaterial({
    size: opts.size ?? 0.25,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: opts.opacity ?? 0.8,
    depthWrite: false,
    blending: opts.blending ?? THREE.NormalBlending,
    map: opts.map ?? null,
    alphaTest: opts.alphaTest ?? 0.0,
    fog: opts.fog ?? true,
  });
}

// Soft procedural sprite (radial gradient) generated on a canvas — still 100%
// procedural, no external images.
export function makeSoftDiscTexture(size = 64, hardness = 0.0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, size * hardness * 0.5, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Linear vertical gradient used for sky domes (DaySky / UnderwaterSky in sky.js).
export function makeGradientTexture(stops, size = 256) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = size;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, size);
  for (const [t, col] of stops) grd.addColorStop(t, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}
