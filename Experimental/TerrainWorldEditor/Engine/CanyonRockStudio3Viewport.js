/*==========================================================================================================================================
                                    CANYONROCKSTUDIO3VIEWPORT.JS — ROCK STUDIO 3.0 (3D LANDSCAPE)
==========================================================================================================================================*/
// Three.js viewport for the "Rock Studio 3.0" workspace: 3D Landscape + Rock Studio combined.
//
// Built entirely from the existing Frontier tools:
//   - TerrainWorldEditor landform stack (`WorldMask2D` + `CreateTerrainLayer('landform_primitive')`
//     + `EvaluateTerrainRegion`) generates the realistic Grand Canyon terrain — sinuous entrenched
//     gorge, 6-tier Redwall strata, raised Tunnel Mesa caprock, stepped temple butte.
//   - `ExtractRegionTriangleMesh` bakes that SDF terrain to a triangle mesh; the Rock Studio 3.0
//     path network (`CanyonPathTunnel.js`) then *carves* the engineered bench roads (rim shelf,
//     switchbacks, canyon floor, mesa-top animal trail) into the mesh vertices and re-colours the
//     packed-earth track, so the visible surface IS the drivable surface.
//   - The Tunnel Mesa bore is a true grade-separated surface: the heightfield is trenched to the
//     tunnel floor, an arch-profile rock tube + terrain-hugging cap ribbon + sampled portal
//     headwalls span the trench, and the multi-surface sampler lets vehicles/animals drive the
//     tunnel floor *under* the mesa while the mesa-top trail crosses *over* the same XZ point.
//   - Hero rock formations are genuine RockFormation 2.0 Pure-SDF layer stacks, baked to QEF
//     dual-contour meshes (`compileRock2Stack` + `bakeRock2StackQefMesh`) and placed from the
//     path network (sandstone arch over the floor road, hoodoos on the mesa top, portal cliff).
//   - Player truck + animal herds (bison / deer / goats) share the pure-logic agents in
//     `CanyonPathTunnel.js` (`StepVehicle`, `PathFollower`), grounded by `CanyonSurfaceAt`.

import * as THREE from 'three';
import { WorldMask2D } from './WorldMask2D.js';
import {
    CreateTerrainLayer,
    EvaluateTerrainRegion,
    ExtractRegionTriangleMesh
} from './TerrainLayerStack.js';
import {
    CANYON_WORLD_BOUNDS, GetCanyonSeedPreset, buildCanyonLayerSpecs, buildCanyonPathNetwork,
    makeRuntimeHeightSampler, BuildRockFormationPlacements, SummarizeCanyonNetwork,
    SamplePathAt, CarvePathHeight, TunnelAt, CanyonSurfaceAt,
    MakeVehicleState, StepVehicle, PathFollower, sampleRouteAtDistance
} from './CanyonPathTunnel.js';
import {
    createDefaultRock2Document, compileRock2Stack, bakeRock2StackQefMesh
} from './RockCliff/RockFormationStackEngine.js';

const Clamp = (V, Lo, Hi) => (V < Lo ? Lo : V > Hi ? Hi : V);
const Lerp = (A, B, T) => A + (B - A) * T;
const Sstep = (T) => { T = Clamp(T, 0, 1); return T * T * (3 - 2 * T); };
const Hash2 = (X, Z) => { const S = Math.sin(X * 12.9898 + Z * 78.233) * 43758.5453; return S - Math.floor(S); };

const STRATA_HEX = [0x8f4326, 0xa85a34, 0xc17a45, 0xa85a34, 0xd9a05f, 0x9c5a38, 0xe2b073, 0x7c4023];
const ROUTE_GUIDE_COLORS = {
    'rim-north': 0xffd166, 'switch-west': 0xc77dff, 'floor': 0xff8c42,
    'switch-east': 0xc77dff, 'tunnel': 0x53d8fb, 'mesa-trail': 0x8aff80
};
const TRACK_COLORS = {
    'rim': new THREE.Color(0xd9b47e), 'switchback': new THREE.Color(0xcfa96f),
    'floor': new THREE.Color(0xdbb47e), 'tunnel': new THREE.Color(0x9a7a52),
    'animal-trail': new THREE.Color(0xe6cda0)
};

/** Arch cross-section points `[lateral, up]` from left floor, up the wall, over the crown, down to right floor. */
export function ArchProfilePoints(HalfW, WallH, CrownH, ArcSegs = 9)
{
    const Pts = [[-HalfW, 0], [-HalfW, WallH]];
    const Rise = Math.max(0.5, CrownH - WallH);
    for (let I = 1; I < ArcSegs; I++)
    {
        const A = Math.PI - (I / ArcSegs) * Math.PI;
        Pts.push([Math.cos(A) * HalfW, WallH + Math.sin(A) * Rise]);
    }
    Pts.push([HalfW, WallH], [HalfW, 0]);
    return Pts;
}

function StrataColorAt(Y, Out)
{
    const Band = Math.abs(Math.floor(Y / 3.4)) % STRATA_HEX.length;
    Out.setHex(STRATA_HEX[Band]);
    return Out;
}

function DisposeObject(Root)
{
    Root.traverse(Obj => {
        if (Obj.geometry) Obj.geometry.dispose();
        const Mats = Array.isArray(Obj.material) ? Obj.material : (Obj.material ? [Obj.material] : []);
        for (const M of Mats) M.dispose();
    });
}

/*==========================================================================================================================================
                                        ANIMAL + TRUCK MESH BUILDERS (LOW-POLY, FLAT-SHADED)
==========================================================================================================================================*/

