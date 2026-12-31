/*============================================================================================================================================
                                                              LOOSEPLASTIC.H
============================================================================================================================================*/
// 🧩 Drapes tarpaulin and polythene over a finished assembly with the engine XPBD solver, wind pressure, tears and real anchors

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"
#include "Engine/SimulationSpace/Deformable/XpbdConstraintSolver.h"

#include <array>
#include <vector>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PlasticPoint
{
    Axis3D         Position     {};       // [m]
    Axis3D         Normal       {};       // [-]
    Axis3D         Pigment      {};       // [0-1]
    float          Along        = 0.0f;   // [m] - Material coordinate
    float          Across       = 0.0f;   // [m] - Material coordinate
    float          EdgeDistance = 0.0f;   // [m] - Distance to the cut or hemmed border
    float          BorderRun    = 0.0f;   // [m] - Position along the nearest border, for eyelets
    float          Weathering   = 0.0f;   // [0-1]
    uint32_t       Component    = 0u;     // [idx]
    FinishCategory Finish       = FinishCategory::WovenTarpaulin;
};

struct PlasticStatistics
{
    uint32_t ParticleCount      = 0u;     // [cnt]
    uint32_t ConstraintCount    = 0u;     // [cnt] - Stretch, shear and bending constraints
    uint32_t AnchoredCount      = 0u;     // [cnt] - Particles held by battens, ballast, nails or eyelets
    float    LargestAnchorDrift = 0.0f;   // [m]   - Movement of any anchored particle since construction
    float    DeepestContact     = 0.0f;   // [m]   - Deepest particle inside a rigid component after contact
    float    LargestStretch     = 0.0f;   // [-]   - Largest structural strain
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      LOOSE PLASTIC
//------------------------------------------------------------------------------------------------------------------------

class LoosePlastic
{
public:
    explicit LoosePlastic(const BuildingAssembly& Assembly);

    // Advance the drape by one displayed interval. Wind is the mean speed [m/s]; Gust adds turbulent amplitude [m/s].
    void Advance(float Δt, float Wind, float Gust);

    // Run the drape with strong damping so generation returns a rested shape.
    void Settle(uint32_t IntervalCount, float Wind);

    // Rebuild the smoothed surface from the particles.
    void PublishSurface();

    [[nodiscard]] PlasticStatistics Measure() const;

    std::vector<PlasticPoint> Points     {}; // [-]   - Smoothed surface, refreshed by PublishSurface
    std::vector<uint32_t>     Triangles  {}; // [idx] - Fixed topology
    std::vector<Axis3D>       CordEnds   {}; // [m]   - Pairs: tie point, sheet corner

private:
    using DeformableBody = SimulationSpace::Deformable::DeformableBody;

    struct Collider
    {
        OrientedBlock Block     {};      // [m]   - In solver axes
        int           RoundAxis = -1;    // [idx]
    };

    struct OverlapEntry
    {
        uint32_t                Point     = 0u; // [idx] - Particle of the upper sheet
        uint32_t                Lower     = 0u; // [idx] - Sheet beneath
        std::array<uint32_t, 4> Corners   {};   // [idx] - Particles of the covering cell
        std::array<float, 4>    Weights   {};   // [-]   - Bilinear weights
        float                   Clearance = 0.0f; // [m]
    };

    struct SheetBody
    {
        DeformableBody                       Body       {};
        std::vector<std::array<uint32_t, 4>> Cells      {}; // [idx] - Particle loops
        std::vector<Axis3D>                  Material   {}; // [m]   - Along, across, border distance
        std::vector<std::array<uint32_t, 2>> Edges      {}; // [idx] - Unique structural edges
        std::vector<OverlapEntry>            Overlaps   {};
        std::vector<Axis3D>                  Pressure   {}; // [m/s²] - Wind acceleration of the current interval
        std::vector<uint8_t>                 Rested     {}; // [-]    - Touched a collider in the previous interval
        std::vector<std::array<uint32_t, 2>> Cords      {}; // [idx]  - Tie particle, corner particle
        std::vector<Axis3D>                  Normals    {}; // [-]    - Particle normals, solver axes
        float                                Density    = 0.2f; // [kg/m²]
        uint32_t                             SheetIndex = 0u;
        uint32_t                             FirstPoint = 0u;   // [idx] - Into Points
        std::vector<std::array<uint32_t, 4>> CellEdges  {}; // [idx] - Edge ordinals per cell
        std::vector<uint32_t>                EdgeRests  {}; // [idx] - Distance constraint of each structural edge
        uint32_t                             FirstTriangle = 0u; // [idx] - Into Triangles
        uint32_t                             FinalTriangle = 0u; // [idx]
        float                                Buckle     = 1.0f; // [-] - Share of sub-cell buckling the material shows
    };

    [[nodiscard]] Axis3D EnterSolver(Axis3D World) const noexcept; // z-up world to the y-up, wind-aligned solver axes
    [[nodiscard]] Axis3D LeaveSolver(Axis3D Solver) const noexcept;
    void                 ConstructColliders(const BuildingAssembly& Assembly);
    void                 ConstructSheet(const BuildingAssembly& Assembly, uint32_t SheetIndex);
    void                 ConstructOverlaps(const BuildingAssembly& Assembly);
    void                 EvaluatePressure(SheetBody& Sheet, float Δt, float Wind, float Gust, SheetDuty Duty);
    void                 ProjectContacts(SheetBody& Sheet, float h, bool MidpointCondition);
    [[nodiscard]] bool   ResolvePenetration(Axis3D& Point, float Radius) const noexcept;

    std::vector<SheetBody>             Bodies       {};
    std::vector<SheetDuty>             Duties       {};
    std::vector<Collider>              Colliders    {};
    std::vector<std::vector<uint32_t>> Atlas        {}; // [idx] - Colliders per lattice cell
    std::array<int, 3>                 AtlasCount   {}; // [cnt]
    Axis3D                             AtlasLow     {}; // [m]
    float                              HeadingC     = 0.5f;   // [-] - Wind heading cosine
    float                              HeadingS     = 0.866f; // [-] - Wind heading sine
    float                              ElapsedTime  = 0.0f;   // [s]
};

} // namespace Frontier::GeometrySpace::Structural
