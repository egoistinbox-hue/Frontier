// MechLeviathanRig.js — Configurable Flat-Color Mechanical Sand-Worm Leviathan
// Supports Small Hunters, Colossal Long Arching Leviathans (185m+), and Canyon-Wrapped Guardians,
// complete with 4-petal hydraulic jaws, corner fangs, digging claws, spinning drill tail,
// AND 4 armored face-mounted floodlight headlights with volumetric dust beams!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

export const LEVIATHAN_THEMES = {
  desertBrass: {
    label: 'Desert Rust & Brass',
    armorMain: 0xb86b35,
    armorDark: 0x3b2c26,
    armorAccent: 0xd99b43,
    bellyRib: 0x6b3a3a,
    hydraulic: 0x545d66,
    fang: 0xf2dfc0,
    claw: 0xd9a94e,
    mawInner: 0x38191e,
    glow: 0xff6e1a,
    hazard: 0xf0b429,
    headlight: 0xfff3c4,
  },
  obsidianDrill: {
    label: 'Obsidian Heavy Drill',
    armorMain: 0x383e46,
    armorDark: 0x1a1e24,
    armorAccent: 0x66727f,
    bellyRib: 0x452b2b,
    hydraulic: 0x7c8794,
    fang: 0xe8edf2,
    claw: 0xc9d4df,
    mawInner: 0x261216,
    glow: 0xff4518,
    hazard: 0xff9f1c,
    headlight: 0xe3f6ff,
  },
  miningHazard: {
    label: 'Industrial Mining Yellow',
    armorMain: 0xd9981e,
    armorDark: 0x26292e,
    armorAccent: 0xf2be38,
    bellyRib: 0x523428,
    hydraulic: 0x606b75,
    fang: 0xf5ecd8,
    claw: 0xd4dde6,
    mawInner: 0x361818,
    glow: 0x3ee8ff,
    hazard: 0x1c1e22,
    headlight: 0xfffbe0,
  },
};

export class MechLeviathanRig {
  constructor(scene, options = {}) {
    // Support legacy signature (scene, themeKeyString) or options object
    const opts = typeof options === 'string' ? { themeKey: options } : options;
    this.scene = scene;
    this.themeKey = opts.themeKey || 'desertBrass';
    this.bodyScale = opts.bodyScale ?? 1.0;
    this.segmentCount = opts.segmentCount ?? 24;
    this.segmentSpacing = (opts.segmentSpacing ?? 2.65) * this.bodyScale;
    this.totalLength = this.segmentCount * this.segmentSpacing + 6.5 * this.bodyScale;
    this.withHeadlights = opts.withHeadlights !== false;
    this.withPointLights = opts.withPointLights !== false;

    this.jawOpen = 0.25;
    this.clawPhase = Math.random() * Math.PI * 2;
    this.drillAngle = 0;
    this.glowIntensity = 1.4;
    this.headlightPower = 1.0;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.mats = {};
    this._createMaterials(this.themeKey);

    // Head assembly (+Z is forward direction of travel / mouth opening!)
    this.headGroup = new THREE.Group();
    this.headVisual = new THREE.Group();
    this.headVisual.scale.setScalar(this.bodyScale);
    this.headGroup.add(this.headVisual);

    this.jawPivots = [];
    this.headlightCones = [];
    this.grabSocket = new THREE.Group();
    this._buildHead();
    this.root.add(this.headGroup);

    // Articulated body segments + spinning drill tail
    this.segments = [];
    this.segmentClaws = [];
    this._buildBodySegments();

    // Scratch math objects for zero-GC parallel-transport orientation
    this._tmpFwd = new THREE.Vector3();
    this._tmpPrevFwd = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpRight = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpRotDelta = new THREE.Quaternion();
    this._tmpMat4 = new THREE.Matrix4();
  }

