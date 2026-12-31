/*============================================================================================================================================
                                                             LIMBNETWORK.CPP
============================================================================================================================================*/
// 🧩 Limb storage, arc-length measurement and cubic pith interpolation

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/LimbNetwork.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

uint32_t LimbNetwork::AppendLimb(Limb Descriptor, std::span<const Axis3D> Path)
{
    const uint32_t LimbIndex = static_cast<uint32_t>(Limbs.size());
    Descriptor.FirstStation  = static_cast<uint32_t>(Stations.size());
    Descriptor.StationCount  = static_cast<uint32_t>(Path.size());

    float ArcLength = 0.0f;
    for (std::size_t PointIndex = 0u; PointIndex < Path.size(); ++PointIndex)
    {
        if (PointIndex > 0u)
        {
            ArcLength += std::max(1.0e-5f, Mathematics::EvaluateDistance(Path[PointIndex - 1u], Path[PointIndex]));
        }
        Stations.push_back({ Path[PointIndex], ArcLength, 0.0f });
    }
    Limbs.push_back(Descriptor);
    return LimbIndex;
}

std::span<const LimbStation> LimbNetwork::ExtractStations(uint32_t LimbIndex) const noexcept
{
    const Limb& Entry = Limbs[LimbIndex];
    return { Stations.data() + Entry.FirstStation, Entry.StationCount };
}

std::span<LimbStation> LimbNetwork::ExtractStations(uint32_t LimbIndex) noexcept
{
    const Limb& Entry = Limbs[LimbIndex];
    return { Stations.data() + Entry.FirstStation, Entry.StationCount };
}

float LimbNetwork::MeasureLength(uint32_t LimbIndex) const noexcept
{
    return ExtractStations(LimbIndex).back().ArcLength;
}

LimbSample LimbNetwork::EvaluateSample(uint32_t LimbIndex, float ArcLength) const noexcept
{
    const std::span<const LimbStation> Region = ExtractStations(LimbIndex);
    const std::size_t                  Last   = Region.size() - 1u;
    ArcLength = std::clamp(ArcLength, 0.0f, Region[Last].ArcLength);

    const auto Successor = std::upper_bound(
        Region.begin(),
        Region.end(),
        ArcLength,
        [](float Sought, const LimbStation& Station) { return Sought < Station.ArcLength; });
    const std::size_t Upper = std::clamp<std::size_t>(static_cast<std::size_t>(Successor - Region.begin()), 1u, Last);
    const std::size_t Lower = Upper - 1u;

    const auto EvaluateTangent = [&](std::size_t StationIndex)
    {
        const LimbStation& Before = Region[StationIndex > 0u ? StationIndex - 1u : 0u];
        const LimbStation& After  = Region[std::min(StationIndex + 1u, Last)];
        return (After.Position - Before.Position) * (1.0f / std::max(1.0e-6f, After.ArcLength - Before.ArcLength));
    };

    const float  Span          = Region[Upper].ArcLength - Region[Lower].ArcLength;
    const float  Fraction      = Span > 1.0e-6f ? (ArcLength - Region[Lower].ArcLength) / Span : 0.0f;
    const float  Square        = Fraction * Fraction;
    const float  Cube          = Square * Fraction;
    const Axis3D StartTangent  = EvaluateTangent(Lower) * Span;
    const Axis3D FinishTangent = EvaluateTangent(Upper) * Span;

    LimbSample Sample {};
    Sample.Position = Region[Lower].Position * (2.0f * Cube - 3.0f * Square + 1.0f)
                    + StartTangent           * (Cube - 2.0f * Square + Fraction)
                    + Region[Upper].Position * (3.0f * Square - 2.0f * Cube)
                    + FinishTangent          * (Cube - Square);
    const Axis3D Derivative = (Region[Upper].Position - Region[Lower].Position) * (6.0f * Fraction - 6.0f * Square)
                            + StartTangent  * (3.0f * Square - 4.0f * Fraction + 1.0f)
                            + FinishTangent * (3.0f * Square - 2.0f * Fraction);
    Sample.Heading  = NormalizeAxis(Derivative, SkywardAxis);
    Sample.Radius   = Blend(Region[Lower].Radius, Region[Upper].Radius, Fraction);
    return Sample;
}

void LimbNetwork::CollectLaterals(std::vector<uint32_t>& Offsets, std::vector<uint32_t>& Laterals) const
{
    Offsets.assign(Limbs.size() + 1u, 0u);
    for (const Limb& Entry : Limbs)
    {
        if (Entry.SupportIndex != AbsoluteBoundaryIndex) ++Offsets[Entry.SupportIndex + 1u];
    }
    for (std::size_t LimbIndex = 0u; LimbIndex < Limbs.size(); ++LimbIndex)
    {
        Offsets[LimbIndex + 1u] += Offsets[LimbIndex];
    }

    Laterals.assign(Offsets.back(), 0u);
    std::vector<uint32_t> Cursor(Offsets.begin(), Offsets.end() - 1);
    for (uint32_t LimbIndex = 0u; LimbIndex < static_cast<uint32_t>(Limbs.size()); ++LimbIndex)
    {
        const uint32_t SupportIndex = Limbs[LimbIndex].SupportIndex;
        if (SupportIndex != AbsoluteBoundaryIndex) Laterals[Cursor[SupportIndex]++] = LimbIndex;
    }
}

} // namespace Frontier::GeometrySpace::Arboreal
