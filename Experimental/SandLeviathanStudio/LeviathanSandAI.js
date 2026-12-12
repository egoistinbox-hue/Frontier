// LeviathanSandAI.js — Multi-Leviathan Desert Ecosystem v5:
// - 1.9x–2.0x LONGER Leviathans (115m Hunter, 355m Colossal Arching Titan, 185m & 200m Canyon Guardians)
// - ZERO FREEZING: continuous underground glide motion at all curve ends (never stalls headPos at u=1!)
// - MASSIVE 42–54m HIGH, 96–128m WIDE COLOSSAL ARCHES + Aggressive Player-Car Hunting & Grabbing!
// - Curved Ground-Hump Snaking (`hump ___ hump__hump ______hump__hump`) + Outer-Flank Finish-Line Cutoff!
// - Smooth Zero-Snap Canyon Guardian Look Tracking + Desert-Surface Underground Breach Telegraphs!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { sampleDesertHeight, CANYON_GATE } from './DesertArenaAndCars.js';

function sampleTrailSpine(trail, headPos, headDir, segmentCount, segmentSpacing) {
  const samples = [{ pos: headPos.clone(), dir: headDir.clone().normalize() }];
  let trailIdx = 0;
  let accumDist = 0;

  for (let node = 1; node <= segmentCount; node++) {
    const targetDist = node * segmentSpacing;
    while (trailIdx < trail.length - 2) {
      const segLen = trail[trailIdx].distanceTo(trail[trailIdx + 1]);
      if (accumDist + segLen >= targetDist) {
        const remain = targetDist - accumDist;
        const frac = segLen > 1e-5 ? remain / segLen : 0;
        const p = new THREE.Vector3().lerpVectors(trail[trailIdx], trail[trailIdx + 1], frac);
        const dir = new THREE.Vector3().subVectors(trail[trailIdx], trail[trailIdx + 1]);
        if (dir.lengthSq() < 1e-6) dir.copy(headDir);
        else dir.normalize();
        samples.push({ pos: p, dir });
        break;
      }
      accumDist += segLen;
      trailIdx++;
    }
    if (samples.length <= node) {
      const last = trail[trail.length - 1];
      samples.push({ pos: last.clone(), dir: headDir.clone() });
    }
  }
  return samples;
}

function pushTrailPoint(trail, pos, stepSize, maxPts) {
  if (trail.length === 0) {
    trail.unshift(pos.clone());
    return;
  }
  const prev = trail[0];
  const dist = pos.distanceTo(prev);
  if (dist < stepSize * 0.40) return;
  const steps = Math.max(1, Math.ceil(dist / stepSize));
  for (let s = 1; s <= steps; s++) {
    trail.unshift(new THREE.Vector3().lerpVectors(prev, pos, s / steps));
  }
  if (trail.length > maxPts) trail.length = maxPts;
}

function rotateDirSmooth(currentDir, targetDir, maxRadStep) {
  const dot = THREE.MathUtils.clamp(currentDir.dot(targetDir), -1, 1);
  const angle = Math.acos(dot);
  if (angle < 1e-4) return currentDir.copy(targetDir);
  const t = Math.min(1.0, maxRadStep / angle);
  return currentDir.lerp(targetDir, t).normalize();
}

function pickFreshHole(recentHoles, xMin, xMax, zMin, zMax, minSep = 22) {
  let best = { x: 0, z: 0 };
  let bestMinD = -1;
  for (let attempt = 0; attempt < 18; attempt++) {
    const x = xMin + Math.random() * (xMax - xMin);
    const z = zMin + Math.random() * (zMax - zMin);
    let minD = Infinity;
    for (const h of recentHoles) {
      const d = Math.hypot(x - h.x, z - h.z);
      if (d < minD) minD = d;
    }
    if (minD >= minSep) return { x, z };
    if (minD > bestMinD) { bestMinD = minD; best = { x, z }; }
  }
  return best;
}

// Minimum arch distance & apex constants (v6: prevents small/stubby arches!)
export const MIN_HUNTER_ARCH_SPAN = 64.0;
export const MIN_GIANT_ARCH_SPAN = 128.0;
export const MIN_GIANT_ARCH_APEX = 52.0;

// ON-THE-GROUND SURFACE SNAKING path (slithers visibly ON TOP of the desert sand, NOT buried underground!)
function buildOnGroundSurfaceSnakeCurve(startX, startZ, endX, endZ, {
  rideHeight = 1.85,
  swayAmp = 14.0,
  waves = 2.5,
  phaseOffset = 0,
} = {}) {
  const dx = endX - startX;
  const dz = endZ - startZ;
  const dist = Math.max(48, Math.hypot(dx, dz));
  const ux = dx / dist;
  const uz = dz / dist;
  const perpX = -uz;
  const perpZ = ux;

  const sampleCount = 46;
  const pts = [];
  for (let i = 0; i <= sampleCount; i++) {
    const f = i / sampleCount;
    // Wide sinuous sidewinder S-curve across the desert floor
    const env = Math.sin(f * Math.PI);
    const sway = Math.sin(f * Math.PI * 2 * waves + phaseOffset) * swayAmp * (0.35 + 0.65 * env);
    const px = startX + dx * f + perpX * sway;
    const pz = startZ + dz * f + perpZ * sway;
    const gY = sampleDesertHeight(px, pz);

    let yOff;
    if (f < 0.08) {
      // Smooth emergence ramp out of sand onto the surface
      yOff = THREE.MathUtils.lerp(-14.0, rideHeight, f / 0.08);
    } else if (f > 0.92) {
      // Smooth dive back under sand at end of surface slither
      yOff = THREE.MathUtils.lerp(rideHeight, -16.0, (f - 0.92) / 0.08);
    } else {
      // Slithering directly ON TOP of the sand surface with subtle undulating heave!
      yOff = rideHeight + Math.sin(f * Math.PI * 6 + phaseOffset) * 0.45;
    }
    pts.push(new THREE.Vector3(px, gY + yOff, pz));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  return { curve, length: curve.getLength() };
}

// Curved 3D GROUND-HUMP SNAKING path (`ground hump ___ hump__hump ______hump__hump`)
function buildCurvedGroundHumpSnakeCurve(startX, startZ, midX, midZ, endX, endZ, {
  humpPeak = 7.2,
  troughDepth = 6.8,
  humpPairs = 2,
  phaseOffset = 0,
} = {}) {
  const curve2D = new THREE.CatmullRomCurve3([
    new THREE.Vector3(startX, 0, startZ),
    new THREE.Vector3(midX, 0, midZ),
    new THREE.Vector3(endX, 0, endZ),
  ]);
  const totalLen = curve2D.getLength();
  const sampleCount = 42;
  const pts = [];

  for (let i = 0; i <= sampleCount; i++) {
    const f = i / sampleCount;
    const p2 = curve2D.getPointAt(f);
    const gY = sampleDesertHeight(p2.x, p2.z);

    let yOff;
    if (f < 0.08) {
      yOff = THREE.MathUtils.lerp(-16.0, -3.5, f / 0.08);
    } else if (f > 0.92) {
      yOff = THREE.MathUtils.lerp(-3.5, -17.0, (f - 0.92) / 0.08);
    } else {
      const u = (f - 0.08) / 0.84;
      const cycle = (u * humpPairs + phaseOffset) % 1.0;
      if (cycle < 0.28) {
        const s = Math.sin((cycle / 0.28) * Math.PI);
        yOff = -1.2 + s * (humpPeak + 1.2);
      } else if (cycle < 0.40) {
        const s = Math.sin(((cycle - 0.28) / 0.12) * Math.PI);
        yOff = -1.2 - s * (troughDepth * 0.68);
      } else if (cycle < 0.68) {
        const s = Math.sin(((cycle - 0.40) / 0.28) * Math.PI);
        yOff = -1.2 + s * (humpPeak * 0.92 + 1.2);
      } else {
        const s = Math.sin(((cycle - 0.68) / 0.32) * Math.PI);
        yOff = -1.5 - s * troughDepth;
      }
    }
    pts.push(new THREE.Vector3(p2.x, gY + yOff, p2.z));
  }

  return {
    curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5),
    length: totalLen,
  };
}

/**
 * 1. AGILE 115m CAR-GRABBING & PLAYER-HUNTING LEVIATHAN (2x Longer!)
 * Actively hunts ALL vehicles INCLUDING THE HERO PLAYER CAR!
 * ~75% Aggressive Car Attacks (`AMBUSH_GRAB` + `DUNE_ARCH_SWOOP`) + ~25% Curved Ground-Hump Snaking Flank Cutoffs!
 */
export class LeviathanSandAI {
  constructor(rig, world, convoy) {
    this.rig = rig;
    this.world = world;
    this.convoy = convoy;

    this.speedMul = 1.0;
    this.autoHunt = true;
    this.highBeamMode = true;

    this.headPos = new THREE.Vector3(24, -14, 18);
    this.headDir = new THREE.Vector3(0, 0.35, 1).normalize();
    this.wasAboveSand = false;

    this.trail = [];
    this.trailStep = 0.48;
    this.maxTrailPts = 760;
    const totalPts = Math.ceil((this.rig.totalLength + 30) / this.trailStep);
    for (let i = 0; i < totalPts; i++) {
      this.trail.push(new THREE.Vector3(this.headPos.x, this.headPos.y - i * 0.04, this.headPos.z - i * this.trailStep));
    }

    this.recentHoles = [];
    this.maneuver = 'AMBUSH_GRAB';
    this.phase = 'STALKING';
    this.phaseTimer = 0;
    this.dwellDuration = 1.2;
    this.maneuverCurve = null;
    this.curveT = 0;
    this.curveDuration = 5.0;
    this.targetCar = null;
    this.grabbedCar = null;
    this.queuedManeuver = null;
    this.plannedEntry = { x: 24, z: 18 };
    this.snakeSandTimer = 0;

    this.jawOpenTarget = 0.2;
    this.glowTarget = 1.4;
    this.cameraShakePulse = 0;

    this.stats = {
      stateLabel: '115m HUNTER ATTACKING CONVOY',
      carsDraggedUnderground: 0,
      totalBreaches: 0,
      totalGrabs: 0,
      groundHumpSnakes: 0,
      surfaceSnakes: 0,
      cobraStalks: 0,
      minArchSpanM: Infinity,
      flankCutoffs: 0,
      grabbedCarName: 'NONE',
      headAltitudeM: -14,
      lastEvent: 'v6: WIDE ARCHES + ON-GROUND SNAKING + COBRA AIR-TWIST STALK!',
      lastEventTimer: 3.4,
    };

    this.cobraBase = new THREE.Vector3(0, 0, 0);
    this.cobraHeight = 26.0;
    this.cobraDuration = 3.0;
    this.cobraTime = 0;

    this.startManeuver('AMBUSH_GRAB');
  }

