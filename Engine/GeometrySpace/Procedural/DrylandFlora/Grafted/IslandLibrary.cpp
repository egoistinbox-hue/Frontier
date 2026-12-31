/*============================================================================================================================================
                                                             ISLANDLIBRARY.CPP
============================================================================================================================================*/
// 🧩 The isolated floras of Socotra, Madagascar's spiny thicket, Dhofar and the Namib. Dimensions follow Kew, SANBI and Flora of Southern Africa

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] RootProfile FormulateRockRoots(float Depth, float Reach, float Radius)
{
    return { .Depth = Depth, .Taper = 1.1f, .LateralCount = 13u, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 20.0f, .BranchCount = 6u, .Pigment = { 0.24f, 0.15f, 0.09f }, .TipPigment = { 0.46f, 0.33f, 0.21f } };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendIslands(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Socotra, Madagascar and rarities";

    Registry.push_back({ "madagascar_palm", [](GraftedSite& Site)
    {
        BodyProfile Stem { .Height = 2.0f, .Radius = 0.125f, .FootShare = 0.86f, .FootLength = 0.16f, .DomeHeight = 0.9f, .RibCount = 16u, .RibDepth = 0.09f, .RibSharpness = 1.5f, .RibTwist = 0.42f, .Spacing = 0.036f, .Notch = 0.075f, .ColumnsPerRib = 6.0f, .Crest = DecodePigment(0x8E9080u), .Furrow = DecodePigment(0x5C6450u), .Young = DecodeLeaf(0x8A9A68u), .Cork = DecodePigment(0x807666u), .CorkShare = 0.3f, .Roughness = 0.6f, .TipShare = 0.55f, .OpenCrown = true };
        Stem.Areole = { .Radius = 0.0062f, .Height = 0.0062f, .Wool = DecodePigment(0x7A7264u), .Radial = { .Count = 2u, .Length = 0.028f, .Radius = 0.0012f, .Opening = 44.0f, .Foot = DecodePigment(0x5A4A3Cu), .Shaft = DecodePigment(0xB0A496u), .Tip = DecodePigment(0x3A2C22u) }, .Central = { .Count = 1u, .Length = 0.036f, .Radius = 0.0013f, .Opening = 6.0f, .Foot = DecodePigment(0x5A4A3Cu), .Shaft = DecodePigment(0xBCB0A2u), .Tip = DecodePigment(0x3A2C22u) } };
        GrowthRandom    Random = Site.Random.Derive(71u);
        const GraftSeat Seat   = GrowTaproot(Site, {}, 0.108f, -0.02f, 32u, FormulateRockRoots(0.45f, 0.75f, 0.011f));
        const std::vector<GraftSeat> Seats = GrowBody(Site, Seat, Stem, { .Aim = NormalizeAxis({ 0.04f * Random.NextSigned(), 0.04f * Random.NextSigned(), 1.0f }), .Wander = 0.006f }, {}, {}, Random);
        const RosetteProfile Crown { .LeafCount = 60u, .StemRadius = 0.052f, .StemHeight = 0.070f, .DomeHeight = 0.8f, .OuterAngle = -8.0f, .InnerAngle = 82.0f, .AngleSpread = 8.0f, .OuterScale = 0.95f, .InnerScale = 0.45f,
            .Leaf = { .Length = 0.34f, .Width = 0.046f, .FootWidth = 0.24f, .Widest = 0.64f, .TipShape = 1.1f, .Thickness = 0.0016f, .Channel = 0.2f, .Keel = 1.6f, .Fall = 30.0f, .Foot = DecodeLeaf(0x8A9E54u), .Body = DecodeLeaf(0x446E30u), .Tip = DecodeLeaf(0x527A34u), .Underside = DecodeLeaf(0x80985Cu), .UnderShare = 0.6f, .Rows = 18.0f, .Columns = 10.0f, .Roughness = 0.3f, .Translucency = 0.25f }, .StemPigment = DecodePigment(0x8A8A70u) };
        const GraftSeat     Centre  = GrowRosette(Site, Seats.back(), Crown, 1.0f, Random);
        const RacemeProfile Flowers { .Length = 0.20f, .Radius = 0.0100f, .FloretFrom = 0.6f, .FloretCount = 8u, .FloretOpening = 50.0f, .YoungOpening = 20.0f, .TipScale = 0.8f, .Stalk = DecodeLeaf(0x80985Cu), .StalkTip = DecodeLeaf(0x8AA060u), .Floret = FormulateTube(0.040f, 0.0064f, 5u, 0.036f, 76.0f, 0xA8B070u, 0xE8D860u, 0xF8F6EEu, 0u, 0.0f, 0xE8D060u), .EvenAge = true };
        if (Site.Configuration.Flowering > 0.1f) GrowRaceme(Site, Centre, SkywardAxis, Flowers, 1.0f, Random);
        else Site.Graft.CloseSeat(Centre);
    } });

    Registry.push_back({ "namibian_grape", [](GraftedSite& Site)
    {
        BladeProfile Leaf { .Length = 0.23f, .Width = 0.125f, .FootWidth = 0.20f, .Widest = 0.48f, .TipShape = 1.0f, .Thickness = 0.0040f, .Channel = 0.22f, .Keel = 1.2f, .Curl = 16.0f, .Ruffle = 0.34f, .Foot = DecodeLeaf(0xA8B878u), .Body = DecodeLeaf(0x86A460u), .Tip = DecodeLeaf(0x90AA64u), .Underside = DecodeLeaf(0xB0BC94u), .UnderShare = 0.6f, .Rows = 22.0f, .Columns = 14.0f, .Roughness = 0.55f, .Translucency = 0.3f };
        const WoodProfile Wood { .Levels = { { 1u, 0.85f, 0.08f, 0.235f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.04f, 0.50f }, { 4u, 0.55f, 0.20f, 0.075f, 40.0f, 10.0f, 0.55f, 0.98f, -30.0f, 0.06f, 0.55f }, { 3u, 0.28f, 0.22f, 0.030f, 40.0f, 10.0f, 0.45f, 0.95f, -30.0f, 0.06f, 0.6f } },
            .SingleTrunk = true, .StemLean = 5.0f, .Bark = DecodePigment(0xD0BC8Cu), .YoungBark = DecodePigment(0xC4B484u), .Shoot = DecodeLeaf(0xA0AC70u), .Furrows = 7.0f, .FurrowDepth = 0.08f, .Gnarl = 0.14f, .Bands = 0.3f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 6u, .FromLevel = 2u, .Opening = 58.0f, .From = 0.4f },
            .Fruit = { .Length = 0.022f, .Radius = 0.0105f, .NeckRadius = 0.3f, .TipRadius = 0.6f, .Foot = DecodePigment(0x9A2420u), .Body = DecodePigment(0xC03028u), .Tip = DecodePigment(0x8A1C20u), .Roughness = 0.2f, .Rows = 11.0f, .Columns = 14.0f }, .FruitsPerLimb = 12u, .FruitFrom = 2u, .Root = FormulateRockRoots(0.7f, 0.9f, 0.022f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "giant_carrion_flower", [](GraftedSite& Site)
    {
        BodyProfile Stem { .Height = 0.185f, .Radius = 0.017f, .FootShare = 0.62f, .FootLength = 0.20f, .DomeHeight = 1.3f, .RibCount = 4u, .RibDepth = 0.34f, .RibSharpness = 0.95f, .Spacing = 0.020f, .Notch = 0.10f, .ColumnsPerRib = 14.0f, .Crest = DecodeLeaf(0x98A870u), .Furrow = DecodeLeaf(0x6E8450u), .Young = DecodeLeaf(0x9CAC74u), .Cork = DecodePigment(0x8A7458u), .CorkShare = 0.08f, .Roughness = 0.75f, .Grain = 0.8f };
        Stem.Areole = { .Radius = 0.0015f, .Height = 0.0030f, .Wool = DecodeLeaf(0x96A470u) };
        FlowerProfile Star {};
        Star.TubeLength = 0.036f; Star.TubeFall = -62.0f; Star.FootRadius = 0.0030f; Star.ThroatRadius = 0.020f; Star.TubePigment = DecodeLeaf(0xA8985Cu); Star.ThroatPigment = DecodePigment(0xB86848u);
        const BladeProfile Arm { .Length = 0.105f, .Width = 0.056f, .FootWidth = 0.82f, .Widest = 0.14f, .TipShape = 1.55f, .Thickness = 0.0017f, .Channel = 0.14f, .Curl = 26.0f, .Ruffle = 0.05f, .Foot = DecodePigment(0xB86C48u), .Body = DecodePigment(0xD8B478u), .Tip = DecodePigment(0x9A4C38u), .Margin = DecodePigment(0x8A3028u), .MarginShare = 0.6f, .Streaks = 0.42f, .Rows = 20.0f, .Columns = 18.0f, .Roughness = 0.7f, .Translucency = 0.35f, .Grain = 1.0f, .FilamentCount = 18u, .FilamentLength = 0.007f };
        Star.Whorls = { { 5u, 82.0f, 3.0f, Arm } };
        Star.StamenCount = 5u; Star.StamenLength = 0.006f; Star.StamenRadius = 0.0016f; Star.Filament = DecodePigment(0x5A2420u); Star.Anther = DecodePigment(0x8A4030u);
        GrowthRandom    Random = Site.Random.Derive(72u);
        const GraftSeat Seat   = GrowTaproot(Site, {}, 0.062f, -0.046f, 32u, FormulateRockRoots(0.14f, 0.28f, 0.0032f));
        LoftGrid        Crown  = GrowCrown(Site, Seat, 0.062f, 0.044f, 36u, 20u, DecodePigment(0x8A7458u), TissueCategory::Bark);
        for (uint32_t Index = 0u; Index < 17u; ++Index)
        {
            const float     Share = (static_cast<float>(Index) + 0.5f) / 17.0f;
            const float     Polar = std::sqrt(Share) * 0.92f;
            const float     Turn  = 0.381966f * static_cast<float>(Index);
            const GraftSeat Place = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * 16.0f + 1.0f, Turn - std::floor(Turn), 2u, 3u, 10u);
            if (Place.Vacant()) continue;
            const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre, SkywardAxis), { 1, 0, 0 });
            BodyProfile  Shape  = Stem;
            Shape.Height       *= Random.NextBetween(0.55f, 1.15f);
            const float  Lean   = 68.0f * Polar;
            (void)GrowBody(Site, Place, Shape, { .Aim = OpenToward(SkywardAxis, Radial, Lean), .EaseLength = 0.015f, .Fall = -ConvertDegrees(0.85f * Lean), .FallOnset = 0.6f, .Wander = 0.02f }, { &Star, nullptr, 0.40f, 0.62f, Index >= 13u ? 0.55f : 0.0f, 1.0f }, {}, Random);
        }
        Site.Graft.Finalize(Crown);
        Site.Graft.CloseTip(Crown, 0.0f);
    } });

}

} // namespace Frontier::GeometrySpace::Grafted
