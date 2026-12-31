/*============================================================================================================================================
                                                                GRASSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: desert grasses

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

void GrowPurpleThreeawn(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.052f; Plan.CrownHeight = 0.014f; Plan.Blades = 420u; Plan.InnerAngle = 0.08f; Plan.OuterAngle = 0.95f; Plan.DeadShare = 0.28f;
    Plan.Blade = FormulateGrassBlade(0.165f, 0.0019f, 2.5f, 0.85f, 0xC0B684u, 0x9CA270u, 0xB8A06Cu);
    Plan.Culms = 58u; Plan.Culm = FormulateTwig(0.34f, 0.0009f, 0.0005f, 0xA89C64u, 0xA87E6Cu, 18u, 5u, 0.35f, -0.1f); Plan.CulmLeaves = 1u;
    Plan.HeadLength = 0.140f; Plan.HeadBranches = 13u; Plan.HeadBranchLength = 0.022f; Plan.HeadAngle = 0.38f; Plan.Spikelets = 2u; Plan.Spikelet = { .Length = 0.0100f, .Radius = 0.0005f, .Awns = 3u, .AwnLength = 0.052f, .AwnSpread = 0.38f, .Pigment = DecodePigment(0x8E4A62u), .AwnPigment = DecodePigment(0xB07A7Cu) };
    Plan.Root = FormulateGrassRoot(0.45f, 32u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowSideoatsGrama(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.085f; Plan.CrownHeight = 0.022f; Plan.Blades = 540u; Plan.InnerAngle = 0.08f; Plan.OuterAngle = 1.12f; Plan.DeadShare = 0.20f;
    Plan.Blade = FormulateGrassBlade(0.28f, 0.0045f, 0.85f, 0.95f, 0xC2C290u, 0x829E78u, 0xAE9E74u);
    Plan.Culms = 42u; Plan.Culm = FormulateTwig(0.64f, 0.0012f, 0.0006f, 0xA4AC72u, 0xC4B47Eu, 22u, 5u, 0.42f, -0.20f); Plan.CulmLeaves = 2u;
    Plan.Head = HeadCategory::Comb; Plan.HeadLength = 0.20f; Plan.HeadBranches = 34u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 1.48f;
    Plan.Spikelet = { .Length = 0.0085f, .Radius = 0.0012f, .Awns = 2u, .AwnLength = 0.0035f, .AwnSpread = 0.35f, .Pigment = DecodePigment(0xB89C74u), .AwnPigment = DecodePigment(0xDE6A2Cu) };
    Plan.Root = FormulateGrassRoot(0.65f, 36u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowBlueGrama(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.062f; Plan.CrownHeight = 0.014f; Plan.Blades = 620u; Plan.InnerAngle = 0.10f; Plan.OuterAngle = 1.18f; Plan.DeadShare = 0.18f;
    Plan.Blade = FormulateGrassBlade(0.135f, 0.0023f, 0.7f, 1.25f, 0xBEBE8Cu, 0x8AA06Au, 0xA8A070u); Plan.Blade.Twist = 1.4f;
    Plan.Culms = 38u; Plan.Culm = FormulateTwig(0.31f, 0.0008f, 0.0005f, 0xA0A868u, 0xBCAE72u, 18u, 5u, 0.35f, 0.15f); Plan.CulmLeaves = 1u;
    Plan.Head = HeadCategory::Comb; Plan.HeadLength = 0.038f; Plan.HeadBranches = 2u; Plan.HeadBranchLength = 0.036f; Plan.HeadAngle = 1.35f; Plan.Spikelets = 38u; Plan.Spikelet = { .Length = 0.0056f, .Radius = 0.0006f, .Awns = 3u, .AwnLength = 0.0024f, .AwnSpread = 0.4f, .Pigment = DecodePigment(0x8A6A78u), .AwnPigment = DecodePigment(0xC8B088u) };
    Plan.Root = FormulateGrassRoot(0.45f, 34u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowBuffelgrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.095f; Plan.CrownHeight = 0.025f; Plan.Blades = 460u; Plan.InnerAngle = 0.12f; Plan.OuterAngle = 1.15f; Plan.DeadShare = 0.24f;
    Plan.Blade = FormulateGrassBlade(0.24f, 0.0056f, 1.1f, 0.78f, 0xC4BE8Eu, 0x86A268u, 0xB2A670u);
    Plan.Culms = 46u; Plan.Culm = FormulateTwig(0.48f, 0.0014f, 0.0007f, 0xAEA872u, 0xBCA67Cu, 20u, 5u, 0.45f, 0.15f); Plan.CulmLeaves = 2u;
    Plan.Head = HeadCategory::Brush; Plan.HeadLength = 0.088f; Plan.HeadBranches = 64u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 1.15f;
    Plan.Spikelet = { .Length = 0.0055f, .Radius = 0.0011f, .Awns = 3u, .AwnLength = 0.0095f, .AwnSpread = 0.48f, .Plumes = 9u, .PlumeLength = 0.0022f, .Pigment = DecodePigment(0x7C526Au), .AwnPigment = DecodePigment(0xD8C6ACu) };
    Plan.Root = FormulateGrassRoot(0.68f, 36u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowIndianRicegrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.050f; Plan.CrownHeight = 0.016f; Plan.Blades = 360u; Plan.InnerAngle = 0.06f; Plan.OuterAngle = 0.72f; Plan.DeadShare = 0.16f;
    Plan.Blade = FormulateGrassBlade(0.29f, 0.0026f, 2.5f, 0.55f, 0xC4C08Cu, 0x92A66Cu, 0xB0A870u);
    Plan.Culms = 34u; Plan.Culm = FormulateTwig(0.34f, 0.0012f, 0.0006f, 0xB0AE74u, 0xCDBE86u, 18u, 5u, 0.3f, 0.15f); Plan.CulmLeaves = 2u;
    Plan.HeadLength = 0.150f; Plan.HeadBranches = 13u; Plan.HeadBranchLength = 0.085f; Plan.HeadAngle = 0.95f; Plan.Spikelets = 4u; Plan.Spikelet = { .Length = 0.0052f, .Radius = 0.0013f, .Awns = 1u, .AwnLength = 0.0045f, .Pigment = DecodePigment(0xCBB680u), .AwnPigment = DecodePigment(0xD8C89Cu) };
    Plan.Root = FormulateGrassRoot(0.50f, 32u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowBigGalleta(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.135f; Plan.CrownHeight = 0.035f; Plan.Blades = 520u; Plan.InnerAngle = 0.10f; Plan.OuterAngle = 1.02f; Plan.DeadShare = 0.34f; Plan.DeadPigment = DecodePigment(0xC4B288u);
    Plan.Blade = FormulateGrassBlade(0.19f, 0.0040f, 1.3f, 0.65f, 0xC8C098u, 0x9AA87Cu, 0xB4A878u);
    Plan.Culms = 105u; Plan.Culm = FormulateTwig(0.56f, 0.0019f, 0.0010f, 0xB8AC84u, 0xC8BA8Cu, 26u, 6u, 0.55f, 0.25f); Plan.Culm.Ringing = 0.10f; Plan.Culm.RingSpacing = 0.055f; Plan.CulmLeaves = 6u;
    Plan.Head = HeadCategory::Brush; Plan.HeadLength = 0.075f; Plan.HeadBranches = 42u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 0.55f; Plan.Spikelet = { .Length = 0.0090f, .Radius = 0.0013f, .Awns = 3u, .AwnLength = 0.004f, .AwnSpread = 0.35f, .Pigment = DecodePigment(0xD4C494u), .AwnPigment = DecodePigment(0xE8DEC0u) };
    Plan.Root = FormulateGrassRoot(0.75f, 38u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowAlbardine(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.115f; Plan.CrownHeight = 0.026f; Plan.Blades = 640u; Plan.InnerAngle = 0.05f; Plan.OuterAngle = 0.78f; Plan.DeadShare = 0.20f;
    Plan.Blade = FormulateGrassBlade(0.42f, 0.0025f, 2.9f, 0.35f, 0xC0BA90u, 0x93A67Cu, 0xACA878u);
    Plan.Culms = 44u; Plan.Culm = FormulateTwig(0.42f, 0.0016f, 0.0013f, 0xA8AA78u, 0xB4B080u, 22u, 6u, 0.18f, 0.15f); Plan.CulmLeaves = 0u; Plan.Head = HeadCategory::Flower; Plan.FruitShare = 1.0f; Plan.BudShare = 0.0f;
    // One silky spikelet inside a papery hood
    Plan.Fruit = { .Length = 0.044f, .Radius = 0.0052f, .FootRatio = 0.35f, .TipRatio = 0.12f, .Curve = 0.35f, .Flatness = 0.6f, .ThornCount = 70u, .Thorn = { .Length = 0.0085f, .Radius = 0.00012f, .Sway = 0.3f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Wool, .FootPigment = DecodePigment(0xE8E0C8u), .TipPigment = DecodePigment(0xF4F0E2u) }, .Rows = 16u, .Columns = 10u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xC8BC88u), .Pigment = DecodePigment(0xE4D8B0u), .TipPigment = DecodePigment(0xD8C494u) };
    Plan.Root = FormulateGrassRoot(0.60f, 36u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowEsparto(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.180f; Plan.CrownHeight = 0.060f; Plan.Blades = 1100u; Plan.InnerAngle = 0.05f; Plan.OuterAngle = 0.98f; Plan.DeadShare = 0.24f;
    Plan.Blade = FormulateGrassBlade(0.76f, 0.0036f, 2.8f, 1.15f, 0xC4BC88u, 0x8E9E62u, 0xA89E64u); Plan.Blade.Rows = 13u;
    Plan.Culms = 34u; Plan.Culm = FormulateTwig(1.15f, 0.0028f, 0.0014f, 0xB0A870u, 0xD0BE84u, 28u, 6u, 0.18f, 0.2f); Plan.CulmLeaves = 1u;
    Plan.HeadLength = 0.30f; Plan.HeadBranches = 24u; Plan.HeadBranchLength = 0.055f; Plan.HeadAngle = 0.28f; Plan.Spikelets = 5u; Plan.Spikelet = { .Length = 0.0150f, .Radius = 0.0011f, .Awns = 1u, .AwnLength = 0.038f, .Pigment = DecodePigment(0xDCC88Cu), .AwnPigment = DecodePigment(0xE4D4A4u) };
    Plan.Root = FormulateGrassRoot(0.85f, 42u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDeergrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.19f; Plan.CrownHeight = 0.055f; Plan.Blades = 1400u; Plan.InnerAngle = 0.06f; Plan.OuterAngle = 1.38f; Plan.DeadShare = 0.22f; Plan.DeadPigment = DecodePigment(0xC2AE80u);
    Plan.Blade = FormulateGrassBlade(0.72f, 0.0042f, 1.8f, 1.05f, 0xC8C494u, 0x88A07Au, 0xAEAA7Eu);
    Plan.Culms = 68u; Plan.Culm = FormulateTwig(1.12f, 0.0016f, 0.0008f, 0xB8B27Cu, 0xD4C68Eu, 24u, 5u, 0.28f, -0.15f); Plan.CulmLeaves = 1u;
    Plan.Head = HeadCategory::Brush; Plan.HeadLength = 0.28f; Plan.HeadBranches = 68u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 0.22f;
    Plan.Spikelet = { .Length = 0.0048f, .Radius = 0.00075f, .Awns = 1u, .AwnLength = 0.0025f, .Pigment = DecodePigment(0xC8BA88u), .AwnPigment = DecodePigment(0xDED2A4u) };
    Plan.Root = FormulateGrassRoot(1.15f, 42u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowFluffGrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.022f; Plan.CrownHeight = 0.008f; Plan.Blades = 260u; Plan.InnerAngle = 0.20f; Plan.OuterAngle = 1.30f; Plan.DeadShare = 0.30f;
    Plan.Blade = FormulateGrassBlade(0.042f, 0.0011f, 2.2f, 0.55f, 0xC4BC94u, 0x9AA87Cu, 0xB8A878u);
    Plan.Culms = 34u; Plan.Culm = FormulateTwig(0.062f, 0.0006f, 0.0004f, 0xB4AC80u, 0xC8BC90u, 12u, 5u, 0.6f, 0.0f); Plan.CulmLeaves = 0u;
    // Woolly clusters among short leaves
    Plan.Head = HeadCategory::Brush; Plan.HeadLength = 0.013f; Plan.HeadBranches = 11u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 0.75f; Plan.Spikelet = { .Length = 0.0070f, .Radius = 0.0007f, .Awns = 1u, .AwnLength = 0.0075f, .Plumes = 30u, .PlumeLength = 0.0042f, .Pigment = DecodePigment(0xDCD0B4u), .AwnPigment = DecodePigment(0xF2EEE2u) };
    Plan.Root = FormulateGrassRoot(0.16f, 24u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowTurgidPanic(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.155f; Plan.CrownHeight = 0.045f; Plan.Blades = 240u; Plan.InnerAngle = 0.15f; Plan.OuterAngle = 1.05f; Plan.DeadShare = 0.30f;
    Plan.Blade = FormulateGrassBlade(0.115f, 0.0052f, 1.2f, 0.45f, 0xC4C08Cu, 0x98A874u, 0xB4A870u);
    Plan.Culms = 130u; Plan.Culm = FormulateTwig(0.68f, 0.0024f, 0.0010f, 0xBEB07Cu, 0xB8B47Cu, 28u, 7u, 0.95f, 0.45f); Plan.Culm.Ringing = 0.14f; Plan.Culm.RingSpacing = 0.075f; Plan.CulmLeaves = 6u;
    Plan.HeadLength = 0.085f; Plan.HeadBranches = 8u; Plan.HeadBranchLength = 0.035f; Plan.HeadAngle = 0.62f; Plan.Spikelets = 3u; Plan.Spikelet = { .Length = 0.0038f, .Radius = 0.0012f, .Awns = 0u, .Pigment = DecodePigment(0xC4B878u) };
    Plan.Root = FormulateGrassRoot(0.90f, 40u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDesertNeedlegrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.062f; Plan.CrownHeight = 0.022f; Plan.Blades = 560u; Plan.InnerAngle = 0.05f; Plan.OuterAngle = 0.92f; Plan.DeadShare = 0.38f; Plan.DeadPigment = DecodePigment(0xC4AE7Cu);
    Plan.Blade = FormulateGrassBlade(0.24f, 0.0020f, 2.6f, 0.35f, 0xB4866Au, 0x9AA468u, 0xB8A870u);
    Plan.Culms = 44u; Plan.Culm = FormulateTwig(0.32f, 0.0014f, 0.0009f, 0xB0A46Cu, 0xC8B884u, 18u, 5u, 0.2f, 0.1f); Plan.CulmLeaves = 1u;
    // Bent awn, hairy up to the knee
    Plan.Head = HeadCategory::Brush; Plan.HeadLength = 0.115f; Plan.HeadBranches = 26u; Plan.HeadBranchLength = 0.0f; Plan.HeadAngle = 0.30f; Plan.Spikelet = { .Length = 0.0130f, .Radius = 0.0009f, .Awns = 1u, .AwnLength = 0.036f, .Plumes = 36u, .PlumeLength = 0.0060f, .Pigment = DecodePigment(0xD8C690u), .AwnPigment = DecodePigment(0xEDE4C8u) };
    Plan.Root = FormulateGrassRoot(0.50f, 34u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowAlkaliSacaton(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.115f; Plan.CrownHeight = 0.030f; Plan.Blades = 620u; Plan.InnerAngle = 0.06f; Plan.OuterAngle = 0.95f; Plan.DeadShare = 0.22f;
    Plan.Blade = FormulateGrassBlade(0.46f, 0.0042f, 1.0f, 0.95f, 0xC8C494u, 0x93A674u, 0xB0A874u);
    Plan.Culms = 48u; Plan.Culm = FormulateTwig(0.72f, 0.0018f, 0.0009f, 0xB4AE78u, 0xC8B884u, 24u, 6u, 0.3f, 0.1f); Plan.CulmLeaves = 2u;
    Plan.HeadLength = 0.30f; Plan.HeadBranches = 24u; Plan.HeadBranchLength = 0.125f; Plan.HeadAngle = 1.05f; Plan.Spikelets = 9u; Plan.Spikelet = { .Length = 0.0024f, .Radius = 0.00055f, .Awns = 0u, .Pigment = DecodePigment(0xB08C8Cu) };
    Plan.Root = FormulateGrassRoot(0.95f, 38u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowPlumedBushmanGrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.055f; Plan.CrownHeight = 0.018f; Plan.Blades = 420u; Plan.InnerAngle = 0.08f; Plan.OuterAngle = 1.10f; Plan.DeadShare = 0.22f;
    Plan.Blade = FormulateGrassBlade(0.115f, 0.0021f, 2.4f, 0.75f, 0xC8BE92u, 0xA6B080u, 0xB8AA74u);
    Plan.Culms = 42u; Plan.Culm = FormulateTwig(0.25f, 0.0008f, 0.0004f, 0xB4B078u, 0xD0C08Cu, 16u, 5u, 0.4f, 0.2f); Plan.CulmLeaves = 1u;
    Plan.HeadLength = 0.090f; Plan.HeadBranches = 9u; Plan.HeadBranchLength = 0.016f; Plan.HeadAngle = 0.45f; Plan.Spikelets = 1u; Plan.Spikelet = { .Length = 0.0100f, .Radius = 0.0007f, .Awns = 1u, .AwnLength = 0.048f, .Plumes = 66u, .PlumeLength = 0.0068f, .Pigment = DecodePigment(0xD8C894u), .AwnPigment = DecodePigment(0xEEE6CCu) };
    Plan.Root = FormulateGrassRoot(0.42f, 30u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDrinn(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.15f; Plan.CrownHeight = 0.030f; Plan.Blades = 760u; Plan.InnerAngle = 0.04f; Plan.OuterAngle = 0.78f; Plan.DeadShare = 0.20f;
    Plan.Blade = FormulateGrassBlade(0.68f, 0.0052f, 2.8f, 0.22f, 0xC4B884u, 0x9CA878u, 0xB4A872u); Plan.Blade.SpineLength = 0.006f; Plan.Blade.SpinePigment = DecodePigment(0xA88C58u);
    Plan.Culms = 60u; Plan.Culm = FormulateTwig(0.85f, 0.0021f, 0.0010f, 0xB4AC74u, 0xCDBD88u, 22u, 6u, 0.25f, 0.1f); Plan.CulmLeaves = 1u;
    Plan.HeadLength = 0.26f; Plan.HeadBranches = 15u; Plan.HeadBranchLength = 0.075f; Plan.HeadAngle = 0.38f; Plan.Spikelets = 3u; Plan.Spikelet = { .Length = 0.0110f, .Radius = 0.0009f, .Awns = 3u, .AwnLength = 0.017f, .AwnSpread = 0.22f, .Plumes = 15u, .PlumeLength = 0.0034f, .Pigment = DecodePigment(0xD0BC84u), .AwnPigment = DecodePigment(0xE4D8B4u) };
    Plan.Root = FormulateGrassRoot(1.3f, 40u); Plan.Root.LateralDip = 0.25f;
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowDuneBushmanGrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.21f; Plan.CrownHeight = 0.045f; Plan.Blades = 900u; Plan.InnerAngle = 0.05f; Plan.OuterAngle = 0.95f; Plan.DeadShare = 0.32f; Plan.DeadPigment = DecodePigment(0xC4AC78u);
    Plan.Blade = FormulateGrassBlade(0.82f, 0.0060f, 2.6f, 0.45f, 0xC8BC88u, 0xA4A872u, 0xC0AE72u); Plan.Blade.Rows = 12u;
    Plan.Culms = 110u; Plan.Culm = FormulateTwig(1.25f, 0.0026f, 0.0012f, 0xB8AC70u, 0xCDBB82u, 26u, 6u, 0.35f, 0.15f); Plan.Culm.Ringing = 0.06f; Plan.Culm.RingSpacing = 0.14f; Plan.CulmLeaves = 3u;
    Plan.HeadLength = 0.22f; Plan.HeadBranches = 13u; Plan.HeadBranchLength = 0.055f; Plan.HeadAngle = 0.32f; Plan.Spikelets = 3u; Plan.Spikelet = { .Length = 0.0120f, .Radius = 0.0010f, .Awns = 3u, .AwnLength = 0.020f, .AwnSpread = 0.12f, .Pigment = DecodePigment(0xD8C48Cu), .AwnPigment = DecodePigment(0xE8DAB0u) };
    Plan.Root = FormulateGrassRoot(1.6f, 46u); Plan.Root.LateralDip = 0.12f;
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowSilkyBushmanGrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.075f; Plan.CrownHeight = 0.020f; Plan.Blades = 480u; Plan.InnerAngle = 0.06f; Plan.OuterAngle = 1.05f; Plan.DeadShare = 0.25f;
    Plan.Blade = FormulateGrassBlade(0.24f, 0.0020f, 2.6f, 0.85f, 0xD0C89Eu, 0xA6B082u, 0xC4B888u);
    Plan.Culms = 48u; Plan.Culm = FormulateTwig(0.46f, 0.0009f, 0.00045f, 0xC4BC8Au, 0xDDD6ACu, 18u, 5u, 0.35f, 0.15f); Plan.CulmLeaves = 1u;
    Plan.HeadLength = 0.16f; Plan.HeadBranches = 12u; Plan.HeadBranchLength = 0.032f; Plan.HeadAngle = 0.55f; Plan.Spikelets = 2u;
    Plan.Spikelet = { .Length = 0.0095f, .Radius = 0.00065f, .Awns = 1u, .AwnLength = 0.042f, .Plumes = 48u, .PlumeLength = 0.0058f, .Pigment = DecodePigment(0xDFD8B4u), .AwnPigment = DecodePigment(0xF6F4ECu) };
    Plan.Root = FormulateGrassRoot(0.58f, 34u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowSpinifex(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    TussockPlan Plan {};
    Plan.CrownRadius = 0.23f; Plan.CrownHeight = 0.10f; Plan.Blades = 4200u; Plan.InnerAngle = 0.05f; Plan.OuterAngle = 1.42f; Plan.DeadShare = 0.16f; Plan.DeadPigment = DecodePigment(0xB8A070u);
    Plan.Blade = FormulateGrassBlade(0.31f, 0.0048f, 2.7f, 0.18f, 0xC0B480u, 0x93A262u, 0xB4A668u); Plan.Blade.Rows = 7u; Plan.Blade.SpineLength = 0.004f; Plan.Blade.SpinePigment = DecodePigment(0xA08048u);
    Plan.Culms = 95u; Plan.Culm = FormulateTwig(0.62f, 0.0014f, 0.0007f, 0xC0AC74u, 0xD0BC84u, 16u, 5u, 0.25f, 0.1f); Plan.CulmLeaves = 0u;
    Plan.HeadLength = 0.13f; Plan.HeadBranches = 9u; Plan.HeadBranchLength = 0.045f; Plan.HeadAngle = 0.45f; Plan.Spikelets = 3u; Plan.Spikelet = { .Length = 0.0100f, .Radius = 0.0014f, .Awns = 3u, .AwnLength = 0.005f, .AwnSpread = 0.2f, .Pigment = DecodePigment(0xCDB47Cu), .AwnPigment = DecodePigment(0xDCC896u) };
    Plan.Root = FormulateGrassRoot(0.75f, 40u);
    GrowTussock(Skin, Settings, Plan, Random);
}

void GrowSandhillCanegrass(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    ShrubPlan Plan {};
    Plan.Stems = 34u; Plan.StandRadius = 0.20f; Plan.Splay = 0.88f;
    Plan.Tiers =
    {
        { FormulateTwig(0.76f, 0.0040f, 0.0024f, 0xBAA872u, 0x829E5Eu, 28u, 7u, 0.95f, 0.35f), 6u, 0.72f, 0.18f, 0.95f, 0.75f },
        { FormulateTwig(0.34f, 0.0020f, 0.0012f, 0x829E5Eu, 0x8EA866u, 18u, 6u, 0.85f, 0.45f), 0u },
    };
    Plan.Tiers[0].Axis.Ringing = 0.16f; Plan.Tiers[0].Axis.RingSpacing = 0.075f; Plan.Tiers[0].Axis.Tissue = TissueCategory::Epidermis;
    Plan.Tiers[1].Axis.Ringing = 0.14f; Plan.Tiers[1].Axis.RingSpacing = 0.055f; Plan.Tiers[1].Axis.Tissue = TissueCategory::Epidermis;
    Plan.Foliage.Leaf = FormulateGrassBlade(0.095f, 0.0042f, 2.2f, 0.28f, 0xBCC084u, 0x8CA466u, 0xB8A66Cu); Plan.Foliage.Leaf.SpineLength = 0.003f;
    Plan.Foliage.Sites = 5u; Plan.Foliage.Angle = 0.72f; Plan.FoliageFrom = 1u;
    Plan.Fruit = { .Length = 0.022f, .Radius = 0.011f, .FootRatio = 0.45f, .TipRatio = 0.45f, .ThornCount = 34u, .Thorn = { .Length = 0.0065f, .Radius = 0.00045f, .Sides = 3u, .Segments = 2u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xD2C28Eu), .TipPigment = DecodePigment(0xE6DAB0u) }, .Rows = 8u, .Columns = 10u, .Tissue = TissueCategory::Papery, .FootPigment = DecodePigment(0xB8AC78u), .Pigment = DecodePigment(0xCEBE88u), .TipPigment = DecodePigment(0xC4B480u) };
    Plan.Fruits = 1u; Plan.FruitShare = 0.72f; Plan.FlowerShare = 0.0f;
    Plan.Root = FormulateGrassRoot(1.25f, 36u);
    GrowShrub(Skin, Settings, Plan, Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumerateGrassRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 19u> Rules
    {{
        { "purple_threeawn", GrowPurpleThreeawn },
        { "sideoats_grama", GrowSideoatsGrama },
        { "blue_grama", GrowBlueGrama },
        { "buffelgrass", GrowBuffelgrass },
        { "indian_ricegrass", GrowIndianRicegrass },
        { "big_galleta", GrowBigGalleta },
        { "albardine", GrowAlbardine },
        { "esparto", GrowEsparto },
        { "deergrass", GrowDeergrass },
        { "fluff_grass", GrowFluffGrass },
        { "turgid_panic", GrowTurgidPanic },
        { "desert_needlegrass", GrowDesertNeedlegrass },
        { "alkali_sacaton", GrowAlkaliSacaton },
        { "plumed_bushman_grass", GrowPlumedBushmanGrass },
        { "drinn", GrowDrinn },
        { "dune_bushman_grass", GrowDuneBushmanGrass },
        { "silky_bushman_grass", GrowSilkyBushmanGrass },
        { "spinifex", GrowSpinifex },
        { "sandhill_canegrass", GrowSandhillCanegrass },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
