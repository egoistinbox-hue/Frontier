// LooseCargoAndCranes.js — Ship-Tilt-Driven Loose Sliding/Swinging Containers + Breaking Cranes Dropping Cargo Onto Players!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { DECK_BOUNDS } from './StormOceanAndShip.js';

function createCorrugatedContainerMesh(width, height, length, colorHex) {
  const grp = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true, roughness: 0.48, metalness: 0.30 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d242b, flatShading: true, roughness: 0.56, metalness: 0.50 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xffd22b, emissive: 0x442a00, flatShading: true, roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), mainMat);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Corrugated steel vertical ribs along sides
  const ribCount = Math.max(3, Math.floor(length / 1.9));
  for (let i = 0; i < ribCount; i++) {
    const z = -length * 0.44 + (i / (ribCount - 1)) * (length * 0.88);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, height * 0.86, 0.24), mainMat);
    rib.position.z = z;
    grp.add(rib);
  }

  // Heavy corner castings & hazard bumper end strips
  for (const sz of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, height + 0.10, 0.36), trimMat);
    cap.position.z = sz * (length * 0.48);
    grp.add(cap);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.32, 0.42), hazardMat);
    stripe.position.set(0, -height * 0.32, sz * (length * 0.48));
    grp.add(stripe);
  }
  return grp;
}

/**
 * 1. LOOSE SLIDING & CABLE-SWINGING DECK CONTAINERS
 * Physically slide across the wet steel deck from one side to the other AND swing in wide pendulum arcs
 * driven directly by the ship's live rolling, pitching & yawing!
 */
export class LooseDeckCargoSystem {
  constructor(ship) {
    this.ship = ship;
    this.parent = ship.shipRoot;
    this.items = [];
    this.railSlams = 0;
    this.totalSwings = 0;

    this._buildLooseContainers();
  }

