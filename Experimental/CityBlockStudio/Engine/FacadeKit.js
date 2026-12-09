/*==========================================================================================================================================
                                                           FACADEKIT.JS
==========================================================================================================================================*/
// Architectural facade construction for the Frontier City Block Studio.
//
// Everything is authored in *face space*:  u = along the facade, v = up, w = outward normal.
// `FacadePage` converts face-space primitives into world-space triangles, so a single facade
// builder serves all four elevations, chamfered corners, saw-tooth roofs and set-back volumes.
//
// The kit is deliberately archaeological: it builds the *structure* (piers, slabs, spandrels,
// reveals, lintels, sills, cornices, parapets, copings, quoins, fire-escapes, downpipes,
// shopfronts, roller shutters, awnings, signage...) rather than "a box with windows", because
// the failure mode of procedural cities in warfare scenes is that the facade has no thickness
// and therefore cannot be fractured into believable wall panels.

import { Part } from './MeshBuilder.js';
import
{
    Clamp, Lerp, SmoothStep, EPS,
    V3Add, V3Sub, V3Mul, V3Norm, V3Cross, V3Dot, V3Lerp,
    BasisFromNormal, SeededRandom
} from './GeometryMath.js';

/*==========================================================================================================================
                                                 FACADE STYLE PROFILES
==========================================================================================================================*/
/**
 * Eight historically distinct facade systems. Each profile controls massing rhythm, window
 * archetype, ornament family and ground-floor programme, so a batch of generated buildings never
 * collapses into the same "cube with windows" look.
 */
export const FacadeStyleProfiles =
{
    prewarMasonry:
    {
        label: 'Pre-war masonry (1905-1939)',
        wallPart: Part.Wall, basePart: Part.Stone, trimPart: Part.Trim,
        bayWidth: [3.0, 3.9], floorHeight: [3.45, 3.95], groundHeight: [4.6, 5.8],
        window:
        {
            archetype: 'casementTransom', widthRatio: 0.46, height: 2.0, sillHeight: 0.85,
            headHeight: 0.42, reveal: 0.22, mullions: 2, transom: 0.34, frameWidth: 0.07,
            frameDepth: 0.10, sillProjection: 0.10, lintel: 'flat', arch: 0
        },
        band: { height: 0.28, depth: 0.10, part: Part.Trim, everyFloor: true },
        cornice: { height: 0.62, projection: 0.62, dentils: true, brackets: true, banded: 3 },
        parapet: { height: 1.10, coping: 0.16, pierEvery: 3 },
        quoins: { width: 0.48, blockHeight: 0.58 },
        pilasterEvery: 0, balconyChance: 0.0, fireEscape: 0.55, plinth: 0.8,
        ground: 'storefront', roof: 'tar', mech: 0.8
    },

    midcenturyCurtain:
    {
        label: 'Mid-century curtain wall (1956-1974)',
        wallPart: Part.Concrete, basePart: Part.Stone, trimPart: Part.Metal,
        bayWidth: [1.45, 1.75], floorHeight: [3.55, 3.75], groundHeight: [4.2, 5.2],
        window:
        {
            archetype: 'curtainWall', widthRatio: 0.94, height: 2.55, sillHeight: 0.72,
            headHeight: 0.30, reveal: 0.06, mullions: 1, transom: 0, frameWidth: 0.075,
            frameDepth: 0.16, sillProjection: 0.0, lintel: 'none', arch: 0, spandrel: 0.86
        },
        band: { height: 0.0, depth: 0.0, part: Part.Metal, everyFloor: false },
        cornice: { height: 0.34, projection: 0.24, dentils: false, brackets: false, banded: 1 },
        parapet: { height: 0.95, coping: 0.0, pierEvery: 0 },
        quoins: null, pilasterEvery: 0, balconyChance: 0.0, fireEscape: 0.0, plinth: 0.55,
        ground: 'lobby', roof: 'tar', mech: 1.0
    },

    brutalistConcrete:
    {
        label: 'Brutalist exposed concrete (1962-1980)',
        wallPart: Part.Concrete, basePart: Part.Concrete, trimPart: Part.Concrete,
        bayWidth: [3.4, 4.6], floorHeight: [3.6, 4.1], groundHeight: [5.0, 6.4],
        window:
        {
            archetype: 'punchedDeep', widthRatio: 0.62, height: 2.25, sillHeight: 1.05,
            headHeight: 0.55, reveal: 0.52, mullions: 1, transom: 0.55, frameWidth: 0.06,
            frameDepth: 0.12, sillProjection: 0.0, lintel: 'none', arch: 0, ribs: 3
        },
        band: { height: 0.42, depth: 0.0, part: Part.Concrete, everyFloor: true },
        cornice: { height: 0.0, projection: 0.0, dentils: false, brackets: false, banded: 0 },
        parapet: { height: 1.35, coping: 0.10, pierEvery: 2 },
        quoins: null, pilasterEvery: 1, balconyChance: 0.18, fireEscape: 0.0, plinth: 0.35,
        ground: 'lobby', roof: 'gravel', mech: 1.0
    },

    sashVictorian:
    {
        label: 'Victorian / Edwardian row-house (1880-1910)',
        wallPart: Part.Wall, basePart: Part.Stone, trimPart: Part.Trim,
        bayWidth: [2.6, 3.1], floorHeight: [3.5, 3.9], groundHeight: [3.5, 4.0],
        window:
        {
            archetype: 'doubleHung', widthRatio: 0.52, height: 2.15, sillHeight: 0.75,
            headHeight: 0.35, reveal: 0.26, mullions: 1, transom: 0.22, frameWidth: 0.065,
            frameDepth: 0.09, sillProjection: 0.12, lintel: 'segmental', arch: 0.26
        },
        band: { height: 0.20, depth: 0.16, part: Part.Trim, everyFloor: true },
        cornice: { height: 0.72, projection: 0.72, dentils: true, brackets: true, banded: 2 },
        parapet: { height: 0.85, coping: 0.14, pierEvery: 4 },
        quoins: { width: 0.36, blockHeight: 0.5 }, pilasterEvery: 0, balconyChance: 0.0,
        fireEscape: 0.0, plinth: 0.95, ground: 'residential', roof: 'slate', mech: 0.25,
        bayWindow: 0.55, stoop: true
    },

    modernTower:
    {
        label: 'Contemporary office tower (1998-2024)',
        wallPart: Part.Concrete, basePart: Part.Stone, trimPart: Part.Metal,
        bayWidth: [1.55, 1.85], floorHeight: [3.95, 4.25], groundHeight: [6.2, 7.6],
        window:
        {
            archetype: 'ribbonFin', widthRatio: 0.97, height: 2.9, sillHeight: 0.62,
            headHeight: 0.45, reveal: 0.05, mullions: 2, transom: 0, frameWidth: 0.05,
            frameDepth: 0.10, sillProjection: 0.0, lintel: 'none', arch: 0, fins: 1, spandrel: 0.55
        },
        band: { height: 0.0, depth: 0.0, part: Part.Metal, everyFloor: false },
        cornice: { height: 0.55, projection: 0.30, dentils: false, brackets: false, banded: 2 },
        parapet: { height: 1.20, coping: 0.12, pierEvery: 0 },
        quoins: null, pilasterEvery: 0, balconyChance: 0.0, fireEscape: 0.0, plinth: 0.5,
        ground: 'lobby', roof: 'planted', mech: 1.0
    },

    decoSetback:
    {
        label: 'Art Deco setback tower (1928-1942)',
        wallPart: Part.Wall, basePart: Part.Stone, trimPart: Part.Trim,
        bayWidth: [2.2, 2.75], floorHeight: [3.5, 3.8], groundHeight: [5.0, 6.2],
        window:
        {
            archetype: 'decoStrip', widthRatio: 0.62, height: 1.95, sillHeight: 0.95,
            headHeight: 0.30, reveal: 0.28, mullions: 3, transom: 0.28, frameWidth: 0.06,
            frameDepth: 0.10, sillProjection: 0.06, lintel: 'chevron', arch: 0, chevron: true
        },
        band: { height: 0.22, depth: 0.06, part: Part.Trim, everyFloor: true },
        cornice: { height: 0.85, projection: 0.40, dentils: true, brackets: true, banded: 4 },
        parapet: { height: 0.95, coping: 0.18, pierEvery: 2 },
        quoins: { width: 0.55, blockHeight: 0.44 }, pilasterEvery: 1, balconyChance: 0.0,
        fireEscape: 0.15, plinth: 0.9, ground: 'storefront', roof: 'tar', mech: 0.7
    },

    warehouse:
    {
        label: 'Industrial warehouse / loft (1890-1955)',
        wallPart: Part.Wall, basePart: Part.Stone, trimPart: Part.Metal,
        bayWidth: [3.6, 4.8], floorHeight: [4.2, 4.9], groundHeight: [5.4, 6.6],
        window:
        {
            archetype: 'archedWarehouse', widthRatio: 0.44, height: 2.5, sillHeight: 0.9,
            headHeight: 0.30, reveal: 0.30, mullions: 3, transom: 0.5, frameWidth: 0.075,
            frameDepth: 0.12, sillProjection: 0.06, lintel: 'archedBrick', arch: 0.55
        },
        band: { height: 0.34, depth: 0.14, part: Part.Trim, everyFloor: true },
        cornice: { height: 0.48, projection: 0.50, dentils: true, brackets: false, banded: 2 },
        parapet: { height: 0.95, coping: 0.15, pierEvery: 3 },
        quoins: null, pilasterEvery: 1, balconyChance: 0.0, fireEscape: 1.0, plinth: 1.0,
        ground: 'dock', roof: 'sawtooth', mech: 0.6
    },

    cornerShops:
    {
        label: 'Mixed-use corner block (1920-1975)',
        wallPart: Part.Wall, basePart: Part.Stone, trimPart: Part.Trim,
        bayWidth: [3.1, 3.7], floorHeight: [3.3, 3.7], groundHeight: [4.4, 5.4],
        window:
        {
            archetype: 'casementTransom', widthRatio: 0.58, height: 1.85, sillHeight: 0.85,
            headHeight: 0.30, reveal: 0.16, mullions: 2, transom: 0.30, frameWidth: 0.065,
            frameDepth: 0.09, sillProjection: 0.09, lintel: 'flat', arch: 0
        },
        band: { height: 0.24, depth: 0.08, part: Part.Trim, everyFloor: true },
        cornice: { height: 0.52, projection: 0.45, dentils: true, brackets: false, banded: 2 },
        parapet: { height: 0.80, coping: 0.14, pierEvery: 3 },
        quoins: { width: 0.42, blockHeight: 0.5 }, pilasterEvery: 0, balconyChance: 0.42,
        fireEscape: 0.30, plinth: 0.7, ground: 'shops', roof: 'tar', mech: 0.5
    }
};

