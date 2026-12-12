import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * HDR Volumetric Godrays + Bloom + ACES Filmic Composite Pipeline:
 * - Scales volumetric shafts dynamically by Day-to-Night sun elevation, Water Thickness (uWaterDensity),
 *   Water Visibility (uWaterVisibility), and Water Turbidity (uWaterTurbidity).
 * - Samples real-time sun shadow map so Rock Formation 2.0 arches & phreatic skylights cast crisp rays.
 */
export function createPostGodraysPipeline(renderer, scene, camera, sunLight, sharedUniforms) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const width = Math.max(size.x, 2);
  const height = Math.max(size.y, 2);

  const depthTexture = new THREE.DepthTexture(width, height);
  depthTexture.type = THREE.UnsignedIntType;
  depthTexture.format = THREE.DepthFormat;

  const sceneRT = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    depthTexture,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const volRT = new THREE.WebGLRenderTarget(Math.max(1, width >> 1), Math.max(1, height >> 1), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const bloomRT = new THREE.WebGLRenderTarget(Math.max(1, width >> 2), Math.max(1, height >> 2), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter
  });

  const fsQuadGeo = new THREE.PlaneGeometry(2, 2);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const invProj = new THREE.Matrix4();
  const camWorld = new THREE.Matrix4();
  const shadowMatrix = new THREE.Matrix4();

  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );

  const volMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDepth: { value: depthTexture },
      tShadow: { value: null },
      uShadowMatrix: { value: shadowMatrix },
      uHasShadow: { value: 0.0 },
      uInvProj: { value: invProj },
      uCamWorld: { value: camWorld },
      uCamPos: { value: camera.position },
      uTime: sharedUniforms.uTime,
      uSunDir: sharedUniforms.uSunDir,
      uMoonDir: sharedUniforms.uMoonDir,
      uSunColor: sharedUniforms.uSunColor,
      uDaylight: sharedUniforms.uDaylight,
      uTwilight: sharedUniforms.uTwilight,
      uSurfaceY: sharedUniforms.uSurfaceY,
      uCausticScale: sharedUniforms.uCausticScale,
      uWaterVisibility: sharedUniforms.uWaterVisibility,
      uWaterDensity: sharedUniforms.uWaterDensity,
      uWaterTurbidity: sharedUniforms.uWaterTurbidity,
      uShaftIntensity: { value: 1.25 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>

      uniform sampler2D tDepth;
      uniform sampler2D tShadow;
      uniform mat4 uShadowMatrix;
      uniform float uHasShadow;
      uniform mat4 uInvProj;
      uniform mat4 uCamWorld;
      uniform vec3 uCamPos;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uSunColor;
      uniform float uDaylight;
      uniform float uTwilight;
      uniform float uSurfaceY;
      uniform float uCausticScale;
      uniform float uWaterVisibility;
      uniform float uWaterDensity;
      uniform float uWaterTurbidity;
      uniform float uShaftIntensity;

      varying vec2 vUv;

      float ign(vec2 pix) {
        return fract(52.9829189 * fract(dot(pix, vec2(0.06711056, 0.00583715))));
      }

      vec3 worldPosFromDepth(vec2 uv, float rawDepth) {
        vec4 clip = vec4(uv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
        vec4 viewPos = uInvProj * clip;
        viewPos /= viewPos.w;
        vec4 worldPos = uCamWorld * viewPos;
        return worldPos.xyz;
      }

      float causticBeamPattern(vec2 p, float t) {
        vec2 sp = p * uCausticScale;
        float w1 = sin(sp.x * 0.85 + sp.y * 0.52 + t * 0.78);
        float w2 = sin(sp.x * -0.46 + sp.y * 0.98 - t * 0.64);
        float w3 = sin((sp.x + sp.y) * 1.28 + t * 1.12);
        float swell = clamp((w1 + w2 + w3 * 0.65) * 0.38 + 0.5, 0.0, 1.0);
        float ridge = 1.0 - abs(sin(sp.x * 1.75 - t * 0.95 + w2) * 0.6 + cos(sp.y * 1.85 + t * 0.82) * 0.4);
        return pow(swell, 2.1) * (0.48 + 1.35 * pow(clamp(ridge, 0.0, 1.0), 3.2));
      }

      float sampleWorldSunShadow(vec3 worldPos) {
        if (uHasShadow < 0.5) return 1.0;
        vec4 sc = uShadowMatrix * vec4(worldPos, 1.0);
        sc.xyz /= sc.w;
        if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.995 || sc.z < 0.0) {
          return 1.0;
        }
        float occluderDepth = unpackRGBAToDepth(texture2D(tShadow, sc.xy));
        return (sc.z - 0.0025 <= occluderDepth) ? 1.0 : 0.0;
      }

      void main() {
        if (uShaftIntensity <= 0.001) {
          gl_FragColor = vec4(0.0);
          return;
        }

        float rawDepth = texture2D(tDepth, vUv).x;
        vec3 hitWorld = worldPosFromDepth(vUv, rawDepth);

        vec3 toHit = hitWorld - uCamPos;
        float sceneDist = length(toHit);
        vec3 rayDir = toHit / max(sceneDist, 1e-4);

        vec3 activeDir = uDaylight > 0.04 ? normalize(vec3(uSunDir.x, max(uSunDir.y, 0.10), uSunDir.z)) : uMoonDir;

        float maxMarch = min(sceneDist, min(uWaterVisibility * 0.95, 92.0));
        const int STEPS = 28;
        float stepLen = maxMarch / float(STEPS);
        float jitter = ign(gl_FragCoord.xy);

        float mu = dot(rayDir, activeDir);
        float g = 0.72;
        float hg = (1.0 - g * g) / (4.0 * 3.14159265 * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
        float phaseWeight = 0.34 + min(hg * 0.90, 2.8);

        float densityBoost = (0.55 + 0.50 * uWaterDensity) * (0.78 + 0.65 * uWaterTurbidity);
        float distK = (1.45 / max(uWaterVisibility, 12.0)) * (0.4 + 0.6 * uWaterDensity);

        vec3 accum = vec3(0.0);
        for (int i = 0; i < STEPS; i++) {
          float t = (float(i) + jitter) * stepLen;
          vec3 samplePos = uCamPos + rayDir * t;
          if (samplePos.y > uSurfaceY) continue;

          float shadow = sampleWorldSunShadow(samplePos);
          if (shadow <= 0.01) continue;

          float depthFromSurf = max(uSurfaceY - samplePos.y, 0.5);
          vec2 surfProj = samplePos.xz + activeDir.xz / max(activeDir.y, 0.24) * depthFromSurf;
          float beam = causticBeamPattern(surfProj, uTime);

          float atten = exp(-t * distK) * exp(-max(depthFromSurf - 8.0, 0.0) * (0.007 + 0.008 * uWaterDensity));
          accum += shadow * beam * atten * stepLen;
        }

        vec3 dayTint = mix(vec3(0.28, 0.78, 0.88), vec3(0.88, 0.58, 0.34), uTwilight * 0.75) * uSunColor;
        vec3 nightTint = vec3(0.18, 0.30, 0.55);
        vec3 scatterTint = mix(nightTint, dayTint, uDaylight);
        float dayScale = mix(0.14, 1.0, uDaylight);

        vec3 shafts = accum * scatterTint * phaseWeight * uShaftIntensity * densityBoost * dayScale * 0.062;
        gl_FragColor = vec4(shafts, 1.0);
      }
    `
  });

  const bloomMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: sceneRT.texture },
      tVol: { value: volRT.texture },
      uTexel: { value: new THREE.Vector2(1 / width, 1 / height) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform sampler2D tVol;
      uniform vec2 uTexel;
      varying vec2 vUv;

      vec3 extractBright(vec2 uv) {
        vec3 c = texture2D(tScene, uv).rgb + texture2D(tVol, uv).rgb;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float knee = smoothstep(1.22, 2.45, lum);
        return c * knee;
      }

      void main() {
        vec2 o = uTexel * 3.5;
        vec3 sum = extractBright(vUv) * 0.28;
        sum += extractBright(vUv + vec2( o.x,  o.y)) * 0.12;
        sum += extractBright(vUv + vec2(-o.x,  o.y)) * 0.12;
        sum += extractBright(vUv + vec2( o.x, -o.y)) * 0.12;
        sum += extractBright(vUv + vec2(-o.x, -o.y)) * 0.12;
        sum += extractBright(vUv + vec2( o.x * 2.0, 0.0)) * 0.06;
        sum += extractBright(vUv + vec2(-o.x * 2.0, 0.0)) * 0.06;
        sum += extractBright(vUv + vec2(0.0,  o.y * 2.0)) * 0.06;
        sum += extractBright(vUv + vec2(0.0, -o.y * 2.0)) * 0.06;
        gl_FragColor = vec4(sum, 1.0);
      }
    `
  });

  const compositeMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: sceneRT.texture },
      tVol: { value: volRT.texture },
      tBloom: { value: bloomRT.texture },
      uVolTexel: { value: new THREE.Vector2(2 / width, 2 / height) },
      uBloomStrength: { value: 0.36 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform sampler2D tVol;
      uniform sampler2D tBloom;
      uniform vec2 uVolTexel;
      uniform float uBloomStrength;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        float a = 2.51;
        float b = 0.03;
        float c = 2.43;
        float d = 0.59;
        float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 fromCenter = vUv - 0.5;
        float edgeDist = dot(fromCenter, fromCenter);
        vec2 dispOffset = fromCenter * edgeDist * 0.003;

        float r = texture2D(tScene, vUv + dispOffset).r;
        float g = texture2D(tScene, vUv).g;
        float b = texture2D(tScene, vUv - dispOffset).b;
        vec3 hdr = vec3(r, g, b);

        vec2 vt = uVolTexel * 0.65;
        vec3 vol = texture2D(tVol, vUv).rgb * 0.36
                 + texture2D(tVol, vUv + vec2( vt.x,  vt.y)).rgb * 0.16
                 + texture2D(tVol, vUv + vec2(-vt.x,  vt.y)).rgb * 0.16
                 + texture2D(tVol, vUv + vec2( vt.x, -vt.y)).rgb * 0.16
                 + texture2D(tVol, vUv + vec2(-vt.x, -vt.y)).rgb * 0.16;

        vec3 bloom = texture2D(tBloom, vUv).rgb * uBloomStrength;
        hdr += vol + bloom;
        hdr *= (1.0 - edgeDist * 0.22);

        vec3 ldr = acesFilm(hdr * 1.04);
        ldr = pow(ldr, vec3(1.0 / 2.2));
        gl_FragColor = vec4(ldr, 1.0);
      }
    `
  });

  const quadMesh = new THREE.Mesh(fsQuadGeo, volMat);
  const postScene = new THREE.Scene();
  postScene.add(quadMesh);

  function setSize(w, h) {
    const dpr = renderer.getPixelRatio();
    const bw = Math.max(2, Math.floor(w * dpr));
    const bh = Math.max(2, Math.floor(h * dpr));

    sceneRT.setSize(bw, bh);
    volRT.setSize(Math.max(1, bw >> 1), Math.max(1, bh >> 1));
    bloomRT.setSize(Math.max(1, bw >> 2), Math.max(1, bh >> 2));

    bloomMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    compositeMat.uniforms.uVolTexel.value.set(2 / bw, 2 / bh);
  }

  function render() {
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);

    invProj.copy(camera.projectionMatrixInverse);
    camWorld.copy(camera.matrixWorld);

    if (sunLight.shadow && sunLight.shadow.map) {
      volMat.uniforms.tShadow.value = sunLight.shadow.map.texture;
      volMat.uniforms.uHasShadow.value = 1.0;
      shadowMatrix.copy(biasMatrix);
      shadowMatrix.multiply(sunLight.shadow.camera.projectionMatrix);
      shadowMatrix.multiply(sunLight.shadow.camera.matrixWorldInverse);
    } else {
      volMat.uniforms.uHasShadow.value = 0.0;
    }

    quadMesh.material = volMat;
    renderer.setRenderTarget(volRT);
    renderer.render(postScene, fsCam);

    quadMesh.material = bloomMat;
    renderer.setRenderTarget(bloomRT);
    renderer.render(postScene, fsCam);

    quadMesh.material = compositeMat;
    renderer.setRenderTarget(null);
    renderer.render(postScene, fsCam);
  }

  return {
    render,
    setSize,
    setShaftIntensity(v) {
      volMat.uniforms.uShaftIntensity.value = v;
    },
    setBloomStrength(v) {
      compositeMat.uniforms.uBloomStrength.value = v;
    }
  };
}
