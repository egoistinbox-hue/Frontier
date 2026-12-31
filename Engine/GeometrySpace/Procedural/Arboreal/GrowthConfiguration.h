/*============================================================================================================================================
                                                           GROWTHCONFIGURATION.H
============================================================================================================================================*/
// 🧩 Per-tree growth settings and the single parameter table that feeds the engine inspector schema and every other front end

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <cstdint>
#include <functional>
#include <span>
#include <string_view>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class DetailTier : uint8_t
{
    Distant   = 0u, // [-] - Background trees: coarse sections, a third of the leaves drawn larger
    Standard  = 1u, // [-] - Mid-range trees
    Hero      = 2u, // [-] - Close-range trees: full bark relief and individually shaped leaves
    Cinematic = 3u, // [-] - Macro shots: hero anatomy with finer bark, resolved veins and margins
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Multipliers act on the species profile, so 1.0 always means "typical for this species". Seed alone already varies
//    height, girth, lean, limb count, crown shape, roots and every leaf inside the species' natural range.
struct GrowthConfiguration
{
    uint32_t   Seed           = 1u;               // [-]    - Identity of the individual tree
    DetailTier Detail         = DetailTier::Hero; // [-]    - Geometric resolution
    float      Stature        = 1.0f;             // [-]    - Overall size
    float      Girth          = 1.0f;             // [-]    - Bole and root thickness
    float      CrownSpread    = 1.0f;             // [-]    - Horizontal crown reach
    float      BranchDensity  = 1.0f;             // [-]    - Laterals per metre
    float      Gnarl          = 1.0f;             // [-]    - Sinuosity and elbow crooks
    float      Droop          = 0.0f;             // [-1-1] - Bends limbs skyward (−) or groundward (+)
    float      Asymmetry      = 1.0f;             // [-]    - Lean, light-seeking bias and crown irregularity
    float      BasalFlare     = 1.0f;             // [-]    - Buttress and swollen-base relief
    float      RootExposure   = 1.0f;             // [-]    - Reach and count of roots above ground
    float      FoliageDensity = 1.0f;             // [-]    - Leaves per twig
    float      LeafScale      = 1.0f;             // [-]    - Lamina size
    float      Fruiting       = 1.0f;             // [-]    - Fruit clusters
    float      AutumnTint     = 0.0f;             // [0-1]  - Shift toward the species' senescent pigment

    std::function<float(float, float)> GroundElevation {}; // [m] - Optional terrain height at (X, Y) relative to the tree; empty = flat
};

struct GrowthParameterEntry
{
    std::string_view             Key;     // [-] - Stable key, identical in ProceduralParameterSet
    std::string_view             Label;   // [-] - Inspector label
    std::string_view             Group;   // [-] - Inspector section
    float                        Minimum; // [-] - Lower bound
    float                        Maximum; // [-] - Upper bound
    float GrowthConfiguration::* Field;   // [-] - Destination inside GrowthConfiguration
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Enumerate every tunable scalar. Adding a row here exposes the parameter everywhere.
[[nodiscard]] std::span<const GrowthParameterEntry> QueryGrowthParameters() noexcept;

// Clamp every scalar into its published range so malformed input cannot stall or explode a build.
[[nodiscard]] GrowthConfiguration ConstrainConfiguration(GrowthConfiguration Configuration) noexcept;

} // namespace Frontier::GeometrySpace::Arboreal
