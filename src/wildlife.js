// wildlife.js — Living systems of the swamp, each with genuine behaviour:
//  - Wisps: wandering glowing orbs (the level objective); curious at night.
//  - Frogs: croak, watch, and hop away from the player with a splash.
//  - Fish: leap from the water; flee splashes.
//  - Dragonflies: dart, hover, and perch on reeds.
//  - Heron: circles overhead, lands in the shallows, strikes at fish.
//  - Alligator: lurks in the deep hole, watches, approaches swimmers,
//    and lunges — a real hazard with counterplay (stay on the banks).
//  - Fireflies and drifting motes for night atmosphere.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RNG, clamp, lerp, angleLerp } from './rng.js';
import { WATER_LEVEL } from './terrain.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function panFor(ctx, pos) {
  if (!ctx.playerYaw) return 0;
  const dx = pos.x - ctx.playerPos.x, dz = pos.z - ctx.playerPos.z;
  const ang = Math.atan2(dx, dz) - ctx.playerYaw;
  return clamp(Math.sin(ang), -1, 1);
}

// ---------------------------------------------------------------- bursts
class Bursts {
  constructor(scene, glowTex) {
    this.pool = [];
    for (let i = 0; i < 10; i++) {
      const n = 48;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const mat = new THREE.PointsMaterial({
        size: 0.14, map: glowTex, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, color: 0xbfe8d0,
      });
      const pts = new THREE.Points(geo, mat);
      pts.visible = false;
      pts.frustumCulled = false;
      scene.add(pts);
      this.pool.push({ pts, vel: new Float32Array(n * 3), life: 0, maxLife: 1, gravity: -2, n });
    }
  }
  spawn(pos, color, count = 30, speed = 3, gravity = -2.5, life = 0.9) {
    const b = this.pool.find(p => p.life <= 0) || this.pool[0];
    const attr = b.pts.geometry.attributes.position;
    for (let i = 0; i < b.n; i++) {
      attr.setXYZ(i, pos.x, pos.y, pos.z);
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      b.vel[i * 3] = Math.cos(a) * Math.cos(e) * s;
      b.vel[i * 3 + 1] = Math.abs(Math.sin(e)) * s + speed * 0.4;
      b.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s;
    }
    attr.needsUpdate = true;
    b.pts.material.color.set(color);
    b.pts.material.opacity = 1;
    b.pts.visible = true;
    b.life = life; b.maxLife = life; b.gravity = gravity;
    b.pts.geometry.setDrawRange(0, Math.min(count, b.n));
  }
  update(dt) {
    for (const b of this.pool) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const attr = b.pts.geometry.attributes.position;
      const count = b.pts.geometry.drawRange.count;
      for (let i = 0; i < count; i++) {
        b.vel[i * 3 + 1] += b.gravity * dt;
        attr.setXYZ(i,
          attr.getX(i) + b.vel[i * 3] * dt,
          attr.getY(i) + b.vel[i * 3 + 1] * dt,
          attr.getZ(i) + b.vel[i * 3 + 2] * dt);
      }
      attr.needsUpdate = true;
      b.pts.material.opacity = clamp(b.life / b.maxLife, 0, 1);
      if (b.life <= 0) b.pts.visible = false;
    }
  }
}

