/*============================================================================================================================================
                                                               ROOTGROWTH.CPP
============================================================================================================================================*/
// 🧩 Path construction for runners, stilt arches, droppers, strangler lattices and knees; all follow the sampled ground elevation

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/RootGrowth.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Longest root, in diameters. Runners lie on the soil, stilts carry load, droppers only hang
constexpr float SurfaceSlenderness = 30.0f;  // [-] - Runners over the soil
constexpr float StiltSlenderness   = 58.0f;  // [-] - Arches and pillars standing in the ground
constexpr float HangingSlenderness = 210.0f; // [-] - Free droppers under tension

// Locate the leading bole: the first limb borne by the ground.
[[nodiscard]] uint32_t LocateLeadingBole(const GrowthSite& Site) noexcept
{
    for (uint32_t LimbIndex = 0u; LimbIndex < Site.Limbs.QueryLimbCount(); ++LimbIndex)
    {
        const Limb& Entry = Site.Limbs.QueryLimb(LimbIndex);
        if (Entry.Category == LimbCategory::Bole && Entry.SupportIndex == AbsoluteBoundaryIndex) return LimbIndex;
    }
    return AbsoluteBoundaryIndex;
}

// Find the arc length at which a limb first climbs past an elevation above ground.
[[nodiscard]] float ResolveArcAtElevation(const GrowthSite& Site, uint32_t LimbIndex, float Elevation)
{
    float Preceding = 0.0f;
    for (const LimbStation& Station : Site.Limbs.ExtractStations(LimbIndex))
    {
        if (Station.Position.Z - Site.EvaluateGround(Station.Position.X, Station.Position.Y) >= Elevation)
        {
            return 0.5f * (Preceding + Station.ArcLength);
        }
        Preceding = Station.ArcLength;
    }
    return Preceding * 0.5f;
}

