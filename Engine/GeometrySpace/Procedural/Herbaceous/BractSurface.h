/*============================================================================================================================================
                                                               BRACTSURFACE.H
============================================================================================================================================*/
// 🧩 Rolled sheets from which tropical inflorescences are built: spathes, boats, scales and petals, and spikes that carry them in ranks or spirals

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FrondAxis.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <cstdint>
#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                         BRACT
//------------------------------------------------------------------------------------------------------------------------

// 💡 The spathe of an arum, the boat of a heliconia, the scale of a torch ginger and the petal of a canna are homologous: modified leaves. They share
//    one sheet whose section bends around its own axis
struct BractProfile
{
    float  Length         = 0.100f; // [m]   - Foot to tip along the curve
    float  Width          = 0.050f; // [m]   - Greatest width measured over the curved surface
    float  FootWidth      = 0.55f;  // [-]   - Width at the foot relative to the greatest width
    float  WidestPosition = 0.35f;  // [0-1] - Position of the greatest width
    float  TipShape       = 2.2f;   // [-]   - Higher keeps the sheet broad until close to its tip
    float  TipPoint       = 0.80f;  // [-]   - 0.5 = rounded, 1 = pointed
    float  Wrap           = 80.0f;  // [°]   - Turn of the section from middle to margin at the foot; 180 closes a tube
    float  WrapTip        = 45.0f;  // [°]   - Same turn at the tip
    float  Keel           = 0.0f;   // [°]   - Fold along the middle: turns a gutter into a boat
    float  Curl           = 0.0f;   // [°]   - Bend along the sheet; positive turns the tip toward its outer side
    float  CurlOnset      = 1.6f;   // [-]   - 1 bends evenly, higher gathers the bend at the tip
    float  Flare          = 0.0f;   // [°]   - Margins turned outward
    float  Ears           = 0.0f;   // [-]   - Rounded lobes reaching behind the foot, relative to the length (heart-shaped spathes)
    float  Undulation     = 0.0f;   // [-]   - Margin waves relative to the half width
    float  WaveCount      = 3.0f;   // [cnt] - Waves along the margin
    float  RibRelief      = 0.0f;   // [m]   - Height of the parallel veins
    float  RibCount       = 7.0f;   // [cnt] - Parallel veins on each half
    Axis3D Pigment        {};       // [0-1] - Inner side
    Axis3D FootPigment    {};       // [0-1] - Foot
    float  FootShare      = 0.30f;  // [0-1] - Extent of the foot colour
    Axis3D TipPigment     {};       // [0-1] - Tip
    float  TipShare       = 0.0f;   // [0-1] - Extent of the tip colour
    Axis3D MarginPigment  {};       // [0-1] - Margin
    float  MarginShare    = 0.0f;   // [0-1] - Extent of the margin colour
    Axis3D Underside      {};       // [0-1] - Outer side
    float  UndersideShare = 0.0f;   // [0-1] - 0 = both sides alike
};

// Append one sheet. Start lies in the middle of its foot; Facing is the inner side.
void AppendBract(
    PlantSite&          Site,
    const BractProfile& Profile,
    const LeafBasis&    Start,
    float               Scale,
    GrowthRandom&       Random,
    uint32_t            OrganIndex);

// Register an organ whose lower side carries the outer pigment of the profile.
[[nodiscard]] uint32_t RegisterBract(
    PlantSite&          Site,
    const BractProfile& Profile,
    OrganCategory       Category,
    uint32_t            ShootIndex);

//------------------------------------------------------------------------------------------------------------------------
//                                                      BRACT SPIKE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Bracts of an unopened bud share one ovoid. Every outer one ends a little lower, so the margins of all of them stay visible
struct ClosedBud
{
    BractProfile Bract  {};       // [-]   - Colours and veins of the bracts; Wrap sets the angle each of them covers
    uint32_t     Count  = 0u;     // [cnt] - Visible bracts; 0 omits the bud
    float        Length = 0.170f; // [m]   - Foot to tip
    float        Radius = 0.042f; // [m]   - Greatest radius
};

