/*============================================================================================================================================
                                                               CAUDEXLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: bottle trees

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

void GrowTehuacanSotolin(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 95u; Shape.SkirtCount = 24u; Shape.SkirtPigment = DecodePigment(0xAE9A76u); Shape.CoreRadius = 0.032f; Shape.CoreHeight = 0.14f; Shape.InnerAngle = 0.06f; Shape.OuterAngle = 1.85f; Shape.YoungScale = 0.80f; Shape.FootWidth = 0.38f;
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.44f; Leaf.Width = 0.0065f; Leaf.Thickness = 0.0012f; Leaf.FootWidth = 1.4f; Leaf.WidestPosition = 0.12f; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.9f; Leaf.Bend = 0.78f; Leaf.Droop = 0.65f; Leaf.Fold = 0.45f; Leaf.FoldTip = 0.3f; Leaf.Rows = 12u; Leaf.Columns = 6u; Leaf.Tissue = TissueCategory::Epidermis;
    PaintLeaf(Leaf, 0xC8CEB4u, 0x8AA69Eu, 0x94AA9Au);
    Plan.Trunk = { .Length = 1.15f, .FootRadius = 0.34f, .TipRadius = 0.072f, .Taper = 0.55f, .Flare = 0.35f, .Wander = 0.10f, .Relief = 0.11f, .ReliefSize = 0.065f, .Swelling = 0.46f, .Rows = 76u, .Columns = 64u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x8E8272u), .TipPigment = DecodePigment(0xA49886u), .CrackPigment = DecodePigment(0x3A322Au), .CrackShare = 0.80f };
    Plan.Forks = 3u; Plan.ForkAngle = 0.48f; Plan.ForkLift = 0.65f; Plan.ForkRatio = 0.58f; Plan.GirthRatio = 0.68f;
    Plan.Stalks = 1u; Plan.Terminal = true;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Category = StalkCategory::Panicle; Stalk.Axis = { .Length = 0.62f, .FootRadius = 0.010f, .TipRadius = 0.004f, .Rows = 36u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xB8AE84u), .TipPigment = DecodePigment(0xDCD0A8u) };
    Stalk.Bracts = 8u; Stalk.Bract.Pigment = DecodePigment(0xE4CAADu); Stalk.FlowerFrom = 0.30f; Stalk.Branches = 22u; Stalk.BranchLength = 0.14f; Stalk.BranchAngle = 0.85f; Stalk.Flowers = 12u;
    Stalk.Flower = FormulateTubeFlower(0.0028f, 0.0016f, 0xEAE2C4u, 0xF6F0DCu, 0.0015f); Stalk.Flower.Petal.Length = 0.0038f; Stalk.Flower.Petal.Width = 0.0024f;
    Plan.Root = FormulateFibrousRoot(1.25f, 24u, 0x7A624Au, 0xB49A78u);
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowElephantTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.95f;
    Plan.Trunk = FormulateTrunk(0.36f, 0.150f, 0.105f, 0xD0C09Cu, 0xCBB48Cu, 0x9A7A52u, 0.035f, 0.050f, 34u, 48u); Plan.Trunk.Swelling = 0.12f; Plan.Trunk.CrackShare = 0.35f;
    Plan.Tiers = { { FormulateTwig(0.95f, 0.0420f, 0.0240f, 0xCBB48Cu, 0xB89068u, 40u, 24u, 1.5f, 0.35f, 0.03f), 8u, 0.75f, 0.30f, 0.98f, 0.75f }, { FormulateTwig(0.46f, 0.0165f, 0.0055f, 0xAA8460u, 0x86584Au, 24u, 12u, 1.3f, 0.35f), 8u, 0.72f, 0.18f, 0.98f, 0.75f }, { FormulateTwig(0.17f, 0.0036f, 0.0018f, 0x86584Au, 0x7E564Au, 16u, 7u, 1.0f, 0.4f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0140f, 0.0044f, 0.5f, 0.45f, 0x8AA04Eu, 0x5E8238u, 0x688C3Eu); Plan.Foliage.Leaf.Rows = 4u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaflets = 7u; Plan.Foliage.RachisLength = 0.058f; Plan.Foliage.RachisRadius = 0.0007f; Plan.Foliage.Sites = 11u; Plan.FoliageFrom = 2u;
    Plan.Fruit = FormulateBerry(0.0075f, 0.0036f, 0x8A9A58u, 0x9A5A50u, 0x7E4448u); Plan.Fruit.Rows = 6u; Plan.Fruit.Columns = 8u; Plan.Fruits = 2u; Plan.FruitShare = 0.35f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateWoodyRoot(0.55f, 1.25f, 14u, 0.20f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowSocotraCucumberTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 5u; Plan.Splay = 0.72f;
    Plan.Trunk = { .Length = 1.35f, .FootRadius = 0.24f, .TipRadius = 0.135f, .Taper = 0.82f, .Flare = 0.18f, .Wander = 0.10f, .Relief = 0.030f, .ReliefSize = 0.075f, .Swelling = 0.42f, .Rows = 62u, .Columns = 56u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0xCFCAC0u), .TipPigment = DecodePigment(0xDCD8CEu), .CrackPigment = DecodePigment(0x9A9286u), .CrackShare = 0.38f };
    Plan.Tiers =
    {
        { .Axis = { .Length = 0.52f, .FootRadius = 0.036f, .TipRadius = 0.014f, .Wander = 0.75f, .Rise = 0.25f, .Rows = 26u, .Columns = 18u, .FootPigment = DecodePigment(0xD2CEC4u), .TipPigment = DecodePigment(0xA4A882u) }, .Branches = 4u, .Angle = 0.78f, .From = 0.35f, .To = 0.96f, .Falloff = 0.75f },
        { .Axis = { .Length = 0.28f, .FootRadius = 0.0085f, .TipRadius = 0.0038f, .Wander = 0.85f, .Rise = -0.35f, .Rows = 18u, .Columns = 10u, .FootPigment = DecodePigment(0x9EA878u), .TipPigment = DecodePigment(0x889C62u) }, .Branches = 0u },
    };
    Plan.Foliage.Leaf = { .Length = 0.085f, .Width = 0.078f, .Thickness = 0.0012f, .FootWidth = 0.18f, .WidestPosition = 0.50f, .TipPower = 2.2f, .TipExponent = 0.55f, .Bend = 0.38f, .Fold = 0.25f, .Undulation = 0.18f, .Lobing = 0.22f, .LobeCount = 3.0f, .Rows = 16u, .Columns = 14u, .FootPigment = DecodePigment(0x98AC74u), .Pigment = DecodePigment(0x6E8E56u), .TipPigment = DecodePigment(0x78965Eu), .RibPigment = DecodePigment(0xBCC89Au), .RibShare = 0.8f };
    Plan.Foliage.Sites = 7u; Plan.Foliage.From = 0.20f; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 1u;
    Plan.Flower = FormulateTubeFlower(0.012f, 0.0035f, 0xB8C064u, 0xECD442u, 0.002f, 5u); Plan.Flower.Petal.Length = 0.011f; Plan.Flower.Opening = 1.15f;
    Plan.AxilFlowers = 3u; Plan.FlowerShare = 0.55f; Plan.Pedicel = 0.014f;
    Plan.Fruit = { .Length = 0.052f, .Radius = 0.018f, .FootRatio = 0.35f, .TipRatio = 0.30f, .ThornCount = 18u, .Thorn = { .Length = 0.0032f, .Radius = 0.0005f, .Sides = 3u, .Segments = 2u, .FootPigment = DecodePigment(0x8EA458u), .TipPigment = DecodePigment(0xC89A48u) }, .Rows = 12u, .Columns = 14u, .FootPigment = DecodePigment(0x7C9A4Cu), .Pigment = DecodePigment(0xD28A38u), .TipPigment = DecodePigment(0xC87830u) };
    Plan.Fruits = 2u; Plan.FruitShare = 0.50f;
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 1.0f, .TapTip = 0.16f, .LateralCount = 14u, .LateralLength = 1.15f, .LateralRadius = 0.16f, .LateralDip = 0.26f, .BranchCount = 4u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowBoojum(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 1u; Plan.StandRadius = 0.26f; Plan.Splay = 0.06f;
    Plan.Tiers = { { .Axis = { .Length = 4.6f, .FootRadius = 0.215f, .TipRadius = 0.022f, .Taper = 0.80f, .Flare = 0.15f, .Wander = 0.22f, .Relief = 0.022f, .ReliefSize = 0.07f, .Swelling = 0.08f, .Rows = 230u, .Columns = 48u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0xC4B898u), .TipPigment = DecodePigment(0xAEAA7Cu), .CrackPigment = DecodePigment(0x8A7A58u), .CrackShare = 0.4f }, .Branches = 250u, .Angle = 1.45f, .From = 0.05f, .To = 0.985f, .Falloff = 0.55f },
                   { .Axis = { .Length = 0.40f, .FootRadius = 0.0058f, .TipRadius = 0.0018f, .Flare = 0.8f, .Wander = 0.7f, .Rise = 0.25f, .Rows = 14u, .Columns = 7u, .FootPigment = DecodePigment(0x9A8A6Cu), .TipPigment = DecodePigment(0x8A7A54u) } } };
    Plan.Foliage.Leaf = { .Length = 0.034f, .Width = 0.0130f, .Thickness = 0.0006f, .FootWidth = 0.15f, .WidestPosition = 0.62f, .TipPower = 2.2f, .TipExponent = 0.6f, .Rows = 5u, .Columns = 6u, .FootPigment = DecodePigment(0xA0AC60u), .Pigment = DecodePigment(0x7E9A46u), .TipPigment = DecodePigment(0x86A04Au) }; Plan.Foliage.Sites = 13u; Plan.Foliage.PerSite = 2u; Plan.FoliageFrom = 1u; Plan.Foliage.From = 0.05f;
    Plan.Thorn = { .Length = 0.012f, .Radius = 0.0006f, .Sides = 3u, .Segments = 2u, .FootPigment = DecodePigment(0x8A7A60u), .TipPigment = DecodePigment(0x5A4A3Au) }; Plan.Thorns = 5u; Plan.ThornFrom = 1u;
    Plan.Flower = FormulateTubeFlower(0.0075f, 0.0020f, 0xE8DCA8u, 0xEBDFA0u, 0.004f, 5u); Plan.FlowerShare = 0.10f; Plan.Umbel = 9u; Plan.Pedicel = 0.006f; Plan.PedicelRadius = 0.0005f;
    Plan.Root = { .TapLength = 0.60f, .TapSpread = 1.0f, .TapTip = 0.16f, .LateralCount = 16u, .LateralLength = 1.5f, .LateralRadius = 0.13f, .LateralDip = 0.2f, .BranchCount = 5u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowBajaElephantTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 5u; Plan.Splay = 1.05f;
    Plan.Trunk = FormulateTrunk(0.42f, 0.235f, 0.165f, 0xD8CCB0u, 0xD4C4A0u, 0xA88E68u, 0.045f, 0.075f, 40u, 60u); Plan.Trunk.Swelling = 0.18f; Plan.Trunk.CrackShare = 0.35f; Plan.Trunk.Wander = 0.9f;
    Plan.Tiers = { { FormulateTwig(1.05f, 0.0611f, 0.0260f, 0xD4C4A0u, 0xC0A880u, 46u, 28u, 2.4f, 0.45f, 0.035f), 9u, 0.80f, 0.25f, 0.98f, 0.7f }, { FormulateTwig(0.42f, 0.0190f, 0.0060f, 0xBCA27Au, 0x9A7E62u, 22u, 12u, 1.8f, 0.4f), 8u, 0.75f, 0.18f, 0.98f, 0.75f }, { FormulateTwig(0.135f, 0.0040f, 0.0022f, 0x9A7E62u, 0x8E7860u, 16u, 7u, 1.2f, 0.4f), 0u } };
    Plan.Foliage.Leaf = FormulateLeaf(0.0085f, 0.0055f, 0.4f, 0.55f, 0x9AA468u, 0x7C9450u, 0x84985Au); Plan.Foliage.Leaf.Rows = 5u; Plan.Foliage.Leaf.Columns = 6u; Plan.Foliage.Leaflets = 4u; Plan.Foliage.RachisLength = 0.034f; Plan.Foliage.RachisRadius = 0.0007f; Plan.Foliage.Sites = 8u; Plan.FoliageFrom = 2u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0052f, 0.0030f, 0xE8B0B8u, 0xE68EA2u, 0xDC7890u, 5u); Plan.Flower.Opening = 0.8f; Plan.FlowerShare = 0.36f; Plan.Umbel = 8u; Plan.Pedicel = 0.008f; Plan.PedicelRadius = 0.0005f; Plan.PedicelPigment = DecodePigment(0xB87078u);
    Plan.Root = FormulateWoodyRoot(0.70f, 1.45f, 14u, 0.20f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowHalfmens(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    RosettePlan Plan {};
    RosetteShape& Shape = Plan.Rosette;
    Shape.LeafCount = 44u; Shape.CoreRadius = 0.052f; Shape.CoreHeight = 0.075f; Shape.InnerAngle = 0.10f; Shape.OuterAngle = 1.35f; Shape.YoungScale = 0.55f; Shape.FootWidth = 0.45f; Shape.SkirtPigment = DecodePigment(0x8C8C6Cu);
    BladeShape& Leaf = Shape.Leaf;
    Leaf.Length = 0.135f; Leaf.Width = 0.040f; Leaf.Thickness = 0.0016f; Leaf.FootWidth = 0.25f; Leaf.WidestPosition = 0.60f; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.65f; Leaf.Bend = 0.45f; Leaf.Fold = 0.35f; Leaf.Undulation = 0.42f; Leaf.Waves = 4.0f; Leaf.Rows = 22u; Leaf.Columns = 14u; Leaf.RibShare = 0.7f; Leaf.RibPigment = DecodePigment(0xB4C094u); Leaf.Variation = 0.15f;
    PaintLeaf(Leaf, 0xA0AC80u, 0x7E9670u, 0x8A9E74u);
    Plan.Trunk = { .Length = 1.80f, .FootRadius = 0.112f, .TipRadius = 0.056f, .Taper = 0.9f, .Flare = 0.10f, .Wander = 0.10f, .Rise = 0.38f, .RiseOnset = 0.45f, .Pull = { 0.75f, -0.35f, 0.8f }, .Relief = 0.075f, .ReliefSize = 0.026f, .Swelling = 0.12f, .Rows = 130u, .Columns = 56u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x8A7C6Cu), .TipPigment = DecodePigment(0x8C8C6Cu), .CrackPigment = DecodePigment(0x5A4C40u), .CrackShare = 0.5f };
    Plan.TrunkThorn = { .Length = 0.044f, .LengthSpread = 0.3f, .Radius = 0.0011f, .Droop = 0.5f, .Sides = 4u, .Segments = 3u, .FootPigment = DecodePigment(0x8A725Cu), .TipPigment = DecodePigment(0x5A4434u) }; Plan.TrunkThorns = 1700u;
    Plan.Stalks = 4u; Plan.Terminal = false;
    StalkShape& Stalk = Plan.Stalk;
    Stalk.Axis = { .Length = 0.050f, .FootRadius = 0.0040f, .TipRadius = 0.0030f, .Rows = 12u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x8E9A6Cu), .TipPigment = DecodePigment(0x9A9A64u) }; Stalk.Bracts = 0u; Stalk.FlowerFrom = 0.35f; Stalk.Flowers = 5u; Stalk.FlowerAngle = 0.8f; Stalk.BudShare = 0.2f;
    Stalk.Flower = FormulateTubeFlower(0.042f, 0.0062f, 0x9A9A5Au, 0xA8503Cu, 0.0f, 5u); Stalk.Flower.Petal.Length = 0.012f; Stalk.Flower.Opening = 1.0f;
    Plan.Root = { .TapLength = 0.50f, .TapSpread = 0.9f, .TapTip = 0.10f, .LateralCount = 14u, .LateralLength = 0.75f, .LateralRadius = 0.11f, .LateralDip = 0.4f, .BranchCount = 4u };
    GrowRosettePlant(Skin, Settings, Plan, Random);
}

void GrowElephantsFootPachypodium(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 6u; Plan.Splay = 0.78f;
    Plan.Trunk = { .Length = 0.24f, .FootRadius = 0.165f, .TipRadius = 0.095f, .Taper = 0.8f, .Flare = 0.15f, .Wander = 0.12f, .Relief = 0.055f, .ReliefSize = 0.042f, .Swelling = 0.45f, .Rows = 38u, .Columns = 52u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x98948Au), .TipPigment = DecodePigment(0xAEAAA0u), .CrackPigment = DecodePigment(0x5E584Eu), .CrackShare = 0.55f };
    Plan.Tiers =
    {
        { .Axis = { .Length = 0.26f, .FootRadius = 0.024f, .TipRadius = 0.013f, .Wander = 0.6f, .Rise = 0.75f, .Relief = 0.04f, .ReliefSize = 0.014f, .Rows = 24u, .Columns = 16u, .FootPigment = DecodePigment(0xA6A298u), .TipPigment = DecodePigment(0x98988Au) }, .Branches = 2u, .Angle = 0.65f, .From = 0.45f, .To = 0.95f, .Falloff = 0.85f },
        { .Axis = { .Length = 0.14f, .FootRadius = 0.011f, .TipRadius = 0.0075f, .Wander = 0.35f, .Rise = 0.9f, .Rows = 18u, .Columns = 12u, .FootPigment = DecodePigment(0x98988Au), .TipPigment = DecodePigment(0x889278u) }, .Branches = 0u },
    };
    Plan.Thorn = { .Length = 0.0095f, .Radius = 0.0007f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0x8E867Au), .TipPigment = DecodePigment(0x4E463Eu) };
    Plan.Thorns = 18u; Plan.ThornsPerSite = 2u; Plan.ThornFrom = 0u;
    Plan.Foliage.Leaf = { .Length = 0.072f, .Width = 0.026f, .Thickness = 0.0012f, .FootWidth = 0.14f, .WidestPosition = 0.66f, .TipPower = 2.2f, .TipExponent = 0.55f, .Bend = 0.28f, .Fold = 0.25f, .Rows = 10u, .Columns = 10u, .FootPigment = DecodePigment(0xAEBE8Cu), .Pigment = DecodePigment(0x426E38u), .TipPigment = DecodePigment(0x4C783Eu), .RibPigment = DecodePigment(0xE2E6CCu), .RibShare = 0.92f };
    Plan.Foliage.Sites = 12u; Plan.Foliage.From = 0.62f; Plan.Foliage.Angle = 0.95f; Plan.FoliageFrom = 1u;
    FlowerShape& Pinwheel = Plan.Flower;
    Pinwheel.TubeLength = 0.032f; Pinwheel.TubeRadius = 0.0020f; Pinwheel.ThroatRadius = 0.0058f; Pinwheel.TubePigment = DecodePigment(0xBAAC4Eu); Pinwheel.ThroatPigment = DecodePigment(0xE2B820u); Pinwheel.Petals = 5u; Pinwheel.Opening = 1.35f;
    Pinwheel.Petal = { .Length = 0.024f, .Width = 0.016f, .Thickness = 0.0005f, .FootWidth = 0.28f, .WidestPosition = 0.62f, .TipPower = 2.2f, .TipExponent = 0.55f, .Bend = 0.18f, .Twist = 0.35f, .Rows = 10u, .Columns = 10u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0xE8BC1Cu), .Pigment = DecodePigment(0xF8DC2Cu), .TipPigment = DecodePigment(0xFAE448u) };
    Pinwheel.Stamens = 5u; Pinwheel.Stamen.Length = 0.008f;
    Plan.FlowerShare = 0.85f; Plan.Umbel = 5u; Plan.Pedicel = 0.055f; Plan.PedicelRadius = 0.0012f; Plan.PedicelPigment = DecodePigment(0x889462u);
    Plan.Root = { .TapLength = 0.34f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 12u, .LateralLength = 0.52f, .LateralRadius = 0.14f, .LateralDip = 0.35f, .BranchCount = 4u };
    GrowShrub(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateCaudexRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 7u> Rules
    {{
        { "tehuacan_sotolin", GrowTehuacanSotolin },
        { "elephant_tree", GrowElephantTree },
        { "socotra_cucumber_tree", GrowSocotraCucumberTree },
        { "boojum", GrowBoojum },
        { "baja_elephant_tree", GrowBajaElephantTree },
        { "halfmens", GrowHalfmens },
        { "elephants_foot_pachypodium", GrowElephantsFootPachypodium },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
