/*==========================================================================================================================================
                                                    BUILDINGGENERATOR.JS
==========================================================================================================================================*/
// Procedural massing + facade assembly for the Frontier City Block Studio.
//
// A building is generated in three stages:
//   1. MASSING  — footprint polygon, storey table, chamfers, setbacks, podium/tower split,
//                 mansard or saw-tooth roof, roof furniture. Every volume is a plain CCW polygon
//                 in the XZ plane so it can be fractured as islands.
//   2. FACADES  — each volume emits four (or N, for chamfers) FacadePages that run the full
//                 FacadeKit: plinth, quoins, pilasters, punched/curtain/arched windows, balconies,
//                 fire escapes, cornice, parapet, roof edge.
//   3. INTERIOR — floor plates, core, stair runs, columns. Visible through blown-out windows and
//                 missing floors after the fracture stage; also the flood-fill seed source for
//                 outside air.

import
{
    Clamp, Lerp, SmoothStep, EPS, SeededRandom, HashString,
    V3Add, V3Sub, V3Mul, V3Norm, V3Cross, V3Dot, V3Lerp, V3Dist,
    PolygonArea2D
} from './GeometryMath.js';
import { MeshBuilder, Part } from './MeshBuilder.js';
import
{
    FacadePage, BuildFacade, EmitRectAvoidingHoles, InsideHole, RectHitsHole,
    FacadeStyleProfiles, FacadeStyleIds, WindowState
} from './FacadeKit.js';

/*==========================================================================================================================
                                                     PROFILE TABLES
==========================================================================================================================*/

export const DamagePatternLabels =
{
    pristine:        'Pristine (reference)',
    lightBlast:      'Light blast damage',
    heavyBlast:      'Heavy blast damage',
    partialCollapse: 'Partial collapse',
    gutted:          'Gutted shell',
    collapsed:       'Total collapse'
};

const StoreyKinds = ['ground', 'floor', 'floor', 'floor', 'floor', 'floor', 'floor', 'floor', 'floor', 'mech'];

/*==========================================================================================================================
                                                POLYGON / MASSING HELPERS
==========================================================================================================================*/

/** Rectangle footprint as a CCW polygon in (x, z). */
export function RectangleFootprint(W, D, Cz = 0, Cx = 0)
{
    return [
        [Cx - W / 2, Cz - D / 2],
        [Cx + W / 2, Cz - D / 2],
        [Cx + W / 2, Cz + D / 2],
        [Cx - W / 2, Cz + D / 2]
    ];
}

/** Rectangle with chamfered / splayed corners (each corner cut by its own amount). */
export function ChamferedFootprint(W, D, Chamfer = 0.6, Cz = 0, Cx = 0)
{
    const Hx = W / 2, Hz = D / 2;
    const C = Math.min(Chamfer, Math.min(Hx, Hz) * 0.55);
    if (C <= 0.02) return RectangleFootprint(W, D, Cz, Cx);
    return [
        [Cx - Hx + C, Cz - Hz],
        [Cx + Hx - C, Cz - Hz],
        [Cx + Hx,     Cz - Hz + C],
        [Cx + Hx,     Cz + Hz - C],
        [Cx + Hx - C, Cz + Hz],
        [Cx - Hx + C, Cz + Hz],
        [Cx - Hx,     Cz + Hz - C],
        [Cx - Hx,     Cz - Hz + C]
    ];
}

/** Asymmetric L / T / U massing: `Notches` is a list of {Side, Size, Offset} measured from the
 *  footprint's minimum corner. Returns only rectangles (kept separate so each can be fractured). */
export function NotchedFootprint(W, D, Rng, Style)
{
    const Layout = Rng.Next();
    if (Layout < 0.34)
    {
        // L-plan: full rectangle + a rear wing
        const WingW = Clamp(W * Rng.Range(0.42, 0.6), 6, W);
        const WingD = D * Rng.Range(0.5, 1.35);
        return [
            { Poly: RectangleFootprint(W, D, 0, 0), Name: 'main' },
            { Poly: RectangleFootprint(WingW, WingD, -D / 2 - WingD / 2 + 0.4, -W / 2 + WingW / 2), Name: 'rear wing' }
        ];
    }
    if (Layout < 0.58)
    {
        // Podium + tower: wide low base with a slimmer shaft
        const PodiumH = Rng.Range(0.42, 0.62);
        return [
            { Poly: RectangleFootprint(W, D, 0, 0), Name: 'podium', Fraction: PodiumH },
            { Poly: RectangleFootprint(W * Rng.Range(0.5, 0.72), D * Rng.Range(0.55, 0.8), Rng.Jitter(D * 0.1), Rng.Jitter(W * 0.08)), Name: 'tower', Fraction: 1 - PodiumH, OfRemaining: true }
        ];
    }
    if (Layout < 0.76)
    {
        // Twin-wing H plan
        const Gap = D * Rng.Range(0.18, 0.3);
        const WingD = (D - Gap) / 2;
        return [
            { Poly: RectangleFootprint(W, WingD, -D / 2 + WingD / 2, 0), Name: 'wing north' },
            { Poly: RectangleFootprint(W, WingD, D / 2 - WingD / 2, 0), Name: 'wing south' },
            { Poly: RectangleFootprint(W * 0.42, Gap + 0.4, 0, 0), Name: 'link' }
        ];
    }
    // Simple chamfered / rectangular slab with a set-back crown
    return [
        { Poly: Rng.Chance(0.5) ? ChamferedFootprint(W, D, Rng.Range(0.4, 1.6)) : RectangleFootprint(W, D), Name: 'main' }
    ];
}

/** Extrude a CCW footprint as a wall shell (4-8 sides) with an outward offset. */
function EmitFootprintShell(B, Poly, BaseY, TopY, PartId, Options = {})
{
    const Offset = Options.Offset ?? 0;
    const UvScale = Options.UvScale ?? 0.35;
    const N = Poly.length;
    let Run = 0;
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[I], Bp = Poly[(I + 1) % N];
        const Ex = Bp[0] - A[0], Ez = Bp[1] - A[1];
        const Len = Math.hypot(Ex, Ez);
        if (Len < 1e-5) continue;
        const Nx = Ez / Len, Nz = -Ex / Len;     // outward for CCW (x,z)
        const Onx = Nx * Offset, Onz = Nz * Offset;
        const A0 = [A[0] + Onx, BaseY, A[1] + Onz];
        const B0 = [Bp[0] + Onx, BaseY, Bp[1] + Onz];
        const A1 = [A[0] + Onx, TopY, A[1] + Onz];
        const B1 = [Bp[0] + Onx, TopY, Bp[1] + Onz];
        const U0 = Run * UvScale, U1 = (Run + Len) * UvScale;
        const V0 = BaseY * UvScale, V1 = TopY * UvScale;
        B.AddTriangle(A0, A1, B1, [U0, V0], [U0, V1], [U1, V1], PartId, [[Nx, 0, Nz], [Nx, 0, Nz], [Nx, 0, Nz]]);
        B.AddTriangle(A0, B1, B0, [U0, V0], [U1, V1], [U1, V0], PartId, [[Nx, 0, Nz], [Nx, 0, Nz], [Nx, 0, Nz]]);
        Run += Len;
    }
}

