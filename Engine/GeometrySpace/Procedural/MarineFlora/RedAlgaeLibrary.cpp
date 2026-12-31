/*============================================================================================================================================
                                                            REDALGAELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Red algae from the shore to the kelp understorey and the reef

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

// Palmaria palmata: Leathery hand-shaped blades with small leaflets sprouting from the lower margin
OrganPlan FormulateDulse(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaflet = FormulateBlade(0.050f, 0.0085f, 0.0004f, { { 0.0f, 0.18f }, { 0.5f, 1.0f }, { 1.0f, 0.4f } }, 0x5A1220u, 0x86203Au, 0xA8384Eu, 10u, 10u);
    Leaflet.Wander = 0.4f; AssignWaterCourse(Leaflet, 0.4f, 0.7f, 0.4f);
    AxisShape Finger = FormulateBlade(0.120f, 0.0170f, 0.0004f, { { 0.0f, 0.9f }, { 0.45f, 1.0f }, { 1.0f, 0.35f } }, 0x5A1220u, 0x8A2038u, 0xB04458u, 18u, 10u);
    Finger.PigmentFrom = 0.4f; Finger.Ruffle = 0.25f; Finger.RuffleCount = 2.5f; Finger.Wander = 0.4f; AssignWaterCourse(Finger, 0.5f, 0.9f, 0.7f);
    OrganPlan Palm { .Shape = FormulateBlade(0.115f, 0.040f, 0.0005f, { { 0.0f, 0.08f }, { 0.35f, 0.50f }, { 1.0f, 1.0f } }, 0x4E0E1Cu, 0x861E36u, 0xA8384Eu, 16u, 14u) };
    Palm.Shape.PigmentUntil = 0.4f; Palm.Shape.Wander = 0.3f; AssignWaterCourse(Palm.Shape, 0.9f, 0.5f, 0.5f); Palm.Summit = Share({ .Shape = Finger }); Palm.Straps = 4u; Palm.StrapAngle = 0.55f;
    Palm.Arrays.push_back({ .Organ = Share({ .Shape = Leaflet }), .Order = ArrayOrder::Distichous, .Count = 7u, .From = 0.12f, .Until = 0.85f, .FootAngle = 1.0f, .TipAngle = 0.8f, .AngleSpread = 0.3f, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.007f, .Pigment = 0x4A1420u, .Shoot = Share(std::move(Palm)), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 0.95f, .InnerAngle = 0.35f, .ShootFrom = 0.4f });
}

// Porphyra umbilicalis: One-cell-thick satin sheets, ruffled into a rosette around a central holdfast
OrganPlan FormulatePurpleLaver(const MarineSettings&, GrowthRandom&)
{
    AxisShape Sheet = FormulateBlade(0.125f, 0.045f, 0.00015f, { { 0.0f, 0.14f }, { 0.25f, 0.75f }, { 0.6f, 1.0f }, { 0.9f, 0.7f }, { 1.0f, 0.4f } }, 0x4E3A2Cu, 0x5E2E44u, 0x7E4258u, 40u, 22u);
    Sheet.Ruffle = 0.40f; Sheet.RuffleCount = 5.5f; Sheet.RuffleReach = 1.7f; Sheet.Lobing = 0.18f; Sheet.LobeCount = 3.0f; Sheet.Wander = 0.7f; Sheet.LengthSpread = 0.35f; AssignWaterCourse(Sheet, 0.35f, 0.9f, 0.9f);
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.006f, .Pigment = 0x42262Eu, .Shoot = Share({ .Shape = Sheet }), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 1.2f, .InnerAngle = 0.4f, .ShootFrom = 0.4f });
}

// Chondrus crispus: Tough fans of flat forks that shimmer violet at the tips under water
OrganPlan FormulateIrishMoss(const MarineSettings&, GrowthRandom&)
{
    AxisShape Strap = FormulateBlade(0.021f, 0.0036f, 0.0007f, { { 0.0f, 0.62f }, { 0.5f, 0.85f }, { 1.0f, 1.3f } }, 0x3E1018u, 0x6E1E30u, 0x7E4A86u, 7u, 10u);
    Strap.DepthCurve = {}; Strap.Channel = 0.3f; Strap.Wander = 0.35f; AssignWaterCourse(Strap, 0.9f, 0.3f, 0.2f);
    AxisShape Tip = Strap; Tip.Length = 0.015f; Tip.WidthCurve = { { 0.0f, 0.62f }, { 0.55f, 1.0f }, { 1.0f, 0.4f } };
    return FormulateHoldfast({ .Radius = 0.013f, .Height = 0.007f, .Pigment = 0x3A1018u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.86f, .WidthRatio = 0.95f, .StrapAngle = 0.50f, .PlaneTurn = 0.35f, .EndChance = 0.05f }), .ShootTiers = 2u, .ShootWhorl = 5u, .OuterAngle = 0.95f, .InnerAngle = 0.35f, .ShootFrom = 0.4f });
}

// Chondracanthus exasperatus: Broad rubbery blades covered with stubby papillae like terry cloth
OrganPlan FormulateTurkishTowel(const MarineSettings&, GrowthRandom&)
{
    AxisShape Papilla = FormulateStipe(0.0052f, 0.0012f, 0.0008f, 0x7A1C30u, 0xB04A58u, 4u, 6u);
    OrganPlan Towel { .Shape = FormulateBlade(0.30f, 0.062f, 0.0011f, { { 0.0f, 0.10f }, { 0.15f, 0.55f }, { 0.45f, 1.0f }, { 0.8f, 0.8f }, { 1.0f, 0.22f } }, 0x4A1020u, 0x7E1C34u, 0x9E3A50u, 40u, 22u) };
    Towel.Shape.Ruffle = 0.18f; Towel.Shape.RuffleCount = 3.0f; Towel.Shape.Wander = 0.35f; AssignWaterCourse(Towel.Shape, 0.6f, 0.9f, 0.9f);
    for (uint32_t File = 0u; File < 4u; ++File) Towel.Arrays.push_back({ .Organ = Share({ .Shape = Papilla }), .Order = ArrayOrder::Whorled, .Count = 11u, .WhorlSize = 7u, .From = 0.14f + 0.018f * static_cast<float>(File), .Until = 0.94f + 0.012f * static_cast<float>(File), .FootAngle = 1.5f, .TipAngle = 1.35f, .AngleSpread = 0.25f, .LengthSpread = 0.45f, .SkipChance = 0.12f });
    return FormulateHoldfast({ .Radius = 0.015f, .Height = 0.009f, .Pigment = 0x42121Eu, .Shoot = Share(std::move(Towel)), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.6f, .InnerAngle = 0.5f, .ShootFrom = 0.6f });
}

// Mazzaella splendens: Smooth heart-shaped blades whose layered cuticle flashes blue and violet
OrganPlan FormulateRainbowLeaf(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.24f, 0.060f, 0.0006f, { { 0.0f, 0.07f }, { 0.12f, 0.35f }, { 0.38f, 1.0f }, { 0.75f, 0.72f }, { 1.0f, 0.10f } }, 0x3E1428u, 0x54285Au, 0x4A4E96u, 32u, 18u);
    Leaf.Ruffle = 0.20f; Leaf.RuffleCount = 3.0f; Leaf.Channel = 0.2f; Leaf.MottlePigment = DecodePigment(0x3C6EA0u); Leaf.MottleShare = 0.55f; Leaf.MottleSize = 0.045f; Leaf.MarginPigment = DecodePigment(0x6E1E3Au); Leaf.MarginShare = 0.6f; Leaf.LengthSpread = 0.3f; AssignWaterCourse(Leaf, 0.7f, 0.9f, 0.9f);
    return FormulateHoldfast({ .Radius = 0.014f, .Height = 0.008f, .Pigment = 0x3A121Eu, .Shoot = Share({ .Shape = Leaf }), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 0.85f, .InnerAngle = 0.35f, .ShootFrom = 0.45f });
}

// Delesseria sanguinea: Rose-red leaves with a midrib and paired side veins, like a beech leaf
OrganPlan FormulateSeaBeech(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.135f, 0.024f, 0.00018f, { { 0.0f, 0.10f }, { 0.18f, 0.75f }, { 0.5f, 1.0f }, { 0.85f, 0.6f }, { 1.0f, 0.12f } }, 0x8A1838u, 0xC02E56u, 0xD8587Au, 36u, 18u);
    Leaf.Midrib = 0.0011f; Leaf.MidribShare = 0.07f; Leaf.RibPigment = DecodePigment(0x6E1028u); Leaf.RibShare = 0.95f; Leaf.Ruffle = 0.26f; Leaf.RuffleCount = 7.0f; Leaf.Bullation = 0.0014f; Leaf.BullationSize = 0.007f; Leaf.Wander = 0.35f; AssignWaterCourse(Leaf, 0.5f, 0.8f, 0.7f);
    OrganPlan Stem { .Shape = FormulateStipe(0.085f, 0.0017f, 0.0011f, 0x4E0E1Cu, 0x7A1830u, 16u, 6u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.3f, 0.4f); Stem.Summit = Share({ .Shape = Leaf });
    Stem.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Spiral, .Count = 5u, .From = 0.25f, .Until = 0.95f, .FootAngle = 0.8f, .TipAngle = 0.5f, .AngleSpread = 0.2f, .LengthSpread = 0.3f });
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.007f, .Pigment = 0x4A101Cu, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.65f, .InnerAngle = 0.55f, .ShootFrom = 0.6f });
}

// Plocamium cartilagineum: Zigzag branches with groups of comb-like branchlets turned to one side
OrganPlan FormulateCocksComb(const MarineSettings&, GrowthRandom&)
{
    AxisShape Tooth = FormulateBlade(0.0062f, 0.00050f, 0.00028f, { { 0.0f, 0.9f }, { 1.0f, 0.2f } }, 0xB0203Cu, 0xC83450u, 0xE06478u, 5u, 6u); Tooth.Bend = 0.4f; Tooth.Wander = 0.1f;
    OrganPlan Comb { .Shape = FormulateBlade(0.026f, 0.00075f, 0.0004f, { { 0.0f, 0.9f }, { 1.0f, 0.35f } }, 0x9A1A34u, 0xBC2A48u, 0xDA586Eu, 10u, 6u) };
    Comb.Shape.Wander = 0.3f; Comb.Arrays.push_back({ .Organ = Share({ .Shape = Tooth }), .Order = ArrayOrder::Secund, .Count = 7u, .From = 0.12f, .Until = 0.92f, .FootAngle = 0.9f, .TipAngle = 0.6f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.5f } }, .Coplanar = true });
    OrganPlan Side { .Shape = FormulateBlade(0.075f, 0.0011f, 0.0005f, { { 0.0f, 0.9f }, { 1.0f, 0.35f } }, 0x8A142Cu, 0xAE2440u, 0xD04A62u, 22u, 6u) };
    Side.Shape.Wander = 0.5f; Side.Arrays.push_back({ .Organ = Share(std::move(Comb)), .Order = ArrayOrder::Distichous, .Count = 11u, .From = 0.08f, .Until = 0.96f, .FootAngle = 0.9f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.8f }, { 0.4f, 1.0f }, { 1.0f, 0.5f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateBlade(0.135f, 0.0016f, 0.0007f, { { 0.0f, 0.9f }, { 1.0f, 0.4f } }, 0x740E24u, 0x9A1C36u, 0xC03A54u, 26u, 6u) };
    Stem.Shape.Wander = 0.45f; AssignWaterCourse(Stem.Shape, 1.0f, 0.4f, 0.4f);
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 10u, .From = 0.10f, .Until = 0.96f, .FootAngle = 0.85f, .TipAngle = 0.45f, .LengthCurve = { { 0.0f, 0.8f }, { 0.3f, 1.0f }, { 1.0f, 0.4f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.008f, .Height = 0.006f, .Pigment = 0x4A101Cu, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.65f, .InnerAngle = 0.55f, .ShootFrom = 0.6f });
}

// Asparagopsis taxiformis: Soft pink plumes like small fox tails on bare creeping stolons
OrganPlan FormulateLimuKohu(const MarineSettings&, GrowthRandom&)
{
    AxisShape Hair = FormulateFilament(0.0085f, 0.00018f, 0xB06A72u, 0xE0A6A6u, 4u);
    OrganPlan Twig { .Shape = FormulateFilament(0.030f, 0.00036f, 0xA0525Eu, 0xCE8A8Eu, 9u) };
    Twig.Arrays.push_back({ .Organ = Share({ .Shape = Hair }), .Order = ArrayOrder::Spiral, .Count = 13u, .From = 0.10f, .Until = 0.95f, .FootAngle = 0.9f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.5f } } });
    OrganPlan Plume { .Shape = FormulateStipe(0.125f, 0.0011f, 0.0005f, 0x8A3E4Cu, 0xB8707Au, 44u, 6u) };
    Plume.Shape.Wander = 0.35f; AssignWaterCourse(Plume.Shape, 1.0f, 0.6f, 0.8f);
    Plume.Arrays.push_back({ .Organ = Share(std::move(Twig)), .Order = ArrayOrder::Spiral, .Count = 46u, .From = 0.28f, .Until = 0.985f, .FootAngle = 1.0f, .TipAngle = 0.45f, .AngleSpread = 0.2f, .LengthCurve = { { 0.0f, 0.55f }, { 0.3f, 1.0f }, { 1.0f, 0.35f } } });
    return FormulateRhizome({ .Length = 0.16f, .Radius = 0.0010f, .Depth = -0.0025f, .Pigment = 0x8A4A50u, .Shoot = Share(std::move(Plume)), .Shoots = 5u, .Root = FormulateRootHair(0.008f, 0.0003f, 0x8A4A50u), .Roots = 10u, .Laterals = 1u, .LateralShare = 0.6f });
}

// Gracilaria parvispora: Crisp, cylindrical, bushy branches that taper to needle points
OrganPlan FormulateOgo(const MarineSettings&, GrowthRandom&)
{
    AxisShape Twig = FormulateStipe(0.065f, 0.00085f, 0.00018f, 0x7A3A28u, 0xC07A4Au, 10u, 6u); Twig.Wander = 0.55f; Twig.LengthSpread = 0.4f; AssignWaterCourse(Twig, 0.7f, 0.6f, 0.5f);
    OrganPlan Side { .Shape = FormulateStipe(0.13f, 0.0013f, 0.0004f, 0x6E2E26u, 0xA8603Eu, 18u, 6u) };
    Side.Shape.Wander = 0.5f; AssignWaterCourse(Side.Shape, 0.9f, 0.6f, 0.7f); Side.Arrays.push_back({ .Organ = Share({ .Shape = Twig }), .Order = ArrayOrder::Spiral, .Count = 9u, .From = 0.10f, .Until = 0.9f, .FootAngle = 0.7f, .TipAngle = 0.45f, .AngleSpread = 0.2f });
    OrganPlan Stem { .Shape = FormulateStipe(0.19f, 0.0018f, 0.0007f, 0x5E2422u, 0x8E4A34u, 24u, 6u) };
    Stem.Shape.Wander = 0.35f; AssignWaterCourse(Stem.Shape, 1.0f, 0.4f, 0.6f); Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Spiral, .Count = 9u, .From = 0.08f, .Until = 0.92f, .FootAngle = 0.75f, .TipAngle = 0.4f });
    return FormulateHoldfast({ .Radius = 0.008f, .Height = 0.006f, .Pigment = 0x5A2A24u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.6f, .InnerAngle = 0.5f, .ShootFrom = 0.55f });
}

// Botryocladia leptopoda: Mucilage-filled ruby vesicles crowded around cylindrical branches
OrganPlan FormulateSeaGrapeRed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Grape = FormulateBladder(0.0088f, 0.0030f, 0x9A1428u, 0xD8323Eu, 0.22f, 0.45f); Grape.Rows = 7u; Grape.Columns = 6u;
    OrganPlan Side { .Shape = FormulateStipe(0.115f, 0.0014f, 0.0009f, 0x6E1424u, 0x9A2234u, 40u, 10u) };
    Side.Shape.Wander = 0.4f; AssignWaterCourse(Side.Shape, 1.0f, 0.5f, 0.6f);
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Grape }), .Order = ArrayOrder::Whorled, .Count = 24u, .WhorlSize = 4u, .From = 0.05f, .Until = 0.985f, .FootAngle = 1.35f, .TipAngle = 0.6f, .AngleSpread = 0.2f, .LengthSpread = 0.25f });
    OrganPlan Stem = Side; Stem.Shape.Length = 0.17f; Stem.Shape.HalfWidth = 0.0017f; Stem.Shape.HalfDepth = 0.0017f; Stem.Arrays[0].Count = 30u;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Spiral, .Count = 6u, .From = 0.10f, .Until = 0.75f, .FootAngle = 0.8f, .TipAngle = 0.55f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.6f } } });
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.006f, .Pigment = 0x5A1420u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.55f, .InnerAngle = 0.45f, .ShootFrom = 0.6f });
}

// Constantinea simplex: A round blade like a saucer, pierced by the stalk that carries next year's cup
OrganPlan FormulateCupAndSaucer(const MarineSettings&, GrowthRandom&)
{
    AxisShape Saucer = FormulateStipe(0.0080f, 0.052f, 0.01f, 0x7E1830u, 0xAE3850u, 22u, 46u);
    AssignRoundSection(Saucer, 0.052f, { { 0.0f, 0.06f }, { 0.25f, 0.55f }, { 0.55f, 0.98f }, { 0.70f, 1.0f }, { 0.82f, 0.62f }, { 1.0f, 0.045f } });
    Saucer.Tissue = BladeTissue; Saucer.Relief = 0.0016f; Saucer.ReliefSize = 0.018f; Saucer.LengthSpread = 0.0f; Saucer.Wander = 0.0f; Saucer.MarginShare = 0.0f; Saucer.TipRise = 0.2f; Saucer.Rays = 9u; Saucer.RayDepth = 0.0009f;
    AxisShape Cup = Saucer; Cup.HalfWidth = 0.021f; Cup.HalfDepth = 0.021f; Cup.Length = 0.012f; Cup.FootPigment = DecodePigment(0x9A2A40u); Cup.TipPigment = DecodePigment(0xCC6478u); Cup.TipRise = -0.3f;
    OrganPlan Stem { .Shape = FormulateStipe(0.050f, 0.0036f, 0.0030f, 0x4E1420u, 0x6E1C2Eu, 14u, 10u) };
    Stem.Shape.Articulation = 0.15f; Stem.Shape.SegmentCount = 5.0f; Stem.Shape.Wander = 0.25f;
    AxisShape Neck = FormulateStipe(0.017f, 0.0026f, 0.0021f, 0x7E1830u, 0x9A2A40u, 6u, 10u); Neck.Wander = 0.1f;
    Stem.Summit = Share({ .Shape = Saucer, .Summit = Share({ .Shape = Neck, .Summit = Share({ .Shape = Cup }) }) });
    return FormulateHoldfast({ .Radius = 0.017f, .Height = 0.009f, .Pigment = 0x4A101Cu, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.75f, .InnerAngle = 0.55f, .ShootFrom = 0.6f });
}

// Gelidium corneum: Stiff, wiry, feathered fronds in dense tufts; the classic source of agar
OrganPlan FormulateAgarWeed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Pinna = FormulateBlade(0.012f, 0.00065f, 0.00035f, { { 0.0f, 0.7f }, { 0.5f, 1.0f }, { 1.0f, 0.35f } }, 0x5A1420u, 0x7E2030u, 0x9E3A44u, 5u, 6u);
    OrganPlan Side { .Shape = FormulateBlade(0.075f, 0.0010f, 0.0005f, { { 0.0f, 0.8f }, { 1.0f, 0.4f } }, 0x4A101Au, 0x6E1A2Au, 0x96323Eu, 24u, 6u) };
    Side.Shape.Wander = 0.25f; Side.Arrays.push_back({ .Organ = Share({ .Shape = Pinna }), .Order = ArrayOrder::Opposite, .Count = 14u, .From = 0.10f, .Until = 0.96f, .FootAngle = 0.9f, .TipAngle = 0.6f, .LengthCurve = { { 0.0f, 0.7f }, { 0.4f, 1.0f }, { 1.0f, 0.4f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateBlade(0.18f, 0.0015f, 0.0008f, { { 0.0f, 0.8f }, { 1.0f, 0.4f } }, 0x3A0C16u, 0x5E1624u, 0x862A36u, 30u, 6u) };
    Stem.Shape.Wander = 0.25f; AssignWaterCourse(Stem.Shape, 1.0f, 0.5f, 0.6f); Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 11u, .From = 0.18f, .Until = 0.96f, .FootAngle = 0.8f, .TipAngle = 0.45f, .LengthCurve = { { 0.0f, 0.9f }, { 0.3f, 1.0f }, { 1.0f, 0.35f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.007f, .Pigment = 0x3A0E16u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 6u, .OuterAngle = 0.7f, .InnerAngle = 0.6f, .ShootFrom = 0.55f });
}

// Halymenia floresii: Flame-shaped slippery fronds, cut into pointed lobes several times over
OrganPlan FormulateDragonsTongue(const MarineSettings&, GrowthRandom&)
{
    AxisShape Point = FormulateBlade(0.045f, 0.0052f, 0.00035f, { { 0.0f, 0.75f }, { 0.4f, 0.9f }, { 1.0f, 0.08f } }, 0xC02A3Eu, 0xDC4656u, 0xF07C80u, 9u, 6u); Point.Wander = 0.4f; Point.Ruffle = 0.3f; Point.RuffleCount = 2.0f;
    OrganPlan Lobe { .Shape = FormulateBlade(0.13f, 0.012f, 0.0004f, { { 0.0f, 0.6f }, { 0.35f, 1.0f }, { 1.0f, 0.10f } }, 0xA81E34u, 0xCC3448u, 0xE86470u, 22u, 10u) };
    Lobe.Shape.Ruffle = 0.35f; Lobe.Shape.RuffleCount = 4.0f; Lobe.Shape.Wander = 0.4f; AssignWaterCourse(Lobe.Shape, 0.4f, 0.8f, 0.6f);
    Lobe.Arrays.push_back({ .Organ = Share({ .Shape = Point }), .Order = ArrayOrder::Distichous, .Count = 10u, .From = 0.12f, .Until = 0.92f, .FootAngle = 0.95f, .TipAngle = 0.55f, .AngleSpread = 0.2f, .LengthCurve = { { 0.0f, 0.8f }, { 0.4f, 1.0f }, { 1.0f, 0.5f } }, .Coplanar = true });
    OrganPlan Frond { .Shape = FormulateBlade(0.25f, 0.022f, 0.0006f, { { 0.0f, 0.12f }, { 0.25f, 0.8f }, { 0.6f, 1.0f }, { 1.0f, 0.10f } }, 0x8E142Au, 0xB8283Eu, 0xDC5262u, 34u, 14u) };
    Frond.Shape.Ruffle = 0.3f; Frond.Shape.RuffleCount = 5.0f; Frond.Shape.Wander = 0.35f; AssignWaterCourse(Frond.Shape, 0.9f, 0.7f, 0.7f);
    Frond.Arrays.push_back({ .Organ = Share(std::move(Lobe)), .Order = ArrayOrder::Distichous, .Count = 9u, .From = 0.16f, .Until = 0.92f, .FootAngle = 0.95f, .TipAngle = 0.5f, .AngleSpread = 0.2f, .LengthCurve = { { 0.0f, 0.8f }, { 0.35f, 1.0f }, { 1.0f, 0.4f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.007f, .Pigment = 0x5A101Eu, .Shoot = Share(std::move(Frond)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.55f, .InnerAngle = 0.45f, .ShootFrom = 0.6f });
}

// Kappaphycus alvarezii: Thick, glassy, finger-like branches with irregular thorny side shoots
OrganPlan FormulateElkhornMoss(const MarineSettings&, GrowthRandom&)
{
    AxisShape Finger = FormulateStipe(0.052f, 0.0048f, 0.0040f, 0x6A5A1Eu, 0xA88A3Cu, 9u, 10u);
    Finger.WidthCurve = { { 0.0f, 0.85f }, { 0.6f, 0.95f }, { 1.0f, 1.35f } }; Finger.DepthCurve = { { 0.0f, 0.85f }, { 1.0f, 0.9f } }; Finger.Wander = 0.6f; Finger.Relief = 0.0005f; Finger.ReliefSize = 0.006f; Finger.Tissue = BladderTissue; AssignWaterCourse(Finger, 0.7f, 0.3f, 0.4f);
    AxisShape Tip = Finger; Tip.Length = 0.042f; AssignRoundSection(Tip, 0.0046f, { { 0.0f, 0.85f }, { 0.5f, 0.8f }, { 1.0f, 0.22f } });
    return FormulateHoldfast({ .Radius = 0.014f, .Height = 0.010f, .Pigment = 0x6A5A24u, .Shoot = FormulateForking({ .Segment = Finger, .Tip = Tip, .Levels = 4u, .LengthRatio = 0.90f, .WidthRatio = 0.86f, .StrapAngle = 0.52f, .StrapSpread = 0.25f, .PlaneTurn = 1.3f, .EndChance = 0.12f }), .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.95f, .InnerAngle = 0.8f, .ShootFrom = 0.5f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 14u> Entries
{{
    { "dulse", "Dulse", "Palmaria palmata", "Palmariales, Palmariaceae", "Red algae", "Cold North Atlantic", "Leathery hand-shaped blades with small leaflets sprouting from the lower margin", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 20.0f, 0.85f, &FormulateDulse },
    { "purple_laver", "Purple laver (nori)", "Porphyra umbilicalis", "Bangiales, Bangiaceae", "Red algae", "North Atlantic, upper shore", "One-cell-thick satin sheets, ruffled into a rosette around a central holdfast", ShoreZone::Intertidal, GroundCategory::Rock, -3.0f, 0.0f, 0.90f, &FormulatePurpleLaver },
    { "irish_moss", "Irish moss", "Chondrus crispus", "Gigartinales, Gigartinaceae", "Red algae", "North Atlantic", "Tough fans of flat forks that shimmer violet at the tips under water", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 20.0f, 0.45f, &FormulateIrishMoss },
    { "turkish_towel", "Turkish towel", "Chondracanthus exasperatus", "Gigartinales, Gigartinaceae", "Red algae", "Alaska to Baja California", "Broad rubbery blades covered with stubby papillae like terry cloth", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 20.0f, 0.80f, &FormulateTurkishTowel },
    { "rainbow_leaf", "Rainbow leaf", "Mazzaella splendens", "Gigartinales, Gigartinaceae", "Red algae", "Alaska to Baja California", "Smooth heart-shaped blades whose layered cuticle flashes blue and violet", ShoreZone::Subtidal, GroundCategory::Rock, -0.5f, 15.0f, 0.85f, &FormulateRainbowLeaf },
    { "sea_beech", "Sea beech", "Delesseria sanguinea", "Ceramiales, Delesseriaceae", "Red algae", "Northeast Atlantic, under kelp", "Rose-red leaves with a midrib and paired side veins, like a beech leaf", ShoreZone::Subtidal, GroundCategory::Rock, 1.0f, 30.0f, 0.80f, &FormulateSeaBeech },
    { "cocks_comb", "Red comb weed", "Plocamium cartilagineum", "Plocamiales, Plocamiaceae", "Red algae", "Temperate seas worldwide", "Zigzag branches with groups of comb-like branchlets turned to one side", ShoreZone::Subtidal, GroundCategory::Rock, 1.0f, 30.0f, 0.70f, &FormulateCocksComb },
    { "limu_kohu", "Limu kohu", "Asparagopsis taxiformis", "Bonnemaisoniales, Bonnemaisoniaceae", "Red algae", "Tropical and warm seas", "Soft pink plumes like small fox tails on bare creeping stolons", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 15.0f, 0.90f, &FormulateLimuKohu },
    { "ogo", "Ogo", "Gracilaria parvispora", "Gracilariales, Gracilariaceae", "Red algae", "Hawaii and the Indo-Pacific", "Crisp, cylindrical, bushy branches that taper to needle points", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 5.0f, 0.80f, &FormulateOgo },
    { "sea_grape_red", "Red sea grapes", "Botryocladia leptopoda", "Rhodymeniales, Rhodymeniaceae", "Red algae", "Indo-Pacific reefs", "Mucilage-filled ruby vesicles crowded around cylindrical branches", ShoreZone::Lagoon, GroundCategory::Rock, 3.0f, 40.0f, 0.60f, &FormulateSeaGrapeRed },
    { "cup_and_saucer", "Cup and saucer", "Constantinea simplex", "Gigartinales, Dumontiaceae", "Red algae", "Alaska to California", "A round blade like a saucer, pierced by the stalk that carries next year's cup", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 20.0f, 0.30f, &FormulateCupAndSaucer },
    { "agar_weed", "Agar weed", "Gelidium corneum", "Gelidiales, Gelidiaceae", "Red algae", "Bay of Biscay to Morocco", "Stiff, wiry, feathered fronds in dense tufts; the classic source of agar", ShoreZone::Subtidal, GroundCategory::Rock, 2.0f, 25.0f, 0.55f, &FormulateAgarWeed },
    { "dragons_tongue", "Dragon's tongue", "Halymenia floresii", "Halymeniales, Halymeniaceae", "Red algae", "Mediterranean, tropical Atlantic", "Flame-shaped slippery fronds, cut into pointed lobes several times over", ShoreZone::Subtidal, GroundCategory::Rock, 5.0f, 40.0f, 0.90f, &FormulateDragonsTongue },
    { "elkhorn_moss", "Elkhorn sea moss", "Kappaphycus alvarezii", "Gigartinales, Solieriaceae", "Red algae", "Coral Triangle; farmed for carrageenan", "Thick, glassy, finger-like branches with irregular thorny side shoots", ShoreZone::Lagoon, GroundCategory::Sand, 0.0f, 10.0f, 0.50f, &FormulateElkhornMoss },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateRedAlgae() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