// ---------------------------------------------------------------- wisps
class Wisp {
  constructor(pos, rng, glowTex) {
    this.rng = rng;
    this.group = new THREE.Group();
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xbfe8d0, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.sprite.scale.setScalar(1.1);
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xeafff2 }));
    this.group.add(this.sprite, this.core);
    this.group.position.copy(pos);
    this.pos = pos.clone();
    this.target = pos.clone();
    this.vel = V3(0, 0, 0);
    this.timer = rng.range(2, 6);
    this.phase = rng.next() * 10;
    this.collected = false;
  }
  update(dt, ctx) {
    if (this.collected) return;
    const { terrain, atmosphere } = ctx;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.rng.range(3, 7);
      const a = this.rng.next() * Math.PI * 2;
      const r = this.rng.range(4, 20);
      const x = clamp(this.pos.x + Math.cos(a) * r, -115, 115);
      const z = clamp(this.pos.z + Math.sin(a) * r, -115, 115);
      const floor = Math.max(terrain.getHeight(x, z), WATER_LEVEL);
      this.target.set(x, floor + this.rng.range(0.7, 2.3), z);
    }
    const toTarget = this.target.clone().sub(this.pos);
    const dist = toTarget.length();
    // At night wisps drift curiously toward the player.
    const playerDist = this.pos.distanceTo(ctx.playerPos);
    if (atmosphere.nightFactor > 0.35 && playerDist < 11) {
      const toward = V3(ctx.playerPos.x, this.pos.y + 0.4, ctx.playerPos.z).sub(this.pos);
      toTarget.add(toward.multiplyScalar(0.6));
    }
    const speed = 1.15 + atmosphere.nightFactor * 0.5;
    if (dist > 0.4) {
      const desired = toTarget.normalize().multiplyScalar(speed);
      this.vel.lerp(desired, 1 - Math.exp(-dt * 1.6));
    } else {
      this.vel.multiplyScalar(1 - dt * 2);
    }
    this.pos.addScaledVector(this.vel, dt);
    this.pos.y += Math.sin(ctx.t * 2.2 + this.phase) * dt * 0.45;
    const minY = Math.max(terrain.getHeight(this.pos.x, this.pos.z), WATER_LEVEL) + 0.45;
    if (this.pos.y < minY) this.pos.y = minY;
    this.group.position.copy(this.pos);
    const pulse = 0.85 + 0.15 * Math.sin(ctx.t * 3 + this.phase * 2);
    const glow = (0.32 + atmosphere.nightFactor * 0.62) * (1 - atmosphere.cur.rainI * 0.45) * pulse;
    this.sprite.material.opacity = glow;
    this.sprite.scale.setScalar(0.9 * pulse + atmosphere.nightFactor * 0.4);
    this.core.material.color.setHex(atmosphere.nightFactor > 0.4 ? 0xeafff2 : 0xcfe8d8);
  }
}

// ---------------------------------------------------------------- frogs
function frogGeometry() {
  const parts = [];
  const body = new THREE.SphereGeometry(0.16, 10, 8);
  body.scale(1, 0.62, 1.25); body.translate(0, 0.1, 0);
  parts.push(paint(body, 0x4d7d38));
  const head = new THREE.SphereGeometry(0.11, 10, 8);
  head.scale(1, 0.8, 1); head.translate(0, 0.16, 0.14);
  parts.push(paint(head, 0x558a3e));
  for (const sx of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.035, 8, 6);
    eye.translate(sx * 0.06, 0.25, 0.16);
    parts.push(paint(eye, 0x1a1408));
    const thigh = new THREE.SphereGeometry(0.09, 8, 6);
    thigh.scale(0.55, 0.4, 1.15); thigh.translate(sx * 0.13, 0.06, -0.08);
    parts.push(paint(thigh, 0x457030));
    const leg = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 5);
    leg.translate(sx * 0.07, 0.05, 0.12);
    parts.push(paint(leg, 0x4d7d38));
  }
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false);
}

class Frog {
  constructor(pos, rng, geo, mat) {
    this.rng = rng;
    this.group = new THREE.Group();
    this.body = new THREE.Mesh(geo, mat);
    this.throat = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8e8b0, roughness: 0.6 }));
    this.throat.position.set(0, 0.07, 0.17);
    this.group.add(this.body, this.throat);
    this.group.position.copy(pos);
    this.pos = pos.clone();
    this.yaw = rng.next() * Math.PI * 2;
    this.state = 'idle';
    this.croakTimer = rng.range(1, 8);
    this.croakT = -1;
    this.cooldown = 0;
    this.hopT = 0;
    this.hopFrom = V3(0, 0, 0);
    this.hopTo = V3(0, 0, 0);
  }
  _hopTo(ctx, to) {
    this.hopFrom.copy(this.pos);
    this.hopTo.copy(to);
    this.state = 'hop';
    this.hopT = 0;
    this.cooldown = 7;
  }
  update(dt, ctx) {
    const dist = this.pos.distanceTo(ctx.playerPos);
    this.cooldown -= dt;
    if (this.state === 'hop') {
      this.hopT += dt / 0.5;
      const t = clamp(this.hopT, 0, 1);
      this.pos.lerpVectors(this.hopFrom, this.hopTo, t);
      this.pos.y += Math.sin(t * Math.PI) * 1.05;
      if (this.hopT >= 1) {
        this.state = 'idle';
        this.pos.y = this.hopTo.y;
        if (this.hopTo.y <= WATER_LEVEL + 0.06) {
          ctx.water.addRipple(this.pos.x, this.pos.z, 0.5);
          if (ctx.audio && dist < 26) ctx.audio.plop(dist, panFor(ctx, this.pos));
        }
      }
    } else {
      // Face the player when alert.
      if (dist < 6) {
        const want = Math.atan2(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z);
        this.yaw = angleLerp(this.yaw, want, 1 - Math.exp(-dt * 6));
      }
      // Croak.
      this.croakTimer -= dt;
      if (this.croakTimer <= 0) {
        this.croakTimer = this.rng.range(2.5, 9);
        this.croakT = 0;
        if (ctx.audio && dist < 32) ctx.audio.croak(dist, panFor(ctx, this.pos));
      }
      if (this.croakT >= 0) {
        this.croakT += dt / 0.45;
        const s = 1 + Math.sin(clamp(this.croakT, 0, 1) * Math.PI) * 0.9;
        this.throat.scale.set(s, s, s);
        if (this.croakT >= 1) { this.croakT = -1; this.throat.scale.setScalar(1); }
      }
      // Flee the player.
      if (dist < 3.4 && this.cooldown <= 0) {
        const pads = ctx.lilyPads;
        let dest = null;
        if (pads.length) {
          const sorted = [...pads].sort((a, b) => a.distanceTo(this.pos) - b.distanceTo(this.pos));
          dest = sorted.find(p => p.distanceTo(ctx.playerPos) > 4.5 && p.distanceTo(this.pos) > 1.5) || sorted[0];
        }
        if (!dest) {
          const a = this.rng.next() * Math.PI * 2;
          dest = V3(this.pos.x + Math.cos(a) * 5, WATER_LEVEL + 0.05, this.pos.z + Math.sin(a) * 5);
        }
        this._hopTo(ctx, dest.clone());
      }
    }
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }
}