  _recordHole(x, z) {
    this.recentHoles.push({ x, z });
    if (this.recentHoles.length > 6) this.recentHoles.shift();
  }

  _pickTargetCarIncludingHero() {
    // Actively hunt ALL vehicles INCLUDING the player's Hero Scout Car!
    const active = this.convoy.getActiveCars(false);
    if (active.length === 0) return null;
    // 45% chance to target Hero directly when active; otherwise pick nearest vulnerable car!
    const hero = active.find((c) => c.isHero);
    if (hero && Math.random() < 0.45) return hero;
    let best = active[0];
    let bestD = Infinity;
    for (const c of active) {
      const d = Math.hypot(c.x - this.headPos.x, c.z - this.headPos.z);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  _findOuterFlankCarForCutoff() {
    const cars = this.convoy.getActiveCars(false);
    let best = null;
    let bestScore = -1;
    for (const c of cars) {
      const absX = Math.abs(c.x);
      if (absX > 10.5 && c.z < 36 && c.z > -58) {
        const score = absX + (c.isHero ? 16 : 0);
        if (score > bestScore) { bestScore = score; best = c; }
      }
    }
    return best;
  }

  triggerManeuver(name) {
    if (this.grabbedCar && this.phase === 'ERUPT_AND_DRAG') {
      this.queuedManeuver = name;
      return;
    }
    this.startManeuver(name);
  }

  startManeuver(name) {
    this.maneuver = name;
    this.phaseTimer = 0;
    this.curveT = 0;
    this.queuedManeuver = null;

    for (const c of this.convoy.cars) {
      if (c.state === 'PANICKING') c.state = 'DRIVING';
    }

    if (name === 'SURFACE_SNAKE') {
      // ON-THE-GROUND SURFACE SNAKING — full body slithering visibly ON TOP of the desert sand!
      const flankCar = this._findOuterFlankCarForCutoff();
      const side = flankCar ? Math.sign(flankCar.x) : (Math.random() < 0.5 ? -1 : 1);
      const southToNorth = Math.random() < 0.5;
      const startX = side * (16 + Math.random() * 24);
      const endX = -side * (10 + Math.random() * 26);
      const startZ = southToNorth ? 52 : -52;
      const endZ = southToNorth ? -52 : 52;
      this.plannedEntry = { x: startX, z: startZ };
      const built = buildOnGroundSurfaceSnakeCurve(startX, startZ, endX, endZ, {
        rideHeight: 1.95,
        swayAmp: 15.0 + Math.random() * 6.0,
        waves: 2.2 + Math.random() * 0.8,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      this.maneuverCurve = built.curve;
      this.curveDuration = 5.6 + Math.random() * 1.4;
      this.phase = 'UNDERGROUND_TRANSIT';
      this.dwellDuration = 0.9 + Math.random() * 0.8;
      this.stats.stateLabel = 'ON-GROUND SURFACE SNAKING!';
      this.stats.lastEvent = '115m LEVIATHAN SLITHERING ACROSS THE SAND SURFACE!';
      this.stats.lastEventTimer = 3.0;
    } else if (name === 'COBRA_STALK_REAR') {
      // RANDOM COBRA-STYLE MID-AIR REARING & TWISTING STALK BEFORE STRIKE!
      this.targetCar = this._pickTargetCarIncludingHero();
      if (this.targetCar) this.targetCar.state = 'PANICKING';
      const base = this.targetCar
        ? { x: THREE.MathUtils.clamp(this.targetCar.x + (Math.random() - 0.5) * 18, -42, 42), z: THREE.MathUtils.clamp(this.targetCar.z + (Math.random() - 0.5) * 18, -42, 42) }
        : pickFreshHole(this.recentHoles, -36, 36, -36, 36, 20);
      this.plannedEntry = base;
      this.cobraBase.set(base.x, sampleDesertHeight(base.x, base.z), base.z);
      this.cobraHeight = 26.0 + Math.random() * 9.0;
      this.cobraDuration = 2.6 + Math.random() * 1.2;
      this.cobraTime = 0;
      this.phase = 'COBRA_APPROACH';
      this.dwellDuration = 0.85;
      this.stats.stateLabel = 'COBRA AIR-TWIST STALK!';
      this.stats.lastEvent = 'LEVIATHAN REARING UP LIKE A COBRA — TWISTING IN MID-AIR TO STALK PREY!';
      this.stats.lastEventTimer = 3.2;
    } else if (name === 'GROUND_HUMP_SNAKE') {
      const flankCar = this._findOuterFlankCarForCutoff();
      const flankSide = flankCar ? Math.sign(flankCar.x) : (Math.random() < 0.5 ? -1 : 1);
      const startZ = flankCar ? THREE.MathUtils.clamp(flankCar.z + (Math.random() < 0.5 ? 24 : -18), -46, 48) : (Math.random() < 0.5 ? 44 : -44);
      const endZ = startZ > 0 ? -50 + Math.random() * 14 : 46 - Math.random() * 14;
      const startX = flankSide * (28 + Math.random() * 16);
      const midX = flankSide * (11.0 + Math.random() * 6.5);
      const midZ = (startZ + endZ) * 0.5 + (Math.random() - 0.5) * 16;
      const endX = flankSide * (24 + Math.random() * 18);

      this.plannedEntry = { x: startX, z: startZ };
      const built = buildCurvedGroundHumpSnakeCurve(startX, startZ, midX, midZ, endX, endZ, {
        humpPeak: 6.5 + Math.random() * 2.5,
        troughDepth: 6.4,
        humpPairs: 2,
        phaseOffset: Math.random() * 0.2,
      });
      this.maneuverCurve = built.curve;
      this.curveDuration = 5.4 + Math.random() * 1.2;
      this.phase = 'UNDERGROUND_TRANSIT';
      this.dwellDuration = 1.0 + Math.random() * 1.1;
      this.stats.stateLabel = 'CURVED GROUND-HUMP SNAKE';
      this.stats.lastEvent = flankCar
        ? `LEVIATHAN SNAKING ${flankSide > 0 ? 'EAST' : 'WEST'} FLANK — CUTTING OFF FINISH-LINE BYPASS!`
        : 'GROUND-HUMP SNAKING ACROSS DESERT — HERDING PLAYERS TO CENTER!';
      this.stats.lastEventTimer = 2.8;
      if (flankCar) this.stats.flankCutoffs++;
    } else if (name === 'AMBUSH_GRAB') {
      this.targetCar = this._pickTargetCarIncludingHero();
      if (this.targetCar) this.targetCar.state = 'PANICKING';
      this.phase = 'STALKING';
      this.dwellDuration = 1.2 + Math.random() * 1.1;
      this.stats.stateLabel = 'HUNTER ATTACKING VEHICLE!';
      this.stats.lastEvent = this.targetCar
        ? `115m HUNTER LOCKING ONTO ${this.targetCar.name.toUpperCase()} — ERUPTING SOON!`
        : 'HUNTER BURROWING BENEATH DUNES';
      this.stats.lastEventTimer = 2.6;
    } else {
      this.targetCar = this._pickTargetCarIncludingHero();
      if (this.targetCar) this.targetCar.state = 'PANICKING';
      const fresh = pickFreshHole(this.recentHoles, -48, 48, -42, 46, 22);
      this.plannedEntry = fresh;
      this.phase = 'POSITION_LAUNCH';
      this.dwellDuration = 1.0 + Math.random() * 1.0;
      this.stats.stateLabel = 'HUNTER HIGH-SWOOP ATTACK';
    }
  }

  _buildGrabArchCurve(eruptX, eruptZ) {
    const g0 = sampleDesertHeight(eruptX, eruptZ);
    // Pick dive direction pointing toward open arena so we always guarantee >= MIN_HUNTER_ARCH_SPAN!
    const toCenterAng = Math.atan2(-eruptZ, -eruptX) + (Math.random() - 0.5) * 1.4;
    const dx = Math.cos(toCenterAng);
    const dz = Math.sin(toCenterAng);
    const span = MIN_HUNTER_ARCH_SPAN + Math.random() * 20.0; // >= 64m minimum arch span!
    const diveX = THREE.MathUtils.clamp(eruptX + dx * span, -68, 68);
    const diveZ = THREE.MathUtils.clamp(eruptZ + dz * span, -64, 64);
    const actualSpan = Math.hypot(diveX - eruptX, diveZ - eruptZ);
    this.stats.minArchSpanM = Math.min(this.stats.minArchSpanM, actualSpan);

    const g1 = sampleDesertHeight(diveX, diveZ);
    const apex = 31.0 + Math.random() * 10.0; // Big sweeping grab arch!

    this._recordHole(eruptX, eruptZ);
    this._recordHole(diveX, diveZ);

    this.maneuverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(eruptX, g0 - 10.0, eruptZ),
      new THREE.Vector3(eruptX + dx * 4.0, g0 + 5.5, eruptZ + dz * 4.0),
      new THREE.Vector3(THREE.MathUtils.lerp(eruptX, diveX, 0.34), g0 + apex, THREE.MathUtils.lerp(eruptZ, diveZ, 0.34)),
      new THREE.Vector3(THREE.MathUtils.lerp(eruptX, diveX, 0.68), g1 + apex * 0.92, THREE.MathUtils.lerp(eruptZ, diveZ, 0.68)),
      new THREE.Vector3(diveX, g1 + 3.0, diveZ),
      new THREE.Vector3(diveX + dx * 8.0, g1 - 16.0, diveZ + dz * 8.0),
      new THREE.Vector3(diveX + dx * 22.0, g1 - 22.0, diveZ + dz * 22.0),
    ]);
    this.curveT = 0;
    this.curveDuration = 5.0 + Math.random() * 1.0;
  }

  _buildHighSwoopCurve(launchX, launchZ, carX, carZ) {
    let dx = carX - launchX;
    let dz = carZ - launchZ;
    let len = Math.hypot(dx, dz);
    // Enforce minimum arch distance >= MIN_HUNTER_ARCH_SPAN!
    if (len < MIN_HUNTER_ARCH_SPAN) {
      const ang = len > 1e-3 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
      launchX = THREE.MathUtils.clamp(carX - Math.cos(ang) * MIN_HUNTER_ARCH_SPAN, -68, 68);
      launchZ = THREE.MathUtils.clamp(carZ - Math.sin(ang) * MIN_HUNTER_ARCH_SPAN, -64, 64);
      dx = carX - launchX;
      dz = carZ - launchZ;
      len = Math.max(MIN_HUNTER_ARCH_SPAN, Math.hypot(dx, dz));
    }
    this.stats.minArchSpanM = Math.min(this.stats.minArchSpanM, len);

    const g0 = sampleDesertHeight(launchX, launchZ);
    const gCar = sampleDesertHeight(carX, carZ);
    const ux = dx / len;
    const uz = dz / len;

    this._recordHole(launchX, launchZ);
    this._recordHole(carX, carZ);

    this.maneuverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(launchX - ux * 8, g0 - 13.0, launchZ - uz * 8),
      new THREE.Vector3(launchX, g0 + 7.5, launchZ),
      new THREE.Vector3(launchX + ux * len * 0.48, Math.max(g0, gCar) + 34.0 + Math.random() * 10.0, launchZ + uz * len * 0.48),
      new THREE.Vector3(carX - ux * 6.0, gCar + 16.0, carZ - uz * 6.0),
      new THREE.Vector3(carX, gCar + 1.4, carZ),
      new THREE.Vector3(carX + ux * 10.0, gCar - 16.0, carZ + uz * 10.0),
      new THREE.Vector3(carX + ux * 24.0, gCar - 22.0, carZ + uz * 24.0),
    ]);
    this.curveT = 0;
    this.curveDuration = 4.9 + Math.random() * 1.0;
  }

