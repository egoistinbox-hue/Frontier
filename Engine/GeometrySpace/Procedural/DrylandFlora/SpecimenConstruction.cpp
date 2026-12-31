/*============================================================================================================================================
                                                            SPECIMENCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Grows a catalogue entry with its method and returns one closed surface in the shared vertex layout

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/FloraCatalogue.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/VantageSelection.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::DrylandFlora
{

//----------------------------------------------------------------------------------------------------------------------
//                                                  INTERNAL FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

namespace
{

using Contiguous::Axis3D;
using Contiguous::FeatureCategory;
using SkinTissue   = Contiguous::TissueCategory;
using GraftTissue  = Grafted::TissueCategory;

[[nodiscard]] SkinTissue TranslateTissue(GraftTissue Category) noexcept
{
    switch (Category)
    {
        case GraftTissue::Stem:    return SkinTissue::Epidermis;
        case GraftTissue::Bark:    return SkinTissue::Bark;
        case GraftTissue::Leaf:    return SkinTissue::Lamina;
        case GraftTissue::Spine:   return SkinTissue::Thorn;
        case GraftTissue::Wool:    return SkinTissue::Wool;
        case GraftTissue::Petal:   return SkinTissue::Petal;
        case GraftTissue::Fertile: return SkinTissue::Anther;
        case GraftTissue::Fruit:   return SkinTissue::Fruit;
        case GraftTissue::Root:    return SkinTissue::Root;
    }
    return SkinTissue::Epidermis;
}

[[nodiscard]] FeatureCategory TranslateFeature(GraftTissue Category) noexcept
{
    switch (Category)
    {
        case GraftTissue::Leaf:    return FeatureCategory::Leaf;
        case GraftTissue::Spine:
        case GraftTissue::Wool:    return FeatureCategory::Thorn;
        case GraftTissue::Petal:
        case GraftTissue::Fertile: return FeatureCategory::Flower;
        case GraftTissue::Fruit:   return FeatureCategory::Fruit;
        case GraftTissue::Root:    return FeatureCategory::Root;
        case GraftTissue::Stem:
        case GraftTissue::Bark:    break;
    }
    return FeatureCategory::Junction;
}

// 📝 Quads are divided along the shorter diagonal, which keeps ribs and leaf folds crisp
void AppendFace(ContiguousSurface& Skin, const Grafted::PolygonSurface& Surface, const std::array<uint32_t, 4>& Corners)
{
    if (Corners[3] == Grafted::VacantCorner)
    {
        Skin.AppendTriangle(Corners[0], Corners[1], Corners[2]);
        return;
    }
    const auto  Span   = [&](uint32_t First, uint32_t Second) { return Contiguous::EvaluateLength(Surface.Vertices[First].Position - Surface.Vertices[Second].Position); };
    const bool  Turned = Span(Corners[1], Corners[3]) < Span(Corners[0], Corners[2]);
    if (Turned)
    {
        Skin.AppendTriangle(Corners[1], Corners[2], Corners[3]);
        Skin.AppendTriangle(Corners[1], Corners[3], Corners[0]);
    }
    else
    {
        Skin.AppendTriangle(Corners[0], Corners[1], Corners[2]);
        Skin.AppendTriangle(Corners[0], Corners[2], Corners[3]);
    }
}

[[nodiscard]] ContiguousSurface GrowGrafted(const Grafted::GraftedSpecies& Species, const GrowthSettings& Settings)
{
    Grafted::GraftedConfiguration Configuration {};
    Configuration.Seed      = Settings.Seed;
    Configuration.Fineness  = std::clamp(Settings.Detail, 0.4f, 2.0f);
    Configuration.Flowering = 0.60f * Settings.Flowering;
    Configuration.Fruiting  = 0.60f * Settings.Flowering;
    Configuration.Drought   = Contiguous::Blend(0.20f, 1.0f, Settings.Drought);
    const Grafted::GraftedSite Site  = Grafted::GrowIndividual(Species, Configuration);
    const float                Size  = Contiguous::Blend(0.55f, 1.0f, Settings.Maturity); // 📝 Grafted rules have no juvenile form; young plants are smaller adults

    ContiguousSurface Skin(Configuration.Fineness);
    Skin.Vertices.reserve(Site.Graft.Surface.Vertices.size());
    for (const Grafted::SurfaceVertex& Entry : Site.Graft.Surface.Vertices)
    {
        const GraftTissue Category = Site.Tissues[Entry.LimbIndex].Category;
        const float       Across   = std::abs(2.0f * Entry.Parameter.U - 1.0f); // [0-1] - Margin to margin on either face of a blade
        const float       Veins    = Category == GraftTissue::Leaf ? 11.0f : (Category == GraftTissue::Petal ? 7.0f : 0.0f);
        Skin.Vertices.push_back({ Entry.Position * Size, Entry.Albedo, TranslateTissue(Category), Entry.Normal, Veins * Across });
    }
    Skin.Triangles.reserve(Site.Graft.Surface.Faces.size() * 6u);
    for (const Arboreal::SurfaceFace& Face : Site.Graft.Surface.Faces) AppendFace(Skin, Site.Graft.Surface, Face.Corners);
    for (const Grafted::FocusEntry& Entry : Site.Focuses) Skin.Vantages.push_back({ TranslateFeature(Entry.Category), Entry.Centre * Size, Entry.Normal, Entry.Radius * Size });
    return Skin;
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

ContiguousSurface ConstructSpecimen(const FloraEntry& Entry, const GrowthSettings& Settings)
{
    if (Entry.Method == SkinMethod::Grafted)
    {
        const Grafted::GraftedSpecies* Species = Grafted::FindGraftedSpecies(Entry.Token);
        if (Species == nullptr) return ContiguousSurface {};
        ContiguousSurface Skin = GrowGrafted(*Species, Settings);
        SelectVantages(Skin);
        return Skin;
    }
    const Contiguous::ContiguousGrowthRule* Rule = Contiguous::RetrieveContiguousRule(Entry.Token);
    if (Rule == nullptr) return ContiguousSurface {};
    uint64_t Salt = 0xCBF29CE484222325ull;
    for (const char Letter : Entry.Token) Salt = (Salt ^ static_cast<uint8_t>(Letter)) * 0x100000001B3ull;
    ContiguousSurface Skin(std::clamp(Settings.Detail, 0.4f, 2.0f));
    Rule->Grow(Skin, Settings, Contiguous::GrowthRandom(Salt).Derive(Settings.Seed));
    Skin.ResolveNormals();
    SelectVantages(Skin);
    return Skin;
}

} // namespace Frontier::GeometrySpace::DrylandFlora
