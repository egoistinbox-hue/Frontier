/*============================================================================================================================================
                                                                ROOTGROWTH.H
============================================================================================================================================*/
// 🧩 Growth rules for exposed wetland roots: buttress runners, stilt arches, aerial droppers, strangler lattices and breathing knees

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      SURFACE ROOTS
//------------------------------------------------------------------------------------------------------------------------

// 📝 One root leaves the bole along every buttress lobe, runs over the soil, forks, and finally dives
struct SurfaceRootProfile
{
    GrowthInterval Reach          { 3.5f, 1.2f };   // [m]   - Horizontal run before the root is fully buried
    GrowthInterval RadiusRatio    { 0.34f, 0.08f }; // [-]   - Proximal radius relative to the bole
    float          Emergence      = 0.35f;          // [m]   - Elevation at which roots leave the bole
    float          DescentLength  = 0.80f;          // [m]   - Horizontal distance over which they come down
    float          ExposedShare   = 0.55f;          // [0-1] - Share of the run riding above the soil
    float          Undulation     = 0.05f;          // [m]   - Rise and dip along the run
    float          Meander        = 26.0f;          // [°/m] - Horizontal wander
    float          SectionAspect  = 1.6f;           // [-]   - Plank-like height : width near the bole
    float          ForkShare      = 0.65f;          // [0-1] - Chance that a run divides, evaluated at every fork level
    uint32_t       ForkLevels     = 2u;             // [cnt] - Fork recursion depth
};

class SurfaceRootGrowth final : public IGrowthRule
{
public:
    explicit SurfaceRootGrowth(SurfaceRootProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "surface_roots"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    struct RootRun
    {
        uint32_t SupportIndex = 0u;   // [idx] - Bole or bearing root
        float    SupportArc   = 0.0f; // [m]   - Insertion along the support
        float    Azimuth      = 0.0f; // [rad] - Initial compass direction
        float    Length       = 1.0f; // [m]   - Horizontal run
        float    Radius       = 0.1f; // [m]   - Proximal radius
        float    Descent      = 0.5f; // [m]   - Distance over which the insertion height fades
        float    Hidden       = 0.0f; // [m]   - Initial run still inside the swollen foot of the bole
        float    Aspect       = 1.0f; // [-]   - Section aspect at the insertion
        uint32_t ForkLevel    = 0u;   // [idx] - Recursion depth
    };

    void GrowRun(GrowthSite& Site, const RootRun& Run, GrowthRandom Random) const;

    SurfaceRootProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        PROP ROOTS
//------------------------------------------------------------------------------------------------------------------------

struct PropRootProfile
{
    GrowthInterval Count          { 16.0f, 4.0f };    // [cnt] - Arches leaving the bole
    GrowthInterval Elevation      { 1.4f, 1.0f };     // [m]   - Height at which they leave
    GrowthInterval Reach          { 1.5f, 0.6f };     // [m]   - Horizontal landing distance
    GrowthInterval Radius         { 0.036f, 0.012f }; // [m]   - Proximal radius
    float          ArchLift       = 0.16f;            // [-]   - Upward bow relative to the insertion height
    GrowthInterval ForkCount      { 1.4f, 1.0f };     // [cnt] - Secondary arches per arch
    uint32_t       ForkLevels     = 2u;               // [cnt] - Fork recursion depth
    float          SuspendedShare = 0.10f;            // [0-1] - Young arches that have not reached the ground yet
    bool           EveryStemEnabled = false;          // [-]   - Repeat for all freestanding stems of a clump instead of the leading bole only
};

class PropRootGrowth final : public IGrowthRule
{
public:
    explicit PropRootGrowth(PropRootProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "prop_roots"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    struct RootArch
    {
        uint32_t SupportIndex = 0u;    // [idx] - Bole or bearing arch
        float    SupportArc   = 0.0f;  // [m]   - Insertion along the support
        float    Azimuth      = 0.0f;  // [rad] - Compass direction
        float    Reach        = 1.0f;  // [m]   - Horizontal landing distance
        float    Radius       = 0.03f; // [m]   - Proximal radius
        uint32_t ForkLevel    = 0u;    // [idx] - Recursion depth
    };

    void GrowArch(GrowthSite& Site, const RootArch& Arch, GrowthRandom Random) const;

    PropRootProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       AERIAL ROOTS
//------------------------------------------------------------------------------------------------------------------------

struct AerialRootProfile
{
    GrowthInterval Count          { 14.0f, 5.0f };    // [cnt] - Clusters hanging from the boughs
    GrowthInterval ClusterSize    { 2.4f, 1.4f };     // [cnt] - Droppers per cluster
    GrowthInterval Radius         { 0.012f, 0.005f }; // [m]   - Hanging dropper radius
    float          PillarShare    = 0.25f;            // [0-1] - Clusters whose leading dropper rooted and thickened
    GrowthInterval PillarRadius   { 0.09f, 0.04f };   // [m]   - Radius of a rooted pillar
    GrowthInterval HangingShare   { 0.45f, 0.30f };   // [0-1] - Share of the drop covered by hanging droppers
};

class AerialRootGrowth final : public IGrowthRule
{
public:
    explicit AerialRootGrowth(AerialRootProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "aerial_roots"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    AerialRootProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    STRANGLER LATTICE
//------------------------------------------------------------------------------------------------------------------------

// 📝 Roots that creep down the outside of the bole, cross each other and run out over the soil
struct StranglerLatticeProfile
{
    GrowthInterval Count       { 11.0f, 3.0f };   // [cnt] - Roots descending along the bole
    GrowthInterval Elevation   { 3.6f, 1.6f };    // [m]   - Height at which they leave the bole
    GrowthInterval RadiusRatio { 0.26f, 0.10f };  // [-]   - Radius relative to the bole
    float          Wander      = 0.75f;           // [rad] - Sideways drift around the bole
    float          ForkShare   = 0.55f;           // [0-1] - Chance of a diagonal connecting root
    GrowthInterval RunOut      { 2.2f, 1.1f };    // [m]   - Length continued over the soil
};

class StranglerLatticeGrowth final : public IGrowthRule
{
public:
    explicit StranglerLatticeGrowth(StranglerLatticeProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "strangler_lattice"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    StranglerLatticeProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       PNEUMATOPHORES
//------------------------------------------------------------------------------------------------------------------------

struct PneumatophoreProfile
{
    GrowthInterval Count     { 14.0f, 6.0f };  // [cnt] - Knees around the tree
    GrowthInterval Distance  { 2.8f, 1.6f };   // [m]   - Distance from the pith of the bole
    GrowthInterval Height    { 0.50f, 0.38f }; // [m]   - Height above ground
    float          Stoutness = 0.17f;          // [-]   - Proximal radius relative to height
    float          TwinShare = 0.35f;          // [0-1] - Knees fused with a smaller neighbour
    float          Slenderest = 0.035f;        // [m]   - Radius added to every knee; a few millimetres yields the pencils of black mangrove
    float          Crowding  = 1.0f;           // [-]   - Distance kept between neighbours
};

class PneumatophoreGrowth final : public IGrowthRule
{
public:
    explicit PneumatophoreGrowth(PneumatophoreProfile Settings) : Profile(Settings) {}

    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "pneumatophores"; }
    void Grow(GrowthSite& Site, GrowthRandom Random) const override;

private:
    PneumatophoreProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