function BuildAnimalMesh(Kind)
{
    const Specs = {
        bison: { len: 2.7, wid: 1.25, shoulder: 1.85, body: 0x5a3a26, head: 0x3d2716, leg: 0x3a2818, horn: 0xd9c9a8 },
        deer: { len: 1.9, wid: 0.72, shoulder: 1.35, body: 0xb0834f, head: 0xa37a49, leg: 0x8a6538, horn: 0xe6dcc2 },
        goat: { len: 1.25, wid: 0.55, shoulder: 0.95, body: 0xd8d2c4, head: 0xcabfa8, leg: 0xb8ab92, horn: 0x8a7a62 }
    };
    const S = Specs[Kind] || Specs.deer;
    const Group = new THREE.Group();
    Group.rotation.order = 'YXZ';
    const MatBody = new THREE.MeshStandardMaterial({ color: S.body, roughness: 1, flatShading: true });
    const MatHead = new THREE.MeshStandardMaterial({ color: S.head, roughness: 1, flatShading: true });
    const MatLeg = new THREE.MeshStandardMaterial({ color: S.leg, roughness: 1, flatShading: true });
    const MatHorn = new THREE.MeshStandardMaterial({ color: S.horn, roughness: 0.9, flatShading: true });

    const BodyY = S.shoulder * 0.82;
    const Body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), MatBody);
    Body.scale.set(S.wid, S.shoulder * 0.62, S.len);
    Body.position.y = BodyY;
    Group.add(Body);

    if (Kind === 'bison')
    {
        const Hump = new THREE.Mesh(new THREE.SphereGeometry(0.5, 9, 7), MatHead);
        Hump.scale.set(S.wid * 1.05, S.shoulder * 0.55, S.len * 0.42);
        Hump.position.set(0, BodyY + S.shoulder * 0.22, S.len * 0.30);
        Group.add(Hump);
    }

    // Head + snout toward +Z (matches heading convention: rotY maps +Z to forward).
    const Head = new THREE.Mesh(new THREE.BoxGeometry(S.wid * 0.52, S.shoulder * 0.34, S.len * 0.30), MatHead);
    Head.position.set(0, BodyY + S.shoulder * 0.16, S.len * 0.58);
    Head.rotation.x = Kind === 'bison' ? 0.35 : 0.12;
    Group.add(Head);
    const Snout = new THREE.Mesh(new THREE.BoxGeometry(S.wid * 0.36, S.shoulder * 0.22, S.len * 0.20), MatHead);
    Snout.position.set(0, BodyY + S.shoulder * 0.02, S.len * 0.78);
    Group.add(Snout);
    for (const Side of [-1, 1])
    {
        const Ear = new THREE.Mesh(new THREE.ConeGeometry(S.wid * 0.11, S.shoulder * 0.20, 5), MatHead);
        Ear.position.set(Side * S.wid * 0.34, BodyY + S.shoulder * 0.30, S.len * 0.52);
        Ear.rotation.z = -Side * 1.1;
        Group.add(Ear);
        if (Kind === 'bison')
        {
            const Horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), MatHorn);
            Horn.position.set(Side * S.wid * 0.42, BodyY + S.shoulder * 0.34, S.len * 0.55);
            Horn.rotation.z = Side * 1.9;
            Group.add(Horn);
        }
        else if (Kind === 'deer')
        {
            const Antler = new THREE.Group();
            const Beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, S.shoulder * 0.55, 5), MatHorn);
            Beam.position.y = S.shoulder * 0.24;
            Antler.add(Beam);
            for (let Tnie = 0; Tnie < 3; Tnie++)
            {
                const Tine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, S.shoulder * 0.26, 5), MatHorn);
                Tine.position.set(0, S.shoulder * (0.22 + Tnie * 0.16), S.len * 0.06);
                Tine.rotation.x = 0.5;
                Antler.add(Tine);
            }
            Antler.position.set(Side * S.wid * 0.20, BodyY + S.shoulder * 0.32, S.len * 0.50);
            Antler.rotation.z = -Side * 0.35;
            Antler.rotation.x = -0.25;
            Group.add(Antler);
        }
        else
        {
            const Horn = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 5, 8, Math.PI * 0.9), MatHorn);
            Horn.position.set(Side * S.wid * 0.18, BodyY + S.shoulder * 0.36, S.len * 0.48);
            Horn.rotation.set(0.4, 0, Side > 0 ? 2.4 : 0.7);
            Group.add(Horn);
        }
    }

    // Legs on top pivots so walk-cycle swing rotates about the shoulder/hip.
    const Legs = [];
    const LegLen = BodyY - S.shoulder * 0.18;
    for (const [LX, LZ] of [[-S.wid * 0.30, S.len * 0.34], [S.wid * 0.30, S.len * 0.34], [-S.wid * 0.30, -S.len * 0.34], [S.wid * 0.30, -S.len * 0.34]])
    {
        const Pivot = new THREE.Group();
        Pivot.position.set(LX, BodyY - S.shoulder * 0.10, LZ);
        const Leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * S.wid + 0.02, 0.045 * S.wid + 0.015, LegLen, 6), MatLeg);
        Leg.position.y = -LegLen / 2;
        Pivot.add(Leg);
        Group.add(Pivot);
        Legs.push(Pivot);
    }
    const Tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, S.shoulder * 0.42, 5), MatLeg);
    Tail.position.set(0, BodyY + S.shoulder * 0.08, -S.len * 0.52);
    Tail.rotation.x = 0.55;
    Group.add(Tail);

    Group.traverse(O => { if (O.isMesh) { O.castShadow = true; O.receiveShadow = true; } });
    Group.userData.legs = Legs;
    Group.userData.phaseJitter = Math.random() * Math.PI * 2;
    Group.userData.strideScale = S.len;
    return Group;
}