/** Inward-facing shell (interior wall surfaces seen through blown-out openings). */
function EmitFootprintShellInward(B, Poly, BaseY, TopY, PartId, Options = {})
{
    const Inset = Options.Inset ?? 0;
    const UvScale = Options.UvScale ?? 0.35;
    const N = Poly.length;
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[I], Bp = Poly[(I + 1) % N];
        const Ex = Bp[0] - A[0], Ez = Bp[1] - A[1];
        const Len = Math.hypot(Ex, Ez);
        if (Len < 1e-5) continue;
        const Nx = Ez / Len, Nz = -Ex / Len;
        const A0 = [A[0] - Nx * Inset, BaseY, A[1] - Nz * Inset];
        const B0 = [Bp[0] - Nx * Inset, BaseY, Bp[1] - Nz * Inset];
        const A1 = [A[0] - Nx * Inset, TopY, A[1] - Nz * Inset];
        const B1 = [Bp[0] - Nx * Inset, TopY, Bp[1] - Nz * Inset];
        const U0 = 0, U1 = Len * UvScale, V0 = BaseY * UvScale, V1 = TopY * UvScale;
        B.AddTriangle(A0, B1, A1, [U0, V0], [U1, V1], [U0, V1], PartId, [[-Nx, 0, -Nz], [-Nx, 0, -Nz], [-Nx, 0, -Nz]]);
        B.AddTriangle(A0, B0, B1, [U0, V0], [U1, V0], [U1, V1], PartId, [[-Nx, 0, -Nz], [-Nx, 0, -Nz], [-Nx, 0, -Nz]]);
    }
}

/*==========================================================================================================================
                                                     THE GENERATOR
==========================================================================================================================*/

let BuildingSerial = 0;

export class BuildingGenerator
{
    constructor(Seed = 'frontier-city')
    {
        this.SetSeed(Seed);
        this.StyleWeights = null;
    }

    SetSeed(Seed)
    {
        this.Seed = Seed;
        return this;
    }

    Rng(Salt)
    {
        return new SeededRandom(`${this.Seed}::${Salt}`);
    }

    /*--------------------------------------------------------------------------------------------------
                                        STYLE RESOLUTION / PARAMETERS
    --------------------------------------------------------------------------------------------------*/

    /** Pick the facade style for a slot. `Context` can bias by district or archetype. */
    PickStyle(Rng, Context = {})
    {
        const Allowed = Context.AllowStyles || FacadeStyleIds;
        const Weights = Context.StyleWeights || null;
        if (Weights)
        {
            const Pool = [];
            for (const Id of Allowed) for (let I = 0; I < (Weights[Id] ?? 0) * 100; ++I) Pool.push(Id);
            if (Pool.length) return Rng.Pick(Pool);
        }
        return Rng.Pick(Allowed);
    }

    ResolveSpec(StyleId, Rng, Options = {})
    {
        const P = FacadeStyleProfiles[StyleId] || FacadeStyleProfiles.prewarMasonry;
        const Storeys = Options.Floors ?? Rng.Int(3, 8);
        const BayWidth = Rng.Range(P.bayWidth[0], P.bayWidth[1]);
        const GroundHeight = Rng.Range(P.groundHeight[0], P.groundHeight[1]);

        const Floors = [{ Y0: 0, Y1: GroundHeight, Kind: 'ground' }];
        let Y = GroundHeight;
        for (let F = 1; F < Storeys; ++F)
        {
            const Kind = (F === Storeys - 1 && Rng.Chance(0.32)) ? 'mech' : 'floor';
            const H = Kind === 'mech' ? Rng.Range(2.6, 3.1) : Rng.Range(P.floorHeight[0], P.floorHeight[1]);
            Floors.push({ Y0: Y, Y1: Y + H, Kind });
            Y += H;
        }
        // parapet is part of the wall volume, roof deck sits at the top storey
        const ParapetH = P.parapet ? P.parapet.height : 0.9;
        return {
            ...P,
            styleId: StyleId,
            BayWidth,
            Floors,
            FloorYs: Floors.map(F => F.Y0),
            Height: Y + ParapetH,
            BodyHeight: Y,
            GroundHeight,
            balcony: P.balconyChance > 0
                ? { chance: P.balconyChance, depth: Rng.Range(1.15, 1.75), railing: Rng.Chance(0.6) ? 'iron' : 'solid' }
                : null,
            windowAC: true,
            pilasterPart: P.wallPart,
            downpipes: true
        };
    }

    /*--------------------------------------------------------------------------------------------------
                                             MASSING (VOLUMES)
    --------------------------------------------------------------------------------------------------*/

