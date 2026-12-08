// ─────────────────────────────────────────────────────────────
//  Fish behaviour & swim kinematics.
//  Each entity carries a heading, a preferred depth band, a
//  wander oscillator and a tail-beat driver. The renderer only
//  consumes the resulting deformation values, so the motion and
//  the drawing stay decoupled.
// ─────────────────────────────────────────────────────────────
import { clamp, lerp, TAU, noise1, mixAngle } from '../lib/math.js';
import { makeDef } from '../renderer/morph.js';

let uid = 1;

export class FishEntity {
  constructor(model, tank, opts = {}) {
    this.id = uid++;
    this.model = model;
    this.species = model.species;
    const swim = this.species.swim || {};
    this.swimSpec = swim;

    this.size = opts.size ?? swim.size ?? 0.3;
    this.len = tank.lenFor(this.size);
    this.x = opts.x ?? Math.random() * tank.w;
    this.y = opts.y ?? tank.h * 0.5;
    this.heading = opts.heading ?? (Math.random() < 0.5 ? 0 : Math.PI);
    this.speed = opts.speed ?? tank.pxSpeed(swim.speed ?? 0.3);
    this.cruise = this.speed;
    this.vel = { x: Math.cos(this.heading) * this.speed, y: 0 };

    this.depthMin = (swim.depthMin ?? 0.25) * tank.h;
    this.depthMax = (swim.depthMax ?? 0.8) * tank.h;

    this.def = makeDef();
    this.def.amp = 0.02;
    this.def.phase = Math.random() * TAU;
    this.t = Math.random() * 10;

    this.stroke = Math.random(); // pectoral stroke phase
    this.blink = 0;
    this.blinkTimer = 2 + Math.random() * 6;
    this.mouth = 0;
    this.mouthTimer = 1 + Math.random() * 5;
    this.idle = 0;
    this.turn = 0; // smoothed angular velocity
    this.fear = 0;
    this.target = null;
    this.wanderSeed = Math.random() * 1000;
    this.removed = false;
    this.opacity = 1;
    this.born = 0;
    this.school = opts.schoolId ?? null;
  }

  update(dt, tank, others) {
    const S = this.swimSpec;
    this.t += dt;
    this.knock = 0;

    // ── wander target: a slow drift driven by smooth noise
    const w = S.wander ?? 0.5;
    const nx = noise1(this.wanderSeed + this.t * 0.22);
    const ny = noise1(this.wanderSeed + 91.3 + this.t * 0.31);
    let desiredHeading = Math.atan2(ny * 0.55 * w, 1) * 0.9;
    if (Math.cos(this.heading) < 0) desiredHeading = Math.PI - desiredHeading;

    // ── preferred depth band
    const band = (this.depthMin + this.depthMax) / 2;
    const halfBand = (this.depthMax - this.depthMin) / 2;
    const depthErr = (this.y - band) / Math.max(60, halfBand);
    if (this.y < this.depthMin) desiredHeading += clamp((this.depthMin - this.y) / 90) * 0.9;
    if (this.y > this.depthMax) desiredHeading -= clamp((this.y - this.depthMax) / 90) * 0.9;
    desiredHeading *= 1;

    // ── wandering in depth (fish bob through the water column)
    let yDrive = Math.sin(this.t * 0.37 + this.wanderSeed) * 0.5 + ny * 0.5;

    // ── schooling: keep station with the group and match heading
    let schoolPull = 0;
    if (this.school != null && others) {
      let cx = 0, cy = 0, n = 0, hx = 0, hy = 0;
      for (const o of others) {
        if (o === this || o.school !== this.school || o.removed) continue;
        cx += o.x; cy += o.y; hx += Math.cos(o.heading); hy += Math.sin(o.heading); n++;
      }
      if (n) {
        cx /= n; cy /= n;
        const pull = (this.swimSpec.school ?? 0.5) * 0.9;
        const dx = cx - this.x, dy = cy - this.y;
        desiredHeading = mixAngle(desiredHeading, Math.atan2(dy, Math.abs(dx) + 1), pull);
        yDrive += clamp(dy / 120, -1, 1) * 0.8;
        schoolPull = pull;
      }
    }

    // ── separation
    if (others) {
      for (const o of others) {
        if (o === this || o.removed) continue;
        const dx = this.x - o.x;
        const dy = this.y - o.y;
        const minD = (this.len + o.len) * 0.78;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 1) {
          const d = Math.sqrt(d2);
          const push = (1 - d / minD) * 1.9;
          // steer apart and nudge the body out of the neighbour's box
          desiredHeading += Math.sin(Math.atan2(dy, dx)) * push;
          this.y += (dy / d) * push * 46 * dt;
          this.x += (dx / d) * push * 46 * dt;
        }
      }
    }

    // ── flee from pokes
    if (this.fear > 0) {
      this.fear = Math.max(0, this.fear - dt * 0.6);
      desiredHeading += this.fearHeading ?? 0;
    }

