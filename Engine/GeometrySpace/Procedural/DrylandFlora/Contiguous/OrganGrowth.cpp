/*============================================================================================================================================
                                                            ORGANGROWTH.CPP
============================================================================================================================================*/
// 🧩 Placement of rings for every organ; each function starts at an opening and leaves no edge open behind it

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/OrganGrowth.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint32_t LargestThornRing = 12u; // [cnt] - Vertices per thorn ring

[[nodiscard]] Axis3D Lighten(Axis3D Pigment, float Share) noexcept
{
    return { Saturate(Pigment.X * Share), Saturate(Pigment.Y * Share), Saturate(Pigment.Z * Share) };
}

// Carry a facing along a turning heading without spinning it.
[[nodiscard]] Axis3D CarryFacing(Axis3D Facing, Axis3D Heading) noexcept
{
    return NormalizeAxis(RejectFrom(Facing, Heading), SelectPerpendicular(Heading));
}

[[nodiscard]] float EvaluateOutline(const BladeShape& Shape, float Along) noexcept
{
    if (Along < Shape.WidestPosition)
    {
        const float Fraction = Along / std::max(Shape.WidestPosition, 1.0e-4f);
        return Blend(Shape.FootWidth, 1.0f, std::sin(Fraction * π * 0.5f));
    }
    const float Fraction = (Along - Shape.WidestPosition) / std::max(1.0f - Shape.WidestPosition, 1.0e-4f);
    const float Tapered  = std::pow(std::max(1.0f - std::pow(Fraction, Shape.TipPower), 0.0f), Shape.TipExponent);
    return Shape.WindowShare > 0.0f ? Blend(Tapered, 1.0f, Shape.WindowShare) : Tapered;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                         THORNS
//------------------------------------------------------------------------------------------------------------------------

void GrowThorn(ContiguousSurface& Skin, std::span<const uint32_t> Foot, Axis3D Position, Axis3D Heading, Axis3D Curl, const ThornShape& Shape, GrowthRandom& Random)
{
    const uint32_t Sides    = std::clamp(Skin.Fineness > 1.3f ? Shape.Sides + 2u : Shape.Sides, 3u, LargestThornRing);
    const uint32_t Segments = std::max(Skin.Fineness < 0.7f ? Shape.Segments - 1u : Shape.Segments, 1u);
    const float    Length   = Shape.Length * (1.0f + Shape.LengthSpread * Random.NextSigned());
    const bool     Knobbed  = Shape.KnobRadius > 0.0f;
    Axis3D         Facing   = CarryFacing(Curl, Heading);

    std::array<uint32_t, LargestThornRing> Ring     {};
    std::array<uint32_t, LargestThornRing> Previous {};
    const auto Place = [&](float Radius, Axis3D Pigment, TissueCategory Tissue, bool FirstRing)
    {
        const Axis3D Side = EvaluateCross(Facing, Heading);
        for (uint32_t Index = 0u; Index < Sides; ++Index)
        {
            const float θ = τ * (static_cast<float>(Index) + 0.5f) / static_cast<float>(Sides);
            Ring[Index] = Skin.Append({ Position + Side * (Radius * std::cos(θ)) + Facing * (Radius * Shape.Flatness * std::sin(θ)), Pigment, Tissue, {} });
        }
        if (FirstRing) Skin.Bridge(Foot, { Ring.data(), Sides });
        else
        {
            for (uint32_t Index = 0u; Index < Sides; ++Index)
            {
                const uint32_t Following = (Index + 1u) % Sides;
                Skin.AppendTriangle(Previous[Index], Previous[Following], Ring[Following]);
                Skin.AppendTriangle(Previous[Index], Ring[Following], Ring[Index]);
            }
        }
        Previous = Ring;
    };

    // 📝 A slanted thorn starts far enough above the skin that its lowest corner does not dip back into it
    Axis3D       Upright {};
    const Axis3D Pivot   = Skin.Vertices[Foot[0]].Position;
    for (std::size_t Index = 1u; Index + 1u < Foot.size(); ++Index) Upright = Upright + EvaluateCross((Skin.Vertices[Foot[Index]].Position - Pivot) * 1000.0f, (Skin.Vertices[Foot[Index + 1u]].Position - Pivot) * 1000.0f);
    Upright = NormalizeAxis(Upright, Heading);
    const float Slant = std::sqrt(std::max(0.0f, 1.0f - EvaluateDot(Upright, Heading) * EvaluateDot(Upright, Heading)));
    Position = Position + Heading * (Shape.Radius * 0.5f) + Upright * (Shape.Radius * 1.05f * Slant);
    const float Step      = Length / static_cast<float>(Segments);
    const float HookShare = Shape.Hook / std::max(1.0f, static_cast<float>(Segments) * (1.0f - Shape.HookOnset));
    for (uint32_t Row = 0u; Row < Segments; ++Row)
    {
        const float Along  = static_cast<float>(Row) / static_cast<float>(Segments);
        const float Girth  = Knobbed ? Blend(1.0f, 0.6f, Along) : (Row == 0u ? 1.15f : std::pow(1.0f - Along, 0.72f));
        Place(Shape.Radius * Girth, Blend(Shape.FootPigment, Shape.TipPigment, Along), Shape.Tissue, Row == 0u);
        Position = Position + Heading * Step;
        if (Shape.Sway > 0.0f)  Heading = NormalizeAxis(Heading + Facing * (Shape.Sway * Random.NextSigned()) + EvaluateCross(Facing, Heading) * (Shape.Sway * Random.NextSigned()), Heading);
        if (Shape.Droop > 0.0f) Heading = SteerToward(Heading, { 0.0f, 0.0f, -1.0f }, Shape.Droop / static_cast<float>(Segments));
        if (Along + 1.0f / static_cast<float>(Segments) >= Shape.HookOnset && Shape.Hook != 0.0f) Heading = NormalizeAxis(Heading * std::cos(HookShare) + Facing * std::sin(HookShare), Heading);
        Facing = CarryFacing(Facing, Heading);
    }
    if (Knobbed)
    {
        Place(Shape.Radius * 0.6f, Shape.TipPigment, Shape.Tissue, false);
        Position = Position + Heading * (Shape.KnobLength * 0.20f);
        Place(Shape.KnobRadius, Shape.KnobPigment, Shape.Tissue, false);
        Position = Position + Heading * (Shape.KnobLength * 0.55f);
        Place(Shape.KnobRadius * 0.85f, Shape.KnobPigment, Shape.Tissue, false);
        Position = Position + Heading * (Shape.KnobLength * 0.25f);
    }
    Skin.SealFan({ Previous.data(), Sides }, { Position, Knobbed ? Shape.KnobPigment : Shape.TipPigment, Shape.Tissue, {} });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         BLADES
//------------------------------------------------------------------------------------------------------------------------

void GrowBlade(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const BladeShape& Shape, GrowthRandom Random)
{
    const uint32_t Columns   = 2u * Skin.Refine(static_cast<float>(Shape.Columns) * 0.5f, 3u);
    const uint32_t Marginal  = std::max(Shape.ToothCount, Shape.ThreadCount);
    const uint32_t Rows      = std::max(Skin.Refine(static_cast<float>(Shape.Rows), 4u), Marginal > 0u ? 2u * Marginal + 4u : 0u);
    const uint32_t NoiseSeed = Random.NextBits();
    const float    PhaseLeft = Random.NextUnit() * τ;
    const float    PhaseRight = Random.NextUnit() * τ;
    const float    Brightness = 1.0f + Shape.Variation * Random.NextSigned();

    // Midrib: bend away from the upper side, fall under its own weight, turn around itself
    std::vector<Carriage> Spine(Rows + 1u);
    std::vector<float>    Along(Rows + 1u);
    Carriage              Cursor = Start;
    float                 Travelled = 0.0f;
    for (uint32_t Row = 0u; Row <= Rows; ++Row)
    {
        const float Fraction = static_cast<float>(Row) / static_cast<float>(Rows);
        const float Target   = Blend(Fraction, Fraction * (2.0f - Fraction), 0.35f); // 📝 Rings gather near the tip, where the outline turns fastest
        const float Step     = Target - Travelled;
        if (Row > 0u)
        {
            const float Turn = Shape.Bend * (std::pow(Target, Shape.BendOnset) - std::pow(Travelled, Shape.BendOnset));
            const Axis3D Side = Cursor.QuerySide();
            Cursor.Position = Cursor.Position + Cursor.Heading * (Step * Shape.Length);
            Cursor.Heading  = NormalizeAxis(RotateAround(Cursor.Heading, Side, Turn), Cursor.Heading);
            if (Shape.Droop != 0.0f) Cursor.Heading = SteerToward(Cursor.Heading, { 0.0f, 0.0f, -1.0f }, Shape.Droop * Step * (0.4f + 1.2f * Target));
            Cursor.Facing   = CarryFacing(RotateAround(Cursor.Facing, Side, Turn), Cursor.Heading);
            if (Shape.Twist != 0.0f) Cursor.Facing = RotateAround(Cursor.Facing, Cursor.Heading, Shape.Twist * Step);
        }
        Travelled  = Target;
        Along[Row] = Target;
        Spine[Row] = Cursor;
    }
    Spine[0].Position = Spine[0].Position + Start.Heading * (Shape.Length * 0.004f + Shape.Thickness * 0.25f);

    const auto Place = [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float     s       = Along[Row];
        const Carriage& Seat    = Spine[Row];
        const float     θ       = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float     Across  = std::cos(θ);
        const float     Height  = std::sin(θ);
        const float     Lobe    = Shape.Lobing > 0.0f ? 1.0f - Shape.Lobing * (0.5f + 0.5f * std::cos(τ * Shape.LobeCount * s)) * EvaluateRamp(0.05f, 0.25f, s) : 1.0f;
        const float     Outline = EvaluateOutline(Shape, s) * Lobe;
        const float     Half    = std::max(0.5f * Shape.Width * Outline, Shape.Thickness * 0.4f);
        const float     Slim    = std::min(1.0f, Half * 2.2f / std::max(Shape.Thickness, 1.0e-6f)) * Blend(1.0f, Shape.WindowShare > 0.0f ? 0.94f : 0.55f, s);
        const float     φ       = Blend(Shape.Fold, Shape.FoldTip, s);
        const float     Arc     = std::abs(φ) > 1.0e-3f ? φ : 1.0e-3f;
        const float     Lateral = Half * std::sin(Arc * Across) / Arc;
        float           Lift    = Half * (1.0f - std::cos(Arc * Across)) / Arc;
        const float     Rounded = std::pow(std::abs(Height), 0.62f);
        // 📝 Thickness follows the normal of the folded section, so a rolled blade keeps an even wall
        const float     NormalAcross = -std::sin(Arc * Across);
        const float     NormalUp     =  std::cos(Arc * Across);
        const float     Depth        = Height >= 0.0f ? 0.5f * Shape.Thickness * Slim * Rounded : -(0.5f * Shape.Thickness + Shape.Keel * (1.0f - std::abs(Across))) * Slim * Rounded;
        const float     Vein         = Shape.Ribbing > 0.0f ? Shape.Ribbing * std::cos(Across * π * 7.0f) * Rounded : 0.0f;
        if (Shape.Undulation > 0.0f)
        {
            const float Phase = Across > 0.0f ? PhaseRight : PhaseLeft;
            Lift += Shape.Undulation * Half * Across * Across * std::sin(τ * Shape.Waves * s + Phase) * EvaluateRamp(0.0f, 0.12f, s);
        }
        const float Cleft = Shape.Notch > 0.0f ? -Shape.Notch * Shape.Length * std::pow(s, 6.0f) * (1.0f - std::pow(std::abs(Across), 1.4f)) : 0.0f;
        const Axis3D Side = Seat.QuerySide();
        const Axis3D Position = Seat.Position + Seat.Heading * Cleft + Side * (Lateral + NormalAcross * (Depth + Vein)) + Seat.Facing * (Lift + NormalUp * (Depth + Vein));

        Axis3D Pigment = s < 0.5f ? Blend(Shape.FootPigment, Shape.Pigment, EvaluateRamp(Shape.FootFrom, Shape.FootUntil, s)) : Blend(Shape.Pigment, Shape.TipPigment, EvaluateRamp(0.62f, 1.0f, s));
        if (Shape.MarginShare > 0.0f) Pigment = Blend(Pigment, Shape.MarginPigment, Shape.MarginShare * EvaluateRamp(0.80f, 0.97f, std::abs(Across)));
        if (Shape.RibShare > 0.0f)    Pigment = Blend(Pigment, Shape.RibPigment, Shape.RibShare * EvaluateRamp(0.22f, 0.02f, std::abs(Across)));
        if (Shape.SpeckShare > 0.0f)
        {
            const Axis3D Cell { Across * Half / Shape.SpeckSize, s * Shape.Length / (Shape.SpeckSize * 1.8f), Height >= 0.0f ? 0.0f : 7.3f };
            Pigment = Blend(Pigment, Shape.SpeckPigment, 0.85f * EvaluateRamp(0.62f - Shape.SpeckShare, 0.72f - Shape.SpeckShare, 0.5f + 0.5f * EvaluateLatticeNoise(Cell, NoiseSeed)));
        }
        const float Grain = EvaluateLatticeNoise(Position * (1.6f / std::max(Shape.Width, 0.002f)), NoiseSeed);
        return { Position, Lighten(Pigment, Brightness * (1.0f + 0.5f * Shape.Variation * Grain)), Shape.Tissue, {}, Shape.VeinSpacing > 0.0f ? (Across * Half) / Shape.VeinSpacing + 256.0f : 0.0f };
    };

    Lattice Blade = Skin.Extend(Foot, Rows, Columns, Place);

    const uint32_t MarginColumns[2] = { 0u, Columns / 2u };
    if (Shape.ToothCount > 0u || Shape.ThreadCount > 0u)
    {
        const bool     Fibrous = Shape.ToothCount == 0u;
        const uint32_t Usable  = std::max(2u, static_cast<uint32_t>(static_cast<float>(Rows) * Shape.ToothFinish));
        for (uint32_t Index = 0u; Index < Marginal; ++Index)
        {
            const uint32_t Row = 1u + Index * (Usable - 2u) / Marginal;
            for (const uint32_t Margin : MarginColumns)
            {
                const Port Opening = Skin.Open(Blade, Row, 1u, static_cast<int32_t>(Margin) - 1, 2u, Spine[Row].Heading);
                if (Opening.Loop.empty()) continue;
                const Axis3D Outward = NormalizeAxis(RejectFrom(Opening.Seat.Position - Spine[Row].Position, Spine[Row].Heading), Opening.Seat.Heading);
                ThornShape   Tooth   = Shape.Tooth;
                const float  Rake    = Shape.ToothRake * (1.0f + 0.35f * Random.NextSigned());
                Tooth.Length *= Blend(0.55f, 1.0f, EvaluateRamp(0.0f, 0.3f, Along[Row])) * Blend(1.0f, 0.65f, Along[Row]);
                if (Fibrous) Tooth.Length *= Random.NextBetween(0.4f, 1.3f);
                GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, NormalizeAxis(Outward * std::cos(Rake) + Spine[Row].Heading * std::sin(Rake), Outward), Fibrous ? Spine[Row].Facing : Spine[Row].Heading * (Shape.ToothRake < 0.0f ? -1.0f : 1.0f), Tooth, Random);
            }
        }
    }

    const Rim    Last = Skin.Summit(Blade);
    const Axis3D TipHeading = Spine[Rows].Heading;
    if (Shape.SpineLength > 0.0f)
    {
        ThornShape Point {};
        Point.Length = Shape.SpineLength; Point.LengthSpread = 0.15f; Point.Sway = 0.0f; Point.Segments = 4u; Point.Sides = 6u;
        Point.Radius = std::max(Shape.SpineLength * 0.075f, Shape.Thickness * 0.35f); Point.FootPigment = Shape.SpinePigment; Point.TipPigment = Lighten(Shape.SpinePigment, 1.6f);
        GrowThorn(Skin, Last, Spine[Rows].Position, TipHeading, Spine[Rows].Facing, Point, Random);
    }
    else if (Shape.WindowShare > 0.0f)
    {
        std::vector<Axis3D> RimPoints(Columns);
        Axis3D              Centre {};
        for (uint32_t Column = 0u; Column < Columns; ++Column)
        {
            RimPoints[Column] = Skin.Vertices[Last[Column]].Position;
            Centre            = Centre + RimPoints[Column] * (1.0f / static_cast<float>(Columns));
        }
        Lattice Window = Skin.Extend(Last, 3u, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float  Inward   = static_cast<float>(Row + 1u) / 4.0f;
            const Axis3D Position = Blend(RimPoints[Column], Centre, Inward) + TipHeading * (0.14f * Shape.Thickness * std::sin(π * 0.5f * Inward));
            const float  Streak   = 0.5f + 0.5f * EvaluateLatticeNoise(Position * (5.5f / std::max(Shape.Width, 0.002f)), NoiseSeed + 11u);
            const Axis3D Tone     = Blend(Shape.TipPigment, Blend(Shape.WindowPigment, Shape.RibPigment, Shape.RibShare * EvaluateRamp(0.58f, 0.78f, Streak)), EvaluateRamp(0.05f, 0.42f, Inward));
            return { Position, Lighten(Tone, Brightness), TissueCategory::Epidermis, {} };
        }, true);
        Skin.SealFan(Skin.Summit(Window), { Centre + TipHeading * (0.15f * Shape.Thickness), Lighten(Shape.WindowPigment, Brightness), TissueCategory::Epidermis, {} });
        Skin.Enclose(Window);
    }
    else
    {
        const float Cleft = Shape.Notch > 0.0f ? Shape.Notch * Shape.Length : 0.0f;
        Skin.SealFan(Last, { Spine[Rows].Position - TipHeading * Cleft, Lighten(Shape.TipPigment, Brightness), Shape.Tissue, {} });
    }
    Skin.Enclose(Blade);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         LIMBS
//------------------------------------------------------------------------------------------------------------------------

Axis3D FormulateBranchHeading(const Carriage& Bearer, Axis3D Outward, float Angle) noexcept
{
    const Axis3D Radial = NormalizeAxis(RejectFrom(Outward, Bearer.Heading), Bearer.Facing);
    return NormalizeAxis(Bearer.Heading * std::cos(Angle) + Radial * std::sin(Angle), Radial);
}

Limb GrowLimb(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const LimbShape& Shape, GrowthRandom Random)
{
    Limb           Result    {};
    const uint32_t Rows      = Skin.Refine(static_cast<float>(Shape.Rows), 3u);
    const uint32_t Columns   = Skin.Refine(static_cast<float>(Shape.Columns), 4u);
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Brightness = 1.0f + 0.10f * Random.NextSigned();
    Result.Path.resize(Rows);
    Result.Radii.resize(Rows);

    Carriage     Cursor   = Start;
    float        Previous = 0.0f;
    Axis3D       Drift    = Cursor.Facing * Random.NextSigned() + Cursor.QuerySide() * Random.NextSigned();
    std::vector<float> Along(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Fraction = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float Target   = Fraction * Blend(0.62f, 1.0f, Fraction); // 📝 Denser rings where the limb leaves its bearer
        const float Step     = Target - Previous;
        if (Row > 0u)
        {
            Cursor.Position = Cursor.Position + Cursor.Heading * (Step * Shape.Length);
            Drift           = Drift * 0.55f + (Cursor.Facing * Random.NextSigned() + Cursor.QuerySide() * Random.NextSigned()) * 0.85f;
            Cursor.Heading  = NormalizeAxis(Cursor.Heading + Drift * (Shape.Wander * Step * 1.8f), Cursor.Heading);
            if (Shape.Rise != 0.0f && Target > Shape.RiseOnset) Cursor.Heading = SteerToward(Cursor.Heading, Shape.Pull, Shape.Rise * Step / (1.0f - Shape.RiseOnset));
            Cursor.Facing   = CarryFacing(Cursor.Facing, Cursor.Heading);
        }
        Previous          = Target;
        Along[Row]        = Target;
        Result.Path[Row]  = Cursor;
        const float Sunken = Target * Shape.Length / std::max(1.1f * Shape.FootRadius, 1.0e-5f);
        const float Onset  = Shape.UprightFoot ? 1.0f - std::exp(-1.8f * Sunken) : 1.0f; // 📝 No slope where trunk and root collar meet
        const float Girth  = Blend(Shape.FootRadius, Shape.TipRadius, std::pow(Target, Shape.Taper) * Onset);
        const float Collar = Shape.Flare * (Shape.UprightFoot ? (1.0f + 1.6f * Sunken) * std::exp(-1.6f * Sunken) : std::exp(-Sunken));
        constexpr float Widest = 0.2739f; // [0-1] - Where the swelling of a caudex peaks
        const float Bottle = Shape.Swelling * (Shape.UprightFoot && Target < Widest ? Blend(CaudexFootShare, 1.0f, EvaluateRamp(0.0f, Widest, Target)) : std::sin(π * std::pow(Saturate(Target * 1.15f), 0.6f)));
        Result.Radii[Row] = Girth * (1.0f + Collar + Bottle);
    }
    // 📝 The first ring floats a fraction of the radius above its bearer; the bridge below it becomes the fillet
    Result.Path[0].Position = Result.Path[0].Position + Start.Heading * std::min({ 0.30f * Shape.FootRadius, Shape.Length * 0.02f, 0.5f * Along[1] * Shape.Length }); // 📝 Never above the second ring

    Result.Skin = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const Carriage& Seat   = Result.Path[Row];
        const float     θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const Axis3D    Radial = Seat.QuerySide() * std::cos(θ) + Seat.Facing * std::sin(θ);
        float           Radius = Result.Radii[Row];
        const float     Lead   = Shape.ReliefLead > 0.0f ? EvaluateRamp(0.0f, Shape.ReliefLead, Along[Row] * Shape.Length) : 1.0f; // 📝 Relief, cracks and tone set in gradually above a fork
        Axis3D          Pigment = Blend(Shape.FootPigment, Shape.TipPigment, Along[Row]);
        if (Shape.Relief > 0.0f)
        {
            const Axis3D Surface = Seat.Position + Radial * Radius;
            const float  Lengthwise = Along[Row] * Shape.Length;
            const Axis3D Cell { std::cos(θ) * Radius / Shape.ReliefSize, std::sin(θ) * Radius / Shape.ReliefSize, Lengthwise / (Shape.ReliefSize * 2.6f) };
            const float  Ridge = 1.0f - 2.0f * std::abs(EvaluateLatticeNoise(Cell, NoiseSeed));
            const float  Fine  = EvaluateLatticeNoise(Surface * (3.1f / Shape.ReliefSize), NoiseSeed + 5u);
            Radius *= 1.0f + Shape.Relief * (0.75f * Ridge + 0.25f * Fine) * Lead;
            Pigment = Blend(Pigment, Shape.CrackPigment, Shape.CrackShare * Blend(MeanCrackShare, EvaluateRamp(0.35f, -0.35f, Ridge), Lead));
            Pigment = Lighten(Pigment, 1.0f + 0.18f * Fine * Lead);
        }
        if (Shape.Ringing > 0.0f)
        {
            const float Phase = Along[Row] * Shape.Length / Shape.RingSpacing;
            const float Saw   = Phase - std::floor(Phase);
            Radius *= 1.0f + Shape.Ringing * (0.5f - Saw);
            Pigment = Lighten(Pigment, 1.0f - 0.35f * EvaluateRamp(0.75f, 1.0f, Saw));
        }
        return { Seat.Position + Radial * Radius, Lighten(Pigment, Blend(1.0f, Brightness, Lead)), Shape.Tissue, {} };
    });
    return Result;
}

