/*============================================================================================================================================
                                                              GROWTHSITE.CPP
============================================================================================================================================*/
// 🧩 Occupancy lattice, crown irregularity and the step-wise limb tracer

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] uint64_t PackLatticeKey(int32_t X, int32_t Y, int32_t Z) noexcept
{
    constexpr uint64_t Mask = 0x1FFFFFull; // [-] - 21 bits per lattice coordinate
    return (static_cast<uint64_t>(static_cast<uint32_t>(X)) & Mask)
         | ((static_cast<uint64_t>(static_cast<uint32_t>(Y)) & Mask) << 21u)
         | ((static_cast<uint64_t>(static_cast<uint32_t>(Z)) & Mask) << 42u);
}

// Interpolate the three lift rates with a parabola through proximal, medial and distal positions.
[[nodiscard]] float EvaluateLift(const TropismProfile& Tropism, float Fraction) noexcept
{
    const float Remainder = 1.0f - Fraction;
    return Tropism.ProximalLift * Remainder * (1.0f - 2.0f * Fraction)
         + Tropism.MedialLift   * 4.0f * Fraction * Remainder
         + Tropism.DistalLift   * Fraction * (2.0f * Fraction - 1.0f);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     CROWDING FIELD
//------------------------------------------------------------------------------------------------------------------------

void CrowdingField::Deposit(Axis3D Position, float Weight)
{
    OccupiedCell& Cell = Cells[PackLatticeKey(
        static_cast<int32_t>(std::floor(Position.X / CellExtent)),
        static_cast<int32_t>(std::floor(Position.Y / CellExtent)),
        static_cast<int32_t>(std::floor(Position.Z / CellExtent)))];
    Cell.WeightedPosition = Cell.WeightedPosition + Position * Weight;
    Cell.Weight          += Weight;
}

Axis3D CrowdingField::EvaluateRepulsion(Axis3D Position) const noexcept
{
    const int32_t CellX = static_cast<int32_t>(std::floor(Position.X / CellExtent));
    const int32_t CellY = static_cast<int32_t>(std::floor(Position.Y / CellExtent));
    const int32_t CellZ = static_cast<int32_t>(std::floor(Position.Z / CellExtent));

    Axis3D Accumulated {};
    for (int32_t OffsetZ = -1; OffsetZ <= 1; ++OffsetZ)
    {
        for (int32_t OffsetY = -1; OffsetY <= 1; ++OffsetY)
        {
            for (int32_t OffsetX = -1; OffsetX <= 1; ++OffsetX)
            {
                const auto Occupied = Cells.find(PackLatticeKey(CellX + OffsetX, CellY + OffsetY, CellZ + OffsetZ));
                if (Occupied == Cells.end()) continue;
                const Axis3D Away            = Position - Occupied->second.WeightedPosition * (1.0f / Occupied->second.Weight);
                const float  DistanceSquared = EvaluateLengthSquared(Away) + 0.04f;
                Accumulated                  = Accumulated + Away * (std::min(Occupied->second.Weight, 4.0f) / DistanceSquared);
            }
        }
    }
    return Accumulated;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       GROWTH SITE
//------------------------------------------------------------------------------------------------------------------------

GrowthSite::GrowthSite(const TreeSpecies& SpeciesDefinition, const GrowthConfiguration& GrowthSettings)
    : Species(SpeciesDefinition)
    , Configuration(GrowthSettings)
{
    GrowthRandom Random     = GrowthRandom(GrowthSettings.Seed).Derive(0x5EEDull);
    Character.LeanAzimuth   = Random.NextUnit() * τ;
    Character.LightAzimuth  = Random.NextUnit() * τ;
    Character.LightBias     = Random.NextBetween(0.04f, 0.26f) * GrowthSettings.Asymmetry;
    Character.AsymmetrySeed = Random.NextBits();
}

float GrowthSite::EvaluateGround(float X, float Y) const
{
    return Configuration.GroundElevation ? Configuration.GroundElevation(X, Y) : 0.0f;
}

float GrowthSite::EvaluateFootRadius(float Azimuth, float Elevation) const noexcept
{
    Limb Bole {};
    Bole.Category = LimbCategory::Bole;
    ReliefSample      Relief {};
    const float       Radius = Character.BoleRadius;
    const ReliefQuery Query { *this, Bole, { Radius * std::cos(Azimuth), Radius * std::sin(Azimuth), Elevation }, Elevation, Elevation, Azimuth, Radius, std::max(1.0f, Character.TreeHeight) };
    for (const std::shared_ptr<const ISurfaceRelief>& Layer : Species.SurfaceReliefs) Layer->Accumulate(Query, Relief);
    return std::max(0.4f * Radius, Radius + Relief.Displacement);
}

float GrowthSite::EvaluateIrregularity(float Azimuth, float Elevation, float Strength) const noexcept
{
    const float  Relative = Elevation / std::max(0.5f, Character.TreeHeight);
    const Axis3D Sphere   { std::cos(Azimuth) * 1.35f, std::sin(Azimuth) * 1.35f, Relative * 4.2f };
    const float  Noise    = EvaluateLatticeNoise(Sphere, Character.AsymmetrySeed) * 1.45f
                          + EvaluateLatticeNoise(Sphere * 2.3f, Character.AsymmetrySeed ^ 0xA5A5u) * 0.65f;
    const float  Seeking  = Character.LightBias * std::cos(Azimuth - Character.LightAzimuth);
    return std::max(0.35f, 1.0f + Strength * Configuration.Asymmetry * Noise + Seeking);
}

std::vector<Axis3D> GrowthSite::TraceLimbPath(const LimbTracing& Tracing, GrowthRandom Random) const
{
    const TropismProfile& Tropism   = Tracing.Tropism;
    const uint32_t        StepCount = std::clamp(static_cast<uint32_t>(std::ceil(Tracing.Length / Tracing.StepLength)), 3u, 220u);
    const float           Δs        = Tracing.Length / static_cast<float>(StepCount);
    const float           Gnarl     = Configuration.Gnarl;
    const uint32_t        YawSeed   = Random.NextBits();
    const uint32_t        PitchSeed = Random.NextBits();
    const float           Phase     = Random.NextUnit() * 64.0f;

    std::vector<Axis3D> Path;
    Path.reserve(StepCount + 1u);
    Path.push_back(Tracing.Origin);

    Axis3D      Position = Tracing.Origin;
    Axis3D      Heading  = Tracing.Heading;
    Axis3D      Hinge    = SelectPerpendicular(Heading);
    std::size_t Pending  = 0u;
    for (uint32_t StepIndex = 0u; StepIndex < StepCount; ++StepIndex)
    {
        const float ArcLength = (static_cast<float>(StepIndex) + 0.5f) * Δs;
        const float Fraction  = ArcLength / Tracing.Length;

        // ① Smooth wander around two hinges carried along the path
        const float DriftParameter = Phase + ArcLength / std::max(0.02f, Tropism.Wavelength);
        const float DriftAmplitude = Tropism.Sinuosity * Gnarl * RadiansPerDegree * Δs;
        Heading = RotateAround(Heading, Hinge, EvaluateWander(DriftParameter, PitchSeed) * DriftAmplitude);
        Heading = RotateAround(Heading, EvaluateCross(Heading, Hinge), EvaluateWander(DriftParameter, YawSeed) * DriftAmplitude);

        // ② Elbow crooks where a leader shoot was lost
        const float CrookTurn = Random.NextUnit() * τ;
        const float CrookSize = Random.NextBetween(0.55f, 1.25f) * Tropism.CrookAngle * std::min(1.5f, Gnarl) * RadiansPerDegree;
        if (Random.NextChance(Tropism.CrookDensity * Gnarl * Δs))
        {
            Heading = FormulateLateral(Heading, Hinge, CrookSize, CrookTurn);
        }

        // ③ Bends planned by the rule (leader deflection, recoil opposite to laterals)
        while (Pending < Tracing.Deflections.size() && Tracing.Deflections[Pending].ArcLength <= ArcLength)
        {
            Heading = FormulateLateral(Heading, Hinge, Tracing.Deflections[Pending].Angle, Tracing.Deflections[Pending].Azimuth);
            ++Pending;
        }

        // ④ Gravity, light and plagiotropism
        const float Lift = (EvaluateLift(Tropism, Fraction) - Configuration.Droop * (6.0f + 18.0f * Fraction)) * RadiansPerDegree * Δs;
        Heading = SteerToward(Heading, Lift >= 0.0f ? SkywardAxis : -SkywardAxis, std::abs(Lift));
        if (Tropism.Plagiotropism > 0.0f)
        {
            Heading.Z /= 1.0f + Tropism.Plagiotropism * Δs;
            Heading    = NormalizeAxis(Heading, Tracing.Heading);
        }

        // ⑤ Leave occupied space; the first steps are exempt because the support itself occupies them
        if (Tropism.CrowdingAvoidance > 0.0f && StepIndex > 1u)
        {
            const Axis3D Repulsion = RejectFrom(Crowding.EvaluateRepulsion(Position), Heading);
            const float  Magnitude = EvaluateLength(Repulsion);
            if (Magnitude > 1.0e-3f)
            {
                const float Pressure = std::min(1.0f, Magnitude * 0.12f);
                Heading = SteerToward(Heading, Repulsion * (1.0f / Magnitude), Tropism.CrowdingAvoidance * Pressure * RadiansPerDegree * Δs);
            }
        }

        // ⑥ Keep clear of the ground
        if (Tracing.Clearance > 0.0f)
        {
            const float Margin = Position.Z + Heading.Z * Δs * 3.0f - EvaluateGround(Position.X, Position.Y) - Tracing.Clearance;
            if (Margin < 0.0f) Heading = SteerToward(Heading, SkywardAxis, std::min(0.45f, -Margin * 1.6f));
        }

        Hinge    = NormalizeAxis(RejectFrom(Hinge, Heading), SelectPerpendicular(Heading));
        Position = Position + Heading * Δs;
        Path.push_back(Position);
    }
    return Path;
}

} // namespace Frontier::GeometrySpace::Arboreal
