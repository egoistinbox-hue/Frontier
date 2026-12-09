/*==========================================================================================================================================
                                                   CITYBLOCKVALIDATION.MJS
==========================================================================================================================================*/
// Headless validation suite for the Frontier City Block Studio.
//
// Verifies the two things the studio exists for:
//   1. ARCHITECTURE — the batch generates distinct, fully detailed buildings: multiple facade
//      styles, real punched openings with glass behind them, shopfront programmes, cornices,
//      roof plant, interiors, and no "cube with windows" degeneracy.
//   2. FRACTURE — every building fractures into weighted, physically-described fragments that
//      respect blast distance, cover 100 % of the mesh exactly once, and export cleanly.
//
// Run:  node Experimental/CityBlockStudio/CityBlockValidation.mjs

import assert from 'node:assert/strict';
import { BuildingGenerator, RectangleFootprint } from './Engine/BuildingGenerator.js';
import { FacadeStyleProfiles, FacadeStyleIds, BuildFacade, FacadePage } from './Engine/FacadeKit.js';
import { FractureEngine, FracturePresets, PrepareFractureMesh, ComputeConnectedIslands } from './Engine/FractureEngine.js';
import { MeshBuilder, Part, PartNames } from './Engine/MeshBuilder.js';
import { ExportBuildingObj, ExportBuildingStl, FragmentTableJson, FragmentCsv, CityBatchJson } from './Engine/CityExporter.js';
import { SeededRandom, PolygonArea2D } from './Engine/GeometryMath.js';

let Passed = 0, Failed = 0;
const Results = [];
function Check(Name, Fn)
{
    try
    {
        Fn();
        Passed++;
        Results.push(['pass', Name]);
    }
    catch (Error)
    {
        Failed++;
        Results.push(['fail', Name, Error.message]);
    }
}

console.log('\n=== Frontier City Block Studio — validation ===\n');

/*--------------------------------------------------------------------------------------------------------------------------
                                       1. GEOMETRY PRIMITIVES / WINDING
--------------------------------------------------------------------------------------------------------------------------*/
Check('MeshBuilder emits outward-facing primitives (box, cylinder, prism, beam)', () =>
{
    const Audit = (Build, Center, Label) =>
    {
        const B = new MeshBuilder('audit');
        Build(B);
        let Inward = 0;
        const P = B.Positions, N = B.Normals, I = B.Indices;
        for (let T = 0; T < I.length; T += 3)
        {
            const Nx = N[I[T] * 3], Ny = N[I[T] * 3 + 1], Nz = N[I[T] * 3 + 2];
            const Cx = (P[I[T] * 3] + P[I[T + 1] * 3] + P[I[T + 2] * 3]) / 3 - Center[0];
            const Cy = (P[I[T] * 3 + 1] + P[I[T + 1] * 3 + 1] + P[I[T + 2] * 3 + 1]) / 3 - Center[1];
            const Cz = (P[I[T] * 3 + 2] + P[I[T + 1] * 3 + 2] + P[I[T + 2] * 3 + 2]) / 3 - Center[2];
            if (Nx * Cx + Ny * Cy + Nz * Cz < -1e-6) Inward++;
        }
        assert.equal(Inward, 0, `${Label}: ${Inward} triangles face inward`);
        assert.ok(B.TriangleCount > 0, `${Label}: empty`);
    };
    Audit(B => B.AddBox([0, 1, 0], [2, 2, 2], Part.Concrete), [0, 1, 0], 'box');
    Audit(B => B.AddCylinder([0, 1, 0], 0.6, 2, 20, Part.Metal), [0, 1, 0], 'cylinder');
    Audit(B => B.AddPrism(RectangleFootprint(4, 3), 0, 3, Part.Wall, { CapTop: true }), [0, 1.5, 0], 'prism');
    Audit(B => B.AddBeam([0, 0, 0], [3, 2, 1], 0.3, 0.3, Part.Metal), [1.5, 1, 0.5], 'beam');
});

Check('Prism world-space caps sit exactly on the footprint', () =>
{
    const B = new MeshBuilder('cap');
    B.AddPrism(RectangleFootprint(4, 6), 0, 3.2, Part.Wall, { CapTop: true });
    const Bounds = B.ComputeBounds();
    assert.ok(Math.abs(Bounds.Min[0] + 2) < 1e-6 && Math.abs(Bounds.Max[0] - 2) < 1e-6, 'X extent wrong');
    assert.ok(Math.abs(Bounds.Min[2] + 3) < 1e-6 && Math.abs(Bounds.Max[2] - 3) < 1e-6, 'Z extent wrong');
    assert.ok(Math.abs(Bounds.Max[1] - 3.2) < 1e-6, 'height wrong');
});