Port OpenLimb(ContiguousSurface& Skin, Limb& Bearer, uint32_t Row, Axis3D Outward, float Radius)
{
    const uint32_t Columns = Bearer.Skin.Columns;
    const uint32_t Rows    = Bearer.Skin.Rows;
    if (Rows < 3u) return {};
    Row = std::min(Row, Rows - 2u);
    const Carriage& Seat      = Bearer.Path[Row];
    const float     Angle     = std::atan2(EvaluateDot(Outward, Seat.Facing), EvaluateDot(Outward, Seat.QuerySide()));
    const float     CellWidth = τ * Bearer.Radii[Row] / static_cast<float>(Columns);
    const float     CellRise  = std::max(EvaluateLength(Bearer.Path[Row + 1u].Position - Seat.Position), 1.0e-6f);
    const uint32_t  Wide      = std::clamp(static_cast<uint32_t>(2.0f * Radius / CellWidth + 0.5f), 1u, std::max(1u, Columns / 2u - 1u));
    const uint32_t  High      = std::clamp(static_cast<uint32_t>(2.0f * Radius / CellRise + 0.5f), 1u, std::max(1u, Rows / 4u));
    const int32_t   Column    = static_cast<int32_t>(std::lround(Angle / τ * static_cast<float>(Columns) - 0.5f * static_cast<float>(Wide)));
    const uint32_t  First     = std::min(Row >= High / 2u ? Row - High / 2u : 0u, Rows - 1u - High);
    for (int32_t Shift = 0; Shift < 4; ++Shift) // 📝 Slide around the limb when a neighbour already took the place
    {
        const int32_t Offset = (Shift & 1) != 0 ? (Shift + 1) / 2 : -Shift / 2;
        Port Opening = Skin.Open(Bearer.Skin, First, High, Column + Offset, Wide, Seat.Heading);
        if (!Opening.Loop.empty()) return Opening;
    }
    return {};
}

