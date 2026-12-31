/*============================================================================================================================================
                                                              GRASSLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Dryland grasses. Dimensions follow Flora of North America 24-25, AusGrass2, Flora of China 22 and Müller, Grasses of Namibia

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] RootProfile FormulateGrassRoots(float Reach, float Radius, uint32_t Count)
{
    return { .Depth = 0.10f, .Taper = 0.6f, .LateralCount = Count, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 46.0f, .BranchCount = 6u, .Pigment = { 0.42f, 0.32f, 0.20f }, .TipPigment = { 0.55f, 0.44f, 0.30f } };
}

[[nodiscard]] BladeProfile FormulateGrassBlade(float Length, float Width, float Fall, uint32_t Foot, uint32_t Body, uint32_t Tip, float Rolled)
{
    return { .Length = Length, .Width = Width, .FootWidth = 0.95f, .Widest = 0.12f, .TipShape = 1.6f, .Thickness = Blend(0.10f, 0.85f, Rolled) * Width, .TipThickness = 0.6f, .Channel = Blend(0.55f, 0.15f, Rolled), .Fall = Fall, .FallOnset = 1.5f, .Wander = 0.035f, .Twist = 60.0f, .Foot = DecodeLeaf(Foot), .Body = DecodeLeaf(Body), .Tip = DecodePigment(Tip), .Streaks = 0.15f, .Rows = 11.0f, .Columns = 6.0f, .Roughness = 0.55f, .Translucency = 0.35f, .Grain = 0.35f };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendGrasses(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Desert grasses";

    Registry.push_back({ "soft_spinifex", [](GraftedSite& Site)
    {
        const TuftProfile Tuft { .BladeCount = 3400u, .Blade = FormulateGrassBlade(0.36f, 0.0013f, 14.0f, 0xB8AE70u, 0x9AA462u, 0xC0AC68u, 1.0f), .CrownRadius = 0.170f, .CrownHeight = 0.105f, .InnerOpening = 6.0f, .OuterOpening = 88.0f, .LengthSpread = 0.26f, .DryShare = 0.22f, .Dry = DecodePigment(0xC2AC74u), .CulmCount = 46u,
            .Culm = { .Length = 0.86f, .Radius = 0.0013f, .FloretFrom = 0.68f, .FloretCount = 22u, .FloretOpening = 34.0f, .YoungOpening = 18.0f, .TipScale = 0.8f, .Wander = 0.03f, .Fall = 12.0f, .Stalk = DecodePigment(0xB8A868u), .StalkTip = DecodePigment(0xCDB87Cu), .Floret = FormulateSpikelet(0.0115f, 0.0030f, 0.0050f, 0xD0BC84u, 0xDCCCA0u, 5u, 0.0f, 12.0f), .BranchCount = 6u, .BranchFrom = 0.66f, .BranchLength = 0.15f, .BranchOpening = 26.0f, .BranchFall = -4.0f }, .CulmOpening = 40.0f, .Root = FormulateGrassRoots(0.60f, 0.0021f, 46u), .CrownPigment = DecodePigment(0x8A7650u) };
        GrowTuft(Site, Tuft);
    } });

    Registry.push_back({ "bushman_grass", [](GraftedSite& Site)
    {
        FlowerProfile Seed = FormulateSpikelet(0.0110f, 0.0022f, 0.0060f, 0xD4C28Cu, 0xE6DCB8u, 3u, 0.0f, 9.0f);
        const BladeProfile Feather { .Length = 0.056f, .Width = 0.0070f, .FootWidth = 0.10f, .Widest = 0.62f, .TipShape = 0.9f, .Thickness = 0.0005f, .Channel = 0.3f, .Fall = 34.0f, .Curl = 26.0f, .Foot = DecodePigment(0xD8CCA8u), .Body = DecodePigment(0xF0ECDEu), .Tip = DecodePigment(0xF6F4ECu), .Streaks = 0.35f, .Rows = 9.0f, .Columns = 6.0f, .Roughness = 0.7f, .Translucency = 0.85f, .Grain = 0.9f };
        BladeProfile Bristle = Feather;
        Bristle.Length = 0.020f; Bristle.Width = 0.0005f; Bristle.Rows = 4.0f; Bristle.Columns = 4.0f; Bristle.Body = DecodePigment(0xDCD0A8u);
        Seed.Whorls.push_back({ 1u, 10.0f, 8.0f, Feather, 0.25f });
        Seed.Whorls.push_back({ 2u, 34.0f, 8.0f, Bristle, 0.0f });
        const TuftProfile Tuft { .BladeCount = 620u, .Blade = FormulateGrassBlade(0.40f, 0.0021f, 46.0f, 0xC0B47Cu, 0xA8AA6Cu, 0xCDB87Eu, 0.6f), .CrownRadius = 0.050f, .CrownHeight = 0.030f, .InnerOpening = 4.0f, .OuterOpening = 54.0f, .LengthSpread = 0.32f, .DryShare = 0.36f, .Dry = DecodePigment(0xCBB57Eu), .CulmCount = 38u,
            .Culm = { .Length = 0.92f, .Radius = 0.0013f, .FloretFrom = 0.66f, .FloretCount = 15u, .FloretOpening = 26.0f, .YoungOpening = 14.0f, .TipScale = 0.9f, .Wander = 0.03f, .Fall = 22.0f, .Stalk = DecodePigment(0xC2B070u), .StalkTip = DecodePigment(0xD2C288u), .Floret = Seed, .BranchCount = 3u, .BranchFrom = 0.66f, .BranchLength = 0.18f, .BranchOpening = 22.0f, .BranchFall = 10.0f }, .CulmOpening = 30.0f, .Root = FormulateGrassRoots(0.55f, 0.0016f, 40u), .CrownPigment = DecodePigment(0x9A865Cu) };
        GrowTuft(Site, Tuft);
    } });

    Registry.push_back({ "splendid_feathergrass", [](GraftedSite& Site)
    {
        const TuftProfile Tuft { .BladeCount = 900u, .Blade = FormulateGrassBlade(0.72f, 0.0033f, 62.0f, 0xB4B27Eu, 0x92A26Cu, 0xC2AE78u, 0.4f), .CrownRadius = 0.105f, .CrownHeight = 0.050f, .InnerOpening = 3.0f, .OuterOpening = 50.0f, .LengthSpread = 0.30f, .DryShare = 0.26f, .Dry = DecodePigment(0xC6B07Cu), .CulmCount = 40u,
            .Culm = { .Length = 1.70f, .Radius = 0.0025f, .FloretFrom = 0.74f, .FloretCount = 70u, .FloretOpening = 30.0f, .YoungOpening = 18.0f, .TipScale = 0.85f, .Wander = 0.016f, .Fall = 14.0f, .Stalk = DecodePigment(0xBCB07Cu), .StalkTip = DecodePigment(0xC8B88Cu), .Floret = FormulateSpikelet(0.0068f, 0.0020f, 0.0034f, 0xB8A0A0u, 0xD8CCBCu, 3u, 0.0060f, 14.0f), .BranchCount = 15u, .BranchFrom = 0.72f, .BranchLength = 0.090f, .BranchOpening = 26.0f, .BranchFall = 12.0f }, .CulmOpening = 26.0f, .Root = FormulateGrassRoots(0.75f, 0.0021f, 44u), .CrownPigment = DecodePigment(0x8A7650u) };
        GrowTuft(Site, Tuft);
    } });

    Registry.push_back({ "sewan_grass", [](GraftedSite& Site)
    {
        const TuftProfile Tuft { .BladeCount = 480u, .Blade = FormulateGrassBlade(0.36f, 0.0032f, 50.0f, 0xB8B888u, 0x94A478u, 0xC8B686u, 0.4f), .CrownRadius = 0.075f, .CrownHeight = 0.040f, .InnerOpening = 5.0f, .OuterOpening = 58.0f, .LengthSpread = 0.34f, .DryShare = 0.3f, .Dry = DecodePigment(0xC8B484u), .CulmCount = 52u,
            .Culm = { .Length = 0.78f, .Radius = 0.0018f, .FloretFrom = 0.82f, .FloretCount = 34u, .FloretOpening = 24.0f, .YoungOpening = 14.0f, .TipScale = 0.8f, .Wander = 0.05f, .Fall = 8.0f, .Stalk = DecodeLeaf(0xB0B080u), .StalkTip = DecodePigment(0xC8BC94u), .Floret = FormulateSpikelet(0.0105f, 0.0030f, 0.0008f, 0xD8D4C0u, 0xF0EEE4u, 6u, 0.0030f, 20.0f) }, .CulmOpening = 40.0f, .Root = FormulateGrassRoots(0.75f, 0.0018f, 40u), .CrownPigment = DecodePigment(0x9A8660u) };
        GrowTuft(Site, Tuft);
    } });

    Registry.push_back({ "camel_grass", [](GraftedSite& Site)
    {
        const TuftProfile Tuft { .BladeCount = 700u, .Blade = FormulateGrassBlade(0.24f, 0.0018f, 104.0f, 0xB8B490u, 0x90A480u, 0xC4A878u, 0.6f), .CrownRadius = 0.052f, .CrownHeight = 0.030f, .InnerOpening = 4.0f, .OuterOpening = 52.0f, .LengthSpread = 0.4f, .DryShare = 0.3f, .Dry = DecodePigment(0xC4A878u), .CulmCount = 30u,
            .Culm = { .Length = 0.52f, .Radius = 0.0013f, .FloretFrom = 0.66f, .FloretCount = 20u, .FloretOpening = 40.0f, .TipScale = 0.9f, .Wander = 0.04f, .Stalk = DecodeLeaf(0xA8A478u), .StalkTip = DecodePigment(0xA87860u), .Floret = FormulateSpikelet(0.0062f, 0.0022f, 0.0014f, 0xA86C54u, 0xE4D8CCu, 5u, 0.0050f, 30.0f), .BranchCount = 8u, .BranchFrom = 0.66f, .BranchLength = 0.12f, .BranchOpening = 34.0f, .BranchFall = -8.0f }, .CulmOpening = 28.0f, .Root = FormulateGrassRoots(0.45f, 0.0014f, 40u), .CrownPigment = DecodePigment(0x9A865Cu) };
        GrowTuft(Site, Tuft);
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
