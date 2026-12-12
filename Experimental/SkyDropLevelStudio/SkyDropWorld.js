import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { VolumetricCloudSystem } from './VolumetricClouds.js';

/**
 * Realistic High-Altitude Linear HDR Atmospheric Sky Dome
 * (Rayleigh cobalt zenith -> crisp horizon haze -> HDR glowing Sun disk!).
 */
function createAtmosphericSkyDome() {
  const skyGeo = new THREE.SphereGeometry(2800, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, 0.35).normalize() },
      uCloudWash: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 uSunDir;
      uniform float uCloudWash;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.35, 1.0);
        // Linear HDR Rayleigh sky palette (matched to ACES Filmic composite pass)
        vec3 zenith  = vec3(0.035, 0.145, 0.52);
        vec3 midSky  = vec3(0.16, 0.42, 0.82);
        vec3 horizon = vec3(0.68, 0.82, 0.96);
        vec3 below   = vec3(0.08, 0.24, 0.42);

        vec3 col = h >= 0.0
          ? mix(horizon, mix(midSky, zenith, pow(h, 0.62)), pow(h, 0.38))
          : mix(horizon, below, clamp(-h * 3.0, 0.0, 1.0));

        // Warm Mie solar aureole & crisp HDR sun disk
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.15, 0.85, 0.52) * pow(sunDot, 10.0) * 0.42;
        col += vec3(4.2, 3.7, 2.8) * smoothstep(0.9972, 0.9994, sunDot);

        // Subtle atmospheric wash when buried deep inside a volumetric cumulus core
        col = mix(col, vec3(0.84, 0.90, 0.96), uCloudWash * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

/**
 * Sky-Drop Island Terrain Heightfield (flat runway + sandy beachhead + rolling hills + cliff plateau).
 */
export function getIslandHeight(x, z) {
  const distFromCenter = Math.hypot(x, z);
  if (distFromCenter > 265) return -1.8;

  const shoreMask = THREE.MathUtils.smoothstep(265, 210, distFromCenter);
  const runwayMask =
    THREE.MathUtils.smoothstep(64, 34, Math.abs(x)) *
    THREE.MathUtils.smoothstep(155, 115, Math.abs(z));

  const hills =
    (Math.sin(x * 0.021) * Math.cos(z * 0.018) * 15.0 +
      Math.cos(x * 0.042 - z * 0.030) * 6.8 +
      11.0) * (1.0 - runwayMask * 0.96);

  const rawH = Math.max(0.2, hills) * shoreMask;
  return THREE.MathUtils.lerp(-1.5, rawH, shoreMask) * (1.0 - runwayMask) + runwayMask * 0.0;
}

/**
 * COLOSSAL MULTI-LANE HEAVY ASSAULT SUPER-LIFTER CARGO PLANE (C-5 Galaxy / An-225 Scale!)
 *   - 16.5 m wide x 48 m long x 8.8 m tall dual-lane armored cargo hold (fits 6+ vehicles in side-by-side lanes!)
 *   - 96 m wingspan with 6 spinning heavy turboprop/turbofan nacelles & towering T-tail
 *   - Massive 15.4 m-wide multi-piston hydraulic assault ramp so an entire squad drives out together!
 */
export class DrivableCargoPlane {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'SuperLifterCargoPlane';
    scene.add(this.root);

    const extMat     = new THREE.MeshStandardMaterial({ color: 0x626e78, roughness: 0.62, metalness: 0.36 });
    const darkMat    = new THREE.MeshStandardMaterial({ color: 0x262d34, roughness: 0.56, metalness: 0.58 });
    const bayWallMat = new THREE.MeshStandardMaterial({ color: 0x363f48, roughness: 0.76, metalness: 0.38 });
    const deckMat    = new THREE.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.86, metalness: 0.44 });
    const ribMat     = new THREE.MeshStandardMaterial({ color: 0x525d68, roughness: 0.62, metalness: 0.50 });
    const stripeMat  = new THREE.MeshBasicMaterial({ color: 0xf6bc34 });
    const catwalkMat = new THREE.MeshStandardMaterial({ color: 0x444e57, roughness: 0.72, metalness: 0.55 });

    // Local frame: Nose at -Z, colossal OPEN REAR ASSAULT RAMP at +Z!
    this.bayWidth  = 16.4;
    this.bayLength = 46.0;
    this.bayHeight = 8.6;
    this.rampHingeZ = 19.0;
    this.rampLength = 13.5;

    // 1. Massive Ribbed Steel Multi-Lane Cargo Floor Deck (z = -27 to z = +19)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(this.bayWidth, 0.85, this.bayLength), deckMat);
    floor.position.set(0, -0.425, -4.0);
    floor.receiveShadow = true;
    this.root.add(floor);

    // 3 Parallel Vehicle Launch Lanes (Left Lane x=-4.6, Center Player Lane x=0, Right Lane x=+4.6!)
    for (const laneEdgeX of [-6.8, -2.3, 2.3, 6.8]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, this.bayLength - 2.0), stripeMat);
      strip.position.set(laneEdgeX, 0.02, -4.0);
      this.root.add(strip);
    }

    // Recessed floor tie-down tracks along all 3 lanes
    for (const lx of [-4.6, 0, 4.6]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, this.bayLength - 3.0), ribMat);
      track.position.set(lx, 0.015, -4.0);
      this.root.add(track);
    }

    // 2. Cavernous Armored Fuselage Walls, Upper Catwalks, Heavy Structural Arch Frames & Jump Lights!
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.95, this.bayHeight, this.bayLength), bayWallMat);
      sideWall.position.set(side * (this.bayWidth * 0.5 + 0.48), this.bayHeight * 0.5, -4.0);
      this.root.add(sideWall);

      const extShell = new THREE.Mesh(new THREE.BoxGeometry(1.1, this.bayHeight + 1.4, this.bayLength + 8), extMat);
      extShell.position.set(side * (this.bayWidth * 0.5 + 1.45), this.bayHeight * 0.5, -5.0);
      this.root.add(extShell);

      // Upper crew catwalk galleries running along both interior cargo walls
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, this.bayLength - 4), catwalkMat);
      catwalk.position.set(side * (this.bayWidth * 0.5 - 0.7), 5.6, -4.0);
      this.root.add(catwalk);

      // Heavy landing-gear exterior sponsons
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 22.0), extMat);
      sponson.position.set(side * (this.bayWidth * 0.5 + 2.4), 1.4, -2.0);
      this.root.add(sponson);
    }

    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(this.bayWidth + 4.2, 1.1, this.bayLength + 4), extMat);
    ceiling.position.set(0, this.bayHeight + 0.55, -4.0);
    this.root.add(ceiling);

    // Upper flight-deck hump over forward cabin (iconic C-5 Galaxy / An-225 silhouette!)
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.2, 24.0), extMat);
    upperDeck.position.set(0, this.bayHeight + 2.8, -19.0);
    this.root.add(upperDeck);

    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(this.bayWidth + 2.0, this.bayHeight + 1.2, 1.8), darkMat);
    bulkhead.position.set(0, this.bayHeight * 0.5, -27.2);
    this.root.add(bulkhead);

    // Overhead structural ring-frame ribs, dual gantry crane rails & glowing jump-master light strips!
    this.jumpLightMat = new THREE.MeshBasicMaterial({ color: 0x3cff72 });
    for (let rz = -24; rz <= 16; rz += 4.0) {
      for (const side of [-1, 1]) {
        const vRib = new THREE.Mesh(new THREE.BoxGeometry(0.45, this.bayHeight - 0.2, 0.55), ribMat);
        vRib.position.set(side * (this.bayWidth * 0.5 - 0.18), this.bayHeight * 0.5, rz);
        this.root.add(vRib);
      }
      const tRib = new THREE.Mesh(new THREE.BoxGeometry(this.bayWidth, 0.48, 0.55), ribMat);
      tRib.position.set(0, this.bayHeight - 0.24, rz);
      this.root.add(tRib);

      for (const lx of [-4.5, 4.5]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.45), this.jumpLightMat);
        lamp.position.set(lx, this.bayHeight - 0.54, rz);
        this.root.add(lamp);
      }
    }

    // Two interior cargo hold lights illuminating the entire squadron inside!
    this.bayLights = [];
    for (const lz of [-10, 10]) {
      const pt = new THREE.PointLight(0x90ffb8, 45, 42);
      pt.position.set(0, 7.2, lz);
      this.root.add(pt);
      this.bayLights.push(pt);
    }

    // 3. Colossal Nose Cone, 96m Swept Wings, 6 Heavy Turboprop Nacelles & Towering T-Tail!
    const nose = new THREE.Mesh(new THREE.ConeGeometry(8.5, 22.0, 14), extMat);
    nose.rotation.x = -Math.PI * 0.5;
    nose.position.set(0, 4.4, -39.0);
    this.root.add(nose);

    const tailRoof = new THREE.Mesh(new THREE.BoxGeometry(16.0, 3.2, 18.0), extMat);
    tailRoof.position.set(0, this.bayHeight + 2.6, 26.5);
    tailRoof.rotation.x = 0.24;
    this.root.add(tailRoof);

    const vStab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 19.5, 12.5), extMat);
    vStab.position.set(0, this.bayHeight + 11.5, 31.0);
    vStab.rotation.x = 0.28;
    this.root.add(vStab);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(34.0, 1.0, 6.8), extMat);
    hStab.position.set(0, this.bayHeight + 20.5, 34.5);
    this.root.add(hStab);

    this.props = [];
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(42.0, 1.65, 10.5), extMat);
      wing.position.set(side * 27.5, this.bayHeight + 0.5, -8.0);
      wing.rotation.y = side * 0.16;
      wing.rotation.z = side * -0.04;
      this.root.add(wing);

      // 3 Massive Under-Wing Engine Nacelles per side (6 total — Antonov An-225 Super-Lifter!)
      for (const px of [15.5, 27.0, 38.5]) {
        const pz = -9.0 + (px - 15.5) * 0.16;
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 9.2, 12), darkMat);
        pod.rotation.x = Math.PI * 0.5;
        pod.position.set(side * px, this.bayHeight - 1.8, pz);
        this.root.add(pod);

        const hub = new THREE.Group();
        hub.position.set(side * px, this.bayHeight - 1.8, pz - 4.8);
        for (let b = 0; b < 6; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 0.14), darkMat);
          const a = (b / 6) * Math.PI * 2;
          blade.position.set(Math.cos(a) * 2.15, Math.sin(a) * 2.15, 0);
          blade.rotation.z = a + Math.PI * 0.5;
          hub.add(blade);
        }
        this.root.add(hub);
        this.props.push(hub);
      }
    }

    // 4. COLOSSAL 15.4m-WIDE MULTI-PISTON HYDRAULIC REAR ASSAULT RAMP!
    this.rampPivot = new THREE.Group();
    this.rampPivot.position.set(0, 0.0, this.rampHingeZ);
    const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(this.bayWidth - 0.5, 0.65, this.rampLength), deckMat);
    rampPlate.position.set(0, -0.325, this.rampLength * 0.5);
    rampPlate.receiveShadow = true;
    this.rampPivot.add(rampPlate);

    for (const laneEdgeX of [-6.8, -2.3, 2.3, 6.8]) {
      const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, this.rampLength - 0.6), stripeMat);
      rStripe.position.set(laneEdgeX, 0.02, this.rampLength * 0.5);
      this.rampPivot.add(rStripe);
    }
    // Side armored ramp guard curbs
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, this.rampLength), ribMat);
      curb.position.set(side * (this.bayWidth * 0.5 - 0.55), 0.45, this.rampLength * 0.5);
      this.rampPivot.add(curb);
    }
    this.root.add(this.rampPivot);

    this.altitude = 920.0;
    this.pos = new THREE.Vector3(0, this.altitude, -220);
    this.cruiseSpeed = 24.0;
    this.rampOpenTarget = 1.0;
    this.rampOpen = 1.0;
    this.root.position.copy(this.pos);
  }

  toggleRamp() {
    this.rampOpenTarget = this.rampOpenTarget > 0.5 ? 0.0 : 1.0;
  }

  resetForNewDrop() {
    this.pos.set(0, this.altitude, -220);
    this.rampOpenTarget = 1.0;
    this.rampOpen = 1.0;
    this.root.position.copy(this.pos);
    this.root.rotation.set(0, 0, 0);
  }

  getLocalFloorY(localZ) {
    if (localZ <= this.rampHingeZ) return 0.0;
    const rampAngle = THREE.MathUtils.lerp(-1.05, 0.24, this.rampOpen);
    return -(localZ - this.rampHingeZ) * Math.sin(rampAngle);
  }

  update(time, dt) {
    this.pos.z -= this.cruiseSpeed * dt;
    if (this.pos.z < -620) this.pos.z = 260;

    const swayY = Math.sin(time * 0.95) * 0.42;
    const roll = Math.sin(time * 0.65) * 0.02;
    this.root.position.set(this.pos.x, this.pos.y + swayY, this.pos.z);
    this.root.rotation.set(0, 0, roll);

    this.rampOpen = THREE.MathUtils.lerp(this.rampOpen, this.rampOpenTarget, Math.min(1, dt * 3.2));
    this.rampPivot.rotation.x = THREE.MathUtils.lerp(-1.05, 0.24, this.rampOpen);

    const isGreen = this.rampOpen > 0.75;
    this.jumpLightMat.color.setHex(isGreen ? 0x38ff72 : 0xff5a2a);
    for (const pt of this.bayLights) pt.color.setHex(isGreen ? 0x90ffb8 : 0xff8c42);
    for (const p of this.props) p.rotation.z += dt * 34.0;
  }
}

