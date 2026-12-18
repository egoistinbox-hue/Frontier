import * as THREE from 'three';

/**
 * Generates a moody, high-contrast luxury photography studio PMREM environment.
 * Bright overhead & side softbox strips create razor-sharp metallic reflections,
 * spinning anisotropic bowties, silver card-edge gleams, and crisp gem facets
 * with zero external network textures.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050507);

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(m);
  };

  // Long overhead hero key strip (gives crisp horizontal reflection bands on brushed metal)
  addPanel(16, 3.4, 0xfff8ee, 3.4, [0, 9.5, 2.5]);
  // Secondary overhead cool strip for contrast
  addPanel(12, 2.0, 0xdbeafe, 2.0, [-3, 9.2, -5.5]);
  // Left vertical crisp rim strip (warm champagne)
  addPanel(2.4, 14, 0xffe4b8, 3.2, [-10.5, 1.5, 3.0]);
  // Right vertical crisp rim strip (cool crisp silver-white)
  addPanel(2.6, 14, 0xe8f1ff, 3.4, [10.5, 1.5, 2.0]);
  // Front-left large subtle soft fill
  addPanel(8, 6, 0xf3f4f6, 1.35, [-6.5, 3.0, 10.5]);
  // Front-right soft amber-gold bounce
  addPanel(7, 5, 0xffd59e, 1.15, [6.8, -1.5, 10.0]);
  // Rear bright halo kicker (catches card edges & coin reeding)
  addPanel(14, 4.5, 0xffffff, 2.6, [0, 4.0, -11.0]);
  // Subtle lower floor bounce card so undersides stay rich, never dead black
  addPanel(12, 12, 0x2a2d36, 0.75, [0, -8.5, 2.0]);

  // Small crisp pinpoint sparkle cards for gemstone fire
  addPanel(0.9, 0.9, 0xffffff, 6.5, [4.5, 6.2, 6.0]);
  addPanel(0.8, 0.8, 0xffe8c2, 6.0, [-5.0, 5.8, 5.5]);
  addPanel(0.7, 0.7, 0xbae6fd, 5.8, [2.2, 7.5, -4.5]);
  addPanel(0.8, 0.8, 0xfef3c7, 5.5, [-2.8, 2.0, -8.0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

/**
 * Dynamic aurora-glow shader for the Jade Premier card (Ref #9).
 * Shifts darkness & luminous emerald/jade/cyan aurora orb intensity dynamically
 * based on spend + usage frequency (uActivity in 0..1) and interactive tilt (uTilt).
 */
export function createJadeAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uActivity: { value: 0.55 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uFrozen: { value: 0 },
      uAuraBoost: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uActivity;
      uniform vec2 uTilt;
      uniform float uFrozen;
      uniform float uAuraBoost;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime * 0.42;
        float act = clamp(uActivity, 0.1, 1.0);

        // Deep obsidian-teal base (darker at lower spend, richer emerald-black at higher)
        vec3 baseDark = mix(vec3(0.015, 0.028, 0.028), vec3(0.018, 0.055, 0.052), act);
        vec3 baseMid = mix(vec3(0.03, 0.08, 0.075), vec3(0.04, 0.16, 0.14), act);
        vec3 col = mix(baseDark, baseMid, smoothstep(0.0, 1.0, uv.y * 0.7 + uv.x * 0.3));

        // 3 drifting luminous aurora orbs with gentle parallax from card tilt
        vec2 p1 = vec2(0.56 + sin(t * 0.9) * 0.10 + uTilt.x * 0.08, 0.48 + cos(t * 0.7) * 0.08 + uTilt.y * 0.08);
        vec2 p2 = vec2(0.78 + cos(t * 0.65 + 1.4) * 0.09 - uTilt.x * 0.06, 0.30 + sin(t * 0.8 + 0.6) * 0.07 + uTilt.y * 0.05);
        vec2 p3 = vec2(0.32 + sin(t * 0.55 + 2.6) * 0.11 + uTilt.x * 0.05, 0.24 + cos(t * 0.6 + 1.1) * 0.07 - uTilt.y * 0.06);

        // Aspect-corrected distance (landscape card ~1.586:1)
        vec2 asp = vec2(1.586, 1.0);
        float d1 = length((uv - p1) * asp);
        float d2 = length((uv - p2) * asp);
        float d3 = length((uv - p3) * asp);

        float r1 = mix(0.34, 0.56, act);
        float r2 = mix(0.28, 0.48, act);
        float r3 = mix(0.24, 0.40, act);

        float g1 = exp(-(d1 * d1) / max(1e-4, r1 * r1 * 0.48));
        float g2 = exp(-(d2 * d2) / max(1e-4, r2 * r2 * 0.50));
        float g3 = exp(-(d3 * d3) / max(1e-4, r3 * r3 * 0.55));

        vec3 jadeNeon = vec3(0.08, 0.96, 0.56);
        vec3 mintHot = vec3(0.42, 1.0, 0.74);
        vec3 cyanDeep = vec3(0.04, 0.58, 0.64);
        vec3 tealSoft = vec3(0.06, 0.42, 0.38);

        float power = mix(0.48, 1.12, act) * clamp(uAuraBoost, 0.35, 1.45);
        col += jadeNeon * g1 * 0.72 * power;
        col += mintHot * (g1 * g1) * 0.46 * power * act;
        col += cyanDeep * g2 * 0.58 * power;
        col += tealSoft * g3 * 0.45 * power;

        // Subtle sweeping silk specular highlight linked to pointer tilt (zero-length guarded)
        vec2 tiltDir = vec2(0.75 + uTilt.x * 0.35, 0.65 - uTilt.y * 0.35);
        tiltDir /= max(1e-4, length(tiltDir));
        float sweep = dot(uv - 0.5, tiltDir);
        float ds = sweep - sin(t * 0.5) * 0.12 - uTilt.x * 0.2;
        float sheen = exp(-(ds * ds) * 18.0);
        col += vec3(0.55, 0.98, 0.84) * sheen * 0.14;

        // Whisper-fine metallic anodized grain
        float grain = (hash21(uv * 380.0) - 0.5) * 0.022;
        col += grain;

        // Soft edge vignette & crisp luminous top-edge rim
        float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
        col *= smoothstep(0.0, 0.08, edge) * 0.22 + 0.78;
        float rim = (1.0 - smoothstep(0.0, 0.025, edge)) * 0.26 * power;
        col += mix(jadeNeon, cyanDeep, uv.x) * rim;

        // Subtle icy desaturation when card is frozen
        if (uFrozen > 0.01) {
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 ice = mix(vec3(lum), vec3(0.58, 0.82, 0.96), 0.52);
          col = mix(col, ice, uFrozen * 0.75);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Soft radial glowing light-pool disc for the vault/card stage floor.
 */
export function createFloorGlowMaterial(colorHex = 0x10e88a, opacity = 0.28): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float a = exp(-d * d * 2.8) * smoothstep(1.0, 0.25, d) * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
}

/**
 * Subtle animated energy arc shader connecting the two 3D assets on the Swap screen.
 */
export function createSwapBeamMaterial(colorA = 0xe5b94c, colorB = 0x22d38a): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      void main() {
        float pulse = fract(vUv.x * 2.5 - uTime * 0.9);
        float dash = smoothstep(0.0, 0.25, pulse) * smoothstep(0.75, 0.35, pulse);
        float endFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        vec3 col = mix(uColorA, uColorB, vUv.x);
        float a = (0.14 + 0.62 * dash) * endFade;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}
