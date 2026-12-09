/*==========================================================================================================================================
                                                         MESHBUILDER.JS
==========================================================================================================================================*/
// High-throughput triangle accumulator with parametric sub-UVs, material (part) tagging and
// automatic flat/shaded normal generation. Every architectural detail the city generator produces
// flows through this builder so meshes can be merged per material bucket with a single draw call.

import
{
    V3Add, V3Sub, V3Mul, V3Cross, V3Norm, V3Len, V3Dot, V3Lerp,
    TriangleNormal, TriangleArea, TransformPoint, BasisFromNormal,
    TriangulatePolygon2D, Mat4Identity, Lerp
} from './GeometryMath.js';

/** Material buckets — every triangle is tagged with one PART so the renderer can bind one
 *  physically-based material per bucket while still drawing a single merged building mesh. */
export const Part = {
    Concrete:   0,   // cast concrete columns, beams, balcony slabs, stairs, cores
    Wall:       1,   // brick / masonry infill + plaster render
    Stone:      2,   // plinth, granite base, kerbing, pavers
    Glass:      3,   // window glazing (transparent, separate pass)
    Metal:      4,   // mullions, railings, shutters, roller doors, ducts
    Roof:       5,   // TPO bitumen roof membrane, roof gravel
    Trim:       6,   // cornices, window surrounds, sills, signage band, AC units
    Wood:       7,   // doors, shopfront joinery, shutters, hoarding
    Asphalt:    8,   // stairs nosing strips, patches
    Rubble:     9,   // masonry shards merged into the facade (lintel spill)
    Count:      10
};

export const PartNames = ['concrete', 'wall', 'stone', 'glass', 'metal', 'roof', 'trim', 'wood', 'asphalt', 'rubble'];

/*==========================================================================================================================
                                                     MESHBUILDER
==========================================================================================================================*/
export class MeshBuilder
{
    constructor(Name = 'mesh')
    {
        this.Name = Name;
        this.Positions = [];
        this.Normals = [];
        this.Uvs = [];
        this.Parts = [];
        this.Indices = [];
    }

    get VertexCount() { return this.Positions.length / 3; }
    get TriangleCount() { return this.Indices.length / 3; }
    get IsEmpty() { return this.Indices.length === 0; }

    /**
     * Add a triangle with explicit per-vertex UVs (parametric surface coordinates) and a part tag.
     * Vertices are emitted flat-shaded (per-face normals); pass `SmoothNormals` for curved shells.
     */
    AddTriangle(A, B, C, UvA, UvB, UvC, PartId = Part.Concrete, SmoothNormals = null)
    {
        const Fallback = TriangleNormal(A, B, C);
        const NA = SmoothNormals ? V3Norm(SmoothNormals[0]) : Fallback;
        const NB = SmoothNormals ? V3Norm(SmoothNormals[1]) : Fallback;
        const NC = SmoothNormals ? V3Norm(SmoothNormals[2]) : Fallback;
        const Base = this.VertexCount;

        this.Positions.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
        this.Normals.push(NA[0], NA[1], NA[2], NB[0], NB[1], NB[2], NC[0], NC[1], NC[2]);
        this.Uvs.push(UvA[0], UvA[1], UvB[0], UvB[1], UvC[0], UvC[1]);
        this.Parts.push(PartId, PartId, PartId);
        this.Indices.push(Base, Base + 1, Base + 2);
        return this;
    }

    /** Quad with 4 explicit UV corners (A,B,C,D visited counter-clockwise from OUTSIDE). */
    AddQuad(A, B, C, D, UvA, UvB, UvC, UvD, PartId = Part.Concrete)
    {
        this.AddTriangle(A, B, C, UvA, UvB, UvC, PartId);
        this.AddTriangle(A, C, D, UvA, UvC, UvD, PartId);
        return this;
    }

