/*============================================================================================================================================
                                                              SHRUBLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Shrubs and small trees of the world's deserts. Dimensions follow Flora of North America, Flora of China, Flora of Egypt and AusGrass / FloraBase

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

[[nodiscard]] RootProfile FormulateDeepRoots(float Depth, float Reach, float Radius)
{
    return { .Depth = Depth, .Taper = 1.0f, .LateralCount = 13u, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 16.0f, .BranchCount = 7u, .Pigment = { 0.19f, 0.12f, 0.07f }, .TipPigment = { 0.40f, 0.28f, 0.17f } };
}

[[nodiscard]] BladeProfile FormulateLeaf(float Length, float Width, uint32_t Foot, uint32_t Body, uint32_t Underside, float Rows = 8.0f, float Columns = 8.0f)
{
    return { .Length = Length, .Width = Width, .FootWidth = 0.24f, .Widest = 0.48f, .TipShape = 1.1f, .Thickness = 0.022f * Width + 0.00012f, .Channel = 0.20f, .Keel = 0.9f, .Curl = 12.0f, .Ruffle = 0.05f, .Foot = DecodeLeaf(Foot), .Body = DecodeLeaf(Body), .Tip = DecodeLeaf(Body), .Underside = DecodeLeaf(Underside), .UnderShare = 0.6f, .Rows = Rows, .Columns = Columns, .Roughness = 0.52f, .Translucency = 0.35f, .Grain = 0.4f };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendShrubs(std::vector<GraftedSpecies>& Registry)
{
    const std::string Shrubs = "Desert shrubs";
    const std::string Woods  = "Desert trees";

    Registry.push_back({ "ocotillo", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 21u, 2.55f, 0.16f, 0.0175f, 0.0f, 0.0f, 0.0f, 1.0f, -16.0f, 0.035f, 0.34f } }, .CrownRadius = 0.115f, .CrownHeight = 0.10f, .StemLean = 38.0f, .Bark = DecodePigment(0x7E7862u), .YoungBark = DecodePigment(0x8A8A64u), .Shoot = DecodePigment(0x8E9058u), .Furrows = 5.0f, .FurrowDepth = 0.17f, .Gnarl = 0.06f, .Bands = 0.45f,
            .Foliage = { .Leaf = FormulateLeaf(0.021f, 0.0080f, 0x9AAE5Cu, 0x6E9440u, 0x86A458u, 6.0f, 6.0f), .PerLimb = 95u, .FromLevel = 0u, .Cluster = 4u, .Opening = 58.0f, .From = 0.05f },
            .Thorn = { .Length = 0.024f, .Radius = 0.0014f, .Opening = 14.0f, .Curve = 8.0f, .Foot = DecodePigment(0x8A7E6Au), .Shaft = DecodePigment(0x9A8E7Au), .Tip = DecodePigment(0x4A3A30u) }, .ThornsPerLimb = 78u,
            .TipRaceme = { .Length = 0.21f, .Radius = 0.0030f, .FloretFrom = 0.10f, .FloretCount = 54u, .FloretOpening = 72.0f, .YoungOpening = 24.0f, .TipScale = 0.5f, .Stalk = DecodePigment(0xA8483Au), .StalkTip = DecodePigment(0xC04A38u), .Floret = FormulateTube(0.020f, 0.0034f, 5u, 0.0055f, 82.0f, 0xC03828u, 0xD8412Cu, 0xE0563Au, 6u, 0.013f, 0xE8C860u), .BranchCount = 5u, .BranchFrom = 0.08f, .BranchLength = 0.34f, .BranchOpening = 46.0f, .BranchFall = -10.0f }, .TipRacemeShare = 1.0f, .TipRacemeLevel = 0u,
            .Root = { .Depth = 0.26f, .LateralCount = 16u, .LateralLength = 1.10f, .LateralRadius = 0.0110f, .LateralDip = 8.0f, .BranchCount = 7u } };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "big_sagebrush", [](GraftedSite& Site)
    {
        BladeProfile Leaf = FormulateLeaf(0.023f, 0.0068f, 0xAEB8A6u, 0x9CAC9Au, 0xA8B4A4u, 8.0f, 8.0f);
        Leaf.Widest = 0.88f; Leaf.TipShape = 0.45f; Leaf.Notch = 0.06f; Leaf.Roughness = 0.88f; Leaf.Grain = 0.8f; Leaf.FootWidth = 0.28f;
        const WoodProfile Wood { .Levels = { { 7u, 0.62f, 0.22f, 0.0230f, 0.0f, 0.0f, 0.0f, 1.0f, -30.0f, 0.17f, 0.50f }, { 7u, 0.36f, 0.25f, 0.0078f, 44.0f, 12.0f, 0.28f, 0.96f, -34.0f, 0.14f, 0.5f }, { 7u, 0.19f, 0.28f, 0.0026f, 36.0f, 12.0f, 0.15f, 0.98f, -30.0f, 0.12f, 0.5f } }, .CrownRadius = 0.085f, .CrownHeight = 0.05f, .StemLean = 52.0f, .Bark = DecodePigment(0x7A6E60u), .YoungBark = DecodePigment(0x8E8678u), .Shoot = DecodePigment(0xA4A898u), .Furrows = 7.0f, .FurrowDepth = 0.24f, .Gnarl = 0.17f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 16u, .FromLevel = 2u, .Cluster = 2u, .Opening = 44.0f, .From = 0.06f },
            .TipRaceme = { .Length = 0.13f, .Radius = 0.0011f, .FloretFrom = 0.08f, .FloretCount = 38u, .FloretOpening = 42.0f, .TipScale = 0.7f, .Stalk = DecodeLeaf(0xA0A890u), .StalkTip = DecodeLeaf(0xA8A880u), .Floret = FormulateSpikelet(0.0042f, 0.0026f, 0.0010f, 0xA8AC84u, 0xC0B470u, 5u, 0.0f, 16.0f) }, .TipRacemeShare = 0.35f, .TipRacemeLevel = 2u, .Root = FormulateDeepRoots(0.55f, 0.65f, 0.0085f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "camelthorn", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 13u, 0.56f, 0.22f, 0.0042f, 0.0f, 0.0f, 0.0f, 1.0f, -20.0f, 0.06f, 0.5f }, { 8u, 0.26f, 0.25f, 0.0021f, 50.0f, 10.0f, 0.18f, 0.94f, -24.0f, 0.05f, 0.55f } }, .CrownRadius = 0.050f, .CrownHeight = 0.03f, .StemLean = 52.0f, .Bark = DecodePigment(0x8A8258u), .YoungBark = DecodeLeaf(0x8AA25Cu), .Shoot = DecodeLeaf(0x94AC64u), .Gnarl = 0.06f,
            .Foliage = { .Leaf = FormulateLeaf(0.0165f, 0.0072f, 0x9AB070u, 0x7E9C58u, 0x90A86Cu, 6.0f, 6.0f), .PerLimb = 9u, .FromLevel = 1u, .Opening = 58.0f, .From = 0.08f },
            .Thorn = { .Length = 0.029f, .Radius = 0.00090f, .Opening = 24.0f, .Foot = DecodeLeaf(0x94AC64u), .Shaft = DecodeLeaf(0xA0AC64u), .Tip = DecodePigment(0xC8A050u) }, .ThornsPerLimb = 13u, .ThornFrom = 0u,
            .Flower = FormulatePea(0.0100f, 0xB04878u, 0xC04C84u, 0xB03C70u, 0xA83A6Cu, 0x8AA068u, 0.0082f), .FlowersPerLimb = 5u, .FlowerFrom = 1u, .FlowerZone = 0.2f,
            .Fruit = { .Length = 0.022f, .Radius = 0.0019f, .Bend = 20.0f, .Wobble = 0.45f, .WobbleCount = 4.5f, .Foot = DecodePigment(0x9A7A4Cu), .Body = DecodePigment(0xA87C48u), .Tip = DecodePigment(0x8A6238u), .Rows = 18.0f, .Columns = 6.0f }, .FruitsPerLimb = 2u, .FruitFrom = 1u, .Root = FormulateDeepRoots(0.95f, 0.70f, 0.0052f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "honey_mesquite", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 4u, 1.45f, 0.18f, 0.050f, 0.0f, 0.0f, 0.0f, 1.0f, -10.0f, 0.13f, 0.50f }, { 7u, 1.05f, 0.22f, 0.0185f, 46.0f, 12.0f, 0.30f, 0.97f, 18.0f, 0.13f, 0.42f }, { 8u, 0.52f, 0.25f, 0.0056f, 44.0f, 14.0f, 0.20f, 0.98f, 24.0f, 0.14f, 0.42f } }, .CrownRadius = 0.110f, .CrownHeight = 0.07f, .StemLean = 48.0f, .Bark = DecodePigment(0x5E4C3Eu), .YoungBark = DecodePigment(0x7A624Au), .Shoot = DecodePigment(0x8E7A50u), .Furrows = 8.0f, .FurrowDepth = 0.25f, .Gnarl = 0.14f,
            .Foliage = { .Leaf = { .Length = 0.040f, .Width = 0.0038f, .FootWidth = 0.4f, .Widest = 0.4f, .TipShape = 1.0f, .Thickness = 0.0003f, .Channel = 0.1f, .Fall = 14.0f, .Foot = DecodeLeaf(0x8AA452u), .Body = DecodeLeaf(0x73984Cu), .Tip = DecodeLeaf(0x80A050u), .Rows = 5.0f, .Columns = 4.0f, .Roughness = 0.45f, .Translucency = 0.45f }, .PerLimb = 13u, .FromLevel = 2u, .Opening = 62.0f, .From = 0.08f, .LeafletPairs = 11u, .RachisLength = 0.095f },
            .Thorn = { .Length = 0.026f, .Radius = 0.0011f, .Opening = 10.0f, .Foot = DecodePigment(0x8A7050u), .Shaft = DecodePigment(0xA88C64u), .Tip = DecodePigment(0x4A3424u) }, .ThornsPerLimb = 5u, .ThornFrom = 2u,
            .Fruit = { .Length = 0.165f, .Radius = 0.0052f, .Flatness = 0.65f, .Bend = 40.0f, .Wobble = 0.24f, .WobbleCount = 13.5f, .Foot = DecodePigment(0xB0A060u), .Body = DecodePigment(0xCDB878u), .Tip = DecodePigment(0xB89A5Cu), .Rows = 34.0f, .Columns = 8.0f }, .FruitsPerLimb = 1u, .FruitFrom = 2u, .Root = FormulateDeepRoots(1.20f, 1.50f, 0.018f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "blue_palo_verde", [](GraftedSite& Site)
    {
        // 📝 Thousands of small flowers: each petal keeps only the outline it needs
        FlowerProfile Blossom = FormulateBowl(0.036f, 5u, 0.40f, 66.0f, 0.0f, 0xE8B820u, 0xF6D828u, 0xF8E048u, 0xA8A850u, 4u, 0xE09820u);
        for (PetalWhorl& Whorl : Blossom.Whorls)
        {
            Whorl.Shape.Rows    = 4.0f;
            Whorl.Shape.Columns = 4.0f;
        }
        Blossom.StamenCount = 3u;
        const WoodProfile Wood { .Levels = { { 3u, 1.60f, 0.16f, 0.080f, 0.0f, 0.0f, 0.0f, 1.0f, -16.0f, 0.10f, 0.55f }, { 7u, 1.15f, 0.22f, 0.032f, 44.0f, 12.0f, 0.30f, 0.98f, -8.0f, 0.12f, 0.42f }, { 8u, 0.56f, 0.25f, 0.0095f, 44.0f, 14.0f, 0.20f, 0.98f, 8.0f, 0.13f, 0.42f }, { 4u, 0.28f, 0.28f, 0.0030f, 42.0f, 14.0f, 0.15f, 0.98f, 16.0f, 0.12f, 0.5f } },
            .CrownRadius = 0.13f, .CrownHeight = 0.09f, .StemLean = 34.0f, .Bark = DecodePigment(0x7A8458u), .YoungBark = DecodeLeaf(0x8CA468u), .Shoot = DecodeLeaf(0x9AB874u), .Furrows = 6.0f, .FurrowDepth = 0.07f, .Gnarl = 0.08f,
            .Thorn = { .Length = 0.008f, .Radius = 0.0009f, .Foot = DecodeLeaf(0x9AB070u), .Shaft = DecodeLeaf(0xA8B878u), .Tip = DecodePigment(0x8A7040u) }, .ThornsPerLimb = 4u, .ThornFrom = 3u,
            .Flower = Blossom, .FlowersPerLimb = 9u, .FlowerFrom = 3u, .FlowerZone = 0.1f,
            .Fruit = { .Length = 0.062f, .Radius = 0.0048f, .Flatness = 0.45f, .Wobble = 0.18f, .WobbleCount = 3.5f, .Foot = DecodePigment(0xA89458u), .Body = DecodePigment(0xBCA468u), .Tip = DecodePigment(0x9A8048u), .Rows = 16.0f, .Columns = 6.0f }, .FruitsPerLimb = 1u, .FruitFrom = 2u, .Root = FormulateDeepRoots(1.20f, 1.60f, 0.022f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "desert_oak", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 1u, 2.60f, 0.10f, 0.160f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.07f, 0.55f }, { 9u, 1.20f, 0.22f, 0.048f, 52.0f, 12.0f, 0.38f, 0.98f, -20.0f, 0.10f, 0.42f }, { 8u, 0.58f, 0.25f, 0.0130f, 48.0f, 14.0f, 0.20f, 0.98f, 12.0f, 0.10f, 0.42f }, { 5u, 0.28f, 0.28f, 0.0036f, 44.0f, 14.0f, 0.15f, 0.98f, 44.0f, 0.08f, 0.5f } },
            .SingleTrunk = true, .StemLean = 4.0f, .Bark = DecodePigment(0x5A4A3Eu), .YoungBark = DecodePigment(0x7A6654u), .Shoot = DecodePigment(0x8A8466u), .Furrows = 12.0f, .FurrowDepth = 0.30f, .Gnarl = 0.12f,
            .Foliage = { .Leaf = { .Length = 0.175f, .Width = 0.0022f, .FootWidth = 0.9f, .Widest = 0.2f, .Thickness = 0.0018f, .TipThickness = 0.8f, .Fall = 84.0f, .FallOnset = 1.1f, .Foot = DecodeLeaf(0x8C9A70u), .Body = DecodeLeaf(0x788C64u), .Tip = DecodeLeaf(0x8A9A6Cu), .Streaks = 0.2f, .Rows = 8.0f, .Columns = 4.0f, .Roughness = 0.55f, .Translucency = 0.15f }, .PerLimb = 24u, .FromLevel = 3u, .Opening = 50.0f, .From = 0.05f },
            .Root = FormulateDeepRoots(1.40f, 2.00f, 0.024f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "jojoba", [](GraftedSite& Site)
    {
        BladeProfile Leaf = FormulateLeaf(0.036f, 0.019f, 0xA0B084u, 0x829A6Eu, 0x92A67Cu, 7.0f, 8.0f);
        Leaf.Thickness = 0.0016f; Leaf.Roughness = 0.6f; Leaf.TipShape = 0.6f; Leaf.Channel = 0.05f;
        const WoodProfile Wood { .Levels = { { 12u, 0.66f, 0.20f, 0.0150f, 0.0f, 0.0f, 0.0f, 1.0f, -22.0f, 0.10f, 0.42f }, { 7u, 0.40f, 0.25f, 0.0058f, 38.0f, 10.0f, 0.25f, 0.96f, -28.0f, 0.10f, 0.45f }, { 5u, 0.22f, 0.28f, 0.0026f, 36.0f, 12.0f, 0.20f, 0.98f, -30.0f, 0.10f, 0.6f } },
            .CrownRadius = 0.085f, .CrownHeight = 0.05f, .StemLean = 56.0f, .Bark = DecodePigment(0x7A6C5Cu), .YoungBark = DecodePigment(0x9A9078u), .Shoot = DecodePigment(0x9AA078u), .Gnarl = 0.08f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 16u, .FromLevel = 2u, .Cluster = 2u, .Opening = 40.0f, .From = 0.05f },
            .Fruit = { .Length = 0.020f, .Radius = 0.0068f, .Widest = 0.4f, .NeckRadius = 0.6f, .TipRadius = 0.2f, .Ribs = 3.0f, .RibRelief = 0.08f, .Foot = DecodePigment(0x9A9060u), .Body = DecodePigment(0xA87C48u), .Tip = DecodePigment(0x7A5430u), .Rows = 8.0f, .Columns = 9.0f }, .FruitsPerLimb = 2u, .FruitFrom = 2u, .Root = FormulateDeepRoots(0.80f, 0.90f, 0.011f) };
        GrowWoodyPlant(Site, Wood);
    } });

    Registry.push_back({ "old_man_saltbush", [](GraftedSite& Site)
    {
        BladeProfile Leaf = FormulateLeaf(0.034f, 0.026f, 0xB8C0B4u, 0xA4B2A8u, 0xB8C2B8u, 7.0f, 8.0f);
        Leaf.Roughness = 0.9f; Leaf.Grain = 0.9f; Leaf.TipShape = 0.5f; Leaf.Ruffle = 0.2f; Leaf.Thickness = 0.0009f;
        const WoodProfile Wood { .Levels = { { 12u, 0.80f, 0.20f, 0.0180f, 0.0f, 0.0f, 0.0f, 1.0f, -10.0f, 0.10f, 0.42f }, { 7u, 0.46f, 0.25f, 0.0064f, 44.0f, 10.0f, 0.22f, 0.96f, -10.0f, 0.10f, 0.45f }, { 5u, 0.24f, 0.28f, 0.0028f, 40.0f, 12.0f, 0.18f, 0.98f, -8.0f, 0.10f, 0.6f } },
            .CrownRadius = 0.11f, .CrownHeight = 0.06f, .StemLean = 66.0f, .Bark = DecodePigment(0x8A8074u), .YoungBark = DecodePigment(0xACA898u), .Shoot = DecodePigment(0xB8B8A8u), .Gnarl = 0.09f,
            .Foliage = { .Leaf = Leaf, .PerLimb = 17u, .FromLevel = 2u, .Opening = 58.0f, .From = 0.04f, .SizeSpread = 0.35f },
            .TipRaceme = { .Length = 0.14f, .Radius = 0.0016f, .FloretFrom = 0.08f, .FloretCount = 30u, .FloretOpening = 46.0f, .Stalk = DecodePigment(0xB8B09Cu), .StalkTip = DecodePigment(0xC8B880u), .Floret = FormulateSpikelet(0.0058f, 0.0052f, 0.0014f, 0xC8B882u, 0xD8C890u, 3u, 0.0f, 30.0f) }, .TipRacemeShare = 0.35f, .TipRacemeLevel = 2u, .Root = FormulateDeepRoots(0.90f, 0.90f, 0.012f) };
        GrowWoodyPlant(Site, Wood);
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