// ---------------------------------------------------------------- fish
class FishManager {
  constructor(scene, rng) {
    this.rng = rng;
    this.timer = rng.range(3, 8);
    this.rippleTimer = rng.range(1, 3);
    const body = new THREE.ConeGeometry(0.09, 0.55, 6);
    body.rotateX(Math.PI / 2);
    const tail = new THREE.PlaneGeometry(0.16, 0.2);
    tail.translate(0, 0, -0.32);
    const geo = mergeGeometries([body, tail], false);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: 0x9aa88e, metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide,
    }));
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.jump = null;
  }
  update(dt, ctx) {
    if (this.jump) {
      this.jump.t += dt / 0.7;
      const t = clamp(this.jump.t, 0, 1);
      const p = this.jump.from.clone().lerp(this.jump.to, t);
      p.y = WATER_LEVEL + Math.sin(t * Math.PI) * 0.85;
      this.mesh.position.copy(p);
      this.mesh.rotation.x = -Math.cos(t * Math.PI) * 0.9;
      this.mesh.rotation.y = Math.atan2(this.jump.to.x - this.jump.from.x, this.jump.to.z - this.jump.from.z);
      if (this.jump.t >= 1) {
        this.mesh.visible = false;
        ctx.water.addRipple(this.jump.to.x, this.jump.to.z, 0.7);
        if (ctx.audio) ctx.audio.splash(this.jump.to.distanceTo(ctx.playerPos), 0.7);
        this.jump = null;
      }
    } else {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = this.rng.range(4, 15);
        for (let tries = 0; tries < 12; tries++) {
          const a = this.rng.next() * Math.PI * 2;
          const r = this.rng.range(6, 28);
          const x = ctx.playerPos.x + Math.cos(a) * r;
          const z = ctx.playerPos.z + Math.sin(a) * r;
          if (ctx.terrain.depthAt(x, z) > 0.6) {
            const from = V3(x, WATER_LEVEL, z);
            const to = V3(x + this.rng.range(-2.5, 2.5), WATER_LEVEL, z + this.rng.range(-2.5, 2.5));
            this.jump = { from, to, t: 0 };
            this.mesh.visible = true;
            ctx.water.addRipple(x, z, 0.8);
            if (ctx.audio) ctx.audio.splash(from.distanceTo(ctx.playerPos), 1);
            break;
          }
        }
      }
    }
    // Underwater fish occasionally stir the surface.
    this.rippleTimer -= dt;
    if (this.rippleTimer <= 0) {
      this.rippleTimer = this.rng.range(2, 6);
      const a = this.rng.next() * Math.PI * 2;
      const r = this.rng.range(4, 20);
      const x = ctx.playerPos.x + Math.cos(a) * r;
      const z = ctx.playerPos.z + Math.sin(a) * r;
      if (ctx.terrain.depthAt(x, z) > 0.5) ctx.water.addRipple(x, z, 0.3);
    }
  }
}