  _buildLooseContainers() {
    const palette = [0xd93829, 0xeb9b1a, 0x1d78c4, 0x229954, 0xe85d1a, 0x9b3cb8];

    // A) 8 Free-Sliding Loose Shipping Containers (slide completely across deck x ∈ [-15.8, +15.8]!)
    const slideZones = [
      { z: -86, x: -11, w: 3.6, h: 3.1, l: 8.8, c: palette[0] },
      { z: -54, x:  12, w: 3.6, h: 3.1, l: 9.2, c: palette[1] },
      { z: -32, x:  -9, w: 3.4, h: 2.9, l: 8.2, c: palette[2] },
      { z:  -6, x:  11, w: 3.6, h: 3.1, l: 9.0, c: palette[3] },
      { z:  16, x: -13, w: 3.4, h: 2.9, l: 8.4, c: palette[4] },
      { z:  42, x:  10, w: 3.6, h: 3.1, l: 9.2, c: palette[0] },
      { z:  64, x: -10, w: 3.5, h: 3.0, l: 8.6, c: palette[1] },
      { z:  88, x:  12, w: 3.6, h: 3.1, l: 8.8, c: palette[5] },
    ];

    for (let i = 0; i < slideZones.length; i++) {
      const cfg = slideZones[i];
      const mesh = createCorrugatedContainerMesh(cfg.w, cfg.h, cfg.l, cfg.c);
      mesh.position.set(cfg.x, cfg.h * 0.5 + 0.05, cfg.z);
      this.parent.add(mesh);

      this.items.push({
        kind: 'SLIDER',
        mesh,
        x: cfg.x,
        y: cfg.h * 0.5 + 0.05,
        z: cfg.z,
        baseZ: cfg.z,
        vx: (i % 2 === 0 ? 1 : -1) * 3.5,
        vz: 0,
        yaw: (Math.random() - 0.5) * 0.12,
        yawVel: 0,
        halfW: cfg.w * 0.5,
        halfL: cfg.l * 0.5,
        height: cfg.h,
        friction: 1.45 + (i % 3) * 0.35, // Slightly staggered break-away so containers slide in organic waves!
        sparkCooldown: 0,
        lastSide: Math.sign(cfg.x) || 1,
      });
    }

    // B) 3 Broken-Lash PENDULUM-SWINGING Containers (one steel chain still tethered to a deck bollard — swings wildly side-to-side!)
    const swingSpecs = [
      { anchorZ: -42, armLen: 12.5, c: 0xff5a18 },
      { anchorZ:   6, armLen: 13.0, c: 0xf4b41a },
      { anchorZ:  54, armLen: 12.5, c: 0x2692e8 },
    ];
    const chainMat = new THREE.MeshStandardMaterial({ color: 0xc2d0dc, roughness: 0.35, metalness: 0.78 });
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xffc82b, flatShading: true, roughness: 0.45 });

    for (let i = 0; i < swingSpecs.length; i++) {
      const sp = swingSpecs[i];
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 1.3, 8), bollardMat);
      bollard.position.set(0, 0.65, sp.anchorZ);
      this.parent.add(bollard);

      const mesh = createCorrugatedContainerMesh(3.4, 2.9, 7.6, sp.c);
      this.parent.add(mesh);

      const chainGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 6);
      chainGeo.rotateX(Math.PI / 2);
      const chainMesh = new THREE.Mesh(chainGeo, chainMat);
      this.parent.add(chainMesh);

      this.items.push({
        kind: 'SWINGER',
        mesh,
        chainMesh,
        anchorX: 0,
        anchorZ: sp.anchorZ,
        armLen: sp.armLen,
        angle: (i % 2 === 0 ? 1 : -1) * 0.85,
        angVel: 0,
        x: 0,
        y: 1.5,
        z: sp.anchorZ + sp.armLen,
        vx: 0,
        vz: 0,
        halfW: 2.2,
        halfL: 3.9,
        height: 2.9,
        sparkCooldown: 0,
        lastSide: i % 2 === 0 ? 1 : -1,
      });
    }
  }

  releaseAllSurge() {
    const dir = this.ship.deckAccelX >= 0 ? 1 : -1;
    for (const it of this.items) {
      if (it.kind === 'SLIDER') {
        it.vx += dir * (13.0 + Math.random() * 5.0);
        it.yawVel += (Math.random() - 0.5) * 1.4;
      } else {
        it.angVel += dir * 2.4;
      }
    }
  }

  update(dt) {
    const ax = this.ship.deckAccelX;
    const az = this.ship.deckAccelZ;
    const maxSlideX = DECK_BOUNDS.halfWidth - 2.3;

    for (const it of this.items) {
      it.sparkCooldown = Math.max(0, it.sparkCooldown - dt);

      if (it.kind === 'SLIDER') {
        // True ship-tilt gravity acceleration across the slick rain-soaked steel deck!
        let netAx = ax * 1.25;
        // Wet-deck sliding friction opposes motion (breaks free cleanly whenever roll slope builds!)
        if (Math.abs(it.vx) > 0.15) {
          netAx -= Math.sign(it.vx) * it.friction;
        } else if (Math.abs(netAx) < it.friction * 0.9) {
          netAx = 0;
          it.vx *= 0.85;
        }

        it.vx += netAx * dt;
        it.vx = THREE.MathUtils.clamp(it.vx, -24, 24);
        it.x += it.vx * dt;

        // Subtle pitch fore/aft creep around its zone
        it.vz += (az * 0.45 + (it.baseZ - it.z) * 1.4) * dt;
        it.vz *= Math.exp(-dt * 2.2);
        it.z += it.vz * dt;

        // Slight fishtail yaw when skidding fast!
        it.yawVel += (-it.yaw * 4.0 + it.vx * 0.015 * Math.sin(this.ship.time * 2.2 + it.baseZ)) * dt;
        it.yawVel *= Math.exp(-dt * 3.5);
        it.yaw = THREE.MathUtils.clamp(it.yaw + it.yawVel * dt, -0.35, 0.35);

        // Count full side-to-side cross-deck swings!
        if (Math.abs(it.x) > 5.0 && Math.sign(it.x) !== it.lastSide) {
          it.lastSide = Math.sign(it.x);
          this.totalSwings++;
        }

        // Steel guardrail slam with bright spark eruption & bounce!
        if (it.x > maxSlideX) {
          it.x = maxSlideX;
          if (it.vx > 3.2) {
            this.railSlams++;
            this.ship.emitSparks(maxSlideX + 1.5, 1.4, it.z, 18, 15);
          }
          it.vx = -Math.abs(it.vx) * 0.34;
          it.yawVel -= 0.8;
        } else if (it.x < -maxSlideX) {
          it.x = -maxSlideX;
          if (it.vx < -3.2) {
            this.railSlams++;
            this.ship.emitSparks(-maxSlideX - 1.5, 1.4, it.z, 18, 15);
          }
          it.vx = Math.abs(it.vx) * 0.34;
          it.yawVel += 0.8;
        }

        // Friction screech sparks under fast-sliding steel corners
        if (Math.abs(it.vx) > 6.5 && it.sparkCooldown <= 0) {
          it.sparkCooldown = 0.16;
          this.ship.emitSparks(it.x, 0.2, it.z, 3, 7);
        }

        it.mesh.position.set(it.x, it.y, it.z);
        it.mesh.rotation.set(0, it.yaw, 0);
      } else {
        // SWINGER: Pendulum tethered on one corner — swings wildly across the entire deck from Port <-> Starboard!
        const tangAccel = ax * Math.cos(it.angle) - az * Math.sin(it.angle);
        const angAcc = tangAccel / it.armLen - it.angVel * 0.38;
        it.angVel += angAcc * dt;
        it.angle += it.angVel * dt;

        // Clamp pendulum sweep before smashing guardrails (±1.22 rad sweeps x ∈ [-12, +12]!)
        if (it.angle > 1.24) {
          it.angle = 1.24;
          if (it.angVel > 0.4) {
            this.railSlams++;
            this.ship.emitSparks(it.x, 1.2, it.z, 14, 14);
          }
          it.angVel = -Math.abs(it.angVel) * 0.45;
        } else if (it.angle < -1.24) {
          it.angle = -1.24;
          if (it.angVel < -0.4) {
            this.railSlams++;
            this.ship.emitSparks(it.x, 1.2, it.z, 14, 14);
          }
          it.angVel = Math.abs(it.angVel) * 0.45;
        }

        const prevX = it.x;
        const prevZ = it.z;
        it.x = it.anchorX + Math.sin(it.angle) * it.armLen;
        it.z = it.anchorZ + Math.cos(it.angle) * it.armLen;
        it.vx = (it.x - prevX) / Math.max(0.001, dt);
        it.vz = (it.z - prevZ) / Math.max(0.001, dt);

        if (Math.abs(it.angle) > 0.35 && Math.sign(it.angle) !== it.lastSide) {
          it.lastSide = Math.sign(it.angle);
          this.totalSwings++;
        }

        it.mesh.position.set(it.x, it.y, it.z);
        it.mesh.rotation.set(0, it.angle, 0);

        // Update taut steel tether chain from bollard to swinging container!
        const mx = (it.anchorX + it.x) * 0.5;
        const mz = (it.anchorZ + it.z) * 0.5;
        it.chainMesh.position.set(mx, 0.95, mz);
        it.chainMesh.rotation.set(0, it.angle, 0);
        it.chainMesh.scale.set(1, 1, it.armLen);

        if (Math.abs(it.angVel) > 0.9 && it.sparkCooldown <= 0) {
          it.sparkCooldown = 0.14;
          this.ship.emitSparks(it.x, 0.25, it.z, 4, 8);
        }
      }
    }
  }
}

