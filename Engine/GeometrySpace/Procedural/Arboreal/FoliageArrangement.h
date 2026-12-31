/*============================================================================================================================================
                                                            FOLIAGEARRANGEMENT.H
============================================================================================================================================*/
// 🧩 Places leaves on living shoots by phyllotaxis and light: shaded leaves are shed, sunlit leaves turn toward the sky

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LimbSurfaceWelder.h"

#include <cstdint>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      EXPOSURE FIELD
//------------------------------------------------------------------------------------------------------------------------

// 📝 Leaf-area lattice evaluated with Beer-Lambert extinction. Drives leaf shedding and tint, and is exported per vertex
class ExposureField
{
public:
    ExposureField(Axis3D Minimum, Axis3D Maximum);

    void Deposit(Axis3D Position, float LaminaArea) noexcept;

    // Diffuse deposited area into neighbouring cells; call once after the final Deposit.
    void Finalize();

    // Evaluate the cosine-weighted share of the sky visible from Position in [0, 1].
    [[nodiscard]] float EvaluateExposure(Axis3D Position) const noexcept;

private:
    [[nodiscard]] std::size_t LocateCell(int32_t X, int32_t Y, int32_t Z) const noexcept
    {
        return static_cast<std::size_t>(X) + static_cast<std::size_t>(CountX) * (static_cast<std::size_t>(Y) + static_cast<std::size_t>(CountY) * static_cast<std::size_t>(Z));
    }

    Axis3D             Origin     {};     // [m]   - Lattice corner
    float              CellExtent = 0.5f; // [m]   - Cell edge length
    int32_t            CountX     = 1;    // [cnt] - Cells along X
    int32_t            CountY     = 1;    // [cnt] - Cells along Y
    int32_t            CountZ     = 1;    // [cnt] - Cells along Z
    std::vector<float> Extinction {};     // [1/m] - Extinction coefficient per cell
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr std::size_t FoliageTriangleCeiling = 6000000u; // [cnt] - Largest foliage budget of one tree

struct FoliagePlan
{
    std::vector<LeafSite> Leaves   {}; // [-] - Every leaf that survived shading, ready for ILeafBlueprint
    std::vector<LeafSite> Clusters {}; // [-] - Insertions of fruit clusters, ready for IFruitBlueprint
};

// Arrange leaves on all living shoots that reached the surface, then write sky exposure into the wood vertices.
[[nodiscard]] FoliagePlan ArrangeFoliage(
    const GrowthSite&        Site,
    const LimbSurfaceWelder& Welder,
    const SurfaceResolution& Resolution,
    PolygonSurface&          Wood,
    GrowthRandom             Random);

} // namespace Frontier::GeometrySpace::Arboreal