// ---------------------------------------------------------------- dragonfly
class Dragonfly {
  constructor(pos, rng) {
    this.rng = rng;
    this.group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a5a8a, metalness: 0.6, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.55, 6), bodyMat);
    body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), bodyMat);
    head.position.z = 0.28;
    this.wings = [];
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    for (const [sx, sz] of [[-1, 0.06], [1, 0.06], [-1, -0.06], [1, -0.06]]) {
      const pivot = new THREE.Group();
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075), wingMat);
      wing.position.x = sx * 0.15;
      pivot.add(wing);
      pivot.position.set(0, 0.02, sz);
      this.group.add(pivot);
      this.wings.push({ pivot, sx });
    }
    this.group.add(body, head);
    this.group.position.copy(pos);
    this.pos = pos.clone();
    this.vel = V3(0, 0, 0);
    this.target = pos.clone();
    this.timer = rng.range(1, 3);
    this.state = 'fly';
    this.perchT = 0;
  }
  update(dt, ctx) {
    const dist = this.pos.distanceTo(ctx.playerPos);
    if (this.state === 'perch') {
      this.perchT -= dt;
      for (const w of this.wings) w.pivot.rotation.z = w.sx * 0.9;
      if (this.perchT <= 0 || dist < 2.2) this.state = 'fly';
    } else {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = this.rng.range(1.5, 4);
        const a = this.rng.next() * Math.PI * 2;
        const r = this.rng.range(3, 22);
        const x = clamp(ctx.playerPos.x + Math.cos(a) * r, -115, 115);
        const z = clamp(ctx.playerPos.z + Math.sin(a) * r, -115, 115);
        const h = ctx.terrain.getHeight(x, z);
        if (this.rng.chance(0.3) && h > -0.6) {
          this.target.set(x, h + 1.5, z);
          this.state = 'perch-approach';
        } else {
          this.target.set(x, Math.max(h, WATER_LEVEL) + this.rng.range(0.5, 2.2), z);
        }
      }
      const toT = this.target.clone().sub(this.pos);
      const d = toT.length();
      const speed = dist < 3 ? 6 : 3.2;
      if (d > 0.3) {
        const desired = toT.normalize().multiplyScalar(speed);
        this.vel.lerp(desired, 1 - Math.exp(-dt * 5));
      } else {
        this.vel.multiplyScalar(1 - dt * 3);
        if (this.state === 'perch-approach') { this.state = 'perch'; this.perchT = this.rng.range(3, 6); }
      }
      this.pos.addScaledVector(this.vel, dt);
      this.pos.y += Math.sin(ctx.t * 9 + this.pos.x) * dt * 0.6;
      const flap = Math.sin(ctx.t * 42) * 0.55;
      for (const w of this.wings) w.pivot.rotation.z = w.sx * flap;
    }
    this.group.position.copy(this.pos);
    if (this.vel.lengthSq() > 0.1) {
      this.group.rotation.y = Math.atan2(this.vel.x, this.vel.z);
      this.group.rotation.x = clamp(-this.vel.y * 0.15, -0.5, 0.5);
    }
  }
}

