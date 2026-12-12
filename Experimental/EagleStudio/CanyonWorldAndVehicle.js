import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function createJaggedBoulderGeo(radius = 1.0, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = Math.sin(x * 2.3 + seed * 3.1) * Math.cos(y * 2.7 - seed * 1.7) * Math.sin(z * 2.1 + seed);
    const n2 = Math.cos(x * 5.1 - z * 4.3 + seed * 2.2) * 0.5;
    const s = 1.0 + n1 * 0.24 + n2 * 0.11;
    // Slight canyon-slab flattening
    pos.setXYZ(i, x * s * 1.08, y * s * 0.86, z * s * 1.02);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#47403b';
  ctx.fillRect(0, 0, 256, 512);
  // Dusty red-canyon shoulders
  const lg = ctx.createLinearGradient(0, 0, 48, 0);
  lg.addColorStop(0, '#9e5c3e');
  lg.addColorStop(1, 'rgba(71,64,59,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, 48, 512);
  const rg = ctx.createLinearGradient(256, 0, 208, 0);
  rg.addColorStop(0, '#9e5c3e');
  rg.addColorStop(1, 'rgba(71,64,59,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(208, 0, 48, 512);
  // Asphalt grit
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,190,0.06)' : 'rgba(15,12,10,0.12)';
    ctx.fillRect((i * 73) % 256, (i * 149) % 512, 3, 4);
  }
  // Yellow dashed centerline
  ctx.fillStyle = '#e5b244';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCanyonFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b76c47';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = (i * 113) % 512;
    const y = (i * 197) % 512;
    const r = 6 + (i % 28);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(225,155,105,0.13)' : 'rgba(95,42,24,0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CanyonWorld {
  constructor(scene, rockMat) {
    this.scene = scene;
    this.rockMat = rockMat;
    this.roadRadius = 42.0;
    this.cliffWalls = [];
    this.boulderLedges = [];
    this.particles = [];
    this.fallingRocks = [];
    this.cameraShake = 0;

    this._buildTerrainAndRoad();
    this._buildCliffWallsAndMesa();
    this._buildBoulderLedges();
    this._buildVfxPools();
  }

  _buildTerrainAndRoad() {
    const floorTex = makeCanyonFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(145, 64),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.94, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Canyon Loop Highway Ring (radius 42m, width 10.5m)
    const roadSegs = 96;
    const innerR = this.roadRadius - 5.2;
    const outerR = this.roadRadius + 5.2;
    const pos = [], uvs = [], idx = [];
    for (let i = 0; i <= roadSegs; i++) {
      const a = (i / roadSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(ca * innerR, 0.06, sa * innerR);
      pos.push(ca * outerR, 0.06, sa * outerR);
      uvs.push(0, i / roadSegs);
      uvs.push(1, i / roadSegs);
      if (i < roadSegs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const road = new THREE.Mesh(
      rGeo,
      new THREE.MeshStandardMaterial({ map: makeRoadTexture(), roughness: 0.85, metalness: 0.05 })
    );
    road.receiveShadow = true;
    this.scene.add(road);
  }

  _buildCliffWallsAndMesa() {
    const darkRockMat = this.rockMat.clone();
    darkRockMat.color = new THREE.Color(0xd8c2b5);

    // 10 Towering Outer Canyon Sheer Cliff Walls ringing the highway (radius ~62m)
    const wallCount = 10;
    const cliffRingR = 62.5;
    for (let i = 0; i < wallCount; i++) {
      const ang = (i / wallCount) * Math.PI * 2;
      const height = 28 + ((i * 7) % 14);
      const width = 34 + ((i * 5) % 9);
      const depth = 16 + ((i * 3) % 7);

      const geo = new THREE.BoxGeometry(width, height, depth, 6, 8, 3);
      const p = geo.attributes.position;
      for (let vi = 0; vi < p.count; vi++) {
        let vx = p.getX(vi), vy = p.getY(vi), vz = p.getZ(vi);
        // Sculpted terraced canyon wall strata (sheer vertical inward face at +Z)
        const strata = Math.sin(vy * 0.45 + i) * 0.85;
        const crag = Math.sin(vx * 0.25 + vy * 0.19 + i * 2.1) * 1.6;
        // Taper top slightly for realistic canyon mesa overhang
        const topTaper = vy > 0 ? 1.0 - (vy / height) * 0.14 : 1.08;
        vx *= topTaper;
        vz += crag * (vz > 0 ? 0.55 : 1.1) + strata;
        p.setXYZ(vi, vx, vy + height * 0.5 - 1.0, vz);
      }
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? this.rockMat : darkRockMat);
      const cx = Math.cos(ang) * (cliffRingR + depth * 0.5);
      const cz = Math.sin(ang) * (cliffRingR + depth * 0.5);
      mesh.position.set(cx, 0, cz);
      // Face +Z straight inward toward the canyon center!
      mesh.lookAt(0, 0, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Register exact sheer vertical impact face for Eagle Claw-Grab Cliff Slams!
      const inward = new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang)).normalize();
      const facePoint = new THREE.Vector3(
        Math.cos(ang) * (cliffRingR - 0.5),
        12.5,
        Math.sin(ang) * (cliffRingR - 0.5)
      );
      this.cliffWalls.push({
        id: `OuterCliff-${i + 1}`,
        point: facePoint,
        inwardNormal: inward,
        height,
        angle: ang,
        mesh,
      });
    }

    // Dramatic Towering Central Canyon Mountain Peak (height ~35.2m) with Lookout Perch Crag at the summit!
    const mesaGeo = new THREE.CylinderGeometry(5.2, 22.0, 34.5, 22, 12);
    const mp = mesaGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const vx = mp.getX(i), vy = mp.getY(i), vz = mp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hFrac = (vy + 17.25) / 34.5; // 0 at base -> 1 at summit
      const ridge = 1.0 + Math.sin(ang * 5.0 + hFrac * 2.2) * 0.14 * (1 - hFrac * 0.55)
                        + Math.cos(ang * 3.0 - hFrac * 3.0) * 0.10 * (1 - hFrac * 0.45);
      const strata = 1.0 + Math.sin(vy * 0.48) * 0.05;
      mp.setXYZ(i, vx * ridge * strata, vy + 17.0, vz * ridge * strata);
    }
    mesaGeo.computeVertexNormals();
    const mesa = new THREE.Mesh(mesaGeo, this.rockMat);
    mesa.castShadow = true;
    mesa.receiveShadow = true;
    this.scene.add(mesa);

    // Sculpted Flat Rocky Perch Outcrop / Aerie Pinnacle right on top of the Mountain Peak!
    const summitCrag = new THREE.Mesh(createJaggedBoulderGeo(3.6, 42), darkRockMat);
    summitCrag.position.set(0, 33.8, 0);
    summitCrag.scale.set(1.25, 0.52, 1.25);
    summitCrag.castShadow = true;
    summitCrag.receiveShadow = true;
    this.scene.add(summitCrag);

    // Exact Mountain-Peak Lookout Perch coordinate where the Eagle sits waiting for prey!
    this.mountainPerch = new THREE.Vector3(0, 35.55, 0);

    // Register 4 radial cliff faces on the Central Mountain too (so Eagle can slam into central mountain OR outer cliffs!)
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      const outward = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).normalize();
      this.cliffWalls.push({
        id: `MountainFace-${i + 1}`,
        point: new THREE.Vector3(Math.cos(ang) * 18.2, 12.0, Math.sin(ang) * 18.2),
        inwardNormal: outward,
        height: 34,
        angle: ang,
        mesh: mesa,
      });
    }

    // Decorative Canyon Rim Rock Outcrops & Desert Scrub
    const scrubMat = new THREE.MeshStandardMaterial({ color: 0x5d6b3b, roughness: 0.92 });
    const scrubGeo = new THREE.DodecahedronGeometry(0.95, 1);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + 0.15;
      const r = i % 2 === 0 ? 53 + (i % 5) * 1.4 : 25 + (i % 4) * 1.8;
      const bush = new THREE.Mesh(scrubGeo, scrubMat);
      bush.position.set(Math.cos(a) * r, 0.45, Math.sin(a) * r);
      bush.scale.set(1.2 + (i % 3) * 0.3, 0.55 + (i % 2) * 0.25, 1.1);
      bush.castShadow = true;
      this.scene.add(bush);
    }
  }

  _buildBoulderLedges() {
    // 4 Cliffside Boulder Outcrop Ledges around the canyon at ~8–11m elevation stocked with grab-ready boulders!
    const boulderMat = new THREE.MeshStandardMaterial({
      map: this.rockMat.map,
      color: 0xc97b55,
      roughness: 0.86,
      metalness: 0.08,
    });
    this.boulderMat = boulderMat;

    const ledgeAngles = [0.35, 1.92, 3.55, 5.10];
    for (let i = 0; i < ledgeAngles.length; i++) {
      const a = ledgeAngles[i];
      const r = 56.5;
      const lx = Math.cos(a) * r;
      const lz = Math.sin(a) * r;
      const ly = 8.5 + (i % 2) * 2.2;

      // Sculpted rocky shelf pedestal protruding from cliff
      const shelf = new THREE.Mesh(createJaggedBoulderGeo(4.8, i + 10), this.rockMat);
      shelf.position.set(lx, ly * 0.5, lz);
      shelf.scale.set(1.3, ly / 8.0, 1.3);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      this.scene.add(shelf);

      // Stack 3 grab-ready boulders on each ledge
      const rocks = [];
      for (let k = 0; k < 3; k++) {
        const bGeo = createJaggedBoulderGeo(1.05 + k * 0.12, i * 10 + k + 1);
        const rock = new THREE.Mesh(bGeo, boulderMat);
        const ox = Math.cos(a + k * 2.1) * 1.7;
        const oz = Math.sin(a + k * 2.1) * 1.7;
        const homePos = new THREE.Vector3(lx + ox, ly + 0.9, lz + oz);
        rock.position.copy(homePos);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.scene.add(rock);
        rocks.push({ mesh: rock, homePos, available: true, respawnTimer: 0, radius: 1.05 + k * 0.12 });
      }
      this.boulderLedges.push({
        id: `BoulderLedge-${i + 1}`,
        position: new THREE.Vector3(lx, ly + 1.0, lz),
        rocks,
      });
    }
  }

  _buildVfxPools() {
    this._sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.55);
    this._shardGeo = createJaggedBoulderGeo(0.38, 99);
    this._dustGeo = new THREE.IcosahedronGeometry(0.9, 1);

    this._sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    this._hotSparkMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    this._dustMat = new THREE.MeshStandardMaterial({ color: 0xc98a63, roughness: 1.0, transparent: true, opacity: 0.72 });
    this._ringMat = new THREE.MeshBasicMaterial({ color: 0xffa652, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    this._reticleMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  }

  getNearestCliffWall(worldPos) {
    let best = this.cliffWalls[0];
    let bestDist = Infinity;
    for (const cw of this.cliffWalls) {
      const d = cw.point.distanceTo(worldPos);
      if (d < bestDist) {
        bestDist = d;
        best = cw;
      }
    }
    return best;
  }

  getNearestAvailableBoulder(worldPos) {
    let bestLedge = null;
    let bestRock = null;
    let bestDist = Infinity;
    for (const ledge of this.boulderLedges) {
      for (const r of ledge.rocks) {
        if (!r.available) continue;
        const d = r.homePos.distanceTo(worldPos);
        if (d < bestDist) {
          bestDist = d;
          bestLedge = ledge;
          bestRock = r;
        }
      }
    }
    if (!bestRock) {
      // Force-respawn first boulder so Eagle never runs out
      bestLedge = this.boulderLedges[0];
      bestRock = bestLedge.rocks[0];
      bestRock.available = true;
      bestRock.mesh.visible = true;
      bestRock.mesh.position.copy(bestRock.homePos);
    }
    return { ledge: bestLedge, rock: bestRock };
  }

  spawnImpactBurst(pos, normal, intensity = 1.0, isCliffSlam = false) {
    this.cameraShake = Math.max(this.cameraShake, isCliffSlam ? 1.15 : 0.75);
    const n = normal ? normal.clone().normalize() : new THREE.Vector3(0, 1, 0);

    // 1) Sparks
    const sparkCount = Math.round((isCliffSlam ? 34 : 20) * intensity);
    for (let i = 0; i < sparkCount; i++) {
      const m = new THREE.Mesh(this._sparkGeo, i % 2 === 0 ? this._sparkMat : this._hotSparkMat);
      m.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        Math.random() * 14 + 3,
        (Math.random() - 0.5) * 18
      ).addScaledVector(n, 7 + Math.random() * 10);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 0.45 + Math.random() * 0.45, maxLife: 0.9, gravity: 24, type: 'spark' });
    }

    // 2) Shattered Canyon Rock Shards
    const shardCount = Math.round((isCliffSlam ? 18 : 14) * intensity);
    for (let i = 0; i < shardCount; i++) {
      const m = new THREE.Mesh(this._shardGeo, this.boulderMat);
      m.position.copy(pos).addScaledVector(n, 0.4);
      m.scale.setScalar(0.55 + Math.random() * 0.95);
      m.castShadow = true;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 15,
        Math.random() * 11 + 4,
        (Math.random() - 0.5) * 15
      ).addScaledVector(n, 5 + Math.random() * 8);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel,
        angVel: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        life: 1.4 + Math.random() * 0.9,
        maxLife: 2.3,
        gravity: 22,
        type: 'shard',
      });
    }

    // 3) Billowing Red-Canyon Dust Plumes
    const dustCount = isCliffSlam ? 14 : 10;
    for (let i = 0; i < dustCount; i++) {
      const m = new THREE.Mesh(this._dustGeo, this._dustMat.clone());
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 2.2, Math.random() * 1.4, (Math.random() - 0.5) * 2.2));
      m.scale.setScalar(0.8 + Math.random() * 0.9);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 7, 2.5 + Math.random() * 4.5, (Math.random() - 0.5) * 7).addScaledVector(n, 3.5);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 1.2 + Math.random() * 0.8, maxLife: 2.0, gravity: -1.5, type: 'dust' });
    }

    // 4) Expanding Shockwave Ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.4, 28), this._ringMat.clone());
    ring.position.copy(pos).addScaledVector(n, 0.2);
    ring.lookAt(pos.clone().add(n));
    this.scene.add(ring);
    this.particles.push({ mesh: ring, vel: new THREE.Vector3(), life: 0.45, maxLife: 0.45, gravity: 0, type: 'ring' });
  }

  /**
   * Releases a ballistic boulder from the Eagle's talons with real gravity, tumble,
   * and live glowing ground target reticle!
   */
  spawnFallingBoulder(startPos, initialVel, radius = 1.15) {
    const mesh = new THREE.Mesh(createJaggedBoulderGeo(radius, Math.floor(Math.random() * 50) + 1), this.boulderMat);
    mesh.position.copy(startPos);
    mesh.castShadow = true;
    this.scene.add(mesh);

    // Compute predicted landing X,Z for the live danger reticle!
    const g = 18.5;
    const h = Math.max(0.5, startPos.y - radius);
    const vy = initialVel.y;
    const disc = Math.max(0, vy * vy + 2 * g * h);
    const tFall = (vy + Math.sqrt(disc)) / g;
    const landX = startPos.x + initialVel.x * tFall;
    const landZ = startPos.z + initialVel.z * tFall;

    const reticle = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.2, 32), this._reticleMat.clone());
    reticle.rotation.x = -Math.PI / 2;
    reticle.position.set(landX, 0.14, landZ);
    this.scene.add(reticle);

    this.fallingRocks.push({
      mesh,
      reticle,
      vel: initialVel.clone(),
      angVel: new THREE.Vector3(3.2 + Math.random() * 3, 2.1 + Math.random() * 3, 2.6),
      radius,
      age: 0,
    });
  }

  update(dt, vehicle, onRockHitVehicle) {
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);

    // Respawn picked boulders on cliff ledges after 9s
    for (const ledge of this.boulderLedges) {
      for (const r of ledge.rocks) {
        if (!r.available) {
          r.respawnTimer -= dt;
          if (r.respawnTimer <= 0) {
            r.available = true;
            r.mesh.visible = true;
            r.mesh.position.copy(r.homePos);
          }
        }
      }
    }

    // Update falling ballistic boulders
    for (let i = this.fallingRocks.length - 1; i >= 0; i--) {
      const fr = this.fallingRocks[i];
      fr.age += dt;
      fr.vel.y -= 18.5 * dt;
      fr.mesh.position.addScaledVector(fr.vel, dt);
      fr.mesh.rotation.x += fr.angVel.x * dt;
      fr.mesh.rotation.y += fr.angVel.y * dt;
      fr.mesh.rotation.z += fr.angVel.z * dt;

      // Pulse target danger reticle
      const pulse = 0.85 + 0.25 * Math.sin(fr.age * 18);
      fr.reticle.scale.setScalar(pulse);

      // Check collision with Expedition Vehicle (generous roof/hood hit box!)
      let hitVeh = false;
      if (vehicle && vehicle.state === 'DRIVING') {
        const vCenter = vehicle.group.position.clone().add(new THREE.Vector3(0, 1.35, 0));
        const dist = fr.mesh.position.distanceTo(vCenter);
        if (dist < fr.radius + 2.65) {
          hitVeh = true;
        }
      }

      if (hitVeh || fr.mesh.position.y <= fr.radius * 0.75) {
        const impactPos = fr.mesh.position.clone();
        impactPos.y = Math.max(0.25, impactPos.y);
        this.spawnImpactBurst(impactPos, new THREE.Vector3(0, 1, 0), hitVeh ? 1.35 : 0.95, false);

        // Also check splash radius against vehicle if boulder hit right beside it
        if (!hitVeh && vehicle && vehicle.state === 'DRIVING') {
          const d2 = impactPos.distanceTo(vehicle.group.position);
          if (d2 < 6.2) hitVeh = true;
        }
        if (hitVeh && onRockHitVehicle) onRockHitVehicle(impactPos, fr.vel);

        this.scene.remove(fr.mesh);
        this.scene.remove(fr.reticle);
        fr.mesh.geometry.dispose();
        fr.reticle.geometry.dispose();
        fr.reticle.material.dispose();
        this.fallingRocks.splice(i, 1);
      }
    }

    // Update impact particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.type === 'dust' || p.type === 'ring') p.mesh.material.dispose();
        if (p.type === 'ring') p.mesh.geometry.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const frac = p.life / p.maxLife;
      if (p.type === 'ring') {
        const s = 1 + (1 - frac) * 7.5;
        p.mesh.scale.setScalar(s);
        p.mesh.material.opacity = frac * 0.85;
      } else {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.type === 'shard' && p.mesh.position.y < 0.25) {
          p.mesh.position.y = 0.25;
          p.vel.y = Math.abs(p.vel.y) * 0.42;
          p.vel.x *= 0.75;
          p.vel.z *= 0.75;
        }
        if (p.angVel) {
          p.mesh.rotation.x += p.angVel.x * dt;
          p.mesh.rotation.y += p.angVel.y * dt;
        }
        if (p.type === 'dust') {
          p.mesh.scale.addScalar(dt * 3.2);
          p.mesh.material.opacity = frac * 0.65;
        }
        if (p.type === 'spark') {
          p.mesh.scale.setScalar(Math.max(0.15, frac));
        }
      }
    }
  }
}

