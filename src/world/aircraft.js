import * as THREE from 'three';
import { fbm3, noise3, clamp, lerp, smoothstep, rng, TAU } from '../core/math.js';
import { Builder, blendToward, drift } from '../core/builder.js';
import { box, sheet, sheet2, tube, ball, boulder, crate, barrel } from '../core/kit.js';

// ---------------------------------------------------------------------------
// aircraft.js — runtime dressing for the hand-built procedural aircraft in
// planes.js: crash deformation (bend / sag / crush / twist / wing droop),
// weathering (per-vertex colour: dust / soot / snow / grime) and the debris
// field scattered around the wreck.
//
// Model frame:  +X = nose, +Y = up, +Z = starboard wing.  Origin at the
// fuselage centre-line, mid-body.  No external model files are loaded.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Crash deformation: bpy-baked tears stay put; here we bend / crush / buckle
// the whole airframe so it reads as a wreck rather than a parked airliner.
// All lengths are metres, positions in model space.
// ---------------------------------------------------------------------------
export function crashDeform(root, meta, opts = {}) {
  const L = meta.length, R = meta.radius;
  const o = {
    seed: 11, bend: 0.0, sag: 0.0, crush: 0.30, crushX: 0.15, crushW: 0.14,
    buckle: 0.05, noseFlat: 0.0, twist: 0.0, wingDroop: 0.0, wingDroopZ: 1.9,
    wingSign: 0, tailTwist: 0, bellyFlat: 0, flatten: 0.3,
    ...opts,
  };
  const { seed } = o;
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const P = m.geometry.attributes.position;
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
    for (let i = 0; i < P.count; i++) {
      v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m.matrixWorld);
      let x = v.x, y = v.y, z = v.z;
      const s = x / L;                                  // -0.5 tail … +0.5 nose
      const t = s + 0.5;                                // 0 tail … 1 nose

      // ---- longitudinal bend (side-slip buckled the spine) -------------------
      if (o.bend) {
        const prof = (t - 0.5);
        z += o.bend * L * (4 * prof * prof - 0.25) * 4;
        z += o.bend * L * 0.45 * fbm3(t * 3.1, 0.37, 0.71, 2, seed + 3);
        z += o.bend * L * 0.16 * Math.sin(t * 2.4 + 1.1);
      }
      // ---- nose pushed back / tail droop ------------------------------------
      if (o.sag) {
        y += o.sag * L * (s * s) * 4.0 * Math.sign(s >= 0 ? -1 : 1) * -1;
        y += o.sag * L * 0.35 * fbm3(t * 2.6, 1.7, 0.2, 2, seed + 5);
      }
      if (o.noseFlat && t > 0.86) {
        const k = smoothstep(0.86, 1.0, t);
        x -= o.noseFlat * L * k * k;
        y += o.noseFlat * L * 0.10 * k;
      }

      // ---- radial squash around the impact zone -----------------------------
      let k = 1.0;
      if (o.crush) {
        const d = (s - o.crushX) / o.crushW;
        k = 1.0 - o.crush * Math.exp(-d * d);
      }
      let dy = y, dz = z;
      if (k !== 1.0) {
        dy *= k;
        dz *= k * (0.72 + 0.28 * k);
      }
      // ---- buckling noise (keeps the hull from looking machined) ------------
      if (o.buckle) {
        const n1 = fbm3(x * 0.12, y * 0.16, z * 0.16, 3, seed + 7);
        const n2 = fbm3(x * 0.12 + 4.1, y * 0.16 + 2.3, z * 0.16 + 1.9, 3, seed + 9);
        const w = R * o.buckle * (0.6 + 0.7 * Math.abs(Math.sin(x * 0.08 + seed)));
        dy += n1 * w;
        dz += n2 * w;
      }
      // ---- twist about the long axis ---------------------------------------
      if (o.twist) {
        const a = o.twist * s + o.tailTwist * smoothstep(0.1, -0.5, s);
        const c = Math.cos(a), sn = Math.sin(a);
        const ny = dy * c - dz * sn, nz = dy * sn + dz * c;
        dy = ny; dz = nz;
      }
      // ---- wing droop / fold -------------------------------------------------
      if (o.wingDroop) {
        const az = Math.abs(dz);
        const z0 = o.wingDroopZ * R;
        if (az > z0) {
          const f = (az - z0) / (meta.span * 0.5 - z0 + 1e-6);
          const side = o.wingSign === 0 ? 1 : (dz * o.wingSign > 0 ? 1 : 0.12);
          dy -= o.wingDroop * meta.span * 0.5 * f * f * side;
        }
      }
      // ---- belly flattening (aircraft sits on its crumpled underside) -------
      if (o.bellyFlat && dy < -R * 0.55) {
        dy = -R * 0.55 + (dy + R * 0.55) * o.flatten;
      }
      v.set(x, dy, dz).applyMatrix4(inv);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    P.needsUpdate = true;
    m.geometry.computeBoundingSphere();
    m.geometry.computeBoundingBox();
  });
  return root;
}

