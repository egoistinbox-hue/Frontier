/*============================================================================================================================================
                                                             OASISLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Palms and the trees of desert wells and rivers. Dimensions follow Flora of China, Flora of Egypt, Flora of North America and POWO

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/FrondCrownGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] RootProfile FormulatePalmRoots(float Reach, float Radius)
{
    return { .Depth = 0.30f, .Taper = 0.7f, .LateralCount = 44u, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 24.0f, .BranchCount = 6u, .Pigment = { 0.22f, 0.12f, 0.07f }, .TipPigment = { 0.45f, 0.31f, 0.19f } };
}

[[nodiscard]] RootProfile FormulateRiverRoots(float Depth, float Reach, float Radius)
{
    return { .Depth = Depth, .Taper = 1.0f, .LateralCount = 14u, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 18.0f, .BranchCount = 7u, .Pigment = { 0.19f, 0.12f, 0.07f }, .TipPigment = { 0.40f, 0.28f, 0.17f } };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendOasis(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Palms and oasis trees";

    Registry.push_back({ "date_palm", [](GraftedSite& Site)
    {
        Site.Resolution = std::max(Site.Resolution, 1.0f); // 📝 The narrow leaflets double back on themselves on a coarser grid
        PalmProfile Palm {};
        Palm.Height = 4.6f; Palm.TrunkRadius = 0.215f; Palm.FootSwelling = 0.30f; Palm.Bark = DecodePigment(0x8A7256u); Palm.Groove = DecodePigment(0x3E3024u);
        Palm.CrownLength = 0.85f; Palm.FrondCount = 46u; Palm.DeadFronds = 6u; Palm.Outer = -8.0f; Palm.Inner = 82.0f;
        Palm.PetioleLength = 0.55f; Palm.PetioleRadius = 0.034f; Palm.BladeLength = 2.75f; Palm.Arch = 58.0f;
        Palm.LeafletPairs = 58u; Palm.LeafletAngle = 46.0f; Palm.Lift = 28.0f;
        Palm.Leaflet = { .Length = 0.40f, .Width = 0.025f, .FootWidth = 0.55f, .Widest = 0.30f, .TipShape = 1.7f, .Thickness = 0.0016f, .Channel = 0.55f, .Fall = 10.0f, .Foot = DecodeLeaf(0x8CA072u), .Body = DecodeLeaf(0x718C66u), .Tip = DecodeLeaf(0x7E9468u), .Underside = DecodeLeaf(0x8A9E82u), .UnderShare = 0.4f, .Rows = 7.0f, .Columns = 6.0f, .Roughness = 0.45f, .Translucency = 0.22f };
        Palm.Rachis = DecodeLeaf(0xB0A860u); Palm.Dry = DecodePigment(0xA8895Au);
        Palm.Spine = { .Length = 0.13f, .Radius = 0.006f, .Flatness = 0.6f, .Foot = DecodeLeaf(0xA8A860u), .Shaft = DecodeLeaf(0xB0AC64u), .Tip = DecodePigment(0x8A6A34u) }; Palm.SpinePairs = 5u;
        Palm.Bunches = 5u; Palm.Strands = 24u; Palm.FruitsPerStrand = 11u; Palm.Stalk = DecodePigment(0xD8922Cu);
        Palm.Fruit = { .Length = 0.044f, .Radius = 0.0115f, .Widest = 0.45f, .NeckRadius = 0.45f, .TipRadius = 0.30f, .Foot = DecodePigment(0xC8781Cu), .Body = DecodePigment(0xD89028u), .Tip = DecodePigment(0x9A4C1Cu), .Rows = 10.0f, .Columns = 11.0f };
        Palm.Offshoots = 3u; Palm.Root = FormulatePalmRoots(1.7f, 0.011f);
        GrowPalm(Site, Palm);
    } });

    Registry.push_back({ "california_fan_palm", [](GraftedSite& Site)
    {
        PalmProfile Palm {};
        Palm.Height = 5.0f; Palm.TrunkRadius = 0.43f; Palm.FootSwelling = 0.18f; Palm.DiamondBases = false; Palm.Bark = DecodePigment(0x8E8072u); Palm.Groove = DecodePigment(0x5A4C40u);
        Palm.CrownLength = 1.0f; Palm.FrondCount = 44u; Palm.DeadFronds = 20u; Palm.Outer = -18.0f; Palm.Inner = 80.0f;
        Palm.PetioleLength = 1.35f; Palm.PetioleRadius = 0.040f; Palm.Arch = 30.0f; Palm.Fan = true; Palm.Segments = 44u; Palm.FanRadius = 1.35f; Palm.FanSpan = 135.0f; Palm.FanUnited = 0.48f; Palm.Filaments = 0.45f;
        Palm.Rachis = DecodeLeaf(0x9AA060u); Palm.Leaf = DecodeLeaf(0x76946Cu); Palm.Dry = DecodePigment(0xA48A62u);
        Palm.Spine = { .Length = 0.020f, .Radius = 0.0046f, .Curve = 30.0f, .Flatness = 0.5f, .Foot = DecodePigment(0xA87C34u), .Shaft = DecodePigment(0xB88C40u), .Tip = DecodePigment(0x6A4A24u) }; Palm.SpinePairs = 5u;
        Palm.Bunches = 3u; Palm.Strands = 24u; Palm.FruitsPerStrand = 14u; Palm.Stalk = DecodePigment(0xC0A870u);
        Palm.Fruit = { .Length = 0.011f, .Radius = 0.0046f, .NeckRadius = 0.6f, .TipRadius = 0.7f, .Foot = DecodePigment(0x2A1C18u), .Body = DecodePigment(0x1E1210u), .Tip = DecodePigment(0x2A1C18u), .Rows = 7.0f, .Columns = 6.0f };
        Palm.Root = FormulatePalmRoots(2.0f, 0.012f);
        GrowPalm(Site, Palm);
    } });

    Registry.push_back({ "euphrates_poplar", [](GraftedSite& Site)
    {
        BladeProfile Leaf { .Length = 0.062f, .Width = 0.052f, .FootWidth = 0.34f, .Widest = 0.56f, .TipShape = 0.7f, .Thickness = 0.0007f, .Channel = 0.12f, .Keel = 1.2f, .Curl = 10.0f, .Ruffle = 0.14f, .Foot = DecodeLeaf(0xA8AC50u), .Body = DecodeLeaf(0x8CA04Cu), .Tip = DecodeLeaf(0xB8A840u), .Underside = DecodeLeaf(0x9AAA6Cu), .UnderShare = 0.5f, .Rows = 7.0f, .Columns = 8.0f, .Roughness = 0.42f, .Translucency = 0.45f };
        const WoodProfile Wood { .Levels = { { 1u, 2.0f, 0.12f, 0.175f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.10f, 0.66f }, { 7u, 1.45f, 0.22f, 0.066f, 44.0f, 12.0f, 0.42f, 0.98f, -22.0f, 0.12f, 0.42f }, { 8u, 0.72f, 0.25f, 0.0180f, 46.0f, 14.0f, 0.25f, 0.98f, -14.0f, 0.12f, 0.42f }, { 7u, 0.34f, 0.28f, 0.0050f, 42.0f, 14.0f, 0.15f, 0.98f, 6.0f, 0.10f, 0.5f } },
            .SingleTrunk = true, .StemLean = 10.0f, .Bark = DecodePigment(0x6E5E4Eu), .YoungBark = DecodePigment(0x9A8C74u), .Shoot = DecodePigment(0xB0A482u), .Furrows = 11.0f, .FurrowDepth = 0.30f, .Gnarl = 0.14f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 14u, .FromLevel = 3u, .Opening = 58.0f, .From = 0.05f, .SizeSpread = 0.35f }, .Root = FormulateRiverRoots(1.1f, 2.0f, 0.026f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "saltcedar", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 8u, 1.45f, 0.20f, 0.024f, 0.0f, 0.0f, 0.0f, 1.0f, -20.0f, 0.10f, 0.40f }, { 9u, 0.70f, 0.25f, 0.0075f, 34.0f, 10.0f, 0.28f, 0.97f, -12.0f, 0.09f, 0.42f }, { 6u, 0.36f, 0.28f, 0.0026f, 30.0f, 10.0f, 0.15f, 0.96f, 14.0f, 0.07f, 0.5f } },
            .CrownRadius = 0.11f, .CrownHeight = 0.06f, .StemLean = 36.0f, .Bark = DecodePigment(0x6A4A40u), .YoungBark = DecodePigment(0x8A5648u), .Shoot = DecodePigment(0x8E7458u), .Furrows = 6.0f, .FurrowDepth = 0.12f, .Gnarl = 0.09f,
            .Foliage = { .Leaf = { .Length = 0.014f, .Width = 0.0026f, .FootWidth = 0.9f, .Widest = 0.2f, .TipShape = 1.6f, .Thickness = 0.0009f, .Foot = DecodeLeaf(0x94A884u), .Body = DecodeLeaf(0x86A078u), .Tip = DecodeLeaf(0x94A884u), .Rows = 4.0f, .Columns = 4.0f }, .PerLimb = 34u, .FromLevel = 2u, .Opening = 26.0f, .From = 0.04f },
            .TipRaceme = { .Length = 0.14f, .Radius = 0.0016f, .FloretFrom = 0.06f, .FloretCount = 44u, .FloretOpening = 72.0f, .TipScale = 0.6f, .Stalk = DecodePigment(0xB06474u), .StalkTip = DecodePigment(0xD87C94u), .Floret = FormulateSpikelet(0.0068f, 0.0052f, 0.0014f, 0xD4668Au, 0xEC96B0u, 4u, 0.0f, 52.0f) }, .TipRacemeShare = 0.60f, .TipRacemeLevel = 2u, .Root = FormulateRiverRoots(1.2f, 1.1f, 0.012f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "khejri", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 1u, 1.85f, 0.10f, 0.130f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.07f, 0.70f }, { 6u, 1.40f, 0.18f, 0.056f, 40.0f, 10.0f, 0.55f, 0.98f, -16.0f, 0.09f, 0.42f }, { 8u, 0.72f, 0.22f, 0.0170f, 44.0f, 14.0f, 0.28f, 0.98f, 10.0f, 0.10f, 0.42f }, { 7u, 0.36f, 0.26f, 0.0046f, 44.0f, 14.0f, 0.15f, 0.98f, 28.0f, 0.10f, 0.5f } },
            .SingleTrunk = true, .StemLean = 6.0f, .Bark = DecodePigment(0x76685Au), .YoungBark = DecodePigment(0x8C7C68u), .Shoot = DecodePigment(0x9A9474u), .Furrows = 9.0f, .FurrowDepth = 0.22f, .Gnarl = 0.12f,
            .Foliage = { .Leaf = { .Length = 0.013f, .Width = 0.0044f, .FootWidth = 0.4f, .TipShape = 0.7f, .Thickness = 0.0003f, .Foot = DecodeLeaf(0x8AA270u), .Body = DecodeLeaf(0x6E8E68u), .Tip = DecodeLeaf(0x80986Cu), .Rows = 4.0f, .Columns = 4.0f, .Translucency = 0.4f }, .PerLimb = 10u, .FromLevel = 3u, .Opening = 56.0f, .From = 0.05f, .LeafletPairs = 8u, .RachisLength = 0.056f },
            .Thorn = { .Length = 0.007f, .Radius = 0.0014f, .Foot = DecodePigment(0x6A5444u), .Shaft = DecodePigment(0x8A7460u), .Tip = DecodePigment(0x3A2A20u) }, .ThornsPerLimb = 6u, .ThornFrom = 2u,
            .Fruit = { .Length = 0.14f, .Radius = 0.0034f, .Bend = 24.0f, .Wobble = 0.2f, .WobbleCount = 11.0f, .Foot = DecodePigment(0xB0A064u), .Body = DecodePigment(0xC4B078u), .Tip = DecodePigment(0xA88C54u), .Rows = 26.0f, .Columns = 6.0f }, .FruitsPerLimb = 1u, .FruitFrom = 2u, .Root = FormulateRiverRoots(1.6f, 1.6f, 0.022f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "christ_thorn", [](GraftedSite& Site)
    {
        BladeProfile Leaf { .Length = 0.052f, .Width = 0.032f, .FootWidth = 0.34f, .Widest = 0.46f, .TipShape = 0.8f, .Thickness = 0.0006f, .Channel = 0.16f, .Keel = 1.3f, .Curl = 10.0f, .Foot = DecodeLeaf(0x8AA048u), .Body = DecodeLeaf(0x527E34u), .Tip = DecodeLeaf(0x628A3Au), .Underside = DecodeLeaf(0x92A470u), .UnderShare = 0.6f, .Streaks = 0.2f, .Rows = 7.0f, .Columns = 8.0f, .Roughness = 0.30f, .Translucency = 0.35f };
        const WoodProfile Wood { .Levels = { { 1u, 1.25f, 0.12f, 0.130f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.10f, 0.66f }, { 8u, 1.25f, 0.20f, 0.052f, 48.0f, 12.0f, 0.40f, 0.98f, -6.0f, 0.12f, 0.42f }, { 8u, 0.66f, 0.24f, 0.0150f, 46.0f, 14.0f, 0.22f, 0.98f, 16.0f, 0.16f, 0.42f }, { 7u, 0.32f, 0.26f, 0.0042f, 46.0f, 16.0f, 0.12f, 0.98f, 24.0f, 0.18f, 0.5f } },
            .SingleTrunk = true, .StemLean = 8.0f, .Bark = DecodePigment(0x8A7C6Cu), .YoungBark = DecodePigment(0xB4A894u), .Shoot = DecodePigment(0xC0B8A0u), .Furrows = 8.0f, .FurrowDepth = 0.18f, .Gnarl = 0.12f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 13u, .FromLevel = 3u, .Opening = 66.0f, .From = 0.06f },
            .Thorn = { .Length = 0.012f, .Radius = 0.0013f, .Curve = 20.0f, .Foot = DecodePigment(0x8A6A4Cu), .Shaft = DecodePigment(0x9A7A54u), .Tip = DecodePigment(0x4A2C1Cu) }, .ThornsPerLimb = 5u, .ThornFrom = 3u, .ThornPairs = 2u,
            .Fruit = { .Length = 0.017f, .Radius = 0.0085f, .NeckRadius = 0.3f, .TipRadius = 0.5f, .Foot = DecodePigment(0xC89838u), .Body = DecodePigment(0xD8A430u), .Tip = DecodePigment(0x9A6428u), .Rows = 10.0f, .Columns = 12.0f }, .FruitsPerLimb = 3u, .FruitFrom = 3u, .Root = FormulateRiverRoots(1.2f, 1.5f, 0.020f) };
        GrowWoodyPlant(Site, Wood);
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
