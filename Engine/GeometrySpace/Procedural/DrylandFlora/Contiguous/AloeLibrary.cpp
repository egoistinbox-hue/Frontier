/*============================================================================================================================================
                                                                ALOELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: aloes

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

void GrowSandpaperAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 17u; Shape.CoreRadius = 0.030f; Shape.CoreHeight = 0.070f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.25f; Shape.YoungScale = 0.70f; Shape.FootWidth = 0.95f; Shape.SkirtPigment = DecodePigment(0x8E8270u);
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.21f; Leaf.Width = 0.035f; Leaf.Thickness = 0.0100f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.15f; Leaf.TipPower = 1.4f; Leaf.TipExponent = 0.90f; Leaf.Keel = 0.0085f; Leaf.Bend = -0.95f; Leaf.Fold = 0.40f; Leaf.FoldTip = 0.3f; Leaf.Rows = 26u; Leaf.Columns = 16u; Leaf.Tissue = TissueCategory::Epidermis; Leaf.Ribbing = 0.00025f;
    PaintLeaf(Leaf, 0xB4B8A8u, 0xA4AAA0u, 0xA89C90u); Leaf.ToothCount = 13u; Leaf.Tooth = FormulateTooth(0.0030f, 0.0013f, 0x8E7A66u, 0x4E3A30u); Leaf.SpeckShare = 0.12f; Leaf.SpeckSize = 0.0020f; Leaf.SpeckPigment = DecodePigment(0xD0D2C6u);
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.62f, .FootRadius = 0.0075f, .TipRadius = 0.0036f, .Rise = 0.55f, .Pull = { 0.8f, 0.1f, 0.35f }, .Rows = 64u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8E8468u), .TipPigment = DecodePigment(0xA86A50u) };
    Stalk.Bracts = 6u; Stalk.FlowerFrom = 0.50f; Stalk.Flowers = 58u; Stalk.FlowerAngle = 1.9f; Stalk.BudShare = 0.35f; Stalk.Flower = FormulateTubeFlower(0.029f, 0.0036f, 0xC84A34u, 0xD87850u, 0.006f);
    Plan.Offsets = 6u; Plan.OffsetScale = 0.85f; Plan.OffsetReach = 0.23f; Plan.Root = FormulateFibrousRoot(0.45f, 16u, 0x9A7848u, 0xCCAC74u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowKraalAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 36u; Shape.CoreRadius = 0.045f; Shape.CoreHeight = 0.095f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 1.20f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.215f; Leaf.Width = 0.070f; Leaf.Thickness = 0.0085f; Leaf.FootWidth = 0.90f; Leaf.WidestPosition = 0.32f; Leaf.TipPower = 1.7f; Leaf.TipExponent = 0.85f; Leaf.Keel = 0.0100f; Leaf.Bend = -0.55f; Leaf.Fold = 0.65f; Leaf.FoldTip = 0.6f; Leaf.Rows = 24u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB4BEA4u, 0x97A896u, 0x9A9684u); Leaf.MarginPigment = DecodePigment(0x8E6A54u); Leaf.MarginShare = 0.6f; Leaf.ToothCount = 15u; Leaf.Tooth = FormulateTooth(0.0040f, 0.0017f, 0x9A6A4Cu, 0x5E3424u); Leaf.SpineLength = 0.006f; Leaf.SpinePigment = DecodePigment(0x5E3424u);
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.46f, .FootRadius = 0.0085f, .TipRadius = 0.0048f, .Rise = 1.05f, .Pull = { 1.0f, 0.15f, -0.05f }, .Rows = 60u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8A8A5Cu), .TipPigment = DecodePigment(0xB07050u) };
    Stalk.Bracts = 5u; Stalk.FlowerFrom = 0.36f; Stalk.Flowers = 120u; Stalk.FlowerAngle = 1.15f; Stalk.BudShare = 0.35f; Stalk.Flower = FormulateTubeFlower(0.031f, 0.0040f, 0xD8502Eu, 0xEDB85Au, 0.012f);
    Plan.Offsets = 5u; Plan.OffsetScale = 0.62f; Plan.OffsetReach = 0.24f; Plan.Root = FormulateFibrousRoot(0.45f, 18u, 0x9A7848u, 0xCCAC74u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowBitterAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 48u; Shape.SkirtCount = 46u; Shape.SkirtPigment = DecodePigment(0x8A6C4Cu); Shape.CoreRadius = 0.082f; Shape.CoreHeight = 0.52f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.48f; Shape.YoungScale = 0.65f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.74f; Leaf.Width = 0.125f; Leaf.Thickness = 0.015f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.12f; Leaf.TipPower = 1.35f; Leaf.TipExponent = 0.90f; Leaf.Keel = 0.013f; Leaf.Bend = -0.30f; Leaf.Fold = 0.75f; Leaf.FoldTip = 0.6f; Leaf.Rows = 34u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0x9CAE80u, 0x75906Cu, 0x947A60u); Leaf.MarginPigment = DecodePigment(0x9A5A40u); Leaf.MarginShare = 0.7f; Leaf.ToothCount = 24u; Leaf.Tooth = FormulateTooth(0.0062f, 0.0026f, 0xA85A3Cu, 0x6E2E1Cu);
    Plan.Trunk = { .Length = 1.25f, .FootRadius = 0.095f, .TipRadius = 0.080f, .Flare = 0.25f, .Wander = 0.10f, .Relief = 0.10f, .ReliefSize = 0.035f, .Rows = 70u, .Columns = 48u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x6A5440u), .TipPigment = DecodePigment(0x7E6448u), .CrackPigment = DecodePigment(0x2C2018u), .CrackShare = 0.6f };
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 1.12f, .FootRadius = 0.019f, .TipRadius = 0.0085f, .Rows = 60u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x7C7A50u), .TipPigment = DecodePigment(0xA86A40u) };
    Stalk.Bracts = 5u; Stalk.FlowerFrom = 0.34f; Stalk.Branches = 8u; Stalk.BranchLength = 0.74f; Stalk.BranchTaper = 0.85f; Stalk.BranchAngle = 1.25f; Stalk.BranchRise = 1.5f; Stalk.Flowers = 118u; Stalk.FlowerAngle = 1.35f; Stalk.BudShare = 0.25f; Stalk.Flower = FormulateTubeFlower(0.031f, 0.0040f, 0xD2461Eu, 0xE86A28u, 0.014f);
    Plan.Root = FormulateFibrousRoot(1.05f, 24u, 0x8A6A3Cu, 0xC8A468u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowHereroAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 32u; Shape.CoreRadius = 0.052f; Shape.CoreHeight = 0.12f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.32f; Shape.YoungScale = 0.66f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.36f; Leaf.Width = 0.072f; Leaf.Thickness = 0.0095f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.10f; Leaf.TipPower = 1.3f; Leaf.TipExponent = 0.92f; Leaf.Keel = 0.0090f; Leaf.Bend = -0.85f; Leaf.Fold = 0.70f; Leaf.FoldTip = 0.6f; Leaf.Rows = 28u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB0BCA2u, 0x90A498u, 0xA08A78u); Leaf.MarginPigment = DecodePigment(0x9A6A50u); Leaf.MarginShare = 0.6f; Leaf.ToothCount = 22u; Leaf.Tooth = FormulateTooth(0.0036f, 0.0016f, 0x9A5E44u, 0x5A2C20u); Leaf.VeinSpacing = 0.0035f;
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.72f, .FootRadius = 0.0095f, .TipRadius = 0.0045f, .Rows = 46u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8A8460u), .TipPigment = DecodePigment(0xA88058u) };
    Stalk.Bracts = 6u; Stalk.FlowerFrom = 0.48f; Stalk.Branches = 9u; Stalk.BranchLength = 0.32f; Stalk.BranchTaper = 0.45f; Stalk.BranchAngle = 0.95f; Stalk.BranchRise = 0.9f; Stalk.Flowers = 30u; Stalk.FlowerAngle = 1.9f; Stalk.Flower = FormulateTubeFlower(0.028f, 0.0038f, 0xD8582Cu, 0xE88438u, 0.004f);
    Plan.Root = FormulateFibrousRoot(0.60f, 20u, 0x9A7848u, 0xCCAC74u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowMountainAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 44u; Shape.SkirtCount = 54u; Shape.SkirtPigment = DecodePigment(0x7E6244u); Shape.CoreRadius = 0.090f; Shape.CoreHeight = 0.48f; Shape.InnerAngle = 0.14f; Shape.OuterAngle = 1.48f; Shape.YoungScale = 0.66f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.82f; Leaf.Width = 0.140f; Leaf.Thickness = 0.017f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.14f; Leaf.TipPower = 1.4f; Leaf.TipExponent = 0.88f; Leaf.Keel = 0.014f; Leaf.Bend = 0.25f; Leaf.Fold = 0.65f; Leaf.FoldTip = 0.55f; Leaf.Rows = 32u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0x9EAE8Eu, 0x7A927Cu, 0x8A7C6Au); Leaf.MarginPigment = DecodePigment(0x7A3A2Au); Leaf.MarginShare = 0.65f; Leaf.ToothCount = 26u; Leaf.Tooth = FormulateTooth(0.0068f, 0.0026f, 0x8A3E2Cu, 0x4A1E14u);
    Plan.Trunk = { .Length = 1.45f, .FootRadius = 0.105f, .TipRadius = 0.088f, .Flare = 0.25f, .Wander = 0.08f, .Relief = 0.10f, .ReliefSize = 0.036f, .Rows = 68u, .Columns = 48u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x64503Eu), .TipPigment = DecodePigment(0x7A6048u), .CrackPigment = DecodePigment(0x2A1E16u) };
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.78f, .FootRadius = 0.016f, .TipRadius = 0.008f, .Rows = 48u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x7C8454u), .TipPigment = DecodePigment(0xB87C38u) };
    Stalk.Bracts = 5u; Stalk.FlowerFrom = 0.38f; Stalk.Branches = 12u; Stalk.BranchLength = 0.42f; Stalk.BranchTaper = 0.80f; Stalk.BranchAngle = 1.45f; Stalk.BranchRise = 0.15f; Stalk.Flowers = 64u; Stalk.FlowerAngle = 0.65f; Stalk.BudShare = 0.20f;
    Stalk.Flower = FormulateTubeFlower(0.030f, 0.0038f, 0xE27C22u, 0xF0A828u, 0.014f);
    Plan.Root = FormulateFibrousRoot(1.10f, 24u, 0x8A6A3Cu, 0xC8A468u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowCapeSpeckledAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 38u; Shape.SkirtCount = 14u; Shape.SkirtPigment = DecodePigment(0x9A7250u); Shape.CoreRadius = 0.052f; Shape.CoreHeight = 0.17f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.30f; Shape.YoungScale = 0.66f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.37f; Leaf.Width = 0.068f; Leaf.Thickness = 0.0095f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.12f; Leaf.TipPower = 1.35f; Leaf.TipExponent = 0.92f; Leaf.Keel = 0.0080f; Leaf.Bend = -0.55f; Leaf.Fold = 0.65f; Leaf.FoldTip = 0.5f; Leaf.Rows = 34u; Leaf.Columns = 22u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0x9AA878u, 0x8A7E5Cu, 0xA06A4Cu); Leaf.MarginPigment = DecodePigment(0xA0503Au); Leaf.MarginShare = 0.7f; Leaf.ToothCount = 20u; Leaf.Tooth = FormulateTooth(0.0040f, 0.0017f, 0xB05A3Cu, 0x7A3222u); Leaf.SpeckShare = 0.17f; Leaf.SpeckSize = 0.0045f; Leaf.SpeckPigment = DecodePigment(0xE4E2CCu);
    Plan.Stalks = 3u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    // Buds red, open flowers yellow
    Stalk.Axis = { .Length = 0.78f, .FootRadius = 0.0100f, .TipRadius = 0.0052f, .Rows = 80u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8A7A5Cu), .TipPigment = DecodePigment(0xB05A3Cu) };
    Stalk.Bracts = 6u; Stalk.FlowerFrom = 0.58f; Stalk.Flowers = 110u; Stalk.FlowerAngle = 1.95f; Stalk.BudShare = 0.50f; Stalk.Flower = FormulateTubeFlower(0.027f, 0.0037f, 0xE0A030u, 0xE4582Au, 0.007f);
    Plan.Root = FormulateFibrousRoot(0.55f, 20u, 0x9A7848u, 0xCCAC74u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowFezAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 34u; Shape.CoreRadius = 0.042f; Shape.CoreHeight = 0.095f; Shape.InnerAngle = 0.08f; Shape.OuterAngle = 1.15f; Shape.YoungScale = 0.72f; Shape.FootWidth = 0.95f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.22f; Leaf.Width = 0.066f; Leaf.Thickness = 0.011f; Leaf.FootWidth = 0.92f; Leaf.WidestPosition = 0.25f; Leaf.TipPower = 1.6f; Leaf.TipExponent = 0.85f; Leaf.Keel = 0.010f; Leaf.Bend = -1.25f; Leaf.BendOnset = 0.85f; Leaf.Fold = 0.68f; Leaf.FoldTip = 0.55f; Leaf.Rows = 24u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xA8B8A2u, 0x7E988Cu, 0x8E7A70u); Leaf.ToothCount = 14u; Leaf.Tooth = FormulateTooth(0.0042f, 0.0016f, 0xD8CEB8u, 0x6A3A28u); Leaf.SpineLength = 0.008f; Leaf.SpinePigment = DecodePigment(0x5E3224u);
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.38f, .FootRadius = 0.0095f, .TipRadius = 0.0055f, .Rows = 54u, .Columns = 14u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x7C845Au), .TipPigment = DecodePigment(0xAC5038u) };
    Stalk.Bracts = 6u; Stalk.FlowerFrom = 0.34f; Stalk.Flowers = 110u; Stalk.FlowerAngle = 1.35f; Stalk.BudShare = 0.35f;
    Stalk.Flower = FormulateTubeFlower(0.028f, 0.0038f, 0xE8D88Cu, 0xC83424u, 0.014f); Stalk.Flower.Stamen.FootPigment = Stalk.Flower.Stamen.TipPigment = DecodePigment(0x5A2044u);
    Plan.Root = FormulateFibrousRoot(0.42f, 18u, 0x9A7848u, 0xCCAC74u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowCoralAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 22u; Shape.CoreRadius = 0.048f; Shape.CoreHeight = 0.095f; Shape.InnerAngle = 0.14f; Shape.OuterAngle = 1.25f; Shape.YoungScale = 0.65f; Shape.FootWidth = 0.96f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.34f; Leaf.Width = 0.115f; Leaf.Thickness = 0.011f; Leaf.FootWidth = 0.88f; Leaf.WidestPosition = 0.36f; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.72f; Leaf.Keel = 0.006f; Leaf.Bend = 0.20f; Leaf.Fold = 0.38f; Leaf.FoldTip = 0.25f; Leaf.VeinSpacing = 0.0042f; Leaf.Rows = 24u; Leaf.Columns = 16u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB4C2BCu, 0x9CB2B0u, 0xA8B0A8u); Leaf.MarginPigment = DecodePigment(0xE08A7Cu); Leaf.MarginShare = 0.95f; Leaf.ToothCount = 0u;
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.68f, .FootRadius = 0.0090f, .TipRadius = 0.0042f, .Rows = 44u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8C9478u), .TipPigment = DecodePigment(0xC06A5Au) };
    Stalk.Bracts = 5u; Stalk.FlowerFrom = 0.52f; Stalk.Branches = 9u; Stalk.BranchLength = 0.24f; Stalk.BranchTaper = 0.50f; Stalk.BranchAngle = 0.95f; Stalk.BranchRise = 0.85f; Stalk.Flowers = 26u; Stalk.FlowerAngle = 1.85f;
    Stalk.Flower = FormulateTubeFlower(0.027f, 0.0038f, 0xE6644Eu, 0xEE826Au, 0.004f);
    Plan.Offsets = 2u; Plan.OffsetScale = 0.55f; Plan.OffsetReach = 0.24f; Plan.Root = FormulateFibrousRoot(0.48f, 18u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowTrueAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 19u; Shape.CoreRadius = 0.042f; Shape.CoreHeight = 0.085f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 0.92f; Shape.YoungScale = 0.62f; Shape.FootWidth = 0.98f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.47f; Leaf.Width = 0.068f; Leaf.Thickness = 0.0135f; Leaf.FootWidth = 0.98f; Leaf.WidestPosition = 0.10f; Leaf.TipPower = 1.35f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0110f; Leaf.Bend = -0.22f; Leaf.Fold = 0.70f; Leaf.FoldTip = 0.5f; Leaf.Rows = 30u; Leaf.Columns = 16u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB2C496u, 0x85A27Au, 0x9A9270u); Leaf.MarginPigment = DecodePigment(0xCFC6A0u); Leaf.MarginShare = 0.5f; Leaf.ToothCount = 22u; Leaf.Tooth = FormulateTooth(0.0026f, 0.0013f, 0xDCD4B4u, 0xC8A878u); Leaf.SpeckShare = 0.10f; Leaf.SpeckSize = 0.006f; Leaf.SpeckPigment = DecodePigment(0xC4D0B0u);
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.88f, .FootRadius = 0.0078f, .TipRadius = 0.0042f, .Rows = 70u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x88965Au), .TipPigment = DecodePigment(0x9CA45Cu) };
    Stalk.Bracts = 9u; Stalk.FlowerFrom = 0.66f; Stalk.Flowers = 82u; Stalk.FlowerAngle = 2.05f; Stalk.BudShare = 0.28f; Stalk.Flower = FormulateTubeFlower(0.029f, 0.0040f, 0xE8C83Cu, 0xE4C848u, 0.006f);
    Plan.Offsets = 5u; Plan.OffsetScale = 0.46f; Plan.OffsetReach = 0.19f; Plan.Root = FormulateFibrousRoot(0.42f, 18u, 0xB08C48u, 0xD8BC78u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowQuiverTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 19u; Shape.CoreRadius = 0.030f; Shape.CoreHeight = 0.060f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.28f; Shape.YoungScale = 0.62f; Shape.FootWidth = 0.95f; Shape.SkirtPigment = DecodePigment(0xB49A70u);
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.27f; Leaf.Width = 0.034f; Leaf.Thickness = 0.0075f; Leaf.FootWidth = 1.0f; Leaf.WidestPosition = 0.08f; Leaf.TipPower = 1.4f; Leaf.TipExponent = 0.95f; Leaf.Keel = 0.0065f; Leaf.Bend = -0.45f; Leaf.Fold = 0.55f; Leaf.FoldTip = 0.4f; Leaf.Rows = 16u; Leaf.Columns = 12u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xAEBE9Au, 0x88A08Cu, 0x8E9C80u); Leaf.MarginPigment = DecodePigment(0xC2A45Au); Leaf.MarginShare = 0.6f; Leaf.ToothCount = 14u; Leaf.Tooth = FormulateTooth(0.0016f, 0.0009f, 0xC8A860u, 0xA87E40u); Leaf.Tooth.Segments = 2u;
    Plan.Trunk = { .Length = 1.35f, .FootRadius = 0.265f, .TipRadius = 0.105f, .Taper = 0.65f, .Flare = 0.30f, .Wander = 0.12f, .Relief = 0.030f, .ReliefSize = 0.110f, .Rows = 80u, .Columns = 64u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0xB89C74u), .TipPigment = DecodePigment(0xD8C49Au), .CrackPigment = DecodePigment(0x8A6238u), .CrackShare = 0.55f };
    Plan.Forks = 4u; Plan.ForkAngle = 0.50f; Plan.ForkRatio = 0.60f; Plan.GirthRatio = 0.70f;
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.26f, .FootRadius = 0.0075f, .TipRadius = 0.0040f, .Rows = 26u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8E9A60u), .TipPigment = DecodePigment(0xB0B060u) };
    Stalk.Bracts = 4u; Stalk.FlowerFrom = 0.42f; Stalk.Branches = 4u; Stalk.BranchLength = 0.13f; Stalk.BranchAngle = 0.75f; Stalk.Flowers = 14u; Stalk.FlowerAngle = 1.0f; Stalk.Flower = FormulateTubeFlower(0.024f, 0.0052f, 0xE0C040u, 0xF0D040u, 0.014f);
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 1.0f, .TapTip = 0.20f, .LateralCount = 18u, .LateralLength = 1.3f, .LateralRadius = 0.13f, .LateralDip = 0.22f, .BranchCount = 5u, .Pigment = DecodePigment(0x8A6C4Cu), .TipPigment = DecodePigment(0xC0A074u) };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowGiantQuiverTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 22u; Shape.CoreRadius = 0.050f; Shape.CoreHeight = 0.095f; Shape.InnerAngle = 0.12f; Shape.OuterAngle = 1.42f; Shape.YoungScale = 0.62f; Shape.FootWidth = 0.95f; Shape.SkirtPigment = DecodePigment(0xB49A70u);
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.46f; Leaf.Width = 0.082f; Leaf.Thickness = 0.0095f; Leaf.FootWidth = 1.0f; Leaf.WidestPosition = 0.10f; Leaf.TipPower = 1.35f; Leaf.TipExponent = 0.92f; Leaf.Keel = 0.0080f; Leaf.Bend = 0.35f; Leaf.Fold = 0.60f; Leaf.FoldTip = 0.5f; Leaf.Rows = 24u; Leaf.Columns = 12u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xB4C0A0u, 0x93A690u, 0x98A286u); Leaf.MarginPigment = DecodePigment(0xCFC8A8u); Leaf.MarginShare = 0.6f; Leaf.ToothCount = 18u; Leaf.Tooth = FormulateTooth(0.0028f, 0.0013f, 0xD8D0B0u, 0xC0A880u); Leaf.Tooth.Segments = 2u;
    Plan.Trunk = FormulateTrunk(2.15f, 0.300f, 0.130f, 0xC8B48Cu, 0xDCCCA4u, 0x8E6C44u, 0.030f, 0.120f, 110u, 64u); Plan.Trunk.Taper = 0.75f; Plan.Trunk.Wander = 0.10f; Plan.Trunk.CrackShare = 0.5f;
    Plan.Forks = 3u; Plan.ForkAngle = 0.46f; Plan.ForkLift = 1.1f; Plan.ForkRatio = 0.52f; Plan.GirthRatio = 0.56f;
    Plan.Stalks = 2u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.40f, .FootRadius = 0.0110f, .TipRadius = 0.0050f, .Rise = 2.4f, .Pull = { 0.85f, 0.35f, -0.35f }, .Rows = 34u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8E9A60u), .TipPigment = DecodePigment(0xB0B060u) };
    Stalk.Bracts = 3u; Stalk.FlowerFrom = 0.35f; Stalk.Branches = 7u; Stalk.BranchLength = 0.18f; Stalk.BranchAngle = 0.8f; Stalk.Flowers = 20u; Stalk.FlowerAngle = 1.2f; Stalk.Flower = FormulateTubeFlower(0.032f, 0.0055f, 0xE0BC3Cu, 0xEFCB40u, 0.010f);
    Plan.Root = { .TapLength = 0.65f, .TapSpread = 1.0f, .TapTip = 0.20f, .LateralCount = 18u, .LateralLength = 1.5f, .LateralRadius = 0.13f, .LateralDip = 0.22f, .BranchCount = 5u, .Pigment = DecodePigment(0x8A6C4Cu), .TipPigment = DecodePigment(0xC0A074u) };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowPartridgeAloe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 21u; Shape.CoreRadius = 0.020f; Shape.CoreHeight = 0.095f; Shape.InnerAngle = 0.14f; Shape.OuterAngle = 1.05f; Shape.YoungScale = 0.55f; Shape.FootWidth = 0.98f; Shape.Divergence = 2.150f; Shape.Jitter = 0.03f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.118f; Leaf.Width = 0.050f; Leaf.Thickness = 0.0048f; Leaf.FootWidth = 0.95f; Leaf.WidestPosition = 0.18f; Leaf.TipPower = 1.45f; Leaf.TipExponent = 0.85f; Leaf.Keel = 0.0075f; Leaf.Bend = 0.10f; Leaf.Fold = 1.05f; Leaf.FoldTip = 0.9f; Leaf.Rows = 34u; Leaf.Columns = 28u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0x6E8A50u, 0x4C6C3Eu, 0x5A6A3Eu); Leaf.MarginPigment = DecodePigment(0xECE9DCu); Leaf.MarginShare = 1.0f; Leaf.SpeckShare = 0.15f; Leaf.SpeckSize = 0.0042f; Leaf.SpeckPigment = DecodePigment(0xD8DCC8u); Leaf.SpineLength = 0.0028f; Leaf.SpinePigment = DecodePigment(0xC8B898u);
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.30f, .FootRadius = 0.0034f, .TipRadius = 0.0020f, .Rows = 46u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x9A7A64u), .TipPigment = DecodePigment(0xB8806Cu) };
    Stalk.Bracts = 6u; Stalk.Bract.Length = 0.014f; Stalk.Bract.Width = 0.006f; Stalk.FlowerFrom = 0.58f; Stalk.Flowers = 24u; Stalk.FlowerAngle = 1.75f; Stalk.Flower = FormulateTubeFlower(0.036f, 0.0040f, 0xE07A6Au, 0xE8A08Au, 0.003f);
    Plan.Offsets = 4u; Plan.OffsetScale = 0.55f; Plan.OffsetReach = 0.10f; Plan.Root = FormulateFibrousRoot(0.20f, 16u, 0xA88858u, 0xD0B484u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateAloeRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 12u> Rules
    {{
        { "sandpaper_aloe", GrowSandpaperAloe },
        { "kraal_aloe", GrowKraalAloe },
        { "bitter_aloe", GrowBitterAloe },
        { "herero_aloe", GrowHereroAloe },
        { "mountain_aloe", GrowMountainAloe },
        { "cape_speckled_aloe", GrowCapeSpeckledAloe },
        { "fez_aloe", GrowFezAloe },
        { "coral_aloe", GrowCoralAloe },
        { "true_aloe", GrowTrueAloe },
        { "quiver_tree", GrowQuiverTree },
        { "giant_quiver_tree", GrowGiantQuiverTree },
        { "partridge_aloe", GrowPartridgeAloe },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
