// player.js — First-person controller with three locomotion modes driven by
// water depth: walking on banks, wading through shallows, and swimming in
// deep water. Includes stamina, health, knockback, camera bob/FOV feel,
// terrain slope limits, and circle-collider resolution.

import * as THREE from 'three';
import { clamp, lerp } from './rng.js';
import { WATER_LEVEL } from './terrain.js';

export class Player {
  constructor(camera, terrain, grid, water, audio) {
    this.camera = camera;
    this.terrain = terrain;
    this.grid = grid;
    this.water = water;
    this.audio = audio;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.vy = 0;
    this.grounded = true;
    this.health = 100;
    this.stamina = 100;
    this.mode = 'land';
    this.keys = {};
    this.bobPhase = 0;
    this.stepAcc = 0;
    this.rippleAcc = 0;
    this.lastDamageT = -100;
    this.staminaDelay = 0;
    this.exhausted = false;
    this.shakeT = 0;
    this.deaths = 0;
    this.interactPressed = false;
    this.onDeath = null;
    this.time = 0;
    this.spawnPoint = null;
    this._onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyE') this.interactPressed = true;
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    };
    this._onKeyUp = (e) => { this.keys[e.code] = false; };
    this._onMouseMove = (e) => {
      if (!document.pointerLockElement) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0022;
      this.pitch = clamp(this.pitch, -1.45, 1.45);
    };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
  }
  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
  }

  spawn(spawnPoint) {
    this.spawnPoint = spawnPoint;
    this.pos.set(spawnPoint.x, this.terrain.getHeight(spawnPoint.x, spawnPoint.z), spawnPoint.z);
    // Face the middle of the swamp.
    this.yaw = Math.atan2(spawnPoint.x, spawnPoint.z);
    this.pitch = -0.04;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.health = 100;
    this.stamina = 100;
    this.exhausted = false;
    this.grounded = true;
    this._syncCamera(1);
  }

  damage(amount, fromPos) {
    this.health -= amount;
    this.lastDamageT = this.time;
    this.shakeT = 0.45;
    if (fromPos) {
      const dir = this.pos.clone().sub(fromPos);
      dir.y = 0;
      if (dir.lengthSq() > 0.001) {
        dir.normalize();
        this.vel.addScaledVector(dir, 6);
      }
    }
    if (this.health <= 0) {
      this.deaths++;
      this.health = 100;
      this.stamina = 100;
      if (this.onDeath) this.onDeath();
      this.spawn(this.spawnPoint);
    }
  }

  getEyePosition(out) {
    return out.copy(this.camera.position);
  }

  isUnderwater() {
    return this.camera.position.y < WATER_LEVEL - 0.02;
  }

  update(dt) {
    this.time += dt;
    const k = this.keys;
    const fwdIn = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const strIn = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3()
      .addScaledVector(fwd, fwdIn)
      .addScaledVector(right, strIn);
    const moving = wish.lengthSq() > 0.001;
    if (moving) wish.normalize();

    // --- locomotion mode from water depth ---
    const groundY = this.terrain.getHeight(this.pos.x, this.pos.z);
    const depth = WATER_LEVEL - groundY;
    const prevMode = this.mode;
    this.mode = depth <= 0.05 ? 'land' : depth < 1.25 ? 'wade' : 'swim';
    if (this.mode !== prevMode && this.mode === 'swim' && this.audio) this.audio.splash(0, 0.8);

    // --- speed & stamina ---
    const wantSprint = (k.ShiftLeft || k.ShiftRight) && moving && this.mode === 'land' && !this.exhausted && this.stamina > 1;
    let speed = this.mode === 'land' ? (wantSprint ? 7.4 : 4.6) : this.mode === 'wade' ? 2.5 : 2.1;
    if (wantSprint) {
      this.stamina -= 16 * dt;
      this.staminaDelay = 0.7;
      if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; }
    } else if (this.mode === 'swim') {
      this.stamina -= 3.5 * dt;
      this.staminaDelay = 0.7;
      if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; }
    } else {
      this.staminaDelay -= dt;
      if (this.staminaDelay <= 0) this.stamina = Math.min(100, this.stamina + 11 * dt);
    }
    if (this.exhausted && this.stamina > 30) this.exhausted = false;
    if (this.exhausted) speed *= 0.75;

    // --- horizontal movement ---
    const accel = this.mode === 'land' ? 10 : this.mode === 'wade' ? 6 : 4;
    const target = wish.multiplyScalar(speed);
    this.vel.x = lerp(this.vel.x, target.x, 1 - Math.exp(-dt * accel));
    this.vel.z = lerp(this.vel.z, target.z, 1 - Math.exp(-dt * accel));
    const prevX = this.pos.x, prevZ = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    // Slope limit: refuse to climb steep banks.
    const hHere = this.terrain.getHeight(prevX, prevZ);
    const hAhead = this.terrain.getHeight(this.pos.x, this.pos.z);
    if (hAhead - hHere > 1.05 && this.mode === 'land') {
      this.pos.x = prevX; this.pos.z = prevZ;
      this.vel.x *= 0.4; this.vel.z *= 0.4;
    }
    this.grid.resolve(this.pos, 0.45);
    // World bounds: the rim treeline.
    const rr = Math.hypot(this.pos.x, this.pos.z);
    if (rr > 122) {
      this.pos.x *= 122 / rr;
      this.pos.z *= 122 / rr;
    }

    // --- vertical ---
    const targetFeetY = this.mode === 'swim' ? WATER_LEVEL - 0.95 : groundY;
    if (this.grounded && k.Space && this.mode !== 'swim') {
      this.vy = 4.4;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.vy -= 13 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= targetFeetY) {
        this.pos.y = targetFeetY;
        this.vy = 0;
        this.grounded = true;
        if (this.mode !== 'land') {
          this.water.addRipple(this.pos.x, this.pos.z, 1.0);
          if (this.audio) this.audio.splash(0, 1);
        }
      }
    } else {
      this.pos.y = lerp(this.pos.y, targetFeetY, 1 - Math.exp(-dt * 9));
    }

    // --- ripples & footsteps ---
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (hSpeed > 0.4) {
      this.bobPhase += dt * hSpeed * (this.mode === 'land' ? 1.7 : 1.2);
      this.stepAcc += hSpeed * dt;
      const stride = this.mode === 'land' ? 2.3 : 1.3;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        if (this.audio) this.audio.footstep(this.mode);
        if (this.mode !== 'land') this.water.addRipple(this.pos.x, this.pos.z, this.mode === 'wade' ? 0.45 : 0.6);
      }
    }
    if (this.mode === 'swim') {
      this.rippleAcc += dt;
      if (this.rippleAcc > 0.5) {
        this.rippleAcc = 0;
        this.water.addRipple(this.pos.x, this.pos.z, 0.5);
      }
    }

    // --- health regen ---
    if (this.time - this.lastDamageT > 5 && this.health < 100) {
      this.health = Math.min(100, this.health + 2.5 * dt);
    }

    this._syncCamera(dt, wantSprint, hSpeed, strIn);
  }

  _syncCamera(dt, sprinting = false, hSpeed = 0, strIn = 0) {
    const groundY = this.terrain.getHeight(this.pos.x, this.pos.z);
    let eyeY;
    if (this.mode === 'land') eyeY = this.pos.y + 1.7;
    else if (this.mode === 'wade') eyeY = Math.max(this.pos.y + 1.35, WATER_LEVEL + 0.28);
    else eyeY = WATER_LEVEL + 0.34 + Math.sin(this.time * 1.8) * 0.05;
    const bobY = Math.sin(this.bobPhase * 2) * 0.028 * clamp(hSpeed / 4, 0, 1.4);
    this.camera.position.set(this.pos.x, eyeY + bobY, this.pos.z);
    // Damage shake.
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const s = this.shakeT * 0.12;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = -strIn * 0.012 + Math.sin(this.bobPhase) * 0.004 * clamp(hSpeed / 4, 0, 1);
    // Sprint FOV kick.
    const targetFov = sprinting ? 82 : this.mode === 'swim' ? 72 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 6));
      this.camera.updateProjectionMatrix();
    }
  }
}
