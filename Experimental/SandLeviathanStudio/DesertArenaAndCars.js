// DesertArenaAndCars.js — Sunlit Rolling Desert Dunes, Sandstone Canyon Entrance Gorge,
// Drive-Under-Arcs Convoy Road, Playable Hero Scout Car, Seismic Tremor Wake & Sand VFX

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const CANYON_GATE = {
  centerX: 0,
  centerZ: -74,
  westPillarX: -20.5,
  westPillarZ: -72,
  westPillarRadius: 9.2,
  westPillarHeight: 44,
  eastCliffX: 23.0,
  eastCliffZ: -72,
  gatekeeperX: 11.5,
  gatekeeperZ: -68,
};

export function sampleDesertHeight(x, z) {
  const r = Math.hypot(x, z);
  // Keep central basin + north canyon entrance road smoothly drivable!
  const onCanyonRoad = Math.exp(-Math.pow(x / 18.0, 2)) * THREE.MathUtils.smoothstep(z, -118, -95) * (1.0 - THREE.MathUtils.smoothstep(z, 62, 88));
  const basinMask = THREE.MathUtils.smoothstep(r, 42, 140) * (1.0 - onCanyonRoad * 0.85);
  const gentleRoll = (Math.sin(x * 0.036) * Math.cos(z * 0.032) * 1.1 + Math.sin((x + z) * 0.020) * 0.65) * (1.0 - onCanyonRoad * 0.6);
  const outerDunes = (Math.sin(x * 0.024 + 0.9) * Math.cos(z * 0.022 - 0.5) * 7.8 + Math.abs(Math.sin(x * 0.016 - z * 0.014)) * 6.5) * basinMask;
  return gentleRoll + outerDunes;
}

export class DesertDuneWorld {
  constructor(scene) {
    this.scene = scene;
    this.arenaRadius = 72;

    this._buildSkyAndLighting();
    this._buildDuneTerrain();
    this._buildCanyonEntranceGorge();
    this._buildDesertMesasAndProps();
    this._buildCratersAndVFX();
  }

  _buildSkyAndLighting() {
    // Slightly rich golden-dusk desert contrast so Leviathan face headlights & glowing beams POP dramatically!
    this.scene.background = new THREE.Color(0xc99c6e);
    this.scene.fog = new THREE.FogExp2(0xc49568, 0.0036);

    const hemi = new THREE.HemisphereLight(0xffdfb8, 0x7a4220, 0.92);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(0xffe9ba, 2.25);
    this.sun.position.set(72, 82, 48);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 15;
    this.sun.shadow.camera.far = 290;
    const d = 115;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);