void FinishLimb(ContiguousSurface& Skin, Limb& Bearer, float TipLength)
{
    const Carriage Tip = Bearer.QueryTip();
    const Rim      Last = Skin.Summit(Bearer.Skin);
    const SkinVertex Edge = Skin.Vertices[Last[0]];
    Skin.SealFan(Last, { Tip.Position + Tip.Heading * TipLength, Edge.Pigment, Edge.Tissue, {} });
    Skin.Enclose(Bearer.Skin);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        FLOWERS
//------------------------------------------------------------------------------------------------------------------------

void GrowFlower(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const FlowerShape& Shape, GrowthRandom Random, float Scale, float Openness)
{
    const uint32_t Petals    = std::max(Shape.Petals, 3u);
    const uint32_t PetalSpan = std::max(2u, 2u * ((7u + Petals) / (2u * Petals)));
    const uint32_t Columns   = Petals * PetalSpan;
    const uint32_t TubeRows  = Shape.TubeLength > Shape.ThroatRadius * 1.5f ? Skin.Refine(6.0f, 4u) : 3u;
    const bool     Domed     = Shape.DiscHeight > 0.0f;
    const uint32_t DiscRows  = Domed ? Skin.Refine(6.0f, 3u) : 4u;
    const uint32_t Rows      = TubeRows + Shape.Whorls + DiscRows;
    const Axis3D   Side      = Seat.QuerySide();

    std::vector<float> Radii(Rows);
    std::vector<float> Heights(Rows);
    const float Throat = Shape.ThroatRadius * Scale;
    const float Tube   = Shape.TubeLength * Scale;
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        if (Row < TubeRows)
        {
            const float Fraction = static_cast<float>(Row) / static_cast<float>(TubeRows - 1u);
            Radii[Row]   = Blend(Shape.TubeRadius * Scale, Throat, std::pow(Fraction, 1.7f)) * (1.0f + Shape.TubeBulge * std::sin(π * std::min(1.0f, Fraction * 1.8f)));
            Heights[Row] = Blend(0.04f, 1.0f, Fraction) * Tube;
        }
        else if (Row < TubeRows + Shape.Whorls)
        {
            const float Fraction = static_cast<float>(Row - TubeRows + 1u) / static_cast<float>(Shape.Whorls);
            Radii[Row]   = Throat * (1.0f - 0.24f * Fraction);
            Heights[Row] = Tube + Throat * 0.16f * Fraction;
        }
        else
        {
            const float Fraction = static_cast<float>(Row - TubeRows - Shape.Whorls + 1u) / static_cast<float>(DiscRows);
            Radii[Row]   = Throat * Blend(0.76f, 0.14f, Fraction);
            Heights[Row] = Domed ? Tube + Throat * 0.16f + Shape.DiscHeight * Scale * std::sin(Fraction * π * 0.5f) : Tube + Throat * 0.16f - std::min(Tube * 0.45f, Throat * 1.4f) * std::pow(Fraction, 1.4f);
        }
    }

    Lattice Receptacle = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float    θ       = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const Axis3D   Radial  = Side * std::cos(θ) + Seat.Facing * std::sin(θ);
        const bool     Inner   = Row >= TubeRows + Shape.Whorls;
        const Axis3D   Pigment = Inner ? (Domed ? Shape.DiscPigment : Shape.ThroatPigment) : Blend(Shape.TubePigment, Shape.ThroatPigment, static_cast<float>(Row) / static_cast<float>(TubeRows + Shape.Whorls));
        return { Seat.Position + Seat.Heading * Heights[Row] + Radial * Radii[Row], Pigment, Inner && Domed ? TissueCategory::Anther : (Shape.TubeLength > 3.0f * Shape.ThroatRadius ? TissueCategory::Petal : TissueCategory::Epidermis), {} };
    });

    const auto QueryRadial = [&](Axis3D Position) { return NormalizeAxis(RejectFrom(Position - Seat.Position, Seat.Heading), Side); };

    for (uint32_t Index = 0u; Index < Shape.ScaleCount; ++Index)
    {
        const uint32_t Row     = 1u + static_cast<uint32_t>(static_cast<float>(TubeRows - 2u) * static_cast<float>(Index) / static_cast<float>(Shape.ScaleCount));
        const int32_t  Column  = static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(Columns));
        const Port     Opening = Skin.Open(Receptacle, Row, 1u, Column, 1u, Seat.Heading);
        if (Opening.Loop.empty()) continue;
        const Axis3D Radial = QueryRadial(Opening.Seat.Position);
        BladeShape   Bract  = Shape.Scale;
        Bract.Length *= Scale; Bract.Width *= Scale; Bract.Thickness *= Scale;
        const float  Lean   = 0.45f;
        GrowBlade(Skin, Opening.Loop, { Opening.Seat.Position, NormalizeAxis(Seat.Heading * std::cos(Lean) + Radial * std::sin(Lean), Radial), NormalizeAxis(Seat.Heading * std::sin(Lean) - Radial * std::cos(Lean), Seat.Heading) }, Bract, Random.Derive(900u + Index));
    }

    const bool InnerTinted = Shape.InnerPigment.X + Shape.InnerPigment.Y + Shape.InnerPigment.Z > 0.0f;
    float      WhorlScale  = 1.0f;
    for (uint32_t Whorl = 0u; Whorl < Shape.Whorls; ++Whorl)
    {
        const uint32_t Row = TubeRows - 1u + Whorl;
        for (uint32_t Index = 0u; Index < Petals; ++Index)
        {
            const int32_t Column  = static_cast<int32_t>(Index * PetalSpan + (Whorl & 1u) * PetalSpan / 2u) - (Shape.UpperScale != Shape.LowerScale ? static_cast<int32_t>(PetalSpan / 2u) : 0);
            const Port    Opening = Skin.Open(Receptacle, Row, 1u, Column, PetalSpan, Seat.Heading);
            if (Opening.Loop.empty()) continue;
            GrowthRandom  Stream  = Random.Derive(100u + Whorl * 64u + Index);
            const Axis3D  Radial  = QueryRadial(Opening.Seat.Position);
            const float   Angle   = std::max(0.06f, (Shape.Opening - Shape.OpeningStep * static_cast<float>(Whorl)) * Openness + 0.10f * Stream.NextSigned());
            BladeShape    Petal   = Shape.Petal;
            const float   Size    = Scale * WhorlScale * (1.0f + 0.08f * Stream.NextSigned());
            Petal.Length *= Size; Petal.Width *= Size; Petal.Thickness *= Size;
            const float   Upright = EvaluateDot(Radial, Seat.Facing);
            const float   Favour  = Upright > 0.6f ? Shape.UpperScale : (Upright < -0.6f ? Shape.LowerScale : Shape.LateralScale);
            Petal.Length *= Favour; Petal.Width *= Blend(1.0f, Favour, 0.7f);
            if (Shape.BossEnabled && Upright > 0.6f) { Petal.FootPigment = Shape.BossPigment; Petal.FootFrom = 0.34f; Petal.FootUntil = 0.40f; Petal.Thickness *= 2.2f; }
            Petal.Bend *= Openness;
            Petal.Twist += 0.12f * Stream.NextSigned();
            if (InnerTinted && Whorl > 0u) { Petal.Pigment = Shape.InnerPigment; Petal.TipPigment = Shape.InnerPigment; }
            Carriage Start { Opening.Seat.Position, NormalizeAxis(Seat.Heading * std::cos(Angle) + Radial * std::sin(Angle), Radial), NormalizeAxis(Seat.Heading * std::sin(Angle) - Radial * std::cos(Angle), Seat.Heading) };
            // 📝 Broad petals tilt like roof tiles: one edge above the neighbour, the other below, so they overlap without cutting each other
            const float Crowding = Petal.Width / std::max(2.0f * Petal.Length * std::max(std::sin(Angle), 0.25f) * std::sin(π / static_cast<float>(Petals)), 1.0e-6f);
            if (Crowding > 0.55f) Start.Facing = RotateAround(Start.Facing, Start.Heading, 0.30f * Saturate((Crowding - 0.55f) * 2.0f));
            GrowBlade(Skin, Opening.Loop, Start, Petal, Stream);
        }
        WhorlScale *= Shape.InnerScale;
    }

    const uint32_t FirstInner = TubeRows + Shape.Whorls;
    const uint32_t InnerCells = (DiscRows - 1u) * Columns;
    if (Domed && Shape.FloretLength > 0.0f)
    {
        ThornShape Floret {};
        Floret.Length = Shape.FloretLength * Scale; Floret.LengthSpread = 0.25f; Floret.Segments = 1u; Floret.Tissue = TissueCategory::Anther; Floret.Sway = 0.0f;
        for (uint32_t Row = FirstInner; Row + 1u < Rows; ++Row)
        {
            const float Cell = τ * Radii[Row] / static_cast<float>(Columns);
            Floret.Radius      = Cell * 0.36f;
            Floret.KnobRadius  = Cell * 0.46f;
            Floret.KnobLength  = Shape.FloretLength * Scale * 0.7f;
            const float Inward = static_cast<float>(Row - FirstInner) / static_cast<float>(DiscRows);
            Floret.FootPigment = Floret.TipPigment = Lighten(Shape.DiscPigment, 0.7f);
            Floret.KnobPigment = Lighten(Shape.DiscPigment, Blend(1.25f, 0.75f, Inward));
            for (uint32_t Column = (Row & 1u); Column < Columns; Column += 1u)
            {
                const Port Opening = Skin.Open(Receptacle, Row, 1u, static_cast<int32_t>(Column), 1u, Seat.Heading);
                if (!Opening.Loop.empty()) GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, NormalizeAxis(Opening.Seat.Heading + Seat.Heading, Seat.Heading), Seat.Facing, Floret, Random);
            }
        }
    }
    else if (!Domed)
    {
        for (uint32_t Index = 0u; Index < Shape.Stamens; ++Index)
        {
            const uint32_t Cell    = static_cast<uint32_t>((static_cast<uint64_t>(Index) * InnerCells) / std::max(Shape.Stamens, 1u)) % InnerCells;
            const uint32_t Row     = FirstInner + Cell / Columns;
            const Port     Opening = Skin.Open(Receptacle, Row, 1u, static_cast<int32_t>(Cell % Columns), 1u, Seat.Heading);
            if (Opening.Loop.empty()) continue;
            const Axis3D Radial  = QueryRadial(Opening.Seat.Position);
            const float  Lean    = Shape.StamenSpread * Openness * Random.NextBetween(0.45f, 1.0f) * Radii[Row] / (0.76f * Throat);
            ThornShape   Stamen  = Shape.Stamen;
            Stamen.Length *= Scale; Stamen.Radius *= Scale; Stamen.KnobRadius *= Scale; Stamen.KnobLength *= Scale;
            GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, NormalizeAxis(Seat.Heading * std::cos(Lean) + Radial * std::sin(Lean), Seat.Heading), Seat.Heading, Stamen, Random);
        }
    }

    const Rim      Last   = Skin.Summit(Receptacle);
    const Axis3D   Centre = Seat.Position + Seat.Heading * Heights[Rows - 1u];
    if (Shape.StyleLength > 0.0f && !Domed)
    {
        const uint32_t StyleColumns = std::max(5u, Shape.StigmaLobes);
        const float    Length       = Shape.StyleLength * Scale;
        const float    Radius       = Shape.StyleRadius * Scale;
        Lattice Style = Skin.Extend(Last, 5u, StyleColumns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
        {
            const float θ      = τ * static_cast<float>(Column) / static_cast<float>(StyleColumns);
            const float Rising = Row == 4u ? 1.0f : 0.94f * static_cast<float>(Row) / 3.0f;
            const float Girth  = Row >= 3u && Shape.StigmaLobes > 0u ? 1.9f : 1.0f;
            return { Centre + Seat.Heading * (Rising * Length + Radius * 0.5f) + (Side * std::cos(θ) + Seat.Facing * std::sin(θ)) * (Radius * Girth), Row >= 3u ? Shape.StigmaPigment : Shape.StylePigment, TissueCategory::Anther, {} };
        });
        ThornShape Lobe {};
        Lobe.Length = Shape.StigmaLength * Scale; Lobe.Radius = Radius * 0.8f; Lobe.Segments = 3u; Lobe.Hook = 0.5f; Lobe.HookOnset = 0.3f; Lobe.Tissue = TissueCategory::Anther;
        Lobe.FootPigment = Lobe.TipPigment = Lobe.KnobPigment = Shape.StigmaPigment; Lobe.KnobRadius = Radius * 0.6f; Lobe.KnobLength = Radius * 1.4f;
        for (uint32_t Index = 0u; Index < Shape.StigmaLobes; ++Index)
        {
            const Port Opening = Skin.Open(Style, 3u, 1u, static_cast<int32_t>(Index * StyleColumns / Shape.StigmaLobes), 1u, Seat.Heading);
            if (!Opening.Loop.empty()) GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, NormalizeAxis(Seat.Heading + QueryRadial(Opening.Seat.Position) * 0.7f, Seat.Heading), QueryRadial(Opening.Seat.Position), Lobe, Random);
        }
        Skin.SealFan(Skin.Summit(Style), { Centre + Seat.Heading * (Length + Radius * 1.4f), Shape.StigmaPigment, TissueCategory::Anther, {} });
        Skin.Enclose(Style);
    }
    else
    {
        Skin.SealFan(Last, { Centre + Seat.Heading * (Throat * (Domed ? 0.06f : 0.02f)), Domed ? Shape.DiscPigment : Shape.ThroatPigment, Domed ? TissueCategory::Anther : TissueCategory::Epidermis, {} });
    }
    Skin.Enclose(Receptacle);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         FRUITS
