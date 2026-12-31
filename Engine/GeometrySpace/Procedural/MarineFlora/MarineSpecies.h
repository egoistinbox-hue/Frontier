/*============================================================================================================================================
                                                           MARINESPECIES.H
============================================================================================================================================*/
// 🧩 Shared vocabulary of the marine library: habitat, growth settings, the grown specimen and one registry entry per species

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousSurface.h"

#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::MarineFlora
{

using Contiguous::Axis3D;
using Contiguous::Blend;
using Contiguous::Carriage;
using Contiguous::ContiguousSurface;
using Contiguous::DecodePigment;
using Contiguous::EvaluateCross;
using Contiguous::EvaluateDot;
using Contiguous::EvaluateLatticeNoise;
using Contiguous::EvaluateLength;
using Contiguous::EvaluateRamp;
using Contiguous::FeatureCategory;
using Contiguous::GoldenDivergence;
using Contiguous::GrowthRandom;
using Contiguous::Lattice;
using Contiguous::NormalizeAxis;
using Contiguous::Port;
using Contiguous::RejectFrom;
using Contiguous::Rim;
using Contiguous::RotateAround;
using Contiguous::Saturate;
using Contiguous::SelectPerpendicular;
using Contiguous::SkinVertex;
using Contiguous::SkywardAxis;
using Contiguous::SteerToward;
using Contiguous::SurfaceAudit;
using Contiguous::TissueCategory;
using Contiguous::Vantage;
using Contiguous::π;
using Contiguous::τ;

//------------------------------------------------------------------------------------------------------------------------
//                                                     TISSUE MAPPING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Marine organs reuse the optical categories of ContiguousSurface, so every consumer of SkinVertex keeps working
inline constexpr TissueCategory StipeTissue      = TissueCategory::Epidermis; // [-] - Rubbery stipes, terete branches
inline constexpr TissueCategory WoodyTissue      = TissueCategory::Bark;      // [-] - Mangrove hypocotyls, perennial stems
inline constexpr TissueCategory BladeTissue      = TissueCategory::Lamina;    // [-] - Thin translucent blades and leaves
inline constexpr TissueCategory FilamentTissue   = TissueCategory::Wool;      // [-] - Hair-fine branchlets, velvety utricles
inline constexpr TissueCategory HoldfastTissue   = TissueCategory::Root;      // [-] - Haptera, discs, rhizomes, roots
inline constexpr TissueCategory BladderTissue    = TissueCategory::Fruit;     // [-] - Pneumatocysts, vesicles, water-filled cells
inline constexpr TissueCategory ReceptacleTissue = TissueCategory::Anther;    // [-] - Swollen fertile tips, sori, spikes
inline constexpr TissueCategory CalcareousTissue = TissueCategory::Papery;    // [-] - Aragonite and calcite segments

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class ShoreZone : uint8_t
{
    Intertidal = 0u, // [-] - Uncovered by the ebb
    Subtidal   = 1u, // [-] - Always covered, wave-swept
    Lagoon     = 2u, // [-] - Warm, clear and sheltered
    Meadow     = 3u, // [-] - Seagrass plains
    Estuary    = 4u, // [-] - Brackish creeks, salt marsh
    OpenOcean  = 5u, // [-] - Adrift at the surface
};

enum class GroundCategory : uint8_t
{
    Rock = 0u, // [-] - Holdfast on bare rock
    Sand = 1u, // [-] - Rhizome, rhizoids or bulb in sand
    Mud  = 2u, // [-] - Estuarine silt
    None = 3u, // [-] - Drifting
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct MarineSettings
{
    uint32_t Seed      = 1u;    // [-]   - Individual
    float    Detail    = 1.0f;  // [-]   - Multiplier on ring and column counts
    float    Maturity  = 1.0f;  // [0-1] - Juvenile to full stature
    float    Fertility = 0.6f;  // [0-1] - Receptacles, sporophylls, flowers
    float    Current   = 0.35f; // [m/s] - Steady current along +X that the plant has grown into
    float    Wear      = 0.15f; // [0-1] - Grazed margins, bleached and eroded tips
};

// One plant: a closed skin and, for every vertex, the distance walked along the plant from its anchorage.
struct MarineSpecimen
{
    ContiguousSurface  Skin    {}; // [-] - Shared vertices, triangles and vantages
    std::vector<float> Reaches {}; // [m] - Lever on which the water acts; 0 = held by the ground

    struct MarginLink { uint32_t Margin = 0u; uint32_t Inner = 0u; };
    std::vector<MarginLink> Margins {}; // [idx] - Blade margins and the vertex beside them; keeps the shading of thin blades flat
};

struct OrganPlan;

struct MarineEntry
{
    std::string_view Token          {}; // [-] - Stable programmatic key
    std::string_view VernacularName {}; // [-] - English name
    std::string_view BotanicalName  {}; // [-] - Accepted binomial
    std::string_view Taxon          {}; // [-] - Order and family
    std::string_view Assemblage     {}; // [-] - Heading in the registry
    std::string_view Range          {}; // [-] - Native range in words
    std::string_view Diagnosis      {}; // [-] - Features that tell it from its relatives
    ShoreZone        Zone           = ShoreZone::Subtidal;
    GroundCategory   Ground         = GroundCategory::Rock;
    float            ShallowDepth   = 0.0f;  // [m]   - Upper limit below mean low water; negative = above it
    float            DeepDepth      = 10.0f; // [m]   - Lower limit
    float            Pliancy        = 1.0f;  // [0-1] - 0 = stony, 1 = streams with every surge
    OrganPlan      (*Formulate)(const MarineSettings& Settings, GrowthRandom& Random) = nullptr; // [-] - Growth rule
};

} // namespace Frontier::GeometrySpace::MarineFlora