  _createMaterials(themeKey) {
    const t = LEVIATHAN_THEMES[themeKey] || LEVIATHAN_THEMES.desertBrass;
    this.mats.armorMain = new THREE.MeshStandardMaterial({ color: t.armorMain, flatShading: true, roughness: 0.56, metalness: 0.36 });
    this.mats.armorDark = new THREE.MeshStandardMaterial({ color: t.armorDark, flatShading: true, roughness: 0.62, metalness: 0.45 });
    this.mats.armorAccent = new THREE.MeshStandardMaterial({ color: t.armorAccent, flatShading: true, roughness: 0.48, metalness: 0.42 });
    this.mats.bellyRib = new THREE.MeshStandardMaterial({ color: t.bellyRib, flatShading: true, roughness: 0.68, metalness: 0.22 });
    this.mats.hydraulic = new THREE.MeshStandardMaterial({ color: t.hydraulic, flatShading: true, roughness: 0.36, metalness: 0.68 });
    this.mats.fang = new THREE.MeshStandardMaterial({ color: t.fang, flatShading: true, roughness: 0.32, metalness: 0.28 });
    this.mats.claw = new THREE.MeshStandardMaterial({ color: t.claw, flatShading: true, roughness: 0.34, metalness: 0.52 });
    this.mats.mawInner = new THREE.MeshStandardMaterial({ color: t.mawInner, flatShading: true, roughness: 0.75, metalness: 0.15 });
    this.mats.hazard = new THREE.MeshStandardMaterial({ color: t.hazard, flatShading: true, roughness: 0.48, metalness: 0.25 });
    this.mats.glow = new THREE.MeshStandardMaterial({
      color: t.glow,
      emissive: t.glow,
      emissiveIntensity: 1.8,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.mats.headlightLens = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: t.headlight,
      emissiveIntensity: 3.4,
      roughness: 0.15,
    });
    this.mats.headlightCone = new THREE.MeshBasicMaterial({
      color: t.headlight,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  setTheme(themeKey) {
    const t = LEVIATHAN_THEMES[themeKey];
    if (!t) return;
    this.themeKey = themeKey;
    this.mats.armorMain.color.setHex(t.armorMain);
    this.mats.armorDark.color.setHex(t.armorDark);
    this.mats.armorAccent.color.setHex(t.armorAccent);
    this.mats.bellyRib.color.setHex(t.bellyRib);
    this.mats.hydraulic.color.setHex(t.hydraulic);
    this.mats.fang.color.setHex(t.fang);
    this.mats.claw.color.setHex(t.claw);
    this.mats.mawInner.color.setHex(t.mawInner);
    this.mats.hazard.color.setHex(t.hazard);
    this.mats.glow.color.setHex(t.glow);
    this.mats.glow.emissive.setHex(t.glow);
    this.mats.headlightLens.emissive.setHex(t.headlight);
    this.mats.headlightCone.color.setHex(t.headlight);
    if (this.throatLight) this.throatLight.color.setHex(t.glow);
    if (this.headlightBeamLight) this.headlightBeamLight.color.setHex(t.headlight);
  }

  setHeadlightAlert(isAlert, highBeam = true) {
    const t = LEVIATHAN_THEMES[this.themeKey] || LEVIATHAN_THEMES.desertBrass;
    const hex = isAlert ? 0xff4518 : t.headlight;
    this.mats.headlightLens.emissive.setHex(hex);
    this.mats.headlightCone.color.setHex(hex);
    this.headlightPower = highBeam ? (isAlert ? 1.55 : 1.15) : 0.65;
    if (this.headlightBeamLight) {
      this.headlightBeamLight.color.setHex(hex);
      this.headlightBeamLight.intensity = (isAlert ? 14.0 : 9.0) * (highBeam ? 1.2 : 0.65) * this.bodyScale;
    }
  }

  _buildHead() {
    const hv = this.headVisual;

    // 1. Armored Cylindrical Head Collar Housing (faces +Z)
    const collarGeo = new THREE.CylinderGeometry(2.75, 3.15, 3.6, 10);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, this.mats.armorMain);
    collar.position.set(0, 0, -0.4);
    collar.castShadow = true;
    collar.receiveShadow = true;
    hv.add(collar);

    // Reinforced dark steel jaw-hinge flange ring
    const flangeGeo = new THREE.TorusGeometry(2.85, 0.46, 6, 10);
    const flange = new THREE.Mesh(flangeGeo, this.mats.armorDark);
    flange.position.set(0, 0, 1.15);
    flange.castShadow = true;
    hv.add(flange);

    // Hazard warning band around neck collar
    const bandGeo = new THREE.CylinderGeometry(3.16, 3.22, 0.72, 10);
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, this.mats.hazard);
    band.position.set(0, 0, -1.65);
    hv.add(band);

    // Swept armored dorsal crown horns / seismic fins
    const hornGeo = new THREE.ConeGeometry(0.45, 2.9, 5);
    hornGeo.rotateX(-Math.PI * 0.62);
    for (const side of [-1, 1]) {
      const hornA = new THREE.Mesh(hornGeo, this.mats.armorAccent);
      hornA.position.set(side * 1.95, 2.35, -0.95);
      hornA.rotation.z = -side * 0.42;
      hornA.rotation.y = side * 0.25;
      hornA.castShadow = true;
      hv.add(hornA);

      const hornB = new THREE.Mesh(hornGeo, this.mats.armorDark);
      hornB.scale.set(0.72, 0.78, 0.72);
      hornB.position.set(side * 2.55, 1.35, -1.55);
      hornB.rotation.z = -side * 0.85;
      hornB.castShadow = true;
      hv.add(hornB);
    }

    // ── FACE-MOUNTED INDUSTRIAL FLOODLIGHT HEADLIGHTS (4 pods around the face brow + volumetric cones!) ──
    if (this.withHeadlights) {
      // Positioned cleanly at the 4 diagonal corners between the 4 jaw petals so they ALWAYS shine unobstructed forward!
      const lampAngles = [
        Math.PI * 0.25,  // Upper-Right brow headlight
        Math.PI * 0.75,  // Upper-Left brow headlight
        -Math.PI * 0.25, // Lower-Right cheek headlight
        -Math.PI * 0.75, // Lower-Left cheek headlight
      ];
      const podGeo = new THREE.CylinderGeometry(0.54, 0.68, 1.25, 8);
      podGeo.rotateX(Math.PI / 2);
      const bezelGeo = new THREE.TorusGeometry(0.55, 0.11, 5, 8);
      const lensGeo = new THREE.CircleGeometry(0.48, 8);
      const coneGeo = new THREE.ConeGeometry(4.4, 24.0, 12, 1, true);
      coneGeo.translate(0, -12.0, 0);
      coneGeo.rotateX(-Math.PI / 2); // Tip at origin, flares forward along +Z!

      for (let i = 0; i < lampAngles.length; i++) {
        const ang = lampAngles[i];
        const isUpper = i < 2;
        const rad = 3.18;
        const lx = Math.cos(ang) * rad;
        const ly = Math.sin(ang) * rad;

        const podGrp = new THREE.Group();
        podGrp.position.set(lx, ly, 1.45);
        // Slightly toe-in beams so all 4 headlights illuminate the target area ahead!
        podGrp.rotation.y = -Math.cos(ang) * 0.08;
        podGrp.rotation.x = Math.sin(ang) * 0.06;

        // Heavy steel floodlight housing + armored brow guard
        const pod = new THREE.Mesh(podGeo, this.mats.armorDark);
        pod.castShadow = true;
        podGrp.add(pod);

        const guard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.35), this.mats.armorAccent);
        guard.position.set(0, isUpper ? 0.56 : -0.56, 0.15);
        podGrp.add(guard);

        const bezel = new THREE.Mesh(bezelGeo, this.mats.hydraulic);
        bezel.position.z = 0.62;
        podGrp.add(bezel);

        const lens = new THREE.Mesh(lensGeo, this.mats.headlightLens);
        lens.position.z = 0.64;
        podGrp.add(lens);

        // Volumetric additive dust-beam headlight cone projecting straight ahead!
        const cone = new THREE.Mesh(coneGeo, this.mats.headlightCone);
        cone.position.z = 0.65;
        cone.scale.setScalar(isUpper ? 1.05 : 0.85);
        podGrp.add(cone);
        this.headlightCones.push(cone);

        hv.add(podGrp);
      }

      if (this.withPointLights) {
        // Real forward SpotLight casting bright circular floodlight beam onto the desert sand & cars!
        this.headlightBeamLight = new THREE.SpotLight(
          LEVIATHAN_THEMES[this.themeKey].headlight,
          10.5 * this.bodyScale,
          95 * this.bodyScale,
          0.56,
          0.45,
          1.2
        );
        this.headlightBeamLight.position.set(0, 1.5, 2.6);
        this.headlightTarget = new THREE.Object3D();
        this.headlightTarget.position.set(0, 0, 26);
        hv.add(this.headlightBeamLight);
        hv.add(this.headlightTarget);
        this.headlightBeamLight.target = this.headlightTarget;
      }
    }