    /**
     * Produce the massing study for one building: a list of volumes, each with a CCW footprint,
     * a base/top Y and a role. Setbacks, podiums and crowns are separate volumes.
     */
    BuildMassing(Rng, Options)
    {
        const Width = Options.Width;
        const Depth = Options.Depth;
        const Storeys = Options.Storeys;
        const StoreyHeight = Options.StoreyHeight;
        const TotalH = Storeys * StoreyHeight;
        const StyleId = Options.StyleId;
        const Prof = FacadeStyleProfiles[StyleId];

        const volumes = [];
        const HeightCap = Math.min(TotalH, 130);

        // --- character archetype decides the vertical composition
        // Each style has a plausible massing vocabulary — a Victorian terrace never becomes a
        // podium tower, a curtain-wall office never becomes a two-storey row house.
        const ArchetypePools =
        {
            prewarMasonry:      ['slab', 'slab', 'chamfer', 'stepped'],
            midcenturyCurtain:  ['slab', 'towerPodium', 'towerPodium'],
            brutalistConcrete:  ['slab', 'chamfer', 'towerPodium'],
            sashVictorian:      ['rowhouse', 'rowhouse', 'heritage'],
            modernTower:        ['towerPodium', 'towerPodium', 'chamfer'],
            decoSetback:        ['stepped', 'stepped', 'towerPodium'],
            warehouse:          ['warehouseZero', 'warehouseZero', 'slab'],
            cornerShops:        ['slab', 'chamfer', 'heritage']
        };
        let Archetype = Options.Archetype || Rng.Pick(ArchetypePools[StyleId] || ['slab']);
        if (!ArchetypePools[StyleId]) Archetype = 'slab';
        if (Archetype === 'rowhouse')
        {
            // narrow party-wall rowhouse massing: chamfer only at the street corner
            Archetype = 'heritage';
        }

        const Chamfer = ['chamfer', 'heritage'].includes(Archetype) ? Rng.Range(0.5, 2.2) : 0;

        if (Archetype === 'stepped')
        {
            // Art-Deco / wedding-cake setbacks: 3-4 tiers, each inset on the street side
            const Tiers = 2 + Math.floor(Rng.Next() * 3);
            let Base = 0;
            let W = Width, D = Depth, Cx = 0, Cz = 0;
            const Remaining = HeightCap;
            for (let T = 0; T < Tiers; ++T)
            {
                const Share = (T === 0) ? Rng.Range(0.38, 0.5) : (T === Tiers - 1 ? 1 : Rng.Range(0.2, 0.3));
                const H = (T === Tiers - 1) ? (HeightCap - Base) : Math.max(StoreyHeight * 2, Remaining * Share);
                const Top = Math.min(HeightCap, Base + H);
                volumes.push({
                    Poly: ChamferedFootprint(W, D, Chamfer * (T > 0 ? 0.5 : 1), Cz, Cx),
                    BaseY: Base, TopY: Top, Name: `tier ${T + 1}`, Role: 'body'
                });
                Base = Top;
                if (Base >= HeightCap - 0.01) break;
                // inset toward the centre; front stays aligned for a "streamlined" deco mass
                const InsetW = W * Rng.Range(0.08, 0.16);
                const InsetD = D * Rng.Range(0.06, 0.14);
                W -= InsetW; D -= InsetD;
                Cz += (Rng.Chance(0.5) ? 1 : -1) * InsetD * 0.35;
            }
        }
        else if (Archetype === 'towerPodium')
        {
            const PodiumFloors = Math.max(2, Math.round(Storeys * Rng.Range(0.18, 0.3)));
            const PodiumTop = PodiumFloors * StoreyHeight;
            volumes.push({
                Poly: RectangleFootprint(Width, Depth, 0, 0),
                BaseY: 0, TopY: PodiumTop, Name: 'podium', Role: 'podium'
            });
            const TowerW = Width * Rng.Range(0.58, 0.82);
            const TowerD = Depth * Rng.Range(0.62, 0.9);
            const TowerCx = Rng.Jitter(Width * 0.06);
            const TowerCz = Rng.Jitter(Depth * 0.06);
            let TowerTop = HeightCap;
            let Crown = null;
            if (Rng.Chance(0.35))
            {
                // mechanical crown box
                Crown = { W: TowerW * 0.62, D: TowerD * 0.62, H: Rng.Range(3.4, 6.2) };
                TowerTop = HeightCap - Crown.H;
            }
            volumes.push({
                Poly: Chamfer > 0 ? ChamferedFootprint(TowerW, TowerD, Chamfer, TowerCz, TowerCx) : RectangleFootprint(TowerW, TowerD, TowerCz, TowerCx),
                BaseY: PodiumTop, TopY: TowerTop, Name: 'tower', Role: 'tower'
            });
            if (Crown)
            {
                volumes.push({
                    Poly: RectangleFootprint(Crown.W, Crown.D, TowerCz, TowerCx),
                    BaseY: TowerTop, TopY: TowerTop + Crown.H, Name: 'crown plant', Role: 'crown'
                });
            }
        }
        else if (Archetype === 'heritage')
        {
            // two-storey-high shopfronts with a heavy cornice and a mansard attic
            const BodyTop = HeightCap * Rng.Range(0.82, 0.9);
            volumes.push({
                Poly: ChamferedFootprint(Width, Depth, Chamfer, 0, 0),
                BaseY: 0, TopY: BodyTop, Name: 'body', Role: 'body'
            });
            const MansardH = HeightCap - BodyTop;
            volumes.push({
                Poly: RectangleFootprint(Width * 0.94, Depth * 0.9, Depth * 0.03, 0),
                BaseY: BodyTop, TopY: BodyTop + MansardH, Name: 'mansard', Role: 'mansard'
            });
        }
        else if (Archetype === 'warehouseZero')
        {
            volumes.push({
                Poly: RectangleFootprint(Width, Depth, 0, 0),
                BaseY: 0, TopY: HeightCap, Name: 'body', Role: 'body'
            });
        }
        else
        {
            // Plain slab, optionally with a set-back crown / plant room
            const BodyTop = Rng.Chance(0.3) ? HeightCap - Rng.Range(2.8, 5.5) : HeightCap;
            volumes.push({
                Poly: Chamfer > 0 ? ChamferedFootprint(Width, Depth, Chamfer, 0, 0) : RectangleFootprint(Width, Depth, 0, 0),
                BaseY: 0, TopY: BodyTop, Name: 'body', Role: 'body'
            });
            if (BodyTop < HeightCap - 0.5)
            {
                volumes.push({
                    Poly: RectangleFootprint(Width * Rng.Range(0.55, 0.75), Depth * Rng.Range(0.6, 0.8), Rng.Jitter(Depth * 0.06), Rng.Jitter(Width * 0.06)),
                    BaseY: BodyTop, TopY: HeightCap, Name: 'plant room', Role: 'mech'
                });
            }
        }

        return { Archetype, volumes, Chamfer, TotalH: HeightCap };
    }

    /*--------------------------------------------------------------------------------------------------
                                              MAIN ENTRY POINT
    --------------------------------------------------------------------------------------------------*/

