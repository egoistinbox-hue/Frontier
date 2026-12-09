/*==========================================================================================================================================
                                                      GEOMETRYMATH.JS
==========================================================================================================================================*/
// Zero-dependency linear algebra + hashing + RNG for the Frontier City Block Studio.
// Column-major 4x4 matrices (identical layout to WebGL / three.js Matrix4) so the same
// geometry code can be executed headlessly in Node (proof renders) and inside the browser.

export const EPS = 1e-6;

/*------------------------------------------------------------------------------------------------------------------------
                                                    SCALARS & RANDOM
------------------------------------------------------------------------------------------------------------------------*/

export const Clamp = (V, Lo, Hi) => (V < Lo ? Lo : V > Hi ? Hi : V);
export const Lerp = (A, B, T) => A + (B - A) * T;
export const SmoothStep = (E0, E1, X) => {
    const T = Clamp((X - E0) / (E1 - E0 || EPS), 0, 1);
    return T * T * (3 - 2 * T);
};
export const Degrees = (Rad) => (Rad * 180) / Math.PI;
export const Radians = (Deg) => (Deg * Math.PI) / 180;

/** Deterministic 32-bit string hash (FNV-1a + avalanche) — stable across runs and platforms. */
export function HashString(Text)
{
    let H = 2166136261 >>> 0;
    for (let I = 0; I < Text.length; ++I)
    {
        H ^= Text.charCodeAt(I);
        H = Math.imul(H, 16777619) >>> 0;
    }
    H ^= H >>> 15; H = Math.imul(H, 2246822507) >>> 0;
    H ^= H >>> 13; H = Math.imul(H, 3266489909) >>> 0;
    return (H ^ (H >>> 16)) >>> 0;
}

/** Mulberry32 — small, fast, deterministic seeded PRNG with helpers. */
export class SeededRandom
{
    constructor(Seed = 1)
    {
        this.State = (typeof Seed === 'string' ? HashString(Seed) : (Seed >>> 0)) || 0x9e3779b9;
    }

    Next()
    {
        this.State = (this.State + 0x6d2b79f5) >>> 0;
        let T = this.State;
        T = Math.imul(T ^ (T >>> 15), T | 1);
        T ^= T + Math.imul(T ^ (T >>> 7), T | 61);
        return ((T ^ (T >>> 14)) >>> 0) / 4294967296;
    }

    Range(Min, Max) { return Min + (Max - Min) * this.Next(); }
    Int(Min, Max) { return Math.floor(this.Range(Min, Max + 1 - 1e-9)); }
    Pick(List) { return List[Math.floor(this.Next() * List.length) % List.length]; }
    Chance(Probability) { return this.Next() < Probability; }
    Sign() { return this.Next() < 0.5 ? -1 : 1; }
    /** Normal-ish distribution (sum of 3 uniforms) — stable, no tail outliers. */
    Bell(Spread = 1) { return ((this.Next() + this.Next() + this.Next()) / 3 - 0.5) * 2 * Spread; }
    Jitter(Amount) { return this.Range(-Amount, Amount); }
}

/*------------------------------------------------------------------------------------------------------------------------
                                                       VECTORS (plain arrays)
------------------------------------------------------------------------------------------------------------------------*/

export const V3 = (X = 0, Y = 0, Z = 0) => [X, Y, Z];
export const V3Add = (A, B) => [A[0] + B[0], A[1] + B[1], A[2] + B[2]];
export const V3Sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
export const V3Mul = (A, S) => [A[0] * S, A[1] * S, A[2] * S];
export const V3Dot = (A, B) => A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
export const V3Cross = (A, B) => [
    A[1] * B[2] - A[2] * B[1],
    A[2] * B[0] - A[0] * B[2],
    A[0] * B[1] - A[1] * B[0]
];
export const V3Len = (A) => Math.sqrt(A[0] * A[0] + A[1] * A[1] + A[2] * A[2]);
export function V3Norm(A)
{
    const L = V3Len(A) || 1;
    return [A[0] / L, A[1] / L, A[2] / L];
}
export const V3Lerp = (A, B, T) => [Lerp(A[0], B[0], T), Lerp(A[1], B[1], T), Lerp(A[2], B[2], T)];
export const V3Dist = (A, B) => V3Len(V3Sub(A, B));
export const V3Min = (A, B) => [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.min(A[2], B[2])];
export const V3Max = (A, B) => [Math.max(A[0], B[0]), Math.max(A[1], B[1]), Math.max(A[2], B[2])];

/*------------------------------------------------------------------------------------------------------------------------
                                              MATRICES (column-major 16 floats)
------------------------------------------------------------------------------------------------------------------------*/

