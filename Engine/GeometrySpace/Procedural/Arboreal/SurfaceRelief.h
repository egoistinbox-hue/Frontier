/*============================================================================================================================================
                                                              SURFACERELIEF.H
============================================================================================================================================*/
// 🧩 Modelled section relief: buttress flutes, swollen feet, bark furrows, stem undulation, fused strands and shed bark

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthSite.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     BUTTRESS FLUTING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Raises one ridge per ButtressLobe; the space between ridges stays hollow, which cuts the deep flutes of old cypress
struct ButtressProfile
{
    float FlareRadius = 0.80f; // [m]     - Outward growth at the soil line
    float FlareHeight = 1.60f; // [m]     - Height over which the flare fades
    float FlareShape  = 1.15f; // [-]     - 1 = exponential, higher = rounder shoulder
    float ValleyDepth = 0.60f; // [0-1]   - Share of the flare missing between ridges
    float FluteClimb  = 3.50f; // [m]     - Height over which shallow flutes continue up the bole
    float FluteDepth  = 0.14f; // [-]     - Depth of those flutes relative to the wood radius
    float Twist       = 0.05f; // [rad/m] - Spiral grain of the ridges
};

class ButtressFluting final : public ISurfaceRelief
{
public:
    explicit ButtressFluting(ButtressProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    ButtressProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      BASAL SWELLING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Positive swell grows the bottle foot of tupelo; negative swell pinches the bole where stilt roots take over its load
struct SwellingProfile
{
    float SwellRadius    = 0.55f; // [m]   - Outward growth at the soil line
    float SwellHeight    = 2.60f; // [m]   - Height of the shoulder where the bole returns to normal girth
    float ShoulderShape  = 1.30f; // [-]   - Higher values tighten the bottle neck
    float RelativeSwell  = 0.0f;  // [-]   - Additional growth relative to the wood radius (may be negative)
    float LobeModulation = 0.18f; // [0-1] - How much the buttress lobes show through
    float BellyFraction  = 0.04f; // [0-1] - Share of the height that keeps its full width; larger values turn a skirt into a bottle
    float SoilTuck       = 0.0f;  // [0-1] - Narrowing toward the soil line below the belly
};

class BasalSwelling final : public ISurfaceRelief
{
public:
    explicit BasalSwelling(SwellingProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    SwellingProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       BARK FURROWS
//------------------------------------------------------------------------------------------------------------------------

// 📝 The zero set of lattice noise forms a closed network of cracks; stretching it along the pith yields bark plates
struct FurrowProfile
{
    float Depth      = 0.012f; // [m]   - Furrow depth on a mature bole
    float Frequency  = 11.0f;  // [1/m] - Plates per metre around the stem
    float Elongation = 5.0f;   // [-]   - Plate length : width
    float CrackWidth = 0.20f;  // [0-1] - Share of a plate taken by the furrow
    float FullRadius = 0.28f;  // [m]   - Wood radius at which bark reaches full depth
};

class BarkFurrow final : public ISurfaceRelief
{
public:
    explicit BarkFurrow(FurrowProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    FurrowProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      STEM UNDULATION
//------------------------------------------------------------------------------------------------------------------------

struct UndulationProfile
{
    float Amplitude   = 0.07f; // [-]   - Bulge height relative to the wood radius
    float Frequency   = 1.6f;  // [1/m] - Bulges per metre
    float BurlHeight  = 0.22f; // [-]   - Height of occasional burls relative to the wood radius
    float BurlShare   = 0.16f; // [0-1] - How readily burls form
};

class StemUndulation final : public ISurfaceRelief
{
public:
    explicit StemUndulation(UndulationProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    UndulationProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRAND FUSION
//------------------------------------------------------------------------------------------------------------------------

// 📝 Reads as a bole that was once many separate roots: rounded columns wind upward and merge
struct StrandProfile
{
    float StrandCount  = 9.0f;  // [cnt]  - Columns around the bole
    float StrandHeight = 0.26f; // [-]    - Relief relative to the wood radius
    float Winding      = 0.55f; // [rad]  - Sideways swing of each column
    float FadeHeight   = 6.5f;  // [m]    - Height at which columns dissolve into the crown
};

class StrandFusion final : public ISurfaceRelief
{
public:
    explicit StrandFusion(StrandProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    StrandProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        SHED BARK
//------------------------------------------------------------------------------------------------------------------------

struct SheddingProfile
{
    float Thickness = 0.016f; // [m]   - Step between bark and bare sapwood
    float Coverage  = 0.55f;  // [0-1] - Share of the surface already bare
    float Frequency = 1.4f;   // [1/m] - Patches per metre
};

class BarkShedding final : public ISurfaceRelief
{
public:
    explicit BarkShedding(SheddingProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    SheddingProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      FROND SCARS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Palms carry no bark plates: old frond bases criss-cross the upper bole and weather down to faint rings below
struct FrondScarProfile
{
    float BootHeight  = 0.055f; // [m]   - Outward reach of a split frond base
    float BootStart   = 0.45f;  // [0-1] - Share of the bole height below which boots have fallen
    float Pitch       = 0.15f;  // [m]   - Vertical distance between boot rows
    float BootCount   = 7.0f;   // [cnt] - Boots around the bole
    float RingDepth   = 0.006f; // [m]   - Depth of the weathered rings
};

class FrondScar final : public ISurfaceRelief
{
public:
    explicit FrondScar(FrondScarProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    FrondScarProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    MEDIAL SWELLING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Royal palms store water and starch halfway up, which gives the bole its column-like entasis
struct MedialProfile
{
    float Swell  = 0.18f; // [-]   - Additional radius at the widest point
    float Centre = 0.45f; // [0-1] - Position along the bole
    float Extent = 0.22f; // [0-1] - Half height of the swelling
};

class MedialSwelling final : public ISurfaceRelief
{
public:
    explicit MedialSwelling(MedialProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    MedialProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       CROWNSHAFT
//------------------------------------------------------------------------------------------------------------------------

// 📝 Smooth green column of clasping leaf sheaths between bole and fronds. ⚠️ List it last: it covers every relief below it
struct CrownshaftProfile
{
    float Length = 1.5f;  // [m] - Height of the sheath column
    float Bulge  = 0.24f; // [-] - Swelling at its foot relative to the bole radius
    float Waist  = 0.18f; // [-] - Narrowing toward the fronds relative to the bole radius
};

class Crownshaft final : public ISurfaceRelief
{
public:
    explicit Crownshaft(CrownshaftProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    CrownshaftProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        FIRE SCAR
//------------------------------------------------------------------------------------------------------------------------

// 📝 Old sequoias carry a burnt, pointed hollow on the side where litter piled up; living bark rolls in from both edges
struct FireScarProfile
{
    float Height   = 4.2f;  // [m]   - Point of the hollow
    float HalfTurn = 0.42f; // [rad] - Half opening at the soil
    float Depth    = 0.30f; // [-]   - Depth relative to the wood radius
    float RimSwell = 0.05f; // [-]   - Rolled edge relative to the wood radius
    float Share    = 0.7f;  // [0-1] - Individuals that burned
};

class FireScar final : public ISurfaceRelief
{
public:
    explicit FireScar(FireScarProfile Settings) : Profile(Settings) {}
    void Accumulate(const ReliefQuery& Query, ReliefSample& Sample) const noexcept override;

private:
    FireScarProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
