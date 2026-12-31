/*============================================================================================================================================
                                                            SUCCULENTLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Stem and leaf succulents of southern Africa and Arabia, and Welwitschia. Dimensions follow SANBI PlantZAfrica and Flora of Southern Africa

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/WoodyGrowth.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

#include <cmath>

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Two leaves fused into a cone. The tip ring is divided into lobe, fissure and lobe; the flower rises from the fissure.
void GrowStonePlant(GraftedSite& Site, const GraftSeat& Seat, float Extent, GrowthRandom& Random, uint32_t Flesh, uint32_t Window)
{
    const uint32_t Tissue  = Site.RegisterTissue(TissueCategory::Leaf, 0.62f, 0.06f, 0.55f);
    const uint32_t Columns = 4u * Site.ResolveSegments(14.0f, 8u);
    const uint32_t Rows    = Site.ResolveSegments(12.0f, 7u);
    const Axis3D   Across  = FormulateHorizontal(Random.NextUnit() * τ);
    const Axis3D   Rise    = EvaluateCross(SkywardAxis, Across);
    const float    Depth   = std::max(0.004f, 0.004f - Seat.Centre.Z);
    std::vector<AxisStation> Stations(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Along = static_cast<float>(Row) / static_cast<float>(Rows - 1u);
        Stations[Row]     = { Seat.Centre + SkywardAxis * (Depth * Along), SkywardAxis, Across, Rise, Along, Depth * Along };
    }
    const Axis3D FleshTone = DecodeLeaf(Flesh);
    const Axis3D WindowTone = DecodeLeaf(Window);
    LoftGrid Cone = Site.Graft.Loft(&Seat, Stations, Columns, 2u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
    {
        const float Size = Extent * Blend(0.45f, 1.0f, std::sin(0.5f * π * Station.Along));
        return SectionPoint { 1.08f * Size * std::cos(τ * Turn), 0.86f * Size * std::sin(τ * Turn), 0.0f, FleshTone };
    });
    Site.Graft.Finalize(Cone);
    const uint32_t               Quarter = Columns / 4u;
    const uint32_t               Cuts[2] = { Quarter - 1u, Quarter + 1u };
    const std::vector<GraftSeat> Parts   = Site.Graft.PartTip(Cone, Cuts);
    const uint32_t               Seed    = Random.NextBits();
    const float                  Edge    = Extent * std::sin(τ / static_cast<float>(Columns)) * 1.08f;
    for (uint32_t Lobe = 0u; Lobe < 2u; ++Lobe)
    {
        const GraftSeat& Foot   = Parts[Lobe == 0u ? 0u : 2u];
        const Axis3D     Outward = Across * (Lobe == 0u ? 1.0f : -1.0f);
        const Axis3D     Flank  = EvaluateCross(SkywardAxis, Outward);
        const uint32_t   Fine   = Site.ResolveSegments(44.0f, 22u);
        const uint32_t   Lift   = Site.ResolveSegments(20.0f, 10u);
        std::vector<AxisStation> Dome(Lift);
        for (uint32_t Row = 0u; Row < Lift; ++Row)
        {
            const float Along = static_cast<float>(Row) / static_cast<float>(Lift - 1u);
            Dome[Row]         = { { Seat.Centre.X, Seat.Centre.Y, Foot.Centre.Z }, SkywardAxis, Outward, Flank, Along, Along * Extent };
        }
        LoftGrid Grid = Site.Graft.Loft(&Foot, Dome, Fine, 2u, Tissue, [&](const AxisStation& Station, uint32_t, float Turn, uint32_t)
        {
            // 📝 Side walls rise first, then the surface closes over a nearly flat window
            const float  Angle  = τ * Turn;
            const float  Wall   = Saturate(Station.Along / 0.35f);
            const float  Inward = Saturate((Station.Along - 0.35f) / 0.65f);
            const float  Shrink = 1.0f - 0.965f * std::pow(Inward, 0.80f);
            const float  Round  = 0.10f * Extent * std::sin(0.5f * π * std::min(1.0f, Inward * 4.0f));
            const float  Swell  = 1.0f + 0.03f * std::sin(π * Wall);
            const float  Inner  = Edge + 0.012f * Extent * Wall;
            const float  Half   = 0.5f * (1.08f * Extent - Inner);
            const float  X      = std::cos(Angle), Y = std::sin(Angle);
            const float  Flat   = std::pow(X * X * X * X + Y * Y * Y * Y, -0.25f);
            const float  Limit  = 0.86f * Extent * (X > 0.0f ? std::sqrt(std::max(0.05f, 1.0f - 0.62f * X * X)) : 1.0f);
            SectionPoint Point {};
            Point.Side    = Inner + Half + Half * X * Flat * Shrink * Swell;
            Point.Rise    = Limit * Y * (X > 0.0f ? 1.0f : Blend(1.0f, Flat, 0.5f)) * Shrink * Swell;
            const Axis3D Place { Point.Side * Outward.X + Point.Rise * Flank.X, Point.Side * Outward.Y + Point.Rise * Flank.Y, static_cast<float>(Lobe) };
            const float  Coarse = Arboreal::EvaluateLatticeNoise(Place * (4.2f / Extent), Seed);
            const float  Vein   = 1.0f - EvaluateRamp(0.02f, 0.20f, std::abs(Coarse + 0.4f * Arboreal::EvaluateLatticeNoise(Place * (9.5f / Extent), Seed + 2u)));
            const float  Top    = EvaluateRamp(0.10f, 0.26f, Inward);
            Point.Advance = 0.15f * Extent * Wall + Round - 0.018f * Extent * Vein * Top + 0.05f * Extent * (1.0f - Shrink);
            Point.Pigment = Blend(Blend(FleshTone, FleshTone * 1.12f, Wall), Blend(FleshTone * 1.05f, WindowTone, 0.25f + 0.75f * Vein), Top) * (1.0f + 0.10f * Coarse);
            return Point;
        });
        Site.Graft.Finalize(Grid);
        Site.Graft.CloseTip(Grid, 0.0f);
        ++Site.LeafCount;
    }
    if (Random.NextChance(0.75f * Site.Configuration.Flowering))
    {
        const FlowerProfile Star = FormulateDaisy(0.036f, 26u, 0.055f, 0xF0EEE0u, 0xF4F2EAu, 0xE8C040u, 0xD8A030u, 0xA0A080u);
        GrowFlower(Site, Parts[1], NormalizeAxis(SkywardAxis + Rise * 0.12f), Star, 1.0f, 1.0f, Random);
    }
    else
    {
        Site.Graft.CloseSeat(Parts[1]);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SPECIES
//------------------------------------------------------------------------------------------------------------------------

void AppendSucculents(std::vector<GraftedSpecies>& Registry)
{
    const std::string Lineup = "Succulents of Africa and Arabia";

    Registry.push_back({ "hoodia", [](GraftedSite& Site)
    {
        BodyProfile Stem { .Height = 0.44f, .Radius = 0.026f, .FootShare = 0.72f, .FootLength = 0.12f, .DomeHeight = 1.2f, .RibCount = 13u, .RibDepth = 0.15f, .RibSharpness = 1.3f, .Spacing = 0.0125f, .Notch = 0.12f, .ColumnsPerRib = 6.0f, .Crest = DecodeLeaf(0x909A78u), .Furrow = DecodeLeaf(0x6C7E5Au), .Young = DecodeLeaf(0x98A67Cu), .Cork = DecodePigment(0x8A7A60u), .CorkShare = 0.12f, .Roughness = 0.60f };
        Stem.Areole = { .Radius = 0.0021f, .Height = 0.0032f, .Wool = DecodeLeaf(0x8E9674u), .Radial = {}, .Central = { .Count = 1u, .Length = 0.0085f, .LengthSpread = 0.15f, .Radius = 0.00070f, .Opening = 6.0f, .Foot = DecodePigment(0xA8967Au), .Shaft = DecodePigment(0xB89E7Eu), .Tip = DecodePigment(0x6A4A34u) } };
        FlowerProfile Dish {};
        Dish.TubeLength = 0.016f; Dish.FootRadius = 0.0020f; Dish.ThroatRadius = 0.0068f; Dish.TubePigment = DecodeLeaf(0x9A8A68u); Dish.ThroatPigment = DecodePigment(0x7A3A34u);
        Dish.FusedRadius = 0.034f; Dish.FusedRise = 0.011f; Dish.FusedLobes = 5u; Dish.FusedPigment = DecodePigment(0xC68C78u); Dish.FusedRim = DecodePigment(0xAE7862u); // 📝 The corolla of Hoodia is one saucer with five small points
        Dish.StamenCount = 5u; Dish.StamenLength = 0.0030f; Dish.StamenRadius = 0.0008f; Dish.Filament = DecodePigment(0x5A2A28u); Dish.Anther = DecodePigment(0x7A3A30u);
        GrowthRandom    Random = Site.Random.Derive(35u);
        const GraftSeat Seat   = GrowTaproot(Site, {}, 0.085f, -0.062f, 32u, { .Depth = 0.24f, .Taper = 1.3f, .LateralCount = 12u, .LateralLength = 0.40f, .LateralRadius = 0.0052f, .LateralDip = 14.0f, .BranchCount = 6u });
        LoftGrid        Crown  = GrowCrown(Site, Seat, 0.085f, 0.060f, 36u, 20u, DecodePigment(0x8A7A60u), TissueCategory::Bark);
        for (uint32_t Index = 0u; Index < 19u; ++Index)
        {
            const float     Share = (static_cast<float>(Index) + 0.5f) / 19.0f;
            const float     Polar = std::sqrt(Share) * 0.92f;
            const float     Turn  = 0.381966f * static_cast<float>(Index);
            const GraftSeat Place = Site.Graft.ClaimSeat(Crown, (1.0f - Polar) * 16.0f + 1.0f, Turn - std::floor(Turn), 2u, 3u, 10u);
            if (Place.Vacant()) continue;
            const Axis3D Radial = NormalizeAxis(RejectFrom(Place.Centre, SkywardAxis), { 1, 0, 0 });
            BodyProfile  Shape  = Stem;
            Shape.Height       *= Blend(1.05f, 0.62f, Share) * Random.NextBetween(0.8f, 1.15f);
            const float  Lean   = 52.0f * Polar;
            (void)GrowBody(Site, Place, Shape, { .Aim = OpenToward(SkywardAxis, Radial, Lean), .EaseLength = 0.02f, .Fall = -ConvertDegrees(0.8f * Lean), .FallOnset = 0.6f, .Wander = 0.02f }, { &Dish, nullptr, 0.78f, 0.95f, 0.10f, 1.0f }, {}, Random);
        }
        Site.Graft.Finalize(Crown);
        Site.Graft.CloseTip(Crown, 0.0f);
    } });

    Registry.push_back({ "desert_rose", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 1u, 0.40f, 0.08f, 0.150f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.05f, 0.30f }, { 7u, 0.44f, 0.22f, 0.036f, 52.0f, 14.0f, 0.42f, 0.96f, -30.0f, 0.09f, 0.55f }, { 3u, 0.24f, 0.28f, 0.0165f, 42.0f, 12.0f, 0.40f, 0.94f, -26.0f, 0.09f, 0.62f } },
            .SingleTrunk = true, .StemLean = 6.0f, .Bark = DecodePigment(0x9A927Eu), .YoungBark = DecodePigment(0xA09A82u), .Shoot = DecodePigment(0x9AA080u), .Furrows = 5.0f, .FurrowDepth = 0.14f, .Gnarl = 0.13f,
            .Flower = FormulateTube(0.030f, 0.0092f, 5u, 0.030f, 72.0f, 0xC87890u, 0xF0D4D8u, 0xDC3E74u, 0u, 0.0f, 0xE8D060u), .FlowersPerLimb = 5u, .FlowerFrom = 2u, .FlowerZone = 0.80f,
            .Root = { .Depth = 0.32f, .Taper = 0.7f, .Bulge = 0.10f, .LateralCount = 11u, .LateralLength = 0.55f, .LateralRadius = 0.022f, .LateralDip = 18.0f, .BranchCount = 6u, .Pigment = { 0.30f, 0.24f, 0.17f } } };
        const RosetteProfile Tuft { .LeafCount = 13u, .StemRadius = 0.0095f, .StemHeight = 0.020f, .OuterAngle = 14.0f, .InnerAngle = 80.0f, .AngleSpread = 8.0f, .OuterScale = 0.95f, .InnerScale = 0.45f, .Leaf = { .Length = 0.098f, .Width = 0.034f, .FootWidth = 0.18f, .Widest = 0.74f, .TipShape = 0.72f, .Thickness = 0.0016f, .Channel = 0.18f, .Keel = 1.4f, .Curl = 10.0f, .Foot = DecodeLeaf(0xA8B070u), .Body = DecodeLeaf(0x54803Cu), .Tip = DecodeLeaf(0x5E8A42u), .Underside = DecodeLeaf(0x8AA868u), .UnderShare = 0.6f, .Rows = 14.0f, .Columns = 12.0f, .Roughness = 0.36f, .Translucency = 0.35f, .Grain = 0.3f }, .StemPigment = DecodePigment(0x9A9C7Cu) };
        GrowWoodyPlant(Site, Wood, [&Site, Tuft](const GraftSeat& Seat, Axis3D, uint32_t, GrowthRandom& Random) { Site.Graft.CloseSeat(GrowRosette(Site, Seat, Tuft, Random.NextBetween(0.85f, 1.1f), Random)); });
    } });

    Registry.push_back({ "butter_tree", [](GraftedSite& Site)
    {
        const WoodProfile Wood { .Levels = { { 1u, 0.55f, 0.08f, 0.105f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.04f, 0.62f }, { 5u, 0.42f, 0.18f, 0.046f, 46.0f, 10.0f, 0.55f, 0.97f, -30.0f, 0.05f, 0.72f }, { 3u, 0.24f, 0.22f, 0.024f, 40.0f, 10.0f, 0.45f, 0.95f, -26.0f, 0.05f, 0.85f } },
            .SingleTrunk = true, .StemLean = 6.0f, .Bark = DecodePigment(0xB89E60u), .YoungBark = DecodePigment(0xA8A070u), .Shoot = DecodePigment(0x9AA878u), .Furrows = 6.0f, .FurrowDepth = 0.08f, .Gnarl = 0.12f, .Root = { .Depth = 0.32f, .Taper = 1.1f, .LateralCount = 11u, .LateralLength = 0.55f, .LateralRadius = 0.0120f, .LateralDip = 16.0f, .BranchCount = 6u } };
        const RosetteProfile Tuft { .LeafCount = 20u, .StemRadius = 0.020f, .StemHeight = 0.030f, .OuterAngle = 14.0f, .InnerAngle = 80.0f, .OuterScale = 0.95f, .InnerScale = 0.45f, .Leaf = { .Length = 0.090f, .Width = 0.040f, .FootWidth = 0.32f, .Widest = 0.66f, .TipShape = 0.80f, .Thickness = 0.0062f, .TipThickness = 0.8f, .Channel = 0.10f, .Foot = DecodeLeaf(0xA8B874u), .Body = DecodeLeaf(0x86A85Cu), .Tip = DecodeLeaf(0x9AAE60u), .Margin = DecodeLeaf(0xB89058u), .MarginShare = 0.3f, .Rows = 14.0f, .Columns = 12.0f, .Roughness = 0.38f, .Translucency = 0.12f, .Grain = 0.25f }, .StemPigment = DecodePigment(0xA8A078u) };
        const RacemeProfile Panicle { .Length = 0.34f, .Radius = 0.0052f, .FloretFrom = 0.55f, .FloretCount = 22u, .FloretOpening = 122.0f, .YoungOpening = 60.0f, .TipScale = 0.55f, .Wander = 0.03f, .Stalk = DecodePigment(0xA8483Cu), .StalkTip = DecodePigment(0xC05440u), .Floret = FormulateTube(0.021f, 0.0058f, 5u, 0.0085f, 96.0f, 0xC8743Cu, 0xE08A3Cu, 0xE07038u, 8u, 0.018f, 0xE8C860u), .BranchCount = 6u, .BranchFrom = 0.50f, .BranchLength = 0.36f, .BranchOpening = 48.0f, .BranchFall = -16.0f };
        GrowWoodyPlant(Site, Wood, [&Site, Tuft, Panicle](const GraftSeat& Seat, Axis3D Heading, uint32_t, GrowthRandom& Random)
        {
            const GraftSeat Centre = GrowRosette(Site, Seat, Tuft, Random.NextBetween(0.85f, 1.1f), Random);
            if (Random.NextChance(0.75f * Site.Configuration.Flowering)) GrowRaceme(Site, Centre, Heading, Panicle, Random.NextBetween(0.8f, 1.1f), Random);
            else Site.Graft.CloseSeat(Centre);
        });
    } });
}

} // namespace Frontier::GeometrySpace::Grafted
