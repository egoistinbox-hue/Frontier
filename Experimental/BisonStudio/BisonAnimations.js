import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const BISON_ANIMS = [
  'IDLE_BREATHE',
  'GRAZE',
  'PAW_CHARGE_THREAT',
  'HEAVY_WALK',
  'PRAIRIE_TROT',
  'GALLOP_CHARGE',
  'HEADBUTT_RAM'
];

/**
 * Smooth cyclic keyframe interpolator over u in [0, 1).
 * Each keyframe is [uPos, hip, elbow, knee, fetlock].
 * Uses smooth cubic Hermite blending for organic, heavy, inertia-rich bovine motion.
 */
function sampleCyclicPose(uRaw, keys) {
  const u = ((uRaw % 1) + 1) % 1;
  const n = keys.length;
  let i0 = n - 1;
  for (let i = 0; i < n; i++) {
    if (keys[i][0] <= u) i0 = i;
    else break;
  }
  const i1 = (i0 + 1) % n;
  const k0 = keys[i0];
  const k1 = keys[i1];

  const u0 = k0[0];
  let u1 = k1[0];
  let du = u1 - u0;
  if (du <= 0) du += 1.0;
  let local = u - u0;
  if (local < 0) local += 1.0;
  const t = THREE.MathUtils.clamp(local / du, 0, 1);
  // Smoothstep for natural muscular acceleration/deceleration (linear feel during stance, crisp arc in swing)
  const s = t * t * (3 - 2 * t);

  return [
    THREE.MathUtils.lerp(k0[1], k1[1], s),
    THREE.MathUtils.lerp(k0[2], k1[2], s),
    THREE.MathUtils.lerp(k0[3], k1[3], s),
    THREE.MathUtils.lerp(k0[4], k1[4], s)
  ];
}

// =============================================================================
// REAL AMERICAN BISON BIOMECHANICAL KEYFRAMES (Muybridge / Yellowstone Anatomy)
// Sign convention (+Z = Forward, -Y = Down):
//   rx < 0 => swings FORWARD (+Z)
//   rx > 0 => swings BACKWARD (-Z)
// Foreleg joints:  [u, shoulder(hip), elbow(<0 bends fwd), carpus/knee(>0 folds back), fetlock]
// Hindleg joints:  [u, hip,           stifle(>0 folds back), hock(<0 folds fwd),        fetlock]
// =============================================================================

// 1. REALISTIC HEAVY BISON WALK (68% Grounded Stance / 32% Quick Lift & Reach Swing!)
// Stance: u = 0.00 (Touchdown ahead) -> 0.34 (Vertical pillar directly under shoulder) -> 0.66 (Push-off behind)
// Swing:  u = 0.66 (Breakover peel)  -> 0.78 (Knee folds high & back) -> 0.92 (Reach forward & straighten) -> 1.00 (Plant)
const WALK_FORE_KEYS = [
  [0.00, -0.30, -0.02,  0.04, -0.06], // Touchdown: straight pillar reaching ahead
  [0.14, -0.18,  0.03,  0.00, -0.22], // Weight transfer: 900kg load compresses fetlock, knee dead-straight!
  [0.34,  0.00,  0.02,  0.00, -0.20], // Mid-stance: vertical pillar directly beneath massive shoulder hump
  [0.54,  0.20,  0.04,  0.02, -0.10], // Late stance: pushing body forward
  [0.66,  0.30, -0.06,  0.26,  0.26], // Breakover / Heel-off: hoof peels off ground behind shoulder
  [0.78,  0.06, -0.34,  0.76,  0.38], // Mid-swing clearance: elbow pulls forward, carpus folds cleanly BACKWARD!
  [0.91, -0.34, -0.18,  0.24,  0.10], // Protraction: shoulder reaches forward, lower cannon unfolds straight
  [0.98, -0.31, -0.04,  0.05, -0.04]  // Pre-plant deceleration right before firm hoof strike
];

const WALK_HIND_KEYS = [
  [0.00, -0.28, -0.08, -0.14, -0.08], // Touchdown: rear hoof plants cleanly underneath flank
  [0.16, -0.14,  0.02, -0.18, -0.20], // Load absorption: hock flexes slightly under weight
  [0.35,  0.04, -0.02, -0.06, -0.18], // Mid-stance: steady hindquarter drive
  [0.56,  0.24, -0.12,  0.14, -0.04], // Late propulsion: hip & hock extend backward pushing torso forward
  [0.68,  0.28,  0.10,  0.20,  0.28], // Toe-off / Breakover behind haunch
  [0.80, -0.04,  0.42, -0.62,  0.34], // Mid-swing: stifle lifts, hock folds sharply FORWARD to clear grass!
  [0.93, -0.32,  0.10, -0.24,  0.06], // Reach forward underneath belly, extending toward touchdown
  [0.98, -0.29, -0.06, -0.15, -0.06]
];

