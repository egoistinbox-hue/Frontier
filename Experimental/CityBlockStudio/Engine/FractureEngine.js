/*==========================================================================================================================================
                                                     FRACTUREENGINE.JS
==========================================================================================================================================*/
// Island-aware, blast-driven fragmentation of generated buildings.
//
// The city generator emits each element (a wall course, a sill, a balcony rail, a roof unit, a
// column) as its own closed-ish shell. A naive Voronoi split of the merged building would cut
// across unrelated parts and produce floating cheese-slices, so the pipeline is:
//
//   1. WELD + UNION-FIND  — group triangles that share welded vertices into connected islands.
//   2. ISLAND SPLITTING    — very large islands (continuous wall runs, floor plates) are diced
//                            into blocks so the Voronoi cells stay chunky rather than spanning
//                            the whole elevation.
//   3. SEEDING             — seeds are surface-sampled inside each block, biased toward the blast
//                            epicentres, with a stratification pass so cell sizes stay even.
//   4. ASSIGNMENT          — every triangle joins its nearest seed (true 3D Voronoi on the
//                            surface), then cells are relaxed twice (move seeds to their cell's
//                            centroid) for the irregular-but-even cell statistics real spall has.
//   5. SHATTERING          — glass and thin metal do not produce Voronoi chunks; they explode into
//                            shard triangles with high initial velocity.
//   6. MEASUREMENT         — volume, surface area, material mix, inertia, blast impulse/velocity,
//                            ballistic landing footprint, all stored per fragment so the studio can
//                            run physics previews and dump them to the game.
//
// Deterministic: identical seed -> identical fragments, so proofs and exported data agree.

import { SeededRandom, Clamp, Lerp, HashString, V3Sub, V3Add, V3Mul, V3Norm, V3Dot, V3Len } from './GeometryMath.js';
import { Part } from './MeshBuilder.js';

/*==========================================================================================================================
                                              WELDING & CONNECTED ISLANDS
==========================================================================================================================*/
class UnionFind
{
    constructor(N)
    {
        this.Parent = new Int32Array(N);
        for (let I = 0; I < N; ++I) this.Parent[I] = I;
        this.Rank = new Uint8Array(N);
    }

    Find(A)
    {
        let Root = A;
        while (this.Parent[Root] !== Root) Root = this.Parent[Root];
        while (this.Parent[A] !== Root) { const Next = this.Parent[A]; this.Parent[A] = Root; A = Next; }
        return Root;
    }

    Union(A, B)
    {
        let RA = this.Find(A), RB = this.Find(B);
        if (RA === RB) return;
        if (this.Rank[RA] < this.Rank[RB]) { const T = RA; RA = RB; RB = T; }
        this.Parent[RB] = RA;
        if (this.Rank[RA] === this.Rank[RB]) this.Rank[RA]++;
    }
}

/** Weld vertices on a fixed quantum and return a representative id per vertex. */
function WeldVertices(Positions, Quantum = 1e-3)
{
    const Count = Positions.length / 3;
    const WeldMap = new Map();
    const Representative = new Int32Array(Count);
    const RepresentativePos = [];
    let Next = 0;
    const Inv = 1 / Quantum;
    for (let I = 0; I < Count; ++I)
    {
        const X = Math.round(Positions[I * 3] * Inv);
        const Y = Math.round(Positions[I * 3 + 1] * Inv);
        const Z = Math.round(Positions[I * 3 + 2] * Inv);
        const Key = `${X},${Y},${Z}`;
        let Id = WeldMap.get(Key);
        if (Id === undefined)
        {
            Id = Next++;
            WeldMap.set(Key, Id);
            RepresentativePos.push([X / Inv, Y / Inv, Z / Inv]);
        }
        Representative[I] = Id;
    }
    return { Representative, RepresentativePos, Count: Next };
}

/**
 * Connected islands of a mesh.
 * Returns { Labels: Int32Array(triangleCount), IslandCount, Islands: [{ TriangleCount, Bounds, Area }] }
 */
export function ComputeConnectedIslands(Builder, Quantum = 1e-3)
{
    const Indices = Builder.Indices;
    const TriCount = Indices.length / 3;
    const { Representative, Count } = WeldVertices(Builder.Positions, Quantum);
    const Uf = new UnionFind(TriCount);
    const FirstTriAtVertex = new Map();
    for (let T = 0; T < TriCount; ++T)
    {
        for (let K = 0; K < 3; ++K)
        {
            const V = Representative[Indices[T * 3 + K]];
            const Other = FirstTriAtVertex.get(V);
            if (Other === undefined) FirstTriAtVertex.set(V, T);
            else Uf.Union(Other, T);
        }
    }
    const RootToLabel = new Map();
    const Labels = new Int32Array(TriCount);
    const Islands = [];
    for (let T = 0; T < TriCount; ++T)
    {
        const Root = Uf.Find(T);
        let Label = RootToLabel.get(Root);
        if (Label === undefined)
        {
            Label = Islands.length;
            RootToLabel.set(Root, Label);
            Islands.push({ TriangleCount: 0, Min: [Infinity, Infinity, Infinity], Max: [-Infinity, -Infinity, -Infinity], Area: 0 });
        }
        Labels[T] = Label;
        const Info = Islands[Label];
        Info.TriangleCount++;
        for (let K = 0; K < 3; ++K)
        {
            const I = Indices[T * 3 + K];
            const X = Builder.Positions[I * 3], Y = Builder.Positions[I * 3 + 1], Z = Builder.Positions[I * 3 + 2];
            Info.Min[0] = Math.min(Info.Min[0], X); Info.Min[1] = Math.min(Info.Min[1], Y); Info.Min[2] = Math.min(Info.Min[2], Z);
            Info.Max[0] = Math.max(Info.Max[0], X); Info.Max[1] = Math.max(Info.Max[1], Y); Info.Max[2] = Math.max(Info.Max[2], Z);
        }
    }
    void Count;
    return { Labels, IslandCount: Islands.length, Islands };
}

