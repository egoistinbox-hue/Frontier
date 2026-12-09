/*==========================================================================================================================================
                                                      STAGERENDERER.JS
==========================================================================================================================================*/
// WebGL2 presentation layer for the City Block Studio.
//
//  - MeshBuilder  ->  BufferGeometry per material bucket (10 PBR buckets, procedural canvas maps:
//    brick coursing, cast-concrete formwork, granite ashlar, ribbed metal, standing-seam roof,
//    brushed trim, timber, asphalt, dark glazing).
//  - Fragments    ->  one merged geometry whose vertices carry a fragment id; per-frame the
//    fragment centroids / rotations / translations are streamed into float textures and applied in
//    the vertex shader, so a 3,000-piece blast still costs a single draw call.
//  - Stage props  ->  gradient sky, sun with soft shadows, asphalt ground, flight arcs, landing
//    decals, ghost shell, edge overlay.

import * as THREE from 'three';
import { OrbitControls } from '../Vendor/OrbitControls.js';
import { Part, PartNames } from './MeshBuilder.js';

/*==========================================================================================================================
                                                PROCEDURAL CANVAS TEXTURES
==========================================================================================================================*/
function MakeCanvas(Size = 512)
{
    const C = document.createElement('canvas');
    C.width = Size;
    C.height = Size;
    return { C, X: C.getContext('2d') };
}

function NoiseOverlay(X, Size, Amount, Alpha, Tint)
{
    const Img = X.getImageData(0, 0, Size, Size);
    const D = Img.data;
    for (let I = 0; I < D.length; I += 4)
    {
        const N = (Math.random() - 0.5) * Amount;
        D[I] = Math.max(0, Math.min(255, D[I] + N + (Tint?.[0] ?? 0)));
        D[I + 1] = Math.max(0, Math.min(255, D[I + 1] + N + (Tint?.[1] ?? 0)));
        D[I + 2] = Math.max(0, Math.min(255, D[I + 2] + N + (Tint?.[2] ?? 0)));
        D[I + 3] = Math.round(D[I + 3] * Alpha);
    }
    X.putImageData(Img, 0, 0);
}

function FinishMap(Canvas, Repeat = 1, Anisotropy = 4)
{
    const T = new THREE.CanvasTexture(Canvas);
    T.wrapS = T.wrapT = THREE.RepeatWrapping;
    T.repeat.set(Repeat, Repeat);
    T.anisotropy = Anisotropy;
    T.colorSpace = THREE.SRGBColorSpace;
    return T;
}

/** Brick / masonry with mortar joints, colour variation and soot staining. */
function BrickTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#6d6157';
    X.fillRect(0, 0, Size, Size);
    const Rows = 20;
    const Bh = Size / Rows;
    const Bw = Size / 8;
    for (let R = 0; R < Rows; ++R)
    {
        const Offset = (R % 2) * Bw * 0.5;
        for (let I = -1; I < 9; ++I)
        {
            const X0 = I * Bw + Offset + 1.5;
            const Y0 = R * Bh + 1.5;
            const H = Math.random();
            const Rr = 128 + H * 42, Gg = 88 + H * 30, Bb = 70 + H * 26;
            X.fillStyle = `rgb(${Rr | 0},${Gg | 0},${Bb | 0})`;
            X.fillRect(X0, Y0, Bw - 3, Bh - 3);
            if (Math.random() < 0.14)
            {
                X.fillStyle = 'rgba(0,0,0,0.14)';
                X.fillRect(X0, Y0, Bw - 3, Bh - 3);
            }
        }
    }
    // soot / rain streaking
    for (let I = 0; I < 40; ++I)
    {
        const Gx = Math.random() * Size;
        const Gh = 60 + Math.random() * 260;
        const Gy = Math.random() * Size;
        const Grad = X.createLinearGradient(Gx, Gy, Gx, Gy + Gh);
        Grad.addColorStop(0, 'rgba(30,26,22,0.22)');
        Grad.addColorStop(1, 'rgba(30,26,22,0)');
        X.fillStyle = Grad;
        X.fillRect(Gx, Gy, 3 + Math.random() * 8, Gh);
    }
    NoiseOverlay(X, Size, 26, 1);
    return C;
}

/** Off-form concrete with board marks, tie holes and aggregate mottle. */
function ConcreteTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#8d8a83';
    X.fillRect(0, 0, Size, Size);
    for (let I = 0; I < 2600; ++I)
    {
        const R = Math.random() * 3.4;
        X.fillStyle = `rgba(${90 + Math.random() * 90 | 0},${88 + Math.random() * 86 | 0},${80 + Math.random() * 80 | 0},0.28)`;
        X.beginPath();
        X.arc(Math.random() * Size, Math.random() * Size, R, 0, Math.PI * 2);
        X.fill();
    }
    // formwork board joints
    for (let I = 0; I < 6; ++I)
    {
        const Y = (I + 0.5) * (Size / 6);
        X.fillStyle = 'rgba(60,58,54,0.32)';
        X.fillRect(0, Y, Size, 2.5);
        X.fillStyle = 'rgba(255,255,255,0.10)';
        X.fillRect(0, Y + 2.5, Size, 1.2);
    }
    // tie rod holes
    for (let Iy = 0; Iy < 4; ++Iy)
    {
        for (let Ix = 0; Ix < 4; ++Ix)
        {
            const Xx = (Ix + 0.5) * (Size / 4), Yy = (Iy + 0.5) * (Size / 4);
            X.fillStyle = 'rgba(48,46,43,0.7)';
            X.beginPath();
            X.arc(Xx, Yy, 3.4, 0, Math.PI * 2);
            X.fill();
        }
    }
    for (let I = 0; I < 26; ++I)
    {
        const Gx = Math.random() * Size, Gy = Math.random() * Size;
        const Grad = X.createRadialGradient(Gx, Gy, 2, Gx, Gy, 60 + Math.random() * 120);
        Grad.addColorStop(0, 'rgba(46,44,41,0.20)');
        Grad.addColorStop(1, 'rgba(46,44,41,0)');
        X.fillStyle = Grad;
        X.fillRect(0, 0, Size, Size);
    }
    NoiseOverlay(X, Size, 16, 1);
    return C;
}