export const FacadeStyleIds = Object.keys(FacadeStyleProfiles);

/*==========================================================================================================================
                                                    FACADE PAGE
==========================================================================================================================*/
/**
 * One flat elevation of one massing volume. Converts face-space (u, v, w) into world space and
 * provides welded box / panel / prism / cylinder emitters, all with correctly oriented normals.
 */
export class FacadePage
{
    constructor(Builder, Frame)
    {
        this.B = Builder;
        this.Origin = Frame.Origin;            // world point at u = 0, v = base
        this.Normal = V3Norm(Frame.Normal);      // outward
        this.Up = V3Norm(Frame.Up ?? [0, 1, 0]);
        this.Right = V3Norm(V3Cross(this.Up, this.Normal));
        this.Width = Frame.Width;
        this.Height = Frame.Height;
        this.UvScale = Frame.UvScale ?? 0.5;
        this.VolumeId = Frame.VolumeId ?? 0;
        this.FaceId = Frame.FaceId ?? 0;
        this.FaceName = Frame.FaceName ?? 'face';
        this.KeepOutOfHoles = true;
    }

    Point(U, V, W = 0)
    {
        return [
            this.Origin[0] + this.Right[0] * U + this.Up[0] * V + this.Normal[0] * W,
            this.Origin[1] + this.Right[1] * U + this.Up[1] * V + this.Normal[1] * W,
            this.Origin[2] + this.Right[2] * U + this.Up[2] * V + this.Normal[2] * W
        ];
    }

    Uv(U, V)
    {
        return [U * this.UvScale, V * this.UvScale];
    }

    /** Single planar face (one-sided) at depth W. */
    Panel(U0, U1, V0, V1, W, PartId, Bulge = 0)
    {
        const A = this.Point(U0, V0, W), B = this.Point(U1, V0, W);
        const C = this.Point(U1, V1, W), D = this.Point(U0, V1, W);
        const UvA = this.Uv(U0, V0), UvB = this.Uv(U1, V0), UvC = this.Uv(U1, V1), UvD = this.Uv(U0, V1);
        if (Math.abs(Bulge) > 1e-5) this.B.AddBulgedQuad(A, B, C, D, Bulge, 4, UvA, UvB, UvC, UvD, PartId);
        else this.B.AddQuad(A, B, C, D, UvA, UvB, UvC, UvD, PartId);
        return this;
    }

    /** Inverted planar face (towards the viewer looking from inside). */
    PanelBack(U0, U1, V0, V1, W, PartId)
    {
        const A = this.Point(U0, V0, W), B = this.Point(U1, V0, W);
        const C = this.Point(U1, V1, W), D = this.Point(U0, V1, W);
        const Uv = (U, V) => this.Uv(U, V);
        this.B.AddQuad(D, C, B, A, Uv(U0, V1), Uv(U1, V1), Uv(U1, V0), Uv(U0, V0), PartId);
        return this;
    }

    /** Face-aligned box. WIn/WOut may be negative (recessed). */
    Box(U0, U1, V0, V1, WIn, WOut, PartId, Options = {})
    {
        if (U1 - U0 < 1e-4 || V1 - V0 < 1e-4 || Math.abs(WOut - WIn) < 1e-4) return this;
        const UvScale = Options.UvScale ?? this.UvScale;
        const Bulge = Options.Bulge ?? 0;
        const Segs = Options.BulgeSegments ?? 3;
        const Skip = Options.SkipFaces || '';
        const P = (U, V, W) => this.Point(U, V, W);
        // Front (+w)
        if (!Skip.includes('+w'))
        {
            const A = P(U0, V0, WOut), B = P(U1, V0, WOut), C = P(U1, V1, WOut), D = P(U0, V1, WOut);
            if (Math.abs(Bulge) > 1e-5)
                this.B.AddBulgedQuad(A, B, C, D, Bulge, Segs, this.Uv(U0, V0), this.Uv(U1, V0), this.Uv(U1, V1), this.Uv(U0, V1), PartId);
            else
                this.B.AddQuad(A, B, C, D, this.Uv(U0, V0), this.Uv(U1, V0), this.Uv(U1, V1), this.Uv(U0, V1), PartId);
        }
        if (!Skip.includes('-w'))
            this.B.AddQuad(P(U1, V0, WIn), P(U0, V0, WIn), P(U0, V1, WIn), P(U1, V1, WIn),
                this.Uv(U1, V0), this.Uv(U0, V0), this.Uv(U0, V1), this.Uv(U1, V1), PartId);
        if (!Skip.includes('+u'))
            this.B.AddQuad(P(U1, V0, WIn), P(U1, V1, WIn), P(U1, V1, WOut), P(U1, V0, WOut),
                this.Uv(V0, WIn), this.Uv(V1, WIn), this.Uv(V1, WOut), this.Uv(V0, WOut), PartId);
        if (!Skip.includes('-u'))
            this.B.AddQuad(P(U0, V0, WOut), P(U0, V1, WOut), P(U0, V1, WIn), P(U0, V0, WIn),
                this.Uv(V0, WOut), this.Uv(V1, WOut), this.Uv(V1, WIn), this.Uv(V0, WIn), PartId);
        if (!Skip.includes('+v'))
            this.B.AddQuad(P(U0, V1, WIn), P(U0, V1, WOut), P(U1, V1, WOut), P(U1, V1, WIn),
                this.Uv(U0, WIn), this.Uv(U0, WOut), this.Uv(U1, WOut), this.Uv(U1, WIn), PartId);
        if (!Skip.includes('-v'))
            this.B.AddQuad(P(U0, V0, WOut), P(U0, V0, WIn), P(U1, V0, WIn), P(U1, V0, WOut),
                this.Uv(U0, WOut), this.Uv(U0, WIn), this.Uv(U1, WIn), this.Uv(U1, WOut), PartId);
        return this;
    }

    /** Vertical cylinder standing on the facade (downpipes, columns, chimneys, bollards). */
    Cylinder(U, VBase, Radius, Height, Segments, PartId, Options = {})
    {
        const CX = this.Point(U, VBase, Options.W ?? 0);
        const Sides = Math.max(5, Segments | 0);
        const RTop = Options.RadiusTop ?? Radius;
        for (let I = 0; I < Sides; ++I)
        {
            const A0 = (I / Sides) * Math.PI * 2, A1 = ((I + 1) / Sides) * Math.PI * 2;
            const Ring = (Ang, R, V) =>
            {
                const Uu = U + Math.cos(Ang) * R;
                const Ww = (Options.W ?? 0) + Math.sin(Ang) * R;
                return this.Point(Uu, VBase + V, Ww);
            };
            const B0 = Ring(A0, Radius, 0), B1 = Ring(A1, Radius, 0);
            const T0 = Ring(A0, RTop, Height), T1 = Ring(A1, RTop, Height);
            const NA = V3Norm(V3Sub(B0, this.Point(U, VBase, Options.W ?? 0)));
            const NB = V3Norm(V3Sub(B1, this.Point(U, VBase, Options.W ?? 0)));
            this.B.AddTriangle(B0, T0, T1, [I / Sides, 0], [I / Sides, Height], [(I + 1) / Sides, Height], PartId, [NA, NA, NB]);
            this.B.AddTriangle(B0, T1, B1, [I / Sides, 0], [(I + 1) / Sides, Height], [(I + 1) / Sides, 0], PartId, [NA, NB, NB]);
            if (Options.Cap !== false)
                this.B.AddTriangle(this.Point(U, VBase + Height, Options.W ?? 0), T0, T1, [0, 0], [0, 0], [0, 0], PartId);
        }
        return this;
    }

    /** Extruded polygon profile in (u, v), spanning WIn..WOut (e.g. arched heads, ramp walls). */
    Prism(ProfileUv, WIn, WOut, PartId)
    {
        const N = ProfileUv.length;
        for (let I = 0; I < N; ++I)
        {
            const A = ProfileUv[I], B = ProfileUv[(I + 1) % N];
            const A0 = this.Point(A[0], A[1], WIn), A1 = this.Point(A[0], A[1], WOut);
            const B0 = this.Point(B[0], B[1], WIn), B1 = this.Point(B[0], B[1], WOut);
            const UvA = this.Uv(A[0], A[1]), UvB = this.Uv(B[0], B[1]);
            this.B.AddQuad(A0, A1, B1, B0, UvA, UvA, UvB, UvB, PartId);
        }
        return this;
    }
}

/*==========================================================================================================================
                                                  GEOMETRY PREDICATES
==========================================================================================================================*/