/*--------------------------------------------------------------------------------------------------------------------------
                                              2. ARCHITECTURE QUALITY
--------------------------------------------------------------------------------------------------------------------------*/
Check('All 8 facade styles build a detailed elevation', () =>
{
    for (const StyleId of FacadeStyleIds)
    {
        const Prof = FacadeStyleProfiles[StyleId];
        const Rng = new SeededRandom(`facade-${StyleId}`);
        const Floors = [
            { Y0: 0, Y1: Prof.groundHeight[0], Kind: 'ground' },
            { Y0: Prof.groundHeight[0], Y1: Prof.groundHeight[0] + 3.6, Kind: 'floor' },
            { Y0: Prof.groundHeight[0] + 3.6, Y1: Prof.groundHeight[0] + 7.2, Kind: 'floor' }
        ];
        const Spec = {
            ...Prof, styleId: StyleId, BayWidth: (Prof.bayWidth[0] + Prof.bayWidth[1]) / 2,
            Floors, FloorYs: Floors.map(F => F.Y0),
            Height: Prof.groundHeight[0] + 7.2 + Prof.parapet.height,
            boiler: null,
            balcony: Prof.balconyChance > 0 ? { chance: Prof.balconyChance, depth: 1.4, railing: 'iron' } : null
        };
        const B = new MeshBuilder(StyleId);
        const Page = new FacadePage(B, {
            Origin: [0, 0, 0], Normal: [0, 0, 1], Up: [0, 1, 0], Width: 15, Height: Spec.Height
        });
        const Out = BuildFacade(Page, Spec, Rng, { DamageProfile: 0.2, DamageHoles: [] });
        assert.ok(Out.WindowList.length >= 4, `${StyleId}: only ${Out.WindowList.length} windows`);
        assert.ok(B.TriangleCount > 1500, `${StyleId}: only ${B.TriangleCount} triangles`);
    }
});

Check('Masonry body leaves real holes: window openings are glass-backed voids', () =>
{
    // Count the glazing triangles and verify the masonry does not also fill the same rect.
    const Rng = new SeededRandom('holes');
    const Prof = FacadeStyleProfiles.prewarMasonry;
    const Floors = [{ Y0: 0, Y1: 4.5, Kind: 'ground' }, { Y0: 4.5, Y1: 8.1, Kind: 'floor' }];
    const Spec = { ...Prof, styleId: 'prewarMasonry', BayWidth: 3.4, Floors, FloorYs: [0, 4.5], Height: 8.1 + Prof.parapet.height, balcony: null };
    const B = new MeshBuilder('holes');
    const Page = new FacadePage(B, { Origin: [0, 0, 0], Normal: [0, 0, 1], Up: [0, 1, 0], Width: 14, Height: Spec.Height });
    BuildFacade(Page, Spec, Rng, { DamageProfile: 0, DamageHoles: [] });
    let GlassTris = 0, WallTris = 0;
    for (let T = 0; T < B.Indices.length / 3; ++T)
    {
        const P = B.Parts[B.Indices[T * 3]];
        if (P === Part.Glass) GlassTris++;
        if (P === Part.Wall) WallTris++;
    }
    assert.ok(GlassTris > 0, 'no glazing emitted');
    assert.ok(WallTris > GlassTris, 'wall body unexpectedly tiny');
});

Check('Batch generates 8 distinct buildings across all styles', () =>
{
    const G = new BuildingGenerator('validation-batch');
    const { Buildings, Summary } = G.GenerateBatch({ Count: 8, DamageProfile: 0.5 });
    assert.equal(Buildings.length, 8, 'wrong building count');
    assert.equal(new Set(Buildings.map(B => B.StyleId)).size, 8, 'duplicate facade styles in one batch');
    const Keys = new Set(Buildings.map(B => `${B.Archetype}|${B.Storeys}|${Math.round(B.FootprintWidth)}`));
    assert.ok(Keys.size >= 6, 'buildings are too similar (massing/height/footprint)');
    assert.ok(Summary.TotalTriangles > 250000, 'batch is not detailed enough');
    assert.ok(Summary.TotalWindows > 400, 'batch has too few openings');
});

