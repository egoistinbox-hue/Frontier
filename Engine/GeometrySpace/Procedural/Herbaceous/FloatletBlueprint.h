/*============================================================================================================================================
                                                            FLOATLETBLUEPRINT.H
============================================================================================================================================*/
// 🧩 The smallest floating plants, each modelled whole: duckweed lenses, watermeal grains, mosquito fern and water spangles

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     LENS FLOATLET
//------------------------------------------------------------------------------------------------------------------------

enum class LensArrangement : uint8_t
{
    Cluster = 0u, // [-] - Mother frond with daughters budding from its base (common and giant duckweed)
    Chain   = 1u, // [-] - Stalked fronds branching at right angles, joined for generations (star duckweed)
};

struct LensProfile
{
    float           Length      = 0.0042f;                  // [m]   - Mother frond
    float           WidthRatio  = 0.68f;                    // [-]   - Width relative to length
    float           Convexity   = 0.16f;                    // [-]   - Dome height relative to length
    float           Thickness   = 0.10f;                    // [-]   - Rim depth relative to length; watermeal is almost a sphere
    GrowthInterval  FrondCount  { 2.8f, 1.2f };             // [cnt] - Joined fronds
    LensArrangement Arrangement = LensArrangement::Cluster; // [-]   - How daughters stay attached
    uint32_t        RootCount   = 1u;                       // [cnt] - Rootlets per frond
    float           RootLength  = 0.016f;                   // [m]   - Rootlets
    uint32_t        SideCount   = 11u;                      // [cnt] - Rim vertices at hero detail
    Axis3D          RimTint     { 0.86f, 0.92f, 0.80f };    // [-]   - Pigment multiplier at the rim
    Axis3D          UnderPigment { 0.24f, 0.30f, 0.10f };   // [0-1] - Lower side
};

class LensFloatlet final : public ILaminaBlueprint
{
public:
    explicit LensFloatlet(LensProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override
    {
        return Profile.Length * (Profile.Arrangement == LensArrangement::Chain ? 1.9f : (Profile.FrondCount.Mean > 1.5f ? 0.74f : 0.5f));
    }

private:
    LensProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     SCALE FLOATLET
//------------------------------------------------------------------------------------------------------------------------

// 📝 Mosquito fern: a flat triangular plant of overlapping scale leaves on stems that fork again and again
struct ScaleFloatletProfile
{
    float    Length      = 0.0150f;                  // [m]   - Whole plant
    uint32_t BranchCount = 7u;                       // [cnt] - Alternate side branches
    float    ScaleLength = 0.0013f;                  // [m]   - One scale leaf
    uint32_t RootCount   = 4u;                       // [cnt] - Rootlets
    float    RootLength  = 0.018f;                   // [m]   - Rootlets
    Axis3D   EdgePigment { 0.36f, 0.06f, 0.045f };   // [0-1] - Red scales exposed to full sun
    float    EdgeShare   = 0.45f;                    // [0-1] - How far the red reaches inward
};

class ScaleFloatlet final : public ILaminaBlueprint
{
public:
    explicit ScaleFloatlet(ScaleFloatletProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.46f * Profile.Length; }

private:
    ScaleFloatletProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PAIRED FLOATLET
//------------------------------------------------------------------------------------------------------------------------

// 📝 Water spangles: paired hairy leaves folded along the midrib, with a third leaf hanging below as a tuft of false roots
struct PairedFloatletProfile
{
    uint32_t PairCount    = 4u;                       // [cnt] - Leaf pairs along the runner
    float    LeafLength   = 0.0135f;                  // [m]   - One leaf
    float    WidthRatio   = 0.84f;                    // [-]   - Leaf width relative to length
    float    FoldAngle    = 24.0f;                    // [°]   - Rise of both leaf halves
    float    PairSpacing  = 0.0120f;                  // [m]   - Distance between pairs
    uint32_t HairCount    = 26u;                      // [cnt] - Water-repellent hairs per leaf
    float    HairLength   = 0.0011f;                  // [m]   - Hairs
    uint32_t TuftCount    = 9u;                       // [cnt] - Filaments below each pair
    float    TuftLength   = 0.028f;                   // [m]   - Filaments
    Axis3D   TuftPigment  { 0.12f, 0.07f, 0.035f };   // [0-1] - Filaments
};

class PairedFloatlet final : public ILaminaBlueprint
{
public:
    explicit PairedFloatlet(PairedFloatletProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.42f * Profile.PairSpacing * static_cast<float>(Profile.PairCount); }

private:
    PairedFloatletProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
