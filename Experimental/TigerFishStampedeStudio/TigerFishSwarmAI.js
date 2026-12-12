// TigerFishSwarmAI.js — True 3D Organic School-of-Fish Boid Swarm
// Varying depths (underwater -> surface -> aerial breaches), varying curved headings, 3D banking/pitching,
// organic boid separation/alignment/cohesion, and swirling ocean current eddies all migrating generally in +Z!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import {
  buildHornedTigerFishGeometry,
  createTigerFishSwarmMaterial,
} from './HornedTigerFishMesh.js';

export const FORMATIONS = [
  { id: 'ORGANIC_SCHOOL',  label: 'Organic Migration School',    duration: 10.0 },
  { id: 'SWIRL_RIBBONS',   label: 'Swirling Current Ribbons',    duration: 9.5 },
  { id: 'BREACHING_SURGE', label: 'Breaching Leap Surge',        duration: 9.0 },
  { id: 'SPLIT_STREAMS',   label: 'Split-Current Baitball',      duration: 9.5 },
  { id: 'PREDATOR_RUSH',   label: 'Dense Migration Rush',        duration: 8.5 },
];

const MAX_SWARM = 128;
const MAX_BURSTS = 110;

export class TigerFishSwarmManager {
  constructor(scene, world, craft, themeKey = 'tigerOrange') {
    this.scene = scene;
    this.world = world;
    this.craft = craft;
    this.themeKey = themeKey;

    this.maxActiveFish = 104;
    this.chargeSpeedMul = 1.0;
    this.formationIdx = 0;
    this.formationTimer = 0;
    this.lockedFormation = null;
    this.lockTimer = 0;

    // Gentle organic safe pocket drift for Auto-Weave Pilot hint
    this.safeLaneX = 0;
    this.simTime = 0;

    this.stats = {
      distanceM: 0,
      fishDodged: 0,
      activeFish: 0,
      grazeStreak: 0,
      bestStreak: 0,
      totalGrazes: 0,
      directHits: 0,
      lastEvent: 'ORGANIC HORNED TIGERFISH SCHOOL — WEAVE THROUGH THE CURRENT!',
      lastEventTimer: 2.8,
      grazeFlash: 0,
      hitFlash: 0,
    };

    // Per-fish 3D boid state pool
    this.fishPool = [];
    for (let i = 0; i < MAX_SWARM; i++) {
      this.fishPool.push({
        active: false,
        x: 0,
        y: 0.4,
        z: -240,
        vx: 0,
        vy: 0,
        vz: 18,
        yaw: 0,
        pitch: 0,
        roll: 0,
        scale: 1.0,
        variant: 'CHARGER',
        prefDepth: 0.35,      // Organic preferred swim height (-0.75 underwater .. +1.2 surface)
        breachTimer: 2 + Math.random() * 6,
        isAirborne: false,
        swimPhase: Math.random() * Math.PI * 2,
        swimFreq: 10.0 + Math.random() * 3.0,
        turnSeed: Math.random() * 100,
        hitRadius: 1.15,
        grazeRadius: 2.8,
        grazed: false,
        dodged: false,
        flash: 0,
        chargePitch: 0,
      });
    }

    this._dummy = new THREE.Object3D();
    this._colorTmp = new THREE.Color();

    this._buildSwarmMeshes(themeKey);
    this._buildHeroShowcaseFish(themeKey);
    this._buildBurstParticles();

    this.seedInitialSchool();
  }

  _buildSwarmMeshes(themeKey) {
    this.fishGeo = buildHornedTigerFishGeometry(themeKey, 1.0);
    this.fishMat = createTigerFishSwarmMaterial();

    this.paramArray = new Float32Array(MAX_SWARM * 4);
    this.paramAttr = new THREE.InstancedBufferAttribute(this.paramArray, 4);
    this.paramAttr.setUsage(THREE.DynamicDrawUsage);
    this.fishGeo.setAttribute('aFishParam', this.paramAttr);

    this.swarmMesh = new THREE.InstancedMesh(this.fishGeo, this.fishMat, MAX_SWARM);
    this.swarmMesh.castShadow = true;
    this.swarmMesh.receiveShadow = true;
    this.swarmMesh.frustumCulled = false;

    const cInit = new THREE.Color(0xffffff);
    for (let i = 0; i < MAX_SWARM; i++) this.swarmMesh.setColorAt(i, cInit);
    if (this.swarmMesh.instanceColor) this.swarmMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.swarmMesh);

