import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * AAA REAL-TIME MULTI-WORLD PORTAL EVENT-HORIZON SHADER
 * -----------------------------------------------------
 * Projects the LIVE WebGLRenderTarget of the destination world in true screen-space
 * perspective (real 3D parallax as you move around the portal!) blended with liquid
 * refraction waves, swirling plasma caustics, concentric ripples & glowing rim corona!
 */
export function createPortalSurfaceMaterial(renderTarget, accentHex, styleIndex = 0, baseOpacity = 0.96) {
  const accent = new THREE.Color(accentHex);
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uDestTex:   { value: renderTarget.texture },
      uTime:      { value: 0 },
      uOpen:      { value: 1.0 },
      uOpacity:   { value: baseOpacity }, // 0.45..0.65 = semi-transparent luminous veil; 0.96..1.0 = solid opaque portal
      uAccent:    { value: accent },
      uStyle:     { value: styleIndex }, // 0=ReturnalCyan, 1=MagmaRift, 2=GoldenNebula, 3=SciFiVortex, 4=EmeraldRipples, 5=BTTHSpatialTear
      uRes:       { value: new THREE.Vector2(1280, 720) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec4 vClipPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        vec4 cp = projectionMatrix * mvPos;
        vClipPos = cp;
        gl_Position = cp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDestTex;
      uniform float uTime;
      uniform float uOpen;
      uniform float uOpacity;
      uniform vec3 uAccent;
      uniform float uStyle;
      varying vec2 vUv;
      varying vec4 vClipPos;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpen <= 0.01) discard;

        // True screen-space UV of the LIVE destination world camera!
        vec2 screenUv = (vClipPos.xy / max(0.0001, vClipPos.w)) * 0.5 + 0.5;

        // Centered local aperture coordinates (-1..+1)
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Grazing-angle Fresnel boost (gives semi-transparent portals realistic glassy energy refraction!)
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.2);

        // Animated liquid/plasma distortion field specific to each portal style!
        float n1 = fbm(p * 3.2 + vec2(uTime * 0.35, -uTime * 0.28));
        float n2 = fbm(p * 6.4 - vec2(uTime * 0.55, uTime * 0.42));

        float swirl = sin(r * 14.0 - uTime * 3.8 + ang * 3.0 + n1 * 4.5);
        float ripple = sin(r * 22.0 - uTime * 4.6 + n2 * 2.5);

        // Edge mask (keeps outer frame bright with swirling energy while center reveals the OTHER WORLD clearly!)
        float rimDist = uStyle > 1.5 && uStyle < 2.5
          ? max(abs(p.x), abs(p.y))
          : (uStyle > 4.5 ? clamp(abs(p.x) * 1.15 + abs(p.y) * 0.55, 0.0, 1.2) : r);
        float edgeCorona = smoothstep(0.45, 0.98, rimDist);

        // Gentle liquid refraction warp of the live destination world texture
        float warpStrength = (0.010 + edgeCorona * 0.026) * uOpen;
        vec2 warp = vec2(
          cos(ang + uTime * 1.4) * swirl + (n1 - 0.5),
          sin(ang - uTime * 1.2) * ripple + (n2 - 0.5)
        ) * warpStrength;

        vec2 sampleUv = clamp(screenUv + warp, vec2(0.004), vec2(0.996));
        vec2 chroma = (p / max(0.25, r)) * (uStyle > 4.5 ? 0.012 : 0.006) * edgeCorona;
        float cR = texture2D(uDestTex, clamp(sampleUv + chroma, 0.004, 0.996)).r;
        float cG = texture2D(uDestTex, sampleUv).g;
        float cB = texture2D(uDestTex, clamp(sampleUv - chroma, 0.004, 0.996)).b;
        vec3 destWorld = vec3(cR, cG, cB);

        // Style-specific energy overlay!
        float energy = 0.0;
        vec3 col = destWorld;
        if (uStyle < 0.5) {
          // 0: Returnal Diamond — swirling electric cyan plasma tendrils around a semi-transparent center window
          float tendrils = smoothstep(0.54, 0.85, fbm(vec2(ang * 2.5 + uTime * 0.4, r * 4.5 - uTime * 0.7)));
          energy = edgeCorona * 0.85 + tendrils * (0.28 + edgeCorona * 0.65);
        } else if (uStyle < 1.5) {
          // 1: Shattered-Cube Rift — blazing volcanic/dimensional fire wisps + glowing heart
          float flames = fbm(vec2(p.x * 3.5, p.y * 2.2 - uTime * 1.1));
          energy = edgeCorona * 0.92 + smoothstep(0.48, 0.85, flames) * 0.55;
        } else if (uStyle < 2.5) {
          // 2: Golden Monolith — luminous billowing cosmic nebula mist curtain with bright lower sun-core
          float neb = fbm(p * 2.4 + vec2(0.0, -uTime * 0.35));
          float coreGlow = exp(-length(p - vec2(0.0, -0.45)) * 2.4) * 0.65;
          energy = edgeCorona * 0.68 + neb * 0.38 + coreGlow;
        } else if (uStyle < 3.5) {
          // 3: Sci-Fi Circular Hydraulic Stargate — intense cyan rotational wormhole bands
          float bands = 0.5 + 0.5 * sin(r * 18.0 - uTime * 5.2 + ang * 2.0);
          energy = edgeCorona * 0.95 + bands * (0.20 + edgeCorona * 0.55);
        } else if (uStyle < 4.5) {
          // 4: Ancient Emerald Temple Gate — crisp concentric liquid-emerald ripples!
          float rings = pow(0.5 + 0.5 * sin(r * 24.0 - uTime * 3.8 + n1 * 2.2), 2.2);
          energy = edgeCorona * 0.88 + rings * (0.28 + edgeCorona * 0.45);
        } else {
          // 5: BATTLE THROUGH THE HEAVENS (BTTH) SPATIAL TEAR — abyssal dark void edge,
          // crackling silver-violet spatial lightning arcs & razor-bright torn spacetime seam!
          float boltNoise = abs(fbm(vec2(p.x * 7.5 + sin(uTime * 4.5) * 0.6, p.y * 3.8 - uTime * 1.9)) - 0.5);
          float lightning = smoothstep(0.075, 0.008, boltNoise) * (0.35 + edgeCorona * 0.95);
          float abyssBand = smoothstep(0.32, 0.86, rimDist) * (1.0 - smoothstep(0.84, 0.99, rimDist));
          vec3 voidDark = vec3(0.02, 0.008, 0.06);
          destWorld = mix(destWorld * 1.12, voidDark, abyssBand * 0.82);
          energy = pow(edgeCorona, 1.8) * 1.15 + lightning * 1.1;
        }

        vec3 glowCol = mix(uAccent, vec3(1.0, 0.97, 1.0), smoothstep(0.62, 1.18, energy));
        col = mix(destWorld * 1.08, glowCol * 1.38, clamp(energy * 0.74, 0.0, 0.90));
        col += uAccent * (pow(edgeCorona, 2.1) * 1.15 + fresnel * 0.45);

        // Opening iris/dissolve reveal animation
        float openMask = smoothstep(1.0 - uOpen * 1.18, 1.0 - uOpen * 0.82, 1.0 - rimDist * 0.85 + (n1 - 0.5) * 0.25);

        // True Semi-Transparent vs. Opaque alpha curve:
        // Semi-transparent portals (uOpacity ~ 0.48..0.62) let the world behind show subtly through the center
        // while staying richly luminous along plasma tendrils, Fresnel grazing angles, and the outer corona!
        float localAlpha = mix(uOpacity, 1.0, clamp(edgeCorona * 0.78 + energy * 0.38 + fresnel * 0.45, 0.0, 1.0));
        float alpha = clamp(openMask * localAlpha, 0.0, 1.0);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Helper: Build a diamond-shaped plane geometry (for Returnal & Emerald Temple portals!)
 */
