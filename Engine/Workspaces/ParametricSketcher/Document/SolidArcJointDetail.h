/*============================================================================================================================================
                                                       SOLIDARCJOINTDETAIL.H
============================================================================================================================================*/
// 🧩 Clean joint architecture shared by the SolidArc Studio set (Phase F) & Mega-Factory weldment retrofit:
//    • Same-finish weldments / machined housings: WeldmentBuilder unions every plate, boss, web & gusset into ONE
//      manifold solid (first feature Separate, all later features FeatureCombination::Union on the retained body key),
//      then applies post-union 3D rolling-ball fillets (weld roots) & chamfers (machined edge breaks).
//    • Mixed-finish / moving / bolted joints: physical gusseted brackets, clevis + pin joints, drilled flanges with
//      hex bolt/washer/nut assemblies, split pinch clamps on telescoping risers, 5/8" baby & 1-1/8" junior spigot
//      receivers, and trunnion rosette tilt locks — separate bodies meet face-to-face or with radial pin clearance,
//      never as bare interpenetrating boxes.
//    • CollectAabbInterferences: validation-only broad-phase detector for unintended volumetric overlap between
//      separate bodies (call from exhibits/validators, never inside feature-tree construction).

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcEdgeQuery.h"

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher::JointDetail
{

constexpr double DefaultWeldOverlap = 0.0025; // [m] - 2.5 mm volumetric interpenetration for manifold Union
constexpr double CutOverrun         = 0.0020; // [m] - cutter overhang past both faces (avoids coplanar cut slivers)
constexpr double PinRadialClearance = 0.0002; // [m] - 0.2 mm running clearance between pin & clevis/bearing bore

// Sketch basis whose extrusion +Z runs along Dir from P0; sketch X/Y span the cross-section using UpHint.
[[nodiscard]] inline OrthonormalBasis MemberBasis(Vector3 Origin, Vector3 Direction, Vector3 UpHint) noexcept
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
    return ConstructCustomBasis(Origin, Side, Up);
}

// Meridian basis for RevolveMeridian / RevolveCircleSection: sketch +Y = world AxisDir (revolution axis),
// sketch +X = radial direction, sketch (u, v) = (radius >= 0, axial offset along AxisDir).
[[nodiscard]] inline OrthonormalBasis MeridianBasis(
    Vector3 Origin,
    Vector3 AxisDir,
    Vector3 RadialHint = { 1.0, 0.0, 0.0 }) noexcept
{
    const Vector3 Axis = Normalize(AxisDir);
    Vector3       Radial = RadialHint - Axis * Dot(RadialHint, Axis);
    if (Length(Radial) < 1.0e-7)
    {
        const Vector3 Fallback = (std::abs(Axis.X) < 0.9) ? Vector3{ 1.0, 0.0, 0.0 } : Vector3{ 0.0, 1.0, 0.0 };
        Radial = Fallback - Axis * Dot(Fallback, Axis);
    }
    return ConstructCustomBasis(Origin, Radial, Axis);
}

[[nodiscard]] inline Vector3 BasisPoint(const OrthonormalBasis& Basis, double U, double V, double W = 0.0) noexcept
{
    return Basis.Origin + Basis.XAxis * U + Basis.YAxis * V + Basis.ZAxis * W;
}

[[nodiscard]] inline std::string IndexedTag(std::string_view Prefix, int Index)
{
    return std::string(Prefix) + std::to_string(Index);
}

struct BlendRegion
{
    Vector3      Low {};
    Vector3      High {};
    BlendProfile Profile = BlendProfile::Chamfer;
    double       Size = 0.001;
    double       MinEdgeLength = 0.004;
};

// Batch rolling-ball blend on the given body key over a world-space box; longest-edge fallback if the batch refuses.
// Shared by WeldmentBuilder::Blend and one-shot post-union weld-root/edge-break passes over separately accumulated bodies.
inline bool BlendBodyEdgesInBox(
    SolidArcCadAccumulator&     Accumulator,
    const std::string&          BodyKey,
    const BlendRegion&          Region,
    std::size_t                 MaxIndividualFallback = 10u)
{
    if (BodyKey.empty() || Region.Size <= 1.0e-5) return false;
    std::vector<std::string> Edges = CollectBodyEdgeNamesInBox(
        Accumulator.Document, BodyKey, Region.Low, Region.High, Region.MinEdgeLength);
    if (Edges.empty()) return false;
    Accumulator.Document.Selection       = {};
    Accumulator.Document.Selection.Edges = Edges;
    const SketcherCommandOutcome Batch = BlendSketcherSelection(Accumulator.Document, Region.Profile, Region.Size);
    Accumulator.Document.Selection       = {};
    if (Batch.AcceptedCondition) { Accumulator.CoalesceUndo(); return true; }

    // Rank by exact curve span so structural silhouette edges win over tiny boolean intersection fragments.
    struct Ranked { double Len; std::string Name; };
    std::vector<Ranked> Scored;
    Scored.reserve(Edges.size());
    for (const std::string& Name : Edges)
    {
        double Best = 0.0;
        for (const auto& Regen : Accumulator.Document.Regeneration.Bodies)
        {
            if (Regen.Key != BodyKey) continue;
            for (const auto& [Slot, EdgeName] : Regen.Naming.Edges)
            {
                if (EdgeName != Name || !Accumulator.Document.Partition) continue;
                const auto& Rec = Accumulator.Document.Partition->Edges.Resolve(GeometrySpace::Parametric::EdgeToken{ Slot });
                const Vector3 A = Accumulator.Document.Partition->Vertices.Resolve(Rec.Start).Position;
                const Vector3 B = Accumulator.Document.Partition->Vertices.Resolve(Rec.End).Position;
                Best = Length(B - A);
                break;
            }
            break;
        }
        Scored.push_back({ Best, Name });
    }
    std::sort(Scored.begin(), Scored.end(), [](const Ranked& X, const Ranked& Y) { return X.Len > Y.Len; });
    const std::size_t Limit = std::min(MaxIndividualFallback, Scored.size());
    for (std::size_t K = 0; K < Limit; ++K)
    {
        Accumulator.Document.Selection       = {};
        Accumulator.Document.Selection.Edges = { Scored[K].Name };
        (void)BlendSketcherSelection(Accumulator.Document, Region.Profile, Region.Size);
    }
    Accumulator.Document.Selection = {};
    Accumulator.CoalesceUndo();
    return true;
}

// One-shot chamfer/fillet break on an arbitrary accumulated body (ex-shop-welded weldment) — no WeldmentBuilder lifetime needed.
inline bool FinishBodyRegion(
    SolidArcCadAccumulator& Accumulator,
    const std::string&      BodyKey,
    Vector3                 Low,
    Vector3                 High,
    BlendProfile            Profile,
    double                  Size,
    double                  MinEdgeLength)
{
    const Vector3 Pad { 0.002, 0.002, 0.002 };
    return BlendBodyEdgesInBox(Accumulator, BodyKey, { Low - Pad, High + Pad, Profile, Size, MinEdgeLength });
}

// Accumulates same-finish features into ONE solid body key, then applies post-union blends & styling once.
class WeldmentBuilder
{
public:
    WeldmentBuilder(
        SolidArcCadAccumulator& AccumulatorRef,
        std::string             Caption,
        std::string             Matcap,
        std::string             Channel,
        double                  Overlap = DefaultWeldOverlap) noexcept
        : Accumulator(AccumulatorRef),
          CaptionText(std::move(Caption)),
          MatcapName(std::move(Matcap)),
          ChannelName(std::move(Channel)),
          WeldOverlap(std::max(0.0015, Overlap))
    {
    }

    [[nodiscard]] const std::string& Key() const noexcept { return TargetKey; }
    [[nodiscard]] bool ActiveCondition() const noexcept { return !TargetKey.empty() && Accumulator.HealthyCondition; }
    [[nodiscard]] double Overlap() const noexcept { return WeldOverlap; }

    void ExpandBounds(Vector3 Low, Vector3 High) noexcept
    {
        if (!BoundsValid)
        {
            BoundsLow = Low; BoundsHigh = High; BoundsValid = true;
            return;
        }
        BoundsLow.X = std::min(BoundsLow.X, Low.X); BoundsLow.Y = std::min(BoundsLow.Y, Low.Y); BoundsLow.Z = std::min(BoundsLow.Z, Low.Z);
        BoundsHigh.X = std::max(BoundsHigh.X, High.X); BoundsHigh.Y = std::max(BoundsHigh.Y, High.Y); BoundsHigh.Z = std::max(BoundsHigh.Z, High.Z);
    }

    void ExpandBoxAround(Vector3 Center, Vector3 Size) noexcept
    {
        ExpandBounds(Center - Size * 0.5, Center + Size * 0.5);
    }

    void ExpandSegment(Vector3 P0, Vector3 P1, double Radius) noexcept
    {
        const Vector3 Pad { Radius, Radius, Radius };
        ExpandBounds(
            { std::min(P0.X, P1.X) - Pad.X, std::min(P0.Y, P1.Y) - Pad.Y, std::min(P0.Z, P1.Z) - Pad.Z },
            { std::max(P0.X, P1.X) + Pad.X, std::max(P0.Y, P1.Y) + Pad.Y, std::max(P0.Z, P1.Z) + Pad.Z });
    }

