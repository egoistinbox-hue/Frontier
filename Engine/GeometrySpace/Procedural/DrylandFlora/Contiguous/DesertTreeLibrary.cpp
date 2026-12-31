/*============================================================================================================================================
                                                             DESERTTREELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: desert trees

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

void GrowMulga(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 5u; Plan.StandRadius = 0.115f; Plan.Splay = 0.62f;
    Plan.Tiers = { { FormulateTwig(1.95f, 0.045f, 0.0105f, 0x5E5046u, 0x74665Au, 62u, 20u, 0.9f, 0.35f, 0.11f), 14u, 0.68f, 0.24f, 0.99f, 0.75f }, { FormulateTwig(0.60f, 0.0078f, 0.0026f, 0x74665Au, 0x8A7E68u, 26u, 9u, 1.0f, 0.45f), 11u, 0.62f, 0.16f, 0.98f, 0.8f }, { FormulateTwig(0.24f, 0.0023f, 0.0012f, 0x8A7E68u, 0x9A9676u, 28u, 7u, 0.7f, 0.6f), 0u } };
    // Phyllodes: flattened stalks that stand upright and shed rain to the trunk
    Plan.Foliage.Leaf = FormulateLeaf(0.085f, 0.0052f, 0.5f, 0.45f, 0xA8AE8Cu, 0x93A284u, 0x9AA68Au); Plan.Foliage.Leaf.Thickness = 0.0006f; Plan.Foliage.Leaf.Bend = -0.25f; Plan.Foliage.Leaf.Rows = 5u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Sites = 24u; Plan.Foliage.Angle = 0.42f; Plan.FoliageFrom = 2u;
    // Yellow catkins
    Plan.Fruit = { .Length = 0.024f, .Radius = 0.0026f, .FootRatio = 0.8f, .TipRatio = 0.6f, .ThornCount = 70u, .Thorn = { .Length = 0.0024f, .Radius = 0.00012f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF0C830u), .TipPigment = DecodePigment(0xF4D848u) }, .Rows = 14u, .Columns = 10u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xD8B02Cu), .Pigment = DecodePigment(0xECC42Cu), .TipPigment = DecodePigment(0xECC42Cu) }; Plan.Fruits = 3u; Plan.FruitShare = 0.40f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(1.1f, 1.3f, 14u, 0.15f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowMadagascarOcotillo(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 9u; Plan.StandRadius = 0.14f; Plan.Splay = 0.34f;
    Plan.Tiers =
    {
        { .Axis = { .Length = 2.65f, .FootRadius = 0.032f, .TipRadius = 0.016f, .Taper = 0.85f, .Flare = 0.22f, .Wander = 0.28f, .Rise = 0.45f, .Relief = 0.05f, .ReliefSize = 0.018f, .Rows = 140u, .Columns = 20u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x98948Eu), .TipPigment = DecodePigment(0xAEAAA2u), .CrackPigment = DecodePigment(0x5E5A54u) }, .Branches = 2u, .Angle = 0.38f, .From = 0.55f, .To = 0.85f, .Falloff = 0.72f },
        { .Axis = { .Length = 0.95f, .FootRadius = 0.015f, .TipRadius = 0.010f, .Wander = 0.20f, .Rise = 0.65f, .Rows = 64u, .Columns = 16u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0xA8A49Cu), .TipPigment = DecodePigment(0xB4B0A8u) }, .Branches = 0u },
    };
    Plan.Thorn = { .Length = 0.022f, .Radius = 0.0016f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0xAEAAA2u), .TipPigment = DecodePigment(0x4E4842u) };
    Plan.Thorns = 68u; Plan.ThornsPerSite = 1u; Plan.ThornFrom = 0u;
    // Small oval leaves held vertically against the midday sun
    Plan.Foliage.Leaf = { .Length = 0.026f, .Width = 0.016f, .Thickness = 0.0014f, .FootWidth = 0.22f, .WidestPosition = 0.55f, .TipPower = 2.4f, .TipExponent = 0.50f, .Twist = 1.45f, .Rows = 7u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8EA86Cu), .Pigment = DecodePigment(0x648E4Cu), .TipPigment = DecodePigment(0x6E9652u) };
    Plan.Foliage.Sites = 58u; Plan.Foliage.PerSite = 2u; Plan.Foliage.From = 0.08f; Plan.Foliage.Angle = 1.05f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateTubeFlower(0.0045f, 0.0020f, 0xC8CC9Cu, 0xEAE8CAu, 0.002f, 4u); Plan.FlowerShare = 0.35f; Plan.Umbel = 18u; Plan.Pedicel = 0.018f; Plan.PedicelRadius = 0.0007f;
    Plan.Root = { .TapLength = 0.45f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 14u, .LateralLength = 1.05f, .LateralRadius = 0.12f, .LateralDip = 0.22f, .BranchCount = 4u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertDate(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 3u; Plan.Splay = 0.58f;
    Plan.Trunk = { .Length = 1.05f, .FootRadius = 0.115f, .TipRadius = 0.085f, .Flare = 0.36f, .Wander = 0.45f, .Relief = 0.13f, .ReliefSize = 0.028f, .Rows = 54u, .Columns = 44u, .FootPigment = DecodePigment(0x685C50u), .TipPigment = DecodePigment(0x786A5Cu), .CrackPigment = DecodePigment(0x2E2620u), .CrackShare = 0.78f };
    Plan.Tiers =
    {
        { FormulateTwig(1.15f, 0.042f, 0.015f, 0x76685Au, 0x6C8454u, 36u, 18u, 0.85f, 0.30f, 0.06f), 6u, 0.72f, 0.25f, 0.96f, 0.75f },
        { FormulateTwig(0.48f, 0.010f, 0.0036f, 0x6C8454u, 0x648C48u, 22u, 9u, 0.95f, -0.15f), 6u, 0.70f, 0.18f, 0.96f, 0.78f },
        { FormulateTwig(0.24f, 0.0028f, 0.0013f, 0x648C48u, 0x6E964Eu, 16u, 7u, 0.85f, -0.45f), 0u },
    };
    Plan.Tiers[0].Axis.Flare = 0.05f;
    Plan.Thorn = { .Length = 0.038f, .Radius = 0.0011f, .Sway = 0.02f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x6E964Eu), .TipPigment = DecodePigment(0x8C7444u) };
    Plan.Thorns = 6u; Plan.ThornsPerSite = 1u; Plan.ThornFrom = 2u;
    Plan.Foliage.Leaf = { .Length = 0.032f, .Width = 0.016f, .Thickness = 0.0008f, .FootWidth = 0.25f, .WidestPosition = 0.55f, .TipPower = 2.2f, .TipExponent = 0.6f, .Fold = 0.22f, .Rows = 6u, .Columns = 6u, .FootPigment = DecodePigment(0x8AA268u), .Pigment = DecodePigment(0x6E8C5Cu), .TipPigment = DecodePigment(0x769462u) };
    Plan.Foliage.Sites = 6u; Plan.Foliage.PerSite = 2u; Plan.FoliageFrom = 2u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0055f, 0.0026f, 0x9CB050u, 0xBCC858u, 0xC8D264u, 10u); Plan.Flower.Petal.Rows = 4u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.Stamens = 5u;
    Plan.AxilFlowers = 3u; Plan.FlowerShare = 0.35f; Plan.Pedicel = 0.006f;
    Plan.Fruit = { .Length = 0.032f, .Radius = 0.0115f, .FootRatio = 0.45f, .TipRatio = 0.42f, .Rows = 10u, .Columns = 12u, .FootPigment = DecodePigment(0x96A44Au), .Pigment = DecodePigment(0xCFA23Eu), .TipPigment = DecodePigment(0xBE8E34u) };
    Plan.Fruits = 2u; Plan.FruitShare = 0.55f;
    Plan.Root = FormulateWoodyRoot(1.35f, 1.50f, 16u, 0.18f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowFrankincense(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.85f;
    Plan.Trunk = FormulateTrunk(0.34f, 0.120f, 0.092f, 0xBCA680u, 0xC4AE88u, 0x7A5C3Eu, 0.045f, 0.045f, 32u, 48u); Plan.Trunk.CrackShare = 0.5f;
    Plan.Tiers = { { FormulateTwig(1.15f, 0.0368f, 0.0215f, 0xC4AE88u, 0xB09878u, 44u, 24u, 1.8f, 0.55f, 0.04f), 8u, 0.72f, 0.32f, 0.98f, 0.75f }, { FormulateTwig(0.36f, 0.0155f, 0.0072f, 0xB09878u, 0x9A8468u, 22u, 12u, 1.4f, 0.6f, 0.03f), 0u } };
    // Crumpled feather leaves crowded at the tips
    Plan.Foliage.Leaf = FormulateLeaf(0.034f, 0.0160f, 0.45f, 0.42f, 0x93A25Au, 0x6A8A44u, 0x74924Cu); Plan.Foliage.Leaf.Undulation = 0.45f; Plan.Foliage.Leaf.Waves = 4.0f; Plan.Foliage.Leaf.Lobing = 0.18f; Plan.Foliage.Leaf.LobeCount = 5.0f; Plan.Foliage.Leaf.Rows = 13u; Plan.Foliage.Leaf.Columns = 8u; Plan.Foliage.Leaflets = 7u; Plan.Foliage.RachisLength = 0.170f; Plan.Foliage.RachisRadius = 0.0013f; Plan.Foliage.Sites = 11u; Plan.Foliage.From = 0.68f; Plan.Foliage.Angle = 1.05f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0052f, 0.0036f, 0xEFE4C0u, 0xF2E8CCu, 0xE8D8B4u, 8u); Plan.Flower.ThroatPigment = DecodePigment(0xC8603Au); Plan.Flower.Petal.Rows = 5u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.StyleLength = 0.0f; Plan.FlowerShare = 0.55f; Plan.Umbel = 13u; Plan.Pedicel = 0.026f; Plan.PedicelRadius = 0.0009f; Plan.PedicelPigment = DecodePigment(0x9A9A60u);
    Plan.Root = FormulateWoodyRoot(0.55f, 1.15f, 14u, 0.18f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertWillow(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.12f; Plan.Splay = 0.52f;
    Plan.Tiers = { { FormulateTwig(1.95f, 0.036f, 0.0095f, 0x6E6052u, 0x86765Eu, 60u, 20u, 1.0f, 0.25f, 0.10f), 13u, 0.62f, 0.25f, 0.98f, 0.7f }, { FormulateTwig(0.62f, 0.0070f, 0.0026f, 0x86765Eu, 0x8E8A5Au, 26u, 9u, 1.0f, 0.0f), 5u, 0.60f, 0.20f, 0.98f, 0.8f }, { FormulateTwig(0.32f, 0.0025f, 0.0014f, 0x8E8A5Au, 0x8E9A56u, 22u, 7u, 0.8f, -0.3f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.130f, 0.0052f, 0.45f, 0.40f, 0x9AB45Eu, 0x70983Eu, 0x7AA046u); Plan.Foliage.Leaf.TipExponent = 0.95f; Plan.Foliage.Leaf.Bend = 0.55f; Plan.Foliage.Leaf.Droop = 0.5f; Plan.Foliage.Sites = 14u; Plan.Foliage.Angle = 0.75f; Plan.FoliageFrom = 2u;
    // Frilled trumpets like small orchids
    Plan.Flower = FormulateOpenFlower(5u, 0.0190f, 0.0185f, 0xF2E8C8u, 0xE0A2CCu, 0xC876B4u, 4u); Plan.Flower.TubeLength = 0.030f; Plan.Flower.TubeRadius = 0.0026f; Plan.Flower.ThroatRadius = 0.0100f; Plan.Flower.TubePigment = DecodePigment(0xB07898u); Plan.Flower.Petal.Undulation = 0.30f; Plan.Flower.Petal.Waves = 4.0f; Plan.Flower.Petal.Bend = 0.55f; Plan.Flower.Petal.VeinSpacing = 0.0020f; Plan.Flower.Petal.Columns = 14u; Plan.Flower.Opening = 0.95f; Plan.Flower.LowerScale = 1.3f; Plan.Flower.Stamen.Length = 0.010f;
    Plan.FlowerShare = 0.50f; Plan.Umbel = 4u; Plan.Pedicel = 0.010f; Plan.PedicelRadius = 0.0011f; Plan.PedicelPigment = DecodePigment(0x9A7A78u);
    Plan.Fruit = { .Length = 0.200f, .Radius = 0.0030f, .FootRatio = 0.7f, .TipRatio = 0.35f, .Curve = 0.25f, .Rows = 18u, .Columns = 7u, .FootPigment = DecodePigment(0x8A8450u), .Pigment = DecodePigment(0x94804Eu), .TipPigment = DecodePigment(0x7E6440u) }; Plan.Fruits = 1u; Plan.FruitShare = 0.30f;
    Plan.Root = FormulateWoodyRoot(1.0f, 1.1f, 14u, 0.14f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDragonTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 26u; Shape.CoreRadius = 0.030f; Shape.CoreHeight = 0.055f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 1.35f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.75f; Shape.SkirtPigment = DecodePigment(0xA08C70u);
    BladeShape& Leaf = Shape.Leaf;
    Leaf = FormulateLeaf(0.30f, 0.021f, 1.15f, 0.10f, 0xB08A58u, 0x6E8E5Cu, 0x7A9666u); Leaf.TipPower = 1.6f; Leaf.TipExponent = 0.95f; Leaf.Thickness = 0.0030f; Leaf.Fold = 0.45f; Leaf.FoldTip = 0.5f; Leaf.Bend = 0.06f; Leaf.Rows = 9u; Leaf.Columns = 8u; Leaf.Tissue = TissueCategory::Epidermis;
    Plan.Trunk = FormulateTrunk(1.55f, 0.205f, 0.150f, 0x9A8A78u, 0xA49480u, 0x5E4E40u, 0.045f, 0.045f, 80u, 64u); Plan.Trunk.Wander = 0.15f; Plan.Trunk.CrackShare = 0.4f;
    Plan.Forks = 5u; Plan.TripleShare = 0.80f; Plan.ForkAngle = 0.66f; Plan.ForkLift = 0.34f; Plan.ForkRatio = 0.64f; Plan.GirthRatio = 0.58f;
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 1.0f, .TapTip = 0.20f, .LateralCount = 18u, .LateralLength = 1.35f, .LateralRadius = 0.13f, .LateralDip = 0.25f, .BranchCount = 5u, .Pigment = DecodePigment(0x8A6A50u), .TipPigment = DecodePigment(0xB8946Cu) };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowSaxaul(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 3u; Plan.Splay = 0.62f;
    Plan.Trunk = { .Length = 0.72f, .FootRadius = 0.110f, .TipRadius = 0.082f, .Flare = 0.4f, .Wander = 1.3f, .Relief = 0.16f, .ReliefSize = 0.028f, .Rows = 60u, .Columns = 56u, .FootPigment = DecodePigment(0x8A7A68u), .TipPigment = DecodePigment(0x948672u), .CrackPigment = DecodePigment(0x3E3228u), .CrackShare = 0.75f };
    Plan.Tiers = { { FormulateTwig(1.05f, 0.052f, 0.016f, 0x948672u, 0xA89C88u, 50u, 26u, 1.7f, 0.5f, 0.11f), 11u, 0.72f, 0.25f, 0.98f, 0.75f }, { FormulateTwig(0.58f, 0.0115f, 0.0040f, 0xA89C88u, 0xBCB29Cu, 26u, 10u, 1.4f, 0.4f, 0.04f), 10u, 0.68f, 0.15f, 0.98f, 0.8f }, { FormulateTwig(0.36f, 0.0026f, 0.0011f, 0xB4AE90u, 0x8AA05Au, 20u, 7u, 1.3f, -0.8f), 0u } };
    Plan.Tiers[2].Axis.Ringing = 0.14f; Plan.Tiers[2].Axis.RingSpacing = 0.012f;
    // Leaves are reduced: jointed green twigs do the work
    Plan.Foliage.Leaf = { .Length = 0.085f, .Width = 0.0024f, .Thickness = 0.0020f, .FootWidth = 0.8f, .WidestPosition = 0.2f, .TipPower = 3.0f, .TipExponent = 0.6f, .Droop = 0.9f, .Rows = 7u, .Columns = 6u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9AA868u), .Pigment = DecodePigment(0x7E9A56u), .TipPigment = DecodePigment(0x88A25Cu) }; Plan.Foliage.Sites = 15u; Plan.Foliage.PerSite = 2u; Plan.Foliage.Angle = 0.55f; Plan.FoliageFrom = 2u;
    Plan.Fruit = { .Length = 0.0030f, .Radius = 0.0045f, .Flatness = 1.0f, .Rows = 5u, .Columns = 10u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xB8A078u), .Pigment = DecodePigment(0xCCB48Cu), .TipPigment = DecodePigment(0xA88A60u) }; Plan.Fruits = 5u; Plan.FruitShare = 0.35f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(1.25f, 1.6f, 16u, 0.22f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowIronwood(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.72f;
    Plan.Trunk = FormulateTrunk(0.62f, 0.125f, 0.095f, 0x7E7468u, 0x8A8072u, 0x3A322Au, 0.13f, 0.030f, 52u, 56u);
    Plan.Tiers = { { FormulateTwig(1.25f, 0.0504f, 0.0170f, 0x8A8072u, 0x948A78u, 46u, 24u, 1.1f, 0.40f, 0.10f), 13u, 0.66f, 0.22f, 0.98f, 0.8f }, { FormulateTwig(0.56f, 0.0110f, 0.0036f, 0x948A78u, 0x9A9678u, 24u, 10u, 1.0f, 0.4f, 0.03f), 10u, 0.66f, 0.14f, 0.98f, 0.8f }, { FormulateTwig(0.24f, 0.0025f, 0.0013f, 0x9A9678u, 0x9AA078u, 18u, 7u, 0.8f, 0.4f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0150f, 0.0068f, 0.35f, 0.55f, 0xA4AE88u, 0x889A78u, 0x90A27Eu); Plan.Foliage.Leaf.Rows = 5u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaflets = 4u; Plan.Foliage.RachisLength = 0.034f; Plan.Foliage.RachisRadius = 0.0006f; Plan.Foliage.Sites = 8u; Plan.FoliageFrom = 2u;
    Plan.Thorn = { .Length = 0.0085f, .Radius = 0.0007f, .Hook = 0.6f, .HookOnset = 0.3f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0xA89878u), .TipPigment = DecodePigment(0x5E4A38u) }; Plan.Thorns = 4u; Plan.ThornsPerSite = 2u; Plan.ThornFrom = 2u;
    Plan.Flower = FormulateOpenFlower(4u, 0.0085f, 0.0068f, 0xE4D4E0u, 0xC89ACAu, 0xB07EBAu, 0u); Plan.Flower.UpperScale = 1.25f; Plan.Flower.LateralScale = 0.8f; Plan.Flower.LowerScale = 0.8f; Plan.Flower.Opening = 0.8f; Plan.Flower.StyleLength = 0.0f; Plan.Flower.Petal.Rows = 5u; Plan.Flower.Petal.Columns = 6u; Plan.AxilFlowers = 3u; Plan.FlowerShare = 0.45f; Plan.Pedicel = 0.005f;
    Plan.Fruit = { .Length = 0.045f, .Radius = 0.0055f, .FootRatio = 0.4f, .TipRatio = 0.25f, .Seeds = 3u, .SeedRelief = 0.35f, .Rows = 14u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0x9A8458u), .Pigment = DecodePigment(0xA88A5Cu), .TipPigment = DecodePigment(0x8A6A48u) }; Plan.Fruits = 1u; Plan.FruitShare = 0.18f;
    Plan.Root = FormulateWoodyRoot(1.3f, 1.4f, 14u, 0.20f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowSmokeTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.62f;
    Plan.Trunk = FormulateTrunk(0.32f, 0.082f, 0.064f, 0x9A9080u, 0xA8A08Eu, 0x4E463Au, 0.12f, 0.022f, 34u, 44u);
    Plan.Tiers = { { FormulateTwig(1.05f, 0.0339f, 0.0110f, 0xA8A08Eu, 0xB4B0A0u, 40u, 20u, 1.4f, 0.40f, 0.08f), 17u, 0.62f, 0.14f, 0.98f, 0.8f }, { FormulateTwig(0.50f, 0.0070f, 0.0026f, 0xB4B4A4u, 0xBCC0B0u, 24u, 8u, 1.2f, 0.35f), 15u, 0.72f, 0.08f, 0.98f, 0.8f }, { FormulateTwig(0.20f, 0.0020f, 0.0007f, 0xBCC0B0u, 0xC4C8B8u, 18u, 6u, 0.7f, 0.2f), 0u } };
    Plan.Foliage.Sites = 0u;
    // Twigs end in spines; side spines make the grey haze
    Plan.Thorn = { .Length = 0.030f, .LengthSpread = 0.4f, .Radius = 0.0008f, .Sway = 0.05f, .Sides = 4u, .Segments = 3u, .FootPigment = DecodePigment(0xBCC0B0u), .TipPigment = DecodePigment(0xA8A48Eu) }; Plan.Thorns = 13u; Plan.ThornFrom = 2u;
    Plan.Flower = FormulateOpenFlower(4u, 0.0078f, 0.0062f, 0x5E4CB0u, 0x4038A8u, 0x3A2E94u, 0u); Plan.Flower.UpperScale = 1.2f; Plan.Flower.LateralScale = 0.85f; Plan.Flower.LowerScale = 0.85f; Plan.Flower.Opening = 0.75f; Plan.Flower.StyleLength = 0.0f; Plan.Flower.Petal.Rows = 5u; Plan.Flower.Petal.Columns = 6u; Plan.AxilFlowers = 6u; Plan.FlowerShare = 0.55f; Plan.Pedicel = 0.003f;
    Plan.Root = FormulateWoodyRoot(0.90f, 1.0f, 14u, 0.16f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowCatclaw(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 9u; Plan.StandRadius = 0.105f; Plan.Splay = 0.80f;
    Plan.Tiers = { { FormulateTwig(1.35f, 0.0235f, 0.0070f, 0x7E7060u, 0x8E7E68u, 48u, 16u, 1.4f, 0.30f, 0.08f), 11u, 0.70f, 0.22f, 0.98f, 0.75f }, { FormulateTwig(0.58f, 0.0058f, 0.0022f, 0x8E7E68u, 0x94846Au, 26u, 8u, 1.3f, 0.2f), 8u, 0.72f, 0.15f, 0.98f, 0.8f }, { FormulateTwig(0.21f, 0.0021f, 0.0011f, 0x94846Au, 0x8E8A5Eu, 18u, 7u, 1.1f, 0.2f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0095f, 0.0046f, 0.5f, 0.5f, 0x9AAC68u, 0x7A9450u, 0x829C58u); Plan.Foliage.Leaf.Rows = 4u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaflets = 4u; Plan.Foliage.RachisLength = 0.028f; Plan.Foliage.RachisRadius = 0.0005f; Plan.Foliage.Terminal = false; Plan.Foliage.Sites = 9u; Plan.Foliage.PerSite = 1u; Plan.FoliageFrom = 2u;
    Plan.Thorn = { .Length = 0.0075f, .Radius = 0.0013f, .Hook = 1.7f, .HookOnset = 0.2f, .Flatness = 0.6f, .Sway = 0.0f, .Sides = 5u, .Segments = 4u, .FootPigment = DecodePigment(0x9A7E60u), .TipPigment = DecodePigment(0x4E3426u) }; Plan.Thorns = 5u; Plan.ThornFrom = 1u;
    // Bottle brushes of cream stamens
    Plan.Flower = FormulateOpenFlower(5u, 0.0022f, 0.0014f, 0xE8E0B0u, 0xF0E8BCu, 0xE8DCA0u, 9u); Plan.Flower.StamenSpread = 1.2f; Plan.Flower.Stamen = { .Length = 0.0056f, .Radius = 0.00011f, .KnobRadius = 0.00028f, .KnobLength = 0.0005f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF2EAC0u), .TipPigment = DecodePigment(0xF2EAC0u), .KnobPigment = DecodePigment(0xE8D478u) }; Plan.Flower.StyleLength = 0.0f; Plan.Flower.Petal.Rows = 4u; Plan.Flower.Petal.Columns = 6u; Plan.FlowerShare = 0.16f; Plan.Umbel = 12u; Plan.Pedicel = 0.0f; Plan.PedicelRadius = 0.0008f; Plan.PedicelPigment = DecodePigment(0xC8C08Au);
    Plan.Fruit = { .Length = 0.080f, .Radius = 0.0085f, .FootRatio = 0.35f, .TipRatio = 0.25f, .Curve = 0.5f, .Flatness = 0.20f, .Seeds = 6u, .SeedRelief = 0.22f, .Coil = 1.4f, .Rows = 22u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xA07A4Eu), .Pigment = DecodePigment(0xA86A48u), .TipPigment = DecodePigment(0x8A5238u) }; Plan.Fruits = 1u; Plan.FruitShare = 0.22f;
    Plan.Root = FormulateWoodyRoot(0.90f, 1.0f, 14u, 0.12f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowAthel(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.55f;
    Plan.Trunk = FormulateTrunk(0.72f, 0.135f, 0.105f, 0x6E5C4Eu, 0x7A6858u, 0x2E241Cu, 0.15f, 0.030f, 56u, 60u);
    Plan.Tiers = { { FormulateTwig(1.65f, 0.0556f, 0.0165f, 0x7A6858u, 0x8A7868u, 56u, 24u, 1.1f, 0.45f, 0.11f), 15u, 0.60f, 0.18f, 0.98f, 0.75f }, { FormulateTwig(0.72f, 0.0105f, 0.0034f, 0x8A7868u, 0x9A8E78u, 26u, 9u, 1.1f, 0.0f, 0.03f), 10u, 0.62f, 0.14f, 0.98f, 0.8f }, { FormulateTwig(0.30f, 0.0024f, 0.0011f, 0x9A9478u, 0x8CA088u, 20u, 6u, 1.0f, -0.8f), 0u } };
    // Grey-green jointed branchlets with leaves reduced to scales
    Plan.Foliage.Leaf = { .Length = 0.105f, .Width = 0.0019f, .Thickness = 0.0016f, .FootWidth = 0.8f, .WidestPosition = 0.2f, .TipPower = 3.0f, .TipExponent = 0.6f, .Droop = 1.1f, .Rows = 7u, .Columns = 6u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x93A488u), .Pigment = DecodePigment(0x829C86u), .TipPigment = DecodePigment(0x8CA48Cu) }; Plan.Foliage.Sites = 15u; Plan.Foliage.PerSite = 2u; Plan.Foliage.Angle = 0.55f; Plan.FoliageFrom = 2u;
    Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(1.6f, 1.9f, 18u, 0.20f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowUmbrellaThorn(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.68f;
    Plan.Trunk = { .Length = 1.05f, .FootRadius = 0.125f, .TipRadius = 0.095f, .Flare = 0.45f, .Wander = 0.7f, .Relief = 0.13f, .ReliefSize = 0.030f, .Rows = 70u, .Columns = 60u, .FootPigment = DecodePigment(0x6A5848u), .TipPigment = DecodePigment(0x7A6856u), .CrackPigment = DecodePigment(0x2A2018u), .CrackShare = 0.8f };
    Plan.Tiers = { { FormulateTwig(1.75f, 0.062f, 0.018f, 0x7A6856u, 0x8A7662u, 50u, 24u, 0.9f, -0.35f, 0.09f), 10u, 0.78f, 0.38f, 0.99f, 0.7f }, { FormulateTwig(0.62f, 0.0135f, 0.0042f, 0x8A7662u, 0x9A8468u, 26u, 10u, 1.0f, 0.0f, 0.04f), 9u, 0.75f, 0.15f, 0.98f, 0.75f }, { FormulateTwig(0.27f, 0.0030f, 0.0013f, 0x9A8468u, 0x8A7A54u, 22u, 7u, 1.0f, 0.1f), 0u } };
    Plan.Canopy = 1.0f;
    Plan.Foliage.Leaf = { .Length = 0.0120f, .Width = 0.0044f, .Thickness = 0.0004f, .FootWidth = 0.5f, .WidestPosition = 0.4f, .TipPower = 2.5f, .TipExponent = 0.5f, .Rows = 4u, .Columns = 6u, .FootPigment = DecodePigment(0x94A85Eu), .Pigment = DecodePigment(0x6A8A48u), .TipPigment = DecodePigment(0x72924Eu) }; Plan.Foliage.Leaflets = 5u; Plan.Foliage.RachisLength = 0.042f; Plan.Foliage.RachisRadius = 0.0006f; Plan.Foliage.Terminal = false; Plan.Foliage.Sites = 9u; Plan.Foliage.PerSite = 1u; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 2u;
    Plan.Thorn = { .Length = 0.042f, .Radius = 0.00095f, .Sway = 0.02f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0xD8D0C0u), .TipPigment = DecodePigment(0x8A6A50u) }; Plan.Thorns = 5u; Plan.ThornsPerSite = 2u; Plan.ThornFrom = 2u;
    Plan.Flower.TubeLength = 0.002f; Plan.Flower.TubeRadius = 0.0008f; Plan.Flower.ThroatRadius = 0.0026f; Plan.Flower.Petals = 6u; Plan.Flower.Petal.Length = 0.0024f; Plan.Flower.Petal.Width = 0.0016f; Plan.Flower.Petal.Pigment = Plan.Flower.Petal.TipPigment = Plan.Flower.Petal.FootPigment = DecodePigment(0xEFE6C4u); Plan.Flower.Stamens = 28u; Plan.Flower.StamenSpread = 1.4f; Plan.Flower.Stamen = { .Length = 0.0052f, .Radius = 0.00012f, .KnobRadius = 0.00030f, .KnobLength = 0.0006f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF2ECD0u), .TipPigment = DecodePigment(0xF2ECD0u), .KnobPigment = DecodePigment(0xE8D890u) }; Plan.AxilFlowers = 2u; Plan.FlowerShare = 0.35f; Plan.Pedicel = 0.013f;
    Plan.Fruit = { .Length = 0.105f, .Radius = 0.0046f, .FootRatio = 0.4f, .TipRatio = 0.25f, .Flatness = 0.6f, .Seeds = 9u, .SeedRelief = 0.28f, .Coil = 10.0f, .Rows = 40u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xA88E5Cu), .Pigment = DecodePigment(0xC0A26Au), .TipPigment = DecodePigment(0xA8864Eu) }; Plan.Fruits = 1u; Plan.FruitShare = 0.18f;
    Plan.Root = FormulateWoodyRoot(1.3f, 1.8f, 16u, 0.22f);
    GrowShrub(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateDesertTreeRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 12u> Rules
    {{
        { "mulga", GrowMulga },
        { "madagascar_ocotillo", GrowMadagascarOcotillo },
        { "desert_date", GrowDesertDate },
        { "frankincense", GrowFrankincense },
        { "desert_willow", GrowDesertWillow },
        { "dragon_blood_tree", GrowDragonTree },
        { "saxaul", GrowSaxaul },
        { "desert_ironwood", GrowIronwood },
        { "smoke_tree", GrowSmokeTree },
        { "catclaw_acacia", GrowCatclaw },
        { "athel", GrowAthel },
        { "umbrella_thorn", GrowUmbrellaThorn },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
