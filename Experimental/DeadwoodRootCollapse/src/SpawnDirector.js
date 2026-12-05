// SpawnDirector.js — PATH-TARGETED eruption triggering.
//
// Roots no longer erupt at random corridor positions. The director continuously
// predicts where the player is actually driving (bicycle-model extrapolation of
// position/heading/steering, uncertainty growing with lookahead) and erupts roots
// ON that predicted path: surface roots crossing it, arches gating over it, riser
// pillars planted in it — alternating sides so the player must weave, but always
// with a survivable line (arch crowns clear the car, thin strands snap, pillars
// are single). A recent-path trail is kept for pressure spawns, and crawling still
// lets the deadwood close in around the car.
//
// Efficiency: prediction is ~18 points integrated per spawn event (not per frame),
// spawning is timer-gated, and there are no world scans. C++ mirror: same predictor
// fed by the vehicle rig's reading, same spawn patterns.

export class SpawnDirector {
  constructor(field, corridorHalfWidth = 16) {
    this.field = field;
    this.half = corridorHalfWidth;
    this.spawnTimer = 0.8;              // first root comes quickly
    this.weaveSide = 1;                 // alternates: force line changes
    this.slowTime = 0;
    this.pressureTimer = 0;
    this.pressureActive = false;
    this.trail = [];                    // recent driven path {x,z}
    this.lastTrailX = 0; this.lastTrailZ = 6;
    this.lastPrediction = [];           // exposed for the debug overlay
    this.rngState = 987654321;
  }

  rng() { // mulberry32
    this.rngState |= 0; this.rngState = (this.rngState + 0x6D2B79F5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  reset(car) {
    this.trail.length = 0;
    this.lastTrailX = car.x; this.lastTrailZ = car.z;
    this.spawnTimer = 0.6;
    this.slowTime = 0; this.pressureActive = false;
  }

  difficulty(distance) {
    const t = Math.min(1, distance / 850);
    return {
      interval: 1.30 - 0.72 * t,        // spawn cadence 1.30 s -> 0.58 s
      cap: 70 + Math.round(50 * t),     // live-root budget
    };
  }

  // Bicycle-extrapolated future path. Steering influence decays with distance
  // (drivers correct), speed is floored so stopped cars still get a path ahead.
  predictPath(car, horizon = 76) {
    const pts = [{ x: car.x, z: car.z, d: 0 }];
    const v = Math.max(Math.abs(car.speed), 7);
    let x = car.x, z = car.z, h = car.heading;
    const ds = 4;
    for (let d = ds; d <= horizon; d += ds) {
      const decay = Math.exp(-d / 30);
      const yawRate = (v / 2.55) * Math.tan((car.steerVis || 0) * decay);
      h -= yawRate * (ds / v);
      x += Math.sin(h) * ds;
      z += Math.cos(h) * ds;
      x = Math.max(-this.half, Math.min(this.half, x));
      pts.push({ x, z, d });
    }
    return pts;
  }

  pathPointAt(pred, dist) {
    for (let i = 1; i < pred.length; i++) {
      if (pred[i].d >= dist) {
        const a = pred[i - 1], b = pred[i];
        const t = (dist - a.d) / Math.max(1e-5, b.d - a.d);
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
                 tx: b.x - a.x, tz: b.z - a.z };
      }
    }
    const last = pred[pred.length - 1];
    return { x: last.x, z: last.z, tx: 0, tz: -1 };
  }

  update(dt, car) {
    const distance = Math.max(0, -car.z);
    // Record the driven trail (used by pressure spawns + debugging).
    if (Math.hypot(car.x - this.lastTrailX, car.z - this.lastTrailZ) > 2) {
      this.trail.push({ x: car.x, z: car.z });
      if (this.trail.length > 240) this.trail.shift();
      this.lastTrailX = car.x; this.lastTrailZ = car.z;
    }

    const diff = this.difficulty(distance);
    // (a) Path-targeted spawns on a timer.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = diff.interval * (0.75 + this.rng() * 0.5);
      if (this.field.count < diff.cap && distance > 4) this.spawnOnPath(car);
    }

    // (b) Pressure: crawling lets the deadwood close in around you.
    if (Math.abs(car.speed) < 3.0 && distance > 25) {
      this.slowTime += dt;
      if (this.slowTime > 2.2) {
        this.pressureActive = true;
        this.pressureTimer -= dt;
        if (this.pressureTimer <= 0) {
          this.pressureTimer = 2.1;
          this.spawnPressureRing(car);
        }
      }
    } else {
      this.slowTime = Math.max(0, this.slowTime - dt * 1.6);
      if (this.slowTime <= 0) this.pressureActive = false;
    }
  }

