/*============================================================================================================================================
                                                             SURFACERELIEF.CPP
============================================================================================================================================*/
// 🧩 Displacement fields evaluated once per wood vertex; every field is seamless around the section

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/SurfaceRelief.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] bool BoleCondition(const ReliefQuery& Query) noexcept
{
    return Query.LimbEntry.Category == LimbCategory::Bole;
}

// Unite all buttress ridges at one azimuth. A probabilistic union keeps the crest of overlapping ridges smooth.
[[nodiscard]] float EvaluateLobes(const GrowthSite& Site, float Azimuth, float Turn) noexcept
{
    float Vacancy = 1.0f;
    for (const ButtressLobe& Lobe : Site.ButtressLobes)
    {
        const float Offset = WrapAngle(Azimuth - Lobe.Azimuth - Turn) / Lobe.AngularWidth;
        Vacancy *= 1.0f - std::min(0.96f, 0.80f * Lobe.Prominence) * std::exp(-Offset * Offset * 1.1f);
    }
    return 1.0f - Vacancy;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      RELIEF FIELDS
//------------------------------------------------------------------------------------------------------------------------

void ButtressFluting::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;

    const GrowthConfiguration& Settings = Query.Site.Configuration;
    const float Height = std::max(0.0f, Query.Elevation) / Settings.Stature;
    if (Height > 4.0f * Profile.FluteClimb) return;

    const float Ridge  = EvaluateLobes(Query.Site, Query.Azimuth, Profile.Twist * Height);
    const float Fade   = std::exp(-std::pow(Height / Profile.FlareHeight, Profile.FlareShape));
    const float Climb  = std::exp(-Height / Profile.FluteClimb);
    const float Flare  = Profile.FlareRadius * Settings.BasalFlare * Settings.Stature * Fade;
    Sample.Displacement += Flare * Blend(1.0f - Profile.ValleyDepth, 1.0f, Ridge);
    Sample.Displacement += Query.Radius * Profile.FluteDepth * Settings.BasalFlare * Climb * (Ridge - 0.45f) * 2.0f;
    Sample.Cavity       += 0.75f * (1.0f - Ridge) * std::max(Fade, 0.45f * Climb) * Profile.ValleyDepth;
}

void BasalSwelling::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;

    const GrowthConfiguration& Settings = Query.Site.Configuration;
    const float Relative = std::max(0.0f, Query.Elevation) / (Profile.SwellHeight * Settings.Stature);
    if (Relative >= 1.0f) return;

    const float Belly    = std::max(0.02f, Profile.BellyFraction);
    const float Tuck     = 1.0f - Profile.SoilTuck * EvaluateRamp(Belly, 0.0f, Relative);
    const float Shoulder = std::pow(1.0f - EvaluateRamp(Belly, 1.0f, Relative), Profile.ShoulderShape) * Tuck;
    // 📝 Ribs run up the belly and dissolve on the neck, wandering a little so they never read as a fluted column
    const float Sway     = 0.22f * EvaluateWander(Query.Elevation * 0.9f + Query.Azimuth, Query.Site.Character.AsymmetrySeed);
    const float Ridge    = EvaluateLobes(Query.Site, Query.Azimuth, Sway);
    const float Lobing   = 1.0f + Profile.LobeModulation * (Ridge - 0.5f) * 2.0f;
    Sample.Displacement += (Profile.SwellRadius * Settings.Stature + Profile.RelativeSwell * Query.Radius) * Settings.BasalFlare * Shoulder * Lobing;
    Sample.Cavity       += Profile.LobeModulation * (1.0f - Ridge) * Shoulder * 0.8f;
}

void BarkFurrow::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    const float Maturity = EvaluateRamp(0.0f, Profile.FullRadius, Query.Radius);
    if (Maturity < 0.01f) return;

    // 📝 Finer plates on slimmer limbs; a slow warp keeps cracks from running straight for metres
    const uint32_t Seed      = Query.Site.Character.AsymmetrySeed ^ 0xB42Cu;
    const float    Frequency = Profile.Frequency * Blend(1.7f, 1.0f, Maturity);
    const Axis3D   Warp      { EvaluateLatticeNoise(Query.PatternPoint * 2.1f, Seed), EvaluateLatticeNoise(Query.PatternPoint * 2.1f, Seed + 7u), 0.0f };
    Axis3D         Pattern   = (Query.PatternPoint + Warp * 0.045f) * Frequency;
    Pattern.Z /= Profile.Elongation;

    const float Primary   = std::abs(EvaluateLatticeNoise(Pattern, Seed + 1u));
    const float Secondary = std::abs(EvaluateLatticeNoise(Pattern * 2.1f, Seed + 2u));
    const float Crack     = std::max(EvaluateRamp(Profile.CrackWidth, 0.0f, Primary), 0.45f * EvaluateRamp(Profile.CrackWidth, 0.0f, Secondary));
    const float Depth     = Profile.Depth * Maturity;
    Sample.Displacement += Depth * (0.55f - Crack) + 0.35f * Depth * EvaluateLatticeNoise(Pattern * 1.3f, Seed + 3u);
    Sample.Cavity       += 0.85f * Crack * Maturity;
}