function createDiamondSurfaceGeometry(halfW, halfH) {
  const verts = new Float32Array([
    0,      halfH, 0,
    halfW,  0,     0,
    0,     -halfH, 0,
   -halfW,  0,     0,
    0,      0,     0
  ]);
  const uvs = new Float32Array([
    0.5, 1.0,
    1.0, 0.5,
    0.5, 0.0,
    0.0, 0.5,
    0.5, 0.5
  ]);
  const idx = [4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * PORTAL 1 (Ref: 1fefb3fd...jpg) — RETURNAL MONOLITHIC DIAMOND ALIEN WARP GATE
 * Beveled weathered stone-alloy diamond monolith, twin towering split crown pylons,
 * recessed cyan plasma conduits, glowing circular keystone eye, stepped dais,
 * and live swirling cyan event horizon!
 */
export function buildReturnalDiamondPortal(renderTarget) {
  const root = new THREE.Group();
  root.name = 'ReturnalDiamondPortal';

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c646b, roughness: 0.72, metalness: 0.28 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x383e44, roughness: 0.80, metalness: 0.22 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: 0x62f4ff, emissive: 0x26d8ff, emissiveIntensity: 1.9, roughness: 0.25 });

  const centerY = 6.2;
  const r = 4.55; // Diamond radius (wide enough for a full vehicle to drive right through!)

  // 4 Monumental Beveled Diamond Frame Beams
  const beamGeo = new THREE.BoxGeometry(6.95, 1.35, 2.35);
  const innerTrimGeo = new THREE.BoxGeometry(6.45, 0.36, 2.55);
  const conduitGeo = new THREE.BoxGeometry(4.6, 0.14, 2.62);
  const conduitMeshes = [];

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI * 0.5) + Math.PI * 0.25;
    const grp = new THREE.Group();
    grp.position.set(Math.cos(ang) * r * 0.78, centerY + Math.sin(ang) * r * 0.78, 0);
    grp.rotation.z = ang + Math.PI * 0.5;

    const beam = new THREE.Mesh(beamGeo, stoneMat);
    beam.castShadow = true;
    beam.receiveShadow = true;
    grp.add(beam);

    const trim = new THREE.Mesh(innerTrimGeo, darkStone);
    trim.position.y = -0.62;
    grp.add(trim);

    // Recessed glowing cyan alien conduit bars along all 4 beveled edges
    const cond = new THREE.Mesh(conduitGeo, cyanMat.clone());
    cond.position.y = -0.35;
    grp.add(cond);
    conduitMeshes.push(cond);
    root.add(grp);
  }

  // Heavy Left & Right Diamond Shoulder Locking Clamps + Power Cables
  for (const side of [-1, 1]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.45, 2.75), darkStone);
    clamp.position.set(side * 5.25, centerY, 0);
    clamp.castShadow = true;
    root.add(clamp);

    // Grounded curved conduit buttress legs
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.4, 2.2), darkStone);
    leg.position.set(side * 4.25, 2.65, 0);
    leg.rotation.z = side * 0.24;
    root.add(leg);
  }

  // Twin Towering Split Alien Crown Pylons + Glowing Circular Keystone Eye at Top Apex!
  for (const side of [-1, 1]) {
    const spire = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.2, 1.85), stoneMat);
    spire.position.set(side * 0.85, centerY + 6.45, -0.15);
    spire.rotation.z = -side * 0.08;
    spire.castShadow = true;
    root.add(spire);
  }
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.25, 2.55), darkStone);
  keystone.position.set(0, centerY + 4.95, 0);
  root.add(keystone);

  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), cyanMat);
  eyeRing.position.set(0, centerY + 5.25, 1.32);
  root.add(eyeRing);

  // Broad Stepped Stone Approach Dais & Drive-Up Ramp!
  const dais = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.95, 6.2), darkStone);
  dais.position.set(0, 0.45, 0);
  dais.receiveShadow = true;
  root.add(dais);
  for (const dir of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 3.8), stoneMat);
    ramp.position.set(0, 0.42, dir * 4.65);
    ramp.rotation.x = dir * 0.20;
    ramp.receiveShadow = true;
    root.add(ramp);
  }

  // LIVE Multi-World Diamond Event Horizon Mesh (SEMI-TRANSPARENT Crystalline Cyan Veil!)
  const defaultOpacity = 0.56;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, 0x55eeff, 0, defaultOpacity);
  const surfaceMesh = new THREE.Mesh(createDiamondSurfaceGeometry(4.45, 4.45), surfaceMat);
  surfaceMesh.position.set(0, centerY, 0);
  root.add(surfaceMesh);

  const glowLight = new THREE.PointLight(0x4ae8ff, 4.5, 32);
  glowLight.position.set(0, centerY, 2.5);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Semi-Transparent (56%)',
    apertureCenterY: centerY,
    apertureRadius: 4.3,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      surfaceMat.uniforms.uOpen.value = openVal;
      glowLight.intensity = 1.0 + openVal * 4.8 + Math.sin(time * 3.5) * 0.4;
      for (let i = 0; i < conduitMeshes.length; i++) {
        conduitMeshes[i].material.emissiveIntensity = 0.4 + openVal * (1.8 + Math.sin(time * 4.2 + i) * 0.45);
      }
    }
  };
}

