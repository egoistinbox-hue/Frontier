/*==========================================================================================================================================
                                             CANYONPATHTUNNEL.JS — ROCK STUDIO 3.0 CANYON WORLD CORE
==========================================================================================================================================*/
// Pure-logic core for the Rock Studio 3.0 workspace (3D Landscape + Rock Studio 3.0):
//   1. `buildCanyonLayerSpecs()` — a realistic Grand-Canyon composition authored with the existing
//      TerrainLandformPrimitives archetypes (`canyons` full-terrain gorge, raised `flat_mesa` tunnel
//      mass, `stepped_butte` temple butte, distant watcher mesa). No new noise: the SDF landform
//      evaluator in TerrainLayerStack owns every metre of relief.
//   2. `buildCanyonPathNetwork(heightAt)` — drivable route network (north rim shelf road, west/east
//      switchbacks, sinuous canyon-floor road traced from the actual channel minimum, mesa-top
//      animal trail) whose control-point heights are *sampled from the evaluated terrain* and then
//      smoothed + grade-clamped, so every path stands on real ground by construction.
//   3. The Tunnel Mesa bore: portals are detected by scanning the tunnel route samples against the
//      mesa mass, the interior is flattened to one engineered floor grade, and the multi-surface
//      sampler (`surfaceAt`) lets a vehicle/animal drive *under* the mesa on the tunnel floor while
//      another agent crosses *over* the same XZ point on the mesa-top trail.
//   4. `stepVehicle()` + `PathFollower` — shared ground-agent physics used identically by the
//      player vehicle and the animal herds (and by the headless validation suite).

const Clamp = (V, Lo, Hi) => (V < Lo ? Lo : V > Hi ? Hi : V);
const Lerp = (A, B, T) => A + (B - A) * T;
const Sstep = (T) => { T = Clamp(T, 0, 1); return T * T * (3 - 2 * T); };
const Median = (Arr) => { const S = [...Arr].sort((a, b) => a - b); return S.length ? S[Math.floor(S.length / 2)] : 0; };

/*==========================================================================================================================================
                                    CANYON WORLD COMPOSITION (EXISTING LANDFORM TOOLS ONLY)
==========================================================================================================================================*/

/** World-space bounds of the Rock Studio 3.0 canyon scene (mirrors the landform proof framing). */
export const CANYON_WORLD_BOUNDS = { x: -650, z: -650, width: 1300, depth: 1300 };

/** Seedable canyon variants. The seed only re-rolls landform noise seeds — layout is fixed by design. */
export const CANYON_SEED_PRESETS = [
    { id: 'grand-canyon', name: 'Grand Canyon · Tunnel Mesa', seed: 8191, mesaSeed: 3301, butteSeed: 4402, watcherSeed: 5503 },
    { id: 'redwall-meander', name: 'Redwall Meander · High Mesa', seed: 1237, mesaSeed: 7331, butteSeed: 8111, watcherSeed: 6222 },
    { id: 'supai-gorge', name: 'Supai Gorge · Low Mesa', seed: 4093, mesaSeed: 9021, butteSeed: 3313, watcherSeed: 7411 }
];

export function GetCanyonSeedPreset(PresetId = 'grand-canyon')
{
    return CANYON_SEED_PRESETS.find(P => P.id === PresetId) || CANYON_SEED_PRESETS[0];
}

/**
 * Landform layer specs for the canyon scene (plain objects for `CreateTerrainLayer('landform_primitive', …)`):
 *  - Layer 01 `canyons` (full-terrain, replace): 185 m plateau with sinuous entrenched gorge + 6-tier strata.
 *  - Layer 02 `flat_mesa` "Tunnel Mesa" at (-120, 430), r=180, top ≈ +244 m: a raised caprock mass sitting
 *    on the south rim plateau (~190 m). The tunnel route bores east–west through it at plateau grade.
 *  - Layer 03 `stepped_butte` temple butte at (-360, -300) rising from the north gorge wall.
 *  - Layer 04 `flat_mesa` "The Watcher" distant NE skyline mesa (scenic depth, no roads).
 */
export function buildCanyonLayerSpecs(SeedPresetId = 'grand-canyon')
{
    const P = GetCanyonSeedPreset(SeedPresetId);
    return [
        {
            name: 'Grand Canyon Strata Gorge', archetype: 'canyons',
            coverageMode: 'full_terrain', combine: 'replace',
            heightM: 185, scaleFreq: 1.35, flatFloor: 0.26, meanderAmp: 0.44,
            strataSteps: 6, fluteDepth: 0.76, asymmetry: 0.58, wallOverhang: 0.42,
            azimuthDeg: 0, detailRoughness: 0.40, seed: P.seed,
            falloff: { mode: 'none', distance: 80, edgeFloor: 1.0 }
        },
        {
            name: 'Tunnel Mesa (Raised Caprock)', archetype: 'flat_mesa',
            combine: 'smin', centerX: -120, centerZ: 430,
            radiusM: 180, heightM: 238, footprintPower: 3.6, cliffSteepness: 0.88,
            talusApron: 0.48, strataSteps: 5, detailRoughness: 0.22, blendK: 20,
            azimuthDeg: 10, seed: P.mesaSeed,
            falloff: { mode: 'none', distance: 100, edgeFloor: 1.0 }
        },
        {
            name: 'Temple Butte (Stepped)', archetype: 'stepped_butte',
            combine: 'smin', centerX: -360, centerZ: -300,
            radiusM: 155, heightM: 262, footprintPower: 2.6, cliffSteepness: 0.86,
            talusApron: 0.60, strataSteps: 6, detailRoughness: 0.22, blendK: 18,
            azimuthDeg: 40, seed: P.butteSeed,
            falloff: { mode: 'none', distance: 100, edgeFloor: 1.0 }
        },
        {
            name: 'The Watcher (Distant Mesa)', archetype: 'flat_mesa',
            combine: 'smin', centerX: 450, centerZ: -440,
            radiusM: 150, heightM: 232, footprintPower: 3.4, cliffSteepness: 0.88,
            talusApron: 0.52, strataSteps: 5, detailRoughness: 0.22, blendK: 20,
            azimuthDeg: -18, seed: P.watcherSeed,
            falloff: { mode: 'none', distance: 100, edgeFloor: 1.0 }
        }
    ];
}

