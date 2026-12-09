import * as THREE from 'three';
import { makeHazardTexture, makeGlowSprite, makeWakeTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const TMP_A = new THREE.Vector3(), TMP_B = new THREE.Vector3(), TMP_C = new THREE.Vector3(), TMP_D = new THREE.Vector3();
const ZAXIS = new THREE.Vector3(0, 0, 1);

export function radiusAt(t) {
  return 0.62
    + 1.45 * Math.exp(-Math.pow((t - 0.38) / 0.33, 2))
    + 0.35 * Math.exp(-Math.pow((t - 0.78) / 0.15, 2))
    - 0.30 * Math.exp(-Math.pow(t / 0.16, 2));
}

export function buildMecha() {
  const group = new THREE.Group();
  const SEG = 1.92;
  const N = 44;

  // ── Materials ─────────────────────────────────────────────
  const hazardTex = makeHazardTexture();
  const hullMat   = new THREE.MeshStandardMaterial({ color: 0x363d45, metalness: 0.88, roughness: 0.42 });
  const plateMat  = new THREE.MeshStandardMaterial({ color: 0x59636d, metalness: 0.78, roughness: 0.50 });
  const plateMat2 = new THREE.MeshStandardMaterial({ color: 0x707a84, metalness: 0.72, roughness: 0.55 });
  const darkMat   = new THREE.MeshStandardMaterial({ color: 0x1b1f25, metalness: 0.62, roughness: 0.58 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.92, roughness: 0.28 });
  const rodMat    = new THREE.MeshStandardMaterial({ color: 0xd7dde4, metalness: 0.98, roughness: 0.12 });
  const brassMat  = new THREE.MeshStandardMaterial({ color: 0x8d6b34, metalness: 0.92, roughness: 0.35 });
  const ceramicMat= new THREE.MeshStandardMaterial({ color: 0xd9d5c9, metalness: 0.15, roughness: 0.55 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, metalness: 0.55, roughness: 0.5 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x101216, metalness: 0.05, roughness: 0.95 });
  const glowCyan  = new THREE.MeshStandardMaterial({ color: 0x062622, emissive: 0x37f5e6, emissiveIntensity: 2.6 });
  const glowAmber = new THREE.MeshStandardMaterial({ color: 0x2a1a06, emissive: 0xffb454, emissiveIntensity: 2.3 });
  const eyeGlass  = new THREE.MeshStandardMaterial({ color: 0x061014, emissive: 0x18f0dc, emissiveIntensity: 1.7, metalness: 0.9, roughness: 0.08 });
  const xrayMats  = [hullMat, plateMat, plateMat2, darkMat, brassMat, hazardMat, ceramicMat, barrelMat];
  const allMats   = [...xrayMats, rodMat, rubberMat, glowCyan, glowAmber, eyeGlass];

  // ── Registries ────────────────────────────────────────────
  const explodables = [];   // {obj, base, off}
  const pistons     = [];   // live hydraulic rams
  const labelAnchors= [];   // {obj, title, sub}
  const glowSprites = [];

  function regExplode(obj, offX, offY, offZ) {
    explodables.push({ obj, base: obj.position.clone(), off: new THREE.Vector3(offX, offY, offZ) });
  }

  function makePiston(objA, objB, opts = {}) {
    const s = opts.scale ?? 1;
    const g = new THREE.Group();
    const rB = 0.145 * s, rR = 0.082 * s;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rB, rB * 1.12, 1, 12), barrelMat);
    barrel.geometry.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(rB * 1.22, rB * 1.22, 0.16 * s, 12), brassMat);
    collar.geometry.rotateX(Math.PI / 2);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(rR, rR, 1, 10), rodMat);
    rod.geometry.rotateX(Math.PI / 2);
    const clevisA = new THREE.Mesh(new THREE.BoxGeometry(0.34 * s, 0.30 * s, 0.30 * s), darkMat);
    const clevisB = new THREE.Mesh(new THREE.BoxGeometry(0.30 * s, 0.26 * s, 0.26 * s), darkMat);
    const pinGeo = new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.5 * s, 10);
    pinGeo.rotateZ(Math.PI / 2);
    const pinA = new THREE.Mesh(pinGeo, brassMat);
    const pinB = new THREE.Mesh(pinGeo.clone(), brassMat);
    barrel.castShadow = true;
    g.add(barrel, collar, rod, clevisA, clevisB, pinA, pinB);
    group.add(g);
    pistons.push({ group: g, barrel, collar, rod, clevisA, clevisB, pinA, pinB, objA, objB, d0: null, stroke: 0 });
  }

  // ── Spine kinematics ──────────────────────────────────────
  const motion = { speed: 1.05, amp: 1.1 };
  function spinePoint(t, time, out) {
    const phase = time * motion.speed;
    const sway  = Math.sin(t * 2.55 - phase) * motion.amp * (0.35 + 0.75 * t);
    const sway2 = Math.sin(t * 5.1 - phase * 1.6 + 1.2) * motion.amp * 0.16;
    const z = THREE.MathUtils.lerp(40, -9, t);
    const y = -2.4 + Math.pow(t, 1.72) * 30.2 + Math.sin(t * Math.PI * 0.9) * 1.1;
    return (out || new THREE.Vector3()).set(sway + sway2, y, z);
  }
  const EPS = 0.012;
  const _p = new THREE.Vector3(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
  const _tan = new THREE.Vector3(), _side = new THREE.Vector3(), _up = new THREE.Vector3();
  const _m = new THREE.Matrix4();

  function frameAt(t, time, outPos, outQuat) {
    spinePoint(t, time, _p);
    spinePoint(Math.min(t + EPS, 1), time, _pa);
    spinePoint(Math.max(t - EPS, 0), time, _pb);
    _tan.subVectors(_pa, _pb).normalize();
    _side.crossVectors(UP, _tan);
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0); else _side.normalize();
    _up.crossVectors(_tan, _side).normalize();
    _m.makeBasis(_side, _up, _tan);
    outPos.copy(_p);
    outQuat.setFromRotationMatrix(_m);
  }

  // ── Build body segments ───────────────────────────────────
  const segments = [];
  const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8);
  boltGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const r = radiusAt(t);
    const seg = new THREE.Group();
    seg.userData.t = t;

    // vertebra core
    const vert = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.70, r * 0.78, SEG * 0.94, 12), hullMat);
    vert.geometry.rotateX(Math.PI / 2);
    vert.castShadow = true;
    seg.add(vert);
    // vertebra ring glyph (fixture band)
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.74, r * 0.075, 8, 18), darkMat);
    band.position.z = SEG * 0.30;
    seg.add(band);

    // dorsal armour rib (2 stacked plates)
    const dorsal = new THREE.Mesh(new THREE.BoxGeometry(r * 1.14, r * 0.24, SEG * 0.78), plateMat);
    dorsal.position.set(0, r * 0.66, 0);
    dorsal.castShadow = true;
    seg.add(dorsal);
    regExplode(dorsal, 0, r * 1.5 + 0.6, 0);
    const dorsalCap = new THREE.Mesh(new THREE.BoxGeometry(r * 0.62, r * 0.16, SEG * 0.5), plateMat2);
    dorsalCap.position.set(0, r * 0.83, -SEG * 0.04);
    seg.add(dorsalCap);
    regExplode(dorsalCap, 0, r * 1.5 + 1.3, 0);

    // side armour plates + optional hazard chevron
    for (const s of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(r * 0.30, r * 0.92, SEG * 0.84), s < 0 ? plateMat : plateMat2);
      plate.position.set(s * r * 0.80, r * 0.04, 0);
      plate.rotation.z = -s * 0.16;
      plate.castShadow = true;
      seg.add(plate);
      regExplode(plate, s * (r * 1.5 + 1.2), 0, 0);

      if (i % 5 === 2) {
        const hz = new THREE.Mesh(new THREE.BoxGeometry(0.05, r * 0.34, SEG * 0.5), hazardMat);
        hz.position.set(s * (r * 0.80 + r * 0.17), r * 0.1, 0);
        hz.rotation.z = -s * 0.16;
        seg.add(hz);
        regExplode(hz, s * (r * 1.5 + 1.9), 0, 0);
      }
      // bolt circle on every 4th segment
      if (i % 4 === 1) {
        for (const by of [-0.30, 0.30]) for (const bz of [-0.55, 0.55]) {
          const bolt = new THREE.Mesh(boltGeo, brassMat);
          bolt.position.set(s * (r * 0.80 + r * 0.17), r * 0.04 + by * r, bz * SEG * 0.72);
          seg.add(bolt);
          regExplode(bolt, s * (r * 1.5 + 2.6), 0, 0);
        }
      }
      // lateral spikes on mid-body
      if (i % 3 === 0 && t > 0.14 && t < 0.72) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16, r * 1.25, 7), darkMat);
        spike.geometry.rotateZ(-s * Math.PI / 2);
        spike.position.set(s * (r * 0.95), r * 0.22, -SEG * 0.18);
        spike.rotation.y = s * 0.35;
        seg.add(spike);
        regExplode(spike, s * (r * 1.5 + 0.9), r * 0.6, 0);
      }
    }

    // belly keel plate
    const keel = new THREE.Mesh(new THREE.BoxGeometry(r * 0.84, r * 0.17, SEG * 0.62), darkMat);
    keel.position.set(0, -r * 0.62, 0);
    seg.add(keel);
    regExplode(keel, 0, -(r * 1.5 + 0.8), 0);

    // swept blade fins along the shoulder / neck
    if (i % 2 === 0 && t > 0.46 && t < 0.92) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, r * 2.15, SEG * 0.40), plateMat2);
      fin.position.set(0, r * 0.78, -SEG * 0.28);
      fin.rotation.x = -0.48;
      fin.castShadow = true;
      seg.add(fin);
      regExplode(fin, 0, r * 1.5 + 0.6, -0.8);
    }

    // piston anchors — crossed X-frame pins above/below the flank rail
    for (const s of [-1, 1]) {
      const pre = s < 0 ? 'pinPort' : 'pinStbd';
      const lo = new THREE.Object3D(); lo.position.set(s * (r * 0.72 + 0.58), -r * 0.62, 0); seg.add(lo);
      const hi = new THREE.Object3D(); hi.position.set(s * (r * 0.72 + 0.66),  r * 0.62, 0); seg.add(hi);
      seg.userData[pre + 'Lo'] = lo;
      seg.userData[pre + 'Hi'] = hi;
    }

    group.add(seg);
    segments.push(seg);
  }

  // spawn inter-segment flank pistons — alternating crossed X-lattice
  for (let i = 0, k = 0; i + 6 < N; i += 4, k++) {
    const flip = k % 2 === 1;
    for (const key of ['pinPort', 'pinStbd']) {
      const a = segments[i].userData[key + (flip ? 'Hi' : 'Lo')];
      const b = segments[i + 6].userData[key + (flip ? 'Lo' : 'Hi')];
      makePiston(a, b, { scale: 1.3 });
    }
  }

  // ── Head (primary skull) ──────────────────────────────────
  const head = new THREE.Group();
  const skull = new THREE.Group();
  head.add(skull);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.58, 2.72), plateMat);
  cranium.position.set(0, 0.28, 0.12);
  cranium.castShadow = true;
  skull.add(cranium);
  regExplode(cranium, 0, 1.0, 0);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.46, 1.25), darkMat);
  brow.position.set(0, 1.02, 1.02);
  brow.rotation.x = -0.24;
  skull.add(brow);
  regExplode(brow, 0, 1.7, 0.9);

  const prowHorn = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.7, 6), darkMat);
  prowHorn.geometry.rotateX(-Math.PI / 2 - 0.32);
  prowHorn.position.set(0, 0.32, 2.35);
  skull.add(prowHorn);
  regExplode(prowHorn, 0, 0.6, 1.8);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.88, 1.5, 10), hullMat);
  snout.geometry.rotateX(Math.PI / 2);
  snout.position.set(0, 0.1, 1.72);
  snout.castShadow = true;
  skull.add(snout);
  regExplode(snout, 0, -0.4, 1.5);

  // turbine-optic eye stack
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 0.42, 1.58);
  skull.add(eyeGroup);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.17, 12, 28), brassMat);
  eyeGroup.add(eyeRing);
  regExplode(eyeRing, 0, 0, 1.35);
  const eyeBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.26, 24), darkMat);
  eyeBarrel.geometry.rotateX(Math.PI / 2);
  eyeGroup.add(eyeBarrel);
  regExplode(eyeBarrel, 0, 0, 0.75);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.315, 24), eyeGlass);
  iris.position.z = 0.145;
  eyeGroup.add(iris);
  const blades = new THREE.Group();
  for (let b = 0; b < 5; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.02), darkMat);
    blade.position.y = 0.15;
    const holder = new THREE.Group();
    holder.add(blade);
    holder.rotation.z = (b / 5) * Math.PI * 2;
    blades.add(holder);
  }
  blades.position.z = 0.155;
  eyeGroup.add(blades);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 10), brassMat);
  hub.geometry.rotateX(Math.PI / 2);
  hub.position.z = 0.18;
  eyeGroup.add(hub);
  regExplode(hub, 0, 0, 2.0);

  const eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowSprite(), color: 0x5ff7e8, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, opacity: 0.85,
  }));
  eyeGlow.position.set(0, 0.42, 1.78);
  eyeGlow.scale.setScalar(2.6);
  skull.add(eyeGlow);
  glowSprites.push(eyeGlow.material);

  // cheek armour + sensor pods
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.14, 2.0), s < 0 ? plateMat : plateMat2);
    cheek.position.set(s * 1.18, -0.02, 0.28);
    cheek.rotation.x = 0.06;
    skull.add(cheek);
    regExplode(cheek, s * 1.7, 0, 0);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.34, 10), darkMat);
    pod.geometry.rotateZ(Math.PI / 2);
    pod.position.set(s * 1.4, 0.42, -0.42);
    skull.add(pod);
    regExplode(pod, s * 2.3, 0.4, 0);
    const podDot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), glowCyan);
    podDot.position.set(s * 1.575, 0.42, -0.42);
    podDot.rotation.y = s * Math.PI / 2;
    skull.add(podDot);
    // cyan skull seam
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 1.7), glowCyan);
    seam.position.set(s * 1.185, 0.62, 0.15);
    skull.add(seam);
    // antenna whiskers — thin, angled down-forward
    const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.035, 1.65, 6), rodMat);
    whisker.position.set(s * 0.95, -0.35, 2.15);
    whisker.rotation.x = 1.05;
    whisker.rotation.z = s * 0.28;
    skull.add(whisker);
  }

  // crest fins
  for (let c = 0; c < 3; c++) {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62 - c * 0.13, 0.5 - c * 0.1), darkMat);
    crest.position.set(0, 1.22 + c * 0.16, -0.25 - c * 0.55);
    crest.rotation.x = -0.28 - c * 0.12;
    skull.add(crest);
    regExplode(crest, 0, 1.9 + c * 0.5, -0.4 - c * 0.4);
  }

  // upper fangs (fixed)
  for (const s of [-1, 1]) for (const fz of [1.05, 1.55]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 6), ceramicMat);
    fang.geometry.rotateX(Math.PI);
    fang.position.set(s * 0.52, -0.52, fz);
    skull.add(fang);
  }

  // ── Jaw group (articulated mandible gripper) ──
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.62, 0.55);
  head.add(jaw);
  const jawBox = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.5, 2.55), hullMat);
  jawBox.position.set(0, -0.28, 0.88);
  jawBox.castShadow = true;
  jaw.add(jawBox);
  regExplode(jawBox, 0, -1.5, 0.4);
  const chin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 1.0), darkMat);
  chin.position.set(0, -0.56, 1.35);
  jaw.add(chin);
  regExplode(chin, 0, -2.1, 0.6);
  // lower teeth — two staggered rows
  for (let ti = 0; ti < 6; ti++) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 6), ceramicMat);
    fang.position.set(ti % 2 ? 0.34 : -0.34, 0.02, 0.05 + ti * 0.36);
    jaw.add(fang);
  }
  const fangCenter = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 6), ceramicMat);
  fangCenter.position.set(0, 0.04, 2.02);
  jaw.add(fangCenter);
  // mandible pincers at the tip (the crushing gripper)
  for (const s of [-1, 1]) {
    const hook = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.85, 6), brassMat);
    hook.position.set(s * 0.62, 0.16, 2.18);
    hook.rotation.x = -0.9;
    hook.rotation.z = s * 0.35;
    jaw.add(hook);
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.16), darkMat);
    prong.position.set(s * 0.30, 0.24, 1.98);
    prong.rotation.z = -s * 0.32;
    jaw.add(prong);
  }

  // neck collar bridging spine → skull
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.22, 10, 22), darkMat);
  collar.position.set(0, 0, -1.55);
  skull.add(collar);

  // jaw actuator anchors → live pistons
  for (const s of [-1, 1]) {
    const aAnchor = new THREE.Object3D(); aAnchor.position.set(s * 0.92, 0.02, -0.28); skull.add(aAnchor);
    const bAnchor = new THREE.Object3D(); bAnchor.position.set(s * 0.80, 0.16, 0.85);  jaw.add(bAnchor);
    makePiston(aAnchor, bAnchor, { scale: 0.72 });
  }

  // ── AKS auxiliary seeker heads ────────────────────────────
  const auxHeads = [];
  function makeAuxHead(mountT, side, phase) {
    const g = new THREE.Group();
    const neck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.37, 1.75, 9), hullMat);
    neck1.position.set(0, -0.8, 0.12);
    neck1.rotation.x = 0.14;
    neck1.castShadow = true;
    g.add(neck1);
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.07, 8, 14), brassMat);
    neckRing.rotation.x = Math.PI / 2 + 0.14;
    neckRing.position.set(0, -0.06, 0.0);
    g.add(neckRing);
    const neck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 1.4, 9), darkMat);
    neck2.position.set(0, -1.9, 0.36);
    neck2.rotation.x = 0.30;
    g.add(neck2);

    const ah = new THREE.Group();
    ah.position.set(0, -2.82, 0.66);
    g.add(ah);
    const skullA = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.82, 1.52), plateMat);
    skullA.castShadow = true;
    ah.add(skullA);
    regExplode(skullA, 0, 0.9, 0);
    const snoutA = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.85, 8), hullMat);
    snoutA.geometry.rotateX(Math.PI / 2);
    snoutA.position.set(0, -0.02, 1.0);
    ah.add(snoutA);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.085, 8, 18), brassMat);
    ringA.position.set(0, 0.08, 0.78);
    ah.add(ringA);
    const irisA = new THREE.Mesh(new THREE.CircleGeometry(0.155, 16), glowAmber);
    irisA.position.set(0, 0.08, 0.79);
    ah.add(irisA);
    const jawA = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 1.1), darkMat);
    jawA.position.set(0, -0.5, 0.35);
    ah.add(jawA);
    for (let tf = 0; tf < 3; tf++) {
      const fangA = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 5), ceramicMat);
      fangA.position.set(tf % 2 ? 0.18 : -0.18, -0.36, 0.35 + tf * 0.3);
      ah.add(fangA);
    }
    for (const s of [-1, 1]) {
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 1.0, 5), rodMat);
      needle.position.set(s * 0.42, -0.28, 1.1);
      needle.rotation.x = 1.0;
      needle.rotation.z = s * 0.3;
      ah.add(needle);
    }
    const glowA = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowSprite('rgba(255,220,150,1)', 'rgba(255,180,84,0)'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8,
    }));
    glowA.position.set(0, 0.08, 0.86);
    glowA.scale.setScalar(1.35);
    ah.add(glowA);
    glowSprites.push(glowA.material);

    // anchors for neck pistons — done after mount segment known
    const bAnchor = new THREE.Object3D();
    bAnchor.position.set(side * 0.24, -1.55, 0.2);
    g.add(bAnchor);

    group.add(g);
    auxHeads.push({ group: g, ah, mountT, side, phase, jawA, bAnchor });
    return g;
  }
  makeAuxHead(0.60, -1, 0.0);  // port seeker
  makeAuxHead(0.72, +1, 2.1);  // starboard seeker
  // body anchors for neck pistons
  for (const aux of auxHeads) {
    const idx = Math.round(aux.mountT * (N - 1));
    const aAnchor = new THREE.Object3D();
    const r = radiusAt(aux.mountT);
    aAnchor.position.set(aux.side * (r * 0.72 + 0.30), -r * 0.30, SEG * 0.2);
    segments[idx].add(aAnchor);
    makePiston(aAnchor, aux.bAnchor, { scale: 0.6 });
  }

  // ── Tail fluke (mine-plough) ──────────────────────────────
  const tailFin = new THREE.Group();
  for (const s of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 1.35), plateMat2);
    fluke.position.set(s * 0.9, 0.1, 0);
    fluke.rotation.z = s * 0.62;
    fluke.rotation.y = s * 0.22;
    fluke.castShadow = true;
    tailFin.add(fluke);
    regExplode(fluke, s * 1.6, 0.8, 0);
  }
  const tailSpike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 6), darkMat);
  tailSpike.geometry.rotateX(-Math.PI / 2);
  tailSpike.position.set(0, 0, -1.15);
  tailFin.add(tailSpike);

  group.add(head);
  group.add(tailFin);

  // ── Water-entry wake ──────────────────────────────────────
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 15),
    new THREE.MeshBasicMaterial({ map: makeWakeTexture(), transparent: true, depthWrite: false, opacity: 0.85 })
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.y = -0.42;
  wake.renderOrder = 2;
  group.add(wake);

  // ── Label anchors ─────────────────────────────────────────
  function addLabel(parent, x, y, z, title, sub) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    labelAnchors.push({ obj: o, title, sub });
  }
  addLabel(skull, 0, 0.42, 2.15, 'TURBINE-OPTIC', 'primary FLIR · G2.5 balanced');
  addLabel(segments[22], 0, radiusAt(22 / (N - 1)) * 1.35, 0, 'NERA DORSAL RIB', 'sacrificial RHA 480');
  addLabel(segments[15], (radiusAt(15 / (N - 1)) * 0.72 + 0.62), 1.35, 0, 'LIFT RAM ×12', '420 bar · ±120 mm stroke');
  addLabel(segments[27], -(radiusAt(27 / (N - 1)) * 0.72 + 0.62), 1.0, 0, 'CLEVIS + HEIM Ø30', 'floating pin mount');
  addLabel(jaw, 0, -0.62, 2.1, 'MANDIBLE GRIPPER', 'HYDREX-9 · 38 t clamp');
  addLabel(auxHeads[0].ah, 0, 0.75, 0.35, 'AKS SEEKER · PORT', 'EW / FLIR · independent');
  addLabel(tailFin, 0, 1.15, 0, 'TALON FLUKE', 'mine-plough · counterflood');

  // ── Eye point light ───────────────────────────────────────
  const eyeLight = new THREE.PointLight(0x3ff5e2, 26, 22, 2);
  eyeLight.position.set(0, 0.4, 2.4);
  skull.add(eyeLight);

  // ── Piston update ─────────────────────────────────────────
  const _dir = new THREE.Vector3();
  function updatePistons() {
    let strokeSum = 0, strokeN = 0;
    for (const p of pistons) {
      p.objA.getWorldPosition(TMP_A);
      p.objB.getWorldPosition(TMP_B);
      const d = TMP_A.distanceTo(TMP_B);
      if (p.d0 === null) p.d0 = d;
      p.stroke = d - p.d0;
      strokeSum += Math.abs(p.stroke); strokeN++;
      _dir.subVectors(TMP_B, TMP_A).normalize();
      p.group.position.copy(TMP_A);
      p.group.quaternion.setFromUnitVectors(ZAXIS, _dir);
      // constant-length barrel, rod slides through the collar — stroke is visible
      const bLen = p.d0 * 0.58, rLen = p.d0 * 0.62;
      p.barrel.position.set(0, 0, bLen / 2);
      p.barrel.scale.set(1, 1, bLen);
      p.rod.position.set(0, 0, d - rLen / 2);
      p.rod.scale.set(1, 1, rLen);
      p.collar.position.set(0, 0, bLen);
      p.clevisA.position.set(0, 0, 0);
      p.clevisB.position.set(0, 0, d);
      p.pinA.position.set(0, 0, 0);
      p.pinB.position.set(0, 0, d);
    }
    return strokeN ? strokeSum / strokeN : 0;
  }

  // ── Per-frame update ──────────────────────────────────────
  const _pos = new THREE.Vector3(), _quat = new THREE.Quaternion();
  const _jawQ0 = new THREE.Quaternion();
  const state = { strokeAvg: 0, jawDeg: 0, gait: 0 };

  function update(dt, time) {
    // place segments along the live spine curve
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      frameAt(t, time, _pos, _quat);
      segments[i].position.copy(_pos);
      segments[i].quaternion.copy(_quat);
    }
    // head rides the spine tip
    frameAt(1, time, _pos, _quat);
    head.position.copy(_pos);
    head.quaternion.copy(_quat);

    // jaw articulation — breathing with the gait cycle
    const phase = time * motion.speed;
    const jawOpen = 0.10 + 0.13 * (0.5 + 0.5 * Math.sin(phase * 2.0 + 0.8));
    jaw.rotation.x = jawOpen;
    state.jawDeg = THREE.MathUtils.radToDeg(jawOpen);

    // eye turbine spin
    blades.rotation.z -= dt * 3.1;

    // auxiliary seeker neck sway
    for (const aux of auxHeads) {
      spinePoint(aux.mountT, time, TMP_C);
      const r = radiusAt(aux.mountT);
      const sway = Math.sin(time * motion.speed * 1.35 + aux.phase) * motion.amp * 0.42;
      const lift = Math.cos(time * motion.speed * 0.9 + aux.phase * 1.7) * 0.35;
      aux.group.position.set(TMP_C.x + aux.side * (r * 0.82 + 0.22), TMP_C.y - r * 0.18, TMP_C.z + 0.25);
      aux.group.rotation.set(0.1 + lift * 0.18, -aux.side * 0.22, aux.side * (0.52 + sway * 0.22));
      aux.jawA.position.y = -0.5 - 0.05 * Math.sin(time * motion.speed * 2.2 + aux.phase);
    }

    // tail fluke trails the spine base
    frameAt(0, time, _pos, _quat);
    tailFin.position.copy(_pos);
    tailFin.quaternion.copy(_quat);

    // wake follows spine entry point
    spinePoint(0.085, time, TMP_D);
    wake.position.set(TMP_D.x, -0.42, TMP_D.z);
    const wp = 1 + 0.16 * Math.sin(phase * 1.5);
    wake.scale.set(wp, wp, 1);
    wake.material.opacity = 0.62 + 0.25 * (0.5 + 0.5 * Math.sin(phase * 1.5 + 0.6));

    // world matrices, then pistons (they read anchor world positions)
    group.updateMatrixWorld(true);
    state.strokeAvg = updatePistons();
    state.gait = time;

    // glow pulse
    const pulse = 0.62 + 0.33 * (0.5 + 0.5 * Math.sin(time * 2.3));
    for (const m of glowSprites) m.opacity = pulse;
  }

  // ── Modes ─────────────────────────────────────────────────
  let explodeK = 0;
  function setExplode(k) {
    explodeK = k;
    for (const e of explodables) {
      e.obj.position.set(
        e.base.x + e.off.x * k,
        e.base.y + e.off.y * k,
        e.base.z + e.off.z * k
      );
    }
  }

  function setXray(on) {
    for (const m of xrayMats) {
      m.transparent = on;
      m.opacity = on ? 0.16 : 1.0;
      m.depthWrite = !on;
      m.needsUpdate = true;
    }
  }

  let wireOn = false;
  function setWireframe(on) {
    wireOn = on;
    for (const m of allMats) m.wireframe = on;
  }

  return {
    group, update, setExplode, setXray, setWireframe,
    labelAnchors, state, motion,
    get explodeK() { return explodeK; },
  };
}
