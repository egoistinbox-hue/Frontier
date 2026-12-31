/*============================================================================================================================================
                                                              VESSELDAMAGE.H
============================================================================================================================================*/
// 🧩 The one place where structural events become visible damage. Live, engineering and prebaked destruction all write through this unit

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FibrousSplintering.h"
#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/SimulationSpace/StructuralSpace/BondedStructure.h"

#include <functional>
#include <utility>
#include <vector>

namespace Frontier::SimulationSpace::StructuralSpace
{

using GeometrySpace::Nautical::TimberSurface;
using GeometrySpace::Nautical::VesselPackage;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// A shard or loose fitting that left the structure and now needs a body of its own.
struct DebrisRelease
{
    uint32_t Slot        = 0u;  // [idx] - Placement slot the piece reads its pose from
    Axis3    Centre      {};    // [m]   - Rest space
    double   Mass        = 1.0; // [kg]
    double   Reach       = 0.3; // [m]
    uint32_t CarrierCell = 0u;  // [idx] - Cell it broke away from
};

using IndexRange = std::pair<uint32_t, uint32_t>; // First, count

// Everything that changed since the last drain, so a renderer uploads only what moved.
struct SurfaceRevision
{
    IndexRange              AppendedVertices {};
    IndexRange              AppendedIndices  {};
    std::vector<IndexRange> RetiredIndices   {}; // Now degenerate
    std::vector<IndexRange> RecelledVertices {}; // Moved onto a debris slot
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class VesselDamage
{
public:
    static constexpr uint32_t DebrisCapacity = 1024u; // [count] - Placement slots kept for shards and loose fittings

    VesselDamage(const VesselPackage& Vessel, int64_t Seed);

    // Single timbers
    void RetireSpan(uint32_t Span);
    void RetireFitting(uint32_t Fitting);
    void TearSpan(uint32_t Span, int64_t FarCell, bool TowardEnd, double Violence = 1.0); // FarCell -1: the far piece was lost long ago
    void ShatterSpan(uint32_t Span, uint32_t PieceCount);

    // Structural events
    void PartJoint(const StructuralJoint& Joint, double Violence = 1.0);                                // Every timber that ran across the joint tears on one side of it
    void Perforate(const Axis3& Place, double CoreRadius, double RimRadius, uint32_t Limit);            // Shards inside a rim of torn planks
    void FreeFittings(const Axis3& Place, double Reach, uint32_t Limit = 24u);                          // Guns, casks and boats within reach leave on their own bodies

    [[nodiscard]] bool            QueryRetired(uint32_t Span) const noexcept { return Retired[Span] != 0u; }
    [[nodiscard]] SurfaceRevision DrainRevision();
    [[nodiscard]] const GeometrySpace::Fracture::SplinterReceipt& InspectReceipt() const noexcept { return Splinters.InspectReceipt(); }
    [[nodiscard]] const VesselPackage& InspectVessel() const noexcept { return *Vessel; }

    TimberSurface                              Surface        {}; // Live copy of the vessel surface plus every torn piece
    std::vector<RigidPlacement>                Placement      {}; // One per cell, then one per debris slot
    std::function<void(const DebrisRelease&)>  ReleaseDebris  {}; // Announces shards to whoever moves bodies
    double                                     Freshness      = 1.0; // [0-1] - Pale new wood against weathered breaks
    uint32_t                                   TimbersParted  = 0u;
    uint32_t                                   DebrisCount    = 0u;

private:
    [[nodiscard]] GeometrySpace::Fracture::FlatConvexCell ExtractSpan(uint32_t Span) const;
    [[nodiscard]] Axis3   MeasureGrain(uint32_t Span) const;
    [[nodiscard]] int64_t AcquireDebris(const Axis3& Centre, double Mass, double Reach, uint32_t Carrier);
    void                  AppendPiece(const GeometrySpace::Fracture::FlatConvexCell& Solid, uint32_t Source, uint32_t Cell, const Axis3& Grain);

    const VesselPackage*                          Vessel = nullptr;
    GeometrySpace::Nautical::SeededStream         Random;
    GeometrySpace::Nautical::SeededStream         Shade;
    GeometrySpace::Fracture::FibrousSplintering   Splinters;
    std::vector<uint8_t>                          Retired {}, Torn {}, Freed {};
    std::vector<Axis3>                            SpanMiddle {};
    SurfaceRevision                               Pending {};
    uint32_t                                      DrainedVertices = 0u, DrainedIndices = 0u;
};

// Resolve a damaged vessel into one static surface: retired timbers dropped, every cell moved to its final place.
[[nodiscard]] TimberSurface ResolveStaticSurface(const VesselDamage& Damage);

} // namespace Frontier::SimulationSpace::StructuralSpace