/** Centre of the Tunnel Mesa mass — the tunnel bores through this point at z = 430. */
export const TUNNEL_MESA = { x: -120, z: 430, radiusM: 180, topApproxM: 244 };

/*==========================================================================================================================================
                                    HEIGHT SAMPLER OVER AN EVALUATED REGION RUNTIME GRID
==========================================================================================================================================*/

/**
 * Bilinear sampler over a `TerrainLayerStack` runtime grid (`{nx, nz, stepX, stepZ, heights}` in
 * world bounds `{x, z}`). Returns the thin-slab floor outside the grid.
 */
export function makeRuntimeHeightSampler(Runtime, Bounds)
{
    const Nx = Runtime.nx, Nz = Runtime.nz, H = Runtime.heights;
    const Floor = Runtime.slabBottom ?? -6;
    return (Wx, Wz) => {
        const Fx = (Wx - Bounds.x) / Runtime.stepX;
        const Fz = (Wz - Bounds.z) / Runtime.stepZ;
        if (Fx < 0 || Fz < 0 || Fx > Nx - 1 || Fz > Nz - 1) return Floor;
        const X0 = Math.floor(Fx), Z0 = Math.floor(Fz);
        const X1 = Math.min(Nx - 1, X0 + 1), Z1 = Math.min(Nz - 1, Z0 + 1);
        const Tx = Fx - X0, Tz = Fz - Z0;
        const H00 = H[Z0 * Nx + X0], H10 = H[Z0 * Nx + X1], H01 = H[Z1 * Nx + X0], H11 = H[Z1 * Nx + X1];
        return Lerp(Lerp(H00, H10, Tx), Lerp(H01, H11, Tx), Tz);
    };
}

/*==========================================================================================================================================
                                        ROUTE GRADING HELPERS (SMOOTH + MAX-GRADE CLAMP)
==========================================================================================================================================*/

function SmoothSeries(Values, Passes = 2)
{
    let V = [...Values];
    for (let P = 0; P < Passes; P++)
    {
        const N = [...V];
        for (let I = 1; I < V.length - 1; I++) N[I] = (V[I - 1] + V[I] * 2 + V[I + 1]) * 0.25;
        V = N;
    }
    return V;
}

/** Forward/backward grade clamp: no leg may exceed `MaxGrade` (rise/run), pinned points never move. */
function GradeClamp(Points, MaxGrade, Pinned = new Set())
{
    const Dist2D = (A, B) => Math.max(1, Math.hypot(B[0] - A[0], B[1] - A[1]));
    for (let Iter = 0; Iter < 4; Iter++)
    {
        for (let I = 1; I < Points.length; I++)
        {
            if (Pinned.has(I)) continue;
            const MaxDy = MaxGrade * Dist2D(Points[I - 1], Points[I]);
            if (Points[I][2] - Points[I - 1][2] > MaxDy) Points[I][2] = Points[I - 1][2] + MaxDy;
            else if (Points[I - 1][2] - Points[I][2] > MaxDy) Points[I][2] = Points[I - 1][2] - MaxDy;
        }
        for (let I = Points.length - 2; I >= 0; I--)
        {
            if (Pinned.has(I)) continue;
            const MaxDy = MaxGrade * Dist2D(Points[I], Points[I + 1]);
            if (Points[I][2] - Points[I + 1][2] > MaxDy) Points[I][2] = Points[I + 1][2] + MaxDy;
            else if (Points[I + 1][2] - Points[I][2] > MaxDy) Points[I][2] = Points[I + 1][2] - MaxDy;
        }
    }
    return Points;
}

/** Sample terrain heights at XZ control points, smooth, grade-clamp — the road-engineering pass. */
function GradeRouteFromTerrain(XZPoints, HeightAt, MaxGrade, SmoothPasses = 2, Pins = {})
{
    const Ys = SmoothSeries(XZPoints.map(([X, Z]) => HeightAt(X, Z)), SmoothPasses);
    const Points = XZPoints.map(([X, Z], I) => [X, Z, Ys[I]]);
    const Pinned = new Set();
    if (Number.isFinite(Pins.PinFirstY)) { Points[0][2] = Pins.PinFirstY; Pinned.add(0); }
    if (Number.isFinite(Pins.PinLastY)) { Points[Points.length - 1][2] = Pins.PinLastY; Pinned.add(Points.length - 1); }
    return GradeClamp(Points, MaxGrade, Pinned);
}

/*==========================================================================================================================================
                                        DENSE ROUTE SAMPLING (CATMULL-ROM / LINEAR)
==========================================================================================================================================*/

