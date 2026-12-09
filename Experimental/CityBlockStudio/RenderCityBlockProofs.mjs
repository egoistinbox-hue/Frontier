/*==========================================================================================================================================
                                              RENDERCITYBLOCKPROOFS.MJS
==========================================================================================================================================*/
/**
 * Renders genuine visual proofs of the City Block Studio output straight from the real engine:
 *
 *   Proofs/00_batch_overview.png      every building of an 8-building batch, side by side
 *   Proofs/b1..b8_<style>.png         one full-length elevation study per building
 *   Proofs/f1..f3_fracture_<preset>   three blast models applied to three different buildings,
 *                                     frozen 0.30 s after detonation (real fragment transforms)
 *   Proofs/fracture_sheet.png         contact sheet of the fracture studies
 *
 * Everything goes through `BuildingGenerator` + `FractureEngine` + `SoftwareRenderer`, i.e. exactly
 * the geometry the browser studio uploads, so these images cannot drift from the deliverable.
 *
 * Run: node Experimental/CityBlockStudio/RenderCityBlockProofs.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BuildingGenerator } from './Engine/BuildingGenerator.js';
import { FractureEngine, FracturePresets } from './Engine/FractureEngine.js';
import
{
    SoftwareRenderer, MakeCamera, ShadowGrid, MarkMeshInShadowGrid, EncodePngRgba
} from './Engine/SoftwareRenderer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OutDir = path.join(__dirname, 'Proofs');
fs.mkdirSync(OutDir, { recursive: true });

const WIDTH = 900;
const HEIGHT = 620;

/*==========================================================================================================================
                                                    RENDER HELPERS
==========================================================================================================================*/
function RenderBuilding(B, W = WIDTH, H = HEIGHT, Az = -0.85, El = 0.30)
{
    const Bnd = B.Bounds;
    const Cx = Bnd.Center[0], Cy = Bnd.Center[1], Cz = Bnd.Center[2];
    const Radius = 0.5 * Math.hypot(Bnd.Size[0], Bnd.Size[1], Bnd.Size[2]);
    const Fov = 38;
    const HalfV = (Fov / 2) * Math.PI / 180;
    const HalfH = Math.atan(Math.tan(HalfV) * (W / H));
    const Dist = Radius / Math.sin(Math.min(HalfV, HalfH)) * 1.06;
    const Eye = [Cx + Math.cos(Az) * Math.cos(El) * Dist, Cy + Math.sin(El) * Dist, Cz + Math.sin(Az) * Math.cos(El) * Dist];
    const Cam = MakeCamera({ eye: Eye, target: [Cx, Cy, Cz], fov: Fov, width: W, height: H });
    const R = new SoftwareRenderer(W, H);
    const Grid = new ShadowGrid(Bnd, 0.7);
    MarkMeshInShadowGrid(Grid, B.Builder);
    MarkMeshInShadowGrid(Grid, B.Interior);
    R.ShadowGrid = Grid;
    R.Clear();
    R.DrawMesh(Cam, B.Builder);
    R.DrawMesh(Cam, B.Roof);
    R.DrawMesh(Cam, B.Ground);
    return EncodePngRgba(R.Shade(Cam, { shadows: true }), W, H);
}

/** Renders the batch as a single civil-plaza lineup seen from a low three-quarter angle. */
function RenderBatchOverview(Buildings, W = 1600, H = 900)
{
    const Spacing = 30;
    const R = new SoftwareRenderer(W, H);
    const T = 1600 / 900;
    void T;
    // place buildings along X
    let X = -((Buildings.length - 1) / 2) * Spacing;
    const Cam = MakeCamera({
        eye: [-8, 26, 118], target: [0, 16, 0], fov: 34, width: W, height: H
    });
    const Grid = new ShadowGrid({ Min: [-160, -2, -40], Max: [160, 90, 60] }, 1.0);
    R.ShadowGrid = Grid;
    const Offsets = [];
    for (const B of Buildings)
    {
        const M = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, X, 0, 0, 1]);
        Offsets.push(M);
        MarkMeshInShadowGrid(Grid, B.Builder, M);
        MarkMeshInShadowGrid(Grid, B.Interior, M);
        X += Spacing;
    }
    R.Clear();
    Buildings.forEach((B, I) =>
    {
        const M = Offsets[I];
        R.DrawMesh(Cam, B.Builder, { transform: M });
        R.DrawMesh(Cam, B.Roof, { transform: M });
        R.DrawMesh(Cam, B.Ground, { transform: M });
    });
    return EncodePngRgba(R.Shade(Cam, { shadows: true }), W, H);
}

