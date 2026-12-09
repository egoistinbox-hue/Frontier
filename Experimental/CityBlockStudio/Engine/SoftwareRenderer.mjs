/*==========================================================================================================================================
                                                     SOFTWARERENDERER.MJS
==========================================================================================================================================*/
// A dependency-free, deterministic CPU rasterizer used for *visual verification* of the city
// generator inside the sandbox (no WebGL, no browser, no GPU). It deliberately mimics the
// studio's own material model:
//
//   - procedural material albedo per MeshBuilder.Part bucket (concrete, brick, glazing, metal...)
//   - hemisphere ambient + ACES-ish filmic tonemap
//   - sun with DDA shadow rays against an occupancy grid (real cast shadows on facades)
//   - SSAO-style contact darkening from a coarse depth buffer
//   - height fog tinted by the "burning city" haze colour
//
// It renders Z-buffered triangles with perspective-correct UV interpolation, so the previews it
// produces reflect exactly the geometry the browser will draw.

import
{
    V3Sub, V3Add, V3Mul, V3Cross, V3Norm, V3Dot, V3Len, Clamp, Lerp, SmoothStep
} from './GeometryMath.js';

export const MaterialPalette =
{
    //           albedo (sRGB 0..1)          roughness  metal  translucency
    concrete: { color: [0.52, 0.50, 0.47], rough: 0.92, metal: 0.0 },
    wall:     { color: [0.55, 0.41, 0.34], rough: 0.88, metal: 0.0 },
    stone:    { color: [0.46, 0.44, 0.41], rough: 0.80, metal: 0.0 },
    glass:    { color: [0.13, 0.16, 0.17], rough: 0.08, metal: 0.15 },
    metal:    { color: [0.34, 0.35, 0.36], rough: 0.42, metal: 0.85 },
    roof:     { color: [0.24, 0.24, 0.25], rough: 0.95, metal: 0.0 },
    trim:     { color: [0.62, 0.60, 0.55], rough: 0.85, metal: 0.0 },
    wood:     { color: [0.34, 0.25, 0.17], rough: 0.90, metal: 0.0 },
    asphalt:  { color: [0.16, 0.16, 0.17], rough: 0.97, metal: 0.0 },
    rubble:   { color: [0.20, 0.17, 0.15], rough: 0.99, metal: 0.0 }
};

/*------------------------------------------------------------------------------------------------------------------------
                                                FAST VALUE / DETAIL NOISE
------------------------------------------------------------------------------------------------------------------------*/
const HASH_TABLE = new Uint32Array(4096);
{
    let S = 0x1234567;
    for (let I = 0; I < 4096; ++I)
    {
        S ^= S << 13; S >>>= 0;
        S ^= S >> 17;
        S ^= S << 5; S >>>= 0;
        HASH_TABLE[I] = S;
    }
}
const Hash2 = (X, Y) => HASH_TABLE[((X * 73856093) ^ (Y * 19349663)) & 4095] / 4294967296;

function ValueNoise2(X, Y)
{
    const XI = Math.floor(X), YI = Math.floor(Y);
    const XF = X - XI, YF = Y - YI;
    const U = XF * XF * (3 - 2 * XF), V = YF * YF * (3 - 2 * YF);
    const A = Hash2(XI, YI), B = Hash2(XI + 1, YI), C = Hash2(XI, YI + 1), D = Hash2(XI + 1, YI + 1);
    return Lerp(Lerp(A, B, U), Lerp(C, D, U), V);
}

function Fbm2(X, Y, Octaves = 3)
{
    let Sum = 0, Amp = 0.5, F = 1;
    for (let I = 0; I < Octaves; ++I) { Sum += Amp * ValueNoise2(X * F, Y * F); F *= 2.03; Amp *= 0.5; }
    return Sum;
}

/*==========================================================================================================================
                                                        CAMERA
==========================================================================================================================*/
export function MakeCamera(Options)
{
    const Eye = Options.eye;
    const Target = Options.target ?? [0, Options.eye[1] * 0.5, 0];
    const Up = Options.up ?? [0, 1, 0];
    const Fwd = V3Norm(V3Sub(Target, Eye));
    const Right = V3Norm(V3Cross(Up, Fwd));
    const TrueUp = V3Cross(Fwd, Right);
    const FovY = (Options.fov ?? 42) * Math.PI / 180;
    const TanHalf = Math.tan(FovY / 2);
    const Near = Options.near ?? 0.15;
    return { Eye, Target, Fwd, Right, Up: TrueUp, TanHalf, Near, Width: Options.width ?? 960, Height: Options.height ?? 640, Aspect: (Options.width ?? 960) / (Options.height ?? 640) };
}

