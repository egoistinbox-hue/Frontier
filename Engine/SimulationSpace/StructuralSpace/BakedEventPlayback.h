/*============================================================================================================================================
                                                           BAKEDEVENTPLAYBACK.H
============================================================================================================================================*/
// 🧩 Replays a baked structural event: interpolated poses, stress readings, and fracture written at the instants the solver found it

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/Deformable/RiggingDynamics.h"
#include "Engine/SimulationSpace/StructuralSpace/BondedStructureSolver.h"
#include "Engine/SimulationSpace/StructuralSpace/StructuralEffects.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"

namespace Frontier::SimulationSpace::StructuralSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class BakedEventPlayback
{
public:
    // Vessel, structure and event must outlive the playback.
    BakedEventPlayback(const VesselPackage& Vessel, const BondedStructure& Structure, const BakedStructuralEvent& Event, bool MagazineLit, int64_t Seed = 17);

    void Advance(double Δt);  // Play forward
    void Skip(double To);     // Jump forward silently; rewinding needs a fresh playback because timber cannot heal

    [[nodiscard]] double QueryDuration() const noexcept { return (Event->ReadingCount - 1.0) / Event->Rate; }
    [[nodiscard]] double QueryTime() const noexcept { return Time; }

    VesselDamage                Damage;
    Deformable::RiggingDynamics Rigging;
    std::vector<float>          Stress  {}; // [0-1] - Utilisation per cell
    std::vector<EffectEvent>    Effects {}; // Drained by the caller

private:
    struct FreeShard { uint32_t Slot = 0u; Axis3 Rest {}, Place {}, Velocity {}, Spin {}; Turn4 Turn {}; };

    void                Run(double To, double Δt);
    void                WritePoses();
    [[nodiscard]] Axis3 MeasureVelocity(uint32_t Cell, const Axis3& Rest) const;

    const BondedStructure*                Structure = nullptr;
    const BakedStructuralEvent*           Event     = nullptr;
    GeometrySpace::Nautical::SeededStream Random;
    std::vector<uint8_t>                  JointAlive {};
    std::vector<FreeShard>                Shards     {};
    std::vector<uint32_t>                 CellOfUnit {};
    std::size_t                           NextBreak = 0u, NextRope = 0u, NextShot = 0u;
    double                                Time = 0.0;
    bool                                  BlastPending = false, Quiet = false;
};

} // namespace Frontier::SimulationSpace::StructuralSpace
