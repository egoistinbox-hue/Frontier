import * as THREE from 'three';
import { clamp, lerp, smoothstep, fbm, ridged, noise2, fbmTile, rng, mixHex, ramp, TAU, DEG } from '../core/math.js';
import { Builder, blendToward } from '../core/builder.js';
import { boulder, box } from '../core/kit.js';

// ---------------------------------------------------------------------------
// Desert: wind-sculpted transverse dunes + a long ploughed basin that cradles
// the wreck. The basin, the windward/leeward asymmetry and the fine ripples
// are all evaluated analytically so props can be planted exactly on the sand.
// ---------------------------------------------------------------------------

export const DUNE_PALETTE = {
  sandLight: 0xe6c18c,
  sandMid: 0xd1a26b,
  sandDeep: 0xb07f4e,
  sandShadow: 0x8e6540,
  sandCrest: 0xf0d2a2,
  gravel: 0x8f7a62,
  rock: 0xa98b6a,
  rockDark: 0x6d5641,
};

export class DesertTerrain {
  constructor(opts = {}) {
    this.size = opts.size ?? 620;
    this.seg = opts.seg ?? 512;
    this.seed = opts.seed ?? 5;
    this.windAngle = opts.windAngle ?? 0.55;      // wind direction (radians, from +x toward +z)
    this.basin = opts.basin ?? { x: 0, z: 0, angle: 0.5, length: 130, width: 34, depth: 5.5 };
    this.heightScale = opts.heightScale ?? 1.0;

    const c = Math.cos(this.windAngle), s = Math.sin(this.windAngle);
    this.wx = c; this.wz = s;      // unit vector along the wind
    this.vx = -s; this.vz = c;     // unit vector across the wind (ripple crests run parallel to this)

    // deterministic dune-ridge field: wave vector K (rad), ridge spacing and
    // profile shaping constants
    this.K = opts.K ?? 0.088;
    this.ridgePhase = opts.ridgePhase ?? 0.0;
    this.lean = opts.lean ?? 0.38;  // how much ridges lean off perpendicular to the wind
    this.duneH = opts.duneH ?? 1.0;
    this.duneAmp = opts.duneAmp ?? 0.5;   // overall dune relief scale
    this.duneBase = opts.duneBase ?? 1.5;  // height the site sits above the far plain
  }

  // ---- analytical dune height -------------------------------------------------
  // Transverse dunes: ridges run at ~70 deg to the wind (leaning `lean` toward
  // the wind axis), windward side is a long gentle ramp, lee side a steep slip
  // face. All shape noise is low-frequency; the fine ridges come from a smooth
  // sine field so even a modest mesh reads as sculpted sand instead of facets.
  duneRaw(x, z) {
    const u = x * this.wx + z * this.wz;      // along wind
    const v = x * this.vx + z * this.vz;      // across wind
    // ridge coordinate = across-wind + a little along-wind lean, warped by slow noise
    const warpA = fbm(v * 0.006 + 2.3, u * 0.006 - 1.1, 2, this.seed + 2) * 7.0;
    const warpB = fbm(v * 0.017 - 5.0, u * 0.013 + 3.0, 2, this.seed + 3) * 1.8;
    const coord = v * (1.0 + this.lean * 0.35) + u * this.lean + warpA + warpB;
    // triangular dune profile with a flat, scoured inter-dune corridor
    let tri = (coord * this.K / TAU + this.ridgePhase);
    tri = tri - Math.floor(tri);
    tri = 0.5 - Math.abs(tri - 0.5);          // 0..0.5 triangle
    const h01 = clamp(tri / 0.3, 0, 1);        // crest at 0.3 of half-spacing → peaky ridge
    const slope = Math.pow(h01, 1.55);         // soft convex windward ramp, crest, then lee drop

    // along-ridge crest modulation so ridges are not uniform
    const ampMod = 0.5 + 0.5 * (fbm(coord * 0.004 + 4.0, u * 0.012, 2, this.seed + 5) * 0.7 + 0.5);
    let amp = 12.5 * this.duneH * this.duneAmp * (0.5 + 0.75 * ampMod);

    // height relative to crest line = slope; asymmetric: sharper drop after crest
    let h = slope * amp;
    // gentle inter-dune swale floor
    h -= 2.2 * this.duneH;

    // medium dunes from a second, oblique ridge system (lower amplitude)
    const c2 = v * 1.0 - u * 0.55 + fbm(v * 0.01, u * 0.01, 2, this.seed + 7) * 12.0;
    let tri2 = (c2 * 0.088 / TAU);
    tri2 = tri2 - Math.floor(tri2);
    tri2 = 0.5 - Math.abs(tri2 - 0.5);
    h += Math.pow(clamp(tri2 / 0.36, 0, 1), 1.4) * 3.4 * this.duneH * this.duneAmp - 0.8 * this.duneAmp;

    // broad regional swell
    h += fbm(x * 0.0038 + 11.0, z * 0.0038 - 4.0, 2, this.seed + 13) * 4.0 * this.duneAmp;
    // very low medium-scale undulation (kept small: faceting budget)
    h += Math.sin((x * 0.7 + z * 0.5) * 0.075 + fbm(x * 0.02, z * 0.02, 2, this.seed + 17) * 3.0) * 0.55;
    // fine wind ripples: sinusoidal, perpendicular to wind with slight obliquity
    const ripPhase = (v * 1.0 + u * 0.3) * 3.1 + fbm(v * 0.03, u * 0.02, 2, this.seed + 23) * 5.5;
    h += Math.sin(ripPhase) * 0.05;
    // sand-slide streaks on the lee faces (tiny)
    h += Math.sin(ripPhase * 2.7 + 1.3) * 0.015;
    return h + this.duneBase;
  }

