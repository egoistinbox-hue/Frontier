/*============================================================================================================================================
                                                               SHOOTGROWTH.H
============================================================================================================================================*/
// 🧩 Growth habits of herbaceous plants: leaf rosettes (rooted or floating), jointed culms, flower scapes, floating mats, tussocks and fern crowns

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <memory>
#include <optional>
#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      LEAF ROSETTE
//------------------------------------------------------------------------------------------------------------------------

enum class RosetteArrangement : uint8_t
{
    Spiral = 0u, // [-] - Golden divergence around the shoot
    Fan    = 1u, // [-] - Two flat ranks edge to edge (iris, cattail)
};

// 📝 Covers every plant whose leaves rise from one crown: water lilies, lotus, pickerelweed, cattail, sedges, irises and ferns.
//    They only differ in stalk, opening angles and the blueprint at the end of the stalk
struct RosetteProfile
{
    std::shared_ptr<const ILaminaBlueprint> Lamina {};                                // [-]   - Leaf shape
    GrowthInterval                          LeafCount      { 9.0f, 3.0f };            // [cnt] - Leaves per shoot
    float                                   Share          = 1.0f;                    // [0-1] - Shoots that bear these leaves at all
    GrowthInterval                          LeafScale      { 1.0f, 0.18f };           // [-]   - Leaf-to-leaf size variation
    RosetteArrangement                      Arrangement    = RosetteArrangement::Spiral;
    float                                   YoungOpening   = 8.0f;                    // [°]   - Tilt of the newest leaf from vertical
    float                                   OldOpening     = 46.0f;                   // [°]   - Tilt of the oldest leaf from vertical
    float                                   FootSpread     = 0.02f;                   // [m]   - Radius over which leaf feet are spread
    GrowthInterval                          PetioleLength  { 0.0f, 0.0f };            // [m]   - Stalk above water; 0 = sessile blade
    float                                   PetioleRadius  = 0.004f;                  // [m]   - Stalk thickness
    float                                   PetioleBulge   = 0.0f;                    // [-]   - Inflated middle (water hyacinth floats)
    float                                   PetioleArch    = 18.0f;                   // [°]   - Bend of the stalk
    float                                   LevelShare     = 0.35f;                   // [0-1] - 0 = blade continues the stalk, 1 = blade lies level
    float                                   FloatingShare  = 0.0f;                    // [0-1] - Leaves lying on the water surface
    GrowthInterval                          FloatingReach  { 0.45f, 0.25f };          // [m]   - Distance of floating leaves from the crown
    std::optional<Axis3D>                   LaminaPigment  {};                        // [0-1] - Replaces the species leaf pigment (fertile fronds, roots)
};