/** Subdivide any island larger than `MaxTriangles` into spatial blocks (grid on centroid). */
function SplitLargeIslands(Builder, Labels, Islands, MaxTriangles)
{
    const TriCount = Labels.length;
    const BlockOf = new Int32Array(TriCount);
    let BlockCount = 0;
    const IslandBlocks = new Map();   // island -> block base
    for (let I = 0; I < Islands.length; ++I)
    {
        const Info = Islands[I];
        const Cells = Math.max(1, Math.ceil(Info.TriangleCount / MaxTriangles));
        const Base = BlockCount;
        IslandBlocks.set(I, Base);
        BlockCount += Cells;
        const Size = [
            Math.max(0.001, Info.Max[0] - Info.Min[0]),
            Math.max(0.001, Info.Max[1] - Info.Min[1]),
            Math.max(0.001, Info.Max[2] - Info.Min[2])
        ];
        const Nx = Math.max(1, Math.round(Math.cbrt(Cells * (Size[0] / Math.max(Size[1], Size[2]))) || 1));
        const Ny = Math.max(1, Math.round(Math.cbrt(Cells * (Size[1] / Math.max(Size[0], Size[2]))) || 1));
        const Nz = Math.max(1, Math.max(1, Math.ceil(Cells / Math.max(1, Nx * Ny))));
        for (let T = 0; T < TriCount; ++T)
        {
            if (Labels[T] !== I) continue;
            const Cx = (Builder.Positions[Builder.Indices[T * 3] * 3] + Builder.Positions[Builder.Indices[T * 3 + 1] * 3] + Builder.Positions[Builder.Indices[T * 3 + 2] * 3]) / 3;
            const Cy = (Builder.Positions[Builder.Indices[T * 3] * 3 + 1] + Builder.Positions[Builder.Indices[T * 3 + 1] * 3 + 1] + Builder.Positions[Builder.Indices[T * 3 + 2] * 3 + 1]) / 3;
            const Cz = (Builder.Positions[Builder.Indices[T * 3] * 3 + 2] + Builder.Positions[Builder.Indices[T * 3 + 1] * 3 + 2] + Builder.Positions[Builder.Indices[T * 3 + 2] * 3 + 2]) / 3;
            const Ix = Clamp(Math.floor(((Cx - Info.Min[0]) / Size[0]) * Nx), 0, Nx - 1);
            const Iy = Clamp(Math.floor(((Cy - Info.Min[1]) / Size[1]) * Ny), 0, Ny - 1);
            const Iz = Clamp(Math.floor(((Cz - Info.Min[2]) / Size[2]) * Nz), 0, Nz - 1);
            BlockOf[T] = Base + (Ix + Iy * Nx + Iz * Nx * Ny) % Cells;
        }
    }
    return { BlockOf, BlockCount };
}

/*==========================================================================================================================
                                                     FRACTURE ENGINE
==========================================================================================================================*/

/*==========================================================================================================================
                                          ADAPTIVE SUBDIVISION (PRE-FRACTURE)
==========================================================================================================================*/
/**
 * Longest-edge bisection of every oversized triangle.
 *
 * Wall caps, floor plates and slab gables are authored as a handful of enormous triangles. Feeding
 * those straight into a Voronoi splitter produces fragments the size of a whole elevation, so the
 * fracture input is first subdivided until no edge exceeds `MaxEdge` (~1.6 m). Barycentric
 * interpolation keeps normals, UVs and material tags intact, so the subdivided mesh is visually
 * identical to the render mesh and can be used for both the fragment previews and the export.
 */
