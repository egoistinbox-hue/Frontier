import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial } from '../core/materials.js';
import { Builder, blendToward } from '../core/builder.js';
import { rng, clamp, lerp, smoothstep, fbm, noise2, TAU, DEG, mixHex } from '../core/math.js';
import { tube, box, boulder, sheet2 } from '../core/kit.js';
import { cameraPresets } from './presets.js';
import { crashDeform, weatherAircraft, buildDebris } from './aircraft.js';
import { buildModernAirliner } from './planes.js';
import { heightfieldGeometry, rubblePile } from './crashterrain.js';
import { smokeColumn, firePlume, dustHaze, makeEmberLights } from './crashfx.js';

// ---------------------------------------------------------------------------
// SCENE 2 — "Canyon of Glass": a modern widebody twinjet (58 m, built in code
// by planes.js) came down along a downtown street, bow buried in the asphalt,
// tail standing clear between gutted towers. Facades have collapsed onto the
// wreck; fires burn in the fuselage breach and in the rubble, feeding thick
// smoke that hangs in the canyon of buildings. Low orange sun rakes through
// the haze, everything backlit and dusty.
// ---------------------------------------------------------------------------

export const crashCityPresets = cameraPresets.crashCity;

const CONCRETE = {
  wall: [0x8e877b, 0x9b9386, 0x7b756b, 0xa39a8c, 0x86807a],
  dark: 0x4a4642,
  glass: [0x2b3640, 0x36434f, 0x222c34, 0x42505c, 0x303a44],
  scorch: 0x24211e,
  rebar: 0x6a5646,
  slab: 0xa0988a,
  asphalt: 0x2e2d2c,
  asphaltWorn: 0x3d3b39,
  paint: 0xd9cfae,
};

