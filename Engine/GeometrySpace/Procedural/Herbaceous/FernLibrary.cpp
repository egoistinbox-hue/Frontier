/*============================================================================================================================================
                                                              FERNLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Definitions of eighteen ferns. Lengths follow Flora of North America, VicFlora and measured specimens; no species-specific code exists elsewhere

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FernLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/FernBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/FernCrown.h"

#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

using Arboreal::DecodePigment;

//------------------------------------------------------------------------------------------------------------------------
//                                                      OSTRICH FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateOstrichFern()
{
    PlantSpecies Species {};
    Species.Token          = "ostrich_fern";
    Species.VernacularName = "Ostrich fern";
    Species.BotanicalName  = "Matteuccia struthiopteris";
    Species.HabitSummary   = "Tight vase of plumes that taper to tiny ears at the foot, around stiff brown spore-bearing spears on a braided black stool";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.45f, .Evenness = 1.0f };

    // 📝 Pinnae 20-60 pairs, longest 6.5-13.5 cm a quarter below the tip; 20-40 pairs of lobes with unforked veins (FNA vol. 2)
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.085f, 0.025f }, .BladeLength = { 1.02f, 0.10f }, .StipeRadius = 0.0056f, .StipeSwell = 2.1f, .GrooveDepth = 0.46f,
        .Orders =
        {
            { .PairCount = 47u, .Length = 0.126f, .FootShare = 0.055f, .WidestPosition = 0.66f, .FootShape = 1.30f, .TipShape = 2.5f, .TipPoint = 0.80f, .FootAngle = 104.0f, .TipAngle = 50.0f, .Alternation = 0.48f,
              .DistalCrowding = 1.18f, .Lift = 9.0f, .Droop = 10.0f, .Sweep = 13.0f, .Roll = 18.0f, .TerminalShare = 0.10f },
            { .PairCount = 28u, .Length = 0.0142f, .FootShare = 0.94f, .WidestPosition = 0.12f, .TipShape = 1.75f, .TipPoint = 0.80f, .FootAngle = 76.0f, .TipAngle = 46.0f, .Alternation = 0.50f, .DistalCrowding = 1.10f,
              .Lift = 3.0f, .TerminalShare = 0.22f },
        },
        .Segment   = { .Width = 0.93f, .Adnation = 0.98f, .WidestPosition = 0.22f, .TipShape = 3.6f, .TipPoint = 0.52f, .Sickle = 0.10f, .Fold = 4.0f, .Convexity = 0.16f, .MarginRoll = 0.10f, .VeinPairs = 5u, .VeinRelief = 0.10f },
        .Indument  = { .Count = 46u, .Reach = 0.09f, .Length = 0.011f, .Width = 0.0030f, .Pigment = DecodePigment(0x9A6A3Cu) },
        .Arch      = { 58.0f, 16.0f }, .ArchOnset = 2.5f, .Rise = 9.0f, .Twist = 20.0f, .CoilRadius = 0.017f, .Wear = 0.012f,
        .FootPigment = DecodePigment(0x33241Au), .StipePigment = DecodePigment(0x6F7C3Cu), .RachisPigment = DecodePigment(0x8A9A50u),
    });
    const auto Spear = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.150f, 0.03f }, .BladeLength = { 0.29f, 0.05f }, .StipeRadius = 0.0036f, .GrooveDepth = 0.30f,
        .Orders      = { { .PairCount = 34u, .Length = 0.050f, .FootShare = 0.45f, .WidestPosition = 0.50f, .TipShape = 2.6f, .FootAngle = 46.0f, .TipAngle = 22.0f, .Alternation = 0.45f, .Lift = 14.0f } },
        .Fertile     = { .Form = FertileForm::Podded, .Share = 1.0f, .Contraction = 1.0f, .GrainRadius = 0.0017f, .Pigment = DecodePigment(0x5E3C22u) },
        .Arch        = { 10.0f, 8.0f }, .Rise = 6.0f, .Wear = 0.0f,
        .FootPigment = DecodePigment(0x2A1C12u), .StipePigment = DecodePigment(0x5A3A22u), .RachisPigment = DecodePigment(0x5E4026u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.105f, 0.025f }, .Radius = 0.050f, .FootRatio = 1.25f, .Roughness = 0.12f, .StubCount = 92u, .StubLength = 0.055f, .StubRadius = 0.0072f, .StubFlatness = 0.50f, .StubRise = 1.5f, .ChaffCount = 120u,
                         .ChaffLength = 0.014f, .ChaffWidth = 0.0028f, .RootCount = 34u, .RootReach = 0.16f, .Pigment = DecodePigment(0x2A2019u), .StubPigment = DecodePigment(0x3A2A20u), .ChaffPigment = DecodePigment(0x9A6A3Cu) },
            .Cohorts =
            {
                { .Lamina = Plume, .Count = { 17.0f, 2.0f }, .Scale = { 1.0f, 0.13f }, .YoungOpening = 13.0f, .OldOpening = 38.0f, .InnerRank = 0.22f, .Croziers = { 2.0f, 1.0f } },
                { .Lamina = Spear, .Count = { 4.0f, 1.6f }, .Share = 0.85f, .Scale = { 1.0f, 0.18f }, .YoungOpening = 4.0f, .OldOpening = 14.0f, .InnerRank = 0.0f, .OuterRank = 0.2f, .Pigment = DecodePigment(0x5E3C22u) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4C7433u), .YoungLamina = DecodePigment(0x769A46u), .Withered = DecodePigment(0x7C6339u), .Stem = DecodePigment(0x7C8C4Au), .StemFoot = DecodePigment(0x33241Au),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     CINNAMON FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCinnamonFern()
{
    PlantSpecies Species {};
    Species.Token          = "cinnamon_fern";
    Species.VernacularName = "Cinnamon fern";
    Species.BotanicalName  = "Osmundastrum cinnamomeum";
    Species.HabitSummary   = "Broad vase of lobed fronds with a tuft of rusty wool below every pinna, around upright spears of naked cinnamon sporangia";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.5f, .Evenness = 1.0f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.24f, 0.05f }, .BladeLength = { 0.80f, 0.09f }, .StipeRadius = 0.0044f, .StipeSwell = 1.9f, .GrooveDepth = 0.34f,
        .Orders =
        {
            { .PairCount = 24u, .Length = 0.134f, .FootShare = 0.74f, .WidestPosition = 0.36f, .TipShape = 2.0f, .TipPoint = 0.90f, .FootAngle = 90.0f, .TipAngle = 48.0f, .Alternation = 0.28f, .DistalCrowding = 1.22f, .Lift = 7.0f, .Droop = 14.0f,
              .Sweep = 10.0f, .Roll = 12.0f, .TerminalShare = 0.12f },
            { .PairCount = 19u, .Length = 0.0182f, .FootShare = 0.90f, .WidestPosition = 0.20f, .TipShape = 1.9f, .FootAngle = 74.0f, .TipAngle = 42.0f, .Alternation = 0.40f, .DistalCrowding = 1.12f, .Lift = 3.0f, .TerminalShare = 0.20f },
        },
        .Segment   = { .Width = 0.90f, .Adnation = 0.96f, .WidestPosition = 0.26f, .TipShape = 2.8f, .TipPoint = 0.55f, .Sickle = 0.12f, .Fold = 5.0f, .Convexity = 0.13f, .VeinPairs = 6u, .VeinRelief = 0.09f },
        .Indument  = { .Count = 130u, .Reach = 0.34f, .Length = 0.013f, .Width = 0.0008f, .AxilCount = 7u, .Pigment = DecodePigment(0xB07A48u) },
        .Arch      = { 52.0f, 16.0f }, .ArchOnset = 2.1f, .Rise = 12.0f, .Twist = 18.0f, .CoilRadius = 0.021f, .Wear = 0.015f,
        .FootPigment = DecodePigment(0x4A3220u), .StipePigment = DecodePigment(0x7E8644u), .RachisPigment = DecodePigment(0x8E9C52u),
    });
    const auto Tassel = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.38f, 0.05f }, .BladeLength = { 0.27f, 0.05f }, .StipeRadius = 0.0036f, .GrooveDepth = 0.25f,
        .Orders      = { { .PairCount = 17u, .Length = 0.044f, .FootShare = 0.85f, .WidestPosition = 0.30f, .TipShape = 1.8f, .FootAngle = 34.0f, .TipAngle = 18.0f, .Alternation = 0.30f, .Lift = 12.0f } },
        .Fertile     = { .Form = FertileForm::Tasselled, .Share = 1.0f, .Contraction = 1.0f, .GrainRadius = 0.0011f, .Pigment = DecodePigment(0xA85E2Au) },
        .Indument    = { .Count = 150u, .Reach = 0.70f, .Length = 0.011f, .Width = 0.0007f, .Pigment = DecodePigment(0xB07A48u) },
        .Arch        = { 9.0f, 7.0f }, .Rise = 4.0f, .Wear = 0.0f,
        .FootPigment = DecodePigment(0x4A3220u), .StipePigment = DecodePigment(0x8A6A3Au), .RachisPigment = DecodePigment(0x9A6430u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.085f, 0.025f }, .Radius = 0.062f, .FootRatio = 1.35f, .Roughness = 0.16f, .StubCount = 80u, .StubLength = 0.045f, .StubRadius = 0.0066f, .StubFlatness = 0.46f, .StrandCount = 260u, .StrandLength = 0.09f,
                         .StrandRadius = 0.0011f, .ChaffCount = 240u, .ChaffLength = 0.018f, .ChaffWidth = 0.0008f, .RootCount = 46u, .RootReach = 0.17f, .Pigment = DecodePigment(0x2A1E16u), .StubPigment = DecodePigment(0x3E2C1Eu),
                         .StrandPigment = DecodePigment(0x1E1612u), .ChaffPigment = DecodePigment(0xB07A48u) },
            .Cohorts =
            {
                { .Lamina = Plume, .Count = { 17.0f, 2.5f }, .Scale = { 1.0f, 0.13f }, .YoungOpening = 17.0f, .OldOpening = 58.0f, .InnerRank = 0.25f, .Croziers = { 2.6f, 1.2f } },
                { .Lamina = Tassel, .Count = { 4.0f, 1.6f }, .Share = 0.9f, .Scale = { 1.0f, 0.12f }, .YoungOpening = 3.0f, .OldOpening = 12.0f, .OuterRank = 0.18f, .Pigment = DecodePigment(0xA85E2Au) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4E7936u), .YoungLamina = DecodePigment(0x7C9E4Au), .Withered = DecodePigment(0x86602Eu), .Stem = DecodePigment(0x7E8644u), .StemFoot = DecodePigment(0x4A3220u),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       ROYAL FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateRoyalFern()
{
    PlantSpecies Species {};
    Species.Token          = "royal_fern";
    Species.VernacularName = "Royal fern";
    Species.BotanicalName  = "Osmunda regalis";
    Species.HabitSummary   = "Open, tall crown of twice-divided fronds with spaced oblong pinnules like a locust leaf; tips turn into rusty spore tassels";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.06f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.5f, .Evenness = 1.0f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.44f, 0.08f }, .BladeLength = { 0.78f, 0.10f }, .StipeRadius = 0.0046f, .StipeSwell = 2.2f, .GrooveDepth = 0.30f,
        .Orders =
        {
            { .PairCount = 8u, .Length = 0.275f, .FootShare = 0.86f, .WidestPosition = 0.34f, .TipShape = 2.4f, .TipPoint = 0.75f, .FootAngle = 66.0f, .TipAngle = 36.0f, .Alternation = 0.10f, .DistalCrowding = 1.15f, .Lift = 5.0f, .Droop = 15.0f,
              .Sweep = 8.0f, .Roll = 8.0f, .StalkShare = 0.07f, .TerminalShare = 0.24f },
            { .PairCount = 9u, .Length = 0.056f, .FootShare = 0.86f, .WidestPosition = 0.45f, .TipShape = 3.6f, .TipPoint = 0.60f, .FootAngle = 74.0f, .TipAngle = 50.0f, .Alternation = 0.42f, .DistalCrowding = 1.04f, .Lift = 7.0f,
              .TerminalShare = 0.86f },
        },
        .Segment   = { .Width = 0.31f, .StalkLength = 0.028f, .WidestPosition = 0.30f, .FootWidth = 0.68f, .TipShape = 3.2f, .TipPoint = 0.56f, .Acroscopic = 1.08f, .Sickle = 0.08f, .Fold = 7.0f, .Convexity = 0.09f, .Droop = 0.12f,
                       .VeinPairs = 13u, .VeinRelief = 0.030f, .CutDepth = 0.045f, .CutRoundness = 0.4f, .VeinTint = { 1.30f, 1.26f, 1.12f } },
        .Fertile   = { .Form = FertileForm::Tasselled, .Share = 0.42f, .Start = 0.66f, .Contraction = 0.62f, .GrainRadius = 0.0011f, .Pigment = DecodePigment(0x8E4A22u) },
        .Indument  = { .Count = 40u, .Reach = 0.20f, .Length = 0.012f, .Width = 0.0007f, .Pigment = DecodePigment(0xA8845Au) },
        .Arch      = { 34.0f, 15.0f }, .ArchOnset = 1.8f, .Rise = 14.0f, .Twist = 22.0f, .CoilRadius = 0.022f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x5A3A2Au), .StipePigment = DecodePigment(0x8A8A52u), .RachisPigment = DecodePigment(0x93A05Cu),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.150f, 0.05f }, .Radius = 0.085f, .FootRatio = 1.45f, .Roughness = 0.22f, .StubCount = 84u, .StubLength = 0.050f, .StubRadius = 0.0070f, .StubFlatness = 0.45f, .StrandCount = 900u, .StrandLength = 0.13f,
                         .StrandRadius = 0.0012f, .RootCount = 60u, .RootReach = 0.22f, .Pigment = DecodePigment(0x201814u), .StubPigment = DecodePigment(0x3C2A1Eu), .StrandPigment = DecodePigment(0x1A1310u) },
            .Cohorts = { { .Lamina = Plume, .Count = { 15.0f, 2.5f }, .Scale = { 1.0f, 0.15f }, .YoungOpening = 12.0f, .OldOpening = 48.0f, .InnerRank = 0.15f, .Croziers = { 1.6f, 1.0f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4F7C48u), .YoungLamina = DecodePigment(0x84A562u), .Withered = DecodePigment(0x8C6C2Cu), .Stem = DecodePigment(0x8A8A52u), .StemFoot = DecodePigment(0x5A3A2Au),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   GIANT LEATHER FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateLeatherFern()
{
    PlantSpecies Species {};
    Species.Token          = "giant_leather_fern";
    Species.VernacularName = "Giant leather fern";
    Species.BotanicalName  = "Acrostichum danaeifolium";
    Species.HabitSummary   = "Mangrove-edge giant: stiff, glossy, leathery straps ranked closely along stout arching rachises";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.10f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.6f, .Evenness = 1.0f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.52f, 0.08f }, .BladeLength = { 1.52f, 0.18f }, .StipeRadius = 0.0112f, .StipeSwell = 2.0f, .GrooveDepth = 0.42f,
        .Orders =
        {
            { .PairCount = 31u, .Length = 0.320f, .FootShare = 0.70f, .WidestPosition = 0.36f, .TipShape = 3.0f, .TipPoint = 0.72f, .FootAngle = 68.0f, .TipAngle = 38.0f, .Alternation = 0.42f, .DistalCrowding = 1.12f, .Lift = 15.0f, .Roll = 10.0f,
              .TerminalShare = 0.55f, .Irregularity = 1.3f },
        },
        .Segment   = { .Width = 0.172f, .StalkLength = 0.035f, .WidestPosition = 0.40f, .FootWidth = 0.44f, .TipShape = 3.6f, .TipPoint = 0.80f, .Sickle = 0.09f, .Fold = 16.0f, .Convexity = 0.10f, .MarginRoll = 0.08f, .Droop = 0.30f,
                       .VeinPairs = 34u, .VeinRelief = 0.012f, .VeinSlant = 0.05f, .Undulation = 0.10f, .WaveCount = 3.4f, .Coarseness = 1.5f, .VeinTint = { 1.34f, 1.28f, 1.10f } },
        .Indument  = { .Count = 60u, .Reach = 0.10f, .Length = 0.022f, .Width = 0.0050f, .Pigment = DecodePigment(0x3A2A20u) },
        .Arch      = { 54.0f, 16.0f }, .ArchOnset = 1.9f, .Rise = 12.0f, .Twist = 24.0f, .CoilRadius = 0.040f, .Wear = 0.03f,
        .FootPigment = DecodePigment(0x3E3024u), .StipePigment = DecodePigment(0x8A9050u), .RachisPigment = DecodePigment(0x96A05Au),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.16f, 0.04f }, .Radius = 0.105f, .FootRatio = 1.35f, .Roughness = 0.18f, .StubCount = 58u, .StubLength = 0.10f, .StubRadius = 0.0135f, .StubFlatness = 0.58f, .StrandCount = 420u, .StrandLength = 0.14f,
                         .StrandRadius = 0.0019f, .RootCount = 46u, .RootReach = 0.30f, .Pigment = DecodePigment(0x2C2219u), .StubPigment = DecodePigment(0x4E3C2Au), .StrandPigment = DecodePigment(0x2A1E16u) },
            .Cohorts = { { .Lamina = Plume, .Count = { 16.0f, 2.0f }, .Scale = { 1.0f, 0.13f }, .YoungOpening = 17.0f, .OldOpening = 62.0f, .InnerRank = 0.18f, .Croziers = { 1.6f, 1.0f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x3E6A2Au), .YoungLamina = DecodePigment(0x7C9A48u), .Withered = DecodePigment(0x715631u), .Stem = DecodePigment(0x8A9050u), .StemFoot = DecodePigment(0x3E3024u),
        .Variation = 0.11f, .WitheredShare = 0.03f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   SOUTHERN LADY FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateLadyFern()
{
    PlantSpecies Species {};
    Species.Token          = "southern_lady_fern";
    Species.VernacularName = "Southern lady fern";
    Species.BotanicalName  = "Athyrium asplenioides";
    Species.HabitSummary   = "Soft, lacy, twice-divided fronds with toothed pinnules on wine-red stalks, broadest close to the foot";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 2.0f, 0.5f }, .Radius = 0.42f, .Evenness = 1.0f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.21f, 0.04f }, .BladeLength = { 0.56f, 0.07f }, .StipeRadius = 0.0029f, .StipeSwell = 2.0f, .GrooveDepth = 0.40f,
        .Orders =
        {
            { .PairCount = 23u, .Length = 0.135f, .FootShare = 0.66f, .WidestPosition = 0.27f, .TipShape = 1.7f, .TipPoint = 0.92f, .FootAngle = 86.0f, .TipAngle = 46.0f, .Alternation = 0.40f, .DistalCrowding = 1.28f, .Lift = 6.0f, .Droop = 18.0f,
              .Sweep = 14.0f, .Roll = 14.0f, .StalkShare = 0.025f, .TerminalShare = 0.12f },
            { .PairCount = 16u, .Length = 0.0225f, .FootShare = 0.92f, .WidestPosition = 0.16f, .TipShape = 1.55f, .TipPoint = 0.90f, .FootAngle = 78.0f, .TipAngle = 46.0f, .Alternation = 0.42f, .DistalCrowding = 1.14f, .Lift = 4.0f,
              .BasalBias = 1.08f, .TerminalShare = 0.30f },
        },
        .Segment   = { .Width = 0.41f, .WidestPosition = 0.24f, .FootWidth = 0.62f, .TipShape = 2.0f, .TipPoint = 0.72f, .Acroscopic = 1.10f, .Sickle = 0.10f, .Fold = 5.0f, .Convexity = 0.12f, .VeinPairs = 7u, .VeinRelief = 0.07f, .VeinSlant = 0.22f,
                       .CutDepth = 0.44f, .CutRoundness = 0.45f, .CutLean = 0.50f },
        .Sorus     = { .Arrangement = SorusArrangement::Linear, .Share = 0.6f, .Start = 0.25f, .Radius = 0.00042f, .Position = 0.35f, .Pigment = DecodePigment(0x6A4428u) },
        .Indument  = { .Count = 60u, .Reach = 0.16f, .Length = 0.009f, .Width = 0.0018f, .Pigment = DecodePigment(0x4A2E20u) },
        .Arch      = { 58.0f, 18.0f }, .ArchOnset = 1.7f, .Rise = 12.0f, .Twist = 20.0f, .CoilRadius = 0.013f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x3A221Au), .StipePigment = DecodePigment(0x8C4A3Au), .RachisPigment = DecodePigment(0x9A7A48u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.040f, 0.012f }, .Radius = 0.032f, .Roughness = 0.14f, .StubCount = 56u, .StubLength = 0.028f, .StubRadius = 0.0040f, .ChaffCount = 90u, .ChaffLength = 0.009f, .ChaffWidth = 0.0018f, .RootCount = 34u, .RootReach = 0.11f,
                         .Pigment = DecodePigment(0x241A14u), .StubPigment = DecodePigment(0x33241Au), .ChaffPigment = DecodePigment(0x4A2E20u) },
            .Cohorts = { { .Lamina = Plume, .Count = { 15.0f, 3.0f }, .Scale = { 1.0f, 0.16f }, .YoungOpening = 18.0f, .OldOpening = 64.0f, .InnerRank = 0.15f, .Croziers = { 2.0f, 1.2f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C883Eu), .YoungLamina = DecodePigment(0x88AA56u), .Withered = DecodePigment(0x8B733Cu), .Stem = DecodePigment(0x8C4A3Au), .StemFoot = DecodePigment(0x3A221Au),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    GIANT SWORD FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSwordFern()
{
    PlantSpecies Species {};
    Species.Token          = "giant_sword_fern";
    Species.VernacularName = "Giant sword fern";
    Species.BotanicalName  = "Nephrolepis biserrata";
    Species.HabitSummary   = "Fountain of very long, pendulous, once-divided fronds that twist and hang under their own weight";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 2.0f, 0.6f }, .Radius = 0.45f, .Evenness = 0.9f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.24f, 0.05f }, .BladeLength = { 1.30f, 0.22f }, .StipeRadius = 0.0036f, .StipeSwell = 1.6f, .GrooveDepth = 0.36f,
        .Orders =
        {
            { .PairCount = 56u, .Length = 0.128f, .FootShare = 0.46f, .WidestPosition = 0.44f, .TipShape = 2.5f, .TipPoint = 0.78f, .FootAngle = 88.0f, .TipAngle = 58.0f, .Alternation = 0.50f, .DistalCrowding = 1.10f, .Lift = 12.0f, .Roll = 14.0f,
              .TerminalShare = 0.10f, .Irregularity = 1.25f },
        },
        .Segment   = { .Width = 0.158f, .StalkLength = 0.010f, .WidestPosition = 0.22f, .FootWidth = 0.74f, .TipShape = 2.5f, .TipPoint = 0.86f, .Acroscopic = 1.04f, .Auricle = 0.36f, .Sickle = 0.10f, .Fold = 9.0f, .Convexity = 0.10f, .Droop = 0.20f,
                       .VeinPairs = 24u, .VeinRelief = 0.035f, .VeinSlant = 0.07f, .CutDepth = 0.085f, .CutRoundness = 0.7f, .Undulation = 0.05f },
        .Sorus     = { .Arrangement = SorusArrangement::Medial, .Share = 0.55f, .Start = 0.30f, .Radius = 0.00075f, .Position = 0.76f, .Pigment = DecodePigment(0x7A4C2Au) },
        .Indument  = { .Count = 80u, .Reach = 0.22f, .Length = 0.007f, .Width = 0.0012f, .Pigment = DecodePigment(0x8A5E3Au) },
        .Arch      = { 118.0f, 26.0f }, .ArchOnset = 1.55f, .Rise = 10.0f, .Twist = 58.0f, .CoilRadius = 0.013f, .Wear = 0.03f,
        .FootPigment = DecodePigment(0x4A3420u), .StipePigment = DecodePigment(0x7C7440u), .RachisPigment = DecodePigment(0x8E9450u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.060f, 0.02f }, .Radius = 0.034f, .Roughness = 0.14f, .StubCount = 60u, .StubLength = 0.034f, .StubRadius = 0.0044f, .ChaffCount = 130u, .ChaffLength = 0.009f, .ChaffWidth = 0.0013f, .RootCount = 40u, .RootReach = 0.16f,
                         .Pigment = DecodePigment(0x2E221Au), .StubPigment = DecodePigment(0x46321Fu), .ChaffPigment = DecodePigment(0x8A5E3Au) },
            .Cohorts = { { .Lamina = Plume, .Count = { 17.0f, 3.0f }, .Scale = { 0.94f, 0.18f }, .YoungOpening = 13.0f, .OldOpening = 54.0f, .InnerRank = 0.15f, .Croziers = { 1.6f, 1.0f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x528236u), .YoungLamina = DecodePigment(0x80A446u), .Withered = DecodePigment(0x7C6133u), .Stem = DecodePigment(0x7C7440u), .StemFoot = DecodePigment(0x4A3420u),
        .Variation = 0.10f, .WitheredShare = 0.03f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   WESTERN SWORD FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWesternSwordFern()
{
    PlantSpecies Species {};
    Species.Token          = "western_sword_fern";
    Species.VernacularName = "Western sword fern";
    Species.BotanicalName  = "Polystichum munitum";
    Species.HabitSummary   = "Evergreen redwood-forest shuttlecock of up to a hundred dark swords; every pinna carries an upward ear and bristle-tipped teeth";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.5f, .Evenness = 1.0f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.125f, 0.03f }, .BladeLength = { 0.84f, 0.12f }, .StipeRadius = 0.0036f, .StipeSwell = 1.6f, .GrooveDepth = 0.42f,
        .Orders =
        {
            { .PairCount = 47u, .Length = 0.084f, .FootShare = 0.56f, .WidestPosition = 0.36f, .TipShape = 2.3f, .TipPoint = 0.84f, .FootAngle = 82.0f, .TipAngle = 56.0f, .Alternation = 0.50f, .DistalCrowding = 1.14f, .Lift = 9.0f, .Roll = 26.0f,
              .TerminalShare = 0.12f },
        },
        .Segment   = { .Width = 0.170f, .StalkLength = 0.014f, .WidestPosition = 0.12f, .FootWidth = 0.80f, .TipShape = 1.75f, .TipPoint = 0.94f, .Acroscopic = 1.02f, .Auricle = 1.05f, .Sickle = 0.15f, .Fold = 7.0f, .Convexity = 0.11f, .MarginRoll = 0.03f,
                       .Droop = 0.10f, .VeinPairs = 27u, .VeinRelief = 0.050f, .VeinSlant = 0.08f, .CutDepth = 0.17f, .CutLean = 1.60f, .VeinTint = { 1.32f, 1.28f, 1.14f } },
        .Sorus     = { .Arrangement = SorusArrangement::Medial, .Share = 0.55f, .Start = 0.42f, .Radius = 0.00085f, .Position = 0.50f, .Pigment = DecodePigment(0xA04A1Eu) },
        .Indument  = { .Count = 230u, .Reach = 0.36f, .Length = 0.013f, .Width = 0.0034f, .Pigment = DecodePigment(0x8E5A30u) },
        .Arch      = { 56.0f, 18.0f }, .ArchOnset = 1.8f, .Rise = 13.0f, .Twist = 26.0f, .CoilRadius = 0.015f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x4A3420u), .StipePigment = DecodePigment(0x7C7A42u), .RachisPigment = DecodePigment(0x8A9450u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.075f, 0.02f }, .Radius = 0.058f, .FootRatio = 1.30f, .Roughness = 0.14f, .StubCount = 110u, .StubLength = 0.050f, .StubRadius = 0.0050f, .StubFlatness = 0.66f, .ChaffCount = 420u, .ChaffLength = 0.015f, .ChaffWidth = 0.0034f,
                         .RootCount = 40u, .RootReach = 0.15f, .Pigment = DecodePigment(0x2A1E16u), .StubPigment = DecodePigment(0x4A3320u), .ChaffPigment = DecodePigment(0x8E5A30u) },
            .Cohorts =
            {
                { .Lamina = Plume, .Count = { 30.0f, 4.0f }, .Scale = { 1.0f, 0.15f }, .YoungOpening = 13.0f, .OldOpening = 68.0f, .OpeningShape = 0.80f, .InnerRank = 0.10f, .OuterRank = 0.85f, .Croziers = { 2.6f, 1.4f } },
                { .Lamina = Plume, .Count = { 9.0f, 3.0f }, .Scale = { 0.92f, 0.14f }, .YoungOpening = 72.0f, .OldOpening = 96.0f, .InnerRank = 0.88f, .OuterRank = 1.0f, .Pigment = DecodePigment(0x4A6432u) },
                { .Lamina = Plume, .Count = { 4.0f, 2.0f }, .Scale = { 0.84f, 0.14f }, .YoungOpening = 92.0f, .OldOpening = 108.0f, .InnerRank = 0.95f, .OuterRank = 1.0f, .DeadEnabled = true, .Pigment = DecodePigment(0x8A5E36u) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x3E6732u), .YoungLamina = DecodePigment(0x72944Au), .Withered = DecodePigment(0x6E4E2Cu), .Stem = DecodePigment(0x7C7A42u), .StemFoot = DecodePigment(0x4A3420u),
        .Variation = 0.12f, .WitheredShare = 0.01f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SENSITIVE FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSensitiveFern()
{
    PlantSpecies Species {};
    Species.Token          = "sensitive_fern";
    Species.VernacularName = "Sensitive fern";
    Species.BotanicalName  = "Onoclea sensibilis";
    Species.HabitSummary   = "Colony of single, coarse, pale fronds with wavy lobes joined by a winged rachis, among dark persistent bead sticks";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 22.0f, 4.0f }, .Radius = 0.56f, .Evenness = 0.75f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.33f, 0.06f }, .BladeLength = { 0.31f, 0.05f }, .StipeRadius = 0.0023f, .StipeSwell = 1.6f, .GrooveDepth = 0.32f,
        .Orders =
        {
            { .PairCount = 10u, .Length = 0.158f, .FootShare = 0.96f, .WidestPosition = 0.14f, .TipShape = 1.7f, .TipPoint = 0.90f, .FootAngle = 72.0f, .TipAngle = 44.0f, .Alternation = 0.06f, .DistalCrowding = 1.12f, .Lift = 7.0f, .Roll = 4.0f,
              .TerminalShare = 0.38f, .Irregularity = 1.2f },
        },
        .Segment    = { .Width = 0.225f, .WidestPosition = 0.44f, .FootWidth = 0.52f, .TipShape = 2.8f, .TipPoint = 0.70f, .Sickle = 0.08f, .Fold = 5.0f, .Convexity = 0.10f, .Droop = 0.16f, .VeinPairs = 9u, .VeinRelief = 0.045f, .VeinSlant = 0.12f,
                        .CutDepth = 0.24f, .CutRoundness = 1.0f, .CutLean = 0.20f, .Undulation = 0.12f, .WaveCount = 3.5f, .VeinTint = { 1.26f, 1.22f, 1.10f } },
        .Indument   = { .Count = 14u, .Reach = 0.10f, .Length = 0.007f, .Width = 0.0016f, .Pigment = DecodePigment(0x8A6A40u) },
        .Arch       = { 46.0f, 18.0f }, .ArchOnset = 1.8f, .Rise = 6.0f, .Elbow = 16.0f, .Twist = 26.0f, .Wear = 0.02f, .RachisWing = 0.0085f,
        .FootPigment = DecodePigment(0x4A3624u), .StipePigment = DecodePigment(0x9A8C54u), .RachisPigment = DecodePigment(0xA0A862u),
    });
    const auto Beads = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.24f, 0.04f }, .BladeLength = { 0.105f, 0.02f }, .StipeRadius = 0.0021f, .GrooveDepth = 0.15f,
        .Orders      = { { .PairCount = 9u, .Length = 0.042f, .FootShare = 0.90f, .WidestPosition = 0.30f, .TipShape = 1.9f, .FootAngle = 26.0f, .TipAngle = 12.0f, .Alternation = 0.30f, .Lift = 6.0f } },
        .Fertile     = { .Form = FertileForm::Beaded, .Share = 1.0f, .Contraction = 1.0f, .GrainRadius = 0.0018f, .Pigment = DecodePigment(0x4A2E1Cu) },
        .Arch        = { 7.0f, 6.0f }, .Wear = 0.0f,
        .FootPigment = DecodePigment(0x2A1C12u), .StipePigment = DecodePigment(0x4E3420u), .RachisPigment = DecodePigment(0x4A2E1Cu),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.0f, 0.0f } },
            .Cohorts =
            {
                { .Lamina = Plume, .Count = { 1.9f, 0.9f }, .Scale = { 1.05f, 0.26f }, .YoungOpening = 4.0f, .OldOpening = 26.0f },
                { .Lamina = Beads, .Count = { 1.0f, 0.0f }, .Share = 0.42f, .Scale = { 1.0f, 0.18f }, .YoungOpening = 3.0f, .OldOpening = 12.0f, .Pigment = DecodePigment(0x4A2E1Cu) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6E9448u), .YoungLamina = DecodePigment(0x92AE5Eu), .Withered = DecodePigment(0x866E39u), .Stem = DecodePigment(0x9A8C54u), .StemFoot = DecodePigment(0x4A3624u),
        .Variation = 0.10f, .WitheredShare = 0.03f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       MARSH FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateMarshFern()
{
    PlantSpecies Species {};
    Species.Token          = "marsh_fern";
    Species.VernacularName = "Marsh fern";
    Species.BotanicalName  = "Thelypteris palustris";
    Species.HabitSummary   = "Airy colony of slender, upright, thin-textured fronds that twist out of one plane among the sedges";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.04f;
    Species.Stand          = { .ShootCount = { 54.0f, 7.0f }, .Radius = 0.56f, .Evenness = 0.60f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.28f, 0.07f }, .BladeLength = { 0.41f, 0.06f }, .StipeRadius = 0.0014f, .StipeSwell = 1.4f, .GrooveDepth = 0.36f,
        .Orders =
        {
            { .PairCount = 20u, .Length = 0.066f, .FootShare = 0.86f, .WidestPosition = 0.30f, .TipShape = 2.0f, .TipPoint = 0.92f, .FootAngle = 92.0f, .TipAngle = 52.0f, .Alternation = 0.34f, .DistalCrowding = 1.18f, .Lift = 6.0f, .Droop = 16.0f, .Sweep = 10.0f,
              .Roll = 30.0f, .TerminalShare = 0.14f, .Irregularity = 1.5f },
            { .PairCount = 13u, .Length = 0.0102f, .FootShare = 0.92f, .WidestPosition = 0.18f, .TipShape = 1.9f, .FootAngle = 80.0f, .TipAngle = 48.0f, .Alternation = 0.36f, .Lift = 3.0f, .TerminalShare = 0.24f },
        },
        .Segment   = { .Width = 0.86f, .Adnation = 0.94f, .WidestPosition = 0.24f, .TipShape = 2.4f, .TipPoint = 0.62f, .Sickle = 0.12f, .Fold = 5.0f, .Convexity = 0.12f, .MarginRoll = 0.16f, .VeinPairs = 5u, .VeinRelief = 0.09f },
        .Sorus     = { .Arrangement = SorusArrangement::Medial, .Share = 0.4f, .Start = 0.30f, .Radius = 0.00034f, .Position = 0.52f, .Pigment = DecodePigment(0x7A5A34u) },
        .Arch      = { 30.0f, 18.0f }, .ArchOnset = 2.0f, .Rise = 5.0f, .Twist = 60.0f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x33261Eu), .StipePigment = DecodePigment(0x8C8E52u), .RachisPigment = DecodePigment(0x9AA45Eu),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.0f, 0.0f } },
            .Cohorts = { { .Lamina = Plume, .Count = { 1.6f, 0.8f }, .Scale = { 1.0f, 0.22f }, .YoungOpening = 2.0f, .OldOpening = 17.0f } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C8640u), .YoungLamina = DecodePigment(0x86A656u), .Withered = DecodePigment(0x8B7640u), .Stem = DecodePigment(0x8C8E52u), .StemFoot = DecodePigment(0x33261Eu),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.04f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  VIRGINIA CHAIN FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateChainFern()
{
    PlantSpecies Species {};
    Species.Token          = "virginia_chain_fern";
    Species.VernacularName = "Virginia chain fern";
    Species.BotanicalName  = "Woodwardia virginica";
    Species.HabitSummary   = "Rows of single upright fronds from rhizomes in standing water, on polished purple-black stalks, with spore chains along each midvein";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.16f;
    Species.Stand          = { .ShootCount = { 31.0f, 5.0f }, .Radius = 0.62f, .Evenness = 0.75f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.44f, 0.07f }, .BladeLength = { 0.47f, 0.06f }, .StipeRadius = 0.0028f, .StipeSwell = 1.7f, .GrooveDepth = 0.34f,
        .Orders =
        {
            { .PairCount = 17u, .Length = 0.114f, .FootShare = 0.78f, .WidestPosition = 0.36f, .TipShape = 2.1f, .TipPoint = 0.90f, .FootAngle = 82.0f, .TipAngle = 46.0f, .Alternation = 0.40f, .DistalCrowding = 1.16f, .Lift = 7.0f, .Droop = 12.0f, .Sweep = 9.0f,
              .Roll = 20.0f, .TerminalShare = 0.15f },
            { .PairCount = 16u, .Length = 0.0168f, .FootShare = 0.86f, .WidestPosition = 0.22f, .TipShape = 1.9f, .FootAngle = 68.0f, .TipAngle = 40.0f, .Alternation = 0.40f, .Lift = 3.0f, .TerminalShare = 0.24f },
        },
        .Segment   = { .Width = 0.90f, .Adnation = 1.0f, .WidestPosition = 0.24f, .TipShape = 2.5f, .TipPoint = 0.62f, .Sickle = 0.14f, .Fold = 5.0f, .Convexity = 0.12f, .VeinPairs = 5u, .VeinRelief = 0.08f, .CutDepth = 0.05f },
        .Sorus     = { .Arrangement = SorusArrangement::Costal, .Share = 0.5f, .Start = 0.30f, .Radius = 0.00042f, .Pigment = DecodePigment(0x5A3A22u) },
        .Arch      = { 38.0f, 15.0f }, .ArchOnset = 2.0f, .Rise = 5.0f, .Twist = 34.0f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x1E1214u), .StipePigment = DecodePigment(0x3A1E20u), .RachisPigment = DecodePigment(0x8A8C4Cu),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.0f, 0.0f } },
            .Cohorts = { { .Lamina = Plume, .Count = { 1.7f, 0.8f }, .Scale = { 1.08f, 0.20f }, .YoungOpening = 3.0f, .OldOpening = 18.0f } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4A7234u), .YoungLamina = DecodePigment(0x7E8644u), .Withered = DecodePigment(0x7B5C33u), .Stem = DecodePigment(0x3A1E20u), .StemFoot = DecodePigment(0x1E1214u),
        .Variation = 0.12f, .WitheredShare = 0.02f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   TOOTHED SWAMP FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSwampFern()
{
    PlantSpecies Species {};
    Species.Token          = "toothed_swamp_fern";
    Species.VernacularName = "Toothed swamp fern";
    Species.BotanicalName  = "Telmatoblechnum serrulatum";
    Species.HabitSummary   = "Stiff, erect ladders of narrow leathery pinnae with finely saw-toothed margins, coppery while young";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.05f;
    Species.Stand          = { .ShootCount = { 30.0f, 5.0f }, .Radius = 0.55f, .Evenness = 0.7f };
    const auto Plume = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.30f, 0.06f }, .BladeLength = { 0.52f, 0.09f }, .StipeRadius = 0.0030f, .StipeSwell = 1.6f, .GrooveDepth = 0.40f,
        .Orders =
        {
            { .PairCount = 19u, .Length = 0.118f, .FootShare = 0.72f, .WidestPosition = 0.40f, .TipShape = 2.9f, .TipPoint = 0.75f, .FootAngle = 74.0f, .TipAngle = 44.0f, .Alternation = 0.46f, .DistalCrowding = 1.08f, .Lift = 14.0f, .Roll = 16.0f,
              .TerminalShare = 0.62f },
        },
        .Segment   = { .Width = 0.150f, .WidestPosition = 0.34f, .FootWidth = 0.62f, .TipShape = 2.8f, .TipPoint = 0.85f, .Sickle = 0.07f, .Fold = 15.0f, .Convexity = 0.10f, .Droop = 0.09f, .VeinPairs = 26u, .VeinRelief = 0.030f, .VeinSlant = 0.05f,
                       .CutDepth = 0.13f, .CutLean = 1.0f, .VeinTint = { 1.36f, 1.28f, 1.12f } },
        .Sorus     = { .Arrangement = SorusArrangement::Costal, .Share = 0.4f, .Start = 0.2f, .Radius = 0.0006f, .Pigment = DecodePigment(0x6A3E22u) },
        .Arch      = { 24.0f, 13.0f }, .ArchOnset = 1.9f, .Rise = 4.0f, .Twist = 26.0f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x2E2018u), .StipePigment = DecodePigment(0x8A7644u), .RachisPigment = DecodePigment(0x9A9A54u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.0f, 0.0f } },
            .Cohorts = { { .Lamina = Plume, .Count = { 1.8f, 0.9f }, .Scale = { 1.0f, 0.22f }, .YoungOpening = 2.0f, .OldOpening = 20.0f } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4E7632u), .YoungLamina = DecodePigment(0xA4764Cu), .Withered = DecodePigment(0x765930u), .Stem = DecodePigment(0x8A7644u), .StemFoot = DecodePigment(0x2E2018u),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.04f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        BRACKEN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBracken()
{
    PlantSpecies Species {};
    Species.Token          = "bracken";
    Species.VernacularName = "Bracken";
    Species.BotanicalName  = "Pteridium aquilinum";
    Species.HabitSummary   = "Single tall stipes from deep rhizomes, each carrying a broad three-times-divided triangle bent level with the ground";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 13.0f, 2.0f }, .Radius = 0.80f, .Evenness = 0.95f, .EdgeVigour = 0.82f, .VigourSpread = 0.20f };

    // 📝 The lowest pinnae are nearly as large as the rest of the blade; pinnules on their lower side are the longest (FNA vol. 2)
    const auto Triangle = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.52f, 0.12f }, .BladeLength = { 0.90f, 0.12f }, .StipeRadius = 0.0052f, .StipeSwell = 1.25f, .GrooveDepth = 0.26f,
        .Orders =
        {
            { .PairCount = 14u, .Length = 0.450f, .FootShare = 1.0f, .WidestPosition = 0.0f, .TipShape = 1.0f, .TipPoint = 1.18f, .FootAngle = 74.0f, .TipAngle = 48.0f, .Alternation = 0.08f, .DistalCrowding = 1.55f, .Lift = 6.0f, .Droop = 20.0f, .Sweep = 12.0f,
              .StalkShare = 0.055f, .TerminalShare = 0.05f, .Irregularity = 1.2f },
            { .PairCount = 23u, .Length = 0.104f, .FootShare = 0.92f, .WidestPosition = 0.10f, .TipShape = 1.25f, .TipPoint = 1.0f, .FootAngle = 80.0f, .TipAngle = 50.0f, .Alternation = 0.20f, .DistalCrowding = 1.30f, .Lift = 4.0f, .Droop = 8.0f, .Sweep = 8.0f,
              .BasalBias = 1.30f, .TerminalShare = 0.16f },
            { .PairCount = 14u, .Length = 0.0118f, .FootShare = 0.92f, .WidestPosition = 0.12f, .TipShape = 1.6f, .TipPoint = 0.85f, .FootAngle = 74.0f, .TipAngle = 50.0f, .Alternation = 0.35f, .Lift = 2.0f, .TerminalShare = 0.62f },
        },
        .Segment   = { .Width = 0.70f, .Adnation = 0.82f, .WidestPosition = 0.18f, .TipShape = 3.0f, .TipPoint = 0.58f, .Sickle = 0.10f, .Fold = 3.0f, .Convexity = 0.14f, .MarginRoll = 0.20f, .VeinPairs = 5u, .VeinRelief = 0.07f, .Coarseness = 1.35f },
        .Sorus     = { .Arrangement = SorusArrangement::Reflexed, .Share = 0.35f, .Start = 0.0f, .Radius = 0.0005f, .Pigment = DecodePigment(0x9A6A40u) },
        .Indument  = { .Count = 40u, .Reach = 0.16f, .Length = 0.004f, .Width = 0.0004f, .Pigment = DecodePigment(0x8A7050u) },
        .Arch      = { 16.0f, 12.0f }, .ArchOnset = 1.7f, .Rise = 2.0f, .Elbow = 52.0f, .Twist = 20.0f, .CoilRadius = 0.017f, .Wear = 0.015f,
        .FootPigment = DecodePigment(0x33241Au), .StipePigment = DecodePigment(0x8C8E46u), .RachisPigment = DecodePigment(0xA0A858u),
    });
    const auto Shepherd = std::make_shared<FrondLamina>([&]
    {
        FrondProfile Young {};
        Young.StipeLength   = { 0.46f, 0.12f };
        Young.BladeLength   = { 0.42f, 0.08f };
        Young.StipeRadius   = 0.0044f;
        Young.StipeSwell    = 1.2f;
        Young.Orders        = { { .PairCount = 8u, .Length = 0.21f, .FootShare = 1.0f, .WidestPosition = 0.0f, .TipShape = 1.0f, .TipPoint = 1.1f, .FootAngle = 58.0f, .TipAngle = 40.0f, .Alternation = 0.06f, .DistalCrowding = 1.4f, .StalkShare = 0.05f, .TerminalShare = 0.05f },
                                { .PairCount = 14u, .Length = 0.040f, .FootShare = 0.9f, .WidestPosition = 0.10f, .TipShape = 1.3f, .FootAngle = 74.0f, .TipAngle = 46.0f, .TerminalShare = 0.2f },
                                { .PairCount = 8u, .Length = 0.0068f, .FootShare = 0.9f, .WidestPosition = 0.12f, .TipShape = 1.6f, .TerminalShare = 0.4f } };
        Young.Segment       = { .Width = 0.72f, .Adnation = 0.85f, .Fold = 12.0f, .MarginRoll = 0.2f, .VeinPairs = 4u, .Coarseness = 1.6f };
        Young.Indument      = { .Count = 260u, .Reach = 1.0f, .Length = 0.005f, .Width = 0.0005f, .Pigment = DecodePigment(0xA8906Au) };
        Young.Arch          = { 8.0f, 6.0f };
        Young.CoilRadius    = 0.016f;
        Young.FootPigment   = DecodePigment(0x4A3A24u);
        Young.StipePigment  = DecodePigment(0x9A9A50u);
        Young.RachisPigment = DecodePigment(0xA8AE62u);
        return Young;
    }());
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.0f, 0.0f } },
            .Cohorts =
            {
                { .Lamina = Triangle, .Count = { 1.0f, 0.0f }, .Share = 0.88f, .Scale = { 1.0f, 0.18f }, .YoungOpening = 5.0f, .OldOpening = 12.0f },
                { .Lamina = Shepherd, .Count = { 0.0f, 0.0f }, .Share = 0.24f, .Scale = { 0.9f, 0.22f }, .YoungOpening = 4.0f, .OldOpening = 9.0f, .Croziers = { 1.0f, 0.0f }, .Pigment = DecodePigment(0x93AC58u) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E8A3Au), .YoungLamina = DecodePigment(0x84A64Eu), .Withered = DecodePigment(0x7C5429u), .Stem = DecodePigment(0x8C8E46u), .StemFoot = DecodePigment(0x33241Au),
        .Variation = 0.11f, .WitheredShare = 0.03f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  NORTHERN MAIDENHAIR
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateNorthernMaidenhair()
{
    PlantSpecies Species {};
    Species.Token          = "northern_maidenhair";
    Species.VernacularName = "Northern maidenhair";
    Species.BotanicalName  = "Adiantum pedatum";
    Species.HabitSummary   = "Level horseshoe fans of overlapping flag-shaped pinnules, floating on forked stipes as fine and black as wire";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.30f, .Evenness = 1.0f, .VigourSpread = 0.18f };

    // 📝 Pinnules 12-22 x 5-9 mm, 15-35 on each side of a pinna; lower margin straight, upper margin lobed (FNA; Gleason & Cronquist)
    const auto Fan = std::make_shared<PedateLamina>(PedateProfile
    {
        .StipeLength = { 0.34f, 0.08f }, .StipeRadius = 0.00120f, .PinnaCount = 7u, .PinnaLength = 0.225f, .LastShare = 0.34f, .ArmTurn = 150.0f, .ArmRadius = 0.0135f, .Tilt = { 80.0f, 12.0f }, .Droop = 15.0f,
        .Pinnules    = { .PairCount = 29u, .Length = 0.0195f, .FootShare = 0.72f, .WidestPosition = 0.30f, .TipShape = 2.6f, .TipPoint = 0.70f, .FootAngle = 74.0f, .TipAngle = 52.0f, .Alternation = 0.50f, .Lift = 5.0f, .Roll = 13.0f },
        .Segment     = { .Width = 0.54f, .StalkLength = 0.060f, .WidestPosition = 0.34f, .FootWidth = 0.34f, .TipShape = 4.6f, .TipPoint = 0.50f, .Acroscopic = 1.82f, .Sickle = 0.05f, .Fold = 1.0f, .Convexity = 0.06f, .Droop = 0.12f, .VeinPairs = 5u,
                         .VeinRelief = 0.035f, .VeinSlant = 0.30f, .CutDepth = 0.20f, .CutRoundness = 1.0f, .CutLean = 0.15f, .CutBias = 0.0f, .VeinTint = { 1.06f, 1.05f, 1.02f } },
        .Sorus       = { .Arrangement = SorusArrangement::Reflexed, .Share = 0.5f, .Pigment = DecodePigment(0x8A7A4Au) },
        .StipePigment = DecodePigment(0x20141Au),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex    = { .Height = { 0.0f, 0.0f } },
            .Cohorts   = { { .Lamina = Fan, .Count = { 5.0f, 1.4f }, .Scale = { 1.0f, 0.18f }, .YoungOpening = 5.0f, .OldOpening = 24.0f } },
            .LightBias = 0.05f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x528646u), .YoungLamina = DecodePigment(0x8DB66Cu), .Withered = DecodePigment(0x907B43u), .Stem = DecodePigment(0x20141Au), .StemFoot = DecodePigment(0x160E10u),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  SOUTHERN MAIDENHAIR
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSouthernMaidenhair()
{
    PlantSpecies Species {};
    Species.Token          = "southern_maidenhair";
    Species.VernacularName = "Southern maidenhair";
    Species.BotanicalName  = "Adiantum capillus-veneris";
    Species.HabitSummary   = "Cascading seep fern: translucent fan segments trembling on black stalks no thicker than hair";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 5.0f, 1.2f }, .Radius = 0.20f, .Evenness = 1.0f };
    const auto Spray = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.105f, 0.03f }, .BladeLength = { 0.26f, 0.05f }, .StipeRadius = 0.00072f, .StipeSwell = 1.3f, .GrooveDepth = 0.10f,
        .Orders =
        {
            { .PairCount = 8u, .Length = 0.098f, .FootShare = 0.90f, .WidestPosition = 0.14f, .TipShape = 1.6f, .TipPoint = 0.95f, .FootAngle = 58.0f, .TipAngle = 42.0f, .Alternation = 0.50f, .DistalCrowding = 1.12f, .Lift = 5.0f, .Droop = 30.0f, .Sweep = 6.0f,
              .StalkShare = 0.10f, .TerminalShare = 0.15f, .Irregularity = 1.8f },
            { .PairCount = 5u, .Length = 0.0215f, .FootShare = 0.95f, .WidestPosition = 0.30f, .TipShape = 3.0f, .TipPoint = 0.6f, .FootAngle = 56.0f, .TipAngle = 40.0f, .Alternation = 0.50f, .DistalCrowding = 1.0f, .Lift = 4.0f, .TerminalShare = 0.90f,
              .Irregularity = 2.2f },
        },
        .Segment   = { .Width = 0.90f, .StalkLength = 0.27f, .Convexity = 0.22f, .Droop = 0.16f, .VeinPairs = 5u, .VeinRelief = 0.22f, .CutDepth = 0.30f, .FanAngle = 54.0f },
        .Sorus     = { .Arrangement = SorusArrangement::Reflexed, .Share = 0.45f, .Start = 0.2f, .Radius = 0.0006f, .Pigment = DecodePigment(0x8A6A40u) },
        .Arch      = { 92.0f, 26.0f }, .ArchOnset = 1.4f, .Rise = 6.0f, .Twist = 40.0f, .CoilRadius = 0.0055f, .Wear = 0.03f,
        .FootPigment = DecodePigment(0x140C0Eu), .StipePigment = DecodePigment(0x1E1214u), .RachisPigment = DecodePigment(0x2A1A18u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.014f, 0.004f }, .Radius = 0.010f, .StubCount = 14u, .StubLength = 0.014f, .StubRadius = 0.0010f, .ChaffCount = 60u, .ChaffLength = 0.005f, .ChaffWidth = 0.0007f, .RootCount = 14u, .RootReach = 0.05f,
                         .Pigment = DecodePigment(0x2E221Au), .StubPigment = DecodePigment(0x1E1412u), .ChaffPigment = DecodePigment(0x9A6A3Cu) },
            .Cohorts = { { .Lamina = Spray, .Count = { 12.0f, 3.0f }, .Scale = { 1.0f, 0.22f }, .YoungOpening = 10.0f, .OldOpening = 68.0f, .Croziers = { 2.0f, 1.2f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6CA054u), .YoungLamina = DecodePigment(0x9CC272u), .Withered = DecodePigment(0x907B48u), .Stem = DecodePigment(0x1E1214u), .StemFoot = DecodePigment(0x140C0Eu),
        .Variation = 0.12f, .WitheredShare = 0.02f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    BIRDS-NEST FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBirdsNestFern()
{
    PlantSpecies Species {};
    Species.Token          = "birds_nest_fern";
    Species.VernacularName = "Bird's-nest fern";
    Species.BotanicalName  = "Asplenium nidus";
    Species.HabitSummary   = "Funnel of undivided, glossy, wavy straps with black midribs around a litter-catching nest of dark roots";
    Species.Assemblage     = "Ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.4f, .Evenness = 1.0f };
    const auto Strap = std::make_shared<StrapLamina>(StrapProfile
    {
        .Length = { 0.92f, 0.13f }, .Width = 0.142f, .WidestPosition = 0.60f, .FootWidth = 0.12f, .TipShape = 2.4f, .Trough = 25.0f, .Undulation = 0.20f, .WaveCount = 7.5f, .VeinPairs = 150u, .VeinRelief = 0.0008f, .MidribRadius = 0.0040f,
        .Arch = { 62.0f, 30.0f }, .ArchOnset = 2.1f, .CoilRadius = 0.022f, .SporedShare = 0.45f, .MidribPigment = DecodePigment(0x2A1A14u), .SporePigment = DecodePigment(0x7E4A2Au),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 0.13f, 0.03f }, .Radius = 0.085f, .FootRatio = 1.35f, .Roughness = 0.24f, .StubCount = 60u, .StubLength = 0.034f, .StubRadius = 0.0050f, .StrandCount = 1900u, .StrandLength = 0.12f, .StrandRadius = 0.0013f, .ChaffCount = 340u,
                         .ChaffLength = 0.016f, .ChaffWidth = 0.0020f, .RootCount = 90u, .RootReach = 0.13f, .Pigment = DecodePigment(0x241812u), .StubPigment = DecodePigment(0x2A1C14u), .StrandPigment = DecodePigment(0x3E281Au),
                         .ChaffPigment = DecodePigment(0x2A1A14u) },
            .Cohorts =
            {
                { .Lamina = Strap, .Count = { 24.0f, 4.0f }, .Scale = { 1.0f, 0.16f }, .YoungOpening = 17.0f, .OldOpening = 76.0f, .OpeningShape = 0.9f, .InnerRank = 0.38f, .Croziers = { 2.4f, 1.2f } },
                { .Lamina = Strap, .Count = { 5.0f, 2.0f }, .Scale = { 0.90f, 0.16f }, .YoungOpening = 98.0f, .OldOpening = 132.0f, .InnerRank = 0.96f, .DeadEnabled = true, .Pigment = DecodePigment(0x7A5232u) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5F8C3Au), .YoungLamina = DecodePigment(0x92B458u), .Withered = DecodePigment(0x6E4E2Bu), .Stem = DecodePigment(0x2A1A14u), .StemFoot = DecodePigment(0x1A100Cu),
        .Variation = 0.09f, .WitheredShare = 0.02f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SOFT TREE FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSoftTreeFern()
{
    PlantSpecies Species {};
    Species.Token          = "soft_tree_fern";
    Species.VernacularName = "Soft tree fern";
    Species.BotanicalName  = "Dicksonia antarctica";
    Species.HabitSummary   = "Massive trunk of matted roots under a broad funnel of tripinnate fronds, crowned with red-brown hair above a skirt of dead leaves";
    Species.Assemblage     = "Tree ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.4f, .Evenness = 1.0f };

    // 📝 Pinnae 30-40 cm near the middle, reduced to about 10 cm at the foot; one marginal sorus per lobe (VicFlora)
    const FrondProfile Living
    {
        .StipeLength = { 0.15f, 0.03f }, .BladeLength = { 1.72f, 0.16f }, .StipeRadius = 0.0112f, .StipeSwell = 1.7f, .GrooveDepth = 0.34f,
        .Orders =
        {
            { .PairCount = 34u, .Length = 0.330f, .FootShare = 0.26f, .WidestPosition = 0.50f, .FootShape = 1.05f, .TipShape = 2.0f, .TipPoint = 0.88f, .FootAngle = 92.0f, .TipAngle = 50.0f, .Alternation = 0.40f, .DistalCrowding = 1.20f, .Lift = 7.0f, .Droop = 20.0f,
              .Sweep = 12.0f, .Roll = 18.0f, .StalkShare = 0.025f, .TerminalShare = 0.06f },
            { .PairCount = 20u, .Length = 0.054f, .FootShare = 0.92f, .WidestPosition = 0.16f, .TipShape = 1.6f, .TipPoint = 0.95f, .FootAngle = 78.0f, .TipAngle = 46.0f, .Alternation = 0.45f, .DistalCrowding = 1.12f, .Lift = 4.0f, .Droop = 6.0f, .Sweep = 10.0f,
              .TerminalShare = 0.20f },
            { .PairCount = 9u, .Length = 0.0088f, .FootShare = 0.94f, .WidestPosition = 0.14f, .TipShape = 1.5f, .FootAngle = 66.0f, .TipAngle = 42.0f, .Alternation = 0.40f, .Lift = 2.0f, .TerminalShare = 0.45f },
        },
        .Segment   = { .Width = 0.84f, .Adnation = 0.90f, .WidestPosition = 0.22f, .TipShape = 2.0f, .TipPoint = 0.80f, .Sickle = 0.16f, .Fold = 5.0f, .Convexity = 0.18f, .MarginRoll = 0.15f, .VeinPairs = 3u, .VeinRelief = 0.10f, .CutDepth = 0.24f, .CutLean = 0.8f,
                       .Coarseness = 2.5f },
        .Sorus     = { .Arrangement = SorusArrangement::Marginal, .Share = 0.35f, .Start = 0.15f, .Radius = 0.0006f, .Pigment = DecodePigment(0x7A5430u) },
        .Indument  = { .Count = 150u, .Reach = 0.10f, .Length = 0.028f, .Width = 0.0009f, .Pigment = DecodePigment(0x8A4A26u) },
        .Arch      = { 76.0f, 20.0f }, .ArchOnset = 1.6f, .Rise = 10.0f, .Twist = 22.0f, .CoilRadius = 0.042f, .Wear = 0.015f,
        .FootPigment = DecodePigment(0x4A2E1Cu), .StipePigment = DecodePigment(0x9A9A56u), .RachisPigment = DecodePigment(0xA8A466u),
    };
    FrondProfile Fallen = Living;
    Fallen.Arch      = { 30.0f, 16.0f };
    Fallen.ArchOnset = 1.1f;
    Fallen.Wear      = 0.16f;
    Fallen.Indument  = {};
    Fallen.Orders.pop_back();
    Fallen.Segment   = { .Width = 0.30f, .WidestPosition = 0.20f, .FootWidth = 0.6f, .TipShape = 1.6f, .TipPoint = 0.9f, .VeinPairs = 6u, .CutDepth = 0.45f, .Coarseness = 3.4f };
    Fallen.StipePigment = Fallen.RachisPigment = DecodePigment(0x8A6E4Au);

    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 1.45f, 0.30f }, .Radius = 0.140f, .FootRatio = 1.45f, .Lean = 5.0f, .Roughness = 0.16f, .StubCount = 150u, .StubLength = 0.115f, .StubRadius = 0.0135f, .StubFlatness = 0.60f, .StubStart = 0.60f, .StubRise = 0.95f,
                         .StrandCount = 5200u, .StrandLength = 0.34f, .StrandRadius = 0.0019f, .StrandTop = 0.93f, .ChaffCount = 2600u, .ChaffLength = 0.040f, .ChaffWidth = 0.0010f, .RootCount = 90u, .RootReach = 0.26f,
                         .Pigment = DecodePigment(0x33211Au), .StubPigment = DecodePigment(0x4A3020u), .StrandPigment = DecodePigment(0x4C2C1Cu), .ChaffPigment = DecodePigment(0x8A4622u) },
            .Cohorts =
            {
                { .Lamina = std::make_shared<FrondLamina>(Living), .Count = { 25.0f, 3.0f }, .Scale = { 1.0f, 0.11f }, .YoungOpening = 24.0f, .OldOpening = 84.0f, .OpeningShape = 0.95f, .InnerRank = 0.22f, .OuterRank = 0.88f, .Croziers = { 3.4f, 1.4f } },
                { .Lamina = std::make_shared<FrondLamina>(Fallen), .Count = { 13.0f, 4.0f }, .Scale = { 0.84f, 0.14f }, .YoungOpening = 118.0f, .OldOpening = 164.0f, .InnerRank = 0.92f, .OuterRank = 1.0f, .DeadEnabled = true, .Pigment = DecodePigment(0x8A6640u) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x447034u), .YoungLamina = DecodePigment(0x84A654u), .Withered = DecodePigment(0x6E5133u), .Stem = DecodePigment(0x9A9A56u), .StemFoot = DecodePigment(0x4A2E1Cu),
        .Variation = 0.09f, .WitheredShare = 0.01f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  COIN-SPOT TREE FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCoinSpotTreeFern()
{
    PlantSpecies Species {};
    Species.Token          = "coin_spot_tree_fern";
    Species.VernacularName = "Coin-spot tree fern";
    Species.BotanicalName  = "Sphaeropteris cooperi";
    Species.HabitSummary   = "Slim trunk patterned with the oval scars of fallen fronds, opening into a wide flat parasol of lacy fronds on scaly stalks";
    Species.Assemblage     = "Tree ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.4f, .Evenness = 1.0f };
    const auto Parasol = std::make_shared<FrondLamina>(FrondProfile
    {
        .StipeLength = { 0.40f, 0.05f }, .BladeLength = { 1.72f, 0.18f }, .StipeRadius = 0.0135f, .StipeSwell = 1.6f, .GrooveDepth = 0.28f,
        .Orders =
        {
            { .PairCount = 24u, .Length = 0.430f, .FootShare = 0.56f, .WidestPosition = 0.40f, .TipShape = 1.9f, .TipPoint = 0.88f, .FootAngle = 84.0f, .TipAngle = 48.0f, .Alternation = 0.40f, .DistalCrowding = 1.22f, .Lift = 6.0f, .Droop = 28.0f, .Sweep = 13.0f,
              .Roll = 10.0f, .StalkShare = 0.05f, .TerminalShare = 0.05f },
            { .PairCount = 21u, .Length = 0.080f, .FootShare = 0.84f, .WidestPosition = 0.26f, .TipShape = 1.8f, .TipPoint = 0.92f, .FootAngle = 82.0f, .TipAngle = 48.0f, .Alternation = 0.42f, .DistalCrowding = 1.12f, .Lift = 4.0f, .Droop = 8.0f, .Sweep = 12.0f,
              .TerminalShare = 0.16f },
            { .PairCount = 14u, .Length = 0.0108f, .FootShare = 0.94f, .WidestPosition = 0.14f, .TipShape = 1.7f, .FootAngle = 70.0f, .TipAngle = 46.0f, .Alternation = 0.42f, .Lift = 2.0f, .TerminalShare = 0.50f },
        },
        .Segment   = { .Width = 0.88f, .Adnation = 0.94f, .WidestPosition = 0.20f, .TipShape = 2.6f, .TipPoint = 0.66f, .Sickle = 0.20f, .Fold = 5.0f, .Convexity = 0.15f, .MarginRoll = 0.10f, .VeinPairs = 4u, .VeinRelief = 0.10f, .CutDepth = 0.10f, .Coarseness = 2.0f },
        .Indument  = { .Count = 420u, .Reach = 0.32f, .Length = 0.024f, .Width = 0.0022f, .Pigment = DecodePigment(0xC2A078u) },
        .Arch      = { 66.0f, 18.0f }, .ArchOnset = 1.5f, .Rise = 7.0f, .Twist = 20.0f, .CoilRadius = 0.052f, .Wear = 0.012f,
        .FootPigment = DecodePigment(0x7A5A3Au), .StipePigment = DecodePigment(0x9AA05Au), .RachisPigment = DecodePigment(0xA2AC64u),
    });
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 2.30f, 0.40f }, .Radius = 0.066f, .FootRatio = 1.60f, .Lean = 5.0f, .Roughness = 0.09f, .StubCount = 0u, .ScarPitch = 0.0108f, .ScarWidth = 0.044f, .ScarHeight = 0.062f, .ScarStart = 0.13f, .StrandCount = 1500u,
                         .StrandLength = 0.22f, .StrandRadius = 0.0017f, .StrandTop = 0.17f, .ChaffCount = 1500u, .ChaffLength = 0.036f, .ChaffWidth = 0.0022f, .RootCount = 80u, .RootReach = 0.20f, .Pigment = DecodePigment(0x46301Fu),
                         .ScarPigment = DecodePigment(0xA08460u), .StrandPigment = DecodePigment(0x3A2418u), .ChaffPigment = DecodePigment(0xC2A078u) },
            .Cohorts = { { .Lamina = Parasol, .Count = { 18.0f, 2.0f }, .Scale = { 1.0f, 0.10f }, .YoungOpening = 30.0f, .OldOpening = 88.0f, .OpeningShape = 0.85f, .InnerRank = 0.20f, .Croziers = { 2.6f, 1.2f } } },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x487636u), .YoungLamina = DecodePigment(0x88AE56u), .Withered = DecodePigment(0x7B6138u), .Stem = DecodePigment(0x9AA05Au), .StemFoot = DecodePigment(0x7A5A3Au),
        .Variation = 0.09f, .WitheredShare = 0.01f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    WHEKI TREE FERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWhekiTreeFern()
{
    PlantSpecies Species {};
    Species.Token          = "wheki_tree_fern";
    Species.VernacularName = "Wheki tree fern";
    Species.BotanicalName  = "Dicksonia squarrosa";
    Species.HabitSummary   = "Swamp-forest tree fern: slim black trunk bristling with old stipes, a harsh level crown and a skirt of dead fronds";
    Species.Assemblage     = "Tree ferns";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.4f, .Evenness = 1.0f };
    const FrondProfile Living
    {
        .StipeLength = { 0.24f, 0.04f }, .BladeLength = { 1.36f, 0.14f }, .StipeRadius = 0.0092f, .StipeSwell = 1.5f, .GrooveDepth = 0.32f,
        .Orders =
        {
            { .PairCount = 27u, .Length = 0.300f, .FootShare = 0.40f, .WidestPosition = 0.46f, .TipShape = 1.9f, .TipPoint = 0.90f, .FootAngle = 86.0f, .TipAngle = 48.0f, .Alternation = 0.40f, .DistalCrowding = 1.20f, .Lift = 8.0f, .Droop = 14.0f, .Sweep = 12.0f, .Roll = 14.0f,
              .StalkShare = 0.03f, .TerminalShare = 0.06f },
            { .PairCount = 17u, .Length = 0.055f, .FootShare = 0.90f, .WidestPosition = 0.18f, .TipShape = 1.6f, .TipPoint = 0.95f, .FootAngle = 76.0f, .TipAngle = 44.0f, .Alternation = 0.45f, .DistalCrowding = 1.12f, .Lift = 5.0f, .Droop = 4.0f, .Sweep = 10.0f, .TerminalShare = 0.22f },
            { .PairCount = 9u, .Length = 0.0092f, .FootShare = 0.92f, .WidestPosition = 0.14f, .TipShape = 1.5f, .FootAngle = 62.0f, .TipAngle = 40.0f, .Alternation = 0.40f, .Lift = 2.0f, .TerminalShare = 0.45f },
        },
        .Segment   = { .Width = 0.80f, .Adnation = 0.88f, .WidestPosition = 0.20f, .TipShape = 1.8f, .TipPoint = 0.88f, .Sickle = 0.18f, .Fold = 7.0f, .Convexity = 0.18f, .MarginRoll = 0.12f, .VeinPairs = 3u, .VeinRelief = 0.10f, .CutDepth = 0.26f, .CutLean = 0.9f, .Coarseness = 2.0f },
        .Sorus     = { .Arrangement = SorusArrangement::Marginal, .Share = 0.35f, .Start = 0.15f, .Radius = 0.0006f, .Pigment = DecodePigment(0x7A5430u) },
        .Indument  = { .Count = 210u, .Reach = 0.26f, .Length = 0.017f, .Width = 0.0009f, .Pigment = DecodePigment(0x3E261Au) },
        .Arch      = { 58.0f, 18.0f }, .ArchOnset = 1.5f, .Rise = 5.0f, .Twist = 24.0f, .CoilRadius = 0.036f, .Wear = 0.02f,
        .FootPigment = DecodePigment(0x1E1512u), .StipePigment = DecodePigment(0x5A4A2Eu), .RachisPigment = DecodePigment(0x8A7A4Au),
    };
    FrondProfile Fallen = Living;
    Fallen.Arch      = { 34.0f, 18.0f };
    Fallen.ArchOnset = 1.1f;
    Fallen.Wear      = 0.18f;
    Fallen.Indument  = {};
    Fallen.Orders.pop_back();
    Fallen.Segment   = { .Width = 0.30f, .WidestPosition = 0.20f, .FootWidth = 0.6f, .TipShape = 1.6f, .TipPoint = 0.9f, .VeinPairs = 6u, .CutDepth = 0.45f, .Coarseness = 2.4f };
    Fallen.StipePigment = Fallen.RachisPigment = DecodePigment(0x7A5E40u);
    Species.ShootSequence =
    {
        std::make_shared<FernCrownGrowth>(FernCrownProfile
        {
            .Caudex  = { .Height = { 1.95f, 0.35f }, .Radius = 0.058f, .FootRatio = 1.45f, .Lean = 4.0f, .Roughness = 0.14f, .StubCount = 560u, .StubLength = 0.110f, .StubRadius = 0.0078f, .StubFlatness = 0.80f, .StubRise = 1.7f, .StrandCount = 900u, .StrandLength = 0.24f,
                         .StrandRadius = 0.0015f, .StrandTop = 0.35f, .ChaffCount = 700u, .ChaffLength = 0.022f, .ChaffWidth = 0.0009f, .RootCount = 70u, .RootReach = 0.24f, .Pigment = DecodePigment(0x211914u), .StubPigment = DecodePigment(0x33251Bu),
                         .StrandPigment = DecodePigment(0x2A1C14u), .ChaffPigment = DecodePigment(0x3E261Au) },
            .Cohorts =
            {
                { .Lamina = std::make_shared<FrondLamina>(Living), .Count = { 20.0f, 2.0f }, .Scale = { 1.0f, 0.11f }, .YoungOpening = 26.0f, .OldOpening = 86.0f, .OpeningShape = 0.85f, .InnerRank = 0.20f, .OuterRank = 0.88f, .Croziers = { 2.6f, 1.2f } },
                { .Lamina = std::make_shared<FrondLamina>(Fallen), .Count = { 11.0f, 3.0f }, .Scale = { 0.86f, 0.14f }, .YoungOpening = 122.0f, .OldOpening = 162.0f, .InnerRank = 0.92f, .OuterRank = 1.0f, .DeadEnabled = true, .Pigment = DecodePigment(0x84603Cu) },
            },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x426C32u), .YoungLamina = DecodePigment(0x80A24Eu), .Withered = DecodePigment(0x694C30u), .Stem = DecodePigment(0x5A4A2Eu), .StemFoot = DecodePigment(0x1E1512u),
        .Variation = 0.09f, .WitheredShare = 0.01f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterFernLibrary(PlantSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateOstrichFern());
    Registry.RegisterSpecies(FormulateCinnamonFern());
    Registry.RegisterSpecies(FormulateRoyalFern());
    Registry.RegisterSpecies(FormulateLeatherFern());
    Registry.RegisterSpecies(FormulateLadyFern());
    Registry.RegisterSpecies(FormulateSwordFern());
    Registry.RegisterSpecies(FormulateWesternSwordFern());
    Registry.RegisterSpecies(FormulateSensitiveFern());
    Registry.RegisterSpecies(FormulateMarshFern());
    Registry.RegisterSpecies(FormulateChainFern());
    Registry.RegisterSpecies(FormulateSwampFern());
    Registry.RegisterSpecies(FormulateBracken());
    Registry.RegisterSpecies(FormulateNorthernMaidenhair());
    Registry.RegisterSpecies(FormulateSouthernMaidenhair());
    Registry.RegisterSpecies(FormulateBirdsNestFern());
    Registry.RegisterSpecies(FormulateSoftTreeFern());
    Registry.RegisterSpecies(FormulateCoinSpotTreeFern());
    Registry.RegisterSpecies(FormulateWhekiTreeFern());
}

} // namespace Frontier::GeometrySpace::Herbaceous