  _followCurve(dt, slowApex = false) {
    let rate = 1.0 / this.curveDuration;
    if (slowApex && this.curveT > 0.34 && this.curveT < 0.54) rate *= 0.55;
    this.curveT = Math.min(1.0, this.curveT + dt * rate * this.speedMul);
    this.headPos.copy(this.maneuverCurve.getPointAt(this.curveT));
    this.headDir.copy(this.maneuverCurve.getTangentAt(this.curveT)).normalize();
    pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
    return this.curveT >= 1.0;
  }

  _moveHeadToward(targetVec, speed, dt) {
    const delta = new THREE.Vector3().subVectors(targetVec, this.headPos);
    const dist = delta.length();
    if (dist < 1e-4) {
      // Never freeze: keep gliding smoothly along headDir!
      this.headPos.addScaledVector(this.headDir, speed * this.speedMul * dt);
      pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
      return 0;
    }
    this.headDir.lerp(delta.divideScalar(dist), Math.min(1, dt * 5.5)).normalize();
    this.headPos.addScaledVector(this.headDir, Math.max(speed * 0.35 * dt, Math.min(dist, speed * this.speedMul * dt)));
    pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
    return dist;
  }

  _advanceNext() {
    if (this.queuedManeuver) {
      const q = this.queuedManeuver;
      this.queuedManeuver = null;
      this.startManeuver(q);
      return;
    }
    if (!this.autoHunt) return;

    // Mix of Aggressive Attacks, Random Cobra Air-Twist Stalk, ON-GROUND Surface Snaking, & Ground-Hump Cutoff!
    if (this._findOuterFlankCarForCutoff() && Math.random() < 0.35) {
      this.startManeuver(Math.random() < 0.6 ? 'SURFACE_SNAKE' : 'GROUND_HUMP_SNAKE');
      return;
    }
    const r = Math.random();
    if (r < 0.28) this.startManeuver('COBRA_STALK_REAR');
    else if (r < 0.54) this.startManeuver('AMBUSH_GRAB');
    else if (r < 0.78) this.startManeuver('SURFACE_SNAKE');
    else if (r < 0.90) this.startManeuver('DUNE_ARCH_SWOOP');
    else this.startManeuver('GROUND_HUMP_SNAKE');
  }

