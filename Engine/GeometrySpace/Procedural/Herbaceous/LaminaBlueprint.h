/*============================================================================================================================================
                                                             LAMINABLUEPRINT.H
============================================================================================================================================*/
// 🧩 Leaf shapes of herbaceous plants: ribbons (reeds, sedges, irises) and polar laminae (pads, hearts, arrowheads)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     RIBBON LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 Any blade much longer than wide. The path bends under gravity; a share of blades is broken over, as in every real reed bed
struct RibbonProfile
{
    float          Length        = 1.40f;          // [m]   - Blade length
    float          Width         = 0.018f;         // [m]   - Greatest width
    float          FootWidth     = 0.70f;          // [-]   - Width at the foot relative to Width
    float          WidestPosition = 0.35f;         // [0-1] - Position of the greatest width
    float          TipShape      = 0.80f;          // [-]   - < 1 abrupt tip, > 1 long drawn-out tip
    GrowthInterval ArchAngle     { 40.0f, 24.0f }; // [°]   - Total bend toward the ground
    float          ArchOnset     = 2.2f;           // [-]   - Concentration of the bend near the tip
    float          FoldAngle     = 18.0f;          // [°]   - V-shaped fold along the midrib
    float          TwistAngle    = 50.0f;          // [°]   - Largest twist along the blade
    float          BrokenShare   = 0.06f;          // [0-1] - Blades snapped over
    float          ToothDepth    = 0.0f;           // [0-1] - Margin teeth relative to half width (sawgrass)
    uint32_t       SegmentCount  = 16u;            // [cnt] - Rows at hero detail
    Axis3D         MidribTint    { 1.16f, 1.14f, 1.08f }; // [-] - Pigment multiplier along the midrib
};

class RibbonLamina final : public ILaminaBlueprint
{
public:
    explicit RibbonLamina(RibbonProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.5f * Profile.Length; }

private:
    RibbonProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      POLAR LAMINA
//------------------------------------------------------------------------------------------------------------------------

struct OutlineKnot
{
    float Angle = 0.0f; // [°] - Direction from the petiole, 0 = tip, 180 = straight back
    float Reach = 1.0f; // [-] - Distance to the margin relative to Length
};

// 💡 One outline table covers every leaf whose petiole meets the blade inside it: ending the table short of 180° leaves the
//    slit of a water lily, two long rear lobes make an arrowhead, and a closed table makes the shield of a lotus
struct PolarProfile
{
    float                    Length       = 0.13f;          // [m]   - Petiole junction to tip
    std::vector<OutlineKnot> Outline      { { 0.0f, 1.0f }, { 90.0f, 1.0f }, { 178.0f, 1.0f } }; // [-] - One half; the other is mirrored
    bool                     ShieldEnabled = false;         // [-]   - Weld the margin at 180° (peltate leaf)
    uint32_t                 RingCount    = 6u;             // [cnt] - Rings between petiole and margin at hero detail
    uint32_t                 Refinement   = 4u;             // [cnt] - Sectors per outline interval at hero detail
    GrowthInterval           Cup          { 0.0f, 0.02f };  // [-]   - Rise of the margin relative to Length
    float                    Fold         = 0.0f;           // [-]   - Rise of both halves above the midrib
    GrowthInterval           Droop        { 0.0f, 0.0f };   // [-]   - Fall of tip and rear lobes
    float                    RimCurl      = 0.0f;           // [-]   - Upturned outer rim
    float                    RimStart     = 0.86f;          // [0-1] - Where that rim begins
    float                    RimUpright   = 0.0f;           // [0-1] - 1 = the rim stands as a vertical wall (Victoria)
    float                    Quilting     = 0.0f;           // [-]   - Tissue bulging between radial and cross veins
    float                    Undulation   = 0.015f;         // [-]   - Margin waves
    float                    WaveCount    = 5.0f;           // [cnt] - Margin waves around the leaf
    uint32_t                 VeinCount    = 14u;            // [cnt] - Radiating veins
    float                    VeinRelief   = 0.008f;         // [-]   - Height of vein ridges
    Axis3D                   VeinTint     { 1.18f, 1.16f, 1.05f }; // [-] - Pigment multiplier on veins
    Axis3D                   RimTint      { 1.0f, 1.0f, 1.0f };    // [-] - Pigment multiplier at the margin
};

class PolarLamina final : public ILaminaBlueprint
{
public:
    explicit PolarLamina(PolarProfile Settings) : Profile(std::move(Settings)) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return Profile.Length; }

private:
    [[nodiscard]] float EvaluateReach(float Angle) const noexcept;

    PolarProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      BLADE LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 Any simple leaf with a midvein and lateral veins. It shares the vein-aligned tissue of the ferns, so margins, relief and teeth
//    stay resolved at every tier
struct BladeProfile
{
    float          Length    = 0.220f;          // [m]   - Blade length
    SegmentProfile Tissue    {};                // [-]   - Outline, veins, margin and relief
};

class BladeLamina final : public ILaminaBlueprint
{
public:
    explicit BladeLamina(BladeProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.5f * Profile.Length; }

private:
    BladeProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