/** Granite / limestone ashlar for plinths, kerbs and pavers. */
function StoneTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#5a5750';
    X.fillRect(0, 0, Size, Size);
    const Rows = 8;
    const H = Size / Rows;
    for (let R = 0; R < Rows; ++R)
    {
        const W = Size / (4 + (R % 3));
        const Offset = (R % 2) * W * 0.5;
        for (let I = -1; I < 8; ++I)
        {
            const X0 = I * W + Offset + 2;
            const Y0 = R * H + 2;
            const V = 120 + Math.random() * 34;
            X.fillStyle = `rgb(${V | 0},${(V - 4) | 0},${(V - 10) | 0})`;
            X.fillRect(X0, Y0, W - 4, H - 4);
        }
    }
    for (let I = 0; I < 900; ++I)
    {
        X.fillStyle = `rgba(${60 + Math.random() * 40 | 0},${58 + Math.random() * 40 | 0},${54 + Math.random() * 40 | 0},0.18)`;
        X.beginPath();
        X.arc(Math.random() * Size, Math.random() * Size, Math.random() * 2.6, 0, Math.PI * 2);
        X.fill();
    }
    NoiseOverlay(X, Size, 20, 1);
    return C;
}

/** Painted / galvanised steel with rust blooms and streaks. */
function MetalTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#6b6d70';
    X.fillRect(0, 0, Size, Size);
    for (let I = 0; I < 220; ++I)
    {
        X.fillStyle = `rgba(${40 + Math.random() * 40 | 0},${40 + Math.random() * 40 | 0},${42 + Math.random() * 40 | 0},0.25)`;
        X.fillRect(0, Math.random() * Size, Size, 0.8 + Math.random() * 1.8);
    }
    for (let I = 0; I < 46; ++I)
    {
        const Gx = Math.random() * Size, Gy = Math.random() * Size, R = 12 + Math.random() * 70;
        const Grad = X.createRadialGradient(Gx, Gy, 1, Gx, Gy, R);
        Grad.addColorStop(0, 'rgba(122,64,26,0.55)');
        Grad.addColorStop(0.6, 'rgba(96,52,24,0.28)');
        Grad.addColorStop(1, 'rgba(96,52,24,0)');
        X.fillStyle = Grad;
        X.fillRect(Gx - R, Gy - R, R * 2, R * 2);
    }
    NoiseOverlay(X, Size, 22, 1);
    return C;
}

/** Bituminous roof membrane with gravel ballast. */
function RoofTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#3b3b3c';
    X.fillRect(0, 0, Size, Size);
    for (let I = 0; I < 5200; ++I)
    {
        const V = 40 + Math.random() * 70;
        X.fillStyle = `rgba(${V | 0},${V | 0},${(V + 2) | 0},0.55)`;
        X.beginPath();
        X.arc(Math.random() * Size, Math.random() * Size, 0.7 + Math.random() * 2.2, 0, Math.PI * 2);
        X.fill();
    }
    for (let I = 0; I < 10; ++I)
    {
        X.strokeStyle = 'rgba(20,20,22,0.5)';
        X.lineWidth = 2;
        X.beginPath();
        X.moveTo(0, (I + 0.5) * Size / 10);
        X.lineTo(Size, (I + 0.5) * Size / 10);
        X.stroke();
    }
    NoiseOverlay(X, Size, 18, 1);
    return C;
}

/** Painted timber boarding (doors, hoardings, shop joinery). */
function WoodTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#6b4e33';
    X.fillRect(0, 0, Size, Size);
    for (let I = 0; I < 10; ++I)
    {
        X.fillStyle = `rgba(${40 + Math.random() * 30 | 0},${28 + Math.random() * 22 | 0},${16 + Math.random() * 16 | 0},0.4)`;
        X.fillRect(0, (I / 10) * Size, Size, Size / 10 - 2);
        X.fillStyle = 'rgba(24,16,10,0.55)';
        X.fillRect(0, (I / 10) * Size + Size / 10 - 2, Size, 2);
    }
    for (let I = 0; I < 260; ++I)
    {
        X.strokeStyle = `rgba(${30 + Math.random() * 40 | 0},${20 + Math.random() * 26 | 0},${12 + Math.random() * 18 | 0},0.25)`;
        X.lineWidth = 0.8 + Math.random();
        X.beginPath();
        const Y = Math.random() * Size;
        X.moveTo(0, Y);
        X.bezierCurveTo(Size * 0.3, Y + Math.random() * 8 - 4, Size * 0.6, Y + Math.random() * 8 - 4, Size, Y + Math.random() * 6 - 3);
        X.stroke();
    }
    NoiseOverlay(X, Size, 16, 1);
    return C;
}

