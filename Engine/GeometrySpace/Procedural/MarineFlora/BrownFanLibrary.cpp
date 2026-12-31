/*============================================================================================================================================
                                                            BROWNFANLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Fans, ribbons and hollow balls among the brown algae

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

// Padina pavonica: Curled fans, chalk-dusted, with concentric hair bands and an inrolled rim
OrganPlan FormulatePeacocksTail(const MarineSettings&, GrowthRandom&)
{
    AxisShape Fan = FormulateBlade(0.080f, 0.060f, 0.0003f, { { 0.0f, 0.30f }, { 0.35f, 0.85f }, { 1.0f, 1.0f } }, 0x6A4E28u, 0x94703Cu, 0xB89458u, 40u, 58u);
    Fan.Fan = 1.35f; Fan.Channel = 0.42f; Fan.Ruffle = 0.10f; Fan.RuffleCount = 4.0f; Fan.BandPigment = DecodePigment(0xE2D2B0u); Fan.BandShare = 0.50f; Fan.BandCount = 9.0f; Fan.MarginPigment = DecodePigment(0x8A6A34u); Fan.MarginShare = 0.3f; Fan.Bend = -0.5f; Fan.Wander = 0.15f; Fan.LengthSpread = 0.3f;
    return FormulateHoldfast({ .Radius = 0.016f, .Height = 0.010f, .Pigment = 0x6A5630u, .Shoot = Share({ .Shape = Fan }), .ShootTiers = 2u, .ShootWhorl = 5u, .OuterAngle = 0.85f, .InnerAngle = 0.35f, .ShootFrom = 0.4f });
}

// Dictyota dichotoma: Thin, translucent ribbons that fork evenly in two all the way to rounded tips
OrganPlan FormulateForkweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Ribbon = FormulateBlade(0.026f, 0.0045f, 0.00022f, { { 0.0f, 0.68f }, { 0.4f, 0.85f }, { 1.0f, 1.25f } }, 0x5E4E1Eu, 0x8C7630u, 0xB6A04Cu, 7u, 10u);
    Ribbon.DepthCurve = {}; Ribbon.Wander = 0.35f; Ribbon.Twist = 0.35f; AssignWaterCourse(Ribbon, 0.8f, 0.6f, 0.25f);
    AxisShape Tip = Ribbon; Tip.Length = 0.020f; Tip.WidthCurve = { { 0.0f, 0.68f }, { 0.6f, 0.85f }, { 0.9f, 0.55f }, { 1.0f, 0.25f } };
    return FormulateHoldfast({ .Radius = 0.009f, .Height = 0.006f, .Pigment = 0x4E3E18u, .Shoot = FormulateForking({ .Segment = Ribbon, .Tip = Tip, .Levels = 6u, .LengthRatio = 0.90f, .WidthRatio = 0.90f, .StrapAngle = 0.40f, .PlaneTurn = 0.45f, .EndChance = 0.06f }), .ShootTiers = 2u, .ShootWhorl = 3u, .OuterAngle = 0.8f, .InnerAngle = 0.3f, .ShootFrom = 0.5f });
}

// Dictyopteris undulata: Forked, crisped blades with a strong midrib and a blue-green shimmer under water
OrganPlan FormulateNettedWingWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Ribbon = FormulateBlade(0.040f, 0.0085f, 0.00025f, { { 0.0f, 0.62f }, { 0.4f, 0.9f }, { 1.0f, 1.2f } }, 0x4A4422u, 0x66703Cu, 0x7E9A6Au, 18u, 14u);
    Ribbon.DepthCurve = {}; Ribbon.Midrib = 0.0008f; Ribbon.MidribShare = 0.12f; Ribbon.RibPigment = DecodePigment(0x5A3E18u); Ribbon.RibShare = 0.9f; Ribbon.Ruffle = 0.42f; Ribbon.RuffleCount = 3.5f; AssignWaterCourse(Ribbon, 0.8f, 0.6f, 0.3f);
    AxisShape Tip = Ribbon; Tip.Length = 0.034f; Tip.WidthCurve = { { 0.0f, 0.62f }, { 0.6f, 0.9f }, { 1.0f, 0.3f } };
    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.008f, .Pigment = 0x4E3E18u, .Shoot = FormulateForking({ .Segment = Ribbon, .Tip = Tip, .Levels = 4u, .LengthRatio = 0.92f, .WidthRatio = 0.94f, .StrapAngle = 0.42f, .PlaneTurn = 0.4f, .EndChance = 0.08f }), .ShootTiers = 2u, .ShootWhorl = 3u, .OuterAngle = 0.75f, .InnerAngle = 0.3f, .ShootFrom = 0.5f });
}

// Colpomenia sinuosa: Hollow, lobed, paper-thin balls that fill with gas and lift shellfish off the bottom
OrganPlan FormulateOysterThief(const MarineSettings&, GrowthRandom&)
{
    AxisShape Lobe = FormulateStipe(0.042f, 0.0230f, 0.020f, 0x7A6828u, 0xB4A04Au, 16u, 18u);
    AssignRoundSection(Lobe, 0.0230f, { { 0.0f, 0.36f }, { 0.25f, 0.85f }, { 0.55f, 1.0f }, { 0.85f, 0.72f }, { 1.0f, 0.25f } }); Lobe.Relief = 0.0062f; Lobe.ReliefSize = 0.018f; Lobe.Tissue = BladderTissue; Lobe.MottlePigment = DecodePigment(0x8E7C32u); Lobe.MottleShare = 0.4f; Lobe.MottleSize = 0.003f;
    OrganPlan Ball = FormulateHoldfast({ .Radius = 0.040f, .Height = 0.050f, .Pigment = 0x9A8838u, .Shoot = Share({ .Shape = Lobe }), .ShootTiers = 2u, .ShootWhorl = 5u, .OuterAngle = 1.35f, .InnerAngle = 0.5f, .ShootFrom = 0.4f, .ShootCurve = { { 0.0f, 1.0f }, { 1.0f, 0.85f } }, .Columns = 26u });
    Ball.Shape.Tissue = BladderTissue; Ball.Shape.Rows = 16u; Ball.Shape.Relief = 0.005f;
    return Ball;
}

// Stypopodium zonale: Split fans with dark growth zones that glow blue-green in sunlight
OrganPlan FormulateLeafyFlatTop(const MarineSettings&, GrowthRandom&)
{
    AxisShape Fan = FormulateBlade(0.155f, 0.070f, 0.0004f, { { 0.0f, 0.22f }, { 0.3f, 0.6f }, { 0.7f, 0.95f }, { 1.0f, 1.0f } }, 0x5E4A20u, 0x86743Au, 0x9CA068u, 38u, 46u);
    Fan.Fan = 0.62f; Fan.Ruffle = 0.09f; Fan.RuffleCount = 4.0f; Fan.Channel = 0.22f; Fan.BandPigment = DecodePigment(0x4A3C1Au); Fan.BandShare = 0.55f; Fan.BandCount = 7.0f; Fan.LengthSpread = 0.35f; AssignWaterCourse(Fan, 0.8f, 0.8f, 0.7f);
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.012f, .Pigment = 0x5A4822u, .Shoot = Share({ .Shape = Fan }), .ShootTiers = 3u, .ShootWhorl = 4u, .OuterAngle = 0.9f, .InnerAngle = 0.25f, .ShootFrom = 0.4f });
}

// Desmarestia ligulata: Flat, strictly opposite branching in one plane; the cells hold sulphuric acid
OrganPlan FormulateSeaSorrel(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaflet = FormulateBlade(0.060f, 0.0052f, 0.0003f, { { 0.0f, 0.25f }, { 0.45f, 1.0f }, { 1.0f, 0.08f } }, 0x5E4618u, 0x86662Au, 0xAE8C40u, 12u, 6u);
    Leaflet.Lobing = 0.45f; Leaflet.LobeCount = 9.0f; Leaflet.LobePoint = 1.0f; Leaflet.Wander = 0.3f; AssignWaterCourse(Leaflet, 0.1f, 0.8f, 0.3f);
    OrganPlan Side { .Shape = FormulateBlade(0.26f, 0.0070f, 0.0004f, { { 0.0f, 0.25f }, { 0.4f, 1.0f }, { 1.0f, 0.12f } }, 0x5A4216u, 0x7E6026u, 0xA6843Au, 26u, 6u) };
    AssignWaterCourse(Side.Shape, 0.3f, 0.9f, 0.6f); Side.Shape.Wander = 0.3f;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Leaflet }), .Order = ArrayOrder::Opposite, .Count = 13u, .From = 0.08f, .Until = 0.96f, .FootAngle = 0.95f, .TipAngle = 0.55f, .LengthCurve = { { 0.0f, 0.6f }, { 0.35f, 1.0f }, { 1.0f, 0.3f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateBlade(0.85f, 0.0100f, 0.0010f, { { 0.0f, 0.4f }, { 0.3f, 1.0f }, { 1.0f, 0.15f } }, 0x4E3812u, 0x70541Eu, 0x9A7A34u, 46u, 10u) };
    AssignWaterCourse(Stem.Shape, 0.9f, 0.9f, 0.9f); Stem.Shape.Midrib = 0.0010f; Stem.Shape.Wander = 0.3f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Opposite, .Count = 16u, .From = 0.08f, .Until = 0.97f, .FootAngle = 0.95f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.6f }, { 0.3f, 1.0f }, { 1.0f, 0.2f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.016f, .Height = 0.012f, .Pigment = 0x4A3614u, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0040f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 6u> Entries
{{
    { "peacocks_tail", "Peacock's tail", "Padina pavonica", "Dictyotales, Dictyotaceae", "Brown fans and ribbons", "Mediterranean, warm Atlantic", "Curled fans, chalk-dusted, with concentric hair bands and an inrolled rim", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 20.0f, 0.45f, &FormulatePeacocksTail },
    { "forkweed", "Brown forkweed", "Dictyota dichotoma", "Dictyotales, Dictyotaceae", "Brown fans and ribbons", "Temperate and warm seas worldwide", "Thin, translucent ribbons that fork evenly in two all the way to rounded tips", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 30.0f, 0.85f, &FormulateForkweed },
    { "netted_wing_weed", "Netted wing weed", "Dictyopteris undulata", "Dictyotales, Dictyotaceae", "Brown fans and ribbons", "Warm Pacific coasts", "Forked, crisped blades with a strong midrib and a blue-green shimmer under water", ShoreZone::Subtidal, GroundCategory::Rock, 1.0f, 20.0f, 0.80f, &FormulateNettedWingWeed },
    { "oyster_thief", "Oyster thief", "Colpomenia sinuosa", "Ectocarpales, Scytosiphonaceae", "Brown fans and ribbons", "Temperate and tropical seas worldwide", "Hollow, lobed, paper-thin balls that fill with gas and lift shellfish off the bottom", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 10.0f, 0.20f, &FormulateOysterThief },
    { "leafy_flat_top", "Leafy flat-top weed", "Stypopodium zonale", "Dictyotales, Dictyotaceae", "Brown fans and ribbons", "Caribbean and tropical Atlantic", "Split fans with dark growth zones that glow blue-green in sunlight", ShoreZone::Lagoon, GroundCategory::Rock, 1.0f, 30.0f, 0.70f, &FormulateLeafyFlatTop },
    { "sea_sorrel", "Flattened acid kelp", "Desmarestia ligulata", "Desmarestiales, Desmarestiaceae", "Brown fans and ribbons", "Temperate coasts of both hemispheres", "Flat, strictly opposite branching in one plane; the cells hold sulphuric acid", ShoreZone::Subtidal, GroundCategory::Rock, 2.0f, 25.0f, 0.95f, &FormulateSeaSorrel },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateBrownFans() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