function ProjectPoint(Cam, P)
{
    const D = V3Sub(P, Cam.Eye);
    const Z = V3Dot(D, Cam.Fwd);
    if (Z < Cam.Near) return null;
    const X = V3Dot(D, Cam.Right) / (Z * Cam.TanHalf * Cam.Aspect);
    const Y = V3Dot(D, Cam.Up) / (Z * Cam.TanHalf);
    return {
        x: (X * 0.5 + 0.5) * Cam.Width,
        y: (1 - (Y * 0.5 + 0.5)) * Cam.Height,
        z: Z,
        w: 1 / Z
    };
}

/*==========================================================================================================================
                                                 SHADOW OCCUPANCY GRID
==========================================================================================================================*/
export class ShadowGrid
{
    constructor(Bounds, Cell = 0.55)
    {
        this.Cell = Cell;
        this.Min = [Bounds.Min[0] - 4, Math.min(-2, Bounds.Min[1] - 2), Bounds.Min[2] - 4];
        this.Max = [Bounds.Max[0] + 4, Bounds.Max[1] + 4, Bounds.Max[2] + 4];
        this.Nx = Math.max(1, Math.ceil((this.Max[0] - this.Min[0]) / Cell));
        this.Ny = Math.max(1, Math.ceil((this.Max[1] - this.Min[1]) / Cell));
        this.Nz = Math.max(1, Math.ceil((this.Max[2] - this.Min[2]) / Cell));
        this.Grid = new Uint8Array(this.Nx * this.Ny * this.Nz);
    }

    MarkBox(Min, Max)
    {
        const I0 = this.Index(Math.max(Min[0], this.Min[0]), Math.max(Min[1], this.Min[1]), Math.max(Min[2], this.Min[2]));
        const I1 = this.Index(Math.min(Max[0], this.Max[0]), Math.min(Max[1], this.Max[1]), Math.min(Max[2], this.Max[2]));
        if (I1[0] < 0 || I1[1] < 0 || I1[2] < 0 || I0[0] >= this.Nx || I0[1] >= this.Ny || I0[2] >= this.Nz) return;
        for (let Z = Math.max(0, I0[2]); Z <= Math.min(this.Nz - 1, I1[2]); ++Z)
            for (let Y = Math.max(0, I0[1]); Y <= Math.min(this.Ny - 1, I1[1]); ++Y)
                for (let X = Math.max(0, I0[0]); X <= Math.min(this.Nx - 1, I1[0]); ++X)
                    this.Grid[X + this.Nx * (Y + this.Ny * Z)] = 1;
    }

    Index(X, Y, Z)
    {
        return [
            Math.floor((X - this.Min[0]) / this.Cell),
            Math.floor((Y - this.Min[1]) / this.Cell),
            Math.floor((Z - this.Min[2]) / this.Cell)
        ];
    }

    /** Slab-wise DDA against the occupancy grid. Returns true when something blocks the ray. */
    Occluded(Origin, Dir, MaxDist)
    {
        const Step = this.Cell * 0.9;
        let T = this.Cell * 0.8;
        while (T < MaxDist)
        {
            const X = Origin[0] + Dir[0] * T;
            const Y = Origin[1] + Dir[1] * T;
            const Z = Origin[2] + Dir[2] * T;
            if (X < this.Min[0] || Y < this.Min[1] || Z < this.Min[2] || X > this.Max[0] || Y > this.Max[1] || Z > this.Max[2]) return false;
            const I = this.Index(X, Y, Z);
            if (this.Grid[I[0] + this.Nx * (I[1] + this.Ny * I[2])]) return true;
            T += Step;
        }
        return false;
    }

    /** Height of the first occupied voxel column (used for cheap ground contact AO). */
    Sample(X, Y, Z)
    {
        const I = this.Index(X, Y, Z);
        if (I[0] < 0 || I[1] < 0 || I[2] < 0 || I[0] >= this.Nx || I[1] >= this.Ny || I[2] >= this.Nz) return 0;
        return this.Grid[I[0] + this.Nx * (I[1] + this.Ny * I[2])];
    }
}

