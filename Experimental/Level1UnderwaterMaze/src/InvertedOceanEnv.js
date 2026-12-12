import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';
import { INVERTED_OCEAN_COMMON_GLSL } from './UnderwaterShaders.js?v=13';

/**
 * Inverted Underwater Ocean Ceiling & Water-Column Dome:
 * - Zero purple artifacts: smooth multi-octave Gerstner swells + FBM capillary ripples.
 * - True physical Snell's Window (~48.6 deg critical cone) looking up through the water surface
 *   into Day, Golden-Hour Sunset, Twilight, or Starlit/Moonlit Night skies.
 * - Surrounded by realistic Total Internal Reflection (deep ocean teal/cyan/indigo reflections
 *   and caustic underside shimmer, shifting naturally to dark midnight sea at night).
 */
export function createInvertedOceanEnv(sharedUniforms) {
  const group = new THREE.Group();

  // 1. Surrounding Deep-Ocean Water-Column Dome (matches applyWaterColumnOptics seamlessly)
  const domeGeo = new THREE.SphereGeometry(3400, 48, 32);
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
        float avgDepth = max(uSurfaceY - cameraPosition.y, 0.0);
        vec3 col = computeWaterColumnScatter(dir, avgDepth);

        // Subtle upward light gradient near the overhead ceiling
        float up = smoothstep(0.05, 0.85, dir.y);
        vec3 ceilingBounce = mix(vec3(0.008, 0.025, 0.055), vec3(0.06, 0.34, 0.44), uDaylight);
        col = mix(col, max(col, ceilingBounce), up * 0.45);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.frustumCulled = false;
  domeMesh.renderOrder = -10;
  group.add(domeMesh);

  // 2. Overhead Ocean Ceiling Mesh at y = uSurfaceY
  const surfGeo = new THREE.PlaneGeometry(3600, 3600, 200, 200);
  surfGeo.rotateX(Math.PI / 2); // Normals point DOWN (-Y) into the underwater canyon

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
        float p1 = dot(xz, d1) * 0.14 + t * 0.95;
        h += sin(p1) * 0.58;
        grad += d1 * cos(p1) * 0.58 * 0.14;

        vec2 d2 = normalize(vec2(-0.42, -0.91));
        float p2 = dot(xz, d2) * 0.27 + t * 1.32;
        h += sin(p2) * 0.28;
        grad += d2 * cos(p2) * 0.28 * 0.27;

        vec2 d3 = normalize(vec2(0.35, 0.94));
        float p3 = dot(xz, d3) * 0.56 - t * 1.80;
        h += sin(p3) * 0.12;
        grad += d3 * cos(p3) * 0.12 * 0.56;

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

        // Smooth multi-octave capillary ripple gradient (no blocky grid artifacts)
        vec2 rippleSlope = vec2(
          fbm3(vec3(uv * 0.72 + vec2(0.14, 0.0), t * 0.65)) - fbm3(vec3(uv * 0.72 - vec2(0.14, 0.0), t * 0.65)),
          fbm3(vec3(uv * 0.72 + vec2(0.0, 0.14), t * 0.65)) - fbm3(vec3(uv * 0.72 - vec2(0.0, 0.14), t * 0.65))
        ) * 1.65;

        vec3 N = normalize(vSurfaceNormal + vec3(rippleSlope.x, 0.0, rippleSlope.y) * 0.34);
        vec3 I = normalize(vWorldPos - cameraPosition);

        // Snell's Law (water n=1.333 -> air n=1.0)
        vec3 refracted = refract(I, N, 1.333);
        float cosTheta = clamp(dot(-I, N), 0.0, 1.0);
        float tirFactor = length(refracted) < 0.001 ? 1.0 : 0.0;
        float fresnel = mix(pow(1.0 - smoothstep(0.62, 0.98, cosTheta), 2.6), 1.0, tirFactor);

        // Above-water sky seen through Snell's Window across full Day -> Sunset -> Twilight -> Night
        vec3 skyRay = length(refracted) > 0.001 ? normalize(refracted) : vec3(0.0, 1.0, 0.0);
        float skyUp = clamp(skyRay.y, 0.0, 1.0);

        vec3 dayZen = vec3(0.18, 0.64, 0.92);
        vec3 dayHor = vec3(0.72, 0.92, 0.98);
        vec3 daySky = mix(dayHor, dayZen, skyUp) * 1.35;

        vec3 duskZen = vec3(0.07, 0.14, 0.30);
        vec3 duskHor = vec3(0.88, 0.42, 0.22);
        vec3 duskSky = mix(duskHor, duskZen, pow(skyUp, 0.68));

        vec3 nightZen = vec3(0.006, 0.014, 0.038);
        vec3 nightHor = vec3(0.018, 0.036, 0.072);
        vec3 nightSky = mix(nightHor, nightZen, skyUp);

        vec3 skyCol = mix(nightSky, daySky, uDaylight);
        skyCol = mix(skyCol, duskSky, uTwilight * 0.85);

        // Starlight inside Snell's window at night
        if (uDaylight < 0.35) {
          vec2 starUv = skyRay.xz / max(skyRay.y + 0.18, 0.18) * 34.0;
          float s = hash12(floor(starUv));
          float starDot = smoothstep(0.992, 0.999, s) * (1.0 - smoothstep(0.0, 0.35, uDaylight));
          skyCol += vec3(0.75, 0.86, 1.0) * starDot * 1.45;
        }

        // Refracted Sun disc & corona (day/sunset) + Moon disc (night)
        float sunVis = smoothstep(-0.04, 0.12, uSunDir.y);
        float sunDot = max(dot(skyRay, uSunDir), 0.0);
        float sunDisc = smoothstep(0.9955, 0.9995, sunDot) * 16.0 * sunVis;
        float sunGlitter = (pow(sunDot, 42.0) * 3.2 + pow(sunDot, 7.0) * 0.85) * sunVis;
        vec3 celestialSun = uSunColor * (sunDisc + sunGlitter);

        float nightMask = 1.0 - smoothstep(0.0, 0.28, uDaylight);
        float moonDot = max(dot(skyRay, uMoonDir), 0.0);
        float moonDisc = smoothstep(0.9972, 0.9994, moonDot) * 5.2 * nightMask;
        float moonHalo = pow(moonDot, 22.0) * 0.55 * nightMask;
        vec3 celestialMoon = vec3(0.68, 0.80, 1.0) * (moonDisc + moonHalo);

        vec3 transmittedSky = skyCol + celestialSun + celestialMoon;

        // Total Internal Reflection (pure ocean teal-cyan-cobalt mirror — ZERO purple)
        vec3 reflDir = reflect(I, N);
        float reflCaustic = causticNet(uv * 0.45 + reflDir.xz * 3.5, t * 0.85);

        vec3 dayTirDeep = vec3(0.015, 0.14, 0.22);
        vec3 dayTirTeal = vec3(0.045, 0.34, 0.43);
        vec3 nightTirDeep = vec3(0.003, 0.012, 0.028);
        vec3 nightTirBlue = vec3(0.012, 0.042, 0.085);

        vec3 tirDeep = mix(nightTirDeep, dayTirDeep, uDaylight);
        vec3 tirLite = mix(nightTirBlue, dayTirTeal, uDaylight);
        float swellShade = smoothstep(-0.4, 0.5, N.x * 0.7 + N.z * 0.7);
        vec3 tirColor = mix(tirDeep, tirLite, swellShade * 0.75);
        tirColor += mix(vec3(0.08, 0.16, 0.30), vec3(0.16, 0.46, 0.52), uDaylight) * reflCaustic * (0.12 + 0.42 * uDaylight);

        // Warm sunset reflection sheen on TIR swells when sun is low
        float sunForward = pow(max(dot(I, normalize(vec3(uSunDir.x, max(uSunDir.y, -0.05), uSunDir.z))), 0.0), 5.0);
        tirColor += uSunColor * sunForward * (0.28 * uDaylight + 0.45 * uTwilight);

        // Specular wave-crest glint
        float waveSparkle = pow(max(dot(reflDir, normalize(vec3(uSunDir.x, -0.32, uSunDir.z))), 0.0), 28.0);
        vec3 glint = mix(vec3(0.42, 0.56, 0.85) * 0.22, vec3(0.75, 0.96, 1.0) * 0.85, uDaylight) * waveSparkle;

        vec3 col = mix(transmittedSky, tirColor, fresnel * 0.92) + glint * fresnel;

        // Attenuate distant ocean ceiling smoothly into the same water-column scatter as terrain/rocks
        col = applyWaterColumnOptics(col, vWorldPos, cameraPosition);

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