//------------------------------------------------------------------------------------------------------------------------

void GrowFruit(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Seat, const FruitShape& Shape, GrowthRandom Random, float Scale)
{
    const uint32_t Rows      = std::max(Skin.Refine(static_cast<float>(Shape.Rows), 4u), Shape.Seeds * 3u);
    const uint32_t Columns   = Skin.Refine(static_cast<float>(Shape.Ribs > 0u ? std::max(Shape.Columns, Shape.Ribs * 3u) : Shape.Columns), 5u);
    const uint32_t NoiseSeed = Random.NextBits();
    const float    Size      = Scale * (1.0f + 0.10f * Random.NextSigned());
    const float    Shade     = 1.0f + 0.12f * Random.NextSigned();
    std::vector<Carriage> Path(Rows);
    Carriage Cursor = Seat;
    const float Step = Shape.Length * Size / static_cast<float>(Rows - 1u);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        Path[Row] = Cursor;
        const float Turn = 1.0f / static_cast<float>(Rows - 1u);
        const Axis3D Side = Cursor.QuerySide();
        Cursor.Position = Cursor.Position + Cursor.Heading * Step;
        if (Shape.Curve != 0.0f)
        {
            Cursor.Heading = RotateAround(Cursor.Heading, Side, -Shape.Curve * Turn);
            Cursor.Facing  = RotateAround(Cursor.Facing, Side, -Shape.Curve * Turn);
        }
        if (Shape.Coil != 0.0f) Cursor.Heading = NormalizeAxis(RotateAround(Cursor.Heading, Cursor.Facing, Shape.Coil * Turn), Cursor.Heading);
        Cursor.Facing = CarryFacing(Cursor.Facing, Cursor.Heading);
    }
    Path[0].Position = Path[0].Position + Seat.Heading * (Step * 0.12f);
    Lattice Body = Skin.Extend(Foot, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s     = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        const float θ     = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Swell = std::pow(std::max(std::sin(π * Blend(0.10f, 0.90f, s)), 0.0f), 0.62f);
        float       Radius = Shape.Radius * Size * std::max(Swell, Blend(Shape.FootRatio, Shape.TipRatio, s) * 1.0f);
        if (s < 0.25f) Radius = std::min(Radius, Shape.Radius * Size * Blend(Shape.FootRatio, 1.0f, s / 0.25f));
        if (s > 0.75f) Radius = std::min(Radius, Shape.Radius * Size * Blend(1.0f, Shape.TipRatio, (s - 0.75f) / 0.25f));
        if (Shape.Ribs > 0u)  Radius *= 1.0f - Shape.RibDepth * (0.5f - 0.5f * std::cos(θ * static_cast<float>(Shape.Ribs)));
        if (Shape.Seeds > 0u) Radius *= 1.0f - Shape.SeedRelief * (0.5f + 0.5f * std::cos(τ * static_cast<float>(Shape.Seeds) * s));
        Axis3D Pigment = s < 0.4f ? Blend(Shape.FootPigment, Shape.Pigment, s / 0.4f) : Blend(Shape.Pigment, Shape.TipPigment, EvaluateRamp(0.6f, 1.0f, s));
        const Axis3D Position = Path[Row].Position + Path[Row].QuerySide() * (Radius * std::cos(θ)) + Path[Row].Facing * (Radius * Shape.Flatness * std::sin(θ));
        const float  Grain    = EvaluateLatticeNoise(Position * (2.4f / Shape.Radius), NoiseSeed);
        if (Shape.StripeShare > 0.0f)
        {
            const float Band = 0.5f + 0.5f * std::cos(θ * 10.0f + 1.4f * EvaluateLatticeNoise(Position * (3.0f / Shape.Radius), NoiseSeed + 3u));
            Pigment = Blend(Pigment, Shape.StripePigment, Shape.StripeShare * EvaluateRamp(0.35f, 0.65f, Band));
        }
        return { Position, Lighten(Pigment, Shade * (1.0f + 0.12f * Grain)), Shape.Tissue, {} };
    });
    if (Shape.ThornCount > 0u)
    {
        for (uint32_t Index = 0u; Index < Shape.ThornCount; ++Index)
        {
            const uint32_t Row     = 1u + static_cast<uint32_t>(static_cast<uint64_t>(Index) * (Rows - 3u) / Shape.ThornCount);
            const Port     Opening = Skin.Open(Body, Row, 1u, static_cast<int32_t>(static_cast<float>(Index) * 0.381966f * static_cast<float>(Columns)), 1u, Seat.Heading);
            if (!Opening.Loop.empty()) GrowThorn(Skin, Opening.Loop, Opening.Seat.Position, Opening.Seat.Heading, Seat.Heading, Shape.Thorn, Random);
        }
    }
    const Carriage& End  = Path[Rows - 1u];
    const Rim       Last = Skin.Summit(Body);
    if (Shape.BeakLength > 0.0f)
    {
        ThornShape Beak {};
        Beak.Length = Shape.BeakLength * Size; Beak.Radius = Shape.BeakRadius * Size; Beak.Segments = 3u; Beak.Sides = 6u; Beak.Sway = 0.12f; Beak.Tissue = TissueCategory::Papery;
        Beak.FootPigment = Beak.TipPigment = Shape.BeakPigment; Beak.KnobPigment = Shape.BeakPigment; Beak.KnobRadius = Shape.BeakRadius * Size * 0.9f; Beak.KnobLength = Shape.BeakLength * Size * 0.3f;
        GrowThorn(Skin, Last, End.Position, End.Heading, End.Facing, Beak, Random);
    }
    else
    {
        Skin.SealFan(Last, { End.Position + End.Heading * (Shape.Radius * Shape.TipRatio * Size * 0.35f), Shape.TipPigment, Shape.Tissue, {} });
    }
    Skin.Enclose(Body);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CROWNS