void StemUndulation::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    const uint32_t Seed    = static_cast<uint32_t>(Query.LimbEntry.StreamSalt) ^ Query.Site.Character.AsymmetrySeed;
    const float    Scale   = Profile.Frequency / std::max(0.35f, std::sqrt(Query.Radius * 3.0f));
    const Axis3D   Pattern { Query.PatternPoint.X * Scale * 1.6f, Query.PatternPoint.Y * Scale * 1.6f, Query.PatternPoint.Z * Scale };
    const float    Bulge   = EvaluateLatticeNoise(Pattern, Seed);
    const float    Burl    = EvaluateRamp(1.0f - Profile.BurlShare, 1.0f, 0.5f + 0.75f * EvaluateLatticeNoise(Pattern * 1.7f, Seed + 11u));
    Sample.Displacement += Query.Radius * (Profile.Amplitude * 1.6f * Bulge + Profile.BurlHeight * Burl);
}

void StrandFusion::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;

    const float Height = std::max(0.0f, Query.Elevation) / Query.Site.Configuration.Stature;
    const float Fade   = EvaluateRamp(Profile.FadeHeight, 0.35f * Profile.FadeHeight, Height);
    if (Fade <= 0.0f) return;

    const uint32_t StrandCount = static_cast<uint32_t>(std::max(3.0f, Profile.StrandCount));
    const float    Pitch       = τ / static_cast<float>(StrandCount);
    float          Vacancy     = 1.0f;
    for (uint32_t StrandIndex = 0u; StrandIndex < StrandCount; ++StrandIndex)
    {
        const uint32_t Seed   = Query.Site.Character.AsymmetrySeed + 97u * StrandIndex;
        const float    Centre = Pitch * static_cast<float>(StrandIndex) + Profile.Winding * EvaluateWander(Height * 0.42f + 3.7f * static_cast<float>(StrandIndex), Seed);
        const float    Width  = Pitch * (0.42f + 0.16f * EvaluateWander(Height * 0.6f, Seed + 5u));
        const float    Offset = WrapAngle(Query.Azimuth - Centre) / std::max(0.08f, Width);
        Vacancy *= 1.0f - 0.9f * std::exp(-Offset * Offset * 1.25f);
    }
    const float Column = 1.0f - Vacancy;
    Sample.Displacement += Query.Radius * Profile.StrandHeight * Fade * (Column - 0.35f) * 1.5f;
    Sample.Cavity       += 0.95f * (1.0f - Column) * Fade;
}

void BarkShedding::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    const uint32_t Seed    = Query.Site.Character.AsymmetrySeed ^ 0x5CEDu;
    const Axis3D   Pattern { Query.PatternPoint.X * Profile.Frequency * 1.8f, Query.PatternPoint.Y * Profile.Frequency * 1.8f, Query.PatternPoint.Z * Profile.Frequency * 0.55f };
    const float    Noise   = 0.5f + 0.72f * EvaluateFractalNoise(Pattern, 3u, Seed);
    const float    Bare    = EvaluateRamp(1.0f - Profile.Coverage - 0.05f, 1.0f - Profile.Coverage + 0.05f, Noise + 0.12f * EvaluateRamp(0.4f, 6.0f, Query.Elevation));
    Sample.Displacement -= Profile.Thickness * Bare * EvaluateRamp(0.01f, 0.12f, Query.Radius);
    Sample.Exfoliation   = std::max(Sample.Exfoliation, Bare);
}