/** Window glazing: dark interior, faint reflections, smudged dirt. */
function GlassTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    const Grad = X.createLinearGradient(0, 0, Size * 0.6, Size);
    Grad.addColorStop(0, '#2b3844');
    Grad.addColorStop(0.45, '#16202a');
    Grad.addColorStop(1, '#0b1015');
    X.fillStyle = Grad;
    X.fillRect(0, 0, Size, Size);
    X.strokeStyle = 'rgba(200,225,255,0.10)';
    for (let I = 0; I < 4; ++I)
    {
        X.lineWidth = 6 + Math.random() * 22;
        X.beginPath();
        X.moveTo(-50, Math.random() * Size);
        X.lineTo(Size + 50, Math.random() * Size);
        X.stroke();
    }
    for (let I = 0; I < 30; ++I)
    {
        X.fillStyle = `rgba(180,175,160,${0.02 + Math.random() * 0.05})`;
        X.fillRect(Math.random() * Size, Math.random() * Size, 20 + Math.random() * 90, 6 + Math.random() * 40);
    }
    return C;
}

function AsphaltTexture(Size = 512)
{
    const { C, X } = MakeCanvas(Size);
    X.fillStyle = '#2a2a2c';
    X.fillRect(0, 0, Size, Size);
    for (let I = 0; I < 9000; ++I)
    {
        const V = 30 + Math.random() * 70;
        X.fillStyle = `rgba(${V | 0},${V | 0},${(V + 3) | 0},0.5)`;
        X.fillRect(Math.random() * Size, Math.random() * Size, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
    }
    for (let I = 0; I < 7; ++I)
    {
        X.strokeStyle = 'rgba(12,12,14,0.6)';
        X.lineWidth = 1 + Math.random() * 2.4;
        X.beginPath();
        let Xx = Math.random() * Size, Yy = Math.random() * Size;
        X.moveTo(Xx, Yy);
        for (let K = 0; K < 6; ++K)
        {
            Xx += (Math.random() - 0.5) * 70;
            Yy += (Math.random() - 0.5) * 70;
            X.lineTo(Xx, Yy);
        }
        X.stroke();
    }
    NoiseOverlay(X, Size, 14, 1);
    return C;
}

/*==========================================================================================================================
                                                        STAGE
==========================================================================================================================*/
export class StageRenderer
{
    constructor(Canvas)
    {
        this.Canvas = Canvas;
        this.Renderer = new THREE.WebGLRenderer({ canvas: Canvas, antialias: true, preserveDrawingBuffer: true });
        this.Renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.Renderer.shadowMap.enabled = true;
        this.Renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.Renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.Renderer.toneMappingExposure = 1.05;
        this.Renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.Scene = new THREE.Scene();
        this.Scene.fog = new THREE.FogExp2(0x2e2b28, 0.0055);
        this.Camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900);

        this.Controls = new OrbitControls(this.Camera, Canvas);
        this.Controls.enableDamping = true;
        this.Controls.dampingFactor = 0.075;
        this.Controls.maxPolarAngle = Math.PI * 0.497;
        this.Controls.minDistance = 3;
        this.Controls.maxDistance = 320;

        this.BuildingRoot = new THREE.Group();
        this.FractureRoot = new THREE.Group();
        this.PropRoot = new THREE.Group();
        this.Scene.add(this.BuildingRoot, this.FractureRoot, this.PropRoot);

        this.BuildLighting();
        this.BuildSky();
        this.BuildGround();
        this.Materials = this.BuildMaterials();
        this.BuildingMeshes = new Map();     // buildingId -> Group
        this.ThumbnailData = new Map();

        this.FractureState = null;
        this.Wireframe = false;
        this.ShowGrid = true;

        this.ResizeObserver = new ResizeObserver(() => this.Resize());
        this.ResizeObserver.observe(Canvas.parentElement);
        this.Resize();

        this.Clock = new THREE.Clock();
        this.Animate = this.Animate.bind(this);
        this.Renderer.setAnimationLoop(this.Animate);
    }

    /*----------------------------------------------------------------------------------------------
                                                  ENVIRONMENT
    ----------------------------------------------------------------------------------------------*/
    BuildLighting()
    {
        const Hemi = new THREE.HemisphereLight(0x9fb4cc, 0x3a3229, 0.85);
        this.Scene.add(Hemi);

        const Sun = new THREE.DirectionalLight(0xffd9ae, 2.6);
        Sun.position.set(-52, 68, 34);
        Sun.castShadow = true;
        Sun.shadow.mapSize.set(2048, 2048);
        Sun.shadow.camera.near = 1;
        Sun.shadow.camera.far = 260;
        const S = 78;
        Sun.shadow.camera.left = -S;
        Sun.shadow.camera.right = S;
        Sun.shadow.camera.top = S;
        Sun.shadow.camera.bottom = -S;
        Sun.shadow.bias = -0.0006;
        Sun.shadow.normalBias = 0.045;
        this.Scene.add(Sun);
        this.Sun = Sun;

        // cool bounce from the opposite side, mimicking a dusty overcast sky
        const Fill = new THREE.DirectionalLight(0x8fa6c0, 0.42);
        Fill.position.set(46, 26, -48);
        this.Scene.add(Fill);
    }

    BuildSky()
    {
        const Geo = new THREE.SphereGeometry(600, 32, 20);
        const Mat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            uniforms: {
                uTop: { value: new THREE.Color(0x2c3a4b) },
                uHorizon: { value: new THREE.Color(0x8d7a63) },
                uBottom: { value: new THREE.Color(0x2a2723) }
            },
            vertexShader: `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom;
                varying vec3 vDir;
                void main() {
                    float H = vDir.y;
                    vec3 C = mix(uHorizon, uTop, clamp(H * 1.6 + 0.12, 0.0, 1.0));
                    C = mix(uBottom, C, clamp(H * 5.0 + 0.62, 0.0, 1.0));
                    // low smoke band
                    float Band = exp(-pow((H - 0.06) * 9.0, 2.0));
                    C += vec3(0.10, 0.085, 0.07) * Band;
                    gl_FragColor = vec4(C, 1.0);
                }`
        });
        this.Sky = new THREE.Mesh(Geo, Mat);
        this.Sky.frustumCulled = false;
        this.Scene.add(this.Sky);
    }

    BuildGround()
    {
        const Tex = FinishMap(AsphaltTexture(), 26, 8);
        Tex.repeat.set(26, 26);
        const Mat = new THREE.MeshStandardMaterial({ map: Tex, roughness: 0.94, metalness: 0.02, color: 0x8c8c8c });
        const Geo = new THREE.PlaneGeometry(900, 900);
        const Ground = new THREE.Mesh(Geo, Mat);
        Ground.rotation.x = -Math.PI / 2;
        Ground.receiveShadow = true;
        this.Scene.add(Ground);
        this.Ground = Ground;

        const Grid = new THREE.GridHelper(240, 60, 0x51606e, 0x2f3438);
        Grid.position.y = 0.02;
        Grid.material.opacity = 0.30;
        Grid.material.transparent = true;
        this.PropRoot.add(Grid);
        this.Grid = Grid;
    }

    /*----------------------------------------------------------------------------------------------
                                              MATERIAL BUCKETS
    ----------------------------------------------------------------------------------------------*/
    BuildMaterials()
    {
        const Maps = {
            brick: FinishMap(BrickTexture(), 1),
            concrete: FinishMap(ConcreteTexture(), 1),
            stone: FinishMap(StoneTexture(), 1),
            metal: FinishMap(MetalTexture(), 1),
            roof: FinishMap(RoofTexture(), 1),
            wood: FinishMap(WoodTexture(), 1),
            glass: FinishMap(GlassTexture(), 1),
            asphalt: FinishMap(AsphaltTexture(), 1)
        };
        // One UV unit == 2 m for facades; textures are authored as ~2 m tiles.
        for (const K of Object.keys(Maps))
        {
            Maps[K].repeat.set(1, 1);
            Maps[K].anisotropy = 8;
        }
        const M = (Map, Rough, Metal, Extra = {}) => new THREE.MeshStandardMaterial({
            map: Map, roughness: Rough, metalness: Metal, ...Extra
        });

        const Set = {};
        Set[Part.Concrete] = M(Maps.concrete, 0.92, 0.0);
        Set[Part.Wall] = M(Maps.brick, 0.88, 0.0);
        Set[Part.Stone] = M(Maps.stone, 0.86, 0.0);
        Set[Part.Glass] = M(Maps.glass, 0.13, 0.55, { transparent: true, opacity: 0.86, envMapIntensity: 1.4 });
        Set[Part.Metal] = M(Maps.metal, 0.46, 0.78);
        Set[Part.Roof] = M(Maps.roof, 0.95, 0.0);
        Set[Part.Trim] = M(Maps.stone, 0.80, 0.0, { color: 0xdedad0 });
        Set[Part.Wood] = M(Maps.wood, 0.85, 0.0);
        Set[Part.Asphalt] = M(Maps.asphalt, 0.95, 0.0);
        Set[Part.Rubble] = M(Maps.concrete, 0.98, 0.0, { color: 0x6a655c });
        for (const K of Object.keys(Set))
        {
            Set[K].name = PartNames[K] || 'mat';
            Set[K].side = THREE.FrontSide;
        }
        return Set;
    }

    /*----------------------------------------------------------------------------------------------
                                            BUILDING GEOMETRY
    ----------------------------------------------------------------------------------------------*/
    BuildGeometry(Builder)
    {
        const Parts = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        const Group = new THREE.Group();
        for (const PartId of Parts)
        {
            const TriIndices = [];
            for (let T = 0; T < Builder.Indices.length / 3; ++T)
                if (Builder.Parts[Builder.Indices[T * 3]] === PartId) TriIndices.push(T);
            if (TriIndices.length === 0) continue;

            const Pos = new Float32Array(TriIndices.length * 9);
            const Nrm = new Float32Array(TriIndices.length * 9);
            const Uvs = new Float32Array(TriIndices.length * 6);
            let W = 0, U = 0;
            for (const T of TriIndices)
            {
                for (let K = 0; K < 3; ++K)
                {
                    const V = Builder.Indices[T * 3 + K];
                    Pos[W] = Builder.Positions[V * 3]; Pos[W + 1] = Builder.Positions[V * 3 + 1]; Pos[W + 2] = Builder.Positions[V * 3 + 2];
                    Nrm[W] = Builder.Normals[V * 3]; Nrm[W + 1] = Builder.Normals[V * 3 + 1]; Nrm[W + 2] = Builder.Normals[V * 3 + 2];
                    W += 3;
                    Uvs[U++] = Builder.Uvs[V * 2]; Uvs[U++] = Builder.Uvs[V * 2 + 1];
                }
            }
            const Geo = new THREE.BufferGeometry();
            Geo.setAttribute('position', new THREE.BufferAttribute(Pos, 3));
            Geo.setAttribute('normal', new THREE.BufferAttribute(Nrm, 3));
            Geo.setAttribute('uv', new THREE.BufferAttribute(Uvs, 2));
            Geo.computeBoundingSphere();
            const Mesh = new THREE.Mesh(Geo, this.Materials[PartId]);
            Mesh.castShadow = PartId !== Part.Glass;
            Mesh.receiveShadow = true;
            Mesh.name = `${PartNames[PartId]}`;
            Group.add(Mesh);
        }
        return Group;
    }

    /*----------------------------------------------------------------------------------------------
                                                  STAGE API
    ----------------------------------------------------------------------------------------------*/
    ClearBuildings()
    {
        for (const [, Group] of this.BuildingMeshes)
        {
            this.BuildingRoot.remove(Group);
            Group.traverse(O => { if (O.geometry) O.geometry.dispose(); });
        }
        this.BuildingMeshes.clear();
    }

    /** Lay the batch out in a plaza grid so every building reads as a separate study object. */
    SetBatch(Buildings, Layout = {})
    {
        this.ClearBuildings();
        const Columns = Layout.columns || Math.min(4, Math.max(1, Math.ceil(Math.sqrt(Buildings.length))));
        const GapX = 13, GapZ = 15;
        let MaxW = 0, MaxD = 0;
        for (const B of Buildings) { MaxW = Math.max(MaxW, B.FootprintWidth); MaxD = Math.max(MaxD, B.FootprintDepth); }
        const CellX = MaxW + GapX, CellZ = MaxD + GapZ;
        Buildings.forEach((B, I) =>
        {
            const Group = new THREE.Group();
            const Shell = this.BuildGeometry(B.Builder);
            const Interior = this.BuildGeometry(B.Interior);
            const Roof = this.BuildGeometry(B.Roof);
            const Ground = this.BuildGeometry(B.Ground);
            Group.add(Shell, Interior, Roof, Ground);
            B.meshes = { Shell, Interior, Roof, Ground, Group };

            const Col = I % Columns, Row = Math.floor(I / Columns);
            const X = (Col - (Columns - 1) / 2) * CellX;
            const Z = (Row - (Math.ceil(Buildings.length / Columns) - 1) / 2) * CellZ;
            Group.position.set(X, 0, Z);
            B.stagePosition = [X, 0, Z];

            // name plate post so the outliner and stage stay in sync
            this.BuildingRoot.add(Group);
            this.BuildingMeshes.set(B.Id, Group);
        });
        this.BatchBounds = this.ComputeBatchBounds(Buildings);
    }

    ComputeBatchBounds(Buildings)
    {
        const Box = new THREE.Box3();
        for (const B of Buildings)
        {
            const P = B.stagePosition || [0, 0, 0];
            Box.expandByPoint(new THREE.Vector3(P[0] - B.FootprintWidth / 2, 0, P[2] - B.FootprintDepth / 2));
            Box.expandByPoint(new THREE.Vector3(P[0] + B.FootprintWidth / 2, B.Height, P[2] + B.FootprintDepth / 2));
        }
        if (Box.isEmpty()) Box.set(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 20, 10));
        return Box;
    }

    FrameBatch(Buildings, Immediate = false)
    {
        const Box = this.ComputeBatchBounds(Buildings);
        this.FrameBox(Box, Immediate);
    }

    FrameBox(Box, Immediate = false)
    {
        const Center = Box.getCenter(new THREE.Vector3());
        const Size = Box.getSize(new THREE.Vector3());
        const Radius = Math.max(6, 0.5 * Math.hypot(Size.x, Size.y, Size.z));
        const Fov = this.Camera.fov * Math.PI / 180;
        const Dist = Radius / Math.sin(Fov / 2) * 1.02;
        const Dir = new THREE.Vector3(0.72, 0.42, 0.88).normalize();
        const Target = Center.clone();
        Target.y = Math.max(2, Center.y * 0.86);
        const Pos = Target.clone().add(Dir.multiplyScalar(Dist));
        if (Immediate)
        {
            this.Camera.position.copy(Pos);
            this.Controls.target.copy(Target);
            this.Controls.update();
            return;
        }
        this.FlyTo(Pos, Target);
    }

    FrameBuilding(B, Immediate = false)
    {
        const P = B.stagePosition || [0, 0, 0];
        const Box = new THREE.Box3(
            new THREE.Vector3(P[0] - B.FootprintWidth / 2 - 2, 0, P[2] - B.FootprintDepth / 2 - 2),
            new THREE.Vector3(P[0] + B.FootprintWidth / 2 + 2, B.Height, P[2] + B.FootprintDepth / 2 + 2));
        this.FrameBox(Box, Immediate);
    }

    FlyTo(Pos, Target, Duration = 0.65)
    {
        this.CamFlight = {
            From: this.Camera.position.clone(), To: Pos.clone(),
            TargetFrom: this.Controls.target.clone(), TargetTo: Target.clone(),
            T: 0, Duration
        };
    }

    /*----------------------------------------------------------------------------------------------
                                              SELECTION / GHOST
    ----------------------------------------------------------------------------------------------*/
    SetSelected(BuildingId)
    {
        // Remember the authored material once, then swap non-selected buildings onto a dimmed clone
        // so the current study object always reads clearly against the rest of the batch.
        for (const [Id, Group] of this.BuildingMeshes)
        {
            Group.traverse(O =>
            {
                if (!O.isMesh) return;
                if (!O.userData.baseMaterial) O.userData.baseMaterial = O.material;
                O.material = (BuildingId && Id !== BuildingId)
                    ? this.DimMaterial(O.userData.baseMaterial)
                    : O.userData.baseMaterial;
            });
        }
    }

    DimMaterial(Base)
    {
        if (!this.DimMats) this.DimMats = new Map();
        let M = this.DimMats.get(Base);
        if (!M)
        {
            M = Base.clone();
            M.color = new THREE.Color(0x5a5a5a);
            M.transparent = true;
            M.opacity = 0.55;
            M.depthWrite = true;
            this.DimMats.set(Base, M);
        }
        return M;
    }

    /*----------------------------------------------------------------------------------------------
                                                  FRACTURE VIEW
    ----------------------------------------------------------------------------------------------*/
    /**
     * Upload a fracture result for GPU-side animation.
     * Fragments keep their local coordinates; a per-fragment quaternion + translation is streamed in
     * float textures each frame so a whole blast renders in one draw call.
     */
    SetFracture(Result, Options = {})
    {
        this.ClearFracture();
        const Frags = Result.Fragments;
        const Mesh = Result.Mesh;
        const Count = Frags.length;
        if (Count === 0) return null;

        // per-vertex fragment id
        const FragOfVertex = new Int32Array(Mesh.Positions.length / 3).fill(-1);
        for (const F of Frags)
        {
            for (let K = F.IndexStart; K < F.IndexStart + F.IndexCount; ++K)
                FragOfVertex[Mesh.Indices[K]] = F.Id;
        }

        const Geo = new THREE.BufferGeometry();
        Geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Mesh.Positions), 3));
        Geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Mesh.Normals), 3));
        Geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Mesh.Uvs), 2));
        Geo.setAttribute('aFrag', new THREE.BufferAttribute(new Float32Array(FragOfVertex), 1));
        Geo.setIndex(new THREE.BufferAttribute(new Uint32Array(Mesh.Indices), 1));
        Geo.computeBoundingSphere();

        // fragment data textures
        // RGBA32F is universally supported as a sampled texture; wrap to 1024 columns so the
        // dimensions stay inside every WebGL2 implementation's limits.
        const TexSize = Count > 1024 ? 1024 : Math.max(1, Count);
        const Height = Math.ceil(Count / TexSize);
        const Centroid = new Float32Array(TexSize * Height * 4);
        const Quat = new Float32Array(TexSize * Height * 4);
        const Offset = new Float32Array(TexSize * Height * 4);
        for (const F of Frags)
        {
            const I = F.Id * 4;
            Centroid[I] = F.Centroid[0]; Centroid[I + 1] = F.Centroid[1]; Centroid[I + 2] = F.Centroid[2]; Centroid[I + 3] = 1;
            Quat[I] = 0; Quat[I + 1] = 0; Quat[I + 2] = 0; Quat[I + 3] = 1;
            Offset[I] = 0; Offset[I + 1] = 0; Offset[I + 2] = 0; Offset[I + 3] = 1;
        }
        const MakeTex = (Arr) =>
        {
            const T = new THREE.DataTexture(Arr, TexSize, Height, THREE.RGBAFormat, THREE.FloatType);
            T.minFilter = THREE.NearestFilter;
            T.magFilter = THREE.NearestFilter;
            T.needsUpdate = true;
            return T;
        };
        const TexC = MakeTex(Centroid), TexQ = MakeTex(Quat), TexO = MakeTex(Offset);
        this.FragUniforms = [];

        const PartMats = {};
        for (let P = 0; P < 10; ++P)
        {
            const Base = this.Materials[P];
            const Mat = Base.clone();
            Mat.onBeforeCompile = (Shader) =>
            {
                Shader.uniforms.uFragCentroid = { value: TexC };
                Shader.uniforms.uFragQuat = { value: TexQ };
                Shader.uniforms.uFragOffset = { value: TexO };
                Shader.uniforms.uTexSize = { value: TexSize };
                this.FragUniforms.push(Shader.uniforms);
                Shader.vertexShader = Shader.vertexShader
                    .replace('#include <common>', `#include <common>
                        attribute float aFrag;
                        uniform sampler2D uFragCentroid;
                        uniform sampler2D uFragQuat;
                        uniform sampler2D uFragOffset;
                        uniform float uTexSize;
                        vec2 fragUv() {
                            ivec2 TS = textureSize(uFragCentroid, 0);
                            float TX = float(TS.x);
                            float TY = float(TS.y);
                            float Row = floor(aFrag / TX);
                            float Col = aFrag - Row * TX;
                            return vec2((Col + 0.5) / TX, (Row + 0.5) / TY);
                        }
                        vec3 qrot(vec4 q, vec3 v) {
                            return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
                        }`)
                    .replace('#include <begin_vertex>', `
                        vec3 transformed = vec3(position);
                        if (aFrag >= 0.0) {
                            vec2 fuv = fragUv();
                            vec3 C = texture2D(uFragCentroid, fuv).xyz;
                            vec4 Q = texture2D(uFragQuat, fuv);
                            vec3 O = texture2D(uFragOffset, fuv).xyz;
                            transformed = qrot(Q, transformed - C) + C + O;
                        }
                    `)
                    .replace('#include <beginnormal_vertex>', `
                        vec3 objectNormal = vec3(normal);
                        if (aFrag >= 0.0) {
                            vec2 fuv = fragUv();
                            vec4 Q = texture2D(uFragQuat, fuv);
                            objectNormal = qrot(Q, objectNormal);
                        }
                        #ifdef USE_TANGENT
                            vec3 objectTangent = vec3(tangent.xyz);
                        #endif
                    `);
                void Shader.uniforms.uTexSize;
            };
            Mat.customProgramCacheKey = () => 'frag-' + P;
            PartMats[P] = Mat;
        }

        // one mesh per material bucket, each sharing the same geometry & fragment textures
        const Group = new THREE.Group();
        for (let P = 0; P < 10; ++P)
        {
            const IndexList = [];
            for (let T = 0; T < Mesh.Indices.length / 3; ++T)
                if (Mesh.Parts[Mesh.Indices[T * 3]] === P) IndexList.push(Mesh.Indices[T * 3], Mesh.Indices[T * 3 + 1], Mesh.Indices[T * 3 + 2]);
            if (IndexList.length === 0) continue;
            const G2 = new THREE.BufferGeometry();
            G2.setAttribute('position', Geo.getAttribute('position'));
            G2.setAttribute('normal', Geo.getAttribute('normal'));
            G2.setAttribute('uv', Geo.getAttribute('uv'));
            G2.setAttribute('aFrag', Geo.getAttribute('aFrag'));
            G2.setIndex(new THREE.BufferAttribute(new Uint32Array(IndexList), 1));
            G2.computeBoundingSphere();
            const Mesh2 = new THREE.Mesh(G2, PartMats[P]);
            Mesh2.castShadow = false;
            Mesh2.receiveShadow = true;
            Mesh2.frustumCulled = false;
            Group.add(Mesh2);
        }
        this.FractureRoot.add(Group);

        this.FractureState = {
            Frags, Group, TexC, TexQ, TexO, TexSize, Height,
            Centroid, Quat, Offset,
            Time: 0, Playing: false, Duration: Options.Duration ?? 2.6, Speed: 1,
            Ghost: null
        };
        this.UpdateFractureAt(0);
        return this.FractureState;
    }

    ClearFracture()
    {
        if (!this.FractureState) return;
        this.FractureRoot.clear();
        this.FractureState.TexC.dispose();
        this.FractureState.TexQ.dispose();
        this.FractureState.TexO.dispose();
        this.FractureState.Group.traverse(O => { if (O.isMesh) { O.geometry.dispose(); O.material.dispose(); } });
        this.FractureState = null;
        this.ClearArcs();
    }

    /** Evaluate the blast at time t (seconds) and push per-fragment transforms to the GPU. */
    UpdateFractureAt(T)
    {
        const S = this.FractureState;
        if (!S) return;
        S.Time = T;
        const G = 9.81;
        for (const F of S.Frags)
        {
            const I = F.Id * 4;
            const Vel = F.Velocity;
            let Px = Vel[0] * T;
            let Py = Vel[1] * T - 0.5 * G * T * T;
            let Pz = Vel[2] * T;
            const Floor = 0.02 + F.Thickness * 0.5;
            if (F.Centroid[1] + Py < Floor)
            {
                // simple inelastic landing: stop falling, keep sliding with friction
                const TLand = SolveLanding(F.Centroid[1] - Floor, Vel[1], G);
                const SlideT = Math.max(0, T - TLand);
                const Decel = Math.exp(-SlideT * 2.4);
                Px = Vel[0] * TLand + Vel[0] * (1 - Decel) / 2.4;
                Pz = Vel[2] * TLand + Vel[2] * (1 - Decel) / 2.4;
                Py = Floor - F.Centroid[1];
                const Spin = Math.exp(-SlideT * 5.5);
                const A = F.Spin;
                const Ang = [A[0] * SlideT * Spin, A[1] * SlideT * Spin, A[2] * SlideT * Spin];
                SetQuat(S.Quat, I, Ang);
            }
            else
            {
                const Ang = [F.Spin[0] * T, F.Spin[1] * T, F.Spin[2] * T];
                SetQuat(S.Quat, I, Ang);
            }
            S.Offset[I] = Px;
            S.Offset[I + 1] = Py;
            S.Offset[I + 2] = Pz;
            S.Offset[I + 3] = 1;
        }
        S.TexQ.needsUpdate = true;
        S.TexO.needsUpdate = true;
    }

    /*----------------------------------------------------------------------------------------------
                                                ARCS / LANDING
    ----------------------------------------------------------------------------------------------*/
    SetArcs(Fragments, Color = 0xe8c27a)
    {
        this.ClearArcs();
        const Points = [];
        for (const F of Fragments)
        {
            if (!F.Flight) continue;
            if (F.Kind === 'glass') continue;
            for (let I = 1; I < F.Flight.length; ++I)
                Points.push(...F.Flight[I - 1], ...F.Flight[I]);
        }
        if (Points.length === 0) return;
        const Geo = new THREE.BufferGeometry();
        Geo.setAttribute('position', new THREE.Float32BufferAttribute(Points, 3));
        const Mat = new THREE.LineBasicMaterial({ color: Color, transparent: true, opacity: 0.28 });
        const Lines = new THREE.LineSegments(Geo, Mat);
        Lines.frustumCulled = false;
        this.PropRoot.add(Lines);
        this.ArcLines = Lines;
    }

    ClearArcs()
    {
        if (!this.ArcLines) return;
        this.PropRoot.remove(this.ArcLines);
        this.ArcLines.geometry.dispose();
        this.ArcLines.material.dispose();
        this.ArcLines = null;
        this.ClearLandingMarks();
    }

    SetLandingMarks(Fragments)
    {
        this.ClearLandingMarks();
        const Geo = new THREE.CircleGeometry(0.22, 8);
        const Mat = new THREE.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: 0.5, depthWrite: false });
        if (Fragments.length === 0) return;
        const Inst = new THREE.InstancedMesh(Geo, Mat, Fragments.length);
        const M = new THREE.Matrix4();
        Fragments.forEach((F, I) =>
        {
            M.makeRotationX(-Math.PI / 2);
            M.setPosition(F.Landing[0], 0.03, F.Landing[2]);
            Inst.setMatrixAt(I, M);
        });
        Inst.instanceMatrix.needsUpdate = true;
        Inst.frustumCulled = false;
        this.PropRoot.add(Inst);
        this.LandingMarks = Inst;
    }

    ClearLandingMarks()
    {
        if (!this.LandingMarks) return;
        this.PropRoot.remove(this.LandingMarks);
        this.LandingMarks.geometry.dispose();
        this.LandingMarks.material.dispose();
        this.LandingMarks = null;
    }

    /**
     * Position the fracture view at the building's stage slot and hide the intact shells.
     */
    EnterFractureView(Building, Result, Options = {})
    {
        const P = Building.stagePosition || [0, 0, 0];
        const State = this.SetFracture(Result, Options);
        if (!State) return null;
        State.Group.position.set(P[0], 0, P[2]);
        State.Origin = P;

        if (Building.meshes)
        {
            Building.meshes.Group.visible = false;
            // ghost shell (very faint) keeps the architectural intent readable
            if (!this.GhostShell)
            {
                const Ghost = this.BuildGeometry(Building.Builder);
                Ghost.traverse(O =>
                {
                    if (!O.isMesh) return;
                    O.material = O.material.clone();
                    O.material.transparent = true;
                    O.material.opacity = 0.10;
                    O.material.depthWrite = false;
                    O.castShadow = false;
                });
                Ghost.position.copy(Building.meshes.Group.position);
                this.GhostShell = Ghost;
                this.PropRoot.add(Ghost);
            }
        }
        return State;
    }

    ExitFractureView(Building)
    {
        if (Building?.meshes) Building.meshes.Group.visible = true;
        if (this.GhostShell)
        {
            this.PropRoot.remove(this.GhostShell);
            this.GhostShell = null;
        }
        this.ClearFracture();
    }

    SetGridVisible(Visible)
    {
        this.ShowGrid = Visible;
        this.Grid.visible = Visible;
    }

    SetWireframe(On)
    {
        this.Wireframe = On;
        this.Scene.traverse(O =>
        {
            if (O.isMesh && O.material && 'wireframe' in O.material && !O.material.userData?.noWire)
                O.material.wireframe = On;
        });
    }

    Screenshot()
    {
        this.Renderer.render(this.Scene, this.Camera);
        return this.Canvas.toDataURL('image/png');
    }

    Resize()
    {
        const Host = this.Canvas.parentElement;
        const W = Math.max(2, Host.clientWidth);
        const H = Math.max(2, Host.clientHeight);
        this.Renderer.setSize(W, H, false);
        this.Camera.aspect = W / H;
        this.Camera.updateProjectionMatrix();
    }

    Animate()
    {
        const Delta = Math.min(0.05, this.Clock.getDelta());
        if (this.CamFlight)
        {
            const F = this.CamFlight;
            F.T += Delta;
            const K = Math.min(1, F.T / F.Duration);
            const E = K < 0.5 ? 2 * K * K : 1 - Math.pow(-2 * K + 2, 2) / 2;
            this.Camera.position.lerpVectors(F.From, F.To, E);
            this.Controls.target.lerpVectors(F.TargetFrom, F.TargetTo, E);
            if (K >= 1) this.CamFlight = null;
        }
        if (this.FractureState && this.FractureState.Playing)
        {
            const S = this.FractureState;
            S.Time += Delta * S.Speed;
            if (S.Time >= S.Duration)
            {
                S.Time = S.Duration;
                S.Playing = false;
                this.OnTimelineComplete?.();
            }
            this.UpdateFractureAt(S.Time);
            this.OnTimelineUpdate?.(S.Time / S.Duration, S.Time);
        }
        this.Controls.update();
        this.Renderer.render(this.Scene, this.Camera);
    }
}

/*==========================================================================================================================
                                                    SMALL HELPERS
==========================================================================================================================*/
function SolveLanding(Height, Vy, G)
{
    // time until y + Vy t - 0.5 G t^2 = 0
    const Disc = Math.max(0, Vy * Vy + 2 * G * Height);
    return (Vy + Math.sqrt(Disc)) / G;
}

function SetQuat(Arr, I, EulerAngles)
{
    const [X, Y, Z] = EulerAngles;
    const CX = Math.cos(X * 0.5), SX = Math.sin(X * 0.5);
    const CY = Math.cos(Y * 0.5), SY = Math.sin(Y * 0.5);
    const CZ = Math.cos(Z * 0.5), SZ = Math.sin(Z * 0.5);
    Arr[I] = SX * CY * CZ + CX * SY * SZ;
    Arr[I + 1] = CX * SY * CZ - SX * CY * SZ;
    Arr[I + 2] = CX * CY * SZ + SX * SY * CZ;
    Arr[I + 3] = CX * CY * CZ - SX * SY * SZ;
}
