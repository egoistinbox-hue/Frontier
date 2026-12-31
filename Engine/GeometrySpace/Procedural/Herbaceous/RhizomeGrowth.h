/*============================================================================================================================================
                                                              RHIZOMEGROWTH.H
============================================================================================================================================*/
// 🧩 Stems and roots at ground level: corms and cord roots, creeping rhizomes, and scrambling stems that prop themselves up on aerial roots

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathedCrown.h"

#include <memory>
#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CORD ROOTS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Tropical monocots have no taproot. Cord roots of nearly constant thickness leave the corm in all directions, stay in the upper soil and carry thin laterals
struct CordRootProfile
{
    float          CormRadius   = 0.0f;             // [m]   - Corm or rhizome head; 0 omits it
    float          CormDepth    = 0.10f;            // [m]   - Height of the corm below the soil surface
    float          CormCover    = -0.012f;          // [m]   - Soil above the corm; negative lets its crown show
    float          CormRings    = 7.0f;             // [cnt] - Leaf scars around the corm
    uint32_t       RhizomeCount = 0u;               // [cnt] - Rhizomes or stolons leading to the next shoots
    GrowthInterval RhizomeLength { 0.35f, 0.12f };  // [m]   - Their length
    float          RhizomeRadius = 0.018f;          // [m]   - Their thickness
    float          RhizomeDepth  = 0.05f;           // [m]   - Their depth; 0 lets them creep on the surface
    uint32_t       CordCount    = 34u;              // [cnt] - Roots at hero detail
    GrowthInterval CordLength   { 0.55f, 0.22f };   // [m]   - Root length
    float          CordRadius   = 0.0034f;          // [m]   - Root thickness
    GrowthInterval CordDive     { 26.0f, 24.0f };   // [°]   - Angle below the horizontal
    uint32_t       LateralCount = 5u;               // [cnt] - Thin roots on each cord
    Axis3D         CormPigment  {};                 // [0-1] - Corm and rhizomes
    Axis3D         CordPigment  {};                 // [0-1] - Roots
};

class CordRootGrowth final : public IShootRule
{
public:
    explicit CordRootGrowth(CordRootProfile Settings) : Profile(Settings) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "cord_root"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    CordRootProfile Profile {};
};

// 📝 Roots that start on a stem in the air. Those that reach the soil become props, the others end hanging
struct AerialRootProfile
{
    GrowthInterval Count      { 0.0f, 0.0f };     // [cnt] - Roots per stem
    float          Radius     = 0.0050f;          // [m]   - Thickness
    float          Start      = 0.20f;            // [0-1] - Lowest position on the stem
    float          Finish     = 0.90f;            // [0-1] - Highest position on the stem
    float          Bow        = 0.16f;            // [-]   - Distance from the stem relative to the drop
    float          PropShare  = 0.70f;            // [0-1] - Roots that reach the soil
    Axis3D         Pigment    {};                 // [0-1] - Bark
    Axis3D         TipPigment {};                 // [0-1] - Growing tip
};

// Hang roots from an axis of the given radius.
void AppendAerialRoots(
    PlantSite&               Site,
    const AerialRootProfile& Profile,
    const AxisTrace&         Stem,
    float                    StemRadius,
    float                    Scale,
    uint32_t                 ShootIndex,
    GrowthRandom&            Random);

class AerialRootGrowth final : public IShootRule
{
public:
    // ⚠️ List this rule after the crown: it reads the crown position that the crown leaves in the shoot
    AerialRootGrowth(AerialRootProfile Settings, float TrunkRadius) : Profile(Settings), Radius(TrunkRadius) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "aerial_root"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    AerialRootProfile Profile {};
    float             Radius  = 0.05f; // [m] - Trunk from which the roots hang
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    SCRAMBLING STEM
//------------------------------------------------------------------------------------------------------------------------

// 📝 Climbing aroids: a thick green stem creeps over the ground, then rises. Leaves stand alternately on both flanks, larger toward the tip,
//    and every joint may send a root to the soil
struct ScramblerProfile
{
    std::shared_ptr<const BroadLamina>     Lamina       {};                // [-]   - Leaf shape
    StalkProfile                           Stalk        {};
    GrowthInterval                         Length       { 1.60f, 0.30f };  // [m]   - Stem length
    float                                  Radius       = 0.022f;          // [m]   - Stem thickness
    float                                  JointSpacing = 0.075f;          // [m]   - Distance between leaf scars
    GrowthInterval                         FootOpening  { 74.0f, 8.0f };   // [°]   - Angle between vertical and stem at the ground
    float                                  Rise         = 50.0f;           // [°]   - Turn toward the light along the stem
    float                                  LeafStart    = 0.30f;           // [0-1] - Lowest joint that still carries its leaf
    uint32_t                               LeafStride   = 1u;              // [cnt] - Joints from one leaf to the next
    float                                  FootScale    = 0.55f;           // [-]   - Leaf size at LeafStart relative to the tip
    float                                  SheathLength = 0.10f;           // [m]   - Part of the stalk clasping the stem
    float                                  Flank        = 0.80f;           // [0-1] - 0 = leaves on top of the stem, 1 = on its sides
    float                                  YoungOpening = 14.0f;           // [°]   - Tilt of the newest stalk from the vertical
    float                                  OldOpening   = 58.0f;           // [°]   - Tilt of the oldest stalk from the vertical
    AerialRootProfile                      Roots        {};
    Axis3D                                 StemPigment  {};                // [0-1] - Stem
    Axis3D                                 ScarPigment  {};                // [0-1] - Rings left by fallen leaves
    std::shared_ptr<const IBloomBlueprint> Bloom        {};                // [-]   - Inflorescence in the upper leaf axils
    std::shared_ptr<const IBloomBlueprint> Fruit        {};                // [-]   - Ripening inflorescence; every second one below the tip, empty = none
    GrowthInterval                         BloomCount   { 1.0f, 1.0f };    // [cnt] - Inflorescences per flowering stem
    float                                  BloomShare   = 0.4f;            // [0-1] - Stems in flower
    float                                  BloomStalk   = 0.16f;           // [m]   - Stalk of an inflorescence
    float                                  BloomRadius  = 0.0085f;         // [m]   - Thickness of that stalk
};

class ScramblerGrowth final : public IShootRule
{
public:
    explicit ScramblerGrowth(ScramblerProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "scrambler"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    ScramblerProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