function CatmullRomPoint(P0, P1, P2, P3, T)
{
    const T2 = T * T, T3 = T2 * T;
    return [
        0.5 * (2 * P1[0] + (-P0[0] + P2[0]) * T + (2 * P0[0] - 5 * P1[0] + 4 * P2[0] - P3[0]) * T2 + (-P0[0] + 3 * P1[0] - 3 * P2[0] + P3[0]) * T3),
        0.5 * (2 * P1[1] + (-P0[1] + P2[1]) * T + (2 * P0[1] - 5 * P1[1] + 4 * P2[1] - P3[1]) * T2 + (-P0[1] + 3 * P1[1] - 3 * P2[1] + P3[1]) * T3),
        0.5 * (2 * P1[2] + (-P0[2] + P2[2]) * T + (2 * P0[2] - 5 * P1[2] + 4 * P2[2] - P3[2]) * T2 + (-P0[2] + 3 * P1[2] - 3 * P2[2] + P3[2]) * T3)
    ];
}

/** Densify `[x,z,y]` control points into ~`StepM` samples with cumulative arc distance. */
export function DensifyRoute(ControlPoints, { StepM = 6, Smooth = true } = {})
{
    const Pts = ControlPoints.filter(Array.isArray);
    if (Pts.length < 2) return Pts.map(([X, Z, Y]) => ({ x: X, z: Z, y: Y, dist: 0 }));
    const Raw = [];
    for (let I = 0; I < Pts.length - 1; I++)
    {
        const A = Pts[I], B = Pts[I + 1];
        const SegLen = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
        const N = Math.max(1, Math.ceil(SegLen / StepM));
        for (let S = 0; S < N; S++)
        {
            const T = S / N;
            if (Smooth)
            {
                const P0 = Pts[Math.max(0, I - 1)], P1 = A, P2 = B, P3 = Pts[Math.min(Pts.length - 1, I + 2)];
                Raw.push(CatmullRomPoint(P0, P1, P2, P3, T));
            }
            else Raw.push([Lerp(A[0], B[0], T), Lerp(A[1], B[1], T), Lerp(A[2], B[2], T)]);
        }
    }
    Raw.push([...Pts[Pts.length - 1]]);
    const Samples = [];
    let Dist = 0;
    for (let I = 0; I < Raw.length; I++)
    {
        if (I > 0) Dist += Math.hypot(Raw[I][0] - Raw[I - 1][0], Raw[I][1] - Raw[I - 1][1], Raw[I][2] - Raw[I - 1][2]);
        Samples.push({ x: Raw[I][0], z: Raw[I][1], y: Raw[I][2], dist: Dist });
    }
    return Samples;
}

/*==========================================================================================================================================
                                        CANYON PATH NETWORK BUILDER
==========================================================================================================================================*/

/**
 * Builds the full drivable/walkable network against a terrain sampler
 * `heightAt(x, z) -> metres (uncarved)`. Every route elevation is derived from that sampler
 * (channel trace / rim shelf / switchback grading / tunnel portal scan), so the network is
 * always standing on the evaluated landform terrain.
 *
 * Routes:
 *  - `rim-north`      north rim shelf road (vehicle + animal)
 *  - `switch-west`    west zig-zag descent, rim → canyon floor
 *  - `floor`          canyon-floor road following the sinuous channel minimum
 *  - `switch-east`    east zig-zag climb, floor → south rim shelf
 *  - `tunnel`         south rim road boring through Tunnel Mesa (portals scanned from the mass)
 *  - `mesa-trail`     narrow animal trail over the Tunnel Mesa top (grade-separated overpass
 *                     where it crosses the tunnel centreline — tunnel roof passes beneath)
 */
