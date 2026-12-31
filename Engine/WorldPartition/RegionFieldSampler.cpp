/*============================================================================================================================================
                                                         REGIONFIELDSAMPLER.CPP
============================================================================================================================================*/
// 🧩 Deterministic harmonic ridge, 34-degree lee slipface dune erg, braided canyon, and inverted-ceiling maze evaluation

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionFieldSampler.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace Frontier::WorldPartition
{

namespace
{

constexpr double PiConstant = 3.14159265358979323846; // [rad] - Circle constant

//------------------------------------------------------------------------------------------------------------------------
//                                                  INTERNAL MATH HELPERS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] constexpr double SmoothstepD(double EdgeLow, double EdgeHigh, double Coordinate) noexcept
{
    const double Span = EdgeHigh - EdgeLow;
    if (Span <= 1.0e-12)
    {
        return (Coordinate >= EdgeHigh) ? 1.0 : 0.0;
    }
    const double Normalized = std::clamp((Coordinate - EdgeLow) / Span, 0.0, 1.0);
    return Normalized * Normalized * (3.0 - 2.0 * Normalized);
}

// 📝 Deterministic SplitMix64 hash — identical across MSVC, GCC, Clang, Windows, and Linux
[[nodiscard]] constexpr uint64_t MixSeed64(uint64_t SeedInput) noexcept
{
    uint64_t Mixed = SeedInput + 0x9E3779B97F4A7C15ull;
    Mixed = (Mixed ^ (Mixed >> 30u)) * 0xBF58476D1CE4E5B9ull;
    Mixed = (Mixed ^ (Mixed >> 27u)) * 0x94D049BB133111EBull;
    return Mixed ^ (Mixed >> 31u);
}

[[nodiscard]] constexpr double HashLattice01(int32_t CellX, int32_t CellY, uint32_t Seed) noexcept
{
    const uint64_t Packed = (static_cast<uint64_t>(static_cast<uint32_t>(CellX)) << 32u) |
                             static_cast<uint64_t>(static_cast<uint32_t>(CellY));
    const uint64_t Mixed  = MixSeed64(Packed ^ MixSeed64(static_cast<uint64_t>(Seed)));
    return static_cast<double>(Mixed >> 11u) * (1.0 / 9007199254740992.0);
}

[[nodiscard]] double EvaluateSmoothNoise(double CoordinateX, double CoordinateY, uint32_t Seed) noexcept
{
    const double FloorX = std::floor(CoordinateX);
    const double FloorY = std::floor(CoordinateY);
    const int32_t CellX = static_cast<int32_t>(FloorX);
    const int32_t CellY = static_cast<int32_t>(FloorY);
    const double LocalU = CoordinateX - FloorX;
    const double LocalV = CoordinateY - FloorY;
    const double EaseU  = LocalU * LocalU * (3.0 - 2.0 * LocalU);
    const double EaseV  = LocalV * LocalV * (3.0 - 2.0 * LocalV);

    const double Corner00 = HashLattice01(CellX,      CellY,      Seed);
    const double Corner10 = HashLattice01(CellX + 1,  CellY,      Seed);
    const double Corner01 = HashLattice01(CellX,      CellY + 1,  Seed);
    const double Corner11 = HashLattice01(CellX + 1,  CellY + 1,  Seed);

    const double LowerMix = Corner00 + (Corner10 - Corner00) * EaseU;
    const double UpperMix = Corner01 + (Corner11 - Corner01) * EaseU;
    return LowerMix + (UpperMix - LowerMix) * EaseV;
}

[[nodiscard]] double EvaluateFbm(double CoordinateX, double CoordinateY, uint32_t Seed, uint32_t Octaves) noexcept
{
    double Accumulator  = 0.0;
    double Amplitude    = 0.5;
    double Frequency    = 1.0;
    double WeightTotal  = 0.0;
    for (uint32_t Octave = 0u; Octave < Octaves; ++Octave)
    {
        Accumulator += Amplitude * EvaluateSmoothNoise(CoordinateX * Frequency, CoordinateY * Frequency, Seed + Octave * 97u);
        WeightTotal += Amplitude;
        Frequency   *= 2.03;
        Amplitude   *= 0.5;
    }
    return (WeightTotal > 0.0) ? (Accumulator / WeightTotal) : 0.0;
}

// 📝 Asymmetric stoss/34-degree lee dune ridge matching SandDunesOasisGenerator.js (no artificial ripple noise)
[[nodiscard]] double EvaluateAsymmetricDuneRidge(double Phase) noexcept
{
    const double Wrapped = Phase - std::floor(Phase); // [0-1] - Cycle phase
    if (Wrapped < 0.72)
    {
        const double Stoss = Wrapped / 0.72; // [0-1] - Sweeping convex windward flank
        return std::sin(Stoss * PiConstant * 0.5);
    }
    const double Lee = (Wrapped - 0.72) / 0.28; // [0-1] - Crisp steeper lee slipface
    return 1.0 - Lee * Lee * (1.2 - 0.2 * Lee);
}

[[nodiscard]] double ApplyRegionalSparseEdits(
    std::span<const RegionSparseEdit> SparseEdits,
    float                             LocalX,
    float                             LocalY,
    double                            BaseElevation,
    double&                           WaterOffsetMeters) noexcept
{
    double ResultElevation = BaseElevation;
    for (const RegionSparseEdit& Edit : SparseEdits)
    {
        if (Edit.Category == SurfaceEditCategory::TerrainCrater && Edit.RadiusMeters > 0.001f)
        {
            const double Δx = static_cast<double>(LocalX - Edit.LocalX);
            const double Δy = static_cast<double>(LocalY - Edit.LocalY);
            const double Distance = std::sqrt(Δx * Δx + Δy * Δy);
            if (Distance < static_cast<double>(Edit.RadiusMeters))
            {
                const double Falloff = 1.0 - SmoothstepD(0.0, static_cast<double>(Edit.RadiusMeters), Distance);
                ResultElevation += static_cast<double>(Edit.Magnitude) * Falloff;
            }
        }
        else if (Edit.Category == SurfaceEditCategory::WaterLevelShift)
        {
            WaterOffsetMeters += static_cast<double>(Edit.Magnitude);
        }
    }
    return ResultElevation;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

RegionSurfaceSample SampleRegionSurface(
    const RegionPresetSpecification&  Preset,
    uint32_t                          GenerationSeed,
    const RegionEnvironmentProfile&   Environment,
    const RegionHydrologyProfile&     Hydrology,
    std::span<const RegionSparseEdit> SparseEdits,
    float                             LocalX,
    float                             LocalY) noexcept
{
    const double Span      = static_cast<double>(Preset.WorldSpanMeters);
    const double HalfSpan  = Span * 0.5;
    const double NormX     = static_cast<double>(LocalX) / HalfSpan; // [-1..+1] - Normalized region X
    const double NormY     = static_cast<double>(LocalY) / HalfSpan; // [-1..+1] - Normalized region Y
    const double Radial    = std::sqrt(NormX * NormX + NormY * NormY);
    const double Relief    = static_cast<double>(Preset.ReliefAmplitudeMeters);
    const double BaseFloor = static_cast<double>(Preset.BaseFloorMeters);
    // 📝 Canonicalize wind angle to 16-bit wire precision so Host and quantized peers sample identical terrain
    double WrappedWind     = std::fmod(static_cast<double>(Environment.WindAzimuthDegrees), 360.0);
    if (WrappedWind < 0.0) WrappedWind += 360.0;
    const double QuantWind = (std::round((WrappedWind / 360.0) * 65535.0) / 65535.0) * 360.0;
    const double θ         = QuantWind * (PiConstant / 180.0);
    const double Cosθ      = std::cos(θ);
    const double Sinθ      = std::sin(θ);

    double Elevation = BaseFloor;
    double WaterDepth = 0.0;
    double WetFilm = 0.0;
    double Ceiling = 0.0;
    double Skylight = 1.0;
    double RockExposure = 0.5;
    // 📝 Canonicalize water table & ceiling to exact wire quantization (mm / cm) for bit-exact cross-peer heightfields
    double WaterTableOffset = std::round(std::clamp(static_cast<double>(Hydrology.WaterLevelOffsetMeters), -32.7, 32.7) * 1000.0) * 0.001;
    const double QuantCeiling = std::round(std::clamp(static_cast<double>(Environment.CeilingHeightMeters), 0.0, 655.0) * 100.0) * 0.01;

    if (Preset.Category == RegionCategory::SandDunesErg)
    {
        const double AlignedU = (static_cast<double>(LocalX) * Cosθ + static_cast<double>(LocalY) * Sinθ) / 260.0;
        const double AlignedV = (-static_cast<double>(LocalX) * Sinθ + static_cast<double>(LocalY) * Cosθ) / 420.0;
        const double Warp     = EvaluateFbm(AlignedU * 0.45, AlignedV * 0.45, GenerationSeed + 17u, 3u) * 0.55;
        double RidgeHeight    = EvaluateAsymmetricDuneRidge(AlignedU + Warp);

        if (Hydrology.DuneStyle == DuneMorphology::StarComplex)
        {
            const double CrossRidge = EvaluateAsymmetricDuneRidge(AlignedV * 1.15 - Warp * 0.8);
            RidgeHeight = std::max(RidgeHeight, CrossRidge * 0.92);
        }
        else if (Hydrology.DuneStyle == DuneMorphology::BarchanField)
        {
            const double CrescentMask = SmoothstepD(0.32, 0.78, EvaluateSmoothNoise(AlignedU * 0.8, AlignedV * 0.8, GenerationSeed + 53u));
            RidgeHeight *= CrescentMask;
        }
        else if (Hydrology.DuneStyle == DuneMorphology::LinearSeif)
        {
            const double SeifWave = EvaluateAsymmetricDuneRidge(AlignedV * 1.45 + Warp * 0.35);
            RidgeHeight = 0.55 * RidgeHeight + 0.45 * SeifWave;
        }

        const double MacroErg = EvaluateFbm(NormX * 1.8 + 4.0, NormY * 1.8 - 2.0, GenerationSeed, 4u);
        Elevation = BaseFloor + Relief * (0.20 * MacroErg + 0.80 * RidgeHeight);
        RockExposure = SmoothstepD(0.68, 0.95, static_cast<double>(Preset.RoughnessFraction) * MacroErg);

        // Multi-oasis depressions (0..6 deterministic basins with continuous smoothstep wet-sand rim)
        const uint32_t OasisTotal = std::min<uint32_t>(Hydrology.OasisCount, 6u);
        double DeepestBasin = 0.0;
        for (uint32_t OasisSlot = 0u; OasisSlot < OasisTotal; ++OasisSlot)
        {
            const double Angle   = (static_cast<double>(OasisSlot) * 2.399963229728653) + (static_cast<double>(GenerationSeed % 360u) * PiConstant / 180.0);
            const double OrbitR  = (OasisSlot == 0u) ? 0.08 : (0.28 + 0.08 * static_cast<double>(OasisSlot));
            const double CenterX = std::cos(Angle) * OrbitR * HalfSpan;
            const double CenterY = std::sin(Angle) * OrbitR * HalfSpan;
            const double Δx      = static_cast<double>(LocalX) - CenterX;
            const double Δy      = static_cast<double>(LocalY) - CenterY;
            const double BasinR  = 115.0;
            const double Dist    = std::sqrt(Δx * Δx + Δy * Δy) / BasinR;
            const double Carve   = 1.0 - SmoothstepD(0.25, 1.35, Dist);
            DeepestBasin = std::max(DeepestBasin, Carve);
        }

        if (DeepestBasin > 0.001)
        {
            const double BasinFloor = BaseFloor - 5.5;
            Elevation = Elevation + (BasinFloor - Elevation) * DeepestBasin;
        }

        Elevation = ApplyRegionalSparseEdits(SparseEdits, LocalX, LocalY, Elevation, WaterTableOffset);
        if (OasisTotal > 0u)
        {
            const double TableZ = BaseFloor - 2.2 + WaterTableOffset;
            WaterDepth = std::max(0.0, TableZ - Elevation);
            // Continuous wet-film confine (eliminates discrete stepped shoreline bands)
            WetFilm = SmoothstepD(0.0, 1.0, 1.0 - SmoothstepD(0.0, 3.8, Elevation - TableZ));
        }
    }
    else if (Preset.Category == RegionCategory::InvertedUnderwaterMaze)
    {
        // Forward braided seabed corridors with skylight openings through the overhead ocean ceiling
        const double TrackCenter = std::sin(NormY * 3.1) * 0.22 + std::sin(NormY * 6.4 + 0.8) * 0.09;
        const double BranchEast  = TrackCenter + 0.26;
        const double DistMain    = std::fabs(NormX - TrackCenter);
        const double DistBranch  = std::fabs(NormX - BranchEast);
        const double Corridor    = std::min(DistMain, DistBranch);
        const double WallRise    = SmoothstepD(0.09, 0.26, Corridor);
        const double ReefNoise   = EvaluateFbm(NormX * 4.5, NormY * 4.5, GenerationSeed, 4u);

        Elevation    = BaseFloor + Relief * (0.14 * ReefNoise + 0.86 * WallRise);
        Elevation    = ApplyRegionalSparseEdits(SparseEdits, LocalX, LocalY, Elevation, WaterTableOffset);
        Ceiling      = QuantCeiling;
        Skylight     = 1.0 - SmoothstepD(0.18, 0.42, EvaluateFbm(NormX * 3.2, NormY * 3.2, GenerationSeed + 313u, 3u));
        RockExposure = SmoothstepD(0.15, 0.65, WallRise);
    }
    else
    {
        // Stratified canyon heightfield / unified SDF gorge floor + rim falloff
        const double SCurve      = std::sin(NormY * 2.8) * 0.26;
        const double ChannelDist = std::fabs(NormX - SCurve);
        const double RimSlope    = SmoothstepD(0.11, 0.44, ChannelDist);
        const double StrataWave  = std::sin(RimSlope * static_cast<double>(Preset.StrataFrequency) * PiConstant);
        const double Terraced    = RimSlope + static_cast<double>(Preset.StrataStrength) * 0.06 * StrataWave;
        const double MacroNoise  = EvaluateFbm(NormX * 3.2, NormY * 3.2, GenerationSeed, 5u);
        const double EdgeFalloff = 1.0 - SmoothstepD(0.68, 0.98, Radial);

        Elevation = BaseFloor + Relief * (0.28 * MacroNoise + 0.72 * std::clamp(Terraced, 0.0, 1.0)) * EdgeFalloff;
        Elevation = ApplyRegionalSparseEdits(SparseEdits, LocalX, LocalY, Elevation, WaterTableOffset);

        const double RiverTable = BaseFloor + 4.0 + WaterTableOffset;
        WaterDepth   = (Preset.LakeRetention > 0.1f) ? std::max(0.0, RiverTable - Elevation) : 0.0;
        WetFilm      = (Preset.LakeRetention > 0.1f) ? SmoothstepD(0.0, 1.0, 1.0 - SmoothstepD(0.0, 2.5, Elevation - RiverTable)) : 0.0;
        RockExposure = SmoothstepD(0.22, 0.68, RimSlope);
        Skylight     = (Preset.OverhangGeometryEnabled != 0u) ? SmoothstepD(0.12, 0.35, ChannelDist) : 1.0;
    }

    return RegionSurfaceSample{
        static_cast<float>(Elevation),
        static_cast<float>(WaterDepth),
        static_cast<float>(WetFilm),
        static_cast<float>(Ceiling),
        static_cast<float>(Skylight),
        static_cast<float>(RockExposure)
    };
}

uint64_t ComputeRegionSurfaceDigest64(
    const RegionPresetSpecification&  Preset,
    uint32_t                          GenerationSeed,
    const RegionEnvironmentProfile&   Environment,
    const RegionHydrologyProfile&     Hydrology,
    std::span<const RegionSparseEdit> SparseEdits,
    uint32_t                          GridResolution) noexcept
{
    uint64_t Digest = FnvOffsetBasis64;
    if (GridResolution == 0u)
    {
        return Digest;
    }

    const float HalfSpan = Preset.WorldSpanMeters * 0.5f;
    for (uint32_t Row = 0u; Row < GridResolution; ++Row)
    {
        const float FractionY = (static_cast<float>(Row) + 0.5f) / static_cast<float>(GridResolution);
        const float LocalY    = (FractionY * 2.0f - 1.0f) * HalfSpan * 0.85f;
        for (uint32_t Column = 0u; Column < GridResolution; ++Column)
        {
            const float FractionX = (static_cast<float>(Column) + 0.5f) / static_cast<float>(GridResolution);
            const float LocalX    = (FractionX * 2.0f - 1.0f) * HalfSpan * 0.85f;
            const RegionSurfaceSample Sample = SampleRegionSurface(
                Preset, GenerationSeed, Environment, Hydrology, SparseEdits, LocalX, LocalY);

            // Quantize to 0.1 mm integers so IEEE-754 signed zero never perturbs cross-peer digest
            const int32_t QuantizedSamples[4] = {
                static_cast<int32_t>(std::lround(Sample.ElevationMeters * 10000.0f)),
                static_cast<int32_t>(std::lround(Sample.WaterDepthMeters * 10000.0f)),
                static_cast<int32_t>(std::lround(Sample.WetFilmFraction * 10000.0f)),
                static_cast<int32_t>(std::lround(Sample.CeilingHeightMeters * 10000.0f))
            };
            Digest = MixFnv1aBytes(Digest, reinterpret_cast<const uint8_t*>(QuantizedSamples), sizeof(QuantizedSamples));
        }
    }
    return Digest;
}

} // namespace Frontier::WorldPartition
