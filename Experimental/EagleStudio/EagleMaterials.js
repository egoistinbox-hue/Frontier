import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function makeCanyonRockTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a85a3a';
  ctx.fillRect(0, 0, 512, 512);
  const bands = ['#8f4328', '#c26e44', '#7a3520', '#d18254', '#9a4c2f', '#6b2f1d', '#b8633b'];
  let y = 0;
  for (let i = 0; i < 34; i++) {
    const h = 8 + ((i * 19) % 24);
    ctx.fillStyle = bands[i % bands.length];
    ctx.fillRect(0, y, 512, h);
    ctx.fillStyle = 'rgba(20,8,4,0.14)';
    ctx.fillRect(0, y + h - 2, 512, 2);
    y += h;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean stylized FLAT-COLOR palettes for the Eagle Bot & its 2,400+ instanced animated plumage feathers.
 * Zero noisy procedural stripes — pure crisp flat raptor colors with subtle natural feather depth!
 */
export const PLUMAGE_THEMES = {
  golden: {
    name: 'Golden Mountain Eagle (Flat)',
    bodyBase: 0x6b4226,
    headFlat: 0x8f6239,
    beakGold: 0xf2b729,
    metalDark: 0x2e2926,
    wingSpar: 0x4f311c,
    legGold: 0xe6a127,
    talonObsidian: 0x16161b,
    eyeGlow: 0x35e86e,
    // Flat feather coat colors: [bodyPlume, headCrest, covert, secondary, primary, tail]
    featherBody:      0x6b4226,
    featherHead:      0xa67642,
    featherCovert:    0x7c4e2c,
    featherSecondary: 0x4d2e1a,
    featherPrimary:   0x281910,
    featherTail:      0xeae0cc,
  },
  bald: {
    name: 'Bald Eagle Prime (Flat)',
    bodyBase: 0x362216,
    headFlat: 0xf4f2eb,
    beakGold: 0xffc224,
    metalDark: 0x23252b,
    wingSpar: 0x2e1e15,
    legGold: 0xf2a922,
    talonObsidian: 0x121318,
    eyeGlow: 0xffdf3d,
    featherBody:      0x382317,
    featherHead:      0xf6f4ee,
    featherCovert:    0x452c1d,
    featherSecondary: 0x2c1b12,
    featherPrimary:   0x1c120d,
    featherTail:      0xf6f4ee,
  },
  shadow: {
    name: 'Obsidian Cliff Hawk (Flat)',
    bodyBase: 0x2c323c,
    headFlat: 0x5c6676,
    beakGold: 0xf0932b,
    metalDark: 0x171a20,
    wingSpar: 0x363d49,
    legGold: 0xd98026,
    talonObsidian: 0x0d0e12,
    eyeGlow: 0xff473a,
    featherBody:      0x2f3540,
    featherHead:      0x6c778a,
    featherCovert:    0x3e4654,
    featherSecondary: 0x252a33,
    featherPrimary:   0x15181e,
    featherTail:      0xb86e39,
  },
};

/**
 * Builds a clean FLAT-COLOR MeshStandardMaterial enhanced with GPU vertex-level
 * wind ripple, airspeed flutter, dive compression & wingbeat flex so 2,400+ individual
 * instanced feathers animate smoothly in the air at 60 FPS!
 */
export function createAnimatedFeatherMaterial(sharedUniforms, baseHex = 0xffffff) {
  const mat = new THREE.MeshStandardMaterial({
    color: baseHex,
    roughness: 0.78, // Clean matte flat-color plumage look (no shiny plastic glare!)
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uAirspeed = sharedUniforms.uAirspeed;
    shader.uniforms.uDiveTuck = sharedUniforms.uDiveTuck;
    shader.uniforms.uFlare = sharedUniforms.uFlare;
    shader.uniforms.uFlapVel = sharedUniforms.uFlapVel;
    shader.uniforms.uBreeze = sharedUniforms.uBreeze;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uAirspeed;
        uniform float uDiveTuck;
        uniform float uFlare;
        uniform float uFlapVel;
        uniform float uBreeze;
        attribute float aPhase;
        attribute float aFlex;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // uv.y runs 0.0 at feather quill root -> 1.0 at feather tip!
        float tipW = uv.y * uv.y;
        float speedNorm = clamp(uAirspeed / 28.0, 0.0, 1.4);

        // 1) High-frequency aerodynamic airflow flutter racing along feather tips!
        float waveFreq = 7.5 + speedNorm * 16.0;
        float waveAmp  = (0.012 + uBreeze * 0.018 + speedNorm * 0.042 + uFlare * 0.032) * aFlex;
        float w1 = sin(uTime * waveFreq + aPhase * 6.2831 + position.z * 5.0);
        float w2 = cos(uTime * (waveFreq * 1.43) + aPhase * 11.3) * 0.45;
        transformed.y += (w1 + w2) * waveAmp * tipW;
        transformed.x += sin(uTime * (waveFreq * 0.72) + aPhase * 9.1) * waveAmp * 0.45 * tipW;

        // 2) Wingbeat aerodynamic drag bend (feathers flex gracefully against stroke air pressure!)
        transformed.y += -uFlapVel * 0.095 * aFlex * tipW;

        // 3) Flare-brake ruffle (feathers puff slightly upward when braking hard!)
        transformed.y += uFlare * 0.055 * aFlex * uv.y;

        // 4) Dive compression (feathers flatten sleekly against body during high-speed stoop dive!)
        transformed.y *= mix(1.0, 0.58, uDiveTuck * 0.75);
        `
      );
  };
  mat.customProgramCacheKey = () => 'eagle_flat_anim_feather_v2';
  return mat;
}

export function createEagleMaterialLibrary(themeKey = 'golden') {
  const canyonTex = makeCanyonRockTexture();

  // Shared GPU animation uniforms updated every frame from EagleRigAndFeathers!
  const featherUniforms = {
    uTime:     { value: 0 },
    uAirspeed: { value: 4.0 },
    uDiveTuck: { value: 0.0 },
    uFlare:    { value: 0.0 },
    uFlapVel:  { value: 0.0 },
    uBreeze:   { value: 0.6 },
  };

  // Pure clean FLAT COLORS for the Eagle (zero noisy textures or bumpy metal glare!)
  const mats = {
    bodyBronze:       new THREE.MeshStandardMaterial({ roughness: 0.80, metalness: 0.04, side: THREE.DoubleSide }),
    bodyCream:        new THREE.MeshStandardMaterial({ roughness: 0.80, metalness: 0.04, side: THREE.DoubleSide }),
    beakGold:         new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.08, side: THREE.DoubleSide }),
    metalDark:        new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.14, side: THREE.DoubleSide }),
    wingSpar:         new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.05, side: THREE.DoubleSide }),
    legGold:          new THREE.MeshStandardMaterial({ roughness: 0.54, metalness: 0.06, side: THREE.DoubleSide }),
    talonObsidian:    new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.18, side: THREE.DoubleSide }),
    eyeDark:          new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.25, metalness: 0.05 }),
    eyeGlow:          new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.0, emissiveIntensity: 1.9 }),
    // Sculpted Eagle.blend base wing/tail feathers in clean flat colors
    featherCovert:    new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.03, side: THREE.DoubleSide }),
    featherSecondary: new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.03, side: THREE.DoubleSide }),
    featherPrimary:   new THREE.MeshStandardMaterial({ roughness: 0.80, metalness: 0.04, side: THREE.DoubleSide }),
    featherTail:      new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide }),
    // GPU-animated instanced fur-like feather coat material (tinted per-instance via instanceColor!)
    instancedFeather: createAnimatedFeatherMaterial(featherUniforms, 0xffffff),
    canyonRock:       new THREE.MeshStandardMaterial({ map: canyonTex, roughness: 0.90, metalness: 0.02 }),
  };

  let currentTheme = PLUMAGE_THEMES[themeKey] || PLUMAGE_THEMES.golden;
  const themeListeners = [];

  function applyTheme(key) {
    currentTheme = PLUMAGE_THEMES[key] || PLUMAGE_THEMES.golden;
    mats.bodyBronze.color.setHex(currentTheme.bodyBase);
    mats.bodyCream.color.setHex(currentTheme.headFlat);
    mats.beakGold.color.setHex(currentTheme.beakGold);
    mats.metalDark.color.setHex(currentTheme.metalDark);
    mats.wingSpar.color.setHex(currentTheme.wingSpar);
    mats.legGold.color.setHex(currentTheme.legGold);
    mats.talonObsidian.color.setHex(currentTheme.talonObsidian);
    mats.eyeGlow.color.setHex(currentTheme.eyeGlow);
    mats.eyeGlow.emissive.setHex(currentTheme.eyeGlow);

    mats.featherCovert.color.setHex(currentTheme.featherCovert);
    mats.featherSecondary.color.setHex(currentTheme.featherSecondary);
    mats.featherPrimary.color.setHex(currentTheme.featherPrimary);
    mats.featherTail.color.setHex(currentTheme.featherTail);

    for (const cb of themeListeners) cb(currentTheme);
  }

  applyTheme(themeKey);
  return {
    mats,
    featherUniforms,
    applyTheme,
    getTheme: () => currentTheme,
    onThemeChange: (cb) => themeListeners.push(cb),
  };
}