    /**
     * Generate one complete building.
     *  Options: { Seed, FootprintWidth, FootprintDepth, Floors, StyleId, DamageProfile, Archetype,
     *             AllowStyles, Name, GroundLevel, Rotation }
     */
    Generate(Options = {})
    {
        const Rng = new SeededRandom(Options.Seed ?? `${this.Seed}::building::${BuildingSerial++}`);
        const StyleId = Options.StyleId && FacadeStyleProfiles[Options.StyleId]
            ? Options.StyleId
            : this.PickStyle(Rng, Options);

        const Width = Options.FootprintWidth ?? Rng.Range(11, 26);
        const Depth = Options.FootprintDepth ?? Rng.Range(10, 22);
        const StyleProf = FacadeStyleProfiles[StyleId];
        const StoreyRanges =
        {
            prewarMasonry: [4, 9], midcenturyCurtain: [5, 13], brutalistConcrete: [3, 8],
            sashVictorian: [2, 4], modernTower: [7, 16], decoSetback: [6, 14],
            warehouse: [2, 5], cornerShops: [3, 6]
        };
        const SR = StoreyRanges[StyleId] || [3, 8];
        const Storeys = Options.Floors ?? Rng.Int(SR[0], SR[1]);
        const StoreyHeight = (StyleProf.floorHeight[0] + StyleProf.floorHeight[1]) / 2;
        const DamageProfile = Clamp(Options.DamageProfile ?? 0.45, 0, 1);

        const Massing = this.BuildMassing(Rng, { Width, Depth, Storeys, StoreyHeight, StyleId, Archetype: Options.Archetype });
        const Spec = this.ResolveSpec(StyleId, Rng, { Floors: Storeys });
        // Facade + masonry metrics surfaced to the studio / exporter documentation.
        Spec.wallThickness = StyleId === 'midcenturyCurtain' || StyleId === 'modernTower' ? 0.24
            : StyleId === 'brutalistConcrete' ? 0.42 : 0.32;
        Spec.wallRowHeight = StyleId === 'warehouse' ? 0.62 : 0.78;

        const Name = Options.Name ?? `${StyleProf.label.split(' ')[0]} ${StyleId === 'warehouse' ? 'warehouse' : 'block'} ${String(++BuildingSerial).padStart(2, '0')}`;

        // --- damage topology: where on each elevation the blast came from
        const DamageMap = this.PlanDamage(Rng, Massing, Spec, DamageProfile, Width, Depth);

        const Builder = new MeshBuilder(Name);
        const Interior = new MeshBuilder(`${Name}::interior`);
        const RoofBuilder = new MeshBuilder(`${Name}::roof`);
        const Volumes = [];
        const Windows = [];
        let VolumeId = 0;

        for (const Vol of Massing.volumes)
        {
            const VolInfo = this.BuildVolume(Builder, Interior, RoofBuilder, Vol, Spec, Rng, DamageMap, DamageProfile, VolumeId++);
            Volumes.push(VolInfo);
            for (const W of VolInfo.Windows) Windows.push(W);
        }

        // --- ground slab + sidewalk apron
        const FootprintMin = Massing.volumes[0].Poly.reduce((A, P) => [Math.min(A[0], P[0]), Math.min(A[1], P[1])], [Infinity, Infinity]);
        const FootprintMax = Massing.volumes[0].Poly.reduce((A, P) => [Math.max(A[0], P[0]), Math.max(A[1], P[1])], [-Infinity, -Infinity]);
        const GroundBuilder = new MeshBuilder(`${Name}::ground`);
        EmitGroundApron(GroundBuilder, FootprintMin, FootprintMax, Rng, Spec);

        const MeshBounds = Builder.ComputeBounds();
        return {
            Id: `bld_${HashString(Name).toString(16)}`,
            Name,
            StyleId,
            StyleLabel: StyleProf.label,
            Archetype: Massing.Archetype,
            Seed: Options.Seed ?? null,
            FootprintWidth: Width,
            FootprintDepth: Depth,
            Storeys,
            Height: Massing.TotalH,
            DamageProfile,
            Builder,
            Interior,
            Roof: RoofBuilder,
            Ground: GroundBuilder,
            Volumes,
            Windows,
            DamageMap,
            Footprint: Massing.volumes[0].Poly,
            Bounds: MeshBounds,
            Stats: {
                Triangles: Builder.TriangleCount + Interior.TriangleCount + RoofBuilder.TriangleCount,
                ShellTriangles: Builder.TriangleCount,
                InteriorTriangles: Interior.TriangleCount,
                RoofTriangles: RoofBuilder.TriangleCount,
                Windows: Windows.length,
                Volumes: Volumes.length,
                Floors: Spec.Floors.length
            },
            Spec
        };
    }

    /*--------------------------------------------------------------------------------------------------
                                          DAMAGE / DESTRUCTION PLAN
    --------------------------------------------------------------------------------------------------*/

    /** Decide where blasts detonate on this building: which elevations, at what heights, radii. */
    PlanDamage(Rng, Massing, Spec, DamageProfile, Width, Depth)
    {
        const Blasts = [];
        const HoleMap = new Map();   // volumeId -> [{FaceName, U, V, Rx, Ry}]
        const Count = DamageProfile <= 0.05 ? 0 : Math.max(1, Math.round(DamageProfile * Rng.Range(1.5, 4.5)));
        for (let I = 0; I < Count; ++I)
        {
            const Face = Rng.Pick(['front', 'right', 'back', 'left']);
            const Extent = (Face === 'front' || Face === 'back') ? Width : Depth;
            const H = Massing.TotalH;
            const V = Clamp(Rng.Range(Spec.GroundHeight * 0.55, H * 0.92), 1.2, H - 0.8);
            Blasts.push({
                Face,
                U: Rng.Range(Extent * 0.16, Extent * 0.84),
                V,
                Rx: Rng.Range(1.1, 3.4) * (0.6 + DamageProfile * 1.1),
                Ry: Rng.Range(0.9, 2.6) * (0.6 + DamageProfile * 1.1),
                N1: Rng.Range(0.10, 0.30),
                N2: Rng.Range(0.05, 0.16),
                P1: Rng.Range(0, Math.PI * 2),
                P2: Rng.Range(0, Math.PI * 2),
                VolumeId: 0
            });
        }
        // Roof collapse craters
        const RoofCraters = [];
        if (DamageProfile > 0.4)
        {
            const N = Math.round(DamageProfile * Rng.Range(1, 3));
            for (let I = 0; I < N; ++I)
                RoofCraters.push({ X: Rng.Jitter(Width * 0.3), Z: Rng.Jitter(Depth * 0.3), Rx: Rng.Range(1.0, 3.2), Rz: Rng.Range(1.0, 3.2) });
        }
        // Storey collapse: a contiguous band of floors has pancaked
        let CollapseBand = null;
        if (DamageProfile > 0.55 && Rng.Chance(0.55))
        {
            const Floors = Spec.Floors;
            const Start = Math.max(1, Math.floor(Rng.Range(1, Floors.length - 1)));
            const Span = Math.max(1, Math.round(Rng.Range(1, Math.max(2, Floors.length - Start))));
            CollapseBand = {
                Y0: Floors[Start].Y0,
                Y1: Floors[Math.min(Floors.length - 1, Start + Span - 1)].Y1,
                Start,
                Span,
                Side: Rng.Pick(['front', 'left', 'right', 'back']),
                DepthInto: Rng.Range(0.3, 0.72),
                Attack: Rng.Range(0.22, 0.52)          // fraction of the elevation length that fell
            };
        }
        // Leaning / sagging volumes (blast-induced instability, tilt recorded for the fracture stage)
        const Leans = Massing.volumes.map((V, I) => (I > 0 && Rng.Chance(DamageProfile * 0.5))
            ? { Rot: Rng.Range(-0.03, 0.03), Dir: Rng.Range(0, Math.PI * 2), Shear: Rng.Range(-0.012, 0.012) }
            : null);

        for (const B of Blasts) HoleMap.set(B.VolumeId, [...(HoleMap.get(B.VolumeId) || []), B]);
        return { Blasts, HoleMap, RoofCraters, CollapseBand, Leans };
    }

    /*--------------------------------------------------------------------------------------------------
                                              ONE MASSING VOLUME
    --------------------------------------------------------------------------------------------------*/