  // raw dune field with the wreck basin carved into it
  heightAt(x, z) {
    let h = this.duneRaw(x, z) * this.heightScale;
    // ---- wreck basin: the hull ploughed a gully and pushed up a bow wave of sand
    const b = this.basin;
    const dx = x - b.x, dz = z - b.z;
    const ca = Math.cos(-b.angle), sa = Math.sin(-b.angle);
    const lx = dx * ca - dz * sa;        // along hull axis
    const lz = dx * sa + dz * ca;        // across hull
    const along = lx / (b.length * 0.5);
    const across = lz / (b.width * 0.5);
    const ell = Math.sqrt(along * along + across * across);
    // main trench (soft ellipse): a smooth bowl so the hull rests inside it
    const trench = 1 - smoothstep(0.2, 1.12, ell);
    h -= trench * b.depth * (1 - 0.35 * across * across * clamp(ell, 0, 1));
    // berms just outside the trench; stronger toward the bow (+x) where sand piled up
    const bermBand = Math.exp(-Math.pow((ell - 1.24) / 0.34, 2));
    const bowBias = 0.5 + 0.5 * smoothstep(-0.3, 0.85, along);
    h += bermBand * 2.4 * bowBias * (1 - 0.55 * clamp(Math.abs(across) - 0.7, 0, 1));
    // sand fan piled beyond the bow
    const fan = Math.exp(-Math.pow((along - 1.16) / 0.3, 2)) * Math.exp(-Math.pow(lz / (b.width * 0.62), 2));
    h += fan * 2.8;
    // smooth crest of the bowl rim
    h += Math.exp(-Math.pow((ell - 1.05) / 0.22, 2)) * 0.9;
    // fade the whole basin influence out with distance so the dune field takes
    // over smoothly past the site (no far-field step)
    const fade = smoothstep(3.6, 1.35, ell);
    return lerp(h + this.duneBase, this.duneRaw(x, z) * this.heightScale + this.duneBase, fade);
  }

  normalAt(x, z, e = 0.6) {
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return new THREE.Vector3(-hx, 2 * e, -hz).normalize();
  }

  // sample the wreck-basin coordinates (along, across, ell) for colour work
  basinCoords(x, z) {
    const b = this.basin;
    const dx = x - b.x, dz = z - b.z;
    const ca = Math.cos(-b.angle), sa = Math.sin(-b.angle);
    const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
    return { lx, lz, along: lx / (b.length * 0.5), across: lz / (b.width * 0.5), ell: Math.sqrt(Math.pow(lx / (b.length * 0.5), 2) + Math.pow(lz / (b.width * 0.55), 2)) };
  }

