/*============================================================================================================================================
                                                              OPUNTIOIDLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: prickly pears and chollas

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

void GrowBuckhornCholla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.62f; Stem.Radius = 0.027f; Stem.FootRatio = 0.98f; Stem.WidestPosition = 0.10f; Stem.DomeShare = 0.06f; Stem.Ribs = 6u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.024f; Stem.Tubercle = 0.22f; Stem.CorkHeight = 0.30f; Stem.Wander = 0.35f;
    PaintStem(Stem, 0x86985Eu, 0x647A4Au, 0x98AC68u, 0x54463Au);
    Plan.JointTiers = 3u; Plan.JointsPerTier = 3u; Plan.JointLength = 0.235f; Plan.JointRadius = 0.0135f; Plan.JointAngle = 0.72f; Plan.Arms = 14u; Plan.ArmFrom = 0.18f;
    Plan.Areole.Radius = 0.0024f; Plan.Areole.Wool = DecodePigment(0xB8A078u); Plan.Areole.Radials = 6u; Plan.Areole.Centrals = 3u; Plan.Areole.RadialSpread = 1.0f; Plan.Areole.Radial = FormulateSpine(0.013f, 0.00035f, 0xCDB890u, 0xDCCCA8u, 2u); Plan.Areole.Central = FormulateSpine(0.021f, 0.00048f, 0xC4AC80u, 0xDCC8A0u, 2u); Plan.Areole.Main = FormulateSpine(0.027f, 0.00055f, 0xBCA274u, 0xD8C298u, 2u);
    Plan.Flower = FormulateCactusFlower(0.017f, 0.0085f, 6u, 2u, 0.0210f, 0.0135f, 0xB8602Au, 0xDC8434u, 0xE09A48u, 46u); Plan.Flower.Stamen.FootPigment = Plan.Flower.Stamen.TipPigment = DecodePigment(0xA8383Au); Plan.Flowers = 1u;
    Plan.Fruit = FormulateBerry(0.025f, 0.0085f, 0xA89A68u, 0xB8A470u, 0xA89060u); Plan.Fruit.ThornCount = 36u; Plan.Fruit.Thorn = FormulateSpine(0.012f, 0.0003f, 0xCDB890u, 0xDCCCA8u, 2u); Plan.Fruits = 1u; Plan.FruitChain = 1u;
    Plan.Root = { .TapLength = 0.30f, .TapSpread = 1.2f, .TapTip = 0.14f, .LateralCount = 14u, .LateralLength = 0.80f, .LateralRadius = 0.20f, .LateralDip = 0.2f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowTeddyBearCholla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.95f; Stem.Radius = 0.032f; Stem.FootRatio = 0.95f; Stem.WidestPosition = 0.10f; Stem.DomeShare = 0.06f; Stem.Ribs = 8u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.0140f; Stem.Tubercle = 0.15f; Stem.CorkHeight = 0.70f; Stem.Wander = 0.20f;
    PaintStem(Stem, 0x8FA57Au, 0x6A8260u, 0xA4B888u, 0x3E3026u);
    Plan.JointTiers = 3u; Plan.JointsPerTier = 3u; Plan.JointLength = 0.150f; Plan.JointRadius = 0.0235f; Plan.JointAngle = 0.85f; Plan.Arms = 13u; Plan.ArmFrom = 0.34f;
    Plan.Areole.Radius = 0.0026f; Plan.Areole.Wool = DecodePigment(0xC8B888u); Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 4u; Plan.Areole.RadialSpread = 1.0f; Plan.Areole.SpreadNoise = 0.25f; Plan.Areole.Radial = FormulateSpine(0.020f, 0.00050f, 0xE8DCB0u, 0xF2EACCu, 2u); Plan.Areole.Central = FormulateSpine(0.026f, 0.00058f, 0xE4D49Cu, 0xF4ECC8u, 2u); Plan.Areole.Main = FormulateSpine(0.026f, 0.0005f, 0xDCC888u, 0xF2E8BCu, 2u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Central.Sides = 3u;
    Plan.Flower = FormulateCactusFlower(0.018f, 0.0075f, 7u, 2u, 0.018f, 0.0100f, 0xB8C070u, 0xD8DC90u, 0xC8C878u, 34u); Plan.Flowers = 1u;
    Plan.Fruit = FormulateBerry(0.020f, 0.0085f, 0x9AAA5Au, 0xB8B45Au, 0xA8A050u); Plan.Fruits = 0u;
    Plan.Root = { .TapLength = 0.26f, .TapSpread = 1.2f, .TapTip = 0.14f, .LateralCount = 14u, .LateralLength = 0.75f, .LateralRadius = 0.22f, .LateralDip = 0.18f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowChainFruitCholla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.25f; Stem.Radius = 0.050f; Stem.FootRatio = 0.98f; Stem.WidestPosition = 0.10f; Stem.DomeShare = 0.06f; Stem.Ribs = 8u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.021f; Stem.Tubercle = 0.20f; Stem.CorkHeight = 0.95f; Stem.Wander = 0.35f;
    PaintStem(Stem, 0x86A26Cu, 0x5E7C52u, 0x9AB478u, 0x4A3A2Eu);
    Plan.JointTiers = 3u; Plan.JointsPerTier = 3u; Plan.JointLength = 0.150f; Plan.JointRadius = 0.0235f; Plan.JointAngle = 1.05f; Plan.Arms = 13u; Plan.ArmFrom = 0.38f;
    Plan.Areole.Radius = 0.0034f; Plan.Areole.Wool = DecodePigment(0xC0AC78u); Plan.Areole.Radials = 6u; Plan.Areole.Centrals = 2u; Plan.Areole.RadialSpread = 1.0f; Plan.Areole.Radial = FormulateSpine(0.013f, 0.00040f, 0xD8C898u, 0xE8DCB8u, 2u); Plan.Areole.Central = FormulateSpine(0.020f, 0.00055f, 0xD0BC88u, 0xE6D8B0u, 2u); Plan.Areole.Main = FormulateSpine(0.024f, 0.0006f, 0xC8B27Cu, 0xE4D4A8u, 2u);
    Plan.Flower = FormulateCactusFlower(0.015f, 0.0070f, 6u, 2u, 0.0145f, 0.0095f, 0xB84A7Eu, 0xD0709Cu, 0xC45A90u, 34u); Plan.Flower.Petal.Bend = 0.6f; Plan.Flowers = 1u;
    Plan.Fruit = FormulateBerry(0.031f, 0.0125f, 0x7E9A62u, 0x8EAA6Au, 0x8AA466u); Plan.Fruit.TipRatio = 0.62f; Plan.Fruits = 1u; Plan.FruitChain = 6u;
    Plan.Root = { .TapLength = 0.32f, .TapSpread = 1.2f, .TapTip = 0.14f, .LateralCount = 14u, .LateralLength = 0.95f, .LateralRadius = 0.20f, .LateralDip = 0.16f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowChristmasCholla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.55f; Stem.Radius = 0.012f; Stem.FootRatio = 0.95f; Stem.WidestPosition = 0.12f; Stem.DomeShare = 0.06f; Stem.Ribs = 6u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.016f; Stem.Tubercle = 0.14f; Stem.CorkHeight = 0.25f; Stem.Wander = 0.32f;
    PaintStem(Stem, 0x6A8652u, 0x4E683Cu, 0x829E62u, 0x6A5844u);
    Plan.Stems = 3u; Plan.StandRadius = 0.05f; Plan.Splay = 0.42f;
    Plan.JointTiers = 3u; Plan.JointsPerTier = 3u; Plan.JointLength = 0.11f; Plan.JointRadius = 0.0055f; Plan.JointAngle = 0.95f; Plan.Arms = 11u; Plan.ArmFrom = 0.22f;
    Plan.Areole.Radius = 0.0014f; Plan.Areole.Wool = DecodePigment(0xC8BEA8u); Plan.Areole.Radials = 5u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true;
    Plan.Areole.Radial = FormulateSpine(0.0032f, 0.00016f, 0xC8A468u, 0xD8BC84u, 1u); Plan.Areole.Main = FormulateSpine(0.028f, 0.00048f, 0xDCD6C8u, 0xF2EEE4u, 2u); Plan.Areole.MainLean = 0.15f;
    Plan.Flower = FormulateCactusFlower(0.010f, 0.0045f, 7u, 2u, 0.010f, 0.0055f, 0xB8BE64u, 0xDCE07Cu, 0xD2C86Cu, 22u); Plan.Flowers = 1u;
    Plan.Fruit = FormulateBerry(0.018f, 0.0068f, 0xB42822u, 0xDC221Eu, 0xC81E1Cu); Plan.Fruit.TipRatio = 0.58f; Plan.Fruits = 2u; Plan.FruitChain = 1u;
    Plan.Root = { .TapLength = 0.24f, .TapSpread = 1.1f, .TapTip = 0.12f, .LateralCount = 12u, .LateralLength = 0.52f, .LateralRadius = 0.12f, .LateralDip = 0.22f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowBeavertail(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    PaddlePlan Plan {};
    Plan.PadLength = 0.155f; Plan.PadWidth = 0.092f; Plan.PadDepth = 0.013f; Plan.Shoulder = 0.66f; Plan.BasePads = 7u; Plan.Tiers = 2u; Plan.PadsPerPad = 3u; Plan.Splay = 0.62f; Plan.StandRadius = 0.085f; Plan.AreolesAcross = 6u;
    Plan.Pigment = DecodePigment(0x8FA39Au); Plan.EdgePigment = DecodePigment(0x9C8C98u); Plan.YoungPigment = DecodePigment(0x9EB4A4u); Plan.CorkPigment = DecodePigment(0x8E7E6Cu);
    Plan.Areole.Radius = 0.0023f; Plan.Areole.Relief = 0.55f; Plan.Areole.Wool = DecodePigment(0x7A4E30u); Plan.Areole.Radials = 8u; Plan.Areole.Centrals = 4u; Plan.Areole.Principal = false; Plan.Areole.Radial = FormulateSpine(0.0026f, 0.00012f, 0x8E5A34u, 0xA8703Eu, 1u); Plan.Areole.Central = FormulateSpine(0.0030f, 0.00012f, 0x8E5A34u, 0xA8703Eu, 1u); Plan.Areole.RadialSpread = 0.7f;
    Plan.Flower = FormulateCactusFlower(0.030f, 0.0100f, 8u, 2u, 0.036f, 0.026f, 0xC8306Eu, 0xDC4C96u, 0xE470B0u, 70u); Plan.Flower.TubePigment = DecodePigment(0x8FA39Au); Plan.Flower.Stamen.FootPigment = Plan.Flower.Stamen.TipPigment = DecodePigment(0xB82A5Eu); Plan.Flower.Stamen.KnobPigment = DecodePigment(0xF0E8C8u); Plan.Flower.StigmaPigment = DecodePigment(0xF2EEE0u); Plan.Flowers = 14u;
    Plan.Fruit = FormulateBerry(0.030f, 0.012f, 0x8A9A78u, 0xA09868u, 0xA08A60u); Plan.Fruit.TipRatio = 0.75f; Plan.Fruits = 5u;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.42f, .LateralRadius = 0.06f, .LateralDip = 0.22f, .BranchCount = 4u };
    GrowOpuntia(Skin, Settings, Plan, Random);
}

void GrowEngelmannPricklyPear(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    PaddlePlan Plan {};
    Plan.PadLength = 0.25f; Plan.PadWidth = 0.195f; Plan.PadDepth = 0.024f; Plan.BasePads = 4u; Plan.Tiers = 4u; Plan.PadsPerPad = 3u; Plan.Splay = 0.72f; Plan.StandRadius = 0.13f; Plan.AreolesAcross = 5u;
    Plan.Pigment = DecodePigment(0x7F9A5Eu); Plan.EdgePigment = DecodePigment(0x8C9A5Au); Plan.YoungPigment = DecodePigment(0x93B266u); Plan.CorkPigment = DecodePigment(0x8A7656u);
    Plan.Areole.Radius = 0.0042f; Plan.Areole.Wool = DecodePigment(0x8A6E4Au); Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 2u; Plan.Areole.Radial = FormulateSpine(0.0045f, 0.00022f, 0xC8A050u, 0xD8B868u, 1u); Plan.Areole.Central = FormulateSpine(0.024f, 0.0010f, 0xD8CEB8u, 0xEAE4D6u); Plan.Areole.Main = FormulateSpine(0.036f, 0.0012f, 0xC8B898u, 0xEEE8DAu); Plan.Areole.MainLean = 0.75f; Plan.Areole.Main.Flatness = 0.6f; Plan.Areole.RadialSpread = 0.75f; Plan.SpineShare = 0.85f;
    Plan.Flower = FormulateCactusFlower(0.036f, 0.0135f, 8u, 2u, 0.040f, 0.031f, 0xE0A83Cu, 0xF2D648u, 0xF0CE4Cu, 80u); Plan.Flower.TubePigment = DecodePigment(0x7F9A5Eu); Plan.Flower.Opening = 1.0f; Plan.Flower.Petal.Undulation = 0.12f; Plan.Flowers = 9u;
    Plan.Fruit = FormulateBerry(0.062f, 0.020f, 0x8A3448u, 0x8E2444u, 0x7E2040u); Plan.Fruit.TipRatio = 0.72f; Plan.Fruit.FootRatio = 0.42f; Plan.Fruit.ThornCount = 26u; Plan.Fruit.Thorn = FormulateSpine(0.0025f, 0.0003f, 0xC8A050u, 0xD8B868u, 1u); Plan.Fruits = 12u;
    Plan.Root = { .TapLength = 0.24f, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = 14u, .LateralLength = 0.80f, .LateralRadius = 0.085f, .LateralDip = 0.15f, .BranchCount = 5u };
    GrowOpuntia(Skin, Settings, Plan, Random);
}

void GrowPurplePricklyPear(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    PaddlePlan Plan {};
    Plan.PadLength = 0.150f; Plan.PadWidth = 0.155f; Plan.PadDepth = 0.014f; Plan.Shoulder = 0.56f; Plan.BasePads = 5u; Plan.Tiers = 3u; Plan.PadsPerPad = 3u; Plan.Splay = 0.58f; Plan.StandRadius = 0.09f; Plan.AreolesAcross = 6u;
    Plan.Pigment = DecodePigment(0x9AA093u); Plan.EdgePigment = DecodePigment(0x8E5480u); Plan.YoungPigment = DecodePigment(0xA8809Eu); Plan.CorkPigment = DecodePigment(0x8A7662u);
    Plan.Areole.Radius = 0.0028f; Plan.Areole.Wool = DecodePigment(0x8A5E3Au); Plan.Areole.Radials = 6u; Plan.Areole.Centrals = 1u; Plan.Areole.RadialSpread = 0.75f; Plan.Areole.Radial = FormulateSpine(0.0030f, 0.00016f, 0x9A5E34u, 0xB07A44u, 1u); Plan.Areole.Central = FormulateSpine(0.055f, 0.0008f, 0x2E2220u, 0x8A7A70u); Plan.Areole.Main = FormulateSpine(0.085f, 0.0010f, 0x241A1Au, 0x9A8C82u, 4u); Plan.Areole.Main.Sway = 0.10f; Plan.Areole.MainLean = -0.35f; Plan.SpineShare = 0.30f;
    Plan.Flower = FormulateCactusFlower(0.030f, 0.0110f, 8u, 2u, 0.034f, 0.026f, 0xC8341Eu, 0xF0D03Cu, 0xF2DA58u, 70u); Plan.Flower.TubePigment = DecodePigment(0x8E8494u); Plan.Flower.Petal.FootUntil = 0.55f; Plan.Flowers = 9u;
    Plan.Fruit = FormulateBerry(0.032f, 0.0135f, 0x8A3A48u, 0xA83244u, 0x92283Cu); Plan.Fruit.TipRatio = 0.75f; Plan.Fruits = 6u;
    Plan.Root = { .TapLength = 0.18f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.55f, .LateralRadius = 0.07f, .LateralDip = 0.2f, .BranchCount = 4u };
    GrowOpuntia(Skin, Settings, Plan, Random);
}

void GrowBunnyEars(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    PaddlePlan Plan {};
    Plan.PadLength = 0.118f; Plan.PadWidth = 0.082f; Plan.PadDepth = 0.013f; Plan.Shoulder = 0.60f; Plan.BasePads = 6u; Plan.Tiers = 4u; Plan.PadsPerPad = 2u; Plan.Splay = 0.50f; Plan.StandRadius = 0.075f; Plan.AreolesAcross = 6u;
    Plan.Pigment = DecodePigment(0x7FA050u); Plan.EdgePigment = DecodePigment(0x86A456u); Plan.YoungPigment = DecodePigment(0x92B45Cu); Plan.CorkPigment = DecodePigment(0x9A8258u);
    Plan.Areole.Radius = 0.0027f; Plan.Areole.Relief = 0.7f; Plan.Areole.Wool = DecodePigment(0xE0B83Cu); Plan.Areole.Radials = 12u; Plan.Areole.Centrals = 7u; Plan.Areole.Principal = false; Plan.Areole.RadialSpread = 0.85f; Plan.Areole.CentralSpread = 0.45f; Plan.Areole.Radial = FormulateSpine(0.0030f, 0.00012f, 0xE4B834u, 0xF0D064u, 1u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Central = FormulateSpine(0.0032f, 0.00012f, 0xE4B834u, 0xF0D064u, 1u); Plan.Areole.Central.Sides = 3u;
    Plan.Flower = FormulateCactusFlower(0.024f, 0.0090f, 8u, 2u, 0.026f, 0.0190f, 0xE8C83Cu, 0xF4E058u, 0xF2D66Cu, 60u); Plan.Flower.TubePigment = DecodePigment(0x7FA050u); Plan.Flowers = 9u;
    Plan.Fruit = FormulateBerry(0.030f, 0.0120f, 0xA04A3Au, 0xA8383Cu, 0x92303Au); Plan.Fruit.TipRatio = 0.72f; Plan.Fruits = 4u;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.40f, .LateralRadius = 0.07f, .LateralDip = 0.22f, .BranchCount = 4u };
    GrowOpuntia(Skin, Settings, Plan, Random);
}

void GrowPaperSpineCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.095f; Stem.Radius = 0.022f; Stem.FootRatio = 0.65f; Stem.WidestPosition = 0.45f; Stem.DomeShare = 0.35f; Stem.Ribs = 9u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.012f; Stem.Tubercle = 0.22f; Stem.CorkHeight = 0.04f; Stem.Wander = 0.18f;
    PaintStem(Stem, 0x7E8878u, 0x5C6658u, 0x8E9886u, 0x7A6C58u);
    Plan.Stems = 4u; Plan.StandRadius = 0.048f; Plan.Splay = 0.55f;
    Plan.JointTiers = 3u; Plan.JointsPerTier = 2u; Plan.JointLength = 0.056f; Plan.JointRadius = 0.0195f; Plan.JointAngle = 0.52f; Plan.Arms = 4u; Plan.ArmFrom = 0.55f;
    Plan.Areole.Radius = 0.0024f; Plan.Areole.Wool = DecodePigment(0xC8BAA4u); Plan.Areole.Radials = 3u; Plan.Areole.Centrals = 1u; Plan.Areole.Principal = true;
    Plan.Areole.Radial = FormulateSpine(0.0035f, 0.00018f, 0xA8784Cu, 0xC49464u, 1u);
    Plan.Areole.Central = { .Length = 0.038f, .LengthSpread = 0.28f, .Radius = 0.0024f, .Hook = 0.75f, .HookOnset = 0.30f, .Flatness = 0.12f, .Sway = 0.32f, .Sides = 4u, .Segments = 5u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xDDD6C8u), .TipPigment = DecodePigment(0xECE8DEu) };
    Plan.Areole.Main = Plan.Areole.Central; Plan.Areole.Main.Length = 0.048f; Plan.Areole.Main.Radius = 0.0028f; Plan.Areole.MainLean = -0.25f;
    Plan.Flower = FormulateCactusFlower(0.016f, 0.0068f, 9u, 2u, 0.022f, 0.011f, 0xE4E0D2u, 0xF8F6F0u, 0xF2EAEAu, 36u); Plan.Flowers = 1u;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 1.1f, .TapTip = 0.10f, .LateralCount = 10u, .LateralLength = 0.28f, .LateralRadius = 0.09f, .LateralDip = 0.32f, .BranchCount = 3u };
    GrowCereus(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateOpuntioidRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 9u> Rules
    {{
        { "buckhorn_cholla", GrowBuckhornCholla },
        { "teddy_bear_cholla", GrowTeddyBearCholla },
        { "chain_fruit_cholla", GrowChainFruitCholla },
        { "christmas_cholla", GrowChristmasCholla },
        { "beavertail", GrowBeavertail },
        { "engelmanns_prickly_pear", GrowEngelmannPricklyPear },
        { "purple_prickly_pear", GrowPurplePricklyPear },
        { "bunny_ears", GrowBunnyEars },
        { "paper_spine_cactus", GrowPaperSpineCactus },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
