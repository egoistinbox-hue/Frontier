/*============================================================================================================================================
                                                           VESSELDESTRUCTION.H
============================================================================================================================================*/
// 🧩 Real-time destruction on Jolt: joint health, cohesive islands from the shared fracture runner, sampled buoyancy, flooding and toppling masts

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/Deformable/RiggingDynamics.h"
#include "Engine/SimulationSpace/Fluid/OceanSpectrum.h"
#include "Engine/SimulationSpace/PhysicsSpace/FractureSimulationRunner.h"
#include "Engine/SimulationSpace/StructuralSpace/StructuralEffects.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"

#include <optional>

namespace Frontier::SimulationSpace::StructuralSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct DestructionReading
{
    uint32_t Bodies = 0u, Hulls = 0u, Shards = 0u, TimbersParted = 0u, JointsParted = 0u, RopesParted = 0u; // [count]
    double   Flood = 0.0, FreshAreaM2 = 0.0, StepCostMs = 0.0;                                              // [0-1], [m^2], [ms]
};

struct TraceHit { uint32_t Unit = 0u, Island = 0u; Axis3 Place {}; };

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class VesselDestruction
{
public:
    // Vessel, structure and sea must outlive the solver.
    VesselDestruction(const VesselPackage& Vessel, const BondedStructure& Structure, const Fluid::OceanSpectrum& Sea, const RigidPlacement& Start, int64_t Seed = 3);

    void Advance(double Δt);

    // Damage
    [[nodiscard]] std::optional<TraceHit> Trace(const Axis3& From, const Axis3& Direction) const;
    std::optional<Axis3> Strike(const Axis3& From, const Axis3& Direction, double Energy = 1.0); // Round shot along a world-space ray
    void                 Break(const BreakSite& Site);                                           // Open a designated site
    void                 Blast(const Axis3& Rest, double Power);                                 // Powder store at a rest-space position

    [[nodiscard]] DestructionReading InspectReading() const;
    [[nodiscard]] uint32_t           QueryMainIsland() const;                                    // Largest piece that still behaves as a hull
    [[nodiscard]] RigidPlacement     QueryIslandPlacement(uint32_t Island) const;
    [[nodiscard]] double             QueryIslandFlood(uint32_t Island) const { return Conditions[Island].Flood; }
    [[nodiscard]] const PhysicsSpace::FractureSimulationRunner& InspectRunner() const noexcept { return Runner; }

    VesselDamage                Damage;
    Deformable::RiggingDynamics Rigging;
    std::vector<EffectEvent>    Effects     {}; // Drained by the caller
    std::vector<CanvasHole>     CanvasHoles {}; // Drained by the caller

private:
    struct IslandCondition
    {
        bool   Hull = false;                      // [-]   - Encloses enough skin to float as a vessel
        double Flood = 0.0, Leak = 0.0;           // [0-1], [1/s]
        PhysicsSpace::ConstraintToken Hinge {};   // Last fibres holding the foot of a falling mast
        double   HingeLife = 0.0;                 // [s]
        uint32_t HingeHost = 0u;                  // [idx]
    };
    struct ShotHole { uint32_t Unit = 0u; Axis3 Rest {}; double Area = 0.0; };
    struct FreeShard { uint32_t Slot = 0u; PhysicsSpace::RigidBodyToken Token {}; Axis3 Rest {}; double Mass = 1.0; bool Live = true; };

    static constexpr double FixedStep = 1.0 / 120.0; // [s]

    void                    StepOnce();
    void                    ApplyHydrostatics(uint32_t Island);
    void                    ReleaseHinges();
    void                    MoveShards();
    void                    KillJoint(uint32_t Joint, double Violence);
    void                    SeparateIslands(double Violence);
    void                    AssessIsland(uint32_t Island);
    void                    PierceCanvas(const Axis3& From, const Axis3& Direction);
    void                    LaunchShard(const DebrisRelease& Piece);
    void                    WritePlacements();
    [[nodiscard]] Axis3     Locate(uint32_t Island, const Axis3& Rest) const;
    [[nodiscard]] Axis3     Localize(uint32_t Island, const Axis3& World) const;
    [[nodiscard]] Axis3     VelocityAt(uint32_t Island, const Axis3& World) const;
    [[nodiscard]] Axis3     RestCentreOf(uint32_t Island) const;

    const VesselPackage*                   Vessel    = nullptr;
    const BondedStructure*                 Structure = nullptr;
    const Fluid::OceanSpectrum*            Sea       = nullptr;
    PhysicsSpace::FractureSimulationRunner Runner    {};
    GeometrySpace::Nautical::SeededStream  Random;
    std::vector<IslandCondition>           Conditions {}; // One per runner island
    std::vector<double>                    Health     {}; // [-] - One per joint
    std::vector<uint8_t>                   Alive      {};
    std::vector<ShotHole>                  Holes      {};
    std::vector<FreeShard>                 Shards     {};
    Axis3                                  Toss       {};  // [-]   - Direction shards are thrown
    double                                 Kick = 2.4, HoldVolume = 1.0, Accumulated = 0.0, StepCostMs = 0.0;
};

} // namespace Frontier::SimulationSpace::StructuralSpace
