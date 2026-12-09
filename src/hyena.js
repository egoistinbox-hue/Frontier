// A spotted hyena (Crocuta crocuta), sculpted procedurally from signed
// distance fields and assembled into an animatable model.
//
// The body is one continuous surface (no glued-together spheres).  Limbs and
// the tail are separate sculpted pieces whose joints are buried inside the
// body, so they can swing without tearing anything.  The neck/head are skinned
// to a three-bone chain for subtle head motion.

import * as THREE from 'three';
import { surfaceNets } from './sdf.js';
import {
  buildBodyField, BODY_BOUNDS,
  buildJawField, JAW_BOUNDS,
  buildLimbField, FORE_BOUNDS, HIND_BOUNDS,
  buildTailField, TAIL_BOUNDS,
  FORE_LIMB, HIND_LIMB, TAIL_BASE,
} from './anatomy.js';
import { makeEyeTexture } from './textures.js';

const V3 = THREE.Vector3;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Coat colour: painted per vertex in object space, so it survives export and
// wraps the surface with no UV seams.  Spots come from a jittered 3D lattice,
// which gives the irregular, individually-unique rosettes of a real hyena.
// ---------------------------------------------------------------------------
function mixRGB(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

const COAT = {
  flank: [0.66, 0.575, 0.40],
  back: [0.55, 0.465, 0.315],
  belly: [0.79, 0.735, 0.615],
  legDark: [0.30, 0.245, 0.175],
  muzzle: [0.20, 0.175, 0.145],
  spot: [0.115, 0.09, 0.065],
  mane: [0.19, 0.15, 0.105],
};

function hash3(i, j, k, seed) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const n = (a, b, c) => hash3(xi + a, yi + b, zi + c, 1337);
  const x00 = lerp(n(0, 0, 0), n(1, 0, 0), u);
  const x10 = lerp(n(0, 1, 0), n(1, 1, 0), u);
  const x01 = lerp(n(0, 0, 1), n(1, 0, 1), u);
  const x11 = lerp(n(0, 1, 1), n(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

// Irregular spot mask from a jittered lattice of seed points.
function spotMask(x, y, z, cell = 0.043, radius = 0.0145) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
  let best = 1e9;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (let k = -1; k <= 1; k++) {
        const ci = gx + i, cj = gy + j, ck = gz + k;
        const jx = (ci + 0.15 + 0.7 * hash3(ci, cj, ck, 11)) * cell;
        const jy = (cj + 0.15 + 0.7 * hash3(ci, cj, ck, 22)) * cell;
        const jz = (ck + 0.15 + 0.7 * hash3(ci, cj, ck, 33)) * cell;
        const d = Math.hypot(x - jx, y - jy, z - jz);
        if (d < best) best = d;
      }
    }
  }
  // irregular spot outlines, varying in size from cell to cell
  const size = radius * (0.55 + 0.95 * valueNoise(x * 9.0, y * 9.0, z * 9.0));
  return 1 - smoothstep(size * 0.45, size, best);
}

