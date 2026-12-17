import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial, makeSoftDiscTexture } from '../core/materials.js';
import { Builder, blendToward } from '../core/builder.js';
import { ReefTerrain, REEF_PALETTE } from './terrain.js';
import { buildFreighter } from './ships.js';
import { buildReefLife } from './reeflife.js';
import { rng, clamp, lerp, smoothstep, fbm, TAU, DEG, mixHex } from '../core/math.js';
import { rope, tube, box, boulder, ball, torusAt } from '../core/kit.js';
import { cameraPresets } from './presets.js';

// ---------------------------------------------------------------------------
// SCENE B — "The Sunken Freighter": the same class of wreck, now a modern
// freighter, lying on a coral reef 9 m down. Shafts of light, caustics, marine
// growth creeping over the plating, fish schools, kelp and bubbles.
// ---------------------------------------------------------------------------

export const oceanPresets = cameraPresets.ocean;

export function createOceanScene(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const seed = 21;
  const WATER_Y = 0;            // sea surface — everything below y=0 is underwater
  const DEPTH = 20;             // nominal depth of the sea bed site (metres)

  const atmos = new Atmos(renderer, scene, {
    zenith: 0x0a3f5c,
    horizon: 0x1d7e93,
    ground: 0x062c3a,
    sunColor: 0xd6f4ff,
    sunDir: [0.26, 0.86, 0.44],
    sunIntensity: 3.4,
    hemiIntensity: 0.8,
    skyLight: 0x86d2e2,
    bounceLight: 0x1b5a68,
    fogColor: 0x10566c,
    fogDensity: 0.0142,
    shadowSize: 78,
    shadowMap: opts.shadowMap ?? 4096,
    envIntensity: 0.9,
    underwater: true,
    skyExposure: 1.0,
    haze: 0.3,
    sunSize: 0.02,
    envSunBoost: 3.2,
    cardColor: 0x9fe8f2,
  });

  // ---- sea floor ----------------------------------------------------------------
  const basin = { x: 0, z: 0, angle: 0.4, length: 112, width: 34, depth: 4.2 };
  const terrain = new ReefTerrain({ size: 280, seg: 320, seed, basin, floorY: -(DEPTH + 4.6) });
  const groundMat = createSurfaceMaterial({
    flatShading: false,
    roughness: 0.92, metalness: 0.0, sheen: 0.12, panel: 0.0,
    envMapIntensity: 0.55, macroScale: 0.7,
    waterY: -1000, wetStrength: 0,
    sandDust: 0, bioColor: 0x5d7a4a,
    rustColor: 0x5d4a36, rustLight: 0x8a7355,
  });
  groundMat.defines = { ...(groundMat.defines || {}), FRONTIER_CAUSTICS: '' };
  const groundMesh = new THREE.Mesh(terrain.build(), groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'Reef floor';
  scene.add(groundMesh);

  const rockMat = createSurfaceMaterial({
    roughness: 0.9, metalness: 0.0, sheen: 0.15, panel: 0.0,
    envMapIntensity: 0.5, macroScale: 1.5,
    waterY: -1000, wetStrength: 0,
    bioColor: 0x6d8a52, rustColor: 0x5d4a36, rustLight: 0x8a7355,
  });
  const rocksB = terrain.scatterRocks({ count: 96, seed: 131 });
  const rockMesh = rocksB.toMesh(rockMat, { name: 'Reef bommies' });
  rockMesh.castShadow = true; rockMesh.receiveShadow = true;
  scene.add(rockMesh);

  // Lift terrain meshes to world height (sea floor ~9 m below the surface)
  groundMesh.position.y = WATER_Y;
  rockMesh.position.y = WATER_Y;

  // ---- wreck: modern freighter, broken amidships, resting on its port bilge ---
  const shipLen = 86;
  const shipBuilder = buildFreighter({
    length: shipLen, beam: 13.8, depth: 8.6, seed: 37,
    hull: 0x2a3a44, hullWorn: 0x5d7378, upper: 0x7d8c8d, upperWorn: 0x9daaa8,
    boot: 0x6a2c1a, deck: 0x5d5749, deckLight: 0x847a66, keel: 0x40302a,
    super: 0xc6cdc6, superAccent: 0x1a6a82, funnel: 0x175870, funnelBand: 0xd6dedb,
    rail: 0x7f9598, pipe: 0x536060,
    sag: -1.6, twist: 0.12, bend: 2.4, crumple: 0.3, xc: 2,
    breach: (xm, vm, s) => {
      // big corrosion breaches: midship port side + near the stern
      const mid = Math.exp(-Math.pow((xm - 6) / 14, 2)) * (s < 0 ? 0.38 : 0.12);
      const st = Math.exp(-Math.pow((xm + 26) / 9, 2)) * 0.3;
      const bow = Math.exp(-Math.pow((xm - 30) / 7, 2)) * 0.22;
      return (mid + st + bow) * Math.sin(vm * 6.0 + xm * 0.2) * 0.5 + mid * 0.7 + st * 0.5 + bow * 0.4;
    },
  });

  const yaw = basin.angle;
  const shipM = new THREE.Matrix4();
  {
    const pitch = -6.5 * DEG;          // bow slightly down, resting on the reef
    const roll = 11.5 * DEG;           // heavy port list — deck canted toward the viewer
    shipM.makeRotationFromEuler(new THREE.Euler(0, -yaw, 0, 'YXZ'));
    shipM.multiply(new THREE.Matrix4().makeRotationX(roll));
    shipM.multiply(new THREE.Matrix4().makeRotationZ(pitch));
    const cx = basin.x, cz = basin.z;
    // sample the trench along the hull and take the median sand height
    const samples = [];
    for (let i = 0; i < 24; i++) {
      const t = (i / 23 - 0.5) * shipLen * 0.7;
      samples.push(terrain.heightAt(cx + Math.cos(yaw) * t, cz + Math.sin(yaw) * t));
    }
    samples.sort((a, b) => a - b);
    const med = samples[Math.floor(samples.length / 2)];
    // main deck sits ~6.4 m above the median trench floor: keel bites into the sand,
    // masts stay just below the surface.
    shipM.setPosition(cx, med + 6.6 + WATER_Y, cz);
  }
  shipBuilder.applyMatrix(shipM);

  // Organic breakdown: every ship vertex gets gentle noise displacement so the
  // plating reads as buckled/corroded rather than machined, and sunk parts are
  // clipped by the reef along the trench floor.
  {
    const P = shipBuilder.pos;
    const I = shipBuilder.idx;
    const keepIdx = [];
    for (let t = 0; t < I.length; t += 3) {
      const ia = I[t] * 3, ib = I[t + 1] * 3, ic = I[t + 2] * 3;
      const cy = (P[ia + 1] + P[ib + 1] + P[ic + 1]) / 3;
      const cx = (P[ia] + P[ib] + P[ic]) / 3;
      const cz = (P[ia + 2] + P[ib + 2] + P[ic + 2]) / 3;
      const gy = terrain.heightAt(cx, cz);
      if (cy < gy - 0.55) continue;         // swallow geometry below the sea bed
      keepIdx.push(I[t], I[t + 1], I[t + 2]);
    }
    shipBuilder.idx = keepIdx;
  }

  const shipMat = createSurfaceMaterial({
    roughness: 0.86, metalness: 0.2, sheen: 0.3, panel: 1.0, worldPanel: true,
    envMapIntensity: 0.7, macroScale: 1.2,
    waterY: -1000, wetStrength: 0,
    bioColor: 0x547a52, rustColor: 0x6a3f22, rustLight: 0xa06a3c,
    sandDust: 0.0,
  });
  const shipMesh = shipBuilder.toMesh(shipMat, { name: 'Sunken Freighter' });
  shipMesh.castShadow = true; shipMesh.receiveShadow = true;
  scene.add(shipMesh);

  // Terrain-space helpers: the sea floor lives below y = 0 and the whole site is
  // lifted by WATER_Y so that world y = 0 is the waterline.
  const heightAtW = (x, z) => terrain.heightAt(x, z);

  // ---- marine growth on the wreck: soft coral, sponges, weed mats ---------------
  // ---- reef life (corals, kelp, fish, manta, bubbles) ---------------------------
  const life = buildReefLife({ terrain, heightAtW, shipM, WATER_Y, basin, seed });
  for (const m of life.meshes) scene.add(m);
  for (const m of life.extras) scene.add(m);

  // ---- water surface seen from below + light shafts -----------------------------
  const waterY = WATER_Y; // world y of sea surface
  const surfaceGeo = new THREE.PlaneGeometry(360, 360, 48, 48);
  surfaceGeo.rotateX(Math.PI / 2);       // faces down (-Y) toward us
  const surfaceMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin( p.x * 0.045 + uTime * 0.42 ) * 0.9
                + sin( p.y * 0.06 - uTime * 0.36 + 1.7 ) * 0.8
                + sin( ( p.x + p.y ) * 0.03 + uTime * 0.25 ) * 1.1;
        p.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      float h21( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float n21( vec2 p ) {
        vec2 i = floor( p ), f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( h21( i ), h21( i + vec2( 0, 1 ) ), f.y ), mix( h21( i + vec2( 1, 0 ) ), h21( i + vec2( 1, 1 ) ), f.y ), f.x );
      }
      float fbm2( vec2 p ) {
        float s = 0.0, a = 0.5;
        for ( int i = 0; i < 3; i ++ ) { s += a * n21( p ); p = p * 2.05 + 11.0; a *= 0.5; }
        return s / 0.875;
      }
      void main() {
        vec2 q = vUv * vec2( 9.0, 9.0 );
        float n = fbm2( q + vec2( uTime * 0.16, uTime * 0.11 ) ) * 0.65 + fbm2( q * 2.3 - vec2( uTime * 0.12, 0.0 ) ) * 0.35;
        float swell = smoothstep( 0.32, 0.82, n + vWave * 0.07 );
        vec3 deep = vec3( 0.14, 0.5, 0.62 );
        vec3 bright = vec3( 0.82, 0.97, 1.0 );
        vec3 c = mix( deep, bright, swell );
        gl_FragColor = vec4( c, 0.42 + swell * 0.22 );
      }`,
  });
  const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
  surface.position.y = waterY;
  surface.renderOrder = 2;
  scene.add(surface);

  // Light shafts — additive soft quads angled down along the sun direction
  const shaftTex = makeSoftDiscTexture(128, 0.0);
  const shafts = [];
  {
    const r = rng(555);
    for (let i = 0; i < 15; i++) {
      const w = r.range(6, 16), h = r.range(18, 30);
      const g = new THREE.PlaneGeometry(w, h, 1, 6);
      // taper top→bottom is done with a vertex-colour alpha gradient in the shader below
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uTime: { value: 0 }, uSeed: { value: r.range(0, 10) }, uStrength: { value: r.range(0.25, 0.6) } },
        vertexShader: /* glsl */`
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
        fragmentShader: /* glsl */`
          uniform float uTime, uSeed, uStrength;
          varying vec2 vUv;
          void main() {
            float x = abs( vUv.x - 0.5 ) * 2.0;
            float fall = pow( 1.0 - x, 1.6 );
            float vert = smoothstep( 0.0, 0.22, vUv.y ) * ( 1.0 - smoothstep( 0.55, 1.0, vUv.y ) );
            float flick = 0.65 + 0.35 * sin( uTime * 0.7 + uSeed * 6.0 + vUv.x * 3.0 );
            float streak = 0.6 + 0.4 * sin( vUv.x * 22.0 + uSeed );
            gl_FragColor = vec4( vec3( 0.72, 0.95, 1.0 ) * fall * vert * flick * streak * uStrength, 1.0 );
          }`,
      });
      const mesh = new THREE.Mesh(g, m);
      const a = r.range(0, TAU), d = r.range(6, 46);
      const bx = basin.x + Math.cos(a) * d, bz = basin.z + Math.sin(a) * d;
      const topY = waterY - 0.2, len = r.range(20, 30);
      mesh.position.set(bx, topY - len / 2, bz);
      mesh.rotation.y = r.range(0, TAU);
      mesh.rotation.x = Math.sin(r.range(0, TAU)) * 0.16;
      mesh.rotation.z = Math.cos(r.range(0, TAU)) * 0.18;
      mesh.renderOrder = 3;
      scene.add(mesh);
      shafts.push(mesh);
    }
  }

  // Suspended particulates — tiny bright flecks that drift in the current
  const N = 900;
  const ppos = new Float32Array(N * 3);
  const pseed = [];
  {
    const r = rng(777);
    for (let i = 0; i < N; i++) {
      ppos[i * 3] = r.range(-60, 60); ppos[i * 3 + 1] = r.range(0.5, waterY - 0.5); ppos[i * 3 + 2] = r.range(-60, 60);
      pseed.push({ s: r.range(0.2, 0.7), p: r.range(0, TAU) });
    }
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const pmat = new THREE.PointsMaterial({
    size: 0.11, sizeAttenuation: true, color: 0xcfeeea, map: shaftTex,
    transparent: true, opacity: 0.42, depthWrite: false, alphaTest: 0.01, fog: true, blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pgeo, pmat);
  particles.frustumCulled = false;
  scene.add(particles);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
  const state = {
    scene, camera, atmos, terrain, basin, shipMesh, waterY,
    name: 'ocean',
    time: 0,
    focus: new THREE.Vector3(0, 4.5, 0),
    update(dt) {
      this.time += dt;
      atmos.update(dt, camera);
      atmos.updateShadow(this.focus);
      surfaceMat.uniforms.uTime.value = this.time;
      for (const s of shafts) s.material.uniforms.uTime.value = this.time;
      // particulates drift and wrap within a box around the camera
      const P = pgeo.attributes.position;
      const cx = camera.position.x, cz = camera.position.z;
      for (let i = 0; i < N; i++) {
        const sd = pseed[i];
        let x = P.getX(i) + Math.sin(this.time * 0.2 * sd.s + sd.p) * dt * 0.35 + dt * 0.18;
        let z = P.getZ(i) + Math.cos(this.time * 0.17 * sd.s + sd.p) * dt * 0.28 - dt * 0.08;
        let y = P.getY(i) + Math.sin(this.time * 0.3 * sd.s + sd.p * 2.0) * dt * 0.12;
        if (x - cx > 30) x -= 60; else if (x - cx < -30) x += 60;
        if (z - cz > 30) z -= 60; else if (z - cz < -30) z += 60;
        if (y < 0.6) y = waterY - 0.6; else if (y > waterY - 0.4) y = 1.0;
        P.setXYZ(i, x, y, z);
      }
      P.needsUpdate = true;
      life.update(dt, camera, this.time);
      if (opts.onUpdate) opts.onUpdate(this, dt);
    },
    applyPreset(p) {
      camera.fov = p.fov ?? 52;
      camera.position.set(...p.pos);
      camera.lookAt(...p.look);
      camera.near = p.near ?? 0.1; camera.far = p.far ?? 400;
      camera.updateProjectionMatrix();
      this.focus.set(...(p.focus ?? p.look));
      if (p.fog !== undefined) scene.fog.density = p.fog;
    },
    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
  };

  state.applyPreset(oceanPresets[0]);
  return state;
}
