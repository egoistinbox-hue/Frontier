/*============================================================================================================================================
                                                         MARINEPORTRAITLAUNCH.CPP
============================================================================================================================================*/
// 🧩 Command line tool: portraits of single species and settings with many of them, written as .png without a GPU

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/MarineFlora/Code/WaterPortraitTracer.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::MarineFlora;
using namespace Frontier::Exhibits;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Reads "key=number" from the command line.
[[nodiscard]] float Interpret(int Count, char** Arguments, const std::string& Key, float Fallback)
{
    for (int Index = 3; Index < Count; ++Index)
    {
        const std::string Entry = Arguments[Index];
        if (Entry.rfind(Key + "=", 0u) == 0u) return std::strtof(Entry.c_str() + Key.size() + 1u, nullptr);
    }
    return Fallback;
}

struct Planting
{
    const char* Token   = "";
    uint32_t    Count   = 1u;    // [cnt] - Copies
    float       Inner   = 0.0f;  // [m]   - Nearest distance to the origin
    float       Outer   = 1.0f;  // [m]   - Farthest distance
    float       Scale   = 1.0f;  // [-]
    float       Detail  = 0.6f;  // [-]
    float       Current = 0.35f; // [m/s]
};

struct Setting
{
    const char*           Title    = "";
    ShoreZone             Zone     = ShoreZone::Subtidal;
    GroundCategory        Ground   = GroundCategory::Rock;
    float                 Span     = 3.0f;  // [m]
    float                 Reach    = 26.0f; // [m]
    float                 Relief   = 0.6f;  // [m]
    WaterView             View     {};
    float                 Exposure = 1.0f;
    float                 Shafts   = 1.0f;  // [-]   - Multiplier on the light shafts
    Axis3D                Sun      { -0.340f, -0.420f, 0.841f }; // [-] - Toward the sun
    uint32_t              Boulders = 0u;
    float                 BoulderRadius = 0.5f;
    std::vector<Planting> Plantings {};
};

