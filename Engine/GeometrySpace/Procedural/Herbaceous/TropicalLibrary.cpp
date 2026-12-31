/*============================================================================================================================================
                                                            TROPICALLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Tropical definitions. Dimensions follow Flora of China, Flora of North America, Kew and SANBI; colours and habits follow photographs

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/TropicalLibrary.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/BractSurface.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/BroadLamina.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/MarshFlowerBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/RhizomeGrowth.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathedCrown.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/ShootGrowth.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/TropicalInflorescence.h"

#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

using Arboreal::DecodePigment;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Photographs show tissue that is lit from both sides. The pigment of the surface alone is darker and less saturated
[[nodiscard]] Axis3D DecodeTissue(uint32_t Triplet) noexcept
{
    const Axis3D Lit  = DecodePigment(Triplet);
    const float  Grey = 0.2126f * Lit.X + 0.7152f * Lit.Y + 0.0722f * Lit.Z;
    return Arboreal::Blend(Axis3D { Grey, Grey, Grey }, Lit, 0.80f) * 0.76f;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     DESSERT BANANA
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateDessertBanana()
{
    PlantSpecies Species {};
    Species.Token          = "dessert_banana";
    Species.VernacularName = "Dessert banana";
    Species.BotanicalName  = "Musa acuminata";
    Species.HabitSummary   = "Blotched column of leaf sheaths, wind-shredded paddles, and an arching bunch whose fingers turn to the sky above a maroon bud";
    Species.Assemblage     = "Banana relatives";
    Species.Stand          = { .ShootCount = { 4.0f, 0.8f }, .Radius = 0.72f, .Evenness = 1.0f, .EdgeVigour = 0.40f, .VigourSpread = 0.10f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 2.05f, .Venation = FormulatePaddleVenation({ .StationCount = 28u, .HalfWidth = 0.147f, .WidestPosition = 0.45f, .FootWidth = 0.60f, .FootShape = 0.55f, .FootDrop = 0.016f, .TipShape = 3.4f, .TipPoint = 0.52f, .Advance = 0.045f }),
        .PleatCount = 8u, .PleatGathering = 0.0f, .Asymmetry = 0.08f, .VeinBow = 0.10f, .VeinRelief = 0.0005f, .Quilting = 0.0009f,
        .Fall = { 66.0f, 22.0f }, .FallOnset = 1.45f, .Twist = { 0.0f, 30.0f }, .Fold = { -8.0f, 12.0f }, .Sag = { -38.0f, 16.0f }, .Undulation = 0.040f, .WaveCount = 8.0f,
        .RibRadius = 0.0215f, .RibTaper = 0.12f, .RibOpening = 84.0f, .RibWall = 0.60f, .RibPigment = DecodeTissue(0xB4BC74u), .GroovePigment = DecodeTissue(0xA6B868u), .VeinTint = { 1.10f, 1.10f, 1.06f },
        .Underside = DecodeTissue(0xA3B78Eu), .UndersideShare = 0.70f, .VernationAge = 0.15f, .RollRadius = 0.016f, .Coarseness = 1.45f,
        .Division = { .TearDensity = 4.6f, .TearDepth = { 0.70f, 0.30f }, .StripDroop = { 22.0f, 24.0f }, .StripTwist = 0.34f },
    });
    const BractProfile Scale
    {
        .Length = 0.150f, .Width = 0.135f, .FootWidth = 0.78f, .WidestPosition = 0.34f, .TipShape = 2.4f, .TipPoint = 0.66f, .Wrap = 84.0f, .WrapTip = 50.0f, .Curl = -30.0f, .CurlOnset = 1.4f, .RibRelief = 0.0002f, .RibCount = 9.0f,
        .Pigment = DecodePigment(0xA8323Cu), .FootPigment = DecodePigment(0xC8685Au), .TipPigment = DecodePigment(0x8A2A3Au), .Underside = DecodeTissue(0x6E2440u), .UndersideShare = 1.0f,
    };
    BractProfile Lifted = Scale;
    Lifted.Wrap = 30.0f; Lifted.WrapTip = 24.0f; Lifted.Curl = 92.0f; Lifted.CurlOnset = 1.3f;
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathWall = 0.0070f, .PetioleOpening = 112.0f, .PetioleWall = 0.52f, .PetioleLength = { 0.44f, 0.08f }, .PetioleArch = 9.0f, .BladeTurn = { 5.0f, 5.0f }, .SheathPigment = DecodeTissue(0x9AA862u), .SheathLining = DecodeTissue(0xCFD2A8u),
                        .PetiolePigment = DecodeTissue(0x9DB062u), .PetioleGroove = DecodeTissue(0xAEBE74u), .Mottle = { .Pigment = DecodePigment(0x43291Eu), .Share = 0.34f, .Extent = 0.050f, .Stretch = 2.8f } },
            .LeafCount = { 9.0f, 1.5f }, .YoungScale = 0.92f, .OldScale = 0.92f, .Divergence = 152.0f, .DivergenceDrift = 12.0f, .SheathLength = { 2.30f, 0.22f }, .Stagger = 0.20f, .FootRadius = 0.108f, .TipRadius = 0.064f, .Taper = 0.75f,
            .LeanAngle = { 3.0f, 3.0f }, .YoungOpening = 5.0f, .OldOpening = 64.0f, .DeadLeafCount = { 2.0f, 1.0f }, .StubCount = 9u, .FootPigment = DecodePigment(0x9A8A5Cu), .StubPigment = DecodePigment(0x7C6248u),
            .Bloom = std::make_shared<HandRaceme>(HandRacemeProfile
            {
                .Peduncle = 0.60f, .FruitLength = 0.74f, .HandCount = 8u, .FingerCount = 18u, .FingerLength = 0.165f, .FingerRadius = 0.0180f,
                .Bud = { .Bract = Scale, .Count = 9u, .Length = 0.190f, .Radius = 0.046f },
                .Lifted = Lifted, .LiftedCount = 1u, .StalkPigment = DecodePigment(0x7E9448u), .ScarPigment = DecodePigment(0xB8AE82u), .FruitPigment = DecodePigment(0x7FA23Au), .EndPigment = DecodePigment(0x33251Au),
                .FlowerPigment = DecodePigment(0xEFE6C2u), .FlowerTip = DecodePigment(0xE8B848u),
            }),
            .BloomShare = 0.85f, .BloomLean = 30.0f, .JuvenileVigour = 0.66f, .JuvenileBreadth = 0.60f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.135f, .CormDepth = 0.24f, .RhizomeCount = 1u, .RhizomeLength = { 0.42f, 0.10f }, .RhizomeRadius = 0.045f, .RhizomeDepth = 0.12f, .CordCount = 62u, .CordLength = { 0.80f, 0.34f }, .CordRadius = 0.0036f,
                                                           .CordDive = { 26.0f, 24.0f }, .LateralCount = 5u, .CormPigment = DecodePigment(0x7A5C40u), .CordPigment = DecodePigment(0xA88A66u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4C8A32u), .YoungLamina = DecodeTissue(0x8ABC4Cu), .Withered = DecodePigment(0x9A7442u), .Stem = DecodeTissue(0x8CA050u), .StemFoot = DecodeTissue(0x8A7A4Eu),
        .Variation = 0.12f, .WitheredShare = 0.07f, .TipWithering = 0.035f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    JAPANESE BANANA
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateJapaneseBanana()
{
    PlantSpecies Species {};
    Species.Token          = "japanese_banana";
    Species.VernacularName = "Japanese banana";
    Species.BotanicalName  = "Musa basjoo";
    Species.HabitSummary   = "Dense clump of slim unblotched stems in papery tan sheaths; narrow yellow-green blades stand steeply and fray to ribbons";
    Species.Assemblage     = "Banana relatives";
    Species.Stand          = { .ShootCount = { 7.0f, 1.4f }, .Radius = 0.95f, .Evenness = 0.95f, .EdgeVigour = 0.52f, .VigourSpread = 0.16f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 1.85f, .Venation = FormulatePaddleVenation({ .StationCount = 26u, .HalfWidth = 0.118f, .WidestPosition = 0.40f, .FootWidth = 0.46f, .FootShape = 0.60f, .FootDrop = 0.010f, .TipShape = 2.5f, .TipPoint = 0.66f, .Advance = 0.052f }),
        .PleatCount = 8u, .PleatGathering = 0.0f, .Asymmetry = 0.10f, .VeinBow = 0.10f, .VeinRelief = 0.0005f, .Quilting = 0.0009f,
        .Fall = { 46.0f, 20.0f }, .FallOnset = 1.9f, .Twist = { 0.0f, 24.0f }, .Fold = { 8.0f, 10.0f }, .Sag = { -30.0f, 14.0f }, .Undulation = 0.045f, .WaveCount = 7.0f,
        .RibRadius = 0.0165f, .RibTaper = 0.12f, .RibOpening = 84.0f, .RibWall = 0.60f, .RibPigment = DecodeTissue(0xC2CC7Cu), .GroovePigment = DecodeTissue(0xB6C870u), .VeinTint = { 1.10f, 1.10f, 1.05f },
        .Underside = DecodeTissue(0xA6C070u), .UndersideShare = 0.60f, .VernationAge = 0.17f, .RollRadius = 0.013f, .Coarseness = 1.7f,
        .Division = { .TearDensity = 6.4f, .TearDepth = { 0.66f, 0.32f }, .StripDroop = { 30.0f, 26.0f }, .StripTwist = 0.42f },
    });
    const BractProfile Scale
    {
        .Length = 0.135f, .Width = 0.105f, .FootWidth = 0.75f, .WidestPosition = 0.36f, .TipShape = 1.9f, .TipPoint = 0.80f, .Wrap = 80.0f, .WrapTip = 46.0f, .Curl = -26.0f, .CurlOnset = 1.4f, .RibRelief = 0.0002f, .RibCount = 9.0f,
        .Pigment = DecodePigment(0xD8B45Cu), .FootPigment = DecodePigment(0xE0C880u), .TipPigment = DecodePigment(0xA87A40u), .TipShare = 0.35f, .Underside = DecodeTissue(0xA98A4Au), .UndersideShare = 0.9f,
    };
    BractProfile Lifted = Scale;
    Lifted.Wrap = 26.0f; Lifted.WrapTip = 22.0f; Lifted.Curl = 70.0f;
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathWall = 0.0054f, .PetioleOpening = 114.0f, .PetioleWall = 0.55f, .PetioleLength = { 0.28f, 0.05f }, .PetioleArch = 6.0f, .BladeTurn = { 3.0f, 4.0f }, .SheathPigment = DecodeTissue(0xA4B868u), .SheathLining = DecodeTissue(0xD6DAB0u),
                        .PetiolePigment = DecodeTissue(0xAEC26Cu), .PetioleGroove = DecodeTissue(0xBCCC7Eu) },
            .LeafCount = { 8.0f, 1.5f }, .YoungScale = 0.95f, .OldScale = 0.86f, .Divergence = 148.0f, .DivergenceDrift = 14.0f, .SheathLength = { 2.45f, 0.30f }, .Stagger = 0.26f, .FootRadius = 0.074f, .TipRadius = 0.044f, .Taper = 0.90f,
            .LeanAngle = { 4.0f, 3.0f }, .YoungOpening = 4.0f, .OldOpening = 50.0f, .DeadLeafCount = { 1.6f, 1.0f }, .StubCount = 13u, .FootPigment = DecodePigment(0xB4A068u), .StubPigment = DecodePigment(0xA88E6Cu),
            .Bloom = std::make_shared<HandRaceme>(HandRacemeProfile
            {
                .Peduncle = 0.42f, .PeduncleRadius = 0.0180f, .Hang = { 150.0f, 12.0f }, .FruitLength = 0.40f, .BareLength = 0.34f, .HandCount = 5u, .FingerCount = 12u, .FingerLength = 0.072f, .FingerRadius = 0.0120f, .FingerTurn = 58.0f, .EdgeRelief = 0.080f, .HandSpan = 160.0f,
                .Bud = { .Bract = Scale, .Count = 9u, .Length = 0.175f, .Radius = 0.040f },
                .Lifted = Lifted, .LiftedCount = 2u, .FlowerCount = 12u, .FlowerLength = 0.040f, .StalkPigment = DecodePigment(0x9DB058u), .ScarPigment = DecodePigment(0xC8B888u), .FruitPigment = DecodePigment(0xA0B850u), .EndPigment = DecodePigment(0x4A3A26u),
                .FlowerPigment = DecodePigment(0xEFE2A8u), .FlowerTip = DecodePigment(0xE0A83Cu),
            }),
            .BloomShare = 0.45f, .BloomLean = 26.0f, .JuvenileVigour = 0.68f, .JuvenileBreadth = 0.66f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.090f, .CormDepth = 0.18f, .RhizomeCount = 2u, .RhizomeLength = { 0.44f, 0.12f }, .RhizomeRadius = 0.034f, .RhizomeDepth = 0.09f, .CordCount = 40u, .CordLength = { 0.62f, 0.26f }, .CordRadius = 0.0030f,
                                                           .CordDive = { 28.0f, 24.0f }, .LateralCount = 4u, .CormPigment = DecodePigment(0x86684Au), .CordPigment = DecodePigment(0xB4966Eu) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x74A83Cu), .YoungLamina = DecodeTissue(0xA6CC58u), .Withered = DecodePigment(0xB08C52u), .Stem = DecodeTissue(0xA4B868u), .StemFoot = DecodeTissue(0xA8905Eu),
        .Variation = 0.12f, .WitheredShare = 0.08f, .TipWithering = 0.06f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    ETHIOPIAN BANANA
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateEthiopianBanana()
{
    PlantSpecies Species {};
    Species.Token          = "ethiopian_banana";
    Species.VernacularName = "Ethiopian banana";
    Species.BotanicalName  = "Ensete ventricosum";
    Species.HabitSummary   = "Solitary giant with a swollen foot and no suckers; stiff blades with red midribs form a shuttlecock around a trunk of maroon bracts";
    Species.Assemblage     = "Banana relatives";
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .Evenness = 0.0f, .EdgeVigour = 1.0f, .VigourSpread = 0.06f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 2.85f, .Venation = FormulatePaddleVenation({ .StationCount = 30u, .HalfWidth = 0.112f, .WidestPosition = 0.56f, .FootWidth = 0.20f, .FootShape = 0.95f, .FootDrop = 0.0f, .TipShape = 2.2f, .TipPoint = 0.80f, .Advance = 0.050f }),
        .PleatCount = 9u, .PleatGathering = 0.0f, .Asymmetry = 0.06f, .VeinBow = 0.10f, .VeinRelief = 0.0007f, .Quilting = 0.0012f,
        .Fall = { 34.0f, 14.0f }, .FallOnset = 2.0f, .Twist = { 0.0f, 16.0f }, .Fold = { 20.0f, 8.0f }, .Sag = { -28.0f, 12.0f }, .Undulation = 0.036f, .WaveCount = 9.0f,
        .RibRadius = 0.0360f, .RibTaper = 0.10f, .RibOpening = 80.0f, .RibWall = 0.64f, .RibPigment = DecodeTissue(0x9A2C34u), .GroovePigment = DecodeTissue(0xB4565Au), .VeinTint = { 1.10f, 1.08f, 1.05f }, .MarginTint = { 1.35f, 0.62f, 0.70f },
        .Underside = DecodeTissue(0x9AB088u), .UndersideShare = 0.65f, .VernationAge = 0.10f, .RollRadius = 0.022f, .Coarseness = 1.7f,
        .Division = { .TearDensity = 1.1f, .TearDepth = { 0.42f, 0.28f }, .StripDroop = { 14.0f, 16.0f }, .StripTwist = 0.25f },
    });
    const BractProfile Persistent
    {
        .Length = 0.300f, .Width = 0.230f, .FootWidth = 0.62f, .WidestPosition = 0.36f, .TipShape = 2.0f, .TipPoint = 0.72f, .Wrap = 58.0f, .WrapTip = 34.0f, .Curl = 26.0f, .CurlOnset = 2.2f, .Undulation = 0.06f, .RibRelief = 0.0005f, .RibCount = 11.0f,
        .Pigment = DecodePigment(0x8E3438u), .FootPigment = DecodePigment(0xB86A58u), .TipPigment = DecodePigment(0x4E2822u), .TipShare = 0.30f, .Underside = DecodeTissue(0x5C2430u), .UndersideShare = 0.85f,
    };
    BractProfile Closed = Persistent;
    Closed.Length = 0.240f; Closed.Width = 0.200f; Closed.Wrap = 82.0f; Closed.WrapTip = 50.0f; Closed.Curl = -26.0f; Closed.CurlOnset = 1.4f;
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 150.0f, .MouthOpening = 112.0f, .SheathWall = 0.0120f, .PetioleOpening = 98.0f, .PetioleWall = 0.56f, .PetioleLength = { 0.20f, 0.03f }, .PetioleArch = 4.0f, .BladeTurn = { 3.0f, 3.0f }, .SheathPigment = DecodeTissue(0x98A060u),
                        .SheathLining = DecodeTissue(0xD2C8A0u), .PetiolePigment = DecodeTissue(0xA04A44u), .PetioleGroove = DecodeTissue(0xB8685Cu), .Mottle = { .Pigment = DecodePigment(0x6A3A34u), .Share = 0.24f, .Extent = 0.090f, .Stretch = 3.6f } },
            .LeafCount = { 14.0f, 1.5f }, .YoungScale = 0.90f, .OldScale = 0.84f, .Divergence = 137.5f, .DivergenceDrift = 8.0f, .SheathLength = { 1.95f, 0.18f }, .Stagger = 0.24f, .FootRadius = 0.235f, .TipRadius = 0.128f, .Taper = 0.62f, .Belly = 0.20f,
            .LeanAngle = { 1.5f, 1.5f }, .YoungOpening = 5.0f, .OldOpening = 66.0f, .DeadLeafCount = { 2.4f, 0.8f }, .StubCount = 18u, .FootPigment = DecodePigment(0x8E8058u), .StubPigment = DecodePigment(0x6C523Eu),
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.62f, .Length = 1.05f, .AxisRadius = 0.058f, .TipRadius = 0.034f, .Hang = { 150.0f, 8.0f }, .AxisPigment = DecodePigment(0xA8925Cu), .StalkPigment = DecodePigment(0x8EA056u),
                .Tiers =
                {
                    { .Bract = Persistent, .Count = 44u, .Start = 0.0f, .Finish = 0.94f, .Divergence = 137.5f, .FootOpening = 74.0f, .TipOpening = 26.0f, .FootScale = 0.92f, .TipScale = 0.84f, .Radius = 0.050f, .TipRadius = 0.034f, .Drift = 6.0f,
                      .AgedPigment = DecodePigment(0x4C2E22u), .AgedShare = 0.85f, .FlowerCount = 12u, .FlowerLength = 0.062f, .FlowerRadius = 0.0042f, .FlowerSpread = 0.72f, .FlowerLift = 0.34f, .FlowerPigment = DecodePigment(0xEDE2BCu), .FlowerTip = DecodePigment(0xC89A50u) },
                },
                .Bud = { .Bract = Closed, .Count = 10u, .Length = 0.300f, .Radius = 0.098f },
            }),
            .BloomShare = 0.62f, .BloomLean = 22.0f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.270f, .CormDepth = 0.42f, .CormRings = 9.0f, .CordCount = 96u, .CordLength = { 0.95f, 0.40f }, .CordRadius = 0.0044f, .CordDive = { 30.0f, 28.0f }, .LateralCount = 5u,
                                                           .CormPigment = DecodePigment(0x7E6248u), .CordPigment = DecodePigment(0xAA8E6Cu) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x5A9636u), .YoungLamina = DecodeTissue(0x8CC04Au), .Withered = DecodePigment(0x94683Eu), .Stem = DecodeTissue(0x98A060u), .StemFoot = DecodeTissue(0x86744Eu),
        .Variation = 0.10f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    TRAVELLER'S PALM
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTravellersPalm()
{
    PlantSpecies Species {};
    Species.Token          = "travellers_palm";
    Species.VernacularName = "Traveller's palm";
    Species.BotanicalName  = "Ravenala madagascariensis";
    Species.HabitSummary   = "Immense flat fan on a ringed trunk; the leaf stalks interlock in chevrons at their feet and hold combed, torn paddles";
    Species.Assemblage     = "Banana relatives";
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .Evenness = 0.0f, .EdgeVigour = 1.0f, .VigourSpread = 0.06f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 1.86f, .Venation = FormulatePaddleVenation({ .StationCount = 26u, .HalfWidth = 0.148f, .WidestPosition = 0.42f, .FootWidth = 0.68f, .FootShape = 0.50f, .FootDrop = 0.022f, .TipShape = 3.6f, .TipPoint = 0.52f, .Advance = 0.040f }),
        .PleatCount = 6u, .PleatGathering = 0.0f, .Asymmetry = 0.07f, .VeinBow = 0.08f, .VeinRelief = 0.0006f, .Quilting = 0.0010f,
        .Fall = { 30.0f, 14.0f }, .FallOnset = 1.8f, .Twist = { 0.0f, 24.0f }, .Fold = { 10.0f, 8.0f }, .Sag = { -20.0f, 12.0f }, .Undulation = 0.030f, .WaveCount = 7.0f,
        .RibRadius = 0.0190f, .RibTaper = 0.12f, .RibOpening = 92.0f, .RibWall = 0.70f, .RibPigment = DecodeTissue(0xB6BE86u), .GroovePigment = DecodeTissue(0xA9B87Au), .VeinTint = { 1.10f, 1.10f, 1.06f },
        .Underside = DecodeTissue(0x8FA88Au), .UndersideShare = 0.70f, .VernationAge = 0.08f, .RollRadius = 0.014f, .Coarseness = 1.75f,
        .Division = { .TearDensity = 5.6f, .TearDepth = { 0.74f, 0.24f }, .StripDroop = { 18.0f, 20.0f }, .StripTwist = 0.30f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<CordRootGrowth>(CordRootProfile { .CordCount = 84u, .CordLength = { 0.95f, 0.35f }, .CordRadius = 0.0048f, .CordDive = { 34.0f, 28.0f }, .LateralCount = 4u, .CormPigment = DecodePigment(0x6E5A46u), .CordPigment = DecodePigment(0x8E745Au) }),
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 104.0f, .MouthOpening = 86.0f, .SheathWall = 0.0150f, .PetioleRadius = 0.0265f, .PetioleOpening = 96.0f, .PetioleWall = 0.66f, .PetioleLength = { 1.58f, 0.12f }, .PetioleArch = 4.0f, .BladeTurn = { 4.0f, 5.0f }, .BladeRoll = { 74.0f, 16.0f },
                        .SheathPigment = DecodeTissue(0xA2AE74u), .SheathLining = DecodeTissue(0xD4D2A6u), .PetiolePigment = DecodeTissue(0x9FB274u), .PetioleGroove = DecodeTissue(0xB4C08Au) },
            .LeafCount = { 21.0f, 2.0f }, .LeafScale = { 1.0f, 0.05f }, .YoungScale = 0.92f, .OldScale = 0.94f, .Divergence = 180.0f, .DivergenceDrift = 2.0f,
            .Trunk = { .Height = { 1.45f, 0.25f }, .FootRadius = 0.150f, .TipRadius = 0.128f, .ScarPitch = 0.062f, .ScarHeight = 0.027f, .ScarWidth = 0.420f, .ScarRelief = 0.0070f, .Divergence = 180.0f, .Pigment = DecodePigment(0x6E5E4Au), .ScarPigment = DecodePigment(0x9A8A70u), .EyePigment = DecodePigment(0x8A7A62u) },
            .InsertionSpan = 0.46f, .SheathLength = { 0.66f, 0.05f }, .Stagger = 0.10f, .FootRadius = 0.128f, .TipRadius = 0.060f, .Taper = 0.85f, .LeanAngle = { 1.0f, 1.0f }, .YoungOpening = 1.0f, .OldOpening = 84.0f,
            .StubCount = 0u, .FootPigment = DecodePigment(0xB08A5Cu), .StubPigment = DecodePigment(0x8E6A48u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.06f, .Length = 0.52f, .AxisRadius = 0.0170f, .TipRadius = 0.0100f, .ZigZag = 0.014f, .AxisPigment = DecodePigment(0x9AA868u), .StalkPigment = DecodePigment(0x9AA868u),
                .Tiers = { { .Bract = { .Length = 0.26f, .Width = 0.150f, .FootWidth = 0.80f, .WidestPosition = 0.20f, .TipShape = 1.3f, .TipPoint = 0.95f, .Wrap = 22.0f, .WrapTip = 12.0f, .Keel = 60.0f, .Curl = -10.0f, .RibRelief = 0.0003f,
                                        .Pigment = DecodePigment(0xC6CC96u), .FootPigment = DecodePigment(0xB4BE80u), .TipPigment = DecodePigment(0x9A8A56u), .TipShare = 0.30f, .MarginPigment = DecodePigment(0xA08A5Au), .MarginShare = 0.12f, .Underside = DecodeTissue(0x98A86Eu), .UndersideShare = 0.7f },
                             .Count = 8u, .Divergence = 180.0f, .FootOpening = 66.0f, .TipOpening = 34.0f, .FootScale = 1.0f, .TipScale = 0.62f, .Radius = 0.014f, .TipRadius = 0.007f, .FlowerCount = 5u, .FlowerLength = 0.170f, .FlowerRadius = 0.0040f, .FlowerSpread = 0.30f, .FlowerLift = 0.45f,
                             .FlowerPigment = DecodePigment(0xF2EED8u), .FlowerTip = DecodePigment(0xE4E0C0u) } },
            }),
            .Count = { 2.0f, 0.8f }, .Share = 0.60f, .Height = { 0.42f, 0.06f }, .Radius = 0.0160f, .LeanAngle = { 40.0f, 12.0f }, .NodAngle = { -6.0f, 6.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4A8238u), .YoungLamina = DecodeTissue(0x82B44Cu), .Withered = DecodePigment(0x94703Eu), .Stem = DecodeTissue(0x9FB274u), .StemFoot = DecodeTissue(0x9A7A50u),
        .Variation = 0.10f, .WitheredShare = 0.06f, .TipWithering = 0.05f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      CRANE FLOWER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateCraneFlower()
{
    PlantSpecies Species {};
    Species.Token          = "crane_flower";
    Species.VernacularName = "Crane flower";
    Species.BotanicalName  = "Strelitzia reginae";
    Species.HabitSummary   = "Tight clump of leathery blue-green paddles on rigid stalks; orange crests and blue arrows rise from horizontal beaks";
    Species.Assemblage     = "Banana relatives";
    Species.Stand          = { .ShootCount = { 8.0f, 1.2f }, .Radius = 0.36f, .Evenness = 0.90f, .EdgeVigour = 0.84f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.45f, .Venation = FormulatePaddleVenation({ .StationCount = 24u, .HalfWidth = 0.158f, .WidestPosition = 0.42f, .FootWidth = 0.34f, .FootShape = 0.70f, .FootDrop = 0.0f, .TipShape = 1.9f, .TipPoint = 0.82f, .Advance = 0.150f }),
        .PleatCount = 3u, .PleatGathering = 0.0f, .Asymmetry = 0.05f, .VeinBow = 0.08f, .VeinRelief = 0.00022f, .Quilting = 0.00030f,
        .Fall = { 12.0f, 10.0f }, .FallOnset = 1.8f, .Twist = { 0.0f, 16.0f }, .Fold = { 30.0f, 10.0f }, .Sag = { -26.0f, 12.0f }, .Undulation = 0.050f, .WaveCount = 4.0f,
        .RibRadius = 0.0064f, .RibTaper = 0.14f, .RibOpening = 90.0f, .RibWall = 0.75f, .RibPigment = DecodeTissue(0xC0AE86u), .GroovePigment = DecodeTissue(0xC49A7Eu), .VeinTint = { 1.06f, 1.06f, 1.04f }, .MarginTint = { 1.40f, 1.02f, 0.92f },
        .Underside = DecodeTissue(0x9AB0A0u), .UndersideShare = 0.85f, .VernationAge = 0.16f, .RollRadius = 0.007f,
        .Division = { .TearDensity = 0.7f, .TearDepth = { 0.34f, 0.24f }, .StripDroop = { 8.0f, 8.0f }, .StripTwist = 0.15f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 128.0f, .MouthOpening = 108.0f, .SheathWall = 0.0042f, .PetioleRadius = 0.0082f, .PetioleOpening = 128.0f, .PetioleWall = 0.80f, .PetioleLength = { 0.72f, 0.10f }, .PetioleArch = 5.0f, .BladeTurn = { 6.0f, 8.0f }, .BladeRoll = { 26.0f, 26.0f },
                        .SheathPigment = DecodeTissue(0x8A9C74u), .SheathLining = DecodeTissue(0xCFCBA6u), .PetiolePigment = DecodeTissue(0x7E9A7Cu), .PetioleGroove = DecodeTissue(0xA8A886u) },
            .LeafCount = { 6.0f, 1.2f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.90f, .OldScale = 0.90f, .Divergence = 180.0f, .DivergenceDrift = 7.0f, .SheathLength = { 0.19f, 0.03f }, .Stagger = 0.35f, .FootRadius = 0.032f, .TipRadius = 0.018f,
            .YoungOpening = 3.0f, .OldOpening = 34.0f, .StubCount = 3u, .FootPigment = DecodePigment(0xB0A078u), .StubPigment = DecodePigment(0x8C7252u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<CraneFlower>(CraneProfile
            {
                .Spathe = { .Length = 0.190f, .Width = 0.066f, .FootWidth = 0.86f, .WidestPosition = 0.14f, .TipShape = 1.10f, .TipPoint = 1.0f, .Wrap = 16.0f, .WrapTip = 8.0f, .Keel = 64.0f, .Curl = -9.0f, .RibRelief = 0.0002f,
                            .Pigment = DecodePigment(0x7C947Eu), .FootPigment = DecodePigment(0x829A78u), .TipPigment = DecodePigment(0xA08A6Au), .TipShare = 0.32f, .MarginPigment = DecodePigment(0xC0344Eu), .MarginShare = 0.42f },
                .Sepal  = { .Length = 0.104f, .Width = 0.027f, .FootWidth = 0.36f, .WidestPosition = 0.40f, .TipShape = 1.6f, .TipPoint = 0.96f, .Wrap = 34.0f, .WrapTip = 26.0f, .Keel = 14.0f, .Curl = 8.0f, .RibRelief = 0.0002f, .RibCount = 3.0f,
                            .Pigment = DecodePigment(0xF07A10u), .FootPigment = DecodePigment(0xF4B24Cu), .FootShare = 0.22f },
                .Arrow  = { .Length = 0.086f, .Width = 0.0135f, .FootWidth = 0.42f, .WidestPosition = 0.74f, .TipShape = 1.4f, .TipPoint = 0.95f, .Wrap = 40.0f, .WrapTip = 24.0f, .Keel = 34.0f, .Pigment = DecodePigment(0x2438A0u), .FootPigment = DecodePigment(0x7A86C8u), .FootShare = 0.18f },
                .FlowerCount = 3u,
            }),
            .Count = { 1.0f, 0.5f }, .Share = 0.62f, .Height = { 1.10f, 0.14f }, .Radius = 0.0075f, .LeanAngle = { 11.0f, 9.0f }, .NodAngle = { 4.0f, 5.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CordCount = 20u, .CordLength = { 0.46f, 0.16f }, .CordRadius = 0.0085f, .CordDive = { 46.0f, 26.0f }, .LateralCount = 2u, .CormPigment = DecodePigment(0x9A7E54u), .CordPigment = DecodePigment(0xC0A070u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x567E60u), .YoungLamina = DecodeTissue(0x7EA480u), .Withered = DecodePigment(0x9A7A4Cu), .Stem = DecodeTissue(0x7E9A7Cu), .StemFoot = DecodeTissue(0x9A8E66u),
        .Variation = 0.10f, .WitheredShare = 0.04f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  HANGING LOBSTER CLAW
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateHangingLobsterClaw()
{
    PlantSpecies Species {};
    Species.Token          = "hanging_lobster_claw";
    Species.VernacularName = "Hanging lobster claw";
    Species.BotanicalName  = "Heliconia rostrata";
    Species.HabitSummary   = "Tufted stems with upright banana-like blades; scarlet, yellow-tipped beaks hang in two ranks from a zigzag stalk";
    Species.Assemblage     = "Heliconias and gingers";
    Species.Stand          = { .ShootCount = { 9.0f, 1.5f }, .Radius = 0.52f, .Evenness = 0.85f, .EdgeVigour = 0.78f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.98f, .Venation = FormulatePaddleVenation({ .StationCount = 24u, .HalfWidth = 0.128f, .WidestPosition = 0.42f, .FootWidth = 0.55f, .FootShape = 0.55f, .FootDrop = 0.012f, .TipShape = 2.4f, .TipPoint = 0.82f, .Advance = 0.095f }),
        .PleatCount = 5u, .PleatGathering = 0.0f, .Asymmetry = 0.08f, .VeinBow = 0.10f, .VeinRelief = 0.0004f, .Quilting = 0.0007f,
        .Fall = { 40.0f, 18.0f }, .FallOnset = 1.8f, .Twist = { 0.0f, 24.0f }, .Fold = { 8.0f, 10.0f }, .Sag = { -24.0f, 12.0f }, .Undulation = 0.045f, .WaveCount = 6.0f,
        .RibRadius = 0.0068f, .RibTaper = 0.14f, .RibOpening = 88.0f, .RibWall = 0.70f, .RibPigment = DecodeTissue(0xA8B870u), .GroovePigment = DecodeTissue(0x9AB464u), .VeinTint = { 1.12f, 1.12f, 1.06f },
        .Underside = DecodeTissue(0x8CB074u), .UndersideShare = 0.60f, .VernationAge = 0.22f, .RollRadius = 0.0075f, .Coarseness = 1.25f,
        .Division = { .TearDensity = 1.7f, .TearDepth = { 0.62f, 0.30f }, .StripDroop = { 14.0f, 16.0f }, .StripTwist = 0.25f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathWall = 0.0024f, .PetioleRadius = 0.0078f, .PetioleOpening = 118.0f, .PetioleWall = 0.62f, .PetioleLength = { 0.36f, 0.09f }, .PetioleArch = 6.0f, .BladeTurn = { 6.0f, 6.0f }, .SheathPigment = DecodeTissue(0x86A256u), .SheathLining = DecodeTissue(0xC2C89Au),
                        .PetiolePigment = DecodeTissue(0x8CAC58u), .PetioleGroove = DecodeTissue(0xA2BA70u), .Mottle = { .Pigment = DecodePigment(0x8A4A3Cu), .Share = 0.16f, .Extent = 0.030f, .Stretch = 4.0f } },
            .LeafCount = { 5.0f, 1.0f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.90f, .OldScale = 0.86f, .Divergence = 180.0f, .DivergenceDrift = 12.0f, .SheathLength = { 1.10f, 0.18f }, .Stagger = 0.42f, .FootRadius = 0.0200f, .TipRadius = 0.0115f, .Taper = 1.0f,
            .LeanAngle = { 5.0f, 4.0f }, .YoungOpening = 3.0f, .OldOpening = 32.0f, .StubCount = 2u, .FootPigment = DecodePigment(0x9A7A50u), .StubPigment = DecodePigment(0x9A7850u),
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.40f, .Length = 0.52f, .AxisRadius = 0.0066f, .TipRadius = 0.0036f, .Hang = { 166.0f, 6.0f }, .ZigZag = 0.0075f, .AxisPigment = DecodePigment(0xC21E26u), .StalkPigment = DecodePigment(0x9A6A3Cu),
                .Tiers = { { .Bract = { .Length = 0.128f, .Width = 0.112f, .FootWidth = 0.82f, .WidestPosition = 0.26f, .TipShape = 1.30f, .TipPoint = 1.0f, .Wrap = 26.0f, .WrapTip = 12.0f, .Keel = 58.0f, .Curl = 16.0f, .CurlOnset = 2.0f, .RibRelief = 0.00015f,
                                        .Pigment = DecodePigment(0xCC161Au), .FootPigment = DecodePigment(0xC01620u), .TipPigment = DecodePigment(0xF0CE3Au), .TipShare = 0.52f, .MarginPigment = DecodePigment(0x8CB03Au), .MarginShare = 0.16f },
                             .Count = 17u, .Divergence = 180.0f, .FootOpening = 94.0f, .TipOpening = 54.0f, .FootScale = 1.0f, .TipScale = 0.56f, .Radius = 0.0045f, .TipRadius = 0.0025f, .Drift = 4.0f, .FlowerCount = 4u, .FlowerLength = 0.042f, .FlowerRadius = 0.0024f, .FlowerSpread = 0.16f, .FlowerLift = 0.40f,
                             .FlowerPigment = DecodePigment(0xF4E6A0u), .FlowerTip = DecodePigment(0xF0D040u) } },
            }),
            .BloomShare = 0.62f, .BloomLean = 34.0f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.20f, 0.06f }, .RhizomeRadius = 0.0150f, .RhizomeDepth = 0.045f, .CordCount = 18u, .CordLength = { 0.38f, 0.16f }, .CordRadius = 0.0022f, .CordDive = { 40.0f, 28.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0x9A7850u), .CordPigment = DecodePigment(0xB49A70u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4A8C3Au), .YoungLamina = DecodeTissue(0x86BC4Eu), .Withered = DecodePigment(0x9A7844u), .Stem = DecodeTissue(0x86A256u), .StemFoot = DecodeTissue(0x907650u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.04f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      MACAW FLOWER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateMacawFlower()
{
    PlantSpecies Species {};
    Species.Token          = "macaw_flower";
    Species.VernacularName = "Macaw flower";
    Species.BotanicalName  = "Heliconia bihai";
    Species.HabitSummary   = "Tall rank heliconia; an upright ladder of deep red, green-keeled boats holds rainwater around its flowers";
    Species.Assemblage     = "Heliconias and gingers";
    Species.Stand          = { .ShootCount = { 6.0f, 1.2f }, .Radius = 0.62f, .Evenness = 0.85f, .EdgeVigour = 0.80f, .VigourSpread = 0.12f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 1.42f, .Venation = FormulatePaddleVenation({ .StationCount = 26u, .HalfWidth = 0.124f, .WidestPosition = 0.44f, .FootWidth = 0.62f, .FootShape = 0.50f, .FootDrop = 0.014f, .TipShape = 2.8f, .TipPoint = 0.74f, .Advance = 0.075f }),
        .PleatCount = 6u, .PleatGathering = 0.0f, .Asymmetry = 0.08f, .VeinBow = 0.10f, .VeinRelief = 0.0005f, .Quilting = 0.0008f,
        .Fall = { 52.0f, 20.0f }, .FallOnset = 1.7f, .Twist = { 0.0f, 24.0f }, .Fold = { 6.0f, 10.0f }, .Sag = { -26.0f, 12.0f }, .Undulation = 0.036f, .WaveCount = 7.0f,
        .RibRadius = 0.0105f, .RibTaper = 0.13f, .RibOpening = 86.0f, .RibWall = 0.66f, .RibPigment = DecodeTissue(0xA88A66u), .GroovePigment = DecodeTissue(0x9DB468u), .VeinTint = { 1.12f, 1.12f, 1.06f },
        .Underside = DecodeTissue(0x8CAE7Au), .UndersideShare = 0.60f, .VernationAge = 0.22f, .RollRadius = 0.010f, .Coarseness = 1.45f,
        .Division = { .TearDensity = 2.4f, .TearDepth = { 0.66f, 0.30f }, .StripDroop = { 18.0f, 18.0f }, .StripTwist = 0.30f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathWall = 0.0034f, .PetioleRadius = 0.0118f, .PetioleOpening = 116.0f, .PetioleWall = 0.60f, .PetioleLength = { 0.50f, 0.10f }, .PetioleArch = 7.0f, .BladeTurn = { 6.0f, 6.0f }, .SheathPigment = DecodeTissue(0x7C9450u), .SheathLining = DecodeTissue(0xC2C89Au),
                        .PetiolePigment = DecodeTissue(0x88A456u), .PetioleGroove = DecodeTissue(0x9EB46Cu), .Mottle = { .Pigment = DecodePigment(0x6A4432u), .Share = 0.30f, .Extent = 0.040f, .Stretch = 4.0f } },
            .LeafCount = { 5.0f, 1.0f }, .LeafScale = { 1.0f, 0.10f }, .YoungScale = 0.90f, .OldScale = 0.84f, .Divergence = 180.0f, .DivergenceDrift = 10.0f, .SheathLength = { 1.55f, 0.20f }, .Stagger = 0.46f, .FootRadius = 0.0310f, .TipRadius = 0.0170f, .Taper = 1.0f,
            .LeanAngle = { 4.0f, 3.0f }, .YoungOpening = 3.0f, .OldOpening = 34.0f, .StubCount = 3u, .FootPigment = DecodePigment(0x8A6E4Au), .StubPigment = DecodePigment(0x957048u),
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.40f, .Length = 0.40f, .AxisRadius = 0.0105f, .TipRadius = 0.0050f, .ZigZag = 0.0115f, .AxisPigment = DecodePigment(0xC4281Eu), .StalkPigment = DecodePigment(0x9AB060u),
                .Tiers = { { .Bract = { .Length = 0.165f, .Width = 0.150f, .FootWidth = 0.84f, .WidestPosition = 0.20f, .TipShape = 1.05f, .TipPoint = 1.0f, .Wrap = 46.0f, .WrapTip = 16.0f, .Keel = 42.0f, .Curl = -24.0f, .CurlOnset = 1.8f, .RibRelief = 0.0002f,
                                        .Pigment = DecodePigment(0xC81C18u), .FootPigment = DecodePigment(0xD8461Eu), .TipPigment = DecodePigment(0x9A2A1Au), .TipShare = 0.20f, .MarginPigment = DecodePigment(0x3E7A2Cu), .MarginShare = 0.20f },
                             .Count = 9u, .Divergence = 180.0f, .FootOpening = 70.0f, .TipOpening = 34.0f, .FootScale = 1.0f, .TipScale = 0.52f, .Radius = 0.0075f, .TipRadius = 0.0035f, .Drift = 4.0f, .FlowerCount = 7u, .FlowerLength = 0.055f, .FlowerRadius = 0.0026f, .FlowerSpread = 0.30f, .FlowerLift = 0.48f,
                             .FlowerPigment = DecodePigment(0xE8E8C4u), .FlowerTip = DecodePigment(0x8CB05Au) } },
            }),
            .BloomShare = 0.72f, .BloomLean = 5.0f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.28f, 0.08f }, .RhizomeRadius = 0.0230f, .RhizomeDepth = 0.060f, .CordCount = 24u, .CordLength = { 0.48f, 0.20f }, .CordRadius = 0.0026f, .CordDive = { 40.0f, 28.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0x8E6E4Au), .CordPigment = DecodePigment(0xAE9068u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x468636u), .YoungLamina = DecodeTissue(0x80B648u), .Withered = DecodePigment(0x94703Eu), .Stem = DecodeTissue(0x7C9450u), .StemFoot = DecodeTissue(0x866A48u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.04f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   SWISS CHEESE PLANT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateSwissCheesePlant()
{
    PlantSpecies Species {};
    Species.Token          = "swiss_cheese_plant";
    Species.VernacularName = "Swiss cheese plant";
    Species.BotanicalName  = "Monstera deliciosa";
    Species.HabitSummary   = "Climber on cord-like aerial roots; young leaves are plain hearts, adult ones are cut into straps with windows beside the midrib";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 5.0f, 0.8f }, .Radius = 0.62f, .Evenness = 0.92f, .EdgeVigour = 0.52f, .VigourSpread = 0.10f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.62f, .Venation = FormulateArrowVenation({ .VeinCount = 9u, .HalfWidth = 0.60f, .WidestPosition = 0.26f, .TipShape = 1.85f, .TipPoint = 0.74f, .Advance = 0.25f, .LobeLength = 0.27f, .LobeAxis = 0.27f, .LobeWidth = 0.27f, .SinusWidth = 0.015f }),
        .Asymmetry = 0.06f, .VeinBow = 0.10f, .VeinRelief = 0.0020f, .Quilting = 0.0042f, .CrossRelief = 0.0003f, .CrossCount = 11.0f, .CordRadius = 0.0021f,
        .Fall = { 30.0f, 14.0f }, .FallOnset = 1.5f, .Twist = { 0.0f, 14.0f }, .Fold = { 5.0f, 7.0f }, .Sag = { -24.0f, 10.0f }, .LobeFall = 0.20f, .Undulation = 0.020f, .WaveCount = 4.0f,
        .RibRadius = 0.0074f, .RibTaper = 0.18f, .RibOpening = 112.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xA9BE6Eu), .GroovePigment = DecodeTissue(0xB4C676u), .VeinTint = { 1.55f, 1.42f, 1.30f },
        .Underside = DecodeTissue(0x86A86Eu), .UndersideShare = 0.70f, .VernationAge = 0.11f, .RollRadius = 0.0080f,
        .Division = { .SplitDepth = 0.68f, .SplitSpread = 0.06f, .SplitWidth = 0.27f, .LobeRounding = 0.055f, .WindowShare = 0.80f, .WindowStart = 0.055f, .WindowFinish = 0.18f, .WindowWidth = 0.34f, .JuvenileScale = 0.42f, .AdultScale = 0.74f, .IntactPanels = 4u },
    });
    Species.ShootSequence  =
    {
        std::make_shared<ScramblerGrowth>(ScramblerProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 128.0f, .MouthOpening = 118.0f, .SheathWall = 0.0040f, .PetioleRadius = 0.0092f, .PetioleOpening = 166.0f, .PetioleWall = 0.90f, .PetioleLength = { 0.66f, 0.12f }, .PetioleArch = 6.0f, .BladeTurn = { 58.0f, 16.0f }, .Pulvinus = 0.26f,
                        .SheathPigment = DecodeTissue(0x6E9A4Au), .SheathLining = DecodeTissue(0xB4C48Au), .PetiolePigment = DecodeTissue(0x5E9040u), .PetioleGroove = DecodeTissue(0x5E9040u) },
            .Length = { 1.12f, 0.16f }, .Radius = 0.0260f, .JointSpacing = 0.066f, .FootOpening = { 80.0f, 5.0f }, .Rise = 58.0f, .LeafStart = 0.12f, .LeafStride = 2u, .FootScale = 0.74f, .SheathLength = 0.10f, .Flank = 0.74f, .YoungOpening = 10.0f, .OldOpening = 62.0f,
            .Roots = { .Count = { 11.0f, 3.0f }, .Radius = 0.0054f, .Start = 0.10f, .Finish = 0.80f, .Bow = 0.22f, .PropShare = 0.72f, .Pigment = DecodePigment(0x80694Cu), .TipPigment = DecodePigment(0xC9C48Cu) },
            .StemPigment = DecodeTissue(0x64904Au), .ScarPigment = DecodePigment(0x9A8A5Cu),
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.175f, .SpadixRadius = 0.0165f, .FloretCount = 640u, .CollarLength = 0.012f, .CollarRadius = 0.0100f, .SpadixPigment = DecodePigment(0xE6DCA8u), .CollarPigment = DecodePigment(0xC6CC8Cu),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.265f, .Width = 0.250f, .FootWidth = 0.42f, .WidestPosition = 0.44f, .TipShape = 2.1f, .TipPoint = 0.80f, .Wrap = 128.0f, .WrapTip = 44.0f, .Curl = 10.0f, .RibRelief = 0.0003f, .RibCount = 8.0f,
                    .Pigment = DecodePigment(0xF4ECCEu), .FootPigment = DecodePigment(0xE2E4B0u), .Underside = DecodeTissue(0xE8E4BCu), .UndersideShare = 0.7f }),
                .Taper = 0.90f, .FloretRelief = 0.60f,
            }),
            .Fruit = std::make_shared<SpadixBloom>(SpadixProfile { .SpadixLength = 0.215f, .SpadixRadius = 0.0290f, .FloretCount = 330u, .CollarLength = 0.010f, .CollarRadius = 0.0125f, .SpadixPigment = DecodeTissue(0x6E9A48u), .CollarPigment = DecodeTissue(0x86A85Cu), .Taper = 0.84f, .FloretRelief = 0.36f }),
            .BloomCount = { 2.4f, 0.6f }, .BloomShare = 0.72f, .BloomStalk = 0.15f, .BloomRadius = 0.0092f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CordCount = 22u, .CordLength = { 0.42f, 0.18f }, .CordRadius = 0.0032f, .CordDive = { 30.0f, 24.0f }, .LateralCount = 4u, .CormPigment = DecodePigment(0x7E6A4Au), .CordPigment = DecodePigment(0x9A8060u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x2C6832u), .YoungLamina = DecodeTissue(0x6CA83Cu), .Withered = DecodePigment(0xA08038u), .Stem = DecodeTissue(0x64904Au), .StemFoot = DecodeTissue(0x7E744Cu),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       GIANT TARO
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateGiantTaro()
{
    PlantSpecies Species {};
    Species.Token          = "giant_taro";
    Species.VernacularName = "Giant taro";
    Species.BotanicalName  = "Alocasia macrorrhizos";
    Species.HabitSummary   = "Stout fibrous trunk; glossy corrugated arrowheads continue their stalks and point at the sky";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 2.0f, 0.5f }, .Radius = 0.62f, .Evenness = 1.0f, .EdgeVigour = 0.62f, .VigourSpread = 0.12f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.66f, .Venation = FormulateArrowVenation({ .VeinCount = 9u, .HalfWidth = 0.50f, .WidestPosition = 0.05f, .TipShape = 1.55f, .TipPoint = 0.92f, .Advance = 0.17f, .LobeLength = 0.44f, .LobeAxis = 0.25f, .LobeWidth = 0.22f, .SinusWidth = 0.035f }),
        .Asymmetry = 0.05f, .VeinBow = 0.10f, .VeinRelief = 0.0032f, .Quilting = 0.0085f, .CrossRelief = 0.0005f, .CrossCount = 10.0f, .CordRadius = 0.0034f,
        .Fall = { 30.0f, 16.0f }, .FallOnset = 1.4f, .Twist = { 0.0f, 16.0f }, .Fold = { 12.0f, 9.0f }, .Sag = { -22.0f, 12.0f }, .LobeFall = 0.16f, .Undulation = 0.045f, .WaveCount = 9.0f,
        .RibRadius = 0.0125f, .RibTaper = 0.14f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xB6CE82u), .GroovePigment = DecodeTissue(0xB6CC7Eu), .VeinTint = { 1.62f, 1.40f, 1.40f },
        .Underside = DecodeTissue(0x8FB67Au), .UndersideShare = 0.60f, .VernationAge = 0.14f, .RollRadius = 0.0110f, .Coarseness = 1.10f, .Division = { .Scallop = 0.030f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.34f, 0.10f }, .RhizomeRadius = 0.030f, .RhizomeDepth = 0.05f, .CordCount = 44u, .CordLength = { 0.55f, 0.22f }, .CordRadius = 0.0034f, .CordDive = { 32.0f, 26.0f }, .LateralCount = 4u,
                                                           .CormPigment = DecodePigment(0x6E523Cu), .CordPigment = DecodePigment(0xA88C68u) }),
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 150.0f, .MouthOpening = 128.0f, .SheathWall = 0.0120f, .PetioleRadius = 0.0180f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.64f, 0.10f }, .PetioleArch = 8.0f, .BladeTurn = { 20.0f, 12.0f }, .Pulvinus = 0.06f,
                        .SheathPigment = DecodeTissue(0x9CBE6Cu), .SheathLining = DecodeTissue(0xD6E0B4u), .PetiolePigment = DecodeTissue(0x8CB65Cu), .PetioleGroove = DecodeTissue(0x8CB65Cu), .Mottle = { .Pigment = DecodePigment(0x7A9A54u), .Share = 0.30f, .Extent = 0.020f, .Stretch = 6.0f } },
            .LeafCount = { 6.0f, 1.0f }, .LeafScale = { 1.0f, 0.10f }, .YoungScale = 0.90f, .OldScale = 0.86f, .Divergence = 137.5f, .DivergenceDrift = 14.0f,
            .Trunk = { .Height = { 0.62f, 0.14f }, .FootRadius = 0.078f, .TipRadius = 0.072f, .ScarPitch = 0.024f, .ScarHeight = 0.0115f, .ScarWidth = 0.300f, .ScarRelief = 0.0042f, .FibreShare = 0.42f, .Pigment = DecodePigment(0x5E4434u), .ScarPigment = DecodePigment(0x9A7C5Eu), .EyePigment = DecodePigment(0x7A5E46u) },
            .InsertionSpan = 0.13f, .SheathLength = { 0.36f, 0.05f }, .Stagger = 0.22f, .FootRadius = 0.070f, .TipRadius = 0.030f, .Taper = 0.90f, .LeanAngle = { 9.0f, 8.0f }, .YoungOpening = 4.0f, .OldOpening = 50.0f,
            .StubCount = 6u, .FootPigment = DecodePigment(0xAEC080u), .StubPigment = DecodePigment(0x7A5640u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.205f, .SpadixRadius = 0.0105f, .FloretCount = 420u, .CollarRadius = 0.0100f, .SpadixPigment = DecodePigment(0xEFE6BEu), .CollarPigment = DecodePigment(0xA4BE78u),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.275f, .Width = 0.120f, .FootWidth = 0.86f, .WidestPosition = 0.36f, .TipShape = 1.8f, .TipPoint = 0.90f, .Wrap = 176.0f, .WrapTip = 34.0f, .Curl = 16.0f, .CurlOnset = 2.0f, .RibRelief = 0.0002f,
                    .Pigment = DecodePigment(0xE6E4AEu), .FootPigment = DecodePigment(0x9ABE72u), .FootShare = 0.34f }),
                .Taper = 0.70f, .FemaleShare = 0.12f, .SterileShare = 0.10f, .AppendixShare = 0.48f, .FloretRelief = 0.70f, .FemalePigment = DecodePigment(0x9CB860u), .AppendixPigment = DecodePigment(0xEADFA0u),
            }),
            .Count = { 2.0f, 0.7f }, .Share = 0.62f, .Height = { 0.30f, 0.06f }, .Radius = 0.0095f, .LeanAngle = { 24.0f, 10.0f }, .NodAngle = { 6.0f, 6.0f },
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            // 📝 Ripe heads: scarlet berries stand free once the green tube of the spathe has split
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.078f, .SpadixRadius = 0.0165f, .FloretCount = 54u, .CollarRadius = 0.0100f, .SpadixPigment = DecodePigment(0xC4281Cu), .CollarPigment = DecodeTissue(0x8CB060u),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.064f, .Width = 0.105f, .FootWidth = 0.86f, .WidestPosition = 0.55f, .TipShape = 3.0f, .TipPoint = 0.60f, .Wrap = 104.0f, .WrapTip = 62.0f, .Curl = 58.0f, .Undulation = 0.10f, .Pigment = DecodeTissue(0xA6BE74u), .FootPigment = DecodeTissue(0x86AA58u) }),
                .Taper = 0.72f, .FloretRelief = 1.25f,
            }),
            .Count = { 1.0f, 0.4f }, .Share = 0.55f, .Height = { 0.22f, 0.04f }, .Radius = 0.0095f, .LeanAngle = { 34.0f, 10.0f }, .NodAngle = { 12.0f, 8.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x3F8A3Au), .YoungLamina = DecodeTissue(0x84C058u), .Withered = DecodePigment(0xB09844u), .Stem = DecodeTissue(0x94BC64u), .StemFoot = DecodeTissue(0x8CB060u),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       KRIS PLANT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateKrisPlant()
{
    PlantSpecies Species {};
    Species.Token          = "kris_plant";
    Species.VernacularName = "Kris plant";
    Species.BotanicalName  = "Alocasia sanderiana";
    Species.HabitSummary   = "Small elephant ear with dagger-like, wavy-edged blades of dark metal, inlaid with silver veins and purple beneath";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 3.0f, 0.7f }, .Radius = 0.17f, .Evenness = 1.0f, .EdgeVigour = 0.82f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.265f, .Venation = FormulateArrowVenation({ .VeinCount = 6u, .HalfWidth = 0.335f, .WidestPosition = 0.04f, .TipShape = 1.30f, .TipPoint = 1.0f, .Advance = 0.17f, .LobeLength = 0.46f, .LobeAxis = 0.22f, .LobeWidth = 0.10f, .SinusWidth = 0.050f }),
        .Asymmetry = 0.04f, .VeinBow = 0.08f, .VeinRelief = 0.0011f, .Quilting = 0.0030f, .CordRadius = 0.0013f,
        .Fall = { 34.0f, 14.0f }, .FallOnset = 1.4f, .Twist = { 0.0f, 12.0f }, .Fold = { 9.0f, 7.0f }, .Sag = { -18.0f, 10.0f }, .LobeFall = 0.12f, .Undulation = 0.030f, .WaveCount = 7.0f,
        .RibRadius = 0.0036f, .RibTaper = 0.16f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0x8A6A78u), .GroovePigment = DecodeTissue(0xD6E2D2u), .VeinTint = { 1.0f, 1.0f, 1.0f },
        .Underside = DecodeTissue(0x5A2C4Au), .UndersideShare = 0.92f, .VernationAge = 0.14f, .RollRadius = 0.0045f, .Division = { .Scallop = 0.200f },
        .Pattern = { .Pigment = DecodePigment(0xD9E6D8u), .RibBand = 0.0030f, .VeinBand = 0.0021f, .MarginBand = 0.0017f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 146.0f, .MouthOpening = 124.0f, .SheathWall = 0.0030f, .PetioleRadius = 0.0046f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.32f, 0.06f }, .PetioleArch = 10.0f, .BladeTurn = { 78.0f, 14.0f }, .Pulvinus = 0.14f,
                        .SheathPigment = DecodeTissue(0x7E8C5Eu), .SheathLining = DecodeTissue(0xC6C8A8u), .PetiolePigment = DecodeTissue(0x6E7A50u), .PetioleGroove = DecodeTissue(0x6E7A50u), .Mottle = { .Pigment = DecodePigment(0x4E3A34u), .Share = 0.42f, .Extent = 0.007f, .Stretch = 1.4f } },
            .LeafCount = { 5.0f, 1.0f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.86f, .OldScale = 0.80f, .Divergence = 137.5f, .DivergenceDrift = 14.0f, .SheathLength = { 0.10f, 0.02f }, .Stagger = 0.30f, .FootRadius = 0.0170f, .TipRadius = 0.0085f,
            .LeanAngle = { 4.0f, 4.0f }, .YoungOpening = 5.0f, .OldOpening = 44.0f, .StubCount = 2u, .FootPigment = DecodePigment(0x8A9266u), .StubPigment = DecodePigment(0x7A5A44u),
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.020f, .CormDepth = 0.045f, .CormRings = 5.0f, .CordCount = 16u, .CordLength = { 0.19f, 0.07f }, .CordRadius = 0.0015f, .CordDive = { 36.0f, 24.0f }, .LateralCount = 3u, .CormPigment = DecodePigment(0x6E523Cu), .CordPigment = DecodePigment(0xC0A886u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x1D3D2Cu), .YoungLamina = DecodeTissue(0x2E5A3Cu), .Withered = DecodePigment(0x9A8840u), .Stem = DecodeTissue(0x6E7A50u), .StemFoot = DecodeTissue(0x7E8458u),
        .Variation = 0.12f, .WitheredShare = 0.02f, .TipWithering = 0.005f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          TARO
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTaro()
{
    PlantSpecies Species {};
    Species.Token          = "taro";
    Species.VernacularName = "Taro";
    Species.BotanicalName  = "Colocasia esculenta";
    Species.HabitSummary   = "Wetland colony on stolons; the stalk ends inside the blade, so velvety shields with a purple eye hang with their tips down";
    Species.Assemblage     = "Aroids";
    Species.WaterDepth     = 0.05f;
    Species.Stand          = { .ShootCount = { 5.0f, 1.0f }, .Radius = 0.62f, .Evenness = 0.95f, .EdgeVigour = 0.74f, .VigourSpread = 0.16f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.40f, .Venation = FormulateArrowVenation({ .VeinCount = 6u, .HalfWidth = 0.47f, .WidestPosition = 0.05f, .TipShape = 1.70f, .TipPoint = 0.88f, .Advance = 0.24f, .LobeLength = 0.46f, .LobeAxis = 0.27f, .LobeWidth = 0.18f, .SinusWidth = 0.085f, .Fusion = 0.21f }),
        .Asymmetry = 0.04f, .VeinBow = 0.10f, .VeinRelief = 0.0015f, .Quilting = 0.0048f, .CrossRelief = 0.0003f, .CrossCount = 9.0f, .CordRadius = 0.0020f,
        .Fall = { 24.0f, 14.0f }, .FallOnset = 1.3f, .Twist = { 0.0f, 16.0f }, .Fold = { -3.0f, 8.0f }, .Sag = { -26.0f, 14.0f }, .LobeFall = 0.10f, .Undulation = 0.060f, .WaveCount = 5.0f,
        .RibRadius = 0.0062f, .RibTaper = 0.15f, .RibOpening = 118.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xAEC68Au), .GroovePigment = DecodeTissue(0xAECB92u), .VeinTint = { 1.50f, 1.26f, 1.35f },
        .Underside = DecodeTissue(0xA2BC9Cu), .UndersideShare = 0.75f, .VernationAge = 0.17f, .RollRadius = 0.0075f, .Pattern = { .Pigment = DecodePigment(0x6A2A4Cu), .JunctionSpot = 0.017f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 148.0f, .MouthOpening = 120.0f, .SheathWall = 0.0070f, .PetioleRadius = 0.0098f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.66f, 0.12f }, .PetioleArch = 16.0f, .BladeTurn = { 88.0f, 14.0f }, .Pulvinus = 0.04f,
                        .SheathPigment = DecodeTissue(0x7C8A58u), .SheathLining = DecodeTissue(0xCDD2ACu), .PetiolePigment = DecodeTissue(0x6E4A58u), .PetioleGroove = DecodeTissue(0x6E4A58u), .Mottle = { .Pigment = DecodePigment(0x86A05Eu), .Share = 0.34f, .Extent = 0.016f, .Stretch = 9.0f } },
            .LeafCount = { 5.0f, 1.0f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.88f, .OldScale = 0.80f, .Divergence = 137.5f, .DivergenceDrift = 16.0f, .SheathLength = { 0.30f, 0.05f }, .Stagger = 0.36f, .FootRadius = 0.0420f, .TipRadius = 0.0200f, .Taper = 0.90f,
            .LeanAngle = { 4.0f, 4.0f }, .YoungOpening = 5.0f, .OldOpening = 46.0f, .StubCount = 3u, .FootPigment = DecodePigment(0xA8A480u), .StubPigment = DecodePigment(0x7E6248u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.130f, .SpadixRadius = 0.0062f, .FloretCount = 320u, .CollarRadius = 0.0062f, .SpadixPigment = DecodePigment(0xF0DC94u), .CollarPigment = DecodePigment(0x9ABC70u),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.290f, .Width = 0.066f, .FootWidth = 0.92f, .WidestPosition = 0.24f, .TipShape = 1.4f, .TipPoint = 0.96f, .Wrap = 176.0f, .WrapTip = 40.0f, .Curl = 20.0f, .CurlOnset = 2.4f,
                    .Pigment = DecodePigment(0xF0B83Cu), .FootPigment = DecodePigment(0x8CB460u), .FootShare = 0.30f }),
                .Taper = 0.55f, .FemaleShare = 0.22f, .SterileShare = 0.10f, .AppendixShare = 0.34f, .FemalePigment = DecodePigment(0x9ABC64u), .AppendixPigment = DecodePigment(0xF2D88Au),
            }),
            .Count = { 1.4f, 0.6f }, .Share = 0.45f, .Height = { 0.40f, 0.07f }, .Radius = 0.0065f, .LeanAngle = { 12.0f, 8.0f }, .NodAngle = { 6.0f, 6.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.046f, .CormDepth = 0.110f, .CormRings = 9.0f, .RhizomeCount = 2u, .RhizomeLength = { 0.42f, 0.14f }, .RhizomeRadius = 0.0062f, .RhizomeDepth = 0.012f, .CordCount = 34u, .CordLength = { 0.32f, 0.12f }, .CordRadius = 0.0018f,
                                                           .CordDive = { 34.0f, 26.0f }, .LateralCount = 3u, .CormPigment = DecodePigment(0x7A5A40u), .CordPigment = DecodePigment(0xCDB692u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4C9054u), .YoungLamina = DecodeTissue(0x86B870u), .Withered = DecodePigment(0xB49A48u), .Stem = DecodeTissue(0x7E9A5Cu), .StemFoot = DecodeTissue(0x8A8A62u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 ARROWLEAF ELEPHANT EAR
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateArrowleafElephantEar()
{
    PlantSpecies Species {};
    Species.Token          = "arrowleaf_elephant_ear";
    Species.VernacularName = "Arrowleaf elephant ear";
    Species.BotanicalName  = "Xanthosoma sagittifolium";
    Species.HabitSummary   = "Thick rooting trunk; bluish arrowheads with an open sinus cut to the stalk lie level on heavy glaucous stems";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 2.0f, 0.5f }, .Radius = 0.58f, .Evenness = 1.0f, .EdgeVigour = 0.66f, .VigourSpread = 0.12f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.54f, .Venation = FormulateArrowVenation({ .VeinCount = 7u, .HalfWidth = 0.48f, .WidestPosition = 0.02f, .TipShape = 1.55f, .TipPoint = 0.90f, .Advance = 0.20f, .LobeLength = 0.55f, .LobeAxis = 0.38f, .LobeWidth = 0.13f, .SinusWidth = 0.150f }),
        .Asymmetry = 0.04f, .VeinBow = 0.12f, .VeinRelief = 0.0022f, .Quilting = 0.0060f, .CrossRelief = 0.0004f, .CrossCount = 9.0f, .CordRadius = 0.0030f,
        .Fall = { 36.0f, 16.0f }, .FallOnset = 1.3f, .Twist = { 0.0f, 14.0f }, .Fold = { 8.0f, 8.0f }, .Sag = { -30.0f, 14.0f }, .LobeFall = 0.24f, .Undulation = 0.040f, .WaveCount = 6.0f,
        .RibRadius = 0.0098f, .RibTaper = 0.15f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xC2D2B0u), .GroovePigment = DecodeTissue(0xBED0A8u), .VeinTint = { 1.60f, 1.38f, 1.44f }, .MarginTint = { 1.25f, 1.20f, 1.20f },
        .Underside = DecodeTissue(0xAEC2AEu), .UndersideShare = 0.80f, .VernationAge = 0.15f, .RollRadius = 0.0100f, .Coarseness = 1.05f,
    });
    Species.ShootSequence  =
    {
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 3u, .RhizomeLength = { 0.15f, 0.05f }, .RhizomeRadius = 0.028f, .RhizomeDepth = 0.05f, .CordCount = 42u, .CordLength = { 0.50f, 0.20f }, .CordRadius = 0.0032f, .CordDive = { 34.0f, 26.0f }, .LateralCount = 4u,
                                                           .CormPigment = DecodePigment(0x7C5E44u), .CordPigment = DecodePigment(0xB49876u) }),
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 150.0f, .MouthOpening = 128.0f, .SheathWall = 0.0110f, .PetioleRadius = 0.0158f, .PetioleOpening = 168.0f, .PetioleWall = 0.94f, .PetioleLength = { 0.70f, 0.10f }, .PetioleArch = 12.0f, .BladeTurn = { 58.0f, 14.0f }, .Pulvinus = 0.05f,
                        .SheathPigment = DecodeTissue(0x9AB29Au), .SheathLining = DecodeTissue(0xDCE2C8u), .PetiolePigment = DecodeTissue(0x94B094u), .PetioleGroove = DecodeTissue(0x94B094u) },
            .LeafCount = { 6.0f, 1.0f }, .LeafScale = { 1.0f, 0.10f }, .YoungScale = 0.90f, .OldScale = 0.84f, .Divergence = 137.5f, .DivergenceDrift = 14.0f,
            .Trunk = { .Height = { 0.30f, 0.09f }, .FootRadius = 0.072f, .TipRadius = 0.066f, .ScarPitch = 0.022f, .ScarHeight = 0.0110f, .ScarWidth = 0.260f, .ScarRelief = 0.0038f, .FibreShare = 0.20f, .Pigment = DecodePigment(0x6A503Cu), .ScarPigment = DecodePigment(0xA48A6Au), .EyePigment = DecodePigment(0x86684Eu) },
            .InsertionSpan = 0.11f, .SheathLength = { 0.38f, 0.05f }, .Stagger = 0.24f, .FootRadius = 0.066f, .TipRadius = 0.028f, .Taper = 0.90f, .LeanAngle = { 5.0f, 5.0f }, .YoungOpening = 4.0f, .OldOpening = 52.0f,
            .StubCount = 4u, .FootPigment = DecodePigment(0xB4C2A4u), .StubPigment = DecodePigment(0x7E6046u),
        }),
        std::make_shared<AerialRootGrowth>(AerialRootProfile { .Count = { 7.0f, 3.0f }, .Radius = 0.0045f, .Start = 0.10f, .Finish = 0.75f, .Bow = 0.35f, .PropShare = 1.0f, .Pigment = DecodePigment(0x8A6E50u), .TipPigment = DecodePigment(0xCDBE98u) }, 0.070f),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.170f, .SpadixRadius = 0.0100f, .FloretCount = 460u, .CollarRadius = 0.0100f, .SpadixPigment = DecodePigment(0xF2ECD2u), .CollarPigment = DecodePigment(0xA8C09Au),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.250f, .Width = 0.130f, .FootWidth = 0.80f, .WidestPosition = 0.48f, .TipShape = 1.8f, .TipPoint = 0.86f, .Wrap = 178.0f, .WrapTip = 42.0f, .Curl = 12.0f, .CurlOnset = 2.0f,
                    .Pigment = DecodePigment(0xF0EED2u), .FootPigment = DecodePigment(0x9CB890u), .FootShare = 0.42f }),
                .Taper = 0.78f, .FemaleShare = 0.16f, .SterileShare = 0.16f, .FemalePigment = DecodePigment(0xE2B45Au),
            }),
            .Count = { 2.0f, 0.8f }, .Share = 0.45f, .Height = { 0.26f, 0.05f }, .Radius = 0.0095f, .LeanAngle = { 26.0f, 10.0f }, .NodAngle = { 5.0f, 5.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x5C8E64u), .YoungLamina = DecodeTissue(0x8CB67Eu), .Withered = DecodePigment(0xB4A052u), .Stem = DecodeTissue(0x9AB49Au), .StemFoot = DecodeTissue(0xA0B498u),
        .Variation = 0.10f, .WitheredShare = 0.03f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   TREE PHILODENDRON
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTreePhilodendron()
{
    PlantSpecies Species {};
    Species.Token          = "tree_philodendron";
    Species.VernacularName = "Tree philodendron";
    Species.BotanicalName  = "Philodendron bipinnatifidum";
    Species.HabitSummary   = "Snaking trunk patterned with pale eye-shaped leaf scars and hung with roots; long stalks radiate to twice-lobed, ruffled blades";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 1.0f, 0.0f }, .Radius = 0.0f, .Evenness = 0.0f, .EdgeVigour = 1.0f, .VigourSpread = 0.08f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.60f, .Venation = FormulateArrowVenation({ .VeinCount = 8u, .HalfWidth = 0.56f, .WidestPosition = 0.10f, .TipShape = 1.30f, .TipPoint = 0.86f, .Advance = 0.30f, .LobeLength = 0.36f, .LobeAxis = 0.34f, .LobeWidth = 0.22f, .SinusWidth = 0.070f }),
        .Asymmetry = 0.05f, .VeinBow = 0.12f, .VeinRelief = 0.0018f, .Quilting = 0.0036f, .CordRadius = 0.0024f,
        .Fall = { 48.0f, 18.0f }, .FallOnset = 1.3f, .Twist = { 0.0f, 16.0f }, .Fold = { 10.0f, 9.0f }, .Sag = { -40.0f, 16.0f }, .LobeFall = 0.30f, .Undulation = 0.085f, .WaveCount = 13.0f,
        .RibRadius = 0.0092f, .RibTaper = 0.16f, .RibOpening = 112.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0x9CBC66u), .GroovePigment = DecodeTissue(0xA4C06Au), .VeinTint = { 1.50f, 1.38f, 1.25f },
        .Underside = DecodeTissue(0x7EA864u), .UndersideShare = 0.65f, .VernationAge = 0.07f, .RollRadius = 0.0090f,
        .Division = { .SplitDepth = 0.76f, .SplitSpread = 0.05f, .SplitWidth = 0.34f, .LobeRounding = 0.17f, .RippleDepth = 0.24f, .RippleCount = 2.4f, .JuvenileScale = 0.35f, .AdultScale = 0.60f, .IntactPanels = 1u },
    });
    Species.ShootSequence  =
    {
        std::make_shared<CordRootGrowth>(CordRootProfile { .CordCount = 38u, .CordLength = { 0.62f, 0.24f }, .CordRadius = 0.0042f, .CordDive = { 26.0f, 22.0f }, .LateralCount = 4u, .CormPigment = DecodePigment(0x6A5440u), .CordPigment = DecodePigment(0x8E7658u) }),
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 112.0f, .MouthOpening = 116.0f, .SheathWall = 0.0120f, .PetioleRadius = 0.0112f, .PetioleOpening = 160.0f, .PetioleWall = 0.90f, .PetioleLength = { 0.80f, 0.10f }, .PetioleArch = 10.0f, .BladeTurn = { 42.0f, 16.0f }, .Pulvinus = 0.05f,
                        .SheathPigment = DecodeTissue(0x86AC54u), .SheathLining = DecodeTissue(0xC8D49Cu), .PetiolePigment = DecodeTissue(0x6A9A46u), .PetioleGroove = DecodeTissue(0x74A24Eu) },
            .LeafCount = { 15.0f, 2.0f }, .LeafScale = { 1.0f, 0.10f }, .YoungScale = 0.92f, .OldScale = 0.86f, .Divergence = 137.5f, .DivergenceDrift = 6.0f,
            .Trunk = { .Height = { 0.95f, 0.18f }, .FootRadius = 0.062f, .TipRadius = 0.056f, .ScarPitch = 0.0118f, .ScarHeight = 0.0190f, .ScarWidth = 0.0275f, .ScarRelief = 0.0050f, .Divergence = 137.5f, .Pigment = DecodePigment(0x5E3E30u), .ScarPigment = DecodePigment(0xCABEA6u), .EyePigment = DecodePigment(0x7A6450u) },
            .InsertionSpan = 0.15f, .SheathLength = { 0.085f, 0.015f }, .Stagger = 0.20f, .FootRadius = 0.052f, .TipRadius = 0.022f, .Taper = 0.90f, .LeanAngle = { 13.0f, 7.0f }, .StemArch = { 14.0f, 14.0f }, .YoungOpening = 4.0f, .OldOpening = 98.0f,
            .StubCount = 0u, .FootPigment = DecodePigment(0x96B460u), .StubPigment = DecodePigment(0x8A5A44u),
        }),
        std::make_shared<AerialRootGrowth>(AerialRootProfile { .Count = { 17.0f, 4.0f }, .Radius = 0.0055f, .Start = 0.30f, .Finish = 0.96f, .Bow = 0.20f, .PropShare = 0.70f, .Pigment = DecodePigment(0x7E6A56u), .TipPigment = DecodePigment(0xC8B890u) }, 0.058f),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.180f, .SpadixRadius = 0.0135f, .FloretCount = 720u, .CollarRadius = 0.0120f, .SpadixPigment = DecodePigment(0xF4F0DCu), .CollarPigment = DecodePigment(0x8CB05Cu),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.265f, .Width = 0.170f, .FootWidth = 0.74f, .WidestPosition = 0.40f, .TipShape = 2.0f, .TipPoint = 0.74f, .Wrap = 158.0f, .WrapTip = 70.0f, .Curl = -8.0f,
                    .Pigment = DecodePigment(0xF2ECD0u), .FootPigment = DecodePigment(0xE4D8B0u), .Underside = DecodeTissue(0x7A9A4Cu), .UndersideShare = 0.95f }),
                .Taper = 0.72f, .FemaleShare = 0.26f, .FemalePigment = DecodePigment(0xC8D08Au),
            }),
            .Count = { 3.0f, 1.0f }, .Share = 0.62f, .Height = { 0.15f, 0.03f }, .Radius = 0.0120f, .LeanAngle = { 24.0f, 10.0f }, .NodAngle = { 0.0f, 4.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x2E7030u), .YoungLamina = DecodeTissue(0x72AE40u), .Withered = DecodePigment(0xA88C3Cu), .Stem = DecodeTissue(0x78A44Cu), .StemFoot = DecodeTissue(0x7E9A4Eu),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  VELVET PHILODENDRON
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateVelvetPhilodendron()
{
    PlantSpecies Species {};
    Species.Token          = "velvet_philodendron";
    Species.VernacularName = "Velvet philodendron";
    Species.BotanicalName  = "Philodendron gloriosum";
    Species.HabitSummary   = "Rhizome that creeps over the forest floor and never climbs; matt velvet hearts face the light with a white fan of veins";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 3.0f, 0.6f }, .Radius = 0.34f, .Evenness = 1.0f, .EdgeVigour = 0.78f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.315f, .Venation = FormulateArrowVenation({ .VeinCount = 5u, .HalfWidth = 0.52f, .WidestPosition = 0.10f, .TipShape = 1.75f, .TipPoint = 0.90f, .Advance = 0.30f, .LobeLength = 0.38f, .LobeAxis = 0.28f, .LobeWidth = 0.24f, .SinusWidth = 0.010f }),
        .Asymmetry = 0.04f, .VeinBow = 0.16f, .VeinRelief = 0.0013f, .Quilting = 0.0046f, .CrossRelief = 0.0002f, .CrossCount = 8.0f, .CordRadius = 0.0014f,
        .Fall = { 34.0f, 14.0f }, .FallOnset = 1.3f, .Twist = { 0.0f, 12.0f }, .Fold = { 7.0f, 7.0f }, .Sag = { -28.0f, 12.0f }, .LobeFall = 0.18f, .Undulation = 0.030f, .WaveCount = 4.0f,
        .RibRadius = 0.0036f, .RibTaper = 0.16f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xB49A8Au), .GroovePigment = DecodeTissue(0xE2E8D2u), .VeinTint = { 1.0f, 1.0f, 1.0f }, .MarginTint = { 2.6f, 0.95f, 1.35f },
        .Underside = DecodeTissue(0x8CA67Au), .UndersideShare = 0.88f, .VernationAge = 0.14f, .RollRadius = 0.0052f, .Pattern = { .Pigment = DecodePigment(0xE2E9D3u), .RibBand = 0.0028f, .VeinBand = 0.0021f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<ScramblerGrowth>(ScramblerProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 120.0f, .MouthOpening = 116.0f, .SheathWall = 0.0024f, .PetioleRadius = 0.0044f, .PetioleOpening = 166.0f, .PetioleWall = 0.92f, .PetioleLength = { 0.38f, 0.07f }, .PetioleArch = 7.0f, .BladeTurn = { 74.0f, 14.0f }, .Pulvinus = 0.18f,
                        .SheathPigment = DecodeTissue(0x8A9A5Cu), .SheathLining = DecodeTissue(0xC4C89Cu), .PetiolePigment = DecodeTissue(0x7C8E56u), .PetioleGroove = DecodeTissue(0x7C8E56u), .Mottle = { .Pigment = DecodePigment(0xC4C6A8u), .Share = 0.18f, .Extent = 0.0035f, .Stretch = 9.0f } },
            .Length = { 0.74f, 0.12f }, .Radius = 0.0110f, .JointSpacing = 0.046f, .FootOpening = { 89.0f, 1.0f }, .Rise = 5.0f, .LeafStart = 0.22f, .LeafStride = 2u, .FootScale = 0.74f, .SheathLength = 0.045f, .Flank = 0.34f, .YoungOpening = 8.0f, .OldOpening = 40.0f,
            .Roots = { .Count = { 12.0f, 3.0f }, .Radius = 0.0019f, .Start = 0.02f, .Finish = 0.92f, .Bow = 0.9f, .PropShare = 1.0f, .Pigment = DecodePigment(0x8E6A4Cu), .TipPigment = DecodePigment(0xC8B08Au) },
            .StemPigment = DecodeTissue(0x7C8A50u), .ScarPigment = DecodePigment(0xA08A62u),
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.098f, .SpadixRadius = 0.0062f, .FloretCount = 420u, .CollarRadius = 0.0056f, .SpadixPigment = DecodePigment(0xF0ECD8u), .CollarPigment = DecodePigment(0xA8B070u),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.128f, .Width = 0.078f, .FootWidth = 0.84f, .WidestPosition = 0.34f, .TipShape = 1.7f, .TipPoint = 0.86f, .Wrap = 174.0f, .WrapTip = 60.0f,
                    .Pigment = DecodePigment(0xE09AA0u), .FootPigment = DecodePigment(0xB4C08Cu), .FootShare = 0.45f }),
                .Taper = 0.86f, .FemaleShare = 0.34f, .FemalePigment = DecodePigment(0xC4CC90u),
            }),
            .BloomCount = { 1.0f, 0.4f }, .BloomShare = 0.40f, .BloomStalk = 0.11f, .BloomRadius = 0.0036f,
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x23502Eu), .YoungLamina = DecodeTissue(0x6A7A40u), .Withered = DecodePigment(0xA89440u), .Stem = DecodeTissue(0x7C8A50u), .StemFoot = DecodeTissue(0x7E7A4Cu),
        .Variation = 0.10f, .WitheredShare = 0.02f, .TipWithering = 0.005f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    FLAMINGO FLOWER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateFlamingoFlower()
{
    PlantSpecies Species {};
    Species.Token          = "flamingo_flower";
    Species.VernacularName = "Flamingo flower";
    Species.BotanicalName  = "Anthurium andraeanum";
    Species.HabitSummary   = "Epiphyte with glossy hearts on wiry stalks; each lacquered scarlet spathe lies flat behind a yellow spadix";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 2.0f, 0.5f }, .Radius = 0.10f, .Evenness = 1.0f, .EdgeVigour = 0.85f, .VigourSpread = 0.10f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.205f, .Venation = FormulateArrowVenation({ .VeinCount = 7u, .HalfWidth = 0.40f, .WidestPosition = 0.06f, .TipShape = 1.55f, .TipPoint = 0.94f, .Advance = 0.17f, .LobeLength = 0.34f, .LobeAxis = 0.22f, .LobeWidth = 0.16f, .SinusWidth = 0.055f }),
        .Asymmetry = 0.04f, .VeinBow = 0.10f, .VeinRelief = 0.0010f, .Quilting = 0.0022f, .CordRadius = 0.0009f,
        .Fall = { 34.0f, 14.0f }, .FallOnset = 1.4f, .Twist = { 0.0f, 14.0f }, .Fold = { 8.0f, 7.0f }, .Sag = { -20.0f, 10.0f }, .LobeFall = 0.12f, .Undulation = 0.020f, .WaveCount = 3.0f,
        .RibRadius = 0.0024f, .RibTaper = 0.18f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0x9ABC6Au), .GroovePigment = DecodeTissue(0x9ABC64u), .VeinTint = { 1.40f, 1.30f, 1.20f },
        .Underside = DecodeTissue(0x7AA868u), .UndersideShare = 0.65f, .VernationAge = 0.09f, .RollRadius = 0.0036f,
    });
    Species.ShootSequence  =
    {
        std::make_shared<CordRootGrowth>(CordRootProfile { .CordCount = 26u, .CordLength = { 0.22f, 0.08f }, .CordRadius = 0.0021f, .CordDive = { 30.0f, 26.0f }, .LateralCount = 2u, .CormPigment = DecodePigment(0x7E6A4Au), .CordPigment = DecodePigment(0xD2C8AEu) }),
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 110.0f, .MouthOpening = 118.0f, .SheathWall = 0.0022f, .PetioleRadius = 0.0026f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.27f, 0.06f }, .PetioleArch = 12.0f, .BladeTurn = { 58.0f, 18.0f }, .Pulvinus = 0.42f,
                        .SheathPigment = DecodeTissue(0x7EA654u), .SheathLining = DecodeTissue(0xC2CC9Au), .PetiolePigment = DecodeTissue(0x6A9A48u), .PetioleGroove = DecodeTissue(0x6A9A48u) },
            .LeafCount = { 8.0f, 1.5f }, .LeafScale = { 1.0f, 0.14f }, .YoungScale = 0.88f, .OldScale = 0.84f, .Divergence = 137.5f, .DivergenceDrift = 18.0f,
            .Trunk = { .Height = { 0.075f, 0.02f }, .FootRadius = 0.0115f, .TipRadius = 0.0110f, .ScarPitch = 0.0090f, .ScarHeight = 0.0040f, .ScarWidth = 0.060f, .ScarRelief = 0.0009f, .FibreShare = 0.5f, .Pigment = DecodePigment(0x6E6040u), .ScarPigment = DecodePigment(0xA09468u), .EyePigment = DecodePigment(0x8A7C58u) },
            .InsertionSpan = 0.045f, .SheathLength = { 0.035f, 0.01f }, .Stagger = 0.20f, .FootRadius = 0.0105f, .TipRadius = 0.0050f, .LeanAngle = { 5.0f, 5.0f }, .YoungOpening = 6.0f, .OldOpening = 58.0f, .StubCount = 0u, .FootPigment = DecodePigment(0x8CA45Cu), .StubPigment = DecodePigment(0x7E6246u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.064f, .SpadixRadius = 0.0044f, .FloretCount = 330u, .CollarRadius = 0.0030f, .SpadixPigment = DecodePigment(0xEBCB56u), .CollarPigment = DecodePigment(0xD6C878u),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.112f, .Width = 0.116f, .FootWidth = 0.40f, .WidestPosition = 0.30f, .TipShape = 1.55f, .TipPoint = 0.90f, .Wrap = 10.0f, .WrapTip = 22.0f, .Curl = 16.0f, .Ears = 0.34f, .Undulation = 0.03f, .RibRelief = 0.0006f, .RibCount = 3.0f,
                    .Pigment = DecodePigment(0xB4121Cu), .FootPigment = DecodePigment(0xA0101Au), .Underside = DecodeTissue(0xC4403Cu), .UndersideShare = 0.7f }),
                .SpatheTilt = 56.0f, .SpadixTilt = 20.0f, .Taper = 0.62f,
            }),
            .Count = { 3.0f, 1.2f }, .Share = 0.96f, .Height = { 0.38f, 0.07f }, .Radius = 0.0025f, .LeanAngle = { 20.0f, 12.0f }, .NodAngle = { 6.0f, 8.0f },
        }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x2E7636u), .YoungLamina = DecodeTissue(0x7A9A48u), .Withered = DecodePigment(0xB4943Cu), .Stem = DecodeTissue(0x7EA65Au), .StemFoot = DecodeTissue(0x7E9A56u),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      ANGEL WINGS
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateAngelWings()
{
    PlantSpecies Species {};
    Species.Token          = "angel_wings";
    Species.VernacularName = "Angel wings";
    Species.BotanicalName  = "Caladium bicolor";
    Species.HabitSummary   = "Paper-thin shields washed with rose from the veins outward and rimmed in green, trembling on slender stalks";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 7.0f, 1.2f }, .Radius = 0.18f, .Evenness = 0.95f, .EdgeVigour = 0.82f, .VigourSpread = 0.16f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.170f, .Venation = FormulateArrowVenation({ .VeinCount = 6u, .HalfWidth = 0.43f, .WidestPosition = 0.05f, .TipShape = 1.45f, .TipPoint = 0.96f, .Advance = 0.20f, .LobeLength = 0.52f, .LobeAxis = 0.27f, .LobeWidth = 0.14f, .SinusWidth = 0.060f, .Fusion = 0.15f }),
        .Asymmetry = 0.05f, .VeinBow = 0.10f, .VeinRelief = 0.0006f, .Quilting = 0.0021f, .CordRadius = 0.0006f,
        .Fall = { 40.0f, 18.0f }, .FallOnset = 1.3f, .Twist = { 0.0f, 18.0f }, .Fold = { 5.0f, 9.0f }, .Sag = { -28.0f, 14.0f }, .LobeFall = 0.16f, .Undulation = 0.055f, .WaveCount = 5.0f,
        .RibRadius = 0.0017f, .RibTaper = 0.16f, .RibOpening = 116.0f, .RibWall = 0.92f, .RibPigment = DecodeTissue(0xC84A66u), .GroovePigment = DecodeTissue(0xC02A4Eu), .VeinTint = { 0.98f, 0.62f, 0.74f },
        .Underside = DecodeTissue(0xA8A890u), .UndersideShare = 0.55f, .VernationAge = 0.12f, .RollRadius = 0.0030f, .Division = { .Scallop = 0.045f },
        .Pattern = { .Pigment = DecodePigment(0xD8587Cu), .RibBand = 0.0030f, .VeinBand = 0.0040f, .CentreShare = 0.52f, .SpeckleShare = 0.10f, .SpeckleExtent = 0.0060f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 140.0f, .MouthOpening = 120.0f, .SheathWall = 0.0014f, .PetioleRadius = 0.0021f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.25f, 0.06f }, .PetioleArch = 12.0f, .BladeTurn = { 70.0f, 18.0f },
                        .SheathPigment = DecodeTissue(0x8A7A5Au), .SheathLining = DecodeTissue(0xD2C4A8u), .PetiolePigment = DecodeTissue(0x84705Au), .PetioleGroove = DecodeTissue(0x84705Au), .Mottle = { .Pigment = DecodePigment(0x4A3230u), .Share = 0.30f, .Extent = 0.0040f, .Stretch = 4.0f } },
            .LeafCount = { 4.0f, 1.0f }, .LeafScale = { 1.0f, 0.18f }, .YoungScale = 0.84f, .OldScale = 0.90f, .Divergence = 137.5f, .DivergenceDrift = 22.0f, .SheathLength = { 0.055f, 0.012f }, .Stagger = 0.30f, .FootRadius = 0.0074f, .TipRadius = 0.0036f,
            .LeanAngle = { 5.0f, 5.0f }, .YoungOpening = 6.0f, .OldOpening = 50.0f, .FootPigment = DecodePigment(0xB4A88Au), .StubPigment = DecodePigment(0x8A6A4Cu),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<SpadixBloom>(SpadixProfile
            {
                .SpadixLength = 0.070f, .SpadixRadius = 0.0036f, .FloretCount = 260u, .CollarRadius = 0.0034f, .SpadixPigment = DecodePigment(0xF4EED6u), .CollarPigment = DecodePigment(0xA4B08Cu),
                .Spathe = std::make_shared<BractProfile>(BractProfile { .Length = 0.105f, .Width = 0.050f, .FootWidth = 0.84f, .WidestPosition = 0.50f, .TipShape = 1.8f, .TipPoint = 0.86f, .Wrap = 176.0f, .WrapTip = 44.0f, .Curl = 8.0f, .Pigment = DecodePigment(0xF4F0E0u), .FootPigment = DecodePigment(0xA8B894u), .FootShare = 0.44f }),
                .Taper = 0.80f, .FemaleShare = 0.16f, .SterileShare = 0.18f, .FemalePigment = DecodePigment(0xE0D090u),
            }),
            .Count = { 1.0f, 0.3f }, .Share = 0.22f, .Height = { 0.20f, 0.04f }, .Radius = 0.0028f, .LeanAngle = { 8.0f, 6.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.0190f, .CormDepth = 0.034f, .CormRings = 4.0f, .CordCount = 16u, .CordLength = { 0.13f, 0.05f }, .CordRadius = 0.0009f, .CordDive = { 30.0f, 26.0f }, .LateralCount = 2u, .CormPigment = DecodePigment(0x6E4E38u), .CordPigment = DecodePigment(0xD8CAB0u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4E8A46u), .YoungLamina = DecodeTissue(0x82A860u), .Withered = DecodePigment(0xBCA05Cu), .Stem = DecodeTissue(0x9A9A70u), .StemFoot = DecodeTissue(0xA49878u),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.01f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       TITAN ARUM
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTitanArum()
{
    PlantSpecies Species {};
    Species.Token          = "titan_arum";
    Species.VernacularName = "Titan arum";
    Species.BotanicalName  = "Amorphophallus titanum";
    Species.HabitSummary   = "A pleated maroon bell taller than a child around a column of dull yellow; beside it the single leaf stands like a spotted tree";
    Species.Assemblage     = "Aroids";
    Species.Stand          = { .ShootCount = { 2.0f, 0.0f }, .Radius = 1.05f, .Evenness = 1.0f, .EdgeVigour = 1.0f, .VigourSpread = 0.08f };
    Species.ShootSequence  =
    {
        std::make_shared<TitanGrowth>(TitanProfile
        {
            .BranchLength = 0.82f,
            .Leaflet = std::make_shared<BroadLamina>(BroadProfile
            {
                .Length = 0.400f, .Venation = FormulatePaddleVenation({ .StationCount = 12u, .HalfWidth = 0.220f, .WidestPosition = 0.46f, .FootWidth = 0.12f, .FootShape = 1.0f, .FootDrop = 0.0f, .TipShape = 1.5f, .TipPoint = 1.0f, .Advance = 0.200f }),
                .Asymmetry = 0.12f, .VeinBow = 0.10f, .VeinRelief = 0.0010f, .Quilting = 0.0024f, .Fall = { 40.0f, 18.0f }, .Twist = { 0.0f, 18.0f }, .Fold = { 6.0f, 8.0f }, .Sag = { -18.0f, 10.0f }, .Undulation = 0.045f, .WaveCount = 3.0f,
                .RibRadius = 0.0026f, .RibPigment = DecodeTissue(0x9ABA72u), .GroovePigment = DecodeTissue(0x8CB062u), .VeinTint = { 1.25f, 1.20f, 1.10f }, .Underside = DecodeTissue(0x8CB07Au), .UndersideShare = 0.55f, .Coarseness = 1.5f,
            }),
            .PetiolePigment = DecodeTissue(0x3E6A3Cu), .Mottle = { .Pigment = DecodePigment(0xB8C89Cu), .Share = 0.36f, .Extent = 0.022f, .Stretch = 1.1f },
            .SpathePigment = DecodePigment(0x6E1A34u), .SpatheThroat = DecodePigment(0xC8B878u), .SpatheOutside = DecodePigment(0xB4C08Au), .SpadixPigment = DecodePigment(0xD8C284u),
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.215f, .CormDepth = 0.30f, .CormCover = 0.040f, .CormRings = 3.0f, .CordCount = 48u, .CordLength = { 0.62f, 0.24f }, .CordRadius = 0.0042f, .CordDive = { 12.0f, 18.0f }, .LateralCount = 4u, .CormPigment = DecodePigment(0x7A5C40u), .CordPigment = DecodePigment(0xCDB692u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x3E7E3Au), .YoungLamina = DecodeTissue(0x76AC50u), .Withered = DecodePigment(0xB49A48u), .Stem = DecodeTissue(0x4E7A42u), .StemFoot = DecodeTissue(0x4E7A42u),
        .Variation = 0.10f, .WitheredShare = 0.0f, .TipWithering = 0.005f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      TORCH GINGER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateTorchGinger()
{
    PlantSpecies Species {};
    Species.Token          = "torch_ginger";
    Species.VernacularName = "Torch ginger";
    Species.BotanicalName  = "Etlingera elatior";
    Species.HabitSummary   = "Grove of arching leafy canes taller than a house door; waxen pink torches rise on bare stalks straight from the rhizome";
    Species.Assemblage     = "Heliconias and gingers";
    Species.Stand          = { .ShootCount = { 12.0f, 2.0f }, .Radius = 0.90f, .Evenness = 0.80f, .EdgeVigour = 0.70f, .VigourSpread = 0.16f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.64f, .Venation = FormulatePaddleVenation({ .StationCount = 22u, .HalfWidth = 0.112f, .WidestPosition = 0.46f, .FootWidth = 0.34f, .FootShape = 0.70f, .FootDrop = 0.008f, .TipShape = 2.1f, .TipPoint = 0.92f, .Advance = 0.150f }),
        .PleatCount = 4u, .PleatGathering = 0.0f, .Asymmetry = 0.06f, .VeinBow = 0.10f, .VeinRelief = 0.00025f, .Quilting = 0.00045f,
        .Fall = { 38.0f, 16.0f }, .FallOnset = 1.5f, .Twist = { 0.0f, 20.0f }, .Fold = { 12.0f, 9.0f }, .Sag = { -20.0f, 10.0f }, .Undulation = 0.040f, .WaveCount = 5.0f,
        .RibRadius = 0.0042f, .RibTaper = 0.14f, .RibOpening = 92.0f, .RibWall = 0.75f, .RibPigment = DecodeTissue(0x9AB868u), .GroovePigment = DecodeTissue(0x8CB058u), .VeinTint = { 1.08f, 1.08f, 1.04f },
        .Underside = DecodeTissue(0x86AC68u), .UndersideShare = 0.60f, .VernationAge = 0.10f, .RollRadius = 0.0055f, .Coarseness = 1.95f,
        .Division = { .TearDensity = 0.5f, .TearDepth = { 0.45f, 0.25f }, .StripDroop = { 8.0f, 8.0f }, .StripTwist = 0.18f },
    });
    const BractProfile Involucre
    {
        .Length = 0.082f, .Width = 0.052f, .FootWidth = 0.46f, .WidestPosition = 0.60f, .TipShape = 3.2f, .TipPoint = 0.56f, .Wrap = 34.0f, .WrapTip = 12.0f, .Curl = 46.0f, .CurlOnset = 1.5f, .Undulation = 0.03f, .RibRelief = 0.0002f, .RibCount = 5.0f,
        .Pigment = DecodePigment(0xE23A56u), .FootPigment = DecodePigment(0xC42440u), .TipPigment = DecodePigment(0xEE6A7Cu), .TipShare = 0.40f, .MarginPigment = DecodePigment(0xF4A8AEu), .MarginShare = 0.12f, .Underside = DecodeTissue(0xD8465Cu), .UndersideShare = 0.35f,
    };
    BractProfile Inner = Involucre;
    Inner.Length = 0.034f; Inner.Width = 0.0185f; Inner.FootWidth = 0.62f; Inner.WidestPosition = 0.66f; Inner.Wrap = 44.0f; Inner.WrapTip = 30.0f; Inner.Curl = -14.0f; Inner.Undulation = 0.0f; Inner.MarginPigment = DecodePigment(0xF8D4D2u); Inner.MarginShare = 0.30f; Inner.TipPigment = DecodePigment(0xF4B4B8u); Inner.TipShare = 0.24f; Inner.Underside = DecodeTissue(0xD43850u);
    BractProfile Lip = Inner;
    Lip.Length = 0.052f; Lip.Width = 0.0120f; Lip.Pigment = DecodePigment(0x9A1424u); Lip.FootPigment = DecodePigment(0xE0506Au); Lip.TipPigment = DecodePigment(0xA81828u); Lip.MarginPigment = DecodePigment(0xF0C43Cu); Lip.MarginShare = 0.36f; Lip.Curl = 30.0f;
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 162.0f, .MouthOpening = 140.0f, .SheathWall = 0.0013f, .PetioleRadius = 0.0052f, .PetioleOpening = 104.0f, .PetioleWall = 0.70f, .PetioleLength = { 0.045f, 0.01f }, .PetioleArch = 4.0f, .BladeTurn = { 8.0f, 8.0f },
                        .SheathPigment = DecodeTissue(0x7EA04Cu), .SheathLining = DecodeTissue(0xBCC890u), .PetiolePigment = DecodeTissue(0x82A652u), .PetioleGroove = DecodeTissue(0x96B464u) },
            .LeafCount = { 19.0f, 2.5f }, .LeafScale = { 1.0f, 0.08f }, .YoungScale = 0.74f, .OldScale = 0.72f, .Divergence = 180.0f, .DivergenceDrift = 7.0f, .SheathLength = { 3.00f, 0.35f }, .Stagger = 0.80f, .FootRadius = 0.0215f, .TipRadius = 0.0080f, .Taper = 1.15f,
            .LeanAngle = { 6.0f, 5.0f }, .StemArch = { 40.0f, 16.0f }, .YoungOpening = 16.0f, .OldOpening = 62.0f, .StubCount = 3u, .FootPigment = DecodePigment(0x9A7E54u), .StubPigment = DecodePigment(0x9A7850u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.0f, .Length = 0.090f, .AxisRadius = 0.0125f, .TipRadius = 0.0050f, .AxisPigment = DecodePigment(0xC84058u), .StalkPigment = DecodePigment(0xB85A58u),
                .Tiers =
                {
                    { .Bract = Involucre, .Count = 21u, .Start = 0.0f, .Finish = 0.22f, .Divergence = 137.5f, .FootOpening = 122.0f, .TipOpening = 74.0f, .FootScale = 1.0f, .TipScale = 0.84f, .Radius = 0.0120f, .TipRadius = 0.0150f, .Drift = 7.0f },
                    { .Bract = Inner, .Count = 128u, .Start = 0.14f, .Finish = 0.98f, .Divergence = 137.5f, .FootOpening = 78.0f, .TipOpening = 8.0f, .FootScale = 1.08f, .TipScale = 0.62f, .Radius = 0.0170f, .TipRadius = 0.0035f, .Drift = 3.0f },
                    { .Bract = Lip, .Count = 9u, .Start = 0.24f, .Finish = 0.44f, .Divergence = 137.5f, .FootOpening = 58.0f, .TipOpening = 44.0f, .FootScale = 1.0f, .TipScale = 0.95f, .Radius = 0.0170f, .TipRadius = 0.0140f, .Drift = 8.0f },
                },
            }),
            .Count = { 1.4f, 0.8f }, .Share = 0.72f, .Height = { 0.95f, 0.22f }, .Radius = 0.0092f, .LeanAngle = { 9.0f, 7.0f }, .NodAngle = { 5.0f, 5.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.32f, 0.10f }, .RhizomeRadius = 0.0170f, .RhizomeDepth = 0.040f, .CordCount = 20u, .CordLength = { 0.44f, 0.18f }, .CordRadius = 0.0024f, .CordDive = { 38.0f, 26.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0xA07850u), .CordPigment = DecodePigment(0xB4966Eu) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x3E8436u), .YoungLamina = DecodeTissue(0x7EB44Au), .Withered = DecodePigment(0x9A7A42u), .Stem = DecodeTissue(0x9A7E4Cu), .StemFoot = DecodeTissue(0x8A6E46u),
        .Variation = 0.12f, .WitheredShare = 0.04f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     BEEHIVE GINGER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBeehiveGinger()
{
    PlantSpecies Species {};
    Species.Token          = "beehive_ginger";
    Species.VernacularName = "Beehive ginger";
    Species.BotanicalName  = "Zingiber spectabile";
    Species.HabitSummary   = "Slender arching canes over honeycombed cones; the pouting bracts open yellow, hold water and age to red from below";
    Species.Assemblage     = "Heliconias and gingers";
    Species.Stand          = { .ShootCount = { 7.0f, 1.2f }, .Radius = 0.48f, .Evenness = 0.85f, .EdgeVigour = 0.78f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.36f, .Venation = FormulatePaddleVenation({ .StationCount = 20u, .HalfWidth = 0.112f, .WidestPosition = 0.42f, .FootWidth = 0.36f, .FootShape = 0.70f, .FootDrop = 0.0f, .TipShape = 1.8f, .TipPoint = 1.0f, .Advance = 0.180f }),
        .PleatCount = 3u, .PleatGathering = 0.0f, .Asymmetry = 0.05f, .VeinBow = 0.10f, .VeinRelief = 0.00018f, .Quilting = 0.00030f,
        .Fall = { 40.0f, 16.0f }, .FallOnset = 1.5f, .Twist = { 0.0f, 20.0f }, .Fold = { 12.0f, 9.0f }, .Sag = { -18.0f, 10.0f }, .Undulation = 0.040f, .WaveCount = 4.0f,
        .RibRadius = 0.0025f, .RibTaper = 0.15f, .RibOpening = 92.0f, .RibWall = 0.75f, .RibPigment = DecodeTissue(0x9ABA6Au), .GroovePigment = DecodeTissue(0x8CB45Cu), .VeinTint = { 1.08f, 1.08f, 1.04f },
        .Underside = DecodeTissue(0x8CB472u), .UndersideShare = 0.60f, .VernationAge = 0.12f, .RollRadius = 0.0040f, .Coarseness = 1.35f,
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 162.0f, .MouthOpening = 140.0f, .SheathWall = 0.0010f, .PetioleRadius = 0.0032f, .PetioleOpening = 104.0f, .PetioleWall = 0.70f, .PetioleLength = { 0.020f, 0.006f }, .PetioleArch = 4.0f, .BladeTurn = { 8.0f, 8.0f },
                        .SheathPigment = DecodeTissue(0x7CA24Eu), .SheathLining = DecodeTissue(0xBECA94u), .PetiolePigment = DecodeTissue(0x80A852u), .PetioleGroove = DecodeTissue(0x94B664u) },
            .LeafCount = { 15.0f, 2.0f }, .LeafScale = { 1.0f, 0.08f }, .YoungScale = 0.72f, .OldScale = 0.76f, .Divergence = 180.0f, .DivergenceDrift = 7.0f, .SheathLength = { 1.70f, 0.22f }, .Stagger = 0.78f, .FootRadius = 0.0130f, .TipRadius = 0.0050f, .Taper = 1.10f,
            .LeanAngle = { 7.0f, 5.0f }, .StemArch = { 34.0f, 14.0f }, .YoungOpening = 16.0f, .OldOpening = 60.0f, .StubCount = 2u, .FootPigment = DecodePigment(0x9A8458u), .StubPigment = DecodePigment(0x9A7C54u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.0f, .Length = 0.215f, .AxisRadius = 0.0110f, .TipRadius = 0.0060f, .AxisPigment = DecodePigment(0xC88A30u), .StalkPigment = DecodePigment(0x9AA45Au),
                .Tiers = { { .Bract = { .Length = 0.037f, .Width = 0.062f, .FootWidth = 0.80f, .WidestPosition = 0.46f, .TipShape = 2.3f, .TipPoint = 0.50f, .Wrap = 80.0f, .WrapTip = 72.0f, .Curl = 46.0f, .CurlOnset = 5.0f, .Flare = 26.0f,
                                        .Pigment = DecodePigment(0xF0B626u), .FootPigment = DecodePigment(0xD88A1Eu), .TipPigment = DecodePigment(0xF6CC46u), .TipShare = 0.26f, .MarginPigment = DecodePigment(0xF4C840u), .MarginShare = 0.14f },
                             .Count = 78u, .Start = 0.0f, .Finish = 0.99f, .Divergence = 137.5f, .FootOpening = 50.0f, .TipOpening = 22.0f, .FootScale = 1.0f, .TipScale = 0.62f, .Radius = 0.0100f, .TipRadius = 0.0030f, .Drift = 2.5f, .AgedPigment = DecodePigment(0xB4241Au), .AgedShare = 1.15f } },
            }),
            .Count = { 1.3f, 0.6f }, .Share = 0.72f, .Height = { 0.42f, 0.12f }, .Radius = 0.0085f, .LeanAngle = { 8.0f, 7.0f }, .NodAngle = { 3.0f, 4.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.20f, 0.06f }, .RhizomeRadius = 0.0150f, .RhizomeDepth = 0.035f, .CordCount = 16u, .CordLength = { 0.30f, 0.12f }, .CordRadius = 0.0020f, .CordDive = { 38.0f, 26.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0xB08C58u), .CordPigment = DecodePigment(0xC4A878u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x468C3Cu), .YoungLamina = DecodeTissue(0x86BC52u), .Withered = DecodePigment(0x9E8046u), .Stem = DecodeTissue(0x94A058u), .StemFoot = DecodeTissue(0x8E8250u),
        .Variation = 0.12f, .WitheredShare = 0.04f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      INDIAN SHOT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateIndianShot()
{
    PlantSpecies Species {};
    Species.Token          = "indian_shot";
    Species.VernacularName = "Indian shot";
    Species.BotanicalName  = "Canna indica";
    Species.HabitSummary   = "Erect leafy stems of broad blue-green blades; scarlet sterile stamens pose as petals above warty green seed capsules";
    Species.Assemblage     = "Heliconias and gingers";
    Species.Stand          = { .ShootCount = { 7.0f, 1.3f }, .Radius = 0.42f, .Evenness = 0.90f, .EdgeVigour = 0.76f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.44f, .Venation = FormulatePaddleVenation({ .StationCount = 20u, .HalfWidth = 0.215f, .WidestPosition = 0.40f, .FootWidth = 0.24f, .FootShape = 0.80f, .FootDrop = 0.0f, .TipShape = 1.7f, .TipPoint = 0.98f, .Advance = 0.200f }),
        .PleatCount = 3u, .PleatGathering = 0.0f, .Asymmetry = 0.05f, .VeinBow = 0.14f, .VeinRelief = 0.00035f, .Quilting = 0.00060f,
        .Fall = { 34.0f, 16.0f }, .FallOnset = 1.5f, .Twist = { 0.0f, 18.0f }, .Fold = { 14.0f, 9.0f }, .Sag = { -26.0f, 12.0f }, .Undulation = 0.045f, .WaveCount = 4.0f,
        .RibRadius = 0.0048f, .RibTaper = 0.13f, .RibOpening = 90.0f, .RibWall = 0.74f, .RibPigment = DecodeTissue(0x9CBC82u), .GroovePigment = DecodeTissue(0x9ABC7Eu), .VeinTint = { 1.10f, 1.10f, 1.06f }, .MarginTint = { 1.30f, 0.86f, 0.86f },
        .Underside = DecodeTissue(0x8EB08Au), .UndersideShare = 0.70f, .VernationAge = 0.13f, .RollRadius = 0.0060f, .Coarseness = 1.15f,
        .Division = { .TearDensity = 0.6f, .TearDepth = { 0.40f, 0.25f }, .StripDroop = { 8.0f, 8.0f }, .StripTwist = 0.16f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 160.0f, .MouthOpening = 128.0f, .SheathWall = 0.0014f, .PetioleRadius = 0.0056f, .PetioleOpening = 96.0f, .PetioleWall = 0.70f, .PetioleLength = { 0.040f, 0.012f }, .PetioleArch = 4.0f, .BladeTurn = { 6.0f, 8.0f },
                        .SheathPigment = DecodeTissue(0x7CA468u), .SheathLining = DecodeTissue(0xBED0A4u), .PetiolePigment = DecodeTissue(0x82AA6Cu), .PetioleGroove = DecodeTissue(0x96B87Eu) },
            .LeafCount = { 8.0f, 1.0f }, .LeafScale = { 1.0f, 0.08f }, .YoungScale = 0.62f, .OldScale = 0.86f, .Divergence = 128.0f, .DivergenceDrift = 14.0f, .SheathLength = { 0.98f, 0.14f }, .Stagger = 0.82f, .FootRadius = 0.0140f, .TipRadius = 0.0062f, .Taper = 1.0f,
            .LeanAngle = { 3.0f, 3.0f }, .YoungOpening = 18.0f, .OldOpening = 46.0f, .StubCount = 2u, .FootPigment = DecodePigment(0x9A8E66u), .StubPigment = DecodePigment(0x9A8058u),
            .Bloom = std::make_shared<CannaRaceme>(CannaProfile
            {
                .Length = 0.30f, .FlowerCount = 13u,
                .Staminode = { .Length = 0.056f, .Width = 0.0170f, .FootWidth = 0.24f, .WidestPosition = 0.68f, .TipShape = 2.6f, .TipPoint = 0.56f, .Wrap = 24.0f, .WrapTip = 16.0f, .Curl = 24.0f, .Undulation = 0.10f, .WaveCount = 2.0f, .Pigment = DecodePigment(0xD8161Eu), .FootPigment = DecodePigment(0xE8842Au), .FootShare = 0.36f },
                .Lip       = { .Length = 0.052f, .Width = 0.0125f, .FootWidth = 0.34f, .WidestPosition = 0.60f, .TipShape = 2.2f, .TipPoint = 0.60f, .Wrap = 30.0f, .WrapTip = 14.0f, .Curl = 96.0f, .CurlOnset = 2.0f, .Pigment = DecodePigment(0xE8542Au), .FootPigment = DecodePigment(0xF0C050u), .FootShare = 0.60f },
                .Petal     = { .Length = 0.040f, .Width = 0.0080f, .FootWidth = 0.70f, .WidestPosition = 0.36f, .TipShape = 1.6f, .TipPoint = 0.95f, .Wrap = 46.0f, .WrapTip = 34.0f, .Curl = -4.0f, .Pigment = DecodePigment(0xB8463Cu), .FootPigment = DecodePigment(0x9AA45Au), .FootShare = 0.40f },
                .AxisPigment = DecodePigment(0x7E9A62u), .CapsulePigment = DecodePigment(0x6E9A40u),
            }),
            .BloomShare = 0.90f, .BloomLean = 3.0f,
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 2u, .RhizomeLength = { 0.15f, 0.05f }, .RhizomeRadius = 0.0190f, .RhizomeDepth = 0.035f, .CordCount = 18u, .CordLength = { 0.30f, 0.12f }, .CordRadius = 0.0020f, .CordDive = { 36.0f, 26.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0xB49A72u), .CordPigment = DecodePigment(0xD0BA92u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x468A52u), .YoungLamina = DecodeTissue(0x7EB468u), .Withered = DecodePigment(0xA2844Au), .Stem = DecodeTissue(0x7CA468u), .StemFoot = DecodeTissue(0x908A60u),
        .Variation = 0.12f, .WitheredShare = 0.05f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   RATTLESNAKE PLANT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateRattlesnakePlant()
{
    PlantSpecies Species {};
    Species.Token          = "rattlesnake_plant";
    Species.VernacularName = "Rattlesnake plant";
    Species.BotanicalName  = "Goeppertia crotalifera";
    Species.HabitSummary   = "Broad ribbed paddles on long stalks; flattened golden spikes of interlocked bracts look like the rattle of a snake";
    Species.Assemblage     = "Prayer plants and bat flowers";
    Species.Stand          = { .ShootCount = { 7.0f, 1.2f }, .Radius = 0.36f, .Evenness = 0.90f, .EdgeVigour = 0.80f, .VigourSpread = 0.14f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.56f, .Venation = FormulatePaddleVenation({ .StationCount = 22u, .HalfWidth = 0.236f, .WidestPosition = 0.46f, .FootWidth = 0.52f, .FootShape = 0.55f, .FootDrop = 0.020f, .TipShape = 2.5f, .TipPoint = 0.66f, .Advance = 0.140f }),
        .PleatCount = 2u, .PleatGathering = 0.55f, .Asymmetry = 0.09f, .VeinBow = 0.16f, .VeinRelief = 0.0009f, .Quilting = 0.0016f,
        .Fall = { 48.0f, 18.0f }, .FallOnset = 1.5f, .Twist = { 0.0f, 18.0f }, .Fold = { 8.0f, 9.0f }, .Sag = { -28.0f, 12.0f }, .Undulation = 0.040f, .WaveCount = 5.0f,
        .RibRadius = 0.0050f, .RibTaper = 0.14f, .RibOpening = 90.0f, .RibWall = 0.74f, .RibPigment = DecodeTissue(0xB0C27Cu), .GroovePigment = DecodeTissue(0xA6C070u), .VeinTint = { 1.24f, 1.18f, 1.10f },
        .Underside = DecodeTissue(0x9CB890u), .UndersideShare = 0.75f, .VernationAge = 0.22f, .RollRadius = 0.0070f, .Coarseness = 1.10f,
        .Division = { .TearDensity = 0.5f, .TearDepth = { 0.42f, 0.25f }, .StripDroop = { 8.0f, 8.0f }, .StripTwist = 0.16f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 140.0f, .MouthOpening = 122.0f, .SheathWall = 0.0022f, .PetioleRadius = 0.0052f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.66f, 0.14f }, .PetioleArch = 9.0f, .BladeTurn = { 24.0f, 12.0f }, .Pulvinus = 0.30f,
                        .SheathPigment = DecodeTissue(0x86A45Cu), .SheathLining = DecodeTissue(0xCDD4A8u), .PetiolePigment = DecodeTissue(0x7EA254u), .PetioleGroove = DecodeTissue(0x7EA254u) },
            .LeafCount = { 4.0f, 0.8f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.88f, .OldScale = 0.86f, .Divergence = 180.0f, .DivergenceDrift = 16.0f, .SheathLength = { 0.38f, 0.06f }, .Stagger = 0.42f, .FootRadius = 0.0150f, .TipRadius = 0.0075f,
            .LeanAngle = { 5.0f, 4.0f }, .YoungOpening = 4.0f, .OldOpening = 34.0f, .StubCount = 2u, .FootPigment = DecodePigment(0xA08E60u), .StubPigment = DecodePigment(0x9A7C54u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BractSpike>(BractSpikeProfile
            {
                .Peduncle = 0.0f, .Length = 0.185f, .AxisRadius = 0.0042f, .TipRadius = 0.0026f, .ZigZag = 0.0016f, .AxisPigment = DecodePigment(0xC49A34u), .StalkPigment = DecodePigment(0x9CA850u),
                .Tiers = { { .Bract = { .Length = 0.043f, .Width = 0.066f, .FootWidth = 0.92f, .WidestPosition = 0.46f, .TipShape = 5.0f, .TipPoint = 0.50f, .Wrap = 34.0f, .WrapTip = 26.0f, .Keel = 50.0f, .Curl = 44.0f, .CurlOnset = 3.6f, .RibRelief = 0.0001f,
                                        .Pigment = DecodePigment(0xE0AC28u), .FootPigment = DecodePigment(0xC89428u), .TipPigment = DecodePigment(0xF0CC5Au), .TipShare = 0.30f, .MarginPigment = DecodePigment(0xB88A24u), .MarginShare = 0.08f },
                             .Count = 30u, .Divergence = 180.0f, .FootOpening = 44.0f, .TipOpening = 26.0f, .FootScale = 1.0f, .TipScale = 0.66f, .Radius = 0.0030f, .TipRadius = 0.0020f, .Drift = 2.0f, .AgedPigment = DecodePigment(0xB07A2Au), .AgedShare = 0.6f, .FlowerCount = 2u, .FlowerLength = 0.030f, .FlowerRadius = 0.0018f, .FlowerSpread = 0.2f, .FlowerLift = 0.35f,
                             .FlowerPigment = DecodePigment(0xF2DC8Au), .FlowerTip = DecodePigment(0xE8C040u) } },
            }),
            .Count = { 1.3f, 0.6f }, .Share = 0.70f, .Height = { 0.62f, 0.10f }, .Radius = 0.0042f, .LeanAngle = { 15.0f, 9.0f }, .NodAngle = { 5.0f, 6.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.12f, 0.04f }, .RhizomeRadius = 0.0110f, .RhizomeDepth = 0.030f, .CordCount = 18u, .CordLength = { 0.28f, 0.11f }, .CordRadius = 0.0019f, .CordDive = { 38.0f, 26.0f }, .LateralCount = 3u,
                                                           .CormPigment = DecodePigment(0x9A7C54u), .CordPigment = DecodePigment(0xBEA47Au) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x4C9446u), .YoungLamina = DecodeTissue(0x86BC5Au), .Withered = DecodePigment(0xA08248u), .Stem = DecodeTissue(0x8CA456u), .StemFoot = DecodeTissue(0x928458u),
        .Variation = 0.12f, .WitheredShare = 0.04f, .TipWithering = 0.03f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PEACOCK PLANT
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulatePeacockPlant()
{
    PlantSpecies Species {};
    Species.Token          = "peacock_plant";
    Species.VernacularName = "Peacock plant";
    Species.BotanicalName  = "Goeppertia makoyana";
    Species.HabitSummary   = "Knee-high prayer plant; translucent cream blades carry dark ovals of alternating length like a painted feather, purple beneath";
    Species.Assemblage     = "Prayer plants and bat flowers";
    Species.Stand          = { .ShootCount = { 9.0f, 1.6f }, .Radius = 0.18f, .Evenness = 0.92f, .EdgeVigour = 0.80f, .VigourSpread = 0.16f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.195f, .Venation = FormulatePaddleVenation({ .StationCount = 15u, .HalfWidth = 0.290f, .WidestPosition = 0.44f, .FootWidth = 0.56f, .FootShape = 0.55f, .FootDrop = 0.018f, .TipShape = 2.3f, .TipPoint = 0.62f, .Advance = 0.210f }),
        .PleatGathering = 0.35f, .Asymmetry = 0.08f, .VeinBow = 0.16f, .VeinRelief = 0.00045f, .Quilting = 0.0010f,
        .Fall = { 34.0f, 16.0f }, .FallOnset = 1.4f, .Twist = { 0.0f, 18.0f }, .Fold = { 9.0f, 9.0f }, .Sag = { -24.0f, 12.0f }, .Undulation = 0.045f, .WaveCount = 3.5f,
        .RibRadius = 0.0017f, .RibTaper = 0.16f, .RibOpening = 92.0f, .RibWall = 0.78f, .RibPigment = DecodeTissue(0x7A3E54u), .GroovePigment = DecodeTissue(0x8CB462u), .VeinTint = { 0.92f, 1.0f, 0.86f },
        .Underside = DecodeTissue(0x6E2C4Eu), .UndersideShare = 0.86f, .VernationAge = 0.20f, .RollRadius = 0.0034f, .Pattern = { .Pigment = DecodePigment(0x2A5A2Eu), .BlotchWidth = 0.66f, .BlotchReach = 0.80f },
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 136.0f, .MouthOpening = 122.0f, .SheathWall = 0.0010f, .PetioleRadius = 0.0018f, .PetioleOpening = 170.0f, .PetioleWall = 0.95f, .PetioleLength = { 0.135f, 0.045f }, .PetioleArch = 12.0f, .BladeTurn = { 26.0f, 18.0f }, .Pulvinus = 0.36f,
                        .SheathPigment = DecodeTissue(0x8A5A5Cu), .SheathLining = DecodeTissue(0xC8B49Cu), .PetiolePigment = DecodeTissue(0x7C4454u), .PetioleGroove = DecodeTissue(0x7C4454u) },
            .LeafCount = { 4.0f, 0.9f }, .LeafScale = { 1.0f, 0.16f }, .YoungScale = 0.82f, .OldScale = 0.90f, .Divergence = 170.0f, .DivergenceDrift = 26.0f, .SheathLength = { 0.050f, 0.012f }, .Stagger = 0.36f, .FootRadius = 0.0056f, .TipRadius = 0.0030f,
            .LeanAngle = { 6.0f, 6.0f }, .YoungOpening = 5.0f, .OldOpening = 52.0f, .FootPigment = DecodePigment(0x9A7A66u), .StubPigment = DecodePigment(0x8A6E50u),
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .RhizomeCount = 1u, .RhizomeLength = { 0.055f, 0.02f }, .RhizomeRadius = 0.0048f, .RhizomeDepth = 0.014f, .CordCount = 11u, .CordLength = { 0.13f, 0.05f }, .CordRadius = 0.0010f, .CordDive = { 38.0f, 26.0f }, .LateralCount = 2u,
                                                           .CormPigment = DecodePigment(0x8A6A50u), .CordPigment = DecodePigment(0xC8AE88u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0xA9C37Cu), .YoungLamina = DecodeTissue(0xBCCB8Cu), .Withered = DecodePigment(0xA88A54u), .Stem = DecodeTissue(0x7C4454u), .StemFoot = DecodeTissue(0x8A6050u),
        .Variation = 0.08f, .WitheredShare = 0.02f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       BAT FLOWER
//------------------------------------------------------------------------------------------------------------------------

PlantSpecies FormulateBatFlower()
{
    PlantSpecies Species {};
    Species.Token          = "bat_flower";
    Species.VernacularName = "Bat flower";
    Species.BotanicalName  = "Tacca chantrieri";
    Species.HabitSummary   = "Rosette of corrugated, shining leaves; black-maroon wings spread above nodding flowers and whiskers that trail to the ground";
    Species.Assemblage     = "Prayer plants and bat flowers";
    Species.Stand          = { .ShootCount = { 2.0f, 0.4f }, .Radius = 0.15f, .Evenness = 1.0f, .EdgeVigour = 0.86f, .VigourSpread = 0.10f };
    const auto Blade = std::make_shared<BroadLamina>(BroadProfile
    {
        .Length = 0.40f, .Venation = FormulatePaddleVenation({ .StationCount = 12u, .HalfWidth = 0.200f, .WidestPosition = 0.46f, .FootWidth = 0.18f, .FootShape = 0.85f, .FootDrop = 0.0f, .TipShape = 1.9f, .TipPoint = 0.96f, .Advance = 0.240f }),
        .Asymmetry = 0.07f, .VeinBow = 0.14f, .VeinRelief = 0.0019f, .Quilting = 0.0046f, .CrossRelief = 0.0003f, .CrossCount = 8.0f, .CordRadius = 0.0012f,
        .Fall = { 52.0f, 16.0f }, .FallOnset = 1.4f, .Twist = { 0.0f, 16.0f }, .Fold = { 12.0f, 8.0f }, .Sag = { -28.0f, 12.0f }, .Undulation = 0.045f, .WaveCount = 5.0f,
        .RibRadius = 0.0037f, .RibTaper = 0.14f, .RibOpening = 96.0f, .RibWall = 0.80f, .RibPigment = DecodeTissue(0x8CB05Eu), .GroovePigment = DecodeTissue(0x86AE58u), .VeinTint = { 1.22f, 1.20f, 1.10f },
        .Underside = DecodeTissue(0x7EA668u), .UndersideShare = 0.65f, .VernationAge = 0.10f, .RollRadius = 0.0050f,
    });
    Species.ShootSequence  =
    {
        std::make_shared<SheathedCrownGrowth>(SheathedCrownProfile
        {
            .Lamina = Blade,
            .Stalk  = { .SheathOpening = 130.0f, .MouthOpening = 116.0f, .SheathWall = 0.0026f, .PetioleRadius = 0.0044f, .PetioleOpening = 124.0f, .PetioleWall = 0.72f, .PetioleLength = { 0.20f, 0.05f }, .PetioleArch = 12.0f, .BladeTurn = { 10.0f, 10.0f },
                        .SheathPigment = DecodeTissue(0x7E9450u), .SheathLining = DecodeTissue(0xC4CC9Cu), .PetiolePigment = DecodeTissue(0x6A9048u), .PetioleGroove = DecodeTissue(0x82A45Cu), .Mottle = { .Pigment = DecodePigment(0x5A4038u), .Share = 0.16f, .Extent = 0.012f, .Stretch = 6.0f } },
            .LeafCount = { 7.0f, 1.2f }, .LeafScale = { 1.0f, 0.12f }, .YoungScale = 0.86f, .OldScale = 0.86f, .Divergence = 137.5f, .DivergenceDrift = 14.0f, .SheathLength = { 0.060f, 0.012f }, .Stagger = 0.30f, .FootRadius = 0.0170f, .TipRadius = 0.0090f,
            .LeanAngle = { 3.0f, 3.0f }, .YoungOpening = 8.0f, .OldOpening = 62.0f, .StubCount = 2u, .FootPigment = DecodePigment(0x8E8456u), .StubPigment = DecodePigment(0x7A6046u),
        }),
        std::make_shared<ScapeGrowth>(ScapeProfile
        {
            .Bloom = std::make_shared<BatFlower>(BatProfile
            {
                .Wing  = { .Length = 0.138f, .Width = 0.112f, .FootWidth = 0.30f, .WidestPosition = 0.48f, .TipShape = 1.9f, .TipPoint = 0.80f, .Wrap = 34.0f, .WrapTip = 20.0f, .Curl = 26.0f, .Undulation = 0.09f, .WaveCount = 2.5f, .RibRelief = 0.0005f, .RibCount = 5.0f, .Pigment = DecodePigment(0x33161Fu), .FootPigment = DecodePigment(0x4C2A2Au), .TipPigment = DecodePigment(0x261018u), .TipShare = 0.3f, .Underside = DecodeTissue(0x43212Cu), .UndersideShare = 0.7f },
                .Brace = { .Length = 0.072f, .Width = 0.044f, .FootWidth = 0.50f, .WidestPosition = 0.34f, .TipShape = 1.5f, .TipPoint = 0.96f, .Wrap = 40.0f, .WrapTip = 24.0f, .Curl = 12.0f, .RibRelief = 0.0003f, .RibCount = 4.0f, .Pigment = DecodePigment(0x36181Fu), .FootPigment = DecodePigment(0x4C2A28u) },
                .Lobe  = { .Length = 0.0125f, .Width = 0.0100f, .FootWidth = 0.76f, .WidestPosition = 0.40f, .TipShape = 1.8f, .TipPoint = 0.80f, .Wrap = 20.0f, .WrapTip = 16.0f, .Curl = 80.0f, .Pigment = DecodePigment(0x4A2230u), .FootPigment = DecodePigment(0x34161Eu) },
                .FlowerCount = 13u, .WhiskerCount = 24u, .WhiskerLength = 0.27f, .FlowerPigment = DecodePigment(0x3A1C26u), .WhiskerPigment = DecodePigment(0x4A2A30u), .WhiskerTip = DecodePigment(0x8A7A62u),
            }),
            .Count = { 1.5f, 0.7f }, .Share = 1.0f, .Height = { 0.52f, 0.06f }, .Radius = 0.0036f, .LeanAngle = { 10.0f, 7.0f }, .NodAngle = { 6.0f, 6.0f },
        }),
        std::make_shared<CordRootGrowth>(CordRootProfile { .CormRadius = 0.0115f, .CormDepth = 0.085f, .CormRings = 6.0f, .CordCount = 22u, .CordLength = { 0.20f, 0.08f }, .CordRadius = 0.0014f, .CordDive = { 34.0f, 26.0f }, .LateralCount = 3u, .CormPigment = DecodePigment(0x7A5E44u), .CordPigment = DecodePigment(0xB89C74u) }),
    };
    Species.Pigment =
    {
        .Lamina = DecodeTissue(0x2F6C32u), .YoungLamina = DecodeTissue(0x6CA440u), .Withered = DecodePigment(0x9E8442u), .Stem = DecodeTissue(0x5C5A3Cu), .StemFoot = DecodeTissue(0x6E7446u),
        .Variation = 0.12f, .WitheredShare = 0.03f, .TipWithering = 0.02f,
    };
    return Species;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void RegisterTropicalLibrary(PlantSpeciesRegistry& Registry)
{
    Registry.RegisterSpecies(FormulateDessertBanana());
    Registry.RegisterSpecies(FormulateJapaneseBanana());
    Registry.RegisterSpecies(FormulateEthiopianBanana());
    Registry.RegisterSpecies(FormulateTravellersPalm());
    Registry.RegisterSpecies(FormulateCraneFlower());
    Registry.RegisterSpecies(FormulateSwissCheesePlant());
    Registry.RegisterSpecies(FormulateGiantTaro());
    Registry.RegisterSpecies(FormulateKrisPlant());
    Registry.RegisterSpecies(FormulateTaro());
    Registry.RegisterSpecies(FormulateArrowleafElephantEar());
    Registry.RegisterSpecies(FormulateTreePhilodendron());
    Registry.RegisterSpecies(FormulateVelvetPhilodendron());
    Registry.RegisterSpecies(FormulateFlamingoFlower());
    Registry.RegisterSpecies(FormulateAngelWings());
    Registry.RegisterSpecies(FormulateTitanArum());
    Registry.RegisterSpecies(FormulateHangingLobsterClaw());
    Registry.RegisterSpecies(FormulateMacawFlower());
    Registry.RegisterSpecies(FormulateTorchGinger());
    Registry.RegisterSpecies(FormulateBeehiveGinger());
    Registry.RegisterSpecies(FormulateIndianShot());
    Registry.RegisterSpecies(FormulateRattlesnakePlant());
    Registry.RegisterSpecies(FormulatePeacockPlant());
    Registry.RegisterSpecies(FormulateBatFlower());
}

} // namespace Frontier::GeometrySpace::Herbaceous
