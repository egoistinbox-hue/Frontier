/*============================================================================================================================================
                                                              GRAFTEDSPECIES.H
============================================================================================================================================*/
// 🧩 Dryland species definition, growth settings and the site that owns the single surface of one individual

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/PigmentDecoding.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedSurface.h"

#include <algorithm>
#include <functional>
#include <span>
#include <string>
#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Grafted
{

using Arboreal::DecodePigment;

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class TissueCategory : uint8_t
{
    Stem    = 0u, // [-] - Green succulent or herbaceous stems
    Bark    = 1u, // [-] - Wood and cork
    Leaf    = 2u, // [-] - Blades, thin or succulent
    Spine   = 3u, // [-] - Spines, teeth, thorns
    Wool    = 4u, // [-] - Areole felt, hairs, plumes
    Petal   = 5u, // [-] - Petals, sepals, bracts
    Fertile = 6u, // [-] - Stamens, styles, disc florets, spikelets
    Fruit   = 7u, // [-] - Berries, pods, cones
    Root    = 8u, // [-] - Everything below ground
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Surface response of one tissue. Renderers read it through SurfaceVertex::LimbIndex
struct TissueEntry
{
    TissueCategory Category     = TissueCategory::Stem; // [-]   - Anatomical category
    float          Roughness    = 0.55f;                // [0-1] - Microfacet roughness
    float          Translucency = 0.0f;                 // [0-1] - Share of light that crosses thin tissue
    float          Grain        = 0.5f;                 // [0-1] - Strength of the fine relief below the size of the polygons
};

struct GraftedConfiguration
{
    uint32_t    Seed       = 1u;                // [-]   - Individual
    float       Fineness   = 1.00f;             // [-]   - Multiplier on segment counts
    float       Flowering  = 0.60f;             // [0-1] - share of flowering places in flower
    float       Fruiting   = 0.45f;             // [0-1] - Share of fruiting places that carry fruit
    float       Armature   = 1.00f;             // [-]   - Length of spines and thorns
    float       Drought    = 0.20f;             // [0-1] - Shrunken ribs, dry tips, lost leaves
    float       RootExtent = 1.00f;             // [-]   - Reach of the root system
};

struct GraftedParameterEntry
{
    std::string_view          Key;      // [-] - Stable key
    std::string_view          Label;    // [-] - Inspector label
    float GraftedConfiguration::*Field;   // [-] - Bound field
    float                     Minimum;  // [-] - Lower limit
    float                     Maximum;  // [-] - Upper limit
};

[[nodiscard]] std::span<const GraftedParameterEntry> QueryGraftedParameters() noexcept;

// 📝 Places worth a close look: the generator knows where its flowers, fruits and spines are
struct FocusEntry
{
    TissueCategory Category = TissueCategory::Stem;
    Axis3D         Centre   {};          // [m] - Middle of the organ
    Axis3D         Normal   { 0, 0, 1 }; // [-] - Direction it faces
    float          Radius   = 0.1f;      // [m] - Extent
};

struct GraftedSite
{
    explicit GraftedSite(const GraftedConfiguration& Settings) : Configuration(Settings), Random(Settings.Seed * 7919ull + 17ull)
    {
        Resolution = Settings.Fineness;
    }

    GraftedConfiguration       Configuration {};
    GrowthRandom             Random;             // [-] - Stream of the individual
    GraftedSurface           Graft      {};      // [-] - The one surface
    std::vector<TissueEntry> Tissues    {};      // [-] - Indexed by SurfaceVertex::LimbIndex
    std::vector<FocusEntry>  Focuses    {};      // [-] - Camera targets
    float                    Resolution = 1.0f;  // [-] - Multiplier on hero segment counts
    bool                     FocusMuted = false; // [-] - Racemes report themselves, not every floret
    uint32_t                 LeafCount   = 0u;   // [cnt] - Blades
    uint32_t                 SpineCount  = 0u;   // [cnt] - Spines, teeth and thorns
    uint32_t                 FlowerCount = 0u;   // [cnt] - Flowers
    uint32_t                 FruitCount  = 0u;   // [cnt] - Fruits

    [[nodiscard]] uint32_t ResolveSegments(float HeroCount, uint32_t Minimum) const noexcept
    {
        return std::max(Minimum, static_cast<uint32_t>(HeroCount * Resolution + 0.5f));
    }

    [[nodiscard]] uint32_t RegisterTissue(TissueCategory Category, float Roughness, float Translucency, float Grain)
    {
        for (std::size_t Index = 0u; Index < Tissues.size(); ++Index)
        {
            const TissueEntry& Entry = Tissues[Index];
            if (Entry.Category == Category && Entry.Roughness == Roughness && Entry.Translucency == Translucency && Entry.Grain == Grain) return static_cast<uint32_t>(Index);
        }
        Tissues.push_back({ Category, Roughness, Translucency, Grain });
        return static_cast<uint32_t>(Tissues.size() - 1u);
    }

    void MarkFocus(TissueCategory Category, Axis3D Centre, Axis3D Normal, float Radius)
    {
        if (!FocusMuted && Focuses.size() < 4096u) Focuses.push_back({ Category, Centre, Normal, Radius });
    }
};

struct GraftedSpecies
{
    std::string                       Token {}; // [-] - Key of the catalogue entry
    std::function<void(GraftedSite&)> Grow  {}; // [-] - Growth rule
};

} // namespace Frontier::GeometrySpace::Grafted
