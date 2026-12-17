import * as THREE from 'three';
import { Builder, blendToward, rustMask } from '../core/builder.js';
import {
  tube, rope, bar, ball, box, boulder, chain, railing, ladder, barrel, crate,
  torusAt, disc, sheet, sheet2, quadFacing, boxSweep,
} from '../core/kit.js';
import { clamp, lerp, smoothstep, TAU, fbm, noise2, noise3, rng, mixHex, ramp, DEG, fract, sign } from '../core/math.js';

// ============================================================================
// SHIPS — procedural wrecks, hero or background, old or modern.
// Local frame: +X = bow, +Y = up, +Z = starboard. Length in metres.
// Each generator fills a Builder positioned around its own origin and is
// later placed / tilted / reefed by the scene composer.
// ============================================================================

// Generic "is this patch of plating shot through by rust?" test used by every
// hull for missing plate patches and jagged deck holes.
function holeTest(x, y, z, w = 0) {
  const n = fbm(x * 0.11 + 31.7, z * 0.11 + 9.1 + y * 0.07, 4, 77);
  const n2 = fbm(x * 0.42 + w, y * 0.35, 3, 131);
  return n * 0.72 + n2 * 0.28;
}

// ---------------------------------------------------------------------------
// 1. STEAM FREIGHTER / LIBERTY-STYLE CARGO SHIP  (~95 m)
// ---------------------------------------------------------------------------
export function buildFreighter(opts = {}) {
  const L = opts.length ?? 95;
  const B = opts.beam ?? 13.4;
  const D = opts.depth ?? 8.4;          // keel → main deck
  const seed = opts.seed ?? 11;
  const r = rng(seed);
  const b = new Builder('freighter');
  const hb = B / 2;

  const P = {
    hull: opts.hull ?? 0x3c4348,
    hullWorn: opts.hullWorn ?? 0x767b76,
    upper: opts.upper ?? 0x9d9a90,
    upperWorn: opts.upperWorn ?? 0xb9b3a4,
    boot: opts.boot ?? 0x7c2f1e,
    deck: opts.deck ?? 0x77644b,
    deckLight: opts.deckLight ?? 0x9c8a6c,
    keel: opts.keel ?? 0x5a2b1c,
    super: opts.super ?? 0xd9d3c0,
    superAccent: opts.superAccent ?? 0x9a4b30,
    rail: opts.rail ?? 0x9aa0a2,
    pipe: opts.pipe ?? 0x6a645a,
    funnel: opts.funnel ?? 0x8e3a2a,
    funnelBand: opts.funnelBand ?? 0x23282c,
    rubber: opts.rubber ?? 0x2a2b2d,
    glass: opts.glass ?? 0x1d343d,
    brass: opts.brass ?? 0xb08a3e,
    rust: opts.rust ?? 0x6a3a1d,
  };

  // ---- hull coordinate functions -------------------------------------------
  const xKeel = -L / 2 + 0.07 * L;
  const xStem = L / 2;
  const xStern = -L / 2;
  const deckY = 0;                         // main deck at local y = 0
  // half-beam at deck level along x; transom stern + raked stem with flare
  const halfBeamDeck = (x) => {
    if (x > xStem) return 0;
    if (x < xStern) return 0;
    if (x >= xKeel) {
      const t = (x - xKeel) / (xStem - xKeel);           // 0..1 bow
      return hb * Math.pow(Math.max(0, 1 - Math.pow(t, 1.75)), 0.42);
    }
    const t = (x - xStern) / (xKeel - xStern);           // 0..1 stern
    // transom: beam opens quickly then settles
    return hb * (0.74 + 0.26 * smoothstep(0, 0.3, t)) * (0.62 + 0.38 * Math.sqrt(t));
  };
  const sheer = (x) => {
    const t = (x - xStern) / L;                           // 0 stern → 1 bow
    return 0.9 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.0) + 0.35 * Math.pow(Math.max(0, 0.28 - t) / 0.28, 1.4);
  };
  // Tumblehome / flare: how much the half-beam narrows toward the keel
  const flareAt = (x) => {
    const t = clamp((x - xKeel) / (xStem - xKeel), 0, 1);
    return 0.86 - 0.42 * Math.pow(t, 2.0) - 0.06 * (1 - t);
  };
  // keel line: rises into the forefoot and stern
  const keelY = (x) => {
    const tBow = clamp((x - xKeel) / (xStem - xKeel), 0, 1);
    const tSt = clamp((xStern - x) / (xStem - xStern), 0, 1);
    let y = -D * (1 - 0.92 * Math.pow(tBow, 2.4));
    if (tBow <= 0) y = -D;
    if (x < xKeel) {
      const k = clamp((x - xStern) / (xKeel - xStern), 0, 1);
      y = -D * (0.42 + 0.58 * smoothstep(0.0, 0.42, k));
    }
    void tSt;
    return y;
  };

  // Section point: v ∈ [0,1] from keel (0) to sheer (1) on side s (+1 stbd, -1 port).
  const sectionPoint = (x, v, s, lift = 0) => {
    const yk = keelY(x) + lift;
    const yt = deckY + sheer(x) + lift;
    const y = lerp(yk, yt, v);
    const hbx = halfBeamDeck(x);
    // rounded bilge: half-beam opens quickly from the flat of the bottom
    const zz = hbx * (0.045 + 0.955 * Math.pow(clamp(v, 0, 1), 0.55));
    return [x, y, s * zz];
  };

  // ---- hull skin ------------------------------------------------------------
  {
    const nx = 74, nv = 15;
    for (const s of [1, -1]) {
      // gather grid points, dropping cells holed by rust
      const pts = [], uvs = [];
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const x = lerp(xStern, xStem, u);
        for (let j = 0; j <= nv; j++) {
          const v = j / nv;
          const p = sectionPoint(x, v, s);
          pts.push(p);
          uvs.push(u, v);
        }
      }
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nv; j++) {
        const k = i * (nv + 1) + j;
        pos.push(pts[k][0], pts[k][1], pts[k][2]);
        uv.push(uvs[k * 2], uvs[k * 2 + 1]);
      }
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < nv; j++) {
          const xm = lerp(xStern, xStem, (i + 0.5) / nx);
          const vm = (j + 0.5) / nv;
          const ym = lerp(keelY(xm), deckY + sheer(xm), vm);
          // never punch the very bottom strip of floaters: keep cells below waterline solid near keel
          const hole = holeTest(xm, vm, 0, s * 13) + (opts.breach ? opts.breach(xm, vm, s) : 0);
          if (hole > 0.36 && vm > 0.3 && vm < 0.94) continue;
          if (hole > 0.52 && vm <= 0.3) continue;
          const a = i * (nv + 1) + j, bb = (i + 1) * (nv + 1) + j, c = i * (nv + 1) + j + 1, d = (i + 1) * (nv + 1) + j + 1;
          if (s > 0) idx.push(a, bb, c, bb, d, c);
          else idx.push(a, c, bb, bb, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      b.add(g, {
        localColor: true,
        uvScale: 0.22,
        color: (lx, ly, lz, nx, ny, nz, wx, wy, wz, gx, gy, gz) => {
          const top = clamp(ly, keelY(lx), deckY + sheer(lx));
          const sh = sheer(lx);
          let c = P.hull;
          const depthT = clamp((deckY + sh - top) / (deckY + sh - keelY(lx)), 0, 1);
          // upper strake lighter & more worn, near-waterline boot-topping red
          if (depthT < 0.14) c = mixHex(P.upper, P.hull, smoothstep(0.02, 0.14, depthT) * 0.55);
          if (depthT > 0.62) c = blendToward(c, P.boot, smoothstep(0.62, 0.8, depthT) * 0.8);
          if (depthT > 0.93) c = blendToward(c, P.keel, smoothstep(0.93, 1, depthT));
          // streaks & blotches
          const streak = fbm(lx * 0.09, top * 0.55, 3, seed + 4);
          c = blendToward(c, streak > 0 ? P.hullWorn : P.rust, Math.abs(streak) * 0.45);
          return c;
        },
        aux: (lx, ly, lz) => {
          const h = clamp(holeTest(lx, ly * 0.2, lz) * 1.6 - 0.15, 0, 1);
          const ao = 0.82 + 0.18 * clamp((ly + D) / D, 0, 1);
          return [ao, 0.25 + h * 0.6, 0.1, 0.2];
        },
      });
      g.dispose();
    }
  }

  // ---- keel, stem & sternpost -------------------------------------------------
  {
    const kp = [];
    for (let i = 0; i <= 16; i++) {
      const x = lerp(xStern, xStem, i / 16);
      kp.push([x, keelY(x) - 0.12, 0]);
    }
    boxSweep(b, kp.map((p) => new THREE.Vector3(...p)), kp.map(() => new THREE.Vector3(0, -1, 0)), {
      width: 0.46, depth: 0.62, color: P.keel, localColor: true, aux: [0.7, 0.7, 0.1, 0.4],
    });
    // stem bar from forefoot to bow
    tube(b, [[xStem + 0.15, keelY(xStem) - 0.1, 0], [xStem + 0.55, deckY * 0.55, 0], [xStem + 0.35, deckY + sheer(xStem) + 0.35, 0]], 0.26, { color: P.keel, sides: 6 });
  }

  // ---- deck + bulwark + waterways ---------------------------------------------
  {
    const nx = 56;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) {
      const x = lerp(xStern + 0.2, xStem - 0.5, i / nx);
      const hwb = halfBeamDeck(x);
      for (let j = 0; j <= 4; j++) {
        const zz = lerp(-hwb, hwb, j / 4);
        // slight camber
        const camber = 0.16 * (1 - Math.pow(Math.abs(zz) / Math.max(0.001, hwb), 2));
        pos.push(x, deckY + sheer(x) + camber - 0.02, zz);
        uv.push((x - xStern) / L, zz / B);
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < 4; j++) {
        const xm = lerp(xStern, xStem, (i + 0.5) / nx);
        const hm = holeTest(xm, 0, (j - 1.5) * 2.2, 51);
        // big cargo hatches / collapsed areas — punch irregular holes
        if (hm > 0.47) continue;
        if (opts.deckHole && opts.deckHole(xm, (j - 1.5) / 2)) continue;
        const a = i * 5 + j, bb = (i + 1) * 5 + j, c = i * 5 + j + 1, d = (i + 1) * 5 + j + 1;
        idx.push(a, c, bb, bb, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    b.add(g, {
      localColor: true,
      uvScale: 0.3,
      color: (lx, ly, lz) => {
        let c = P.deck;
        const p = fbm(lx * 0.14, lz * 0.14, 3, seed + 8);
        c = blendToward(c, p > 0 ? P.deckLight : P.rust, Math.abs(p) * 0.55);
        // walkway strips along the edges
        const hwb = halfBeamDeck(lx);
        if (Math.abs(lz) > hwb - 1.5) c = blendToward(c, P.deckLight, 0.35);
        return c;
      },
      aux: (lx, ly, lz) => [0.72 + 0.2 * (1 - Math.abs(lz) / hb), 0.45, 0.15, 0.15],
    });
    g.dispose();
    // bulwark: swept box strip along the sheer on both sides
    for (const s of [1, -1]) {
      const pts = [], iw = [];
      for (let i = 0; i <= 26; i++) {
        const x = lerp(xStern + 0.2, xStem - 0.6, i / 26);
        const z = s * halfBeamDeck(x);
        pts.push(new THREE.Vector3(x, deckY + sheer(x) + 0.02, z));
        iw.push(new THREE.Vector3(0, 1, 0));
      }
      boxSweep(b, pts, iw, {
        width: 0.16, depth: 0.95,
        localColor: true,
        color: (lx, ly) => blendToward(P.upper, P.hull, smoothstep(0, 1, clamp(1 - (ly - sheer(lx)) / 1.0, 0, 1)) * 0.4),
        aux: [0.85, 0.55, 0.3, 0.2],
      });
      // cap rail
      const cap = pts.map((p) => [p.x, p.y + 0.98, p.z]);
      tube(b, cap, 0.075, { color: P.rail, sides: 5 });
    }
  }

  // ---- hawse pipes, anchors, portholes, scuppers ------------------------------
  {
    for (const s of [1, -1]) {
      // hawse pipe rings near the bow
      for (const xx of [xKeel + 5.5, xKeel + 7.4]) {
        const hwb = halfBeamDeck(xx);
        torusAt(b, xx, 2.4 - 0.4 * (hwb / hb), s * (hwb * 0.86 + 0.05), 0.33, 0.09, { ry: s > 0 ? 0 : Math.PI, rx: 0.1, color: P.rubber, rx: Math.PI / 2 * 0 + 0.06 });
        disc(b, xx, 2.4 - 0.4 * (hwb / hb), s * (hwb * 0.85), 0.27, { h: 0.12, color: 0x0d0f10, rz: Math.PI / 2, rx: 0.06 });
      }
      // portholes along the upper strake (some glass gone)
      for (let x = xStern + 6; x < xKeel + 2; x += 2.6) {
        const hwb = halfBeamDeck(x);
        const y = 1.25 - 0.25 * (hwb / hb);
        const gone = fract(Math.sin(x * 12.9898 + s * 4.1) * 43758.5453) > 0.68;
        torusAt(b, x, y, s * (hwb * 0.965 + 0.04), 0.27, 0.075, { ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, color: P.rubber });
        disc(b, x, y, s * (hwb * 0.96 + 0.02), 0.22, { h: 0.08, rz: Math.PI / 2, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2, color: gone ? 0x07090a : P.glass });
      }
      // anchor on the bow flare
      const ax = xKeel + 4.2;
      const az = s * (halfBeamDeck(ax) * 0.93 + 0.22);
      b.at(ax, 1.1, az, 0.15, 0, s * 0.16, 1, 1, 1, (bb) => {
        box(bb, 0, 0, 0, 0.16, 2.5, 0.16, { color: 0x33383c, bevel: 0.03 });
        box(bb, 0, 1.3, 0.38, 0.14, 0.14, 0.85, { color: 0x33383c, bevel: 0.03 });
        torusAt(bb, 0, 1.5, 0, 0.26, 0.06, { rx: 0, color: 0x2a2d30, ts: 12 });
        for (const fs of [-1, 1]) {
          bb.at(0, -1.15, 0, 0, 0, fs * 0.75, 1, 1, 1, (b2) => {
            box(b2, 0, -0.35, 0, 0.5, 0.9, 0.14, { color: 0x33383c, bevel: 0.04 });
            box(b2, 0, -0.82, 0, 0.82, 0.34, 0.12, { color: 0x2d3236, bevel: 0.05 });
          });
        }
      });
      // chain from hawse to anchor
      chain(b, [[xKeel + 5.5, 2.2, s * (hb * 0.52)], [ax + 0.4, 2.5, az + s * 0.25], [ax, 2.6, az]], { color: P.rust, linkLen: 0.32, linkRadius: 0.09 });
    }
  }

  // ---- cargo hatch coamings ---------------------------------------------------
  const hatches = [
    { x: -L * 0.26, len: 11.5, w: 6.4, collapse: 0.55 },
    { x: -L * 0.02, len: 11.5, w: 6.4, collapse: 0.2 },
    { x: L * 0.21, len: 9.5, w: 6.0, collapse: 0.75 },
  ];
  for (const h of hatches) {
    const { x, len, w, collapse } = h;
    const y0 = deckY + sheer(x) + 0.14;
    b.at(x, y0, 0, 0, 0, 0, 1, 1, 1, (bb) => {
      // coaming walls
      const t = 0.22;
      box(bb, 0, 0.45, w / 2, len, 0.9, t, { color: P.deckLight, bevel: 0.03 });
      box(bb, 0, 0.45, -w / 2, len, 0.9, t, { color: P.deckLight, bevel: 0.03 });
      box(bb, len / 2, 0.45, 0, t, 0.9, w, { color: P.deckLight, bevel: 0.03 });
      box(bb, -len / 2, 0.45, 0, t, 0.9, w, { color: P.deckLight, bevel: 0.03 });
      // hatch boards / beams, broken and sunken by `collapse`
      const nb = 16;
      const bw = (len - 0.6) / nb;
      for (let i = 0; i < nb; i++) {
        const t0 = (i + 0.5) / nb;
        const px = lerp(-len / 2 + 0.3, len / 2 - 0.3, t0);
        const gone = fbm(px * 0.32, seed * 0.7, 2, 19) + 0.5 > 1.34 - collapse;
        if (gone) continue;
        const droop = collapse * (0.25 + 0.55 * Math.abs(fbm(px * 0.3, 1.7, 2, 23)));
        box(bb, px, 0.8 - droop * 1.2, 0, bw * 0.9, 0.16, w - 0.22, {
          color: blendToward(P.deck, P.deckLight, hash(i * 3.1 + seed) * 0.6), bevel: 0.04,
          rz: (hash(px + i) - 0.5) * (0.06 + droop * 0.42),
        });
        // steel beams crossing the hatch every fourth plank
        if (i % 4 === 1) box(bb, px, 0.88 - droop * 0.9, 0, 0.16, 0.14, w - 0.25, { color: P.rail, bevel: 0.03, rz: (hash(px * 2 + i) - 0.5) * 0.14 });
      }
    });
  }

  // ---- kingposts, masts, derricks, booms --------------------------------------
  const masts = [
    { x: -L * 0.25, h: 15.5, boomX: -L * 0.12, lean: 0.05, boomBroken: true },
    { x: L * 0.05, h: 16.5, boomX: -L * 0.06, lean: -0.03, boomBroken: false },
    { x: L * 0.28, h: 14.5, boomX: L * 0.19, lean: 0.06, boomBroken: false },
  ];
  for (const m of masts) {
    const yb = deckY + sheer(m.x);
    // kingpost pair (a frame)
    b.at(m.x, yb, 0, 0, 0, m.lean, 1, 1, 1, (bb) => {
      box(bb, 0, m.h / 2, 0, 0.62, m.h, 0.62, { color: P.upper, bevel: 0.05, seg: 2 });
      // lattice bands
      for (let y = 2; y < m.h - 1; y += 2.6) {
        box(bb, 0, y, 0, 0.76, 0.12, 0.76, { color: P.rail, bevel: 0.02 });
      }
      // cross-trees: a pair of beams carrying the derrick / stays
      for (const cy of [m.h * 0.62, m.h * 0.92]) {
        box(bb, 0, cy, 0, 0.26, 0.24, 3.6, { color: P.upperWorn, bevel: 0.05 });
        for (const sz of [-1, 1]) box(bb, 0, cy - 0.34, sz * 1.35, 0.16, 0.5, 0.16, { color: P.rail, bevel: 0.03, rx: sz * 0.55 });
      }
      // top platform + lamp
      box(bb, 0, m.h + 0.2, 0, 1.05, 0.16, 1.05, { color: P.deck, bevel: 0.04 });
      torusAt(bb, 0, m.h + 0.8, 0, 0.38, 0.05, { rx: Math.PI / 2, color: P.rail });
      ball(bb, 0, m.h + 1.25, 0, 0.2, 0.26, 0.2, { color: 0xd8d0c0 });
    });
    // derrick boom: live one leaning over the hatch, broken one hinged down
    const hingeY = yb + 2.2;
    if (m.boomBroken) {
      const a = [m.x + 0.3, hingeY, 0.3];
      const dirX = m.boomX - m.x;
      const A = new THREE.Vector3(...a);
      const Bp = new THREE.Vector3(m.x + dirX * 1.05 + 1, hingeY + 2.0, 5.2);
      tube(b, [A, Bp], 0.27, { color: P.upperWorn, sides: 7 });
      rope(b, Bp, [Bp.x, yb + 0.3, Bp.z + 0.5], 0.2, 0.045, { color: P.pipe });
      rope(b, [m.x, hingeY + 0.5, 0.5], Bp, 0.25, 0.05, { color: P.pipe });
      rope(b, [m.x + 0.3, hingeY, 0.3], Bp, 0.15, 0.05, { color: P.pipe });
    } else {
      const a = [m.x - 0.4, hingeY, -0.3];
      const dirx = m.boomX - m.x;
      const b1 = [m.x + dirx, hingeY + 9.4, -1.4];
      tube(b, [a, b1], 0.29, { color: P.upperWorn, sides: 7 });
      disc(b, (a[0] + b1[0]) / 2, (a[1] + b1[1]) / 2, (a[2] + b1[2]) / 2, 0.34, { h: 0.12, rz: Math.PI / 2, rx: 0.32, color: P.rail, seg: 10 });
      // topping lift + cargo falls
      rope(b, [m.x, yb + m.h * 0.96, 0], b1, 0.6, 0.045, { color: P.rail });
      rope(b, b1, [b1[0] + 0.4, yb + 1.9, b1[2] - 0.4], 1.2, 0.045, { color: P.pipe });
      ball(b, b1[0] + 0.4, yb + 1.75, b1[2] - 0.4, 0.34, 0.42, 0.34, { color: 0x5a5148 }); // dangling cargo hook block
    }
  }

  // ---- midships superstructure (accommodation block, bridge, funnel) --------
  const supX = -L * 0.47;
  const supW = B * 0.78;
  {
    const yb = deckY + sheer(supX);
    b.at(supX, yb, 0, 0, 0, 0, 1, 1, 1, (bb) => {
      // two-tier deckhouse
      box(bb, 0, 2.0, 0, 9.6, 4.0, supW, { color: P.super, bevel: 0.14, seg: 2 });
      box(bb, 0.5, 4.75, 0, 7.2, 1.6, supW * 0.84, { color: P.super, bevel: 0.12, seg: 2 });
      // dark stripe along the house (modern livery band)
      box(bb, 0, 3.1, 0, 9.68, 0.5, supW + 0.06, { color: P.superAccent, bevel: 0.04 });
      box(bb, 0.5, 4.35, 0, 7.28, 0.34, supW * 0.84 + 0.06, { color: P.superAccent, bevel: 0.03 });
      // windows: rows of dark inset panes with frame lips
      for (const [rowY, rowX, rowW, rows] of [[2.05, 0, 8.9, 0.78], [4.78, 0.5, 6.5, 0.6]]) {
        const n = Math.round(rowW / 1.45);
        for (let i = 0; i < n; i++) {
          const px = rowX - rowW / 2 + (i + 0.5) * (rowW / n);
          for (const s of [1, -1]) {
            const zz = s * (rowY > 3 ? supW * 0.84 / 2 : supW / 2);
            box(bb, px, rowY, zz, 0.92, rows, 0.12, { color: P.rubber, bevel: 0.03 });
            box(bb, px, rowY, zz + s * 0.05, 0.74, rows * 0.74, 0.08, { color: hash(i * 7 + rowY) > 0.25 ? P.glass : 0x0b0d0e, bevel: 0.02 });
          }
        }
        // front / rear rows
        if (rowY > 3) {
          for (const fx of [0.5 + rowW / 2, 0.5 - rowW / 2]) {
            for (let i = 0; i < 4; i++) {
              const pz = -supW * 0.62 + (i + 0.5) * (supW * 1.24 / 4);
              box(bb, fx, rowY, pz, 0.12, rows, 0.9, { color: P.rubber, bevel: 0.03 });
              box(bb, fx + Math.sign(fx - 0.5) * 0.05, rowY, pz, 0.08, rows * 0.74, 0.72, { color: P.glass, bevel: 0.02 });
            }
          }
        }
      }
      // bridge block
      box(bb, 1.2, 6.25, 0, 4.2, 1.5, supW * 0.9, { color: P.super, bevel: 0.16, seg: 2 });
      // bridge windows, wraparound
      for (let i = 0; i < 5; i++) {
        const pz = -supW * 0.8 + (i + 0.5) * (supW * 1.6 / 5);
        box(bb, 3.32, 6.4, pz, 0.1, 0.72, 1.35, { color: 0x14252c, bevel: 0.02 });
        box(bb, 3.36, 6.4, pz, 0.06, 0.56, 1.15, { color: P.glass, bevel: 0.02 });
      }
      box(bb, 3.38, 6.4, 0, 0.1, 0.72, supW * 0.8, { color: P.glass, bevel: 0.02 });
      // bridge wings
      for (const s of [1, -1]) {
        box(bb, 2.6, 5.95, s * (supW * 0.45 + 1.0), 1.9, 0.46, 2.4, { color: P.super, bevel: 0.1 });
        box(bb, 3.2, 6.25, s * (supW * 0.45 + 1.75), 0.45, 0.66, 0.85, { color: 0x1c272c, bevel: 0.04 });
      }
      // roof: radar mast, aerials, lamp, funnel
      box(bb, 1.2, 7.1, 0, 3.9, 0.22, supW * 0.86, { color: P.deck, bevel: 0.05 });
      // funnel: raked oval with cap & bands, rusted through near top
      bb.at(0.9, 7.15, 0, 0, 0, -0.1, 1, 1, 1, (b2) => {
        const fh = 5.1;
        const fg = new THREE.CylinderGeometry(1.05, 1.18, fh, 14, 6, false);
        const FP = fg.attributes.position;
        for (let i = 0; i < FP.count; i++) {
          const y = FP.getY(i);
          const t = (y + fh / 2) / fh;
          FP.setZ(i, FP.getZ(i) * lerp(1.28, 0.88, t));
          FP.setX(i, FP.getX(i) * lerp(0.86, 0.62, t));
        }
        fg.computeVertexNormals();
        b2.at(0, fh / 2, 0, 0, 0, 0, 1, 1, 1, (b3) => {
          b3.add(fg, {
            localColor: true,
            color: (lx, ly) => {
              const t = clamp((ly + fh / 2) / fh, 0, 1);
              let c = mixHex(P.funnel, P.funnelBand, smoothstep(0.7, 0.74, t) * (1 - smoothstep(0.84, 0.88, t)));
              if (t > 0.9) c = blendToward(c, 0x121416, smoothstep(0.9, 1, t));
              return c;
            },
            aux: [0.9, 0.65, 0.2, 0.2],
          });
        });
        fg.dispose();
        // cap plate
        disc(b2, 0, fh + 0.05, 0, 0.66, { h: 0.14, seg: 12, color: 0x201d1b, rz: 0 });
        for (const yy of [1.0, fh - 1.4]) torusAt(b2, 0, yy, 0, 0.82, 0.05, { rx: Math.PI / 2, color: P.rail, ts: 16 });
        box(b2, 0, 0.45, 0, 1.9, 0.9, 1.75, { color: P.super, bevel: 0.12 });
        // steam pipe
        tube(b2, [[-1.6, 1.0, 0.4], [-0.9, 1.1, 0.3]], 0.12, { color: P.pipe, sides: 6 });
        // whistle
        tube(b2, [[-0.5, fh * 0.55, 0.9], [0.5, fh * 0.68, 0.9]], 0.11, { color: P.brass, sides: 6 });
      });
      // radar mast + scanner
      b.at(0.1, 7.2, 0, 0, 0, 0, 1, 1, 1, (b2) => {
        box(b2, 0, 1.4, 0, 0.28, 2.8, 0.28, { color: P.upper, bevel: 0.04 });
        box(b2, 0, 2.7, 0, 1.9, 0.16, 0.16, { color: P.upper, bevel: 0.03 });
        // open-array radar broken off, hanging by one bracket
        b2.at(0.35, 3.3, 0.2, 0.5, 0.4, 0.7, 1, 1, 1, (b3) => {
          box(b3, 0, 0, 0, 2.6, 0.2, 0.34, { color: P.upperWorn, bevel: 0.05 });
        });
        tube(b2, [[0.5, 3.5, -0.3], [0.6, 5.4, -0.35]], 0.035, { color: P.rail, sides: 4 });
        tube(b2, [[-0.5, 2.9, 0.2], [-0.7, 4.6, 0.2]], 0.03, { color: P.rail, sides: 4 });
      });
      // lifeboat davits + one remaining torn lifeboat
      for (const s of [1, -1]) {
        for (const dx of [-2.6, 1.0]) {
          const x0 = dx, z0 = s * (supW / 2 + 0.3);
          tube(bb, [[x0, 3.9, z0], [x0, 6.9, z0], [x0, 7.15, z0 + s * 1.5]], 0.09, { color: P.rail, sides: 6 });
          tube(bb, [[x0, 4.4, z0], [x0, 6.6, z0 + s * 0.9]], 0.06, { color: P.rail, sides: 5 });
          rope(bb, [x0, 7.15, z0 + s * 1.45], [x0, 5.2, z0 + s * 1.3], 0.02, 0.03, { color: P.pipe });
        }
        if (s > 0) {
          // destroyed lifeboat: broken open hull shell tilted in the davits
          bb.at(-0.8, 4.6, s * (supW / 2 + 1.65), 0.3, 0.1, -0.32, 1, 1, 1, (b2) => {
            const shellPts = [];
            for (let i = 0; i <= 10; i++) {
              const t = i / 10;
              const x = lerp(-3.0, 3.0, t);
              const w = Math.sin(t * Math.PI) * 0.72;
              const pts = [];
              for (let k = 0; k <= 6; k++) {
                const a = lerp(Math.PI * 0.08, Math.PI * 0.92, k / 6);
                pts.push([x, Math.sin(a) * 0.78 - 0.2, Math.cos(a) * w * 1.1]);
              }
              shellPts.push({ x, pts });
            }
            for (let i = 0; i < 10; i++) {
              for (let k = 0; k < 6; k++) {
                if (i > 4 && k > 2) continue; // torn out side
                const A = shellPts[i].pts[k], Bq = shellPts[i + 1].pts[k], C = shellPts[i + 1].pts[k + 1], Dq = shellPts[i].pts[k + 1];
                quadFacing(b2, A, Bq, C, Dq, [0, Math.cos((k + 0.5) / 6 * Math.PI) * 0.4, Math.sin((k + 0.5) / 6 * Math.PI)], { color: P.super, });
              }
            }
          });
        }
      }
      // deck rail around the house top
      railing(bb, [[-5.4, 5.5, -supW * 0.42], [-5.4, 5.5, supW * 0.42]], { height: 0.95, radius: 0.032, step: 1.3, color: P.super });
      // stair tower down to the deck, blown apart
      for (let i = 0; i < 8; i++) {
        const t = i / 8;
        box(bb, -7.1, lerp(3.4, 0.4, t), -2.4, 1.0, 0.09, 0.34, { color: P.rail, bevel: 0.02, ry: 0.5, rz: -0.5 });
      }
      tube(bb, [[-7.9, 3.4, -3.1], [-6.4, 0.4, -1.8]], 0.05, { color: P.rail, sides: 5 });
      tube(bb, [[-7.1, 3.4, -3.2], [-5.7, 0.4, -1.9]], 0.05, { color: P.rail, sides: 5 });
      // ventilation cowls
      for (const s of [1, -1]) {
        tube(bb, [[-4.6, 3.8, s * (supW / 2 - 1.6)], [-4.6, 5.2, s * (supW / 2 - 1.6)], [-4.2, 5.75, s * (supW / 2 - 1.6)]], 0.42, { color: P.super, sides: 9 });
        torusAt(bb, -4.2, 5.78, s * (supW / 2 - 1.6), 0.44, 0.055, { rx: 1.15, color: P.superAccent });
      }
    });
  }

  // ---- deck clutter: bollards, winches, vents, barrels, crates, rails -------
  {
    const deckClutterSeed = rng(seed + 99);
    const bollards = [-L * 0.45, -L * 0.36, -L * 0.16, L * 0.02, L * 0.16, L * 0.3];
    for (const bx of bollards) {
      for (const s of [1, -1]) {
        const hwb = halfBeamDeck(bx);
        const y = deckY + sheer(bx);
        for (const dz of [0, 0.55]) {
          const zz = s * (hwb - 0.85 - dz);
          tube(b, [[bx, y, zz], [bx, y + 0.55, zz]], 0.16, { color: 0x2b2f31, sides: 8 });
          disc(b, bx, y + 0.6, zz, 0.22, { h: 0.1, color: 0x2b2f31, seg: 8 });
        }
        box(b, bx, y + 0.25, s * (hwb - 0.85 - 0.28), 0.34, 0.5, 0.8, { color: 0x2b2f31, bevel: 0.05 });
      }
    }
    // deck winches near hatches
    for (const wx of [-L * 0.34, -L * 0.14, L * 0.09, L * 0.25]) {
      const y = deckY + sheer(wx);
      b.at(wx, y + 0.45, 2.6, 0, 0, 0, 1, 1, 1, (bb) => {
        box(bb, 0, 0, 0, 1.7, 0.75, 0.95, { color: P.upperWorn, bevel: 0.1 });
        disc(bb, 0, 0.45, 0, 0.52, { rz: Math.PI / 2, h: 1.2, color: 0x4b4640, seg: 14 });
        disc(bb, 0.66, 0.45, 0, 0.56, { rz: Math.PI / 2, h: 0.1, color: P.rail, seg: 14 });
        disc(bb, -0.66, 0.45, 0, 0.56, { rz: Math.PI / 2, h: 0.1, color: P.rail, seg: 14 });
      });
    }
    // vents and misc
    for (let i = 0; i < 14; i++) {
      const vx = deckClutterSeed.range(-L * 0.42, L * 0.4);
      const vz = deckClutterSeed.range(-1, 1) * (halfBeamDeck(vx) - 1.6);
      const hwb = halfBeamDeck(vx);
      if (Math.abs(vz) > hwb - 1.2) continue;
      b.at(vx, deckY + sheer(vx) + 0.02, vz, 0, 0, 0, 1, 1, 1, (bb) => {
        tube(bb, [[0, 0, 0], [0, 0.7, 0], [0, 0.95, 0.28]], 0.16, { color: P.pipe, sides: 7 });
        torusAt(bb, 0, 0.96, 0.3, 0.17, 0.035, { rx: 1.1, color: P.pipe, ts: 8 });
      });
    }
    // debris clusters (crates / barrels) that survived
    for (const dx of [-L * 0.2, L * 0.14, L * 0.33]) {
      const y = deckY + sheer(dx);
      const zz = halfBeamDeck(dx) - 2.0;
      crate(b, dx, y + 0.42, zz, 0.95, 0.82, 0.95, { color: 0x7a5f3e, trim: 0x4e3b23, ry: 0.3 });
      barrel(b, dx + 1.3, y, zz - 0.5, { color: 0x5f4a30, band: 0x37343a, ry: 0.4 });
      barrel(b, dx - 1.2, y, zz + 0.3, { rx: Math.PI / 2 - 0.1, ry: 1.2, rz: 0.2, color: 0x5f4a30 });
    }
  }

  // ---- exposed internals where plating is gone --------------------------------
  {
    // frames & stringers visible through holes: vertical ribs just inside the shell
    for (const s of [1, -1]) {
      for (let x = xStern + 3; x < xKeel + 4; x += 3.4) {
        const hwb = halfBeamDeck(x);
        for (let k = 0; k < 4; k++) {
          const v = 0.25 + k * 0.2;
          const p0 = sectionPoint(x, v, s);
          const p1 = sectionPoint(x, v + 0.2, s);
          if (holeTest(x, v, 0, s * 13) < 0.26) continue;
          tube(b, [[p0[0], p0[1], p0[2] * 0.9], [p1[0], p1[1], p1[2] * 0.9]], 0.07, { color: P.rust, sides: 4 });
        }
        void hwb;
      }
    }
    // twisted floor plates inside the bilge
    for (let i = 0; i < 16; i++) {
      const x = lerp(-L * 0.36, L * 0.3, i / 15) + r.range(-1, 1);
      const s = i % 2 ? 1 : -1;
      const z = s * hb * 0.34 * r.range(0.5, 1);
      box(b, x, -D * 0.52 + r.range(-0.3, 0.4), z, 2.2, 0.12, 0.9, { color: P.rust, bevel: 0.03, rz: r.range(-0.5, 0.5), ry: r.range(-0.5, 0.5) });
    }
  }

  return finish(b, opts);
}

// deterministic cheap hash for scatter decisions
function hash(x) {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------------------
// shared tail: apply the wreck deformation (sag, twist, crumple) and return.
// opts.sag    — midship belly in metres (negative = sagging down)
// opts.twist  — total torsional roll in radians bow-to-stern
// opts.bend   — sideways bow/stern sweep in metres
// opts.crumple— plating crumple amplitude in metres
// ---------------------------------------------------------------------------
function finish(b, opts = {}) {
  const sag = opts.sag ?? -0.55;
  const twist = opts.twist ?? 0.05;
  const bend = opts.bend ?? 0.6;
  const crumple = opts.crumple ?? 0.22;
  const L = opts.length ?? 95;
  const seed = opts.seed ?? 11;
  const xc = (opts.xc ?? 0);
  const half = L * 0.5;
  // pre-compute bbox for noise stability
  b.deform((x, y, z) => {
    const t = clamp((x - xc) / half, -1.2, 1.2);
    // sag: weighted toward the middle of the hull, only below deck
    const below = clamp(-y / 8, -0.4, 1);
    let ny = y + sag * (1 - t * t) * below;
    // bend
    let nz = z + bend * t * t * Math.sign(t);
    // torsional roll about the keel line
    const ang = twist * t;
    const dx0 = x - xc;
    void dx0;
    const zc = 0;
    const cosA = Math.cos(ang), sinA = Math.sin(ang);
    const dy = ny + 2.0;
    const zz = nz - zc;
    const ry = dy * cosA - zz * sinA - 2.0;
    const rz = dy * sinA + zz * cosA + zc;
    ny = ry; nz = rz;
    // crumple: small panelled dents
    if (crumple > 0) {
      const n1 = fbm(x * 0.22, y * 0.3 + 5.1, 2, seed + 61);
      const n2 = fbm(z * 0.25 + 9.3, y * 0.3, 2, seed + 67);
      ny += n1 * crumple * (0.35 + Math.abs(t));
      nz += n2 * crumple * (0.35 + Math.abs(t));
    }
    return [x, ny, nz];
  }, true);
  return b;
}

// Export shape so modules can import helpers
export { holeTest, hash };