    // Surface foam wakes (only visible when fish slices near the waterline y in [-0.35, +1.0]!)
    const wakeGeo = new THREE.PlaneGeometry(0.95, 4.6);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe6fcff,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    this.wakeMesh = new THREE.InstancedMesh(wakeGeo, wakeMat, MAX_SWARM);
    this.wakeMesh.frustumCulled = false;
    this.scene.add(this.wakeMesh);

    // Waterline breach splash rings
    const ringGeo = new THREE.RingGeometry(0.65, 1.12, 10);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    this.bowRingMesh = new THREE.InstancedMesh(ringGeo, ringMat, MAX_SWARM);
    this.bowRingMesh.frustumCulled = false;
    this.scene.add(this.bowRingMesh);
  }

  _buildHeroShowcaseFish(themeKey) {
    this.heroPos = new THREE.Vector3(54, 1.15, -14);
    this.heroGeo = buildHornedTigerFishGeometry(themeKey, 1.12);
    this.heroMat = createTigerFishSwarmMaterial();
    const hParam = new Float32Array([0, 9.2, 0.08, 0.0]);
    this.heroParamAttr = new THREE.InstancedBufferAttribute(hParam, 4);
    this.heroGeo.setAttribute('aFishParam', this.heroParamAttr);

    this.heroMesh = new THREE.InstancedMesh(this.heroGeo, this.heroMat, 1);
    this.heroMesh.castShadow = true;
    this.heroMesh.frustumCulled = false;
    this.heroMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.scene.add(this.heroMesh);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.heroPos.x, 0.05, this.heroPos.z);
    this.heroRipple = ring;
    this.scene.add(ring);
  }

  setTheme(themeKey) {
    this.themeKey = themeKey;
    const newGeo = buildHornedTigerFishGeometry(themeKey, 1.0);
    newGeo.setAttribute('aFishParam', this.paramAttr);
    this.swarmMesh.geometry.dispose();
    this.swarmMesh.geometry = newGeo;
    this.fishGeo = newGeo;

    const newHeroGeo = buildHornedTigerFishGeometry(themeKey, 1.12);
    newHeroGeo.setAttribute('aFishParam', this.heroParamAttr);
    this.heroMesh.geometry.dispose();
    this.heroMesh.geometry = newHeroGeo;
    this.heroGeo = newHeroGeo;
  }

  _buildBurstParticles() {
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.burstMesh = new THREE.InstancedMesh(geo, mat, MAX_BURSTS);
    this.burstMesh.frustumCulled = false;
    this.bursts = [];
    for (let i = 0; i < MAX_BURSTS; i++) {
      this.bursts.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
        scale: 1,
      });
      this.burstMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.burstMesh);
  }

  _emitBurst(x, y, z, count, colorHex, speed = 11) {
    const col = new THREE.Color(colorHex);
    let spawned = 0;
    for (let i = 0; i < MAX_BURSTS && spawned < count; i++) {
      const b = this.bursts[i];
      if (b.active) continue;
      b.active = true;
      b.pos.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      b.vel.set(Math.cos(ang) * spd, 2.8 + Math.random() * 6.5, Math.sin(ang) * spd + 3.5);
      b.life = 0.32 + Math.random() * 0.35;
      b.maxLife = b.life;
      b.scale = 0.55 + Math.random() * 0.95;
      this.burstMesh.setColorAt(i, col);
      spawned++;
    }
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
  }

  getCurrentFormation() {
    if (this.lockedFormation) {
      return FORMATIONS.find((f) => f.id === this.lockedFormation) || FORMATIONS[0];
    }
    return FORMATIONS[this.formationIdx % FORMATIONS.length];
  }

  triggerFormation(formationId) {
    const idx = FORMATIONS.findIndex((f) => f.id === formationId);
    if (idx >= 0) {
      this.formationIdx = idx;
      this.formationTimer = 0;
      this.lockedFormation = formationId;
      this.lockTimer = 10.0;
      this.stats.lastEvent = `SCHOOL FLOW: ${FORMATIONS[idx].label.toUpperCase()}`;
      this.stats.lastEventTimer = 2.6;
    }
  }

  resetRun() {
    for (let i = 0; i < MAX_SWARM; i++) this.fishPool[i].active = false;
    this.stats.distanceM = 0;
    this.stats.fishDodged = 0;
    this.stats.grazeStreak = 0;
    this.stats.totalGrazes = 0;
    this.stats.directHits = 0;
    this.stats.grazeFlash = 0;
    this.stats.hitFlash = 0;
    this.stats.lastEvent = 'NEW RUN — WEAVE THROUGH THE SWIRLING HORNED TIGERFISH SCHOOL!';
    this.stats.lastEventTimer = 2.5;
    this.seedInitialSchool();
  }

  _initFishInSchool(i, zPos) {
    const f = this.fishPool[i];
    const halfW = this.world.corridorHalfW - 1.8;

    // Organic school cluster centers rather than uniform grid lanes!
    const clusterAngle = (zPos * 0.045) + (i % 3) * 2.1;
    const clusterCenterX = Math.sin(clusterAngle) * (halfW * 0.58);
    const spreadX = (Math.random() - 0.5) * 12.0 + (Math.random() - 0.5) * 8.0;
    let x = THREE.MathUtils.clamp(clusterCenterX + spreadX, -halfW, halfW);

    // Random organic depth band: underwater (-0.75m), waterline (0.25..0.85m), or high surface skimmer (1.05m)
    const depthRoll = Math.random();
    let prefDepth = 0.55;
    if (depthRoll < 0.24) prefDepth = -0.68 + Math.random() * 0.45;       // Visible submerged swimmer
    else if (depthRoll < 0.80) prefDepth = 0.28 + Math.random() * 0.65;   // Waterline charger
    else prefDepth = 0.95 + Math.random() * 0.45;                         // High breaching skimmer

    const r = Math.random();
    const variant = r < 0.14 ? 'ALPHA' : (r < 0.36 ? 'STRIKER' : 'CHARGER');

    f.active = true;
    f.variant = variant;
    f.x = x;
    f.y = prefDepth;
    f.z = zPos;
    f.prefDepth = prefDepth;
    f.isAirborne = false;
    f.breachTimer = 1.2 + Math.random() * 5.0;
    f.grazed = false;
    f.dodged = false;
    f.flash = 0;
    f.chargePitch = 0;
    f.swimPhase = Math.random() * Math.PI * 2;
    f.turnSeed = Math.random() * 60;

    // Initial curved migration velocity (generally +Z, with organic lateral & vertical drift!)
    const initVx = (Math.random() - 0.5) * 8.5;
    const initVy = (Math.random() - 0.5) * 1.8;
    if (variant === 'ALPHA') {
      f.scale = 1.32;
      f.vz = 17.5 + Math.random() * 2.5;
      f.swimFreq = 8.4 + Math.random() * 1.4;
      f.hitRadius = 1.45;
      f.grazeRadius = 3.25;
      this._colorTmp.setHex(0xffd0b0);
    } else if (variant === 'STRIKER') {
      f.scale = 0.84;
      f.vz = 21.0 + Math.random() * 3.5;
      f.swimFreq = 13.0 + Math.random() * 2.4;
      f.hitRadius = 0.94;
      f.grazeRadius = 2.45;
      this._colorTmp.setHex(0xfff0cc);
    } else {
      f.scale = 0.98 + (Math.random() - 0.5) * 0.16;
      f.vz = 18.8 + Math.random() * 3.0;
      f.swimFreq = 10.2 + Math.random() * 2.0;
      f.hitRadius = 1.12;
      f.grazeRadius = 2.75;
      this._colorTmp.setHex(0xffffff);
    }
    f.vx = initVx;
    f.vy = initVy;
    f.yaw = Math.atan2(f.vx, f.vz);
    f.pitch = 0;
    f.roll = 0;

    this.swarmMesh.setColorAt(i, this._colorTmp);
    if (this.swarmMesh.instanceColor) this.swarmMesh.instanceColor.needsUpdate = true;
  }

  seedInitialSchool() {
    // Organic scattered 3D school distributed smoothly from z = -42 to z = -215 (NO grid rows!)
    for (let i = 0; i < MAX_SWARM; i++) {
      if (i < this.maxActiveFish) {
        const z = -44 - Math.random() * 170;
        this._initFishInSchool(i, z);
      } else {
        this.fishPool[i].active = false;
      }
    }
  }

  /**
   * 3D Ocean Current Flow Field: gives the whole school natural swirling ribbons,
   * split streams, breaching waves, and curving trajectories while migrating generally in +Z!
   */
  _sampleCurrentField(f, modeId, t) {
    let targetVx = 0;
    let targetVy = (f.prefDepth - f.y) * 2.4;
    let targetVz = (f.variant === 'STRIKER' ? 21.5 : (f.variant === 'ALPHA' ? 17.5 : 19.2));

    // Smooth swirling organic ocean eddies varying across both X and Z!
    const swirlA = Math.sin(f.z * 0.042 + t * 1.15 + f.turnSeed * 0.05);
    const swirlB = Math.cos(f.x * 0.14 - f.z * 0.032 + t * 0.9);

    if (modeId === 'ORGANIC_SCHOOL') {
      targetVx = swirlA * 6.8 + swirlB * 4.2;
      targetVy += Math.sin(f.z * 0.08 + t * 2.2 + f.turnSeed) * 1.6;
    } else if (modeId === 'SWIRL_RIBBONS') {
      // Dramatic sweeping S-current ribbons curving across the reef channel!
      const ribbonCenter = Math.sin(f.z * 0.036 + t * 1.35) * 9.5;
      targetVx = (ribbonCenter - f.x) * 0.85 + Math.cos(f.z * 0.065 + t) * 5.5;
      targetVy += Math.sin(f.x * 0.2 + t * 2.5) * 1.8;
    } else if (modeId === 'BREACHING_SURGE') {
      // High-energy schooling with frequent vertical dolphin-leaps out of the water!
      targetVx = swirlA * 7.5 + swirlB * 3.5;
      targetVz *= 1.12;
    } else if (modeId === 'SPLIT_STREAMS') {
      // School organically parts into two sweeping counter-weaving outer ribbons!
      const sideSign = f.x >= 0 ? 1 : -1;
      const streamCenter = sideSign * (7.2 + Math.sin(f.z * 0.04 + t * 1.4) * 3.8);
      targetVx = (streamCenter - f.x) * 1.15 + swirlB * 4.8;
      targetVy += Math.cos(f.z * 0.07 + t * 2.0 + sideSign) * 1.9;
    } else {
      // PREDATOR_RUSH — tight pulsing high-speed migration swirl!
      targetVx = swirlA * 9.5 + swirlB * 5.2;
      targetVz *= 1.22;
    }

    return { targetVx, targetVy, targetVz };
  }

  update(dt) {
    this.simTime += dt;
    this.fishMat.userData.uniforms.uTime.value = this.simTime;
    this.heroMat.userData.uniforms.uTime.value = this.simTime;

    if (this.stats.lastEventTimer > 0) this.stats.lastEventTimer = Math.max(0, this.stats.lastEventTimer - dt);
    if (this.stats.grazeFlash > 0) this.stats.grazeFlash = Math.max(0, this.stats.grazeFlash - dt * 2.8);
    if (this.stats.hitFlash > 0) this.stats.hitFlash = Math.max(0, this.stats.hitFlash - dt * 2.4);

    this.stats.distanceM += this.craft.forwardSpeed * dt;
    this.safeLaneX = Math.sin(this.simTime * 0.62) * 7.5;

    // Cycle organic school currents
    if (this.lockTimer > 0) {
      this.lockTimer -= dt;
      if (this.lockTimer <= 0) this.lockedFormation = null;
    } else {
      this.formationTimer += dt;
      const curForm = this.getCurrentFormation();
      if (this.formationTimer >= curForm.duration) {
        this.formationTimer = 0;
        this.formationIdx = (this.formationIdx + 1) % FORMATIONS.length;
        this.stats.lastEvent = `SCHOOL CURRENT SHIFT: ${this.getCurrentFormation().label.toUpperCase()}`;
        this.stats.lastEventTimer = 2.4;
      }
    }

    const modeId = this.getCurrentFormation().id;
    const halfW = this.world.corridorHalfW - 1.6;
    const px = this.craft.x;
    const pz = this.craft.z;

    // Maintain target density organically
    let activeCount = 0;
    for (let i = 0; i < MAX_SWARM; i++) {
      const f = this.fishPool[i];
      if (!f.active && activeCount < this.maxActiveFish) {
        this._initFishInSchool(i, -185 - Math.random() * 35);
      }
      if (f.active) activeCount++;
    }

    // ── 3D BOID SCHOOLING + CURRENT STEERING PASS ──
    for (let i = 0; i < MAX_SWARM; i++) {
      const f = this.fishPool[i];
      if (!f.active) {
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.swarmMesh.setMatrixAt(i, this._dummy.matrix);
        this.wakeMesh.setMatrixAt(i, this._dummy.matrix);
        this.bowRingMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      // 1. Sample 3D organic ocean current
      const { targetVx, targetVy, targetVz } = this._sampleCurrentField(f, modeId, this.simTime);

      // 2. Real Boid Neighborhood Forces (Separation + Alignment + Cohesion)
      // Strided subset check keeps O(N) blazing fast at 120 FPS while producing authentic school waves!
      let sepX = 0, sepY = 0, sepZ = 0;
      let aliVx = 0, aliVy = 0, aliCount = 0;
      let cohX = 0, cohY = 0, cohCount = 0;

      for (let j = (i & 1); j < MAX_SWARM; j += 2) {
        if (j === i) continue;
        const o = this.fishPool[j];
        if (!o.active) continue;
        const dz = f.z - o.z;
        if (dz > 12 || dz < -12) continue;
        const dx = f.x - o.x;
        if (dx > 10 || dx < -10) continue;
        const dy = f.y - o.y;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < 0.01 || dSq > 95.0) continue;

        // Separation (keep natural fish-school personal space so antlers never overlap!)
        if (dSq < 15.0) {
          const inv = 1.0 / (dSq + 0.5);
          sepX += dx * inv * 14.0;
          sepY += dy * inv * 6.5;
          sepZ += dz * inv * 5.0;
        }
        // Alignment & Cohesion (neighbors curve & bank together like a real school!)
        if (dSq < 88.0) {
          aliVx += o.vx;
          aliVy += o.vy;
          aliCount++;
          cohX += o.x;
          cohY += o.y;
          cohCount++;
        }
      }

      let steerVx = targetVx + sepX * 3.4;
      let steerVy = targetVy + sepY * 2.2;
      let steerVz = targetVz + THREE.MathUtils.clamp(sepZ * 1.4, -4.5, 4.5);

      if (aliCount > 0) {
        steerVx += (aliVx / aliCount - f.vx) * 0.55;
        steerVy += (aliVy / aliCount - f.vy) * 0.35;
      }
      if (cohCount > 0) {
        steerVx += (cohX / cohCount - f.x) * 0.24;
        steerVy += (cohY / cohCount - f.y) * 0.14;
      }

      // Soft curved reef canyon wall repulsion so fish bank smoothly away from cliffs!
      if (f.x < -halfW + 3.2) steerVx += (-halfW + 3.2 - f.x) * 5.2;
      else if (f.x > halfW - 3.2) steerVx -= (f.x - (halfW - 3.2)) * 5.2;

      // 3. Organic Dolphin-Leap Breaching Mechanics (varying heights out of the water!)
      f.breachTimer -= dt * (modeId === 'BREACHING_SURGE' ? 2.4 : 1.0);
      if (!f.isAirborne && f.breachTimer <= 0 && f.z < -12 && f.z > -155) {
        f.isAirborne = true;
        f.vy = (modeId === 'BREACHING_SURGE' ? 7.8 : 6.2) + Math.random() * 2.6;
        f.breachTimer = 3.5 + Math.random() * 5.5;
        if (f.z > -95) this._emitBurst(f.x, 0.2, f.z, 4, 0xdffbff, 7.5);
      }

      if (f.isAirborne) {
        // Ballistic parabolic leap arc high above the water!
        f.vy -= 14.5 * dt;
        f.vx = THREE.MathUtils.lerp(f.vx, THREE.MathUtils.clamp(steerVx, -12, 12), Math.min(1, dt * 1.8));
        f.vz = THREE.MathUtils.lerp(f.vz, steerVz * this.chargeSpeedMul, Math.min(1, dt * 2.2));
        if (f.y < 0.05 && f.vy < 0) {
          f.isAirborne = false;
          if (f.z > -95) this._emitBurst(f.x, 0.2, f.z, 5, 0xd4faff, 8.0);
        }
      } else {
        // Smooth underwater / surface schooling acceleration
        f.vx = THREE.MathUtils.lerp(f.vx, THREE.MathUtils.clamp(steerVx, -13.5, 13.5), Math.min(1, dt * 2.6));
        f.vy = THREE.MathUtils.lerp(f.vy, THREE.MathUtils.clamp(steerVy, -4.5, 4.5), Math.min(1, dt * 2.8));
        f.vz = THREE.MathUtils.lerp(f.vz, THREE.MathUtils.clamp(steerVz * this.chargeSpeedMul, 11.0, 34.0), Math.min(1, dt * 2.6));
      }

      // Integrate 3D position (all fish migrate generally in +Z while curving organically!)
      const prevVx = f.vx;
      f.x += f.vx * dt;
      f.y = THREE.MathUtils.clamp(f.y + f.vy * dt, -1.05, 3.2);
      f.z += (this.craft.forwardSpeed + f.vz) * dt;

      if (f.x < -halfW) { f.x = -halfW; f.vx = Math.abs(f.vx) * 0.7; }
      else if (f.x > halfW) { f.x = halfW; f.vx = -Math.abs(f.vx) * 0.7; }

      // 4. Full 3D Orientation matching curved heading (yaw + pitch + banking roll into turns!)
      const desiredYaw = Math.atan2(f.vx, Math.max(8.0, f.vz * 0.9));
      const horizSpeed = Math.max(8.0, Math.hypot(f.vx, f.vz));
      const desiredPitch = -Math.atan2(f.vy, horizSpeed) * 1.35;
      const desiredRoll = -THREE.MathUtils.clamp(f.vx * 0.055 + (f.vx - prevVx) * 0.4, -0.58, 0.58);

      f.yaw = THREE.MathUtils.lerp(f.yaw, desiredYaw, Math.min(1, dt * 7.5));
      f.pitch = THREE.MathUtils.lerp(f.pitch, desiredPitch, Math.min(1, dt * 7.5));
      f.roll = THREE.MathUtils.lerp(f.roll, desiredRoll, Math.min(1, dt * 6.5));

      // Antler dip charge when close to player at waterline
      const distAhead = -f.z;
      const targetDip = (distAhead > -3 && distAhead < 22 && f.y > -0.3 && f.y < 1.8)
        ? THREE.MathUtils.clamp((22 - distAhead) / 18, 0, 1) * 0.22
        : 0.0;
      f.chargePitch = THREE.MathUtils.lerp(f.chargePitch, targetDip, Math.min(1, dt * 8));
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 2.5);

      // 5. Height-Aware Collision & Exhilarating Antler Graze / Overhead Leap Pass!
      const dz = Math.abs(f.z - pz);
      if (dz < 2.25) {
        const dx = Math.abs(f.x - px);
        const atWaterlineHitBand = f.y > -0.45 && f.y < 1.95;

        if (atWaterlineHitBand && dx < f.hitRadius + 0.50) {
          if (this.craft.applyHit(f.x)) {
            this.stats.directHits++;
            this.stats.grazeStreak = 0;
            this.stats.hitFlash = 1.0;
            this.stats.lastEvent = f.variant === 'ALPHA'
              ? 'RAMMED BY BULL STAG-TIGER ALPHA!'
              : 'HORNED TIGERFISH COLLISION!';
            this.stats.lastEventTimer = 2.0;
            f.flash = 1.0;
            this._emitBurst(px, 1.1, 0, 18, 0xff6b24, 15);
            this._emitBurst(px, 0.6, 0, 12, 0xd9fbff, 12);
          }
        } else if (!f.grazed && dx < f.grazeRadius + 0.55) {
          f.grazed = true;
          f.flash = 1.0;
          this.stats.totalGrazes++;
          this.stats.grazeStreak++;
          if (this.stats.grazeStreak > this.stats.bestStreak) this.stats.bestStreak = this.stats.grazeStreak;
          this.stats.grazeFlash = 0.85;
          this.craft.boostCooldown = Math.max(0, this.craft.boostCooldown - 0.5);
          this.stats.lastEvent = f.y >= 1.95
            ? `OVERHEAD LEAP CLEARANCE! STREAK x${this.stats.grazeStreak}`
            : `ANTLER GRAZE! STREAK x${this.stats.grazeStreak}`;
          this.stats.lastEventTimer = 1.45;
          this._emitBurst(0.5 * (px + f.x), Math.max(0.8, f.y), 0, 9, 0xffe45e, 11);
        }
      }

      if (!f.dodged && f.z > 3.2) {
        f.dodged = true;
        this.stats.fishDodged++;
      }

      // Recycle fish seamlessly far ahead into the migrating school!
      if (f.z > 24) {
        if (activeCount <= this.maxActiveFish) {
          this._initFishInSchool(i, -195 - Math.random() * 28);
        } else {
          f.active = false;
        }
        continue;
      }

      // Apply curved 3D transform to InstancedMesh
      this._dummy.position.set(f.x, f.y, f.z);
      this._dummy.rotation.set(f.pitch, f.yaw, f.roll, 'YXZ');
      this._dummy.scale.setScalar(f.scale);
      this._dummy.updateMatrix();
      this.swarmMesh.setMatrixAt(i, this._dummy.matrix);

      const p4 = i * 4;
      this.paramArray[p4 + 0] = f.swimPhase;
      this.paramArray[p4 + 1] = f.swimFreq;
      this.paramArray[p4 + 2] = f.chargePitch;
      this.paramArray[p4 + 3] = f.flash;

      // Waterline wakes only show when the fish is slicing near the water surface!
      const nearSurface = f.y > -0.45 && f.y < 1.15;
      if (nearSurface) {
        const wakeX = f.x - Math.sin(f.yaw) * 2.6 * f.scale;
        const wakeZ = f.z - Math.cos(f.yaw) * 2.6 * f.scale;
        this._dummy.position.set(wakeX, 0.05, wakeZ);
        this._dummy.rotation.set(0, f.yaw, 0);
        this._dummy.scale.set(f.scale * 0.95, 1, f.scale * 1.1);
        this._dummy.updateMatrix();
        this.wakeMesh.setMatrixAt(i, this._dummy.matrix);

        const pulse = 0.9 + Math.sin(this.simTime * 11 + f.swimPhase) * 0.14;
        this._dummy.position.set(f.x + Math.sin(f.yaw) * 0.5, 0.06, f.z + Math.cos(f.yaw) * 0.5);
        this._dummy.rotation.set(0, f.yaw, 0);
        this._dummy.scale.set(f.scale * pulse, 1, f.scale * pulse * 1.2);
        this._dummy.updateMatrix();
        this.bowRingMesh.setMatrixAt(i, this._dummy.matrix);
      } else {
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.wakeMesh.setMatrixAt(i, this._dummy.matrix);
        this.bowRingMesh.setMatrixAt(i, this._dummy.matrix);
      }
    }

    this.stats.activeFish = activeCount;
    this.swarmMesh.instanceMatrix.needsUpdate = true;
    this.wakeMesh.instanceMatrix.needsUpdate = true;
    this.bowRingMesh.instanceMatrix.needsUpdate = true;
    this.paramAttr.needsUpdate = true;

    // Hero Showcase Tigerfish
    const heroCycle = (this.simTime % 4.0) / 4.0;
    const heroChargeDip = heroCycle > 0.65 ? Math.sin(((heroCycle - 0.65) / 0.35) * Math.PI) * 0.28 : 0.04;
    this._dummy.position.set(this.heroPos.x, this.heroPos.y + Math.sin(this.simTime * 3.8) * 0.12, this.heroPos.z);
    this._dummy.rotation.set(0, Math.sin(this.simTime * 1.6) * 0.08, Math.sin(this.simTime * 3.8) * 0.05);
    this._dummy.scale.setScalar(1.55);
    this._dummy.updateMatrix();
    this.heroMesh.setMatrixAt(0, this._dummy.matrix);
    this.heroMesh.instanceMatrix.needsUpdate = true;
    this.heroParamAttr.array[2] = heroChargeDip;
    this.heroParamAttr.needsUpdate = true;
    this.heroRipple.scale.setScalar(1.0 + Math.sin(this.simTime * 5.0) * 0.12);

    // Burst particles
    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = this.bursts[i];
      if (!b.active) {
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.burstMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        this._dummy.position.set(0, -100, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.burstMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      b.vel.y -= 18.0 * dt;
      b.pos.addScaledVector(b.vel, dt);
      const frac = b.life / b.maxLife;
      this._dummy.position.copy(b.pos);
      this._dummy.rotation.set(this.simTime * 8 + i, this.simTime * 6, 0);
      this._dummy.scale.setScalar(b.scale * frac);
      this._dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
  }
}
