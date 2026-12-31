/*============================================================================================================================================
                                                              CROWNGROWTH.CPP
============================================================================================================================================*/
// 🧩 Bole tracing, lateral planning by phyllotaxis, envelope-bounded reach and recursive ramification

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/CrownGrowth.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                          BOLE
//------------------------------------------------------------------------------------------------------------------------

void BoleGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const GrowthConfiguration& Settings = Site.Configuration;
    const float                Height   = Random.SampleInterval(Profile.Height) * Settings.Stature;
    const float                Radius   = Random.SampleInterval(Profile.Radius) * Settings.Girth * Settings.Stature;
    Site.Character.TreeHeight = Height;
    Site.Character.BoleRadius = Radius;

    // ① Buttress lobes: uneven spacing, strength and width, so no two flutes match
    const uint32_t LobeCount = Random.SampleCount(Profile.LobeCount, 3u);
    const float    LobeTurn  = Random.NextUnit() * τ;
    for (uint32_t LobeIndex = 0u; LobeIndex < LobeCount; ++LobeIndex)
    {
        const float Pitch = τ / static_cast<float>(LobeCount);
        ButtressLobe Lobe {};
        Lobe.Azimuth      = LobeTurn + Pitch * (static_cast<float>(LobeIndex) + 0.33f * Random.NextSigned());
        Lobe.Prominence   = Random.NextBetween(0.55f, 1.25f);
        Lobe.AngularWidth = Pitch * Random.NextBetween(0.30f, 0.46f);
        Site.ButtressLobes.push_back(Lobe);
    }

    // ② Leading bole, continued below ground so the surface never opens at the soil line
    const uint32_t StemCount      = Random.SampleCount(Profile.StemCount, 1u);
    const float    LeaderLength   = Height * Profile.LeaderShare;
    const float    StemDivergence = StemCount > 1u ? 0.55f * Profile.StemDivergence.Mean : 0.0f;
    const float    Lean           = (Random.SampleInterval(Profile.LeanAngle) * std::min(1.6f, Settings.Asymmetry) + StemDivergence) * RadiansPerDegree;

    const PlannedDeflection LeaderTurn
    {
        Random.SampleInterval(Profile.ForkFraction) * LeaderLength,
        Random.SampleInterval(Profile.LeaderDeflection) * RadiansPerDegree,
        Random.NextUnit() * τ,
    };

    LimbTracing Tracing {};
    Tracing.Heading    = FormulateLateral(SkywardAxis, { 1.0f, 0.0f, 0.0f }, Lean, Site.Character.LeanAzimuth);
    Tracing.Origin     = { 0.0f, 0.0f, Site.EvaluateGround(0.0f, 0.0f) };
    Tracing.Length     = LeaderLength;
    Tracing.StepLength = std::clamp(LeaderLength * 0.018f, 0.12f, 0.42f);
    Tracing.Tropism    = Profile.Tropism;
    if (LeaderTurn.Angle > 0.01f) Tracing.Deflections = { &LeaderTurn, 1u };

    const std::vector<Axis3D> Exposed = Site.TraceLimbPath(Tracing, Random.Derive(1u));
    std::vector<Axis3D>       LeaderPath;
    LeaderPath.reserve(Exposed.size() + 2u);
    const float Submersion = 0.35f + 0.6f * Radius;
    LeaderPath.push_back(Tracing.Origin - Tracing.Heading * Submersion);
    LeaderPath.push_back(Tracing.Origin - Tracing.Heading * (0.5f * Submersion));
    LeaderPath.insert(LeaderPath.end(), Exposed.begin(), Exposed.end());

    Limb Leader {};
    Leader.Category           = LimbCategory::Bole;
    Leader.Termination        = Profile.Termination;
    Leader.PrescribedRadius   = Radius;
    Leader.TipRadius          = Profile.Termination == LimbTermination::Tapered ? Site.Species.Vascular.TwigRadius : Profile.TipShare * Radius;
    Leader.LeafBearingEnabled = Profile.Termination == LimbTermination::Tapered || Profile.Termination == LimbTermination::Rounded;
    Leader.StreamSalt         = Random.Derive(2u).NextBits();
    const uint32_t LeaderIndex = Site.Limbs.AppendLimb(Leader, LeaderPath);
    for (const Axis3D& Position : Exposed) Site.Crowding.Deposit(Position, 1.5f);

    // ③ Co-dominant stems share the stool and spread away from the leader before turning upright
    for (uint32_t StemIndex = 1u; StemIndex < StemCount; ++StemIndex)
    {
        GrowthRandom     Stream    = Random.Derive(16u + StemIndex);
        const float      Elevation = std::max(0.12f, Stream.SampleInterval(Profile.StemElevation) * Settings.Stature);
        const float      ArcLength = Submersion + Elevation / std::max(0.4f, std::cos(Lean));
        const LimbSample Insertion = Site.Limbs.EvaluateSample(LeaderIndex, ArcLength);
        const float      Azimuth   = Site.Character.LeanAzimuth + τ * (static_cast<float>(StemIndex) + 0.28f * Stream.NextSigned()) / static_cast<float>(StemCount);
        const float      Opening   = std::max(17.0f, Stream.SampleInterval(Profile.StemDivergence)) * RadiansPerDegree;

        LimbTracing StemTracing = Tracing;
        StemTracing.Deflections = {};
        StemTracing.Origin      = Insertion.Position;
        StemTracing.Heading     = FormulateLateral(SkywardAxis, { 1.0f, 0.0f, 0.0f }, Opening, Azimuth);
        StemTracing.Length      = LeaderLength * std::clamp(Stream.SampleInterval(Profile.StemVigour), 0.45f, 1.05f) * Blend(1.0f, 0.82f, EvaluateRamp(0.45f, 0.80f, Opening));
        StemTracing.Tropism.ProximalLift += 9.0f * EvaluateRamp(0.35f, 0.75f, Opening); // 📝 Light above pulls a spreading stem upright within its first metres

        Limb Stem             = Leader;
        Stem.SupportIndex     = LeaderIndex;
        Stem.SupportArcLength = ArcLength;
        Stem.PrescribedRadius = 0.0f;
        Stem.StreamSalt       = Stream.NextBits();
        const std::vector<Axis3D> StemPath = Site.TraceLimbPath(StemTracing, Stream.Derive(1u));
        Site.Limbs.AppendLimb(Stem, StemPath);
        for (const Axis3D& Position : StemPath) Site.Crowding.Deposit(Position, 1.5f);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     CROWN ENVELOPE
//------------------------------------------------------------------------------------------------------------------------

Axis3D CrownGrowth::EvaluateCrownAxis(const CrownExtent& Extent, float Elevation) noexcept
{
    const float Relative = Saturate((Elevation - Extent.BasalElevation) / std::max(0.5f, Extent.SummitElevation - Extent.BasalElevation));
    const Axis3D Centre  = Blend(Extent.AxisFoot, Extent.AxisSummit, 0.85f * Relative);
    return { Centre.X, Centre.Y, Elevation };
}

float CrownGrowth::EvaluateEnvelope(const GrowthSite& Site, const CrownExtent& Extent, float Azimuth, float Elevation) const
{
    const CrownEnvelopeProfile& Envelope = Profile.Envelope;
    const float Relative = (Elevation - Extent.BasalElevation) / std::max(0.5f, Extent.SummitElevation - Extent.BasalElevation);
    if (Relative >= 1.0f) return 0.0f;

    float Shape = Envelope.LowerReach * std::max(0.0f, 1.0f + 1.4f * Relative);
    if (Relative >= Envelope.WidestFraction)
    {
        const float Climb = (Relative - Envelope.WidestFraction) / std::max(0.05f, 1.0f - Envelope.WidestFraction);
        Shape = std::pow(std::max(0.0f, 1.0f - std::pow(Climb, Envelope.UpperExponent)), 1.0f / Envelope.UpperExponent);
    }
    else if (Relative >= 0.0f)
    {
        Shape = Blend(Envelope.LowerReach, 1.0f, std::sin(0.5f * π * Relative / std::max(0.05f, Envelope.WidestFraction)));
    }
    return Extent.Radius * Shape * Site.EvaluateIrregularity(Azimuth, Elevation, Envelope.Irregularity);
}

float CrownGrowth::MeasureReach(const GrowthSite& Site, const CrownExtent& Extent, Axis3D Origin, Axis3D Heading, float Limit) const
{
    constexpr float MarchStep = 0.20f; // [m] - Distance between envelope probes
    for (float Distance = MarchStep; Distance < Limit; Distance += MarchStep)
    {
        const Axis3D Probe  = Origin + Heading * Distance;
        const Axis3D Offset = Probe - EvaluateCrownAxis(Extent, Probe.Z);
        if (EvaluateLength(Offset) > EvaluateEnvelope(Site, Extent, std::atan2(Offset.Y, Offset.X), Probe.Z)) return Distance;
    }
    return Limit;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      RAMIFICATION
//------------------------------------------------------------------------------------------------------------------------

std::vector<CrownGrowth::PlannedInsertion> CrownGrowth::PlanInsertions(
    const GrowthSite&          Site,
    const RamificationProfile& Tier,
    float                      StartArc,
    float                      FinishArc,
    float                      SupportLength,
    GrowthRandom               Random) const
{
    constexpr std::size_t InsertionCeiling = 512u; // [cnt] - Guards against degenerate spacing

    std::vector<PlannedInsertion> Insertions;
    const float Density   = std::max(0.2f, Site.Configuration.BranchDensity);
    float       ArcLength = StartArc + Tier.Spacing.Mean / Density * Random.NextBetween(0.05f, 0.75f);
    float       Azimuth   = Random.NextUnit() * τ;
    uint32_t    Ordinal   = 0u;
    while (ArcLength < FinishArc && Insertions.size() < InsertionCeiling)
    {
        const float Fraction = ArcLength / SupportLength;
        switch (Tier.Arrangement)
        {
            case LeafArrangement::Distichous:
                Azimuth = ((Ordinal & 1u) != 0u ? π : 0.0f) + 0.30f * Random.NextSigned();
                break;
            case LeafArrangement::Decussate:
                Azimuth = 0.5f * π * static_cast<float>(Ordinal & 1u) + 0.32f * Random.NextSigned();
                break;
            default:
                Azimuth += DivergenceAngle + 0.42f * Random.NextSigned();
                break;
        }
        Insertions.push_back({ ArcLength, Fraction, Azimuth });
        if (Tier.Arrangement == LeafArrangement::Decussate)
        {
            Insertions.push_back({ ArcLength + 0.012f * Random.NextUnit(), Fraction, Azimuth + π + 0.25f * Random.NextSigned() });
        }
        ++Ordinal;
        const float Interval = Random.SampleInterval(Tier.Spacing) * Blend(1.0f, Tier.DistalCrowding, Fraction) / Density;
        ArcLength += std::max(0.025f, Interval);
    }
    return Insertions;
}

void CrownGrowth::RamifyLimb(
    GrowthSite&                          Site,
    const CrownExtent&                   Extent,
    uint32_t                             SupportIndex,
    const std::vector<PlannedInsertion>& Insertions,
    std::size_t                          TierIndex,
    GrowthRandom                         Random) const
{
    const RamificationProfile& Tier          = Profile.Tiers[TierIndex];
    const Limb                 Support       = Site.Limbs.QueryLimb(SupportIndex);
    const float                SupportLength = Site.Limbs.MeasureLength(SupportIndex);
    const float                Stature       = Site.Configuration.Stature;
    const bool                 BoleBorne     = Support.Category == LimbCategory::Bole;
    const bool                 FinalTier     = TierIndex + 1u == Profile.Tiers.size();

    for (std::size_t Ordinal = 0u; Ordinal < Insertions.size(); ++Ordinal)
    {
        const PlannedInsertion& Insertion = Insertions[Ordinal];
        GrowthRandom            Stream    = Random.Derive(Ordinal);
        if (Stream.NextChance(Tier.AbortShare)) continue;

        // ① Heading from phyllotaxis: the reference keeps distichous ranks level on inclined supports
        const LimbSample Origin    = Site.Limbs.EvaluateSample(SupportIndex, Insertion.ArcLength);
        const float      Opening   = Blend(Stream.SampleInterval(Tier.ProximalAngle), Stream.SampleInterval(Tier.DistalAngle), Insertion.Fraction);
        const Axis3D     Reference = BoleBorne ? Axis3D { 1.0f, 0.0f, 0.0f } : EvaluateCross(Origin.Heading, SkywardAxis);
        const Axis3D     Heading   = FormulateLateral(Origin.Heading, Reference, std::max(26.0f, Opening) * RadiansPerDegree, Insertion.Azimuth);

        // ② Light: laterals below the support or growing back into the crown are starved
        float        LengthFactor = 1.0f;
        const Axis3D Radial       = NormalizeAxis(RejectFrom(Heading, Origin.Heading), Heading);
        const float  Underside    = std::max(0.0f, -Radial.Z) * (1.0f - std::abs(Origin.Heading.Z));
        if (!Stream.NextChance(1.0f - Tier.EpitonyBias * Underside)) continue;
        LengthFactor *= 1.0f - 0.5f * Tier.EpitonyBias * Underside;
        if (!BoleBorne)
        {
            const Axis3D Outward = NormalizeAxis(Origin.Position - EvaluateCrownAxis(Extent, Origin.Position.Z), Heading);
            const float  Inward  = std::max(0.0f, -EvaluateDot(Heading, Outward));
            LengthFactor *= 1.0f - 0.55f * Inward;
        }

        // ③ Length: boughs grow to the envelope, higher tiers follow their support
        float Length = 0.0f;
        if (Tier.AbsoluteLength.Mean > 0.0f)
        {
            Length = Stream.SampleInterval(Tier.AbsoluteLength) * Stature;
        }
        else if (BoleBorne)
        {
            // 📝 Every stem owns a crown of its own inside the shared one. A leaning stem would otherwise leave the envelope and starve into a bare whip
            const float Reach    = MeasureReach(Site, Extent, Origin.Position, Heading, Tier.MaximumLength * Stature);
            const float Fallback = 0.68f * Extent.Radius * std::sqrt(std::max(0.0f, 1.04f - Insertion.Fraction));
            Length = std::max(Reach, Fallback) * Stream.NextBetween(0.72f, 1.10f) * LengthFactor;
        }
        else
        {
            const float Skew = Blend(1.0f, 1.0f - Insertion.Fraction, Tier.LengthSkew) * Blend(0.72f, 1.0f, EvaluateRamp(0.0f, 0.35f, Insertion.Fraction));
            Length = SupportLength * Stream.SampleInterval(Tier.LengthRatio) * Skew * LengthFactor;
            if (!FinalTier) Length = std::min(Length, 1.15f * MeasureReach(Site, Extent, Origin.Position, Heading, Length + 0.3f));
        }
        if (Length < 0.55f * Tier.MinimumLength) continue;
        Length = std::clamp(Length, Tier.MinimumLength, Tier.MaximumLength * Stature);

        // ④ Storm damage keeps the girth of the lost crown but only a stub of the length
        const bool SnappedCondition = Stream.NextChance(Tier.SnappedShare);
        float      SnappedRadius    = 0.0f;
        if (SnappedCondition)
        {
            const float Retained = Length * std::clamp(Stream.SampleInterval(Tier.SnappedRetention), 0.08f, 0.9f);
            SnappedRadius        = 0.0115f * std::pow(std::max(0.2f, Length - Retained), 1.05f);
            Length               = std::max(0.16f, Retained);
        }
        const float Crossing = BoleBorne ? Tier.BoleCrossing * Site.Character.BoleRadius : 0.0f;
        Length += Crossing;

        // ⑤ Plan the next tier first, so the path can recoil away from each strong lateral it will bear
        std::vector<PlannedInsertion>  Successors;
        std::vector<PlannedDeflection> Recoils;
        if (!FinalTier)
        {
            const RamificationProfile& NextTier = Profile.Tiers[TierIndex + 1u];
            Successors = PlanInsertions(
                Site,
                NextTier,
                Crossing + NextTier.ProximalBare * (Length - Crossing),
                (1.0f - NextTier.DistalBare) * Length,
                Length,
                Stream.Derive(3u));
            if (Tier.Tropism.InsertionRecoil > 0.0f)
            {
                for (const PlannedInsertion& Successor : Successors)
                {
                    const float Angle = Tier.Tropism.InsertionRecoil * Stream.NextBetween(0.05f, 0.24f) * std::min(1.5f, Site.Configuration.Gnarl);
                    Recoils.push_back({ Successor.ArcLength, Angle, Successor.Azimuth + π });
                }
            }
        }

        LimbTracing Tracing {};
        Tracing.Origin      = Origin.Position;
        Tracing.Heading     = Heading;
        Tracing.Length      = Length;
        Tracing.StepLength  = Tier.StepLength;
        Tracing.Tropism     = Tier.Tropism;
        Tracing.Deflections = Recoils;
        const std::vector<Axis3D> Path = Site.TraceLimbPath(Tracing, Stream.Derive(4u));

        Limb Lateral {};
        Lateral.SupportIndex       = SupportIndex;
        Lateral.SupportArcLength   = Insertion.ArcLength;
        Lateral.Category           = FinalTier && !Profile.BareEnabled ? LimbCategory::Twig : LimbCategory::Bough;
        Lateral.Termination        = SnappedCondition ? LimbTermination::Snapped : LimbTermination::Tapered;
        Lateral.RamificationOrder  = static_cast<uint8_t>(Support.RamificationOrder + 1u);
        Lateral.LeafBearingEnabled = !SnappedCondition && !Profile.BareEnabled;
        Lateral.TipRadius          = std::max(Site.Species.Vascular.TwigRadius, SnappedRadius);
        Lateral.StreamSalt         = Stream.NextBits();
        const uint32_t LateralIndex = Site.Limbs.AppendLimb(Lateral, Path);

        if (TierIndex < 2u)
        {
            const float Weight = TierIndex == 0u ? 1.0f : 0.45f;
            for (std::size_t PointIndex = 1u; PointIndex < Path.size(); ++PointIndex) Site.Crowding.Deposit(Path[PointIndex], Weight);
        }
        if (!FinalTier)
        {
            RamifyLimb(Site, Extent, LateralIndex, Successors, TierIndex + 1u, Stream.Derive(5u));
        }
    }
}

void CrownGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    if (Profile.Tiers.empty()) return;

    const GrowthConfiguration& Settings = Site.Configuration;
    CrownExtent Extent {};
    Extent.Radius          = Random.SampleInterval(Profile.Envelope.Radius) * Settings.CrownSpread * Settings.Stature;
    Extent.SummitElevation = Site.Character.TreeHeight;
    Extent.BasalElevation  = Site.Character.TreeHeight * std::clamp(Profile.Envelope.BasalFraction + 0.05f * Random.NextSigned(), 0.02f, 0.95f);

    const float    CeilingElevation = Site.Character.TreeHeight * Profile.Envelope.UpperFraction;
    const uint32_t BoleCeiling      = Site.Limbs.QueryLimbCount();

    // 📝 The crown centres on the stems that carry it. Leaning or dividing boles would otherwise grow out of their own envelope
    float BoleCount = 0.0f;
    for (uint32_t LimbIndex = 0u; LimbIndex < BoleCeiling; ++LimbIndex)
    {
        if (Site.Limbs.QueryLimb(LimbIndex).Category != LimbCategory::Bole) continue;
        const std::span<const LimbStation> Region = Site.Limbs.ExtractStations(LimbIndex);
        const auto Entrance = std::find_if(Region.begin(), Region.end(), [&](const LimbStation& Station) { return Station.Position.Z >= Extent.BasalElevation; });
        Extent.AxisFoot   = Extent.AxisFoot + (Entrance != Region.end() ? Entrance->Position : Region.back().Position);
        Extent.AxisSummit = Extent.AxisSummit + Region.back().Position;
        BoleCount += 1.0f;
    }
    if (BoleCount == 0.0f) return;
    Extent.AxisFoot   = Extent.AxisFoot * (1.0f / BoleCount);
    Extent.AxisSummit = Extent.AxisSummit * (1.0f / BoleCount);

    for (uint32_t LimbIndex = 0u; LimbIndex < BoleCeiling; ++LimbIndex)
    {
        if (Site.Limbs.QueryLimb(LimbIndex).Category != LimbCategory::Bole) continue;

        // 📝 Boughs start where the bole climbs above the crown foot and stop at the ceiling
        const float SupportLength = Site.Limbs.MeasureLength(LimbIndex);
        float       StartArc      = SupportLength;
        float       FinishArc     = 0.0f;
        for (const LimbStation& Station : Site.Limbs.ExtractStations(LimbIndex))
        {
            const float Elevation = Station.Position.Z - Site.EvaluateGround(Station.Position.X, Station.Position.Y);
            if (Elevation >= Extent.BasalElevation) StartArc = std::min(StartArc, Station.ArcLength);
            if (Elevation <= CeilingElevation) FinishArc = std::max(FinishArc, Station.ArcLength);
        }
        FinishArc = std::min(FinishArc, SupportLength * (1.0f - Profile.Tiers.front().DistalBare));

        GrowthRandom Stream = Random.Derive(64u + LimbIndex);
        const std::vector<PlannedInsertion> Insertions = PlanInsertions(Site, Profile.Tiers.front(), StartArc, FinishArc, SupportLength, Stream.Derive(1u));
        RamifyLimb(Site, Extent, LimbIndex, Insertions, 0u, Stream.Derive(2u));
    }
}

} // namespace Frontier::GeometrySpace::Arboreal