/** True when the face-space point (U, V) falls inside any blast/spall hole. */
export function InsideHole(Holes, U, V, Margin = 0)
{
    if (!Holes || Holes.length === 0) return false;
    for (let I = 0; I < Holes.length; ++I)
    {
        const H = Holes[I];
        const Dx = (U - H.U) / (H.Rx * (1 + Margin));
        const Dy = (V - H.V) / (H.Ry * (1 + Margin));
        const Dist = Math.sqrt(Dx * Dx + Dy * Dy);
        if (Dist >= 1.35) continue;
        // Ragged blast edge: modulate the ellipse radius with a few angular harmonics so the
        // crater never reads as a mathematical ellipse (which is what makes procedural damage
        // look "cut out" instead of torn).
        const Ang = Math.atan2(Dy, Dx);
        const S1 = H.N1 ?? 0.18, P1 = H.P1 ?? 0.0;
        const S2 = H.N2 ?? 0.1, P2 = H.P2 ?? 1.3;
        const Rag = 1 + S1 * Math.sin(3 * Ang + P1) + S2 * Math.sin(7 * Ang + P2) + S2 * 0.7 * Math.sin(11 * Ang + P1 * 2.1);
        if (Dist < Rag) return true;
    }
    return false;
}

/** Does the axis-aligned face-space rect intersect any hole? */
export function RectHitsHole(Holes, U0, U1, V0, V1)
{
    if (!Holes || Holes.length === 0) return false;
    const CU = (U0 + U1) / 2, CV = (V0 + V1) / 2;
    const RU = (U1 - U0) / 2, RV = (V1 - V0) / 2;
    for (const H of Holes)
    {
        const Du = Math.abs(CU - H.U) - (RU + H.Rx);
        const Dv = Math.abs(CV - H.V) - (RV + H.Ry);
        if (Du < 0 && Dv < 0) return true;
    }
    return false;
}

/** Split a wall rect into segments, dropping the parts swallowed by holes. Used when a page is
 *  damaged so the remaining wall shows a ragged, chewed edge instead of a clean rectangle. */
export function EmitRectAvoidingHoles(Page, U0, U1, V0, V1, WIn, WOut, PartId, Holes, Segment = 0.28)
{
    if (!Holes || Holes.length === 0 || !RectHitsHole(Holes, U0, U1, V0, V1))
    {
        Page.Box(U0, U1, V0, V1, WIn, WOut, PartId);
        return;
    }
    const Cols = Math.max(1, Math.ceil((U1 - U0) / Segment));
    const Rows = Math.max(1, Math.ceil((V1 - V0) / Math.max(Segment, 0.22)));
    const Du = (U1 - U0) / Cols, Dv = (V1 - V0) / Rows;
    for (let C = 0; C < Cols; ++C)
    {
        for (let R = 0; R < Rows; ++R)
        {
            const A0 = U0 + C * Du, A1 = A0 + Du;
            const B0 = V0 + R * Dv, B1 = B0 + Dv;
            const CU = (A0 + A1) / 2, CV = (B0 + B1) / 2;
            if (RectHitsHole(Holes, A0, A1, B0, B1)) continue;
            // Edge tiles next to a hole are pushed in a little: blast spalling.
            const Near = Holes.some(H => Math.hypot((CU - H.U) / H.Rx, (CV - H.V) / H.Ry) < 1.55);
            const Out = Near ? WOut - 0.055 : WOut;
            Page.Box(A0, A1, B0, B1, WIn, Out, PartId);
        }
    }
}

/*==========================================================================================================================
                                                     WINDOW UNITS
==========================================================================================================================*/
/** Window condition states — driven by the building's damage profile. */
export const WindowState =
{
    Intact: 0,
    Shattered: 1,
    Missing: 2,
    Boarded: 3,
    BlownOut: 4
};

/**
 * Emit a single window bay. Rect is face-space {U0, U1, V0, V1}.
 * Returns metadata used later for interior insertion & window-light decals.
 */