export function buildCanyonPathNetwork(HeightAt)
{
    if (typeof HeightAt !== 'function') throw new TypeError('buildCanyonPathNetwork: heightAt sampler required');

    // ---- Canyon floor: continuity-constrained channel-minimum trace -------------------------------
    const FloorStationsX = [];
    for (let X = -560; X <= 560; X += 70) FloorStationsX.push(X);
    let PrevZ = null;
    const FloorRawZ = FloorStationsX.map(X => {
        let Best = Infinity, BestZ = 0;
        for (let Z = -520; Z <= 520; Z += 7)
        {
            if (PrevZ !== null && Math.abs(Z - PrevZ) > 230) continue;
            const H = HeightAt(X, Z);
            if (H < Best) { Best = H; BestZ = Z; }
        }
        if (!Number.isFinite(Best)) { BestZ = PrevZ ?? 0; }
        PrevZ = BestZ;
        return BestZ;
    });
    const FloorZ = SmoothSeries(FloorRawZ, 2);
    const FloorXZ = FloorStationsX.map((X, I) => [X, FloorZ[I]]);
    const FloorPoints = GradeRouteFromTerrain(FloorXZ, HeightAt, 0.08, 2);
    // Lift the floor road a breath above the thalweg noise so it never dips under water hints.
    for (const P of FloorPoints) P[2] += 1.2;

    const FloorWest = [...FloorPoints[0]];
    const FloorEast = [...FloorPoints[FloorPoints.length - 1]];

    // ---- North rim shelf road ----------------------------------------------------------------------
    const RimPoints = GradeRouteFromTerrain(
        [[-580, -380], [-320, -392], [-60, -376], [200, -390], [580, -380]], HeightAt, 0.12, 2);

    // ---- West switchback: rim west end → floor west end (shared node = FloorWest) ------------------
    const SwitchWestXZ = [
        [-580, -380], [-440, -332], [-548, -262], [-428, -208], [-528, -150],
        [FloorWest[0] + 24, FloorWest[1] + 38], [FloorWest[0], FloorWest[1]]
    ];
    const RimWestY = RimPoints[0][2];
    const SwitchWestPoints = GradeRouteFromTerrain(SwitchWestXZ, HeightAt, 0.30, 1, { PinFirstY: RimWestY, PinLastY: FloorWest[2] });

    // ---- Tunnel route + portal scan ---------------------------------------------------------------
    // Provisional samples let us find where the route enters/exits solid mesa rock.
    const TunnelXZ = [
        [-580, 430], [-400, 430], [-260, 430], [-120, 430], [20, 430],
        [160, 430], [300, 430], [430, 430], [580, 430]
    ];
    const ApproachLevel = Median([
        HeightAt(-580, 430), HeightAt(-400, 430), HeightAt(430, 430), HeightAt(580, 430)
    ]);
    const TunnelFloorY = ApproachLevel - 3.0;
    const Provisional = DensifyRoute(TunnelXZ.map(([X, Z]) => [X, Z, HeightAt(X, Z)]), { StepM: 6, Smooth: false });
    const CentreIdx = Provisional.reduce((Best, S, I) => (Math.hypot(S.x - TUNNEL_MESA.x, S.z - TUNNEL_MESA.z) < Math.hypot(Provisional[Best].x - TUNNEL_MESA.x, Provisional[Best].z - TUNNEL_MESA.z) ? I : Best), 0);
    const RockThreshold = TunnelFloorY + 14;
    let PortalWIdx = CentreIdx;
    while (PortalWIdx > 0 && HeightAt(Provisional[PortalWIdx].x, Provisional[PortalWIdx].z) > RockThreshold) PortalWIdx--;
    let PortalEIdx = CentreIdx;
    while (PortalEIdx < Provisional.length - 1 && HeightAt(Provisional[PortalEIdx].x, Provisional[PortalEIdx].z) > RockThreshold) PortalEIdx++;
    const PortalW = Provisional[PortalWIdx], PortalE = Provisional[PortalEIdx];

    // Pin the floor grade from one control point outside each portal: the bench road cuts
    // through the talus/cliff face at floor level well before the mouth, so approaches
    // never ramp steeply into the bore.
    const TunnelControlYs = TunnelXZ.map(([X]) => {
        if (X >= PortalW.x - 40 && X <= PortalE.x + 40) return TunnelFloorY;
        return HeightAt(X, 430);
    });
    const TunnelPinned = new Set(TunnelXZ.map((_, I) => I).filter(I => TunnelXZ[I][0] >= PortalW.x - 40 && TunnelXZ[I][0] <= PortalE.x + 40));
    const TunnelPoints = GradeClamp(TunnelXZ.map(([X, Z], I) => [X, Z, TunnelControlYs[I]]), 0.12, TunnelPinned);

    // ---- East switchback: floor east end → south rim at the tunnel route's x=430 node --------------
    const TunnelEastNode = TunnelPoints[TunnelXZ.findIndex(([X]) => X === 430)];
    const SwitchEastXZ = [
        [FloorEast[0], FloorEast[1]], [468, 152], [556, 232], [462, 314], [430, 430]
    ];
    const SwitchEastPoints = GradeRouteFromTerrain(SwitchEastXZ, HeightAt, 0.30, 1, { PinFirstY: FloorEast[2], PinLastY: TunnelEastNode[2] });

    // ---- Mesa-top animal trail (over the tunnel, grade-separated) -----------------------------------
    const MesaTrailXZ = [
        [-300, 430], [-212, 452], [-158, 472], [-120, 432], [-62, 398], [28, 412], [128, 430]
    ];
    const MesaTrailPoints = GradeRouteFromTerrain(MesaTrailXZ, HeightAt, 0.28, 1);

    // ---- Assemble routes with dense samples ----------------------------------------------------------
    const RouteDefs = [
        { id: 'rim-north', name: 'North Rim Shelf Road', kind: 'rim', width: 11, points: RimPoints, smooth: true },
        { id: 'switch-west', name: 'West Switchbacks', kind: 'switchback', width: 8, points: SwitchWestPoints, smooth: false },
        { id: 'floor', name: 'Canyon Floor Road', kind: 'floor', width: 10, points: FloorPoints, smooth: true },
        { id: 'switch-east', name: 'East Switchbacks', kind: 'switchback', width: 8, points: SwitchEastPoints, smooth: false },
        { id: 'tunnel', name: 'Tunnel Mesa Road', kind: 'tunnel', width: 11, points: TunnelPoints, smooth: false },
        { id: 'mesa-trail', name: 'Mesa Top Animal Trail', kind: 'animal-trail', width: 4.5, points: MesaTrailPoints, smooth: false }
    ];
    const Routes = RouteDefs.map(Def => {
        const Samples = DensifyRoute(Def.points, { StepM: 6, Smooth: Def.smooth });
        let MaxGrade = 0;
        for (let I = 1; I < Samples.length; I++)
        {
            const Run = Math.hypot(Samples[I].x - Samples[I - 1].x, Samples[I].z - Samples[I - 1].z);
            if (Run > 0.01) MaxGrade = Math.max(MaxGrade, Math.abs(Samples[I].y - Samples[I - 1].y) / Run);
        }
        return {
            ...Def,
            samples: Samples,
            length: Samples.length ? Samples[Samples.length - 1].dist : 0,
            maxGrade: MaxGrade
        };
    });

    // ---- Tunnel record (distances measured on the final dense tunnel samples) ------------------------
    const TunnelRoute = Routes.find(R => R.id === 'tunnel');
    const DistAtX = (TargetX) => {
        let Best = TunnelRoute.samples[0], BestErr = Infinity;
        for (const S of TunnelRoute.samples) { const E = Math.abs(S.x - TargetX); if (E < BestErr) { BestErr = E; Best = S; } }
        return Best;
    };
    const PortalWSample0 = DistAtX(PortalW.x), PortalESample0 = DistAtX(PortalE.x);
    // Flatten the bore to the single engineered floor grade, blending back to the graded
    // approaches over 18 m outside each portal (no step at the portal mouths).
    {
        const From = PortalWSample0.dist, To = PortalESample0.dist, Blend = 18;
        for (const S of TunnelRoute.samples)
        {
            if (S.dist >= From && S.dist <= To) S.y = TunnelFloorY;
            else if (S.dist > To && S.dist < To + Blend) S.y = Lerp(TunnelFloorY, S.y, Sstep((S.dist - To) / Blend));
            else if (S.dist < From && S.dist > From - Blend) S.y = Lerp(S.y, TunnelFloorY, Sstep((S.dist - (From - Blend)) / Blend));
        }
        let MaxGrade = 0;
        for (let I = 1; I < TunnelRoute.samples.length; I++)
        {
            const Run = Math.hypot(TunnelRoute.samples[I].x - TunnelRoute.samples[I - 1].x, TunnelRoute.samples[I].z - TunnelRoute.samples[I - 1].z);
            if (Run > 0.01) MaxGrade = Math.max(MaxGrade, Math.abs(TunnelRoute.samples[I].y - TunnelRoute.samples[I - 1].y) / Run);
        }
        TunnelRoute.maxGrade = MaxGrade;
    }
    const PortalWSample = DistAtX(PortalW.x), PortalESample = DistAtX(PortalE.x);
    const SampleAt = (Route, Dist) => sampleRouteAtDistance(Route, Dist);
    const Tunnel = {
        id: 'tunnel-mesa',
        name: 'Tunnel Mesa Bore',
        routeId: 'tunnel',
        fromDist: PortalWSample.dist,
        toDist: PortalESample.dist,
        floorY: TunnelFloorY,
        width: 10.5,        // clear bore width between rock walls
        wallHeight: 4.2,    // vertical wall below the arch spring line
        crownHeight: 9.0,   // clear height floor → crown
        portalWest: { ...SampleAt(TunnelRoute, PortalWSample.dist) },
        portalEast: { ...SampleAt(TunnelRoute, PortalESample.dist) },
        length: PortalESample.dist - PortalWSample.dist,
        centreTerrainY: HeightAt(TUNNEL_MESA.x, TUNNEL_MESA.z)
    };
    Tunnel.portalWest.heading = Math.atan2(
        SampleAt(TunnelRoute, PortalWSample.dist + 6).x - SampleAt(TunnelRoute, PortalWSample.dist - 6).x,
        SampleAt(TunnelRoute, PortalWSample.dist + 6).z - SampleAt(TunnelRoute, PortalWSample.dist - 6).z);
    Tunnel.portalEast.heading = Tunnel.portalWest.heading;

    // ---- Drivable connections (shared nodes; mesa-trail × tunnel is an overpass, not a junction) -----
    const Connections = [
        { a: 'rim-north', b: 'switch-west', at: 'west-rim', kind: 'junction' },
        { a: 'switch-west', b: 'floor', at: 'west-floor', kind: 'junction' },
        { a: 'floor', b: 'switch-east', at: 'east-floor', kind: 'junction' },
        { a: 'switch-east', b: 'tunnel', at: 'south-rim-east', kind: 'junction' },
        { a: 'mesa-trail', b: 'tunnel', at: 'mesa-overpass', kind: 'overpass' }
    ];

    const Network = {
        routes: Routes,
        tunnels: [Tunnel],
        connections: Connections,
        heightAt: HeightAt,
        routeById: Object.fromEntries(Routes.map(R => [R.id, R]))
    };
    Network.index = BuildPathIndex(Routes);
    return Network;
}