// ---------------------------------------------------------------- heron
class Heron {
  constructor(rng) {
    this.rng = rng;
    this.group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x6a7a84, roughness: 0.8 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a444c, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat);
    body.scale.set(1, 0.85, 1.6); body.position.y = 0.62;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.55, 7), mat);
    neck.position.set(0, 0.85, 0.35); neck.rotation.x = -0.7;
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.05, 0.5);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.34, 6), darkMat);
    beak.rotation.x = Math.PI / 2 + 0.25; beak.position.set(0, -0.02, 0.2);
    this.headGroup.add(head, beak);
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.35), darkMat);
    tail.position.set(0, 0.66, -0.5); tail.rotation.x = -0.5;
    this.wings = [];
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.18, 0.72, 0);
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.32), darkMat);
      wing.position.x = sx * 0.42;
      pivot.add(wing);
      this.group.add(pivot);
      this.wings.push({ pivot, sx });
    }
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.6, 5), darkMat);
      leg.position.set(sx * 0.1, 0.3, 0);
      this.group.add(leg);
    }
    this.group.add(body, neck, this.headGroup, tail);
    this.state = 'fly';
    this.angle = rng.next() * Math.PI * 2;
    this.radius = rng.range(55, 85);
    this.height = rng.range(18, 26);
    this.landTimer = rng.range(30, 60);
    this.standTimer = 0;
    this.strikeT = -1;
    this.pos = V3(this.radius, this.height, 0);
    this.target = V3(0, 0, 0);
    this.phase = rng.next() * 10;
  }
  update(dt, ctx) {
    const flap = Math.sin(ctx.t * 7 + this.phase) * 0.5;
    if (this.state === 'fly') {
      this.angle += dt * 0.045;
      const cx = Math.cos(this.angle) * this.radius;
      const cz = Math.sin(this.angle) * this.radius;
      const cy = this.height + Math.sin(ctx.t * 0.4 + this.phase) * 2.5;
      this.pos.set(cx, cy, cz);
      this.group.rotation.y = -this.angle + Math.PI / 2 + Math.PI;
      this.group.rotation.z = 0.35;
      for (const w of this.wings) w.pivot.rotation.z = w.sx * flap;
      this.landTimer -= dt;
      if (this.landTimer <= 0) {
        for (let tries = 0; tries < 20; tries++) {
          const a = this.rng.next() * Math.PI * 2;
          const r = this.rng.range(10, 45);
          const x = ctx.playerPos.x + Math.cos(a) * r;
          const z = ctx.playerPos.z + Math.sin(a) * r;
          const h = ctx.terrain.getHeight(x, z);
          if (h > -0.45 && h < 0.2) { this.target.set(x, h, z); break; }
        }
        this.state = 'descend';
      }
    } else if (this.state === 'descend') {
      this.pos.lerp(this.target, 1 - Math.exp(-dt * 0.8));
      this.pos.y = Math.max(this.pos.y - dt * 2.2, this.target.y);
      this.group.rotation.z = lerp(this.group.rotation.z, 0, dt * 2);
      for (const w of this.wings) w.pivot.rotation.z = w.sx * flap * 0.6;
      if (this.pos.distanceTo(this.target) < 1.2) {
        this.state = 'stand';
        this.standTimer = this.rng.range(10, 20);
        this.pos.y = this.target.y;
        this.group.rotation.y = this.rng.next() * Math.PI * 2;
      }
    } else if (this.state === 'stand') {
      for (const w of this.wings) w.pivot.rotation.z = w.sx * 0.08;
      this.headGroup.rotation.x = Math.sin(ctx.t * 0.7 + this.phase) * 0.18;
      this.headGroup.rotation.y = Math.sin(ctx.t * 0.45 + this.phase * 2) * 0.5;
      this.standTimer -= dt;
      if (this.strikeT < 0 && this.standTimer < this.rng.range(4, 9)) {
        this.strikeT = 0;
        ctx.water.addRipple(this.pos.x + Math.sin(this.group.rotation.y) * 0.6, this.pos.z + Math.cos(this.group.rotation.y) * 0.6, 0.8);
        if (ctx.audio) ctx.audio.splash(this.pos.distanceTo(ctx.playerPos), 0.8);
      }
      if (this.strikeT >= 0) {
        this.strikeT += dt / 0.3;
        this.headGroup.rotation.x = Math.sin(clamp(this.strikeT, 0, 1) * Math.PI) * 0.9;
        if (this.strikeT >= 1) this.strikeT = -1;
      }
      if (this.standTimer <= 0) {
        this.state = 'takeoff';
        this.landTimer = this.rng.range(40, 80);
      }
    } else if (this.state === 'takeoff') {
      this.pos.y += dt * 3.2;
      for (const w of this.wings) w.pivot.rotation.z = w.sx * flap;
      if (this.pos.y > this.height - 2) {
        this.state = 'fly';
        this.angle = Math.atan2(this.pos.z, this.pos.x);
        this.radius = Math.hypot(this.pos.x, this.pos.z);
      }
    }
    this.group.position.copy(this.pos);
  }
}

// ---------------------------------------------------------------- alligator
function gatorGeometry() {
  const parts = [];
  const body = new THREE.SphereGeometry(1, 14, 10);
  body.scale(0.55, 0.5, 1.7);
  parts.push(paint(body, 0x3a4030));
  const tail = new THREE.ConeGeometry(0.3, 1.7, 8);
  tail.rotateX(-Math.PI / 2); tail.scale(1, 0.5, 1); tail.translate(0, 0, -2.2);
  parts.push(paint(tail, 0x363c2c));
  for (const [sx, sz] of [[-1, 0.8], [1, 0.8], [-1, -0.8], [1, -0.8]]) {
    const leg = new THREE.BoxGeometry(0.16, 0.22, 0.34);
    leg.translate(sx * 0.42, -0.3, sz);
    parts.push(paint(leg, 0x2e3326));
  }
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false);
}