    BuildVolume(Shell, Interior, Roof, Vol, Spec, Rng, DamageMap, DamageProfile, VolumeId)
    {
        const Poly = Vol.Poly;
        const BaseY = Vol.BaseY;
        const TopY = Vol.TopY;
        const H = TopY - BaseY;
        const VolumeWindows = [];
        const Faces = [];
        const Holes = (DamageMap.HoleMap.get(VolumeId) || []).map(H => ({
            U: H.U, V: H.V - BaseY, Rx: H.Rx, Ry: H.Ry, Face: H.Face,
            N1: H.N1, N2: H.N2, P1: H.P1, P2: H.P2
        }));

        // --- wall shell (solid, with thickness) for this volume
        // Outer skin
        EmitFootprintShell(Shell, Poly, BaseY, TopY, Spec.wallPart, { Offset: 0, UvScale: 0.42 });
        // Inner skin (interior face of the wall) — gives real thickness to fractured panels
        EmitFootprintShellInward(Interior, Poly, BaseY, TopY, Part.Concrete, { Inset: 0.34 });
        // Wall top / bottom closures are RINGS (outer skin -> inner skin), never full slabs:
        // a full cap would turn every storey into a solid plate and ruin the fracture chunks.
        EmitFootprintRing(Shell, Poly, 0.34, TopY, Part.Concrete, true);
        EmitFootprintRing(Shell, Poly, 0.34, BaseY, Part.Concrete, false);

        // --- floors, slabs, core, stairs, columns
        this.BuildInterior(Interior, Roof, Poly, BaseY, TopY, Spec, Rng, DamageMap, DamageProfile, VolumeId);

        // --- one facade page per footprint edge
        const N = Poly.length;
        const UvScale = 0.5;
        for (let I = 0; I < N; ++I)
        {
            const A = Poly[I], B = Poly[(I + 1) % N];
            const Ex = B[0] - A[0], Ez = B[1] - A[1];
            const Len = Math.hypot(Ex, Ez);
            if (Len < 0.6) continue;
            const Normal = [Ez / Len, 0, -Ex / Len];
            const FaceName = this.NameFace(Normal, N);
            // `FacadePage` builds an orthonormal basis with Right = Up x Normal. For a CCW
            // footprint that Right is the *negated* edge direction, so the page origin has to be
            // the far end of the edge (B) for u to run across the face instead of off it.
            const Page = new FacadePage(Shell, {
                Origin: [B[0], BaseY, B[1]],
                Normal,
                Up: [0, 1, 0],
                Width: Len,
                Height: H,
                UvScale,
                VolumeId,
                FaceId: I,
                FaceName
            });
            const LocalHoles = Holes.filter(H => H.Face === FaceName);
            // ground-floor / storey table is authored in page space; rebase to this volume
            const Floors = this.SliceFloors(Spec.Floors, BaseY, TopY);
            const VolumeSpec = {
                ...Spec,
                Floors,
                FloorYs: Floors.map(F => F.Y0),
                Height: H,
                plinth: BaseY < 0.5 ? Spec.plinth : 0,
                cornice: this.SliceCornice(Spec.cornice, TopY),
                parapet: (TopY >= Spec.BodyHeight - 0.02 || Vol.Role === 'crown') ? Spec.parapet : null,
                quoins: BaseY < 0.5 ? Spec.quoins : null,
                pilasterEvery: Spec.pilasterEvery,
                fireEscape: Spec.fireEscape * (BaseY < 0.5 ? 1 : 0)
            };
            const Result = BuildFacade(Page, VolumeSpec, Rng, {
                DamageHoles: LocalHoles,
                DamageProfile,
                FireEscape: BaseY < 0.5 && VolumeSpec.fireEscape > 0.4 && H > 12,
                BuildingId: VolumeId
            });
            for (const W of Result.WindowList) VolumeWindows.push({ ...W, FaceName, VolumeId, BaseY });
            Faces.push({ FaceName, Normal, Length: Len, Origin: A, Holes: LocalHoles.length });
        }

        // --- roof deck, copings, rooftop machinery
        if (Vol.Role !== 'tower' || true) this.BuildRoofDeck(Roof, Poly, TopY, Spec, Rng, DamageMap, DamageProfile, Vol);

        return { Id: VolumeId, Name: Vol.Name, Role: Vol.Role, Poly, BaseY, TopY, Faces, Windows: VolumeWindows, Holes };
    }

    NameFace(Normal, Count)
    {
        if (Count > 4)
        {
            const Ang = Math.atan2(Normal[2], Normal[0]);
            return `chamfer ${(Ang * 180 / Math.PI).toFixed(0)}`;
        }
        if (Normal[2] > 0.7) return 'front';
        if (Normal[0] > 0.7) return 'right';
        if (Normal[2] < -0.7) return 'back';
        return 'left';
    }

    SliceFloors(Floors, BaseY, TopY)
    {
        const Out = [];
        for (const F of Floors)
        {
            const A = Math.max(F.Y0, BaseY), B = Math.min(F.Y1, TopY);
            if (B - A < 0.35) continue;
            Out.push({ Y0: A - BaseY, Y1: B - BaseY, Kind: F.Kind });
        }
        if (Out.length === 0) Out.push({ Y0: 0, Y1: Math.min(3.4, TopY - BaseY), Kind: 'floor' });
        return Out;
    }

    SliceCornice(Cornice, TopY)
    {
        return Cornice;
    }