[[nodiscard]] uint32_t ScaleCount(uint32_t Count, float Multiplier) noexcept
{
    return static_cast<uint32_t>(static_cast<float>(Count) * Multiplier + 0.5f);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      SURFACE ROOTS
//------------------------------------------------------------------------------------------------------------------------

void SurfaceRootGrowth::GrowRun(GrowthSite& Site, const RootRun& Run, GrowthRandom Random) const
{
    constexpr float StepLength = 0.11f; // [m] - Station spacing along the run

    const uint32_t   StepCount    = std::clamp(static_cast<uint32_t>(std::ceil(Run.Length / StepLength)), 6u, 160u);
    const float      Δρ           = Run.Length / static_cast<float>(StepCount);
    const uint32_t   MeanderSeed  = Random.NextBits();
    const uint32_t   HeaveSeed    = Random.NextBits();
    const float      Phase        = Random.NextUnit() * 32.0f;
    const LimbSample Origin       = Site.Limbs.EvaluateSample(Run.SupportIndex, Run.SupportArc);
    const float      TipRadius    = std::max(0.006f, 0.10f * Run.Radius);

    // 📝 Riding height above the soil: half exposed at first, then sinking until the root has vanished
    const auto EvaluateRide = [&](float Fraction)
    {
        const float Radius = Blend(TipRadius, Run.Radius, std::pow(std::max(0.0f, 1.0f - Fraction), 0.8f));
        return Radius * Blend(0.35f, -1.7f, EvaluateRamp(Profile.ExposedShare, 1.0f, Fraction)) - 0.05f * EvaluateRamp(0.7f, 1.0f, Fraction);
    };

    float Azimuth = Run.Azimuth;
    float X       = Origin.Position.X;
    float Y       = Origin.Position.Y;
    const float InsertionHeight = Origin.Position.Z - Site.EvaluateGround(X, Y) - EvaluateRide(0.0f);

    std::vector<Axis3D> Path;
    Path.reserve(StepCount + 1u);
    Path.push_back(Origin.Position);
    for (uint32_t StepIndex = 1u; StepIndex <= StepCount; ++StepIndex)
    {
        const float ρ        = static_cast<float>(StepIndex) * Δρ;
        const float Fraction = std::min(1.0f, ρ / Run.Length);
        const float Outside  = std::max(0.0f, ρ - Run.Hidden);
        const float Freedom  = EvaluateRamp(0.0f, Run.Descent * 1.4f, Outside);
        Azimuth += EvaluateWander(Phase + ρ * 1.1f, MeanderSeed) * Profile.Meander * RadiansPerDegree * Δρ * (0.35f + 0.65f * Freedom) * Site.Configuration.Gnarl;
        X       += std::cos(Azimuth) * Δρ;
        Y       += std::sin(Azimuth) * Δρ;

        const float Descent = InsertionHeight * std::exp(-std::pow(Outside / std::max(0.05f, Run.Descent), 1.5f));
        const float Heave   = Profile.Undulation * EvaluateWander(Phase + ρ * 0.85f, HeaveSeed) * Freedom * (1.0f - EvaluateRamp(0.6f, 0.95f, Fraction));
        Path.push_back({ X, Y, Site.EvaluateGround(X, Y) + EvaluateRide(Fraction) + Descent + Heave });
    }

    Limb Root {};
    Root.SupportIndex      = Run.SupportIndex;
    Root.SupportArcLength  = Run.SupportArc;
    Root.Category          = LimbCategory::SurfaceRoot;
    Root.RamificationOrder = static_cast<uint8_t>(1u + Run.ForkLevel);
    Root.PrescribedRadius  = Run.Radius;
    Root.TipRadius         = TipRadius;
    Root.TaperExponent     = 0.8f;
    Root.SectionAspect     = Run.Aspect;
    Root.StreamSalt        = Random.NextBits();
    const uint32_t RootIndex = Site.Limbs.AppendLimb(Root, Path);
    if (Run.ForkLevel >= Profile.ForkLevels) return;

    // 📝 Forks leave alternately left and right while the bearing root is still exposed
    const float RootLength = Site.Limbs.MeasureLength(RootIndex);
    float       Side       = Random.NextChance(0.5f) ? 1.0f : -1.0f;
    float       Fraction   = Random.NextBetween(0.30f, 0.44f);
    for (uint32_t ForkIndex = 0u; ForkIndex < 3u && Fraction < 0.78f; ++ForkIndex)
    {
        if (Random.NextChance(Profile.ForkShare))
        {
            const Axis3D Heading = Site.Limbs.EvaluateSample(RootIndex, RootLength * Fraction).Heading;
            RootRun      Fork {};
            Fork.SupportIndex = RootIndex;
            Fork.SupportArc   = RootLength * Fraction;
            Fork.Azimuth      = std::atan2(Heading.Y, Heading.X) + Side * Random.NextBetween(32.0f, 58.0f) * RadiansPerDegree;
            Fork.Length       = Run.Length * (1.0f - Fraction) * Random.NextBetween(0.55f, 1.05f);
            Fork.Radius       = Blend(TipRadius, Run.Radius, std::pow(1.0f - Fraction, 0.8f)) * Random.NextBetween(0.50f, 0.74f);
            Fork.Descent      = 0.35f;
            Fork.Aspect       = Blend(1.0f, Run.Aspect, 0.35f);
            Fork.ForkLevel    = Run.ForkLevel + 1u;
            Fork.Radius       = std::max(Fork.Radius, 0.5f * Fork.Length / SurfaceSlenderness);
            if (Fork.Length > 0.35f && Fork.Radius < 0.8f * Run.Radius) GrowRun(Site, Fork, Random.Derive(8u + ForkIndex));
            Side = -Side;
        }
        Fraction += Random.NextBetween(0.13f, 0.24f);
    }
}

void SurfaceRootGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const uint32_t             BoleIndex = LocateLeadingBole(Site);
    const GrowthConfiguration& Settings  = Site.Configuration;
    if (BoleIndex == AbsoluteBoundaryIndex || Settings.RootExposure < 0.05f) return;

    for (std::size_t LobeIndex = 0u; LobeIndex < Site.ButtressLobes.size(); ++LobeIndex)
    {
        const ButtressLobe Lobe   = Site.ButtressLobes[LobeIndex];
        GrowthRandom       Stream = Random.Derive(LobeIndex);
        const float        Vigour = 0.55f + 0.5f * Lobe.Prominence;

        RootRun Run {};
        Run.SupportIndex = BoleIndex;
        Run.SupportArc   = ResolveArcAtElevation(Site, BoleIndex, Profile.Emergence * Settings.Stature * Vigour);
        Run.Azimuth      = Lobe.Azimuth;
        // 📝 Reach counts from the bark, not from the pith: a swollen foot would otherwise swallow its own roots
        Run.Hidden       = 0.92f * Site.EvaluateFootRadius(Lobe.Azimuth, Profile.Emergence * Settings.Stature * Vigour);
        Run.Length       = std::max(0.8f, Stream.SampleInterval(Profile.Reach)) * Settings.Stature * Vigour * (0.35f + 0.65f * Settings.RootExposure)
                         + Run.Hidden;
        Run.Radius       = Site.Character.BoleRadius * Stream.SampleInterval(Profile.RadiusRatio) * Vigour * (0.6f + 0.4f * Settings.RootExposure);
        Run.Descent      = Profile.DescentLength * Settings.Stature * (0.6f + 0.4f * Settings.BasalFlare);
        Run.Aspect       = Profile.SectionAspect;
        GrowRun(Site, Run, Stream.Derive(1u));
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROP ROOTS
//------------------------------------------------------------------------------------------------------------------------

void PropRootGrowth::GrowArch(GrowthSite& Site, const RootArch& Request, GrowthRandom Random) const
{
    const LimbSample Origin = Site.Limbs.EvaluateSample(Request.SupportIndex, Request.SupportArc);

    // 📝 A longer arch must be a stouter arch; where the bearing root is too slim to allow that, the arch lands closer instead
    RootArch    Arch    = Request;
    const float Drop    = std::max(0.12f, Origin.Position.Z - Site.EvaluateGround(Origin.Position.X, Origin.Position.Y));
    const float Ceiling = Arch.ForkLevel > 0u ? 0.80f * Site.Limbs.QueryLimb(Arch.SupportIndex).PrescribedRadius : 0.55f * Site.Character.BoleRadius;
    Arch.Radius = std::min(std::max(Arch.Radius, 0.5f * 1.12f * (Arch.Reach + Drop) / StiltSlenderness), Ceiling);
    Arch.Reach  = std::min(Arch.Reach, std::max(0.12f, 2.0f * StiltSlenderness * Arch.Radius / 1.12f - Drop));
    if ((Arch.Reach + Drop) > 2.6f * StiltSlenderness * Arch.Radius) return;

    const float      Ground     = Site.EvaluateGround(Origin.Position.X + std::cos(Arch.Azimuth) * Arch.Reach, Origin.Position.Y + std::sin(Arch.Azimuth) * Arch.Reach);
    const float      Insertion  = std::max(0.12f, Origin.Position.Z - Ground);
    const float      Extent     = Arch.Reach + Insertion;
    const uint32_t   StepCount  = std::clamp(static_cast<uint32_t>(std::ceil(Extent / 0.075f)), 8u, 90u);
    const bool       Suspended  = Arch.ForkLevel > 0u && Random.NextChance(Profile.SuspendedShare);
    const float      Finish     = Suspended ? Random.NextBetween(0.45f, 0.75f) : 1.0f;
    const uint32_t   SwaySeed   = Random.NextBits();
    const uint32_t   HeaveSeed  = Random.NextBits();
    const float      Phase      = Random.NextUnit() * 32.0f;
    const float      Bow        = Profile.ArchLift * Insertion * Random.NextBetween(0.4f, 1.5f);
    const float      Steepness  = Random.NextBetween(1.55f, 2.90f);
    const Axis3D     Outward    = FormulateHorizontal(Arch.Azimuth);
    const Axis3D     Sideways   = FormulateHorizontal(Arch.Azimuth + 0.5f * π);

    std::vector<Axis3D> Path;
    Path.reserve(StepCount + 2u);
    for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
    {
        // 📝 Falling parabola: leaves the bole almost level and lands obliquely; Steepness decides how late it drops
        const float Parameter = Finish * static_cast<float>(StepIndex) / static_cast<float>(StepCount);
        const float Envelope  = std::sin(π * std::min(1.0f, Parameter * 1.02f));
        const float Distance  = Arch.Reach * Blend(Parameter, std::sin(0.5f * π * Parameter), 0.45f);
        const float Sway      = EvaluateWander(Phase + Extent * Parameter * 1.3f, SwaySeed) * 0.042f * Extent * Envelope * Site.Configuration.Gnarl;
        const float Heave     = EvaluateWander(Phase + Extent * Parameter * 1.5f, HeaveSeed) * 0.022f * Extent * Envelope * Site.Configuration.Gnarl;
        const float Height    = Insertion * (1.0f - std::pow(Parameter, Steepness)) + Bow * Envelope + Heave;
        Axis3D      Position  = Origin.Position + Outward * Distance + Sideways * Sway;
        Position.Z            = Ground + Height;
        Path.push_back(Position);
    }
    if (!Suspended)
    {
        const Axis3D Landing = Path.back();
        Path.push_back(Landing + Outward * 0.02f + Axis3D { 0.0f, 0.0f, -0.14f });
        Path.push_back(Landing + Outward * 0.04f + Axis3D { 0.0f, 0.0f, -0.30f });
    }

    Limb Root {};
    Root.SupportIndex      = Arch.SupportIndex;
    Root.SupportArcLength  = Arch.SupportArc;
    Root.Category          = LimbCategory::PropRoot;
    Root.RamificationOrder = static_cast<uint8_t>(1u + Arch.ForkLevel);
    Root.PrescribedRadius  = Arch.Radius;
    Root.TipRadius         = Suspended ? 0.35f * Arch.Radius : 0.78f * Arch.Radius;
    Root.StreamSalt        = Random.NextBits();
    const uint32_t RootIndex = Site.Limbs.AppendLimb(Root, Path);
    if (Arch.ForkLevel >= Profile.ForkLevels || Insertion < 0.35f) return;

    const uint32_t ForkCount  = Random.SampleCount(Profile.ForkCount);
    const float    RootLength = Site.Limbs.MeasureLength(RootIndex);
    float          Side       = Random.NextChance(0.5f) ? 1.0f : -1.0f;
    float          Fraction   = Random.NextBetween(0.30f, 0.48f);
    for (uint32_t ForkIndex = 0u; ForkIndex < ForkCount && Fraction < 0.76f; ++ForkIndex)
    {
        const LimbSample ForkSample = Site.Limbs.EvaluateSample(RootIndex, RootLength * Fraction);
        const float      Remaining  = ForkSample.Position.Z - Site.EvaluateGround(ForkSample.Position.X, ForkSample.Position.Y);
        if (Remaining > 0.22f)
        {
            RootArch Fork {};
            Fork.SupportIndex = RootIndex;
            Fork.SupportArc   = RootLength * Fraction;
            Fork.Azimuth      = Arch.Azimuth + Side * Random.NextBetween(34.0f, 78.0f) * RadiansPerDegree;
            Fork.Reach        = Arch.Reach * Random.NextBetween(0.40f, 0.85f) * std::sqrt(Remaining / Insertion) + 0.12f;
            Fork.Radius       = Arch.Radius * Random.NextBetween(0.64f, 0.77f);
            Fork.ForkLevel    = Arch.ForkLevel + 1u;
            GrowArch(Site, Fork, Random.Derive(8u + ForkIndex));
        }
        Side      = -Side;
        Fraction += Random.NextBetween(0.14f, 0.26f);
    }
}

void PropRootGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const uint32_t             LeadingIndex = LocateLeadingBole(Site);
    const uint32_t             LimbCount    = Site.Limbs.QueryLimbCount();
    const GrowthConfiguration& Settings     = Site.Configuration;
    if (LeadingIndex == AbsoluteBoundaryIndex) return;

    for (uint32_t BoleIndex = LeadingIndex; BoleIndex < (Profile.EveryStemEnabled ? LimbCount : LeadingIndex + 1u); ++BoleIndex)
    {
        const Limb& Bole = Site.Limbs.QueryLimb(BoleIndex);
        if (Bole.Category != LimbCategory::Bole || Bole.SupportIndex != AbsoluteBoundaryIndex) continue;

        GrowthRandom   Private   = BoleIndex == LeadingIndex ? Random : Random.Derive(65536u + BoleIndex);
        const uint32_t ArchCount = ScaleCount(Private.SampleCount(Profile.Count), Settings.RootExposure);
        float          Azimuth   = Private.NextUnit() * τ;
        for (uint32_t ArchIndex = 0u; ArchIndex < ArchCount; ++ArchIndex)
        {
            GrowthRandom Stream = Private.Derive(ArchIndex);
            Azimuth            += DivergenceAngle + 0.5f * Stream.NextSigned();

            const float Elevation = std::max(0.16f, Profile.Elevation.Mean + Profile.Elevation.Deviation * Stream.NextSigned()) * Settings.Stature;
            const float Climb     = Elevation / std::max(0.1f, Profile.Elevation.Mean * Settings.Stature);
            RootArch Arch {};
            Arch.SupportIndex = BoleIndex;
            Arch.SupportArc   = ResolveArcAtElevation(Site, BoleIndex, Elevation);
            Arch.Azimuth      = Azimuth;
            Arch.Reach        = std::max(0.25f, Profile.Reach.Mean + Profile.Reach.Deviation * Stream.NextSigned()) * Settings.Stature * (0.40f + 0.60f * std::min(1.1f, Climb));
            Arch.Radius       = std::max(0.005f, Stream.SampleInterval(Profile.Radius)) * Settings.Girth * Settings.Stature;
            GrowArch(Site, Arch, Stream.Derive(1u));
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       AERIAL ROOTS
//------------------------------------------------------------------------------------------------------------------------

void AerialRootGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const GrowthConfiguration& Settings = Site.Configuration;
    std::vector<uint32_t>      Boughs;
    for (uint32_t LimbIndex = 0u; LimbIndex < Site.Limbs.QueryLimbCount(); ++LimbIndex)
    {
        const Limb& Entry = Site.Limbs.QueryLimb(LimbIndex);
        if (Entry.Category == LimbCategory::Bough && Entry.RamificationOrder == 1u && Site.Limbs.MeasureLength(LimbIndex) > 1.4f) Boughs.push_back(LimbIndex);
    }
    if (Boughs.empty()) return;

    const uint32_t ClusterCount = ScaleCount(Random.SampleCount(Profile.Count), Settings.RootExposure);
    for (uint32_t ClusterIndex = 0u; ClusterIndex < ClusterCount; ++ClusterIndex)
    {
        GrowthRandom   Stream       = Random.Derive(ClusterIndex);
        const uint32_t BoughIndex   = Boughs[Stream.NextBits() % static_cast<uint32_t>(Boughs.size())];
        const float    BoughLength  = Site.Limbs.MeasureLength(BoughIndex);
        const float    Fraction     = Stream.NextBetween(0.20f, 0.84f);
        const uint32_t DropperCount = Stream.SampleCount(Profile.ClusterSize, 1u);
        const bool     PillarGrown  = Fraction < 0.62f && Stream.NextChance(Profile.PillarShare);

        for (uint32_t DropperIndex = 0u; DropperIndex < DropperCount; ++DropperIndex)
        {
            const float      ArcLength = std::clamp(BoughLength * Fraction + 0.16f * static_cast<float>(DropperIndex) * Stream.NextBetween(0.5f, 1.4f), 0.0f, BoughLength * 0.93f);
            const LimbSample Origin    = Site.Limbs.EvaluateSample(BoughIndex, ArcLength);
            const float      Drop      = Origin.Position.Z - Site.EvaluateGround(Origin.Position.X, Origin.Position.Y);
            const bool       Pillar    = PillarGrown && DropperIndex == 0u;
            if (Drop < 1.0f) continue;

            const float    Sampled   = (Pillar ? std::max(0.02f, Stream.SampleInterval(Profile.PillarRadius)) : std::max(0.004f, Stream.SampleInterval(Profile.Radius))) * Settings.Girth;
            const float    Radius    = Pillar ? std::max(Sampled, 0.5f * Drop / StiltSlenderness) : Sampled;
            const float    Length    = Pillar ? Drop + 0.35f : std::min(2.0f * HangingSlenderness * Radius, Drop * std::clamp(Stream.SampleInterval(Profile.HangingShare), 0.08f, 0.9f));
            const uint32_t StepCount = std::clamp(static_cast<uint32_t>(std::ceil(Length / 0.16f)), 5u, 90u);
            const float    Δz        = Length / static_cast<float>(StepCount);
            const uint32_t SwaySeedX = Stream.NextBits();
            const uint32_t SwaySeedY = Stream.NextBits();
            const Axis3D   Sideways  = NormalizeAxis(EvaluateCross(Origin.Heading, SkywardAxis), { 1.0f, 0.0f, 0.0f }) * (0.05f * Stream.NextSigned());

            std::vector<Axis3D> Path;
            Path.reserve(StepCount + 1u);
            for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
            {
                const float Descent = static_cast<float>(StepIndex) * Δz;
                const float Freedom = EvaluateRamp(0.1f, 1.2f, Descent) * (Pillar ? 0.13f : 0.075f);
                Path.push_back(
                {
                    Origin.Position.X + Sideways.X + EvaluateWander(Descent * 0.8f, SwaySeedX) * Freedom,
                    Origin.Position.Y + Sideways.Y + EvaluateWander(Descent * 0.8f, SwaySeedY) * Freedom,
                    Origin.Position.Z - Descent,
                });
            }

            Limb Root {};
            Root.SupportIndex      = BoughIndex;
            Root.SupportArcLength  = ArcLength;
            Root.Category          = LimbCategory::AerialRoot;
            Root.RamificationOrder = 2u;
            Root.PrescribedRadius  = Radius;
            Root.TipRadius         = Pillar ? 1.45f * Root.PrescribedRadius : 0.35f * Root.PrescribedRadius;
            Root.TaperExponent     = Pillar ? 0.35f : 0.8f;
            Root.StreamSalt        = Stream.NextBits();
            Site.Limbs.AppendLimb(Root, Path);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    STRANGLER LATTICE
//------------------------------------------------------------------------------------------------------------------------

void StranglerLatticeGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const uint32_t             BoleIndex = LocateLeadingBole(Site);
    const GrowthConfiguration& Settings  = Site.Configuration;
    if (BoleIndex == AbsoluteBoundaryIndex) return;

    const uint32_t RootCount = ScaleCount(Random.SampleCount(Profile.Count, 3u), 0.4f + 0.6f * Settings.RootExposure);
    for (uint32_t RootOrdinal = 0u; RootOrdinal < RootCount; ++RootOrdinal)
    {
        GrowthRandom Stream    = Random.Derive(RootOrdinal);
        const float  Azimuth   = τ * (static_cast<float>(RootOrdinal) + 0.35f * Stream.NextSigned()) / static_cast<float>(RootCount);
        const float  Elevation = std::max(0.9f, Stream.SampleInterval(Profile.Elevation)) * Settings.Stature;
        const float  Radius    = std::max(0.03f, Site.Character.BoleRadius * Stream.SampleInterval(Profile.RadiusRatio));

        // 📝 Creep: hug the bole while drifting sideways, step outward near the soil, then run out and dive
        const auto GrowCreeper = [&](uint32_t SupportIndex, float SupportArc, float StartAzimuth, float DriftBias, float RootRadius, uint8_t Order, GrowthRandom Private) -> uint32_t
        {
            constexpr float  Δs        = 0.13f; // [m] - Station spacing
            const LimbSample Origin    = Site.Limbs.EvaluateSample(SupportIndex, SupportArc);
            const uint32_t   DriftSeed = Private.NextBits();
            const uint32_t   RunSeed   = Private.NextBits();
            const float      Phase     = Private.NextUnit() * 32.0f;
            const float      RunOut    = std::max(0.5f, Private.SampleInterval(Profile.RunOut)) * Settings.Stature * (0.3f + 0.7f * Settings.RootExposure);

            std::vector<Axis3D> Path { Origin.Position };
            const bool          BoleBorne = SupportIndex == BoleIndex;
            float               Height    = Origin.Position.Z - Site.EvaluateGround(Origin.Position.X, Origin.Position.Y);
            const float         Summit    = Height;
            float               Heading   = StartAzimuth;
            Axis3D              Position  = Origin.Position;
            while (Height > 0.16f && Path.size() < 120u)
            {
                Height -= Δs;
                const float      Travelled = Summit - Height;
                const float      Azimuthal = StartAzimuth + Profile.Wander * EvaluateWander(Phase + Travelled * 0.62f, DriftSeed) * EvaluateRamp(0.0f, 0.9f, Travelled)
                                           + DriftBias * EvaluateRamp(0.0f, 1.1f, Travelled);
                const LimbSample Pith      = Site.Limbs.EvaluateSample(BoleIndex, ResolveArcAtElevation(Site, BoleIndex, std::max(0.0f, Height)));
                const float      Hug       = Site.Character.BoleRadius * 0.93f + 0.42f * RootRadius + 0.55f * Settings.BasalFlare * std::exp(-std::max(0.0f, Height) / 0.42f);
                const float      Depart    = BoleBorne ? EvaluateRamp(0.0f, 0.42f, Travelled) : 1.0f;
                Heading  = Azimuthal;
                Position = { Pith.Position.X + std::cos(Azimuthal) * Hug * Depart, Pith.Position.Y + std::sin(Azimuthal) * Hug * Depart, Pith.Position.Z };
                Position.Z = Site.EvaluateGround(Position.X, Position.Y) + Height;
                if (!BoleBorne)
                {
                    // 📝 Connecting roots leave their support gradually instead of jumping to the bole surface
                    Position = Blend(Origin.Position - Axis3D { 0.0f, 0.0f, Travelled }, Position, EvaluateRamp(0.0f, 0.75f, Travelled));
                }
                Path.push_back(Position);
            }
            const uint32_t RunCount = std::max(4u, static_cast<uint32_t>(RunOut / Δs));
            const float    Landing  = Position.Z;
            for (uint32_t StepIndex = 1u; StepIndex <= RunCount; ++StepIndex)
            {
                const float Fraction = static_cast<float>(StepIndex) / static_cast<float>(RunCount);
                const float Ride     = RootRadius * Blend(0.30f, -1.9f, EvaluateRamp(0.45f, 1.0f, Fraction));
                Heading    += EvaluateWander(Phase + Fraction * RunOut, RunSeed) * 0.5f * Δs;
                Position.X += std::cos(Heading) * Δs;
                Position.Y += std::sin(Heading) * Δs;
                const float Ground = Site.EvaluateGround(Position.X, Position.Y);
                Position.Z  = Blend(Landing, Ground + Ride, EvaluateRamp(0.0f, 0.35f, Fraction));
                Path.push_back(Position);
            }

            Limb Root {};
            Root.SupportIndex      = SupportIndex;
            Root.SupportArcLength  = SupportArc;
            Root.Category          = LimbCategory::AerialRoot;
            Root.RamificationOrder = Order;
            Root.PrescribedRadius  = RootRadius;
            Root.TipRadius         = 0.12f * RootRadius;
            Root.TaperExponent     = 0.42f;
            Root.StreamSalt        = Private.NextBits();
            return Site.Limbs.AppendLimb(Root, Path);
        };

        const uint32_t RootIndex = GrowCreeper(BoleIndex, ResolveArcAtElevation(Site, BoleIndex, Elevation), Azimuth, 0.0f, Radius, 1u, Stream.Derive(1u));
        if (Stream.NextChance(Profile.ForkShare))
        {
            // 📝 Diagonal cross roots are what turns separate strands into the lattice of a mature strangler
            const float  ForkArc = Site.Limbs.MeasureLength(RootIndex) * Stream.NextBetween(0.12f, 0.30f);
            const Axis3D ForkAt  = Site.Limbs.EvaluateSample(RootIndex, ForkArc).Position;
            const Axis3D PithAt  = Site.Limbs.EvaluateSample(BoleIndex, ResolveArcAtElevation(Site, BoleIndex, std::max(0.1f, ForkAt.Z))).Position;
            const float  Local   = std::atan2(ForkAt.Y - PithAt.Y, ForkAt.X - PithAt.X);
            const float  Drift   = Stream.NextBetween(0.55f, 1.15f) * (Stream.NextChance(0.5f) ? 1.0f : -1.0f);
            GrowCreeper(RootIndex, ForkArc, Local, Drift, 0.66f * Radius, 2u, Stream.Derive(2u));
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       PNEUMATOPHORES
//------------------------------------------------------------------------------------------------------------------------

void PneumatophoreGrowth::Grow(GrowthSite& Site, GrowthRandom Random) const
{
    const GrowthConfiguration& Settings = Site.Configuration;
    const uint32_t             Sought   = ScaleCount(Random.SampleCount(Profile.Count), Settings.RootExposure);

    struct OccupiedDisc
    {
        float X;      // [m] - Centre
        float Y;      // [m] - Centre
        float Radius; // [m] - Footprint
    };
    std::vector<OccupiedDisc> Discs;

    const auto RaiseKnee = [&](float X, float Y, float Height, GrowthRandom Private)
    {
        const float    Ground    = Site.EvaluateGround(X, Y);
        const float    Radius    = (Profile.Slenderest + Profile.Stoutness * std::pow(Height, 0.8f)) * Private.NextBetween(0.78f, 1.28f);
        const uint32_t SwaySeedX = Private.NextBits();
        const uint32_t SwaySeedY = Private.NextBits();
        const float    LeanX     = 0.16f * Private.NextSigned();
        const float    LeanY     = 0.16f * Private.NextSigned();
        const uint32_t StepCount = std::clamp(static_cast<uint32_t>(Height / 0.06f), 7u, 28u);

        std::vector<Axis3D> Path;
        Path.reserve(StepCount + 1u);
        for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
        {
            const float Climb = Blend(-0.22f, Height, static_cast<float>(StepIndex) / static_cast<float>(StepCount));
            const float Sway  = 0.07f * Height * EvaluateRamp(0.0f, 0.4f, Climb);
            Path.push_back(
            {
                X + LeanX * Climb + EvaluateWander(Climb * 3.2f, SwaySeedX) * Sway,
                Y + LeanY * Climb + EvaluateWander(Climb * 3.2f, SwaySeedY) * Sway,
                Ground + Climb,
            });
        }

        Limb Knee {};
        Knee.Category          = LimbCategory::Pneumatophore;
        Knee.Termination       = LimbTermination::Rounded;
        Knee.RamificationOrder = 1u;
        Knee.PrescribedRadius  = Radius;
        Knee.TipRadius         = 0.4f * Radius;
        Knee.StreamSalt        = Private.NextBits();
        Site.Limbs.AppendLimb(Knee, Path);
        Discs.push_back({ X, Y, Radius });
        return Radius;
    };

    for (uint32_t Attempt = 0u, Raised = 0u; Attempt < Sought * 4u && Raised < Sought; ++Attempt)
    {
        GrowthRandom Stream   = Random.Derive(Attempt);
        const float  Azimuth  = Stream.NextUnit() * τ;
        const float  Distance = std::max(0.8f, Stream.SampleInterval(Profile.Distance)) * Settings.Stature + Site.Character.BoleRadius;
        const float  Height   = std::max(0.10f, Stream.SampleInterval(Profile.Height)) * Settings.Stature * std::sqrt(std::max(0.2f, Settings.RootExposure));
        const float  X        = std::cos(Azimuth) * Distance;
        const float  Y        = std::sin(Azimuth) * Distance;

        const bool Occupied = std::any_of(Discs.begin(), Discs.end(), [&](const OccupiedDisc& Disc)
        {
            return std::hypot(Disc.X - X, Disc.Y - Y) < (1.5f * Disc.Radius + 0.12f + 0.16f * Height) * Profile.Crowding;
        });
        if (Occupied) continue;

        const float Radius = RaiseKnee(X, Y, Height, Stream.Derive(1u));
        ++Raised;
        if (Stream.NextChance(Profile.TwinShare))
        {
            const float Side = Stream.NextUnit() * τ;
            RaiseKnee(X + std::cos(Side) * Radius * 1.05f, Y + std::sin(Side) * Radius * 1.05f, Height * Stream.NextBetween(0.42f, 0.80f), Stream.Derive(2u));
        }
    }
}

} // namespace Frontier::GeometrySpace::Arboreal
