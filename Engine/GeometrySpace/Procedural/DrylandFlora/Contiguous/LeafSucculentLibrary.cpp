/*============================================================================================================================================
                                                            LEAFSUCCULENTLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: leaf succulents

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

void GrowMarbleButtons(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    StonePlan Plan {};
    Plan.Heads = 11u; Plan.Radius = 0.0145f; Plan.Height = 0.024f; Plan.StandRadius = 0.046f;
    Plan.FlankPigment = DecodePigment(0xB8C6ACu); Plan.FacePigment = DecodePigment(0xBACAB0u); Plan.WindowPigment = DecodePigment(0xAEBE9Eu); Plan.WindowShare = 0.12f; Plan.Flowers = 4u;
    Plan.Flower = FormulateMesembFlower(0.0095f, 0.0038f, 20u, 2u, 0.0135f, 0.0019f, 0xF6E68Cu, 0xF4B834u, 0xEA942Cu);
    Plan.Root = { .TapLength = 0.085f, .TapSpread = 0.8f, .TapTip = 0.05f, .LateralCount = 14u, .LateralLength = 0.07f, .LateralRadius = 0.045f, .LateralDip = 0.55f, .BranchCount = 3u };
    GrowLivingStone(Skin, Settings, Plan, Random);
}

void GrowPigsEar(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 6u; Plan.StandRadius = 0.050f; Plan.Splay = 0.72f;
    Plan.Tiers = { { .Axis = { .Length = 0.18f, .FootRadius = 0.0125f, .TipRadius = 0.0098f, .Wander = 0.5f, .Rise = 0.7f, .Relief = 0.03f, .ReliefSize = 0.01f, .Rows = 20u, .Columns = 16u, .FootPigment = DecodePigment(0x8A7A62u), .TipPigment = DecodePigment(0x9CA088u) }, .Branches = 3u, .Angle = 0.75f, .From = 0.45f, .To = 0.95f, .Falloff = 0.8f },
                   { .Axis = { .Length = 0.105f, .FootRadius = 0.0095f, .TipRadius = 0.0052f, .Wander = 0.3f, .Rise = 0.9f, .Rows = 18u, .Columns = 14u, .FootPigment = DecodePigment(0x9CA088u), .TipPigment = DecodePigment(0xB0B8A0u) } } };
    Plan.Foliage.Leaf = { .Length = 0.082f, .Width = 0.046f, .Thickness = 0.0080f, .FootWidth = 0.24f, .WidestPosition = 0.70f, .TipPower = 2.6f, .TipExponent = 0.5f, .Keel = 0.0020f, .Bend = -0.30f, .Fold = 0.30f, .FoldTip = 0.35f, .Rows = 14u, .Columns = 16u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xB4C0A8u), .Pigment = DecodePigment(0xB0C0B0u), .TipPigment = DecodePigment(0xB4BCACu), .MarginPigment = DecodePigment(0xA8383Cu), .MarginShare = 1.0f, .Variation = 0.05f };
    Plan.Foliage.PerSite = 2u; Plan.Foliage.Sites = 5u; Plan.Foliage.From = 0.10f; Plan.Foliage.Angle = 0.85f; Plan.FoliageFrom = 1u;
    Plan.Flower = FormulateTubeFlower(0.024f, 0.0062f, 0xD86A4Au, 0xD85A40u, 0.004f, 5u); Plan.Flower.Petal.Length = 0.017f; Plan.Flower.Petal.Bend = 1.9f; Plan.Flower.Opening = 0.5f; Plan.FlowerShare = 0.5f; Plan.Umbel = 9u; Plan.Pedicel = 0.050f; Plan.PedicelRadius = 0.0013f; Plan.PedicelPigment = DecodePigment(0xB07060u);
    Plan.Root = FormulateFibrousRoot(0.30f, 16u);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowHardyIcePlant(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 12u; Plan.StandRadius = 0.022f; Plan.Splay = 1.38f; Plan.Ground = 1.0f;
    Plan.Tiers = { { .Axis = { .Length = 0.24f, .FootRadius = 0.0026f, .TipRadius = 0.0016f, .Wander = 0.9f, .Rows = 24u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x98846Eu), .TipPigment = DecodePigment(0x7E9C6Au) }, .Branches = 4u, .Angle = 0.85f, .From = 0.20f, .To = 0.92f, .Falloff = 0.75f },
                   { .Axis = { .Length = 0.085f, .FootRadius = 0.0015f, .TipRadius = 0.0012f, .Wander = 0.5f, .Rise = 1.1f, .Rows = 14u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x7E9C6Au), .TipPigment = DecodePigment(0x88A870u) }, .Branches = 0u } };
    Plan.Foliage.Leaf = { .Length = 0.032f, .Width = 0.0052f, .Thickness = 0.0040f, .FootWidth = 0.75f, .WidestPosition = 0.45f, .TipPower = 1.8f, .TipExponent = 0.8f, .Keel = 0.0022f, .Bend = -0.18f, .Fold = 0.45f, .Rows = 8u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8EAE72u), .Pigment = DecodePigment(0x6C9854u), .TipPigment = DecodePigment(0x78A05Cu) };
    Plan.Foliage.PerSite = 2u; Plan.Foliage.Sites = 6u; Plan.Foliage.From = 0.12f; Plan.Foliage.Angle = 0.85f; Plan.FoliageFrom = 0u;
    Plan.Flower = FormulateMesembFlower(0.0085f, 0.0052f, 26u, 2u, 0.019f, 0.0022f, 0xF6E4EEu, 0xD2288Au, 0xDE389Au);
    Plan.FlowerShare = 0.88f; Plan.Umbel = 1u; Plan.Pedicel = 0.014f; Plan.PedicelRadius = 0.0010f; Plan.PedicelPigment = DecodePigment(0x7E9C6Au);
    Plan.Root = FormulateFibrousRoot(0.18f, 14u);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowChalkDudleya(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 52u; Shape.SkirtCount = 14u; Shape.SkirtPigment = DecodePigment(0xC4A48Cu); Shape.CoreRadius = 0.034f; Shape.CoreHeight = 0.080f; Shape.InnerAngle = 0.16f; Shape.OuterAngle = 1.45f; Shape.YoungScale = 0.42f; Shape.FootWidth = 0.92f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.155f; Leaf.Width = 0.064f; Leaf.Thickness = 0.0046f; Leaf.FootWidth = 0.62f; Leaf.WidestPosition = 0.68f; Leaf.TipPower = 2.8f; Leaf.TipExponent = 0.62f; Leaf.Bend = -0.25f; Leaf.Fold = 0.30f; Leaf.FoldTip = 0.40f; Leaf.Rows = 16u; Leaf.Columns = 14u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xD8DCD0u, 0xD0D8D0u, 0xDCD2C8u); Leaf.Variation = 0.05f; Shape.YoungPigment = DecodePigment(0xC4D2C4u);
    Plan.Stalks = 2u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.56f, .FootRadius = 0.0058f, .TipRadius = 0.0034f, .Wander = 0.35f, .Rows = 40u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xCDB8B0u), .TipPigment = DecodePigment(0xD8C8C0u) };
    Stalk.Bracts = 18u; Stalk.Bract = { .Length = 0.024f, .Width = 0.018f, .Thickness = 0.0014f, .FootWidth = 0.8f, .WidestPosition = 0.3f, .Fold = 0.4f, .Rows = 6u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xD8DCD0u), .Pigment = DecodePigment(0xCED4CAu), .TipPigment = DecodePigment(0xD8C4BCu) };
    Stalk.FlowerFrom = 0.68f; Stalk.Branches = 5u; Stalk.BranchLength = 0.21f; Stalk.BranchAngle = 0.95f; Stalk.Flowers = 15u; Stalk.FlowerAngle = 1.6f; Stalk.Flower = FormulateTubeFlower(0.0140f, 0.0032f, 0xC87A6Eu, 0xD0483Eu, 0.0f, 5u);
    Plan.Root = FormulateFibrousRoot(0.30f, 18u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowTigerJaws(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 12u; Shape.CoreRadius = 0.014f; Shape.CoreHeight = 0.042f; Shape.InnerAngle = 0.18f; Shape.OuterAngle = 1.05f; Shape.YoungScale = 0.65f; Shape.FootWidth = 0.95f; Shape.Divergence = 1.5708f; Shape.Jitter = 0.04f;
    BladeShape& Jaw = Shape.Leaf;
    Jaw.Length = 0.046f; Jaw.Width = 0.024f; Jaw.Thickness = 0.0065f; Jaw.FootWidth = 0.85f; Jaw.WidestPosition = 0.45f; Jaw.TipPower = 1.6f; Jaw.TipExponent = 0.80f; Jaw.Keel = 0.0075f; Jaw.Bend = -0.18f; Jaw.Fold = 0.78f; Jaw.FoldTip = 0.65f; Jaw.Rows = 18u; Jaw.Columns = 14u; Jaw.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Jaw, 0x6E8654u, 0x46663Cu, 0x5A5842u); Jaw.MarginPigment = DecodePigment(0xE4E2D6u); Jaw.MarginShare = 0.82f; Jaw.SpeckShare = 0.18f; Jaw.SpeckSize = 0.0018f; Jaw.SpeckPigment = DecodePigment(0xD8DCCCu);
    Jaw.ToothCount = 6u; Jaw.ToothRake = -0.65f;
    Jaw.Tooth = { .Length = 0.0085f, .LengthSpread = 0.15f, .Radius = 0.00075f, .Hook = 0.65f, .HookOnset = 0.35f, .Sway = 0.10f, .Sides = 4u, .Segments = 3u, .FootPigment = DecodePigment(0xECE8DCu), .TipPigment = DecodePigment(0xFAF8F2u) };
    Plan.Stalks = 2u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.036f, .FootRadius = 0.0032f, .TipRadius = 0.0028f, .Rows = 10u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x6E8654u), .TipPigment = DecodePigment(0x7E925Cu) };
    Stalk.Bracts = 0u; Stalk.FlowerFrom = 0.65f; Stalk.Flowers = 1u; Stalk.FlowerAngle = 0.15f; Stalk.BudShare = 0.0f;
    Stalk.Flower = FormulateMesembFlower(0.011f, 0.0065f, 30u, 3u, 0.025f, 0.0022f, 0xEEAA1Cu, 0xF8D224u, 0xFCE446u);
    Plan.Offsets = 3u; Plan.OffsetScale = 0.78f; Plan.OffsetReach = 0.055f; Plan.Root = FormulateFibrousRoot(0.12f, 16u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowBabyToes(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.045f; Plan.CrownHeight = 0.008f; Plan.Blades = 58u; Plan.InnerAngle = 0.04f; Plan.OuterAngle = 0.42f; Plan.DeadShare = 0.0f;
    BladeShape& Toe = Plan.Blade;
    Toe.Length = 0.034f; Toe.Width = 0.0095f; Toe.Thickness = 0.0090f; Toe.FootWidth = 0.48f; Toe.WidestPosition = 0.88f; Toe.TipPower = 2.6f; Toe.TipExponent = 0.45f; Toe.Bend = -0.06f; Toe.Rows = 12u; Toe.Columns = 14u; Toe.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Toe, 0xC8CCA8u, 0x8CA676u, 0x98B282u); Toe.WindowShare = 0.92f; Toe.WindowPigment = DecodePigment(0x3E5A38u); Toe.RibPigment = DecodePigment(0x98B486u); Toe.RibShare = 0.55f; Toe.Variation = 0.08f;
    Plan.Culms = 4u; Plan.Culm = { .Length = 0.046f, .FootRadius = 0.0018f, .TipRadius = 0.0014f, .Wander = 0.12f, .Rows = 10u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x98AE7Eu), .TipPigment = DecodePigment(0x98AE7Eu) };
    Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Flower; Plan.BudShare = 0.20f;
    Plan.Flower = FormulateMesembFlower(0.0095f, 0.0046f, 24u, 2u, 0.020f, 0.0022f, 0xF4F0D8u, 0xFAF8F2u, 0xF6EEA8u);
    Plan.Root = FormulateFibrousRoot(0.095f, 16u, 0x9C8462u, 0xCBB694u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowHorsesTeeth(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 11u; Shape.CoreRadius = 0.012f; Shape.CoreHeight = 0.016f; Shape.InnerAngle = 0.04f; Shape.OuterAngle = 0.42f; Shape.YoungScale = 0.88f; Shape.FootWidth = 0.92f; Shape.Divergence = π; Shape.Jitter = 0.02f;
    BladeShape& Block = Shape.Leaf;
    Block.Length = 0.024f; Block.Width = 0.020f; Block.Thickness = 0.0072f; Block.FootWidth = 0.88f; Block.WidestPosition = 0.80f; Block.TipPower = 3.0f; Block.TipExponent = 0.4f; Block.Bend = 0.04f; Block.Rows = 12u; Block.Columns = 16u; Block.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Block, 0x8E846Eu, 0x565C48u, 0x4E5442u); Block.WindowShare = 0.96f; Block.WindowPigment = DecodePigment(0x2E3C2Au); Block.RibPigment = DecodePigment(0xAEBA9Cu); Block.RibShare = 0.85f; Block.Variation = 0.10f;
    Plan.Stalks = 1u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.16f, .FootRadius = 0.0014f, .TipRadius = 0.0008f, .Wander = 0.15f, .Rows = 32u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x6E7058u), .TipPigment = DecodePigment(0x888A6Cu) };
    Stalk.Bracts = 4u; Stalk.Bract.Length = 0.005f; Stalk.Bract.Width = 0.0025f; Stalk.FlowerFrom = 0.58f; Stalk.Flowers = 9u; Stalk.FlowerAngle = 1.15f;
    Stalk.Flower = FormulateTubeFlower(0.011f, 0.0020f, 0xC8CCB8u, 0xF2F0E8u, 0.0f); Stalk.Flower.Petal.RibPigment = DecodePigment(0x6E845Au); Stalk.Flower.Petal.RibShare = 0.7f;
    Plan.Offsets = 2u; Plan.OffsetScale = 0.75f; Plan.OffsetReach = 0.045f; Plan.Root = FormulateFibrousRoot(0.11f, 12u, 0x9C8462u, 0xCBB694u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowLithops(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    StonePlan Plan {};
    Plan.Heads = 7u; Plan.Radius = 0.0175f; Plan.Height = 0.030f; Plan.StandRadius = 0.040f; Plan.FlankPigment = DecodePigment(0xB9A88Cu); Plan.FacePigment = DecodePigment(0xBDA184u); Plan.WindowPigment = DecodePigment(0x8A5C44u); Plan.WindowShare = 0.52f; Plan.Flowers = 3u;
    FlowerShape& Flower = Plan.Flower;
    Flower.TubeLength = 0.0110f; Flower.TubeRadius = 0.0026f; Flower.ThroatRadius = 0.0050f; Flower.TubePigment = DecodePigment(0x9AA070u); Flower.ThroatPigment = DecodePigment(0xE8D880u); Flower.Petals = 22u; Flower.Whorls = 3u; Flower.Opening = 1.38f; Flower.OpeningStep = 0.17f; Flower.InnerScale = 0.90f;
    Flower.Petal = { .Length = 0.0170f, .Width = 0.0023f, .Thickness = 0.00025f, .FootWidth = 0.55f, .WidestPosition = 0.7f, .TipPower = 3.0f, .TipExponent = 0.5f, .Bend = 0.25f, .Rows = 7u, .Columns = 6u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0xF0EED8u), .Pigment = DecodePigment(0xF8F6F0u), .TipPigment = DecodePigment(0xF4F0EAu) };
    Flower.Stamens = 60u; Flower.StamenSpread = 0.5f; Flower.Stamen = { .Length = 0.0060f, .Radius = 0.00010f, .KnobRadius = 0.00028f, .KnobLength = 0.0008f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF4EEC8u), .TipPigment = DecodePigment(0xF0E090u), .KnobPigment = DecodePigment(0xE8C038u) };
    Plan.Root = { .TapLength = 0.10f, .TapSpread = 0.8f, .TapTip = 0.05f, .LateralCount = 14u, .LateralLength = 0.075f, .LateralRadius = 0.045f, .LateralDip = 0.6f, .BranchCount = 4u };
    GrowLivingStone(Skin, Settings, Plan, Random);
}

void GrowSplitRock(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    StonePlan Plan {};
    Plan.Heads = 3u; Plan.Radius = 0.034f; Plan.Height = 0.052f; Plan.StandRadius = 0.048f;
    Plan.FlankPigment = DecodePigment(0x98A294u); Plan.FacePigment = DecodePigment(0x8E9C8Eu); Plan.WindowPigment = DecodePigment(0x5E6A60u); Plan.WindowShare = 0.28f; Plan.Flowers = 2u;
    Plan.Flower = FormulateMesembFlower(0.014f, 0.0075f, 26u, 3u, 0.028f, 0.0028f, 0xF8EEC0u, 0xF29A3Au, 0xEC7A48u);
    Plan.Root = { .TapLength = 0.13f, .TapSpread = 0.85f, .TapTip = 0.06f, .LateralCount = 14u, .LateralLength = 0.11f, .LateralRadius = 0.05f, .LateralDip = 0.55f, .BranchCount = 4u };
    GrowLivingStone(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateLeafSucculentRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 10u> Rules
    {{
        { "marble_buttons", GrowMarbleButtons },
        { "pigs_ear", GrowPigsEar },
        { "hardy_ice_plant", GrowHardyIcePlant },
        { "chalk_dudleya", GrowChalkDudleya },
        { "tiger_jaws", GrowTigerJaws },
        { "baby_toes", GrowBabyToes },
        { "horses_teeth", GrowHorsesTeeth },
        { "living_stone", GrowLithops },
        { "split_rock", GrowSplitRock },
        { "welwitschia", GrowWelwitschia },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
