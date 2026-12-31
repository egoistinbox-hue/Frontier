/*============================================================================================================================================
                                                        FRACTURESIMULATIONRUNNER.H
============================================================================================================================================*/
// 🧩 JoltPhysics v5.6.0 rigid-body fracture simulation runner: ConvexHull shards, BreakableBond strain rupture or cohesive islands, and RHR +Z Up ground contacts

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FracturePartitionTypes.h"
#include "Engine/SimulationSpace/PhysicsSpace/PhysicsExtension.h"

#include <cstdint>
#include <vector>

namespace Frontier::SimulationSpace::PhysicsSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class FractureCollisionShapeMode : uint8_t
{
    ConvexHull    = 0u, // [-] - Single outer ConvexHull wrapping each fragment
    CollisionMesh = 1u, // [-] - Exact fragment shape (StaticCompound decomposition on concave shards / tight exact hull)
};

enum class FractureBondingMode : uint8_t
{
    ConstraintPerBond = 0u, // [-] - Every fragment is its own body and every intact bond a breakable constraint (small solids)
    CohesiveIslands   = 1u, // [-] - Bonded fragments move as one compound body that splits only where bonds die (structures with thousands of bonds)
};

struct FractureSimulationParameters
{
    Mathematics::Axis3D        SolidWorldOffsetM { 0.0f, 0.0f, 0.0f }; // [m]   - World placement offset applied to source fragments
    float                      GroundPlaneZ      = 0.0f;               // [m]   - RHR +Z Up ground collision plane height
    float                      Friction          = 0.65f;              // [-]   - Coulomb friction between shards and ground
    float                      Restitution       = 0.14f;              // [0-1] - Coefficient of restitution
    float                      LinearDamping     = 0.04f;              // [1/s] - Air drag damping
    float                      AngularDamping    = 0.08f;              // [1/s] - Rotational damping
    float                      FixedStepHz       = 120.0f;             // [Hz]  - Deterministic Jolt solver frequency
    bool                       EnableBonds       = true;               // [-]   - Registers BreakableBond constraints for intact edges
    bool                       ApplyImpactImpulse = true;              // [-]   - Applies initial fragment velocities / impact impulse
    FractureCollisionShapeMode CollisionMode     = FractureCollisionShapeMode::ConvexHull; // [-] - Fragment collision geometry mode
    FractureBondingMode        BondingMode       = FractureBondingMode::ConstraintPerBond; // [-] - How intact bonds hold fragments together
    bool                       GroundEnabled     = true;               // [-]   - Adds the static ground slab
    uint32_t                   IslandCeiling     = 150u;               // [cnt] - Smallest islands stay with the heaviest one beyond this count
    float                      HullShrinkShare   = 0.06f;              // [0-1] - Islands only: hulls retreat from their joints, so a fresh break starts without overlap
    RigidOrientationQuaternion SolidOrientation  {};                   // [-]   - Islands only: initial orientation of the whole solid
    uint32_t                   SpareBodyCount    = 64u;                // [cnt] - Bodies reserved for callers that add their own shards
};

struct FractureBodyTransformPose
{
    uint32_t                   FragmentIndex  = 0u;
    RigidBodyToken             Token          {};
    Mathematics::Axis3D        PositionMeters { 0.0f, 0.0f, 0.0f };
    RigidOrientationQuaternion Orientation    {};
    Mathematics::Axis3D        LinearVelocity { 0.0f, 0.0f, 0.0f };
    Mathematics::Axis3D        AngularVelocity { 0.0f, 0.0f, 0.0f };
    float                      KineticEnergyJ = 0.0f;
    float                      PeakImpulseNs  = 0.0f;
    bool                       Awake          = false;
    bool                       UsingBoxFallback = false;
    CollisionShapeCategory     ActiveCollisionShape = CollisionShapeCategory::ConvexHull;
    uint32_t                   CollisionSubShapeCount = 1u;
};

struct FractureBondCondition
{
    uint32_t        BondIndex      = 0u;
    uint32_t        IndexA         = 0u;
    uint32_t        IndexB         = 0u;
    ConstraintToken Token          {};
    bool            Intact         = false;
    float           StrainRatio    = 0.0f;
    float           AppliedForceN  = 0.0f;
};

// One rigid piece of a structure. Slots are stable: the heaviest remainder keeps the slot, everything that leaves it is appended
struct FractureIslandReading
{
    RigidBodyToken             Token             {};
    std::vector<uint32_t>      Fragments         {};                   // [idx]   - Fragments riding on this body
    float                      MassKg            = 0.0f;               // [kg]
    Mathematics::Axis3D        PositionMeters    { 0.0f, 0.0f, 0.0f }; // [m]     - World position of the rest-space origin
    RigidOrientationQuaternion Orientation       {};                   // [-]
    Mathematics::Axis3D        CentreOfMass      { 0.0f, 0.0f, 0.0f }; // [m]     - World centre of mass
    Mathematics::Axis3D        LinearVelocity    { 0.0f, 0.0f, 0.0f }; // [m/s]   - At the centre of mass
    Mathematics::Axis3D        AngularVelocity   { 0.0f, 0.0f, 0.0f }; // [rad/s]
};

