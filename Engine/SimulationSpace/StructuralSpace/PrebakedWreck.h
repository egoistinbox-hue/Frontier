/*============================================================================================================================================
                                                              PREBAKEDWRECK.H
============================================================================================================================================*/
// 🧩 Shipwrecks resolved to static surfaces and colliders ahead of time, a compact binary codec, and the register of designated world locations

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/WreckConstruction.h"
#include "Engine/SimulationSpace/PhysicsSpace/PhysicsExtension.h"
#include "Engine/SimulationSpace/StructuralSpace/BondedStructureSolver.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"

#include <cstddef>
#include <map>
#include <span>

namespace Frontier::SimulationSpace::StructuralSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PrebakedSheet { Axis3 Tint {}; double Tatter = 0.0; std::vector<float> Points {}; }; // SheetSize² points, 3 lanes each
struct PrebakedRope { double Radius = 0.01; std::vector<float> Points {}; };                 // StrandPoints points, 3 lanes each

// Everything a world needs to show and collide with a wreck. No solver, no vessel package and no per-tick cost remain.
struct PrebakedWreck
{
    std::string                      Key {}, Name {}, Vessel {};
    TimberSurface                    Surface {};             // [m]   - Site space
    std::vector<PrebakedSheet>       Canvas  {};
    std::vector<PrebakedRope>        Ropes   {};
    std::vector<float>               Growth  {};             // [-]   - 8 per colony
    std::vector<Mathematics::Axis3D> HullVertices {};        // [m]   - Static collider, one convex hull per surviving group of timbers
    std::vector<uint32_t>            HullVertexCounts {};    // [cnt]
    Axis3                            Low {}, High {}, Centre {};
    uint32_t TimbersLost = 0u, TimbersTorn = 0u, FittingsLost = 0u, SectionCount = 1u;
};

struct WreckSite
{
    GeometrySpace::Nautical::WreckSpecification Specification {};
    Axis3                                       Place {};              // [m] - World position of the site origin
    double                                      HeadingDegrees = 0.0;  // [°] - Turn about +Z
    GeometrySpace::Nautical::GroundReader       Terrain {};            // [m] - World-space terrain; empty keeps the ground of the specification
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Settle, tear and resolve a wreck. Terrain is given in site space.
[[nodiscard]] PrebakedWreck BakeWreck(const GeometrySpace::Nautical::WreckSpecification& Specification, const GeometrySpace::Nautical::GroundReader& Terrain = {});

// Freeze the outcome of a baked structural event, so a known break location costs nothing at run time.
[[nodiscard]] PrebakedWreck BakeEventWreck(const VesselPackage& Vessel, const BondedStructure& Structure, const BakedStructuralEvent& Event, bool MagazineLit, const std::string& Key);

[[nodiscard]] std::vector<std::byte> EncodeWreck(const PrebakedWreck& Wreck);
[[nodiscard]] bool                   DecodeWreck(std::span<const std::byte> Bytes, PrebakedWreck& Out); // False on a foreign, truncated or damaged stream

// Wrecks placed at designated locations. Baking happens once, on first need or from a stored stream.
class WreckSiteRegister
{
public:
    uint32_t                           DesignateSite(WreckSite Site);
    [[nodiscard]] const PrebakedWreck& AcquireWreck(uint32_t Site);                          // Bakes when the site has no wreck yet
    [[nodiscard]] bool                 RestoreWreck(uint32_t Site, std::span<const std::byte> Bytes);
    void                               ReclaimWreck(uint32_t Site) { Wrecks.erase(Site); }   // Frees the surface; the site stays designated
    [[nodiscard]] bool                 QueryBaked(uint32_t Site) const { return Wrecks.contains(Site); }
    [[nodiscard]] std::vector<uint32_t> QueryWithin(const Axis3& Place, double Radius) const; // Nearest first
    [[nodiscard]] RigidPlacement       QueryPlacement(uint32_t Site) const;
    [[nodiscard]] const WreckSite&     InspectSite(uint32_t Site) const { return Sites[Site]; }
    [[nodiscard]] uint32_t             CountSites() const noexcept { return static_cast<uint32_t>(Sites.size()); }

    // Static Jolt compound at the designated placement.
    [[nodiscard]] PhysicsSpace::RigidBodyToken IssueCollider(uint32_t Site, PhysicsSpace::PhysicsExtension& Physics);

private:
    std::vector<WreckSite>            Sites  {};
    std::map<uint32_t, PrebakedWreck> Wrecks {};
};

} // namespace Frontier::SimulationSpace::StructuralSpace
