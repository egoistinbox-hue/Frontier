import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import {
  buildReturnalDiamondPortal,
  buildShatteredCubeRiftPortal,
  buildGoldenMonolithPortal,
  buildSciFiCircularPortal,
  buildEmeraldTemplePortal,
  buildBTTHSpatialRiftPortal
} from './PortalArchitectures.js?v=20261210c';

function createGradientSky(topHex, midHex, botHex, sunHex, sunDirVec) {
  const geo = new THREE.SphereGeometry(420, 28, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBot: { value: new THREE.Color(botHex) },
      uSun: { value: new THREE.Color(sunHex) },
      uSunDir: { value: sunDirVec.clone().normalize() }
    },
    vertexShader: `
      varying vec3 vD;
      void main() {
        vD = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vD;
      uniform vec3 uTop, uMid, uBot, uSun, uSunDir;
      void main() {
        vec3 d = normalize(vD);
        float h = clamp(d.y, -0.3, 1.0);
        vec3 col = h >= 0.0
          ? mix(uMid, uTop, pow(h, 0.58))
          : mix(uMid, uBot, clamp(-h * 3.0, 0.0, 1.0));
        float sd = max(dot(d, uSunDir), 0.0);
        col += uSun * pow(sd, 10.0) * 0.45;
        col += uSun * smoothstep(0.994, 0.999, sd) * 1.3;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

function createAtmosphericParticles(count, colorHex, spread, height, size = 0.22) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  let seed = count * 911 + 17;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 0] = (rand() - 0.5) * spread;
    pos[i * 3 + 1] = 0.6 + rand() * height;
    pos[i * 3 + 2] = (rand() - 0.5) * spread;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: colorHex, size, transparent: true, opacity: 0.72, depthWrite: false });
  return new THREE.Points(geo, mat);
}

/**
 * Builds ALL 5 DISTINCT ATMOSPHERIC 3D WORLDS + LIVE BIDIRECTIONAL PORTAL NETWORK!
 */
export function buildFiveDimensionalWorlds(rtWidth = 512, rtHeight = 512) {
  const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };

  const defs = [
    {
      id: 0,
      name: 'Atropos Mist Sanctuary',
      portalName: 'Returnal Monolithic Diamond Gate',
      accentHex: 0x4ae8ff,
      fogHex: 0x16222c,
      fogNear: 28, fogFar: 175,
      sky: [0x09131d, 0x1a2c3a, 0x0b1218, 0x62eaff, new THREE.Vector3(0.3, 0.65, 0.6)],
      hemi: [0x7eb8d6, 0x151e26, 1.15],
      sun: [0xb4e6ff, 1.9, [50, 90, 40]]
    },
    {
      id: 1,
      name: 'Obsidian Magma Rift Valley',
      portalName: 'Floating Shattered-Cube Rift Portal',
      accentHex: 0xff6b24,
      fogHex: 0x2b1b2c,
      fogNear: 35, fogFar: 210,
      sky: [0x241c44, 0x6d3b4e, 0x2e1612, 0xffaa44, new THREE.Vector3(0.4, 0.45, 0.75)],
      hemi: [0x9b7cc4, 0x4a1d10, 1.25],
      sun: [0xffb86c, 2.3, [70, 65, 80]]
    },
    {
      id: 2,
      name: 'Golden Nebula Astral Wastes',
      portalName: 'Towering Golden Nebular Monolith Gate',
      accentHex: 0xffd56b,
      fogHex: 0x4e545b,
      fogNear: 36, fogFar: 225,
      sky: [0x2c343e, 0x7c8082, 0x3b3d3e, 0xffe49e, new THREE.Vector3(-0.3, 0.35, 0.85)],
      hemi: [0xdfe4e8, 0x4a4236, 1.25],
      sun: [0xffe7aa, 2.4, [-60, 75, 95]]
    },
    {
      id: 3,
      name: 'Orbital Hangar Deck 09',
      portalName: 'Sci-Fi Circular Hydraulic Stargate Ring',
      accentHex: 0x3ad4ff,
      fogHex: 0x141b24,
      fogNear: 26, fogFar: 155,
      sky: [0x070b12, 0x141d28, 0x0a0e14, 0x7ce6ff, new THREE.Vector3(0.2, 0.8, 0.4)],
      hemi: [0x8bc2e8, 0x1d232b, 1.3],
      sun: [0xd4f0ff, 2.1, [30, 80, 20]]
    },
    {
      id: 4,
      name: 'Ancient Emerald Citadel Plaza',
      portalName: 'Engraved Emerald Diamond Temple Gate',
      accentHex: 0x3cff7a,
      fogHex: 0x1e3636,
      fogNear: 36, fogFar: 215,
      sky: [0x11363c, 0x3c766d, 0x162b2a, 0xa8ffca, new THREE.Vector3(0.5, 0.72, 0.45)],
      hemi: [0x92f0c8, 0x1b2d2c, 1.25],
      sun: [0xd6ffe6, 2.25, [80, 110, 50]]
    },
    {
      id: 5,
      name: 'Void-Shattered Sky Realm (BTTH)',
      portalName: 'BTTH Dou Zun Spatial Tear Rift',
      accentHex: 0xa855ff,
      fogHex: 0x1e1432,
      fogNear: 34, fogFar: 235,
      sky: [0x0c0720, 0x3c2164, 0x1c1230, 0xffd6ff, new THREE.Vector3(-0.35, 0.58, 0.75)],
      hemi: [0xd6b0ff, 0x24143c, 1.35],
      sun: [0xffe4ff, 2.35, [-50, 95, 70]]
    }
  ];

  const worlds = [];

  for (const def of defs) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(def.fogHex, def.fogNear, def.fogFar);

    const sky = createGradientSky(...def.sky);
    scene.add(sky);

    const hemi = new THREE.HemisphereLight(...def.hemi);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(def.sun[0], def.sun[1]);
    sun.position.set(...def.sun[2]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sd = 55;
    sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd;
    sun.shadow.camera.top = sd;   sun.shadow.camera.bottom = -sd;
    scene.add(sun);

    const props = [];
    let particles = null;

    // --- WORLD-SPECIFIC AAA ARCHITECTURE & TERRAIN ---
    if (def.id === 0) {
      // WORLD 0: ATROPOS MIST SANCTUARY (Wet reflective dark alien stone plaza + towering ruin ribs!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({ color: 0x202830, roughness: 0.24, metalness: 0.42 })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3d464f, roughness: 0.76, metalness: 0.22 });
      const glowMat = new THREE.MeshStandardMaterial({ color: 0x4ae8ff, emissive: 0x22c8ff, emissiveIntensity: 1.4 });
      for (let i = -3; i <= 3; i++) {
        for (const side of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(2.6, 22 + (Math.abs(i) % 2) * 6, 3.2), pillarMat);
          col.position.set(side * (16 + Math.abs(i) * 1.4), 11, i * 13);
          col.rotation.z = side * 0.08;
          col.castShadow = true;
          scene.add(col);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 12, 0.24), glowMat);
          strip.position.set(side * (14.6 + Math.abs(i) * 1.4), 7.5, i * 13);
          scene.add(strip);
        }
      }
      particles = createAtmosphericParticles(260, 0x8ae8ff, 90, 24, 0.24);
      scene.add(particles);
    } else if (def.id === 1) {
      // WORLD 1: OBSIDIAN MAGMA RIFT VALLEY (Mossy volcanic hills + glowing molten lava channels + floating ruins!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(260, 260),
        new THREE.MeshStandardMaterial({ color: 0x2f3b26, roughness: 0.88, metalness: 0.08 })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      // Cobblestone road leading straight between the portals
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 0.14, 95),
        new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.86 })
      );
      road.position.y = 0.06;
      road.receiveShadow = true;
      scene.add(road);

      // Glowing molten lava streams flanking the volcanic ridge!
      const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff4c08, emissiveIntensity: 2.0, roughness: 0.35 });
      for (const side of [-1, 1]) {
        const river = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.18, 120), lavaMat);
        river.position.set(side * 20, 0.04, 0);
        scene.add(river);
        const lLight = new THREE.PointLight(0xff5a18, 3.8, 38);
        lLight.position.set(side * 18, 3.5, 10);
        scene.add(lLight);
      }

      // Dramatic volcanic basalt crags & distant secondary blue cryo-rift ruin (callback to Ref 2 background!)
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x393c46, roughness: 0.88 });
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const rad = 32 + (i % 4) * 14;
        const crag = new THREE.Mesh(new THREE.ConeGeometry(4.5 + (i % 3) * 2.5, 12 + (i % 5) * 4.5, 6), rockMat);
        crag.position.set(Math.cos(ang) * rad, 5.5, Math.sin(ang) * rad);
        crag.castShadow = true;
        scene.add(crag);
      }
      particles = createAtmosphericParticles(300, 0xff9a38, 100, 26, 0.28);
      scene.add(particles);
    } else if (def.id === 2) {
      // WORLD 2: GOLDEN NEBULA ASTRAL WASTES (Storm-lit windswept stone highlands + glowing monolith shards!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(280, 280),
        new THREE.MeshStandardMaterial({ color: 0x5c5b58, roughness: 0.90, metalness: 0.06 })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const shardMat = new THREE.MeshStandardMaterial({ color: 0x3f454c, roughness: 0.68, metalness: 0.30 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xffe49a, emissive: 0xffbe42, emissiveIntensity: 1.5 });
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -42 + i * 6.5;
        const x = side * (16 + (i % 3) * 9);
        const h = 8 + (i % 4) * 6;
        const shard = new THREE.Mesh(new THREE.BoxGeometry(2.8, h, 2.2), shardMat);
        shard.position.set(x, h * 0.45, z);
        shard.rotation.z = side * 0.16;
        shard.castShadow = true;
        scene.add(shard);
        if (i % 3 === 0) {
          const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldMat);
          orb.position.set(x, h + 1.8, z);
          scene.add(orb);
          props.push({ mesh: orb, baseY: h + 1.8, phase: i });
        }
      }
      particles = createAtmosphericParticles(280, 0xffe69c, 110, 30, 0.26);
      scene.add(particles);
    } else if (def.id === 3) {
      // WORLD 3: ORBITAL HANGAR DECK 09 (Glossy wet reflective sci-fi bulkhead bay matching Ref 4!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 180),
        new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.16, metalness: 0.72 })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const wallMat = new THREE.MeshStandardMaterial({ color: 0x3c4552, roughness: 0.46, metalness: 0.62 });
      const redBeam = new THREE.MeshStandardMaterial({ color: 0x9e3426, roughness: 0.45, metalness: 0.40 });
      const ledMat  = new THREE.MeshStandardMaterial({ color: 0xe6faff, emissive: 0x70e4ff, emissiveIntensity: 2.0 });

      // Industrial Overhead Bulkhead Arches & Glowing Floor Beacon Pads!
      for (let z = -32; z <= 32; z += 16) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(2.4, 15.0, 2.6), wallMat);
          post.position.set(side * 16.5, 7.5, z);
          post.castShadow = true;
          scene.add(post);

          const floorPad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.16, 16), ledMat);
          floorPad.position.set(side * 9.5, 0.08, z);
          scene.add(floorPad);
        }
        const girder = new THREE.Mesh(new THREE.BoxGeometry(35.0, 1.35, 2.2), redBeam);
        girder.position.set(0, 14.8, z);
        scene.add(girder);
      }
      particles = createAtmosphericParticles(180, 0x9ceeff, 70, 16, 0.18);
      scene.add(particles);
    } else if (def.id === 4) {
      // WORLD 4: ANCIENT EMERALD CITADEL PLAZA (Carved jade stone courtyard + glowing rune obelisks!)
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({ color: 0x415456, roughness: 0.62, metalness: 0.18 })
      );
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c7275, roughness: 0.68, metalness: 0.20 });
      const emMat    = new THREE.MeshStandardMaterial({ color: 0x5eff8c, emissive: 0x20e666, emissiveIntensity: 1.8 });
      for (let i = -3; i <= 3; i++) {
        for (const side of [-1, 1]) {
          const ob = new THREE.Mesh(new THREE.BoxGeometry(2.2, 11.5, 2.2), stoneMat);
          ob.position.set(side * 15.5, 5.75, i * 13);
          ob.castShadow = true;
          scene.add(ob);
          const rune = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.5, 2.35), emMat);
          rune.position.set(side * 15.5, 5.5, i * 13);
          scene.add(rune);
        }
      }
      particles = createAtmosphericParticles(260, 0x6effa0, 95, 22, 0.24);
      scene.add(particles);
    } else {
      // WORLD 5: VOID-SHATTERED SKY REALM (Battle Through the Heavens — Xianxia Floating Peaks & Jade Sky Bridge!)
      // Luminous translucent cloud-sea below + solid Celestial White-Jade Sky Bridge & Sanctuary Platform!
      const cloudSea = new THREE.Mesh(
        new THREE.PlaneGeometry(360, 360),
        new THREE.MeshStandardMaterial({ color: 0x281c45, emissive: 0x160c2b, emissiveIntensity: 0.55, roughness: 0.9 })
      );
      cloudSea.rotation.x = -Math.PI * 0.5;
      cloudSea.position.y = -10.5;
      scene.add(cloudSea);

      // Wide Celestial Jade Sky-Bridge / Driving Platform (y = 0)
      const jadeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(24, 1.4, 128),
        new THREE.MeshStandardMaterial({ color: 0xd8dce8, roughness: 0.28, metalness: 0.22 })
      );
      jadeFloor.position.set(0, -0.7, 0);
      jadeFloor.receiveShadow = true;
      scene.add(jadeFloor);

      // Glowing amethyst-gold Dou Qi inlay strips running down the jade sky-bridge!
      const goldTrim = new THREE.MeshStandardMaterial({ color: 0xffdf88, emissive: 0xffb838, emissiveIntensity: 1.5, roughness: 0.25 });
      const violetGlow = new THREE.MeshStandardMaterial({ color: 0xd09cff, emissive: 0xa04cff, emissiveIntensity: 2.0 });
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 126), goldTrim);
        rail.position.set(side * 10.5, 0.12, 0);
        scene.add(rail);
      }

      // Flanking Floating Xianxia Jade Pillars & Levitating Shattered Mountain Peaks!
      const peakMat = new THREE.MeshStandardMaterial({ color: 0x3b3556, roughness: 0.84, metalness: 0.14 });
      const capMat  = new THREE.MeshStandardMaterial({ color: 0x5c6b58, roughness: 0.88 });
      for (let i = 0; i < 16; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -54 + i * 8.2;
        const dist = 22 + (i % 3) * 15;
        const baseY = 4 + (i % 4) * 7.5;
        const peakGrp = new THREE.Group();
        const spire = new THREE.Mesh(new THREE.ConeGeometry(4.5 + (i % 3) * 2.4, 18 + (i % 4) * 6, 7), peakMat);
        spire.rotation.x = Math.PI; // Inverted floating Xianxia sky-mountain!
        peakGrp.add(spire);
        const topPlateau = new THREE.Mesh(new THREE.CylinderGeometry(4.4 + (i % 3) * 2.2, 3.6 + (i % 3) * 1.8, 2.2, 7), capMat);
        topPlateau.position.y = (18 + (i % 4) * 6) * 0.5 + 0.8;
        peakGrp.add(topPlateau);
        peakGrp.position.set(side * dist, baseY, z);
        scene.add(peakGrp);
        props.push({ mesh: peakGrp, baseY, phase: i * 0.9 });
      }

      // Carved Floating Lotus Lantern Pillars lining the Celestial Bridge
      for (let z = -36; z <= 36; z += 12) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 4.2, 8), new THREE.MeshStandardMaterial({ color: 0xc8cfe0, roughness: 0.4 }));
          post.position.set(side * 11.2, 2.1, z);
          scene.add(post);
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), violetGlow);
          crystal.position.set(side * 11.2, 5.1, z);
          scene.add(crystal);
          props.push({ mesh: crystal, baseY: 5.1, phase: z * 0.3 + side });
        }
      }

      // Ambient High-Altitude BTTH Spatial Cracks tearing across the distant heavens!
      const crackMat = new THREE.MeshBasicMaterial({ color: 0xf4dcff, side: THREE.DoubleSide, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending });
      const crackHalo = new THREE.MeshBasicMaterial({ color: 0x9b4dff, side: THREE.DoubleSide, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending });
      for (const [cx, cy, cz, rz, sc] of [
        [-28, 22, 18, 0.32, 1.1],
        [32, 26, 28, -0.26, 1.35],
        [-36, 18, -14, -0.18, 0.95],
        [24, 30, -24, 0.42, 1.2]
      ]) {
        const grp = new THREE.Group();
        grp.position.set(cx, cy, cz);
        grp.rotation.z = rz;
        grp.lookAt(0, cy * 0.5, 0);
        const core = new THREE.Mesh(new THREE.PlaneGeometry(0.32 * sc, 9.5 * sc), crackMat);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.45 * sc, 10.5 * sc), crackHalo);
        halo.position.z = -0.1;
        grp.add(core, halo);
        scene.add(grp);
      }

      particles = createAtmosphericParticles(340, 0xd89eff, 110, 32, 0.28);
      scene.add(particles);
    }

    worlds.push({
      ...def,
      scene,
      sky,
      particles,
      props,
      portals: []
    });
  }

  // Helper to instantiate one of the 6 portal architectures!
  function buildByStyle(styleIdx, rt) {
    if (styleIdx === 0) return buildReturnalDiamondPortal(rt);
    if (styleIdx === 1) return buildShatteredCubeRiftPortal(rt, 0xff6b24);
    if (styleIdx === 2) return buildGoldenMonolithPortal(rt);
    if (styleIdx === 3) return buildSciFiCircularPortal(rt);
    if (styleIdx === 4) return buildEmeraldTemplePortal(rt);
    return buildBTTHSpatialRiftPortal(rt, 0xa855ff);
  }

  const N = worlds.length;

  // Wire up the 6-World Bidirectional Dimensional Portal Ring!
  // In World i:
  //   - Forward Hero Portal at z = +26 (facing -Z toward player) -> teleports to World (i+1)%N at z = -18!
  //   - Return Portal at z = -28 (facing +Z toward player) -> teleports back to World (i+N-1)%N at z = +16!
  for (let i = 0; i < N; i++) {
    const nextW = (i + 1) % N;
    const prevW = (i + N - 1) % N;

    // 1. Forward Hero Portal (World i's signature portal architecture!)
    const fwdRT = new THREE.WebGLRenderTarget(rtWidth, rtHeight, rtOpts);
    const fwdBuilt = buildByStyle(i, fwdRT);
    fwdBuilt.root.position.set(0, 0, 26);
    fwdBuilt.root.rotation.y = Math.PI; // Faces -Z toward approaching vehicle!
    worlds[i].scene.add(fwdBuilt.root);
    worlds[i].portals.push({
      id: `w${i}_fwd`,
      label: worlds[i].portalName,
      destWorldId: nextW,
      destSpawnPos: new THREE.Vector3(0, 0, -18),
      destSpawnYaw: 0, // Continue driving forward (+Z) seamlessly in the new world!
      pos: new THREE.Vector3(0, 0, 26),
      facingYaw: Math.PI,
      renderTarget: fwdRT,
      built: fwdBuilt,
      openTarget: 1.0,
      openProgress: 1.0,
      isHero: true
    });

    // 2. Return Portal (shows the previous world's architecture & live window behind you!)
    const backRT = new THREE.WebGLRenderTarget(rtWidth, rtHeight, rtOpts);
    const backBuilt = buildByStyle(prevW, backRT);
    backBuilt.root.position.set(0, 0, -28);
    backBuilt.root.rotation.y = 0; // Faces +Z toward player!
    worlds[i].scene.add(backBuilt.root);
    worlds[i].portals.push({
      id: `w${i}_back`,
      label: `Return: ${worlds[prevW].portalName}`,
      destWorldId: prevW,
      destSpawnPos: new THREE.Vector3(0, 0, 16),
      destSpawnYaw: Math.PI,
      pos: new THREE.Vector3(0, 0, -28),
      facingYaw: 0,
      renderTarget: backRT,
      built: backBuilt,
      openTarget: 1.0,
      openProgress: 1.0,
      isHero: false
    });
  }

  return worlds;
}