[[nodiscard]] std::vector<Setting> FormulateSettings()
{
    std::vector<Setting> Settings {};
    Settings.push_back({ .Title = "kelp_cathedral", .Zone = ShoreZone::Subtidal, .Ground = GroundCategory::Rock, .Span = 3.4f, .Reach = 34.0f, .Relief = 1.1f,
        .View = { .Focus = { 0.4f, 1.5f, 2.75f }, .Outward = { 0.05f, -0.95f, -0.20f }, .Distance = 7.4f, .FieldOfView = 0.86f, .Aperture = 0.012f }, .Exposure = 1.0f, .Shafts = 1.7f, .Sun = { -0.560f, 0.360f, 0.746f }, .Boulders = 11u, .BoulderRadius = 0.62f,
        .Plantings = { { "giant_kelp", 15u, 2.2f, 13.0f, 1.0f, 0.55f, 0.4f }, { "bull_kelp", 4u, 2.0f, 9.0f, 1.0f, 0.5f, 0.4f }, { "forest_kelp", 16u, 1.4f, 9.0f, 0.8f, 0.5f, 0.35f }, { "sugar_kelp", 9u, 1.6f, 6.0f, 0.55f, 0.4f, 0.45f }, { "sea_beech", 26u, 1.0f, 5.0f, 1.8f, 0.4f, 0.3f }, { "dragons_tongue", 14u, 1.0f, 5.0f, 1.0f, 0.4f, 0.3f }, { "sea_sorrel", 8u, 1.8f, 6.0f, 0.7f, 0.4f, 0.4f }, { "southern_sea_palm", 8u, 1.8f, 7.0f, 0.8f, 0.4f, 0.4f } } });
    Settings.push_back({ .Title = "coral_lagoon", .Zone = ShoreZone::Lagoon, .Ground = GroundCategory::Sand, .Span = 0.55f, .Reach = 6.0f, .Relief = 0.10f,
        .View = { .Focus = { 0.0f, 0.10f, 0.085f }, .Outward = { 0.10f, -0.95f, 0.26f }, .Distance = 0.92f, .FieldOfView = 0.62f, .Aperture = 0.0022f }, .Exposure = 0.95f, .Boulders = 7u, .BoulderRadius = 0.075f,
        .Plantings = { { "killer_algae", 5u, 0.08f, 0.9f, 0.9f, 0.6f, 0.3f }, { "sea_grapes", 5u, 0.05f, 0.45f, 1.0f, 0.6f, 0.3f }, { "mermaids_fan", 7u, 0.06f, 0.6f, 1.0f, 0.6f, 0.2f }, { "shaving_brush", 8u, 0.05f, 0.5f, 1.0f, 0.6f, 0.2f }, { "money_plant", 7u, 0.06f, 0.6f, 1.0f, 0.6f, 0.2f }, { "peacocks_tail", 7u, 0.08f, 0.6f, 1.0f, 0.55f, 0.2f }, { "limu_kohu", 6u, 0.10f, 0.7f, 1.1f, 0.5f, 0.3f }, { "mermaids_wineglass", 5u, 0.05f, 0.35f, 1.1f, 0.6f, 0.2f }, { "sea_grape_red", 5u, 0.10f, 0.7f, 0.9f, 0.5f, 0.3f }, { "sailors_eyeball", 5u, 0.06f, 0.5f, 0.9f, 0.7f, 0.2f }, { "crown_sargassum", 5u, 0.12f, 0.8f, 0.8f, 0.5f, 0.2f }, { "cactus_algae", 7u, 0.05f, 0.5f, 1.2f, 0.6f, 0.2f }, { "turtle_grass", 7u, 0.7f, 2.4f, 1.0f, 0.5f, 0.4f } } });
    Settings.push_back({ .Title = "seagrass_meadow", .Zone = ShoreZone::Meadow, .Ground = GroundCategory::Sand, .Span = 1.5f, .Reach = 16.0f, .Relief = 0.22f,
        .View = { .Focus = { 0.0f, 0.6f, 0.36f }, .Outward = { -0.10f, -0.98f, 0.06f }, .Distance = 2.1f, .FieldOfView = 0.74f, .Aperture = 0.005f }, .Exposure = 1.0f,
        .Plantings = { { "neptune_grass", 52u, 0.3f, 6.0f, 1.0f, 0.5f, 0.55f }, { "eelgrass", 34u, 0.3f, 5.0f, 1.0f, 0.5f, 0.6f }, { "turtle_grass", 24u, 0.2f, 2.6f, 1.0f, 0.5f, 0.5f }, { "manatee_grass", 12u, 0.2f, 2.4f, 1.0f, 0.5f, 0.6f }, { "paddle_grass", 16u, 0.1f, 1.8f, 1.6f, 0.6f, 0.3f }, { "tape_seagrass", 5u, 0.8f, 4.0f, 1.0f, 0.5f, 0.6f } } });
    Settings.push_back({ .Title = "wrack_shore", .Zone = ShoreZone::Intertidal, .Ground = GroundCategory::Rock, .Span = 0.75f, .Reach = 8.0f, .Relief = 0.30f,
        .View = { .Focus = { 0.0f, 0.10f, 0.13f }, .Outward = { 0.16f, -0.94f, 0.30f }, .Distance = 1.25f, .FieldOfView = 0.64f, .Aperture = 0.003f }, .Exposure = 1.0f, .Boulders = 8u, .BoulderRadius = 0.16f,
        .Plantings = { { "bladder_wrack", 9u, 0.10f, 1.2f, 1.0f, 0.55f, 0.35f }, { "serrated_wrack", 7u, 0.15f, 1.3f, 0.8f, 0.5f, 0.35f }, { "knotted_wrack", 6u, 0.2f, 1.4f, 0.8f, 0.5f, 0.4f }, { "irish_moss", 13u, 0.06f, 0.7f, 1.2f, 0.55f, 0.2f }, { "sea_lettuce", 10u, 0.08f, 0.9f, 0.9f, 0.5f, 0.35f }, { "dulse", 9u, 0.1f, 0.9f, 0.9f, 0.5f, 0.35f }, { "coral_weed", 12u, 0.05f, 0.6f, 1.3f, 0.6f, 0.2f }, { "purple_laver", 6u, 0.1f, 0.9f, 0.9f, 0.45f, 0.35f }, { "gut_weed", 6u, 0.1f, 0.8f, 0.7f, 0.5f, 0.4f }, { "thongweed", 3u, 0.8f, 1.8f, 0.5f, 0.45f, 0.4f }, { "velvet_horn", 5u, 0.12f, 0.8f, 1.0f, 0.5f, 0.3f } } });
    return Settings;
}