  update(dt) {
    this.phaseTimer += dt;
    if (this.stats.lastEventTimer > 0) this.stats.lastEventTimer = Math.max(0, this.stats.lastEventTimer - dt);
    this.cameraShakePulse = Math.max(0, this.cameraShakePulse - dt * 1.8);

    if (this.maneuver === 'COBRA_STALK_REAR') {
      if (this.phase === 'COBRA_APPROACH') {
        this.jawOpenTarget = 0.35;
        this.glowTarget = 2.0;
        const gB = sampleDesertHeight(this.cobraBase.x, this.cobraBase.z);
        const dist = this._moveHeadToward(new THREE.Vector3(this.cobraBase.x, gB - 8.5, this.cobraBase.z), 38.0, dt);
        if (dist < 6.0 || this.phaseTimer > 1.8) {
          this._recordHole(this.cobraBase.x, this.cobraBase.z);
          this.phase = 'COBRA_REAR_TWIST';
          this.phaseTimer = 0;
          this.cobraTime = 0;
          this.stats.cobraStalks++;
        }
      } else if (this.phase === 'COBRA_REAR_TWIST') {
        // Rise vertically out of the sand like a giant mechanical king cobra, twisting sinuously in mid-air while stalking prey!
        this.cobraTime += dt * this.speedMul;
        const gB = sampleDesertHeight(this.cobraBase.x, this.cobraBase.z);
        const riseT = Math.min(1.0, this.cobraTime / 1.05);
        const curH = THREE.MathUtils.lerp(2.0, this.cobraHeight, 1.0 - Math.pow(1.0 - riseT, 3));
        const twistAngle = this.cobraTime * 2.55;
        const twistRad = 4.2 + 2.4 * Math.sin(this.cobraTime * 1.9);
        const targetHead = new THREE.Vector3(
          this.cobraBase.x + Math.cos(twistAngle) * twistRad,
          gB + curH + Math.sin(this.cobraTime * 3.1) * 2.2,
          this.cobraBase.z + Math.sin(twistAngle) * twistRad
        );
        this.headPos.lerp(targetHead, Math.min(1, dt * 6.5));

        // Lock headlights & menacing jaws directly onto moving prey below!
        if (!this.targetCar || this.targetCar.state === 'SWALLOWED') this.targetCar = this._pickTargetCarIncludingHero();
        if (this.targetCar) {
          this.targetCar.state = 'PANICKING';
          const lookDir = new THREE.Vector3(
            this.targetCar.x - this.headPos.x,
            (this.targetCar.y + 1.2) - this.headPos.y,
            this.targetCar.z - this.headPos.z
          ).normalize();
          this.headDir.lerp(lookDir, Math.min(1, dt * 6.0)).normalize();
        }
        // Build vertical coiling cobra body spine in trail so the torso visibly twists in the air!
        pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
        this.jawOpenTarget = 0.72 + 0.25 * Math.sin(this.cobraTime * 5.0);
        this.glowTarget = 3.2;

        if (this.cobraTime >= this.cobraDuration) {
          // STRIKE LUNGE straight down onto the stalked prey!
          const tx = this.targetCar ? this.targetCar.x : this.cobraBase.x + 28;
          const tz = this.targetCar ? this.targetCar.z : this.cobraBase.z + 28;
          const gT = sampleDesertHeight(tx, tz);
          const dx = tx - this.headPos.x;
          const dz = tz - this.headPos.z;
          const len = Math.max(12, Math.hypot(dx, dz));
          const ux = dx / len, uz = dz / len;
          this.maneuverCurve = new THREE.CatmullRomCurve3([
            this.headPos.clone(),
            new THREE.Vector3(THREE.MathUtils.lerp(this.headPos.x, tx, 0.45), this.headPos.y * 0.68, THREE.MathUtils.lerp(this.headPos.z, tz, 0.45)),
            new THREE.Vector3(tx, gT + 1.2, tz),
            new THREE.Vector3(tx + ux * 12, gT - 15.0, tz + uz * 12),
            new THREE.Vector3(tx + ux * 28, gT - 20.0, tz + uz * 28),
          ]);
          this.curveT = 0;
          this.curveDuration = 2.5;
          this.phase = 'COBRA_STRIKE_DIVE';
          this.phaseTimer = 0;
          this.stats.lastEvent = 'COBRA LEVIATHAN STRIKING DOWN ON PREY!';
          this.stats.lastEventTimer = 2.5;
        }
      } else if (this.phase === 'COBRA_STRIKE_DIVE') {
        const done = this._followCurve(dt, false);
        this.jawOpenTarget = this.grabbedCar ? 0.24 : 1.0;
        this.glowTarget = 3.6;
        if (!this.grabbedCar && this.curveT > 0.35 && this.curveT < 0.72) {
          for (const c of this.convoy.getActiveCars(false)) {
            if (Math.hypot(c.x - this.headPos.x, c.z - this.headPos.z) < 13.0) {
              this.grabbedCar = c;
              this.convoy.grabCar(c);
              this.stats.totalGrabs++;
              this.stats.grabbedCarName = c.name.toUpperCase();
              this.world.emitCrushSparks(this.headPos.x, this.headPos.y, this.headPos.z, 26);
              break;
            }
          }
        }
        if (done) {
          if (this.grabbedCar) {
            this.convoy.swallowCarUnderground(this.grabbedCar);
            this.grabbedCar = null;
            this.stats.carsDraggedUnderground++;
            this.stats.grabbedCarName = 'NONE';
          }
          this.phase = 'COIL_UNDER';
          this.phaseTimer = 0;
          this.dwellDuration = 0.85;
        }
      } else {
        this.jawOpenTarget = 0.12;
        const gY = sampleDesertHeight(this.headPos.x, this.headPos.z);
        this._moveHeadToward(new THREE.Vector3(this.headPos.x + this.headDir.x * 26, gY - 15.0, this.headPos.z + this.headDir.z * 26), 30.0, dt);
        if (this.phaseTimer > this.dwellDuration) this._advanceNext();
      }
    } else if (this.maneuver === 'SURFACE_SNAKE' || this.maneuver === 'GROUND_HUMP_SNAKE') {
      if (this.phase === 'UNDERGROUND_TRANSIT') {
        this.jawOpenTarget = 0.18;
        this.glowTarget = 1.6;
        const gE = sampleDesertHeight(this.plannedEntry.x, this.plannedEntry.z);
        const dist = this._moveHeadToward(new THREE.Vector3(this.plannedEntry.x, gE - 14.0, this.plannedEntry.z), 38.0, dt);
        if (dist < 6.5 || this.phaseTimer >= this.dwellDuration + 1.0) {
          this._recordHole(this.plannedEntry.x, this.plannedEntry.z);
          this.phase = 'SNAKING';
          this.phaseTimer = 0;
          this.curveT = 0;
          if (this.maneuver === 'SURFACE_SNAKE') this.stats.surfaceSnakes++;
          else this.stats.groundHumpSnakes++;
        }
      } else if (this.phase === 'SNAKING') {
        const done = this._followCurve(dt, false);
        this.jawOpenTarget = this.maneuver === 'SURFACE_SNAKE' ? 0.68 : 0.52;
        this.glowTarget = 2.6;

        for (const c of this.convoy.getActiveCars(false)) {
          const d = Math.hypot(c.x - this.headPos.x, c.z - this.headPos.z);
          if (d < 14.5) {
            if (Math.abs(c.x) > 7.0) c.x -= Math.sign(c.x) * 9.5 * dt;
            else c.x += (c.x >= this.headPos.x ? 1 : -1) * 7.5 * dt;
          }
        }

        if (done) {
          this.phase = 'COIL_UNDER';
          this.phaseTimer = 0;
          this.dwellDuration = 0.9 + Math.random() * 1.0;
        }
      } else {
        this.jawOpenTarget = 0.12;
        const gY = sampleDesertHeight(this.headPos.x, this.headPos.z);
        this._moveHeadToward(new THREE.Vector3(this.headPos.x + this.headDir.x * 26, gY - 15.0, this.headPos.z + this.headDir.z * 26), 30.0, dt);
        if (this.phaseTimer > this.dwellDuration) this._advanceNext();
      }
    } else if (this.maneuver === 'AMBUSH_GRAB') {
      if (this.phase === 'STALKING') {
        this.jawOpenTarget = 0.25;
        this.glowTarget = 1.8;
        if (!this.targetCar || this.targetCar.state === 'SWALLOWED') this.targetCar = this._pickTargetCarIncludingHero();
        if (this.targetCar) {
          this.targetCar.state = 'PANICKING';
          const leadX = this.targetCar.x + Math.sin(this.targetCar.heading) * 3.8;
          const leadZ = this.targetCar.z + Math.cos(this.targetCar.heading) * 3.8;
          const gY = sampleDesertHeight(leadX, leadZ);
          const dist = this._moveHeadToward(new THREE.Vector3(leadX, gY - 8.0, leadZ), 36.0, dt);
          if ((dist < 5.5 && this.phaseTimer > 0.75) || this.phaseTimer > this.dwellDuration + 1.4) {
            this._buildGrabArchCurve(this.targetCar.x, this.targetCar.z);
            this.phase = 'ERUPT_AND_DRAG';
            this.phaseTimer = 0;
          }
        } else {
          this._advanceNext();
        }
      } else if (this.phase === 'ERUPT_AND_DRAG') {
        const done = this._followCurve(dt, true);
        if (this.curveT < 0.22) { this.jawOpenTarget = 1.0; this.glowTarget = 3.4; }
        if (!this.grabbedCar && this.targetCar && this.curveT >= 0.13 && this.curveT <= 0.36) {
          this.grabbedCar = this.targetCar;
          this.convoy.grabCar(this.grabbedCar);
          this.stats.totalGrabs++;
          this.stats.grabbedCarName = this.grabbedCar.name.toUpperCase();
          this.stats.stateLabel = `GRABBED ${this.grabbedCar.name.toUpperCase()}!`;
          this.stats.lastEvent = `115m HUNTER GRABBED ${this.grabbedCar.name.toUpperCase()} — DRAGGING UNDERGROUND!`;
          this.stats.lastEventTimer = 2.8;
          this.cameraShakePulse = 0.9;
          this.world.emitCrushSparks(this.headPos.x, this.headPos.y + 1.5, this.headPos.z, 26);
        }
        if (this.grabbedCar) {
          this.jawOpenTarget = 0.24;
          const gCar = sampleDesertHeight(this.grabbedCar.x, this.grabbedCar.z);
          if (this.curveT > 0.62 && this.grabbedCar.y < gCar - 4.0) {
            this.convoy.swallowCarUnderground(this.grabbedCar);
            this.grabbedCar = null;
            this.targetCar = null;
            this.stats.carsDraggedUnderground++;
            this.stats.grabbedCarName = 'NONE';
          }
        }
        if (done) {
          if (this.grabbedCar) {
            this.convoy.swallowCarUnderground(this.grabbedCar);
            this.grabbedCar = null;
            this.stats.carsDraggedUnderground++;
            this.stats.grabbedCarName = 'NONE';
          }
          this.phase = 'COIL_UNDER';
          this.phaseTimer = 0;
          this.dwellDuration = 0.9 + Math.random() * 1.1;
        }
      } else {
        this.jawOpenTarget = 0.1;
        const gY = sampleDesertHeight(this.headPos.x, this.headPos.z);
        this._moveHeadToward(new THREE.Vector3(this.headPos.x + this.headDir.x * 26, gY - 15.0, this.headPos.z + this.headDir.z * 26), 30.0, dt);
        if (this.phaseTimer > this.dwellDuration) this._advanceNext();
      }
    } else {
      if (this.phase === 'POSITION_LAUNCH') {
        if (!this.targetCar || this.targetCar.state === 'SWALLOWED') this.targetCar = this._pickTargetCarIncludingHero();
        if (this.targetCar) {
          const gY = sampleDesertHeight(this.plannedEntry.x, this.plannedEntry.z);
          const dist = this._moveHeadToward(new THREE.Vector3(this.plannedEntry.x, gY - 12.0, this.plannedEntry.z), 38.0, dt);
          if (dist < 6.5 || this.phaseTimer > this.dwellDuration + 1.2) {
            const gx = this.targetCar.x + Math.sin(this.targetCar.heading) * 10;
            const gz = this.targetCar.z + Math.cos(this.targetCar.heading) * 10;
            this._buildHighSwoopCurve(this.headPos.x, this.headPos.z, gx, gz);
            this.phase = 'SWOOPING';
            this.phaseTimer = 0;
          }
        } else {
          this._advanceNext();
        }
      } else if (this.phase === 'SWOOPING') {
        const done = this._followCurve(dt, false);
        if (this.curveT > 0.22 && this.curveT < 0.65 && !this.grabbedCar) { this.jawOpenTarget = 1.0; this.glowTarget = 3.4; }
        if (!this.grabbedCar && this.curveT > 0.52 && this.curveT < 0.78) {
          const active = this.convoy.getActiveCars(false);
          for (const c of active) {
            if (Math.hypot(c.x - this.headPos.x, c.z - this.headPos.z) < 12.0 || (c === this.targetCar && this.curveT > 0.64)) {
              this.grabbedCar = c;
              this.convoy.grabCar(c);
              this.stats.totalGrabs++;
              this.stats.grabbedCarName = c.name.toUpperCase();
              this.stats.lastEvent = `SWOOPING HUNTER SNATCHED ${c.name.toUpperCase()}!`;
              this.stats.lastEventTimer = 2.6;
              this.world.emitCrushSparks(this.headPos.x, this.headPos.y, this.headPos.z, 26);
              break;
            }
          }
        }
        if (this.grabbedCar) {
          this.jawOpenTarget = 0.24;
          const gCar = sampleDesertHeight(this.grabbedCar.x, this.grabbedCar.z);
          if (this.curveT > 0.72 && this.grabbedCar.y < gCar - 4.0) {
            this.convoy.swallowCarUnderground(this.grabbedCar);
            this.grabbedCar = null;
            this.stats.carsDraggedUnderground++;
            this.stats.grabbedCarName = 'NONE';
          }
        }
        if (done) {
          if (this.grabbedCar) {
            this.convoy.swallowCarUnderground(this.grabbedCar);
            this.grabbedCar = null;
            this.stats.carsDraggedUnderground++;
            this.stats.grabbedCarName = 'NONE';
          }
          this.phase = 'COIL_UNDER';
          this.phaseTimer = 0;
          this.dwellDuration = 0.9 + Math.random() * 1.1;
        }
      } else {
        const gY = sampleDesertHeight(this.headPos.x, this.headPos.z);
        this._moveHeadToward(new THREE.Vector3(this.headPos.x + this.headDir.x * 26, gY - 15.0, this.headPos.z + this.headDir.z * 26), 30.0, dt);
        if (this.phaseTimer > this.dwellDuration) this._advanceNext();
      }
    }

    const groundY = sampleDesertHeight(this.headPos.x, this.headPos.z);
    const isAbove = this.headPos.y > groundY - 0.8;
    this.stats.headAltitudeM = +(this.headPos.y - groundY).toFixed(1);

    if (isAbove && !this.wasAboveSand) {
      this.stats.totalBreaches++;
      this.cameraShakePulse = 0.85;
      this.world.spawnSinkholeCrater(this.headPos.x, this.headPos.z, 1.25);
      this.world.emitSandEruption(this.headPos.x, groundY + 0.4, this.headPos.z, 1.8);
    } else if (!isAbove && this.wasAboveSand) {
      this.world.spawnSinkholeCrater(this.headPos.x, this.headPos.z, 1.25);
      this.world.emitSandEruption(this.headPos.x, groundY + 0.4, this.headPos.z, 1.6);
    }
    this.wasAboveSand = isAbove;

    const depthBelow = groundY - this.headPos.y;
    if (depthBelow > 0.5 && depthBelow < 16.0) {
      this.world.setTremorWake(true, this.headPos.x, this.headPos.z, Math.atan2(this.headDir.x, this.headDir.z));
    } else {
      this.world.setTremorWake(false, 0, 0, 0);
    }

    if (!isAbove) {
      let hintX = this.headPos.x + this.headDir.x * 12;
      let hintZ = this.headPos.z + this.headDir.z * 12;
      let progress = 0.45;
      if (this.phase === 'UNDERGROUND_TRANSIT' || this.phase === 'POSITION_LAUNCH') {
        hintX = this.plannedEntry.x;
        hintZ = this.plannedEntry.z;
        const d = Math.hypot(hintX - this.headPos.x, hintZ - this.headPos.z);
        progress = THREE.MathUtils.clamp(1.0 - d / 42.0, 0.15, 1.0);
      } else if (this.phase === 'STALKING' && this.targetCar) {
        hintX = this.targetCar.x + Math.sin(this.targetCar.heading) * 3.8;
        hintZ = this.targetCar.z + Math.cos(this.targetCar.heading) * 3.8;
        const d = Math.hypot(hintX - this.headPos.x, hintZ - this.headPos.z);
        progress = THREE.MathUtils.clamp(1.0 - d / 36.0, 0.15, 1.0);
      } else if (this.maneuverCurve && this.curveT < 0.92) {
        for (let dtT = 0.03; dtT <= 0.18; dtT += 0.03) {
          const tp = this.maneuverCurve.getPointAt(Math.min(1, this.curveT + dtT));
          if (tp.y > sampleDesertHeight(tp.x, tp.z) - 0.5) {
            hintX = tp.x;
            hintZ = tp.z;
            progress = THREE.MathUtils.clamp(1.0 - dtT / 0.18, 0.35, 1.0);
            break;
          }
        }
      }
      this.world.setBreachHint(0, true, hintX, hintZ, progress, 1.25);
    } else {
      this.world.setBreachHint(0, false, 0, 0, 0, 1.0);
    }

    const samples = sampleTrailSpine(this.trail, this.headPos, this.headDir, this.rig.segmentCount, this.rig.segmentSpacing);

    this.snakeSandTimer -= dt;
    if ((this.maneuver === 'GROUND_HUMP_SNAKE' || this.maneuver === 'SURFACE_SNAKE') && this.phase === 'SNAKING' && this.snakeSandTimer <= 0) {
      this.snakeSandTimer = 0.08;
      for (let i = 0; i < samples.length; i += 4) {
        const sp = samples[i].pos;
        const gy = sampleDesertHeight(sp.x, sp.z);
        if (Math.abs(sp.y - gy) < 3.4) {
          this.world.emitSandEruption(sp.x, gy + 0.3, sp.z, this.maneuver === 'SURFACE_SNAKE' ? 0.65 : 0.45);
        }
      }
    }

    this.rig.updatePose(dt, samples, this.jawOpenTarget, this.glowTarget, isAbove);
  }
}

