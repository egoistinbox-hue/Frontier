import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial, makeSoftDiscTexture } from '../core/materials.js';
import { Builder, blendToward } from '../core/builder.js';
import { rng, clamp, lerp, smoothstep, fbm, TAU, DEG, mixHex } from '../core/math.js';
import { tube, box, boulder, crate, barrel, sheet2 } from '../core/kit.js';
import { cameraPresets } from './presets.js';
import { loadAircraft, crashDeform, weatherAircraft, buildDebris } from './aircraft.js';
import { heightfieldGeometry } from './crashterrain.js';
import { smokeColumn, firePlume, dustHaze } from './crashfx.js';

// ---------------------------------------------------------------------------
// SCENE 1 — "Dune Grave": a widebody airliner belly-landed and ploughed
// half-buried through an orange dune field. Nose dug into the lee slope, the
// hull broke its back and slewed, one wing buried, the other torn back;
// exposed frames and cabin rows look out over the sand. Low golden sun,
// drifting spindrift, a thin smoke plume from the port engine.
// ---------------------------------------------------------------------------

export const crashDesertPresets = cameraPresets.crashDesert;

export async function createCrashDesertScene(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const seed = 41;

  const atmos = new Atmos(renderer, scene, {
    zenith: 0x2f63ad,
    horizon: 0xf3d3a1,
    ground: 0xc07a3c,
    sunColor: 0xffcf8e,
    sunDir: [-0.72, 0.34, 0.42],
    sunIntensity: 4.6,
    hemiIntensity: 0.62,
    skyLight: 0xbcd2ec,
    bounceLight: 0xd9924e,
    fogColor: 0xecc894,
    fogDensity: 0.0026,
    shadowSize: 96,
    shadowMap: opts.shadowMap ?? 2048,
    envIntensity: 0.85,
    skyExposure: 1.0,
    haze: 1.15,
    sunSize: 0.0016,
  });

  const { root, meta } = await loadAircraft('cargo_widebody');
  const L = meta.length, R = meta.radius;

  // ---- wreck pose: yawed off the flight path, rolled 26°, nose buried ----------
  const wreck = {
    x: -6, z: 0, y: 0,
    yaw: 0.22,          // rad, nose toward +X / slightly +Z
    roll: -0.44,        // port wing down into sand (rotation about the long axis)
    pitch: -0.10,       // nose down
  };
  const cy = Math.cos(wreck.yaw), sy = Math.sin(wreck.yaw);

  // ---- deformed hull ------------------------------------------------------------
  crashDeform(root, meta, {
    seed: 31, bend: 0.013, sag: 0.012, crush: 0.26, crushX: 0.34, crushW: 0.15,
    buckle: 0.042, noseFlat: 0.05, twist: 0.05, wingDroop: 0.085, wingDroopZ: 2.3,
    wingSign: 1, bellyFlat: 1, flatten: 0.45,
  });
  weatherAircraft(root, {
    seed: 5, grime: 0.26, dust: 0.78, dustHex: 0xd9a566, dustY: -R * 0.5,
    soot: [{ x: -L * 0.08, y: 1.3, z: 4.5, r: 8.5, k: 0.8 }, { x: L * 0.30, y: 1.5, z: 1.5, r: 4.5, k: 0.5 }],
  });

  // hull group matrix: model origin sits at the fuselage centre, ~1.6 m above the
  // sand surface after the roll; the nose half is buried by the deformed geometry.
  const hullM = new THREE.Matrix4()
    .makeRotationY(wreck.yaw)
    .multiply(new THREE.Matrix4().makeRotationZ(wreck.pitch))
    .multiply(new THREE.Matrix4().makeRotationX(wreck.roll))
    .setPosition(wreck.x, 0, wreck.z);
  const hullPivot = new THREE.Group();
  hullPivot.matrixAutoUpdate = false;   // pose is driven via hullM (see settle below)
  hullPivot.matrix.copy(hullM);
  scene.add(hullPivot);

  // ---- sand terrain: dunes + a ploughed trench under the hull ------------------
  const P = (lx, lz) => ({ x: wreck.x + lx * cy + lz * sy, z: wreck.z - lx * sy + lz * cy });
  const lc = (x, z) => ({ lx: (x - wreck.x) * cy - (z - wreck.z) * sy, lz: (x - wreck.x) * sy + (z - wreck.z) * cy });
  const trench = (x, z) => {
    const { lx, lz } = lc(x, z);
    // a long plough furrow along the ground track, deepest at the nose where the
    // airframe dug in; the hull rides in the trough with its belly below grade
    const noseEnd = 0.5 * L * 1.04;
    const t = clamp((lx + 0.62 * L) / (1.66 * L), 0, 1);
    const along = smoothstep(0, 0.16, t) * (1 - smoothstep(0.80, 1.0, t) * 0.85);
    const d = lz / (R * 1.55);
    const core = Math.exp(-d * d * 1.05) * along;
    let h = -2.5 * core;
    // pushed-up sand berm each side of the furrow
    const rim = Math.exp(-Math.pow(Math.abs(lz) / (R * 1.95) - 1.0, 2) * 7.0) * along;
    h += rim * 0.85;
    // bow wave piled in front of the nose
    const bow = Math.exp(-Math.pow((lx - noseEnd) / (0.10 * L), 2)) * Math.exp(-Math.pow(lz / (R * 2.1), 2));
    h += bow * 2.6;
    // feather drift over the outer port wing (behind the hull, down-slope)
    const drift = Math.exp(-Math.pow((lx + 6) / (0.26 * L), 2)) * Math.exp(-Math.pow((lz + R * 3.6) / (R * 2.2), 2));
    h += drift * 1.3;
    return h;
  };
  const heightAt = (x, z) => duneRaw(x, z) + trench(x, z);
  function duneRaw(x, z) {
    // wind from the north-west: big transverse waves + a cross set + ripples
    const u = x * 0.82 + z * 0.57;
    const v = -x * 0.57 + z * 0.82;
    const w1 = Math.sin(u * 0.042 + fbm(x * 0.012, z * 0.012, 2, 3) * 3.2);
    const s1 = 0.5 + 0.5 * w1;
    let h = Math.pow(s1, 1.7) * 9.5;
    const w2 = Math.sin(v * 0.075 + u * 0.02 + fbm(x * 0.02 + 4, z * 0.02, 2, 9) * 4.0);
    h += Math.pow(0.5 + 0.5 * w2, 1.5) * 3.2;
    h += fbm(x * 0.006, z * 0.006, 3, 15) * 3.0;
    // ripples (fine, perpendicular to wind)
    h += Math.sin(v * 1.1 + u * 0.35 + fbm(x * 0.05, z * 0.05, 2, 21) * 5.0) * 0.07;
    h -= 4.6;
    // open a shallow bowl around the crash site: gentle sand near the wreck,
    // full dune relief only on the surrounding ridges
    const d = Math.hypot(x - wreck.x, z - wreck.z);
    const fade = smoothstep(44, 128, d);
    const flat = fbm(x * 0.022, z * 0.022, 3, 15) * 1.5 + Math.sin(x * 0.045 + z * 0.03) * 0.3;
    return lerp(flat, h, fade);
  }
  // settle the wreck on the trench floor: sample the dune height under the hull
  {
    // hull axis sits ~0.42R above the furrow floor: belly and both inboard
    // engines are swallowed, the window line stays just clear of the sand
    wreck.y = heightAt(wreck.x, wreck.z) + R * 0.42;
    hullM.setPosition(wreck.x, wreck.y, wreck.z);
    hullPivot.matrix.copy(hullM);
    hullPivot.matrixWorld.copy(hullM);
    hullPivot.matrixWorldNeedsUpdate = true;
  }
  hullPivot.add(root);
  hullPivot.updateMatrixWorld(true);

  const sandPal = { mid: 0xd9985a, light: 0xf0bd80, deep: 0xb06f3a, shadow: 0x8a5228, crest: 0xf6cf9a, hard: 0x9b6a48 };
  const groundMat = createSurfaceMaterial({
    flatShading: false, roughness: 0.95, metalness: 0.0, sheen: 0.05, panel: 0.0,
    envMapIntensity: 0.45, macroScale: 0.7, waterY: -1000, wetStrength: 0,
    rustColor: 0x7a4a22, rustLight: 0xa9743c,
  });
  const groundMat2 = groundMat;
  const gGeo = heightfieldGeometry({
    size: 640, seg: 400, heightAt, focus: { x: wreck.x, z: wreck.z }, tight: 0.17,
    colorAt: (x, z, y, slope, out) => {
      const t = clamp((y + 6) / 12, 0, 1);
      let hex = mixHex(sandPal.deep, sandPal.mid, smoothstep(0, 0.4, t));
      hex = mixHex(hex, sandPal.light, smoothstep(0.35, 0.95, t) * 0.7);
      hex = mixHex(hex, sandPal.crest, smoothstep(0.78, 1.0, t) * 0.55);
      const blot = fbm(x * 0.02 + 3, z * 0.02, 3, 7);
      hex = mixHex(hex, blot > 0 ? sandPal.crest : sandPal.deep, Math.abs(blot) * 0.3);
      const rip = Math.sin(x * 0.9 + z * 0.5 + fbm(x * 0.04, z * 0.04, 2, 5) * 6) * 0.5 + 0.5;
      hex = mixHex(hex, rip > 0.5 ? sandPal.light : sandPal.shadow, Math.abs(rip - 0.5) * 0.2);
      // trench floor: damp, compacted, scoured
      const tr = trench(x, z);
      if (tr < 0) hex = mixHex(hex, sandPal.deep, clamp(-tr / 3.2, 0, 1) * 0.55);
      if (slope > 0.35) hex = mixHex(hex, sandPal.hard, clamp((slope - 0.35) * 1.1, 0, 0.6));
      out.setHex(hex);
    },
  });
  const groundMesh = new THREE.Mesh(gGeo, groundMat2);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'Dunes';
  scene.add(groundMesh);

  // ---- debris field in wreck-local space ------------------------------------------
  const debrisMat = createSurfaceMaterial({
    roughness: 0.88, metalness: 0.16, sheen: 0.2, panel: 0.55,
    envMapIntensity: 0.5, macroScale: 1.4, waterY: -1000, wetStrength: 0,
    sandDust: 0.45, sandColor: 0xdba76c, rustColor: 0x6e3c1c, rustLight: 0xb06c34,
  });
  buildDebris(scene, { origin: { x: wreck.x, z: wreck.z }, yaw: wreck.yaw, length: L, radius: R, seed: 77, count: 1.25, ground: heightAt, groundMat: debrisMat, mode: 'desert' });

  // ---- scattered scrub & sandstone outcrops along the horizon --------------------
  {
    const b = new Builder('scrub-rock');
    const r = rng(321);
    for (let i = 0; i < 26; i++) {
      const x = r.range(-180, 180), z = r.range(-180, 180);
      if (Math.hypot(x - wreck.x, z - wreck.z) < 24) continue;
      const y = heightAt(x, z);
      const s = r.range(0.6, 2.6) * (r() < 0.15 ? 2.2 : 1);
      boulder(b, x, y + s * 0.1, z, s, s * r.range(0.4, 0.8), s * r.range(0.7, 1.3), {
        seed: 700 + i, detail: 1,
        color: (wx, wy, wz, nx, ny) => mixHex(0xa8764a, sandPal.mid, clamp(ny, 0, 1) * 0.55),
        aux: [0.8, 0, 0.1, 0],
      });
    }
    for (let i = 0; i < 70; i++) {
      const x = r.range(-140, 140), z = r.range(-140, 140);
      if (Math.hypot(x - wreck.x, z - wreck.z) < 20) continue;
      const y = heightAt(x, z);
      const size = r.range(0.3, 0.75);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + r.range(-0.4, 0.4);
        tube(b, [[x, y, z], [x + Math.cos(a) * size * 0.4, y + size * 0.55, z + Math.sin(a) * size * 0.4],
          [x + Math.cos(a) * size * 0.62 + 0.2, y + size, z + Math.sin(a) * size * 0.62 + 0.1]], (i2, t) => lerp(0.022, 0.006, t) * Math.max(0.6, size), {
            color: r.pick([0x9c8f63, 0x8a8058, 0x6f6a4a]), sides: 3, aux: [0.85, 0, 0, 0],
          });
      }
    }
    const m = b.toMesh(debrisMat, { name: 'Scrub and outcrops' });
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // ---- fire: thin plume + embers at the torn port engine, small ground fire ------
  const fireSites = [
    { x: P(-L * 0.08, 4.2).x, z: P(-L * 0.08, 4.2).z, h: 0.5, w: 1.2, smoke: 0.7 },
    { x: P(L * 0.30, 1.6).x, z: P(L * 0.30, 1.6).z, h: 0.6, w: 0.9, smoke: 0.45 },
  ];
  const fires = [], smokes = [];
  for (const s of fireSites) {
    const gy = heightAt(s.x, s.z);
    fires.push(firePlume(scene, { origin: { x: s.x, y: gy + s.h, z: s.z }, height: 3.6, width: s.w, count: 24, seed: 11 + fires.length }));
    smokes.push(smokeColumn(scene, {
      origin: { x: s.x, y: gy + 1.0, z: s.z }, count: 300, life: 20, height: 40, spread: 2.2,
      startSize: 3.0, endSize: 22, opacity: 0.11 + s.smoke * 0.07, glow: 0.4, seed: 3 + smokes.length,
      sizeScale: 250, wind: new THREE.Vector3(1.3, 0, 0.45), windAmt: 0.6, 
    }));
  }
  const haze = dustHaze(scene, { count: 480, area: 130, windX: 6.5, windZ: 2.4, ground: heightAt, hex: 0xf2cf9c, hex2: 0xffe8c2, opacity: 0.5, pointSize: 0.5, seed: 7, maxH: 5 });

  const camera = new THREE.PerspectiveCamera(46, 1, 0.12, 2600);
  const state = {
    scene, camera, atmos, heightAt, wreck, meta,
    name: 'crashDesert', time: 0,
    focus: new THREE.Vector3(wreck.x, wreck.y + 2, wreck.z),
    update(dt) {
      this.time += dt;
      atmos.update(dt, camera);
      atmos.updateShadow(this.focus);
      for (const f of fires) f.update(dt);
      for (const s of smokes) s.update(dt, this.time);
      haze.update(dt, this.time);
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
  state.applyPreset(crashDesertPresets[0]);
  return state;
}
