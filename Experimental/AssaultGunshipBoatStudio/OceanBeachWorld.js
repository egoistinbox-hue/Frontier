import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Dynamic Sunlit Deep-Blue Ocean & Coastal Assault Beachhead World
 * Matches the crisp sparkling sun-glint cobalt sea from the reference gunship photo,
 * transitioning smoothly onto a wide sandy assault beachhead with coastal fortifications!
 */

export const BEACH_START_Z = 148.0; // Surf line begins here; ship beaches cleanly around z = 158..182m

/**
 * Analytical Gerstner-inspired multi-wave ocean height (meters) for real ship pitch/roll/heave!
 */
export function getOceanHeight(x, z, time) {
  const beachCalm = THREE.MathUtils.clamp(1.0 - (z - 120.0) / 48.0, 0.12, 1.0);
  const w1 = Math.sin(x * 0.045 + z * 0.062 + time * 1.65) * 0.52;
  const w2 = Math.cos(x * 0.088 - z * 0.051 + time * 2.15) * 0.28;
  const w3 = Math.sin((x + z) * 0.135 - time * 2.85) * 0.14;
  return (w1 + w2 + w3) * beachCalm;
}

/**
 * Coastal beachhead & inland sand dune terrain heightfield!
 *   z < 138m  : deep open ocean floor (-14m)
 *   138..162m : sloping wet surf shoal (-3m -> 0.5m)
 *   162..260m : wide drivable assault beach + gentle coastal dunes + tactical ridge!
 */
export function getBeachHeight(x, z) {
  if (z < 126.0) return -14.0;
  if (z < 146.0) {
    const f = (z - 126.0) / 20.0;
    return THREE.MathUtils.lerp(-14.0, -2.2, f * f);
  }
  const t = Math.max(0, z - 146.0);
  // Gentle 1:11 assault beach slope rising smoothly out of the surf!
  const baseSlope = -2.2 + Math.min(t, 44.0) * 0.105 + Math.max(0, t - 44.0) * 0.045;
  // Flat central landing corridor (x in [-45, 45]) flanked by rolling coastal dunes
  const corridorFlat = THREE.MathUtils.smoothstep(Math.abs(x), 24.0, 65.0);
  const dunes = (Math.sin(x * 0.036) * Math.cos(z * 0.028) * 3.8 + Math.cos(x * 0.068 + z * 0.04) * 1.4) * corridorFlat * THREE.MathUtils.clamp((z - 165.0) / 35.0, 0, 1);
  return baseSlope + dunes;
}

/**
 * Linear-lit Sparkling Deep-Cobalt Ocean Shader with Gerstner Wave Normals,
 * Fresnel sky reflection, sun-glitter specular shimmer, and animated shoreline surf foam!
 */
