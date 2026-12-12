import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Forest Rocky Canyon Environment with dirt road, mossy granite cliff walls,
 * towering redwood/pine trees, and stun-bait granite boulders!
 */
export class ForestCanyonWorld {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'ForestCanyonWorld';
    scene.add(this.root);

    this.boulders = [];

    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x7a654b, roughness: 0.94, metalness: 0.02 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x455c35, roughness: 0.92, metalness: 0.02 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x626668, roughness: 0.88, metalness: 0.08, flatShading: true });
    const mossRockMat = new THREE.MeshStandardMaterial({ color: 0x4e5c47, roughness: 0.90, metalness: 0.05, flatShading: true });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.94, metalness: 0.02 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x294426, roughness: 0.86, metalness: 0.02, flatShading: true });
    const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x355830, roughness: 0.86, metalness: 0.02, flatShading: true });

    // Forest canyon floor + compacted central dirt road track
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), grassMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.receiveShadow = true;
    this.root.add(floor);

    const road = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 240), dirtMat);
    road.position.y = 0.05;
    road.receiveShadow = true;
    this.root.add(road);

    // Wheel-rut shoulder berms along canyon road
    for (const side of [-1, 1]) {
      const rut = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 236), mossRockMat);
      rut.position.set(side * 12.8, 0.08, 0);
      rut.receiveShadow = true;
      this.root.add(rut);
    }

    // Steep rocky granite canyon rim cliffs flanking the forest road
    let rngState = 7731;
    const rand = () => {
      rngState = (rngState * 1664525 + 1013904223) >>> 0;
      return rngState / 4294967296;
    };

    for (const side of [-1, 1]) {
      for (let z = -105; z <= 105; z += 18) {
        const h = 18 + rand() * 20;
        const w = 16 + rand() * 12;
        const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(w, 1), rockMat);
        cliff.scale.set(1.15, h / w, 1.35);
        cliff.position.set(side * (78 + rand() * 14), h * 0.42, z + (rand() - 0.5) * 6);
        cliff.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.3);
        cliff.receiveShadow = true;
        cliff.castShadow = true;
        this.root.add(cliff);
      }
    }

    // Towering forest pines & redwoods framing the canyon valley
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tx = side * (24 + rand() * 44);
      const tz = -96 + rand() * 192;
      const th = 14 + rand() * 14;
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, th * 0.52, 7), barkMat);
      trunk.position.y = th * 0.26;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(4.2 - tier * 1.05, th * 0.36, 7),
          tier % 2 === 0 ? pineMat : pineLightMat
        );
        cone.position.y = th * 0.44 + tier * (th * 0.19);
        cone.castShadow = true;
        tree.add(cone);
      }
      this.root.add(tree);
    }

    // 6 Large Mossy Granite Stun-Bait Boulders placed strategically around the canyon clearing!
    const boulderCoords = [
      { x: -16, z: -18, r: 3.1 },
      { x:  17, z: -12, r: 3.3 },
      { x: -18, z:  16, r: 3.2 },
      { x:  16, z:  22, r: 3.0 },
      { x:  -6, z:  44, r: 3.4 },
      { x:   8, z: -46, r: 3.2 }
    ];
    for (const bc of boulderCoords) {
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(bc.r, 1), rockMat);
      mesh.scale.set(1.15, 0.88, 1.08);
      mesh.position.set(bc.x, bc.r * 0.62, bc.z);
      mesh.rotation.set(rand(), rand() * Math.PI, rand());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);

      // Moss cap on top of boulder
      const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(bc.r * 0.72, 1), mossRockMat);
      cap.scale.set(1.1, 0.35, 1.05);
      cap.position.set(bc.x, bc.r * 1.25, bc.z);
      this.root.add(cap);

      this.boulders.push({ x: bc.x, z: bc.z, radius: bc.r, mesh });
    }
  }
}

/**
 * Player-Drivable (or AI Auto-Demo) Forest Canyon Off-Road Rally Buggy!
 * Supports full manual WASD + Space turbo driving, boulder collision sliding,
 * AND realistic airborne tumbling & ground bounces when flipped by the Giant Stag Beetle!
 */
