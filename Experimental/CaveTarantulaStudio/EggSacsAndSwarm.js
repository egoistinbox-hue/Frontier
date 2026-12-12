// EggSacsAndSwarm.js — Hatchable Silken Spider Egg Sacs on Cave Floor + Instanced Tiny Spiderling Swarms!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { sampleCaveCenterX, sampleCaveFloorY } from './CaveWorldAndMaze.js';

export class EggSacsAndSpiderlingSwarm {
  constructor(scene, cave) {
    this.scene = scene;
    this.cave = cave;
    this.time = 0;

    this.eggSacs = [];
    this.maxSpiderlings = 160;
    this.spiderlings = [];

    this.stats = {
      eggsHatched: 0,
      activeSpiderlings: 0,
      spiderlingsOnCar: 0,
    };

    this._buildEggSacs();
    this._buildInstancedSpiderlings();
  }

  _buildEggSacs() {
    const mSac = new THREE.MeshStandardMaterial({
      color: 0xe6e0d2,
      emissive: 0x5c4218,
      emissiveIntensity: 0.45,
      flatShading: true,
      roughness: 0.72,
    });
    const mSilkBase = new THREE.MeshStandardMaterial({
      color: 0xc9d2dd,
      transparent: true,
      opacity: 0.55,
      flatShading: true,
    });
    const mHatched = new THREE.MeshStandardMaterial({
      color: 0x574c45,
      flatShading: true,
      roughness: 0.9,
    });

    this._matSac = mSac;
    this._matHatched = mHatched;

    const sacGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const padGeo = new THREE.CylinderGeometry(1.45, 1.85, 0.28, 7);

    // Place 16 Egg Sac clusters along the cave floor margins & cobweb corners!
    const zPositions = [-80, -64, -50, -34, -20, -4, 12, 28, 44, 60, 76, -72, -40, -10, 20, 52];
    for (let i = 0; i < zPositions.length; i++) {
      const z = zPositions[i];
      const cx = sampleCaveCenterX(z);
      const side = (i % 2 === 0 ? -1 : 1);
      const x = cx + side * (5.5 + (i % 3) * 3.4);
      const y = sampleCaveFloorY(x, z);

      const grp = new THREE.Group();
      grp.position.set(x, y, z);

      // Silken floor cradle pad
      const pad = new THREE.Mesh(padGeo, mSilkBase);
      pad.position.y = 0.12;
      grp.add(pad);

      // Cluster of 3 translucent silken egg spheres (1 main + 2 smaller)
      const sacMat = mSac.clone();
      const mainSac = new THREE.Mesh(sacGeo, sacMat);
      mainSac.position.set(0, 0.92, 0);
      mainSac.scale.set(1.0, 1.18, 1.0);
      grp.add(mainSac);

      const subA = new THREE.Mesh(sacGeo, sacMat);
      subA.position.set(0.75, 0.62, 0.45);
      subA.scale.setScalar(0.62);
      grp.add(subA);

      const subB = new THREE.Mesh(sacGeo, sacMat);
      subB.position.set(-0.68, 0.58, -0.48);
      subB.scale.setScalar(0.56);
      grp.add(subB);

      this.scene.add(grp);

      this.eggSacs.push({
        grp,
        mainSac,
        subA,
        subB,
        sacMat,
        x,
        y,
        z,
        state: 'INTACT', // 'INTACT' | 'HATCHING' | 'HATCHED'
        timer: 0,
        respawnTimer: 0,
        phase: i * 0.9,
      });
    }
  }

