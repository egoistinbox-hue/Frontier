/*============================================================================================================================================
                                                               FANPALMLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: palms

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

void GrowMexicanBluePalm(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    FanPalmPlan Plan {};
    Plan.Trunk = { .Length = 2.7f, .FootRadius = 0.22f, .TipRadius = 0.175f, .Taper = 0.85f, .Flare = 0.26f, .Wander = 0.05f, .Relief = 0.08f, .ReliefSize = 0.042f, .Ringing = 0.07f, .RingSpacing = 0.050f, .Rows = 82u, .Columns = 46u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x766A5Cu), .TipPigment = DecodePigment(0x8C7E6Cu), .CrackPigment = DecodePigment(0x3A322Au) };
    Plan.FrondCount = 24u; Plan.SkirtCount = 14u; Plan.SkirtPigment = DecodePigment(0xA6967Cu);
    Plan.PetioleLength = 0.88f; Plan.PetioleRadius = 0.020f; Plan.PetioleThorns = 10u;
    Plan.PetioleThorn = FormulateTooth(0.0062f, 0.0018f, 0xB08E62u, 0x6A482Au, 0.65f);
    Plan.Segments = 24u; Plan.FanArc = 1.90f;
    Plan.Segment = { .Length = 0.68f, .Width = 0.038f, .Thickness = 0.0014f, .FootWidth = 0.88f, .WidestPosition = 0.35f, .TipPower = 2.0f, .TipExponent = 0.85f, .Bend = 0.14f, .Droop = 0.12f, .Fold = 1.05f, .FoldTip = 0.70f, .VeinSpacing = 0.0038f, .Rows = 8u, .Columns = 6u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xAEBEB8u), .Pigment = DecodePigment(0x94B0B4u), .TipPigment = DecodePigment(0x9EB8BAu) };
    Plan.Inflorescences = 4u;
    StalkShape& Spadix = Plan.Inflorescence;
    Spadix.Category = StalkCategory::Panicle; Spadix.Axis = { .Length = 2.55f, .FootRadius = 0.014f, .TipRadius = 0.0038f, .Wander = 0.12f, .Rise = 1.55f, .Pull = { 0.0f, 0.0f, -1.0f }, .Rows = 62u, .Columns = 10u, .Tissue = TissueCategory::Epidermis, .FootPigment = DecodePigment(0xC2BC98u), .TipPigment = DecodePigment(0xE6E0BEu) };
    Spadix.Bracts = 6u; Spadix.FlowerFrom = 0.32f; Spadix.Branches = 22u; Spadix.BranchLength = 0.36f; Spadix.BranchAngle = 0.70f; Spadix.BranchRise = -0.30f; Spadix.Flowers = 22u;
    Spadix.Flower = FormulateTubeFlower(0.0032f, 0.0016f, 0xEDE8CAu, 0xF8F4E2u, 0.0015f); Spadix.Flower.Petal.Length = 0.0032f;
    Plan.Root = FormulateFibrousRoot(1.25f, 32u, 0x7A644Cu, 0xB49C7Cu);
    GrowFanPalm(Skin, Settings, Plan, Random);
}

void GrowDoumPalm(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    FanPalmPlan Plan {};
    Plan.Trunk = { .Length = 1.65f, .FootRadius = 0.165f, .TipRadius = 0.130f, .Taper = 0.88f, .Flare = 0.30f, .Wander = 0.10f, .Relief = 0.06f, .ReliefSize = 0.036f, .Ringing = 0.09f, .RingSpacing = 0.042f, .Rows = 54u, .Columns = 40u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x645446u), .TipPigment = DecodePigment(0x786654u), .CrackPigment = DecodePigment(0x2E241Cu) };
    Plan.Forks = 2u; Plan.ForkAngle = 0.38f; Plan.ForkRatio = 0.76f;
    Plan.FrondCount = 14u; Plan.SkirtCount = 4u; Plan.SkirtPigment = DecodePigment(0x988058u);
    Plan.PetioleLength = 0.62f; Plan.PetioleRadius = 0.015f; Plan.PetioleThorns = 9u;
    Plan.PetioleThorn = FormulateTooth(0.0070f, 0.0020f, 0x8E6E44u, 0x3A2416u, 0.85f);
    Plan.Segments = 18u; Plan.FanArc = 1.85f;
    Plan.Segment = { .Length = 0.52f, .Width = 0.034f, .Thickness = 0.0012f, .FootWidth = 0.86f, .WidestPosition = 0.35f, .TipPower = 2.0f, .TipExponent = 0.85f, .Bend = 0.22f, .Droop = 0.20f, .Fold = 0.95f, .FoldTip = 0.60f, .VeinSpacing = 0.0036f, .Rows = 8u, .Columns = 6u, .FootPigment = DecodePigment(0x9EAE7Au), .Pigment = DecodePigment(0x78966Cu), .TipPigment = DecodePigment(0x88A072u) };
    Plan.Inflorescences = 2u;
    StalkShape& Spadix = Plan.Inflorescence;
    Spadix.Category = StalkCategory::Panicle; Spadix.Axis = { .Length = 0.92f, .FootRadius = 0.012f, .TipRadius = 0.005f, .Rise = 1.25f, .Pull = { 0.0f, 0.0f, -1.0f }, .Rows = 32u, .Columns = 10u, .Tissue = TissueCategory::Bark, .FootPigment = DecodePigment(0x866844u), .TipPigment = DecodePigment(0x9A784Eu) };
    Spadix.Bracts = 3u; Spadix.FlowerFrom = 0.35f; Spadix.Branches = 6u; Spadix.BranchLength = 0.26f; Spadix.BranchAngle = 0.65f; Spadix.Flowers = 5u; Spadix.FruitShare = 0.92f;
    Spadix.Flower = FormulateTubeFlower(0.004f, 0.002f, 0xC8B878u, 0xDCD090u, 0.001f);
    Spadix.Fruit = { .Length = 0.064f, .Radius = 0.028f, .FootRatio = 0.55f, .TipRatio = 0.62f, .Rows = 12u, .Columns = 14u, .FootPigment = DecodePigment(0x8E562Cu), .Pigment = DecodePigment(0x7C401Eu), .TipPigment = DecodePigment(0x683218u) };
    Plan.Root = FormulateFibrousRoot(1.30f, 30u, 0x6E543Cu, 0xAA8C68u);
    GrowFanPalm(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateFanPalmRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 2u> Rules
    {{
        { "mexican_blue_palm", GrowMexicanBluePalm },
        { "doum_palm", GrowDoumPalm },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