    const rim = new THREE.DirectionalLight(0xff9b4a, 0.55);
    rim.position.set(-75, 24, -65);
    this.scene.add(rim);
  }

  _buildDuneTerrain() {
    const size = 440;
    const segs = 120;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(0xbf7a42);
    const cMid = new THREE.Color(0xd99655);
    const cCrest = new THREE.Color(0xebb36e);
    const cRoad = new THREE.Color(0x9e6338);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = sampleDesertHeight(x, z);
      pos.setY(i, y);

      const r = Math.hypot(x, z);
      const onRing = Math.exp(-Math.pow((r - 44) / 6.5, 2));
      // Straight packed canyon pass highway running along x = 0 from z = +55 through the Giant Arch corridor into the Canyon Entrance (z = -110)!
      const onCanyonHwy = Math.exp(-Math.pow(x / 7.5, 2)) * (z < 58 && z > -120 ? 1.0 : 0.0);
      const roadBlend = Math.min(1, Math.max(onRing * 0.45, onCanyonHwy * 0.65));

      const hNorm = THREE.MathUtils.clamp((y + 2.0) / 11.0, 0, 1);
      tmp.copy(cLow).lerp(cMid, Math.min(1, hNorm * 1.4)).lerp(cCrest, Math.max(0, hNorm - 0.5) * 1.4);
      tmp.lerp(cRoad, roadBlend);
      colors[i * 3 + 0] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.terrainMesh = new THREE.Mesh(geo, mat);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
  }

  _buildCanyonEntranceGorge() {
    // Dramatic Red-Rock Sandstone Canyon Entrance at z ≈ -74 where TWO Guardian Leviathans wait for players!
    const rockMain = new THREE.MeshStandardMaterial({ color: 0xa6522e, flatShading: true, roughness: 0.88 });
    const rockDark = new THREE.MeshStandardMaterial({ color: 0x7d3b20, flatShading: true, roughness: 0.90 });
    const rockCap = new THREE.MeshStandardMaterial({ color: 0xc97442, flatShading: true, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, flatShading: true, roughness: 0.6, metalness: 0.45 });
    const warnMat = new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3c00, emissiveIntensity: 1.8 });

    // 1. WEST CANYON PILLAR — tall sculpted cylindrical sandstone spire that Guardian B WRAPS AROUND!
    const wpY = sampleDesertHeight(CANYON_GATE.westPillarX, CANYON_GATE.westPillarZ);
    const pillarGrp = new THREE.Group();
    pillarGrp.position.set(CANYON_GATE.westPillarX, wpY, CANYON_GATE.westPillarZ);

    const corePillar = new THREE.Mesh(
      new THREE.CylinderGeometry(CANYON_GATE.westPillarRadius * 0.78, CANYON_GATE.westPillarRadius * 1.08, CANYON_GATE.westPillarHeight, 9),
      rockMain
    );
    corePillar.position.y = CANYON_GATE.westPillarHeight * 0.48 - 1.5;
    corePillar.castShadow = true;
    corePillar.receiveShadow = true;
    pillarGrp.add(corePillar);

    // Layered sandstone strata ledges jutting out of the pillar
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 7.6, 5.2, 9), rockCap);
    cap.position.y = CANYON_GATE.westPillarHeight - 2.2;
    cap.castShadow = true;
    pillarGrp.add(cap);

    const baseButtress = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 13.5, 9.5, 8), rockDark);
    baseButtress.position.y = 3.5;
    baseButtress.receiveShadow = true;
    pillarGrp.add(baseButtress);
    this.scene.add(pillarGrp);

    // 2. EAST CANYON CLIFF WALL + Flanking Canyon Gorge Walls stretching into the canyon (-Z)
    const eastY = sampleDesertHeight(CANYON_GATE.eastCliffX, CANYON_GATE.eastCliffZ);
    const eastCliff = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 16.0, 42, 8), rockMain);
    eastCliff.position.set(CANYON_GATE.eastCliffX + 5.0, eastY + 19.5, CANYON_GATE.eastCliffZ);
    eastCliff.scale.set(1.1, 1.0, 1.35);
    eastCliff.castShadow = true;
    eastCliff.receiveShadow = true;
    this.scene.add(eastCliff);

    // Deep canyon gorge continuation walls framing the road behind the gate (z = -95 to -135)
    const gorgeWallCoords = [
      [-34, -96, 18, 46, 22], [34, -96, 18, 48, 22],
      [-30, -124, 22, 52, 24], [30, -124, 22, 50, 24],
      [-48, -76, 20, 38, 18], [50, -76, 22, 40, 18],
    ];
    for (let i = 0; i < gorgeWallCoords.length; i++) {
      const [gx, gz, rx, h, rz] = gorgeWallCoords[i];
      const gy = sampleDesertHeight(gx, gz);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.05, 1.0, 7), i % 2 === 0 ? rockDark : rockMain);
      wall.scale.set(rx, h, rz);
      wall.position.set(gx, gy + h * 0.46 - 2, gz);
      wall.rotation.y = i * 0.9;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
    }

    // Industrial Canyon Entrance Warning Gate Pylons on left & right of the road (x = ±11, z = -62)
    for (const side of [-1, 1]) {
      const px = side * 11.2;
      const pz = -60;
      const py = sampleDesertHeight(px, pz);
      const post = new THREE.Group();
      post.position.set(px, py, pz);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.85, 7.2, 0.85), steelMat);
      pole.position.y = 3.6;
      pole.castShadow = true;
      post.add(pole);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.32), rockCap);
      sign.position.set(-side * 0.8, 5.9, 0);
      post.add(sign);
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), warnMat);
      beacon.position.y = 7.6;
      post.add(beacon);
      this.scene.add(post);
    }

    // Subtle roadside reflective marker bollards guiding cars straight under the Giant Arching Corridor!
    for (let z = 36; z >= -52; z -= 14) {
      for (const side of [-1, 1]) {
        const bx = side * 9.5;
        const by = sampleDesertHeight(bx, z);
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.5, 6), steelMat);
        bollard.position.set(bx, by + 0.7, z);
        this.scene.add(bollard);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), warnMat);
        tip.position.set(bx, by + 1.55, z);
        this.scene.add(tip);
      }
    }
  }

  _buildDesertMesasAndProps() {
    const rockMatA = new THREE.MeshStandardMaterial({ color: 0xa85b34, flatShading: true, roughness: 0.88 });
    const rockMatB = new THREE.MeshStandardMaterial({ color: 0x8a4728, flatShading: true, roughness: 0.9 });
    const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1.0, 7);
    const spireGeo = new THREE.ConeGeometry(1.0, 2.2, 6);

    const mesaCoords = [
      [-108, -28, 22, 28], [110, -24, 24, 30],
      [-114,  42, 20, 24], [114,  48, 24, 28],
      [-68,  112, 20, 22], [ 78, 108, 22, 24],
    ];

    for (let i = 0; i < mesaCoords.length; i++) {
      const [x, z, r, h] = mesaCoords[i];
      const y = sampleDesertHeight(x, z);
      const mesh = new THREE.Mesh(i % 2 === 0 ? mesaGeo : spireGeo, i % 2 === 0 ? rockMatA : rockMatB);
      mesh.scale.set(r, h, r * 0.85);
      mesh.position.set(x, y + h * 0.42 - 1.5, z);
      mesh.rotation.y = i * 1.1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  _buildCratersAndVFX() {
    // 1. Persistent Sinkhole Crater Pool (expanded to 14 so both Small + Colossal Arching Leviathans leave craters!)
    this.craters = [];
    const maxCraters = 14;
    const rimGeo = new THREE.TorusGeometry(4.6, 1.35, 6, 12);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xb66c3a, flatShading: true, roughness: 0.95 });
    const pitGeo = new THREE.CircleGeometry(4.2, 12);
    pitGeo.rotateX(-Math.PI / 2);
    const pitMat = new THREE.MeshBasicMaterial({ color: 0x1a0e09 });

    for (let i = 0; i < maxCraters; i++) {
      const grp = new THREE.Group();
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.scale.set(1, 0.75, 1);
      rim.position.y = 0.35;
      const pit = new THREE.Mesh(pitGeo, pitMat);
      pit.position.y = 0.14;
      grp.add(rim, pit);
      grp.visible = false;
      this.scene.add(grp);
      this.craters.push({ grp, life: 0, maxLife: 20, scale: 1 });
    }

    // 2. Seismic Burrowing Sand-Mound / Boil
    this.tremorGroup = new THREE.Group();
    const moundGeo = new THREE.DodecahedronGeometry(3.6, 1);
    const moundMat = new THREE.MeshStandardMaterial({ color: 0xd18a4c, flatShading: true, roughness: 0.92 });
    this.tremorMound = new THREE.Mesh(moundGeo, moundMat);
    this.tremorMound.scale.set(1.25, 0.42, 1.65);
    this.tremorGroup.add(this.tremorMound);

    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.2, 20),
      new THREE.MeshBasicMaterial({ color: 0xff6e1a, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.25;
    this.tremorRing = warnRing;
    this.tremorGroup.add(warnRing);
    this.tremorGroup.visible = false;
    this.scene.add(this.tremorGroup);

    // 3. Instanced Sand Plume Clouds
    this.maxClouds = 280;
    const cloudGeo = new THREE.IcosahedronGeometry(1.0, 0);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xe3af72,
      flatShading: true,
      roughness: 0.95,
      transparent: true,
      opacity: 0.80,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, this.maxClouds);
    this.cloudMesh.frustumCulled = false;
    this.clouds = [];
    for (let i = 0; i < this.maxClouds; i++) {
      this.clouds.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, r0: 1, r1: 4 });
    }
    this.scene.add(this.cloudMesh);

    // 4. Instanced Flying Boulders & Crush Sparks
    this.maxDebris = 220;
    const debGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const debMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.72 });
    this.debrisMesh = new THREE.InstancedMesh(debGeo, debMat, this.maxDebris);
    this.debrisMesh.frustumCulled = false;
    this.debris = [];
    const cInit = new THREE.Color(0xa66134);
    for (let i = 0; i < this.maxDebris; i++) {
      this.debris.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), life: 0, maxLife: 1, scale: 1 });
      this.debrisMesh.setColorAt(i, cInit);
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.debrisMesh);

    this._dummy = new THREE.Object3D();
    this._colorTmp = new THREE.Color();
    this.craterCursor = 0;
    this.vfxTime = 0;

    // 5. Underground Breach-Hint Telegraph Zones (Slot 0 = Small Hunter, Slot 1 = Colossal 177m Arching Leviathan!)
    // Clearly hints on the sand surface WHERE an underground Leviathan is about to burst out!
    this.breachHints = [];
    const domeGeo = new THREE.DodecahedronGeometry(3.8, 1);
    const domeMat = new THREE.MeshStandardMaterial({ color: 0xc97b3c, flatShading: true, roughness: 0.92 });
    const crackGeo = new THREE.BoxGeometry(0.55, 0.22, 6.2);
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });
    const outerRingGeo = new THREE.RingGeometry(5.2, 6.1, 24);
    outerRingGeo.rotateX(-Math.PI / 2);
    const innerRingGeo = new THREE.RingGeometry(2.4, 3.3, 24);
    innerRingGeo.rotateX(-Math.PI / 2);

    for (let s = 0; s < 2; s++) {
      const grp = new THREE.Group();
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.scale.set(1.2, 0.32, 1.2);
      grp.add(dome);

      const cracks = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const c = new THREE.Mesh(crackGeo, crackMat);
        const a = (k / 6) * Math.PI * 2;
        c.position.set(Math.cos(a) * 2.4, 0.16, Math.sin(a) * 2.4);
        c.rotation.y = -a + Math.PI / 2;
        cracks.add(c);
      }
      grp.add(cracks);

      const outerMat = new THREE.MeshBasicMaterial({
        color: s === 1 ? 0xffc83b : 0xff4d1a,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerMat);
      outerRing.position.y = 0.24;
      grp.add(outerRing);

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xff7722,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const innerRing = new THREE.Mesh(innerRingGeo, innerMat);
      innerRing.position.y = 0.28;
      grp.add(innerRing);

      // Rising translucent seismic dust column telegraphing the exact breach spot from afar!
      const colGeo = new THREE.CylinderGeometry(1.4, 3.6, 12.0, 10, 1, true);
      const colMat = new THREE.MeshBasicMaterial({
        color: s === 1 ? 0xffd275 : 0xff7a3b,
        transparent: true,
        opacity: 0.20,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const column = new THREE.Mesh(colGeo, colMat);
      column.position.y = 6.0;
      grp.add(column);

      grp.visible = false;
      this.scene.add(grp);
      this.breachHints.push({ grp, dome, cracks, outerRing, innerRing, column, plumeCd: 0 });
    }
  }

  setBreachHint(slotIdx, visible, x, z, progress = 0.5, scale = 1.0) {
    const h = this.breachHints[slotIdx];
    if (!h) return;
    h.grp.visible = visible;
    if (!visible) return;

    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const y = sampleDesertHeight(x, z);
    h.grp.position.set(x, y, z);
    h.grp.scale.setScalar(scale);

    // Dome swells & trembles violently as breach approaches (p -> 1.0)!
    const tremor = Math.sin(this.vfxTime * 28.0 + slotIdx * 2.0) * 0.14 * (0.4 + p);
    h.dome.scale.set(1.0 + p * 0.45 + tremor, 0.25 + p * 0.65, 1.0 + p * 0.45 - tremor);
    h.cracks.scale.setScalar(0.55 + p * 0.72);
    h.cracks.rotation.y = this.vfxTime * 0.35;

    // Outer warning ring contracts inward as a countdown while inner ring pulses rapidly!
    const contract = 1.45 - p * 0.80;
    h.outerRing.scale.setScalar(contract);
    h.outerRing.material.opacity = 0.38 + p * 0.55;
    h.innerRing.scale.setScalar(0.65 + Math.abs(Math.sin(this.vfxTime * 10.0)) * 0.55);
    h.column.scale.set(0.75 + p * 0.5, 0.45 + p * 0.95, 0.75 + p * 0.5);
    h.column.material.opacity = 0.08 + p * 0.22;

    // Continuous warning sand-boil puffs rising from the exact emergence site!
    h.plumeCd -= 0.016;
    if (h.plumeCd <= 0) {
      h.plumeCd = 0.22 - p * 0.12;
      this.emitSandEruption(x, y + 0.25, z, (0.32 + p * 0.48) * scale);
    }
  }

  spawnSinkholeCrater(x, z, scale = 1.0) {
    const c = this.craters[this.craterCursor % this.craters.length];
    this.craterCursor++;
    const y = sampleDesertHeight(x, z);
    c.grp.position.set(x, y, z);
    c.grp.rotation.y = Math.random() * Math.PI * 2;
    c.scale = scale;
    c.life = 22.0;
    c.maxLife = 22.0;
    c.grp.scale.setScalar(scale);
    c.grp.visible = true;
  }

  emitSandEruption(x, y, z, intensity = 1.0) {
    const cloudCount = Math.round(14 * intensity);
    let spawned = 0;
    for (let i = 0; i < this.maxClouds && spawned < cloudCount; i++) {
      const c = this.clouds[i];
      if (c.active) continue;
      c.active = true;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 3.8 * intensity;
      c.pos.set(x + Math.cos(ang) * rad, y + Math.random() * 1.6, z + Math.sin(ang) * rad);
      const spd = (5.0 + Math.random() * 10.0) * intensity;
      c.vel.set(Math.cos(ang) * spd, (6.5 + Math.random() * 11.5) * intensity, Math.sin(ang) * spd);
      c.life = 1.3 + Math.random() * 1.3;
      c.maxLife = c.life;
      c.r0 = (1.1 + Math.random() * 1.0) * intensity;
      c.r1 = (3.6 + Math.random() * 3.2) * intensity;
      spawned++;
    }

    const rockCount = Math.round(10 * intensity);
    let rSpawned = 0;
    const rockPalette = [0x9e582e, 0xb8703b, 0x7d4423, 0xd49655];
    for (let i = 0; i < this.maxDebris && rSpawned < rockCount; i++) {
      const d = this.debris[i];
      if (d.active) continue;
      d.active = true;
      const ang = Math.random() * Math.PI * 2;
      d.pos.set(x + Math.cos(ang) * 2.4, y + 0.6, z + Math.sin(ang) * 2.4);
      const spd = (7.0 + Math.random() * 12.0) * intensity;
      d.vel.set(Math.cos(ang) * spd, (10.5 + Math.random() * 14.0) * intensity, Math.sin(ang) * spd);
      d.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      d.life = 1.3 + Math.random() * 0.9;
      d.maxLife = d.life;
      d.scale = (0.7 + Math.random() * 1.5) * intensity;
      this._colorTmp.setHex(rockPalette[rSpawned % rockPalette.length]);
      this.debrisMesh.setColorAt(i, this._colorTmp);
      rSpawned++;
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  emitCrushSparks(x, y, z, count = 20) {
    let spawned = 0;
    for (let i = 0; i < this.maxDebris && spawned < count; i++) {
      const d = this.debris[i];
      if (d.active) continue;
      d.active = true;
      d.pos.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 8.0 + Math.random() * 15.0;
      d.vel.set(Math.cos(ang) * spd, 4.0 + Math.random() * 12.0, Math.sin(ang) * spd);
      d.rot.set(10, 12, 8);
      d.life = 0.45 + Math.random() * 0.45;
      d.maxLife = d.life;
      d.scale = 0.42 + Math.random() * 0.45;
      this._colorTmp.setHex(spawned % 2 === 0 ? 0xffe45e : 0xff6218);
      this.debrisMesh.setColorAt(i, this._colorTmp);
      spawned++;
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  setTremorWake(visible, x, z, headingRad) {
    this.tremorGroup.visible = visible;
    if (!visible) return;
    const y = sampleDesertHeight(x, z);
    this.tremorGroup.position.set(x, y, z);
    this.tremorGroup.rotation.y = headingRad;
    const pulse = 1.0 + Math.sin(this.vfxTime * 16.0) * 0.14;
    this.tremorMound.scale.set(1.25 * pulse, 0.45 * pulse, 1.75);
    this.tremorRing.scale.setScalar(0.92 + Math.sin(this.vfxTime * 11.0) * 0.18);
  }

  update(dt) {
    this.vfxTime += dt;

    for (let i = 0; i < this.craters.length; i++) {
      const c = this.craters[i];
      if (!c.grp.visible) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.grp.visible = false;
      } else if (c.life < 4.0) {
        c.grp.scale.setScalar(c.scale * (c.life / 4.0));
      }
    }

    for (let i = 0; i < this.maxClouds; i++) {
      const c = this.clouds[i];
      if (!c.active) {
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.cloudMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.cloudMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      const p = 1.0 - c.life / c.maxLife;
      c.vel.multiplyScalar(Math.exp(-dt * 1.4));
      c.vel.y += 1.2 * dt;
      c.pos.addScaledVector(c.vel, dt);
      const rad = THREE.MathUtils.lerp(c.r0, c.r1, p) * (p > 0.72 ? (1.0 - (p - 0.72) / 0.28) : 1.0);
      this._dummy.position.copy(c.pos);
      this._dummy.rotation.set(this.vfxTime + i, this.vfxTime * 0.7, i);
      this._dummy.scale.setScalar(Math.max(0.01, rad));
      this._dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.maxDebris; i++) {
      const d = this.debris[i];
      if (!d.active) {
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      d.vel.y -= 26.0 * dt;
      d.pos.addScaledVector(d.vel, dt);
      const groundY = sampleDesertHeight(d.pos.x, d.pos.z);
      if (d.pos.y < groundY) {
        d.pos.y = groundY;
        d.vel.y *= -0.35;
        d.vel.x *= 0.6;
        d.vel.z *= 0.6;
      }
      const frac = Math.min(1, d.life / 0.35);
      this._dummy.position.copy(d.pos);
      this._dummy.rotation.set(this.vfxTime * d.rot.x, this.vfxTime * d.rot.y, this.vfxTime * d.rot.z);
      this._dummy.scale.setScalar(Math.max(0.01, d.scale * frac));
      this._dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
  }
}

const CAR_SPECS = [
  { name: 'Frontier Scout 01', color: 0x00c2e0, roof: 0xf8f9fa, kind: 'BUGGY', route: 'ARCH_RUNNER' }, // Hero Car driving UNDER arcs & to Canyon Gate!
  { name: 'Desert Rally 02',   color: 0xe63946, roof: 0xf8f9fa, kind: 'TRUCK', route: 'ARCH_RUNNER' }, // Second under-arc runner!
  { name: 'Dune Runner 03',    color: 0x2a9df4, roof: 0x1d3557, kind: 'BUGGY', route: 'BASIN_ORBIT' },
  { name: 'Sand Rig 04',       color: 0xf4f1de, roof: 0xd62828, kind: 'TRUCK', route: 'BASIN_ORBIT' },
  { name: 'Outpost 4x4 05',    color: 0xf5b700, roof: 0x222831, kind: 'SUV',   route: 'BASIN_ORBIT' },
  { name: 'Armored Van 06',    color: 0x6a994e, roof: 0x386641, kind: 'TRUCK', route: 'BASIN_ORBIT' },
];

export class DesertCarConvoy {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.cars = [];
    this.manualHeroMode = false;
    this.heroInput = { throttle: 0, steer: 0 };
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();

    // Waypoint loop passing straight along x = 0 UNDER the Colossal Arching Leviathan & right up to the Canyon Entrance!
    this.archWaypoints = [
      new THREE.Vector2(0, 48),
      new THREE.Vector2(0, 12),
      new THREE.Vector2(0, -24),
      new THREE.Vector2(0, -54),     // Canyon Entrance mouth (triggers Guardians!)
      new THREE.Vector2(-24, -44),   // Swings out around West dunes
      new THREE.Vector2(-46, 0),
      new THREE.Vector2(-30, 46),
    ];

    for (let i = 0; i < CAR_SPECS.length; i++) {
      this.cars.push(this._createCar(i, CAR_SPECS[i]));
    }
  }

  _createCar(idx, spec) {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.color, flatShading: true, roughness: 0.44, metalness: 0.24 });
    const roofMat = new THREE.MeshStandardMaterial({ color: spec.roof, flatShading: true, roughness: 0.5, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x202428, flatShading: true, roughness: 0.72, metalness: 0.28 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7bdff2, roughness: 0.2, metalness: 0.5 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xfff8c9, emissive: 0xffe880, emissiveIntensity: 2.0 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1111, emissiveIntensity: 1.2 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 4.45), bodyMat);
    chassis.position.set(0, 0.88, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    root.add(chassis);

    const cabLen = spec.kind === 'TRUCK' ? 1.85 : (spec.kind === 'SUV' ? 2.55 : 1.7);
    const cabZ = spec.kind === 'TRUCK' ? 0.25 : -0.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.78, cabLen), roofMat);
    cabin.position.set(0, 1.56, cabZ);
    cabin.castShadow = true;
    root.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.54, cabLen + 0.08), glassMat);
    glass.position.set(0, 1.56, cabZ);
    root.add(glass);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.34, 0.38), darkMat);
    bumper.position.set(0, 0.68, 2.32);
    root.add(bumper);

    for (const s of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.14), headMat);
      hl.position.set(s, 0.96, 2.25);
      root.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.12), tailMat);
      tl.position.set(s, 0.96, -2.25);
      root.add(tl);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.42, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheels = [];
    const wCoords = [
      [-1.12, 0.52,  1.45], [ 1.12, 0.52,  1.45],
      [-1.12, 0.52, -1.45], [ 1.12, 0.52, -1.45],
    ];
    for (const [wx, wy, wz] of wCoords) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      root.add(w);
      wheels.push(w);
    }

    const distressBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xff3b14 })
    );
    distressBeacon.position.set(0, 2.25, cabZ);
    distressBeacon.visible = false;
    root.add(distressBeacon);

    this.scene.add(root);

    const isRunner = spec.route === 'ARCH_RUNNER';
    const startWp = idx === 0 ? 0 : 3;
    const orbitRadius = 30 + (idx % 3) * 12;
    const orbitAngle = (idx / CAR_SPECS.length) * Math.PI * 2;
    const dir = idx % 2 === 0 ? 1 : -1;

    const x = isRunner ? this.archWaypoints[startWp].x : Math.cos(orbitAngle) * orbitRadius;
    const z = isRunner ? this.archWaypoints[startWp].y : Math.sin(orbitAngle) * orbitRadius;

    return {
      id: idx,
      name: spec.name,
      route: spec.route,
      root,
      wheels,
      distressBeacon,
      state: 'DRIVING',
      x,
      y: sampleDesertHeight(x, z),
      z,
      heading: isRunner ? Math.PI : (orbitAngle + (dir > 0 ? Math.PI / 2 : -Math.PI / 2)),
      speed: isRunner ? 19.5 : (14.0 + (idx % 3) * 2.2),
      manualSpeed: 0,
      orbitRadius,
      orbitAngle,
      orbitDir: dir,
      wpIndex: (startWp + 1) % this.archWaypoints.length,
      respawnTimer: 0,
      dustTimer: 0,
      panicSwervePhase: idx * 1.7,
      underArcCooldown: 0,
      grabLocalRot: new THREE.Euler(0.35, 0.5, 0.25),
    };
  }

  getHeroCar() {
    return this.cars[0];
  }

  sendHeroToCanyonGate() {
    const hero = this.cars[0];
    if (hero.state === 'GRABBED') return;
    hero.state = 'DRIVING';
    hero.root.visible = true;
    hero.x = 0;
    hero.z = -18;
    hero.y = sampleDesertHeight(hero.x, hero.z);
    hero.heading = Math.PI; // Facing straight toward -Z Canyon Entrance!
    hero.wpIndex = 3;       // Canyon Entrance mouth (0, -54)
    this.manualHeroMode = false;
  }

  getActiveCars(excludeHero = false) {
    return this.cars.filter((c) => {
      if (excludeHero && c.id === 0) return false;
      return c.state === 'DRIVING' || c.state === 'PANICKING';
    });
  }

  respawnAllCars() {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.state === 'GRABBED') continue;
      this._placeFreshCar(c);
    }
  }

  _placeFreshCar(c) {
    c.state = 'DRIVING';
    if (c.route === 'ARCH_RUNNER') {
      c.x = (c.id === 0 ? 0 : -4);
      c.z = 44;
      c.heading = Math.PI;
      c.wpIndex = 1;
    } else {
      c.orbitAngle = Math.random() * Math.PI * 2;
      c.orbitRadius = 28 + (c.id % 3) * 12;
      c.x = Math.cos(c.orbitAngle) * c.orbitRadius;
      c.z = Math.sin(c.orbitAngle) * c.orbitRadius;
      c.heading = c.orbitAngle + (c.orbitDir > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    c.y = sampleDesertHeight(c.x, c.z);
    c.root.visible = true;
    c.distressBeacon.visible = false;
    c.root.scale.setScalar(1);
    c.root.position.set(c.x, c.y, c.z);
  }

  grabCar(car) {
    car.state = 'GRABBED';
    car.distressBeacon.visible = true;
    car.grabLocalRot.set(
      (Math.random() - 0.5) * 0.65,
      Math.PI * 0.45 + (Math.random() - 0.5) * 0.4,
      (Math.random() - 0.5) * 0.55
    );
  }

  swallowCarUnderground(car) {
    car.state = 'SWALLOWED';
    car.root.visible = false;
    car.distressBeacon.visible = false;
    car.respawnTimer = 4.0;
  }

  update(dt, grabSocket = null) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.underArcCooldown > 0) c.underArcCooldown = Math.max(0, c.underArcCooldown - dt);

      if (c.state === 'SWALLOWED') {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) this._placeFreshCar(c);
        continue;
      }

      if (c.state === 'GRABBED' && grabSocket) {
        grabSocket.getWorldPosition(this._tmpPos);
        grabSocket.getWorldQuaternion(this._tmpQuat);
        c.root.position.copy(this._tmpPos);
        c.root.quaternion.copy(this._tmpQuat);
        const jiggle = Math.sin(performance.now() * 0.045) * 0.06;
        c.root.rotateX(c.grabLocalRot.x + jiggle);
        c.root.rotateY(c.grabLocalRot.y);
        c.root.rotateZ(c.grabLocalRot.z - jiggle);
        c.x = this._tmpPos.x;
        c.y = this._tmpPos.y;
        c.z = this._tmpPos.z;
        for (const w of c.wheels) w.rotation.x += dt * 26.0;
        c.distressBeacon.visible = Math.floor(performance.now() / 90) % 2 === 0;
        continue;
      }

      let curSpeed = c.speed;

      // Optional manual driving for Hero Scout Car #0 (WASD / Arrow Keys)!
      if (c.id === 0 && this.manualHeroMode) {
        const targetSpd = this.heroInput.throttle * 26.0;
        c.manualSpeed = THREE.MathUtils.lerp(c.manualSpeed, targetSpd, Math.min(1, dt * 4.5));
        const steerSign = c.manualSpeed >= -0.5 ? 1 : -1;
        c.heading -= this.heroInput.steer * 1.95 * dt * steerSign * Math.min(1, Math.abs(c.manualSpeed) / 6 + 0.35);
        c.x = THREE.MathUtils.clamp(c.x + Math.sin(c.heading) * c.manualSpeed * dt, -95, 95);
        c.z = THREE.MathUtils.clamp(c.z + Math.cos(c.heading) * c.manualSpeed * dt, -110, 88);
        curSpeed = Math.abs(c.manualSpeed);
      } else if (c.route === 'ARCH_RUNNER') {
        // Follows the Under-Arc Highway loop right underneath the Colossal Arching Leviathan & up to Canyon Gate!
        const wp = this.archWaypoints[c.wpIndex];
        const dx = wp.x - c.x;
        const dz = wp.y - c.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6.5) {
          c.wpIndex = (c.wpIndex + 1) % this.archWaypoints.length;
        } else {
          const desiredHeading = Math.atan2(dx, dz);
          let diff = desiredHeading - c.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.heading += diff * Math.min(1, dt * 5.2);
          c.x += Math.sin(c.heading) * curSpeed * dt;
          c.z += Math.cos(c.heading) * curSpeed * dt;
        }
      } else {
        // Basin orbital desert convoy cars (prime prey for Small Car-Grabber Leviathan!)
        const isPanic = c.state === 'PANICKING';
        c.panicSwervePhase += dt * (isPanic ? 5.2 : 1.1);
        curSpeed = c.speed * (isPanic ? 1.32 : 1.0);
        const angVel = (curSpeed / Math.max(16, c.orbitRadius)) * c.orbitDir;
        c.orbitAngle += angVel * dt;

        const radWobble = Math.sin(c.panicSwervePhase) * (isPanic ? 5.8 : 2.8);
        const targetX = Math.cos(c.orbitAngle) * (c.orbitRadius + radWobble);
        const targetZ = Math.sin(c.orbitAngle) * (c.orbitRadius + radWobble);
        const dx = targetX - c.x;
        const dz = targetZ - c.z;
        const moveLen = Math.hypot(dx, dz);
        if (moveLen > 0.001) {
          const step = Math.min(moveLen, curSpeed * dt);
          c.x += (dx / moveLen) * step;
          c.z += (dz / moveLen) * step;
          const desiredHeading = Math.atan2(dx, dz);
          let diff = desiredHeading - c.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.heading += diff * Math.min(1, dt * 6.5);
        }
      }

      // Ground conformance on desert dunes
      c.y = sampleDesertHeight(c.x, c.z);
      const hFwd = sampleDesertHeight(c.x + Math.sin(c.heading) * 1.8, c.z + Math.cos(c.heading) * 1.8);
      const hRight = sampleDesertHeight(c.x + Math.cos(c.heading) * 1.1, c.z - Math.sin(c.heading) * 1.1);
      const pitch = -Math.atan2(hFwd - c.y, 1.8);
      const roll = Math.atan2(hRight - c.y, 1.1);

      c.root.position.set(c.x, c.y, c.z);
      c.root.rotation.set(pitch, c.heading, roll, 'YXZ');
      c.distressBeacon.visible = c.state === 'PANICKING' && (Math.floor(performance.now() / 160) % 2 === 0);

      for (const w of c.wheels) w.rotation.x += dt * curSpeed * 1.65;

      c.dustTimer -= dt;
      if (c.dustTimer <= 0 && curSpeed > 2.0) {
        c.dustTimer = c.state === 'PANICKING' ? 0.14 : 0.28;
        this.world.emitSandEruption(
          c.x - Math.sin(c.heading) * 2.2,
          c.y + 0.15,
          c.z - Math.cos(c.heading) * 2.2,
          c.state === 'PANICKING' ? 0.34 : 0.20
        );
      }
    }
  }
}