class RosetteGrowth final : public IShootRule
{
public:
    explicit RosetteGrowth(RosetteProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "rosette"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    RosetteProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      JOINTED CULM
//------------------------------------------------------------------------------------------------------------------------

struct CulmProfile
{
    GrowthInterval                          Height        { 2.40f, 0.40f }; // [m]   - Stem length above water
    float                                   FootRadius    = 0.0060f;        // [m]   - Stem thickness at the foot
    float                                   TipRadius     = 0.0024f;        // [m]   - Stem thickness at the tip
    uint32_t                                JointCount    = 16u;            // [cnt] - Joints along the stem
    float                                   JointSwelling = 0.22f;          // [-]   - Thickening at joints
    GrowthInterval                          LeanAngle     { 4.0f, 4.0f };   // [°]   - Tilt at the foot
    GrowthInterval                          NodAngle      { 10.0f, 8.0f };  // [°]   - Bend toward the tip
    std::shared_ptr<const ILaminaBlueprint> Lamina        {};               // [-]   - Leaf shape; empty = leafless
    uint32_t                                LeavesPerJoint = 1u;            // [cnt] - 1 = alternate, more = whorled
    bool                                    RankedEnabled = true;           // [-]   - Alternate leaves in two ranks instead of a spiral
    float                                   LeafStart     = 0.18f;          // [0-1] - Lowest leafy position
    float                                   LeafFinish    = 0.96f;          // [0-1] - Highest leafy position
    float                                   LeafOpening   = 34.0f;          // [°]   - Angle between stem and leaf
    float                                   LeafFootScale = 0.85f;          // [-]   - Leaf size at LeafStart
    float                                   LeafTipScale  = 0.60f;          // [-]   - Leaf size at LeafFinish
    float                                   PetioleLength = 0.0f;           // [m]   - Leaf stalk
    std::shared_ptr<const IBloomBlueprint>  Bloom         {};               // [-]   - Terminal flower head
    float                                   BloomShare    = 0.70f;          // [0-1] - Culms in flower
};

class CulmGrowth final : public IShootRule
{
public:
    explicit CulmGrowth(CulmProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "culm"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    CulmProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLOWER SCAPE
//------------------------------------------------------------------------------------------------------------------------

struct ScapeProfile
{
    std::shared_ptr<const IBloomBlueprint> Bloom         {};               // [-]   - Flower or seed head
    GrowthInterval                         Count         { 1.0f, 0.6f };   // [cnt] - Scapes on a flowering shoot
    float                                  Share         = 0.50f;          // [0-1] - Shoots in flower
    GrowthInterval                         Height        { 0.50f, 0.10f }; // [m]   - Length above water
    float                                  Radius        = 0.0035f;        // [m]   - Stalk thickness
    GrowthInterval                         LeanAngle     { 9.0f, 7.0f };   // [°]   - Tilt from vertical
    GrowthInterval                         NodAngle      { 6.0f, 6.0f };   // [°]   - Bend toward the tip
    float                                  UprightShare  = 0.0f;           // [0-1] - Turns the flower to face the sky
    bool                                   FloatingEnabled = false;        // [-]   - Flower rests on the water (white water lily)
    uint32_t                               TierCount     = 0u;             // [cnt] - Whorls of stalked flowers below the tip (arrowhead)
    uint32_t                               TierSize      = 3u;             // [cnt] - Flowers per whorl
    float                                  TierSpacing   = 0.06f;          // [m]   - Distance between whorls
    float                                  PedicelLength = 0.022f;         // [m]   - Stalk of each whorled flower
};

class ScapeGrowth final : public IShootRule
{
public:
    explicit ScapeGrowth(ScapeProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "scape"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    ScapeProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLOATING MAT
//------------------------------------------------------------------------------------------------------------------------

// 📝 Thousands of separate plants packed into one layer. They gather in drifts, leaving leads of open water between them
struct FloatingMatProfile
{
    std::shared_ptr<const ILaminaBlueprint> Floatlet       {};                    // [-]   - One whole plant
    GrowthInterval                          PlantCount     { 4200.0f, 500.0f };   // [cnt] - Upper bound at hero detail; packing may stop earlier
    float                                   Radius         = 0.45f;               // [m]   - Extent of the mat
    float                                   Packing        = 0.92f;               // [-]   - Distance kept between neighbours relative to their size
    float                                   DriftScale     = 4.2f;                // [1/m] - Size of the drifts
    float                                   Openness       = 0.36f;               // [0-1] - Share of open water inside the mat
    float                                   SubmergedDepth = 0.0f;                // [m]   - Plants hang anywhere down to this depth (star duckweed)
    std::optional<Axis3D>                   Pigment        {};                    // [0-1] - Replaces the species pigment in mixed mats
};

class FloatingMatGrowth final : public IShootRule
{
public:
    explicit FloatingMatGrowth(FloatingMatProfile Settings) : Profile(Settings) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "floating_mat"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    FloatingMatProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        TUSSOCK
//------------------------------------------------------------------------------------------------------------------------

// 📝 A pedestal of roots and dead leaf bases. It raises the shoot, so the green blades emerge above high water
struct TussockProfile
{
    GrowthInterval                          Height      { 0.30f, 0.09f };  // [m]   - Pedestal height
    GrowthInterval                          Radius      { 0.15f, 0.035f }; // [m]   - Pedestal radius
    std::shared_ptr<const ILaminaBlueprint> Thatch      {};                // [-]   - Dead blades hanging from the crown
    GrowthInterval                          ThatchCount { 70.0f, 20.0f };  // [cnt] - Dead blades
    Axis3D                                  Pigment     {};                // [0-1] - Fibrous pedestal
};

class TussockGrowth final : public IShootRule
{
public:
    explicit TussockGrowth(TussockProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "tussock"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    TussockProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