/** Sample a route at arc distance `Dist` (clamped) → `{x, y, z, heading, pitch}`. */
export function sampleRouteAtDistance(Route, Dist)
{
    const S = Route.samples;
    if (!S.length) return { x: 0, y: 0, z: 0, heading: 0, pitch: 0, dist: 0 };
    const D = Clamp(Dist, 0, S[S.length - 1].dist);
    let Lo = 0, Hi = S.length - 1;
    while (Lo < Hi) { const Mid = (Lo + Hi) >> 1; if (S[Mid].dist < D) Lo = Mid + 1; else Hi = Mid; }
    const I = Math.max(1, Lo);
    const A = S[I - 1], B = S[I];
    const Span = Math.max(1e-6, B.dist - A.dist);
    const T = Clamp((D - A.dist) / Span, 0, 1);
    const X = Lerp(A.x, B.x, T), Z = Lerp(A.z, B.z, T), Y = Lerp(A.y, B.y, T);
    const Dx = B.x - A.x, Dz = B.z - A.z, Dy = B.y - A.y;
    return {
        x: X, y: Y, z: Z, dist: D,
        heading: Math.atan2(Dx, Dz),
        pitch: Math.atan2(Dy, Math.hypot(Dx, Dz))
    };
}

/*==========================================================================================================================================
                                        SPATIAL PATH INDEX + CARVE / SURFACE SAMPLERS
==========================================================================================================================================*/

const PATH_CELL = 24;
const PathGridKey = (Gx, Gz) => Gx * 8192 + Gz;

