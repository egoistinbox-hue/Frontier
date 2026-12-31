/*============================================================================================================================================
                                                   CACHEDLOCALSMOOTHTRIANGLE.H
============================================================================================================================================*/
// 📐 Precomputed local-space smooth triangle (3 corners + creased smooth normals + optional material slot)
// Extracted once from a ClusterPyramid level-0 stream; persisted raw in the AccelerationArchive (Q2).

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Mathematics/AxisCoordinates.h"

#include <cstdint>

namespace Frontier::GeometricRaster
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct CachedLocalSmoothTriangle
{
    Mathematics::Axis3D Corner0 {};                     // [m]   - Local-space triangle vertex 0 (centered at object origin)
    Mathematics::Axis3D Corner1 {};                     // [m]   - Local-space triangle vertex 1
    Mathematics::Axis3D Corner2 {};                     // [m]   - Local-space triangle vertex 2
    Mathematics::Axis3D Normal0 { 0.0f, 0.0f, 1.0f };   // [-]   - Precomputed creased smooth normal at Corner0
    Mathematics::Axis3D Normal1 { 0.0f, 0.0f, 1.0f };   // [-]   - Precomputed creased smooth normal at Corner1
    Mathematics::Axis3D Normal2 { 0.0f, 0.0f, 1.0f };   // [-]   - Precomputed creased smooth normal at Corner2
    uint16_t            MaterialSlotOverride = 0xFFFFu; // [idx] - Optional per-triangle CompactMaterialRegister slot (0xFFFF = Obj.MaterialSlot)
};

} // namespace Frontier::GeometricRaster