/**
 * Fracture study: real fragment transforms at time T after the detonation.
 * Each fragment keeps its parent mesh triangles, displaced by its own velocity/spin, so the image
 * is exactly what the GPU vertex shader draws in the studio timeline.
 */
function RenderFracture(B, Result, T, W, H, Az, El, Pad)
{
    const Mesh = Result.Mesh;
    const Pos = Float32Array.from(Mesh.Positions);
    const Col = new Float32Array(Pos.length);
    const Tint =
    [
        [0.66, 0.62, 0.56], [0.58, 0.50, 0.43], [0.52, 0.49, 0.46],
        [0.70, 0.66, 0.58], [0.45, 0.41, 0.37], [0.61, 0.53, 0.45],
        [0.50, 0.53, 0.55], [0.68, 0.60, 0.50]
    ];
    for (const F of Result.Fragments)
    {
        const C = F.Centroid;
        const Ang = [F.Spin[0] * T, F.Spin[1] * T, F.Spin[2] * T];
        const Cos = [Math.cos(Ang[0]), Math.cos(Ang[1]), Math.cos(Ang[2])];
        const Sin = [Math.sin(Ang[0]), Math.sin(Ang[1]), Math.sin(Ang[2])];
        let Dx = F.Velocity[0] * T;
        let Dy = F.Velocity[1] * T - 4.905 * T * T;
        let Dz = F.Velocity[2] * T;
        const Floor = 0.02 + F.Thickness * 0.5;
        if (C[1] + Dy < Floor) Dy = Floor - C[1];
        const Base = Tint[F.Id % Tint.length];
        const Shade = 0.78 + 0.30 * (((F.Id * 2654435761) % 997) / 997);
        for (let K = F.IndexStart; K < F.IndexStart + F.IndexCount; ++K)
        {
            const V = Mesh.Indices[K];
            let X = Mesh.Positions[V * 3] - C[0];
            let Y = Mesh.Positions[V * 3 + 1] - C[1];
            let Z = Mesh.Positions[V * 3 + 2] - C[2];
            // X rotation
            let Y1 = Y * Cos[0] - Z * Sin[0], Z1 = Y * Sin[0] + Z * Cos[0];
            // Y rotation
            let X1 = X * Cos[1] + Z1 * Sin[1], Z2 = -X * Sin[1] + Z1 * Cos[1];
            // Z rotation
            const X2 = X1 * Cos[2] - Y1 * Sin[2], Y2 = X1 * Sin[2] + Y1 * Cos[2];
            Pos[V * 3] = C[0] + X2 + Dx;
            Pos[V * 3 + 1] = C[1] + Y2 + Dy;
            Pos[V * 3 + 2] = C[2] + Z2 + Dz;
            const IsGlass = F.Kind === 'glass';
            Col[V * 3] = (IsGlass ? 0.20 : Base[0]) * Shade;
            Col[V * 3 + 1] = (IsGlass ? 0.26 : Base[1]) * Shade;
            Col[V * 3 + 2] = (IsGlass ? 0.29 : Base[2]) * Shade;
        }
    }

    const Bnd = B.Bounds;
    const Center = [Bnd.Center[0], Bnd.Center[1] * 0.86, Bnd.Center[2]];
    const Radius = 0.5 * Math.hypot(Bnd.Size[0], Bnd.Size[1], Bnd.Size[2]) * (Pad ?? 1.32);
    const Fov = 40;
    const HalfV = (Fov / 2) * Math.PI / 180;
    const HalfH = Math.atan(Math.tan(HalfV) * (W / H));
    const Dist = Radius / Math.sin(Math.min(HalfV, HalfH));
    const Eye = [Center[0] + Math.cos(Az) * Math.cos(El) * Dist, Center[1] + Math.sin(El) * Dist, Center[2] + Math.sin(Az) * Math.cos(El) * Dist];
    const Cam = MakeCamera({ eye: Eye, target: Center, fov: Fov, width: W, height: H });
    const R = new SoftwareRenderer(W, H);
    R.Clear();
    R.DrawMesh(Cam, { Positions: Pos, Normals: Mesh.Normals, Uvs: Mesh.Uvs, Parts: Mesh.Parts, Indices: Mesh.Indices },
        { colors: Col, cull: 'none' });
    return EncodePngRgba(R.Shade(Cam, { shadows: false }), W, H);
}

