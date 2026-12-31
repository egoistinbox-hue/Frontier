/*============================================================================================================================================
                                                             SHEATHEDCROWN.CPP
============================================================================================================================================*/
// 🧩 Nested sheaths, petioles leaving the column one after another, dry remains, and the inflorescence in the middle

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathedCrown.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                       LEAF STALK
//------------------------------------------------------------------------------------------------------------------------

void ConstructStalkedLeaf(
    PlantSite&                 Site,
    const StalkProfile&        Stalk,
    const BroadLamina&         Lamina,
    std::vector<SheathStation> Sheath,
    Axis3D                     Direction,
    LaminaSite                 Leaf,
    GrowthRandom               Random,
    float                      Flank)
{
    if (Sheath.empty()) return;

    // ① The stalk leaves the stem quickly and straightens afterwards; gravity adds a slow bend
    const BroadProfile& Blade      = Lamina.QueryProfile();
    const float         Dying      = Saturate(Leaf.Withering);
    const float         RibRadius  = Blade.RibRadius * Leaf.Scale;
    const float         Radius     = Stalk.PetioleRadius > 0.0f ? Stalk.PetioleRadius * Leaf.Scale : RibRadius;
    const float         Length     = std::max(0.015f, Random.SampleInterval(Stalk.PetioleLength) * Leaf.Scale) + Leaf.Submersion;
    const uint32_t      StepCount  = Site.ResolveDivisions(Length, 8u, 44u, 5.0f);
    const SheathStation Mouth      = Sheath.back();
    const float         Arch       = Stalk.PetioleArch * Site.Configuration.Arch * Random.NextBetween(0.6f, 1.4f) * RadiansPerDegree / static_cast<float>(StepCount);
    const bool          RoundCondition = Stalk.PetioleOpening > 150.0f;
    LeafBasis           Pose       = Mouth.Pose;
    const Axis3D        Cross      = EvaluateCross(Pose.Heading, Direction);
    const float         Sine       = EvaluateLength(Cross);
    const Axis3D        Hinge      = Sine > 1.0e-4f ? Cross * (1.0f / Sine) : Pose.Sideways * -1.0f;
    const float         Separation = std::atan2(Sine, EvaluateDot(Pose.Heading, Direction));
    const Axis3D        Outer      = Blend(Stalk.PetiolePigment, Leaf.WitheredTint, Dying);
    const Axis3D        Inner      = Blend(Stalk.PetioleGroove, Leaf.WitheredTint * 1.1f, Dying);
    float               Released   = 0.0f;
    for (uint32_t StepIndex = 1u; StepIndex <= StepCount; ++StepIndex)
    {
        const float s       = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
        const float Reached = (1.0f - std::exp(-s / 0.30f)) / (1.0f - std::exp(-1.0f / 0.30f));
        Pose.Heading = RotateAround(Pose.Heading, Hinge, Separation * (Reached - Released));
        Pose.Facing  = RotateAround(Pose.Facing, Hinge, Separation * (Reached - Released));
        Released     = Reached;
        const Axis3D Level = EvaluateCross(Pose.Heading, SkywardAxis);
        const float  Steep = EvaluateLength(Level);
        if (Steep > 0.05f && Pose.Heading.Z > -0.8f)
        {
            Pose.Heading = RotateAround(Pose.Heading, Level * (-1.0f / Steep), Arch);
            Pose.Facing  = RotateAround(Pose.Facing, Level * (-1.0f / Steep), Arch);
        }
        Pose.Heading  = NormalizeAxis(Pose.Heading, Mouth.Pose.Heading);
        Pose.Facing   = NormalizeAxis(RejectFrom(Pose.Facing, Pose.Heading), Mouth.Pose.Facing);
        Pose.Sideways = EvaluateCross(Pose.Heading, Pose.Facing);
        Pose.Origin   = Pose.Origin + Pose.Heading * (Length / static_cast<float>(StepCount));

        const float   Leaving = EvaluateRamp(0.0f, 0.46f, s);
        const float   Joining = RoundCondition ? 0.0f : EvaluateRamp(0.80f, 1.0f, s);
        const float   Swelling = 1.0f + Stalk.Pulvinus * std::exp(-std::pow((s - 0.965f) / 0.035f, 2.0f));
        SheathStation Station {};
        Station.Pose            = Pose;
        Station.Radius          = Blend(Mouth.Radius, Blend(Radius * Blend(1.35f, 1.0f, s) * Swelling, RibRadius, Joining), Leaving);
        Station.HalfOpening     = Blend(Mouth.HalfOpening, Blend(Stalk.PetioleOpening, Blade.RibOpening, Joining) * RadiansPerDegree, EvaluateRamp(0.0f, 0.55f, s));
        Station.Thickness       = Blend(Mouth.Thickness, Blend(Stalk.PetioleWall, Blade.RibWall, Joining) * Station.Radius, Leaving);
        Station.MarginThickness = Blend(Mouth.MarginThickness, (RoundCondition ? Stalk.PetioleWall : 0.16f) * Station.Radius, Leaving);
        Station.OuterPigment    = Blend(Mouth.OuterPigment, Outer, EvaluateRamp(0.0f, 0.40f, s));
        Station.InnerPigment    = Blend(Mouth.InnerPigment, Inner, EvaluateRamp(0.0f, 0.40f, s));
        Sheath.push_back(Station);
    }
    float Girth = 0.0f;
    for (const SheathStation& Station : Sheath) Girth = std::max(Girth, 2.0f * Station.HalfOpening * Station.Radius);
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    ConstructSheath(Site, Sheath, Site.ResolveDivisions(Girth, 7u, 30u, 3.4f), Site.RegisterOrgan(OrganCategory::Petiole, Leaf.ShootIndex));
    MottleStem(Site, Stalk.Mottle, FirstVertex, Random.NextBits());

    // ② The midrib starts in the middle of the stalk, whatever the angle between both
    Leaf.Basis = Pose;
    const Axis3D Centre = Pose.Origin + Pose.Facing * RibRadius;
    // 📝 A rolled leaf stands on its stalk like a spear; the joint only bends while the blade opens
    const float Opened = Blade.VernationAge > 0.0f ? EvaluateRamp(0.65f * Blade.VernationAge, 1.35f * Blade.VernationAge, Leaf.Age) : 1.0f;
    PitchBasis(Leaf.Basis, Random.SampleInterval(Stalk.BladeTurn) * Opened * (Dying > 0.95f ? 0.2f : 1.0f) * RadiansPerDegree);
    Leaf.Basis.Facing   = RotateAround(Leaf.Basis.Facing, Leaf.Basis.Heading, Flank * Random.SampleInterval(Stalk.BladeRoll) * Opened * RadiansPerDegree);
    Leaf.Basis.Sideways = EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
    Leaf.Basis.Origin   = Centre - Leaf.Basis.Facing * RibRadius;
    Lamina.ConstructLamina(Site, Leaf, Random.Derive(1u));
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SHEATHED CROWN
//------------------------------------------------------------------------------------------------------------------------

void SheathedCrownGrowth::Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const
{
    if (Profile.Lamina == nullptr) return;

    // 📝 The first shoot of a suckering clump is always the grown plant from which the others sprouted
    if (Profile.JuvenileVigour > 0.0f && Shoot.ShootIndex == 0u) Shoot.Vigour = std::max(Shoot.Vigour, 1.0f);

    const StandConfiguration& Settings  = Site.Configuration;
    const StalkProfile&       Stalk     = Profile.Stalk;
    const float               Stature   = Settings.Stature * Shoot.Vigour;
    const float               Wildness  = Settings.Variation;
    const bool                Sucker    = Shoot.Vigour < Profile.JuvenileVigour;
    const uint32_t            LeafCount = std::max(2u, static_cast<uint32_t>(static_cast<float>(Random.SampleCount(Profile.LeafCount, 2u)) * Settings.LeafCount * (Sucker ? 0.62f : 1.0f) + 0.5f));
    const float               Trunk     = std::max(0.0f, Random.SampleInterval(Profile.Trunk.Height)) * Stature;
    const float               Reach     = std::max(0.02f, Random.SampleInterval(Profile.SheathLength)) * Stature;
    const float               Total     = Trunk + Reach;
    const float               Depth     = Site.Species.WaterDepth > 0.0f ? std::max(0.0f, Site.WaterElevation - Shoot.Position.Z) : 0.0f;

    // ① Axis of the shoot
    AxisPosture Posture {};
    Posture.Fall   = std::max(0.0f, Random.SampleInterval(Profile.StemArch)) * Settings.Arch * RadiansPerDegree;
    Posture.Onset  = 2.3f;
    Posture.Wander = 0.05f * Wildness;
    const Axis3D    Leaning = FormulateHorizontal(Shoot.Azimuth + 1.3f);
    const AxisTrace Stem    = TraceAxis(FormulateTilted(Shoot.Position, SkywardAxis, Leaning, std::max(0.0f, Random.SampleInterval(Profile.LeanAngle)) * Wildness * RadiansPerDegree), Total, 28u, Posture, Random);
    const auto EvaluateStem = [&](float Climb)
    {
        LeafBasis Pose = Stem.EvaluatePose(Climb / Total);
        if (Climb < 0.0f) Pose.Origin = Pose.Origin + Pose.Heading * Climb;
        return Pose;
    };
    const auto EvaluateGirth = [&](float Climb)
    {
        if (Climb < Trunk) return Stature * Blend(Profile.Trunk.FootRadius, Profile.Trunk.TipRadius, Saturate(Climb / std::max(0.01f, Trunk)));
        const float s = Saturate((Climb - Trunk) / Reach);
        return Stature * Blend(Profile.FootRadius, Profile.TipRadius, std::pow(s, Profile.Taper)) * (1.0f + Profile.Belly * std::exp(-std::pow((s - 0.13f) / 0.20f, 2.0f)));
    };
    if (Trunk > 0.0f) ConstructScarredTrunk(Site, Profile.Trunk, Stem, Trunk, Stature, Random, Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex));

    // 📝 A sheath follows the column at its own depth. Peel lifts its upper end off the column, as dry sheaths do
    const auto TraceSheath = [&](float Insertion, float Departure, float Inset, Axis3D Radial, float FootOpening, float MouthOpening, float Wall, float Peel, Axis3D FootPigment, Axis3D Pigment, Axis3D Lining)
    {
        const uint32_t             StepCount = Site.ResolveDivisions(Departure - Insertion, 4u, 44u, 9.0f);
        std::vector<SheathStation> Sheath;
        Sheath.reserve(StepCount + 48u);
        for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
        {
            const float     s       = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
            const float     Climb   = Blend(Insertion, Departure, s);
            const LeafBasis Axis    = EvaluateStem(Climb);
            const Axis3D    Outward = NormalizeAxis(RejectFrom(Radial, Axis.Heading), Axis.Facing);
            const float     Girth   = std::max(0.004f, EvaluateGirth(std::max(0.0f, Climb)) - Inset);
            SheathStation   Station {};
            Station.Pose.Origin     = Axis.Origin + Outward * (Girth + Peel * s * s * s);
            Station.Pose.Heading    = Axis.Heading;
            Station.Pose.Facing     = Outward * -1.0f;
            Station.Pose.Sideways   = EvaluateCross(Station.Pose.Heading, Station.Pose.Facing);
            Station.Radius          = Girth;
            Station.HalfOpening     = Blend(FootOpening, MouthOpening, EvaluateRamp(0.25f, 1.0f, s)) * RadiansPerDegree;
            Station.Thickness       = std::min(Wall, 0.8f * Girth);
            Station.MarginThickness = 0.14f * Station.Thickness;
            Station.OuterPigment    = Blend(FootPigment, Pigment, EvaluateRamp(0.0f, 0.30f, (Climb - std::max(0.0f, Insertion)) / Reach));
            Station.InnerPigment    = Lining;
            Sheath.push_back(Station);
        }
        return Sheath;
    };

    // ② Living leaves, newest inside. Every older leaf departs lower and leans further out
    const float Wall   = Stalk.SheathWall * Stature;
    float       Lowest = Trunk + Reach;
    for (uint32_t LeafIndex = 0u; LeafIndex < LeafCount; ++LeafIndex)
    {
        GrowthRandom Stream    = Random.Derive(32u + LeafIndex);
        const float  Age       = (static_cast<float>(LeafIndex) + 0.5f) / static_cast<float>(LeafCount);
        const float  Azimuth   = Shoot.Azimuth + (Profile.Divergence * static_cast<float>(LeafIndex) + Profile.DivergenceDrift * Wildness * Stream.NextSigned()) * RadiansPerDegree;
        const Axis3D Radial    = FormulateHorizontal(Azimuth);
        const float  Insertion = Trunk > 0.0f ? std::max(0.0f, Trunk - Profile.InsertionSpan * Stature * Age) : -0.05f;
        const float  Departure = std::max(Insertion + 0.02f, std::max(0.0f, Insertion) + Reach * (1.0f - Profile.Stagger * Age + 0.02f * Wildness * Stream.NextSigned()));
        const float  Inset     = std::min(0.62f * EvaluateGirth(Departure), 0.92f * Wall * static_cast<float>(LeafCount - 1u - LeafIndex));
        const float  Opening   = std::max(1.0f, Blend(Profile.YoungOpening, Profile.OldOpening, std::pow(Age, 0.85f)) + 6.0f * Wildness * Stream.NextSigned()) * RadiansPerDegree;
        Lowest = std::min(Lowest, Departure);

        LaminaSite Leaf {};
        Leaf.ShootIndex   = Shoot.ShootIndex;
        Leaf.Age          = Age;
        Leaf.Scale        = Stature * std::max(0.3f, Profile.LeafScale.Mean + Profile.LeafScale.Deviation * Wildness * Stream.NextSigned()) * Blend(Profile.YoungScale, Blend(1.0f, Profile.OldScale, Age), EvaluateRamp(0.0f, 0.28f, Age));
        Leaf.Breadth      = Sucker ? Profile.JuvenileBreadth : 1.0f;
        Leaf.Pigment      = Site.SelectLaminaPigment(Age, Stream, Leaf.Withering);
        Leaf.Withering    = std::min(Leaf.Withering, 0.78f);
        Leaf.WitheredTint = Site.Species.Pigment.Withered * Stream.NextBetween(0.8f, 1.15f);
        Leaf.Submersion   = Depth;
        const Axis3D Heading = EvaluateStem(Departure).Heading;
        const Axis3D Outward = NormalizeAxis(RejectFrom(Radial, Heading), Radial);
        ConstructStalkedLeaf(Site, Stalk, *Profile.Lamina, TraceSheath(Insertion, Departure, Inset, Radial, Stalk.SheathOpening, Stalk.MouthOpening, Wall, 0.0f, Profile.FootPigment, Stalk.SheathPigment, Stalk.SheathLining),
            NormalizeAxis(Heading * std::cos(Opening) + Outward * std::sin(Opening), Heading), Leaf, Stream.Derive(1u), (LeafIndex & 1u) != 0u ? 1.0f : -1.0f);
    }

    // ③ Dry leaves fold at the mouth of their sheath and hang against the column
    const uint32_t      DryVertex = static_cast<uint32_t>(Site.Stems.Vertices.size());
    const MottleProfile Fibres    { .Pigment = Profile.StubPigment * 0.42f, .Share = 0.46f, .Extent = std::max(0.0025f, 0.085f * Profile.FootRadius * Stature), .Stretch = 15.0f };
    const uint32_t DeadCount = Sucker ? 0u : static_cast<uint32_t>(std::max(0.0f, Random.SampleInterval(Profile.DeadLeafCount) * (1.0f + 1.6f * Settings.Senescence)) + 0.5f);
    StalkProfile   Withered  = Stalk;
    Withered.SheathPigment = Withered.PetiolePigment = Profile.StubPigment;
    Withered.SheathLining  = Withered.PetioleGroove = Profile.StubPigment * 1.25f;
    Withered.Mottle        = {};
    for (uint32_t DeadIndex = 0u; DeadIndex < DeadCount; ++DeadIndex)
    {
        GrowthRandom Stream    = Random.Derive(512u + DeadIndex);
        const Axis3D Radial    = FormulateHorizontal(Shoot.Azimuth + Profile.Divergence * static_cast<float>(LeafCount + DeadIndex) * RadiansPerDegree + 0.3f * Stream.NextSigned());
        const float  Departure = std::max(0.05f, Lowest * (0.95f - 0.07f * static_cast<float>(DeadIndex)));
        const float  Insertion = Trunk > 0.0f ? std::max(0.0f, std::min(Trunk, Departure) - 0.05f) : 0.45f * Departure;
        const float  Opening   = Stream.NextBetween(148.0f, 166.0f) * RadiansPerDegree;
        LaminaSite   Leaf      {};
        Leaf.ShootIndex   = Shoot.ShootIndex;
        Leaf.Age          = 1.0f;
        Leaf.Scale        = Stature * Stream.NextBetween(0.70f, 0.88f);
        Leaf.Breadth      = Stream.NextBetween(0.34f, 0.52f); // 📝 Dry tissue shrivels to less than half of its width
        Leaf.Withering    = 1.3f;
        Leaf.WitheredTint = Profile.StubPigment * Stream.NextBetween(0.72f, 1.10f);
        Leaf.Pigment      = Leaf.WitheredTint;
        ConstructStalkedLeaf(Site, Withered, *Profile.Lamina, TraceSheath(Insertion, Departure, -0.5f * Wall, Radial, 0.8f * Stalk.SheathOpening, 0.7f * Stalk.MouthOpening, 0.4f * Wall, 0.0f, Profile.StubPigment, Profile.StubPigment, Withered.SheathLining),
            NormalizeAxis(SkywardAxis * std::cos(Opening) + Radial * std::sin(Opening), Radial), Leaf, Stream.Derive(1u));
    }

    // ④ Papery sheath remains; their edges have come loose
    for (uint32_t StubIndex = 0u; StubIndex < Profile.StubCount && !Sucker; ++StubIndex)
    {
        GrowthRandom Stream    = Random.Derive(768u + StubIndex);
        const Axis3D Radial    = FormulateHorizontal(Stream.NextUnit() * τ);
        const float  Insertion = Trunk > 0.0f ? std::max(0.0f, Trunk - Profile.InsertionSpan * Stature * Stream.NextBetween(0.9f, 1.8f)) : -0.03f;
        const float  Departure = std::max(0.0f, Insertion) + Reach * Stream.NextBetween(0.16f, 0.62f);
        const Axis3D Tint      = Profile.StubPigment * Stream.NextBetween(0.62f, 1.35f);
        const float  Loose     = Stream.NextBetween(0.0f, 1.0f);
        const std::vector<SheathStation> Sheath = TraceSheath(Insertion, Departure, -Wall * (0.5f + 0.35f * static_cast<float>(StubIndex % 4u)), Radial, Stream.NextBetween(95.0f, 150.0f), Stream.NextBetween(26.0f, 70.0f), 0.28f * Wall, 0.9f * Loose * Loose * Profile.FootRadius * Stature, Tint * 0.7f, Tint, Tint * 1.3f);
        ConstructSheath(Site, Sheath, Site.ResolveSegments(12u, 5u), Site.RegisterOrgan(OrganCategory::Stool, Shoot.ShootIndex));
    }

    MottleStem(Site, Fibres, DryVertex, Random.Derive(9u).NextBits());

    // ⑤ Inflorescence
    if (Profile.Bloom != nullptr && !Sucker && Random.NextChance(Profile.BloomShare * Settings.Flowering))
    {
        const LeafBasis Crown = EvaluateStem(Total);
        BloomSite       Bloom {};
        Bloom.Basis      = FormulateTilted(Crown.Origin, Crown.Heading, FormulateHorizontal(Shoot.Azimuth + 0.5f * Profile.Divergence * RadiansPerDegree + 0.4f * Random.NextSigned()), Profile.BloomLean * RadiansPerDegree);
        Bloom.Scale      = Stature * Random.NextBetween(0.93f, 1.07f);
        Bloom.ShootIndex = Shoot.ShootIndex;
        Profile.Bloom->ConstructBloom(Site, Bloom, Random.Derive(7u));
    }

    // 📝 Following rules, such as flower scapes in the leaf axils, start at the crown instead of the soil
    if (Trunk > 0.0f) Shoot.Position = EvaluateStem(Trunk).Origin;
}

} // namespace Frontier::GeometrySpace::Herbaceous
