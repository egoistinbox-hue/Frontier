/*============================================================================================================================================
                                                             ROSETTELIBRARY.CPP
============================================================================================================================================*/
// 🧩 Agaves, yuccas, sotol, aloes and dudleya. Dimensions follow Gentry (1982), Flora of North America 26 and SANBI PlantZAfrica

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

[[nodiscard]] RootProfile FormulateFibrousRoots(float Reach, float Radius, uint32_t Count = 26u)
{
    return { .Depth = 0.16f * Reach + 0.03f, .Taper = 0.8f, .LateralCount = Count, .LateralLength = Reach, .LateralRadius = Radius, .LateralDip = 24.0f, .BranchCount = 6u, .Pigment = { 0.24f, 0.13f, 0.07f }, .TipPigment = { 0.50f, 0.36f, 0.22f } };
}

// Rosette on the ground, with an optional inflorescence from its centre.
void GrowGroundRosette(GraftedSite& Site, const RosetteProfile& Rosette, const RootProfile& Root, const RacemeProfile* Scape, float ScapeShare)
{
    GrowthRandom    Random = Site.Random.Derive(21u);
    const GraftSeat Seat   = GrowTaproot(Site, {}, Rosette.StemRadius * 0.98f, -0.012f, 40u, Root);
    const GraftSeat Centre = GrowRosette(Site, Seat, Rosette, 1.0f, Random);
    if (Scape != nullptr && Random.NextChance(ScapeShare)) GrowRaceme(Site, Centre, NormalizeAxis({ 0.05f * Random.NextSigned(), 0.05f * Random.NextSigned(), 1.0f }), *Scape, Random.NextBetween(0.92f, 1.08f), Random);
    else Site.Graft.CloseSeat(Centre);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendRosettes(std::vector<GraftedSpecies>& Registry)
{
    const std::string Agaves = "Agaves, yuccas and sotols";
    const std::string Aloes  = "Aloes and leaf succulents";

    const FlowerProfile YellowAloe = FormulateTube(0.027f, 0.0040f, 6u, 0.0060f, 16.0f, 0xD8B848u, 0xE8C444u, 0xE8D47Cu, 6u, 0.014f, 0xD8923Cu);
    const FlowerProfile RedAloe    = FormulateTube(0.030f, 0.0041f, 6u, 0.0055f, 12.0f, 0xC83A20u, 0xDC5428u, 0xE8903Cu, 6u, 0.020f, 0xB8541Cu);

    Registry.push_back({ "desert_grass_tree", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 1u, 1.05f, 0.14f, 0.105f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.05f, 0.92f } }, .SingleTrunk = true, .StemLean = 10.0f, .Bark = DecodePigment(0x2A2420u), .YoungBark = DecodePigment(0x3A3028u), .Shoot = DecodePigment(0x4A3C30u), .Furrows = 11.0f, .FurrowDepth = 0.18f, .Gnarl = 0.22f, .Bands = 0.4f, .Root = FormulateFibrousRoots(0.8f, 0.0060f, 30u) };
        const RosetteProfile Head { .LeafCount = 420u, .StemRadius = 0.098f, .StemHeight = 0.24f, .DomeHeight = 0.95f, .OuterAngle = -36.0f, .InnerAngle = 86.0f, .AngleSpread = 6.0f, .OuterScale = 0.95f, .InnerScale = 0.78f,
            .Leaf = { .Length = 0.80f, .Width = 0.0032f, .FootWidth = 1.6f, .Widest = 0.1f, .TipShape = 1.2f, .Thickness = 0.0022f, .TipThickness = 0.6f, .Fall = 30.0f, .FallOnset = 1.6f, .Wander = 0.012f, .Foot = DecodeLeaf(0xC4C48Cu), .Body = DecodeLeaf(0x869C6Cu), .Tip = DecodeLeaf(0x9CA878u), .Rows = 10.0f, .Columns = 4.0f, .Translucency = 0.15f },
            .DryShare = 0.20f, .DryPigment = DecodePigment(0xAC9468u), .DryAngle = -72.0f, .StemPigment = DecodePigment(0x3A2E24u) };
        const RacemeProfile Spear { .Length = 1.75f, .Radius = 0.021f, .FloretFrom = 0.48f, .FloretCount = 420u, .FloretOpening = 74.0f, .YoungOpening = 46.0f, .TipScale = 0.7f, .Wander = 0.008f, .Stalk = DecodePigment(0x8A7A48u), .StalkTip = DecodePigment(0x9A8450u), .Floret = FormulateSpikelet(0.0095f, 0.0046f, 0.0040f, 0xE4DCC0u, 0xF4F0E0u, 5u, 0.0f, 44.0f) };
        GrowWoodyPlant(Site, Wood, [&Site, Head, Spear](const GraftSeat& Seat, Axis3D, uint32_t, GrowthRandom& Random)
        {
            const GraftSeat Centre = GrowRosette(Site, Seat, Head, 1.0f, Random);
            if (Site.Configuration.Flowering > 0.05f) GrowRaceme(Site, Centre, SkywardAxis, Spear, Random.NextBetween(0.9f, 1.1f), Random);
            else Site.Graft.CloseSeat(Centre);
        });
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