  // Erupt one root system targeted at the predicted path.
  spawnOnPath(car) {
    const speed = Math.abs(car.speed);
    // Lookahead: far enough that warning (0.7 s) + growth (~1.3 s) completes just
    // before arrival at speed — roots burst out of the ground as you reach them.
    const look = Math.max(26, Math.min(64, speed * 3.1)) + (this.rng() - 0.5) * 10;
    const pred = this.predictPath(car);
    this.lastPrediction = pred;
    const p = this.pathPointAt(pred, look);
    // path tangent -> perpendicular (the direction crossing roots travel)
    let tx = p.tx, tz = p.tz;
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const px = -tz, pz = tx;                       // unit perpendicular
    const yawAcross = Math.atan2(px, pz);          // local +Z maps to (sin yaw, cos yaw)
    // Alternate the blocked side so the player has to change line, not hold one.
    if (this.rng() < 0.72) this.weaveSide *= -1;
    const side = this.weaveSide;

    const roll = this.rng();
    if (roll < 0.40) {
      // CROSS: surface root erupted to one side, snaking across the player's line.
      const back = 3.0 + this.rng() * 2.2;
      const x = p.x - px * back * side, z = p.z - pz * back * side;
      this.field.spawn('surface', this.clampX(x), z, yawAcross + (side < 0 ? Math.PI : 0) + (this.rng() - 0.5) * 0.5);
    } else if (roll < 0.66) {
      // GATE: arch planted so its crown (drive-under) is over the path; pillars flank it.
      const back = 3.2 + this.rng() * 1.4;
      const x = p.x - px * back * side, z = p.z - pz * back * side;
      this.field.spawn('arch', this.clampX(x), z, yawAcross + (side < 0 ? Math.PI : 0) + (this.rng() - 0.5) * 0.35);
    } else {
      // PILLAR: riser in/near the line — dead-on sometimes, offset to force a swerve.
      const off = this.rng() < 0.38 ? (this.rng() - 0.5) * 1.2
                                   : side * (1.6 + this.rng() * 2.4);
      const x = p.x + px * off, z = p.z + pz * off;
      this.field.spawn('riser', this.clampX(x), z, this.rng() * Math.PI * 2);
      // occasionally a second thinner riser just past it: a slalom pair
      if (this.rng() < 0.35) {
        const x2 = p.x - px * off * 0.8 + tx * 5, z2 = p.z - pz * off * 0.8 + tz * 5;
        this.field.spawn('riser', this.clampX(x2), z2, this.rng() * Math.PI * 2);
      }
    }
  }

  clampX(x) { return Math.max(-this.half + 0.5, Math.min(this.half - 0.5, x)); }

  spawnPressureRing(car) {
    // Roots erupt around a dawdling car and lean/grow inward: a closing cage.
    const n = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng() * 0.8;
      const r = 6.0 + this.rng() * 3.5;
      const x = car.x + Math.cos(a) * r;
      const z = car.z + Math.sin(a) * r;
      const kind = this.rng() < 0.55 ? 'surface' : 'riser';
      // local +Z (growth travel) points back at the car
      const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      this.field.spawn(kind, this.clampX(x), z, yaw + (this.rng() - 0.5) * 0.7);
    }
  }
}
