/*============================================================================================================================================
                                                          TROPICALINFLORESCENCE.H
============================================================================================================================================*/
// 🧩 Inflorescences with an anatomy of their own: banana bunches, crane flowers, cannas, bat flowers, and the titan arum with its single giant leaf

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BractSurface.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/BroadLamina.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathSurface.h"

#include <memory>
#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      BANANA BUNCH
//------------------------------------------------------------------------------------------------------------------------

// 📝 The stalk climbs through the pseudostem, arches over and hangs. Hands of fruit follow one another in a spiral and every finger turns back to the
//    sky; below them the rachis is bare and scarred until the bud, whose bracts lift one at a time over a row of male flowers
struct HandRacemeProfile
{
    float          Peduncle       = 0.55f;            // [m]   - Stalk between crown and first hand
    float          PeduncleRadius = 0.026f;           // [m]   - Its thickness
    GrowthInterval Hang           { 158.0f, 10.0f };  // [°]   - Turn toward the ground
    float          FruitLength    = 0.70f;            // [m]   - Rachis that carries hands
    float          BareLength     = 0.45f;            // [m]   - Rachis between fruit and bud
    uint32_t       HandCount      = 7u;               // [cnt] - Hands
    uint32_t       FingerCount    = 16u;              // [cnt] - Fingers per hand, in two rows
    float          FingerLength   = 0.150f;           // [m]   - Finger
    float          FingerRadius   = 0.0165f;          // [m]   - Finger
    float          FingerTurn     = 96.0f;            // [°]   - Turn of a finger toward the sky
    float          EdgeRelief     = 0.055f;           // [-]   - Prominence of its five edges
    float          HandSpan       = 178.0f;           // [°]   - Arc of the rachis covered by one hand
    ClosedBud      Bud            {};                 // [-]   - Male bud at the end of the rachis
    BractProfile   Lifted         {};                 // [-]   - Bract that has opened
    uint32_t       LiftedCount    = 1u;               // [cnt] - Open bracts
    uint32_t       FlowerCount    = 14u;              // [cnt] - Male flowers under an open bract
    float          FlowerLength   = 0.036f;           // [m]   - Male flower
    Axis3D         StalkPigment   {};                 // [0-1] - Stalk and rachis
    Axis3D         ScarPigment    {};                 // [0-1] - Scars of fallen bracts
    Axis3D         FruitPigment   {};                 // [0-1] - Fingers
    Axis3D         EndPigment     {};                 // [0-1] - Withered flower at the end of a finger
    Axis3D         FlowerPigment  {};                 // [0-1] - Male flowers
    Axis3D         FlowerTip      {};                 // [0-1] - Their tips
};

