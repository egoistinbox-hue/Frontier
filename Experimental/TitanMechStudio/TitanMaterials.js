/*==========================================================================================================================================
                                                        TITANMATERIALS.JS
==========================================================================================================================================*/
// Procedural PBR material library for Titan 1 & Titan 2 War Mechs (extracted from user's Blender 5.0 models)
// Upgrades base Blender color palettes with tactical metallic armor plates, panel-seam bump maps, weapon steel,
// glowing railgun/plasma energy coils, and PMREM studio/proving-ground reflection maps.

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function makeCanvas(w, h)
{
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function createArmorPlateTextures()
{
    const S = 512;
    const cBmp = makeCanvas(S, S), gb = cBmp.getContext('2d');
    const cRgh = makeCanvas(S, S), gr = cRgh.getContext('2d');

    gb.fillStyle = '#808080';
    gb.fillRect(0, 0, S, S);
    gr.fillStyle = '#868686';
    gr.fillRect(0, 0, S, S);

    // Subtle brushed steel grain + industrial speckle
    let seed = 78123;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 4200; i++)
    {
        const x = rand() * S, y = rand() * S, w = 4 + rand() * 18;
        const v = 112 + Math.floor(rand() * 32);
        gb.fillStyle = `rgb(${v},${v},${v})`;
        gb.fillRect(x, y, w, 1.5);
        const rv = 110 + Math.floor(rand() * 48);
        gr.fillStyle = `rgb(${rv},${rv},${rv})`;
        gr.fillRect(x, y, w, 2);
    }

    // Recessed armor panel seams & corner rivets
    gb.strokeStyle = '#383838';
    gb.lineWidth = 3;
    gr.strokeStyle = '#d4d4d4';
    gr.lineWidth = 3;
    for (let y = 0; y <= S; y += 128)
    {
        gb.beginPath(); gb.moveTo(0, y); gb.lineTo(S, y); gb.stroke();
        gr.beginPath(); gr.moveTo(0, y); gr.lineTo(S, y); gr.stroke();
    }
    for (let x = 0; x <= S; x += 128)
    {
        gb.beginPath(); gb.moveTo(x, 0); gb.lineTo(x, S); gb.stroke();
        gr.beginPath(); gr.moveTo(x, 0); gr.lineTo(x, S); gr.stroke();
    }
    // Corner hex bolts on plates
    for (let y = 0; y < S; y += 128)
    {
        for (let x = 0; x < S; x += 128)
        {
            for (const [dx, dy] of [[12, 12], [116, 12], [12, 116], [116, 116]])
            {
                gb.fillStyle = '#d8d8d8';
                gb.beginPath(); gb.arc(x + dx, y + dy, 3.2, 0, Math.PI * 2); gb.fill();
            }
        }
    }

    const bumpMap = new THREE.CanvasTexture(cBmp);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);

    const roughnessMap = new THREE.CanvasTexture(cRgh);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(2, 2);

    return { bumpMap, roughnessMap };
}

function createFloorGridTexture()
{
    const S = 512;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#1b2028';
    g.fillRect(0, 0, S, S);

    // Subtle concrete/steel deck panel variation
    let seed = 4099;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 3600; i++)
    {
        const v = 24 + Math.floor(rand() * 14);
        g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
        g.fillRect(rand() * S, rand() * S, 2 + rand() * 8, 2 + rand() * 8);
    }

    // Fine 1-meter tactical grid
    g.strokeStyle = 'rgba(72, 92, 116, 0.35)';
    g.lineWidth = 2;
    for (let i = 0; i <= S; i += 64)
    {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
    }

    // Major heavy steel deck expansion seams + subtle caution lane ticks
    g.strokeStyle = 'rgba(130, 165, 200, 0.45)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, S - 4, S - 4);

    // Yellow hazard chevrons along edges
    g.fillStyle = 'rgba(218, 162, 42, 0.55)';
    for (let i = 16; i < S; i += 64)
    {
        g.fillRect(10, i, 6, 24);
        g.fillRect(S - 16, i, 6, 24);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(18, 18);
    map.anisotropy = 16;
    return map;
}