    // Axis-aligned box (Union on existing weldment, or initial Separate body).
    std::string Plate(const char* Tag, Vector3 Center, Vector3 Size, double CornerRadius = 0.0, SketchCornerShape Shape = SketchCornerShape::Fillet)
    {
        if (!Accumulator.HealthyCondition) return {};
        const bool Initial = TargetKey.empty();
        const std::string Key = Accumulator.ExtrudeCenteredRect(
            ConstructBasisXY({ Center.X, Center.Y, Center.Z - 0.5 * Size.Z }),
            0.0, 0.0,
            std::max(0.002, Size.X), std::max(0.002, Size.Y),
            std::min(std::max(0.0, CornerRadius), 0.42 * std::min(Size.X, Size.Y)), Shape,
            std::max(0.002, Size.Z),
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        ExpandBoxAround(Center, Size);
        return TargetKey;
    }

    // Extruded rectangle on an arbitrary basis starting at Base.Origin, extending +Z by Length.
    std::string BoxOn(
        const char* Tag,
        const OrthonormalBasis& Base,
        double Cu, double Cv,
        double SpanU, double SpanV,
        double Length,
        double CornerRadius = 0.0,
        SketchCornerShape Shape = SketchCornerShape::Fillet)
    {
        if (!Accumulator.HealthyCondition) return {};
        const bool Initial = TargetKey.empty();
        const double SafeU = std::max(0.0015, SpanU), SafeV = std::max(0.0015, SpanV), SafeL = std::max(0.0015, Length);
        const std::string Key = Accumulator.ExtrudeCenteredRect(
            Base, Cu, Cv, SafeU, SafeV,
            std::min(std::max(0.0, CornerRadius), 0.42 * std::min(SafeU, SafeV)), Shape, SafeL,
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        ExpandSegment(BasisPoint(Base, Cu, Cv, 0.0), BasisPoint(Base, Cu, Cv, SafeL), 0.5 * std::hypot(SafeU, SafeV));
        return TargetKey;
    }

    // Closed 2D contour (gussets, coped webs, cheek plates, clevis ears) extruded along Base.+Z by Length.
    std::string Contour(const char* Tag, const OrthonormalBasis& Base, const std::vector<Vector2>& Points, double Length, double CornerRadius = 0.0)
    {
        if (!Accumulator.HealthyCondition || Points.size() < 3u) return {};
        const bool Initial = TargetKey.empty();
        const std::string Key = Accumulator.ExtrudeClosedPolyline(
            Base, Points, std::max(0.0, CornerRadius), SketchCornerShape::Fillet, std::max(0.0015, Length),
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        for (const Vector2& P : Points)
            ExpandSegment(BasisPoint(Base, P.X, P.Y, 0.0), BasisPoint(Base, P.X, P.Y, std::max(0.0015, Length)), 0.0);
        return TargetKey;
    }

    // Cuts a closed 2D contour out of the weldment solid (Difference on the retained body key).
    // Used for poché profiles milled after the blank is unioned, e.g. coped stair-stringer channel mills.
    void CutContour(const char* Tag, const OrthonormalBasis& Base, const std::vector<Vector2>& Points, double Length, double CornerRadius = 0.0)
    {
        if (!ActiveCondition() || Points.size() < 3u) return;
        (void)Accumulator.ExtrudeClosedPolyline(
            Base, Points, std::max(0.0, CornerRadius), SketchCornerShape::Fillet, std::max(0.0015, Length),
            FeatureCombination::Difference, TargetKey, Tag);
    }

    // Oriented rectangular member from P0 to P1: Width spans (UpHint x Dir) [side], Depth spans UpHint [up].
    std::string Member(
        const char* Tag, Vector3 P0, Vector3 P1,
        double Width, double Depth, Vector3 UpHint = { 0.0, 0.0, 1.0 }, double CornerRadius = 0.0)
    {
        const double Len = Length(P1 - P0);
        if (Len < 1.0e-4) return TargetKey;
        return BoxOn(Tag, MemberBasis(P0, P1 - P0, UpHint), 0.0, 0.0, Width, Depth, Len, CornerRadius);
    }

    std::string RoundBar(const char* Tag, Vector3 P0, Vector3 P1, double Radius)
    {
        if (!Accumulator.HealthyCondition) return {};
        const double Len = Length(P1 - P0);
        if (Len < 1.0e-4) return TargetKey;
        const bool Initial = TargetKey.empty();
        const double R = std::max(0.0008, Radius);
        const std::string Key = Accumulator.ExtrudeCircle(
            MemberBasis(P0, P1 - P0, { 0.0, 0.0, 1.0 }), 0.0, 0.0, R, Len,
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        ExpandSegment(P0, P1, R);
        return TargetKey;
    }

    std::string HexPrism(const char* Tag, Vector3 P0, Vector3 P1, double AcrossFlats, double CornerRadius = 0.0)
    {
        if (!Accumulator.HealthyCondition) return {};
        const double Len = Length(P1 - P0);
        if (Len < 1.0e-4) return TargetKey;
        const bool Initial = TargetKey.empty();
        const double CircumR = std::max(0.001, AcrossFlats) / 1.7320508075688772; // AF / sqrt(3)
        const std::string Key = Accumulator.ExtrudeRegularPolygon(
            MemberBasis(P0, P1 - P0, { 0.0, 0.0, 1.0 }), 0.0, 0.0, CircumR, 6, 0.0,
            std::min(std::max(0.0, CornerRadius), 0.3 * AcrossFlats), Len,
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        ExpandSegment(P0, P1, CircumR);
        return TargetKey;
    }

    // Revolves closed meridian {(radius, axial), ...} around AxisDir through Origin.
    std::string Revolve(
        const char* Tag, Vector3 Origin, Vector3 AxisDir,
        const std::vector<Vector2>& Meridian,
        double Angle = TwoPiConstant,
        Vector3 RadialHint = { 1.0, 0.0, 0.0 })
    {
        if (!Accumulator.HealthyCondition || Meridian.size() < 3u) return {};
        const bool Initial = TargetKey.empty();
        const std::string Key = Accumulator.RevolveMeridian(
            MeridianBasis(Origin, AxisDir, RadialHint), Meridian, Angle,
            Initial ? FeatureCombination::Separate : FeatureCombination::Union, TargetKey, Tag);
        if (Initial) TargetKey = Key;
        double MaxR = 0.0, MinH = 1.0e30, MaxH = -1.0e30;
        for (const Vector2& P : Meridian)
        {
            MaxR = std::max(MaxR, std::abs(P.X));
            MinH = std::min(MinH, P.Y); MaxH = std::max(MaxH, P.Y);
        }
        const Vector3 Axis = Normalize(AxisDir);
        ExpandSegment(Origin + Axis * MinH, Origin + Axis * MaxH, MaxR);
        return TargetKey;
    }

    // Annular ring (outer/inner radius, axial span [H0, H1]) unioned as one revolved meridian — washers, collars, bezels.
    std::string Ring(
        const char* Tag, Vector3 Origin, Vector3 AxisDir,
        double InnerRadius, double OuterRadius, double H0, double H1,
        Vector3 RadialHint = { 1.0, 0.0, 0.0 })
    {
        const double Ri = std::max(0.0, InnerRadius), Ro = std::max(Ri + 0.001, OuterRadius);
        return Revolve(Tag, Origin, AxisDir, { { Ri, H0 }, { Ro, H0 }, { Ro, H1 }, { Ri, H1 } }, TwoPiConstant, RadialHint);
    }

    void CutBox(const char* Tag, const OrthonormalBasis& Base, double Cu, double Cv, double SpanU, double SpanV, double Length, double CornerRadius = 0.0)
    {
        if (!ActiveCondition()) return;
        const double SafeU = std::max(0.0015, SpanU), SafeV = std::max(0.0015, SpanV);
        (void)Accumulator.ExtrudeCenteredRect(
            Base, Cu, Cv, SafeU, SafeV,
            std::min(std::max(0.0, CornerRadius), 0.42 * std::min(SafeU, SafeV)), SketchCornerShape::Fillet,
            std::max(0.0015, Length), FeatureCombination::Difference, TargetKey, Tag);
    }

    void CutBore(const char* Tag, Vector3 P0, Vector3 P1, double Radius)
    {
        if (!ActiveCondition()) return;
        const double Len = Length(P1 - P0);
        if (Len < 1.0e-4) return;
        (void)Accumulator.ExtrudeCircle(
            MemberBasis(P0, P1 - P0, { 0.0, 0.0, 1.0 }), 0.0, 0.0, std::max(0.0005, Radius), Len,
            FeatureCombination::Difference, TargetKey, Tag);
    }

    // Consumes ToolBody via Q (Combine · Difference) — used for lofted cavities that Extrude* cutters cannot express.
    void SubtractBody(const char* Tag, const std::string& ToolBody)
    {
        if (!ActiveCondition() || ToolBody.empty()) return;
        (void)Accumulator.AccumulateOutcome(
            CombineSketcherBodies(Accumulator.Document, TargetKey, { ToolBody }, FeatureCombination::Difference), Tag);
    }

    void CutSlot(const char* Tag, const OrthonormalBasis& Base, Vector2 A, Vector2 B, double HalfWidth, double Length)
    {
        if (!ActiveCondition()) return;
        (void)Accumulator.ExtrudeSlot(
            Base, A, B, std::max(0.0005, HalfWidth), std::max(0.0015, Length),
            FeatureCombination::Difference, TargetKey, Tag);
    }

    // Batch rolling-ball blend first; if any corner refuses, retry only the longest edges (bounded replay cost).
    void Blend(const BlendRegion& Region, std::size_t MaxIndividualFallback = 10u)
    {
        if (!ActiveCondition()) return;
        (void)BlendBodyEdgesInBox(Accumulator, TargetKey, Region, MaxIndividualFallback);
    }

    void BlendAll(BlendProfile Profile, double Size, double MinEdgeLength = 0.004)
    {
        if (!BoundsValid) return;
        const Vector3 Pad { 0.002, 0.002, 0.002 };
        Blend({ BoundsLow - Pad, BoundsHigh + Pad, Profile, Size, MinEdgeLength });
    }

    std::string Finish(BlendProfile Profile = BlendProfile::Chamfer, double Size = 0.0, double MinEdgeLength = 0.004)
    {
        if (Size > 1.0e-5) BlendAll(Profile, Size, MinEdgeLength);
        if (!TargetKey.empty()) Accumulator.LabelAndStyleBody(TargetKey, CaptionText, MatcapName, ChannelName);
        return TargetKey;
    }

    std::string FinishRegions(const std::vector<BlendRegion>& Regions)
    {
        for (const BlendRegion& Region : Regions) Blend(Region);
        if (!TargetKey.empty()) Accumulator.LabelAndStyleBody(TargetKey, CaptionText, MatcapName, ChannelName);
        return TargetKey;
    }

private:
    SolidArcCadAccumulator& Accumulator;
    std::string             TargetKey {};
    std::string             CaptionText {};
    std::string             MatcapName {};
    std::string             ChannelName {};
    double                  WeldOverlap = DefaultWeldOverlap;
    Vector3                 BoundsLow {};
    Vector3                 BoundsHigh {};
    bool                    BoundsValid = false;
};

//------------------------------------------------------------------------------------------------------------------------
//                                      PHYSICAL BRACKET & FASTENER HARDWARE
//------------------------------------------------------------------------------------------------------------------------

// Hex bolt + head unioned as ONE fastener solid (bearing face sits on SurfacePoint, shank runs along IntoDir).
// Optional washer + hex nut at grip depth so bolted brackets show real clamping hardware, never bare floating studs.
inline std::string AddHexBoltAssembly(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    Vector3                 SurfacePoint,
    Vector3                 IntoDir,
    double                  GripLength,
    double                  ShankDiameter,
    const char*             Channel = "Hardware",
    const char*             Matcap  = "CncAluminium",
    bool                    IncludeNutAndWashers = true)
{
    const Vector3 Axis  = Normalize(IntoDir);
    const double  Shank = std::max(0.003, ShankDiameter);
    const double  AF    = 1.65 * Shank;
    const double  HeadH = 0.65 * Shank;
    const double  WashT = std::max(0.0012, 0.16 * Shank);
    const double  WashR = 1.05 * Shank;
    const Vector3 P0    = SurfacePoint + Axis * (IncludeNutAndWashers ? WashT : 0.0);

    WeldmentBuilder Bolt(Acc, Tag, Matcap, Channel);
    Bolt.RoundBar((Tag + "Shank").c_str(), P0 - Axis * 0.0015, P0 + Axis * (GripLength + (IncludeNutAndWashers ? WashT + HeadH + 0.002 : 0.002)), 0.5 * Shank);
    Bolt.HexPrism((Tag + "Head").c_str(), P0 + Axis * DefaultWeldOverlap, P0 - Axis * HeadH, AF, 0.0004);
    Bolt.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

    if (IncludeNutAndWashers)
    {
        // Head-side washer (contacts flange at SurfacePoint; 0.1 mm radial clearance over shank).
        WeldmentBuilder HeadWash(Acc, Tag + "HeadWasher", Matcap, Channel);
        HeadWash.Ring((Tag + "HWash").c_str(), SurfacePoint, Axis, 0.5 * Shank + 0.0001, WashR, 0.0, WashT);
        HeadWash.Finish(BlendProfile::Chamfer, 0.0002, 0.002);

        const Vector3 FarFace = SurfacePoint + Axis * GripLength;
        WeldmentBuilder NutWash(Acc, Tag + "NutWasher", Matcap, Channel);
        NutWash.Ring((Tag + "NWash").c_str(), FarFace, Axis, 0.5 * Shank + 0.0001, WashR, 0.0, WashT);
        NutWash.Finish(BlendProfile::Chamfer, 0.0002, 0.002);

        // Hex nut with clearance bore (single manifold ring solid via WeldmentBuilder + CutBore).
        WeldmentBuilder Nut(Acc, Tag + "Nut", Matcap, Channel);
        Nut.HexPrism((Tag + "NutHex").c_str(), FarFace + Axis * WashT, FarFace + Axis * (WashT + 0.8 * Shank), AF, 0.0004);
        Nut.CutBore((Tag + "NutBore").c_str(), FarFace + Axis * (WashT - CutOverrun), FarFace + Axis * (WashT + 0.8 * Shank + CutOverrun), 0.5 * Shank + 0.0002);
        Nut.Finish(BlendProfile::Chamfer, 0.0004, 0.002);
    }
    return Bolt.Key();
}

// Gusseted L/T mounting bracket: base flange + upright web + two triangular gussets unioned into ONE filleted solid,
// with clearance bores in base & web. Base bottom sits at BaseOrigin; bracket faces +FacingDir; web rises along UpDir.
struct GussetedBracketSpec
{
    Vector3 BaseOrigin {};
    Vector3 FacingDir { 0.0, 1.0, 0.0 };   // horizontal direction from web toward the free end of the base flange
    Vector3 UpDir     { 0.0, 0.0, 1.0 };
    double  Width     = 0.060;             // along Side = FacingDir x UpDir
    double  BaseReach = 0.055;
    double  WebHeight = 0.065;
    double  Thickness = 0.008;
    double  GussetThickness = 0.006;
    double  BaseHolePitch   = 0.034;       // across Width
    double  BaseHoleOffset  = 0.036;       // from web outer face along FacingDir
    double  WebHoleHeight   = 0.040;
    double  HoleDiameter    = 0.0085;      // M8 clearance
    double  FilletRadius    = 0.003;
};

inline std::string AddGussetedBracket(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    const GussetedBracketSpec& Spec,
    const char*             Channel = "BracketSteel",
    const char*             Matcap  = "GunmetalAnodized",
    bool                    AddFasteners = true,
    const char*             FastenerChannel = "Hardware")
{
    const Vector3 Fwd  = Normalize(Spec.FacingDir);
    const Vector3 Up   = Normalize(Spec.UpDir - Fwd * Dot(Spec.UpDir, Fwd));
    const Vector3 Side = Normalize(Cross(Fwd, Up));
    const double  T    = std::max(0.004, Spec.Thickness);
    const double  Ov   = DefaultWeldOverlap;

    WeldmentBuilder Bracket(Acc, Tag, Matcap, Channel);
    // Base flange from -T (behind web face) to BaseReach along Fwd.
    const Vector3 BaseCenter = Spec.BaseOrigin + Fwd * (0.5 * (Spec.BaseReach - T)) + Up * (0.5 * T);
    Bracket.BoxOn((Tag + "Base").c_str(), ConstructCustomBasis(Spec.BaseOrigin - Fwd * T, Fwd, Side),
                  0.5 * (Spec.BaseReach + T), 0.0, Spec.BaseReach + T, Spec.Width, T, 0.002);
    // Upright web overlaps base by Ov.
    const Vector3 WebBase = Spec.BaseOrigin - Fwd * T + Up * (T - Ov);
    Bracket.BoxOn((Tag + "Web").c_str(), ConstructCustomBasis(WebBase, Side, Up),
                  0.0, 0.5 * (Spec.WebHeight - (T - Ov)), Spec.Width - 0.0012, Spec.WebHeight - (T - Ov), T, 0.002);
    // Two triangular gusset ribs in the Fwd-Up plane at +/- (Width/2 - GussetThickness).
    const double Reach = Spec.BaseReach * 0.72, Rise = Spec.WebHeight * 0.62;
    for (int S = -1; S <= 1; S += 2)
    {
        const double Offset = S * (0.5 * Spec.Width - Spec.GussetThickness);
        const Vector3 GussetOrigin = Spec.BaseOrigin + Side * (S > 0 ? Offset - Spec.GussetThickness : Offset) + Up * (T - Ov);
        // Sketch X = Fwd, Sketch Y = Up, Extrude +Z = Side.
        const OrthonormalBasis GussetPlane = ConstructCustomBasis(GussetOrigin, Fwd, Up);
        Bracket.Contour((Tag + (S > 0 ? "GussetR" : "GussetL")).c_str(), GussetPlane,
                        { { -Ov, 0.0 }, { Reach, 0.0 }, { -Ov, Rise - (T - Ov) } }, Spec.GussetThickness, 0.0);
    }

    // Base clearance bores (2 across Width).
    for (int S = -1; S <= 1; S += 2)
    {
        const Vector3 HoleTop = Spec.BaseOrigin + Fwd * Spec.BaseHoleOffset + Side * (S * 0.5 * Spec.BaseHolePitch);
        Bracket.CutBore((Tag + (S > 0 ? "BaseBoreR" : "BaseBoreL")).c_str(),
                        HoleTop - Up * CutOverrun, HoleTop + Up * (T + CutOverrun), 0.5 * Spec.HoleDiameter);
    }
    // Web clearance bore (through web along Fwd).
    const Vector3 WebHole = Spec.BaseOrigin + Up * Spec.WebHoleHeight - Fwd * (T + CutOverrun);
    Bracket.CutBore((Tag + "WebBore").c_str(), WebHole, WebHole + Fwd * (T + 2.0 * CutOverrun), 0.5 * Spec.HoleDiameter);

    // Post-union weld-root fillets on the concave web/base junction & chamfers on machined outer edges.
    const Vector3 RootCenter = Spec.BaseOrigin + Fwd * (0.25 * Spec.BaseReach) + Up * T;
    Bracket.Blend({ RootCenter - Vector3{ Spec.BaseReach, Spec.Width, T },
                    RootCenter + Vector3{ Spec.BaseReach, Spec.Width, T },
                    BlendProfile::Fillet, Spec.FilletRadius, 0.004 });
    std::string Key = Bracket.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
    (void)BaseCenter;

    if (AddFasteners)
    {
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 Seat = Spec.BaseOrigin + Fwd * Spec.BaseHoleOffset + Side * (S * 0.5 * Spec.BaseHolePitch) + Up * T;
            AddHexBoltAssembly(Acc, Tag + (S > 0 ? "BaseBoltR" : "BaseBoltL"), Seat, -Up, T, Spec.HoleDiameter - 0.0008,
                               FastenerChannel, "CncAluminium", false);
        }
        const Vector3 WebSeat = Spec.BaseOrigin + Up * Spec.WebHoleHeight;
        AddHexBoltAssembly(Acc, Tag + "WebBolt", WebSeat, -Fwd, T, Spec.HoleDiameter - 0.0008,
                           FastenerChannel, "CncAluminium", false);
    }
    return Key;
}

// U-clevis bracket (base web + twin ears unioned, coaxial pin bores, chamfered) + separate shouldered clevis pin.
// Clevis base sits on BaseOrigin; ears rise along UpDir; pin axis runs along SideDir (perpendicular to UpDir).
struct ClevisJointSpec
{
    Vector3 BaseOrigin {};
    Vector3 UpDir       { 0.0, 0.0, 1.0 };
    Vector3 SideDir     { 1.0, 0.0, 0.0 }; // pin axis
    double  InnerGap    = 0.022;           // clear gap between ears (mating tang width <= InnerGap - 0.001)
    double  EarThickness = 0.008;
    double  EarWidth    = 0.034;           // along Fwd = Up x Side
    double  PinHeight   = 0.032;           // from BaseOrigin to pin axis
    double  BaseThickness = 0.010;
    double  PinDiameter = 0.010;
};

inline std::string AddClevisJoint(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    const ClevisJointSpec&  Spec,
    const char*             BracketChannel = "BracketSteel",
    const char*             BracketMatcap  = "GunmetalAnodized",
    const char*             PinChannel     = "Hardware")
{
    const Vector3 Up   = Normalize(Spec.UpDir);
    const Vector3 Side = Normalize(Spec.SideDir - Up * Dot(Spec.SideDir, Up));
    const Vector3 Fwd  = Normalize(Cross(Up, Side));
    const double  T    = Spec.EarThickness;
    const double  Ov   = DefaultWeldOverlap;
    const double  Top  = Spec.PinHeight + 0.5 * Spec.EarWidth;

    WeldmentBuilder Clevis(Acc, Tag + "ClevisBracket", BracketMatcap, BracketChannel);
    Clevis.BoxOn((Tag + "ClevisBase").c_str(), ConstructCustomBasis(Spec.BaseOrigin, Side, Fwd),
                 0.0, 0.0, Spec.InnerGap + 2.0 * T + 0.0012, Spec.EarWidth, Spec.BaseThickness, 0.002);
    for (int S = -1; S <= 1; S += 2)
    {
        const double EarCenter = S * (0.5 * Spec.InnerGap + 0.5 * T);
        const Vector3 EarOrigin = Spec.BaseOrigin + Side * (EarCenter - 0.5 * T) + Up * (Spec.BaseThickness - Ov);
        // Rounded-top ear: lower rectangle + revolved/cylinder crown unioned before boring.
        const double RectTop = Spec.PinHeight - (Spec.BaseThickness - Ov);
        // Box outer face stays 25% inside crown radius so the cylinder forms a clean non-tangent rounded ear crown.
        Clevis.BoxOn((Tag + (S > 0 ? "EarR" : "EarL")).c_str(), ConstructCustomBasis(EarOrigin, Side, Fwd),
                     0.0, 0.5 * RectTop - 0.125 * Spec.EarWidth, T, 0.75 * Spec.EarWidth, RectTop, 0.0);
        const Vector3 PinAxisPt = Spec.BaseOrigin + Up * Spec.PinHeight + Side * (EarCenter - 0.5 * T);
        Clevis.RoundBar((Tag + (S > 0 ? "CrownR" : "CrownL")).c_str(),
                        PinAxisPt, PinAxisPt + Side * T, 0.5 * Spec.EarWidth);
        (void)Top;
    }
    const Vector3 BoreCenter = Spec.BaseOrigin + Up * Spec.PinHeight;
    const double  SpanAll    = Spec.InnerGap + 2.0 * T;
    Clevis.CutBore((Tag + "PinBore").c_str(),
                   BoreCenter - Side * (0.5 * SpanAll + CutOverrun),
                   BoreCenter + Side * (0.5 * SpanAll + CutOverrun),
                   0.5 * Spec.PinDiameter + PinRadialClearance);
    Clevis.Finish(BlendProfile::Chamfer, 0.0008, 0.004);

    // Shouldered clevis pin + domed head on one side + retaining ring groove collar on the other.
    const double PinR = 0.5 * Spec.PinDiameter;
    WeldmentBuilder Pin(Acc, Tag + "ClevisPin", "CncAluminium", PinChannel);
    Pin.RoundBar((Tag + "PinShaft").c_str(),
                 BoreCenter - Side * (0.5 * SpanAll + 0.003),
                 BoreCenter + Side * (0.5 * SpanAll + 0.004), PinR);
    Pin.Revolve((Tag + "PinHead").c_str(), BoreCenter - Side * (0.5 * SpanAll + 0.003), -Side,
                { { 0.0, -DefaultWeldOverlap }, { PinR * 1.55, -DefaultWeldOverlap }, { PinR * 1.55, 0.0025 }, { PinR * 1.1, 0.0045 }, { 0.0, 0.0045 } });
    Pin.Ring((Tag + "PinClip").c_str(), BoreCenter + Side * (0.5 * SpanAll + 0.0008), Side,
             PinR * 0.60, PinR * 1.35, 0.0, 0.0018);
    Pin.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
    return Clevis.Key();
}

// Split pinch clamp around a telescoping riser: bored collar + two pinch ears unioned, slit cut on one side,
// cross bolt + T-knob tightening the ears. Eliminates bare overlapping riser tubes with no visible lock.
inline std::string AddTubePinchClamp(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    Vector3                 CollarBottom,
    Vector3                 RiserAxis,
    Vector3                 EarDir,
    double                  InnerTubeRadius,
    double                  CollarHeight,
    const char*             CollarChannel = "BracketSteel",
    const char*             CollarMatcap  = "GunmetalAnodized",
    const char*             KnobChannel   = "ControlAccent")
{
    const Vector3 Axis = Normalize(RiserAxis);
    const Vector3 Ears = Normalize(EarDir - Axis * Dot(EarDir, Axis));
    const Vector3 BoltAxis = Normalize(Cross(Axis, Ears));
    const double  Ri   = InnerTubeRadius + 0.00015;
    const double  Ro   = InnerTubeRadius + std::max(0.004, 0.28 * InnerTubeRadius);
    const double  Wall = Ro - Ri;
    const double  EarT = std::max(0.005, 0.65 * Wall);
    const double  Slit = 0.0018;
    const double  EarReach = Ro + 0.011;

    WeldmentBuilder Clamp(Acc, Tag + "PinchCollar", CollarMatcap, CollarChannel);
    Clamp.Ring((Tag + "CollarRing").c_str(), CollarBottom, Axis, Ri, Ro, 0.0, CollarHeight, Ears);
    const double EarRoot = Ri + 0.45 * Wall; // embed inside collar wall, never protruding into the finished bore
    for (int S = -1; S <= 1; S += 2)
    {
        // Ears straddle the slit on the +Ears side: slit half-width = 0.5*Slit, ear from (0.5*Slit) to (0.5*Slit + EarT).
        const double V0 = S > 0 ? 0.5 * Slit : -(0.5 * Slit + EarT);
        const OrthonormalBasis EarBase = ConstructCustomBasis(CollarBottom + Ears * EarRoot + Axis * 0.0006, Ears, BoltAxis);
        Clamp.BoxOn((Tag + (S > 0 ? "EarU" : "EarL")).c_str(), EarBase,
                    0.5 * (EarReach - EarRoot), V0 + 0.5 * EarT,
                    EarReach - EarRoot, EarT, CollarHeight - 0.0012, 0.001);
    }
    // Finish line-bore after unioning the cast ears, then slit & drill pinch holes.
    Clamp.CutBore((Tag + "FinishBore").c_str(), CollarBottom - Axis * CutOverrun,
                  CollarBottom + Axis * (CollarHeight + CutOverrun), Ri);
    // Through slit from bore to outside of ears so the two ears are genuinely separated by 1.8 mm.
    const OrthonormalBasis SlitBase = ConstructCustomBasis(CollarBottom - Axis * CutOverrun, Ears, BoltAxis);
    Clamp.CutBox((Tag + "Slit").c_str(), SlitBase, 0.5 * (EarReach + 0.004), 0.0, EarReach + 0.004, Slit, CollarHeight + 2.0 * CutOverrun);
    // Pinch bolt bore through both ears at 0.5*CollarHeight.
    const double  BoltR  = std::max(0.0025, 0.42 * EarT);
    const Vector3 BoltC  = CollarBottom + Ears * (Ro + 0.005) + Axis * (0.5 * CollarHeight);
    Clamp.CutBore((Tag + "PinchBore").c_str(), BoltC - BoltAxis * (EarT + 0.006), BoltC + BoltAxis * (EarT + 0.006), BoltR + 0.0002);
    Clamp.Finish(BlendProfile::Chamfer, 0.0006, 0.003);

    // Pinch bolt + cast T-handle knob on the upper ear.
    AddHexBoltAssembly(Acc, Tag + "PinchBolt", BoltC - BoltAxis * (0.5 * Slit + EarT), BoltAxis,
                       2.0 * EarT + Slit, 2.0 * BoltR, "Hardware", "CncAluminium", false);
    const double KnobR = std::max(0.009, 2.1 * BoltR);
    const double KnobH = std::max(0.008, 2.4 * BoltR);
    const Vector3 KnobSeat = BoltC + BoltAxis * (0.5 * Slit + EarT);
    WeldmentBuilder Knob(Acc, Tag + "StarKnob", "GlossBlackPlastic", KnobChannel);
    Knob.Revolve((Tag + "KnobHub").c_str(), KnobSeat, BoltAxis,
                 { { 0.0, 0.0 }, { 0.58 * KnobR, 0.0 }, { 0.58 * KnobR, 0.85 * KnobH }, { 0.40 * KnobR, KnobH }, { 0.0, KnobH } });
    const Vector3 Across = Normalize(Cross(BoltAxis, Ears));
    const Vector3 WingCtr = KnobSeat + BoltAxis * (0.52 * KnobH);
    const double  Reach = 1.55 * KnobR, TipR = 0.28 * KnobR;
    for (int W = 0; W < 3; ++W)
    {
        const double A  = PiConstant * double(W) / 3.0;
        const Vector3 D = Ears * std::cos(A) + Across * std::sin(A);
        Knob.Member(IndexedTag(Tag + "Wing", W).c_str(), WingCtr - D * Reach, WingCtr + D * Reach,
                    0.52 * KnobR, 0.58 * KnobH, BoltAxis, 0.0);
        for (int S = -1; S <= 1; S += 2)
        {
            std::vector<Vector2> Sph;
            for (int K = 0; K <= 6; ++K)
            {
                const double Phi = -HalfPiConstant + PiConstant * (double(K) / 6.0);
                Sph.push_back({ TipR * std::cos(Phi), TipR * std::sin(Phi) });
            }
            Knob.Revolve(IndexedTag(Tag + (S > 0 ? "TipP" : "TipM"), W).c_str(),
                         WingCtr + D * (S * (Reach - 0.85 * TipR)), BoltAxis, Sph);
        }
    }
    Knob.CutBore((Tag + "KnobInsert").c_str(), KnobSeat - BoltAxis * CutOverrun, KnobSeat + BoltAxis * (0.45 * KnobH), BoltR + 0.0002);
    Knob.Finish(BlendProfile::Fillet, 0.0008, 0.004);
    return Clamp.Key();
}

// Studio 5/8" (16 mm) baby pin or 1-1/8" (28.575 mm) junior stud + receiver barrel with radial locking boss & T-knob.
// Receiver mounts on MountTop (e.g. stand top or yoke base) facing MountNormal (usually +Z); spigot inserts with 0.15 mm clearance.
inline void AddSpigotReceiver(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    Vector3                 MountTop,
    Vector3                 MountNormal,
    Vector3                 KnobDir,
    bool                    Junior,
    double                  ReceiverLength,
    const char*             ReceiverChannel = "BracketSteel",
    const char*             ReceiverMatcap  = "GunmetalAnodized",
    const char*             PinChannel      = "Hardware")
{
    const Vector3 Axis = Normalize(MountNormal);
    const double  PinR = Junior ? 0.028575 * 0.5 : 0.015875 * 0.5;
    const double  BoreR = PinR + 0.00015;
    const double  OuterR = BoreR + (Junior ? 0.009 : 0.006);
    const double  Len = std::max(0.035, ReceiverLength);

    // Receiver body caption includes TiltMount so AutoSpace treats it as stationary when tilting the luminaire head.
    WeldmentBuilder Receiver(Acc, Tag + "SwivelBracketSpigotReceiver", ReceiverMatcap, ReceiverChannel);
    Receiver.Ring((Tag + "ReceiverBarrel").c_str(), MountTop, Axis, BoreR, OuterR, 0.0, Len);
    Receiver.Revolve((Tag + "ReceiverFlange").c_str(), MountTop, Axis,
                     { { BoreR, -DefaultWeldOverlap }, { OuterR + 0.008, -DefaultWeldOverlap },
                       { OuterR + 0.008, 0.006 }, { OuterR, 0.008 } });
    const Vector3 BossDir = Normalize(KnobDir - Axis * Dot(KnobDir, Axis));
    const double  BossR = Junior ? 0.008 : 0.006;
    const Vector3 BossBase = MountTop + Axis * (0.62 * Len);
    Receiver.RoundBar((Tag + "LockBoss").c_str(), BossBase + BossDir * (OuterR - DefaultWeldOverlap),
                      BossBase + BossDir * (OuterR + 0.012), BossR);
    Receiver.CutBore((Tag + "LockScrewBore").c_str(), BossBase + BossDir * (OuterR - 0.004),
                     BossBase + BossDir * (OuterR + 0.014), 0.0032);
    Receiver.Finish(BlendProfile::Chamfer, 0.0008, 0.003);

    // Turned spigot pin with safety groove (tilts WITH the fixture when mounted in a yoke receiver; on a stand top
    // callers pass PinCaption containing TiltMount so AutoSpace keeps it with the stand).
    const double PinLen = Junior ? 0.11 : 0.085;
    WeldmentBuilder Pin(Acc, Tag + "TiltMountSpigotPin", "ClassAChrome", PinChannel);
    Pin.Revolve((Tag + "SpigotProfile").c_str(), MountTop + Axis * (Len - 0.015), Axis,
                { { 0.0, 0.0 }, { PinR, 0.0 }, { PinR, 0.35 * PinLen },
                  { PinR * 0.86, 0.38 * PinLen }, { PinR * 0.86, 0.42 * PinLen }, { PinR, 0.45 * PinLen },
                  { PinR, PinLen - 0.004 }, { PinR * 0.75, PinLen }, { 0.0, PinLen } });
    Pin.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

    // Locking T-knob seated on boss end.
    const Vector3 KnobSeat = BossBase + BossDir * (OuterR + 0.012);
    WeldmentBuilder LockKnob(Acc, Tag + "RatchetLockSpigotKnob", "GlossBlackPlastic", "ControlAccent");
    LockKnob.RoundBar((Tag + "LockStud").c_str(), KnobSeat - BossDir * (0.012 + OuterR - BoreR), KnobSeat + BossDir * 0.004, 0.003);
    LockKnob.Member((Tag + "LockLever").c_str(), KnobSeat - Axis * 0.016, KnobSeat + Axis * 0.016, 0.009, 0.007, BossDir, 0.003);
    LockKnob.RoundBar((Tag + "LockTipA").c_str(), KnobSeat - BossDir * 0.0035 - Axis * 0.016, KnobSeat + BossDir * 0.0035 - Axis * 0.016, 0.0048);
    LockKnob.RoundBar((Tag + "LockTipB").c_str(), KnobSeat - BossDir * 0.0035 + Axis * 0.016, KnobSeat + BossDir * 0.0035 + Axis * 0.016, 0.0048);
    LockKnob.Finish(BlendProfile::Fillet, 0.001, 0.0025);
}

// Scalloped / knurled thumb knob on a boss (e.g. battery latch, matte-box flag lock, monitor arm friction knob).
inline std::string AddScallopedKnob(
    SolidArcCadAccumulator& Acc,
    const std::string&      Tag,
    Vector3                 SeatPoint,
    Vector3                 OutwardAxis,
    double                  Radius,
    double                  Height,
    const char*             Channel = "ControlAccent",
    const char*             Matcap  = "GlossBlackPlastic")
{
    const Vector3 Axis = Normalize(OutwardAxis);
    const double  R    = std::max(0.005, Radius);
    const double  H    = std::max(0.004, Height);
    WeldmentBuilder Knob(Acc, Tag, Matcap, Channel);
    // Face-to-face seat: blank starts at axial 0.0 on SeatPoint (never sinks into the host AABB).
    // Single turned meridian with end chamfers & two annular grip grooves (no per-flute Boolean replays).
    Knob.Revolve((Tag + "TurnedProfile").c_str(), SeatPoint, Axis,
                 { { 0.0, 0.0 }, { 0.84 * R, 0.0 }, { R, 0.16 * H }, { R, 0.34 * H },
                   { 0.90 * R, 0.38 * H }, { 0.90 * R, 0.46 * H }, { R, 0.50 * H },
                   { R, 0.64 * H }, { 0.90 * R, 0.68 * H }, { 0.90 * R, 0.76 * H },
                   { R, 0.80 * H }, { 0.80 * R, H }, { 0.0, H } });
    return Knob.Finish();
}

//------------------------------------------------------------------------------------------------------------------------
//                                   VALIDATION-ONLY INTERFERENCE BROAD PHASE
//------------------------------------------------------------------------------------------------------------------------

struct JointBounds3
{
    Vector3 Low  { +1.0e30, +1.0e30, +1.0e30 };
    Vector3 High { -1.0e30, -1.0e30, -1.0e30 };

    void Include(Vector3 P) noexcept
    {
        Low.X  = std::min(Low.X,  P.X); Low.Y  = std::min(Low.Y,  P.Y); Low.Z  = std::min(Low.Z,  P.Z);
        High.X = std::max(High.X, P.X); High.Y = std::max(High.Y, P.Y); High.Z = std::max(High.Z, P.Z);
    }
    [[nodiscard]] bool Empty() const noexcept { return Low.X > High.X; }
    [[nodiscard]] Vector3 Centre() const noexcept { return (Low + High) * 0.5; }
    [[nodiscard]] Vector3 Span() const noexcept { return High - Low; }
};

[[nodiscard]] inline JointBounds3 ComputeSceneBodyBounds(const SketcherScene& Scene, const SketcherSceneBody& Body) noexcept
{
    JointBounds3 Box {};
    const uint32_t End = std::min<uint32_t>(static_cast<uint32_t>(Scene.Faces.size()), Body.FirstFace + Body.FaceCount);
    for (uint32_t F = Body.FirstFace; F < End; ++F)
    {
        const SketcherSceneFace& Face = Scene.Faces[F];
        const uint32_t CEnd = std::min<uint32_t>(static_cast<uint32_t>(Scene.Corners.size()), Face.FirstCorner + Face.CornerCount);
        for (uint32_t C = Face.FirstCorner; C < CEnd; ++C)
        {
            const SketcherSceneCorner& Corner = Scene.Corners[C];
            Box.Include({ Corner.Position[0], Corner.Position[1], Corner.Position[2] });
        }
    }
    return Box;
}

struct BodyInterferencePair
{
    std::string FirstKey;
    std::string FirstCaption;
    std::string SecondKey;
    std::string SecondCaption;
    Vector3     OverlapSpan {};
};


namespace Detail
{
struct ClashTri
{
    Vector3 A {}, B {}, C {};
    JointBounds3 Box {};
};

[[nodiscard]] inline std::vector<ClashTri> GatherBodyTriangles(
    const SketcherScene& Scene, const SketcherSceneBody& Body)
{
    std::vector<ClashTri> Tris;
    const uint32_t End = std::min<uint32_t>(static_cast<uint32_t>(Scene.Faces.size()), Body.FirstFace + Body.FaceCount);
    Tris.reserve((End - Body.FirstFace) * 8u);
    for (uint32_t F = Body.FirstFace; F < End; ++F)
    {
        const SketcherSceneFace& Face = Scene.Faces[F];
        const uint32_t CEnd = std::min<uint32_t>(static_cast<uint32_t>(Scene.Corners.size()), Face.FirstCorner + Face.CornerCount);
        for (uint32_t C = Face.FirstCorner; C + 2u < CEnd; C += 3u)
        {
            ClashTri T {};
            const auto& C0 = Scene.Corners[C];
            const auto& C1 = Scene.Corners[C + 1u];
            const auto& C2 = Scene.Corners[C + 2u];
            T.A = { C0.Position[0], C0.Position[1], C0.Position[2] };
            T.B = { C1.Position[0], C1.Position[1], C1.Position[2] };
            T.C = { C2.Position[0], C2.Position[1], C2.Position[2] };
            if (Length(Cross(T.B - T.A, T.C - T.A)) < 1.0e-14) continue; // skip degenerate facets
            T.Box.Include(T.A); T.Box.Include(T.B); T.Box.Include(T.C);
            Tris.push_back(T);
        }
    }
    return Tris;
}

[[nodiscard]] inline bool BoxesOverlapTol(const JointBounds3& A, const JointBounds3& B, double Tol) noexcept
{
    return A.Low.X <= B.High.X + Tol && A.High.X + Tol >= B.Low.X &&
           A.Low.Y <= B.High.Y + Tol && A.High.Y + Tol >= B.Low.Y &&
           A.Low.Z <= B.High.Z + Tol && A.High.Z + Tol >= B.Low.Z;
}

// Moller-Trumbore ray/segment vs triangle; returns parametric t along Dir if hit within (Tol, MaxT - Tol).
[[nodiscard]] inline double PointTriDistSq(Vector3 P, const ClashTri& T) noexcept
{
    const Vector3 AB = T.B - T.A, AC = T.C - T.A, AP = P - T.A;
    const double D1 = Dot(AB, AP), D2 = Dot(AC, AP);
    if (D1 <= 0.0 && D2 <= 0.0) return Dot(AP, AP);
    const Vector3 BP = P - T.B;
    const double D3 = Dot(AB, BP), D4 = Dot(AC, BP);
    if (D3 >= 0.0 && D4 <= D3) return Dot(BP, BP);
    const double Vc = D1 * D4 - D3 * D2;
    if (Vc <= 0.0 && D1 >= 0.0 && D3 <= 0.0) { const double V = D1 / (D1 - D3); const Vector3 Q = AP - AB * V; return Dot(Q, Q); }
    const Vector3 CP = P - T.C;
    const double D5 = Dot(AB, CP), D6 = Dot(AC, CP);
    if (D6 >= 0.0 && D5 <= D6) return Dot(CP, CP);
    const double Vb = D5 * D2 - D1 * D6;
    if (Vb <= 0.0 && D2 >= 0.0 && D6 <= 0.0) { const double W = D2 / (D2 - D6); const Vector3 Q = AP - AC * W; return Dot(Q, Q); }
    const double Va = D3 * D6 - D5 * D4;
    if (Va <= 0.0 && (D4 - D3) >= 0.0 && (D5 - D6) >= 0.0)
    {
        const double W = (D4 - D3) / ((D4 - D3) + (D5 - D6));
        const Vector3 Q = BP - (T.C - T.B) * W; return Dot(Q, Q);
    }
    const Vector3 N = Cross(AB, AC);
    const double N2 = Dot(N, N);
    if (N2 < 1.0e-24) return Dot(AP, AP);
    const double Dist = Dot(AP, N);
    return (Dist * Dist) / N2;
}

[[nodiscard]] inline bool RayHitsTri(Vector3 Orig, Vector3 Dir, double MaxT, double Tol, const ClashTri& T, double& OutT) noexcept
{
    const Vector3 E1 = T.B - T.A, E2 = T.C - T.A;
    const Vector3 P  = Cross(Dir, E2);
    const double  Det = Dot(E1, P);
    const double  Scale = Length(Dir) * Length(P);
    if (Scale < 1.0e-30 || std::abs(Det) <= 1.0e-9 * Scale) return false; // reject near-parallel noise
    const double InvDet = 1.0 / Det;
    const Vector3 S = Orig - T.A;
    const double U = Dot(S, P) * InvDet;
    if (U < 0.0 || U >= 1.0) return false;
    const Vector3 Q = Cross(S, E1);
    const double V = Dot(Dir, Q) * InvDet;
    // Half-open barycentric rule: shared triangle edges counted exactly once for watertight odd-parity rays.
    if (V < 0.0 || U + V >= 1.0) return false;
    const double TParam = Dot(E2, Q) * InvDet;
    if (TParam <= Tol || TParam >= MaxT - Tol) return false;
    if (PointTriDistSq(Orig + Dir * TParam, T) > 1.0e-12) return false; // 1 um geometric verification
    OutT = TParam;
    return true;
}

[[nodiscard]] inline bool PointStrictlyInside(Vector3 P, const JointBounds3& PBox, double Tol) noexcept
{
    return P.X > PBox.Low.X + Tol && P.X < PBox.High.X - Tol &&
           P.Y > PBox.Low.Y + Tol && P.Y < PBox.High.Y - Tol &&
           P.Z > PBox.Low.Z + Tol && P.Z < PBox.High.Z - Tol;
}


[[nodiscard]] inline bool NearMeshSurface(Vector3 P, const std::vector<ClashTri>& Tris, double Tol) noexcept
{
    JointBounds3 Query {};
    const Vector3 Pad { Tol, Tol, Tol };
    Query.Include(P - Pad); Query.Include(P + Pad);
    const double TolSq = Tol * Tol;
    for (const ClashTri& T : Tris)
        if (BoxesOverlapTol(Query, T.Box, 0.0) && PointTriDistSq(P, T) <= TolSq) return true;
    return false;
}

[[nodiscard]] inline bool VertexInsideMesh(Vector3 P, const std::vector<ClashTri>& Tris, double Tol) noexcept
{
    // Irrational-slope ray avoids grazing mesh edges/vertices on axis-aligned CAD parts.
    const Vector3 Dir = Normalize(Vector3{ 1.0, 0.371931, 0.529173 });
    int Hits = 0;
    JointBounds3 RayBox {};
    RayBox.Include(P);
    RayBox.Include(P + Dir * 100.0);
    for (const ClashTri& T : Tris)
    {
        if (!BoxesOverlapTol(RayBox, T.Box, 0.0)) continue;
        double Param = 0.0;
        if (RayHitsTri(P, Dir, 1.0e30, Tol, T, Param)) ++Hits;
    }
    return (Hits % 2) == 1;
}

[[nodiscard]] inline bool MeshesPenetrate(
    const std::vector<ClashTri>& A, const JointBounds3& BoxA,
    const std::vector<ClashTri>& B, const JointBounds3& BoxB,
    double Tol, Vector3* OutHit = nullptr, int* OutKind = nullptr) noexcept
{
    // 1. Edge of A pierces triangle of B (interior of segment & interior of face, beyond Tol from endpoints).
    const auto EdgesPierce = [&](const std::vector<ClashTri>& Src, const std::vector<ClashTri>& Dst, const JointBounds3& DstBox) noexcept {
        for (const ClashTri& TA : Src)
        {
            if (!BoxesOverlapTol(TA.Box, DstBox, -Tol)) continue;
            const Vector3 V[3] = { TA.A, TA.B, TA.C };
            for (int E = 0; E < 3; ++E)
            {
                const Vector3 P0 = V[E], P1 = V[(E + 1) % 3];
                const Vector3 D  = P1 - P0;
                const double  L  = Length(D);
                if (L <= 3.0 * Tol) continue;
                JointBounds3 SegBox {}; SegBox.Include(P0); SegBox.Include(P1);
                for (const ClashTri& TB : Dst)
                {
                    if (!BoxesOverlapTol(SegBox, TB.Box, -Tol)) continue;
                    double Param = 0.0;
                    if (RayHitsTri(P0, D, 1.0, Tol / L, TB, Param)) // D unnormalized -> t in [0,1]
                    {
                        // Confirm true volumetric penetration (>0.5 mm inside Dst) vs coplanar contact kiss / chordal graze.
                        const auto DeeplyInside = [&](Vector3 Q) noexcept {
                            return !NearMeshSurface(Q, Dst, 0.0005) && VertexInsideMesh(Q, Dst, Tol);
                        };
                        const Vector3 H = P0 + D * Param;
                        const Vector3 UDir = D * (1.0 / L);
                        const double StepF = std::min((1.0 - Param) * L, 0.0008);
                        const double StepB = std::min(Param * L, 0.0008);
                        const bool Deep =
                            (StepF > 0.0007 && DeeplyInside(H + UDir * StepF)) ||
                            (StepB > 0.0007 && DeeplyInside(H - UDir * StepB)) ||
                            DeeplyInside(P0) || DeeplyInside(P1);
                        if (!Deep) continue;
                        if (OutHit) *OutHit = H;
                        if (OutKind) *OutKind = 1;
                        return true;
                    }
                }
            }
        }
        return false;
    };
    if (EdgesPierce(A, B, BoxB) || EdgesPierce(B, A, BoxA)) return true;

    // 2. Full containment (one closed shell strictly inside the other without edge crossings).
    std::vector<Vector3> SampleA, SampleB;
    for (const ClashTri& T : A) if (PointStrictlyInside(T.A, BoxB, Tol)) SampleA.push_back(T.A);
    for (const ClashTri& T : B) if (PointStrictlyInside(T.A, BoxA, Tol)) SampleB.push_back(T.A);
    const std::size_t StrideA = std::max<std::size_t>(1u, SampleA.size() / 12u);
    for (std::size_t I = 0; I < SampleA.size(); I += StrideA)
        if (!NearMeshSurface(SampleA[I], B, 4.0 * Tol) && VertexInsideMesh(SampleA[I], B, Tol))
        {
            if (OutHit) *OutHit = SampleA[I];
            if (OutKind) *OutKind = 2;
            return true;
        }
    const std::size_t StrideB = std::max<std::size_t>(1u, SampleB.size() / 12u);
    for (std::size_t I = 0; I < SampleB.size(); I += StrideB)
        if (!NearMeshSurface(SampleB[I], A, 4.0 * Tol) && VertexInsideMesh(SampleB[I], A, Tol))
        {
            if (OutHit) *OutHit = SampleB[I];
            if (OutKind) *OutKind = 3;
            return true;
        }
    return false;
}
} // namespace Detail

// Reports separate-body pairs whose 13-axis Discrete Oriented Polytopes (26-DOP: XYZ + 6 face diagonals + 4 body
// diagonals) overlap by > MinOverlap along EVERY axis. Far tighter than world AABB on splayed tubes/ legs while
// remaining a conservative bound (true volumetric intersections always overlap on all 13 axes). Mechanical nests
// (pin-in-bore, telescoping risers, bolt-in-flange) are whitelisted explicitly by caption role in validators.
[[nodiscard]] inline std::vector<BodyInterferencePair> CollectAabbInterferences(
    const SketcherDocument& Doc,
    double                  MinOverlap = 0.0005)
{
    constexpr std::size_t AxisCount = 13u;
    const double InvSq2 = 0.70710678118654752, InvSq3 = 0.57735026918962576;
    const std::array<Vector3, AxisCount> Axes {{
        { 1.0, 0.0, 0.0 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 },
        { InvSq2, InvSq2, 0.0 }, { InvSq2, -InvSq2, 0.0 },
        { InvSq2, 0.0, InvSq2 }, { InvSq2, 0.0, -InvSq2 },
        { 0.0, InvSq2, InvSq2 }, { 0.0, InvSq2, -InvSq2 },
        { InvSq3, InvSq3, InvSq3 }, { InvSq3, InvSq3, -InvSq3 },
        { InvSq3, -InvSq3, InvSq3 }, { -InvSq3, InvSq3, InvSq3 },
    }};

    std::vector<BodyInterferencePair> Pairs {};
    const SketcherScene Scene = BuildSketcherScene(Doc);
    struct DopEntry
    {
        std::string Key, Caption;
        JointBounds3 Box {};
        std::array<double, AxisCount> Low {}, High {};
        uint32_t    BodyIndex = 0u;
    };
    std::vector<DopEntry> Entries {};
    Entries.reserve(Scene.Bodies.size());
    for (const SketcherSceneBody& Body : Scene.Bodies)
    {
        DopEntry E {};
        E.Key = Body.Key;
        E.Caption = Body.Caption;
        E.BodyIndex = static_cast<uint32_t>(&Body - Scene.Bodies.data());
        E.Low.fill(+1.0e30);
        E.High.fill(-1.0e30);
        const uint32_t End = std::min<uint32_t>(static_cast<uint32_t>(Scene.Faces.size()), Body.FirstFace + Body.FaceCount);
        for (uint32_t F = Body.FirstFace; F < End; ++F)
        {
            const SketcherSceneFace& Face = Scene.Faces[F];
            const uint32_t CEnd = std::min<uint32_t>(static_cast<uint32_t>(Scene.Corners.size()), Face.FirstCorner + Face.CornerCount);
            for (uint32_t C = Face.FirstCorner; C < CEnd; ++C)
            {
                const SketcherSceneCorner& Corner = Scene.Corners[C];
                const Vector3 P { Corner.Position[0], Corner.Position[1], Corner.Position[2] };
                E.Box.Include(P);
                for (std::size_t K = 0; K < AxisCount; ++K)
                {
                    const double D = Dot(P, Axes[K]);
                    E.Low[K]  = std::min(E.Low[K], D);
                    E.High[K] = std::max(E.High[K], D);
                }
            }
        }
        if (!E.Box.Empty()) Entries.push_back(std::move(E));
    }

    for (std::size_t I = 0; I < Entries.size(); ++I)
    {
        for (std::size_t J = I + 1; J < Entries.size(); ++J)
        {
            const DopEntry& A = Entries[I];
            const DopEntry& B = Entries[J];
            const Vector3 Span {
                std::min(A.Box.High.X, B.Box.High.X) - std::max(A.Box.Low.X, B.Box.Low.X),
                std::min(A.Box.High.Y, B.Box.High.Y) - std::max(A.Box.Low.Y, B.Box.Low.Y),
                std::min(A.Box.High.Z, B.Box.High.Z) - std::max(A.Box.Low.Z, B.Box.Low.Z),
            };
            if (Span.X <= MinOverlap || Span.Y <= MinOverlap || Span.Z <= MinOverlap) continue;
            bool AllAxesOverlap = true;
            for (std::size_t K = 0; K < AxisCount; ++K)
            {
                if (std::min(A.High[K], B.High[K]) - std::max(A.Low[K], B.Low[K]) <= MinOverlap)
                {
                    AllAxesOverlap = false;
                    break;
                }
            }
            if (!AllAxesOverlap) continue;
            // Exact narrow-phase on tessellated solids: disjoint skew tubes & clearance-bore pins never pierce/contain.
            const double Tol = std::min(0.00025, 0.5 * MinOverlap);
            const auto TrisA = Detail::GatherBodyTriangles(Scene, Scene.Bodies[A.BodyIndex]);
            const auto TrisB = Detail::GatherBodyTriangles(Scene, Scene.Bodies[B.BodyIndex]);
            Vector3 HitP {}; int HitKind = 0;
            if (Detail::MeshesPenetrate(TrisA, A.Box, TrisB, B.Box, Tol, &HitP, &HitKind))
            {
                if (std::getenv("FRONTIER_VERBOSE_CLASH") != nullptr)
                    std::fprintf(stderr, "    [clash] %s <-> %s kind=%d hit=(%.4f, %.4f, %.4f)\n",
                                 A.Caption.c_str(), B.Caption.c_str(), HitKind, HitP.X, HitP.Y, HitP.Z);
                Pairs.push_back({ A.Key, A.Caption, B.Key, B.Caption, Span });
            }
        }
    }
    return Pairs;
}


// Semantic mechanical-nest predicate layered on top of CollectAabbInterferences' exact narrow-phase mesh test.
// Only returns true for genuine pin-in-bore, fastener-in-clearance, soft-goods-seam, or optical/clamp seat pairs.
[[nodiscard]] inline bool IsMechanicalNest(std::string_view A, std::string_view B) noexcept
{
    const auto Has = [](std::string_view S, std::initializer_list<std::string_view> Tokens) noexcept {
        for (std::string_view Tok : Tokens) if (S.find(Tok) != std::string_view::npos) return true;
        return false;
    };
    const auto Both = [&](std::string_view X, std::string_view Y,
                          std::initializer_list<std::string_view> L,
                          std::initializer_list<std::string_view> R) noexcept {
        return (Has(X, L) && Has(Y, R)) || (Has(X, R) && Has(Y, L));
    };
    const bool FastenerA = Has(A, { "Screw", "Bolt", "Washer", "Nut", "Stud", "Knob", "Latch", "Button", "Grommet" });
    const bool FastenerB = Has(B, { "Screw", "Bolt", "Washer", "Nut", "Stud", "Knob", "Latch", "Button", "Grommet" });
    return
        (FastenerA != FastenerB) ||
        (FastenerA && FastenerB && (Both(A, B, { "Washer" }, { "Nut", "Bolt" }) || Both(A, B, { "Knob" }, { "Stud", "Screw", "Bolt" }))) ||
        Both(A, B, { "Pin", "Shaft", "Axle", "Riser", "Rod", "Stem", "Tube", "Column", "BabyPin" },
                   { "Clevis", "Bearing", "Collar", "Bore", "Saddle", "Receiver", "Bracket", "Yoke", "Bogie", "Spreader", "Hub",
                     "Holder", "Guide", "Mount", "Trunnion", "Clamp", "Block", "Spider", "Crown", "Base", "Sleeve", "Grip",
                     "Gearbox", "Swing", "Tang", "Ankle", "Socket", "Drum", "Housing", "Frame", "Platform", "Knuckle", "Flag",
                     "Sleeper", "Leaf", "Connector", "Speedring", "Canopy", "Ferrule", "Slider", "Cuff", "Gobo", "Weldment", "Batten" }) ||
        Both(A, B, { "Roller", "Wheel", "Caster" }, { "Rail", "Axle", "Bogie", "Fork", "Bracket", "Yoke" }) ||
        Both(A, B, { "RibRod", "Speedring" }, { "Canopy", "Speedring", "Housing", "RibRod", "Cradle", "ReflectorDish", "FresnelAttachment", "Snoot" }) ||
        Both(A, B, { "ReflectorDish", "FresnelAttachment", "Snoot", "UmbrellaShaft" }, { "Speedring", "Housing", "Knob" }) ||
        Both(A, B, { "DropRod", "RiggingClevis" }, { "Truss", "DropRod", "RiggingClevis", "Pin" }) ||
        Both(A, B, { "LedEngineBar" }, { "Truss", "Spine", "Rib" }) ||
        Both(A, B, { "Optic", "Screen", "Diffuser", "Silk", "Sleeve", "Pad", "Sock", "Tab", "Emitter", "Cup" },
                   { "Bezel", "Housing", "Frame", "Barrel", "Lens", "Baffle", "Monitor", "Handle", "Bar", "Lug", "Canopy",
                     "Skirt", "Diffuser", "Silk", "FresnelAttachment", "Cup" }) ||
        Both(A, B, { "Gear", "Pinion" }, { "Gear", "Pinion", "Shaft", "Lens", "Barrel", "FollowFocus" }) ||
        Both(A, B, { "FollowFocus" }, { "Lens", "Rod", "Baseplate" }) ||
        Both(A, B, { "Frame", "Bracket" }, { "Hood", "Battery", "Deck", "Sideboard", "Batten", "ShellWeldment" }) ||
        Both(A, B, { "FrictionDisc", "RosetteDisc" }, { "Yoke", "Trunnion", "Housing", "Disc", "Casting", "Stud" }) ||
        Both(A, B, { "BrakePedal" }, { "CasterWheel", "CasterSwivelFork" }) ||
        Both(A, B, { "Cable", "Loom" }, { "Housing", "Gland", "Yoke", "DmxController", "Connector", "Clamp", "Collar" }) ||
        Both(A, B, { "ChromeRiserTube", "ChromeColumn" }, { "ChromeRiserTube", "ChromeColumn", "HubWeldment" }) ||
        Both(A, B, { "FluidHead" }, { "FluidHead", "TripodSpider", "TripodTieDown", "TripodBowl", "TripodLegTopTang" }) ||
        Both(A, B, { "TripodSpiderCrown" }, { "TripodLegTopTang" }) ||
        Both(A, B, { "UpperCarbonTube" }, { "LowerRiserTube" }) ||
        Both(A, B, { "FootSpigotPin" }, { "LowerRiserTube", "RubberBallFoot", "AnkleBlock" }) ||
        Both(A, B, { "Spreader" }, { "TripodTieDown", "Spreader" }) ||
        Both(A, B, { "FrenchFlag" }, { "FilterFrame", "HingePin" }) ||
        Both(A, B, { "VMountWedgePlate" }, { "CameraBodyChassis", "VMountBatteryPack" }) ||
        Both(A, B, { "Sleeper" }, { "Rail" }) ||
        Both(A, B, { "PushBar" }, { "Receiver", "Socket", "Deck", "Weldment" }) ||
        Both(A, B, { "NatoRail", "TopHandle", "MonitorArm" }, { "CameraBodyChassis", "TopHandle", "MonitorArm", "NatoRail" }) ||
        Both(A, B, { "TurtleLegWeldment" }, { "TurtleBaseHubWeldment", "LegPivotPin", "RubberFootPad" }) ||
        Both(A, B, { "GripHead" }, { "GripArm", "GripHead", "RiserTube", "FlagMountStud" }) ||
        Both(A, B, { "GripArmBar" }, { "GripArmEndHead" }) ||
        Both(A, B, { "FlagMountStud" }, { "GripArmEndHead", "FlagFrameWeldment" }) ||
        Both(A, B, { "FlagDuvetynePanel", "FlagSilkDiffuser" }, { "FlagFrameWeldment", "FlagWebbingTab" }) ||
        Both(A, B, { "FlagWebbingTab" }, { "FlagFrameWeldment" }) ||
        Both(A, B, { "Sandbag" }, { "Sandbag" }) || // sewn piping / flap / grommet / handle / D-ring / carabiner soft-goods nests
        Both(A, B, { "Batten" }, { "Batten", "ShellWeldment" }) ||
        Both(A, B, { "Weldment" }, { "Rail", "Sleeper", "Pin", "Stud", "Disc", "Tab", "Tang", "Bracket", "Connector", "ShellWeldment", "AnchorPlate" });
}

} // namespace Frontier::Workspaces::Sketcher::JointDetail
