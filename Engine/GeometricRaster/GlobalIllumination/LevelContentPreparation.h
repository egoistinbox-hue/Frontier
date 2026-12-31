/*============================================================================================================================================
                                                      LEVELCONTENTPREPARATION.H
============================================================================================================================================*/
// Runs the CPU work of a level start on the loader thread: GPU-ready geometry bytes and ray networks.

#pragma once

#include "Engine/GeometricRaster/GlobalIllumination/TieredWorldRenderSequence.h"

#include <cstdint>
#include <stop_token>
#include <vector>

namespace Frontier::GeometricRaster
{

/** Marks opaque material slots and returns the signature that the ray networks are stored under. */
[[nodiscard]] uint64_t EvaluateMaterialOpacity(const MaterialSpace::CompactMaterialRegister& Register, std::vector<uint8_t>& OutOpaqueFlags);

/** Encodes the geometry and resolves the ray networks of a loaded scene, so that the renderer only has to copy bytes. Safe on any thread that owns the scene. */
void PrepareLevelContent(WorldSceneSpecification& Scene, uint32_t ThreadCount, std::stop_token StopToken = {});

} // namespace Frontier::GeometricRaster