// 2. PRAIRIE BISON TROT (Crisp Diagonal 2-Beat Jog: FL+RR strike together, FR+RL strike together; ~48% stance)
const TROT_FORE_KEYS = [
  [0.00, -0.40, -0.04,  0.06, -0.08], // Diagonal strike
  [0.20, -0.06,  0.04,  0.00, -0.28], // Heavy mid-stance compression
  [0.44,  0.34,  0.02,  0.08,  0.12], // Push-off launch
  [0.60,  0.18, -0.38,  0.96,  0.44], // High tucked carpus fold
  [0.82, -0.42, -0.26,  0.42,  0.14], // Forward reach
  [0.96, -0.42, -0.06,  0.08, -0.06]
];

const TROT_HIND_KEYS = [
  [0.00, -0.36, -0.06, -0.18, -0.08], // Diagonal strike
  [0.22, -0.02,  0.04, -0.22, -0.24], // Weight compression
  [0.46,  0.36, -0.18,  0.22,  0.16], // Powerful rear thrust
  [0.64,  0.06,  0.50, -0.78,  0.36], // Hock flexes cleanly forward
  [0.84, -0.40,  0.16, -0.32,  0.08], // Swing forward
  [0.96, -0.38, -0.04, -0.18, -0.06]
];

// 3. THUNDERING ROTARY BULL BISON GALLOP (Muybridge Plate 700: ~34% stance, explosive propulsion & gathered suspension!)
const GALLOP_FORE_KEYS = [
  [0.00, -0.62, -0.08,  0.08, -0.10], // Impact strike: foreleg extended far forward catching 900kg!
  [0.14, -0.16,  0.06,  0.00, -0.34], // Deep mid-stance shock absorption under massive shoulders
  [0.32,  0.44,  0.04,  0.10,  0.16], // Explosive push-off launching front end into gathered flight!
  [0.48,  0.26, -0.52,  1.28,  0.52], // Gathered suspension: forearm & cannon fold TIGHT underneath brisket!
  [0.72, -0.38, -0.46,  0.92,  0.32], // Unfolding forward mid-air
  [0.90, -0.66, -0.16,  0.20,  0.00]  // Reaching out for next earth-shaking strike!
];

const GALLOP_HIND_KEYS = [
  [0.00, -0.58, -0.06, -0.26, -0.10], // Rear touchdown: hind hoof planted FAR forward under the barrel chest!
  [0.16, -0.08,  0.04, -0.24, -0.28], // Coil & load haunches
  [0.36,  0.58, -0.26,  0.32,  0.22], // FULL REAR EXTENSION: massive glutes & hocks blast the bull forward!
  [0.54,  0.24,  0.62, -0.88,  0.42], // Fold & snap recovery off ground
  [0.76, -0.46,  0.46, -0.76,  0.24], // Gathered suspension: hindlegs sweep deeply forward under belly!
  [0.92, -0.62,  0.06, -0.34, -0.04]  // Extending toward ground strike
];

/**
 * Lightweight Pooled Dust & Nostril-Steam Particle System
 */
export class BisonVfxPool {
  constructor(scene, maxParticles = 140) {
    this.particles = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    const geo = new THREE.SphereGeometry(0.14, 7, 6);
    for (let i = 0; i < maxParticles; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xcbb99d,
        roughness: 0.95,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(),
        age: 0,
        life: 0,
        baseScale: 1,
        growRate: 1.5,
        isSteam: false
      });
    }
    this.cursor = 0;
  }

  spawn(pos, vel, { life = 0.9, scale = 1.0, growRate = 2.2, colorHex = 0xcbb596, isSteam = false } = {}) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.mesh.position.copy(pos);
    p.vel.copy(vel);
    p.age = 0;
    p.life = life;
    p.baseScale = scale;
    p.growRate = growRate;
    p.isSteam = isSteam;
    p.mesh.material.color.setHex(colorHex);
    p.mesh.scale.setScalar(scale);
    p.mesh.visible = true;
  }

  update(dt, groundSpeed = 0) {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.life = 0;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.mesh.position.addScaledVector(p.vel, dt);
      // Carry dust clouds backward with the passing prairie earth when walking/galloping!
      if (groundSpeed > 0.01) {
        p.mesh.position.z -= groundSpeed * dt * 0.65;
      }
      p.vel.multiplyScalar(1.0 - Math.min(0.9, dt * (p.isSteam ? 1.8 : 2.5)));
      p.vel.y += (p.isSteam ? 0.65 : 0.22) * dt;
      const sc = p.baseScale * (1.0 + t * p.growRate);
      p.mesh.scale.setScalar(sc);
      p.mesh.material.opacity = Math.sin(t * Math.PI) * (p.isSteam ? 0.34 : 0.48);
    }
  }
}

