/*============================================================================================================================================
                                                             WILDFLOWERLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: desert flowers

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

void GrowSandVerbena(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 9u; Plan.StandRadius = 0.016f; Plan.Splay = 1.38f; Plan.Ground = 1.0f;
    Plan.Tiers = { { FormulateTwig(0.42f, 0.0026f, 0.0015f, 0xA06A62u, 0xA8806Cu, 34u, 8u, 1.3f), 5u, 0.85f, 0.20f, 0.95f, 0.55f }, { FormulateTwig(0.115f, 0.0014f, 0.0011f, 0xA8806Cu, 0x9A9A74u, 18u, 7u, 0.9f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.028f, .Width = 0.022f, .Thickness = 0.0012f, .FootWidth = 0.14f, .WidestPosition = 0.50f, .TipPower = 2.3f, .TipExponent = 0.55f, .Bend = 0.15f, .Fold = 0.25f, .Undulation = 0.20f, .Waves = 3.0f, .Rows = 10u, .Columns = 10u, .FootPigment = DecodePigment(0xA8AC80u), .Pigment = DecodePigment(0x809A68u), .TipPigment = DecodePigment(0x8AA06Eu) }; Plan.Foliage.Sites = 5u; Plan.Foliage.PerSite = 2u; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0072f, 0.0072f, 0xF0DCE8u, 0xCE58A6u, 0xC24C9Cu, 0u); Plan.Flower.TubeLength = 0.0150f; Plan.Flower.TubeRadius = 0.0007f; Plan.Flower.ThroatRadius = 0.0015f; Plan.Flower.TubePigment = DecodePigment(0xB86A9Au); Plan.Flower.Petal.Notch = 0.28f; Plan.Flower.Petal.FootWidth = 0.25f; Plan.Flower.StyleLength = 0.0f;
    Plan.FlowerShare = 0.78f; Plan.Umbel = 21u; Plan.Pedicel = 0.0f; Plan.PedicelRadius = 0.0007f; Plan.PedicelPigment = DecodePigment(0x9A8A70u);
    Plan.Root = { .TapLength = 0.22f, .TapSpread = 0.6f, .TapTip = 0.05f, .LateralCount = 10u, .LateralLength = 0.10f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowTumbleweedOnion(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.0180f; Plan.CrownHeight = 0.012f; Plan.Blades = 7u; Plan.InnerAngle = 0.65f; Plan.OuterAngle = 1.35f; Plan.DeadShare = 0.0f;
    Plan.Blade = FormulateLeaf(0.33f, 0.034f, 0.85f, 0.22f, 0xB4BC90u, 0x86A27Eu, 0x98A67Cu); Plan.Blade.TipExponent = 0.95f; Plan.Blade.Fold = 0.45f; Plan.Blade.FoldTip = 0.4f; Plan.Blade.Undulation = 0.38f; Plan.Blade.Waves = 8.0f; Plan.Blade.VeinSpacing = 0.0026f; Plan.Blade.Rows = 50u; Plan.Blade.Columns = 12u;
    Plan.Culms = 1u; Plan.Culm = FormulateTwig(0.31f, 0.0056f, 0.0044f, 0x9AAC80u, 0xA8A880u, 30u, 14u, 0.10f, 0.8f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Umbel; Plan.HeadFlowers = 74u; Plan.HeadBranchLength = 0.105f; Plan.PedicelSpread = 0.45f; Plan.HeadAngle = 1.45f; Plan.BudShare = 0.10f;
    Plan.Flower = FormulateOpenFlower(3u, 0.0130f, 0.0034f, 0xD8A8CCu, 0xC87AB4u, 0xB868A8u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.InnerScale = 1.0f; Plan.Flower.OpeningStep = 0.04f; Plan.Flower.TubeLength = 0.0022f; Plan.Flower.TubeRadius = 0.0008f; Plan.Flower.ThroatRadius = 0.0017f; Plan.Flower.TubePigment = DecodePigment(0xA87A98u); Plan.Flower.ThroatPigment = DecodePigment(0x7E9A5Au); Plan.Flower.Petal.Rows = 5u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.Petal.TipExponent = 0.8f; Plan.Flower.Stamen.Length = 0.0055f; Plan.Flower.Stamen.KnobRadius = 0.0005f; Plan.Flower.Stamen.KnobLength = 0.0012f; Plan.Flower.StyleLength = 0.0f;
    Plan.Root = { .TapLength = 0.042f, .TapSpread = 1.45f, .TapTip = 0.55f, .LateralCount = 20u, .LateralLength = 0.12f, .LateralRadius = 0.05f, .LateralDip = 1.0f, .BranchCount = 2u, .Pigment = DecodePigment(0xB8A488u), .TipPigment = DecodePigment(0xD8CCB0u) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowRoseOfJericho(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    // The dry ball: stems curl inward and shut the pods away until it rains
    ShrubPlan Plan {};
    Plan.Stems = 15u; Plan.StandRadius = 0.0115f; Plan.Splay = 1.42f;
    Plan.Tiers = { { FormulateTwig(0.125f, 0.0026f, 0.0014f, 0x7E6A54u, 0x8E7860u, 28u, 9u, 0.35f, 2.35f, 0.05f), 5u, 0.62f, 0.20f, 0.92f, 0.7f }, { FormulateTwig(0.062f, 0.0013f, 0.0008f, 0x8E7860u, 0x9A8468u, 18u, 7u, 0.4f, 1.9f), 0u } };
    Plan.Clench = 3.4f;
    Plan.Foliage.Leaf = { .Length = 0.0150f, .Width = 0.0068f, .Thickness = 0.0005f, .FootWidth = 0.2f, .WidestPosition = 0.6f, .TipPower = 2.0f, .TipExponent = 0.6f, .Bend = -1.1f, .Fold = 0.8f, .Undulation = 0.3f, .Rows = 8u, .Columns = 6u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0x9A8466u), .Pigment = DecodePigment(0xA8926Eu), .TipPigment = DecodePigment(0xB09A76u) }; Plan.Foliage.Sites = 3u; Plan.FoliageFrom = 1u; Plan.Foliage.Angle = 0.7f;
    Plan.Fruit = { .Length = 0.0050f, .Radius = 0.0022f, .FootRatio = 0.6f, .TipRatio = 0.3f, .BeakLength = 0.0022f, .BeakRadius = 0.0004f, .Rows = 7u, .Columns = 9u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0x9A8262u), .Pigment = DecodePigment(0xA88E68u), .TipPigment = DecodePigment(0x8A7252u), .BeakPigment = DecodePigment(0x7A6246u) }; Plan.Fruits = 7u; Plan.FruitShare = 0.85f; Plan.FlowerShare = 0.0f;
    Plan.Root = { .TapLength = 0.12f, .TapSpread = 0.7f, .TapTip = 0.06f, .LateralCount = 11u, .LateralLength = 0.065f, .LateralRadius = 0.07f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowPricklyPoppy(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.032f; Plan.Splay = 0.52f;
    Plan.Tiers =
    {
        { FormulateTwig(0.42f, 0.0055f, 0.0030f, 0x9CB0A6u, 0xA6B8AEu, 28u, 10u, 0.45f, 0.55f), 3u, 0.58f, 0.35f, 0.92f, 0.72f },
        { FormulateTwig(0.18f, 0.0028f, 0.0018f, 0xA6B8AEu, 0xB0C0B6u, 16u, 8u, 0.35f, 0.65f), 0u },
    };
    Plan.Thorn = { .Length = 0.0075f, .Radius = 0.00045f, .Sides = 3u, .Segments = 2u, .FootPigment = DecodePigment(0xE8DCB0u), .TipPigment = DecodePigment(0xD8BC74u) };
    Plan.Thorns = 18u; Plan.ThornFrom = 0u;
    Plan.Foliage.Leaf = { .Length = 0.105f, .Width = 0.042f, .Thickness = 0.0009f, .FootWidth = 0.35f, .WidestPosition = 0.55f, .Bend = 0.30f, .Fold = 0.35f, .Undulation = 0.28f, .Waves = 4.0f, .Lobing = 0.48f, .LobeCount = 4.5f, .ToothCount = 8u, .Tooth = Plan.Thorn, .Rows = 18u, .Columns = 10u, .FootPigment = DecodePigment(0xB0C2BAu), .Pigment = DecodePigment(0x8CA6A2u), .TipPigment = DecodePigment(0x96B0ACu), .RibPigment = DecodePigment(0xDCE4DEu), .RibShare = 0.85f };
    Plan.Foliage.Sites = 7u; Plan.Foliage.Angle = 0.88f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateOpenFlower(3u, 0.042f, 0.046f, 0xF2EFE4u, 0xFAF8F4u, 0xFCFBF8u, 64u);
    Plan.Flower.Whorls = 2u; Plan.Flower.Opening = 1.18f; Plan.Flower.OpeningStep = 0.12f; Plan.Flower.Petal.Undulation = 0.24f; Plan.Flower.Petal.Waves = 5.0f; Plan.Flower.Petal.Rows = 12u; Plan.Flower.Petal.Columns = 14u;
    Plan.Flower.Stamen.FootPigment = Plan.Flower.Stamen.TipPigment = DecodePigment(0xE8B824u); Plan.Flower.Stamen.KnobPigment = DecodePigment(0xF6CE2Cu); Plan.Flower.StigmaPigment = DecodePigment(0x5E1E38u); Plan.Flower.StigmaLobes = 4u; Plan.Flower.StyleLength = 0.005f;
    Plan.FlowerShare = 0.82f; Plan.Umbel = 1u; Plan.Pedicel = 0.012f;
    Plan.Fruit = { .Length = 0.036f, .Radius = 0.0085f, .ThornCount = 28u, .Thorn = Plan.Thorn, .Rows = 10u, .Columns = 12u, .FootPigment = DecodePigment(0x9CB0A4u), .Pigment = DecodePigment(0xAEBDB4u), .TipPigment = DecodePigment(0x88988Eu) };
    Plan.Fruits = 1u; Plan.FruitShare = 0.30f;
    Plan.Root = { .TapLength = 0.28f, .TapSpread = 0.8f, .TapTip = 0.06f, .LateralCount = 12u, .LateralLength = 0.18f, .LateralRadius = 0.06f, .LateralDip = 0.5f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertMarigold(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.026f; Plan.CrownHeight = 0.014f; Plan.Blades = 46u; Plan.InnerAngle = 0.30f; Plan.OuterAngle = 1.20f;
    Plan.Feathered = { .Leaf = { .Length = 0.017f, .Width = 0.0058f, .Thickness = 0.0009f, .FootWidth = 0.45f, .WidestPosition = 0.6f, .TipPower = 2.4f, .TipExponent = 0.5f, .Fold = 0.25f, .Undulation = 0.12f, .Rows = 6u, .Columns = 6u, .FootPigment = DecodePigment(0xB4BEA4u), .Pigment = DecodePigment(0xA6B49Au), .TipPigment = DecodePigment(0xB0BAA0u) }, .Leaflets = 3u, .RachisLength = 0.055f, .RachisRadius = 0.0011f, .Sites = 1u };
    Plan.Culms = 21u; Plan.Culm = FormulateTwig(0.27f, 0.0013f, 0.0010f, 0xAEB89Cu, 0xB0BA9Au, 16u, 7u, 0.35f, 0.45f); Plan.CulmLeaves = 1u; Plan.Head = HeadCategory::Flower;
    Plan.Flower = FormulateDaisy(17u, 2u, 0.0150f, 0.0068f, 0.0075f, 0xE8B818u, 0xF6D222u, 0xF4D028u, 0xDCA41Cu); Plan.BudShare = 0.10f;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 0.6f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.10f, .LateralRadius = 0.045f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowNamibCandelabra(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.034f; Plan.CrownHeight = 0.016f; Plan.Blades = 6u; Plan.InnerAngle = 1.30f; Plan.OuterAngle = 1.50f; Plan.DeadShare = 0.0f;
    // Broad leaves pressed to the sand
    Plan.Blade = { .Length = 0.165f, .Width = 0.088f, .Thickness = 0.0028f, .FootWidth = 0.50f, .WidestPosition = 0.48f, .TipPower = 2.4f, .TipExponent = 0.5f, .Bend = 0.12f, .Fold = 0.12f, .Undulation = 0.05f, .VeinSpacing = 0.0050f, .Rows = 18u, .Columns = 18u, .FootPigment = DecodePigment(0xB0B480u), .Pigment = DecodePigment(0x7E9E60u), .TipPigment = DecodePigment(0x88A468u), .MarginPigment = DecodePigment(0xB87A6Cu), .MarginShare = 0.8f };
    Plan.Culms = 1u; Plan.Culm = FormulateTwig(0.165f, 0.0092f, 0.0082f, 0xB07A78u, 0xC08088u, 22u, 16u, 0.10f, 0.8f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Umbel; Plan.HeadFlowers = 38u; Plan.HeadBranchLength = 0.115f; Plan.PedicelSpread = 0.10f; Plan.HeadAngle = 1.15f; Plan.BudShare = 0.12f;
    Plan.Flower = FormulateOpenFlower(3u, 0.040f, 0.0115f, 0xF2D0DCu, 0xEA8CB0u, 0xE276A0u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.OpeningStep = 0.05f; Plan.Flower.InnerScale = 0.98f; Plan.Flower.TubeLength = 0.0075f; Plan.Flower.TubeRadius = 0.0023f; Plan.Flower.ThroatRadius = 0.0042f; Plan.Flower.TubePigment = DecodePigment(0xC87088u); Plan.Flower.Opening = 0.62f; Plan.Flower.Petal.Bend = 0.85f; Plan.Flower.Petal.VeinSpacing = 0.0017f; Plan.Flower.Petal.RibPigment = DecodePigment(0xC84A7Cu); Plan.Flower.Petal.RibShare = 0.6f; Plan.Flower.Stamen.Length = 0.026f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0x9A3448u); Plan.Flower.StyleLength = 0.030f; Plan.Flower.StyleRadius = 0.0004f;
    Plan.Root = { .TapLength = 0.12f, .TapSpread = 1.65f, .TapTip = 0.55f, .LateralCount = 20u, .LateralLength = 0.20f, .LateralRadius = 0.08f, .LateralDip = 0.9f, .BranchCount = 2u, .Pigment = DecodePigment(0x7A5C40u), .TipPigment = DecodePigment(0xCDB48Cu) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertMariposa(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.0120f; Plan.CrownHeight = 0.010f; Plan.Blades = 5u; Plan.InnerAngle = 0.55f; Plan.OuterAngle = 1.20f; Plan.DeadShare = 0.0f;
    Plan.Blade = FormulateGrassBlade(0.165f, 0.0070f, 0.9f, 0.55f, 0xB4BC94u, 0x93A886u, 0xA0AC88u); Plan.Blade.Rows = 20u;
    Plan.Culms = 4u; Plan.Culm = FormulateTwig(0.185f, 0.0020f, 0.0015f, 0x9AAC84u, 0xA0AC80u, 24u, 8u, 0.5f, 0.7f); Plan.CulmLeaves = 1u; Plan.Head = HeadCategory::Flower; Plan.BudShare = 0.0f;
    Plan.Flower = FormulateOpenFlower(3u, 0.041f, 0.046f, 0x4E1420u, 0xE8501Cu, 0xF06422u, 6u); Plan.Flower.TubeLength = 0.0060f; Plan.Flower.ThroatRadius = 0.0044f; Plan.Flower.Opening = 0.85f; Plan.Flower.Petal.Bend = 0.10f; Plan.Flower.Petal.Fold = 0.62f; Plan.Flower.Petal.FootWidth = 0.22f; Plan.Flower.Petal.WidestPosition = 0.74f; Plan.Flower.Petal.TipExponent = 0.42f; Plan.Flower.Petal.FootFrom = 0.10f; Plan.Flower.Petal.FootUntil = 0.24f; Plan.Flower.Petal.Rows = 14u; Plan.Flower.Petal.Columns = 18u; Plan.Flower.Petal.VeinSpacing = 0.0022f; Plan.Flower.Stamen.Length = 0.0090f; Plan.Flower.Stamen.KnobLength = 0.0075f; Plan.Flower.Stamen.KnobRadius = 0.0011f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0x4A2234u); Plan.Flower.StigmaLobes = 3u; Plan.Flower.StyleLength = 0.0090f;
    Plan.Root = { .TapLength = 0.045f, .TapSpread = 1.10f, .TapTip = 0.45f, .LateralCount = 14u, .LateralLength = 0.060f, .LateralRadius = 0.05f, .LateralDip = 1.0f, .BranchCount = 2u, .Pigment = DecodePigment(0x8A6A48u), .TipPigment = DecodePigment(0xC8B088u) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertPaintbrush(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.032f; Plan.CrownHeight = 0.015f; Plan.Blades = 42u; Plan.InnerAngle = 0.22f; Plan.OuterAngle = 1.05f;
    Plan.Blade = { .Length = 0.052f, .Width = 0.0055f, .Thickness = 0.0006f, .FootWidth = 0.7f, .WidestPosition = 0.6f, .Lobing = 0.45f, .LobeCount = 2.0f, .Rows = 9u, .Columns = 6u, .FootPigment = DecodePigment(0x9AA48Au), .Pigment = DecodePigment(0x7E8E76u), .TipPigment = DecodePigment(0x88967Eu) };
    Plan.Culms = 14u; Plan.Culm = FormulateTwig(0.28f, 0.0022f, 0.0014f, 0x8C8272u, 0x9E5242u, 36u, 8u, 0.25f, 0.55f); Plan.CulmLeaves = 5u;
    Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.11f; Plan.HeadFlowers = 18u; Plan.HeadAngle = 0.65f; Plan.BudShare = 0.15f;
    // Three-lobed blazing vermilion floral bracts surrounding green-yellow tubular corollas
    FlowerShape& Brush = Plan.Flower;
    Brush.TubeLength = 0.012f; Brush.TubeRadius = 0.0014f; Brush.ThroatRadius = 0.0024f; Brush.TubePigment = DecodePigment(0xA4AC5Cu); Brush.ThroatPigment = DecodePigment(0xDC301Eu);
    Brush.Petals = 3u; Brush.Whorls = 1u; Brush.Opening = 0.58f;
    Brush.Petal = { .Length = 0.022f, .Width = 0.0085f, .Thickness = 0.0004f, .FootWidth = 0.45f, .WidestPosition = 0.75f, .Bend = 0.18f, .Fold = 0.35f, .Lobing = 0.36f, .LobeCount = 2.0f, .Rows = 9u, .Columns = 8u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0x989658u), .Pigment = DecodePigment(0xE22C1Au), .TipPigment = DecodePigment(0xF03C22u), .FootFrom = 0.08f, .FootUntil = 0.32f };
    Brush.Stamens = 2u; Brush.Stamen = { .Length = 0.016f, .Radius = 0.0004f, .KnobRadius = 0.0006f, .KnobLength = 0.0022f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0xACBE58u), .TipPigment = DecodePigment(0xC4CE64u), .KnobPigment = DecodePigment(0xE63822u) };
    Plan.Root = { .TapLength = 0.20f, .TapSpread = 0.75f, .TapTip = 0.08f, .LateralCount = 12u, .LateralLength = 0.16f, .LateralRadius = 0.06f, .LateralDip = 0.45f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertHyacinth(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    // Root parasite without green: scaly, swollen stem and a dense spike
    TussockPlan Plan {};
    Plan.CrownRadius = 0.042f; Plan.CrownHeight = 0.020f; Plan.Blades = 16u; Plan.InnerAngle = 0.5f; Plan.OuterAngle = 1.1f; Plan.DeadShare = 0.0f;
    Plan.Blade = { .Length = 0.030f, .Width = 0.016f, .Thickness = 0.0024f, .FootWidth = 0.9f, .WidestPosition = 0.2f, .TipPower = 1.6f, .TipExponent = 0.8f, .Bend = -0.4f, .Fold = 0.5f, .Rows = 7u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xD8C48Cu), .Pigment = DecodePigment(0xC09A5Cu), .TipPigment = DecodePigment(0x8A6240u) };
    Plan.Culms = 3u; Plan.Culm = FormulateTwig(0.44f, 0.0165f, 0.0082f, 0xD8BE7Cu, 0xD8C070u, 70u, 26u, 0.12f, 0.9f); Plan.Culm.Tissue = TissueCategory::Epidermis; Plan.CulmLeaves = 14u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.30f; Plan.HeadFlowers = 92u; Plan.HeadAngle = 0.92f; Plan.BudShare = 0.28f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0105f, 0.0120f, 0xF2D860u, 0xF4D648u, 0xE8C060u, 4u); Plan.Flower.TubeLength = 0.027f; Plan.Flower.TubeRadius = 0.0026f; Plan.Flower.ThroatRadius = 0.0062f; Plan.Flower.TubePigment = DecodePigment(0xF0DC90u); Plan.Flower.Petal.Bend = 0.8f; Plan.Flower.Opening = 0.85f; Plan.Flower.Petal.Rows = 6u; Plan.Flower.Petal.Columns = 8u; Plan.Flower.Stamen.Length = 0.008f;
    Plan.Root = { .TapLength = 0.32f, .TapSpread = 1.05f, .TapTip = 0.35f, .LateralCount = 9u, .LateralLength = 0.24f, .LateralRadius = 0.10f, .LateralDip = 0.5f, .BranchCount = 3u, .Pigment = DecodePigment(0xC4A468u), .TipPigment = DecodePigment(0xA8845Au) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowPataDeGuanaco(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.016f; Plan.CrownHeight = 0.010f; Plan.Blades = 17u; Plan.InnerAngle = 0.55f; Plan.OuterAngle = 1.38f; Plan.DeadShare = 0.05f; Plan.DeadPigment = DecodePigment(0xA8685Au);
    Plan.Blade = { .Length = 0.090f, .Width = 0.0165f, .Thickness = 0.0036f, .FootWidth = 0.32f, .WidestPosition = 0.66f, .TipPower = 2.2f, .TipExponent = 0.65f, .Bend = -0.15f, .Fold = 0.3f, .Rows = 12u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xA88A74u), .Pigment = DecodePigment(0x86A078u), .TipPigment = DecodePigment(0x9A8A6Cu) };
    Plan.Culms = 9u; Plan.Culm = FormulateTwig(0.235f, 0.0019f, 0.0012f, 0xA07A62u, 0xA8806Au, 34u, 8u, 0.45f, 0.35f); Plan.CulmLeaves = 1u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.13f; Plan.HeadFlowers = 9u; Plan.HeadAngle = 0.85f; Plan.BudShare = 0.35f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0185f, 0.0180f, 0xF0E0A8u, 0xD23C9Au, 0xDC58ACu, 26u); Plan.Flower.TubeLength = 0.013f; Plan.Flower.TubeRadius = 0.0010f; Plan.Flower.ThroatRadius = 0.0028f; Plan.Flower.TubePigment = DecodePigment(0xA87868u); Plan.Flower.Petal.VeinSpacing = 0.0016f; Plan.Flower.Petal.FootWidth = 0.25f; Plan.Flower.Petal.Rows = 10u; Plan.Flower.Petal.Columns = 14u; Plan.Flower.Stamen.Length = 0.0062f; Plan.Flower.StyleLength = 0.0f;
    Plan.Root = { .TapLength = 0.12f, .TapSpread = 0.75f, .TapTip = 0.06f, .LateralCount = 12u, .LateralLength = 0.08f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertGourd(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.022f; Plan.Splay = 1.40f; Plan.Ground = 1.0f;
    Plan.Tiers = { { FormulateTwig(1.05f, 0.0042f, 0.0022f, 0x8E9A6Au, 0x96A470u, 54u, 9u, 1.5f), 4u, 0.85f, 0.15f, 0.90f, 0.6f }, { FormulateTwig(0.42f, 0.0026f, 0.0014f, 0x96A470u, 0x9EAC78u, 28u, 8u, 1.4f), 0u } };
    // Deeply lobed leaf held above the sand on its stalk
    Plan.Foliage.Leaf = { .Length = 0.105f, .Width = 0.066f, .Thickness = 0.0009f, .FootWidth = 0.05f, .WidestPosition = 0.55f, .TipPower = 2.0f, .TipExponent = 0.7f, .Bend = 0.45f, .Fold = 0.25f, .Undulation = 0.22f, .Waves = 4.0f, .Lobing = 0.62f, .LobeCount = 3.5f, .Rows = 30u, .Columns = 12u, .FootPigment = DecodePigment(0x9EAC78u), .Pigment = DecodePigment(0x7E9A6Cu), .TipPigment = DecodePigment(0x88A074u), .RibPigment = DecodePigment(0xB8C49Cu), .RibShare = 0.9f }; Plan.Foliage.Sites = 11u; Plan.Foliage.Angle = 0.85f; Plan.FoliageFrom = 0u; Plan.Foliage.From = 0.06f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0135f, 0.0120f, 0xE4C83Cu, 0xF0DC50u, 0xE8D858u, 5u); Plan.AxilFlowers = 3u; Plan.FlowerShare = 0.45f; Plan.Pedicel = 0.018f; Plan.PedicelRadius = 0.0010f;
    Plan.Fruit = { .Length = 0.082f, .Radius = 0.041f, .FootRatio = 0.12f, .TipRatio = 0.12f, .Rows = 26u, .Columns = 40u, .FootPigment = DecodePigment(0x7E9A48u), .Pigment = DecodePigment(0xA0AE50u), .TipPigment = DecodePigment(0xA8B058u), .StripePigment = DecodePigment(0xD8D088u), .StripeShare = 0.85f }; Plan.Fruits = 1u; Plan.FruitShare = 0.55f;
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 0.9f, .TapTip = 0.06f, .LateralCount = 10u, .LateralLength = 0.24f, .LateralRadius = 0.08f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowSacredDatura(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 7u; Plan.StandRadius = 0.052f; Plan.Splay = 1.05f;
    Plan.Tiers = { { FormulateTwig(0.42f, 0.0120f, 0.0068f, 0x8A7E68u, 0x93947Au, 32u, 13u, 0.8f, 0.45f), 4u, 0.68f, 0.30f, 0.95f, 0.8f }, { FormulateTwig(0.24f, 0.0060f, 0.0036f, 0x93947Au, 0x9A9A7Cu, 24u, 10u, 0.7f, 0.5f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.150f, 0.088f, 0.09f, 0.42f, 0xA4A888u, 0x73895Eu, 0x7A8E64u); Plan.Foliage.Leaf.TipExponent = 0.85f; Plan.Foliage.Leaf.Undulation = 0.10f; Plan.Foliage.Leaf.Rows = 18u; Plan.Foliage.Leaf.Columns = 14u; Plan.Foliage.Leaf.RibPigment = DecodePigment(0xB8BC98u); Plan.Foliage.Leaf.RibShare = 0.8f; Plan.Foliage.Sites = 5u; Plan.Foliage.From = 0.15f; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 0u;
    // Trumpets as long as a hand, five corners drawn out into tendrils
    Plan.Flower = FormulateOpenFlower(5u, 0.062f, 0.064f, 0xEEF0DCu, 0xF6F4F2u, 0xE8DCF0u, 5u); Plan.Flower.TubeLength = 0.115f; Plan.Flower.TubeRadius = 0.0042f; Plan.Flower.ThroatRadius = 0.0190f; Plan.Flower.TubePigment = DecodePigment(0xB0B890u); Plan.Flower.ThroatPigment = DecodePigment(0xEEF0E0u); Plan.Flower.Petal.FootWidth = 0.45f; Plan.Flower.Petal.WidestPosition = 0.66f; Plan.Flower.Petal.TipPower = 1.7f; Plan.Flower.Petal.TipExponent = 0.60f; Plan.Flower.Petal.Bend = 0.55f; Plan.Flower.Petal.Rows = 14u; Plan.Flower.Petal.Columns = 18u; Plan.Flower.Petal.RibPigment = DecodePigment(0xD0D4B4u); Plan.Flower.Petal.RibShare = 0.6f; Plan.Flower.Opening = 0.80f; Plan.Flower.Stamen.Length = 0.045f; Plan.Flower.Stamen.Radius = 0.0007f; Plan.Flower.Stamen.KnobLength = 0.0095f; Plan.Flower.Stamen.KnobRadius = 0.0014f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xEEE6C0u); Plan.Flower.StyleLength = 0.050f; Plan.Flower.StyleRadius = 0.0010f;
    Plan.AxilFlowers = 2u; Plan.FlowerShare = 0.45f; Plan.Pedicel = 0.018f; Plan.PedicelRadius = 0.0030f; Plan.PedicelPigment = DecodePigment(0x9A9A7Cu);
    Plan.Fruit = { .Length = 0.036f, .Radius = 0.0175f, .FootRatio = 0.35f, .TipRatio = 0.25f, .ThornCount = 110u, .Thorn = { .Length = 0.0090f, .Radius = 0.00060f, .Sway = 0.03f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0xA8B078u), .TipPigment = DecodePigment(0xC8C090u) }, .Rows = 14u, .Columns = 18u, .FootPigment = DecodePigment(0x9AA86Cu), .Pigment = DecodePigment(0x93A464u), .TipPigment = DecodePigment(0x9AA86Au) }; Plan.Fruits = 1u; Plan.FruitShare = 0.45f;
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = 12u, .LateralLength = 0.42f, .LateralRadius = 0.11f, .LateralDip = 0.5f, .BranchCount = 4u, .Pigment = DecodePigment(0x9A7E5Au), .TipPigment = DecodePigment(0xC4AA80u) };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowNamaquaDaisy(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.017f; Plan.CrownHeight = 0.010f; Plan.Blades = 26u; Plan.InnerAngle = 0.35f; Plan.OuterAngle = 1.25f; Plan.DeadShare = 0.04f;
    Plan.Blade = { .Length = 0.082f, .Width = 0.0160f, .Thickness = 0.0009f, .FootWidth = 0.28f, .WidestPosition = 0.65f, .TipPower = 2.0f, .TipExponent = 0.7f, .Bend = 0.25f, .Fold = 0.3f, .Undulation = 0.14f, .Lobing = 0.34f, .LobeCount = 4.0f, .Rows = 18u, .Columns = 8u, .FootPigment = DecodePigment(0x9CAC70u), .Pigment = DecodePigment(0x6E9450u), .TipPigment = DecodePigment(0x7A9A56u), .RibPigment = DecodePigment(0xA8B880u), .RibShare = 0.6f };
    Plan.Culms = 14u; Plan.Culm = FormulateTwig(0.195f, 0.0012f, 0.0010f, 0x8AA060u, 0x9A9A68u, 14u, 7u, 0.35f, 0.5f); Plan.CulmLeaves = 3u; Plan.Head = HeadCategory::Flower;
    Plan.Flower = FormulateDaisy(20u, 1u, 0.0270f, 0.0078f, 0.0078f, 0x7A2A3Au, 0xF08A1Eu, 0xF6A238u, 0x5A2A20u); Plan.Flower.Petal.Notch = 0.0f; Plan.Flower.Petal.FootFrom = 0.08f; Plan.Flower.Petal.FootUntil = 0.20f; Plan.Flower.Petal.VeinSpacing = 0.0014f; Plan.BudShare = 0.10f;
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 0.55f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.085f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertFiveSpot(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 4u; Plan.StandRadius = 0.013f; Plan.Splay = 0.62f;
    Plan.Tiers = { { FormulateTwig(0.165f, 0.0030f, 0.0020f, 0x9A5E50u, 0xA06A58u, 22u, 9u, 0.5f, 0.6f), 3u, 0.62f, 0.30f, 0.95f, 0.8f }, { FormulateTwig(0.078f, 0.0017f, 0.0012f, 0xA06A58u, 0xA8785Eu, 14u, 7u, 0.4f, 0.8f), 0u } };
    // Round, toothed leaves on long stalks
    Plan.Foliage.Leaf = FormulateLeaf(0.047f, 0.041f, 0.05f, 0.62f, 0xA07A60u, 0x7A9450u, 0x8A8C54u); Plan.Foliage.Leaf.TipPower = 2.6f; Plan.Foliage.Leaf.TipExponent = 0.42f; Plan.Foliage.Leaf.Lobing = 0.12f; Plan.Foliage.Leaf.LobeCount = 7.0f; Plan.Foliage.Leaf.Rows = 26u; Plan.Foliage.Leaf.Columns = 12u; Plan.Foliage.Leaf.MarginPigment = DecodePigment(0x9A5A4Au); Plan.Foliage.Leaf.MarginShare = 0.7f; Plan.Foliage.Leaf.RibPigment = DecodePigment(0xB0A070u); Plan.Foliage.Leaf.RibShare = 0.6f; Plan.Foliage.Sites = 5u; Plan.Foliage.From = 0.06f; Plan.Foliage.Angle = 1.0f; Plan.FoliageFrom = 0u;
    // A globe with one crimson spot in each petal
    Plan.Flower = FormulateOpenFlower(5u, 0.0265f, 0.0290f, 0xC42A4Au, 0xE8B4DCu, 0xDFA2D6u, 24u); Plan.Flower.TubeLength = 0.0050f; Plan.Flower.ThroatRadius = 0.0036f; Plan.Flower.Opening = 0.95f; Plan.Flower.Petal.Bend = -1.25f; Plan.Flower.Petal.Fold = 0.75f; Plan.Flower.Petal.FootWidth = 0.35f; Plan.Flower.Petal.FootFrom = 0.18f; Plan.Flower.Petal.FootUntil = 0.34f; Plan.Flower.Petal.Rows = 14u; Plan.Flower.Petal.Columns = 14u; Plan.Flower.Petal.VeinSpacing = 0.0016f; Plan.Flower.Stamen.Length = 0.0070f; Plan.Flower.StyleLength = 0.0f;
    Plan.FlowerShare = 0.95f; Plan.Pedicel = 0.012f; Plan.PedicelRadius = 0.0010f; Plan.PedicelPigment = DecodePigment(0xA0705Au);
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 0.6f, .TapTip = 0.05f, .LateralCount = 11u, .LateralLength = 0.080f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowFoxtailLily(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.026f; Plan.CrownHeight = 0.014f; Plan.Blades = 24u; Plan.InnerAngle = 0.20f; Plan.OuterAngle = 0.95f; Plan.DeadShare = 0.05f;
    Plan.Blade = FormulateGrassBlade(0.42f, 0.0125f, 0.95f, 0.75f, 0xB0B88Cu, 0x84A070u, 0x93A678u); Plan.Blade.Rows = 20u; Plan.Blade.Columns = 8u;
    Plan.Culms = 1u; Plan.Culm = FormulateTwig(1.15f, 0.0075f, 0.0032f, 0x9AA878u, 0xA0A478u, 130u, 14u, 0.08f, 0.6f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.62f; Plan.HeadFlowers = 170u; Plan.HeadAngle = 1.10f; Plan.BudShare = 0.34f;
    Plan.Flower = FormulateOpenFlower(3u, 0.0165f, 0.0072f, 0xC8A87Cu, 0xE4C4A8u, 0xD8AC90u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.InnerScale = 1.0f; Plan.Flower.OpeningStep = 0.04f; Plan.Flower.TubeLength = 0.0135f; Plan.Flower.TubeRadius = 0.0009f; Plan.Flower.ThroatRadius = 0.0016f; Plan.Flower.TubePigment = DecodePigment(0xA8A078u); Plan.Flower.Petal.RibPigment = DecodePigment(0x9A6A50u); Plan.Flower.Petal.RibShare = 0.8f; Plan.Flower.Petal.Rows = 5u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.Stamen.Length = 0.0130f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xE08A30u); Plan.Flower.StyleLength = 0.0f;
    // Spoke-like fleshy roots
    Plan.Root = { .TapLength = 0.035f, .TapSpread = 1.10f, .TapTip = 0.60f, .LateralCount = 22u, .LateralLength = 0.26f, .LateralRadius = 0.16f, .LateralDip = 0.18f, .BranchCount = 0u, .Pigment = DecodePigment(0xA88A60u), .TipPigment = DecodePigment(0xC8AC80u) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowGoldPoppy(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.017f; Plan.CrownHeight = 0.010f; Plan.Blades = 34u; Plan.InnerAngle = 0.25f; Plan.OuterAngle = 1.28f;
    // Leaf cut into narrow, spreading segments
    Plan.Feathered = { .Leaf = { .Length = 0.024f, .Width = 0.0022f, .Thickness = 0.0005f, .FootWidth = 0.6f, .WidestPosition = 0.6f, .TipPower = 2.5f, .TipExponent = 0.6f, .Bend = -0.4f, .Rows = 5u, .Columns = 6u, .FootPigment = DecodePigment(0xA0B08Cu), .Pigment = DecodePigment(0x8AA488u), .TipPigment = DecodePigment(0x98A884u) }, .Leaflets = 5u, .RachisLength = 0.085f, .RachisRadius = 0.0009f, .Sites = 1u };
    Plan.Culms = 11u; Plan.Culm = FormulateTwig(0.155f, 0.0013f, 0.0010f, 0x9AAE80u, 0x9AAA78u, 14u, 7u, 0.35f, 0.4f); Plan.CulmLeaves = 1u; Plan.Head = HeadCategory::Flower;
    Plan.Flower = FormulateOpenFlower(4u, 0.031f, 0.036f, 0xE0641Au, 0xF08C1Cu, 0xF4A62Au, 26u); Plan.Flower.TubeLength = 0.0055f; Plan.Flower.ThroatRadius = 0.0036f; Plan.Flower.Opening = 0.92f; Plan.Flower.Petal.FootWidth = 0.22f; Plan.Flower.Petal.WidestPosition = 0.76f; Plan.Flower.Petal.TipExponent = 0.42f; Plan.Flower.Petal.Bend = -0.25f; Plan.Flower.Petal.Fold = 0.55f; Plan.Flower.Petal.Ribbing = 0.00010f; Plan.Flower.Petal.Rows = 14u; Plan.Flower.Petal.Columns = 18u; Plan.Flower.Petal.VeinSpacing = 0.0012f; Plan.Flower.Stamen.Length = 0.0085f; Plan.Flower.Stamen.Radius = 0.00025f; Plan.Flower.Stamen.KnobLength = 0.0042f; Plan.Flower.Stamen.KnobRadius = 0.0005f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xF0A828u); Plan.Flower.StigmaLobes = 4u; Plan.Flower.StyleLength = 0.007f;
    Plan.Fruit = { .Length = 0.062f, .Radius = 0.0019f, .FootRatio = 0.8f, .TipRatio = 0.25f, .Curve = 0.12f, .Ribs = 5u, .RibDepth = 0.12f, .Rows = 14u, .Columns = 15u, .FootPigment = DecodePigment(0xB08A78u), .Pigment = DecodePigment(0xA0AC7Cu), .TipPigment = DecodePigment(0x9A9A70u) }; Plan.FruitShare = 0.22f; Plan.BudShare = 0.12f;
    Plan.Root = { .TapLength = 0.17f, .TapSpread = 0.55f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.07f, .LateralRadius = 0.045f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowTerracottaGazania(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.022f; Plan.CrownHeight = 0.012f; Plan.Blades = 38u; Plan.InnerAngle = 0.35f; Plan.OuterAngle = 1.32f; Plan.DeadShare = 0.05f;
    Plan.Blade = FormulateLeaf(0.098f, 0.0085f, 0.40f, 0.62f, 0xA8B08Cu, 0x5E8444u, 0x688C4Cu); Plan.Blade.MarginPigment = DecodePigment(0xD8DCCCu); Plan.Blade.MarginShare = 0.7f; Plan.Blade.RibPigment = DecodePigment(0xC0CCA8u); Plan.Blade.RibShare = 0.6f; Plan.Blade.Rows = 12u;
    Plan.Culms = 8u; Plan.Culm = FormulateTwig(0.105f, 0.0019f, 0.0016f, 0x9AA070u, 0xA0986Cu, 14u, 8u, 0.35f, 0.4f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Flower;
    // Rays with a dark, eyed ring at the foot
    Plan.Flower = FormulateDaisy(15u, 1u, 0.0320f, 0.0115f, 0.0082f, 0x2E1410u, 0xE0481Cu, 0xEC7228u, 0xE09A22u); Plan.Flower.Petal.Notch = 0.0f; Plan.Flower.Petal.TipExponent = 0.65f; Plan.Flower.Petal.FootFrom = 0.13f; Plan.Flower.Petal.FootUntil = 0.21f; Plan.Flower.Petal.VeinSpacing = 0.0022f; Plan.Flower.Petal.Rows = 16u; Plan.BudShare = 0.10f;
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 0.7f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.12f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertSunflower(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 9u; Plan.StandRadius = 0.032f; Plan.Splay = 0.78f;
    Plan.Tiers =
    {
        { FormulateTwig(0.38f, 0.0042f, 0.0022f, 0x9EAA86u, 0xA8B490u, 26u, 10u, 0.50f, 0.30f), 4u, 0.65f, 0.35f, 0.92f, 0.78f },
        { FormulateTwig(0.20f, 0.0020f, 0.0013f, 0xA8B490u, 0xB2BC9Au, 16u, 8u, 0.45f, 0.15f), 0u },
    };
    Plan.Foliage.Leaf = { .Length = 0.068f, .Width = 0.028f, .Thickness = 0.0009f, .FootWidth = 0.22f, .WidestPosition = 0.58f, .Bend = 0.28f, .Fold = 0.25f, .Lobing = 0.14f, .LobeCount = 4.0f, .Rows = 10u, .Columns = 8u, .FootPigment = DecodePigment(0xAEB898u), .Pigment = DecodePigment(0x8FA282u), .TipPigment = DecodePigment(0x98AA8Au) };
    Plan.Foliage.Sites = 6u; Plan.Foliage.From = 0.08f; Plan.FoliageUntil = 1u; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateDaisy(15u, 1u, 0.021f, 0.0072f, 0.0090f, 0xECA814u, 0xF8CC1Cu, 0xFAD628u, 0xC88214u);
    Plan.FlowerShare = 0.90f; Plan.Umbel = 1u; Plan.Pedicel = 0.0f;
    Plan.Root = { .TapLength = 0.26f, .TapSpread = 0.7f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.14f, .LateralRadius = 0.055f, .LateralDip = 0.55f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertLily(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.0155f; Plan.CrownHeight = 0.012f; Plan.Blades = 9u; Plan.InnerAngle = 0.35f; Plan.OuterAngle = 1.32f; Plan.DeadShare = 0.0f;
    Plan.Blade = { .Length = 0.31f, .Width = 0.0145f, .Thickness = 0.0010f, .FootWidth = 0.9f, .WidestPosition = 0.25f, .TipPower = 1.7f, .TipExponent = 0.9f, .Bend = 0.45f, .Fold = 0.75f, .FoldTip = 0.5f, .Undulation = 0.62f, .Waves = 13.0f, .VeinSpacing = 0.0016f, .Rows = 80u, .Columns = 12u, .FootPigment = DecodePigment(0xB4C0A0u), .Pigment = DecodePigment(0x7E9C84u), .TipPigment = DecodePigment(0x86A084u), .MarginPigment = DecodePigment(0xD8DCCCu), .MarginShare = 0.7f };
    Plan.Culms = 1u; Plan.Culm = FormulateTwig(0.62f, 0.0062f, 0.0034f, 0x9AAC84u, 0xA0B08Au, 70u, 12u, 0.10f, 0.6f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.36f; Plan.HeadFlowers = 17u; Plan.HeadAngle = 1.02f; Plan.BudShare = 0.42f;
    Plan.Flower = FormulateOpenFlower(3u, 0.046f, 0.0125f, 0xE8ECD8u, 0xF8F6EEu, 0xF4F2E8u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.OpeningStep = 0.05f; Plan.Flower.InnerScale = 1.0f; Plan.Flower.TubeLength = 0.026f; Plan.Flower.TubeRadius = 0.0022f; Plan.Flower.ThroatRadius = 0.0056f; Plan.Flower.TubePigment = DecodePigment(0xC4D0B0u); Plan.Flower.Opening = 0.75f; Plan.Flower.Petal.Bend = 0.75f; Plan.Flower.Petal.RibPigment = DecodePigment(0x9CB890u); Plan.Flower.Petal.RibShare = 0.85f; Plan.Flower.Petal.TipExponent = 0.8f; Plan.Flower.Stamen.Length = 0.026f; Plan.Flower.Stamen.Radius = 0.0004f; Plan.Flower.Stamen.KnobLength = 0.0062f; Plan.Flower.Stamen.KnobRadius = 0.0010f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xE8C43Cu); Plan.Flower.StyleLength = 0.034f; Plan.Flower.StyleRadius = 0.0006f;
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 1.25f, .TapTip = 0.55f, .LateralCount = 16u, .LateralLength = 0.10f, .LateralRadius = 0.06f, .LateralDip = 1.0f, .BranchCount = 2u, .Pigment = DecodePigment(0xB09A74u), .TipPigment = DecodePigment(0xD0BC98u) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertLupine(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.022f; Plan.CrownHeight = 0.012f; Plan.Blades = 26u; Plan.InnerAngle = 0.30f; Plan.OuterAngle = 1.25f;
    Plan.Feathered = { .Leaf = { .Length = 0.028f, .Width = 0.0046f, .Thickness = 0.0005f, .FootWidth = 0.25f, .WidestPosition = 0.68f, .TipPower = 2.2f, .TipExponent = 0.6f, .Fold = 0.35f, .Rows = 6u, .Columns = 6u, .FootPigment = DecodePigment(0x98AE8Au), .Pigment = DecodePigment(0x6E8E6Cu), .TipPigment = DecodePigment(0x789674u) }, .Leaflets = 8u, .RachisLength = 0.068f, .RachisRadius = 0.0010f, .Sites = 1u, .Palmate = true };
    Plan.Culms = 7u; Plan.Culm = FormulateTwig(0.32f, 0.0024f, 0.0013f, 0x8CA080u, 0x7E8C98u, 36u, 9u, 0.22f, 0.65f); Plan.CulmLeaves = 3u;
    Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.16f; Plan.HeadFlowers = 24u; Plan.HeadAngle = 1.05f; Plan.BudShare = 0.24f;
    FlowerShape& Pea = Plan.Flower; Pea = FormulateOpenFlower(4u, 0.0125f, 0.0105f, 0xF8F2F6u, 0x4E42C8u, 0x3C34B8u, 0u);
    Pea.TubeLength = 0.0045f; Pea.TubePigment = DecodePigment(0x5E588Au); Pea.UpperScale = 1.22f; Pea.LateralScale = 0.92f; Pea.LowerScale = 0.85f; Pea.BossEnabled = true; Pea.BossPigment = DecodePigment(0xE8D8EEu); Pea.Opening = 0.95f; Pea.Petal.Fold = 0.45f; Pea.StyleLength = 0.0f;
    Plan.Root = { .TapLength = 0.22f, .TapSpread = 0.65f, .TapTip = 0.05f, .LateralCount = 10u, .LateralLength = 0.09f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertStar(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    // A belly plant: the whole of it fits under a hand
    ShrubPlan Plan {};
    Plan.Stems = 11u; Plan.StandRadius = 0.0065f; Plan.Splay = 1.28f;
    Plan.Tiers = { { FormulateTwig(0.044f, 0.0011f, 0.0008f, 0x9A5E4Eu, 0x9A7A5Cu, 16u, 7u, 0.7f, 0.9f), 2u, 0.60f, 0.45f, 0.92f, 0.85f }, { FormulateTwig(0.021f, 0.0008f, 0.0007f, 0x9A7A5Cu, 0x93925Eu, 12u, 7u, 0.5f, 1.2f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0085f, 0.0018f, 0.6f, 0.65f, 0xA8AC84u, 0x8A9C6Eu, 0x94A076u); Plan.Foliage.Leaf.Rows = 6u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaf.ToothCount = 2u; Plan.Foliage.Leaf.Tooth = { .Length = 0.0018f, .Radius = 0.00008f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE4E0D0u), .TipPigment = DecodePigment(0xF2F0E6u) }; Plan.Foliage.Sites = 7u; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateDaisy(16u, 1u, 0.0074f, 0.0022f, 0.0027f, 0xF4EEE8u, 0xFAF6F6u, 0xF2D8E4u, 0xE8BC24u); Plan.Flower.Petal.Thickness = 0.00015f; Plan.Flower.Petal.Notch = 0.0f; Plan.FlowerShare = 1.0f; Plan.Pedicel = 0.0f;
    Plan.Root = { .TapLength = 0.055f, .TapSpread = 0.6f, .TapTip = 0.05f, .LateralCount = 10u, .LateralLength = 0.026f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowBirdcagePrimrose(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 8u; Plan.StandRadius = 0.020f; Plan.Splay = 1.18f;
    Plan.Tiers = { { FormulateTwig(0.215f, 0.0034f, 0.0022f, 0xB8A890u, 0xC0A890u, 26u, 9u, 0.7f, 0.75f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.072f, .Width = 0.022f, .Thickness = 0.0008f, .FootWidth = 0.22f, .WidestPosition = 0.62f, .TipPower = 2.0f, .TipExponent = 0.75f, .Bend = 0.3f, .Fold = 0.3f, .Undulation = 0.16f, .Lobing = 0.24f, .LobeCount = 5.0f, .Rows = 20u, .Columns = 10u, .FootPigment = DecodePigment(0xB4B898u), .Pigment = DecodePigment(0x8AA47Cu), .TipPigment = DecodePigment(0x92A880u), .RibPigment = DecodePigment(0xC8CCB4u), .RibShare = 0.7f }; Plan.Foliage.Sites = 14u; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 0u; Plan.Foliage.From = 0.10f;
    Plan.Flower = FormulateOpenFlower(4u, 0.034f, 0.038f, 0xE4E890u, 0xFAF8F4u, 0xF6EEF0u, 8u); Plan.Flower.TubeLength = 0.030f; Plan.Flower.TubeRadius = 0.0015f; Plan.Flower.ThroatRadius = 0.0034f; Plan.Flower.TubePigment = DecodePigment(0xB8A48Cu); Plan.Flower.Petal.Notch = 0.10f; Plan.Flower.Petal.FootWidth = 0.18f; Plan.Flower.Petal.WidestPosition = 0.74f; Plan.Flower.Petal.VeinSpacing = 0.0022f; Plan.Flower.Petal.Rows = 13u; Plan.Flower.Petal.Columns = 16u; Plan.Flower.StigmaLobes = 4u; Plan.Flower.StigmaLength = 0.008f; Plan.Flower.StyleLength = 0.022f; Plan.Flower.Stamen.KnobLength = 0.0075f;
    Plan.AxilFlowers = 4u; Plan.FlowerShare = 0.62f; Plan.Pedicel = 0.0f;
    Plan.Fruit = { .Length = 0.042f, .Radius = 0.0021f, .FootRatio = 0.9f, .TipRatio = 0.6f, .Curve = 0.8f, .Rows = 12u, .Columns = 8u, .FootPigment = DecodePigment(0xB0A084u), .Pigment = DecodePigment(0xA8A07Cu), .TipPigment = DecodePigment(0xA08C6Cu) }; Plan.Fruits = 3u; Plan.FruitShare = 0.4f;
    Plan.Root = { .TapLength = 0.24f, .TapSpread = 0.65f, .TapTip = 0.05f, .LateralCount = 11u, .LateralLength = 0.11f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertSeaDaffodil(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.020f; Plan.CrownHeight = 0.014f; Plan.Blades = 11u; Plan.InnerAngle = 0.25f; Plan.OuterAngle = 1.08f; Plan.DeadShare = 0.0f;
    // Corkscrew-spiralled glaucous leaves
    Plan.Blade = { .Length = 0.26f, .Width = 0.014f, .Thickness = 0.0014f, .FootWidth = 0.85f, .WidestPosition = 0.35f, .TipPower = 1.8f, .TipExponent = 0.85f, .Bend = 0.35f, .Fold = 0.45f, .Twist = 9.5f, .Rows = 54u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xC4CCB4u), .Pigment = DecodePigment(0x82A29Au), .TipPigment = DecodePigment(0x8CA8A0u) };
    Plan.Culms = 2u; Plan.Culm = FormulateTwig(0.28f, 0.0046f, 0.0032f, 0x98B0A0u, 0xA2B8A6u, 28u, 10u, 0.12f, 0.6f); Plan.CulmLeaves = 0u;
    Plan.Head = HeadCategory::Umbel; Plan.HeadBranchLength = 0.024f; Plan.HeadFlowers = 6u; Plan.BudShare = 0.15f;
    FlowerShape& Star = Plan.Flower;
    Star = FormulateOpenFlower(6u, 0.052f, 0.0075f, 0xEEF2E4u, 0xFAF9F4u, 0xFCFBF8u, 6u);
    Star.Whorls = 2u; Star.InnerScale = 0.52f; Star.Opening = 1.25f; Star.OpeningStep = 0.85f;
    Star.TubeLength = 0.075f; Star.TubeRadius = 0.0018f; Star.ThroatRadius = 0.0052f; Star.TubePigment = DecodePigment(0xA4BE9Cu);
    Star.Petal.TipExponent = 0.95f; Star.Petal.Bend = 0.55f; Star.Stamen.KnobPigment = DecodePigment(0xF2CE38u);
    Plan.Root = { .TapLength = 0.12f, .TapSpread = 1.45f, .TapTip = 0.55f, .LateralCount = 16u, .LateralLength = 0.12f, .LateralRadius = 0.06f, .LateralDip = 0.95f, .BranchCount = 2u, .Pigment = DecodePigment(0xA8926Eu), .TipPigment = DecodePigment(0xD4C09Cu) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowParrysPenstemon(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.030f; Plan.CrownHeight = 0.014f; Plan.Blades = 34u; Plan.InnerAngle = 0.45f; Plan.OuterAngle = 1.30f; Plan.DeadShare = 0.04f;
    Plan.Blade = FormulateLeaf(0.115f, 0.024f, 0.30f, 0.60f, 0xA4B48Cu, 0x7E9C78u, 0x88A27Eu); Plan.Blade.Rows = 14u; Plan.Blade.RibShare = 0.6f; Plan.Blade.RibPigment = DecodePigment(0xB4C49Cu);
    Plan.Culms = 6u; Plan.Culm = FormulateTwig(0.74f, 0.0042f, 0.0020f, 0x9A9C78u, 0xA88A80u, 64u, 9u, 0.18f, 0.5f); Plan.CulmLeaves = 9u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.50f; Plan.HeadFlowers = 56u; Plan.HeadAngle = 1.05f; Plan.BudShare = 0.24f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0082f, 0.0085f, 0xF0C8D8u, 0xE45C96u, 0xDC4E8Cu, 4u); Plan.Flower.TubeLength = 0.0185f; Plan.Flower.TubeRadius = 0.0016f; Plan.Flower.ThroatRadius = 0.0056f; Plan.Flower.TubePigment = DecodePigment(0xD85C92u); Plan.Flower.ThroatPigment = DecodePigment(0xF0B8D0u); Plan.Flower.Petal.Bend = 0.75f; Plan.Flower.Opening = 0.85f; Plan.Flower.Petal.Rows = 6u; Plan.Flower.Petal.Columns = 8u; Plan.Flower.Stamen.Length = 0.0050f; Plan.Flower.StyleLength = 0.0f;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 0.7f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.17f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 4u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertBluebells(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 8u; Plan.StandRadius = 0.024f; Plan.Splay = 0.68f;
    Plan.Tiers =
    {
        { FormulateTwig(0.32f, 0.0032f, 0.0018f, 0x9C544Eu, 0xA6625Au, 28u, 9u, 0.55f, 0.55f), 3u, 0.55f, 0.28f, 0.88f, 0.72f },
        { FormulateTwig(0.14f, 0.0018f, 0.0011f, 0xA6625Au, 0x9C685Eu, 16u, 8u, 0.45f, 0.65f), 0u },
    };
    Plan.Foliage.Leaf = { .Length = 0.048f, .Width = 0.036f, .Thickness = 0.0008f, .FootWidth = 0.14f, .WidestPosition = 0.45f, .Bend = 0.28f, .Fold = 0.25f, .Lobing = 0.22f, .LobeCount = 5.0f, .Rows = 12u, .Columns = 10u, .FootPigment = DecodePigment(0x8C6458u), .Pigment = DecodePigment(0x5A7452u), .TipPigment = DecodePigment(0x627C58u), .MarginPigment = DecodePigment(0x984440u), .MarginShare = 0.85f, .RibPigment = DecodePigment(0x9A5850u), .RibShare = 0.7f };
    Plan.Foliage.Sites = 6u; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 0u;
    FlowerShape& Bell = Plan.Flower;
    Bell = FormulateOpenFlower(5u, 0.015f, 0.015f, 0x2434B8u, 0x2442DCu, 0x2E4CECu, 5u);
    Bell.TubeLength = 0.016f; Bell.TubeRadius = 0.0024f; Bell.ThroatRadius = 0.0072f; Bell.TubePigment = DecodePigment(0x323EC4u); Bell.Opening = 0.88f;
    Bell.Stamen = { .Length = 0.019f, .Radius = 0.00022f, .KnobRadius = 0.00055f, .KnobLength = 0.0015f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xECEEF8u), .TipPigment = DecodePigment(0xF6F6FCu), .KnobPigment = DecodePigment(0xF2EEE4u) };
    Bell.StyleLength = 0.018f; Bell.StylePigment = DecodePigment(0xF0F0F8u);
    Plan.FlowerShare = 0.88f; Plan.Umbel = 4u; Plan.Pedicel = 0.012f; Plan.PedicelRadius = 0.0007f; Plan.PedicelPigment = DecodePigment(0x985852u);
    Plan.Root = { .TapLength = 0.18f, .TapSpread = 0.65f, .TapTip = 0.05f, .LateralCount = 10u, .LateralLength = 0.10f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowMullaMulla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.030f; Plan.CrownHeight = 0.014f; Plan.Blades = 22u; Plan.InnerAngle = 0.55f; Plan.OuterAngle = 1.28f; Plan.DeadShare = 0.05f;
    Plan.Blade = FormulateLeaf(0.098f, 0.026f, 0.18f, 0.65f, 0xA8A878u, 0x86A070u, 0x93A67Au); Plan.Blade.Undulation = 0.22f; Plan.Blade.Thickness = 0.0016f; Plan.Blade.Rows = 14u; Plan.Blade.RibShare = 0.7f; Plan.Blade.RibPigment = DecodePigment(0xC4C49Cu);
    Plan.Culms = 7u; Plan.Culm = FormulateTwig(0.40f, 0.0036f, 0.0026f, 0xA08E6Cu, 0xA89A78u, 70u, 12u, 0.30f, 0.5f); Plan.CulmLeaves = 7u;
    // Cone of silky, narrow florets
    Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.105f; Plan.HeadFlowers = 74u; Plan.HeadAngle = 1.05f; Plan.BudShare = 0.18f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0165f, 0.0021f, 0xE8E4C8u, 0xE07CB0u, 0xEC9CC4u, 3u); Plan.Flower.TubeLength = 0.0022f; Plan.Flower.TubeRadius = 0.0009f; Plan.Flower.ThroatRadius = 0.0014f; Plan.Flower.Opening = 0.62f; Plan.Flower.Petal.TipExponent = 0.8f; Plan.Flower.Petal.Rows = 7u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.Petal.ThreadCount = 5u; Plan.Flower.Petal.ToothFinish = 0.62f; Plan.Flower.Petal.Tooth = { .Length = 0.0048f, .Radius = 0.00008f, .Sway = 0.4f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xF0E8E4u), .TipPigment = DecodePigment(0xFAF6F4u) }; Plan.Flower.Stamen.Length = 0.0075f; Plan.Flower.StyleLength = 0.0f;
    Plan.Root = { .TapLength = 0.24f, .TapSpread = 0.8f, .TapTip = 0.08f, .LateralCount = 11u, .LateralLength = 0.14f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowChia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.024f; Plan.CrownHeight = 0.010f; Plan.Blades = 22u; Plan.InnerAngle = 0.45f; Plan.OuterAngle = 1.38f;
    Plan.Blade = { .Length = 0.078f, .Width = 0.022f, .Thickness = 0.0010f, .FootWidth = 0.24f, .WidestPosition = 0.55f, .Bend = 0.25f, .Fold = 0.30f, .Undulation = 0.24f, .Lobing = 0.52f, .LobeCount = 5.5f, .Rows = 18u, .Columns = 10u, .FootPigment = DecodePigment(0x98A28Au), .Pigment = DecodePigment(0x74866Eu), .TipPigment = DecodePigment(0x7E9078u) };
    Plan.Culms = 9u; Plan.Culm = FormulateTwig(0.34f, 0.0018f, 0.0011f, 0x8E7674u, 0x865260u, 36u, 4u, 0.18f, 0.65f); Plan.CulmLeaves = 0u;
    Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.14f; Plan.HeadFlowers = 26u; Plan.HeadAngle = 1.25f; Plan.BudShare = 0.12f;
    FlowerShape& Lip = Plan.Flower;
    Lip = FormulateOpenFlower(4u, 0.0075f, 0.0055f, 0xECE8F8u, 0x3E58E2u, 0x4C68F0u, 2u);
    Lip.TubeLength = 0.0085f; Lip.TubeRadius = 0.0016f; Lip.ThroatRadius = 0.0028f; Lip.TubePigment = DecodePigment(0x782C46u);
    Lip.ScaleCount = 5u; Lip.Scale = { .Length = 0.0065f, .Width = 0.0038f, .Thickness = 0.0004f, .SpineLength = 0.0028f, .SpinePigment = DecodePigment(0x9E4A5Cu), .Rows = 4u, .Columns = 6u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0x6E2840u), .Pigment = DecodePigment(0x88324Eu), .TipPigment = DecodePigment(0x9C3E5Au) };
    Lip.LowerScale = 1.35f; Lip.UpperScale = 0.85f; Lip.LateralScale = 0.65f;
    Plan.Root = { .TapLength = 0.18f, .TapSpread = 0.6f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.10f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowGlobemallow(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.052f; Plan.CrownHeight = 0.022f; Plan.Blades = 26u; Plan.InnerAngle = 0.35f; Plan.OuterAngle = 1.15f; Plan.DeadShare = 0.04f;
    Plan.Blade = FormulateLeaf(0.062f, 0.036f, 0.06f, 0.55f, 0xA8AE84u, 0x9AA67Cu, 0xA2AC84u); Plan.Blade.Lobing = 0.28f; Plan.Blade.LobeCount = 3.0f; Plan.Blade.Undulation = 0.22f; Plan.Blade.Waves = 4.0f; Plan.Blade.Rows = 20u; Plan.Blade.Columns = 10u; Plan.Blade.RibPigment = DecodePigment(0xC0C49Cu); Plan.Blade.RibShare = 0.7f;
    Plan.Culms = 15u; Plan.Culm = FormulateTwig(0.66f, 0.0040f, 0.0018f, 0xA49C78u, 0xA8A47Cu, 44u, 9u, 0.45f, 0.35f); Plan.CulmLeaves = 8u; Plan.Head = HeadCategory::Raceme; Plan.HeadLength = 0.34f; Plan.HeadFlowers = 22u; Plan.HeadAngle = 0.95f; Plan.BudShare = 0.30f;
    Plan.Flower = FormulateOpenFlower(5u, 0.0175f, 0.0165f, 0xC8481Eu, 0xEE7434u, 0xF08848u, 16u); Plan.Flower.TubeLength = 0.0065f; Plan.Flower.TubeRadius = 0.0016f; Plan.Flower.Opening = 0.92f; Plan.Flower.Petal.Bend = -0.45f; Plan.Flower.Petal.Notch = 0.05f; Plan.Flower.Petal.VeinSpacing = 0.0014f; Plan.Flower.Stamen.Length = 0.0050f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xB8602Cu);
    Plan.Root = { .TapLength = 0.34f, .TapSpread = 0.8f, .TapTip = 0.06f, .LateralCount = 14u, .LateralLength = 0.28f, .LateralRadius = 0.06f, .LateralDip = 0.5f, .BranchCount = 4u };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowSturtsDesertPea(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.017f; Plan.Splay = 1.36f; Plan.Ground = 1.0f;
    Plan.Tiers = { { FormulateTwig(0.58f, 0.0034f, 0.0020f, 0xA0A884u, 0xA6B08Cu, 36u, 9u, 1.0f), 5u, 0.9f, 0.18f, 0.92f, 0.85f }, { FormulateTwig(0.125f, 0.0024f, 0.0018f, 0xA6B08Cu, 0xAAB490u, 16u, 9u, 0.4f, 1.4f), 0u } };
    Plan.Foliage.Leaf = { .Length = 0.0220f, .Width = 0.0100f, .Thickness = 0.0007f, .FootWidth = 0.22f, .WidestPosition = 0.5f, .TipPower = 2.1f, .TipExponent = 0.6f, .Fold = 0.25f, .Rows = 7u, .Columns = 8u, .FootPigment = DecodePigment(0xAAB692u), .Pigment = DecodePigment(0x93A884u), .TipPigment = DecodePigment(0x9CAE8Au) }; Plan.Foliage.Leaflets = 7u; Plan.Foliage.RachisLength = 0.120f; Plan.Foliage.RachisRadius = 0.0012f; Plan.Foliage.Sites = 5u; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 0u;
    // Standard turned up with a black boss, long keel hanging down
    FlowerShape& Pea = Plan.Flower;
    Pea.TubeLength = 0.0095f; Pea.TubeRadius = 0.0018f; Pea.ThroatRadius = 0.0046f; Pea.TubePigment = DecodePigment(0xA0A880u); Pea.ThroatPigment = DecodePigment(0xB81C1Cu); Pea.Petals = 4u; Pea.Opening = 1.22f; Pea.UpperScale = 1.18f; Pea.LateralScale = 0.42f; Pea.LowerScale = 1.22f; Pea.BossEnabled = true; Pea.BossPigment = DecodePigment(0x0E0A0Cu);
    Pea.Petal = { .Length = 0.046f, .Width = 0.021f, .Thickness = 0.0010f, .FootWidth = 0.55f, .WidestPosition = 0.36f, .TipPower = 1.7f, .TipExponent = 0.95f, .Bend = 0.45f, .Fold = 0.55f, .FoldTip = 0.35f, .Rows = 18u, .Columns = 16u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0xB81C1Cu), .Pigment = DecodePigment(0xD0201Cu), .TipPigment = DecodePigment(0xC81E1Eu) }; Pea.Stamens = 0u;
    Plan.FlowerShare = 0.9f; Plan.Umbel = 6u; Plan.Pedicel = 0.010f; Plan.PedicelRadius = 0.0012f; Plan.PedicelPigment = DecodePigment(0x9CA682u);
    Plan.Root = { .TapLength = 0.32f, .TapSpread = 0.7f, .TapTip = 0.05f, .LateralCount = 11u, .LateralLength = 0.14f, .LateralRadius = 0.07f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowDesertTulip(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.0140f; Plan.CrownHeight = 0.010f; Plan.Blades = 9u; Plan.InnerAngle = 0.50f; Plan.OuterAngle = 1.30f; Plan.DeadShare = 0.0f;
    Plan.Blade = FormulateLeaf(0.165f, 0.024f, 0.80f, 0.25f, 0xB0B890u, 0x7E9C82u, 0x86A286u); Plan.Blade.TipExponent = 0.95f; Plan.Blade.Fold = 0.65f; Plan.Blade.FoldTip = 0.5f; Plan.Blade.Undulation = 0.42f; Plan.Blade.Waves = 7.0f; Plan.Blade.VeinSpacing = 0.0020f; Plan.Blade.MarginPigment = DecodePigment(0xB88A80u); Plan.Blade.MarginShare = 0.5f; Plan.Blade.Rows = 46u; Plan.Blade.Columns = 12u;
    Plan.Culms = 3u; Plan.Culm = FormulateTwig(0.185f, 0.0029f, 0.0024f, 0x9AAC84u, 0xA0A880u, 18u, 9u, 0.2f, 0.8f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Flower; Plan.BudShare = 0.0f;
    Plan.Flower = FormulateOpenFlower(3u, 0.050f, 0.026f, 0x1C1016u, 0xD0201Eu, 0xD62A22u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.OpeningStep = 0.12f; Plan.Flower.InnerScale = 0.97f; Plan.Flower.TubeLength = 0.0040f; Plan.Flower.TubeRadius = 0.0024f; Plan.Flower.ThroatRadius = 0.0060f; Plan.Flower.Opening = 0.75f; Plan.Flower.Petal.Bend = -0.30f; Plan.Flower.Petal.Fold = 0.60f; Plan.Flower.Petal.TipExponent = 0.65f; Plan.Flower.Petal.FootWidth = 0.45f; Plan.Flower.Petal.WidestPosition = 0.55f; Plan.Flower.Petal.FootFrom = 0.18f; Plan.Flower.Petal.FootUntil = 0.27f; Plan.Flower.Petal.VeinSpacing = 0.0020f; Plan.Flower.Petal.Rows = 16u; Plan.Flower.Petal.Columns = 14u; Plan.Flower.Stamen.Length = 0.0080f; Plan.Flower.Stamen.Radius = 0.0009f; Plan.Flower.Stamen.KnobLength = 0.0085f; Plan.Flower.Stamen.KnobRadius = 0.0013f; Plan.Flower.Stamen.FootPigment = Plan.Flower.Stamen.TipPigment = DecodePigment(0x241418u); Plan.Flower.Stamen.KnobPigment = DecodePigment(0x4A2A3Au); Plan.Flower.StigmaLobes = 3u; Plan.Flower.StyleLength = 0.0120f; Plan.Flower.StyleRadius = 0.0016f; Plan.Flower.StigmaLength = 0.0028f;
    Plan.Root = { .TapLength = 0.042f, .TapSpread = 1.35f, .TapTip = 0.40f, .LateralCount = 14u, .LateralLength = 0.060f, .LateralRadius = 0.05f, .LateralDip = 1.0f, .BranchCount = 2u, .Pigment = DecodePigment(0x6E4A30u), .TipPigment = DecodePigment(0xD0BC98u) };
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowYellowAnanuca(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.0155f; Plan.CrownHeight = 0.012f; Plan.Blades = 8u; Plan.InnerAngle = 0.45f; Plan.OuterAngle = 1.25f; Plan.DeadShare = 0.10f;
    Plan.Blade = FormulateGrassBlade(0.24f, 0.0072f, 0.6f, 0.65f, 0xB4B890u, 0x84A070u, 0x93A478u); Plan.Blade.Rows = 20u;
    Plan.Culms = 3u; Plan.Culm = FormulateTwig(0.285f, 0.0040f, 0.0030f, 0x9AA878u, 0xA09C74u, 28u, 10u, 0.18f, 0.8f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Umbel; Plan.HeadFlowers = 5u; Plan.HeadBranchLength = 0.036f; Plan.HeadAngle = 0.85f; Plan.BudShare = 0.10f;
    Plan.Flower = FormulateOpenFlower(3u, 0.044f, 0.0145f, 0xC8B848u, 0xF4DC38u, 0xF2D848u, 6u); Plan.Flower.Whorls = 2u; Plan.Flower.OpeningStep = 0.06f; Plan.Flower.InnerScale = 0.97f; Plan.Flower.TubeLength = 0.0085f; Plan.Flower.TubeRadius = 0.0022f; Plan.Flower.ThroatRadius = 0.0046f; Plan.Flower.TubePigment = DecodePigment(0x9AA060u); Plan.Flower.Opening = 0.62f; Plan.Flower.Petal.Bend = 0.55f; Plan.Flower.Petal.TipExponent = 0.75f; Plan.Flower.Petal.RibPigment = DecodePigment(0xC8A838u); Plan.Flower.Petal.RibShare = 0.5f; Plan.Flower.Petal.VeinSpacing = 0.0016f; Plan.Flower.Stamen.Length = 0.026f; Plan.Flower.Stamen.KnobLength = 0.0048f; Plan.Flower.StyleLength = 0.034f; Plan.Flower.StyleRadius = 0.0006f;
    Plan.Root = { .TapLength = 0.075f, .TapSpread = 1.35f, .TapTip = 0.40f, .LateralCount = 16u, .LateralLength = 0.10f, .LateralRadius = 0.07f, .LateralDip = 1.0f, .BranchCount = 2u, .Pigment = DecodePigment(0x5E4430u), .TipPigment = DecodePigment(0xC8B48Cu) };
    GrowTussock(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateWildflowerRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 31u> Rules
    {{
        { "sand_verbena", GrowSandVerbena },
        { "tumbleweed_onion", GrowTumbleweedOnion },
        { "rose_of_jericho", GrowRoseOfJericho },
        { "prickly_poppy", GrowPricklyPoppy },
        { "desert_marigold", GrowDesertMarigold },
        { "namib_candelabra", GrowNamibCandelabra },
        { "desert_mariposa", GrowDesertMariposa },
        { "desert_paintbrush", GrowDesertPaintbrush },
        { "desert_hyacinth", GrowDesertHyacinth },
        { "pata_de_guanaco", GrowPataDeGuanaco },
        { "desert_gourd", GrowDesertGourd },
        { "sacred_datura", GrowSacredDatura },
        { "namaqua_daisy", GrowNamaquaDaisy },
        { "desert_five_spot", GrowDesertFiveSpot },
        { "foxtail_lily", GrowFoxtailLily },
        { "gold_poppy", GrowGoldPoppy },
        { "terracotta_gazania", GrowTerracottaGazania },
        { "desert_sunflower", GrowDesertSunflower },
        { "desert_lily", GrowDesertLily },
        { "desert_lupine", GrowDesertLupine },
        { "desert_star", GrowDesertStar },
        { "birdcage_primrose", GrowBirdcagePrimrose },
        { "desert_sea_daffodil", GrowDesertSeaDaffodil },
        { "parrys_penstemon", GrowParrysPenstemon },
        { "desert_bluebells", GrowDesertBluebells },
        { "mulla_mulla", GrowMullaMulla },
        { "chia", GrowChia },
        { "desert_globemallow", GrowGlobemallow },
        { "sturts_desert_pea", GrowSturtsDesertPea },
        { "desert_tulip", GrowDesertTulip },
        { "yellow_ananuca", GrowYellowAnanuca },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
