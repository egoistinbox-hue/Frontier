import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const FUNNEL_RADIUS = 24.0;
export const FUNNEL_DEPTH = 12.5;

/**
 * Exact desert + 48m conical Antlion Sand Funnel heightfield!
 */
export function getDesertHeight(x, z) {
  const r = Math.hypot(x, z);
  // Subtle outer rolling desert dunes
  const dune = Math.sin(x * 0.045) * Math.cos(z * 0.042) * 1.15 + Math.sin((x + z) * 0.03) * 0.65;
  if (r >= FUNNEL_RADIUS + 4.0) return dune;

  // Smooth raised crater lip berm around r = 24m -> plunging conical funnel to -12.5m!
  const t = THREE.MathUtils.clamp(r / FUNNEL_RADIUS, 0, 1);
  const rimBlend = THREE.MathUtils.smoothstep(r, FUNNEL_RADIUS - 2.0, FUNNEL_RADIUS + 4.0);
  const lipBerm = Math.exp(-Math.pow((r - FUNNEL_RADIUS) / 3.8, 2)) * 1.35;
  // Slightly concave-steepening conical funnel profile (steepest near bottom mouth!)
  const craterY = -FUNNEL_DEPTH * Math.pow(1.0 - t, 1.32) + lipBerm;
  return THREE.MathUtils.lerp(craterY, dune, rimBlend);
}

export function getDesertNormal(x, z, out = new THREE.Vector3()) {
  const eps = 0.4;
  const hL = getDesertHeight(x - eps, z);
  const hR = getDesertHeight(x + eps, z);
  const hD = getDesertHeight(x, z - eps);
  const hU = getDesertHeight(x, z + eps);
  return out.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

/**
 * Builds the 48m Collapsing Sand Funnel Crater + Cascading Loose Sand Grain Avalanches
 * + Surrounding Desert Rock Outcrops!
 */
export class AntlionFunnelArena {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'AntlionFunnelArena';
    scene.add(this.root);

    // High-resolution vertex-colored desert & steep conical funnel mesh
    const geo = new THREE.PlaneGeometry(220, 220, 128, 128);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colOuter = new THREE.Color(0xd9b27a);
    const colSlope = new THREE.Color(0xc59557);
    const colPit   = new THREE.Color(0x7c5733);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getDesertHeight(x, z);
      pos.setY(i, y);

      const r = Math.hypot(x, z);
      if (r < FUNNEL_RADIUS) {
        const f = THREE.MathUtils.clamp(r / FUNNEL_RADIUS, 0, 1);
        tmp.copy(colPit).lerp(colSlope, Math.pow(f, 0.75));
      } else {
        const f = THREE.MathUtils.clamp((r - FUNNEL_RADIUS) / 14, 0, 1);
        tmp.copy(colSlope).lerp(colOuter, f);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const sandMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02
    });
    const terrain = new THREE.Mesh(geo, sandMat);
    terrain.receiveShadow = true;
    this.root.add(terrain);

    // Desert sandstone mesa outcrops encircling the outer horizon
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xa67349, roughness: 0.90, metalness: 0.04, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.15;
      const dist = 48 + (i % 3) * 16;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5 + (i % 4) * 1.8, 1), rockMat);
      rock.scale.set(1.4, 0.9 + (i % 3) * 0.4, 1.1);
      rock.position.set(rx, getDesertHeight(rx, rz) + 2.5, rz);
      rock.rotation.y = a;
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.root.add(rock);
    }

    // Continuously Cascading Loose Sand Grains spiraling down the collapsing funnel walls!
    this.grainCount = 260;
    const grainGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const grainMat = new THREE.MeshStandardMaterial({ color: 0xe2be82, roughness: 0.92, metalness: 0.02 });
    this.grainInst = new THREE.InstancedMesh(grainGeo, grainMat, this.grainCount);
    this.grains = [];
    for (let i = 0; i < this.grainCount; i++) {
      this.grains.push({
        angle: (i / this.grainCount) * Math.PI * 2 * 7.0,
        radius: 2.2 + (i / this.grainCount) * (FUNNEL_RADIUS - 1.5),
        speed: 3.6 + (i % 7) * 0.55,
        spin: (i % 2 === 0 ? 1 : -1) * (0.25 + (i % 5) * 0.08),
        scale: 0.55 + (i % 4) * 0.28
      });
    }
    this.root.add(this.grainInst);

    // Pulsing concentric sand tremor rings expanding upward from the buried predator!
    this.tremorRings = [];
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf2cf91, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 32), ringMat.clone());
      ring.rotation.x = -Math.PI * 0.5;
      this.root.add(ring);
      this.tremorRings.push({ mesh: ring, phase: i / 3 });
    }

    this._dummy = new THREE.Object3D();
  }

  update(time, dt, tremorIntensity = 1.0) {
    // Cascade sand grains inexorably inward down the funnel wall!
    for (let i = 0; i < this.grainCount; i++) {
      const gr = this.grains[i];
      gr.radius -= gr.speed * (0.7 + 0.6 * (1.0 - gr.radius / FUNNEL_RADIUS)) * dt;
      gr.angle += gr.spin * dt;
      if (gr.radius < 1.8) {
        gr.radius = FUNNEL_RADIUS - 0.5 - (i % 5) * 0.4;
      }
      const x = Math.cos(gr.angle) * gr.radius;
      const z = Math.sin(gr.angle) * gr.radius;
      const y = getDesertHeight(x, z) + 0.16;
      this._dummy.position.set(x, y, z);
      this._dummy.rotation.set(time * 4 + i, gr.angle, time * 3);
      this._dummy.scale.setScalar(gr.scale);
      this._dummy.updateMatrix();
      this.grainInst.setMatrixAt(i, this._dummy.matrix);
    }
    this.grainInst.instanceMatrix.needsUpdate = true;

    // Pulse sand tremor rings radiating up out of the pit throat!
    for (const tr of this.tremorRings) {
      tr.phase = (tr.phase + dt * (0.42 + tremorIntensity * 0.35)) % 1.0;
      const r = 2.0 + tr.phase * 15.0;
      tr.mesh.scale.setScalar(r);
      tr.mesh.position.y = getDesertHeight(r, 0) + 0.18;
      tr.mesh.material.opacity = (1.0 - tr.phase) * 0.42 * tremorIntensity;
    }
  }
}

