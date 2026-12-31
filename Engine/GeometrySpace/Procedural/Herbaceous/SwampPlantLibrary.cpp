/*============================================================================================================================================
                                                           SWAMPPLANTLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Species definitions. Each one only lists rules, blueprints and proportions; no species-specific code exists anywhere else

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SwampPlantLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/BloomBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/FernBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/FloatletBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/LaminaBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/ShootGrowth.h"

#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

using Arboreal::DecodePigment;

//------------------------------------------------------------------------------------------------------------------------
//                                                    WHITE WATER LILY
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWhiteWaterLily()
{
    PlantSpecies Species {};
    Species.Token          = "white_water_lily";
    Species.VernacularName = "White water lily";
    Species.BotanicalName  = "Nymphaea odorata";
    Species.HabitSummary   = "Round slit pads crowding the surface on slack stalks, with fragrant many-petalled flowers between them";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.55f;
    Species.Stand          = { .ShootCount = { 6.0f, 1.0f }, .Radius = 0.85f, .Evenness = 0.9f, .EdgeVigour = 0.80f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.125f,
                .Outline = { { 0.0f, 0.97f }, { 30.0f, 1.0f }, { 70.0f, 1.0f }, { 110.0f, 1.0f }, { 145.0f, 1.02f }, { 163.0f, 1.03f }, { 170.0f, 0.90f }, { 173.5f, 0.45f }, { 176.0f, 0.06f } },
                .RingCount = 7u, .Refinement = 5u, .Cup = { 0.010f, 0.016f }, .RimCurl = 0.018f, .Undulation = 0.012f, .WaveCount = 7.0f, .VeinCount = 18u, .VeinRelief = 0.006f,
                .VeinTint = { 1.22f, 1.16f, 1.05f }, .RimTint = { 1.16f, 0.90f, 0.82f },
            }),
            .LeafCount = { 9.0f, 2.0f }, .LeafScale = { 1.0f, 0.24f }, .FootSpread = 0.02f, .PetioleRadius = 0.0032f, .FloatingShare = 1.0f, .FloatingReach = { 0.38f, 0.26f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls =
                {
                    { .Count = 4u, .Length = 0.056f, .Width = 0.022f, .OpeningAngle = 82.0f, .CurlAngle = -14.0f, .Cup = 0.30f, .WidestPosition = 0.50f, .TipShape = 0.80f, .Pigment = DecodePigment(0xA6B48Au), .FootPigment = DecodePigment(0x7C8E54u) },
                    { .Count = 8u, .Length = 0.058f, .Width = 0.019f, .OpeningAngle = 70.0f, .CurlAngle = -20.0f, .Cup = 0.36f, .WidestPosition = 0.52f, .TipShape = 0.90f, .Pigment = DecodePigment(0xF6F4EEu), .FootPigment = DecodePigment(0xE8ECCCu) },
                    { .Count = 8u, .Length = 0.052f, .Width = 0.017f, .OpeningAngle = 53.0f, .CurlAngle = -24.0f, .Cup = 0.40f, .WidestPosition = 0.52f, .TipShape = 0.90f, .Pigment = DecodePigment(0xFAF8F2u), .FootPigment = DecodePigment(0xF0F0D8u) },
                    { .Count = 8u, .Length = 0.043f, .Width = 0.014f, .OpeningAngle = 36.0f, .CurlAngle = -24.0f, .Cup = 0.44f, .WidestPosition = 0.52f, .TipShape = 0.95f, .Pigment = DecodePigment(0xFCFAF2u), .FootPigment = DecodePigment(0xF6F0CCu) },
                },
                .Openness = { 0.84f, 0.30f }, .DiscRadius = 0.0065f, .DiscHeight = 0.007f, .DiscPigment = DecodePigment(0xD8B430u), .StamenCount = 64u, .StamenLength = 0.017f, .StamenPigment = DecodePigment(0xF2C832u),
            }),
            .Count = { 1.2f, 0.6f }, .Share = 0.62f, .Radius = 0.0030f, .FloatingEnabled = true,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4E7A34u), .YoungLamina = DecodePigment(0x7E8E46u), .Withered = DecodePigment(0x9A8238u), .Stem = DecodePigment(0x6A7A40u), .StemFoot = DecodePigment(0x5E4A34u),
        .Variation = 0.13f, .WitheredShare = 0.07f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SPATTERDOCK
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSpatterdock()
{
    PlantSpecies Species {};
    Species.Token          = "spatterdock";
    Species.VernacularName = "Spatterdock";
    Species.BotanicalName  = "Nuphar advena";
    Species.HabitSummary   = "Thick heart-shaped leaves, some afloat and most held above the water, around yellow globe flowers";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.42f;
    Species.Stand          = { .ShootCount = { 7.0f, 1.5f }, .Radius = 0.80f, .Evenness = 0.85f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.190f,
                .Outline = { { 0.0f, 1.0f }, { 14.0f, 0.95f }, { 40.0f, 0.76f }, { 80.0f, 0.62f }, { 120.0f, 0.64f }, { 146.0f, 0.68f }, { 158.0f, 0.60f }, { 166.0f, 0.30f }, { 170.0f, 0.06f } },
                .RingCount = 7u, .Refinement = 4u, .Cup = { 0.02f, 0.05f }, .Fold = 0.16f, .Droop = { 0.10f, 0.12f }, .Undulation = 0.030f, .WaveCount = 6.0f, .VeinCount = 26u, .VeinRelief = 0.007f,
                .VeinTint = { 1.35f, 1.28f, 1.10f },
            }),
            .LeafCount = { 8.0f, 2.0f }, .LeafScale = { 1.0f, 0.22f }, .YoungOpening = 5.0f, .OldOpening = 34.0f, .FootSpread = 0.03f, .PetioleLength = { 0.24f, 0.11f }, .PetioleRadius = 0.0062f,
            .PetioleArch = 16.0f, .LevelShare = 0.62f, .FloatingShare = 0.30f, .FloatingReach = { 0.48f, 0.24f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls =
                {
                    { .Count = 3u, .Length = 0.026f, .Width = 0.024f, .OpeningAngle = 62.0f, .CurlAngle = -74.0f, .Cup = 0.55f, .WidestPosition = 0.62f, .TipShape = 0.55f, .Pigment = DecodePigment(0x8A9A34u), .FootPigment = DecodePigment(0x6C8234u) },
                    { .Count = 3u, .Length = 0.027f, .Width = 0.025f, .OpeningAngle = 50.0f, .CurlAngle = -70.0f, .Cup = 0.55f, .WidestPosition = 0.62f, .TipShape = 0.55f, .Pigment = DecodePigment(0xEEC21Eu), .FootPigment = DecodePigment(0xC8A41Cu) },
                },
                .Openness = { 0.80f, 0.24f }, .DiscRadius = 0.0095f, .DiscHeight = 0.013f, .DiscFoot = 0.80f, .DiscPigment = DecodePigment(0xB8AC34u), .StamenCount = 40u, .StamenLength = 0.008f, .StamenPigment = DecodePigment(0xDCAE20u),
            }),
            .Count = { 1.4f, 0.6f }, .Share = 0.75f, .Height = { 0.16f, 0.07f }, .Radius = 0.0050f, .LeanAngle = { 12.0f, 9.0f }, .UprightShare = 0.7f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4C7C2Eu), .YoungLamina = DecodePigment(0x86A048u), .Withered = DecodePigment(0x8E7A34u), .Stem = DecodePigment(0x6E8A3Cu), .StemFoot = DecodePigment(0x5A5A34u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     AMERICAN LOTUS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateAmericanLotus()
{
    PlantSpecies Species {};
    Species.Token          = "american_lotus";
    Species.VernacularName = "American lotus";
    Species.BotanicalName  = "Nelumbo lutea";
    Species.HabitSummary   = "Shield leaves on tall stalks above a floating understorey, pale yellow flowers and flat-topped pods";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.60f;
    Species.Stand          = { .ShootCount = { 9.0f, 2.0f }, .Radius = 1.25f, .Evenness = 0.85f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.235f, .Outline = { { 0.0f, 0.98f }, { 45.0f, 1.0f }, { 90.0f, 1.02f }, { 135.0f, 1.0f }, { 180.0f, 0.98f } }, .ShieldEnabled = true, .RingCount = 9u, .Refinement = 8u,
                .Cup = { 0.16f, 0.15f }, .Undulation = 0.040f, .WaveCount = 4.0f, .VeinCount = 21u, .VeinRelief = 0.010f, .VeinTint = { 1.32f, 1.24f, 1.14f }, .RimTint = { 1.06f, 1.02f, 0.92f },
            }),
            .LeafCount = { 4.0f, 1.2f }, .LeafScale = { 1.0f, 0.26f }, .YoungOpening = 2.0f, .OldOpening = 15.0f, .FootSpread = 0.05f, .PetioleLength = { 0.62f, 0.26f }, .PetioleRadius = 0.0062f,
            .PetioleArch = 9.0f, .LevelShare = 0.97f, .FloatingShare = 0.26f, .FloatingReach = { 0.50f, 0.25f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls =
                {
                    { .Count = 8u, .Length = 0.108f, .Width = 0.054f, .OpeningAngle = 72.0f, .CurlAngle = -30.0f, .Cup = 0.42f, .WidestPosition = 0.60f, .TipShape = 0.62f, .Pigment = DecodePigment(0xF4E9A8u), .FootPigment = DecodePigment(0xDDE0A0u) },
                    { .Count = 7u, .Length = 0.098f, .Width = 0.050f, .OpeningAngle = 48.0f, .CurlAngle = -34.0f, .Cup = 0.46f, .WidestPosition = 0.60f, .TipShape = 0.62f, .Pigment = DecodePigment(0xF8EEB4u), .FootPigment = DecodePigment(0xECE6A4u) },
                    { .Count = 5u, .Length = 0.082f, .Width = 0.040f, .OpeningAngle = 28.0f, .CurlAngle = -30.0f, .Cup = 0.48f, .WidestPosition = 0.60f, .TipShape = 0.66f, .Pigment = DecodePigment(0xFAF1BEu), .FootPigment = DecodePigment(0xF0E8A8u) },
                },
                .Openness = { 0.80f, 0.34f }, .DiscRadius = 0.021f, .DiscHeight = 0.027f, .DiscFoot = 0.42f, .DiscPigment = DecodePigment(0xDCC84Au), .StamenCount = 90u, .StamenLength = 0.024f, .StamenPigment = DecodePigment(0xF0CE58u),
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.42f, .Height = { 0.86f, 0.16f }, .Radius = 0.0055f, .LeanAngle = { 4.0f, 4.0f }, .UprightShare = 0.6f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile { .DiscRadius = 0.046f, .DiscHeight = 0.060f, .DiscFoot = 0.22f, .DiscPigment = DecodePigment(0x76823Eu) }),
            .Count = { 1.0f, 0.3f }, .Share = 0.30f, .Height = { 0.80f, 0.18f }, .Radius = 0.0055f, .LeanAngle = { 5.0f, 5.0f }, .NodAngle = { 30.0f, 26.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C8C56u), .YoungLamina = DecodePigment(0x88AC66u), .Withered = DecodePigment(0x94803Eu), .Stem = DecodePigment(0x6E8C48u), .StemFoot = DecodePigment(0x5E5C3Cu),
        .Variation = 0.10f, .WitheredShare = 0.05f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     WATER HYACINTH
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWaterHyacinth()
{
    PlantSpecies Species {};
    Species.Token          = "water_hyacinth";
    Species.VernacularName = "Water hyacinth";
    Species.BotanicalName  = "Pontederia crassipes";
    Species.HabitSummary   = "Free-floating rosettes buoyed by inflated stalks, trailing dark roots, with lavender flower spikes";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.45f;
    Species.Stand          = { .ShootCount = { 24.0f, 4.0f }, .Radius = 0.60f, .Evenness = 0.95f, .VigourSpread = 0.22f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.082f,
                .Outline = { { 0.0f, 0.78f }, { 25.0f, 0.79f }, { 60.0f, 0.71f }, { 95.0f, 0.70f }, { 130.0f, 0.44f }, { 155.0f, 0.24f }, { 178.0f, 0.12f } },
                .RingCount = 6u, .Refinement = 4u, .Cup = { 0.06f, 0.06f }, .Fold = 0.05f, .Undulation = 0.022f, .WaveCount = 4.0f, .VeinCount = 24u, .VeinRelief = 0.006f, .VeinTint = { 1.16f, 1.12f, 1.05f },
            }),
            .LeafCount = { 9.0f, 2.0f }, .LeafScale = { 1.0f, 0.18f }, .YoungOpening = 9.0f, .OldOpening = 72.0f, .FootSpread = 0.020f, .PetioleLength = { 0.105f, 0.030f }, .PetioleRadius = 0.0048f,
            .PetioleBulge = 2.2f, .PetioleArch = -40.0f, .LevelShare = 0.34f,
        }),
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<FrondLamina>(FrondProfile
            {
                .StipeLength = { 0.012f, 0.004f }, .BladeLength = { 0.21f, 0.06f }, .StipeRadius = 0.0011f, .StipeSwell = 1.2f, .GrooveDepth = 0.0f,
                .Orders      = { { .PairCount = 46u, .Length = 0.017f, .FootShare = 0.60f, .WidestPosition = 0.35f, .TipShape = 2.4f, .FootAngle = 72.0f, .TipAngle = 40.0f, .Alternation = 0.5f, .Lift = 0.0f, .Irregularity = 2.4f } },
                .Segment     = { .Width = 0.075f, .FootWidth = 0.9f, .TipShape = 1.4f, .Droop = 0.35f, .VeinPairs = 0u, .Coarseness = 2.0f },
                .Arch        = { 6.0f, 8.0f }, .Twist = 160.0f, .Wear = 0.0f,
                .FootPigment = DecodePigment(0x2A2230u), .StipePigment = DecodePigment(0x33283Au), .RachisPigment = DecodePigment(0x33283Au),
            }),
            .LeafCount = { 9.0f, 2.0f }, .YoungOpening = 158.0f, .OldOpening = 172.0f, .FootSpread = 0.022f, .LaminaPigment = DecodePigment(0x3A2E3Cu),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls = { { .Count = 6u, .Length = 0.027f, .Width = 0.017f, .OpeningAngle = 66.0f, .CurlAngle = 24.0f, .Cup = 0.30f, .WidestPosition = 0.58f, .TipShape = 0.62f, .Pigment = DecodePigment(0xB49CDCu), .FootPigment = DecodePigment(0x8E70C4u) } },
                .Openness = { 0.90f, 0.14f }, .DiscRadius = 0.0024f, .DiscHeight = 0.005f, .DiscPigment = DecodePigment(0xD8C85Au), .StamenCount = 6u, .StamenLength = 0.012f, .StamenPigment = DecodePigment(0xE8DCF0u),
            }),
            .Count = { 1.0f, 0.0f }, .Share = 0.42f, .Height = { 0.24f, 0.05f }, .Radius = 0.0040f, .LeanAngle = { 5.0f, 5.0f }, .UprightShare = 0.4f, .TierCount = 5u, .TierSize = 3u, .TierSpacing = 0.017f, .PedicelLength = 0.012f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E9434u), .YoungLamina = DecodePigment(0x8CB848u), .Withered = DecodePigment(0x8C7434u), .Stem = DecodePigment(0x84AC4Au), .StemFoot = DecodePigment(0x6E8A3Eu),
        .Variation = 0.11f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    COMMON DUCKWEED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateDuckweed()
{
    PlantSpecies Species {};
    Species.Token          = "duckweed";
    Species.VernacularName = "Common duckweed";
    Species.BotanicalName  = "Lemna minor";
    Species.HabitSummary   = "A single packed layer of thousands of tiny lenses, each group trailing one root per frond";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.25f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0044f, .WidthRatio = 0.68f, .Convexity = 0.15f, .FrondCount = { 2.9f, 1.3f }, .RootLength = 0.016f, .SideCount = 9u, .UnderPigment = DecodePigment(0x8A9A4Au) }),
            .PlantCount = { 7000.0f, 400.0f }, .Radius = 0.34f, .Packing = 0.62f, .DriftScale = 6.0f, .Openness = 0.36f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x7EA838u), .YoungLamina = DecodePigment(0xA6CA54u), .Withered = DecodePigment(0xB8A650u), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.16f, .WitheredShare = 0.03f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     GIANT DUCKWEED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateGiantDuckweed()
{
    PlantSpecies Species {};
    Species.Token          = "giant_duckweed";
    Species.VernacularName = "Giant duckweed";
    Species.BotanicalName  = "Spirodela polyrhiza";
    Species.HabitSummary   = "Round, broad fronds in twos to fives with a reddish rim, wine-red underside and tufts of roots";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.25f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0086f, .WidthRatio = 0.86f, .Convexity = 0.09f, .Thickness = 0.06f, .FrondCount = { 3.4f, 1.4f }, .RootCount = 8u, .RootLength = 0.022f, .SideCount = 13u, .RimTint = { 1.0f, 0.78f, 0.74f }, .UnderPigment = DecodePigment(0x7A3040u) }),
            .PlantCount = { 2600.0f, 200.0f }, .Radius = 0.40f, .Packing = 0.64f, .DriftScale = 4.6f, .Openness = 0.36f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6A9A34u), .YoungLamina = DecodePigment(0x92BA4Cu), .Withered = DecodePigment(0xB09A48u), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.13f, .WitheredShare = 0.03f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     STAR DUCKWEED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateStarDuckweed()
{
    PlantSpecies Species {};
    Species.Token          = "star_duckweed";
    Species.VernacularName = "Star duckweed";
    Species.BotanicalName  = "Lemna trisulca";
    Species.HabitSummary   = "Translucent stalked fronds joined at right angles into chains that hang tangled below the surface";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.22f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0095f, .WidthRatio = 0.44f, .Convexity = 0.05f, .Thickness = 0.03f, .FrondCount = { 5.0f, 2.0f }, .Arrangement = LensArrangement::Chain, .RootCount = 0u, .SideCount = 11u, .UnderPigment = DecodePigment(0x6E8E48u) }),
            .PlantCount = { 760.0f, 80.0f }, .Radius = 0.26f, .DriftScale = 6.5f, .Openness = 0.34f, .SubmergedDepth = 0.016f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x7A9E50u), .YoungLamina = DecodePigment(0x9EBE6Eu), .Withered = DecodePigment(0x9A9458u), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.14f, .WitheredShare = 0.03f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       WATERMEAL
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWatermeal()
{
    PlantSpecies Species {};
    Species.Token          = "watermeal";
    Species.VernacularName = "Watermeal";
    Species.BotanicalName  = "Wolffia columbiana";
    Species.HabitSummary   = "The smallest flowering plant: rootless green grains barely a millimetre long, scattered like meal";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.20f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.00125f, .WidthRatio = 0.80f, .Convexity = 0.40f, .Thickness = 0.52f, .FrondCount = { 1.5f, 0.8f }, .RootCount = 0u, .SideCount = 8u, .UnderPigment = DecodePigment(0x9AB048u) }),
            .PlantCount = { 15000.0f, 900.0f }, .Radius = 0.110f, .Packing = 0.84f, .DriftScale = 17.0f, .Openness = 0.40f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x86B03Eu), .YoungLamina = DecodePigment(0xA8CC5Cu), .Withered = DecodePigment(0xB8AC5Cu), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.15f, .WitheredShare = 0.02f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     MOSQUITO FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateMosquitoFern()
{
    PlantSpecies Species {};
    Species.Token          = "mosquito_fern";
    Species.VernacularName = "Mosquito fern";
    Species.BotanicalName  = "Azolla caroliniana";
    Species.HabitSummary   = "Floating fern of tiny overlapping scales, green in shade and flushing crimson at its sunlit edges";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.25f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<ScaleFloatlet>(ScaleFloatletProfile {}),
            .PlantCount = { 1700.0f, 150.0f }, .Radius = 0.32f, .Packing = 0.72f, .DriftScale = 5.0f, .Openness = 0.34f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E8A48u), .YoungLamina = DecodePigment(0x86AA5Cu), .Withered = DecodePigment(0x8A5A3Au), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.15f, .WitheredShare = 0.03f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     WATER SPANGLES
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWaterSpangles()
{
    PlantSpecies Species {};
    Species.Token          = "water_spangles";
    Species.VernacularName = "Water spangles";
    Species.BotanicalName  = "Salvinia minima";
    Species.HabitSummary   = "Floating fern with paired, folded, velvety leaves and feathery brown filaments hanging beneath";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.25f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<PairedFloatlet>(PairedFloatletProfile {}),
            .PlantCount = { 460.0f, 40.0f }, .Radius = 0.38f, .Packing = 0.62f, .DriftScale = 4.0f, .Openness = 0.34f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x76A450u), .YoungLamina = DecodePigment(0x9EC468u), .Withered = DecodePigment(0x9A7E46u), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.13f, .WitheredShare = 0.05f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 MIXED DUCKWEED CARPET
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateDuckweedCarpet()
{
    PlantSpecies Species {};
    Species.Token          = "duckweed_carpet";
    Species.VernacularName = "Mixed duckweed carpet";
    Species.BotanicalName  = "Spirodela, Lemna, Wolffia, Azolla";
    Species.HabitSummary   = "How swamp water really looks: giant and common duckweed, mosquito fern and watermeal sharing one film";
    Species.Assemblage     = "Duckweeds and floating ferns";
    Species.WaterDepth     = 0.30f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .VigourSpread = 0.0f, .Anchor = ShootAnchor::WaterSurface };
    Species.ShootSequence  =
    {
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0086f, .WidthRatio = 0.86f, .Convexity = 0.09f, .Thickness = 0.06f, .FrondCount = { 3.4f, 1.4f }, .RootCount = 8u, .RootLength = 0.022f, .SideCount = 13u, .RimTint = { 1.0f, 0.78f, 0.74f }, .UnderPigment = DecodePigment(0x7A3040u) }),
            .PlantCount = { 420.0f, 60.0f }, .Radius = 0.36f, .Packing = 0.70f, .DriftScale = 5.0f, .Openness = 0.44f, .Pigment = DecodePigment(0x6A9A34u),
        }),
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<ScaleFloatlet>(ScaleFloatletProfile {}),
            .PlantCount = { 170.0f, 40.0f }, .Radius = 0.36f, .Packing = 0.86f, .DriftScale = 7.0f, .Openness = 0.55f, .Pigment = DecodePigment(0x5E8A48u),
        }),
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.0044f, .WidthRatio = 0.68f, .Convexity = 0.15f, .FrondCount = { 2.9f, 1.3f }, .RootLength = 0.016f, .SideCount = 9u, .UnderPigment = DecodePigment(0x8A9A4Au) }),
            .PlantCount = { 3600.0f, 200.0f }, .Radius = 0.37f, .Packing = 0.64f, .DriftScale = 5.0f, .Openness = 0.32f,
        }),
        std::make_shared<FloatingMatGrowth>(FloatingMatProfile
        {
            .Floatlet = std::make_shared<LensFloatlet>(LensProfile { .Length = 0.00125f, .WidthRatio = 0.80f, .Convexity = 0.40f, .Thickness = 0.52f, .FrondCount = { 1.5f, 0.8f }, .RootCount = 0u, .SideCount = 8u, .UnderPigment = DecodePigment(0x9AB048u) }),
            .PlantCount = { 7000.0f, 400.0f }, .Radius = 0.37f, .Packing = 0.90f, .DriftScale = 6.0f, .Openness = 0.36f, .Pigment = DecodePigment(0x9CC050u),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x7EA838u), .YoungLamina = DecodePigment(0xA6CA54u), .Withered = DecodePigment(0xB8A650u), .Stem = DecodePigment(0x82A83Cu), .StemFoot = DecodePigment(0x6A7C34u),
        .Variation = 0.16f, .WitheredShare = 0.03f, .TipWithering = 0.00f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      COMMON REED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCommonReed()
{
    PlantSpecies Species {};
    Species.Token          = "common_reed";
    Species.VernacularName = "Common reed";
    Species.BotanicalName  = "Phragmites australis";
    Species.HabitSummary   = "Dense stand of tall jointed culms with streaming leaves and purple-brown plumes";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.22f;
    Species.Stand          = { .ShootCount = { 74.0f, 12.0f }, .Radius = 0.80f, .Evenness = 0.55f, .EdgeVigour = 0.70f, .VigourSpread = 0.17f };
    Species.ShootSequence  =
    {
        std::make_shared<CulmGrowth>(CulmProfile
        {
            .Height = { 2.75f, 0.35f }, .FootRadius = 0.0062f, .TipRadius = 0.0020f, .JointCount = 19u, .JointSwelling = 0.20f, .LeanAngle = { 3.5f, 3.5f }, .NodAngle = { 13.0f, 9.0f },
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 0.52f, .Width = 0.034f, .FootWidth = 0.62f, .WidestPosition = 0.22f, .TipShape = 1.30f, .ArchAngle = { 62.0f, 28.0f }, .ArchOnset = 1.6f, .FoldAngle = 12.0f, .TwistAngle = 65.0f,
                .BrokenShare = 0.05f, .SegmentCount = 11u,
            }),
            .LeafStart = 0.20f, .LeafFinish = 0.94f, .LeafOpening = 40.0f, .LeafFootScale = 0.75f, .LeafTipScale = 0.62f,
            .Bloom = std::make_shared<PanicleBloom>(PanicleProfile { .Length = 0.27f, .BranchCount = 38u, .BranchLength = 0.135f, .BranchAngle = 40.0f, .Pigment = DecodePigment(0x8A6C62u), .AgedPigment = DecodePigment(0xC0AC8Eu) }),
            .BloomShare = 0.62f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6E8C46u), .YoungLamina = DecodePigment(0x92AC58u), .Withered = DecodePigment(0xB8A068u), .Stem = DecodePigment(0x96985Au), .StemFoot = DecodePigment(0x8E7E54u),
        .Variation = 0.13f, .WitheredShare = 0.08f, .TipWithering = 0.06f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   BROADLEAF CATTAIL
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCattail()
{
    PlantSpecies Species {};
    Species.Token          = "broadleaf_cattail";
    Species.VernacularName = "Broadleaf cattail";
    Species.BotanicalName  = "Typha latifolia";
    Species.HabitSummary   = "Flat fans of tall blue-green straps around stiff stalks tipped with brown velvet spikes";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.28f;
    Species.Stand          = { .ShootCount = { 17.0f, 3.0f }, .Radius = 0.66f, .Evenness = 0.70f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 2.05f, .Width = 0.021f, .FootWidth = 1.05f, .WidestPosition = 0.30f, .TipShape = 0.62f, .ArchAngle = { 34.0f, 26.0f }, .ArchOnset = 3.2f, .FoldAngle = 14.0f, .TwistAngle = 95.0f,
                .BrokenShare = 0.13f, .SegmentCount = 22u, .MidribTint = { 1.06f, 1.05f, 1.03f },
            }),
            .LeafCount = { 9.0f, 2.0f }, .LeafScale = { 1.0f, 0.13f }, .Arrangement = RosetteArrangement::Fan, .YoungOpening = 1.5f, .OldOpening = 13.0f, .FootSpread = 0.022f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<VelvetSpike>(VelvetProfile { .Pigment = DecodePigment(0x4C3424u), .MalePigment = DecodePigment(0xA88E5Au), .FluffPigment = DecodePigment(0xDCD0B4u) }),
            .Count = { 1.0f, 0.0f }, .Share = 0.60f, .Height = { 1.62f, 0.18f }, .Radius = 0.0056f, .LeanAngle = { 2.0f, 2.0f }, .NodAngle = { 3.0f, 3.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E8450u), .YoungLamina = DecodePigment(0x84A45Cu), .Withered = DecodePigment(0xB09A60u), .Stem = DecodePigment(0x7E9A54u), .StemFoot = DecodePigment(0xB8B488u),
        .Variation = 0.10f, .WitheredShare = 0.07f, .TipWithering = 0.07f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        SAWGRASS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSawgrass()
{
    PlantSpecies Species {};
    Species.Token          = "sawgrass";
    Species.VernacularName = "Sawgrass";
    Species.BotanicalName  = "Cladium jamaicense";
    Species.HabitSummary   = "Fountain of stiff saw-edged blades with grey-green arcs, dead straw and rusty flower heads";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.12f;
    Species.Stand          = { .ShootCount = { 13.0f, 2.0f }, .Radius = 0.40f, .Evenness = 0.6f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 1.55f, .Width = 0.0165f, .FootWidth = 1.15f, .WidestPosition = 0.18f, .TipShape = 1.50f, .ArchAngle = { 80.0f, 40.0f }, .ArchOnset = 2.0f, .FoldAngle = 30.0f, .TwistAngle = 60.0f,
                .BrokenShare = 0.07f, .ToothDepth = 0.09f, .SegmentCount = 24u,
            }),
            .LeafCount = { 28.0f, 5.0f }, .LeafScale = { 1.0f, 0.24f }, .YoungOpening = 3.0f, .OldOpening = 42.0f, .FootSpread = 0.035f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<PanicleBloom>(PanicleProfile
            {
                .Length = 0.46f, .BranchCount = 30u, .BranchLength = 0.105f, .BranchAngle = 36.0f, .BranchDroop = 74.0f, .SpikeletCount = 9u, .SpikeletLength = 0.0085f, .SpikeletWidth = 0.0040f, .Leeward = 0.15f,
                .NodAngle = { 22.0f, 14.0f }, .Pigment = DecodePigment(0x8C5E38u), .AgedPigment = DecodePigment(0xA4825Au),
            }),
            .Count = { 1.0f, 0.2f }, .Share = 0.42f, .Height = { 1.42f, 0.2f }, .Radius = 0.0040f, .LeanAngle = { 7.0f, 6.0f }, .NodAngle = { 10.0f, 8.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x76905Au), .YoungLamina = DecodePigment(0x98AC68u), .Withered = DecodePigment(0xBCA470u), .Stem = DecodePigment(0x86965Au), .StemFoot = DecodePigment(0xA4925Eu),
        .Variation = 0.12f, .WitheredShare = 0.11f, .TipWithering = 0.09f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     TUSSOCK SEDGE
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTussockSedge()
{
    PlantSpecies Species {};
    Species.Token          = "tussock_sedge";
    Species.VernacularName = "Tussock sedge";
    Species.BotanicalName  = "Carex stricta";
    Species.HabitSummary   = "Hair-fine fountains spilling from pedestals of old roots and straw";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.10f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.52f, .Evenness = 1.0f, .EdgeVigour = 0.92f, .VigourSpread = 0.22f };
    Species.ShootSequence  =
    {
        std::make_shared<TussockGrowth>(TussockProfile
        {
            .Thatch = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.46f, .Width = 0.0048f, .TipShape = 1.3f, .ArchAngle = { 78.0f, 24.0f }, .ArchOnset = 1.1f, .FoldAngle = 24.0f, .BrokenShare = 0.10f, .SegmentCount = 8u }),
            .ThatchCount = { 420.0f, 60.0f }, .Pigment = DecodePigment(0x4A3E2Cu),
        }),
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 0.84f, .Width = 0.0050f, .FootWidth = 0.90f, .WidestPosition = 0.25f, .TipShape = 1.50f, .ArchAngle = { 104.0f, 36.0f }, .ArchOnset = 1.7f, .FoldAngle = 26.0f, .TwistAngle = 40.0f,
                .BrokenShare = 0.03f, .SegmentCount = 13u,
            }),
            .LeafCount = { 230.0f, 40.0f }, .LeafScale = { 1.0f, 0.22f }, .YoungOpening = 3.0f, .OldOpening = 46.0f, .FootSpread = 0.115f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<FloretSpike>(FloretProfile
            {
                .Length = 0.052f, .CoreRadius = 0.0011f, .FloretCount = 54u, .FloretLength = 0.0042f, .FloretWidth = 0.0026f, .PetalCount = 2u, .NodAngle = { 26.0f, 16.0f }, .TipTaper = 0.5f,
                .Pigment = DecodePigment(0x7A5C34u), .BudPigment = DecodePigment(0x9A8A4Au), .CorePigment = DecodePigment(0x6E6A34u),
            }),
            .Count = { 13.0f, 4.0f }, .Share = 0.9f, .Height = { 0.66f, 0.10f }, .Radius = 0.0011f, .LeanAngle = { 20.0f, 14.0f }, .NodAngle = { 26.0f, 16.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6C9040u), .YoungLamina = DecodePigment(0x94B454u), .Withered = DecodePigment(0xB49C62u), .Stem = DecodePigment(0x7E9648u), .StemFoot = DecodePigment(0x8C7A4Eu),
        .Variation = 0.14f, .WitheredShare = 0.05f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    WATER HORSETAIL
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWaterHorsetail()
{
    PlantSpecies Species {};
    Species.Token          = "water_horsetail";
    Species.VernacularName = "Water horsetail";
    Species.BotanicalName  = "Equisetum fluviatile";
    Species.HabitSummary   = "Ranks of hollow jointed stems ringed by whorls of thread-like branchlets";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.18f;
    Species.Stand          = { .ShootCount = { 32.0f, 6.0f }, .Radius = 0.46f, .Evenness = 0.65f, .VigourSpread = 0.22f };
    Species.ShootSequence  =
    {
        std::make_shared<CulmGrowth>(CulmProfile
        {
            .Height = { 0.72f, 0.16f }, .FootRadius = 0.0040f, .TipRadius = 0.0011f, .JointCount = 26u, .JointSwelling = 0.34f, .LeanAngle = { 3.0f, 3.0f }, .NodAngle = { 7.0f, 7.0f },
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 0.095f, .Width = 0.0017f, .FootWidth = 0.9f, .TipShape = 1.1f, .ArchAngle = { -26.0f, 14.0f }, .ArchOnset = 1.4f, .FoldAngle = 34.0f, .TwistAngle = 0.0f, .BrokenShare = 0.0f, .SegmentCount = 5u,
            }),
            .LeavesPerJoint = 13u, .LeafStart = 0.30f, .LeafFinish = 0.93f, .LeafOpening = 62.0f, .LeafFootScale = 0.55f, .LeafTipScale = 0.35f,
            .Bloom = std::make_shared<VelvetSpike>(VelvetProfile { .Length = 0.020f, .Radius = 0.0040f, .MaleLength = 0.002f, .MaleRadius = 0.0010f, .Fuzz = 0.16f, .FluffShare = 0.0f, .Pigment = DecodePigment(0x8A7444u), .MalePigment = DecodePigment(0x8A7444u) }),
            .BloomShare = 0.34f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C8A3Au), .YoungLamina = DecodePigment(0x84AE50u), .Withered = DecodePigment(0xA8965Au), .Stem = DecodePigment(0x6E9444u), .StemFoot = DecodePigment(0x7A7440u),
        .Variation = 0.11f, .WitheredShare = 0.03f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      PICKERELWEED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulatePickerelweed()
{
    PlantSpecies Species {};
    Species.Token          = "pickerelweed";
    Species.VernacularName = "Pickerelweed";
    Species.BotanicalName  = "Pontederia cordata";
    Species.HabitSummary   = "Clump of glossy lance-heart leaves held upright, with crowded violet-blue spikes";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.20f;
    Species.Stand          = { .ShootCount = { 9.0f, 2.0f }, .Radius = 0.42f, .Evenness = 0.75f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.165f,
                .Outline = { { 0.0f, 1.0f }, { 7.0f, 0.88f }, { 18.0f, 0.66f }, { 40.0f, 0.44f }, { 80.0f, 0.335f }, { 120.0f, 0.34f }, { 148.0f, 0.38f }, { 164.0f, 0.30f }, { 174.0f, 0.08f } },
                .RingCount = 6u, .Refinement = 4u, .Cup = { 0.03f, 0.04f }, .Fold = 0.24f, .Droop = { 0.18f, 0.14f }, .Undulation = 0.012f, .WaveCount = 5.0f, .VeinCount = 30u, .VeinRelief = 0.004f,
                .VeinTint = { 1.10f, 1.08f, 1.03f },
            }),
            .LeafCount = { 6.0f, 1.6f }, .LeafScale = { 1.0f, 0.18f }, .YoungOpening = 3.0f, .OldOpening = 24.0f, .FootSpread = 0.022f, .PetioleLength = { 0.40f, 0.11f }, .PetioleRadius = 0.0052f,
            .PetioleArch = 12.0f, .LevelShare = 0.42f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<FloretSpike>(FloretProfile
            {
                .Length = 0.105f, .CoreRadius = 0.0032f, .FloretCount = 84u, .FloretLength = 0.0105f, .FloretWidth = 0.0048f, .PetalCount = 5u, .NodAngle = { 5.0f, 5.0f }, .TipTaper = 0.45f,
                .Pigment = DecodePigment(0x7C70C8u), .BudPigment = DecodePigment(0x6C78A0u), .CorePigment = DecodePigment(0x7A8A54u),
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.66f, .Height = { 0.56f, 0.10f }, .Radius = 0.0045f, .LeanAngle = { 6.0f, 5.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4C8032u), .YoungLamina = DecodePigment(0x82A846u), .Withered = DecodePigment(0x94803Au), .Stem = DecodePigment(0x6E9442u), .StemFoot = DecodePigment(0x6C7C40u),
        .Variation = 0.11f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  BROADLEAF ARROWHEAD
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateArrowhead()
{
    PlantSpecies Species {};
    Species.Token          = "broadleaf_arrowhead";
    Species.VernacularName = "Broadleaf arrowhead";
    Species.BotanicalName  = "Sagittaria latifolia";
    Species.HabitSummary   = "Arrow-shaped leaves on arching stalks; white three-petalled flowers in whorls";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.14f;
    Species.Stand          = { .ShootCount = { 7.0f, 1.5f }, .Radius = 0.40f, .Evenness = 0.8f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.170f,
                .Outline = { { 0.0f, 1.0f }, { 7.0f, 0.86f }, { 20.0f, 0.60f }, { 45.0f, 0.36f }, { 80.0f, 0.275f }, { 112.0f, 0.32f }, { 136.0f, 0.52f }, { 150.0f, 0.86f }, { 154.0f, 0.90f }, { 160.0f, 0.46f }, { 168.0f, 0.19f }, { 176.0f, 0.05f } },
                .RingCount = 6u, .Refinement = 4u, .Cup = { 0.02f, 0.04f }, .Fold = 0.20f, .Droop = { 0.22f, 0.14f }, .Undulation = 0.012f, .WaveCount = 4.0f, .VeinCount = 16u, .VeinRelief = 0.006f,
                .VeinTint = { 1.22f, 1.18f, 1.06f },
            }),
            .LeafCount = { 7.0f, 2.0f }, .LeafScale = { 1.0f, 0.24f }, .YoungOpening = 5.0f, .OldOpening = 38.0f, .FootSpread = 0.018f, .PetioleLength = { 0.36f, 0.11f }, .PetioleRadius = 0.0044f,
            .PetioleArch = 20.0f, .LevelShare = 0.50f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls = { { .Count = 3u, .Length = 0.017f, .Width = 0.019f, .OpeningAngle = 74.0f, .CurlAngle = -10.0f, .Cup = 0.20f, .WidestPosition = 0.62f, .TipShape = 0.50f, .Pigment = DecodePigment(0xF8F7F2u), .FootPigment = DecodePigment(0xE6EAC8u) } },
                .Openness = { 0.92f, 0.12f }, .DiscRadius = 0.0038f, .DiscHeight = 0.0055f, .DiscFoot = 0.7f, .DiscPigment = DecodePigment(0xD6C23Eu), .StamenCount = 22u, .StamenLength = 0.0055f, .StamenPigment = DecodePigment(0xE8C83Au),
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.72f, .Height = { 0.54f, 0.09f }, .Radius = 0.0036f, .LeanAngle = { 7.0f, 6.0f }, .TierCount = 4u, .TierSize = 3u, .TierSpacing = 0.055f, .PedicelLength = 0.024f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x578C32u), .YoungLamina = DecodePigment(0x86B04Au), .Withered = DecodePigment(0xA08C3Eu), .Stem = DecodePigment(0x749C46u), .StemFoot = DecodePigment(0x7A8044u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     LIZARD'S TAIL
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateLizardsTail()
{
    PlantSpecies Species {};
    Species.Token          = "lizards_tail";
    Species.VernacularName = "Lizard's tail";
    Species.BotanicalName  = "Saururus cernuus";
    Species.HabitSummary   = "Leafy zigzag stems with heart-shaped leaves and nodding white tails";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.10f;
    Species.Stand          = { .ShootCount = { 19.0f, 4.0f }, .Radius = 0.46f, .Evenness = 0.7f };
    Species.ShootSequence  =
    {
        std::make_shared<CulmGrowth>(CulmProfile
        {
            .Height = { 0.70f, 0.12f }, .FootRadius = 0.0042f, .TipRadius = 0.0021f, .JointCount = 10u, .JointSwelling = 0.30f, .LeanAngle = { 7.0f, 6.0f }, .NodAngle = { 10.0f, 10.0f },
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.105f,
                .Outline = { { 0.0f, 1.0f }, { 7.0f, 0.86f }, { 20.0f, 0.66f }, { 45.0f, 0.50f }, { 85.0f, 0.43f }, { 125.0f, 0.44f }, { 150.0f, 0.42f }, { 166.0f, 0.24f }, { 174.0f, 0.06f } },
                .RingCount = 5u, .Refinement = 3u, .Fold = 0.16f, .Droop = { 0.26f, 0.12f }, .Undulation = 0.014f, .WaveCount = 5.0f, .VeinCount = 14u, .VeinRelief = 0.010f, .VeinTint = { 1.20f, 1.16f, 1.06f },
            }),
            .RankedEnabled = false, .LeafStart = 0.15f, .LeafFinish = 0.95f, .LeafOpening = 50.0f, .LeafFootScale = 1.0f, .LeafTipScale = 0.72f, .PetioleLength = 0.055f,
            .Bloom = std::make_shared<FloretSpike>(FloretProfile
            {
                .Length = 0.150f, .CoreRadius = 0.0017f, .FloretCount = 170u, .FloretLength = 0.0098f, .FloretWidth = 0.0030f, .PetalCount = 4u, .NodAngle = { 118.0f, 34.0f }, .TipTaper = 0.34f,
                .Pigment = DecodePigment(0xF4F2E4u), .BudPigment = DecodePigment(0xC2CC94u), .CorePigment = DecodePigment(0xA8B47Au),
            }),
            .BloomShare = 0.72f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5A8C38u), .YoungLamina = DecodePigment(0x88B050u), .Withered = DecodePigment(0xA08A40u), .Stem = DecodePigment(0x7E9A4Cu), .StemFoot = DecodePigment(0x7C6844u),
        .Variation = 0.12f, .WitheredShare = 0.04f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     BLUE FLAG IRIS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBlueFlagIris()
{
    PlantSpecies Species {};
    Species.Token          = "blue_flag_iris";
    Species.VernacularName = "Blue flag iris";
    Species.BotanicalName  = "Iris virginica";
    Species.HabitSummary   = "Flat fans of sword leaves and violet-blue flowers with yellow-blazed falls";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.06f;
    Species.Stand          = { .ShootCount = { 10.0f, 2.0f }, .Radius = 0.34f, .Evenness = 0.7f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile
            {
                .Length = 0.80f, .Width = 0.027f, .FootWidth = 0.80f, .WidestPosition = 0.38f, .TipShape = 0.92f, .ArchAngle = { 32.0f, 30.0f }, .ArchOnset = 3.0f, .FoldAngle = 9.0f, .TwistAngle = 34.0f,
                .BrokenShare = 0.06f, .SegmentCount = 15u,
            }),
            .LeafCount = { 7.0f, 1.6f }, .LeafScale = { 1.0f, 0.17f }, .Arrangement = RosetteArrangement::Fan, .YoungOpening = 2.0f, .OldOpening = 24.0f, .FootSpread = 0.024f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls =
                {
                    { .Count = 3u, .Length = 0.066f, .Width = 0.034f, .OpeningAngle = 76.0f, .CurlAngle = 78.0f, .Cup = 0.24f, .WidestPosition = 0.66f, .TipShape = 0.55f, .Pigment = DecodePigment(0x6E62C2u), .FootPigment = DecodePigment(0xE4C850u) },
                    { .Count = 3u, .Length = 0.050f, .Width = 0.017f, .OpeningAngle = 24.0f, .CurlAngle = -16.0f, .Cup = 0.30f, .WidestPosition = 0.66f, .TipShape = 0.70f, .Pigment = DecodePigment(0x8478CEu), .FootPigment = DecodePigment(0xB4A8D8u) },
                    { .Count = 3u, .Length = 0.032f, .Width = 0.011f, .OpeningAngle = 62.0f, .CurlAngle = 30.0f, .Cup = 0.40f, .WidestPosition = 0.60f, .TipShape = 0.60f, .Pigment = DecodePigment(0xA498DAu), .FootPigment = DecodePigment(0xC8C0E0u) },
                },
                .Openness = { 0.92f, 0.12f }, .DiscRadius = 0.0032f, .DiscHeight = 0.010f, .DiscPigment = DecodePigment(0x7C9448u),
            }),
            .Count = { 1.2f, 0.5f }, .Share = 0.62f, .Height = { 0.66f, 0.10f }, .Radius = 0.0036f, .LeanAngle = { 5.0f, 5.0f }, .UprightShare = 0.7f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C8E48u), .YoungLamina = DecodePigment(0x86AE58u), .Withered = DecodePigment(0xAE985Au), .Stem = DecodePigment(0x74964Cu), .StemFoot = DecodePigment(0x8A7A54u),
        .Variation = 0.11f, .WitheredShare = 0.06f, .TipWithering = 0.06f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterSwampPlantLibrary(PlantSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateWhiteWaterLily());
    Registry.RegisterSpecies(FormulateSpatterdock());
    Registry.RegisterSpecies(FormulateAmericanLotus());
    Registry.RegisterSpecies(FormulateWaterHyacinth());
    Registry.RegisterSpecies(FormulateDuckweed());
    Registry.RegisterSpecies(FormulateGiantDuckweed());
    Registry.RegisterSpecies(FormulateStarDuckweed());
    Registry.RegisterSpecies(FormulateWatermeal());
    Registry.RegisterSpecies(FormulateMosquitoFern());
    Registry.RegisterSpecies(FormulateWaterSpangles());
    Registry.RegisterSpecies(FormulateDuckweedCarpet());
    Registry.RegisterSpecies(FormulateCommonReed());
    Registry.RegisterSpecies(FormulateCattail());
    Registry.RegisterSpecies(FormulateSawgrass());
    Registry.RegisterSpecies(FormulateTussockSedge());
    Registry.RegisterSpecies(FormulateWaterHorsetail());
    Registry.RegisterSpecies(FormulatePickerelweed());
    Registry.RegisterSpecies(FormulateArrowhead());
    Registry.RegisterSpecies(FormulateLizardsTail());
    Registry.RegisterSpecies(FormulateBlueFlagIris());
}

} // namespace Frontier::GeometrySpace::Herbaceous