    // 2. Deep Hollow Furnace-Core Throat + Rotating Mechanical Grinder Ring
    const throatWallGeo = new THREE.CylinderGeometry(2.35, 1.65, 3.2, 10, 1, true);
    throatWallGeo.rotateX(Math.PI / 2);
    const throatMat = this.mats.mawInner.clone();
    throatMat.side = THREE.DoubleSide;
    const throatWall = new THREE.Mesh(throatWallGeo, throatMat);
    throatWall.position.set(0, 0, 0.05);
    hv.add(throatWall);

    this.grinderGroup = new THREE.Group();
    this.grinderGroup.position.set(0, 0, 0.75);
    const grinderRing = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.22, 6, 12), this.mats.hydraulic);
    this.grinderGroup.add(grinderRing);
    const innerToothGeo = new THREE.ConeGeometry(0.24, 0.82, 4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(innerToothGeo, this.mats.fang);
      tooth.position.set(Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0.22);
      tooth.rotation.z = a + Math.PI / 2;
      tooth.rotation.x = 0.28;
      this.grinderGroup.add(tooth);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.18, 1), this.mats.glow);
    core.position.set(0, 0, -1.05);
    this.grinderGroup.add(core);
    hv.add(this.grinderGroup);

    if (this.withPointLights) {
      this.throatLight = new THREE.PointLight(LEVIATHAN_THEMES[this.themeKey].glow, 4.0, 24 * this.bodyScale);
      this.throatLight.position.set(0, 0, 2.2);
      hv.add(this.throatLight);
    }

    // Grab Socket right in the crushing center of the 4 mechanical mandibles
    this.grabSocket.position.set(0, 0, 3.45 * this.bodyScale);
    this.headGroup.add(this.grabSocket);

    // 3. FOUR Colossal Hinged Mechanical Jaw Petals (Top, Right, Bottom, Left)
    const petalAngles = [Math.PI * 0.5, 0, -Math.PI * 0.5, Math.PI];
    const toothSmallGeo = new THREE.ConeGeometry(0.18, 0.75, 4);
    const cornerFangGeo = new THREE.ConeGeometry(0.46, 2.35, 5);

    for (let i = 0; i < 4; i++) {
      const ang = petalAngles[i];
      const holder = new THREE.Group();
      holder.rotation.z = ang;
      hv.add(holder);

      const pivot = new THREE.Group();
      pivot.position.set(2.45, 0, 1.25);
      holder.add(pivot);

      const jawOuter = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.85, 4.35), this.mats.armorMain);
      jawOuter.position.set(0.12, 0, 2.05);
      jawOuter.castShadow = true;
      jawOuter.receiveShadow = true;
      pivot.add(jawOuter);

      const jawTip = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.15, 1.65), this.mats.armorAccent);
      jawTip.position.set(-0.22, 0, 4.35);
      jawTip.rotation.y = -0.26;
      jawTip.castShadow = true;
      pivot.add(jawTip);

      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.8, 6), this.mats.hydraulic);
      piston.rotation.x = Math.PI / 2;
      piston.position.set(0.66, 0, 1.25);
      pivot.add(piston);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 3.1), this.mats.glow);
      strip.position.set(0.56, 0.95, 2.1);
      pivot.add(strip);

      const innerPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.35, 3.9), this.mats.mawInner);
      innerPad.position.set(-0.34, 0, 2.05);
      pivot.add(innerPad);

      // Massive curved corner tusk fang
      const bigFang = new THREE.Mesh(cornerFangGeo, this.mats.fang);
      bigFang.position.set(-0.52, 0, 4.85);
      bigFang.rotation.z = Math.PI * 0.52;
      bigFang.rotation.y = -0.45;
      bigFang.castShadow = true;
      pivot.add(bigFang);

      for (const s of [-1, 1]) {
        const subFang = new THREE.Mesh(cornerFangGeo, this.mats.fang);
        subFang.scale.set(0.58, 0.62, 0.58);
        subFang.position.set(-0.44, s * 0.88, 4.15);
        subFang.rotation.z = Math.PI * 0.54;
        subFang.rotation.y = -0.32;
        pivot.add(subFang);
      }

      for (let tIdx = 0; tIdx < 4; tIdx++) {
        for (const row of [-0.62, 0.62]) {
          const tooth = new THREE.Mesh(toothSmallGeo, this.mats.fang);
          tooth.position.set(-0.56, row, 0.95 + tIdx * 0.82);
          tooth.rotation.z = Math.PI / 2;
          tooth.rotation.y = 0.28;
          pivot.add(tooth);
        }
      }

      for (let sp = 0; sp < 3; sp++) {
        const spine = new THREE.Mesh(toothSmallGeo, this.mats.armorDark);
        spine.scale.set(1.3, 1.25, 1.3);
        spine.position.set(0.65, 0, 1.2 + sp * 1.15);
        spine.rotation.z = -Math.PI * 0.36;
        pivot.add(spine);
      }

      this.jawPivots.push(pivot);
    }
  }

  _buildBodySegments() {
    const s = this.bodyScale;
    const segShellGeo = new THREE.CylinderGeometry(1.0, 1.04, 2.38 * s, 9);
    segShellGeo.rotateX(Math.PI / 2);

    const dorsalPlateGeo = new THREE.BoxGeometry(1.82, 0.72, 2.18 * s);
    const bellyGeo = new THREE.BoxGeometry(1.35, 0.45, 2.25 * s);
    const ribGeo = new THREE.TorusGeometry(0.96, 0.14, 5, 9);
    const clawBladeGeo = new THREE.ConeGeometry(0.28, 2.15, 4);
    const ventGeo = new THREE.BoxGeometry(0.16 * s, 0.32 * s, 1.25 * s);

    const clawCutoff = Math.floor(this.segmentCount * 0.74);

    for (let i = 0; i < this.segmentCount; i++) {
      const t = i / Math.max(1, this.segmentCount - 1);
      let radius = 3.05 * s;
      if (t < 0.12) {
        radius = THREE.MathUtils.lerp(2.95, 3.22, t / 0.12) * s;
      } else if (t > 0.68) {
        const u = (t - 0.68) / 0.32;
        radius = THREE.MathUtils.lerp(3.15, 0.98, u * u * 0.65 + u * 0.35) * s;
      } else {
        radius = (3.20 - (t - 0.12) * 0.18) * s;
      }

      const seg = new THREE.Group();

      const matDrum = (i % 2 === 0) ? this.mats.armorMain : this.mats.armorDark;
      const drum = new THREE.Mesh(segShellGeo, matDrum);
      drum.scale.set(radius, radius, 1.0);
      drum.castShadow = i % 2 === 0;
      drum.receiveShadow = true;
      seg.add(drum);

      const plate = new THREE.Mesh(dorsalPlateGeo, (i % 4 === 0) ? this.mats.armorAccent : this.mats.armorMain);
      plate.scale.set(radius * 0.85, radius * 0.42, 1.12);
      plate.position.set(0, radius * 0.86, 0.1 * s);
      plate.rotation.x = -0.09;
      plate.castShadow = i % 2 === 0;
      seg.add(plate);

      if (i < this.segmentCount - 2) {
        const fin = new THREE.Mesh(clawBladeGeo, this.mats.armorDark);
        fin.scale.set(radius * 0.28, radius * 0.36, radius * 0.48);
        fin.position.set(0, radius * 1.18, -0.2 * s);
        fin.rotation.x = -0.78;
        seg.add(fin);
      }

      const belly = new THREE.Mesh(bellyGeo, this.mats.bellyRib);
      belly.scale.set(radius * 0.86, radius * 0.45, 1.0);
      belly.position.set(0, -radius * 0.85, 0);
      seg.add(belly);

      const ring = new THREE.Mesh(ribGeo, this.mats.hydraulic);
      ring.scale.setScalar(radius * 0.98);
      ring.position.set(0, 0, -1.25 * s);
      seg.add(ring);

      if (i % 2 === 0 && i < this.segmentCount - 3) {
        for (const side of [-1, 1]) {
          const vent = new THREE.Mesh(ventGeo, this.mats.glow);
          vent.position.set(side * radius * 0.98, radius * 0.18, 0);
          seg.add(vent);
        }
      }

      // Rows of articulated curved titanium digging claws (spaced slightly on ultra-long worms to keep FPS blazing!)
      const clawStep = this.segmentCount > 36 ? 2 : 1;
      if (i < clawCutoff && i % clawStep === 0) {
        for (const side of [-1, 1]) {
          const clawPivot = new THREE.Group();
          clawPivot.position.set(side * radius * 0.92, -radius * 0.34, 0.2 * s);
          const blade = new THREE.Mesh(clawBladeGeo, this.mats.claw);
          const cs = Math.max(0.55, radius / 3.0);
          blade.scale.set(cs * 1.1, cs * 1.25, cs * 1.1);
          blade.position.set(side * 0.95 * cs, -0.58 * cs, -0.42 * cs);
          blade.rotation.z = -side * 1.08;
          blade.rotation.x = -0.45;
          clawPivot.add(blade);

          seg.add(clawPivot);
          this.segmentClaws.push({ pivot: clawPivot, side, idx: i });
        }
      }

      this.root.add(seg);
      this.segments.push(seg);
    }

    // Spinning Mechanical Auger Drill Tail
    this.tailDrillGroup = new THREE.Group();
    const drillCone = new THREE.Mesh(new THREE.ConeGeometry(1.05 * s, 4.6 * s, 6), this.mats.hydraulic);
    drillCone.rotation.x = -Math.PI / 2;
    drillCone.position.set(0, 0, -2.2 * s);
    this.tailDrillGroup.add(drillCone);
    for (let k = 0; k < 3; k++) {
      const spiralFin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.55 * s, 3.6 * s), this.mats.claw);
      const a = (k / 3) * Math.PI * 2;
      spiralFin.position.set(Math.cos(a) * 0.65 * s, Math.sin(a) * 0.65 * s, -1.8 * s);
      spiralFin.rotation.z = a;
      this.tailDrillGroup.add(spiralFin);
    }
    this.segments[this.segments.length - 1].add(this.tailDrillGroup);
  }

  updatePose(dt, spineSamples, jawOpenTarget = 0.25, glowLevel = 1.4, headlightOn = true) {
    this.jawOpen = THREE.MathUtils.lerp(this.jawOpen, jawOpenTarget, Math.min(1, dt * 8.5));
    this.glowIntensity = THREE.MathUtils.lerp(this.glowIntensity, glowLevel, Math.min(1, dt * 6.0));
    this.clawPhase += dt * 7.8;
    this.drillAngle += dt * 11.0;

    this.mats.glow.emissiveIntensity = this.glowIntensity;
    if (this.throatLight) this.throatLight.intensity = 2.0 + this.jawOpen * 8.0;
    this.grinderGroup.rotation.z += dt * (2.5 + this.jawOpen * 6.5);
    this.tailDrillGroup.rotation.z = this.drillAngle;

    // Headlight volumetric cones pulse gently & hide cleanly when deep underground
    this.mats.headlightCone.opacity = headlightOn ? (0.14 * this.headlightPower) : 0.0;
    this.mats.headlightLens.emissiveIntensity = headlightOn ? (3.2 * this.headlightPower) : 0.4;
    for (let i = 0; i < this.headlightCones.length; i++) {
      this.headlightCones[i].visible = headlightOn;
    }
    if (this.headlightBeamLight) {
      this.headlightBeamLight.visible = headlightOn;
    }

    const petalAngle = 0.08 + this.jawOpen * 0.96;
    for (let i = 0; i < this.jawPivots.length; i++) {
      this.jawPivots[i].rotation.y = petalAngle;
    }

    for (let i = 0; i < this.segmentClaws.length; i++) {
      const c = this.segmentClaws[i];
      c.pivot.rotation.y = Math.sin(this.clawPhase - c.idx * 0.55) * 0.32 * c.side;
      c.pivot.rotation.x = Math.cos(this.clawPhase - c.idx * 0.55) * 0.16;
    }

    if (!spineSamples || spineSamples.length < this.segmentCount + 1) return;

    const headSample = spineSamples[0];
    this._tmpFwd.copy(headSample.dir).normalize();
    const refUp = Math.abs(this._tmpFwd.y) > 0.92
      ? new THREE.Vector3(0, 0, -1)
      : new THREE.Vector3(0, 1, 0);
    this._tmpRight.crossVectors(refUp, this._tmpFwd).normalize();
    this._tmpUp.crossVectors(this._tmpFwd, this._tmpRight).normalize();

    this._tmpMat4.makeBasis(this._tmpRight, this._tmpUp, this._tmpFwd);
    this._tmpQuat.setFromRotationMatrix(this._tmpMat4);

    this.headGroup.position.copy(headSample.pos);
    this.headGroup.quaternion.copy(this._tmpQuat);
    this._tmpPrevFwd.copy(this._tmpFwd);

    for (let i = 0; i < this.segmentCount; i++) {
      const samp = spineSamples[i + 1];
      this._tmpFwd.copy(samp.dir).normalize();
      this._tmpRotDelta.setFromUnitVectors(this._tmpPrevFwd, this._tmpFwd);
      this._tmpQuat.premultiply(this._tmpRotDelta).normalize();

      const seg = this.segments[i];
      seg.position.copy(samp.pos);
      seg.quaternion.copy(this._tmpQuat);
      this._tmpPrevFwd.copy(this._tmpFwd);
    }
  }
}