    /*--------------------------------------------------------------------------------------------------
                                                INTERIOR BUILD-OUT
    --------------------------------------------------------------------------------------------------*/
    BuildInterior(Interior, Roof, Poly, BaseY, TopY, Spec, Rng, DamageMap, DamageProfile, VolumeId)
    {
        const Bounds = PolyBounds(Poly);
        const W = Bounds.MaxX - Bounds.MinX;
        const D = Bounds.MaxZ - Bounds.MinZ;
        const Cx = (Bounds.MinX + Bounds.MaxX) / 2;
        const Cz = (Bounds.MinZ + Bounds.MaxZ) / 2;
        const Collapse = DamageMap.CollapseBand;

        // --- core shaft: lift + stair + services riser
        const CoreW = Clamp(W * Rng.Range(0.2, 0.3), 2.6, 6.5);
        const CoreD = Clamp(D * Rng.Range(0.22, 0.34), 2.6, 6.0);
        const CoreCx = Cx + Rng.Jitter(W * 0.12);
        const CoreCz = Cz + Rng.Jitter(D * 0.12);

        for (const F of Spec.Floors)
        {
            const FY = F.Y0;
            if (FY < BaseY - 0.1 || FY > TopY - 0.2) continue;
            const Collapsed = Collapse && FY >= Collapse.Y0 - 0.1 && FY <= Collapse.Y1 + 0.1;
            if (Collapsed) continue;                     // pancaked floors are emitted as debris instead

            // Floor plate (top surface at storey base + 0.22 slab thickness)
            const PlateTop = FY + 0.24;
            EmitFootprintCap(Interior, Poly, PlateTop, Part.Concrete, true, { Inset: 0.34 });
            EmitFootprintCap(Interior, Poly, PlateTop - 0.24, Part.Concrete, false, { Inset: 0.34 });
            // Slab edge exposed in blown-out zones (bright concrete band)
            EmitFootprintShell(Interior, Poly, PlateTop - 0.24, PlateTop, Part.Concrete, { Offset: 0, UvScale: 1.0 });

            // Core walls per floor
            const CorePoly = RectangleFootprint(CoreW, CoreD, CoreCz, CoreCx);
            EmitCoreWalls(Interior, CorePoly, PlateTop, Math.min(TopY, FY + (Spec.Floors.find(G => G.Y0 > FY)?.Y0 ?? TopY) - FY), Part.Concrete);

            // Stair run inside the core (switchback)
            const StairY1 = Math.min(TopY, (Spec.Floors.find(G => G.Y0 > FY)?.Y0 ?? FY + 3.6));
            const Rise = StairY1 - PlateTop;
            if (Rise > 1.4)
            {
                const Steps = Math.max(6, Math.round(Rise / 0.185));
                const Run = Math.min(CoreD * 0.85, 3.4);
                for (let S = 0; S < Steps; ++S)
                {
                    const T0 = S / Steps, T1 = (S + 1) / Steps;
                    const Sy0 = PlateTop + Rise * T0, Sy1 = PlateTop + Rise * T1;
                    const Z0 = CoreCz - CoreD / 2 + 0.25 + Run * T0;
                    const Z1 = CoreCz - CoreD / 2 + 0.25 + Run * T1;
                    Interior.AddBox([CoreCx + CoreW * 0.22, (Sy0 + Sy1) / 2, (Z0 + Z1) / 2],
                        [CoreW * 0.42, 0.03, Math.max(0.05, Z1 - Z0)], Part.Concrete, { UvScale: 1.0 });
                }
                // landing
                Interior.AddBox([CoreCx + CoreW * 0.22, StairY1 - 0.06, CoreCz + CoreD * 0.3], [CoreW * 0.42, 0.06, 0.9], Part.Concrete);
            }

            // Structural columns on a bay grid
            const ColsX = Math.max(1, Math.round((W - 1.2) / Spec.BayWidth));
            const ColsZ = Math.max(1, Math.round((D - 1.2) / Spec.BayWidth));
            const NextY = (Spec.Floors.find(G => G.Y0 > FY)?.Y0 ?? FY + 3.6);
            for (let Ix = 0; Ix <= ColsX; ++Ix)
            {
                for (let Iz = 0; Iz <= ColsZ; ++ Iz)
                {
                    const X = Bounds.MinX + 0.55 + (W - 1.1) * (Ix / ColsX);
                    const Z = Bounds.MinZ + 0.55 + (D - 1.1) * (Iz / ColsZ);
                    if (Math.abs(X - CoreCx) < CoreW / 2 + 0.3 && Math.abs(Z - CoreCz) < CoreD / 2 + 0.3) continue;
                    if (Rng.Chance(0.12)) continue;
                    const ColH = Math.max(0.2, NextY - PlateTop);
                    // some columns are severed by blast (emitted shorter)
                    const Sever = DamageProfile > 0.3 && Rng.Chance(DamageProfile * 0.12);
                    Interior.AddBox([X, PlateTop + ColH * (Sever ? 0.3 : 0.5), Z],
                        [0.42, Sever ? ColH * 0.6 : ColH, 0.42], Part.Concrete, { UvScale: 1.0 });
                    if (Sever)
                        Interior.AddBox([X, PlateTop + ColH * 0.62, Z], [0.46, 0.10, 0.46], Part.Metal);
                }
            }
        }

        // Roof-level interior ceiling
        EmitFootprintCap(Interior, Poly, TopY - 0.26, Part.Concrete, false, { Inset: 0.34 });
    }

    /*--------------------------------------------------------------------------------------------------
                                                   ROOF BUILD-OUT
    --------------------------------------------------------------------------------------------------*/
    BuildRoofDeck(Roof, Poly, TopY, Spec, Rng, DamageMap, DamageProfile, Vol)
    {
        const Bounds = PolyBounds(Poly);
        const W = Bounds.MaxX - Bounds.MinX;
        const D = Bounds.MaxZ - Bounds.MinZ;
        const Cx = (Bounds.MinX + Bounds.MaxX) / 2;
        const Cz = (Bounds.MinZ + Bounds.MaxZ) / 2;

        // Membrane / gravel deck with a raised edge
        EmitFootprintCap(Roof, Poly, TopY - 0.02, Spec.roof === 'gravel' ? Part.Roof : Part.Roof, true, { Inset: 0.05 });
        EmitFootprintShell(Roof, Poly, TopY - 0.42, TopY - 0.02, Part.Roof, { Offset: -0.03, UvScale: 0.6 });

        // Roof craters: punched skylights & broken deck
        for (const C of DamageMap.RoofCraters || [])
        {
            if (Math.abs(C.X) > W / 2 || Math.abs(C.Z) > D / 2) continue;
            const Cxp = Cx + C.X, Czp = Cz + C.Z;
            // ring of broken deck around the hole
            const Segs = 14;
            for (let I = 0; I < Segs; ++I)
            {
                const A0 = (I / Segs) * Math.PI * 2, A1 = ((I + 1) / Segs) * Math.PI * 2;
                const R0 = 1.0, R1 = 1.0 + Rng.Range(0.4, 1.1);
                const P0 = [Cxp + Math.cos(A0) * C.Rx * R0, TopY - 0.02 + Rng.Range(-0.06, 0.02), Czp + Math.sin(A0) * C.Rz * R0];
                const P1 = [Cxp + Math.cos(A1) * C.Rx * R0, TopY - 0.02 + Rng.Range(-0.06, 0.02), Czp + Math.sin(A1) * C.Rz * R0];
                const P2 = [Cxp + Math.cos(A1) * C.Rx * R1, TopY - 0.30, Czp + Math.sin(A1) * C.Rz * R1];
                const P3 = [Cxp + Math.cos(A0) * C.Rx * R1, TopY - 0.30, Czp + Math.sin(A0) * C.Rz * R1];
                Roof.AddQuad(P0, P3, P2, P1, [0, 0], [1, 0], [1, 1], [0, 1], Part.Roof);
            }
        }

        // Plant: AC condensers, ducts, lift overrun, water tank, stair bulkhead
        const Mech = Spec.mech ?? 0.8;
        if (Mech > 0.15)
        {
            const Units = Math.round(Mech * Rng.Range(4, 10));
            for (let I = 0; I < Units; ++I)
            {
                const X = Cx + Rng.Jitter(W * 0.38);
                const Z = Cz + Rng.Jitter(D * 0.38);
                const Uw = Rng.Range(0.9, 2.4), Ud = Rng.Range(0.9, 2.0), Uh = Rng.Range(0.7, 1.5);
                if (Rng.Chance(0.55))
                {
                    // condenser with fan grille
                    Roof.AddBox([X, TopY + Uh / 2, Z], [Uw, Uh, Ud], Part.Metal);
                    Roof.AddCylinder([X, TopY + Uh + 0.02, Z], Math.min(Uw, Ud) * 0.36, 0.06, 12, Part.Metal);
                    Roof.AddBox([X, TopY + 0.08, Z], [Uw * 1.04, 0.16, Ud * 1.04], Part.Metal);
                }
                else
                {
                    // duct run with flanges
                    const Run = Rng.Range(2.5, 6.5);
                    const Dir = Rng.Chance(0.5) ? [1, 0, 0] : [0, 0, 1];
                    Roof.AddBox([X + Dir[0] * Run / 2, TopY + 0.55, Z + Dir[2] * Run / 2],
                        [Dir[0] ? Run : 0.75, 0.66, Dir[2] ? Run : 0.75], Part.Metal);
                    for (let F = 0; F < 4; ++F)
                    {
                        const T = (F + 0.5) / 4;
                        Roof.AddBox([X + Dir[0] * Run * T, TopY + 0.55, Z + Dir[2] * Run * T],
                            [Dir[0] ? 0.06 : 0.84, 0.72, Dir[2] ? 0.06 : 0.84], Part.Metal);
                    }
                    // support legs
                    for (const S of [0.15, 0.85])
                        Roof.AddBox([X + Dir[0] * Run * S, TopY + 0.22, Z + Dir[2] * Run * S], [0.12, 0.44, 0.12], Part.Metal);
                }
            }
            // stair bulkhead + lift overrun
            const Bw = Rng.Range(2.6, 4.2), Bd = Rng.Range(2.2, 3.4), Bh = Rng.Range(2.6, 3.4);
            const Bx = Cx + Rng.Jitter(W * 0.2), Bz = Cz + Rng.Jitter(D * 0.2);
            Roof.AddBox([Bx, TopY + Bh / 2, Bz], [Bw, Bh, Bd], Part.Wall);
            Roof.AddBox([Bx, TopY + Bh + 0.09, Bz], [Bw + 0.24, 0.18, Bd + 0.24], Part.Roof);
            Roof.AddBox([Bx, TopY + 0.9, Bz + Bd / 2 + 0.02], [0.95, 2.05, 0.07], Part.Metal);
            // water tank on legs
            if (Rng.Chance(0.35))
            {
                const Tx = Cx - W * 0.28 + Rng.Jitter(1.2), Tz = Cz + D * 0.22;
                Roof.AddCylinder([Tx, TopY + 1.5, Tz], 1.5, 2.4, 16, Part.Metal);
                for (const Sx of [-1, 1]) for (const Sz of [-1, 1])
                    Roof.AddBox([Tx + Sx * 1.05, TopY + 0.55, Tz + Sz * 1.05], [0.16, 1.1, 0.16], Part.Metal);
            }
            // lightning mast / antenna
            if (Rng.Chance(0.4))
            {
                const Mx = Cx + Rng.Jitter(W * 0.3), Mz = Cz + Rng.Jitter(D * 0.3);
                Roof.AddBeam([Mx, TopY, Mz], [Mx, TopY + Rng.Range(4, 11), Mz], 0.09, 0.09, Part.Metal);
                Roof.AddBeam([Mx - 0.8, TopY + 2.5, Mz], [Mx, TopY + 3.3, Mz], 0.05, 0.05, Part.Metal);
                Roof.AddBeam([Mx, TopY + 3.3, Mz], [Mx + 0.9, TopY + 2.6, Mz], 0.05, 0.05, Part.Metal);
            }
        }
    }