function coatColor(p, n, ao, out) {
  const [x, y, z] = [p.x, p.y, p.z];
  // low-frequency mottling between flank and darker back tones
  const mottle = valueNoise(x * 9, y * 9, z * 9) * 0.6 + valueNoise(x * 23, y * 23, z * 23) * 0.4;
  const base = [0, 0, 0];
  mixRGB(base, COAT.flank, COAT.back, clamp01(0.15 + 0.75 * smoothstep(-0.1, 0.75, n.y) + (mottle - 0.5) * 0.5));

  // pale belly and inner legs
  const downness = clamp01(-n.y * 1.5);
  const belly = downness * smoothstep(0.34, 0.52, y) * (1 - smoothstep(0.28, 0.42, y) * 0.6);
  mixRGB(base, base, COAT.belly, clamp01(belly * 0.85));

  // legs get darker toward the paws
  const legFade = 1 - smoothstep(0.06, 0.34, y);
  mixRGB(base, base, COAT.legDark, clamp01(legFade * 0.9));

  // dark nose leather at the tip of the muzzle
  const muzzle = smoothstep(0.745, 0.785, z) * smoothstep(0.775, 0.745, y);
  mixRGB(base, base, COAT.muzzle, clamp01(muzzle * 0.75));

  // mouth line, running back from under the nose
  const lip = (1 - smoothstep(0.002, 0.008, Math.abs(y - 0.6805))) *
    smoothstep(0.655, 0.700, z) * smoothstep(0.775, 0.740, z);
  mixRGB(base, base, COAT.spot, clamp01(lip * 0.85));

  // dark tear-marks / mask around each eye
  for (const ex of [-0.056, 0.056]) {
    const d = Math.hypot(x - ex, y - 0.728, (z - 0.664) * 0.85);
    mixRGB(base, base, COAT.spot, clamp01((1 - smoothstep(0.010, 0.030, d)) * 0.7));
  }

  // dark mane ridge along the neck and withers
  const ridgeBand = (1 - smoothstep(0.028, 0.068, Math.abs(x))) * smoothstep(0.04, 0.14, z) *
    smoothstep(0.70, 0.80, y) * smoothstep(0.60, 0.50, z);
  mixRGB(base, base, COAT.mane, clamp01(ridgeBand * 0.95));

  // spots: strong on flanks and quarters, fading on the belly and lower legs
  const flankBand = 0.45 + 0.55 * smoothstep(0.55, 0.20, z) * (1 - smoothstep(0.62, 0.72, y) * 0.6);
  const spotFade = (1 - downness * 0.8) * (0.45 + 0.55 * smoothstep(0.03, 0.22, y)) * flankBand;
  const s = spotMask(x, y, z) * spotFade * (0.35 + 0.65 * mottle);
  mixRGB(base, base, COAT.spot, clamp01(s * 1.15));

  // fine fur break-up
  const fur = (valueNoise(x * 190, y * 190, z * 190) - 0.5) * 0.11 + (valueNoise(x * 60, y * 60, z * 60) - 0.5) * 0.07;
  base[0] += fur; base[1] += fur; base[2] += fur;

  // baked ambient occlusion (armpits, between the legs, eye sockets)
  const shade = 0.55 + 0.45 * ao;
  out[0] = clamp01(base[0] * shade);
  out[1] = clamp01(base[1] * shade);
  out[2] = clamp01(base[2] * shade);
}

// Cheap SDF ambient occlusion: sample a few points around the vertex and see
// how many are buried inside the body.
function sdfAO(field, p, n, radius = 0.045) {
  const dirs = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    [0.6, 0.6, 0.5], [-0.6, 0.5, -0.5],
  ];
  let hits = 0;
  for (const d of dirs) {
    const t = radius * 0.75;
    const v = field(p.x + d[0] * t, p.y + d[1] * t, p.z + d[2] * t);
    if (v < 0.004) hits += 1 - smoothstep(0, 0.004, Math.abs(v));
  }
  return 1 - (hits / dirs.length) * 0.85;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
function toGeometry(data, computeNormals = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  if (computeNormals) g.computeVertexNormals();
  return g;
}

// Mirror a mesh across the YZ plane, keeping triangle winding consistent.
function mirrorGeometry(src) {
  const g = src.clone();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setX(i, -pos.getX(i));
  pos.needsUpdate = true;
  const idx = g.index;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 2);
    idx.setX(i, b);
    idx.setX(i + 2, a);
  }
  idx.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// A soft, cupped ear built as a parametric shell: an outer convex surface and
