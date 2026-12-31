/*============================================================================================================================================
                                                           GREENALGAELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Green algae: sheets, tubes, giant cells and the creeping siphons of the lagoon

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

// Ulva lactuca: Broad, ruffled sheets two cells thick, as bright as salad
OrganPlan FormulateSeaLettuce(const MarineSettings&, GrowthRandom&)
{
    AxisShape Sheet = FormulateBlade(0.175f, 0.062f, 0.00016f, { { 0.0f, 0.10f }, { 0.18f, 0.62f }, { 0.5f, 1.0f }, { 0.85f, 0.85f }, { 1.0f, 0.5f } }, 0x3E7A1Eu, 0x64A82Cu, 0x9CCB4Eu, 46u, 26u);
    Sheet.Ruffle = 0.42f; Sheet.RuffleCount = 5.0f; Sheet.RuffleReach = 1.6f; Sheet.Lobing = 0.20f; Sheet.LobeCount = 4.0f; Sheet.Wander = 0.7f; Sheet.LengthSpread = 0.35f; Sheet.Bullation = 0.0024f; Sheet.BullationSize = 0.022f; AssignWaterCourse(Sheet, 0.65f, 0.8f, 0.8f);
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.006f, .Pigment = 0x4A6A24u, .Shoot = Share({ .Shape = Sheet }), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 1.05f, .InnerAngle = 0.35f, .ShootFrom = 0.4f });
}

// Ulva intestinalis: Inflated, crinkled green tubes, constricted like an intestine
OrganPlan FormulateGutWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Tube = FormulateStipe(0.26f, 0.0052f, 0.0045f, 0x4E8A22u, 0xA8D25Au, 46u, 10u);
    AssignRoundSection(Tube, 0.0052f, { { 0.0f, 0.16f }, { 0.25f, 0.6f }, { 0.65f, 1.0f }, { 0.92f, 0.9f }, { 1.0f, 0.4f } }); Tube.Tissue = BladeTissue; Tube.Relief = 0.0020f; Tube.ReliefSize = 0.009f; Tube.Articulation = 0.22f; Tube.SegmentCount = 9.0f; Tube.SegmentPower = 3.0f; Tube.Wander = 0.9f; Tube.WanderCount = 3.5f; Tube.LengthSpread = 0.45f; AssignWaterCourse(Tube, 0.95f, 0.9f, 1.4f);
    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.006f, .Pigment = 0x4A6A24u, .Shoot = Share({ .Shape = Tube }), .ShootTiers = 3u, .ShootWhorl = 8u, .OuterAngle = 0.95f, .InnerAngle = 0.2f, .ShootFrom = 0.35f, .Columns = 22u });
}

// Codium fragile: Spongy, velvety, finger-thick cylinders that fork evenly in all directions
OrganPlan FormulateVelvetHorn(const MarineSettings&, GrowthRandom&)
{
    AxisShape Finger = FormulateStipe(0.046f, 0.0042f, 0.0040f, 0x1E3A16u, 0x4A7030u, 9u, 10u);
    Finger.WidthCurve = { { 0.0f, 0.82f }, { 0.6f, 0.92f }, { 1.0f, 1.4f } }; Finger.DepthCurve = { { 0.0f, 0.85f }, { 1.0f, 0.9f } }; Finger.Tissue = FilamentTissue; Finger.Relief = 0.00025f; Finger.ReliefSize = 0.0012f; Finger.Wander = 0.3f; AssignWaterCourse(Finger, 1.0f, 0.4f, 0.35f);
    AxisShape Tip = Finger; Tip.Length = 0.040f; AssignRoundSection(Tip, 0.0042f, { { 0.0f, 0.82f }, { 0.7f, 0.85f }, { 0.94f, 0.62f }, { 1.0f, 0.4f } });
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.010f, .Pigment = 0x2A4420u, .Shoot = FormulateForking({ .Segment = Finger, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.93f, .WidthRatio = 0.95f, .StrapAngle = 0.36f, .PlaneTurn = 1.0f, .EndChance = 0.05f }), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.65f, .InnerAngle = 0.55f, .ShootFrom = 0.55f });
}

// Caulerpa taxifolia: Flat, fern-like fronds with opposite upcurved pinnules along creeping stolons
OrganPlan FormulateKillerAlgae(const MarineSettings&, GrowthRandom&)
{
    AxisShape Pinnule = FormulateBlade(0.0125f, 0.00095f, 0.00045f, { { 0.0f, 0.75f }, { 0.5f, 1.0f }, { 1.0f, 0.16f } }, 0x3E9A26u, 0x62C038u, 0x98DC5Eu, 6u, 6u); Pinnule.Bend = 0.0f; Pinnule.Wander = 0.05f;
    OrganPlan Frond { .Shape = FormulateBlade(0.165f, 0.0016f, 0.0008f, { { 0.0f, 0.8f }, { 0.15f, 1.0f }, { 1.0f, 0.35f } }, 0x3A8A22u, 0x58B034u, 0x8ED456u, 60u, 6u) };
    Frond.Shape.Wander = 0.3f; AssignWaterCourse(Frond.Shape, 1.0f, 0.7f, 0.9f);
    Frond.Arrays.push_back({ .Organ = Share({ .Shape = Pinnule }), .Order = ArrayOrder::Opposite, .Count = 46u, .From = 0.12f, .Until = 0.985f, .FootAngle = 1.1f, .TipAngle = 0.65f, .AngleSpread = 0.05f, .LengthCurve = { { 0.0f, 0.5f }, { 0.25f, 1.0f }, { 0.75f, 0.85f }, { 1.0f, 0.3f } }, .LengthSpread = 0.05f, .Coplanar = true });
    return FormulateRhizome({ .Length = 0.34f, .Radius = 0.0015f, .Depth = -0.003f, .Pigment = 0x5AA83Au, .Tissue = HoldfastTissue, .Shoot = Share(std::move(Frond)), .Shoots = 8u, .Root = FormulateRootHair(0.030f, 0.0005f, 0xA8A070u), .Roots = 14u, .Laterals = 2u, .LateralShare = 0.62f });
}

// Caulerpa lentillifera: Upright spikes packed with translucent green beads on short stalks
OrganPlan FormulateSeaGrapes(const MarineSettings&, GrowthRandom&)
{
    AxisShape Bead = FormulateStipe(0.0036f, 0.00150f, 0.0011f, 0x4E9A2Eu, 0x9AD858u, 7u, 6u);
    AssignRoundSection(Bead, 0.00150f, { { 0.0f, 0.30f }, { 0.22f, 0.36f }, { 0.50f, 0.95f }, { 0.75f, 1.0f }, { 1.0f, 0.50f } }); Bead.Tissue = BladderTissue; Bead.Wander = 0.0f;
    OrganPlan Frond { .Shape = FormulateStipe(0.078f, 0.0013f, 0.0010f, 0x4A8A2Au, 0x7EC048u, 40u, 10u) };
    Frond.Shape.Wander = 0.35f; AssignWaterCourse(Frond.Shape, 1.0f, 0.5f, 0.6f);
    Frond.Arrays.push_back({ .Organ = Share({ .Shape = Bead }), .Order = ArrayOrder::Whorled, .Count = 25u, .WhorlSize = 5u, .From = 0.10f, .Until = 0.985f, .FootAngle = 1.35f, .TipAngle = 0.6f, .AngleSpread = 0.15f, .LengthSpread = 0.12f });
    return FormulateRhizome({ .Length = 0.20f, .Radius = 0.0013f, .Depth = -0.0025f, .Pigment = 0x6AAA48u, .Tissue = HoldfastTissue, .Shoot = Share(std::move(Frond)), .Shoots = 8u, .Root = FormulateRootHair(0.022f, 0.0005f, 0xA8A070u), .Roots = 10u, .Laterals = 2u, .LateralShare = 0.62f });
}

// Caulerpa prolifera: Smooth, undivided tongue-shaped blades, new ones sprouting from old
OrganPlan FormulateMediterraneanCaulerpa(const MarineSettings&, GrowthRandom&)
{
    AxisShape Young = FormulateBlade(0.050f, 0.0065f, 0.0004f, { { 0.0f, 0.18f }, { 0.35f, 0.9f }, { 0.8f, 1.0f }, { 1.0f, 0.45f } }, 0x4A9A2Au, 0x78C848u, 0xA8E070u, 12u, 10u); AssignWaterCourse(Young, 0.9f, 0.5f, 0.5f);
    OrganPlan Frond { .Shape = FormulateBlade(0.125f, 0.0088f, 0.0005f, { { 0.0f, 0.14f }, { 0.12f, 0.25f }, { 0.35f, 0.95f }, { 0.8f, 1.0f }, { 0.95f, 0.75f }, { 1.0f, 0.45f } }, 0x34801Eu, 0x54A832u, 0x82CA50u, 24u, 10u) };
    Frond.Shape.Wander = 0.45f; Frond.Shape.Twist = 0.5f; AssignWaterCourse(Frond.Shape, 1.0f, 0.7f, 0.8f);
    Frond.Arrays.push_back({ .Organ = Share({ .Shape = Young }), .Order = ArrayOrder::Distichous, .Count = 2u, .From = 0.55f, .Until = 0.9f, .FootAngle = 0.6f, .TipAngle = 0.4f, .AngleSpread = 0.2f, .SkipChance = 0.45f, .Coplanar = true });
    return FormulateRhizome({ .Length = 0.32f, .Radius = 0.0014f, .Depth = -0.003f, .Pigment = 0x5AA83Au, .Tissue = HoldfastTissue, .Shoot = Share(std::move(Frond)), .Shoots = 10u, .Root = FormulateRootHair(0.026f, 0.0005f, 0xA8A070u), .Roots = 14u, .Laterals = 2u, .LateralShare = 0.62f });
}

// Udotea flabellum: A leathery grey-green fan with growth zones on a short stalk
OrganPlan FormulateMermaidsFan(const MarineSettings&, GrowthRandom&)
{
    AxisShape Fan = FormulateBlade(0.105f, 0.060f, 0.0009f, { { 0.0f, 0.28f }, { 0.3f, 0.75f }, { 1.0f, 1.0f } }, 0x4E6A3Au, 0x6A8A4Eu, 0x92AE70u, 38u, 54u);
    Fan.Fan = 1.10f; Fan.Ruffle = 0.05f; Fan.RuffleCount = 5.0f; Fan.BandPigment = DecodePigment(0xB4C09Au); Fan.BandShare = 0.5f; Fan.BandCount = 10.0f; Fan.Wander = 0.15f; Fan.Tissue = CalcareousTissue;
    OrganPlan Stem { .Shape = FormulateStipe(0.048f, 0.0046f, 0.0040f, 0x8A8E66u, 0x74865Au, 9u, 14u), .Summit = Share({ .Shape = Fan }) };
    Stem.Shape.WidthCurve = { { 0.0f, 1.0f }, { 0.6f, 0.95f }, { 1.0f, 1.9f } }; Stem.Shape.DepthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.45f } }; Stem.Shape.Tissue = CalcareousTissue;
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.020f, .Pigment = 0xB0A67Eu, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.5f, .InnerAngle = 0.4f, .ShootFrom = 0.6f });
}

// Penicillus capitatus: A chalky stalk under a round brush of stiff green filaments
OrganPlan FormulateShavingBrush(const MarineSettings&, GrowthRandom&)
{
    AxisShape Bristle = FormulateFilament(0.040f, 0.00042f, 0x4E8038u, 0x92BC66u, 9u); Bristle.Wander = 0.35f; Bristle.LengthSpread = 0.2f;
    AxisShape Dome = FormulateStipe(0.014f, 0.0085f, 0.004f, 0x4E7A3Au, 0x5E8A44u, 10u, 26u);
    AssignRoundSection(Dome, 0.0085f, { { 0.0f, 0.60f }, { 0.35f, 1.0f }, { 0.75f, 0.75f }, { 1.0f, 0.22f } });
    OrganPlan Brush { .Shape = Dome };
    Brush.Arrays.push_back({ .Organ = Share({ .Shape = Bristle }), .Order = ArrayOrder::Whorled, .Count = 14u, .WhorlSize = 13u, .From = 0.06f, .Until = 0.97f, .FootAngle = 1.45f, .TipAngle = 0.2f, .AngleSpread = 0.2f });
    OrganPlan Stem { .Shape = FormulateStipe(0.068f, 0.0050f, 0.0050f, 0xA8AE88u, 0x8A9C6Cu, 10u, 14u), .Summit = Share(std::move(Brush)) };
    Stem.Shape.Tissue = CalcareousTissue; Stem.Shape.Relief = 0.0004f; Stem.Shape.ReliefSize = 0.003f;
    return FormulateHoldfast({ .Radius = 0.011f, .Height = 0.026f, .Pigment = 0xB0A67Eu, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.55f, .InnerAngle = 0.45f, .ShootFrom = 0.6f });
}

// Acetabularia acetabulum: A single giant cell: a white stalk with a ribbed parasol of about sixty rays
OrganPlan FormulateMermaidsWineglass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Cap = FormulateStipe(0.0026f, 0.0068f, 0.001f, 0x6AA84Eu, 0xA8D488u, 16u, 78u);
    AssignRoundSection(Cap, 0.0068f, { { 0.0f, 0.07f }, { 0.30f, 0.55f }, { 0.60f, 0.98f }, { 0.74f, 1.0f }, { 0.86f, 0.55f }, { 1.0f, 0.10f } });
    Cap.Rays = 32u; Cap.RayDepth = 0.00034f; Cap.Tissue = CalcareousTissue; Cap.LengthSpread = 0.0f; Cap.Wander = 0.0f; Cap.TipRise = -0.1f;
    AxisShape Stalk = FormulateStipe(0.052f, 0.00052f, 0.00045f, 0xC8CEB4u, 0xA8C48Eu, 14u, 6u); Stalk.Tissue = CalcareousTissue; Stalk.Wander = 0.35f; Stalk.LengthSpread = 0.3f; AssignWaterCourse(Stalk, 1.0f, 0.15f, 0.5f);
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.005f, .Pigment = 0xA8A888u, .Shoot = Share({ .Shape = Stalk, .Summit = Share({ .Shape = Cap }) }), .ShootTiers = 4u, .ShootWhorl = 6u, .OuterAngle = 0.75f, .InnerAngle = 0.15f, .ShootFrom = 0.3f, .Columns = 26u });
}

// Valonia ventricosa: Single cells as large as marbles, shining like dark green pearls
OrganPlan FormulateSailorsEyeball(const MarineSettings&, GrowthRandom&)
{
    AxisShape Eye = FormulateStipe(0.030f, 0.0150f, 0.01f, 0x1E4A2Eu, 0x3E7A4Au, 20u, 26u);
    AssignRoundSection(Eye, 0.0150f, { { 0.0f, 0.30f }, { 0.10f, 0.60f }, { 0.28f, 0.90f }, { 0.52f, 1.0f }, { 0.74f, 0.87f }, { 0.90f, 0.56f }, { 1.0f, 0.18f } }); Eye.Tissue = BladderTissue; Eye.Wander = 0.0f; Eye.Variation = 0.05f; Eye.LengthSpread = 0.0f; Eye.TipRise = 0.12f;
    return FormulateHoldfast({ .Radius = 0.026f, .Height = 0.007f, .Pigment = 0x5E6A48u, .Shoot = Share({ .Shape = Eye }), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 0.95f, .InnerAngle = 0.35f, .ShootFrom = 0.4f, .ShootCurve = { { 0.0f, 0.75f }, { 1.0f, 1.0f } }, .Columns = 22u });
}

// Chaetomorpha linum: Tangled, unbranched, wiry threads made of single file cells
OrganPlan FormulateSeaEmerald(const MarineSettings&, GrowthRandom&)
{
    AxisShape Thread = FormulateFilament(0.19f, 0.00052f, 0x2E7A2Eu, 0x7CC860u, 44u);
    Thread.Wander = 2.6f; Thread.WanderCount = 6.0f; Thread.LengthSpread = 0.4f; Thread.Articulation = 0.25f; Thread.SegmentCount = 44.0f; Thread.WidthCurve = {}; Thread.DepthCurve = {}; AssignWaterCourse(Thread, 0.35f, 0.4f, 0.8f);
    return FormulateHoldfast({ .Radius = 0.014f, .Height = 0.012f, .Pigment = 0x3E7A34u, .Shoot = Share({ .Shape = Thread }), .ShootTiers = 6u, .ShootWhorl = 11u, .OuterAngle = 1.4f, .InnerAngle = 0.2f, .ShootFrom = 0.2f, .Columns = 26u });
}

// Bryopsis plumosa: Dark, glossy, triangular plumes with branchlets that shorten to the tip
OrganPlan FormulateMossyFeatherWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Hair = FormulateFilament(0.0105f, 0.00022f, 0x1E5A2Au, 0x4E9A46u, 5u); Hair.Wander = 0.2f;
    OrganPlan Side { .Shape = FormulateFilament(0.052f, 0.00050f, 0x1A5026u, 0x3E8A3Eu, 20u) };
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Hair }), .Order = ArrayOrder::Opposite, .Count = 19u, .From = 0.18f, .Until = 0.97f, .FootAngle = 1.0f, .TipAngle = 0.6f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.25f } }, .Coplanar = true });
    OrganPlan Plume { .Shape = FormulateStipe(0.115f, 0.0010f, 0.0004f, 0x163E1Eu, 0x327A36u, 30u, 6u) };
    AssignWaterCourse(Plume.Shape, 1.0f, 0.6f, 0.7f); Plume.Shape.Wander = 0.3f;
    Plume.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 17u, .From = 0.20f, .Until = 0.97f, .FootAngle = 0.95f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.18f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.008f, .Height = 0.005f, .Pigment = 0x2A4A24u, .Shoot = Share(std::move(Plume)), .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.7f, .InnerAngle = 0.6f, .ShootFrom = 0.55f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 12u> Entries
{{
    { "sea_lettuce", "Sea lettuce", "Ulva lactuca", "Ulvales, Ulvaceae", "Green algae", "Coasts worldwide", "Broad, ruffled sheets two cells thick, as bright as salad", ShoreZone::Intertidal, GroundCategory::Rock, -1.0f, 10.0f, 0.95f, &FormulateSeaLettuce },
    { "gut_weed", "Gut weed", "Ulva intestinalis", "Ulvales, Ulvaceae", "Green algae", "Coasts and estuaries worldwide", "Inflated, crinkled green tubes, constricted like an intestine", ShoreZone::Estuary, GroundCategory::Rock, -2.0f, 3.0f, 1.00f, &FormulateGutWeed },
    { "velvet_horn", "Velvet horn", "Codium fragile", "Bryopsidales, Codiaceae", "Green algae", "Northwest Pacific; introduced worldwide", "Spongy, velvety, finger-thick cylinders that fork evenly in all directions", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 15.0f, 0.75f, &FormulateVelvetHorn },
    { "killer_algae", "Feather caulerpa", "Caulerpa taxifolia", "Bryopsidales, Caulerpaceae", "Green algae", "Tropical seas; invasive in the Mediterranean", "Flat, fern-like fronds with opposite upcurved pinnules along creeping stolons", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 50.0f, 0.80f, &FormulateKillerAlgae },
    { "sea_grapes", "Sea grapes", "Caulerpa lentillifera", "Bryopsidales, Caulerpaceae", "Green algae", "Indo-Pacific; farmed as umibudo", "Upright spikes packed with translucent green beads on short stalks", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 20.0f, 0.55f, &FormulateSeaGrapes },
    { "mediterranean_caulerpa", "Oval caulerpa", "Caulerpa prolifera", "Bryopsidales, Caulerpaceae", "Green algae", "Mediterranean and warm Atlantic", "Smooth, undivided tongue-shaped blades, new ones sprouting from old", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 20.0f, 0.80f, &FormulateMediterraneanCaulerpa },
    { "mermaids_fan", "Mermaid's fan", "Udotea flabellum", "Bryopsidales, Udoteaceae", "Green algae", "Tropical Atlantic lagoons", "A leathery grey-green fan with growth zones on a short stalk", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 30.0f, 0.30f, &FormulateMermaidsFan },
    { "shaving_brush", "Merman's shaving brush", "Penicillus capitatus", "Bryopsidales, Udoteaceae", "Green algae", "Caribbean lagoons and seagrass beds", "A chalky stalk under a round brush of stiff green filaments", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 30.0f, 0.40f, &FormulateShavingBrush },
    { "mermaids_wineglass", "Mermaid's wineglass", "Acetabularia acetabulum", "Dasycladales, Polyphysaceae", "Green algae", "Mediterranean rock pools and lagoons", "A single giant cell: a white stalk with a ribbed parasol of about sixty rays", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 10.0f, 0.40f, &FormulateMermaidsWineglass },
    { "sailors_eyeball", "Sailor's eyeballs", "Valonia ventricosa", "Cladophorales, Valoniaceae", "Green algae", "Tropical reefs worldwide", "Single cells as large as marbles, shining like dark green pearls", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 80.0f, 0.00f, &FormulateSailorsEyeball },
    { "sea_emerald", "Sea emerald", "Chaetomorpha linum", "Cladophorales, Cladophoraceae", "Green algae", "Lagoons and rock pools worldwide", "Tangled, unbranched, wiry threads made of single file cells", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 5.0f, 0.70f, &FormulateSeaEmerald },
    { "mossy_feather_weed", "Mossy feather weed", "Bryopsis plumosa", "Bryopsidales, Bryopsidaceae", "Green algae", "Temperate and warm harbours worldwide", "Dark, glossy, triangular plumes with branchlets that shorten to the tip", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 10.0f, 0.85f, &FormulateMossyFeatherWeed },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateGreenAlgae() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