function BuildTruckMesh()
{
    const Truck = new THREE.Group();
    Truck.rotation.order = 'YXZ';
    const Paint = new THREE.MeshStandardMaterial({ color: 0xd8542e, metalness: 0.35, roughness: 0.45, flatShading: true });
    const Dark = new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.4, roughness: 0.6, flatShading: true });
    const Glass = new THREE.MeshStandardMaterial({ color: 0x18242f, metalness: 0.85, roughness: 0.15, flatShading: true });
    const Tyre = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.95, flatShading: true });

    const Body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 4.7), Paint);
    Body.position.y = 0.78; Truck.add(Body);
    const Hood = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.42, 1.15), Paint);
    Hood.position.set(0, 0.66, -2.05); Truck.add(Hood);
    const Cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 2.0), Glass);
    Cabin.position.set(0, 1.42, -0.55); Truck.add(Cabin);
    const Bed = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.5, 1.9), Dark);
    Bed.position.set(0, 1.05, 1.55); Truck.add(Bed);
    const RackBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.7), Dark);
    RackBar.position.set(0, 1.86, 1.55); Truck.add(RackBar);
    const BullBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.18), Dark);
    BullBar.position.set(0, 0.55, -2.72); Truck.add(BullBar);
    const LensF = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffdf8a, emissiveIntensity: 1.6 }));
    LensF.position.set(0, 0.82, -2.66); Truck.add(LensF);
    const SpareGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14);
    SpareGeo.rotateX(Math.PI / 2);
    const Spare = new THREE.Mesh(SpareGeo, Tyre);
    Spare.position.set(0, 1.15, 2.55); Truck.add(Spare);

    const WheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 14);
    WheelGeo.rotateZ(Math.PI / 2);
    const Wheels = [], FrontPivots = [];
    for (const [WX, WZ] of [[-0.95, -1.55], [0.95, -1.55], [-0.95, 1.55], [0.95, 1.55]])
    {
        const Pivot = new THREE.Group();
        Pivot.position.set(WX, 0.44, WZ);
        const Wheel = new THREE.Mesh(WheelGeo, Tyre);
        Pivot.add(Wheel);
        Truck.add(Pivot);
        Wheels.push(Wheel);
        if (WZ < 0) FrontPivots.push(Pivot);
    }
    Truck.traverse(O => { if (O.isMesh) { O.castShadow = true; O.receiveShadow = true; } });
    Truck.userData.wheels = Wheels;
    Truck.userData.frontPivots = FrontPivots;
    return Truck;
}

/*==========================================================================================================================================
                                        CANYON ROCK STUDIO 3.0 VIEWPORT
==========================================================================================================================================*/