//------------------------------------------------------------------------------------------------------------------------

Crown GrowCrown(ContiguousSurface& Skin, Axis3D Centre, float Radius, float Height, uint32_t Rows, uint32_t Columns, Axis3D Pigment, TissueCategory Tissue, GrowthRandom Random)
{
    Crown Result {};
    Result.Centre = Centre; Result.Radius = Radius; Result.Height = Height; Result.Pigment = Pigment;
    const uint32_t NoiseSeed = Random.NextBits();
    Result.Skin = Skin.Extend({}, Rows, Columns, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float Inward = static_cast<float>(Row) / static_cast<float>(Rows);
        const float θ      = τ * static_cast<float>(Column) / static_cast<float>(Columns);
        const float Reach  = Radius * (1.0f - Inward * 0.94f);
        const float Noise  = EvaluateLatticeNoise({ std::cos(θ) * Reach * 6.0f / Radius, std::sin(θ) * Reach * 6.0f / Radius, 0.0f }, NoiseSeed);
        const float Rising = Height * std::sqrt(std::max(0.0f, 1.0f - (Reach / Radius) * (Reach / Radius)));
        return { Centre + Axis3D { std::cos(θ) * Reach, std::sin(θ) * Reach, Rising + 0.03f * Radius * Noise * Inward }, Lighten(Pigment, 1.0f + 0.25f * Noise), Tissue, {} };
    });
    return Result;
}