  _buildInstancedSpiderlings() {
    // Super-lightweight recognizable tiny spider mesh: body + 4 leg-pairs silhouette built into 1 small merged geometry!
    const bodyGeo = new THREE.OctahedronGeometry(0.24, 0);
    bodyGeo.scale(1.0, 0.65, 1.35);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x261d19, flatShading: true, roughness: 0.72 });
    this.bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, this.maxSpiderlings);
    this.bodyInst.frustumCulled = false;

    const legsGeo = new THREE.BoxGeometry(0.95, 0.09, 0.65);
    const legsMat = new THREE.MeshStandardMaterial({ color: 0x453226, flatShading: true, roughness: 0.8 });
    this.legsInst = new THREE.InstancedMesh(legsGeo, legsMat, this.maxSpiderlings);
    this.legsInst.frustumCulled = false;

    const eyesGeo = new THREE.BoxGeometry(0.16, 0.08, 0.08);
    const eyesMat = new THREE.MeshBasicMaterial({ color: 0x7eff4d });
    this.eyesInst = new THREE.InstancedMesh(eyesGeo, eyesMat, this.maxSpiderlings);
    this.eyesInst.frustumCulled = false;

    this.scene.add(this.bodyInst, this.legsInst, this.eyesInst);

    for (let i = 0; i < this.maxSpiderlings; i++) {
      this.spiderlings.push({
        active: false,
        x: 0,
        y: -200,
        z: 0,
        vx: 0,
        vz: 0,
        heading: 0,
        life: 0,
        scale: 1,
        scurryPhase: Math.random() * Math.PI * 2,
      });
    }
    this._dummy = new THREE.Object3D();
  }

  _spawnSwarmAt(x, y, z, count = 12) {
    let spawned = 0;
    for (let i = 0; i < this.maxSpiderlings && spawned < count; i++) {
      const sp = this.spiderlings[i];
      if (sp.active) continue;
      sp.active = true;
      const a = Math.random() * Math.PI * 2;
      const spd = 4.5 + Math.random() * 6.5;
      sp.x = x + Math.cos(a) * 0.8;
      sp.z = z + Math.sin(a) * 0.8;
      sp.y = y + 0.25;
      sp.vx = Math.cos(a) * spd;
      sp.vz = Math.sin(a) * spd;
      sp.heading = a;
      sp.life = 8.5 + Math.random() * 4.5;
      sp.scale = 0.75 + Math.random() * 0.55;
      spawned++;
    }
  }

  hatchEggsNear(x, z, radius = 38) {
    let count = 0;
    for (const sac of this.eggSacs) {
      if (sac.state !== 'INTACT') continue;
      if (Math.hypot(sac.x - x, sac.z - z) <= radius) {
        sac.state = 'HATCHING';
        sac.timer = 0;
        count++;
      }
    }
    return count;
  }

  resetAllEggs() {
    for (const sac of this.eggSacs) {
      sac.state = 'INTACT';
      sac.timer = 0;
      sac.respawnTimer = 0;
      sac.mainSac.visible = true;
      sac.subA.visible = true;
      sac.subB.visible = true;
      sac.mainSac.scale.set(1.0, 1.18, 1.0);
      sac.sacMat.color.setHex(0xe6e0d2);
      sac.sacMat.emissive.setHex(0x5c4218);
    }
    for (const sp of this.spiderlings) sp.active = false;
  }

  update(dt, carPos, carBoostActive = false) {
    this.time += dt;

    // 1. Update Egg Sacs (breathing pulse -> proximity trigger -> hatch burst!)
    for (const sac of this.eggSacs) {
      if (sac.state === 'INTACT') {
        const pulse = 1.0 + Math.sin(this.time * 3.0 + sac.phase) * 0.055;
        sac.mainSac.scale.set(pulse, 1.18 * (2.0 - pulse), pulse);
        sac.sacMat.emissiveIntensity = 0.35 + Math.sin(this.time * 3.0 + sac.phase) * 0.22;

        if (carPos && Math.hypot(carPos.x - sac.x, carPos.z - sac.z) < 13.5) {
          sac.state = 'HATCHING';
          sac.timer = 0;
        }
      } else if (sac.state === 'HATCHING') {
        sac.timer += dt;
        const throb = 1.0 + Math.sin(sac.timer * 32) * 0.18;
        sac.mainSac.scale.set(throb, throb * 1.15, throb);
        sac.sacMat.emissive.setHex(0xa8ff38);
        sac.sacMat.emissiveIntensity = 1.6;

        if (sac.timer >= 0.50) {
          // HATCH RUPTURE -> SPAWN TINY SPIDERLING SWARM!
          sac.state = 'HATCHED';
          sac.respawnTimer = 18.0;
          sac.mainSac.scale.set(1.2, 0.32, 1.2);
          sac.sacMat.color.setHex(0x574c45);
          sac.sacMat.emissive.setHex(0x000000);
          sac.subA.visible = false;
          this.stats.eggsHatched++;
          this.cave.emitBurst(sac.x, sac.y + 0.9, sac.z, 0xd8e0cc, 16, 9, 0.42, 12);
          this._spawnSwarmAt(sac.x, sac.y, sac.z, 12);
        }
      } else if (sac.state === 'HATCHED') {
        sac.respawnTimer -= dt;
        if (sac.respawnTimer <= 0) {
          sac.state = 'INTACT';
          sac.subA.visible = true;
          sac.mainSac.scale.set(1.0, 1.18, 1.0);
          sac.sacMat.color.setHex(0xe6e0d2);
          sac.sacMat.emissive.setHex(0x5c4218);
        }
      }
    }

    // 2. Update Scurrying Tiny Spiderling Swarm!
    let activeCount = 0;
    let onCarCount = 0;

    for (let i = 0; i < this.maxSpiderlings; i++) {
      const sp = this.spiderlings[i];
      if (!sp.active) {
        this._dummy.position.set(0, -200, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.bodyInst.setMatrixAt(i, this._dummy.matrix);
        this.legsInst.setMatrixAt(i, this._dummy.matrix);
        this.eyesInst.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        continue;
      }

      activeCount++;
      sp.scurryPhase += dt * 26.0;

      // Chase car if nearby (unless car fires turbo boost, which scatters them!)
      if (carPos) {
        const dx = carPos.x - sp.x;
        const dz = carPos.z - sp.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 26.0 && dist > 0.4) {
          const ux = dx / dist;
          const uz = dz / dist;
          if (carBoostActive && dist < 8.5) {
            sp.vx -= ux * 28.0 * dt;
            sp.vz -= uz * 28.0 * dt;
          } else {
            const zig = Math.sin(sp.scurryPhase * 0.35 + i) * 4.0;
            sp.vx += (ux * 16.5 - uz * zig) * dt;
            sp.vz += (uz * 16.5 + ux * zig) * dt;
          }
          if (dist < 4.2) onCarCount++;
        }
      }

      const spd = Math.hypot(sp.vx, sp.vz);
      if (spd > 11.5) {
        sp.vx = (sp.vx / spd) * 11.5;
        sp.vz = (sp.vz / spd) * 11.5;
      }
      sp.vx *= Math.exp(-dt * 1.1);
      sp.vz *= Math.exp(-dt * 1.1);
      sp.x += sp.vx * dt;
      sp.z += sp.vz * dt;
      sp.y = sampleCaveFloorY(sp.x, sp.z) + 0.16;
      if (spd > 0.3) sp.heading = Math.atan2(sp.vx, sp.vz);

      const s = sp.scale * Math.min(1, sp.life * 1.5);
      // Body
      this._dummy.position.set(sp.x, sp.y + Math.abs(Math.sin(sp.scurryPhase)) * 0.05, sp.z);
      this._dummy.rotation.set(0, sp.heading, Math.sin(sp.scurryPhase) * 0.14);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.bodyInst.setMatrixAt(i, this._dummy.matrix);

      // Scurrying legs silhouette
      this._dummy.rotation.set(0, sp.heading + Math.sin(sp.scurryPhase) * 0.25, 0);
      this._dummy.updateMatrix();
      this.legsInst.setMatrixAt(i, this._dummy.matrix);

      // Glowing tiny front eyes
      this._dummy.position.set(sp.x + Math.sin(sp.heading) * 0.26 * s, sp.y + 0.06, sp.z + Math.cos(sp.heading) * 0.26 * s);
      this._dummy.rotation.set(0, sp.heading, 0);
      this._dummy.updateMatrix();
      this.eyesInst.setMatrixAt(i, this._dummy.matrix);
    }

    this.bodyInst.instanceMatrix.needsUpdate = true;
    this.legsInst.instanceMatrix.needsUpdate = true;
    this.eyesInst.instanceMatrix.needsUpdate = true;
    this.stats.activeSpiderlings = activeCount;
    this.stats.spiderlingsOnCar = onCarCount;
  }
}
