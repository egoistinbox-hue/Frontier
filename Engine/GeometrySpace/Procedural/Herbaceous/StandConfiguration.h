/*============================================================================================================================================
                                                            STANDCONFIGURATION.H
============================================================================================================================================*/
// 🧩 Settings of one plant stand and the parameter table that feeds the engine inspector schema and every other front end

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthConfiguration.h"

#include <cstdint>
#include <functional>
#include <optional>
#include <span>
#include <string_view>

namespace Frontier::GeometrySpace::Herbaceous
{

using Arboreal::DetailTier;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Multipliers act on the species profile, so 1.0 always means "typical for this species"
struct StandConfiguration
{
    uint32_t   Seed        = 1u;               // [-]   - Identity of the stand
    DetailTier Detail      = DetailTier::Hero; // [-]   - Geometric resolution
    float      Stature     = 1.0f;             // [-]   - Overall plant size
    float      ShootCount  = 1.0f;             // [-]   - Individuals in the stand
    float      Spread      = 1.0f;             // [-]   - Area the stand covers
    float      WaterDepth  = 1.0f;             // [-]   - Depth of standing water; emergent and floating species follow it
    float      LeafCount   = 1.0f;             // [-]   - Leaves per shoot
    float      LeafWidth   = 1.0f;             // [-]   - Width of laminae
    float      Arch        = 1.0f;             // [-]   - Bending of leaves and stems under their own weight
    float      Variation   = 1.0f;             // [-]   - Difference between neighbouring shoots
    float      WindDamage  = 1.0f;             // [-]   - Tears in broad blades (bananas and their relatives)
    float      Flowering   = 1.0f;             // [-]   - Share of shoots in flower
    float      Senescence  = 0.0f;             // [0-1] - Yellowing, browning and withered tips
    float      RootSystem  = 1.0f;             // [-]   - Extent of modelled corms, rhizomes and cord roots; 0 leaves them out

    std::function<float(float, float)> GroundElevation {}; // [m] - Optional terrain height at (X, Y) relative to the stand; empty = flat
    std::optional<float>               WaterElevation  {}; // [m] - Actual water surface relative to the stand; empty = typical depth × WaterDepth
};

struct StandParameterEntry
{
    std::string_view            Key;     // [-] - Stable key, identical in ProceduralParameterSet
    std::string_view            Label;   // [-] - Inspector label
    std::string_view            Group;   // [-] - Inspector section
    float                       Minimum; // [-] - Lower bound
    float                       Maximum; // [-] - Upper bound
    float StandConfiguration::* Field;   // [-] - Destination inside StandConfiguration
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Enumerate every tunable scalar. Adding a row here exposes the parameter everywhere.
[[nodiscard]] std::span<const StandParameterEntry> QueryStandParameters() noexcept;

// Clamp every scalar into its published range so malformed input cannot stall or explode a build.
[[nodiscard]] StandConfiguration ConstrainConfiguration(StandConfiguration Configuration) noexcept;

} // namespace Frontier::GeometrySpace::Herbaceous
