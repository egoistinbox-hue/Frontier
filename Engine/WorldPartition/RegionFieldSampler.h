/*============================================================================================================================================
                                                          REGIONFIELDSAMPLER.H
============================================================================================================================================*/
// 🧩 Deterministic C++20 procedural terrain/water/ceiling sampler reconstructing identical region fields on every peer from compact seed specs

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionCatalogue.h"

#include <span>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct RegionSurfaceSample
{
    float ElevationMeters     = 0.0f; // [m]   - Dry bedrock/sand/seabed surface height relative to region anchor
    float WaterDepthMeters    = 0.0f; // [m]   - Standing shallow water/oasis depth above surface
    float WetFilmFraction     = 0.0f; // [0-1] - Continuous smoothstep shoreline wetness (zero discrete bands)
    float CeilingHeightMeters = 0.0f; // [m]   - Overhead ocean ceiling height (0 for open-air regions)
    float SkylightFraction    = 0.0f; // [0-1] - Overhead skylight aperture openness (inverted maze / gorge)
    float RockExposure        = 0.0f; // [0-1] - Exposed stratified bedrock vs loose aeolian sand
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Evaluates exact deterministic surface height, continuous wet film, water depth, and inverted ceiling at local (X, Y)
[[nodiscard]] RegionSurfaceSample SampleRegionSurface(
    const RegionPresetSpecification& Preset,
    uint32_t                         GenerationSeed,
    const RegionEnvironmentProfile&  Environment,
    const RegionHydrologyProfile&    Hydrology,
    std::span<const RegionSparseEdit> SparseEdits,
    float                            LocalX,
    float                            LocalY) noexcept;

// Computes a bit-reproducible digest over a deterministic probe grid to confirm cross-peer terrain convergence
[[nodiscard]] uint64_t ComputeRegionSurfaceDigest64(
    const RegionPresetSpecification& Preset,
    uint32_t                         GenerationSeed,
    const RegionEnvironmentProfile&  Environment,
    const RegionHydrologyProfile&    Hydrology,
    std::span<const RegionSparseEdit> SparseEdits,
    uint32_t                         GridResolution = 16u) noexcept;

} // namespace Frontier::WorldPartition