/**
 * PORTAL 2 (Ref: c1f07590...jpg) — FLOATING SHATTERED-CUBE DIMENSIONAL RIFT ARCH
 * 170+ levitating fractured basalt cubes, cylindrical monolith rings & orbiting stone shards
 * framing a blazing molten-amber / volcanic dimensional rift with glowing magma threshold!
 */
export function buildShatteredCubeRiftPortal(renderTarget, accentHex = 0xff6b24) {
  const root = new THREE.Group();
  root.name = 'ShatteredCubeRiftPortal';

  const basaltA = new THREE.MeshStandardMaterial({ color: 0x3b3f4a, roughness: 0.86, metalness: 0.14 });
  const basaltB = new THREE.MeshStandardMaterial({ color: 0x505563, roughness: 0.80, metalness: 0.18 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff8c22, emissive: accentHex, emissiveIntensity: 2.2, roughness: 0.35 });

  const centerY = 5.6;
  const orbitingBlocks = [];

  let seed = 4217;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // Build towering jagged fractured-cube arch (165 stone cubes & cylindrical monolith fragments!)
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.75, 10);
  cylGeo.rotateX(Math.PI * 0.5);

  for (let i = 0; i < 165; i++) {
    // Distribute around a towering irregular horseshoe arch leaving a 7.2m wide x 9.6m tall center drive-through!
    const t = i / 165;
    let bx, by, bz;
    const isOuterFloat = i >= 120;
    if (!isOuterFloat) {
      // Dense jagged stone arch body
      const archAng = -0.18 * Math.PI + t * 1.36 * Math.PI * (165 / 120);
      const radX = 4.35 + rand() * 3.1;
      const radY = 5.15 + rand() * 3.4;
      bx = Math.cos(archAng) * radX;
      by = Math.max(0.5, 4.6 + Math.sin(archAng) * radY + (rand() - 0.3) * 1.6);
      bz = (rand() - 0.5) * 3.2;
    } else {
      // Levitating detached cubes & cylinders floating around the upper monolith tower!
      const ang = rand() * Math.PI * 1.4 - 0.2 * Math.PI;
      const rad = 6.8 + rand() * 4.2;
      bx = Math.cos(ang) * rad;
      by = Math.max(2.0, 6.0 + Math.sin(ang) * rad + rand() * 3.5);
      bz = (rand() - 0.5) * 5.2;
    }

    const useCyl = (i % 7 === 0);
    const mesh = new THREE.Mesh(useCyl ? cylGeo : boxGeo, i % 2 === 0 ? basaltA : basaltB);
    const sx = 0.65 + rand() * 1.55;
    const sy = 0.55 + rand() * 1.35;
    const sz = 0.65 + rand() * 1.45;
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(bx, by, bz);
    mesh.rotation.set((rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);

    orbitingBlocks.push({
      mesh,
      baseX: bx, baseY: by, baseZ: bz,
      floatAmp: isOuterFloat ? (0.45 + rand() * 0.85) : (0.12 + rand() * 0.25),
      phase: rand() * Math.PI * 2,
      speed: 0.7 + rand() * 1.3,
      isOuter: isOuterFloat
    });
  }

  // Molten Lava / Energy Cascade Threshold Base (exact signature floor glow from reference!)
  const lavaPool = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.34, 4.6), lavaMat);
  lavaPool.position.set(0, 0.16, 0);
  root.add(lavaPool);

  // LIVE Dimensional Rift Surface (SOLID OPAQUE Volcanic Rift Window!)
  const defaultOpacity = 0.99;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, accentHex, 1, defaultOpacity);
  const surfaceMesh = new THREE.Mesh(new THREE.CircleGeometry(4.55, 28), surfaceMat);
  surfaceMesh.scale.set(0.92, 1.18, 1);
  surfaceMesh.position.set(0, centerY, 0);
  root.add(surfaceMesh);

  const glowLight = new THREE.PointLight(accentHex, 5.5, 36);
  glowLight.position.set(0, centerY, 2.2);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Solid Opaque (99%)',
    apertureCenterY: centerY,
    apertureRadius: 4.3,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      surfaceMat.uniforms.uOpen.value = openVal;
      glowLight.intensity = 1.2 + openVal * 5.2 + Math.sin(time * 5.0) * 0.65;
      // Magnetic levitation mechanic: cubes pull tighter & hover dynamically when portal activates!
      for (const b of orbitingBlocks) {
        const hover = Math.sin(time * b.speed + b.phase) * b.floatAmp * (0.3 + openVal * 0.9);
        const pull = b.isOuter ? (1.0 - openVal * 0.16) : 1.0;
        b.mesh.position.set(b.baseX * pull, b.baseY + hover, b.baseZ);
        if (b.isOuter) {
          b.mesh.rotation.y += 0.004 * (0.2 + openVal);
        }
      }
    }
  };
}

