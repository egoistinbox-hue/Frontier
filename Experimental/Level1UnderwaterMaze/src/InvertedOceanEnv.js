import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { INVERTED_OCEAN_COMMON_GLSL } from './UnderwaterShaders.js?v=3';

/**
 * Inverted Ocean Ceiling & Sky Dome:
 * - Vehicles drive in dry air below; the ocean water surface hovers ABOVE at y = uSurfaceY.
 * - Viewed from below: crisp Snell's Window (~48.6° critical cone) revealing the refracted sun & sky,
 *   surrounded by Total Internal Reflection (vivid turquoise-indigo-magenta wave mirror like Image #5).
 */
export function createInvertedOceanEnv(sharedUniforms) {
  const group = new THREE.Group();

  // 1. Surrounding Inverted Air-Sea Horizon Dome (scaled for 3.4km+ world)
  const domeGeo = new THREE.SphereGeometry(3200, 48, 32);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      ...sharedUniforms
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec3 centered = position + vec3(cameraPosition.x, 0.0, cameraPosition.z);
        vWorldDir = normalize(centered - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(centered, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldDir;
      ${INVERTED_OCEAN_COMMON_GLSL}

      void main() {
        vec3 dir = normalize(vWorldDir);
        float up = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 abyssCol = vec3(0.012, 0.042, 0.088);
        vec3 midCyan  = vec3(0.048, 0.215, 0.305);
        vec3 topAqua  = vec3(0.110, 0.440, 0.550);

        vec3 col = mix(abyssCol, midCyan, smoothstep(0.24, 0.54, up));
        col = mix(col, topAqua, smoothstep(0.52, 0.92, up));

        float mu = max(dot(dir, uSunDir), 0.0);
        col += vec3(0.18, 0.38, 0.42) * pow(mu, 6.0) * 0.95;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.frustumCulled = false;
  domeMesh.renderOrder = -10;
  group.add(domeMesh);

  // 2. Overhead Ocean Ceiling Mesh at y = uSurfaceY
  const surfGeo = new THREE.PlaneGeometry(3400, 3400, 200, 200);
  surfGeo.rotateX(Math.PI / 2); // Normals point DOWN (-Y) into the dry air cavity

  const surfMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    uniforms: {
      ...sharedUniforms
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vSurfaceNormal;
      uniform float uSwellSpeed;
      ${INVERTED_OCEAN_COMMON_GLSL}

      vec3 evalWave(vec2 xz, float t) {
        float h = 0.0;
        vec2 grad = vec2(0.0);

        vec2 d1 = normalize(vec2(0.84, -0.54));
        float p1 = dot(xz, d1) * 0.16 + t * 1.05;
        h += sin(p1) * 0.65;
        grad += d1 * cos(p1) * 0.65 * 0.16;

        vec2 d2 = normalize(vec2(-0.42, -0.91));
        float p2 = dot(xz, d2) * 0.29 + t * 1.42;
        h += sin(p2) * 0.34;
        grad += d2 * cos(p2) * 0.34 * 0.29;

        vec2 d3 = normalize(vec2(0.35, 0.94));
        float p3 = dot(xz, d3) * 0.62 - t * 1.95;
        h += sin(p3) * 0.14;
        grad += d3 * cos(p3) * 0.14 * 0.62;

        return vec3(h, grad.x, grad.y);
      }

      void main() {
        vec3 pos = position;
        pos.x += cameraPosition.x;
        pos.z += cameraPosition.z;

        vec3 w = evalWave(pos.xz, uTime * max(uSwellSpeed, 0.0));
        pos.y = uSurfaceY + w.x;

        vec4 wp = vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vSurfaceNormal = normalize(vec3(w.y, -1.0, w.z));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vSurfaceNormal;
      uniform float uSwellSpeed;
      ${INVERTED_OCEAN_COMMON_GLSL}

      void main() {
        vec2 uv = vWorldPos.xz;
        float t = uTime * max(uSwellSpeed, 0.0);
        vec2 rippleSlope = vec2(
          vnoise3(vec3(uv * 1.85 + vec2(0.10, 0.0), t * 0.95)) - vnoise3(vec3(uv * 1.85 - vec2(0.10, 0.0), t * 0.95)),
          vnoise3(vec3(uv * 1.85 + vec2(0.0, 0.10), t * 0.95)) - vnoise3(vec3(uv * 1.85 - vec2(0.0, 0.10), t * 0.95))
        ) * 1.45;

        vec3 N = normalize(vSurfaceNormal + vec3(rippleSlope.x, 0.0, rippleSlope.y) * 0.30);
        vec3 I = normalize(vWorldPos - cameraPosition);

        // Inverted interface optical look: bright Snell's Window refracting sky/sun + iridescent TIR ocean ceiling
        vec3 refracted = refract(I, N, 1.333);
        float cosTheta = clamp(dot(-I, N), 0.0, 1.0);
        float tirFactor = length(refracted) < 0.001 ? 1.0 : 0.0;
        float fresnel = mix(pow(1.0 - smoothstep(0.60, 0.98, cosTheta), 2.5), 1.0, tirFactor);

        vec3 skyRay = length(refracted) > 0.001 ? normalize(refracted) : vec3(0.0, 1.0, 0.0);
        vec3 skyZen = vec3(0.24, 0.72, 0.95);
        vec3 skyHor = vec3(0.76, 0.94, 0.98);
        vec3 skyCol = mix(skyHor, skyZen, clamp(skyRay.y, 0.0, 1.0)) * 1.40;

        float sunDot = max(dot(skyRay, uSunDir), 0.0);
        float sunDisc = smoothstep(0.9955, 0.9995, sunDot) * 16.0;
        float sunGlitter = pow(sunDot, 42.0) * 3.6 + pow(sunDot, 7.0) * 0.95;
        vec3 transmittedSky = skyCol + uSunColor * (sunDisc + sunGlitter);

        // Total Internal Reflection water ceiling color (magenta-violet to deep turquoise swells like Image #5)
        vec3 reflDir = reflect(I, N);
        float swellBand = vnoise3(vec3(uv * 0.12, t * 0.35));
        vec3 tirTeal = vec3(0.05, 0.34, 0.46);
        vec3 tirViolet = vec3(0.32, 0.14, 0.34);
        vec3 tirColor = mix(tirTeal, tirViolet, smoothstep(0.32, 0.78, swellBand) * (1.0 - max(dot(reflDir, uSunDir), 0.0) * 0.65));
        tirColor += vec3(0.10, 0.35, 0.45) * pow(max(dot(I, uSunDir), 0.0), 4.0) * 0.75;

        vec3 col = mix(transmittedSky, tirColor, fresnel * 0.90);

        // Distance blend into inverted sea horizon
        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float horizonFade = smoothstep(550.0, 1600.0, dist);
        vec3 horCol = vec3(0.06, 0.25, 0.36);
        col = mix(col, horCol, horizonFade);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const surfMesh = new THREE.Mesh(surfGeo, surfMat);
  surfMesh.frustumCulled = false;
  surfMesh.renderOrder = -5;
  group.add(surfMesh);

  return group;
}
