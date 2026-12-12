import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const DRAGON_WORLD_SCALE = 3.6;
export const SPINE_SEGMENTS = 44;
export const SPINE_TOTAL_LENGTH = 33.0; // meters (matches ~9.2 Blender units * 3.6)

/**
 * Parse binary dragon_assets.bin exported from google_drive/Dragon.blend.
 * Format ('DRG1'):
 *   head_verts, head_tris, 3 splines (SnoutWhisker, Horn, CheekWhisker),
 *   head mane hair (1000x6), head crest hair (1000x6), body dorsal hair (1000x(1+6*3))
 */
export function parseDragonAssetsBinary(arrayBuffer) {
  const dv = new DataView(arrayBuffer);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'DRG1') throw new Error(`Invalid dragon_assets.bin magic: ${magic}`);

  const nHeadVerts = dv.getUint32(4, true);
  const nHeadTris = dv.getUint32(8, true);
  const nSplines = dv.getUint32(12, true);
  const ptsPerSpline = dv.getUint32(16, true);
  const nManeStrands = dv.getUint32(20, true);
  const nCrestStrands = dv.getUint32(24, true);
  const nBodyStrands = dv.getUint32(28, true);
  const keysPerStrand = dv.getUint32(32, true);

  let off = 36;
  const headVerts = new Float32Array(nHeadVerts * 3);
  for (let i = 0; i < headVerts.length; i++) {
    headVerts[i] = dv.getFloat32(off, true);
    off += 4;
  }
  const headTris = new Uint16Array(nHeadTris * 3);
  for (let i = 0; i < headTris.length; i++) {
    headTris[i] = dv.getUint16(off, true);
    off += 2;
  }
  if (off % 4 !== 0) off += 4 - (off % 4);

  const splines = [];
  for (let s = 0; s < nSplines; s++) {
    const pts = [];
    for (let p = 0; p < ptsPerSpline; p++) {
      pts.push({
        x: dv.getFloat32(off, true),
        y: dv.getFloat32(off + 4, true),
        z: dv.getFloat32(off + 8, true),
        r: dv.getFloat32(off + 12, true)
      });
      off += 16;
    }
    splines.push(pts);
  }

  const readStrandBlock = (count) => {
    const arr = new Float32Array(count * keysPerStrand * 3);
    for (let i = 0; i < arr.length; i++) {
      arr[i] = dv.getFloat32(off, true);
      off += 4;
    }
    return arr;
  };

  const maneHairs = readStrandBlock(nManeStrands);
  const crestHairs = readStrandBlock(nCrestStrands);

  const bodyHairU = new Float32Array(nBodyStrands);
  const bodyHairKeys = new Float32Array(nBodyStrands * keysPerStrand * 3);
  for (let s = 0; s < nBodyStrands; s++) {
    bodyHairU[s] = dv.getFloat32(off, true);
    off += 4;
    for (let k = 0; k < keysPerStrand * 3; k++) {
      bodyHairKeys[s * keysPerStrand * 3 + k] = dv.getFloat32(off, true);
      off += 4;
    }
  }

  return {
    nHeadVerts, nHeadTris, headVerts, headTris,
    splines, ptsPerSpline,
    nManeStrands, maneHairs,
    nCrestStrands, crestHairs,
    nBodyStrands, bodyHairU, bodyHairKeys,
    keysPerStrand
  };
}

/**
 * Procedural overlapping scale texture for the Dragon skin & head.
 */
function createDragonScaleTextures() {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null };
  }
  const size = 512;
  const cCol = document.createElement('canvas');
  cCol.width = size; cCol.height = size;
  const ctx = cCol.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = size; cBump.height = size;
  const bctx = cBump.getContext('2d');

  ctx.fillStyle = '#0c3b48';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  const cols = 14;
  const rows = 16;
  const w = size / cols;
  const h = size / rows;

  for (let r = -1; r <= rows + 1; r++) {
    const offset = (r % 2 === 0) ? 0 : w * 0.5;
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * w + offset;
      const cy = r * h;

      // Color scale gradient (iridescent emerald-teal with golden-pearl rim)
      const grad = ctx.createRadialGradient(cx, cy - h * 0.15, w * 0.08, cx, cy, w * 0.72);
      grad.addColorStop(0.0, '#4be6d4');
      grad.addColorStop(0.55, '#137c86');
      grad.addColorStop(0.86, '#093949');
      grad.addColorStop(1.0, '#d8b660');

      ctx.beginPath();
      ctx.moveTo(cx, cy - h * 0.72);
      ctx.quadraticCurveTo(cx + w * 0.62, cy - h * 0.08, cx, cy + h * 0.72);
      ctx.quadraticCurveTo(cx - w * 0.62, cy - h * 0.08, cx, cy - h * 0.72);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(240, 215, 130, 0.35)';
      ctx.stroke();

      // Bump scale height
      const bgrad = bctx.createRadialGradient(cx, cy - h * 0.1, w * 0.05, cx, cy, w * 0.7);
      bgrad.addColorStop(0.0, '#ffffff');
      bgrad.addColorStop(0.65, '#999999');
      bgrad.addColorStop(1.0, '#101010');
      bctx.beginPath();
      bctx.moveTo(cx, cy - h * 0.7);
      bctx.quadraticCurveTo(cx + w * 0.6, cy - h * 0.05, cx, cy + h * 0.7);
      bctx.quadraticCurveTo(cx - w * 0.6, cy - h * 0.05, cx, cy - h * 0.7);
      bctx.closePath();
      bctx.fillStyle = bgrad;
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 18);

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 18);

  return { map, bumpMap };
}

/**
 * Helper to create a curved 3D dragon scale geometry for InstancedMesh armor.
 */