export function PrepareFractureMesh(Builder, MaxEdge = 1.6, MaxDepth = 9, MaxArea = 3.2, MaxTriangles = 900000)
{
    const Src = {
        Positions: Builder.Positions, Normals: Builder.Normals, Uvs: Builder.Uvs,
        Parts: Builder.Parts, Indices: Builder.Indices
    };
    const Out = { Positions: [], Normals: [], Uvs: [], Parts: [], Indices: [], Name: Builder.Name };
    const MaxEdgeSq = MaxEdge * MaxEdge;

    const PushVertex = (A, B, T, U, W, Normal, Uv, PartId) =>
    {
        // barycentric blend of the parent triangle's vertex attributes
        const X = A[0] * U + B[0] * T + (A[0] + W) * 0;
        void X;
        const Px = A[0] * U + B[0] * T + A[0] * 0;
        void Px;
        return 0;
    };
    void PushVertex;

    const Emit = (P0, P1, P2, N0, N1, N2, U0, U1, U2, PartId, Depth) =>
    {
        const E0 = DistSq(P0, P1), E1 = DistSq(P1, P2), E2 = DistSq(P2, P0);
        // Split long edges *and* fat slivers: wall caps and slab gables are authored as huge skinny
        // triangles whose edges survive longest-edge bisection for many levels, and a 20 m shard is
        // exactly the artefact this subdivision exists to prevent.
        const Area = TriAreaSq(P0, P1, P2);
        const TooBig = Math.max(E0, E1, E2) > MaxEdgeSq || Area > MaxArea * MaxArea;
        if (Depth < MaxDepth && TooBig && Out.Indices.length / 3 < MaxTriangles)
        {
            // bisect the longest edge
            if (E0 >= E1 && E0 >= E2)
            {
                const Pm = Mid(P0, P1), Nm = Mid(N0, N1), Um = Mid(U0, U1);
                Emit(P0, Pm, P2, N0, Nm, N2, U0, Um, U2, PartId, Depth + 1);
                Emit(Pm, P1, P2, Nm, N1, N2, Um, U1, U2, PartId, Depth + 1);
            }
            else if (E1 >= E2)
            {
                const Pm = Mid(P1, P2), Nm = Mid(N1, N2), Um = Mid(U1, U2);
                Emit(P0, P1, Pm, N0, N1, Nm, U0, U1, Um, PartId, Depth + 1);
                Emit(P0, Pm, P2, N0, Nm, N2, U0, Um, U2, PartId, Depth + 1);
            }
            else
            {
                const Pm = Mid(P2, P0), Nm = Mid(N2, N0), Um = Mid(U2, U0);
                Emit(P0, P1, Pm, N0, N1, Nm, U0, U1, Um, PartId, Depth + 1);
                Emit(Pm, P1, P2, Nm, N1, N2, Um, U1, U2, PartId, Depth + 1);
            }
            return;
        }
        const Base = Out.Positions.length / 3;
        for (const [P, N, Uv] of [[P0, N0, U0], [P1, N1, U1], [P2, N2, U2]])
        {
            Out.Positions.push(P[0], P[1], P[2]);
            Out.Normals.push(N[0], N[1], N[2]);
            Out.Uvs.push(Uv[0], Uv[1]);
            Out.Parts.push(PartId);
        }
        Out.Indices.push(Base, Base + 1, Base + 2);
    };

    for (let T = 0; T < Src.Indices.length / 3; ++T)
    {
        const IA = Src.Indices[T * 3], IB = Src.Indices[T * 3 + 1], IC = Src.Indices[T * 3 + 2];
        Emit(
            [Src.Positions[IA * 3], Src.Positions[IA * 3 + 1], Src.Positions[IA * 3 + 2]],
            [Src.Positions[IB * 3], Src.Positions[IB * 3 + 1], Src.Positions[IB * 3 + 2]],
            [Src.Positions[IC * 3], Src.Positions[IC * 3 + 1], Src.Positions[IC * 3 + 2]],
            [Src.Normals[IA * 3], Src.Normals[IA * 3 + 1], Src.Normals[IA * 3 + 2]],
            [Src.Normals[IB * 3], Src.Normals[IB * 3 + 1], Src.Normals[IB * 3 + 2]],
            [Src.Normals[IC * 3], Src.Normals[IC * 3 + 1], Src.Normals[IC * 3 + 2]],
            [Src.Uvs[IA * 2], Src.Uvs[IA * 2 + 1]],
            [Src.Uvs[IB * 2], Src.Uvs[IB * 2 + 1]],
            [Src.Uvs[IC * 2], Src.Uvs[IC * 2 + 1]],
            Src.Parts ? Src.Parts[IA] : 0, 0);
    }
    return Out;
}

