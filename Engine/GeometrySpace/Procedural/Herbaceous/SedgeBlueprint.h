/*============================================================================================================================================
                                                              SEDGEBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Sedges, rushes and burr-reeds: tufts of leafless culms, rayed umbels, spikes of beaked sacs and burr heads

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <memory>
#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       RUSH TUFT
//------------------------------------------------------------------------------------------------------------------------

// 📝 Stems that do the work of leaves: round in rushes, three-edged in sedges. The flower head may sit at the tip or, as in soft rush,
//    below it, where the culm seems to grow straight on
struct RushTuftProfile
{
    GrowthInterval                         StemCount    { 60.0f, 14.0f };  // [cnt] - Culms per shoot
    GrowthInterval                         Height       { 0.85f, 0.16f };  // [m]   - Culm length above water
    float                                  Radius       = 0.0014f;         // [m]   - Culm thickness at the foot
    float                                  TipRatio     = 0.38f;           // [-]   - Thickness at the tip relative to the foot
    uint32_t                               EdgeCount    = 0u;              // [cnt] - 3 = triangular culm
    float                                  EdgeRelief   = 0.16f;           // [-]   - Prominence of these edges
    float                                  TuftRadius   = 0.045f;          // [m]   - Spread of the culm feet
    float                                  InnerOpening = 2.0f;            // [°]   - Tilt of central culms
    float                                  OuterOpening = 24.0f;           // [°]   - Tilt of marginal culms
    GrowthInterval                         Arch         { 14.0f, 12.0f };  // [°]   - Bend under the culm's own weight
    float                                  DeadShare    = 0.10f;           // [0-1] - Straw-coloured culms of last year
    std::shared_ptr<const IBloomBlueprint> Bloom        {};                // [-]   - Flower head
    float                                  BloomShare   = 0.50f;           // [0-1] - Culms in flower
    float                                  BloomPosition = 1.0f;           // [0-1] - Position of the head along the culm
    uint32_t                               SheathCount  = 1u;              // [cnt] - Brown sheaths clasping each foot
    Axis3D                                 SheathPigment { 0.12f, 0.055f, 0.026f }; // [0-1] - Sheaths
};

class RushTuftGrowth final : public IShootRule
{
public:
    explicit RushTuftGrowth(RushTuftProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "rush_tuft"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    RushTuftProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      RAYED UMBEL
//------------------------------------------------------------------------------------------------------------------------

// 📝 One layout covers papyrus mops, woolgrass plumes, bulrush clusters, rush cymes and the white stars of whitetop sedge
struct UmbelProfile
{
    uint32_t       RayCount        = 9u;                // [cnt] - Rays leaving the culm
    GrowthInterval RayLength       { 0.045f, 0.030f };  // [m]   - Ray length
    float          RayRadius       = 0.00045f;          // [m]   - Ray thickness
    float          RaySpread       = 74.0f;             // [°]   - Opening of the outermost rays
    float          RaySag          = 70.0f;             // [°]   - Bend of the rays toward the ground
    uint32_t       SecondaryCount  = 2u;                // [cnt] - Further rays on every ray
    float          SecondaryShare  = 0.36f;             // [-]   - Their length relative to the ray
    float          SecondaryStart  = 0.95f;             // [0-1] - Where they leave the ray
    uint32_t       SpikeletCount   = 4u;                // [cnt] - Spikelets on every ray end
    float          SpikeletLength  = 0.0070f;           // [m]   - Single spikelet
    float          SpikeletWidth   = 0.0030f;           // [m]   - Single spikelet
    uint32_t       WoolCount       = 0u;                // [cnt] - Hairs on every spikelet (woolgrass)
    float          WoolLength      = 0.0060f;           // [m]   - Hair length
    uint32_t       BractCount      = 1u;                // [cnt] - Leafy bracts below the rays
    GrowthInterval BractLength     { 0.050f, 0.020f };  // [m]   - Bract length
    float          BractWidth      = 0.0030f;           // [m]   - Bract width
    float          BractSpread     = 20.0f;             // [°]   - Opening of the bracts
    float          BractPale       = 0.0f;              // [0-1] - Bleached share at the bract foot (whitetop sedge)
    Axis3D         RayPigment      {};                  // [0-1] - Rays
    Axis3D         SpikeletPigment {};                  // [0-1] - Scales of the spikelets
    Axis3D         WoolPigment     {};                  // [0-1] - Hairs
    Axis3D         BractPigment    {};                  // [0-1] - Green part of the bracts
    Axis3D         PalePigment     { 0.86f, 0.87f, 0.80f }; // [0-1] - Bleached part of the bracts
};

class UmbelBloom final : public IBloomBlueprint
{
public:
    explicit UmbelBloom(UmbelProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    UmbelProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      SEDGE SPIKES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Carex: a slim male spike on top, below it cylinders packed with beaked sacs that hang or bristle depending on the species
struct SedgeSpikeProfile
{
    uint32_t       SpikeCount     = 4u;                 // [cnt] - Female spikes
    float          SpikeSpacing   = 0.040f;             // [m]   - Distance between their insertions
    GrowthInterval PeduncleLength { 0.032f, 0.010f };   // [m]   - Stalk of a female spike
    GrowthInterval SpikeLength    { 0.066f, 0.014f };   // [m]   - Female spike
    float          SpikeRadius    = 0.0016f;            // [m]   - Axis to the foot of the sacs
    float          SpikeSag       = 150.0f;             // [°]   - Bend of stalk and spike toward the ground
    uint32_t       SacCount       = 120u;               // [cnt] - Sacs on one spike
    float          SacLength      = 0.0036f;            // [m]   - Sac without its awn
    float          SacWidth       = 0.0017f;            // [m]   - Sac width
    float          SacSpread      = 42.0f;              // [°]   - Opening between axis and sac
    float          AwnLength      = 0.0045f;            // [m]   - Bristle on every scale
    uint32_t       MaleCount      = 1u;                 // [cnt] - Male spikes at the tip
    float          MaleLength     = 0.050f;             // [m]   - Male spike
    float          MaleRadius     = 0.0018f;            // [m]   - Male spike
    float          BractLength    = 0.200f;             // [m]   - Leafy bract below every spike
    float          BractWidth     = 0.0042f;            // [m]   - Bract width
    Axis3D         SacPigment     {};                   // [0-1] - Sacs
    Axis3D         AwnPigment     {};                   // [0-1] - Bristles
    Axis3D         MalePigment    {};                   // [0-1] - Male spike
    Axis3D         BractPigment   {};                   // [0-1] - Bracts
};

class SedgeSpikes final : public IBloomBlueprint
{
public:
    explicit SedgeSpikes(SedgeSpikeProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    SedgeSpikeProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       BURR SPIKE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Burr-reed: spiny green balls below, smaller cream pollen balls above, all seated on one zigzag axis
struct BurrProfile
{
    uint32_t FemaleCount   = 4u;       // [cnt] - Fruiting heads
    float    FemaleRadius  = 0.0115f;  // [m]   - Fruiting head
    uint32_t MaleCount     = 6u;       // [cnt] - Pollen heads
    float    MaleRadius    = 0.0058f;  // [m]   - Pollen head
    float    HeadSpacing   = 0.034f;   // [m]   - Distance between heads
    uint32_t AcheneCount   = 84u;      // [cnt] - Beaked fruits on one head
    float    AxisRadius    = 0.0024f;  // [m]   - Axis thickness
    Axis3D   FemalePigment {};         // [0-1] - Fruiting heads
    Axis3D   BeakPigment   {};         // [0-1] - Beaks
    Axis3D   MalePigment   {};         // [0-1] - Pollen heads
    Axis3D   AxisPigment   {};         // [0-1] - Axis
};

class BurrSpike final : public IBloomBlueprint
{
public:
    explicit BurrSpike(BurrProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    BurrProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Append one keeled, arching strap: bracts of sedges and the leaves of small marsh herbs.
void AppendStrap(
    PlantSite&       Site,
    const LeafBasis& Start,
    float            Length,
    float            Width,
    float            Fall,
    float            PaleShare,
    Axis3D           PalePigment,
    Axis3D           Pigment,
    uint32_t         OrganIndex,
    GrowthRandom&    Random);

} // namespace Frontier::GeometrySpace::Herbaceous