class HandRaceme final : public IBloomBlueprint
{
public:
    explicit HandRaceme(HandRacemeProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    HandRacemeProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      CRANE FLOWER
//------------------------------------------------------------------------------------------------------------------------

// 📝 The spathe turns at a right angle to its stalk and becomes a perch; flowers rise from it one after another like a crest
struct CraneProfile
{
    BractProfile Spathe        {};       // [-]   - Boat-shaped perch
    BractProfile Sepal         {};       // [-]   - Three per flower
    BractProfile Arrow         {};       // [-]   - Two fused petals that guide the bird
    float        SpatheOpening = 84.0f;  // [°]   - Angle between stalk and perch
    uint32_t     FlowerCount   = 3u;     // [cnt] - Open flowers
    uint32_t     SpatheCount   = 1u;     // [cnt] - Perches stacked on one stalk
};

class CraneFlower final : public IBloomBlueprint
{
public:
    explicit CraneFlower(CraneProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    CraneProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      CANNA RACEME
//------------------------------------------------------------------------------------------------------------------------

// 📝 What looks like petals are sterile stamens. Real petals and sepals are small, and every faded flower leaves a warty capsule
struct CannaProfile
{
    float        Length         = 0.24f;    // [m]   - Raceme
    float        AxisRadius     = 0.0042f;  // [m]   - Raceme axis
    uint32_t     FlowerCount    = 11u;      // [cnt] - Capsules, flowers and buds
    float        CapsuleShare   = 0.36f;    // [0-1] - Faded lower part
    float        BudShare       = 0.24f;    // [0-1] - Unopened upper part
    BractProfile Staminode      {};         // [-]   - Three or four per flower
    BractProfile Lip            {};         // [-]   - Reflexed staminode
    BractProfile Petal          {};         // [-]   - Three narrow petals
    float        CapsuleRadius  = 0.0125f;  // [m]   - Ripe capsule
    Axis3D       AxisPigment    {};         // [0-1] - Axis
    Axis3D       CapsulePigment {};         // [0-1] - Capsule
};

class CannaRaceme final : public IBloomBlueprint
{
public:
    explicit CannaRaceme(CannaProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    CannaProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       BAT FLOWER
//------------------------------------------------------------------------------------------------------------------------

// 📝 Two broad bracts spread like wings behind nodding flowers, two narrow ones point forward, and thread-like bracts hang to the ground
struct BatProfile
{
    BractProfile Wing         {};         // [-]   - Two inner bracts
    BractProfile Brace        {};         // [-]   - Two outer bracts
    BractProfile Lobe         {};         // [-]   - Six lobes of each flower
    uint32_t     FlowerCount  = 11u;      // [cnt] - Nodding flowers
    float        FlowerRadius = 0.0080f;  // [m]   - Flower tube
    float        PedicelLength = 0.034f;  // [m]   - Flower stalk
    uint32_t     WhiskerCount = 22u;      // [cnt] - Thread-like bracts
    float        WhiskerLength = 0.24f;   // [m]   - Their length
    float        WhiskerRadius = 0.0006f; // [m]   - Their thickness
    Axis3D       FlowerPigment {};        // [0-1] - Flower tube
    Axis3D       WhiskerPigment {};       // [0-1] - Threads near the flowers
    Axis3D       WhiskerTip     {};       // [0-1] - Threads at their ends
};

class BatFlower final : public IBloomBlueprint
{
public:
    explicit BatFlower(BatProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    BatProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       TITAN ARUM
//------------------------------------------------------------------------------------------------------------------------

// 📝 A tuber sends up either one leaf as large as a tree or, after years, one inflorescence. The first shoot of a stand flowers, all others carry leaves
struct TitanProfile
{
    GrowthInterval                     PetioleHeight   { 2.60f, 0.35f }; // [m]   - Mottled stalk of the leaf
    float                              PetioleRadius   = 0.058f;         // [m]   - Its thickness at the ground
    float                              BranchLength    = 0.95f;          // [m]   - Each of the three main branches
    uint32_t                           ForkCount       = 3u;             // [cnt] - Successive forks of a branch
    std::shared_ptr<const BroadLamina> Leaflet         {};               // [-]   - Leaf segment
    float                              PeduncleHeight  = 0.34f;          // [m]   - Stalk below the spathe
    float                              SpatheHeight    = 0.92f;          // [m]   - Bell
    float                              SpatheRadius    = 0.54f;          // [m]   - Opened rim
    uint32_t                           PleatCount      = 34u;            // [cnt] - Folds of the bell
    GrowthInterval                     SpadixHeight    { 1.95f, 0.20f }; // [m]   - Spadix
    float                              SpadixRadius    = 0.125f;         // [m]   - Its greatest thickness
    Axis3D                             PetiolePigment  {};               // [0-1] - Stalk between the spots
    MottleProfile                      Mottle          {};
    Axis3D                             SpathePigment   {};               // [0-1] - Inside of the bell
    Axis3D                             SpatheThroat    {};               // [0-1] - Depth of the bell
    Axis3D                             SpatheOutside   {};               // [0-1] - Outside of the bell
    Axis3D                             SpadixPigment   {};               // [0-1] - Spadix
};

class TitanGrowth final : public IShootRule
{
public:
    explicit TitanGrowth(TitanProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "titan"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    void GrowLeaf(PlantSite& Site, const ShootSite& Shoot, GrowthRandom Random) const;
    void GrowInflorescence(PlantSite& Site, const ShootSite& Shoot, GrowthRandom Random) const;

    TitanProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
