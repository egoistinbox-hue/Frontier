/*============================================================================================================================================
                                                             MARINEREGISTER.CPP
============================================================================================================================================*/
// 🧩 Joins the libraries, grows a specimen from its organ plan and selects the places worth a picture

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineRegister.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                 INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

[[nodiscard]] std::vector<MarineEntry> JoinLibraries()
{
    std::vector<MarineEntry> Joined {};
    for (const std::span<const MarineEntry> Library : { EnumerateKelps(), EnumerateWracks(), EnumerateBrownFans(), EnumerateRedAlgae(), EnumerateCalcifiedAlgae(), EnumerateGreenAlgae(), EnumerateSeagrasses(), EnumerateEstuaryPlants() })
    {
        Joined.insert(Joined.end(), Library.begin(), Library.end());
    }
    return Joined;
}

// Habit, anchorage, and the most typical place of the outer thallus.
void SelectVantages(MarineSpecimen& Specimen, const MarineEntry& Entry)
{
    ContiguousSurface& Skin  = Specimen.Skin;
    Axis3D             Lower {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D             Upper { -1.0e9f, -1.0e9f, -1.0e9f };
    float              Reach = 0.0f;
    for (std::size_t Index = 0u; Index < Skin.Vertices.size(); ++Index)
    {
        const Axis3D Position = Skin.Vertices[Index].Position;
        if (Position.Z < -0.002f && Entry.Ground != GroundCategory::None) continue; // 📝 Roots do not count toward the portrait
        Lower = { std::min(Lower.X, Position.X), std::min(Lower.Y, Position.Y), std::min(Lower.Z, Position.Z) };
        Upper = { std::max(Upper.X, Position.X), std::max(Upper.Y, Position.Y), std::max(Upper.Z, Position.Z) };
        Reach = std::max(Reach, Specimen.Reaches[Index]);
    }
    const Axis3D Centre = (Lower + Upper) * 0.5f;
    const float  Extent = 0.5f * EvaluateLength(Upper - Lower);
    Skin.Remark(FeatureCategory::Habit, Centre, { 0.35f, -0.92f, 0.12f }, Extent);
    if (Entry.Ground != GroundCategory::None) Skin.Remark(FeatureCategory::Collar, { 0.0f, 0.0f, 0.06f * Extent }, { 0.45f, -0.80f, 0.40f }, std::max(0.16f * Extent, 0.012f));

    // Outer thallus: the vertex nearest to 62 % of the reach, on the side of the lens
    float       Best     = -1.0e9f;
    std::size_t Selected = 0u;
    for (std::size_t Index = 0u; Index < Skin.Vertices.size(); Index += 3u)
    {
        const float Share = Specimen.Reaches[Index] / std::max(Reach, 1.0e-6f);
        const float Score = -2.0f * std::abs(Share - 0.62f) - Skin.Vertices[Index].Position.Y / std::max(Extent, 1.0e-6f) * 0.5f - Skin.Vertices[Index].Normal.Y * 0.2f;
        if (Score > Best) { Best = Score; Selected = Index; }
    }
    Skin.Remark(FeatureCategory::Leaf, Skin.Vertices[Selected].Position, { 0.30f, -0.90f, 0.30f }, std::max(0.20f * Extent, 0.010f));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const MarineEntry> EnumerateMarineFlora()
{
    static const std::vector<MarineEntry> Joined = JoinLibraries();
    return Joined;
}

const MarineEntry* RetrieveMarineEntry(std::string_view Token)
{
    for (const MarineEntry& Entry : EnumerateMarineFlora())
    {
        if (Entry.Token == Token) return &Entry;
    }
    return nullptr;
}

MarineSpecimen ConstructMarineSpecimen(const MarineEntry& Entry, const MarineSettings& Settings)
{
    uint64_t Salt = 0xCBF29CE484222325ull; // [-] - FNV-1a over the token keeps equal seeds of two species apart
    for (const char Letter : Entry.Token) Salt = (Salt ^ static_cast<uint8_t>(Letter)) * 0x100000001B3ull;
    GrowthRandom   Random   = GrowthRandom(Settings.Seed).Derive(Salt);
    MarineSpecimen Specimen {};
    Specimen.Skin.Fineness  = std::max(0.2f, Settings.Detail);
    const OrganPlan Plan    = Entry.Formulate(Settings, Random);
    GrowOrgan(Specimen, {}, Plan.Launch, Plan, Blend(0.30f, 1.0f, Saturate(Settings.Maturity)), 0.0f, Settings, Random.Derive(1u));
    Specimen.Skin.ResolveNormals();
    // 📝 A margin shares its normal with the other side of the blade; lean on the inner neighbour so that a thin blade does not look inflated
    for (const MarineSpecimen::MarginLink& Entry : Specimen.Margins)
    {
        SkinVertex& Margin = Specimen.Skin.Vertices[Entry.Margin];
        Margin.Normal      = NormalizeAxis(Margin.Normal * 0.2f + Specimen.Skin.Vertices[Entry.Inner].Normal, Margin.Normal);
    }
    Specimen.Margins = {};
    SelectVantages(Specimen, Entry);
    return Specimen;
}

} // namespace Frontier::GeometrySpace::MarineFlora
