/*============================================================================================================================================
                                                           SURFACECONTACTAUDIT.H
============================================================================================================================================*/
// 🧩 Proves that curved and joined work hangs together: every component must reach its support through surfaces that really touch

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.h"

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class SupportCategory : uint8_t
{
    Ground     = 0u, // [-] - Stands on z = AnchorHeight
    Suspension = 1u, // [-] - Hangs from an eye at z = AnchorHeight
    Wall       = 2u, // [-] - Fixed to the plane y = AnchorHeight, projecting towards −y
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ContactPolicy
{
    SupportCategory Support      = SupportCategory::Ground;
    float           AnchorHeight = 0.0f;    // [m] - Position of the support plane or eye
    float           Reach        = 0.0012f; // [m] - Surfaces closer than this are touching
    float           PlumbLimit   = 0.012f;  // [m] - Largest sideways offset of the centre of mass from a suspension eye
};

struct ContactReport
{
    uint32_t ComponentCount  = 0u;   // [cnt]
    uint32_t AnchoredCount   = 0u;   // [cnt] - Components that touch the support directly
    uint32_t LinkCount       = 0u;   // [cnt] - Independent touching pairs that join the work together
    uint32_t DetachedCount   = 0u;   // [cnt] - Components without a touching path to the support
    uint32_t InvertedCount   = 0u;   // [cnt] - Closed components whose surface faces inward
    uint32_t BuriedCount     = 0u;   // [cnt] - Components reaching through the ground or the wall that carries them
    uint32_t BrokenCount     = 0u;   // [cnt] - Points that are not finite numbers
    float    TotalMassKg     = 0.0f; // [kg]
    Axis3D   CentreOfMass    {};     // [m]
    float    PlumbOffset     = 0.0f; // [m]   - Sideways distance from the suspension eye to the centre of mass
    float    StabilityMargin = 0.0f; // [m]   - Centre of mass to the nearest edge of the footprint; positive is stable
    std::vector<AuditFinding> Findings {};

    [[nodiscard]] bool PassedCondition() const noexcept
    {
        return AnchoredCount > 0u && DetachedCount == 0u && InvertedCount == 0u && BrokenCount == 0u && Findings.empty();
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Audit straight-built geometry. Works on triangles, so it holds for swept, turned and stretched parts where an envelope says little.
// Writes SupportedCondition, SupportComponent and PathDepth back into the components.
[[nodiscard]] ContactReport AuditSurfaceContact(BuildingAssembly& Assembly, const ContactPolicy& Policy);

} // namespace Frontier::GeometrySpace::Structural