/**
 * PORTAL 3 (Ref: 99925077...jpg) — TOWERING GOLDEN NEBULAR MONOLITH GATE
 * Twin colossal stepped brutalist titanium/obsidian obelisk pylons rising from rocky buttresses,
 * framing a tall vertical golden-ivory swirling cosmic nebula curtain!
 */
export function buildGoldenMonolithPortal(renderTarget) {
  const root = new THREE.Group();
  root.name = 'GoldenMonolithPortal';

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.56, metalness: 0.48 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.65, metalness: 0.40 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x484644, roughness: 0.92, metalness: 0.06 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfff0ba, emissive: 0xffc852, emissiveIntensity: 2.0, roughness: 0.22 });

  const apertureW = 7.4;
  const apertureH = 14.5;
  const seamLights = [];

  for (const side of [-1, 1]) {
    // Colossal vertical stepped monolith pylon (16.5m tall!)
    const mainPylon = new THREE.Mesh(new THREE.BoxGeometry(2.15, 16.4, 3.2), metalMat);
    mainPylon.position.set(side * (apertureW * 0.5 + 1.05), 8.2, 0);
    mainPylon.castShadow = true;
    mainPylon.receiveShadow = true;
    root.add(mainPylon);

    // Tapered outer armored armor plates & sculpted mechanical bevels
    const midArmor = new THREE.Mesh(new THREE.BoxGeometry(1.45, 11.2, 3.55), darkMetal);
    midArmor.position.set(side * (apertureW * 0.5 + 1.85), 5.6, 0);
    midArmor.castShadow = true;
    root.add(midArmor);

    const crownTip = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.2, 2.6), metalMat);
    crownTip.position.set(side * (apertureW * 0.5 + 0.95), 17.2, 0);
    crownTip.rotation.z = side * 0.25;
    root.add(crownTip);

    // Sloped rocky mountain buttress bracing each pylon into the terrain (exact reference silhouette!)
    const buttress = new THREE.Mesh(new THREE.ConeGeometry(4.4, 9.2, 5), rockMat);
    buttress.position.set(side * (apertureW * 0.5 + 4.1), 4.2, 0.2);
    buttress.rotation.z = side * 0.28;
    buttress.castShadow = true;
    root.add(buttress);

    // Vertical golden plasma energy seam running up the inside edge of each pylon
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.18, apertureH, 0.55), goldMat.clone());
    seam.position.set(side * (apertureW * 0.5 + 0.02), apertureH * 0.5, 0);
    root.add(seam);
    seamLights.push(seam);
  }

  // Thin luminous top energy lintel bar
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(apertureW + 0.4, 0.28, 0.65), goldMat.clone());
  topBar.position.set(0, apertureH + 0.1, 0);
  root.add(topBar);
  seamLights.push(topBar);

  // LIVE Tall Rectangular Golden Nebula Event Horizon Curtain (SEMI-TRANSPARENT Astral Mist!)
  const defaultOpacity = 0.50;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, 0xffd56b, 2, defaultOpacity);
  const surfaceMesh = new THREE.Mesh(new THREE.PlaneGeometry(apertureW, apertureH), surfaceMat);
  surfaceMesh.position.set(0, apertureH * 0.5, 0);
  root.add(surfaceMesh);

  const glowLight = new THREE.PointLight(0xffd87a, 5.2, 40);
  glowLight.position.set(0, 6.2, 3.0);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Semi-Transparent (50%)',
    apertureCenterY: 6.0,
    apertureRadius: 4.5,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      surfaceMat.uniforms.uOpen.value = openVal;
      // Nebula curtain drops vertically from the top lintel as the gate activates!
      surfaceMesh.scale.y = Math.max(0.01, openVal);
      surfaceMesh.position.y = apertureH - (apertureH * 0.5 * Math.max(0.01, openVal));
      glowLight.intensity = 1.0 + openVal * 5.0 + Math.sin(time * 2.8) * 0.4;
      for (const s of seamLights) s.material.emissiveIntensity = 0.4 + openVal * 2.2;
    }
  };
}

/**
 * PORTAL 4 (Ref: e5265a66...jpg) — INDUSTRIAL SCI-FI CIRCULAR HYDRAULIC STARGATE RING
 * Heavy ribbed circular steel ring, twin articulated YELLOW & GUNMETAL hydraulic iris blast-clamps
 * that physically swing open on hydraulic arms when the portal activates, glowing white LED strips,
 * armored grated entry ramp & whirling deep-cyan wormhole vortex!
 */
