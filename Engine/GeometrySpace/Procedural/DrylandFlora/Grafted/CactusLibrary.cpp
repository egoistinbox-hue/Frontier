/*============================================================================================================================================
                                                             CACTUSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Eighteen cacti of the American deserts. Rib, areole and spine counts follow Flora of North America and Anderson, The Cactus Family (2001)

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/SucculentGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Wax and dust grey the skin; reference photographs are more saturated than the tissue itself
[[nodiscard]] Axis3D DecodeSkin(uint32_t Triplet) noexcept
{
    const Axis3D Lit  = DecodePigment(Triplet);
    const float  Grey = 0.2126f * Lit.X + 0.7152f * Lit.Y + 0.0722f * Lit.Z;
    return Blend(Axis3D { Grey * 1.06f, Grey, Grey * 0.90f }, Lit, 0.74f) * 0.90f;
}

struct FunnelTones { uint32_t Tube; uint32_t Outer; uint32_t Foot; uint32_t Body; uint32_t Tip; uint32_t Anther; uint32_t Stigma; };

// Cactus flower: scaly tube, sepal-like outer whorl, two whorls of petals, many stamens and a lobed stigma.
[[nodiscard]] FlowerProfile FormulateFunnel(float Length, float Width, uint32_t PetalCount, uint32_t StamenCount, uint32_t StigmaCount, const FunnelTones& Tones, float TipShape = 1.0f)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = 0.45f * Length;
    Flower.FootRadius    = 0.075f * Length;
    Flower.ThroatRadius  = 0.17f * Width;
    Flower.TubeBulge     = 0.35f;
    Flower.TubePigment   = DecodePigment(Tones.Tube);
    Flower.ThroatPigment = DecodePigment(Tones.Foot);
    const BladeProfile Petal { .Length = 0.55f * Width, .Width = (TipShape < 0.9f ? 0.30f : 0.17f) * Width, .FootWidth = 0.42f, .Widest = 0.62f, .TipShape = TipShape, .Thickness = 0.012f * Width, .Channel = 0.22f, .Curl = 24.0f, .Ruffle = 0.08f,
                               .Foot = DecodePigment(Tones.Foot), .Body = DecodePigment(Tones.Body), .Tip = DecodePigment(Tones.Tip), .Streaks = 0.10f, .Rows = 9.0f, .Columns = 8.0f, .Roughness = 0.42f, .Translucency = 0.62f, .Grain = 0.2f };
    BladeProfile Sepal = Petal;
    Sepal.Length      *= 0.88f;
    Sepal.Width       *= 0.80f;
    Sepal.Body         = DecodePigment(Tones.Outer);
    Sepal.Tip          = DecodePigment(Tones.Outer) * 0.85f;
    Sepal.Curl         = 40.0f;
    BladeProfile Inner = Petal;
    Inner.Length      *= 0.90f;
    Flower.Whorls      = { { PetalCount, 78.0f, 7.0f, Sepal }, { PetalCount, 58.0f, 7.0f, Petal }, { PetalCount, 42.0f, 7.0f, Inner } };
    Flower.StamenCount   = StamenCount;
    Flower.StamenLength  = 0.26f * Width;
    Flower.StamenRadius  = 0.0040f * Width;
    Flower.StamenOpening = 34.0f;
    Flower.Filament      = Blend(DecodePigment(Tones.Foot), DecodePigment(0xE8E2B4u), 0.5f);
    Flower.Anther        = DecodePigment(Tones.Anther);
    Flower.StyleLength   = 0.36f * Width;
    Flower.StyleRadius   = 0.011f * Width;
    Flower.StigmaCount   = StigmaCount;
    Flower.Stigma        = DecodePigment(Tones.Stigma);
    return Flower;
}

struct ColumnPlan
{
    BodyProfile      Stem       {};
    BodyProfile      Arm        {};
    uint32_t         ArmCount   = 0u;
    float            ArmFrom    = 0.35f;
    float            ArmTo      = 0.60f;
    float            ArmReach   = 78.0f; // [°] - Angle at which an arm leaves the stem
    float            ArmSpread  = 0.35f; // [-] - Relative length variation
    float            Lean       = 0.02f;
    BlossomPlacement Blossom    {};
    RootProfile      Root       {};
};

// One stem on a taproot, with arms that leave sideways and turn to the sky.
void GrowColumn(GraftedSite& Site, const ColumnPlan& Plan)
{
    GrowthRandom       Random = Site.Random.Derive(1u);
    const GraftSeat    Seat   = GrowTaproot(Site, {}, Plan.Stem.Radius * Plan.Stem.FootShare * 0.97f, -0.10f * Plan.Stem.Radius - 0.008f, 32u, Plan.Root);
    std::vector<SeatRequest> Requests(Plan.ArmCount);
    float Turn = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Plan.ArmCount; ++Index)
    {
        Turn           += 0.381966f + 0.06f * Random.NextSigned();
        Requests[Index] = { Blend(Plan.ArmFrom, Plan.ArmTo, (static_cast<float>(Index) + Random.NextUnit()) / static_cast<float>(Plan.ArmCount)), Turn - std::floor(Turn), 0.62f * Plan.Arm.Radius };
    }
    BodyProfile Stem = Plan.Stem;
    Stem.Height     *= Random.NextBetween(0.92f, 1.08f);
    const std::vector<GraftSeat> Arms = GrowBody(Site, Seat, Stem, { .Aim = { Plan.Lean * Random.NextSigned(), Plan.Lean * Random.NextSigned(), 1.0f }, .Wander = 0.006f }, Plan.Blossom, Requests, Random);
    for (std::size_t Index = 0u; Index < Arms.size(); ++Index)
    {
        if (Arms[Index].Vacant()) continue;
        BodyProfile  Arm    = Plan.Arm;
        const float  Room   = Stem.Height * (1.0f - Requests[Index].Along);
        Arm.Height          = std::max(0.25f, std::min(Room * 1.15f, Plan.Arm.Height * (1.0f + Plan.ArmSpread * Random.NextSigned())));
        const Axis3D Radial = NormalizeAxis(RejectFrom(Arms[Index].Normal, SkywardAxis), { 1, 0, 0 });
        const Axis3D Aim    = OpenToward(SkywardAxis, Radial, Plan.ArmReach);
        (void)GrowBody(Site, Arms[Index], Arm, { .Aim = Aim, .EaseLength = 0.9f * Arm.Radius, .Fall = -ConvertDegrees(Plan.ArmReach - 2.0f), .FallOnset = 0.42f, .Wander = 0.006f, .StepCount = 48u }, Plan.Blossom, {}, Random);
    }
}

struct ClumpPlan
{
    BodyProfile      Stem       {};
    uint32_t         StemCount  = 8u;
    float            CrownRadius = 0.10f;
    float            CrownHeight = 0.05f;
    float            OuterLean  = 55.0f; // [°] - Direction in which outer stems leave the crown
    float            Upturn     = 0.9f;  // [-] - Share of that lean that is corrected upward
    float            HeightSpread = 0.3f;
    BlossomPlacement Blossom    {};
    RootProfile      Root       {};
    Axis3D           CrownPigment {};
};

// Several stems from one woody crown.
void GrowClump(GraftedSite& Site, const ClumpPlan& Plan)
{
    GrowthRandom    Random = Site.Random.Derive(2u);
    const GraftSeat Seat   = GrowTaproot(Site, {}, Plan.CrownRadius, -1.02f * Plan.CrownHeight, 28u, Plan.Root);
    const uint32_t  Columns = 32u;
    const uint32_t  Rows    = 22u;
    LoftGrid        Crown   = GrowCrown(Site, Seat, Plan.CrownRadius * 0.98f, Plan.CrownHeight, Columns, Rows, Plan.CrownPigment, TissueCategory::Bark);
    const float     Phase   = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Plan.StemCount; ++Index)
    {
        const float    Share  = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Plan.StemCount); // [0-1] - 0 centre, 1 rim
        const float    Polar  = std::sqrt(Share) * 0.88f;
        const float    Turn   = Phase + static_cast<float>(Index) * 0.381966f;
        const float    Radius = 0.42f * Plan.Stem.Radius * Plan.Stem.FootShare;
        const uint32_t Span   = std::clamp(static_cast<uint32_t>(std::lround(2.0f * Radius / (τ * Plan.CrownRadius * std::max(0.25f, Polar)) * static_cast<float>(Columns))), 3u, Columns / 4u);
        const GraftSeat Place = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * static_cast<float>(Rows - 3u) + 1.0f, Turn - std::floor(Turn), 3u, Span, 12u);
        if (Place.Vacant()) continue;
        BodyProfile  Stem   = Plan.Stem;
        Stem.Height        *= Blend(1.05f, 0.72f, Share) * (1.0f + Plan.HeightSpread * Random.NextSigned());
        const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, SkywardAxis), { 1, 0, 0 });
        const float  Lean   = Plan.OuterLean * Polar;
        (void)GrowBody(Site, Place, Stem, { .Aim = OpenToward(SkywardAxis, Radial, Lean), .EaseLength = 0.5f * Plan.Stem.Radius, .Fall = -ConvertDegrees(Lean * Plan.Upturn), .FallOnset = 0.6f, .Wander = 0.012f }, Plan.Blossom, {}, Random);
    }
    Site.Graft.Finalize(Crown);
    Site.Graft.CloseTip(Crown, 0.0f);
}

struct ThicketPlan
{
    PadProfile    Pad          {};
    uint32_t      Levels       = 4u;
    uint32_t      FirstPads    = 4u;
    float         CrownRadius  = 0.06f;
    float         Branching    = 2.2f;
    float         Lean         = 34.0f; // [°]
    FlowerProfile Flower       {};
    FruitProfile  Fruit        {};
    float         FlowerShare  = 0.5f;
    float         FruitShare   = 0.5f;
    uint32_t      EdgeOrgans   = 7u;
    RootProfile   Root         {};
};

void GrowPadChain(GraftedSite& Site, const ThicketPlan& Plan, const GraftSeat& Seat, Axis3D Aim, Axis3D Flank, uint32_t Level, GrowthRandom& Random)
{
    const bool     Last     = Level + 1u >= Plan.Levels;
    PadProfile     Pad      = Plan.Pad;
    const float    Size     = Random.NextBetween(0.84f, 1.10f) * (Last ? 0.88f : 1.0f);
    Pad.Length             *= Size;
    Pad.Width              *= Size;
    if (Level == 0u) Pad.Thickness *= 1.35f;
    const uint32_t Followers = Last ? 0u : std::max(1u, static_cast<uint32_t>(Plan.Branching + Random.NextSigned() * 0.8f + 0.5f));
    const uint32_t Edge      = Level == 0u ? 0u : (Last ? Plan.EdgeOrgans : Plan.EdgeOrgans / 3u);
    std::vector<SeatRequest> Requests {};
    for (uint32_t Index = 0u; Index < Followers; ++Index)
    {
        const float Margin = Index % 2u == 0u ? 0.0f : 0.5f;
        Requests.push_back({ Index < 2u ? Random.NextBetween(0.80f, 0.93f) : Random.NextBetween(0.58f, 0.74f), Margin, 0.5f * Pad.FootWidth });
    }
    for (uint32_t Index = 0u; Index < Edge; ++Index) Requests.push_back({ Blend(0.60f, 0.97f, (static_cast<float>(Index / 2u) + 0.7f * Random.NextUnit()) / (0.5f * static_cast<float>(Edge) + 0.5f)), Index % 2u == 0u ? 0.0f : 0.5f, 0.008f });
    const std::vector<GraftSeat> Seats = GrowPad(Site, Seat, Pad, Aim, Flank, Requests, Random);
    for (uint32_t Index = 0u; Index < Seats.size(); ++Index)
    {
        if (Seats[Index].Vacant()) continue;
        const Axis3D Outward = NormalizeAxis(Seats[Index].Centre - (Seat.Centre + Aim * (0.45f * Pad.Length)), Aim);
        if (Index < Followers)
        {
            const Axis3D Facing = NormalizeAxis(RejectFrom(Flank, Outward), SelectPerpendicular(Outward));
            const Axis3D Next   = NormalizeAxis(Outward + SkywardAxis * 0.55f + Axis3D { Random.NextSigned(), Random.NextSigned(), 0.0f } * 0.30f, Outward);
            GrowPadChain(Site, Plan, Seats[Index], Next, RotateAround(Facing, Next, Random.NextBetween(-0.9f, 0.9f)), Level + 1u, Random);
            continue;
        }
        const Axis3D Direction = NormalizeAxis(Outward + SkywardAxis * 0.25f, Outward);
        if (Random.NextChance(Plan.FlowerShare * Site.Configuration.Flowering))
        {
            GrowFlower(Site, Seats[Index], Direction, Plan.Flower, Random.NextBetween(0.88f, 1.08f), Random.NextChance(0.7f) ? Random.NextBetween(0.8f, 1.0f) : Random.NextBetween(0.0f, 0.2f), Random);
        }
        else if (Random.NextChance(Plan.FruitShare * Site.Configuration.Fruiting))
        {
            GrowFruit(Site, Seats[Index], Direction, Plan.Fruit, Random.NextBetween(0.8f, 1.1f), Random);
        }
        else
        {
            GrowAreole(Site, Seats[Index], Plan.Pad.Areole, 0.9f, Random);
        }
    }
}

void GrowThicket(GraftedSite& Site, const ThicketPlan& Plan)
{
    GrowthRandom    Random = Site.Random.Derive(3u);
    const GraftSeat Seat   = GrowTaproot(Site, {}, Plan.CrownRadius, -0.50f * Plan.CrownRadius, 24u, Plan.Root);
    LoftGrid        Crown  = GrowCrown(Site, Seat, Plan.CrownRadius, 0.55f * Plan.CrownRadius, 24u, 12u, DecodePigment(0x6E5A40u), TissueCategory::Bark);
    for (uint32_t Index = 0u; Index < Plan.FirstPads; ++Index)
    {
        const float     Turn  = (static_cast<float>(Index) + 0.3f * Random.NextUnit()) / static_cast<float>(Plan.FirstPads);
        const GraftSeat Place = Site.Graft.ClaimSeat(Crown, 6.0f, Turn, 3u, 4u, 8u);
        if (Place.Vacant()) continue;
        const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre, SkywardAxis), { 1, 0, 0 });
        GrowPadChain(Site, Plan, Place, OpenToward(SkywardAxis, Radial, Plan.Lean * Random.NextBetween(0.6f, 1.4f)), EvaluateCross(SkywardAxis, Radial), 0u, Random);
    }
    Site.Graft.Finalize(Crown);
    Site.Graft.CloseTip(Crown, 0.0f);
}

struct ChollaPlan
{
    BodyProfile   Trunk        {};
    BodyProfile   Joint        {};
    uint32_t      Levels       = 4u;
    float         Branching    = 2.6f;
    float         Opening      = 48.0f; // [°]
    float         Droop        = 0.0f;  // [-] - Negative lifts the branches
    uint32_t      TrunkBranches = 6u;
    FlowerProfile Flower       {};
    FruitProfile  Fruit        {};
    uint32_t      ChainLength  = 0u;    // [cnt] - Fruits growing from fruits (jumping cholla)
    float         EndFlowers   = 0.5f;
    RootProfile   Root         {};
};

// Fruits of the jumping cholla sprout from last year's fruits.
void GrowFruitChain(GraftedSite& Site, const ChollaPlan& Plan, const GraftSeat& Seat, uint32_t Length, GrowthRandom& Random)
{
    BodyProfile Link   = Plan.Joint;
    Link.Height        = Plan.Fruit.Length;
    Link.Radius        = Plan.Fruit.Radius;
    Link.FootShare     = 0.45f;
    Link.Crest         = Plan.Fruit.Body;
    Link.Furrow        = Plan.Fruit.Foot;
    Link.Young         = Plan.Fruit.Tip;
    Link.Areole.Radial.Count  = 2u;
    Link.Areole.Central.Count = 0u;
    Link.Areole.Radial.Length = 0.006f;
    Link.CorkShare     = 0.0f;
    const SeatRequest            Request[2] = { { 0.86f, Random.NextUnit(), 0.35f * Link.Radius }, { 0.70f, Random.NextUnit(), 0.35f * Link.Radius } };
    const std::vector<GraftSeat> Seats      = GrowBody(Site, Seat, Link, { .Aim = NormalizeAxis(Seat.Normal * 0.5f - SkywardAxis, -SkywardAxis), .EaseLength = 0.4f * Link.Height }, {}, std::span<const SeatRequest>(Request, Length > 1u ? (Random.NextChance(0.35f) ? 2u : 1u) : 0u), Random);
    ++Site.FruitCount;
    for (const GraftSeat& Next : Seats)
    {
        if (!Next.Vacant()) GrowFruitChain(Site, Plan, Next, Length - 1u, Random);
    }
}

void GrowJointChain(GraftedSite& Site, const ChollaPlan& Plan, const GraftSeat& Seat, Axis3D Aim, uint32_t Level, GrowthRandom& Random)
{
    const bool     Last      = Level + 1u >= Plan.Levels;
    BodyProfile    Joint     = Plan.Joint;
    Joint.Height            *= Random.NextBetween(0.70f, 1.15f) * (Last ? 0.85f : 1.0f);
    const uint32_t Followers = Last ? 0u : std::max(1u, static_cast<uint32_t>(Plan.Branching + 0.9f * Random.NextSigned() + 0.5f));
    const bool     Blooming  = Last && Random.NextChance(Plan.EndFlowers);
    const uint32_t Extra     = Blooming ? 2u : 0u;
    std::vector<SeatRequest> Requests {};
    float Turn = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Followers + Extra; ++Index)
    {
        Turn += 0.381966f;
        Requests.push_back({ Index == 0u ? 0.92f : Random.NextBetween(0.62f, 0.90f), Turn - std::floor(Turn), 0.42f * Joint.Radius });
    }
    const std::vector<GraftSeat> Seats = GrowBody(Site, Seat, Joint, { .Aim = Aim, .EaseLength = 0.8f * Joint.Radius, .Fall = Plan.Droop, .Wander = 0.02f }, {}, Requests, Random);
    for (uint32_t Index = 0u; Index < Seats.size(); ++Index)
    {
        if (Seats[Index].Vacant()) continue;
        if (Index < Followers)
        {
            GrowJointChain(Site, Plan, Seats[Index], NormalizeAxis(OpenToward(Aim, Seats[Index].Normal, Plan.Opening * Random.NextBetween(0.5f, 1.2f)) + SkywardAxis * 0.18f, Aim), Level + 1u, Random);
        }
        else if (Plan.ChainLength > 0u && Random.NextChance(Site.Configuration.Fruiting + 0.25f))
        {
            GrowFruitChain(Site, Plan, Seats[Index], Plan.ChainLength, Random);
        }
        else if (Random.NextChance(Site.Configuration.Flowering))
        {
            GrowFlower(Site, Seats[Index], NormalizeAxis(Aim + Seats[Index].Normal, Aim), Plan.Flower, Random.NextBetween(0.9f, 1.1f), Random.NextChance(0.75f) ? Random.NextBetween(0.8f, 1.0f) : 0.1f, Random);
        }
        else
        {
            GrowFruit(Site, Seats[Index], NormalizeAxis(Aim + Seats[Index].Normal, Aim), Plan.Fruit, Random.NextBetween(0.8f, 1.1f), Random);
        }
    }
}

void GrowCholla(GraftedSite& Site, const ChollaPlan& Plan)
{
    GrowthRandom    Random = Site.Random.Derive(4u);
    const GraftSeat Seat   = GrowTaproot(Site, {}, Plan.Trunk.Radius * Plan.Trunk.FootShare * 0.97f, -0.02f, 24u, Plan.Root);
    std::vector<SeatRequest> Requests {};
    float Turn = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Plan.TrunkBranches; ++Index)
    {
        Turn += 0.381966f;
        Requests.push_back({ Blend(0.50f, 0.94f, static_cast<float>(Index) / static_cast<float>(Plan.TrunkBranches - 1u)), Turn - std::floor(Turn), 0.46f * Plan.Joint.Radius });
    }
    const std::vector<GraftSeat> Seats = GrowBody(Site, Seat, Plan.Trunk, { .Aim = { 0.05f * Random.NextSigned(), 0.05f * Random.NextSigned(), 1.0f }, .Wander = 0.01f }, {}, Requests, Random);
    for (const GraftSeat& Place : Seats)
    {
        if (!Place.Vacant()) GrowJointChain(Site, Plan, Place, NormalizeAxis(Place.Normal + SkywardAxis * Random.NextBetween(0.35f, 1.1f), SkywardAxis), 0u, Random);
    }
}

[[nodiscard]] SpineProfile FormulateSpine(uint32_t Count, float Length, float Radius, float Opening, uint32_t Foot, uint32_t Shaft, uint32_t Tip)
{
    return { .Count = Count, .Length = Length, .Radius = Radius, .Opening = Opening, .Foot = DecodePigment(Foot), .Shaft = DecodePigment(Shaft), .Tip = DecodePigment(Tip) };
}

const RootProfile ShallowRoots { .Depth = 0.55f, .Taper = 1.7f, .LateralCount = 14u, .LateralLength = 1.60f, .LateralRadius = 0.022f, .LateralDip = 7.0f, .BranchCount = 7u, .Pigment = { 0.20f, 0.12f, 0.07f }, .TipPigment = { 0.40f, 0.28f, 0.17f } };
const RootProfile SmallRoots   { .Depth = 0.16f, .Taper = 1.5f, .LateralCount = 11u, .LateralLength = 0.34f, .LateralRadius = 0.0045f, .LateralDip = 10.0f, .BranchCount = 6u, .Pigment = { 0.23f, 0.14f, 0.08f }, .TipPigment = { 0.46f, 0.33f, 0.21f } };

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendCacti(std::vector<GraftedSpecies>& Registry)
{
    const std::string Columns = "Columnar cacti";
    const std::string Barrels = "Barrel and globe cacti";
    const std::string Pads    = "Prickly pears and chollas";

    const FlowerProfile YellowTuna = FormulateFunnel(0.070f, 0.078f, 8u, 120u, 8u, { 0x7E9850u, 0xB8A83Cu, 0xE8C83Cu, 0xF2DC48u, 0xF0CE50u, 0xE8B838u, 0x4E7E3Cu }, 0.75f);
    Registry.push_back({ "feather_cactus", [](GraftedSite& Site)
    {
        BodyProfile Stem { .Height = 0.062f, .Radius = 0.026f, .FootShare = 0.66f, .FootLength = 0.35f, .DomeHeight = 1.0f, .RibCount = 11u, .RibDepth = 0.16f, .RibSharpness = 1.5f, .RibTwist = 3.0f, .Spacing = 0.0078f, .Notch = 0.16f, .ColumnsPerRib = 6.0f,
                           .Crest = DecodeSkin(0x8CA878u), .Furrow = DecodeSkin(0x4C6C40u), .Young = DecodeSkin(0x9CB888u), .Cork = DecodePigment(0x8C7C5Cu) };
        Stem.Areole = { .Radius = 0.0018f, .Height = 0.0016f, .Wool = DecodePigment(0xF0ECE0u), .Radial = FormulateSpine(15u, 0.0115f, 0.00012f, 66.0f, 0xE8E4D8u, 0xF6F4ECu, 0xFAF8F0u), .Central = FormulateSpine(5u, 0.0095f, 0.00011f, 26.0f, 0xE8E4D8u, 0xF8F6EEu, 0xFAF8F0u) };
        Stem.Areole.Radial.Curve = 46.0f; Stem.Areole.Radial.OpeningSpread = 24.0f; Stem.Areole.Radial.LengthSpread = 0.4f; Stem.Areole.Central.Curve = -30.0f;
        const FlowerProfile Flower = FormulateFunnel(0.016f, 0.017f, 8u, 24u, 4u, { 0x9AA070u, 0xC8B4A0u, 0xF4F0DCu, 0xF6F2DEu, 0xFAF6E8u, 0xE8D060u, 0xC8D080u });
        GrowClump(Site, { .Stem = Stem, .StemCount = 11u, .CrownRadius = 0.048f, .CrownHeight = 0.022f, .OuterLean = 72.0f, .Upturn = 0.5f, .HeightSpread = 0.25f, .Blossom = { &Flower, nullptr, 0.82f, 0.94f, 0.10f, 1.0f }, .Root = { .Depth = 0.060f, .LateralCount = 10u, .LateralLength = 0.10f, .LateralRadius = 0.0012f, .BranchCount = 5u }, .CrownPigment = DecodePigment(0x8A7658u) });
    } });

    Registry.push_back({ "arizona_queen_of_night", [](GraftedSite& Site)
    {
        BodyProfile Stem { .Height = 0.92f, .Radius = 0.011f, .FootShare = 0.55f, .FootLength = 0.10f, .DomeHeight = 1.4f, .RibCount = 5u, .RibDepth = 0.28f, .RibSharpness = 1.2f, .Spacing = 0.014f, .Notch = 0.05f, .ColumnsPerRib = 8.0f,
                           .Crest = DecodeSkin(0x7E8874u), .Furrow = DecodeSkin(0x56604Eu), .Young = DecodeSkin(0x8A9A74u), .Cork = DecodePigment(0x6E6254u), .CorkShare = 0.22f, .Roughness = 0.8f };
        Stem.Areole = { .Radius = 0.0017f, .Height = 0.0010f, .Wool = DecodePigment(0x8A8278u), .Radial = FormulateSpine(7u, 0.0030f, 0.00022f, 76.0f, 0x2A2420u, 0x4A423Au, 0x1C1816u) };
        const FlowerProfile Flower = FormulateFunnel(0.200f, 0.092f, 12u, 90u, 9u, { 0x7A7858u, 0xC8B4A0u, 0xF0EED8u, 0xF8F6EEu, 0xFCFBF6u, 0xE8D070u, 0xEDE8B8u }, 1.4f);
        GrowClump(Site, { .Stem = Stem, .StemCount = 5u, .CrownRadius = 0.035f, .CrownHeight = 0.020f, .OuterLean = 46.0f, .Upturn = 0.45f, .HeightSpread = 0.35f, .Blossom = { &Flower, nullptr, 0.62f, 0.92f, 0.022f, 1.0f }, .Root = { .Depth = 0.42f, .Taper = 0.5f, .Bulge = 4.2f, .LateralCount = 9u, .LateralLength = 0.30f, .LateralRadius = 0.0030f, .BranchCount = 5u }, .CrownPigment = DecodePigment(0x6E6254u) });
    } });

    Registry.push_back({ "seven_star_rock", [](GraftedSite& Site)
    {
        GrowthRandom    Random = Site.Random.Derive(81u);
        const GraftSeat Seat   = GrowTaproot(Site, {}, 0.042f, -0.014f, 40u, { .Depth = 0.16f, .Taper = 0.6f, .Bulge = 0.5f, .LateralCount = 9u, .LateralLength = 0.16f, .LateralRadius = 0.0024f, .BranchCount = 5u });
        const RosetteProfile Head { .LeafCount = 46u, .StemRadius = 0.052f, .StemHeight = 0.014f, .DomeHeight = 0.5f, .OuterAngle = -4.0f, .InnerAngle = 46.0f, .AngleSpread = 3.0f, .OuterScale = 0.95f, .InnerScale = 0.40f,
            .Leaf = { .Length = 0.040f, .Width = 0.042f, .FootWidth = 0.72f, .Widest = 0.28f, .TipShape = 1.25f, .Thickness = 0.015f, .TipThickness = 0.30f, .Channel = 0.0f, .Keel = 0.7f, .Curl = -18.0f, .Foot = DecodeLeaf(0x9AA08Cu), .Body = DecodeLeaf(0x8A9A8Au), .Tip = DecodeLeaf(0x9A9480u), .Imprint = 0.2f, .Speckle = 0.25f, .Rows = 14.0f, .Columns = 16.0f, .Roughness = 0.85f, .Translucency = 0.02f, .Grain = 0.9f },
            .StemPigment = DecodePigment(0xD0C8B4u) };
        const GraftSeat     Centre = GrowRosette(Site, Seat, Head, 1.0f, Random);
        const FlowerProfile Flower = FormulateFunnel(0.040f, 0.044f, 10u, 50u, 7u, { 0xD8D0B8u, 0xC8A8A0u, 0xF2E8E0u, 0xF6ECEAu, 0xF4DCE4u, 0xE8C850u, 0xF0E8C8u });
        if (Site.Configuration.Flowering > 0.1f) GrowFlower(Site, Centre, SkywardAxis, Flower, 1.0f, 1.0f, Random);
        else Site.Graft.CloseSeat(Centre);
    } });

    Registry.push_back({ "santa_rita_prickly_pear", [](GraftedSite& Site)
    {
        ThicketPlan Plan { .Pad = { .Length = 0.175f, .Width = 0.170f, .Thickness = 0.015f, .FootWidth = 0.034f, .Obovate = 0.08f, .Spacing = 0.028f, .Relief = 0.05f, .Body = DecodeSkin(0x8A80A0u), .Young = DecodeSkin(0xA070A0u), .Margin = DecodeSkin(0xA458A0u), .SpinyFrom = 0.88f },
                           .Levels = 4u, .FirstPads = 4u, .CrownRadius = 0.065f, .Branching = 1.9f, .Lean = 40.0f,
                           .Flower = FormulateFunnel(0.068f, 0.076f, 8u, 110u, 8u, { 0x8C8478u, 0xC8A04Cu, 0xE8B038u, 0xF4DC48u, 0xF6E468u, 0xE8C040u, 0x6A9A48u }, 0.75f),
                           .Fruit = { .Length = 0.036f, .Radius = 0.014f, .Widest = 0.58f, .NeckRadius = 0.5f, .TipRadius = 0.72f, .Foot = DecodePigment(0x8A3A68u), .Body = DecodePigment(0x9C2860u), .Tip = DecodePigment(0xA83C68u) }, .FlowerShare = 0.55f, .FruitShare = 0.35f, .EdgeOrgans = 7u,
                           .Root = { .Depth = 0.24f, .LateralCount = 12u, .LateralLength = 0.60f, .LateralRadius = 0.0075f, .LateralDip = 9.0f, .BranchCount = 6u } };
        Plan.Pad.Areole = { .Radius = 0.0032f, .Height = 0.0018f, .Wool = DecodePigment(0x8A6A48u), .Radial = FormulateSpine(6u, 0.0034f, 0.00016f, 40.0f, 0x8A5C34u, 0xA06C40u, 0x6E4626u), .Central = FormulateSpine(1u, 0.040f, 0.0006f, 24.0f, 0x6A4430u, 0x9A7458u, 0xB09880u) };
        GrowThicket(Site, Plan);
    } });

    Registry.push_back({ "silver_cholla", [](GraftedSite& Site)
    {
        BodyProfile Joint { .Height = 0.155f, .Radius = 0.0145f, .FootShare = 0.55f, .FootLength = 0.18f, .DomeHeight = 1.2f, .RibCount = 9u, .RibDepth = 0.17f, .RibSharpness = 1.5f, .RibTwist = 3.0f, .Spacing = 0.0145f, .Notch = 0.18f, .ColumnsPerRib = 6.0f,
                            .Crest = DecodeSkin(0x88A070u), .Furrow = DecodeSkin(0x566E44u), .Young = DecodeSkin(0x98B07Cu), .Cork = DecodePigment(0x6A5A40u), .CorkShare = 0.0f };
        Joint.Areole = { .Radius = 0.0025f, .Height = 0.0016f, .Wool = DecodePigment(0xC0B494u), .Radial = FormulateSpine(6u, 0.018f, 0.00046f, 66.0f, 0xD8D4C4u, 0xECEAE0u, 0xC8BC9Cu), .Central = FormulateSpine(3u, 0.028f, 0.00056f, 32.0f, 0xD8D0BCu, 0xF0EEE4u, 0xC8B890u) };
        BodyProfile Trunk = Joint;
        Trunk.Height = 0.46f; Trunk.Radius = 0.034f; Trunk.FootShare = 1.1f; Trunk.CorkShare = 0.9f; Trunk.Spacing = 0.022f;
        GrowCholla(Site, { .Trunk = Trunk, .Joint = Joint, .Levels = 3u, .Branching = 2.6f, .Opening = 52.0f, .TrunkBranches = 8u, .Flower = FormulateFunnel(0.040f, 0.046f, 8u, 60u, 7u, { 0x8AA060u, 0xB8B050u, 0xD8D868u, 0xE8E470u, 0xE0D868u, 0xE8A840u, 0x9AB060u }),
                           .Fruit = { .Length = 0.024f, .Radius = 0.0100f, .TipRadius = 0.8f, .Foot = DecodePigment(0x9AA860u), .Body = DecodePigment(0xC0B468u), .Tip = DecodePigment(0xB0A060u) }, .EndFlowers = 0.45f, .Root = { .Depth = 0.26f, .LateralCount = 11u, .LateralLength = 0.55f, .LateralRadius = 0.0065f, .LateralDip = 9.0f, .BranchCount = 6u } });
    } });

}

} // namespace Frontier::GeometrySpace::Grafted
