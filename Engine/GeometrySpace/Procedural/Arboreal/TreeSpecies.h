/*============================================================================================================================================
                                                               TREESPECIES.H
============================================================================================================================================*/
// 🧩 Species definition and its three extension points: growth rules (topology), surface reliefs (sections), leaf blueprints (foliage)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthConfiguration.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/LimbNetwork.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"

#include <memory>
#include <string>
#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

class GrowthSite;

//------------------------------------------------------------------------------------------------------------------------
//                                             EXTENSION POINT 1 - GROWTH RULES
//------------------------------------------------------------------------------------------------------------------------

// 💡 A rule owns its profile and appends limbs to the site. The pipeline never enumerates rule types, so a new growth
//    habit is a new class plus one line in a species definition.
class IGrowthRule
{
public:
    virtual ~IGrowthRule() = default;

    [[nodiscard]] virtual std::string_view QueryRuleToken() const noexcept = 0;

    // Append limbs to Site.Limbs. Random is a private stream; consuming it cannot disturb any other rule.
    virtual void Grow(GrowthSite& Site, GrowthRandom Random) const = 0;
};

//------------------------------------------------------------------------------------------------------------------------
//                                            EXTENSION POINT 2 - SURFACE RELIEFS
//------------------------------------------------------------------------------------------------------------------------

struct ReliefQuery
{
    const GrowthSite& Site;         // [-]   - Tree being grown (buttress lobes, configuration)
    const Limb&       LimbEntry;    // [-]   - Limb under evaluation
    Axis3D            PatternPoint; // [m]   - (r·cosθ, r·sinθ, s): seamless lattice coordinates for bark patterns
    float             ArcLength;    // [m]   - Distance along the pith
    float             Elevation;    // [m]   - Height above ground
    float             Azimuth;      // [rad] - Compass direction the surface faces
    float             Radius;       // [m]   - Wood radius before relief
    float             LimbLength;   // [m]   - Length of the whole limb
};

struct ReliefSample
{
    float Displacement = 0.0f; // [m]   - Outward offset added to the wood radius
    float Cavity       = 0.0f; // [0-1] - Depth inside a furrow or flute; darkens the pigment
    float Exfoliation  = 0.0f; // [0-1] - Bark shed down to bare sapwood
    float Sheath       = 0.0f; // [0-1] - Covered by a living leaf sheath instead of bark
    float Char         = 0.0f; // [0-1] - Blackened by old ground fires
};

// 📝 Reliefs are summed, so buttress, swelling and bark layers stack without knowing about each other
class ISurfaceRelief
{
public:
    virtual ~ISurfaceRelief() = default;

    virtual void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept = 0;
};

//------------------------------------------------------------------------------------------------------------------------
//                                            EXTENSION POINT 3 - LEAF BLUEPRINTS
//------------------------------------------------------------------------------------------------------------------------

struct LeafSite
{
    Axis3D   Position  {};                   // [m]   - Insertion on the twig surface
    Axis3D   Heading   { 1.0f, 0.0f, 0.0f }; // [-]   - Direction the petiole leaves the twig
    Axis3D   Facing    { 0.0f, 0.0f, 1.0f }; // [-]   - Upper lamina side
    Axis3D   Pigment   {};                   // [0-1] - Scene-linear lamina pigment
    float    Scale     = 1.0f;               // [-]   - Multiplier on the blueprint's natural size
    float    Exposure  = 1.0f;               // [0-1] - Sky visibility at the insertion
    uint32_t LimbIndex = 0u;                 // [idx] - Bearing twig
};

class ILeafBlueprint
{
public:
    virtual ~ILeafBlueprint() = default;

    // Model one leaf from scratch. Resolution is 1 at hero detail and falls toward 0.4 for distant trees.
    virtual void ConstructLeaf(
        const LeafSite& Site,
        float           Resolution,
        GrowthRandom    Random,
        PolygonSurface& Target) const = 0;

    // Estimate the one-sided lamina area at Scale 1; feeds the light-extinction field.
    [[nodiscard]] virtual float EstimateLaminaArea() const noexcept = 0;

    // Estimate the triangles of one hero-tier leaf; bounds the memory a crown may take.
    [[nodiscard]] virtual uint32_t EstimateTriangles() const noexcept { return 48u; }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  SPECIES DEFINITION
//------------------------------------------------------------------------------------------------------------------------

enum class LeafArrangement : uint8_t
{
    Spiral     = 0u, // [-] - One leaf per insertion, golden divergence
    Distichous = 1u, // [-] - Two flat ranks left and right of the twig
    Decussate  = 2u, // [-] - Opposite pairs, each pair turned a quarter
    Rosette    = 3u, // [-] - Whorled cluster at the twig tip
};

// 💡 Fruit is independent of leaves: any species can bear any cluster, on palm crowns or scattered over its twigs
class IFruitBlueprint
{
public:
    virtual ~IFruitBlueprint() = default;