struct BractTier
{
    BractProfile Bract         {};
    uint32_t     Count         = 12u;     // [cnt] - Bracts
    float        Start         = 0.0f;    // [0-1] - Lowest bract along the rachis
    float        Finish        = 1.0f;    // [0-1] - Highest bract along the rachis
    float        Divergence    = 180.0f;  // [°]   - 180 = two ranks, 137.5 = spiral
    float        FootOpening   = 80.0f;   // [°]   - Angle between rachis and lowest bract
    float        TipOpening    = 45.0f;   // [°]   - Angle between rachis and highest bract
    float        FootScale     = 1.0f;    // [-]   - Size of the lowest bract
    float        TipScale      = 0.55f;   // [-]   - Size of the highest bract
    float        Radius        = 0.008f;  // [m]   - Distance between rachis axis and bract foot
    float        TipRadius     = 0.004f;  // [m]   - Same at the highest bract
    float        Drift         = 4.0f;    // [°]   - Irregularity of angle and position
    Axis3D       AgedPigment   {};        // [0-1] - Colour toward which the lowest, oldest bracts turn
    float        AgedShare     = 0.0f;    // [0-1] - Strength of that change
    uint32_t     FlowerCount   = 0u;      // [cnt] - Flowers standing in the axil of each bract
    float        FlowerLength  = 0.035f;  // [m]   - Flower tube
    float        FlowerRadius  = 0.0024f; // [m]   - Flower tube
    float        FlowerSpread  = 0.55f;   // [-]   - Width of the row of flowers relative to the bract
    float        FlowerLift    = 0.30f;   // [0-1] - 0 = flowers lie in the bract, 1 = they follow the rachis
    Axis3D       FlowerPigment {};        // [0-1] - Flower tubes
    Axis3D       FlowerTip     {};        // [0-1] - Their tips
};

struct BractSpikeProfile
{
    float                  Peduncle    = 0.10f;            // [m] - Bare stalk before the first bract
    float                  Length      = 0.40f;            // [m] - Rachis that carries bracts
    float                  AxisRadius  = 0.0060f;          // [m] - Stalk at its foot
    float                  TipRadius   = 0.0030f;          // [m] - Rachis at its tip
    GrowthInterval         Hang        { 0.0f, 0.0f };     // [°] - Turn of the stalk toward the ground
    float                  ZigZag      = 0.0f;             // [m] - Offset of the rachis from bract to bract
    Axis3D                 AxisPigment {};                 // [0-1] - Rachis
    Axis3D                 StalkPigment {};                // [0-1] - Bare stalk
    std::vector<BractTier> Tiers       {};                 // [-] - From the lowest to the highest group of bracts
    ClosedBud              Bud         {};                 // [-] - Unopened tip
};

class BractSpike final : public IBloomBlueprint
{
public:
    explicit BractSpike(BractSpikeProfile Settings) : Profile(std::move(Settings)) {}
    void ConstructBloom(PlantSite& Site, const BloomSite& Bloom, GrowthRandom Random) const override;

private:
    BractSpikeProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Arrange one tier of bracts along an axis.
void AppendBractTier(
    PlantSite&       Site,
    const BractTier& Tier,
    const AxisTrace& Axis,
    float            Scale,
    uint32_t         ShootIndex,
    GrowthRandom&    Random);

// Wrap overlapping bracts around one ovoid.
void AppendClosedBud(
    PlantSite&       Site,
    const ClosedBud& Bud,
    const LeafBasis& Start,
    float            Scale,
    uint32_t         ShootIndex,
    GrowthRandom&    Random);

// Walk a stalk that turns by Hang radians and the straight rachis it carries. RachisStart receives the position of the first bract.
[[nodiscard]] AxisTrace TraceRachis(
    const LeafBasis& Start,
    float            Peduncle,
    float            Length,
    float            Hang,
    GrowthRandom&    Random,
    float&           RachisStart);

} // namespace Frontier::GeometrySpace::Herbaceous
