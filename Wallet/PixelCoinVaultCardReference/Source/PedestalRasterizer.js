/*
============================================================================================================================================
🧩 PedestalRasterizer.js — 3D WebGL Mesh Studio for Cards, Coins (incl. Square-Hole, Jade & Hex), Gold Minted Bars & Live 3D Player Vault
============================================================================================================================================
*/

import * as THREE from 'three';
import {
    BuildCardBackTexture,
    BuildCardFrontTexture,
    BuildCurrencyTexture
} from './EngravingTextureForge.js?v=10';
import {
    CreateAmberFireMaterial,
    CreateCurrencyFaceMaterial,
    CreateGemstoneHexChipMaterial,
    CreateGemstoneMaterial,
    CreatePeriodicMetalMaterial
} from './SurfaceShaderLibrary.js?v=10';
import { FindEntryById } from './VaultCatalogue.js?v=10';

function CreateRoundedRectShape(width, height, radius)
{
    const hw = width * 0.5;
    const hh = height * 0.5;
    const r = Math.min(radius, hw, hh);
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return shape;
}

function CreateElongatedHexShape(width, height)
{
    const hw = width * 0.5;
    const hh = height * 0.5;
    const shoulder = hh * 0.58;
    const shape = new THREE.Shape();
    shape.moveTo(0, hh);
    shape.lineTo(hw, shoulder);
    shape.lineTo(hw, -shoulder);
    shape.lineTo(0, -hh);
    shape.lineTo(-hw, -shoulder);
    shape.lineTo(-hw, shoulder);
    shape.closePath();
    return shape;
}

function CreateSquareHoleCoinShape(outerRadius, holeHalfSize)
{
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);

    const hole = new THREE.Path();
    hole.moveTo(-holeHalfSize, -holeHalfSize);
    hole.lineTo(holeHalfSize, -holeHalfSize);
    hole.lineTo(holeHalfSize, holeHalfSize);
    hole.lineTo(-holeHalfSize, holeHalfSize);
    hole.closePath();
    shape.holes.push(hole);
    return shape;
}

function CreateNormalizedShapeGeometry(shape, width, height, segments)
{
    const geom = new THREE.ShapeGeometry(shape, segments);
    const pos = geom.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++)
    {
        uvs[i * 2] = (pos.getX(i) / width) + 0.5;
        uvs[i * 2 + 1] = (pos.getY(i) / height) + 0.5;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geom;
}

function CreateReededCoinRimGeometry(radius, thickness, flutes, radialSamples)
{
    const geom = new THREE.CylinderGeometry(radius, radius, thickness, radialSamples, 2, true);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++)
    {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const angle = Math.atan2(z, x);
        const fluteWave = Math.sin(angle * flutes) * 0.017;
        const scale = (radius + fluteWave) / radius;
        pos.setX(i, x * scale);
        pos.setZ(i, z * scale);
    }
    geom.computeVertexNormals();
    geom.rotateX(Math.PI * 0.5);
    return geom;
}

function CreateHexPixelMonogramMesh(material)
{
    const outer = new THREE.Shape();
    const rOut = 0.48;
    const rIn = 0.25;
    const pts = [];
    for (let i = 0; i < 6; i++)
    {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        pts.push([Math.cos(a), Math.sin(a)]);
    }

    outer.moveTo(pts[1][0] * rOut, pts[1][1] * rOut);
    outer.lineTo(pts[2][0] * rOut, pts[2][1] * rOut);
    outer.lineTo(pts[3][0] * rOut, pts[3][1] * rOut);
    outer.lineTo(pts[4][0] * rOut, pts[4][1] * rOut);
    outer.lineTo(pts[5][0] * rOut, pts[5][1] * rOut);
    outer.lineTo(pts[5][0] * rIn, pts[5][1] * rIn);
    outer.lineTo(pts[4][0] * rIn, pts[4][1] * rIn);
    outer.lineTo(pts[3][0] * rIn, pts[3][1] * rIn);
    outer.lineTo(pts[2][0] * rIn, pts[2][1] * rIn);
    outer.lineTo(pts[1][0] * rIn, pts[1][1] * rIn);
    outer.closePath();

    const extrudeSettings = {
        depth: 0.055,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.018,
        bevelThickness: 0.018
    };

    const group = new THREE.Group();
    const hexGeom = new THREE.ExtrudeGeometry(outer, extrudeSettings);
    hexGeom.center();
    group.add(new THREE.Mesh(hexGeom, material));

    const pix = new THREE.Shape();
    pix.moveTo(0.26, 0.12);
    pix.lineTo(0.39, 0.0);
    pix.lineTo(0.26, -0.12);
    pix.lineTo(0.13, 0.0);
    pix.closePath();
    const pixGeom = new THREE.ExtrudeGeometry(pix, {
        depth: 0.05,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.012,
        bevelThickness: 0.012
    });
    const pixMesh = new THREE.Mesh(pixGeom, material);
    pixMesh.position.z = -0.025;
    group.add(pixMesh);
    return group;
}

function CreateBullionChevronMesh(material)
{
    const group = new THREE.Group();
    const opts = {
        depth: 0.042,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.011,
        bevelThickness: 0.011
    };

    const leftShape = new THREE.Shape();
    leftShape.moveTo(-0.46, -0.02);
    leftShape.lineTo(-0.14, 0.30);
    leftShape.lineTo(0.12, 0.04);
    leftShape.lineTo(0.01, -0.07);
    leftShape.lineTo(-0.14, 0.08);
    leftShape.lineTo(-0.35, -0.13);
    leftShape.closePath();
    group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(leftShape, opts), material));

    const rightShape = new THREE.Shape();
    rightShape.moveTo(0.02, 0.18);
    rightShape.lineTo(0.32, 0.48);
    rightShape.lineTo(0.43, 0.37);
    rightShape.lineTo(0.24, 0.18);
    rightShape.lineTo(0.43, -0.01);
    rightShape.lineTo(0.32, -0.12);
    rightShape.closePath();
    group.add(new THREE.Mesh(new THREE.ExtrudeGeometry(rightShape, opts), material));

    const dShape = new THREE.Shape();
    dShape.moveTo(0, 0.09);
    dShape.lineTo(0.09, 0);
    dShape.lineTo(0, -0.09);
    dShape.lineTo(-0.09, 0);
    dShape.closePath();
    const dGeom = new THREE.ExtrudeGeometry(dShape, opts);

    const d1 = new THREE.Mesh(dGeom, material);
    d1.position.set(-0.14, -0.08, 0);
    group.add(d1);

    const d2 = new THREE.Mesh(dGeom, material);
    d2.position.set(0.38, 0.18, 0);
    group.add(d2);

    group.position.set(0.0, 0.14, -0.01);
    return group;
}