/**
 * Build curved sickle-shaped serrated Giant Antlion mandible (`side = -1` left, `+1` right).
 */
function buildSickleMandible(side, matJaw, matTooth) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 1.4, 0.4, 2.2),
    new THREE.Vector3(side * 2.1, 1.3, 4.8),
    new THREE.Vector3(side * 1.2, 2.2, 7.2),
    new THREE.Vector3(side * -0.35, 2.7, 8.6)
  ]);
  const segs = 24, radSegs = 8;
  const geo = new THREE.TubeGeometry(curve, segs, 1.0, radSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    const r = THREE.MathUtils.lerp(0.68, 0.08, Math.pow(t, 0.78));
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      pos.setXYZ(
        idx,
        c.x + (pos.getX(idx) - c.x) * r * 1.15,
        c.y + (pos.getY(idx) - c.y) * r * 0.72,
        c.z + (pos.getZ(idx) - c.z) * r * 1.15
      );
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, matJaw);
  mesh.castShadow = true;
  g.add(mesh);

  // 3 deadly inward-curved sickle spikes along the inner jaw blade!
  for (const tf of [0.34, 0.56, 0.76]) {
    const p = curve.getPointAt(tf);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35, 6), matTooth);
    sp.position.set(p.x - side * 0.65, p.y + 0.05, p.z + 0.12);
    sp.rotation.z = side * Math.PI * 0.5;
    sp.rotation.y = side * -0.35;
    sp.castShadow = true;
    g.add(sp);
  }
  return g;
}

/**
 * BURIED GIANT ANTLION PREDATOR!
 * Mostly concealed beneath the funnel floor with giant sickle mandibles protruding.
 * States:
 *   - AMBUSH_LURK: Tracks rim-riding vehicle, twitches protruding sickle jaws
 *   - SAND_SPRAY_KNOCKBACK: Flicks head violently upward, firing parabolic sand-jet volley at rim vehicle!
 *   - PIT_SNAP_AMBUSH: Lunges upward from pit throat when vehicle drops deep -> clamps chassis until player boosts free!
 */