function createSingleScaleGeometry() {
  const geo = new THREE.BufferGeometry();
  // Diamond-shield curved scale pointing backward (-Z), arched up (+Y)
  const verts = new Float32Array([
    0.0,   0.04,  0.42,  // 0: root front
    0.34,  0.07,  0.05,  // 1: right shoulder
    0.0,   0.16,  0.00,  // 2: central raised ridge
   -0.34,  0.07,  0.05,  // 3: left shoulder
    0.26,  0.02, -0.34,  // 4: right taper
    0.0,   0.05, -0.58,  // 5: sharp rear scale tip
   -0.26,  0.02, -0.34   // 6: left taper
  ]);
  const indices = [
    0, 1, 2,  0, 2, 3,
    1, 4, 2,  2, 4, 5,
    3, 2, 6,  2, 5, 6
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compute body radius profile matching NurbsPath.001 in Dragon.blend
 * scaled to meters: ~0.58 m torso radius tapering smoothly to 0.14 m tail tip.
 */
export function dragonBodyRadius(u) {
  const S = DRAGON_WORLD_SCALE;
  if (u < 0.08) {
    // Neck transitions smoothly from head base into muscular shoulders
    const t = u / 0.08;
    return S * (0.135 + 0.032 * Math.sin(t * Math.PI * 0.5));
  }
  if (u < 0.62) {
    // Broad sinuous dragon trunk with subtle chest swell near wings (u ~ 0.18)
    const chest = Math.exp(-Math.pow((u - 0.16) / 0.09, 2)) * 0.038;
    return S * (0.162 + chest);
  }
  // Long whip-like fish-dragon tail taper
  const t = (u - 0.62) / 0.38;
  return S * Math.max(0.028, 0.162 * Math.pow(1.0 - t, 1.32));
}

export class DragonRig {
  constructor(assets) {
    this.assets = assets;
    this.root = new THREE.Group();
    this.root.name = 'DragonRigRoot';

    // Mode blend states
    this.realmBlend = 0.0;   // 0 = Underwater Fish-Dragon (jade/aqua/pearl), 1 = Flying Fire-Dragon (obsidian/crimson/gold)
    this.wingDeploy = 0.16;  // 0 = sleek folded hydrofoil, 1 = full 24m spread wings
    this.jawOpen = 0.06;     // 0 = closed, 1 = roaring fire-breath wide open
    this.fireIntensity = 0.0;
    this.showHair = true;
    this.showScales = true;
    this.forceWings = false;

    // Telemetry
    this.hairStrandCount = 0;
    this.scaleCount = 0;
    this.whiskerTipSpeed = 0;
    this.lastFireOrigin = new THREE.Vector3();
    this.lastFireDir = new THREE.Vector3(0, 0, 1);

    // Live spine frames (SPINE_SEGMENTS nodes from neck u=0 to tail tip u=1)
    this.spineFrames = Array.from({ length: SPINE_SEGMENTS }, () => ({
      pos: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 1, 0),
      radius: 0.5
    }));

    // Materials (smoothly color-morphed between Fish-Dragon & Fire-Dragon)
    const { map: scaleMap, bumpMap: scaleBump } = createDragonScaleTextures();
    this.headMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1da8a0),
      map: scaleMap,
      bumpMap: scaleBump,
      bumpScale: 0.06,
      roughness: 0.32,
      metalness: 0.38,
      emissive: new THREE.Color(0x063840),
      emissiveIntensity: 0.35
    });

    this.bodySkinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x168f94),
      map: scaleMap,
      bumpMap: scaleBump,
      bumpScale: 0.08,
      roughness: 0.30,
      metalness: 0.42,
      emissive: new THREE.Color(0x052c36),
      emissiveIntensity: 0.3
    });

    this.scaleArmorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x28c8ba),
      roughness: 0.22,
      metalness: 0.58,
      emissive: new THREE.Color(0x093c46),
      emissiveIntensity: 0.35
    });

    this.bellyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd8e8d6),
      roughness: 0.38,
      metalness: 0.25,
      emissive: new THREE.Color(0x163830),
      emissiveIntensity: 0.18
    });

    this.hornMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xe8d9b0),
      roughness: 0.35,
      metalness: 0.22,
      emissive: new THREE.Color(0x2c2010),
      emissiveIntensity: 0.18
    });

    this.whiskerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x7ef7eb),
      roughness: 0.25,
      metalness: 0.28,
      emissive: new THREE.Color(0x22b8aa),
      emissiveIntensity: 0.55
    });

    this.finMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4bf0da),
      roughness: 0.28,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x188890),
      emissiveIntensity: 0.55
    });

    this.wingBoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1a5662),
      roughness: 0.36,
      metalness: 0.42
    });

    this.wingMembraneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1fbba8),
      roughness: 0.34,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x0b4c56),
      emissiveIntensity: 0.42
    });

    this.hairManeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.90,
      emissive: new THREE.Color(0x145058),
      emissiveIntensity: 0.48
    });

    this.eyeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffe066),
      emissive: new THREE.Color(0xffb820),
      emissiveIntensity: 2.2,
      roughness: 0.1
    });

    this.throatGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff7a18),
      transparent: true,
      opacity: 0.0
    });

    // Build all subsystems
    this._buildHead();
    this._buildWhiskers();
    this._buildHeadHairs();
    this._buildSerpentineBody();
    this._buildBodyDorsalHairs();
    this._buildProceduralScales();
    this._buildFishDragonFinsAndLimbs();
    this._buildArticulatedWings();
    this._buildFireBreathSystem();

    // Scratch vectors
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._mat4 = new THREE.Matrix4();
    this._quat = new THREE.Quaternion();
    this._scaleV = new THREE.Vector3();
    this._prevHeadForward = new THREE.Vector3(0, 0, 1);
    this._headTurnImpulse = 0;
    this._wingFlapPhase = 0;
  }

  _buildHead() {
    const S = DRAGON_WORLD_SCALE;
    this.headGroup = new THREE.Group();
    this.headGroup.name = 'DragonHeadGroup';
    this.root.add(this.headGroup);

    // 1. Exact user-sculpted Dragon.blend 'Plane' mesh (mirrored L+R!)
    const hGeo = new THREE.BufferGeometry();
    const scaledVerts = new Float32Array(this.assets.headVerts.length);
    for (let i = 0; i < scaledVerts.length; i++) {
      scaledVerts[i] = this.assets.headVerts[i] * S;
    }
    hGeo.setAttribute('position', new THREE.BufferAttribute(scaledVerts, 3));
    hGeo.setIndex(new THREE.BufferAttribute(this.assets.headTris, 1));
    // Generate simple cylindrical UVs so scale texture wraps smoothly over skull & snout
    const uvs = new Float32Array((scaledVerts.length / 3) * 2);
    for (let i = 0; i < scaledVerts.length / 3; i++) {
      const vx = scaledVerts[i * 3];
      const vy = scaledVerts[i * 3 + 1];
      const vz = scaledVerts[i * 3 + 2];
      uvs[i * 2] = Math.atan2(vx, vy + 0.4) / Math.PI * 0.5 + 0.5;
      uvs[i * 2 + 1] = vz / (0.76 * S);
    }
    hGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    hGeo.computeVertexNormals();

    this.headMesh = new THREE.Mesh(hGeo, this.headMat);
    this.headMesh.castShadow = true;
    this.headMesh.receiveShadow = true;
    this.headGroup.add(this.headMesh);

    // 2. Sculpted Dragon.blend Horns (Spline 1, L+R!)
    const hornSpline = this.assets.splines[1];
    for (const side of [1, -1]) {
      const curvePts = hornSpline.map(p => new THREE.Vector3(p.x * side * S, p.y * S, p.z * S));
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const segs = 22;
      const radSegs = 8;
      const positions = [];
      const indices = [];
      const frames = curve.computeFrenetFrames(segs, false);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = curve.getPointAt(t);
        const idx = Math.min(hornSpline.length - 1, Math.floor(t * (hornSpline.length - 1)));
        const baseR = Math.max(0.015, hornSpline[idx].r * S * 1.15);
        // Subtle horn ridge rings
        const ridge = 1.0 + 0.14 * Math.sin(t * Math.PI * 16);
        const rad = baseR * ridge;
        const N = frames.normals[i];
        const B = frames.binormals[i];
        for (let j = 0; j < radSegs; j++) {
          const ang = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          positions.push(
            p.x + (N.x * ca + B.x * sa) * rad,
            p.y + (N.y * ca + B.y * sa) * rad,
            p.z + (N.z * ca + B.z * sa) * rad
          );
        }
      }
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const jn = (j + 1) % radSegs;
          const a = i * radSegs + j;
          const b = (i + 1) * radSegs + j;
          const c = (i + 1) * radSegs + jn;
          const d = i * radSegs + jn;
          indices.push(a, b, d, b, c, d);
        }
      }
      const hornGeo = new THREE.BufferGeometry();
      hornGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      hornGeo.setIndex(indices);
      hornGeo.computeVertexNormals();
      const hornMesh = new THREE.Mesh(hornGeo, this.hornMat);
      hornMesh.castShadow = true;
      this.headGroup.add(hornMesh);
    }

    // 3. Fierce Glowing Dragon Eyes & Brow Ridges
    const eyeGeo = new THREE.SphereGeometry(0.145, 14, 12);
    const pupilGeo = new THREE.BoxGeometry(0.05, 0.21, 0.06);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050508 });
    for (const side of [1, -1]) {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(0.56 * side, 0.42, 1.38);
      eyeHolder.rotation.y = side * 0.36;
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat);
      eye.scale.set(0.7, 0.85, 1.15);
      eyeHolder.add(eye);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0.09 * side, 0, 0.05);
      eyeHolder.add(pupil);
      this.headGroup.add(eyeHolder);
    }

    // 4. Articulated Lower Jaw + Fangs + Molten Fire-Throat Core
    this.jawPivot = new THREE.Group();
    this.jawPivot.position.set(0, -0.22, 0.72);
    this.headGroup.add(this.jawPivot);

    const jawGeo = new THREE.BoxGeometry(0.86, 0.26, 1.72);
    const jawMesh = new THREE.Mesh(jawGeo, this.headMat);
    jawMesh.position.set(0, -0.10, 0.76);
    this.jawPivot.add(jawMesh);

    // Lower + upper fangs
    const fangGeo = new THREE.ConeGeometry(0.055, 0.26, 6);
    const fangMat = new THREE.MeshStandardMaterial({ color: 0xf6f0dc, roughness: 0.25 });
    for (const side of [1, -1]) {
      for (const zOff of [1.45, 1.10, 0.75]) {
        const lf = new THREE.Mesh(fangGeo, fangMat);
        lf.position.set(0.32 * side, 0.12, zOff);
        this.jawPivot.add(lf);

        const uf = new THREE.Mesh(fangGeo, fangMat);
        uf.position.set(0.35 * side, -0.16, 0.72 + zOff);
        uf.rotation.x = Math.PI;
        this.headGroup.add(uf);
      }
    }

    // Glowing throat / mouth core for fire-breathing
    const throatGeo = new THREE.SphereGeometry(0.42, 12, 10);
    this.throatGlowMesh = new THREE.Mesh(throatGeo, this.throatGlowMat);
    this.throatGlowMesh.position.set(0, -0.10, 1.45);
    this.throatGlowMesh.scale.set(1.0, 0.75, 1.65);
    this.headGroup.add(this.throatGlowMesh);

    this.mouthFireLight = new THREE.PointLight(0xff6b12, 0.0, 58, 1.4);
    this.mouthFireLight.position.set(0, -0.12, 2.35);
    this.headGroup.add(this.mouthFireLight);
  }

  /**
   * Build the 4 animated whiskers straight from Dragon.blend NurbsPath
   * (Spline 0: Primary Snout Whiskers L+R, Spline 2: Long Cheek Streamer Whiskers L+R)
   */
  _buildWhiskers() {
    const S = DRAGON_WORLD_SCALE;
    this.whiskers = [];
    const defs = [
      { splineIdx: 0, side:  1, phase: 0.0,  amp: 1.0, radBoost: 1.65, name: 'SnoutWhiskerR' },
      { splineIdx: 0, side: -1, phase: 1.4,  amp: 1.0, radBoost: 1.65, name: 'SnoutWhiskerL' },
      { splineIdx: 2, side:  1, phase: 2.3,  amp: 1.35, radBoost: 1.45, name: 'CheekWhiskerR' },
      { splineIdx: 2, side: -1, phase: 3.9,  amp: 1.35, radBoost: 1.45, name: 'CheekWhiskerL' }
    ];

    const radSegs = 6;
    for (const def of defs) {
      const rawPts = this.assets.splines[def.splineIdx];
      const nPts = rawPts.length;
      const restPts = rawPts.map(p => new THREE.Vector3(p.x * def.side * S, p.y * S, p.z * S));
      const radii = rawPts.map((p, i) => {
        const t = i / (nPts - 1);
        return Math.max(0.016, p.r * S * def.radBoost * (1.0 - 0.55 * t));
      });
      const livePts = restPts.map(p => p.clone());

      // Dynamic tube buffer geometry
      const vertCount = nPts * radSegs;
      const positions = new Float32Array(vertCount * 3);
      const indices = [];
      for (let i = 0; i < nPts - 1; i++) {
        for (let j = 0; j < radSegs; j++) {
          const jn = (j + 1) % radSegs;
          const a = i * radSegs + j;
          const b = (i + 1) * radSegs + j;
          const c = (i + 1) * radSegs + jn;
          const d = i * radSegs + jn;
          indices.push(a, b, d, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setIndex(indices);

      const mesh = new THREE.Mesh(geo, this.whiskerMat);
      mesh.frustumCulled = false;
      this.headGroup.add(mesh);

      this.whiskers.push({
        ...def,
        nPts,
        radSegs,
        restPts,
        livePts,
        radii,
        geo,
        positions,
        mesh
      });
    }
    this._updateWhiskers(0, 0.016, 10, 0);
  }

  _updateWhiskers(time, dt, speed, headYawRate) {
    const radSegs = 6;
    const tangent = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const binorm = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);
    let maxTipDisp = 0;

    for (const w of this.whiskers) {
      const flowSpeed = 4.2 + speed * 0.28 + this.realmBlend * 4.5;
      for (let i = 0; i < w.nPts; i++) {
        const u = i / (w.nPts - 1);
        const rp = w.restPts[i];
        if (i === 0) {
          w.livePts[0].copy(rp);
          continue;
        }
        // Progressive whip-like sinusoidal ripple + curl + turn drag
        const flex = Math.pow(u, 1.55) * w.amp;
        const wave1 = Math.sin(time * flowSpeed - u * 5.6 + w.phase);
        const wave2 = Math.cos(time * (flowSpeed * 0.72) - u * 8.4 + w.phase * 1.7);
        const sweepBack = Math.min(1.4, speed * 0.055) * u * u;

        const dx = (wave1 * 0.36 + wave2 * 0.14) * flex + headYawRate * 0.95 * flex;
        const dy = (wave2 * 0.32 + Math.sin(time * 2.4 - u * 3.8 + w.phase) * 0.18) * flex
                 + (1.0 - this.realmBlend) * 0.12 * u; // slightly buoyant underwater
        const dz = -sweepBack + Math.sin(time * flowSpeed * 0.5 - u * 4.2 + w.phase) * 0.16 * flex;

        w.livePts[i].set(rp.x + dx, rp.y + dy, rp.z + dz);
        if (i === w.nPts - 1) {
          maxTipDisp = Math.max(maxTipDisp, Math.hypot(dx, dy, dz));
        }
      }

      // Rebuild tube ring vertices
      const posArr = w.positions;
      for (let i = 0; i < w.nPts; i++) {
        const p = w.livePts[i];
        if (i < w.nPts - 1) tangent.subVectors(w.livePts[i + 1], p).normalize();
        else tangent.subVectors(p, w.livePts[i - 1]).normalize();

        norm.crossVectors(tangent, upRef);
        if (norm.lengthSq() < 1e-4) norm.set(1, 0, 0);
        else norm.normalize();
        binorm.crossVectors(tangent, norm).normalize();

        const r = w.radii[i];
        const baseIdx = i * radSegs * 3;
        for (let j = 0; j < radSegs; j++) {
          const ang = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          posArr[baseIdx + j * 3]     = p.x + (norm.x * ca + binorm.x * sa) * r;
          posArr[baseIdx + j * 3 + 1] = p.y + (norm.y * ca + binorm.y * sa) * r;
          posArr[baseIdx + j * 3 + 2] = p.z + (norm.z * ca + binorm.z * sa) * r;
        }
      }
      w.geo.attributes.position.needsUpdate = true;
      w.geo.computeVertexNormals();
    }
    this.whiskerTipSpeed = maxTipDisp;
  }

  /**
   * Build 3D animated ribbon BufferGeometry from Blender combed HairKeys!
   * Head Mane (1,000 strands) + Head Crest (1,000 strands) = 2,000 live head strands!
   */
  _buildHeadHairs() {
    const S = DRAGON_WORLD_SCALE;
    const K = this.assets.keysPerStrand; // 6 keys -> 5 ribbon segments per strand
    const totalStrands = this.assets.nManeStrands + this.assets.nCrestStrands;
    this.headHairCount = totalStrands;
    this.hairStrandCount += totalStrands;

    // Combine mane + crest into one high-performance single-draw-call ribbon BufferGeometry
    this.headHairRest = new Float32Array(totalStrands * K * 3);
    this.headHairPhase = new Float32Array(totalStrands);
    this.headHairWidth = new Float32Array(totalStrands);

    let sIdx = 0;
    const appendBlock = (arr, count, baseWidth) => {
      for (let s = 0; s < count; s++) {
        const dstBase = sIdx * K * 3;
        const srcBase = s * K * 3;
        for (let j = 0; j < K * 3; j++) {
          this.headHairRest[dstBase + j] = arr[srcBase + j] * S;
        }
        this.headHairPhase[sIdx] = (s * 1.6180339) % (Math.PI * 2);
        this.headHairWidth[sIdx] = baseWidth * (0.75 + ((s * 37) % 100) / 160);
        sIdx++;
      }
    };
    appendBlock(this.assets.maneHairs, this.assets.nManeStrands, 0.048);
    appendBlock(this.assets.crestHairs, this.assets.nCrestStrands, 0.036);

    // 2 vertices per key (left & right ribbon edges)
    const vertCount = totalStrands * K * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = new Uint32Array(totalStrands * (K - 1) * 6);

    const rootCol = new THREE.Color(0x0d5466);
    const tipCol = new THREE.Color(0x7efce8);
    const tmpCol = new THREE.Color();

    let idxPtr = 0;
    for (let s = 0; s < totalStrands; s++) {
      const vBase = s * K * 2;
      for (let k = 0; k < K; k++) {
        const t = k / (K - 1);
        tmpCol.lerpColors(rootCol, tipCol, Math.pow(t, 0.85));
        const cBase = (vBase + k * 2) * 3;
        colors[cBase] = tmpCol.r; colors[cBase + 1] = tmpCol.g; colors[cBase + 2] = tmpCol.b;
        colors[cBase + 3] = tmpCol.r; colors[cBase + 4] = tmpCol.g; colors[cBase + 5] = tmpCol.b;
      }
      for (let k = 0; k < K - 1; k++) {
        const a = vBase + k * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[idxPtr++] = a; indices[idxPtr++] = b; indices[idxPtr++] = c;
        indices[idxPtr++] = b; indices[idxPtr++] = d; indices[idxPtr++] = c;
      }
    }

    this.headHairGeo = new THREE.BufferGeometry();
    this.headHairGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.headHairGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.headHairGeo.setIndex(new THREE.BufferAttribute(indices, 1));
    this.headHairPositions = positions;
    this.headHairColors = colors;

    this.headHairMesh = new THREE.Mesh(this.headHairGeo, this.hairManeMat);
    this.headHairMesh.frustumCulled = false;
    this.headGroup.add(this.headHairMesh);

    this._updateHeadHairs(0, 10, 0);
  }

  _updateHeadHairs(time, speed, headYawRate) {
    this.headHairMesh.visible = this.showHair;
    if (!this.showHair) return;

    const K = this.assets.keysPerStrand;
    const total = this.headHairCount;
    const rest = this.headHairRest;
    const pos = this.headHairPositions;
    const flowFreq = 3.6 + speed * 0.24 + this.realmBlend * 4.2;
    const dragZ = Math.min(0.68, speed * 0.025 + this.realmBlend * 0.22);

    for (let s = 0; s < total; s++) {
      const rBase = s * K * 3;
      const vBase = s * K * 2 * 3;
      const ph = this.headHairPhase[s];
      const baseW = this.headHairWidth[s];

      // Root orientation side sign so ribbons fan outward nicely
      const rootX = rest[rBase];
      const sideSign = rootX >= 0 ? 1 : -1;

      for (let k = 0; k < K; k++) {
        const u = k / (K - 1);
        const flex = u * u;
        const rx = rest[rBase + k * 3];
        const ry = rest[rBase + k * 3 + 1];
        const rz = rest[rBase + k * 3 + 2];

        const wave1 = Math.sin(time * flowFreq - u * 4.2 + ph);
        const wave2 = Math.cos(time * (flowFreq * 0.73) - u * 5.8 + ph * 1.3);

        const wx = rx + (wave1 * 0.19 + headYawRate * 0.45) * flex;
        const wy = ry + (wave2 * 0.15 + (1.0 - this.realmBlend) * 0.14) * flex;
        const wz = rz - dragZ * flex + wave1 * 0.08 * flex;

        // Taper ribbon width to sharp silky point at tip
        const halfW = baseW * (1.0 - u * 0.92);
        const o = vBase + k * 6;
        // Ribbon width perpendicular to flow (tilted along Y/X)
        pos[o]     = wx - halfW * 0.45;
        pos[o + 1] = wy + halfW * 0.88 * sideSign;
        pos[o + 2] = wz;
        pos[o + 3] = wx + halfW * 0.45;
        pos[o + 4] = wy - halfW * 0.88 * sideSign;
        pos[o + 5] = wz;
      }
    }
    this.headHairGeo.attributes.position.needsUpdate = true;
    this.headHairGeo.computeVertexNormals();
  }

  /**
   * Build 1,000 animated Body Dorsal Mane Hair Strands extracted from Dragon.blend NurbsPath.001!
   * Each strand stays anchored to its exact spine coordinate u in [0,1] as the dragon swims & flies!
   */
  _buildBodyDorsalHairs() {
    const S = DRAGON_WORLD_SCALE;
    const K = this.assets.keysPerStrand;
    const count = this.assets.nBodyStrands;
    this.bodyHairCount = count;
    this.hairStrandCount += count;

    this.bodyHairU = this.assets.bodyHairU;
    this.bodyHairLocal = new Float32Array(this.assets.bodyHairKeys.length);
    for (let i = 0; i < this.bodyHairLocal.length; i++) {
      // Slightly amplify dorsal mane lushness for dramatic silhouette
      this.bodyHairLocal[i] = this.assets.bodyHairKeys[i] * S * 1.25;
    }

    const vertCount = count * K * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = new Uint32Array(count * (K - 1) * 6);

    const rootCol = new THREE.Color(0x0b5c6e);
    const tipCol = new THREE.Color(0x88fff0);
    const tmpCol = new THREE.Color();

    let idxPtr = 0;
    for (let s = 0; s < count; s++) {
      const vBase = s * K * 2;
      for (let k = 0; k < K; k++) {
        const t = k / (K - 1);
        tmpCol.lerpColors(rootCol, tipCol, Math.pow(t, 0.78));
        const cBase = (vBase + k * 2) * 3;
        colors[cBase] = tmpCol.r; colors[cBase + 1] = tmpCol.g; colors[cBase + 2] = tmpCol.b;
        colors[cBase + 3] = tmpCol.r; colors[cBase + 4] = tmpCol.g; colors[cBase + 5] = tmpCol.b;
      }
      for (let k = 0; k < K - 1; k++) {
        const a = vBase + k * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[idxPtr++] = a; indices[idxPtr++] = b; indices[idxPtr++] = c;
        indices[idxPtr++] = b; indices[idxPtr++] = d; indices[idxPtr++] = c;
      }
    }

    this.bodyHairGeo = new THREE.BufferGeometry();
    this.bodyHairGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.bodyHairGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.bodyHairGeo.setIndex(new THREE.BufferAttribute(indices, 1));
    this.bodyHairPositions = positions;
    this.bodyHairColors = colors;

    this.bodyHairMesh = new THREE.Mesh(this.bodyHairGeo, this.hairManeMat);
    this.bodyHairMesh.frustumCulled = false;
    this.root.add(this.bodyHairMesh);
  }

  _updateBodyDorsalHairs(time, speed) {
    this.bodyHairMesh.visible = this.showHair;
    if (!this.showHair) return;

    const K = this.assets.keysPerStrand;
    const count = this.bodyHairCount;
    const pos = this.bodyHairPositions;
    const local = this.bodyHairLocal;
    const maxSeg = SPINE_SEGMENTS - 1;
    const flowFreq = 3.8 + speed * 0.25 + this.realmBlend * 4.5;

    for (let s = 0; s < count; s++) {
      const uSpine = this.bodyHairU[s];
      const fIdx = Math.min(maxSeg - 1, Math.max(0, Math.floor(uSpine * maxSeg)));
      const frac = Math.min(1, Math.max(0, uSpine * maxSeg - fIdx));
      const f0 = this.spineFrames[fIdx];
      const f1 = this.spineFrames[fIdx + 1];

      const sx = f0.pos.x + (f1.pos.x - f0.pos.x) * frac;
      const sy = f0.pos.y + (f1.pos.y - f0.pos.y) * frac;
      const sz = f0.pos.z + (f1.pos.z - f0.pos.z) * frac;
      const rx = f0.right.x, ry = f0.right.y, rz = f0.right.z;
      const ux = f0.up.x,    uy = f0.up.y,    uz = f0.up.z;
      const fx = f0.forward.x, fy = f0.forward.y, fz = f0.forward.z;

      const lBase = s * K * 3;
      const vBase = s * K * 2 * 3;
      const ph = (s * 1.13 + uSpine * 11.0);

      for (let k = 0; k < K; k++) {
        const ku = k / (K - 1);
        const flex = ku * ku;
        const lr = local[lBase + k * 3];
        const lu = local[lBase + k * 3 + 1];
        const lf = local[lBase + k * 3 + 2];

        const waveR = Math.sin(time * flowFreq - uSpine * 9.0 - ku * 3.8 + ph) * 0.24 * flex;
        const waveU = Math.cos(time * flowFreq * 0.7 - uSpine * 7.0 + ph) * 0.14 * flex
                    + (1.0 - this.realmBlend) * 0.12 * flex;
        const dragF = -(0.22 + Math.min(0.55, speed * 0.02)) * flex;

        const rVal = lr + waveR;
        const uVal = lu + waveU;
        const fVal = lf + dragF;

        const wx = sx + rx * rVal + ux * uVal + fx * fVal;
        const wy = sy + ry * rVal + uy * uVal + fy * fVal;
        const wz = sz + rz * rVal + uz * uVal + fz * fVal;

        const halfW = 0.056 * (1.0 - ku * 0.90) * (1.0 - uSpine * 0.45);
        const o = vBase + k * 6;
        pos[o]     = wx - fx * halfW;
        pos[o + 1] = wy - fy * halfW;
        pos[o + 2] = wz - fz * halfW;
        pos[o + 3] = wx + fx * halfW;
        pos[o + 4] = wy + fy * halfW;
        pos[o + 5] = wz + fz * halfW;
      }
    }
    this.bodyHairGeo.attributes.position.needsUpdate = true;
    this.bodyHairGeo.computeVertexNormals();
  }

  /**
   * Smooth continuous deformable serpentine dragon body skin + segmented belly scutes
   */
  _buildSerpentineBody() {
    this.bodyRadSegs = 14;
    const rings = SPINE_SEGMENTS;
    const vertCount = rings * (this.bodyRadSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < rings; i++) {
      const v = i / (rings - 1);
      for (let j = 0; j <= this.bodyRadSegs; j++) {
        const u = j / this.bodyRadSegs;
        const idx = i * (this.bodyRadSegs + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }
    for (let i = 0; i < rings - 1; i++) {
      for (let j = 0; j < this.bodyRadSegs; j++) {
        const a = i * (this.bodyRadSegs + 1) + j;
        const b = a + (this.bodyRadSegs + 1);
        const c = b + 1;
        const d = a + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    this.bodyGeo = new THREE.BufferGeometry();
    this.bodyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.bodyGeo.setIndex(indices);
    this.bodyPositions = positions;

    this.bodyMesh = new THREE.Mesh(this.bodyGeo, this.bodySkinMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyMesh.frustumCulled = false;
    this.root.add(this.bodyMesh);

    // Segmented armored underbelly scute plates (InstancedMesh)
    const scuteGeo = new THREE.BoxGeometry(1.15, 0.24, 0.88);
    this.bellyScutes = new THREE.InstancedMesh(scuteGeo, this.bellyMat, SPINE_SEGMENTS - 2);
    this.bellyScutes.frustumCulled = false;
    this.root.add(this.bellyScutes);
  }

  /**
   * Dense overlapping procedural 3D Dragon Scales wrapping the entire serpentine body!
   */
  _buildProceduralScales() {
    const scaleGeo = createSingleScaleGeometry();
    this.scaleSlots = [];
    // Place overlapping spiral rings of scales along spine segments 0..41
    for (let seg = 0; seg < SPINE_SEGMENTS - 2; seg++) {
      const u = seg / (SPINE_SEGMENTS - 1);
      const ringsPerSeg = seg < 30 ? 2 : 1;
      for (let sub = 0; sub < ringsPerSeg; sub++) {
        const uRing = Math.min(0.97, u + (sub * 0.5) / (SPINE_SEGMENTS - 1));
        const around = seg < 28 ? 10 : 7;
        const twist = ((seg * 2 + sub) % 2) * (Math.PI / around);
        for (let k = 0; k < around; k++) {
          // Skip narrow bottom strip where belly scutes sit (angle near -PI/2)
          const ang = -Math.PI * 0.34 + (k / (around - 1)) * (Math.PI * 1.68) + twist * 0.15;
          this.scaleSlots.push({
            u: uRing,
            angle: ang,
            sizeMul: 0.72 + 0.32 * (1.0 - uRing)
          });
        }
      }
    }
    this.scaleCount = this.scaleSlots.length;
    this.scalesInstanced = new THREE.InstancedMesh(scaleGeo, this.scaleArmorMat, this.scaleCount);
    this.scalesInstanced.frustumCulled = false;
    this.root.add(this.scalesInstanced);
  }

  /**
   * Fish-Dragon aquatic fins (pectoral koi-fins, pelvic fins, flowing ribbon-caudal tail fin, dorsal fin crest)
   * + 4 articulated clawed Eastern Dragon legs
   */
  _buildFishDragonFinsAndLimbs() {
    // 1. Flowing Koi-Dragon Pectoral Fins (L+R) & Pelvic Fins (L+R)
    const makeFinGeo = (len, width, curve) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(len * 0.45, width * 0.75, len, width * 0.22);
      shape.quadraticCurveTo(len * 0.78, -width * 0.25, len * 0.55, -width * 0.42);
      shape.quadraticCurveTo(len * 0.25, -width * 0.35, 0, -width * 0.18);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape, 10);
      // Slight graceful camber
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin((x / len) * Math.PI) * curve);
      }
      geo.computeVertexNormals();
      return geo;
    };

    const pectGeo = makeFinGeo(2.85, 1.55, 0.28);
    const pelvGeo = makeFinGeo(2.05, 1.15, 0.18);
    this.pectoralFins = [];
    this.pelvicFins = [];
    for (const side of [1, -1]) {
      const pf = new THREE.Mesh(pectGeo, this.finMat);
      pf.scale.x = side;
      this.root.add(pf);
      this.pectoralFins.push({ mesh: pf, side });

      const vf = new THREE.Mesh(pelvGeo, this.finMat);
      vf.scale.x = side;
      this.root.add(vf);
      this.pelvicFins.push({ mesh: vf, side });
    }

    // 2. Magnificent Ribbon-Caudal Fish-Dragon Tail Fin (dynamic deformable mesh at tail tip!)
    const tailLen = 6.2;
    const tailGeo = new THREE.PlaneGeometry(tailLen, 3.6, 16, 8);
    // Shape plane into forked flowing koi-dragon tail fan extending along -Z
    const tpos = tailGeo.attributes.position;
    this.tailFinRest = new Float32Array(tpos.count * 3);
    for (let i = 0; i < tpos.count; i++) {
      const x = tpos.getX(i); // -tailLen/2 .. +tailLen/2
      const y = tpos.getY(i); // -1.8 .. +1.8
      const u = (x + tailLen * 0.5) / tailLen; // 0 at root, 1 at trailing edge
      const flare = 0.22 + Math.pow(u, 0.85) * 1.15;
      const forkNotch = u > 0.72 ? (1.0 - Math.exp(-Math.pow(y / 0.65, 2)) * ((u - 0.72) / 0.28) * 0.42) : 1.0;
      const zLocal = -u * tailLen * forkNotch;
      const yLocal = y * flare;
      this.tailFinRest[i * 3] = 0;
      this.tailFinRest[i * 3 + 1] = yLocal;
      this.tailFinRest[i * 3 + 2] = zLocal;
      tpos.setXYZ(i, 0, yLocal, zLocal);
    }
    tailGeo.computeVertexNormals();
    this.tailFinGeo = tailGeo;
    this.tailFinMesh = new THREE.Mesh(tailGeo, this.finMat);
    this.tailFinMesh.frustumCulled = false;
    this.root.add(this.tailFinMesh);

    // 3. Continuous Translucent Dorsal Fin Crest Ribbon weaving through the Blender dorsal hair!
    const dorsalSegs = SPINE_SEGMENTS;
    const dPos = new Float32Array(dorsalSegs * 2 * 3);
    const dIdx = [];
    for (let i = 0; i < dorsalSegs - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      dIdx.push(a, b, c, b, d, c);
    }
    this.dorsalFinGeo = new THREE.BufferGeometry();
    this.dorsalFinGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    this.dorsalFinGeo.setIndex(dIdx);
    this.dorsalFinPositions = dPos;
    this.dorsalFinMesh = new THREE.Mesh(this.dorsalFinGeo, this.finMat);
    this.dorsalFinMesh.frustumCulled = false;
    this.root.add(this.dorsalFinMesh);

    // 4. 4 Articulated Clawed Dragon Limbs (2 forelegs at seg 7, 2 hindlegs at seg 23)
    const upperGeo = new THREE.CylinderGeometry(0.24, 0.18, 1.35, 8);
    const lowerGeo = new THREE.CylinderGeometry(0.17, 0.13, 1.25, 8);
    const clawGeo = new THREE.ConeGeometry(0.065, 0.42, 6);
    this.limbs = [];
    const limbSpecs = [
      { seg: 7,  side:  1, isFront: true },
      { seg: 7,  side: -1, isFront: true },
      { seg: 23, side:  1, isFront: false },
      { seg: 23, side: -1, isFront: false }
    ];
    for (const sp of limbSpecs) {
      const hip = new THREE.Group();
      const upper = new THREE.Mesh(upperGeo, this.bodySkinMat);
      upper.position.y = -0.65;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -1.25, 0);
      const lower = new THREE.Mesh(lowerGeo, this.bodySkinMat);
      lower.position.y = -0.58;
      knee.add(lower);

      const paw = new THREE.Group();
      paw.position.set(0, -1.22, 0.12);
      for (const cx of [-0.14, 0, 0.14]) {
        const claw = new THREE.Mesh(clawGeo, this.hornMat);
        claw.position.set(cx, -0.08, 0.22);
        claw.rotation.x = Math.PI * 0.48;
        paw.add(claw);
      }
      knee.add(paw);
      hip.add(knee);
      this.root.add(hip);
      this.limbs.push({ ...sp, hip, knee, paw });
    }
  }

  /**
   * Build Massive Articulated Bat/Wyvern Dragon Wings (~24 m total wingspan!)
   * Smoothly folds into hydrofoil manta-wings underwater & spreads wide for majestic flight!
   */
  _buildArticulatedWings() {
    this.wingsRoot = new THREE.Group();
    this.wingsRoot.name = 'DragonWingsRoot';
    this.root.add(this.wingsRoot);

    this.wings = [];
    const boneGeo = new THREE.CylinderGeometry(0.16, 0.12, 1.0, 8);
    boneGeo.translate(0, 0.5, 0); // pivot at base, extends along +Y
    const clawGeo = new THREE.ConeGeometry(0.14, 0.65, 6);

    for (const side of [1, -1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.55 * side, 0.36, 0);
      this.wingsRoot.add(shoulder);

      // Humerus (3.8 m)
      const humerusPivot = new THREE.Group();
      shoulder.add(humerusPivot);
      const humerusMesh = new THREE.Mesh(boneGeo, this.wingBoneMat);
      humerusMesh.scale.set(1.25, 3.8, 1.25);
      humerusMesh.rotation.z = -side * Math.PI * 0.5;
      humerusPivot.add(humerusMesh);

      // Elbow -> Forearm (5.0 m)
      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(3.8 * side, 0, 0);
      humerusPivot.add(elbowPivot);
      const forearmMesh = new THREE.Mesh(boneGeo, this.wingBoneMat);
      forearmMesh.scale.set(0.95, 5.0, 0.95);
      forearmMesh.rotation.z = -side * Math.PI * 0.5;
      elbowPivot.add(forearmMesh);

      // Wrist + Thumb-Claw + 4 Articulated Wing Finger Spars
      const wristPivot = new THREE.Group();
      wristPivot.position.set(5.0 * side, 0, 0);
      elbowPivot.add(wristPivot);

      const thumbClaw = new THREE.Mesh(clawGeo, this.hornMat);
      thumbClaw.position.set(0.15 * side, 0.25, 0.42);
      thumbClaw.rotation.x = Math.PI * 0.35;
      wristPivot.add(thumbClaw);

      const fingerLengths = [6.4, 6.9, 5.8, 4.4];
      const fingerAngles = [0.06, -0.44, -0.96, -1.48]; // fanned from leading edge to trailing edge
      const fingerTips = [];
      for (let f = 0; f < 4; f++) {
        const fPivot = new THREE.Group();
        fPivot.rotation.y = fingerAngles[f] * side;
        const fMesh = new THREE.Mesh(boneGeo, this.wingBoneMat);
        fMesh.scale.set(0.45 - f * 0.05, fingerLengths[f], 0.45 - f * 0.05);
        fMesh.rotation.z = -side * Math.PI * 0.5;
        fPivot.add(fMesh);

        const tipMarker = new THREE.Object3D();
        tipMarker.position.set(fingerLengths[f] * side, 0, 0);
        fPivot.add(tipMarker);
        wristPivot.add(fPivot);
        fingerTips.push({ pivot: fPivot, tip: tipMarker, baseAngle: fingerAngles[f], len: fingerLengths[f] });
      }

      // Dynamic Skinned Wing Membrane Mesh (vertices updated live from shoulder/elbow/wrist/4 finger tips + torso flank!)
      // 9 vertices: 0=shoulder, 1=elbow, 2=wrist, 3=f0Tip, 4=f1Tip, 5=f2Tip, 6=f3Tip, 7=midTorsoFlank, 8=rearTorsoFlank
      const memPos = new Float32Array(9 * 3);
      const memIdx = side > 0
        ? [
            0, 1, 7,   1, 2, 7,
            2, 3, 4,   2, 4, 5,   2, 5, 6,
            2, 6, 8,   2, 8, 7
          ]
        : [
            0, 7, 1,   1, 7, 2,
            2, 4, 3,   2, 5, 4,   2, 6, 5,
            2, 8, 6,   2, 7, 8
          ];
      const memGeo = new THREE.BufferGeometry();
      memGeo.setAttribute('position', new THREE.BufferAttribute(memPos, 3));
      memGeo.setIndex(memIdx);
      const memMesh = new THREE.Mesh(memGeo, this.wingMembraneMat);
      memMesh.castShadow = true;
      memMesh.frustumCulled = false;
      this.wingsRoot.add(memMesh);

      this.wings.push({
        side,
        shoulder,
        humerusPivot,
        elbowPivot,
        wristPivot,
        fingerTips,
        memGeo,
        memPos,
        memMesh
      });
    }
  }

  /**
   * Volumetric Fire-Breath Particle Stream (Flames + Embers + Incandescent Core)
   */
  _buildFireBreathSystem() {
    this.fireGroup = new THREE.Group();
    this.fireGroup.name = 'DragonFireBreathGroup';
    this.root.add(this.fireGroup);

    const FLAME_COUNT = 220;
    const flameGeo = new THREE.IcosahedronGeometry(0.55, 1);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.flameMesh = new THREE.InstancedMesh(flameGeo, flameMat, FLAME_COUNT);
    this.flameMesh.frustumCulled = false;
    this.fireGroup.add(this.flameMesh);

    this.flames = Array.from({ length: FLAME_COUNT }, () => ({
      active: false,
      age: 0,
      life: 0.9,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      size: 1.0,
      spin: Math.random() * Math.PI * 2
    }));

    const EMBER_COUNT = 160;
    const emberGeo = new THREE.BoxGeometry(0.18, 0.18, 0.58);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xffd260,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, EMBER_COUNT);
    this.emberMesh.frustumCulled = false;
    this.fireGroup.add(this.emberMesh);

    this.embers = Array.from({ length: EMBER_COUNT }, () => ({
      active: false,
      age: 0,
      life: 1.3,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3()
    }));

    // Zero out inactive instances initially
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < FLAME_COUNT; i++) this.flameMesh.setMatrixAt(i, zeroMat);
    for (let i = 0; i < EMBER_COUNT; i++) this.emberMesh.setMatrixAt(i, zeroMat);
    this.flameMesh.instanceMatrix.needsUpdate = true;
    this.emberMesh.instanceMatrix.needsUpdate = true;
    this._flameCursor = 0;
    this._emberCursor = 0;
  }

  /**
   * Update entire Dragon geometry, palette, spine, scales, fins, whiskers, 3,000 Blender hair strands,
   * articulated wings, and volumetric fire-breath stream!
   */
  update(time, dt, state) {
    const {
      spinePoints,   // array of SPINE_SEGMENTS THREE.Vector3
      headPos,       // THREE.Vector3
      headForward,   // THREE.Vector3 normalized
      headUp,        // THREE.Vector3 normalized
      speed,
      realmBlend,    // 0 = underwater, 1 = sky fire-dragon
      wingDeploy,    // 0..1
      wingBeatSpeed, // Hz
      wingGlide,     // 0 = active flapping, 1 = gliding
      jawOpen,       // 0..1
      fireIntensity, // 0..1
      fireTargetDir, // optional world-space direction for fire breath stream
      onFireHit      // callback(worldPos) when fire touches bridge/water
    } = state;

    this.realmBlend = THREE.MathUtils.lerp(this.realmBlend, realmBlend, Math.min(1, dt * 3.5));
    const targetWingDeploy = this.forceWings ? 1.0 : wingDeploy;
    this.wingDeploy = THREE.MathUtils.lerp(this.wingDeploy, targetWingDeploy, Math.min(1, dt * 4.5));
    this.jawOpen = THREE.MathUtils.lerp(this.jawOpen, jawOpen, Math.min(1, dt * 8.0));
    this.fireIntensity = THREE.MathUtils.lerp(this.fireIntensity, fireIntensity, Math.min(1, dt * 9.0));

    // 1. Update adaptive color palette (Bioluminescent Deep-Sea Koi-Dragon <-> Volcanic Fire-Dragon)
    this._updatePalette(time);

    // 2. Compute smooth parallel-transport Frenet frames along the 44 spine points
    const maxSeg = SPINE_SEGMENTS - 1;
    let prevUp = headUp.clone().normalize();
    for (let i = 0; i < SPINE_SEGMENTS; i++) {
      const f = this.spineFrames[i];
      f.pos.copy(spinePoints[i]);
      if (i === 0) {
        f.forward.copy(headForward).normalize();
      } else if (i < maxSeg) {
        f.forward.subVectors(spinePoints[i - 1], spinePoints[i + 1]).normalize();
      } else {
        f.forward.subVectors(spinePoints[i - 1], spinePoints[i]).normalize();
      }
      // Parallel-transport up vector to prevent twist flips
      f.right.crossVectors(f.forward, prevUp);
      if (f.right.lengthSq() < 1e-4) f.right.set(1, 0, 0);
      else f.right.normalize();
      f.up.crossVectors(f.right, f.forward).normalize();
      prevUp.copy(f.up);
      f.radius = dragonBodyRadius(i / maxSeg);
    }

    // 3. Position & orient the sculpted Drive Head at spine[0]
    this.headGroup.position.copy(headPos);
    const hRight = this._v1.crossVectors(headUp, headForward).normalize();
    const hUp = this._v2.crossVectors(headForward, hRight).normalize();
    this._mat4.makeBasis(hRight, hUp, headForward);
    this.headGroup.quaternion.setFromRotationMatrix(this._mat4);

    // Measure angular yaw turn rate for realistic whisker & hair inertia
    const turnCrossY = this._prevHeadForward.z * headForward.x - this._prevHeadForward.x * headForward.z;
    this._headTurnImpulse = THREE.MathUtils.lerp(this._headTurnImpulse, turnCrossY / Math.max(dt, 0.008), Math.min(1, dt * 6));
    this._prevHeadForward.copy(headForward);

    // Open articulated lower jaw & light up fiery inner throat
    this.jawPivot.rotation.x = 0.06 + this.jawOpen * 0.72;
    this.throatGlowMat.opacity = Math.min(0.95, this.fireIntensity * 1.15);
    this.mouthFireLight.intensity = this.fireIntensity * 18.0 * (0.85 + 0.25 * Math.sin(time * 38));

    // 4. Animate the 4 Drive Whiskers & 2,000 Head Blender Hair Strands!
    this._updateWhiskers(time, dt, speed, THREE.MathUtils.clamp(this._headTurnImpulse * 0.35, -1.2, 1.2));
    this._updateHeadHairs(time, speed, THREE.MathUtils.clamp(this._headTurnImpulse * 0.45, -1.2, 1.2));

    // 5. Deform serpentine body skin, belly scutes, dorsal fin crest, 1,000 Body Blender Hair strands, & procedural scales!
    this._updateSerpentineBodyAndScales(time, speed);
    this._updateBodyDorsalHairs(time, speed);

    // 6. Animate Fish-Dragon Fins & Clawed Limbs
    this._updateFinsAndLimbs(time, speed);

    // 7. Animate Articulated Dragon Wings!
    this._updateWings(time, dt, wingBeatSpeed, wingGlide);

    // 8. Update Volumetric Fire Breath Stream!
    this._updateFireBreath(time, dt, fireTargetDir, onFireHit);
  }

  _updatePalette(time) {
    const rb = this.realmBlend;
    // Skin / Head: Bioluminescent Jade-Teal -> Volcanic Obsidian-Crimson
    this.headMat.color.setRGB(
      THREE.MathUtils.lerp(0.11, 0.46, rb),
      THREE.MathUtils.lerp(0.66, 0.14, rb),
      THREE.MathUtils.lerp(0.63, 0.12, rb)
    );
    this.headMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.02, 0.35 + this.fireIntensity * 0.45, rb),
      THREE.MathUtils.lerp(0.22, 0.08 + this.fireIntensity * 0.12, rb),
      THREE.MathUtils.lerp(0.25, 0.02, rb)
    );

    this.bodySkinMat.color.setRGB(
      THREE.MathUtils.lerp(0.08, 0.36, rb),
      THREE.MathUtils.lerp(0.56, 0.11, rb),
      THREE.MathUtils.lerp(0.58, 0.10, rb)
    );
    this.scaleArmorMat.color.setRGB(
      THREE.MathUtils.lerp(0.16, 0.68, rb),
      THREE.MathUtils.lerp(0.78, 0.22, rb),
      THREE.MathUtils.lerp(0.73, 0.12, rb)
    );
    this.scaleArmorMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.03, 0.28 + this.fireIntensity * 0.35, rb),
      THREE.MathUtils.lerp(0.24, 0.06, rb),
      THREE.MathUtils.lerp(0.28, 0.02, rb)
    );

    // Whiskers & Fins: Luminous Aqua-Pearl -> Blazing Amber-Gold
    this.whiskerMat.color.setRGB(
      THREE.MathUtils.lerp(0.49, 1.0, rb),
      THREE.MathUtils.lerp(0.97, 0.72, rb),
      THREE.MathUtils.lerp(0.92, 0.28, rb)
    );
    this.whiskerMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.12, 0.85, rb),
      THREE.MathUtils.lerp(0.72, 0.35, rb),
      THREE.MathUtils.lerp(0.66, 0.06, rb)
    );

    this.finMat.color.setRGB(
      THREE.MathUtils.lerp(0.28, 0.96, rb),
      THREE.MathUtils.lerp(0.94, 0.38, rb),
      THREE.MathUtils.lerp(0.86, 0.14, rb)
    );
    this.finMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.09, 0.55, rb),
      THREE.MathUtils.lerp(0.52, 0.14, rb),
      THREE.MathUtils.lerp(0.56, 0.03, rb)
    );

    // Wing membranes: Translucent Abyssal Teal -> Fiery Sunset Crimson-Amber
    this.wingMembraneMat.color.setRGB(
      THREE.MathUtils.lerp(0.12, 0.76, rb),
      THREE.MathUtils.lerp(0.73, 0.20, rb),
      THREE.MathUtils.lerp(0.66, 0.10, rb)
    );
    this.wingMembraneMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.04, 0.42 + this.fireIntensity * 0.25, rb),
      THREE.MathUtils.lerp(0.30, 0.10, rb),
      THREE.MathUtils.lerp(0.34, 0.02, rb)
    );

    // Hair mane emissive tint shifts cleanly from luminous sea-jade to glowing ember-gold
    this.hairManeMat.emissive.setRGB(
      THREE.MathUtils.lerp(0.06, 0.72, rb),
      THREE.MathUtils.lerp(0.34, 0.24, rb),
      THREE.MathUtils.lerp(0.38, 0.04, rb)
    );
    this.hairManeMat.emissiveIntensity = 0.45 + 0.12 * Math.sin(time * 3.0) + this.fireIntensity * 0.35;
  }

  _updateSerpentineBodyAndScales(time, speed) {
    const rings = SPINE_SEGMENTS;
    const radSegs = this.bodyRadSegs;
    const bPos = this.bodyPositions;
    const dPos = this.dorsalFinPositions;

    // 1. Deform tubular body skin + dorsal fin ribbon + belly scutes
    for (let i = 0; i < rings; i++) {
      const f = this.spineFrames[i];
      const u = i / (rings - 1);
      const r = f.radius;
      const rVert = r * 1.08;
      const rHoriz = r * 0.96;

      for (let j = 0; j <= radSegs; j++) {
        const ang = (j / radSegs) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const idx = (i * (radSegs + 1) + j) * 3;
        bPos[idx]     = f.pos.x + f.right.x * (ca * rHoriz) + f.up.x * (sa * rVert);
        bPos[idx + 1] = f.pos.y + f.right.y * (ca * rHoriz) + f.up.y * (sa * rVert);
        bPos[idx + 2] = f.pos.z + f.right.z * (ca * rHoriz) + f.up.z * (sa * rVert);
      }

      // Dorsal fin crest ribbon waving along top ridge
      const finH = (0.38 + 0.62 * Math.sin(u * Math.PI)) * (1.0 - 0.32 * this.realmBlend) * (0.85 + 0.22 * Math.sin(u * 26));
      const finSway = Math.sin(time * (4.5 + speed * 0.18) - u * 12.0) * 0.28 * finH;
      const dBase = i * 6;
      dPos[dBase]     = f.pos.x + f.up.x * (rVert * 0.92);
      dPos[dBase + 1] = f.pos.y + f.up.y * (rVert * 0.92);
      dPos[dBase + 2] = f.pos.z + f.up.z * (rVert * 0.92);
      dPos[dBase + 3] = f.pos.x + f.up.x * (rVert + finH) + f.right.x * finSway;
      dPos[dBase + 4] = f.pos.y + f.up.y * (rVert + finH) + f.right.y * finSway;
      dPos[dBase + 5] = f.pos.z + f.up.z * (rVert + finH) + f.right.z * finSway;

      // Belly scute plate
      if (i > 0 && i < rings - 1) {
        this._mat4.makeBasis(f.right, f.up, f.forward);
        this._quat.setFromRotationMatrix(this._mat4);
        this._v1.copy(f.pos).addScaledVector(f.up, -rVert * 0.88);
        this._scaleV.set(rHoriz * 1.15, rVert * 0.45, 0.92);
        this._mat4.compose(this._v1, this._quat, this._scaleV);
        this.bellyScutes.setMatrixAt(i - 1, this._mat4);
      }
    }

    this.bodyGeo.attributes.position.needsUpdate = true;
    this.bodyGeo.computeVertexNormals();
    this.dorsalFinGeo.attributes.position.needsUpdate = true;
    this.dorsalFinGeo.computeVertexNormals();
    this.bellyScutes.instanceMatrix.needsUpdate = true;

    // 2. Update ~700 overlapping 3D Procedural Dragon Scales along the spine!
    this.scalesInstanced.visible = this.showScales;
    if (this.showScales) {
      const maxS = rings - 1;
      const nDir = this._v1;
      const tangentRight = this._v2;
      const scalePos = this._v3;
      for (let i = 0; i < this.scaleCount; i++) {
        const slot = this.scaleSlots[i];
        const fIdx = Math.min(maxS - 1, Math.floor(slot.u * maxS));
        const frac = slot.u * maxS - fIdx;
        const f0 = this.spineFrames[fIdx];
        const f1 = this.spineFrames[fIdx + 1];

        const px = f0.pos.x + (f1.pos.x - f0.pos.x) * frac;
        const py = f0.pos.y + (f1.pos.y - f0.pos.y) * frac;
        const pz = f0.pos.z + (f1.pos.z - f0.pos.z) * frac;
        const r = f0.radius + (f1.radius - f0.radius) * frac;

        const ca = Math.cos(slot.angle), sa = Math.sin(slot.angle);
        nDir.set(
          f0.right.x * ca + f0.up.x * sa,
          f0.right.y * ca + f0.up.y * sa,
          f0.right.z * ca + f0.up.z * sa
        ).normalize();

        scalePos.set(px + nDir.x * (r * 0.96), py + nDir.y * (r * 0.96), pz + nDir.z * (r * 0.96));
        tangentRight.crossVectors(f0.forward, nDir).normalize();
        this._mat4.makeBasis(tangentRight, nDir, f0.forward);
        this._quat.setFromRotationMatrix(this._mat4);

        const sc = r * 0.92 * slot.sizeMul;
        this._scaleV.set(sc, sc * 0.85, sc * 1.35);
        this._mat4.compose(scalePos, this._quat, this._scaleV);
        this.scalesInstanced.setMatrixAt(i, this._mat4);
      }
      this.scalesInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  _updateFinsAndLimbs(time, speed) {
    // Pectoral koi-dragon fins at seg 6
    const fPect = this.spineFrames[6];
    this._mat4.makeBasis(fPect.right, fPect.up, fPect.forward);
    this._quat.setFromRotationMatrix(this._mat4);
    for (const pf of this.pectoralFins) {
      pf.mesh.position.copy(fPect.pos)
        .addScaledVector(fPect.right, pf.side * fPect.radius * 0.92)
        .addScaledVector(fPect.up, -fPect.radius * 0.25);
      pf.mesh.quaternion.copy(this._quat);
      const flutter = Math.sin(time * (4.2 + speed * 0.14) + pf.side * 0.8) * (0.28 * (1.0 - this.realmBlend * 0.6));
      pf.mesh.rotateY(-pf.side * (0.55 + this.realmBlend * 0.45));
      pf.mesh.rotateZ(pf.side * (-0.22 + flutter));
    }

    // Pelvic fins at seg 22
    const fPelv = this.spineFrames[22];
    this._mat4.makeBasis(fPelv.right, fPelv.up, fPelv.forward);
    this._quat.setFromRotationMatrix(this._mat4);
    for (const vf of this.pelvicFins) {
      vf.mesh.position.copy(fPelv.pos)
        .addScaledVector(fPelv.right, vf.side * fPelv.radius * 0.88)
        .addScaledVector(fPelv.up, -fPelv.radius * 0.35);
      vf.mesh.quaternion.copy(this._quat);
      const flutter = Math.sin(time * (4.5 + speed * 0.16) - 2.2 + vf.side * 0.7) * 0.25;
      vf.mesh.rotateY(-vf.side * 0.65);
      vf.mesh.rotateZ(vf.side * (-0.30 + flutter));
    }

    // Flowing ribbon-caudal tail fin at final spine segment
    const fTail = this.spineFrames[SPINE_SEGMENTS - 1];
    this.tailFinMesh.position.copy(fTail.pos);
    this._mat4.makeBasis(fTail.right, fTail.up, fTail.forward);
    this.tailFinMesh.quaternion.setFromRotationMatrix(this._mat4);
    const tPos = this.tailFinGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const ry = this.tailFinRest[i * 3 + 1];
      const rz = this.tailFinRest[i * 3 + 2];
      const u = Math.min(1, Math.abs(rz) / 6.2);
      const wave = Math.sin(time * (5.2 + speed * 0.22) - u * 5.2) * (0.85 * u * u);
      tPos.setXYZ(i, wave, ry, rz);
    }
    tPos.needsUpdate = true;
    this.tailFinGeo.computeVertexNormals();

    // Articulated clawed dragon limbs
    for (const l of this.limbs) {
      const f = this.spineFrames[l.seg];
      l.hip.position.copy(f.pos)
        .addScaledVector(f.right, l.side * f.radius * 0.78)
        .addScaledVector(f.up, -f.radius * 0.55);
      this._mat4.makeBasis(f.right, f.up, f.forward);
      l.hip.quaternion.setFromRotationMatrix(this._mat4);
      // Tucked sleek while swimming; reaching menacingly downward during aerial fire strafes!
      const swimTuck = THREE.MathUtils.lerp(0.88, 0.22 - this.fireIntensity * 0.35, this.realmBlend);
      const padSwing = Math.sin(time * 3.4 + (l.isFront ? 0 : 2.1) + l.side) * 0.16;
      l.hip.rotateX(-swimTuck + padSwing);
      l.hip.rotateZ(l.side * 0.25);
      l.knee.rotation.x = 0.65 + (1.0 - this.realmBlend) * 0.55;
    }
  }

  _updateWings(time, dt, wingBeatSpeed, wingGlide) {
    // Anchor wings to upper thoracic spine (seg 6)
    const f = this.spineFrames[6];
    this.wingsRoot.position.copy(f.pos);
    this._mat4.makeBasis(f.right, f.up, f.forward);
    this.wingsRoot.quaternion.setFromRotationMatrix(this._mat4);

    // Advance wingbeat phase smoothly
    const beatHz = Math.max(0.25, wingBeatSpeed || 1.15);
    this._wingFlapPhase += dt * beatHz * Math.PI * 2 * (1.0 - wingGlide * 0.78);

    const deploy = this.wingDeploy;
    const flapSin = Math.sin(this._wingFlapPhase);
    const flapCos = Math.cos(this._wingFlapPhase);

    // Compute wing root world->local for membrane vertices
    this.wingsRoot.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(this.wingsRoot.matrixWorld).invert();
    const wp = new THREE.Vector3();

    for (const w of this.wings) {
      const s = w.side;
      // When folded underwater (deploy ~ 0.15): wings sweep cleanly backward along the flanks like sleek manta hydrofoils!
      // When deployed in sky (deploy ~ 1.0): full powerful 24 m dragon wingbeats!
      const sweepBack = THREE.MathUtils.lerp(-1.28, -0.14 + flapCos * 0.16, deploy);
      const flapAmp = THREE.MathUtils.lerp(0.14, 0.72 * (1.0 - wingGlide * 0.72), deploy);
      const dihedral = THREE.MathUtils.lerp(-0.18, 0.14 + flapSin * flapAmp, deploy);

      w.humerusPivot.rotation.set(
        flapCos * 0.18 * deploy,
        s * sweepBack,
        s * dihedral
      );

      // Elbow bends gracefully on upstroke & folds sharply when tucked
      const elbowBend = THREE.MathUtils.lerp(-1.55, -0.18 - Math.max(0, flapSin) * 0.36 * (1.0 - wingGlide * 0.6), deploy);
      const elbowPitch = THREE.MathUtils.lerp(0.15, -flapCos * 0.24 * (1.0 - wingGlide * 0.6), deploy);
      w.elbowPivot.rotation.set(
        elbowPitch,
        s * elbowBend,
        s * (flapSin * 0.28 * deploy * (1.0 - wingGlide * 0.7))
      );

      // Wrist + finger fan spread smoothly with deploy
      w.wristPivot.rotation.set(
        -flapCos * 0.22 * deploy,
        s * THREE.MathUtils.lerp(-0.85, 0.08, deploy),
        s * (-flapCos * 0.34 * deploy * (1.0 - wingGlide * 0.65))
      );
      for (let i = 0; i < w.fingerTips.length; i++) {
        const ft = w.fingerTips[i];
        const fanAngle = THREE.MathUtils.lerp(-1.42, ft.baseAngle, deploy);
        ft.pivot.rotation.y = fanAngle * s;
      }

      // Refresh world matrices & skin the wing membrane directly to skeletal joints!
      w.shoulder.updateMatrixWorld(true);
      const writeLocalPt = (slot, obj) => {
        obj.getWorldPosition(wp).applyMatrix4(invRoot);
        w.memPos[slot * 3] = wp.x;
        w.memPos[slot * 3 + 1] = wp.y;
        w.memPos[slot * 3 + 2] = wp.z;
      };
      writeLocalPt(0, w.shoulder);
      writeLocalPt(1, w.elbowPivot);
      writeLocalPt(2, w.wristPivot);
      writeLocalPt(3, w.fingerTips[0].tip);
      writeLocalPt(4, w.fingerTips[1].tip);
      writeLocalPt(5, w.fingerTips[2].tip);
      writeLocalPt(6, w.fingerTips[3].tip);

      // Flank anchor points along torso behind shoulder
      w.memPos[7 * 3] = 0.55 * s; w.memPos[7 * 3 + 1] = 0.08;  w.memPos[7 * 3 + 2] = -2.4;
      w.memPos[8 * 3] = 0.48 * s; w.memPos[8 * 3 + 1] = -0.05; w.memPos[8 * 3 + 2] = -5.6;

      w.memGeo.attributes.position.needsUpdate = true;
      w.memGeo.computeVertexNormals();
    }
  }

  _updateFireBreath(time, dt, fireTargetDir, onFireHit) {
    // Compute world-space mouth nozzle origin & aim direction
    this.headGroup.updateMatrixWorld(true);
    this.lastFireOrigin.set(0, -0.14, 2.55).applyMatrix4(this.headGroup.matrixWorld);
    if (fireTargetDir && fireTargetDir.lengthSq() > 0.01) {
      this.lastFireDir.copy(fireTargetDir).normalize();
    } else {
      this.lastFireDir.set(0, -0.22, 1.0).transformDirection(this.headGroup.matrixWorld).normalize();
    }

    // Spawn new roaring flames & sparks while breathing fire!
    if (this.fireIntensity > 0.08) {
      const spawns = Math.ceil(this.fireIntensity * 11);
      for (let s = 0; s < spawns; s++) {
        const fl = this.flames[this._flameCursor];
        this._flameCursor = (this._flameCursor + 1) % this.flames.length;
        fl.active = true;
        fl.age = 0;
        fl.life = 0.58 + Math.random() * 0.42;
        fl.pos.copy(this.lastFireOrigin);
        const spread = 0.14;
        const speed = 44 + Math.random() * 20;
        fl.vel.set(
          (this.lastFireDir.x + (Math.random() - 0.5) * spread) * speed,
          (this.lastFireDir.y + (Math.random() - 0.5) * spread) * speed,
          (this.lastFireDir.z + (Math.random() - 0.5) * spread) * speed
        );
        fl.size = 0.52 + Math.random() * 0.45;
      }

      const emberSpawns = Math.ceil(this.fireIntensity * 7);
      for (let s = 0; s < emberSpawns; s++) {
        const em = this.embers[this._emberCursor];
        this._emberCursor = (this._emberCursor + 1) % this.embers.length;
        em.active = true;
        em.age = 0;
        em.life = 0.8 + Math.random() * 0.7;
        em.pos.copy(this.lastFireOrigin);
        const speed = 50 + Math.random() * 26;
        em.vel.set(
          (this.lastFireDir.x + (Math.random() - 0.5) * 0.28) * speed,
          (this.lastFireDir.y + (Math.random() - 0.5) * 0.28) * speed,
          (this.lastFireDir.z + (Math.random() - 0.5) * 0.28) * speed
        );
      }
    }

    const col = new THREE.Color();
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    const upY = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < this.flames.length; i++) {
      const fl = this.flames[i];
      if (!fl.active) {
        this.flameMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      fl.age += dt;
      if (fl.age >= fl.life) {
        fl.active = false;
        this.flameMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      fl.pos.addScaledVector(fl.vel, dt);
      fl.vel.multiplyScalar(1.0 - dt * 1.35);
      fl.vel.y += 5.5 * dt; // buoyant thermal swirl

      // Hit coastal bridge deck (y ~ 11.4, |x| < 11) or ocean surface (y <= 0.3)
      if (fl.pos.y <= 11.8 && Math.abs(fl.pos.x) <= 12.5 && fl.pos.y >= 10.2) {
        fl.pos.y = 11.8;
        fl.vel.y = Math.abs(fl.vel.y) * 0.28 + 3.2;
        fl.vel.x += (Math.random() - 0.5) * 14;
        if (onFireHit) onFireHit(fl.pos);
      } else if (fl.pos.y <= 0.3) {
        fl.pos.y = 0.3;
        fl.vel.y = 4.5;
      }

      const t = fl.age / fl.life;
      const radius = fl.size * (0.65 + t * 4.4) * (1.0 - t * 0.35);
      this._quat.setFromAxisAngle(upY, fl.spin + fl.age * 4.5);
      this._scaleV.set(radius, radius * 0.9, radius * 1.15);
      this._mat4.compose(fl.pos, this._quat, this._scaleV);
      this.flameMesh.setMatrixAt(i, this._mat4);

      // Temperature color ramp: white-hot -> blazing yellow -> orange -> crimson ember
      if (t < 0.22) col.setRGB(1.0, 0.96, 0.78);
      else if (t < 0.55) col.setRGB(1.0, 0.62 - (t - 0.22) * 0.9, 0.08);
      else col.setRGB(0.85 * (1.0 - (t - 0.55) * 1.6), 0.14 * (1.0 - t), 0.02);
      this.flameMesh.setColorAt(i, col);
    }
    this.flameMesh.instanceMatrix.needsUpdate = true;
    if (this.flameMesh.instanceColor) this.flameMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < this.embers.length; i++) {
      const em = this.embers[i];
      if (!em.active) {
        this.emberMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      em.age += dt;
      if (em.age >= em.life) {
        em.active = false;
        this.emberMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      em.pos.addScaledVector(em.vel, dt);
      em.vel.y -= 10.0 * dt;
      const t = em.age / em.life;
      const sc = 1.0 - t * 0.75;
      this._v1.copy(em.vel).normalize();
      this._quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this._v1);
      this._scaleV.set(sc, sc, sc * 1.6);
      this._mat4.compose(em.pos, this._quat, this._scaleV);
      this.emberMesh.setMatrixAt(i, this._mat4);
    }
    this.emberMesh.instanceMatrix.needsUpdate = true;
  }
}