/*==========================================================================================================================
                                                    PROCEDURAL ALBEDO
==========================================================================================================================*/
function MaterialColor(PartId, U, V, WorldPos, Normal)
{
    const Key = ['concrete', 'wall', 'stone', 'glass', 'metal', 'roof', 'trim', 'wood', 'asphalt', 'rubble'][PartId] || 'concrete';
    const M = MaterialPalette[Key];
    const P = WorldPos;
    let R = M.color[0], G = M.color[1], B = M.color[2];

    if (Key === 'wall')
    {
        // brick coursing: 0.075 m courses, 0.24 m bricks, running bond
        const Vertical = Math.abs(Normal[1]) < 0.7;
        const Along = Math.abs(Normal[0]) > Math.abs(Normal[2]) ? P[2] : P[0];
        const Course = Math.floor(P[1] / 0.085);
        const Offset = (Course % 2) * 0.12;
        const Brick = Math.floor((Along + Offset) / 0.245);
        const H = Hash2(Brick, Course);
        const Mortar = (P[1] % 0.085) < 0.012 || ((Along + Offset) % 0.245) < 0.016;
        R = Mortar ? 0.40 : Lerp(0.34, 0.52, H);
        G = Mortar ? 0.39 : Lerp(0.22, 0.33, H);
        B = Mortar ? 0.37 : Lerp(0.18, 0.26, H);
        // rain streaking / soot on the lower half
        const Streak = Fbm2(Along * 1.7, P[1] * 0.25, 3);
        const Soot = SmoothStep(0.55, 0.15, P[1] / 12) * 0.4 + Streak * 0.18;
        R *= 1 - Soot * 0.55; G *= 1 - Soot * 0.6; B *= 1 - Soot * 0.62;
        if (!Vertical) { R *= 0.9; G *= 0.9; B *= 0.9; }
    }
    else if (Key === 'concrete')
    {
        // cast-in-place: formwork board lines + tie-rod holes + aggregate mottle
        const Mottle = Fbm2(P[0] * 1.3 + P[2] * 1.1, P[1] * 1.6, 4);
        const Board = 0.30;
        const BoardLine = (P[1] % Board) < 0.012 ? 0.82 : 1.0;
        const TieX = Math.abs((P[0] % 0.9)) < 0.02 ? 0.75 : 1.0;
        const TieY = Math.abs((P[1] % 0.9)) < 0.02 ? 0.8 : 1.0;
        const K = (0.82 + Mottle * 0.4) * BoardLine * TieX * TieY;
        R = M.color[0] * K; G = M.color[1] * K; B = M.color[2] * K;
        const Stain = SmoothStep(0.4, 0.75, Fbm2(P[0] * 0.4, (P[1] + 3.1) * 0.22, 2));
        R *= 1 - Stain * 0.22; G *= 1 - Stain * 0.24; B *= 1 - Stain * 0.22;
    }
    else if (Key === 'glass')
    {
        // interior darkness with a sky/gradient reflection and a faint frame grid
        const Sky = SmoothStep(0.2, 0.9, Normal[1] * 0.5 + 0.5);
        R = Lerp(0.055, 0.28, Sky); G = Lerp(0.07, 0.34, Sky); B = Lerp(0.08, 0.40, Sky);
        const Curtain = SmoothStep(0.35, 0.75, Fbm2(U * 1.1, V * 0.35, 2));
        R += Curtain * 0.05; G += Curtain * 0.045; B += Curtain * 0.04;
    }
    else if (Key === 'metal')
    {
        const Grime = Fbm2(P[0] * 2.2, P[2] * 2.2 + P[1] * 0.6, 3);
        const K = 0.7 + Grime * 0.55;
        R *= K; G *= K; B *= K;
        // rust blooms
        const Rust = SmoothStep(0.62, 0.85, Fbm2(P[0] * 3.1 + 11, P[1] * 3.4 + P[2], 3));
        R = Lerp(R, 0.35, Rust); G = Lerp(G, 0.16, Rust); B = Lerp(B, 0.08, Rust);
    }
    else if (Key === 'roof')
    {
        const Gravel = Fbm2(P[0] * 5.5, P[2] * 5.5, 2);
        const K = 0.8 + Gravel * 0.5;
        R *= K; G *= K; B *= K;
    }
    else if (Key === 'trim')
    {
        const Mottle = Fbm2(P[0] * 2.6, P[1] * 2.6 + P[2], 3);
        const K = 0.86 + Mottle * 0.3;
        R *= K; G *= K; B *= K;
        const Dirt = SmoothStep(0.5, 0.9, Fbm2(P[0] * 0.8, P[1] * 0.9, 2));
        R *= 1 - Dirt * 0.2; G *= 1 - Dirt * 0.22; B *= 1 - Dirt * 0.24;
    }
    else if (Key === 'stone')
    {
        const Course = Math.floor(P[1] / 0.36);
        const Along = Math.abs(Normal[0]) > Math.abs(Normal[2]) ? P[2] : P[0];
        const Offset = (Course % 2) * 0.31;
        const H = Hash2(Math.floor((Along + Offset) / 0.62), Course);
        const Joint = (P[1] % 0.36) < 0.014 || ((Along + Offset) % 0.62) < 0.018;
        R = Joint ? 0.33 : Lerp(0.42, 0.58, H);
        G = Joint ? 0.32 : Lerp(0.41, 0.56, H);
        B = Joint ? 0.31 : Lerp(0.39, 0.53, H);
        const Soot = SmoothStep(0.5, 0.9, Fbm2(Along * 1.1, P[1] * 0.9, 2)) * 0.25;
        R *= 1 - Soot; G *= 1 - Soot; B *= 1 - Soot;
    }
    else if (Key === 'wood')
    {
        const Grain = Fbm2(P[0] * 12 + P[2] * 3, P[1] * 1.5, 2);
        const K = 0.7 + Grain * 0.6;
        R *= K; G *= K; B *= K;
    }
    else if (Key === 'rubble')
    {
        const N = Fbm2(P[0] * 4 + P[1] * 3, P[2] * 4, 3);
        const K = 0.55 + N * 0.8;
        R *= K; G *= K; B *= K;
    }
    else if (Key === 'asphalt')
    {
        const N = Fbm2(P[0] * 8, P[2] * 8, 2);
        const K = 0.8 + N * 0.5;
        R *= K; G *= K; B *= K;
    }
    return [R, G, B];
}

