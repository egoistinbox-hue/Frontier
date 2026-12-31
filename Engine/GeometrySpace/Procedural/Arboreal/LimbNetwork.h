/*============================================================================================================================================
                                                              LIMBNETWORK.H
============================================================================================================================================*/
// 🧩 Contiguous store of woody limbs (boles, boughs, twigs, roots) and their stations; the topology every growth rule writes into

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"

#include <cstdint>
#include <span>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr uint32_t AbsoluteBoundaryIndex = 0xFFFFFFFFu; // [idx] - Depth-0 sentinel: the limb is borne by the ground itself

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class LimbCategory : uint8_t
{
    Bole          = 0u, // [-] - Trunk or co-dominant stem
    Bough         = 1u, // [-] - Structural crown limb
    Twig          = 2u, // [-] - Leaf-bearing shoot
    SurfaceRoot   = 3u, // [-] - Exposed root running over the ground
    PropRoot      = 4u, // [-] - Stilt root arching from the bole to the ground
    AerialRoot    = 5u, // [-] - Root descending from a bough or along the bole
    Pneumatophore = 6u, // [-] - Breathing root ("knee") rising out of the ground
};

enum class LimbTermination : uint8_t
{
    Tapered = 0u, // [-] - Runs out into a pointed tip
    Rounded = 1u, // [-] - Closes in a dome (pneumatophores)
    Snapped = 2u, // [-] - Broken off with splintered wood
    Hollow  = 3u, // [-] - Broken off around a decayed cavity
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct LimbStation
{
    Axis3D Position  {};     // [m] - Pith position
    float  ArcLength = 0.0f; // [m] - Distance from the limb origin measured along the pith
    float  Radius    = 0.0f; // [m] - Wood radius before surface relief; written by VascularSolver
};

struct LimbSample
{
    Axis3D Position {};                   // [m] - Interpolated pith position
    Axis3D Heading  { 0.0f, 0.0f, 1.0f }; // [-] - Unit growth direction
    float  Radius   = 0.0f;               // [m] - Interpolated wood radius
};

struct Limb
{
    uint32_t        SupportIndex       = AbsoluteBoundaryIndex;    // [idx] - Limb that bears this one
    float           SupportArcLength   = 0.0f;                     // [m]   - Insertion position along the support
    uint32_t        FirstStation       = 0u;                       // [idx] - Start of the contiguous station region
    uint32_t        StationCount       = 0u;                       // [cnt] - Length of the contiguous station region
    LimbCategory    Category           = LimbCategory::Bough;      // [-]   - Anatomical classification
    LimbTermination Termination        = LimbTermination::Tapered; // [-]   - How the distal end closes
    uint8_t         RamificationOrder  = 0u;                       // [idx] - 0 = bole, +1 per branching tier
    bool            LeafBearingEnabled = false;                    // [-]   - Foliage is arranged along this limb
    float           PrescribedRadius   = 0.0f;                     // [m]   - Proximal radius; 0 lets the pipe model solve it
    float           TipRadius          = 0.0025f;                  // [m]   - Distal radius
    float           TaperExponent      = 1.0f;                     // [-]   - Shape of the prescribed taper (roots)
    float           SectionAspect      = 1.0f;                     // [-]   - Proximal height : width ratio of the cross-section
    uint64_t        StreamSalt         = 0ull;                     // [-]   - Stable identity for derived random streams
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      LIMB NETWORK
//------------------------------------------------------------------------------------------------------------------------

// 📝 A limb is always appended after its support, so reverse index order visits tips before the wood that bears them
class LimbNetwork
{
public:
    // Append one limb along Path (at least two points). Station arc lengths are measured here; radii start at zero.
    uint32_t AppendLimb(Limb Descriptor, std::span<const Axis3D> Path);

    [[nodiscard]] uint32_t                       QueryLimbCount() const noexcept { return static_cast<uint32_t>(Limbs.size()); }
    [[nodiscard]] const Limb&                    QueryLimb(uint32_t LimbIndex) const noexcept { return Limbs[LimbIndex]; }
    [[nodiscard]] std::span<const LimbStation>   ExtractStations(uint32_t LimbIndex) const noexcept;
    [[nodiscard]] std::span<LimbStation>         ExtractStations(uint32_t LimbIndex) noexcept;
    [[nodiscard]] float                          MeasureLength(uint32_t LimbIndex) const noexcept;

    // Interpolate position, heading and radius at an arc length with a C¹ cubic through the stations.
    [[nodiscard]] LimbSample                     EvaluateSample(uint32_t LimbIndex, float ArcLength) const noexcept;

    // Collect the limbs borne by every support as contiguous regions: laterals of L span [Offsets[L], Offsets[L + 1]).
    void CollectLaterals(std::vector<uint32_t>& Offsets, std::vector<uint32_t>& Laterals) const;

private:
    std::vector<Limb>        Limbs    {}; // [-] - Limb descriptors in growth order
    std::vector<LimbStation> Stations {}; // [-] - Stations of all limbs, one contiguous region per limb
};

} // namespace Frontier::GeometrySpace::Arboreal
