/*============================================================================================================================================
                                                                FERNCROWN.H
============================================================================================================================================*/
// 🧩 Fern stem and crown: caudices with broken stipes, coin scars or root mantles, and the cohorts of fronds they carry

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <memory>
#include <optional>
#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                         CAUDEX
//------------------------------------------------------------------------------------------------------------------------

// 📝 A short caudex is the braided stool of an ostrich fern, a tall one the trunk of a tree fern. Cladding layers are independent:
//    broken stipes, the oval scars of fallen fronds and a mantle of roots may each be present or absent
struct CaudexProfile
{
    GrowthInterval Height        { 0.07f, 0.02f };             // [m]   - Stem above the soil
    float          Radius        = 0.045f;                     // [m]   - Stem without cladding
    float          FootRatio     = 1.20f;                      // [-]   - Radius at the soil relative to Radius
    float          Lean          = 3.0f;                       // [°]   - Largest tilt
    float          Roughness     = 0.10f;                      // [-]   - Strands and lumps relative to Radius
    uint32_t       StubCount     = 60u;                        // [cnt] - Persistent stipe bases in golden spiral order
    float          StubLength    = 0.050f;                     // [m]   - Length of a stipe stub
    float          StubRadius    = 0.0048f;                    // [m]   - Half width of a stipe stub
    float          StubFlatness  = 0.62f;                      // [-]   - Thickness relative to width
    float          StubStart     = 0.0f;                       // [0-1] - Height below which stipe bases have rotted away
    float          StubRise      = 1.1f;                       // [-]   - Upright share of their direction
    float          ScarPitch     = 0.0f;                       // [m]   - Vertical distance between successive frond scars; 0 = none
    float          ScarWidth     = 0.045f;                     // [m]   - Scar width
    float          ScarHeight    = 0.060f;                     // [m]   - Scar height
    float          ScarStart     = 0.12f;                      // [0-1] - Height below which roots hide the scars
    uint32_t       StrandCount   = 0u;                         // [cnt] - Roots of the mantle running down the stem
    float          StrandLength  = 0.30f;                      // [m]   - Visible run of one root
    float          StrandRadius  = 0.0014f;                    // [m]   - Root thickness
    float          StrandTop     = 1.0f;                       // [0-1] - Height reached by the mantle
    uint32_t       ChaffCount    = 0u;                         // [cnt] - Hairs or scales around the growing tip
    float          ChaffLength   = 0.030f;                     // [m]   - Hair length
    float          ChaffWidth    = 0.0009f;                    // [m]   - Hair width
    uint32_t       RootCount     = 26u;                        // [cnt] - Wiry roots entering the soil
    float          RootReach     = 0.13f;                      // [m]   - Reach of these roots
    Axis3D         Pigment       { 0.040f, 0.026f, 0.018f };   // [0-1] - Stem surface
    Axis3D         StubPigment   { 0.060f, 0.036f, 0.022f };   // [0-1] - Stipe bases
    Axis3D         ScarPigment   { 0.300f, 0.200f, 0.120f };   // [0-1] - Scar discs
    Axis3D         StrandPigment { 0.075f, 0.036f, 0.020f };   // [0-1] - Root mantle
    Axis3D         ChaffPigment  { 0.200f, 0.090f, 0.036f };   // [0-1] - Hairs or scales
};

//------------------------------------------------------------------------------------------------------------------------
//                                                         CROWN
//------------------------------------------------------------------------------------------------------------------------

// 📝 Fronds of one generation share a blueprint. Croziers, green fronds, fertile spears and the skirt of dead fronds are cohorts
struct FrondCohort
{
    std::shared_ptr<const ILaminaBlueprint> Lamina       {};                  // [-]   - Leaf shape
    GrowthInterval                          Count        { 12.0f, 2.0f };     // [cnt] - Fronds per crown
    float                                   Share        = 1.0f;              // [0-1] - Crowns that carry this cohort
    GrowthInterval                          Scale        { 1.0f, 0.12f };     // [-]   - Frond-to-frond size variation
    float                                   YoungOpening = 8.0f;              // [°]   - Tilt of the newest frond from the stem axis
    float                                   OldOpening   = 50.0f;             // [°]   - Tilt of the oldest frond
    float                                   OpeningShape = 0.85f;             // [-]   - Below 1 fronds open early in their life
    float                                   InnerRank    = 0.0f;              // [0-1] - Insertion of the newest frond: 0 = tip centre
    float                                   OuterRank    = 1.0f;              // [0-1] - Insertion of the oldest frond: 1 = flank of the stem
    GrowthInterval                          Croziers     { 0.0f, 0.0f };      // [cnt] - Unopened fronds at the centre, ahead of Count
    bool                                    DeadEnabled  = false;             // [-]   - Brown, shrivelled fronds
    std::optional<Axis3D>                   Pigment      {};                  // [0-1] - Replaces the species leaf pigment
};

struct FernCrownProfile
{
    CaudexProfile            Caudex    {};
    std::vector<FrondCohort> Cohorts   {};       // [-]   - Drawn in order; each owns a private stream
    float                    LightBias = 0.12f;  // [0-1] - Fronds on the brighter side grow longer and lower
};

class FernCrownGrowth final : public IShootRule
{
public:
    explicit FernCrownGrowth(FernCrownProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "fern_crown"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    FernCrownProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