export class GiantAntlionPredator {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'GiantAntlionPredator';
    this.root.position.set(0, -FUNNEL_DEPTH - 2.6, 0);
    scene.add(this.root);

    const matChitin = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.72, metalness: 0.14 });
    const matDark   = new THREE.MeshStandardMaterial({ color: 0x2c1c12, roughness: 0.45, metalness: 0.28 });
    const matJaw    = new THREE.MeshPhysicalMaterial({ color: 0x2a140c, roughness: 0.25, metalness: 0.25, clearcoat: 0.75 });
    const matEye    = new THREE.MeshBasicMaterial({ color: 0xff5a18 });

    // Bristled armored head & buried bulbous abdomen (emerges dramatically during PIT_SNAP_AMBUSH!)
    this.headGroup = new THREE.Group();
    this.root.add(this.headGroup);

    const headPlate = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 4.6), matChitin);
    headPlate.scale.set(1.0, 0.85, 1.0);
    headPlate.castShadow = true;
    this.headGroup.add(headPlate);

    const thorax = new THREE.Mesh(new THREE.SphereGeometry(3.8, 14, 12), matChitin);
    thorax.scale.set(1.15, 0.82, 1.35);
    thorax.position.set(0, -1.6, -3.6);
    this.headGroup.add(thorax);

    // Chitin sensory bristles + twin glowing compound eye clusters
    for (const side of [-1, 1]) {
      for (let e = 0; e < 3; e++) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), matEye);
        eye.position.set(side * (2.05 + e * 0.12), 0.72, 1.5 - e * 0.35);
        this.headGroup.add(eye);
      }
      // Grasping fore-limbs bursting from sand during lunge
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 4.8, 7), matDark);
      arm.position.set(side * 3.1, -0.5, 1.2);
      arm.rotation.z = side * -0.75;
      arm.rotation.x = 0.55;
      this.headGroup.add(arm);
    }

    // Colossal articulated sickle mandibles!
    this.leftJaw = new THREE.Group();
    this.leftJaw.position.set(-1.6, 0.45, 2.0);
    this.leftJaw.add(buildSickleMandible(-1, matJaw, matDark));
    this.headGroup.add(this.leftJaw);

    this.rightJaw = new THREE.Group();
    this.rightJaw.position.set(1.6, 0.45, 2.0);
    this.rightJaw.add(buildSickleMandible(1, matJaw, matDark));
    this.headGroup.add(this.rightJaw);

    this.grabAnchor = new THREE.Object3D();
    this.grabAnchor.position.set(0, 1.8, 6.2);
    this.headGroup.add(this.grabAnchor);

    // Sand-Spray Knockback Projectile Pool + Target Telegraph Ring!
    this.projectiles = [];
    const projGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const projMat = new THREE.MeshStandardMaterial({ color: 0xdfb26b, roughness: 0.92 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(projGeo, projMat);
      m.visible = false;
      m.castShadow = true;
      scene.add(m);
      this.projectiles.push({ mesh: m, vel: new THREE.Vector3(), active: false, life: 0 });
    }

    this.telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 28),
      new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    this.telegraphRing.rotation.x = -Math.PI * 0.5;
    this.telegraphRing.visible = false;
    scene.add(this.telegraphRing);

    this.state = 'AMBUSH_LURK';
    this.stateTimer = 0;
    this.yaw = 0;
    this.emergeY = 0;
    this.jawOpen = 0.42;
    this.headPitch = -0.72; // angled up toward crater rim!
    this.sprayCooldown = 2.4;
    this.didFireSpray = false;
    this.clampingCar = false;
    this.escapeMeter = 0;
    this.sprayTarget = new THREE.Vector3();

    // Telemetry metrics
    this.sandSpraysFired = 0;
    this.sprayKnockbacks = 0;
    this.pitSnapsTriggered = 0;
    this.escapesSucceeded = 0;
  }

  triggerSandSpray(targetPos) {
    if (this.clampingCar) return;
    this.state = 'SAND_SPRAY_KNOCKBACK';
    this.stateTimer = 0;
    this.didFireSpray = false;
    this.sprayTarget.copy(targetPos || new THREE.Vector3(16, -2, 0));
    this.yaw = Math.atan2(this.sprayTarget.x, this.sprayTarget.z);
    this.telegraphRing.visible = true;
    this.telegraphRing.position.set(
      this.sprayTarget.x,
      getDesertHeight(this.sprayTarget.x, this.sprayTarget.z) + 0.35,
      this.sprayTarget.z
    );
  }

  triggerPitSnap(buggy) {
    this.state = 'PIT_SNAP_AMBUSH';
    this.stateTimer = 0;
    this.clampingCar = true;
    this.escapeMeter = 0;
    this.pitSnapsTriggered++;
    if (buggy) {
      this.yaw = Math.atan2(buggy.pos.x, buggy.pos.z);
      buggy.trappedByAntlion = true;
    }
    this.telegraphRing.visible = false;
  }

  fireSandVolley() {
    this.sandSpraysFired++;
    const origin = new THREE.Vector3(0, -FUNNEL_DEPTH + 1.5, 0);
    const flightTime = 0.85;
    const g = 24.0;
    const baseVx = (this.sprayTarget.x - origin.x) / flightTime;
    const baseVz = (this.sprayTarget.z - origin.z) / flightTime;
    const baseVy = (this.sprayTarget.y + 1.2 - origin.y + 0.5 * g * flightTime * flightTime) / flightTime;

    for (let i = 0; i < 14; i++) {
      const p = this.projectiles[i];
      p.active = true;
      p.life = 0;
      p.mesh.visible = true;
      p.mesh.position.copy(origin);
      p.vel.set(
        baseVx + (Math.random() - 0.5) * 6.5,
        baseVy + (Math.random() - 0.5) * 4.0,
        baseVz + (Math.random() - 0.5) * 6.5
      );
      p.mesh.scale.setScalar(0.55 + Math.random() * 0.75);
    }
  }

  update(time, dt, buggy, input) {
    this.stateTimer += dt;
    this.sprayCooldown = Math.max(0, this.sprayCooldown - dt);

    const vehPos = buggy ? buggy.pos : new THREE.Vector3(16, -2, 0);
    const vehR = Math.hypot(vehPos.x, vehPos.z);
    const yawToCar = Math.atan2(vehPos.x, vehPos.z);

    let targetEmerge = 0.0;
    let targetJaw = 0.42 + Math.sin(time * 4.5) * 0.09;
    let targetPitch = -0.68;

    if (this.state === 'AMBUSH_LURK') {
      const diff = Math.atan2(Math.sin(yawToCar - this.yaw), Math.cos(yawToCar - this.yaw));
      this.yaw += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt);
      targetEmerge = 0.25 + Math.sin(time * 2.4) * 0.25;
      this.telegraphRing.visible = false;

      // Trigger PIT_SNAP_AMBUSH if vehicle sinks into the bottom third of the funnel!
      if (buggy && !buggy.trappedByAntlion && buggy.escapeGrace <= 0 && vehR < 10.2) {
        this.triggerPitSnap(buggy);
      } else if (this.sprayCooldown <= 0 && vehR >= 10.2 && vehR <= FUNNEL_RADIUS + 6.0) {
        // Lead the rim-riding vehicle slightly and flick a high-velocity sand spray!
        const leadPos = vehPos.clone().addScaledVector(buggy.vel, 0.55);
        leadPos.y = getDesertHeight(leadPos.x, leadPos.z);
        this.triggerSandSpray(leadPos);
      }
    } else if (this.state === 'SAND_SPRAY_KNOCKBACK') {
      // If prey slips right down into the pit throat while winding up a spray, snap immediately!
      if (buggy && !buggy.trappedByAntlion && buggy.escapeGrace <= 0 && vehR < 10.2) {
        this.triggerPitSnap(buggy);
        return;
      }
      // 0..0.55s: Telegraph crouch & glowing target ring on rim -> 0.55s violent upward head flick!
      if (this.stateTimer < 0.55) {
        targetEmerge = 1.6;
        targetPitch = -0.25; // cock head low to scoop sand
        targetJaw = 0.65;
        this.telegraphRing.scale.setScalar(0.85 + Math.sin(time * 24) * 0.15);
      } else {
        targetEmerge = 3.2;
        targetPitch = -1.25; // violent upward head-flick launching sand jet!
        targetJaw = 0.18;
        if (!this.didFireSpray) {
          this.didFireSpray = true;
          this.fireSandVolley();
        }
        if (this.stateTimer > 1.35) {
          this.telegraphRing.visible = false;
          this.state = 'AMBUSH_LURK';
          this.stateTimer = 0;
          this.sprayCooldown = 2.6;
        }
      }
    } else if (this.state === 'PIT_SNAP_AMBUSH') {
      // Lunge high out of the pit throat and clamp onto the vehicle chassis!
      targetEmerge = 4.6;
      targetPitch = -0.82 + Math.sin(time * 14) * 0.12;
      targetJaw = -0.18; // clamped shut!

      const playerBoosting = input && input.boost;
      const autoEscape = buggy && buggy.autoDemo && this.stateTimer > 1.35;
      if (playerBoosting || autoEscape) {
        this.escapeMeter += dt * (playerBoosting ? 1.45 : 1.15);
      } else {
        this.escapeMeter = Math.max(0, this.escapeMeter - dt * 0.25);
      }

      if (this.escapeMeter >= 1.0 || this.stateTimer > 3.2) {
        // Vehicle breaks free with an explosive outward turbo burst up the funnel slope!
        this.clampingCar = false;
        this.escapesSucceeded++;
        if (buggy) {
          buggy.breakFreeFromAntlion(this.yaw);
        }
        this.state = 'AMBUSH_LURK';
        this.stateTimer = 0;
        this.sprayCooldown = 2.4;
      }
    }

    this.emergeY = THREE.MathUtils.lerp(this.emergeY, targetEmerge, Math.min(1, dt * 8.5));
    this.jawOpen = THREE.MathUtils.lerp(this.jawOpen, targetJaw, Math.min(1, dt * 11));
    this.headPitch = THREE.MathUtils.lerp(this.headPitch, targetPitch, Math.min(1, dt * 10));

    this.root.position.y = -FUNNEL_DEPTH - 2.6 + this.emergeY;
    this.root.rotation.y = this.yaw;
    this.headGroup.rotation.x = this.headPitch;
    this.leftJaw.rotation.y = -this.jawOpen;
    this.rightJaw.rotation.y = this.jawOpen;

    // Hold clamped vehicle inside sickle jaws during PIT_SNAP_AMBUSH
    if (this.clampingCar && buggy) {
      this.root.updateMatrixWorld(true);
      const gp = new THREE.Vector3();
      this.grabAnchor.getWorldPosition(gp);
      buggy.pos.copy(gp);
      buggy.root.position.copy(gp);
      buggy.root.rotation.set(Math.sin(time * 24) * 0.14, this.yaw + Math.PI * 0.5, Math.cos(time * 20) * 0.14);
    }

    // Update Sand-Spray projectiles & knockback hits on the rim-riding vehicle!
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life += dt;
      p.vel.y -= 24.0 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.z += dt * 5;

      if (buggy && !buggy.trappedByAntlion && p.mesh.position.distanceTo(buggy.pos) < 3.6) {
        // Knock vehicle off-line & inward toward the collapsing funnel slide zone!
        const r = Math.hypot(buggy.pos.x, buggy.pos.z) || 1;
        buggy.vel.x -= (buggy.pos.x / r) * 9.5;
        buggy.vel.z -= (buggy.pos.z / r) * 9.5;
        buggy.knockbackTimer = 0.65;
        this.sprayKnockbacks++;
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const groundY = getDesertHeight(p.mesh.position.x, p.mesh.position.z);
      if (p.mesh.position.y <= groundY || p.life > 2.2) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }
}

