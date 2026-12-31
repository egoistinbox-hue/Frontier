/*============================================================================================================================================
                                                           LIMBSURFACEWELDER.CPP
============================================================================================================================================*/
// 🧩 Ring scheduling, opening placement, curved collars and end closures of the welded wood surface

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/LimbSurfaceWelder.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint32_t ClaimedInterior = 0xFFFFFFFFu; // [idx] - Ring vertex swallowed by an opening
constexpr uint32_t VacantVertex    = 0xFFFFFFFFu; // [idx] - Ring vertex that was never created
constexpr float    CollarSpread    = 1.32f;       // [-]   - Opening size relative to the lateral radius
constexpr float    CollarSwelling  = 0.26f;       // [-]   - Bark swelling around an opening relative to the lateral radius

constexpr std::array<uint32_t, 32u> SectionLadder {{ 3u, 4u, 5u, 6u, 7u, 8u, 10u, 12u, 14u, 16u, 20u, 24u, 28u, 32u, 40u, 48u, 56u, 64u, 80u, 96u, 112u, 128u, 160u, 192u, 224u, 256u, 320u, 384u, 448u, 512u, 640u, 768u }};

// Round a desired column count up to the next rung, which keeps the number of transition rows low.
[[nodiscard]] uint32_t ResolveRung(float Desired, uint32_t Minimum) noexcept
{
    for (const uint32_t Rung : SectionLadder)
    {
        if (Rung >= Minimum && static_cast<float>(Rung) >= Desired) return Rung;
    }
    return SectionLadder.back();
}

} // namespace

