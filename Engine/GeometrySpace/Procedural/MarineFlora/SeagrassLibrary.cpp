/*============================================================================================================================================
                                                            SEAGRASSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Seagrasses: the only flowering plants that live and bloom in the open sea

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineRegister.h"
#include "Engine/GeometrySpace/Procedural/MarineFlora/ThallusFormulation.h"

#include <array>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    GROWTH RULES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Strap leaf of a seagrass: parallel veins, blunt tip, older tissue brown and overgrown.
[[nodiscard]] AxisShape FormulateGrassLeaf(float Length, float HalfWidth, float Veins, uint32_t FootPigment, uint32_t MiddlePigment, uint32_t TipPigment, uint32_t Rows)
{
    AxisShape Leaf = FormulateBlade(Length, HalfWidth, 0.00028f, { { 0.0f, 0.75f }, { 0.12f, 1.0f }, { 0.94f, 0.95f }, { 1.0f, 0.55f } }, FootPigment, MiddlePigment, TipPigment, Rows, 6u);
    Leaf.Veins = Veins; Leaf.Wander = 0.35f; Leaf.LengthSpread = 0.25f; Leaf.MottlePigment = DecodePigment(0x9A8E5Eu); Leaf.MottleShare = 0.16f; Leaf.MottleSize = 0.010f;
    AssignWaterCourse(Leaf, 1.0f, 1.0f, 1.3f);
    return Leaf;
}

// Leafy short shoot: leaves alternate out of a pale sheath.
[[nodiscard]] OrganPlan FormulateGrassShoot(float SheathLength, float SheathRadius, uint32_t SheathPigment, AxisShape Leaf, uint32_t Leaves)
{
    OrganPlan Shoot { .Shape = FormulateStipe(SheathLength, SheathRadius, SheathRadius * 0.9f, SheathPigment, SheathPigment, 7u, 10u) };
    Shoot.Shape.WidthCurve = { { 0.0f, 1.0f }, { 0.8f, 1.15f }, { 1.0f, 0.5f } }; Shoot.Shape.DepthCurve = { { 0.0f, 0.9f }, { 0.8f, 0.8f }, { 1.0f, 0.4f } };
    AssignWaterCourse(Shoot.Shape, 1.0f, 0.1f, 1.2f);
    Shoot.Arrays.push_back({ .Organ = Share({ .Shape = std::move(Leaf) }), .Order = ArrayOrder::Distichous, .Count = Leaves, .From = 0.40f, .Until = 0.93f, .FootAngle = 0.32f, .TipAngle = 0.12f, .AngleSpread = 0.08f, .LengthCurve = { { 0.0f, 0.70f }, { 0.5f, 1.0f }, { 1.0f, 0.75f } }, .LengthSpread = 0.2f });
    return Shoot;
}

// Zostera marina: Long, narrow ribbons in tufts of five from a creeping rhizome
OrganPlan FormulateEelgrass(const MarineSettings&, GrowthRandom&)
{
    return FormulateRhizome({ .Length = 0.62f, .Radius = 0.0022f, .Depth = 0.022f, .Pigment = 0x8E6A3Eu, .Shoot = Share(FormulateGrassShoot(0.075f, 0.0032f, 0xB8C080u, FormulateGrassLeaf(0.62f, 0.0042f, 7.0f, 0x7CA040u, 0x3E7A26u, 0x5E7A2Eu, 26u), 5u)), .Shoots = 13u, .Root = FormulateRootHair(0.075f, 0.0005f, 0xC8B48Au), .Roots = 26u, .Laterals = 3u, .LateralShare = 0.5f });
}

// Posidonia oceanica: Tufts of broad, dark ribbons on thick upright rhizomes wrapped in old fibre sheaths
OrganPlan FormulateNeptuneGrass(const MarineSettings&, GrowthRandom&)
{
    OrganPlan Shoot = FormulateGrassShoot(0.10f, 0.0078f, 0x7A5A32u, FormulateGrassLeaf(0.60f, 0.0058f, 15.0f, 0x6E9A48u, 0x2E6A28u, 0x6E6A34u, 26u), 7u);
    Shoot.Shape.Relief = 0.0010f; Shoot.Shape.ReliefSize = 0.005f; Shoot.Shape.Tissue = WoodyTissue; Shoot.Shape.Rows = 14u;
    return FormulateRhizome({ .Length = 0.50f, .Radius = 0.0060f, .Depth = 0.030f, .Pigment = 0x5E3E22u, .Shoot = Share(std::move(Shoot)), .Shoots = 9u, .Root = FormulateRootHair(0.13f, 0.0011f, 0x7A5A38u), .Roots = 16u, .Laterals = 3u, .LateralShare = 0.5f });
}

// Thalassia testudinum: Broad, sickle-shaped leaves with fine veins, grazed by green turtles
OrganPlan FormulateTurtleGrass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateGrassLeaf(0.27f, 0.0056f, 11.0f, 0x9AB85Au, 0x4A8A2Eu, 0x7E8A3Eu, 20u); Leaf.Bend = 0.45f;
    return FormulateRhizome({ .Length = 0.52f, .Radius = 0.0030f, .Depth = 0.035f, .Pigment = 0xB09A6Au, .Shoot = Share(FormulateGrassShoot(0.075f, 0.0046f, 0xC8C49Au, Leaf, 5u)), .Shoots = 11u, .Root = FormulateRootHair(0.11f, 0.0009f, 0xC8B890u), .Roots = 18u, .Laterals = 3u, .LateralShare = 0.55f });
}

// Syringodium filiforme: Round, spaghetti-like leaves, brittle and buoyant
OrganPlan FormulateManateeGrass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateStipe(0.32f, 0.0010f, 0.0007f, 0x9ABA5Au, 0x5A9A36u, 24u, 6u); Leaf.Tissue = BladeTissue; Leaf.Wander = 0.45f; Leaf.LengthSpread = 0.3f; AssignWaterCourse(Leaf, 1.0f, 1.0f, 1.3f);
    return FormulateRhizome({ .Length = 0.46f, .Radius = 0.0018f, .Depth = 0.018f, .Pigment = 0xB8A47Au, .Shoot = Share(FormulateGrassShoot(0.045f, 0.0024f, 0xC4C894u, Leaf, 4u)), .Shoots = 17u, .Root = FormulateRootHair(0.06f, 0.0005f, 0xD0C09Au), .Roots = 24u, .Laterals = 4u, .LateralShare = 0.55f });
}

// Halodule wrightii: Hair-fine flat leaves with a three-pointed tip, in dense low tufts
OrganPlan FormulateShoalGrass(const MarineSettings&, GrowthRandom&)
{
    return FormulateRhizome({ .Length = 0.34f, .Radius = 0.0011f, .Depth = 0.010f, .Pigment = 0xC0A87Eu, .Shoot = Share(FormulateGrassShoot(0.022f, 0.0014f, 0xC8C898u, FormulateGrassLeaf(0.145f, 0.0011f, 3.0f, 0x8AAE50u, 0x4E8A30u, 0x6E8A3Cu, 14u), 4u)), .Shoots = 19u, .Root = FormulateRootHair(0.035f, 0.0003f, 0xD0C09Au), .Roots = 24u, .Laterals = 4u, .LateralShare = 0.55f });
}

// Halophila ovalis: Pairs of oval, stalked leaves with cross veins, straight from the sand
OrganPlan FormulatePaddleGrass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Paddle = FormulateBlade(0.030f, 0.0085f, 0.00022f, { { 0.0f, 0.16f }, { 0.2f, 0.75f }, { 0.55f, 1.0f }, { 0.88f, 0.65f }, { 1.0f, 0.28f } }, 0x6AA03Eu, 0x4E8E34u, 0x7EB04Eu, 14u, 14u);
    Paddle.Midrib = 0.0005f; Paddle.MidribShare = 0.10f; Paddle.RibPigment = DecodePigment(0xA8CC78u); Paddle.RibShare = 0.8f; Paddle.Channel = 0.18f; Paddle.Bend = 0.35f; Paddle.Wander = 0.1f; Paddle.BandPigment = DecodePigment(0x8CBC5Cu); Paddle.BandShare = 0.30f; Paddle.BandCount = 11.0f;
    AxisShape Petiole = FormulateStipe(0.026f, 0.00065f, 0.0006f, 0xB8C48Au, 0x7EAA4Au, 6u, 6u); AssignWaterCourse(Petiole, 1.0f, 0.3f, 0.4f);
    OrganPlan Joint { .Shape = FormulateStipe(0.008f, 0.0011f, 0.0008f, 0xC8C898u, 0xB8C48Au, 5u, 6u) };
    Joint.Arrays.push_back({ .Organ = Share({ .Shape = Petiole, .Summit = Share({ .Shape = Paddle }) }), .Order = ArrayOrder::Opposite, .Count = 1u, .From = 0.6f, .Until = 0.6f, .FootAngle = 0.55f, .TipAngle = 0.55f, .AngleSpread = 0.2f });
    return FormulateRhizome({ .Length = 0.30f, .Radius = 0.0011f, .Depth = 0.006f, .Pigment = 0xD0C49Au, .Shoot = Share(std::move(Joint)), .Shoots = 13u, .Root = FormulateRootHair(0.030f, 0.0004f, 0xD8CCA8u), .Roots = 13u, .Laterals = 4u, .LateralShare = 0.6f });
}

// Enhalus acoroides: The largest tropical seagrass: metre-long tapes with rolled margins and coiled fruit stalks
OrganPlan FormulateTapeSeagrass(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Coil = FormulateStipe(0.24f, 0.0012f, 0.0011f, 0xA8B878u, 0x8AA050u, 46u, 6u); Coil.Bend = 15.0f; Coil.Wander = 0.2f;
    AxisShape Fruit = FormulateBladder(0.040f, 0.0135f, 0x7E8A3Eu, 0x9A9A50u, 0.3f, 0.2f); Fruit.Relief = 0.0020f; Fruit.ReliefSize = 0.0045f; Fruit.Rows = 16u; Fruit.Columns = 18u;
    OrganPlan Shoot = FormulateGrassShoot(0.075f, 0.0100f, 0x6A5636u, FormulateGrassLeaf(0.86f, 0.0078f, 19.0f, 0x6A9A40u, 0x3A7A2Au, 0x5E7A34u, 32u), 5u);
    Shoot.Arrays.push_back({ .Organ = Share({ .Shape = Coil, .Summit = Share({ .Shape = Fruit }) }), .Order = ArrayOrder::Spiral, .Count = 1u, .From = 0.75f, .Until = 0.75f, .FootAngle = 0.5f, .TipAngle = 0.5f, .SkipChance = 1.0f - 0.6f * Settings.Fertility });
    return FormulateRhizome({ .Length = 0.46f, .Radius = 0.0085f, .Depth = 0.030f, .Pigment = 0x4A3820u, .Shoot = Share(std::move(Shoot)), .Shoots = 6u, .Root = FormulateRootHair(0.16f, 0.0020f, 0xC0AE84u), .Roots = 14u, .Laterals = 2u, .LateralShare = 0.5f });
}

// Amphibolis antarctica: Wiry branched stems that carry small clusters of twisted, notched leaves
OrganPlan FormulateWireWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateGrassLeaf(0.040f, 0.0040f, 9.0f, 0x8AAA4Eu, 0x4E8634u, 0x748A40u, 9u); Leaf.Twist = 1.4f; Leaf.LengthSpread = 0.15f; Leaf.Steering = 0.4f;
    OrganPlan Tuft { .Shape = FormulateStipe(0.016f, 0.0016f, 0.0010f, 0x6A5A30u, 0x8A8A4Eu, 6u, 6u) };
    Tuft.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Spiral, .Count = 8u, .From = 0.15f, .Until = 0.95f, .FootAngle = 0.95f, .TipAngle = 0.35f, .AngleSpread = 0.2f });
    OrganPlan Side { .Shape = FormulateStipe(0.13f, 0.0009f, 0.0008f, 0x3E2E1Au, 0x5E4A2Au, 10u, 6u), .Summit = Share(Tuft) };
    AssignWaterCourse(Side.Shape, 1.0f, 0.4f, 0.7f); Side.Arrays.push_back({ .Organ = Share(Tuft), .Order = ArrayOrder::Distichous, .Count = 3u, .From = 0.35f, .Until = 0.9f, .FootAngle = 0.7f, .TipAngle = 0.6f });
    OrganPlan Stem { .Shape = FormulateStipe(0.46f, 0.0014f, 0.0010f, 0x2E2214u, 0x5A4628u, 26u, 6u), .Summit = Share(Tuft) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.5f, 0.8f); Stem.Shape.Wander = 0.35f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 9u, .From = 0.28f, .Until = 0.95f, .FootAngle = 0.7f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.5f } } });
    return FormulateRhizome({ .Length = 0.34f, .Radius = 0.0022f, .Depth = 0.016f, .Pigment = 0x4A341Cu, .Shoot = Share(std::move(Stem)), .Shoots = 5u, .Root = FormulateRootHair(0.07f, 0.0007f, 0x5E4626u), .Roots = 12u, .Laterals = 2u, .LateralShare = 0.6f });
}

// Phyllospadix scouleri: Emerald, wiry leaves that cling to bare rock in breaking waves
OrganPlan FormulateSurfgrass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateGrassLeaf(0.60f, 0.0016f, 3.0f, 0x6AA83Au, 0x2E8A2Au, 0x4A9A34u, 26u); AssignWaterCourse(Leaf, 0.42f, 1.0f, 1.9f); Leaf.Wander = 0.5f;
    return FormulateHoldfast({ .Radius = 0.060f, .Height = 0.028f, .HapteraTiers = 1u, .HapteraWhorl = 11u, .HapteraLength = 0.045f, .HapteraRadius = 0.0016f, .HapteraForks = 1u, .Pigment = 0x5E4626u, .Shoot = Share(FormulateGrassShoot(0.035f, 0.0030f, 0xB0B878u, Leaf, 4u)), .ShootTiers = 5u, .ShootWhorl = 9u, .OuterAngle = 1.15f, .InnerAngle = 0.25f, .ShootFrom = 0.3f, .Columns = 26u });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 9u> Entries
{{
    { "eelgrass", "Eelgrass", "Zostera marina", "Alismatales, Zosteraceae", "Seagrass meadows", "Cool northern hemisphere bays", "Long, narrow ribbons in tufts of five from a creeping rhizome", ShoreZone::Meadow, GroundCategory::Sand, 0.5f, 12.0f, 1.00f, &FormulateEelgrass },
    { "neptune_grass", "Neptune grass", "Posidonia oceanica", "Alismatales, Posidoniaceae", "Seagrass meadows", "Mediterranean endemic", "Tufts of broad, dark ribbons on thick upright rhizomes wrapped in old fibre sheaths", ShoreZone::Meadow, GroundCategory::Sand, 1.0f, 40.0f, 0.95f, &FormulateNeptuneGrass },
    { "turtle_grass", "Turtle grass", "Thalassia testudinum", "Alismatales, Hydrocharitaceae", "Seagrass meadows", "Caribbean and Gulf of Mexico", "Broad, sickle-shaped leaves with fine veins, grazed by green turtles", ShoreZone::Meadow, GroundCategory::Sand, 0.5f, 12.0f, 0.90f, &FormulateTurtleGrass },
    { "manatee_grass", "Manatee grass", "Syringodium filiforme", "Alismatales, Cymodoceaceae", "Seagrass meadows", "Caribbean and Gulf of Mexico", "Round, spaghetti-like leaves, brittle and buoyant", ShoreZone::Meadow, GroundCategory::Sand, 0.5f, 20.0f, 1.00f, &FormulateManateeGrass },
    { "shoal_grass", "Shoal grass", "Halodule wrightii", "Alismatales, Cymodoceaceae", "Seagrass meadows", "Tropical Atlantic, first on bare sand", "Hair-fine flat leaves with a three-pointed tip, in dense low tufts", ShoreZone::Meadow, GroundCategory::Sand, 0.0f, 5.0f, 0.95f, &FormulateShoalGrass },
    { "paddle_grass", "Dugong grass", "Halophila ovalis", "Alismatales, Hydrocharitaceae", "Seagrass meadows", "Indo-Pacific", "Pairs of oval, stalked leaves with cross veins, straight from the sand", ShoreZone::Meadow, GroundCategory::Sand, 0.0f, 60.0f, 0.60f, &FormulatePaddleGrass },
    { "tape_seagrass", "Tape seagrass", "Enhalus acoroides", "Alismatales, Hydrocharitaceae", "Seagrass meadows", "Coral Triangle and Indian Ocean", "The largest tropical seagrass: metre-long tapes with rolled margins and coiled fruit stalks", ShoreZone::Meadow, GroundCategory::Sand, 0.3f, 6.0f, 0.95f, &FormulateTapeSeagrass },
    { "wire_weed", "Wire weed", "Amphibolis antarctica", "Alismatales, Cymodoceaceae", "Seagrass meadows", "Southern and western Australia", "Wiry branched stems that carry small clusters of twisted, notched leaves", ShoreZone::Meadow, GroundCategory::Sand, 0.0f, 23.0f, 0.75f, &FormulateWireWeed },
    { "surfgrass", "Surfgrass", "Phyllospadix scouleri", "Alismatales, Zosteraceae", "Seagrass meadows", "Surf-swept Pacific coast of North America", "Emerald, wiry leaves that cling to bare rock in breaking waves", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 7.0f, 1.00f, &FormulateSurfgrass },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateSeagrasses() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