function createSunlitOceanMesh() {
  const geo = new THREE.PlaneGeometry(1400, 1400, 180, 180);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:   { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
      uShipPos: { value: new THREE.Vector3(0, 0, 0) },
      uShipYaw: { value: 0 },
      uShipSpeed: { value: 0 }
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float x = wp.x;
        float z = wp.z;
        float calm = clamp(1.0 - (z - 120.0) / 48.0, 0.12, 1.0);

        float p1 = x * 0.045 + z * 0.062 + uTime * 1.65;
        float p2 = x * 0.088 - z * 0.051 + uTime * 2.15;
        float p3 = (x + z) * 0.135 - uTime * 2.85;

        float h = (sin(p1) * 0.52 + cos(p2) * 0.28 + sin(p3) * 0.14) * calm;
        float dhdx = (cos(p1) * 0.52 * 0.045 - sin(p2) * 0.28 * 0.088 + cos(p3) * 0.14 * 0.135) * calm;
        float dhdz = (cos(p1) * 0.52 * 0.062 + sin(p2) * 0.28 * 0.051 + cos(p3) * 0.14 * 0.135) * calm;

        wp.y += h;
        vWorldPos = wp.xyz;
        vNormal = normalize(vec3(-dhdx * 2.4, 1.0, -dhdz * 2.4));
        vWaveCrest = clamp((h + 0.35) * 0.9, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShipPos;
      uniform float uShipYaw;
      uniform float uShipSpeed;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Multi-scale crisp capillary ocean chop ripples (recreates reference photo's sparkling sea!)
        vec2 uv1 = vWorldPos.xz * 0.36 + vec2(uTime * 0.45, -uTime * 0.32);
        vec2 uv2 = vWorldPos.xz * 0.95 + vec2(-uTime * 0.65, uTime * 0.52);
        float r1 = noise2(uv1) - 0.5;
        float r2 = noise2(uv2) - 0.5;
        vec3 N = normalize(vNormal + vec3((r1 * 0.28 + r2 * 0.18), 0.0, (r2 * 0.28 - r1 * 0.18)));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        vec3 deepWater    = vec3(0.035, 0.115, 0.235);
        vec3 shallowWater = vec3(0.07, 0.34, 0.45);
        vec3 skyReflect   = vec3(0.55, 0.74, 0.94);

        float shallowMask = smoothstep(115.0, 162.0, vWorldPos.z);
        vec3 baseCol = mix(deepWater, shallowWater, shallowMask * 0.85);
        vec3 col = mix(baseCol, skyReflect, clamp(fresnel * 0.78, 0.0, 0.82));

        // Sparkling solar glitter specular path across the wave facets!
        vec3 H = normalize(uSunDir + V);
        float specBroad = pow(max(dot(N, H), 0.0), 48.0) * 0.42;
        float specGlint = pow(max(dot(N, H), 0.0), 340.0) * 2.2;
        col += vec3(1.0, 0.96, 0.86) * (specBroad + specGlint);

        // Dynamic V-wake & roaring white stern hydro-jet foam behind the stealth gunship!
        vec2 rel = vWorldPos.xz - uShipPos.xz;
        float cy = cos(uShipYaw), sy = sin(uShipYaw);
        float localZ = rel.x * sy + rel.y * cy;  // +forward, -aft
        float localX = rel.x * cy - rel.y * sy;  // +starboard, -port

        float spdNorm = clamp(abs(uShipSpeed) / 14.0, 0.0, 1.0);
        float foamNoise = noise2(vWorldPos.xz * 0.52 + vec2(0.0, -uTime * 2.2));
        float wakeFoam = 0.0;

        if (localZ < 6.2 && localZ > -42.0 && spdNorm > 0.04) {
          float distBack = max(0.0, 5.8 - localZ);
          float vArmX = 1.9 + distBack * 0.24;
          float armBand = exp(-pow((abs(localX) - vArmX) / (1.1 + distBack * 0.05), 2.0));
          float sternJet = (localZ < -4.5)
            ? exp(-pow(abs(localX) / (1.8 + distBack * 0.035), 2.0)) * 0.95
            : 0.0;
          float fadeBack = smoothstep(46.0, 4.0, distBack);
          wakeFoam = clamp((armBand * 0.88 + sternJet) * fadeBack * spdNorm * (0.65 + foamNoise * 0.65), 0.0, 1.0);
        }

        // Animated shoreline breaking surf foam where ocean meets beach!
        float surfDist = abs(vWorldPos.z - 157.0 - sin(vWorldPos.x * 0.08 + uTime * 1.4) * 2.8);
        float surfFoam = exp(-surfDist * surfDist * 0.065) * (0.45 + 0.55 * sin(uTime * 2.4 - vWorldPos.z * 0.45 + foamNoise * 3.0));
        float totalFoam = clamp(wakeFoam + max(0.0, surfFoam) * 0.72, 0.0, 1.0);

        col = mix(col, vec3(0.94, 0.97, 1.0), totalFoam * 0.92);

        // Distance horizon haze blend
        float distCam = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(260.0, 920.0, distCam);
        col = mix(col, vec3(0.68, 0.83, 0.96), fogF);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, 80);
  return mesh;
}

export class OceanBeachWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'OceanBeachWorld';
    scene.add(this.root);

    // 1. Atmospheric Sky Dome (crisp maritime blue -> sunlit horizon haze + glowing Sun)
    const skyGeo = new THREE.SphereGeometry(1400, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 uSunDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 zenith  = vec3(0.14, 0.39, 0.76);
          vec3 horizon = vec3(0.76, 0.88, 0.97);
          vec3 col = mix(horizon, zenith, pow(h, 0.52));
          float s = max(dot(d, uSunDir), 0.0);
          col += vec3(1.0, 0.92, 0.76) * pow(s, 14.0) * 0.38;
          col += vec3(1.0, 0.99, 0.92) * smoothstep(0.996, 0.9992, s) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(this.skyDome);

    // 2. Dynamic Sparkling 3D Ocean Mesh
    this.ocean = createSunlitOceanMesh();
    this.root.add(this.ocean);

    // 3. Sculpted Coastal Assault Beachhead & Dunes
    const beachGeo = new THREE.PlaneGeometry(520, 260, 110, 72);
    beachGeo.rotateX(-Math.PI * 0.5);
    const bPos = beachGeo.attributes.position;
    const bCols = new Float32Array(bPos.count * 3);
    const cWetSand = new THREE.Color(0x8e7958);
    const cDrySand = new THREE.Color(0xd9c297);
    const cGrass   = new THREE.Color(0x5d7845);
    const tmp = new THREE.Color();

    for (let i = 0; i < bPos.count; i++) {
      const wx = bPos.getX(i);
      const wz = bPos.getZ(i) + 245.0; // spans z = 115m .. 375m
      const h = getBeachHeight(wx, wz);
      bPos.setY(i, h);
      if (h < 0.85) tmp.copy(cWetSand);
      else if (h < 4.2) tmp.copy(cWetSand).lerp(cDrySand, (h - 0.85) / 3.35);
      else tmp.copy(cDrySand).lerp(cGrass, Math.min(1, (h - 4.2) / 4.0));
      bCols[i * 3] = tmp.r;
      bCols[i * 3 + 1] = tmp.g;
      bCols[i * 3 + 2] = tmp.b;
    }
    beachGeo.setAttribute('color', new THREE.BufferAttribute(bCols, 3));
    beachGeo.computeVertexNormals();
    const beachMesh = new THREE.Mesh(
      beachGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.02 })
    );
    beachMesh.position.z = 245.0;
    beachMesh.receiveShadow = true;
    this.root.add(beachMesh);

    // 4. Coastal Assault Beachhead Landmarks (Landing Zone Markers, Steel Hedgehogs & Coastal Bunkers!)
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x7c8082, roughness: 0.88 });
    const steelMat    = new THREE.MeshStandardMaterial({ color: 0x45494d, roughness: 0.55, metalness: 0.65 });
    const beaconMat   = new THREE.MeshStandardMaterial({ color: 0xff8c22, emissive: 0xff5a00, emissiveIntensity: 0.65, roughness: 0.4 });

    // Glowing beach landing corridor chevron markers guiding the bow onto the beach!
    this.beacons = [];
    for (const bx of [-16, 16]) {
      for (const bz of [174, 198, 224]) {
        const by = getBeachHeight(bx, bz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.2, 8), steelMat);
        post.position.set(bx, by + 1.6, bz);
        this.root.add(post);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), beaconMat);
        lamp.position.set(bx, by + 3.4, bz);
        this.root.add(lamp);
        this.beacons.push(lamp);
      }
    }

    // Coastal concrete bunker pillboxes on the flanks (keeping the central landing zone wide open!)
    for (const [cx, cz, ry] of [[-48, 222, 0.22], [52, 228, -0.25], [-92, 245, 0.35], [88, 242, -0.30]]) {
      const cy = getBeachHeight(cx, cz);
      const bunker = new THREE.Group();
      bunker.position.set(cx, cy, cz);
      bunker.rotation.y = ry;
      const body = new THREE.Mesh(new THREE.BoxGeometry(12.5, 4.4, 8.6), concreteMat);
      body.position.y = 2.0;
      body.castShadow = true;
      body.receiveShadow = true;
      bunker.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.9, 9.8), concreteMat);
      roof.position.y = 4.4;
      bunker.add(roof);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 1.2), new THREE.MeshStandardMaterial({ color: 0x101317, roughness: 0.95 }));
      slit.position.set(0, 2.8, -4.0);
      bunker.add(slit);
      this.root.add(bunker);
    }

    // Steel beach Czech hedgehogs flanking the landing corridor
    const beamGeo = new THREE.BoxGeometry(0.24, 2.8, 0.24);
    for (const [hx, hz] of [[-28, 178], [-38, 184], [-46, 176], [28, 180], [39, 186], [48, 175]]) {
      const hy = getBeachHeight(hx, hz);
      const hh = new THREE.Group();
      hh.position.set(hx, hy + 0.95, hz);
      for (const rot of [[0.65, 0, 0.65], [-0.65, 0, 0.65], [0, 0.65, -0.65]]) {
        const b = new THREE.Mesh(beamGeo, steelMat);
        b.rotation.set(rot[0], rot[1], rot[2]);
        b.castShadow = true;
        hh.add(b);
      }
      this.root.add(hh);
    }

    // 5. Dynamic 3D Bow Spray Particles kicked up while slicing across the waves!
    this.sprayParticles = [];
    const sprayGeo = new THREE.SphereGeometry(0.48, 6, 5);
    const sprayMat = new THREE.MeshBasicMaterial({ color: 0xf0f8ff, transparent: true, opacity: 0.68 });
    this.sprayGroup = new THREE.Group();
    scene.add(this.sprayGroup);
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(sprayGeo, sprayMat);
      m.visible = false;
      this.sprayGroup.add(m);
      this.sprayParticles.push({
        mesh: m,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: (i / 44),
        side: i % 2 === 0 ? -1 : 1
      });
    }
  }

  update(time, dt, focusPos, shipPos, shipYaw, shipSpeed) {
    if (this.skyDome && focusPos) {
      this.skyDome.position.set(focusPos.x, 0, focusPos.z);
    }
    this.ocean.material.uniforms.uTime.value = time;
    if (shipPos) {
      this.ocean.material.uniforms.uShipPos.value.copy(shipPos);
      this.ocean.material.uniforms.uShipYaw.value = shipYaw;
      this.ocean.material.uniforms.uShipSpeed.value = shipSpeed;
    }

    // Update pulsing beach landing beacons
    for (let i = 0; i < this.beacons.length; i++) {
      this.beacons[i].scale.setScalar(0.92 + Math.sin(time * 4.5 + i) * 0.16);
    }

    // Update roaring 3D bow wave spray & stern rooster-tail spray particles!
    const spdAbs = Math.abs(shipSpeed || 0);
    const fx = Math.sin(shipYaw || 0), fz = Math.cos(shipYaw || 0);
    const rx = fz, rz = -fx;

    for (let i = 0; i < this.sprayParticles.length; i++) {
      const sp = this.sprayParticles[i];
      sp.life -= dt * (1.2 + spdAbs * 0.08);
      if (sp.life <= 0) {
        if (spdAbs > 2.2 && shipPos) {
          sp.life = 0.6 + ((i * 37) % 100) / 140;
          const isStern = i >= 26;
          const zOff = isStern ? -5.9 : (3.4 - (i % 7) * 0.75);
          const xOff = sp.side * (isStern ? (0.85 + (i % 3) * 0.35) : (1.55 + (i % 4) * 0.28));
          sp.pos.set(
            shipPos.x + fx * zOff + rx * xOff,
            Math.max(0.2, shipPos.y + 0.35),
            shipPos.z + fz * zOff + rz * xOff
          );
          sp.vel.set(
            rx * sp.side * (3.2 + spdAbs * 0.25) - fx * (isStern ? spdAbs * 0.7 : spdAbs * 0.15),
            2.4 + spdAbs * 0.18,
            rz * sp.side * (3.2 + spdAbs * 0.25) - fz * (isStern ? spdAbs * 0.7 : spdAbs * 0.15)
          );
          sp.mesh.visible = true;
        } else {
          sp.mesh.visible = false;
        }
      } else if (sp.mesh.visible) {
        sp.vel.y -= 9.5 * dt;
        sp.pos.addScaledVector(sp.vel, dt);
        sp.mesh.position.copy(sp.pos);
        const s = 0.5 + (1.0 - sp.life) * 2.2;
        sp.mesh.scale.set(s, s * 0.65, s);
      }
    }
  }
}
