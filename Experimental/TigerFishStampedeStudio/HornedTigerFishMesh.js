// HornedTigerFishMesh.js — Flat-Color Sculpted Horned Tigerfish (Orange Tigerfish + Branching Deer Antlers)
// Faces +Z (head/snout/antlers at +Z, forked tail at -Z) so charging swarms race head-on toward the player at z = 0.

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const TIGER_THEMES = {
  tigerOrange: {
    label: 'Tiger Orange',
    dorsal: 0xd9430a,
    upperFlank: 0xff6b14,
    midFlank: 0xff9b24,
    belly: 0xffebd1,
    stripe: 0x1c1412,
    finBase: 0xf45d14,
    finTip: 0x2a1410,
    tailEdge: 0xb8240c,
    mouth: 0x4f0e16,
    eyeIris: 0xffd22b,
    eyePupil: 0x120c0a,
    fang: 0xfffaf0,
    antlerBurr: 0x735032,
    antlerMid: 0xead5b0,
    antlerTip: 0xfff6e0,
  },
  crimsonTiger: {
    label: 'Crimson Koi-Tiger',
    dorsal: 0xa61914,
    upperFlank: 0xe6361c,
    midFlank: 0xff7b29,
    belly: 0xfff0d9,
    stripe: 0x191216,
    finBase: 0xd92e1a,
    finTip: 0x1f0d12,
    tailEdge: 0x8f1210,
    mouth: 0x420a14,
    eyeIris: 0xffe042,
    eyePupil: 0x10080a,
    fang: 0xfffaf0,
    antlerBurr: 0x69452c,
    antlerMid: 0xf2dfc0,
    antlerTip: 0xffffff,
  },
  amberGold: {
    label: 'Sunburst Tiger',
    dorsal: 0xc95506,
    upperFlank: 0xff880e,
    midFlank: 0xffbe2b,
    belly: 0xfff4d6,
    stripe: 0x24170e,
    finBase: 0xff7e12,
    finTip: 0x3b1a0c,
    tailEdge: 0xc43c08,
    mouth: 0x521118,
    eyeIris: 0x7cf5ff,
    eyePupil: 0x0c1014,
    fang: 0xfffcf2,
    antlerBurr: 0x855a30,
    antlerMid: 0xf5e0b8,
    antlerTip: 0xfffbe6,
  },
};

function pushTri(posArr, colArr, a, b, c, color) {
  posArr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  colArr.push(color.r, color.g, color.b, color.r, color.g, color.b, color.r, color.g, color.b);
}

function pushQuad(posArr, colArr, a, b, c, d, color) {
  pushTri(posArr, colArr, a, b, c, color);
  pushTri(posArr, colArr, a, c, d, color);
}

// Loft a tapered organic tube along a list of { pos: Vector3, r: number, col: Color }
function appendTaperedTube(posArr, colArr, points, radialSegs = 6, capTip = true) {
  const rings = [];
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i < points.length; i++) {
    if (i === 0) {
      tangent.subVectors(points[1].pos, points[0].pos).normalize();
    } else if (i === points.length - 1) {
      tangent.subVectors(points[i].pos, points[i - 1].pos).normalize();
    } else {
      tangent.subVectors(points[i + 1].pos, points[i - 1].pos).normalize();
    }
    const ref = Math.abs(tangent.dot(upRef)) > 0.92 ? altRef : upRef;
    side.crossVectors(tangent, ref).normalize();
    normal.crossVectors(side, tangent).normalize();

    const ring = [];
    const r = points[i].r;
    for (let j = 0; j < radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang) * r;
      const sa = Math.sin(ang) * r;
      ring.push(new THREE.Vector3(
        points[i].pos.x + side.x * ca + normal.x * sa,
        points[i].pos.y + side.y * ca + normal.y * sa,
        points[i].pos.z + side.z * ca + normal.z * sa
      ));
    }
    rings.push(ring);
  }

  const cMid = new THREE.Color();
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    cMid.copy(points[i].col).lerp(points[i + 1].col, 0.5);
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      pushQuad(posArr, colArr, r0[j], r0[jn], r1[jn], r1[j], cMid);
    }
  }

  if (capTip && points.length >= 2) {
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    tangent.subVectors(last.pos, prev.pos).normalize();
    const tipPt = last.pos.clone().addScaledVector(tangent, Math.max(0.05, last.r * 2.4));
    const lastRing = rings[rings.length - 1];
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      pushTri(posArr, colArr, lastRing[j], lastRing[jn], tipPt, last.col);
    }
  }
}