/**
 * Biomechanical Bison Animation Controller
 * Drives anatomically faithful 4-beat lateral walk, 2-beat diagonal trot, and Muybridge rotary gallop,
 * plus idle breathing, grazing, pawing threat, and horn headbutt ram.
 */
export class BisonAnimator {
  constructor(bison, vfxPool = null) {
    this.bison = bison;
    this.vfx = vfxPool;
    this.mode = 'HEAVY_WALK';
    this.time = 0;
    this.speedScale = 1.0;
    this.windStrength = 0.45;
    this.motionEnergy = 0.2;
    this.groundSpeed = 0; // Exact forward locomotion speed (m/s) for foot-locked ground scrolling!

    this._lastBreathBurst = -10;
    this._lastPawDust = -10;
    this._lastStrideDust = { FL: -1, FR: -1, RL: -1, RR: -1 };
    this._tmpWorldPos = new THREE.Vector3();
  }

  setMode(modeName) {
    if (BISON_ANIMS.includes(modeName)) {
      this.mode = modeName;
    }
  }

  _poseLeg(leg, hipX, elbowX, kneeX, fetX) {
    leg.hip.rotation.x = hipX;
    leg.elbow.rotation.x = elbowX;
    leg.knee.rotation.x = kneeX;
    leg.fetlock.rotation.x = fetX;
  }

  _spawnNostrilSteam(intensity = 1.0) {
    if (!this.vfx) return;
    for (const n of this.bison.nostrilAnchors) {
      n.getWorldPosition(this._tmpWorldPos);
      const fwd = new THREE.Vector3(0, -0.15, 1).applyQuaternion(this.bison.root.quaternion);
      this.vfx.spawn(
        this._tmpWorldPos,
        fwd.multiplyScalar(0.85 * intensity).add(new THREE.Vector3((Math.random() - 0.5) * 0.25, -0.12, (Math.random() - 0.5) * 0.25)),
        { life: 0.95, scale: 0.45 * intensity, growRate: 2.6, colorHex: 0xebf2f7, isSteam: true }
      );
    }
  }

  _spawnHoofDust(leg, count = 2, strength = 1.0) {
    if (!this.vfx) return;
    leg.hoof.getWorldPosition(this._tmpWorldPos);
    this._tmpWorldPos.y = Math.max(0.05, this._tmpWorldPos.y);
    for (let i = 0; i < count; i++) {
      const kick = new THREE.Vector3(
        (Math.random() - 0.5) * 1.2,
        0.45 + Math.random() * 0.8,
        -(0.8 + Math.random() * 1.4)
      ).applyQuaternion(this.bison.root.quaternion).multiplyScalar(strength);
      this.vfx.spawn(this._tmpWorldPos, kick, {
        life: 0.7 + Math.random() * 0.35,
        scale: 0.55 + Math.random() * 0.42,
        growRate: 2.6,
        colorHex: 0xc2aa88,
        isSteam: false
      });
    }
  }

  /**
   * Computes lowest hoof height in local bison space so grounded stance hooves NEVER sink below y = 0
   * or float awkwardly off the dirt during Walk / Trot!
   */
  _snapLowestHoofToGround(maxLift = 0.14, minDrop = -0.10) {
    const b = this.bison;
    b.root.updateMatrixWorld(true);
    let lowestY = Infinity;
    for (const k of ['FL', 'FR', 'RL', 'RR']) {
      b.legs[k].hoof.getWorldPosition(this._tmpWorldPos);
      // Bottom sole of cloven hoof is ~0.09m below hoof pivot
      const soleY = this._tmpWorldPos.y - 0.09;
      if (soleY < lowestY) lowestY = soleY;
    }
    const corr = THREE.MathUtils.clamp(-lowestY, minDrop, maxLift);
    b.bodyPivot.position.y += corr;
  }

