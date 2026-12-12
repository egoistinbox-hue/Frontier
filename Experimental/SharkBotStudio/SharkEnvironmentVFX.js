import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { SEABED_Y, SURFACE_Y } from './SharkReefMaze.js';

/**
 * Shared live GLSL uniform state driving real-time animated underwater caustics,
 * volumetric god-ray light curtains, and sunlit Snell's-window ocean surface!
 */
export function createUnderwaterUniforms() {
  return {
    uTime: { value: 0 },
    uCausticIntensity: { value: 1.05 },
    uCausticColor: { value: new THREE.Color(0x7cf3ff) },
    uRayColor: { value: new THREE.Color(0x88f4ff) },
    uRayIntensity: { value: 0.42 },
    uSunDir: { value: new THREE.Vector3(0.32, 0.88, 0.24).normalize() },
    uSurfaceY: { value: SURFACE_Y },
    uSeabedY: { value: SEABED_Y },
  };
}

/**
 * Injects REAL-TIME WORLD-SPACE ANIMATED OPTICAL CAUSTICS (with sharp wave-interference filaments
 * and subtle cyan/gold chromatic dispersion!) onto ANY Three.js MeshStandardMaterial!
 * Works seamlessly on the sandy seabed, giant ambush boulders, canyon walls, vehicles, and sharks!
 */
export function injectUnderwaterCaustics(material, uniforms, strength = 1.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uCausticIntensity = uniforms.uCausticIntensity;
    shader.uniforms.uCausticColor = uniforms.uCausticColor;
    shader.uniforms.uSurfaceY = uniforms.uSurfaceY;
    shader.uniforms.uCausticLocalStr = { value: strength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCaustWorldPos;
        varying vec3 vCaustWorldNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 cwp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          cwp = instanceMatrix * cwp;
        #endif
        cwp = modelMatrix * cwp;
        vCaustWorldPos = cwp.xyz;
        vCaustWorldNorm = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uCausticIntensity;
        uniform vec3 uCausticColor;
        uniform float uSurfaceY;
        uniform float uCausticLocalStr;
        varying vec3 vCaustWorldPos;
        varying vec3 vCaustWorldNorm;

        // Crisp procedural optical wave-interference caustic network (Dave Hoskins / optical water wave style)
        float causticPattern(vec2 uv, float t) {
          vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
          vec2 i = p;
          float c = 1.0;
          float inten = 0.0055;
          for (int n = 0; n < 4; n++) {
            float nt = t * (1.0 - (3.2 / float(n + 1)));
            i = p + vec2(
              cos(nt - i.x) + sin(nt + i.y),
              sin(nt - i.y) + cos(nt + i.x)
            );
            c += 1.0 / length(vec2(
              p.x / (sin(i.x + nt) / inten),
              p.y / (cos(i.y + nt) / inten)
            ));
          }
          c /= 4.0;
          c = 1.17 - pow(c, 1.42);
          return clamp(pow(abs(c), 8.5), 0.0, 2.2);
        }`
      )
      .replace(
        '#include <dithering_fragment>',
        `// Project caustics cleanly along angled sunlight direction!
        float depthBelow = max(0.0, uSurfaceY - vCaustWorldPos.y);
        float upMask = smoothstep(-0.08, 0.72, vCaustWorldNorm.y);
        if (upMask > 0.001 && vCaustWorldPos.y < uSurfaceY) {
          vec2 sunProj = vCaustWorldPos.xz * 0.072 + vCaustWorldPos.y * vec2(0.022, 0.014);
          float t = uTime * 0.58;
          // Subtle optical RGB chromatic dispersion at bright focal filaments!
          float cR = causticPattern(sunProj + vec2(0.006, 0.003), t);
          float cG = causticPattern(sunProj, t);
          float cB = causticPattern(sunProj - vec2(0.006, 0.003), t);
          vec3 caustRGB = vec3(cR * 0.88, cG * 1.06, cB * 1.18) * uCausticColor;
          // Natural Beer-Lambert underwater depth attenuation + soft distance falloff
          float depthFade = exp(-depthBelow * 0.042);
          gl_FragColor.rgb += caustRGB * upMask * depthFade * uCausticIntensity * uCausticLocalStr * 0.62;
        }
        #include <dithering_fragment>`
      );
  };
  material.customProgramCacheKey = () => `underwater-caustics-${strength.toFixed(2)}`;
  material.needsUpdate = true;
}

/**
 * Creates proper shimmering VOLUMETRIC UNDERWATER GOD-RAY LIGHT CURTAINS!
 * Uses intersecting soft-edged light ribbons with animated optical streak noise,
 * grazing-angle Fresnel fade (zero harsh flat plane edges!), and Beer-Lambert depth fade!
 */
