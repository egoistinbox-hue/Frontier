import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial, makeSoftDiscTexture } from '../core/materials.js';
import { Builder, blendToward } from '../core/builder.js';
import { rng, clamp, lerp, smoothstep, fbm, TAU, DEG, mixHex } from '../core/math.js';
import { tube, box, boulder } from '../core/kit.js';
import { cameraPresets } from './presets.js';
import { loadAircraft, crashDeform, weatherAircraft, buildDebris } from './aircraft.js';
import { heightfieldGeometry } from './crashterrain.js';
import { smokeColumn, firePlume, dustHaze, makeEmberLights } from './crashfx.js';

// ---------------------------------------------------------------------------
// SCENE 3 — "Whiteout": a twin-engine propliner forced down on a frozen
// plateau at dusk. Hard belly landing, nose torn open, one engine torn off
// and buried in a snow drift, tail slewed; a small fire smoulders in the
// fuselage breach. Low blue-hour sun, snow-laden ground, spindrift and
// falling snow; the wreck is half-buried in wind-packed drifts.
// ---------------------------------------------------------------------------

export const crashSnowPresets = cameraPresets.crashSnow;

const SNOW = { light: 0xe9eef4, mid: 0xd6dde6, shade: 0xa9b6c7, deep: 0x8593a8, ice: 0xc4d2e0, rock: 0x4f5258, rockDark: 0x35383d };

