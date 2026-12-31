/*============================================================================================================================================
                                                              WRACKLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Wracks and Sargassum: shore belts of the cold coasts and drifting rafts of the tropics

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

// Strap between two forks of a wrack, with the midrib that sets Fucus apart.
[[nodiscard]] AxisShape FormulateWrackStrap(float Length, float HalfWidth, uint32_t FootPigment, uint32_t MiddlePigment, uint32_t TipPigment)
{
    AxisShape Strap = FormulateBlade(Length, HalfWidth, 0.0011f, { { 0.0f, 0.66f }, { 0.35f, 0.82f }, { 0.75f, 0.95f }, { 1.0f, 1.22f } }, FootPigment, MiddlePigment, TipPigment, 9u, 10u);
    Strap.DepthCurve = {}; Strap.Midrib = 0.0014f; Strap.MidribShare = 0.16f; Strap.RibPigment = DecodePigment(FootPigment); Strap.RibShare = 0.55f; Strap.Wander = 0.30f;
    AssignWaterCourse(Strap, 0.9f, 0.7f, 0.32f);
    return Strap;
}

// Swollen, warty fertile tip.
[[nodiscard]] AxisShape FormulateReceptacle(float Length, float HalfWidth, float HalfDepth, uint32_t FootPigment, uint32_t TipPigment)
{
    AxisShape Tip = FormulateBlade(Length, HalfWidth, HalfDepth, { { 0.0f, 0.62f }, { 0.35f, 1.0f }, { 0.75f, 0.85f }, { 1.0f, 0.22f } }, FootPigment, TipPigment, TipPigment, 9u, 10u);
    Tip.DepthCurve = { { 0.0f, 0.3f }, { 0.45f, 1.0f }, { 0.8f, 0.8f }, { 1.0f, 0.3f } }; Tip.Relief = 0.0007f; Tip.ReliefSize = 0.0032f; Tip.Tissue = ReceptacleTissue;
    return Tip;
}

// Fucus vesiculosus: Paired round vesicles on both sides of the midrib and heart-shaped swollen tips
OrganPlan FormulateBladderWrack(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Strap = FormulateWrackStrap(0.062f, 0.0085f, 0x3E3410u, 0x66581Au, 0x8C7C2Au);
    Strap.VesiclePairs = 1u; Strap.VesicleRadius = 0.0046f; Strap.Rows = 14u; Strap.Columns = 14u;
    AxisShape Tip = FormulateReceptacle(0.030f, 0.0080f, Blend(0.0012f, 0.0055f, Settings.Fertility), 0x7C6C24u, 0xB39A3Cu);
    return FormulateHoldfast({ .Radius = 0.015f, .Height = 0.010f, .Pigment = 0x3A2E14u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.90f, .WidthRatio = 0.90f, .StrapAngle = 0.38f, .PlaneTurn = 0.30f, .EndChance = 0.12f }), .ShootTiers = 1u, .ShootWhorl = 4u, .OuterAngle = 0.7f, .InnerAngle = 0.6f, .ShootFrom = 0.6f });
}

// Fucus serratus: Saw-toothed margins and flat straps without any vesicle
OrganPlan FormulateSerratedWrack(const MarineSettings&, GrowthRandom&)
{
    AxisShape Strap = FormulateWrackStrap(0.085f, 0.0130f, 0x4A3C12u, 0x74621Eu, 0x9A8830u);
    Strap.Lobing = 0.24f; Strap.LobeCount = 8.0f; Strap.LobePoint = 1.0f; Strap.Rows = 30u; Strap.MottlePigment = DecodePigment(0xA89848u); Strap.MottleShare = 0.18f; Strap.MottleSize = 0.0035f;
    AxisShape Tip = Strap; Tip.Length = 0.060f; Tip.WidthCurve = { { 0.0f, 0.66f }, { 0.5f, 0.9f }, { 1.0f, 0.35f } }; Tip.Rows = 22u;
    return FormulateHoldfast({ .Radius = 0.017f, .Height = 0.011f, .Pigment = 0x3A2E14u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.90f, .WidthRatio = 0.92f, .StrapAngle = 0.36f, .PlaneTurn = 0.25f, .EndChance = 0.10f }), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.6f, .InnerAngle = 0.5f, .ShootFrom = 0.6f });
}

// Fucus spiralis: Straps twisted around their midrib and round receptacles with a narrow sterile rim
OrganPlan FormulateSpiralWrack(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Strap = FormulateWrackStrap(0.045f, 0.0078f, 0x3E3A12u, 0x66641Eu, 0x8C8A32u);
    Strap.Twist = 1.5f; Strap.Rows = 12u; Strap.Channel = 0.25f;
    AxisShape Tip = FormulateReceptacle(0.024f, 0.0088f, Blend(0.0015f, 0.0066f, Settings.Fertility), 0x7A7228u, 0xA89C42u);
    return FormulateHoldfast({ .Radius = 0.012f, .Height = 0.009f, .Pigment = 0x3A2E14u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 4u, .LengthRatio = 0.88f, .WidthRatio = 0.93f, .StrapAngle = 0.42f, .PlaneTurn = 0.5f, .EndChance = 0.10f }), .ShootTiers = 2u, .ShootWhorl = 3u, .OuterAngle = 1.0f, .InnerAngle = 0.4f, .ShootFrom = 0.5f });
}

// Ascophyllum nodosum: Single egg-shaped bladders that swell inside the strap itself, one for every year
OrganPlan FormulateKnottedWrack(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Berry = FormulateStipe(0.016f, 0.0050f, 0.0040f, 0x8C7E28u, 0xC0AE48u, 7u, 6u);
    AssignRoundSection(Berry, 0.0050f, { { 0.0f, 0.25f }, { 0.4f, 0.9f }, { 0.75f, 1.0f }, { 1.0f, 0.5f } }); Berry.Tissue = ReceptacleTissue; Berry.Relief = 0.0004f; Berry.ReliefSize = 0.002f;
    const auto Stalked = Share({ .Shape = FormulateStipe(0.014f, 0.0010f, 0.0009f, 0x5E5418u, 0x7E7224u, 4u, 6u), .Summit = Share({ .Shape = Berry }) });
    AxisShape Tip = FormulateBlade(0.10f, 0.0036f, 0.0015f, { { 0.0f, 0.8f }, { 0.6f, 1.0f }, { 1.0f, 0.3f } }, 0x5A5018u, 0x746826u, 0x968A36u, 10u, 6u);
    AssignWaterCourse(Tip, 0.8f, 0.9f, 0.5f);
    std::shared_ptr<const OrganPlan> Next = Share({ .Shape = Tip });
    for (uint32_t Year = 0u; Year < 5u; ++Year)
    {
        OrganPlan Strap { .Shape = FormulateBlade(0.105f, 0.0050f, 0.0021f, { { 0.0f, 0.72f }, { 0.30f, 0.80f }, { 0.44f, 1.9f }, { 0.52f, 2.0f }, { 0.68f, 0.85f }, { 1.0f, 1.25f } }, 0x443A10u, 0x6A5E1Cu, 0x8A7E2Eu, 20u, 10u) };
        Strap.Shape.DepthCurve = { { 0.0f, 0.8f }, { 0.30f, 0.95f }, { 0.44f, 3.6f }, { 0.52f, 3.8f }, { 0.68f, 0.95f }, { 1.0f, 0.8f } };
        Strap.Shape.PigmentFrom = 0.8f - 0.18f * static_cast<float>(Year); Strap.Shape.PigmentUntil = Strap.Shape.PigmentFrom + 0.18f; Strap.Shape.Wander = 0.45f; AssignWaterCourse(Strap.Shape, 1.0f, 0.75f, 0.45f);
        Strap.Arrays.push_back({ .Organ = Stalked, .Order = ArrayOrder::Opposite, .Count = 2u, .From = 0.18f, .Until = 0.80f, .FootAngle = 1.0f, .TipAngle = 0.9f, .AngleSpread = 0.4f, .SkipChance = 1.0f - 0.75f * Settings.Fertility });
        Strap.Summit = Next; Strap.Straps = 2u; Strap.StrapAngle = 0.32f; Strap.PlaneTurn = 0.7f; Strap.EndChance = 0.16f; Strap.Terminal = Share({ .Shape = Tip });
        Next = Share(std::move(Strap));
    }
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.012f, .Pigment = 0x3A2E14u, .Shoot = Next, .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.7f, .InnerAngle = 0.6f, .ShootFrom = 0.6f });
}

// Pelvetia canaliculata: Short straps rolled into a gutter that holds water through days of drought
OrganPlan FormulateChannelledWrack(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Strap = FormulateWrackStrap(0.026f, 0.0036f, 0x3A3412u, 0x605A1Eu, 0x8A8434u);
    Strap.Midrib = 0.0f; Strap.RibShare = 0.0f; Strap.Channel = 1.15f; Strap.HalfDepth = 0.0007f; Strap.Rows = 8u; Strap.Bend = 0.25f;
    AxisShape Tip = FormulateReceptacle(0.013f, 0.0030f, Blend(0.0008f, 0.0024f, Settings.Fertility), 0x7E7628u, 0xAA9E44u);
    return FormulateHoldfast({ .Radius = 0.010f, .Height = 0.006f, .Pigment = 0x3A2E14u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 5u, .LengthRatio = 0.90f, .WidthRatio = 0.92f, .StrapAngle = 0.40f, .PlaneTurn = 0.5f, .EndChance = 0.10f }), .ShootTiers = 2u, .ShootWhorl = 6u, .OuterAngle = 1.1f, .InnerAngle = 0.35f, .ShootFrom = 0.4f });
}

// Himanthalia elongata: Mushroom-shaped buttons from which two-metre forked thongs rise in the second year
OrganPlan FormulateThongweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Thong = FormulateBlade(0.44f, 0.0052f, 0.0020f, { { 0.0f, 0.75f }, { 0.7f, 0.95f }, { 1.0f, 1.3f } }, 0x5C501Au, 0x857628u, 0xAE9C3Cu, 18u, 6u);
    Thong.DepthCurve = {}; Thong.Wander = 0.45f; Thong.LengthSpread = 0.25f; Thong.MottlePigment = DecodePigment(0x5A4C16u); Thong.MottleShare = 0.30f; Thong.MottleSize = 0.005f; AssignWaterCourse(Thong, 0.85f, 0.9f, 0.9f);
    AxisShape Tip = Thong; Tip.Length = 0.62f; Tip.WidthCurve = { { 0.0f, 0.75f }, { 0.6f, 0.8f }, { 1.0f, 0.2f } };
    AxisShape Button = FormulateStipe(0.024f, 0.0165f, 0.010f, 0x5A4E1Au, 0x7A6C26u, 12u, 18u);
    AssignRoundSection(Button, 0.0165f, { { 0.0f, 0.22f }, { 0.35f, 0.42f }, { 0.68f, 1.0f }, { 0.84f, 0.96f }, { 0.95f, 0.55f }, { 1.0f, 0.16f } });
    OrganPlan Cup { .Shape = Button, .Summit = FormulateForking({ .Segment = Thong, .Tip = Tip, .Levels = 3u, .LengthRatio = 0.92f, .WidthRatio = 0.88f, .StrapAngle = 0.24f, .PlaneTurn = 1.2f, .EndChance = 0.08f }) };
    return FormulateHoldfast({ .Radius = 0.040f, .Height = 0.012f, .Pigment = 0x4A3E1Au, .Shoot = Share(std::move(Cup)), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 0.55f, .InnerAngle = 0.15f, .ShootFrom = 0.45f, .Columns = 26u });
}

// Halidrys siliquosa: Pod-shaped bladders divided by cross walls, like the seed pods of a pea, on zigzag branches
OrganPlan FormulateSeaOak(const MarineSettings&, GrowthRandom&)
{
    AxisShape Pod = FormulateBlade(0.030f, 0.0036f, 0.0024f, { { 0.0f, 0.3f }, { 0.2f, 0.9f }, { 0.8f, 0.85f }, { 1.0f, 0.12f } }, 0x74561Cu, 0xA07C2Cu, 0xB8923Au, 20u, 10u);
    Pod.DepthCurve = { { 0.0f, 0.4f }, { 0.25f, 1.0f }, { 0.8f, 0.9f }, { 1.0f, 0.2f } }; Pod.Articulation = 0.22f; Pod.SegmentCount = 7.0f; Pod.SegmentPower = 6.0f; Pod.Tissue = BladderTissue;
    AxisShape Twig = FormulateBlade(0.045f, 0.0016f, 0.0007f, { { 0.0f, 0.8f }, { 0.7f, 1.0f }, { 1.0f, 0.3f } }, 0x5E4418u, 0x80621Fu, 0xA2802Eu, 8u, 6u);
    OrganPlan Side { .Shape = FormulateBlade(0.24f, 0.0024f, 0.0011f, { { 0.0f, 0.8f }, { 0.5f, 1.0f }, { 1.0f, 0.3f } }, 0x54390Fu, 0x76561Au, 0x9A7828u, 18u, 6u) };
    Side.Shape.Wander = 0.35f; AssignWaterCourse(Side.Shape, 0.9f, 0.7f, 0.6f);
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Twig }), .Order = ArrayOrder::Distichous, .Count = 12u, .From = 0.08f, .Until = 0.95f, .FootAngle = 0.75f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.5f } }, .Coplanar = true });
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Pod }), .Order = ArrayOrder::Distichous, .Count = 6u, .From = 0.25f, .Until = 0.9f, .FootAngle = 0.7f, .TipAngle = 0.5f, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateBlade(0.62f, 0.0040f, 0.0020f, { { 0.0f, 0.9f }, { 0.3f, 1.0f }, { 1.0f, 0.3f } }, 0x4A3210u, 0x6A4C18u, 0x8C6A24u, 30u, 10u) };
    Stem.Shape.Wander = 0.4f; AssignWaterCourse(Stem.Shape, 1.0f, 0.5f, 0.7f);
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 13u, .From = 0.10f, .Until = 0.95f, .FootAngle = 0.85f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.8f }, { 0.3f, 1.0f }, { 1.0f, 0.35f } }, .Coplanar = true });
    return FormulateHoldfast({ .Radius = 0.018f, .Height = 0.012f, .Pigment = 0x3E2C12u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 3u, .OuterAngle = 0.45f, .InnerAngle = 0.35f, .ShootFrom = 0.6f });
}

// Sargassum muticum: Washing-line branches hung with tiny round floats and small lance leaves
OrganPlan FormulateWireweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.028f, 0.0030f, 0.0004f, { { 0.0f, 0.2f }, { 0.35f, 1.0f }, { 0.7f, 0.85f }, { 1.0f, 0.08f } }, 0x5C481Au, 0x846A22u, 0xA88A32u, 9u, 6u);
    Leaf.Lobing = 0.25f; Leaf.LobeCount = 7.0f; Leaf.LobePoint = 1.0f; Leaf.Midrib = 0.0004f; Leaf.MidribShare = 0.12f; Leaf.Wander = 0.4f; AssignWaterCourse(Leaf, 0.1f, 0.8f, 0.5f);
    AxisShape Berry = FormulateBladder(0.0070f, 0.0026f, 0x9A7A28u, 0xC6A03Eu, 0.6f, 0.3f);
    const auto Float = Share({ .Shape = FormulateStipe(0.0065f, 0.0005f, 0.0005f, 0x7A5C1Eu, 0x9A7A28u, 4u, 6u), .Summit = Share({ .Shape = Berry }) });

    OrganPlan Side { .Shape = FormulateStipe(0.24f, 0.0009f, 0.0005f, 0x6A5220u, 0x94782Eu, 22u, 6u) };
    Side.Shape.Wander = 0.4f; AssignWaterCourse(Side.Shape, 0.7f, 0.9f, 0.8f);
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Spiral, .Count = 13u, .From = 0.06f, .Until = 0.97f, .FootAngle = 0.9f, .TipAngle = 0.5f, .AngleSpread = 0.3f });
    Side.Arrays.push_back({ .Organ = Float, .Order = ArrayOrder::Spiral, .Count = 12u, .From = 0.12f, .Until = 0.95f, .FootAngle = 1.1f, .TipAngle = 0.8f, .AngleSpread = 0.3f });
    OrganPlan Stem { .Shape = FormulateStipe(1.25f, 0.0024f, 0.0009f, 0x4E3A16u, 0x7E6426u, 60u, 6u) };
    Stem.Shape.Wander = 0.5f; Stem.Shape.WanderCount = 3.0f; AssignWaterCourse(Stem.Shape, 1.0f, 0.6f, 1.2f);
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Spiral, .Count = 30u, .From = 0.05f, .Until = 0.985f, .FootAngle = 1.0f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.55f }, { 0.35f, 1.0f }, { 1.0f, 0.25f } } });
    return FormulateHoldfast({ .Radius = 0.013f, .Height = 0.009f, .Pigment = 0x3E2C12u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 2u, .OuterAngle = 0.3f, .InnerAngle = 0.25f, .ShootFrom = 0.7f });
}

// Sargassum natans: Drifts for life without a holdfast; stalked floats tipped with a spike among narrow toothed leaves
OrganPlan FormulateGulfweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.050f, 0.0030f, 0.0004f, { { 0.0f, 0.2f }, { 0.35f, 1.0f }, { 0.7f, 0.85f }, { 1.0f, 0.08f } }, 0x8A6A1Eu, 0xB08C2Cu, 0xC9A440u, 9u, 6u);
    Leaf.Lobing = 0.35f; Leaf.LobeCount = 7.0f; Leaf.LobePoint = 1.0f; Leaf.Midrib = 0.0004f; Leaf.MidribShare = 0.12f; Leaf.Wander = 0.4f; AssignWaterCourse(Leaf, 0.1f, 0.8f, 0.5f);
    AxisShape Berry = FormulateBladder(0.0078f, 0.0034f, 0x9A7A28u, 0xC6A03Eu, 0.6f, 0.3f);
    const auto Float = Share({ .Shape = FormulateStipe(0.0065f, 0.0005f, 0.0005f, 0x7A5C1Eu, 0x9A7A28u, 4u, 6u), .Summit = Share({ .Shape = Berry }) });

    AxisShape Spike = FormulateFilament(0.0050f, 0.0005f, 0xB08C2Cu, 0xC9A440u, 4u);
    const auto Horned = Share({ .Shape = FormulateStipe(0.0080f, 0.0005f, 0.0005f, 0x8A6A1Eu, 0x9A7A28u, 4u, 6u), .Summit = Share({ .Shape = Berry, .Summit = Share({ .Shape = Spike }) }) });
    OrganPlan Side { .Shape = FormulateStipe(0.15f, 0.0010f, 0.0006f, 0x9A7626u, 0xB49034u, 20u, 6u) };
    Side.Shape.Wander = 0.9f;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Spiral, .Count = 15u, .From = 0.06f, .Until = 0.98f, .FootAngle = 1.0f, .TipAngle = 0.4f, .AngleSpread = 0.35f });
    Side.Arrays.push_back({ .Organ = Horned, .Order = ArrayOrder::Spiral, .Count = 9u, .From = 0.10f, .Until = 0.90f, .FootAngle = 1.2f, .TipAngle = 0.9f, .AngleSpread = 0.35f });
    OrganPlan Raft { .Shape = FormulateStipe(0.34f, 0.0015f, 0.0010f, 0x8A681Eu, 0xA6822Cu, 34u, 6u) };
    Raft.Launch = { .Position = { -0.16f, 0.0f, 0.13f }, .Heading = { 0.94f, 0.10f, 0.30f }, .Facing = { -0.30f, 0.0f, 0.94f } };
    Raft.Shape.Wander = 0.7f;
    Raft.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Spiral, .Count = 17u, .From = 0.03f, .Until = 0.97f, .FootAngle = 1.2f, .TipAngle = 0.6f, .AngleSpread = 0.3f, .LengthSpread = 0.3f });
    return Raft;
}

// Turbinaria ornata: Hard, top-shaped leaves with a double crown of spines, stacked like small turbans
OrganPlan FormulateCrownSargassum(const MarineSettings&, GrowthRandom&)
{
    AxisShape Spine = FormulateFilament(0.0022f, 0.0006f, 0x8E6E26u, 0x7A5418u, 4u); Spine.Tissue = StipeTissue; Spine.Wander = 0.1f;
    AxisShape Top = FormulateStipe(0.0150f, 0.0068f, 0.0055f, 0x7A5E20u, 0x9C7C30u, 11u, 14u);
    AssignRoundSection(Top, 0.0068f, { { 0.0f, 0.16f }, { 0.35f, 0.30f }, { 0.78f, 1.0f }, { 0.90f, 1.0f }, { 1.0f, 0.60f } }); Top.TipRise = -0.25f; Top.MottlePigment = DecodePigment(0x4A3410u); Top.MottleShare = 0.45f; Top.MottleSize = 0.0025f;
    OrganPlan Turban { .Shape = Top };
    Turban.Arrays.push_back({ .Organ = Share({ .Shape = Spine }), .Order = ArrayOrder::Whorled, .Count = 1u, .WhorlSize = 7u, .From = 0.82f, .Until = 0.82f, .FootAngle = 1.15f, .TipAngle = 1.15f });
    Turban.Arrays.push_back({ .Organ = Share({ .Shape = Spine }), .Order = ArrayOrder::Whorled, .Count = 1u, .WhorlSize = 5u, .From = 0.95f, .Until = 0.95f, .FootAngle = 0.4f, .TipAngle = 0.4f });
    OrganPlan Stem { .Shape = FormulateStipe(0.17f, 0.0030f, 0.0022f, 0x5A4218u, 0x7E6024u, 30u, 10u) };
    Stem.Shape.Wander = 0.2f; AssignWaterCourse(Stem.Shape, 1.0f, 0.2f, 0.4f);
    Stem.Arrays.push_back({ .Organ = Share(std::move(Turban)), .Order = ArrayOrder::Whorled, .Count = 12u, .WhorlSize = 4u, .From = 0.10f, .Until = 0.97f, .FootAngle = 1.3f, .TipAngle = 0.35f, .AngleSpread = 0.2f, .LengthCurve = { { 0.0f, 0.8f }, { 0.5f, 1.0f }, { 1.0f, 0.75f } } });
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.014f, .HapteraTiers = 1u, .HapteraWhorl = 7u, .HapteraLength = 0.035f, .HapteraRadius = 0.0018f, .HapteraForks = 1u, .Pigment = 0x5A4420u, .Shoot = Share(std::move(Stem)), .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.75f, .InnerAngle = 0.6f, .ShootFrom = 0.75f });
}

// Hormosira banksii: Strings of water-filled olive beads joined by narrow necks
OrganPlan FormulateNeptunesNecklace(const MarineSettings&, GrowthRandom&)
{
    AxisShape Beads = FormulateStipe(0.062f, 0.0065f, 0.0065f, 0x5A5220u, 0x9A8E3Cu, 30u, 10u);
    Beads.WidthCurve = {}; Beads.DepthCurve = {}; Beads.Articulation = 0.80f; Beads.SegmentCount = 5.0f; Beads.SegmentPower = 3.2f; Beads.Tissue = BladderTissue; Beads.Wander = 0.7f; Beads.Relief = 0.00025f; Beads.ReliefSize = 0.0018f; Beads.MottlePigment = DecodePigment(0xB6AA58u); Beads.MottleShare = 0.25f; Beads.MottleSize = 0.0018f; AssignWaterCourse(Beads, 0.35f, 0.7f, 0.7f);
    return FormulateHoldfast({ .Radius = 0.022f, .Height = 0.010f, .Pigment = 0x4A4018u, .Shoot = FormulateForking({ .Segment = Beads, .Tip = Beads, .Levels = 2u, .LengthRatio = 0.92f, .WidthRatio = 0.94f, .StrapAngle = 0.5f, .PlaneTurn = 1.1f, .EndChance = 0.1f }), .ShootTiers = 2u, .ShootWhorl = 6u, .OuterAngle = 1.2f, .InnerAngle = 0.45f, .ShootFrom = 0.4f, .Columns = 22u });
}

// Silvetia compressa: Slender forked branches without midrib or bladder, ending in pointed paired receptacles
OrganPlan FormulateGoldenRockweed(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Strap = FormulateWrackStrap(0.040f, 0.0032f, 0x54481Au, 0x7E6E28u, 0xAA9438u);
    Strap.Midrib = 0.0f; Strap.RibShare = 0.0f; Strap.HalfDepth = 0.0013f; Strap.Rows = 7u; Strap.Columns = 6u;
    AxisShape Tip = FormulateReceptacle(0.026f, 0.0028f, Blend(0.0012f, 0.0026f, Settings.Fertility), 0x9A8630u, 0xC8AE4Au); Tip.Columns = 6u; Tip.WidthCurve = { { 0.0f, 0.6f }, { 0.35f, 1.0f }, { 1.0f, 0.12f } };
    return FormulateHoldfast({ .Radius = 0.016f, .Height = 0.010f, .Pigment = 0x3E3214u, .Shoot = FormulateForking({ .Segment = Strap, .Tip = Tip, .Levels = 6u, .LengthRatio = 0.90f, .WidthRatio = 0.93f, .StrapAngle = 0.36f, .PlaneTurn = 0.6f, .EndChance = 0.10f }), .ShootTiers = 2u, .ShootWhorl = 4u, .OuterAngle = 0.95f, .InnerAngle = 0.35f, .ShootFrom = 0.5f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 12u> Entries
{{
    { "bladder_wrack", "Bladder wrack", "Fucus vesiculosus", "Fucales, Fucaceae", "Wracks and Sargassum", "North Atlantic and Baltic", "Paired round vesicles on both sides of the midrib and heart-shaped swollen tips", ShoreZone::Intertidal, GroundCategory::Rock, -2.0f, 2.0f, 0.80f, &FormulateBladderWrack },
    { "serrated_wrack", "Serrated wrack", "Fucus serratus", "Fucales, Fucaceae", "Wracks and Sargassum", "Northeast Atlantic, lower shore", "Saw-toothed margins and flat straps without any vesicle", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 2.5f, 0.80f, &FormulateSerratedWrack },
    { "spiral_wrack", "Spiral wrack", "Fucus spiralis", "Fucales, Fucaceae", "Wracks and Sargassum", "North Atlantic, upper shore", "Straps twisted around their midrib and round receptacles with a narrow sterile rim", ShoreZone::Intertidal, GroundCategory::Rock, -3.0f, -1.0f, 0.60f, &FormulateSpiralWrack },
    { "knotted_wrack", "Knotted wrack", "Ascophyllum nodosum", "Fucales, Fucaceae", "Wracks and Sargassum", "Sheltered North Atlantic shores", "Single egg-shaped bladders that swell inside the strap itself, one for every year", ShoreZone::Intertidal, GroundCategory::Rock, -2.0f, 1.0f, 0.90f, &FormulateKnottedWrack },
    { "channelled_wrack", "Channelled wrack", "Pelvetia canaliculata", "Fucales, Fucaceae", "Wracks and Sargassum", "Northeast Atlantic, highest algal belt", "Short straps rolled into a gutter that holds water through days of drought", ShoreZone::Intertidal, GroundCategory::Rock, -4.0f, -2.5f, 0.45f, &FormulateChannelledWrack },
    { "thongweed", "Thongweed", "Himanthalia elongata", "Fucales, Himanthaliaceae", "Wracks and Sargassum", "Exposed Northeast Atlantic", "Mushroom-shaped buttons from which two-metre forked thongs rise in the second year", ShoreZone::Intertidal, GroundCategory::Rock, -0.5f, 3.0f, 1.00f, &FormulateThongweed },
    { "sea_oak", "Sea oak", "Halidrys siliquosa", "Fucales, Sargassaceae", "Wracks and Sargassum", "Northeast Atlantic rock pools", "Pod-shaped bladders divided by cross walls, like the seed pods of a pea, on zigzag branches", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 12.0f, 0.80f, &FormulateSeaOak },
    { "wireweed", "Japanese wireweed", "Sargassum muticum", "Fucales, Sargassaceae", "Wracks and Sargassum", "Northwest Pacific; invasive in Europe and America", "Washing-line branches hung with tiny round floats and small lance leaves", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 10.0f, 1.00f, &FormulateWireweed },
    { "gulfweed", "Gulfweed", "Sargassum natans", "Fucales, Sargassaceae", "Wracks and Sargassum", "Sargasso Sea and tropical Atlantic", "Drifts for life without a holdfast; stalked floats tipped with a spike among narrow toothed leaves", ShoreZone::OpenOcean, GroundCategory::None, 0.0f, 1.0f, 0.90f, &FormulateGulfweed },
    { "crown_sargassum", "Turban weed", "Turbinaria ornata", "Fucales, Sargassaceae", "Wracks and Sargassum", "Tropical Pacific and Indian Ocean reefs", "Hard, top-shaped leaves with a double crown of spines, stacked like small turbans", ShoreZone::Lagoon, GroundCategory::Rock, 0.0f, 15.0f, 0.35f, &FormulateCrownSargassum },
    { "neptunes_necklace", "Neptune's necklace", "Hormosira banksii", "Fucales, Hormosiraceae", "Wracks and Sargassum", "Southern Australia and New Zealand", "Strings of water-filled olive beads joined by narrow necks", ShoreZone::Intertidal, GroundCategory::Rock, -2.0f, 0.5f, 0.50f, &FormulateNeptunesNecklace },
    { "golden_rockweed", "Golden rockweed", "Silvetia compressa", "Fucales, Fucaceae", "Wracks and Sargassum", "Oregon to Baja California", "Slender forked branches without midrib or bladder, ending in pointed paired receptacles", ShoreZone::Intertidal, GroundCategory::Rock, -1.5f, 0.0f, 0.70f, &FormulateGoldenRockweed },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateWracks() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