export function EmitWindow(Page, Rect, Spec, Rng, State, DamageHoles)
{
    const B = Page.B;
    const { U0, U1, V0, V1 } = Rect;
    const W = Spec.window;
    const Trim = Spec.trimPart;
    const Reveal = W.reveal;
    const FrameW = W.frameWidth;
    const FrameD = W.frameDepth;
    const Uc = (U0 + U1) / 2, Vc = (V0 + V1) / 2;
    const Wu = U1 - U0, Hv = V1 - V0;

    // --- reveal (splayed opening sides); the back face is kept so a missing pane reads as a void.
    const RevealPart = Spec.wallPart;
    Page.Box(U0 - 0.001, U0 + 0.002, V0, V1, -Reveal, 0.0, RevealPart);
    Page.Box(U1 - 0.002, U1 + 0.001, V0, V1, -Reveal, 0.0, RevealPart);
    Page.Box(U0, U1, V0 - 0.001, V0 + 0.002, -Reveal, 0.0, RevealPart);
    Page.Box(U0, U1, V1 - 0.002, V1 + 0.001, -Reveal, 0.0, RevealPart);
    // deep inner lining (so a shattered window reads as a hole, not a decal)
    Page.PanelBack(U0, U1, V0, V1, -Reveal, Spec.wallPart);

    // --- head / lintel / arch
    if (W.arch > 0.01)
    {
        const ArchH = Math.min(W.arch, Hv * 0.42);
        const Segs = 7;
        const ArcPts = [];
        for (let I = 0; I <= Segs; ++I)
        {
            const T = I / Segs;
            const Ang = Math.PI * T;
            ArcPts.push([Uc - Math.cos(Ang) * (Wu / 2 + FrameW), V1 + Math.sin(Ang) * ArchH]);
        }
        // brick soldier course following the arch
        for (let I = 0; I < Segs; ++I)
        {
            const A = ArcPts[I], C = ArcPts[I + 1];
            const InA = [Uc - Math.cos((I / Segs) * Math.PI) * (Wu / 2), V1 + Math.sin((I / Segs) * Math.PI) * ArchH * 0.92];
            const InC = [Uc - Math.cos(((I + 1) / Segs) * Math.PI) * (Wu / 2), V1 + Math.sin(((I + 1) / Segs) * Math.PI) * ArchH * 0.92];
            const P0 = Page.Point(A[0], A[1], 0.02), P1 = Page.Point(C[0], C[1], 0.02);
            const P2 = Page.Point(InC[0], InC[1], -0.10), P3 = Page.Point(InA[0], InA[1], -0.10);
            B.AddQuad(P0, P1, P2, P3, [0, 0], [1, 0], [1, 1], [0, 1], Spec.trimPart);
        }
        // spandrel infill corners above the arch
        Page.Box(U0, Uc - Wu / 2 - FrameW, V1, V1 + ArchH * 0.62, -0.12, 0, Spec.wallPart);
        Page.Box(Uc + Wu / 2 + FrameW, U1, V1, V1 + ArchH * 0.62, -0.12, 0, Spec.wallPart);
    }
    else if (W.lintel === 'flat' || W.lintel === 'chevron')
    {
        Page.Box(U0 - 0.09, U1 + 0.09, V1, V1 + (W.headHeight || 0.3), -0.05, 0.055, Trim);
        if (W.lintel === 'chevron')
        {
            // stepped chevron ornament over the head
            const Steps = 3;
            for (let I = 0; I < Steps; ++I)
            {
                const Inset = I * 0.09;
                Page.Box(U0 + Inset, U1 - Inset, V1 + (W.headHeight || 0.3) + I * 0.055, V1 + (W.headHeight || 0.3) + (I + 1) * 0.055, -0.02, 0.075 - I * 0.015, Trim);
            }
        }
    }
    else if (W.lintel === 'segmental' || W.lintel === 'archedBrick')
    {
        const Rows = 3, Segs = 9;
        const Rise = W.arch > 0.01 ? W.arch : 0.16;
        for (let R = 0; R < Rows; ++R)
        {
            const Inset = R * 0.075;
            for (let I = 0; I < Segs; ++I)
            {
                const T0 = I / Segs, T1 = (I + 1) / Segs;
                const A0 = Math.PI * T0, A1 = Math.PI * T1;
                const Rad = Wu / 2 + Inset;
                const Pt = (Ang, Extra) => [Uc - Math.cos(Ang) * Rad, V1 + Math.sin(Ang) * Rise * (1 + Extra * 0.05) + Inset * 0.35];
                const A = Pt(A0, R), C = Pt(A1, R);
                const P0 = Page.Point(A[0], A[1], 0.045 - R * 0.012);
                const P1 = Page.Point(C[0], C[1], 0.045 - R * 0.012);
                const P2 = Page.Point(C[0], C[1] - 0.075, 0.045 - R * 0.012);
                const P3 = Page.Point(A[0], A[1] - 0.075, 0.045 - R * 0.012);
                B.AddQuad(P0, P1, P2, P3, [0, 0], [1, 0], [1, 1], [0, 1], Spec.trimPart);
            }
        }
        // haunch infill
        Page.Box(U0, U1, V1 + Rise * 0.55, V1 + Rise + 0.10, -0.1, 0, Spec.wallPart);
    }
    else
    {
        // deep punched opening, optional drip channel above
        Page.Box(U0 - 0.06, U1 + 0.06, V1, V1 + 0.06, -Reveal * 0.5, 0.0, Spec.wallPart);
    }

    // --- sill (projecting, slightly sloped)
    const SillP = W.sillProjection ?? 0.08;
    if (SillP > 0.005)
    {
        Page.Box(U0 - 0.10, U1 + 0.10, V0 - 0.075, V0, -0.06, SillP, Trim);
        // lower apron / stool support
        Page.Box(U0 - 0.04, U1 + 0.04, V0 - 0.13, V0 - 0.075, -0.04, SillP * 0.55, Trim);
    }

    // --- glazing assembly
    const Gw0 = -Reveal * 0.55;
    const GlassPart = Part.Glass;
    const Mull = W.mullions ?? 1;
    const Transom = W.transom ?? 0;

    if (State === WindowState.Boarded)
    {
        // plywood / plank boarding, slightly rotated and overlapping, nailed to the reveal
        const Planks = 4 + Math.floor(Rng.Next() * 3);
        for (let I = 0; I < Planks; ++I)
        {
            const T0 = I / Planks, T1 = (I + 1) / Planks;
            const Y0 = V0 + T0 * Hv + Rng.Jitter(0.01);
            const Y1 = V0 + T1 * Hv + Rng.Jitter(0.01);
            const Skew = Rng.Range(-0.035, 0.035);
            Page.Box(U0 - 0.02, U1 + 0.02, Y0, Y1 - 0.012, Gw0 - 0.045, Gw0 - 0.005, Part.Wood, { UvScale: 1.2 });
            if (Rng.Chance(0.5))
                Page.Panel(U0 + Rng.Range(0.05, 0.2), U0 + Rng.Range(0.2, 0.4), Y0 + 0.05, Y0 + 0.09, Gw0 - 0.049, Part.Metal);
            void Skew;
        }
    }
    else
    {
        // frame perimeter
        Page.Box(U0, U0 + FrameW, V0, V1, Gw0 - FrameD, Gw0, Trim);
        Page.Box(U1 - FrameW, U1, V0, V1, Gw0 - FrameD, Gw0, Trim);
        Page.Box(U0, U1, V0, V0 + FrameW, Gw0 - FrameD, Gw0, Trim);
        Page.Box(U0, U1, V1 - FrameW, V1, Gw0 - FrameD, Gw0, Trim);
        // vertical mullions
        if (Mull > 1)
        {
            for (let I = 1; I < Mull; ++I)
            {
                const Mu = U0 + (U1 - U0) * (I / Mull);
                Page.Box(Mu - FrameW * 0.45, Mu + FrameW * 0.45, V0, V1, Gw0 - FrameD, Gw0, Trim);
            }
        }
        // horizontal transom
        if (Transom > 0.02)
        {
            const Ty = V1 - Hv * Transom;
            Page.Box(U0, U1, Ty - FrameW * 0.5, Ty + FrameW * 0.5, Gw0 - FrameD, Gw0, Trim);
        }
        // sash meeting rail (double-hung) + panel divisions
        if (W.archetype === 'doubleHung')
        {
            const My = V0 + Hv * 0.52;
            Page.Box(U0, U1, My - FrameW * 0.9, My + FrameW * 0.9, Gw0 - FrameD * 1.1, Gw0 + 0.005, Trim);
        }
        if (W.archetype === 'curtainWall' || W.archetype === 'ribbonFin')
        {
            // spandrel panel below the vision glass
            const Sp = W.spandrel ?? 0.6;
            Page.Box(U0, U1, V0, V0 + Hv * Sp, -0.02, 0.02, Part.Metal);
        }
        if (W.archetype === 'punchedDeep')
        {
            // horizontal light shelf + interior blind box
            Page.Box(U0, U1, V0 + Hv * 0.66, V0 + Hv * 0.66 + 0.06, Gw0 - 0.02, Gw0 + 0.03, Part.Metal);
        }

        // --- glass or absence of it
        if (State === WindowState.Intact)
        {
            Page.Panel(U0 + FrameW, U1 - FrameW, V0 + FrameW, V1 - FrameW, Gw0 + 0.012, GlassPart);
        }
        else if (State === WindowState.Shattered)
        {
            // surviving shard field along the perimeter of the pane
            const EdgeCount = 7 + Math.floor(Rng.Next() * 6);
            for (let I = 0; I < EdgeCount; ++I)
            {
                const Side = I % 4;
                let A, Bp, C;
                const Along = Rng.Range(0.05, 0.95);
                const Depth = Rng.Range(0.05, 0.30);
                if (Side === 0) { A = [Lerp(U0, U1, Along), V0]; Bp = [Lerp(U0, U1, Along + Rng.Range(-0.1, 0.12)), V0]; C = [Lerp(U0, U1, Along), V0 + Hv * Depth]; }
                else if (Side === 1) { A = [Lerp(U0, U1, Along), V1]; Bp = [Lerp(U0, U1, Along + Rng.Range(-0.1, 0.12)), V1]; C = [Lerp(U0, U1, Along), V1 - Hv * Depth]; }
                else if (Side === 2) { A = [U0, Lerp(V0, V1, Along)]; Bp = [U0, Lerp(V0, V1, Along + Rng.Range(-0.1, 0.12))]; C = [U0 + (U1 - U0) * Depth, Lerp(V0, V1, Along)]; }
                else { A = [U1, Lerp(V0, V1, Along)]; Bp = [U1, Lerp(V0, V1, Along + Rng.Range(-0.1, 0.12))]; C = [U1 - (U1 - U0) * Depth, Lerp(V0, V1, Along)]; }
                const P0 = Page.Point(A[0], A[1], Gw0 + 0.01);
                const P1 = Page.Point(Bp[0], Bp[1], Gw0 + 0.01);
                const P2 = Page.Point(C[0], C[1], Gw0 + 0.01);
                B.AddTriangle(P0, P1, P2, [0, 0], [1, 0], [0, 1], GlassPart);
            }
        }
        else
        {
            // Missing / BlownOut — black interior void and torn glazing remnants
            Page.PanelBack(U0, U1, V0, V1, -Reveal - 0.02, Part.Concrete);
            if (State === WindowState.BlownOut)
            {
                // frame prised outward, hanging off one hinge
                Page.Box(U0, U0 + FrameW, V1 - 0.55, V1, Gw0 - FrameD, Gw0, Trim);
            }
        }
    }

    // --- secondary detail: window AC unit, planter, vent, sign
    if (Spec.windowAC && Rng.Chance(0.16) && State !== WindowState.Boarded && Hv > 1.2)
    {
        const Aw = Math.min(0.62, Wu * 0.42);
        const Au0 = Uc - Aw / 2 + Rng.Jitter(0.05);
        Page.Box(Au0, Au0 + Aw, V0 - 0.05, V0 + 0.42, -0.05, 0.34, Part.Metal);
        Page.Box(Au0 + 0.05, Au0 + Aw - 0.05, V0 + 0.05, V0 + 0.36, 0.34, 0.345, Part.Metal);
        Page.Box(Au0 + 0.02, Au0 + Aw - 0.02, V0 - 0.09, V0 - 0.05, -0.02, 0.30, Part.Metal);
    }

    return { U0, U1, V0, V1, State, Center: Page.Point(Uc, Vc, Gw0) };
}

/*==========================================================================================================================
                                                    FACADE BUILDER
==========================================================================================================================*/
/**
 * Build one complete elevation.
 *
 * Order matters: the *openings* (windows, shopfronts, louvres) are laid out first, the masonry
 * body is then emitted as coursed rows with those openings and every blast crater subtracted —
 * giving the wall genuine thickness and real holes — and only afterwards are the windows, trims,
 * cornices and appendages fitted into the holes. That subtraction is what lets the fracture stage
 * carve believable wall panels instead of breaking a solid box.
 *
 *  Page   : FacadePage
 *  Spec   : resolved style profile + instance overrides
 *  Rng    : SeededRandom for this building
 *  Ctx    : { DamageHoles, DamageProfile, FireEscape, BuildingId }
 */