// ---------------------------------------------------------------------------
// Weathering: multiplies each mesh's existing vertex colours by a weather tint
// (so the aircraft's own livery / roundels / camo stay intact).
//   grime — blotchy dirt + streaks along the length
//   dust  — sand / road dust caked on upward faces and packed in the lower hull
//   snow  — snow on every up-facing surface
//   soot  — black scorch plumes around heat sources (model-space points, metres)
// ---------------------------------------------------------------------------
export function weatherAircraft(root, cfg = {}) {
  const c = {
    seed: 3, dust: 0, dustHex: 0xd6a76a, dustY: -99, snow: 0, snowHex: 0xe8eef5,
    soot: [], grime: 0.18, scorchHex: 0x0a0908,
    ...cfg,
  };
  const dustC = new THREE.Color(c.dustHex), snowC = new THREE.Color(c.snowHex);
  const sootC = new THREE.Color(c.scorchHex), grimeC = new THREE.Color(0x3f3a33);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  root.updateMatrixWorld(true);

  root.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const g = m.geometry;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    let colAttr = g.attributes.color;
    if (!colAttr) {
      // no baked vertex colour: seed from the material colour
      const arr = new Float32Array(P.count * 3);
      const mc = (m.material && m.material.color) ? m.material.color : new THREE.Color(1, 1, 1);
      for (let i = 0; i < P.count; i++) { arr[i * 3] = mc.r; arr[i * 3 + 1] = mc.g; arr[i * 3 + 2] = mc.b; }
      colAttr = new THREE.BufferAttribute(arr, 3);
      g.setAttribute('color', colAttr);
      if (m.material) m.material.vertexColors = true;
    }
    const C = colAttr.array;
    for (let i = 0; i < P.count; i++) {
      v.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(m.matrixWorld);
      if (N) n.set(N.getX(i), N.getY(i), N.getZ(i)).transformDirection(m.matrixWorld);
      else n.set(0, 1, 0);
      let r = C[i * 3], gg = C[i * 3 + 1], b = C[i * 3 + 2];
      const mix = (tc, k) => {
        k = clamp(k, 0, 1);
        r = r * (1 - k) + tc.r * k; gg = gg * (1 - k) + tc.g * k; b = b * (1 - k) + tc.b * k;
      };
      const up = clamp(n.y, 0, 1);
      if (c.grime) {
        const gn = fbm3(v.x * 0.16, v.y * 0.16, v.z * 0.16, 3, c.seed + 1) * 0.5 + 0.5;
        const streak = fbm3(v.x * 0.35, v.y * 0.05, v.z * 0.9, 2, c.seed + 2) * 0.5 + 0.5;
        mix(grimeC, clamp((gn * 0.7 + streak * 0.45 - 0.42) * 1.6, 0, 1) * c.grime * 2.0 * 0.8);
      }
      if (c.dust) {
        const patch = fbm3(v.x * 0.09 + 3.1, v.y * 0.21, v.z * 0.09, 3, c.seed + 3) * 0.5 + 0.62;
        let k = (up * 0.85 + 0.2) * clamp(patch, 0, 1);
        if (v.y < c.dustY) k = Math.max(k, clamp((c.dustY - v.y) / 1.6, 0, 1) * 0.85);
        mix(dustC, k * c.dust);
      }
      if (c.snow) {
        const patch = fbm3(v.x * 0.11 + 7.3, v.y * 0.3, v.z * 0.11, 3, c.seed + 4) * 0.5 + 0.58;
        mix(snowC, smoothstep(0.25, 0.8, up) * clamp(patch, 0, 1) * c.snow);
      }
      for (const s of c.soot) {
        const dx = v.x - s.x, dy = v.y - s.y, dz = v.z - s.z;
        const rr0 = Math.sqrt(dx * dx + dy * dy * 0.5 + dz * dz);
        const ang = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz) + 0.001);
        const nz = fbm3(v.x * 0.35, v.y * 0.35, v.z * 0.35, 3, c.seed + 11) * 0.5 + 0.5;
        const rr = rr0 / (s.r ?? 6) * (1.0 - clamp(ang / 1.3, 0, 1) * 0.45);
        const k = (1 - smoothstep(0.25, 1.15, rr * (0.7 + nz * 0.65))) * (s.k ?? 0.85);
        mix(sootC, k);
      }
      C[i * 3] = r; C[i * 3 + 1] = gg; C[i * 3 + 2] = b;
    }
    colAttr.needsUpdate = true;
  });
  return root;
}

