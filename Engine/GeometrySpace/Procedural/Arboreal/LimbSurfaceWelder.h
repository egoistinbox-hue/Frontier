/*============================================================================================================================================
                                                            LIMBSURFACEWELDER.H
============================================================================================================================================*/
// 🧩 Lofts the limb network into one closed quad surface: every lateral grows out of an opening cut into its support

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"

#include <cstdint>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SurfaceResolution
{
    float    SectionScale    = 1.0f;   // [-]   - Multiplier on columns around a limb
    float    SpacingScale    = 1.0f;   // [-]   - Multiplier on the distance between rings
    uint32_t MinimumSections = 4u;     // [cnt] - Columns of the thinnest shoot
    float    ReliefCutoff    = 0.009f; // [m]   - Limbs slimmer than this stay smooth
    float    LeafResolution  = 1.0f;   // [0-1] - Passed to ILeafBlueprint
    float    LeafShare       = 1.0f;   // [0-1] - Share of leaves kept; survivors grow to keep crown cover
};

[[nodiscard]] SurfaceResolution ResolveSurfaceResolution(DetailTier Detail) noexcept;

struct WeldStatistics
{
    uint32_t WeldedJunctions    = 0u; // [cnt] - Laterals sharing vertices with their support
    uint32_t FreestandingLimbs  = 0u; // [cnt] - Separate closed surfaces (knees, laterals without room for an opening)
    uint32_t RetiredLimbs       = 0u; // [cnt] - Limbs too short to leave their support
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    LIMB SURFACE WELDER
//------------------------------------------------------------------------------------------------------------------------

// 📝 How one limb is lofted
//
//      ring k+1  o---o---o---o---o---o      Rings follow the pith; columns turn around it.
//                |   |  .-'''-.  |   |      For each lateral a block of cells is removed and the block boundary is
//      ring k    o---o /       \ o---o      pulled onto the ellipse where the lateral pierces the bark.
//                |   |(  loop   )|   |      The loop becomes ring 0 of the lateral; curved collar rings carry the
//      ring k-1  o---o \       / o---o      surface over tangentially, so no edge is ever left open.
//                |   |  '-...-'  |   |
//
class LimbSurfaceWelder
{
public:
    LimbSurfaceWelder(const GrowthSite& GrowingSite, const SurfaceResolution& Settings, PolygonSurface& Destination);

    // Loft every limb. Supports precede laterals in the network, so one forward sweep is sufficient.
    WeldStatistics WeldNetwork();

    // Report limbs that never reached the surface; foliage on them must be skipped.
    [[nodiscard]] bool QueryRetired(uint32_t LimbIndex) const noexcept { return Junctions[LimbIndex].RetiredCondition; }

private:
    struct SectionBasis
    {
        Axis3D Centre   {};     // [m] - Pith position
        Axis3D Tangent  {};     // [-] - Growth direction
        Axis3D Normal   {};     // [-] - Section direction at θ = 0
        Axis3D Binormal {};     // [-] - Section direction at θ = π/2
        float  Radius   = 0.0f; // [m] - Wood radius including termination and collar flare
        float  Aspect   = 1.0f; // [-] - Stretch along Normal
    };

    struct SectionPoint
    {
        Axis3D Position     {};     // [m]   - Point on the relief surface
        Axis3D PatternPoint {};     // [m]   - Seamless pattern coordinates
        float  Cavity       = 0.0f; // [0-1] - Furrow depth
        float  Exfoliation  = 0.0f; // [0-1] - Shed bark
        float  Sheath       = 0.0f; // [0-1] - Living crownshaft
        float  Char         = 0.0f; // [0-1] - Fire scar
    };

    // Where a lateral pierces the bark of its support
    struct PiercedEllipse
    {
        float CentreArc   = 0.0f; // [m]   - Along the support
        float CentreAngle = 0.0f; // [rad] - Around the support
        float HalfArc     = 0.0f; // [m]   - Semi-axis along the support
        float HalfAngle   = 0.0f; // [rad] - Semi-axis around the support
        float Clearance   = 0.0f; // [m]   - Arc length along the lateral at which it is fully outside
        float ExitArc     = 0.0f; // [m]   - Arc length along the lateral at which its pith crosses the bark
        float Radius      = 0.0f; // [m]   - Lateral radius at the exit
    };

    struct SupportOpening
    {
        uint32_t       LateralIndex = 0u; // [idx] - Limb that will grow out of it
        PiercedEllipse Ellipse      {};   // [-]   - Ideal outline
        uint32_t       FirstRing    = 0u; // [idx] - Lower boundary ring
        uint32_t       FinalRing    = 0u; // [idx] - Upper boundary ring
        uint32_t       FirstColumn  = 0u; // [idx] - Left boundary column
        uint32_t       ColumnCount  = 0u; // [cnt] - Removed cells per row
    };