    /** Bulged, faceted quad (rust jacking, sway, blast deflection). `Bulge` displaces the face
     *  centre along the face normal; the face is subdivided `Segments` x `Segments`. */
    AddBulgedQuad(A, B, C, D, Bulge, Segments, UvA, UvB, UvC, UvD, PartId = Part.Concrete)
    {
        const N = TriangleNormal(A, B, C);
        const Corner = (U, V) =>
        {
            const Top = V3Lerp(A, B, U);
            const Bot = V3Lerp(D, C, U);
            const P = V3Lerp(Top, Bot, V);
            const Falloff = Math.sin(Math.PI * U) * Math.sin(Math.PI * V);
            return V3Add(P, V3Mul(N, Bulge * Falloff));
        };
        const UvLerp = (U, V) => [Lerp(UvA[0], UvB[0], U) * (1 - V) + Lerp(UvD[0], UvC[0], U) * V,
                                  Lerp(UvA[1], UvD[1], V) * (1 - U) + Lerp(UvB[1], UvC[1], V) * U];
        const S = Math.max(1, Segments | 0);
        for (let I = 0; I < S; ++I)
        {
            for (let J = 0; J < S; ++J)
            {
                const U0 = I / S, U1 = (I + 1) / S, V0 = J / S, V1 = (J + 1) / S;
                const P00 = Corner(U0, V0), P10 = Corner(U1, V0), P11 = Corner(U1, V1), P01 = Corner(U0, V1);
                const T00 = UvLerp(U0, V0), T10 = UvLerp(U1, V0), T11 = UvLerp(U1, V1), T01 = UvLerp(U0, V1);
                this.AddTriangle(P00, P10, P11, T00, T10, T11, PartId);
                this.AddTriangle(P00, P11, P01, T00, T11, T01, PartId);
            }
        }
        return this;
    }

    /** Raw geometry merge (positions/normals/uvs already de-duplicated elsewhere). */
    AddRaw(Positions, Normals, Uvs, Indices, PartId = Part.Concrete, Transform = null)
    {
        const M = Transform || Mat4Identity();
        const Base = this.VertexCount;
        for (let I = 0; I < Positions.length / 3; ++I)
        {
            const P = TransformPoint(M, [Positions[I * 3], Positions[I * 3 + 1], Positions[I * 3 + 2]]);
            this.Positions.push(P[0], P[1], P[2]);
            const N = V3Norm([
                M[0] * Normals[I * 3] + M[4] * Normals[I * 3 + 1] + M[8] * Normals[I * 3 + 2],
                M[1] * Normals[I * 3] + M[5] * Normals[I * 3 + 1] + M[9] * Normals[I * 3 + 2],
                M[2] * Normals[I * 3] + M[6] * Normals[I * 3 + 1] + M[10] * Normals[I * 3 + 2]
            ]);
            this.Normals.push(N[0], N[1], N[2]);
        }
        for (let I = 0; I < Uvs.length; ++I) this.Uvs.push(Uvs[I]);
        for (let I = 0; I < Indices.length; ++I)
        {
            this.Indices.push(Base + Indices[I]);
            this.Parts.push(PartId);
        }
        return this;
    }

    /*--------------------------------------------------------------------------------------------------
                                            SOLID PRIMITIVES
    --------------------------------------------------------------------------------------------------*/

