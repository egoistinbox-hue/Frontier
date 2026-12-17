import * as THREE from 'three';
import { Atmos } from '../core/sky.js';
import { createSurfaceMaterial, makeSoftDiscTexture, makeGradientTexture } from '../core/materials.js';
import { Builder, blendToward, rustMask } from '../core/builder.js';
import { DesertTerrain, DUNE_PALETTE } from './terrain.js';
import { buildFreighter } from './ships.js';
import { rng, clamp, lerp, smoothstep, fbm, TAU, DEG, mixHex } from '../core/math.js';
import { rope, tube, box, boulder, ball, crate, barrel } from '../core/kit.js';
import { cameraPresets } from './presets.js';

// ---------------------------------------------------------------------------
// SCENE A — "The Ploughed Coast": a dry-docked steam freighter half buried in a
// wind-sculpted dune basin, bow driven into the sand, stern in the air, ribs
// opened by decades of corrosion. Golden-hour desert light.
// ---------------------------------------------------------------------------

export const desertPresets = cameraPresets.desert;

export function createDesertScene(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const seed = 5;

  // ---- atmosphere -------------------------------------------------------------
  const atmos = new Atmos(renderer, scene, {
    zenith: 0x2a63b4,
    horizon: 0xf1dcb6,
    ground: 0xc79760,
    sunColor: 0xffd9a0,
    sunDir: [-0.66, 0.25, 0.56],
    sunIntensity: 4.3,
    hemiIntensity: 0.52,
    skyLight: 0xa9c6e8,
    bounceLight: 0xd29a5e,
    fogColor: 0xe9d2ac,
    fogDensity: 0.0022,
    shadowSize: 92,
    shadowMap: opts.shadowMap ?? 4096,
    envIntensity: 0.78,
    skyExposure: 1.0,
    haze: 1.0,
    sunSize: 0.0018,
  });

  // ---- terrain ----------------------------------------------------------------
  const basin = { x: 0, z: 0, angle: 0.5, length: 124, width: 31, depth: 4.9 };
  const terrain = new DesertTerrain({ size: 560, seg: 512, seed, windAngle: 0.55, basin, heightScale: 1.0, duneAmp: 0.62, duneBase: 1.2 });

  const groundMat = createSurfaceMaterial({
    flatShading: false,
    roughness: 0.95, metalness: 0.0, sheen: 0.05, panel: 0.0,
    sandDust: 0.0, envMapIntensity: 0.42, macroScale: 0.6,
    rustColor: 0x6f4b2a, rustLight: 0xa1764a,
    waterY: -1000, wetStrength: 0,
  });
  const groundMesh = new THREE.Mesh(terrain.build(), groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.castShadow = false;
  groundMesh.name = 'Dunes';
  scene.add(groundMesh);

  const rockMat = createSurfaceMaterial({
    roughness: 0.93, metalness: 0.0, sheen: 0.06, panel: 0.0,
    envMapIntensity: 0.4, macroScale: 1.4,
    rustColor: 0x8a6844, rustLight: 0xb08a5c, waterY: -1000, wetStrength: 0,
  });
  const rocks = terrain.scatterRocks({ count: 64, seed: 91 });
  const rockMesh = rocks.toMesh(rockMat, { name: 'Outcrops' });
  rockMesh.castShadow = true; rockMesh.receiveShadow = true;
  scene.add(rockMesh);

  // ---- wreck placement ---------------------------------------------------------
  // The hull lies along the basin axis: bow (+X) ploughed nose-down into the sand
  // fan, stern lifted clear, starboard bilge resting in the trench.
  const shipLen = 96;
  const shipBuilder = buildFreighter({
    length: shipLen, beam: 13.6, depth: 8.4, seed: 11, sag: -0.9, twist: 0.075, bend: 1.4, crumple: 0.24, xc: 0,
    hull: 0x343a3f, hullWorn: 0x6e716c, upper: 0x8d897d, upperWorn: 0xa9a292, deck: 0x6a5842, deckLight: 0x8f7a5c,
    super: 0xcfc7b2, superAccent: 0x93422a, funnel: 0x8a3323, funnelBand: 0x1f2428, rail: 0x8a8f90,
  });
  const yaw = basin.angle;
  const shipPos = { x: basin.x, z: basin.z, y: 0 };
  const buildShipMatrix = (y) => {
    const m = new THREE.Matrix4();
    m.makeRotationFromEuler(new THREE.Euler(0, -yaw, 0, 'YXZ'));
    m.multiply(new THREE.Matrix4().makeRotationX(-8.0 * DEG));   // starboard list
    m.multiply(new THREE.Matrix4().makeRotationZ(6.0 * DEG));     // bow-down pitch
    m.setPosition(shipPos.x, y, shipPos.z);
    return m;
  };
  // Seat the hull: compute the sand height at the hull centre, then lift the
  // deck line ~4.6 m above it so the starboard bilge bites into the trench.
  const shipM = buildShipMatrix(0);
  {
    const gMid = terrain.heightAt(shipPos.x, shipPos.z);
    // sample the sand under the hull centre line and take the median so a single
    // noisy sample can't skew the seat
    const samples = [];
    for (let i = 0; i < 24; i++) {
      const t = (i / 23 - 0.5) * shipLen * 0.7;
      samples.push(terrain.heightAt(shipPos.x + Math.cos(yaw) * t, shipPos.z + Math.sin(yaw) * t));
    }
    samples.sort((a, b) => a - b);
    const med = Math.min(...samples.slice(2, -2));
    shipPos.y = med + 6.2;
    shipM.setPosition(shipPos.x, shipPos.y, shipPos.z);
    shipBuilder.applyMatrix(shipM);
  }

  // Material: sun-bleached plating, heavy rust, sand dusted over every up-face.
  const shipMat = createSurfaceMaterial({
    roughness: 0.82, metalness: 0.26, sheen: 0.34, panel: 1.0, worldPanel: true,
    envMapIntensity: 0.8, macroScale: 1.0,
    waterY: -1000, wetStrength: 0,
    sandDust: 0.38, sandColor: 0xdcb07a,
    rustColor: 0x5f2f15, rustLight: 0xa85f2a,
    bioColor: 0x6f6a4a,
  });
  const shipMesh = shipBuilder.toMesh(shipMat, { name: 'Freighter Wreck' });
  shipMesh.castShadow = true; shipMesh.receiveShadow = true;
  scene.add(shipMesh);

  // ---- wreck debris field along the trench & downwind ---------------------------
  {
    const db = new Builder('wreck-debris');
    const r = rng(808);
    const yaw = basin.angle;
    const place = (along, lat, fn) => {
      const x = basin.x + Math.cos(yaw) * along - Math.sin(yaw) * lat;
      const z = basin.z + Math.sin(yaw) * along + Math.cos(yaw) * lat;
      const y = terrain.heightAt(x, z);
      fn(x, y, z);
    };
    const rustCols = [0x6d3d20, 0x8a4a24, 0x5a3524, 0x7d5a3a, 0x4a4340, 0x9c6b3c];

    // plates torn off and half buried
    for (let i = 0; i < 30; i++) {
      const along = r.range(-shipLen * 0.5, shipLen * 0.62);
      const lat = r.sign() * r.range(3, 26);
      place(along, lat, (x, y, z) => {
        const w = r.range(0.7, 2.0), l = r.range(0.7, 2.6), t = r.range(0.035, 0.075);
        const col = r.pick(rustCols);
        const rx = r.range(-0.6, 0.6), ry = r.range(0, TAU), rz = r.range(-0.9, 0.9);
        const tilt = r.range(0.1, 0.85);
        box(db, x, y + r.range(-0.04, 0.05), z, l, t, w, {
          rx: Math.cos(ry) * tilt, ry, rz: Math.sin(ry) * tilt, bevel: t * 0.4, seg: 1,
          color: (wx, wy, wz, nx, ny) => blendToward(col, DUNE_PALETTE.sandMid, clamp(ny, 0, 1) * 0.72),
          aux: [0.8, 0.6, 0.2, 0],
        });
      });
    }
    // rib frames / girder sections sticking out of the sand
    for (let i = 0; i < 12; i++) {
      const along = r.range(-shipLen * 0.48, shipLen * 0.6);
      const lat = r.sign() * r.range(5, 18);
      place(along, lat, (x, y, z) => {
        const rr = r.range(0.9, 2.6);
        const ry = r.range(0, TAU);
        const pts = [];
        for (let k = 0; k <= 6; k++) {
          const a = (k / 6) * Math.PI * 0.86;
          pts.push([x + Math.cos(a) * rr * Math.cos(ry), y - 0.5 + Math.sin(a) * rr * 1.1, z + Math.cos(a) * rr * Math.sin(ry)]);
        }
        tube(db, pts, 0.075, { color: r.pick(rustCols), sides: 5 });
        tube(db, pts.map((p) => [p[0] + Math.sin(ry) * 0.5, p[1], p[2] + Math.cos(ry) * 0.5]), 0.06, { color: r.pick(rustCols), sides: 5 });
      });
    }
    // a snapped mast section, chain piles, crates, spars
    for (let i = 0; i < 9; i++) {
      const along = r.range(-shipLen * 0.3, shipLen * 0.55);
      const lat = r.sign() * r.range(6, 20);
      place(along, lat, (x, y, z) => {
        const len = r.range(4, 9);
        const ry = r.range(0, TAU);
        const rz = r.range(0.04, 0.22);
        box(db, x, y + 0.18, z, len, 0.34, 0.34, { ry, rz, color: r.pick([0x7d5a3a, 0x8f8a80, 0x5f4b3a]), bevel: 0.05 });
      });
    }
    for (let i = 0; i < 7; i++) {
      const along = r.range(-shipLen * 0.2, shipLen * 0.5);
      const lat = r.sign() * r.range(7, 16);
      place(along, lat, (x, y, z) => {
        crate(db, x, y + 0.4, z, r.range(0.8, 1.25), r.range(0.7, 1.0), r.range(0.8, 1.2), {
          ry: r.range(0, TAU), rz: r.range(-0.15, 0.15),
          color: (wx, wy, wz, nx, ny) => blendToward(r.pick([0x7a5f3e, 0x6b573f, 0x86684a]), DUNE_PALETTE.sandMid, clamp(ny, 0, 1) * 0.6),
          aux: [0.8, 0.25, 0.2, 0],
        });
      });
    }

    // ---- dry desert scrub — twiggy, wind-bent, bleached --------------------------
    const scrubCols = [0x8a8058, 0x9c8f63, 0x6f6a4a, 0xa89a6a];
    for (let i = 0; i < 130; i++) {
      const x = r.range(-170, 170), z = r.range(-170, 170);
      const y = terrain.heightAt(x, z);
      // keep the sand-scoured trench floor nearly bare
      if (terrain.basinCoords(x, z).ell < 1.0 && r() < 0.86) continue;
      const size = r.range(0.22, 0.62) * (r() < 0.1 ? 1.6 : 1);
      const col = r.pick(scrubCols);
      const bend = 0.35 + r.range(0, 0.5);
      const wx = terrain.wx, wz = terrain.wz;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + r.range(-0.4, 0.4);
        const len = size * r.range(0.7, 1.35);
        const pts = [
          [x, y, z],
          [x + Math.cos(a) * len * 0.3, y + len * 0.5, z + Math.sin(a) * len * 0.3],
          [x + Math.cos(a) * len * 0.55 + wx * bend * len * 0.5, y + len * 0.86, z + Math.sin(a) * len * 0.55 + wz * bend * len * 0.5],
        ];
        tube(db, pts, (i2, t) => lerp(0.018, 0.005, t) * Math.max(0.5, size), { color: col, sides: 3, aux: [0.85, 0, 0, 0] });
      }
    }

    const debMat = createSurfaceMaterial({
      roughness: 0.88, metalness: 0.18, sheen: 0.2, panel: 0.6,
      envMapIntensity: 0.5, macroScale: 1.6, waterY: -1000, wetStrength: 0,
      sandDust: 0.5, sandColor: 0xd9b07c,
      rustColor: 0x6c3718, rustLight: 0xb56c33,
    });
    const debMesh = db.toMesh(debMat, { name: 'Debris field' });
    debMesh.castShadow = true; debMesh.receiveShadow = true;
    scene.add(debMesh);
  }

  // ---- atmosphere FX: blowing sand streamers + dust motes + heat haze ----------
  const fx = buildDesertFX(scene, terrain, basin);

  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 2400);
  const state = {
    scene, camera, atmos, terrain, basin,
    shipMesh, shipM,
    fx,
    name: 'desert',
    time: 0,
    focus: new THREE.Vector3(4, 5, 0),
    update(dt) {
      this.time += dt;
      atmos.update(dt, camera);
      // shadow frustum follows the focus point (camera target on the wreck)
      atmos.updateShadow(this.focus);
      fx.update(dt, camera, this.time);
      if (opts.onUpdate) opts.onUpdate(this, dt);
    },
    applyPreset(p) {
      camera.fov = p.fov ?? 46;
      camera.position.set(...p.pos);
      camera.lookAt(...p.look);
      camera.near = p.near ?? 0.12; camera.far = p.far ?? 2600;
      camera.updateProjectionMatrix();
      atmos.sun.shadow.camera.updateProjectionMatrix?.();
      this.focus.set(...(p.focus ?? p.look));
      if (p.fog !== undefined) scene.fog.density = p.fog;
    },
    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
  };

  state.applyPreset(desertPresets[0]);
  return state;
}

