/*============================================================================================================================================
                                                           MARSHFLOWERBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Distinctive marsh herbs: spadices with and without spathes, two-lipped racemes and the pitcher leaves of carnivorous plants

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BractSurface.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <memory>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      SPADIX BLOOM
//------------------------------------------------------------------------------------------------------------------------

// 📝 Hundreds of tiny flowers in a spiral on a fleshy axis. Swamp lantern wraps it in a yellow hood, golden club leaves it naked on a white stalk
struct SpadixProfile
{
    float    SpadixLength  = 0.050f;  // [m]   - Flowering part
    float    SpadixRadius  = 0.0042f; // [m]   - Flowering part
    uint32_t FloretCount   = 190u;    // [cnt] - Flowers
    float    CollarLength  = 0.0f;    // [m]   - Bleached stalk below the flowers (golden club)
    float    CollarRadius  = 0.0046f; // [m]   - Bleached stalk
    float    SpatheLength  = 0.0f;    // [m]   - Hood; 0 omits it
    float    SpatheWidth   = 0.085f;  // [m]   - Hood
    float    SpatheRecline = 16.0f;   // [°]   - Lean of the hood away from the spadix
    Axis3D   SpadixPigment {};        // [0-1] - Flowers
    Axis3D   CollarPigment {};        // [0-1] - Bleached stalk
    Axis3D   SpathePigment {};        // [0-1] - Hood

    // 📝 Tropical arums: a rolled spathe replaces the hood, and the spadix is divided into zones from its foot to its tip
    std::shared_ptr<const BractProfile> Spathe {};              // [-]   - Rolled spathe; empty keeps the hood
    float                               SpatheTilt    = 0.0f;   // [°]   - Angle between stalk and spathe; near 90 it lies flat behind the spadix
    float                               SpadixTilt    = 0.0f;   // [°]   - Angle between stalk and spadix, away from the spathe
    float                               Taper         = 0.80f;  // [-]   - Girth at the tip relative to the foot
    float                               FemaleShare   = 0.0f;   // [0-1] - Lower zone of pistils
    float                               SterileShare  = 0.0f;   // [0-1] - Narrow zone above them
    float                               AppendixShare = 0.0f;   // [0-1] - Smooth sterile tip without flowers
    float                               FloretRelief  = 0.85f;  // [-]   - Elongation of the flowers away from the axis
    Axis3D                              FemalePigment   {};     // [0-1] - Pistils
    Axis3D                              AppendixPigment {};     // [0-1] - Sterile tip
};

class SpadixBloom final : public IBloomBlueprint
{
public:
    explicit SpadixBloom(SpadixProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    SpadixProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      LIPPED SPIKE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Raceme of lobelia: each split tube ends in two narrow upper lobes and a broad lower lip of three
struct LippedProfile
{
    float    Length        = 0.21f;   // [m]   - Raceme
    float    AxisRadius    = 0.0022f; // [m]   - Raceme axis
    uint32_t FlowerCount   = 26u;     // [cnt] - Flowers and buds
    float    TubeLength    = 0.026f;  // [m]   - Corolla tube
    float    TubeRadius    = 0.0021f; // [m]   - Corolla tube
    float    LobeLength    = 0.019f;  // [m]   - Lobe of the lower lip
    float    LobeWidth     = 0.0072f; // [m]   - Lobe of the lower lip
    float    BudShare      = 0.30f;   // [0-1] - Unopened tip of the raceme
    Axis3D   Pigment       {};        // [0-1] - Corolla
    Axis3D   ColumnPigment {};        // [0-1] - Fused stamens
    Axis3D   AxisPigment   {};        // [0-1] - Axis and calyx
};

class LippedSpike final : public IBloomBlueprint
{
public:
    explicit LippedSpike(LippedProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    LippedProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     PITCHER LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 A leaf rolled into a trumpet: narrow foot, winged seam, rolled nectar lip and a lid that shields the mouth from rain
struct PitcherProfile
{
    float  Height       = 0.56f;   // [m]   - Foot to lip
    float  FootRadius   = 0.0048f; // [m]   - Tube at its foot
    float  MouthRadius  = 0.0290f; // [m]   - Tube at the lip
    float  WingDepth    = 0.0090f; // [m]   - Flange along the front seam
    float  LidLength    = 0.088f;  // [m]   - Lid including its neck
    float  LidWidth     = 0.092f;  // [m]   - Lid
    float  NeckWidth    = 0.020f;  // [m]   - Column carrying the lid
    float  Arch         = 7.0f;    // [°]   - Bend of the tube
    Axis3D VeinPigment  {};        // [0-1] - Veins of throat and lid
};

class PitcherLamina final : public ILaminaBlueprint
{
public:
    explicit PitcherLamina(PitcherProfile Settings) : Profile(Settings) {}
    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 2.0f * Profile.MouthRadius; }

private:
    PitcherProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
