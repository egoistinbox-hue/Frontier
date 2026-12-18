/*==========================================================================================================================================
                                        ROCKSTUDIO3VALIDATION.MJS — ROCK STUDIO 3.0 HEADLESS SUITE
==========================================================================================================================================*/
// Builds the Rock Studio 3.0 canyon from the real tools (WorldMask2D + landform_primitive SDF stack
// via TerrainLayerStack), grades the path network against the evaluated terrain, scans the Tunnel
// Mesa portals, carves the extracted mesh, then drives/walks agents through the bore with the same
// pure-logic physics the viewport uses. Run: node RockStudio3Validation.mjs

import assert from 'node:assert/strict';
import { WorldMask2D } from './Engine/WorldMask2D.js';
import {
    CreateTerrainLayer, EvaluateTerrainRegion, ExtractRegionTriangleMesh
} from './Engine/TerrainLayerStack.js';
import {
    CANYON_WORLD_BOUNDS, buildCanyonLayerSpecs, buildCanyonPathNetwork,
    makeRuntimeHeightSampler, SamplePathAt, CarvePathHeight, TunnelAt, CanyonSurfaceAt,
    MakeVehicleState, StepVehicle, PathFollower, sampleRouteAtDistance,
    BuildRockFormationPlacements, SummarizeCanyonNetwork
} from './Engine/CanyonPathTunnel.js';
import {
    createDefaultRock2Document, compileRock2Stack, bakeRock2StackQefMesh
} from './Engine/RockCliff/RockFormationStackEngine.js';

const Pass = (Msg) => console.log(`  ✓ ${Msg}`);
const WrapAngle = (A) => Math.atan2(Math.sin(A), Math.cos(A));

function BuildCanyonWorld(SeedPresetId)
{
    const World = new WorldMask2D();
    const Mask = World.addMaskLayer({ id: 'm', name: 'm' });
    World.paintPolygonMeters(Mask, [[-640, -640], [640, -640], [640, 640], [-640, 640]], false, 0.0, 4242);
    const Layers = buildCanyonLayerSpecs(SeedPresetId).map(S => CreateTerrainLayer('landform_primitive', S));
    const Region = World.addTerrainRegion({
        id: 'r', name: 'Rock Studio 3.0 Canyon', maskLayerId: Mask.id,
        bounds: { ...CANYON_WORLD_BOUNDS }, resolution: 200,
        baseElevation: 6.0, slabThickness: 12.0, shorelineBevel: 0.0, maxRelief: 340.0, stack: Layers
    });
    EvaluateTerrainRegion(World, Region);
    return { World, Region, Runtime: Region.runtime };
}

console.log('[RockStudio3] Building Grand Canyon world from landform tools…');
const { World, Region, Runtime } = BuildCanyonWorld('grand-canyon');
const HeightAt = makeRuntimeHeightSampler(Runtime, CANYON_WORLD_BOUNDS);
const Relief = Runtime.maxHeight - Runtime.slabBottom;
assert.ok(Runtime.maxHeight > 240, `plateau+mesa max ${Runtime.maxHeight}`);
assert.ok(Relief > 200, `canyon relief ${Relief.toFixed(0)} m`);
Pass(`Canyon relief ${Relief.toFixed(0)} m (max ${Runtime.maxHeight.toFixed(0)} m, floor ${HeightAt(0, 30).toFixed(0)} m near west channel)`);

const Network = buildCanyonPathNetwork(HeightAt);
const Route = (Id) => Network.routeById[Id];
for (const Id of ['rim-north', 'switch-west', 'floor', 'switch-east', 'tunnel', 'mesa-trail'])
{
    assert.ok(Route(Id), `route ${Id} exists`);
    assert.ok(Route(Id).length > 250, `route ${Id} length ${Route(Id).length.toFixed(0)} m`);
}
Pass(`6 routes: ${Network.routes.map(R => `${R.id} ${R.length.toFixed(0)} m`).join(' · ')}`);

// ---- Grades (engineered, not raw terrain) ----
const GradeLimit = { 'rim-north': 0.13, 'floor': 0.06, 'tunnel': 0.13, 'switch-west': 0.31, 'switch-east': 0.31, 'mesa-trail': 0.30 };
for (const R of Network.routes)
    assert.ok(R.maxGrade <= GradeLimit[R.id] + 1e-9, `${R.id} grade ${(R.maxGrade * 100).toFixed(1)}% > ${(GradeLimit[R.id] * 100)}%`);
Pass(`Grades: ${Network.routes.map(R => `${R.id} ≤${(R.maxGrade * 100).toFixed(0)}%`).join(' · ')}`);

