/*============================================================================================================================================
                                                           REGIONCATALOGUE.H
============================================================================================================================================*/
// 🧩 Canonical C++20 region presets ported from Terrain Studio v2 & Level 1 Inverted Underwater Maze (zero JS/heap runtime bloat)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionIdentity.h"

#include <cstdint>
#include <span>
#include <string_view>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct LinearColorRgb
{
    float Red   = 0.0f; // [0-1] - Linear red channel
    float Green = 0.0f; // [0-1] - Linear green channel
    float Blue  = 0.0f; // [0-1] - Linear blue channel
};

struct SandPaletteEntry
{
    std::string_view Identifier {}; // [-]   - Stable preset identifier
    std::string_view Title      {}; // [-]   - Display title
    LinearColorRgb   RockDark   {}; // [lin] - Shadowed bedrock tint
    LinearColorRgb   RockLit    {}; // [lin] - Sunlit cliff face tint
    LinearColorRgb   Coarse     {}; // [lin] - Talus / scree tint
    LinearColorRgb   Fine       {}; // [lin] - Aeolian sand tint
};

struct RegionPresetSpecification
{
    uint32_t                 PresetOrdinal          = 0u;                          // [idx] - Stable wire ordinal (matches legacy #index)
    std::string_view         Identifier             {};                            // [-]   - Canonical slug
    std::string_view         Title                  {};                            // [-]   - Human-readable region title
    RegionCategory           Category               = RegionCategory::Unassigned;  // [-]   - Geometry/sampler category
    uint32_t                 DefaultSeed            = 0u;                          // [-]   - Canonical deterministic seed
    float                    WorldSpanMeters        = 1000.0f;                     // [m]   - Horizontal terrain span
    float                    BaseFloorMeters        = 14.0f;                       // [m]   - Mean dry floor altitude
    float                    ReliefAmplitudeMeters  = 145.0f;                      // [m]   - Peak landform amplitude
    float                    RoughnessFraction      = 0.50f;                       // [0-1] - Micro/meso roughness weight
    float                    StrataStrength         = 0.70f;                       // [0-1] - Sedimentary step prominence
    float                    StrataFrequency        = 10.0f;                       // [-]   - Vertical bedding cycles
    float                    LakeRetention          = 0.50f;                       // [0-1] - Shallow water basin retention
    float                    SurfaceFrictionScale   = 1.0f;                        // [x]   - Driving tyre friction multiplier
    uint8_t                  FoliageEnabled          = 0u;                          // [-]   - 1 enables palm/reed/coral placement
    uint8_t                  OverhangGeometryEnabled = 0u;                          // [-]   - 1 indicates authored arch/cave polygons
    uint8_t                  InvertedCeilingEnabled  = 0u;                          // [-]   - 1 indicates Snell's Window ocean ceiling above
    uint8_t                  WaterTablePreserved     = 0u;                          // [-]   - 1 retains hydrostatic oasis water table
    LinearColorRgb           RockDark               {};                            // [lin] - Shadowed rock linear RGB
    LinearColorRgb           RockLit                {};                            // [lin] - Sunlit rock linear RGB
    LinearColorRgb           Coarse                 {};                            // [lin] - Talus linear RGB
    LinearColorRgb           Fine                   {};                            // [lin] - Sand/seabed linear RGB
    RegionEnvironmentProfile DefaultEnvironment     {};                            // [-]   - Default lighting, wind, and ceiling
    RegionHydrologyProfile   DefaultHydrology       {};                            // [-]   - Default oasis and dune profile
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] std::span<const SandPaletteEntry>          InspectSandPaletteCatalogue() noexcept;
[[nodiscard]] const SandPaletteEntry*                    ResolveSandPaletteByIdentifier(std::string_view Identifier) noexcept;

[[nodiscard]] std::span<const RegionPresetSpecification> InspectRegionPresetCatalogue() noexcept;
[[nodiscard]] const RegionPresetSpecification*           ResolveRegionPresetByOrdinal(uint32_t PresetOrdinal) noexcept;
[[nodiscard]] const RegionPresetSpecification*           ResolveRegionPresetByIdentifier(std::string_view Identifier) noexcept;

// Builds a genesis descriptor positioned at an explicit 256 m sector anchor with deterministic digest
[[nodiscard]] RegionGenesisDescriptor                    FormulatePresetGenesisDescriptor(
    uint32_t         PresetOrdinal,
    SectorCoordinate Origin,
    uint32_t         SeedOverride = 0u) noexcept;

} // namespace Frontier::WorldPartition
