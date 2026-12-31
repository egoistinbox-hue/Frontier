/*============================================================================================================================================
                                                              LEAFBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Procedural leaf geometry: simple laminae, palmate lobed laminae and distichous needle sprays, each modelled leaf by leaf

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      SIMPLE LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 One undivided blade. The outline is two power-shaped quarter waves joined at the widest position, which covers
//    lanceolate (willow), elliptic (mangrove, fig), oblong (live oak) and acuminate ovate (tupelo) leaves
struct LaminaProfile
{
    float          Length         = 0.12f;           // [m]   - Blade length without petiole
    float          WidthRatio     = 0.45f;           // [-]   - Greatest width relative to length
    float          WidestPosition = 0.45f;           // [0-1] - Position of the greatest width
    float          BasalShape     = 0.70f;           // [-]   - < 1 rounded foot, > 1 wedge-shaped foot
    float          TipShape       = 1.10f;           // [-]   - < 1 blunt tip, > 1 drawn-out tip
    float          PetioleLength  = 0.020f;          // [m]   - Leaf stalk
    float          PetioleRadius  = 0.0011f;         // [m]   - Leaf stalk thickness
    float          FoldAngle      = 16.0f;           // [°]   - Rise of both halves above the midrib; negative rolls the margin under
    GrowthInterval CurlAngle      { 34.0f, 26.0f };  // [°]   - Downward arc from foot to tip
    float          SideCurve      = 0.0f;            // [°]   - Sickle bend inside the blade plane
    float          Undulation     = 0.05f;           // [-]   - Margin waves relative to blade width
    float          WaveCount      = 2.5f;            // [cnt] - Margin waves along the blade
    float          ToothDepth     = 0.0f;            // [0-1] - Margin teeth relative to half width
    uint32_t       SegmentCount   = 6u;              // [cnt] - Rows along the blade at hero detail
    Axis3D         MidribTint     { 1.25f, 1.22f, 1.10f }; // [-] - Pigment multiplier along the midrib
};

class SimpleLamina final : public ILeafBlueprint
{
public:
    explicit SimpleLamina(LaminaProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override { return 0.68f * Profile.Length * Profile.Length * Profile.WidthRatio; }

private:
    [[nodiscard]] float EvaluateHalfWidth(float Fraction) const noexcept;

    LaminaProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      PALMATE LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 Lobes radiate from the petiole; each carries its own vein, pleat and toothed margins (maples)
struct PalmateProfile
{
    float          Length         = 0.095f;          // [m]   - Petiole junction to central lobe tip
    uint32_t       LobeCount      = 3u;              // [cnt] - 3 or 5
    float          LobeSpread     = 52.0f;           // [°]   - Angle between neighbouring lobes
    float          LateralShare   = 0.74f;           // [-]   - Length of the next lobes relative to the central one
    float          BasalShare     = 0.42f;           // [-]   - Length of the outermost lobes when LobeCount is 5
    float          SinusDepth     = 0.52f;           // [0-1] - Depth of the notch between lobes
    float          LobeFullness   = 0.13f;           // [-]   - Outward bulge of the lobe margins
    float          ToothDepth     = 0.055f;          // [-]   - Teeth relative to leaf length
    float          Pleat          = 0.10f;           // [-]   - Rise of the lamina between veins
    GrowthInterval CupAngle       { 24.0f, 30.0f };  // [°]   - Overall droop of the lobes
    float          PetioleLength  = 0.075f;          // [m]   - Long, thin stalk
    float          PetioleRadius  = 0.0010f;         // [m]   - Leaf stalk thickness
    Axis3D         PetiolePigment { 0.30f, 0.05f, 0.035f }; // [0-1] - Red stalks of swamp red maple
};

class PalmateLamina final : public ILeafBlueprint
{
public:
    explicit PalmateLamina(PalmateProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override { return 0.62f * Profile.Length * Profile.Length; }

private:
    PalmateProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     DISTICHOUS SPRAY
//------------------------------------------------------------------------------------------------------------------------

// 📝 Deciduous branchlet of bald cypress: a thin rachis with two flat ranks of folded needles, every needle its own geometry
struct SprayProfile
{
    float          Length         = 0.19f;           // [m]   - Rachis length
    uint32_t       PairCount      = 14u;             // [cnt] - Needle pairs at hero detail
    float          NeedleLength   = 0.036f;          // [m]   - Longest needle
    float          NeedleWidth    = 0.0054f;         // [m]   - Needle width
    float          NeedleAngle    = 62.0f;           // [°]   - Opening between rachis and needle
    float          Keel           = 0.32f;           // [-]   - Fold along the needle relative to its width
    float          RankLift       = 10.0f;           // [°]   - Shallow V between both ranks
    GrowthInterval CurlAngle      { 30.0f, 26.0f };  // [°]   - Downward arc of the rachis
    float          RachisRadius   = 0.0009f;         // [m]   - Rachis thickness
};

class DistichousSpray final : public ILeafBlueprint
{
public:
    explicit DistichousSpray(SprayProfile Settings) : Profile(Settings) {}

    void ConstructLeaf(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;
    [[nodiscard]] float EstimateLaminaArea() const noexcept override
    {
        return 1.1f * static_cast<float>(Profile.PairCount) * Profile.NeedleLength * Profile.NeedleWidth;
    }
    [[nodiscard]] uint32_t EstimateTriangles() const noexcept override { return 5u * Profile.PairCount; }

private:
    SprayProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