// ---- Junctions meet exactly in 3D ----
const EndDist = (A, B) => Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
assert.ok(EndDist(Route('rim-north').points[0], Route('switch-west').points[0]) < 0.01, 'rim↔west-switch node');
assert.ok(EndDist(Route('switch-west').points.at(-1), Route('floor').points[0]) < 0.01, 'west-switch↔floor node');
assert.ok(EndDist(Route('floor').points.at(-1), Route('switch-east').points[0]) < 0.01, 'floor↔east-switch node');
const TunnelNode430 = Route('tunnel').points.find(P => P[0] === 430);
assert.ok(EndDist(Route('switch-east').points.at(-1), TunnelNode430) < 0.01, 'east-switch↔tunnel node');
Pass('All drivable junctions meet exactly (shared 3D nodes)');

// ---- Floor road stands on the real channel ----
{
    let MaxOff = 0, SumOff = 0, N = 0;
    for (let D = 0; D <= Route('floor').length; D += 35)
    {
        const S = sampleRouteAtDistance(Route('floor'), D);
        const Off = Math.abs(HeightAt(S.x, S.z) - S.y);
        MaxOff = Math.max(MaxOff, Off); SumOff += Off; N++;
    }
    assert.ok(SumOff / N < 2.5, `floor mean offset ${(SumOff / N).toFixed(2)} m`);
    assert.ok(MaxOff < 6, `floor max offset ${MaxOff.toFixed(1)} m`);
    Pass(`Floor road hugs evaluated channel (mean |Δ| ${(SumOff / N).toFixed(1)} m, max ${MaxOff.toFixed(1)} m)`);
}

// ---- Tunnel bore ----
const Tunnel = Network.tunnels[0];
assert.ok(Tunnel.length >= 180, `tunnel length ${Tunnel.length.toFixed(0)} m`);
assert.ok(Tunnel.centreTerrainY - Tunnel.floorY >= 40, `rock above bore ${(Tunnel.centreTerrainY - Tunnel.floorY).toFixed(0)} m`);
assert.ok(HeightAt(Tunnel.portalWest.x, Tunnel.portalWest.z) >= Tunnel.floorY + 12, 'west portal inside mesa mass');
assert.ok(HeightAt(Tunnel.portalEast.x, Tunnel.portalEast.z) >= Tunnel.floorY + 6, 'east portal at mesa face');
{
    // Interior samples are the flat engineered floor
    let MaxFloorErr = 0;
    for (const S of Route('tunnel').samples)
        if (S.dist >= Tunnel.fromDist && S.dist <= Tunnel.toDist) MaxFloorErr = Math.max(MaxFloorErr, Math.abs(S.y - Tunnel.floorY));
    assert.ok(MaxFloorErr < 0.01, `bore floor flatness ${MaxFloorErr}`);
    Pass(`Tunnel Mesa bore ${Tunnel.length.toFixed(0)} m · floor ${Tunnel.floorY.toFixed(1)} m flat · ${(Tunnel.centreTerrainY - Tunnel.floorY).toFixed(0)} m rock above · portals (${Tunnel.portalWest.x.toFixed(0)},${Tunnel.portalWest.z.toFixed(0)}) → (${Tunnel.portalEast.x.toFixed(0)},${Tunnel.portalEast.z.toFixed(0)})`);
}

// ---- Carve + multi-surface sampler ----
assert.ok(Math.abs(CarvePathHeight(Network, -120, 430, HeightAt(-120, 430)) - Tunnel.floorY) < 0.01, 'carve at bore centre = floor');
assert.ok(Math.abs(CarvePathHeight(Network, -120, 610, HeightAt(-120, 610)) - HeightAt(-120, 610)) < 0.01, 'off-path carve = terrain');
assert.ok(Math.abs(CanyonSurfaceAt(Network, -120, 430, Tunnel.floorY) - Tunnel.floorY) < 0.01, 'surface in bore (low ref) = floor');
{
    const TrailCentre = sampleRouteAtDistance(Route('mesa-trail'), Route('mesa-trail').length * 0.46);
    const Surf = CanyonSurfaceAt(Network, TrailCentre.x, TrailCentre.z, TrailCentre.y);
    assert.ok(Math.abs(Surf - TrailCentre.y) < 2.5, `mesa-top surface over tunnel ${Surf.toFixed(1)} vs trail ${TrailCentre.y.toFixed(1)}`);
    Pass('Multi-surface: tunnel floor under mesa ≠ mesa-top trail over the same XZ');
}