function appendCone(posArr, colArr, basePos, dir, length, radius, segs, color) {
  const d = dir.clone().normalize();
  const ref = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(d, ref).normalize();
  const v = new THREE.Vector3().crossVectors(d, u).normalize();
  const tip = basePos.clone().addScaledVector(d, length);
  const ring = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ring.push(new THREE.Vector3(
      basePos.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * radius,
      basePos.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * radius,
      basePos.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * radius
    ));
  }
  for (let i = 0; i < segs; i++) {
    const inext = (i + 1) % segs;
    pushTri(posArr, colArr, ring[i], ring[inext], tip, color);
  }
}

// Double-sided flat fin prism with thickness so flat shading catches crisp sunlight on both sides
function appendSculptedFin(posArr, colArr, spinePts, thickness, colorBase, colorTip) {
  // spinePts: array of [basePt, tipPt] pairs along the fin chord
  const leftBase = [];
  const rightBase = [];
  const tipMid = [];
  for (let i = 0; i < spinePts.length; i++) {
    const [b, t, thickMul = 1.0] = spinePts[i];
    const halfT = thickness * thickMul * 0.5;
    leftBase.push(new THREE.Vector3(b.x - halfT, b.y, b.z));
    rightBase.push(new THREE.Vector3(b.x + halfT, b.y, b.z));
    tipMid.push(t.clone());
  }
  const cGrad = new THREE.Color();
  for (let i = 0; i < spinePts.length - 1; i++) {
    const frac = (i + 0.5) / Math.max(1, spinePts.length - 1);
    cGrad.copy(colorBase).lerp(colorTip, Math.min(1, frac * 0.65 + 0.15));
    // Left side
    pushQuad(posArr, colArr, leftBase[i], leftBase[i + 1], tipMid[i + 1], tipMid[i], cGrad);
    // Right side (reverse winding)
    pushQuad(posArr, colArr, rightBase[i + 1], rightBase[i], tipMid[i], tipMid[i + 1], cGrad);
  }
}

// Horizontal/angled wing-like fin (pectorals / pelvics) with upper and lower faces
function appendWingFin(posArr, colArr, rootA, rootB, tipB, tipA, halfThick, colorBase, colorTip) {
  const nUp = new THREE.Vector3(0, halfThick, 0);
  const rAu = rootA.clone().add(nUp), rAd = rootA.clone().sub(nUp);
  const rBu = rootB.clone().add(nUp), rBd = rootB.clone().sub(nUp);
  const midA = rootA.clone().lerp(tipA, 0.55);
  const midB = rootB.clone().lerp(tipB, 0.55);
  const mAu = midA.clone().addScaledVector(nUp, 0.45), mAd = midA.clone().addScaledVector(nUp, -0.45);
  const mBu = midB.clone().addScaledVector(nUp, 0.45), mBd = midB.clone().addScaledVector(nUp, -0.45);

  // Upper surface (base -> mid -> tip)
  pushQuad(posArr, colArr, rAu, rBu, mBu, mAu, colorBase);
  pushQuad(posArr, colArr, mAu, mBu, tipB, tipA, colorTip);
  // Lower surface
  pushQuad(posArr, colArr, rBd, rAd, mAd, mBd, colorBase);
  pushQuad(posArr, colArr, mBd, mAd, tipA, tipB, colorTip);
  // Leading edge bevel
  pushTri(posArr, colArr, rAu, mAu, rAd, colorBase);
  pushTri(posArr, colArr, mAu, mAd, rAd, colorBase);
  pushTri(posArr, colArr, mAu, tipA, mAd, colorTip);
}

