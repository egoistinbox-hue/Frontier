import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial, makeSoftDiscTexture } from '../core/materials.js';
import { Builder, blendToward } from '../core/builder.js';
import { rng, clamp, lerp, smoothstep, fbm, TAU, DEG, mixHex } from '../core/math.js';
import { tube, box, boulder, crate, barrel, sheet2 } from '../core/kit.js';
import { cameraPresets } from './presets.js';
import { crashDeform, weatherAircraft, buildDebris } from './aircraft.js';
import { buildWW1Biplane } from './planes.js';
import { heightfieldGeometry } from './crashterrain.js';
import { smokeColumn, firePlume, dustHaze } from './crashfx.js';

// ---------------------------------------------------------------------------
// SCENE 1 — "Dune Grave": a WW1 fabric biplane fighter (9 m, built in code by
// planes.js) nosed into a dune field after running out of fuel. Prop bent,
// nose buried, wings skewed and torn, one wheel dug in. Low golden sun,
// drifting spindrift, a wisp of smoke from the cowling, the long shadow of a
// small machine in a big landscape.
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

  const { root, meta } = buildWW1Biplane({ seed: 7 });
  const L = meta.length, R = meta.radius;

  // ---- wreck pose: nose dug in, port wingtip down in the sand, canted over --------
  const wreck = {
    x: -4, z: 0, y: 0,
    yaw: 0.34,          // rad, nose toward +X / slightly +Z
    roll: -0.34,        // port wingtip down in the sand
    pitch: -0.22,       // nose down, tail cocked up
  };
  const cy = Math.cos(wreck.yaw), sy = Math.sin(wreck.yaw);

  // ---- deformed hull: slight nose crumple, one wingtip folded, tail twisted -----
  crashDeform(root, meta, {
    seed: 31, bend: 0.006, sag: 0.010, crush: 0.12, crushX: 0.42, crushW: 0.18,
    buckle: 0.035, noseFlat: 0.10, twist: 0.06, wingDroop: 0.085, wingDroopZ: 2.4,
    wingSign: -1, bellyFlat: 1, flatten: 0.55,
  });
  weatherAircraft(root, {
    seed: 5, grime: 0.3, dust: 0.82, dustHex: 0xd9a566, dustY: -0.1,
    soot: [{ x: 3.9, y: 0.3, z: 0.2, r: 1.9, k: 0.85 }, { x: 0.2, y: 0.4, z: 1.8, r: 1.3, k: 0.5 }],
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
    // short, shallow skid furrow: the nose tipped into the lee slope and the
    // tail slewed; a bow wave of sand piled up in front of the cowling
    const noseEnd = 0.5 * L * 1.04;
    const t = clamp((lx + 0.6 * L) / (1.62 * L), 0, 1);
    const along = smoothstep(0, 0.2, t) * (1 - smoothstep(0.78, 1.0, t) * 0.8);
    const d = lz / (R * 1.5);
    const core = Math.exp(-d * d * 1.05) * along;
    let h = -0.8 * core;
    // pushed-up sand berm each side of the skid
    const rim = Math.exp(-Math.pow(Math.abs(lz) / (R * 1.9) - 1.0, 2) * 7.0) * along;
    h += rim * 0.42;
    // bow wave piled in front of the nose
    const bow = Math.exp(-Math.pow((lx - noseEnd) / (0.14 * L), 2)) * Math.exp(-Math.pow(lz / (R * 2.0), 2));
    h += bow * 0.8;
    // sand banked over the buried port wing (down-slope side)
    const drift = Math.exp(-Math.pow((lx + 0.5) / (0.34 * L), 2)) * Math.exp(-Math.pow((lz + R * 3.1) / (R * 2.0), 2));
    h += drift * 0.5;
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
    // open a broad, shallow bowl around the crash site so a 9 m biplane is not
    // lost between giant dunes; full relief only on the surrounding ridges
    const d = Math.hypot(x - wreck.x, z - wreck.z);
    const fade = smoothstep(70, 210, d);
    const flat = fbm(x * 0.018, z * 0.018, 3, 15) * 1.3 + Math.sin(x * 0.04 + z * 0.03) * 0.22;
    return lerp(flat, h, fade);
  }
  // settle the wreck on the trench floor: sample the dune height under the hull
  {
    // hull axis sits ~0.42R above the furrow floor: belly and both inboard
    // engines are swallowed, the window line stays just clear of the sand
    wreck.y = heightAt(wreck.x, wreck.z) + R * 0.74;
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
  buildDebris(scene, {
    origin: { x: wreck.x, z: wreck.z }, yaw: wreck.yaw, length: L, radius: R, seed: 77, count: 0.55,
    scale: 0.42, spread: 3.0, ground: heightAt, groundMat: debrisMat, mode: 'desert',
    livery: { skin: [0xcdb98a, 0xc6ae7c, 0xa89365, 0x8e7a52, 0x6c4a27], dark: 0x4d4438, dust: 0xd8aa70 },
  });

  // ---- scattered scrub & sandstone outcrops along the horizon --------------------
  {
    const b = new Builder('scrub-rock');
    const r = rng(321);
    for (let i = 0; i < 26; i++) {
      const x = r.range(-180, 180), z = r.range(-180, 180);
      if (Math.hypot(x - wreck.x, z - wreck.z) < 42) continue;
      const y = heightAt(x, z);
      const s = r.range(0.5, 1.9) * (r() < 0.12 ? 2.0 : 1);
      boulder(b, x, y + s * 0.1, z, s, s * r.range(0.4, 0.8), s * r.range(0.7, 1.3), {
        seed: 700 + i, detail: 1,
        color: (wx, wy, wz, nx, ny) => mixHex(0xa8764a, sandPal.mid, clamp(ny, 0, 1) * 0.55),
        aux: [0.8, 0, 0.1, 0],
      });
    }
    for (let i = 0; i < 110; i++) {
      const x = r.range(-140, 140), z = r.range(-140, 140);
      if (Math.hypot(x - wreck.x, z - wreck.z) < 12) continue;
      const y = heightAt(x, z);
      const size = r.range(0.3, 0.85);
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
    { x: P(L * 0.26, 0.3).x, z: P(L * 0.26, 0.3).z, h: 0.25, w: 0.45, smoke: 0.75 },
    { x: P(-L * 0.02, 1.1).x, z: P(-L * 0.02, 1.1).z, h: 0.2, w: 0.35, smoke: 0.4 },
  ];
  const fires = [], smokes = [];
  for (const s of fireSites) {
    const gy = heightAt(s.x, s.z);
    fires.push(firePlume(scene, { origin: { x: s.x, y: gy + s.h, z: s.z }, height: 1.5, width: s.w, count: 18, seed: 11 + fires.length, sizeScale: 130 }));
    smokes.push(smokeColumn(scene, {
      origin: { x: s.x, y: gy + 0.5, z: s.z }, count: 210, life: 20, height: 30, spread: 0.8,
      startSize: 1.0, endSize: 8.5, opacity: 0.10 + s.smoke * 0.06, glow: 0.35, seed: 3 + smokes.length,
      sizeScale: 210, wind: new THREE.Vector3(1.3, 0, 0.45), windAmt: 0.75,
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