/** Spatial hash over dense route sub-segments (same scheme as the Utah Cliffs road index). */
export function BuildPathIndex(Routes)
{
    const Subs = [];
    const Grid = new Map();
    for (const Route of Routes)
    {
        const S = Route.samples;
        for (let I = 1; I < S.length; I++)
        {
            const Sub = {
                ax: S[I - 1].x, az: S[I - 1].z, bx: S[I].x, bz: S[I].z,
                ha: S[I - 1].y, hb: S[I].y, w: Route.width, routeId: Route.id, kind: Route.kind,
                distA: S[I - 1].dist
            };
            Subs.push(Sub);
            const MinGx = Math.floor((Math.min(Sub.ax, Sub.bx) - 22) / PATH_CELL), MaxGx = Math.floor((Math.max(Sub.ax, Sub.bx) + 22) / PATH_CELL);
            const MinGz = Math.floor((Math.min(Sub.az, Sub.bz) - 22) / PATH_CELL), MaxGz = Math.floor((Math.max(Sub.az, Sub.bz) + 22) / PATH_CELL);
            for (let Gx = MinGx; Gx <= MaxGx; Gx++) for (let Gz = MinGz; Gz <= MaxGz; Gz++)
            {
                const K = PathGridKey(Gx, Gz);
                if (!Grid.has(K)) Grid.set(K, []);
                Grid.get(K).push(Sub);
            }
        }
    }
    return { subs: Subs, grid: Grid };
}

function DistToSub(X, Z, S)
{
    const Dx = S.bx - S.ax, Dz = S.bz - S.az;
    const L2 = Dx * Dx + Dz * Dz;
    const T = L2 ? Clamp(((X - S.ax) * Dx + (Z - S.az) * Dz) / L2, 0, 1) : 0;
    const Px = S.ax + Dx * T, Pz = S.az + Dz * T;
    const LatX = X - Px, LatZ = Z - Pz;
    const Len = Math.sqrt(L2) || 1;
    // Signed lateral offset: positive to the left of travel direction.
    const Lateral = (LatX * -Dz + LatZ * Dx) / Len;
    return {
        d: Math.hypot(LatX, LatZ), lateral: Lateral,
        h: Lerp(S.ha, S.hb, T), w: S.w, routeId: S.routeId, kind: S.kind,
        alongDist: S.distA + T * Len
    };
}

/** Nearest path ribbon at (x,z): `{d, lateral, h, w, routeId, kind, alongDist}` or null. */
export function SamplePathAt(Network, X, Z)
{
    const Bucket = Network.index.grid.get(PathGridKey(Math.floor(X / PATH_CELL), Math.floor(Z / PATH_CELL)));
    if (!Bucket) return null;
    let Best = null;
    for (const S of Bucket)
    {
        const R = DistToSub(X, Z, S);
        if (!Best || R.d < Best.d) Best = R;
    }
    return Best;
}

/** Up to `MaxRoutes` distinct route ribbons near (x,z), sorted by distance (grade-separated crossings). */
export function SamplePathsAt(Network, X, Z, MaxRoutes = 4)
{
    const Bucket = Network.index.grid.get(PathGridKey(Math.floor(X / PATH_CELL), Math.floor(Z / PATH_CELL)));
    if (!Bucket) return [];
    const BestByRoute = new Map();
    for (const S of Bucket)
    {
        const R = DistToSub(X, Z, S);
        const Cur = BestByRoute.get(R.routeId);
        if (!Cur || R.d < Cur.d) BestByRoute.set(R.routeId, R);
    }
    return [...BestByRoute.values()].sort((a, b) => a.d - b.d).slice(0, MaxRoutes);
}

const SkirtFor = (Kind) => (Kind === 'animal-trail' ? 5 : Kind === 'tunnel' ? 7 : 9);

/**
 * Path-carved height: dead flat across the drivable width at the engineered grade, then a
 * shoulder blend back to natural ground. Inside the tunnel bore the mesa mass is cut away to
 * the tunnel floor (the rendered rock roof spans this trench — see the Rock Studio 3.0 viewport).
 */
export function CarvePathHeight(Network, X, Z, GroundY)
{
    const P = SamplePathAt(Network, X, Z);
    if (!P) return GroundY;
    const Half = P.w / 2, Skirt = SkirtFor(P.kind);
    if (P.d <= Half) return P.h;
    if (P.d >= Half + Skirt) return GroundY;
    return Lerp(P.h, GroundY, Sstep((P.d - Half) / Skirt));
}

/** Tunnel record containing (x,z) on its centreline corridor, or null. */
export function TunnelAt(Network, X, Z)
{
    for (const T of Network.tunnels)
    {
        const Route = Network.routeById[T.routeId];
        const P = SamplePathAt(Network, X, Z);
        if (!P || P.routeId !== T.routeId) continue;
        if (P.alongDist >= T.fromDist - 2 && P.alongDist <= T.toDist + 2 && P.d <= T.width / 2 + 3) return T;
    }
    return null;
}

/**
 * THE multi-surface sampler shared by player vehicle and animals. Candidates are the uncarved
 * terrain, every nearby carved path ribbon, and the tunnel floor; the winner is the highest
 * surface at-or-below `RefY + 1.2` — so you can drive the tunnel floor *under* Tunnel Mesa
 * while the mesa-top trail (same XZ, +58 m) remains a separate drivable surface.
 */