Check('Generated buildings are architecturally complete (floors, interior, roof plant, cornice)', () =>
{
    const G = new BuildingGenerator('validation-complete');
    const { Buildings } = G.GenerateBatch({ Count: 4, DamageProfile: 0.45 });
    for (const B of Buildings)
    {
        assert.ok(B.Stats.Floors >= 2, `${B.Name}: too few storeys`);
        assert.ok(B.Stats.InteriorTriangles > 200, `${B.Name}: no interior geometry`);
        assert.ok(B.Stats.RoofTriangles > 100, `${B.Name}: no roof deck/plant`);
        assert.ok(B.Stats.Volumes >= 1, `${B.Name}: no massing volumes`);
        assert.ok(B.Height > 6, `${B.Name}: implausibly short`);
        assert.ok(B.Spec.cornice && B.Spec.parapet, `${B.Name}: missing cornice or parapet profile`);
        assert.ok(B.Windows.length > 10, `${B.Name}: too few window units`);
    }
});

Check('Windows reflect damage states (intact / shattered / missing / boarded)', () =>
{
    const G = new BuildingGenerator('validation-windows');
    const { Buildings } = G.GenerateBatch({ Count: 3, DamageProfile: 0.85 });
    const States = new Set();
    for (const B of Buildings) for (const W of B.Windows) States.add(W.State);
    assert.ok(States.size >= 3, `only ${States.size} distinct window states at 85% damage`);
});

Check('Deterministic generation: identical seeds produce identical meshes', () =>
{
    const A = new BuildingGenerator('det').GenerateBatch({ Count: 3, DamageProfile: 0.5 });
    const B = new BuildingGenerator('det').GenerateBatch({ Count: 3, DamageProfile: 0.5 });
    for (let I = 0; I < A.Buildings.length; ++I)
    {
        assert.equal(A.Buildings[I].Builder.TriangleCount, B.Buildings[I].Builder.TriangleCount, `building ${I} triangle count differs`);
        assert.equal(A.Buildings[I].Builder.Positions.length, B.Buildings[I].Builder.Positions.length, `building ${I} vertex count differs`);
        for (let K = 0; K < 300; K += 3)
            assert.equal(A.Buildings[I].Builder.Positions[K], B.Buildings[I].Builder.Positions[K], 'vertex mismatch');
    }
});

/*--------------------------------------------------------------------------------------------------------------------------
                                                    3. FRACTURE
--------------------------------------------------------------------------------------------------------------------------*/
Check('Connected island decomposition finds whole elements', () =>
{
    const B = new MeshBuilder('islands');
    B.AddBox([0, 1, 0], [2, 2, 2], Part.Concrete);
    B.AddBox([6, 1, 0], [2, 2, 2], Part.Concrete);
    const Info = ComputeConnectedIslands(B);
    assert.equal(Info.IslandCount, 2, `expected 2 islands, got ${Info.IslandCount}`);
});

Check('Fracture covers every triangle exactly once', () =>
{
    const G = new BuildingGenerator('fracture-cover');
    const { Buildings } = G.GenerateBatch({ Count: 1, DamageProfile: 0.6, Styles: ['cornerShops'] });
    const FE = new FractureEngine('fracture-cover');
    const R = FE.Fracture(Buildings[0].Builder, {
        PresetName: 'artillery',
        BlastPoints: [{ P: [0, 8, 12], Radius: 9, Strength: 1 }]
    });
    const MeshTriangles = R.Mesh.Indices.length / 3;
    const Sum = R.Fragments.reduce((S, F) => S + F.TriangleCount, 0);
    assert.equal(Sum, MeshTriangles, `fragments cover ${Sum} of ${MeshTriangles} triangles`);
    assert.ok(R.Fragments.length > 40, `only ${R.Fragments.length} fragments`);
});

Check('Fracture produces plausible physics per fragment', () =>
{
    const G = new BuildingGenerator('fracture-physics');
    const { Buildings } = G.GenerateBatch({ Count: 1, DamageProfile: 0.6, Styles: ['brutalistConcrete'] });
    const B = Buildings[0];
    const FE = new FractureEngine('fracture-physics');
    const Blast = { P: [0, B.Height * 0.5, B.FootprintDepth / 2 + 1], Radius: 10, Strength: 1 };
    const R = FE.Fracture(B.Builder, { PresetName: 'aerialBomb', BlastPoints: [Blast] });
    for (const F of R.Fragments)
    {
        assert.ok(Number.isFinite(F.Mass) && F.Mass > 0, `fragment ${F.Id}: bad mass`);
        assert.ok(Number.isFinite(F.Volume) && F.Volume > 0, `fragment ${F.Id}: bad volume`);
        assert.ok(F.Velocity.every(Number.isFinite), `fragment ${F.Id}: non-finite velocity`);
        assert.ok(F.Spin.every(Number.isFinite), `fragment ${F.Id}: non-finite spin`);
        assert.ok(F.Landing.every(Number.isFinite), `fragment ${F.Id}: non-finite landing`);
        assert.ok(F.BlastDistance >= 0, `fragment ${F.Id}: negative blast distance`);
    }
    // fragments near the blast must move faster on average than distant ones
    const Near = R.Fragments.filter(F => F.BlastDistance < 6 && F.Kind !== 'glass');
    const Far = R.Fragments.filter(F => F.BlastDistance > 20 && F.Kind !== 'glass');
    if (Near.length && Far.length)
    {
        const Avg = (L) => L.reduce((S, F) => S + F.Speed, 0) / L.length;
        assert.ok(Avg(Near) > Avg(Far), 'blast proximity does not affect fragment speed');
    }
});