export function BuildFacade(Page, Spec, Rng, Ctx = {})
{
    const B = Page.B;
    const Holes = Ctx.DamageHoles || [];
    const W = Page.Width;
    const FloorList = Spec.Floors;
    const WallPart = Spec.wallPart;
    const BasePart = Spec.basePart;
    const Trim = Spec.trimPart;
    const BayWidth = Spec.BayWidth;
    const BayCount = Math.max(1, Math.round(W / BayWidth));
    const ActualBay = W / BayCount;
    const UAt = (I) => I * ActualBay;
    const WindowList = [];

    /*------------------------------------------------------------------------------------------
                                    1. LAY OUT ALL OPENINGS
    ------------------------------------------------------------------------------------------*/
    const Openings = [];
    const WindowSlots = [];
    for (let F = 0; F < FloorList.length; ++F)
    {
        const Floor = FloorList[F];
        if (Floor.Kind === 'ground')
        {
            for (let I = 0; I < BayCount; ++I)
                Openings.push(GroundOpeningRect(Spec, Floor, UAt(I), UAt(I + 1), I, BayCount));
            continue;
        }
        if (Floor.Kind === 'mech')
        {
            for (let I = 0; I < BayCount; ++I)
            {
                const U0 = UAt(I) + ActualBay * 0.09, U1 = UAt(I + 1) - ActualBay * 0.09;
                Openings.push({ U0, U1, V0: Floor.Y0 + 0.45, V1: Floor.Y1 - 0.30, Kind: 'louvre' });
            }
            continue;
        }
        const Win = Spec.window;
        const WinH = Math.min(Win.height, (Floor.Y1 - Floor.Y0) - Win.sillHeight - Win.headHeight - 0.15);
        const Vb = Floor.Y0 + Win.sillHeight;
        const Vt = Vb + Math.max(0.6, WinH);
        for (let I = 0; I < BayCount; ++I)
        {
            const BU0 = UAt(I), BU1 = UAt(I + 1);
            let U0, U1;
            if (Win.archetype === 'curtainWall' || Win.archetype === 'ribbonFin')
            {
                U0 = BU0 + 0.035; U1 = BU1 - 0.035;
            }
            else
            {
                const Ww = ActualBay * Win.widthRatio;
                const Uc = (BU0 + BU1) / 2;
                U0 = Uc - Ww / 2; U1 = Uc + Ww / 2;
            }
            const Rect = { U0, U1, V0: Vb, V1: Vt };
            const Hit = HoleOverlapFraction(Holes, Rect);
            if (Hit > 0.45)
            {
                WindowSlots.push({ Rect, Floor, Bay: I, Destroyed: true });
                // the blast already removed this part of the wall, but widen the crater a touch
                continue;
            }
            Openings.push({ ...Rect, Kind: 'window' });
            WindowSlots.push({ Rect, Floor, Bay: I, Destroyed: false });
        }
    }

    /*------------------------------------------------------------------------------------------
                              2. MASONRY BODY WITH REAL HOLES
    ------------------------------------------------------------------------------------------*/
    EmitMasonryBody(Page, Openings, Holes, WallPart, Rng, {
        Thickness: Spec.wallThickness ?? 0.30,
        RowHeight: Spec.wallRowHeight ?? 0.78,
        BayWidth: ActualBay
    });

    /*------------------------------------------------------------------------------------------
                                    3. PLINTH / BASE COURSE
    ------------------------------------------------------------------------------------------*/
    if (Spec.plinth > 0.01)
    {
        EmitRectAvoidingHoles(Page, 0, W, 0, Spec.plinth, -0.09, 0.06, BasePart, Holes, 0.5);
        Page.Box(0, W, Spec.plinth, Spec.plinth + 0.05, -0.07, 0.11, Trim, { SkipFaces: '-w' });
    }

    /*------------------------------------------------------------------------------------------
                              4. PIERS / PILASTERS / QUOINS (relief)
    ------------------------------------------------------------------------------------------*/
    if (Spec.pilasterEvery > 0)
    {
        for (let I = 0; I <= BayCount; I += Spec.pilasterEvery)
        {
            const Pw = Math.min(0.55, ActualBay * 0.15);
            const U = Clamp(UAt(I), Pw, W - Pw);
            EmitRectAvoidingHoles(Page, U - Pw, U + Pw, Spec.plinth, Page.Height, -0.02, 0.15, Spec.pilasterPart ?? WallPart, Holes, 0.4);
            Page.Box(U - Pw - 0.02, U + Pw + 0.02, Page.Height - 0.30, Page.Height - 0.06, 0.02, 0.19, Trim);
        }
    }
    if (Spec.quoins)
    {
        const Qw = Spec.quoins.width;
        const Qh = Spec.quoins.blockHeight;
        const Blocks = Math.floor((Page.Height - Spec.plinth) / Qh);
        for (let S = 0; S < 2; ++S)
        {
            for (let I = 0; I < Blocks; ++I)
            {
                const V0 = Spec.plinth + I * Qh;
                const Long = (I % 2 === 0) ? Qw : Qw * 0.72;
                const U0 = S === 0 ? 0 : W - Long;
                if (RectHitsHole(Holes, U0, U0 + Long, V0, V0 + Qh * 0.92)) continue;
                Page.Box(U0, U0 + Long, V0 + 0.02, V0 + Qh * 0.9, 0.0, 0.085, Trim, { UvScale: 1.1 });
            }
        }
    }

    /*------------------------------------------------------------------------------------------
                                5. FLOOR BANDS + WINDOWS + BALCONIES
    ------------------------------------------------------------------------------------------*/
    for (const Slot of WindowSlots)
    {
        const Floor = Slot.Floor;
        const Rect = Slot.Rect;
        if (Slot.Destroyed)
        {
            EmitDestructionWindow(Page, Rect, Spec, Rng);
            continue;
        }
        const State = PickWindowState(Rng, Ctx, Floor, Slot.Bay, BayCount);
        const Info = EmitWindow(Page, Rect, Spec, Rng, State, Holes);
        WindowList.push(Info);
        const IsTop = Floor === FloorList[FloorList.length - 1];
        if (Spec.balcony && Spec.balcony.chance > 0 && !IsTop && Floor.Kind === 'floor' && Rng.Chance(Spec.balcony.chance))
            BuildBalcony(Page, Spec, Rng, Rect, Floor);
        if (Spec.styleId === 'sashVictorian' && Rng.Chance(0.3))
            Page.Box(Rect.U0 - 0.05, Rect.U1 + 0.05, Rect.V0 - 0.24, Rect.V0 - 0.04, 0.0, 0.24, Part.Metal);
        // deep sill flower boxes / meter cabinets
        if (Spec.styleId === 'cornerShops' && Rng.Chance(0.18))
            Page.Box(Rect.U0 - 0.12, Rect.U1 + 0.12, Rect.V0 - 0.34, Rect.V0 - 0.06, 0.0, 0.26, Part.Wood);
    }

    for (const Floor of FloorList)
    {
        if (Floor.Kind !== 'floor' && Floor.Kind !== 'mech') continue;
        if (Spec.band && Spec.band.everyFloor)
        {
            const Bh = Spec.band.height;
            EmitRectAvoidingHoles(Page, 0, W, Floor.Y0, Floor.Y0 + Bh, -0.05, Spec.band.depth, Spec.band.part, Holes, 0.55);
        }
    }

    // louvre panels for mechanical storeys
    for (const Floor of FloorList)
    {
        if (Floor.Kind !== 'mech') continue;
        for (let I = 0; I < BayCount; ++I)
        {
            const U0 = UAt(I) + ActualBay * 0.09, U1 = UAt(I + 1) - ActualBay * 0.09;
            const V1 = Floor.Y1 - 0.30;
            Page.Box(U0, U1, Floor.Y0 + 0.45, V1, -0.26, -0.03, Part.Metal, { SkipFaces: '-w' });
            const Slats = Math.max(3, Math.round((V1 - Floor.Y0 - 0.45) / 0.22));
            for (let K = 0; K < Slats; ++K)
            {
                const Vv = Lerp(Floor.Y0 + 0.50, V1 - 0.08, K / Slats);
                Page.Box(U0 + 0.03, U1 - 0.03, Vv, Vv + 0.06, -0.33, -0.20, Part.Metal);
            }
        }
    }

    /*------------------------------------------------------------------------------------------
                                       6. GROUND FLOOR PROGRAMME
    ------------------------------------------------------------------------------------------*/
    BuildGroundFloor(Page, Spec, Rng, Ctx, { BayCount, ActualBay, Floor: FloorList[0] });

    /*------------------------------------------------------------------------------------------
                                          7. FIRE ESCAPE
    ------------------------------------------------------------------------------------------*/
    if (Ctx.FireEscape && FloorList.length > 3) BuildFireEscape(Page, Spec, Rng, FloorList);

    /*------------------------------------------------------------------------------------------
                                        8. CORNICE / CROWN
    ------------------------------------------------------------------------------------------*/
    if (Spec.cornice && Spec.cornice.height > 0.01)
        BuildCornice(Page, Spec, Rng);

    /*------------------------------------------------------------------------------------------
                                     9. PARAPET + COPING + ROOF EDGE
    ------------------------------------------------------------------------------------------*/
    if (Spec.parapet && Spec.parapet.height > 0.01)
    {
        const P = Spec.parapet;
        const Py0 = Page.Height;
        EmitRectAvoidingHoles(Page, 0, W, Py0, Py0 + P.height, -0.32, 0.04, WallPart, Holes, 0.5);
        if (P.coping > 0.01)
        {
            Page.Box(-0.01, W + 0.01, Py0 + P.height, Py0 + P.height + P.coping, -0.36, 0.10, Trim, { UvScale: 0.9 });
            Page.Box(-0.01, W + 0.01, Py0 + P.height - 0.05, Py0 + P.height, -0.365, 0.06, Trim);
        }
        if (P.pierEvery > 0)
        {
            for (let I = 0; I <= BayCount; I += P.pierEvery)
            {
                const U = Clamp(UAt(I), 0.22, W - 0.22);
                Page.Box(U - 0.22, U + 0.22, Py0, Py0 + P.height + 0.22, -0.34, 0.07, WallPart);
                Page.Box(U - 0.26, U + 0.26, Py0 + P.height + 0.22, Py0 + P.height + 0.30, -0.36, 0.11, Trim);
            }
        }
    }

    /*------------------------------------------------------------------------------------------
                                    10. DOWNPIPES / CONDUITS / HOARDING
    ------------------------------------------------------------------------------------------*/
    if (Spec.downpipes !== false && Rng.Chance(0.8))
    {
        const Count = Math.max(1, Math.round(W / 13));
        for (let I = 0; I < Count; ++I)
        {
            const U = Clamp(W * (0.16 + 0.68 * Rng.Next()), 0.7, W - 0.7);
            Page.Cylinder(U, Spec.plinth * 0.7, 0.055, Page.Height - Spec.plinth * 0.7 - 0.5, 8, Part.Metal, { W: 0.14 });
            for (let K = 1; K <= 3; ++K)
            {
                const V = Spec.plinth + (Page.Height - Spec.plinth) * (K / 4);
                Page.Box(U - 0.09, U + 0.09, V, V + 0.05, 0.07, 0.21, Part.Metal);
            }
        }
    }

    return { WindowList, BayCount, ActualBay };
}

/*==========================================================================================================================
                                              MASONRY BODY WITH HOLES
==========================================================================================================================*/

/** Ground-floor opening rectangle for shopfronts / garage doors (shared by the wall body and the
 *  shopfront builder so the glass and the masonry hole always agree). */
