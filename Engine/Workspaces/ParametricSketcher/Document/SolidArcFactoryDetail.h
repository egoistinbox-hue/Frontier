/*============================================================================================================================================
                                                       SOLIDARCFACTORYDETAIL.H
============================================================================================================================================*/
// 🏭 Shared precision fabrication & machining primitives for Mega-Factory B-rep generators:
//    drilled/chamfered baseplates on concrete piers, hex fasteners, hollow welded box sections, hot-rolled profiles,
//    true open 30x3 bar grating with cross rods, plumb-cut coped stair stringers, G1 swept ISO 14122 guardrails,
//    rolled flat-bar ladder C-hoops, pillow-block bearings & foot-mounted finned gearmotors.

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher::FactoryDetail
{

using namespace Frontier::GeometrySpace::Parametric;

constexpr double WeldOverlap = 0.003; // [m] - minimum volumetric interpenetration for manifold Boolean unions

// Geometric corner-size bound for rolled/forged closed profiles (DIN 536 crane-rail foot toes have ~11 deg wedges where
// a 2.5 mm fillet needs 25 mm setback). Keeps intentional valid radii unchanged; clamps only geometry-breaking corners.
[[nodiscard]] inline double ClampPolylineFillet(
    const std::vector<Vector2>& Pts,
    double                      Requested,
    SketchCornerShape           Shape)
{
    if (!(Requested > 1.0e-4) || Pts.size() < 3) return 0.0;
    const size_t N = Pts.size();
    double Allowed = Requested;
    if (Shape == SketchCornerShape::Chamfer)
    {
        for (size_t I = 0; I < N; ++I)
        {
            const Vector2 D = Pts[(I + 1) % N] - Pts[I];
            Allowed = std::min(Allowed, 0.42 * std::sqrt(D.X * D.X + D.Y * D.Y));
        }
        return std::max(0.0, Allowed);
    }
    std::vector<double> Cot(N, 0.0);
    for (size_t I = 0; I < N; ++I)
    {
        const Vector2 U = Pts[(I + N - 1) % N] - Pts[I];
        const Vector2 V = Pts[(I + 1) % N] - Pts[I];
        const double LU = std::sqrt(U.X * U.X + U.Y * U.Y), LV = std::sqrt(V.X * V.X + V.Y * V.Y);
        if (LU < 1.0e-9 || LV < 1.0e-9) { Allowed = 0.0; continue; }
        const double CosT = std::clamp((U.X * V.X + U.Y * V.Y) / (LU * LV), -1.0, 1.0);
        const double SinT = std::abs(U.X * V.Y - U.Y * V.X) / (LU * LV);
        if (SinT < 1.0e-6 && CosT > 0.0) { Cot[I] = 0.0; continue; } // collinear: kernel skips
        Cot[I] = (1.0 + CosT) / std::max(1.0e-6, SinT); // cot(theta/2): tangent setback = r * cot(theta/2)
    }
    for (size_t I = 0; I < N; ++I)
    {
        const Vector2 D = Pts[(I + 1) % N] - Pts[I];
        const double L  = std::sqrt(D.X * D.X + D.Y * D.Y);
        const double Denom = Cot[I] + Cot[(I + 1) % N];
        if (Denom > 1.0e-9) Allowed = std::min(Allowed, 0.88 * L / Denom);
    }
    return std::max(0.0, Allowed);
}


// Exact 2D tangent-arc vertex filleting baked directly into a closed contour (convex AND concave corners alike).
// Radii[I] <= 0 leaves vertex I sharp; each radius is clamped so adjacent tangent setbacks never overlap on an edge.
// Avoids uniform-radius corner-cutter self-intersections on tapered rolled profiles (crane rail foot toes vs web roots).
[[nodiscard]] inline std::vector<Vector2> FilletPolygonVertices(
    const std::vector<Vector2>& Pts,
    const std::vector<double>&  Radii,
    int                         Segments = 5)
{
    const size_t N = Pts.size();
    if (N < 3 || Radii.size() != N) return Pts;
    std::vector<double> Cot(N, 0.0), SinHalf(N, 1.0);
    std::vector<Vector2> RayU(N), RayV(N);
    std::vector<double>  LenU(N), LenV(N);
    bool Any = false;
    for (size_t I = 0; I < N; ++I)
    {
        const Vector2 U = Pts[(I + N - 1) % N] - Pts[I];
        const Vector2 V = Pts[(I + 1) % N] - Pts[I];
        LenU[I] = std::sqrt(U.X * U.X + U.Y * U.Y);
        LenV[I] = std::sqrt(V.X * V.X + V.Y * V.Y);
        if (LenU[I] < 1.0e-9 || LenV[I] < 1.0e-9) continue;
        RayU[I] = U * (1.0 / LenU[I]);
        RayV[I] = V * (1.0 / LenV[I]);
        const double CosT = std::clamp(RayU[I].X * RayV[I].X + RayU[I].Y * RayV[I].Y, -1.0, 1.0);
        const double SinT = std::abs(RayU[I].X * RayV[I].Y - RayU[I].Y * RayV[I].X);
        if (SinT < 1.0e-6) continue;
        Cot[I]     = (1.0 + CosT) / SinT;
        SinHalf[I] = std::sqrt(std::max(1.0e-6, 0.5 * (1.0 - CosT)));
        if (Radii[I] > 1.0e-6) Any = true;
    }
    if (!Any) return Pts;
    std::vector<double> Setback(N, 0.0), R(N, 0.0);
    for (size_t I = 0; I < N; ++I)
    {
        R[I] = Radii[I];
        Setback[I] = R[I] * Cot[I];
    }
    for (size_t I = 0; I < N; ++I)
    {
        const size_t J = (I + 1) % N;
        const double Sum = Setback[I] + Setback[J];
        if (Sum > 0.86 * LenV[I] && Sum > 1.0e-12)
        {
            const double Scale = 0.86 * LenV[I] / Sum;
            Setback[I] *= Scale; R[I] *= Scale;
            Setback[J] *= Scale; R[J] *= Scale;
        }
    }
    std::vector<Vector2> Out;
    Out.reserve(N * static_cast<size_t>(Segments + 1));
    for (size_t I = 0; I < N; ++I)
    {
        if (R[I] <= 1.0e-6 || Cot[I] <= 1.0e-6)
        {
            Out.push_back(Pts[I]);
            continue;
        }
        Vector2 Bis { RayU[I].X + RayV[I].X, RayU[I].Y + RayV[I].Y };
        const double BL = std::sqrt(Bis.X * Bis.X + Bis.Y * Bis.Y);
        if (BL < 1.0e-9) { Out.push_back(Pts[I]); continue; }
        Bis = Bis * (1.0 / BL);
        const Vector2 T0 { Pts[I].X + RayU[I].X * Setback[I], Pts[I].Y + RayU[I].Y * Setback[I] };
        const Vector2 T1 { Pts[I].X + RayV[I].X * Setback[I], Pts[I].Y + RayV[I].Y * Setback[I] };
        const double  CenterDist = R[I] / SinHalf[I];
        const Vector2 Ctr { Pts[I].X + Bis.X * CenterDist, Pts[I].Y + Bis.Y * CenterDist };
        const double A0 = std::atan2(T0.Y - Ctr.Y, T0.X - Ctr.X);
        double       A1 = std::atan2(T1.Y - Ctr.Y, T1.X - Ctr.X);
        double       DA = A1 - A0;
        while (DA >  PiConstant) DA -= TwoPiConstant;
        while (DA < -PiConstant) DA += TwoPiConstant;
        for (int K = 0; K <= Segments; ++K)
        {
            const double A = A0 + DA * (double(K) / double(Segments));
            Out.push_back({ Ctr.X + R[I] * std::cos(A), Ctr.Y + R[I] * std::sin(A) });
        }
    }
    return Out;
}

inline std::string ExtrudeProfile(
    SolidArcCadAccumulator&         Rec,
    const OrthonormalBasis&         Plane,
    const std::vector<Vector2>&     Contour,
    double                          CornerRadius,
    SketchCornerShape               CornerShape,
    double                          Distance,
    FeatureCombination              Combination,
    const std::string&              TargetBody,
    const char*                     CadStepLabel)
{
    return Rec.ExtrudeClosedPolyline(Plane, Contour, ClampPolylineFillet(Contour, CornerRadius, CornerShape),
                                     CornerShape, Distance, Combination, TargetBody, CadStepLabel);
}

[[nodiscard]] inline std::string IndexedTag(const char* Prefix, int Index)
{
    char Suffix[24];
    std::snprintf(Suffix, sizeof(Suffix), "%d", Index);
    return std::string(Prefix) + Suffix;
}

[[nodiscard]] inline Vector3 Lerp3(Vector3 A, Vector3 B, double T) noexcept
{
    return A + (B - A) * T;
}

[[nodiscard]] inline OrthonormalBasis BeamBasis(Vector3 Origin, Vector3 Direction, Vector3 UpHint) noexcept
{
    const Vector3 Dir  = Normalize(Direction);
    Vector3       Side = Cross(UpHint, Dir);
    if (Length(Side) < 1.0e-7)
    {
        const Vector3 Fallback = (std::abs(Dir.X) < 0.9) ? Vector3{ 1.0, 0.0, 0.0 } : Vector3{ 0.0, 1.0, 0.0 };
        Side = Cross(Fallback, Dir);
    }
    Side = Normalize(Side);
    const Vector3 Up = Normalize(Cross(Dir, Side));
    return ConstructCustomBasis(Origin, Side, Up); // Sketch X = Side, Y = Up, Extrude +Z = Dir
}

// World point from sketch (U, V, W) coordinates on an orthonormal basis.
[[nodiscard]] inline Vector3 BasisPoint(const OrthonormalBasis& B, double U, double V, double W = 0.0) noexcept
{
    return B.Origin + B.XAxis * U + B.YAxis * V + B.ZAxis * W;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   BASIC SOLID MEMBERS
//------------------------------------------------------------------------------------------------------------------------

inline std::string AddBoxAt(
    SolidArcCadAccumulator& Rec,
    const char*          StepTag,
    const std::string&   Caption,
    Vector3              Center,
    Vector3              Size,
    const char*          Channel,
    double               CornerRadius = 0.0,
    SketchCornerShape    CornerShape  = SketchCornerShape::Fillet)
{
    const std::string Key = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ Center.X, Center.Y, Center.Z - 0.5 * Size.Z }),
        0.0, 0.0,
        std::max(0.002, Size.X), std::max(0.002, Size.Y),
        std::min(CornerRadius, 0.42 * std::min(Size.X, Size.Y)), CornerShape, std::max(0.002, Size.Z),
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Boolean feature box on an existing body (Union / Difference), centered at Center in world XYZ.
inline void FeatureBoxAt(
    SolidArcCadAccumulator& Rec,
    const std::string&      TargetBody,
    Vector3                 Center,
    Vector3                 Size,
    FeatureCombination      Combination,
    const char*             StepTag,
    double                  CornerRadius = 0.0,
    SketchCornerShape       CornerShape  = SketchCornerShape::Fillet)
{
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ Center.X, Center.Y, Center.Z - 0.5 * Size.Z }),
        0.0, 0.0,
        std::max(0.002, Size.X), std::max(0.002, Size.Y),
        std::min(CornerRadius, 0.42 * std::min(Size.X, Size.Y)), CornerShape, std::max(0.002, Size.Z),
        Combination, TargetBody, StepTag);
}