/**
 * Detailed 4x4 Canyon Expedition Truck that drives the canyon loop, can be lifted by the Eagle's talons,
 * slammed straight into sheer canyon cliff walls, tumbled, battered by falling boulders, and recovers!
 */
export class CanyonVehicle {
  constructor(scene, roadRadius = 42.0) {
    this.scene = scene;
    this.roadRadius = roadRadius;
    this.group = new THREE.Group();
    this.group.name = 'CanyonExpeditionTruck';

    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    this.wheels = [];
    this.angle = 0.2;
    this.speed = 13.5;
    this.baseSpeed = 13.5;
    this.velocity = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.state = 'DRIVING'; // DRIVING | GRABBED | THROWN_AT_CLIFF | TUMBLING | RECOVERING
    this.stateTimer = 0;
    this.hull = 100;
    this.cliffTarget = null;
    this.joltY = 0;
    this.joltPitch = 0;
    this.joltRoll = 0;
    this.swayPhase = 0;

    this._buildTruckMesh();
    this._syncToRoad(0);
    scene.add(this.group);
  }

  _buildTruckMesh() {
    const paintMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.36, metalness: 0.35 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.48, metalness: 0.68 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x162430, roughness: 0.12, metalness: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9, metalness: 0.08 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.3, metalness: 0.8 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

    // Main lower armored chassis frame (length 4.8m along +Z, width 2.2m along X)
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.86, 4.75), paintMat);
    body.position.set(0, 1.02, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    this.chassisGroup.add(body);

    // Front heavy bullbar bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.42, 0.38), armorMat);
    bumper.position.set(0, 0.85, 2.48);
    bumper.castShadow = true;
    this.chassisGroup.add(bumper);

    // Armored Cab & Windshield
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.92, 2.15), paintMat);
    cab.position.set(0, 1.84, 0.25);
    cab.castShadow = true;
    this.chassisGroup.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 2.20), glassMat);
    windshield.position.set(0, 1.88, 0.25);
    this.chassisGroup.add(windshield);

    // Heavy Roof Expedition Roll-Cage Rack (EXACT talon grab target at y = 2.42!)
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 2.30), armorMat);
    rack.position.set(0, 2.38, 0.10);
    rack.castShadow = true;
    this.chassisGroup.add(rack);

    // Rear cargo gear crate & spare tire
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 1.45), armorMat);
    crate.position.set(0, 1.68, -1.55);
    crate.castShadow = true;
    this.chassisGroup.add(crate);

    // Roof amber warning beacon
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 12), beaconMat);
    this.beacon.position.set(0, 2.54, 0.85);
    this.chassisGroup.add(this.beacon);

    // Headlights & Taillights
    for (const sx of [-0.75, 0.75]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), headMat);
      hl.position.set(sx, 1.12, 2.39);
      this.chassisGroup.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.1), tailMat);
      tl.position.set(sx, 1.12, -2.39);
      this.chassisGroup.add(tl);
    }

    // 4 Oversized Off-Road Tires
    const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.44, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.46, 10);
    hubGeo.rotateZ(Math.PI / 2);

    const offsets = [
      [-1.12, 0.56, +1.52],
      [+1.12, 0.56, +1.52],
      [-1.12, 0.56, -1.52],
      [+1.12, 0.56, -1.52],
    ];
    for (const [wx, wy, wz] of offsets) {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, rimMat);
      wg.add(tire, hub);
      this.group.add(wg);
      this.wheels.push(wg);
    }

    // Exact Roof Grab Anchor (Eagle talons clamp straight onto y = 2.40!)
    this.roofAnchor = new THREE.Object3D();
    this.roofAnchor.position.set(0, 2.40, 0.15);
    this.group.add(this.roofAnchor);
  }

  _syncToRoad(dt) {
    const omega = this.speed / this.roadRadius;
    this.angle = (this.angle + omega * dt) % (Math.PI * 2);
    const x = Math.cos(this.angle) * this.roadRadius;
    const z = Math.sin(this.angle) * this.roadRadius;
    // Tangent direction (+angle around Y in XZ plane)
    const tx = -Math.sin(this.angle);
    const tz = Math.cos(this.angle);

    this.group.position.set(x, 0, z);
    this.group.rotation.set(0, Math.atan2(tx, tz), 0);
    this.velocity.set(tx * this.speed, 0, tz * this.speed);
  }

  /** Predicts where the vehicle will be along the canyon loop `tSec` seconds in the future */
  predictPosition(tSec) {
    if (this.state !== 'DRIVING') return this.group.position.clone();
    const futAng = this.angle + (this.speed / this.roadRadius) * tSec;
    return new THREE.Vector3(Math.cos(futAng) * this.roadRadius, 1.3, Math.sin(futAng) * this.roadRadius);
  }

  onGrabbedByEagle() {
    this.state = 'GRABBED';
    this.stateTimer = 0;
    this.swayPhase = 0;
  }

  onThrownAtCliff(throwVel, cliffWall) {
    this.state = 'THROWN_AT_CLIFF';
    this.stateTimer = 0;
    this.velocity.copy(throwVel);
    this.cliffTarget = cliffWall;
    this.angVel.set((Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 4.0, (Math.random() - 0.5) * 3.5);
  }

  onRockHit(impactPos, rockVel) {
    this.hull = Math.max(15, this.hull - 16);
    this.joltY = -0.45;
    this.joltPitch = (Math.random() - 0.5) * 0.42;
    this.joltRoll = (Math.random() - 0.5) * 0.48;
    this.speed = Math.max(4.5, this.speed * 0.42);
  }

  repairFull() {
    this.hull = 100;
    this.state = 'DRIVING';
    this.speed = this.baseSpeed;
    this.chassisGroup.position.set(0, 0, 0);
    this.chassisGroup.rotation.set(0, 0, 0);
    this._syncToRoad(0);
  }

  update(dt, world, eagleTalonWorldPos, eagleHeadingYaw, onCliffImpact) {
    this.stateTimer += dt;

    // Spin wheels smoothly
    const wheelSpin = (this.state === 'DRIVING' ? this.speed : this.state === 'GRABBED' ? 9.0 : 2.0) * dt / 0.56;
    for (const w of this.wheels) w.rotation.x += wheelSpin;

    // Damp suspension jolts
    this.joltY += (0 - this.joltY) * Math.min(1, dt * 8);
    this.joltPitch += (0 - this.joltPitch) * Math.min(1, dt * 7);
    this.joltRoll += (0 - this.joltRoll) * Math.min(1, dt * 7);
    this.chassisGroup.position.y = this.joltY;
    this.chassisGroup.rotation.set(this.joltPitch, 0, this.joltRoll);

    if (this.state === 'DRIVING') {
      // Recover speed smoothly after a boulder hit
      this.speed += (this.baseSpeed - this.speed) * Math.min(1, dt * 1.4);
      this._syncToRoad(dt);
    } else if (this.state === 'GRABBED') {
      // Locked tightly under the Eagle's talons with natural dangling pendulum sway!
      this.swayPhase += dt * 4.4;
      const swayX = Math.sin(this.swayPhase) * 0.14;
      const swayZ = Math.cos(this.swayPhase * 0.85) * 0.11;
      this.group.position.set(
        eagleTalonWorldPos.x,
        eagleTalonWorldPos.y - 2.32,
        eagleTalonWorldPos.z
      );
      this.group.rotation.set(swayX, eagleHeadingYaw, swayZ);
      this.velocity.set(0, 0, 0);
    } else if (this.state === 'THROWN_AT_CLIFF') {
      this.velocity.y -= 15.0 * dt;
      this.group.position.addScaledVector(this.velocity, dt);
      this.group.rotation.x += this.angVel.x * dt;
      this.group.rotation.y += this.angVel.y * dt;
      this.group.rotation.z += this.angVel.z * dt;

      // Detect sheer canyon cliff impact!
      let hitCliff = false;
      let hitNormal = new THREE.Vector3(0, 1, 0);
      const rHoriz = Math.hypot(this.group.position.x, this.group.position.z);
      if (rHoriz >= 59.8) {
        hitCliff = true;
        hitNormal.set(-this.group.position.x, 0.25, -this.group.position.z).normalize();
      } else if (rHoriz <= 19.6 && this.group.position.y < 32) {
        hitCliff = true;
        hitNormal.set(this.group.position.x, 0.25, this.group.position.z).normalize();
      } else if (this.cliffTarget && this.group.position.distanceTo(this.cliffTarget.point) < 4.5) {
        hitCliff = true;
        hitNormal.copy(this.cliffTarget.inwardNormal);
      }

      if (hitCliff) {
        // MASSIVE CLIFF-WALL CRASH!
        this.hull = Math.max(10, this.hull - 28);
        world.spawnImpactBurst(this.group.position.clone(), hitNormal, 1.45, true);
        // Rebound violently off the cliff face back toward the canyon road!
        const speedMag = Math.max(9.0, this.velocity.length() * 0.45);
        this.velocity.copy(hitNormal).multiplyScalar(speedMag);
        this.velocity.y = 6.5;
        this.angVel.set(4.5, 3.2, -5.0);
        this.state = 'TUMBLING';
        this.stateTimer = 0;
        if (onCliffImpact) onCliffImpact(this.group.position.clone(), this.cliffTarget);
      } else if (this.group.position.y <= 0.4 || this.stateTimer > 2.4) {
        this.group.position.y = Math.max(0.4, this.group.position.y);
        world.spawnImpactBurst(this.group.position.clone(), new THREE.Vector3(0, 1, 0), 1.0, false);
        this.state = 'TUMBLING';
        this.stateTimer = 0;
      }
    } else if (this.state === 'TUMBLING') {
      this.velocity.y -= 20.0 * dt;
      this.group.position.addScaledVector(this.velocity, dt);
      this.group.rotation.x += this.angVel.x * dt;
      this.group.rotation.y += this.angVel.y * dt;
      this.group.rotation.z += this.angVel.z * dt;

      // Ground bounce & friction
      if (this.group.position.y <= 0.35) {
        this.group.position.y = 0.35;
        if (Math.abs(this.velocity.y) > 3.2) {
          this.velocity.y = Math.abs(this.velocity.y) * 0.36;
          world.spawnImpactBurst(this.group.position.clone(), new THREE.Vector3(0, 1, 0), 0.55, false);
        } else {
          this.velocity.y = 0;
        }
        this.velocity.x *= Math.exp(-dt * 2.6);
        this.velocity.z *= Math.exp(-dt * 2.6);
        this.angVel.multiplyScalar(Math.exp(-dt * 3.2));
      }
      // Keep inside outer cliff perimeter
      const rH = Math.hypot(this.group.position.x, this.group.position.z);
      if (rH > 58.0) {
        this.group.position.x *= 58.0 / rH;
        this.group.position.z *= 58.0 / rH;
      }

      if (this.stateTimer > 2.3) {
        this.state = 'RECOVERING';
        this.stateTimer = 0;
        this.angle = Math.atan2(this.group.position.z, this.group.position.x);
      }
    } else if (this.state === 'RECOVERING') {
      const targetPos = new THREE.Vector3(
        Math.cos(this.angle) * this.roadRadius,
        0,
        Math.sin(this.angle) * this.roadRadius
      );
      const tx = -Math.sin(this.angle);
      const tz = Math.cos(this.angle);
      const targetYaw = Math.atan2(tx, tz);
      const k = 1 - Math.exp(-dt * 3.8);
      this.group.position.lerp(targetPos, k);
      this.group.rotation.x *= (1 - k);
      this.group.rotation.z *= (1 - k);
      // Shortest-angle yaw lerp
      let dy = targetYaw - this.group.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.group.rotation.y += dy * k;

      if (this.stateTimer > 1.35) {
        this.state = 'DRIVING';
        this.speed = this.baseSpeed * 0.7;
        this.hull = Math.min(100, this.hull + 20);
      }
    }
  }
}