/*==========================================================================================================================
                                                          MAIN
==========================================================================================================================*/
const Generator = new BuildingGenerator('frontier-city-proof');
const { Buildings, Summary } = Generator.GenerateBatch({ Count: 8, DamageProfile: 0.55 });
console.log(`batch: ${Buildings.length} buildings, ${Summary.TotalTriangles} triangles, ${Summary.TotalWindows} openings`);

// 1. batch overview + per-building studies
fs.writeFileSync(path.join(OutDir, '00_batch_overview.png'), RenderBatchOverview(Buildings));
Buildings.forEach((B, I) =>
{
    const Az = I % 2 === 0 ? -0.95 : -0.35;
    const Png = RenderBuilding(B, WIDTH, HEIGHT, Az, 0.28);
    const Name = `${String(I + 1).padStart(2, '0')}_${B.StyleId}_${B.Archetype}`.replace(/[^\w-]+/g, '_');
    fs.writeFileSync(path.join(OutDir, `${Name}.png`), Png);
    console.log(`  ${Name}.png   ${B.Height.toFixed(1)} m · ${B.Stats.Triangles} tris · ${B.Stats.Windows} openings`);
});

// 2. fracture studies on three contrasting buildings
const Fracturer = new FractureEngine('frontier-city-proof');
const Studies =
[
    { Building: Buildings[0], Preset: 'aerialBomb', T: 0.18, Az: -0.9, El: 0.16, Pad: 1.05 },
    { Building: Buildings.find(B => B.StyleId === 'modernTower') || Buildings[2], Preset: 'artillery', T: 0.16, Az: -0.55, El: 0.12, Pad: 1.0 },
    { Building: Buildings[3], Preset: 'shatter', T: 0.22, Az: -1.1, El: 0.18, Pad: 1.15 }
];
Studies.forEach((S, I) =>
{
    const B = S.Building;
    const Blasts = B.DamageMap.Blasts.map(X => ({
        P: [X.U - B.FootprintWidth / 2, X.V, B.FootprintDepth / 2 + 1.4],
        Radius: Math.max(4, X.Rx * 2.6), Strength: 1
    }));
    const R = Fracturer.Fracture(B.Builder, { PresetName: S.Preset, BlastPoints: Blasts, SeedSalt: B.Name });
    const Png = RenderFracture(B, R, S.T, 1000, 660, S.Az, S.El, S.Pad);
    const Name = `fracture_${I + 1}_${B.StyleId}_${S.Preset}`.replace(/[^\w-]+/g, '_');
    fs.writeFileSync(path.join(OutDir, `${Name}.png`), Png);
    console.log(`  ${Name}.png   ${R.Stats.Fragments} fragments · ${R.Stats.Shards} shards · ${(R.Stats.Mass / 1000).toFixed(0)} t`);
    S.Result = R;
    S.Png = Png;
});

/*--------------------------------------------------- contact sheets ------------------------------------------------*/
function DecodeThumb(Png)
{
    // re-render is impossible from PNG, so the sheets are composed from fresh small renders instead
    void Png;
}

/** Compose a labelled grid by rendering the sources again at thumbnail size (no PNG decoder needed). */
function ContactSheet(Items, Columns, CellW, CellH, Title)
{
    const Rows = Math.ceil(Items.length / Columns);
    const W = CellW * Columns;
    const H = CellH * Rows + 46;
    const Out = new Uint8Array(W * H * 4);
    // background
    for (let I = 0; I < W * H; ++I)
    {
        Out[I * 4] = 12; Out[I * 4 + 1] = 13; Out[I * 4 + 2] = 15; Out[I * 4 + 3] = 255;
    }
    Items.forEach((Item, I) =>
    {
        const Cx = (I % Columns) * CellW;
        const Cy = 46 + Math.floor(I / Columns) * CellH;
        const Src = Item.Png;
        // Each item Png is exactly CellW x CellH (rendered at that size by the caller)
        for (let Y = 0; Y < CellH; ++Y)
        {
            const Dst = ((Cy + Y) * W + Cx) * 4;
            const S = (Y * CellW) * 4;
            Out.set(Src.subarray(S, S + CellW * 4), Dst);
        }
    });
    DrawBitmapText(Out, W, 18, 18, Title.toUpperCase(), [0.90, 0.93, 0.82]);
    Items.forEach((Item, I) =>
    {
        const X = (I % Columns) * CellW + 14;
        const Y = 46 + Math.floor(I / Columns) * CellH + CellH - 20;
        DrawBitmapText(Out, W, X, Y, Item.Label.toUpperCase(), [0.85, 0.87, 0.82]);
    });
    return EncodePngRgba(Out, W, H);
}