export function GroundOpeningRect(Spec, Floor, U0, U1, BayIndex, BayCount)
{
    const Bul = 0.55;
    const Fascia = 0.72;
    const V0 = Floor.Y0;
    const V1 = Floor.Y1;
    const Mode = (Spec.ground === 'dock') ? (BayIndex % 2 === 1 ? 'shop' : 'garage') : (Spec.ground === 'garage' ? 'garage' : 'shop');
    const A = U0 + (U1 - U0) * 0.06, B = U1 - (U1 - U0) * 0.06;
    if (Mode === 'garage')
    {
        const Uc = (A + B) / 2;
        const DoorW = (B - A) * 0.94;
        return { U0: Uc - DoorW / 2, U1: Uc + DoorW / 2, V0: V0, V1: V1 - 0.42, Kind: 'garage' };
    }
    return { U0: A, U1: B, V0: V0 + Bul, V1: V1 - Fascia - 0.14, Kind: 'storefront' };
}

/** Fraction (0..1) of a rect covered by blast holes — used to decide "window destroyed". */
export function HoleOverlapFraction(Holes, Rect)
{
    if (!Holes || Holes.length === 0) return 0;
    let Best = 0;
    const Steps = 4;
    for (const H of Holes)
    {
        let Inside = 0, Total = 0;
        for (let I = 0; I <= Steps; ++I)
        {
            for (let J = 0; J <= Steps; ++J)
            {
                const U = Lerp(Rect.U0, Rect.U1, I / Steps);
                const V = Lerp(Rect.V0, Rect.V1, J / Steps);
                Total++;
                if (InsideHole([H], U, V)) Inside++;
            }
        }
        Best = Math.max(Best, Inside / Total);
    }
    return Best;
}

/**
 * Coursed masonry body. The elevation is diced into horizontal courses of varying height; each
 * course is clipped against every window opening, shopfront and blast crater, then the surviving
 * segments are extruded into the wall thickness. Segments bordering a crater lose a random corner
 * and gain a spall chip, so the breach reads as torn masonry instead of a boolean subtraction.
 */
export function EmitMasonryBody(Page, Openings, Holes, PartId, Rng, Options = {})
{
    const W = Page.Width;
    const H = Page.Height;
    const Thickness = Options.Thickness ?? 0.30;
    const RowBase = Options.RowHeight ?? 0.78;
    const SkipRow = Options.SkipRanges || [];
    if (H < 0.1) return;

    const Rows = [];
    let V = 0;
    let RowIndex = 0;
    while (V < H - 1e-3)
    {
        const Jitter = Hash01(Page.VolumeId * 131 + Page.FaceId * 17 + RowIndex * 7);
        const Hh = RowBase * (0.72 + 0.55 * Jitter);
        const V1 = Math.min(H, V + Hh);
        Rows.push([V, V1]);
        V = V1;
        RowIndex++;
    }

    for (const [V0, V1] of Rows)
    {
        let Skip = false;
        for (const R of SkipRow) if (V0 >= R[0] - 1e-3 && V1 <= R[1] + 1e-3) { Skip = true; break; }
        if (Skip) continue;
        const Vm = (V0 + V1) * 0.5;
        const Blocks = [];
        for (const O of Openings)
        {
            if (V1 < O.V0 - 0.01 || V0 > O.V1 + 0.01) continue;
            Blocks.push([O.U0 - 0.05, O.U1 + 0.05]);
        }
        for (const Hh of Holes)
        {
            const Dv = (Vm - Hh.V) / (Hh.Ry * 1.02);
            if (Math.abs(Dv) >= 1.0) continue;
            const Half = Hh.Rx * Math.sqrt(Math.max(0, 1 - Dv * Dv)) * 1.03;
            Blocks.push([Hh.U - Half, Hh.U + Half]);
        }
        Blocks.sort((A, B) => A[0] - B[0]);
        const Merged = [];
        for (const Bk of Blocks)
        {
            if (Merged.length && Bk[0] <= Merged[Merged.length - 1][1] + 0.01)
                Merged[Merged.length - 1][1] = Math.max(Merged[Merged.length - 1][1], Bk[1]);
            else Merged.push([Bk[0], Bk[1]]);
        }
        let Cursor = 0;
        const Emit = (U0, U1) =>
        {
            const Len = U1 - U0;
            if (Len < 0.09) return;
            // masonry never quite survives a blast intact: shrink + tilt the block next to a crater
            const Mid = (U0 + U1) * 0.5;
            const NearCrater = Holes && Holes.some(H => Math.hypot((Mid - H.U) / H.Rx, (Vm - H.V) / H.Ry) < 1.25);
            const WOut = NearCrater ? -0.012 - 0.02 * Hash01(U0 * 91 + V0 * 13) : 0.0;
            Page.Box(U0, U1, V0 + (NearCrater ? 0.012 : 0), V1 - (NearCrater ? 0.014 : 0), -Thickness, WOut, PartId, { SkipFaces: '-w' });
            if (NearCrater && Hash01(U0 * 17 + V1 * 29) > 0.45)
            {
                // spall chip clinging to the lip of the breach
                const ChipW = Math.min(Len * 0.6, 0.28);
                const CU0 = Hash01(U0 * 7 + V0 * 3) > 0.5 ? U0 : U1 - ChipW;
                Page.Box(CU0, CU0 + ChipW, V0, V0 + (V1 - V0) * 0.55, -0.02, 0.055, PartId, { SkipFaces: '-w' });
            }
        };
        for (const [B0, B1] of Merged)
        {
            if (B0 > Cursor) Emit(Cursor, Math.min(B0, W));
            Cursor = Math.max(Cursor, B1);
        }
        if (Cursor < W) Emit(Cursor, W);
    }
}