/*==========================================================================================================================
                                                       RENDERER
==========================================================================================================================*/
export class SoftwareRenderer
{
    constructor(Width, Height)
    {
        this.Width = Width;
        this.Height = Height;
        this.Color = new Float32Array(Width * Height * 3);
        this.Depth = new Float32Array(Width * Height);
        this.Normal = new Float32Array(Width * Height * 3);
        this.Albedo = new Float32Array(Width * Height * 3);
        this.ShadowGrid = null;
        this.Sun = { dir: V3Norm([-0.70, 0.55, -0.55]), color: [1.0, 0.82, 0.62], intensity: 2.1 };
        this.Sky = { zenith: [0.085, 0.10, 0.145], horizon: [0.30, 0.235, 0.205], ground: [0.10, 0.095, 0.09] };
        this.Fog = { color: [0.24, 0.20, 0.17], density: 0.0042, start: 40 };
        this.Exposure = 1.9;
        this.AmbientBase = 0.13;
        this.AmbientSky = 0.34;
        this.Haze = 0.0;
        this.ShadowSamples = 1;
        this.SsaoStrength = 0.55;
    }

    Clear()
    {
        this.Color.fill(0);
        this.Depth.fill(Infinity);
        this.Normal.fill(0);
        this.Albedo.fill(0);
    }