// ---------------------------------------------------------------------------
// Blowing sand: streaked sprites drifting along the wind, near the ground.
// ---------------------------------------------------------------------------
function buildDesertFX(scene, terrain, basin) {
  const r = rng(2025);
  const N = 520;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    const x = r.range(-120, 120), z = r.range(-120, 120);
    const y = terrain.heightAt(x, z) + r.range(0.05, 3.2);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const c = new THREE.Color().setHex(mixHex(0xf0d8ae, 0xfff2dc, r()));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    seeds.push({ speed: r.range(4.5, 11.5), phase: r.range(0, TAU), y: y - terrain.heightAt(x, z), bob: r.range(0.05, 0.4), ox: x, oz: z, x, z });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = makeSoftDiscTexture(64, 0.15);
  const mat = new THREE.PointsMaterial({
    size: 0.42, sizeAttenuation: true, vertexColors: true, map: tex,
    transparent: true, opacity: 0.5, depthWrite: false, alphaTest: 0.02,
    fog: true, blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  // Low wind-blown sand sheets: long translucent ribbons hugging the ground.
  const sheetMat = new THREE.MeshBasicMaterial({ color: 0xf2dcb4, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: true });
  const sheets = [];
  for (let i = 0; i < 16; i++) {
    const len = r.range(18, 44), w = r.range(1.6, 4.2);
    const g = new THREE.PlaneGeometry(len, w, 10, 2);
    const P = g.attributes.position;
    for (let k = 0; k < P.count; k++) {
      P.setZ(k, Math.sin(P.getX(k) * 0.3 + i) * 0.35 + (P.getY(k) / w) * 0.8);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sheetMat.clone());
    m.geometry.rotateX(-Math.PI / 2);
    const a = basin.angle + r.range(-0.5, 0.5);
    const x = basin.x + r.range(-70, 70), z = basin.z + r.range(-70, 70);
    m.position.set(x, terrain.heightAt(x, z) + r.range(0.25, 1.3), z);
    m.rotation.y = a + Math.PI / 2;
    m.userData = { vx: Math.cos(terrain.windAngle) * r.range(2.5, 5.5), vz: Math.sin(terrain.windAngle) * r.range(2.5, 5.5), life: r(), rate: r.range(0.03, 0.08) };
    scene.add(m);
    sheets.push(m);
  }

  // Loose dust motes catching the sun near the camera
  const DN = 260;
  const dpos = new Float32Array(DN * 3);
  const dcol = new Float32Array(DN * 3);
  const dseed = [];
  for (let i = 0; i < DN; i++) {
    dpos[i * 3] = r.range(-40, 40); dpos[i * 3 + 1] = r.range(0, 18); dpos[i * 3 + 2] = r.range(-40, 40);
    const c = new THREE.Color().setHex(mixHex(0xfff0cf, 0xffffff, r()));
    dcol[i * 3] = c.r; dcol[i * 3 + 1] = c.g; dcol[i * 3 + 2] = c.b;
    dseed.push({ p: r.range(0, TAU), s: r.range(0.2, 0.7) });
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  const dmat = new THREE.PointsMaterial({
    size: 0.16, sizeAttenuation: true, vertexColors: true, map: tex,
    transparent: true, opacity: 0.75, depthWrite: false, alphaTest: 0.02,
    blending: THREE.AdditiveBlending, fog: false,
  });
  const dust = new THREE.Points(dgeo, dmat);
  dust.frustumCulled = false;
  scene.add(dust);

  return {
    points, dust, sheets, seeds, dseed,
    update(dt, camera, time) {
      const w = terrain;
      const px = geo.attributes.position, dc = dgeo.attributes.position;
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        s.x += w.wx * s.speed * dt;
        s.z += w.wz * s.speed * dt;
        // wrap within a moving box around the basin centre
        const bx = s.x - basin.x, bz = s.z - basin.z;
        if (Math.hypot(bx, bz) > 150) { s.x = basin.x - bx * 0.92 + r.range(-12, 12); s.z = basin.z - bz * 0.92 + r.range(-12, 12); }
        const gy = terrain.heightAt(s.x, s.z);
        px.setXYZ(i, s.x, gy + s.y + Math.sin(time * 1.3 + s.phase) * s.bob, s.z);
      }
      px.needsUpdate = true;
      // dust motes orbit lazily around the camera
      for (let i = 0; i < DN; i++) {
        const s = dseed[i];
        const t = time * s.s + s.p;
        const cx = camera.position.x, cy = Math.max(1.5, camera.position.y), cz = camera.position.z;
        const ox = Math.sin(t * 0.7) * 22 + Math.cos(t * 0.31) * 9;
        const oz = Math.cos(t * 0.6) * 22 + Math.sin(t * 0.27) * 9;
        const oy = Math.sin(t * 0.9) * 5.5 + ((i * 37) % 11) - 2;
        dc.setXYZ(i, cx + ox, cy + oy, cz + oz);
      }
      dc.needsUpdate = true;
      // wind sheets slide along the ground and fade in/out
      for (const m of sheets) {
        m.position.x += m.userData.vx * dt;
        m.position.z += m.userData.vz * dt;
        m.userData.life += dt * m.userData.rate;
        const lf = m.userData.life % 1;
        m.material.opacity = Math.sin(lf * Math.PI) * 0.16;
        if (lf < 0.01) {
          m.position.x = basin.x + r.range(-80, 80);
          m.position.z = basin.z + r.range(-80, 80);
          m.position.y = terrain.heightAt(m.position.x, m.position.z) + r.range(0.25, 1.3);
        }
      }
    },
  };
}