int RenderSetting(const Setting& Plan, const std::string& Path, int Count, char** Arguments)
{
    WaterPortraitTracer Tracer {};
    Tracer.AppendGround(Plan.Ground, Plan.Reach, 0.02f * Plan.Reach, Plan.Relief, 17u);
    GrowthRandom Random(static_cast<uint64_t>(Interpret(Count, Arguments, "seed", 5.0f)));
    for (uint32_t Index = 0u; Index < Plan.Boulders; ++Index)
    {
        const float Azimuth = Random.NextBetween(0.15f, 0.85f) * π;
        const float Away    = Plan.Span * Random.NextBetween(0.45f, 2.6f);
        const float Radius  = Plan.BoulderRadius * Random.NextBetween(0.5f, 1.5f);
        const float X       = Away * std::cos(Azimuth);
        const float Y       = Away * std::sin(Azimuth);
        Tracer.AppendBoulder({ X, Y, Tracer.EvaluateGround(X, Y) + 0.12f * Radius }, Radius, 40u + Index * 7u);
    }
    for (const Planting& Entry : Plan.Plantings)
    {
        const MarineEntry* Species = RetrieveMarineEntry(Entry.Token);
        if (Species == nullptr) { std::printf("unknown species %s\n", Entry.Token); return EXIT_FAILURE; }
        std::vector<MarineSpecimen> Variants {};
        for (uint32_t Seed = 1u; Seed <= std::min(3u, Entry.Count); ++Seed) Variants.push_back(ConstructMarineSpecimen(*Species, { .Seed = Seed, .Detail = Entry.Detail, .Current = Entry.Current, .Wear = 0.2f }));
        for (uint32_t Copy = 0u; Copy < Entry.Count; ++Copy)
        {
            // 📝 Half turn in front of the lens; the area grows with the square of the distance
            const float Azimuth = Random.NextBetween(-0.08f, 1.08f) * π;
            const float Away    = std::sqrt(Blend(Entry.Inner * Entry.Inner, Entry.Outer * Entry.Outer, Random.NextUnit()));
            const float X       = Away * std::cos(Azimuth);
            const float Y       = Away * std::sin(Azimuth);
            Tracer.AppendSpecimen(Variants[Copy % Variants.size()], { X, Y, Tracer.EvaluateGround(X, Y) - 0.002f * Plan.Span }, Random.NextSigned() * 0.7f, Entry.Scale * Random.NextBetween(0.75f, 1.2f));
        }
    }
    Tracer.FinalizeGeometry();
    WaterPlan Picture {};
    Picture.Width      = static_cast<uint32_t>(Interpret(Count, Arguments, "width", 1600.0f));
    Picture.Height     = static_cast<uint32_t>(Interpret(Count, Arguments, "height", 900.0f));
    Picture.SampleEdge = static_cast<uint32_t>(Interpret(Count, Arguments, "samples", 6.0f));
    Picture.Span       = Plan.Span;
    Picture.Exposure   = Plan.Exposure * Interpret(Count, Arguments, "exposure", 1.0f);
    Picture.Water      = SelectWater(Plan.Zone);
    Picture.ClearPath  = 0.55f * Plan.View.Distance;
    Picture.Sun        = NormalizeAxis(Plan.Sun);
    Picture.Water.Shafts *= Plan.Shafts;
    const bool Written = WritePortableGraphic(Path, Picture.Width, Picture.Height, Tracer.Trace(Plan.View, Picture));
    std::printf("%s: %zu triangles\n", Plan.Title, Tracer.CountTriangles());
    return Written ? EXIT_SUCCESS : EXIT_FAILURE;
}

