// SpawnDirector.js — efficient eruption triggering + difficulty ramp + slow-player pressure.
// No per-frame world scans: eruptions are scheduled by (a) chunk-boundary crossings as the
// car advances and (b) a slow-speed pressure timer. This is the "trigger, but efficient"
// the design asked for; the C++ mirror is a trigger volume + timer, same two signals.

export class SpawnDirector {
  constructor(field, corridorHalfWidth = 16) {
    this.field = field;
    this.half = corridorHalfWidth;
    this.chunkLen = 22;                 // [m] one trigger chunk
    this.nextChunkZ = -30;              // car drives toward -Z
    this.gapCenter = 0;                 // [m] lateral centre of the drive-through gap
    this.slowTime = 0;                  // [s] accumulated time crawling
    this.pressureTimer = 0;
    this.pressureActive = false;
    this.rngState = 987654321;
  }

  rng() { // deterministic-ish director stream (mulberry32)
    this.rngState |= 0; this.rngState = (this.rngState + 0x6D2B79F5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  difficulty(distance) {
    const t = Math.min(1, distance / 850);          // full pressure by ~850 m
    return {
      gapWidth: 6.6 - 3.4 * t,                      // weave gap shrinks 6.6 -> 3.2 m
      perChunk: Math.round(2 + 3 * t),              // eruptions per chunk 2 -> 5
      tangleChance: 0.08 + 0.10 * t,
    };
  }

  // Called every frame; only does work on chunk crossings or pressure ticks.
  update(dt, car) {
    const distance = Math.max(0, -car.z);
    // (a) Chunk trigger: schedule the maze ahead of the car.
    while (car.z < this.nextChunkZ + this.chunkLen * 2) {
      this.scheduleChunk(this.nextChunkZ, distance);
      this.nextChunkZ -= this.chunkLen;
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

  scheduleChunk(chunkTopZ, distance) {
    const d = this.difficulty(distance);
    // The gap wanders so the player must weave; it never hugs the walls.
    this.gapCenter += (this.rng() - 0.5) * 9.0;
    const maxGap = this.half - d.gapWidth * 0.5 - 1.2;
    this.gapCenter = Math.max(-maxGap, Math.min(maxGap, this.gapCenter));

    for (let i = 0; i < d.perChunk; i++) {
      const z = chunkTopZ - this.rng() * this.chunkLen;
      // Place across the corridor but keep the gap clear (roots may lean in slightly at edges).
      let x = (this.rng() * 2 - 1) * (this.half - 0.8);
      if (Math.abs(x - this.gapCenter) < d.gapWidth * 0.5 + 0.7) {
        x = this.gapCenter + Math.sign(x - this.gapCenter || 1) * (d.gapWidth * 0.5 + 0.9 + this.rng() * 2.0);
        x = Math.max(-this.half + 0.6, Math.min(this.half - 0.6, x));
      }
      const roll = this.rng();
      const yaw = this.rng() * Math.PI * 2;
      if (roll < d.tangleChance) this.field.spawnTangle(x, z);
      else if (roll < 0.42) this.field.spawn('crawler', x, z, yaw);
      else if (roll < 0.74) this.field.spawn('arc', x, z, yaw);
      else this.field.spawn('spear', x, z, yaw);
    }
  }

  spawnPressureRing(car) {
    // Roots erupt in a loose ring and lean inward: dawdling becomes a cage.
    const n = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rng() * 0.8;
      const r = 6.0 + this.rng() * 3.5;
      const x = car.x + Math.cos(a) * r;
      const z = car.z + Math.sin(a) * r;
      const kind = this.rng() < 0.55 ? 'crawler' : 'arc';
      // yaw so the root's local +Z travel direction points back at the car
      this.field.spawn(kind, x, z, Math.atan2(-Math.cos(a), -Math.sin(a)) + (this.rng() - 0.5) * 0.8);
    }
  }
}