    struct JunctionLoop
    {
        std::vector<uint32_t> Vertices         {};        // [idx] - Opening boundary, counter-clockwise about the lateral
        float                 StartArc         = 0.0f;    // [m]   - Arc length of the first own ring
        bool                  RetiredCondition = false;   // [-]   - Limb never leaves its support
    };

    [[nodiscard]] SectionBasis EvaluateBasis(uint32_t LimbIndex, float ArcLength) const noexcept;
    [[nodiscard]] SectionPoint EvaluateSection(uint32_t LimbIndex, const SectionBasis& Basis, float ArcLength, float θ, float ReliefWeight) const noexcept;
    [[nodiscard]] float        EvaluateSurfaceRadius(uint32_t LimbIndex, float ArcLength, float θ) const noexcept;
    [[nodiscard]] float        EvaluateMeanRadius(uint32_t LimbIndex, float ArcLength) const noexcept;
    [[nodiscard]] float        EstimateSections(float Radius) const noexcept;
    [[nodiscard]] float        EvaluateRefinement(uint32_t LimbIndex, float ArcLength) const noexcept;
    [[nodiscard]] Axis3D       EvaluatePigment(uint32_t LimbIndex, const SectionPoint& Point, float Radius) const noexcept;
    [[nodiscard]] bool         MeasurePiercing(uint32_t SupportIndex, uint32_t LateralIndex, PiercedEllipse& Ellipse) const noexcept;

    void     PrepareSectionNormals();
    void     WeldLimb(uint32_t LimbIndex);
    void     ScheduleRings(uint32_t LimbIndex, float StartArc);
    void     PlanOpenings(uint32_t LimbIndex);
    void     ScheduleSections(uint32_t LimbIndex, uint32_t InitialSections);
    void     PlaceOpenings();
    void     ConstructRings(uint32_t LimbIndex);
    void     ConstructCollar(uint32_t LimbIndex);
    void     BridgeRings();
    void     ReleaseOpenings();
    void     CloseProximalEnd(uint32_t LimbIndex);
    void     CloseDistalEnd(uint32_t LimbIndex);
    void     ZipRings(uint32_t LowerRing, uint32_t UpperRing);
    uint32_t AppendWoodVertex(uint32_t LimbIndex, const SectionPoint& Point, Axis3D Pigment, float θ, float ArcLength);

    [[nodiscard]] uint32_t QueryRingVertex(uint32_t RingIndex, uint32_t ColumnIndex) const noexcept
    {
        return RingVertices[RingOffsets[RingIndex] + ColumnIndex % RingSections[RingIndex]];
    }

    const GrowthSite&         Site;                      // [-]   - Tree being lofted
    const LimbNetwork&        Network;                   // [-]   - Its limbs
    SurfaceResolution         Resolution;                // [-]   - Active detail tier
    PolygonSurface&           Target;                    // [-]   - Wood surface under construction
    WeldStatistics            Statistics          {};    // [-]   - Junction counts
    std::vector<uint32_t>     LateralOffsets      {};    // [idx] - Laterals of every limb (contiguous regions)
    std::vector<uint32_t>     LateralIndices      {};    // [idx] - Laterals of every limb
    std::vector<Axis3D>       SectionNormals      {};    // [-]   - Twist-free section direction per station
    std::vector<JunctionLoop> Junctions           {};    // [-]   - Opening each limb grows out of

    // 📝 Working memory of the limb being lofted; reused to avoid thousands of small allocations
    std::vector<float>          RingArcs     {}; // [m]   - Arc length per ring
    std::vector<uint32_t>       RingSections {}; // [cnt] - Columns per ring
    std::vector<uint32_t>       RingOffsets  {}; // [idx] - Start of each ring inside the per-column buffers
    std::vector<uint32_t>       RingVertices {}; // [idx] - Surface vertex per ring and column
    std::vector<uint8_t>        CellVacancy  {}; // [-]   - 1 where an opening removed the cell above a ring vertex
    std::vector<uint32_t>       CornerClaims {}; // [idx] - Opening + 1 owning a ring vertex; interior vertices use ClaimedInterior
    std::vector<uint8_t>        RowReserved  {}; // [-]   - Rows that must keep a constant column count
    std::vector<SupportOpening> Openings     {}; // [-]   - Openings of this limb, widest first
    float                       StartPhase   = 0.0f; // [rad] - Rotation of ring 0 matching the opening loop
};

} // namespace Frontier::GeometrySpace::Arboreal