void FrondScar::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;

    const uint32_t Seed     = Query.Site.Character.AsymmetrySeed ^ 0xB007u;
    const float    Height   = Query.ArcLength / std::max(0.2f, Query.LimbLength);
    const float    Row      = Query.Elevation / Profile.Pitch;
    const float    RowIndex = std::floor(Row);
    const float    Climb    = Row - RowIndex;
    const float    Column   = Query.Azimuth / τ * std::floor(Profile.BootCount) + 0.5f * RowIndex;
    const float    Across   = std::abs(Column - std::floor(Column) - 0.5f) * 2.0f;

    // 📝 A boot widens downward and ends in a ledge; its upper half splits into the familiar lattice
    const float Shed  = EvaluateRamp(Profile.BootStart - 0.10f, Profile.BootStart + 0.10f, Height + 0.10f * EvaluateLatticeNoise({ std::cos(Query.Azimuth), std::sin(Query.Azimuth), Query.Elevation * 1.4f }, Seed));
    const float Boot  = EvaluateRamp(1.0f - 0.45f * Climb, 0.35f - 0.30f * Climb, Across) * Blend(0.45f, 1.0f, Climb);
    const float Ring  = EvaluateRamp(0.22f, 0.0f, std::abs(Climb - 0.5f));
    Sample.Displacement += Profile.BootHeight * Shed * (Boot - 0.25f) - Profile.RingDepth * (1.0f - Shed) * Ring;
    Sample.Cavity       += 0.80f * Shed * (1.0f - Boot) + 0.55f * (1.0f - Shed) * Ring;
}

void MedialSwelling::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;
    const float Offset = (Query.ArcLength / std::max(0.2f, Query.LimbLength) - Profile.Centre) / Profile.Extent;
    Sample.Displacement += Query.Radius * Profile.Swell * std::exp(-Offset * Offset);
}

void Crownshaft::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;
    const float Extent = Profile.Length * Query.Site.Configuration.Stature;
    const float Climb  = (Query.ArcLength - (Query.LimbLength - Extent)) / Extent;
    const float Cover  = EvaluateRamp(-0.012f, 0.012f, Climb);
    if (Cover <= 0.0f) return;

    // 📝 The outermost sheath wraps around with one overlapping edge that spirals up the column
    const float Seam   = std::exp(-std::pow(WrapAngle(Query.Azimuth - 1.7f * Climb) / 0.09f, 2.0f));
    const float Column = Query.Radius * (Profile.Bulge * std::exp(-3.2f * std::max(0.0f, Climb)) - Profile.Waist * Climb + 0.05f + 0.035f * Seam);
    Sample.Displacement = Blend(Sample.Displacement, Column, Cover);
    Sample.Cavity       = Blend(Sample.Cavity, 0.35f * Seam, Cover);
    Sample.Exfoliation *= 1.0f - Cover;
    Sample.Sheath       = Cover;
}

void FireScar::Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept
{
    if (!BoleCondition(Query)) return;

    const uint32_t Seed  = Query.Site.Character.AsymmetrySeed ^ 0xF12Eu;
    const uint32_t Trait = HashLattice(3, 5, 7, Seed);
    if (static_cast<float>(Trait & 1023u) / 1023.0f > Profile.Share) return;

    const float Height = Profile.Height * Query.Site.Configuration.Stature * (0.7f + 0.6f * static_cast<float>((Trait >> 10u) & 1023u) / 1023.0f);
    const float Climb  = std::max(0.0f, Query.Elevation) / Height;
    if (Climb >= 1.15f) return;

    // 📝 A ragged gothic arch: wide at the soil, closing to a point
    const float Bearing = τ * static_cast<float>(Trait >> 20u) / 4095.0f;
    const float Ragged  = 0.10f * EvaluateLatticeNoise({ Query.Elevation * 1.7f, 0.4f, 0.9f }, Seed);
    const float Opening = Profile.HalfTurn * std::sqrt(std::max(0.0f, 1.0f - Climb * Climb)) + Ragged * (1.0f - std::min(1.0f, Climb));
    const float Turn    = std::abs(WrapAngle(Query.Azimuth - Bearing));
    const float Inside  = EvaluateRamp(Opening + 0.05f, Opening - 0.09f, Turn) * EvaluateRamp(1.02f, 0.86f, Climb);
    const float Rim     = std::exp(-std::pow((Turn - Opening - 0.06f) / 0.07f, 2.0f)) * EvaluateRamp(1.15f, 0.8f, Climb);
    Sample.Displacement = Blend(Sample.Displacement, 0.25f * Sample.Displacement, Inside) - Query.Radius * Profile.Depth * Inside * Blend(1.0f, 0.55f, Climb) + Query.Radius * Profile.RimSwell * Rim;
    Sample.Cavity      += 0.8f * Inside;
    Sample.Char         = std::max(Sample.Char, 0.94f * Inside + 0.25f * Rim);
}

} // namespace Frontier::GeometrySpace::Arboreal