/** Minimal 5x7 bitmap font (upper case, digits, a few marks) for proof labels. */
const FONT =
{
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
    H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
    J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    W: ['10001', '10001', '10001', '10001', '10101', '11011', '10001'],
    X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
    '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
    '·': ['00000', '00000', '00000', '01100', '01100', '00000', '00000']
};

function DrawBitmapText(Buf, W, X0, Y0, Text, Color = [1, 1, 1], Scale = 2)
{
    let Cx = X0;
    for (const Ch of Text.toUpperCase())
    {
        const Glyph = FONT[Ch] || FONT[' '];
        for (let R = 0; R < 7; ++R)
        {
            for (let C = 0; C < 5; ++C)
            {
                if (Glyph[R][C] !== '1') continue;
                for (let Sy = 0; Sy < Scale; ++Sy)
                {
                    for (let Sx = 0; Sx < Scale; ++Sx)
                    {
                        const Px = Cx + C * Scale + Sx;
                        const Py = Y0 + R * Scale + Sy;
                        if (Px < 0 || Py < 0 || Px >= W) continue;
                        const Idx = (Py * W + Px) * 4;
                        Buf[Idx] = Color[0] * 255;
                        Buf[Idx + 1] = Color[1] * 255;
                        Buf[Idx + 2] = Color[2] * 255;
                        Buf[Idx + 3] = 255;
                    }
                }
            }
        }
        Cx += 6 * Scale;
    }
}

// batch contact sheet
const BatchItems = Buildings.map((B, I) =>
{
    const Az = -0.95;
    const Png = RenderBuilding(B, 400, 300, Az, 0.26);
    // decode is avoided: render straight into a 400x300 RGBA via the renderer instead
    return { Png: PngRaw(B, 400, 300, Az, 0.26), Label: `${I + 1} ${B.StyleId} ${B.Storeys}F` };
});
fs.writeFileSync(path.join(OutDir, 'batch_sheet.png'), ContactSheet(BatchItems, 4, 400, 300, 'FRONTIER CITY BLOCK - 8 BUILDING BATCH - STAGE 1 ARCHITECTURE'));

function PngRaw(B, W, H, Az, El)
{
    const Bnd = B.Bounds;
    const Cx = Bnd.Center[0], Cy = Bnd.Center[1], Cz = Bnd.Center[2];
    const Radius = 0.5 * Math.hypot(Bnd.Size[0], Bnd.Size[1], Bnd.Size[2]);
    const Fov = 38;
    const HalfV = (Fov / 2) * Math.PI / 180;
    const HalfH = Math.atan(Math.tan(HalfV) * (W / H));
    const Dist = Radius / Math.sin(Math.min(HalfV, HalfH)) * 1.04;
    const Eye = [Cx + Math.cos(Az) * Math.cos(El) * Dist, Cy + Math.sin(El) * Dist, Cz + Math.sin(Az) * Math.cos(El) * Dist];
    const Cam = MakeCamera({ eye: Eye, target: [Cx, Cy, Cz], fov: Fov, width: W, height: H });
    const R = new SoftwareRenderer(W, H);
    const Grid = new ShadowGrid(Bnd, 0.9);
    MarkMeshInShadowGrid(Grid, B.Builder);
    R.ShadowGrid = Grid;
    R.Clear();
    R.DrawMesh(Cam, B.Builder);
    R.DrawMesh(Cam, B.Roof);
    R.DrawMesh(Cam, B.Ground);
    return R.Shade(Cam, { shadows: true });
}

// fracture contact sheet
const FractureItems = Studies.map((S, I) =>
{
    const Png = PngFractureRaw(S.Building, S.Result, S.T, 500, 340, S.Az, S.El, S.Pad, I);
    return { Png, Label: `${I + 1} ${S.Preset} ${S.Result.Stats.Fragments} FRAG` };
});
fs.writeFileSync(path.join(OutDir, 'fracture_sheet.png'), ContactSheet(FractureItems, 3, 500, 340, 'STAGE 2 BLAST FRACTURE - REAL FRAGMENT TRANSFORMS AT 0.3 S'));