function CreateVirtualStudioEnvironment(renderer)
{
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x030506);

    const addLightCard = (w, h, r, g, b, x, y, z) =>
    {
        const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        mat.color.setRGB(r, g, b);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(x, y, z);
        mesh.lookAt(0, 0, 0);
        envScene.add(mesh);
    };

    // High-contrast jeweler's photography softboxes: crisp HDR white strips separated by dark velvet gaps
    addLightCard(10, 2.8, 3.8, 3.9, 4.0, 4.5, 7.5, 5.5);
    addLightCard(8, 1.6, 3.2, 3.5, 3.4, -6.5, 4.5, 4.0);
    addLightCard(12, 1.4, 2.6, 2.8, 2.9, 0.0, 8.5, -2.5);
    addLightCard(6, 2.0, 1.6, 2.4, 2.0, -5.5, -2.5, 5.5);
    addLightCard(7, 1.8, 2.2, 2.0, 1.7, 6.0, -3.0, -4.0);
    addLightCard(11, 2.2, 1.8, 2.1, 2.0, 0.0, -6.0, 4.5);

    // Tight pinpoint diamond/emerald sparkle speculars
    addLightCard(1.2, 1.2, 6.5, 6.8, 7.0, 2.2, 5.2, 6.8);
    addLightCard(1.0, 1.0, 5.5, 6.2, 5.8, -3.8, 5.8, 6.2);

    const envTarget = pmrem.fromScene(envScene, 0.018);
    pmrem.dispose();
    return envTarget.texture;
}

function CreateEmeraldJardinMaps()
{
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    // Deep natural velvety Colombian/Zambian emerald base zoning
    const bgGrad = cctx.createLinearGradient(0, 0, size, size);
    bgGrad.addColorStop(0.0, '#022613');
    bgGrad.addColorStop(0.32, '#065c2e');
    bgGrad.addColorStop(0.58, '#03381b');
    bgGrad.addColorStop(0.82, '#09753b');
    bgGrad.addColorStop(1.0, '#022110');
    cctx.fillStyle = bgGrad;
    cctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random generator for organic mineral jardin
    let seed = 41809;
    const rand = () =>
    {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };

    // Internal angled crystal cleavage & color-zoning planes (natural crystal growth bands)
    for (let i = 0; i < 24; i++)
    {
        const x0 = rand() * size;
        const y0 = rand() * size;
        const len = 80 + rand() * 260;
        const ang = (Math.floor(rand() * 6) * Math.PI) / 6 + (rand() - 0.5) * 0.08;
        const x1 = x0 + Math.cos(ang) * len;
        const y1 = y0 + Math.sin(ang) * len;

        const g = cctx.createLinearGradient(x0, y0, x1, y1);
        const bright = rand() > 0.45;
        g.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(0.5, bright ? 'rgba(28, 224, 118, 0.24)' : 'rgba(1, 20, 10, 0.48)');
        g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

        cctx.strokeStyle = g;
        cctx.lineWidth = 10 + rand() * 34;
        cctx.beginPath();
        cctx.moveTo(x0, y0);
        cctx.lineTo(x1, y1);
        cctx.stroke();

        bctx.strokeStyle = bright ? 'rgba(215, 215, 215, 0.30)' : 'rgba(40, 40, 40, 0.35)';
        bctx.lineWidth = 8 + rand() * 26;
        bctx.beginPath();
        bctx.moveTo(x0, y0);
        bctx.lineTo(x1, y1);
        bctx.stroke();
    }

    // Fine natural emerald "jardin" silk veils & crystalline micro-feathers catching light
    for (let i = 0; i < 55; i++)
    {
        const cx = rand() * size;
        const cy = rand() * size;
        const r = 16 + rand() * 62;
        const rad = cctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        rad.addColorStop(0.0, 'rgba(115, 255, 178, 0.16)');
        rad.addColorStop(0.45, 'rgba(22, 168, 86, 0.09)');
        rad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        cctx.fillStyle = rad;
        cctx.beginPath();
        cctx.arc(cx, cy, r, 0, Math.PI * 2);
        cctx.fill();
    }

    for (let i = 0; i < 90; i++)
    {
        const x = rand() * size;
        const y = rand() * size;
        const len = 14 + rand() * 58;
        const ang = rand() * Math.PI * 2;
        cctx.strokeStyle = rand() > 0.35 ? 'rgba(150, 255, 198, 0.18)' : 'rgba(2, 24, 12, 0.32)';
        cctx.lineWidth = 0.8 + rand() * 1.6;
        cctx.beginPath();
        cctx.moveTo(x, y);
        cctx.quadraticCurveTo(
            x + Math.cos(ang + 0.35) * len * 0.5,
            y + Math.sin(ang + 0.35) * len * 0.5,
            x + Math.cos(ang) * len,
            y + Math.sin(ang) * len
        );
        cctx.stroke();

        bctx.strokeStyle = 'rgba(235, 235, 235, 0.25)';
        bctx.lineWidth = 1.1;
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        bctx.stroke();
    }

    const colorMap = new THREE.CanvasTexture(colorCanvas);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.wrapS = THREE.RepeatWrapping;
    colorMap.wrapT = THREE.RepeatWrapping;
    colorMap.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.anisotropy = 8;

    return { colorMap, bumpMap };
}

function CreateEmeraldCutOctagonShape(width, height, cornerCut)
{
    const hw = width * 0.5;
    const hh = height * 0.5;
    const c = Math.min(cornerCut, hw * 0.4, hh * 0.4);
    const s = new THREE.Shape();
    s.moveTo(-hw + c, -hh);
    s.lineTo(hw - c, -hh);
    s.lineTo(hw, -hh + c);
    s.lineTo(hw, hh - c);
    s.lineTo(hw - c, hh);
    s.lineTo(-hw + c, hh);
    s.lineTo(-hw, hh - c);
    s.lineTo(-hw, -hh + c);
    s.closePath();
    return s;
}

export class PedestalRasterizer
{
    constructor(mountNode)
    {
        this.mountNode = mountNode;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000);
        this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
        this.camera.position.set(0, 0.28, 7.1);

        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.14;
        this.mountNode.appendChild(this.renderer.domElement);

        this.scene.environment = CreateVirtualStudioEnvironment(this.renderer);

        this.ambientLight = new THREE.AmbientLight(0xdce6f5, 0.62);
        this.scene.add(this.ambientLight);