    /**
     * Rasterize a MeshBuilder.
     *  Options: { transform: 4x4, emissive: bool, tint: [r,g,b], cull: 'back'|'none' }
     */
    DrawMesh(Cam, Builder, Options = {})
    {
        const M = Options.transform || null;
        const Pos = Builder.Positions;
        const Ind = Builder.Indices;
        const Nrm = Builder.Normals;
        const Uvs = Builder.Uvs;
        const Parts = Builder.Parts;
        const Colors = Options.colors || null;
        const VertCount = Pos.length / 3;
        const Screen = new Float32Array(VertCount * 4);
        const ViewZ = new Float32Array(VertCount);
        const WorldP = new Float32Array(VertCount * 3);
        const WorldN = new Float32Array(VertCount * 3);

        for (let I = 0; I < VertCount; ++I)
        {
            let X = Pos[I * 3], Y = Pos[I * 3 + 1], Z = Pos[I * 3 + 2];
            let Nx = Nrm[I * 3], Ny = Nrm[I * 3 + 1], Nz = Nrm[I * 3 + 2];
            if (M)
            {
                const TX = M[0] * X + M[4] * Y + M[8] * Z + M[12];
                const TY = M[1] * X + M[5] * Y + M[9] * Z + M[13];
                const TZ = M[2] * X + M[6] * Y + M[10] * Z + M[14];
                X = TX; Y = TY; Z = TZ;
                const QX = M[0] * Nx + M[4] * Ny + M[8] * Nz;
                const QY = M[1] * Nx + M[5] * Ny + M[9] * Nz;
                const QZ = M[2] * Nx + M[6] * Ny + M[10] * Nz;
                const L = Math.hypot(QX, QY, QZ) || 1;
                Nx = QX / L; Ny = QY / L; Nz = QZ / L;
            }
            WorldP[I * 3] = X; WorldP[I * 3 + 1] = Y; WorldP[I * 3 + 2] = Z;
            WorldN[I * 3] = Nx; WorldN[I * 3 + 1] = Ny; WorldN[I * 3 + 2] = Nz;
            const P = ProjectPoint(Cam, [X, Y, Z]);
            if (!P) { Screen[I * 4] = NaN; continue; }
            Screen[I * 4] = P.x; Screen[I * 4 + 1] = P.y; Screen[I * 4 + 2] = P.z; Screen[I * 4 + 3] = P.w;
            ViewZ[I] = P.z;
        }

        for (let T = 0; T < Ind.length; T += 3)
        {
            const Ia = Ind[T], Ib = Ind[T + 1], Ic = Ind[T + 2];
            if (Number.isNaN(Screen[Ia * 4]) || Number.isNaN(Screen[Ib * 4]) || Number.isNaN(Screen[Ic * 4])) continue;
            const Ax = Screen[Ia * 4], Ay = Screen[Ia * 4 + 1], Aw = Screen[Ia * 4 + 3];
            const Bx = Screen[Ib * 4], By = Screen[Ib * 4 + 1], Bw = Screen[Ib * 4 + 3];
            const Cx = Screen[Ic * 4], Cy = Screen[Ic * 4 + 1], Cw = Screen[Ic * 4 + 3];

            const Area = (Bx - Ax) * (Cy - Ay) - (By - Ay) * (Cx - Ax);
            if (Math.abs(Area) < 1e-9) continue;
            const Cull = Options.cull ?? 'back';
            if (Cull === 'back' && Area >= 0) continue;

            const MinX = Math.max(0, Math.floor(Math.min(Ax, Bx, Cx)));
            const MaxX = Math.min(this.Width - 1, Math.ceil(Math.max(Ax, Bx, Cx)));
            const MinY = Math.max(0, Math.floor(Math.min(Ay, By, Cy)));
            const MaxY = Math.min(this.Height - 1, Math.ceil(Math.max(Ay, By, Cy)));
            if (MinX > MaxX || MinY > MaxY) continue;

            const Inv = 1 / Area;
            const Part = Parts[T] ?? 0;
            for (let Y = MinY; Y <= MaxY; ++Y)
            {
                const Py = Y + 0.5;
                for (let X = MinX; X <= MaxX; ++X)
                {
                    const Px = X + 0.5;
                    const W0 = ((Bx - Px) * (Cy - Py) - (By - Py) * (Cx - Px)) * Inv;
                    const W1 = ((Cx - Px) * (Ay - Py) - (Cy - Py) * (Ax - Px)) * Inv;
                    const W2 = 1 - W0 - W1;
                    if (W0 < 0 || W1 < 0 || W2 < 0) continue;
                    const Wz = W0 * Aw + W1 * Bw + W2 * Cw;
                    const Z = 1 / Wz;
                    const Idx = Y * this.Width + X;
                    if (Z >= this.Depth[Idx]) continue;
                    this.Depth[Idx] = Z;
                    // interpolate world position + normal + uv
                    const Wpx = (W0 * WorldP[Ia * 3] * Aw + W1 * WorldP[Ib * 3] * Bw + W2 * WorldP[Ic * 3] * Cw) * Z;
                    const Wpy = (W0 * WorldP[Ia * 3 + 1] * Aw + W1 * WorldP[Ib * 3 + 1] * Bw + W2 * WorldP[Ic * 3 + 1] * Cw) * Z;
                    const Wpz = (W0 * WorldP[Ia * 3 + 2] * Aw + W1 * WorldP[Ib * 3 + 2] * Bw + W2 * WorldP[Ic * 3 + 2] * Cw) * Z;
                    let Nx = (W0 * WorldN[Ia * 3] * Aw + W1 * WorldN[Ib * 3] * Bw + W2 * WorldN[Ic * 3] * Cw) * Z;
                    let Ny = (W0 * WorldN[Ia * 3 + 1] * Aw + W1 * WorldN[Ib * 3 + 1] * Bw + W2 * WorldN[Ic * 3 + 1] * Cw) * Z;
                    let Nz = (W0 * WorldN[Ia * 3 + 2] * Aw + W1 * WorldN[Ib * 3 + 2] * Bw + W2 * WorldN[Ic * 3 + 2] * Cw) * Z;
                    const NL = Math.hypot(Nx, Ny, Nz) || 1;
                    Nx /= NL; Ny /= NL; Nz /= NL;
                    const U = (W0 * Uvs[Ia * 2] * Aw + W1 * Uvs[Ib * 2] * Bw + W2 * Uvs[Ic * 2] * Cw) * Z;
                    const V = (W0 * Uvs[Ia * 2 + 1] * Aw + W1 * Uvs[Ib * 2 + 1] * Bw + W2 * Uvs[Ic * 2 + 1] * Cw) * Z;
                    const Col = Colors
                        ? [Colors[Ia * 3] * 0.55 + Colors[Ib * 3] * 0.25 + Colors[Ic * 3] * 0.20,
                           Colors[Ia * 3 + 1] * 0.55 + Colors[Ib * 3 + 1] * 0.25 + Colors[Ic * 3 + 1] * 0.20,
                           Colors[Ia * 3 + 2] * 0.55 + Colors[Ib * 3 + 2] * 0.25 + Colors[Ic * 3 + 2] * 0.20]
                        : MaterialColor(Part, U, V, [Wpx, Wpy, Wpz], [Nx, Ny, Nz]);
                    this.Albedo[Idx * 3] = Col[0];
                    this.Albedo[Idx * 3 + 1] = Col[1];
                    this.Albedo[Idx * 3 + 2] = Col[2];
                    this.Normal[Idx * 3] = Nx;
                    this.Normal[Idx * 3 + 1] = Ny;
                    this.Normal[Idx * 3 + 2] = Nz;
                }
            }
        }
    }