    // ── turn toward the desired heading with inertia
    const diff = Math.atan2(Math.sin(desiredHeading - this.heading), Math.cos(desiredHeading - this.heading));
    const turnRate = clamp(1.9 - this.size * 0.25, 0.7, 2.4) * (this.swimSpec.turnRate ?? 1);
    const ang = clamp(diff, -turnRate * dt * 2.4, turnRate * dt * 2.4);
    const prevHeading = this.heading;
    this.heading += ang;
    this.turn = lerp(this.turn, ang / Math.max(dt, 1e-4), 0.18);

    // ── speed: cruise, plus a burst when turning hard
    const turnMag = Math.abs(this.turn);
    const targetSpeed =
      this.cruise * (0.72 + 0.5 * Math.abs(Math.cos(this.heading)) * 0) +
      this.cruise * 0.25 * clamp(turnMag * 0.4) +
      this.fear * this.cruise * 1.9;
    this.speed = lerp(this.speed, targetSpeed, clamp(dt * 2.5));
    this.fear = Math.max(0, this.fear - dt * 0.5);

    // ── position
    this.x += Math.cos(this.heading) * this.speed * dt;
    this.y += Math.sin(this.heading) * this.speed * dt * 0.45 + yDrive * 7 * dt;

    // ── walls: gentle turn-away, never a hard bounce
    const m = tank.margin(this.len);
    const edgeGain = 1.35;
    if (this.x < m) {
      const k = clamp((m - this.x) / (m * 0.9));
      this.heading = mixAngle(this.heading, 0, k * edgeGain * dt * 3);
      this.x = Math.max(m * 0.2, this.x);
    }
    if (this.x > tank.w - m) {
      const k = clamp((this.x - (tank.w - m)) / (m * 0.9));
      this.heading = mixAngle(this.heading, Math.PI, k * edgeGain * dt * 3);
      this.x = Math.min(tank.w - m * 0.2, this.x);
    }
    const ty = tank.h * 0.06;
    const by = tank.h * 0.94;
    if (this.y < ty) {
      const k = clamp((ty - this.y) / (ty + 20));
      this.heading = mixAngle(this.heading, Math.abs(Math.cos(this.heading)) < 0.001 ? 0 : Math.sign(Math.cos(this.heading)) * 0, k * dt * 4) + k * dt * 1.2;
      this.y = Math.max(ty * 0.5, this.y);
    }
    if (this.y > by) {
      const k = clamp((this.y - by) / 60 + 0.2);
      this.heading -= k * dt * 1.2;
      this.y = Math.min(by, this.y);
    }

    // ── body deformation driver
    const cadence = S.cadence ?? 1;
    const accel = Math.abs(this.speed - this.cruise) / Math.max(1, this.cruise);
    const ampBase = S.amp ?? 0.03;
    const ampTarget = ampBase * (0.85 + 0.5 * clamp(accel) + 0.35 * clamp(turnMag * 0.5)) * (this.swimSpec.style === 'ostraciiform' ? 0.75 : 1);
    this.def.amp = lerp(this.def.amp, ampTarget, clamp(dt * 3));
    this.def.phase += dt * cadence * TAU * (0.55 + 0.9 * clamp(this.speed / Math.max(1, this.cruise)));
    this.def.k = this.swimSpec.style === 'thunniform' ? 1.5 : 2.1;
    const bend = clamp(ang / Math.max(dt, 1e-4) * 0.045, -0.11, 0.11);
    this.def.C = lerp(this.def.C, bend, clamp(dt * 6));
    this.def.twist = clamp(Math.sin(this.heading) * 0.2, -0.2, 0.2);

    // ── pectoral stroking (hovering species flap fast; cruisers steer)
    const hover = this.swimSpec.hover ?? 0.2;
    this.stroke += dt * (0.55 + hover * 1.9) * (0.6 + 0.8 * clamp(this.speed / Math.max(1, this.cruise)));

    // ── blinking & mouthing
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.5 + Math.random() * 7;
      this.blink = 1;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 5.5);

    this.mouthTimer -= dt;
    if (this.mouthTimer <= 0) {
      this.mouthTimer = 1.5 + Math.random() * 7;
      this.mouth = 1;
    }
    if (this.mouth > 0) this.mouth = Math.max(0, this.mouth - dt * 3.2);

    this.born += dt;
    if (this.fadeOut) {
      this.opacity = Math.max(0, this.opacity - dt * 1.6);
      if (this.opacity <= 0.01) this.removed = true;
    }
  }

  // Visual transform for the renderer.
  pose() {
    const c = Math.cos(this.heading);
    const facingLeft = c < 0;
    const pitch = Math.atan2(Math.sin(this.heading), Math.abs(c) + 0.15) * 0.55;
    // A fish turning toward or away from the camera foreshortens; capping
    // it keeps the silhouette readable instead of collapsing to a line.
    const yaw = clamp(1 - Math.abs(c), 0, 1);
    const scaleX = lerp(1, 0.42, yaw);
    return { facingLeft, pitch, yaw, scaleX };
  }
}