export async function createCrashSnowScene(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const seed = 73;

  const atmos = new Atmos(renderer, scene, {
    zenith: 0x1b2a44,
    horizon: 0xc7a898,
    ground: 0x7e8796,
    sunColor: 0xffc794,
    sunDir: [-0.70, 0.105, -0.58],
    sunIntensity: 2.2,
    hemiIntensity: 0.88,
    skyLight: 0x9fb8dc,
    bounceLight: 0x93a1b6,
    fogColor: 0x93a3b8,
    fogDensity: 0.0045,
    shadowSize: 80,
    shadowMap: opts.shadowMap ?? 2048,
    envIntensity: 0.9,
    skyExposure: 0.86,
    haze: 0.62,
    sunSize: 0.0011,
    stars: 0.7,
    envSunBoost: 2.0,
  });

  const { root, meta } = await loadAircraft('propliner');
  const L = meta.length, R = meta.radius;

  const wreck = { x: 0, z: 0, y: 0, yaw: 0.34, pitch: 0.035, roll: 0.30 };
  const cy = Math.cos(wreck.yaw), sy = Math.sin(wreck.yaw);

  crashDeform(root, meta, {
    seed: 83, bend: 0.012, sag: 0.012, crush: 0.22, crushX: 0.44, crushW: 0.16,
    buckle: 0.038, noseFlat: 0.22, twist: 0.04, wingDroop: 0.07, wingDroopZ: 2.4,
    wingSign: 0, bellyFlat: 1, flatten: 0.3,
  });
  weatherAircraft(root, {
    seed: 13, grime: 0.2, snow: 0.72, snowHex: SNOW.light, dust: 0.2, dustHex: 0xb9c2cd,
    soot: [{ x: -L * 0.10, y: 0.7, z: 0.6, r: 5.6, k: 0.85 }, { x: L * 0.10, y: 0.6, z: -1.4, r: 3.2, k: 0.55 }],
  });

  const hullM = new THREE.Matrix4()
    .makeRotationY(wreck.yaw)
    .multiply(new THREE.Matrix4().makeRotationZ(wreck.pitch))
    .multiply(new THREE.Matrix4().makeRotationX(wreck.roll))
    .setPosition(wreck.x, 0, wreck.z);
  const hullPivot = new THREE.Group();
  hullPivot.matrixAutoUpdate = false;   // pose is driven via hullM (see settle below)
  hullPivot.matrix.copy(hullM);
  scene.add(hullPivot);

  const P = (lx, lz) => ({ x: wreck.x + lx * cy + lz * sy, z: wreck.z - lx * sy + lz * cy });
  const lc = (x, z) => ({ lx: (x - wreck.x) * cy - (z - wreck.z) * sy, lz: (x - wreck.x) * sy + (z - wreck.z) * cy });

  // ---- snowfield: rolling drifts, a ploughed furrow, burial drifts on the lee ------
  const furrow = (x, z) => {
    const { lx, lz } = lc(x, z);
    const along = clamp(1 - (lx + 2) / (0.6 * L), 0, 1);
    const core = Math.exp(-Math.pow(lz / (R * 1.5), 2)) * smoothstep(0, 0.3, along);
    let h = -0.7 * core * (0.5 + 0.5 * smoothstep(0.2, 1.0, along));
    // pushed-up snow ridges both sides + high pile against the nose
    const rim = Math.exp(-Math.pow(Math.abs(lz) / (R * 1.9) - 1.0, 2) * 8) * core;
    h += rim * 0.55;
    const bow = Math.exp(-Math.pow((lx - 0.52 * L) / (0.12 * L), 2)) * Math.exp(-Math.pow(lz / (R * 2.4), 2));
    h += bow * 1.5;
    // lee drift banked over the down (starboard) wing
    const dr = Math.exp(-Math.pow((lx + 3) / (0.3 * L), 2)) * Math.exp(-Math.pow((lz - R * 3.4) / (R * 1.9), 2));
    h += dr * 0.9;
    return h;
  };
  const heightAt = (x, z) => {
    let h = fbm(x * 0.018, z * 0.018, 3, 5) * 2.2 + fbm(x * 0.06, z * 0.06, 2, 9) * 0.45;
    h += Math.sin(x * 0.05 + z * 0.035) * 0.8;
    h += furrow(x, z);
    return h;
  };
  {
    const gy = heightAt(wreck.x, wreck.z);
    wreck.y = gy + R * 1.22;
    hullM.setPosition(wreck.x, wreck.y, wreck.z);
    hullPivot.matrix.copy(hullM);
    hullPivot.matrixWorld.copy(hullM);
    hullPivot.matrixWorldNeedsUpdate = true;
  }
  hullPivot.add(root);
  hullPivot.updateMatrixWorld(true);

  const snowMat = createSurfaceMaterial({
    flatShading: false, roughness: 0.92, metalness: 0.0, sheen: 0.12, panel: 0.0,
    envMapIntensity: 0.55, macroScale: 0.8, waterY: -1000, wetStrength: 0,
    rustColor: 0x8a8f9a, rustLight: 0xaeb6c2,
  });
  const gGeo = heightfieldGeometry({
    size: 560, seg: 420, heightAt,
    colorAt: (x, z, y, slope, out) => {
      let hex = mixHex(SNOW.mid, SNOW.light, clamp(fbm(x * 0.04, z * 0.04, 3, 3) * 0.5 + 0.5, 0, 1));
      hex = mixHex(hex, SNOW.shade, clamp(fbm(x * 0.09 + 7, z * 0.09, 2, 8) * 0.5 + 0.5, 0, 1) * 0.35);
      // wind-scoured ice patches
      const ice = fbm(x * 0.03 + 13, z * 0.03 + 5, 2, 11);
      if (ice > 0.28) hex = mixHex(hex, SNOW.ice, clamp((ice - 0.28) * 3.0, 0, 0.55));
      // steep drifts fall into blue shadow
      hex = mixHex(hex, SNOW.deep, clamp(slope * 0.7, 0, 0.5));
      const f = furrow(x, z);
      if (f < -0.15) hex = mixHex(hex, mixHex(SNOW.deep, 0x6a7280, 0.5), clamp(-f / 1.5, 0, 0.7));
      out.setHex(hex);
    },
  });
  const groundMesh = new THREE.Mesh(gGeo, snowMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'Snowfield';
  scene.add(groundMesh);

  // ---- distant ridge line: a low torn silhouette band fading into the haze --------
  {
    const b = new Builder('ridges');
    const r = rng(741);
    const R0 = 235;
    const N = 160, M = 3;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const hgt = 8 + Math.abs(fbm(Math.cos(a) * 3.2 + 5, Math.sin(a) * 3.2, 3, 3)) * 26 + Math.abs(fbm(Math.cos(a) * 9.5, Math.sin(a) * 9.5 + 2, 2, 7)) * 7;
      pts.push({ a, hgt });
    }
    const pos = [], col = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const p = pts[i % N];
      const rr = R0 + fbm(Math.cos(p.a) * 4, Math.sin(p.a) * 4, 2, 9) * 18;
      for (let j = 0; j <= M; j++) {
        const t = j / M;
        const y = t * p.hgt - 6;
        pos.push(Math.cos(p.a) * rr, y, Math.sin(p.a) * rr);
        const c = new THREE.Color().setHex(mixHex(0x7d8fa6, 0x9fb0c4, t * 0.8 + 0.15));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j, b2 = (i + 1) * (M + 1) + j;
        idx.push(a, a + 1, b2, b2, a + 1, b2 + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, mat);
    m.name = 'Ridges';
    scene.add(m);
    void r; void b;
  }

  // ---- wind-packed snow drifts snagged along the downwind flank and wing roots ----
  {
    const b = new Builder('drifts');
    const r = rng(918);
    for (let i = 0; i < 12; i++) {
      const lx = r.range(-L * 0.40, L * 0.42), lz = r.sign() * R * r.range(1.15, 2.4);
      const p = P(lx, lz);
      const gy = heightAt(p.x, p.z);
      const s = r.range(1.0, 2.0);
      boulder(b, p.x, gy + s * 0.10, p.z, s * r.range(1.3, 2.1), s * 0.34, s * r.range(0.9, 1.5), {
        seed: 300 + i, detail: 2, flatten: true, ry: wreck.yaw + r.range(-0.4, 0.4),
        color: (wx, wy, wz, nx, ny) => mixHex(SNOW.mid, SNOW.light, clamp(ny, 0, 1) * 0.9),
        aux: [0.95, 0, 0, 0],
      });
    }
    const m = b.toMesh(snowMat, { name: 'Burial drifts' });
    m.receiveShadow = true; m.castShadow = false;
    scene.add(m);
  }

  // ---- wreck debris + scattered ice-crusted rocks -----------------------------------
  const debrisMat = createSurfaceMaterial({
    roughness: 0.84, metalness: 0.22, sheen: 0.24, panel: 0.6, envMapIntensity: 0.6,
    macroScale: 1.3, waterY: -1000, wetStrength: 0, sandDust: 0.5, sandColor: 0xdfe6ee,
    rustColor: 0x5a4636, rustLight: 0x8a7058,
  });
  buildDebris(scene, { origin: { x: wreck.x, z: wreck.z }, yaw: wreck.yaw, length: L, radius: R, seed: 99, count: 0.72, ground: heightAt, groundMat: debrisMat, mode: 'snow' });
  {
    const b = new Builder('rocks');
    const r = rng(202);
    for (let i = 0; i < 20; i++) {
      let x = r.range(-150, 150), z = r.range(-150, 150);
      if (Math.hypot(x, z) < 22) continue;
      const y = heightAt(x, z);
      const s = r.range(0.5, 2.2);
      boulder(b, x, y + s * 0.12, z, s, s * r.range(0.5, 0.85), s * r.range(0.7, 1.2), {
        seed: 400 + i, detail: 1,
        color: (wx, wy, wz, nx, ny) => mixHex(SNOW.rock, SNOW.rockDark, clamp(fbm(wx * 0.3, wz * 0.3, 2, 4) * 0.5 + 0.5, 0, 1)),
        aux: [0.85, 0, 0.15, 0],
      });
      // snow cap on the rock
      boulder(b, x, y + s * 0.42, z, s * 0.82, s * 0.32, s * 0.74, {
        seed: 450 + i, detail: 1, flatten: true,
        color: (wx, wy, wz, nx, ny) => mixHex(SNOW.mid, SNOW.light, clamp(ny, 0, 1)),
        aux: [0.95, 0, 0, 0],
      });
    }
    const m = b.toMesh(snowMat, { name: 'Outcrops' });
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // ---- torn-off engine lying in the drift, plus a wing-tip section -------------------
  {
    const b = new Builder('engine-wreck');
    const p = P(L * 0.02, R * 4.4);
    const gy = heightAt(p.x, p.z);
    const rr = 1.05;
    const engM = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.2, 1.1, 0.55, 'YXZ')).setPosition(p.x, gy + 0.75, p.z);
    const ring = new THREE.CylinderGeometry(rr, rr * 1.06, rr * 2.0, 20, 1, true);
    ring.rotateZ(Math.PI / 2);
    const fan = new THREE.CylinderGeometry(rr * 0.95, rr * 0.88, rr * 0.3, 20);
    fan.rotateZ(Math.PI / 2);
    const hub = new THREE.ConeGeometry(rr * 0.22, rr * 0.55, 12);
    hub.rotateZ(-Math.PI / 2);
    const before = b.count;
    b.at(0, 0, 0, 0, 0, 0, 1, 1, 1, (bb) => {
      bb.at(0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1, (b3) => b3.add(ring, { color: 0xb9bcc0, aux: [0.7, 0.4, 0.3, 0] }));
      bb.at(-0.1, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1, (b3) => b3.add(fan, { color: 0x23252a }));
      bb.at(-0.25, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1, (b3) => b3.add(hub, { color: 0x8a8d90 }));
      bb.add(new THREE.CylinderGeometry(0.28, 0.34, 1.6, 10).rotateZ(Math.PI / 2), { color: 0x4a4d52 });
    });
    ring.dispose(); fan.dispose(); hub.dispose();
    bakeRange(b, before, engM);
    const m = b.toMesh(debrisMat, { name: 'Torn-off engine' });
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // ---- small smouldering fire in the breach + smoke & embers -------------------------
  const fp = P(-L * 0.06, 0.4);
  const fgy = heightAt(fp.x, fp.z);
  const fire1 = firePlume(scene, { origin: { x: fp.x, y: fgy + 0.6, z: fp.z }, height: 2.8, width: 1.1, count: 22, seed: 5, sizeScale: 150 });
  const smoke1 = smokeColumn(scene, {
    origin: { x: fp.x, y: fgy + 0.9, z: fp.z }, count: 300, life: 20, height: 40, spread: 1.8,
    startSize: 2.4, endSize: 20, opacity: 0.14, glow: 0.55, seed: 15, sizeScale: 190, windAmt: 0.8,
    darkHex: 0x15171a, lightHex: 0x8d95a0, glowHex: 0xff7a2a, wind: new THREE.Vector3(-1.0, 0, -0.55),
  });
  const embers = makeEmberLights(scene, [{ x: fp.x, y: fgy + 1.4, z: fp.z, intensity: 95, distance: 26, color: 0xff7a30 }]);

  // ---- falling snow (soft points) + blowing spindrift ---------------------------------
  const SN = 2600;
  const sPos = new Float32Array(SN * 3);
  const sCol = new Float32Array(SN * 3);
  const sSeed = [];
  const sr = rng(55);
  const cA = new THREE.Color(0xffffff), cB = new THREE.Color(0xbfd0e4), tc = new THREE.Color();
  for (let i = 0; i < SN; i++) {
    const s = { x: sr.range(-85, 85), y: sr.range(0, 46), z: sr.range(-85, 85), v: sr.range(2.4, 5.2), ph: sr.range(0, TAU), sp: sr.range(0.5, 1.4) };
    sSeed.push(s);
    tc.copy(cA).lerp(cB, sr());
    sCol[i * 3] = tc.r; sCol[i * 3 + 1] = tc.g; sCol[i * 3 + 2] = tc.b;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const snowPts = new THREE.Points(sGeo, new THREE.PointsMaterial({
    size: 0.34, sizeAttenuation: true, vertexColors: true, map: makeSoftDiscTexture(64, 0.1),
    transparent: true, opacity: 0.88, depthWrite: false, alphaTest: 0.02, fog: true,
  }));
  snowPts.frustumCulled = false;
  scene.add(snowPts);
  const spindrift = dustHaze(scene, { count: 380, area: 100, windX: -7.5, windZ: -4.0, ground: heightAt, hex: 0xdfe7f0, hex2: 0xffffff, opacity: 0.55, pointSize: 0.55, seed: 21, maxH: 3.5 });

  const camera = new THREE.PerspectiveCamera(46, 1, 0.12, 2600);
  const state = {
    scene, camera, atmos, heightAt, wreck, meta,
    name: 'crashSnow', time: 0,
    focus: new THREE.Vector3(wreck.x, wreck.y + 2, wreck.z),
    update(dt) {
      this.time += dt;
      atmos.update(dt, camera);
      atmos.updateShadow(this.focus);
      fire1.update(dt);
      smoke1.update(dt, this.time);
      embers.update(dt, this.time);
      spindrift.update(dt, this.time);
      // falling snow: drift with wind, wrap around the camera
      const cx = camera.position.x, cz = camera.position.z;
      for (let i = 0; i < SN; i++) {
        const s = sSeed[i];
        s.y -= s.v * dt;
        s.x += (-1.4 + Math.sin(this.time * 1.3 + s.ph) * 0.9) * dt * s.sp;
        s.z += (-0.8 + Math.cos(this.time * 1.1 + s.ph) * 0.7) * dt * s.sp;
        if (s.y < -1) { s.y += 46; s.x = cx + sr.range(-85, 85); s.z = cz + sr.range(-85, 85); }
        sPos[i * 3] = s.x; sPos[i * 3 + 1] = s.y; sPos[i * 3 + 2] = s.z;
      }
      sGeo.attributes.position.needsUpdate = true;
      if (opts.onUpdate) opts.onUpdate(this, dt);
    },
    applyPreset(p) {
      camera.fov = p.fov ?? 46;
      camera.position.set(...p.pos);
      camera.lookAt(...p.look);
      camera.near = p.near ?? 0.12; camera.far = p.far ?? 2600;
      camera.updateProjectionMatrix();
      this.focus.set(...(p.focus ?? p.look));
    },
  };
  state.applyPreset(crashSnowPresets[0]);
  return state;
}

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
