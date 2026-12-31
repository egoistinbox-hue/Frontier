/*============================================================================================================================================
                                                            RIGGINGDYNAMICS.H
============================================================================================================================================*/
// 🧩 Sails and ropes of a vessel as engine XPBD bodies: wind pressure, slack ropes, parting under load and wet drag, following any set of moving cells

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/SimulationSpace/Deformable/DeformableTypes.h"
#include "Engine/SimulationSpace/Fluid/OceanSpectrum.h"

#include <functional>
#include <span>
#include <vector>

namespace Frontier::SimulationSpace::Deformable
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// 💡 Nothing here integrates cloth or rope itself. Every sheet and every parted rope is a DeformableBody stepped by XpbdConstraintSolver
class RiggingDynamics
{
public:
    static constexpr uint32_t SheetSize    = 15u; // [count] - Mass points along each side of a sail
    static constexpr uint32_t StrandPoints = 9u;  // [count] - Points along a rope

    // Placement is read every step: one rigid placement per structural cell. It must outlive this unit.
    RiggingDynamics(const GeometrySpace::Nautical::VesselPackage& Vessel, const std::vector<GeometrySpace::Nautical::RigidPlacement>& Placement);

    void Step(double Δt, double Time, const Fluid::OceanSpectrum* Sea, double ExtraDamping = 0.0);
    void Sever(uint32_t Strand, double At = 0.5);             // Part a rope; one end stays made fast and the rest hangs from it
    void Reattach(std::span<const uint32_t> BodyOfCell);      // Ropes that span two bodies become live
    void Release(const std::function<bool(uint32_t Cell)>& Lost); // Canvas lets go of cells that no longer exist
    void CarrySheets();                                       // Start every sheet from where its head now hangs, which is what a wreck needs

    [[nodiscard]] bool DrainStrandsChanged() noexcept { const bool Changed = StrandsChanged; StrandsChanged = false; return Changed; }

    std::vector<float>             Points      {}; // [m] - SheetSize² points per sail, 4 lanes each
    std::vector<float>             StrandLanes {}; // [m] - (StrandPoints + 1) texels per rope: points with a space marker (1 rest, 2 world), then cell, radius, order
    GeometrySpace::Nautical::Axis3 Wind        { 7.0, 4.0, 0.0 }; // [m/s]
    double                         Gust        = 0.0;             // [-]
    double                         CanvasLoadN = 0.0;             // [N] - Summed pressure on every sail
    uint32_t                       PartedCount = 0u;
    std::function<double(double, double)> Ground {};              // [m] - Terrain under wrecked canvas

private:
    struct SheetPin { uint32_t Point = 0u, Cell = 0u; GeometrySpace::Nautical::Axis3 Rest {}; bool Live = true; };
    struct PartedRope { uint32_t Strand = 0u, FirstPoint = 0u; bool HoldNear = true; };

    void StepSheets(double Δt, double Time, const Fluid::OceanSpectrum* Sea, double ExtraDamping);
    void StepStrands(double Δt, const Fluid::OceanSpectrum* Sea);
    void HangStrand(uint32_t Strand, const GeometrySpace::Nautical::Axis3& A, const GeometrySpace::Nautical::Axis3& B, double Slack, float Marker);

    const GeometrySpace::Nautical::VesselPackage*                Vessel    = nullptr;
    const std::vector<GeometrySpace::Nautical::RigidPlacement>*  Placement = nullptr;
    std::vector<DeformableBody>         Sheets    {}; // One woven sheet per sail
    std::vector<std::vector<SheetPin>>  Pins      {};
    DeformableBody                      Cordage   {}; // Every parted rope shares one body
    std::vector<PartedRope>             Parted    {};
    std::vector<uint8_t>                Severed   {}, Straying {};
    bool                                StrandsChanged = true;
};

} // namespace Frontier::SimulationSpace::Deformable