// Oriented rectangular member (Width across UpHint x Dir, Depth along UpHint) UNIONED into TargetBody.
// Same-finish welded attachments (knee braces, tie arms) join an existing weldment instead of floating as separate bodies.
inline bool FeatureMemberAt(
    SolidArcCadAccumulator& Rec,
    const std::string&      TargetBody,
    const char*             StepTag,
    Vector3                 P0,
    Vector3                 P1,
    double                  Width,
    double                  Depth,
    Vector3                 UpHint,
    double                  CornerRadius = 0.0)
{
    if (TargetBody.empty()) return false;
    const double Len = Length(P1 - P0);
    if (Len < 1.0e-4) return false;
    const std::string Key = Rec.ExtrudeCenteredRect(
        BeamBasis(P0, P1 - P0, UpHint),
        0.0, 0.0,
        std::max(0.002, Width), std::max(0.002, Depth),
        std::min(CornerRadius, 0.42 * std::min(Width, Depth)),
        CornerRadius > 0.0 ? SketchCornerShape::Fillet : SketchCornerShape::Chamfer, Len,
        FeatureCombination::Union, TargetBody, StepTag);
    return !Key.empty();
}

inline std::string AddBoxMember(
    SolidArcCadAccumulator& Rec,
    const char*          StepTag,
    const std::string&   Caption,
    Vector3              P0,
    Vector3              P1,
    double               Width,
    double               Depth,
    Vector3              UpHint,
    const char*          Channel,
    double               CornerRadius = 0.0)
{
    const double Len = Length(P1 - P0);
    if (Len < 1.0e-4) return {};
    const std::string Key = Rec.ExtrudeCenteredRect(
        BeamBasis(P0, P1 - P0, UpHint),
        0.0, 0.0,
        std::max(0.002, Width), std::max(0.002, Depth),
        std::min(CornerRadius, 0.42 * std::min(Width, Depth)),
        CornerRadius > 0.0 ? SketchCornerShape::Fillet : SketchCornerShape::Chamfer, Len,
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

inline std::string AddRoundMember(
    SolidArcCadAccumulator& Rec,
    const char*          StepTag,
    const std::string&   Caption,
    Vector3              P0,
    Vector3              P1,
    double               Radius,
    const char*          Channel)
{
    const double Len = Length(P1 - P0);
    if (Len < 1.0e-4) return {};
    const std::string Key = Rec.ExtrudeCircle(
        BeamBasis(P0, P1 - P0, { 0.0, 0.0, 1.0 }),
        0.0, 0.0, std::max(0.001, Radius), Len,
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Exact G1 bent CHS path on a sketch plane: collinear intermediate waypoints collapse into straight analytic cylinders
// and true corners become exact torus elbows (flush Separate bodies, matching AddExactULoop). SweepBentPipe's 9-station
// global cubic fit rings/arches across long runs between 90 deg end returns and exports NURBS tubes whose pinched seam
// fails STEP re-import; analytic cylinders + tori stay straight at any span and round-trip through STEP AP214 exactly.
inline void AddExactBentPipe2D(
    SolidArcCadAccumulator&     Rec,
    const char*                 StepTag,
    const std::string&          Caption,
    const OrthonormalBasis&     PathPlane,
    const std::vector<Vector2>& Waypoints,
    double                      BendRadius,
    double                      TubeRadius,
    const char*                 Channel,
    const std::string*          UnionTarget = nullptr)
{
    const bool UseUnion = UnionTarget != nullptr && !UnionTarget->empty();
    if (Waypoints.size() < 2u) return;
    std::vector<Vector3> Pts;
    Pts.reserve(Waypoints.size());
    for (const Vector2& P : Waypoints) Pts.push_back(BasisPoint(PathPlane, P.X, P.Y));

    Vector3 Cursor = Pts.front();
    int     Piece  = 0;
    auto AddStraight = [&](const Vector3& To, bool Primary)
    {
        const double PieceLen = Length(To - Cursor);
        if (PieceLen < 1.0e-4) return;
        if (UseUnion)
        {
            // Embed both ends 3 mm into the neighbouring elbow/solid: tangent G1 kisses boolean-union into degenerate slivers.
            const Vector3 Dir = (To - Cursor) * (1.0 / PieceLen);
            const double  Overlap = std::min(0.003, 0.25 * PieceLen);
            (void)Rec.ExtrudeCircle(BeamBasis(Cursor - Dir * Overlap, To - Cursor + Dir * (2.0 * Overlap), { 0.0, 0.0, 1.0 }), 0.0, 0.0,
                                    std::max(0.001, TubeRadius), PieceLen + 2.0 * Overlap,
                                    FeatureCombination::Union, *UnionTarget, StepTag);
        }
        else
        {
            AddRoundMember(Rec, StepTag, Primary ? Caption : IndexedTag((Caption + "Span").c_str(), Piece++), Cursor, To, TubeRadius, Channel);
        }
        Cursor = To;
    };
    for (size_t I = 1u; I + 1u < Pts.size(); ++I)
    {
        const Vector3 SegA = Pts[I] - Pts[I - 1u];
        const Vector3 SegB = Pts[I + 1u] - Pts[I];
        const double  LenA = Length(SegA), LenB = Length(SegB);
        if (LenA < 1.0e-6 || LenB < 1.0e-6) continue;
        const Vector3 D0   = SegA * (1.0 / LenA);
        const Vector3 D1   = SegB * (1.0 / LenB);
        const Vector3 Turn = Cross(D0, D1);
        const double  SinT = Length(Turn);
        const double  CosT = std::clamp(Dot(D0, D1), -1.0, 1.0);
        if (SinT < 1.0e-6 && CosT > 0.0) continue; // collinear intermediate station: straight through
        if (CosT < -0.9999) { AddStraight(Pts[I], Piece == 0); continue; } // reversal guard: no finite tangent elbow

        const Vector3 Axis       = Turn * (1.0 / SinT);
        const double  HalfTan    = SinT / (1.0 + CosT); // tan(theta/2) with D0 into corner, D1 out of corner
        const double  MaxSetback = 0.44 * std::min(LenA, LenB);
        const double  R          = std::min(std::max(BendRadius, 3.4 * TubeRadius), MaxSetback / std::max(HalfTan, 1.0e-6));
        if (!(R > 1.0e-4)) { AddStraight(Pts[I], Piece == 0); continue; }
        const double  Setback = R * HalfTan;
        const Vector3 T0      = Pts[I] - D0 * Setback;
        const Vector3 T1      = Pts[I] + D1 * Setback;
        const Vector3 NIn     = Normalize(Cross(Axis, D0));
        const Vector3 Centre  = T0 + NIn * R;
        const Vector3 Radial0 = NIn * -1.0;

        AddStraight(T0, Piece == 0);
        // Revolve local +X (Radial0) about local +Y (Axis) by +Angle: local Z = Radial0 x Axis = -D0, so the section
        // sweeps Ctr + R (cos phi Radial0 + sin phi D0) from T0 to T1 with exact G1 tangency at both ends.
        const OrthonormalBasis Meridian = ConstructCustomBasis(Centre, Radial0, Axis);
        const std::string      ElbowKey = Rec.RevolveCircleSection(
            Meridian, R, 0.0, TubeRadius, std::atan2(SinT, CosT),
            UseUnion ? FeatureCombination::Union : FeatureCombination::Separate,
            UseUnion ? *UnionTarget : std::string{}, StepTag);
        if (!UseUnion && !ElbowKey.empty())
            Rec.LabelAndStyleBody(ElbowKey, IndexedTag((Caption + "Elbow").c_str(), Piece++), SketcherStudioMatcap, Channel);
        Cursor = T1;
    }
    AddStraight(Pts.back(), Piece == 0);
}

inline std::string AddVerticalRevolve(
    SolidArcCadAccumulator&     Rec,
    const char*                 StepTag,
    const std::string&          Caption,
    Vector3                     BaseCenter,
    const std::vector<Vector2>& Meridian,
    const char*                 Channel,
    double                      AngleRadians = TwoPiConstant,
    double                      StartRadians = 0.0)
{
    const OrthonormalBasis Plane = ConstructCustomBasis(
        BaseCenter, { std::cos(StartRadians), std::sin(StartRadians), 0.0 }, { 0.0, 0.0, 1.0 });
    const std::string Key = Rec.RevolveMeridian(
        Plane, Meridian, AngleRadians, FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

//------------------------------------------------------------------------------------------------------------------------
//                                        FASTENERS, DRILLED PLATES & CONCRETE PIERS
//------------------------------------------------------------------------------------------------------------------------

// Vertical hex nut + washer + stud shank as ONE unioned fastener body. BearingFaceZ = top of clamped plate.
inline std::string AddHexAnchorBolt(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 XY,
    double                  BearingFaceZ,
    double                  ShankBottomZ,
    double                  Diameter,
    const char*             Channel = "Hardware")
{
    const double RHex    = 0.95 * Diameter; // across-corners ≈ 1.9 d (ISO 4032 heavy hex ≈ 1.73 d AF)
    const double NutH    = 0.80 * Diameter;
    const double WasherT = std::max(0.003, 0.16 * Diameter);
    const std::string Key = Rec.ExtrudeRegularPolygon(
        ConstructBasisXY({ XY.X, XY.Y, BearingFaceZ + WasherT - 0.001 }),
        0.0, 0.0, RHex, 6, PiConstant / 6.0, 0.0, NutH + 0.001,
        FeatureCombination::Separate, {}, "Factory.HexNut");
    (void)Rec.ExtrudeCircle(
        ConstructBasisXY({ XY.X, XY.Y, BearingFaceZ - 0.001 }),
        0.0, 0.0, 1.05 * Diameter, WasherT + 0.002,
        FeatureCombination::Union, Key, "Factory.AnchorWasher");
    const double ShankLen = std::max(0.004, BearingFaceZ - ShankBottomZ + 0.008);
    (void)Rec.ExtrudeCircle(
        ConstructBasisXY({ XY.X, XY.Y, std::max(0.0, BearingFaceZ - ShankLen + 0.002) }),
        0.0, 0.0, 0.50 * Diameter, ShankLen + NutH,
        FeatureCombination::Union, Key, "Factory.AnchorStud");
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Clipped-corner steel plate on XY (BottomZ .. BottomZ + Thickness) with optional drilled through-holes.
inline std::string AddDrilledBasePlate(
    SolidArcCadAccumulator&   Rec,
    const std::string&        Caption,
    Vector3                   CenterXY,
    double                    BottomZ,
    double                    SpanX,
    double                    SpanY,
    double                    Thickness,
    double                    ClipSize,
    const std::vector<Vector2>& HoleOffsets,
    double                    HoleRadius,
    const char*               Channel = "Hardware",
    double                    Bevel   = 0.0015)
{
    const double Clip = std::min(ClipSize, 0.22 * std::min(SpanX, SpanY));
    const std::string Key = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ CenterXY.X, CenterXY.Y, BottomZ }),
        0.0, 0.0, SpanX, SpanY, Clip, SketchCornerShape::Chamfer, Thickness,
        FeatureCombination::Separate, {}, "Factory.ClippedBasePlate");
    if (HoleRadius > 0.0)
    {
        for (const Vector2& Off : HoleOffsets)
        {
            (void)Rec.ExtrudeCircle(
                ConstructBasisXY({ CenterXY.X + Off.X, CenterXY.Y + Off.Y, BottomZ - 0.006 }),
                0.0, 0.0, HoleRadius, Thickness + 0.012,
                FeatureCombination::Difference, Key, "Factory.BasePlateBore");
        }
    }
    if (Bevel > 0.0)
    {
        Rec.ApplyRollingBallBevelsInBox(
            Key,
            { CenterXY.X - 0.5 * SpanX - 0.01, CenterXY.Y - 0.5 * SpanY - 0.01, BottomZ + Thickness - 0.002 },
            { CenterXY.X + 0.5 * SpanX + 0.01, CenterXY.Y + 0.5 * SpanY + 0.01, BottomZ + Thickness + 0.002 },
            BlendProfile::Chamfer, Bevel, std::min(SpanX, SpanY) * 0.35);
    }
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

struct PierFootingResult
{
    double SteelTopZ = 0.0; // Top of steel base plate (column/leg bottom seat)
    double PlateX    = 0.0;
    double PlateY    = 0.0;
};

// Reinforced concrete pier rising from finished floor Z=0 + non-shrink grout + drilled clipped baseplate + 4 hex anchors.
inline PierFootingResult AddConcretePierFooting(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 CenterXY,
    double                  PlateX,
    double                  PlateY,
    double                  PierHeight = 0.15,
    double                  BoltDiam   = 0.024,
    const char*             PlateChannel = "Hardware")
{
    constexpr double GroutT  = 0.020;
    constexpr double PlateT  = 0.020;
    const double     PierX   = PlateX + 0.16;
    const double     PierY   = PlateY + 0.16;
    AddBoxAt(Rec, "Factory.ConcretePier", Prefix + "ConcretePier",
             { CenterXY.X, CenterXY.Y, 0.5 * PierHeight }, { PierX, PierY, PierHeight }, "Concrete", 0.015,
             SketchCornerShape::Chamfer);
    Rec.ApplyRollingBallBevelsInBox(
        Rec.LatestBodyKey(),
        { CenterXY.X - PierX, CenterXY.Y - PierY, PierHeight - 0.003 },
        { CenterXY.X + PierX, CenterXY.Y + PierY, PierHeight + 0.003 },
        BlendProfile::Chamfer, 0.015, PierX * 0.5);
    AddBoxAt(Rec, "Factory.GroutPad", Prefix + "GroutPad",
             { CenterXY.X, CenterXY.Y, PierHeight + 0.5 * GroutT - 0.001 },
             { PlateX + 0.02, PlateY + 0.02, GroutT + 0.002 }, "Concrete");
    const double PlateZ = PierHeight + GroutT;
    const double HoleDX = 0.5 * PlateX - std::max(0.055, 2.6 * BoltDiam);
    const double HoleDY = 0.5 * PlateY - std::max(0.055, 2.6 * BoltDiam);
    const std::vector<Vector2> Holes = { { -HoleDX, -HoleDY }, { +HoleDX, -HoleDY }, { +HoleDX, +HoleDY }, { -HoleDX, +HoleDY } };
    AddDrilledBasePlate(Rec, Prefix + "BasePlate", CenterXY, PlateZ, PlateX, PlateY, PlateT,
                        0.025, Holes, 0.55 * BoltDiam, PlateChannel);
    for (std::size_t B = 0; B < Holes.size(); ++B)
    {
        AddHexAnchorBolt(Rec, IndexedTag((Prefix + "AnchorM").c_str(), int(B)),
                         { CenterXY.X + Holes[B].X, CenterXY.Y + Holes[B].Y, 0.0 },
                         PlateZ + PlateT, PierHeight - 0.05, BoltDiam);
    }
    return { PlateZ + PlateT, PlateX, PlateY };
}

//------------------------------------------------------------------------------------------------------------------------
//                                           HOT-ROLLED & WELDED STRUCTURAL SECTIONS
//------------------------------------------------------------------------------------------------------------------------

// Rolled I / W section with small root/toe fillets when Fillet > 0 (safe radius <= 0.32 * min(WebT, FlangeT)).
inline std::string AddIBeam(
    SolidArcCadAccumulator& Rec,
    const char*          StepTag,
    const std::string&   Caption,
    Vector3              P0,
    Vector3              P1,
    double               H,
    double               B,
    double               WebT,
    double               FlangeT,
    Vector3              UpHint,
    const char*          Channel,
    JointDetail::WeldmentBuilder* UnionInto = nullptr)
{
    const double Len = Length(P1 - P0);
    if (Len < 1.0e-4) return {};
    const double h = 0.5 * H, b = 0.5 * B;
    const double w = 0.5 * std::min(WebT, 0.6 * B);
    const double f = std::min(FlangeT, 0.35 * H);
    const std::vector<Vector2> Contour = {
        { -b, -h }, {  b, -h }, {  b, -h + f }, {  w, -h + f },
        {  w,  h - f }, {  b,  h - f }, {  b,  h }, { -b,  h },
        { -b,  h - f }, { -w,  h - f }, { -w, -h + f }, { -b, -h + f },
    };
    // Explicit root + toe rounding via sketch corner fillets (concave & convex both supported by CutSketchCorners).
    const double RootR = std::min(0.30 * std::min(WebT, FlangeT), 0.008);
    if (UnionInto)
    {
        UnionInto->Contour(StepTag, BeamBasis(P0, P1 - P0, UpHint), Contour, Len, RootR);
        return UnionInto->Key();
    }
    const std::string Key = ExtrudeProfile(Rec, 
        BeamBasis(P0, P1 - P0, UpHint), Contour, RootR, SketchCornerShape::Fillet, Len,
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Rolled U-channel (toes toward +Side of BeamBasis): H = web depth along Up, B = flange width along Side.
inline std::string AddChannel(
    SolidArcCadAccumulator& Rec,
    const char*          StepTag,
    const std::string&   Caption,
    Vector3              P0,
    Vector3              P1,
    double               H,
    double               B,
    double               WebT,
    double               FlangeT,
    Vector3              UpHint,
    const char*          Channel,
    JointDetail::WeldmentBuilder* UnionInto = nullptr)
{
    const double Len = Length(P1 - P0);
    if (Len < 1.0e-4) return {};
    const double h = 0.5 * H, b = 0.5 * B;
    const double w = std::min(WebT, 0.6 * B);
    const double f = std::min(FlangeT, 0.35 * H);
    const std::vector<Vector2> Contour = {
        { -b, -h }, { b, -h }, { b, -h + f }, { -b + w, -h + f },
        { -b + w, h - f }, { b, h - f }, { b, h }, { -b, h },
    };
    const double RootR = std::min(0.30 * std::min(WebT, FlangeT), 0.006);
    if (UnionInto)
    {
        UnionInto->Contour(StepTag, BeamBasis(P0, P1 - P0, UpHint), Contour, Len, RootR);
        return UnionInto->Key();
    }
    const std::string Key = ExtrudeProfile(Rec, 
        BeamBasis(P0, P1 - P0, UpHint), Contour, RootR, SketchCornerShape::Fillet, Len,
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// DIN 536 A45 / P43 asymmetric crane rail: 125 mm foot, 45-55 mm bulb head, waisted web. Top of head = HeadTopZ.
inline std::string AddCraneRail(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 StartXY,
    Vector3                 EndXY,
    double                  HeadTopZ,
    double                  Height   = 0.140,
    double                  FootW    = 0.125,
    double                  HeadW    = 0.055,
    const char*             Channel  = "MachinedSteel")
{
    const Vector3 P0 { StartXY.X, StartXY.Y, HeadTopZ - 0.5 * Height };
    const Vector3 P1 { EndXY.X,   EndXY.Y,   HeadTopZ - 0.5 * Height };
    const double  Len = Length(P1 - P0);
    if (Len < 1.0e-4) return {};
    const double h = 0.5 * Height;
    const double bf = 0.5 * FootW, bh = 0.5 * HeadW, bw = 0.18 * HeadW;
    const double FootT = 0.16 * Height, HeadT = 0.34 * Height;
    // True DIN 536 A45 layout: vertical web x=±bw meets horizontal foot-top & under-head shelves at true 90 deg roots;
    // 1:4 tapered foot toe stays sharp; 2 mm under-head lip & 2.5 mm crown shoulders. No micro-bends / collinear splits.
    const double TaperX = std::min(0.65 * bf, bw + 0.55 * (bf - bw));
    const double ToeY   = -h + 0.42 * FootT;
    const double FootY  = -h + FootT;
    const double NeckY  =  h - HeadT;
    const double LipY   =  h - 0.16 * HeadT;
    const double CrownX =  0.68 * bh;
    const std::vector<Vector2> Contour = {
        { -bf, -h }, { bf, -h }, { bf, ToeY }, { TaperX, FootY }, { bw, FootY }, { bw, NeckY },
        { bh, NeckY }, { bh, LipY }, { CrownX, h }, { -CrownX, h }, { -bh, LipY }, { -bh, NeckY },
        { -bw, NeckY }, { -bw, FootY }, { -TaperX, FootY }, { -bf, ToeY },
    };
    // Rolled DIN 536 radii at web roots (6 mm), head/foot transitions (4 mm) & crown (2.5 mm); tapered foot toes stay
    // true 1:4 wedge toes (filleted toes of uniform radius would self-cross the thin taper).
    const double S = Height / 0.140;
    const std::vector<double> RailRadii = {
        0.0, 0.0, 0.0, 0.002 * S, 0.006 * S, 0.006 * S, 0.002 * S,
        0.002 * S, 0.0025 * S, 0.0025 * S, 0.002 * S, 0.002 * S, 0.006 * S, 0.006 * S, 0.002 * S, 0.0
    };
    const std::vector<Vector2> RolledContour = FilletPolygonVertices(Contour, RailRadii, 5);
    const std::string Key = Rec.ExtrudeClosedPolyline(
        BeamBasis(P0, P1 - P0, { 0.0, 0.0, 1.0 }), RolledContour, 0.0, SketchCornerShape::Fillet, Len,
        FeatureCombination::Separate, {}, "Factory.CraneRailProfile");
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Hollow welded plate box girder / end-truck from P0 to P1 (centreline): top + bottom flanges, twin webs, inset end diaphragms.
// One manifold hollow body — true plate mass instead of a solid billet.
inline std::string AddWeldedBoxGirder(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 P0,
    Vector3                 P1,
    double                  Width,
    double                  Height,
    double                  WebT,
    double                  FlangeT,
    Vector3                 UpHint,
    const char*             Channel,
    bool                    EndDiaphragms = true)
{
    const Vector3 Delta = P1 - P0;
    const double  Len   = Length(Delta);
    if (Len < 1.0e-4) return {};
    const OrthonormalBasis Basis = BeamBasis(P0, Delta, UpHint);
    const double  Tf = std::min(FlangeT, 0.22 * Height);
    const double  Tw = std::min(WebT, 0.30 * Width);
    auto Plate = [&](double Cu, double Cv, double Su, double Sv, double Along0, double Along1,
                     FeatureCombination Comb, const char* Tag)
    {
        const OrthonormalBasis Plane = ConstructCustomBasis(
            BasisPoint(Basis, Cu, Cv, Along0), Basis.XAxis, Basis.YAxis);
        return Rec.ExtrudeCenteredRect(Plane, 0.0, 0.0, Su, Sv, 0.0, SketchCornerShape::Chamfer,
                                       Along1 - Along0, Comb, {}, Tag);
    };
    // Bottom flange is the seed body; re-extrude with explicit target for subsequent unions.
    const OrthonormalBasis BottomPlane = ConstructCustomBasis(
        BasisPoint(Basis, 0.0, -0.5 * Height + 0.5 * Tf, -WeldOverlap), Basis.XAxis, Basis.YAxis);
    const std::string Key = Rec.ExtrudeCenteredRect(
        BottomPlane, 0.0, 0.0, Width, Tf, 0.0, SketchCornerShape::Chamfer, Len + 2.0 * WeldOverlap,
        FeatureCombination::Separate, {}, "Factory.BoxBottomFlange");
    auto UnionPlate = [&](double Cu, double Cv, double Su, double Sv, double A0, double A1, const char* Tag)
    {
        const OrthonormalBasis Plane = ConstructCustomBasis(BasisPoint(Basis, Cu, Cv, A0), Basis.XAxis, Basis.YAxis);
        (void)Rec.ExtrudeCenteredRect(Plane, 0.0, 0.0, Su, Sv, 0.0, SketchCornerShape::Chamfer,
                                      A1 - A0, FeatureCombination::Union, Key, Tag);
    };
    (void)Plate; // documented lambda kept local; explicit unions below
    UnionPlate(0.0, +0.5 * Height - 0.5 * Tf, Width, Tf, -WeldOverlap, Len + WeldOverlap, "Factory.BoxTopFlange");
    for (int S = -1; S <= 1; S += 2)
    {
        UnionPlate(double(S) * (0.5 * Width - 0.5 * Tw), 0.0, Tw, Height - 2.0 * Tf + 2.0 * WeldOverlap,
                   0.0, Len, "Factory.BoxWeb");
    }
    if (EndDiaphragms && Len > 0.20)
    {
        constexpr double DiaT = 0.016;
        UnionPlate(0.0, 0.0, Width - 2.0 * Tw + 2.0 * WeldOverlap, Height - 2.0 * Tf + 2.0 * WeldOverlap,
                   0.004, 0.004 + DiaT, "Factory.BoxEndDiaphragm");
        UnionPlate(0.0, 0.0, Width - 2.0 * Tw + 2.0 * WeldOverlap, Height - 2.0 * Tf + 2.0 * WeldOverlap,
                   Len - 0.004 - DiaT, Len - 0.004, "Factory.BoxEndDiaphragm");
    }
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Vertical rectangular plate (gusset / lug / stiffener) in a vertical plane through OriginXY facing NormalDir.
// Outline given in (Along, Up) metres relative to (OriginXY, BaseZ); extruded Thickness along NormalDir.
inline std::string AddVerticalPlate(
    SolidArcCadAccumulator&     Rec,
    const char*                 StepTag,
    const std::string&          Caption,
    Vector3                     Origin,
    Vector3                     AlongDir,
    const std::vector<Vector2>& Outline,
    double                      Thickness,
    const char*                 Channel,
    double                      CornerClip = 0.0)
{
    const Vector3 XDir = Normalize({ AlongDir.X, AlongDir.Y, 0.0 });
    const OrthonormalBasis Plane = ConstructCustomBasis(Origin, XDir, { 0.0, 0.0, 1.0 });
    const std::string Key = ExtrudeProfile(Rec, 
        Plane, Outline, CornerClip, SketchCornerShape::Chamfer, Thickness,
        FeatureCombination::Separate, {}, StepTag);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

//------------------------------------------------------------------------------------------------------------------------
//                                   TRUE OPEN BAR GRATING (30x3 BEARING BARS + CROSS RODS)
//------------------------------------------------------------------------------------------------------------------------

// One banded open bar-grating panel, walking surface at TopZ, bearing bars along Y when BarsAlongY else along X.
// Built as a single closed U-comb plan contour extruded BarH, then Boolean-unioned front banding bar + recessed cross rods.
inline std::string AddOpenGratingPanel(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 CenterXY,
    double                  TopZ,
    double                  SpanX,
    double                  SpanY,
    bool                    BarsAlongY,
    const char*             Channel   = "Galvanized",
    double                  BarH      = 0.030,
    double                  BarT      = 0.003,
    double                  ClearGap  = 0.028)
{
    const double HX = std::max(0.04, 0.5 * SpanX);
    const double HY = std::max(0.04, 0.5 * SpanY);
    const double Bt = 0.005; // 5 mm perimeter banding bar
    // Work in panel-local (A, B) where bearing bars run along B and repeat along A.
    const double HalfA = BarsAlongY ? HX : HY;
    const double HalfB = BarsAlongY ? HY : HX;
    const double InnerA = HalfA - Bt;
    const double Pitch  = BarT + ClearGap;
    // Leave a true open slot between each side band and the outermost bearing bar (no zero-length retrace).
    const int    Bars   = std::max(1, int(std::floor((2.0 * InnerA - ClearGap) / Pitch)));
    const double ArrayW = double(Bars) * BarT + double(Bars - 1) * ClearGap;
    const double L0     = -0.5 * ArrayW;

    // CCW simple U-comb polygon in (A, B): outer rectangle with open-front slots, every bar joined to back band.
    std::vector<Vector2> Comb;
    Comb.reserve(static_cast<std::size_t>(Bars * 4 + 8));
    Comb.push_back({ -HalfA, -HalfB });
    Comb.push_back({ -HalfA,  HalfB });
    Comb.push_back({  HalfA,  HalfB });
    Comb.push_back({  HalfA, -HalfB });
    Comb.push_back({  InnerA, -HalfB });
    Comb.push_back({  InnerA,  HalfB - Bt });
    for (int K = Bars - 1; K >= 0; --K)
    {
        const double ALeft  = L0 + double(K) * Pitch;
        const double ARight = ALeft + BarT;
        Comb.push_back({ ARight, HalfB - Bt });
        Comb.push_back({ ARight, -HalfB });
        Comb.push_back({ ALeft,  -HalfB });
        Comb.push_back({ ALeft,   HalfB - Bt });
    }
    Comb.push_back({ -InnerA, HalfB - Bt });
    Comb.push_back({ -InnerA, -HalfB });

    auto ToWorldXY = [&](Vector2 AB) -> Vector2
    {
        return BarsAlongY ? Vector2{ AB.X, AB.Y } : Vector2{ AB.Y, AB.X };
    };
    std::vector<Vector2> Plan;
    Plan.reserve(Comb.size());
    for (Vector2 AB : Comb)
    {
        const Vector2 XY = ToWorldXY(AB);
        Plan.push_back({ CenterXY.X + XY.X, CenterXY.Y + XY.Y });
    }
    double SignedArea2 = 0.0;
    for (std::size_t I = 0; I < Plan.size(); ++I)
    {
        const Vector2 A = Plan[I], B = Plan[(I + 1) % Plan.size()];
        SignedArea2 += A.X * B.Y - B.X * A.Y;
    }
    if (SignedArea2 < 0.0) std::reverse(Plan.begin(), Plan.end());
    // World XY basis (identity origin) since Plan carries absolute coordinates.
    const std::string Key = ExtrudeProfile(Rec, 
        ConstructBasisXY({ 0.0, 0.0, TopZ - BarH }), Plan, 0.0, SketchCornerShape::Chamfer, BarH,
        FeatureCombination::Separate, {}, "Factory.OpenGratingComb");

    // Front banding bar overlaps all bearing-bar tips by Bt for a closed manifold panel.
    const Vector3 FrontCenter = BarsAlongY
        ? Vector3{ CenterXY.X, CenterXY.Y - HY + 0.5 * Bt, TopZ - 0.5 * BarH }
        : Vector3{ CenterXY.X - HX + 0.5 * Bt, CenterXY.Y, TopZ - 0.5 * BarH };
    const Vector3 FrontSize = BarsAlongY ? Vector3{ SpanX, Bt, BarH } : Vector3{ Bt, SpanY, BarH };
    FeatureBoxAt(Rec, Key, FrontCenter, FrontSize, FeatureCombination::Union, "Factory.GratingFrontBand");

    // Twisted cross rods (6 x 6 mm) recessed 4 mm below walking surface, intersecting every bearing bar & side band.
    const double SpanB  = 2.0 * HalfB;
    const int    RodCnt = std::max(1, int(std::round((SpanB - 2.0 * Bt) / 0.30)));
    for (int R = 0; R <= RodCnt; ++R)
    {
        const double BPos = -HalfB + Bt + 0.04 + (SpanB - 2.0 * Bt - 0.08) * double(R) / double(RodCnt);
        const Vector3 RodCenter = BarsAlongY
            ? Vector3{ CenterXY.X, CenterXY.Y + BPos, TopZ - 0.009 }
            : Vector3{ CenterXY.X + BPos, CenterXY.Y, TopZ - 0.009 };
        const Vector3 RodSize = BarsAlongY ? Vector3{ SpanX - 0.002, 0.006, 0.006 } : Vector3{ 0.006, SpanY - 0.002, 0.006 };
        FeatureBoxAt(Rec, Key, RodCenter, RodSize, FeatureCombination::Union, "Factory.GratingCrossRod");
    }
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Tiles an area into manufacturable <= 1.05 m grating panels with real 5 mm inter-panel joints.
inline void AddGratingArea(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 CenterXY,
    double                  TopZ,
    double                  SpanX,
    double                  SpanY,
    bool                    BarsAlongY,
    const char*             Channel = "Galvanized",
    double                  MaxPanel = 1.05)
{
    constexpr double Joint = 0.005;
    const int NX = std::max(1, int(std::ceil(SpanX / MaxPanel)));
    const int NY = std::max(1, int(std::ceil(SpanY / MaxPanel)));
    const double PX = SpanX / double(NX), PY = SpanY / double(NY);
    for (int I = 0; I < NX; ++I)
    {
        for (int J = 0; J < NY; ++J)
        {
            const Vector3 C {
                CenterXY.X - 0.5 * SpanX + (double(I) + 0.5) * PX,
                CenterXY.Y - 0.5 * SpanY + (double(J) + 0.5) * PY,
                TopZ };
            AddOpenGratingPanel(Rec, IndexedTag((Prefix + "Panel").c_str(), I * NY + J), C, TopZ,
                                PX - Joint, PY - Joint, BarsAlongY, Channel);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                        EN ISO 14122-3 PRECISION GUARDRAILS
//------------------------------------------------------------------------------------------------------------------------

// Exact vertical stanchions on the deck edge (inclined or horizontal), continuous G1 swept Ø42.4 handrail with closed
// returns down to the Ø33.7 knee rail, plus 100x6 toeboard on welded flat-bar tabs 6 mm above walking surface.
inline void AddGuardrailRun(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 DeckA,
    Vector3                 DeckB,
    double                  GuardH,
    Vector3                 Outward,
    bool                    ToeBoard,
    bool                    ClosedReturns,
    const char*             RailChannel,
    const char*             ToeChannel,
    double                  MaxPostPitch = 1.40)
{
    const Vector3 FlatDelta { DeckB.X - DeckA.X, DeckB.Y - DeckA.Y, 0.0 };
    const double  FlatLen   = Length(FlatDelta);
    const double  RunLen    = Length(DeckB - DeckA);
    if (RunLen < 0.08 || FlatLen < 1.0e-6) return;
    const Vector3 RunDir = FlatDelta * (1.0 / FlatLen);
    const int     Posts  = std::max(1, int(std::ceil(RunLen / std::max(0.45, MaxPostPitch))));
    constexpr double RailR = 0.0212; // Ø42.4 x 3.2 CHS
    constexpr double KneeR = 0.0168; // Ø33.7 x 3.2 CHS

    for (int I = 0; I <= Posts; ++I)
    {
        const double  T    = double(I) / double(Posts);
        const Vector3 Base = Lerp3(DeckA, DeckB, T);
        const Vector3 Top  = { Base.X, Base.Y, Base.Z + GuardH };
        // Stanchion starts 6 mm inside deck band/channel and runs vertically into handrail & knee rail.
        AddRoundMember(Rec, "Factory.GuardStanchion", IndexedTag((Prefix + "Stanchion").c_str(), I),
                       { Base.X, Base.Y, std::max(0.0, Base.Z - 0.006) }, Top + Vector3{ 0.0, 0.0, RailR * 0.5 }, RailR, RailChannel);

        if (ToeBoard)
        {
            // Welded 30 x 40 x 5 toeboard tab from deck edge up behind toeboard
            AddBoxAt(Rec, "Factory.ToeBoardTab", IndexedTag((Prefix + "ToeTab").c_str(), I),
                     Base + Outward * (RailR + 0.002) + Vector3{ 0.0, 0.0, 0.024 },
                     { 0.030, 0.030, 0.044 }, ToeChannel);
        }
    }

    // Vertical plane containing the run: sketch X = horizontal run dir, sketch Y = world +Z.
    // Only true corners enter the handrail path: closed returns bend down directly into the end stanchions (bent-top
    // stanchion fabrication); intermediate stanchions are welded to the straight span and never add collinear knots.
    const OrthonormalBasis RunPlane = ConstructCustomBasis(DeckA, RunDir, { 0.0, 0.0, 1.0 });
    const double VEnd   = DeckB.Z - DeckA.Z;
    const double DropIn = std::min(0.30, 0.40 * GuardH);
    const std::vector<Vector2> TopPath = ClosedReturns
        ? std::vector<Vector2>{ { 0.0, DropIn }, { 0.0, GuardH }, { FlatLen, VEnd + GuardH }, { FlatLen, VEnd + DropIn } }
        : std::vector<Vector2>{ { 0.0, GuardH }, { FlatLen, VEnd + GuardH } };
    AddExactBentPipe2D(Rec, "Factory.GuardHandrail", Prefix + "Handrail42", RunPlane, TopPath,
                       std::min(0.12, 0.22 * FlatLen), RailR, RailChannel);

    // Knee rail at true mid-height of each end post (parallel to sloped handrail).
    const Vector3 KneeA = DeckA + Vector3{ 0.0, 0.0, 0.5 * GuardH } - RunDir * (ClosedReturns ? 0.0 : 0.004);
    const Vector3 KneeB = DeckB + Vector3{ 0.0, 0.0, 0.5 * GuardH } + RunDir * (ClosedReturns ? 0.0 : 0.004);
    AddRoundMember(Rec, "Factory.KneeRail", Prefix + "KneeRail34", KneeA, KneeB, KneeR, RailChannel);

    if (ToeBoard)
    {
        const Vector3 Off = Outward * (RailR + 0.003);
        AddBoxMember(Rec, "Factory.ToeBoard", Prefix + "ToeBoard100x6",
                     DeckA + Off + Vector3{ 0.0, 0.0, 0.056 },
                     DeckB + Off + Vector3{ 0.0, 0.0, 0.056 },
                     0.006, 0.100, { 0.0, 0.0, 1.0 }, ToeChannel);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                          PLUMB-CUT COPED STAIR STRINGERS & BOLTED GRATING TREADS
//------------------------------------------------------------------------------------------------------------------------

// Sutherland-Hodgman clip of a 2D (U, Z) polygon against Z >= MinZ (exact floor seat cut).
[[nodiscard]] inline std::vector<Vector2> ClipPolygonAboveZ(const std::vector<Vector2>& Poly, double MinZ)
{
    std::vector<Vector2> Out;
    if (Poly.empty()) return Out;
    for (std::size_t I = 0; I < Poly.size(); ++I)
    {
        const Vector2 A = Poly[I];
        const Vector2 B = Poly[(I + 1) % Poly.size()];
        const bool InA = A.Y >= MinZ, InB = B.Y >= MinZ;
        if (InA) Out.push_back(A);
        if (InA != InB)
        {
            const double T = (MinZ - A.Y) / (B.Y - A.Y);
            Out.push_back({ A.X + (B.X - A.X) * T, MinZ });
        }
    }
    return Out;
}

[[nodiscard]] inline double StringerTopOffset() noexcept { return 0.085; } // [m] below pitch line at nosing

// Side stringer in the XZ plane ascending along DirSign (+1/-1) from StartX toward Run.
// Inclined C-section clipped flat at SeatZ and plumb-cut at the landing end; C-pocket milled from the inner face.
inline std::string AddCopedStairStringer(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    double                  StartX,
    double                  StartZ,
    double                  DirSign,
    double                  CenterY,
    double                  SeatZ,
    double                  Run,
    double                  TotalRise,
    double                  VerticalDepth,
    double                  FlangeWidth = 0.076,
    double                  WebT        = 0.008,
    double                  FlangeT     = 0.011,
    const char*             Channel     = "StructureGrey")
{
    const double U0    = StartX - DirSign * 0.06;
    const double U1    = StartX + DirSign * (Run + 0.02);
    const double Slope = TotalRise / std::max(0.10, Run);
    auto TopZAt = [&](double X) { return StartZ + (X - StartX) * DirSign * Slope - StringerTopOffset(); };
    const double ZTop0 = std::max(SeatZ + 0.05, TopZAt(U0));
    const double ZTop1 = TopZAt(U1);
    const double ZBot1 = ZTop1 - VerticalDepth;

    const Vector3 XDir { DirSign, 0.0, 0.0 };
    OrthonormalBasis SidePlane = ConstructCustomBasis({ 0.0, 0.0, 0.0 }, XDir, { 0.0, 0.0, 1.0 });
    // Plane.ZAxis = (0, -DirSign, 0): choose start Y face so extrusion crosses [CenterY - B/2, CenterY + B/2].
    SidePlane.Origin.Y = (DirSign > 0.0) ? (CenterY + 0.5 * FlangeWidth) : (CenterY - 0.5 * FlangeWidth);

    std::vector<Vector2> Raw = {
        { DirSign * U0, SeatZ - 0.02 },
        { DirSign * U0, ZTop0 },
        { DirSign * U1, ZTop1 },
        { DirSign * U1, ZBot1 },
    };
    std::vector<Vector2> Profile = ClipPolygonAboveZ(Raw, SeatZ);
    if (Profile.size() < 3u) return {};
    double Area2 = 0.0;
    for (std::size_t I = 0; I < Profile.size(); ++I)
    {
        const Vector2 A = Profile[I], B = Profile[(I + 1) % Profile.size()];
        Area2 += A.X * B.Y - B.X * A.Y;
    }
    if (Area2 < 0.0) std::reverse(Profile.begin(), Profile.end());

    // ONE shop-welded manifold solid: coped blank unioned with whatever same-finish attachments the caller adds
    // via FeatureBoxAt/FeatureMemberAt before calling FinishBodyRegion (AddStairFlight unions tread seat/web tabs).
    JointDetail::WeldmentBuilder Stringer(Rec, Caption, SketcherStudioMatcap, Channel);
    Stringer.Contour("Factory.CopedStringerBlank", SidePlane, Profile, FlangeWidth, 0.0);

    // Mill the C-channel pocket from the inner face: leaves WebT outer web + FlangeT top/bottom flanges.
    const double P0x = StartX - DirSign * 0.20, P1x = StartX + DirSign * (Run + 0.15);
    std::vector<Vector2> PocketRaw = {
        { DirSign * P0x, TopZAt(P0x) - VerticalDepth + FlangeT },
        { DirSign * P0x, TopZAt(P0x) - FlangeT },
        { DirSign * P1x, TopZAt(P1x) - FlangeT },
        { DirSign * P1x, TopZAt(P1x) - VerticalDepth + FlangeT },
    };
    std::vector<Vector2> Pocket = ClipPolygonAboveZ(PocketRaw, SeatZ + FlangeT);
    if (Pocket.size() >= 3u)
    {
        double PArea2 = 0.0;
        for (std::size_t I = 0; I < Pocket.size(); ++I)
        {
            const Vector2 A = Pocket[I], B = Pocket[(I + 1) % Pocket.size()];
            PArea2 += A.X * B.Y - B.X * A.Y;
        }
        if (PArea2 < 0.0) std::reverse(Pocket.begin(), Pocket.end());
        OrthonormalBasis PocketPlane = SidePlane;
        PocketPlane.Origin.Y = (DirSign > 0.0) ? (CenterY - 0.5 * FlangeWidth - 0.006) : (CenterY + 0.5 * FlangeWidth + 0.006);
        Stringer.CutContour("Factory.StringerChannelMill", PocketPlane, Pocket, FlangeWidth - WebT + 0.006, 0.0);
    }
    if (Stringer.Key().empty()) return {};
    Rec.LabelAndStyleBody(Stringer.Key(), Caption, SketcherStudioMatcap, Channel);
    return Stringer.Key();
}

// Bolted stair tread: open 30x3 grating (bearing bars spanning Y between stringers), serrated L-angle contrast nosing
// with raised ribs, and welded vertical web tabs + horizontal seat angles touching both stringer and tread underside.
inline void AddPrecisionStairTread(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    double                  StartX,
    double                  StartZ,
    double                  Run,
    double                  TotalRise,
    double                  XNose,
    double                  DirSign,
    double                  CenterY,
    double                  TopZ,
    double                  TreadDepth,
    double                  ClearWidth,
    const char*             GratingChannel = "Galvanized",
    const char*             NosingChannel  = "SafetyNosing",
    const char*             SteelChannel   = "StructureGrey",
    const std::string*      StringerKeys   = nullptr)
{
    const double CX = XNose - DirSign * 0.5 * TreadDepth;
    AddOpenGratingPanel(Rec, Prefix + "Grating30x3", { CX, CenterY, 0.0 }, TopZ,
                        TreadDepth, ClearWidth, true, GratingChannel, 0.030, 0.003, 0.028);
    // Serrated 40 x 30 x 5 L-nosing on leading edge: top lip + downturned front flange in one L-extrusion across Y.
    const OrthonormalBasis NosePlane = ConstructCustomBasis(
        { 0.0, CenterY + DirSign * 0.5 * ClearWidth, 0.0 }, { DirSign, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
    std::vector<Vector2> LProfile = {
        { DirSign * (XNose - DirSign * 0.045), TopZ }, { DirSign * (XNose + DirSign * 0.002), TopZ },
        { DirSign * (XNose + DirSign * 0.002), TopZ - 0.032 }, { DirSign * (XNose - DirSign * 0.003), TopZ - 0.032 },
        { DirSign * (XNose - DirSign * 0.003), TopZ - 0.005 }, { DirSign * (XNose - DirSign * 0.045), TopZ - 0.005 },
    };
    if (DirSign < 0.0) std::reverse(LProfile.begin(), LProfile.end());
    const std::string NoseKey = ExtrudeProfile(Rec, 
        NosePlane, LProfile, 0.0, SketchCornerShape::Chamfer, ClearWidth,
        FeatureCombination::Separate, {}, "Factory.TreadNosingAngle");
    Rec.LabelAndStyleBody(NoseKey, Prefix + "SerratedNosingL40", SketcherStudioMatcap, NosingChannel);
    for (int R = 0; R < 3; ++R)
    {
        FeatureBoxAt(Rec, NoseKey,
                     { XNose - DirSign * (0.010 + 0.013 * double(R)), CenterY, TopZ + 0.001 },
                     { 0.004, ClearWidth - 0.01, 0.003 }, FeatureCombination::Union, "Factory.NosingSerration");
    }

    // Welded seat angle + vertical web tab down onto the inclined stringer top flange (exact contact at both ends).
    const double Slope = TotalRise / std::max(0.10, Run);
    const double BrackX = XNose - DirSign * 0.055;
    const double StrTopZ = StartZ + (BrackX - StartX) * DirSign * Slope - StringerTopOffset();
    for (int S = -1; S <= 1; S += 2)
    {
        const double Y = CenterY + double(S) * (0.5 * ClearWidth + 0.025);
        const double ZSeatBot = TopZ - 0.038;
        const double TabH = std::max(0.025, ZSeatBot - (StrTopZ - 0.015));
        if (StringerKeys && !StringerKeys[(S + 1) / 2].empty())
        {
            // Same-finish shop-welded attachments: seat angle unions deeper into the sloped stringer top flange,
            // web tab embeds past it — plain face-on-face kisses boolean-union into degenerate slivers.
            FeatureBoxAt(Rec, StringerKeys[(S + 1) / 2],
                         { BrackX, Y, ZSeatBot + 0.000 }, { 0.095, 0.050, 0.016 },
                         FeatureCombination::Union, "Factory.TreadSeat");
            FeatureBoxAt(Rec, StringerKeys[(S + 1) / 2],
                         { BrackX, Y, ZSeatBot - 0.5 * TabH + 0.002 }, { 0.085, 0.006, TabH },
                         FeatureCombination::Union, "Factory.TreadWebTab");
            continue;
        }
        AddBoxAt(Rec, "Factory.TreadSeat", IndexedTag((Prefix + "SeatAngle").c_str(), S),
                 { BrackX, Y, ZSeatBot + 0.004 }, { 0.095, 0.050, 0.008 }, SteelChannel);
        AddBoxAt(Rec, "Factory.TreadWebTab", IndexedTag((Prefix + "WebTab").c_str(), S),
                 { BrackX, Y, ZSeatBot - 0.5 * TabH + 0.002 }, { 0.085, 0.006, TabH }, SteelChannel);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                        EN ISO 14122-4 CAGED LADDER ASSEMBLY
//------------------------------------------------------------------------------------------------------------------------

struct LadderGeometry
{
    double      TopZ     = 0.0;
    double      StileX   = 0.28;
    double      CageCY   = -0.32;
    double      CageROut = 0.40;
    double      CageZ0   = 2.40;
    double      AngMax   = 1.0;
    std::string WeldKey  {}; // Finished stile/cage weldment body — same-finish extras weld straight into it.
};

// Fixed ladder facing -Y (climber on -Y side, host structure toward +HostReach in +Y).
// Rolled 50x5 flat-bar C-hoops (exact partial revolve), 6 flat-bar straps on outer hoop face, SHS flat-up rungs,
// cranked walk-through stiles, and standoff brackets that physically reach HostFaceY.
inline LadderGeometry AddCagedLadderAssembly(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 Base,
    double                  ClimbH,
    double                  ClearW,
    double                  RungPitch,
    bool                    Cage,
    double                  CageDiam,
    double                  HoopPitch,
    double                  HostFaceY,
    bool                    Standoffs,
    const char*             SteelChannel,
    const char*             RailChannel)
{
    const double HalfW  = 0.5 * ClearW;
    const double TopZ   = Base.Z + ClimbH;
    const double ExtH   = 1.10;
    const double StileX = HalfW + 0.032;

    // ONE shop-welded manifold solid: stiles + rungs + walk-through grab posts + (cage hoops/wings/straps) are all
    // unioned; per-member finishes collapse into the ladder's single painted finish. Mixed-finish interfaces
    // (stile foot plates, standoff arms onto the host frame) stay separate bolted joints with visible hardware.
    JointDetail::WeldmentBuilder Ladder(Rec, Prefix + "Weldment", SketcherStudioMatcap, SteelChannel);

    for (int Side = -1; Side <= 1; Side += 2)
    {
        const double X = Base.X + double(Side) * StileX;
        // 65 x 12 flat-bar stile on footplate at base
        Ladder.Member(IndexedTag((Prefix + "Stile65x12").c_str(), Side).c_str(),
                      { X, Base.Y, Base.Z + 0.006 }, { X, Base.Y, TopZ + 0.12 },
                      0.065, 0.012, { 0.0, 1.0, 0.0 }, 0.0);
        // G1 cranked walk-through grab extension curving +0.32 m toward arrival landing and up to +1.10 m (shop-welded to stile top)
        const OrthonormalBasis SidePlane = ConstructCustomBasis(
            { X, Base.Y, TopZ }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 });
        // Grab post is a loose slip-over tube: mixed-finish (CraneYellow RailChannel) over the grey stile —
        // a tangent-welded G1 pipe would sliver the boolean, so the clamping story is a real set-screw, not a weld.
        AddExactBentPipe2D(Rec, "Factory.LadderWalkthroughGrab", IndexedTag((Prefix + "WalkthroughGrab").c_str(), Side),
                           SidePlane, { { 0.0, -0.04 }, { 0.0, 0.52 }, { 0.34, 0.52 }, { 0.34, ExtH } },
                           0.14, 0.0212, RailChannel);
        JointDetail::AddHexBoltAssembly(Rec, IndexedTag((Prefix + "GrabSetScrew").c_str(), (Side + 1) / 2),
                                        { X, Base.Y - 0.0065, TopZ - 0.022 }, { 0.0, 1.0, 0.0 },
                                        0.008, 0.009, "Hardware", "CncAluminium", false);
        if (Base.Z < 0.05)
        {
            const std::vector<Vector2> StileFootHoles = {
                { -0.035, -0.035 }, { 0.035, -0.035 }, { 0.035, 0.035 }, { -0.035, 0.035 }
            };
            AddDrilledBasePlate(Rec, IndexedTag((Prefix + "StileFoot").c_str(), Side), { X, Base.Y, 0.0 },
                                0.0, 0.12, 0.12, 0.010, 0.015, StileFootHoles, 0.0088);
            int FootBolt = 0;
            for (const Vector2& H : StileFootHoles)
            {
                AddHexAnchorBolt(Rec, IndexedTag((Prefix + "StileFootAnchor").c_str(), (Side + 1) * 10 + FootBolt++),
                                 { X + H.X, Base.Y + H.Y, 0.002 }, 0.010, 0.002, 0.016);
            }
        }
    }

    const int    Spaces = std::max(2, int(std::lround(ClimbH / std::clamp(RungPitch, 0.225, 0.300))));
    const double Pitch  = ClimbH / double(Spaces);
    for (int R = 1; R < Spaces; ++R)
    {
        const double Z = Base.Z + double(R) * Pitch;
        Ladder.Member(IndexedTag((Prefix + "RungSHS30").c_str(), R).c_str(),
                      { Base.X - HalfW - 0.026, Base.Y - 0.006, Z },
                      { Base.X + HalfW + 0.026, Base.Y - 0.006, Z },
                      0.030, 0.030, { 0.0, 0.0, 1.0 }, 0.003);
    }

    if (Standoffs && HostFaceY > Base.Y + 0.05)
    {
        const int Brackets = std::max(2, int(std::ceil(ClimbH / 2.20)) + 1);
        for (int B = 0; B < Brackets; ++B)
        {
            const double Z = Base.Z + 0.30 + (ClimbH - 0.40) * double(B) / double(Brackets - 1);
            // Cross-tie + outrigger arms + host clip plates: ONE welded clamp bracket per level (Hardware),
            // then a real hex bolt through each clip plate into the host face (mixed-finish, visible hardware).
            JointDetail::WeldmentBuilder Standoff(Rec, IndexedTag((Prefix + "StandoffBracket").c_str(), B),
                                                  SketcherStudioMatcap, "Hardware");
            Standoff.Member(IndexedTag((Prefix + "StandoffTie").c_str(), B).c_str(),
                            { Base.X - StileX - 0.02, Base.Y + 0.012, Z }, { Base.X + StileX + 0.02, Base.Y + 0.012, Z },
                            0.050, 0.008, { 0.0, 0.0, 1.0 }, 0.0);
            for (int Side = -1; Side <= 1; Side += 2)
            {
                const double X = Base.X + double(Side) * StileX;
                Standoff.Member(IndexedTag((Prefix + "StandoffArm").c_str(), B * 2 + (Side + 1) / 2).c_str(),
                                { X, Base.Y + 0.008, Z }, { X, HostFaceY - 0.006, Z },
                                0.050, 0.008, { 0.0, 0.0, 1.0 }, 0.0);
                Standoff.Plate(IndexedTag((Prefix + "HostClipPlate").c_str(), B * 2 + (Side + 1) / 2).c_str(),
                               { X, HostFaceY - 0.003, Z }, { 0.10, 0.010, 0.12 }, 0.0015, SketchCornerShape::Chamfer);
            }
            (void)Standoff.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
            for (int Side = -1; Side <= 1; Side += 2)
            {
                const double X = Base.X + double(Side) * StileX;
                // Host-side: hex bolt through the clip plate into the host face.
                JointDetail::AddHexBoltAssembly(Rec, IndexedTag((Prefix + "StandoffBolt").c_str(), B * 2 + (Side + 1) / 2),
                                   { X, HostFaceY - 0.008, Z }, { 0.0, 1.0, 0.0 },
                                   0.016, 0.011, "Hardware", "CncAluminium", false);
                // Ladder-side: hex bolt through the stile web into the clamp tie — visible mixed-finish fastening on the climber side too.
                JointDetail::AddHexBoltAssembly(Rec, IndexedTag((Prefix + "StandoffWebBolt").c_str(), B * 2 + (Side + 1) / 2),
                                   { X, Base.Y - 0.007, Z }, { 0.0, 1.0, 0.0 },
                                   0.020, 0.011, "Hardware", "CncAluminium", false);
            }
        }
    }

    LadderGeometry Geo { TopZ, StileX, Base.Y - 0.32, 0.40, Base.Z + 2.40, 1.0, {} };
    if (Cage && ClimbH > 2.6)
    {
        const double ZStart = Base.Z + std::min(2.40, 0.45 * ClimbH);
        const double ZEnd   = TopZ + 0.55;
        const int    Hoops  = std::max(2, int(std::ceil((ZEnd - ZStart) / std::clamp(HoopPitch, 0.50, 1.50))));
        const double RIn    = 0.5 * std::clamp(CageDiam, 0.65, 0.85);
        const double ROut   = RIn + 0.005; // 50 x 5 rolled flat bar
        const double BackY  = Base.Y - 0.700;
        const double CY     = BackY + RIn;
        const double HalfCh = std::min(ROut * 0.94, HalfW + 0.055);
        const double AngMax = std::asin(std::clamp(HalfCh / ROut, 0.25, 0.97));
        const double StartA = -HalfPiConstant - AngMax;
        const double SweepA = 2.0 * AngMax;
        for (int HIdx = 0; HIdx <= Hoops; ++HIdx)
        {
            const double Z = ZStart + (ZEnd - ZStart) * double(HIdx) / double(Hoops);
            Ladder.Revolve("HoopFB50x5", { Base.X, CY, Z - 0.025 }, { 0.0, 0.0, 1.0 },
                           { { RIn, 0.0 }, { ROut, 0.0 }, { ROut, 0.050 }, { RIn, 0.050 } },
                           SweepA, { std::cos(StartA), std::sin(StartA), 0.0 });
            // Cage-to-stile flat-bar wings at both hoop ends so cage is welded to ladder, not floating around it
            for (int Side = -1; Side <= 1; Side += 2)
            {
                const double XHoop = Base.X + double(Side) * HalfCh;
                const double YHoop = CY + ROut * std::sin(-HalfPiConstant - AngMax);
                const Vector3 WingP0 { Base.X + double(Side) * StileX, Base.Y - 0.004, Z };
                const Vector3 WingP1 { XHoop, YHoop + 0.004, Z };
                const Vector3 WingDir = Normalize(WingP1 - WingP0);
                Ladder.Member(IndexedTag((Prefix + "CageWing").c_str(), HIdx * 2 + (Side + 1) / 2).c_str(),
                              WingP0, WingP1 + WingDir * 0.020, 0.040, 0.005, { 0.0, 0.0, 1.0 }, 0.0);
            }
        }
        // 6 vertical 40x5 straps seated on hoop outer face (overlap 2 mm into hoop radial thickness)
        constexpr int Straps = 6;
        for (int S = 0; S < Straps; ++S)
        {
            const double A  = StartA + SweepA * double(S) / double(Straps - 1);
            const double RR = ROut - 0.002;
            const double X  = Base.X + RR * std::cos(A);
            const double Y  = CY + RR * std::sin(A);
            Ladder.Member(IndexedTag((Prefix + "CageStrap").c_str(), S).c_str(),
                          { X, Y, ZStart - 0.02 }, { X, Y, ZEnd + 0.02 },
                          0.040, 0.005, { -std::sin(A), std::cos(A), 0.0 }, 0.0);
        }
        Geo = { TopZ, StileX, CY, ROut, ZStart, AngMax, {} };
    }
    (void)Ladder.Finish(BlendProfile::Chamfer, 0.0006, 0.006);
    Geo.WeldKey = Ladder.Key();
    return Geo;
}

//------------------------------------------------------------------------------------------------------------------------
//                                             MECHANICAL DRIVES & BEARINGS
//------------------------------------------------------------------------------------------------------------------------

// Double-flanged travel wheel with bored hub & axle. RailContact = bottom tread contact on rail head.
inline void AddCraneWheel(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 RailContact,
    double                  Radius,
    double                  Width,
    bool                    AxisAlongX)
{
    const Vector3 Axis = AxisAlongX ? Vector3{ 1.0, 0.0, 0.0 } : Vector3{ 0.0, 1.0, 0.0 };
    const Vector3 Base = RailContact + Vector3{ 0.0, 0.0, Radius } - Axis * (0.5 * Width);
    const OrthonormalBasis Plane = ConstructCustomBasis(
        Base, AxisAlongX ? Vector3{ 0.0, 1.0, 0.0 } : Vector3{ -1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
    const double F = 0.12 * Width;
    const std::string Key = Rec.RevolveMeridian(
        Plane,
        {
            { 0.24 * Radius, 0.0 }, { 1.06 * Radius, 0.0 }, { 1.06 * Radius, F },
            { Radius, F + 0.008 }, { Radius, Width - F - 0.008 }, { 1.06 * Radius, Width - F },
            { 1.06 * Radius, Width }, { 0.24 * Radius, Width },
        },
        TwoPiConstant, FeatureCombination::Separate, {}, "Factory.CraneWheel");
    Rec.ApplyRollingBallBevelsInBox(
        Key, Base - Vector3{ Width, Width, Radius * 1.2 }, Base + Axis * Width + Vector3{ Width, Width, Radius * 1.2 },
        BlendProfile::Chamfer, 0.003, Width * 0.6);
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, "MachinedSteel");
    // Through axle overlapping wheel bore
    AddRoundMember(Rec, "Factory.WheelAxle", Caption + "Axle",
                   Base - Axis * 0.04, Base + Axis * (Width + 0.04), 0.235 * Radius, "Hardware");
}

// Foot-mounted finned TEFC brake-gearmotor seated on a real machined bedplate at SeatZ.
inline void AddFootMountedGearmotor(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 ShaftCenter,
    Vector3                 AxisDir,
    double                  Radius,
    double                  BodyLen,
    double                  SeatZ,
    const char*             Channel = "StructureBlue")
{
    const Vector3 Dir   = Normalize(AxisDir);
    const Vector3 Side  = Normalize(Cross({ 0.0, 0.0, 1.0 }, Dir));
    const Vector3 Up    = Normalize(Cross(Dir, Side));
    const Vector3 Start = ShaftCenter - Dir * (0.5 * BodyLen);
    const Vector3 End   = ShaftCenter + Dir * (0.5 * BodyLen);
    const OrthonormalBasis AxialPlane = BeamBasis(Start, Dir, Up);
    // Revolved finned stator profile (4 cooling-fin rings + end bells) in one exact body
    const double L = BodyLen;
    std::vector<Vector2> Meridian = { { 0.0, 0.0 }, { 0.88 * Radius, 0.0 }, { 0.88 * Radius, 0.12 * L } };
    for (int F = 0; F < 5; ++F)
    {
        const double Z0 = (0.12 + 0.13 * double(F)) * L;
        Meridian.push_back({ 0.92 * Radius, Z0 });
        Meridian.push_back({ 1.10 * Radius, Z0 + 0.015 * L });
        Meridian.push_back({ 1.10 * Radius, Z0 + 0.045 * L });
        Meridian.push_back({ 0.92 * Radius, Z0 + 0.060 * L });
    }
    Meridian.push_back({ 0.86 * Radius, 0.86 * L });
    Meridian.push_back({ 0.86 * Radius, L });
    Meridian.push_back({ 0.0, L });
    const std::string MotorKey = Rec.RevolveMeridian(
        ConstructCustomBasis(Start, Side, Dir), Meridian, TwoPiConstant, FeatureCombination::Separate, {}, "Factory.FinnedMotor");
    (void)AxialPlane;
    // Terminal box unioned on top
    const Vector3 TB = Lerp3(Start, End, 0.52) + Up * (Radius + 0.028);
    (void)Rec.ExtrudeCenteredRect(
        BeamBasis(TB - Up * 0.04, Up, Dir), 0.0, 0.0, 0.42 * L, 1.10 * Radius, 0.006, SketchCornerShape::Fillet, 0.08,
        FeatureCombination::Union, MotorKey, "Factory.MotorTerminalBox");
    Rec.LabelAndStyleBody(MotorKey, Prefix + "FinnedStator", SketcherStudioMatcap, Channel);

    // Fan cowl at rear
    AddRoundMember(Rec, "Factory.MotorFanCowl", Prefix + "FanCowl",
                   End - Dir * 0.01, End + Dir * (0.35 * Radius), 0.96 * Radius, "Hardware");
    // Brake / gearbox at front with output shaft
    const Vector3 GearEnd = Start - Dir * (0.85 * Radius);
    AddRoundMember(Rec, "Factory.GearboxCase", Prefix + "HelicalGearbox",
                   GearEnd, Start + Dir * (0.05 * L), 1.18 * Radius, Channel);
    AddRoundMember(Rec, "Factory.OutputShaft", Prefix + "OutputShaft",
                   GearEnd - Dir * (0.55 * Radius), GearEnd + Dir * 0.01, 0.28 * Radius, "MachinedSteel");
    // Machined bedplate seated exactly on SeatZ + riser feet carrying gearbox & motor barrel (real load path!)
    const Vector3 BedMid = GearEnd + Dir * (0.5 * (BodyLen + 0.85 * Radius));
    const double  BedL   = BodyLen + 0.85 * Radius + 0.06;
    const double  BedTop = SeatZ + 0.024;
    AddBoxMember(Rec, "Factory.DriveBedplate", Prefix + "MachinedBedplate",
                 { BedMid.X - 0.5 * BedL * Dir.X, BedMid.Y - 0.5 * BedL * Dir.Y, SeatZ },
                 { BedMid.X + 0.5 * BedL * Dir.X, BedMid.Y + 0.5 * BedL * Dir.Y, SeatZ },
                 2.3 * Radius, 0.024, { 0.0, 0.0, 1.0 }, "Hardware", 0.004);
    const double RiserH = (ShaftCenter.Z - 0.95 * Radius) - BedTop;
    if (RiserH > 0.02)
    {
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 FC = ShaftCenter + Side * (double(S) * 0.70 * Radius);
            AddBoxAt(Rec, "Factory.MotorFoot", IndexedTag((Prefix + "RiserFoot").c_str(), S),
                     { FC.X, FC.Y, BedTop + 0.5 * RiserH - 0.002 },
                     { 0.55 * BodyLen, 0.055, RiserH + 0.01 }, "Hardware");
        }
    }
}

// Plummer / pillow-block bearing on horizontal support at SeatZ, shaft along AxisDir through ShaftCenter.
inline void AddPillowBlockBearing(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 ShaftCenter,
    Vector3                 AxisDir,
    double                  ShaftRadius,
    double                  SeatZ)
{
    const Vector3 Dir  = Normalize(AxisDir);
    const double  W    = 0.055;
    const double  BaseL= 0.18, BaseW = 0.075;
    const OrthonormalBasis Plane = BeamBasis(ShaftCenter - Dir * (0.5 * W), Dir, { 0.0, 0.0, 1.0 });
    const double H = std::max(0.06, ShaftCenter.Z - SeatZ + 0.024);
    const double R = std::max(0.038, ShaftCenter.Z - SeatZ + 0.010);
    const std::string Key = Rec.ExtrudeCenteredRect(
        Plane, 0.0, -0.5 * (ShaftCenter.Z - SeatZ) + 0.0, 2.0 * R, H, std::min(0.012, 0.30 * H), SketchCornerShape::Fillet, W,
        FeatureCombination::Separate, {}, "Factory.PillowBlockHousing");
    (void)Rec.ExtrudeCircle(
        ConstructCustomBasis(ShaftCenter - Dir * (0.5 * W + 0.006), Plane.XAxis, Plane.YAxis),
        0.0, 0.0, ShaftRadius * 1.12, W + 0.012, FeatureCombination::Difference, Key, "Factory.BearingBore");
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, "Hardware");
    // Bolted base foot
    const Vector3 Side = Normalize(Cross({ 0.0, 0.0, 1.0 }, Dir));
    (void)BaseL; (void)BaseW; (void)Side;
}


//------------------------------------------------------------------------------------------------------------------------
//                                              BUILDER ENTRY POINTS (BY FAMILY)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryBridgeCrane(SolidArcCadAccumulator& Rec);
void BuildFactoryJibCrane(SolidArcCadAccumulator& Rec);
void BuildFactoryGantryCrane(SolidArcCadAccumulator& Rec);

void BuildFactoryIndustrialStair(SolidArcCadAccumulator& Rec);
void BuildFactoryCrossoverPlatform(SolidArcCadAccumulator& Rec);
void BuildFactoryCagedLadder(SolidArcCadAccumulator& Rec);

void BuildFactoryBeltConveyor(SolidArcCadAccumulator& Rec);
void BuildFactoryStorageSilo(SolidArcCadAccumulator& Rec);
void BuildFactorySwitchgearLineup(SolidArcCadAccumulator& Rec);
void BuildFactoryPalletRack(SolidArcCadAccumulator& Rec);

// Shared crane hook block + true reeved falls (defined in SolidArcFactoryCranes.cpp).
void AddHookBlockAndReeving(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 BlockTop,
    double                  RopeTopZ,
    double                  Scale,
    const char*             BlockChannel,
    const char*             HookChannel);

} // namespace Frontier::Workspaces::Sketcher::FactoryDetail