    // Model one cluster with its stalk. Site.Heading points away from the bearing limb. Returns the number of fruits.
    virtual uint32_t ConstructCluster(
        const LeafSite& Site,
        float           Resolution,
        GrowthRandom    Random,
        PolygonSurface& Target) const = 0;
};

struct FruitingProfile
{
    std::shared_ptr<const IFruitBlueprint> Blueprint      {};              // [-]   - Null grows no fruit
    GrowthInterval                         CrownClusters  { 0.0f, 0.0f };  // [cnt] - Clusters around the tip of every palm stem
    GrowthInterval                         CrownDepth     { 0.30f, 0.10f }; // [m]  - Distance of these clusters below the stem tip
    float                                  TwigShare      = 0.0f;          // [0-1] - Twigs bearing one cluster (all other trees)
    GrowthInterval                         InsertionAngle { 60.0f, 12.0f }; // [°]  - Opening between limb and stalk
    GrowthInterval                         Scale          { 1.0f, 0.14f }; // [-]   - Cluster size
};

struct FoliageProfile
{
    std::shared_ptr<const ILeafBlueprint> Blueprint {};                            // [-]   - Null grows a bare tree
    LeafArrangement                       Arrangement = LeafArrangement::Spiral;   // [-]   - Phyllotaxis
    GrowthInterval                        LeavesPerTwig   { 10.0f, 3.0f };         // [cnt] - Insertions on a reference-length twig
    float                                 ReferenceLength = 0.35f;                 // [m]   - Twig length LeavesPerTwig refers to
    float                                 BareFraction    = 0.15f;                 // [0-1] - Proximal share of the twig without leaves
    float                                 TipCrowding     = 0.35f;                 // [0-1] - Concentration toward the twig tip
    GrowthInterval                        InsertionAngle  { 55.0f, 14.0f };        // [°]   - Opening between twig and petiole
    GrowthInterval                        Scale           { 1.0f, 0.22f };         // [-]   - Leaf-to-leaf size variation
    float                                 LightOrientation = 0.55f;                // [0-1] - Turns laminae toward the sky
    float                                 HangAngle        = 12.0f;                // [°]   - Sag of the petiole under leaf weight
    float                                 ShadeTolerance   = 0.10f;                // [0-1] - Leaves below this exposure are shed
    Axis3D                                SunPigment       {};                     // [0-1] - Outer canopy
    Axis3D                                ShadePigment     {};                     // [0-1] - Inner canopy
    Axis3D                                YoungPigment     {};                     // [0-1] - Shoot tips
    Axis3D                                SenescentPigment {};                     // [0-1] - Autumn or dying leaves
    float                                 SenescentShare   = 0.02f;                // [0-1] - Leaves already turning at AutumnTint 0
    float                                 PigmentVariation = 0.14f;                // [0-1] - Leaf-to-leaf brightness spread
};

struct BarkPigmentProfile
{
    Axis3D RidgePigment   {};      // [0-1] - Weathered outer bark
    Axis3D FurrowPigment  {};      // [0-1] - Inner bark inside furrows and flutes
    Axis3D TwigPigment    {};      // [0-1] - Smooth young shoots
    Axis3D StainPigment   {};      // [0-1] - Waterlogged foot of the tree and roots
    Axis3D LichenPigment  {};      // [0-1] - Crustose patches
    Axis3D SapwoodPigment {};      // [0-1] - Exposed wood on snapped ends and shed bark
    Axis3D SheathPigment  {};      // [0-1] - Smooth living crownshaft of feather palms
    Axis3D CharPigment    { 0.012f, 0.010f, 0.009f }; // [0-1] - Charred wood
    float  StainElevation = 0.6f;  // [m]   - Height reached by the water stain
    float  LichenCoverage = 0.15f; // [0-1] - Share of bark carrying patches
};

// 📝 Pipe model: r(s)^n equals the sum of r^n over everything distal, so limbs thin exactly where laterals leave
struct VascularProfile
{
    float PipeExponent   = 2.3f;    // [-]   - Leonardo exponent n
    float TwigRadius     = 0.0028f; // [m]   - Radius of a terminal shoot
    float ShootsPerMetre = 3.0f;    // [1/m] - Unmodelled side shoots; keeps unbranched wood tapering
    float BoleTaper      = 0.16f;   // [0-1] - Additional linear taper of the bole
    float StemSafety     = 3.2f;    // [-]   - Length at which a stem would buckle under its own weight, relative to its real length
    float LimbSafety     = 3.4f;    // [-]   - Same margin for boughs; pendulous species need less
};

// 📝 Bark detail follows girth, which leaves giant boles too coarse where a lens can reach them. Refinement is spent near the ground
struct WoodRefinementProfile
{
    float Basal     = 1.0f; // [-] - Multiplier on bark resolution at the soil
    float Elevation = 4.0f; // [m] - Height over which that multiplier fades
    float Upper     = 1.0f; // [-] - Multiplier on the rest of the bole
};

struct TreeSpecies
{
    std::string Token          {}; // [-] - Stable identifier ("bald_cypress")
    std::string VernacularName {}; // [-] - Everyday name
    std::string BotanicalName  {}; // [-] - Scientific name
    std::string HabitSummary   {}; // [-] - One-line description of the growth habit
    std::string Assemblage     {}; // [-] - Group shown in species lists ("Palms")

    std::vector<std::shared_ptr<const IGrowthRule>>    GrowthSequence {}; // [-] - Executed in order; later rules see earlier limbs
    std::vector<std::shared_ptr<const ISurfaceRelief>> SurfaceReliefs {}; // [-] - Summed at every wood vertex
    FoliageProfile                                     Foliage        {};
    FruitingProfile                                    Fruiting       {};
    BarkPigmentProfile                                 BarkPigment    {};
    VascularProfile                                    Vascular       {};
    WoodRefinementProfile                              Refinement     {}; // [-] - Bark resolution of giant boles
};

} // namespace Frontier::GeometrySpace::Arboreal
