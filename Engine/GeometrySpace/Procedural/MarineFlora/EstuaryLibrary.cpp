/*============================================================================================================================================
                                                             ESTUARYLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Brackish and tidal plants: pondweeds, stonewort, glasswort, cordgrass and mangrove seedlings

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

// Ruppia maritima: Thread-like leaves and fan-stalked black fruits on branching stems
OrganPlan FormulateWidgeonGrass(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.070f, 0.00055f, 0.0002f, { { 0.0f, 1.0f }, { 0.8f, 0.8f }, { 1.0f, 0.2f } }, 0x5E8A34u, 0x4A7E2Cu, 0x7A9A44u, 12u, 6u); Leaf.Wander = 0.4f; AssignWaterCourse(Leaf, 0.9f, 0.9f, 0.7f);
    AxisShape Seed = FormulateBladder(0.0032f, 0.0012f, 0x4A3A22u, 0x2A2218u, 0.3f, 0.3f); Seed.Rows = 6u; Seed.Columns = 6u;
    OrganPlan Umbel { .Shape = FormulateStipe(0.040f, 0.0004f, 0.0004f, 0x7A9A44u, 0x8AA850u, 8u, 6u) };
    Umbel.Arrays.push_back({ .Organ = Share({ .Shape = FormulateStipe(0.014f, 0.00022f, 0.0002f, 0x7A9A44u, 0x8AA850u, 4u, 6u), .Summit = Share({ .Shape = Seed }) }), .Order = ArrayOrder::Whorled, .Count = 1u, .WhorlSize = 4u, .From = 0.97f, .Until = 0.97f, .FootAngle = 0.5f, .TipAngle = 0.5f, .AngleSpread = 0.15f });
    OrganPlan Side { .Shape = FormulateStipe(0.115f, 0.00060f, 0.0004f, 0x8A8A4Au, 0x6E9A40u, 16u, 6u) };
    AssignWaterCourse(Side.Shape, 1.0f, 0.6f, 0.7f); Side.Shape.Wander = 0.45f;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Distichous, .Count = 8u, .From = 0.1f, .Until = 0.96f, .FootAngle = 0.5f, .TipAngle = 0.3f });
    OrganPlan Stem { .Shape = FormulateStipe(0.30f, 0.00085f, 0.0005f, 0x8A7E4Au, 0x6E9A40u, 30u, 6u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.6f, 1.0f); Stem.Shape.Wander = 0.5f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 7u, .From = 0.12f, .Until = 0.92f, .FootAngle = 0.6f, .TipAngle = 0.4f });
    Stem.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Distichous, .Count = 9u, .From = 0.08f, .Until = 0.97f, .FootAngle = 0.45f, .TipAngle = 0.25f });
    Stem.Arrays.push_back({ .Organ = Share(std::move(Umbel)), .Order = ArrayOrder::Spiral, .Count = 3u, .From = 0.5f, .Until = 0.9f, .FootAngle = 0.6f, .TipAngle = 0.4f, .SkipChance = 1.0f - 0.9f * Settings.Fertility });
    return FormulateRhizome({ .Length = 0.24f, .Radius = 0.0009f, .Depth = 0.010f, .Pigment = 0xB8A87Au, .Shoot = Share(std::move(Stem)), .Shoots = 5u, .Root = FormulateRootHair(0.04f, 0.0003f, 0xD0C09Au), .Roots = 12u, .Laterals = 2u, .LateralShare = 0.55f });
}

// Stuckenia pectinata: Bushy stems whose needle leaves spread like a broom at the surface
OrganPlan FormulateSagoPondweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.085f, 0.00070f, 0.0003f, { { 0.0f, 1.0f }, { 0.7f, 0.85f }, { 1.0f, 0.1f } }, 0x5E8A34u, 0x52802Eu, 0x8A9A48u, 12u, 6u); Leaf.Wander = 0.35f; AssignWaterCourse(Leaf, 0.9f, 1.0f, 0.7f);
    OrganPlan Side { .Shape = FormulateStipe(0.24f, 0.00075f, 0.0005f, 0x9A9A5Au, 0x7A9A44u, 24u, 6u) };
    AssignWaterCourse(Side.Shape, 1.0f, 0.8f, 0.8f); Side.Shape.Wander = 0.4f;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Distichous, .Count = 16u, .From = 0.08f, .Until = 0.985f, .FootAngle = 0.4f, .TipAngle = 0.2f });
    OrganPlan Stem { .Shape = FormulateStipe(0.68f, 0.0011f, 0.0007f, 0x9A8E56u, 0x7A9A44u, 44u, 6u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.7f, 1.2f); Stem.Shape.Wander = 0.4f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Distichous, .Count = 13u, .From = 0.16f, .Until = 0.96f, .FootAngle = 0.5f, .TipAngle = 0.35f, .LengthCurve = { { 0.0f, 0.6f }, { 0.6f, 1.0f }, { 1.0f, 0.7f } } });
    return FormulateRhizome({ .Length = 0.20f, .Radius = 0.0013f, .Depth = 0.015f, .Pigment = 0xC0B084u, .Shoot = Share(std::move(Stem)), .Shoots = 4u, .Root = FormulateRootHair(0.05f, 0.0004f, 0xD0C09Au), .Roots = 10u, .Laterals = 1u, .LateralShare = 0.6f });
}

// Vallisneria americana: Rosettes of thin ribbons with a pale central stripe that trail on the surface
OrganPlan FormulateTapeGrass(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.72f, 0.0060f, 0.00022f, { { 0.0f, 0.8f }, { 0.1f, 1.0f }, { 0.9f, 0.9f }, { 1.0f, 0.35f } }, 0x9ABA5Au, 0x4E8E30u, 0x7A9A3Eu, 30u, 10u);
    Leaf.Veins = 5.0f; Leaf.RibPigment = DecodePigment(0x9CC468u); Leaf.RibShare = 0.6f; Leaf.MidribShare = 0.35f; Leaf.Ruffle = 0.35f; Leaf.RuffleCount = 14.0f; Leaf.Wander = 0.4f; Leaf.LengthSpread = 0.3f; AssignWaterCourse(Leaf, 0.9f, 1.0f, 1.6f);
    OrganPlan Rosette { .Shape = FormulateStipe(0.014f, 0.0075f, 0.004f, 0xC8C89Au, 0xB0C078u, 7u, 14u) };
    Rosette.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Whorled, .Count = 3u, .WhorlSize = 4u, .From = 0.3f, .Until = 0.92f, .FootAngle = 0.55f, .TipAngle = 0.12f, .AngleSpread = 0.08f });
    return FormulateRhizome({ .Length = 0.42f, .Radius = 0.0022f, .Depth = 0.012f, .Pigment = 0xC8BC92u, .Shoot = Share(std::move(Rosette)), .Shoots = 5u, .Root = FormulateRootHair(0.075f, 0.0005f, 0xD8CCA8u), .Roots = 18u, .Laterals = 1u, .LateralShare = 0.6f });
}

// Myriophyllum spicatum: Whorls of four feather leaves along reddish stems
OrganPlan FormulateWaterMilfoil(const MarineSettings&, GrowthRandom&)
{
    AxisShape Hair = FormulateFilament(0.0095f, 0.00022f, 0x6A8E3Au, 0x9AB45Au, 4u); Hair.Wander = 0.15f;
    OrganPlan Feather { .Shape = FormulateFilament(0.026f, 0.00036f, 0x5E7E32u, 0x8AA84Eu, 14u) };
    Feather.Shape.Wander = 0.2f; Feather.Shape.Bend = -0.3f; Feather.Arrays.push_back({ .Organ = Share({ .Shape = Hair }), .Order = ArrayOrder::Opposite, .Count = 11u, .From = 0.12f, .Until = 0.96f, .FootAngle = 1.0f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.7f }, { 0.4f, 1.0f }, { 1.0f, 0.35f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateStipe(0.42f, 0.0016f, 0.0010f, 0x7A4A32u, 0x9A6A44u, 40u, 10u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.55f, 0.9f); Stem.Shape.Wander = 0.35f;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Feather)), .Order = ArrayOrder::Whorled, .Count = 24u, .WhorlSize = 4u, .From = 0.07f, .Until = 0.985f, .Crowding = 1.35f, .FootAngle = 1.25f, .TipAngle = 0.45f, .LengthCurve = { { 0.0f, 0.8f }, { 0.4f, 1.0f }, { 1.0f, 0.35f } } });
    return FormulateRhizome({ .Length = 0.12f, .Radius = 0.0016f, .Depth = 0.012f, .Pigment = 0x9A7A52u, .Shoot = Share(std::move(Stem)), .Shoots = 3u, .Root = FormulateRootHair(0.05f, 0.0005f, 0xC8B48Au), .Roots = 9u, .Laterals = 0u });
}

// Ceratophyllum demersum: Rootless, brittle stems with whorls of forked, toothed leaves like a fox tail
OrganPlan FormulateHornwort(const MarineSettings&, GrowthRandom&)
{
    AxisShape Prong = FormulateFilament(0.0085f, 0.00034f, 0x3E6A26u, 0x7A9A44u, 5u); Prong.Tissue = StipeTissue; Prong.Wander = 0.1f; Prong.WidthCurve = { { 0.0f, 1.0f }, { 0.75f, 0.95f }, { 1.0f, 1.5f } }; Prong.DepthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.9f } };
    AxisShape Tip = Prong; AssignRoundSection(Tip, 0.0003f, { { 0.0f, 1.0f }, { 1.0f, 0.25f } });
    const auto Leaf = FormulateForking({ .Segment = Prong, .Tip = Tip, .Levels = 1u, .LengthRatio = 0.95f, .WidthRatio = 0.9f, .StrapAngle = 0.30f, .StrapSpread = 0.06f });
    OrganPlan Side { .Shape = FormulateStipe(0.16f, 0.0010f, 0.0008f, 0x4E6A30u, 0x7A9A44u, 26u, 10u) };
    Side.Shape.Wander = 0.45f; AssignWaterCourse(Side.Shape, 0.8f, 0.5f, 0.6f); Side.Arrays.push_back({ .Organ = Leaf, .Order = ArrayOrder::Whorled, .Count = 17u, .WhorlSize = 5u, .From = 0.08f, .Until = 0.99f, .Crowding = 1.5f, .FootAngle = 1.2f, .TipAngle = 0.35f, .LengthCurve = { { 0.0f, 1.0f }, { 0.7f, 0.95f }, { 1.0f, 0.5f } } });
    OrganPlan Stem = Side; Stem.Shape.Length = 0.36f; Stem.Shape.HalfWidth = 0.0013f; Stem.Shape.HalfDepth = 0.0013f; Stem.Shape.Rows = 40u; Stem.Arrays[0].Count = 27u;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Spiral, .Count = 4u, .From = 0.12f, .Until = 0.7f, .FootAngle = 0.7f, .TipAngle = 0.5f });
    Stem.Launch = { .Position = { -0.06f, 0.0f, 0.012f }, .Heading = { 0.55f, 0.0f, 0.83f }, .Facing = { -0.83f, 0.0f, 0.55f } };
    return Stem;
}

// Chara baltica: Brittle candelabra of whorled branchlets, crusted with lime; the green algae nearest to land plants
OrganPlan FormulateStonewort(const MarineSettings&, GrowthRandom&)
{
    AxisShape Spine = FormulateFilament(0.0038f, 0.00025f, 0x8AA068u, 0xA8B888u, 4u); Spine.Wander = 0.1f;
    OrganPlan Branchlet { .Shape = FormulateStipe(0.030f, 0.00060f, 0.0003f, 0x5E7A44u, 0x94AA70u, 14u, 6u) };
    Branchlet.Shape.Tissue = CalcareousTissue; Branchlet.Shape.Bend = -0.55f; Branchlet.Shape.Wander = 0.1f; Branchlet.Shape.Articulation = 0.25f; Branchlet.Shape.SegmentCount = 5.0f;
    Branchlet.Arrays.push_back({ .Organ = Share({ .Shape = Spine }), .Order = ArrayOrder::Whorled, .Count = 3u, .WhorlSize = 2u, .From = 0.2f, .Until = 0.8f, .FootAngle = 0.9f, .TipAngle = 0.7f });
    OrganPlan Stem { .Shape = FormulateStipe(0.26f, 0.0011f, 0.0008f, 0x4E6A3Au, 0x7E9A5Au, 44u, 10u) };
    Stem.Shape.Tissue = CalcareousTissue; Stem.Shape.Wander = 0.35f; AssignWaterCourse(Stem.Shape, 1.0f, 0.25f, 0.5f);
    Stem.Arrays.push_back({ .Organ = Share(std::move(Branchlet)), .Order = ArrayOrder::Whorled, .Count = 9u, .WhorlSize = 8u, .From = 0.10f, .Until = 0.985f, .Crowding = 1.4f, .FootAngle = 1.15f, .TipAngle = 0.35f, .LengthCurve = { { 0.0f, 0.9f }, { 0.5f, 1.0f }, { 1.0f, 0.4f } } });
    return FormulateRhizome({ .Length = 0.10f, .Radius = 0.0012f, .Depth = 0.008f, .Pigment = 0xB0B088u, .Shoot = Share(std::move(Stem)), .Shoots = 5u, .Root = FormulateRootHair(0.03f, 0.0003f, 0xD0C8A8u), .Roots = 9u, .Laterals = 1u, .LateralShare = 0.7f });
}

// Salicornia europaea: Leafless, jointed, succulent shoots that turn crimson in autumn, covered by spring tides
OrganPlan FormulateGlasswort(const MarineSettings& Settings, GrowthRandom&)
{
    const uint32_t Ripe = Settings.Wear > 0.5f ? 0xB83A3Au : 0x8CB04Eu;
    AxisShape Joint = FormulateStipe(0.040f, 0.0019f, 0.0017f, 0x4E8A36u, Ripe, 26u, 10u);
    AssignRoundSection(Joint, 0.0019f, { { 0.0f, 0.85f }, { 0.7f, 1.0f }, { 1.0f, 0.45f } }); Joint.Articulation = 0.34f; Joint.SegmentCount = 9.0f; Joint.SegmentPower = 6.0f; Joint.Tissue = BladderTissue; Joint.Wander = 0.15f; AssignWaterCourse(Joint, 1.0f, 0.0f, 0.5f);
    OrganPlan Side { .Shape = Joint }; Side.Shape.Length = 0.075f; Side.Shape.SegmentCount = 14.0f; Side.Shape.Rows = 40u;
    Side.Arrays.push_back({ .Organ = Share({ .Shape = Joint }), .Order = ArrayOrder::Opposite, .Count = 5u, .From = 0.15f, .Until = 0.75f, .FootAngle = 0.65f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.55f } } });
    OrganPlan Stem { .Shape = Joint }; Stem.Shape.Length = 0.18f; Stem.Shape.HalfWidth = 0.0025f; Stem.Shape.HalfDepth = 0.0025f; Stem.Shape.SegmentCount = 20.0f; Stem.Shape.Rows = 60u;
    Stem.Arrays.push_back({ .Organ = Share(std::move(Side)), .Order = ArrayOrder::Whorled, .Count = 9u, .WhorlSize = 2u, .From = 0.12f, .Until = 0.85f, .FootAngle = 0.75f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.5f } } });
    AxisShape Taproot = FormulateStipe(0.075f, 0.0024f, 0.0005f, 0x9A7A52u, 0xB89A70u, 14u, 10u); Taproot.Tissue = HoldfastTissue;
    OrganPlan Root { .Shape = Taproot }; Root.Shape.WidthCurve = { { 0.0f, 0.12f }, { 0.4f, 0.55f }, { 1.0f, 1.05f } }; Root.Shape.DepthCurve = Root.Shape.WidthCurve; Root.Shape.Wander = 0.15f;
    Root.Launch.Position = { 0.0f, 0.0f, -0.075f };
    Root.Arrays.push_back({ .Organ = FormulateRootHair(0.040f, 0.0005f, 0xB89A70u), .Order = ArrayOrder::Spiral, .Count = 11u, .From = 0.2f, .Until = 0.9f, .FootAngle = 1.4f, .TipAngle = 1.3f, .AngleSpread = 0.3f });
    Root.Summit = Share(std::move(Stem));
    return Root;
}

// Spartina alterniflora: Stiff stems and arching, salt-crusted leaves that stand in water twice a day
OrganPlan FormulateCordgrass(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.33f, 0.0060f, 0.0003f, { { 0.0f, 0.75f }, { 0.12f, 1.0f }, { 0.55f, 0.75f }, { 1.0f, 0.03f } }, 0x8AA45Cu, 0x5E8A3Eu, 0xA8A05Au, 20u, 6u); Leaf.Veins = 13.0f; Leaf.Channel = 0.55f; Leaf.Bend = 1.05f; Leaf.Wander = 0.2f;
    AxisShape Spikelet = FormulateBlade(0.052f, 0.0022f, 0.0010f, { { 0.0f, 0.4f }, { 0.3f, 1.0f }, { 1.0f, 0.2f } }, 0xA8A468u, 0xC0B47Eu, 0xD0C492u, 8u, 6u); Spikelet.Tissue = ReceptacleTissue;
    OrganPlan Head { .Shape = FormulateStipe(0.17f, 0.0014f, 0.0006f, 0x9AA45Eu, 0xBCB47Au, 20u, 6u) };
    Head.Arrays.push_back({ .Organ = Share({ .Shape = Spikelet }), .Order = ArrayOrder::Distichous, .Count = 11u, .From = 0.10f, .Until = 0.95f, .FootAngle = 0.35f, .TipAngle = 0.2f, .Coplanar = true });
    OrganPlan Culm { .Shape = FormulateStipe(0.60f, 0.0040f, 0.0018f, 0x8A9A58u, 0x7A9A4Au, 28u, 10u) };
    Culm.Shape.Articulation = 0.12f; Culm.Shape.SegmentCount = 7.0f; Culm.Shape.SegmentPower = 12.0f; Culm.Shape.Wander = 0.15f; AssignWaterCourse(Culm.Shape, 1.0f, 0.05f, 0.5f);
    if (Settings.Fertility > 0.4f) Culm.Summit = Share(std::move(Head));
    Culm.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Distichous, .Count = 9u, .From = 0.10f, .Until = 0.95f, .FootAngle = 0.55f, .TipAngle = 0.3f, .AngleSpread = 0.15f, .LengthCurve = { { 0.0f, 0.8f }, { 0.5f, 1.0f }, { 1.0f, 0.75f } } });
    return FormulateRhizome({ .Length = 0.26f, .Radius = 0.0045f, .Depth = 0.030f, .Pigment = 0xC8B88Au, .Shoot = Share(std::move(Culm)), .Shoots = 6u, .Root = FormulateRootHair(0.12f, 0.0008f, 0xB8A47Au), .Roots = 18u, .Laterals = 1u, .LateralShare = 0.7f });
}

// Rhizophora mangle: A cigar-shaped propagule standing in the mud on arched prop roots, with paired leathery leaves
OrganPlan FormulateMangroveSeedling(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaf = FormulateBlade(0.115f, 0.026f, 0.0007f, { { 0.0f, 0.08f }, { 0.12f, 0.35f }, { 0.45f, 1.0f }, { 0.8f, 0.72f }, { 1.0f, 0.08f } }, 0x5E8A34u, 0x3A6E28u, 0x4E802Eu, 18u, 14u); Leaf.Midrib = 0.0009f; Leaf.MidribShare = 0.07f; Leaf.RibPigment = DecodePigment(0xA8B45Eu); Leaf.RibShare = 0.9f; Leaf.Channel = 0.28f; Leaf.Bend = 0.45f; Leaf.Wander = 0.08f;
    OrganPlan Shoot { .Shape = FormulateStipe(0.24f, 0.0042f, 0.0024f, 0x7A4A2Eu, 0x5E7A34u, 24u, 10u) };
    Shoot.Shape.Tissue = WoodyTissue; Shoot.Shape.Articulation = 0.14f; Shoot.Shape.SegmentCount = 5.0f; Shoot.Shape.SegmentPower = 9.0f; Shoot.Shape.Wander = 0.15f;
    Shoot.Arrays.push_back({ .Organ = Share({ .Shape = Leaf }), .Order = ArrayOrder::Whorled, .Count = 5u, .WhorlSize = 2u, .From = 0.35f, .Until = 0.985f, .FootAngle = 1.0f, .TipAngle = 0.4f, .LengthCurve = { { 0.0f, 0.95f }, { 0.6f, 1.0f }, { 1.0f, 0.55f } } });
    AxisShape Prop = FormulateStipe(0.24f, 0.0042f, 0.0034f, 0x7A5234u, 0x5E4026u, 18u, 10u); Prop.Tissue = WoodyTissue; Prop.Wander = 0.2f; Prop.Relief = 0.0003f; Prop.ReliefSize = 0.004f; AssignWaterCourse(Prop, -1.0f, 0.0f, 2.0f);
    OrganPlan Hypocotyl { .Shape = FormulateStipe(0.27f, 0.0085f, 0.0060f, 0x5A4A26u, 0x6A5A2Eu, 26u, 14u), .Summit = Share(std::move(Shoot)) };
    AssignRoundSection(Hypocotyl.Shape, 0.0085f, { { 0.0f, 0.20f }, { 0.12f, 0.70f }, { 0.35f, 1.0f }, { 0.8f, 0.72f }, { 1.0f, 0.62f } }); Hypocotyl.Shape.Tissue = WoodyTissue; Hypocotyl.Shape.Relief = 0.0004f; Hypocotyl.Shape.ReliefSize = 0.003f; Hypocotyl.Shape.Wander = 0.1f;
    Hypocotyl.Launch.Position = { 0.0f, 0.0f, -0.07f };
    Hypocotyl.Arrays.push_back({ .Organ = Share({ .Shape = Prop }), .Order = ArrayOrder::Spiral, .Count = 6u, .From = 0.48f, .Until = 0.86f, .FootAngle = 1.15f, .TipAngle = 1.05f, .AngleSpread = 0.15f });
    Hypocotyl.Arrays.push_back({ .Organ = FormulateRootHair(0.07f, 0.0011f, 0x7A5A38u), .Order = ArrayOrder::Spiral, .Count = 9u, .From = 0.05f, .Until = 0.22f, .FootAngle = 1.7f, .TipAngle = 1.4f, .AngleSpread = 0.3f });
    return Hypocotyl;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 9u> Entries
{{
    { "widgeon_grass", "Widgeon grass", "Ruppia maritima", "Alismatales, Ruppiaceae", "Estuary and salt marsh", "Brackish lagoons worldwide", "Thread-like leaves and fan-stalked black fruits on branching stems", ShoreZone::Estuary, GroundCategory::Mud, 0.0f, 4.0f, 0.95f, &FormulateWidgeonGrass },
    { "sago_pondweed", "Sago pondweed", "Stuckenia pectinata", "Alismatales, Potamogetonaceae", "Estuary and salt marsh", "Brackish bays and rivers worldwide", "Bushy stems whose needle leaves spread like a broom at the surface", ShoreZone::Estuary, GroundCategory::Mud, 0.3f, 4.0f, 1.00f, &FormulateSagoPondweed },
    { "tape_grass", "Tape grass", "Vallisneria americana", "Alismatales, Hydrocharitaceae", "Estuary and salt marsh", "Rivers and upper estuaries of the Americas", "Rosettes of thin ribbons with a pale central stripe that trail on the surface", ShoreZone::Estuary, GroundCategory::Mud, 0.3f, 6.0f, 1.00f, &FormulateTapeGrass },
    { "water_milfoil", "Spiked water milfoil", "Myriophyllum spicatum", "Saxifragales, Haloragaceae", "Estuary and salt marsh", "Eurasia; invasive in North American estuaries", "Whorls of four feather leaves along reddish stems", ShoreZone::Estuary, GroundCategory::Mud, 0.5f, 5.0f, 0.95f, &FormulateWaterMilfoil },
    { "hornwort", "Hornwort", "Ceratophyllum demersum", "Ceratophyllales, Ceratophyllaceae", "Estuary and salt marsh", "Still water and tidal creeks worldwide", "Rootless, brittle stems with whorls of forked, toothed leaves like a fox tail", ShoreZone::Estuary, GroundCategory::None, 0.5f, 5.0f, 0.80f, &FormulateHornwort },
    { "stonewort", "Baltic stonewort", "Chara baltica", "Charales, Characeae", "Estuary and salt marsh", "Brackish Baltic lagoons", "Brittle candelabra of whorled branchlets, crusted with lime; the green algae nearest to land plants", ShoreZone::Estuary, GroundCategory::Mud, 0.2f, 5.0f, 0.35f, &FormulateStonewort },
    { "glasswort", "Common glasswort", "Salicornia europaea", "Caryophyllales, Amaranthaceae", "Estuary and salt marsh", "Salt marshes of Europe and beyond", "Leafless, jointed, succulent shoots that turn crimson in autumn, covered by spring tides", ShoreZone::Estuary, GroundCategory::Mud, -1.5f, -0.2f, 0.10f, &FormulateGlasswort },
    { "cordgrass", "Smooth cordgrass", "Spartina alterniflora", "Poales, Poaceae", "Estuary and salt marsh", "Atlantic salt marshes of the Americas", "Stiff stems and arching, salt-crusted leaves that stand in water twice a day", ShoreZone::Estuary, GroundCategory::Mud, -1.5f, 0.5f, 0.15f, &FormulateCordgrass },
    { "mangrove_seedling", "Red mangrove seedling", "Rhizophora mangle", "Malpighiales, Rhizophoraceae", "Estuary and salt marsh", "Tropical Atlantic lagoon shores", "A cigar-shaped propagule standing in the mud on arched prop roots, with paired leathery leaves", ShoreZone::Estuary, GroundCategory::Mud, -0.5f, 0.6f, 0.10f, &FormulateMangroveSeedling },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateEstuaryPlants() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