export function CanyonSurfaceAt(Network, X, Z, RefY = 0)
{
    // Inside a drivable path corridor the engineered bench surface wins over the natural
    // terrain (a bench cut into a talus face must not be overridden by the uncarved slope).
    // At grade-separated crossings (mesa trail over the tunnel bore) several corridors
    // overlap in XZ: then the corridor whose height is closest to RefY is the surface
    // the agent is actually travelling on.
    const Paths = SamplePathsAt(Network, X, Z);
    const InWidth = Paths.filter(P => P.d <= P.w / 2);
    if (InWidth.length)
    {
        let Chosen = InWidth[0];
        let ChosenErr = Math.abs(InWidth[0].h - RefY);
        for (const P of InWidth)
        {
            const Err = Math.abs(P.h - RefY);
            if (Err < ChosenErr) { Chosen = P; ChosenErr = Err; }
        }
        if (ChosenErr <= 4.0) return Chosen.h;
        return InWidth[0].h; // nearest corridor (sorted by distance) when falling onto it
    }
    // Off-corridor: natural terrain vs path shoulder blend, highest at-or-below RefY.
    const Ground = Network.heightAt(X, Z);
    const Candidates = [Ground, CarvePathHeight(Network, X, Z, Ground)];
    const Tunnel = TunnelAt(Network, X, Z);
    if (Tunnel) Candidates.push(Tunnel.floorY);
    let Best = -Infinity;
    for (const C of Candidates) if (C <= RefY + 1.2 && C > Best) Best = C;
    return Best === -Infinity ? Math.min(...Candidates) : Best;
}

/*==========================================================================================================================================
                                        GROUND AGENTS: PLAYER VEHICLE + ANIMAL PATH FOLLOWERS
==========================================================================================================================================*/

/**
 * Pure arcade ground vehicle (bicycle-lite, adapted from the Utah Cliffs rig but THREE-free so it
 * is unit-testable in Node). Heading convention: forward = {x: sin(h), z: cos(h)}.
 */
export function MakeVehicleState(X, Z, Heading, SurfaceAt, RefY = undefined)
{
    return {
        x: X, z: Z, heading: Heading, vx: 0, vz: 0, speed: 0,
        // RefY selects the intended surface at grade-separated crossings / bench cuts;
        // callers spawning on a path pass that path's elevation.
        y: SurfaceAt(X, Z, RefY ?? 1e9), vy: 0, grounded: true,
        steerVis: 0, wheelSpin: 0, pitch: 0, roll: 0
    };
}

export function StepVehicle(V, Input, Dt, SurfaceAt)
{
    const FwdX = Math.sin(V.heading), FwdZ = Math.cos(V.heading);
    let VF = V.vx * FwdX + V.vz * FwdZ;
    let VLx = V.vx - VF * FwdX, VLz = V.vz - VF * FwdZ;

    const Ahead = SurfaceAt(V.x + FwdX * 2.2, V.z + FwdZ * 2.2, V.y);
    const Behind = SurfaceAt(V.x - FwdX * 2.2, V.z - FwdZ * 2.2, V.y);
    const Slope = (Ahead - Behind) / 4.4;

    const Accel = 13.5 * (V.grounded ? Math.max(0.25, 1 - Math.max(0, Slope) * 1.15) : 0.15);
    if (Input.throttle > 0) VF += Accel * Input.throttle * Dt * (VF < 0 ? 2.2 : 1.0);
    if (Input.brake > 0) VF = VF > 0.4 ? VF - 24 * Input.brake * Dt : Math.max(-9, VF - 7.5 * Input.brake * Dt);
    if (V.grounded) VF -= Slope * 9.5 * Dt;
    VF -= VF * 0.20 * Dt + Math.sign(VF) * 0.35 * Dt;
    if (Math.abs(VF) < 0.12 && !Input.throttle && !Input.brake) VF = 0;
    VF = Clamp(VF, -9, 29);

    const SteerTarget = (Input.steer || 0) * 0.58 / (1 + Math.abs(VF) * 0.045);
    V.steerVis += (SteerTarget - V.steerVis) * Math.min(1, Dt * 9);
    if (Math.abs(VF) > 0.05 && V.grounded)
    {
        const YawRate = (VF / 2.55) * Math.tan(V.steerVis) * (Input.handbrake ? 1.25 : 1.0);
        V.heading -= YawRate * Dt;
    }
    const LatDecay = Math.exp(-(V.grounded ? (Input.handbrake ? 4.2 : 8.5) : 0.4) * Dt);
    VLx *= LatDecay; VLz *= LatDecay;

    const NFx = Math.sin(V.heading), NFz = Math.cos(V.heading);
    V.vx = NFx * VF + VLx; V.vz = NFz * VF + VLz;
    V.x += V.vx * Dt; V.z += V.vz * Dt;
    V.speed = VF;

    const Ground = SurfaceAt(V.x, V.z, V.y);
    if (V.y <= Ground + 0.03 && V.vy <= 0.1) { V.y = Ground; V.vy = 0; V.grounded = true; }
    else
    {
        V.grounded = false;
        V.vy -= 24 * Dt; V.y += V.vy * Dt;
        if (V.y <= Ground) { V.y = Ground; V.vy = 0; V.grounded = true; }
    }

    const Rx = -NFz, Rz = NFx;
    const HF = SurfaceAt(V.x + NFx * 1.4, V.z + NFz * 1.4, V.y);
    const HR = SurfaceAt(V.x - NFx * 1.4, V.z - NFz * 1.4, V.y);
    const HL = SurfaceAt(V.x - Rx * 0.9, V.z - Rz * 0.9, V.y);
    const HRt = SurfaceAt(V.x + Rx * 0.9, V.z + Rz * 0.9, V.y);
    const K = Math.min(1, Dt * (V.grounded ? 9 : 2.5));
    V.pitch += (Clamp(Math.atan2(HR - HF, 2.8), -0.6, 0.6) - V.pitch) * K;
    V.roll += (Clamp(Math.atan2(HRt - HL, 1.8), -0.6, 0.6) - V.roll) * K;
    V.wheelSpin += (VF / 0.34) * Dt;
    return V;
}