    /*--------------------------------------------------------------------------------------------------
                                          BATCH GENERATION (the deliverable)
    --------------------------------------------------------------------------------------------------*/

    /**
     * Generate a batch of distinct buildings.
     * Returns { Buildings, Summary } — the studio then shows them one per card & fractures them.
     */
    GenerateBatch(Config = {})
    {
        const Rng = this.Rng(`batch::${Config.Seed ?? 0}`);
        const Count = Config.Count ?? 8;
        const Styles = Config.Styles && Config.Styles.length ? Config.Styles : FacadeStyleIds;
        const Damage = Config.DamageProfile ?? 0.55;
        const Buildings = [];
        const Used = new Set();
        // One of every requested style first (shuffled), then repeats only if we need more.
        const StyleQueue = [...Styles];
        for (let I = StyleQueue.length - 1; I > 0; --I)
        {
            const J = Math.floor(Rng.Next() * (I + 1));
            [StyleQueue[I], StyleQueue[J]] = [StyleQueue[J], StyleQueue[I]];
        }
        const StoreyRanges =
        {
            prewarMasonry: [4, 9], midcenturyCurtain: [5, 13], brutalistConcrete: [3, 8],
            sashVictorian: [2, 4], modernTower: [7, 16], decoSetback: [6, 14],
            warehouse: [2, 5], cornerShops: [3, 6]
        };
        for (let I = 0; I < Count; ++I)
        {
            let Attempts = 0;
            let B = null;
            while (Attempts++ < 24)
            {
                const StyleId = I < StyleQueue.length && Attempts === 1
                    ? StyleQueue[I]
                    : Rng.Pick(Styles);
                const SR = StoreyRanges[StyleId] || [3, 8];
                const Floors = Config.MinFloors
                    ? Rng.Int(Config.MinFloors, Math.max(Config.MinFloors + 1, Config.MaxFloors ?? 10))
                    : Rng.Int(SR[0], SR[1]);
                const W = Rng.Range(Config.MinWidth ?? 10, Config.MaxWidth ?? 26);
                const D = Rng.Range(Config.MinDepth ?? 9, Config.MaxDepth ?? 22);
                const Candidate = this.Generate({
                    Seed: `${this.Seed}::batch::${I}::${Attempts}`,
                    StyleId,
                    FootprintWidth: W,
                    FootprintDepth: D,
                    Floors,
                    DamageProfile: Clamp(Damage + Rng.Bell(0.18), 0, 1),
                    AllowStyles: Styles
                });
                const Key = `${Candidate.StyleId}|${Candidate.Archetype}|${Candidate.Storeys}|${Math.round(W)}x${Math.round(D)}`;
                if (Used.has(Key)) continue;
                Used.add(Key);
                B = Candidate;
                break;
            }
            if (B) Buildings.push(B);
        }
        const Summary = {
            Count: Buildings.length,
            Styles: [...new Set(Buildings.map(B => B.StyleId))],
            TotalTriangles: Buildings.reduce((S, B) => S + B.Stats.Triangles, 0),
            TotalWindows: Buildings.reduce((S, B) => S + B.Stats.Windows, 0),
            HeightRange: [Math.min(...Buildings.map(B => B.Height)), Math.max(...Buildings.map(B => B.Height))]
        };
        return { Buildings, Summary };
    }
}

/*==========================================================================================================================
                                                        HELPERS
==========================================================================================================================*/

function PolyBounds(Poly)
{
    let MinX = Infinity, MinZ = Infinity, MaxX = -Infinity, MaxZ = -Infinity;
    for (const P of Poly)
    {
        if (P[0] < MinX) MinX = P[0];
        if (P[0] > MaxX) MaxX = P[0];
        if (P[1] < MinZ) MinZ = P[1];
        if (P[1] > MaxZ) MaxZ = P[1];
    }
    return { MinX, MinZ, MaxX, MaxZ };
}