/**
 * SKY-DROP LEVEL WORLD:
 *   - Custom GLSL Rayleigh/Mie High-Altitude Sky Dome + Glowing Sun
 *   - Realistic Multi-Layer Lit Cauliflower Cumulus Cloud Sea (`createRealisticCloudMaterial`, ZERO polygons!)
 *   - Sunlit Coastal Island + Runway + 3 Glowing Drop-Zone Bullseyes + 3D Air-Rush Wind Streaks!
 */
export class SkyDropWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'SkyDropWorld';
    scene.add(this.root);

    // 1. High-Altitude Atmospheric Sky Dome
    this.skyDome = createAtmosphericSkyDome();
    scene.add(this.skyDome);

    // 2. Sunlit Turquoise Ocean
    const oceanGeo = new THREE.PlaneGeometry(3800, 3800, 16, 16);
    oceanGeo.rotateX(-Math.PI * 0.5);
    const ocean = new THREE.Mesh(
      oceanGeo,
      new THREE.MeshStandardMaterial({ color: 0x1b6886, roughness: 0.34, metalness: 0.28 })
    );
    ocean.position.y = -1.2;
    ocean.receiveShadow = true;
    this.root.add(ocean);

    // 3. Sculpted Vertex-Colored Coastal Assault Island (560m x 560m)
    const islGeo = new THREE.PlaneGeometry(560, 560, 96, 96);
    islGeo.rotateX(-Math.PI * 0.5);
    const pos = islGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xdcc79c);
    const cGrass = new THREE.Color(0x4f7842);
    const cRock = new THREE.Color(0x6e6a62);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = getIslandHeight(x, z);
      pos.setY(i, y);
      if (y < 1.5) tmp.copy(cSand);
      else if (y < 11.0) tmp.copy(cGrass).lerp(cSand, Math.max(0, 1.0 - (y - 1.5) / 5.0));
      else tmp.copy(cGrass).lerp(cRock, Math.min(1, (y - 11.0) / 10.0));
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    islGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    islGeo.computeVertexNormals();
    const islMesh = new THREE.Mesh(islGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90, metalness: 0.02 }));
    islMesh.receiveShadow = true;
    this.root.add(islMesh);

    // Central Airstrip Runway
    const runway = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.22, 240),
      new THREE.MeshStandardMaterial({ color: 0x363b40, roughness: 0.88 })
    );
    runway.position.set(0, 0.08, 0);
    runway.receiveShadow = true;
    this.root.add(runway);

    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf4f0d8 });
    for (let rz = -104; rz <= 104; rz += 16) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 8.5), dashMat);
      dash.position.set(0, 0.22, rz);
      this.root.add(dash);
    }

    // 4. Three Glowing Sky-Drop Landing Zone Bullseye Targets
    this.dropZones = [
      { name: 'DZ-ALPHA (Runway Center)', x: 0, z: 20, radius: 22, color: 0x36ff9a },
      { name: 'DZ-BRAVO (South Beachhead)', x: -68, z: 124, radius: 24, color: 0xffb836 },
      { name: 'DZ-CHARLIE (East Ridge Pad)', x: 102, z: -48, radius: 20, color: 0x4ad8ff }
    ];
    this.dzBeacons = [];
    for (const dz of this.dropZones) {
      const y = Math.max(0.26, getIslandHeight(dz.x, dz.z) + 0.26);
      const grp = new THREE.Group();
      grp.position.set(dz.x, y, dz.z);

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(dz.radius - 2.2, dz.radius, 36),
        new THREE.MeshBasicMaterial({ color: dz.color, side: THREE.DoubleSide })
      );
      outerRing.rotation.x = -Math.PI * 0.5;
      grp.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(dz.radius * 0.35, dz.radius * 0.48, 28),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      innerRing.rotation.x = -Math.PI * 0.5;
      grp.add(innerRing);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 3.8, 180, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: dz.color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 90;
      grp.add(beam);

      this.root.add(grp);
      this.dzBeacons.push(beam);
    }

    // 5. TRUE REAL-TIME WEBGL2 3D RAYMARCHED VOLUMETRIC CLOUDS (ZERO sprites, ZERO billboards!)
    // Continuous 3D Perlin-Worley + Worley erosion fields raymarched with exact scene depth occlusion!
    this.volumetricClouds = new VolumetricCloudSystem();
    this.lastSimTime = 0;

    let seed = 9182;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 6. HIGH-SPEED 3D AIR-RUSH WIND STREAKS
    this.windStreaks = [];
    const streakGeo = new THREE.CylinderGeometry(0.032, 0.032, 9.5, 4);
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 });
    this.windGroup = new THREE.Group();
    scene.add(this.windGroup);
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(streakGeo, streakMat);
      const ang = (i / 42) * Math.PI * 2;
      const rad = 5.5 + (i % 7) * 2.8;
      const offY = (rand() - 0.5) * 44;
      m.position.set(Math.cos(ang) * rad, offY, Math.sin(ang) * rad);
      this.windGroup.add(m);
      this.windStreaks.push({ mesh: m, baseX: Math.cos(ang) * rad, baseZ: Math.sin(ang) * rad, y: offY, speedMul: 0.7 + (i % 5) * 0.25 });
    }
  }

  sampleCloudDensity(pos) {
    return this.volumetricClouds.sampleCloudDensity(pos, this.lastSimTime);
  }

  update(time, dt, vehiclePos, vehicleVel, cloudWash = 0) {
    this.lastSimTime = time;
    if (this.skyDome && vehiclePos) {
      this.skyDome.position.copy(vehiclePos);
      this.skyDome.material.uniforms.uCloudWash.value = cloudWash;
    }
    for (let i = 0; i < this.dzBeacons.length; i++) {
      this.dzBeacons[i].material.opacity = 0.11 + Math.sin(time * 2.5 + i) * 0.04;
    }

    if (vehiclePos && vehicleVel) {
      const spd = vehicleVel.length();
      const showStreaks = vehiclePos.y > 4.0 && spd > 18.0;
      this.windGroup.visible = showStreaks;
      if (showStreaks) {
        this.windGroup.position.copy(vehiclePos);
        const dir = vehicleVel.clone().normalize();
        this.windGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.negate());
        const intensity = THREE.MathUtils.clamp((spd - 18.0) / 60.0, 0.1, 1.0);
        for (const ws of this.windStreaks) {
          ws.y += spd * ws.speedMul * 1.35 * dt;
          if (ws.y > 24) ws.y = -24;
          ws.mesh.position.set(ws.baseX, ws.y, ws.baseZ);
          ws.mesh.scale.set(1, 0.45 + intensity * 1.65, 1);
        }
      }
    }
  }
}