/** Deterministic 0..1 hash used for masonry irregularities (keeps proofs reproducible). */
export function Hash01(N)
{
    let X = Math.imul(N | 0 ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
    X ^= X >>> 13; X = Math.imul(X, 0xc2b2ae35) >>> 0; X ^= X >>> 16;
    return (X >>> 0) / 4294967296;
}

/*==========================================================================================================================
                                                CORNICE / FIRE ESCAPE
==========================================================================================================================*/
export function BuildCornice(Page, Spec)
{
    const C = Spec.cornice;
    const W = Page.Width;
    const Cy = Page.Height - C.height;
    for (let Band = 0; Band < 3; ++Band)
    {
        const Inset = Band * 0.10;
        const Proj = C.projection * (1 - Band * 0.24);
        Page.Box(Inset, W - Inset, Cy + Band * (C.height / 3), Cy + (Band + 1) * (C.height / 3) - 0.02,
            -0.02, Proj, Spec.trimPart, { UvScale: 1.0 });
    }
    if (C.dentils)
    {
        const Count = Math.max(4, Math.floor(W / 0.34));
        for (let I = 0; I < Count; ++I)
        {
            const U = Lerp(0.06, W - 0.06, I / Math.max(1, Count - 1));
            Page.Box(U - 0.05, U + 0.05, Cy - 0.17, Cy, C.projection * 0.60, C.projection * 0.72, Spec.trimPart);
        }
    }
    if (C.brackets)
    {
        const Count = Math.max(2, Math.round(W / 2.6));
        for (let I = 0; I <= Count; ++I)
        {
            const U = Lerp(0.18, W - 0.18, I / Count);
            Page.Box(U - 0.10, U + 0.10, Cy - 0.66, Cy, 0.0, C.projection * 0.84, Spec.trimPart);
            Page.Box(U - 0.07, U + 0.07, Cy - 0.34, Cy, 0.02, C.projection * 1.02, Spec.trimPart);
        }
    }
}

export function BuildFireEscape(Page, Spec, Rng, FloorList)
{
    const B = Page.B;
    const W = Page.Width;
    const FeU0 = Math.min(W * 0.24, W - 3.8);
    const FeU1 = Math.min(W - 0.3, FeU0 + 3.4);
    if (FeU1 - FeU0 < 1.6) return;
    const Depth = 1.05;
    const RailH = 0.98;
    for (let F = 1; F < FloorList.length - 1; ++F)
    {
        const Floor = FloorList[F];
        const Py = Floor.Y0 + 0.05;
        Page.Box(FeU0, FeU1, Py, Py + 0.045, 0.24, Depth, Part.Metal, { UvScale: 2.2 });
        // grid of grate slats for readability at distance
        const Slats = Math.round((FeU1 - FeU0) / 0.34);
        for (let I = 0; I < Slats; ++I)
        {
            const U = Lerp(FeU0 + 0.04, FeU1 - 0.04, (I + 0.5) / Slats);
            Page.Box(U - 0.07, U + 0.07, Py + 0.045, Py + 0.055, 0.26, Depth - 0.02, Part.Metal);
        }
        const Posts = Math.round((FeU1 - FeU0) / 0.75);
        for (let I = 0; I <= Posts; ++I)
        {
            const U = Lerp(FeU0 + 0.03, FeU1 - 0.03, I / Posts);
            Page.Box(U - 0.018, U + 0.018, Py + 0.045, Py + RailH, Depth - 0.05, Depth - 0.012, Part.Metal);
        }
        Page.Box(FeU0, FeU1, Py + RailH, Py + RailH + 0.04, Depth - 0.075, Depth - 0.005, Part.Metal);
        Page.Box(FeU0, FeU1, Py + RailH * 0.5, Py + RailH * 0.5 + 0.028, Depth - 0.07, Depth - 0.01, Part.Metal);
        for (const U of [FeU0 + 0.02, FeU1 - 0.02])
        {
            Page.Box(U - 0.02, U + 0.02, Py + 0.045, Py + RailH, 0.25, Depth - 0.02, Part.Metal);
            Page.Box(U - 0.022, U + 0.022, Py + RailH, Py + RailH + 0.04, 0.25, Depth, Part.Metal);
        }
        // diagonal stair flight to the storey above (alternating direction)
        if (F < FloorList.length - 2)
        {
            const Rise = FloorList[F + 1].Y0 - Floor.Y0;
            const Run = 2.4;
            const Dir = (F % 2 === 0) ? 1 : -1;
            const SU0 = Dir > 0 ? FeU1 - Run - 0.55 : FeU0 + 0.55;
            const Steps = 10;
            for (let S = 0; S < Steps; ++S)
            {
                const T0 = S / Steps, T1 = (S + 1) / Steps;
                const Su0 = SU0 + Dir * Run * T0, Su1 = SU0 + Dir * Run * T1;
                const Sv0 = Py + Rise * T0, Sv1 = Py + Rise * T1;
                Page.Box(Math.min(Su0, Su1), Math.max(Su0, Su1), Sv0, Sv1, 0.26, 0.62, Part.Metal);
            }
            const A = Page.Point(SU0, Py + 0.02, 0.27);
            const Bp = Page.Point(SU0 + Dir * Run, Py + Rise + 0.02, 0.27);
            B.AddBeam(A, Bp, 0.045, 0.20, Part.Metal);
        }
    }
}

/*==========================================================================================================================
                                             GROUND FLOOR PROGRAMMES
==========================================================================================================================*/
/**
 * Ground floor is a separate programme, not "taller windows": shopfronts with stall risers and
 * fascia signage, roller-shuttered loading bays, restaurant fronts with awnings, glazed office
 * lobbies with entrance canopies and turnstile recesses, or Victorian stoops and area railings.
 * Geometry is fitted into the openings already subtracted from the masonry body.
 */
export function BuildGroundFloor(Page, Spec, Rng, Ctx, Info)
{
    const B = Page.B;
    const { BayCount, ActualBay, Floor } = Info;
    const V0 = Floor.Y0;
    const V1 = Floor.Y1;
    const Trim = Spec.trimPart;
    const Kind = Spec.ground;

    for (let I = 0; I < BayCount; ++I)
    {
        const U0 = I * ActualBay, U1 = (I + 1) * ActualBay;
        const Rect = GroundOpeningRect(Spec, Floor, U0, U1, I, BayCount);
        if (Rect.Kind === 'garage') BuildLoadingBay(Page, Spec, Rng, Rect);
        else BuildStorefront(Page, Spec, Rng, Rect, Kind);
    }

    // --- pilaster rhythm between bays (ground floor reads with more relief than the floors above)
    for (let I = 0; I <= BayCount; ++I)
    {
        const U = Clamp(I * ActualBay, 0.20, Page.Width - 0.20);
        Page.Box(U - 0.20, U + 0.20, V0, V1 - 0.34, -0.06, 0.20, Spec.wallPart);
        Page.Box(U - 0.24, U + 0.24, V1 - 0.40, V1 - 0.28, 0.06, 0.26, Trim);
        Page.Box(U - 0.24, U + 0.24, V0, V0 + 0.42, -0.04, 0.14, Spec.basePart);
    }

    // --- entrance canopy for lobbies / offices
    if (Kind === 'lobby' && Rng.Chance(0.7))
    {
        const Cw = Math.min(Page.Width * 0.52, 7.0);
        const Cx = Page.Width * 0.5;
        const Ch = V1 - 0.62;
        Page.Box(Cx - Cw / 2, Cx + Cw / 2, Ch, Ch + 0.26, 0.0, 2.3, Trim);
        Page.Box(Cx - Cw / 2 - 0.08, Cx + Cw / 2 + 0.08, Ch - 0.09, Ch, 0.0, 2.38, Part.Metal);
        Page.Box(Cx - Cw / 2 - 0.08, Cx + Cw / 2 + 0.08, Ch + 0.26, Ch + 0.40, 0.0, 0.16, Part.Metal);
        for (const S of [-1, 1])
        {
            const U = Cx + S * (Cw / 2 - 0.45);
            B.AddBeam(Page.Point(U, Ch + 0.30, 0.06), Page.Point(U, Ch + 1.45, 2.0), 0.04, 0.04, Part.Metal);
        }
        // illuminated entrance mat + step
        Page.Box(Cx - 1.4, Cx + 1.4, V0 - 0.02, V0 + 0.05, -0.10, 1.9, Part.Asphalt);
    }

    // --- services along the base: condensers, meter cabinets, standpipes, bollards
    const Extras = 2 + Math.floor(Rng.Next() * 4);
    for (let I = 0; I < Extras; ++I)
    {
        const U = Rng.Range(0.45, Page.Width - 0.45);
        const R = Rng.Next();
        if (R < 0.3)
        {
            Page.Box(U - 0.30, U + 0.30, V0 + 0.92, V0 + 1.38, 0.0, 0.34, Part.Metal);
            Page.Box(U - 0.26, U + 0.26, V0 + 1.38, V0 + 1.42, 0.0, 0.36, Part.Metal);
        }
        else if (R < 0.55)
        {
            Page.Box(U - 0.17, U + 0.17, V0 + 0.78, V0 + 1.30, 0.0, 0.17, Part.Metal);
            Page.Box(U - 0.14, U + 0.14, V0 + 1.16, V0 + 1.22, 0.17, 0.19, Part.Wood);
        }
        else if (R < 0.78)
        {
            Page.Cylinder(U, V0, 0.052, 1.0, 8, Part.Metal, { W: 0.32 });
            Page.Box(U - 0.13, U + 0.13, V0 + 1.0, V0 + 1.07, 0.20, 0.45, Part.Metal);
        }
        else
        {
            Page.Box(U - 0.15, U + 0.15, V0, V0 + 0.64, 0.0, 0.19, Part.Metal);
            Page.Box(U - 0.12, U + 0.12, V0 + 0.50, V0 + 0.56, 0.19, 0.21, Part.Wood);
        }
    }
}

function BuildStorefront(Page, Spec, Rng, Rect, Kind)
{
    const B = Page.B;
    const { U0, U1, V0, V1 } = Rect;
    const Trim = Spec.trimPart;
    const Uc = (U0 + U1) / 2;
    const Gw = -0.17;
    const Mull = Math.max(2, Math.round((U1 - U0) / 1.05));
    const MullionW = 0.05;

    // stall riser + recessed plinth inside the opening
    Page.Box(U0, U1, V0, V0 + 0.10, -0.34, 0.02, Spec.basePart);
    // shop glazing
    Page.Panel(U0 + 0.04, U1 - 0.04, V0 + 0.10, V1, Gw, Part.Glass);
    Page.Panel(U0 + 0.04, U1 - 0.04, V0 + 0.10, V1, Gw - 0.02, Part.Glass);
    // mullions + head + cill
    for (let P = 0; P <= Mull; ++P)
    {
        const U = Lerp(U0, U1, P / Mull);
        Page.Box(U - MullionW / 2, U + MullionW / 2, V0, V1, Gw - 0.13, Gw + 0.015, Part.Metal);
    }
    Page.Box(U0, U1, V0, V0 + 0.075, Gw - 0.13, Gw + 0.015, Part.Metal);
    Page.Box(U0, U1, V1 - 0.075, V1, Gw - 0.13, Gw + 0.015, Part.Metal);
    const TransY = Lerp(V0, V1, 0.74);
    Page.Box(U0, U1, TransY - 0.035, TransY + 0.035, Gw - 0.13, Gw + 0.01, Part.Metal);

    // fascia / signage band above the opening (sits in the masonry band)
    const FasciaV0 = V1 + 0.02, FasciaV1 = V1 + 0.55;
    Page.Box(U0 - 0.06, U1 + 0.06, FasciaV0, FasciaV1, -0.12, 0.13, Trim, { UvScale: 0.8 });
    if (Rng.Chance(0.62))
    {
        const Letters = 4 + Math.floor(Rng.Next() * 6);
        const SignW = Math.min((U1 - U0) * 0.66, Letters * 0.32);
        const S0 = Uc - SignW / 2;
        const Sy0 = FasciaV0 + 0.10, Sy1 = FasciaV1 - 0.10;
        Page.Box(S0 - 0.06, S0 + SignW + 0.06, Sy0 - 0.05, Sy1 + 0.05, 0.12, 0.16, Part.Wood);
        for (let L = 0; L < Letters; ++L)
        {
            const Lu = S0 + (L + 0.5) * (SignW / Letters);
            const Lw = (SignW / Letters) * 0.60;
            const Lh = (Sy1 - Sy0) * Rng.Range(0.5, 0.78);
            Page.Box(Lu - Lw / 2, Lu + Lw / 2, Sy0 + (Sy1 - Sy0 - Lh) / 2, Sy0 + (Sy1 - Sy0 + Lh) / 2, 0.16, 0.19, Trim);
        }
    }

    // recessed entrance door in the middle bay
    const DoorW = Math.min(1.5, (U1 - U0) * 0.44);
    const D0 = Uc - DoorW / 2, D1 = Uc + DoorW / 2;
    if (Kind !== 'residential')
    {
        Page.Box(D0 - 0.05, D0, V0, V1, -0.44, -0.14, Part.Metal);
        Page.Box(D1, D1 + 0.05, V0, V1, -0.44, -0.14, Part.Metal);
        Page.Box(D0, D1, V1 - 0.11, V1, -0.44, -0.14, Part.Metal);
        Page.Box(D0 + 0.04, D1 - 0.04, V0 + 0.16, V1 - 0.16, -0.40, -0.375, Part.Glass, { SkipFaces: '+w' });
        Page.Box(D0 + 0.05, D1 - 0.05, V0 + 0.10, V0 + 0.16, -0.42, -0.36, Part.Metal);
        Page.Box(D0 - 0.12, D1 + 0.12, V0 - 0.02, V0 + 0.10, -0.46, 0.34, Part.Stone);
        Page.Box(D1 - 0.24, D1 - 0.17, V0 + 0.95, V0 + 1.26, -0.36, -0.30, Part.Metal);
        // interior darkness behind the door so it does not read as a mirror
        Page.PanelBack(D0 + 0.04, D1 - 0.04, V0 + 0.16, V1 - 0.16, -0.52, Part.Concrete);
    }
    else
    {
        // residential entrance: panelled door, fanlight, house number, stoop railings
        Page.Box(D0, D1, V0, V1 - 0.45, -0.30, -0.16, Part.Wood);
        Page.Box(D0 + 0.06, D1 - 0.06, V0 + 0.55, V0 + 1.25, -0.16, -0.14, Part.Wood, { SkipFaces: '+w' });
        Page.Box(D0, D1, V1 - 0.42, V1 - 0.10, -0.28, -0.18, Part.Glass);
        Page.Cylinder(D1 - 0.16, V0 + 1.02, 0.03, 0.12, 6, Part.Metal, { W: -0.22 });
        Page.Box(D0 - 0.10, D1 + 0.10, V0 + 0.34, V0 + 0.42, 0.0, 0.30, Part.Stone);
        for (const U of [D0 - 0.14, D1 + 0.14])
        {
            Page.Box(U - 0.02, U + 0.02, V0 + 0.42, V0 + 1.10, 0.24, 0.28, Part.Metal);
        }
    }

    // --- awning / canvas canopy over some bays
    if (Rng.Chance(Kind === 'shops' ? 0.55 : 0.3))
    {
        const Out = 1.2;
        const Ay = V1 + 0.62;
        const A0 = Page.Point(U0 - 0.04, Ay, 0.04);
        const A1 = Page.Point(U1 + 0.04, Ay, 0.04);
        const A2 = Page.Point(U1 + 0.04, Ay - 0.44, Out);
        const A3 = Page.Point(U0 - 0.04, Ay - 0.44, Out);
        B.AddQuad(A0, A1, A2, A3, [0, 0], [3, 0], [3, 1], [0, 1], Part.Wood);
        B.AddQuad(A3, A2, A1, A0, [0, 1], [3, 1], [3, 0], [0, 0], Part.Wood);
        const V0p = Page.Point(U0 - 0.04, Ay - 0.44, Out);
        const V1p = Page.Point(U1 + 0.04, Ay - 0.44, Out);
        const V2p = Page.Point(U1 + 0.04, Ay - 0.66, Out);
        const V3p = Page.Point(U0 - 0.04, Ay - 0.66, Out);
        B.AddQuad(V0p, V1p, V2p, V3p, [0, 0], [3, 0], [3, 0.45], [0, 0.45], Part.Wood);
        for (const U of [U0 + 0.12, U1 - 0.12])
            B.AddBeam(Page.Point(U, Ay - 0.5, 0.05), Page.Point(U, Ay - 0.02, Out - 0.04), 0.04, 0.04, Part.Metal);
    }
}

function BuildLoadingBay(Page, Spec, Rng, Rect)
{
    const { U0, U1, V0, V1 } = Rect;
    const B = Page.B;
    const DoorW = U1 - U0;
    // shutter curtain, recessed behind the reveal
    Page.Box(U0, U1, V0, V1, -0.30, -0.24, Part.Metal, { UvScale: 1.4 });
    const Slats = Math.max(4, Math.floor((V1 - V0) / 0.115));
    for (let S = 0; S < Slats; ++S)
    {
        const Sy = V0 + 0.04 + S * ((V1 - V0 - 0.1) / Slats);
        Page.Box(U0 + 0.02, U1 - 0.02, Sy, Sy + 0.085, -0.24, -0.205, Part.Metal);
    }
    // shutter box housing at the head + guide rails
    Page.Box(U0 - 0.14, U1 + 0.14, V1, V1 + 0.34, -0.38, 0.05, Part.Metal);
    Page.Box(U0 - 0.10, U0 + 0.02, V0, V1, -0.38, -0.02, Part.Metal);
    Page.Box(U1 - 0.02, U1 + 0.10, V0, V1, -0.38, -0.02, Part.Metal);
    // dock bumpers + threshold plate
    for (const T of [0.18, 0.82])
    {
        Page.Box(Lerp(U0, U1, T) - 0.16, Lerp(U0, U1, T) + 0.16, V0 + 0.42, V0 + 0.78, 0.0, 0.22, Part.Asphalt);
    }
    Page.Box(U0, U1, V0 - 0.03, V0 + 0.05, -0.30, 0.26, Part.Metal);
    // small personnel door cut into the shutter run
    if (Rng.Chance(0.45))
    {
        const Du0 = U1 - 1.1;
        Page.Box(Du0, Du0 + 0.9, V0, V0 + 2.05, -0.19, -0.16, Part.Metal);
        Page.Box(Du0 + 0.08, Du0 + 0.82, V0 + 0.45, V0 + 1.35, -0.165, -0.155, Part.Metal);
    }
    // loading ramp and faded bay markings
    Page.Box(U0 + 0.1, U1 - 0.1, V0 - 0.02, V0 + 0.16, -0.30, 1.35, Part.Concrete);
    if (Rng.Chance(0.5))
        Page.Panel(U0 + 0.2, U0 + 0.5, V0 + 0.4, V0 + 1.7, 0.02, Part.Rubble);
    void DoorW; void B;
}

/*==========================================================================================================================
                                                    BALCONIES
==========================================================================================================================*/
function BuildBalcony(Page, Spec, Rng, Rect, Floor)
{
    const B = Page.B;
    const Depth = Spec.balcony.depth;
    const W = (Rect.U1 - Rect.U0) + 0.5;
    const Uc = (Rect.U0 + Rect.U1) / 2;
    const U0 = Uc - W / 2, U1 = Uc + W / 2;
    const SlabY = Rect.V0 - 0.30;
    // slab
    Page.Box(U0, U1, SlabY - 0.12, SlabY, 0.0, Depth, Part.Concrete);
    Page.Box(U0 - 0.04, U1 + 0.04, SlabY - 0.15, SlabY - 0.12, 0.0, Depth + 0.03, Part.Trim);
    // balustrade
    const RailH = 1.02;
    const Style = Spec.balcony.railing ?? 'iron';
    if (Style === 'iron')
    {
        for (let I = 0; I <= Math.round(W / 0.16); ++I)
        {
            const U = Lerp(U0 + 0.05, U1 - 0.05, I / Math.round(W / 0.16));
            Page.Box(U - 0.012, U + 0.012, SlabY, SlabY + RailH, Depth - 0.06, Depth - 0.03, Part.Metal);
        }
        Page.Box(U0, U1, SlabY + RailH, SlabY + RailH + 0.045, Depth - 0.09, Depth - 0.01, Part.Metal);
        Page.Box(U0, U1, SlabY + 0.06, SlabY + 0.10, Depth - 0.08, Depth - 0.02, Part.Metal);
        // side rails
        for (const U of [U0 + 0.02, U1 - 0.02])
        {
            for (let I = 0; I <= 7; ++I)
            {
                const Wd = Lerp(0.05, Depth - 0.05, I / 7);
                Page.Box(U - 0.012, U + 0.012, SlabY, SlabY + RailH, Wd - 0.012, Wd + 0.012, Part.Metal);
            }
            Page.Box(U - 0.02, U + 0.02, SlabY + RailH, SlabY + RailH + 0.045, 0.02, Depth - 0.02, Part.Metal);
        }
    }
    else
    {
        Page.Box(U0, U1, SlabY, SlabY + RailH, Depth - 0.16, Depth, Part.Concrete);
        Page.Box(U0 - 0.02, U1 + 0.02, SlabY + RailH, SlabY + RailH + 0.05, Depth - 0.20, Depth + 0.02, Part.Metal);
    }
    // occasional laundry / satellite dish / dead potted plant
    if (Rng.Chance(0.25))
        Page.Box(Uc - 0.3, Uc + 0.3, SlabY, SlabY + 0.5, Depth - 0.5, Depth - 0.25, Part.Metal);
}

/*==========================================================================================================================
                                             WINDOW STATE & DESTRUCTION
==========================================================================================================================*/
function PickWindowState(Rng, Ctx, Floor, BayIndex, BayCount)
{
    const Damage = Ctx.DamageProfile ?? 0;
    const FloorFactor = Clamp((Floor.Y0 ?? 0) / 18, 0, 1);
    const P = Clamp(Damage * (0.35 + 0.65 * FloorFactor), 0, 0.92);
    if (Rng.Next() > P) return WindowState.Intact;
    const R = Rng.Next();
    if (R < 0.42) return WindowState.Shattered;
    if (R < 0.66) return WindowState.Missing;
    if (R < 0.88) return WindowState.Boarded;
    return WindowState.BlownOut;
}

function EmitDestructionWindow(Page, Rect, Spec, Rng)
{
    const B = Page.B;
    const Uc = (Rect.U0 + Rect.U1) / 2;
    const Vc = (Rect.V0 + Rect.V1) / 2;
    const Segs = 6;
    for (let I = 0; I < Segs; ++I)
    {
        const Ang = Rng.Range(0, Math.PI * 2);
        const Rad = Rng.Range(0.05, 0.35);
        const U = Uc + Math.cos(Ang) * (Rect.U1 - Rect.U0) * Rad;
        const V = Vc + Math.sin(Ang) * (Rect.V1 - Rect.V0) * Rad;
        const Len = Rng.Range(0.2, 0.9);
        const A = Page.Point(U, V, Rng.Range(-0.1, 0.12));
        const Bp = Page.Point(U + Math.cos(Ang) * Len, V + Math.sin(Ang) * Len * 0.6, Rng.Range(-0.14, 0.16));
        B.AddBeam(A, Bp, 0.035, 0.055, Part.Metal);
    }
    // hanging rebar / broken glazing at the edge of the hole
    Page.PanelBack(Rect.U0, Rect.U1, Rect.V0, Rect.V1, -0.12, Part.Concrete);
}