export class CanyonRallyBuggy {
  constructor(scene, world) {
    this.world = world;
    this.root = new THREE.Group();
    this.root.name = 'CanyonRallyBuggy';
    scene.add(this.root);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.42, metalness: 0.32 });
    const cageMat = new THREE.MeshStandardMaterial({ color: 0x252b30, roughness: 0.55, metalness: 0.62 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.90, metalness: 0.05 });
    const rimMat  = new THREE.MeshStandardMaterial({ color: 0xaab4bc, roughness: 0.35, metalness: 0.75 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0b5 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 4.75), bodyMat);
    chassis.position.y = 0.92;
    chassis.castShadow = true;
    this.root.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.35, 1.55), bodyMat);
    hood.position.set(0, 1.38, 1.45);
    hood.rotation.x = 0.14;
    this.root.add(hood);

    const rollCage = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.85, 2.05), cageMat);
    rollCage.position.set(0, 1.68, -0.15);
    rollCage.castShadow = true;
    this.root.add(rollCage);

    // Twin front bumper spotlights
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), lightMat);
      hl.rotation.x = Math.PI * 0.5;
      hl.position.set(sx, 1.05, 2.42);
      this.root.add(hl);
    }

    // 4 Oversized Off-Road Tires with Steerable Front Pivots
    this.wheels = [];
    this.frontPivots = [];
    const tireGeo = new THREE.CylinderGeometry(0.60, 0.60, 0.48, 14);
    tireGeo.rotateZ(Math.PI * 0.5);
    const rimGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.52, 8);
    rimGeo.rotateZ(Math.PI * 0.5);
    for (const [wx, wz, isFront] of [[-1.32, 1.55, true], [1.32, 1.55, true], [-1.32, -1.50, false], [1.32, -1.50, false]]) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.60, wz);
      const w = new THREE.Mesh(tireGeo, tireMat);
      w.castShadow = true;
      w.add(new THREE.Mesh(rimGeo, rimMat));
      piv.add(w);
      this.root.add(piv);
      this.wheels.push(w);
      if (isFront) this.frontPivots.push(piv);
    }

    this.pos = new THREE.Vector3(0, 0, 26);
    this.vel = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.yaw = Math.PI; // facing beetle (-Z)
    this.speed = 0;
    this.steerAngle = 0;
    this.airborne = false;
    this.grabbedByBeetle = false;
    this.autoDemo = true;
    this.tumbleQuat = new THREE.Quaternion();

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }

  launchFromFlip(linearVel, angularVel) {
    this.grabbedByBeetle = false;
    this.airborne = true;
    this.vel.copy(linearVel);
    this.angVel.copy(angularVel);
    this.tumbleQuat.copy(this.root.quaternion);
  }

  resetPosition() {
    this.grabbedByBeetle = false;
    this.airborne = false;
    this.pos.set(0, 0, 28);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.speed = 0;
    this.root.position.copy(this.pos);
    this.root.rotation.set(0, this.yaw, 0);
  }

  update(time, dt, input, beetle) {
    if (this.grabbedByBeetle) {
      // Positioned directly by GiantStagBeetle.mandibleGrabAnchor while clamped!
      for (const w of this.wheels) w.rotation.x += dt * 18;
      return;
    }

    if (this.airborne) {
      // Ballistic tumble & canyon ground bounce after beetle catapult-flip!
      this.vel.y -= 28.0 * dt;
      this.pos.addScaledVector(this.vel, dt);
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -66, 66);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -84, 84);

      const dq = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(this.angVel.x * dt, this.angVel.y * dt, this.angVel.z * dt)
      );
      this.tumbleQuat.multiply(dq);
      this.root.position.copy(this.pos);
      this.root.quaternion.copy(this.tumbleQuat);

      if (this.pos.y <= 0.1) {
        this.pos.y = 0;
        if (Math.abs(this.vel.y) > 5.5) {
          this.vel.y = -this.vel.y * 0.36;
          this.vel.x *= 0.65;
          this.vel.z *= 0.65;
          this.angVel.multiplyScalar(0.55);
        } else {
          // Self-right smoothly back onto all 4 wheels!
          this.airborne = false;
          this.speed = Math.hypot(this.vel.x, this.vel.z) * 0.4;
          this.yaw = Math.atan2(this.vel.x || 0, this.vel.z || 1);
          this.vel.set(0, 0, 0);
          this.root.rotation.set(0, this.yaw, 0);
        }
      }
      return;
    }

    let throttle = 0;
    let steer = 0;
    let boost = false;

    if (!this.autoDemo && input) {
      throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
      steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      boost = !!input.boost;
    } else {
      // Smart AI auto-demo driver: circles canyon clearing, weaves past boulders, keeps action engaging!
      const orbitAngle = time * 0.42;
      const targetX = Math.sin(orbitAngle) * 26;
      const targetZ = Math.cos(orbitAngle) * 32;
      const desiredYaw = Math.atan2(targetX - this.pos.x, targetZ - this.pos.z);
      const diff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
      steer = THREE.MathUtils.clamp(diff * 2.2, -1, 1);
      throttle = 0.78;
    }

    const maxSpd = boost ? 32.0 : 22.0;
    const accel = throttle !== 0 ? throttle * (boost ? 34.0 : 22.0) : -this.speed * 2.8;
    this.speed = THREE.MathUtils.clamp(this.speed + accel * dt, -11.0, maxSpd);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, steer * 0.52, Math.min(1, dt * 10));

    const turnDir = this.speed >= -0.2 ? 1 : -1;
    this.yaw += steer * 2.15 * turnDir * Math.min(1, Math.abs(this.speed) / 6.0 + 0.22) * dt;

    this.pos.x = THREE.MathUtils.clamp(this.pos.x + Math.sin(this.yaw) * this.speed * dt, -62, 62);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z + Math.cos(this.yaw) * this.speed * dt, -82, 82);
    this.pos.y = 0;

    // Gentle radial slide collision against canyon stun-boulders
    if (this.world && this.world.boulders) {
      for (const b of this.world.boulders) {
        const dx = this.pos.x - b.x;
        const dz = this.pos.z - b.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const minR = b.radius + 1.85;
        if (dist < minR) {
          this.pos.x = b.x + (dx / dist) * minR;
          this.pos.z = b.z + (dz / dist) * minR;
          this.speed *= 0.85;
        }
      }
    }

    this.root.position.copy(this.pos);
    this.root.rotation.set(0, this.yaw, -this.steerAngle * Math.min(1, Math.abs(this.speed) / 18) * 0.14);
    for (const p of this.frontPivots) p.rotation.y = this.steerAngle;
    for (const w of this.wheels) w.rotation.x += this.speed * 1.55 * dt;
  }
}
