/*============================================================================================================================================
                                                             WETLANDLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Wetland definitions. Proportions follow Flora of North America and verified photographs; every habit is a stack of reusable rules

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/WetlandLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/BloomBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/LaminaBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/MarshFlowerBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SedgeBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/ShootGrowth.h"

#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

using Arboreal::DecodePigment;

//------------------------------------------------------------------------------------------------------------------------
//                                                       SOFT RUSH
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSoftRush()
{
    PlantSpecies Species {};
    Species.Token          = "soft_rush";
    Species.VernacularName = "Soft rush";
    Species.BotanicalName  = "Juncus effusus";
    Species.HabitSummary   = "Dense fountain of leafless, pith-filled green needles; small brown cymes seem to burst from the side of each stem";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.03f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.26f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 105.0f, 18.0f }, .Height = { 0.86f, 0.17f }, .Radius = 0.00145f, .TipRatio = 0.30f, .TuftRadius = 0.062f, .InnerOpening = 2.0f, .OuterOpening = 30.0f, .Arch = { 13.0f, 12.0f }, .DeadShare = 0.10f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile
            {
                .RayCount = 13u, .RayLength = { 0.024f, 0.018f }, .RayRadius = 0.00032f, .RaySpread = 96.0f, .RaySag = 24.0f, .SecondaryCount = 3u, .SecondaryShare = 0.55f, .SecondaryStart = 0.80f, .SpikeletCount = 3u, .SpikeletLength = 0.0036f, .SpikeletWidth = 0.0021f,
                .BractCount = 0u, .RayPigment = DecodePigment(0x9A9A58u), .SpikeletPigment = DecodePigment(0xA07E48u),
            }),
            .BloomShare = 0.42f, .BloomPosition = 0.80f, .SheathCount = 1u, .SheathPigment = DecodePigment(0x6A3E24u),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E8240u), .YoungLamina = DecodePigment(0x7E9E4Cu), .Withered = DecodePigment(0xB0935Au), .Stem = DecodePigment(0x5E8240u), .StemFoot = DecodePigment(0x6A4A2Cu),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.10f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    COMMON SPIKERUSH
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSpikerush()
{
    PlantSpecies Species {};
    Species.Token          = "common_spikerush";
    Species.VernacularName = "Common spikerush";
    Species.BotanicalName  = "Eleocharis palustris";
    Species.HabitSummary   = "Open colony of plain green culms in shallow water, each ending in a single chestnut spikelet";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.08f;
    Species.Stand          = { .ShootCount = { 17.0f, 3.0f }, .Radius = 0.46f, .Evenness = 0.75f };
    Species.ShootSequence  =
    {
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 15.0f, 5.0f }, .Height = { 0.42f, 0.11f }, .Radius = 0.00125f, .TipRatio = 0.72f, .TuftRadius = 0.040f, .InnerOpening = 1.0f, .OuterOpening = 13.0f, .Arch = { 9.0f, 9.0f }, .DeadShare = 0.06f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile { .RayCount = 0u, .SpikeletCount = 1u, .SpikeletLength = 0.0165f, .SpikeletWidth = 0.0040f, .BractCount = 0u, .RayPigment = DecodePigment(0x7A8A44u), .SpikeletPigment = DecodePigment(0x70402Au) }),
            .BloomShare = 0.78f, .SheathCount = 1u, .SheathPigment = DecodePigment(0x7A3A2Eu),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6E8C3Eu), .YoungLamina = DecodePigment(0x8AA64Cu), .Withered = DecodePigment(0xAC9254u), .Stem = DecodePigment(0x6E8C3Eu), .StemFoot = DecodePigment(0x7A4A34u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SOFTSTEM BULRUSH
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSoftstemBulrush()
{
    PlantSpecies Species {};
    Species.Token          = "softstem_bulrush";
    Species.VernacularName = "Softstem bulrush";
    Species.BotanicalName  = "Schoenoplectus tabernaemontani";
    Species.HabitSummary   = "Man-high, thumb-thick, blue-green culms standing in open water below loose nodding clusters of rusty spikelets";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.32f;
    Species.Stand          = { .ShootCount = { 11.0f, 2.0f }, .Radius = 0.58f, .Evenness = 0.8f };
    Species.ShootSequence  =
    {
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 5.0f, 2.0f }, .Height = { 1.62f, 0.34f }, .Radius = 0.0056f, .TipRatio = 0.26f, .TuftRadius = 0.055f, .InnerOpening = 1.0f, .OuterOpening = 11.0f, .Arch = { 13.0f, 12.0f }, .DeadShare = 0.08f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile
            {
                .RayCount = 9u, .RayLength = { 0.050f, 0.034f }, .RayRadius = 0.00055f, .RaySpread = 84.0f, .RaySag = 100.0f, .SecondaryCount = 3u, .SecondaryShare = 0.46f, .SecondaryStart = 0.92f, .SpikeletCount = 3u, .SpikeletLength = 0.0088f, .SpikeletWidth = 0.0038f,
                .BractCount = 1u, .BractLength = { 0.042f, 0.016f }, .BractWidth = 0.0036f, .BractSpread = 5.0f, .RayPigment = DecodePigment(0x8A8A4Cu), .SpikeletPigment = DecodePigment(0x9A5C36u), .BractPigment = DecodePigment(0x6A8450u),
            }),
            .BloomShare = 0.72f, .SheathCount = 2u, .SheathPigment = DecodePigment(0x7A6A3Eu),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5E7E50u), .YoungLamina = DecodePigment(0x7E9A5Eu), .Withered = DecodePigment(0xA88E56u), .Stem = DecodePigment(0x5E7E50u), .StemFoot = DecodePigment(0x8A8250u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.04f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PAPYRUS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulatePapyrus()
{
    PlantSpecies Species {};
    Species.Token          = "papyrus";
    Species.VernacularName = "Papyrus";
    Species.BotanicalName  = "Cyperus papyrus";
    Species.HabitSummary   = "Giant sedge of African swamps: bare three-edged culms carry round mops of more than a hundred drooping green threads";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.22f;
    Species.Stand          = { .ShootCount = { 5.0f, 1.0f }, .Radius = 0.42f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 4.0f, 1.4f }, .Height = { 2.10f, 0.48f }, .Radius = 0.0112f, .TipRatio = 0.46f, .EdgeCount = 3u, .EdgeRelief = 0.15f, .TuftRadius = 0.075f, .InnerOpening = 2.0f, .OuterOpening = 17.0f, .Arch = { 12.0f, 10.0f }, .DeadShare = 0.05f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile
            {
                .RayCount = 210u, .RayLength = { 0.255f, 0.050f }, .RayRadius = 0.00095f, .RaySpread = 116.0f, .RaySag = 66.0f, .SecondaryCount = 3u, .SecondaryShare = 0.30f, .SecondaryStart = 0.98f, .SpikeletCount = 1u, .SpikeletLength = 0.0080f, .SpikeletWidth = 0.0012f,
                .BractCount = 7u, .BractLength = { 0.085f, 0.025f }, .BractWidth = 0.0150f, .BractSpread = 62.0f, .RayPigment = DecodePigment(0x76A048u), .SpikeletPigment = DecodePigment(0x94924Au), .BractPigment = DecodePigment(0x8A8A4Au),
            }),
            .BloomShare = 0.94f, .SheathCount = 4u, .SheathPigment = DecodePigment(0x6E4A2Au),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6C9446u), .YoungLamina = DecodePigment(0x8CB058u), .Withered = DecodePigment(0xB09A5Cu), .Stem = DecodePigment(0x5C8640u), .StemFoot = DecodePigment(0x6E5A34u),
        .Variation = 0.10f, .WitheredShare = 0.03f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     WHITETOP SEDGE
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWhitetopSedge()
{
    PlantSpecies Species {};
    Species.Token          = "whitetop_sedge";
    Species.VernacularName = "Whitetop sedge";
    Species.BotanicalName  = "Rhynchospora colorata";
    Species.HabitSummary   = "Low savanna sedge whose long green-tipped bracts are bleached white at the foot, floating like stars above the grass";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 15.0f, 3.0f }, .Radius = 0.40f, .Evenness = 0.75f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.24f, .Width = 0.0026f, .FootWidth = 0.9f, .TipShape = 1.2f, .ArchAngle = { 52.0f, 26.0f }, .ArchOnset = 1.8f, .FoldAngle = 24.0f, .TwistAngle = 30.0f, .SegmentCount = 10u }),
            .LeafCount = { 12.0f, 3.0f }, .LeafScale = { 1.0f, 0.26f }, .YoungOpening = 6.0f, .OldOpening = 48.0f, .FootSpread = 0.012f,
        }),
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 3.0f, 1.4f }, .Height = { 0.36f, 0.09f }, .Radius = 0.00095f, .TipRatio = 0.62f, .EdgeCount = 3u, .EdgeRelief = 0.18f, .TuftRadius = 0.012f, .InnerOpening = 2.0f, .OuterOpening = 15.0f, .Arch = { 10.0f, 9.0f }, .DeadShare = 0.0f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile
            {
                .RayCount = 0u, .SpikeletCount = 9u, .SpikeletLength = 0.0072f, .SpikeletWidth = 0.0027f, .BractCount = 6u, .BractLength = { 0.074f, 0.034f }, .BractWidth = 0.0066f, .BractSpread = 82.0f, .BractPale = 0.46f,
                .RayPigment = DecodePigment(0x7A9A4Cu), .SpikeletPigment = DecodePigment(0xE6E0CCu), .BractPigment = DecodePigment(0x6C944Au), .PalePigment = DecodePigment(0xF4F4ECu),
            }),
            .BloomShare = 0.95f, .SheathCount = 0u,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6A9446u), .YoungLamina = DecodePigment(0x8EB058u), .Withered = DecodePigment(0xB29C5Eu), .Stem = DecodePigment(0x72984Au), .StemFoot = DecodePigment(0x7A5A3Au),
        .Variation = 0.12f, .WitheredShare = 0.06f, .TipWithering = 0.06f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     FRINGED SEDGE
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateFringedSedge()
{
    PlantSpecies Species {};
    Species.Token          = "fringed_sedge";
    Species.VernacularName = "Fringed sedge";
    Species.BotanicalName  = "Carex crinita";
    Species.HabitSummary   = "Lush arching clump by swamp streams with long, bristle-fringed spikes hanging like caterpillars from bowed stems";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.02f;
    Species.Stand          = { .ShootCount = { 2.0f, 0.5f }, .Radius = 0.30f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.82f, .Width = 0.0098f, .FootWidth = 0.75f, .WidestPosition = 0.30f, .TipShape = 1.25f, .ArchAngle = { 104.0f, 30.0f }, .ArchOnset = 1.9f, .FoldAngle = 20.0f, .TwistAngle = 55.0f, .BrokenShare = 0.05f, .SegmentCount = 22u }),
            .LeafCount = { 46.0f, 8.0f }, .LeafScale = { 1.0f, 0.24f }, .YoungOpening = 4.0f, .OldOpening = 46.0f, .FootSpread = 0.050f,
        }),
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 9.0f, 2.5f }, .Height = { 0.86f, 0.12f }, .Radius = 0.0019f, .TipRatio = 0.55f, .EdgeCount = 3u, .EdgeRelief = 0.20f, .TuftRadius = 0.050f, .InnerOpening = 7.0f, .OuterOpening = 28.0f, .Arch = { 58.0f, 18.0f }, .DeadShare = 0.0f,
            .Bloom = std::make_shared<SedgeSpikes>(SedgeSpikeProfile
            {
                .SpikeCount = 4u, .SpikeSpacing = 0.052f, .PeduncleLength = { 0.042f, 0.012f }, .SpikeLength = { 0.078f, 0.018f }, .SpikeRadius = 0.0016f, .SpikeSag = 170.0f, .SacCount = 135u, .SacLength = 0.0035f, .SacWidth = 0.0018f, .SacSpread = 38.0f, .AwnLength = 0.0056f,
                .MaleCount = 2u, .MaleLength = 0.046f, .MaleRadius = 0.0014f, .BractLength = 0.23f, .BractWidth = 0.0056f,
                .SacPigment = DecodePigment(0x93A652u), .AwnPigment = DecodePigment(0xC0A868u), .MalePigment = DecodePigment(0x9C7644u), .BractPigment = DecodePigment(0x648C3Eu),
            }),
            .BloomShare = 0.92f, .SheathCount = 1u, .SheathPigment = DecodePigment(0x6E4A2Eu),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5C883Au), .YoungLamina = DecodePigment(0x86AA4Eu), .Withered = DecodePigment(0xA8905Au), .Stem = DecodePigment(0x6A9042u), .StemFoot = DecodePigment(0x6E4A2Eu),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   BOTTLEBRUSH SEDGE
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBottlebrushSedge()
{
    PlantSpecies Species {};
    Species.Token          = "bottlebrush_sedge";
    Species.VernacularName = "Bristly sedge";
    Species.BotanicalName  = "Carex comosa";
    Species.HabitSummary   = "Robust yellow-green sedge with spreading, bristling fruit brushes below one tan male spike and leaves that overtop the flowers";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.06f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.32f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.92f, .Width = 0.0125f, .FootWidth = 0.80f, .WidestPosition = 0.28f, .TipShape = 1.20f, .ArchAngle = { 70.0f, 28.0f }, .ArchOnset = 2.3f, .FoldAngle = 26.0f, .TwistAngle = 40.0f, .SegmentCount = 20u }),
            .LeafCount = { 26.0f, 5.0f }, .LeafScale = { 1.0f, 0.22f }, .YoungOpening = 4.0f, .OldOpening = 40.0f, .FootSpread = 0.038f,
        }),
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 5.0f, 1.6f }, .Height = { 0.74f, 0.10f }, .Radius = 0.0026f, .TipRatio = 0.62f, .EdgeCount = 3u, .EdgeRelief = 0.24f, .TuftRadius = 0.034f, .InnerOpening = 3.0f, .OuterOpening = 20.0f, .Arch = { 17.0f, 11.0f }, .DeadShare = 0.0f,
            .Bloom = std::make_shared<SedgeSpikes>(SedgeSpikeProfile
            {
                .SpikeCount = 4u, .SpikeSpacing = 0.030f, .PeduncleLength = { 0.018f, 0.008f }, .SpikeLength = { 0.053f, 0.010f }, .SpikeRadius = 0.0018f, .SpikeSag = 66.0f, .SacCount = 185u, .SacLength = 0.0070f, .SacWidth = 0.0016f, .SacSpread = 82.0f, .AwnLength = 0.0030f,
                .MaleCount = 1u, .MaleLength = 0.052f, .MaleRadius = 0.0018f, .BractLength = 0.44f, .BractWidth = 0.0088f,
                .SacPigment = DecodePigment(0xA6B452u), .AwnPigment = DecodePigment(0xBCC468u), .MalePigment = DecodePigment(0xBE9E62u), .BractPigment = DecodePigment(0x7A9C42u),
            }),
            .BloomShare = 0.92f, .SheathCount = 1u, .SheathPigment = DecodePigment(0x9A8450u),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x749840u), .YoungLamina = DecodePigment(0x98B656u), .Withered = DecodePigment(0xB09A5Cu), .Stem = DecodePigment(0x7A9C42u), .StemFoot = DecodePigment(0x9A8450u),
        .Variation = 0.11f, .WitheredShare = 0.05f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       WOOLGRASS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateWoolgrass()
{
    PlantSpecies Species {};
    Species.Token          = "woolgrass";
    Species.VernacularName = "Woolgrass";
    Species.BotanicalName  = "Scirpus cyperinus";
    Species.HabitSummary   = "Tall marsh sedge crowned by wide, nodding umbels of rust-brown spikelets wrapped in curly wool";
    Species.Assemblage     = "Sedges and rushes";
    Species.WaterDepth     = 0.04f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.34f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.80f, .Width = 0.0068f, .FootWidth = 0.80f, .WidestPosition = 0.28f, .TipShape = 1.3f, .ArchAngle = { 96.0f, 34.0f }, .ArchOnset = 1.8f, .FoldAngle = 24.0f, .TwistAngle = 60.0f, .BrokenShare = 0.10f, .SegmentCount = 20u }),
            .LeafCount = { 44.0f, 8.0f }, .LeafScale = { 1.0f, 0.24f }, .YoungOpening = 5.0f, .OldOpening = 56.0f, .FootSpread = 0.045f,
        }),
        std::make_shared<RushTuftGrowth>(RushTuftProfile
        {
            .StemCount = { 5.0f, 1.6f }, .Height = { 1.26f, 0.16f }, .Radius = 0.0031f, .TipRatio = 0.55f, .EdgeCount = 3u, .EdgeRelief = 0.07f, .TuftRadius = 0.036f, .InnerOpening = 2.0f, .OuterOpening = 14.0f, .Arch = { 22.0f, 12.0f }, .DeadShare = 0.0f,
            .Bloom = std::make_shared<UmbelBloom>(UmbelProfile
            {
                .RayCount = 24u, .RayLength = { 0.135f, 0.060f }, .RayRadius = 0.00070f, .RaySpread = 66.0f, .RaySag = 122.0f, .SecondaryCount = 4u, .SecondaryShare = 0.46f, .SecondaryStart = 0.90f, .SpikeletCount = 6u, .SpikeletLength = 0.0070f, .SpikeletWidth = 0.0044f,
                .WoolCount = 11u, .WoolLength = 0.0098f, .BractCount = 4u, .BractLength = { 0.20f, 0.07f }, .BractWidth = 0.0066f, .BractSpread = 58.0f, .RayPigment = DecodePigment(0x8A7A46u), .SpikeletPigment = DecodePigment(0x7E5636u), .WoolPigment = DecodePigment(0xBE9464u),
                .BractPigment = DecodePigment(0x6A8C40u),
            }),
            .BloomShare = 0.95f, .SheathCount = 1u, .SheathPigment = DecodePigment(0x7A5A34u),
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x62883Cu), .YoungLamina = DecodePigment(0x8AAA4Eu), .Withered = DecodePigment(0xAE9258u), .Stem = DecodePigment(0x6A8A40u), .StemFoot = DecodePigment(0x7A5A34u),
        .Variation = 0.12f, .WitheredShare = 0.08f, .TipWithering = 0.08f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   NARROWLEAF CATTAIL
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateNarrowleafCattail()
{
    PlantSpecies Species {};
    Species.Token          = "narrowleaf_cattail";
    Species.VernacularName = "Narrowleaf cattail";
    Species.BotanicalName  = "Typha angustifolia";
    Species.HabitSummary   = "Slimmer cattail with deep green, half-round leaves and a hand's breadth of bare stem between the brown spike and the pollen spike";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.32f;
    Species.Stand          = { .ShootCount = { 15.0f, 3.0f }, .Radius = 0.58f, .Evenness = 0.8f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 1.92f, .Width = 0.0088f, .FootWidth = 1.15f, .WidestPosition = 0.10f, .TipShape = 0.70f, .ArchAngle = { 30.0f, 22.0f }, .ArchOnset = 3.2f, .FoldAngle = 30.0f, .TwistAngle = 120.0f, .BrokenShare = 0.05f, .SegmentCount = 26u }),
            .LeafCount = { 11.0f, 2.0f }, .LeafScale = { 1.0f, 0.16f }, .Arrangement = RosetteArrangement::Fan, .YoungOpening = 1.0f, .OldOpening = 9.0f, .FootSpread = 0.020f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<VelvetSpike>(VelvetProfile
            {
                .Length = 0.165f, .Radius = 0.0082f, .MaleLength = 0.150f, .MaleRadius = 0.0044f, .BareGap = 0.052f, .Fuzz = 0.05f, .FluffShare = 0.10f, .Pigment = DecodePigment(0x6A4024u), .MalePigment = DecodePigment(0xAE8A4Cu), .FluffPigment = DecodePigment(0xD8C8A4u),
            }),
            .Count = { 1.0f, 0.0f }, .Share = 0.55f, .Height = { 1.46f, 0.16f }, .Radius = 0.0040f, .LeanAngle = { 2.0f, 3.0f }, .NodAngle = { 3.0f, 3.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4E7638u), .YoungLamina = DecodePigment(0x769A48u), .Withered = DecodePigment(0xA88C54u), .Stem = DecodePigment(0x627F3Eu), .StemFoot = DecodePigment(0x9A9660u),
        .Variation = 0.12f, .WitheredShare = 0.06f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   AMERICAN BURR-REED
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBurreed()
{
    PlantSpecies Species {};
    Species.Token          = "american_burreed";
    Species.VernacularName = "American burr-reed";
    Species.BotanicalName  = "Sparganium americanum";
    Species.HabitSummary   = "Soft, keeled green straps around a zigzag stem of spiny green balls topped by cream pollen heads";
    Species.Assemblage     = "Reeds and sedges";
    Species.WaterDepth     = 0.16f;
    Species.Stand          = { .ShootCount = { 9.0f, 2.0f }, .Radius = 0.42f, .Evenness = 0.85f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<RibbonLamina>(RibbonProfile { .Length = 0.78f, .Width = 0.0135f, .FootWidth = 1.10f, .WidestPosition = 0.12f, .TipShape = 0.75f, .ArchAngle = { 42.0f, 28.0f }, .ArchOnset = 2.4f, .FoldAngle = 28.0f, .TwistAngle = 70.0f, .BrokenShare = 0.08f, .SegmentCount = 18u }),
            .LeafCount = { 9.0f, 2.0f }, .LeafScale = { 1.0f, 0.20f }, .Arrangement = RosetteArrangement::Fan, .YoungOpening = 2.0f, .OldOpening = 26.0f, .FootSpread = 0.018f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BurrSpike>(BurrProfile
            {
                .FemaleCount = 4u, .FemaleRadius = 0.0122f, .MaleCount = 6u, .MaleRadius = 0.0062f, .HeadSpacing = 0.036f, .AcheneCount = 88u, .AxisRadius = 0.0025f,
                .FemalePigment = DecodePigment(0x86A44Eu), .BeakPigment = DecodePigment(0xB4C07Cu), .MalePigment = DecodePigment(0xEAE4CCu), .AxisPigment = DecodePigment(0x7C9C4Au),
            }),
            .Count = { 1.0f, 0.0f }, .Share = 0.66f, .Height = { 0.36f, 0.07f }, .Radius = 0.0030f, .LeanAngle = { 6.0f, 6.0f }, .NodAngle = { 5.0f, 5.0f }, .UprightShare = 0.5f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6A9644u), .YoungLamina = DecodePigment(0x90B458u), .Withered = DecodePigment(0xAA965Au), .Stem = DecodePigment(0x7C9C4Au), .StemFoot = DecodePigment(0xA0A468u),
        .Variation = 0.11f, .WitheredShare = 0.05f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SACRED LOTUS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSacredLotus()
{
    PlantSpecies Species {};
    Species.Token          = "sacred_lotus";
    Species.VernacularName = "Sacred lotus";
    Species.BotanicalName  = "Nelumbo nucifera";
    Species.HabitSummary   = "Blue-green, water-shedding shields held high on prickly stalks around large pink flowers and flat-topped pods";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.55f;
    Species.Stand          = { .ShootCount = { 8.0f, 1.5f }, .Radius = 1.10f, .Evenness = 0.9f };
    const auto Shield = [](float Length, GrowthInterval Cup, float Undulation)
    {
        return std::make_shared<PolarLamina>(PolarProfile
        {
            .Length = Length, .Outline = { { 0.0f, 0.93f }, { 25.0f, 1.0f }, { 65.0f, 1.03f }, { 110.0f, 1.02f }, { 152.0f, 1.0f }, { 180.0f, 0.94f } }, .ShieldEnabled = true, .RingCount = 11u, .Refinement = 6u, .Cup = Cup, .Droop = { 0.04f, 0.10f },
            .Undulation = Undulation, .WaveCount = 5.0f, .VeinCount = 21u, .VeinRelief = 0.012f, .VeinTint = { 1.34f, 1.26f, 1.16f }, .RimTint = { 1.10f, 1.04f, 0.90f },
        });
    };
    const auto Tepal = [](uint32_t Count, float Length, float Width, float Opening, uint32_t Outer, uint32_t Inner)
    {
        return PetalWhorl { .Count = Count, .Length = Length, .Width = Width, .OpeningAngle = Opening, .CurlAngle = -34.0f, .Cup = 0.46f, .WidestPosition = 0.56f, .TipShape = 0.92f, .Pigment = DecodePigment(Outer), .FootPigment = DecodePigment(Inner) };
    };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = Shield(0.255f, { 0.13f, 0.09f }, 0.040f), .LeafCount = { 3.0f, 0.8f }, .LeafScale = { 1.0f, 0.22f }, .YoungOpening = 4.0f, .OldOpening = 17.0f, .FootSpread = 0.05f, .PetioleLength = { 0.92f, 0.32f }, .PetioleRadius = 0.0062f, .PetioleArch = 12.0f,
            .LevelShare = 0.86f,
        }),
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = Shield(0.165f, { 0.01f, 0.02f }, 0.014f), .LeafCount = { 1.4f, 0.8f }, .LeafScale = { 1.0f, 0.2f }, .FootSpread = 0.04f, .PetioleRadius = 0.0036f, .FloatingShare = 1.0f, .FloatingReach = { 0.45f, 0.30f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls = { Tepal(5u, 0.088f, 0.048f, 84.0f, 0xE27CA2u, 0xF2D8D4u), Tepal(7u, 0.098f, 0.050f, 66.0f, 0xE890B0u, 0xF6E6DEu), Tepal(7u, 0.094f, 0.045f, 46.0f, 0xEC9EBAu, 0xF8ECE2u), Tepal(5u, 0.080f, 0.036f, 28.0f, 0xF0AEC4u, 0xFAF0E4u) },
                .Openness = { 0.80f, 0.42f }, .DiscRadius = 0.0170f, .DiscHeight = 0.026f, .DiscFoot = 0.46f, .DiscPigment = DecodePigment(0xCEC45Au), .StamenCount = 170u, .StamenLength = 0.026f, .StamenPigment = DecodePigment(0xEEC03Au),
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.52f, .Height = { 1.12f, 0.20f }, .Radius = 0.0054f, .LeanAngle = { 6.0f, 6.0f }, .UprightShare = 0.7f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile { .Whorls = {}, .DiscRadius = 0.043f, .DiscHeight = 0.062f, .DiscFoot = 0.30f, .DiscPigment = DecodePigment(0x7C9250u) }),
            .Count = { 1.0f, 0.0f }, .Share = 0.24f, .Height = { 1.02f, 0.18f }, .Radius = 0.0052f, .LeanAngle = { 8.0f, 6.0f }, .NodAngle = { 26.0f, 20.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x5A8A62u), .YoungLamina = DecodePigment(0x7EA874u), .Withered = DecodePigment(0xA88C48u), .Stem = DecodePigment(0x6C8E56u), .StemFoot = DecodePigment(0x5E5236u),
        .Variation = 0.09f, .WitheredShare = 0.04f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        VICTORIA
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateVictoria()
{
    PlantSpecies Species {};
    Species.Token          = "victoria_water_lily";
    Species.VernacularName = "Giant water lily";
    Species.BotanicalName  = "Victoria amazonica";
    Species.HabitSummary   = "Quilted floating trays more than a metre across with upright red rims, around fragrant night flowers";
    Species.Assemblage     = "Floating leaves";
    Species.WaterDepth     = 0.80f;
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.3f, .Evenness = 1.0f };
    const auto Petal = [](uint32_t Count, float Length, float Width, float Opening, uint32_t Outer, uint32_t Inner)
    {
        return PetalWhorl { .Count = Count, .Length = Length, .Width = Width, .OpeningAngle = Opening, .CurlAngle = -26.0f, .Cup = 0.34f, .WidestPosition = 0.55f, .TipShape = 0.70f, .Pigment = DecodePigment(Outer), .FootPigment = DecodePigment(Inner) };
    };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            // 📝 The rim is a vertical wall; two notches let rain drain from the tray
            .Lamina = std::make_shared<PolarLamina>(PolarProfile
            {
                .Length = 0.60f, .Outline = { { 0.0f, 0.955f }, { 5.0f, 0.995f }, { 40.0f, 1.0f }, { 90.0f, 1.0f }, { 140.0f, 1.0f }, { 175.0f, 0.995f }, { 180.0f, 0.955f } }, .ShieldEnabled = true, .RingCount = 24u, .Refinement = 9u, .Cup = { 0.0f, 0.004f },
                .RimCurl = 0.125f, .RimStart = 0.945f, .RimUpright = 0.90f, .Quilting = 0.0085f, .Undulation = 0.004f, .WaveCount = 7.0f, .VeinCount = 26u, .VeinRelief = 0.0045f, .VeinTint = { 1.16f, 1.12f, 1.02f }, .RimTint = { 1.28f, 0.66f, 0.62f },
            }),
            .LeafCount = { 6.0f, 1.0f }, .LeafScale = { 0.96f, 0.26f }, .FootSpread = 0.05f, .PetioleRadius = 0.0115f, .FloatingShare = 1.0f, .FloatingReach = { 1.15f, 0.55f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls = { Petal(4u, 0.130f, 0.075f, 92.0f, 0x7E5A4Au, 0x6A6A40u), Petal(13u, 0.140f, 0.054f, 78.0f, 0xF4F0ECu, 0xF2DCDCu), Petal(13u, 0.130f, 0.048f, 62.0f, 0xF8F4F0u, 0xF0CCD2u), Petal(12u, 0.112f, 0.040f, 44.0f, 0xF8F0F0u, 0xE8B0BEu), Petal(10u, 0.088f, 0.030f, 26.0f, 0xF4DCE0u, 0xDC8EA4u) },
                .Openness = { 0.92f, 0.12f }, .DiscRadius = 0.020f, .DiscHeight = 0.018f, .DiscPigment = DecodePigment(0xC27A8Au), .StamenCount = 120u, .StamenLength = 0.034f, .StamenPigment = DecodePigment(0xE6B0B0u),
            }),
            .Count = { 1.4f, 0.6f }, .Share = 0.95f, .Radius = 0.0090f, .FloatingEnabled = true,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x6A9844u), .YoungLamina = DecodePigment(0x8A9A4Cu), .Withered = DecodePigment(0x9A8440u), .Stem = DecodePigment(0x7A5A3Eu), .StemFoot = DecodePigment(0x4E3A2Au),
        .Variation = 0.08f, .WitheredShare = 0.02f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      GOLDEN CLUB
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateGoldenClub()
{
    PlantSpecies Species {};
    Species.Token          = "golden_club";
    Species.VernacularName = "Golden club";
    Species.BotanicalName  = "Orontium aquaticum";
    Species.HabitSummary   = "Velvety blue-green blades that never get wet, and naked golden clubs on arching snow-white stalks";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.10f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.8f }, .Radius = 0.26f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<BladeLamina>(BladeProfile
            {
                .Length = 0.215f, .Tissue = { .Width = 0.40f, .WidestPosition = 0.46f, .FootWidth = 0.26f, .TipShape = 2.1f, .TipPoint = 0.80f, .Sickle = 0.0f, .Fold = 13.0f, .Convexity = 0.05f, .Droop = 0.24f, .VeinPairs = 11u, .VeinRelief = 0.022f, .VeinSlant = 0.42f, .Undulation = 0.07f,
                                              .WaveCount = 1.6f, .VeinTint = { 1.24f, 1.20f, 1.10f } },
            }),
            .LeafCount = { 10.0f, 2.0f }, .LeafScale = { 1.0f, 0.22f }, .YoungOpening = 12.0f, .OldOpening = 58.0f, .FootSpread = 0.022f, .PetioleLength = { 0.105f, 0.04f }, .PetioleRadius = 0.0044f, .PetioleArch = 16.0f, .LevelShare = 0.24f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.054f, .SpadixRadius = 0.0046f, .FloretCount = 210u, .CollarLength = 0.085f, .CollarRadius = 0.0048f, .SpadixPigment = DecodePigment(0xE8B41Eu), .CollarPigment = DecodePigment(0xF0EEE4u),
            }),
            .Count = { 3.6f, 1.2f }, .Share = 0.95f, .Height = { 0.165f, 0.05f }, .Radius = 0.0045f, .LeanAngle = { 30.0f, 15.0f }, .NodAngle = { -20.0f, 14.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x55805Au), .YoungLamina = DecodePigment(0x76A068u), .Withered = DecodePigment(0x9A8A4Cu), .Stem = DecodePigment(0x7C8A5Cu), .StemFoot = DecodePigment(0x7A4A3Eu),
        .Variation = 0.09f, .WitheredShare = 0.04f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SWAMP LANTERN
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSwampLantern()
{
    PlantSpecies Species {};
    Species.Token          = "swamp_lantern";
    Species.VernacularName = "Swamp lantern";
    Species.BotanicalName  = "Lysichiton americanus";
    Species.HabitSummary   = "Skunk cabbage of Pacific redwood swamps: glowing yellow hoods between enormous paddle leaves in black mud";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.03f;
    Species.Stand          = { .ShootCount = { 3.0f, 0.6f }, .Radius = 0.42f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<BladeLamina>(BladeProfile
            {
                .Length = 0.44f, .Tissue = { .Width = 0.38f, .WidestPosition = 0.52f, .FootWidth = 0.18f, .TipShape = 2.3f, .TipPoint = 0.72f, .Sickle = 0.02f, .Fold = 15.0f, .Convexity = 0.08f, .Droop = 0.32f, .VeinPairs = 15u, .VeinRelief = 0.045f, .VeinSlant = 0.22f, .Undulation = 0.11f,
                                             .WaveCount = 3.2f, .VeinTint = { 1.40f, 1.32f, 1.14f } },
            }),
            .LeafCount = { 7.0f, 1.6f }, .LeafScale = { 1.0f, 0.28f }, .YoungOpening = 10.0f, .OldOpening = 58.0f, .FootSpread = 0.030f, .PetioleLength = { 0.085f, 0.03f }, .PetioleRadius = 0.0125f, .PetioleArch = 10.0f, .LevelShare = 0.12f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.086f, .SpadixRadius = 0.0105f, .FloretCount = 330u, .CollarLength = 0.030f, .CollarRadius = 0.0075f, .SpatheLength = 0.182f, .SpatheWidth = 0.092f, .SpatheRecline = 15.0f,
                .SpadixPigment = DecodePigment(0xB4BC4Cu), .CollarPigment = DecodePigment(0xC0CC80u), .SpathePigment = DecodePigment(0xF0D024u),
            }),
            .Count = { 2.8f, 0.9f }, .Share = 0.98f, .Height = { 0.215f, 0.06f }, .Radius = 0.0078f, .LeanAngle = { 15.0f, 9.0f }, .NodAngle = { -3.0f, 5.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x64963Eu), .YoungLamina = DecodePigment(0x8CB452u), .Withered = DecodePigment(0x9C8E44u), .Stem = DecodePigment(0x9CB468u), .StemFoot = DecodePigment(0xC4CC98u),
        .Variation = 0.09f, .WitheredShare = 0.03f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  YELLOW PITCHER PLANT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateYellowPitcher()
{
    PlantSpecies Species {};
    Species.Token          = "yellow_pitcher_plant";
    Species.VernacularName = "Yellow pitcher plant";
    Species.BotanicalName  = "Sarracenia flava";
    Species.HabitSummary   = "Carnivore of wet savannas: tall yellow-green trumpets with red-veined throats and ruffled lids, beside nodding umbrella flowers";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 4.0f, 1.0f }, .Radius = 0.26f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<RosetteGrowth>(RosetteProfile
        {
            .Lamina = std::make_shared<PitcherLamina>(PitcherProfile { .Height = 0.56f, .VeinPigment = DecodePigment(0x7A2024u) }),
            .LeafCount = { 6.0f, 1.6f }, .LeafScale = { 1.0f, 0.24f }, .YoungOpening = 2.0f, .OldOpening = 15.0f, .FootSpread = 0.045f,
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<WhorledBloom>(BloomProfile
            {
                .Whorls = { { .Count = 5u, .Length = 0.036f, .Width = 0.026f, .OpeningAngle = 74.0f, .CurlAngle = -20.0f, .Cup = 0.25f, .WidestPosition = 0.55f, .TipShape = 0.62f, .Pigment = DecodePigment(0xC8C850u), .FootPigment = DecodePigment(0x9AAA4Cu) },
                            { .Count = 5u, .Length = 0.062f, .Width = 0.026f, .OpeningAngle = 40.0f, .CurlAngle = -38.0f, .Cup = 0.30f, .WidestPosition = 0.72f, .TipShape = 0.55f, .Pigment = DecodePigment(0xF2DC2Eu), .FootPigment = DecodePigment(0xD8C83Cu) } },
                .Openness = { 0.92f, 0.12f }, .DiscRadius = 0.020f, .DiscHeight = 0.030f, .DiscFoot = 0.22f, .DiscPigment = DecodePigment(0xB4C05Au), .StamenCount = 40u, .StamenLength = 0.010f, .StamenPigment = DecodePigment(0xE0CC50u),
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.60f, .Height = { 0.46f, 0.06f }, .Radius = 0.0027f, .LeanAngle = { 7.0f, 6.0f }, .NodAngle = { 166.0f, 12.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0xA6B044u), .YoungLamina = DecodePigment(0xBCC458u), .Withered = DecodePigment(0x9A7440u), .Stem = DecodePigment(0x9AAA4Cu), .StemFoot = DecodePigment(0x8A4A3Cu),
        .Variation = 0.10f, .WitheredShare = 0.05f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    CARDINAL FLOWER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCardinalFlower()
{
    PlantSpecies Species {};
    Species.Token          = "cardinal_flower";
    Species.VernacularName = "Cardinal flower";
    Species.BotanicalName  = "Lobelia cardinalis";
    Species.HabitSummary   = "Slender leafy wands along shaded swamp streams, ending in racemes of pure scarlet two-lipped flowers";
    Species.Assemblage     = "Marsh herbs";
    Species.WaterDepth     = 0.0f;
    Species.Stand          = { .ShootCount = { 7.0f, 1.5f }, .Radius = 0.26f, .Evenness = 1.0f };
    Species.ShootSequence  =
    {
        std::make_shared<CulmGrowth>(CulmProfile
        {
            .Height = { 0.62f, 0.10f }, .FootRadius = 0.0036f, .TipRadius = 0.0022f, .JointCount = 25u, .JointSwelling = 0.06f, .LeanAngle = { 4.0f, 4.0f }, .NodAngle = { 5.0f, 5.0f },
            .Lamina = std::make_shared<BladeLamina>(BladeProfile
            {
                .Length = 0.118f, .Tissue = { .Width = 0.27f, .WidestPosition = 0.38f, .FootWidth = 0.22f, .TipShape = 1.7f, .TipPoint = 0.94f, .Sickle = 0.02f, .Fold = 10.0f, .Convexity = 0.10f, .Droop = 0.26f, .VeinPairs = 11u, .VeinRelief = 0.07f, .VeinSlant = 0.16f, .CutDepth = 0.10f,
                                              .CutLean = 0.7f, .Undulation = 0.06f, .WaveCount = 2.4f, .VeinTint = { 1.30f, 1.26f, 1.14f } },
            }),
            .LeavesPerJoint = 1u, .RankedEnabled = false, .LeafStart = 0.03f, .LeafFinish = 0.98f, .LeafOpening = 58.0f, .LeafFootScale = 1.10f, .LeafTipScale = 0.42f, .PetioleLength = 0.008f,
            .Bloom = std::make_shared<LippedSpike>(LippedProfile { .Length = 0.235f, .FlowerCount = 30u, .Pigment = DecodePigment(0xC4122Au), .ColumnPigment = DecodePigment(0x8A8A98u), .AxisPigment = DecodePigment(0x5E7A3Eu) }),
            .BloomShare = 0.92f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodePigment(0x4E7A3Au), .YoungLamina = DecodePigment(0x769A4Cu), .Withered = DecodePigment(0x9A8444u), .Stem = DecodePigment(0x6A7A42u), .StemFoot = DecodePigment(0x6A3E34u),
        .Variation = 0.11f, .WitheredShare = 0.04f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterWetlandLibrary(PlantSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateSoftRush());
    Registry.RegisterSpecies(FormulateSpikerush());
    Registry.RegisterSpecies(FormulateSoftstemBulrush());
    Registry.RegisterSpecies(FormulatePapyrus());
    Registry.RegisterSpecies(FormulateWhitetopSedge());
    Registry.RegisterSpecies(FormulateFringedSedge());
    Registry.RegisterSpecies(FormulateBottlebrushSedge());
    Registry.RegisterSpecies(FormulateWoolgrass());
    Registry.RegisterSpecies(FormulateNarrowleafCattail());
    Registry.RegisterSpecies(FormulateBurreed());
    Registry.RegisterSpecies(FormulateSacredLotus());
    Registry.RegisterSpecies(FormulateVictoria());
    Registry.RegisterSpecies(FormulateGoldenClub());
    Registry.RegisterSpecies(FormulateSwampLantern());
    Registry.RegisterSpecies(FormulateYellowPitcher());
    Registry.RegisterSpecies(FormulateCardinalFlower());
}

} // namespace Frontier::GeometrySpace::Herbaceous
