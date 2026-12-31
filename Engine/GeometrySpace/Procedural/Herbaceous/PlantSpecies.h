/*============================================================================================================================================
                                                               PLANTSPECIES.H
============================================================================================================================================*/
// 🧩 Plant species definition and its three extension points: shoot rules (habit), lamina blueprints (leaves), bloom blueprints (flowers)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LeafGeometry.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConfiguration.h"

#include <memory>
#include <string>
#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

// 📝 Random streams, heading algebra, leaf basis and surfaces are shared with the tree module; nothing is duplicated
using Arboreal::Axis3D;
using Arboreal::GrowthInterval;
using Arboreal::GrowthRandom;
using Arboreal::LeafBasis;
using Arboreal::PolygonSurface;

class PlantSite;

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class OrganCategory : uint8_t
{
    Stem    = 0u, // [-] - Culms, scapes, horsetail stems
    Petiole = 1u, // [-] - Leaf stalks and fern rachises
    Lamina  = 2u, // [-] - Leaf blades, floating pads, fronds
    Petal   = 3u, // [-] - Petals and sepals
    Fertile = 4u, // [-] - Spikes, plumes, stamens, fertile fronds
    Fruit   = 5u, // [-] - Pods and seed heads
    Stool   = 6u, // [-] - Tussocks, crowns, old leaf bases
    Root    = 7u, // [-] - Corms, rhizomes, cord roots and aerial roots
};

enum class ShootAnchor : uint8_t
{
    Ground       = 0u, // [-] - Rooted in the soil, below water where there is any
    WaterSurface = 1u, // [-] - Free-floating
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   SHARED STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ShootSite
{
    Axis3D   Position   {};     // [m]   - Point the shoot emerges from; rules may raise it
    float    Azimuth    = 0.0f; // [rad] - Orientation around the vertical
    float    Vigour     = 1.0f; // [-]   - Size relative to a typical shoot
    float    Remoteness = 0.0f; // [0-1] - Distance from the stand centre
    uint32_t ShootIndex = 0u;   // [idx] - Ordinal inside the stand
};

struct LaminaSite
{
    LeafBasis Basis        {};     // [m]   - Foot of the blade: Heading toward the tip, Facing the upper side
    float     Scale        = 1.0f; // [-]   - Multiplier on the blueprint's natural size
    Axis3D    Pigment      {};     // [0-1] - Living tissue
    Axis3D    WitheredTint {};     // [0-1] - Dead tissue
    float     Withering    = 0.0f; // [0-1] - Share of the blade that has died back from the tip
    uint32_t  ShootIndex   = 0u;   // [idx] - Bearing shoot
    float     Age          = 0.5f; // [0-1] - 0 = newest leaf of the shoot, 1 = oldest
    float     Submersion   = 0.0f; // [m]   - Additional stalk needed to clear standing water
    float     Breadth      = 1.0f; // [-]   - Width relative to the blueprint; leaves of young suckers are narrower
};

struct BloomSite
{
    LeafBasis Basis      {};     // [m]   - Heading points out of the flower
    float     Scale      = 1.0f; // [-]   - Multiplier on the blueprint's natural size
    uint32_t  ShootIndex = 0u;   // [idx] - Bearing shoot
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    EXTENSION POINTS
//------------------------------------------------------------------------------------------------------------------------

// 💡 Rules run once per shoot in listed order, so a tussock may raise the point from which its blades then emerge
class IShootRule
{
public:
    virtual ~IShootRule() = default;

    [[nodiscard]] virtual std::string_view QueryRuleToken() const noexcept = 0;

    // Append organs of one shoot. Random is a private stream; consuming it cannot disturb any other shoot or rule.
    virtual void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const = 0;
};

class ILaminaBlueprint
{
public:
    virtual ~ILaminaBlueprint() = default;

    virtual void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const = 0;

    // Horizontal radius at Scale 1; lets floating pads claim their share of the water surface.
    [[nodiscard]] virtual float EstimateRadius() const noexcept = 0;
};

class IBloomBlueprint
{
public:
    virtual ~IBloomBlueprint() = default;

    virtual void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const = 0;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   SPECIES DEFINITION
//------------------------------------------------------------------------------------------------------------------------

struct StandProfile
{
    GrowthInterval ShootCount { 12.0f, 3.0f };        // [cnt] - Individuals
    float          Radius     = 0.80f;                // [m]   - Extent of the stand
    float          Evenness   = 0.70f;                // [0-1] - 0 = random scatter, 1 = widely spaced
    float          EdgeVigour = 0.72f;                // [-]   - Vigour of the outermost shoots
    float          VigourSpread = 0.16f;              // [-]   - Random size difference between shoots
    ShootAnchor    Anchor     = ShootAnchor::Ground;  // [-]   - Rooted or free-floating
};

struct PlantPigmentProfile
{
    Axis3D Lamina        {}; // [0-1] - Mature leaves
    Axis3D YoungLamina   {}; // [0-1] - Newest leaves
    Axis3D Withered      {}; // [0-1] - Dead tissue
    Axis3D Stem          {}; // [0-1] - Stems and stalks
    Axis3D StemFoot      {}; // [0-1] - Lowest or submerged part of stems
    float  Variation     = 0.12f; // [0-1] - Leaf-to-leaf brightness spread
    float  WitheredShare = 0.05f; // [0-1] - Leaves already dying at Senescence 0
    float  TipWithering  = 0.04f; // [0-1] - Typical share of a living blade dried back from its tip
};

struct PlantSpecies
{
    std::string Token          {}; // [-] - Stable identifier ("white_water_lily")
    std::string VernacularName {}; // [-] - Everyday name
    std::string BotanicalName  {}; // [-] - Scientific name
    std::string HabitSummary   {}; // [-] - One-line description of the growth habit
    std::string Assemblage     {}; // [-] - Group shown in species lists ("Ferns")

    float                                          WaterDepth    = 0.0f; // [m] - Typical depth of standing water
    StandProfile                                   Stand         {};
    std::vector<std::shared_ptr<const IShootRule>> ShootSequence {};     // [-] - Executed in order for every shoot
    PlantPigmentProfile                            Pigment       {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