  build() {
    const { size, seg, seed } = this;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      P.setY(i, this.heightAt(P.getX(i), P.getZ(i)));
    }
    geo.computeVertexNormals();
    const N = geo.attributes.normal;

    // ---- vertex colours: slope-driven sand palette + ripple bands + lee shading
    const col = new Float32Array(P.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const slope = 1 - clamp(ny, 0, 1);
      const u = x * this.wx + z * this.wz;
      const v = x * this.vx + z * this.vz;
      const windFace = nx * this.wx + nz * this.wz;      // +1 windward, -1 lee
      const ripPhase = (v * 1.0 + u * 0.3) * 3.1 + fbm(v * 0.03, u * 0.02, 2, seed + 23) * 5.5;
      const rip = Math.sin(ripPhase);

      let c = DUNE_PALETTE.sandMid;
      // crests bleached by sun, troughs deeper and redder
      c = blendToward(c, DUNE_PALETTE.sandCrest, smoothstep(5, 15, y) * 0.55);
      c = blendToward(c, DUNE_PALETTE.sandDeep, smoothstep(1.5, -5.0, y) * 0.5);
      // fine ripple banding — alternating lit / shaded micro-faces
      c = blendToward(c, rip > 0 ? DUNE_PALETTE.sandLight : DUNE_PALETTE.sandShadow, Math.abs(rip) * 0.11);
      // large blotch variation
      const blot = fbm(x * 0.018 + 4.0, z * 0.018, 3, seed + 31);
      c = blendToward(c, blot > 0 ? DUNE_PALETTE.sandCrest : DUNE_PALETTE.sandDeep, Math.abs(blot) * 0.32);
      // lee-side slip faces: smooth, slightly darker and cooler
      c = blendToward(c, DUNE_PALETTE.sandShadow, clamp(-windFace, 0, 1) * 0.26);
      // steep faces → gravel / exposed hardpan
      c = blendToward(c, DUNE_PALETTE.gravel, smoothstep(0.15, 0.42, slope) * 0.55);
      // basin floor: compacted, damp-looking sand with scoured streaks along the hull
      const bc = this.basinCoords(x, z);
      const inBasin = 1 - smoothstep(0.42, 1.12, bc.ell);
      const scour = Math.sin(bc.lz * 0.75 + fbm(x * 0.05, z * 0.05, 2, seed + 43) * 4.0) * 0.5 + 0.5;
      c = blendToward(c, DUNE_PALETTE.sandDeep, inBasin * 0.42);
      c = blendToward(c, 0x7a6852, inBasin * smoothstep(0.5, 0.85, scour) * 0.34);
      c = blendToward(c, DUNE_PALETTE.sandCrest, inBasin * (1 - scour) * 0.2);

      tmp.setHex(c);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    const uv = new Float32Array(P.count * 2);
    const aux = new Float32Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      uv[i * 2] = P.getX(i) * 0.05; uv[i * 2 + 1] = P.getZ(i) * 0.05;
      aux[i * 4] = 1; aux[i * 4 + 1] = 0; aux[i * 4 + 2] = 0; aux[i * 4 + 3] = 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', geo.attributes.position.clone());
    g.setAttribute('normal', geo.attributes.normal.clone());
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aAux', new THREE.BufferAttribute(aux, 4));
    g.setIndex(geo.index.clone());
    g.computeBoundingSphere();
    geo.dispose();
    return g;
  }

