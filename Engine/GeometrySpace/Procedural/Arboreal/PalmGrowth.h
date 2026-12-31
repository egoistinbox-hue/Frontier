/*============================================================================================================================================
                                                                PALMGROWTH.H
============================================================================================================================================*/
// 🧩 Growth rule for palms: unbranched stems that carry one crown at their tip, alone, in clumps, or hidden below the ground

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       PALM STEM
//------------------------------------------------------------------------------------------------------------------------

// 📝 Palms have no secondary growth: girth is set early and stays almost constant, and nothing ever branches
struct PalmStemProfile
{
    GrowthInterval Height        { 12.0f, 2.5f };  // [m]   - Stem height; a few decimetres yields a trunkless palm
    GrowthInterval Radius        { 0.18f, 0.02f }; // [m]   - Stem radius at the foot
    float          TipShare      = 0.80f;          // [-]   - Radius below the crown relative to the foot
    GrowthInterval StemCount     { 1.0f, 0.0f };   // [cnt] - Stems of a clump
    float          ClumpRadius   = 0.0f;           // [m]   - Area over which stems are spread
    float          YoungestShare = 0.45f;          // [-]   - Height of the youngest stem in a clump relative to the oldest
    GrowthInterval LeanAngle     { 3.0f, 3.0f };   // [°]   - Tilt at the foot; stems of a clump lean away from its centre
    TropismProfile Tropism       {};               // [-]   - Curvature of the stem
};

class PalmStemGrowth final : public IGrowthRule
{
public:
    explicit PalmStemGrowth(PalmStemProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "palm_stem"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    PalmStemProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
