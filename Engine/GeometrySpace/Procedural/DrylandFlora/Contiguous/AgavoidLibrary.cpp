/*============================================================================================================================================
                                                               AGAVOIDLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: agaves, yuccas and sotols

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

void GrowCenturyPlant(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 34u; Shape.CoreRadius = 0.115f; Shape.CoreHeight = 0.24f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 1.30f; Shape.YoungScale = 0.78f; Shape.FootWidth = 0.95f; Shape.OldBend = 0.75f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 1.18f; Leaf.Width = 0.185f; Leaf.Thickness = 0.022f; Leaf.FootWidth = 0.80f; Leaf.WidestPosition = 0.48f; Leaf.TipPower = 1.9f; Leaf.TipExponent = 1.05f; Leaf.Keel = 0.028f; Leaf.Bend = 0.05f; Leaf.BendOnset = 2.2f; Leaf.Fold = 0.80f; Leaf.FoldTip = 0.85f; Leaf.Undulation = 0.045f; Leaf.Waves = 6.0f; Leaf.Rows = 46u; Leaf.Columns = 20u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB2C0A6u, 0x86A094u, 0x7E988Cu); Leaf.ToothCount = 26u; Leaf.Tooth = FormulateTooth(0.0095f, 0.0034f, 0x7E6A54u, 0x35221Au, 0.8f); Leaf.ToothRake = -0.20f; Leaf.SpineLength = 0.045f; Leaf.SpinePigment = DecodePigment(0x33211Au);
    Plan.Offsets = 4u; Plan.OffsetScale = 0.36f; Plan.OffsetReach = 0.75f; Plan.Root = FormulateFibrousRoot(1.10f, 26u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowDesertAgave(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 46u; Shape.CoreRadius = 0.055f; Shape.CoreHeight = 0.11f; Shape.InnerAngle = 0.14f; Shape.OuterAngle = 1.20f; Shape.YoungScale = 0.70f; Shape.FootWidth = 0.80f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.36f; Leaf.Width = 0.064f; Leaf.Thickness = 0.012f; Leaf.FootWidth = 0.85f; Leaf.WidestPosition = 0.35f; Leaf.TipPower = 1.7f; Leaf.TipExponent = 1.0f; Leaf.Keel = 0.009f; Leaf.Bend = -0.20f; Leaf.Fold = 0.65f; Leaf.FoldTip = 0.95f; Leaf.Rows = 26u; Leaf.Columns = 16u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB4BFA8u, 0x98AA98u, 0x90A090u); Leaf.ToothCount = 15u; Leaf.Tooth = FormulateTooth(0.0070f, 0.0020f, 0x9A9084u, 0x4A3A30u, 0.7f); Leaf.ToothRake = -0.25f; Leaf.SpineLength = 0.034f; Leaf.SpinePigment = DecodePigment(0x4A3A30u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Tiered; Stalk.Axis = { .Length = 2.7f, .FootRadius = 0.028f, .TipRadius = 0.008f, .Flare = 0.10f, .Wander = 0.10f, .Rows = 72u, .Columns = 18u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8C9A6Cu), .TipPigment = DecodePigment(0x9CA860u) };
    Stalk.Bracts = 16u; Stalk.Bract = { .Length = 0.085f, .Width = 0.030f, .Thickness = 0.0015f, .FootWidth = 0.95f, .WidestPosition = 0.12f, .TipPower = 1.3f, .TipExponent = 1.0f, .Bend = -0.25f, .Fold = 0.6f, .Rows = 8u, .Columns = 8u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xA8A080u), .Pigment = DecodePigment(0xA08C68u), .TipPigment = DecodePigment(0x6A5240u) };
    Stalk.FlowerFrom = 0.66f; Stalk.Branches = 17u; Stalk.BranchLength = 0.20f; Stalk.BranchTaper = 0.30f; Stalk.BranchAngle = 1.2f; Stalk.BranchRise = 0.7f; Stalk.Flowers = 26u; Stalk.BudShare = 0.22f;
    Stalk.Flower = FormulateTubeFlower(0.030f, 0.0050f, 0xA8B050u, 0xE8C838u, 0.022f); Stalk.Flower.Petal.Length = 0.016f; Stalk.Flower.Stamen.KnobLength = 0.010f; Stalk.Flower.Stamen.KnobRadius = 0.0010f; Stalk.Flower.Stamen.KnobPigment = DecodePigment(0xE8B820u); Stalk.Flower.StamenSpread = 0.4f;
    Plan.Offsets = 2u; Plan.OffsetScale = 0.45f; Plan.OffsetReach = 0.30f; Plan.Root = FormulateFibrousRoot(0.60f, 20u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowLechuguilla(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 24u; Shape.CoreRadius = 0.038f; Shape.CoreHeight = 0.075f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 0.86f; Shape.YoungScale = 0.76f; Shape.FootWidth = 0.85f; Shape.Jitter = 0.10f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.38f; Leaf.Width = 0.034f; Leaf.Thickness = 0.0095f; Leaf.FootWidth = 0.90f; Leaf.WidestPosition = 0.25f; Leaf.TipPower = 1.6f; Leaf.TipExponent = 1.0f; Leaf.Keel = 0.0075f; Leaf.Bend = -0.36f; Leaf.Fold = 0.85f; Leaf.FoldTip = 1.05f; Leaf.Rows = 22u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xA8B478u, 0x7C944Cu, 0x748C48u); Leaf.MarginPigment = DecodePigment(0x6E5846u); Leaf.MarginShare = 0.85f;
    Leaf.ToothCount = 12u; Leaf.Tooth = FormulateTooth(0.0055f, 0.0016f, 0x7E6856u, 0x3E2C22u, 0.75f); Leaf.ToothRake = -0.45f; Leaf.SpineLength = 0.028f; Leaf.SpinePigment = DecodePigment(0x3A2820u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Raceme; Stalk.Axis = { .Length = 2.35f, .FootRadius = 0.016f, .TipRadius = 0.0055f, .Wander = 0.08f, .Rows = 96u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x88985Cu), .TipPigment = DecodePigment(0x9A845Cu) };
    Stalk.Bracts = 14u; Stalk.Bract.Length = 0.055f; Stalk.Bract.Width = 0.014f; Stalk.FlowerFrom = 0.56f; Stalk.Flowers = 140u; Stalk.FlowerAngle = 0.95f; Stalk.BudShare = 0.24f;
    Stalk.Flower = FormulateTubeFlower(0.022f, 0.0038f, 0xB89A52u, 0xE6CE58u, 0.022f); Stalk.Flower.Stamen.FootPigment = Stalk.Flower.Stamen.TipPigment = DecodePigment(0x9E4A5Cu);
    Plan.Offsets = 3u; Plan.OffsetScale = 0.58f; Plan.OffsetReach = 0.26f; Plan.Root = FormulateFibrousRoot(0.48f, 18u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowParrysAgave(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 78u; Shape.CoreRadius = 0.075f; Shape.CoreHeight = 0.17f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.38f; Shape.AnglePower = 0.92f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.29f; Leaf.Width = 0.115f; Leaf.Thickness = 0.012f; Leaf.FootWidth = 0.62f; Leaf.WidestPosition = 0.62f; Leaf.TipPower = 2.3f; Leaf.TipExponent = 0.72f; Leaf.Keel = 0.010f; Leaf.Bend = -0.42f; Leaf.Fold = 0.55f; Leaf.FoldTip = 0.60f; Leaf.Rows = 24u; Leaf.Columns = 18u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB9C4A8u, 0x93A898u, 0x8CA294u); Leaf.MarginPigment = DecodePigment(0x7E7264u); Leaf.MarginShare = 0.45f; Leaf.ToothCount = 13u; Leaf.Tooth = FormulateTooth(0.0062f, 0.0021f, 0x6E5648u, 0x2C1C16u, -0.7f); Leaf.ToothRake = 0.25f; Leaf.SpineLength = 0.030f; Leaf.SpinePigment = DecodePigment(0x35241Cu); Leaf.Variation = 0.08f;
    Plan.Offsets = 3u; Plan.OffsetScale = 0.42f; Plan.OffsetReach = 0.36f; Plan.Root = FormulateFibrousRoot(0.62f, 22u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowUtahAgave(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 62u; Shape.CoreRadius = 0.036f; Shape.CoreHeight = 0.080f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.32f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.90f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.185f; Leaf.Width = 0.027f; Leaf.Thickness = 0.0075f; Leaf.FootWidth = 0.92f; Leaf.WidestPosition = 0.28f; Leaf.TipPower = 1.7f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0050f; Leaf.Bend = -0.25f; Leaf.Fold = 0.45f; Leaf.FoldTip = 0.70f; Leaf.Rows = 22u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB4BEA4u, 0x93A48Cu, 0x8E9E86u); Leaf.ToothCount = 9u; Leaf.Tooth = FormulateTooth(0.0085f, 0.0018f, 0xD8D2C4u, 0xB8B0A4u, 0.8f); Leaf.ToothRake = -0.15f; Leaf.SpineLength = 0.060f; Leaf.SpinePigment = DecodePigment(0xB8B0A4u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 1.55f, .FootRadius = 0.0140f, .TipRadius = 0.0042f, .Flare = 0.10f, .Wander = 0.12f, .Rows = 100u, .Columns = 16u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9A9A70u), .TipPigment = DecodePigment(0xACA668u) };
    Stalk.Bracts = 14u; Stalk.Bract.Length = 0.045f; Stalk.Bract.Width = 0.012f; Stalk.FlowerFrom = 0.42f; Stalk.Flowers = 150u; Stalk.FlowerAngle = 0.95f; Stalk.BudShare = 0.25f; Stalk.Flower = FormulateTubeFlower(0.0185f, 0.0036f, 0xB8B45Cu, 0xE4CC50u, 0.012f); Stalk.Flower.Stamen.KnobPigment = DecodePigment(0xE8C038u);
    Plan.Offsets = 4u; Plan.OffsetScale = 0.62f; Plan.OffsetReach = 0.24f; Plan.Root = FormulateFibrousRoot(0.45f, 18u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowQueenVictoriaAgave(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 96u; Shape.CoreRadius = 0.045f; Shape.CoreHeight = 0.105f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 1.45f; Shape.AnglePower = 0.95f; Shape.YoungScale = 0.80f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.150f; Leaf.Width = 0.050f; Leaf.Thickness = 0.010f; Leaf.FootWidth = 0.92f; Leaf.WidestPosition = 0.35f; Leaf.TipPower = 2.6f; Leaf.TipExponent = 0.62f; Leaf.Keel = 0.0095f; Leaf.Bend = -0.55f; Leaf.Fold = 0.35f; Leaf.FoldTip = 0.70f; Leaf.Rows = 18u; Leaf.Columns = 20u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0x7E9A6Cu, 0x4F6E4Au, 0x4B6846u); Leaf.MarginPigment = DecodePigment(0xE4E4D8u); Leaf.MarginShare = 0.95f; Leaf.RibPigment = DecodePigment(0xDCDED0u); Leaf.RibShare = 0.55f; Leaf.SpineLength = 0.0075f; Leaf.SpinePigment = DecodePigment(0x1A1412u); Leaf.Variation = 0.06f;
    Plan.Root = FormulateFibrousRoot(0.36f, 20u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowDesertSpoon(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 210u; Shape.SkirtCount = 60u; Shape.SkirtPigment = DecodePigment(0xA29070u); Shape.CoreRadius = 0.105f; Shape.CoreHeight = 0.42f; Shape.InnerAngle = 0.05f; Shape.OuterAngle = 1.65f; Shape.YoungScale = 0.80f; Shape.FootWidth = 0.32f; Shape.AnglePower = 0.92f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.74f; Leaf.Width = 0.0185f; Leaf.Thickness = 0.0020f; Leaf.FootWidth = 2.0f; Leaf.WidestPosition = 0.06f; Leaf.TipPower = 2.6f; Leaf.TipExponent = 0.9f; Leaf.Bend = 0.12f; Leaf.Fold = 0.35f; Leaf.FoldTip = 0.7f; Leaf.Twist = 0.35f; Leaf.Rows = 16u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xD8D4B4u, 0x9DB2A4u, 0xA8A67Eu); Leaf.ToothCount = 13u; Leaf.Tooth = FormulateTooth(0.0042f, 0.0012f, 0xC8B070u, 0x8A4A2Au, 0.8f); Leaf.Tooth.Segments = 2u; Leaf.ToothRake = 0.35f;
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 2.9f, .FootRadius = 0.027f, .TipRadius = 0.006f, .Wander = 0.12f, .Rows = 96u, .Columns = 16u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9A9A68u), .TipPigment = DecodePigment(0xB0A070u) };
    Stalk.Bracts = 18u; Stalk.Bract.Length = 0.12f; Stalk.Bract.Width = 0.02f; Stalk.Bract.Pigment = DecodePigment(0xC0B088u); Stalk.FlowerFrom = 0.52f; Stalk.Branches = 80u; Stalk.BranchLength = 0.135f; Stalk.BranchTaper = 0.45f; Stalk.BranchAngle = 0.55f; Stalk.BranchRise = 0.5f; Stalk.Flowers = 24u; Stalk.FlowerAngle = 1.15f; Stalk.BudShare = 0.10f;
    Stalk.Flower.TubeLength = 0.0014f; Stalk.Flower.TubeRadius = 0.0007f; Stalk.Flower.ThroatRadius = 0.0012f; Stalk.Flower.TubePigment = DecodePigment(0xC8C890u); Stalk.Flower.ThroatPigment = DecodePigment(0xD8D49Cu); Stalk.Flower.Petals = 3u; Stalk.Flower.Whorls = 1u; Stalk.Flower.Opening = 0.7f; Stalk.Flower.Petal.Length = 0.0060f; Stalk.Flower.Petal.Width = 0.0042f; Stalk.Flower.Petal.Thickness = 0.0002f; Stalk.Flower.Petal.Rows = 4u; Stalk.Flower.Petal.Columns = 6u; Stalk.Flower.Petal.FootPigment = Stalk.Flower.Petal.Pigment = DecodePigment(0xE2DDAEu); Stalk.Flower.Petal.TipPigment = DecodePigment(0xD0C088u); Stalk.Flower.Stamens = 3u; Stalk.Flower.Stamen = { .Length = 0.0035f, .Radius = 0.00012f, .KnobRadius = 0.0004f, .KnobLength = 0.0010f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xE8E0B0u), .TipPigment = DecodePigment(0xE8E0B0u), .KnobPigment = DecodePigment(0xD8B040u) };
    Plan.Root = FormulateFibrousRoot(0.90f, 24u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowOurLordsCandle(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 170u; Shape.CoreRadius = 0.085f; Shape.CoreHeight = 0.24f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.55f; Shape.YoungScale = 0.85f; Shape.FootWidth = 0.45f; Shape.AnglePower = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.52f; Leaf.Width = 0.0165f; Leaf.Thickness = 0.0046f; Leaf.FootWidth = 1.25f; Leaf.WidestPosition = 0.08f; Leaf.TipPower = 1.7f; Leaf.TipExponent = 1.0f; Leaf.Keel = 0.0030f; Leaf.Fold = 0.45f; Leaf.FoldTip = 0.9f; Leaf.Rows = 12u; Leaf.Columns = 8u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xC4CCB4u, 0x94A892u, 0x90A28Cu); Leaf.MarginPigment = DecodePigment(0xC0B490u); Leaf.MarginShare = 0.5f; Leaf.SpineLength = 0.016f; Leaf.SpinePigment = DecodePigment(0x3E2C22u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 2.5f, .FootRadius = 0.034f, .TipRadius = 0.008f, .Flare = 0.1f, .Wander = 0.08f, .Rows = 90u, .Columns = 18u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9A9C6Au), .TipPigment = DecodePigment(0xA49C70u) };
    Stalk.Bracts = 20u; Stalk.Bract.Length = 0.10f; Stalk.Bract.Width = 0.022f; Stalk.Bract.Pigment = DecodePigment(0xB8A888u); Stalk.FlowerFrom = 0.42f; Stalk.Branches = 52u; Stalk.BranchLength = 0.28f; Stalk.BranchTaper = 0.25f; Stalk.BranchAngle = 1.15f; Stalk.Flowers = 11u; Stalk.FlowerAngle = 1.75f; Stalk.Flower = FormulateBell(0.032f, 0.017f, 0xD8DCB0u, 0xF2EDDAu, 0xD8C0B8u); Stalk.BudShare = 0.18f;
    Plan.Root = FormulateFibrousRoot(0.80f, 24u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowBigelowsBeargrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 190u; Shape.SkirtCount = 90u; Shape.SkirtPigment = DecodePigment(0xAC9874u); Shape.CoreRadius = 0.095f; Shape.CoreHeight = 0.44f; Shape.InnerAngle = 0.06f; Shape.OuterAngle = 1.72f; Shape.YoungScale = 0.82f; Shape.FootWidth = 0.36f; Shape.OldBend = 0.55f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.92f; Leaf.Width = 0.020f; Leaf.Thickness = 0.0016f; Leaf.FootWidth = 1.6f; Leaf.WidestPosition = 0.08f; Leaf.TipPower = 2.4f; Leaf.TipExponent = 0.9f; Leaf.Bend = 0.55f; Leaf.Droop = 0.45f; Leaf.Fold = 0.45f; Leaf.FoldTip = 0.3f; Leaf.Rows = 16u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xD2CCA8u, 0x8CA282u, 0xB4A478u); Leaf.ThreadCount = 2u; Leaf.ToothFinish = 0.98f;
    Leaf.Tooth = { .Length = 0.045f, .Radius = 0.00024f, .Hook = 2.6f, .HookOnset = 0.25f, .Sway = 0.40f, .Sides = 3u, .Segments = 4u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE0DAC8u), .TipPigment = DecodePigment(0xEAE6D8u) };
    Plan.Trunk = { .Length = 0.65f, .FootRadius = 0.135f, .TipRadius = 0.110f, .Flare = 0.30f, .Relief = 0.11f, .ReliefSize = 0.032f, .Rows = 42u, .Columns = 48u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x6E5C48u), .TipPigment = DecodePigment(0x8C785Eu), .CrackPigment = DecodePigment(0x30241Au) };
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 1.95f, .FootRadius = 0.024f, .TipRadius = 0.006f, .Rows = 72u, .Columns = 16u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xA2A678u), .TipPigment = DecodePigment(0xC8C294u) };
    Stalk.Bracts = 14u; Stalk.Bract.Length = 0.14f; Stalk.Bract.Width = 0.024f; Stalk.Bract.Pigment = DecodePigment(0xDDD6B4u); Stalk.FlowerFrom = 0.36f; Stalk.Branches = 54u; Stalk.BranchLength = 0.18f; Stalk.BranchTaper = 0.35f; Stalk.BranchAngle = 0.72f; Stalk.Flowers = 18u; Stalk.FlowerAngle = 1.05f;
    Stalk.Flower = FormulateTubeFlower(0.0032f, 0.0018f, 0xE6E0BCu, 0xF4F0DCu, 0.002f); Stalk.Flower.Petal.Length = 0.0045f; Stalk.Flower.Petal.Width = 0.0028f; Stalk.Flower.Opening = 0.95f;
    Plan.Root = FormulateFibrousRoot(1.05f, 24u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowSacahuista(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 240u; Shape.SkirtCount = 30u; Shape.SkirtPigment = DecodePigment(0xB09A70u); Shape.CoreRadius = 0.095f; Shape.CoreHeight = 0.22f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.25f; Shape.YoungScale = 0.85f; Shape.FootWidth = 0.28f; Shape.OldBend = 0.75f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 1.02f; Leaf.Width = 0.0110f; Leaf.Thickness = 0.0016f; Leaf.FootWidth = 1.7f; Leaf.WidestPosition = 0.05f; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.9f; Leaf.Bend = 0.55f; Leaf.BendOnset = 1.5f; Leaf.Fold = 0.6f; Leaf.FoldTip = 0.8f; Leaf.Rows = 18u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis; Leaf.ThreadCount = 2u; Leaf.Tooth = { .Length = 0.050f, .Radius = 0.00028f, .Hook = 2.5f, .HookOnset = 0.2f, .Sway = 0.4f, .Sides = 3u, .Segments = 4u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xCDBE94u), .TipPigment = DecodePigment(0xDCD0ACu) };
    PaintLeaf(Leaf, 0xD0CC9Cu, 0x8E9E60u, 0xB0A268u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 1.55f, .FootRadius = 0.017f, .TipRadius = 0.005f, .Wander = 0.15f, .Rows = 80u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xA8A070u), .TipPigment = DecodePigment(0xB8AC78u) };
    Stalk.Bracts = 12u; Stalk.Bract.Length = 0.16f; Stalk.Bract.Width = 0.010f; Stalk.Bract.Pigment = DecodePigment(0xC8B88Cu); Stalk.FlowerFrom = 0.48f; Stalk.Branches = 40u; Stalk.BranchLength = 0.23f; Stalk.BranchAngle = 0.75f; Stalk.Flowers = 24u; Stalk.FlowerAngle = 1.2f; Stalk.BudShare = 0.15f;
    Stalk.Flower = FormulateOpenFlower(6u, 0.0055f, 0.0036f, 0xE0DCB8u, 0xF0ECD4u, 0xE4DCB8u, 3u); Stalk.Flower.Petal.Rows = 4u; Stalk.Flower.Petal.Columns = 6u; Stalk.Flower.StyleLength = 0.0f;
    Plan.Root = FormulateFibrousRoot(0.80f, 24u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowBananaYucca(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 46u; Shape.CoreRadius = 0.072f; Shape.CoreHeight = 0.13f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.32f; Shape.YoungScale = 0.80f; Shape.FootWidth = 0.75f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.64f; Leaf.Width = 0.043f; Leaf.Thickness = 0.0055f; Leaf.FootWidth = 1.05f; Leaf.WidestPosition = 0.25f; Leaf.TipPower = 1.9f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0040f; Leaf.Bend = -0.20f; Leaf.Fold = 0.80f; Leaf.FoldTip = 0.95f; Leaf.Twist = 0.35f; Leaf.Rows = 20u; Leaf.Columns = 10u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB8C2A0u, 0x7E9A84u, 0x7A9480u); Leaf.MarginPigment = DecodePigment(0xA08C6Cu); Leaf.MarginShare = 0.6f; Leaf.ThreadCount = 7u; Leaf.Tooth = { .Length = 0.075f, .Radius = 0.00060f, .Hook = 3.6f, .HookOnset = 0.15f, .Sway = 0.4f, .Sides = 3u, .Segments = 6u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xC8BCA0u), .TipPigment = DecodePigment(0xDCD4C0u) }; Leaf.SpineLength = 0.014f; Leaf.SpinePigment = DecodePigment(0x5E4634u);
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.80f, .FootRadius = 0.021f, .TipRadius = 0.007f, .Rows = 46u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9A8478u), .TipPigment = DecodePigment(0xA88C84u) };
    Stalk.Bracts = 7u; Stalk.FlowerFrom = 0.32f; Stalk.Branches = 16u; Stalk.BranchLength = 0.17f; Stalk.BranchAngle = 0.95f; Stalk.Flowers = 6u; Stalk.FlowerAngle = 2.1f; Stalk.FruitShare = 0.40f; Stalk.BudShare = 0.15f; Stalk.Flower = FormulateBell(0.068f, 0.026f, 0xC89AA0u, 0xF0E8DCu, 0xDCC0C0u);
    // The fleshy pods that gave the plant its name
    Stalk.Fruit = { .Length = 0.125f, .Radius = 0.022f, .FootRatio = 0.45f, .TipRatio = 0.25f, .Curve = -0.35f, .Ribs = 6u, .RibDepth = 0.08f, .Rows = 16u, .Columns = 18u, .FootPigment = DecodePigment(0x8A9A5Au), .Pigment = DecodePigment(0x96A85Cu), .TipPigment = DecodePigment(0x9A9658u) };
    Plan.Offsets = 3u; Plan.OffsetScale = 0.55f; Plan.OffsetReach = 0.40f; Plan.Root = FormulateFibrousRoot(0.85f, 22u, 0x6E4A34u, 0xA87E58u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowJoshuaTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 170u; Shape.SkirtCount = 120u; Shape.SkirtPigment = DecodePigment(0x9C8866u); Shape.CoreRadius = 0.052f; Shape.CoreHeight = 0.52f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.55f; Shape.YoungScale = 0.65f; Shape.FootWidth = 0.50f; Shape.AnglePower = 0.8f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.255f; Leaf.Width = 0.0160f; Leaf.Thickness = 0.0030f; Leaf.FootWidth = 1.0f; Leaf.WidestPosition = 0.10f; Leaf.TipPower = 1.5f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0016f; Leaf.Fold = 0.55f; Leaf.FoldTip = 0.8f; Leaf.Rows = 9u; Leaf.Columns = 8u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xC4C49Au, 0x748C5Cu, 0x708658u); Leaf.MarginPigment = DecodePigment(0xC8C070u); Leaf.MarginShare = 0.6f; Leaf.SpineLength = 0.010f; Leaf.SpinePigment = DecodePigment(0x5A3E2Au);
    Plan.Trunk = { .Length = 1.35f, .FootRadius = 0.170f, .TipRadius = 0.105f, .Flare = 0.45f, .Wander = 0.35f, .Relief = 0.13f, .ReliefSize = 0.042f, .Rows = 110u, .Columns = 72u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x6E5A48u), .TipPigment = DecodePigment(0x84705Au), .CrackPigment = DecodePigment(0x2A2018u), .CrackShare = 0.75f };
    Plan.Forks = 3u; Plan.ForkAngle = 0.62f; Plan.ForkLift = 0.75f; Plan.ForkRatio = 0.62f; Plan.GirthRatio = 0.72f;
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.34f, .FootRadius = 0.013f, .TipRadius = 0.006f, .Rows = 34u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9CA468u), .TipPigment = DecodePigment(0xB0B478u) };
    Stalk.Bracts = 5u; Stalk.FlowerFrom = 0.18f; Stalk.Branches = 18u; Stalk.BranchLength = 0.085f; Stalk.BranchAngle = 0.9f; Stalk.Flowers = 9u; Stalk.FlowerAngle = 1.2f; Stalk.Flower = FormulateBell(0.034f, 0.017f, 0xD8DCA8u, 0xEAE8CCu, 0xD8D8A8u); Stalk.BudShare = 0.25f;
    Plan.Root = FormulateFibrousRoot(1.30f, 26u, 0x6E4A34u, 0xA87E58u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowSoaptreeYucca(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 230u; Shape.SkirtCount = 110u; Shape.SkirtPigment = DecodePigment(0xA8946Cu); Shape.CoreRadius = 0.070f; Shape.CoreHeight = 0.62f; Shape.InnerAngle = 0.05f; Shape.OuterAngle = 1.62f; Shape.YoungScale = 0.70f; Shape.FootWidth = 0.35f; Shape.AnglePower = 0.85f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.62f; Leaf.Width = 0.0110f; Leaf.Thickness = 0.0020f; Leaf.FootWidth = 1.1f; Leaf.WidestPosition = 0.12f; Leaf.TipPower = 2.2f; Leaf.TipExponent = 0.8f; Leaf.Bend = 0.16f; Leaf.Fold = 0.6f; Leaf.FoldTip = 0.9f; Leaf.Rows = 10u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xC8CCA4u, 0x8CA272u, 0x9AA878u); Leaf.MarginPigment = DecodePigment(0xE8E4D0u); Leaf.MarginShare = 0.85f; Leaf.ThreadCount = 3u; Leaf.Tooth = { .Length = 0.055f, .Radius = 0.00026f, .Hook = 3.2f, .HookOnset = 0.2f, .Sway = 0.45f, .Sides = 3u, .Segments = 5u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE8E4D4u), .TipPigment = DecodePigment(0xF0EEE4u) }; Leaf.SpineLength = 0.007f; Leaf.SpinePigment = DecodePigment(0x8A7048u);
    Plan.Trunk = { .Length = 1.10f, .FootRadius = 0.115f, .TipRadius = 0.095f, .Flare = 0.25f, .Wander = 0.25f, .Relief = 0.10f, .ReliefSize = 0.030f, .Rows = 80u, .Columns = 56u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x6A5846u), .TipPigment = DecodePigment(0x8C7858u), .CrackPigment = DecodePigment(0x2E241Au), .CrackShare = 0.65f };
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 1.75f, .FootRadius = 0.020f, .TipRadius = 0.006f, .Wander = 0.12f, .Rows = 64u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9CA874u), .TipPigment = DecodePigment(0xA8B47Cu) };
    Stalk.Bracts = 12u; Stalk.Bract.Length = 0.06f; Stalk.Bract.Width = 0.02f; Stalk.Bract.Pigment = DecodePigment(0xC8C0A0u); Stalk.FlowerFrom = 0.45f; Stalk.Branches = 26u; Stalk.BranchLength = 0.24f; Stalk.BranchAngle = 0.95f; Stalk.Flowers = 9u; Stalk.FlowerAngle = 1.95f; Stalk.Flower = FormulateBell(0.040f, 0.024f, 0xDCE0B8u, 0xF4F1E2u, 0xEDE8D2u); Stalk.BudShare = 0.25f;
    Plan.Root = FormulateFibrousRoot(1.20f, 22u, 0x5E4030u, 0x9E7652u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowBeakedYucca(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 240u; Shape.SkirtCount = 130u; Shape.SkirtPigment = DecodePigment(0xB4A27Cu); Shape.CoreRadius = 0.072f; Shape.CoreHeight = 0.58f; Shape.InnerAngle = 0.04f; Shape.OuterAngle = 2.15f; Shape.YoungScale = 0.88f; Shape.FootWidth = 0.34f; Shape.AnglePower = 0.92f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.52f; Leaf.Width = 0.0120f; Leaf.Thickness = 0.0018f; Leaf.FootWidth = 1.15f; Leaf.WidestPosition = 0.14f; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.9f; Leaf.Bend = 0.08f; Leaf.Fold = 0.35f; Leaf.FoldTip = 0.5f; Leaf.Rows = 10u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xCFD4BCu, 0x94B0ACu, 0x8CA8A4u); Leaf.MarginPigment = DecodePigment(0xD8CE9Au); Leaf.MarginShare = 0.7f; Leaf.SpineLength = 0.008f; Leaf.SpinePigment = DecodePigment(0x7A5E3Eu);
    Plan.Trunk = { .Length = 1.45f, .FootRadius = 0.125f, .TipRadius = 0.100f, .Flare = 0.22f, .Wander = 0.12f, .Relief = 0.09f, .ReliefSize = 0.028f, .Rows = 72u, .Columns = 52u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x74624Eu), .TipPigment = DecodePigment(0x9A886Cu), .CrackPigment = DecodePigment(0x362A1Eu) };
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.92f, .FootRadius = 0.020f, .TipRadius = 0.006f, .Rows = 48u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xA4B28Au), .TipPigment = DecodePigment(0xB8C094u) };
    Stalk.Bracts = 8u; Stalk.FlowerFrom = 0.28f; Stalk.Branches = 22u; Stalk.BranchLength = 0.22f; Stalk.BranchAngle = 0.92f; Stalk.Flowers = 9u; Stalk.FlowerAngle = 1.88f;
    Stalk.Flower = FormulateBell(0.038f, 0.022f, 0xE2E6C8u, 0xF8F6ECu, 0xF2EEE0u); Stalk.BudShare = 0.20f;
    Plan.Root = FormulateFibrousRoot(1.15f, 22u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowMojaveYucca(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 74u; Shape.SkirtCount = 60u; Shape.SkirtPigment = DecodePigment(0x9A8462u); Shape.CoreRadius = 0.062f; Shape.CoreHeight = 0.46f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.42f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.75f; Shape.AnglePower = 0.85f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.66f; Leaf.Width = 0.040f; Leaf.Thickness = 0.0058f; Leaf.FootWidth = 1.05f; Leaf.WidestPosition = 0.15f; Leaf.TipPower = 1.8f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0040f; Leaf.Bend = 0.06f; Leaf.Fold = 0.65f; Leaf.FoldTip = 0.95f; Leaf.Rows = 18u; Leaf.Columns = 10u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xC8C490u, 0x9AA860u, 0x96A45Cu); Leaf.MarginPigment = DecodePigment(0x9A6E48u); Leaf.MarginShare = 0.7f; Leaf.ThreadCount = 6u; Leaf.Tooth = { .Length = 0.080f, .Radius = 0.00042f, .Hook = 3.4f, .HookOnset = 0.2f, .Sway = 0.5f, .Sides = 3u, .Segments = 6u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xC0A880u), .TipPigment = DecodePigment(0xD8C8A8u) }; Leaf.SpineLength = 0.012f; Leaf.SpinePigment = DecodePigment(0x5E4430u);
    Plan.Trunk = FormulateTrunk(0.85f, 0.105f, 0.080f, 0x6A5644u, 0x86704Eu, 0x2A2018u, 0.12f, 0.035f, 66u, 52u); Plan.Trunk.Wander = 0.35f;
    Plan.Forks = 1u; Plan.ForkAngle = 0.52f; Plan.ForkLift = 0.9f; Plan.ForkRatio = 0.75f; Plan.GirthRatio = 0.60f;
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.62f, .FootRadius = 0.020f, .TipRadius = 0.007f, .Rows = 44u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xB8AC84u), .TipPigment = DecodePigment(0xC0B48Cu) };
    Stalk.Bracts = 6u; Stalk.FlowerFrom = 0.16f; Stalk.Branches = 26u; Stalk.BranchLength = 0.19f; Stalk.BranchAngle = 1.0f; Stalk.Flowers = 9u; Stalk.FlowerAngle = 1.9f; Stalk.BudShare = 0.2f; Stalk.Flower = FormulateBell(0.040f, 0.022f, 0xD8D0B0u, 0xF2EDDCu, 0xD8B8C4u);
    Plan.Root = FormulateFibrousRoot(1.10f, 24u, 0x6E4A34u, 0xA87E58u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateAgavoidRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 15u> Rules
    {{
        { "century_plant", GrowCenturyPlant },
        { "desert_agave", GrowDesertAgave },
        { "lechuguilla", GrowLechuguilla },
        { "parrys_agave", GrowParrysAgave },
        { "utah_agave", GrowUtahAgave },
        { "queen_victoria_agave", GrowQueenVictoriaAgave },
        { "desert_spoon", GrowDesertSpoon },
        { "our_lords_candle", GrowOurLordsCandle },
        { "bigelows_beargrass", GrowBigelowsBeargrass },
        { "sacahuista", GrowSacahuista },
        { "banana_yucca", GrowBananaYucca },
        { "joshua_tree", GrowJoshuaTree },
        { "soaptree_yucca", GrowSoaptreeYucca },
        { "beaked_yucca", GrowBeakedYucca },
        { "mojave_yucca", GrowMojaveYucca },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
