/*============================================================================================================================================
                                                              ASSEMBLYAUDIT.H
============================================================================================================================================*/
// 🧩 Measures penetration, floating parts, load paths, member strength and overturning for any BuildingAssembly

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct AuditFinding
{
    std::string Rule      {};    // [-]   - Rule that was broken
    int32_t     First     = -1;  // [idx] - Component
    int32_t     Second    = -1;  // [idx] - Component or −1
    float       Magnitude = 0.0f;// [-]   - Depth [m], gap [m] or utilisation, depending on Rule
};

struct AssemblyReport
{
    uint32_t PairsMeasured        = 0u;   // [cnt] - Component pairs tested with the separating-axis distance
    uint32_t PenetrationCount     = 0u;   // [cnt] - Pairs overlapping beyond tolerance
    float    DeepestOverlap       = 0.0f; // [m]   - Largest overlap measured, accepted or not
    uint32_t FloatingCount        = 0u;   // [cnt] - Components without any contact path to the ground
    uint32_t LooseBallastCount    = 0u;   // [cnt] - Roof weights with nothing beneath them
    uint32_t OverloadedCount      = 0u;   // [cnt] - Members above allowable capacity
    uint32_t UnsecuredSheetCount  = 0u;   // [cnt] - Plastic sheets with fewer than two anchors
    float    SmallestJacobian     = 0.0f; // [-]   - Of the pitch and settlement fields; positive means one-to-one
    float    LargestUtilisation   = 0.0f; // [-]
    float    TotalMassKg          = 0.0f; // [kg]  - Self weight
    float    TotalLoadKg          = 0.0f; // [kg]  - Self weight plus imposed load
    float    GroundReactionKg     = 0.0f; // [kg]  - Load arriving at ground contacts
    float    StabilityMargin      = 0.0f; // [m]   - Centre of mass to the nearest edge of the support outline; positive is stable
    std::vector<AuditFinding> Findings {};

    [[nodiscard]] bool PassedCondition() const noexcept
    {
        return PenetrationCount == 0u && FloatingCount == 0u && LooseBallastCount == 0u && OverloadedCount == 0u
            && UnsecuredSheetCount == 0u && SmallestJacobian > 0.0f && StabilityMargin > 0.0f;
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Audit straight-built geometry after DeriveJoints. Writes load, utilisation and support links back into the components.
[[nodiscard]] AssemblyReport AuditAssembly(BuildingAssembly& Assembly);

} // namespace Frontier::GeometrySpace::Structural