/**
 * Desert Buggy with TRUE WALL-OF-DEATH CONICAL FUNNEL PHYSICS!
 *   - Inside funnel (r < 24m): loose cascading sand drags vehicle nonlinearly inward toward center pit!
 *   - Maintaining high tangential wall-riding speed balances the inward drag so you whip around the crater lip!
 *   - Slow down -> lose traction & slide straight into the buried Antlion's sickle jaws!
 */
export class DesertFunnelBuggy {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'DesertFunnelBuggy';
    scene.add(this.root);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2682b8, roughness: 0.40, metalness: 0.35 });
    const cageMat = new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.52, metalness: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d20, roughness: 0.90, metalness: 0.05 });
    const rimMat  = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.38, metalness: 0.72 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 4.65), bodyMat);
    hull.position.y = 0.90;
    hull.castShadow = true;
    this.root.add(hull);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.82, 1.95), cageMat);
    cab.position.set(0, 1.65, -0.15);
    cab.castShadow = true;
    this.root.add(cab);

    // Dual rear turbo boost exhaust cones (glow bright cyan during Space boost!)
    this.boostFlames = [];
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x4ae8ff });
    for (const sx of [-0.65, 0.65]) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.85, 6), flameMat);
      fl.rotation.x = -Math.PI * 0.5;
      fl.position.set(sx, 0.95, -3.15);
      fl.visible = false;
      this.root.add(fl);
      this.boostFlames.push(fl);
    }

    this.wheels = [];
    this.frontPivots = [];
    const tireGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.48, 14);
    tireGeo.rotateZ(Math.PI * 0.5);
    const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.52, 8);
    rimGeo.rotateZ(Math.PI * 0.5);
    for (const [wx, wz, isFront] of [[-1.32, 1.50, true], [1.32, 1.50, true], [-1.32, -1.48, false], [1.32, -1.48, false]]) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.58, wz);
      const w = new THREE.Mesh(tireGeo, tireMat);
      w.castShadow = true;
      w.add(new THREE.Mesh(rimGeo, rimMat));
      piv.add(w);
      this.root.add(piv);
      this.wheels.push(w);
      if (isFront) this.frontPivots.push(piv);
    }

    this.pos = new THREE.Vector3(21, getDesertHeight(21, 0), 0);
    this.vel = new THREE.Vector3(0, 0, -24);
    this.yaw = Math.PI;
    this.steerAngle = 0;
    this.autoDemo = true;
    this.trappedByAntlion = false;
    this.escapeGrace = 0;
    this.knockbackTimer = 0;
    this.inwardPullG = 0;
    this.tangentialSpeed = 24;
    this.demoPhaseTimer = 0;
    this._normal = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._basis = new THREE.Matrix4();
  }

  breakFreeFromAntlion(outYaw) {
    this.trappedByAntlion = false;
    this.escapeGrace = 2.6;
    const a = outYaw + 0.35;
    this.pos.set(Math.sin(a) * 14.5, getDesertHeight(Math.sin(a) * 14.5, Math.cos(a) * 14.5), Math.cos(a) * 14.5);
    // High tangential + outward turbo burst back onto the upper rim!
    this.vel.set(Math.sin(a) * 14 + Math.cos(a) * 24, 0, Math.cos(a) * 14 - Math.sin(a) * 24);
    this.yaw = Math.atan2(this.vel.x, this.vel.z);
  }

  resetRimRide() {
    this.trappedByAntlion = false;
    this.escapeGrace = 1.0;
    this.pos.set(20.5, getDesertHeight(20.5, 0), 0);
    this.vel.set(0, 0, -25.0);
    this.yaw = Math.PI;
  }

  update(time, dt, input) {
    this.escapeGrace = Math.max(0, this.escapeGrace - dt);
    this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);

    if (this.trappedByAntlion) {
      for (const fl of this.boostFlames) fl.visible = !!(input && input.boost);
      for (const w of this.wheels) w.rotation.x += dt * 24;
      return;
    }

    let throttle = 0;
    let steer = 0;
    let boost = false;

    const r = Math.hypot(this.pos.x, this.pos.z) || 0.001;
    const radX = this.pos.x / r, radZ = this.pos.z / r; // outward radial unit vector
    const tanX = radZ, tanZ = -radX; // clockwise tangential rim-riding unit vector!

    if (!this.autoDemo && input) {
      throttle = (input.fwd ? 1 : 0) - (input.back ? 1 : 0);
      steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      boost = !!input.boost;
    } else {
      // Auto-Demo cycles smoothly between fast Wall-of-Death rim banking & letting the funnel drag it in for an ambush escape!
      this.demoPhaseTimer = (this.demoPhaseTimer + dt) % 13.0;
      const letSlipIn = this.demoPhaseTimer > 8.5 && this.demoPhaseTimer < 11.2;
      const desiredR = letSlipIn ? 6.5 : 19.2;
      const rErr = THREE.MathUtils.clamp((desiredR - r) * 0.14, -0.65, 0.65);
      const aimX = tanX + radX * rErr;
      const aimZ = tanZ + radZ * rErr;
      const desiredYaw = Math.atan2(aimX, aimZ);
      const diff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
      steer = THREE.MathUtils.clamp(diff * 2.4, -1, 1);
      throttle = letSlipIn ? 0.25 : 0.92;
      boost = !letSlipIn && r < 14.5;
    }

    const fwdX = Math.sin(this.yaw), fwdZ = Math.cos(this.yaw);
    const inFunnel = r < FUNNEL_RADIUS + 1.5;
    const depthFrac = inFunnel ? THREE.MathUtils.clamp(1.0 - r / FUNNEL_RADIUS, 0, 1) : 0;

    // Nonlinear traction loss & inward collapsing sand pull inside the funnel!
    const traction = 1.0 - depthFrac * 0.52;
    const engineForce = throttle * (boost ? 44.0 : 28.5) * traction;
    this.vel.x += fwdX * engineForce * dt;
    this.vel.z += fwdZ * engineForce * dt;

    // Inward cascading sand avalanche & steep conical gravity pull!
    const inwardPull = inFunnel ? (8.5 + Math.pow(depthFrac, 1.35) * 26.0) : 0;
    this.inwardPullG = inwardPull / 9.81;
    this.vel.x -= radX * inwardPull * dt;
    this.vel.z -= radZ * inwardPull * dt;

    // Lateral tire grip (reduced on loose funnel sand so car drifts sideways when slow!)
    const fwdSpd = this.vel.x * fwdX + this.vel.z * fwdZ;
    const latX = -fwdZ, latZ = fwdX;
    const latSpd = this.vel.x * latX + this.vel.z * latZ;
    const gripDecay = Math.min(1, dt * (2.6 + traction * 4.5));
    this.vel.x -= latX * latSpd * gripDecay;
    this.vel.z -= latZ * latSpd * gripDecay;

    // Sand rolling drag & speed cap
    const maxSpd = boost ? 38.0 : 28.5;
    const drag = Math.max(0, 1.0 - dt * (0.65 + depthFrac * 0.45));
    this.vel.x *= drag;
    this.vel.z *= drag;
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (spd > maxSpd) {
      this.vel.x = (this.vel.x / spd) * maxSpd;
      this.vel.z = (this.vel.z / spd) * maxSpd;
    }

    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, steer * 0.55, Math.min(1, dt * 10));
    const turnSign = fwdSpd >= -0.5 ? 1 : -1;
    this.yaw += steer * 2.15 * turnSign * Math.min(1, spd / 7.0 + 0.25) * dt;

    this.pos.x = THREE.MathUtils.clamp(this.pos.x + this.vel.x * dt, -52, 52);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z + this.vel.z * dt, -52, 52);
    this.pos.y = getDesertHeight(this.pos.x, this.pos.z);

    this.tangentialSpeed = Math.abs(this.vel.x * tanX + this.vel.z * tanZ);

    // Align chassis cleanly to the steep 3D conical sand slope normal (awesome Wall-of-Death banking tilt!)
    getDesertNormal(this.pos.x, this.pos.z, this._normal);
    const up = this._normal;
    const fwd3 = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right3 = new THREE.Vector3().crossVectors(up, fwd3).normalize();
    const trueFwd = new THREE.Vector3().crossVectors(right3, up).normalize();
    this._basis.makeBasis(right3, up, trueFwd);
    this._quat.setFromRotationMatrix(this._basis);

    this.root.position.copy(this.pos);
    this.root.quaternion.copy(this._quat);

    for (const p of this.frontPivots) p.rotation.y = this.steerAngle;
    for (const w of this.wheels) w.rotation.x += fwdSpd * 1.55 * dt;
    for (const fl of this.boostFlames) {
      fl.visible = boost;
      if (boost) fl.scale.set(1, 0.8 + Math.sin(time * 40) * 0.3, 1);
    }
  }
}