export function Mat4Identity()
{
    return new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function Mat4Multiply(A, B)
{
    const Out = new Float64Array(16);
    for (let Col = 0; Col < 4; ++Col)
    {
        for (let Row = 0; Row < 4; ++Row)
        {
            Out[Col * 4 + Row] =
                A[0 * 4 + Row] * B[Col * 4 + 0] +
                A[1 * 4 + Row] * B[Col * 4 + 1] +
                A[2 * 4 + Row] * B[Col * 4 + 2] +
                A[3 * 4 + Row] * B[Col * 4 + 3];
        }
    }
    return Out;
}

export function Mat4Chain(...List)
{
    let Out = Mat4Identity();
    for (const M of List) Out = Mat4Multiply(Out, M);
    return Out;
}

export function Mat4Translation(X, Y, Z)
{
    const M = Mat4Identity();
    M[12] = X; M[13] = Y; M[14] = Z;
    return M;
}

export function Mat4Scale(X, Y = X, Z = X)
{
    const M = Mat4Identity();
    M[0] = X; M[5] = Y; M[10] = Z;
    return M;
}

export function Mat4RotationX(Angle)
{
    const C = Math.cos(Angle), S = Math.sin(Angle);
    const M = Mat4Identity();
    M[5] = C; M[6] = S; M[9] = -S; M[10] = C;
    return M;
}

export function Mat4RotationY(Angle)
{
    const C = Math.cos(Angle), S = Math.sin(Angle);
    const M = Mat4Identity();
    M[0] = C; M[2] = -S; M[8] = S; M[10] = C;
    return M;
}

export function Mat4RotationZ(Angle)
{
    const C = Math.cos(Angle), S = Math.sin(Angle);
    const M = Mat4Identity();
    M[0] = C; M[1] = S; M[4] = -S; M[5] = C;
    return M;
}

/** Quaternion (x, y, z, w) -> rotation matrix. */
export function Mat4FromQuaternion(Q)
{
    const [X, Y, Z, W] = Q;
    const X2 = X + X, Y2 = Y + Y, Z2 = Z + Z;
    const XX = X * X2, XY = X * Y2, XZ = X * Z2;
    const YY = Y * Y2, YZ = Y * Z2, ZZ = Z * Z2;
    const WX = W * X2, WY = W * Y2, WZ = W * Z2;
    const M = Mat4Identity();
    M[0] = 1 - (YY + ZZ); M[4] = XY - WZ;       M[8] = XZ + WY;
    M[1] = XY + WZ;       M[5] = 1 - (XX + ZZ); M[9] = YZ - WX;
    M[2] = XZ - WY;       M[6] = YZ + WX;       M[10] = 1 - (XX + YY);
    return M;
}

export function QuatFromAxisAngle(Axis, Angle)
{
    const A = V3Norm(Axis);
    const H = Angle * 0.5, S = Math.sin(H);
    return [A[0] * S, A[1] * S, A[2] * S, Math.cos(H)];
}

export function QuatMultiply(A, B)
{
    return [
        A[3] * B[0] + A[0] * B[3] + A[1] * B[2] - A[2] * B[1],
        A[3] * B[1] - A[0] * B[2] + A[1] * B[3] + A[2] * B[0],
        A[3] * B[2] + A[0] * B[1] - A[1] * B[0] + A[2] * B[3],
        A[3] * B[3] - A[0] * B[0] - A[1] * B[1] - A[2] * B[2]
    ];
}

export function QuatFromEuler(X, Y, Z)
{
    const CX = Math.cos(X * 0.5), SX = Math.sin(X * 0.5);
    const CY = Math.cos(Y * 0.5), SY = Math.sin(Y * 0.5);
    const CZ = Math.cos(Z * 0.5), SZ = Math.sin(Z * 0.5);
    return [
        SX * CY * CZ + CX * SY * SZ,
        CX * SY * CZ - SX * CY * SZ,
        CX * CY * SZ + SX * SY * CZ,
        CX * CY * CZ - SX * SY * SZ
    ];
}

export function QuatNormalize(Q)
{
    const L = Math.hypot(Q[0], Q[1], Q[2], Q[3]) || 1;
    return [Q[0] / L, Q[1] / L, Q[2] / L, Q[3] / L];
}

export function TransformPoint(M, P)
{
    const X = P[0], Y = P[1], Z = P[2];
    return [
        M[0] * X + M[4] * Y + M[8] * Z + M[12],
        M[1] * X + M[5] * Y + M[9] * Z + M[13],
        M[2] * X + M[6] * Y + M[10] * Z + M[14]
    ];
}

export function TransformDirection(M, D)
{
    const X = D[0], Y = D[1], Z = D[2];
    return [
        M[0] * X + M[4] * Y + M[8] * Z,
        M[1] * X + M[5] * Y + M[9] * Z,
        M[2] * X + M[6] * Y + M[10] * Z
    ];
}

export function Mat4Basis(Origin, Right, Up, Forward)
{
    const M = new Float64Array(16);
    M[0] = Right[0]; M[1] = Right[1]; M[2] = Right[2]; M[3] = 0;
    M[4] = Up[0]; M[5] = Up[1]; M[6] = Up[2]; M[7] = 0;
    M[8] = Forward[0]; M[9] = Forward[1]; M[10] = Forward[2]; M[11] = 0;
    M[12] = Origin[0]; M[13] = Origin[1]; M[14] = Origin[2]; M[15] = 1;
    return M;
}

/*------------------------------------------------------------------------------------------------------------------------
                                             TRIANGLE / POLYGON HELPERS
------------------------------------------------------------------------------------------------------------------------*/

export function TriangleNormal(A, B, C)
{
    const Ux = B[0] - A[0], Uy = B[1] - A[1], Uz = B[2] - A[2];
    const Vx = C[0] - A[0], Vy = C[1] - A[1], Vz = C[2] - A[2];
    const Nx = Uy * Vz - Uz * Vy;
    const Ny = Uz * Vx - Ux * Vz;
    const Nz = Ux * Vy - Uy * Vx;
    const L = Math.hypot(Nx, Ny, Nz);
    if (L < 1e-12) return [0, 1, 0];
    return [Nx / L, Ny / L, Nz / L];
}

export function TriangleArea(A, B, C)
{
    const Ux = B[0] - A[0], Uy = B[1] - A[1], Uz = B[2] - A[2];
    const Vx = C[0] - A[0], Vy = C[1] - A[1], Vz = C[2] - A[2];
    const Nx = Uy * Vz - Uz * Vy;
    const Ny = Uz * Vx - Ux * Vz;
    const Nz = Ux * Vy - Uy * Vx;
    return Math.hypot(Nx, Ny, Nz) * 0.5;
}

/** Fan-triangulate a convex polygon (CCW) into a flat array of triangles. */
export function TriangulateConvex(Poly)
{
    const Out = [];
    for (let I = 1; I < Poly.length - 1; ++I) Out.push([Poly[0], Poly[I], Poly[I + 1]]);
    return Out;
}

/** Ear-clipping triangulation for a simple (possibly concave) planar polygon.
 *  `Poly` is an array of [x, y] in plane space, CCW positive area. Returns index triples. */
export function TriangulatePolygon2D(Poly)
{
    const N = Poly.length;
    if (N < 3) return [];
    if (N === 3) return [[0, 1, 2]];

    const Indices = [];
    for (let I = 0; I < N; ++I) Indices.push(I);

    const Area2 = (A, B, C) => (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    const IsConvex = (A, B, C) => Area2(A, B, C) > 0;
    const PointInTriangle = (P, A, B, C) =>
    {
        const D1 = Area2(A, B, P), D2 = Area2(B, C, P), D3 = Area2(C, A, P);
        return D1 >= -1e-12 && D2 >= -1e-12 && D3 >= -1e-12;
    };

    // Ensure CCW ordering.
    let Signed = 0;
    for (let I = 0; I < N; ++I)
    {
        const A = Poly[I], B = Poly[(I + 1) % N];
        Signed += A[0] * B[1] - B[0] * A[1];
    }
    if (Signed < 0) Indices.reverse();

    const Tris = [];
    let Guard = 0;
    while (Indices.length > 3 && Guard++ < N * N + 64)
    {
        let Clipped = false;
        for (let I = 0; I < Indices.length; ++I)
        {
            const I0 = Indices[(I + Indices.length - 1) % Indices.length];
            const I1 = Indices[I];
            const I2 = Indices[(I + 1) % Indices.length];
            const A = Poly[I0], B = Poly[I1], C = Poly[I2];
            if (!IsConvex(A, B, C)) continue;
            let Contains = false;
            for (let K = 0; K < Indices.length; ++K)
            {
                const J = Indices[K];
                if (J === I0 || J === I1 || J === I2) continue;
                if (PointInTriangle(Poly[J], A, B, C)) { Contains = true; break; }
            }
            if (Contains) continue;
            Tris.push([I0, I1, I2]);
            Indices.splice(I, 1);
            Clipped = true;
            break;
        }
        if (!Clipped) break;
    }
    if (Indices.length === 3) Tris.push([Indices[0], Indices[1], Indices[2]]);
    return Tris;
}

/** Signed area of a 2D polygon (positive == CCW). */
export function PolygonArea2D(Poly)
{
    let Sum = 0;
    for (let I = 0; I < Poly.length; ++I)
    {
        const A = Poly[I], B = Poly[(I + 1) % Poly.length];
        Sum += A[0] * B[1] - B[0] * A[1];
    }
    return Sum * 0.5;
}

/** Orthonormal basis whose +Z is `Normal`. */
export function BasisFromNormal(Normal)
{
    const N = V3Norm(Normal);
    const Helper = Math.abs(N[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const Right = V3Norm(V3Cross(Helper, N));
    const Up = V3Cross(N, Right);
    return { N, Right, Up };
}
