/*============================================================================================================================================
                                                          COMPOUNDLEAFBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Leaves made of many parts: palm fans, palm feathers, pinnate leaves and conifer scale sprays

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/LeafBlueprint.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       FAN FROND
//------------------------------------------------------------------------------------------------------------------------

// 📝 Costapalmate fan of cabbage palmetto: the petiole continues into the blade as an arching costa, so the fan folds and droops
struct FanProfile
{
    GrowthInterval PetioleLength { 1.35f, 0.30f }; // [m]   - Stout stalk between bole and blade
    float          PetioleRadius = 0.017f;         // [m]   - Stalk thickness
    float          PetioleSag    = 26.0f;          // [°]   - Bend of the stalk under the blade
    float          CostaLength   = 0.55f;          // [m]   - Midrib inside the blade
    float          CostaCurl     = 62.0f;          // [°]   - Downward arc of the midrib
    uint32_t       SegmentCount  = 46u;            // [cnt] - Pleated segments at hero detail
    float          SegmentLength = 0.86f;          // [m]   - Longest segment
    float          FanSpread     = 128.0f;         // [°]   - Half opening of the fan
    float          FusedShare    = 0.36f;          // [0-1] - Share of a segment joined to its neighbours
    float          TipDroop      = 58.0f;          // [°]   - Bend of the free segment tips
};

class FanFrond final : public ILeafBlueprint
{
public:
    explicit FanFrond(FanProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override { return 0.9f * Profile.SegmentLength * Profile.SegmentLength; }
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override { return 30u * Profile.SegmentCount; }

private:
    FanProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     FEATHER FROND
//------------------------------------------------------------------------------------------------------------------------

// 📝 Pinnate palm leaf: an arching rachis with folded leaflets that hang under their own weight. Leaflets standing in several
//    planes turn the flat feather of a coconut into the bushy plume of a royal palm
struct FeatherProfile
{
    GrowthInterval PetioleLength  { 0.90f, 0.15f }; // [m]   - Bare stalk
    float          PetioleRadius  = 0.028f;         // [m]   - Stalk thickness
    float          RachisLength   = 3.20f;          // [m]   - Leaflet-bearing part
    GrowthInterval RachisSag      { 70.0f, 16.0f }; // [°]   - Bend toward the ground from foot to tip
    float          RachisTwist    = 0.5f;           // [rad] - Turn of the feather about its axis
    uint32_t       LeafletPairs   = 86u;            // [cnt] - Pairs at hero detail
    float          LeafletLength  = 0.75f;          // [m]   - Longest leaflet
    float          LeafletWidth   = 0.042f;         // [m]   - Leaflet width
    float          WidestPosition = 0.38f;          // [0-1] - Position of the longest leaflets
    float          FootShare      = 0.45f;          // [-]   - Length of the lowest leaflets relative to the longest
    float          TipShare       = 0.28f;          // [-]   - Length of the last leaflets relative to the longest
    float          LeafletAngle   = 62.0f;          // [°]   - Opening between rachis and leaflet
    float          LeafletLift    = 0.30f;          // [-]   - V between both ranks
    float          LeafletSag     = 58.0f;          // [°]   - Bend of the leaflets toward the ground
    float          PlaneSpread    = 6.0f;           // [°]   - Leaflets leave the common plane by up to this angle
    uint32_t       SpinePairs     = 0u;             // [cnt] - Lowest leaflets reduced to spines (date palms)
};

class FeatherFrond final : public ILeafBlueprint
{
public:
    explicit FeatherFrond(FeatherProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override { return 1.3f * static_cast<float>(Profile.LeafletPairs) * Profile.LeafletLength * Profile.LeafletWidth; }
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override { return 48u * Profile.LeafletPairs; }

private:
    FeatherProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      PINNATE LEAF
//------------------------------------------------------------------------------------------------------------------------

// 📝 Opposite leaflets on a common rachis plus one terminal leaflet; every leaflet is a complete SimpleLamina
struct PinnateProfile
{
    LaminaProfile  Leaflet       {};               // [-]   - Shape of the longest leaflet
    uint32_t       PairCount     = 5u;             // [cnt] - Leaflet pairs
    float          RachisLength  = 0.24f;          // [m]   - Stalk between first pair and terminal leaflet
    float          PetioleLength = 0.05f;          // [m]   - Stalk below the first pair
    float          RachisRadius  = 0.0015f;        // [m]   - Stalk thickness
    float          LeafletAngle  = 64.0f;          // [°]   - Opening between rachis and leaflet
    float          ProximalShare = 0.62f;          // [-]   - Size of the lowest pair relative to the longest
    GrowthInterval CurlAngle     { 34.0f, 20.0f }; // [°]   - Downward arc of the rachis
};

class PinnateLeaf final : public ILeafBlueprint
{
public:
    explicit PinnateLeaf(PinnateProfile Settings) : Profile(Settings), Leaflet(Settings.Leaflet) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override { return 1.7f * static_cast<float>(Profile.PairCount) * Leaflet.EstimateLaminaArea(); }
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override { return (2u * Profile.PairCount + 1u) * 16u; }

private:
    PinnateProfile Profile {};
    SimpleLamina   Leaflet;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      SCALE SPRAY
//------------------------------------------------------------------------------------------------------------------------

// 📝 Flattened spray of white cedar: scale-clad axes branching twice inside one plane
struct ScaleSprayProfile
{
    float          Length        = 0.150f;         // [m]   - Main axis
    uint32_t       SideCount     = 13u;            // [cnt] - Side axes at hero detail, alternating left and right
    float          SideLength    = 0.062f;         // [m]   - Longest side axis
    float          SideAngle     = 46.0f;          // [°]   - Opening between axes
    float          AxisWidth     = 0.0042f;        // [m]   - Width across the scales
    GrowthInterval CurlAngle     { 26.0f, 24.0f }; // [°]   - Downward arc of the spray
};

class ScaleSpray final : public ILeafBlueprint
{
public:
    explicit ScaleSpray(ScaleSprayProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override
    {
        return Profile.AxisWidth * (Profile.Length + 1.4f * static_cast<float>(Profile.SideCount) * Profile.SideLength);
    }
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override { return 24u * Profile.SideCount; }

private:
    ScaleSprayProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
