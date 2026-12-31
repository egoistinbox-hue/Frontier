/*============================================================================================================================================
                                                             CONIFERBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Conifer foliage and cones: feathered needle sprays, awl-clad cords and woody cones built scale by scale

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafGeometry.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      NEEDLE SPRAY
//------------------------------------------------------------------------------------------------------------------------

// 📝 Flat needles in two ranks. Coast redwood branches inside the spray and shows a waist at every annual increment; bald cypress
//    and dawn redwood shed the whole unbranched feather. Dawn redwood is the only one with strictly opposite needles
struct NeedleSprayProfile
{
    float          Length           = 0.240f;          // [m]   - Main shoot
    uint32_t       BranchletPairs   = 4u;              // [cnt] - Side shoots on each side; 0 = simple feather
    float          BranchletLength  = 0.115f;          // [m]   - Longest side shoot
    float          BranchletAngle   = 50.0f;           // [°]   - Opening between main and side shoot
    bool           OppositeEnabled  = false;           // [-]   - Needles and side shoots in opposite pairs
    float          NeedleSpacing    = 0.0027f;         // [m]   - Distance between neighbours in one rank
    float          NeedleLength     = 0.0185f;         // [m]   - Longest needle
    float          NeedleWidth      = 0.0022f;         // [m]   - Needle width
    float          NeedleAngle      = 60.0f;           // [°]   - Opening between shoot and needle
    uint32_t       IncrementCount   = 2u;              // [cnt] - Annual sections; needles shorten at both ends of each
    float          IncrementWaist   = 0.42f;           // [-]   - Needle length at those ends relative to the longest
    float          RankLift         = 9.0f;            // [°]   - Shallow V between both ranks
    float          Keel             = 0.16f;           // [-]   - Fold along a needle relative to its width
    GrowthInterval CurlAngle        { 30.0f, 24.0f };  // [°]   - Downward arc of the shoots
    float          ShootRadius      = 0.0010f;         // [m]   - Shoot thickness
    float          CrownStride      = 3.6f;            // [-]   - Spacing multiplier in whole crowns; needles widen to keep the cover
    Axis3D         ShootTint        { 1.00f, 0.92f, 0.62f }; // [-] - Pigment multiplier of the shoot
};

class NeedleSpray final : public ILeafBlueprint
{
public:
    explicit NeedleSpray(NeedleSprayProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float    EstimateLaminaArea() const noexcept override;
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override;

private:
    struct Fineness
    {
        float Stride   = 1.0f; // [m] - Distance between neighbours at the active resolution
        float Widening = 1.0f; // [-] - Needle width multiplier
        float Macro    = 0.0f; // [0-1] - 1 = natural needle count with keeled blades
        bool  Slender  = false; // [-] - One face per needle for mid-range trees
    };

    void ConstructShoot(
        const LeafSite&  Site,
        const LeafBasis& Start,
        float            Length,
        float            Vigour,
        const Fineness&  Grade,
        GrowthRandom&    Random,
        PolygonSurface&  Target) const;

    NeedleSprayProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       CORD SPRAY
//------------------------------------------------------------------------------------------------------------------------

// 📝 Shoots clothed in spiral awl leaves: blue-green ropes of giant sequoia, upright threads of pond cypress
struct CordSprayProfile
{
    float    Length           = 0.200f;  // [m]   - Main cord
    uint32_t BranchletCount   = 9u;      // [cnt] - Side cords along the main cord
    float    BranchletLength  = 0.105f;  // [m]   - Longest side cord
    float    BranchletAngle   = 38.0f;   // [°]   - Opening between cords
    uint32_t SecondaryCount   = 2u;      // [cnt] - Further cords on every side cord
    bool     PlanarEnabled    = false;   // [-]   - Side cords in one plane instead of all around
    float    Rise             = 34.0f;   // [°]   - Curve of all cords toward the sky
    float    CordRadius       = 0.0010f; // [m]   - Shoot below the leaves
    float    LeafLength       = 0.0060f; // [m]   - Single awl leaf
    float    LeafWidth        = 0.0014f; // [m]   - Width at its foot
    float    LeafSpacing      = 0.0013f; // [m]   - Distance between successive leaves along the cord
    float    LeafSpread       = 24.0f;   // [°]   - Opening of the free leaf tip
    float    CrownStride      = 9.0f;    // [-]   - Leaves merged into one beat of the outline in whole crowns
};

class CordSpray final : public ILeafBlueprint
{
public:
    explicit CordSpray(CordSprayProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float    EstimateLaminaArea() const noexcept override;
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override;

private:
    void ConstructBlade(
        const LeafSite&  Site,
        const LeafBasis& Start,
        float            Length,
        float            Vigour,
        float            Widening,
        GrowthRandom&    Random,
        PolygonSurface&  Target) const;

    void ConstructCord(
        const LeafSite&  Site,
        const LeafBasis& Start,
        float            Length,
        float            Resolution,
        float            Vigour,
        GrowthRandom&    Random,
        PolygonSurface&  Target) const;

    CordSprayProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      SCALED CONE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Woody seed cone of redwoods and cypresses. Every scale is a rhombic shield on its own stalk with a transverse furrow and a spent point;
//    ripe cones gape along the seams between shields
struct ConeProfile
{
    float          Length        = 0.026f;             // [m]   - Cone length
    float          Width         = 0.018f;             // [m]   - Cone width
    uint32_t       ScaleCount    = 18u;                // [cnt] - Visible shields
    bool           DecussateEnabled = false;           // [-]   - Shields in crossed pairs (dawn redwood) instead of a spiral
    float          Gape          = 0.20f;              // [-]   - Seam between ripe shields relative to their size
    float          Furrow        = 0.22f;              // [-]   - Depth of the transverse furrow relative to shield height
    GrowthInterval StalkLength   { 0.018f, 0.006f };   // [m]   - Bare stalk
    float          StalkRadius   = 0.0014f;            // [m]   - Stalk thickness
    GrowthInterval ClusterCount  { 1.4f, 0.8f };       // [cnt] - Cones on one twig
    float          RipeShare     = 0.55f;              // [0-1] - Cones that have browned and opened
    Axis3D         Pigment       {};                   // [0-1] - Green cone
    Axis3D         RipePigment   {};                   // [0-1] - Woody cone
    Axis3D         SeamPigment   {};                   // [0-1] - Shadowed flanks between shields
    Axis3D         StalkPigment  {};                   // [0-1] - Stalk
};

class ScaledCone final : public IFruitBlueprint
{
public:
    explicit ScaledCone(ConeProfile Settings) : Profile(Settings) {}
    uint32_t ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;

private:
    ConeProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