// ---- Mesh carve integration (visible surface == drivable surface) ----
{
    const Mesh = ExtractRegionTriangleMesh(World, Region, { includeUnderside: true });
    assert.ok(Mesh.triangleCount > 50000, `terrain tris ${Mesh.triangleCount}`);
    let BestD = Infinity, BestY = 0;
    for (let I = 0; I < Mesh.positions.length; I += 3)
    {
        const X = Mesh.positions[I], Z = Mesh.positions[I + 2];
        const D = Math.hypot(X + 120, Z - 430);
        if (D < BestD) { BestD = D; BestY = CarvePathHeight(Network, X, Z, Mesh.positions[I + 1]); }
    }
    assert.ok(Math.abs(BestY - Tunnel.floorY) < 2, `carved mesh trench at bore centre y=${BestY.toFixed(1)}`);
    Pass(`Extracted mesh (${(Mesh.triangleCount / 1000).toFixed(0)}k tris) carves to tunnel floor at bore centre`);
}

// ---- Player vehicle: straight run through the bore ----
const SurfaceAt = (X, Z, RefY) => CanyonSurfaceAt(Network, X, Z, RefY);
{
    const Spawn = sampleRouteAtDistance(Route('tunnel'), Tunnel.fromDist - 130);
    const V = MakeVehicleState(Spawn.x, Spawn.z, Spawn.heading, SurfaceAt, Spawn.y);
    let SawTunnel = false, Exited = false, MaxFloorErr = 0, TunnelSteps = 0, GroundedSteps = 0;
    for (let Step = 0; Step < 60 * 40; Step++)
    {
        for (let Sub = 0; Sub < 2; Sub++) StepVehicle(V, { throttle: 1, brake: 0, steer: 0, handbrake: false }, 1 / 120, SurfaceAt);
        if (TunnelAt(Network, V.x, V.z))
        {
            SawTunnel = true; TunnelSteps++;
            if (V.grounded) GroundedSteps++;
            MaxFloorErr = Math.max(MaxFloorErr, Math.abs(V.y - Tunnel.floorY));
        }
        if (V.x > Tunnel.portalEast.x + 25) { Exited = true; break; }
    }
    assert.ok(SawTunnel && TunnelSteps > 60, `vehicle occupied bore (${TunnelSteps} steps)`);
    assert.ok(MaxFloorErr < 0.6, `vehicle bore floor error ${MaxFloorErr.toFixed(2)} m`);
    assert.ok(GroundedSteps / TunnelSteps > 0.95, `vehicle grounded ${(100 * GroundedSteps / TunnelSteps).toFixed(0)}% in bore`);
    assert.ok(Exited, 'vehicle exited east portal');
    Pass(`Truck drove the bore: ${TunnelSteps} steps inside, floor error ≤${MaxFloorErr.toFixed(2)} m, grounded ${(100 * GroundedSteps / TunnelSteps).toFixed(0)}%`);
}

// ---- Player vehicle: steered run along the canyon floor ----
{
    const R = Route('floor');
    const Spawn = sampleRouteAtDistance(R, 0);
    const V = MakeVehicleState(Spawn.x, Spawn.z, Spawn.heading, SurfaceAt, Spawn.y);
    let Grounded = 0, Steps = 0, MaxOff = 0;
    for (let Step = 0; Step < 60 * 75; Step++)
    {
        const P = SamplePathAt(Network, V.x, V.z);
        const Ahead = sampleRouteAtDistance(R, Math.min(R.length, (P && P.routeId === 'floor' ? P.alongDist : 0) + 26));
        const Want = Math.atan2(Ahead.x - V.x, Ahead.z - V.z);
        const Steer = Math.max(-1, Math.min(1, -WrapAngle(Want - V.heading) * 1.6));
        StepVehicle(V, { throttle: 0.85, brake: 0, steer: Steer, handbrake: false }, 1 / 60, SurfaceAt);
        Steps++;
        if (V.grounded) Grounded++;
        if (P && P.routeId === 'floor') MaxOff = Math.max(MaxOff, Math.abs(V.y - P.h));
        if (P && P.routeId === 'floor' && P.alongDist > R.length * 0.92) break;
    }
    const P = SamplePathAt(Network, V.x, V.z);
    assert.ok(P && P.routeId === 'floor' && P.alongDist > R.length * 0.85, `floor drive progress ${P ? (100 * P.alongDist / R.length).toFixed(0) : 0}%`);
    assert.ok(Grounded / Steps > 0.9, `floor drive grounded ${(100 * Grounded / Steps).toFixed(0)}%`);
    assert.ok(MaxOff < 2.5, `floor drive surface offset ${MaxOff.toFixed(2)} m`);
    Pass(`Truck steered the sinuous floor road to ${(100 * P.alongDist / R.length).toFixed(0)}% of ${R.length.toFixed(0)} m, grounded ${(100 * Grounded / Steps).toFixed(0)}%`);
}