  // Scatter rocks & sandstone outcrops around the basin rim. Returns a Builder
  // (to be merged into the terrain material).
  scatterRocks(opts = {}) {
    const r = rng(opts.seed ?? 91);
    const b = new Builder('desert-rocks');
    const count = opts.count ?? 70;
    const bd = this.basin;
    const ca = Math.cos(bd.angle), sa = Math.sin(bd.angle);
    for (let i = 0; i < count; i++) {
      // tight clusters of sandstone slabs on the basin rim + a few far-flung strays
      const inRim = r() < 0.45;
      let lx, lz;
      if (inRim) {
        const cx = r.pick([-62, -34, 18, 42, 66]) + r.range(-8, 8);
        const side = r.pick([-1, -1, 1, 1]);
        lx = cx; lz = side * r.range(bd.width * 0.42, bd.width * 0.72);
      } else {
        lx = r.range(-170, 170);
        lz = r.range(-170, 170);
      }
      if (Math.abs(lx) < 20 && Math.abs(lz) < 18) { lx += 40 + r.range(0, 20); }
      const x = bd.x + lx * ca - lz * sa;
      const z = bd.z + lx * sa + lz * ca;
      const y = this.heightAt(x, z);
      const s = r.range(0.3, 1.6) * (inRim ? 1.0 : 1.5) * (r() < 0.1 ? 2.2 : 1);
      const sy = s * r.range(0.45, 0.95);
      const hex = blendToward(DUNE_PALETTE.rock, DUNE_PALETTE.rockDark, r.range(0, 0.55));
      boulder(b, x, y + sy * 0.1, z, s, sy, s * r.range(0.7, 1.3), {
        seed: 100 + i,
        detail: s > 1.2 ? 2 : 1,
        ry: r.range(0, TAU),
        color: (wx, wy, wz, nx, ny) => {
          // sandstone: dusty top, raw rock on the sides, sand packed at the base
          let c = blendToward(hex, DUNE_PALETTE.sandMid, clamp(ny, 0, 1) * 0.62);
          c = blendToward(c, DUNE_PALETTE.sandDeep, clamp(1 - (wy - y) / Math.max(0.3, sy), 0.3, 1) * 0.5);
          return c;
        },
        aux: [0.78, 0.05, 0.12, 0],
      });
    }
    return b;
  }
}

// ---------------------------------------------------------------------------
// Underwater: coral reef bed with a wreck trench, seagrass meadows and slopes
// falling away into blue haze.
// ---------------------------------------------------------------------------
export const REEF_PALETTE = {
  sandLight: 0xd9c9a8,
  sandMid: 0xc0ac88,
  sandDeep: 0x9a8564,
  rubble: 0x84735d,
  rock: 0x7d7462,
  rockDark: 0x4f483d,
  weed: 0x4a6a36,
};

export class ReefTerrain {
  constructor(opts = {}) {
    this.size = opts.size ?? 260;
    this.seg = opts.seg ?? 260;
    this.seed = opts.seed ?? 21;
    this.basin = opts.basin ?? { x: 0, z: 0, angle: 0.4, length: 120, width: 34, depth: 3.2 };
    this.floorY = opts.floorY ?? 0;
  }

  heightAt(x, z) {
    let h = 0;
    h += fbm(x * 0.012 + 4.0, z * 0.012 - 3.0, 4, this.seed) * 5.2;
    h += ridged(x * 0.035 + 1.0, z * 0.035 + 8.0, 3, this.seed + 5) * 2.6;
    h += fbm(x * 0.11, z * 0.11, 2, this.seed + 9) * 0.55;
    // reef rim: a raised ring of coral ridges around the site
    const rr = Math.sqrt(x * x + z * z);
    h += smoothstep(38, 78, rr) * 7.5 * (0.5 + 0.5 * ridged(x * 0.02, z * 0.02, 3, this.seed + 13));
    // fall-off toward the far edges (blue depth)
    h -= smoothstep(82, 128, rr) * 14.0;

    // wreck trench
    const b = this.basin;
    const dx = x - b.x, dz = z - b.z;
    const ca = Math.cos(-b.angle), sa = Math.sin(-b.angle);
    const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
    const ell = Math.sqrt(Math.pow(lx / (b.length * 0.5), 2) + Math.pow(lz / (b.width * 0.5), 2));
    const trench = 1 - smoothstep(0.3, 1.15, ell);
    h -= trench * b.depth;
    const rim = Math.exp(-Math.pow((ell - 1.3) / 0.4, 2));
    h += rim * 1.6;
    return h + this.floorY;
  }

