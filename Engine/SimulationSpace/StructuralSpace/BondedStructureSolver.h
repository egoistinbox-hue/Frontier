/*============================================================================================================================================
                                                         BONDEDSTRUCTURESOLVER.H
============================================================================================================================================*/
// 🧩 Engineering-grade offline solver: six-degree bonded units at true stiffness and mass, stability-limited explicit steps, orthotropic failure,
//    panel hydrostatics, orifice flooding, blast and shot, with a closed energy ledger. The result is baked and replayed

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/BondedStructure.h"

#include <array>
#include <functional>
#include <optional>

namespace Frontier::SimulationSpace::StructuralSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class StructuralEventCategory : uint8_t { Broadside, Magazine, Reef, BackBreaker, Squall };

struct StructuralEvent
{
    StructuralEventCategory Category  = StructuralEventCategory::Broadside;
    double                  Severity  = 0.7; // [0-1]
    double                  Condition = 0.8; // [0-1] - Share of sound-timber strength left
    double                  Duration  = 5.0; // [s]
    int64_t                 Seed      = 4;
    std::optional<double>   Fineness  {};    // [0-1] - Share of the stable step actually taken
};

struct ShotReading { double Time = 0.0; uint32_t Unit = 0u; Axis3 Place {}, Direction {}; double Entry = 0.0, Exit = 0.0, Absorbed = 0.0; }; // [m/s], [J]

inline constexpr std::array<const char*, 7u> EnergyLaneLabels { "Kinetic", "Strain", "Potential", "Damping", "Fracture", "Water", "External" };

struct StructuralEventReport
{
    double   RestUse = 0.0;        // [0-1] - Highest utilisation before the event
    double   Step = 0.0;           // [s]
    uint32_t Steps = 0u, Joints = 0u, Broken = 0u, Cables = 0u;
    double   Closure = 0.0;        // [-]   - Energy balance error
    double   PeakUse = 0.0, FirstFailure = -1.0;
    std::string FirstPlace { "none" };
    double   HeaviestIsland = 0.0; // [kg]
    uint32_t Islands = 0u;         // [cnt] - Pieces over 60 kg
};

// Baked destruction for a known event. Poses are stored per rendered cell, so playback needs neither the solver nor the structure.
struct BakedStructuralEvent
{
    double                Rate = 60.0;     // [Hz]
    uint32_t              ReadingCount = 0u, CellCount = 0u;
    std::vector<float>    Poses     {};    // [m], [-] - 7 per cell per reading: shift, turn
    std::vector<uint8_t>  Stress    {};    // [-]      - Utilisation per cell per reading, 255 = strength
    std::vector<float>    BreakTime {}, CableTime {};     // [s]
    std::vector<uint32_t> BreakJoint {}, CableStrand {};  // [idx]
    std::vector<ShotReading> Shots  {};
    std::vector<float>    Ledger    {};    // [J]      - 7 per reading, EnergyLaneLabels
    std::vector<float>    Flood     {}, Parted {};        // [0-1], [count]
    StructuralEventReport Report    {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class BondedStructureSolver
{
public:
    BondedStructureSolver(const BondedStructure& Structure, const StructuralEvent& Event);

    // Bake in slices, so an editor or a browser stays responsive. Returns false once every reading is recorded.
    void                               BeginRecording(double Rate);
    [[nodiscard]] bool                 RecordNext();
    [[nodiscard]] BakedStructuralEvent FinishRecording();

    // Convenience: record everything in one call. Progress may stop the bake early by returning false.
    [[nodiscard]] BakedStructuralEvent Solve(double Rate, const std::function<bool(double Share, uint32_t Broken, double Time)>& Progress = {});

    [[nodiscard]] double   QueryStep() const noexcept { return Step; }
    [[nodiscard]] double   QueryTime() const noexcept { return Time; }
    [[nodiscard]] uint32_t QueryBroken() const noexcept { return static_cast<uint32_t>(Baked.BreakJoint.size()); }
    [[nodiscard]] double   QueryShare() const noexcept { return ReadingGoal ? static_cast<double>(Baked.ReadingCount) / ReadingGoal : 0.0; }

private:
    static constexpr std::size_t Compartments = 7u, Levels = 24u;
    struct JointLane                                                      // Hot loop layout: everything one joint needs, contiguous
    {
        uint32_t A = 0u, B = 0u;
        Axis3    Ra {}, Rb {}, Normal {};                                 // [m]   - Arms and joint normal in each unit's own axes
        double   Kn = 0.0, Ks = 0.0, Kb = 0.0, Kt = 0.0, Cn = 0.0, Cb = 0.0;
        double   Area = 0.0, Bend = 0.0, Depth = 0.0, Strength = 1.0, Held = 0.0;
        Axis3    Slip {}, Spin {};                                        // Previous relative velocities, for the damping work
        bool     Alive = true;
    };
    struct UnitLane { Axis3 X {}; Turn4 Q {}; Axis3 V {}, W {}, F {}, M {}, G {}, H {}; };
    struct ContactPair { uint32_t A = 0u, B = 0u; double Rest = 0.0; };
    struct IncomingShot { double Time = 0.0, X = 0.0, Z = 0.0; };
    struct EnergyBalance { double Strain = 0.0, Damp = 0.0, Break = 0.0, Water = 0.0, External = 0.0, Kinetic = 0.0, Potential = 0.0; };

    void                 Prepare();
    void                 Integrate(bool Settling, bool Reading);
    void                 SolveJoints(bool Settling);
    void                 SolveCables(bool Settling, double& Strain);
    void                 ApplyLoads(double Span);
    void                 ApplyContact();
    void                 RelistContacts();
    void                 FireShot(const IncomingShot& Ball);
    void                 MeasureEnergy();
    [[nodiscard]] double SurfaceHeight(double x, double y) const noexcept;
    [[nodiscard]] std::array<double, Compartments> SettleFloodwater();

    BondedStructure           M;
    StructuralEvent           Event, Active;
    double                    Step = 1.0e-4, Time = 0.0, Gain = 0.0, BlastTime = 0.0, Worst = 0.0, RestUse = 0.0, StartEnergy = 0.0, WaterBefore = 0.0, FirstTime = -1.0, PeakUse = 0.0, OpeningEnergy = 0.0;
    uint32_t                  Steps = 0u, ReadingGoal = 0u;
    std::vector<UnitLane>     Units  {};
    std::vector<JointLane>    Joints {};
    std::vector<uint8_t>      RopeIntact {};
    std::vector<double>       Holed {};
    std::vector<float>        Peak {};
    std::vector<uint32_t>     Island {}, IslandSize {}, Compartment {};
    std::array<double, Compartments>                     Flooded {};
    std::array<std::array<double, Levels>, Compartments> Capacity {};
    std::vector<ContactPair>  Pairs {};
    std::vector<IncomingShot> Balls {};
    std::size_t               NextShot = 0u;
    bool                      Fresh = true;
    std::string               FirstPlace { "none" };
    EnergyBalance             E {};
    GeometrySpace::Fracture::DeterministicRandomStream Random;
    BakedStructuralEvent      Baked {};
};

} // namespace Frontier::SimulationSpace::StructuralSpace