/**
 * 2. BREAKING OVERHEAD DECK CRANES THAT SNAP & DROP CARGO ONTO PLAYERS!
 * 4 towering shipboard cranes carrying heavy swaying containers overhead:
 * SWAYING -> STRAINING (sparks + red deck drop-zone ring + cracking boom) -> DROPPING -> SMASHED_SLIDING -> RECOVERING!
 */
export class BreakingCraneSystem {
  constructor(ship) {
    this.ship = ship;
    this.parent = ship.shipRoot;
    this.cranes = [];
    this.cranesBroken = 0;
    this.cargoDropsLanded = 0;
    this.lastEvent = 'STORM CRANES SWAYING OVERHEAD — WATCH FOR BREAKING BOOMS!';
    this._buildCranes();
  }

  _buildCranes() {
    const mYellow = new THREE.MeshStandardMaterial({ color: 0xefa91a, flatShading: true, roughness: 0.46, metalness: 0.35 });
    const mRed = new THREE.MeshStandardMaterial({ color: 0xc92c24, flatShading: true, roughness: 0.48, metalness: 0.32 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x222a33, flatShading: true, roughness: 0.56, metalness: 0.45 });
    const mCable = new THREE.MeshStandardMaterial({ color: 0xd0dce6, roughness: 0.35, metalness: 0.75 });

    const craneConfigs = [
      { z: -68, side: -1, cargoColor: 0xe64a19 },
      { z: -20, side:  1, cargoColor: 0x26a65b },
      { z:  28, side: -1, cargoColor: 0x1e88e5 },
      { z:  74, side:  1, cargoColor: 0xf4b41a },
    ];

    for (let i = 0; i < craneConfigs.length; i++) {
      const cfg = craneConfigs[i];
      const baseX = cfg.side * 19.6;

      // Pedestal Tower anchored to ship gunwale
      const towerGrp = new THREE.Group();
      towerGrp.position.set(baseX, 0, cfg.z);

      const ped = new THREE.Mesh(new THREE.BoxGeometry(3.8, 22.0, 4.4), mYellow);
      ped.position.y = 11.0;
      ped.castShadow = true;
      towerGrp.add(ped);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 4.8), mRed);
      cab.position.set(-cfg.side * 1.4, 21.0, 0);
      cab.castShadow = true;
      towerGrp.add(cab);

