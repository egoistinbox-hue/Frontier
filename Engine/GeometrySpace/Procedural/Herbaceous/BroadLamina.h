/*============================================================================================================================================
                                                               BROADLAMINA.H
============================================================================================================================================*/
// 🧩 Large tropical blades ruled along their lateral veins: paddles, hearts and arrowheads with pleats, wind tears, natural lobes, windows and patterns

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <cstdint>
#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        VENATION
//------------------------------------------------------------------------------------------------------------------------

// 💡 The venation is the blade: stations walk around one half of the leaf, and the tissue between two neighbours is one panel. Outline, relief,
//    tears, lobes, windows and colour patterns all read the same stations, so they can never disagree with the veins
struct VeinStation
{
    float RibAlong     = 0.0f; // [-] - Where the vein leaves its rib, along the midrib: 0 = petiole junction, 1 = tip, below 0 = behind the stalk
    float RibAcross    = 0.0f; // [-] - Distance of that point from the midrib; above 0 on the rib of a rear lobe
    float MarginAlong  = 0.0f; // [-] - Where the vein meets the margin
    float MarginAcross = 0.0f; // [-] - Distance of that point from the midrib
};

// 📝 Blade with one midrib and parallel lateral veins: bananas, heliconias, gingers, cannas
struct PaddleOutline
{
    uint32_t StationCount   = 26u;   // [cnt] - Sampled lateral veins on each side
    float    HalfWidth      = 0.14f; // [-]   - Greatest half width relative to the length
    float    WidestPosition = 0.42f; // [0-1] - Position of the greatest width
    float    FootWidth      = 0.42f; // [-]   - Width at the foot relative to the greatest width
    float    FootShape      = 0.75f; // [-]   - Below 1 the foot widens abruptly
    float    FootDrop       = 0.02f; // [-]   - Rounded ears reaching behind the junction
    float    TipShape       = 2.6f;  // [-]   - Higher keeps the blade broad until close to the tip
    float    TipPoint       = 0.60f; // [-]   - 0.5 = rounded, 1 = pointed
    float    Advance        = 0.05f; // [-]   - Forward run of a lateral vein from midrib to margin
};

// 📝 Blade with two rear lobes, each carried by a rib of its own: elephant ears, philodendrons, anthuriums
struct ArrowOutline
{
    uint32_t VeinCount      = 8u;    // [cnt] - Primary veins on each side in front of the junction
    float    HalfWidth      = 0.42f; // [-]   - Greatest half width relative to the front part of the blade
    float    WidestPosition = 0.06f; // [0-1] - Position of the greatest width in front of the junction
    float    TipShape       = 1.60f; // [-]   - Higher keeps the front part broad
    float    TipPoint       = 0.95f; // [-]   - 0.5 = rounded, 1 = pointed
    float    Advance        = 0.16f; // [-]   - Forward run of the primary veins
    float    LobeLength     = 0.42f; // [-]   - Reach of the rear lobes behind the junction
    float    LobeAxis       = 0.22f; // [-]   - Distance between lobe tip and midline
    float    LobeWidth      = 0.20f; // [-]   - Breadth of a lobe outside its rib
    float    SinusWidth     = 0.05f; // [-]   - Half of the opening between the lobes; negative lets them overlap
    float    Fusion         = 0.0f;  // [-]   - Tissue closing the sinus behind the stalk (peltate leaves)
};

[[nodiscard]] std::vector<VeinStation> FormulatePaddleVenation(const PaddleOutline& Outline);
[[nodiscard]] std::vector<VeinStation> FormulateArrowVenation(const ArrowOutline& Outline);

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROFILES
//------------------------------------------------------------------------------------------------------------------------

struct DivisionProfile
{
    float          TearDensity  = 0.0f;            // [1/m] - Wind tears along the veins per metre of blade half
    GrowthInterval TearDepth    { 0.72f, 0.28f };  // [0-1] - Torn share of the vein, measured from the margin
    GrowthInterval StripDroop   { 26.0f, 26.0f };  // [°]   - Extra hang of a strip between two tears
    float          StripTwist   = 0.35f;           // [-]   - Slant and curl of those strips
    float          SplitDepth   = 0.0f;            // [0-1] - Natural sinus between two primary veins, measured from the margin
    float          SplitSpread  = 0.10f;           // [0-1] - Variation of that depth
    float          SplitWidth   = 0.30f;           // [-]   - Opening at the margin relative to the panel
    float          LobeRounding = 0.10f;           // [-]   - Rounding of the lobe ends
    float          RippleDepth  = 0.0f;            // [-]   - Secondary lobes along the edges of the primary ones
    float          RippleCount  = 2.5f;            // [cnt] - Secondary lobes per edge
    float          Scallop      = 0.0f;            // [-]   - Margin drawn in between the primary veins
    float          WindowShare  = 0.0f;            // [0-1] - Panels with a hole beside the midrib
    float          WindowStart  = 0.07f;           // [0-1] - Inner end of a hole along the vein
    float          WindowFinish = 0.22f;           // [0-1] - Outer end of a hole
    float          WindowWidth  = 0.30f;           // [-]   - Width relative to the panel
    float          JuvenileScale = 0.0f;           // [-]   - Leaves below this size are still entire
    float          AdultScale   = 0.0f;            // [-]   - Leaves above this size are fully divided
    uint32_t       IntactPanels = 2u;              // [cnt] - Undivided panels beside the sinus
};

