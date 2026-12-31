// Follows one surfel through a camera-triggered LOD swap: transfer, estimator, update rate and resolve filter.
// The equations are transcribed from SurfelLodTransfer, SurfelActiveCompact, SurfelRadiosityIntegrate and SurfelGiMatteResolve.
// It tests the arithmetic only. It does not run Slang, Vulkan or the engine.

#include <algorithm>
#include <cmath>
#include <cstdio>

namespace
{

//------------------------------------------------------------------------------
// Types
//------------------------------------------------------------------------------

struct SurfelReading
{
    double Mean          = 1.0;   // [-] - Irradiance relative to its settled level
    double Samples       = 240.0; // [-]
    double ShortMean     = 1.0;   // [-]
    double Variance      = 1.08;  // [-]
    double Inconsistency = 0.0;   // [-]
    double Delay         = 0.0;   // [-]
};

struct SwapResult
{
    double LargestStep = 0.0; // [-] - Largest change in one tick
    double AverageStep = 0.0; // [-]
};

//------------------------------------------------------------------------------
// Shader equations
//------------------------------------------------------------------------------

[[nodiscard]] double SampleRay(double Index) noexcept
{
    const double Scaled = std::sin(Index * 12.9898) * 43758.5453;
    return (Scaled - std::floor(Scaled) < 0.12) ? 5.0 : 0.4545454545;
}

[[nodiscard]] double SampleIrradiance(double Tick, double Seed) noexcept
{
    return 0.5 * (SampleRay(Tick + 1000.0 * Seed) + SampleRay(Tick + 1000.0 * Seed + 500.5));
}

[[nodiscard]] SurfelReading Transfer(const SurfelReading& Source, bool KeepStatistics) noexcept
{
    // The changed code keeps up to 48 samples plus the source statistics; the baseline keeps 6 and seeds fixed numbers
    if (KeepStatistics)
    {
        return { Source.Mean, std::min(Source.Samples, 48.0), Source.ShortMean, Source.Variance, 0.0, 0.0 };
    } // End if (kept statistics check)
    return { Source.Mean, std::min(Source.Samples, 6.0), Source.Mean, 0.03, 0.25, 0.0 };
}

[[nodiscard]] SurfelReading Integrate(const SurfelReading& Previous, double Sample) noexcept
{
    const double Expected = std::max(0.5, Previous.ShortMean + 3.8 * std::sqrt(Previous.Variance) + 0.35 * Previous.Mean);
    const double Bounded  = (Previous.Samples >= 8.0 && Sample > Expected) ? Expected + std::log2(1.0 + (Sample - Expected) * 0.35) : Sample;
    const double Error    = Bounded - Previous.Mean;
    SurfelReading Next {};
    Next.ShortMean     = Previous.ShortMean + 0.24 * (Bounded - Previous.ShortMean);
    Next.Variance      = std::clamp(Previous.Variance + (Previous.Samples < 6.0 ? 0.30 : 0.14) * (Error * Error - Previous.Variance), 1.0e-5, 16.0);
    const double Spread = std::max(0.05, std::sqrt(Next.Variance) + 0.05 * std::max(Next.ShortMean, Previous.Mean));
    const double Raw    = std::clamp((std::fabs(Next.ShortMean - Previous.Mean) / Spread - 0.80) * 0.65, 0.0, 1.0);
    Next.Inconsistency = Previous.Inconsistency + 0.28 * (Raw - Previous.Inconsistency);
    Next.Delay         = Previous.Delay + 0.35 * ((Next.Inconsistency > 0.25 ? 1.0 : 0.0) - Previous.Delay);
    const double Count = std::min(240.0, Previous.Samples + 1.0);
    const double Boost = Next.Inconsistency * Next.Inconsistency * 0.34 * (0.55 + 0.45 * Next.Delay);
    Next.Mean          = Previous.Mean + std::min(0.55, std::max(1.0 / Count, Boost)) * Error;
    Next.Samples       = Count + Next.Inconsistency * 0.55 * (std::min(Count, 12.0) - Count);
    return Next;
}

[[nodiscard]] double Resolve(double History, double Current, bool OpenHistory) noexcept
{
    // Camera motion above 0.35 px gave the baseline a blend of 0.12 with a clamp of 1.5 times the 0.01 minimum spread
    if (OpenHistory)
    {
        return History + 0.06 * (Current - History);
    } // End if (open history check)
    return std::clamp(History, Current - 0.015, Current + 0.015) * 0.88 + 0.12 * Current;
}

[[nodiscard]] SwapResult FollowSwap(bool KeepStatistics, bool OpenHistory)
{
    constexpr int SeedCount = 8, SwapTick = 20, TickCount = 200; // [-]
    SwapResult Result {};
    for (int Seed = 1; Seed <= SeedCount; ++Seed)
    {
        SurfelReading Surfel {};
        double Shown = 1.0, Largest = 0.0; // [-]
        for (int Tick = 1; Tick <= TickCount; ++Tick)
        {
            Surfel = (Tick == SwapTick) ? Transfer(Surfel, KeepStatistics) : Surfel;
            const int Interval = (Surfel.Samples < 8.0) ? 1 : 2; // [-] - Ticks between updates
            Surfel = (Tick % Interval == 0) ? Integrate(Surfel, SampleIrradiance(Tick, Seed)) : Surfel;
            const double Current = Surfel.Mean * ((Tick >= SwapTick) ? 1.08 : 1.0); // [-] - The new kernels rebuild the point 8 % brighter
            const double Next    = Resolve(Shown, Current, OpenHistory);
            const double Step    = (Tick >= SwapTick) ? std::fabs(Next - Shown) : 0.0;
            Largest = std::max(Largest, Step);
            Result.AverageStep += Step / ((TickCount - SwapTick + 1) * SeedCount);
            Shown = Next;
        }
        Result.LargestStep += Largest / SeedCount;
    }
    return Result;
}

} // namespace

int main()
{
    const SwapResult Baseline = FollowSwap(false, false), TransferOnly = FollowSwap(true, false), HistoryOnly = FollowSwap(false, true), Changed = FollowSwap(true, true);
    std::printf("largest change per tick [%%]: baseline %.3f, transfer only %.3f, history only %.3f, both %.3f\n", 100.0 * Baseline.LargestStep, 100.0 * TransferOnly.LargestStep, 100.0 * HistoryOnly.LargestStep, 100.0 * Changed.LargestStep);
    std::printf("average change per tick [%%]: baseline %.3f, transfer only %.3f, history only %.3f, both %.3f\n", 100.0 * Baseline.AverageStep, 100.0 * TransferOnly.AverageStep, 100.0 * HistoryOnly.AverageStep, 100.0 * Changed.AverageStep);
    return (Changed.LargestStep < Baseline.LargestStep) ? 0 : 1;
}
