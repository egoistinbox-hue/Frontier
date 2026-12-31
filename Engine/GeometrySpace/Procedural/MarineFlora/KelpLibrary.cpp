/*============================================================================================================================================
                                                              KELPLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Kelps and their look-alikes: the brown forests of cold coasts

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

constexpr uint32_t KelpFoot   = 0x5E4218u; // [-] - Dark growth zone above the stipe
constexpr uint32_t KelpMiddle = 0x94641Cu; // [-] - Golden brown
constexpr uint32_t KelpTip    = 0xB88530u; // [-] - Old, paler tissue

[[nodiscard]] AxisShape FormulateKelpBlade(float Length, float HalfWidth, KnotCurve WidthCurve, uint32_t Rows, uint32_t Columns)
{
    AxisShape Blade = FormulateBlade(Length, HalfWidth, 0.0007f, std::move(WidthCurve), KelpFoot, KelpMiddle, KelpTip, Rows, Columns);
    AssignWaterCourse(Blade, -0.22f, 1.0f, 2.0f);
    Blade.MarginPigment = DecodePigment(0xB58A34u); Blade.MarginShare = 0.45f;
    Blade.MottlePigment = DecodePigment(0x5A3F16u); Blade.MottleShare = 0.28f; Blade.MottleSize = 0.05f;
    return Blade;
}

// Macrocystis pyrifera: One pear-shaped bladder at the foot of every wrinkled blade, along ropes that reach the surface
OrganPlan FormulateGiantKelp(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Blade = FormulateKelpBlade(0.62f, 0.056f, { { 0.0f, 0.16f }, { 0.10f, 0.72f }, { 0.32f, 1.0f }, { 0.70f, 0.66f }, { 1.0f, 0.05f } }, 24u, 10u);
    Blade.Ruffle = 0.34f; Blade.RuffleCount = 6.0f; Blade.Bullation = 0.0035f; Blade.BullationSize = 0.022f; Blade.Lobing = 0.06f; Blade.LobeCount = 30.0f; Blade.LobePoint = 1.0f; Blade.Wander = 0.5f;
    const auto Float = Share({ .Shape = FormulateBladder(0.075f, 0.0105f, 0x7A5A20u, 0xA9842Eu, 0.28f, 0.30f), .Summit = Share({ .Shape = Blade }) });
    OrganPlan Frond {};
    Frond.Shape = FormulateStipe(7.4f, 0.0052f, 0.0030f, 0x5E451Eu, 0x94712Au, 64u, 6u);
    AssignWaterCourse(Frond.Shape, 1.0f, 0.62f, 2.4f); Frond.Shape.Wander = 0.55f; Frond.Shape.WanderCount = 5.0f; Frond.Shape.LengthSpread = 0.22f;
    Frond.Arrays.push_back({ .Organ = Float, .Order = ArrayOrder::Distichous, .Count = 62u, .From = 0.05f, .Until = 0.985f, .FootAngle = 1.25f, .TipAngle = 0.45f, .AngleSpread = 0.25f, .LengthCurve = { { 0.0f, 0.70f }, { 0.35f, 1.0f }, { 0.80f, 0.85f }, { 1.0f, 0.22f } }, .LengthSpread = 0.2f, .SkipChance = 0.04f + 0.25f * Settings.Wear });
    return FormulateHoldfast({ .Radius = 0.12f, .Height = 0.13f, .HapteraTiers = 5u, .HapteraWhorl = 9u, .HapteraLength = 0.20f, .HapteraRadius = 0.0060f, .HapteraForks = 2u, .Pigment = 0x6A4E2Au, .Shoot = Share(std::move(Frond)), .ShootTiers = 1u, .ShootWhorl = 7u, .OuterAngle = 0.55f, .InnerAngle = 0.45f, .ShootFrom = 0.80f, .Columns = 22u });
}

// Nereocystis luetkeana: A single whip-like stipe that ends in one large float with a crown of long streaming blades
OrganPlan FormulateBullKelp(const MarineSettings&, GrowthRandom&)
{
    AxisShape Blade = FormulateKelpBlade(2.5f, 0.055f, { { 0.0f, 0.10f }, { 0.08f, 0.55f }, { 0.35f, 1.0f }, { 0.75f, 0.85f }, { 1.0f, 0.12f } }, 44u, 10u);
    Blade.Ruffle = 0.30f; Blade.RuffleCount = 9.0f; Blade.Wander = 0.6f; Blade.WanderCount = 3.0f; Blade.LengthSpread = 0.3f; AssignWaterCourse(Blade, -0.35f, 1.0f, 3.4f);
    AxisShape Bulb = FormulateStipe(0.24f, 0.062f, 0.03f, 0x7C5A22u, 0x9A7630u, 14u, 18u);
    AssignRoundSection(Bulb, 0.062f, { { 0.0f, 0.36f }, { 0.35f, 0.62f }, { 0.68f, 1.0f }, { 0.88f, 0.82f }, { 1.0f, 0.34f } });
    Bulb.Tissue = BladderTissue; Bulb.Wander = 0.02f;
    OrganPlan Float { .Shape = Bulb };
    Float.Arrays.push_back({ .Organ = Share({ .Shape = Blade }), .Order = ArrayOrder::Whorled, .Count = 4u, .WhorlSize = 8u, .From = 0.84f, .Until = 0.975f, .FootAngle = 1.25f, .TipAngle = 0.55f, .AngleSpread = 0.2f, .LengthSpread = 0.25f });
    OrganPlan Whip {};
    Whip.Shape = FormulateStipe(5.2f, 0.0075f, 0.0225f, 0x6A4E22u, 0x7C5A22u, 40u, 10u);
    AssignRoundSection(Whip.Shape, 0.0075f, { { 0.0f, 1.0f }, { 0.6f, 1.25f }, { 0.85f, 2.0f }, { 1.0f, 2.95f } });
    AssignWaterCourse(Whip.Shape, 1.0f, 0.38f, 1.6f); Whip.Shape.Wander = 0.4f; Whip.Shape.WanderCount = 3.0f; Whip.Shape.LengthSpread = 0.08f;
    Whip.Summit = Share(std::move(Float));
    return FormulateHoldfast({ .Radius = 0.07f, .Height = 0.08f, .HapteraTiers = 4u, .HapteraWhorl = 8u, .HapteraLength = 0.16f, .HapteraRadius = 0.0052f, .Pigment = 0x6E522Cu, .Summit = Share(std::move(Whip)), .SummitRadius = 0.0075f });
}

// Laminaria digitata: A smooth, flexible stipe and a leathery blade split into finger-like straps
OrganPlan FormulateOarweed(const MarineSettings&, GrowthRandom&)
{
    AxisShape Finger = FormulateKelpBlade(0.78f, 0.026f, { { 0.0f, 0.95f }, { 0.4f, 1.0f }, { 0.8f, 0.7f }, { 1.0f, 0.12f } }, 26u, 10u);
    Finger.Wander = 0.5f; Finger.Ruffle = 0.16f; Finger.RuffleCount = 4.0f; Finger.PigmentFrom = 0.35f; Finger.LengthSpread = 0.3f; AssignWaterCourse(Finger, -0.18f, 1.0f, 1.5f);
    OrganPlan Palm {};
    Palm.Shape = FormulateKelpBlade(0.26f, 0.15f, { { 0.0f, 0.075f }, { 0.25f, 0.42f }, { 0.65f, 0.88f }, { 1.0f, 1.0f } }, 14u, 26u);
    Palm.Shape.PigmentUntil = 0.35f; Palm.Shape.Channel = 0.35f; Palm.Shape.HalfDepth = 0.0014f; AssignWaterCourse(Palm.Shape, 0.4f, 0.7f, 0.8f);
    Palm.Summit = Share({ .Shape = Finger }); Palm.Straps = 9u; Palm.StrapAngle = 0.55f; Palm.StrapSpread = 0.10f;
    OrganPlan Stipe {};
    Stipe.Shape = FormulateStipe(0.62f, 0.0125f, 0.0080f, 0x5A3C18u, 0x6E4E1Eu, 16u, 10u);
    AssignWaterCourse(Stipe.Shape, 1.0f, 0.5f, 0.6f); Stipe.Summit = Share(std::move(Palm));
    return FormulateHoldfast({ .Radius = 0.045f, .Height = 0.055f, .HapteraTiers = 3u, .HapteraWhorl = 8u, .HapteraLength = 0.11f, .HapteraRadius = 0.0050f, .Pigment = 0x6A4B26u, .Summit = Share(std::move(Stipe)), .SummitRadius = 0.0125f });
}

// Laminaria hyperborea: A stiff, rough, upright stipe that tapers to the top and carries red epiphytes below a digitate blade
OrganPlan FormulateForestKelp(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Finger = FormulateKelpBlade(0.62f, 0.038f, { { 0.0f, 0.95f }, { 0.45f, 1.0f }, { 0.85f, 0.65f }, { 1.0f, 0.14f } }, 22u, 10u);
    Finger.Wander = 0.4f; Finger.PigmentFrom = 0.35f; Finger.LengthSpread = 0.25f; AssignWaterCourse(Finger, -0.55f, 1.0f, 1.8f);
    OrganPlan Palm {};
    Palm.Shape = FormulateKelpBlade(0.24f, 0.19f, { { 0.0f, 0.06f }, { 0.15f, 0.42f }, { 0.55f, 0.90f }, { 1.0f, 1.0f } }, 14u, 22u);
    Palm.Shape.PigmentUntil = 0.35f; Palm.Shape.HalfDepth = 0.0015f; Palm.Shape.Channel = -0.35f; AssignWaterCourse(Palm.Shape, -0.2f, 1.0f, 1.2f);
    Palm.Summit = Share({ .Shape = Finger }); Palm.Straps = 7u; Palm.StrapAngle = 0.62f; Palm.StrapSpread = 0.12f;
    AxisShape Epiphyte = FormulateBlade(0.050f, 0.0060f, 0.00025f, { { 0.0f, 0.2f }, { 0.4f, 1.0f }, { 1.0f, 0.2f } }, 0x5E1622u, 0x8C2436u, 0xA83A4Au, 9u, 6u);
    Epiphyte.Ruffle = 0.4f; Epiphyte.RuffleCount = 3.0f; AssignWaterCourse(Epiphyte, 0.0f, 1.0f, 1.2f);
    OrganPlan Stipe {};
    Stipe.Shape = FormulateStipe(1.15f, 0.0205f, 0.0095f, 0x54381Au, 0x6E4E22u, 40u, 14u);
    Stipe.Shape.Relief = 0.0016f; Stipe.Shape.ReliefSize = 0.008f; Stipe.Shape.Wander = 0.10f; AssignWaterCourse(Stipe.Shape, 1.0f, 0.10f, 0.4f);
    Stipe.Arrays.push_back({ .Organ = Share({ .Shape = Epiphyte }), .Order = ArrayOrder::Spiral, .Count = static_cast<uint32_t>(14.0f + 60.0f * Settings.Wear), .From = 0.18f, .Until = 0.82f, .FootAngle = 1.2f, .TipAngle = 1.1f, .AngleSpread = 0.4f, .LengthSpread = 0.45f });
    Stipe.Summit = Share(std::move(Palm));
    return FormulateHoldfast({ .Radius = 0.07f, .Height = 0.08f, .HapteraTiers = 3u, .HapteraWhorl = 9u, .HapteraLength = 0.15f, .HapteraRadius = 0.0070f, .Pigment = 0x6A4B26u, .Summit = Share(std::move(Stipe)), .SummitRadius = 0.0205f });
}

// Saccharina latissima: One undivided belt with a blistered middle and a deeply frilled margin
OrganPlan FormulateSugarKelp(const MarineSettings&, GrowthRandom&)
{
    OrganPlan Belt {};
    Belt.Shape = FormulateKelpBlade(1.95f, 0.105f, { { 0.0f, 0.06f }, { 0.07f, 0.55f }, { 0.22f, 0.92f }, { 0.55f, 1.0f }, { 0.85f, 0.7f }, { 1.0f, 0.18f } }, 110u, 22u);
    Belt.Shape.Ruffle = 0.42f; Belt.Shape.RuffleCount = 15.0f; Belt.Shape.RuffleReach = 3.0f; Belt.Shape.Bullation = 0.013f; Belt.Shape.BullationSize = 0.050f; Belt.Shape.HalfDepth = 0.0011f;
    Belt.Shape.Wander = 0.45f; AssignWaterCourse(Belt.Shape, 0.10f, 1.0f, 2.1f);
    AxisShape Stem = FormulateStipe(0.26f, 0.0062f, 0.0055f, 0x5A3E18u, 0x6E4E1Eu, 10u, 10u);
    AssignWaterCourse(Stem, 1.0f, 0.4f, 0.4f);
    return FormulateHoldfast({ .Radius = 0.032f, .Height = 0.038f, .HapteraTiers = 3u, .HapteraWhorl = 7u, .HapteraLength = 0.075f, .HapteraRadius = 0.0032f, .Pigment = 0x6A4B26u, .Summit = Share({ .Shape = Stem, .Summit = Share(std::move(Belt)) }), .SummitRadius = 0.0062f });
}

// Alaria esculenta: A pale midrib through a thin torn blade, with a cluster of finger-shaped sporophylls on the stipe
OrganPlan FormulateWingedKelp(const MarineSettings& Settings, GrowthRandom&)
{
    OrganPlan Wing {};
    Wing.Shape = FormulateKelpBlade(1.35f, 0.075f, { { 0.0f, 0.08f }, { 0.12f, 0.7f }, { 0.4f, 1.0f }, { 0.8f, 0.75f }, { 1.0f, 0.10f } }, 90u, 18u);
    Wing.Shape.Midrib = 0.0036f; Wing.Shape.MidribShare = 0.07f; Wing.Shape.RibPigment = DecodePigment(0xC79E45u); Wing.Shape.RibShare = 0.85f;
    Wing.Shape.Ruffle = 0.30f; Wing.Shape.RuffleCount = 14.0f; Wing.Shape.Lobing = 0.24f; Wing.Shape.LobeCount = 13.0f; Wing.Shape.HalfDepth = 0.0005f; AssignWaterCourse(Wing.Shape, 0.18f, 1.0f, 1.9f);
    AxisShape Sporophyll = FormulateBlade(0.135f, 0.0085f, 0.0011f, { { 0.0f, 0.35f }, { 0.35f, 1.0f }, { 0.8f, 0.95f }, { 1.0f, 0.35f } }, 0x54380Fu, 0x6B4714u, 0x7C5619u, 9u, 6u);
    AssignWaterCourse(Sporophyll, 0.2f, 0.7f, 0.8f);
    OrganPlan Stem { .Shape = FormulateStipe(0.24f, 0.0058f, 0.0052f, 0x54380Fu, 0x7A5A24u, 14u, 10u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.4f, 0.5f);
    Stem.Arrays.push_back({ .Organ = Share({ .Shape = Sporophyll }), .Order = ArrayOrder::Distichous, .Count = static_cast<uint32_t>(26.0f * Settings.Fertility + 2.0f), .From = 0.42f, .Until = 0.95f, .FootAngle = 1.0f, .TipAngle = 0.6f, .AngleSpread = 0.3f, .LengthSpread = 0.3f });
    Stem.Summit = Share(std::move(Wing));
    return FormulateHoldfast({ .Radius = 0.030f, .Height = 0.034f, .HapteraTiers = 3u, .HapteraWhorl = 7u, .HapteraLength = 0.065f, .HapteraRadius = 0.0030f, .Pigment = 0x6A4B26u, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0058f });
}

// Undaria pinnatifida: Pinnate lobes on both sides of a flat midrib and a corkscrew sporophyll around the stipe
OrganPlan FormulateWakame(const MarineSettings& Settings, GrowthRandom&)
{
    AxisShape Lobe = FormulateKelpBlade(0.24f, 0.030f, { { 0.0f, 0.9f }, { 0.3f, 1.0f }, { 0.75f, 0.6f }, { 1.0f, 0.08f } }, 16u, 10u);
    Lobe.FootPigment = DecodePigment(0x5C4A16u); Lobe.MiddlePigment = DecodePigment(0x7C661Fu); Lobe.TipPigment = DecodePigment(0x94802Cu); Lobe.Ruffle = 0.34f; Lobe.RuffleCount = 3.5f; Lobe.HalfDepth = 0.0005f; AssignWaterCourse(Lobe, 0.1f, 1.0f, 1.0f);
    OrganPlan Midrib { .Shape = FormulateKelpBlade(1.05f, 0.013f, { { 0.0f, 0.7f }, { 0.2f, 1.0f }, { 0.7f, 0.7f }, { 1.0f, 0.15f } }, 34u, 10u) };
    Midrib.Shape.HalfDepth = 0.0026f; Midrib.Shape.MiddlePigment = DecodePigment(0xA08A3Cu); Midrib.Shape.FootPigment = DecodePigment(0x866E2Cu); AssignWaterCourse(Midrib.Shape, 0.32f, 1.0f, 1.5f);
    Midrib.Arrays.push_back({ .Organ = Share({ .Shape = Lobe }), .Order = ArrayOrder::Opposite, .Count = 17u, .From = 0.05f, .Until = 0.985f, .FootAngle = 1.25f, .TipAngle = 0.5f, .LengthCurve = { { 0.0f, 0.45f }, { 0.3f, 1.0f }, { 0.7f, 0.8f }, { 1.0f, 0.25f } }, .Coplanar = true });
    AxisShape Frill = FormulateBlade(0.050f, 0.012f, 0.0011f, { { 0.0f, 0.5f }, { 0.5f, 1.0f }, { 1.0f, 0.7f } }, 0x5A3A10u, 0x744E18u, 0x8A6222u, 9u, 10u);
    Frill.Ruffle = 0.55f; Frill.RuffleCount = 2.5f; Frill.RuffleReach = 1.2f;
    OrganPlan Stem { .Shape = FormulateStipe(0.24f, 0.0075f, 0.0070f, 0x6B4F1Eu, 0x8A7230u, 14u, 10u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.35f, 0.5f);
    Stem.Arrays.push_back({ .Organ = Share({ .Shape = Frill }), .Order = ArrayOrder::Distichous, .Count = static_cast<uint32_t>(6.0f + 18.0f * Settings.Fertility), .From = 0.16f, .Until = 0.72f, .FootAngle = 1.35f, .TipAngle = 1.2f, .AngleSpread = 0.2f });
    Stem.Summit = Share(std::move(Midrib));
    return FormulateHoldfast({ .Radius = 0.030f, .Height = 0.036f, .HapteraTiers = 3u, .HapteraWhorl = 7u, .HapteraLength = 0.070f, .HapteraRadius = 0.0030f, .Pigment = 0x6E5228u, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0075f });
}

// Postelsia palmaeformis: A hollow, self-supporting trunk with a drooping crown of grooved, toothed blades
OrganPlan FormulateSeaPalm(const MarineSettings&, GrowthRandom&)
{
    AxisShape Blade = FormulateBlade(0.235f, 0.0072f, 0.0007f, { { 0.0f, 0.35f }, { 0.15f, 0.9f }, { 0.6f, 1.0f }, { 1.0f, 0.15f } }, 0x5E5A1Au, 0x7E7A24u, 0x9C9032u, 18u, 10u);
    Blade.Channel = 0.5f; Blade.Veins = 7.0f; Blade.Lobing = 0.16f; Blade.LobeCount = 26.0f; Blade.LobePoint = 1.0f; Blade.Bend = 0.4f; AssignWaterCourse(Blade, -1.0f, 0.55f, 2.3f);
    AxisShape Knob = FormulateStipe(0.045f, 0.019f, 0.012f, 0x6A6020u, 0x6E6824u, 10u, 22u);
    AssignRoundSection(Knob, 0.019f, { { 0.0f, 0.62f }, { 0.4f, 1.0f }, { 0.8f, 0.8f }, { 1.0f, 0.4f } });
    OrganPlan Head { .Shape = Knob };
    Head.Arrays.push_back({ .Organ = Share({ .Shape = Blade }), .Order = ArrayOrder::Whorled, .Count = 8u, .WhorlSize = 10u, .From = 0.18f, .Until = 0.95f, .FootAngle = 1.55f, .TipAngle = 0.35f, .AngleSpread = 0.2f, .LengthSpread = 0.22f });
    OrganPlan Trunk { .Shape = FormulateStipe(0.44f, 0.0165f, 0.0118f, 0x5A5220u, 0x6E6824u, 16u, 14u) };
    Trunk.Shape.Wander = 0.12f; AssignWaterCourse(Trunk.Shape, 1.0f, 0.30f, 0.5f); Trunk.Summit = Share(std::move(Head));
    return FormulateHoldfast({ .Radius = 0.044f, .Height = 0.045f, .HapteraTiers = 3u, .HapteraWhorl = 9u, .HapteraLength = 0.070f, .HapteraRadius = 0.0042f, .Pigment = 0x5E4C26u, .Summit = Share(std::move(Trunk)), .SummitRadius = 0.0165f });
}

// Ecklonia radiata: Spiny-edged strap lobes on both sides of a short central blade above a slender stipe
OrganPlan FormulateGoldenKelp(const MarineSettings&, GrowthRandom&)
{
    AxisShape Lobe = FormulateKelpBlade(0.36f, 0.026f, { { 0.0f, 0.55f }, { 0.25f, 1.0f }, { 0.7f, 0.75f }, { 1.0f, 0.12f } }, 20u, 10u);
    Lobe.Lobing = 0.22f; Lobe.LobeCount = 16.0f; Lobe.LobePoint = 0.9f; Lobe.Bullation = 0.003f; Lobe.BullationSize = 0.016f; Lobe.Ruffle = 0.22f; Lobe.RuffleCount = 4.0f; Lobe.FootPigment = DecodePigment(0x6A4A14u); Lobe.MiddlePigment = DecodePigment(0x9A7020u); Lobe.TipPigment = DecodePigment(0xB98E30u); AssignWaterCourse(Lobe, -0.35f, 1.0f, 1.5f);
    OrganPlan Middle { .Shape = FormulateKelpBlade(0.62f, 0.034f, { { 0.0f, 0.30f }, { 0.25f, 0.9f }, { 0.6f, 1.0f }, { 1.0f, 0.16f } }, 26u, 10u) };
    Middle.Shape.HalfDepth = 0.0020f; AssignWaterCourse(Middle.Shape, 0.15f, 1.0f, 1.3f);
    Middle.Arrays.push_back({ .Organ = Share({ .Shape = Lobe }), .Order = ArrayOrder::Opposite, .Count = 12u, .From = 0.06f, .Until = 0.94f, .FootAngle = 1.2f, .TipAngle = 0.55f, .LengthCurve = { { 0.0f, 0.6f }, { 0.35f, 1.0f }, { 1.0f, 0.45f } }, .Coplanar = true });
    OrganPlan Stem { .Shape = FormulateStipe(0.58f, 0.0085f, 0.0070f, 0x5E4218u, 0x7E5C22u, 16u, 10u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.25f, 0.6f); Stem.Summit = Share(std::move(Middle));
    return FormulateHoldfast({ .Radius = 0.042f, .Height = 0.050f, .HapteraTiers = 4u, .HapteraWhorl = 8u, .HapteraLength = 0.090f, .HapteraRadius = 0.0040f, .Pigment = 0x7A5A2Eu, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0085f });
}

// Eisenia arborea: A stout stipe that forks once; each arm ends in a tuft of toothed, wrinkled blades
OrganPlan FormulateSouthernSeaPalm(const MarineSettings&, GrowthRandom&)
{
    AxisShape Blade = FormulateKelpBlade(0.40f, 0.024f, { { 0.0f, 0.22f }, { 0.2f, 0.85f }, { 0.55f, 1.0f }, { 1.0f, 0.14f } }, 22u, 10u);
    Blade.Lobing = 0.26f; Blade.LobeCount = 15.0f; Blade.LobePoint = 0.9f; Blade.Bullation = 0.0035f; Blade.BullationSize = 0.014f; Blade.Ruffle = 0.2f; Blade.RuffleCount = 4.0f; AssignWaterCourse(Blade, -0.75f, 1.0f, 2.2f);
    AxisShape Knob = FormulateStipe(0.085f, 0.017f, 0.010f, 0x5E4218u, 0x6E4E1Eu, 10u, 14u);
    AssignRoundSection(Knob, 0.017f, { { 0.0f, 0.7f }, { 0.4f, 1.0f }, { 1.0f, 0.35f } });
    OrganPlan Tuft { .Shape = Knob };
    Tuft.Arrays.push_back({ .Organ = Share({ .Shape = Blade }), .Order = ArrayOrder::Whorled, .Count = 6u, .WhorlSize = 5u, .From = 0.15f, .Until = 0.95f, .FootAngle = 1.35f, .TipAngle = 0.35f, .AngleSpread = 0.25f, .LengthSpread = 0.25f });
    OrganPlan Arm { .Shape = FormulateStipe(0.26f, 0.0125f, 0.0115f, 0x5A3E18u, 0x5E4218u, 12u, 10u) };
    AssignWaterCourse(Arm.Shape, 1.0f, 0.15f, 0.5f); Arm.Summit = Share(std::move(Tuft));
    OrganPlan Trunk { .Shape = FormulateStipe(0.66f, 0.0200f, 0.0160f, 0x503616u, 0x5A3E18u, 18u, 14u) };
    Trunk.Shape.WidthCurve = { { 0.0f, 1.0f }, { 0.8f, 0.80f }, { 1.0f, 1.25f } }; Trunk.Shape.DepthCurve = { { 0.0f, 1.0f }, { 1.0f, 0.72f } }; Trunk.Shape.Wander = 0.15f; AssignWaterCourse(Trunk.Shape, 1.0f, 0.12f, 0.4f);
    Trunk.Summit = Share(std::move(Arm)); Trunk.Straps = 2u; Trunk.StrapAngle = 0.55f;
    return FormulateHoldfast({ .Radius = 0.062f, .Height = 0.075f, .HapteraTiers = 4u, .HapteraWhorl = 9u, .HapteraLength = 0.13f, .HapteraRadius = 0.0058f, .Pigment = 0x6A4B26u, .Summit = Share(std::move(Trunk)), .SummitRadius = 0.0200f });
}

// Egregia menziesii: Flattened straps fringed on both margins with small blades and spindle-shaped floats
OrganPlan FormulateFeatherBoa(const MarineSettings&, GrowthRandom&)
{
    AxisShape Leaflet = FormulateBlade(0.058f, 0.0080f, 0.0005f, { { 0.0f, 0.2f }, { 0.4f, 0.85f }, { 0.75f, 1.0f }, { 1.0f, 0.35f } }, 0x5E4818u, 0x7E641Fu, 0x9C7F2Cu, 7u, 6u);
    Leaflet.Ruffle = 0.2f; Leaflet.RuffleCount = 2.0f; AssignWaterCourse(Leaflet, 0.0f, 0.8f, 0.7f);
    AxisShape Float = FormulateBladder(0.034f, 0.0056f, 0x6E541Cu, 0x9A7C2Eu, 0.25f, 0.4f);
    AxisShape Tip = Leaflet; Tip.Length = 0.020f; Tip.HalfWidth = 0.005f;
    OrganPlan Boa { .Shape = FormulateBlade(2.1f, 0.0115f, 0.0022f, { { 0.0f, 0.55f }, { 0.1f, 1.0f }, { 0.8f, 0.85f }, { 1.0f, 0.3f } }, 0x54400Fu, 0x6E561Cu, 0x8A6E28u, 60u, 10u) };
    Boa.Shape.Relief = 0.0005f; Boa.Shape.ReliefSize = 0.004f; Boa.Shape.Wander = 0.7f; Boa.Shape.WanderCount = 4.0f; Boa.Shape.Twist = 1.6f; AssignWaterCourse(Boa.Shape, 0.55f, 0.9f, 2.0f);
    Boa.Arrays.push_back({ .Organ = Share({ .Shape = Leaflet }), .Order = ArrayOrder::Opposite, .Count = 78u, .From = 0.03f, .Until = 0.99f, .FootAngle = 1.35f, .TipAngle = 0.9f, .AngleSpread = 0.35f, .LengthCurve = { { 0.0f, 0.6f }, { 0.3f, 1.0f }, { 1.0f, 0.5f } }, .LengthSpread = 0.35f });
    Boa.Arrays.push_back({ .Organ = Share({ .Shape = Float, .Summit = Share({ .Shape = Tip }) }), .Order = ArrayOrder::Distichous, .Count = 22u, .From = 0.12f, .Until = 0.95f, .FootAngle = 1.1f, .TipAngle = 0.8f, .AngleSpread = 0.3f });
    return FormulateHoldfast({ .Radius = 0.070f, .Height = 0.075f, .HapteraTiers = 3u, .HapteraWhorl = 9u, .HapteraLength = 0.11f, .HapteraRadius = 0.0048f, .Pigment = 0x6A4B26u, .Shoot = Share(std::move(Boa)), .ShootTiers = 1u, .ShootWhorl = 5u, .OuterAngle = 0.8f, .InnerAngle = 0.7f, .ShootFrom = 0.8f });
}

// Agarum clathratum: Round holes through the whole blade and a broad flat midrib
OrganPlan FormulateSeaColander(const MarineSettings&, GrowthRandom&)
{
    OrganPlan Sieve {};
    Sieve.Shape = FormulateBlade(0.54f, 0.135f, 0.0010f, { { 0.0f, 0.06f }, { 0.08f, 0.55f }, { 0.3f, 0.95f }, { 0.65f, 1.0f }, { 0.9f, 0.7f }, { 1.0f, 0.35f } }, 0x4E3A1Au, 0x6E5426u, 0x86683Au, 128u, 74u);
    Sieve.Shape.Perforations = 900u; Sieve.Shape.Midrib = 0.0024f; Sieve.Shape.MidribShare = 0.09f; Sieve.Shape.RibPigment = DecodePigment(0x5A421Au); Sieve.Shape.RibShare = 0.6f; Sieve.Shape.Ruffle = 0.18f; Sieve.Shape.RuffleCount = 6.0f; Sieve.Shape.Bullation = 0.006f; Sieve.Shape.BullationSize = 0.035f; Sieve.Shape.Wander = 0.3f;
    AssignWaterCourse(Sieve.Shape, 0.35f, 1.0f, 1.1f);
    AxisShape Stem = FormulateStipe(0.14f, 0.0050f, 0.0052f, 0x4E3A1Au, 0x5A421Au, 8u, 10u);
    AssignWaterCourse(Stem, 1.0f, 0.3f, 0.4f);
    return FormulateHoldfast({ .Radius = 0.028f, .Height = 0.030f, .HapteraTiers = 3u, .HapteraWhorl = 7u, .HapteraLength = 0.060f, .HapteraRadius = 0.0028f, .Pigment = 0x5E4626u, .Summit = Share({ .Shape = Stem, .Summit = Share(std::move(Sieve)) }), .SummitRadius = 0.0050f });
}

// Pelagophycus porra: A grapefruit-sized float with two antler-like arms that hold huge hanging blades
OrganPlan FormulateElkKelp(const MarineSettings&, GrowthRandom&)
{
    AxisShape Blade = FormulateKelpBlade(1.75f, 0.155f, { { 0.0f, 0.05f }, { 0.08f, 0.5f }, { 0.3f, 1.0f }, { 0.7f, 0.85f }, { 1.0f, 0.16f } }, 48u, 14u);
    Blade.Ruffle = 0.24f; Blade.RuffleCount = 9.0f; Blade.Bullation = 0.008f; Blade.BullationSize = 0.06f; Blade.HalfDepth = 0.0010f; Blade.Lobing = 0.05f; Blade.LobeCount = 40.0f; Blade.LobePoint = 1.0f; AssignWaterCourse(Blade, -0.75f, 1.0f, 2.2f);
    OrganPlan Arm { .Shape = FormulateStipe(0.70f, 0.0170f, 0.0070f, 0x86662Cu, 0x7A5A24u, 22u, 10u) };
    AssignWaterCourse(Arm.Shape, 0.9f, 0.6f, 0.9f); Arm.Shape.Wander = 0.35f;
    Arm.Arrays.push_back({ .Organ = Share({ .Shape = Blade }), .Order = ArrayOrder::Secund, .Count = 5u, .From = 0.22f, .Until = 0.96f, .FootAngle = 1.2f, .TipAngle = 0.7f, .AngleSpread = 0.35f });
    AxisShape Bulb = FormulateStipe(0.20f, 0.080f, 0.05f, 0x8A6A2Cu, 0xA07C38u, 14u, 18u);
    AssignRoundSection(Bulb, 0.080f, { { 0.0f, 0.30f }, { 0.25f, 0.78f }, { 0.55f, 1.0f }, { 0.85f, 0.72f }, { 1.0f, 0.42f } }); Bulb.Tissue = BladderTissue; Bulb.Wander = 0.0f; Bulb.DepthCurve.back().Measure = 0.24f;
    OrganPlan Float { .Shape = Bulb, .Summit = Share(std::move(Arm)), .Straps = 2u, .StrapAngle = 0.85f };
    OrganPlan Whip { .Shape = FormulateStipe(3.4f, 0.0090f, 0.0240f, 0x6E5226u, 0x86662Cu, 30u, 10u) };
    AssignRoundSection(Whip.Shape, 0.0090f, { { 0.0f, 1.0f }, { 0.7f, 1.3f }, { 0.92f, 1.9f }, { 1.0f, 2.6f } }); AssignWaterCourse(Whip.Shape, 1.0f, 0.28f, 1.2f); Whip.Summit = Share(std::move(Float));
    return FormulateHoldfast({ .Radius = 0.075f, .Height = 0.085f, .HapteraTiers = 4u, .HapteraWhorl = 8u, .HapteraLength = 0.16f, .HapteraRadius = 0.0055f, .Pigment = 0x6E522Cu, .Summit = Share(std::move(Whip)), .SummitRadius = 0.0090f });
}

// Durvillaea antarctica: Honeycombed leathery palm that the surf splits into long whips, on a massive solid disc
OrganPlan FormulateSouthernBullKelp(const MarineSettings&, GrowthRandom&)
{
    AxisShape Lash = FormulateBlade(1.45f, 0.024f, 0.0085f, { { 0.0f, 1.1f }, { 0.3f, 1.0f }, { 1.0f, 0.10f } }, 0x5A3C10u, 0x7E5618u, 0xA67A28u, 34u, 10u);
    Lash.DepthCurve = { { 0.0f, 0.9f }, { 0.4f, 0.75f }, { 1.0f, 0.2f } }; Lash.Wander = 0.8f; Lash.WanderCount = 3.5f; Lash.LengthSpread = 0.35f; Lash.PigmentFrom = 0.3f; AssignWaterCourse(Lash, 0.05f, 1.0f, 1.5f);
    OrganPlan Palm { .Shape = FormulateBlade(0.62f, 0.225f, 0.0075f, { { 0.0f, 0.105f }, { 0.3f, 0.45f }, { 0.7f, 0.85f }, { 1.0f, 1.0f } }, 0x4A3010u, 0x5A3C10u, 0x7E5618u, 20u, 34u) };
    Palm.Shape.PigmentUntil = 0.4f; Palm.Shape.Channel = 0.3f; Palm.Shape.Bullation = 0.004f; Palm.Shape.BullationSize = 0.030f; AssignWaterCourse(Palm.Shape, 0.7f, 0.8f, 0.9f);
    Palm.Summit = Share({ .Shape = Lash }); Palm.Straps = 13u; Palm.StrapAngle = 0.62f; Palm.StrapSpread = 0.10f;
    OrganPlan Stem { .Shape = FormulateStipe(0.26f, 0.0300f, 0.0230f, 0x4A3010u, 0x4E3412u, 10u, 14u) };
    AssignWaterCourse(Stem.Shape, 1.0f, 0.4f, 0.4f); Stem.Summit = Share(std::move(Palm));
    return FormulateHoldfast({ .Radius = 0.115f, .Height = 0.075f, .Pigment = 0x6A4A22u, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0300f, .Columns = 26u });
}

// Saccorhiza polyschides: A hollow warty bulb, a flat stipe with frilled edges and a broad fan of straps
OrganPlan FormulateFurbelows(const MarineSettings&, GrowthRandom&)
{
    AxisShape Finger = FormulateKelpBlade(0.72f, 0.044f, { { 0.0f, 0.95f }, { 0.4f, 1.0f }, { 0.8f, 0.72f }, { 1.0f, 0.12f } }, 24u, 10u);
    Finger.PigmentFrom = 0.35f; Finger.LengthSpread = 0.3f; AssignWaterCourse(Finger, -0.25f, 1.0f, 1.6f);
    OrganPlan Palm { .Shape = FormulateKelpBlade(0.34f, 0.24f, { { 0.0f, 0.10f }, { 0.3f, 0.45f }, { 0.7f, 0.9f }, { 1.0f, 1.0f } }, 16u, 26u) };
    Palm.Shape.PigmentUntil = 0.35f; Palm.Shape.HalfDepth = 0.0014f; AssignWaterCourse(Palm.Shape, 0.2f, 0.9f, 1.0f); Palm.Summit = Share({ .Shape = Finger }); Palm.Straps = 9u; Palm.StrapAngle = 0.60f;
    OrganPlan Stem { .Shape = FormulateBlade(0.62f, 0.024f, 0.0035f, { { 0.0f, 0.8f }, { 0.2f, 1.6f }, { 0.55f, 1.25f }, { 1.0f, 0.95f } }, 0x5A3E16u, 0x6A4A1Au, 0x7A5820u, 60u, 14u) };
    Stem.Shape.Ruffle = 0.75f; Stem.Shape.RuffleCount = 9.0f; Stem.Shape.RuffleReach = 3.2f; Stem.Shape.Wander = 0.2f; AssignWaterCourse(Stem.Shape, 1.0f, 0.4f, 0.7f); Stem.Summit = Share(std::move(Palm));
    OrganPlan Bulb = FormulateHoldfast({ .Radius = 0.095f, .Height = 0.115f, .HapteraTiers = 2u, .HapteraWhorl = 11u, .HapteraLength = 0.055f, .HapteraRadius = 0.0046f, .HapteraForks = 1u, .Pigment = 0x745224u, .Summit = Share(std::move(Stem)), .SummitRadius = 0.0200f, .Columns = 30u });
    AssignRoundSection(Bulb.Shape, 0.095f, { { 0.0f, 0.70f }, { 0.35f, 1.0f }, { 0.65f, 0.92f }, { 0.9f, 0.5f }, { 1.0f, 0.24f } });
    Bulb.Shape.Relief = 0.0095f; Bulb.Shape.ReliefSize = 0.017f; Bulb.Shape.Rows = 26u;
    return Bulb;
}

// Lessonia nigrescens: Many stipes from one massive holdfast, forked again and again into narrow lance-shaped blades
OrganPlan FormulateTangleForest(const MarineSettings&, GrowthRandom&)
{
    AxisShape Branch = FormulateStipe(0.20f, 0.0088f, 0.0076f, 0x33240Eu, 0x4E3714u, 8u, 6u);
    Branch.WidthCurve = { { 0.0f, 0.85f }, { 0.6f, 0.9f }, { 1.0f, 1.4f } }; Branch.DepthCurve = { { 0.0f, 0.8f }, { 1.0f, 0.8f } }; Branch.Wander = 0.35f; AssignWaterCourse(Branch, 1.0f, 0.55f, 0.35f);
    AxisShape Lance = FormulateKelpBlade(0.62f, 0.0165f, { { 0.0f, 0.38f }, { 0.25f, 1.0f }, { 0.6f, 0.9f }, { 1.0f, 0.06f } }, 20u, 6u);
    Lance.FootPigment = DecodePigment(0x3E2B10u); Lance.MiddlePigment = DecodePigment(0x5E4218u); Lance.TipPigment = DecodePigment(0x7C5A22u); Lance.HalfDepth = 0.0010f; Lance.Wander = 0.5f; AssignWaterCourse(Lance, -0.30f, 1.0f, 1.8f);
    return FormulateHoldfast({ .Radius = 0.125f, .Height = 0.085f, .HapteraTiers = 2u, .HapteraWhorl = 12u, .HapteraLength = 0.06f, .HapteraRadius = 0.0075f, .HapteraForks = 1u, .Pigment = 0x4A341Au, .Shoot = FormulateForking({ .Segment = Branch, .Tip = Lance, .Levels = 4u, .LengthRatio = 0.88f, .WidthRatio = 0.84f, .StrapAngle = 0.34f, .PlaneTurn = 1.0f, .EndChance = 0.05f }), .ShootTiers = 2u, .ShootWhorl = 5u, .OuterAngle = 0.75f, .InnerAngle = 0.25f, .ShootFrom = 0.68f, .Columns = 26u });
}

// Chorda filum: Unbranched slimy cords, gas-filled and only millimetres thick, several metres long
OrganPlan FormulateDeadMansRope(const MarineSettings&, GrowthRandom&)
{
    AxisShape Cord = FormulateStipe(2.7f, 0.0030f, 0.0010f, 0x54401Au, 0x94783Au, 70u, 6u);
    AssignRoundSection(Cord, 0.0030f, { { 0.0f, 0.4f }, { 0.08f, 0.9f }, { 0.5f, 1.0f }, { 1.0f, 0.18f } }); Cord.Wander = 0.9f; Cord.WanderCount = 6.0f; Cord.LengthSpread = 0.4f; AssignWaterCourse(Cord, 1.0f, 0.75f, 1.8f);
    return FormulateHoldfast({ .Radius = 0.020f, .Height = 0.010f, .Pigment = 0x5E4A28u, .Shoot = Share({ .Shape = Cord }), .ShootTiers = 3u, .ShootWhorl = 6u, .OuterAngle = 0.7f, .InnerAngle = 0.15f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY ENTRIES
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<MarineEntry, 17u> Entries
{{
    { "giant_kelp", "Giant kelp", "Macrocystis pyrifera", "Laminariales, Laminariaceae", "Kelp forest", "Eastern Pacific and Southern Ocean", "One pear-shaped bladder at the foot of every wrinkled blade, along ropes that reach the surface", ShoreZone::Subtidal, GroundCategory::Rock, 6.0f, 30.0f, 1.00f, &FormulateGiantKelp },
    { "bull_kelp", "Bull kelp", "Nereocystis luetkeana", "Laminariales, Laminariaceae", "Kelp forest", "Alaska to central California", "A single whip-like stipe that ends in one large float with a crown of long streaming blades", ShoreZone::Subtidal, GroundCategory::Rock, 3.0f, 20.0f, 1.00f, &FormulateBullKelp },
    { "oarweed", "Oarweed", "Laminaria digitata", "Laminariales, Laminariaceae", "Kelp forest", "North Atlantic, low-water mark", "A smooth, flexible stipe and a leathery blade split into finger-like straps", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 8.0f, 0.90f, &FormulateOarweed },
    { "forest_kelp", "Forest kelp (cuvie)", "Laminaria hyperborea", "Laminariales, Laminariaceae", "Kelp forest", "Northeast Atlantic", "A stiff, rough, upright stipe that tapers to the top and carries red epiphytes below a digitate blade", ShoreZone::Subtidal, GroundCategory::Rock, 2.0f, 30.0f, 0.55f, &FormulateForestKelp },
    { "sugar_kelp", "Sugar kelp", "Saccharina latissima", "Laminariales, Laminariaceae", "Kelp forest", "Cold northern Atlantic and Pacific", "One undivided belt with a blistered middle and a deeply frilled margin", ShoreZone::Subtidal, GroundCategory::Rock, 1.0f, 25.0f, 1.00f, &FormulateSugarKelp },
    { "winged_kelp", "Winged kelp", "Alaria esculenta", "Laminariales, Alariaceae", "Kelp forest", "Exposed North Atlantic shores", "A pale midrib through a thin torn blade, with a cluster of finger-shaped sporophylls on the stipe", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 8.0f, 1.00f, &FormulateWingedKelp },
    { "wakame", "Wakame", "Undaria pinnatifida", "Laminariales, Alariaceae", "Kelp forest", "Northwest Pacific; introduced worldwide", "Pinnate lobes on both sides of a flat midrib and a corkscrew sporophyll around the stipe", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 12.0f, 1.00f, &FormulateWakame },
    { "sea_palm", "Sea palm", "Postelsia palmaeformis", "Laminariales, Laminariaceae", "Kelp forest", "Wave-beaten Pacific coast of North America", "A hollow, self-supporting trunk with a drooping crown of grooved, toothed blades", ShoreZone::Intertidal, GroundCategory::Rock, -1.5f, 0.5f, 0.45f, &FormulateSeaPalm },
    { "golden_kelp", "Golden kelp", "Ecklonia radiata", "Laminariales, Lessoniaceae", "Kelp forest", "Southern Australia, New Zealand, South Africa", "Spiny-edged strap lobes on both sides of a short central blade above a slender stipe", ShoreZone::Subtidal, GroundCategory::Rock, 1.0f, 40.0f, 0.85f, &FormulateGoldenKelp },
    { "southern_sea_palm", "Southern sea palm", "Eisenia arborea", "Laminariales, Lessoniaceae", "Kelp forest", "Southern California and Baja California", "A stout stipe that forks once; each arm ends in a tuft of toothed, wrinkled blades", ShoreZone::Subtidal, GroundCategory::Rock, 2.0f, 20.0f, 0.60f, &FormulateSouthernSeaPalm },
    { "feather_boa", "Feather boa kelp", "Egregia menziesii", "Laminariales, Lessoniaceae", "Kelp forest", "Alaska to Baja California", "Flattened straps fringed on both margins with small blades and spindle-shaped floats", ShoreZone::Subtidal, GroundCategory::Rock, -0.5f, 15.0f, 1.00f, &FormulateFeatherBoa },
    { "sea_colander", "Sea colander", "Agarum clathratum", "Laminariales, Costariaceae", "Kelp forest", "Cold North Atlantic and North Pacific", "Round holes through the whole blade and a broad flat midrib", ShoreZone::Subtidal, GroundCategory::Rock, 3.0f, 40.0f, 0.80f, &FormulateSeaColander },
    { "elk_kelp", "Elk kelp", "Pelagophycus porra", "Laminariales, Laminariaceae", "Kelp forest", "Deep reefs off California", "A grapefruit-sized float with two antler-like arms that hold huge hanging blades", ShoreZone::Subtidal, GroundCategory::Rock, 20.0f, 40.0f, 1.00f, &FormulateElkKelp },
    { "southern_bull_kelp", "Southern bull kelp", "Durvillaea antarctica", "Fucales, Durvillaeaceae", "Kelp forest", "Subantarctic surf shores", "Honeycombed leathery palm that the surf splits into long whips, on a massive solid disc", ShoreZone::Subtidal, GroundCategory::Rock, -0.5f, 5.0f, 0.95f, &FormulateSouthernBullKelp },
    { "furbelows", "Furbelows", "Saccorhiza polyschides", "Tilopteridales, Phyllariaceae", "Kelp forest", "Northeast Atlantic", "A hollow warty bulb, a flat stipe with frilled edges and a broad fan of straps", ShoreZone::Subtidal, GroundCategory::Rock, 0.5f, 25.0f, 0.90f, &FormulateFurbelows },
    { "tangle_forest", "Black southern kelp", "Lessonia nigrescens", "Laminariales, Lessoniaceae", "Kelp forest", "Chile and Peru", "Many stipes from one massive holdfast, forked again and again into narrow lance-shaped blades", ShoreZone::Subtidal, GroundCategory::Rock, 0.0f, 8.0f, 0.80f, &FormulateTangleForest },
    { "dead_mans_rope", "Dead man's rope", "Chorda filum", "Laminariales, Chordaceae", "Kelp forest", "Sheltered North Atlantic bays", "Unbranched slimy cords, gas-filled and only millimetres thick, several metres long", ShoreZone::Subtidal, GroundCategory::Sand, 0.5f, 20.0f, 1.00f, &FormulateDeadMansRope },
}};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateKelps() noexcept { return Entries; }

} // namespace Frontier::GeometrySpace::MarineFlora
