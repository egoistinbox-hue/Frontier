/*============================================================================================================================================
                                                          FACADELANTERNLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Lanterns for doors, eaves and walls: woven, fish, Hội An silk, folding paper, coupled string, dragon bracket, oriel, pierced bronze

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternLibrary.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Read a [radius, height] profile at a fraction of its length.
[[nodiscard]] Axis2D ReadProfile(std::span<const Axis2D> Profile, float Fraction)
{
    const float  Row    = Saturate(Fraction) * static_cast<float>(Profile.size() - 1u);
    const size_t Before = std::min(Profile.size() - 2u, static_cast<size_t>(Row));
    return Profile[Before] * (1.0f - Row + static_cast<float>(Before)) + Profile[Before + 1u] * (Row - static_cast<float>(Before));
}

// Split-bamboo helix lying against the inside of a paper skin.
void AdmitHelix(JoineryBench& Bench, std::span<const Axis2D> Profile, float TurnCount, float Start, float Direction, float Inset, float WireRadius, const StockAppearance& Bamboo)
{
    std::vector<Axis3D> Path {};
    const uint32_t      Steps = static_cast<uint32_t>(TurnCount * 26.0f) + 8u;
    for (uint32_t Step = 0u; Step <= Steps; ++Step)
    {
        const float  t = static_cast<float>(Step) / static_cast<float>(Steps), θ = Start + Direction * τ * TurnCount * t;
        const Axis2D Point = ReadProfile(Profile, t);
        Path.push_back({ (Point.X - Inset) * std::cos(θ), (Point.X - Inset) * std::sin(θ), Point.Y });
    }
    Bench.Assembly.AdmitShaped("Bamboo helix", StockCategory::BambooStrip, LoadDuty::Fitting, WorldDirections, Bench.Group, Bamboo, [&](BuildingSurface& Surface) { AuthorTube(Surface, Path, WireRadius, 5u); });
}

void AdmitRim(JoineryBench& Bench, float Radius, float Height, float Breadth, float Depth, const StockAppearance& Appearance)
{
    const float X = Breadth * 0.5f, Y = Depth * 0.5f, Ease = std::min(X, Y) * 0.35f;
    AdmitTurning(Bench, "Turned rim", { 0.0f, 0.0f, Height }, std::array<Axis2D, 5> { Axis2D { Radius + X - Ease, -Y }, { Radius + X, -Y + Ease }, { Radius + X, Y - Ease }, { Radius + X - Ease, Y }, { Radius - X, Y } }, Appearance, StockCategory::TurnedTimber, { 56u, 0u, 0.0f });
}

// Wire bail over a rim, meeting at the centre.
void AdmitBail(JoineryBench& Bench, float Radius, float Height, float Rise, float WireRadius, uint32_t LegCount, const StockAppearance& Metal)
{
    Bench.Assembly.AdmitShaped("Bail", StockCategory::CastMetal, LoadDuty::Span, WorldDirections, Bench.Group, Metal, [&](BuildingSurface& Surface)
    {
        for (uint32_t Leg = 0u; Leg < LegCount; ++Leg)
        {
            const float  θ = τ * static_cast<float>(Leg) / static_cast<float>(LegCount) + 0.3f;
            const Axis3D Outward { std::cos(θ), std::sin(θ), 0.0f };
            AuthorTube(Surface, SampleSpline(std::array<Axis3D, 4> { Outward * Radius + Axis3D { 0, 0, Height - WireRadius }, Outward * (Radius * 0.96f) + Axis3D { 0, 0, Height + Rise * 0.45f }, Outward * (Radius * 0.5f) + Axis3D { 0, 0, Height + Rise * 0.88f }, Axis3D { 0.0f, 0.0f, Height + Rise } }, 14u), WireRadius, 7u);
        }
    });
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      WOVEN AND PAPERED
//------------------------------------------------------------------------------------------------------------------------

void ConstructWovenGate(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    H = Random.NextBetween(0.52f, 0.60f), R = Random.NextBetween(0.15f, 0.17f), Fullness = Random.NextBetween(2.3f, 3.2f), Turns = Random.NextBetween(0.42f, 0.60f);
    const uint32_t Strips = 18u + 2u * (Random.NextBits() % 3u);
    std::vector<Axis2D> Profile {};
    for (int Step = 0; Step <= 24; ++Step)
    {
        const float t = static_cast<float>(Step) / 24.0f;
        Profile.push_back({ R * (0.52f + 0.48f * std::pow(std::max(0.0f, 1.0f - std::pow(std::fabs(t * 2.0f - 1.0f), Fullness)), 1.0f / 2.1f)), H * (t - 0.5f) });
    }
    AdmitRevolvedSkin(Work, Profile, 0u, 0.0f, OiledPaper);
    // 📝 Two opposing sets of split strips, woven in spirals; the weave shows only as shadow on the paper
    for (uint32_t Strip = 0u; Strip < Strips; ++Strip) for (const float Direction : { -1.0f, 1.0f }) AdmitHelix(Work, Profile, Turns, τ * static_cast<float>(Strip) / static_cast<float>(Strips), Direction, Direction < 0.0f ? 0.0016f : 0.0026f, 0.0012f, SplitBamboo);
    const float End = Profile.front().X, Low = -H * 0.5f, High = H * 0.5f;
    for (const float Height : { Low, High }) AdmitRim(Work, End - 0.004f, Height, 0.018f, 0.014f, RedLacquer);
    for (const float Fraction : { 0.13f, 0.18f, 0.82f, 0.87f })
    {
        const Axis2D Point = ReadProfile(Profile, Fraction);
        AdmitHoop(Work, Point.X + 0.0010f, Point.Y, 0.0019f, { { 0.52f, 0.040f, 0.020f }, FinishCategory::InkStroke, 0.0f });
    }
    // Painted roundels stand where the household name is brushed
    for (int Side = 0; Side < 2; ++Side)
    {
        const float θ = π * static_cast<float>(Side) - π * 0.5f;
        Work.Assembly.AdmitShaped("Household roundel", StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, { { 0.55f, 0.030f, 0.018f }, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
        {
            const auto Lay = [&](float X, float Y) { const Axis2D Point = ReadProfile(Profile, 0.5f + Y / H); const float Turn = θ + X / R; return Axis3D { (Point.X + 0.0012f) * std::cos(Turn), (Point.X + 0.0012f) * std::sin(Turn), Point.Y }; };
            const auto Stroke = [&](std::vector<Axis2D> Points) { std::vector<Axis3D> Path {}; for (const Axis2D& Point : Points) Path.push_back(Lay(Point.X, Point.Y)); AuthorTube(Surface, Path, 0.0042f, 6u); };
            std::vector<Axis2D> Ring {};
            for (int Step = 0; Step <= 40; ++Step) Ring.push_back({ 0.086f * std::cos(τ * static_cast<float>(Step) / 40.0f), 0.086f * std::sin(τ * static_cast<float>(Step) / 40.0f) });
            Stroke(Ring);
            for (const float Y : { -0.048f, -0.016f, 0.016f, 0.048f }) Stroke({ { -0.046f, Y }, { 0.0f, Y }, { 0.046f, Y } });
            for (const float X : { -0.046f, 0.0f, 0.046f }) Stroke({ { X, -0.048f }, { X, 0.0f }, { X, 0.048f } });
        });
    }
    AdmitBail(Work, End, High + 0.004f, 0.082f, 0.0026f, 2u, Iron);
    AdmitBodyLight(Bench, Low + 0.0055f, 0.120f, R, 1.2f);
    AdmitCentreTassel(Work, Low - 0.005f, 0.024f, 0.20f, CrimsonThread, 0.0f);
    Bench.Suspend(AdmitFinial(Work, High + 0.080f, 0.0085f, FinialCategory::LotusBud), 0.0034f);
    Work.Assembly.Traits = { std::to_string(Strips * 2u) + " woven strips", "Oiled paper" };
}

void ConstructHuizhouFish(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    Length = Random.NextBetween(0.60f, 0.68f), Arch = Random.NextBetween(0.018f, 0.04f), Deep = Random.NextBetween(0.94f, 1.08f);
    const uint32_t Hoops  = 9u + Random.NextBits() % 3u;
    static constexpr std::array<Axis3D, 8> Girth {{ { 0.0f, 0.034f, 0.034f }, { 0.06f, 0.066f, 0.056f }, { 0.18f, 0.098f, 0.076f }, { 0.36f, 0.118f, 0.084f }, { 0.56f, 0.108f, 0.074f }, { 0.76f, 0.074f, 0.046f }, { 0.92f, 0.038f, 0.020f }, { 1.0f, 0.030f, 0.011f } }};
    const auto Read = [&](float t)
    {
        size_t Before = 0u;
        while (Before + 2u < Girth.size() && Girth[Before + 1u].X < t) ++Before;
        return Blend(Girth[Before], Girth[Before + 1u], Arboreal::EvaluateRamp(Girth[Before].X, Girth[Before + 1u].X, t));
    };
    const auto Locate = [&](float t, float θ, float Lift)
    {
        const Axis3D Section = Read(t);
        const float  C = std::cos(θ), S = std::sin(θ);
        return Axis3D { (t - 0.44f) * Length, -(S < 0.0f ? -1.0f : 1.0f) * std::pow(std::fabs(S), 0.88f) * (Section.Z + Lift), Arch * std::sin(π * t) + 0.35f * 0.10f * std::pow(std::max(0.0f, t - 0.7f) / 0.3f, 2.0f) + C * (Section.Y * Deep + Lift) * (C > 0.0f ? 1.06f : 0.94f) };
    };
    const StockAppearance Scales { { 0.78f, 0.24f, 0.075f }, FinishCategory::HandmadePaper, 0.0f }, Ink { { 0.32f, 0.030f, 0.014f }, FinishCategory::InkStroke, 0.0f };
    const uint32_t Skin = Work.Assembly.AdmitShaped("Fish skin", StockCategory::StretchedSkin, LoadDuty::Cladding, WorldDirections, Work.Group, Scales, [&](BuildingSurface& Surface)
    {
        AuthorSheet(Surface, 40u, 44u, 0.6f, Length, 0.0007f, true, [&](float s, float t) { return Locate(0.006f + 0.988f * t, τ * s, 0.0f); });
    });
    // Brushed scales, gill, mouth and eye
    Work.Assembly.DecorateShaped(Skin, Ink, [&](BuildingSurface& Surface)
    {
        for (int Row = 0; Row < 17; ++Row) for (int Column = 0; Column < 12; ++Column)
        {
            const float t = 0.25f + 0.040f * static_cast<float>(Row), Middle = τ * (static_cast<float>(Column) + (Row % 2 == 0 ? 0.0f : 0.5f)) / 12.0f;
            std::vector<Axis3D> Path {};
            for (int Step = 0; Step <= 6; ++Step) { const float s = static_cast<float>(Step) / 3.0f - 1.0f; Path.push_back(Locate(t + 0.030f * (1.0f - s * s), Middle + s * τ / 24.0f, 0.0008f)); }
            AuthorTube(Surface, Path, 0.0010f, 4u);
        }
        for (const float Hand : { -1.0f, 1.0f })
        {
            std::vector<Axis3D> Gill {}, Mouth {};
            for (int Step = 0; Step <= 12; ++Step) { const float s = static_cast<float>(Step) / 12.0f; Gill.push_back(Locate(0.205f + 0.035f * std::sin(π * s), Hand * Blend(0.55f, 2.45f, s), 0.0010f)); Mouth.push_back(Locate(0.030f + 0.060f * s, Hand * (1.75f + 0.25f * s), 0.0012f)); }
            AuthorTube(Surface, Gill, 0.0022f, 6u);
            AuthorTube(Surface, Mouth, 0.0024f, 6u);
        }
    });
    Work.Assembly.DecorateShaped(Skin, { { 0.72f, 0.70f, 0.62f }, FinishCategory::PaintedTimber, 0.0f }, [&](BuildingSurface& Surface) { for (const float Hand : { -1.0f, 1.0f }) AuthorEllipsoid(Surface, Locate(0.115f, Hand * 1.02f, 0.001f), { 0.0155f, 0.0065f, 0.0155f }, 14u); });
    Work.Assembly.DecorateShaped(Skin, BlackLacquer, [&](BuildingSurface& Surface) { for (const float Hand : { -1.0f, 1.0f }) AuthorEllipsoid(Surface, Locate(0.113f, Hand * 1.02f, 0.0052f), { 0.0080f, 0.0045f, 0.0080f }, 12u); });
    for (uint32_t Hoop = 0u; Hoop < Hoops; ++Hoop)
    {
        const float t = 0.012f + 0.976f * static_cast<float>(Hoop) / static_cast<float>(Hoops - 1u);
        std::vector<Axis3D> Path {};
        for (int Step = 0; Step < 36; ++Step) Path.push_back(Locate(t, τ * static_cast<float>(Step) / 36.0f, -0.0018f));
        SweepDirective Directive {};
        Directive.Upright = { 1.0f, 0.0f, 0.0f }; Directive.LoopCondition = true;
        Work.Assembly.AdmitShaped("Hoop", StockCategory::BambooStrip, LoadDuty::Fitting, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateEllipseSection(0.0018f, 0.0018f, 6u), Directive); });
    }
    for (int Stringer = 0; Stringer < 8; ++Stringer)
    {
        std::vector<Axis3D> Path {};
        for (int Step = 0; Step <= 30; ++Step) Path.push_back(Locate(0.012f + 0.976f * static_cast<float>(Step) / 30.0f, τ * (static_cast<float>(Stringer) + 0.5f) / 8.0f, -0.0040f));
        Work.Assembly.AdmitShaped("Stringer", StockCategory::BambooStrip, LoadDuty::Span, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface) { AuthorTube(Surface, Path, 0.0015f, 5u); });
    }

    // Fins and tail: ribbed paper fans rooted in the body
    const auto Fan = [&](const char* Label, Axis3D Root, Axis3D First, Axis3D Last, uint32_t Rays, float Swell, bool Rooted = false)
    {
        Work.Assembly.AdmitShaped(Label, StockCategory::StretchedSkin, LoadDuty::Fitting, WorldDirections, Work.Group, { { 0.82f, 0.30f, 0.055f }, FinishCategory::HandmadePaper, 0.0f }, [&](BuildingSurface& Surface)
        {
            const auto Reach = [&](float s, float t) { const Axis3D Edge = Blend(First, Last, s) * (1.0f + Swell * std::sin(π * s) + 0.035f * std::cos(s * τ * static_cast<float>(Rays))); return Root + Edge * Blend(0.03f, 1.0f, t); };
            AuthorSheet(Surface, Rays * 4u, 8u, 0.2f, 0.12f, 0.0008f, false, Reach);
            if (Rooted) AuthorTube(Surface, std::array<Axis3D, 2> { Locate(0.985f, 0.0f, -0.0008f), Locate(0.985f, π, -0.0008f) }, 0.0024f, 6u); // 📝 Stick across the last hoop
            for (uint32_t Ray = 0u; Ray <= Rays; ++Ray) AuthorTube(Surface, std::array<Axis3D, 2> { Root, Reach(static_cast<float>(Ray) / static_cast<float>(Rays), 0.98f) }, 0.0015f, 5u);
        });
    };
    const Axis3D Stern = (Locate(0.985f, 0.0f, 0.0f) + Locate(0.985f, π, 0.0f)) * 0.5f;
    Fan("Tail fan", Stern, { 0.115f, 0.0f, -0.125f }, { 0.115f, 0.0f, 0.135f }, 9u, -0.30f, true);
    const Axis3D Back = Locate(0.46f, 0.0f, -0.030f);
    Fan("Dorsal fin", Back, { 0.170f, 0.0f, 0.045f }, { -0.100f, 0.0f, 0.075f }, 9u, 0.28f);
    for (const float Hand : { -1.0f, 1.0f }) Fan("Side fin", Locate(0.30f, Hand * 1.95f, -0.010f), { 0.105f, -Hand * 0.045f, -0.040f }, { 0.055f, -Hand * 0.055f, -0.090f }, 5u, 0.12f);

    // Candles on a bamboo floor lashed between the stringers
    Work.Assembly.AdmitShaped("Candle floor", StockCategory::BambooStrip, LoadDuty::Span, WorldDirections, Work.Group, SplitBamboo, [&](BuildingSurface& Surface)
    {
        for (const float t : { 0.24f, 0.52f }) AuthorBar(Surface, Locate(t, 2.35f, -0.0025f), Locate(t, -2.35f, -0.0025f), 0.016f, 0.0040f, { 0, 0, 1 });
    });
    for (const float t : { 0.24f, 0.52f })
    {
        const Axis3D Side = Locate(t, 2.35f, -0.0025f);
        Bench.AppendLight(AdmitCandle(Work, { Side.X, 0.0f, Side.Z + 0.0016f }, 0.042f, 0.0085f), 0.12f, 0.75f);
    }
    TasselSpecification Tassel {};
    Tassel.CordLength = 0.016f; Tassel.CapRadius = 0.0090f; Tassel.ThreadLength = 0.075f; Tassel.ThreadCount = 28u; Tassel.Pigment = AmberThread;
    for (const float t : { 0.24f, 0.42f, 0.60f }) AdmitTassel(Work, Locate(t, π, -0.0004f), Tassel);
    // The figure hangs over its centre of mass, so it swims level
    const float Gather = 0.300f, Trim = -0.004f;
    for (const float t : { 0.20f, 0.66f }) AdmitCord(Work, { Trim, 0.0f, Gather }, Locate(t, 0.0f, -0.0030f), 0.0016f, CrimsonThread);
    Work.Assembly.AdmitShaped("Suspension eye", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorHoop(Surface, { Trim * 0.5f, 0.0f, Gather + 0.0075f }, { 0, 1, 0 }, 0.0085f, 0.0018f, 20u); });
    Bench.Suspend(Gather + 0.0170f, 0.0032f);
    Bench.Work.Policy.PlumbLimit = 0.020f; // 📝 A figure is trimmed by eye, not turned true
    Work.Assembly.Traits = { std::to_string(Hoops) + " bamboo hoops", "Eight stringers" };
}

void ConstructHoiAnSilk(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t Ribs = 14u + 2u * (Random.NextBits() % 3u), Form = Random.NextBits() % 4u, Dye = Random.NextBits() % 5u;
    const float    R = Random.NextBetween(0.165f, 0.185f), H = std::array<float, 4> { 0.42f, 0.43f, 0.47f, 0.48f }[Form] * Random.NextBetween(0.95f, 1.06f);
    static const std::array<std::vector<Axis2D>, 4> Forms {{
        { { 0.18f, 0.0f }, { 0.56f, 0.045f }, { 0.94f, 0.17f }, { 1.0f, 0.32f }, { 0.78f, 0.50f }, { 0.42f, 0.66f }, { 0.22f, 0.83f }, { 0.18f, 1.0f } },
        { { 0.16f, 0.0f }, { 0.27f, 0.12f }, { 0.58f, 0.30f }, { 0.92f, 0.50f }, { 1.0f, 0.66f }, { 0.80f, 0.83f }, { 0.40f, 0.95f }, { 0.24f, 1.0f } },
        { { 0.16f, 0.0f }, { 0.34f, 0.16f }, { 0.70f, 0.37f }, { 1.0f, 0.505f }, { 0.70f, 0.64f }, { 0.34f, 0.85f }, { 0.16f, 1.0f } },
        { { 0.20f, 0.0f }, { 0.70f, 0.05f }, { 1.0f, 0.20f }, { 0.90f, 0.38f }, { 0.48f, 0.53f }, { 0.46f, 0.60f }, { 0.66f, 0.74f }, { 0.56f, 0.88f }, { 0.20f, 1.0f } }
    }};
    std::vector<Axis2D> Controls {};
    for (const Axis2D& Point : Forms[Form]) Controls.push_back({ Point.X * R, (Point.Y - 0.5f) * H });
    const std::vector<Axis2D> Profile = SampleSpline(Controls, 34u);
    const Axis3D Silk = std::array<Axis3D, 5> { Axis3D { 0.74f, 0.045f, 0.022f }, Axis3D { 0.80f, 0.38f, 0.040f }, Axis3D { 0.022f, 0.11f, 0.56f }, Axis3D { 0.12f, 0.38f, 0.065f }, Axis3D { 0.66f, 0.040f, 0.20f } }[Dye];
    // 📝 Silk is glued rib to rib, so it pulls inward between them like an umbrella
    AdmitRevolvedSkin(Work, Profile, Ribs, R * 0.055f, { Silk, FinishCategory::SilkCloth, 0.0f });
    AdmitRibs(Work, Profile, Ribs, 0.0022f, 0.0036f, SplitBamboo);
    Work.Accent = GoldLeaf;
    for (const float Direction : { -1.0f, 1.0f })
    {
        const Axis2D End = Direction < 0.0f ? Profile.front() : Profile.back();
        const float  Boss = End.X + 0.0022f;
        std::array<Axis2D, 8> Turned { Axis2D { Boss * 0.92f, -0.010f * Direction }, { Boss, -0.006f * Direction }, { Boss, 0.004f * Direction }, { Boss * 0.72f, 0.009f * Direction }, { Boss * 0.56f, 0.017f * Direction }, { Boss * 0.64f, 0.025f * Direction }, { Boss * 0.40f, 0.034f * Direction }, { Boss * 0.20f, 0.040f * Direction } };
        if (Direction < 0.0f) std::reverse(Turned.begin(), Turned.end()); // 📝 Profiles always run upward
        AdmitTurning(Work, "Slotted boss", { 0.0f, 0.0f, End.Y }, Turned, BlackLacquer, StockCategory::TurnedTimber);
        AdmitHoop(Work, Boss, End.Y - 0.002f * Direction, 0.0013f, GoldLeaf);
    }
    AdmitTurning(Work, "Centre rod", { 0.0f, 0.0f, 0.0f }, std::array<Axis2D, 3> { Axis2D { 0.0030f, H * 0.30f }, { 0.0030f, H * 0.40f }, { 0.0030f, H * 0.5f + 0.008f } }, SplitBamboo, StockCategory::BambooStrip, { 10u, 0u, 0.0f });
    AdmitBodyLight(Bench, -H * 0.5f + 0.0092f, 0.055f, R, 1.0f);
    AdmitCentreTassel(Work, -H * 0.5f - 0.038f, 0.017f, 0.20f, Silk * 0.62f, 0.026f);
    Bench.Suspend(AdmitFinial(Work, H * 0.5f + 0.037f, 0.0095f, FinialCategory::Gourd), 0.0032f);
    Work.Assembly.Traits = { std::array<const char*, 4> { "Garlic form", "Lotus form", "Spindle form", "Gourd form" }[Form], std::array<const char*, 5> { "Vermilion silk", "Turmeric silk", "Indigo silk", "Young-rice silk", "Lotus-pink silk" }[Dye], std::to_string(Ribs) + " folding ribs" };
}

void ConstructBowPaper(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float R = Random.NextBetween(0.112f, 0.128f), H = Random.NextBetween(0.33f, 0.40f), Pitch = Random.NextBetween(0.0088f, 0.0108f), Shoulder = std::array<float, 3> { 6.0f, 9.0f, 14.0f }[Random.NextBits() % 3u], Hand = Random.NextChance(0.5f) ? 1.0f : -1.0f;
    const uint32_t Turns = static_cast<uint32_t>(std::lround(H / Pitch));
    std::vector<Axis2D> Profile {};
    for (uint32_t Step = 0u; Step <= Turns * 2u; ++Step)
    {
        const float t = static_cast<float>(Step) / static_cast<float>(Turns * 2u);
        Profile.push_back({ R * (1.0f - 0.27f * std::pow(std::fabs(t * 2.0f - 1.0f), Shoulder)) - (Step % 2u == 1u ? 0.0014f : 0.0f), H * (t - 0.5f) }); // 📝 Paper sinks between the turns
    }
    AdmitRevolvedSkin(Work, Profile, 0u, 0.0f, WhitePaper);
    AdmitHelix(Work, Profile, static_cast<float>(Turns), 0.0f, 1.0f, 0.0011f, 0.0012f, SplitBamboo);
    const float End = Profile.front().X, Low = -H * 0.5f, High = H * 0.5f;
    for (const float Height : { Low, High }) { AdmitRim(Work, End - 0.006f, Height, 0.020f, 0.020f, BlackLacquer); AdmitHoop(Work, End + 0.0045f, Height, 0.0013f, GoldLeaf); }
    // A sprung bow holds the folding body open
    const float Reach = R + 0.034f;
    const std::array<Axis3D, 7> Bow { Axis3D { 0.0f, 0.0f, Low - 0.030f }, { Hand * R * 0.72f, 0.0f, Low - 0.028f }, { Hand * Reach * 0.98f, 0.0f, Low + 0.012f }, { Hand * Reach * 1.04f, 0.0f, 0.0f }, { Hand * Reach * 0.98f, 0.0f, High - 0.012f }, { Hand * R * 0.72f, 0.0f, High + 0.028f }, { 0.0f, 0.0f, High + 0.030f } };
    Work.Assembly.AdmitShaped("Sprung bow", StockCategory::BambooStrip, LoadDuty::Upright, WorldDirections, Work.Group, { { 0.22f, 0.11f, 0.035f }, FinishCategory::BambooStrip, 0.1f }, [&](BuildingSurface& Surface)
    {
        SweepDirective Directive {};
        Directive.Upright = { 0.0f, 1.0f, 0.0f };
        AuthorSweep(Surface, SampleSpline(Bow, 46u), FormulateRectangleSection(0.0055f, 0.0110f, 0.0012f), Directive);
    });
    AdmitTurning(Work, "Lower pin", { 0.0f, 0.0f, Low }, std::array<Axis2D, 4> { Axis2D { 0.0050f, -0.036f }, { 0.0070f, -0.030f }, { 0.0070f, -0.014f }, { 0.0110f, -0.006f } }, Iron, StockCategory::CastMetal, { 16u, 0u, 0.0f });
    AdmitTurning(Work, "Upper pin", { 0.0f, 0.0f, High }, std::array<Axis2D, 4> { Axis2D { 0.0110f, 0.006f }, { 0.0070f, 0.014f }, { 0.0070f, 0.034f }, { 0.0045f, 0.040f } }, Iron, StockCategory::CastMetal, { 16u, 0u, 0.0f });
    // 📝 The bow is heavier than nothing: a lead washer on the far side keeps the lantern upright
    AdmitTurning(Work, "Balance washer", { -Hand * (End - 0.018f), 0.0f, High + 0.009f }, std::array<Axis2D, 4> { Axis2D { 0.0105f, 0.0f }, { 0.0112f, 0.002f }, { 0.0112f, 0.0070f }, { 0.0100f, 0.0090f } }, Iron, StockCategory::CastMetal, { 18u, 0u, 0.0f });
    AdmitBodyLight(Bench, Low + 0.0095f, 0.085f, R, 1.0f);
    AdmitTassel(Work, { 0.0f, 0.0f, Low - 0.0345f }, { 0.030f, 0.0f, 0.0115f, 0.105f, 36u, false, CrimsonThread });
    Bench.Suspend(AdmitFinial(Work, High + 0.037f, 0.0085f, FinialCategory::LotusBud), 0.0030f);
    Work.Assembly.Traits = { "Folding helix of " + std::to_string(Turns) + " turns", "Sprung bow" };
}

void ConstructGifuPaper(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t Form = Random.NextBits() % 3u, Turns = 40u + Random.NextBits() % 12u;
    const float    H = Random.NextBetween(0.38f, 0.45f), B = Form == 2u ? 0.14f : Random.NextBetween(0.15f, 0.17f), Rim = B * 0.5f, Low = -H * 0.5f, High = H * 0.5f;
    const std::array<std::vector<Axis2D>, 3> Forms {{
        { { Rim, 0.0f }, { B * 0.80f, 0.13f }, { B, 0.45f }, { B * 0.98f, 0.70f }, { B * 0.76f, 0.92f }, { Rim, 1.0f } },
        { { Rim * 0.9f, 0.0f }, { B * 0.66f, 0.12f }, { B * 0.90f, 0.38f }, { B, 0.66f }, { B * 0.80f, 0.90f }, { Rim, 1.0f } },
        { { Rim, 0.0f }, { B * 0.84f, 0.10f }, { B * 0.98f, 0.26f }, { B * 0.74f, 0.50f }, { B * 0.95f, 0.74f }, { B * 0.80f, 0.91f }, { Rim, 1.0f } }
    }};
    std::vector<Axis2D> Controls {};
    for (const Axis2D& Point : Forms[Form]) Controls.push_back({ Point.X, Low + Point.Y * H });
    const std::vector<Axis2D> Line = SampleSpline(Controls, 60u);
    std::vector<Axis2D>       Profile {};
    for (uint32_t Step = 0u; Step <= Turns * 2u; ++Step)
    {
        Axis2D Point = ReadProfile(Line, static_cast<float>(Step) / static_cast<float>(Turns * 2u));
        if (Step % 2u == 1u) Point.X -= 0.0011f;
        Profile.push_back(Point);
    }
    const uint32_t FirstSkin = static_cast<uint32_t>(Work.Assembly.Components.size());
    AdmitRevolvedSkin(Work, Profile, 0u, 0.0f, WhitePaper);
    // Autumn grasses, brushed round the belly
    Work.Assembly.DecorateShaped(FirstSkin, { { 0.022f, 0.055f, 0.026f }, FinishCategory::InkStroke, 0.0f }, [&](BuildingSurface& Surface)
    {
        for (int Stem = 0; Stem < 22; ++Stem)
        {
            const float Foot = Random.NextUnit() * τ, Lean = Random.NextSigned() * 0.55f, Rise = Random.NextBetween(0.35f, 0.72f), Start = 0.10f;
            std::vector<Axis3D> Path {};
            for (int Step = 0; Step <= 9; ++Step)
            {
                const float  t = static_cast<float>(Step) / 9.0f, θ = Foot + Lean * t * t;
                const Axis2D Point = ReadProfile(Line, Start + Rise * t * (1.0f - 0.12f * t));
                Path.push_back({ (Point.X + 0.0006f) * std::cos(θ), (Point.X + 0.0006f) * std::sin(θ), Point.Y });
            }
            AuthorTube(Surface, Path, 0.0019f, 5u, 0.25f);
        }
    });
    AdmitHelix(Work, Profile, static_cast<float>(Turns), 0.0f, 1.0f, 0.0010f, 0.0008f, SplitBamboo);
    AdmitTurning(Work, "Lacquer foot", { 0.0f, 0.0f, Low }, std::array<Axis2D, 6> { Axis2D { Profile.front().X * 0.82f, -0.030f }, { Profile.front().X * 0.90f, -0.026f }, { Profile.front().X * 1.03f, -0.008f }, { Profile.front().X * 1.06f, -0.002f }, { Profile.front().X * 1.06f, 0.004f }, { Profile.front().X * 0.96f, 0.007f } }, BlackLacquer, StockCategory::TurnedTimber, { 52u, 0u, 0.0f });
    AdmitRim(Work, Rim - 0.004f, High, 0.017f, 0.013f, BlackLacquer);
    AdmitHoop(Work, Rim + 0.0048f, High, 0.0013f, GoldLeaf);
    AdmitBail(Work, Rim, High + 0.004f, 0.120f, 0.0034f, 2u, BlackLacquer);
    AdmitBodyLight(Bench, Low + 0.0068f, 0.090f, B, 1.0f);
    AdmitCentreTassel(Work, Low - 0.028f, 0.018f, 0.20f, std::array<Axis3D, 3> { CrimsonThread, JadeThread, IndigoThread }[Random.NextBits() % 3u], 0.028f);
    Bench.Suspend(AdmitFinial(Work, High + 0.118f, 0.0090f, FinialCategory::LotusBud), 0.0028f, 0.16f);
    Work.Assembly.Traits = { std::array<const char*, 3> { "Jujube form", "Inverted egg", "Waisted form" }[Form], "One helix of " + std::to_string(Turns) + " turns" };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     COUPLED AND FIXED
//------------------------------------------------------------------------------------------------------------------------

void ConstructLanternString(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const uint32_t Count = Random.NextChance(0.5f) ? 3u : 4u;
    std::array<uint32_t, 5> Order { 0u, 1u, 2u, 3u, 4u }; // 📝 0 drum, 1 water chestnut, 2 hexagon, 3 winter melon, 4 plum flower
    for (size_t Index = 4u; Index > 0u; --Index) std::swap(Order[Index], Order[Random.NextBits() % (Index + 1u)]);
    Work.Timber = Rosewood;
    const Axis3D Thread = Random.NextChance(0.6f) ? CrimsonThread : AmberThread;
    static constexpr std::array<const char*, 5> Names { "drum", "water chestnut", "hexagon", "winter melon", "plum flower" };
    static constexpr std::array<float, 5>       Heights { 0.13f, 0.19f, 0.17f, 0.235f, 0.15f };
    float       Level = 0.0f; // [m] - Upper eye of the unit being hung
    std::string Listing {};
    for (uint32_t Unit = 0u; Unit < Count; ++Unit)
    {
        const uint32_t Form = Order[Unit];
        const float    R = (Form == 3u ? 0.100f : 0.125f) * Blend(1.06f, 0.88f, static_cast<float>(Unit) / static_cast<float>(Count - 1u)), H = Heights[Form], Middle = Level - H * 0.5f - 0.0385f, Rim = R * std::array<float, 5> { 0.88f, 0.30f, 0.80f, 0.60f, 0.80f }[Form];
        const StockAppearance Skin = Unit % 2u == 0u ? ScarletSilk : PaintedSilk;
        const uint32_t        Enclosing = Work.Assembly.QueryActiveVolume();
        Work.Assembly.OpenVolume({ { 0.0f, 0.0f, Middle }, 0 }, {});
        const float Low = -H * 0.5f, High = H * 0.5f;
        AdmitTurning(Work, "Seat disc", { 0.0f, 0.0f, Low }, std::array<Axis2D, 4> { Axis2D { Rim * 0.98f, -0.011f }, { Rim * 1.04f, -0.007f }, { Rim * 1.04f, 0.003f }, { Rim * 0.98f, 0.004f } }, Rosewood, StockCategory::TurnedTimber);
        AdmitRim(Work, Rim * 0.86f, High + 0.003f, Rim * 0.36f, 0.014f, Rosewood);
        if (Form == 2u || Form == 4u)
        {
            const PlanFigure Plan = Form == 2u ? PlanFigure::FormulatePolygon(6u, R, π / 6.0f) : PlanFigure::FormulateLobed(5u, R, 0.17f);
            PrismSpecification Body {};
            Body.Low = Low; Body.High = High; Body.PostBreadth = 0.0098f; Body.PostFoot = 0.006f; Body.FootBand = 0.0f; Body.HeadBand = 0.0f; Body.CarvingEnabled = false; Body.FieldSkin = Skin; Body.FieldLatticed = Form == 2u; Body.FieldLattice = std::array<LatticeCategory, 3> { LatticeCategory::CrackedIce, LatticeCategory::LanternLight, LatticeCategory::SteppedBrocade }[Random.NextBits() % 3u];
            AdmitPrismBody(Work, Plan, Body);
            AdmitSpokes(Work, Plan, Rim * 0.6f, 0.0f, High, 0.007f, 0.007f);
        }
        else
        {
            std::vector<Axis2D> Profile {};
            for (int Step = 0; Step <= 20; ++Step)
            {
                const float t = static_cast<float>(Step) / 20.0f;
                const float Reach = Form == 0u ? R * (0.90f + 0.12f * std::sin(π * t)) : (Form == 1u ? Blend(R * 1.12f, Rim, std::fabs(t * 2.0f - 1.0f)) : Blend(Rim, R, std::max(0.0f, std::pow(std::sin(π * (0.02f + 0.96f * t)), 0.6f) - 0.19f) / 0.81f));
                Profile.push_back({ Reach, Blend(Low, High, t) });
            }
            const uint32_t Ribs = Form == 0u ? 10u : (Form == 1u ? 12u : 14u);
            AdmitRevolvedSkin(Work, Profile, Ribs, Form == 3u ? -0.0045f : (Form == 1u ? 0.0070f : 0.0f), Skin);
            AdmitRibs(Work, Profile, Ribs, Form == 3u ? 0.0004f : 0.0024f, 0.0038f, Form == 3u ? GoldLeaf : SplitBamboo);
            if (Form == 0u) for (const float t : { 0.1f, 0.9f }) AdmitHoop(Work, ReadProfile(Profile, t).X + 0.0018f, Blend(Low, High, t), 0.0040f, Rosewood);
            if (Form == 1u) AdmitHoop(Work, R * 1.12f - 0.0034f, 0.0f, 0.0024f, SplitBamboo);
        }
        LightStation Light = AdmitCandle(Work, { 0.0f, 0.0f, Low + 0.0038f }, std::min(0.045f, H * 0.26f), 0.0075f);
        Light.Position.Z  += Middle;
        Bench.AppendLight(Light, R, 0.7f);
        AdmitBail(Work, Rim * 0.86f, High + 0.009f, 0.020f, 0.0021f, 4u, GoldLeaf);
        AdmitTurning(Work, "Eye collar", { 0.0f, 0.0f, High + 0.027f }, std::array<Axis2D, 4> { Axis2D { 0.0050f, 0.0f }, { 0.0066f, 0.0015f }, { 0.0060f, 0.0045f }, { 0.0025f, 0.0060f } }, GoldLeaf, StockCategory::CastMetal, { 16u, 0u, 0.0f });
        Work.Assembly.AdmitShaped("Coupling eye", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { AuthorHoop(Surface, { 0.0f, 0.0f, High + 0.0362f }, { 0, 1, 0 }, 0.0042f, 0.0013f, 16u); });
        AdmitTurning(Work, "Lower eye", { 0.0f, 0.0f, Low - 0.011f }, std::array<Axis2D, 4> { Axis2D { 0.0020f, -0.0125f }, { 0.0040f, -0.0090f }, { 0.0110f, 0.0f }, { 0.0110f, 0.0005f } }, GoldLeaf, StockCategory::CastMetal, { 18u, 0u, 0.0f });
        Work.Assembly.ReopenVolume(Enclosing);
        Listing += (Unit == 0u ? "" : ", ") + std::string(Names[Form]);
        const float Foot = Middle + Low - 0.0225f;
        if (Unit + 1u == Count) AdmitTassel(Work, { 0.0f, 0.0f, Foot }, { 0.070f, 0.036f, 0.0240f, 0.24f, 84u, true, Thread });
        else                    AdmitCord(Work, { 0.0f, 0.0f, Foot + 0.002f }, { 0.0f, 0.0f, Foot - 0.050f - 0.0036f }, 0.0032f, Thread);
        Level = Foot - 0.050f;
    }
    Bench.Suspend(0.0032f, 0.0034f);
    Work.Assembly.Traits = { std::to_string(Count) + " coupled lanterns", Listing };
}

void ConstructDragonBracket(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float Reach = Random.NextBetween(0.50f, 0.58f), Arch = Random.NextBetween(0.10f, 0.17f), Head = Random.NextBetween(0.115f, 0.13f), Foot = Head * Random.NextBetween(0.64f, 0.78f), H = Random.NextBetween(0.27f, 0.33f);
    Bench.Settle(SupportCategory::Wall);
    Work.Timber = Rosewood;
    // Cloud-headed backboard, dowelled to the wall
    const std::vector<Axis2D> Half = SampleSpline(std::array<Axis2D, 9> { Axis2D { 0.055f, -0.37f }, { 0.085f, -0.30f }, { 0.100f, -0.20f }, { 0.066f, -0.10f }, { 0.090f, 0.05f }, { 0.070f, 0.15f }, { 0.120f, 0.22f }, { 0.080f, 0.29f }, { 0.030f, 0.35f } }, 44u);
    std::vector<Axis2D> Outline(Half.begin(), Half.end());
    Outline.push_back({ 0.0f, 0.372f });
    for (size_t Index = Half.size(); Index-- > 0u;) Outline.push_back({ -Half[Index].X, Half[Index].Y });
    Work.Assembly.AdmitShaped("Backboard", StockCategory::CarvedTimber, LoadDuty::Upright, WorldDirections, Work.Group, Rosewood, [&](BuildingSurface& Surface) { AuthorCutBoard(Surface, Outline, [&](Axis2D Point, float Side) { return Axis3D { Point.X, Side > 0.0f ? -0.030f : 0.0f, Point.Y }; }); });
    std::vector<Axis3D> Bead {};
    for (const Axis2D& Point : Outline) Bead.push_back({ Point.X * 0.86f, -0.0305f, Point.Y * 0.94f });
    Work.Assembly.AdmitShaped("Gilt bead", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { AuthorTube(Surface, Bead, 0.0028f, 6u); });

    // Scaled dragon: the tail coils on the board, the neck arches out over the gate
    std::vector<Axis3D> Controls {};
    for (const Axis2D& Point : { Axis2D { 0.024f, -0.27f }, Axis2D { 0.055f, -0.22f }, Axis2D { 0.060f, -0.12f }, Axis2D { 0.035f, -0.04f }, Axis2D { 0.090f, 0.06f }, Axis2D { 0.20f, 0.10f + Arch * 0.4f }, Axis2D { Reach * 0.62f, 0.10f + Arch }, Axis2D { Reach * 0.88f, 0.08f + Arch }, Axis2D { Reach, 0.05f + Arch * 0.9f } }) Controls.push_back({ 0.0f, -Point.X, Point.Y });
    const std::vector<Axis3D> Body = SampleSpline(Controls, 120u);
    Axis3D Mouth {};
    const uint32_t Dragon = Work.Assembly.AdmitShaped("Dragon body", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface)
    {
        const auto Along = [&](size_t Index) { return NormalizeAxis(Body[std::min(Body.size() - 1u, Index + 1u)] - Body[Index == 0u ? 0u : Index - 1u]); };
        const auto Thickness = [](float t) { return Blend(0.012f, 0.030f, std::min(1.0f, t * 2.4f)) * Blend(1.0f, 0.86f, Saturate(t * 3.0f - 2.0f)); };
        Surface.AppendPatch(24u, 120u, 0.18f, 0.9f, [&](float s, float t)
        {
            const size_t Index = static_cast<size_t>(t * 120.0f + 0.5f);
            const Axis3D T = Along(Index), Side { 1.0f, 0.0f, 0.0f }, Up = EvaluateCross(T, Side);
            const float  θ = τ * s, Row = t * 40.0f, Offset = static_cast<int>(Row) % 2 == 0 ? 0.0f : 0.5f, Turn = s * 12.0f + Offset, Cusp = std::fabs(Turn - std::floor(Turn) - 0.5f) * 2.0f;
            const float  Thick = Thickness(t) * ((Index == 0u || Index == 120u) ? 0.2f : 1.0f) + 0.0042f * (1.0f - (Row - std::floor(Row))) * (1.0f - Cusp * Cusp * 0.7f);
            return Body[Index] + Side * (std::cos(θ) * Thick * 0.86f) + Up * (std::sin(θ) * Thick);
        });
        for (size_t Index = 10u; Index + 6u < Body.size(); Index += 5u)
        {
            const Axis3D T = Along(Index);
            Axis3D       Ridge = EvaluateCross(T, { 1.0f, 0.0f, 0.0f });
            if (Index > 62u && Ridge.Z < 0.0f) Ridge = -Ridge;
            if (Index <= 62u && Ridge.Y > 0.0f) Ridge = -Ridge;
            const float Thick = Thickness(static_cast<float>(Index) / 120.0f);
            AuthorTube(Surface, SampleSpline(std::array<Axis3D, 3> { Body[Index] + Ridge * (Thick * 0.7f), Body[Index] + Ridge * (Thick * 1.4f) - T * (Thick * 0.2f), Body[Index] + Ridge * (Thick * 1.8f) - T * (Thick * 0.7f) }, 6u), Thick * 0.24f, 6u, 0.25f);
        }
        Mouth = AuthorSculpture(Surface, RetrieveDragonHead(), Body.back(), { 0.0f, -1.0f, -0.10f }, { 0.0f, 0.0f, 1.0f }, 0.17f);
    });
    (void)Dragon;
    for (const std::vector<Axis2D>& Curl : { std::vector<Axis2D> { { 0.026f, -0.17f }, { 0.12f, -0.13f }, { 0.18f, -0.03f }, { 0.27f, 0.02f + Arch * 0.3f }, { Reach * 0.62f, 0.080f + Arch } }, FormulateVolute({ 0.21f, -0.075f }, 0.054f, 0.010f, 2.2f, -1.4f, 22u), FormulateVolute({ 0.105f, -0.090f }, 0.046f, 0.008f, -1.1f, 1.3f, 22u) })
    {
        std::vector<Axis3D> Path {};
        for (const Axis2D& Point : Curl.size() < 8u ? SampleSpline(Curl, 26u) : Curl) Path.push_back({ 0.0f, -Point.X, Point.Y });
        Work.Assembly.AdmitShaped("Cloud brace", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Rosewood, [&](BuildingSurface& Surface) { AuthorTube(Surface, Path, 0.0100f, 8u, 0.7f); });
    }
    const Axis3D Ring = Mouth - Axis3D { 0.0f, 0.0f, 0.009f };
    Work.Assembly.AdmitShaped("Pendant ring", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Iron, [&](BuildingSurface& Surface) { AuthorHoop(Surface, Ring, { 1, 0, 0 }, 0.0125f, 0.0026f, 20u); });

    // Lantern shaped like a grain measure: broad at the head, narrow at the foot
    const Axis3D Eye = Ring - Axis3D { 0.0f, 0.0f, 0.0125f + 0.090f };
    AdmitCord(Work, Ring - Axis3D { 0, 0, 0.0105f }, Eye - Axis3D { 0, 0, 0.0050f }, 0.0032f, CrimsonThread);
    const float    High = H * 0.5f, Low = -H * 0.5f, Crown = High + 0.0985f, Top = Crown + 0.0152f * 2.04f + 0.0152f * 0.87f;
    const uint32_t Enclosing = Work.Assembly.QueryActiveVolume();
    const Axis3D   Seat = Eye - Axis3D { 0.0f, 0.0f, Top };
    Work.Assembly.OpenVolume({ Seat, 0 }, {});
    Work.Timber = RedLacquer;
    const PlanFigure Plan = PlanFigure::FormulateRectangle(Foot * 2.0f, Foot * 2.0f), Mouthed = PlanFigure::FormulateRectangle(Head * 2.0f, Head * 2.0f);
    PrismSpecification Shape {};
    Shape.Low = Low; Shape.High = High; Shape.UpperOffset = Head - Foot; Shape.PostBreadth = 0.0145f; Shape.PostFoot = 0.012f; Shape.FootBand = 0.0f; Shape.HeadBand = 0.0f; Shape.PostHead = 0.030f; Shape.Motifs = { MotifCategory::WinterPlum, MotifCategory::Bamboo }; Shape.CarvingEnabled = false;
    AdmitPrismBody(Work, Plan, Shape);
    AdmitAprons(Work, Plan, 0.0f, Low - 0.005f, 0.026f, 0.006f);
    AdmitSpandrels(Work, Mouthed, 0.002f, High - 0.006f, 0.038f, 0.0145f);
    AdmitRails(Work, Mouthed, 0.024f, High + 0.024f, 0.0115f, 0.013f);
    AdmitSpokes(Work, Mouthed, 0.0f, 0.026f, High + 0.024f, 0.0085f, 0.0095f);
    EavesSpecification Eaves {};
    Eaves.EavesOffset = Head * 0.42f; Eaves.CrownOffset = -Head + 0.012f; Eaves.EavesHeight = High + 0.037f; Eaves.CrownHeight = High + 0.100f; Eaves.CornerLift = 0.026f; Eaves.TileCount = 9u; Eaves.BoardThickness = 0.0048f;
    const EavesOutline Outer = AdmitEaves(Work, Mouthed, Eaves);
    (void)Outer;
    (void)AdmitFinial(Work, Crown, 0.0152f, FinialCategory::Gourd);
    for (const uint32_t Corner : Mouthed.ListPostCorners()) AdmitTassel(Work, Mouthed.LocateCorner(Corner, 0.026f, High + 0.0185f), { 0.075f, 0.022f, 0.0130f, 0.15f, 44u, false, CrimsonThread });
    LightStation Light = AdmitCandle(Work, { 0.0f, 0.0f, Low + 0.0012f }, 0.075f, 0.0110f);
    Light.Position     = Light.Position + Seat;
    Bench.AppendLight(Light, Head * 1.42f, 1.1f);
    AdmitCentreTassel(Work, Low - 0.0095f, 0.021f, 0.20f, CrimsonThread, 0.032f);
    Work.Assembly.ReopenVolume(Enclosing);
    Work.Assembly.Traits = { "Reaches " + std::to_string(static_cast<int>(Reach * 1000.0f)) + " mm from the wall", "Scaled dragon bracket" };
}

void ConstructWallOriel(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float    R = Random.NextBetween(0.17f, 0.19f), H = Random.NextBetween(0.34f, 0.42f), Low = -H * 0.5f, High = H * 0.5f, Board = 0.034f;
    const uint32_t Steps = Random.NextChance(0.5f) ? 3u : 4u;
    const LatticeCategory Lattice = std::array<LatticeCategory, 4> { LatticeCategory::SteppedBrocade, LatticeCategory::CrackedIce, LatticeCategory::LanternLight, LatticeCategory::WaterChestnut }[Random.NextBits() % 4u];
    Bench.Settle(SupportCategory::Wall);
    Work.Timber = Rosewood;
    const std::vector<Axis2D> Half = SampleSpline(std::array<Axis2D, 10> { Axis2D { R * 0.30f, Low - 0.275f }, { R * 0.80f, Low - 0.230f }, { R * 1.12f, Low - 0.190f }, { R * 1.16f, Low - 0.05f }, { R * 1.16f, High + 0.03f }, { R * 1.22f, High + 0.10f }, { R * 0.98f, High + 0.16f }, { R * 0.66f, High + 0.140f }, { R * 0.50f, High + 0.195f }, { R * 0.16f, High + 0.225f } }, 60u);
    std::vector<Axis2D> Outline { { 0.0f, Low - 0.32f } };
    Outline.insert(Outline.end(), Half.begin(), Half.end());
    Outline.push_back({ 0.0f, High + 0.250f });
    for (size_t Index = Half.size(); Index-- > 0u;) Outline.push_back({ -Half[Index].X, Half[Index].Y });
    Work.Assembly.AdmitShaped("Backboard", StockCategory::CarvedTimber, LoadDuty::Upright, WorldDirections, Work.Group, Rosewood, [&](BuildingSurface& Surface) { AuthorCutBoard(Surface, Outline, [&](Axis2D Point, float Side) { return Axis3D { Point.X, Side > 0.0f ? -Board : 0.0f, Point.Y }; }); });
    std::vector<Axis3D> Bead {};
    for (size_t Index = 16u; Index < Outline.size() - 16u; ++Index) Bead.push_back({ Outline[Index].X * 0.93f, -Board - 0.0004f, Outline[Index].Y - 0.012f });
    Work.Assembly.AdmitShaped("Gilt bead", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, GoldLeaf, [&](BuildingSurface& Surface) { AuthorTube(Surface, Bead, 0.0026f, 6u); });

    // Half an octagon on the wall: corners 0 to 4 stand free, the closing side lies on the board
    const auto HalfOctagon = [&](float Radius)
    {
        std::vector<Axis2D> Corners {};
        for (int Corner = 0; Corner <= 4; ++Corner) Corners.push_back({ -Radius * std::cos(π * static_cast<float>(Corner) / 4.0f), -Board - Radius * std::sin(π * static_cast<float>(Corner) / 4.0f) });
        return PlanFigure::FormulateOutline(Corners);
    };
    const PlanFigure Plan = HalfOctagon(R);
    const float      Band = 0.070f;
    AdmitPosts(Work, Plan, 0.0f, Low - 0.012f, High + 0.030f, 0.0155f);
    for (const float Height : { Low, Low + Band, High - 0.045f, High }) AdmitRails(Work, Plan, 0.0f, Height, 0.0125f, 0.0145f, true, Height == Low || Height == High);
    AdmitBoard(Work, Plan, 0.004f, Low - 0.020f, 0.014f);
    AdmitBoard(Work, Plan, 0.004f, High + 0.006f, 0.010f);
    const std::array<MotifCategory, 4> Motifs { MotifCategory::Bamboo, MotifCategory::WinterPlum, MotifCategory::Mountains, MotifCategory::Bamboo };
    for (uint32_t Side = 0u; Side < 4u; ++Side)
    {
        const float Breadth = Plan.MeasureSide(Side) - 0.0095f;
        AdmitPane(Work, Plan.SeatSide(Side, -0.0045f, (Low + Band + High - 0.045f) * 0.5f), Breadth, Breadth, H - Band - 0.045f, 0.004f, PaintedSilk, Motifs[Side]);
        AdmitPane(Work, Plan.SeatSide(Side, -0.0045f, Low + Band * 0.5f), Breadth, Breadth, Band, 0.002f, EmberSilk);
        AdmitPane(Work, Plan.SeatSide(Side, -0.0045f, High - 0.0225f), Breadth, Breadth, 0.045f, 0.001f, EmberSilk);
        AdmitLattice(Work, Plan.SeatSide(Side, 0.0f, Low + Band * 0.5f), Breadth, Band - 0.011f, Lattice, 0.0034f, 0.0070f);
        AdmitLattice(Work, Plan.SeatSide(Side, 0.0f, High - 0.0225f), Breadth, 0.034f, LatticeCategory::MeanderFret, 0.0030f, 0.0065f);
    }
    // Stepped corbel, then a tiled half roof
    for (uint32_t Step = 0u; Step < Steps; ++Step)
    {
        const float Course = 0.155f / static_cast<float>(Steps), Upper = Low - 0.018f - Course * static_cast<float>(Step);
        Work.Assembly.AdmitShaped("Corbel course", StockCategory::CarvedTimber, LoadDuty::Span, WorldDirections, Work.Group, Rosewood, [&](BuildingSurface& Surface) { AuthorCourse(Surface, HalfOctagon(R * (0.86f - 0.62f * static_cast<float>(Step) / static_cast<float>(Steps))), std::array<Axis2D, 4> { Axis2D { -R * 0.080f, Upper - Course - 0.002f }, { -R * 0.015f, Upper - Course * 0.45f }, { 0.0f, Upper - Course * 0.40f }, { 0.0f, Upper } }); });
    }
    const Axis3D Boss { 0.0f, -Board - R * 0.15f, Low - 0.170f };
    AdmitTurning(Work, "Corbel boss", Boss, std::array<Axis2D, 7> { Axis2D { 0.004f, -0.045f }, { 0.012f, -0.036f }, { 0.016f, -0.024f }, { 0.008f, -0.014f }, { 0.022f, -0.004f }, { 0.024f, 0.006f }, { 0.018f, 0.010f } }, GoldLeaf, StockCategory::CastMetal, { 26u, 0u, 0.0f });
    EavesSpecification Eaves {};
    Eaves.EavesOffset = R * 0.42f; Eaves.CrownOffset = -R * 0.36f; Eaves.EavesHeight = High + 0.024f; Eaves.CrownHeight = High + 0.105f; Eaves.CornerLift = 0.022f; Eaves.TileCount = 7u; Eaves.BoardThickness = 0.0050f; Eaves.SideCount = 4u; Eaves.CornerFlare = 0.05f;
    const EavesOutline Tips = AdmitEaves(Work, Plan, Eaves);
    AdmitTurning(Work, "Roof boss", { 0.0f, -Board - R * 0.30f, High + 0.020f }, std::array<Axis2D, 6> { Axis2D { R * 0.40f, 0.0f }, { R * 0.42f, 0.050f }, { R * 0.36f, 0.082f }, { R * 0.22f, 0.100f }, { R * 0.10f, 0.112f }, { R * 0.04f, 0.126f } }, GreyTile, StockCategory::RoofTile);
    for (const size_t Corner : { size_t { 1u }, size_t { 2u }, size_t { 3u } }) AdmitTassel(Work, Tips.CornerTips[Corner], { 0.085f, 0.024f, 0.0135f, 0.18f, 48u, true, AmberThread });
    AdmitTassel(Work, Boss - Axis3D { 0.0f, 0.0f, 0.0440f }, { 0.045f, 0.030f, 0.0200f, 0.19f, 70u, false, AmberThread });
    Bench.AppendLight(AdmitCandle(Work, { 0.0f, -Board - R * 0.42f, Low - 0.0068f }, 0.100f, 0.0120f), R * 1.22f, 1.3f);
    Work.Assembly.Traits = { "Half octagon in plan", std::string("Lower lattice: ") + DescribeLattice(Lattice), std::to_string(Steps) + " corbel courses" };
}

void ConstructHangingBronze(LanternBench& Bench)
{
    ConstructionRandom& Random = Bench.Chance();
    JoineryBench&       Work   = Bench.Joinery;
    const float R = Random.NextBetween(0.118f, 0.132f), H = Random.NextBetween(0.15f, 0.185f), Low = -H * 0.5f, High = H * 0.5f;
    const StockAppearance Metal = Random.NextChance(0.67f) ? Bronze : StockAppearance { { 0.62f, 0.36f, 0.10f }, FinishCategory::Gilding, 0.10f };
    const uint32_t Pattern = Random.NextBits() % 3u;
    Work.Timber = Metal; Work.Accent = Metal; Work.Metal = Metal;
    const PlanFigure Plan = PlanFigure::FormulatePolygon(6u, R, π / 6.0f);
    AdmitPosts(Work, Plan, 0.0f, Low - 0.004f, High + 0.004f, 0.0105f);
    for (const float Height : { Low, High }) AdmitRails(Work, Plan, 0.0f, Height, 0.0095f, 0.0110f, true);
    AdmitBoard(Work, Plan, -0.001f, Low - 0.0075f, 0.0060f);
    for (uint32_t Side = 0u; Side < 6u; ++Side)
    {
        // Pierced leaf: rings, crossed blossoms or drifting clouds, cast in one piece with its border
        const PlaneSeat Seat = Plan.SeatSide(Side, -0.0006f, 0.0f);
        const float     W = Plan.MeasureSide(Side) - 0.008f, L = H - 0.008f, X = W * 0.5f, Y = L * 0.5f;
        Work.Assembly.AdmitShaped("Pierced leaf", StockCategory::CastMetal, LoadDuty::Cladding, Seat.Directions(), Work.Group, Metal, [&](BuildingSurface& Surface)
        {
            for (const float Hand : { -1.0f, 1.0f }) { AuthorBar(Surface, Seat.Locate(Hand * (X - 0.004f), -Y), Seat.Locate(Hand * (X - 0.004f), Y), 0.0085f, 0.0026f, Seat.Outward); AuthorBar(Surface, Seat.Locate(-X, Hand * (Y - 0.004f)), Seat.Locate(X, Hand * (Y - 0.004f)), 0.0085f, 0.0026f, Seat.Outward); }
            const float Pitch = W / 3.6f;
            const int   Rows  = static_cast<int>(L / Pitch) + 1;
            for (int Row = -Rows; Row <= Rows; ++Row) for (int Column = -3; Column <= 3; ++Column)
            {
                const float CX = static_cast<float>(Column) * Pitch * 0.5f, CY = static_cast<float>(Row) * Pitch * 0.5f;
                if ((Row + Column) % 2 != 0) continue;
                if (Pattern == 0u)
                {
                    std::vector<Axis3D> Ring {};
                    for (int Step = 0; Step < 18; ++Step) Ring.push_back(Seat.Locate(std::clamp(CX + Pitch * 0.5f * std::cos(τ * static_cast<float>(Step) / 18.0f), -X, X), std::clamp(CY + Pitch * 0.5f * std::sin(τ * static_cast<float>(Step) / 18.0f), -Y, Y)));
                    if (std::fabs(CX) > X + Pitch * 0.2f || std::fabs(CY) > Y + Pitch * 0.2f) continue;
                    SweepDirective Directive {};
                    Directive.Upright = Seat.Outward; Directive.LoopCondition = true;
                    AuthorSweep(Surface, Ring, FormulateRectangleSection(0.0030f, 0.0022f, 0.0004f), Directive);
                }
                else if (std::fabs(CX) <= X && std::fabs(CY) <= Y)
                {
                    for (int Spoke = 0; Spoke < (Pattern == 1u ? 4 : 2); ++Spoke)
                    {
                        const float θ = Pattern == 1u ? π * 0.25f + π * 0.5f * static_cast<float>(Spoke) : π * static_cast<float>(Spoke) + 0.25f;
                        std::vector<Axis3D> Vein {};
                        for (int Step = 0; Step <= 6; ++Step) { const float t = static_cast<float>(Step) / 6.0f; Vein.push_back(Seat.Locate(std::clamp(CX + std::cos(θ) * Pitch * 0.72f * t, -X, X), std::clamp(CY + std::sin(θ) * Pitch * 0.72f * t + (Pattern == 2u ? Pitch * 0.12f * std::sin(t * π) : 0.0f), -Y, Y))); }
                        AuthorTube(Surface, Vein, 0.0017f, 5u, 0.8f);
                    }
                    AuthorEllipsoid(Surface, Seat.Locate(CX, CY), { 0.0040f, 0.0040f, 0.0040f }, 8u);
                }
            }
        });
    }
    // Cast roof: a smooth hip with fern curls at the corners
    EavesSpecification Eaves {};
    Eaves.EavesOffset = R * 0.52f; Eaves.CrownOffset = -Plan.MeasureApothem() + 0.013f; Eaves.EavesHeight = High + 0.0085f; Eaves.CrownHeight = High + 0.066f; Eaves.CornerLift = 0.012f; Eaves.CornerFlare = 0.05f; Eaves.TileCount = 5u; Eaves.BoardThickness = 0.0030f; Eaves.RaftersEnabled = false; Eaves.Tile = Metal; Eaves.Ridge = Metal;
    const EavesOutline Tips = AdmitEaves(Work, Plan, Eaves);
    for (const Axis3D& Tip : Tips.CornerTips)
    {
        const Axis3D Outward = NormalizeAxis({ Tip.X, Tip.Y, 0.0f });
        std::vector<Axis3D> Curl { Tip - Outward * 0.012f + Axis3D { 0, 0, 0.004f } };
        for (const Axis2D& Point : FormulateVolute({ 0.004f, 0.0185f }, 0.0145f, 0.0030f, -π * 0.5f, 1.2f, 24u)) Curl.push_back(Tip + Outward * Point.X + Axis3D { 0, 0, Point.Y });
        Work.Assembly.AdmitShaped("Fern curl", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Metal, [&](BuildingSurface& Surface) { AuthorTube(Surface, Curl, 0.0036f, 7u, 0.55f); });
    }
    for (const uint32_t Corner : Plan.ListPostCorners())
    {
        const Axis3D Start = Plan.LocateCorner(Corner, 0.0f, Low - 0.002f), Outward = NormalizeAxis({ Start.X, Start.Y, 0.0f });
        Work.Assembly.AdmitShaped("Cabriole foot", StockCategory::CastMetal, LoadDuty::Fitting, WorldDirections, Work.Group, Metal, [&](BuildingSurface& Surface) { AuthorTube(Surface, SampleSpline(std::array<Axis3D, 4> { Start, Start + Outward * 0.006f - Axis3D { 0, 0, 0.012f }, Start - Outward * 0.001f - Axis3D { 0, 0, 0.026f }, Start + Outward * 0.010f - Axis3D { 0, 0, 0.036f } }, 12u), 0.0046f, 7u, 0.7f); });
    }
    AdmitBoss(Work, Plan, 0.0f, High, High + 0.072f, 0.0150f);
    Bench.AppendLight(AdmitOilDish(Work, { 0.0f, 0.0f, Low - 0.0014f }, 0.030f), R, 1.1f);
    Bench.Suspend(AdmitFinial(Work, High + 0.070f, 0.0165f, FinialCategory::FlamingJewel), 0.0026f, 0.20f, true);
    Work.Assembly.Traits = { std::array<const char*, 3> { "Interlocking rings", "Crossed blossoms", "Drifting clouds" }[Pattern], "Fern-curl corners" };
}

} // namespace Frontier::GeometrySpace::EastAsian
