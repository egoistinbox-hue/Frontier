/*============================================================================================================================================
                                                             DESERTSHRUBLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: desert shrubs

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousRegister.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/OrganFormulation.h"

#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Contiguous
{

//----------------------------------------------------------------------------------------------------------------------
//                                                     GROWTH RULES
//----------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowWhiteBursage(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 16u; Plan.StandRadius = 0.070f; Plan.Splay = 1.08f;
    Plan.Tiers = { { FormulateTwig(0.27f, 0.0070f, 0.0028f, 0x9A9080u, 0xB8B0A0u, 24u, 10u, 1.2f, 0.5f, 0.05f), 8u, 0.72f, 0.18f, 0.98f, 0.8f }, { FormulateTwig(0.135f, 0.0024f, 0.0012f, 0xB8B0A0u, 0xBCB8A4u, 20u, 7u, 1.0f, 0.5f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0092f, 0.0046f, 0.5f, 0.55f, 0xB4BAA0u, 0xA8B298u, 0xB0B89Eu); Plan.Foliage.Leaf.Rows = 5u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaflets = 3u; Plan.Foliage.RachisLength = 0.017f; Plan.Foliage.RachisRadius = 0.0006f; Plan.Foliage.Sites = 13u; Plan.FoliageFrom = 1u;
    Plan.Fruit = { .Length = 0.0055f, .Radius = 0.0026f, .ThornCount = 26u, .Thorn = { .Length = 0.0026f, .Radius = 0.00022f, .Sides = 3u, .Segments = 1u, .FootPigment = DecodePigment(0xC8A878u), .TipPigment = DecodePigment(0x9A7450u) }, .Rows = 7u, .Columns = 9u, .FootPigment = DecodePigment(0xB0A880u), .Pigment = DecodePigment(0xB89E70u), .TipPigment = DecodePigment(0xA08458u) }; Plan.Fruits = 5u; Plan.FruitShare = 0.45f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.40f, 0.60f, 14u, 0.10f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertHolly(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 12u; Plan.StandRadius = 0.055f; Plan.Splay = 1.0f;
    Plan.Tiers = { { FormulateTwig(0.25f, 0.0075f, 0.0034f, 0x9A9282u, 0xB8B4A4u, 22u, 11u, 1.0f, 0.5f, 0.05f), 6u, 0.7f, 0.20f, 0.98f, 0.8f }, { FormulateTwig(0.145f, 0.0030f, 0.0015f, 0xB8B4A4u, 0xC8C8B8u, 20u, 8u, 0.9f, 0.5f), 0u } };
    // Holly-like leaf: broad, silver, with pointed lobes and a wavy face
    Plan.Foliage.Leaf = { .Length = 0.031f, .Width = 0.029f, .Thickness = 0.0009f, .FootWidth = 0.16f, .WidestPosition = 0.45f, .TipPower = 1.8f, .TipExponent = 0.7f, .Bend = 0.15f, .Fold = 0.35f, .Undulation = 0.36f, .Waves = 3.0f, .Lobing = 0.36f, .LobeCount = 4.0f, .Rows = 20u, .Columns = 10u, .FootPigment = DecodePigment(0xC4C6B8u), .Pigment = DecodePigment(0xC2C8BCu), .TipPigment = DecodePigment(0xCCC4BCu), .MarginPigment = DecodePigment(0xC8A8A0u), .MarginShare = 0.35f };
    Plan.Foliage.Sites = 15u; Plan.Foliage.Angle = 1.0f; Plan.FoliageFrom = 1u;
    Plan.Fruit = { .Length = 0.0075f, .Radius = 0.0044f, .Flatness = 0.30f, .Rows = 7u, .Columns = 10u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xC8C0A8u), .Pigment = DecodePigment(0xD0BCA0u), .TipPigment = DecodePigment(0xC8A890u) }; Plan.Fruits = 7u; Plan.FruitShare = 0.45f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.35f, 0.45f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowArta(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 12u; Plan.StandRadius = 0.105f; Plan.Splay = 0.92f;
    Plan.Tiers = { { FormulateTwig(0.68f, 0.0145f, 0.0052f, 0xB4A894u, 0xC8BEA8u, 34u, 13u, 1.6f, 0.45f, 0.06f), 9u, 0.70f, 0.20f, 0.98f, 0.8f }, { FormulateTwig(0.28f, 0.0044f, 0.0021f, 0xC8BEA8u, 0xB4B48Cu, 20u, 8u, 1.4f, 0.5f), 7u, 0.62f, 0.18f, 0.98f, 0.8f }, { FormulateTwig(0.145f, 0.0014f, 0.0009f, 0x9AAC6Cu, 0x8AA25Eu, 14u, 6u, 0.5f, 0.5f), 0u } };
    Plan.Tiers[2].Axis.Ringing = 0.14f; Plan.Tiers[2].Axis.RingSpacing = 0.020f;
    Plan.Foliage.Leaf = { .Length = 0.060f, .Width = 0.0017f, .Thickness = 0.0015f, .FootWidth = 0.8f, .WidestPosition = 0.3f, .TipPower = 3.0f, .TipExponent = 0.6f, .Bend = -0.2f, .Rows = 5u, .Columns = 6u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9AAC6Cu), .Pigment = DecodePigment(0x86A05Au), .TipPigment = DecodePigment(0x93A862u) }; Plan.Foliage.Sites = 5u; Plan.Foliage.PerSite = 2u; Plan.Foliage.Angle = 0.45f; Plan.FoliageFrom = 2u;
    // Round fruit hidden under soft red bristles
    Plan.Fruit = { .Length = 0.0080f, .Radius = 0.0035f, .ThornCount = 90u, .Thorn = { .Length = 0.0068f, .Radius = 0.00013f, .Sway = 0.35f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xC03A34u), .TipPigment = DecodePigment(0xE07A60u) }, .Rows = 11u, .Columns = 12u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xA83430u), .Pigment = DecodePigment(0xB83A34u), .TipPigment = DecodePigment(0xB04038u) }; Plan.Fruits = 3u; Plan.FruitShare = 0.42f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.70f, 1.7f, 16u, 0.12f); Plan.Root.LateralDip = 0.40f;
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowSodomApple(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.075f; Plan.Splay = 0.62f;
    Plan.Tiers = { { FormulateTwig(1.05f, 0.0220f, 0.0100f, 0x9A8A6Eu, 0xB0B494u, 44u, 18u, 0.6f, 0.35f, 0.10f), 4u, 0.62f, 0.30f, 0.90f, 0.7f }, { FormulateTwig(0.52f, 0.0100f, 0.0052f, 0xB0B494u, 0xBCC4A8u, 30u, 14u, 0.5f, 0.6f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.150f, .Width = 0.092f, .Thickness = 0.0018f, .FootWidth = 0.55f, .WidestPosition = 0.55f, .TipPower = 2.6f, .TipExponent = 0.5f, .Bend = 0.22f, .Fold = 0.30f, .Undulation = 0.06f, .Rows = 18u, .Columns = 16u, .FootPigment = DecodePigment(0xB8C6A4u), .Pigment = DecodePigment(0x93AE8Cu), .TipPigment = DecodePigment(0x9AB090u), .RibPigment = DecodePigment(0xD4DCBCu), .RibShare = 0.9f };
    Plan.Foliage.Sites = 7u; Plan.Foliage.PerSite = 2u; Plan.Foliage.From = 0.34f; Plan.Foliage.Angle = 0.90f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0125f, 0.0110f, 0xE8E0E4u, 0xE6D8E4u, 0x8A4A8Eu, 5u); Plan.Flower.Petal.TipExponent = 0.8f; Plan.Flower.Petal.Thickness = 0.0011f; Plan.FlowerShare = 0.95f; Plan.Umbel = 11u; Plan.Pedicel = 0.026f; Plan.PedicelRadius = 0.0011f; Plan.PedicelPigment = DecodePigment(0xA8B890u);
    Plan.Fruit = { .Length = 0.100f, .Radius = 0.040f, .FootRatio = 0.22f, .TipRatio = 0.30f, .Curve = 0.7f, .Rows = 18u, .Columns = 20u, .FootPigment = DecodePigment(0xA6BC8Au), .Pigment = DecodePigment(0x9CB884u), .TipPigment = DecodePigment(0xA4B480u) }; Plan.Fruits = 2u; Plan.FruitShare = 0.45f;
    Plan.Root = FormulateWoodyRoot(0.90f, 0.85f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowCaper(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 13u; Plan.StandRadius = 0.075f; Plan.Splay = 1.22f;
    Plan.Tiers = { { FormulateTwig(0.72f, 0.0068f, 0.0034f, 0x8E7A58u, 0x9A9A5Eu, 44u, 10u, 0.9f, 0.10f), 3u, 0.70f, 0.18f, 0.85f, 0.7f }, { FormulateTwig(0.36f, 0.0034f, 0.0020f, 0x9A9A5Eu, 0xA0885Cu, 30u, 8u, 0.8f, 0.15f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.043f, 0.034f, 0.14f, 0.48f, 0xA8B070u, 0x74945Au, 0x7E9A60u); Plan.Foliage.Leaf.TipPower = 2.4f; Plan.Foliage.Leaf.TipExponent = 0.5f; Plan.Foliage.Leaf.Thickness = 0.0016f; Plan.Foliage.Leaf.Rows = 12u; Plan.Foliage.Leaf.Columns = 10u; Plan.Foliage.Leaf.RibShare = 0.5f; Plan.Foliage.Leaf.RibPigment = DecodePigment(0xB0BC84u); Plan.Foliage.Sites = 14u; Plan.Foliage.Angle = 1.0f; Plan.FoliageFrom = 0u; Plan.Foliage.From = 0.12f;
    Plan.Thorn = { .Length = 0.0062f, .Radius = 0.0008f, .Hook = 1.2f, .HookOnset = 0.25f, .Sides = 4u, .Segments = 3u, .FootPigment = DecodePigment(0xD0B868u), .TipPigment = DecodePigment(0xA8803Cu) }; Plan.Thorns = 14u; Plan.ThornsPerSite = 2u;
    // White petals under a spray of violet stamens
    Plan.Flower = FormulateOpenFlower(4u, 0.027f, 0.022f, 0xE8E8D0u, 0xF6F2F2u, 0xF2E8EEu, 64u); Plan.Flower.Opening = 1.15f; Plan.Flower.TubeLength = 0.006f; Plan.Flower.ThroatRadius = 0.0052f; Plan.Flower.Stamen.Length = 0.038f; Plan.Flower.Stamen.LengthSpread = 0.12f; Plan.Flower.Stamen.Radius = 0.00022f; Plan.Flower.StamenSpread = 0.85f; Plan.Flower.Stamen.Segments = 3u; Plan.Flower.Stamen.FootPigment = DecodePigment(0xEFE4EEu); Plan.Flower.Stamen.TipPigment = DecodePigment(0x9A4CA8u); Plan.Flower.Stamen.KnobPigment = DecodePigment(0x7A4488u); Plan.Flower.Stamen.KnobRadius = 0.0006f; Plan.Flower.Stamen.KnobLength = 0.0018f; Plan.Flower.StyleLength = 0.042f; Plan.Flower.StyleRadius = 0.0005f; Plan.Flower.StylePigment = DecodePigment(0x9AA86Au);
    Plan.AxilFlowers = 4u; Plan.FlowerShare = 0.42f; Plan.Pedicel = 0.044f; Plan.PedicelRadius = 0.0012f; Plan.PedicelPigment = DecodePigment(0x93A060u);
    Plan.Fruit = { .Length = 0.036f, .Radius = 0.0095f, .FootRatio = 0.35f, .TipRatio = 0.3f, .Rows = 12u, .Columns = 14u, .FootPigment = DecodePigment(0x7E9A4Cu), .Pigment = DecodePigment(0x86A050u), .TipPigment = DecodePigment(0x8AA054u), .StripePigment = DecodePigment(0xB8C488u), .StripeShare = 0.6f }; Plan.Fruits = 2u; Plan.FruitShare = 0.30f;
    Plan.Root = FormulateWoodyRoot(0.95f, 0.70f, 12u, 0.13f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowBrittlebush(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 13u; Plan.StandRadius = 0.070f; Plan.Splay = 1.02f;
    Plan.Tiers = { { FormulateTwig(0.26f, 0.0090f, 0.0048f, 0x8A7C68u, 0xA89E86u, 22u, 12u, 0.7f, 0.5f, 0.05f), 4u, 0.55f, 0.35f, 0.98f, 0.9f }, { FormulateTwig(0.13f, 0.0042f, 0.0026f, 0xA89E86u, 0xB8BCA0u, 24u, 10u, 0.6f, 0.6f), 2u, 0.30f, 0.90f, 0.97f, 1.0f }, { FormulateTwig(0.27f, 0.0016f, 0.0011f, 0xB4B890u, 0xA8A85Au, 14u, 7u, 0.35f, 0.9f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.062f, .Width = 0.034f, .Thickness = 0.0011f, .FootWidth = 0.16f, .WidestPosition = 0.42f, .TipPower = 1.8f, .TipExponent = 0.85f, .Bend = 0.25f, .Fold = 0.35f, .FoldTip = 0.15f, .Undulation = 0.10f, .Rows = 11u, .Columns = 10u, .FootPigment = DecodePigment(0xB8BEA6u), .Pigment = DecodePigment(0xAEB8A2u), .TipPigment = DecodePigment(0xB4BCA6u), .RibPigment = DecodePigment(0xCCD0BAu), .RibShare = 0.6f };
    Plan.Foliage.Sites = 14u; Plan.Foliage.Angle = 0.95f; Plan.Foliage.From = 0.12f; Plan.FoliageFrom = 1u;
    Plan.Flower = FormulateDaisy(13u, 1u, 0.0125f, 0.0062f, 0.0062f, 0xE8B020u, 0xF2C42Cu, 0xEFC030u, 0xC88A1Cu); Plan.FlowerShare = 0.72f; Plan.Pedicel = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.38f, 0.55f, 14u, 0.11f);
    Plan.FoliageUntil = 2u;
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowMormonTea(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 15u; Plan.StandRadius = 0.105f; Plan.Splay = 0.78f;
    Plan.Tiers = { { FormulateTwig(0.44f, 0.0085f, 0.0036f, 0x7E7058u, 0x8E9A52u, 26u, 11u, 0.8f, 0.6f, 0.05f), 9u, 0.42f, 0.18f, 0.98f, 0.85f }, { FormulateTwig(0.32f, 0.0026f, 0.0017f, 0x7E9E42u, 0x86AA44u, 26u, 8u, 0.35f, 0.7f), 7u, 0.30f, 0.12f, 0.90f, 0.75f }, { FormulateTwig(0.20f, 0.0016f, 0.0011f, 0x86AA44u, 0x94B84Cu, 20u, 7u, 0.25f, 0.6f), 0u } };
    for (uint32_t Tier = 1u; Tier < 3u; ++Tier) { Plan.Tiers[Tier].Axis.Ringing = 0.12f; Plan.Tiers[Tier].Axis.RingSpacing = 0.036f; Plan.Tiers[Tier].Axis.Tissue = TissueCategory::Epidermis; }
    Plan.Foliage.Leaf = FormulateLeaf(0.0045f, 0.0012f, 0.9f, 0.2f, 0xA89A5Au, 0x8A7448u, 0x5E4A34u); Plan.Foliage.Leaf.Tissue = TissueCategory::Papery; Plan.Foliage.Leaf.Rows = 4u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.PerSite = 2u; Plan.Foliage.Sites = 4u; Plan.Foliage.Angle = 0.25f; Plan.FoliageFrom = 1u;
    Plan.Fruit = { .Length = 0.0060f, .Radius = 0.0026f, .Rows = 6u, .Columns = 8u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xB8A848u), .Pigment = DecodePigment(0xD8BC48u), .TipPigment = DecodePigment(0xC89A3Cu) }; Plan.Fruits = 6u; Plan.FruitShare = 0.42f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.55f, 0.75f, 14u, 0.10f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowCreosote(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 11u; Plan.StandRadius = 0.085f; Plan.Splay = 0.78f;
    Plan.Tiers = { { FormulateTwig(1.55f, 0.0165f, 0.0050f, 0x7E7468u, 0x8E8472u, 50u, 12u, 0.9f, 0.35f, 0.05f), 11u, 0.62f, 0.25f, 0.98f, 0.65f }, { FormulateTwig(0.55f, 0.0044f, 0.0018f, 0x8E8472u, 0x7E6A4Au, 22u, 8u, 1.1f, 0.5f), 7u, 0.72f, 0.20f, 0.98f, 0.7f }, { FormulateTwig(0.17f, 0.0017f, 0.0009f, 0x7E6A4Au, 0x8A7E4Au, 16u, 7u, 1.1f, 0.5f), 0u } };
    Plan.Tiers[0].Axis.Ringing = 0.05f; Plan.Tiers[0].Axis.RingSpacing = 0.06f;
    // Two leaflets joined at the base
    Plan.Foliage.Leaf = { .Length = 0.0165f, .Width = 0.0082f, .Thickness = 0.0006f, .FootWidth = 0.40f, .WidestPosition = 0.42f, .TipPower = 1.9f, .TipExponent = 0.8f, .Bend = -0.35f, .Fold = 0.35f, .Rows = 5u, .Columns = 6u, .FootPigment = DecodePigment(0x90A038u), .Pigment = DecodePigment(0x62782Cu), .TipPigment = DecodePigment(0x6E8230u) };
    Plan.Foliage.Sites = 7u; Plan.Foliage.PerSite = 4u; Plan.Foliage.Angle = 0.85f; Plan.FoliageFrom = 2u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0105f, 0.0062f, 0xD8B82Cu, 0xF2CE2Cu, 0xEEC828u, 10u); Plan.Flower.Petal.Twist = 1.1f; Plan.FlowerShare = 0.22f; Plan.Pedicel = 0.007f;
    Plan.Fruit = { .Length = 0.0065f, .Radius = 0.0034f, .ThornCount = 46u, .Thorn = { .Length = 0.0030f, .Radius = 0.00009f, .Sway = 0.3f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE8E0D0u), .TipPigment = DecodePigment(0xF4F0E8u) }, .Rows = 7u, .Columns = 9u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xC8C0A8u), .Pigment = DecodePigment(0xD8D0BCu), .TipPigment = DecodePigment(0xC8BCA0u) }; Plan.Fruits = 1u; Plan.FruitShare = 0.15f;
    Plan.Root = FormulateWoodyRoot(0.60f, 1.05f, 16u, 0.12f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowNitreBush(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 13u; Plan.StandRadius = 0.095f; Plan.Splay = 1.02f;
    Plan.Tiers = { { FormulateTwig(0.62f, 0.0115f, 0.0046f, 0xA89C88u, 0xC4BCA8u, 32u, 12u, 1.1f, 0.35f, 0.05f), 10u, 0.75f, 0.18f, 0.98f, 0.8f }, { FormulateTwig(0.31f, 0.0040f, 0.0014f, 0xC4BCA8u, 0xD4CEBCu, 28u, 8u, 0.9f, 0.3f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0190f, 0.0125f, 0.22f, 0.72f, 0xA8B490u, 0x93A886u, 0x9CB08Cu); Plan.Foliage.Leaf.Thickness = 0.0016f; Plan.Foliage.Leaf.TipPower = 2.8f; Plan.Foliage.Leaf.TipExponent = 0.42f; Plan.Foliage.Leaf.Rows = 7u; Plan.Foliage.Leaf.Columns = 8u; Plan.Foliage.Leaf.Tissue = TissueCategory::Epidermis; Plan.Foliage.Sites = 14u; Plan.Foliage.PerSite = 2u; Plan.FoliageFrom = 1u;
    Plan.Fruit = FormulateBerry(0.0090f, 0.0044f, 0xB8483Cu, 0xC43A34u, 0xA82E30u); Plan.Fruit.Rows = 7u; Plan.Fruit.Columns = 9u; Plan.Fruits = 6u; Plan.FruitShare = 0.45f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.60f, 1.0f, 15u, 0.10f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowWhiteBroom(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 9u; Plan.StandRadius = 0.085f; Plan.Splay = 0.75f;
    Plan.Tiers = { { FormulateTwig(0.92f, 0.0165f, 0.0060f, 0x8A7C62u, 0x9AA06Eu, 32u, 14u, 0.9f, 0.35f, 0.06f), 10u, 0.55f, 0.15f, 0.98f, 0.8f }, { FormulateTwig(0.60f, 0.0034f, 0.0018f, 0x9AA878u, 0x8EA274u, 22u, 8u, 0.8f, -0.4f), 6u, 0.42f, 0.12f, 0.95f, 0.75f }, { FormulateTwig(0.48f, 0.0016f, 0.0008f, 0x93A87Cu, 0x9DB288u, 28u, 6u, 0.7f, -0.9f), 0u } };
    Plan.Foliage.Sites = 0u;
    FlowerShape& Pea = Plan.Flower; Pea = FormulateOpenFlower(4u, 0.0105f, 0.0080f, 0xD8C8CCu, 0xF6F2F0u, 0xF2ECEAu, 5u); Pea.TubeLength = 0.0038f; Pea.TubePigment = DecodePigment(0x8A4A52u); Pea.UpperScale = 1.15f; Pea.LateralScale = 0.75f; Pea.LowerScale = 0.75f; Pea.Opening = 0.85f; Pea.Petal.Fold = 0.6f; Pea.Petal.Rows = 5u; Pea.Petal.Columns = 6u; Pea.Stamens = 0u; Pea.StyleLength = 0.0f;
    Plan.AxilFlowers = 11u; Plan.FlowerShare = 0.60f; Plan.Pedicel = 0.0f;
    Plan.Fruit = { .Length = 0.0125f, .Radius = 0.0048f, .TipRatio = 0.12f, .Rows = 8u, .Columns = 8u, .FootPigment = DecodePigment(0x9AA868u), .Pigment = DecodePigment(0xC0B078u), .TipPigment = DecodePigment(0x9A8458u) }; Plan.Fruits = 3u; Plan.FruitShare = 0.2f;
    Plan.Root = FormulateWoodyRoot(0.85f, 1.1f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowSilverCassia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 8u; Plan.StandRadius = 0.070f; Plan.Splay = 0.82f;
    Plan.Tiers = { { FormulateTwig(0.72f, 0.0135f, 0.0050f, 0x7A6E60u, 0x9A9484u, 34u, 13u, 0.9f, 0.4f, 0.05f), 15u, 0.65f, 0.15f, 0.98f, 0.7f }, { FormulateTwig(0.36f, 0.0040f, 0.0017f, 0x9A9484u, 0xB4B8A8u, 26u, 9u, 0.9f, 0.4f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.030f, .Width = 0.0024f, .Thickness = 0.0013f, .FootWidth = 0.7f, .WidestPosition = 0.4f, .TipPower = 3.0f, .TipExponent = 0.6f, .Bend = -0.25f, .Fold = 0.8f, .Rows = 5u, .Columns = 6u, .FootPigment = DecodePigment(0xB0BAAAu), .Pigment = DecodePigment(0xA6B4A6u), .TipPigment = DecodePigment(0xACB8A8u) }; Plan.Foliage.Leaflets = 5u; Plan.Foliage.RachisLength = 0.040f; Plan.Foliage.RachisRadius = 0.0008f; Plan.Foliage.Terminal = false; Plan.Foliage.Sites = 15u; Plan.Foliage.Angle = 0.85f; Plan.FoliageFrom = 1u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0100f, 0.0088f, 0xE0A820u, 0xF4C828u, 0xF0C024u, 10u); Plan.Flower.Petal.Fold = 0.7f; Plan.Flower.Opening = 0.95f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0x8A5A2Au); Plan.AxilFlowers = 7u; Plan.FlowerShare = 0.62f; Plan.Pedicel = 0.010f;
    Plan.Fruit = { .Length = 0.060f, .Radius = 0.0052f, .FootRatio = 0.4f, .TipRatio = 0.3f, .Curve = 0.4f, .Flatness = 0.22f, .Seeds = 7u, .SeedRelief = 0.10f, .Rows = 24u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0x8A7A4Au), .Pigment = DecodePigment(0x6E4A30u), .TipPigment = DecodePigment(0x5A3A28u) }; Plan.Fruits = 2u; Plan.FruitShare = 0.30f;
    Plan.Root = FormulateWoodyRoot(0.65f, 0.85f);
    GrowShrub(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateDesertShrubRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 11u> Rules
    {{
        { "white_bursage", GrowWhiteBursage },
        { "desert_holly", GrowDesertHolly },
        { "arta", GrowArta },
        { "sodom_apple", GrowSodomApple },
        { "caper_bush", GrowCaper },
        { "brittlebush", GrowBrittlebush },
        { "mormon_tea", GrowMormonTea },
        { "creosote_bush", GrowCreosote },
        { "nitre_bush", GrowNitreBush },
        { "white_broom", GrowWhiteBroom },
        { "silver_cassia", GrowSilverCassia },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