SurfaceResolution ResolveSurfaceResolution(DetailTier Detail) noexcept
{
    switch (Detail)
    {
        case DetailTier::Distant:  return { 0.36f, 2.60f, 3u, 0.060f, 0.35f, 0.34f };
        case DetailTier::Standard: return { 0.64f, 1.55f, 3u, 0.020f, 0.60f, 0.72f };
        case DetailTier::Cinematic: return { 1.45f, 0.68f, 5u, 0.006f, 1.30f, 1.00f };
        default:                   return { 1.00f, 1.00f, 4u, 0.009f, 1.00f, 1.00f };
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SECTION GEOMETRY
//------------------------------------------------------------------------------------------------------------------------

LimbSurfaceWelder::LimbSurfaceWelder(const GrowthSite& GrowingSite, const SurfaceResolution& Settings, PolygonSurface& Destination)
    : Site(GrowingSite)
    , Network(GrowingSite.Limbs)
    , Resolution(Settings)
    , Target(Destination)
{
    Network.CollectLaterals(LateralOffsets, LateralIndices);
    Junctions.resize(Network.QueryLimbCount());
    PrepareSectionNormals();
}

void LimbSurfaceWelder::PrepareSectionNormals()
{
    for (uint32_t LimbIndex = 0u; LimbIndex < Network.QueryLimbCount(); ++LimbIndex)
    {
        const Limb&                        Entry   = Network.QueryLimb(LimbIndex);
        const std::span<const LimbStation> Region  = Network.ExtractStations(LimbIndex);
        const bool                         Upright = Entry.SectionAspect > 1.01f;
        Axis3D                             Carried { 1.0f, 0.0f, 0.0f };
        for (const LimbStation& Station : Region)
        {
            // 📝 Plank roots keep their tall side vertical; every other limb transports the direction without twist
            const Axis3D Tangent = Network.EvaluateSample(LimbIndex, Station.ArcLength).Heading;
            Carried = NormalizeAxis(RejectFrom(Upright ? SkywardAxis : Carried, Tangent), SelectPerpendicular(Tangent));
            SectionNormals.push_back(Carried);
        }
    }
}

LimbSurfaceWelder::SectionBasis LimbSurfaceWelder::EvaluateBasis(uint32_t LimbIndex, float ArcLength) const noexcept
{
    const Limb&                        Entry     = Network.QueryLimb(LimbIndex);
    const std::span<const LimbStation> Region    = Network.ExtractStations(LimbIndex);
    const LimbSample                   Sample    = Network.EvaluateSample(LimbIndex, ArcLength);
    const float                        Length    = Region.back().ArcLength;
    const auto                         Successor = std::upper_bound(Region.begin(), Region.end(), ArcLength,
        [](float Sought, const LimbStation& Station) { return Sought < Station.ArcLength; });
    const std::size_t Upper    = std::clamp<std::size_t>(static_cast<std::size_t>(Successor - Region.begin()), 1u, Region.size() - 1u);
    const float       Span     = std::max(1.0e-6f, Region[Upper].ArcLength - Region[Upper - 1u].ArcLength);
    const float       Fraction = Saturate((ArcLength - Region[Upper - 1u].ArcLength) / Span);
    const Axis3D      Carried  = Blend(SectionNormals[Entry.FirstStation + Upper - 1u], SectionNormals[Entry.FirstStation + Upper], Fraction);

    SectionBasis Basis {};
    Basis.Centre   = Sample.Position;
    Basis.Tangent  = Sample.Heading;
    Basis.Normal   = NormalizeAxis(RejectFrom(Carried, Basis.Tangent), SelectPerpendicular(Basis.Tangent));
    Basis.Binormal = EvaluateCross(Basis.Tangent, Basis.Normal);
    Basis.Radius   = Sample.Radius;
    Basis.Aspect   = Blend(Entry.SectionAspect, 1.0f, EvaluateRamp(0.0f, 0.65f * Length, ArcLength));

    // 📝 Laterals start thicker and settle within about two radii, continuing the curve of the collar
    const JunctionLoop& Junction = Junctions[LimbIndex];
    if (Entry.SupportIndex != AbsoluteBoundaryIndex && Junction.StartArc > 0.0f)
    {
        const float Settled = std::max(0.0f, ArcLength - Junction.StartArc) / std::max(0.002f, 1.7f * Basis.Radius);
        Basis.Radius *= 1.0f + 0.20f * std::exp(-Settled);
    }
    if (Entry.Termination == LimbTermination::Rounded)
    {
        const float DomeExtent = std::min(0.5f * Length, 1.25f * Region.back().Radius);
        const float Climb      = Saturate((ArcLength - (Length - DomeExtent)) / DomeExtent);
        Basis.Radius *= std::sqrt(std::max(0.012f, 1.0f - Climb * Climb));
    }
    return Basis;
}

LimbSurfaceWelder::SectionPoint LimbSurfaceWelder::EvaluateSection(
    uint32_t            LimbIndex,
    const SectionBasis& Basis,
    float               ArcLength,
    float               θ,
    float               ReliefWeight) const noexcept
{
    const float  Cosine  = std::cos(θ);
    const float  Sine    = std::sin(θ);
    const Axis3D Offset  = Basis.Normal * (Cosine * Basis.Aspect) + Basis.Binormal * Sine;
    const Axis3D Outward = NormalizeAxis(Offset, Basis.Normal);

    SectionPoint Point {};
    Point.PatternPoint = { Basis.Radius * Cosine, Basis.Radius * Sine, ArcLength };
    Point.Position     = Basis.Centre + Offset * Basis.Radius;
    if (Basis.Radius < Resolution.ReliefCutoff || ReliefWeight <= 0.0f) return Point;

    ReliefSample      Relief {};
    const ReliefQuery Query
    {
        Site,
        Network.QueryLimb(LimbIndex),
        Point.PatternPoint,
        ArcLength,
        Point.Position.Z - Site.EvaluateGround(Point.Position.X, Point.Position.Y),
        std::atan2(Outward.Y, Outward.X),
        Basis.Radius,
        Network.MeasureLength(LimbIndex),
    };
    for (const std::shared_ptr<const ISurfaceRelief>& Layer : Site.Species.SurfaceReliefs)
    {
        Layer->Accumulate(Query, Relief);
    }
    Point.Position    = Point.Position + Outward * (std::max(-0.55f * Basis.Radius, Relief.Displacement) * ReliefWeight);
    Point.Cavity      = Saturate(Relief.Cavity) * ReliefWeight;
    Point.Exfoliation = Relief.Exfoliation;
    Point.Sheath      = Relief.Sheath;
    Point.Char        = Saturate(Relief.Char);
    return Point;
}

float LimbSurfaceWelder::EvaluateSurfaceRadius(uint32_t LimbIndex, float ArcLength, float θ) const noexcept
{
    const SectionBasis Basis = EvaluateBasis(LimbIndex, ArcLength);
    return EvaluateLength(EvaluateSection(LimbIndex, Basis, ArcLength, θ, 1.0f).Position - Basis.Centre);
}

float LimbSurfaceWelder::EvaluateMeanRadius(uint32_t LimbIndex, float ArcLength) const noexcept
{
    const Limb& Entry = Network.QueryLimb(LimbIndex);
    if (Entry.Category != LimbCategory::Bole)
    {
        return Network.EvaluateSample(LimbIndex, ArcLength).Radius * Blend(1.0f, Entry.SectionAspect, 0.5f);
    }

    constexpr uint32_t ProbeCount = 7u; // [cnt] - Directions averaged around a fluted section
    float Accumulated = 0.0f;
    for (uint32_t ProbeIndex = 0u; ProbeIndex < ProbeCount; ++ProbeIndex)
    {
        Accumulated += EvaluateSurfaceRadius(LimbIndex, ArcLength, τ * static_cast<float>(ProbeIndex) / static_cast<float>(ProbeCount));
    }
    return Accumulated / static_cast<float>(ProbeCount);
}

float LimbSurfaceWelder::EstimateSections(float Radius) const noexcept
{
    return Resolution.SectionScale * (1.9f + 168.0f * std::pow(Radius, 0.75f));
}

float LimbSurfaceWelder::EvaluateRefinement(uint32_t LimbIndex, float ArcLength) const noexcept
{
    const WoodRefinementProfile& Refinement = Site.Species.Refinement;
    if (Network.QueryLimb(LimbIndex).Category != LimbCategory::Bole) return 1.0f;
    const Axis3D Position  = Network.EvaluateSample(LimbIndex, ArcLength).Position;
    const float  Elevation = std::max(0.0f, Position.Z - Site.EvaluateGround(Position.X, Position.Y));
    return Blend(Refinement.Basal, Refinement.Upper, EvaluateRamp(0.35f * Refinement.Elevation, 1.65f * Refinement.Elevation, Elevation));
}

Axis3D LimbSurfaceWelder::EvaluatePigment(uint32_t LimbIndex, const SectionPoint& Point, float Radius) const noexcept
{
    const BarkPigmentProfile& Bark      = Site.Species.BarkPigment;
    const Limb&               Entry     = Network.QueryLimb(LimbIndex);
    const uint32_t            Seed      = Site.Character.AsymmetrySeed ^ 0x91F3u;
    if (Entry.Category == LimbCategory::Twig)
    {
        return Bark.TwigPigment * (1.0f + 0.20f * EvaluateLatticeNoise(Point.Position * 2.3f, Seed));
    }
    const float               Elevation = Point.Position.Z - Site.EvaluateGround(Point.Position.X, Point.Position.Y);
    const float               Mottle    = EvaluateFractalNoise(Point.Position * 2.3f, 2u, Seed);
    const float               Grain     = EvaluateLatticeNoise({ Point.PatternPoint.X * 26.0f, Point.PatternPoint.Y * 26.0f, Point.PatternPoint.Z * 5.0f }, Seed + 3u);

    Axis3D      Pigment = Blend(Bark.RidgePigment, Bark.FurrowPigment, Point.Cavity) * (1.0f + 0.20f * Mottle + 0.16f * Grain);
    const float Youth   = EvaluateRamp(0.055f, 0.010f, Radius);
    if (Entry.Category == LimbCategory::Bole || Entry.Category == LimbCategory::Bough || Entry.Category == LimbCategory::Twig)
    {
        Pigment = Blend(Pigment, Bark.TwigPigment * (1.0f + 0.15f * Mottle), Youth);
    }

    const float LichenNoise = 0.5f + 0.7f * EvaluateFractalNoise(Point.Position * 3.7f, 3u, Seed + 5u);
    const float Lichen      = EvaluateRamp(1.0f - Bark.LichenCoverage, 1.0f - Bark.LichenCoverage + 0.10f, LichenNoise) * (1.0f - Point.Cavity) * (1.0f - Youth);
    Pigment = Blend(Pigment, Bark.LichenPigment, 0.70f * Lichen);
    Pigment = Blend(Pigment, Bark.SapwoodPigment * (1.0f + 0.22f * Grain + 0.10f * Mottle), Point.Exfoliation);
    Pigment = Blend(Pigment, Bark.SheathPigment * (1.0f + 0.10f * Mottle), Point.Sheath);
    Pigment = Blend(Pigment, Bark.CharPigment * (1.0f + 0.6f * Grain), Point.Char);

    // 📝 The water line is uneven: stain climbs higher inside flutes than on exposed ridges
    const float Stain = EvaluateRamp(Bark.StainElevation * (1.15f + 0.8f * Mottle + 0.35f * Point.Cavity), 0.02f, Elevation);
    Pigment = Blend(Pigment, Bark.StainPigment * (1.0f + 0.25f * Grain), 0.85f * Stain);
    return { std::max(0.002f, Pigment.X), std::max(0.002f, Pigment.Y), std::max(0.002f, Pigment.Z) };
}

uint32_t LimbSurfaceWelder::AppendWoodVertex(uint32_t LimbIndex, const SectionPoint& Point, Axis3D Pigment, float θ, float ArcLength)
{
    SurfaceVertex Entry {};
    Entry.Position  = Point.Position;
    Entry.Albedo    = Pigment;
    Entry.Parameter = { θ / τ - std::floor(θ / τ), ArcLength };
    Entry.Exposure  = 1.0f - 0.62f * Point.Cavity;
    Entry.LimbIndex = LimbIndex;
    return Target.AppendVertex(Entry);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     OPENING PLANNING
//------------------------------------------------------------------------------------------------------------------------

bool LimbSurfaceWelder::MeasurePiercing(uint32_t SupportIndex, uint32_t LateralIndex, PiercedEllipse& Ellipse) const noexcept
{
    const Limb& Lateral       = Network.QueryLimb(LateralIndex);
    const float LateralLength = Network.MeasureLength(LateralIndex);
    const float SupportLength = Network.MeasureLength(SupportIndex);
    const float ProbeStep     = std::max(0.003f, 0.10f * Network.EvaluateSample(SupportIndex, Lateral.SupportArcLength).Radius);

    // 📝 Walk along the lateral until its pith crosses the relief surface of the support
    float  SupportArc = Lateral.SupportArcLength;
    float  ExitArc    = 0.0f;
    float  θ          = 0.0f;
    float  Bark       = 0.0f;
    Axis3D Tangent    = SkywardAxis;
    bool   Pierced    = false;
    for (float ArcLength = ProbeStep; ArcLength < 0.80f * LateralLength; ArcLength += ProbeStep)
    {
        const Axis3D Probe = Network.EvaluateSample(LateralIndex, ArcLength).Position;
        SectionBasis Basis = EvaluateBasis(SupportIndex, SupportArc);
        for (uint32_t Refinement = 0u; Refinement < 2u; ++Refinement)
        {
            SupportArc = std::clamp(SupportArc + EvaluateDot(Probe - Basis.Centre, Basis.Tangent), 0.0f, SupportLength);
            Basis      = EvaluateBasis(SupportIndex, SupportArc);
        }
        const Axis3D Offset = RejectFrom(Probe - Basis.Centre, Basis.Tangent);
        θ                   = std::atan2(EvaluateDot(Offset, Basis.Binormal), EvaluateDot(Offset, Basis.Normal));
        Bark                = EvaluateLength(EvaluateSection(SupportIndex, Basis, SupportArc, θ, 1.0f).Position - Basis.Centre);
        Tangent             = Basis.Tangent;
        if (EvaluateLength(Offset) >= Bark)
        {
            ExitArc = ArcLength;
            Pierced = true;
            break;
        }
    }
    if (!Pierced) return false;

    const LimbSample Exit   = Network.EvaluateSample(LateralIndex, ExitArc);
    const float      Cosine = EvaluateDot(Exit.Heading, Tangent);
    const float      Sine   = std::max(0.36f, std::sqrt(std::max(0.0f, 1.0f - Cosine * Cosine)));
    const float      Collar = CollarSpread * Exit.Radius;
    Ellipse.CentreArc   = SupportArc;
    Ellipse.CentreAngle = θ;
    Ellipse.HalfArc     = Collar * Blend(1.0f, Lateral.SectionAspect, 0.9f) / Sine;
    Ellipse.HalfAngle   = std::asin(std::min(0.90f, Collar / std::max(1.0e-4f, Bark)));
    Ellipse.ExitArc     = ExitArc;
    Ellipse.Radius      = Exit.Radius;
    Ellipse.Clearance   = ExitArc + Exit.Radius * (std::abs(Cosine) / Sine * Blend(1.0f, Lateral.SectionAspect, 0.5f) + 0.50f);
    return Ellipse.Clearance + 2.0f * Exit.Radius < LateralLength;
}

void LimbSurfaceWelder::ScheduleRings(uint32_t LimbIndex, float StartArc)
{
    const Limb& Entry  = Network.QueryLimb(LimbIndex);
    const float Length = Network.MeasureLength(LimbIndex);

    RingArcs.clear();
    float ArcLength = StartArc;
    while (RingArcs.size() < 4096u)
    {
        RingArcs.push_back(ArcLength);
        const float Radius   = EvaluateMeanRadius(LimbIndex, ArcLength);
        const float Refined  = EvaluateRefinement(LimbIndex, ArcLength);
        const float Edge     = τ * Radius / std::max(4.0f, EstimateSections(Radius));
        float       Interval = (std::clamp(1.50f * Edge, 0.044f, 0.058f) + 0.018f * EvaluateRamp(0.008f, 0.003f, Radius)) * Resolution.SpacingScale / Refined;
        if (Entry.Termination == LimbTermination::Rounded) Interval = std::min(Interval, 0.42f * Radius * Resolution.SpacingScale);
        if (ArcLength + 1.45f * Interval >= Length) break;
        ArcLength += Interval;
    }
    RingArcs.push_back(Length);

    if (Entry.Termination == LimbTermination::Rounded)
    {
        // 📝 Refine the dome: ring spacing follows the sine of the closing angle
        const float DomeExtent = std::min(0.5f * Length, 1.25f * Network.ExtractStations(LimbIndex).back().Radius);
        while (RingArcs.size() > 2u && RingArcs.back() > Length - DomeExtent - 0.004f) RingArcs.pop_back();
        for (uint32_t DomeRing = 0u; DomeRing <= 5u; ++DomeRing)
        {
            RingArcs.push_back(Length - DomeExtent * (1.0f - std::sin(0.5f * π * static_cast<float>(DomeRing) / 5.0f)));
        }
    }
}

void LimbSurfaceWelder::PlanOpenings(uint32_t LimbIndex)
{
    Openings.clear();
    const uint32_t RingCount = static_cast<uint32_t>(RingArcs.size());
    RowReserved.assign(RingCount, 0u);

    for (uint32_t Cursor = LateralOffsets[LimbIndex]; Cursor < LateralOffsets[LimbIndex + 1u]; ++Cursor)
    {
        SupportOpening Opening {};
        Opening.LateralIndex = LateralIndices[Cursor];
        JunctionLoop& Junction = Junctions[Opening.LateralIndex];
        if (!MeasurePiercing(LimbIndex, Opening.LateralIndex, Opening.Ellipse))
        {
            Junction.RetiredCondition = true;
            ++Statistics.RetiredLimbs;
            continue;
        }
        Junction.StartArc = 0.72f * Opening.Ellipse.ExitArc; // 📝 Used only if no opening can be placed: the limb then starts inside its support
        Openings.push_back(Opening);
    }
    std::stable_sort(Openings.begin(), Openings.end(), [](const SupportOpening& Left, const SupportOpening& Right)
    {
        return Left.Ellipse.Radius > Right.Ellipse.Radius;
    });

    const auto LocateRing = [&](float ArcLength)
    {
        const auto     Successor = std::lower_bound(RingArcs.begin(), RingArcs.end(), ArcLength);
        const uint32_t Upper     = std::clamp<uint32_t>(static_cast<uint32_t>(Successor - RingArcs.begin()), 1u, RingCount - 1u);
        return ArcLength - RingArcs[Upper - 1u] < RingArcs[Upper] - ArcLength ? Upper - 1u : Upper;
    };
    for (SupportOpening& Opening : Openings)
    {
        Opening.FirstRing = LocateRing(Opening.Ellipse.CentreArc - Opening.Ellipse.HalfArc);
        Opening.FinalRing = LocateRing(Opening.Ellipse.CentreArc + Opening.Ellipse.HalfArc);
        if (Opening.FinalRing <= Opening.FirstRing)
        {
            const auto Successor = std::upper_bound(RingArcs.begin(), RingArcs.end(), Opening.Ellipse.CentreArc);
            Opening.FinalRing    = std::clamp<uint32_t>(static_cast<uint32_t>(Successor - RingArcs.begin()), 1u, RingCount - 1u);
            Opening.FirstRing    = Opening.FinalRing - 1u;
        }
        if (RingCount >= 4u)
        {
            // 📝 Row 0 and the last row carry section transitions and end closures
            const uint32_t RowCount = std::min(Opening.FinalRing - Opening.FirstRing, RingCount - 3u);
            Opening.FirstRing = std::clamp<uint32_t>(Opening.FirstRing, 1u, RingCount - 2u - RowCount);
            Opening.FinalRing = Opening.FirstRing + RowCount;
        }
        for (uint32_t RingIndex = Opening.FirstRing; RingIndex < Opening.FinalRing; ++RingIndex) RowReserved[RingIndex] = 1u;
    }
}

void LimbSurfaceWelder::ScheduleSections(uint32_t LimbIndex, uint32_t InitialSections)
{
    const uint32_t RingCount = static_cast<uint32_t>(RingArcs.size());
    RingSections.assign(RingCount, 0u);
    RingOffsets.assign(RingCount + 1u, 0u);

    const auto Desire = [&](uint32_t RingIndex)
    {
        return ResolveRung(EvaluateRefinement(LimbIndex, RingArcs[RingIndex]) * EstimateSections(EvaluateMeanRadius(LimbIndex, RingArcs[RingIndex])), Resolution.MinimumSections);
    };
    RingSections[0] = InitialSections > 0u ? InitialSections : Desire(0u);
    for (uint32_t RingIndex = 0u; RingIndex + 1u < RingCount; ++RingIndex)
    {
        const uint32_t Present = RingSections[RingIndex];
        uint32_t       Next    = Present;
        if (RowReserved[RingIndex] == 0u)
        {
            const uint32_t Desired = Desire(RingIndex + 1u);
            if (Desired * 20u <= Present * 17u || Desired * 17u >= Present * 20u) Next = Desired;
        }
        RingSections[RingIndex + 1u] = Next;
    }
    for (uint32_t RingIndex = 0u; RingIndex < RingCount; ++RingIndex)
    {
        RingOffsets[RingIndex + 1u] = RingOffsets[RingIndex] + RingSections[RingIndex];
    }
}

void LimbSurfaceWelder::PlaceOpenings()
{
    CornerClaims.assign(RingOffsets.back(), 0u);
    CellVacancy.assign(RingOffsets.back(), 0u);
    const int32_t RingCount = static_cast<int32_t>(RingArcs.size());

    constexpr std::array<int32_t, 9u> RowShifts    {{ 0, 1, -1, 2, -2, 3, -3, 4, -4 }};
    constexpr std::array<int32_t, 5u> ColumnShifts {{ 0, 1, -1, 2, -2 }};
    constexpr std::array<float, 3u>   Contractions {{ 1.0f, 0.66f, 0.40f }};

    std::vector<SupportOpening> Placed;
    Placed.reserve(Openings.size());
    for (SupportOpening Opening : Openings)
    {
        bool Settled = false;
        for (const float Contraction : Contractions)
        {
            const int32_t FullRows = static_cast<int32_t>(Opening.FinalRing - Opening.FirstRing);
            const int32_t RowCount = std::max(1, static_cast<int32_t>(static_cast<float>(FullRows) * Contraction + 0.5f));
            const int32_t RowStart = static_cast<int32_t>(Opening.FirstRing) + (FullRows - RowCount) / 2;
            for (const int32_t RowShift : RowShifts)
            {
                const int32_t FirstRing = RowStart + RowShift;
                const int32_t FinalRing = FirstRing + RowCount;
                if (FirstRing < 1 || FinalRing > RingCount - 2) continue;

                const uint32_t Sections = RingSections[static_cast<std::size_t>(FirstRing)];
                bool           Uniform  = true;
                for (int32_t RingIndex = FirstRing + 1; RingIndex <= FinalRing; ++RingIndex)
                {
                    Uniform = Uniform && RingSections[static_cast<std::size_t>(RingIndex)] == Sections;
                }
                if (!Uniform) continue;

                const float   ColumnAngle = τ / static_cast<float>(Sections);
                const int32_t ColumnCount = std::clamp(static_cast<int32_t>(2.0f * Opening.Ellipse.HalfAngle * Contraction / ColumnAngle + 0.5f), 1, std::max(1, static_cast<int32_t>(Sections) / 2 - 1));
                const int32_t ColumnStart = static_cast<int32_t>(std::lround(Opening.Ellipse.CentreAngle / ColumnAngle - 0.5f * static_cast<float>(ColumnCount)));
                for (const int32_t ColumnShift : ColumnShifts)
                {
                    const uint32_t FirstColumn = static_cast<uint32_t>((ColumnStart + ColumnShift + 4 * static_cast<int32_t>(Sections)) % static_cast<int32_t>(Sections));
                    bool           Vacant      = true;
                    for (int32_t RingIndex = FirstRing; RingIndex <= FinalRing && Vacant; ++RingIndex)
                    {
                        for (int32_t ColumnIndex = 0; ColumnIndex <= ColumnCount && Vacant; ++ColumnIndex)
                        {
                            Vacant = CornerClaims[RingOffsets[static_cast<std::size_t>(RingIndex)] + (FirstColumn + static_cast<uint32_t>(ColumnIndex)) % Sections] == 0u;
                        }
                    }
                    if (!Vacant) continue;

                    Opening.FirstRing   = static_cast<uint32_t>(FirstRing);
                    Opening.FinalRing   = static_cast<uint32_t>(FinalRing);
                    Opening.FirstColumn = FirstColumn;
                    Opening.ColumnCount = static_cast<uint32_t>(ColumnCount);
                    Placed.push_back(Opening);
                    for (int32_t RingIndex = FirstRing; RingIndex <= FinalRing; ++RingIndex)
                    {
                        for (int32_t ColumnIndex = 0; ColumnIndex <= ColumnCount; ++ColumnIndex)
                        {
                            const uint32_t Corner   = RingOffsets[static_cast<std::size_t>(RingIndex)] + (FirstColumn + static_cast<uint32_t>(ColumnIndex)) % Sections;
                            const bool     Boundary = RingIndex == FirstRing || RingIndex == FinalRing || ColumnIndex == 0 || ColumnIndex == ColumnCount;
                            CornerClaims[Corner]    = Boundary ? static_cast<uint32_t>(Placed.size()) : ClaimedInterior;
                            if (RingIndex < FinalRing && ColumnIndex < ColumnCount) CellVacancy[Corner] = 1u;
                        }
                    }
                    Settled = true;
                    break;
                }
                if (Settled) break;
            }
            if (Settled) break;
        }
        if (!Settled) ++Statistics.FreestandingLimbs;
    }
    Openings.swap(Placed);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     RING CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

void LimbSurfaceWelder::ConstructRings(uint32_t LimbIndex)
{
    const uint32_t RingCount    = static_cast<uint32_t>(RingArcs.size());
    const bool     WeldedStart  = !Junctions[LimbIndex].Vertices.empty();
    const float    StartArc     = RingArcs.front();
    RingVertices.assign(RingOffsets.back(), VacantVertex);

    for (uint32_t RingIndex = 0u; RingIndex < RingCount; ++RingIndex)
    {
        const uint32_t     Sections     = RingSections[RingIndex];
        const float        RingArc      = RingArcs[RingIndex];
        const SectionBasis RingBasis    = EvaluateBasis(LimbIndex, RingArc);
        const float        Phase        = RingIndex == 0u ? StartPhase : 0.0f;
        const float        ReliefWeight = WeldedStart ? EvaluateRamp(-0.6f, 3.0f, (RingArc - StartArc) / std::max(0.004f, RingBasis.Radius)) : 1.0f;
        const float        UpperGap     = RingArcs[std::min(RingIndex + 1u, RingCount - 1u)] - RingArc;
        const float        LowerGap     = RingArc - RingArcs[RingIndex > 0u ? RingIndex - 1u : 0u];

        for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
        {
            const uint32_t Corner = RingOffsets[RingIndex] + ColumnIndex;
            const uint32_t Claim  = CornerClaims[Corner];
            if (Claim == ClaimedInterior) continue;

            float θ         = Phase + τ * static_cast<float>(ColumnIndex) / static_cast<float>(Sections);
            float ArcLength = RingArc;
            if (Claim > 0u)
            {
                // 📝 Map the rectangular block boundary onto the pierced ellipse; the clamp prevents folded neighbours
                const SupportOpening& Opening = Openings[Claim - 1u];
                const float ColumnOffset = static_cast<float>((ColumnIndex + Sections - Opening.FirstColumn) % Sections);
                const float Across       = 2.0f * ColumnOffset / static_cast<float>(Opening.ColumnCount) - 1.0f;
                const float Along        = 2.0f * static_cast<float>(RingIndex - Opening.FirstRing) / static_cast<float>(Opening.FinalRing - Opening.FirstRing) - 1.0f;
                const float DiscAcross   = Across * std::sqrt(1.0f - 0.5f * Along * Along);
                const float DiscAlong    = Along * std::sqrt(1.0f - 0.5f * Across * Across);
                const float AngleLimit   = 0.46f * τ / static_cast<float>(Sections);
                θ         += std::clamp(WrapAngle(Opening.Ellipse.CentreAngle + DiscAcross * Opening.Ellipse.HalfAngle - θ), -AngleLimit, AngleLimit);
                ArcLength += std::clamp(Opening.Ellipse.CentreArc + DiscAlong * Opening.Ellipse.HalfArc - RingArc, -0.46f * LowerGap, 0.46f * UpperGap);
            }

            const SectionBasis Basis = Claim > 0u ? EvaluateBasis(LimbIndex, ArcLength) : RingBasis;
            SectionPoint       Point = EvaluateSection(LimbIndex, Basis, ArcLength, θ, ReliefWeight);

            // 📝 Bark swells toward every opening, forming the branch collar on the support side
            float Swelling = 0.0f;
            for (const SupportOpening& Opening : Openings)
            {
                const float Along = std::abs(ArcLength - Opening.Ellipse.CentreArc) / Opening.Ellipse.HalfArc;
                if (Along > 2.1f) continue;
                const float Across = WrapAngle(θ - Opening.Ellipse.CentreAngle) / Opening.Ellipse.HalfAngle;
                Swelling = std::max(Swelling, CollarSwelling * Opening.Ellipse.Radius * EvaluateRamp(2.1f, 1.0f, std::sqrt(Along * Along + Across * Across)));
            }
            if (Swelling > 0.0f)
            {
                Point.Position = Point.Position + NormalizeAxis(Point.Position - Basis.Centre, Basis.Normal) * Swelling;
            }
            RingVertices[Corner] = AppendWoodVertex(LimbIndex, Point, EvaluatePigment(LimbIndex, Point, Basis.Radius), θ, ArcLength);
        }
    }
}

void LimbSurfaceWelder::ConstructCollar(uint32_t LimbIndex)
{
    const std::vector<uint32_t>& Loop      = Junctions[LimbIndex].Vertices;
    const uint32_t               LoopCount = static_cast<uint32_t>(Loop.size());
    const SectionBasis           Basis     = EvaluateBasis(LimbIndex, RingArcs.front());

    // 📝 Fit the rotation of ring 0 to the loop so the collar does not wring
    float CosineSum = 0.0f;
    float SineSum   = 0.0f;
    Axis3D Centroid {};
    for (uint32_t ColumnIndex = 0u; ColumnIndex < LoopCount; ++ColumnIndex)
    {
        const Axis3D Position = Target.Vertices[Loop[ColumnIndex]].Position;
        const Axis3D Offset   = Position - Basis.Centre;
        const float  Mismatch = std::atan2(EvaluateDot(Offset, Basis.Binormal), EvaluateDot(Offset, Basis.Normal)) - τ * static_cast<float>(ColumnIndex) / static_cast<float>(LoopCount);
        CosineSum += std::cos(Mismatch);
        SineSum   += std::sin(Mismatch);
        Centroid   = Centroid + Position * (1.0f / static_cast<float>(LoopCount));
    }
    StartPhase = std::atan2(SineSum, CosineSum);

    const float    Refinement = Resolution.SectionScale;
    const uint32_t CollarRows = static_cast<uint32_t>((Basis.Radius > 0.050f ? 4.0f : (Basis.Radius > 0.016f ? 3.0f : (Basis.Radius > 0.007f ? 2.0f : 1.0f))) * Refinement + 0.5f);

    std::vector<Axis3D>   Finish(LoopCount);
    std::vector<Axis3D>   FinishPigment(LoopCount);
    std::vector<uint32_t> Preceding = Loop;
    std::vector<uint32_t> Present(LoopCount);
    for (uint32_t ColumnIndex = 0u; ColumnIndex < LoopCount; ++ColumnIndex)
    {
        const float        θ     = StartPhase + τ * static_cast<float>(ColumnIndex) / static_cast<float>(LoopCount);
        const SectionPoint Point = EvaluateSection(LimbIndex, Basis, RingArcs.front(), θ, 0.0f);
        Finish[ColumnIndex]        = Point.Position;
        FinishPigment[ColumnIndex] = EvaluatePigment(LimbIndex, Point, Basis.Radius);
    }

    const auto StitchRow = [&](const std::vector<uint32_t>& Lower, const std::vector<uint32_t>& Upper)
    {
        for (uint32_t ColumnIndex = 0u; ColumnIndex < LoopCount; ++ColumnIndex)
        {
            const uint32_t Successor = (ColumnIndex + 1u) % LoopCount;
            Target.AppendQuad(Lower[ColumnIndex], Lower[Successor], Upper[Successor], Upper[ColumnIndex]);
        }
    };
    for (uint32_t RowIndex = 1u; RowIndex <= CollarRows; ++RowIndex)
    {
        const float Weight = static_cast<float>(RowIndex) / static_cast<float>(CollarRows + 1u);
        const float Square = Weight * Weight;
        const float Cube   = Square * Weight;
        for (uint32_t ColumnIndex = 0u; ColumnIndex < LoopCount; ++ColumnIndex)
        {
            // 📝 Cubic fillet: leaves the bark along its surface toward the opening centre, arrives along the lateral
            const SurfaceVertex Origin      = Target.Vertices[Loop[ColumnIndex]];
            const Axis3D        Chord       = Finish[ColumnIndex] - Origin.Position;
            const float         Rise        = std::max(0.0f, EvaluateDot(Chord, Basis.Tangent));
            const float         Run         = EvaluateLength(RejectFrom(Chord, Basis.Tangent));
            const Axis3D        Inward      = NormalizeAxis(Centroid - Origin.Position, Basis.Tangent);
            const Axis3D        Departure   = Inward * (1.25f * Run) + Basis.Tangent * (0.30f * Rise);
            const Axis3D        Arrival     = Basis.Tangent * (1.30f * Rise + 0.15f * Run);

            SectionPoint Point {};
            Point.Position = Origin.Position          * (2.0f * Cube - 3.0f * Square + 1.0f)
                           + Departure                * (Cube - 2.0f * Square + Weight)
                           + Finish[ColumnIndex]      * (3.0f * Square - 2.0f * Cube)
                           + Arrival                  * (Cube - Square);
            const float θ  = StartPhase + τ * static_cast<float>(ColumnIndex) / static_cast<float>(LoopCount);
            Present[ColumnIndex] = AppendWoodVertex(LimbIndex, Point, Blend(Origin.Albedo, FinishPigment[ColumnIndex], EvaluateRamp(0.0f, 1.0f, Weight)), θ, RingArcs.front() * Weight);
            Target.Vertices[Present[ColumnIndex]].Exposure = Blend(Origin.Exposure, 1.0f, Weight);
        }
        StitchRow(Preceding, Present);
        Preceding.swap(Present);
    }

    // 📝 Ring 0 itself is created by ConstructRings; remember the last collar row as the seam to close afterwards
    Junctions[LimbIndex].Vertices = std::move(Preceding);
}

void LimbSurfaceWelder::ZipRings(uint32_t LowerRing, uint32_t UpperRing)
{
    const uint32_t LowerCount = RingSections[LowerRing];
    const uint32_t UpperCount = RingSections[UpperRing];
    const float    LowerPhase = LowerRing == 0u ? StartPhase : 0.0f;
    const float    LowerPitch = τ / static_cast<float>(LowerCount);
    const float    UpperPitch = τ / static_cast<float>(UpperCount);

    // 📝 Advance whichever side has the nearer next vertex; the result is an even band of triangles between unequal rings
    const float   Alignment   = LowerPhase / UpperPitch;
    const int32_t UpperStart  = static_cast<int32_t>(std::lround(Alignment));
    const float   Mismatch    = static_cast<float>(UpperStart) * UpperPitch - LowerPhase;
    const auto    UpperVertex = [&](uint32_t Advance)
    {
        const int32_t Wrapped = (UpperStart + static_cast<int32_t>(Advance)) % static_cast<int32_t>(UpperCount);
        return QueryRingVertex(UpperRing, static_cast<uint32_t>(Wrapped < 0 ? Wrapped + static_cast<int32_t>(UpperCount) : Wrapped));
    };

    uint32_t LowerCursor = 0u;
    uint32_t UpperCursor = 0u;
    while (LowerCursor < LowerCount || UpperCursor < UpperCount)
    {
        const float LowerNext = static_cast<float>(LowerCursor + 1u) * LowerPitch;
        const float UpperNext = static_cast<float>(UpperCursor + 1u) * UpperPitch + Mismatch;
        if (LowerCount == UpperCount)
        {
            Target.AppendQuad(QueryRingVertex(LowerRing, LowerCursor), QueryRingVertex(LowerRing, LowerCursor + 1u), UpperVertex(UpperCursor + 1u), UpperVertex(UpperCursor));
            ++LowerCursor;
            ++UpperCursor;
        }
        else if (UpperCursor >= UpperCount || (LowerCursor < LowerCount && LowerNext <= UpperNext))
        {
            Target.AppendTriangle(QueryRingVertex(LowerRing, LowerCursor), QueryRingVertex(LowerRing, LowerCursor + 1u), UpperVertex(UpperCursor));
            ++LowerCursor;
        }
        else
        {
            Target.AppendTriangle(QueryRingVertex(LowerRing, LowerCursor), UpperVertex(UpperCursor + 1u), UpperVertex(UpperCursor));
            ++UpperCursor;
        }
    }
}

void LimbSurfaceWelder::BridgeRings()
{
    for (uint32_t RingIndex = 0u; RingIndex + 1u < static_cast<uint32_t>(RingArcs.size()); ++RingIndex)
    {
        const uint32_t Sections = RingSections[RingIndex];
        if (Sections != RingSections[RingIndex + 1u] || (RingIndex == 0u && StartPhase != 0.0f))
        {
            ZipRings(RingIndex, RingIndex + 1u);
            continue;
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
        {
            if (CellVacancy[RingOffsets[RingIndex] + ColumnIndex] != 0u) continue;
            Target.AppendQuad(
                QueryRingVertex(RingIndex, ColumnIndex),
                QueryRingVertex(RingIndex, ColumnIndex + 1u),
                QueryRingVertex(RingIndex + 1u, ColumnIndex + 1u),
                QueryRingVertex(RingIndex + 1u, ColumnIndex));
        }
    }
}

void LimbSurfaceWelder::ReleaseOpenings()
{
    for (const SupportOpening& Opening : Openings)
    {
        JunctionLoop& Junction = Junctions[Opening.LateralIndex];
        Junction.StartArc      = Opening.Ellipse.Clearance;
        Junction.Vertices.clear();
        const uint32_t RowCount = Opening.FinalRing - Opening.FirstRing;

        // 📝 Lower edge, right edge, upper edge, left edge: counter-clockwise seen from outside the support
        for (uint32_t Step = 0u; Step < Opening.ColumnCount; ++Step) Junction.Vertices.push_back(QueryRingVertex(Opening.FirstRing, Opening.FirstColumn + Step));
        for (uint32_t Step = 0u; Step < RowCount; ++Step) Junction.Vertices.push_back(QueryRingVertex(Opening.FirstRing + Step, Opening.FirstColumn + Opening.ColumnCount));
        for (uint32_t Step = 0u; Step < Opening.ColumnCount; ++Step) Junction.Vertices.push_back(QueryRingVertex(Opening.FinalRing, Opening.FirstColumn + Opening.ColumnCount - Step));
        for (uint32_t Step = 0u; Step < RowCount; ++Step) Junction.Vertices.push_back(QueryRingVertex(Opening.FinalRing - Step, Opening.FirstColumn));
        ++Statistics.WeldedJunctions;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       END CLOSURES
//------------------------------------------------------------------------------------------------------------------------

void LimbSurfaceWelder::CloseProximalEnd(uint32_t LimbIndex)
{
    const SectionBasis Basis    = EvaluateBasis(LimbIndex, RingArcs.front());
    const uint32_t     Sections = RingSections.front();
    SectionPoint       Point    {};
    Point.Position = Basis.Centre - Basis.Tangent * (0.12f * Basis.Radius);
    const uint32_t Centre = AppendWoodVertex(LimbIndex, Point, Site.Species.BarkPigment.StainPigment, 0.0f, RingArcs.front());
    for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
    {
        Target.AppendTriangle(Centre, QueryRingVertex(0u, ColumnIndex + 1u), QueryRingVertex(0u, ColumnIndex));
    }
}

void LimbSurfaceWelder::CloseDistalEnd(uint32_t LimbIndex)
{
    const Limb&        Entry     = Network.QueryLimb(LimbIndex);
    const uint32_t     LastRing  = static_cast<uint32_t>(RingArcs.size()) - 1u;
    const uint32_t     Sections  = RingSections[LastRing];
    const float        Length    = RingArcs[LastRing];
    const SectionBasis Basis     = EvaluateBasis(LimbIndex, Length);

    std::vector<uint32_t> Rim(Sections);
    for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex) Rim[ColumnIndex] = QueryRingVertex(LastRing, ColumnIndex);
    const auto StitchInward = [&](const std::vector<uint32_t>& Outer, const std::vector<uint32_t>& Inner)
    {
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
        {
            const uint32_t Successor = (ColumnIndex + 1u) % Sections;
            Target.AppendQuad(Outer[ColumnIndex], Outer[Successor], Inner[Successor], Inner[ColumnIndex]);
        }
    };

    float  CentreLift    = 0.55f * Basis.Radius;
    Axis3D CentrePigment = Target.Vertices[Rim.front()].Albedo;
    if (Entry.Termination == LimbTermination::Snapped || Entry.Termination == LimbTermination::Hollow)
    {
        // 📝 Splinters: pull the rim up into uneven tongues, then step inward over torn wood
        GrowthRandom       Random  = GrowthRandom(Entry.StreamSalt).Derive(0x5911ull);
        const uint32_t     Seed    = Random.NextBits();
        std::vector<float> Tongues(Sections);
        for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
        {
            const float θ     = τ * static_cast<float>(ColumnIndex) / static_cast<float>(Sections);
            const float Broad = 0.5f + 0.75f * EvaluateLatticeNoise({ std::cos(θ) * 1.3f, std::sin(θ) * 1.3f, 0.5f }, Seed);
            const float Sharp = std::abs(EvaluateLatticeNoise({ std::cos(θ) * 5.5f, std::sin(θ) * 5.5f, 2.5f }, Seed));
            Tongues[ColumnIndex] = Basis.Radius * (1.5f * Saturate(Broad) * Saturate(Broad) + 2.1f * Sharp * Random.NextBetween(0.5f, 1.2f));
            Target.Vertices[Rim[ColumnIndex]].Position = Target.Vertices[Rim[ColumnIndex]].Position + Basis.Tangent * Tongues[ColumnIndex];
        }

        const auto AppendInnerRing = [&](float RadiusShare, float TongueShare, float Sink, float Darkening)
        {
            std::vector<uint32_t> Inner(Sections);
            for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
            {
                const Axis3D Outer  = Target.Vertices[QueryRingVertex(LastRing, ColumnIndex)].Position - Basis.Tangent * Tongues[ColumnIndex];
                const float  Ragged = Random.NextBetween(-0.10f, 0.10f);
                SectionPoint Point  {};
                Point.Position = Basis.Centre + (Outer - Basis.Centre) * (RadiusShare * (1.0f + Ragged))
                               + Basis.Tangent * (TongueShare * Tongues[ColumnIndex] - Sink * Basis.Radius * (1.0f + Ragged));
                const float  θ       = τ * static_cast<float>(ColumnIndex) / static_cast<float>(Sections);
                const Axis3D Pigment = Site.Species.BarkPigment.SapwoodPigment * (Darkening * Random.NextBetween(0.8f, 1.15f));
                Inner[ColumnIndex]   = AppendWoodVertex(LimbIndex, Point, Pigment, θ, Length + RadiusShare);
                Target.Vertices[Inner[ColumnIndex]].Exposure = Darkening;
            }
            return Inner;
        };

        std::vector<uint32_t> Torn = AppendInnerRing(0.80f, 0.72f, 0.05f, 0.95f);
        StitchInward(Rim, Torn);
        Rim.swap(Torn);
        if (Entry.Termination == LimbTermination::Hollow)
        {
            constexpr std::array<std::array<float, 3u>, 4u> CavityRings {{ {{ 0.72f, 0.80f, 0.62f }}, {{ 0.68f, 1.9f, 0.38f }}, {{ 0.60f, 3.2f, 0.20f }}, {{ 0.38f, 4.2f, 0.10f }} }};
            for (const std::array<float, 3u>& Cavity : CavityRings)
            {
                std::vector<uint32_t> Inner = AppendInnerRing(Cavity[0], 0.0f, Cavity[1], Cavity[2]);
                StitchInward(Rim, Inner);
                Rim.swap(Inner);
            }
            CentreLift    = -4.4f * Basis.Radius;
            CentrePigment = Site.Species.BarkPigment.SapwoodPigment * 0.10f;
        }
        else
        {
            std::vector<uint32_t> Inner = AppendInnerRing(0.45f, 0.95f, 0.22f, 0.80f);
            StitchInward(Rim, Inner);
            Rim.swap(Inner);
            CentreLift    = 0.35f * Basis.Radius;
            CentrePigment = Site.Species.BarkPigment.SapwoodPigment * 0.75f;
        }
    }
    else if (Entry.Termination == LimbTermination::Rounded)
    {
        CentreLift = 0.02f * Basis.Radius;
    }

    SectionPoint Tip {};
    Tip.Position = Basis.Centre + Basis.Tangent * CentreLift;
    const uint32_t Centre = AppendWoodVertex(LimbIndex, Tip, CentrePigment, 0.0f, Length);
    for (uint32_t ColumnIndex = 0u; ColumnIndex < Sections; ++ColumnIndex)
    {
        Target.AppendTriangle(Rim[ColumnIndex], Rim[(ColumnIndex + 1u) % Sections], Centre);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void LimbSurfaceWelder::WeldLimb(uint32_t LimbIndex)
{
    const Limb& Entry = Network.QueryLimb(LimbIndex);
    if (Entry.SupportIndex != AbsoluteBoundaryIndex && Junctions[Entry.SupportIndex].RetiredCondition && !Junctions[LimbIndex].RetiredCondition)
    {
        Junctions[LimbIndex].RetiredCondition = true;
        ++Statistics.RetiredLimbs;
    }
    if (Junctions[LimbIndex].RetiredCondition) return;

    ScheduleRings(LimbIndex, Junctions[LimbIndex].StartArc);
    PlanOpenings(LimbIndex);
    ScheduleSections(LimbIndex, static_cast<uint32_t>(Junctions[LimbIndex].Vertices.size()));
    PlaceOpenings();

    const bool WeldedStart = !Junctions[LimbIndex].Vertices.empty();
    StartPhase             = 0.0f;
    if (WeldedStart) ConstructCollar(LimbIndex);
    ConstructRings(LimbIndex);
    if (WeldedStart)
    {
        const std::vector<uint32_t>& Seam = Junctions[LimbIndex].Vertices;
        for (uint32_t ColumnIndex = 0u; ColumnIndex < static_cast<uint32_t>(Seam.size()); ++ColumnIndex)
        {
            Target.AppendQuad(Seam[ColumnIndex], Seam[(ColumnIndex + 1u) % Seam.size()], QueryRingVertex(0u, ColumnIndex + 1u), QueryRingVertex(0u, ColumnIndex));
        }
    }
    else
    {
        if (Entry.SupportIndex == AbsoluteBoundaryIndex && LimbIndex > 0u) ++Statistics.FreestandingLimbs;
        CloseProximalEnd(LimbIndex);
    }
    BridgeRings();
    ReleaseOpenings();
    CloseDistalEnd(LimbIndex);
}

WeldStatistics LimbSurfaceWelder::WeldNetwork()
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Target.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Target.Faces.size());
    for (uint32_t LimbIndex = 0u; LimbIndex < Network.QueryLimbCount(); ++LimbIndex) WeldLimb(LimbIndex);
    Target.EvaluateNormals(FirstVertex, FirstFace);
    return Statistics;
}

} // namespace Frontier::GeometrySpace::Arboreal