int RenderSpecimen(const MarineEntry& Species, const std::string& Path, int Count, char** Arguments)
{
    MarineSettings Settings {};
    Settings.Seed      = static_cast<uint32_t>(Interpret(Count, Arguments, "seed", 1.0f));
    Settings.Detail    = Interpret(Count, Arguments, "detail", 1.0f);
    Settings.Maturity  = Interpret(Count, Arguments, "maturity", Settings.Maturity);
    Settings.Fertility = Interpret(Count, Arguments, "fertility", Settings.Fertility);
    Settings.Current   = Interpret(Count, Arguments, "current", Settings.Current);
    Settings.Wear      = Interpret(Count, Arguments, "wear", Settings.Wear);
    const MarineSpecimen Specimen = ConstructMarineSpecimen(Species, Settings);
    const uint32_t       Selected = std::min(static_cast<uint32_t>(Interpret(Count, Arguments, "vantage", 0.0f)), static_cast<uint32_t>(Specimen.Skin.Vantages.size() - 1u));
    const Vantage        Habit    = Specimen.Skin.Vantages[0];
    const Vantage        Seen     = Specimen.Skin.Vantages[Selected];

    WaterPortraitTracer Tracer {};
    Tracer.AppendSpecimen(Specimen, {}, 0.0f, 1.0f);
    const std::size_t SpecimenVertices = Tracer.CountVertices();
    float Anchor = 0.0f;
    for (const SkinVertex& Entry : Specimen.Skin.Vertices) if (std::abs(Entry.Position.Z) < 0.03f * Habit.Extent) Anchor = std::max(Anchor, std::hypot(Entry.Position.X, Entry.Position.Y));
    const float Span = std::max(Habit.Extent, 0.02f);
    if (Species.Ground != GroundCategory::None && Interpret(Count, Arguments, "ground", 1.0f) > 0.5f)
    {
        Tracer.AppendGround(Species.Ground, 14.0f * Span, std::min(Anchor, 1.2f * Span), 0.32f * Span, 11u);
        if (Species.Ground == GroundCategory::Rock)
        {
            Tracer.AppendBoulder({ -1.55f * Span, 1.9f * Span, 0.0f }, 0.55f * Span, 5u);
            Tracer.AppendBoulder({  1.75f * Span, 2.6f * Span, 0.0f }, 0.80f * Span, 23u);
        }
    }
    Tracer.FinalizeGeometry();

    WaterPlan Picture {};
    Picture.Width      = static_cast<uint32_t>(Interpret(Count, Arguments, "width", 640.0f));
    Picture.Height     = static_cast<uint32_t>(Interpret(Count, Arguments, "height", 800.0f));
    Picture.SampleEdge = static_cast<uint32_t>(Interpret(Count, Arguments, "samples", 4.0f));
    Picture.Span       = Span;
    Picture.Exposure   = Interpret(Count, Arguments, "exposure", 1.0f);
    Picture.Water      = SelectWater(Species.Zone);
    WaterView View {};
    View.Focus       = Seen.Focus;
    View.Outward     = Seen.Outward;
    View.FieldOfView = 0.50f;
    const float Aspect = static_cast<float>(Picture.Width) / static_cast<float>(Picture.Height);
    View.Distance    = Selected == 0u ? Tracer.FitDistance(View, Aspect, SpecimenVertices) * 1.06f : Seen.Extent / std::tan(0.25f);
    Picture.ClearPath = 0.92f * View.Distance;
    View.Aperture    = View.Distance * (Selected == 0u ? 0.0022f : 0.010f);
    const bool Written = WritePortableGraphic(Path, Picture.Width, Picture.Height, Tracer.Trace(View, Picture));
    std::printf("%s: %zu triangles\n", std::string(Species.Token).c_str(), Specimen.Skin.Triangles.size() / 3u);
    return Written ? EXIT_SUCCESS : EXIT_FAILURE;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 3)
    {
        std::printf("MarinePortrait <token | setting> <output.png> [key=number ...]\nSettings:");
        for (const Setting& Entry : FormulateSettings()) std::printf(" %s", Entry.Title);
        std::printf("\nSpecies:");
        for (const MarineEntry& Entry : EnumerateMarineFlora()) std::printf(" %s", std::string(Entry.Token).c_str());
        std::printf("\n");
        return EXIT_FAILURE;
    }
    for (const Setting& Entry : FormulateSettings())
    {
        if (std::string(Arguments[1]) == Entry.Title) return RenderSetting(Entry, Arguments[2], ArgumentCount, Arguments);
    }
    const MarineEntry* Species = RetrieveMarineEntry(Arguments[1]);
    if (Species == nullptr) { std::printf("Unknown species %s\n", Arguments[1]); return EXIT_FAILURE; }
    return RenderSpecimen(*Species, Arguments[2], ArgumentCount, Arguments);
}