export function buildSciFiCircularPortal(renderTarget) {
  const root = new THREE.Group();
  root.name = 'SciFiCircularPortal';

  const steelMat  = new THREE.MeshStandardMaterial({ color: 0x67727e, roughness: 0.36, metalness: 0.78 });
  const darkMat   = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.48, metalness: 0.65 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe6a825, roughness: 0.38, metalness: 0.35 });
  const redMat    = new THREE.MeshStandardMaterial({ color: 0xb83526, roughness: 0.46, metalness: 0.32 });
  const ledMat    = new THREE.MeshStandardMaterial({ color: 0xe8faff, emissive: 0x7aeaff, emissiveIntensity: 2.0, roughness: 0.15 });

  const centerY = 5.1;
  const ringR = 4.65;

  // Heavy Outer Ribbed Circular Titanium Ring + Inner Rotating Indexing Ring!
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(ringR + 0.55, 0.72, 12, 36), steelMat);
  outerRing.position.set(0, centerY, 0);
  outerRing.castShadow = true;
  root.add(outerRing);

  const innerRingGroup = new THREE.Group();
  innerRingGroup.position.set(0, centerY, 0);
  const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(ringR - 0.15, 0.32, 10, 36), darkMat);
  innerRingGroup.add(innerTorus);
  // 16 Radial Machined Chevron Ribs around the rotating inner ring!
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 1.15), i % 4 === 0 ? yellowMat : steelMat);
    rib.position.set(Math.cos(a) * (ringR + 0.18), Math.sin(a) * (ringR + 0.18), 0);
    rib.rotation.z = a + Math.PI * 0.5;
    innerRingGroup.add(rib);
  }
  root.add(innerRingGroup);

  // TWIN ARTICULATED YELLOW & GUNMETAL HYDRAULIC BLAST-CLAMP DOORS (exact signature feature of Ref 4!)
  // They sit folded across the portal aperture when closed, and physically swing 92 deg wide open on activation!
  const clampPivots = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (ringR + 0.65), centerY, 0.85);

    // Dark gunmetal hydraulic yoke housing + glowing white LED telemetry bars + red accent trim!
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.65, 3.35, 0.75), darkMat);
    yoke.position.set(-side * 0.45, 0, 0);
    yoke.castShadow = true;
    pivot.add(yoke);

    for (const ly of [-0.95, 0.95]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.82), ledMat);
      led.position.set(-side * 0.55, ly, 0);
      led.rotation.z = side * (ly > 0 ? -0.45 : 0.45);
      pivot.add(led);
    }

    // Iconic Heavy Yellow Tubular Roll-Cage Blast Shield Frame!
    const frameGrp = new THREE.Group();
    frameGrp.position.set(-side * 2.55, 0, 0.25);
    const barH = new THREE.BoxGeometry(2.85, 0.24, 0.26);
    const barV = new THREE.BoxGeometry(0.24, 2.75, 0.26);
    for (const fy of [-1.28, 1.28]) {
      const b = new THREE.Mesh(barH, yellowMat);
      b.position.y = fy;
      frameGrp.add(b);
    }
    for (const fx of [-1.32, 1.32]) {
      const b = new THREE.Mesh(barV, yellowMat);
      b.position.x = fx;
      frameGrp.add(b);
    }
    // Inner armored translucent blast visor grille
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.3, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x354452, roughness: 0.3, metalness: 0.7, transparent: true, opacity: 0.55 })
    );
    frameGrp.add(visor);
    pivot.add(frameGrp);

    // Red structural side hydraulic arm
    const redArm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.32), redMat);
    redArm.position.set(-side * 0.8, 1.45, 0.2);
    pivot.add(redArm);

    root.add(pivot);
    clampPivots.push({ pivot, side });
  }

  // Heavy Armored Grated Drive-Through Entry Ramp (matching Ref 4!)
  const rampBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 4.4), darkMat);
  rampBase.position.set(0, 0.28, 0);
  rampBase.receiveShadow = true;
  root.add(rampBase);
  for (const dir of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.28, 3.2), steelMat);
    slope.position.set(0, 0.26, dir * 3.4);
    slope.rotation.x = dir * 0.16;
    slope.receiveShadow = true;
    root.add(slope);
  }

  // LIVE Circular Wormhole Event Horizon (SOLID OPAQUE Sci-Fi Plasma Window!)
  const defaultOpacity = 0.98;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, 0x3ad4ff, 3, defaultOpacity);
  const surfaceMesh = new THREE.Mesh(new THREE.CircleGeometry(ringR - 0.15, 36), surfaceMat);
  surfaceMesh.position.set(0, centerY, 0);
  root.add(surfaceMesh);

  const glowLight = new THREE.PointLight(0x3ad4ff, 5.0, 34);
  glowLight.position.set(0, centerY, 2.8);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Solid Opaque (98%)',
    apertureCenterY: centerY,
    apertureRadius: ringR - 0.3,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      // Wormhole ignites once the yellow hydraulic blast clamps clear 30%!
      const vortexOpen = THREE.MathUtils.clamp((openVal - 0.22) / 0.78, 0, 1);
      surfaceMat.uniforms.uOpen.value = vortexOpen;
      glowLight.intensity = 0.8 + vortexOpen * 4.8 + Math.sin(time * 4.0) * 0.35;

      // Inner chevron ring rotates smoothly while portal is active!
      innerRingGroup.rotation.z += (0.002 + vortexOpen * 0.014);

      // Twin yellow/gunmetal hydraulic blast clamps physically swing 98 deg wide open!
      const clampSwing = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(openVal / 0.65, 0, 1), 0, 1);
      for (const cp of clampPivots) {
        cp.pivot.rotation.y = -cp.side * clampSwing * 1.68;
      }
    }
  };
}