    /** Full deferred shading pass: sky + sun + shadow + AO + fog + tonemap. */
    Shade(Cam, Options = {})
    {
        const Out = new Uint8Array(this.Width * this.Height * 4);
        const SunDir = this.Sun.dir;
        const SunI = this.Sun.intensity;
        const Sky = this.Sky;
        const Fog = this.Fog;
        const ShadowSamples = Options.shadows === false ? 0 : this.ShadowSamples;

        for (let Y = 0; Y < this.Height; ++Y)
        {
            for (let X = 0; X < this.Width; ++X)
            {
                const Idx = Y * this.Width + X;
                const Z = this.Depth[Idx];
                let R, G, B;
                if (!isFinite(Z))
                {
                    // background: sky gradient + smog haze
                    const T = Y / this.Height;
                    const Horizon = 0.55;
                    const K = Clamp((T - 0.35) / 0.6, 0, 1);
                    R = Lerp(Sky.zenith[0], Sky.horizon[0], K);
                    G = Lerp(Sky.zenith[1], Sky.horizon[1], K);
                    B = Lerp(Sky.zenith[2], Sky.horizon[2], K);
                    // low cloud / smoke band
                    const Cloud = Fbm2(X * 0.004 + 3.1, Y * 0.006, 3);
                    R += Cloud * 0.06 * (1 - K * 0.5); G += Cloud * 0.05 * (1 - K * 0.5); B += Cloud * 0.04;
                    void Horizon;
                }
                else
                {
                    let Nx = this.Normal[Idx * 3], Ny = this.Normal[Idx * 3 + 1], Nz = this.Normal[Idx * 3 + 2];
                    if (Nx === 0 && Ny === 0 && Nz === 0) { const P = ProjectPoint(Cam, Cam.Eye); void P; }
                    if (Nx === 0 && Ny === 0 && Nz === 0) { Nx = -Cam.Fwd[0]; Ny = -Cam.Fwd[1]; Nz = -Cam.Fwd[2]; }
                    // reconstruct world position from depth along the ray
                    const NdcX = (X / this.Width) * 2 - 1;
                    const NdcY = 1 - (Y / this.Height) * 2;
                    const DirX = Cam.Fwd[0] + Cam.Right[0] * NdcX * Cam.TanHalf * Cam.Aspect + Cam.Up[0] * NdcY * Cam.TanHalf;
                    const DirY = Cam.Fwd[1] + Cam.Right[1] * NdcX * Cam.TanHalf * Cam.Aspect + Cam.Up[1] * NdcY * Cam.TanHalf;
                    const DirZ = Cam.Fwd[2] + Cam.Right[2] * NdcX * Cam.TanHalf * Cam.Aspect + Cam.Up[2] * NdcY * Cam.TanHalf;
                    const DL = Math.hypot(DirX, DirY, DirZ) || 1;
                    const Wx = Cam.Eye[0] + (DirX / DL) * Z;
                    const Wy = Cam.Eye[1] + (DirY / DL) * Z;
                    const Wz = Cam.Eye[2] + (DirZ / DL) * Z;

                    // The palette is authored in sRGB-ish perceptual values; shading happens in linear.
                    let Ar = Math.pow(Clamp(this.Albedo[Idx * 3], 0, 1), 2.2);
                    let Ag = Math.pow(Clamp(this.Albedo[Idx * 3 + 1], 0, 1), 2.2);
                    let Ab = Math.pow(Clamp(this.Albedo[Idx * 3 + 2], 0, 1), 2.2);

                    const NdotL = Math.max(0, Nx * SunDir[0] + Ny * SunDir[1] + Nz * SunDir[2]);
                    let Shadow = 1;
                    if (ShadowSamples > 0 && this.ShadowGrid && NdotL > 0.001)
                    {
                        const Origin = [Wx + Nx * 0.06, Wy + Ny * 0.06, Wz + Nz * 0.06];
                        if (this.ShadowGrid.Occluded(Origin, SunDir, 90)) Shadow = 0.06;
                    }
                    // hemisphere ambient with a warm bounce from the ground
                    const SkyAmb = Clamp(Ny * 0.5 + 0.5, 0, 1);
                    const GroundBounce = Clamp(-Ny * 0.5 + 0.5, 0, 1) * 0.055;
                    const AmbR = this.AmbientBase + 0.30 * this.AmbientSky * SkyAmb;
                    const AmbG = this.AmbientBase * 1.05 + 0.32 * this.AmbientSky * SkyAmb;
                    const AmbB = this.AmbientBase * 1.25 + 0.38 * this.AmbientSky * SkyAmb;

                    R = Ar * (SunI * NdotL * Shadow * this.Sun.color[0] + AmbR + GroundBounce);
                    G = Ag * (SunI * NdotL * Shadow * this.Sun.color[1] + AmbG + GroundBounce);
                    B = Ab * (SunI * NdotL * Shadow * this.Sun.color[2] + AmbB + GroundBounce);

                    // cheap contact AO from the occupancy grid (a few upward samples)
                    if (this.ShadowGrid && this.SsaoStrength > 0)
                    {
                        let Occ = 0;
                        const R0 = 0.6;
                        for (const Off of [[R0, 0.25, 0], [-R0, 0.25, 0], [0, 0.25, R0], [0, 0.25, -R0], [0, 0.8, 0]])
                        {
                            if (this.ShadowGrid.Sample(Wx + Off[0] + Nx * 0.05, Wy + Off[1] + Ny * 0.05, Wz + Off[2] + Nz * 0.05)) Occ += 1;
                        }
                        const Ao = 1 - (Occ / 5) * this.SsaoStrength;
                        R *= Ao; G *= Ao; B *= Ao;
                    }

                    // distance fog + smoke tint
                    const Dist = Math.max(0, Z - Fog.start);
                    const FogAmt = 1 - Math.exp(-Dist * Fog.density);
                    R = Lerp(R, Fog.color[0] * (0.7 + 0.3 * Ny), FogAmt);
                    G = Lerp(G, Fog.color[1] * (0.7 + 0.3 * Ny), FogAmt);
                    B = Lerp(B, Fog.color[2] * (0.7 + 0.3 * Ny), FogAmt);
                }

                // exposure + filmic tonemap + gamma
                R *= this.Exposure; G *= this.Exposure; B *= this.Exposure;
                R = (R * (2.51 * R + 0.03)) / (R * (2.43 * R + 0.59) + 0.14);
                G = (G * (2.51 * G + 0.03)) / (G * (2.43 * G + 0.59) + 0.14);
                B = (B * (2.51 * B + 0.03)) / (B * (2.43 * B + 0.59) + 0.14);
                Out[Idx * 4] = Math.min(255, Math.pow(Clamp(R, 0, 1), 1 / 2.2) * 255);
                Out[Idx * 4 + 1] = Math.min(255, Math.pow(Clamp(G, 0, 1), 1 / 2.2) * 255);
                Out[Idx * 4 + 2] = Math.min(255, Math.pow(Clamp(B, 0, 1), 1 / 2.2) * 255);
                Out[Idx * 4 + 3] = 255;
            }
        }
        return Out;
    }
}