// 📝 A second pigment laid along the veins or between them
struct PatternProfile
{
    Axis3D Pigment       {};       // [0-1] - Second pigment
    float  RibBand       = 0.0f;   // [m]   - Half width of the band along midrib and rear ribs
    float  VeinBand      = 0.0f;   // [m]   - Half width of the band along primary veins
    float  MarginBand    = 0.0f;   // [m]   - Width of the band along the margin
    float  BlotchWidth   = 0.0f;   // [0-1] - Share of a panel covered by oval blotches that sit on the veins
    float  BlotchReach   = 0.80f;  // [0-1] - Length of the long blotches; every second one is shorter
    float  CentreShare   = 0.0f;   // [0-1] - Share of the blade washed with the pigment from the midrib outward
    float  SpeckleShare  = 0.0f;   // [0-1] - Tissue covered by spots
    float  SpeckleExtent = 0.012f; // [m]   - Size of one spot
    float  JunctionSpot  = 0.0f;   // [m]   - Radius of a spot above the end of the stalk (taro)
};

struct BroadProfile
{
    float                    Length         = 1.0f;              // [m]   - Petiole junction to tip
    std::vector<VeinStation> Venation       {};                  // [-]   - One half from foot or sinus to the tip; the other half mirrors it
    uint32_t                 PleatCount     = 1u;                // [cnt] - Parallel veins inside one panel
    float                    PleatGathering = 0.82f;             // [0-1] - Concentration of rows beside the veins
    float                    Asymmetry      = 0.05f;             // [-]   - Width difference between both halves
    float                    VeinBow        = 0.06f;             // [-]   - Curvature of the lateral veins toward the tip
    float                    VeinRelief     = 0.0014f;           // [m]   - Depth of the lateral veins on the upper side
    float                    Quilting       = 0.0030f;           // [m]   - Swelling of the tissue between them
    float                    CrossRelief    = 0.0f;              // [m]   - Relief of the fine veins between the lateral ones
    float                    CrossCount     = 9.0f;              // [cnt] - Fine veins along one lateral vein
    float                    CordRadius     = 0.0f;              // [m]   - Lateral veins standing out below the blade; 0 omits them
    GrowthInterval           Fall           { 50.0f, 20.0f };    // [°]   - Turn toward the ground from foot to tip
    float                    FallOnset      = 1.5f;              // [-]   - 1 bends evenly, higher keeps the foot straight
    GrowthInterval           Twist          { 0.0f, 12.0f };     // [°]   - Turn about the midrib
    GrowthInterval           Fold           { 10.0f, 8.0f };     // [°]   - Rise of both halves beside the midrib; negative hangs like a roof
    GrowthInterval           Sag            { -20.0f, 10.0f };   // [°]   - Further turn between midrib and margin
    float                    LobeFall       = 0.10f;             // [-]   - Drop of the rear lobes relative to the length
    float                    Undulation     = 0.02f;             // [-]   - Margin waves relative to the half width
    float                    WaveCount      = 5.0f;              // [cnt] - Waves along one half
    float                    RibRadius      = 0.008f;            // [m]   - Midrib at its foot
    float                    RibTaper       = 0.16f;             // [-]   - Midrib at the tip relative to its foot
    float                    RibOpening     = 82.0f;             // [°]   - Half angle of the midrib section
    float                    RibWall        = 0.72f;             // [-]   - Wall relative to the radius; lower values leave a deeper channel
    Axis3D                   RibPigment     {};                  // [0-1] - Lower side of the midrib
    Axis3D                   GroovePigment  {};                  // [0-1] - Channel on the upper side
    Axis3D                   VeinTint       { 1.18f, 1.16f, 1.05f }; // [-] - Pigment multiplier on the lateral veins
    Axis3D                   MarginTint     { 1.0f, 1.0f, 1.0f };    // [-] - Pigment multiplier at the margin
    Axis3D                   Underside      {};                  // [0-1] - Pigment of the lower side
    float                    UndersideShare = 0.0f;              // [0-1] - 0 = both sides alike, 1 = the lower side ignores the upper one
    float                    VernationAge   = 0.0f;              // [0-1] - Younger leaves are still rolled; 0 omits rolled leaves
    float                    RollRadius     = 0.016f;            // [m]   - Inner radius of the rolled blade
    float                    Coarseness     = 1.0f;              // [-]   - Multiplier on the preferred edge length for very large blades
    DivisionProfile          Division       {};
    PatternProfile           Pattern        {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      BROAD LAMINA
//------------------------------------------------------------------------------------------------------------------------

class BroadLamina final : public ILaminaBlueprint
{
public:
    explicit BroadLamina(BroadProfile Settings) : Profile(std::move(Settings)) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.5f * Profile.Length; }

    // Petioles end in the section with which the midrib begins, so both walls meet without a step.
    [[nodiscard]] const BroadProfile& QueryProfile() const noexcept { return Profile; }

private:
    BroadProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