export function createMechEnvironmentMap(renderer, preset = 'hangar')
{
    const W = 512, H = 256;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);
    if (preset === 'desert')
    {
        grad.addColorStop(0.00, '#2a4f7d');
        grad.addColorStop(0.45, '#d89b6a');
        grad.addColorStop(0.55, '#6e523a');
        grad.addColorStop(1.00, '#2b2016');
    }
    else if (preset === 'night')
    {
        grad.addColorStop(0.00, '#040812');
        grad.addColorStop(0.48, '#10203a');
        grad.addColorStop(0.55, '#09111d');
        grad.addColorStop(1.00, '#03050a');
    }
    else
    {
        // Tactical Hangar studio lighting strips
        grad.addColorStop(0.00, '#182433');
        grad.addColorStop(0.42, '#435870');
        grad.addColorStop(0.54, '#222b36');
        grad.addColorStop(1.00, '#0f141b');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Crisp overhead hangar softbox light strips for killer specular highlights on Titan armor!
    g.fillStyle = preset === 'night' ? 'rgba(90, 175, 255, 0.55)' : 'rgba(255, 248, 235, 0.92)';
    for (const sx of [60, 185, 310, 420])
    {
        g.fillRect(sx, 28, 48, 18);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    pmrem.dispose();
    return rt.texture;
}

export function createTitanMaterials()
{
    const plateTex = createArmorPlateTextures();
    const floorMap = createFloorGridTexture();

    // Preserves user's exact Blender color intent while adding realistic forged metallic PBR depth!
    const armorGunmetal = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#5a626d'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.018,
        roughnessMap: plateTex.roughnessMap,
        roughness: 0.44,
        metalness: 0.68,
        side: THREE.DoubleSide
    });

    const armorDarkFrame = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#22272e'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.012,
        roughness: 0.50,
        metalness: 0.78,
        side: THREE.DoubleSide
    });

    const armorCrimson = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#c81d25'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.015,
        roughness: 0.34,
        metalness: 0.42,
        clearcoat: 0.45,
        clearcoatRoughness: 0.28,
        side: THREE.DoubleSide
    });

    const armorStealthSlate = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#47515c'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.016,
        roughnessMap: plateTex.roughnessMap,
        roughness: 0.42,
        metalness: 0.72,
        side: THREE.DoubleSide
    });

    const weaponBarrelSteel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2c323b'),
        roughness: 0.32,
        metalness: 0.90
    });

    const weaponChrome = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b6c2cf'),
        roughness: 0.22,
        metalness: 0.95
    });

    const weaponCopperShroud = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#7a593d'),
        roughness: 0.38,
        metalness: 0.85
    });

    const brassAmmo = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#cfa346'),
        roughness: 0.28,
        metalness: 0.92
    });

    const hazardYellow = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#dfa728'),
        roughness: 0.48,
        metalness: 0.30
    });

    const crimsonGlow = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ff3548'),
        emissive: new THREE.Color('#ff1c34'),
        emissiveIntensity: 2.6,
        roughness: 0.2
    });

    const cyanGlow = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4cf2ff'),
        emissive: new THREE.Color('#14d8ff'),
        emissiveIntensity: 2.8,
        roughness: 0.2
    });

    const amberGlow = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffbe44'),
        emissive: new THREE.Color('#ff8e1a'),
        emissiveIntensity: 2.4,
        roughness: 0.2
    });

    const muzzleFlashOrange = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffcf5e'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const muzzleFlashCyan = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#5ef6ff'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const muzzleFlashCrimson = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ff4a5e'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const weaponGunmetalMatte = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#252b33'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.010,
        roughness: 0.42,
        metalness: 0.80
    });

    const weaponOliveDrab = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3d463b'),
        bumpMap: plateTex.bumpMap,
        bumpScale: 0.012,
        roughness: 0.56,
        metalness: 0.28
    });

    const hydraulicChrome = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#e8f0f8'),
        roughness: 0.07,
        metalness: 0.98,
        clearcoat: 0.4,
        clearcoatRoughness: 0.06
    });

    const hydraulicBody = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1c222b'),
        roughness: 0.36,
        metalness: 0.72
    });

    const hydraulicHose = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#14171c'),
        roughness: 0.82,
        metalness: 0.20
    });

    const cameraBodyMatte = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#202630'),
        roughness: 0.52,
        metalness: 0.38
    });

    const cameraLensFlir = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#122a4d'),
        emissive: new THREE.Color('#0a1f3d'),
        emissiveIntensity: 0.65,
        roughness: 0.04,
        metalness: 0.92,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03
    });

    const cameraLensOptical = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0d3b3e'),
        emissive: new THREE.Color('#092c30'),
        emissiveIntensity: 0.55,
        roughness: 0.05,
        metalness: 0.88,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04
    });

    const cameraLaserAperture = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#420a10'),
        emissive: new THREE.Color('#d41828'),
        emissiveIntensity: 1.4,
        roughness: 0.08,
        metalness: 0.78,
        clearcoat: 0.9
    });

    const floorMat = new THREE.MeshStandardMaterial({
        map: floorMap,
        roughness: 0.72,
        metalness: 0.25
    });

    return {
        armorGunmetal,
        armorDarkFrame,
        armorCrimson,
        armorStealthSlate,
        weaponBarrelSteel,
        weaponChrome,
        weaponCopperShroud,
        weaponGunmetalMatte,
        weaponOliveDrab,
        brassAmmo,
        hazardYellow,
        hydraulicChrome,
        hydraulicBody,
        hydraulicHose,
        cameraBodyMatte,
        cameraLensFlir,
        cameraLensOptical,
        cameraLaserAperture,
        crimsonGlow,
        cyanGlow,
        amberGlow,
        muzzleFlashOrange,
        muzzleFlashCyan,
        muzzleFlashCrimson,
        floorMat
    };
}
