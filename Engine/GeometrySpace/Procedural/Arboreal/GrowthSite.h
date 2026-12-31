/*============================================================================================================================================
                                                               GROWTHSITE.H
============================================================================================================================================*/
// 🧩 The place one tree grows: its limbs, individual character, buttress lobes, occupied space and ground; shared by all growth rules

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthConfiguration.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LimbNetwork.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

#include <cstdint>
#include <span>
#include <unordered_map>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Lobes are drawn once and read by both the buttress relief and the root rules, so roots leave the bole along its ridges
struct ButtressLobe
{
    float Azimuth      = 0.0f; // [rad] - Compass direction of the ridge
    float Prominence   = 1.0f; // [-]   - Relative ridge strength
    float AngularWidth = 0.4f; // [rad] - Half-width of the ridge
};

struct IndividualCharacter
{
    float    TreeHeight     = 1.0f; // [m]   - Tip elevation of the leading bole; written by BoleGrowth
    float    BoleRadius     = 0.1f; // [m]   - Wood radius above the basal flare; written by BoleGrowth
    float    LeanAzimuth    = 0.0f; // [rad] - Direction the bole leans
    float    LightAzimuth   = 0.0f; // [rad] - Direction of the canopy gap the crown reaches for
    float    LightBias      = 0.0f; // [0-1] - Strength of that reach
    uint32_t AsymmetrySeed  = 0u;   // [-]   - Seed of the crown irregularity noise
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     CROWDING FIELD
//------------------------------------------------------------------------------------------------------------------------

// 📝 Sparse occupancy lattice. Growing limbs steer away from wood that is already there, which spaces the crown naturally
class CrowdingField
{
public:
    void Deposit(Axis3D Position, float Weight);

    // Evaluate the unnormalised direction leading away from nearby wood; magnitude grows with crowding.
    [[nodiscard]] Axis3D EvaluateRepulsion(Axis3D Position) const noexcept;

private:
    struct OccupiedCell
    {
        Axis3D WeightedPosition {};     // [m·w] - Σ position × weight
        float  Weight           = 0.0f; // [w]   - Σ weight
    };

    static constexpr float CellExtent = 0.55f; // [m] - Edge length of one lattice cell

    std::unordered_map<uint64_t, OccupiedCell> Cells {}; // [-] - Occupied cells keyed by packed lattice coordinates
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      LIMB TRACING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Bending rates act per metre of growth. Positive lift turns a limb skyward, negative lift lets it sag.
struct TropismProfile
{
    float Sinuosity         = 12.0f; // [°/m] - Smooth heading drift
    float Wavelength        = 1.2f;  // [m]   - Distance over which the drift reverses
    float CrookDensity      = 0.0f;  // [1/m] - Expected elbow crooks (lost leader shoots)
    float CrookAngle        = 28.0f; // [°]   - Sharpness of an elbow
    float ProximalLift      = 0.0f;  // [°/m] - Bending near the support
    float MedialLift        = 0.0f;  // [°/m] - Bending halfway
    float DistalLift        = 0.0f;  // [°/m] - Bending at the tip
    float Plagiotropism     = 0.0f;  // [1/m] - Relaxation toward the horizontal plane
    float CrowdingAvoidance = 14.0f; // [°/m] - Steering away from occupied space
    float InsertionRecoil   = 0.0f;  // [0-1] - Counter-bend wherever a lateral leaves
};

struct PlannedDeflection
{
    float ArcLength = 0.0f; // [m]   - Position of the bend
    float Angle     = 0.0f; // [rad] - Size of the bend
    float Azimuth   = 0.0f; // [rad] - Direction of the bend around the heading
};

struct LimbTracing
{
    Axis3D                             Origin      {};                   // [m] - First station
    Axis3D                             Heading     { 0.0f, 0.0f, 1.0f }; // [-] - Initial unit heading
    float                              Length      = 1.0f;               // [m] - Path length
    float                              StepLength  = 0.15f;              // [m] - Station spacing
    float                              Clearance   = 0.35f;              // [m] - Minimum height kept above ground; negative disables
    TropismProfile                     Tropism     {};                   // [-] - Bending behaviour
    std::span<const PlannedDeflection> Deflections {};                   // [-] - Bends at known positions, sorted by ArcLength
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       GROWTH SITE
//------------------------------------------------------------------------------------------------------------------------

class GrowthSite
{
public:
    // ⚠️ Both references must outlive the site; TreeConstruction owns them for the duration of one build
    GrowthSite(const TreeSpecies& SpeciesDefinition, const GrowthConfiguration& GrowthSettings);

    const TreeSpecies&         Species;       // [-] - Definition being grown
    const GrowthConfiguration& Configuration; // [-] - Constrained settings
    LimbNetwork                Limbs         {};
    CrowdingField              Crowding      {};
    IndividualCharacter        Character     {};
    std::vector<ButtressLobe>  ButtressLobes {};

    [[nodiscard]] float EvaluateGround(float X, float Y) const;

    // Evaluate the distance from pith to bark at the foot of the bole, including buttress and swelling reliefs.
    [[nodiscard]] float EvaluateFootRadius(float Azimuth, float Elevation) const noexcept;

    // Evaluate how far the crown reaches toward Azimuth at Elevation relative to a symmetric crown (≈ 0.5 – 1.5).
    [[nodiscard]] float EvaluateIrregularity(float Azimuth, float Elevation, float Strength) const noexcept;

    // Walk a limb path step by step under tropisms, wander, crooks, crowding and ground clearance.
    [[nodiscard]] std::vector<Axis3D> TraceLimbPath(const LimbTracing& Tracing, GrowthRandom Random) const;
};

} // namespace Frontier::GeometrySpace::Arboreal