const DistSq = (A, B) => (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2;
const TriAreaSq = (A, B, C) =>
{
    const Ux = B[0] - A[0], Uy = B[1] - A[1], Uz = B[2] - A[2];
    const Vx = C[0] - A[0], Vy = C[1] - A[1], Vz = C[2] - A[2];
    const Nx = Uy * Vz - Uz * Vy, Ny = Uz * Vx - Ux * Vz, Nz = Ux * Vy - Uy * Vx;
    return Math.hypot(Nx, Ny, Nz) * 0.5;
};
const Mid = (A, B) => [(A[0] + B[0]) * 0.5, (A[1] + B[1]) * 0.5, (A[2] + B[2]) * 0.5];

export const FracturePresets =
{
    // chunkVolume is the average solid volume of one fragment, so bigger numbers = fewer, chunkier
    // slabs (what a wall actually breaks into) and smaller numbers = pulverised dust.
    artillery:  { label: 'Artillery near-miss', chunkVolume: 5.5, shardRadius: 16, impulse: 9.5, lift: 0.55, spin: 1.0, seedBias: 0.55, maxChunks: 260 },
    aerialBomb: { label: 'Aerial bomb (500 kg)', chunkVolume: 3.2, shardRadius: 26, impulse: 14.0, lift: 0.95, spin: 1.5, seedBias: 0.7, maxChunks: 380 },
    demolition: { label: 'Controlled demolition', chunkVolume: 9.5, shardRadius: 8, impulse: 3.0, lift: 0.20, spin: 0.45, seedBias: 0.05, maxChunks: 190 },
    shear:      { label: 'Shear / progressive collapse', chunkVolume: 6.5, shardRadius: 11, impulse: 4.2, lift: 0.30, spin: 0.65, seedBias: 0.2, maxChunks: 240 },
    shatter:    { label: 'Catastrophic shatter', chunkVolume: 1.9, shardRadius: 34, impulse: 18.0, lift: 1.3, spin: 2.1, seedBias: 0.45, maxChunks: 520 }
};

/** Per-material effective wall thickness (m) used to estimate solid volume from surface area. */
const PartThickness = [0.32, 0.28, 0.30, 0.012, 0.045, 0.14, 0.09, 0.05, 0.10, 0.22];
const PartDensity = [2350, 1950, 2650, 2500, 7850, 1200, 2200, 650, 1400, 1800];

export class FractureEngine
{
    constructor(Seed = 'frontier-fracture')
    {
        this.Seed = Seed;
        this.MaxChunks = 700;
        this.MaxIslandTriangles = 3600;
    }

    /**
     * Fracture one mesh.
     *  Builder  : MeshBuilder (shell / interior / roof)
     *  Options  : { PresetName, SeedSalt, BlastPoints:[{P,Radius,Strength}], ChunkTarget,
     *               CollapseBand, Lean }
     *  Returns  : { Fragments: [...], Stats }
     */
    Fracture(Builder, Options = {})
    {
        if (Builder.TriangleCount === 0) return { Fragments: [], Stats: { Fragments: 0 } };
        const Preset = FracturePresets[Options.PresetName] || FracturePresets.artillery;
        const Rng = new SeededRandom(`${this.Seed}::${Options.SeedSalt ?? Builder.Name}::${Options.PresetName ?? 'artillery'}`);
        // Fracture the subdivided copy so no single source triangle can become a chunk.
        Builder = PrepareFractureMesh(Builder, Options.MaxEdge ?? 1.6);
        const Blasts = (Options.BlastPoints || []).map(B => ({ P: B.P, Radius: B.Radius ?? 6, Strength: B.Strength ?? 1 }));

        /* ---------------- 1. connected islands ---------------- */
        const IslandData = ComputeConnectedIslands(Builder);
        const Islands = IslandData.Islands;
        const Labels = IslandData.Labels;

        /* ---------------- 2. triangle metrics ---------------- */
        const TriCount = Builder.Indices.length / 3;
        const P = Builder.Positions, I = Builder.Indices;
        const Centroid = new Float32Array(TriCount * 3);
        const Area = new Float32Array(TriCount);
        const TriPart = new Uint8Array(TriCount);
        const TriNormal = new Float32Array(TriCount * 3);
        let TotalArea = 0;
        let VolumeEstimate = 0;
        for (let T = 0; T < TriCount; ++T)
        {
            const Ia = I[T * 3] * 3, Ib = I[T * 3 + 1] * 3, Ic = I[T * 3 + 2] * 3;
            const Ax = P[Ia], Ay = P[Ia + 1], Az = P[Ia + 2];
            const Bx = P[Ib], By = P[Ib + 1], Bz = P[Ib + 2];
            const Cx = P[Ic], Cy = P[Ic + 1], Cz = P[Ic + 2];
            Centroid[T * 3] = (Ax + Bx + Cx) / 3;
            Centroid[T * 3 + 1] = (Ay + By + Cy) / 3;
            Centroid[T * 3 + 2] = (Az + Bz + Cz) / 3;
            const Ux = Bx - Ax, Uy = By - Ay, Uz = Bz - Az;
            const Vx = Cx - Ax, Vy = Cy - Ay, Vz = Cz - Az;
            const Nx = Uy * Vz - Uz * Vy, Ny = Uz * Vx - Ux * Vz, Nz = Ux * Vy - Uy * Vx;
            const Len = Math.hypot(Nx, Ny, Nz);
            Area[T] = Len * 0.5;
            TotalArea += Area[T];
            if (Len > 1e-9) { TriNormal[T * 3] = Nx / Len; TriNormal[T * 3 + 1] = Ny / Len; TriNormal[T * 3 + 2] = Nz / Len; }
            TriPart[T] = Builder.Parts ? Builder.Parts[I[T * 3]] : 0;
            VolumeEstimate += Area[T] * PartThickness[TriPart[T]];
        }

        /* ---------------- 3. brittle islands explode into shards ---------------- */
        const IslandPartArea = new Map();    // island -> Float64Array(10) area by part
        for (let T = 0; T < TriCount; ++T)
        {
            const L = Labels[T];
            let Arr = IslandPartArea.get(L);
            if (!Arr) { Arr = new Float64Array(10); IslandPartArea.set(L, Arr); }
            Arr[TriPart[T]] += Area[T];
        }
        const ShardIslands = new Set();
        const ShatterRadius = Options.ShatterRadius ?? Preset.shardRadius;
        for (const [L, Arr] of IslandPartArea)
        {
            let Glass = Arr[3], Metal = Arr[4], Total = 0;
            for (let K = 0; K < 10; ++K) Total += Arr[K];
            if (Total < 1e-6) continue;
            const Info = Islands[L];
            const C = [(Info.Min[0] + Info.Max[0]) / 2, (Info.Min[1] + Info.Max[1]) / 2, (Info.Min[2] + Info.Max[2]) / 2];
            let Dist = Infinity;
            for (const B of Blasts) Dist = Math.min(Dist, V3Len(V3Sub(C, B.P)));
            // Only *substantial* brittle things fly (whole panes, shutter leaves, thin panels).
            // Loose chips already sit in the reveal as static broken glass, so they stay put.
            const Brittle = (Glass / Total > 0.55 && Total > 1.0) || (Metal / Total > 0.6 && Total < 4 && Total > 0.2);
            // Only a share of the brittle islands actually fly: the rest stay in their frames as
            // cracked panes, which is what real blast damage looks like (and keeps shard counts sane).
            if (Brittle && Dist < ShatterRadius && Rng.Next() < 0.62) ShardIslands.add(L);
        }

        /* ---------------- 4. masonry seeding ---------------- */
        // The surface-area volume estimate counts both skins of a wall, so halve it before deriving
        // a chunk budget; otherwise every wall pulverises into dust instead of breaking into slabs.
        const ChunkVolume = Options.ChunkVolume ?? Preset.chunkVolume;
        const SeedCount = Clamp(
            Options.ChunkTarget ?? Math.round((VolumeEstimate * 0.5) / ChunkVolume),
            6, Options.MaxChunks ?? Preset.maxChunks ?? this.MaxChunks);

        const CumArea = new Float64Array(TriCount);
        let Acc = 0;
        let MasonryTotal = 0;
        for (let T = 0; T < TriCount; ++T)
        {
            if (ShardIslands.has(Labels[T])) { CumArea[T] = Acc; continue; }
            Acc += Area[T];
            CumArea[T] = Acc;
            MasonryTotal += Area[T];
        }
        const PickWeighted = (Random) =>
        {
            const R = Random * Acc;
            let Lo = 0, Hi = TriCount - 1;
            while (Lo < Hi)
            {
                const Mid = (Lo + Hi) >> 1;
                if (CumArea[Mid] < R) Lo = Mid + 1; else Hi = Mid;
            }
            while (Lo < TriCount && ShardIslands.has(Labels[Lo])) Lo++;
            return Math.min(Lo, TriCount - 1);
        };

        const Seeds = [];
        for (let S = 0; S < SeedCount; ++S)
        {
            const T = PickWeighted(Rng.Next());
            let Sp = [Centroid[T * 3], Centroid[T * 3 + 1], Centroid[T * 3 + 2]];
            if (Blasts.length && Rng.Next() < Preset.seedBias)
            {
                let Best = null, BestD = Infinity;
                for (const Bl of Blasts) { const D = V3Len(V3Sub(Bl.P, Sp)); if (D < BestD) { BestD = D; Best = Bl; } }
                if (Best && BestD < Best.Radius * 2.6)
                {
                    const T2 = Rng.Range(0.3, 0.85);
                    Sp = [Lerp(Sp[0], Best.P[0], T2), Lerp(Sp[1], Best.P[1], T2), Lerp(Sp[2], Best.P[2], T2)];
                }
            }
            Seeds.push({ P: Sp });
        }

        /* ---------------- 5. spatial-hash accelerated Voronoi + Lloyd relaxation ------ */
        const TriSeed = new Int32Array(TriCount).fill(-1);
        for (let Pass = 0; Pass < 3; ++Pass)
        {
            const Hash = BuildSeedHash(Seeds, TotalArea / Math.max(1, TriCount));
            const Sums = new Float64Array(Seeds.length * 3);
            const Weights = new Float64Array(Seeds.length);
            for (let T = 0; T < TriCount; ++T)
            {
                if (ShardIslands.has(Labels[T])) continue;
                const Cx = Centroid[T * 3], Cy = Centroid[T * 3 + 1], Cz = Centroid[T * 3 + 2];
                let Best = 0, BestD = Infinity;
                const Cand = Hash.Query(Cx, Cy, Cz);
                if (Cand.length > 0)
                {
                    for (const S of Cand)
                    {
                        const Sp = Seeds[S].P;
                        const Dx = Sp[0] - Cx, Dy = Sp[1] - Cy, Dz = Sp[2] - Cz;
                        const D = Dx * Dx + Dy * Dy + Dz * Dz;
                        if (D < BestD) { BestD = D; Best = S; }
                    }
                }
                else
                {
                    for (let S = 0; S < Seeds.length; ++S)
                    {
                        const Sp = Seeds[S].P;
                        const Dx = Sp[0] - Cx, Dy = Sp[1] - Cy, Dz = Sp[2] - Cz;
                        const D = Dx * Dx + Dy * Dy + Dz * Dz;
                        if (D < BestD) { BestD = D; Best = S; }
                    }
                }
                TriSeed[T] = Best;
                const W = Area[T];
                Sums[Best * 3] += Cx * W; Sums[Best * 3 + 1] += Cy * W; Sums[Best * 3 + 2] += Cz * W;
                Weights[Best] += W;
            }
            if (Pass === 2) break;
            for (let S = 0; S < Seeds.length; ++S)
            {
                if (Weights[S] < 1e-6) continue;
                const Nx = Sums[S * 3] / Weights[S], Ny = Sums[S * 3 + 1] / Weights[S], Nz = Sums[S * 3 + 2] / Weights[S];
                Seeds[S].P = [Lerp(Seeds[S].P[0], Nx, 0.6), Lerp(Seeds[S].P[1], Ny, 0.6), Lerp(Seeds[S].P[2], Nz, 0.6)];
            }
        }

        /* ---------------- 6. group triangles into fragments ---------------- */
        const Groups = new Map();
        const ShardGroups = new Map();
        for (let T = 0; T < TriCount; ++T)
        {
            const L = Labels[T];
            if (ShardIslands.has(L))
            {
                let G = ShardGroups.get(L);
                if (!G) { G = []; ShardGroups.set(L, G); }
                G.push(T);
                continue;
            }
            const S = TriSeed[T];
            if (S < 0) continue;
            let G = Groups.get(S);
            if (!G) { G = []; Groups.set(S, G); }
            G.push(T);
        }

        /* ---------------- 7. measure + blast response ---------------- */
        const Fragments = [];
        let Index = 0;
        for (const [, Tris] of Groups)
        {
            const M = MeasureFragment(Builder, Tris, Centroid, Area, TriNormal, TriPart);
            Fragments.push(this.DescribeFragment(M, Blasts, Rng, Preset, Index++, Options));
        }
        // Split each brittle island into several small shards (a pane does not leave as one sheet).
        const ShardPieces = [];
        for (const [, Tris] of ShardGroups)
        {
            let TotalArea = 0;
            for (const T of Tris) TotalArea += Area[T];
            const Pieces = Clamp(Math.round(TotalArea / 1.15), 1, 6);
            const Per = Math.max(1, Math.ceil(Tris.length / Pieces));
            for (let S = 0; S < Tris.length; S += Per)
                ShardPieces.push(Tris.slice(S, S + Per));
        }
        for (const Tris of ShardPieces)
        {
            if (Tris.length === 0) continue;
            const M = MeasureFragment(Builder, Tris, Centroid, Area, TriNormal, TriPart);
            const F = this.DescribeFragment(M, Blasts, Rng, Preset, Index++, Options);
            F.Kind = 'glass';
            F.Role = 'shard';
            F.Velocity = [
                F.Velocity[0] * 1.1 + Rng.Jitter(1.6),
                Math.abs(F.Velocity[1]) * 0.45 + Rng.Range(0.8, 3.4),
                F.Velocity[2] * 1.1 + Rng.Jitter(1.6)
            ];
            F.Spin = [Rng.Jitter(9), Rng.Jitter(9), Rng.Jitter(9)];
            Fragments.push(F);
        }
        void ShardGroups;

        Fragments.sort((A, B) => B.Volume - A.Volume);
        for (let I2 = 0; I2 < Fragments.length; ++I2) Fragments[I2].Id = I2;

        return {
            Fragments,
            Mesh: Builder,
            Stats: {
                Fragments: Fragments.length,
                Triangles: TriCount,
                Islands: Islands.length,
                Seeds: Seeds.length,
                Volume: VolumeEstimate,
                Mass: Fragments.reduce((S, F) => S + F.Mass, 0),
                MaxVelocity: Fragments.reduce((S, F) => Math.max(S, V3Len(F.Velocity)), 0),
                DebrisCount: Fragments.filter(F => F.Role === 'debris' || F.Role === 'shard').length,
                Shards: Fragments.filter(F => F.Kind === 'glass').length,
                LargestFragment: Fragments.length ? Fragments[0].Volume : 0
            }
        };
    }

    /**
     * Fragment physics record: mass, velocity from blast overpressure with a size-dependent
     * response, spin, ballistic landing point.
     */
    DescribeFragment(M, Blasts, Rng, Preset, Index, Options)
    {
        const C = M.Centroid;
        const Mass = Math.max(0.4, M.Volume * M.Density);
        const SizeFactor = Clamp(2.4 / (1 + Math.cbrt(Mass) * 0.55), 0.12, 2.6);

        let Vel = [0, 0, 0];
        let BlastDistance = Infinity;
        let BlastStrength = 0;
        for (const B of Blasts)
        {
            const Delta = V3Sub(C, B.P);
            const Dist = Math.max(0.001, V3Len(Delta));
            if (Dist < BlastDistance) { BlastDistance = Dist; BlastStrength = B.Strength; }
            const Reach = B.Radius * 4.2;
            if (Dist > Reach) continue;
            const Falloff = Math.pow(1 - Dist / Reach, 1.8);
            const Dir = V3Norm(Delta);
            const Speed = Preset.impulse * Falloff * B.Strength * SizeFactor;
            Vel = [
                Vel[0] + Dir[0] * Speed,
                Vel[1] + (Dir[1] * 0.55 + Preset.lift) * Speed,
                Vel[2] + Dir[2] * Speed
            ];
        }
        // structural failure: everything sags / topples, heavily weighted by height
        const Height = Math.max(0, C[1]);
        const Topple = Options.Lean ? Options.Lean.Shear * 12 : 0;
        Vel = [
            Vel[0] + Topple + Rng.Jitter(0.22) - Height * 0.012,
            Vel[1] - 0.5 - Height * 0.03,
            Vel[2] + Rng.Jitter(0.22)
        ];
        const Y = Math.max(0.05, C[1]);
        const T = (Vel[1] + Math.sqrt(Math.max(0, Vel[1] * Vel[1] + 2 * 9.81 * Y))) / 9.81;
        const Land = [C[0] + Vel[0] * T, Math.max(0.05, M.Thickness * 0.5), C[2] + Vel[2] * T];

        const Role = (BlastDistance < 8 && Mass < 900) ? 'debris'
            : (BlastDistance < 20 ? 'fragment' : 'structure');

        return {
            Id: Index,
            Triangles: M.Tris,
            TriangleCount: M.TriangleCount,
            TriStart: M.IndexStart,            // first triangle (for MeshBuilder lookups)
            IndexStart: M.IndexStart * 3,      // first index into the fracture mesh index buffer
            IndexCount: M.TriangleCount * 3,   // index count -> draw range for this fragment
            Centroid: C,
            Bounds: M.Bounds,
            Volume: M.Volume,
            Area: M.Area,
            Thickness: M.Thickness,
            Mass,
            Density: M.Density,
            Materials: M.Materials,
            Zone: M.Zone,
            Velocity: Vel,
            Speed: V3Len(Vel),
            Spin: [Rng.Jitter(Preset.spin * 2.0), Rng.Jitter(Preset.spin * 2.0), Rng.Jitter(Preset.spin * 2.0)],
            BlastDistance,
            BlastStrength,
            Landing: Land,
            FlightTime: T,
            Role,
            SeedP: C,
            Kind: M.Materials.glass > 0.5 ? 'glass' : (M.Materials.metal > 0.5 ? 'metal' : 'masonry'),
            Flight: FlightArc(C, Vel, T)
        };
    }
}

/*==========================================================================================================================
                                            SPATIAL HASH FOR SEED QUERIES
==========================================================================================================================*/
function BuildSeedHash(Seeds, AvgTriArea)
{
    const Bounds = { Min: [Infinity, Infinity, Infinity], Max: [-Infinity, -Infinity, -Infinity] };
    for (const S of Seeds)
    {
        for (let K = 0; K < 3; ++K)
        {
            Bounds.Min[K] = Math.min(Bounds.Min[K], S.P[K]);
            Bounds.Max[K] = Math.max(Bounds.Max[K], S.P[K]);
        }
    }
    // cell size: twice the mean seed spacing, clamped for very flat building slabs
    const Extent = Math.max(1, Math.hypot(Bounds.Max[0] - Bounds.Min[0], Bounds.Max[1] - Bounds.Min[1], Bounds.Max[2] - Bounds.Min[2]));
    const Spacing = Extent / Math.max(1, Math.cbrt(Seeds.length));
    const Cell = Clamp(Spacing * 2.2, 0.6, 40);
    const Buckets = new globalThis.Map();
    for (let I = 0; I < Seeds.length; ++I)
    {
        const Key = HashKey(Seeds[I].P, Cell);
        let List = Buckets.get(Key);
        if (!List) { List = []; Buckets.set(Key, List); }
        List.push(I);
    }
    void AvgTriArea;
    return {
        Cell,
        /** Candidate seeds from the 27 neighbouring cells (falls back to global when empty). */
        Query(X, Y, Z)
        {
            const Out = [];
            const Cx = Math.floor(X / Cell), Cy = Math.floor(Y / Cell), Cz = Math.floor(Z / Cell);
            for (let Dx = -1; Dx <= 1; ++Dx)
                for (let Dy = -1; Dy <= 1; ++Dy)
                    for (let Dz = -1; Dz <= 1; ++Dz)
                    {
                        const List = Buckets.get(`${Cx + Dx},${Cy + Dy},${Cz + Dz}`);
                        if (List) for (const S of List) Out.push(S);
                    }
            return Out;
        }
    };
}

function HashKey(P, Cell)
{
    return `${Math.floor(P[0] / Cell)},${Math.floor(P[1] / Cell)},${Math.floor(P[2] / Cell)}`;
}

/** Sampled ballistic arc used by the studio to draw debris trajectories. */
function FlightArc(Start, Velocity, FlightTime, Samples = 10)
{
    const Out = [];
    for (let I = 0; I <= Samples; ++I)
    {
        const T = (I / Samples) * FlightTime;
        Out.push([
            Start[0] + Velocity[0] * T,
            Math.max(0, Start[1] + Velocity[1] * T - 0.5 * 9.81 * T * T),
            Start[2] + Velocity[2] * T
        ]);
    }
    return Out;
}

/*==========================================================================================================================
                                                     MEASUREMENT
==========================================================================================================================*/
function MeasureFragment(Builder, Tris, Centroid, Area, TriNormal, TriPart)
{
    const P = Builder.Positions;
    const I = Builder.Indices;
    let Cx = 0, Cy = 0, Cz = 0, AreaSum = 0;
    const Min = [Infinity, Infinity, Infinity], Max = [-Infinity, -Infinity, -Infinity];
    const Materials = { concrete: 0, wall: 0, stone: 0, glass: 0, metal: 0, roof: 0, trim: 0, wood: 0, asphalt: 0, rubble: 0 };
    const Names = ['concrete', 'wall', 'stone', 'glass', 'metal', 'roof', 'trim', 'wood', 'asphalt', 'rubble'];
    for (const T of Tris)
    {
        const A = Area[T];
        AreaSum += A;
        Cx += Centroid[T * 3] * A; Cy += Centroid[T * 3 + 1] * A; Cz += Centroid[T * 3 + 2] * A;
        Materials[Names[TriPart[T]]] += A;
        for (let K = 0; K < 3; ++K)
        {
            const V = I[T * 3 + K];
            const X = P[V * 3], Y = P[V * 3 + 1], Z = P[V * 3 + 2];
            Min[0] = Math.min(Min[0], X); Min[1] = Math.min(Min[1], Y); Min[2] = Math.min(Min[2], Z);
            Max[0] = Math.max(Max[0], X); Max[1] = Math.max(Max[1], Y); Max[2] = Math.max(Max[2], Z);
        }
    }
    if (AreaSum < 1e-9) AreaSum = 1;
    const Cent = [Cx / AreaSum, Cy / AreaSum, Cz / AreaSum];

    // signed volume via tetrahedra to the fragment centroid (closed shells give a real volume)
    let Signed = 0;
    let Perimeter = 0;
    for (const T of Tris)
    {
        const V0 = I[T * 3] * 3, V1 = I[T * 3 + 1] * 3, V2 = I[T * 3 + 2] * 3;
        const Ax = P[V0] - Cent[0], Ay = P[V0 + 1] - Cent[1], Az = P[V0 + 2] - Cent[2];
        const Bx = P[V1] - Cent[0], By = P[V1 + 1] - Cent[1], Bz = P[V1 + 2] - Cent[2];
        const Cx2 = P[V2] - Cent[0], Cy2 = P[V2 + 1] - Cent[1], Cz2 = P[V2 + 2] - Cent[2];
        Signed += (Ax * (By * Cz2 - Bz * Cy2) - Ay * (Bx * Cz2 - Bz * Cx2) + Az * (Bx * Cy2 - By * Cx2)) / 6;
        Perimeter += Math.hypot(Bx - Ax, By - Ay, Bz - Az);
    }
    const Thickness = EstimateThickness(AreaSum, Perimeter);
    // open surfaces (single-sided trims, shards) fall back to area * thickness
    const Volume = Math.abs(Signed) > 1e-4 ? Math.abs(Signed) + AreaSum * Thickness * 0.35 : AreaSum * Thickness;
    const Density = 2350;
    // material share
    let GlassShare = 0, MetalShare = 0;
    for (const K of Object.keys(Materials)) Materials[K] /= AreaSum;
    GlassShare = Materials.glass; MetalShare = Materials.metal;
    void GlassShare; void MetalShare;

    return {
        Tris,
        IndexStart: Tris[0],
        TriangleCount: Tris.length,
        Centroid: Cent,
        Bounds: { Min, Max, Size: [Max[0] - Min[0], Max[1] - Min[1], Max[2] - Min[2]] },
        Area: AreaSum,
        Volume,
        Density,
        Thickness,
        Materials,
        Zone: ClassifyZone(Cent, Min, Max)
    };
}

function EstimateThickness(Area, Perimeter)
{
    if (Perimeter < 1e-6) return 0.2;
    // closed box: Area = 2(w*h + w*d + h*d), Perimeter ~ 4*(w+h+d) -> thickness approx Area/Perimeter*3
    return Clamp((Area / Perimeter) * 1.35, 0.055, 0.85);
}

function MaterialsOfSlice(Builder, Slice)
{
    const Materials = { concrete: 0, wall: 0, stone: 0, glass: 0, metal: 0, roof: 0, trim: 0, wood: 0, asphalt: 0, rubble: 0 };
    const Names = ['concrete', 'wall', 'stone', 'glass', 'metal', 'roof', 'trim', 'wood', 'asphalt', 'rubble'];
    for (const T of Slice) Materials[Names[Builder.Parts ? Builder.Parts[Builder.Indices[T * 3]] : 0]] += 1 / Slice.length;
    return Materials;
}

function ClassifyZone(Cent, Min, Max)
{
    if (Cent[1] < 1.4) return 'ground';
    if (Cent[1] < 6) return 'lower';
    if (Cent[1] < 16) return 'mid';
    return 'upper';
}

function Hash01(N)
{
    let X = Math.imul((N | 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
    X ^= X >>> 13; X = Math.imul(X, 0xc2b2ae35) >>> 0; X ^= X >>> 16;
    return (X >>> 0) / 4294967296;
}

/*==========================================================================================================================
                                        SUB-MESH EXTRACTION (for rendering/export)
==========================================================================================================================*/
/** Build a standalone MeshBuilder for a set of fragments (keeps only referenced triangles). */
export function ExtractFragmentsMesh(Source, Fragments)
{
    const Out = {
        Positions: [], Normals: [], Uvs: [], Parts: [], Indices: [],
        Fragments: []
    };
    for (const F of Fragments)
    {
        const Base = Out.Positions.length / 3;
        const VertexMap = new Map();
        for (const T of F.Triangles)
        {
            for (let K = 0; K < 3; ++K)
            {
                const V = Source.Indices[T * 3 + K];
                let NewIndex = VertexMap.get(V);
                if (NewIndex === undefined)
                {
                    NewIndex = Out.Positions.length / 3;
                    VertexMap.set(V, NewIndex);
                    Out.Positions.push(Source.Positions[V * 3], Source.Positions[V * 3 + 1], Source.Positions[V * 3 + 2]);
                    Out.Normals.push(Source.Normals[V * 3], Source.Normals[V * 3 + 1], Source.Normals[V * 3 + 2]);
                    Out.Uvs.push(Source.Uvs[V * 2], Source.Uvs[V * 2 + 1]);
                }
                Out.Indices.push(NewIndex);
                Out.Parts.push(Source.Parts[V]);
            }
        }
        Out.Fragments.push({ Id: F.Id, IndexStart: Base, IndexCount: Out.Indices.length - Base });
    }
    return Out;
}

/** Convex hull volume approximation used for the studio's mass readout (fast & dependency-free). */
export function ApproximateInertia(Fragment)
{
    const S = Fragment.Bounds.Size;
    const Hx = Math.max(0.02, S[0] / 2), Hy = Math.max(0.02, S[1] / 2), Hz = Math.max(0.02, S[2] / 2);
    const M = Fragment.Mass;
    return [
        (M / 12) * (Hy * Hy + Hz * Hz),
        (M / 12) * (Hx * Hx + Hz * Hz),
        (M / 12) * (Hx * Hx + Hy * Hy)
    ];
}
