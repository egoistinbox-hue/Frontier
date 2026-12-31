/*============================================================================================================================================
                                                            SWAMPTREELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Species definitions. Each one only lists rules, blueprints and proportions; no species-specific code exists anywhere else

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/SwampTreeLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/CompoundLeafBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/ConiferBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/CrownGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/FruitBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LeafBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PalmGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/RootGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/SurfaceRelief.h"

#include <memory>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Flutes shared by living cypress and its snag
[[nodiscard]] ButtressProfile FormulateCypressButtress() noexcept
{
    return { .FlareRadius = 0.78f, .FlareHeight = 1.45f, .FlareShape = 1.10f, .ValleyDepth = 0.66f, .FluteClimb = 3.8f, .FluteDepth = 0.17f, .Twist = 0.07f };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      BALD CYPRESS
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateBaldCypress()
{
    TreeSpecies Species {};
    Species.Token          = "bald_cypress";
    Species.VernacularName = "Bald cypress";
    Species.BotanicalName  = "Taxodium distichum";
    Species.HabitSummary   = "Fluted buttress and breathing knees below a flat, feathery, storm-worn crown";
    Species.Assemblage     = "Conifers";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 4.5f, 0.7f }, .BasalFraction = 0.45f, .WidestFraction = 0.64f, .LowerReach = 0.55f, .UpperExponent = 3.8f, .Irregularity = 0.44f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.46f, 0.26f }, .DistalCrowding = 0.60f, .DistalBare = 0.01f, .ProximalAngle = { 88.0f, 12.0f }, .DistalAngle = { 62.0f, 15.0f },
            .MinimumLength = 0.50f, .MaximumLength = 7.0f, .EpitonyBias = 0.0f, .AbortShare = 0.12f, .SnappedShare = 0.05f, .StepLength = 0.16f,
            .Tropism = { .Sinuosity = 30.0f, .Wavelength = 1.3f, .CrookDensity = 0.35f, .CrookAngle = 30.0f, .ProximalLift = 5.0f, .MedialLift = -4.0f, .DistalLift = 3.0f,
                         .Plagiotropism = 0.30f, .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.55f },
        },
        {
            .Spacing = { 0.23f, 0.09f }, .ProximalBare = 0.16f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 62.0f, 12.0f }, .DistalAngle = { 42.0f, 10.0f },
            .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.62f, .MinimumLength = 0.28f, .MaximumLength = 2.4f, .EpitonyBias = 0.4f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 42.0f, .Wavelength = 0.7f, .CrookDensity = 0.5f, .CrookAngle = 26.0f, .ProximalLift = -4.0f, .MedialLift = -8.0f, .DistalLift = 4.0f,
                         .Plagiotropism = 0.60f, .CrowdingAvoidance = 22.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.118f, 0.045f }, .ProximalBare = 0.10f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 56.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f },
            .LengthRatio = { 0.36f, 0.12f }, .MinimumLength = 0.14f, .MaximumLength = 0.55f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 50.0f, .Wavelength = 0.35f, .ProximalLift = -10.0f, .MedialLift = -18.0f, .DistalLift = -8.0f, .Plagiotropism = 0.5f, .CrowdingAvoidance = 0.0f },
        },
    };

    // 📝 Second crown rule: lower boughs that died in the shade and broke off long ago
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.17f, .UpperFraction = 0.47f };
    Stubs.Tiers =
    {
        {
            .Spacing = { 1.5f, 0.9f }, .ProximalAngle = { 84.0f, 12.0f }, .DistalAngle = { 74.0f, 12.0f }, .AbsoluteLength = { 1.2f, 0.7f }, .MinimumLength = 0.30f, .MaximumLength = 2.2f,
            .SnappedShare = 1.0f, .SnappedRetention = { 0.36f, 0.22f }, .StepLength = 0.08f,
            .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.6f, .MedialLift = -10.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 21.5f, 3.0f }, .Radius = { 0.50f, 0.08f }, .LeanAngle = { 1.5f, 1.8f }, .ForkFraction = { 0.87f, 0.06f }, .LeaderDeflection = { 26.0f, 18.0f },
            .Tropism = { .Sinuosity = 2.8f, .Wavelength = 4.5f, .CrookDensity = 0.05f, .CrookAngle = 9.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 8.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 1.9f, 0.9f }, .RadiusRatio = { 0.40f, 0.10f }, .Emergence = 0.36f, .DescentLength = 1.15f, .ExposedShare = 0.50f, .Undulation = 0.06f, .Meander = 24.0f,
            .SectionAspect = 1.55f, .ForkShare = 0.65f, .ForkLevels = 2u,
        }),
        std::make_shared<PneumatophoreGrowth>(PneumatophoreProfile { .Count = { 17.0f, 7.0f }, .Distance = { 2.9f, 1.7f }, .Height = { 0.52f, 0.42f }, .Stoutness = 0.17f, .TwinShare = 0.38f }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(FormulateCypressButtress()),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.045f, .Frequency = 1.4f, .BurlHeight = 0.12f, .BurlShare = 0.12f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.013f, .Frequency = 12.0f, .Elongation = 9.0f, .CrackWidth = 0.20f, .FullRadius = 0.26f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<NeedleSpray>(NeedleSprayProfile { .Length = 0.150f, .BranchletPairs = 0u, .NeedleSpacing = 0.0034f, .NeedleLength = 0.0190f, .NeedleWidth = 0.0017f, .NeedleAngle = 60.0f, .IncrementCount = 1u, .IncrementWaist = 0.40f, .RankLift = 8.0f, .Keel = 0.12f,
                                                                       .CurlAngle = { 30.0f, 24.0f }, .ShootRadius = 0.0006f, .CrownStride = 2.5f, .ShootTint = { 1.05f, 0.95f, 0.62f } }),
        .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 9.5f, 2.2f }, .ReferenceLength = 0.30f,
        .BareFraction = 0.08f, .TipCrowding = 0.05f, .InsertionAngle = { 50.0f, 14.0f }, .Scale = { 1.55f, 0.28f }, .LightOrientation = 0.72f, .HangAngle = 18.0f, .ShadeTolerance = 0.05f,
        .SunPigment = DecodePigment(0x6E8E3Eu), .ShadePigment = DecodePigment(0x3F602Cu), .YoungPigment = DecodePigment(0x98B254u), .SenescentPigment = DecodePigment(0xA85C28u),
        .SenescentShare = 0.03f, .PigmentVariation = 0.16f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<ScaledCone>(ConeProfile
        {
            .Length = 0.0265f, .Width = 0.0260f, .ScaleCount = 16u, .Gape = 0.10f, .Furrow = 0.18f, .StalkLength = { 0.007f, 0.003f }, .StalkRadius = 0.0013f, .ClusterCount = { 1.5f, 0.8f }, .RipeShare = 0.40f,
            .Pigment = DecodePigment(0x7E9A5Cu), .RipePigment = DecodePigment(0x8A6A42u), .SeamPigment = DecodePigment(0x4A4228u), .StalkPigment = DecodePigment(0x6A5A3Au),
        }),
        .TwigShare = 0.10f, .InsertionAngle = { 60.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x9A8A7Au), .FurrowPigment = DecodePigment(0x5A4234u), .TwigPigment = DecodePigment(0x7A5E46u), .StainPigment = DecodePigment(0x4A4034u),
        .LichenPigment = DecodePigment(0xA2A892u), .SapwoodPigment = DecodePigment(0xC4B6A0u), .StainElevation = 0.95f, .LichenCoverage = 0.20f,
    };
    Species.Refinement = { .Basal = 1.7f, .Elevation = 2.6f };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0026f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.34f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      WATER TUPELO
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateWaterTupelo()
{
    TreeSpecies Species {};
    Species.Token          = "water_tupelo";
    Species.VernacularName = "Water tupelo";
    Species.BotanicalName  = "Nyssa aquatica";
    Species.HabitSummary   = "Swollen bottle foot narrowing into a clean bole; ascending crown of broad glossy leaves";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 4.3f, 0.6f }, .BasalFraction = 0.50f, .WidestFraction = 0.48f, .LowerReach = 0.58f, .UpperExponent = 2.1f, .Irregularity = 0.38f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.42f, 0.19f }, .DistalCrowding = 0.70f, .DistalBare = 0.01f, .ProximalAngle = { 66.0f, 12.0f }, .DistalAngle = { 38.0f, 10.0f }, .MinimumLength = 0.60f,
            .MaximumLength = 6.5f, .EpitonyBias = 0.0f, .StepLength = 0.16f,
            .Tropism = { .Sinuosity = 24.0f, .Wavelength = 1.4f, .CrookDensity = 0.25f, .CrookAngle = 26.0f, .ProximalLift = 7.0f, .MedialLift = 1.0f, .DistalLift = 5.0f,
                         .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.255f, 0.10f }, .ProximalBare = 0.22f, .ProximalAngle = { 58.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f }, .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.55f,
            .MinimumLength = 0.35f, .MaximumLength = 2.6f, .StepLength = 0.11f,
            .Tropism = { .Sinuosity = 36.0f, .Wavelength = 0.8f, .CrookDensity = 0.4f, .CrookAngle = 24.0f, .ProximalLift = 4.0f, .DistalLift = 7.0f, .CrowdingAvoidance = 22.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.145f, 0.05f }, .ProximalBare = 0.18f, .ProximalAngle = { 54.0f, 12.0f }, .DistalAngle = { 38.0f, 10.0f }, .LengthRatio = { 0.38f, 0.12f }, .MinimumLength = 0.20f,
            .MaximumLength = 0.70f, .StepLength = 0.08f,
            .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.4f, .ProximalLift = 8.0f, .MedialLift = 4.0f, .DistalLift = 12.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 19.5f, 2.4f }, .Radius = { 0.31f, 0.05f }, .LeanAngle = { 2.6f, 2.6f },
            .Tropism = { .Sinuosity = 4.6f, .Wavelength = 3.8f, .CrookDensity = 0.08f, .CrookAngle = 10.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 9.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 1.5f, 0.7f }, .RadiusRatio = { 0.62f, 0.14f }, .Emergence = 0.16f, .DescentLength = 0.42f, .ExposedShare = 0.40f, .Undulation = 0.04f, .Meander = 30.0f,
            .SectionAspect = 1.10f, .ForkShare = 0.60f, .ForkLevels = 1u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.50f, .SwellHeight = 3.1f, .ShoulderShape = 1.25f, .LobeModulation = 0.34f, .BellyFraction = 0.20f, .SoilTuck = 0.10f }),
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.20f, .FlareHeight = 0.24f, .ValleyDepth = 0.85f, .FluteClimb = 2.6f, .FluteDepth = 0.09f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.05f, .Frequency = 1.2f, .BurlHeight = 0.16f, .BurlShare = 0.13f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.010f, .Frequency = 12.0f, .Elongation = 6.5f, .CrackWidth = 0.17f, .FullRadius = 0.26f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.150f, .WidthRatio = 0.47f, .WidestPosition = 0.42f, .BasalShape = 0.75f, .TipShape = 1.25f, .PetioleLength = 0.034f, .PetioleRadius = 0.0013f, .FoldAngle = 15.0f,
            .CurlAngle = { 40.0f, 28.0f }, .Undulation = 0.05f, .WaveCount = 2.0f, .SegmentCount = 6u,
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 10.0f, 3.0f }, .ReferenceLength = 0.42f, .BareFraction = 0.25f, .TipCrowding = 0.55f, .InsertionAngle = { 58.0f, 14.0f },
        .Scale = { 1.0f, 0.26f }, .LightOrientation = 0.60f, .HangAngle = 20.0f, .ShadeTolerance = 0.09f,
        .SunPigment = DecodePigment(0x5F8436u), .ShadePigment = DecodePigment(0x2F5226u), .YoungPigment = DecodePigment(0x98AE52u), .SenescentPigment = DecodePigment(0xA83C22u),
        .SenescentShare = 0.03f, .PigmentVariation = 0.15f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0105f, .Elongation = 1.55f, .RipeShare = 0.8f, .Pigment = DecodePigment(0x5A6A3Au), .RipePigment = DecodePigment(0x2A2442u), .CalyxPigment = DecodePigment(0x4A4A30u) },
            .PeduncleLength = { 0.055f, 0.015f }, .PeduncleRadius = 0.0011f, .PeduncleSag = 70.0f, .AxisLength = 0.004f, .BranchCount = 1u, .BranchLength = 0.004f, .BranchAngle = 0.0f, .BranchSag = 40.0f, .BranchRadius = 0.0011f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x5E6A3Au),
        }),
        .TwigShare = 0.16f, .InsertionAngle = { 70.0f, 18.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8E857Au), .FurrowPigment = DecodePigment(0x4A4038u), .TwigPigment = DecodePigment(0x6E5642u), .StainPigment = DecodePigment(0x4C463Au),
        .LichenPigment = DecodePigment(0xA8AE9Eu), .SapwoodPigment = DecodePigment(0xC8BCA8u), .StainElevation = 1.10f, .LichenCoverage = 0.24f,
    };
    Species.Refinement = { .Basal = 1.7f, .Elevation = 2.8f };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0028f, .ShootsPerMetre = 2.5f, .BoleTaper = 0.26f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      POND CYPRESS
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulatePondCypress()
{
    TreeSpecies Species {};
    Species.Token          = "pond_cypress";
    Species.VernacularName = "Pond cypress";
    Species.BotanicalName  = "Taxodium ascendens";
    Species.HabitSummary   = "Slender cypress of still, acid ponds: ribbed skirt, thick shaggy bark, low domed knees and a sparse flat crown of upright green threads";
    Species.Assemblage     = "Conifers";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 2.9f, 0.45f }, .BasalFraction = 0.50f, .WidestFraction = 0.66f, .LowerReach = 0.46f, .UpperExponent = 3.8f, .Irregularity = 0.50f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.34f, 0.20f }, .DistalCrowding = 0.55f, .DistalBare = 0.01f, .ProximalAngle = { 84.0f, 12.0f }, .DistalAngle = { 58.0f, 14.0f }, .MinimumLength = 0.45f, .MaximumLength = 5.0f, .EpitonyBias = 0.0f, .AbortShare = 0.12f,
            .SnappedShare = 0.06f, .StepLength = 0.14f,
            .Tropism = { .Sinuosity = 34.0f, .Wavelength = 1.0f, .CrookDensity = 0.55f, .CrookAngle = 36.0f, .ProximalLift = 4.0f, .MedialLift = -2.0f, .DistalLift = 6.0f, .Plagiotropism = 0.35f, .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.55f },
        },
        {
            .Spacing = { 0.20f, 0.08f }, .ProximalBare = 0.20f, .ProximalAngle = { 62.0f, 14.0f }, .DistalAngle = { 42.0f, 12.0f }, .LengthRatio = { 0.42f, 0.13f }, .LengthSkew = 0.55f, .MinimumLength = 0.24f, .MaximumLength = 1.9f, .EpitonyBias = 0.5f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 46.0f, .Wavelength = 0.6f, .CrookDensity = 0.7f, .CrookAngle = 28.0f, .MedialLift = 4.0f, .DistalLift = 10.0f, .Plagiotropism = 0.40f, .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.115f, 0.04f }, .ProximalBare = 0.10f, .ProximalAngle = { 56.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f }, .LengthRatio = { 0.38f, 0.12f }, .MinimumLength = 0.13f, .MaximumLength = 0.50f, .EpitonyBias = 0.6f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.35f, .MedialLift = 8.0f, .DistalLift = 14.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.22f, .UpperFraction = 0.52f };
    Stubs.Tiers       = { { .Spacing = { 1.1f, 0.7f }, .ProximalAngle = { 86.0f, 12.0f }, .DistalAngle = { 78.0f, 12.0f }, .AbsoluteLength = { 0.8f, 0.45f }, .MinimumLength = 0.20f, .MaximumLength = 1.5f, .SnappedShare = 1.0f, .SnappedRetention = { 0.36f, 0.22f },
                            .StepLength = 0.07f, .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.5f, .MedialLift = -8.0f, .CrowdingAvoidance = 0.0f } } };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 16.0f, 2.4f }, .Radius = { 0.235f, 0.04f }, .LeanAngle = { 1.4f, 1.6f }, .ForkFraction = { 0.84f, 0.06f }, .LeaderDeflection = { 30.0f, 18.0f },
            .Tropism = { .Sinuosity = 3.4f, .Wavelength = 3.6f, .CrookDensity = 0.07f, .CrookAngle = 10.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 11.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile { .Reach = { 1.1f, 0.5f }, .RadiusRatio = { 0.42f, 0.10f }, .Emergence = 0.14f, .DescentLength = 0.50f, .ExposedShare = 0.36f, .Undulation = 0.03f, .Meander = 26.0f, .SectionAspect = 1.2f, .ForkShare = 0.5f, .ForkLevels = 1u }),
        std::make_shared<PneumatophoreGrowth>(PneumatophoreProfile { .Count = { 9.0f, 5.0f }, .Distance = { 1.9f, 1.0f }, .Height = { 0.17f, 0.11f }, .Stoutness = 0.46f, .TwinShare = 0.30f, .Slenderest = 0.030f }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.36f, .SwellHeight = 2.5f, .ShoulderShape = 1.55f, .LobeModulation = 0.34f, .BellyFraction = 0.05f }),
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.13f, .FlareHeight = 0.9f, .ValleyDepth = 0.82f, .FluteClimb = 1.7f, .FluteDepth = 0.13f, .Twist = 0.03f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.04f, .Frequency = 1.5f, .BurlHeight = 0.12f, .BurlShare = 0.12f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.017f, .Frequency = 10.5f, .Elongation = 8.0f, .CrackWidth = 0.23f, .FullRadius = 0.22f }),
    };
    Species.Foliage =
    {
        // 📝 Deciduous branchlets stand upright like green threads; their awl leaves stay pressed to the shoot
        .Blueprint = std::make_shared<CordSpray>(CordSprayProfile { .Length = 0.145f, .BranchletCount = 6u, .BranchletLength = 0.115f, .BranchletAngle = 26.0f, .SecondaryCount = 0u, .PlanarEnabled = false, .Rise = 62.0f, .CordRadius = 0.0006f, .LeafLength = 0.0060f,
                                                                    .LeafWidth = 0.0010f, .LeafSpacing = 0.0017f, .LeafSpread = 9.0f, .CrownStride = 11.0f }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 9.0f, 2.2f }, .ReferenceLength = 0.28f, .BareFraction = 0.08f, .TipCrowding = 0.10f, .InsertionAngle = { 44.0f, 16.0f }, .Scale = { 1.05f, 0.24f }, .LightOrientation = 0.4f, .HangAngle = 0.0f,
        .ShadeTolerance = 0.03f,
        .SunPigment = DecodePigment(0x7C9A48u), .ShadePigment = DecodePigment(0x4E7034u), .YoungPigment = DecodePigment(0xA2BC5Eu), .SenescentPigment = DecodePigment(0xA85C28u), .SenescentShare = 0.03f, .PigmentVariation = 0.15f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<ScaledCone>(ConeProfile
        {
            .Length = 0.0215f, .Width = 0.0210f, .ScaleCount = 14u, .Gape = 0.10f, .Furrow = 0.16f, .StalkLength = { 0.006f, 0.003f }, .StalkRadius = 0.0011f, .ClusterCount = { 1.3f, 0.7f }, .RipeShare = 0.35f,
            .Pigment = DecodePigment(0x86A05Au), .RipePigment = DecodePigment(0x7E5E3Cu), .SeamPigment = DecodePigment(0x4A4426u), .StalkPigment = DecodePigment(0x6A5A3Au),
        }),
        .TwigShare = 0.09f, .InsertionAngle = { 60.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xA39688u), .FurrowPigment = DecodePigment(0x634836u), .TwigPigment = DecodePigment(0x7C6048u), .StainPigment = DecodePigment(0x5E4A38u), .LichenPigment = DecodePigment(0xAEB49Cu),
        .SapwoodPigment = DecodePigment(0xC2B29Au), .StainElevation = 0.85f, .LichenCoverage = 0.26f,
    };
    Species.Refinement = { .Basal = 1.9f, .Elevation = 2.2f };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0023f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.36f, .StemSafety = 2.6f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SWAMP TUPELO
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateSwampTupelo()
{
    TreeSpecies Species {};
    Species.Token          = "swamp_tupelo";
    Species.VernacularName = "Swamp tupelo";
    Species.BotanicalName  = "Nyssa biflora";
    Species.HabitSummary   = "Straight blackwater tupelo with a ribbed conical foot, blocky bark, level branches and small glossy leaves that turn scarlet";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 3.5f, 0.5f }, .BasalFraction = 0.44f, .WidestFraction = 0.40f, .LowerReach = 0.62f, .UpperExponent = 1.9f, .Irregularity = 0.40f };
    Crown.Tiers =
    {
        {
            // 📝 Boughs leave the bole almost at right angles, unlike the ascending crown of water tupelo
            .Spacing = { 0.32f, 0.15f }, .DistalCrowding = 0.62f, .DistalBare = 0.01f, .ProximalAngle = { 90.0f, 10.0f }, .DistalAngle = { 54.0f, 11.0f }, .MinimumLength = 0.50f, .MaximumLength = 5.4f, .EpitonyBias = 0.0f, .StepLength = 0.15f,
            .Tropism = { .Sinuosity = 24.0f, .Wavelength = 1.1f, .CrookDensity = 0.35f, .CrookAngle = 28.0f, .ProximalLift = 2.0f, .MedialLift = 1.0f, .DistalLift = 7.0f, .Plagiotropism = 0.25f, .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.21f, 0.08f }, .ProximalBare = 0.20f, .ProximalAngle = { 66.0f, 12.0f }, .DistalAngle = { 46.0f, 11.0f }, .LengthRatio = { 0.40f, 0.12f }, .LengthSkew = 0.58f, .MinimumLength = 0.30f, .MaximumLength = 2.2f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 38.0f, .Wavelength = 0.7f, .CrookDensity = 0.5f, .CrookAngle = 26.0f, .MedialLift = 2.0f, .DistalLift = 8.0f, .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.118f, 0.04f }, .ProximalBare = 0.16f, .ProximalAngle = { 64.0f, 12.0f }, .DistalAngle = { 46.0f, 10.0f }, .LengthRatio = { 0.36f, 0.12f }, .MinimumLength = 0.13f, .MaximumLength = 0.50f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 42.0f, .Wavelength = 0.35f, .ProximalLift = 6.0f, .DistalLift = 12.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.24f, .UpperFraction = 0.46f };
    Stubs.Tiers       = { { .Spacing = { 1.3f, 0.8f }, .ProximalAngle = { 90.0f, 10.0f }, .DistalAngle = { 84.0f, 10.0f }, .AbsoluteLength = { 0.8f, 0.4f }, .MinimumLength = 0.20f, .MaximumLength = 1.5f, .SnappedShare = 1.0f, .SnappedRetention = { 0.34f, 0.20f },
                            .StepLength = 0.07f, .Tropism = { .Sinuosity = 34.0f, .Wavelength = 0.5f, .MedialLift = -8.0f, .CrowdingAvoidance = 0.0f } } };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 19.0f, 2.4f }, .Radius = { 0.245f, 0.04f }, .LeanAngle = { 1.6f, 1.6f }, .Tropism = { .Sinuosity = 3.2f, .Wavelength = 4.0f, .CrookDensity = 0.06f, .CrookAngle = 9.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 8.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile { .Reach = { 1.6f, 0.7f }, .RadiusRatio = { 0.46f, 0.12f }, .Emergence = 0.20f, .DescentLength = 0.60f, .ExposedShare = 0.46f, .Undulation = 0.07f, .Meander = 36.0f, .SectionAspect = 1.2f, .ForkShare = 0.6f, .ForkLevels = 2u }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.33f, .SwellHeight = 2.2f, .ShoulderShape = 1.45f, .LobeModulation = 0.42f, .BellyFraction = 0.06f }),
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.16f, .FlareHeight = 0.55f, .ValleyDepth = 0.72f, .FluteClimb = 2.2f, .FluteDepth = 0.11f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.045f, .Frequency = 1.4f, .BurlHeight = 0.14f, .BurlShare = 0.12f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.018f, .Frequency = 11.5f, .Elongation = 3.0f, .CrackWidth = 0.22f, .FullRadius = 0.22f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.082f, .WidthRatio = 0.36f, .WidestPosition = 0.62f, .BasalShape = 1.25f, .TipShape = 0.62f, .PetioleLength = 0.013f, .PetioleRadius = 0.0010f, .FoldAngle = 14.0f, .CurlAngle = { 22.0f, 20.0f }, .Undulation = 0.03f, .WaveCount = 1.5f, .SegmentCount = 6u,
            .MidribTint = { 1.38f, 1.32f, 1.12f },
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 17.0f, 4.0f }, .ReferenceLength = 0.27f, .BareFraction = 0.25f, .TipCrowding = 0.85f, .InsertionAngle = { 54.0f, 15.0f }, .Scale = { 1.22f, 0.28f }, .LightOrientation = 0.66f, .HangAngle = 9.0f,
        .ShadeTolerance = 0.06f,
        .SunPigment = DecodePigment(0x5C8038u), .ShadePigment = DecodePigment(0x2E5226u), .YoungPigment = DecodePigment(0x8EAA50u), .SenescentPigment = DecodePigment(0xA82A1Eu), .SenescentShare = 0.04f, .PigmentVariation = 0.15f,
    };
    Species.Fruiting =
    {
        // 📝 Two flowers, two fruits on one stalk: the trait that names the species
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0052f, .Elongation = 1.25f, .RipeShare = 0.85f, .Pigment = DecodePigment(0x5E6E3Au), .RipePigment = DecodePigment(0x1E2238u), .CalyxPigment = DecodePigment(0x4A4A30u) },
            .PeduncleLength = { 0.036f, 0.008f }, .PeduncleRadius = 0.0008f, .PeduncleSag = 50.0f, .AxisLength = 0.003f, .BranchCount = 2u, .BranchLength = 0.005f, .BranchAngle = 38.0f, .BranchSag = 30.0f, .BranchRadius = 0.0008f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x6A7040u),
        }),
        .TwigShare = 0.22f, .InsertionAngle = { 64.0f, 18.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8A8074u), .FurrowPigment = DecodePigment(0x3E342Cu), .TwigPigment = DecodePigment(0x7A5C44u), .StainPigment = DecodePigment(0x3E362Cu), .LichenPigment = DecodePigment(0xAAB0A0u),
        .SapwoodPigment = DecodePigment(0xC4B6A0u), .StainElevation = 0.90f, .LichenCoverage = 0.26f,
    };
    Species.Refinement = { .Basal = 1.7f, .Elevation = 2.4f };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0022f, .ShootsPerMetre = 2.6f, .BoleTaper = 0.30f, .StemSafety = 2.8f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      RED MANGROVE
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateRedMangrove()
{
    TreeSpecies Species {};
    Species.Token          = "red_mangrove";
    Species.VernacularName = "Red mangrove";
    Species.BotanicalName  = "Rhizophora mangle";
    Species.HabitSummary   = "Bole lifted out of the water by branching stilt roots; low dense crown of leaf rosettes";
    Species.Assemblage     = "Mangroves and figs";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 3.2f, 0.5f }, .BasalFraction = 0.40f, .WidestFraction = 0.40f, .LowerReach = 0.74f, .UpperExponent = 2.3f, .Irregularity = 0.34f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.28f, 0.13f }, .DistalCrowding = 0.70f, .DistalBare = 0.01f, .ProximalAngle = { 68.0f, 14.0f }, .DistalAngle = { 40.0f, 12.0f }, .MinimumLength = 0.45f,
            .MaximumLength = 4.6f, .EpitonyBias = 0.0f, .StepLength = 0.12f,
            .Tropism = { .Sinuosity = 48.0f, .Wavelength = 0.8f, .CrookDensity = 0.7f, .CrookAngle = 32.0f, .ProximalLift = 8.0f, .MedialLift = 3.0f, .DistalLift = 14.0f,
                         .CrowdingAvoidance = 24.0f, .InsertionRecoil = 0.7f },
        },
        {
            .Spacing = { 0.23f, 0.09f }, .ProximalBare = 0.28f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 56.0f, 14.0f }, .DistalAngle = { 40.0f, 12.0f },
            .LengthRatio = { 0.44f, 0.14f }, .LengthSkew = 0.5f, .MinimumLength = 0.25f, .MaximumLength = 1.6f, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 55.0f, .Wavelength = 0.5f, .CrookDensity = 0.8f, .CrookAngle = 28.0f, .ProximalLift = 12.0f, .MedialLift = 8.0f, .DistalLift = 18.0f,
                         .CrowdingAvoidance = 24.0f, .InsertionRecoil = 0.6f },
        },
        {
            .Spacing = { 0.16f, 0.05f }, .ProximalBare = 0.30f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 52.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f },
            .LengthRatio = { 0.42f, 0.14f }, .MinimumLength = 0.13f, .MaximumLength = 0.45f, .AbortShare = 0.15f, .StepLength = 0.06f,
            .Tropism = { .Sinuosity = 50.0f, .Wavelength = 0.3f, .ProximalLift = 20.0f, .MedialLift = 20.0f, .DistalLift = 34.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 7.4f, 1.0f }, .Radius = { 0.115f, 0.022f }, .LeanAngle = { 6.0f, 5.0f }, .StemCount = { 1.5f, 0.9f }, .StemElevation = { 2.0f, 0.5f }, .StemDivergence = { 30.0f, 8.0f },
            .Tropism = { .Sinuosity = 13.0f, .Wavelength = 1.6f, .CrookDensity = 0.30f, .CrookAngle = 18.0f, .ProximalLift = 2.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 5.0f, 1.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 20.0f, 5.0f }, .Elevation = { 1.50f, 1.15f }, .Reach = { 1.75f, 0.95f }, .Radius = { 0.034f, 0.011f }, .ArchLift = 0.18f, .ForkCount = { 1.6f, 1.0f }, .ForkLevels = 2u,
            .SuspendedShare = 0.12f,
        }),
        std::make_shared<AerialRootGrowth>(AerialRootProfile
        {
            .Count = { 9.0f, 4.0f }, .ClusterSize = { 1.6f, 0.9f }, .Radius = { 0.009f, 0.003f }, .PillarShare = 0.20f, .PillarRadius = { 0.018f, 0.006f }, .HangingShare = { 0.5f, 0.3f },
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.0f, .SwellHeight = 1.7f, .ShoulderShape = 0.8f, .RelativeSwell = -0.46f, .LobeModulation = 0.0f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.07f, .Frequency = 2.2f, .BurlHeight = 0.16f, .BurlShare = 0.14f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.0042f, .Frequency = 24.0f, .Elongation = 2.2f, .CrackWidth = 0.13f, .FullRadius = 0.11f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.108f, .WidthRatio = 0.45f, .WidestPosition = 0.54f, .BasalShape = 1.0f, .TipShape = 0.80f, .PetioleLength = 0.016f, .PetioleRadius = 0.0017f, .FoldAngle = 11.0f,
            .CurlAngle = { 14.0f, 22.0f }, .Undulation = 0.02f, .SegmentCount = 6u,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 8.0f, 2.0f }, .ReferenceLength = 0.20f, .BareFraction = 0.35f, .InsertionAngle = { 54.0f, 10.0f }, .Scale = { 1.0f, 0.20f },
        .LightOrientation = 0.30f, .HangAngle = 3.0f, .ShadeTolerance = 0.08f,
        .SunPigment = DecodePigment(0x5C8038u), .ShadePigment = DecodePigment(0x264A24u), .YoungPigment = DecodePigment(0x9CB84Au), .SenescentPigment = DecodePigment(0xC8AC34u),
        .SenescentShare = 0.05f, .PigmentVariation = 0.12f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0082f, .Elongation = 13.0f, .Taper = 0.25f, .RipeShare = 0.4f, .Pigment = DecodePigment(0x6E8A3Eu), .RipePigment = DecodePigment(0x7A5A34u), .CalyxPigment = DecodePigment(0x5E3A28u) },
            .PeduncleLength = { 0.020f, 0.006f }, .PeduncleRadius = 0.0022f, .PeduncleSag = 70.0f, .AxisLength = 0.004f, .BranchCount = 2u, .BranchLength = 0.010f, .BranchAngle = 30.0f, .BranchSag = 40.0f, .BranchRadius = 0.0022f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x7A5A3Au),
        }),
        .TwigShare = 0.20f, .InsertionAngle = { 80.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x94867Au), .FurrowPigment = DecodePigment(0x604A3Eu), .TwigPigment = DecodePigment(0x7E5440u), .StainPigment = DecodePigment(0x5E4436u),
        .LichenPigment = DecodePigment(0xB0B2A6u), .SapwoodPigment = DecodePigment(0xC09478u), .StainElevation = 0.55f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.4f, .TwigRadius = 0.0036f, .ShootsPerMetre = 2.0f, .BoleTaper = 0.12f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SWAMP LIVE OAK
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateSwampLiveOak()
{
    TreeSpecies Species {};
    Species.Token          = "swamp_live_oak";
    Species.VernacularName = "Swamp live oak";
    Species.BotanicalName  = "Quercus virginiana";
    Species.HabitSummary   = "Short massive bole dividing into crooked boughs that sprawl wider than the tree is tall";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 8.8f, 1.1f }, .BasalFraction = 0.16f, .WidestFraction = 0.32f, .LowerReach = 0.94f, .UpperExponent = 2.0f, .Irregularity = 0.30f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.44f, 0.24f }, .DistalCrowding = 1.10f, .DistalBare = 0.02f, .ProximalAngle = { 70.0f, 10.0f }, .DistalAngle = { 46.0f, 12.0f }, .MinimumLength = 1.20f,
            .MaximumLength = 12.0f, .EpitonyBias = 0.35f, .AbortShare = 0.04f, .StepLength = 0.20f,
            .Tropism = { .Sinuosity = 25.0f, .Wavelength = 1.9f, .CrookDensity = 0.30f, .CrookAngle = 34.0f, .ProximalLift = 2.0f, .MedialLift = -6.0f, .DistalLift = 10.0f,
                         .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.95f },
        },
        {
            .Spacing = { 0.45f, 0.19f }, .DistalCrowding = 0.55f, .ProximalBare = 0.22f, .ProximalAngle = { 60.0f, 14.0f }, .DistalAngle = { 42.0f, 12.0f }, .LengthRatio = { 0.42f, 0.13f },
            .LengthSkew = 0.45f, .MinimumLength = 0.60f, .MaximumLength = 4.0f, .EpitonyBias = 0.60f, .StepLength = 0.14f,
            .Tropism = { .Sinuosity = 38.0f, .Wavelength = 1.0f, .CrookDensity = 0.6f, .CrookAngle = 32.0f, .ProximalLift = 6.0f, .MedialLift = -2.0f, .DistalLift = 11.0f,
                         .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.8f },
        },
        {
            .Spacing = { 0.22f, 0.08f }, .ProximalBare = 0.16f, .ProximalAngle = { 56.0f, 14.0f }, .DistalAngle = { 40.0f, 12.0f }, .LengthRatio = { 0.42f, 0.13f }, .MinimumLength = 0.30f,
            .MaximumLength = 1.3f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 46.0f, .Wavelength = 0.55f, .CrookDensity = 0.8f, .CrookAngle = 28.0f, .ProximalLift = 6.0f, .MedialLift = 2.0f, .DistalLift = 12.0f,
                         .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.120f, 0.04f }, .ProximalBare = 0.14f, .ProximalAngle = { 52.0f, 12.0f }, .DistalAngle = { 38.0f, 12.0f }, .LengthRatio = { 0.42f, 0.12f }, .MinimumLength = 0.14f,
            .MaximumLength = 0.45f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 50.0f, .Wavelength = 0.3f, .ProximalLift = 8.0f, .MedialLift = 6.0f, .DistalLift = 14.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 11.2f, 1.2f }, .LeaderShare = 0.95f, .Radius = { 0.60f, 0.09f }, .LeanAngle = { 4.5f, 4.0f }, .ForkFraction = { 0.22f, 0.04f }, .LeaderDeflection = { 30.0f, 12.0f },
            .Tropism = { .Sinuosity = 10.0f, .Wavelength = 2.3f, .CrookDensity = 0.14f, .CrookAngle = 20.0f, .MedialLift = -1.0f, .DistalLift = 5.0f, .CrowdingAvoidance = 0.0f },
            .LobeCount = { 6.0f, 1.4f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 4.3f, 1.4f }, .RadiusRatio = { 0.30f, 0.08f }, .Emergence = 0.36f, .DescentLength = 1.05f, .ExposedShare = 0.60f, .Undulation = 0.075f, .Meander = 32.0f,
            .SectionAspect = 1.45f, .ForkShare = 0.75f, .ForkLevels = 2u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.42f, .FlareHeight = 0.72f, .ValleyDepth = 0.44f, .FluteClimb = 1.6f, .FluteDepth = 0.08f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.095f, .Frequency = 1.3f, .BurlHeight = 0.26f, .BurlShare = 0.20f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.018f, .Frequency = 11.0f, .Elongation = 2.6f, .CrackWidth = 0.23f, .FullRadius = 0.32f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.080f, .WidthRatio = 0.39f, .WidestPosition = 0.52f, .BasalShape = 0.90f, .TipShape = 0.72f, .PetioleLength = 0.0f, .FoldAngle = -13.0f, .CurlAngle = { 12.0f, 24.0f },
            .Undulation = 0.03f, .SegmentCount = 4u,
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 10.0f, 3.0f }, .ReferenceLength = 0.24f, .BareFraction = 0.12f, .TipCrowding = 0.35f, .InsertionAngle = { 56.0f, 16.0f },
        .Scale = { 1.0f, 0.24f }, .LightOrientation = 0.50f, .HangAngle = 4.0f, .ShadeTolerance = 0.07f,
        .SunPigment = DecodePigment(0x637838u), .ShadePigment = DecodePigment(0x2E4424u), .YoungPigment = DecodePigment(0x949C4Eu), .SenescentPigment = DecodePigment(0x947A3Cu),
        .SenescentShare = 0.04f, .PigmentVariation = 0.18f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x867A6Eu), .FurrowPigment = DecodePigment(0x3A302Au), .TwigPigment = DecodePigment(0x746656u), .StainPigment = DecodePigment(0x4A4236u),
        .LichenPigment = DecodePigment(0xAAB09Cu), .SapwoodPigment = DecodePigment(0xC2AE90u), .StainElevation = 0.40f, .LichenCoverage = 0.32f,
    };
    Species.Vascular = { .PipeExponent = 2.35f, .TwigRadius = 0.0025f, .ShootsPerMetre = 2.0f, .BoleTaper = 0.05f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BLACK WILLOW
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateBlackWillow()
{
    TreeSpecies Species {};
    Species.Token          = "black_willow";
    Species.VernacularName = "Black willow";
    Species.BotanicalName  = "Salix nigra";
    Species.HabitSummary   = "Several leaning stems from one stool, deeply furrowed, trailing curtains of narrow leaves";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 4.9f, 0.7f }, .BasalFraction = 0.30f, .WidestFraction = 0.50f, .LowerReach = 0.62f, .UpperExponent = 1.9f, .Irregularity = 0.42f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.52f, 0.22f }, .DistalCrowding = 0.70f, .DistalBare = 0.01f, .ProximalAngle = { 48.0f, 10.0f }, .DistalAngle = { 32.0f, 10.0f }, .MinimumLength = 0.70f,
            .MaximumLength = 6.5f, .EpitonyBias = 0.2f, .StepLength = 0.16f,
            .Tropism = { .Sinuosity = 22.0f, .Wavelength = 1.3f, .CrookDensity = 0.30f, .CrookAngle = 24.0f, .ProximalLift = 4.0f, .MedialLift = -4.0f, .DistalLift = -14.0f,
                         .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.45f },
        },
        {
            .Spacing = { 0.32f, 0.13f }, .ProximalBare = 0.20f, .ProximalAngle = { 46.0f, 12.0f }, .DistalAngle = { 34.0f, 10.0f }, .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.5f,
            .MinimumLength = 0.50f, .MaximumLength = 2.6f, .EpitonyBias = 0.2f, .StepLength = 0.11f,
            .Tropism = { .Sinuosity = 26.0f, .Wavelength = 0.9f, .ProximalLift = 2.0f, .MedialLift = -16.0f, .DistalLift = -34.0f, .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.3f },
        },
        {
            .Spacing = { 0.185f, 0.07f }, .ProximalBare = 0.10f, .ProximalAngle = { 44.0f, 12.0f }, .DistalAngle = { 32.0f, 10.0f }, .LengthRatio = { 0.66f, 0.22f }, .LengthSkew = 0.35f,
            .MinimumLength = 0.45f, .MaximumLength = 1.5f, .EpitonyBias = 0.0f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 22.0f, .Wavelength = 0.6f, .ProximalLift = -26.0f, .MedialLift = -66.0f, .DistalLift = -30.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 12.2f, 1.5f }, .LeaderShare = 0.98f, .Radius = { 0.28f, 0.05f }, .LeanAngle = { 8.0f, 6.0f }, .StemCount = { 2.7f, 1.0f }, .StemElevation = { 0.60f, 0.35f },
            .StemDivergence = { 28.0f, 7.0f }, .StemVigour = { 0.86f, 0.13f },
            .Tropism = { .Sinuosity = 9.0f, .Wavelength = 2.2f, .CrookDensity = 0.16f, .CrookAngle = 18.0f, .ProximalLift = 2.6f, .MedialLift = 0.8f, .DistalLift = -1.0f, .CrowdingAvoidance = 0.0f },
            .LobeCount = { 6.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.5f, 1.0f }, .RadiusRatio = { 0.32f, 0.10f }, .Emergence = 0.16f, .DescentLength = 0.60f, .ExposedShare = 0.50f, .Undulation = 0.06f, .Meander = 46.0f,
            .SectionAspect = 1.15f, .ForkShare = 0.80f, .ForkLevels = 2u,
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 22.0f, 8.0f }, .Elevation = { 0.36f, 0.22f }, .Reach = { 0.44f, 0.24f }, .Radius = { 0.011f, 0.004f }, .ArchLift = 0.10f, .ForkCount = { 1.0f, 0.8f }, .ForkLevels = 1u,
            .SuspendedShare = 0.0f,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.22f, .FlareHeight = 0.50f, .ValleyDepth = 0.50f, .FluteClimb = 1.2f, .FluteDepth = 0.07f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.08f, .Frequency = 1.6f, .BurlHeight = 0.24f, .BurlShare = 0.20f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.019f, .Frequency = 11.0f, .Elongation = 4.8f, .CrackWidth = 0.25f, .FullRadius = 0.21f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.118f, .WidthRatio = 0.140f, .WidestPosition = 0.32f, .BasalShape = 0.80f, .TipShape = 1.30f, .PetioleLength = 0.007f, .PetioleRadius = 0.0007f, .FoldAngle = 15.0f,
            .CurlAngle = { 42.0f, 30.0f }, .SideCurve = 24.0f, .Undulation = 0.05f, .WaveCount = 2.0f, .SegmentCount = 5u,
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 27.0f, 7.0f }, .ReferenceLength = 0.80f, .BareFraction = 0.06f, .TipCrowding = 0.0f, .InsertionAngle = { 40.0f, 15.0f },
        .Scale = { 1.0f, 0.26f }, .LightOrientation = 0.42f, .HangAngle = 22.0f, .ShadeTolerance = 0.06f,
        .SunPigment = DecodePigment(0x8CA450u), .ShadePigment = DecodePigment(0x4E6E36u), .YoungPigment = DecodePigment(0xB0BE68u), .SenescentPigment = DecodePigment(0xCEB446u),
        .SenescentShare = 0.05f, .PigmentVariation = 0.15f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7C6E60u), .FurrowPigment = DecodePigment(0x342A24u), .TwigPigment = DecodePigment(0x8E7446u), .StainPigment = DecodePigment(0x443C30u),
        .LichenPigment = DecodePigment(0x969C86u), .SapwoodPigment = DecodePigment(0xCDBB9Au), .StainElevation = 0.55f, .LichenCoverage = 0.20f,
    };
    Species.Refinement = { .Basal = 1.5f, .Elevation = 2.4f };
    Species.Vascular = { .PipeExponent = 2.25f, .TwigRadius = 0.0024f, .ShootsPerMetre = 2.0f, .BoleTaper = 0.18f, .StemSafety = 3.6f, .LimbSafety = 3.7f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SWAMP RED MAPLE
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateSwampRedMaple()
{
    TreeSpecies Species {};
    Species.Token          = "swamp_red_maple";
    Species.VernacularName = "Swamp red maple";
    Species.BotanicalName  = "Acer rubrum";
    Species.HabitSummary   = "Flared foot on snaking surface roots; opposite branching and lobed leaves that turn scarlet in patches";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 3.9f, 0.55f }, .BasalFraction = 0.31f, .WidestFraction = 0.42f, .LowerReach = 0.62f, .UpperExponent = 1.8f, .Irregularity = 0.36f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.60f, 0.24f }, .DistalCrowding = 0.65f, .DistalBare = 0.01f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 54.0f, 10.0f }, .DistalAngle = { 34.0f, 10.0f },
            .MinimumLength = 0.60f, .MaximumLength = 5.6f, .EpitonyBias = 0.0f, .AbortShare = 0.18f, .StepLength = 0.15f,
            .Tropism = { .Sinuosity = 20.0f, .Wavelength = 1.4f, .CrookDensity = 0.20f, .CrookAngle = 22.0f, .ProximalLift = 8.0f, .MedialLift = 3.0f, .DistalLift = 5.0f,
                         .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.4f },
        },
        {
            .Spacing = { 0.36f, 0.13f }, .ProximalBare = 0.20f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 52.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f },
            .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.55f, .MinimumLength = 0.35f, .MaximumLength = 2.2f, .AbortShare = 0.14f, .StepLength = 0.11f,
            .Tropism = { .Sinuosity = 30.0f, .Wavelength = 0.8f, .CrookDensity = 0.3f, .CrookAngle = 20.0f, .ProximalLift = 5.0f, .MedialLift = 1.0f, .DistalLift = 8.0f,
                         .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.4f },
        },
        {
            .Spacing = { 0.27f, 0.08f }, .ProximalBare = 0.20f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 50.0f, 10.0f }, .DistalAngle = { 38.0f, 10.0f },
            .LengthRatio = { 0.38f, 0.12f }, .MinimumLength = 0.18f, .MaximumLength = 0.60f, .AbortShare = 0.16f, .StepLength = 0.08f,
            .Tropism = { .Sinuosity = 30.0f, .Wavelength = 0.4f, .ProximalLift = 8.0f, .MedialLift = 6.0f, .DistalLift = 14.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 14.6f, 1.8f }, .Radius = { 0.25f, 0.045f }, .LeanAngle = { 3.4f, 3.0f }, .StemCount = { 1.7f, 0.9f }, .StemElevation = { 0.75f, 0.40f }, .StemDivergence = { 22.0f, 5.0f },
            .Tropism = { .Sinuosity = 6.5f, .Wavelength = 3.0f, .CrookDensity = 0.10f, .CrookAngle = 12.0f, .ProximalLift = 2.2f, .MedialLift = 1.0f, .CrowdingAvoidance = 0.0f },
            .LobeCount = { 6.0f, 1.5f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 3.2f, 1.2f }, .RadiusRatio = { 0.38f, 0.09f }, .Emergence = 0.36f, .DescentLength = 0.74f, .ExposedShare = 0.62f, .Undulation = 0.075f, .Meander = 38.0f,
            .SectionAspect = 1.60f, .ForkShare = 0.75f, .ForkLevels = 2u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.38f, .FlareHeight = 0.70f, .ValleyDepth = 0.56f, .FluteClimb = 2.2f, .FluteDepth = 0.10f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.06f, .Frequency = 1.5f, .BurlHeight = 0.17f, .BurlShare = 0.14f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.010f, .Frequency = 13.0f, .Elongation = 6.0f, .CrackWidth = 0.17f, .FullRadius = 0.23f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<PalmateLamina>(PalmateProfile {}), .Arrangement = LeafArrangement::Decussate, .LeavesPerTwig = { 9.0f, 2.0f }, .ReferenceLength = 0.36f,
        .BareFraction = 0.20f, .TipCrowding = 0.40f, .InsertionAngle = { 58.0f, 12.0f }, .Scale = { 1.0f, 0.24f }, .LightOrientation = 0.68f, .HangAngle = 14.0f, .ShadeTolerance = 0.09f,
        .SunPigment = DecodePigment(0x76943Au), .ShadePigment = DecodePigment(0x3A6028u), .YoungPigment = DecodePigment(0xB0662Eu), .SenescentPigment = DecodePigment(0xB82818u),
        .SenescentShare = 0.24f, .PigmentVariation = 0.14f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x9A948Au), .FurrowPigment = DecodePigment(0x4C443Cu), .TwigPigment = DecodePigment(0x844638u), .StainPigment = DecodePigment(0x4E483Cu),
        .LichenPigment = DecodePigment(0xB4BAAAu), .SapwoodPigment = DecodePigment(0xD0C2A8u), .StainElevation = 0.55f, .LichenCoverage = 0.30f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0024f, .ShootsPerMetre = 2.5f, .BoleTaper = 0.22f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      STRANGLER FIG
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateStranglerFig()
{
    TreeSpecies Species {};
    Species.Token          = "strangler_fig";
    Species.VernacularName = "Strangler fig";
    Species.BotanicalName  = "Ficus aurea";
    Species.HabitSummary   = "Bole fused from a lattice of descending roots; aerial pillars prop a broad, dense, dark crown";
    Species.Assemblage     = "Mangroves and figs";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 6.8f, 0.9f }, .BasalFraction = 0.36f, .WidestFraction = 0.36f, .LowerReach = 0.82f, .UpperExponent = 2.4f, .Irregularity = 0.30f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.50f, 0.24f }, .DistalCrowding = 0.90f, .DistalBare = 0.01f, .ProximalAngle = { 66.0f, 12.0f }, .DistalAngle = { 42.0f, 12.0f }, .MinimumLength = 1.0f,
            .MaximumLength = 10.0f, .EpitonyBias = 0.25f, .AbortShare = 0.05f, .StepLength = 0.19f,
            .Tropism = { .Sinuosity = 27.0f, .Wavelength = 1.6f, .CrookDensity = 0.30f, .CrookAngle = 30.0f, .ProximalLift = 4.0f, .MedialLift = -2.0f, .DistalLift = 7.0f,
                         .CrowdingAvoidance = 16.0f, .InsertionRecoil = 0.85f },
        },
        {
            .Spacing = { 0.34f, 0.14f }, .DistalCrowding = 0.6f, .ProximalBare = 0.22f, .ProximalAngle = { 58.0f, 12.0f }, .DistalAngle = { 42.0f, 12.0f }, .LengthRatio = { 0.44f, 0.13f },
            .LengthSkew = 0.5f, .MinimumLength = 0.50f, .MaximumLength = 3.0f, .StepLength = 0.13f,
            .Tropism = { .Sinuosity = 38.0f, .Wavelength = 0.9f, .CrookDensity = 0.5f, .CrookAngle = 28.0f, .ProximalLift = 5.0f, .MedialLift = 1.0f, .DistalLift = 10.0f,
                         .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.6f },
        },
        {
            .Spacing = { 0.165f, 0.06f }, .ProximalBare = 0.18f, .ProximalAngle = { 54.0f, 12.0f }, .DistalAngle = { 40.0f, 12.0f }, .LengthRatio = { 0.38f, 0.12f }, .MinimumLength = 0.22f,
            .MaximumLength = 0.90f, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.45f, .ProximalLift = 8.0f, .MedialLift = 5.0f, .DistalLift = 16.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 13.0f, 1.5f }, .LeaderShare = 0.98f, .Radius = { 0.50f, 0.08f }, .LeanAngle = { 4.0f, 4.0f }, .ForkFraction = { 0.38f, 0.06f }, .LeaderDeflection = { 28.0f, 12.0f },
            .Tropism = { .Sinuosity = 8.0f, .Wavelength = 2.6f, .CrookDensity = 0.10f, .CrookAngle = 16.0f, .DistalLift = 3.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 8.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<StranglerLatticeGrowth>(StranglerLatticeProfile
        {
            .Count = { 14.0f, 3.0f }, .Elevation = { 3.9f, 1.7f }, .RadiusRatio = { 0.25f, 0.11f }, .Wander = 0.85f, .ForkShare = 0.62f, .RunOut = { 2.4f, 1.2f },
        }),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 4.6f, 1.8f }, .RadiusRatio = { 0.27f, 0.08f }, .Emergence = 0.42f, .DescentLength = 1.0f, .ExposedShare = 0.62f, .Undulation = 0.08f, .Meander = 36.0f,
            .SectionAspect = 1.95f, .ForkShare = 0.75f, .ForkLevels = 2u,
        }),
        std::make_shared<AerialRootGrowth>(AerialRootProfile
        {
            .Count = { 20.0f, 6.0f }, .ClusterSize = { 3.0f, 1.7f }, .Radius = { 0.013f, 0.006f }, .PillarShare = 0.36f, .PillarRadius = { 0.080f, 0.038f }, .HangingShare = { 0.42f, 0.30f },
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<StrandFusion>(StrandProfile { .StrandCount = 10.0f, .StrandHeight = 0.27f, .Winding = 0.60f, .FadeHeight = 6.8f }),
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.30f, .FlareHeight = 0.60f, .ValleyDepth = 0.42f, .FluteClimb = 1.5f, .FluteDepth = 0.0f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.07f, .Frequency = 1.5f, .BurlHeight = 0.18f, .BurlShare = 0.15f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.0045f, .Frequency = 19.0f, .Elongation = 1.4f, .CrackWidth = 0.12f, .FullRadius = 0.28f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.118f, .WidthRatio = 0.51f, .WidestPosition = 0.48f, .BasalShape = 0.80f, .TipShape = 0.95f, .PetioleLength = 0.030f, .PetioleRadius = 0.0015f, .FoldAngle = 10.0f,
            .CurlAngle = { 18.0f, 22.0f }, .Undulation = 0.02f, .SegmentCount = 5u, .MidribTint = { 1.80f, 1.60f, 1.25f },
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 11.0f, 3.0f }, .ReferenceLength = 0.40f, .BareFraction = 0.22f, .TipCrowding = 0.60f, .InsertionAngle = { 60.0f, 14.0f },
        .Scale = { 1.0f, 0.24f }, .LightOrientation = 0.50f, .HangAngle = 8.0f, .ShadeTolerance = 0.075f,
        .SunPigment = DecodePigment(0x4C6E30u), .ShadePigment = DecodePigment(0x20401Eu), .YoungPigment = DecodePigment(0x94AA48u), .SenescentPigment = DecodePigment(0xC8A838u),
        .SenescentShare = 0.02f, .PigmentVariation = 0.14f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0085f, .Elongation = 1.0f, .RipeShare = 0.55f, .Pigment = DecodePigment(0x96A84Au), .RipePigment = DecodePigment(0xB8502Eu), .CalyxPigment = DecodePigment(0x6A7A3Au) },
            .PeduncleLength = { 0.002f, 0.001f }, .PeduncleRadius = 0.0016f, .PeduncleSag = 70.0f, .AxisLength = 0.004f, .BranchCount = 3u, .BranchLength = 0.006f, .BranchAngle = 75.0f, .BranchSag = 40.0f, .BranchRadius = 0.0016f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x6A7A3Au),
        }),
        .TwigShare = 0.26f, .InsertionAngle = { 70.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xAEA396u), .FurrowPigment = DecodePigment(0x62564Au), .TwigPigment = DecodePigment(0x8A7660u), .StainPigment = DecodePigment(0x605446u),
        .LichenPigment = DecodePigment(0xC4C8BAu), .SapwoodPigment = DecodePigment(0xCDBFA4u), .StainElevation = 0.35f, .LichenCoverage = 0.26f,
    };
    Species.Vascular = { .PipeExponent = 2.35f, .TwigRadius = 0.0030f, .ShootsPerMetre = 2.0f, .BoleTaper = 0.08f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      CYPRESS SNAG
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateCypressSnag()
{
    TreeSpecies Species {};
    Species.Token          = "cypress_snag";
    Species.VernacularName = "Cypress snag";
    Species.BotanicalName  = "Taxodium distichum (dead)";
    Species.HabitSummary   = "Standing dead cypress: hollow broken top, snapped boughs and bark shed down to silver wood";
    Species.Assemblage     = "Conifers";

    CrownProfile Crown {};
    Crown.BareEnabled = true;
    Crown.Envelope    = { .Radius = { 4.0f, 0.7f }, .BasalFraction = 0.30f, .UpperFraction = 0.95f, .WidestFraction = 0.55f, .LowerReach = 0.65f, .UpperExponent = 5.0f, .Irregularity = 0.50f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.70f, 0.40f }, .DistalCrowding = 0.80f, .DistalBare = 0.05f, .ProximalAngle = { 84.0f, 14.0f }, .DistalAngle = { 62.0f, 16.0f }, .MinimumLength = 0.50f,
            .MaximumLength = 5.0f, .EpitonyBias = 0.0f, .AbortShare = 0.15f, .SnappedShare = 0.66f, .SnappedRetention = { 0.38f, 0.28f }, .StepLength = 0.13f,
            .Tropism = { .Sinuosity = 36.0f, .Wavelength = 1.1f, .CrookDensity = 0.55f, .CrookAngle = 34.0f, .ProximalLift = 6.0f, .MedialLift = -4.0f, .DistalLift = 4.0f,
                         .Plagiotropism = 0.25f, .CrowdingAvoidance = 16.0f, .InsertionRecoil = 0.8f },
        },
        {
            .Spacing = { 0.42f, 0.20f }, .ProximalBare = 0.24f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 62.0f, 14.0f }, .DistalAngle = { 44.0f, 12.0f },
            .LengthRatio = { 0.40f, 0.16f }, .MinimumLength = 0.24f, .MaximumLength = 1.8f, .AbortShare = 0.28f, .SnappedShare = 0.50f, .SnappedRetention = { 0.42f, 0.28f }, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 48.0f, .Wavelength = 0.6f, .CrookDensity = 0.8f, .CrookAngle = 30.0f, .MedialLift = -6.0f, .Plagiotropism = 0.4f, .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.6f },
        },
        {
            .Spacing = { 0.22f, 0.10f }, .ProximalBare = 0.18f, .ProximalAngle = { 56.0f, 14.0f }, .DistalAngle = { 42.0f, 12.0f }, .LengthRatio = { 0.42f, 0.16f }, .MinimumLength = 0.14f,
            .MaximumLength = 0.60f, .AbortShare = 0.35f, .SnappedShare = 0.15f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 55.0f, .Wavelength = 0.4f, .MedialLift = -10.0f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 12.5f, 2.8f }, .Radius = { 0.38f, 0.06f }, .LeanAngle = { 4.0f, 3.5f },
            .Tropism = { .Sinuosity = 2.8f, .Wavelength = 4.0f, .CrookDensity = 0.05f, .CrookAngle = 9.0f, .CrowdingAvoidance = 0.0f }, .Termination = LimbTermination::Hollow, .LobeCount = { 8.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.5f, 1.0f }, .RadiusRatio = { 0.42f, 0.10f }, .Emergence = 0.40f, .DescentLength = 1.10f, .ExposedShare = 0.55f, .Undulation = 0.07f, .Meander = 26.0f,
            .SectionAspect = 1.60f, .ForkShare = 0.70f, .ForkLevels = 2u,
        }),
        std::make_shared<PneumatophoreGrowth>(PneumatophoreProfile { .Count = { 11.0f, 5.0f }, .Distance = { 2.7f, 1.5f }, .Height = { 0.44f, 0.34f }, .Stoutness = 0.16f, .TwinShare = 0.30f }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(FormulateCypressButtress()),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.05f, .Frequency = 1.4f, .BurlHeight = 0.12f, .BurlShare = 0.10f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.011f, .Frequency = 14.0f, .Elongation = 11.0f, .CrackWidth = 0.20f, .FullRadius = 0.24f }),
        std::make_shared<BarkShedding>(SheddingProfile { .Thickness = 0.018f, .Coverage = 0.60f, .Frequency = 1.2f }),
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7C6E60u), .FurrowPigment = DecodePigment(0x46382Eu), .TwigPigment = DecodePigment(0xA2988Au), .StainPigment = DecodePigment(0x463C30u),
        .LichenPigment = DecodePigment(0x9AA08Cu), .SapwoodPigment = DecodePigment(0xBEB6A8u), .StainElevation = 0.90f, .LichenCoverage = 0.18f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0036f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.12f, .LimbSafety = 7.0f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     BLACK MANGROVE
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateBlackMangrove()
{
    TreeSpecies Species {};
    Species.Token          = "black_mangrove";
    Species.VernacularName = "Black mangrove";
    Species.BotanicalName  = "Avicennia germinans";
    Species.HabitSummary   = "Dark rounded tree standing in a carpet of hundreds of upright pencil roots";
    Species.Assemblage     = "Mangroves and figs";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 3.4f, 0.5f }, .BasalFraction = 0.30f, .WidestFraction = 0.46f, .LowerReach = 0.66f, .UpperExponent = 2.2f, .Irregularity = 0.34f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.36f, 0.15f }, .DistalCrowding = 0.70f, .DistalBare = 0.01f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 60.0f, 12.0f }, .DistalAngle = { 36.0f, 10.0f },
            .MinimumLength = 0.50f, .MaximumLength = 4.8f, .EpitonyBias = 0.0f, .AbortShare = 0.24f, .StepLength = 0.13f,
            .Tropism = { .Sinuosity = 36.0f, .Wavelength = 0.9f, .CrookDensity = 0.5f, .CrookAngle = 30.0f, .ProximalLift = 8.0f, .MedialLift = 2.0f, .DistalLift = 10.0f,
                         .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.6f },
        },
        {
            .Spacing = { 0.27f, 0.10f }, .ProximalBare = 0.24f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 56.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f },
            .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.5f, .MinimumLength = 0.28f, .MaximumLength = 1.8f, .AbortShare = 0.16f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 44.0f, .Wavelength = 0.6f, .CrookDensity = 0.6f, .CrookAngle = 26.0f, .ProximalLift = 6.0f, .MedialLift = 4.0f, .DistalLift = 12.0f,
                         .CrowdingAvoidance = 22.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.195f, 0.06f }, .ProximalBare = 0.18f, .Arrangement = LeafArrangement::Decussate, .ProximalAngle = { 52.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f },
            .LengthRatio = { 0.42f, 0.12f }, .MinimumLength = 0.15f, .MaximumLength = 0.50f, .AbortShare = 0.18f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 44.0f, .Wavelength = 0.35f, .ProximalLift = 10.0f, .MedialLift = 8.0f, .DistalLift = 18.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 8.6f, 1.2f }, .Radius = { 0.19f, 0.035f }, .LeanAngle = { 6.0f, 5.0f }, .StemCount = { 1.8f, 0.9f }, .StemElevation = { 0.65f, 0.35f }, .StemDivergence = { 28.0f, 7.0f },
            .Tropism = { .Sinuosity = 12.0f, .Wavelength = 1.8f, .CrookDensity = 0.22f, .CrookAngle = 18.0f, .ProximalLift = 2.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 6.0f, 1.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 3.0f, 0.9f }, .RadiusRatio = { 0.34f, 0.08f }, .Emergence = 0.12f, .DescentLength = 0.42f, .ExposedShare = 0.34f, .Undulation = 0.03f, .Meander = 22.0f,
            .SectionAspect = 1.1f, .ForkShare = 0.7f, .ForkLevels = 1u,
        }),
        std::make_shared<PneumatophoreGrowth>(PneumatophoreProfile
        {
            .Count = { 420.0f, 90.0f }, .Distance = { 2.3f, 2.0f }, .Height = { 0.21f, 0.11f }, .Stoutness = 0.008f, .TwinShare = 0.0f, .Slenderest = 0.0062f, .Crowding = 0.32f,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.10f, .FlareHeight = 0.30f, .ValleyDepth = 0.45f, .FluteClimb = 1.0f, .FluteDepth = 0.06f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.09f, .Frequency = 1.9f, .BurlHeight = 0.20f, .BurlShare = 0.18f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.011f, .Frequency = 17.0f, .Elongation = 1.5f, .CrackWidth = 0.20f, .FullRadius = 0.17f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.088f, .WidthRatio = 0.34f, .WidestPosition = 0.50f, .BasalShape = 0.95f, .TipShape = 0.95f, .PetioleLength = 0.012f, .PetioleRadius = 0.0014f, .FoldAngle = 13.0f,
            .CurlAngle = { 16.0f, 20.0f }, .Undulation = 0.02f, .SegmentCount = 5u,
        }),
        .Arrangement = LeafArrangement::Decussate, .LeavesPerTwig = { 11.0f, 3.0f }, .ReferenceLength = 0.26f, .BareFraction = 0.18f, .TipCrowding = 0.45f, .InsertionAngle = { 52.0f, 12.0f },
        .Scale = { 1.0f, 0.22f }, .LightOrientation = 0.42f, .HangAngle = 5.0f, .ShadeTolerance = 0.08f,
        .SunPigment = DecodePigment(0x647C50u), .ShadePigment = DecodePigment(0x30482Eu), .YoungPigment = DecodePigment(0x8CA062u), .SenescentPigment = DecodePigment(0xB49A3Cu),
        .SenescentShare = 0.03f, .PigmentVariation = 0.14f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x5C5048u), .FurrowPigment = DecodePigment(0x2C2420u), .TwigPigment = DecodePigment(0x7E7464u), .StainPigment = DecodePigment(0x4A4036u),
        .LichenPigment = DecodePigment(0x8E927Eu), .SapwoodPigment = DecodePigment(0xB49A78u), .StainElevation = 0.40f, .LichenCoverage = 0.14f,
    };
    Species.Vascular = { .PipeExponent = 2.35f, .TwigRadius = 0.0028f, .ShootsPerMetre = 2.2f, .BoleTaper = 0.14f, .StemSafety = 3.8f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  ATLANTIC WHITE CEDAR
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateWhiteCedar()
{
    TreeSpecies Species {};
    Species.Token          = "white_cedar";
    Species.VernacularName = "Atlantic white cedar";
    Species.BotanicalName  = "Chamaecyparis thyoides";
    Species.HabitSummary   = "Slim evergreen spire over a straight stringy bole, clothed in flat blue-green scale sprays";
    Species.Assemblage     = "Conifers";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 2.0f, 0.28f }, .BasalFraction = 0.24f, .WidestFraction = 0.12f, .LowerReach = 0.80f, .UpperExponent = 1.12f, .Irregularity = 0.28f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.125f, 0.05f }, .DistalCrowding = 0.45f, .DistalBare = 0.004f, .ProximalAngle = { 84.0f, 10.0f }, .DistalAngle = { 48.0f, 10.0f }, .MinimumLength = 0.22f,
            .MaximumLength = 3.0f, .EpitonyBias = 0.0f, .AbortShare = 0.05f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 18.0f, .Wavelength = 0.9f, .ProximalLift = -8.0f, .MedialLift = 4.0f, .DistalLift = 26.0f, .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.2f },
        },
        {
            .Spacing = { 0.125f, 0.04f }, .ProximalBare = 0.10f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 58.0f, 10.0f }, .DistalAngle = { 42.0f, 10.0f },
            .LengthRatio = { 0.48f, 0.12f }, .LengthSkew = 0.6f, .MinimumLength = 0.14f, .MaximumLength = 0.80f, .EpitonyBias = 0.3f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 26.0f, .Wavelength = 0.5f, .MedialLift = -6.0f, .DistalLift = 6.0f, .Plagiotropism = 0.4f, .CrowdingAvoidance = 0.0f },
        },
    };
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.08f, .UpperFraction = 0.26f };
    Stubs.Tiers =
    {
        {
            .Spacing = { 0.42f, 0.24f }, .ProximalAngle = { 88.0f, 12.0f }, .DistalAngle = { 82.0f, 12.0f }, .AbsoluteLength = { 0.9f, 0.4f }, .MinimumLength = 0.20f, .MaximumLength = 1.5f,
            .SnappedShare = 1.0f, .SnappedRetention = { 0.40f, 0.22f }, .StepLength = 0.07f, .Tropism = { .Sinuosity = 24.0f, .Wavelength = 0.6f, .MedialLift = -10.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 16.5f, 2.2f }, .Radius = { 0.215f, 0.035f }, .LeanAngle = { 1.4f, 1.4f },
            .Tropism = { .Sinuosity = 2.0f, .Wavelength = 5.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 6.0f, 1.5f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 1.7f, 0.7f }, .RadiusRatio = { 0.38f, 0.09f }, .Emergence = 0.18f, .DescentLength = 0.50f, .ExposedShare = 0.50f, .Undulation = 0.05f, .Meander = 28.0f,
            .SectionAspect = 1.25f, .ForkShare = 0.6f, .ForkLevels = 1u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.17f, .FlareHeight = 0.42f, .ValleyDepth = 0.50f, .FluteClimb = 1.6f, .FluteDepth = 0.07f, .Twist = 0.18f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.007f, .Frequency = 21.0f, .Elongation = 13.0f, .CrackWidth = 0.20f, .FullRadius = 0.18f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<ScaleSpray>(ScaleSprayProfile { .Length = 0.20f, .SideCount = 11u, .SideLength = 0.090f, .AxisWidth = 0.0080f }), .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 4.6f, 1.4f }, .ReferenceLength = 0.26f, .BareFraction = 0.02f,
        .TipCrowding = 0.10f, .InsertionAngle = { 44.0f, 12.0f }, .Scale = { 1.0f, 0.22f }, .LightOrientation = 0.60f, .HangAngle = 14.0f, .ShadeTolerance = 0.05f,
        .SunPigment = DecodePigment(0x5E7E58u), .ShadePigment = DecodePigment(0x34523Cu), .YoungPigment = DecodePigment(0x86A070u), .SenescentPigment = DecodePigment(0x8A6A3Cu),
        .SenescentShare = 0.03f, .PigmentVariation = 0.14f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8A7464u), .FurrowPigment = DecodePigment(0x543C30u), .TwigPigment = DecodePigment(0x6E5040u), .StainPigment = DecodePigment(0x4C4034u),
        .LichenPigment = DecodePigment(0xA6AC98u), .SapwoodPigment = DecodePigment(0xC2A888u), .StainElevation = 0.45f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.2f, .TwigRadius = 0.0020f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.40f, .StemSafety = 2.6f, .LimbSafety = 2.8f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      RIVER BIRCH
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateRiverBirch()
{
    TreeSpecies Species {};
    Species.Token          = "river_birch";
    Species.VernacularName = "River birch";
    Species.BotanicalName  = "Betula nigra";
    Species.HabitSummary   = "Two or three stems from one foot, salmon bark curling away in sheets, fine toothed foliage";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 4.4f, 0.6f }, .BasalFraction = 0.30f, .WidestFraction = 0.50f, .LowerReach = 0.58f, .UpperExponent = 2.0f, .Irregularity = 0.36f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.44f, 0.19f }, .DistalCrowding = 0.65f, .DistalBare = 0.01f, .ProximalAngle = { 52.0f, 10.0f }, .DistalAngle = { 32.0f, 9.0f }, .MinimumLength = 0.60f,
            .MaximumLength = 5.6f, .EpitonyBias = 0.0f, .StepLength = 0.15f,
            .Tropism = { .Sinuosity = 18.0f, .Wavelength = 1.4f, .CrookDensity = 0.14f, .CrookAngle = 20.0f, .ProximalLift = 5.0f, .MedialLift = -1.0f, .DistalLift = -6.0f,
                         .CrowdingAvoidance = 17.0f, .InsertionRecoil = 0.4f },
        },
        {
            .Spacing = { 0.19f, 0.07f }, .ProximalBare = 0.16f, .ProximalAngle = { 50.0f, 12.0f }, .DistalAngle = { 38.0f, 10.0f }, .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.5f,
            .MinimumLength = 0.32f, .MaximumLength = 2.2f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 28.0f, .Wavelength = 0.8f, .ProximalLift = 2.0f, .MedialLift = -6.0f, .DistalLift = -12.0f, .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.3f },
        },
        {
            .Spacing = { 0.145f, 0.05f }, .ProximalBare = 0.12f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 48.0f, 12.0f }, .DistalAngle = { 36.0f, 10.0f },
            .LengthRatio = { 0.44f, 0.14f }, .MinimumLength = 0.18f, .MaximumLength = 0.75f, .StepLength = 0.08f,
            .Tropism = { .Sinuosity = 32.0f, .Wavelength = 0.4f, .MedialLift = -14.0f, .DistalLift = -10.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 14.0f, 1.8f }, .Radius = { 0.245f, 0.04f }, .LeanAngle = { 4.0f, 3.0f }, .StemCount = { 2.5f, 0.9f }, .StemElevation = { 0.55f, 0.30f }, .StemDivergence = { 25.0f, 6.0f },
            .StemVigour = { 0.90f, 0.10f },
            .Tropism = { .Sinuosity = 6.0f, .Wavelength = 2.8f, .CrookDensity = 0.08f, .CrookAngle = 12.0f, .ProximalLift = 2.6f, .MedialLift = 1.0f, .CrowdingAvoidance = 0.0f },
            .LobeCount = { 6.0f, 1.5f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.3f, 0.9f }, .RadiusRatio = { 0.34f, 0.08f }, .Emergence = 0.20f, .DescentLength = 0.60f, .ExposedShare = 0.50f, .Undulation = 0.05f, .Meander = 34.0f,
            .SectionAspect = 1.25f, .ForkShare = 0.7f, .ForkLevels = 2u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.18f, .FlareHeight = 0.45f, .ValleyDepth = 0.48f, .FluteClimb = 1.3f, .FluteDepth = 0.05f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.05f, .Frequency = 1.5f, .BurlHeight = 0.12f, .BurlShare = 0.10f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.006f, .Frequency = 15.0f, .Elongation = 1.3f, .CrackWidth = 0.15f, .FullRadius = 0.22f }),
        std::make_shared<BarkShedding>(SheddingProfile { .Thickness = 0.012f, .Coverage = 0.46f, .Frequency = 4.2f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.070f, .WidthRatio = 0.66f, .WidestPosition = 0.36f, .BasalShape = 1.05f, .TipShape = 1.20f, .PetioleLength = 0.013f, .PetioleRadius = 0.0007f, .FoldAngle = 14.0f,
            .CurlAngle = { 22.0f, 24.0f }, .Undulation = 0.03f, .ToothDepth = 0.075f, .SegmentCount = 8u,
        }),
        .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 14.0f, 3.0f }, .ReferenceLength = 0.42f, .BareFraction = 0.10f, .TipCrowding = 0.10f, .InsertionAngle = { 56.0f, 14.0f },
        .Scale = { 1.0f, 0.24f }, .LightOrientation = 0.62f, .HangAngle = 20.0f, .ShadeTolerance = 0.08f,
        .SunPigment = DecodePigment(0x7C9A42u), .ShadePigment = DecodePigment(0x42652Cu), .YoungPigment = DecodePigment(0xA2B85Au), .SenescentPigment = DecodePigment(0xD0AC38u),
        .SenescentShare = 0.04f, .PigmentVariation = 0.15f,
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7A6456u), .FurrowPigment = DecodePigment(0x46362Eu), .TwigPigment = DecodePigment(0x6A4234u), .StainPigment = DecodePigment(0x4E4236u),
        .LichenPigment = DecodePigment(0xAAAE9Cu), .SapwoodPigment = DecodePigment(0xD8AE90u), .StainElevation = 0.45f, .LichenCoverage = 0.10f,
    };
    Species.Vascular = { .PipeExponent = 2.25f, .TwigRadius = 0.0020f, .ShootsPerMetre = 2.4f, .BoleTaper = 0.22f, .StemSafety = 3.4f, .LimbSafety = 3.5f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     WATER HICKORY
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateWaterHickory()
{
    TreeSpecies Species {};
    Species.Token          = "water_hickory";
    Species.VernacularName = "Water hickory";
    Species.BotanicalName  = "Carya aquatica";
    Species.HabitSummary   = "Tall floodplain tree with long shaggy plates and drooping compound leaves of many leaflets";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 5.0f, 0.7f }, .BasalFraction = 0.42f, .WidestFraction = 0.50f, .LowerReach = 0.56f, .UpperExponent = 2.2f, .Irregularity = 0.36f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.50f, 0.22f }, .DistalCrowding = 0.70f, .DistalBare = 0.01f, .ProximalAngle = { 62.0f, 12.0f }, .DistalAngle = { 36.0f, 10.0f }, .MinimumLength = 0.80f,
            .MaximumLength = 7.0f, .EpitonyBias = 0.0f, .StepLength = 0.17f,
            .Tropism = { .Sinuosity = 22.0f, .Wavelength = 1.6f, .CrookDensity = 0.22f, .CrookAngle = 26.0f, .ProximalLift = 7.0f, .MedialLift = 1.0f, .DistalLift = 4.0f,
                         .CrowdingAvoidance = 18.0f, .InsertionRecoil = 0.5f },
        },
        {
            .Spacing = { 0.38f, 0.15f }, .ProximalBare = 0.22f, .ProximalAngle = { 56.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f }, .LengthRatio = { 0.42f, 0.12f }, .LengthSkew = 0.5f,
            .MinimumLength = 0.45f, .MaximumLength = 2.6f, .StepLength = 0.13f,
            .Tropism = { .Sinuosity = 34.0f, .Wavelength = 0.9f, .CrookDensity = 0.35f, .CrookAngle = 24.0f, .ProximalLift = 4.0f, .DistalLift = 7.0f, .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.4f },
        },
        {
            .Spacing = { 0.24f, 0.08f }, .ProximalBare = 0.20f, .ProximalAngle = { 52.0f, 12.0f }, .DistalAngle = { 38.0f, 10.0f }, .LengthRatio = { 0.36f, 0.12f }, .MinimumLength = 0.22f,
            .MaximumLength = 0.65f, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 34.0f, .Wavelength = 0.5f, .ProximalLift = 8.0f, .MedialLift = 4.0f, .DistalLift = 10.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 20.0f, 2.4f }, .Radius = { 0.33f, 0.05f }, .LeanAngle = { 2.0f, 2.0f },
            .Tropism = { .Sinuosity = 3.4f, .Wavelength = 4.0f, .CrookDensity = 0.05f, .CrookAngle = 10.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 6.0f, 1.5f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.6f, 1.0f }, .RadiusRatio = { 0.42f, 0.09f }, .Emergence = 0.38f, .DescentLength = 0.80f, .ExposedShare = 0.48f, .Undulation = 0.05f, .Meander = 24.0f,
            .SectionAspect = 1.70f, .ForkShare = 0.65f, .ForkLevels = 1u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.36f, .FlareHeight = 0.80f, .ValleyDepth = 0.55f, .FluteClimb = 2.0f, .FluteDepth = 0.09f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.04f, .Frequency = 1.3f, .BurlHeight = 0.10f, .BurlShare = 0.10f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.018f, .Frequency = 9.0f, .Elongation = 7.0f, .CrackWidth = 0.24f, .FullRadius = 0.25f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<PinnateLeaf>(PinnateProfile
        {
            .Leaflet = { .Length = 0.105f, .WidthRatio = 0.24f, .WidestPosition = 0.36f, .BasalShape = 0.85f, .TipShape = 1.30f, .PetioleLength = 0.0f, .FoldAngle = 14.0f, .CurlAngle = { 26.0f, 22.0f },
                         .SideCurve = 24.0f, .Undulation = 0.03f, .SegmentCount = 4u },
            .PairCount = 5u, .RachisLength = 0.23f, .PetioleLength = 0.055f, .CurlAngle = { 46.0f, 24.0f },
        }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 5.0f, 1.5f }, .ReferenceLength = 0.36f, .BareFraction = 0.30f, .TipCrowding = 0.70f, .InsertionAngle = { 58.0f, 14.0f },
        .Scale = { 1.0f, 0.20f }, .LightOrientation = 0.62f, .HangAngle = 24.0f, .ShadeTolerance = 0.08f,
        .SunPigment = DecodePigment(0x708C38u), .ShadePigment = DecodePigment(0x3A5A28u), .YoungPigment = DecodePigment(0x98AE50u), .SenescentPigment = DecodePigment(0xC49A30u),
        .SenescentShare = 0.04f, .PigmentVariation = 0.15f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0155f, .Elongation = 1.25f, .Ridges = 0.08f, .RipeShare = 0.35f, .Pigment = DecodePigment(0x6E8A3Cu), .RipePigment = DecodePigment(0x5A4632u), .CalyxPigment = DecodePigment(0x5A5A34u) },
            .PeduncleLength = { 0.012f, 0.004f }, .PeduncleRadius = 0.0022f, .PeduncleSag = 70.0f, .AxisLength = 0.004f, .BranchCount = 3u, .BranchLength = 0.014f, .BranchAngle = 50.0f, .BranchSag = 40.0f, .BranchRadius = 0.0022f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x6A5E3Au),
        }),
        .TwigShare = 0.12f, .InsertionAngle = { 60.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8E8478u), .FurrowPigment = DecodePigment(0x443A32u), .TwigPigment = DecodePigment(0x745844u), .StainPigment = DecodePigment(0x4C443Au),
        .LichenPigment = DecodePigment(0xAEB4A2u), .SapwoodPigment = DecodePigment(0xC8B498u), .StainElevation = 0.70f, .LichenCoverage = 0.26f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0032f, .ShootsPerMetre = 2.4f, .BoleTaper = 0.28f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       POND APPLE
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulatePondApple()
{
    TreeSpecies Species {};
    Species.Token          = "pond_apple";
    Species.VernacularName = "Pond apple";
    Species.BotanicalName  = "Annona glabra";
    Species.HabitSummary   = "Low crooked tree of deep sloughs with a swollen foot, glossy leaves and heavy yellow-green fruit";
    Species.Assemblage     = "Broadleaf trees";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 3.1f, 0.45f }, .BasalFraction = 0.26f, .WidestFraction = 0.42f, .LowerReach = 0.74f, .UpperExponent = 2.3f, .Irregularity = 0.36f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.33f, 0.15f }, .DistalCrowding = 0.75f, .DistalBare = 0.01f, .ProximalAngle = { 66.0f, 12.0f }, .DistalAngle = { 42.0f, 12.0f }, .MinimumLength = 0.50f,
            .MaximumLength = 4.6f, .EpitonyBias = 0.1f, .StepLength = 0.12f,
            .Tropism = { .Sinuosity = 42.0f, .Wavelength = 1.0f, .CrookDensity = 0.6f, .CrookAngle = 34.0f, .ProximalLift = 6.0f, .DistalLift = 12.0f, .CrowdingAvoidance = 20.0f, .InsertionRecoil = 0.8f },
        },
        {
            .Spacing = { 0.20f, 0.08f }, .ProximalBare = 0.20f, .ProximalAngle = { 58.0f, 12.0f }, .DistalAngle = { 42.0f, 12.0f }, .LengthRatio = { 0.44f, 0.13f }, .LengthSkew = 0.5f,
            .MinimumLength = 0.32f, .MaximumLength = 1.8f, .StepLength = 0.10f,
            .Tropism = { .Sinuosity = 46.0f, .Wavelength = 0.6f, .CrookDensity = 0.7f, .CrookAngle = 28.0f, .ProximalLift = 6.0f, .DistalLift = 12.0f, .CrowdingAvoidance = 22.0f, .InsertionRecoil = 0.6f },
        },
        {
            .Spacing = { 0.125f, 0.04f }, .ProximalBare = 0.16f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 54.0f, 12.0f }, .DistalAngle = { 40.0f, 12.0f },
            .LengthRatio = { 0.42f, 0.13f }, .MinimumLength = 0.18f, .MaximumLength = 0.60f, .StepLength = 0.08f,
            .Tropism = { .Sinuosity = 40.0f, .Wavelength = 0.4f, .ProximalLift = 6.0f, .DistalLift = 10.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 7.2f, 0.9f }, .Radius = { 0.170f, 0.03f }, .LeanAngle = { 10.0f, 7.0f }, .StemCount = { 1.7f, 0.9f }, .StemElevation = { 0.80f, 0.35f }, .StemDivergence = { 34.0f, 8.0f },
            .Tropism = { .Sinuosity = 17.0f, .Wavelength = 1.4f, .CrookDensity = 0.35f, .CrookAngle = 24.0f, .ProximalLift = 4.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 7.0f, 1.5f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 1.7f, 0.7f }, .RadiusRatio = { 0.46f, 0.10f }, .Emergence = 0.20f, .DescentLength = 0.48f, .ExposedShare = 0.48f, .Undulation = 0.05f, .Meander = 40.0f,
            .SectionAspect = 1.35f, .ForkShare = 0.75f, .ForkLevels = 2u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.17f, .SwellHeight = 0.95f, .ShoulderShape = 1.2f, .LobeModulation = 0.30f, .BellyFraction = 0.14f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.08f, .Frequency = 1.9f, .BurlHeight = 0.20f, .BurlShare = 0.16f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.006f, .Frequency = 18.0f, .Elongation = 2.4f, .CrackWidth = 0.16f, .FullRadius = 0.16f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<SimpleLamina>(LaminaProfile
        {
            .Length = 0.112f, .WidthRatio = 0.48f, .WidestPosition = 0.44f, .BasalShape = 0.80f, .TipShape = 1.08f, .PetioleLength = 0.016f, .PetioleRadius = 0.0014f, .FoldAngle = 24.0f,
            .CurlAngle = { 20.0f, 20.0f }, .Undulation = 0.02f, .SegmentCount = 6u,
        }),
        .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 9.0f, 2.5f }, .ReferenceLength = 0.34f, .BareFraction = 0.14f, .TipCrowding = 0.20f, .InsertionAngle = { 56.0f, 12.0f },
        .Scale = { 1.0f, 0.22f }, .LightOrientation = 0.55f, .HangAngle = 12.0f, .ShadeTolerance = 0.08f,
        .SunPigment = DecodePigment(0x688A34u), .ShadePigment = DecodePigment(0x305424u), .YoungPigment = DecodePigment(0x9AB450u), .SenescentPigment = DecodePigment(0xC4A83Au),
        .SenescentShare = 0.03f, .PigmentVariation = 0.13f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.046f, .Elongation = 1.14f, .RipeShare = 0.55f, .Pigment = DecodePigment(0x96A848u), .RipePigment = DecodePigment(0xCEAE46u), .CalyxPigment = DecodePigment(0x6E7A36u) },
            .PeduncleLength = { 0.022f, 0.008f }, .PeduncleRadius = 0.0030f, .PeduncleSag = 70.0f, .AxisLength = 0.004f, .BranchCount = 1u, .BranchLength = 0.004f, .BranchAngle = 0.0f, .BranchSag = 40.0f, .BranchRadius = 0.0030f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .StalkPigment = DecodePigment(0x6E6A3Cu),
        }),
        .TwigShare = 0.045f, .InsertionAngle = { 80.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8A7C6Eu), .FurrowPigment = DecodePigment(0x4A3C32u), .TwigPigment = DecodePigment(0x7C6048u), .StainPigment = DecodePigment(0x52463Au),
        .LichenPigment = DecodePigment(0xB2B8A8u), .SapwoodPigment = DecodePigment(0xC4AC88u), .StainElevation = 0.55f, .LichenCoverage = 0.30f,
    };
    Species.Vascular = { .PipeExponent = 2.35f, .TwigRadius = 0.0028f, .ShootsPerMetre = 2.0f, .BoleTaper = 0.12f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SABAL PALMETTO
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateSabalPalmetto()
{
    TreeSpecies Species {};
    Species.Token          = "sabal_palmetto";
    Species.VernacularName = "Sabal palmetto";
    Species.BotanicalName  = "Sabal palmetto";
    Species.HabitSummary   = "Booted bole below a dense globe of arching costapalmate fans, with long sprays of black berries";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 9.0f, 2.6f }, .Radius = { 0.180f, 0.022f }, .TipShare = 0.88f, .LeanAngle = { 4.0f, 5.0f },
            .Tropism = { .Sinuosity = 4.0f, .Wavelength = 3.4f, .ProximalLift = 1.2f, .MedialLift = 1.6f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 46.0f, 10.0f }, .Elevation = { 0.20f, 0.10f }, .Reach = { 0.44f, 0.10f }, .Radius = { 0.0085f, 0.002f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.09f, .SwellHeight = 0.60f, .ShoulderShape = 1.1f, .LobeModulation = 0.05f }),
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.055f, .BootStart = 0.45f, .Pitch = 0.15f, .BootCount = 7.0f, .RingDepth = 0.006f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.025f, .Frequency = 0.9f, .BurlHeight = 0.0f, .BurlShare = 0.0f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FanFrond>(FanProfile
        {
            .PetioleLength = { 1.30f, 0.28f }, .PetioleRadius = 0.017f, .PetioleSag = 18.0f, .CostaLength = 0.62f, .CostaCurl = 66.0f, .SegmentCount = 58u, .SegmentLength = 0.98f, .FanSpread = 136.0f, .FusedShare = 0.40f,
            .TipDroop = 62.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 44.0f, 6.0f }, .ReferenceLength = 0.75f, .BareFraction = 0.10f, .InsertionAngle = { 78.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x7C9450u), .ShadePigment = DecodePigment(0x4A6638u), .YoungPigment = DecodePigment(0x96AA58u),
        .SenescentPigment = DecodePigment(0xA88A54u), .SenescentShare = 0.09f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0052f, .Elongation = 1.0f, .RipeShare = 0.85f, .Pigment = DecodePigment(0x7E8A4Au), .RipePigment = DecodePigment(0x23201Fu), .CalyxPigment = DecodePigment(0x5A5A34u) },
            .PeduncleLength = { 0.95f, 0.15f }, .PeduncleRadius = 0.014f, .PeduncleSag = 105.0f, .AxisLength = 1.05f, .BranchCount = 30u, .BranchLength = 0.36f, .BranchAngle = 48.0f, .BranchSag = 70.0f,
            .FruitsPerBranch = { 24.0f, 5.0f }, .StalkPigment = DecodePigment(0x9A9A5Au),
        }),
        .CrownClusters = { 5.0f, 2.0f }, .CrownDepth = { 0.30f, 0.12f }, .InsertionAngle = { 46.0f, 12.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x9C907Cu), .FurrowPigment = DecodePigment(0x5E5244u), .TwigPigment = DecodePigment(0x9C907Cu), .StainPigment = DecodePigment(0x5A5040u), .LichenPigment = DecodePigment(0xB4B8A4u),
        .SapwoodPigment = DecodePigment(0xC0AC88u), .StainElevation = 0.30f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0040f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 1.2f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     DWARF PALMETTO
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateDwarfPalmetto()
{
    TreeSpecies Species {};
    Species.Token          = "dwarf_palmetto";
    Species.VernacularName = "Dwarf palmetto";
    Species.BotanicalName  = "Sabal minor";
    Species.HabitSummary   = "Trunkless palm of flooded bottomland: stiff blue-green fans from the mud and tall wands of black fruit";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 0.30f, 0.06f }, .Radius = { 0.100f, 0.012f }, .TipShare = 0.95f, .LeanAngle = { 3.0f, 3.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 30.0f, 6.0f }, .Elevation = { 0.17f, 0.02f }, .Reach = { 0.34f, 0.08f }, .Radius = { 0.0060f, 0.0015f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.030f, .BootStart = 0.0f, .Pitch = 0.06f, .BootCount = 7.0f, .RingDepth = 0.0f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FanFrond>(FanProfile
        {
            .PetioleLength = { 0.72f, 0.14f }, .PetioleRadius = 0.0105f, .PetioleSag = 8.0f, .CostaLength = 0.16f, .CostaCurl = 14.0f, .SegmentCount = 36u, .SegmentLength = 0.72f, .FanSpread = 118.0f, .FusedShare = 0.42f,
            .TipDroop = 20.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 13.0f, 3.0f }, .ReferenceLength = 0.30f, .BareFraction = 0.10f, .InsertionAngle = { 46.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.20f, .HangAngle = 0.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x6E8E5Cu), .ShadePigment = DecodePigment(0x42603Eu), .YoungPigment = DecodePigment(0x8CA866u),
        .SenescentPigment = DecodePigment(0xA08A54u), .SenescentShare = 0.08f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0046f, .Elongation = 1.0f, .RipeShare = 0.85f, .Pigment = DecodePigment(0x7E8A4Au), .RipePigment = DecodePigment(0x211D1Eu), .CalyxPigment = DecodePigment(0x5A5A34u) },
            .PeduncleLength = { 1.05f, 0.18f }, .PeduncleRadius = 0.0085f, .PeduncleSag = 24.0f, .AxisLength = 0.75f, .BranchCount = 13u, .BranchLength = 0.24f, .BranchAngle = 44.0f, .BranchSag = 40.0f, .BranchRadius = 0.0018f,
            .FruitsPerBranch = { 17.0f, 4.0f }, .StalkPigment = DecodePigment(0x7E8A4Eu),
        }),
        .CrownClusters = { 2.4f, 1.0f }, .CrownDepth = { 0.05f, 0.03f }, .InsertionAngle = { 12.0f, 7.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7A6A54u), .FurrowPigment = DecodePigment(0x4A3E32u), .TwigPigment = DecodePigment(0x7A6A54u), .StainPigment = DecodePigment(0x4A4034u), .LichenPigment = DecodePigment(0xA0A48Eu),
        .SapwoodPigment = DecodePigment(0xB09A78u), .StainElevation = 0.30f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0040f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 1.2f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PAUROTIS PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulatePaurotisPalm()
{
    TreeSpecies Species {};
    Species.Token          = "paurotis_palm";
    Species.VernacularName = "Paurotis palm";
    Species.BotanicalName  = "Acoelorraphe wrightii";
    Species.HabitSummary   = "Everglades clump of many slender fibre-wrapped stems, small stiff fans and orange fruit turning black";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 5.0f, 0.9f }, .Radius = { 0.054f, 0.006f }, .TipShare = 0.95f, .StemCount = { 11.0f, 3.0f }, .ClumpRadius = 0.62f, .YoungestShare = 0.28f, .LeanAngle = { 5.0f, 4.0f },
            .Tropism = { .Sinuosity = 6.0f, .Wavelength = 2.2f, .ProximalLift = 2.4f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 16.0f, 4.0f }, .Elevation = { 0.17f, 0.03f }, .Reach = { 0.27f, 0.05f }, .Radius = { 0.0055f, 0.0012f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.022f, .BootStart = 0.08f, .Pitch = 0.075f, .BootCount = 5.0f, .RingDepth = 0.003f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FanFrond>(FanProfile
        {
            .PetioleLength = { 0.62f, 0.12f }, .PetioleRadius = 0.0075f, .PetioleSag = 10.0f, .CostaLength = 0.03f, .CostaCurl = 4.0f, .SegmentCount = 34u, .SegmentLength = 0.52f, .FanSpread = 112.0f, .FusedShare = 0.40f,
            .TipDroop = 16.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 17.0f, 3.0f }, .ReferenceLength = 0.42f, .BareFraction = 0.10f, .InsertionAngle = { 68.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x74964Au), .ShadePigment = DecodePigment(0x44682Fu), .YoungPigment = DecodePigment(0x92B058u),
        .SenescentPigment = DecodePigment(0xA08850u), .SenescentShare = 0.10f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0042f, .Elongation = 1.0f, .RipeShare = 0.4f, .Pigment = DecodePigment(0xC87A2Cu), .RipePigment = DecodePigment(0x2A1E1Cu), .CalyxPigment = DecodePigment(0x7A7A3Cu) },
            .PeduncleLength = { 0.42f, 0.08f }, .PeduncleRadius = 0.0060f, .PeduncleSag = 62.0f, .AxisLength = 0.46f, .BranchCount = 20u, .BranchLength = 0.24f, .BranchAngle = 46.0f, .BranchSag = 54.0f, .BranchRadius = 0.0015f,
            .FruitsPerBranch = { 20.0f, 4.0f }, .StalkPigment = DecodePigment(0xA89A54u),
        }),
        .CrownClusters = { 2.4f, 1.2f }, .CrownDepth = { 0.16f, 0.08f }, .InsertionAngle = { 44.0f, 10.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7E6650u), .FurrowPigment = DecodePigment(0x46362Au), .TwigPigment = DecodePigment(0x7E6650u), .StainPigment = DecodePigment(0x4A4034u), .LichenPigment = DecodePigment(0x9AA08Au),
        .SapwoodPigment = DecodePigment(0xB09A78u), .StainElevation = 0.30f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0030f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 0.9f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       ROYAL PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateRoyalPalm()
{
    TreeSpecies Species {};
    Species.Token          = "royal_palm";
    Species.VernacularName = "Florida royal palm";
    Species.BotanicalName  = "Roystonea regia";
    Species.HabitSummary   = "Swamp-hammock giant: pale column with a gentle bulge, glossy green crownshaft, plumes and red-purple fruit";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 16.0f, 2.6f }, .Radius = { 0.235f, 0.025f }, .TipShare = 0.74f, .LeanAngle = { 1.2f, 1.2f },
            .Tropism = { .Sinuosity = 1.2f, .Wavelength = 5.0f, .CrowdingAvoidance = 0.0f },
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.10f, .SwellHeight = 0.90f, .ShoulderShape = 1.1f, .LobeModulation = 0.05f }),
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.0f, .BootStart = 2.0f, .Pitch = 0.24f, .BootCount = 6.0f, .RingDepth = 0.004f }),
        std::make_shared<MedialSwelling>(MedialProfile { .Swell = 0.20f, .Centre = 0.42f, .Extent = 0.24f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.025f, .Frequency = 0.9f, .BurlHeight = 0.0f, .BurlShare = 0.0f }),
        std::make_shared<Crownshaft>(CrownshaftProfile { .Length = 1.70f, .Bulge = 0.26f, .Waist = 0.26f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FeatherFrond>(FeatherProfile
        {
            .PetioleLength = { 0.26f, 0.05f }, .PetioleRadius = 0.034f, .RachisLength = 3.85f, .RachisSag = { 98.0f, 16.0f }, .LeafletPairs = 136u, .LeafletLength = 0.80f, .LeafletWidth = 0.034f, .FootShare = 0.62f, .LeafletAngle = 60.0f,
            .LeafletLift = 0.10f, .LeafletSag = 66.0f, .PlaneSpread = 46.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 16.0f, 2.0f }, .ReferenceLength = 0.34f, .BareFraction = 0.10f, .InsertionAngle = { 66.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x6A9440u), .ShadePigment = DecodePigment(0x38602Eu), .YoungPigment = DecodePigment(0x92B454u),
        .SenescentPigment = DecodePigment(0xA8905Cu), .SenescentShare = 0.05f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0074f, .Elongation = 1.12f, .RipeShare = 0.65f, .Pigment = DecodePigment(0x8E9A4Au), .RipePigment = DecodePigment(0x5A2030u), .CalyxPigment = DecodePigment(0x6A7A3Au) },
            .PeduncleLength = { 0.14f, 0.03f }, .PeduncleRadius = 0.026f, .PeduncleSag = 34.0f, .AxisLength = 0.40f, .BranchCount = 44u, .BranchLength = 0.62f, .BranchAngle = 58.0f, .BranchSag = 104.0f, .BranchRadius = 0.0028f,
            .FruitsPerBranch = { 27.0f, 5.0f }, .BractLength = 0.95f, .StalkPigment = DecodePigment(0xC0B878u), .BractPigment = DecodePigment(0x8A7A4Eu),
        }),
        .CrownClusters = { 3.0f, 0.9f }, .CrownDepth = { 1.80f, 0.03f }, .InsertionAngle = { 62.0f, 6.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xC4BEB2u), .FurrowPigment = DecodePigment(0x8E867Au), .TwigPigment = DecodePigment(0xC4BEB2u), .StainPigment = DecodePigment(0x7A7264u), .LichenPigment = DecodePigment(0xD2D4CAu),
        .SapwoodPigment = DecodePigment(0xD0C4A8u), .SheathPigment = DecodePigment(0x5C8E3Au), .StainElevation = 0.45f, .LichenCoverage = 0.30f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0050f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 0.9f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       AÇAÍ PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateAcaiPalm()
{
    TreeSpecies Species {};
    Species.Token          = "acai_palm";
    Species.VernacularName = "Açaí palm";
    Species.BotanicalName  = "Euterpe oleracea";
    Species.HabitSummary   = "Floodplain clump of slim leaning stems with olive crownshafts, drooping feathers and purple-black tassels";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 11.0f, 1.8f }, .Radius = { 0.068f, 0.007f }, .TipShare = 0.80f, .StemCount = { 5.4f, 1.6f }, .ClumpRadius = 0.55f, .YoungestShare = 0.34f, .LeanAngle = { 4.0f, 3.0f },
            .Tropism = { .Sinuosity = 3.0f, .Wavelength = 3.4f, .ProximalLift = 0.9f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 34.0f, 8.0f }, .Elevation = { 0.22f, 0.07f }, .Reach = { 0.30f, 0.06f }, .Radius = { 0.0075f, 0.0018f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.035f, .SwellHeight = 0.40f, .ShoulderShape = 1.1f, .LobeModulation = 0.05f }),
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.0f, .BootStart = 2.0f, .Pitch = 0.16f, .BootCount = 6.0f, .RingDepth = 0.0035f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.025f, .Frequency = 0.9f, .BurlHeight = 0.0f, .BurlShare = 0.0f }),
        std::make_shared<Crownshaft>(CrownshaftProfile { .Length = 1.00f, .Bulge = 0.22f, .Waist = 0.24f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FeatherFrond>(FeatherProfile
        {
            .PetioleLength = { 0.24f, 0.05f }, .PetioleRadius = 0.0145f, .RachisLength = 2.05f, .RachisSag = { 74.0f, 14.0f }, .LeafletPairs = 64u, .LeafletLength = 0.68f, .LeafletWidth = 0.030f, .FootShare = 0.70f, .LeafletAngle = 72.0f,
            .LeafletLift = 0.04f, .LeafletSag = 92.0f, .PlaneSpread = 5.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 10.0f, 2.0f }, .ReferenceLength = 0.20f, .BareFraction = 0.10f, .InsertionAngle = { 64.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x628E3Cu), .ShadePigment = DecodePigment(0x36602Cu), .YoungPigment = DecodePigment(0x9AB458u),
        .SenescentPigment = DecodePigment(0xA8905Cu), .SenescentShare = 0.04f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0064f, .Elongation = 1.0f, .RipeShare = 0.75f, .Pigment = DecodePigment(0x7E9048u), .RipePigment = DecodePigment(0x2C1A34u), .CalyxPigment = DecodePigment(0x6A5A3Au) },
            .PeduncleLength = { 0.05f, 0.01f }, .PeduncleRadius = 0.013f, .PeduncleSag = 20.0f, .AxisLength = 0.26f, .BranchCount = 42u, .BranchLength = 0.56f, .BranchAngle = 62.0f, .BranchSag = 118.0f, .BranchRadius = 0.0021f,
            .FruitsPerBranch = { 27.0f, 5.0f }, .BractLength = 0.62f, .StalkPigment = DecodePigment(0xA88A5Au), .BractPigment = DecodePigment(0x8E7650u),
        }),
        .CrownClusters = { 2.4f, 0.9f }, .CrownDepth = { 1.05f, 0.03f }, .InsertionAngle = { 60.0f, 8.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xA8A092u), .FurrowPigment = DecodePigment(0x726A5Eu), .TwigPigment = DecodePigment(0xA8A092u), .StainPigment = DecodePigment(0x5E5648u), .LichenPigment = DecodePigment(0xC4C8BAu),
        .SapwoodPigment = DecodePigment(0xC8BA9Au), .SheathPigment = DecodePigment(0x7E8440u), .StainElevation = 0.45f, .LichenCoverage = 0.34f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0040f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 0.8f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      MORICHE PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateMorichePalm()
{
    TreeSpecies Species {};
    Species.Token          = "moriche_palm";
    Species.VernacularName = "Moriche palm";
    Species.BotanicalName  = "Mauritia flexuosa";
    Species.HabitSummary   = "Lord of Amazonian palm swamps: smooth column, enormous round fans, a dead skirt and scaly chestnut fruit";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 14.0f, 2.6f }, .Radius = { 0.200f, 0.022f }, .TipShare = 0.94f, .LeanAngle = { 1.6f, 1.6f },
            .Tropism = { .Sinuosity = 1.6f, .Wavelength = 5.0f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 40.0f, 8.0f }, .Elevation = { 0.20f, 0.06f }, .Reach = { 0.46f, 0.08f }, .Radius = { 0.0085f, 0.002f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.07f, .SwellHeight = 0.55f, .ShoulderShape = 1.1f, .LobeModulation = 0.05f }),
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.030f, .BootStart = 0.93f, .Pitch = 0.30f, .BootCount = 5.0f, .RingDepth = 0.005f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.025f, .Frequency = 0.9f, .BurlHeight = 0.0f, .BurlShare = 0.0f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FanFrond>(FanProfile
        {
            .PetioleLength = { 2.35f, 0.34f }, .PetioleRadius = 0.029f, .PetioleSag = 16.0f, .CostaLength = 0.34f, .CostaCurl = 34.0f, .SegmentCount = 82u, .SegmentLength = 1.70f, .FanSpread = 166.0f, .FusedShare = 0.24f,
            .TipDroop = 64.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 23.0f, 3.0f }, .ReferenceLength = 0.85f, .BareFraction = 0.10f, .InsertionAngle = { 76.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x6A8E3Eu), .ShadePigment = DecodePigment(0x3C602Cu), .YoungPigment = DecodePigment(0x92AE54u),
        .SenescentPigment = DecodePigment(0x96703Eu), .SenescentShare = 0.17f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0250f, .Elongation = 1.18f, .ScaleRelief = 0.035f, .RipeShare = 0.75f, .Pigment = DecodePigment(0x8A6A34u), .RipePigment = DecodePigment(0x7C3420u), .CalyxPigment = DecodePigment(0x5A4A2Cu) },
            .PeduncleLength = { 0.62f, 0.10f }, .PeduncleRadius = 0.030f, .PeduncleSag = 78.0f, .AxisLength = 1.55f, .BranchCount = 26u, .BranchLength = 0.62f, .BranchAngle = 66.0f, .BranchSag = 96.0f, .BranchRadius = 0.0065f,
            .FruitsPerBranch = { 9.0f, 2.0f }, .StalkPigment = DecodePigment(0x8E6A3Eu),
        }),
        .CrownClusters = { 4.0f, 1.2f }, .CrownDepth = { 0.45f, 0.12f }, .InsertionAngle = { 60.0f, 8.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xA89E90u), .FurrowPigment = DecodePigment(0x6E665Au), .TwigPigment = DecodePigment(0xA89E90u), .StainPigment = DecodePigment(0x5E564Au), .LichenPigment = DecodePigment(0xC0C4B4u),
        .SapwoodPigment = DecodePigment(0xC4B492u), .StainElevation = 0.40f, .LichenCoverage = 0.26f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0050f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 1.0f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       NIPA PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateNipaPalm()
{
    TreeSpecies Species {};
    Species.Token          = "nipa_palm";
    Species.VernacularName = "Nipa palm";
    Species.BotanicalName  = "Nypa fruticans";
    Species.HabitSummary   = "Mangrove palm without a trunk: towering upright feathers from the tidal mud and football-sized fruit heads";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 0.34f, 0.06f }, .Radius = { 0.170f, 0.020f }, .TipShare = 0.95f, .StemCount = { 4.0f, 1.2f }, .ClumpRadius = 1.10f, .YoungestShare = 0.80f, .LeanAngle = { 4.0f, 4.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 34.0f, 8.0f }, .Elevation = { 0.17f, 0.03f }, .Reach = { 0.42f, 0.10f }, .Radius = { 0.0080f, 0.002f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.045f, .BootStart = 0.0f, .Pitch = 0.10f, .BootCount = 5.0f, .RingDepth = 0.0f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FeatherFrond>(FeatherProfile
        {
            .PetioleLength = { 1.00f, 0.15f }, .PetioleRadius = 0.038f, .RachisLength = 4.70f, .RachisSag = { 34.0f, 14.0f }, .RachisTwist = 0.7f, .LeafletPairs = 66u, .LeafletLength = 0.98f, .LeafletWidth = 0.062f, .FootShare = 0.68f,
            .LeafletAngle = 58.0f, .LeafletLift = 0.34f, .LeafletSag = 26.0f, .PlaneSpread = 4.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 8.0f, 2.0f }, .ReferenceLength = 0.34f, .BareFraction = 0.10f, .InsertionAngle = { 24.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.12f, .HangAngle = 0.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x6E9640u), .ShadePigment = DecodePigment(0x3E662Eu), .YoungPigment = DecodePigment(0x96B656u),
        .SenescentPigment = DecodePigment(0xA0844Cu), .SenescentShare = 0.07f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<FruitHead>(FruitHeadProfile
        {
            .Fruit = { .Radius = 0.03f, .Elongation = 1.35f, .Taper = -0.18f, .Ridges = 0.16f, .RipeShare = 0.75f, .Pigment = DecodePigment(0x9A7A3Cu), .RipePigment = DecodePigment(0x5E3620u), .CalyxPigment = DecodePigment(0x7A5A34u) },
            .StalkLength = { 0.72f, 0.16f }, .StalkPigment = DecodePigment(0xA08A4Au),
        }),
        .CrownClusters = { 0.8f, 0.6f }, .CrownDepth = { 0.06f, 0.03f }, .InsertionAngle = { 34.0f, 9.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x7A6246u), .FurrowPigment = DecodePigment(0x4A3A2Cu), .TwigPigment = DecodePigment(0x7A6246u), .StainPigment = DecodePigment(0x4A4034u), .LichenPigment = DecodePigment(0xA0A48Eu),
        .SapwoodPigment = DecodePigment(0xB09A78u), .StainElevation = 0.30f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0050f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 1.2f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   MANGROVE DATE PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateMangroveDatePalm()
{
    TreeSpecies Species {};
    Species.Token          = "mangrove_date_palm";
    Species.VernacularName = "Mangrove date palm";
    Species.BotanicalName  = "Phoenix paludosa";
    Species.HabitSummary   = "Dense thicket of rough slender stems, stiff grey-green feathers armed with spines, dates ripening to black";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 4.6f, 0.9f }, .Radius = { 0.060f, 0.007f }, .TipShare = 0.96f, .StemCount = { 8.0f, 2.0f }, .ClumpRadius = 0.75f, .YoungestShare = 0.30f, .LeanAngle = { 6.0f, 4.0f },
            .Tropism = { .Sinuosity = 6.0f, .Wavelength = 2.0f, .ProximalLift = 2.6f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 18.0f, 4.0f }, .Elevation = { 0.17f, 0.04f }, .Reach = { 0.27f, 0.06f }, .Radius = { 0.0055f, 0.0012f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.026f, .BootStart = 0.02f, .Pitch = 0.070f, .BootCount = 6.0f, .RingDepth = 0.003f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FeatherFrond>(FeatherProfile
        {
            .PetioleLength = { 0.24f, 0.05f }, .PetioleRadius = 0.0125f, .RachisLength = 1.75f, .RachisSag = { 80.0f, 18.0f }, .LeafletPairs = 60u, .LeafletLength = 0.38f, .LeafletWidth = 0.021f, .FootShare = 0.62f, .LeafletAngle = 54.0f,
            .LeafletLift = 0.26f, .LeafletSag = 26.0f, .PlaneSpread = 24.0f, .SpinePairs = 9u,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 21.0f, 4.0f }, .ReferenceLength = 0.36f, .BareFraction = 0.10f, .InsertionAngle = { 70.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x7A965Au), .ShadePigment = DecodePigment(0x4A6A42u), .YoungPigment = DecodePigment(0x96AE64u),
        .SenescentPigment = DecodePigment(0xA08A56u), .SenescentShare = 0.08f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.0058f, .Elongation = 1.50f, .RipeShare = 0.45f, .Pigment = DecodePigment(0xD08A34u), .RipePigment = DecodePigment(0x2E1E22u), .CalyxPigment = DecodePigment(0xB07A3Au) },
            .PeduncleLength = { 0.40f, 0.08f }, .PeduncleRadius = 0.0085f, .PeduncleSag = 66.0f, .AxisLength = 0.20f, .BranchCount = 28u, .BranchLength = 0.27f, .BranchAngle = 36.0f, .BranchSag = 52.0f, .BranchRadius = 0.0017f,
            .FruitsPerBranch = { 14.0f, 3.0f }, .StalkPigment = DecodePigment(0xD09A3Cu),
        }),
        .CrownClusters = { 2.2f, 1.2f }, .CrownDepth = { 0.14f, 0.06f }, .InsertionAngle = { 48.0f, 10.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8A7862u), .FurrowPigment = DecodePigment(0x4E4034u), .TwigPigment = DecodePigment(0x8A7862u), .StainPigment = DecodePigment(0x4A4034u), .LichenPigment = DecodePigment(0xA4A892u),
        .SapwoodPigment = DecodePigment(0xB8A27Eu), .StainElevation = 0.30f, .LichenCoverage = 0.22f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0030f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 0.9f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      COCONUT PALM
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateCoconutPalm()
{
    TreeSpecies Species {};
    Species.Token          = "coconut_palm";
    Species.VernacularName = "Coconut palm";
    Species.BotanicalName  = "Cocos nucifera";
    Species.HabitSummary   = "Curving ringed stem from a swollen foot, long swaying feathers and heavy bunches of green to gold nuts";
    Species.Assemblage     = "Palms";
    Species.GrowthSequence =
    {
        std::make_shared<PalmStemGrowth>(PalmStemProfile
        {
            .Height = { 13.5f, 2.2f }, .Radius = { 0.155f, 0.018f }, .TipShare = 0.76f, .LeanAngle = { 21.0f, 9.0f },
            .Tropism = { .Sinuosity = 2.4f, .Wavelength = 4.4f, .ProximalLift = 4.6f, .MedialLift = 1.5f, .CrowdingAvoidance = 0.0f },
        }),
        std::make_shared<PropRootGrowth>(PropRootProfile
        {
            .Count = { 60.0f, 10.0f }, .Elevation = { 0.20f, 0.05f }, .Reach = { 0.44f, 0.08f }, .Radius = { 0.0070f, 0.0015f }, .ArchLift = 0.05f, .ForkCount = { 0.0f, 0.0f }, .ForkLevels = 0u, .SuspendedShare = 0.0f,
            .EveryStemEnabled = true,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<BasalSwelling>(SwellingProfile { .SwellRadius = 0.15f, .SwellHeight = 0.75f, .ShoulderShape = 1.1f, .LobeModulation = 0.08f }),
        std::make_shared<FrondScar>(FrondScarProfile { .BootHeight = 0.0f, .BootStart = 2.0f, .Pitch = 0.115f, .BootCount = 6.0f, .RingDepth = 0.0065f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.025f, .Frequency = 0.9f, .BurlHeight = 0.0f, .BurlShare = 0.0f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<FeatherFrond>(FeatherProfile
        {
            .PetioleLength = { 1.20f, 0.16f }, .PetioleRadius = 0.034f, .RachisLength = 4.60f, .RachisSag = { 84.0f, 16.0f }, .RachisTwist = 0.9f, .LeafletPairs = 112u, .LeafletLength = 0.92f, .LeafletWidth = 0.046f, .FootShare = 0.52f,
            .LeafletAngle = 62.0f, .LeafletLift = 0.16f, .LeafletSag = 66.0f, .PlaneSpread = 5.0f,
        }),
        .Arrangement = LeafArrangement::Rosette, .LeavesPerTwig = { 25.0f, 3.0f }, .ReferenceLength = 0.42f, .BareFraction = 0.10f, .InsertionAngle = { 76.0f, 8.0f }, .Scale = { 1.0f, 0.10f },
        .LightOrientation = 0.45f, .HangAngle = 3.0f, .ShadeTolerance = 0.0f, .SunPigment = DecodePigment(0x769A42u), .ShadePigment = DecodePigment(0x40682Eu), .YoungPigment = DecodePigment(0xA4B654u),
        .SenescentPigment = DecodePigment(0xB0924Eu), .SenescentShare = 0.08f, .PigmentVariation = 0.10f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<Infructescence>(InfructescenceProfile
        {
            .Fruit = { .Radius = 0.112f, .Elongation = 1.22f, .Taper = 0.10f, .Ridges = 0.10f, .RipeShare = 0.4f, .Pigment = DecodePigment(0x7C9A3Cu), .RipePigment = DecodePigment(0xD0983Au), .CalyxPigment = DecodePigment(0x8A7A48u) },
            .PeduncleLength = { 0.42f, 0.08f }, .PeduncleRadius = 0.024f, .PeduncleSag = 68.0f, .AxisLength = 0.42f, .BranchCount = 9u, .BranchLength = 0.16f, .BranchAngle = 62.0f, .BranchSag = 60.0f, .BranchRadius = 0.0085f,
            .FruitsPerBranch = { 1.0f, 0.0f }, .BractLength = 0.90f, .StalkPigment = DecodePigment(0xB0A858u), .BractPigment = DecodePigment(0x8E7A50u),
        }),
        .CrownClusters = { 5.0f, 1.4f }, .CrownDepth = { 0.24f, 0.08f }, .InsertionAngle = { 66.0f, 8.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xA09688u), .FurrowPigment = DecodePigment(0x655C50u), .TwigPigment = DecodePigment(0xA09688u), .StainPigment = DecodePigment(0x5E5648u), .LichenPigment = DecodePigment(0xBEC2B2u),
        .SapwoodPigment = DecodePigment(0xC4B492u), .StainElevation = 0.35f, .LichenCoverage = 0.24f,
    };
    Species.Vascular = { .PipeExponent = 2.3f, .TwigRadius = 0.0050f, .ShootsPerMetre = 0.2f, .BoleTaper = 0.0f, .StemSafety = 1.0f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterSwampTreeLibrary(TreeSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateBaldCypress());
    Registry.RegisterSpecies(FormulatePondCypress());
    Registry.RegisterSpecies(FormulateWaterTupelo());
    Registry.RegisterSpecies(FormulateSwampTupelo());
    Registry.RegisterSpecies(FormulateRedMangrove());
    Registry.RegisterSpecies(FormulateSwampLiveOak());
    Registry.RegisterSpecies(FormulateBlackWillow());
    Registry.RegisterSpecies(FormulateSwampRedMaple());
    Registry.RegisterSpecies(FormulateStranglerFig());
    Registry.RegisterSpecies(FormulateCypressSnag());
    Registry.RegisterSpecies(FormulateBlackMangrove());
    Registry.RegisterSpecies(FormulateWhiteCedar());
    Registry.RegisterSpecies(FormulateRiverBirch());
    Registry.RegisterSpecies(FormulateWaterHickory());
    Registry.RegisterSpecies(FormulatePondApple());
    Registry.RegisterSpecies(FormulateSabalPalmetto());
    Registry.RegisterSpecies(FormulateDwarfPalmetto());
    Registry.RegisterSpecies(FormulatePaurotisPalm());
    Registry.RegisterSpecies(FormulateRoyalPalm());
    Registry.RegisterSpecies(FormulateAcaiPalm());
    Registry.RegisterSpecies(FormulateMorichePalm());
    Registry.RegisterSpecies(FormulateNipaPalm());
    Registry.RegisterSpecies(FormulateMangroveDatePalm());
    Registry.RegisterSpecies(FormulateCoconutPalm());
}

} // namespace Frontier::GeometrySpace::Arboreal
