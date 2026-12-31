/*============================================================================================================================================
                                                         CALCIFIEDALGAELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Algae that harden with calcite or aragonite: corallines, maerl and Halimeda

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

// Corallina officinalis: Pink chalk segments with soft joints, branched like a feather
OrganPlan FormulateCoralWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Pinnule = FormulateStipe(0.0085f, 0.00050f, 0.00045f, 0xB06A7Eu, 0xE8C4C8u, 9u, 6u);
    Pinnule.Articulation = 0.42f; Pinnule.SegmentCount = 4.0f; Pinnule.Tissue = CalcareousTissue; Pinnule.Wander = 0.1f; Pinnule.BandPigment = DecodePigment(0xF4E4E0u); Pinnule.BandShare = 0.6f; Pinnule.BandCount = 4.0f;
    OrganPlan Side { .Shape = FormulateStipe(0.030f, 0.00072f, 0.0006f, 0xA05870u, 0xDCA8B2u, 28u, 6u) };
    Side.Shape.Articulation = 0.42f; Side.Shape.SegmentCount = 11.0f; Side.Shape.Tissue = CalcareousTissue; Side.Shape.BandPigment = DecodePigment(0xF4E4E0u); Side.Shape.BandShare = 0.6f; Side.Shape.BandCount = 11.0f;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Pinnule }), .Order = ArrayOrder::Opposite, .Count = 8u, .From = 0.14f, .Until = 0.95f, .FootAngle = 0.8f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.7f }, { 0.4f, 1.0f }, { 1.0f, 0.5f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateStipe(0.066f, 0.00095f, 0.0007f, 0x8E4660u, 0xD098A4u, 60u, 6u) };
    Stem.Shape.Articulation = 0.42f; Stem.Shape.SegmentCount = 22.0f; Stem.Shape.Tissue = CalcareousTissue; Stem.Shape.BandPigment = DecodePigment(0xF4E4E0u); Stem.Shape.BandShare = 0.6f; Stem.Shape.BandCount = 22.0f; Stem.Shape.Wander = 0.35f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Opposite, .Count = 10u, .From = 0.22f, .Until = 0.95f, .FootAngle = 0.75f, .TipAngle = 0.45f, .LengthCurve = { { 0.0f, 0.9f }, { 0.3f, 1.0f }, { 1.0f, 0.35f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.006f, .Pigment = 0xC08A98u, .Shoot = Share(std::move(Stem)), .ShootTiers = 2u, .ShootWhorl = 7u, .OuterAngle = 0.95f, .InnerAngle = 0.3f, .ShootFrom = 0.4f, .Columns = 22u });
}

// Amphiroa rigida: Needle-like chalk rods forked at wide angles, in rounded cushions
OrganPlan FormulateBrittleForkCoralline(const MarineSettings&, GrowthRandom&)
{
    AxisShape Rod = FormulateStipe(0.0115f, 0.00085f, 0.0008f, 0xA87080u, 0xE2C6C6u, 6u, 6u);
    Rod.WidthCurve = { { 0.0f, 0.55f }, { 0.12f, 1.0f }, { 0.85f, 0.95f }, { 1.0f, 1.2f } }; Rod.DepthCurve = { { 0.0f, 0.55f }, { 0.12f, 1.0f }, { 1.0f, 0.8f } }; Rod.Tissue = CalcareousTissue; Rod.Wander = 0.1f; Rod.BandPigment = DecodePigment(0xF6EAE6u); Rod.BandShare = 0.4f; Rod.BandCount = 1.0f;
    AxisShape Tip = Rod; AssignRoundSection(Tip, 0.00075f, { { 0.0f, 0.55f }, { 0.12f, 1.0f }, { 0.9f, 0.85f }, { 1.0f, 0.5f } });
    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.006f, .Pigment = 0xB88A92u, .Shoot = FormulateForking({ .Segment = Rod, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.96f, .WidthRatio = 0.94f, .StrapAngle = 0.58f, .StrapSpread = 0.14f, .PlaneTurn = 1.4f, .EndChance = 0.08f }), .ShootTiers = 2u, .ShootWhorl = 6u, .OuterAngle = 1.2f, .InnerAngle = 0.35f, .ShootFrom = 0.35f, .Columns = 22u });
}

// Phymatolithon calcareum: Loose, knobbly twigs of solid chalk that build living gravel banks
OrganPlan FormulateMaerl(const MarineSettings&, GrowthRandom&)
{
    AxisShape Knob = FormulateStipe(0.0105f, 0.0024f, 0.0021f, 0x8E4458u, 0xD69AA6u, 7u, 10u);
    Knob.WidthCurve = { { 0.0f, 0.95f }, { 0.5f, 0.9f }, { 1.0f, 1.35f } }; Knob.DepthCurve = { { 0.0f, 0.95f }, { 1.0f, 0.95f } }; Knob.Relief = 0.0006f; Knob.ReliefSize = 0.0035f; Knob.Tissue = CalcareousTissue; Knob.Wander = 0.4f;
    AxisShape Tip = Knob; Tip.Length = 0.0075f; AssignRoundSection(Tip, 0.0022f, { { 0.0f, 0.95f }, { 0.5f, 1.1f }, { 0.85f, 0.95f }, { 1.0f, 0.6f } });
    OrganPlan Gravel = FormulateHoldfast({ .Radius = 0.0095f, .Height = 0.017f, .Pigment = 0x9A5064u, .Shoot = FormulateForking({ .Segment = Knob, .Tip = Tip, .Levels = 2u, .LengthRatio = 0.85f, .WidthRatio = 0.86f, .StrapAngle = 0.6f, .StrapSpread = 0.2f, .PlaneTurn = 1.3f, .EndChance = 0.15f }), .ShootTiers = 4u, .ShootWhorl = 5u, .OuterAngle = 1.7f, .InnerAngle = 0.4f, .ShootFrom = 0.22f, .Columns = 18u });
    Gravel.Launch.Position.Z = 0.004f; Gravel.Shape.Tissue = CalcareousTissue;
    return Gravel;
}

// Halimeda opuntia: Chains of chalky ribbed plates like tiny prickly pears; their remains make coral sand
OrganPlan FormulateCactusAlgae(const MarineSettings&, GrowthRandom&)
{
    AxisShape Plate = FormulateBlade(0.0092f, 0.0052f, 0.0011f, { { 0.0f, 0.22f }, { 0.25f, 0.85f }, { 0.6f, 1.05f }, { 0.88f, 0.80f }, { 1.0f, 0.52f } }, 0x4E7A3Au, 0x74A050u, 0xA4C274u, 8u, 14u);
    Plate.DepthCurve = { { 0.0f, 0.55f }, { 0.3f, 1.0f }, { 1.0f, 0.55f } }; Plate.Tissue = CalcareousTissue; Plate.Wander = 0.25f; Plate.LengthSpread = 0.2f; Plate.MarginPigment = DecodePigment(0xE2E6C8u); Plate.MarginShare = 0.5f; Plate.Lobing = 0.10f; Plate.LobeCount = 2.0f;
    AxisShape Tip = Plate; Tip.WidthCurve = { { 0.0f, 0.22f }, { 0.25f, 0.85f }, { 0.65f, 1.05f }, { 0.9f, 0.75f }, { 1.0f, 0.38f } };

    return FormulateHoldfast({ .Radius = 0.016f, .Height = 0.010f, .Pigment = 0x9AA07Au, .Shoot = FormulateForking({ .Segment = Plate, .Tip = Tip, .Levels = 6u, .LengthRatio = 1.0f, .WidthRatio = 0.99f, .StrapAngle = 0.55f, .StrapSpread = 0.25f, .PlaneTurn = 1.1f, .EndChance = 0.10f }), .ShootTiers = 2u, .ShootWhorl = 6u, .OuterAngle = 1.25f, .InnerAngle = 0.4f, .ShootFrom = 0.35f, .Columns = 22u });
}

// Halimeda discoidea: Upright chains of coin-sized, thin, smooth green discs from one sandy holdfast
OrganPlan FormulateMoneyPlant(const MarineSettings&, GrowthRandom&)
{
    AxisShape Plate = FormulateBlade(0.0185f, 0.0125f, 0.0009f, { { 0.0f, 0.22f }, { 0.25f, 0.85f }, { 0.6f, 1.05f }, { 0.88f, 0.80f }, { 1.0f, 0.52f } }, 0x4A8A34u, 0x6EB048u, 0x9ACC66u, 8u, 14u);
    Plate.DepthCurve = { { 0.0f, 0.55f }, { 0.3f, 1.0f }, { 1.0f, 0.55f } }; Plate.Tissue = CalcareousTissue; Plate.Wander = 0.25f; Plate.LengthSpread = 0.2f; Plate.MarginPigment = DecodePigment(0xE2E6C8u); Plate.MarginShare = 0.5f; Plate.Lobing = 0.10f; Plate.LobeCount = 2.0f; AssignWaterCourse(Plate, 0.9f, 0.2f, 0.15f);
    AxisShape Tip = Plate; Tip.WidthCurve = { { 0.0f, 0.22f }, { 0.25f, 0.85f }, { 0.65f, 1.05f }, { 0.9f, 0.75f }, { 1.0f, 0.38f } };

    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.016f, .Pigment = 0xB0A67Eu, .Shoot = FormulateForking({ .Segment = Plate, .Tip = Tip, .Levels = 5u, .Straps = 2u, .LengthRatio = 0.97f, .WidthRatio = 0.96f, .StrapAngle = 0.48f, .StrapSpread = 0.2f, .PlaneTurn = 0.7f, .EndChance = 0.22f }), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.55f, .InnerAngle = 0.5f, .ShootFrom = 0.6f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 5u> Entries
{{
    { "coral_weed", "Coral weed", "Corallina officinalis", "Corallinales, Corallinaceae", "Calcified algae", "Temperate shores worldwide", "Pink chalk segments with soft joints, branched like a feather", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 20.0f, 0.25f, &FormulateCoralWeed },
    { "brittle_fork_coralline", "Brittle coralline", "Amphiroa rigida", "Corallinales, Lithophyllaceae", "Calcified algae", "Mediterranean and warm seas", "Needle-like chalk rods forked at wide angles, in rounded cushions", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 20.0f, 0.10f, &FormulateBrittleForkCoralline },
    { "maerl", "Maerl", "Phymatolithon calcareum", "Hapalidiales, Hapalidiaceae", "Calcified algae", "Northeast Atlantic and Mediterranean gravel beds", "Loose, knobbly twigs of solid chalk that build living gravel banks", ShoreZone::Subtidal, GroundCategory::Sand, 1.0f, 60.0f, 0.00f, &FormulateMaerl },
    { "cactus_algae", "Cactus algae", "Halimeda opuntia", "Bryopsidales, Halimedaceae", "Calcified algae", "Tropical reefs worldwide", "Chains of chalky ribbed plates like tiny prickly pears; their remains make coral sand", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 50.0f, 0.10f, &FormulateCactusAlgae },
    { "money_plant", "Money plant weed", "Halimeda discoidea", "Bryopsidales, Halimedaceae", "Calcified algae", "Tropical reefs and lagoons", "Upright chains of coin-sized, thin, smooth green discs from one sandy holdfast", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 60.0f, 0.30f, &FormulateMoneyPlant },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateCalcifiedAlgae() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
