/*============================================================================================================================================
                                                              BLOOMBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Flowers and seed heads: whorled blossoms, velvet spikes (cattail), floret spikes and feathery panicles

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     WHORLED BLOOM
//------------------------------------------------------------------------------------------------------------------------

struct PetalWhorl
{
    uint32_t Count          = 8u;      // [cnt] - Petals in this whorl
    float    Length         = 0.055f;  // [m]   - Petal length
    float    Width          = 0.018f;  // [m]   - Petal width
    float    OpeningAngle   = 60.0f;   // [°]   - Tilt away from the flower axis when fully open
    float    CurlAngle      = -28.0f;  // [°]   - Bend along the petal; negative curls back toward the axis
    float    Cup            = 0.30f;   // [-]   - Hollow across the petal relative to its width
    float    WidestPosition = 0.55f;   // [0-1] - Position of the greatest width
    float    TipShape       = 0.80f;   // [-]   - < 1 blunt, > 1 pointed
    Axis3D   Pigment        {};        // [0-1] - Outer half of the petal
    Axis3D   FootPigment    {};        // [0-1] - Foot of the petal
};

struct BloomProfile
{
    std::vector<PetalWhorl> Whorls         {};              // [-]   - Outermost first
    GrowthInterval          Openness       { 0.85f, 0.25f }; // [0-1] - 0 = bud, 1 = fully open
    float                   DiscRadius     = 0.006f;        // [m]   - Receptacle or pod radius at its upper end; 0 omits it
    float                   DiscHeight     = 0.008f;        // [m]   - Receptacle height
    float                   DiscFoot       = 0.55f;         // [-]   - Lower radius relative to DiscRadius
    Axis3D                  DiscPigment    {};              // [0-1] - Receptacle
    uint32_t                StamenCount    = 0u;            // [cnt] - Filaments around the receptacle
    float                   StamenLength   = 0.014f;        // [m]   - Filament length
    Axis3D                  StamenPigment  {};              // [0-1] - Filaments
};

class WhorledBloom final : public IBloomBlueprint
{
public:
    explicit WhorledBloom(BloomProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    BloomProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      VELVET SPIKE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Cattail: a dense brown cylinder, a short bare gap, then the slim withered male spike
struct VelvetProfile
{
    float  Length      = 0.17f;   // [m]   - Brown cylinder
    float  Radius      = 0.0125f; // [m]   - Brown cylinder
    float  MaleLength  = 0.12f;   // [m]   - Upper spike
    float  MaleRadius  = 0.0040f; // [m]   - Upper spike
    float  BareGap     = 0.0f;    // [m]   - Additional naked stem between both spikes (narrowleaf cattail)
    float  Fuzz        = 0.05f;   // [-]   - Surface roughness relative to Radius
    float  FluffShare  = 0.14f;   // [0-1] - Spikes bursting into seed fluff
    Axis3D Pigment     {};        // [0-1] - Cylinder
    Axis3D MalePigment {};        // [0-1] - Upper spike
    Axis3D FluffPigment {};       // [0-1] - Seed fluff
};

class VelvetSpike final : public IBloomBlueprint
{
public:
    explicit VelvetSpike(VelvetProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    VelvetProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      FLORET SPIKE
//------------------------------------------------------------------------------------------------------------------------

struct FloretProfile
{
    float          Length       = 0.12f;          // [m]   - Flowering axis
    float          CoreRadius   = 0.0035f;        // [m]   - Axis thickness
    uint32_t       FloretCount  = 70u;            // [cnt] - Small flowers at hero detail
    float          FloretLength = 0.011f;         // [m]   - Floret petals
    float          FloretWidth  = 0.0055f;        // [m]   - Floret petals
    uint32_t       PetalCount   = 4u;             // [cnt] - Petals per floret
    GrowthInterval NodAngle     { 6.0f, 6.0f };   // [°]   - Bend of the axis (lizard's tail nods deeply)
    float          TipTaper     = 0.45f;          // [-]   - Floret size at the tip
    Axis3D         Pigment      {};               // [0-1] - Open florets
    Axis3D         BudPigment   {};               // [0-1] - Unopened tip
    Axis3D         CorePigment  {};               // [0-1] - Axis
};

class FloretSpike final : public IBloomBlueprint
{
public:
    explicit FloretSpike(FloretProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    FloretProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        PANICLE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Plume of reed and sawgrass: branches leave a common axis in tiers and droop to the leeward side under rows of spikelets
struct PanicleProfile
{
    float          Length         = 0.28f;          // [m]   - Main axis
    uint32_t       BranchCount    = 34u;            // [cnt] - Branches at hero detail
    float          BranchLength   = 0.125f;         // [m]   - Longest branch
    float          BranchAngle    = 42.0f;          // [°]   - Opening between axis and branch
    float          BranchDroop    = 60.0f;          // [°]   - Bend of the branches
    uint32_t       SpikeletCount  = 13u;            // [cnt] - Spikelets per branch at hero detail
    float          SpikeletLength = 0.013f;         // [m]   - Spikelet length
    float          SpikeletWidth  = 0.0034f;        // [m]   - Spikelet width
    float          Leeward        = 0.45f;          // [0-1] - Gathering of the branches on one side
    GrowthInterval NodAngle       { 28.0f, 14.0f }; // [°]   - Bend of the main axis
    Axis3D         Pigment        {};               // [0-1] - Spikelets
    Axis3D         AgedPigment    {};               // [0-1] - Oldest spikelets
};

class PanicleBloom final : public IBloomBlueprint
{
public:
    explicit PanicleBloom(PanicleProfile Settings) : Profile(Settings) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    PanicleProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