Port OpenCrown(ContiguousSurface& Skin, Crown& Bearer, float Remoteness, float Azimuth, float Radius)
{
    const uint32_t Rows    = Bearer.Skin.Rows;
    const uint32_t Columns = Bearer.Skin.Columns;
    const float    Inward  = Saturate((1.0f - Remoteness) / 0.94f) * static_cast<float>(Rows);
    const uint32_t Row     = std::min(static_cast<uint32_t>(Inward), Rows - 2u);
    const float    Reach   = std::max(Bearer.Radius * (1.0f - 0.94f * static_cast<float>(Row) / static_cast<float>(Rows)), 1.0e-6f);
    const uint32_t High    = std::clamp(static_cast<uint32_t>(2.0f * Radius / (Bearer.Radius * 0.94f / static_cast<float>(Rows)) + 0.5f), 1u, Rows - 1u);
    const uint32_t Wide    = std::clamp(static_cast<uint32_t>(2.0f * Radius / (τ * Reach / static_cast<float>(Columns)) + 0.5f), 1u, std::max(1u, Columns / 2u - 1u));
    const uint32_t First   = std::min(Row >= High / 2u ? Row - High / 2u : 0u, Rows - 1u - High);
    const int32_t  Column  = static_cast<int32_t>(std::lround(Azimuth / τ * static_cast<float>(Columns) - 0.5f * static_cast<float>(Wide)));
    for (int32_t Shift = 0; Shift < 7; ++Shift)
    {
        const int32_t Offset = (Shift & 1) != 0 ? (Shift + 1) / 2 : -Shift / 2;
        Port Opening = Skin.Open(Bearer.Skin, First, High, Column + Offset, Wide, { std::cos(Azimuth), std::sin(Azimuth), 0.0f });
        if (!Opening.Loop.empty()) return Opening;
    }
    return {};
}