function gatorHeadGeometry() {
  const parts = [];
  const skull = new THREE.BoxGeometry(0.5, 0.3, 0.8);
  skull.translate(0, 0.05, 0.3);
  parts.push(paint(skull, 0x3a4030));
  const snout = new THREE.BoxGeometry(0.34, 0.18, 0.55);
  snout.translate(0, -0.02, 0.95);
  parts.push(paint(snout, 0x424a36));
  for (const sx of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.05, 8, 6);
    eye.translate(sx * 0.15, 0.22, 0.45);
    parts.push(paint(eye, 0xd8a030));
  }
  return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false);
}

class Alligator {
  constructor(hole, rng) {
    this.rng = rng;
    this.hole = V3(hole.x, WATER_LEVEL, hole.z);
    this.group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    this.body = new THREE.Mesh(gatorGeometry(), mat);
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.05, 1.15);
    this.head = new THREE.Mesh(gatorHeadGeometry(), mat);
    this.headGroup.add(this.head);
    this.group.add(this.body, this.headGroup);
    this.pos = this.hole.clone();
    this.pos.y = WATER_LEVEL - 0.34;
    this.yaw = rng.next() * Math.PI * 2;
    this.state = 'lurk';
    this.cooldown = 0;
    this.lungeT = 0;
    this.wakeTimer = 0;
    this.warned = false;
    this.vel = V3(0, 0, 0);
  }
  _faceToward(target, dt, rate = 2.5) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    this.yaw = angleLerp(this.yaw, want, 1 - Math.exp(-dt * rate));
  }
  _swimToward(target, speed, dt, ctx) {
    this._faceToward(target, dt);
    const dir = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.pos.addScaledVector(dir, speed * dt);
    this.wakeTimer -= dt;
    if (this.wakeTimer <= 0) {
      this.wakeTimer = 0.3;
      ctx.water.addRipple(this.pos.x, this.pos.z, 0.55);
    }
  }
  update(dt, ctx) {
    const dist = this.pos.distanceTo(ctx.playerPos);
    const playerDepth = ctx.terrain.depthAt(ctx.playerPos.x, ctx.playerPos.z);
    this.cooldown -= dt;
    // Keep the gator in deep enough water.
    const myDepth = ctx.terrain.depthAt(this.pos.x, this.pos.z);
    if (myDepth < 0.45 && this.state !== 'lunge') {
      this.pos.lerp(this.hole, 1 - Math.exp(-dt * 0.8));
    }
    switch (this.state) {
      case 'lurk': {
        this.pos.y = WATER_LEVEL - 0.34;
        this._faceToward(ctx.playerPos, dt, 1.2);
        if (dist < 30) {
          this.state = 'watch';
          if (!this.warned) {
            this.warned = true;
            ctx.onToast('Something watches you from the deep water...');
          }
        }
        break;
      }
      case 'watch': {
        this.pos.y = WATER_LEVEL - 0.32;
        if (dist > 14) this._swimToward(ctx.playerPos, 1.4, dt, ctx);
        else this._faceToward(ctx.playerPos, dt, 2);
        if (dist > 38) this.state = 'lurk';
        if (playerDepth > 0.9 && dist < 17 && this.cooldown <= 0) this.state = 'approach';
        break;
      }
      case 'approach': {
        this.pos.y = WATER_LEVEL - 0.26;
        this._swimToward(ctx.playerPos, 2.7, dt, ctx);
        if (playerDepth < 0.4) this.state = 'watch'; // won't beach itself
        if (dist < 3.8) {
          this.state = 'lunge';
          this.lungeT = 0;
          if (ctx.audio) ctx.audio.roar(dist);
        }
        if (dist > 26) this.state = 'watch';
        break;
      }
      case 'lunge': {
        this.lungeT += dt;
        this.pos.y = WATER_LEVEL - 0.12;
        this._faceToward(ctx.playerPos, dt, 6);
        const dir = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.pos.addScaledVector(dir, 9 * dt);
        ctx.water.addRipple(this.pos.x, this.pos.z, 0.9);
        if (dist < 1.4 && this.lungeT < 0.4) {
          ctx.onDamage(28, this.pos);
          this.lungeT = 1; // hit registered
        }
        if (this.lungeT > 0.38) {
          this.state = 'retreat';
          this.cooldown = 20;
        }
        break;
      }
      case 'retreat': {
        this.pos.y = WATER_LEVEL - 0.3;
        this._swimToward(this.hole, 3.2, dt, ctx);
        if (this.pos.distanceTo(this.hole) < 2) this.state = 'lurk';
        break;
      }
    }
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
    // Head tracks the player while lurking/watching.
    if (this.state === 'lurk' || this.state === 'watch') {
      const want = Math.atan2(ctx.playerPos.x - this.pos.x, ctx.playerPos.z - this.pos.z) - this.yaw;
      let d = want;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.headGroup.rotation.y = clamp(d, -0.7, 0.7);
    } else {
      this.headGroup.rotation.y = 0;
    }
  }
}