// ---- Animals: deer through the bore, goats over the mesa, ping-pong herds ----
{
    const F = new PathFollower(Route('tunnel'), { Offset: 2.0, Speed: 3.0, StartDist: Tunnel.fromDist - 40, Dir: 1 });
    let Saw = false, MaxErr = 0, Done = false;
    for (let Step = 0; Step < 60 * 150; Step++)
    {
        const Pose = F.update(1 / 60);
        if (TunnelAt(Network, Pose.x, Pose.z)) { Saw = true; MaxErr = Math.max(MaxErr, Math.abs(Pose.y - Tunnel.floorY)); }
        if (Pose.dist > Tunnel.toDist + 25) { Done = true; break; }
    }
    assert.ok(Saw && Done, 'deer traversed bore');
    assert.ok(MaxErr < 0.01, `deer bore floor error ${MaxErr}`);
    Pass('Deer herd walked the tunnel floor portal-to-portal');
}
{
    const R = Route('mesa-trail');
    const F = new PathFollower(R, { Offset: 0, Speed: 2.2, StartDist: 0, Dir: 1 });
    let MaxY = 0;
    for (let Step = 0; Step < 60 * 240; Step++)
    {
        const Pose = F.update(1 / 60);
        MaxY = Math.max(MaxY, Pose.y);
        if (Pose.dist >= R.length - 1) break;
    }
    assert.ok(MaxY > 238, `mesa trail summit ${MaxY.toFixed(0)} m (Tunnel Mesa top)`);
    Pass(`Goats crossed the Tunnel Mesa top trail (summit ${MaxY.toFixed(0)} m, over the bore)`);
}
{
    const R = Route('floor');
    const F = new PathFollower(R, { Offset: -2, Speed: 4, StartDist: R.length - 6, Dir: 1 });
    for (let Step = 0; Step < 60 * 6; Step++) F.update(1 / 60);
    assert.ok(F.dir === -1 && F.dist < R.length - 10, 'bison ping-pongs at route end');
    Pass('Bison herd ping-pongs at the floor-road end');
}

// ---- RockFormation 2.0 QEF formations (real tool bakes) ----
{
    const T0 = Date.now();
    const ArchDoc = createDefaultRock2Document('stack-sandstone-arch');
    const { mesh, sdfStats } = bakeRock2StackQefMesh(compileRock2Stack(ArchDoc), { resolution: 44 });
    assert.ok(sdfStats.triangles > 800, `arch tris ${sdfStats.triangles}`);
    let Finite = true;
    for (let I = 0; I < mesh.positions.length; I++) if (!Number.isFinite(mesh.positions[I])) { Finite = false; break; }
    assert.ok(Finite && mesh.albedos && mesh.albedos.length === mesh.positions.length, 'arch QEF attributes finite + albedo');
    const Placements = BuildRockFormationPlacements(Network);
    const ArchPlace = Placements.find(Pl => Pl.id === 'grand-arch');
    const ArchPath = SamplePathAt(Network, ArchPlace.x, ArchPlace.z);
    assert.ok(ArchPath && ArchPath.routeId === 'floor' && Math.abs(ArchPath.h - ArchPlace.groundY) < 3, 'arch sits on floor road');
    Pass(`RockFormation 2.0 sandstone arch baked QEF (${sdfStats.triangles.toLocaleString()} tris, ${Date.now() - T0} ms) and placed over the floor road`);
}

// ---- Second seed robustness (portal scan is terrain-derived, not hard-coded) ----
{
    const Alt = BuildCanyonWorld('redwall-meander');
    const AltAt = makeRuntimeHeightSampler(Alt.Runtime, CANYON_WORLD_BOUNDS);
    const AltNet = buildCanyonPathNetwork(AltAt);
    const AltTunnel = AltNet.tunnels[0];
    assert.ok(AltTunnel.length > 150, `alt-seed tunnel ${AltTunnel.length.toFixed(0)} m`);
    assert.ok(AltTunnel.centreTerrainY - AltTunnel.floorY > 35, 'alt-seed rock above bore');
    Pass(`Alt seed: tunnel scan finds ${AltTunnel.length.toFixed(0)} m bore, ${(AltTunnel.centreTerrainY - AltTunnel.floorY).toFixed(0)} m rock above`);
}

// ---- Summary shape ----
{
    const S = SummarizeCanyonNetwork(Network);
    assert.equal(S.routes.length, 6);
    assert.equal(S.tunnels.length, 1);
    assert.ok(S.routes.reduce((A, R) => A + R.lengthM, 0) > 4500, 'network total length');
    Pass(`Summary: 6 routes, ${(S.routes.reduce((A, R) => A + R.lengthM, 0) / 1000).toFixed(1)} km engineered, tunnel ${S.tunnels[0].lengthM} m`);
}

console.log('\n[RockStudio3] ALL CHECKS PASSED — canyon + paths + tunnel + agents + QEF formations verified from the real tools.');
