/*============================================================================================================================================
                                                             REDWOODLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Redwood definitions. Girth, crown and leaf measures follow the Gymnosperm Database, the Jepson eFlora and measured old-growth trees

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/RedwoodLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/ConiferBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/CrownGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/RootGrowth.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/SurfaceRelief.h"

#include <memory>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     COAST REDWOOD
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateCoastRedwood()
{
    TreeSpecies Species {};
    Species.Token          = "coast_redwood";
    Species.VernacularName = "Coast redwood";
    Species.BotanicalName  = "Sequoia sempervirens";
    Species.HabitSummary   = "Tallest tree on Earth: a ridged, fibrous column rising bare for half its height into a narrow, broken crown of flat sprays";
    Species.Assemblage     = "Redwoods";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 6.3f, 0.8f }, .BasalFraction = 0.40f, .WidestFraction = 0.26f, .LowerReach = 0.70f, .UpperExponent = 1.55f, .Irregularity = 0.46f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.43f, 0.24f }, .DistalCrowding = 0.55f, .DistalBare = 0.003f, .ProximalAngle = { 102.0f, 12.0f }, .DistalAngle = { 58.0f, 12.0f }, .MinimumLength = 0.70f,
            .MaximumLength = 8.5f, .EpitonyBias = 0.0f, .AbortShare = 0.10f, .SnappedShare = 0.05f, .StepLength = 0.20f,
            .Tropism = { .Sinuosity = 14.0f, .Wavelength = 1.6f, .CrookDensity = 0.12f, .CrookAngle = 26.0f, .ProximalLift = -5.0f, .MedialLift = 5.0f, .DistalLift = 12.0f, .CrowdingAvoidance = 10.0f, .InsertionRecoil = 0.25f },
        },
        {
            .Spacing = { 0.36f, 0.12f }, .ProximalBare = 0.14f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 64.0f, 11.0f }, .DistalAngle = { 44.0f, 10.0f }, .LengthRatio = { 0.42f, 0.13f },
            .LengthSkew = 0.60f, .MinimumLength = 0.34f, .MaximumLength = 2.6f, .EpitonyBias = 0.35f, .StepLength = 0.13f,
            .Tropism = { .Sinuosity = 20.0f, .Wavelength = 0.9f, .ProximalLift = -4.0f, .MedialLift = -9.0f, .DistalLift = 5.0f, .Plagiotropism = 0.45f, .CrowdingAvoidance = 10.0f, .InsertionRecoil = 0.2f },
        },
        {
            .Spacing = { 0.265f, 0.08f }, .ProximalBare = 0.10f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 58.0f, 11.0f }, .DistalAngle = { 42.0f, 10.0f }, .LengthRatio = { 0.42f, 0.13f },
            .MinimumLength = 0.20f, .MaximumLength = 0.80f, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 24.0f, .Wavelength = 0.5f, .ProximalLift = -8.0f, .MedialLift = -14.0f, .DistalLift = -4.0f, .Plagiotropism = 0.4f, .CrowdingAvoidance = 0.0f },
        },
    };

    // 📝 Dead stubs on the bare column, leafy shoots breaking from the bark, and the ring of sprouts around the foot
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.17f, .UpperFraction = 0.42f };
    Stubs.Tiers       = { { .Spacing = { 1.9f, 1.2f }, .ProximalAngle = { 98.0f, 12.0f }, .DistalAngle = { 90.0f, 12.0f }, .AbsoluteLength = { 1.7f, 0.9f }, .BoleCrossing = 0.95f, .MinimumLength = 0.30f, .MaximumLength = 3.0f, .SnappedShare = 1.0f,
                            .SnappedRetention = { 0.40f, 0.25f }, .StepLength = 0.10f, .Tropism = { .Sinuosity = 26.0f, .Wavelength = 0.9f, .MedialLift = -8.0f, .CrowdingAvoidance = 0.0f } } };
    CrownProfile Epicormic {};
    Epicormic.Envelope = { .BasalFraction = 0.06f, .UpperFraction = 0.40f };
    Epicormic.Tiers    =
    {
        { .Spacing = { 1.35f, 0.8f }, .ProximalAngle = { 74.0f, 16.0f }, .DistalAngle = { 70.0f, 16.0f }, .AbsoluteLength = { 1.05f, 0.45f }, .BoleCrossing = 1.05f, .MinimumLength = 0.35f, .MaximumLength = 1.7f, .StepLength = 0.08f,
          .Tropism = { .Sinuosity = 24.0f, .Wavelength = 0.6f, .MedialLift = -10.0f, .DistalLift = 8.0f, .CrowdingAvoidance = 0.0f } },
        { .Spacing = { 0.15f, 0.05f }, .ProximalBare = 0.12f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 60.0f, 12.0f }, .DistalAngle = { 44.0f, 10.0f }, .LengthRatio = { 0.42f, 0.12f }, .MinimumLength = 0.18f,
          .MaximumLength = 0.55f, .StepLength = 0.07f, .Tropism = { .Sinuosity = 24.0f, .Wavelength = 0.4f, .MedialLift = -12.0f, .CrowdingAvoidance = 0.0f } },
    };
    CrownProfile Sprouts {};
    Sprouts.Envelope = { .BasalFraction = 0.0f, .UpperFraction = 0.062f };
    Sprouts.Tiers    =
    {
        { .Spacing = { 0.115f, 0.05f }, .ProximalAngle = { 74.0f, 14.0f }, .DistalAngle = { 70.0f, 14.0f }, .AbsoluteLength = { 1.7f, 0.8f }, .BoleCrossing = 1.55f, .MinimumLength = 0.5f, .MaximumLength = 3.0f, .StepLength = 0.08f,
          .Tropism = { .Sinuosity = 14.0f, .Wavelength = 0.7f, .ProximalLift = 22.0f, .MedialLift = 12.0f, .CrowdingAvoidance = 8.0f } },
        { .Spacing = { 0.12f, 0.04f }, .ProximalBare = 0.12f, .ProximalAngle = { 60.0f, 12.0f }, .DistalAngle = { 46.0f, 10.0f }, .LengthRatio = { 0.40f, 0.12f }, .MinimumLength = 0.18f, .MaximumLength = 0.60f, .StepLength = 0.07f,
          .Tropism = { .Sinuosity = 20.0f, .Wavelength = 0.4f, .MedialLift = -14.0f, .Plagiotropism = 0.8f, .CrowdingAvoidance = 0.0f } },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 66.0f, 8.0f }, .Radius = { 1.42f, 0.24f }, .LeanAngle = { 0.4f, 0.5f }, .Tropism = { .Sinuosity = 0.16f, .Wavelength = 16.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 9.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<CrownGrowth>(Epicormic),
        std::make_shared<CrownGrowth>(Sprouts),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.6f, 1.1f }, .RadiusRatio = { 0.12f, 0.04f }, .Emergence = 0.12f, .DescentLength = 1.0f, .ExposedShare = 0.24f, .Undulation = 0.05f, .Meander = 16.0f, .SectionAspect = 1.2f, .ForkShare = 0.5f, .ForkLevels = 1u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.95f, .FlareHeight = 2.3f, .FlareShape = 1.05f, .ValleyDepth = 0.46f, .FluteClimb = 10.0f, .FluteDepth = 0.055f, .Twist = 0.012f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.022f, .Frequency = 0.7f, .BurlHeight = 0.15f, .BurlShare = 0.10f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.062f, .Frequency = 3.6f, .Elongation = 13.0f, .CrackWidth = 0.27f, .FullRadius = 0.75f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.020f, .Frequency = 9.5f, .Elongation = 17.0f, .CrackWidth = 0.25f, .FullRadius = 0.50f }),
        std::make_shared<FireScar>(FireScarProfile { .Height = 3.2f, .HalfTurn = 0.34f, .Depth = 0.22f, .Share = 0.35f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<NeedleSpray>(NeedleSprayProfile { .Length = 0.300f, .BranchletPairs = 2u, .BranchletLength = 0.185f, .NeedleLength = 0.0205f, .NeedleWidth = 0.0024f, .CrownStride = 7.0f }),
        .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 3.1f, 1.0f }, .ReferenceLength = 0.42f, .BareFraction = 0.06f, .TipCrowding = 0.12f, .InsertionAngle = { 46.0f, 13.0f }, .Scale = { 1.34f, 0.22f },
        .LightOrientation = 0.72f, .HangAngle = 14.0f, .ShadeTolerance = 0.03f,
        .SunPigment = DecodePigment(0x5A7A44u), .ShadePigment = DecodePigment(0x34552Eu), .YoungPigment = DecodePigment(0x8CAA5Cu), .SenescentPigment = DecodePigment(0x8A4E2Au), .SenescentShare = 0.035f, .PigmentVariation = 0.15f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<ScaledCone>(ConeProfile
        {
            .Length = 0.025f, .Width = 0.0175f, .ScaleCount = 18u, .Gape = 0.22f, .StalkLength = { 0.012f, 0.005f }, .StalkRadius = 0.0011f, .ClusterCount = { 1.6f, 0.9f }, .RipeShare = 0.65f,
            .Pigment = DecodePigment(0x6E7E44u), .RipePigment = DecodePigment(0x7A4A30u), .SeamPigment = DecodePigment(0x2E1A12u), .StalkPigment = DecodePigment(0x6A6A3Cu),
        }),
        .TwigShare = 0.08f, .InsertionAngle = { 30.0f, 14.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x8E6E5Cu), .FurrowPigment = DecodePigment(0x4A2E24u), .TwigPigment = DecodePigment(0x6A5A38u), .StainPigment = DecodePigment(0x54402Eu), .LichenPigment = DecodePigment(0x8C9878u),
        .SapwoodPigment = DecodePigment(0xA8684Au), .StainElevation = 0.35f, .LichenCoverage = 0.12f,
    };
    Species.Vascular   = { .PipeExponent = 2.25f, .TwigRadius = 0.0021f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.42f, .StemSafety = 1.6f, .LimbSafety = 3.3f };
    Species.Refinement = { .Basal = 2.1f, .Elevation = 5.0f, .Upper = 0.52f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     GIANT SEQUOIA
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateGiantSequoia()
{
    TreeSpecies Species {};
    Species.Token          = "giant_sequoia";
    Species.VernacularName = "Giant sequoia";
    Species.BotanicalName  = "Sequoiadendron giganteum";
    Species.HabitSummary   = "Most massive tree alive: a cinnamon, spongy-barked bole with fire hollows, stout elbowed limbs and rounded billows of blue-green rope foliage";
    Species.Assemblage     = "Redwoods";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 7.4f, 0.8f }, .BasalFraction = 0.36f, .WidestFraction = 0.40f, .LowerReach = 0.66f, .UpperExponent = 2.7f, .Irregularity = 0.42f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.46f, 0.26f }, .DistalCrowding = 0.60f, .DistalBare = 0.004f, .ProximalAngle = { 92.0f, 14.0f }, .DistalAngle = { 48.0f, 12.0f }, .MinimumLength = 1.0f, .MaximumLength = 9.5f, .EpitonyBias = 0.0f, .AbortShare = 0.10f,
            .SnappedShare = 0.04f, .StepLength = 0.20f,
            .Tropism = { .Sinuosity = 20.0f, .Wavelength = 1.7f, .CrookDensity = 0.24f, .CrookAngle = 36.0f, .ProximalLift = -4.0f, .MedialLift = 7.0f, .DistalLift = 15.0f, .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.45f },
        },
        {
            .Spacing = { 0.40f, 0.15f }, .ProximalBare = 0.30f, .ProximalAngle = { 60.0f, 14.0f }, .DistalAngle = { 40.0f, 12.0f }, .LengthRatio = { 0.40f, 0.13f }, .LengthSkew = 0.40f, .MinimumLength = 0.40f, .MaximumLength = 2.4f, .EpitonyBias = 0.30f,
            .StepLength = 0.14f,
            .Tropism = { .Sinuosity = 30.0f, .Wavelength = 0.9f, .CrookDensity = 0.3f, .CrookAngle = 26.0f, .MedialLift = 8.0f, .DistalLift = 18.0f, .CrowdingAvoidance = 14.0f, .InsertionRecoil = 0.3f },
        },
        {
            .Spacing = { 0.225f, 0.07f }, .ProximalBare = 0.16f, .ProximalAngle = { 56.0f, 12.0f }, .DistalAngle = { 40.0f, 10.0f }, .LengthRatio = { 0.40f, 0.12f }, .LengthSkew = 0.40f, .MinimumLength = 0.20f, .MaximumLength = 0.75f, .StepLength = 0.09f,
            .Tropism = { .Sinuosity = 32.0f, .Wavelength = 0.5f, .ProximalLift = 6.0f, .MedialLift = 14.0f, .DistalLift = 22.0f, .CrowdingAvoidance = 0.0f },
        },
    };
    CrownProfile Stubs {};
    Stubs.BareEnabled = true;
    Stubs.Envelope    = { .BasalFraction = 0.24f, .UpperFraction = 0.44f };
    Stubs.Tiers       = { { .Spacing = { 2.6f, 1.6f }, .ProximalAngle = { 92.0f, 14.0f }, .DistalAngle = { 82.0f, 14.0f }, .AbsoluteLength = { 2.4f, 1.2f }, .BoleCrossing = 0.95f, .MinimumLength = 0.40f, .MaximumLength = 4.0f, .SnappedShare = 1.0f, .SnappedRetention = { 0.42f, 0.24f },
                            .StepLength = 0.12f, .Tropism = { .Sinuosity = 34.0f, .Wavelength = 0.9f, .MedialLift = -6.0f, .CrowdingAvoidance = 0.0f } } };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 55.0f, 6.0f }, .Radius = { 2.15f, 0.32f }, .LeanAngle = { 0.4f, 0.5f }, .Tropism = { .Sinuosity = 0.18f, .Wavelength = 14.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 10.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<CrownGrowth>(Stubs),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 3.0f, 1.1f }, .RadiusRatio = { 0.10f, 0.03f }, .Emergence = 0.10f, .DescentLength = 1.1f, .ExposedShare = 0.18f, .Undulation = 0.05f, .Meander = 13.0f, .SectionAspect = 1.2f, .ForkShare = 0.5f, .ForkLevels = 1u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 1.45f, .FlareHeight = 2.7f, .FlareShape = 1.05f, .ValleyDepth = 0.48f, .FluteClimb = 15.0f, .FluteDepth = 0.060f, .Twist = 0.008f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.022f, .Frequency = 0.6f, .BurlHeight = 0.12f, .BurlShare = 0.08f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.105f, .Frequency = 2.3f, .Elongation = 11.0f, .CrackWidth = 0.30f, .FullRadius = 1.00f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.030f, .Frequency = 6.6f, .Elongation = 14.0f, .CrackWidth = 0.26f, .FullRadius = 0.70f }),
        std::make_shared<FireScar>(FireScarProfile { .Height = 4.8f, .HalfTurn = 0.40f, .Depth = 0.30f, .Share = 0.75f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<CordSpray>(CordSprayProfile { .Length = 0.235f, .BranchletCount = 7u, .BranchletLength = 0.160f, .BranchletAngle = 40.0f, .SecondaryCount = 3u, .Rise = 38.0f, .CordRadius = 0.0013f, .LeafLength = 0.0068f, .LeafWidth = 0.0017f,
                                                                    .LeafSpacing = 0.0013f, .LeafSpread = 27.0f, .CrownStride = 28.0f }),
        .Arrangement = LeafArrangement::Spiral, .LeavesPerTwig = { 3.7f, 1.2f }, .ReferenceLength = 0.38f, .BareFraction = 0.10f, .TipCrowding = 0.42f, .InsertionAngle = { 42.0f, 14.0f }, .Scale = { 1.24f, 0.22f }, .LightOrientation = 0.45f,
        .HangAngle = 2.0f, .ShadeTolerance = 0.05f,
        .SunPigment = DecodePigment(0x66865Au), .ShadePigment = DecodePigment(0x3C5838u), .YoungPigment = DecodePigment(0x8AA874u), .SenescentPigment = DecodePigment(0x8A6238u), .SenescentShare = 0.03f, .PigmentVariation = 0.14f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<ScaledCone>(ConeProfile
        {
            .Length = 0.062f, .Width = 0.044f, .ScaleCount = 34u, .Gape = 0.16f, .Furrow = 0.34f, .StalkLength = { 0.030f, 0.010f }, .StalkRadius = 0.0026f, .ClusterCount = { 2.4f, 1.4f }, .RipeShare = 0.45f,
            .Pigment = DecodePigment(0x5E7240u), .RipePigment = DecodePigment(0x86603Eu), .SeamPigment = DecodePigment(0x33201Au), .StalkPigment = DecodePigment(0x6A5636u),
        }),
        .TwigShare = 0.07f, .InsertionAngle = { 36.0f, 16.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0xA2694Cu), .FurrowPigment = DecodePigment(0x5A3022u), .TwigPigment = DecodePigment(0x7A5A3Cu), .StainPigment = DecodePigment(0x6E4A34u), .LichenPigment = DecodePigment(0xA0A070u),
        .SapwoodPigment = DecodePigment(0xB08060u), .StainElevation = 0.25f, .LichenCoverage = 0.05f,
    };
    Species.Vascular   = { .PipeExponent = 2.2f, .TwigRadius = 0.0026f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.40f, .StemSafety = 1.4f, .LimbSafety = 3.4f };
    Species.Refinement = { .Basal = 1.9f, .Elevation = 5.0f, .Upper = 0.45f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      DAWN REDWOOD
//------------------------------------------------------------------------------------------------------------------------

TreeSpecies FormulateDawnRedwood()
{
    TreeSpecies Species {};
    Species.Token          = "dawn_redwood";
    Species.VernacularName = "Dawn redwood";
    Species.BotanicalName  = "Metasequoia glyptostroboides";
    Species.HabitSummary   = "Living fossil of wet valleys: slender cone over a deeply fluted, buttressed bole, dressed in soft opposite feathers that turn copper and fall";
    Species.Assemblage     = "Redwoods";

    CrownProfile Crown {};
    Crown.Envelope = { .Radius = { 4.5f, 0.5f }, .BasalFraction = 0.115f, .WidestFraction = 0.14f, .LowerReach = 0.88f, .UpperExponent = 1.18f, .Irregularity = 0.24f };
    Crown.Tiers =
    {
        {
            .Spacing = { 0.215f, 0.09f }, .DistalCrowding = 0.52f, .DistalBare = 0.004f, .ProximalAngle = { 76.0f, 9.0f }, .DistalAngle = { 44.0f, 9.0f }, .MinimumLength = 0.40f, .MaximumLength = 6.5f, .EpitonyBias = 0.0f, .AbortShare = 0.06f, .StepLength = 0.16f,
            .Tropism = { .Sinuosity = 12.0f, .Wavelength = 1.4f, .CrookDensity = 0.06f, .CrookAngle = 18.0f, .ProximalLift = 5.0f, .MedialLift = 2.0f, .DistalLift = 4.0f, .CrowdingAvoidance = 10.0f, .InsertionRecoil = 0.15f },
        },
        {
            .Spacing = { 0.225f, 0.07f }, .ProximalBare = 0.14f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 62.0f, 9.0f }, .DistalAngle = { 46.0f, 8.0f }, .LengthRatio = { 0.38f, 0.10f }, .LengthSkew = 0.64f, .MinimumLength = 0.26f, .MaximumLength = 2.0f,
            .EpitonyBias = 0.25f, .StepLength = 0.11f, .Tropism = { .Sinuosity = 16.0f, .Wavelength = 0.8f, .MedialLift = -4.0f, .DistalLift = 4.0f, .Plagiotropism = 0.45f, .CrowdingAvoidance = 8.0f },
        },
        {
            .Spacing = { 0.150f, 0.040f }, .ProximalBare = 0.10f, .Arrangement = LeafArrangement::Distichous, .ProximalAngle = { 60.0f, 9.0f }, .DistalAngle = { 48.0f, 8.0f }, .LengthRatio = { 0.36f, 0.10f }, .MinimumLength = 0.14f, .MaximumLength = 0.50f, .StepLength = 0.07f,
            .Tropism = { .Sinuosity = 18.0f, .Wavelength = 0.4f, .MedialLift = -10.0f, .DistalLift = -4.0f, .Plagiotropism = 0.5f, .CrowdingAvoidance = 0.0f },
        },
    };

    Species.GrowthSequence =
    {
        std::make_shared<BoleGrowth>(BoleProfile
        {
            .Height = { 25.0f, 3.0f }, .Radius = { 0.46f, 0.07f }, .LeanAngle = { 0.8f, 0.8f }, .Tropism = { .Sinuosity = 0.5f, .Wavelength = 8.0f, .CrowdingAvoidance = 0.0f }, .LobeCount = { 8.0f, 2.0f },
        }),
        std::make_shared<CrownGrowth>(Crown),
        std::make_shared<SurfaceRootGrowth>(SurfaceRootProfile
        {
            .Reach = { 2.5f, 1.0f }, .RadiusRatio = { 0.40f, 0.10f }, .Emergence = 0.34f, .DescentLength = 1.05f, .ExposedShare = 0.50f, .Undulation = 0.05f, .Meander = 24.0f, .SectionAspect = 1.6f, .ForkShare = 0.65f, .ForkLevels = 2u,
        }),
    };
    Species.SurfaceReliefs =
    {
        std::make_shared<ButtressFluting>(ButtressProfile { .FlareRadius = 0.58f, .FlareHeight = 1.55f, .FlareShape = 1.05f, .ValleyDepth = 0.76f, .FluteClimb = 6.0f, .FluteDepth = 0.27f, .Twist = 0.045f }),
        std::make_shared<StemUndulation>(UndulationProfile { .Amplitude = 0.05f, .Frequency = 1.2f, .BurlHeight = 0.10f, .BurlShare = 0.10f }),
        std::make_shared<BarkFurrow>(FurrowProfile { .Depth = 0.013f, .Frequency = 12.0f, .Elongation = 14.0f, .CrackWidth = 0.24f, .FullRadius = 0.30f }),
    };
    Species.Foliage =
    {
        .Blueprint = std::make_shared<NeedleSpray>(NeedleSprayProfile { .Length = 0.135f, .BranchletPairs = 0u, .OppositeEnabled = true, .NeedleSpacing = 0.0046f, .NeedleLength = 0.0165f, .NeedleWidth = 0.0021f, .NeedleAngle = 68.0f, .IncrementCount = 1u,
                                                                       .IncrementWaist = 0.52f, .RankLift = 4.0f, .Keel = 0.10f, .CurlAngle = { 26.0f, 20.0f }, .ShootRadius = 0.0007f, .CrownStride = 2.3f, .ShootTint = { 1.10f, 0.96f, 0.60f } }),
        .Arrangement = LeafArrangement::Distichous, .LeavesPerTwig = { 7.4f, 1.6f }, .ReferenceLength = 0.30f, .BareFraction = 0.05f, .TipCrowding = 0.06f, .InsertionAngle = { 62.0f, 10.0f }, .Scale = { 1.62f, 0.22f }, .LightOrientation = 0.80f,
        .HangAngle = 20.0f, .ShadeTolerance = 0.03f,
        .SunPigment = DecodePigment(0x7CA650u), .ShadePigment = DecodePigment(0x4C783Au), .YoungPigment = DecodePigment(0xA4C670u), .SenescentPigment = DecodePigment(0xB4602Au), .SenescentShare = 0.02f, .PigmentVariation = 0.14f,
    };
    Species.Fruiting =
    {
        .Blueprint = std::make_shared<ScaledCone>(ConeProfile
        {
            .Length = 0.023f, .Width = 0.019f, .ScaleCount = 22u, .DecussateEnabled = true, .Gape = 0.18f, .Furrow = 0.30f, .StalkLength = { 0.044f, 0.016f }, .StalkRadius = 0.0010f, .ClusterCount = { 1.2f, 0.5f }, .RipeShare = 0.35f,
            .Pigment = DecodePigment(0x7C9A54u), .RipePigment = DecodePigment(0x84603Eu), .SeamPigment = DecodePigment(0x3A261Au), .StalkPigment = DecodePigment(0x7C8A4Cu),
        }),
        .TwigShare = 0.07f, .InsertionAngle = { 80.0f, 20.0f },
    };
    Species.BarkPigment =
    {
        .RidgePigment = DecodePigment(0x94735Eu), .FurrowPigment = DecodePigment(0x5A3E30u), .TwigPigment = DecodePigment(0x8A5E42u), .StainPigment = DecodePigment(0x5E4634u), .LichenPigment = DecodePigment(0xA0A284u),
        .SapwoodPigment = DecodePigment(0xC09070u), .StainElevation = 0.30f, .LichenCoverage = 0.08f,
    };
    Species.Vascular   = { .PipeExponent = 2.2f, .TwigRadius = 0.0020f, .ShootsPerMetre = 3.0f, .BoleTaper = 0.42f, .StemSafety = 2.0f, .LimbSafety = 2.7f };
    Species.Refinement = { .Basal = 1.7f, .Elevation = 3.2f, .Upper = 0.90f };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterRedwoodLibrary(TreeSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateCoastRedwood());
    Registry.RegisterSpecies(FormulateGiantSequoia());
    Registry.RegisterSpecies(FormulateDawnRedwood());
}

} // namespace Frontier::GeometrySpace::Arboreal