void FinishCrown(ContiguousSurface& Skin, Crown& Bearer)
{
    Skin.SealFan(Skin.Summit(Bearer.Skin), { Bearer.Centre + Axis3D { 0.0f, 0.0f, Bearer.Height * 1.01f }, Bearer.Pigment, TissueCategory::Bark, {} });
    Skin.Enclose(Bearer.Skin);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         ROOTS
//------------------------------------------------------------------------------------------------------------------------

void GrowRoots(ContiguousSurface& Skin, const Rim& Footing, Axis3D Centre, float Radius, const RootShape& Shape, GrowthRandom Random)
{
    // 📝 Root crown: a rounded, lumpy shoulder carries the footing over into the taproot, so stem and root meet without a rim or a step
    const uint32_t Around    = Skin.Refine(28.0f, 16u);
    const uint32_t Turns     = Skin.Refine(6.0f, 4u);
    const uint32_t LumpSeed  = Random.Derive(7u).NextBits();
    const float    Spread    = Radius * 0.98f * Shape.TapSpread;
    const float    Depth     = std::min(0.20f * Radius, 0.30f * Shape.TapLength);
    constexpr float NeckShare = 0.88f;
    const float     Phase     = Random.Derive(8u).NextUnit() * τ;
    Lattice Shoulder = Skin.Extend(Footing, Turns, Around, [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float s     = static_cast<float>(Row + 1u) / static_cast<float>(Turns);
        const float θ     = -τ * static_cast<float>(Column) / static_cast<float>(Around);
        const float Lump  = EvaluateLatticeNoise({ std::cos(θ) * 2.1f, std::sin(θ) * 2.1f, s * 1.3f }, LumpSeed);
        const float Reach = Spread * Blend(NeckShare, 1.0f, std::cos(π * 0.5f * s)) * (1.0f + 0.10f * s * Lump + 0.055f * s * std::cos(5.0f * θ + Phase + 1.4f * Lump)); // 📝 Buttresses run down into the first roots
        return { Centre + Axis3D { std::cos(θ) * Reach, std::sin(θ) * Reach, -Depth * std::sin(π * 0.5f * s) }, Lighten(Shape.Pigment, 1.0f + 0.22f * Lump), TissueCategory::Root, {} };
    });

    LimbShape Tap {};
    Tap.Length = Shape.TapLength; Tap.FootRadius = Spread * NeckShare * 0.74f; Tap.TipRadius = std::min(Radius * Shape.TapTip, 0.45f * Tap.FootRadius); Tap.Taper = 0.82f; Tap.Flare = 0.351f; Tap.Wander = 0.35f;
    Tap.Rows = 22u; Tap.Columns = 24u; Tap.Relief = 0.13f; Tap.ReliefLead = 0.3f * Radius; Tap.ReliefSize = std::max(Radius * 0.5f, 0.002f); Tap.Tissue = TissueCategory::Root;
    Tap.FootPigment = Shape.Pigment; Tap.TipPigment = Blend(Shape.Pigment, Shape.TipPigment, 0.6f); Tap.CrackPigment = Lighten(Shape.Pigment, 0.35f);
    Limb Root = GrowLimb(Skin, Skin.Summit(Shoulder), { Centre + Axis3D { 0.0f, 0.0f, -Depth }, { 0.0f, 0.0f, -1.0f }, { 1.0f, 0.0f, 0.0f } }, Tap, Random.Derive(1u));
    Skin.Enclose(Shoulder);

    float Turn = Random.NextUnit() * τ;
    for (uint32_t Index = 0u; Index < Shape.LateralCount; ++Index)
    {
        GrowthRandom Stream  = Random.Derive(20u + Index);
        const float  Sink    = 0.02f + 0.62f * std::pow((static_cast<float>(Index) + 0.5f) / static_cast<float>(Shape.LateralCount), 1.4f);
        const uint32_t Row   = 1u + static_cast<uint32_t>(Sink * static_cast<float>(Root.Skin.Rows - 3u));
        Turn += GoldenDivergence;
        const Axis3D Outward = { std::cos(Turn), std::sin(Turn), 0.0f };
        const float  Girth   = std::min(Radius * Shape.LateralRadius * Stream.NextBetween(0.65f, 1.25f), Root.Radii[Row] * 0.75f);
        const Port   Opening = OpenLimb(Skin, Root, Row, Outward, Girth);
        if (Opening.Loop.empty()) continue;
        const float  Dip    = Shape.LateralDip * Stream.NextBetween(0.5f, 1.5f) + Sink * 0.5f;
        const Axis3D Target = NormalizeAxis(Outward * std::cos(Dip) + Axis3D { 0.0f, 0.0f, -std::sin(Dip) }, Outward);
        LimbShape Lateral {};
        Lateral.Length = Shape.LateralLength * Stream.NextBetween(0.55f, 1.25f); Lateral.FootRadius = Girth; Lateral.TipRadius = Girth * 0.10f; Lateral.Taper = 0.72f; Lateral.Flare = 0.95f;
        Lateral.Wander = 1.5f; Lateral.Rise = 1.6f; Lateral.Pull = Target; Lateral.Rows = 20u; Lateral.Columns = 7u; Lateral.Relief = 0.08f; Lateral.ReliefSize = Girth * 1.2f; Lateral.Tissue = TissueCategory::Root;
        Lateral.FootPigment = Shape.Pigment; Lateral.TipPigment = Shape.TipPigment; Lateral.CrackPigment = Lighten(Shape.Pigment, 0.4f);
        Limb Runner = GrowLimb(Skin, Opening.Loop, { Opening.Seat.Position, NormalizeAxis(Opening.Seat.Heading + Target * 0.6f, Target), Opening.Seat.Facing }, Lateral, Stream.Derive(3u));
        for (uint32_t Branch = 0u; Branch < Shape.BranchCount; ++Branch)
        {
            GrowthRandom   Twig    = Stream.Derive(50u + Branch);
            const float    Place   = Twig.NextBetween(0.25f, 0.85f);
            const uint32_t Site    = 1u + static_cast<uint32_t>(Place * static_cast<float>(Runner.Skin.Rows - 3u));
            const float    Slim    = std::max(Runner.Radii[Site] * 0.42f, Girth * 0.08f);
            const Axis3D   Aside   = NormalizeAxis(Runner.Path[Site].QuerySide() * (Twig.NextChance(0.5f) ? 1.0f : -1.0f) + Axis3D { 0.0f, 0.0f, -0.6f * Twig.NextUnit() }, Outward);
            const Port     Fork    = OpenLimb(Skin, Runner, Site, Aside, Slim);
            if (Fork.Loop.empty()) continue;
            LimbShape Rootlet = Lateral;
            Rootlet.Length *= 0.42f * Twig.NextBetween(0.6f, 1.2f); Rootlet.FootRadius = Slim; Rootlet.TipRadius = Slim * 0.15f; Rootlet.Rows = 9u; Rootlet.Columns = 5u; Rootlet.Relief = 0.0f; Rootlet.Rise = 0.5f; Rootlet.Pull = { 0.0f, 0.0f, -1.0f };
            Limb Thin = GrowLimb(Skin, Fork.Loop, { Fork.Seat.Position, NormalizeAxis(Fork.Seat.Heading + Runner.Path[Site].Heading * 0.7f, Aside), Fork.Seat.Facing }, Rootlet, Twig.Derive(1u));
            FinishLimb(Skin, Thin, Slim);
        }
        FinishLimb(Skin, Runner, Girth * 0.4f);
    }
    FinishLimb(Skin, Root, Radius * Shape.TapTip);
    Skin.Remark(FeatureCategory::Root, Centre + Axis3D { 0.0f, 0.0f, -0.3f * Shape.TapLength }, { 0.75f, -0.62f, 0.12f }, std::max(Shape.TapLength * 0.55f, Shape.LateralLength * 0.45f));
}

} // namespace Frontier::GeometrySpace::Contiguous