    /** Axis-aligned box. Every face is visited counter-clockwise seen from outside, so the
     *  automatic face normal always points outward. */
    AddBox(Center, Size, PartId = Part.Concrete, Options = {})
    {
        const [Cx, Cy, Cz] = Center;
        const [Sx, Sy, Sz] = Size;
        const Hx = Sx * 0.5, Hy = Sy * 0.5, Hz = Sz * 0.5;
        const UvScale = Options.UvScale ?? 1;
        const Uo = Options.UvOffset?.[0] ?? 0;
        const Vo = Options.UvOffset?.[1] ?? 0;
        const Skip = Options.SkipFaces || '';
        const Bulge = Options.Bulge ?? 0;
        const Seg = Options.BulgeSegments ?? Math.max(1, Math.min(4, Math.round(Math.abs(Bulge) * 3)));

        const Emit = (FaceName, A, B, C, D, W, H) =>
        {
            if (Skip.includes(FaceName)) return;
            const Uv = [[Uo, Vo], [Uo + W * UvScale, Vo], [Uo + W * UvScale, Vo + H * UvScale], [Uo, Vo + H * UvScale]];
            if (Math.abs(Bulge) > 1e-5) this.AddBulgedQuad(A, B, C, D, Bulge, Seg, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
            else this.AddQuad(A, B, C, D, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        };

        Emit('+z',
            [Cx - Hx, Cy - Hy, Cz + Hz], [Cx + Hx, Cy - Hy, Cz + Hz], [Cx + Hx, Cy + Hy, Cz + Hz], [Cx - Hx, Cy + Hy, Cz + Hz],
            Sx, Sy);
        Emit('-z',
            [Cx + Hx, Cy - Hy, Cz - Hz], [Cx - Hx, Cy - Hy, Cz - Hz], [Cx - Hx, Cy + Hy, Cz - Hz], [Cx + Hx, Cy + Hy, Cz - Hz],
            Sx, Sy);
        Emit('+x',
            [Cx + Hx, Cy - Hy, Cz + Hz], [Cx + Hx, Cy - Hy, Cz - Hz], [Cx + Hx, Cy + Hy, Cz - Hz], [Cx + Hx, Cy + Hy, Cz + Hz],
            Sz, Sy);
        Emit('-x',
            [Cx - Hx, Cy - Hy, Cz - Hz], [Cx - Hx, Cy - Hy, Cz + Hz], [Cx - Hx, Cy + Hy, Cz + Hz], [Cx - Hx, Cy + Hy, Cz - Hz],
            Sz, Sy);
        Emit('+y',
            [Cx - Hx, Cy + Hy, Cz + Hz], [Cx + Hx, Cy + Hy, Cz + Hz], [Cx + Hx, Cy + Hy, Cz - Hz], [Cx - Hx, Cy + Hy, Cz - Hz],
            Sx, Sz);
        Emit('-y',
            [Cx - Hx, Cy - Hy, Cz - Hz], [Cx + Hx, Cy - Hy, Cz - Hz], [Cx + Hx, Cy - Hy, Cz + Hz], [Cx - Hx, Cy - Hy, Cz + Hz],
            Sx, Sz);
        return this;
    }

    /** Oriented box defined by a column-major matrix (local 1x1x1 cube scaled by Size). */
    AddOrientedBox(Matrix, Size, PartId = Part.Concrete, Options = {})
    {
        const Proxy = new MeshBuilder('tmp');
        Proxy.AddBox([0, 0, 0], Size, PartId, Options);
        return this.AddRaw(Proxy.Positions, Proxy.Normals, Proxy.Uvs, Proxy.Indices, PartId, Matrix);
    }

    /** Box aligned between two world points with a given cross-section (beams, struts, rods,
     *  handrails, rebar). `Up` controls the roll of the cross-section. */
    AddBeam(Start, End, Width, Height, PartId = Part.Metal, Options = {})
    {
        const Dir = V3Sub(End, Start);
        const Len = V3Len(Dir);
        if (Len < 1e-5) return this;
        const Z = V3Norm(Dir);
        const Helper = Math.abs(Z[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0];
        const X = V3Norm(V3Cross(Helper, Z));
        const Y = V3Norm(V3Cross(Z, X));
        const Mid = V3Mul(V3Add(Start, End), 0.5);
        const Hw = Width * 0.5, Hh = Height * 0.5, Hl = Len * 0.5;
        const C2 = (Sx, Sy, Sz) => V3Add(Mid, V3Add(V3Add(V3Mul(X, Sx * Hw), V3Mul(Y, Sy * Hh)), V3Mul(Z, Sz * Hl)));
        const P000 = C2(-1, -1, -1), P100 = C2(1, -1, -1), P110 = C2(1, 1, -1), P010 = C2(-1, 1, -1);
        const P001 = C2(-1, -1, 1), P101 = C2(1, -1, 1), P111 = C2(1, 1, 1), P011 = C2(-1, 1, 1);
        const Uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
        this.AddQuad(P001, P101, P111, P011, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        this.AddQuad(P100, P000, P010, P110, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        this.AddQuad(P101, P100, P110, P111, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        this.AddQuad(P000, P001, P011, P010, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        this.AddQuad(P011, P111, P110, P010, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        this.AddQuad(P000, P100, P101, P001, Uv[0], Uv[1], Uv[2], Uv[3], PartId);
        return this;
    }

    /** Vertical cylinder (facade columns, bollards, pipes, chimneys, tree trunks). */
    AddCylinder(Center, Radius, Height, Segments = 16, PartId = Part.Concrete, Options = {})
    {
        const CapTop = Options.CapTop !== false;
        const CapBottom = Options.CapBottom !== false;
        const RTop = Options.RadiusTop ?? Radius;
        const CX = Center[0], CY = Center[1], CZ = Center[2];
        const Y0 = CY - Height * 0.5, Y1 = CY + Height * 0.5;
        for (let I = 0; I < Segments; ++I)
        {
            const A0 = (I / Segments) * Math.PI * 2, A1 = ((I + 1) / Segments) * Math.PI * 2;
            const C0 = Math.cos(A0), S0 = Math.sin(A0), C1 = Math.cos(A1), S1 = Math.sin(A1);
            const B0 = [CX + C0 * Radius, Y0, CZ + S0 * Radius];
            const B1 = [CX + C1 * Radius, Y0, CZ + S1 * Radius];
            const T0 = [CX + C0 * RTop, Y1, CZ + S0 * RTop];
            const T1 = [CX + C1 * RTop, Y1, CZ + S1 * RTop];
            const U0 = I / Segments, U1 = (I + 1) / Segments;
            this.AddTriangle(B0, B1, T1, [U0, 0], [U1, 0], [U1, 1], PartId, [[C0, 0, S0], [C1, 0, S1], [C1, 0, S1]]);
            this.AddTriangle(B0, T1, T0, [U0, 0], [U1, 1], [U0, 1], PartId, [[C0, 0, S0], [C1, 0, S1], [C0, 0, S0]]);
            if (CapTop) this.AddTriangle([CX, Y1, CZ], T1, T0, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], PartId);
            if (CapBottom) this.AddTriangle([CX, Y0, CZ], B0, B1, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], PartId);
        }
        return this;
    }

    /** Vertical extruded polygon prism (chamfered, notched or L-shaped building footprints).
     *  `Polygon` is a CCW list of [x, z]; `BaseY` .. `BaseY + Height`. */
    AddPrism(Polygon, BaseY, Height, PartId = Part.Wall, Options = {})
    {
        const UvScale = Options.UvScale ?? 0.25;
        const CapTop = Options.CapTop !== false;
        const CapBottom = Options.CapBottom === true;
        const N = Polygon.length;
        const Top = BaseY + Height;
        let Run = 0;
        for (let I = 0; I < N; ++I)
        {
            const A = Polygon[I], B = Polygon[(I + 1) % N];
            const Edge = Math.hypot(B[0] - A[0], B[1] - A[1]);
            if (Edge < 1e-6) continue;
            const U0 = Run * UvScale, U1 = (Run + Edge) * UvScale;
            const V0 = BaseY * UvScale, V1 = Top * UvScale;
            const A0 = [A[0], BaseY, A[1]], B0 = [B[0], BaseY, B[1]];
            const A1 = [A[0], Top, A[1]], B1 = [B[0], Top, B[1]];
            // Footprint polygons are CCW in the (x, z) plane; the outward face normal is then
            // (dz, 0, -dx) and the wall quad must run A0 -> A1 -> B1 -> B0.
            const Nx = (B[1] - A[1]) / Edge, Nz = -(B[0] - A[0]) / Edge;
            const Nn = [Nx, 0, Nz];
            this.AddTriangle(A0, A1, B1, [U0, V0], [U0, V1], [U1, V1], PartId, [Nn, Nn, Nn]);
            this.AddTriangle(A0, B1, B0, [U0, V0], [U1, V1], [U1, V0], PartId, [Nn, Nn, Nn]);
            Run += Edge;
        }
        if (CapTop || CapBottom)
        {
            const Tris = TriangulatePolygon2D(Polygon);
            for (const [Ia, Ib, Ic] of Tris)
            {
                const PA = Polygon[Ia], PB = Polygon[Ib], PC = Polygon[Ic];
                if (CapTop)
                {
                    this.AddTriangle([PA[0], Top, PA[1]], [PC[0], Top, PC[1]], [PB[0], Top, PB[1]],
                        [PA[0] * UvScale, PA[1] * UvScale], [PC[0] * UvScale, PC[1] * UvScale], [PB[0] * UvScale, PB[1] * UvScale],
                        Options.CapPart ?? Part.Roof);
                }
                if (CapBottom)
                {
                    this.AddTriangle([PA[0], BaseY, PA[1]], [PB[0], BaseY, PB[1]], [PC[0], BaseY, PC[1]],
                        [PA[0] * UvScale, PA[1] * UvScale], [PB[0] * UvScale, PB[1] * UvScale], [PC[0] * UvScale, PC[1] * UvScale],
                        PartId);
                }
            }
        }
        return this;
    }

    /** Arbitrary planar polygon quad-strip wall (gable ends, splayed ramps, sloping parapets).
     *  `Quad` = [A, B, C, D] in world space; emits both windings when `DoubleSided`. */
    AddPlanarQuad(A, B, C, D, PartId = Part.Wall, Options = {})
    {
        const U0 = Options.UvOffset?.[0] ?? 0;
        const V0 = Options.UvOffset?.[1] ?? 0;
        const UvScale = Options.UvScale ?? 0.3;
        const EdgeU = V3Len(V3Sub(B, A)) * UvScale;
        const EdgeV = V3Len(V3Sub(D, A)) * UvScale;
        this.AddQuad(A, B, C, D, [U0, V0], [U0 + EdgeU, V0], [U0 + EdgeU, V0 + EdgeV], [U0, V0 + EdgeV], PartId);
        if (Options.DoubleSided)
            this.AddQuad(D, C, B, A, [U0, V0 + EdgeV], [U0 + EdgeU, V0 + EdgeV], [U0 + EdgeU, V0], [U0, V0], PartId);
        return this;
    }

    /** A punched window opening frame: thin reveal box ring around a glazed hole. */
    AddReveal(Rect, Depth, PartId = Part.Trim)
    {
        // Rect = { X0, Y0, X1, Y1, Z } facing +Z; Depth pushes toward -Z (into facade).
        const { X0, Y0, X1, Y1, Z } = Rect;
        const T = Math.min(0.06, (X1 - X0) * 0.12);
        const Zin = Z - Depth;
        // Reveal sides (inside faces of the opening)
        this.AddQuad([X0, Y0, Z], [X1, Y0, Z], [X1, Y0, Zin], [X0, Y0, Zin], [0, 0], [1, 0], [1, 1], [0, 1], PartId);
        this.AddQuad([X1, Y1, Z], [X0, Y1, Z], [X0, Y1, Zin], [X1, Y1, Zin], [0, 0], [1, 0], [1, 1], [0, 1], PartId);
        this.AddQuad([X0, Y1, Z], [X0, Y0, Z], [X0, Y0, Zin], [X0, Y1, Zin], [0, 0], [1, 0], [1, 1], [0, 1], PartId);
        this.AddQuad([X1, Y0, Z], [X1, Y1, Z], [X1, Y1, Zin], [X1, Y0, Zin], [0, 0], [1, 0], [1, 1], [0, 1], PartId);
        // Back of the reveal (so the hole reads as solid without extra geometry)
        this.AddQuad([X0, Y0, Zin], [X1, Y0, Zin], [X1, Y1, Zin], [X0, Y1, Zin], [0, 0], [1, 0], [1, 1], [0, 1], PartId);
        // Outer bead
        const B = 0.035;
        this.AddBox([(X0 + X1) * 0.5, Y0 - B, Z + 0.02], [X1 - X0 + B * 2, B * 2, 0.055], PartId);
        this.AddBox([(X0 + X1) * 0.5, Y1 + B, Z + 0.02], [X1 - X0 + B * 2, B * 2, 0.055], PartId);
        this.AddBox([X0 - B, (Y0 + Y1) * 0.5, Z + 0.02], [B * 2, Y1 - Y0, 0.055], PartId);
        this.AddBox([X1 + B, (Y0 + Y1) * 0.5, Z + 0.02], [B * 2, Y1 - Y0, 0.055], PartId);
        return T;
    }

    /*--------------------------------------------------------------------------------------------------
                                                  BOUNDING BOX
    --------------------------------------------------------------------------------------------------*/
    ComputeBounds()
    {
        let MinX = Infinity, MinY = Infinity, MinZ = Infinity;
        let MaxX = -Infinity, MaxY = -Infinity, MaxZ = -Infinity;
        for (let I = 0; I < this.Positions.length; I += 3)
        {
            const X = this.Positions[I], Y = this.Positions[I + 1], Z = this.Positions[I + 2];
            if (X < MinX) MinX = X; if (X > MaxX) MaxX = X;
            if (Y < MinY) MinY = Y; if (Y > MaxY) MaxY = Y;
            if (Z < MinZ) MinZ = Z; if (Z > MaxZ) MaxZ = Z;
        }
        return {
            Min: [MinX, MinY, MinZ], Max: [MaxX, MaxY, MaxZ],
            Center: [(MinX + MaxX) / 2, (MinY + MaxY) / 2, (MinZ + MaxZ) / 2],
            Size: [MaxX - MinX, MaxY - MinY, MaxZ - MinZ]
        };
    }

    /** Concatenate another builder (optionally transformed and part-remapped). */
    Append(Other, Transform = null)
    {
        return this.AddRaw(Other.Positions, Other.Normals, Other.Uvs, Other.Indices, Other.Parts[0] ?? Part.Concrete, Transform);
    }
}