/**
 * 2. COLOSSAL 355m LONG TITANIC ARCHING & PLAYER-STRIKING LEVIATHAN (2x Longer + 42–54m High Arches!)
 * - ZERO FREEZING: Continuous underground exit glide so headPos NEVER stops moving!
 * - BIGGER ARCHES: 42–54m soaring sky arches across 96–128m wide desert spans!
 * - ATTACKS PLAYERS TOO: Aims strike breaches/dives right across active vehicles & grabs cars caught in its jaws!
 * - CURVED GROUND-HUMP SNAKING: Sweeps outer flanks (`hump ___ hump__hump ______hump__hump`) to herd players to center!
 */
export class GiantArchingLeviathanAI {
  constructor(rig, world, convoy) {
    this.rig = rig;
    this.world = world;
    this.convoy = convoy;
    this.speedMul = 1.0;

    this.headPos = new THREE.Vector3(-46, -16, 14);
    this.headDir = new THREE.Vector3(1, 0.45, 0).normalize();
    this.wasAboveSand = false;

    this.trail = [];
    this.trailStep = 0.72;
    this.maxTrailPts = 1200;
    const totalPts = Math.ceil((this.rig.totalLength + 60) / this.trailStep);
    for (let i = 0; i < totalPts; i++) {
      this.trail.push(new THREE.Vector3(this.headPos.x - i * this.trailStep, this.headPos.y - 2, this.headPos.z));
    }

    this.recentHoles = [];
    this.mode = 'GIANT_ARCH';
    this.phase = 'ACTIVE_PASS'; // 'UNDERGROUND_TRANSIT' | 'ACTIVE_PASS' | 'UNDERGROUND_EXIT'
    this.exitGlideDist = 0;
    this.passCurve = null;
    this.passLength = 180;
    this.passDist = 0;
    this.entryPoint = new THREE.Vector3(-48, 0, 12);
    this.grabbedCar = null;

    this.baseSpeed = 34.0; // Majestic rapid glide so the 355m body moves continuously without dragging or freezing!
    this.surgeTimer = 0;
    this.sandPlumeTimer = 0;
    this.zeroMoveFrames = 0;
    this._prevHeadPos = new THREE.Vector3();

    this.stats = {
      underArcPasses: 0,
      archBreaches: 0,
      groundHumpPasses: 0,
      surfaceSnakePasses: 0,
      cobraStalks: 0,
      distinctDirections: 0,
      giantPlayerStrikes: 0,
      minArchSpanM: Infinity,
      archApexHeightM: 58,
      modeLabel: '355m COLOSSAL ARCH',
    };

    this.cobraBase = new THREE.Vector3(0, 0, 0);
    this.cobraHeight = 50.0;
    this.cobraTime = 0;
    this.cobraDuration = 3.2;

    this._planNextPass('GIANT_ARCH', true);
    this.update(0.016);
  }

  triggerArchSurge() {
    this.surgeTimer = 4.8;
    if (this.phase !== 'ACTIVE_PASS') {
      this._planNextPass('GIANT_ARCH', false);
      this.phase = 'ACTIVE_PASS';
      this.passDist = 0;
    }
  }

  triggerGroundHumpSnake() {
    this._planNextPass('SURFACE_SNAKE', false);
    this.phase = 'UNDERGROUND_TRANSIT';
  }

  _recordHole(x, z) {
    this.recentHoles.push({ x, z });
    if (this.recentHoles.length > 8) this.recentHoles.shift();
  }

