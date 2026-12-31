/*============================================================================================================================================
                                                               PALMGROWTH.CPP
============================================================================================================================================*/
// 🧩 Placement and tracing of solitary, clumping and trunkless palm stems

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/PalmGrowth.h"

#include <algorithm>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       PALM STEM
//------------------------------------------------------------------------------------------------------------------------

void PalmStemGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const GrowthConfiguration& Settings  = Site.Configuration;
    const uint32_t             StemCount = Random.SampleCount(Profile.StemCount, 1u);
    const float                Height    = std::max(0.15f, Random.SampleInterval(Profile.Height)) * Settings.Stature;
    const float                Radius    = Random.SampleInterval(Profile.Radius) * Settings.Girth * Settings.Stature;
    const float                FirstTurn = Random.NextUnit() * τ;
    Site.Character.TreeHeight = Height;
    Site.Character.BoleRadius = Radius;

    for (uint32_t StemIndex = 0u; StemIndex < StemCount; ++StemIndex)
    {
        // 📝 The oldest stem stands in the middle; suckers follow outward on a golden spiral and are ever younger
        GrowthRandom Stream   = Random.Derive(16u + StemIndex);
        const float  Youth    = StemCount > 1u ? static_cast<float>(StemIndex) / static_cast<float>(StemCount - 1u) : 0.0f;
        const float  Azimuth  = FirstTurn + DivergenceAngle * static_cast<float>(StemIndex) + 0.3f * Stream.NextSigned();
        const float  Distance = StemIndex == 0u ? 0.0f : Profile.ClumpRadius * Settings.Stature * std::sqrt(static_cast<float>(StemIndex) / static_cast<float>(StemCount)) * Stream.NextBetween(0.85f, 1.15f);
        const Axis3D Radial   = FormulateHorizontal(Azimuth);
        const float  Lean     = std::max(0.0f, Stream.SampleInterval(Profile.LeanAngle)) * (StemIndex == 0u ? std::min(1.6f, Settings.Asymmetry) : 1.4f) * RadiansPerDegree;

        LimbTracing Tracing {};
        Tracing.Origin     = Radial * Distance;
        Tracing.Origin.Z   = Site.EvaluateGround(Tracing.Origin.X, Tracing.Origin.Y);
        Tracing.Heading    = FormulateLateral(SkywardAxis, { 1.0f, 0.0f, 0.0f }, Lean, Azimuth);
        Tracing.Length     = Height * Blend(1.0f, Profile.YoungestShare, Youth) * (StemIndex == 0u ? 1.0f : Stream.NextBetween(0.88f, 1.10f));
        Tracing.StepLength = std::clamp(Tracing.Length * 0.02f, 0.04f, 0.30f);
        Tracing.Clearance  = -1.0f;
        Tracing.Tropism    = Profile.Tropism;

        const std::vector<Axis3D> Exposed    = Site.TraceLimbPath(Tracing, Stream.Derive(1u));
        const float               Submersion = 0.22f + 0.5f * Radius;
        std::vector<Axis3D>       Path;
        Path.reserve(Exposed.size() + 2u);
        Path.push_back(Tracing.Origin - Tracing.Heading * Submersion);
        Path.push_back(Tracing.Origin - Tracing.Heading * (0.5f * Submersion));
        Path.insert(Path.end(), Exposed.begin(), Exposed.end());

        Limb Stem {};
        Stem.Category           = LimbCategory::Bole;
        Stem.Termination        = LimbTermination::Rounded;
        Stem.PrescribedRadius   = Radius * (StemIndex == 0u ? 1.0f : Stream.NextBetween(0.86f, 1.02f));
        Stem.TipRadius          = Profile.TipShare * Stem.PrescribedRadius;
        Stem.LeafBearingEnabled = true;
        Stem.StreamSalt         = Stream.NextBits();
        Site.Limbs.AppendLimb(Stem, Path);
    }
}

} // namespace Frontier::GeometrySpace::Arboreal