/**
 * PORTAL 5 (Ref: 938ca46a...jpg) — ANCIENT ENGRAVED EMERALD DIAMOND TEMPLE GATE
 * 45-degree triangular/diamond stepped stone monolith flanked by sloped triangular buttresses,
 * engraved glowing emerald glyph panels, ceremonial plaza with flanking rune cubes + glowing
 * cyan holographic dialing pedestal, and rippling concentric emerald liquid vortex!
 */
export function buildEmeraldTemplePortal(renderTarget) {
  const root = new THREE.Group();
  root.name = 'EmeraldTemplePortal';

  const stoneMat  = new THREE.MeshStandardMaterial({ color: 0x627379, roughness: 0.68, metalness: 0.22 });
  const darkCarve = new THREE.MeshStandardMaterial({ color: 0x222c30, roughness: 0.78, metalness: 0.18 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x5eff88, emissive: 0x1ee665, emissiveIntensity: 1.9, roughness: 0.25 });
  const holoMat   = new THREE.MeshStandardMaterial({ color: 0x6ef4ff, emissive: 0x2ee4ff, emissiveIntensity: 2.2, transparent: true, opacity: 0.78 });

  const centerY = 5.4;
  const runePanels = [];

  // Massive 45-deg Stepped Diamond Temple Arch Frame
  const archBeamGeo = new THREE.BoxGeometry(7.8, 1.45, 2.45);
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI * 0.5 + Math.PI * 0.25;
    const grp = new THREE.Group();
    grp.position.set(Math.cos(ang) * 4.35, centerY + Math.sin(ang) * 4.35, 0);
    grp.rotation.z = ang + Math.PI * 0.5;
    const beam = new THREE.Mesh(archBeamGeo, stoneMat);
    beam.castShadow = true;
    beam.receiveShadow = true;
    grp.add(beam);

    // Deeply recessed engraved glyph frieze panel + glowing emerald rune core
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.65, 2.58), darkCarve);
    grp.add(frieze);
    const rune = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 2.66), emeraldMat.clone());
    grp.add(rune);
    runePanels.push(rune);
    root.add(grp);
  }

  // Heavy Top Keystone + Twin Sloped Triangular Temple Buttress Wings (exact silhouette of Ref 5!)
  const apexCap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.85), stoneMat);
  apexCap.position.set(0, centerY + 6.0, 0);
  apexCap.castShadow = true;
  root.add(apexCap);
  const apexGlyph = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 2.95), emeraldMat.clone());
  apexGlyph.position.set(0, centerY + 6.0, 0);
  root.add(apexGlyph);
  runePanels.push(apexGlyph);

  for (const side of [-1, 1]) {
    // Heavy mid-level horizontal shoulder block
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 2.8), stoneMat);
    shoulder.position.set(side * 6.0, centerY, 0);
    shoulder.castShadow = true;
    root.add(shoulder);

    // Sloped outer triangular temple buttress ramp descending to the plaza floor!
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.65, 2.55), stoneMat);
    wing.position.set(side * 7.8, 2.8, 0);
    wing.rotation.z = -side * 0.78;
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    const wingCarve = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.45), darkCarve);
    wingCarve.position.set(side * 7.5, 1.4, 0);
    root.add(wingCarve);
  }

  // Carved Ceremonial Plaza Floor + Flanking Rune Pedestal Cubes + Glowing Cyan Hologram Dialing Console!
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.55, 12.5), stoneMat);
  plaza.position.set(0, 0.25, 1.8);
  plaza.receiveShadow = true;
  root.add(plaza);

  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.58, 12.6), darkCarve);
  runner.position.set(0, 0.26, 1.8);
  root.add(runner);

  for (const [cx, cz] of [[-5.6, 4.8], [-3.8, 6.4], [5.6, 4.8], [3.8, 6.4]]) {
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), darkCarve);
    cube.position.set(cx, 1.05, cz);
    cube.castShadow = true;
    root.add(cube);
  }

  // Hologram Dialing Pedestal offset slightly beside the drive corridor so cars pass cleanly!
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 1.2), darkCarve);
  consoleBase.position.set(-4.2, 1.2, 3.2);
  root.add(consoleBase);
  const holoCube = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), holoMat);
  holoCube.position.set(-4.2, 2.65, 3.2);
  root.add(holoCube);

  // LIVE Concentric Rippling Emerald Liquid-Energy Event Horizon (SEMI-TRANSPARENT Jade Veil!)
  const defaultOpacity = 0.60;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, 0x3cff7a, 4, defaultOpacity);
  const surfaceMesh = new THREE.Mesh(createDiamondSurfaceGeometry(4.65, 4.65), surfaceMat);
  surfaceMesh.position.set(0, centerY, 0);
  root.add(surfaceMesh);

  const glowLight = new THREE.PointLight(0x3cff7a, 5.2, 36);
  glowLight.position.set(0, centerY, 2.6);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Semi-Transparent (60%)',
    apertureCenterY: centerY,
    apertureRadius: 4.5,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      surfaceMat.uniforms.uOpen.value = openVal;
      glowLight.intensity = 1.0 + openVal * 5.0 + Math.sin(time * 3.6) * 0.45;
      holoCube.rotation.y = time * 1.8;
      holoCube.position.y = 2.65 + Math.sin(time * 2.5) * 0.16;
      holoCube.scale.setScalar(0.35 + openVal * 0.75);
      for (let i = 0; i < runePanels.length; i++) {
        runePanels[i].material.emissiveIntensity = 0.35 + openVal * (1.8 + Math.sin(time * 4.5 - i * 0.8) * 0.55);
      }
    }
  };
}

