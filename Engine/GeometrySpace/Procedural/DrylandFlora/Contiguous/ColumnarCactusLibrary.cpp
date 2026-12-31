/*============================================================================================================================================
                                                           COLUMNARCACTUSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: columnar cacti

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

void GrowBrowningia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 2.35f; Stem.Radius = 0.150f; Stem.FootRatio = 0.86f; Stem.WidestPosition = 0.25f; Stem.DomeShare = 0.07f; Stem.Ribs = 26u; Stem.RibDepth = 0.075f; Stem.RibPower = 1.7f; Stem.Spacing = 0.030f; Stem.CorkHeight = 0.55f; Stem.Wander = 0.05f;
    PaintStem(Stem, 0x7A9260u, 0x5C7549u, 0x8CA668u, 0x8A7458u);
    Plan.Areole.Radius = 0.0068f; Plan.Areole.Wool = DecodePigment(0x7A6448u); Plan.Areole.Radials = 8u; Plan.Areole.Centrals = 4u; Plan.Areole.RadialSpread = 0.95f; Plan.Areole.SpreadNoise = 0.28f; Plan.Areole.Radial = FormulateSpine(0.045f, 0.00065f, 0x9A6E42u, 0x5E3E26u, 2u); Plan.Areole.Central = FormulateSpine(0.085f, 0.00090f, 0x8E6238u, 0x4E3220u, 3u); Plan.Areole.Main = FormulateSpine(0.120f, 0.0011f, 0x86592Fu, 0x46301Eu, 3u); Plan.Areole.MainLean = 0.25f;
    Plan.Arms = 17u; Plan.ArmFrom = 0.70f; Plan.ArmTo = 0.93f; Plan.ArmLength = 1.35f; Plan.ArmRadius = 0.040f; Plan.ArmSweep = 14.0f; Plan.ArmSpines = 0.0f;
    Plan.Flower = FormulateCactusFlower(0.070f, 0.0105f, 10u, 2u, 0.024f, 0.0100f, 0xDCDCC0u, 0xF4F0E8u, 0xE8D8D4u, 40u); Plan.Flower.TubePigment = DecodePigment(0x7E8A4Eu); Plan.Flower.ScaleCount = 18u; Plan.Flowers = 5u; Plan.FlowerTier = 2u; Plan.FlowerLift = 0.4f;
    Plan.Root = { .TapLength = 0.45f, .TapSpread = 1.0f, .TapTip = 0.15f, .LateralCount = 14u, .LateralLength = 1.2f, .LateralRadius = 0.16f, .LateralDip = 0.14f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowSaguaro(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 4.4f; Stem.Radius = 0.185f; Stem.FootRatio = 0.66f; Stem.WidestPosition = 0.45f; Stem.DomeShare = 0.075f; Stem.Ribs = 17u; Stem.RibDepth = 0.19f; Stem.RibPower = 1.35f; Stem.Spacing = 0.029f; Stem.Tubercle = 0.025f; Stem.CorkHeight = 0.42f; Stem.Wander = 0.06f; Stem.Constriction = 0.03f; Stem.ConstrictionSpacing = 0.55f;
    PaintStem(Stem, 0x6F8A4Eu, 0x47603Au, 0x8AA45Au, 0x8A7354u);
    Plan.Areole.Radius = 0.0075f; Plan.Areole.Wool = DecodePigment(0x8C7A5Cu); Plan.Areole.Radials = 10u; Plan.Areole.Centrals = 3u; Plan.Areole.Radial = FormulateSpine(0.018f, 0.00055f, 0xB8AC94u, 0x8A7A66u, 2u); Plan.Areole.Central = FormulateSpine(0.030f, 0.00080f, 0xA89A82u, 0x6A5A4Au, 2u); Plan.Areole.Main = FormulateSpine(0.046f, 0.0011f, 0x9C8C74u, 0x5C4C3Eu, 3u);
    Plan.Arms = 5u; Plan.ArmSweep = 5.4f; // 📝 Wide elbows, as in the cinematic archive
    Plan.ArmFrom = 0.42f; Plan.ArmTo = 0.60f; Plan.ArmLength = 2.05f; Plan.ArmRadius = 0.115f;
    Plan.Flower = FormulateCactusFlower(0.058f, 0.013f, 10u, 3u, 0.034f, 0.021f, 0xD8DCA0u, 0xF6F3E4u, 0xF2EFDCu, 70u); Plan.Flower.Opening = 1.35f; Plan.Flower.Petal.Bend = 0.45f;
    Plan.Flowers = 13u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.55f;
    Plan.Fruit = FormulateBerry(0.058f, 0.014f, 0x7A8A44u, 0x9C4438u, 0x8A3A34u, 0.022f); Plan.Fruits = 5u;
    Plan.Root = { .TapLength = 0.55f, .TapSpread = 1.0f, .TapTip = 0.16f, .LateralCount = 16u, .LateralLength = 1.9f, .LateralRadius = 0.20f, .LateralDip = 0.10f, .BranchCount = 6u, .Pigment = DecodePigment(0x7A5E42u), .TipPigment = DecodePigment(0xA98C66u) };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowOldManCactus(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.55f; Stem.Radius = 0.082f; Stem.FootRatio = 0.75f; Stem.WidestPosition = 0.25f; Stem.DomeShare = 0.08f; Stem.Ribs = 22u; Stem.RibDepth = 0.10f; Stem.RibPower = 1.8f; Stem.Spacing = 0.017f; Stem.CorkHeight = 0.12f; Stem.WoolPigment = DecodePigment(0xE6E2D8u); Stem.WoolHeight = 0.5f;
    PaintStem(Stem, 0x7A8E66u, 0x5A6E50u, 0x94A67Au, 0x8C8070u);
    Plan.Stems = 3u; Plan.StandRadius = 0.13f; Plan.Splay = 0.20f; Plan.EdgeHeight = 0.55f;
    Plan.Areole.Radius = 0.0038f; Plan.Areole.Wool = DecodePigment(0xD8D2C4u); Plan.Areole.Radials = 11u; Plan.Areole.Centrals = 1u; Plan.Areole.Principal = true; Plan.Areole.RadialSpread = 1.05f; Plan.Areole.SpreadNoise = 0.35f;
    Plan.Areole.Radial = FormulateSpine(0.115f, 0.00042f, 0xE8E4DAu, 0xF2F0EAu, 6u); Plan.Areole.Radial.Sides = 3u; Plan.Areole.Radial.Droop = 1.9f; Plan.Areole.Radial.Sway = 0.34f; Plan.Areole.Radial.LengthSpread = 0.35f; Plan.Areole.Radial.Tissue = TissueCategory::Wool; Plan.Areole.Central = Plan.Areole.Radial; Plan.Areole.Main = FormulateSpine(0.030f, 0.0006f, 0xD8C080u, 0xC8A860u, 2u);
    Plan.Root = { .TapLength = 0.30f, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = 14u, .LateralLength = 0.55f, .LateralRadius = 0.07f, .LateralDip = 0.25f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCopao(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.95f; Stem.Radius = 0.046f; Stem.FootRatio = 0.75f; Stem.WidestPosition = 0.08f; Stem.DomeShare = 0.04f; Stem.Ribs = 11u; Stem.RibDepth = 0.20f; Stem.RibPower = 1.6f; Stem.Spacing = 0.020f; Stem.Tubercle = 0.07f; Stem.CorkHeight = 0.16f; Stem.Wander = 0.20f;
    PaintStem(Stem, 0x728A58u, 0x526A44u, 0x86A062u, 0x7C6C58u);
    Plan.Stems = 11u; Plan.StandRadius = 0.26f; Plan.Splay = 0.58f; Plan.EdgeHeight = 0.70f;
    Plan.Areole.Radius = 0.0044f; Plan.Areole.Wool = DecodePigment(0x9A8E78u); Plan.Areole.Radials = 10u; Plan.Areole.Centrals = 2u; Plan.Areole.Radial = FormulateSpine(0.012f, 0.00045f, 0x7A6E62u, 0x4A4038u, 2u); Plan.Areole.Central = FormulateSpine(0.034f, 0.00080f, 0x6E6258u, 0x3E342Cu, 2u); Plan.Areole.Main = FormulateSpine(0.085f, 0.00110f, 0x6E6258u, 0x3A3028u, 3u); Plan.Areole.MainLean = 0.30f;
    // Funnels wrapped in golden wool
    Plan.Flower = FormulateCactusFlower(0.040f, 0.0150f, 11u, 2u, 0.026f, 0.0110f, 0xEAD8D0u, 0xF4E8E6u, 0xEFD0D2u, 50u); Plan.Flower.TubePigment = DecodePigment(0xB8925Au); Plan.Flower.ScaleCount = 26u; Plan.Flower.Scale.Tissue = TissueCategory::Wool; Plan.Flower.Scale.FootPigment = Plan.Flower.Scale.Pigment = DecodePigment(0xC89E60u); Plan.Flower.Scale.TipPigment = DecodePigment(0xDCBC84u);
    Plan.Flowers = 3u; Plan.FlowerTier = 1u; Plan.FlowerLift = 0.65f;
    Plan.Fruit = FormulateBerry(0.052f, 0.026f, 0x9AA060u, 0xB8A860u, 0xA89850u); Plan.Fruit.ThornCount = 90u; Plan.Fruit.Thorn = { .Length = 0.007f, .Radius = 0.0002f, .Sway = 0.4f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xC0A878u), .TipPigment = DecodePigment(0xD8C49Cu) }; Plan.Fruits = 1u;
    Plan.Root = { .TapLength = 0.40f, .TapSpread = 1.0f, .TapTip = 0.08f, .LateralCount = 14u, .LateralLength = 0.95f, .LateralRadius = 0.08f, .LateralDip = 0.2f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowPasacana(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 2.9f; Stem.Radius = 0.18f; Stem.FootRatio = 0.80f; Stem.WidestPosition = 0.35f; Stem.DomeShare = 0.10f; Stem.Ribs = 22u; Stem.RibDepth = 0.13f; Stem.RibPower = 1.5f; Stem.Spacing = 0.026f; Stem.CorkHeight = 0.30f; Stem.WoolPigment = DecodePigment(0xC8AE7Cu);
    PaintStem(Stem, 0x5E7C42u, 0x3E5832u, 0x7C9A4Cu, 0x84725Au);
    Plan.Areole.Radius = 0.0085f; Plan.Areole.Wool = DecodePigment(0xA8906Au); Plan.Areole.Radials = 11u; Plan.Areole.Centrals = 3u; Plan.Areole.Radial = FormulateSpine(0.040f, 0.00055f, 0xC89A52u, 0xE0C084u, 2u); Plan.Areole.Central = FormulateSpine(0.070f, 0.00080f, 0xBC8A42u, 0xDCB872u, 3u); Plan.Areole.Main = FormulateSpine(0.105f, 0.0010f, 0xB07C38u, 0xD8B066u, 3u); Plan.Areole.RadialSpread = 1.05f; Plan.Areole.SpreadNoise = 0.24f; Plan.Areole.MainLean = 0.55f;
    Plan.Arms = 1u; Plan.ArmFrom = 0.40f; Plan.ArmTo = 0.50f; Plan.ArmLength = 1.0f; Plan.ArmRadius = 0.11f;
    Plan.Flower = FormulateCactusFlower(0.072f, 0.016f, 12u, 3u, 0.044f, 0.017f, 0xDCD8B0u, 0xF6EFEAu, 0xEFD8DAu, 60u); Plan.Flower.TubePigment = DecodePigment(0x6E5A3Cu); Plan.Flower.ScaleCount = 16u; Plan.Flowers = 5u; Plan.FlowerTier = 5u; Plan.FlowerLift = 0.18f;
    Plan.Root = { .TapLength = 0.50f, .TapSpread = 1.0f, .TapTip = 0.15f, .LateralCount = 14u, .LateralLength = 1.5f, .LateralRadius = 0.16f, .LateralDip = 0.12f, .BranchCount = 5u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowSenita(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 2.15f; Stem.Radius = 0.068f; Stem.FootRatio = 0.65f; Stem.WidestPosition = 0.15f; Stem.DomeShare = 0.05f; Stem.Ribs = 6u; Stem.RibDepth = 0.28f; Stem.RibPower = 1.45f; Stem.Spacing = 0.024f; Stem.Tubercle = 0.04f; Stem.CorkHeight = 0.14f; Stem.Wander = 0.14f; Stem.WoolPigment = DecodePigment(0xC8C2B4u);
    PaintStem(Stem, 0x728E5Cu, 0x4E6844u, 0x8AA66Cu, 0x82745Eu);
    Plan.Stems = 9u; Plan.StandRadius = 0.28f; Plan.Splay = 0.48f; Plan.EdgeHeight = 0.72f;
    Plan.Areole.Radius = 0.0042f; Plan.Areole.Wool = DecodePigment(0x8E8474u); Plan.Areole.Radials = 6u; Plan.Areole.Centrals = 1u; Plan.Areole.Principal = true;
    Plan.Areole.Radial = FormulateSpine(0.010f, 0.0005f, 0x9E968Au, 0x5A5248u, 2u); Plan.Areole.Central = FormulateSpine(0.016f, 0.0007f, 0x948C80u, 0x4C443Cu, 2u); Plan.Areole.Main = FormulateSpine(0.020f, 0.0008f, 0x90887Cu, 0x443C34u, 2u);
    Plan.BeardFrom = 0.58f; Plan.BeardAreole = Plan.Areole; Plan.BeardAreole.Radials = 12u; Plan.BeardAreole.Centrals = 4u; Plan.BeardAreole.RadialSpread = 1.02f; Plan.BeardAreole.SpreadNoise = 0.42f;
    Plan.BeardAreole.Radial = FormulateSpine(0.115f, 0.00052f, 0xCFC9BEu, 0xA8A094u, 6u); Plan.BeardAreole.Radial.Sides = 3u; Plan.BeardAreole.Radial.Droop = 1.45f; Plan.BeardAreole.Radial.Sway = 0.44f; Plan.BeardAreole.Radial.Tissue = TissueCategory::Wool;
    Plan.BeardAreole.Central = Plan.BeardAreole.Radial; Plan.BeardAreole.Main = Plan.BeardAreole.Radial; Plan.BeardAreole.Main.Length = 0.135f;
    Plan.Flower = FormulateCactusFlower(0.028f, 0.0085f, 9u, 2u, 0.020f, 0.0095f, 0xE2C4CCu, 0xEAAEC0u, 0xF2D0DAu, 36u); Plan.Flowers = 4u; Plan.FlowerTier = 3u; Plan.FlowerLift = 0.35f;
    Plan.Fruit = FormulateBerry(0.026f, 0.012f, 0x9C3E38u, 0xC43632u, 0xAC2E2Au); Plan.Fruits = 2u;
    Plan.Root = { .TapLength = 0.42f, .TapSpread = 1.0f, .TapTip = 0.12f, .LateralCount = 14u, .LateralLength = 1.1f, .LateralRadius = 0.09f, .LateralDip = 0.18f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCardon(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 3.6f; Stem.Radius = 0.21f; Stem.FootRatio = 0.92f; Stem.WidestPosition = 0.20f; Stem.DomeShare = 0.09f; Stem.Ribs = 13u; Stem.RibDepth = 0.24f; Stem.RibPower = 1.55f; Stem.Spacing = 0.034f; Stem.Tubercle = 0.02f; Stem.CorkHeight = 0.55f; Stem.Wander = 0.05f;
    PaintStem(Stem, 0x74906Eu, 0x4C6A54u, 0x8EA878u, 0x837464u);
    Plan.Areole.Radius = 0.0095f; Plan.Areole.Wool = DecodePigment(0x6E6250u); Plan.Areole.Radials = 8u; Plan.Areole.Centrals = 2u; Plan.Areole.Principal = true; Plan.Areole.Radial = FormulateSpine(0.013f, 0.0008f, 0xB0A898u, 0x5E564Cu, 2u); Plan.Areole.Central = FormulateSpine(0.018f, 0.0010f, 0xA8A090u, 0x4E463Eu, 2u); Plan.Areole.Main = FormulateSpine(0.022f, 0.0012f, 0xA09888u, 0x463E36u, 2u);
    Plan.Arms = 6u; Plan.ArmSweep = 6.2f; Plan.ArmFrom = 0.16f; Plan.ArmTo = 0.34f; Plan.ArmLength = 2.7f; Plan.ArmRadius = 0.135f;
    Plan.Flower = FormulateCactusFlower(0.052f, 0.013f, 10u, 2u, 0.024f, 0.014f, 0xD8D8A0u, 0xF4F0E0u, 0xEFE8D4u, 50u); Plan.Flower.TubePigment = DecodePigment(0x8A7440u); Plan.Flower.ScaleCount = 14u;
    Plan.Flowers = 9u; Plan.FlowerTier = 3u; Plan.FlowerLift = 0.25f;
    Plan.Fruit = FormulateBerry(0.050f, 0.024f, 0xA07A40u, 0xB48A4Au, 0x9A7038u); Plan.Fruit.ThornCount = 90u; Plan.Fruit.Thorn = FormulateSpine(0.012f, 0.0004f, 0xC8A050u, 0xD8B468u, 2u); Plan.Fruits = 4u;
    Plan.Root = { .TapLength = 0.60f, .TapSpread = 1.0f, .TapTip = 0.18f, .LateralCount = 16u, .LateralLength = 1.8f, .LateralRadius = 0.20f, .LateralDip = 0.14f, .BranchCount = 5u, .Pigment = DecodePigment(0x7A6048u), .TipPigment = DecodePigment(0xA08864u) };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowCreepingDevil(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 1.45f; Stem.Radius = 0.034f; Stem.FootRatio = 0.80f; Stem.WidestPosition = 0.08f; Stem.DomeShare = 0.04f; Stem.Ribs = 11u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.4f; Stem.Spacing = 0.020f; Stem.Tubercle = 0.03f; Stem.CorkHeight = 0.25f; Stem.Wander = 0.0f;
    PaintStem(Stem, 0x8E9C78u, 0x6A7A5Au, 0x9CB07Cu, 0x8A7C66u);
    Plan.Creeping = true; Plan.Stems = 9u; Plan.StandRadius = 0.075f; Plan.Splay = 1.52f; Plan.EdgeHeight = 0.85f;
    Plan.Areole.Radius = 0.0045f; Plan.Areole.Wool = DecodePigment(0x9A9284u); Plan.Areole.Radials = 11u; Plan.Areole.Centrals = 4u; Plan.Areole.Radial = FormulateSpine(0.014f, 0.00060f, 0xD8D2C4u, 0xB8B0A2u, 2u); Plan.Areole.Central = FormulateSpine(0.026f, 0.0011f, 0xD0C8B8u, 0x9A9080u, 2u); Plan.Areole.Main = FormulateSpine(0.036f, 0.0019f, 0xDCD6C8u, 0xA8A090u, 3u); Plan.Areole.Main.Flatness = 0.40f; Plan.Areole.MainLean = 0.65f;
    Plan.Flower = FormulateCactusFlower(0.095f, 0.0105f, 11u, 2u, 0.030f, 0.0105f, 0xE8E0D0u, 0xF6F0E6u, 0xF0DCD8u, 44u); Plan.Flowers = 1u; Plan.FlowerTier = 3u; Plan.FlowerLift = 0.6f;
    Plan.Root = { .TapLength = 0.22f, .TapSpread = 0.9f, .TapTip = 0.08f, .LateralCount = 16u, .LateralLength = 0.55f, .LateralRadius = 0.06f, .LateralDip = 0.45f, .BranchCount = 5u };
    GrowCereus(Skin, Settings, Plan, Random);
}

void GrowOrganPipe(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    CereusPlan Plan {};
    BodyShape& Stem = Plan.Stem;
    Stem.Height = 2.5f; Stem.Radius = 0.076f; Stem.FootRatio = 0.55f; Stem.WidestPosition = 0.10f; Stem.DomeShare = 0.045f; Stem.Ribs = 14u; Stem.RibDepth = 0.17f; Stem.RibPower = 1.5f; Stem.Spacing = 0.030f; Stem.Tubercle = 0.02f; Stem.CorkHeight = 0.10f; Stem.Wander = 0.16f; Stem.Constriction = 0.05f; Stem.ConstrictionSpacing = 0.42f;
    PaintStem(Stem, 0x66804Au, 0x42583Au, 0x88A256u, 0x7E6E54u);
    Plan.Areole.Radius = 0.0056f; Plan.Areole.Wool = DecodePigment(0x7A3E24u); // 📝 Rust-brown wool, as in the cinematic archive
    Plan.Areole.Radials = 7u; Plan.Areole.Centrals = 1u; Plan.Areole.Principal = true; Plan.Areole.Radial = FormulateSpine(0.011f, 0.00045f, 0x7E7064u, 0x3A2E28u, 2u); Plan.Areole.Central = FormulateSpine(0.016f, 0.0006f, 0x6E6056u, 0x2E2420u, 2u); Plan.Areole.Main = FormulateSpine(0.022f, 0.0007f, 0x6E6056u, 0x2A201Cu, 2u);
    Plan.Stems = 13u; Plan.StandRadius = 0.34f; Plan.Splay = 0.62f; Plan.EdgeHeight = 0.72f;
    Plan.Flower = FormulateCactusFlower(0.050f, 0.012f, 10u, 2u, 0.026f, 0.012f, 0xD8C8B8u, 0xEBD6D8u, 0xE0BCC6u, 46u);
    Plan.Flowers = 4u; Plan.FlowerTier = 2u; Plan.FlowerLift = 0.30f;
    Plan.Fruit = FormulateBerry(0.050f, 0.024f, 0x7A6A3Au, 0xA8433Au, 0x94382Eu); Plan.Fruit.ThornCount = 50u; Plan.Fruit.Thorn = FormulateSpine(0.009f, 0.0004f, 0x8A7A64u, 0x5E4E40u, 2u); Plan.Fruits = 1u;
    Plan.Root = { .TapLength = 0.45f, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = 16u, .LateralLength = 1.3f, .LateralRadius = 0.09f, .LateralDip = 0.16f, .BranchCount = 4u };
    GrowCereus(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateColumnarCactusRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 9u> Rules
    {{
        { "browningia", GrowBrowningia },
        { "saguaro", GrowSaguaro },
        { "old_man_cactus", GrowOldManCactus },
        { "copao", GrowCopao },
        { "pasacana", GrowPasacana },
        { "senita", GrowSenita },
        { "cardon", GrowCardon },
        { "creeping_devil", GrowCreepingDevil },
        { "organ_pipe", GrowOrganPipe },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