export class CanyonRockStudio3Viewport
{
    constructor(Canvas, Callbacks = {})
    {
        this.canvas = Canvas;
        this.callbacks = Callbacks;
        this.active = false;
        this.seedPresetId = 'grand-canyon';
        this.options = { showPaths: true, showRoof: true, showAnimals: true };
        this.cameraMode = 'orbit'; // 'orbit' | 'drive' | 'animal'
        this.followAnimalIndex = 0;
        this.keys = new Set();
        this.orbit = { target: new THREE.Vector3(0, 110, 40), azimuth: -0.65, elevation: 0.52, radius: 1250 };
        this.followOffset = { yaw: 0, pitch: 0.32, dist: 26 };
        this.network = null;
        this.animals = [];
        this.vehicle = null;
        this.vehicleMesh = null;
        this.worldGroup = null;
        this.roofGroup = null;
        this.guidesGroup = null;
        this.animalsGroup = null;
        this.summaryData = null;
        this._clock = new THREE.Clock();
        this._hudTimer = 0;
        this._buildGeneration = 0;
        this._dragging = false;
        this._lastPointer = { x: 0, y: 0 };

        this.renderer = new THREE.WebGLRenderer({ canvas: Canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.06;

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog(0xeccd9f, 1400, 3400);
        this.camera = new THREE.PerspectiveCamera(55, 1, 0.5, 9000);

        // Gradient desert-sky dome.
        const SkyMat = new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: {},
            vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 top = vec3(0.36,0.55,0.74); vec3 hor = vec3(0.97,0.85,0.65); vec3 low = vec3(0.85,0.66,0.47); vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.62)) : mix(hor, low, clamp(-h*3.0,0.0,1.0)); gl_FragColor = vec4(c, 1.0); }'
        });
        this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(4200, 24, 16), SkyMat));

        this.sun = new THREE.DirectionalLight(0xffe3b3, 2.9);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        const SC = this.sun.shadow.camera;
        SC.left = -420; SC.right = 420; SC.top = 420; SC.bottom = -420; SC.near = 50; SC.far = 1800;
        this.sun.shadow.bias = -0.0006;
        this.scene.add(this.sun, this.sun.target);
        this.scene.add(new THREE.HemisphereLight(0xbdd7e8, 0x9a6a44, 0.85));
        this._sunDir = new THREE.Vector3(-0.55, 0.85, 0.38).normalize();

        this._bindPointer();
        this._bindKeyboard();
        if (typeof ResizeObserver !== 'undefined' && Canvas.parentElement)
        {
            new ResizeObserver(() => { if (this.active) this.resize(); }).observe(Canvas.parentElement);
        }
        this.buildWorld(this.seedPresetId);
    }

    /*------------------------------ world construction ------------------------------*/

    buildWorld(SeedPresetId)
    {
        this.seedPresetId = SeedPresetId || this.seedPresetId;
        const Preset = GetCanyonSeedPreset(this.seedPresetId);
        if (this.worldGroup) { this.scene.remove(this.worldGroup); DisposeObject(this.worldGroup); }
        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);

        // 1) Terrain library tools: mask → landform layer stack → evaluated runtime grid.
        const World = new WorldMask2D();
        const Mask = World.addMaskLayer({ id: 'rock3-canyon-mask', name: 'Rock Studio 3.0 Canyon' });
        World.paintPolygonMeters(Mask, [[-640, -640], [640, -640], [640, 640], [-640, 640]], false, 0.0, 4242);
        const Layers = buildCanyonLayerSpecs(Preset.id).map(Spec => CreateTerrainLayer('landform_primitive', Spec));
        const Region = World.addTerrainRegion({
            id: 'rock3-canyon', name: 'Rock Studio 3.0 · Grand Canyon',
            maskLayerId: Mask.id, bounds: { ...CANYON_WORLD_BOUNDS },
            resolution: 200, baseElevation: 6.0, slabThickness: 12.0, shorelineBevel: 0.0,
            maxRelief: 340.0, stack: Layers
        });
        EvaluateTerrainRegion(World, Region);
        this.region = Region;
        this.heightAt = makeRuntimeHeightSampler(Region.runtime, CANYON_WORLD_BOUNDS);
        this.terrainMin = Region.runtime.slabBottom;
        this.terrainMax = Region.runtime.maxHeight;

        // 2) Path network + tunnel, derived from the evaluated terrain.
        this.network = buildCanyonPathNetwork(this.heightAt);
        this._surfaceAt = (X, Z, RefY) => CanyonSurfaceAt(this.network, X, Z, RefY);

        // 3) Terrain mesh, carved + track-coloured by the path network (visible == drivable).
        const MeshData = ExtractRegionTriangleMesh(World, Region, { includeUnderside: true });
        const Positions = MeshData.positions;
        const Colors = MeshData.colors;
        const TrackTmp = new THREE.Color();
        for (let I = 0; I < Positions.length; I += 3)
        {
            const X = Positions[I], Z = Positions[I + 2];
            const OrigY = Positions[I + 1];
            Positions[I + 1] = CarvePathHeight(this.network, X, Z, OrigY);
            const P = SamplePathAt(this.network, X, Z);
            if (P && P.d <= P.w / 2)
            {
                const TC = TRACK_COLORS[P.kind] || TRACK_COLORS.floor;
                const Amt = P.kind === 'animal-trail' ? 0.62 : 0.82;
                Colors[I] = Lerp(Colors[I], TC.r, Amt);
                Colors[I + 1] = Lerp(Colors[I + 1], TC.g, Amt);
                Colors[I + 2] = Lerp(Colors[I + 2], TC.b, Amt);
                if (TunnelAt(this.network, X, Z)) { Colors[I] *= 0.72; Colors[I + 1] *= 0.72; Colors[I + 2] *= 0.75; }
            }
        }
        const TerrainGeo = new THREE.BufferGeometry();
        TerrainGeo.setAttribute('position', new THREE.BufferAttribute(Positions, 3));
        TerrainGeo.setAttribute('color', new THREE.BufferAttribute(Colors, 3));
        TerrainGeo.setIndex(new THREE.BufferAttribute(MeshData.indices, 1));
        TerrainGeo.computeVertexNormals();
        const TerrainMesh = new THREE.Mesh(TerrainGeo,
            new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0.0 }));
        TerrainMesh.receiveShadow = true;
        TerrainMesh.castShadow = false;
        this.worldGroup.add(TerrainMesh);
        this.terrainTris = MeshData.triangleCount;

        // 4) Path guide ribbons (editor readability layer, toggleable).
        this.guidesGroup = this._buildGuideRibbons();
        this.guidesGroup.visible = this.options.showPaths;
        this.worldGroup.add(this.guidesGroup);

        // 5) Tunnel bore: arch tube + cap ribbon + portal headwalls.
        this.roofGroup = new THREE.Group();
        for (const Tunnel of this.network.tunnels) this.roofGroup.add(this._buildTunnel(Tunnel));
        this.roofGroup.visible = this.options.showRoof;
        this.worldGroup.add(this.roofGroup);

        // 6) RockFormation 2.0 hero formations baked from the SDF layer-stack tools.
        // Deferred one tick so the editor's first paint is never blocked by QEF bakes.
        this.formationsGroup = new THREE.Group();
        this.formationStats = [];
        this.worldGroup.add(this.formationsGroup);
        const BuildGen = ++this._buildGeneration;
        const Placements = BuildRockFormationPlacements(this.network);
        setTimeout(() => {
            if (BuildGen !== this._buildGeneration || !this.formationsGroup) return;
            for (const Placement of Placements)
            {
                const Built = this._buildRockFormation(Placement);
                if (Built) this.formationsGroup.add(Built);
            }
            if (this.summaryData) this.summaryData.formations = this.formationStats;
            this.callbacks.onSummary?.(this.summary());
        }, 40);

        // 7) Animals + player truck.
        this.animalsGroup = new THREE.Group();
        this.animalsGroup.visible = this.options.showAnimals;
        this.worldGroup.add(this.animalsGroup);
        this._buildAnimals();
        this._buildVehicle();

        const Summary = SummarizeCanyonNetwork(this.network);
        Summary.reliefM = Math.round(this.terrainMax - this.terrainMin);
        Summary.seedPreset = Preset;
        Summary.terrainTris = this.terrainTris;
        Summary.formations = this.formationStats;
        this.summaryData = Summary;
        this.callbacks.onSummary?.(Summary);
        this.frameAll();
    }

    _buildGuideRibbons()
    {
        const Group = new THREE.Group();
        for (const Route of this.network.routes)
        {
            const Color = new THREE.Color(ROUTE_GUIDE_COLORS[Route.id] || 0xffffff);
            const HalfW = Math.max(1.1, Route.width * 0.22);
            const StepSamples = 2;
            const Pos = [], Col = [], Idx = [];
            let Vi = 0;
            for (let I = 0; I < Route.samples.length; I += StepSamples)
            {
                const S = Route.samples[I];
                const Next = Route.samples[Math.min(Route.samples.length - 1, I + StepSamples)];
                const Prev = Route.samples[Math.max(0, I - StepSamples)];
                let Tx = Next.x - Prev.x, Tz = Next.z - Prev.z;
                const Tl = Math.hypot(Tx, Tz) || 1; Tx /= Tl; Tz /= Tl;
                const Lx = Tz, Lz = -Tx;
                Pos.push(S.x - Lx * HalfW, S.y + 0.45, S.z - Lz * HalfW, S.x + Lx * HalfW, S.y + 0.45, S.z + Lz * HalfW);
                Col.push(Color.r, Color.g, Color.b, Color.r, Color.g, Color.b);
                if (Vi > 1)
                {
                    const A = Vi - 2, B = Vi - 1, C = Vi, D = Vi + 1;
                    Idx.push(A, B, C, B, D, C);
                }
                Vi += 2;
            }
            const Geo = new THREE.BufferGeometry();
            Geo.setAttribute('position', new THREE.Float32BufferAttribute(Pos, 3));
            Geo.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3));
            Geo.setIndex(Idx);
            Geo.computeVertexNormals();
            const Ribbon = new THREE.Mesh(Geo, new THREE.MeshBasicMaterial({
                vertexColors: true, transparent: true, opacity: 0.75, side: THREE.DoubleSide,
                depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
            }));
            Ribbon.renderOrder = 2;
            Group.add(Ribbon);
        }
        return Group;
    }

    _buildTunnel(Tunnel)
    {
        const Group = new THREE.Group();
        const Route = this.network.routeById[Tunnel.routeId];
        const Stations = Route.samples.filter(S => S.dist >= Tunnel.fromDist + 1 && S.dist <= Tunnel.toDist - 1);
        if (Stations.length < 2) return Group;
        const HalfW = Tunnel.width / 2, WallH = Tunnel.wallHeight, CrownH = Tunnel.crownHeight;
        const Profile = ArchProfilePoints(HalfW, WallH, CrownH, 10);

        const StationFrame = (Idx) => {
            const S = Stations[Clamp(Idx, 0, Stations.length - 1)];
            const A = Stations[Math.max(0, Idx - 1)], B = Stations[Math.min(Stations.length - 1, Idx + 1)];
            let Tx = B.x - A.x, Tz = B.z - A.z;
            const Tl = Math.hypot(Tx, Tz) || 1; Tx /= Tl; Tz /= Tl;
            return { s: S, tx: Tx, tz: Tz, lx: Tz, lz: -Tx, heading: Math.atan2(Tx, Tz) };
        };

        // --- Inner arch tube (visible from inside the bore) ---
        {
            const Pos = [], Col = [], Idx = [];
            const C = new THREE.Color();
            Stations.forEach((S, Si) => {
                const F = StationFrame(Si);
                Profile.forEach(([Lat, Up], Pi) => {
                    Pos.push(S.x + F.lx * Lat, Tunnel.floorY + Up, S.z + F.lz * Lat);
                    StrataColorAt(Tunnel.floorY + Up, C);
                    const Jit = 0.82 + Hash2(Si * 3.1, Pi * 7.7) * 0.3;
                    Col.push(C.r * Jit * 0.9, C.g * Jit * 0.85, C.b * Jit * 0.8);
                });
            });
            const PW = Profile.length;
            for (let Si = 0; Si < Stations.length - 1; Si++)
                for (let Pi = 0; Pi < PW - 1; Pi++)
                {
                    const A = Si * PW + Pi, B = A + PW;
                    Idx.push(A, B, A + 1, B, B + 1, A + 1);
                }
            const Geo = new THREE.BufferGeometry();
            Geo.setAttribute('position', new THREE.Float32BufferAttribute(Pos, 3));
            Geo.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3));
            Geo.setIndex(Idx);
            Geo.computeVertexNormals();
            const Tube = new THREE.Mesh(Geo, new THREE.MeshStandardMaterial({
                vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide, flatShading: true
            }));
            Tube.receiveShadow = true; Tube.castShadow = true;
            Group.add(Tube);
        }

        // --- Outer cap ribbon: terrain-hugging rock lid over the trench ---
        {
            const Lats = [-20, -13, -7, -3, 0, 3, 7, 13, 20];
            const ArchOuter = (Lat) => {
                if (Math.abs(Lat) >= HalfW) return Tunnel.floorY + WallH + 1.2;
                const Frac = Lat / HalfW;
                return Tunnel.floorY + WallH + (CrownH - WallH + 1.2) * Math.sqrt(Math.max(0, 1 - Frac * Frac));
            };
            const Pos = [], Col = [], Idx = [];
            const C = new THREE.Color();
            Stations.forEach((S, Si) => {
                const F = StationFrame(Si);
                for (const Lat of Lats)
                {
                    const Wx = S.x + F.lx * Lat, Wz = S.z + F.lz * Lat;
                    const Y = Math.max(this.heightAt(Wx, Wz) + 0.55, ArchOuter(Lat));
                    Pos.push(Wx, Y, Wz);
                    StrataColorAt(Y, C);
                    const Jit = 0.88 + Hash2(Math.floor(Wx / 7), Math.floor(Wz / 7)) * 0.2;
                    Col.push(C.r * Jit, C.g * Jit, C.b * Jit);
                }
            });
            const PW = Lats.length;
            for (let Si = 0; Si < Stations.length - 1; Si++)
                for (let Pi = 0; Pi < PW - 1; Pi++)
                {
                    const A = Si * PW + Pi, B = A + PW;
                    Idx.push(A, B, A + 1, B, B + 1, A + 1);
                }
            const Geo = new THREE.BufferGeometry();
            Geo.setAttribute('position', new THREE.Float32BufferAttribute(Pos, 3));
            Geo.setAttribute('color', new THREE.Float32BufferAttribute(Col, 3));
            Geo.setIndex(Idx);
            Geo.computeVertexNormals();
            const Cap = new THREE.Mesh(Geo, new THREE.MeshStandardMaterial({
                vertexColors: true, roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide
            }));
            Cap.receiveShadow = true; Cap.castShadow = true;
            Group.add(Cap);
        }

        // --- Portal headwalls: sampled cliff face with a real arch opening ---
        const PortalFace = (Portal, IntoDir) => {
            const Heading = Portal.heading;
            const Lx = Math.cos(Heading), Lz = -Math.sin(Heading);
            const Tx = Math.sin(Heading), Tz = Math.cos(Heading);
            const TopAt = (Lat) => {
                const BehindY = this.heightAt(Portal.x + Lx * Lat + Tx * IntoDir * 12, Portal.z + Lz * Lat + Tz * IntoDir * 12);
                return Math.min(Math.max(BehindY, Tunnel.floorY + 15), Tunnel.floorY + 62);
            };
            const Shape = new THREE.Shape();
            Shape.moveTo(-21, 0);
            Shape.lineTo(21, 0);
            Shape.lineTo(21, TopAt(21) - Tunnel.floorY);
            for (let Lat = 17; Lat >= -17; Lat -= 4) Shape.lineTo(Lat, TopAt(Lat) - Tunnel.floorY);
            Shape.lineTo(-21, TopAt(-21) - Tunnel.floorY);
            Shape.closePath();
            const Hole = new THREE.Path();
            Hole.moveTo(-HalfW, 0);
            Hole.lineTo(-HalfW, WallH);
            const Rise = CrownH - WallH;
            for (let I = 1; I < 10; I++)
            {
                const A = Math.PI - (I / 10) * Math.PI;
                Hole.lineTo(Math.cos(A) * HalfW, WallH + Math.sin(A) * Rise);
            }
            Hole.lineTo(HalfW, WallH);
            Hole.lineTo(HalfW, 0);
            Hole.closePath();
            Shape.holes.push(Hole);
            const Geo = new THREE.ShapeGeometry(Shape, 4);
            const Basis = new THREE.Matrix4().makeBasis(
                new THREE.Vector3(Lx, 0, Lz),
                new THREE.Vector3(0, 1, 0),
                new THREE.Vector3(Tx * IntoDir, 0, Tz * IntoDir));
            Basis.setPosition(Portal.x, Tunnel.floorY, Portal.z);
            Geo.applyMatrix4(Basis);
            const Face = new THREE.Mesh(Geo, new THREE.MeshStandardMaterial({
                color: 0x9c5a36, roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide
            }));
            Face.castShadow = true; Face.receiveShadow = true;
            return Face;
        };
        Group.add(PortalFace(Tunnel.portalWest, 1));  // behind the west face is +tangent (into the mesa)
        Group.add(PortalFace(Tunnel.portalEast, -1)); // behind the east face is -tangent (into the mesa)
        return Group;
    }

    _buildRockFormation(Placement)
    {
        try
        {
            const Doc = createDefaultRock2Document(Placement.stackId);
            const Compiled = compileRock2Stack(Doc);
            const Res = Placement.stackId === 'stack-sandstone-arch' ? 56 : Placement.stackId === 'stack-bryce-hoodoos' ? 52 : 48;
            const { mesh, sdfStats } = bakeRock2StackQefMesh(Compiled, { resolution: Res });
            if (!mesh || !mesh.positions || mesh.positions.length === 0) return null;
            const Geo = new THREE.BufferGeometry();
            Geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
            if (mesh.normals) Geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
            if (mesh.albedos) Geo.setAttribute('color', new THREE.BufferAttribute(mesh.albedos, 3));
            Geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
            const Mat = new THREE.MeshStandardMaterial({
                vertexColors: !!mesh.albedos, color: mesh.albedos ? 0xffffff : 0xa85a34,
                roughness: 0.95, metalness: 0.0
            });
            const RockMesh = new THREE.Mesh(Geo, Mat);
            RockMesh.castShadow = true; RockMesh.receiveShadow = true;
            RockMesh.scale.setScalar(Placement.scale);
            RockMesh.position.set(Placement.x, Placement.groundY - Placement.sink, Placement.z);

            let Yaw = Placement.yaw;
            if (Placement.id === 'grand-arch')
            {
                // Align the arch opening (low-leg span axis ⊥ opening axis) with the floor-road tangent.
                Yaw = this._archYawForPath(mesh.positions, Placement.yaw);
            }
            RockMesh.rotation.y = Yaw;
            this.formationStats.push({
                id: Placement.id, name: Placement.name, stackId: Placement.stackId,
                tris: sdfStats ? sdfStats.triangles : 0
            });
            return RockMesh;
        }
        catch (Err)
        {
            console.warn('[RockStudio3] RockFormation bake failed for', Placement.stackId, Err);
            return null;
        }
    }

    /** Yaw that turns the baked arch so its opening runs along the path heading. */
    _archYawForPath(Positions, PathHeading)
    {
        let MinY = Infinity, MaxY = -Infinity;
        for (let I = 1; I < Positions.length; I += 3)
        {
            MinY = Math.min(MinY, Positions[I]); MaxY = Math.max(MaxY, Positions[I]);
        }
        const Cut = MinY + (MaxY - MinY) * 0.22;
        let VarX = 0, VarZ = 0, N = 0;
        for (let I = 0; I < Positions.length; I += 3)
        {
            if (Positions[I + 1] <= Cut) { VarX += Positions[I] * Positions[I]; VarZ += Positions[I + 2] * Positions[I + 2]; N++; }
        }
        // Legs (low vertices) spread along the span axis; the opening passes along the other axis.
        const OpeningIsLocalX = VarZ > VarX;
        if (!OpeningIsLocalX) return PathHeading; // local +Z opening → rotY = heading
        return Math.atan2(-Math.cos(PathHeading), Math.sin(PathHeading));
    }

    _buildAnimals()
    {
        this.animals = [];
        const Herds = [
            { routeId: 'floor', kind: 'bison', count: 5, speed: 1.7 },
            { routeId: 'tunnel', kind: 'deer', count: 4, speed: 2.6 },
            { routeId: 'mesa-trail', kind: 'goat', count: 3, speed: 2.1 },
            { routeId: 'rim-north', kind: 'deer', count: 3, speed: 2.3 }
        ];
        const Rand = (Seed) => { let A = Seed >>> 0; return () => { A = (A * 1664525 + 1013904223) >>> 0; return A / 4294967296; }; };
        const Rnd = Rand(777);
        for (const Herd of Herds)
        {
            const Route = this.network.routeById[Herd.routeId];
            if (!Route) continue;
            for (let I = 0; I < Herd.count; I++)
            {
                const Mesh = BuildAnimalMesh(Herd.kind);
                this.animalsGroup.add(Mesh);
                const Follower = new PathFollower(Route, {
                    Offset: (Rnd() - 0.5) * Math.min(4, Route.width * 0.55),
                    Speed: Herd.speed * (0.82 + Rnd() * 0.36),
                    StartDist: Route.length * (0.15 + Rnd() * 0.55),
                    Dir: Rnd() > 0.5 ? 1 : -1
                });
                this.animals.push({ mesh: Mesh, follower: Follower, kind: Herd.kind, routeId: Herd.routeId, phase: Rnd() * 10 });
            }
        }
    }

    _buildVehicle()
    {
        if (this.vehicleMesh) { this.worldGroup.remove(this.vehicleMesh); DisposeObject(this.vehicleMesh); }
        this.vehicleMesh = BuildTruckMesh();
        this.worldGroup.add(this.vehicleMesh);
        this.resetVehicle();
    }

    resetVehicle()
    {
        const Tunnel = this.network?.tunnels?.[0];
        const Route = this.network?.routeById['tunnel'];
        if (!Tunnel || !Route || !this.vehicleMesh) return;
        const SpawnDist = Math.max(10, Tunnel.fromDist - 130);
        const Spawn = sampleRouteAtDistance(Route, SpawnDist);
        this.vehicle = MakeVehicleState(Spawn.x, Spawn.z, Spawn.heading, this._surfaceAt, Spawn.y);
        this._syncVehicleMesh(0);
        this._camSnap = true;
    }

    /*------------------------------ input + camera ------------------------------*/

    _bindPointer()
    {
        const Canvas = this.canvas;
        Canvas.addEventListener('pointerdown', (E) => {
            this._dragging = true; this._lastPointer = { x: E.clientX, y: E.clientY };
            Canvas.setPointerCapture?.(E.pointerId);
        });
        Canvas.addEventListener('pointermove', (E) => {
            if (!this._dragging || !this.active) return;
            const Dx = E.clientX - this._lastPointer.x, Dy = E.clientY - this._lastPointer.y;
            this._lastPointer = { x: E.clientX, y: E.clientY };
            if (this.cameraMode === 'orbit')
            {
                this.orbit.azimuth -= Dx * 0.005;
                this.orbit.elevation = Clamp(this.orbit.elevation + Dy * 0.004, 0.08, 1.35);
            }
            else
            {
                this.followOffset.yaw -= Dx * 0.006;
                this.followOffset.pitch = Clamp(this.followOffset.pitch + Dy * 0.004, 0.05, 1.2);
            }
        });
        const End = () => { this._dragging = false; };
        Canvas.addEventListener('pointerup', End);
        Canvas.addEventListener('pointercancel', End);
        Canvas.addEventListener('wheel', (E) => {
            if (!this.active) return;
            E.preventDefault();
            const Factor = E.deltaY > 0 ? 1.12 : 0.89;
            if (this.cameraMode === 'orbit') this.orbit.radius = Clamp(this.orbit.radius * Factor, 220, 3200);
            else this.followOffset.dist = Clamp(this.followOffset.dist * Factor, 8, 140);
        }, { passive: false });
    }

    _bindKeyboard()
    {
        window.addEventListener('keydown', (E) => {
            if (E.target && (E.target.tagName === 'INPUT' || E.target.tagName === 'TEXTAREA' || E.target.tagName === 'SELECT')) return;
            this.keys.add(E.code);
            if (!this.active) return;
            if (E.code === 'KeyR') this.resetVehicle();
            if (E.code === 'KeyF') this.cycleCameraMode();
            if (E.code === 'KeyC' && this.cameraMode === 'animal') { this.followAnimalIndex = (this.followAnimalIndex + 1) % Math.max(1, this.animals.length); this._camSnap = true; }
        });
        window.addEventListener('keyup', (E) => this.keys.delete(E.code));
        window.addEventListener('blur', () => this.keys.clear());
    }

    _readInput()
    {
        const K = this.keys;
        return {
            throttle: (K.has('KeyW') || K.has('ArrowUp')) ? 1 : 0,
            brake: (K.has('KeyS') || K.has('ArrowDown')) ? 1 : 0,
            steer: ((K.has('KeyD') || K.has('ArrowRight')) ? 1 : 0) - ((K.has('KeyA') || K.has('ArrowLeft')) ? 1 : 0),
            handbrake: K.has('Space')
        };
    }

    setCameraMode(Mode)
    {
        this.cameraMode = Mode;
        this._camSnap = true;
        this.callbacks.onCameraMode?.(Mode);
    }

    cycleCameraMode()
    {
        const Order = ['orbit', 'drive', 'animal'];
        const Next = Order[(Order.indexOf(this.cameraMode) + 1) % Order.length];
        this.setCameraMode(Next);
    }

    frameAll()
    {
        this.orbit = { target: new THREE.Vector3(0, 110, 60), azimuth: -0.65, elevation: 0.52, radius: 1250 };
        if (this.cameraMode === 'orbit') this._camSnap = true;
    }

    focusRoute(RouteId)
    {
        const Route = this.network?.routeById[RouteId];
        if (!Route) return;
        const Mid = sampleRouteAtDistance(Route, Route.length * 0.5);
        this.orbit.target.set(Mid.x, Mid.y + 18, Mid.z);
        this.orbit.radius = Clamp(Route.length * 0.55, 320, 1400);
        this.setCameraMode('orbit');
    }

    setActive(On)
    {
        this.active = !!On;
        if (On) { this.resize(); this._camSnap = true; this._clock.getDelta(); }
    }

    resize()
    {
        const W = this.canvas.clientWidth || this.canvas.parentElement?.clientWidth || 800;
        const H = this.canvas.clientHeight || this.canvas.parentElement?.clientHeight || 600;
        if (W > 0 && H > 0)
        {
            this.renderer.setSize(W, H, false);
            this.camera.aspect = W / H;
            this.camera.updateProjectionMatrix();
        }
    }

    setOption(Name, Value)
    {
        if (Name === 'showPaths' && this.guidesGroup) this.guidesGroup.visible = !!Value;
        if (Name === 'showRoof' && this.roofGroup) this.roofGroup.visible = !!Value;
        if (Name === 'showAnimals' && this.animalsGroup) this.animalsGroup.visible = !!Value;
        this.options[Name] = Value;
    }

    /*------------------------------ per-frame ------------------------------*/

    _syncVehicleMesh(Dt)
    {
        if (!this.vehicle || !this.vehicleMesh) return;
        const V = this.vehicle;
        this.vehicleMesh.position.set(V.x, V.y, V.z);
        const Fx = Math.sin(V.heading), Fz = Math.cos(V.heading);
        this.vehicleMesh.rotation.y = Math.atan2(-Fx, -Fz);
        this.vehicleMesh.rotation.x = V.pitch;
        const LatV = V.vx * Fz - V.vz * Fx;
        this.vehicleMesh.rotation.z = Clamp(LatV * 0.012, -0.06, 0.06) + V.roll;
        const Wheels = this.vehicleMesh.userData.wheels || [];
        for (const W of Wheels) W.rotation.x = V.wheelSpin;
        for (const P of this.vehicleMesh.userData.frontPivots || []) P.rotation.y = V.steerVis * 0.9;
    }

    _updateAnimals(Dt)
    {
        for (const Animal of this.animals)
        {
            const Pose = Animal.follower.update(Dt);
            const SpeedNow = Math.abs(Animal.follower.speed);
            Animal.phase += Dt * SpeedNow * 2.4;
            const Bob = Math.abs(Math.sin(Animal.phase)) * 0.07;
            Animal.mesh.position.set(Pose.x, Pose.y + Bob, Pose.z);
            Animal.mesh.rotation.y = Pose.heading;
            Animal.mesh.rotation.x = -Pose.pitch * 0.7;
            const Legs = Animal.mesh.userData.legs || [];
            Legs.forEach((Leg, I) => {
                const Swing = Math.sin(Animal.phase + (I % 2 === 0 ? 0 : Math.PI) + (I > 1 ? Math.PI : 0)) * 0.45;
                Leg.rotation.x = Swing * Clamp(SpeedNow / 2, 0.3, 1);
            });
        }
    }

    _updateCamera(Dt)
    {
        const Cam = this.camera;
        let Desired = null, Look = null;
        if (this.cameraMode === 'drive' && this.vehicle)
        {
            const V = this.vehicle;
            const Yaw = V.heading + this.followOffset.yaw;
            const Fx = Math.sin(Yaw), Fz = Math.cos(Yaw);
            const Elev = this.followOffset.pitch;
            Desired = new THREE.Vector3(
                V.x - Fx * Math.cos(Elev) * this.followOffset.dist,
                V.y + Math.sin(Elev) * this.followOffset.dist + 2.5,
                V.z - Fz * Math.cos(Elev) * this.followOffset.dist);
            Look = new THREE.Vector3(V.x + Math.sin(V.heading) * 9, V.y + 1.6, V.z + Math.cos(V.heading) * 9);
            if (TunnelAt(this.network, V.x, V.z)) Desired.y = Math.min(Desired.y, V.y + 7.0);
        }
        else if (this.cameraMode === 'animal' && this.animals.length)
        {
            const Animal = this.animals[this.followAnimalIndex % this.animals.length];
            const P = Animal.mesh.position;
            Desired = new THREE.Vector3(P.x - Math.sin(Animal.mesh.rotation.y + this.followOffset.yaw) * this.followOffset.dist * 0.7,
                P.y + Math.sin(this.followOffset.pitch) * this.followOffset.dist * 0.7 + 3,
                P.z - Math.cos(Animal.mesh.rotation.y + this.followOffset.yaw) * this.followOffset.dist * 0.7);
            Look = new THREE.Vector3(P.x, P.y + 1.4, P.z);
        }
        else
        {
            const O = this.orbit;
            Desired = new THREE.Vector3(
                O.target.x + Math.sin(O.azimuth) * Math.cos(O.elevation) * O.radius,
                O.target.y + Math.sin(O.elevation) * O.radius,
                O.target.z + Math.cos(O.azimuth) * Math.cos(O.elevation) * O.radius);
            Look = O.target.clone();
        }
        // Keep the camera out of the canyon walls.
        const GroundY = this._surfaceAt(Desired.x, Desired.z, Desired.y + 40);
        if (Desired.y < GroundY + 3) Desired.y = GroundY + 3;
        if (this._camSnap) { Cam.position.copy(Desired); this._camSnap = false; }
        else
        {
            const K = 1 - Math.exp(-6 * Dt);
            Cam.position.lerp(Desired, K);
        }
        Cam.lookAt(Look);
        // Sun shadow frustum follows the focus point.
        this.sun.target.position.copy(Look);
        this.sun.position.copy(Look).addScaledVector(this._sunDir, 900);
    }

    _updateHud()
    {
        const SetText = (Id, Text) => { const El = document.getElementById(Id); if (El) El.textContent = Text; };
        const V = this.vehicle;
        if (V)
        {
            const P = SamplePathAt(this.network, V.x, V.z);
            const Tunnel = TunnelAt(this.network, V.x, V.z);
            SetText('hud-rock3-speed', `${Math.round(Math.abs(V.speed) * 3.6)} km/h`);
            SetText('hud-rock3-zone', Tunnel ? 'Tunnel Mesa Bore' : (this.network.routeById[P?.routeId]?.name || 'Off-path'));
            SetText('hud-rock3-alt', `${Math.round(V.y)} m`);
        }
        SetText('hud-rock3-cam', this.cameraMode.toUpperCase());
        if (this.vehicleMesh) SetText('hud-rock3-mode', this.cameraMode === 'drive' ? 'DRIVE · WASD' : this.cameraMode.toUpperCase());
    }

    render()
    {
        if (!this.network) return;
        const Dt = Math.min(this._clock.getDelta(), 0.05);
        if (this.options.showAnimals) this._updateAnimals(Dt);
        if (this.vehicle)
        {
            const Input = this.active ? this._readInput() : { throttle: 0, brake: 0, steer: 0, handbrake: false };
            const Sub = 2;
            for (let I = 0; I < Sub; I++) StepVehicle(this.vehicle, Input, Dt / Sub, this._surfaceAt);
            this._syncVehicleMesh(Dt);
        }
        this._updateCamera(Math.max(Dt, 1 / 240));
        this._hudTimer += Dt;
        if (this._hudTimer > 0.2) { this._hudTimer = 0; this._updateHud(); }
        this.renderer.render(this.scene, this.camera);
    }

    summary()
    {
        return {
            ...(this.summaryData || {}),
            vehicle: this.vehicle ? {
                x: Math.round(this.vehicle.x), z: Math.round(this.vehicle.z),
                y: Math.round(this.vehicle.y * 10) / 10,
                speedKmh: Math.round(Math.abs(this.vehicle.speed) * 3.6),
                routeId: SamplePathAt(this.network, this.vehicle.x, this.vehicle.z)?.routeId || null,
                inTunnel: !!TunnelAt(this.network, this.vehicle.x, this.vehicle.z)
            } : null,
            animals: this.animals.length,
            cameraMode: this.cameraMode,
            options: { ...this.options }
        };
    }
}