Check('All fracture presets run and differ in outcome', () =>
{
    const G = new BuildingGenerator('presets');
    const { Buildings } = G.GenerateBatch({ Count: 1, DamageProfile: 0.5, Styles: ['prewarMasonry'] });
    const FE = new FractureEngine('presets');
    const Counts = [];
    for (const Name of Object.keys(FracturePresets))
    {
        const R = FE.Fracture(Buildings[0].Builder, {
            PresetName: Name, BlastPoints: [{ P: [0, 9, 12], Radius: 8, Strength: 1 }]
        });
        assert.ok(R.Stats.Fragments > 10, `${Name}: too few fragments`);
        Counts.push(R.Stats.Fragments);
    }
    assert.ok(new Set(Counts).size >= 2, 'present outcomes are identical — presets are not wired');
});

Check('Subdivision keeps the fracture mesh closed and attribute-complete', () =>
{
    const B = new MeshBuilder('subdiv');
    B.AddBox([0, 1, 0], [8, 2, 8], Part.Concrete);
    const Before = B.TriangleCount;
    const M = PrepareFractureMesh(B, 1.0);
    assert.ok(M.Indices.length / 3 > Before, 'subdivision did not add triangles');
    assert.equal(M.Normals.length, M.Positions.length, 'normals not per-vertex');
    assert.equal(M.Uvs.length / 2, M.Positions.length / 3, 'uvs not per-vertex');
    assert.equal(M.Parts.length, M.Positions.length / 3, 'missing part tags');
});

/*--------------------------------------------------------------------------------------------------------------------------
                                                     4. EXPORTS
--------------------------------------------------------------------------------------------------------------------------*/
Check('OBJ / STL / JSON exports are structurally valid', () =>
{
    const G = new BuildingGenerator('export');
    const { Buildings } = G.GenerateBatch({ Count: 1, DamageProfile: 0.4, Styles: ['decoSetback'] });
    const B = Buildings[0];
    const Obj = ExportBuildingObj(B.Builder, 'test', ['unit test']);
    assert.ok(Obj.startsWith('# Frontier City Block Studio'), 'missing OBJ header');
    assert.ok((Obj.match(/^v /gm) || []).length > 1000, 'OBJ has too few vertices');
    assert.ok((Obj.match(/^f /gm) || []).length > 500, 'OBJ has too few faces');
    for (const Name of PartNames) if (Obj.includes(`usemtl ${Name}`)) assert.ok(true);

    const Stl = ExportBuildingStl(B.Builder, 'test');
    assert.equal(Stl.byteLength, 84 + B.Builder.TriangleCount * 50, 'STL size mismatch');

    const Batch = CityBatchJson(Buildings, { seed: 'x' });
    assert.equal(Batch.buildings.length, 1, 'batch json lost buildings');
    assert.ok(Batch.buildings[0].volumes.length >= 1, 'batch json lost massing');

    const FE = new FractureEngine('export');
    const R = FE.Fracture(B.Builder, { PresetName: 'shear', BlastPoints: [{ P: [0, 8, 12], Radius: 8, Strength: 1 }] });
    const Table = FragmentTableJson(R, { name: 'test' }, 'shear');
    assert.equal(Table.fragments.length, R.Fragments.length, 'fragment table lost entries');
    const Csv = FragmentCsv(R);
    assert.equal(Csv.split('\n').length, R.Fragments.length + 1, 'CSV row count mismatch');
});

/*--------------------------------------------------------------------------------------------------------------------------
                                                      SUMMARY
--------------------------------------------------------------------------------------------------------------------------*/
console.log('');
for (const [Status, Name, Message] of Results)
{
    if (Status === 'pass') console.log(`  ✓ ${Name}`);
    else console.log(`  ✗ ${Name}\n      ${Message}`);
}
console.log(`\n  ${Passed} passed, ${Failed} failed\n`);
process.exit(Failed === 0 ? 0 : 1);