// ---------------------------------------------------------------------------
// Debris field — torn skin, frames, seats, gear, cowlings, cargo, scrap.
// Everything is placed relative to the wreck frame: origin at wreck centre,
// +X along the fuselage (nose), +Z out the starboard wing.
//   cfg.scale   size multiplier for parts (0.4 for a small biplane, 1 for a jet)
//   cfg.spread  lateral spread multiplier (1 = out to ~5 radii)
//   cfg.livery  { skin: [hexes], dark: hex, dust: hex } palette override
// ---------------------------------------------------------------------------
export function buildDebris(scene, cfg) {
  const {
    origin, yaw = 0, length: L = 60, radius: R = 3, seed = 7, count = 1,
    ground, groundMat, mode = 'desert', scale = 1, spread = 1, livery = null,
  } = cfg;
  const r = rng(seed);
  const b = new Builder('crash-debris');
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const K = scale;
  const place = (lx, lz) => {
    const x = origin.x + lx * ca + lz * sa, z = origin.z - lx * sa + lz * ca;
    return { x, y: ground ? ground(x, z) : 0, z };
  };
  const pal = livery ?? (mode === 'snow'
    ? { skin: [0x4d5545, 0x3b4436, 0x5a4a34, 0x2a2e2a, 0x1a1c20], dark: 0x2a2e2a, dust: 0xe2e8f0 }
    : mode === 'city'
      ? { skin: [0xe4e2dd, 0xc9c7c2, 0x9c9c9a, 0x6e6f6f, 0x4c4c4c], dark: 0x3b3835, dust: 0x9c9488 }
      : { skin: [0xcdb98a, 0xc6ae7c, 0xa89365, 0x8e7a52, 0xb7a273], dark: 0x4d4438, dust: 0xd8aa70 });
  const dustGround = pal.dust;

  // ---- curved skin panels, peeled outward like petals ------------------------
  const nPanels = Math.round(46 * count);
  for (let i = 0; i < nPanels; i++) {
    const lx = r.range(-L * 0.62, L * 0.68);
    const side = r.pick([-1, 1]);
    const lz = side * (R * r.range(0.5, 1.6) * spread + Math.abs(lx) * r.range(0.0, 0.16));
    const p = place(lx, lz);
    const w = r.range(0.55, 1.9) * K, h = r.range(0.45, 1.5) * K;
    const bend = r.range(0.2, 0.9);
    const col = r.pick(pal.skin);
    const rot = r.range(0, TAU), tilt = r.range(0.05, 0.7);
    const lift = r.range(0.02, 0.22) * K;
    const dirty = r.range(0.25, 0.75);
    const before = b.count;
    sheet2(b, 4, 5, (u, vv) => {
      const x = (u - 0.5) * w;
      const a = (vv - 0.5) * 2.2 * bend;
      return [x, Math.sin(a) * h * 0.55 * bend + 0.05 * K, (Math.cos(a) - 1) * h * 0.55 + (vv - 0.5) * h * 0.35];
    }, {
      color: (wx, wy, wz, nx, ny) => blendToward(col, dustGround, clamp(ny, 0, 1) * dirty + (mode === 'snow' ? 0.22 : 0)),
      aux: [0.8, 0.55, 0.25, 0],
    });
    bakeRange(b, before, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, rot, r.range(-0.4, 0.4), 'YXZ'))
      .setPosition(p.x, p.y + lift + 0.05 * K, p.z));
  }

  // ---- exposed airframe frames (arcs of ribs) --------------------------------
  const nRibs = Math.round(7 * count);
  for (let k = 0; k < nRibs; k++) {
    const lx = r.range(-L * 0.5, L * 0.55);
    const side = r.pick([-1, 1]);
    const lz = side * R * r.range(0.7, 1.4) * spread;
    const p = place(lx, lz);
    const rr = R * r.range(0.55, 0.9);
    const ry = r.range(0, TAU), tilt = r.range(-0.5, 0.5);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, ry, r.range(-0.3, 0.3), 'YXZ')).setPosition(p.x, p.y, p.z);
    const before = b.count;
    for (const off of [-0.28 * K, 0, 0.28 * K]) {
      const pts = [];
      for (let j = 0; j <= 8; j++) {
        const a = -0.5 + (j / 8) * 2.3;
        pts.push([off, Math.max(-0.15 * K, Math.sin(a) * rr * 0.95), -Math.cos(a) * rr * 0.75]);
      }
      tube(b, pts, 0.055 * Math.max(0.45, K), { color: r.pick(pal.skin), sides: 4 });
      tube(b, pts.map((q) => [q[0] + 0.12 * K, q[1] + 0.02 * K, q[2] + 0.03 * K]), 0.04 * Math.max(0.45, K), { color: pal.dark, sides: 4 });
    }
    for (let j = 0; j < 4; j++) {
      const a = r.range(-0.4, 1.5);
      const yy = Math.sin(a) * rr * 0.95, zz = -Math.cos(a) * rr * 0.75;
      tube(b, [[-0.3 * K, yy, zz], [0, yy + r.range(-0.05, 0.08), zz + r.range(-0.08, 0.12)], [0.3 * K, yy, zz]], 0.035 * Math.max(0.45, K), { color: pal.dark, sides: 4 });
    }
    bakeRange(b, before, m);
  }

  // ---- seats, torn rows sprayed downwind -----------------------------------------
  const nSeats = Math.round(26 * count);
  const seatCols = [0x7a2c1c, 0x8f3a24, 0x4d5560, 0x5c4a3c, 0x3c3f45];
  for (let i = 0; i < nSeats; i++) {
    const lx = r.range(-L * 0.42, L * 0.45);
    const side = r.pick([-1, 1]);
    const lz = side * r.range(R * 0.8, R * 3.6 * spread) * r.range(0.6, 1.4);
    const p = place(lx, lz);
    const col = r.pick(seatCols);
    const sc = r.range(0.85, 1.15) * Math.max(0.5, K);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r.range(-1.2, 1.2), r.range(0, TAU), r.range(-0.8, 0.8), 'YXZ'))
      .setPosition(p.x, p.y + 0.28 * sc, p.z);
    const before = b.count;
    box(b, 0, 0, 0, 0.46 * sc, 0.14 * sc, 0.48 * sc, { color: col, bevel: 0.03 * sc });
    box(b, -0.2 * sc, 0.3 * sc, 0, 0.12 * sc, 0.62 * sc, 0.46 * sc, { color: col, rz: -0.18, bevel: 0.03 * sc });
    box(b, 0.1 * sc, 0.36 * sc, 0, 0.05 * sc, 0.05 * sc, 0.44 * sc, { color: 0x9a9a9a, bevel: 0.01 * sc });
    box(b, 0, -0.12 * sc, 0, 0.05 * sc, 0.2 * sc, 0.42 * sc, { color: 0x55585c, bevel: 0.01 * sc });
    bakeRange(b, before, m);
  }

  // ---- landing gear struts & wheels ----------------------------------------------
  const nGear = Math.max(1, Math.round(4 * count));
  for (let i = 0; i < nGear; i++) {
    const p = place(r.range(-L * 0.3, L * 0.35), r.pick([-1, 1]) * R * r.range(1.2, 2.6) * spread);
    const ry = r.range(0, TAU);
    const before = b.count;
    tube(b, [[0, 0, 0], [0.4 * K, 0.5 * K, 0.1 * K], [0.9 * K, 0.8 * K, 0.25 * K]], 0.11 * K, { color: 0x6b7075, sides: 6 });
    tube(b, [[0.2 * K, 0.25 * K, 0.05 * K], [0.7 * K, 0.35 * K, -0.25 * K]], 0.06 * K, { color: 0x53575b, sides: 5 });
    const wg = new THREE.CylinderGeometry(0.62 * K, 0.62 * K, 0.42 * K, 16);
    wg.rotateZ(Math.PI / 2);
    b.at(0.95 * K, 0.82 * K, 0.28 * K, r.range(-0.3, 0.3), 0, r.range(-0.4, 0.4), 1, 1, 1, (bb) => bb.add(wg, { color: 0x1d1d1f }));
    wg.dispose();
    const hub = new THREE.CylinderGeometry(0.26 * K, 0.26 * K, 0.46 * K, 12);
    hub.rotateZ(Math.PI / 2);
    b.at(0.95 * K, 0.82 * K, 0.28 * K, 0, 0, 0, 1, 1, 1, (bb) => bb.add(hub, { color: 0x8a8d90 }));
    hub.dispose();
    bakeRange(b, before, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r.range(-0.25, 0.25), ry, r.range(-0.25, 0.25), 'YXZ')).setPosition(p.x, p.y + 0.3 * K, p.z));
  }

  // ---- engine parts: cowling rings, fan disc, prop blades --------------------------
  const nEng = Math.max(1, Math.round(3 * count));
  for (let i = 0; i < nEng; i++) {
    const p = place(r.range(-L * 0.1, L * 0.3), r.pick([-1, 1]) * R * r.range(2.0, 4.2) * spread);
    const rr = r.range(0.9, 1.5) * Math.max(0.35, R / 3.2) * K;
    const before = b.count;
    const ring = new THREE.CylinderGeometry(rr, rr * 1.04, rr * 1.5, 20, 1, true);
    ring.rotateZ(Math.PI / 2);
    b.at(0, rr * 0.9, 0, 0, Math.PI / 2, 0, 1, 1, 1, (bb) => bb.add(ring, { color: r.pick(pal.skin), aux: [0.75, 0.4, 0.3, 0] }));
    ring.dispose();
    const fan = new THREE.CylinderGeometry(rr * 0.96, rr * 0.9, rr * 0.3, 20);
    fan.rotateZ(Math.PI / 2);
    b.at(-0.1 * K, rr * 0.9, 0, 0, Math.PI / 2, 0, 1, 1, 1, (bb) => bb.add(fan, { color: 0x2a2c30 }));
    fan.dispose();
    const hubg = new THREE.ConeGeometry(rr * 0.22, rr * 0.5, 12);
    hubg.rotateZ(-Math.PI / 2);
    b.at(-0.25 * K, rr * 0.9, 0, 0, Math.PI / 2, 0, 1, 1, 1, (bb) => bb.add(hubg, { color: 0x8a8d90 }));
    hubg.dispose();
    bakeRange(b, before, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, r.range(0, TAU), r.range(-0.2, 0.2), 'YXZ')).setPosition(p.x, p.y, p.z));
  }

  // ---- luggage, cargo, crates ------------------------------------------------------
  const nBox = Math.round(22 * count);
  for (let i = 0; i < nBox; i++) {
    const p = place(r.range(-L * 0.45, L * 0.5), r.pick([-1, 1]) * R * r.range(1.1, 4.0) * spread);
    const col = r.pick([0x5a4632, 0x6d5a42, 0x3e4a5c, 0x7a3a2c, 0x2e3136, 0x8a7a5c]);
    const w = r.range(0.45, 1.1) * K, h = r.range(0.3, 0.8) * K, d = r.range(0.4, 0.9) * K;
    box(b, p.x, p.y + h * 0.35, p.z, w, h, d, {
      ry: r.range(0, TAU), rx: r.range(-0.3, 0.3), rz: r.range(-0.3, 0.3), bevel: 0.05 * K,
      color: (wx, wy, wz, nx, ny) => blendToward(col, dustGround, clamp(ny, 0, 1) * r.range(0.2, 0.55)),
      aux: [0.8, 0.45, 0.2, 0],
    });
  }
  // small scrap: twisted struts, rods, glass shards, splinters
  const nScrap = Math.round(120 * count);
  for (let i = 0; i < nScrap; i++) {
    const p = place(r.range(-L * 0.7, L * 0.8), r.pick([-1, 1]) * r.range(R * 0.55, R * 5.5 * spread));
    if (r() < 0.5) {
      const len = r.range(0.35, 1.5) * K;
      box(b, p.x, p.y + r.range(0.03, 0.16) * K, p.z, len, r.range(0.03, 0.09) * K, r.range(0.04, 0.16) * K, {
        ry: r.range(0, TAU), rz: r.range(-0.9, 0.9), color: r.pick([0x7d8084, 0x5c5f63, 0x9a9c9e, 0x4a4a4a]), bevel: 0.012 * K, aux: [0.7, 0.5, 0.3, 0],
      });
    } else {
      const s = r.range(0.08, 0.32) * K;
      box(b, p.x, p.y + s * 0.25, p.z, s, s * 0.25, s * r.range(0.6, 1.6), {
        ry: r.range(0, TAU), rz: r.range(-0.5, 0.5), color: r.pick(pal.skin), bevel: 0.02 * K, aux: [0.75, 0.5, 0.4, 0],
      });
    }
  }

  const mesh = b.toMesh(groundMat, { name: 'Wreck debris' });
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// transform just the vertices appended since `startIndex` (builder vertex count)
function bakeRange(b, startIndex, m) {
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const v = new THREE.Vector3();
  for (let i = startIndex; i < b.count; i++) {
    const k = i * 3;
    v.set(b.pos[k], b.pos[k + 1], b.pos[k + 2]).applyMatrix4(m);
    b.pos[k] = v.x; b.pos[k + 1] = v.y; b.pos[k + 2] = v.z;
    v.set(b.nor[k], b.nor[k + 1], b.nor[k + 2]).applyMatrix3(nm).normalize();
    b.nor[k] = v.x; b.nor[k + 1] = v.y; b.nor[k + 2] = v.z;
  }
}

// Create a THREE.Mesh from a Builder, returning it (used by scenes for custom
// crash-site props such as rubble piles and snow banks).
export function addBuilder(scene, b, mat, name) {
  const mesh = b.toMesh(mat, { name });
  mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