        this.keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
        this.keyLight.position.set(4.5, 6.8, 6.0);
        this.scene.add(this.keyLight);

        this.rimLight = new THREE.DirectionalLight(0x88e0c4, 1.45);
        this.rimLight.position.set(-5.0, 2.5, -4.5);
        this.scene.add(this.rimLight);

        this.accentPointLight = new THREE.PointLight(0x18e67e, 3.0, 14.0, 1.5);
        this.accentPointLight.position.set(0.0, -1.6, 1.8);
        this.scene.add(this.accentPointLight);

        this.BuildArchitecturalStudio();

        this.heroPivot = new THREE.Group();
        this.heroPivot.position.set(0, 0.34, 0);
        this.scene.add(this.heroPivot);

        this.BuildAmbientParticles();

        this.viewMode = 'single'; // 'single' | 'vault'
        this.activeEntry = null;
        this.activeShaders = [];
        this.physicalEmeraldShells = [];
        this.physicalEmeraldCores = [];
        this.emeraldMaps = CreateEmeraldJardinMaps();
        this.disposableTextures = [];
        this.cardholderName = 'SULTAN ALADIN';
        this.isPortrait = false;
        this.autoSpin = false;
        this.flameIntensity = 1.05;
        this.spendDepth = 0.52;
        this.usageFrequency = 0.68;

        this.targetYaw = 0.22;
        this.targetPitch = -0.06;
        this.currentYaw = 0.22;
        this.currentPitch = -0.06;
        this.targetCamZ = 7.1;
        this.targetCamY = 0.28;
        this.framingOffsetX = 0.0;
        this.framingZoom = 1.0;
        this.hoverYaw = 0;
        this.hoverPitch = 0;
        this.burstAmount = 0;
        this.isDragging = false;
        this.lastPointerX = 0;
        this.lastPointerY = 0;

        this.clock = new THREE.Clock();
        this.BindPointerControls();
        this.HandleResize();
        window.addEventListener('resize', () => this.HandleResize());
        if (typeof ResizeObserver !== 'undefined')
        {
            this.resizeObserver = new ResizeObserver(() => this.HandleResize());
            this.resizeObserver.observe(this.mountNode);
        }

