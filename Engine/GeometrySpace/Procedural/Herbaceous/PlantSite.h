/*============================================================================================================================================
                                                                PLANTSITE.H
============================================================================================================================================*/
// 🧩 The place one stand grows: water, ground, organ register, floating-space claims, and the tube and sheet primitives organs are built from

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <cstdint>
#include <span>
#include <unordered_map>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct OrganEntry
{
    OrganCategory Category   = OrganCategory::Lamina; // [-]   - Anatomical classification
    uint32_t      ShootIndex = 0u;                    // [idx] - Bearing shoot

    // 📝 Sheets carry one pigment per vertex. Renderers and mirrored sheets blend toward this one on the lower side
    Axis3D        Underside      {};     // [0-1] - Pigment of the lower side
    float         UndersideShare = 0.0f; // [0-1] - 0 = both sides alike, 1 = the lower side ignores the vertex pigment
};

struct TubeStation
{
    Axis3D Position {};     // [m]   - Axis position
    float  Radius   = 0.0f; // [m]   - Section radius
    Axis3D Pigment  {};     // [0-1] - Section pigment
};

// 📝 Bending accumulates toward the tip: Onset 1 bends evenly, higher values keep the foot straight
struct ArcProfile
{
    float    Length    = 1.0f; // [m]   - Path length
    float    Bend      = 0.0f; // [rad] - Total turn toward the ground
    float    Onset     = 1.6f; // [-]   - Concentration of the bend near the tip
    float    Sway      = 0.0f; // [rad] - Sideways wander
    uint32_t StepCount = 8u;   // [cnt] - Segments
};

// 📝 Departures from a round stem: the groove along a fern stipe, the three edges of a sedge culm, the flat stalk of an aroid
struct StemSection
{
    float    GrooveDepth = 0.0f;  // [-]   - Depth of the furrow on the upper side relative to the radius
    float    GrooveWidth = 0.55f; // [rad] - Half opening of that furrow
    float    Flatness    = 1.0f;  // [-]   - Extent along Facing relative to Sideways
    uint32_t EdgeCount   = 0u;    // [cnt] - Rounded edges, 3 = sedge
    float    EdgeRelief  = 0.0f;  // [-]   - Prominence of the edges relative to the radius
};

struct StandStatistics
{
    uint32_t ShootCount       = 0u;   // [cnt] - Individuals
    uint32_t LaminaCount      = 0u;   // [cnt] - Leaves, pads and fronds
    uint32_t BloomCount       = 0u;   // [cnt] - Flowers, spikes and plumes
    uint32_t StemTriangles    = 0u;   // [cnt] - Closed tubes and stools
    uint32_t FoliageTriangles = 0u;   // [cnt] - Laminae and petals
    float    WaterElevation   = 0.0f; // [m]   - Water surface used by the build
    float    Height           = 0.0f; // [m]   - Highest point above ground
    float    Spread           = 0.0f; // [m]   - Mean horizontal diameter
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       PLANT SITE
//------------------------------------------------------------------------------------------------------------------------

// Blend living tissue into dead tissue beyond the living share of a blade.
[[nodiscard]] Axis3D WitherToward(const LaminaSite& Leaf, Axis3D Living, float Fraction) noexcept;

// Tilt a pose away from Axis toward Radial; the upper side keeps facing the axis.
[[nodiscard]] LeafBasis FormulateTilted(Axis3D Origin, Axis3D Axis, Axis3D Radial, float Opening) noexcept;

class PlantSite
{
public:
    // ⚠️ Both references must outlive the site; StandConstruction owns them for the duration of one build
    PlantSite(const PlantSpecies& SpeciesDefinition, const StandConfiguration& StandSettings);

    const PlantSpecies&       Species;            // [-] - Definition being grown
    const StandConfiguration& Configuration;      // [-] - Constrained settings
    PolygonSurface            Stems          {};  // [-] - Closed tubes, stools and pods
    PolygonSurface            Foliage        {};  // [-] - Open two-sided sheets
    std::vector<OrganEntry>   Organs         {};  // [-] - Indexed by SurfaceVertex::LimbIndex
    StandStatistics           Statistics     {};
    float                     WaterElevation = 0.0f; // [m]   - Water surface; equals the ground where the site is dry
    float                     Resolution     = 1.0f; // [0-1] - Geometric resolution of the active detail tier
    float                     EdgeTarget     = 0.0030f; // [m] - Preferred edge length of leaf tissue at the active tier

    [[nodiscard]] float    EvaluateGround(float X, float Y) const;
    [[nodiscard]] float    MeasureDepth(Axis3D Position) const;
    [[nodiscard]] uint32_t RegisterOrgan(OrganCategory Category, uint32_t ShootIndex);

    // Scale a hero-tier segment count to the active tier.
    [[nodiscard]] uint32_t ResolveSegments(uint32_t HeroCount, uint32_t Minimum) const noexcept;

    // Divide an extent so that edges stay near EdgeTarget. Coarseness above 1 permits longer edges.
    [[nodiscard]] uint32_t ResolveDivisions(float Extent, uint32_t Minimum, uint32_t Maximum, float Coarseness = 1.0f) const noexcept;

    // Claim a disc of open water near Wanted. Overlaps are avoided where space allows; Layer grows when pads must stack.
    [[nodiscard]] Axis3D ClaimWaterSurface(Axis3D Wanted, float Radius, GrowthRandom& Random);

    // Claim a small disc of the water film. Refuses overlaps, so floating plants form a single packed layer across all rules.
    [[nodiscard]] bool ClaimFilm(Axis3D Position, float Radius);

    // Choose the pigment of one leaf. Age 0 = newest, 1 = oldest. Withering receives the dead share of the blade.
    [[nodiscard]] Axis3D SelectLaminaPigment(float Age, GrowthRandom& Random, float& Withering) const noexcept;

    // Walk a stem or midrib that bends toward the ground. Returns StepCount + 1 poses.
    [[nodiscard]] static std::vector<LeafBasis> TraceArc(const LeafBasis& Start, const ArcProfile& Arc, GrowthRandom& Random);

    // Loft a closed tube with rounded ends through at least two stations.
    void ConstructTube(std::span<const TubeStation> Stations, uint32_t SideCount, uint32_t OrganIndex);

    // Loft a closed stem with a shaped section. Facing of every pose marks the upper side of the section.
    void ConstructSectionedStem(
        std::span<const LeafBasis> Poses,
        std::span<const float>     Radii,
        std::span<const Axis3D>    Pigments,
        const StemSection&         Section,
        uint32_t                   SideCount,
        uint32_t                   OrganIndex);

    // Append one sheet vertex. Exposure is written later by the light solve.
    uint32_t AppendSheetVertex(Axis3D Position, Axis3D Pigment, Arboreal::UVAxes Parameter, uint32_t OrganIndex);

private:
    struct WaterClaim
    {
        Axis3D   Centre {};     // [m]   - Pad centre
        float    Radius = 0.0f; // [m]   - Pad radius
        uint32_t Layer  = 0u;   // [idx] - Stacking order above the water film
    };

    struct FilmClaim
    {
        float X      = 0.0f; // [m] - Centre
        float Y      = 0.0f; // [m] - Centre
        float Radius = 0.0f; // [m] - Footprint
    };

    static constexpr float FilmCellExtent = 0.016f; // [m] - Edge length of one film cell

    std::vector<WaterClaim>                              WaterClaims {}; // [-] - Pads already lying on the water
    std::unordered_map<uint64_t, std::vector<FilmClaim>> FilmCells   {}; // [-] - Small floating plants by lattice cell
};

} // namespace Frontier::GeometrySpace::Herbaceous