      // Warning strobe beacon on top of crane
      const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2211, emissiveIntensity: 0.5 });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), beaconMat);
      beacon.position.set(0, 23.6, 0);
      towerGrp.add(beacon);

      // Hinged Lattice Steel Boom extending out OVER the racing corridor (fractures & drops when breaking!)
      const boomPivot = new THREE.Group();
      boomPivot.position.set(0, 22.2, 0);
      const boomLen = 26.0;
      const boomBeam = new THREE.Mesh(new THREE.BoxGeometry(boomLen, 1.8, 2.2), mYellow);
      boomBeam.position.set(-cfg.side * (boomLen * 0.5), 1.6, 0);
      boomBeam.rotation.z = -cfg.side * 0.14;
      boomBeam.castShadow = true;
      boomPivot.add(boomBeam);

      // Diagonal truss struts along boom
      for (let k = 1; k <= 5; k++) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 2.4), mDark);
        strut.position.set(-cfg.side * (k * 4.4), 1.6 + k * 0.55, 0);
        strut.rotation.z = 0.45;
        boomPivot.add(strut);
      }

      // Hoist trolley pulley block near center of deck
      const trolleyX = -cfg.side * 19.6; // Places suspended load right around x ≈ 0 (center of deck!)
      const trolleyY = 4.2;
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), mRed);
      trolley.position.set(trolleyX, trolleyY, 0);
      boomPivot.add(trolley);

      // Dangling broken steel hoist cable (visible swinging from trolley)
      const cableGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 5);
      const cableMesh = new THREE.Mesh(cableGeo, mCable);
      boomPivot.add(cableMesh);

      towerGrp.add(boomPivot);
      this.parent.add(towerGrp);

      // Heavy Suspended / Falling Shipping Container Cargo!
      const cargoW = 3.8, cargoH = 3.1, cargoL = 9.2;
      const cargoMesh = createCorrugatedContainerMesh(cargoW, cargoH, cargoL, cfg.cargoColor);
      this.parent.add(cargoMesh);

      // Glowing RED DANGER DROP-ZONE WARNING RING on the steel deck directly beneath the breaking crane!
      const warnGrp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
      const ringOuter = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.8, 24), ringMat);
      ringOuter.rotation.x = -Math.PI / 2;
      const ringInner = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.2, 20), ringMat);
      ringInner.rotation.x = -Math.PI / 2;
      warnGrp.add(ringOuter, ringInner);
      warnGrp.position.set(0, 0.14, cfg.z);
      warnGrp.visible = false;
      this.parent.add(warnGrp);

      this.cranes.push({
        idx: i,
        side: cfg.side,
        baseX,
        z: cfg.z,
        boomPivot,
        trolleyLocalPos: new THREE.Vector3(trolleyX, trolleyY, 0),
        cableMesh,
        beaconMat,
        cargoMesh,
        warnGrp,
        ringOuter,
        state: 'SWAYING', // 'SWAYING' | 'STRAINING' | 'DROPPING' | 'SMASHED_SLIDING' | 'RECOVERING'
        stateTimer: 0,
        cooldown: 2.0 + i * 2.5,
        boomBreakAngle: 0,
        swayAngle: (i % 2 === 0 ? 1 : -1) * 0.22,
        swayVel: 0,
        ropeLen: 9.2,
        // Cargo ship-local physics
        x: 0,
        y: 17.0,
        zPos: cfg.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotZ: 0,
        halfW: cargoW * 0.5,
        halfL: cargoL * 0.5,
        height: cargoH,
        sparkTimer: 0,
      });
    }
  }

  triggerCraneBreak(crane) {
    if (!crane || crane.state !== 'SWAYING') return false;
    crane.state = 'STRAINING';
    crane.stateTimer = 0;
    this.cranesBroken++;
    this.lastEvent = `CRANE #${crane.idx + 1} SNAPPING! WATCH RED DROP ZONE ON DECK!`;
    return true;
  }

  triggerNearestCraneBreak(targetZ) {
    let best = null;
    let bestD = Infinity;
    for (const c of this.cranes) {
      if (c.state !== 'SWAYING') continue;
      const d = Math.abs(c.z - targetZ);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) {
      // Force reset the oldest smashed crane and immediately break it!
      best = this.cranes[0];
      best.state = 'SWAYING';
      best.boomBreakAngle = 0;
      best.y = 17.0;
    }
    return this.triggerCraneBreak(best);
  }

  resetAllCranes() {
    for (const c of this.cranes) {
      c.state = 'SWAYING';
      c.stateTimer = 0;
      c.cooldown = 2.0 + c.idx * 2.0;
      c.boomBreakAngle = 0;
      c.boomPivot.rotation.z = 0;
      c.warnGrp.visible = false;
    }
  }

  // Returns all active falling/dropped deck hazards for collision & AI dodging
  getActiveDropHazards() {
    const out = [];
    for (const c of this.cranes) {
      if (c.state === 'STRAINING' || c.state === 'DROPPING') {
        out.push({ x: c.x, z: c.zPos, radius: 6.2, imminent: true, y: c.y, crane: c });
      } else if (c.state === 'SMASHED_SLIDING') {
        out.push({ x: c.x, z: c.zPos, halfW: c.halfW, halfL: c.halfL, imminent: false, y: c.y, vx: c.vx, crane: c });
      }
    }
    return out;
  }

  update(dt, racers = []) {
    const ax = this.ship.deckAccelX;
    const maxSlideX = DECK_BOUNDS.halfWidth - 2.4;

    for (const c of this.cranes) {
      c.stateTimer += dt;
      c.cooldown = Math.max(0, c.cooldown - dt);
      c.sparkTimer = Math.max(0, c.sparkTimer - dt);

      // Compute pulley anchor position in shipRoot local space accounting for boom fracture angle!
      const cosB = Math.cos(c.boomPivot.rotation.z);
      const sinB = Math.sin(c.boomPivot.rotation.z);
      const anchorX = c.baseX + (c.trolleyLocalPos.x * cosB - c.trolleyLocalPos.y * sinB);
      const anchorY = 22.2 + (c.trolleyLocalPos.x * sinB + c.trolleyLocalPos.y * cosB);

      if (c.state === 'SWAYING') {
        c.boomBreakAngle = THREE.MathUtils.lerp(c.boomBreakAngle, 0, Math.min(1, dt * 4));
        c.boomPivot.rotation.z = c.boomBreakAngle;
        c.beaconMat.emissiveIntensity = 0.45 + 0.35 * Math.sin(this.ship.time * 4 + c.idx);
        c.warnGrp.visible = false;

        // Pendulum sway of suspended cargo overhead driven by ship roll & yaw!
        const swAcc = (ax * 0.9 - Math.sin(c.swayAngle) * 18.0) / c.ropeLen - c.swayVel * 0.45;
        c.swayVel += swAcc * dt;
        c.swayAngle = THREE.MathUtils.clamp(c.swayAngle + c.swayVel * dt, -0.68, 0.68);

        c.x = anchorX + Math.sin(c.swayAngle) * c.ropeLen;
        c.y = anchorY - Math.cos(c.swayAngle) * c.ropeLen;
        c.zPos = c.z;
        c.rotZ = c.swayAngle * 0.7;

        c.cargoMesh.position.set(c.x, c.y, c.zPos);
        c.cargoMesh.rotation.set(0, 0, c.rotZ);

        // Stretch steel hoist cable from pulley to swaying cargo
        c.cableMesh.visible = true;
        c.cableMesh.position.set(
          c.trolleyLocalPos.x + Math.sin(c.swayAngle) * (c.ropeLen * 0.5),
          c.trolleyLocalPos.y - Math.cos(c.swayAngle) * (c.ropeLen * 0.5),
          0
        );
        c.cableMesh.rotation.z = c.swayAngle;
        c.cableMesh.scale.set(1, c.ropeLen, 1);

        // Auto-break crane right ahead of approaching players!
        if (c.cooldown <= 0) {
          for (const r of racers) {
            const dz = c.z - r.z;
            const approaching = (r.dir > 0 && dz > 14 && dz < 48) || (r.dir < 0 && dz < -14 && dz > -48);
            if (approaching && Math.abs(r.x - c.x) < 14) {
              this.triggerCraneBreak(c);
              break;
            }
          }
        }
      } else if (c.state === 'STRAINING') {
        // 1.30s dramatic telegraph: crane fractures, sparks fly, red drop-zone ring pulses on deck!
        const f = THREE.MathUtils.clamp(c.stateTimer / 1.30, 0, 1);
        c.boomBreakAngle = c.side * (0.20 * f + Math.sin(c.stateTimer * 35) * 0.025);
        c.boomPivot.rotation.z = c.boomBreakAngle;
        c.beaconMat.emissiveIntensity = 3.4 * (0.5 + 0.5 * Math.sin(c.stateTimer * 24));

        // Sway violently while straining
        c.swayVel += (ax * 0.9 - Math.sin(c.swayAngle) * 18.0) / c.ropeLen * dt;
        c.swayAngle = THREE.MathUtils.clamp(c.swayAngle + c.swayVel * dt, -0.65, 0.65);

        c.x = anchorX + Math.sin(c.swayAngle) * c.ropeLen;
        c.y = anchorY - Math.cos(c.swayAngle) * c.ropeLen;
        c.zPos = c.z;
        c.cargoMesh.position.set(c.x, c.y, c.zPos);
        c.cargoMesh.rotation.set(Math.sin(c.stateTimer * 28) * 0.06, 0, c.swayAngle * 0.7);

        c.cableMesh.visible = true;
        c.cableMesh.position.set(
          c.trolleyLocalPos.x + Math.sin(c.swayAngle) * (c.ropeLen * 0.5),
          c.trolleyLocalPos.y - Math.cos(c.swayAngle) * (c.ropeLen * 0.5),
          0
        );
        c.cableMesh.rotation.z = c.swayAngle;
        c.cableMesh.scale.set(1, c.ropeLen, 1);

        // Pulsing RED DANGER DROP-ZONE directly under falling container!
        c.warnGrp.visible = true;
        c.warnGrp.position.set(c.x, 0.16, c.zPos);
        const pulse = 1.25 - f * 0.45 + Math.sin(c.stateTimer * 20) * 0.08;
        c.ringOuter.scale.setScalar(pulse);

        if (c.sparkTimer <= 0) {
          c.sparkTimer = 0.09;
          this.ship.emitSparks(anchorX, anchorY, c.z, 8, 12);
        }

        if (c.stateTimer >= 1.30) {
          // SNAP!! Cable breaks & cargo plunges down onto the deck!
          c.state = 'DROPPING';
          c.stateTimer = 0;
          c.vx = c.swayVel * c.ropeLen * 0.6;
          c.vy = -4.0;
          c.vz = 0;
          this.ship.emitSparks(anchorX, anchorY, c.z, 30, 18);
          this.lastEvent = `CRANE #${c.idx + 1} CABLE SNAPPED — CARGO DROPPING ONTO DECK!`;
        }
      } else if (c.state === 'DROPPING') {
        // Broken boom slumps sharply downward & snapped cable dangles loose!
        c.boomBreakAngle = THREE.MathUtils.lerp(c.boomBreakAngle, c.side * 0.48, Math.min(1, dt * 6.5));
        c.boomPivot.rotation.z = c.boomBreakAngle;
        c.cableMesh.scale.set(1, 3.8, 1);
        c.cableMesh.position.set(c.trolleyLocalPos.x, c.trolleyLocalPos.y - 2.0, 0);
        c.cableMesh.rotation.z = c.swayAngle * 1.4;

        c.vy -= 34.0 * dt;
        c.vx += ax * 0.4 * dt;
        c.x = THREE.MathUtils.clamp(c.x + c.vx * dt, -maxSlideX, maxSlideX);
        c.y += c.vy * dt;
        c.rotZ = THREE.MathUtils.lerp(c.rotZ, 0, Math.min(1, dt * 4));
        c.cargoMesh.position.set(c.x, c.y, c.zPos);
        c.cargoMesh.rotation.set(0, 0, c.rotZ);
        c.warnGrp.position.set(c.x, 0.16, c.zPos);

        // DECK IMPACT SMASH!
        if (c.y <= c.height * 0.5 + 0.05) {
          c.y = c.height * 0.5 + 0.05;
          c.vy = 0;
          c.rotZ = 0;
          c.state = 'SMASHED_SLIDING';
          c.stateTimer = 0;
          c.warnGrp.visible = false;
          this.cargoDropsLanded++;
          this.ship.emitSparks(c.x, 0.8, c.zPos, 42, 20);
          this.ship.emitSprayBurst(c.x, 1.0, c.zPos, 18, 16);
          this.lastEvent = `CARGO SMASHED ON DECK! NOW SLIDING LOOSE IN THE STORM!`;
        }
      } else if (c.state === 'SMASHED_SLIDING') {
        // Fallen cargo becomes a live loose sliding obstacle whipping across the rolling deck!
        c.boomPivot.rotation.z = c.side * 0.48;
        c.vx += ax * 1.2 * dt;
        c.vx *= Math.exp(-dt * 0.45);
        c.x += c.vx * dt;
        if (c.x > maxSlideX) {
          c.x = maxSlideX;
          if (c.vx > 3) this.ship.emitSparks(maxSlideX + 1.2, 1.2, c.zPos, 14, 14);
          c.vx = -Math.abs(c.vx) * 0.35;
        } else if (c.x < -maxSlideX) {
          c.x = -maxSlideX;
          if (c.vx < -3) this.ship.emitSparks(-maxSlideX - 1.2, 1.2, c.zPos, 14, 14);
          c.vx = Math.abs(c.vx) * 0.35;
        }
        c.cargoMesh.position.set(c.x, c.y, c.zPos);
        c.cargoMesh.rotation.set(0, 0, 0);

        if (c.stateTimer >= 6.8) {
          c.state = 'RECOVERING';
          c.stateTimer = 0;
        }
      } else if (c.state === 'RECOVERING') {
        // Crane hydraulics hoist boom back up & re-rig fresh suspended cargo!
        const f = THREE.MathUtils.clamp(c.stateTimer / 2.0, 0, 1);
        c.boomBreakAngle = THREE.MathUtils.lerp(c.side * 0.48, 0, f);
        c.boomPivot.rotation.z = c.boomBreakAngle;
        c.y = THREE.MathUtils.lerp(c.height * 0.5 + 0.05, anchorY - c.ropeLen, f);
        c.x = THREE.MathUtils.lerp(c.x, anchorX, f);
        c.cargoMesh.position.set(c.x, c.y, c.zPos);
        c.cableMesh.visible = f > 0.25;
        if (f >= 1.0) {
          c.state = 'SWAYING';
          c.stateTimer = 0;
          c.cooldown = 5.5 + Math.random() * 4.5;
        }
      }
    }
  }
}