/**
 * An animal agent walking a route at arc distance `dist`, ping-ponging at the ends.
 * `update(dt)` → world pose `{x, y, z, heading, pitch, dist, dir}` on the engineered path
 * surface (so herds walk the tunnel floor and the mesa-top trail exactly like the vehicle).
 */
export class PathFollower
{
    constructor(Route, { Offset = 0, Speed = 2.2, StartDist = 0, Dir = 1 } = {})
    {
        this.route = Route;
        this.offset = Offset;
        this.speed = Speed;
        this.dist = Clamp(StartDist, 0, Route.length);
        this.dir = Dir >= 0 ? 1 : -1;
        this.pauseT = 0;
        this.pose = this.#Pose();
    }

    #Pose()
    {
        const S = sampleRouteAtDistance(this.route, this.dist);
        const Heading = this.dir >= 0 ? S.heading : S.heading + Math.PI;
        const LatX = Math.cos(S.heading), LatZ = -Math.sin(S.heading);
        return {
            x: S.x + LatX * this.offset, z: S.z + LatZ * this.offset,
            y: S.y, heading: Heading, pitch: this.dir >= 0 ? S.pitch : -S.pitch,
            dist: this.dist, dir: this.dir, routeId: this.route.id
        };
    }

    update(Dt)
    {
        this.dist += this.dir * this.speed * Dt;
        if (this.dist >= this.route.length) { this.dist = this.route.length; this.dir = -1; }
        if (this.dist <= 0) { this.dist = 0; this.dir = 1; }
        this.pose = this.#Pose();
        return this.pose;
    }
}

/*==========================================================================================================================================
                                        ROCK FORMATION PLACEMENTS (ROCKFORMATION 2.0 STACKS)
==========================================================================================================================================*/

/**
 * Hero RockFormation 2.0 stacks placed into the canyon by the viewport (baked with
 * `compileRock2Stack` + `bakeRock2StackQefMesh`):
 *  - Moab sandstone arch spanning the canyon-floor road (drive under it),
 *  - Bryce hoodoo cluster on the Tunnel Mesa top beside the animal trail,
 *  - Canyon cliff outcrops flanking the tunnel's west portal + guarding the west switchback base.
 * Positions/yaws are derived from the path network so formations sit on real path/terrain lines.
 */
export function BuildRockFormationPlacements(Network)
{
    const HeightAt = Network.heightAt;
    const FloorRoute = Network.routeById['floor'];
    const ArchDist = FloorRoute.length * 0.72;
    const ArchPose = sampleRouteAtDistance(FloorRoute, ArchDist);

    const Tunnel = Network.tunnels[0];
    const PortalW = Tunnel.portalWest;
    const WestHeading = PortalW.heading;

    const Placements = [
        {
            id: 'grand-arch', name: 'Moab Sandstone Arch — drive under',
            stackId: 'stack-sandstone-arch', scale: 2.1, sink: 0.6,
            x: ArchPose.x, z: ArchPose.z, groundY: ArchPose.y, yaw: ArchPose.heading
        },
        {
            id: 'mesa-hoodoos', name: 'Bryce Hoodoo Cluster — Mesa Top',
            stackId: 'stack-bryce-hoodoos', scale: 1.7, sink: 1.2,
            x: TUNNEL_MESA.x - 42, z: TUNNEL_MESA.z + 34,
            groundY: HeightAt(TUNNEL_MESA.x - 42, TUNNEL_MESA.z + 34),
            yaw: 0.7
        },
        {
            id: 'portal-west-cliff', name: 'Portal Cliff Outcrop (West)',
            stackId: 'stack-cliff-outcrop', scale: 3.0, sink: 2.5,
            x: PortalW.x + Math.cos(WestHeading) * 17, z: PortalW.z - Math.sin(WestHeading) * 17,
            groundY: Tunnel.floorY, yaw: WestHeading + Math.PI / 2
        },
        {
            id: 'switchbase-cliff', name: 'Switchback Base Outcrop',
            stackId: 'stack-cliff-outcrop', scale: 2.4, sink: 2.0,
            x: FloorRoute.samples[4].x + 26, z: FloorRoute.samples[4].z - 18,
            groundY: HeightAt(FloorRoute.samples[4].x + 26, FloorRoute.samples[4].z - 18),
            yaw: 2.2
        },
        {
            id: 'rim-hoodoos', name: 'Rim Overlook Hoodoos',
            stackId: 'stack-bryce-hoodoos', scale: 1.4, sink: 1.0,
            x: 196, z: -352, groundY: HeightAt(196, -352), yaw: -0.5
        }
    ];
    return Placements;
}

/** Plain-data summary for inspectors/HUDs (no THREE, no DOM). */
export function SummarizeCanyonNetwork(Network)
{
    return {
        bounds: { ...CANYON_WORLD_BOUNDS },
        routes: Network.routes.map(R => ({
            id: R.id, name: R.name, kind: R.kind, width: R.width,
            lengthM: Math.round(R.length), maxGradePct: Math.round(R.maxGrade * 100),
            points: R.points.length
        })),
        tunnels: Network.tunnels.map(T => ({
            id: T.id, name: T.name, lengthM: Math.round(T.length),
            floorY: Math.round(T.floorY * 10) / 10,
            rockAboveM: Math.round(T.centreTerrainY - T.floorY),
            portalWest: { x: Math.round(T.portalWest.x), z: Math.round(T.portalWest.z) },
            portalEast: { x: Math.round(T.portalEast.x), z: Math.round(T.portalEast.z) }
        })),
        connections: Network.connections.map(C => ({ ...C })),
        reliefM: 0
    };
}