struct FractureSplitEntry
{
    uint32_t              SourceIsland = 0u; // [idx] - Island that lost bonds; now carries the heaviest remainder
    std::vector<uint32_t> Released     {};   // [idx] - Islands that separated from it
};

struct FractureSimulationTelemetry
{
    double                     SimulatedSeconds   = 0.0;
    uint64_t                   CompletedSteps     = 0ull;
    uint32_t                   FragmentCount      = 0u;
    uint32_t                   AwakeFragmentCount = 0u;
    uint32_t                   TotalBondCount     = 0u;
    uint32_t                   IntactBondCount    = 0u;
    uint32_t                   BrokenBondCount    = 0u;
    uint32_t                   ContactCount       = 0u;
    uint32_t                   TotalSubShapes     = 0u;
    FractureCollisionShapeMode CollisionMode      = FractureCollisionShapeMode::ConvexHull;
    double                     TotalKineticJ      = 0.0;
    float                      MaxSpeedMps        = 0.0f;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class FractureSimulationRunner
{
public:
    FractureSimulationRunner() noexcept = default;
    ~FractureSimulationRunner() noexcept;

    FractureSimulationRunner(const FractureSimulationRunner&)            = delete;
    FractureSimulationRunner& operator=(const FractureSimulationRunner&) = delete;
    FractureSimulationRunner(FractureSimulationRunner&&)                 = delete;
    FractureSimulationRunner& operator=(FractureSimulationRunner&&)      = delete;

    [[nodiscard]] bool LoadPartitionResult(
        const GeometrySpace::Fracture::FracturePartitionResult& Partition,
        const FractureSimulationParameters&                     Params = {}) noexcept;

    void Clear() noexcept;
    void Step(double ΔtSeconds) noexcept;
    void TriggerImpactImpulse(
        const Mathematics::Axis3D& WorldPointMeters,
        const Mathematics::Axis3D& ImpulseNs,
        float                      InfluenceRadiusM = 0.45f) noexcept;

    // Cohesive islands: kill bonds in any order, then separate once. Released islands inherit the motion of the body they left
    void                                          BreakBond(uint32_t BondIndex) noexcept;
    [[nodiscard]] std::vector<FractureSplitEntry> SeparateIslands();
    [[nodiscard]] uint32_t                        QueryIslandOf(uint32_t FragmentIndex) const noexcept;
    void ApplyIslandLoad(uint32_t Island, const Mathematics::Axis3D& ForceNewtons, const Mathematics::Axis3D& TorqueNm) noexcept; // Torque about the centre of mass
    void ApplyIslandImpulse(uint32_t Island, const Mathematics::Axis3D& ImpulseNs, const Mathematics::Axis3D& WorldPointMeters) noexcept;
    void AssignIslandVelocity(uint32_t Island, const Mathematics::Axis3D& Linear, const Mathematics::Axis3D& Angular) noexcept;
    [[nodiscard]] const std::vector<FractureIslandReading>& InspectIslands() const noexcept { return Islands; }

    [[nodiscard]] bool                                       QueryLoaded() const noexcept;
    [[nodiscard]] const std::vector<FractureBodyTransformPose>& InspectBodyStates() const noexcept;
    [[nodiscard]] const std::vector<FractureBondCondition>&          InspectBondStates() const noexcept;
    [[nodiscard]] FractureSimulationTelemetry                InspectTelemetry() const noexcept;
    [[nodiscard]] const PhysicsExtension&                    InspectPhysics() const noexcept;
    [[nodiscard]] PhysicsExtension&                          AccessPhysics() noexcept;

private:
    void               RefreshSnapshots() noexcept;
    [[nodiscard]] bool LoadCohesiveIslands(const GeometrySpace::Fracture::FracturePartitionResult& Partition);
    [[nodiscard]] bool FormIslandBody(FractureIslandReading& Island) noexcept;
    [[nodiscard]] std::vector<std::vector<uint32_t>> GroupFragments(const std::vector<uint32_t>& Candidates) const;

    PhysicsExtension                        Physics         {};
    FractureSimulationParameters            ActiveParams    {};
    RigidBodyToken                          GroundToken     {};
    std::vector<FractureBodyTransformPose> BodyStates      {};
    std::vector<FractureBondCondition>          BondStates      {};
    std::vector<Mathematics::Axis3D>        InitialCentroids {};
    std::vector<FractureIslandReading>      Islands         {};
    std::vector<uint32_t>                   IslandOf        {};       // [idx] - Island carrying each fragment
    std::vector<CollisionHullToken>         FragmentHulls   {};       // [id]  - Precooked once, shared by every island the fragment ever joins
    std::vector<float>                      FragmentMassKg  {};       // [kg]
    bool                                    Loaded          = false;
};

} // namespace Frontier::SimulationSpace::PhysicsSpace