// ---------------------------------------------------------------- fireflies
const FIREFLY_VERT = /* glsl */`
attribute float aPhase;
attribute float aSize;
uniform float uTime;
uniform float uNight;
varying float vA;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.6 + aPhase * 13.0) * 0.8;
  p.y += sin(uTime * 0.9 + aPhase * 7.0) * 0.5;
  p.z += cos(uTime * 0.5 + aPhase * 11.0) * 0.8;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float blink = 0.5 + 0.5 * sin(uTime * 1.8 + aPhase * 23.0);
  vA = uNight * blink * step(0.35, fract(aPhase * 5.0 + sin(uTime * 0.25 + aPhase * 9.0) * 0.4));
  gl_PointSize = aSize * (140.0 / max(-mv.z, 1.0));
  gl_Position = projectionMatrix * mv;
}
`;
const FIREFLY_FRAG = /* glsl */`
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.05, d) * vA;
  gl_FragColor = vec4(vec3(0.85, 1.0, 0.65), a);
}
`;

// ---------------------------------------------------------------- orchestrator
export class Wildlife {
  constructor(scene, terrain, vegetation, textures, seed, density = 1) {
    this.terrain = terrain;
    this.vegetation = vegetation;
    this.rng = new RNG(seed ^ 0x33cc2);
    this.group = new THREE.Group();
    this.group.name = 'wildlife';
    this.bursts = new Bursts(this.group, textures.glow);

    // Wisps — the objective. Count and placement are seeded.
    this.wisps = [];
    const wispCount = 10 + this.rng.int(0, 6);
    const spawn = terrain.spawn;
    let attempts = 0;
    while (this.wisps.length < wispCount && attempts < 3000) {
      attempts++;
      const x = this.rng.range(-105, 105), z = this.rng.range(-105, 105);
      if (terrain.depthAt(x, z) < 0.25) continue;
      if (Math.hypot(x - spawn.x, z - spawn.z) < 9) continue;
      if (this.wisps.some(w => w.pos.distanceTo(V3(x, 0, z)) < 13)) continue;
      const floor = Math.max(terrain.getHeight(x, z), WATER_LEVEL);
      const w = new Wisp(V3(x, floor + this.rng.range(0.8, 2.2), z), this.rng.fork(), textures.glow);
      this.wisps.push(w);
      this.group.add(w.group);
    }
    this.collectedCount = 0;
    // Pooled point lights for the nearest wisps (perf: only 3 real lights).
    this.wispLights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0x9fe8c8, 0, 10, 2);
      this.group.add(l);
      this.wispLights.push(l);
    }

    // Frogs on lily pads and banks.
    this.frogs = [];
    const frogGeo = frogGeometry();
    const frogMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    const frogSpots = [];
    const pads = [...vegetation.lilyPads];
    this.rng.shuffle(pads);
    for (const p of pads.slice(0, Math.round(10 * density))) frogSpots.push(p.clone());
    attempts = 0;
    while (frogSpots.length < Math.round(13 * density) && attempts < 1500) {
      attempts++;
      const x = this.rng.range(-110, 110), z = this.rng.range(-110, 110);
      const h = terrain.getHeight(x, z);
      if (h > -0.3 && h < 0.7) frogSpots.push(V3(x, h, z));
    }
    for (const p of frogSpots) {
      const f = new Frog(p, this.rng.fork(), frogGeo, frogMat);
      this.frogs.push(f);
      this.group.add(f.group);
    }

    // Fish, dragonflies, heron, alligator.
    this.fish = new FishManager(this.group, this.rng.fork());
    this.dragonflies = [];
    for (let i = 0; i < 5; i++) {
      const x = this.rng.range(-60, 60), z = this.rng.range(-60, 60);
      const d = new Dragonfly(V3(x, Math.max(terrain.getHeight(x, z), WATER_LEVEL) + 1.5, z), this.rng.fork());
      this.dragonflies.push(d);
      this.group.add(d.group);
    }
    this.heron = new Heron(this.rng.fork());
    this.group.add(this.heron.group);
    this.gator = new Alligator(terrain.gatorHole, this.rng.fork());
    this.group.add(this.gator.group);

    // Fireflies near the trees.
    const ffCount = Math.round(130 * density);
    const ffPos = new Float32Array(ffCount * 3);
    const ffPhase = new Float32Array(ffCount);
    const ffSize = new Float32Array(ffCount);
    const trees = vegetation.treePositions;
    for (let i = 0; i < ffCount; i++) {
      const t = trees.length ? this.rng.pick(trees) : { x: 0, z: 0, H: 10 };
      const x = t.x + this.rng.gaussian() * 6;
      const z = t.z + this.rng.gaussian() * 6;
      ffPos[i * 3] = x;
      ffPos[i * 3 + 1] = terrain.getHeight(x, z) + this.rng.range(0.8, 3.2);
      ffPos[i * 3 + 2] = z;
      ffPhase[i] = this.rng.next();
      ffSize[i] = this.rng.range(2.2, 4.2);
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    ffGeo.setAttribute('aPhase', new THREE.BufferAttribute(ffPhase, 1));
    ffGeo.setAttribute('aSize', new THREE.BufferAttribute(ffSize, 1));
    this.ffUniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
    const ffMat = new THREE.ShaderMaterial({
      vertexShader: FIREFLY_VERT, fragmentShader: FIREFLY_FRAG,
      uniforms: this.ffUniforms, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fireflies = new THREE.Points(ffGeo, ffMat);
    fireflies.frustumCulled = false;
    this.group.add(fireflies);

    // Ambient drifting motes.
    const moteCount = 180;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = this.rng.range(-70, 70);
      motePos[i * 3 + 1] = this.rng.range(0.3, 6);
      motePos[i * 3 + 2] = this.rng.range(-70, 70);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
      size: 0.07, map: textures.glow, color: 0xcfe8b8, transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.motes.frustumCulled = false;
    this.group.add(this.motes);

    scene.add(this.group);
  }

  get wispTotal() { return this.wisps.length; }

  nearestWisp(pos, maxDist = Infinity) {
    let best = null, bestD = maxDist;
    for (const w of this.wisps) {
      if (w.collected) continue;
      const d = w.pos.distanceTo(pos);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  collectWisp(wisp, ctx) {
    if (!wisp || wisp.collected) return;
    wisp.collected = true;
    wisp.group.visible = false;
    this.collectedCount++;
    this.bursts.spawn(wisp.pos, 0xbfe8d0, 36, 2.6, -1.2, 1.0);
    if (ctx.audio) ctx.audio.chime();
    if (ctx.onWispCollected) ctx.onWispCollected(this.collectedCount, this.wispTotal);
  }

  nearestFrog(pos, maxDist = Infinity) {
    let best = null, bestD = maxDist;
    for (const f of this.frogs) {
      const d = f.pos.distanceTo(pos);
      if (d < bestD) { bestD = d; best = f; }
    }
    return best;
  }

  update(dt, ctx) {
    ctx.lilyPads = this.vegetation.lilyPads;
    for (const w of this.wisps) w.update(dt, ctx);
    // Assign the 3 pooled lights to the nearest active wisps.
    const sorted = this.wisps.filter(w => !w.collected)
      .sort((a, b) => a.pos.distanceTo(ctx.playerPos) - b.pos.distanceTo(ctx.playerPos));
    this.wispLights.forEach((l, i) => {
      const w = sorted[i];
      if (w) {
        l.position.copy(w.pos);
        l.intensity = 5 * (0.4 + ctx.atmosphere.nightFactor * 0.8);
      } else l.intensity = 0;
    });
    for (const f of this.frogs) f.update(dt, ctx);
    this.fish.update(dt, ctx);
    for (const d of this.dragonflies) d.update(dt, ctx);
    this.heron.update(dt, ctx);
    this.gator.update(dt, ctx);
    this.bursts.update(dt);
    this.ffUniforms.uTime.value = ctx.t;
    this.ffUniforms.uNight.value = ctx.atmosphere.nightFactor;
    // Motes drift slowly and wrap around the player.
    const mp = this.motes.geometry.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      let x = mp.getX(i) + dt * 0.25, y = mp.getY(i), z = mp.getZ(i) + dt * 0.12;
      if (x - ctx.playerPos.x > 70) x -= 140;
      if (z - ctx.playerPos.z > 70) z -= 140;
      mp.setXYZ(i, x, y, z);
    }
    mp.needsUpdate = true;
  }
}
