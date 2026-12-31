/*============================================================================================================================================
                                                            BONDEDSTRUCTURE.H
============================================================================================================================================*/
// 🧩 Solver-neutral description of a jointed structure: measured units, joints, cables, canvas and skin panels. Any structure that fills it can be wrecked

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FracturePartitionTypes.h"
#include "Engine/GeometrySpace/Procedural/Nautical/ShipAlgebra.h"

#include <cstdint>
#include <span>
#include <string>
#include <vector>

namespace Frontier::SimulationSpace::StructuralSpace
{

using GeometrySpace::Nautical::Axis3;
using GeometrySpace::Nautical::RigidPlacement;
using GeometrySpace::Nautical::Turn4;

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

// Seasoned oak and pine: ordinary handbook figures.
namespace ShipTimber
{
inline constexpr double OakDensity = 760.0, PineDensity = 540.0;                                    // [kg/m^3]
inline constexpr double Young = 1.1e10, Shear = 7.7e8;                                              // [Pa] - Along the grain, longitudinal shear
inline constexpr double Tension = 5.5e7, Compression = 3.9e7, ShearStrength = 8.6e6;                // [Pa]
inline constexpr double HullEfficiency = 0.42, RibEfficiency = 0.78, SparEfficiency = 0.86;         // [-]  - What treenail holes, butts and scarfs leave of clear timber
inline constexpr double Weibull = 6.5;                                                              // [-]  - Scatter of strength between nominally equal members
inline constexpr double Hemp = 3.0e8, HempStrength = 7.0e7;                                         // [Pa] - Laid rope
} // namespace ShipTimber

inline constexpr double SeaDensity = 1025.0; // [kg/m^3]
inline constexpr double Gravity    = 9.81;   // [m/s^2]

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class StructuralRegion : uint8_t { Skin, Keel, Deck, Transom, Mast, Yard, Bowsprit, Prow, Bulkhead, Rudder, Boom };

struct StructuralUnit
{
    Axis3            Centre  {};                          // [m]      - Rest-space centre of mass
    double           Mass    = 1.0;                       // [kg]     - Timber, fittings and stowed ballast
    double           Volume  = 0.0;                       // [m^3]    - Solid timber volume
    double           Turning = 1.0;                       // [kg*m^2] - Scalar moment of inertia
    double           Reach   = 0.3;                       // [m]      - Contact radius
    Axis3            PanelNormal {};                      // [-]      - Outward normal of the skin carried by this unit
    double           PanelArea = 0.0, PanelRise = 0.0;    // [m^2], [m]
    StructuralRegion Region  = StructuralRegion::Skin;
    std::string      Name    {};                          // [-]      - Heaviest cell that joined the unit
};

struct StructuralJoint
{
    uint32_t A = 0u, B = 0u;                              // [idx]    - Units held together
    Axis3    Place  {};                                   // [m]      - Centre of the crossing section
    Axis3    Normal { 1.0, 0.0, 0.0 };                    // [-]      - From A toward B
    double   Area = 0.0, Bend = 0.0;                      // [m^2], [m^4]
    double   Depth = 0.05, Long = 0.55;                   // [m]      - Extreme fibre distance, elastic length
    double   Strength = 0.5;                              // [-]      - Weibull draw times workmanship efficiency
    bool     Bolted = false;
    std::vector<uint32_t> Crossing {};                    // [idx]    - Timbers that run through the joint and tear when it dies
};

struct StructuralCable { uint32_t A = 0u, B = 0u; Axis3 EndA {}, EndB {}; double Rest = 1.0, Section = 0.0; uint32_t Strand = 0u; };
struct CanvasLoad { double Area = 0.0; std::vector<uint32_t> Units {}; };

struct BreakSite
{
    enum class SiteCategory : uint8_t { Hull, Mast, Bowsprit };
    std::string           Label    {};
    SiteCategory          Category = SiteCategory::Hull;
    double                X        = 0.0;                 // [m]
    std::vector<uint32_t> Joints   {};
    double                Area     = 0.0;                 // [m^2]
    double                Capacity = 0.0;                 // [kN*m]  - Bending moment the section carries
};

struct BondedStructure
{
    std::vector<StructuralUnit>  Units  {};
    std::vector<StructuralJoint> Joints {};
    std::vector<StructuralCable> Cables {};
    std::vector<CanvasLoad>      Canvas {};
    std::vector<BreakSite>       Sites  {};
    std::vector<uint32_t>        UnitOfCell {};           // [idx]   - Unit carrying each rendered cell
    double Length = 1.0, Breadth = 1.0, Draft = 1.0, Freeboard = 1.0; // [m]
    double Displacement = 0.0, Ballast = 0.0;             // [kg]

    [[nodiscard]] Axis3 HoldPlace() const noexcept { return { -Length * 0.12, 0.0, -Draft * 0.35 }; } // Powder store
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Mean hydrostatic head over a panel of the given height whose centre lies Dip metres below the surface.
[[nodiscard]] constexpr double PressureHead(double Dip, double Rise) noexcept
{
    const double h = Rise / 2.0;
    return Dip >= h ? Dip : Dip <= -h ? 0.0 : ((Dip + h) * (Dip + h)) / (2.0 * Rise);
}

// Units still joined through living joints, labelled by island.
[[nodiscard]] std::vector<uint32_t> LabelIslands(const BondedStructure& Structure, std::span<const uint8_t> JointAlive);

// Hand a structure to the engine's fracture runner: one convex fragment per unit, one bond per joint.
[[nodiscard]] GeometrySpace::Fracture::FracturePartitionResult ConvertToPartition(const BondedStructure& Structure, std::span<const std::vector<Axis3>> UnitPoints);

} // namespace Frontier::SimulationSpace::StructuralSpace