/*------------------------------------------------------------------------------------------------------------------------
                                        MINIMAL PNG WRITER (no dependencies)
------------------------------------------------------------------------------------------------------------------------*/
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let N = 0; N < 256; ++N)
{
    let C = N;
    for (let K = 0; K < 8; ++K) C = (C & 1) ? (0xedb88320 ^ (C >>> 1)) : (C >>> 1);
    CRC_TABLE[N] = C >>> 0;
}
function Crc32(Buf)
{
    let C = 0xffffffff;
    for (let I = 0; I < Buf.length; ++I) C = CRC_TABLE[(C ^ Buf[I]) & 0xff] ^ (C >>> 8);
    return (C ^ 0xffffffff) >>> 0;
}
function Chunk(Type, Data)
{
    const Len = Data.length;
    const Out = Buffer.alloc(12 + Len);
    Out.writeUInt32BE(Len, 0);
    Out.write(Type, 4, 4, 'ascii');
    Data.copy(Out, 8);
    Out.writeUInt32BE(Crc32(Out.subarray(4, 8 + Len)), 8 + Len);
    return Out;
}

export function EncodePngRgba(Rgba, Width, Height)
{
    const Stride = Width * 4;
    const Raw = Buffer.alloc((Stride + 1) * Height);
    for (let Y = 0; Y < Height; ++Y)
    {
        Raw[Y * (Stride + 1)] = 0;
        Buffer.from(Rgba.buffer, Rgba.byteOffset + Y * Stride, Stride).copy(Raw, Y * (Stride + 1) + 1);
    }
    const Ihdr = Buffer.alloc(13);
    Ihdr.writeUInt32BE(Width, 0);
    Ihdr.writeUInt32BE(Height, 4);
    Ihdr[8] = 8;
    Ihdr[9] = 6;
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        Chunk('IHDR', Ihdr),
        Chunk('IDAT', zlib.deflateSync(Raw, { level: 6 })),
        Chunk('IEND', Buffer.alloc(0))
    ]);
}