  _planNextPass(forceMode = null, instantStart = false) {
    const cars = this.convoy.getActiveCars(false);
    let wideCarSide = 0;
    for (const c of cars) {
      if (Math.abs(c.x) > 10.5 && c.z < 36 && c.z > -54) {
        wideCarSide = Math.sign(c.x);
        if (c.isHero) break;
      }
    }

    if (forceMode) {
      this.mode = forceMode;
    } else if (wideCarSide !== 0 && Math.random() < 0.35) {
      this.mode = Math.random() < 0.65 ? 'SURFACE_SNAKE' : 'GROUND_HUMP_SNAKE';
    } else {
      const r = Math.random();
      if (r < 0.32) this.mode = 'GIANT_ARCH';
      else if (r < 0.56) this.mode = 'PLAYER_STRIKE_ARCH';
      else if (r < 0.78) this.mode = 'SURFACE_SNAKE';
      else if (r < 0.92) this.mode = 'COBRA_STALK_REAR';
      else this.mode = 'GROUND_HUMP_SNAKE';
    }

    this.stats.distinctDirections++;

    if (this.mode === 'COBRA_STALK_REAR') {
      // Colossal 355m Titan erupts vertically, rears up like a giant king cobra twisting in mid-air before diving on prey!
      const prey = cars.find((c) => c.isHero) || cars[0];
      const bx = prey ? THREE.MathUtils.clamp(prey.x + (Math.random() - 0.5) * 24, -44, 44) : (Math.random() - 0.5) * 40;
      const bz = prey ? THREE.MathUtils.clamp(prey.z + (Math.random() - 0.5) * 24, -42, 42) : (Math.random() - 0.5) * 40;
      this.cobraBase.set(bx, sampleDesertHeight(bx, bz), bz);
      this.entryPoint.copy(this.cobraBase);
      this._recordHole(bx, bz);
      this.cobraHeight = 46.0 + Math.random() * 14.0;
      this.cobraTime = 0;
      this.cobraDuration = 2.8 + Math.random() * 1.1;
      // Dummy transit target curve leading to cobraBase underground
      this.passCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, this.cobraBase.y - 16.0, bz),
        new THREE.Vector3(bx, this.cobraBase.y + 4.0, bz),
      ]);
      this.passLength = this.passCurve.getLength();
      this.passDist = 0;
      this.exitGlideDist = 0;
      this.phase = 'UNDERGROUND_TRANSIT';
      this.stats.cobraStalks++;
      this.stats.modeLabel = '355m COBRA AIR-TWIST STALK!';
      return;
    }

    if (this.mode === 'GIANT_ARCH' || this.mode === 'PLAYER_STRIKE_ARCH') {
      // ENFORCED MINIMUM ARCH DISTANCE >= 128m (up to 164m) & HEIGHT 52–66m!
      let crossX = (Math.random() - 0.5) * 14;
      let crossZ = -34 + Math.random() * 68;
      let angle = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.25;
      const halfSpan = (MIN_GIANT_ARCH_SPAN * 0.5) + Math.random() * 18.0; // 64–82m half-span => 128–164m total arch!

      if (this.mode === 'PLAYER_STRIKE_ARCH' && cars.length > 0) {
        const prey = cars.find((c) => c.isHero) || cars[Math.floor(Math.random() * cars.length)];
        const strikeX = prey.x + Math.sin(prey.heading) * 14;
        const strikeZ = prey.z + Math.cos(prey.heading) * 14;
        angle = Math.random() * Math.PI * 2;
        crossX = strikeX - Math.cos(angle) * (halfSpan * 0.72);
        crossZ = strikeZ - Math.sin(angle) * (halfSpan * 0.72);
        this.stats.giantPlayerStrikes++;
      }

      const ux = Math.cos(angle);
      const uz = Math.sin(angle);
      const fullSpan = halfSpan * 2.0;
      this.stats.minArchSpanM = Math.min(this.stats.minArchSpanM, fullSpan);
      const apexH = MIN_GIANT_ARCH_APEX + Math.random() * 14.0; // 52–66m soaring sky apex!
      this.stats.archApexHeightM = Math.round(apexH);

      const perpX = -uz;
      const perpZ = ux;
      const bend = (Math.random() - 0.5) * 22;

      const pStart = new THREE.Vector3(crossX - ux * halfSpan, -22, crossZ - uz * halfSpan);
      const pEnd = new THREE.Vector3(crossX + ux * halfSpan, -22, crossZ + uz * halfSpan);

      this.entryPoint.set(
        crossX - ux * (halfSpan * 0.72),
        sampleDesertHeight(crossX - ux * (halfSpan * 0.72), crossZ - uz * (halfSpan * 0.72)),
        crossZ - uz * (halfSpan * 0.72)
      );
      this._recordHole(this.entryPoint.x, this.entryPoint.z);

      this.passCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pStart.x - ux * 36, -26, pStart.z - uz * 36),
        new THREE.Vector3(pStart.x, -18, pStart.z),
        new THREE.Vector3(crossX - ux * (halfSpan * 0.54) + perpX * bend * 0.5, apexH * 0.64, crossZ - uz * (halfSpan * 0.54) + perpZ * bend * 0.5),
        new THREE.Vector3(crossX + perpX * bend, apexH, crossZ + perpZ * bend),
        new THREE.Vector3(crossX + ux * (halfSpan * 0.54) + perpX * bend * 0.5, apexH * 0.64, crossZ + uz * (halfSpan * 0.54) + perpZ * bend * 0.5),
        new THREE.Vector3(pEnd.x, -18, pEnd.z),
        new THREE.Vector3(pEnd.x + ux * 40, -26, pEnd.z + uz * 40),
      ], false, 'centripetal', 0.5);

      this.stats.modeLabel = this.mode === 'PLAYER_STRIKE_ARCH' ? `355m STRIKE ARCH (${Math.round(fullSpan)}m)` : `355m COLOSSAL ARCH (${Math.round(fullSpan)}m)`;
    } else if (this.mode === 'SURFACE_SNAKE') {
      // ON-THE-GROUND SURFACE SNAKING — colossal body slithering visibly ON TOP of the desert sand!
      const side = wideCarSide !== 0 ? wideCarSide : (Math.random() < 0.5 ? -1 : 1);
      const southToNorth = Math.random() < 0.55;
      const startX = side * (24 + Math.random() * 20);
      const endX = -side * (16 + Math.random() * 24);
      const startZ = southToNorth ? 68 : -64;
      const endZ = southToNorth ? -64 : 68;
      const built = buildOnGroundSurfaceSnakeCurve(startX, startZ, endX, endZ, {
        rideHeight: 3.1,
        swayAmp: 20.0 + Math.random() * 7.0,
        waves: 2.2,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      this.passCurve = built.curve;
      const ep = this.passCurve.getPointAt(0.08);
      this.entryPoint.set(ep.x, sampleDesertHeight(ep.x, ep.z), ep.z);
      this._recordHole(ep.x, ep.z);
      this.stats.surfaceSnakePasses++;
      this.stats.modeLabel = '355m ON-GROUND SURFACE SNAKE!';
    } else {
      // CURVED GROUND-HUMP SNAKING (`ground hump ___ hump__hump ______hump__hump`)
      const side = wideCarSide !== 0 ? wideCarSide : (Math.random() < 0.5 ? -1 : 1);
      const southToNorth = Math.random() < 0.55;
      const startZ = southToNorth ? (54 + Math.random() * 14) : (-50 - Math.random() * 10);
      const endZ = southToNorth ? (-56 - Math.random() * 10) : (54 + Math.random() * 14);
      const startX = side * (38 + Math.random() * 16);
      const midX = side * (11.0 + Math.random() * 7.0);
      const midZ = (startZ + endZ) * 0.5 + (Math.random() - 0.5) * 18;
      const endX = side * (28 + Math.random() * 18);

      const built = buildCurvedGroundHumpSnakeCurve(startX, startZ, midX, midZ, endX, endZ, {
        humpPeak: 9.5 + Math.random() * 3.5,
        troughDepth: 8.5,
        humpPairs: 2,
        phaseOffset: Math.random() * 0.25,
      });
      this.passCurve = built.curve;
      const ep = this.passCurve.getPointAt(0.11);
      this.entryPoint.set(ep.x, sampleDesertHeight(ep.x, ep.z), ep.z);
      this._recordHole(ep.x, ep.z);
      this.stats.groundHumpPasses++;
      this.stats.modeLabel = `355m HUMP SNAKE (${side > 0 ? 'EAST' : 'WEST'} CUTOFF)`;
    }

    this.passLength = this.passCurve.getLength();
    this.passDist = instantStart ? this.passLength * 0.44 : 0;
    this.exitGlideDist = 0;
    this.phase = instantStart ? 'ACTIVE_PASS' : 'UNDERGROUND_TRANSIT';

    if (instantStart) {
      this.trail.length = 0;
      const pts = Math.ceil((this.rig.totalLength + 40) / this.trailStep);
      const startPt = this.passCurve.getPointAt(0);
      const startTan = this.passCurve.getTangentAt(0).normalize();
      for (let i = 0; i < pts; i++) {
        const d = this.passDist - i * this.trailStep;
        if (d >= 0) {
          this.trail.push(this.passCurve.getPointAt(THREE.MathUtils.clamp(d / this.passLength, 0, 1)));
        } else {
          this.trail.push(startPt.clone().addScaledVector(startTan, d));
        }
      }
      this.headPos.copy(this.trail[0]);
      this.headDir.copy(this.passCurve.getTangentAt(THREE.MathUtils.clamp(this.passDist / this.passLength, 0, 1))).normalize();
    }
  }

  update(dt) {
    if (this.surgeTimer > 0) this.surgeTimer = Math.max(0, this.surgeTimer - dt);
    const spd = this.baseSpeed * (this.surgeTimer > 0 ? 1.45 : 1.0) * this.speedMul;
    this._prevHeadPos.copy(this.headPos);

    if (this.phase === 'UNDERGROUND_TRANSIT') {
      // Continuously glide underground straight into the new pass start — NEVER stalls!
      const startPt = this.passCurve.getPointAt(0);
      const delta = new THREE.Vector3().subVectors(startPt, this.headPos);
      const d = delta.length();
      const step = spd * 1.35 * dt;
      if (d <= step + 2.5) {
        this.headPos.copy(startPt);
        this.headDir.copy(this.passCurve.getTangentAt(0)).normalize();
        pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
        this.phase = this.mode === 'COBRA_STALK_REAR' ? 'COBRA_REAR_TWIST' : 'ACTIVE_PASS';
        this.passDist = 0;
        this.cobraTime = 0;
      } else {
        this.headDir.lerp(delta.divideScalar(d), Math.min(1, dt * 5.0)).normalize();
        this.headPos.addScaledVector(this.headDir, step);
        pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
      }
      const prog = THREE.MathUtils.clamp(1.0 - d / 85.0, 0.15, 1.0);
      this.world.setBreachHint(1, true, this.entryPoint.x, this.entryPoint.z, prog, 1.9);
    } else if (this.phase === 'COBRA_REAR_TWIST') {
      // Giant 355m Titan rears up 46–60m high into the desert sky, coiling & twisting like a king cobra while stalking prey!
      this.cobraTime += dt * this.speedMul;
      const gB = sampleDesertHeight(this.cobraBase.x, this.cobraBase.z);
      const riseT = Math.min(1.0, this.cobraTime / 1.15);
      const curH = THREE.MathUtils.lerp(4.0, this.cobraHeight, 1.0 - Math.pow(1.0 - riseT, 3));
      const twistAng = this.cobraTime * 2.15;
      const twistRad = 8.5 + 3.8 * Math.sin(this.cobraTime * 1.6);
      const targetHead = new THREE.Vector3(
        this.cobraBase.x + Math.cos(twistAng) * twistRad,
        gB + curH + Math.sin(this.cobraTime * 2.6) * 3.0,
        this.cobraBase.z + Math.sin(twistAng) * twistRad
      );
      this.headPos.lerp(targetHead, Math.min(1, dt * 5.8));

      const cars = this.convoy.getActiveCars(false);
      const prey = cars.find((c) => c.isHero) || cars[0];
      if (prey) {
        const lookDir = new THREE.Vector3(prey.x - this.headPos.x, (prey.y + 1.5) - this.headPos.y, prey.z - this.headPos.z).normalize();
        this.headDir.lerp(lookDir, Math.min(1, dt * 4.5)).normalize();
      }
      pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
      this.world.setBreachHint(1, false, 0, 0, 0, 1.0);

      if (this.cobraTime >= this.cobraDuration) {
        // Strike down onto prey & plunge deep underground!
        const tx = prey ? prey.x : this.cobraBase.x + 32;
        const tz = prey ? prey.z : this.cobraBase.z + 32;
        const gT = sampleDesertHeight(tx, tz);
        const dx = tx - this.headPos.x;
        const dz = tz - this.headPos.z;
        const len = Math.max(16, Math.hypot(dx, dz));
        const ux = dx / len, uz = dz / len;
        this.passCurve = new THREE.CatmullRomCurve3([
          this.headPos.clone(),
          new THREE.Vector3(THREE.MathUtils.lerp(this.headPos.x, tx, 0.45), this.headPos.y * 0.65, THREE.MathUtils.lerp(this.headPos.z, tz, 0.45)),
          new THREE.Vector3(tx, gT + 1.5, tz),
          new THREE.Vector3(tx + ux * 18, gT - 20.0, tz + uz * 18),
          new THREE.Vector3(tx + ux * 42, gT - 26.0, tz + uz * 42),
        ], false, 'centripetal', 0.5);
        this.passLength = this.passCurve.getLength();
        this.passDist = 0;
        this.phase = 'ACTIVE_PASS';
      }
    } else if (this.phase === 'ACTIVE_PASS') {
      this.passDist += spd * dt;
      if (this.passDist >= this.passLength) {
        // Transition IMMEDIATELY into continuous underground exit glide (NEVER clamp headPos at u=1!)
        this.headPos.copy(this.passCurve.getPointAt(1));
        this.headDir.copy(this.passCurve.getTangentAt(1)).normalize();
        // Keep exit glide pointing smoothly underground (y <= -16)
        this.headDir.y = Math.min(-0.18, this.headDir.y);
        this.headDir.normalize();
        pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
        this.phase = 'UNDERGROUND_EXIT';
        this.exitGlideDist = 0;
      } else {
        const u = this.passDist / this.passLength;
        this.headPos.copy(this.passCurve.getPointAt(u));
        this.headDir.copy(this.passCurve.getTangentAt(u)).normalize();
        pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);

        const gHead = sampleDesertHeight(this.headPos.x, this.headPos.z);
        const isAbove = this.headPos.y > gHead - 1.0;
        if (!isAbove && u < 0.85) {
          let hintPt = null;
          let stepsAhead = 0;
          for (let k = 1; k <= 16; k++) {
            const uT = Math.min(1, u + k * 0.02);
            const pT = this.passCurve.getPointAt(uT);
            if (pT.y > sampleDesertHeight(pT.x, pT.z) - 0.5) {
              hintPt = pT;
              stepsAhead = k;
              break;
            }
          }
          if (hintPt) {
            this.world.setBreachHint(1, true, hintPt.x, hintPt.z, THREE.MathUtils.clamp(1 - stepsAhead / 16, 0.2, 1.0), 1.85);
          } else {
            this.world.setBreachHint(1, false, 0, 0, 0, 1.0);
          }
        } else {
          this.world.setBreachHint(1, false, 0, 0, 0, 1.0);
        }
      }
    } else {
      // UNDERGROUND_EXIT: Head keeps gliding smoothly underground while the colossal 355m body pulls cleanly into the sand!
      const step = spd * 1.15 * dt;
      this.headDir.y = THREE.MathUtils.lerp(this.headDir.y, -0.05, Math.min(1, dt * 2.0));
      this.headDir.normalize();
      this.headPos.addScaledVector(this.headDir, step);
      this.headPos.y = Math.min(this.headPos.y, -18.0);
      pushTrailPoint(this.trail, this.headPos, this.trailStep, this.maxTrailPts);
      this.exitGlideDist += step;
      this.world.setBreachHint(1, false, 0, 0, 0, 1.0);

      if (this.exitGlideDist >= this.rig.totalLength * 0.55) {
        if (this.grabbedCar) {
          this.convoy.swallowCarUnderground(this.grabbedCar);
          this.grabbedCar = null;
        }
        this._planNextPass(null, false);
      }
    }

    if (this.headPos.distanceTo(this._prevHeadPos) < 0.02) {
      this.zeroMoveFrames++;
    }

    const gHead = sampleDesertHeight(this.headPos.x, this.headPos.z);
    const isAbove = this.headPos.y > gHead - 1.2;

    if (isAbove && !this.wasAboveSand) {
      this.stats.archBreaches++;
      this.world.spawnSinkholeCrater(this.headPos.x, this.headPos.z, 1.85);
      this.world.emitSandEruption(this.headPos.x, gHead + 0.5, this.headPos.z, 2.5);
    } else if (!isAbove && this.wasAboveSand) {
      this.world.spawnSinkholeCrater(this.headPos.x, this.headPos.z, 1.85);
      this.world.emitSandEruption(this.headPos.x, gHead + 0.5, this.headPos.z, 2.3);
    }
    this.wasAboveSand = isAbove;

    const samples = sampleTrailSpine(this.trail, this.headPos, this.headDir, this.rig.segmentCount, this.rig.segmentSpacing);

    this.sandPlumeTimer -= dt;
    if (this.sandPlumeTimer <= 0) {
      this.sandPlumeTimer = 0.09;
      for (let i = 0; i < samples.length; i += 6) {
        const sp = samples[i].pos;
        const gy = sampleDesertHeight(sp.x, sp.z);
        if (Math.abs(sp.y - gy) < 4.0) {
          this.world.emitSandEruption(sp.x, gy + 0.3, sp.z, 0.6);
        }
      }
    }

    // Colossal Leviathan ALSO grabs cars caught right in front of its erupting/diving jaws!
    const activeCars = this.convoy.getActiveCars(false);
    if (!this.grabbedCar && Math.abs(this.headPos.y - gHead) < 6.5) {
      for (const car of activeCars) {
        if (Math.hypot(car.x - this.headPos.x, car.z - this.headPos.z) < 9.0) {
          this.grabbedCar = car;
          this.convoy.grabCar(car);
          this.world.emitCrushSparks(this.headPos.x, this.headPos.y, this.headPos.z, 28);
          break;
        }
      }
    }
    if (this.grabbedCar) {
      this.grabbedCar.x = this.headPos.x;
      this.grabbedCar.y = this.headPos.y;
      this.grabbedCar.z = this.headPos.z;
      if (this.headPos.y < gHead - 6.0) {
        this.convoy.swallowCarUnderground(this.grabbedCar);
        this.grabbedCar = null;
      }
    }

    const jawTarget = isAbove ? (this.surgeTimer > 0 ? 0.94 : 0.62) : 0.14;
    const glowTarget = isAbove ? (this.surgeTimer > 0 ? 3.5 : 2.2) : 1.0;
    this.rig.updatePose(dt, samples, jawTarget, glowTarget, isAbove);

    for (const car of activeCars) {
      for (let i = 2; i < samples.length - 2; i += 3) {
        const segP = samples[i].pos;
        const dx = segP.x - car.x;
        const dz = segP.z - car.z;
        const dSq = dx * dx + dz * dz;
        if (car.underArcCooldown <= 0 && segP.y > car.y + 9.0 && dSq < 72.0) {
          car.underArcCooldown = 3.2;
          this.stats.underArcPasses++;
          break;
        }
        if (this.mode === 'GROUND_HUMP_SNAKE' && segP.y > car.y - 1.5 && segP.y < car.y + 10.5 && dSq < 150.0 && Math.abs(car.x) > 8.5) {
          car.x -= Math.sign(car.x) * 10.5 * dt;
        }
      }
    }
  }
}