// Append twin branching deer-like antlers mounted on forehead crest (+Z forward)
function appendDeerAntlers(posArr, colArr, colors, antlerScale = 1.0) {
  const cBurr = new THREE.Color(colors.antlerBurr);
  const cMid = new THREE.Color(colors.antlerMid);
  const cTip = new THREE.Color(colors.antlerTip);
  const s = antlerScale;

  for (const side of [-1, 1]) {
    // 1. Pedicle burr + sweeping main beam (outward, upward, and boldly forward like a charging stag!)
    const beam = [
      { pos: new THREE.Vector3(side * 0.21, 0.44, 0.72), r: 0.088 * s, col: cBurr },
      { pos: new THREE.Vector3(side * 0.30, 0.62, 0.80), r: 0.072 * s, col: cBurr.clone().lerp(cMid, 0.35) },
      { pos: new THREE.Vector3(side * 0.52 * s, 0.82 * s, 0.94 * s), r: 0.062 * s, col: cMid },
      { pos: new THREE.Vector3(side * 0.82 * s, 1.02 * s, 1.18 * s), r: 0.052 * s, col: cMid },
      { pos: new THREE.Vector3(side * 1.04 * s, 1.16 * s, 1.48 * s), r: 0.042 * s, col: cMid.clone().lerp(cTip, 0.55) },
      { pos: new THREE.Vector3(side * 1.12 * s, 1.24 * s, 1.78 * s), r: 0.024 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, beam, 6, true);

    // 2. Brow Tine — aggressive forward spear curving straight over the fish's snout!
    const brow = [
      { pos: beam[1].pos.clone(), r: 0.048 * s, col: cMid },
      { pos: new THREE.Vector3(side * 0.34 * s, 0.69 * s, 1.16 * s), r: 0.036 * s, col: cMid.clone().lerp(cTip, 0.4) },
      { pos: new THREE.Vector3(side * 0.36 * s, 0.78 * s, 1.54 * s), r: 0.018 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, brow, 5, true);

    // 3. Bez (Mid) Tine — rising boldly upward & forward from mid-beam
    const bez = [
      { pos: beam[2].pos.clone(), r: 0.046 * s, col: cMid },
      { pos: new THREE.Vector3(side * 0.62 * s, 1.14 * s, 1.16 * s), r: 0.032 * s, col: cMid.clone().lerp(cTip, 0.55) },
      { pos: new THREE.Vector3(side * 0.68 * s, 1.44 * s, 1.38 * s), r: 0.017 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, bez, 5, true);

    // 4. Trez (Upper) Tine — tall antler tine rising out of the outer curve
    const trez = [
      { pos: beam[3].pos.clone(), r: 0.040 * s, col: cMid },
      { pos: new THREE.Vector3(side * 0.94 * s, 1.36 * s, 1.32 * s), r: 0.028 * s, col: cMid.clone().lerp(cTip, 0.6) },
      { pos: new THREE.Vector3(side * 1.00 * s, 1.66 * s, 1.46 * s), r: 0.016 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, trez, 5, true);

    // 5. Royal Crown Fork — inner upward prong splitting off near the main beam tip
    const crown = [
      { pos: beam[4].pos.clone(), r: 0.033 * s, col: cMid.clone().lerp(cTip, 0.5) },
      { pos: new THREE.Vector3(side * 0.92 * s, 1.45 * s, 1.66 * s), r: 0.016 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, crown, 5, true);

    // 6. Outer Back Spur — gives the classic multi-point deer rack silhouette from side & overhead!
    const outerSpur = [
      { pos: beam[3].pos.clone(), r: 0.034 * s, col: cMid },
      { pos: new THREE.Vector3(side * 1.24 * s, 1.12 * s, 1.04 * s), r: 0.022 * s, col: cMid.clone().lerp(cTip, 0.65) },
      { pos: new THREE.Vector3(side * 1.42 * s, 1.28 * s, 0.96 * s), r: 0.014 * s, col: cTip },
    ];
    appendTaperedTube(posArr, colArr, outerSpur, 5, true);
  }
}

export function buildHornedTigerFishGeometry(themeKey = 'tigerOrange', antlerScale = 1.0) {
  const palette = TIGER_THEMES[themeKey] || TIGER_THEMES.tigerOrange;
  const cDorsal = new THREE.Color(palette.dorsal);
  const cUpper = new THREE.Color(palette.upperFlank);
  const cMid = new THREE.Color(palette.midFlank);
  const cBelly = new THREE.Color(palette.belly);
  const cStripe = new THREE.Color(palette.stripe);
  const cFinBase = new THREE.Color(palette.finBase);
  const cFinTip = new THREE.Color(palette.finTip);
  const cTailEdge = new THREE.Color(palette.tailEdge);
  const cMouth = new THREE.Color(palette.mouth);
  const cIris = new THREE.Color(palette.eyeIris);
  const cPupil = new THREE.Color(palette.eyePupil);
  const cFang = new THREE.Color(palette.fang);

  const posArr = [];
  const colArr = [];

  // ── 1. Sculpted Fusiform Predatory Tigerfish Body (z = -1.68 tail peduncle to +1.68 snout) ──
  // Stations: [z, halfWidth, halfHeightTop, halfHeightBot, yCenter]
  const stations = [
    [-1.68, 0.055, 0.13, 0.13, 0.00],  // Caudal peduncle end
    [-1.38, 0.095, 0.17, 0.16, 0.00],  // Narrow muscular peduncle
    [-1.02, 0.175, 0.28, 0.25, 0.01],  // Rear taper
    [-0.62, 0.270, 0.42, 0.36, 0.02],  // Mid-rear torso
    [-0.20, 0.355, 0.54, 0.45, 0.03],  // Deep tigerfish torso
    [ 0.24, 0.405, 0.60, 0.49, 0.04],  // Muscular shoulder peak
    [ 0.64, 0.395, 0.56, 0.45, 0.04],  // Gill cover / skull base
    [ 0.96, 0.335, 0.48, 0.37, 0.05],  // Armored brow & eyes
    [ 1.28, 0.245, 0.32, 0.24, 0.04],  // Predatory snout taper
    [ 1.56, 0.145, 0.17, 0.12, 0.03],  // Snout tip
    [ 1.72, 0.045, 0.06, 0.05, 0.02],  // Nose point
  ];

  const radSegs = 12;
  const rings = [];

  for (let s = 0; s < stations.length; s++) {
    const [z, rx, ryTop, ryBot, yc] = stations[s];
    const ring = [];
    for (let j = 0; j < radSegs; j++) {
      // Angle 0 at top (+Y), going clockwise around +X, -Y, -X
      const theta = (j / radSegs) * Math.PI * 2;
      const sx = Math.sin(theta);
      const cy = Math.cos(theta);
      const ry = cy >= 0 ? ryTop : ryBot;
      // Slightly sharpen dorsal spine & keel for crisp stylized aquatic silhouette
      const pinch = Math.abs(cy) > 0.85 ? 0.88 : 1.0;
      const x = sx * rx * pinch;
      const y = yc + cy * ry;
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }

  // Color facets with crisp tiger stripes + gradient from orange dorsal to cream belly
  const stripeCentersZ = [-1.18, -0.78, -0.38, 0.02, 0.40, 0.76];
  const facetCol = new THREE.Color();

  for (let s = 0; s < rings.length - 1; s++) {
    const zMid = 0.5 * (stations[s][0] + stations[s + 1][0]);
    for (let j = 0; j < radSegs; j++) {
      const jn = (j + 1) % radSegs;
      const a = rings[s][j];
      const b = rings[s][jn];
      const c = rings[s + 1][jn];
      const d = rings[s + 1][j];

      const thetaMid = ((j + 0.5) / radSegs) * Math.PI * 2;
      const ny = Math.cos(thetaMid); // +1 top, 0 mid-flank, -1 belly

      // Base body gradient
      if (ny > 0.65) {
        facetCol.copy(cDorsal);
      } else if (ny > 0.12) {
        facetCol.copy(cUpper);
      } else if (ny > -0.45) {
        facetCol.copy(cMid);
      } else {
        facetCol.copy(cBelly);
      }

      // Bold tiger stripes wrapping from dorsal ridge down across the flanks (chevron sweep backward)
      if (ny > -0.42 && zMid > -1.45 && zMid < 1.02) {
        const chevronZ = zMid + (1.0 - Math.max(0, ny)) * 0.14;
        for (let k = 0; k < stripeCentersZ.length; k++) {
          const dist = Math.abs(chevronZ - stripeCentersZ[k]);
          const halfW = (ny > 0.25) ? 0.105 : 0.082;
          if (dist < halfW) {
            facetCol.copy(cStripe);
            break;
          }
        }
      }

      // Dark mouth cleft on lower snout front
      if (zMid > 1.08 && ny < -0.22) {
        facetCol.copy(cMouth);
      }

      // Winding outward (+Z forward): (a, d, c, b) since theta goes +Y -> +X -> -Y -> -X
      pushQuad(posArr, colArr, a, d, c, b, facetCol);
    }
  }

  // Cap snout & tail peduncle
  const noseCenter = new THREE.Vector3(0, 0.02, 1.78);
  const tailCenter = new THREE.Vector3(0, 0.00, -1.72);
  const firstRing = rings[0];
  const lastRing = rings[rings.length - 1];
  for (let j = 0; j < radSegs; j++) {
    const jn = (j + 1) % radSegs;
    pushTri(posArr, colArr, lastRing[j], noseCenter, lastRing[jn], cUpper);
    pushTri(posArr, colArr, firstRing[j], firstRing[jn], tailCenter, cDorsal);
  }

  // ── 2. Predatory Lower Jaw + Exposed Interlocking Tigerfish Fangs ──
  const jawPts = [
    { pos: new THREE.Vector3(0, -0.26, 0.92), r: 0.22, col: cMid },
    { pos: new THREE.Vector3(0, -0.22, 1.24), r: 0.16, col: cUpper },
    { pos: new THREE.Vector3(0, -0.14, 1.54), r: 0.095, col: cDorsal },
  ];
  appendTaperedTube(posArr, colArr, jawPts, 6, true);

  // 10 exposed bright ivory tigerfish fangs interlocking along snout & lower jaw
  const fangSpecs = [
    // Upper fangs pointing down & slightly forward
    { p: [ 0.12, -0.04, 1.46], d: [ 0.04, -1.0,  0.22], len: 0.16, r: 0.028 },
    { p: [-0.12, -0.04, 1.46], d: [-0.04, -1.0,  0.22], len: 0.16, r: 0.028 },
    { p: [ 0.17, -0.06, 1.28], d: [ 0.08, -1.0,  0.12], len: 0.15, r: 0.026 },
    { p: [-0.17, -0.06, 1.28], d: [-0.08, -1.0,  0.12], len: 0.15, r: 0.026 },
    { p: [ 0.20, -0.08, 1.09], d: [ 0.10, -1.0,  0.06], len: 0.13, r: 0.024 },
    { p: [-0.20, -0.08, 1.09], d: [-0.10, -1.0,  0.06], len: 0.13, r: 0.024 },
    // Lower tusks jutting sharply up outside the upper lip!
    { p: [ 0.10, -0.18, 1.50], d: [ 0.06,  1.0,  0.28], len: 0.17, r: 0.029 },
    { p: [-0.10, -0.18, 1.50], d: [-0.06,  1.0,  0.28], len: 0.17, r: 0.029 },
    { p: [ 0.16, -0.19, 1.34], d: [ 0.10,  1.0,  0.15], len: 0.15, r: 0.025 },
    { p: [-0.16, -0.19, 1.34], d: [-0.10,  1.0,  0.15], len: 0.15, r: 0.025 },
  ];
  for (const f of fangSpecs) {
    appendCone(
      posArr, colArr,
      new THREE.Vector3(...f.p),
      new THREE.Vector3(...f.d),
      f.len, f.r, 5, cFang
    );
  }

  // ── 3. Fierce Molten-Gold Eyes + Scowling Brow Plates ──
  for (const side of [-1, 1]) {
    // Eye globe
    const eyeCenter = new THREE.Vector3(side * 0.275, 0.19, 1.06);
    const eyeGeo = new THREE.IcosahedronGeometry(0.105, 0);
    const ePos = eyeGeo.attributes.position;
    for (let i = 0; i < ePos.count; i += 3) {
      const va = new THREE.Vector3().fromBufferAttribute(ePos, i).add(eyeCenter);
      const vb = new THREE.Vector3().fromBufferAttribute(ePos, i + 1).add(eyeCenter);
      const vc = new THREE.Vector3().fromBufferAttribute(ePos, i + 2).add(eyeCenter);
      // Front-outer facets become dark fierce pupil
      const mx = (va.x + vb.x + vc.x) / 3 - eyeCenter.x;
      const mz = (va.z + vb.z + vc.z) / 3 - eyeCenter.z;
      const isPupil = (mx * side > 0.045) && (mz > 0.025);
      pushTri(posArr, colArr, va, vb, vc, isPupil ? cPupil : cIris);
    }
    eyeGeo.dispose();

    // Angry angled brow ridge above eye
    const browPlate = [
      { pos: new THREE.Vector3(side * 0.21, 0.35, 0.88), r: 0.070, col: cStripe },
      { pos: new THREE.Vector3(side * 0.29, 0.31, 1.06), r: 0.058, col: cDorsal },
      { pos: new THREE.Vector3(side * 0.24, 0.24, 1.24), r: 0.036, col: cStripe },
    ];
    appendTaperedTube(posArr, colArr, browPlate, 5, true);
  }

  // ── 4. Swept Spiny Dorsal Fin, Pectorals, Pelvics, Anal & Deeply Forked Tail ──
  // Tall swept-back dorsal fin
  appendSculptedFin(posArr, colArr, [
    [new THREE.Vector3(0, 0.56,  0.42), new THREE.Vector3(0, 1.18,  0.14), 1.0],
    [new THREE.Vector3(0, 0.54,  0.10), new THREE.Vector3(0, 1.12, -0.22), 0.9],
    [new THREE.Vector3(0, 0.44, -0.28), new THREE.Vector3(0, 0.88, -0.58), 0.75],
    [new THREE.Vector3(0, 0.28, -0.68), new THREE.Vector3(0, 0.52, -0.92), 0.55],
  ], 0.085, cFinBase, cFinTip);

  // Small adipose fin near tail (classic characin/tigerfish trait!)
  appendSculptedFin(posArr, colArr, [
    [new THREE.Vector3(0, 0.20, -1.04), new THREE.Vector3(0, 0.40, -1.24), 0.7],
    [new THREE.Vector3(0, 0.15, -1.30), new THREE.Vector3(0, 0.26, -1.44), 0.45],
  ], 0.05, cFinBase, cFinTip);

  // Anal fin below rear
  appendSculptedFin(posArr, colArr, [
    [new THREE.Vector3(0, -0.28, -0.66), new THREE.Vector3(0, -0.66, -0.94), 0.7],
    [new THREE.Vector3(0, -0.18, -1.16), new THREE.Vector3(0, -0.44, -1.34), 0.45],
  ], 0.055, cFinBase, cFinTip);

  // Flared swept pectoral fins (left & right)
  for (const side of [-1, 1]) {
    appendWingFin(
      posArr, colArr,
      new THREE.Vector3(side * 0.36, -0.15,  0.54),
      new THREE.Vector3(side * 0.34, -0.20,  0.16),
      new THREE.Vector3(side * 0.92, -0.42, -0.36),
      new THREE.Vector3(side * 1.06, -0.32,  0.10),
      0.04, cFinBase, cFinTip
    );
    // Pelvic fins
    appendWingFin(
      posArr, colArr,
      new THREE.Vector3(side * 0.18, -0.40, -0.06),
      new THREE.Vector3(side * 0.14, -0.36, -0.34),
      new THREE.Vector3(side * 0.46, -0.58, -0.66),
      new THREE.Vector3(side * 0.52, -0.54, -0.38),
      0.03, cMid, cFinTip
    );
  }

  // Deeply forked high-speed tigerfish caudal tail fin!
  // Upper lobe
  appendSculptedFin(posArr, colArr, [
    [new THREE.Vector3(0,  0.12, -1.62), new THREE.Vector3(0,  0.86, -2.58), 0.85],
    [new THREE.Vector3(0,  0.04, -1.66), new THREE.Vector3(0,  0.48, -2.30), 0.65],
    [new THREE.Vector3(0,  0.00, -1.68), new THREE.Vector3(0,  0.06, -2.02), 0.45],
  ], 0.065, cFinBase, cTailEdge);
  // Lower lobe
  appendSculptedFin(posArr, colArr, [
    [new THREE.Vector3(0,  0.00, -1.68), new THREE.Vector3(0, -0.06, -2.02), 0.45],
    [new THREE.Vector3(0, -0.04, -1.66), new THREE.Vector3(0, -0.46, -2.28), 0.65],
    [new THREE.Vector3(0, -0.12, -1.62), new THREE.Vector3(0, -0.82, -2.54), 0.85],
  ], 0.065, cFinBase, cTailEdge);

  // ── 5. Signature Branching Deer Antlers! ──
  appendDeerAntlers(posArr, colArr, palette, antlerScale);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Creates a crisp flat-shaded PBR material with GPU per-instance S-curve swimming undulation
 * + head-lowered antler charge pitch + graze emissive flash.
 * Per-instance attribute `aFishParam`: vec4(swimPhase, swimFreq, chargePitchRad, flashIntensity)
 */
export function createTigerFishSwarmMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
    roughness: 0.46,
    metalness: 0.12,
  });

  const uniforms = {
    uTime: { value: 0 },
  };
  mat.userData.uniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aFishParam;
        varying float vFishFlash;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFishFlash = aFishParam.w;
        float fPhase = aFishParam.x;
        float fFreq  = aFishParam.y;
        float fPitch = aFishParam.z;

        // 1. S-curve lateral swimming undulation: strong whip at tail (-Z), rock-solid head/antlers (+Z)
        float tailMask = clamp((0.85 - transformed.z) / 2.9, 0.0, 1.0);
        tailMask = tailMask * tailMask;
        float headYaw = sin(uTime * fFreq + fPhase) * 0.055;
        float bodyWave = sin(uTime * fFreq + fPhase + transformed.z * 2.15) * (0.34 * tailMask);
        transformed.x += bodyWave + headYaw * max(0.0, transformed.z - 0.5);

        // 2. Charging antler-dip pitch around shoulders (z ≈ 0.35) when ramming close!
        float cp = cos(fPitch);
        float sp = sin(fPitch);
        float dz = transformed.z - 0.35;
        float dy = transformed.y;
        transformed.y = dy * cp - dz * sp;
        transformed.z = 0.35 + dy * sp + dz * cp;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vFishFlash;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.52, 0.10) * (vFishFlash * 0.85);`
      );
  };

  mat.customProgramCacheKey = () => 'horned-tigerfish-swim-v1';
  return mat;
}