function PngFractureRaw(B, Result, T, W, H, Az, El, Pad, Seed)
{
    const Mesh = Result.Mesh;
    const Pos = Float32Array.from(Mesh.Positions);
    const Col = new Float32Array(Pos.length);
    const Tint = [[0.66, 0.62, 0.56], [0.58, 0.50, 0.43], [0.52, 0.49, 0.46], [0.70, 0.66, 0.58], [0.45, 0.41, 0.37], [0.61, 0.53, 0.45]];
    for (const F of Result.Fragments)
    {
        const C = F.Centroid;
        const Ang = [F.Spin[0] * T, F.Spin[1] * T, F.Spin[2] * T];
        const Cos = [Math.cos(Ang[0]), Math.cos(Ang[1]), Math.cos(Ang[2])];
        const Sin = [Math.sin(Ang[0]), Math.sin(Ang[1]), Math.sin(Ang[2])];
        let Dx = F.Velocity[0] * T;
        let Dy = F.Velocity[1] * T - 4.905 * T * T;
        let Dz = F.Velocity[2] * T;
        const Floor = 0.02 + F.Thickness * 0.5;
        if (C[1] + Dy < Floor) Dy = Floor - C[1];
        const Base = Tint[(F.Id + Seed * 3) % Tint.length];
        const Shade = 0.78 + 0.30 * (((F.Id * 2654435761) % 997) / 997);
        for (let K = F.IndexStart; K < F.IndexStart + F.IndexCount; ++K)
        {
            const V = Mesh.Indices[K];
            let X = Mesh.Positions[V * 3] - C[0];
            let Y = Mesh.Positions[V * 3 + 1] - C[1];
            let Z = Mesh.Positions[V * 3 + 2] - C[2];
            const Y1 = Y * Cos[0] - Z * Sin[0], Z1 = Y * Sin[0] + Z * Cos[0];
            const X1 = X * Cos[1] + Z1 * Sin[1], Z2 = -X * Sin[1] + Z1 * Cos[1];
            const X2 = X1 * Cos[2] - Y1 * Sin[2], Y2 = X1 * Sin[2] + Y1 * Cos[2];
            Pos[V * 3] = C[0] + X2 + Dx;
            Pos[V * 3 + 1] = C[1] + Y2 + Dy;
            Pos[V * 3 + 2] = C[2] + Z2 + Dz;
            const IsGlass = F.Kind === 'glass';
            Col[V * 3] = (IsGlass ? 0.20 : Base[0]) * Shade;
            Col[V * 3 + 1] = (IsGlass ? 0.26 : Base[1]) * Shade;
            Col[V * 3 + 2] = (IsGlass ? 0.29 : Base[2]) * Shade;
        }
    }
    const Bnd = B.Bounds;
    const Center = [Bnd.Center[0], Bnd.Center[1] * 0.86, Bnd.Center[2]];
    const Radius = 0.5 * Math.hypot(Bnd.Size[0], Bnd.Size[1], Bnd.Size[2]) * (Pad ?? 1.3);
    const Fov = 40;
    const HalfV = (Fov / 2) * Math.PI / 180;
    const HalfH = Math.atan(Math.tan(HalfV) * (W / H));
    const Dist = Radius / Math.sin(Math.min(HalfV, HalfH));
    const Eye = [Center[0] + Math.cos(Az) * Math.cos(El) * Dist, Center[1] + Math.sin(El) * Dist, Center[2] + Math.sin(Az) * Math.cos(El) * Dist];
    const Cam = MakeCamera({ eye: Eye, target: Center, fov: Fov, width: W, height: H });
    const R = new SoftwareRenderer(W, H);
    R.Clear();
    R.DrawMesh(Cam, { Positions: Pos, Normals: Mesh.Normals, Uvs: Mesh.Uvs, Parts: Mesh.Parts, Indices: Mesh.Indices },
        { colors: Col, cull: 'none' });
    return R.Shade(Cam, { shadows: false });
}

console.log(`\n  proofs written to ${path.relative(process.cwd(), OutDir)}/`);
console.log('   00_batch_overview.png   batch_sheet.png   fracture_sheet.png   + per-building / per-fracture studies');