/**
 * 3. CANYON ENTRANCE GUARDIANS (185m Towering Gatekeeper + 200m 3.1-Turn Pillar-Wrapped Sentinel)
 * Smooth Damped Zero-Snap Look Tracking!
 */
export class CanyonGuardianAI {
  constructor(towerRig, wrappedRig, world, convoy) {
    this.towerRig = towerRig;
    this.wrappedRig = wrappedRig;
    this.world = world;
    this.convoy = convoy;

    this.time = 0;
    this.speedMul = 1.0;
    this.alertBlend = 0;
    this.lungeTimer = 0;
    this.highBeamMode = true;

    this.trackedCar = null;
    this.trackHoldTimer = 0;
    this.smoothTowerDir = new THREE.Vector3(-0.35, -0.42, 0.84).normalize();
    this.smoothWrappedDir = new THREE.Vector3(0.62, -0.58, 0.52).normalize();
    this.maxHeadTurnDegPerFrame = 0;

    this.stats = {
      gateStatus: 'SCANNING CANYON PASS',
      ambushesTriggered: 0,
      isBlocking: false,
    };

    this.world.spawnSinkholeCrater(CANYON_GATE.gatekeeperX, CANYON_GATE.gatekeeperZ, 1.65);
  }

  triggerGateAmbush() {
    this.lungeTimer = 4.6;
    this.stats.ambushesTriggered++;
  }