/*------------------------------------------------------------------------------------------------------------------------
                                        SHADOW GRID FROM A BUILDER'S TRIANGLES
------------------------------------------------------------------------------------------------------------------------*/
/** Voxelize a mesh into a shadow grid using triangle bounding boxes (fast, slightly conservative). */
export function MarkMeshInShadowGrid(Grid, Builder, Transform = null)
{
    const P = Builder.Positions;
    for (let T = 0; T < Builder.Indices.length; T += 3)
    {
        const Ia = Builder.Indices[T] * 3, Ib = Builder.Indices[T + 1] * 3, Ic = Builder.Indices[T + 2] * 3;
        const Min = [Infinity, Infinity, Infinity], Max = [-Infinity, -Infinity, -Infinity];
        for (const I of [Ia, Ib, Ic])
        {
            let X = P[I], Y = P[I + 1], Z = P[I + 2];
            if (Transform)
            {
                const TX = Transform[0] * X + Transform[4] * Y + Transform[8] * Z + Transform[12];
                const TY = Transform[1] * X + Transform[5] * Y + Transform[9] * Z + Transform[13];
                const TZ = Transform[2] * X + Transform[6] * Y + Transform[10] * Z + Transform[14];
                X = TX; Y = TY; Z = TZ;
            }
            Min[0] = Math.min(Min[0], X); Min[1] = Math.min(Min[1], Y); Min[2] = Math.min(Min[2], Z);
            Max[0] = Math.max(Max[0], X); Max[1] = Math.max(Max[1], Y); Max[2] = Math.max(Max[2], Z);
        }
        Grid.MarkBox(Min, Max);
    }
}
