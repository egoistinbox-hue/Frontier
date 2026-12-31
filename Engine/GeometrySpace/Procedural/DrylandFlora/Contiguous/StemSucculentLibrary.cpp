/*============================================================================================================================================
                                                            STEMSUCCULENTLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: stem succulents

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

void GrowMedusasHead(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.32f; Stem.Radius = 0.0135f; Stem.FootRatio = 0.78f; Stem.WidestPosition = 0.25f; Stem.DomeShare = 0.08f; Stem.Ribs = 9u; Stem.RibDepth = 0.0f; Stem.Staggered = true; Stem.Spacing = 0.0078f; Stem.Tubercle = 0.18f; Stem.CorkHeight = 0.03f; Stem.Wander = 0.55f;
    Stem.Pigment = DecodePigment(0x768E68u); Stem.ValleyPigment = DecodePigment(0x54684Au); Stem.YoungPigment = DecodePigment(0x8EA878u); Stem.CorkPigment = DecodePigment(0x867862u);
    Plan.Stems = 28u; Plan.StandRadius = 0.075f; Plan.Splay = 1.42f; Plan.EdgeHeight = 1.15f; Plan.Creep = 0.92f;
    Plan.Areole.Radius = 0.0012f; Plan.Areole.Relief = 0.5f; Plan.Areole.Wool = DecodePigment(0x768E68u); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false;
    FlowerShape& Cyathium = Plan.Flower;
    Cyathium.TubeLength = 0.0040f; Cyathium.TubeRadius = 0.0012f; Cyathium.ThroatRadius = 0.0024f; Cyathium.TubePigment = DecodePigment(0x7E9664u); Cyathium.ThroatPigment = DecodePigment(0x889C44u); Cyathium.Petals = 5u; Cyathium.Opening = 1.30f;
    Cyathium.Petal = { .Length = 0.0042f, .Width = 0.0034f, .Thickness = 0.0003f, .FootWidth = 0.35f, .WidestPosition = 0.7f, .Lobing = 0.28f, .LobeCount = 3.0f, .Rows = 6u, .Columns = 8u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0x98A850u), .Pigment = DecodePigment(0xF4F2EAu), .TipPigment = DecodePigment(0xFAF8F2u) };
    Cyathium.Stamens = 6u; Cyathium.Stamen.Length = 0.0022f;
    Plan.Flowers = 4u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.75f;
    Plan.Root = { .TapLength = 0.26f, .TapSpread = 1.15f, .TapTip = 0.12f, .LateralCount = 12u, .LateralLength = 0.28f, .LateralRadius = 0.06f, .LateralDip = 0.45f, .BranchCount = 3u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowMelkbos(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 42u; Plan.StandRadius = 0.30f; Plan.Splay = 0.74f;
    Plan.Tiers = { { FormulateTwig(1.35f, 0.0098f, 0.0062f, 0x9A9A84u, 0xA4AC92u, 46u, 12u, 0.35f, 0.55f), 3u, 0.30f, 0.30f, 0.85f, 0.75f }, { FormulateTwig(0.52f, 0.0062f, 0.0042f, 0xA4AC92u, 0xACB69Au, 26u, 10u, 0.3f, 0.6f), 0u } };
    for (TwigTier& Tier : Plan.Tiers) Tier.Axis.Tissue = TissueCategory::Epidermis;
    Plan.Foliage.Sites = 0u;
    Plan.Flower = FormulateOpenFlower(5u, 0.0034f, 0.0034f, 0xC8C060u, 0xD8CC5Cu, 0xC8B850u, 6u); Plan.Flower.Petal.Rows = 4u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.StyleLength = 0.0f; Plan.FlowerShare = 0.55f; Plan.Umbel = 5u; Plan.Pedicel = 0.005f; Plan.PedicelRadius = 0.0012f; Plan.PedicelPigment = DecodePigment(0xA8AE78u);
    // Three-chambered capsules
    Plan.Fruit = { .Length = 0.0150f, .Radius = 0.0095f, .FootRatio = 0.4f, .TipRatio = 0.3f, .Ribs = 3u, .RibDepth = 0.28f, .Rows = 8u, .Columns = 12u, .FootPigment = DecodePigment(0xA8A888u), .Pigment = DecodePigment(0xB0A07Cu), .TipPigment = DecodePigment(0x9A8060u) }; Plan.Fruits = 2u; Plan.FruitShare = 0.30f;
    Plan.Root = FormulateWoodyRoot(0.70f, 1.10f, 18u, 0.06f);
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowBaseballPlant(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.105f; Stem.Radius = 0.052f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.42f; Stem.DomeShare = 0.56f; Stem.DomePower = 2.1f; Stem.ApexSink = 0.05f; Stem.Ribs = 8u; Stem.RibDepth = 0.055f; Stem.RibPower = 1.5f; Stem.Spacing = 0.0070f; Stem.Tubercle = 0.010f; Stem.CorkHeight = 0.012f; Stem.Finesse = 5u; Stem.BandShare = 0.62f; Stem.BandPigment = DecodePigment(0x7A4A44u); Stem.WoolHeight = 0.03f; Stem.WoolPigment = DecodePigment(0x7E6A50u);
    Stem.Pigment = DecodePigment(0x7F9070u); Stem.ValleyPigment = DecodePigment(0x64785Au); Stem.YoungPigment = DecodePigment(0x8A9C70u); Stem.CorkPigment = DecodePigment(0x9A8060u);
    Plan.Areole.Radius = 0.0013f; Plan.Areole.Relief = 1.1f; Plan.Areole.Wool = DecodePigment(0x6A4E3Cu); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false;
    FlowerShape& Cup = Plan.Flower;
    Cup.TubeLength = 0.0042f; Cup.TubeRadius = 0.0012f; Cup.ThroatRadius = 0.0021f; Cup.TubePigment = DecodePigment(0x7E8E5Au); Cup.ThroatPigment = DecodePigment(0xA8A860u); Cup.Petals = 5u; Cup.Opening = 0.5f; Cup.Petal.Length = 0.0020f; Cup.Petal.Width = 0.0019f; Cup.Petal.Thickness = 0.0003f; Cup.Petal.Pigment = Cup.Petal.TipPigment = Cup.Petal.FootPigment = DecodePigment(0x9A7A50u); Cup.Stamens = 6u; Cup.Stamen = { .Length = 0.0028f, .Radius = 0.00012f, .KnobRadius = 0.0004f, .KnobLength = 0.0006f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xC8C080u), .TipPigment = DecodePigment(0xC8C080u), .KnobPigment = DecodePigment(0xE0C040u) };
    Plan.Flowers = 9u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.6f;
    Plan.Root = { .TapLength = 0.16f, .TapSpread = 0.9f, .TapTip = 0.05f, .LateralCount = 12u, .LateralLength = 0.13f, .LateralRadius = 0.05f, .LateralDip = 0.6f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowSaharanSpurge(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.36f; Stem.Radius = 0.0225f; Stem.FootRatio = 0.80f; Stem.WidestPosition = 0.12f; Stem.DomeShare = 0.06f; Stem.Ribs = 8u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.3f; Stem.Spacing = 0.0088f; Stem.Tubercle = 0.04f; Stem.CorkHeight = 0.04f; Stem.Wander = 0.12f; Stem.WoolHeight = 0.05f; Stem.WoolPigment = DecodePigment(0x8A9A5Au);
    PaintStem(Stem, 0x7E9A5Eu, 0x5E7A48u, 0x92AC68u, 0x8A785Cu);
    Plan.Stems = 44u; Plan.StandRadius = 0.32f; Plan.Splay = 0.72f; Plan.EdgeHeight = 0.62f;
    Plan.Areole.Radius = 0.0026f; Plan.Areole.Relief = 0.4f; Plan.Areole.Wool = DecodePigment(0xB4AC9Cu); Plan.Areole.Radials = 2u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false; Plan.Areole.RadialSpread = 0.72f; Plan.Areole.SpreadNoise = 0.2f; Plan.Areole.Radial = FormulateSpine(0.0115f, 0.00065f, 0xCCC4B4u, 0xA89C88u, 2u);
    Plan.Flower = FormulateOpenFlower(5u, 0.0028f, 0.0034f, 0x9A5A3Au, 0xB06A3Cu, 0xA8603Au, 5u); Plan.Flower.TubeLength = 0.0026f; Plan.Flower.TubeRadius = 0.0011f; Plan.Flower.ThroatRadius = 0.0022f; Plan.Flower.Petal.Rows = 4u; Plan.Flower.Petal.Columns = 6u; Plan.Flower.Petal.Thickness = 0.0003f; Plan.Flower.StyleLength = 0.0f; Plan.Flowers = 5u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.5f;
    Plan.Root = { .TapLength = 0.30f, .TapSpread = 1.0f, .TapTip = 0.05f, .LateralCount = 18u, .LateralLength = 0.55f, .LateralRadius = 0.04f, .LateralDip = 0.35f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowAfricanMilkBarrel(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.44f; Stem.Radius = 0.056f; Stem.FootRatio = 0.62f; Stem.WidestPosition = 0.45f; Stem.DomeShare = 0.16f; Stem.Ribs = 12u; Stem.RibDepth = 0.30f; Stem.RibPower = 1.05f; Stem.Spacing = 0.015f; Stem.Tubercle = 0.02f; Stem.CorkHeight = 0.04f; Stem.Spiral = 0.35f; Stem.WoolHeight = 0.04f; Stem.WoolPigment = DecodePigment(0x90A08Au);
    Stem.Pigment = DecodePigment(0x9AB4B2u); Stem.ValleyPigment = DecodePigment(0x6E8A8Cu); Stem.YoungPigment = DecodePigment(0xB0C8C4u); Stem.CorkPigment = DecodePigment(0x887A64u);
    Plan.Stems = 11u; Plan.StandRadius = 0.18f; Plan.Splay = 0.48f; Plan.EdgeHeight = 0.66f;
    Plan.Areole.Radius = 0.0026f; Plan.Areole.Relief = 0.5f; Plan.Areole.Wool = DecodePigment(0x7A665Cu); Plan.Areole.Radials = 3u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true; Plan.Areole.RadialSpread = 0.72f;
    Plan.Areole.Radial = { .Length = 0.022f, .Radius = 0.00075f, .Sides = 4u, .Segments = 2u, .FootPigment = DecodePigment(0xA44A48u), .TipPigment = DecodePigment(0x786A66u) };
    Plan.Areole.Main = { .Length = 0.032f, .Radius = 0.00095f, .Sides = 4u, .Segments = 3u, .FootPigment = DecodePigment(0x9C3E3Eu), .TipPigment = DecodePigment(0x6C5E5Au) };
    FlowerShape& Cup = Plan.Flower;
    Cup.TubeLength = 0.0050f; Cup.TubeRadius = 0.0014f; Cup.ThroatRadius = 0.0028f; Cup.TubePigment = DecodePigment(0x6A3040u); Cup.ThroatPigment = DecodePigment(0x521E2Cu); Cup.Petals = 5u; Cup.Opening = 1.15f;
    Cup.Petal.Length = 0.0026f; Cup.Petal.Width = 0.0032f; Cup.Petal.Thickness = 0.0004f; Cup.Petal.FootPigment = Cup.Petal.Pigment = Cup.Petal.TipPigment = DecodePigment(0x5E2232u); Cup.Stamens = 6u;
    Plan.Flowers = 7u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.55f;
    Plan.Root = { .TapLength = 0.28f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.48f, .LateralRadius = 0.055f, .LateralDip = 0.30f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowResinSpurge(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.34f; Stem.Radius = 0.0170f; Stem.FootRatio = 0.85f; Stem.WidestPosition = 0.15f; Stem.DomeShare = 0.07f; Stem.Ribs = 4u; Stem.RibDepth = 0.36f; Stem.RibPower = 1.05f; Stem.Spacing = 0.0110f; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.03f; Stem.Wander = 0.15f; Stem.Finesse = 2u; Stem.WoolHeight = 0.05f; Stem.WoolPigment = DecodePigment(0x8A9A5Au);
    Stem.Pigment = DecodePigment(0x90A878u); Stem.ValleyPigment = DecodePigment(0x7C9668u); Stem.YoungPigment = DecodePigment(0xA2B882u); Stem.CorkPigment = DecodePigment(0x8A785Cu);
    Plan.Stems = 74u; Plan.StandRadius = 0.40f; Plan.Splay = 0.62f; Plan.EdgeHeight = 0.62f;
    Plan.Areole.Radius = 0.0022f; Plan.Areole.Relief = 0.6f; Plan.Areole.Wool = DecodePigment(0x7A5C42u); Plan.Areole.Radials = 2u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false; Plan.Areole.RadialSpread = 0.85f; Plan.Areole.Radial.Length = 0.0065f; Plan.Areole.Radial.Radius = 0.0006f; Plan.Areole.Radial.FootPigment = DecodePigment(0x7A5A40u); Plan.Areole.Radial.TipPigment = DecodePigment(0x4A3224u); Plan.Areole.Radial.Segments = 2u;
    FlowerShape& Cup = Plan.Flower;
    Cup.TubeLength = 0.0030f; Cup.TubeRadius = 0.0013f; Cup.ThroatRadius = 0.0026f; Cup.TubePigment = DecodePigment(0xB8B048u); Cup.ThroatPigment = DecodePigment(0xE0C838u); Cup.Petals = 5u; Cup.Opening = 1.1f; Cup.Petal.Length = 0.0026f; Cup.Petal.Width = 0.0030f; Cup.Petal.Thickness = 0.0004f; Cup.Petal.FootPigment = Cup.Petal.Pigment = Cup.Petal.TipPigment = DecodePigment(0xE4C832u); Cup.Stamens = 6u; Cup.Stamen = { .Length = 0.0030f, .Radius = 0.00014f, .KnobRadius = 0.0004f, .KnobLength = 0.0006f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xE0D068u), .TipPigment = DecodePigment(0xE0D068u), .KnobPigment = DecodePigment(0xF0D840u) };
    Plan.Flowers = 5u; Plan.FlowerTier = 0u; Plan.FlowerLift = 0.6f;
    Plan.Root = { .TapLength = 0.32f, .TapSpread = 1.0f, .TapTip = 0.05f, .LateralCount = 18u, .LateralLength = 0.55f, .LateralRadius = 0.035f, .LateralDip = 0.35f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowPencilTree(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Forked = true; Plan.Stems = 4u; Plan.Splay = 0.52f;
    Plan.Trunk = { .Length = 0.46f, .FootRadius = 0.048f, .TipRadius = 0.034f, .Flare = 0.25f, .Wander = 0.35f, .Relief = 0.05f, .ReliefSize = 0.018f, .Rows = 32u, .Columns = 28u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x7C7262u), .TipPigment = DecodePigment(0x7A8C60u), .CrackPigment = DecodePigment(0x463E34u) };
    Plan.Tiers =
    {
        { .Axis = { .Length = 0.48f, .FootRadius = 0.016f, .TipRadius = 0.0075f, .Wander = 0.45f, .Rise = 0.65f, .Rows = 24u, .Columns = 12u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x78925Cu), .TipPigment = DecodePigment(0x6E9C4Au) }, .Branches = 5u, .Angle = 0.55f, .From = 0.35f, .To = 0.98f, .Falloff = 0.80f },
        { .Axis = { .Length = 0.28f, .FootRadius = 0.0055f, .TipRadius = 0.0038f, .Wander = 0.35f, .Rise = 0.85f, .Rows = 16u, .Columns = 9u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x6E9C4Au), .TipPigment = DecodePigment(0x88AC46u) }, .Branches = 5u, .Angle = 0.52f, .From = 0.45f, .To = 0.98f, .Falloff = 0.85f },
        { .Axis = { .Length = 0.16f, .FootRadius = 0.0034f, .TipRadius = 0.0028f, .Wander = 0.25f, .Rise = 0.95f, .Rows = 12u, .Columns = 8u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0x82AA46u), .TipPigment = DecodePigment(0xC8943Eu) }, .Branches = 0u },
    };
    Plan.Foliage.Leaf = { .Length = 0.012f, .Width = 0.0032f, .Thickness = 0.0006f, .FootWidth = 0.35f, .WidestPosition = 0.6f, .Rows = 5u, .Columns = 6u, .FootPigment = DecodePigment(0x8EB44Cu), .Pigment = DecodePigment(0x78A444u), .TipPigment = DecodePigment(0xB8843Au) };
    Plan.Foliage.Sites = 3u; Plan.Foliage.From = 0.78f; Plan.FoliageFrom = 2u;
    Plan.Flower = FormulateTubeFlower(0.0028f, 0.0018f, 0xC8B438u, 0xE6CE3Au, 0.0015f, 5u); Plan.Flower.Petal.Length = 0.0020f; Plan.Flower.Opening = 1.0f;
    Plan.FlowerShare = 0.45f; Plan.Umbel = 4u; Plan.Pedicel = 0.002f; Plan.PedicelRadius = 0.0007f;
    Plan.Root = { .TapLength = 0.42f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 14u, .LateralLength = 0.68f, .LateralRadius = 0.12f, .LateralDip = 0.28f, .BranchCount = 4u };
    GrowShrub(Skin, Settings, Plan, Random);
}

void GrowGhostEuphorbia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.35f; Stem.Radius = 0.044f; Stem.FootRatio = 0.60f; Stem.WidestPosition = 0.08f; Stem.DomeShare = 0.04f; Stem.Ribs = 6u; Stem.RibDepth = 0.33f; Stem.RibPower = 1.15f; Stem.Spacing = 0.0210f; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.08f; Stem.Wander = 0.16f; Stem.Constriction = 0.24f; Stem.ConstrictionSpacing = 0.115f; Stem.Finesse = 2u; Stem.WoolHeight = 0.05f; Stem.WoolPigment = DecodePigment(0x8A9A5Au);
    Stem.Pigment = DecodePigment(0x86A060u); Stem.ValleyPigment = DecodePigment(0x5E7C4Cu); Stem.YoungPigment = DecodePigment(0x9CB468u); Stem.CorkPigment = DecodePigment(0x8A785Cu);
    Plan.Stems = 17u; Plan.StandRadius = 0.22f; Plan.Splay = 0.95f; Plan.EdgeHeight = 0.72f;
    Plan.Areole.Radius = 0.0050f; Plan.Areole.Relief = 0.45f; Plan.Areole.Wool = DecodePigment(0x9A9284u); Plan.Areole.Radials = 2u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = false; Plan.Areole.RadialSpread = 0.62f; Plan.Areole.Radial.Length = 0.0150f; Plan.Areole.Radial.Radius = 0.0013f; Plan.Areole.Radial.FootPigment = DecodePigment(0xA89E8Cu); Plan.Areole.Radial.TipPigment = DecodePigment(0x4E3E32u);
    FlowerShape& Cup = Plan.Flower;
    Cup.TubeLength = 0.0045f; Cup.TubeRadius = 0.0018f; Cup.ThroatRadius = 0.0036f; Cup.TubePigment = DecodePigment(0xB0B04Au); Cup.ThroatPigment = DecodePigment(0xD8C838u); Cup.Petals = 5u; Cup.Opening = 1.1f; Cup.Petal.Length = 0.0034f; Cup.Petal.Width = 0.0040f; Cup.Petal.Thickness = 0.0005f; Cup.Petal.FootPigment = Cup.Petal.Pigment = Cup.Petal.TipPigment = DecodePigment(0xDCCB3Cu); Cup.Stamens = 6u;
    Plan.Flowers = 9u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.35f;
    Plan.Root = { .TapLength = 0.45f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.95f, .LateralRadius = 0.07f, .LateralDip = 0.25f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCarrionFlower(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 0.155f; Stem.Radius = 0.0118f; Stem.FootRatio = 0.75f; Stem.WidestPosition = 0.15f; Stem.DomeShare = 0.10f; Stem.Ribs = 4u; Stem.RibDepth = 0.42f; Stem.RibPower = 1.05f; Stem.Spacing = 0.0092f; Stem.Tubercle = 0.05f; Stem.CorkHeight = 0.0f; Stem.Wander = 0.35f; Stem.Finesse = 2u; Stem.WoolHeight = 0.05f; Stem.WoolPigment = DecodePigment(0x93A070u);
    PaintStem(Stem, 0x93A472u, 0x7E9264u, 0xA0B07Cu, 0x8A785Cu);
    Plan.Stems = 26u; Plan.StandRadius = 0.115f; Plan.Splay = 0.72f; Plan.EdgeHeight = 0.70f;
    Plan.Areole.Radius = 0.0014f; Plan.Areole.Relief = 0.7f; Plan.Areole.Wool = DecodePigment(0x93A472u); Plan.Areole.Radials = 0u; Plan.Areole.Centrals = 0u; Plan.Areole.Principal = true; Plan.Areole.MainLean = -0.55f; Plan.Areole.Main = FormulateSpine(0.0040f, 0.00055f, 0x9AAA78u, 0x8A7A54u, 2u);
    // Star as wide as a hand: wrinkled flesh colours, a fringe of hair
    Plan.Flower = FormulateOpenFlower(5u, 0.066f, 0.043f, 0x6E3032u, 0x935048u, 0x7A3A3Au, 5u); Plan.Flower.TubeLength = 0.0120f; Plan.Flower.TubeRadius = 0.0026f; Plan.Flower.ThroatRadius = 0.0100f; Plan.Flower.TubePigment = DecodePigment(0x8E8460u); Plan.Flower.ThroatPigment = DecodePigment(0x5A2226u); Plan.Flower.Opening = 1.48f; Plan.Flower.Petal.FootWidth = 0.55f; Plan.Flower.Petal.WidestPosition = 0.22f; Plan.Flower.Petal.TipPower = 1.5f; Plan.Flower.Petal.TipExponent = 0.9f; Plan.Flower.Petal.Bend = 0.30f; Plan.Flower.Petal.Thickness = 0.0014f; Plan.Flower.Petal.Rows = 26u; Plan.Flower.Petal.Columns = 16u; Plan.Flower.Petal.ThreadCount = 22u; Plan.Flower.Petal.ToothFinish = 0.96f; Plan.Flower.Petal.Tooth = { .Length = 0.0085f, .Radius = 0.00016f, .Sway = 0.35f, .Sides = 3u, .Segments = 3u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xC8A0A0u), .TipPigment = DecodePigment(0xEADCDCu) }; Plan.Flower.Petal.SpeckPigment = DecodePigment(0xB4685Cu); Plan.Flower.Petal.SpeckShare = 0.08f; Plan.Flower.Petal.SpeckSize = 0.0026f; Plan.Flower.Stamen.Length = 0.0040f; Plan.Flower.StyleLength = 0.0f;
    Plan.Flowers = 1u; Plan.FlowerShare = 0.20f; Plan.FlowerTier = 4u; Plan.FlowerLift = 0.35f;
    Plan.Root = { .TapLength = 0.10f, .TapSpread = 0.9f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.20f, .LateralRadius = 0.035f, .LateralDip = 0.45f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateStemSucculentRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 9u> Rules
    {{
        { "medusas_head", GrowMedusasHead },
        { "damara_milkbush", GrowMelkbos },
        { "baseball_plant", GrowBaseballPlant },
        { "saharan_spurge", GrowSaharanSpurge },
        { "african_milk_barrel", GrowAfricanMilkBarrel },
        { "resin_spurge", GrowResinSpurge },
        { "pencil_tree", GrowPencilTree },
        { "ghost_euphorbia", GrowGhostEuphorbia },
        { "carrion_flower", GrowCarrionFlower },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
