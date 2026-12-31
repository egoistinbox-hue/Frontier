/*============================================================================================================================================
                                                               CROWNGROWTH.H
============================================================================================================================================*/
// 🧩 Growth rules above ground: boles with co-dominant stems, and crowns ramified through an arbitrary number of branching tiers

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                          BOLE
//------------------------------------------------------------------------------------------------------------------------

struct BoleProfile
{
    GrowthInterval  Height           { 20.0f, 2.5f };           // [m]   - Elevation of the crown top
    float           LeaderShare      = 1.0f;                    // [-]   - Length of the leading bole relative to Height
    GrowthInterval  Radius           { 0.35f, 0.05f };          // [m]   - Wood radius above the basal flare
    GrowthInterval  LeanAngle        { 2.0f, 2.0f };            // [°]   - Departure from vertical at the ground
    GrowthInterval  ForkFraction     { 0.0f, 0.0f };            // [0-1] - Position along the bole where the leader turns aside
    GrowthInterval  LeaderDeflection { 0.0f, 0.0f };            // [°]   - Size of that turn; 0 keeps a straight leader
    GrowthInterval  StemCount        { 1.0f, 0.0f };            // [cnt] - Co-dominant stems including the leader
    GrowthInterval  StemElevation    { 0.5f, 0.2f };            // [m]   - Elevation at which further stems leave the leader
    GrowthInterval  StemDivergence   { 24.0f, 7.0f };           // [°]   - Opening between co-dominant stems
    GrowthInterval  StemVigour       { 0.86f, 0.10f };          // [-]   - Length of further stems relative to the leader
    TropismProfile  Tropism          {};                        // [-]   - Bending behaviour
    LimbTermination Termination      = LimbTermination::Tapered; // [-]  - Hollow or Snapped grows a dead snag, Rounded a palm that bears fronds at its tip
    float           TipShare         = 0.66f;                   // [-]   - Tip radius relative to Radius for every termination except Tapered
    GrowthInterval  LobeCount        { 6.0f, 2.0f };            // [cnt] - Buttress lobes shared with reliefs and roots
};

class BoleGrowth final : public IGrowthRule
{
public:
    explicit BoleGrowth(BoleProfile Settings) : Profile(std::move(Settings)) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "bole"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    BoleProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                          CROWN
//------------------------------------------------------------------------------------------------------------------------

// 📝 Limits how far boughs reach. It shapes the silhouette without ever being filled uniformly
struct CrownEnvelopeProfile
{
    GrowthInterval Radius         { 4.5f, 0.6f }; // [m]   - Widest horizontal reach
    float          BasalFraction  = 0.42f;        // [0-1] - Share of the height below the lowest bough
    float          UpperFraction  = 1.0f;         // [0-1] - Share of the height where bough insertion stops
    float          WidestFraction = 0.45f;        // [0-1] - Position of the widest reach inside the crown
    float          LowerReach     = 0.65f;        // [0-1] - Relative reach at the crown foot
    float          UpperExponent  = 2.0f;         // [-]   - 1 = cone, 2 = dome, 4+ = flat top
    float          Irregularity   = 0.30f;        // [0-1] - Bays and lobes in the silhouette
};

struct RamificationProfile
{
    GrowthInterval  Spacing            { 0.40f, 0.15f }; // [m]   - Distance between insertions
    float           DistalCrowding     = 0.7f;           // [-]   - Spacing multiplier reached at the tip
    float           ProximalBare       = 0.18f;          // [0-1] - Share of the support left bare near its origin
    float           DistalBare         = 0.04f;          // [0-1] - Share of the support left bare at its tip
    LeafArrangement Arrangement        = LeafArrangement::Spiral; // [-] - Phyllotaxis inherited by lateral limbs
    GrowthInterval  ProximalAngle      { 70.0f, 10.0f }; // [°]   - Insertion angle near the support's origin
    GrowthInterval  DistalAngle        { 45.0f, 10.0f }; // [°]   - Insertion angle near the support's tip
    GrowthInterval  LengthRatio        { 0.36f, 0.10f }; // [-]   - Longest lateral relative to its support (tiers above the first)
    GrowthInterval  AbsoluteLength     { 0.0f, 0.0f };   // [m]   - Overrides envelope and ratio when Mean > 0
    float           BoleCrossing       = 0.0f;           // [-]   - Length added in bole radii: limbs begin at the pith, so short shoots on giant boles must first reach the bark
    float           LengthSkew         = 0.60f;          // [0-1] - Shortening toward the support's tip
    float           MinimumLength      = 0.20f;          // [m]   - Shorter laterals never develop
    float           MaximumLength      = 12.0f;          // [m]   - Upper bound
    float           EpitonyBias        = 0.45f;          // [0-1] - Suppression of laterals on the shaded underside
    float           AbortShare         = 0.08f;          // [0-1] - Buds that never developed
    float           SnappedShare       = 0.0f;           // [0-1] - Laterals broken off in the past
    GrowthInterval  SnappedRetention   { 0.35f, 0.20f }; // [0-1] - Length left on a broken lateral
    float           StepLength         = 0.15f;          // [m]   - Station spacing
    TropismProfile  Tropism            {};               // [-]   - Bending behaviour
};

struct CrownProfile
{
    CrownEnvelopeProfile             Envelope {}; // [-] - Reach limit for boughs
    std::vector<RamificationProfile> Tiers    {}; // [-] - Tier 0 leaves the bole; the last tier bears the leaves
    bool                             BareEnabled = false; // [-] - Suppresses foliage on every tier (dead wood)
};

// 💡 Rules are values: a species may list CrownGrowth twice, once for the living crown and once for dead stubs below it
class CrownGrowth final : public IGrowthRule
{
public:
    explicit CrownGrowth(CrownProfile Settings) : Profile(std::move(Settings)) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "crown"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    struct CrownExtent
    {
        float  Radius          = 1.0f; // [m] - Sampled widest reach
        float  BasalElevation  = 0.0f; // [m] - Lowest bough insertion
        float  SummitElevation = 1.0f; // [m] - Crown top
        Axis3D AxisFoot        {};     // [m] - Mean stem position at BasalElevation
        Axis3D AxisSummit      {};     // [m] - Mean stem tip
    };

    struct PlannedInsertion
    {
        float ArcLength = 0.0f; // [m]   - Position along the support
        float Fraction  = 0.0f; // [0-1] - Same position relative to the support length
        float Azimuth   = 0.0f; // [rad] - Direction around the support
    };

    [[nodiscard]] static Axis3D EvaluateCrownAxis(const CrownExtent& Extent, float Elevation) noexcept;
    [[nodiscard]] float EvaluateEnvelope(const GrowthSite& Site, const CrownExtent& Extent, float Azimuth, float Elevation) const;
    [[nodiscard]] float MeasureReach(const GrowthSite& Site, const CrownExtent& Extent, Axis3D Origin, Axis3D Heading, float Limit) const;

    [[nodiscard]] std::vector<PlannedInsertion> PlanInsertions(
        const GrowthSite&          Site,
        const RamificationProfile& Tier,
        float                      StartArc,
        float                      FinishArc,
        float                      SupportLength,
        GrowthRandom               Random) const;

    void RamifyLimb(
        GrowthSite&                          Site,
        const CrownExtent&                   Extent,
        uint32_t                             SupportIndex,
        const std::vector<PlannedInsertion>& Insertions,
        std::size_t                          TierIndex,
        GrowthRandom                         Random) const;

    CrownProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
