/*============================================================================================================================================
                                                            FOLIAGEGROWTH.H
============================================================================================================================================*/
// 🧩 Rosettes, flowering stalks, forked trees, shrubs, tussocks and Welwitschia, all grown from one skin

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/SucculentGrowth.h"

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        ROSETTES
//------------------------------------------------------------------------------------------------------------------------

struct LeafSpray
{
    BladeShape Leaf       {};
    uint32_t   Leaflets   = 0u;      // [cnt] - Pairs on a feathered leaf; 0 = simple leaf
    float      RachisLength = 0.05f; // [m]
    float      RachisRadius = 0.0006f; // [m]
    bool       Terminal   = true;    // [-]   - Feathered leaf ends in a leaflet
    uint32_t   PerSite    = 1u;      // [cnt] - 1 alternate, 2 opposite, more = tufted
    uint32_t   Sites      = 8u;      // [cnt] - Along each twig
    float      Angle      = 0.9f;    // [rad]
    float      From       = 0.15f;   // [0-1]
    float      Arch       = 0.0f;    // [rad] - Fall of a palm frond; above 0 the leaflets also follow its outline
    bool       Palmate    = false;   // [-]   - Leaflets radiate from the stalk tip like fingers
};

struct RosetteShape
{
    uint32_t   LeafCount   = 40u;
    BladeShape Leaf        {};
    float      CoreRadius  = 0.05f;             // [m]   - Stem hidden by the leaf bases
    float      CoreHeight  = 0.08f;             // [m]
    float      InnerAngle  = 0.10f;             // [rad] - Newest leaf against the axis
    float      OuterAngle  = 1.35f;             // [rad] - Oldest leaf against the axis
    float      AnglePower  = 0.85f;             // [-]   - Below 1 = the rosette opens early
    float      YoungScale  = 0.45f;             // [-]   - Newest leaf over Leaf.Length
    float      OldBend     = 0.0f;              // [rad] - Extra bend of the oldest leaves
    float      Divergence  = GoldenDivergence;  // [rad]
    float      FootWidth   = 0.60f;             // [-]   - Leaf base over the core radius
    uint32_t   SkirtCount  = 0u;                // [cnt] - Dead leaves below the living ones
    Axis3D     SkirtPigment { 0.33f, 0.24f, 0.14f };
    Axis3D     YoungPigment { 0.0f, 0.0f, 0.0f }; // [0-1] - Black = as Leaf
    float      Jitter      = 0.05f;             // [rad]
    LeafSpray  Frond       { .Sites = 0u };     // [-]   - Leaflets above 0 replace the blades with feathered leaves
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     FLOWERING STALKS
//------------------------------------------------------------------------------------------------------------------------

enum class StalkCategory : uint8_t
{
    Raceme  = 0u, // [-] - Flowers along one stalk
    Panicle = 1u, // [-] - Side branches with flowers along them
    Tiered  = 2u, // [-] - Side branches with flower clusters at their ends, as on agaves
};

struct StalkShape
{
    StalkCategory Category    = StalkCategory::Raceme;
    LimbShape     Axis        { .Length = 0.6f, .FootRadius = 0.008f, .TipRadius = 0.004f, .Rows = 40u, .Columns = 12u, .Tissue = TissueCategory::Epidermis };
    uint32_t      Bracts      = 10u;   // [cnt] - Scales on the lower stalk
    BladeShape    Bract       { .Length = 0.03f, .Width = 0.012f, .Thickness = 0.0008f, .FootWidth = 0.8f, .WidestPosition = 0.2f, .Rows = 5u, .Columns = 6u, .Tissue = TissueCategory::Papery };
    float         FlowerFrom  = 0.55f; // [0-1] - Along the stalk
    uint32_t      Flowers     = 40u;   // [cnt] - On the main stalk, or per branch
    uint32_t      Branches    = 0u;
    float         BranchLength = 0.25f; // [m]  - Longest branch
    float         BranchAngle = 1.1f;  // [rad] - Against the stalk
    float         BranchRise  = 0.6f;  // [rad] - Upturn along the branch
    float         BranchTaper = 0.45f; // [-]   - Length of the uppermost branch over the longest
    float         FlowerAngle = 1.2f;  // [rad] - Against the stalk; above π/2 the flowers nod
    float         BudShare    = 0.30f; // [0-1] - Upper flowers that are still closed
    FlowerShape   Flower      {};
    FruitShape    Fruit       {};
    float         FruitShare  = 0.0f;  // [0-1] - Lower flowers that already became fruit
};
void GrowStalk(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const StalkShape& Shape, float Flowering, GrowthRandom Random);

// Grow the rosette on Foot. The stalk, when there is one, continues the axis; side stalks leave between the inner leaves.
void GrowRosette(ContiguousSurface& Skin, std::span<const uint32_t> Foot, const Carriage& Start, const RosetteShape& Shape, const StalkShape* Stalk, uint32_t SideStalks, const GrowthSettings& Settings, GrowthRandom Random);

struct RosettePlan
{
    RosetteShape Rosette     {};
    StalkShape   Stalk       {};
    uint32_t     Stalks      = 0u;     // [cnt] - 0 = not in flower
    bool         Terminal    = false;  // [-]   - The stalk ends the axis; otherwise it leaves from the side
    uint32_t     Offsets     = 0u;     // [cnt] - Young rosettes on the same rootstock
    float        OffsetScale = 0.45f;  // [-]
    float        OffsetReach = 0.30f;  // [m]
    // Trunk: 0 forks = none or a single stem
    LimbShape    Trunk       { .Length = 0.0f };
    uint32_t     Forks       = 0u;     // [cnt] - Generations of dichotomous branching
    float        ForkAngle   = 0.45f;  // [rad]
    float        ForkRatio   = 0.72f;  // [-]   - Length of a branch over its bearer
    float        GirthRatio  = 0.74f;  // [-]
    float        TripleShare = 0.22f;  // [0-1] - Forks into three instead of two
    float        ForkLift    = 0.35f;  // [-]   - Upturn of every branch
    ThornShape   TrunkThorn  {};
    uint32_t     TrunkThorns = 0u;     // [cnt]
    RootShape    Root        {};
};
void GrowRosettePlant(ContiguousSurface& Skin, const GrowthSettings& Settings, const RosettePlan& Plan, GrowthRandom Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                         SHRUBS
//------------------------------------------------------------------------------------------------------------------------

struct TwigTier
{
    LimbShape Axis     {};
    uint32_t  Branches = 5u;    // [cnt] - Limbs of the next tier on each limb
    float     Angle    = 0.8f;  // [rad] - Of those limbs against this one
    float     From     = 0.25f; // [0-1]
    float     To       = 0.95f; // [0-1]
    float     Falloff  = 0.55f; // [-]   - Length of the uppermost over the lowest
};

struct ShrubPlan
{
    uint32_t              Stems       = 5u;
    float                 StandRadius = 0.05f; // [m]
    float                 Splay       = 0.7f;  // [rad]
    bool                  Forked      = false; // [-]   - Stems share a trunk that forks instead of a crown
    LimbShape             Trunk       {};
    std::vector<TwigTier> Tiers       {};
    LeafSpray             Foliage     {};
    uint32_t              FoliageFrom = 1u;    // [idx] - First tier that bears leaves
    uint32_t              FoliageUntil = 9u;   // [idx] - First tier above the leaves, for bare flower stalks
    FlowerShape           Flower      {};
    float                 FlowerShare = 0.6f;  // [0-1] - Youngest limbs that end in a flower
    uint32_t              Umbel       = 1u;    // [cnt] - Flowers per head
    uint32_t              AxilFlowers = 0u;    // [cnt] - Flowers along each youngest limb
    float                 Pedicel     = 0.008f;// [m]
    float                 PedicelRadius = 0.0005f; // [m]
    Axis3D                PedicelPigment { 0.14f, 0.2f, 0.08f };
    FruitShape            Fruit       {};
    uint32_t              Fruits      = 0u;    // [cnt] - Along each youngest limb
    float                 FruitShare  = 0.4f;
    ThornShape            Thorn       {};
    uint32_t              Thorns      = 0u;    // [cnt] - Along each limb
    uint32_t              ThornsPerSite = 1u;
    uint32_t              ThornFrom   = 0u;    // [idx] - First tier that bears thorns
    float                 Ground      = 0.0f;  // [0-1] - Creeping stems keep to the soil
    float                 Canopy      = 0.0f;  // [0-1] - Limbs level out into a flat crown
    float                 Clench      = 0.0f;  // [rad] - Dry stems curl back over the centre
    RootShape             Root        {};
};
void GrowShrub(ContiguousSurface& Skin, const GrowthSettings& Settings, const ShrubPlan& Plan, GrowthRandom Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                    TUSSOCKS AND HERBS
//------------------------------------------------------------------------------------------------------------------------

enum class HeadCategory : uint8_t
{
    Flower  = 0u, // [-] - One flower or daisy head per stalk
    Panicle = 1u, // [-] - Branched head of spikelets
    Comb    = 2u, // [-] - One-sided flags, as on grama grass
    Brush   = 3u, // [-] - Dense spike of spikelets
    Raceme  = 4u, // [-] - Flowers along the stalk
    Umbel   = 5u, // [-] - Stalked flowers from one point, as on alliums and amaryllids
};

struct SpikeletShape
{
    float      Length      = 0.005f;  // [m]
    float      Radius      = 0.0009f; // [m]
    uint32_t   Awns        = 1u;      // [cnt]
    float      AwnLength   = 0.02f;   // [m]
    float      AwnSpread   = 0.25f;   // [rad]
    uint32_t   Plumes      = 0u;      // [cnt] - Hairs along each awn
    float      PlumeLength = 0.004f;  // [m]
    Axis3D     Pigment     { 0.42f, 0.30f, 0.16f };
    Axis3D     AwnPigment  { 0.55f, 0.44f, 0.28f };
};

struct TussockPlan
{
    float         CrownRadius  = 0.08f;  // [m]
    float         CrownHeight  = 0.03f;  // [m]
    uint32_t      Blades       = 260u;
    BladeShape    Blade        {};
    LeafSpray     Feathered    { .Sites = 0u }; // [-] - Sites above 0 replace the blades with divided leaves
    float         InnerAngle   = 0.06f;  // [rad]
    float         OuterAngle   = 0.75f;  // [rad]
    float         DeadShare    = 0.15f;  // [0-1]
    Axis3D        DeadPigment  { 0.45f, 0.34f, 0.19f };
    uint32_t      Culms        = 24u;
    LimbShape     Culm         {};
    uint32_t      CulmLeaves   = 2u;     // [cnt] - Per stalk
    HeadCategory  Head         = HeadCategory::Panicle;
    float         HeadLength   = 0.12f;  // [m]
    uint32_t      HeadBranches = 10u;
    float         HeadBranchLength = 0.06f; // [m]
    float         HeadAngle    = 0.7f;   // [rad]
    uint32_t      Spikelets    = 5u;     // [cnt] - Per branch
    SpikeletShape Spikelet     {};
    FlowerShape   Flower       {};
    float         BudShare     = 0.15f;  // [0-1]
    FruitShape    Fruit        {};
    float         FruitShare   = 0.0f;   // [0-1] - Heads that already carry fruit
    uint32_t      HeadFlowers  = 8u;     // [cnt] - Flowers in a raceme or umbel
    float         PedicelSpread = 0.15f; // [-]   - Uneven stalks turn an umbel into a starburst
    RootShape     Root         {};
};
void GrowTussock(ContiguousSurface& Skin, const GrowthSettings& Settings, const TussockPlan& Plan, GrowthRandom Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                    DESERT FAN PALMS
//------------------------------------------------------------------------------------------------------------------------

struct FanPalmPlan
{
    LimbShape  Trunk          {};
    uint32_t   Forks          = 0u;     // [cnt] - Dichotomous trunk divisions, as on the doum palm
    float      ForkAngle      = 0.36f;  // [rad]
    float      ForkRatio      = 0.72f;  // [-]
    uint32_t   FrondCount     = 24u;    // [cnt] - Living fans per crown
    uint32_t   SkirtCount     = 28u;    // [cnt] - Reflexed dead fans in the petticoat
    Axis3D     SkirtPigment   { 0.40f, 0.30f, 0.17f };
    float      PetioleLength  = 0.85f;  // [m]
    float      PetioleRadius  = 0.020f; // [m]
    uint32_t   PetioleThorns  = 10u;    // [cnt] - Marginal teeth per side
    ThornShape PetioleThorn   {};
    uint32_t   Segments       = 22u;    // [cnt] - Pleated rays per fan
    float      FanArc         = 1.95f;  // [rad] - Half-opening of the fan
    BladeShape Segment        {};
    StalkShape Inflorescence  {};
    uint32_t   Inflorescences = 3u;     // [cnt] - Arching flower or fruit stalks per crown
    RootShape  Root           {};
};

void GrowFanPalm(ContiguousSurface& Skin, const GrowthSettings& Settings, const FanPalmPlan& Plan, GrowthRandom Random);

//------------------------------------------------------------------------------------------------------------------------
//                                                       WELWITSCHIA
//------------------------------------------------------------------------------------------------------------------------

void GrowWelwitschia(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random);

} // namespace Frontier::GeometrySpace::Contiguous