export async function createCrashCityScene(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const seed = 17;

  const atmos = new Atmos(renderer, scene, {
    zenith: 0x3c4c63,
    horizon: 0xe6a465,
    ground: 0x55463a,
    sunColor: 0xffb070,
    sunDir: [0.88, 0.30, 0.16],
    sunIntensity: 4.0,
    hemiIntensity: 0.72,
    skyLight: 0x9fb4cc,
    bounceLight: 0x8a6a50,
    fogColor: 0xb59a80,
    fogDensity: 0.0040,
    shadowSize: 80,
    shadowMap: opts.shadowMap ?? 2048,
    envIntensity: 0.8,
    skyExposure: 1.0,
    haze: 1.1,
    sunSize: 0.0018,
  });

  const { root, meta } = buildModernAirliner({ seed: 5 });
  const L = meta.length, R = meta.radius;

  // street runs along X; wreck sits nose-down, buried ~10 m into a crater
  const wreck = { x: 0, z: 0, y: 0, yaw: 0.07, pitch: -8.5 * DEG, roll: -0.07 };
  const cy = Math.cos(wreck.yaw), sy = Math.sin(wreck.yaw);

  crashDeform(root, meta, {
    seed: 23, bend: 0.011, sag: 0.008, crush: 0.16, crushX: 0.40, crushW: 0.14,
    buckle: 0.04, noseFlat: 0.15, twist: 0.035, wingDroop: 0.075, wingDroopZ: 2.0,
    wingSign: 0, bellyFlat: 0, flatten: 0.55,
  });
  weatherAircraft(root, {
    seed: 8, grime: 0.28, dust: 0.26, dustHex: 0x9a9186, dustY: -1,
    soot: [{ x: -5.0, y: 0.4, z: 1.6, r: 4.6, k: 0.88 }, { x: 22.0, y: 1.0, z: -1.0, r: 4.2, k: 0.72 }],
  });
  // scorch the engine cowlings black: tint the meshes nearest the nacelle roots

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

  // ---- street surface: asphalt, crater furrow under the nose, kerbs ---------------
  const streetHalf = 17.0;
  const crater = (x, z) => {
    const { lx, lz } = lc(x, z);
    const core = Math.exp(-Math.pow(lz / (R * 1.7), 2)) * smoothstep(-0.25, 0.35, lx / (L * 0.5));
    const c2 = Math.exp(-Math.pow((lx - L * 0.30) / 8.0, 2)) * Math.exp(-Math.pow((lz - 0.5) / 5.0, 2));
    return -5.6 * core - 2.4 * c2;
  };
  const heightAt = (x, z) => {
    const street = smoothstep(streetHalf - 0.9, streetHalf + 2.1, Math.abs(z));        // kerb up to pavement level
    let h = street * 0.22;
    h += crater(x, z);
    // rubble humps along building bases and general street unevenness
    h += fbm(x * 0.09, z * 0.09, 3, 9) * 0.12 * (0.35 + street);
    h += fbm(x * 0.3, z * 0.3, 2, 4) * 0.02;
    return h;
  };
  // settle wreck in the crater
  {
    const gy = heightAt(wreck.x, wreck.z + 0);
    wreck.y = gy + R * 0.55;
    hullM.setPosition(wreck.x, wreck.y, wreck.z);
    hullPivot.matrix.copy(hullM);
    hullPivot.matrixWorld.copy(hullM);
    hullPivot.matrixWorldNeedsUpdate = true;
  }
  hullPivot.add(root);
  hullPivot.updateMatrixWorld(true);

  const asphaltMat = createSurfaceMaterial({
    flatShading: false, roughness: 0.93, metalness: 0.02, sheen: 0.06, panel: 0.0,
    envMapIntensity: 0.4, macroScale: 1.0, waterY: -1000, wetStrength: 0,
    rustColor: 0x4a3a30, rustLight: 0x6e5a48,
  });
  const gGeo = heightfieldGeometry({
    size: 420, seg: 360, heightAt,
    colorAt: (x, z, y, slope, out) => {
      const az = Math.abs(z);
      const onStreet = 1 - smoothstep(streetHalf - 0.9, streetHalf + 0.2, az);
      const pavement = smoothstep(streetHalf - 1.2, streetHalf - 0.2, az) * (1 - smoothstep(streetHalf + 0.2, streetHalf + 1.2, az));
      let hex = mixHex(CONCRETE.asphalt, CONCRETE.asphaltWorn, clamp(fbm(x * 0.05, z * 0.05, 3, 3) * 0.5 + 0.5, 0, 1));
      // lane paint on the carriageway
      if (onStreet > 0.5) {
        const centre = Math.abs(az - 0.0) < 0.16;
        const lane = Math.abs(Math.abs(z) - 4.0) < 0.13 && (((x + 200) % 12) < 5.0);
        const lane2 = Math.abs(Math.abs(z) - 8.0) < 0.13 && (((x + 200) % 12) < 5.0);
        if (centre || lane || lane2) hex = mixHex(hex, CONCRETE.paint, 0.55 * clamp(fbm(x * 0.4, z * 0.4, 2, 8) + 0.7, 0, 1));
      }
      if (pavement > 0.5) hex = mixHex(0x77716a, 0x8a8378, clamp(fbm(x * 0.4, z * 0.4, 2, 5) * 0.5 + 0.5, 0, 1));
      // crater: broken asphalt, dark scorched earth
      const cr = crater(x, z);
      if (cr < -0.2) hex = mixHex(hex, mixHex(0x3a332c, 0x1f1b18, smoothstep(-1, -4.5, cr)), clamp(-cr / 2.2, 0, 1));
      // dust & rubble powder on slopes and pavements
      hex = mixHex(hex, 0x6f665c, clamp(slope * 0.9, 0, 0.55));
      hex = mixHex(hex, 0x5c554c, clamp(fbm(x * 0.14 + 5, z * 0.14, 3, 12) * 0.6 + 0.3, 0, 1) * 0.35);
      out.setHex(hex);
    },
  });
  const groundMesh = new THREE.Mesh(gGeo, asphaltMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'Street';
  scene.add(groundMesh);

  // ---- gutted buildings lining the street -----------------------------------------
  const bB = new Builder('city');
  const r = rng(313);
  const rr = new Builder('city-rubble');
  const rrng = rng(414);
  const fires = [];
  const smokeSites = [];

  // building spec: [side (-1/+1), xCentre, width(x), depth(z), floors, collapse(dir)]
  const blocks = [
    [-1, -82, 34, 26, 11], [-1, -44, 28, 24, 8], [-1, -10, 30, 28, 12], [-1, 26, 34, 24, 10], [-1, 66, 36, 28, 10],
    [1, -90, 32, 24, 9], [1, -52, 30, 26, 12], [1, -16, 28, 24, 8], [1, 20, 30, 28, 10], [1, 60, 34, 26, 11],
  ];

  blocks.forEach(([side, xc, w, d, floors], bi) => {
    const zEdge = side * (streetHalf + 0.4);        // street-side facade line
    const zc = zEdge + side * d * 0.5;
    const baseY = 0.2;
    const floorH = 3.5;
    const wallCol = CONCRETE.wall[bi % CONCRETE.wall.length];
    const wallCol2 = mixHex(wallCol, 0x9a9184, 0.3);
    // ---- collapse profile: which corner is torn off, and how steeply -------------
    const collapsed = r() < 0.75;
    const colDir = r.sign();
    const colA = r.range(0.25, 0.62);                 // fraction of width where collapse begins
    const maxKeep = collapsed ? r.range(0.42, 0.82) : 1.0;
    const keepH = (u) => {
      if (!collapsed) return 1;
      const t = clamp(colDir > 0 ? (u - colA) / (1 - colA + 1e-3) : (1 - u - colA) / (1 - colA + 1e-3), 0, 1);
      const jag = fbm(u * 9 + bi * 3, bi * 1.7, 2, 5) * 0.16;
      return clamp(1 - t * (1 - maxKeep) + jag * t, 0.12, 1);
    };
    // ---- street facade: grid of window cells ------------------------------------
    const cols = Math.max(4, Math.round(w / 3.4));
    const cw = w / cols;
    const faceZ = zEdge - side * 0.02;
    const emitFacade = (fx, fz, faceW, nCols, normalX) => {
      // backing wall (single quad) already implied by piers; emit piers + spandrels + glass
      for (let f = 0; f < floors; f++) {
        const y0 = baseY + f * floorH;
        for (let c = 0; c < nCols; c++) {
          const u = (c + 0.5) / nCols;
          const kH = keepH(u);
          if ((f + 0.6) / floors > kH) {
            // torn-open floor: exposed slab edge
            if (f / floors < kH + 0.1) {
              const sx = normalX ? fx : fx + (u - 0.5) * faceW;
              const sz = normalX ? fz + (u - 0.5) * faceW : fz;
              bB.at(sx, y0 + floorH - 0.12, sz, 0, 0, 0, 1, 1, 1, (b) => {
                const g = new THREE.BoxGeometry(normalX ? 0.34 : cw * 0.9, 0.26, normalX ? cw * 0.9 : 0.34);
                b.add(g, { color: mixHex(CONCRETE.slab, CONCRETE.dark, r.range(0.1, 0.6)), aux: [0.7, 0.4, 0.3, 0] });
                g.dispose();
              });
            }
            continue;
          }
          const sx = normalX ? fx : fx + (c + 0.5 - nCols / 2) * cw;
          const sz = normalX ? fz + (c + 0.5 - nCols / 2) * cw : fz;
          const lit = r() < 0.04;
          const blown = r() < 0.22;
          const glassCol = lit ? mixHex(0xe0a45c, 0xf5cd8a, r()) : mixHex(r.pick(CONCRETE.glass), 0x6f7f8c, r.range(0, 0.45));
          bB.at(sx, y0 + floorH * 0.5, sz, 0, 0, 0, 1, 1, 1, (b) => {
            // window opening: shallow recessed glazing
            const gg = new THREE.BoxGeometry(normalX ? 0.08 : cw * 0.58, floorH * 0.55, normalX ? cw * 0.58 : 0.08);
            b.add(gg, { color: blown ? mixHex(glassCol, 0x0a0c0e, 0.72) : glassCol, aux: [0.55, 0.3, 0.3, 0] });
            gg.dispose();
            // mullion
            const mg = new THREE.BoxGeometry(normalX ? 0.14 : cw * 0.045, floorH * 0.58, normalX ? cw * 0.045 : 0.14);
            b.add(mg, { color: mixHex(wallCol, 0x3a3835, 0.45), aux: [0.6, 0.4, 0.3, 0] });
            mg.dispose();
          });
        }
        // spandrel band across the full width
        bB.at(normalX ? fx : fx, y0 + floorH * 0.02, normalX ? fz : fz, 0, 0, 0, 1, 1, 1, (b) => {
          const g = new THREE.BoxGeometry(normalX ? 0.5 : w, floorH * 0.2, normalX ? w : 0.5);
          const soot = clamp(1 - y0 / (floorH * 3.2), 0, 1) * r.range(0.2, 0.6);
          b.add(g, { color: mixHex(wallCol2, CONCRETE.scorch, soot), aux: [0.7, 0.5, 0.3, 0] });
          g.dispose();
        });
      }
    };
    emitFacade(xc, faceZ, w, cols, false);
    // building mass behind the facade: a plain battered box for silhouette + roof
    const massH = floors * floorH * maxKeep + 2.4;
    const massCol = mixHex(wallCol, 0x4a453f, 0.45);
    bB.at(xc, baseY + massH * 0.5 - 1.2, zc + side * 0.6, 0, 0, 0, 1, 1, 1, (b) => {
      const g = new THREE.BoxGeometry(w - 1.2, massH, d - 1.2, 1, 1, 1);
      // BoxGeometry has no vertex colours; subdivide so colour functions vary
      const g2 = new THREE.BoxGeometry(w - 1.2, massH, d - 1.2, Math.max(2, Math.round(w / 3)), Math.max(2, floors), Math.max(2, Math.round(d / 3)));
      g.dispose();
      b.add(g2, {
        color: (wx, wy, wz, nx, ny, nz) => {
          let hex = massCol;
          if (Math.abs(ny) < 0.5) {
            const fy = ((wy - baseY) / floorH) % 1;
            const inWin = fy > 0.32 && fy < 0.78;
            const along = (Math.abs(nz) > Math.abs(nx) ? wx : wz) / 3.4;
            const fa = along - Math.floor(along);
            if (inWin && fa > 0.2 && fa < 0.78) hex = mixHex(CONCRETE.glass[0], 0x11151a, clamp(fbm(wx * 0.2, wy * 0.2, 2, 3) * 0.5 + 0.5, 0, 1));
            hex = mixHex(hex, wallCol, clamp(fbm(wx * 0.05, wz * 0.05, 2, 6) * 0.5 + 0.5, 0, 1) * 0.4);
          } else hex = mixHex(hex, 0x2f2c29, 0.35);
          return hex;
        },
        aux: [0.66, 0.5, 0.32, 0],
      });
      g2.dispose();
    });
    // parapet / roof plant on the kept part
    bB.at(xc + colDir * -w * 0.2, baseY + floors * floorH * maxKeep + 0.6, zc, 0, 0, 0, 1, 1, 1, (b) => {
      const g = new THREE.BoxGeometry(w * 0.42, 1.4, d * 0.5);
      b.add(g, { color: mixHex(massCol, 0x2c2a28, 0.35), aux: [0.7, 0.5, 0.3, 0] });
      g.dispose();
    });
    // ---- rubble apron heaped at the foot of the facade --------------------------
    const rubW = collapsed ? w * 0.62 : w * 0.32;
    const rubX = collapsed ? xc + colDir * w * 0.26 : xc;
    const zRub = zEdge - side * (collapsed ? 3.6 : 1.4);
    rubblePile(rr, rrng, rubX, heightAt(rubX, zRub), zRub, Math.max(3.2, rubW * 0.42), Math.round(rubW * 1.5), [wallCol, wallCol2, CONCRETE.slab, CONCRETE.dark, 0x5a544c]);
    // a few dangling rebar / beam stubs off the torn edge
    for (let k = 0; k < 5; k++) {
      const u = colA + (1 - colA) * r.range(0.15, 0.9);
      const px = xc + (colDir > 0 ? (u - 0.5) * w : (0.5 - u) * w);
      const hgt = keepH(u) * floors * floorH;
      const yy = baseY + hgt;
      if (yy < 3) continue;
      tube(rr, [[px, yy, zEdge], [px + r.range(-1.8, 1.8), yy + r.range(-0.5, 0.8), zEdge - side * r.range(0.4, 2.2)], [px + r.range(-3.2, 3.2), yy + r.range(-1.6, 0.5), zEdge - side * r.range(0.8, 3.4)]], 0.07, { color: CONCRETE.rebar, sides: 4 });
    }
  });

  // street-level clutter: burnt-out cars, barriers, lamp posts, cables
  {
    const srng = rng(616);
    for (let i = 0; i < 9; i++) {
      const x = srng.range(-70, 70);
      const z = srng.pick([-1, 1]) * srng.range(7.0, 14.5);
      if (Math.abs(x) < 18 && Math.abs(z) < 7) continue;
      const gy = heightAt(x, z);
      const yaw = srng.range(0, TAU);
      const col = srng.pick([0x2a2d31, 0x3b3f44, 0x4a4640, 0x1e2124, 0x5a5048]);
      rr.at(x, gy + 0.62, z, 0, yaw, srng.range(-0.08, 0.08), 1, 1, 1, (b) => {
        box(b, 0, 0, 0, 4.2, 0.85, 1.8, { color: col, bevel: 0.22, aux: [0.75, 0.55, 0.4, 0] });
        box(b, -0.3, 0.75, 0, 2.1, 0.62, 1.6, { color: mixHex(col, 0x0c0d0e, 0.6), bevel: 0.24, aux: [0.75, 0.5, 0.4, 0] });
        for (const [wx, wz] of [[-1.3, 0.86], [1.3, 0.86], [-1.3, -0.86], [1.3, -0.86]]) {
          const g = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12);
          g.rotateX(Math.PI / 2);
          b.at(wx, -0.42, wz, 0, 0, 0, 1, 1, 1, (bb) => bb.add(g, { color: 0x101112 }));
          g.dispose();
        }
      });
    }
    // lamp posts leaning over the street
    for (let i = 0; i < 8; i++) {
      const x = -84 + i * 24 + srng.range(-4, 4);
      const side = i % 2 ? 1 : -1;
      const z = side * (streetHalf - 0.8);
      const gy = heightAt(x, z);
      const lean = srng.range(0.05, 0.55) * side;
      tube(rr, [[x, gy, z], [x, gy + 5.2, z - lean * 1.2], [x, gy + 8.6, z - lean * 3.4]], 0.09, { color: 0x3f4448, sides: 5 });
      tube(rr, [[x, gy + 8.6, z - lean * 3.4], [x, gy + 8.4, z - lean * 3.4 - side * 1.8]], 0.06, { color: 0x3f4448, sides: 4 });
      box(rr, x, gy + 8.32, z - lean * 3.4 - side * 1.8, 0.7, 0.14, 0.36, { color: 0x2b2e31, bevel: 0.04 });
    }
    // tangled cables drooping between the facades
    for (let i = 0; i < 6; i++) {
      const x = srng.pick([-70, -52, -34, 26, 44, 62]);
      const y1 = srng.range(24, 38);
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        pts.push([x + Math.sin(t * 3 + i) * 1.6, y1 - Math.sin(t * Math.PI) * srng.range(3.5, 6.5), lerp(-streetHalf - 0.2, streetHalf + 0.2, t)]);
      }
      tube(rr, pts, 0.028, { color: 0x24262a, sides: 3 });
    }
  }

  const cityMat = createSurfaceMaterial({
    roughness: 0.9, metalness: 0.06, sheen: 0.12, panel: 0.0, envMapIntensity: 0.45,
    macroScale: 1.4, waterY: -1000, wetStrength: 0, rustColor: 0x5a4636, rustLight: 0x8a7058,
  });
  const cityMesh = bB.toMesh(cityMat, { name: 'Ruined blocks' });
  cityMesh.castShadow = true; cityMesh.receiveShadow = true;
  scene.add(cityMesh);
  const rubMesh = rr.toMesh(cityMat, { name: 'Street wreckage' });
  rubMesh.castShadow = true; rubMesh.receiveShadow = true;
  scene.add(rubMesh);

  // ---- cordon tape sagging across the street (yellow / black hazard stripe) -------
  {
    const tb = new Builder('tape');
    const tapeCol = (wx, wy, wz) => {
      const band = Math.floor((wx + wz * 0.4) * 4.5) % 2;
      return band ? 0xe3bc2a : 0x1b1b1d;
    };
    const strand = (x0, z0, x1, z1, y0, sag) => {
      const n = 26;
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n;
        const pt = (u) => [lerp(x0, x1, u), y0 - Math.sin(u * Math.PI) * sag, lerp(z0, z1, u)];
        const a = pt(u0), b = pt(u1);
        // small sagging quad, slightly twisted
        const tw = Math.sin(i * 0.9) * 0.06;
        sheet2(tb, 1, 1, (u, v) => {
          const px = lerp(a[0], b[0], u), py = lerp(a[1], b[1], u), pz = lerp(a[2], b[2], u);
          return [px, py + (v - 0.5) * 0.1 * Math.cos(tw), pz + (v - 0.5) * 0.1 * Math.sin(tw)];
        }, { color: tapeCol, aux: [0.9, 0.2, 0.2, 0] });
      }
    };
    strand(-10.4, -7.2, 10.4, 6.2, 1.45, 0.34);
    strand(-9.6, -5.5, 10.8, 4.4, 0.95, 0.22);
    for (const [px, pz] of [[-10.4, -7.2], [10.4, 6.2], [-9.6, -5.5], [10.8, 4.4]]) {
      const gy = heightAt(px, pz);
      tube(tb, [[px, gy, pz], [px + 0.04, gy + 0.9, pz + 0.02], [px, gy + 1.6, pz]], 0.035, { color: 0x6f7378, sides: 5 });
      const cone = new THREE.ConeGeometry(0.16, 0.42, 12);
      tb.at(px, gy + 0.21, pz, 0, 0, 0, 1, 1, 1, (bb) => bb.add(cone, { color: 0xd9541e }));
      cone.dispose();
    }
    const m = tb.toMesh(cityMat, { name: 'Cordon tape' });
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // ---- wreck debris ---------------------------------------------------------------
  const debrisMat = createSurfaceMaterial({
    roughness: 0.8, metalness: 0.24, sheen: 0.26, panel: 0.7, envMapIntensity: 0.7,
    macroScale: 1.3, waterY: -1000, wetStrength: 0, sandDust: 0.3, sandColor: 0x8e867c,
    rustColor: 0x5c2a14, rustLight: 0xa05a2a,
  });
  buildDebris(scene, {
    origin: { x: wreck.x, z: wreck.z }, yaw: wreck.yaw, length: L, radius: R, seed: 55, count: 1.5,
    scale: 1.0, spread: 1.35, ground: heightAt, groundMat: debrisMat, mode: 'city',
    livery: { skin: [0xe6e4df, 0xc7c5c0, 0xa9aeb3, 0x1c2e57, 0xa3231c], dark: 0x3b3835, dust: 0x9c9488 },
  });

  // ---- fires & smoke ---------------------------------------------------------------
  const firePts = [
    { lx: -5.0, lz: 1.6, h: 1.4, w: 2.4, sm: 1.0, lit: 1.0 },
    { lx: 16.0, lz: 3.4, h: 1.0, w: 1.7, sm: 0.85, lit: 0.8 },
    { lx: -17.0, lz: -2.6, h: 0.8, w: 1.8, sm: 0.75, lit: 0.7 },
    { lx: 2.0, lz: -11.0, h: 0.6, w: 1.6, sm: 0.6, lit: 0.6 },
  ];
  const smokers = [];
  const emberSites = [];
  firePts.forEach((f, i) => {
    const p = P(f.lx, f.lz);
    const gy = heightAt(p.x, p.z);
    fires.push(firePlume(scene, { origin: { x: p.x, y: gy + f.h, z: p.z }, height: 5.2 + f.w, width: f.w * 1.2, count: 40, seed: 21 + i, sizeScale: 190 }));
    smokers.push(smokeColumn(scene, {
      origin: { x: p.x, y: gy + 1.2, z: p.z }, count: 320, life: 24, height: 62, spread: 2.8 + f.w * 0.6,
      startSize: 4.0, endSize: 36, opacity: 0.16 + f.sm * 0.1, glow: 0.5, seed: 31 + i, sizeScale: 210, windAmt: 0.45,
      darkHex: 0x171614, lightHex: 0x9c968e, glowHex: 0xff6a22, wind: new THREE.Vector3(1.6, 0, -0.3),
    }));
    emberSites.push({ x: p.x, y: gy + 2.2, z: p.z, intensity: 150 * f.lit, distance: 40, color: 0xff6a22 });
  });
  const embers = makeEmberLights(scene, emberSites);
  const haze = dustHaze(scene, { count: 300, area: 100, windX: 1.2, windZ: -0.3, ground: heightAt, hex: 0xb9a58e, hex2: 0xd8c4aa, opacity: 0.2, pointSize: 0.4, seed: 12, maxH: 14 });

  const camera = new THREE.PerspectiveCamera(46, 1, 0.12, 2400);
  const state = {
    scene, camera, atmos, heightAt, wreck, meta,
    name: 'crashCity', time: 0,
    focus: new THREE.Vector3(wreck.x, wreck.y + 3, wreck.z),
    update(dt) {
      this.time += dt;
      atmos.update(dt, camera);
      atmos.updateShadow(this.focus);
      for (const f of fires) f.update(dt);
      for (const s of smokers) s.update(dt, this.time);
      embers.update(dt, this.time);
      haze.update(dt, this.time);
      if (opts.onUpdate) opts.onUpdate(this, dt);
    },
    applyPreset(p) {
      camera.fov = p.fov ?? 46;
      camera.position.set(...p.pos);
      camera.lookAt(...p.look);
      camera.near = p.near ?? 0.12; camera.far = p.far ?? 2400;
      camera.updateProjectionMatrix();
      this.focus.set(...(p.focus ?? p.look));
    },
  };
  state.applyPreset(crashCityPresets[0]);
  return state;
}