  _updateStickyTargetCar(dt) {
    this.trackHoldTimer = Math.max(0, this.trackHoldTimer - dt);
    const gateZ = CANYON_GATE.centerZ + 12;

    let closest = null;
    let bestD = Infinity;
    for (const c of this.convoy.cars) {
      if (c.state === 'SWALLOWED' || c.state === 'GRABBED') continue;
      const d = Math.hypot(c.x - CANYON_GATE.centerX, c.z - gateZ);
      if (d < bestD) { bestD = d; closest = c; }
    }

    let curValid = false;
    let curD = Infinity;
    if (this.trackedCar && this.trackedCar.state !== 'SWALLOWED' && this.trackedCar.state !== 'GRABBED') {
      curD = Math.hypot(this.trackedCar.x - CANYON_GATE.centerX, this.trackedCar.z - gateZ);
      if (curD < 64.0) curValid = true;
    }

    if (!curValid) {
      this.trackedCar = (closest && bestD < 60.0) ? closest : null;
      this.trackHoldTimer = 1.6;
    } else if (closest && closest !== this.trackedCar && this.trackHoldTimer <= 0 && bestD + 12.0 < curD) {
      this.trackedCar = closest;
      this.trackHoldTimer = 1.6;
    }

    const activeDist = this.trackedCar ? Math.hypot(this.trackedCar.x - CANYON_GATE.centerX, this.trackedCar.z - gateZ) : bestD;
    return { car: this.trackedCar, dist: activeDist };
  }

  _buildToweringGatekeeperSpine(targetLookPos, dt) {
    const bx = CANYON_GATE.gatekeeperX;
    const bz = CANYON_GATE.gatekeeperZ;
    const gY = sampleDesertHeight(bx, bz);

    const swayX = Math.sin(this.time * 1.15) * 4.2 * (1.0 - this.alertBlend * 0.6);
    const swayZ = Math.cos(this.time * 0.85) * 2.8;

    const headX = THREE.MathUtils.lerp(bx - 7.5 + swayX, 0.5, this.alertBlend);
    const headY = THREE.MathUtils.lerp(gY + 38.0 + Math.sin(this.time * 1.6) * 1.6, gY + 12.5, this.alertBlend);
    const headZ = THREE.MathUtils.lerp(bz + 8.5 + swayZ, bz + 16.0, this.alertBlend);

    // Extra-long subterranean coiled tail so the 185m body never bunches up!
    const ctrlPts = [
      new THREE.Vector3(headX, headY, headZ),
      new THREE.Vector3(
        THREE.MathUtils.lerp(bx - 1.5 + swayX * 0.6, bx - 4.5, this.alertBlend),
        gY + THREE.MathUtils.lerp(34.5, 25.0, this.alertBlend),
        bz + 2.5 + swayZ * 0.5
      ),
      new THREE.Vector3(bx + 3.2, gY + 21.0, bz - 2.0),
      new THREE.Vector3(bx + 1.5, gY + 6.0,  bz),
      new THREE.Vector3(bx,       gY - 18.0, bz - 4.0),
      new THREE.Vector3(bx + 12,  gY - 48.0, bz - 16.0),
      new THREE.Vector3(bx - 18,  gY - 82.0, bz - 32.0),
      new THREE.Vector3(bx - 36,  gY - 125.0, bz - 54.0),
      new THREE.Vector3(bx - 52,  gY - 170.0, bz - 76.0),
    ];

    const curve = new THREE.CatmullRomCurve3(ctrlPts);
    const len = curve.getLength();
    const samples = [];
    const count = this.towerRig.segmentCount + 1;

    for (let i = 0; i < count; i++) {
      const u = Math.min(0.999, (i * this.towerRig.segmentSpacing) / len);
      const pos = curve.getPointAt(u);
      const dir = curve.getTangentAt(u).negate().normalize();
      samples.push({ pos, dir });
    }

    const desiredDir = new THREE.Vector3();
    if (targetLookPos) {
      desiredDir.subVectors(targetLookPos, samples[0].pos).normalize();
      desiredDir.lerp(samples[0].dir, 0.22).normalize();
    } else {
      const scanAngle = Math.sin(this.time * 1.05) * 0.55;
      desiredDir.set(Math.sin(scanAngle) - 0.35, -0.42, Math.cos(scanAngle)).normalize();
    }
    const prevDir = this.smoothTowerDir.clone();
    rotateDirSmooth(this.smoothTowerDir, desiredDir, 1.55 * dt);
    const stepDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(prevDir.dot(this.smoothTowerDir), -1, 1)));
    this.maxHeadTurnDegPerFrame = Math.max(this.maxHeadTurnDegPerFrame, stepDeg);

    samples[0].dir.copy(this.smoothTowerDir);
    return samples;
  }

  _buildCanyonWrappedSentinelSpine(targetLookPos, dt) {
    const px = CANYON_GATE.westPillarX;
    const pz = CANYON_GATE.westPillarZ;
    const gY = sampleDesertHeight(px, pz);
    const wrapRadius = CANYON_GATE.westPillarRadius + 2.85;

    const breathe = Math.sin(this.time * 1.5) * 0.35;
    const craneOut = THREE.MathUtils.lerp(13.0, 19.0, this.alertBlend);
    const headDrop = THREE.MathUtils.lerp(36.5, 22.0, this.alertBlend);

    const ctrlPts = [
      new THREE.Vector3(
        px + craneOut + Math.sin(this.time * 1.3) * 2.2 * (1 - this.alertBlend * 0.5),
        gY + headDrop,
        pz + 12.5 + Math.cos(this.time * 1.1) * 1.8
      ),
      new THREE.Vector3(
        px + wrapRadius + 3.8,
        gY + THREE.MathUtils.lerp(38.0, 32.0, this.alertBlend),
        pz + 6.0
      ),
    ];

    // 3.15 full colossal spiral turns hugging the canyon rock pillar down into the desert floor!
    const spiralSteps = 28;
    const startAng = 0.25;
    const totalTurns = 3.15 * Math.PI * 2;
    for (let s = 0; s <= spiralSteps; s++) {
      const f = s / spiralSteps;
      const ang = startAng - f * totalTurns;
      const r = wrapRadius + (f * 2.4) + breathe * (1 - f);
      const y = gY + THREE.MathUtils.lerp(38.0, -42.0, f);
      ctrlPts.push(new THREE.Vector3(px + Math.cos(ang) * r, y, pz + Math.sin(ang) * r));
    }

    const curve = new THREE.CatmullRomCurve3(ctrlPts);
    const len = curve.getLength();
    const samples = [];
    const count = this.wrappedRig.segmentCount + 1;

    for (let i = 0; i < count; i++) {
      const u = Math.min(0.999, (i * this.wrappedRig.segmentSpacing) / len);
      const pos = curve.getPointAt(u);
      const dir = curve.getTangentAt(u).negate().normalize();
      samples.push({ pos, dir });
    }

    const desiredDir = new THREE.Vector3();
    if (targetLookPos) {
      desiredDir.subVectors(targetLookPos, samples[0].pos).normalize();
      desiredDir.lerp(samples[0].dir, 0.20).normalize();
    } else {
      const scan = Math.sin(this.time * 0.88 + 1.2) * 0.55;
      desiredDir.set(0.62 + scan * 0.35, -0.58, 0.52).normalize();
    }
    const prevDir = this.smoothWrappedDir.clone();
    rotateDirSmooth(this.smoothWrappedDir, desiredDir, 1.55 * dt);
    const stepDeg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(prevDir.dot(this.smoothWrappedDir), -1, 1)));
    this.maxHeadTurnDegPerFrame = Math.max(this.maxHeadTurnDegPerFrame, stepDeg);

    samples[0].dir.copy(this.smoothWrappedDir);
    return samples;
  }

  update(dt) {
    this.time += dt * this.speedMul;
    if (this.lungeTimer > 0) this.lungeTimer = Math.max(0, this.lungeTimer - dt);

    const { car: nearCar, dist: nearDist } = this._updateStickyTargetCar(dt);
    const carTriggered = nearCar && nearDist < 34.0;
    const shouldAlert = carTriggered || this.lungeTimer > 0;

    if (carTriggered && !this.stats.isBlocking) {
      this.stats.ambushesTriggered++;
    }
    this.stats.isBlocking = shouldAlert;
    this.alertBlend = THREE.MathUtils.lerp(this.alertBlend, shouldAlert ? 1.0 : 0.0, Math.min(1, dt * 3.2));

    this.stats.gateStatus = shouldAlert
      ? 'ENTRANCE BLOCKED — GUARDIANS STRIKING!'
      : 'GUARDIANS WAITING AT CANYON PASS';

    const lookTarget = nearCar && nearDist < 62
      ? new THREE.Vector3(nearCar.x, nearCar.y + 1.5, nearCar.z)
      : null;

    this.towerRig.setHeadlightAlert(shouldAlert, this.highBeamMode);
    this.wrappedRig.setHeadlightAlert(shouldAlert, this.highBeamMode);

    const towerSamples = this._buildToweringGatekeeperSpine(lookTarget, dt);
    const wrappedSamples = this._buildCanyonWrappedSentinelSpine(lookTarget, dt);

    const jawOpen = THREE.MathUtils.lerp(0.28 + Math.sin(this.time * 2.1) * 0.12, 0.98, this.alertBlend);
    const glow = THREE.MathUtils.lerp(1.5, 3.6, this.alertBlend);

    this.towerRig.updatePose(dt, towerSamples, jawOpen, glow, true);
    this.wrappedRig.updatePose(dt, wrappedSamples, jawOpen * 0.92, glow, true);
  }
}