  update(dt) {
    const stepDt = dt * this.speedScale;
    this.time += stepDt;
    const t = this.time;
    const b = this.bison;

    // Reset baseline transforms cleanly each frame
    b.bodyPivot.position.set(0, 0, 0);
    b.bodyPivot.rotation.set(0, 0, 0);
    b.torsoMesh.scale.set(1, 1, 1);
    b.neckPivot.rotation.set(0, 0, 0);
    b.headPivot.rotation.set(0.56, 0, 0);
    b.jawPivot.rotation.set(0, 0, 0);

    for (const e of b.ears) {
      const flick = Math.pow(Math.max(0, Math.sin(t * 2.1 + e.side * 1.7)), 12.0) * 0.45;
      e.pivot.rotation.z = e.side * flick;
      e.pivot.rotation.y = Math.sin(t * 0.9 + e.side) * 0.12;
    }

    let tailLift = 0.08;
    let tailSwishAmp = 0.14;
    let tailFreq = 2.0;
    this.groundSpeed = 0;

    if (this.mode === 'IDLE_BREATHE') {
      const breathe = Math.sin(t * 1.55);
      b.torsoMesh.scale.set(1.0 + breathe * 0.018, 1.0 + breathe * 0.012, 1.0);
      b.bodyPivot.position.y = breathe * 0.010;
      b.neckPivot.rotation.y = Math.sin(t * 0.42) * 0.16;
      b.neckPivot.rotation.x = Math.sin(t * 0.78) * 0.04;
      b.headPivot.rotation.x = 0.56 + Math.sin(t * 0.85) * 0.06;
      b.headPivot.rotation.y = Math.sin(t * 0.42 - 0.5) * 0.14;
      b.jawPivot.rotation.x = Math.max(0, Math.sin(t * 4.5)) * 0.05;

      this._poseLeg(b.legs.FL, 0.02, -0.02, 0.0, 0.0);
      this._poseLeg(b.legs.FR, -0.03, 0.02, 0.0, 0.0);
      this._poseLeg(b.legs.RL, -0.02, 0.02, 0.0, 0.0);
      this._poseLeg(b.legs.RR, 0.03, -0.02, 0.0, 0.0);

      tailSwishAmp = 0.24;
      this.motionEnergy = 0.14;
      if (t - this._lastBreathBurst > 2.6) {
        this._lastBreathBurst = t;
        this._spawnNostrilSteam(0.85);
      }
    } else if (this.mode === 'GRAZE') {
      const sweep = Math.sin(t * 1.15);
      const crop = Math.sin(t * 3.8);
      b.bodyPivot.rotation.x = 0.06;
      b.neckPivot.rotation.x = 0.54 + Math.sin(t * 0.9) * 0.05;
      b.neckPivot.rotation.y = sweep * 0.22;
      b.headPivot.rotation.x = 0.26 + Math.abs(crop) * 0.09;
      b.headPivot.rotation.y = sweep * 0.14;
      b.jawPivot.rotation.x = Math.abs(Math.sin(t * 6.5)) * 0.08;

      this._poseLeg(b.legs.FL, -0.14, -0.04, 0.04, 0.0);
      this._poseLeg(b.legs.FR,  0.10,  0.02, 0.00, 0.0);
      this._poseLeg(b.legs.RL, -0.04,  0.02, 0.00, 0.0);
      this._poseLeg(b.legs.RR,  0.04, -0.02, 0.00, 0.0);

      tailSwishAmp = 0.34;
      tailFreq = 3.0;
      this.motionEnergy = 0.22;
    } else if (this.mode === 'PAW_CHARGE_THREAT') {
      const cycle = (t * 1.55) % 1.0;
      const pawStrike = Math.sin(cycle * Math.PI * 2);
      const lift = Math.max(0, Math.sin(cycle * Math.PI));

      b.bodyPivot.position.y = -0.02 + lift * 0.025;
      b.bodyPivot.rotation.x = 0.07 + lift * 0.03;
      b.bodyPivot.rotation.z = -0.04 * lift;

      b.neckPivot.rotation.x = 0.34 + Math.sin(t * 3.2) * 0.07;
      b.neckPivot.rotation.y = Math.sin(t * 1.4) * 0.12;
      b.headPivot.rotation.x = 0.78 + Math.sin(t * 5.0) * 0.08;

      // Correct anatomical foreleg paw: elbow bends FORWARD (<0), carpus folds BACKWARD (>0)!
      this._poseLeg(b.legs.FL, -0.16,  0.02, 0.00, -0.10);
      this._poseLeg(b.legs.FR, -0.52 * lift + 0.32 * Math.max(0, -pawStrike), -0.42 * lift, 0.85 * lift, 0.35 * lift);
      this._poseLeg(b.legs.RL,  0.08, -0.04, 0.00, -0.06);
      this._poseLeg(b.legs.RR,  0.12, -0.06, 0.02, -0.06);

      tailLift = 1.10 + Math.sin(t * 6.5) * 0.14;
      tailSwishAmp = 0.12;
      this.motionEnergy = 0.62;

      if (cycle > 0.42 && cycle < 0.56 && t - this._lastPawDust > 0.42) {
        this._lastPawDust = t;
        this._spawnHoofDust(b.legs.FR, 4, 1.35);
      }
      if (t - this._lastBreathBurst > 1.35) {
        this._lastBreathBurst = t;
        this._spawnNostrilSteam(1.45);
      }
    } else if (this.mode === 'HEAVY_WALK') {
      // =====================================================================
      // TRUE 4-BEAT LATERAL-SEQUENCE AMERICAN BISON WALK
      // Footfall order: RL (0.00) -> FL (0.25) -> RR (0.50) -> FR (0.75)
      // 68% grounded pillar stance / 32% quick folded swing; ~0.78 strides/sec!
      // =====================================================================
      const cycleFreq = 0.78;
      const u = (t * cycleFreq) % 1.0;

      const uRL = u;
      const uFL = (u + 0.75) % 1.0; // strikes 0.25 cycle AFTER RL!
      const uRR = (u + 0.50) % 1.0; // strikes 0.50 cycle AFTER RL!
      const uFR = (u + 0.25) % 1.0; // strikes 0.75 cycle AFTER RL!

      this._poseLeg(b.legs.RL, ...sampleCyclicPose(uRL, WALK_HIND_KEYS));
      this._poseLeg(b.legs.FL, ...sampleCyclicPose(uFL, WALK_FORE_KEYS));
      this._poseLeg(b.legs.RR, ...sampleCyclicPose(uRR, WALK_HIND_KEYS));
      this._poseLeg(b.legs.FR, ...sampleCyclicPose(uFR, WALK_FORE_KEYS));

      // Subtle lateral weight transfer over whichever side has grounded support + gentle shoulder roll!
      const phaseRad = u * Math.PI * 2;
      b.bodyPivot.position.x = Math.sin(phaseRad) * 0.028;
      b.bodyPivot.rotation.z = -Math.sin(phaseRad) * 0.026;
      // Subtle pitch as forelegs vs hindlegs roll through mid-stance
      b.bodyPivot.rotation.x = Math.sin(phaseRad * 2.0 + 0.4) * 0.018;

      // Iconic heavy low-slung bull head nod (nods DOWN gently right as each foreleg absorbs 900kg load!)
      b.neckPivot.rotation.x = 0.05 + Math.cos(phaseRad * 2.0 - 0.5) * 0.048;
      b.neckPivot.rotation.y = Math.sin(phaseRad) * 0.045;
      b.headPivot.rotation.x = 0.55 + Math.cos(phaseRad * 2.0 - 0.9) * 0.052;

      // Lock lowest planted hoof cleanly onto prairie ground (zero floating or ground-clipping!)
      this._snapLowestHoofToGround(0.12, -0.09);

      // Exact ground speed matching stride length (~1.65 m/stride * 0.78 Hz ≈ 1.35 m/s)
      this.groundSpeed = 1.35 * this.speedScale;
      tailLift = 0.14;
      tailSwishAmp = 0.18;
      tailFreq = 2.4;
      this.motionEnergy = 0.36;
    } else if (this.mode === 'PRAIRIE_TROT') {
      // =====================================================================
      // AUTHENTIC DIAGONAL 2-BEAT BISON TROT (FL+RR strike together; FR+RL together!)
      // =====================================================================
      const cycleFreq = 1.38;
      const u = (t * cycleFreq) % 1.0;
      const uDiagA = u;
      const uDiagB = (u + 0.50) % 1.0;

      this._poseLeg(b.legs.FL, ...sampleCyclicPose(uDiagA, TROT_FORE_KEYS));
      this._poseLeg(b.legs.RR, ...sampleCyclicPose(uDiagA, TROT_HIND_KEYS));
      this._poseLeg(b.legs.FR, ...sampleCyclicPose(uDiagB, TROT_FORE_KEYS));
      this._poseLeg(b.legs.RL, ...sampleCyclicPose(uDiagB, TROT_HIND_KEYS));

      const phaseRad = u * Math.PI * 2;
      // Crisp 2-beat bounce (lowest during diagonal mid-stance, highest during brief diagonal suspension!)
      b.bodyPivot.position.y = -Math.sin(phaseRad * 2.0) * 0.055 + 0.03;
      b.bodyPivot.rotation.z = Math.sin(phaseRad) * 0.025;
      b.bodyPivot.rotation.x = Math.cos(phaseRad * 2.0) * 0.028;

      b.neckPivot.rotation.x = 0.08 + Math.sin(phaseRad * 2.0 - 0.5) * 0.055;
      b.headPivot.rotation.x = 0.58 + Math.sin(phaseRad * 2.0 - 0.9) * 0.05;

      this._snapLowestHoofToGround(0.14, -0.05);
      this.groundSpeed = 3.8 * this.speedScale;
      tailLift = 0.38;
      tailSwishAmp = 0.16;
      tailFreq = 4.0;
      this.motionEnergy = 0.62;

      if (uDiagA < 0.08 && t - this._lastStrideDust.FL > 0.4) {
        this._lastStrideDust.FL = t;
        this._spawnHoofDust(b.legs.FL, 2, 0.9);
        this._spawnHoofDust(b.legs.RR, 2, 0.9);
      }
      if (uDiagB < 0.08 && t - this._lastStrideDust.FR > 0.4) {
        this._lastStrideDust.FR = t;
        this._spawnHoofDust(b.legs.FR, 2, 0.9);
        this._spawnHoofDust(b.legs.RL, 2, 0.9);
      }
    } else if (this.mode === 'GALLOP_CHARGE') {
      // =====================================================================
      // THUNDERING MUYBRIDGE ROTARY BULL BISON GALLOP (~1.72 strides/sec!)
      // Footfall sequence: RL (0.00) -> RR (0.14) -> FL (0.48) -> FR (0.62) -> Gathered Suspension (0.86..1.00)
      // =====================================================================
      const cycleFreq = 1.72;
      const u = (t * cycleFreq) % 1.0;

      const uRL = u;
      const uRR = (u + 0.86) % 1.0; // strikes at u = 0.14
      const uFL = (u + 0.52) % 1.0; // strikes at u = 0.48
      const uFR = (u + 0.38) % 1.0; // strikes at u = 0.62

      this._poseLeg(b.legs.RL, ...sampleCyclicPose(uRL, GALLOP_HIND_KEYS));
      this._poseLeg(b.legs.RR, ...sampleCyclicPose(uRR, GALLOP_HIND_KEYS));
      this._poseLeg(b.legs.FL, ...sampleCyclicPose(uFL, GALLOP_FORE_KEYS));
      this._poseLeg(b.legs.FR, ...sampleCyclicPose(uFR, GALLOP_FORE_KEYS));

      // Rolling heavy spinal pitch & vertical bound synced to exact hind-launch vs fore-impact!
      // u = 0.18..0.40: Hind propulsion -> pitch NOSE-UP (rotation.x < 0), rise upward!
      // u = 0.52..0.78: Fore impact -> pitch NOSE-DOWN (rotation.x > 0), compress low under 900kg!
      // u = 0.84..1.00: Gathered suspension -> body airborne peak!
      const rad = u * Math.PI * 2;
      const heave = -Math.sin(rad - 0.55) * 0.11 + 0.085;
      const pitch = -Math.sin(rad - 0.35) * 0.145;
      b.bodyPivot.position.y = heave;
      b.bodyPivot.rotation.x = pitch;
      b.bodyPivot.rotation.z = Math.cos(rad) * 0.032;

      // Neck & massive head counterbalance the rolling spine like a battering ram!
      b.neckPivot.rotation.x = 0.14 - pitch * 0.65;
      b.headPivot.rotation.x = 0.64 - pitch * 0.45;

      // Never let planted strike hooves sink below ground, while STILL allowing true airborne gathered suspension!
      this._snapLowestHoofToGround(0.22, 0.0);

      this.groundSpeed = 9.2 * this.speedScale;
      tailLift = 0.92 + Math.sin(rad) * 0.16; // Classic raised bison charging tail!
      tailSwishAmp = 0.15;
      tailFreq = 6.0;
      this.motionEnergy = 1.0;

      // Exact hoof-strike dust plumes on each individual footfall!
      const checkStrike = (key, uLeg) => {
        if (uLeg < 0.08 && t - this._lastStrideDust[key] > 0.35) {
          this._lastStrideDust[key] = t;
          this._spawnHoofDust(b.legs[key], 3, 1.55);
        }
      };
      checkStrike('RL', uRL);
      checkStrike('RR', uRR);
      checkStrike('FL', uFL);
      checkStrike('FR', uFR);

      if (t - this._lastBreathBurst > 1.05) {
        this._lastBreathBurst = t;
        this._spawnNostrilSteam(1.25);
      }
    } else if (this.mode === 'HEADBUTT_RAM') {
      const cyc = (t * 0.72) % 1.0;
      let lungeZ = 0, bodyPitch = 0, neckPitch = 0, headPitch = 0.56, headRoll = 0;

      if (cyc < 0.35) {
        const k = cyc / 0.35;
        const e = k * k * (3 - 2 * k);
        lungeZ = -0.32 * e;
        bodyPitch = -0.10 * e;
        neckPitch = 0.42 * e;
        headPitch = 0.56 + 0.38 * e;
      } else if (cyc < 0.58) {
        const k = (cyc - 0.35) / 0.23;
        const e = 1 - Math.pow(1 - k, 3);
        lungeZ = THREE.MathUtils.lerp(-0.32, 0.48, e);
        bodyPitch = THREE.MathUtils.lerp(-0.10, 0.14, e);
        neckPitch = THREE.MathUtils.lerp(0.42, -0.38, e);
        headPitch = THREE.MathUtils.lerp(0.94, 0.08, e);
        headRoll = Math.sin(k * Math.PI) * 0.26;
        if (k > 0.25 && t - this._lastPawDust > 0.45) {
          this._lastPawDust = t;
          this._spawnHoofDust(b.legs.RL, 4, 1.6);
          this._spawnHoofDust(b.legs.RR, 4, 1.6);
          this._spawnNostrilSteam(1.6);
        }
      } else {
        const k = (cyc - 0.58) / 0.42;
        const e = k * k * (3 - 2 * k);
        lungeZ = THREE.MathUtils.lerp(0.48, 0.0, e);
        bodyPitch = THREE.MathUtils.lerp(0.14, 0.0, e);
        neckPitch = THREE.MathUtils.lerp(-0.38, 0.0, e);
        headPitch = THREE.MathUtils.lerp(0.08, 0.56, e);
      }

      b.bodyPivot.position.set(0, Math.abs(lungeZ) * 0.06, lungeZ);
      b.bodyPivot.rotation.x = bodyPitch;
      b.neckPivot.rotation.x = neckPitch;
      b.headPivot.rotation.x = headPitch;
      b.headPivot.rotation.z = headRoll;

      this._poseLeg(b.legs.FL, -lungeZ * 0.65, -Math.max(0, lungeZ) * 0.25, 0.08, 0);
      this._poseLeg(b.legs.FR, -lungeZ * 0.55, -Math.max(0, lungeZ) * 0.20, 0.06, 0);
      this._poseLeg(b.legs.RL, -lungeZ * 0.78,  0.12, -0.10, 0);
      this._poseLeg(b.legs.RR, -lungeZ * 0.78,  0.12, -0.10, 0);

      tailLift = 1.15;
      this.motionEnergy = 0.88;
    }

    // Smooth multi-segment wave on articulated tail
    for (let i = 0; i < b.tailSegments.length; i++) {
      const seg = b.tailSegments[i];
      if (i === 0) {
        seg.rotation.x = tailLift;
        seg.rotation.z = Math.sin(t * tailFreq) * tailSwishAmp;
      } else {
        seg.rotation.x = -tailLift * 0.14 + Math.sin(t * tailFreq - i * 0.55) * 0.06;
        seg.rotation.z = Math.sin(t * tailFreq - i * 0.65) * tailSwishAmp * 0.9;
      }
    }

    // Drive dynamic 3D hair/beard/mane sway!
    b.updateHairSway(t, this.windStrength, this.motionEnergy);
  }
}