export function createVolumetricGodRays(uniforms) {
  const group = new THREE.Group();
  group.name = 'VolumetricGodRays';

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime,
      uRayColor: uniforms.uRayColor,
      uRayIntensity: uniforms.uRayIntensity,
    },
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uRayColor;
      uniform float uRayIntensity;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      void main() {
        // 1. Soft Gaussian horizontal falloff -> ZERO hard beam boundaries!
        float edgeX = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265), 2.35);

        // 2. Vertical Beer-Lambert depth fade: soft entry at surface, rich glowing mid-water, gentle seabed dissolve!
        float topFade = smoothstep(1.0, 0.84, vUv.y);
        float botFade = pow(smoothstep(0.0, 0.88, vUv.y), 1.45);
        float vertFade = topFade * botFade;

        // 3. Animated multi-frequency shimmering caustic light curtains drifting through the shaft!
        float t = uTime * 0.75 + vSeed * 12.3;
        float sx = vUv.x * 9.0 + vUv.y * 1.15;
        float streak1 = 0.5 + 0.5 * sin(sx * 2.4 + t * 1.15 + sin(sx * 1.3 - t * 0.6));
        float streak2 = 0.5 + 0.5 * sin(sx * 4.7 - t * 0.85 + vSeed * 5.0);
        float streak3 = 0.5 + 0.5 * sin(sx * 8.2 + t * 1.45);
        float shimmer = 0.35 + 0.65 * pow(streak1 * 0.55 + streak2 * 0.30 + streak3 * 0.15, 1.35);

        // 4. Grazing-angle Fresnel fade so crossing light curtains NEVER show sharp razor lines!
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float angleFade = smoothstep(0.08, 0.58, ndv);

        float alpha = edgeX * vertFade * shimmer * angleFade * uRayIntensity * 0.24;
        if (alpha < 0.001) discard;

        // Subtle warm-white sunlit core near surface shifting to rich aqua deeper down!
        vec3 col = mix(uRayColor * 0.85, vec3(0.92, 0.99, 1.0), pow(vUv.y, 1.8) * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Build 14 intersecting volumetric shaft clusters spread across the reef corridor!
  const shafts = [];
  for (let i = 0; i < 14; i++) {
    const w = 6.5 + (i % 4) * 2.8;
    const h = (SURFACE_Y - SEABED_Y) + 3.0;
    const rx = ((i % 5) - 2.0) * 8.2 + Math.sin(i * 2.3) * 2.8;
    const rz = ((i / 14) - 0.5) * 95.0;

    // Crossed pair of soft ribbons per shaft so it feels 3D volumetric from EVERY angle!
    const cluster = new THREE.Group();
    cluster.position.set(rx, (SURFACE_Y + SEABED_Y) * 0.5 + 0.6, rz);
    // Tilt along the exact ocean sun direction!
    cluster.rotation.z = -0.26;
    cluster.rotation.x = 0.14;

    for (let k = 0; k < 2; k++) {
      const geo = new THREE.PlaneGeometry(w, h, 1, 1);
      // Widen shaft slightly toward the seabed (real optical refraction spread!)
      const p = geo.attributes.position;
      for (let vi = 0; vi < p.count; vi++) {
        if (p.getY(vi) < 0) p.setX(vi, p.getX(vi) * 1.48);
      }
      const seeds = new Float32Array(p.count).fill(i * 0.73 + k * 0.41);
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
      const m = new THREE.Mesh(geo, rayMat);
      m.rotation.y = k * (Math.PI * 0.48) + i * 0.37;
      cluster.add(m);
    }
    group.add(cluster);
    shafts.push({ cluster, baseX: rx, phase: i * 1.17 });
  }

  function update(elapsed, focusZ) {
    group.position.z = focusZ;
    for (let i = 0; i < shafts.length; i++) {
      const s = shafts[i];
      s.cluster.position.x = s.baseX + Math.sin(elapsed * 0.28 + s.phase) * 1.25;
    }
  }

  return { group, rayMat, update };
}

/**
 * Creates a translucent sunlit underwater ocean-surface shader plane overhead
 * with sparkling wave crests and Snell's-window brightness!
 */
export function createSunlitOceanSurface(uniforms) {
  const geo = new THREE.PlaneGeometry(260, 260, 48, 48);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uRayColor: uniforms.uRayColor,
      uRayIntensity: uniforms.uRayIntensity,
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.11 + uTime * 1.35) * cos(p.z * 0.09 + uTime * 1.05);
        float w2 = sin(p.x * 0.27 - p.z * 0.21 + uTime * 2.1);
        p.y += w1 * 0.42 + w2 * 0.16;
        vWave = w1 * 0.5 + w2 * 0.5;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uRayColor;
      uniform float uRayIntensity;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float snell = exp(-dist * 0.015);
        float sparkle = smoothstep(0.32, 0.92, vWave + 0.35 * sin(vWorldPos.x * 0.45 + vWorldPos.z * 0.38 - uTime * 2.4));
        vec3 deepCol = vec3(0.04, 0.22, 0.34);
        vec3 brightCol = mix(uRayColor, vec3(0.95, 1.0, 1.0), 0.55);
        vec3 col = mix(deepCol, brightCol, clamp(snell * 0.72 + sparkle * 0.48, 0.0, 1.0));
        float alpha = clamp(0.28 + snell * 0.25 + sparkle * 0.22, 0.15, 0.72) * clamp(uRayIntensity * 1.8, 0.4, 1.2);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SURFACE_Y;
  return mesh;
}