/** Horizontal cap over a footprint (roof deck, floor plate). `Up` flips the winding. */
function EmitFootprintCap(B, Poly, Y, PartId, Up = true, Options = {})
{
    const Inset = Options.Inset ?? 0;
    const UvScale = Options.UvScale ?? 0.4;
    let Poly2 = Poly;
    if (Inset > 0) Poly2 = InsetPolygon(Poly, Inset);
    // triangulate in 2D and lift
    const Tris = TriangulatePoly2(Poly2);
    for (const [Ia, Ib, Ic] of Tris)
    {
        const A = Poly2[Ia], Bp = Poly2[Ib], C = Poly2[Ic];
        const P0 = [A[0], Y, A[1]], P1 = [Bp[0], Y, Bp[1]], P2 = [C[0], Y, C[1]];
        const U0 = [A[0] * UvScale, A[1] * UvScale];
        const U1 = [Bp[0] * UvScale, Bp[1] * UvScale];
        const U2 = [C[0] * UvScale, C[1] * UvScale];
        if (Up) B.AddTriangle(P0, P2, P1, U0, U2, U1, PartId);
        else B.AddTriangle(P0, P1, P2, U0, U1, U2, PartId);
    }
}

/** Horizontal ring closure between the outer footprint and its inset (wall top / course bottom). */
function EmitFootprintRing(B, Poly, Inset, Y, PartId, Up = true)
{
    const Inner = InsetPolygon(Poly, Inset);
    const N = Poly.length;
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[I], Bp = Poly[(I + 1) % N];
        const Ai = Inner[I], Bi = Inner[(I + 1) % N];
        const P0 = [A[0], Y, A[1]], P1 = [Bp[0], Y, Bp[1]];
        const P2 = [Bi[0], Y, Bi[1]], P3 = [Ai[0], Y, Ai[1]];
        const Uv = (P) => [P[0] * 0.4, P[1] * 0.4];
        if (Up) B.AddQuad(P0, P3, P2, P1, Uv(P0), Uv(P3), Uv(P2), Uv(P1), PartId);
        else B.AddQuad(P0, P1, P2, P3, Uv(P0), Uv(P1), Uv(P2), Uv(P3), PartId);
    }
}

/** Simple convex fan triangulation with a centre point (works for convex + L polygons flattened). */
function TriangulatePoly2(Poly)
{
    const N = Poly.length;
    if (N === 3) return [[0, 1, 2]];
    if (N === 4) return [[0, 2, 1], [0, 3, 2]];
    const Out = [];
    for (let I = 1; I < N - 1; ++I) Out.push([0, I, I + 1]);
    return Out;
}

/** Offset a convex CCW footprint inwards by `D`. */
function InsetPolygon(Poly, D)
{
    const N = Poly.length;
    const Out = [];
    const Centroid = Poly.reduce((A, P) => [A[0] + P[0] / N, A[1] + P[1] / N], [0, 0]);
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[(I + N - 1) % N], Bp = Poly[I], C = Poly[(I + 1) % N];
        const E1 = [Bp[0] - A[0], Bp[1] - A[1]];
        const E2 = [C[0] - Bp[0], C[1] - Bp[1]];
        const L1 = Math.hypot(E1[0], E1[1]) || 1, L2 = Math.hypot(E2[0], E2[1]) || 1;
        const N1 = [E1[1] / L1, -E1[0] / L1];
        const N2 = [E2[1] / L2, -E2[0] / L2];
        const M = [(N1[0] + N2[0]), (N1[1] + N2[1])];
        const ML = Math.hypot(M[0], M[1]) || 1;
        // project along the miter direction until it lies `D` from both edges
        const Dot = (M[0] / ML) * N1[0] + (M[1] / ML) * N1[1];
        const Scale = D / Math.max(0.25, Dot);
        let P = [Bp[0] - (M[0] / ML) * Scale, Bp[1] - (M[1] / ML) * Scale];
        const ToC = [Centroid[0] - Bp[0], Centroid[1] - Bp[1]];
        const ToP = [P[0] - Bp[0], P[1] - Bp[1]];
        if (ToC[0] * ToP[0] + ToC[1] * ToP[1] < 0) P = Bp;
        Out.push(P);
    }
    return Out;
}

/** Core walls as a rectangular shaft with a door gap on one side. */
function EmitCoreWalls(B, Poly, Y0, Y1, PartId)
{
    const H = Y1 - Y0;
    if (H <= 0.05) return;
    const N = Poly.length;
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[I], Bp = Poly[(I + 1) % N];
        const Ex = Bp[0] - A[0], Ez = Bp[1] - A[1];
        const Len = Math.hypot(Ex, Ez);
        if (Len < 0.2) continue;
        const Nx = Ez / Len, Nz = -Ex / Len;
        // door gap on the +X face of the core
        if (Math.abs(Nx - 1) < 0.1 && Len > 1.4)
            continue;
        const A0 = [A[0], Y0, A[1]], B0 = [Bp[0], Y0, Bp[1]];
        const A1 = [A[0], Y0 + H, A[1]], B1 = [Bp[0], Y0 + H, Bp[1]];
        B.AddQuad(A0, A1, B1, B0, [0, 0], [0, 1], [1, 1], [1, 0], PartId);
        B.AddQuad(B0, B1, A1, A0, [0, 0], [0, 1], [1, 1], [1, 0], PartId);
    }
}

/** Sidewalk apron + kerb + a couple of parked-car-free parking bays + drains. */
function EmitGroundApron(B, Min, Max, Rng, Spec)
{
    const W = Max[0] - Min[0], D = Max[1] - Min[1];
    const Cx = (Min[0] + Max[0]) / 2, Cz = (Min[1] + Max[1]) / 2;
    const ApronW = 1.6;
    B.AddBox([Cx, -0.06, Cz], [W + ApronW * 2, 0.12, D + ApronW * 2], Part.Stone, { UvScale: 0.4 });
    B.AddBox([Cx, -0.13, Cz], [W + ApronW * 2 + 0.2, 0.16, D + ApronW * 2 + 0.2], Part.Concrete, { UvScale: 0.4 });
    // expansion joints across the pavement
    const Joints = Math.max(2, Math.round((W + ApronW * 2) / 1.4));
    for (let I = 0; I <= Joints; ++I)
    {
        const X = Min[0] - ApronW + (W + ApronW * 2) * (I / Joints);
        B.AddBox([X, -0.005, Cz], [0.05, 0.012, D + ApronW * 2], Part.Asphalt);
    }
    // kerb + gutter on the street side
    B.AddBox([Cx, 0.03, Max[1] + ApronW + 0.12], [W + ApronW * 2, 0.18, 0.24], Part.Stone);
    if (Rng.Chance(0.5))
        B.AddBox([Min[0] - ApronW - 0.12, 0.03, Cz], [0.24, 0.18, D + ApronW * 2], Part.Stone);
    // storm drain
    B.AddBox([Cx + Rng.Jitter(W * 0.3), 0.005, Max[1] + ApronW + 0.12], [0.45, 0.03, 0.20], Part.Metal);
}