        this.Animate();
    }

    BuildArchitecturalStudio()
    {
        // Pure pitch-black luxury studio void — no pedestal plinth, glowing halo ring, or background torus rings
        this.pedestalGroup = new THREE.Group();
        this.plinthRingMat = { color: new THREE.Color(0x18e67e) };
    }

    BuildAmbientParticles()
    {
        const count = 80;
        const positions = new Float32Array(count * 3);
        const speeds = new Float32Array(count);
        for (let i = 0; i < count; i++)
        {
            positions[i * 3] = (Math.random() - 0.5) * 4.8;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
            speeds[i] = 0.32 + Math.random() * 0.78;
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        this.particleMat = new THREE.PointsMaterial({
            color: 0x18e67e,
            size: 0.044,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.particles = new THREE.Points(geom, this.particleMat);
        this.particleSpeeds = speeds;
        this.scene.add(this.particles);
    }

    BindPointerControls()
    {
        const dom = this.renderer.domElement;
        dom.style.cursor = 'grab';

        dom.addEventListener('pointerdown', (ev) =>
        {
            this.isDragging = true;
            this.lastPointerX = ev.clientX;
            this.lastPointerY = ev.clientY;
            dom.style.cursor = 'grabbing';
            dom.setPointerCapture(ev.pointerId);
        });

        dom.addEventListener('pointermove', (ev) =>
        {
            const rect = dom.getBoundingClientRect();
            const nx = ((ev.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
            const ny = ((ev.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;

            if (this.isDragging)
            {
                const dx = ev.clientX - this.lastPointerX;
                const dy = ev.clientY - this.lastPointerY;
                this.lastPointerX = ev.clientX;
                this.lastPointerY = ev.clientY;

                this.targetYaw += dx * 0.011;
                const pitchMin = this.viewMode === 'vault' ? -0.15 : -0.82;
                const pitchMax = this.viewMode === 'vault' ? 0.92 : 0.82;
                this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0085, pitchMin, pitchMax);
            }
            else
            {
                this.hoverYaw = nx * (this.viewMode === 'vault' ? 0.14 : 0.22);
                this.hoverPitch = ny * (this.viewMode === 'vault' ? 0.06 : 0.12);
            }
        });

        const endDrag = () =>
        {
            this.isDragging = false;
            dom.style.cursor = 'grab';
        };
        dom.addEventListener('pointerup', endDrag);
        dom.addEventListener('pointercancel', endDrag);
        dom.addEventListener('pointerleave', () =>
        {
            this.hoverYaw = 0;
            this.hoverPitch = 0;
            endDrag();
        });
    }

    ClearHeroMeshes()
    {
        while (this.heroPivot.children.length > 0)
        {
            const child = this.heroPivot.children[0];
            this.heroPivot.remove(child);
            child.traverse((obj) =>
            {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material)
                {
                    if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
                    else obj.material.dispose();
                }
            });
        }
        this.disposableTextures.forEach((tex) => tex.dispose());
        this.disposableTextures = [];
        this.activeShaders = [];
        this.physicalEmeraldShells = [];
        this.physicalEmeraldCores = [];
    }

    DisplayEntry(entry)
    {
        this.viewMode = 'single';
        this.activeEntry = entry;
        this.pedestalGroup.visible = true;
        this.heroPivot.position.set(0, 0.30, 0);
        this.targetCamZ = 7.1;
        this.targetCamY = 0.28;

        this.ClearHeroMeshes();

        const accentColor = new THREE.Color(entry.accentHex);
        const ambientColor = new THREE.Color(entry.ambientHex || entry.accentHex);
        this.accentPointLight.color.copy(ambientColor);
        this.plinthRingMat.color.copy(accentColor);
        this.particleMat.color.copy(accentColor);
        this.particleMat.opacity = entry.shaderFamily === 'amber' ? 0.88 : 0.38;

        if (entry.kind === 'currency')
        {
            const mesh = this.CreateCurrencyObject(entry, true);
            this.heroPivot.add(mesh);
            this.targetYaw = 0.30;
            this.targetPitch = -0.05;
        }
        else
        {
            const cardMesh = this.CreateCardObject(entry, this.isPortrait);
            this.heroPivot.add(cardMesh);
            this.targetYaw = 0.20;
            this.targetPitch = -0.06;
        }
    }

    // LIVE 3D PERSONAL VAULT — Physically displays every purchased Coin, Square-Hole Coin, Jade Coin, Hex Chip, Gold Bar & Issued Card
    DisplayPersonalVault(vaultInventory, ownedCardIds)
    {
        this.viewMode = 'vault';
        this.activeEntry = null;
        this.pedestalGroup.visible = false;
        this.heroPivot.position.set(0, -0.35, 0);
        this.targetCamZ = 8.8;
        this.targetCamY = 1.65;
        this.targetYaw = -0.28;
        this.targetPitch = 0.34;

        this.ClearHeroMeshes();
        this.accentPointLight.color.set('#f5c851');
        this.particleMat.color.set('#f5c851');
        this.particleMat.opacity = 0.32;

        const vaultGroup = new THREE.Group();

        // Expansive dark obsidian & brushed-brass Treasury Vault Plinth
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x090c11,
            roughness: 0.30,
            metalness: 0.78
        });
        const brassMat = new THREE.MeshStandardMaterial({
            color: 0xd9b359,
            roughness: 0.24,
            metalness: 0.94
        });
        const velvetMat = new THREE.MeshStandardMaterial({
            color: 0x0b1713,
            roughness: 0.88,
            metalness: 0.08
        });

        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 4.4), baseMat);
        tableTop.position.y = -0.14;
        vaultGroup.add(tableTop);

        const velvetPad = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.04, 3.95), velvetMat);
        velvetPad.position.y = 0.02;
        vaultGroup.add(velvetPad);

        // Brushed gold vault trim rail
        const trim = new THREE.Mesh(new THREE.BoxGeometry(6.86, 0.05, 4.46), brassMat);
        trim.position.y = -0.01;
        vaultGroup.add(trim);

        // Back stepped display riser for Gold Bars & Issued Cards
        const backRiser = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.26, 1.35), baseMat);
        backRiser.position.set(0, 0.15, -1.25);
        vaultGroup.add(backRiser);

        // Front Row: Physical stacks of all 5 Precious Gemstone Hex Chips (Jade · Emerald · Ruby · Sapphire · Black Opal)
        const hexSlots = [
            { id: 'chip-jade-hex', x: -2.4, z: 1.32, scale: 0.34 },
            { id: 'chip-emerald-hex', x: -1.2, z: 1.32, scale: 0.34 },
            { id: 'chip-ruby-hex', x: 0.0, z: 1.32, scale: 0.34 },
            { id: 'chip-sapphire-hex', x: 1.2, z: 1.32, scale: 0.34 },
            { id: 'chip-opal-hex', x: 2.4, z: 1.32, scale: 0.34 }
        ];

        const coinSlots = [
            { id: 'coin-square-hole', x: -2.05, z: 0.32, scale: 0.38 },
            { id: 'coin-jade-disc', x: -0.68, z: 0.32, scale: 0.38 },
            { id: 'coin-bullion', x: 0.68, z: 0.32, scale: 0.38 },
            { id: 'coin-iridescent', x: 2.05, z: 0.32, scale: 0.38 }
        ];

        [...hexSlots, ...coinSlots].forEach((slot) =>
        {
            const qty = vaultInventory[slot.id] || 0;
            if (qty <= 0) return;

            const piece = FindEntryById(slot.id);
            const visibleCount = Math.min(qty, 16);
            const stackStep = 0.095;
            const proto = this.CreateCurrencyObject(piece, false);

            for (let i = 0; i < visibleCount; i++)
            {
                const colIdx = Math.floor(i / 8);
                const rowIdx = i % 8;
                const inst = proto.clone();
                inst.scale.setScalar(slot.scale);
                inst.rotation.x = -Math.PI * 0.5;
                inst.rotation.z = piece.meshType === 'hex-chip'
                    ? (Math.sin(i * 1.4) * 0.08)
                    : ((i * 0.23) + (colIdx * 0.6));

                const jitterX = Math.sin(i * 3.1) * 0.015 + (colIdx === 1 ? 0.50 : 0);
                const jitterZ = Math.cos(i * 2.7) * 0.015 - (colIdx === 1 ? 0.36 : 0);
                inst.position.set(
                    slot.x + jitterX,
                    0.085 + rowIdx * stackStep,
                    slot.z + jitterZ
                );
                vaultGroup.add(inst);
            }
        });

        // Arrange physical Gold Minted Bars & 1kg Sovereign Reserve Bars behind the coin row
        const barSlots = [
            { id: 'bar-gold-mint', x: -1.45, z: -0.52, scale: 0.42, stepY: 0.095 },
            { id: 'bar-sovereign-kg', x: 1.45, z: -0.52, scale: 0.44, stepY: 0.175 }
        ];

        barSlots.forEach((slot) =>
        {
            const qty = vaultInventory[slot.id] || 0;
            if (qty <= 0) return;

            const piece = FindEntryById(slot.id);
            const visibleCount = Math.min(qty, 10);
            const proto = this.CreateCurrencyObject(piece, false);

            for (let i = 0; i < visibleCount; i++)
            {
                const layer = Math.floor(i / 2);
                const side = i % 2;
                const inst = proto.clone();
                inst.scale.setScalar(slot.scale);
                // Lay bullion bars flat in staggered Fort-Knox treasury stacks!
                inst.rotation.x = -Math.PI * 0.5;
                inst.rotation.z = Math.PI * 0.5 + (layer % 2 === 1 ? 0.06 : -0.04);
                inst.position.set(
                    slot.x + (side === 0 ? -0.45 : 0.45),
                    0.10 + layer * slot.stepY,
                    slot.z + (side === 0 ? 0.08 : -0.08)
                );
                vaultGroup.add(inst);
            }
        });

        // Display Player's Issued Cards standing upright on the back Vault Riser!
        const cardsToShow = ownedCardIds.slice(0, 5);
        cardsToShow.forEach((cardId, idx) =>
        {
            const cardEntry = FindEntryById(cardId);
            const cardMesh = this.CreateCardObject(cardEntry, false);
            cardMesh.scale.setScalar(0.38);

            const spread = cardsToShow.length === 1 ? 0 : (idx / (cardsToShow.length - 1) - 0.5) * Math.min(4.6, cardsToShow.length * 1.45);
            cardMesh.position.set(spread, 0.72, -1.25);
            cardMesh.rotation.x = -0.18;
            vaultGroup.add(cardMesh);
        });

        this.heroPivot.add(vaultGroup);
    }

    BuildPhysicalEmeraldAssembly(outerShape, innerShape, width, height, depth, bevelSize, bevelThickness, frontTex, backTex, isHex)
    {
        const group = new THREE.Group();

        // 1. OPAQUE INTERNAL 3D FACETED PAVILION & NATURAL JARDIN CORE (cleanly inset inside the crystal shell!)
        const coreGeom = new THREE.ExtrudeGeometry(innerShape, {
            depth: depth * 0.24,
            bevelEnabled: true,
            bevelSegments: 1,
            steps: 1,
            bevelSize: isHex ? 0.012 : bevelSize * 0.95,
            bevelThickness: isHex ? 0.012 : bevelThickness * 0.55,
            curveSegments: 8
        });
        coreGeom.translate(0, 0, -depth * 0.12);

        const coreMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#0c7c41'),
            map: this.emeraldMaps.colorMap,
            bumpMap: this.emeraldMaps.bumpMap,
            bumpScale: 0.042,
            metalness: 0.34,
            roughness: 0.14,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 2.0 + this.usageFrequency * 1.1
        });
        this.physicalEmeraldCores.push(coreMat);
        group.add(new THREE.Mesh(coreGeom, coreMat));

        // 2. INTERNAL 3D STEP-CUT CRYSTAL TERRACES (nested bevel ridges that flash via total internal reflection!)
        const terraceMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#0ea856'),
            bumpMap: this.emeraldMaps.bumpMap,
            bumpScale: 0.018,
            metalness: 0.72,
            roughness: 0.08,
            clearcoat: 1.0,
            envMapIntensity: 2.6 + this.usageFrequency * 1.0
        });
        this.physicalEmeraldCores.push(terraceMat);

        const ratios = isHex ? [0.70, 0.48] : [0.82, 0.62];
        ratios.forEach((scaleRatio, idx) =>
        {
            const stepW = width * scaleRatio;
            const stepH = height * scaleRatio;
            const stepShape = isHex
                ? CreateElongatedHexShape(stepW, stepH)
                : CreateEmeraldCutOctagonShape(stepW, stepH, Math.min(stepW, stepH) * 0.16);
            const holeShape = isHex
                ? CreateElongatedHexShape(stepW * 0.84, stepH * 0.86)
                : CreateEmeraldCutOctagonShape(stepW * 0.88, stepH * 0.88, Math.min(stepW, stepH) * 0.14);
            stepShape.holes.push(holeShape);

            const stepGeom = new THREE.ExtrudeGeometry(stepShape, {
                depth: depth * (0.34 + idx * 0.08),
                bevelEnabled: true,
                bevelSegments: 1,
                steps: 1,
                bevelSize: isHex ? 0.008 : 0.016,
                bevelThickness: isHex ? 0.008 : 0.014,
                curveSegments: 4
            });
            stepGeom.translate(0, 0, -depth * (0.17 + idx * 0.04));
            group.add(new THREE.Mesh(stepGeom, terraceMat));
        });

        // 3. OUTER REAL REFRACTIVE BERYL CRYSTAL SHELL (Three.js Physical Transmission + IOR 1.58 + Beer-Lambert Depth)
        const shellGeom = new THREE.ExtrudeGeometry(outerShape, {
            depth: depth,
            bevelEnabled: true,
            bevelSegments: isHex ? 4 : 2,
            steps: 1,
            bevelSize: bevelSize,
            bevelThickness: bevelThickness,
            curveSegments: isHex ? 8 : 16
        });
        shellGeom.translate(0, 0, -depth * 0.5);

        const shellMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#e8fff2'),
            transmission: 0.96,
            transparent: false,
            opacity: 1.0,
            ior: 1.58,
            thickness: depth * 9.5,
            attenuationColor: new THREE.Color('#058840'),
            attenuationDistance: 0.58 - this.spendDepth * 0.26,
            roughness: 0.025,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            specularIntensity: 1.0,
            specularColor: new THREE.Color('#ffffff'),
            bumpMap: this.emeraldMaps.bumpMap,
            bumpScale: 0.0018,
            envMapIntensity: 2.8
        });
        this.physicalEmeraldShells.push(shellMat);
        group.add(new THREE.Mesh(shellGeom, shellMat));

        // 4. FLOATING LASER-ENGRAVED FOIL OVERLAY ON POLISHED CRYSTAL TABLE
        const faceGeom = CreateNormalizedShapeGeometry(outerShape, width, height, 16);
        const frontOverlayMat = new THREE.MeshStandardMaterial({
            map: frontTex,
            transparent: true,
            depthWrite: false,
            roughness: 0.20,
            metalness: 0.72,
            envMapIntensity: 1.7
        });
        const backOverlayMat = new THREE.MeshStandardMaterial({
            map: backTex,
            transparent: true,
            depthWrite: false,
            roughness: 0.20,
            metalness: 0.72,
            envMapIntensity: 1.7
        });

        const zOff = depth * 0.5 + bevelThickness + 0.003;
        const fMesh = new THREE.Mesh(faceGeom, frontOverlayMat);
        fMesh.position.z = zOff;
        group.add(fMesh);

        const bMesh = new THREE.Mesh(faceGeom.clone(), backOverlayMat);
        bMesh.position.z = -zOff;
        bMesh.rotation.y = Math.PI;
        group.add(bMesh);

        return group;
    }

    CreateCardObject(entry, isPortrait)
    {
        const width = isPortrait ? 2.125 : 3.37;
        const height = isPortrait ? 3.37 : 2.125;

        const frontTex = BuildCardFrontTexture(entry, this.cardholderName, isPortrait);
        const backTex = BuildCardBackTexture(entry, this.cardholderName, isPortrait);
        this.disposableTextures.push(frontTex, backTex);

        // TRUE PHYSICALLY-BASED 3D CUT-EMERALD CRYSTAL CARD (Standard Rounded Card Shape + Real WebGL IOR 1.58 Transmission)
        if (entry.id === 'gem-emerald')
        {
            const outerShape = CreateRoundedRectShape(width, height, 0.145);
            const innerShape = CreateRoundedRectShape(width * 0.92, height * 0.92, 0.115);
            return this.BuildPhysicalEmeraldAssembly(
                outerShape,
                innerShape,
                width,
                height,
                0.082,
                0.024,
                0.022,
                frontTex,
                backTex,
                false
            );
        }

        const group = new THREE.Group();
        const radius = 0.145;
        const depth = 0.052;

        const shape = CreateRoundedRectShape(width, height, radius);

        const bodyGeom = new THREE.ExtrudeGeometry(shape, {
            depth: depth,
            bevelEnabled: true,
            bevelSegments: 4,
            steps: 1,
            bevelSize: 0.014,
            bevelThickness: 0.014,
            curveSegments: 24
        });
        bodyGeom.translate(0, 0, -depth * 0.5);

        const rimColor = new THREE.Color(entry.rimHex || '#9aa8ba');
        const bodyMat = new THREE.MeshPhysicalMaterial({
            color: rimColor,
            metalness: entry.shaderFamily === 'gemstone' ? 0.55 : 0.94,
            roughness: 0.22,
            clearcoat: entry.shaderFamily === 'gemstone' ? 1.0 : 0.45,
            clearcoatRoughness: 0.10,
            iridescence: entry.id === 'metal-bismuth' || entry.id === 'gem-black-opal' ? 1.0 : 0.0,
            iridescenceIOR: 1.45,
            iridescenceThicknessRange: [160, 560],
            emissive: entry.shaderFamily === 'amber' ? new THREE.Color(0xff4a08) : new THREE.Color(0x000000),
            emissiveIntensity: entry.shaderFamily === 'amber' ? 0.72 : 0.0
        });
        group.add(new THREE.Mesh(bodyGeom, bodyMat));

        const makeFaceMaterial = (tex) =>
        {
            let mat;
            if (entry.shaderFamily === 'amber')
            {
                mat = CreateAmberFireMaterial(tex);
                mat.uniforms.uFlameIntensity.value = this.flameIntensity;
            }
            else if (entry.shaderFamily === 'metal')
            {
                mat = CreatePeriodicMetalMaterial(entry.shaderVariant, tex);
            }
            else
            {
                mat = CreateGemstoneMaterial(entry.shaderVariant, tex);
                mat.uniforms.uSpendDepth.value = this.spendDepth;
                mat.uniforms.uUsageFrequency.value = this.usageFrequency;
            }
            return mat;
        };

        const faceGeom = CreateNormalizedShapeGeometry(shape, width, height, 24);
        const frontMat = makeFaceMaterial(frontTex);
        const backMat = makeFaceMaterial(backTex);
        this.activeShaders.push(frontMat, backMat);

        const faceOffset = depth * 0.5 + 0.0155;

        const frontMesh = new THREE.Mesh(faceGeom, frontMat);
        frontMesh.position.z = faceOffset;
        group.add(frontMesh);

        const backMesh = new THREE.Mesh(faceGeom.clone(), backMat);
        backMesh.position.z = -faceOffset;
        backMesh.rotation.y = Math.PI;
        group.add(backMesh);

        return group;
    }

    CreateCurrencyObject(piece, highDetail)
    {
        const group = new THREE.Group();
        const rimColor = new THREE.Color(piece.rimHex);
        const rimMat = new THREE.MeshPhysicalMaterial({
            color: rimColor,
            metalness: piece.meshType === 'jade-coin' ? 0.92 : 0.96,
            roughness: 0.18,
            clearcoat: 0.65
        });

        const obverseTex = BuildCurrencyTexture(piece, false);
        const reverseTex = BuildCurrencyTexture(piece, true);
        this.disposableTextures.push(obverseTex, reverseTex);

        if (piece.meshType === 'round-iridescent' || piece.meshType === 'round-bullion')
        {
            const radius = 1.46;
            const thickness = 0.21;
            const modeIdx = piece.meshType === 'round-iridescent' ? 0 : 1;

            const reededGeom = CreateReededCoinRimGeometry(radius, thickness, highDetail ? 120 : 48, highDetail ? 220 : 72);
            group.add(new THREE.Mesh(reededGeom, rimMat));

            const collarGeom = new THREE.TorusGeometry(radius - 0.025, 0.038, 12, highDetail ? 80 : 36);
            const fCollar = new THREE.Mesh(collarGeom, rimMat);
            fCollar.position.z = thickness * 0.5 - 0.008;
            group.add(fCollar);

            const bCollar = new THREE.Mesh(collarGeom, rimMat);
            bCollar.position.z = -thickness * 0.5 + 0.008;
            group.add(bCollar);

            const fMat = CreateCurrencyFaceMaterial(modeIdx, obverseTex);
            const bMat = CreateCurrencyFaceMaterial(modeIdx, reverseTex);
            this.activeShaders.push(fMat, bMat);

            const diskGeom = new THREE.CircleGeometry(radius - 0.015, highDetail ? 80 : 36);
            const fDisk = new THREE.Mesh(diskGeom, fMat);
            fDisk.position.z = thickness * 0.5 + 0.003;
            group.add(fDisk);

            const bDisk = new THREE.Mesh(diskGeom, bMat);
            bDisk.position.z = -thickness * 0.5 - 0.003;
            bDisk.rotation.y = Math.PI;
            group.add(bDisk);

            if (highDetail)
            {
                const reliefMat = new THREE.MeshPhysicalMaterial({
                    color: modeIdx === 1 ? 0xf2d382 : 0xf6f3ee,
                    metalness: 0.96,
                    roughness: 0.10,
                    clearcoat: 0.85,
                    iridescence: modeIdx === 0 ? 1.0 : 0.0,
                    iridescenceIOR: 1.42,
                    iridescenceThicknessRange: [180, 580]
                });

                [1, -1].forEach((zSign) =>
                {
                    if (modeIdx === 0)
                    {
                        const emblem = CreateHexPixelMonogramMesh(reliefMat);
                        emblem.position.set(0, 0.08, zSign * (thickness * 0.5 + 0.026));
                        if (zSign < 0) emblem.rotation.y = Math.PI;
                        group.add(emblem);

                        const gemMat = new THREE.MeshPhysicalMaterial({
                            color: 0x1ee87a,
                            emissive: 0x064f28,
                            emissiveIntensity: 0.62,
                            metalness: 0.12,
                            roughness: 0.06,
                            clearcoat: 1.0
                        });
                        const gemGeom = new THREE.OctahedronGeometry(0.062, 0);
                        [-0.88, -0.44, 0.0, 0.44, Math.PI - 0.44, Math.PI, Math.PI + 0.44, Math.PI + 0.88].forEach((a) =>
                        {
                            const gem = new THREE.Mesh(gemGeom, gemMat);
                            gem.position.set(Math.cos(a) * 1.22, Math.sin(a) * 1.22, zSign * (thickness * 0.5 + 0.028));
                            gem.scale.set(1, 1, 0.55);
                            group.add(gem);
                        });
                    }
                    else
                    {
                        const emblem = CreateBullionChevronMesh(reliefMat);
                        emblem.position.z = zSign * (thickness * 0.5 + 0.012);
                        if (zSign < 0) emblem.rotation.y = Math.PI;
                        group.add(emblem);
                    }
                });
            }
        }
        else if (piece.meshType === 'square-hole')
        {
            // REAL 3D SQUARE-HOLE DYNASTY CASH COIN (physical hollow square aperture!)
            const radius = 1.44;
            const holeHalf = 0.41;
            const depth = 0.16;
            const coinShape = CreateSquareHoleCoinShape(radius, holeHalf);

            const bodyGeom = new THREE.ExtrudeGeometry(coinShape, {
                depth: depth,
                bevelEnabled: true,
                bevelSegments: 3,
                steps: 1,
                bevelSize: 0.028,
                bevelThickness: 0.028,
                curveSegments: highDetail ? 64 : 32
            });
            bodyGeom.translate(0, 0, -depth * 0.5);
            group.add(new THREE.Mesh(bodyGeom, rimMat));

            // Front & back shader faces with exact hollow square cutout
            const faceGeom = CreateNormalizedShapeGeometry(coinShape, radius * 2, radius * 2, highDetail ? 64 : 32);
            const fMat = CreateCurrencyFaceMaterial(2, obverseTex);
            const bMat = CreateCurrencyFaceMaterial(2, reverseTex);
            this.activeShaders.push(fMat, bMat);

            const fOffset = depth * 0.5 + 0.030;
            const fMesh = new THREE.Mesh(faceGeom, fMat);
            fMesh.position.z = fOffset;
            group.add(fMesh);

            const bMesh = new THREE.Mesh(faceGeom.clone(), bMat);
            bMesh.position.z = -fOffset;
            bMesh.rotation.y = Math.PI;
            group.add(bMesh);
        }
        else if (piece.meshType === 'jade-coin')
        {
            // IMPERIAL JADE DISC COIN with 24K Gold Bevel Collar
            const radius = 1.44;
            const thickness = 0.19;

            const collarGeom = new THREE.CylinderGeometry(radius, radius, thickness, highDetail ? 80 : 36, 1, true);
            collarGeom.rotateX(Math.PI * 0.5);
            group.add(new THREE.Mesh(collarGeom, rimMat));

            const bevelRing = new THREE.TorusGeometry(radius - 0.02, 0.042, 12, highDetail ? 72 : 32);
            const fRing = new THREE.Mesh(bevelRing, rimMat);
            fRing.position.z = thickness * 0.5 - 0.01;
            group.add(fRing);

            const bRing = new THREE.Mesh(bevelRing, rimMat);
            bRing.position.z = -thickness * 0.5 + 0.01;
            group.add(bRing);

            const fMat = CreateCurrencyFaceMaterial(3, obverseTex);
            const bMat = CreateCurrencyFaceMaterial(3, reverseTex);
            this.activeShaders.push(fMat, bMat);

            const diskGeom = new THREE.CircleGeometry(radius - 0.02, highDetail ? 72 : 32);
            const fDisk = new THREE.Mesh(diskGeom, fMat);
            fDisk.position.z = thickness * 0.5 + 0.004;
            group.add(fDisk);

            const bDisk = new THREE.Mesh(diskGeom, bMat);
            bDisk.position.z = -thickness * 0.5 - 0.004;
            bDisk.rotation.y = Math.PI;
            group.add(bDisk);
        }
        else if (piece.meshType === 'hex-chip')
        {
            // PRECIOUS GEMSTONE ELONGATED CHAMFERED HEX CHIP (Jade · Emerald · Ruby · Sapphire · Black Opal)
            const w = 1.92;
            const h = 2.68;
            const depth = 0.20;
            const hexShape = CreateElongatedHexShape(w, h);

            if (piece.gemChipVariant === 1)
            {
                const innerHex = CreateElongatedHexShape(w * 0.76, h * 0.78);
                return this.BuildPhysicalEmeraldAssembly(
                    hexShape,
                    innerHex,
                    w,
                    h,
                    0.20,
                    0.038,
                    0.034,
                    obverseTex,
                    reverseTex,
                    true
                );
            }

            const bodyGeom = new THREE.ExtrudeGeometry(hexShape, {
                depth: depth,
                bevelEnabled: true,
                bevelSegments: 4,
                steps: 1,
                bevelSize: 0.040,
                bevelThickness: 0.036
            });
            bodyGeom.translate(0, 0, -depth * 0.5);

            const gemBevelMat = new THREE.MeshPhysicalMaterial({
                color: rimColor,
                metalness: piece.gemChipVariant === 0 ? 0.94 : 0.72,
                roughness: 0.12,
                clearcoat: 1.0,
                clearcoatRoughness: 0.08,
                iridescence: piece.gemChipVariant === 4 ? 1.0 : 0.0,
                iridescenceIOR: 1.45,
                iridescenceThicknessRange: [180, 560]
            });
            group.add(new THREE.Mesh(bodyGeom, gemBevelMat));

            const faceGeom = CreateNormalizedShapeGeometry(hexShape, w, h, 8);
            const variant = piece.gemChipVariant !== undefined ? piece.gemChipVariant : 1;
            const fMat = CreateGemstoneHexChipMaterial(variant, obverseTex);
            const bMat = CreateGemstoneHexChipMaterial(variant, reverseTex);
            this.activeShaders.push(fMat, bMat);

            const fOffset = depth * 0.5 + 0.038;
            const fMesh = new THREE.Mesh(faceGeom, fMat);
            fMesh.position.z = fOffset;
            group.add(fMesh);

            const bMesh = new THREE.Mesh(faceGeom.clone(), bMat);
            bMesh.position.z = -fOffset;
            bMesh.rotation.y = Math.PI;
            group.add(bMesh);
        }
        else
        {
            // GOLD MINTED BARS (5,000 PX MetalMark Guilloché Bar & 25,000 PX 1kg Sovereign Reserve Bar)
            const isHeavyKg = piece.meshType === 'gold-bar-sovereign';
            const w = isHeavyKg ? 1.54 : 1.58;
            const h = isHeavyKg ? 2.94 : 3.16;
            const depth = isHeavyKg ? 0.34 : 0.14;
            const cornerR = isHeavyKg ? 0.12 : 0.04;
            const barShape = CreateRoundedRectShape(w, h, cornerR);

            const bodyGeom = new THREE.ExtrudeGeometry(barShape, {
                depth: depth,
                bevelEnabled: true,
                bevelSegments: 4,
                steps: 1,
                bevelSize: isHeavyKg ? 0.075 : 0.025,
                bevelThickness: isHeavyKg ? 0.065 : 0.022,
                curveSegments: 16
            });
            bodyGeom.translate(0, 0, -depth * 0.5);
            group.add(new THREE.Mesh(bodyGeom, rimMat));

            const faceGeom = CreateNormalizedShapeGeometry(barShape, w, h, 16);
            const fMat = CreateCurrencyFaceMaterial(5, obverseTex);
            const bMat = CreateCurrencyFaceMaterial(5, reverseTex);
            this.activeShaders.push(fMat, bMat);

            const fOffset = depth * 0.5 + (isHeavyKg ? 0.067 : 0.024);
            const fMesh = new THREE.Mesh(faceGeom, fMat);
            fMesh.position.z = fOffset;
            group.add(fMesh);

            const bMesh = new THREE.Mesh(faceGeom.clone(), bMat);
            bMesh.position.z = -fOffset;
            bMesh.rotation.y = Math.PI;
            group.add(bMesh);
        }

        return group;
    }

    UpdateCardholderName(name)
    {
        this.cardholderName = name;
        if (this.viewMode === 'single' && this.activeEntry && this.activeEntry.kind === 'card')
        {
            this.DisplayEntry(this.activeEntry);
        }
    }

    SetPortrait(portrait)
    {
        this.isPortrait = portrait;
        if (this.viewMode === 'single' && this.activeEntry && this.activeEntry.kind === 'card')
        {
            this.DisplayEntry(this.activeEntry);
        }
    }

    ToggleFlip()
    {
        this.targetYaw += Math.PI;
    }

    SetAutoSpin(enabled)
    {
        this.autoSpin = enabled;
    }

    SetFlameIntensity(intensity)
    {
        this.flameIntensity = intensity;
        this.activeShaders.forEach((mat) =>
        {
            if (mat.uniforms.uFlameIntensity) mat.uniforms.uFlameIntensity.value = intensity;
        });
    }

    SetEmeraldReactivity(spendDepth, usageFrequency)
    {
        this.spendDepth = spendDepth;
        this.usageFrequency = usageFrequency;
        this.activeShaders.forEach((mat) =>
        {
            if (mat.uniforms.uSpendDepth) mat.uniforms.uSpendDepth.value = spendDepth;
            if (mat.uniforms.uUsageFrequency) mat.uniforms.uUsageFrequency.value = usageFrequency;
        });
        this.physicalEmeraldShells.forEach((mat) =>
        {
            mat.attenuationDistance = 0.58 - spendDepth * 0.26;
        });
        this.physicalEmeraldCores.forEach((mat) =>
        {
            mat.envMapIntensity = 2.0 + usageFrequency * 1.1;
        });
    }

    TriggerCelebrationBurst()
    {
        this.burstAmount = 1.0;
        if (this.viewMode === 'single')
        {
            this.targetYaw += Math.PI * 2.0;
        }
    }

    SetStageFraming(offsetX, zoomScale)
    {
        this.framingOffsetX = offsetX || 0.0;
        this.framingZoom = zoomScale || 1.0;
    }

    HandleResize()
    {
        const rect = this.mountNode.getBoundingClientRect();
        const width = Math.max(rect.width, 160);
        const height = Math.max(rect.height, 160);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height, false);
    }

    Animate()
    {
        requestAnimationFrame(() => this.Animate());

        const dt = Math.min(this.clock.getDelta(), 0.05);
        const elapsed = this.clock.getElapsedTime();

        if (this.autoSpin && !this.isDragging)
        {
            this.targetYaw += dt * (this.viewMode === 'vault' ? 0.35 : 0.72);
        }

        if (this.burstAmount > 0.001)
        {
            this.burstAmount = Math.max(0, this.burstAmount - dt * 1.45);
        }

        // Smooth camera transition between single studio pedestal & expansive 3D Personal Vault
        // Automatically adapts distance on narrow split-screen viewports so wide cards & vault never clip
        const aspectScale = this.camera.aspect < 1.25
            ? (1.25 / Math.max(this.camera.aspect, 0.56))
            : 1.0;
        const desiredCamZ = this.targetCamZ * aspectScale * this.framingZoom;
        this.camera.position.x += (this.framingOffsetX - this.camera.position.x) * Math.min(1, dt * 6.0);
        this.camera.position.z += (desiredCamZ - this.camera.position.z) * Math.min(1, dt * 6.0);
        this.camera.position.y += (this.targetCamY - this.camera.position.y) * Math.min(1, dt * 6.0);
        this.camera.lookAt(this.framingOffsetX, this.viewMode === 'vault' ? -0.1 : 0.18, 0);

        const desiredYaw = this.targetYaw + (this.isDragging ? 0 : this.hoverYaw);
        const desiredPitch = this.targetPitch + (this.isDragging ? 0 : this.hoverPitch);
        this.currentYaw += (desiredYaw - this.currentYaw) * Math.min(1, dt * 8.0);
        this.currentPitch += (desiredPitch - this.currentPitch) * Math.min(1, dt * 8.0);

        this.heroPivot.rotation.y = this.currentYaw;
        this.heroPivot.rotation.x = this.currentPitch;

        if (this.viewMode === 'single')
        {
            this.heroPivot.position.y = 0.30 + Math.sin(elapsed * 1.45) * 0.06;
        }

        if (this.activeEntry && this.activeEntry.shaderFamily === 'amber')
        {
            const flicker = 0.85 + 0.25 * Math.sin(elapsed * 11.3) * Math.cos(elapsed * 6.7);
            this.accentPointLight.intensity = (2.8 + this.flameIntensity * 1.8) * flicker + this.burstAmount * 3.0;
        }
        else
        {
            this.accentPointLight.intensity = 2.6 + this.burstAmount * 3.0;
        }

        for (const mat of this.activeShaders)
        {
            if (mat.uniforms.uTime) mat.uniforms.uTime.value = elapsed;
            if (mat.uniforms.uBurst) mat.uniforms.uBurst.value = this.burstAmount;
        }

        const pPos = this.particles.geometry.attributes.position;
        const riseRate = (this.activeEntry && this.activeEntry.shaderFamily === 'amber')
            ? (0.75 * this.flameIntensity)
            : 0.18;

        for (let i = 0; i < this.particleSpeeds.length; i++)
        {
            let y = pPos.getY(i) + dt * this.particleSpeeds[i] * riseRate;
            if (y > 2.2) y = -1.6;
            const x = pPos.getX(i) + Math.sin(elapsed * 1.4 + i) * dt * 0.08;
            pPos.setXY(i, x, y);
        }
        pPos.needsUpdate = true;

        this.renderer.render(this.scene, this.camera);
    }
}
