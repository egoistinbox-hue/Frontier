/*============================================================================================================================================
                                                              FERNBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Fern leaves: pinnate to tripinnate fronds that unroll from croziers, pedate maidenhair fans and undivided strap fronds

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
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

// 📝 LaminaSite::Age below this limit means the leaf is still a crozier; FernCrownGrowth reserves the range for them
inline constexpr float UnrollingAge = 0.10f; // [0-1]

//------------------------------------------------------------------------------------------------------------------------
//                                                       PINNATION
//------------------------------------------------------------------------------------------------------------------------

// 💡 A frond is one rule applied to itself: laterals on an axis. Entry 0 places pinnae on the rachis, entry 1 pinnules on every
//    pinna, entry 2 lobes on every pinnule. The last entry places leaf tissue, all earlier ones place further axes
struct PinnationProfile
{
    uint32_t PairCount      = 22u;    // [cnt] - Pairs on an axis of natural length; shorter axes carry fewer
    float    Length         = 0.120f; // [m]   - Longest lateral
    float    FootShare      = 0.55f;  // [-]   - Length of the lowest laterals relative to the longest
    float    WidestPosition = 0.40f;  // [0-1] - Position of the longest laterals
    float    FootShape      = 1.0f;   // [-]   - Above 1 the outline narrows gradually toward the foot (ostrich fern)
    float    TipShape       = 1.7f;   // [-]   - 1 = straight taper, higher values keep the outline broad until close to the tip
    float    TipPoint       = 0.85f;  // [-]   - 0.5 = rounded outline, 1 = pointed outline
    float    FootAngle      = 86.0f;  // [°]   - Opening between axis and lowest laterals; above 90 they point back
    float    TipAngle       = 48.0f;  // [°]   - Opening at the tip
    float    Alternation    = 0.40f;  // [0-1] - 0 = opposite pairs, 0.5 = evenly alternating
    float    DistalCrowding = 1.12f;  // [-]   - Above 1 laterals stand closer together toward the tip
    float    Lift           = 8.0f;   // [°]   - V between both ranks
    float    Droop          = 14.0f;  // [°]   - Bend of a lateral axis toward the ground
    float    Sweep          = 9.0f;   // [°]   - Bend of a lateral axis toward the end of its support
    float    Roll           = 0.0f;   // [°]   - Turns upper surfaces toward the end of the support
    float    StalkShare     = 0.02f;  // [0-1] - Bare part of a lateral axis
    float    BasalBias      = 1.0f;   // [-]   - Size of the lowest laterals that point toward the frond foot (bracken, lady fern)
    float    TerminalShare  = 0.26f;  // [-]   - Length of the segment that closes the axis relative to Length
    float    Irregularity   = 1.0f;   // [-]   - Multiplier on angle and length differences
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     FERTILE FORMS
//------------------------------------------------------------------------------------------------------------------------

enum class FertileForm : uint8_t
{
    Laminar   = 0u, // [-] - Spores below ordinary green tissue
    Beaded    = 1u, // [-] - Pinnae contracted into rows of hard beads (sensitive fern)
    Podded    = 2u, // [-] - Pinnae rolled into constricted pods (ostrich fern)
    Tasselled = 3u, // [-] - Pinnae reduced to branched clusters of naked sporangia (royal and cinnamon fern)
};

struct FertileProfile
{
    FertileForm Form        = FertileForm::Laminar;
    float       Share       = 0.0f;                     // [0-1] - Fronds whose pinnae shrink into spore organs
    float       Start       = 0.0f;                     // [0-1] - First contracted pinna along the blade
    float       Finish      = 1.0f;                     // [0-1] - Last contracted pinna along the blade
    float       Contraction = 0.45f;                    // [-]   - Length of a contracted pinna relative to a green one
    float       GrainRadius = 0.0010f;                  // [m]   - Bead, pod or sporangium cluster
    Axis3D      Pigment     { 0.23f, 0.080f, 0.026f };  // [0-1] - Ripe tissue
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      FROND LAMINA
//------------------------------------------------------------------------------------------------------------------------

struct IndumentProfile
{
    uint32_t Count     = 0u;                         // [cnt] - Scales or hairs along the stalk
    float    Reach     = 0.24f;                      // [0-1] - Share of the frond they climb; densest at the foot
    float    Length    = 0.010f;                     // [m]   - Single scale
    float    Width     = 0.0022f;                    // [m]   - Single scale
    uint32_t AxilCount = 0u;                         // [cnt] - Tuft of wool at the foot of every pinna (cinnamon fern)
    Axis3D   Pigment   { 0.22f, 0.11f, 0.045f };     // [0-1] - Scales and hairs
};

struct FrondProfile
{
    GrowthInterval                StipeLength  { 0.20f, 0.04f };           // [m]   - Bare stalk below the first pinna
    GrowthInterval                BladeLength  { 0.85f, 0.10f };           // [m]   - Leafy part
    float                         StipeRadius  = 0.0042f;                  // [m]   - Stalk above its swollen foot
    float                         StipeSwell   = 1.7f;                     // [-]   - Radius of that foot relative to StipeRadius
    float                         GrooveDepth  = 0.36f;                    // [-]   - Furrow along the upper side of stalk and rachis
    std::vector<PinnationProfile> Orders       {};                         // [-]   - Rachis first; see PinnationProfile
    SegmentProfile                Segment      {};                         // [-]   - Leaf tissue at the last order
    SorusProfile                  Sorus        {};                         // [-]   - Spores on green tissue
    FertileProfile                Fertile      {};                         // [-]   - Contracted pinnae
    IndumentProfile               Indument     {};                         // [-]   - Scales, hairs and wool
    GrowthInterval                Arch         { 48.0f, 16.0f };           // [°]   - Bend of the frond under its weight
    float                         ArchOnset    = 1.9f;                     // [-]   - Concentration of that bend near the tip
    float                         Rise         = 0.0f;                     // [°]   - Upward turn of the stalk after leaving the crown
    float                         Elbow        = 0.0f;                     // [°]   - Bend between stalk and blade (bracken)
    float                         Twist        = 16.0f;                    // [°]   - Largest turn of the blade about its rachis
    float                         CoilRadius   = 0.017f;                   // [m]   - Outer radius of a crozier
    float                         Wear         = 0.015f;                   // [0-1] - Pinnae lost or broken by wind and browsing
    float                         RachisWing   = 0.0f;                     // [m]   - Leafy wing along the upper rachis (sensitive fern)
    Axis3D                        FootPigment  { 0.050f, 0.026f, 0.014f }; // [0-1] - Foot of the stalk
    Axis3D                        StipePigment { 0.180f, 0.200f, 0.070f }; // [0-1] - Stalk
    Axis3D                        RachisPigment { 0.200f, 0.245f, 0.085f }; // [0-1] - Rachis
};

class FrondLamina final : public ILaminaBlueprint
{
public:
    explicit FrondLamina(FrondProfile Settings) : Profile(std::move(Settings)) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.7f * (Profile.StipeLength.Mean + Profile.BladeLength.Mean); }

private:
    FrondProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     PEDATE LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 Northern maidenhair: the lacquered stipe forks once, both arms curve back into a horseshoe and carry pinnae on their
//    outer side only, so the leaf becomes a level fan
struct PedateProfile
{
    GrowthInterval   StipeLength  { 0.36f, 0.07f };            // [m]   - Upright stalk
    float            StipeRadius  = 0.00115f;                  // [m]   - Stalk thickness
    uint32_t         PinnaCount   = 6u;                        // [cnt] - Pinnae on each arm
    float            PinnaLength  = 0.215f;                    // [m]   - Longest pinna, next to the fork
    float            LastShare    = 0.30f;                     // [-]   - Length of the last pinna relative to the first
    float            ArmTurn      = 168.0f;                    // [°]   - Directions covered by one arm
    float            ArmRadius    = 0.030f;                    // [m]   - Radius of the horseshoe
    GrowthInterval   Tilt         { 74.0f, 11.0f };            // [°]   - Angle between stipe and fan
    float            Droop        = 26.0f;                     // [°]   - Bend of the pinnae toward the ground
    PinnationProfile Pinnules     {};                          // [-]   - Pinnules on each pinna
    SegmentProfile   Segment      {};                          // [-]   - One pinnule
    SorusProfile     Sorus        {};                          // [-]   - Spores under the reflexed margin
    Axis3D           StipePigment { 0.018f, 0.009f, 0.008f };  // [0-1] - Lacquered axes
};

class PedateLamina final : public ILaminaBlueprint
{
public:
    explicit PedateLamina(PedateProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return Profile.PinnaLength; }

private:
    PedateProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      STRAP LAMINA
//------------------------------------------------------------------------------------------------------------------------

// 📝 Bird's-nest fern: one undivided blade with a keeled dark midrib, waved margins and hundreds of parallel veins
struct StrapProfile
{
    GrowthInterval Length         { 0.92f, 0.14f };             // [m]   - Blade length
    float          Width          = 0.135f;                     // [m]   - Greatest width
    float          WidestPosition = 0.58f;                      // [0-1] - Position of the greatest width
    float          FootWidth      = 0.13f;                      // [-]   - Width at the foot relative to Width
    float          TipShape       = 2.6f;                       // [-]   - Higher values keep the blade broad until close to its tip
    float          Trough         = 24.0f;                      // [°]   - Rise of both halves above the midrib
    float          Undulation     = 0.17f;                      // [-]   - Margin waves relative to the half width
    float          WaveCount      = 7.0f;                       // [cnt] - Margin waves along the blade
    uint32_t       VeinPairs      = 120u;                       // [cnt] - Lateral veins at the finest tier
    float          VeinRelief     = 0.0007f;                    // [m]   - Height of the vein ridges
    float          MidribRadius   = 0.0038f;                    // [m]   - Midrib at the foot
    GrowthInterval Arch           { 54.0f, 24.0f };             // [°]   - Bend under the blade's own weight
    float          ArchOnset      = 2.0f;                       // [-]   - Concentration of that bend near the tip
    float          CoilRadius     = 0.024f;                     // [m]   - Outer radius of the coil
    float          SporedShare    = 0.45f;                      // [0-1] - Mature leaves with spore lines
    Axis3D         MidribPigment  { 0.022f, 0.012f, 0.009f };   // [0-1] - Midrib
    Axis3D         SporePigment   { 0.21f, 0.085f, 0.035f };    // [0-1] - Spore lines
};

class StrapLamina final : public ILaminaBlueprint
{
public:
    explicit StrapLamina(StrapProfile Settings) : Profile(Settings) {}

    void ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const override;
    [[nodiscard]] float EstimateRadius() const noexcept override { return 0.7f * Profile.Length.Mean; }

private:
    StrapProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
