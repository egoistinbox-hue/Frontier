/*============================================================================================================================================
                                                           GLOBULARCACTUSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: barrel and globe cacti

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

void GrowLivingRock(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    Plan.Rosette.LeafCount = 44u; Plan.Rosette.CoreRadius = 0.026f; Plan.Rosette.CoreHeight = 0.015f; Plan.Rosette.InnerAngle = 0.45f; Plan.Rosette.OuterAngle = 1.52f; Plan.Rosette.AnglePower = 1.5f; Plan.Rosette.YoungScale = 0.55f; Plan.Rosette.FootWidth = 1.1f; Plan.Rosette.SkirtPigment = DecodePigment(0x8C8468u);
    BladeShape& Leaf = Plan.Rosette.Leaf;
    Leaf.Length = 0.033f; Leaf.Width = 0.047f; Leaf.Thickness = 0.0060f; Leaf.FootWidth = 0.92f; Leaf.WidestPosition = 0.14f; Leaf.TipPower = 1.6f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0040f; Leaf.Bend = -0.12f; Leaf.Lobing = 0.10f; Leaf.LobeCount = 7.0f; Leaf.Ribbing = 0.00055f; Leaf.Rows = 16u; Leaf.Columns = 20u; Leaf.Tissue = TissueCategory::Epidermis; Leaf.FootPigment = DecodePigment(0xCFC4A2u); Leaf.Pigment = DecodePigment(0x8E9274u); Leaf.TipPigment = DecodePigment(0xA39A7Cu); Leaf.SpeckShare = 0.22f; Leaf.SpeckSize = 0.0022f; Leaf.SpeckPigment = DecodePigment(0x6A6C54u); Leaf.RibShare = 0.65f; Leaf.RibPigment = DecodePigment(0xE4DCC6u); Leaf.Variation = 0.16f;
    Plan.Stalks = 1u; Plan.Terminal = true;
    Plan.Stalk.Axis = { .Length = 0.006f, .FootRadius = 0.0040f, .TipRadius = 0.0034f, .Flare = 0.1f, .Rows = 8u, .Columns = 10u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE8E0CCu), .TipPigment = DecodePigment(0xE8E0CCu) }; Plan.Stalk.Bracts = 0u; Plan.Stalk.Flowers = 1u; Plan.Stalk.FlowerFrom = 0.4f; Plan.Stalk.FlowerAngle = 0.35f; Plan.Stalk.BudShare = 0.0f;
    Plan.Stalk.Flower = FormulateCactusFlower(0.010f, 0.0052f, 11u, 2u, 0.020f, 0.0070f, 0xE8C8D8u, 0xD676ACu, 0xC85C9Cu, 50u);
    Plan.Root = { .TapLength = 0.10f, .TapSpread = 1.25f, .TapTip = 0.10f, .LateralCount = 8u, .LateralLength = 0.09f, .LateralRadius = 0.06f, .LateralDip = 0.6f, .BranchCount = 3u };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowStarCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.044f; Stem.Radius = 0.055f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.36f; Stem.DomeShare = 0.64f; Stem.DomePower = 2.2f; Stem.ApexSink = 0.09f; Stem.Ribs = 8u; Stem.RibDepth = 0.085f; Stem.RibPower = 1.0f; Stem.Spacing = 0.0066f; Stem.Tubercle = 0.0f; Stem.CorkHeight = 0.006f; Stem.FleckShare = 0.40f; Stem.FleckSize = 0.0021f; Stem.Finesse = 5u; Stem.FleckPigment = DecodePigment(0xD8D8C6u); Stem.WoolPigment = DecodePigment(0xD4C8AAu);
    PaintStem(Stem, 0x6E8C52u, 0x4C6840u, 0x7E9C58u, 0x8A7A62u);
    Plan.Areole.Radius = 0.0025f; Plan.Areole.Relief = 1.0f; Plan.Areole.Wool = DecodePigment(0xE2DAC2u); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false;
    Plan.Flower = FormulateCactusFlower(0.012f, 0.0062f, 11u, 3u, 0.027f, 0.0105f, 0xD0402Au, 0xF0D24Au, 0xF4DC66u, 60u); Plan.Flower.Petal.WidestPosition = 0.68f; Plan.Flowers = 1u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.95f;
    Plan.Root = { .TapLength = 0.090f, .TapSpread = 0.95f, .TapTip = 0.06f, .LateralCount = 12u, .LateralLength = 0.09f, .LateralRadius = 0.06f, .LateralDip = 0.5f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowBishopsCap(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.155f; Stem.Radius = 0.072f; Stem.FootRatio = 0.58f; Stem.WidestPosition = 0.42f; Stem.DomeShare = 0.52f; Stem.DomePower = 1.9f; Stem.ApexSink = 0.12f; Stem.Ribs = 5u; Stem.RibDepth = 0.34f; Stem.RibPower = 0.82f; Stem.Spacing = 0.0085f; Stem.Tubercle = 0.0f; Stem.CorkHeight = 0.012f; Stem.FleckShare = 0.72f; Stem.FleckSize = 0.0018f; Stem.Finesse = 5u; Stem.FleckPigment = DecodePigment(0xE2E2D8u); Stem.WoolPigment = DecodePigment(0xD8CCB2u);
    PaintStem(Stem, 0x6A845Cu, 0x4E6644u, 0x7A9468u, 0x8A7A62u);
    Plan.Areole.Radius = 0.0022f; Plan.Areole.Relief = 0.85f; Plan.Areole.Wool = DecodePigment(0xCFC4AEu); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false;
    Plan.Flower = FormulateCactusFlower(0.016f, 0.0075f, 12u, 3u, 0.028f, 0.0095f, 0xC86A2Cu, 0xF2D84Au, 0xF6E268u, 54u); Plan.Flowers = 2u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.95f;
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 0.95f, .TapTip = 0.07f, .LateralCount = 12u, .LateralLength = 0.16f, .LateralRadius = 0.06f, .LateralDip = 0.42f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowMonksHood(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.46f; Stem.Radius = 0.110f; Stem.FootRatio = 0.70f; Stem.WidestPosition = 0.32f; Stem.DomeShare = 0.36f; Stem.Ribs = 8u; Stem.RibDepth = 0.27f; Stem.RibPower = 0.95f; Stem.Spacing = 0.019f; Stem.CorkHeight = 0.05f; Stem.Spiral = 1.1f; Stem.FleckShare = 0.36f; Stem.FleckSize = 0.0040f; Stem.Finesse = 5u; Stem.FleckPigment = DecodePigment(0xC8CABAu); Stem.WoolPigment = DecodePigment(0xD0B888u);
    PaintStem(Stem, 0x55744Au, 0x38543Au, 0x6C8C50u, 0x867660u);
    Plan.Areole.Radius = 0.0052f; Plan.Areole.Wool = DecodePigment(0xCDBB92u); Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true; Plan.Areole.RadialSpread = 0.95f; Plan.Areole.Radial = FormulateSpine(0.026f, 0.0010f, 0xC08A3Au, 0x8A5A2Au); Plan.Areole.Main = FormulateSpine(0.032f, 0.0012f, 0xC8923Eu, 0x7E4E26u);
    Plan.Flower = FormulateCactusFlower(0.022f, 0.0105f, 10u, 3u, 0.040f, 0.015f, 0xE8D050u, 0xF2DC4Au, 0xE8C840u, 60u); Plan.Flowers = 3u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.9f;
    Plan.Root = { .TapLength = 0.22f, .TapSpread = 0.95f, .TapTip = 0.10f, .LateralCount = 14u, .LateralLength = 0.36f, .LateralRadius = 0.07f, .LateralDip = 0.30f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowNippleCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.115f; Stem.Radius = 0.044f; Stem.FootRatio = 0.62f; Stem.WidestPosition = 0.38f; Stem.DomeShare = 0.46f; Stem.Ribs = 24u; Stem.RibDepth = 0.0f; Stem.Spacing = 0.0098f; Stem.Staggered = true; Stem.Tubercle = 0.16f; Stem.CorkHeight = 0.008f;
    PaintStem(Stem, 0x7C9458u, 0x4E6640u, 0x94AC62u, 0x86765Eu);
    Plan.Stems = 4u; Plan.StandRadius = 0.052f; Plan.Splay = 0.55f; Plan.EdgeHeight = 0.72f;
    Plan.Areole.Radius = 0.0019f; Plan.Areole.Wool = DecodePigment(0xD8CEB8u); Plan.Areole.Radials = 18u; Plan.Areole.Centrals = 2u; Plan.Areole.Radial = FormulateSpine(0.0082f, 0.00016f, 0xE8E0D2u, 0xF2EEE6u, 2u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Central = FormulateSpine(0.011f, 0.00030f, 0x9A6044u, 0x4E2A20u, 2u); Plan.Areole.Main = FormulateSpine(0.0165f, 0.00036f, 0x8E5238u, 0x3E1E18u, 7u); Plan.Areole.Main.Hook = 2.6f; Plan.Areole.Main.HookOnset = 0.70f; Plan.Areole.Main.Sway = 0.02f; Plan.Areole.MainLean = 0.15f; Plan.Areole.RadialSpread = 1.32f;
    Plan.Flower = FormulateCactusFlower(0.010f, 0.0040f, 9u, 2u, 0.0125f, 0.0042f, 0xE8C8D4u, 0xE089B0u, 0xD868A0u, 30u); Plan.Flowers = 7u; Plan.FlowerTier = 3u; Plan.FlowerLift = 0.55f;
    Plan.Fruit = FormulateBerry(0.020f, 0.0034f, 0xB83A30u, 0xD02E2Au, 0xB82824u); Plan.Fruits = 3u;
    Plan.Root = { .TapLength = 0.085f, .TapSpread = 0.95f, .TapTip = 0.08f, .LateralCount = 12u, .LateralLength = 0.10f, .LateralRadius = 0.05f, .LateralDip = 0.45f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCopiapoa(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.26f; Stem.Radius = 0.080f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.35f; Stem.DomeShare = 0.36f; Stem.DomePower = 2.6f; Stem.ApexSink = 0.06f; Stem.Ribs = 18u; Stem.RibDepth = 0.15f; Stem.RibPower = 1.9f; Stem.Spacing = 0.016f; Stem.Tubercle = 0.03f; Stem.CorkHeight = 0.03f; Stem.WoolHeight = 0.12f; Stem.WoolPigment = DecodePigment(0xB98A58u);
    PaintStem(Stem, 0xC9CBBDu, 0x9AA08Eu, 0xD6D8CAu, 0x8E8270u);
    Plan.Stems = 11u; Plan.StandRadius = 0.23f; Plan.Splay = 0.85f; Plan.EdgeHeight = 0.62f;
    Plan.Areole.Radius = 0.0040f; Plan.Areole.Relief = 0.5f; Plan.Areole.Wool = DecodePigment(0x4A4038u); Plan.Areole.Radials = 3u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true; Plan.Areole.Radial = FormulateSpine(0.010f, 0.0007f, 0x2C2622u, 0x181412u); Plan.Areole.Main = FormulateSpine(0.020f, 0.0010f, 0x2A2420u, 0x141010u);
    Plan.Flower = FormulateCactusFlower(0.014f, 0.0055f, 9u, 2u, 0.013f, 0.0065f, 0xD8C048u, 0xF0D848u, 0xD8B040u, 26u); Plan.Flowers = 2u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.85f;
    Plan.Root = { .TapLength = 0.34f, .TapSpread = 0.9f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.45f, .LateralRadius = 0.05f, .LateralDip = 0.35f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowDevilsHead(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.135f; Stem.Radius = 0.082f; Stem.FootRatio = 0.62f; Stem.WidestPosition = 0.38f; Stem.DomeShare = 0.58f; Stem.DomePower = 2.3f; Stem.ApexSink = 0.10f; Stem.Ribs = 8u; Stem.RibDepth = 0.20f; Stem.RibPower = 2.6f; Stem.Spacing = 0.021f; Stem.Tubercle = 0.03f; Stem.CorkHeight = 0.012f; Stem.Spiral = 3.2f; Stem.Finesse = 3u; Stem.WoolPigment = DecodePigment(0xDCD4C2u);
    PaintStem(Stem, 0x93A498u, 0x6E8276u, 0x9CB0A0u, 0x8A7A64u);
    Plan.Areole.Radius = 0.0062f; Plan.Areole.Wool = DecodePigment(0xB8AC98u); Plan.Areole.Radials = 6u; Plan.Areole.Centrals = 2u; Plan.Areole.RadialSpread = 1.18f; Plan.Areole.Radial = FormulateSpine(0.026f, 0.0013f, 0xA88A80u, 0x6E5650u, 4u); Plan.Areole.Radial.Hook = 0.7f; Plan.Areole.Radial.HookOnset = 0.3f; Plan.Areole.Central = FormulateSpine(0.028f, 0.0014f, 0xA08078u, 0x66504Au, 4u); Plan.Areole.Central.Hook = 0.7f; Plan.Areole.Central.HookOnset = 0.3f; Plan.Areole.Main = FormulateSpine(0.032f, 0.0017f, 0x9C7A72u, 0x5E4842u, 5u); Plan.Areole.Main.Hook = 1.0f; Plan.Areole.Main.HookOnset = 0.3f; Plan.Areole.Main.Flatness = 0.6f; Plan.Areole.MainLean = 0.55f;
    Plan.Flower = FormulateCactusFlower(0.022f, 0.0105f, 13u, 3u, 0.034f, 0.0100f, 0xB83A70u, 0xE27AA8u, 0xE898BAu, 70u); Plan.Flowers = 1u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.95f;
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.20f, .LateralRadius = 0.06f, .LateralDip = 0.4f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowStrawberryHedgehog(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.27f; Stem.Radius = 0.034f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.22f; Stem.DomeShare = 0.20f; Stem.Ribs = 11u; Stem.RibDepth = 0.15f; Stem.RibPower = 1.8f; Stem.Spacing = 0.0125f; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.02f;
    PaintStem(Stem, 0x66804Cu, 0x46603Au, 0x82A056u, 0x86765Eu);
    Plan.Stems = 12u; Plan.StandRadius = 0.13f; Plan.Splay = 0.72f; Plan.EdgeHeight = 0.70f;
    Plan.Areole.Radius = 0.0030f; Plan.Areole.Wool = DecodePigment(0xC8BA9Cu); Plan.Areole.Radials = 11u; Plan.Areole.Centrals = 3u; Plan.Areole.Radial = FormulateSpine(0.013f, 0.00032f, 0xD8CCB0u, 0xE8E0CCu, 2u); Plan.Areole.Central = FormulateSpine(0.028f, 0.00055f, 0xC8A878u, 0xE0CCA8u, 3u); Plan.Areole.Main = FormulateSpine(0.042f, 0.0007f, 0xB8946Au, 0xDCC8A6u, 3u); Plan.Areole.Main.Flatness = 0.5f; Plan.Areole.Central.Sway = 0.12f; Plan.Areole.Main.Sway = 0.12f;
    Plan.Flower = FormulateCactusFlower(0.030f, 0.010f, 9u, 2u, 0.036f, 0.017f, 0xB02A6Eu, 0xC83C8Cu, 0xD868A6u, 60u); Plan.Flower.StigmaPigment = DecodePigment(0x2E6A3Au); Plan.Flowers = 1u; Plan.FlowerTier = 2u; Plan.FlowerLift = 0.6f;
    Plan.Fruit = FormulateBerry(0.024f, 0.012f, 0x8A3A34u, 0xC0332Eu, 0xA82C2Au); Plan.Fruit.ThornCount = 26u; Plan.Fruit.Thorn = FormulateSpine(0.008f, 0.0003f, 0xD8CCB0u, 0xE8E0CCu, 2u); Plan.Fruits = 0u;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.32f, .LateralRadius = 0.040f, .LateralDip = 0.4f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowClaretCup(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.17f; Stem.Radius = 0.042f; Stem.FootRatio = 0.50f; Stem.WidestPosition = 0.34f; Stem.DomeShare = 0.34f; Stem.Ribs = 9u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.7f; Stem.Spacing = 0.0165f; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.015f;
    PaintStem(Stem, 0x6E8A50u, 0x4A663Eu, 0x8AA65Cu, 0x86765Eu);
    Plan.Stems = 24u; Plan.StandRadius = 0.215f; Plan.Splay = 0.95f; Plan.EdgeHeight = 0.74f;
    Plan.Areole.Radius = 0.0034f; Plan.Areole.Wool = DecodePigment(0xC8BA9Cu); Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true; Plan.Areole.RadialSpread = 1.10f; Plan.Areole.Radial = FormulateSpine(0.018f, 0.00065f, 0xA89A84u, 0xC8BCA8u, 2u); Plan.Areole.Main = FormulateSpine(0.026f, 0.0009f, 0x9A8A74u, 0xB8AA94u, 3u);
    Plan.Flower = FormulateCactusFlower(0.028f, 0.011f, 8u, 2u, 0.027f, 0.015f, 0xE08A30u, 0xD6281Eu, 0xC41E1Cu, 44u); Plan.Flower.Opening = 0.85f; Plan.Flower.Petal.TipExponent = 0.42f; Plan.Flower.Stamen.KnobPigment = DecodePigment(0xB8486Au); Plan.Flower.StigmaPigment = DecodePigment(0x4E8A3Eu); Plan.Flowers = 2u; Plan.FlowerTier = 2u; Plan.FlowerLift = 0.55f;
    Plan.Root = { .TapLength = 0.20f, .TapSpread = 1.0f, .TapTip = 0.06f, .LateralCount = 16u, .LateralLength = 0.35f, .LateralRadius = 0.035f, .LateralDip = 0.4f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowButtonCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.036f; Stem.Radius = 0.0175f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.46f; Stem.DomeShare = 0.50f; Stem.DomePower = 2.4f; Stem.ApexSink = 0.12f; Stem.Ribs = 25u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.0034f; Stem.Tubercle = 0.08f; Stem.CorkHeight = 0.003f; Stem.WoolHeight = 0.16f; Stem.WoolPigment = DecodePigment(0xF0ECE2u);
    PaintStem(Stem, 0x8A9A7Cu, 0x6A7C60u, 0x9AAA86u, 0x8A7A64u);
    Plan.Stems = 6u; Plan.StandRadius = 0.034f; Plan.Splay = 0.45f; Plan.EdgeHeight = 0.72f;
    Plan.Areole.Radius = 0.00075f; Plan.Areole.Wool = DecodePigment(0xF0ECE4u); Plan.Areole.Radials = 14u; Plan.Areole.Centrals = 5u; Plan.Areole.Principal = false; Plan.Areole.RadialSpread = 1.22f; Plan.Areole.CentralSpread = 0.95f; Plan.Areole.Radial = FormulateSpine(0.0036f, 0.00015f, 0xF0ECE6u, 0xFAF8F4u, 1u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Central = FormulateSpine(0.0030f, 0.00015f, 0xF0ECE6u, 0xFAF8F4u, 1u); Plan.Areole.Central.Sides = 3u;
    Plan.Flower = FormulateCactusFlower(0.0032f, 0.0013f, 6u, 1u, 0.0030f, 0.0016f, 0xF0D8DCu, 0xF2C4CEu, 0xF0B8C6u, 8u); Plan.Flower.ScaleCount = 0u; Plan.Flower.Petal.Thickness = 0.0002f; Plan.Flower.Stamen.KnobRadius = 0.0002f; Plan.Flower.Stamen.KnobLength = 0.0004f; Plan.Flower.Stamen.Radius = 0.00006f; Plan.Flower.StyleRadius = 0.0002f; Plan.Flower.StigmaLobes = 3u; Plan.Flowers = 3u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.95f;
    Plan.Fruit = FormulateBerry(0.0085f, 0.0013f, 0xC8342Eu, 0xDC342Eu, 0xC42A26u); Plan.Fruits = 2u;
    Plan.Root = { .TapLength = 0.055f, .TapSpread = 0.9f, .TapTip = 0.08f, .LateralCount = 12u, .LateralLength = 0.050f, .LateralRadius = 0.05f, .LateralDip = 0.5f, .BranchCount = 3u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCaliforniaBarrel(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.08f; Stem.Radius = 0.180f; Stem.FootRatio = 0.76f; Stem.WidestPosition = 0.35f; Stem.DomeShare = 0.20f; Stem.DomePower = 2.2f; Stem.Ribs = 24u; Stem.RibDepth = 0.16f; Stem.RibPower = 1.2f; Stem.Spacing = 0.023f; Stem.Tubercle = 0.02f; Stem.CorkHeight = 0.08f; Stem.Wander = 0.06f; Stem.WoolPigment = DecodePigment(0xC8B48Cu);
    PaintStem(Stem, 0x6E8850u, 0x4A6240u, 0x86A058u, 0x86745Cu);
    Plan.Areole.Radius = 0.0080f; Plan.Areole.Wool = DecodePigment(0xA89878u); Plan.Areole.Radials = 15u; Plan.Areole.Centrals = 4u; Plan.Areole.RadialSpread = 1.10f; Plan.Areole.Radial = FormulateSpine(0.045f, 0.00055f, 0xDCCCB0u, 0xEAE0CCu); Plan.Areole.Radial.Hook = 0.5f; Plan.Areole.Radial.HookOnset = 0.3f; Plan.Areole.Central = FormulateSpine(0.066f, 0.0014f, 0xC0523Cu, 0xD89A72u, 4u); Plan.Areole.Central.Hook = 0.7f; Plan.Areole.Central.HookOnset = 0.4f; Plan.Areole.Central.Flatness = 0.6f; Plan.Areole.Main = FormulateSpine(0.095f, 0.0021f, 0xB4442Eu, 0xD89060u, 5u); Plan.Areole.Main.Hook = 1.1f; Plan.Areole.Main.HookOnset = 0.5f; Plan.Areole.Main.Flatness = 0.45f; Plan.Areole.Main.Sway = 0.06f;
    Plan.Flower = FormulateCactusFlower(0.026f, 0.0110f, 12u, 3u, 0.027f, 0.0090f, 0xB0502Cu, 0xE8C83Cu, 0xF0D858u, 50u); Plan.Flowers = 13u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.75f;
    Plan.Fruit = FormulateBerry(0.034f, 0.0145f, 0xB0A848u, 0xD8C248u, 0xC8B040u, 0.012f); Plan.Fruits = 8u;
    Plan.Root = { .TapLength = 0.30f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 16u, .LateralLength = 0.85f, .LateralRadius = 0.08f, .LateralDip = 0.16f, .BranchCount = 5u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowFishhookBarrel(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.92f; Stem.Radius = 0.25f; Stem.FootRatio = 0.72f; Stem.WidestPosition = 0.40f; Stem.DomeShare = 0.30f; Stem.DomePower = 2.2f; Stem.Ribs = 22u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.15f; Stem.Spacing = 0.028f; Stem.Tubercle = 0.02f; Stem.CorkHeight = 0.10f; Stem.Spiral = 0.30f; Stem.WoolPigment = DecodePigment(0xA88C62u);
    PaintStem(Stem, 0x647E46u, 0x40583Au, 0x7E9A50u, 0x84705Au);
    Plan.Areole.Radius = 0.0092f; Plan.Areole.Wool = DecodePigment(0x9A8664u); Plan.Areole.Radials = 12u; Plan.Areole.Centrals = 3u; Plan.Areole.Radial = FormulateSpine(0.038f, 0.00065f, 0xC8BCA6u, 0xD8CEBCu); Plan.Areole.Central = FormulateSpine(0.044f, 0.0015f, 0x9C4A3Au, 0xB88C78u); Plan.Areole.Main = FormulateSpine(0.062f, 0.0024f, 0x8E3A2Eu, 0xB07A66u, 7u);
    Plan.Areole.Main.Hook = 2.5f; Plan.Areole.Main.HookOnset = 0.62f; Plan.Areole.Main.Flatness = 0.42f; Plan.Areole.Main.Sway = 0.0f; Plan.Areole.MainLean = 0.10f; Plan.Areole.Radial.Hook = 0.5f; Plan.Areole.Radial.HookOnset = 0.4f;
    Plan.Flower = FormulateCactusFlower(0.030f, 0.012f, 11u, 3u, 0.034f, 0.011f, 0xB8402Au, 0xE8762Cu, 0xF0A03Cu, 60u); Plan.Flowers = 12u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.75f;
    Plan.Fruit = FormulateBerry(0.042f, 0.018f, 0xA8A03Cu, 0xDCC23Cu, 0xD0AE34u, 0.018f); Plan.Fruits = 14u;
    Plan.Root = { .TapLength = 0.32f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 16u, .LateralLength = 0.95f, .LateralRadius = 0.075f, .LateralDip = 0.15f, .BranchCount = 5u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCottontop(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.36f; Stem.Radius = 0.092f; Stem.FootRatio = 0.60f; Stem.WidestPosition = 0.35f; Stem.DomeShare = 0.36f; Stem.Ribs = 17u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.3f; Stem.Spacing = 0.020f; Stem.CorkHeight = 0.03f; Stem.WoolHeight = 0.24f; Stem.WoolPigment = DecodePigment(0xEAE4D4u);
    PaintStem(Stem, 0x7C8C68u, 0x586A4Cu, 0x8C9E70u, 0x86765Eu);
    Plan.Stems = 14u; Plan.StandRadius = 0.30f; Plan.Splay = 0.80f; Plan.EdgeHeight = 0.66f;
    Plan.Areole.Radius = 0.0064f; Plan.Areole.Wool = DecodePigment(0xB8A890u); Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 3u; Plan.Areole.RadialSpread = 1.10f; Plan.Areole.Radial = FormulateSpine(0.036f, 0.0011f, 0xB88C82u, 0xD8BCB0u); Plan.Areole.Radial.Hook = 0.6f; Plan.Areole.Radial.HookOnset = 0.3f; Plan.Areole.Central = FormulateSpine(0.050f, 0.0015f, 0xB07A70u, 0xD8B4A6u, 4u); Plan.Areole.Central.Hook = 0.8f; Plan.Areole.Central.HookOnset = 0.35f; Plan.Areole.Central.Flatness = 0.6f; Plan.Areole.Main = FormulateSpine(0.064f, 0.0019f, 0xA86C62u, 0xD4A898u, 5u); Plan.Areole.Main.Hook = 0.9f; Plan.Areole.Main.HookOnset = 0.4f; Plan.Areole.Main.Flatness = 0.5f;
    Plan.Flower = FormulateCactusFlower(0.020f, 0.0090f, 12u, 2u, 0.024f, 0.0068f, 0xE0C850u, 0xF0DC50u, 0xEED468u, 46u); Plan.Flowers = 3u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.9f;
    Plan.Fruit = FormulateBerry(0.024f, 0.0115f, 0xDCD4C0u, 0xEEE8DAu, 0xE0D4BCu, 0.010f); Plan.Fruit.Tissue = TissueCategory::Wool; Plan.Fruit.ThornCount = 80u; Plan.Fruit.Thorn = { .Length = 0.010f, .Radius = 0.00016f, .Sway = 0.5f, .Sides = 3u, .Segments = 3u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xECE6D8u), .TipPigment = DecodePigment(0xF6F2EAu) }; Plan.Fruits = 3u;
    Plan.Root = { .TapLength = 0.24f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.50f, .LateralRadius = 0.045f, .LateralDip = 0.3f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowGoldenBarrel(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.56f; Stem.Radius = 0.33f; Stem.FootRatio = 0.62f; Stem.WidestPosition = 0.44f; Stem.DomeShare = 0.52f; Stem.DomePower = 2.5f; Stem.ApexSink = 0.10f; Stem.Ribs = 30u; Stem.RibDepth = 0.13f; Stem.RibPower = 1.05f; Stem.Spacing = 0.021f; Stem.Tubercle = 0.012f; Stem.CorkHeight = 0.05f; Stem.WoolHeight = 0.05f; Stem.WoolPigment = DecodePigment(0xD9C486u);
    PaintStem(Stem, 0x5C8040u, 0x35522Eu, 0x7E9E48u, 0x8C7A5Au);
    Plan.Areole.Radius = 0.0085f; Plan.Areole.Wool = DecodePigment(0xD8C68Eu); Plan.Areole.Radials = 9u; Plan.Areole.Centrals = 3u; Plan.Areole.Radial = FormulateSpine(0.032f, 0.0010f, 0xD8B24Au, 0xE6CE7Cu); Plan.Areole.Central = FormulateSpine(0.042f, 0.0014f, 0xD2A63Eu, 0xE4C868u); Plan.Areole.Main = FormulateSpine(0.050f, 0.0017f, 0xCC9C36u, 0xE0C05Cu);
    Plan.Areole.Radial.Hook = 0.35f; Plan.Areole.Radial.HookOnset = 0.4f; Plan.Areole.Main.Hook = 0.30f; Plan.Areole.Main.HookOnset = 0.3f; Plan.Areole.Main.Flatness = 0.7f; Plan.Areole.RadialSpread = 1.15f;
    Plan.Flower = FormulateCactusFlower(0.026f, 0.008f, 12u, 3u, 0.021f, 0.0055f, 0xE0B83Cu, 0xF0CC34u, 0xDCA82Cu, 40u); Plan.Flower.Petal.TipExponent = 0.95f; Plan.Flowers = 16u; Plan.FlowerTier = 2u; Plan.FlowerLift = 0.8f;
    Plan.Root = { .TapLength = 0.35f, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = 18u, .LateralLength = 0.75f, .LateralRadius = 0.055f, .LateralDip = 0.28f, .BranchCount = 5u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowAgaveCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    Plan.Rosette.LeafCount = 36u; Plan.Rosette.SkirtCount = 4u; Plan.Rosette.SkirtPigment = DecodePigment(0x8E7E64u); Plan.Rosette.CoreRadius = 0.028f; Plan.Rosette.CoreHeight = 0.065f; Plan.Rosette.InnerAngle = 0.14f; Plan.Rosette.OuterAngle = 1.22f; Plan.Rosette.AnglePower = 0.95f; Plan.Rosette.YoungScale = 0.72f; Plan.Rosette.FootWidth = 0.85f;
    BladeShape& Tubercle = Plan.Rosette.Leaf;
    Tubercle.Length = 0.115f; Tubercle.Width = 0.015f; Tubercle.Thickness = 0.0068f; Tubercle.FootWidth = 0.95f; Tubercle.WidestPosition = 0.20f; Tubercle.TipPower = 2.2f; Tubercle.TipExponent = 0.55f; Tubercle.Keel = 0.0095f; Tubercle.Bend = -0.08f; Tubercle.Fold = 0.25f; Tubercle.FoldTip = 0.20f; Tubercle.Rows = 14u; Tubercle.Columns = 12u; Tubercle.Tissue = TissueCategory::Epidermis;
    Tubercle.FootPigment = DecodePigment(0x9EAE88u); Tubercle.Pigment = DecodePigment(0x728E6Au); Tubercle.TipPigment = DecodePigment(0x9C8E7Au);
    Tubercle.SpineLength = 0.028f; Tubercle.SpinePigment = DecodePigment(0xCFC4ACu);
    Plan.Trunk = { .Length = 0.035f, .FootRadius = 0.032f, .TipRadius = 0.028f, .Flare = 0.2f, .Relief = 0.12f, .ReliefSize = 0.012f, .Ringing = 0.10f, .RingSpacing = 0.014f, .Rows = 12u, .Columns = 24u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x7C6A52u), .TipPigment = DecodePigment(0x8E7C60u), .CrackPigment = DecodePigment(0x423426u) };
    Plan.Stalks = 2u; Plan.Terminal = false;
    Plan.Stalk.Axis = { .Length = 0.055f, .FootRadius = 0.0055f, .TipRadius = 0.0050f, .Rows = 10u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x728E6Au), .TipPigment = DecodePigment(0x869A64u) }; Plan.Stalk.Bracts = 4u; Plan.Stalk.FlowerFrom = 0.75f; Plan.Stalk.Flowers = 1u; Plan.Stalk.FlowerAngle = 0.25f; Plan.Stalk.BudShare = 0.0f;
    Plan.Stalk.Flower = FormulateCactusFlower(0.038f, 0.012f, 12u, 3u, 0.042f, 0.014f, 0xE6CE48u, 0xF6E04Eu, 0xF8E86Au, 64u);
    Plan.Root = { .TapLength = 0.22f, .TapSpread = 1.15f, .TapTip = 0.12f, .LateralCount = 10u, .LateralLength = 0.18f, .LateralRadius = 0.07f, .LateralDip = 0.55f, .BranchCount = 3u };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowPeyote(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.036f; Stem.Radius = 0.038f; Stem.FootRatio = 0.60f; Stem.WidestPosition = 0.38f; Stem.DomeShare = 0.60f; Stem.DomePower = 2.6f; Stem.ApexSink = 0.10f; Stem.Ribs = 9u; Stem.RibDepth = 0.11f; Stem.RibPower = 2.6f; Stem.Spacing = 0.0088f; Stem.Staggered = true; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.005f; Stem.Finesse = 3u; Stem.WoolHeight = 0.10f; Stem.WoolPigment = DecodePigment(0xE0D8C4u);
    PaintStem(Stem, 0x7E9A82u, 0x5C7866u, 0x90AC8Cu, 0x8A7A62u);
    Plan.Stems = 5u; Plan.StandRadius = 0.052f; Plan.Splay = 0.42f; Plan.EdgeHeight = 0.86f;
    Plan.Areole.Radius = 0.0024f; Plan.Areole.Relief = 1.5f; Plan.Areole.Wool = DecodePigment(0xE4DECCu); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false;
    Plan.Flower = FormulateCactusFlower(0.007f, 0.0036f, 9u, 2u, 0.0105f, 0.0036f, 0xE8D8DCu, 0xEBB6C6u, 0xF0CAD4u, 26u); Plan.Flowers = 1u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.95f;
    Plan.Root = { .TapLength = 0.115f, .TapSpread = 0.90f, .TapTip = 0.07f, .LateralCount = 8u, .LateralLength = 0.07f, .LateralRadius = 0.05f, .LateralDip = 0.7f, .BranchCount = 3u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowPeruvianTurksCap(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.18f; Stem.Radius = 0.105f; Stem.FootRatio = 0.64f; Stem.WidestPosition = 0.38f; Stem.DomeShare = 0.56f; Stem.DomePower = 2.1f; Stem.ApexSink = 0.0f; Stem.Ribs = 13u; Stem.RibDepth = 0.20f; Stem.RibPower = 1.15f; Stem.Spacing = 0.020f; Stem.Tubercle = 0.025f; Stem.CorkHeight = 0.02f; Stem.Finesse = 2u;
    Stem.CephaliumRadius = 0.42f; Stem.WoolHeight = 0.78f; Stem.WoolPigment = DecodePigment(0xEFEAE0u); Stem.CephaliumBristles = 150u;
    Stem.CephaliumBristle = FormulateSpine(0.014f, 0.00042f, 0xC8522Eu, 0x9E321Cu, 2u); Stem.CephaliumBristle.Sides = 3u; Stem.CephaliumBristle.Sway = 0.16f;
    PaintStem(Stem, 0x5E8254u, 0x3E5C3Cu, 0x769A64u, 0x86765Eu);
    Plan.Areole.Radius = 0.0040f; Plan.Areole.Wool = DecodePigment(0xD8CEBCu); Plan.Areole.Radials = 8u; Plan.Areole.Centrals = 1u; Plan.Areole.Principal = true;
    Plan.Areole.Radial = FormulateSpine(0.024f, 0.00075f, 0xB88C64u, 0x6E4832u, 3u); Plan.Areole.Radial.Hook = 0.38f; Plan.Areole.Radial.HookOnset = 0.3f;
    Plan.Areole.Central = FormulateSpine(0.030f, 0.0009f, 0xAC7C56u, 0x5C3A28u, 3u); Plan.Areole.Main = FormulateSpine(0.036f, 0.0010f, 0xA4724Eu, 0x523222u, 3u); Plan.Areole.Main.Hook = 0.25f;
    Plan.Flower = FormulateCactusFlower(0.012f, 0.0038f, 8u, 2u, 0.0095f, 0.0035f, 0xD8527Au, 0xEA6492u, 0xF07CA4u, 18u); Plan.Flowers = 5u;
    Plan.Fruit = FormulateBerry(0.024f, 0.0052f, 0xF0DCE4u, 0xDE4882u, 0xC6346Eu); Plan.Fruit.FootRatio = 0.30f; Plan.Fruit.TipRatio = 0.55f; Plan.Fruits = 6u;
    Plan.Root = { .TapLength = 0.18f, .TapSpread = 0.95f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.34f, .LateralRadius = 0.06f, .LateralDip = 0.30f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowSpinystar(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.090f; Stem.Radius = 0.036f; Stem.FootRatio = 0.60f; Stem.WidestPosition = 0.40f; Stem.DomeShare = 0.50f; Stem.Ribs = 15u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.0105f; Stem.Tubercle = 0.20f; Stem.CorkHeight = 0.006f;
    PaintStem(Stem, 0x7A9256u, 0x506A40u, 0x92AA62u, 0x86765Eu);
    Plan.Stems = 9u; Plan.StandRadius = 0.074f; Plan.Splay = 0.62f; Plan.EdgeHeight = 0.70f;
    Plan.Areole.Radius = 0.0020f; Plan.Areole.Wool = DecodePigment(0xE4DCCCu); Plan.Areole.Radials = 18u; Plan.Areole.Centrals = 5u; Plan.Areole.RadialSpread = 1.28f; Plan.Areole.Radial = FormulateSpine(0.0120f, 0.00017f, 0xECE6DAu, 0xF6F2EAu, 2u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Central = FormulateSpine(0.0150f, 0.00034f, 0xDCCCBCu, 0x8A4A3Au, 2u); Plan.Areole.Main = FormulateSpine(0.0170f, 0.00036f, 0xD8C6B4u, 0x7E4032u, 2u); Plan.Areole.MainLean = 0.2f;
    Plan.Flower = FormulateCactusFlower(0.013f, 0.0056f, 13u, 3u, 0.0185f, 0.0036f, 0xD890B4u, 0xDA5C9Cu, 0xC84A8Eu, 46u); Plan.Flower.Petal.TipExponent = 0.95f; Plan.Flower.Petal.TipPower = 1.6f; Plan.Flowers = 2u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.85f;
    Plan.Root = { .TapLength = 0.10f, .TapSpread = 1.0f, .TapTip = 0.06f, .LateralCount = 14u, .LateralLength = 0.13f, .LateralRadius = 0.04f, .LateralDip = 0.45f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateGlobularCactusRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 18u> Rules
    {{
        { "living_rock", GrowLivingRock },
        { "star_cactus", GrowStarCactus },
        { "bishops_cap", GrowBishopsCap },
        { "monks_hood", GrowMonksHood },
        { "nipple_cactus", GrowNippleCactus },
        { "copiapoa", GrowCopiapoa },
        { "devils_head", GrowDevilsHead },
        { "strawberry_hedgehog", GrowStrawberryHedgehog },
        { "claret_cup", GrowClaretCup },
        { "button_cactus", GrowButtonCactus },
        { "california_barrel", GrowCaliforniaBarrel },
        { "fishhook_barrel", GrowFishhookBarrel },
        { "cottontop", GrowCottontop },
        { "golden_barrel", GrowGoldenBarrel },
        { "agave_cactus", GrowAgaveCactus },
        { "peyote", GrowPeyote },
        { "peruvian_turks_cap", GrowPeruvianTurksCap },
        { "spinystar", GrowSpinystar },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