  build() {
    const { size, seg, seed } = this;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, this.heightAt(P.getX(i), P.getZ(i)));
    geo.computeVertexNormals();
    const N = geo.attributes.normal;
    const col = new Float32Array(P.count * 3);
    const uv = new Float32Array(P.count * 2);
    const aux = new Float32Array(P.count * 4);
    const tmp = new THREE.Color();
    const b = this.basin;
    const ca = Math.cos(-b.angle), sa = Math.sin(-b.angle);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const slope = 1 - clamp(N.getY(i), 0, 1);
      const n1 = fbm(x * 0.03 + 2.0, z * 0.03, 3, seed + 41);
      const n2 = fbm(x * 0.12, z * 0.12 + 3.0, 2, seed + 47);
      let c = REEF_PALETTE.sandMid;
      c = blendToward(c, REEF_PALETTE.sandLight, clamp(n1 * 0.7 + 0.4, 0, 1) * 0.45);
      c = blendToward(c, REEF_PALETTE.sandDeep, clamp(-n1 * 0.8, 0, 1) * 0.5);
      c = blendToward(c, REEF_PALETTE.rubble, smoothstep(0.12, 0.3, slope) * 0.7);
      c = blendToward(c, REEF_PALETTE.rockDark, smoothstep(0.32, 0.52, slope) * 0.65);
      // seagrass patch mask baked into extra channel
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      const ell = Math.sqrt(Math.pow(lx / (b.length * 0.5), 2) + Math.pow(lz / (b.width * 0.5), 2));
      const inTrench = 1 - smoothstep(0.45, 1.1, ell);
      c = blendToward(c, REEF_PALETTE.sandDeep, inTrench * 0.35);
      const grass = clamp(smoothstep(0.05, 0.5, fbm(x * 0.02 + 9.0, z * 0.02, 3, seed + 53)) * (1 - inTrench * 0.8), 0, 1);
      c = blendToward(c, REEF_PALETTE.weed, grass * 0.5);
      // silt lines
      const silt = Math.sin((x * 0.8 + z * 0.35) * 0.55 + fbm(x * 0.03, z * 0.03, 2, seed + 59) * 5.0);
      c = blendToward(c, silt > 0 ? REEF_PALETTE.sandLight : REEF_PALETTE.sandDeep, Math.abs(silt) * 0.18);
      tmp.setHex(c);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      uv[i * 2] = x * 0.05; uv[i * 2 + 1] = z * 0.05;
      aux[i * 4] = 0.85 + 0.15 * clamp(N.getY(i), 0, 1);
      aux[i * 4 + 1] = 0;
      aux[i * 4 + 2] = clamp(n2 * 0.6 + 0.2, 0, 1) * 0.4;
      aux[i * 4 + 3] = grass;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', geo.attributes.position.clone());
    g.setAttribute('normal', geo.attributes.normal.clone());
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aAux', new THREE.BufferAttribute(aux, 4));
    g.setIndex(geo.index.clone());
    g.computeBoundingSphere();
    geo.dispose();
    return g;
  }

  scatterRocks(opts = {}) {
    const r = rng(opts.seed ?? 131);
    const b = new Builder('reef-rocks');
    const count = opts.count ?? 70;
    for (let i = 0; i < count; i++) {
      const rr = r.range(8, 84);
      const a = r.range(0, TAU);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      // keep bommies off the wreck trench
      const dx = x - this.basin.x, dz = z - this.basin.z;
      const ca = Math.cos(-this.basin.angle), sa = Math.sin(-this.basin.angle);
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      const ell = Math.sqrt(Math.pow(lx / (this.basin.length * 0.56), 2) + Math.pow(lz / (this.basin.width * 0.44), 2));
      if (ell < 1.0) continue;
      const y = this.heightAt(x, z);
      const s = r.range(0.3, 1.5) * (r() < 0.1 ? 1.9 : 1);
      const hex = blendToward(REEF_PALETTE.rock, REEF_PALETTE.rockDark, r.range(0, 0.6));
      boulder(b, x, y + s * 0.22, z, s, s * r.range(0.5, 1.0), s * r.range(0.7, 1.2), {
        seed: 300 + i,
        detail: s > 1.3 ? 2 : 1,
        ry: r.range(0, TAU),
        color: (wx, wy, wz, nx, ny) => blendToward(hex, REEF_PALETTE.sandMid, clamp(ny, 0, 1) * 0.35),
        aux: [0.78, 0, 0.1, 0.6],
      });
    }
    return b;
  }
}
