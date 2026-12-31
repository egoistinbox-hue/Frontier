/*============================================================================================================================================
                                                             VASCULARSOLVER.CPP
============================================================================================================================================*/
// 🧩 Distal-to-proximal pipe accumulation, species girth fit and prescribed root tapers

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/VascularSolver.h"

#include <algorithm>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] bool PipeFedCondition(const Limb& Entry) noexcept
{
    return Entry.Category == LimbCategory::Bole || Entry.Category == LimbCategory::Bough || Entry.Category == LimbCategory::Twig;
}

// Taper a limb whose proximal radius is prescribed (roots, pneumatophores) instead of solved.
void ShapePrescribedLimb(const Limb& Entry, std::span<LimbStation> Region) noexcept
{
    const float Length = Region.back().ArcLength;
    for (LimbStation& Station : Region)
    {
        const float Fraction = Station.ArcLength / Length;
        if (Entry.Category == LimbCategory::Pneumatophore)
        {
            // 📝 Knees flare into the ground, stay stout, then close in the dome added by the welder
            const float Flare = 0.55f * std::exp(-6.5f * Fraction);
            Station.Radius    = Entry.PrescribedRadius * (Blend(0.92f, 0.46f, EvaluateRamp(0.0f, 1.0f, Fraction)) + Flare);
            continue;
        }
        Station.Radius = Blend(Entry.TipRadius, Entry.PrescribedRadius, std::pow(std::max(0.0f, 1.0f - Fraction), Entry.TaperExponent));
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void SolveLimbRadii(GrowthSite& Site)
{
    LimbNetwork&           Limbs     = Site.Limbs;
    const VascularProfile& Vascular  = Site.Species.Vascular;
    const uint32_t         LimbCount = Limbs.QueryLimbCount();
    const float            n         = Vascular.PipeExponent;

    std::vector<uint32_t> Offsets;
    std::vector<uint32_t> Laterals;
    Limbs.CollectLaterals(Offsets, Laterals);

    // ① Accumulate pipe area r^n from the tips inward, in units of one terminal shoot
    std::vector<float> ProximalArea(LimbCount, 0.0f);
    for (uint32_t LimbIndex = LimbCount; LimbIndex-- > 0u;)
    {
        const Limb&                  Entry  = Limbs.QueryLimb(LimbIndex);
        const std::span<LimbStation> Region = Limbs.ExtractStations(LimbIndex);
        if (!PipeFedCondition(Entry))
        {
            ShapePrescribedLimb(Entry, Region);
            continue;
        }

        float TipArea = 1.0f;
        if (Entry.Termination != LimbTermination::Tapered)
        {
            // 📝 A snapped limb once fed a crown; keep the girth it had when it broke
            TipArea = std::pow(std::max(1.0f, Entry.TipRadius / Vascular.TwigRadius), n);
        }
        for (std::size_t StationIndex = Region.size(); StationIndex-- > 0u;)
        {
            const float Distal = Region.back().ArcLength - Region[StationIndex].ArcLength;
            Region[StationIndex].Radius = TipArea + Distal * Vascular.ShootsPerMetre;
        }
        for (uint32_t Cursor = Offsets[LimbIndex]; Cursor < Offsets[LimbIndex + 1u]; ++Cursor)
        {
            const Limb& Lateral = Limbs.QueryLimb(Laterals[Cursor]);
            if (!PipeFedCondition(Lateral)) continue;
            for (LimbStation& Station : Region)
            {
                if (Station.ArcLength > Lateral.SupportArcLength + 0.02f) break;
                Station.Radius += ProximalArea[Laterals[Cursor]];
            }
        }
        ProximalArea[LimbIndex] = Region.front().Radius;
    }

    // ② Convert area to radius. One exponent per bole remaps [shoot … bole] so the foot matches the species girth exactly
    std::vector<float> Exponents(LimbCount, 1.0f);
    for (uint32_t LimbIndex = 0u; LimbIndex < LimbCount; ++LimbIndex)
    {
        const Limb& Entry = Limbs.QueryLimb(LimbIndex);
        if (!PipeFedCondition(Entry)) continue;

        const std::span<LimbStation> Region = Limbs.ExtractStations(LimbIndex);
        if (Entry.SupportIndex == AbsoluteBoundaryIndex)
        {
            const float Sought = std::max(1.5f, Entry.PrescribedRadius / Vascular.TwigRadius);
            const float Solved = std::max(1.5f, std::pow(Region.front().Radius, 1.0f / n));
            Exponents[LimbIndex] = std::clamp(std::log(Sought) / std::log(Solved), 0.6f, 2.6f);
        }
        else
        {
            Exponents[LimbIndex] = Exponents[Entry.SupportIndex];
        }

        const float Length = Region.back().ArcLength;
        for (LimbStation& Station : Region)
        {
            const float Relative = std::pow(std::max(1.0f, Station.Radius), Exponents[LimbIndex] / n);
            Station.Radius       = Vascular.TwigRadius * Relative;
            if (Entry.Category == LimbCategory::Bole && Entry.Termination == LimbTermination::Tapered)
            {
                Station.Radius *= 1.0f - Vascular.BoleTaper * Station.ArcLength / Length;
            }
        }

        // ③ Smooth the steps left by lateral insertions; wood grows over them within a few years
        for (uint32_t SweepIndex = 0u; SweepIndex < 2u && Region.size() > 4u; ++SweepIndex)
        {
            float Preceding = Region.front().Radius;
            for (std::size_t StationIndex = 1u; StationIndex + 1u < Region.size(); ++StationIndex)
            {
                const float Smoothed = 0.25f * Preceding + 0.5f * Region[StationIndex].Radius + 0.25f * Region[StationIndex + 1u].Radius;
                Preceding            = Region[StationIndex].Radius;
                Region[StationIndex].Radius = Smoothed;
            }
        }
    }

    // ④ Raise limbs that could not carry their own length, then hand the added girth on to whatever bears them
    for (uint32_t LimbIndex = LimbCount; LimbIndex-- > 0u;)
    {
        const Limb& Entry = Limbs.QueryLimb(LimbIndex);
        if (!PipeFedCondition(Entry)) continue;

        const std::span<LimbStation> Region = Limbs.ExtractStations(LimbIndex);
        const float                  Length = Region.back().ArcLength;
        if (Entry.Category != LimbCategory::Twig)
        {
            const float Safety = Entry.Category == LimbCategory::Bole ? Vascular.StemSafety : Vascular.LimbSafety;
            for (LimbStation& Station : Region)
            {
                Station.Radius = std::max(Station.Radius, EvaluateSelfSupportingRadius(Length - Station.ArcLength, Safety));
            }
        }
        for (uint32_t Cursor = Offsets[LimbIndex]; Cursor < Offsets[LimbIndex + 1u]; ++Cursor)
        {
            const Limb& Lateral = Limbs.QueryLimb(Laterals[Cursor]);
            if (!PipeFedCondition(Lateral) && Lateral.Category != LimbCategory::AerialRoot) continue;
            const float Sought = Limbs.ExtractStations(Laterals[Cursor]).front().Radius / LateralRadiusCeiling;
            for (LimbStation& Station : Region)
            {
                // 📝 The first station past the insertion is raised too, so interpolation at the joint cannot dip below Sought
                Station.Radius = std::max(Station.Radius, Sought);
                if (Station.ArcLength > Lateral.SupportArcLength) break;
            }
        }
    }

    // ⑤ Keep every lateral slimmer than its support. Supports precede laterals, so one forward sweep settles the network
    for (uint32_t LimbIndex = 0u; LimbIndex < LimbCount; ++LimbIndex)
    {
        const Limb& Entry = Limbs.QueryLimb(LimbIndex);
        if (Entry.SupportIndex == AbsoluteBoundaryIndex) continue;

        const std::span<LimbStation> Region   = Limbs.ExtractStations(LimbIndex);
        const float                  Ceiling  = LateralRadiusCeiling * Limbs.EvaluateSample(Entry.SupportIndex, Entry.SupportArcLength).Radius;
        const float                  Proximal = Region.front().Radius;
        if (Proximal <= Ceiling) continue;

        const float Reduction = Ceiling / Proximal;
        const float Length    = Region.back().ArcLength;
        for (LimbStation& Station : Region)
        {
            Station.Radius = std::max(0.0012f, Station.Radius * Blend(Reduction, 1.0f, 0.6f * Station.ArcLength / Length));
        }
    }
}

} // namespace Frontier::GeometrySpace::Arboreal