/**
 * Helper: Jagged Lightning-Torn Spatial Tear Mesh (for Battle Through the Heavens Rifts!)
 * Builds a vertical cracked-reality almond/zigzag aperture tapering to razor-sharp tips.
 */
function createJaggedRiftGeometry(halfW, halfH, segments = 22, jagAmp = 0.55, seedInit = 1337) {
  let s = seedInit;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  const verts = [];
  const uvs = [];
  const indices = [];

  // Center spine + left jagged edge + right jagged edge per vertical slice
  for (let i = 0; i <= segments; i++) {
    const t = i / segments; // 0 (bottom tip) .. 1 (top tip)
    const y = (t * 2 - 1) * halfH;
    // Sharp tear profile: wide in the middle, razor-sharp pointed crack at top & bottom!
    const profile = Math.pow(Math.sin(t * Math.PI), 0.78);
    const spineShift = (i === 0 || i === segments) ? 0 : (rand() - 0.5) * jagAmp * 1.45 * profile;
    const jagL = (i === 0 || i === segments) ? 0 : (rand() - 0.45) * jagAmp * profile;
    const jagR = (i === 0 || i === segments) ? 0 : (rand() - 0.45) * jagAmp * profile;

    const wL = -halfW * profile + spineShift - Math.abs(jagL);
    const wR =  halfW * profile + spineShift + Math.abs(jagR);

    // 3 vertices per slice: left edge (0), center spine (1), right edge (2)
    verts.push(wL, y, 0,  spineShift, y, 0,  wR, y, 0);
    uvs.push(0.0, t,      0.5, t,            1.0, t);
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    // Left strip
    indices.push(r0, r0 + 1, r1 + 1,  r0, r1 + 1, r1);
    // Right strip
    indices.push(r0 + 1, r0 + 2, r1 + 2,  r0 + 1, r1 + 2, r1 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * PORTAL 6 — BATTLE THROUGH THE HEAVENS (斗破苍穹 / DOUPO CANGQIONG) DIMENSIONAL SPATIAL RIFT!
 * A raw jagged fracture ripped directly through the fabric of space itself — NO stone archway!
 * Features:
 *   - Tall jagged horizontal-tearing abyssal void crack with live destination world inside
 *   - Razor-bright silver-violet torn spatial rim & crackling 3D spatial lightning tendrils
 *   - 52 semi-transparent shattered-glass spacetime shards trembling & bursting outward on tear
 *   - Expanding translucent Dou Qi spatial distortion shockwave rings
 *   - Authentic BTTH tearing-apart mechanism ([E]): collapses into a glowing hairline space-crack,
 *     then rips violently apart horizontally!
 */
export function buildBTTHSpatialRiftPortal(renderTarget, accentHex = 0x9b5cff, scale = 1.0) {
  const root = new THREE.Group();
  root.name = 'BTTHSpatialRiftPortal';

  const centerY = 6.2 * scale;
  const riftGroup = new THREE.Group();
  riftGroup.position.set(0, centerY, 0);
  root.add(riftGroup);

  // 1. Outer Translucent Amethyst-Silver Spatial Distortion Halo (semi-transparent aura!)
  const auraGeo = createJaggedRiftGeometry(5.35 * scale, 6.85 * scale, 22, 0.72 * scale, 7717);
  const auraMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.z = -0.14;
  riftGroup.add(auraMesh);

  // 2. Razor-Bright Silver-White Torn Spacetime Fracture Rim (slightly larger than the dark void!)
  const rimGeo = createJaggedRiftGeometry(4.55 * scale, 6.35 * scale, 24, 0.58 * scale, 5151);
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xf0e4ff,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.z = -0.06;
  riftGroup.add(rimMesh);

  // 3. LIVE Abyssal Void Interior Window (uStyle = 5: solid opaque void edge + live destination world!)
  const defaultOpacity = 0.98;
  const surfaceMat = createPortalSurfaceMaterial(renderTarget, accentHex, 5, defaultOpacity);
  const surfaceGeo = createJaggedRiftGeometry(4.15 * scale, 5.95 * scale, 24, 0.52 * scale, 5151);
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  riftGroup.add(surfaceMesh);

  // 4. Razor-Thin Center Hairline Space Crack (stays visible & trembling even when rift is sealed!)
  const hairlineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18 * scale, 12.2 * scale),
    new THREE.MeshBasicMaterial({
      color: 0xf6eeff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  hairlineMesh.position.z = 0.08;
  riftGroup.add(hairlineMesh);

  // 5. 52 SEMI-TRANSPARENT SHATTERED-GLASS SPACETIME SHARDS flaking off the torn rift edges!
  const shards = [];
  const shardGeo = new THREE.OctahedronGeometry(0.65 * scale, 0);
  shardGeo.scale(0.55, 1.45, 0.16); // Sharp flat glass-like triangular crystal shard!

  let seed = 88421;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  for (let i = 0; i < 52; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = rand(); // vertical position along rift
    const y = (t * 2 - 1) * 5.9 * scale;
    const profile = Math.pow(Math.sin(t * Math.PI), 0.72);
    const edgeX = side * (3.75 * profile + 0.55 + rand() * 2.2) * scale;
    const edgeZ = (rand() - 0.5) * 2.8 * scale;

    const shardMat = new THREE.MeshPhysicalMaterial({
      color: i % 3 === 0 ? 0xd8c4ff : (i % 3 === 1 ? 0x7ae4ff : 0xffffff),
      emissive: i % 2 === 0 ? accentHex : 0x58c8ff,
      emissiveIntensity: 0.55 + rand() * 0.85,
      roughness: 0.08,
      metalness: 0.35,
      transparent: true,
      opacity: 0.38 + rand() * 0.28, // Truly semi-transparent shattered reality glass!
      side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(shardGeo, shardMat);
    const sc = 0.45 + rand() * 1.15;
    m.scale.set(sc, sc * (0.8 + rand() * 0.9), sc);
    m.position.set(edgeX, y, edgeZ);
    m.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    riftGroup.add(m);

    shards.push({
      mesh: m,
      side,
      baseX: edgeX,
      baseY: y,
      baseZ: edgeZ,
      phase: rand() * Math.PI * 2,
      speed: 1.2 + rand() * 2.4,
      rotSpd: (rand() - 0.5) * 1.8
    });
  }

  // 6. 18 Crackling 3D Spatial Lightning Arcs branching off the jagged rift perimeter!
  const bolts = [];
  const boltMatA = new THREE.MeshBasicMaterial({
    color: 0xe6d6ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const boltMatB = new THREE.MeshBasicMaterial({
    color: 0x78e8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
  });
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = 0.1 + (i / 18) * 0.8;
    const y = (t * 2 - 1) * 5.6 * scale;
    const profile = Math.pow(Math.sin(t * Math.PI), 0.75);
    const len = (1.4 + rand() * 2.4) * scale;
    const bolt = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.085 * scale, 0.085 * scale),
      i % 3 === 0 ? boltMatB.clone() : boltMatA.clone()
    );
    const bx = side * (3.95 * profile + len * 0.38) * scale;
    bolt.position.set(bx, y, (rand() - 0.5) * 0.7 * scale);
    bolt.rotation.z = side * (0.25 + (rand() - 0.5) * 1.35);
    bolt.rotation.y = (rand() - 0.5) * 0.7;
    riftGroup.add(bolt);
    bolts.push({ mesh: bolt, baseX: bx, side, phase: rand() * 30, freq: 8 + rand() * 14 });
  }

  // 7. 3 Expanding Translucent Dou Qi Spatial Distortion Shockwave Rings!
  const shockRings = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0x7eeeff : accentHex,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2 * scale, 4.55 * scale, 36), rMat);
    ring.scale.set(0.85, 1.32, 1);
    ring.position.z = (i - 1) * 0.35;
    riftGroup.add(ring);
    shockRings.push({ mesh: ring, offset: i / 3 });
  }

  const glowLight = new THREE.PointLight(accentHex, 6.2, 42 * scale);
  glowLight.position.set(0, centerY, 2.8 * scale);
  root.add(glowLight);

  return {
    root,
    surfaceMat,
    defaultOpacity,
    opacityLabel: 'Abyssal Void (98%) + Glass Shards (50%)',
    apertureCenterY: centerY,
    apertureRadius: 4.35 * scale,
    update(time, openVal) {
      surfaceMat.uniforms.uTime.value = time;
      surfaceMat.uniforms.uOpen.value = openVal;

      // Authentic BTTH Spatial Tear mechanic:
      // Rips horizontally open from a razor-thin vertical fracture seam!
      const tearX = Math.max(0.03, Math.pow(openVal, 0.78));
      surfaceMesh.scale.set(tearX, 0.92 + openVal * 0.08, 1);
      rimMesh.scale.set(Math.max(0.055, tearX * 1.03), 0.95 + openVal * 0.05, 1);
      auraMesh.scale.set(Math.max(0.10, tearX * 1.12), 0.96 + openVal * 0.04, 1);

      // Hairline fracture seam burns brightest right as space is tearing open or sealed!
      hairlineMesh.material.opacity = 0.28 + (1.0 - openVal) * 0.72 + Math.sin(time * 18.0) * 0.12;
      hairlineMesh.scale.x = 0.7 + (1.0 - openVal) * 1.3 + Math.sin(time * 24.0) * 0.25;

      glowLight.intensity = 1.4 + openVal * 5.6 + Math.sin(time * 9.0) * 0.65;

      // Shattered-glass spatial shards pull inward toward the hairline crack when sealed,
      // and burst outward & orbit chaotically when space tears open!
      for (const sh of shards) {
        const pull = 0.16 + openVal * 0.92;
        const jitter = Math.sin(time * sh.speed + sh.phase) * 0.28 * scale * (0.25 + openVal);
        sh.mesh.position.set(
          sh.baseX * pull + sh.side * Math.cos(time * sh.speed * 0.7 + sh.phase) * 0.18 * scale,
          sh.baseY + jitter,
          sh.baseZ * (0.3 + openVal * 0.8) + Math.sin(time * sh.speed * 0.5 + sh.phase) * 0.22 * scale
        );
        sh.mesh.rotation.x += sh.rotSpd * 0.012;
        sh.mesh.rotation.y += sh.rotSpd * 0.016;
      }

      // High-frequency spatial lightning crackling around the tear!
      for (const b of bolts) {
        const flicker = Math.sin(time * b.freq + b.phase);
        b.mesh.visible = flicker > -0.15;
        b.mesh.position.x = b.baseX * (0.14 + openVal * 0.90);
        b.mesh.material.opacity = Math.max(0.15, (0.5 + 0.5 * flicker) * (0.35 + openVal * 0.65));
      }

      // Expanding Dou Qi spatial distortion waves!
      for (const sr of shockRings) {
        const p = (time * 0.52 + sr.offset) % 1.0;
        const s = (0.45 + p * 1.15) * (0.25 + openVal * 0.85);
        sr.mesh.scale.set(s * 0.88, s * 1.32, 1);
        sr.mesh.material.opacity = (1.0 - p) * 0.42 * openVal;
      }
    }
  };
}