// an inner concave cup that meet at the rim.
function makeEarGeometries(a = 0.038, b = 0.050, depth = 0.016, thick = 0.0068, segA = 28, segR = 12) {
  const build = (offset, rimTaper) => {
    const pos = [];
    const idx = [];
    const rowLen = segA + 1;
    for (let r = 0; r <= segR; r++) {
      const u = r / segR;
      const rad = Math.pow(u, 0.85);
      for (let i = 0; i <= segA; i++) {
        const th = (i / segA) * Math.PI * 2;
        const x = a * rad * Math.cos(th);
        const y = b * rad * Math.sin(th);
        const z = offset + (depth - offset) * (1 - Math.pow(u, 1.7)) - rimTaper * u * u;
        pos.push(x, y, z);
      }
    }
    for (let r = 0; r < segR; r++) {
      for (let i = 0; i < segA; i++) {
        const a0 = r * rowLen + i, b0 = a0 + 1, a1 = a0 + rowLen, b1 = a1 + 1;
        idx.push(a0, a1, b0, b0, a1, b1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const outer = build(0, 0);
  const inner = build(-thick, 0.0022);

  // rim: a band of quads joining the two surfaces at the open edge
  {
    const pos = [];
    const idx = [];
    for (let i = 0; i <= segA; i++) {
      const th = (i / segA) * Math.PI * 2;
      const x = a * Math.cos(th), y = b * Math.sin(th);
      pos.push(x, y, 0, x * 0.985, y * 0.985, -thick - 0.0018);
    }
    for (let i = 0; i < segA; i++) {
      const a0 = i * 2, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3;
      idx.push(a0, a1, b0, b0, a1, b1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    outer.userData.rim = g;
  }
  // inner surface faces the other way
  const iIdx = inner.index;
  for (let i = 0; i < iIdx.count; i += 3) {
    const t = iIdx.getX(i);
    iIdx.setX(i, iIdx.getX(i + 2));
    iIdx.setX(i + 2, t);
  }
  inner.computeVertexNormals();
  return { outer, inner };
}

function makeEar(coatMat, innerMat, side) {
  const ear = new THREE.Group();
  const { outer, inner } = makeEarGeometries();
  const shell = new THREE.Mesh(outer, coatMat);
  shell.castShadow = true;
  ear.add(shell);
  if (outer.userData.rim) {
    const rim = new THREE.Mesh(outer.userData.rim, coatMat);
    rim.castShadow = true;
    ear.add(rim);
  }
  const cup = new THREE.Mesh(inner, innerMat);
  cup.position.z = 0.001;
  ear.add(cup);
  // tilt: upright, splayed outward, cup facing forward
  ear.rotation.z = side * -0.24;
  ear.rotation.x = -0.16;
  ear.rotation.y = side * 0.40;
  return ear;
}

function toothCone(r, h, mat) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Main builder
// ---------------------------------------------------------------------------
export function buildHyena() {
  const group = new THREE.Group();
  group.name = 'SpottedHyena';

  // ---- materials --------------------------------------------------------
  let eyeTex = null;
  try {
    eyeTex = makeEyeTexture(THREE);
  } catch (e) {
    eyeTex = null;
  }

  const coatMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    sheen: 0.55,
    sheenColor: new THREE.Color('#e0cfa8'),
    sheenRoughness: 0.72,
  });
  // Fine fur grain in the shader: breaks up flat lighting, adds micro-roughness.
  coatMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFurPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFurPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vFurPos;
float fhash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float g1 = fhash(floor(vFurPos * 420.0));
  float g2 = fhash(floor(vFurPos * 90.0));
  float grain = (g1 - 0.5) * 0.10 + (g2 - 0.5) * 0.07;
  diffuseColor.rgb *= 1.0 + grain;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor *= 0.94 + 0.12 * fhash(floor(vFurPos * 260.0));`);
  };

  const jawMat = coatMat;
  // small parts (ears, toes) have no baked vertex colours, so give them their
  // own flat sandy material rather than letting them render white
  const coatFlat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8f7c58'),
    roughness: 0.92,
    sheen: 0.5,
    sheenColor: new THREE.Color('#d9c7a0'),
    sheenRoughness: 0.7,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: '#191411', roughness: 0.38, clearcoat: 0.85, clearcoatRoughness: 0.3,
  });
  const toothMat = new THREE.MeshPhysicalMaterial({
    color: '#e9dfc8', roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.4,
  });
  const clawMat = new THREE.MeshStandardMaterial({ color: '#221a12', roughness: 0.45 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: '#6b5844', roughness: 0.95 });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex, color: eyeTex ? '#ffffff' : '#7a5525',
    roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04,
  });
  const maneMat = new THREE.MeshStandardMaterial({ color: '#33281c', roughness: 1 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: '#3a1f1c', roughness: 0.75 });

  // ---- body -------------------------------------------------------------
  const field = buildBodyField();
  const bodyData = surfaceNets(field, BODY_BOUNDS, 0.0062, { smooth: 5 });
  const bodyGeo = toGeometry(bodyData);

  const pos = bodyGeo.attributes.position;
  const nrm = bodyGeo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const skinIndex = new Uint16Array(pos.count * 4);
  const skinWeight = new Float32Array(pos.count * 4);
  const p = new V3(), n = new V3(), col = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nrm, i);
    const ao = sdfAO(field, p, n);
    coatColor(p, n, ao, col);
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];

    // skin weights: body → neck → head, blended along the neck
    const wHead = smoothstep(0.515, 0.62, p.z);
    const wNeck = (1 - wHead) * smoothstep(0.40, 0.545, p.z);
    const wRoot = 1 - wHead - wNeck;
    skinIndex[i * 4] = 0; skinWeight[i * 4] = wRoot;
    skinIndex[i * 4 + 1] = 1; skinWeight[i * 4 + 1] = wNeck;
    skinIndex[i * 4 + 2] = 2; skinWeight[i * 4 + 2] = wHead;
  }
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  bodyGeo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  bodyGeo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));

  // three-bone chain: root → neck → head
  const boneRoot = new THREE.Bone();
  boneRoot.name = 'root';
  boneRoot.position.set(0, 0.62, -0.05);
  const boneNeck = new THREE.Bone();
  boneNeck.name = 'neck';
  boneNeck.position.set(0, 0.06, 0.40);
  const boneHead = new THREE.Bone();
  boneHead.name = 'head';
  boneHead.position.set(0, 0.01, 0.16);
  boneRoot.add(boneNeck);
  boneNeck.add(boneHead);

  const body = new THREE.SkinnedMesh(bodyGeo, coatMat);
  body.name = 'body';
  body.castShadow = true;
  body.receiveShadow = true;
  body.add(boneRoot);
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton([boneRoot, boneNeck, boneHead]));
  group.add(body);

  // ---- jaw --------------------------------------------------------------
  const jawGeo = toGeometry(surfaceNets(buildJawField(), JAW_BOUNDS, 0.0048, { smooth: 4 }));
  {
    const jp = jawGeo.attributes.position;
    const jn = jawGeo.attributes.normal;
    const jc = new Float32Array(jp.count * 3);
    for (let i = 0; i < jp.count; i++) {
      p.fromBufferAttribute(jp, i);
      n.fromBufferAttribute(jn, i);
      coatColor(p, n, 0.85, col);
      // mandible is dark
      mixRGB(col, col, COAT.muzzle, 0.32);
      jc[i * 3] = col[0]; jc[i * 3 + 1] = col[1]; jc[i * 3 + 2] = col[2];
    }
    jawGeo.setAttribute('color', new THREE.BufferAttribute(jc, 3));
  }
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.700, 0.628);
  group.add(jawPivot);
  const jaw = new THREE.Mesh(jawGeo, jawMat);
  jaw.position.set(0, -0.700, -0.628);
  jaw.castShadow = true;
  jaw.receiveShadow = true;
  jawPivot.add(jaw);

  // mouth interior, revealed when the jaw drops
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mouthMat);
  mouth.scale.set(0.040, 0.020, 0.062);
  mouth.position.set(0, -0.008, 0.098);
  jawPivot.add(mouth);

  // ---- teeth ------------------------------------------------------------
  const teeth = new THREE.Group();
  // upper canines
  for (const s of [-1, 1]) {
    const c = toothCone(0.0072, 0.034, toothMat);
    c.position.set(s * 0.026, 0.678, 0.735);
    c.rotation.x = Math.PI;
    c.rotation.z = s * 0.05;
    teeth.add(c);
    // carnassials / premolars
    for (let i = 0; i < 3; i++) {
      const pr = toothCone(0.0068, 0.019, toothMat);
      pr.position.set(s * 0.030, 0.686, 0.716 - i * 0.020);
      pr.rotation.x = Math.PI;
      teeth.add(pr);
    }
    // incisors
    for (let i = -1; i <= 1; i++) {
      const inc = toothCone(0.0042, 0.012, toothMat);
      inc.position.set(i * 0.010, 0.688, 0.760);
      inc.rotation.x = Math.PI;
      teeth.add(inc);
    }
  }
  group.add(teeth);

  // lower teeth ride with the jaw
  for (const s of [-1, 1]) {
    const c = toothCone(0.0064, 0.026, toothMat);
    c.position.set(s * 0.023, 0.010, 0.116);
    jawPivot.add(c);
    for (let i = 0; i < 2; i++) {
      const pr = toothCone(0.0060, 0.014, toothMat);
      pr.position.set(s * 0.026, 0.006, 0.092 - i * 0.018);
      jawPivot.add(pr);
    }
  }

  // ---- nose -------------------------------------------------------------
  const nose = new THREE.Group();
  const nosePad = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), noseMat);
  nosePad.scale.set(0.030, 0.024, 0.014);
  nosePad.rotation.x = 0.25;
  nose.add(nosePad);
  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#070505', roughness: 1 }));
    nostril.scale.set(0.0060, 0.0085, 0.0090);
    nostril.position.set(s * 0.0105, 0.0005, 0.0105);
    nose.add(nostril);
  }
  // philtrum groove
  const philtrum = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.014, 0.008), new THREE.MeshStandardMaterial({ color: '#0c0908', roughness: 1 }));
  philtrum.position.set(0, -0.010, 0.006);
  nose.add(philtrum);
  nose.position.set(0, 0.7065, 0.7855);
  group.add(nose);

  // ---- eyes -------------------------------------------------------------
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 26, 20), eyeMat);
    eye.position.set(s * 0.0535, 0.7255, 0.6645);
    eye.rotation.y = s * 0.42;
    group.add(eye);
  }

  // ---- ears -------------------------------------------------------------
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = makeEar(coatFlat, innerEarMat, s);
    ear.position.set(s * 0.052, 0.797, 0.560);
    group.add(ear);
    ears.push(ear);
  }

  // ---- mane ------------------------------------------------------------
  // Short, dense, swept-back strands along the neck crest and shoulders.
  const rand = mulberry32(20241209);
  const strandGeo = new THREE.ConeGeometry(1, 1, 4, 1, false);
  strandGeo.translate(0, 0.5, 0);
  const strandCount = 2400;
  const mane = new THREE.InstancedMesh(strandGeo, maneMat, strandCount);
  mane.castShadow = true;
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sc = new V3();
    const pv = new V3();
    for (let i = 0; i < strandCount; i++) {
      const t = rand();
      // crest from behind the ears to the withers, wrapping a little down the sides
      const z = lerp(0.12, 0.515, t);
      const topY = 0.838 - 0.070 * smoothstep(0.14, 0.52, z) + 0.004;
      const sideW = 0.034 + 0.046 * smoothstep(0.52, 0.16, z);
      const across = (rand() - 0.5);
      pv.set(across * sideW * 2, topY - Math.abs(across) * sideW * 0.9 - rand() * 0.012, z + (rand() - 0.5) * 0.05);
      // strands lie back along the neck and flick outward
      e.set(-1.15 - rand() * 0.75, (rand() - 0.5) * 0.9, (rand() - 0.5) * 1.1);
      q.setFromEuler(e);
      const h = 0.020 + Math.pow(rand(), 0.55) * 0.052;
      const w = 0.005 + rand() * 0.008;
      sc.set(w, h, w * 0.8);
      m.compose(pv, q, sc);
      mane.setMatrixAt(i, m);
    }
  }
  group.add(mane);

  // ---- limbs ------------------------------------------------------------
  const foreGeo = toGeometry(surfaceNets(buildLimbField('fore', -1), FORE_BOUNDS, 0.0055, { smooth: 5 }));
  const hindGeo = toGeometry(surfaceNets(buildLimbField('hind', -1), HIND_BOUNDS, 0.0055, { smooth: 5 }));

  function paintLimb(geo) {
    const lp = geo.attributes.position, ln = geo.attributes.normal;
    const lc = new Float32Array(lp.count * 3);
    for (let i = 0; i < lp.count; i++) {
      p.fromBufferAttribute(lp, i);
      n.fromBufferAttribute(ln, i);
      coatColor(p, n, 0.92, col);
      // darken toward the paw, as on a real hyena
      const dark = 1 - smoothstep(0.03, 0.30, p.y);
      mixRGB(col, col, COAT.legDark, clamp01(dark * 0.55));
      lc[i * 3] = col[0]; lc[i * 3 + 1] = col[1]; lc[i * 3 + 2] = col[2];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    return geo;
  }
  paintLimb(foreGeo);
  paintLimb(hindGeo);

  const foreGeoR = mirrorGeometry(foreGeo);
  const hindGeoR = mirrorGeometry(hindGeo);

  function makeLeg(geo, pivot, name) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(...pivot);
    const mesh = new THREE.Mesh(geo, coatMat);
    mesh.position.set(-pivot[0], -pivot[1], -pivot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    g.userData.mesh = mesh;
    group.add(g);
    return g;
  }

  const legFL = makeLeg(foreGeo, FORE_LIMB.shoulder, 'foreLeft');
  const legFR = makeLeg(foreGeoR, [-FORE_LIMB.shoulder[0], FORE_LIMB.shoulder[1], FORE_LIMB.shoulder[2]], 'foreRight');
  const legHL = makeLeg(hindGeo, HIND_LIMB.hip, 'hindLeft');
  const legHR = makeLeg(hindGeoR, [-HIND_LIMB.hip[0], HIND_LIMB.hip[1], HIND_LIMB.hip[2]], 'hindRight');

  // ---- toes and claws ---------------------------------------------------
  function addToes(legGroup, paw, pawX) {
    const toeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8a7454'), roughness: 0.88, sheen: 0.45,
      sheenColor: new THREE.Color('#d3c1a0'),
    });
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.0205;
      const toe = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), toeMat);
      toe.scale.set(0.0115, 0.0135, 0.0215);
      toe.position.set(pawX + dx, 0.0135, paw[2] + 0.030);
      toe.castShadow = true;
      legGroup.userData.mesh.add(toe);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.015, 8), clawMat);
      claw.position.set(pawX + dx, 0.0105, paw[2] + 0.050);
      claw.rotation.x = Math.PI * 0.58;
      claw.castShadow = true;
      legGroup.userData.mesh.add(claw);
    }
  }
  addToes(legFL, FORE_LIMB.paw, FORE_LIMB.paw[0]);
  addToes(legFR, FORE_LIMB.paw, -FORE_LIMB.paw[0]);
  addToes(legHL, HIND_LIMB.paw, HIND_LIMB.paw[0]);
  addToes(legHR, HIND_LIMB.paw, -HIND_LIMB.paw[0]);

  // ---- tail ------------------------------------------------------------
  const tailGeo = toGeometry(surfaceNets(buildTailField(), TAIL_BOUNDS, 0.0042, { smooth: 4 }));
  {
    const tp = tailGeo.attributes.position, tn = tailGeo.attributes.normal;
    const tc = new Float32Array(tp.count * 3);
    for (let i = 0; i < tp.count; i++) {
      p.fromBufferAttribute(tp, i);
      n.fromBufferAttribute(tn, i);
      coatColor(p, n, 0.9, col);
      mixRGB(col, col, COAT.mane, clamp01(smoothstep(0.60, 0.55, p.y) * 0.8));
      tc[i * 3] = col[0]; tc[i * 3 + 1] = col[1]; tc[i * 3 + 2] = col[2];
    }
    tailGeo.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  }
  const tailPivot = new THREE.Group();
  tailPivot.position.set(...TAIL_BASE);
  const tail = new THREE.Mesh(tailGeo, coatMat);
  tail.position.set(-TAIL_BASE[0], -TAIL_BASE[1], -TAIL_BASE[2]);
  tail.castShadow = true;
  tailPivot.add(tail);
  // bushy dark tuft
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), maneMat);
  tuft.scale.set(0.030, 0.048, 0.030);
  tuft.position.set(0, -0.150, -0.100);
  tuft.castShadow = true;
  tailPivot.add(tuft);
  group.add(tailPivot);

  // ---------------------------------------------------------------------
  // Animation
  // ---------------------------------------------------------------------
  let mode = 'idle';
  let jawTarget = 0;
  let jawOpen = 0;
  let clock = 0;
  let nextTwitch = 2.0;
  const earTwitch = [0, 0];

  function update(dt) {
    clock += dt;
    const t = clock;

    if (mode === 'walk') {
      const f = t * 6.4;
      const swing = 0.34;
      legFL.rotation.x = Math.sin(f) * swing;
      legHR.rotation.x = Math.sin(f + 0.35) * swing * 0.95;
      legFR.rotation.x = Math.sin(f + Math.PI) * swing;
      legHL.rotation.x = Math.sin(f + Math.PI + 0.35) * swing * 0.95;
      group.position.y = Math.abs(Math.sin(f * 2)) * 0.012;
      boneNeck.rotation.x = Math.sin(f * 2) * 0.035;
      boneHead.rotation.x = -Math.sin(f * 2) * 0.03;
      boneHead.rotation.y = Math.sin(f * 0.5) * 0.05;
      tailPivot.rotation.x = 0.05 + Math.sin(f) * 0.12;
      tailPivot.rotation.y = Math.sin(f * 0.5) * 0.10;
    } else {
      const br = Math.sin(t * 1.5);
      group.position.y = br * 0.0015;
      boneNeck.rotation.x = Math.sin(t * 0.55) * 0.04;
      boneHead.rotation.x = Math.sin(t * 0.8) * 0.05 - 0.02 + br * 0.008;
      boneHead.rotation.y = Math.sin(t * 0.38) * 0.20;
      boneHead.rotation.z = Math.sin(t * 0.5) * 0.03;
      tailPivot.rotation.x = Math.sin(t * 0.9) * 0.05;
      tailPivot.rotation.y = Math.sin(t * 0.7) * 0.08;
      // settle the legs back to standing
      for (const leg of [legFL, legFR, legHL, legHR]) leg.rotation.x *= 0.9;
    }

    // jaw
    jawOpen = lerp(jawOpen, jawTarget, Math.min(1, dt * 7));
    jawPivot.rotation.x = jawOpen * 0.42;

    // ear flick
    nextTwitch -= dt;
    if (nextTwitch <= 0) {
      earTwitch[Math.random() > 0.5 ? 0 : 1] = 1;
      nextTwitch = 1.6 + Math.random() * 4.5;
    }
    for (let i = 0; i < 2; i++) {
      earTwitch[i] = Math.max(0, earTwitch[i] - dt * 4.5);
      const s = i === 0 ? -1 : 1;
      ears[i].rotation.z = s * -0.34 - Math.sin(earTwitch[i] * Math.PI) * 0.20;
      ears[i].rotation.x = -0.16 + Math.sin(earTwitch[i] * Math.PI) * 0.10;
    }
  }

  return {
    group,
    parts: { body, jaw, jawPivot, ears, tailPivot, legs: { legFL, legFR, legHL, legHR }, bones: { boneNeck, boneHead } },
    setMode(m) { mode = m; },
    getMode() { return mode; },
    setJaw(open) { jawTarget = open ? 1 : 0; },
    update,
  };
}
