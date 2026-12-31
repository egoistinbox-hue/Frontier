/*============================================================================================================================================
                                                           DESERTFLOWERLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Annuals and perennials that flower after rain. Dimensions follow Flora of North America, Jepson eFlora, FloraBase and SANBI PlantZAfrica

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] RootProfile FormulateHerbRoots(float Depth, float Reach, float Radius)
{
    return { .Depth = Depth, .Taper = 1.2f, .LateralCount = 13u, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 26.0f, .BranchCount = 6u, .Pigment = { 0.40f, 0.29f, 0.17f }, .TipPigment = { 0.58f, 0.46f, 0.30f } };
}

[[nodiscard]] BladeProfile FormulateHerbLeaf(float Length, float Width, uint32_t Foot, uint32_t Body, uint32_t Underside, float Ruffle)
{
    return { .Length = Length, .Width = Width, .FootWidth = 0.20f, .Widest = 0.56f, .TipShape = 1.0f, .Thickness = 0.020f * Width + 0.00015f, .Channel = 0.18f, .Keel = 1.0f, .Curl = 16.0f, .Ruffle = Ruffle, .Foot = DecodeLeaf(Foot), .Body = DecodeLeaf(Body), .Tip = DecodeLeaf(Body), .Underside = DecodeLeaf(Underside), .UnderShare = 0.6f, .Rows = 12.0f, .Columns = 10.0f, .Roughness = 0.6f, .Translucency = 0.4f, .Grain = 0.5f };
}

// Leaf rosette whose crown also carries flower stalks.
void GrowHerb(GraftedSite& Site, const RosetteProfile& Rosette, const RacemeProfile& Stalk, uint32_t StalkCount, float StalkLean, const RootProfile& Root)
{
    GrowthRandom    Random = Site.Random.Derive(41u);
    const GraftSeat Seat   = GrowTaproot(Site, {}, 1.25f * Rosette.StemRadius, -0.6f * Rosette.StemRadius, 28u, Root);
    LoftGrid        Crown  = GrowCrown(Site, Seat, 1.25f * Rosette.StemRadius, 0.7f * Rosette.StemRadius, 28u, 14u, Rosette.StemPigment, TissueCategory::Stem);
    const uint32_t  Count  = std::max(1u, static_cast<uint32_t>(static_cast<float>(StalkCount) * std::min(1.0f, 1.5f * Site.Configuration.Flowering)));
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        const float     Polar = std::sqrt((static_cast<float>(Index) + 0.5f) / static_cast<float>(Count)) * 0.75f;
        const float     Turn  = 0.381966f * static_cast<float>(Index);
        const GraftSeat Place = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * 11.0f + 0.5f, Turn - std::floor(Turn), 1u, 2u, 8u);
        if (Place.Vacant()) continue;
        const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, SkywardAxis), { 1, 0, 0 });
        GrowRaceme(Site, Place, OpenToward(SkywardAxis, Radial, StalkLean * Polar * Random.NextBetween(0.7f, 1.3f)), Stalk, Random.NextBetween(0.78f, 1.12f), Random);
    }
    float Turn = Random.NextUnit();
    for (uint32_t Index = 0u; Index < Rosette.LeafCount; ++Index)
    {
        const float Share = static_cast<float>(Index) / static_cast<float>(Rosette.LeafCount);
        Turn             += 0.381966f;
        const GraftSeat Place = Site.Graft.ClaimSeat(Crown, 1.0f + 8.0f * Share, Turn - std::floor(Turn), 1u, 1u, 9u);
        if (Place.Vacant()) continue;
        const Axis3D Radial    = NormalizeAxis(RejectFrom(Place.Centre - Seat.Centre, SkywardAxis), { 1, 0, 0 });
        const float  Elevation = Blend(Rosette.OuterAngle, Rosette.InnerAngle, Share) + Rosette.AngleSpread * Random.NextSigned();
        const Axis3D Aim       = OpenToward(SkywardAxis, Radial, 90.0f - Elevation);
        GrowBlade(Site, Place, Aim, NormalizeAxis(RejectFrom(SkywardAxis - Radial * 0.1f, Aim), Radial), Rosette.Leaf, Blend(Rosette.OuterScale, Rosette.InnerScale, Share) * Random.NextBetween(0.85f, 1.12f), TissueCategory::Leaf, Random);
    }
    Site.Graft.Finalize(Crown);
    Site.Graft.CloseTip(Crown, 0.0f);
    Site.MarkFocus(TissueCategory::Leaf, SkywardAxis * (0.25f * Rosette.Leaf.Length), { 0.0f, -0.7f, 0.7f }, 0.8f * Rosette.Leaf.Length);
}

// Stalk that ends in one flower.
[[nodiscard]] RacemeProfile FormulateScape(float Length, float Radius, uint32_t Stalk, const FlowerProfile& Flower)
{
    return { .Length = Length, .Radius = Radius, .FloretFrom = 0.93f, .FloretCount = 1u, .FloretOpening = 6.0f, .YoungOpening = 6.0f, .TipScale = 1.0f, .Wander = 0.05f, .Stalk = DecodeLeaf(Stalk), .StalkTip = DecodeLeaf(Stalk), .Floret = Flower };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendDesertFlowers(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Desert flowers";

    Registry.push_back({ "palmer_penstemon", [](GraftedSite& Site)
    {
        BladeProfile Leaf = FormulateHerbLeaf(0.105f, 0.042f, 0xA8B8A0u, 0x8CA494u, 0x9CB0A0u, 0.22f);
        Leaf.Roughness = 0.55f;
        const RosetteProfile Leaves { .LeafCount = 34u, .StemRadius = 0.0125f, .OuterAngle = 12.0f, .InnerAngle = 62.0f, .AngleSpread = 8.0f, .OuterScale = 1.0f, .InnerScale = 0.6f, .Leaf = Leaf, .StemPigment = DecodeLeaf(0x9AA888u) };
        const RacemeProfile  Spire { .Length = 0.92f, .Radius = 0.0046f, .FloretFrom = 0.46f, .FloretCount = 30u, .FloretOpening = 82.0f, .YoungOpening = 30.0f, .TipScale = 0.5f, .Wander = 0.02f, .Stalk = DecodeLeaf(0x8CA08Cu), .StalkTip = DecodePigment(0xB09098u), .Floret = FormulateTube(0.027f, 0.0094f, 5u, 0.010f, 70.0f, 0xD8A8B8u, 0xF0CCD8u, 0xF4D8E0u, 4u, 0.022f, 0xD8B060u), .BractCount = 10u, .Bract = FormulateHerbLeaf(0.055f, 0.028f, 0xA8B8A0u, 0x8CA494u, 0x9CB0A0u, 0.2f) };
        GrowHerb(Site, Leaves, Spire, 5u, 22.0f, FormulateHerbRoots(0.32f, 0.18f, 0.0022f));
    } });

    Registry.push_back({ "nolana", [](GraftedSite& Site)
    {
        BladeProfile Leaf = FormulateHerbLeaf(0.044f, 0.020f, 0x9AA878u, 0x78946Au, 0x8CA47Cu, 0.1f);
        Leaf.Thickness = 0.0028f; Leaf.Roughness = 0.45f;
        const FlowerProfile Funnel = FormulateTube(0.018f, 0.0105f, 5u, 0.017f, 78.0f, 0xE8D850u, 0xF4F2F0u, 0x5A6CD0u, 5u, 0.010f, 0xE8D050u);
        const WoodProfile Wood { .Levels = { { 10u, 0.32f, 0.25f, 0.0038f, 0.0f, 0.0f, 0.0f, 1.0f, 24.0f, 0.09f, 0.6f } }, .CrownRadius = 0.022f, .CrownHeight = 0.013f, .StemLean = 86.0f, .Bark = DecodePigment(0x8A6E58u), .YoungBark = DecodeLeaf(0x8A8A68u), .Shoot = DecodeLeaf(0x94A070u), .Gnarl = 0.05f, .Creeping = true,
            .Foliage = { .Leaf = Leaf, .PerLimb = 16u, .FromLevel = 0u, .Opening = 60.0f, .From = 0.08f },
            .Flower = Funnel, .FlowersPerLimb = 4u, .FlowerFrom = 0u, .FlowerZone = 0.35f, .Root = FormulateHerbRoots(0.20f, 0.14f, 0.0014f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "pink_mulla_mulla", [](GraftedSite& Site)
    {
        const RosetteProfile Leaves { .LeafCount = 24u, .StemRadius = 0.0100f, .OuterAngle = 16.0f, .InnerAngle = 64.0f, .AngleSpread = 8.0f, .OuterScale = 1.0f, .InnerScale = 0.65f, .Leaf = FormulateHerbLeaf(0.095f, 0.032f, 0xB09080u, 0x88A078u, 0x9AAC88u, 0.2f), .StemPigment = DecodeLeaf(0xA8A080u) };
        const RacemeProfile  Cone { .Length = 0.46f, .Radius = 0.0046f, .FloretFrom = 0.74f, .FloretCount = 120u, .FloretOpening = 66.0f, .YoungOpening = 30.0f, .TipScale = 0.6f, .Wander = 0.03f, .Stalk = DecodeLeaf(0x9AA478u), .StalkTip = DecodePigment(0xC8A0A8u), .Floret = FormulateSpikelet(0.0170f, 0.0030f, 0.0016f, 0xE884B4u, 0xF2E8ECu, 5u, 0.0f, 26.0f), .BractCount = 4u, .Bract = FormulateHerbLeaf(0.034f, 0.010f, 0xA8A488u, 0x8CA078u, 0x9AAC88u, 0.1f) };
        GrowHerb(Site, Leaves, Cone, 9u, 30.0f, FormulateHerbRoots(0.24f, 0.14f, 0.0016f));
    } });

    Registry.push_back({ "rosy_everlasting", [](GraftedSite& Site)
    {
        const FlowerProfile  Head = FormulateDaisy(0.040f, 26u, 0.110f, 0xE8E0E0u, 0xF090C0u, 0xF0C020u, 0xD8A018u, 0xC8B8A0u);
        const RosetteProfile Leaves { .LeafCount = 26u, .StemRadius = 0.0075f, .OuterAngle = 22.0f, .InnerAngle = 72.0f, .AngleSpread = 9.0f, .OuterScale = 1.0f, .InnerScale = 0.7f, .Leaf = FormulateHerbLeaf(0.058f, 0.0075f, 0xA8B490u, 0x8CA488u, 0x9CB094u, 0.1f), .StemPigment = DecodeLeaf(0xA0A880u) };
        RacemeProfile Stalk = FormulateScape(0.29f, 0.0013f, 0x98A880u, Head);
        Stalk.BractCount = 9u; Stalk.Bract = Leaves.Leaf; Stalk.Bract.Length = 0.026f;
        GrowHerb(Site, Leaves, Stalk, 19u, 30.0f, FormulateHerbRoots(0.11f, 0.07f, 0.0008f));
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
