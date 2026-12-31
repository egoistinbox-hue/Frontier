/*============================================================================================================================================
                                                              GROWTHRANDOM.H
============================================================================================================================================*/
// 🧩 Deterministic splittable random stream and seamless lattice noise behind every stochastic growth decision

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Mathematics/AxisCoordinates.h"

#include <cmath>
#include <cstdint>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Symmetric random interval. Every sample lands inside Mean ± Deviation; the unit follows the owning field.
struct GrowthInterval
{
    float Mean      = 0.0f; // [-] - Centre of the interval
    float Deviation = 0.0f; // [-] - Largest departure from Mean
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      RANDOM STREAM
//------------------------------------------------------------------------------------------------------------------------

// 💡 std::uniform_*_distribution is implementation-defined, so identical seeds would grow different trees per compiler.
//    This stream is plain 64-bit integer arithmetic and reproduces on MSVC, GCC, Clang and WebAssembly alike.
class GrowthRandom
{
public:
    explicit constexpr GrowthRandom(uint64_t StreamSeed) noexcept
        : Cursor(ScrambleBits(StreamSeed + WeylIncrement))
    {
    }

    // 📝 Derive never advances this stream: adding one limb or one rule leaves every unrelated limb unchanged
    [[nodiscard]] constexpr GrowthRandom Derive(uint64_t Salt) const noexcept
    {
        return GrowthRandom(Cursor ^ ScrambleBits(Salt * WeylIncrement + 0xD1B54A32D192ED03ull));
    }

    [[nodiscard]] constexpr uint32_t NextBits() noexcept
    {
        Cursor += WeylIncrement;
        return static_cast<uint32_t>(ScrambleBits(Cursor) >> 32u);
    }

    [[nodiscard]] constexpr float NextUnit() noexcept
    {
        return static_cast<float>(NextBits() >> 8u) * (1.0f / 16777216.0f);
    }

    [[nodiscard]] constexpr float NextSigned() noexcept
    {
        return NextUnit() * 2.0f - 1.0f;
    }

    [[nodiscard]] constexpr float NextBetween(float Lower, float Upper) noexcept
    {
        return Lower + (Upper - Lower) * NextUnit();
    }

    [[nodiscard]] constexpr bool NextChance(float Probability) noexcept
    {
        return NextUnit() < Probability;
    }

    // 📝 Triangular distribution: clusters around Mean yet never leaves the interval
    [[nodiscard]] constexpr float SampleInterval(GrowthInterval Interval) noexcept
    {
        const float FirstDraw  = NextUnit();
        const float SecondDraw = NextUnit();
        return Interval.Mean + Interval.Deviation * (FirstDraw + SecondDraw - 1.0f);
    }

    [[nodiscard]] constexpr uint32_t SampleCount(GrowthInterval Interval, uint32_t Minimum = 0u) noexcept
    {
        const float Rounded = SampleInterval(Interval) + 0.5f;
        return Rounded <= static_cast<float>(Minimum) ? Minimum : static_cast<uint32_t>(Rounded);
    }

private:
    static constexpr uint64_t WeylIncrement = 0x9E3779B97F4A7C15ull; // [-] - Odd golden-ratio increment (SplitMix64)

    [[nodiscard]] static constexpr uint64_t ScrambleBits(uint64_t Bits) noexcept
    {
        Bits = (Bits ^ (Bits >> 30u)) * 0xBF58476D1CE4E5B9ull;
        Bits = (Bits ^ (Bits >> 27u)) * 0x94D049BB133111EBull;
        return Bits ^ (Bits >> 31u);
    }

    uint64_t Cursor = 0ull; // [-] - Position inside the Weyl sequence
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      LATTICE NOISE
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] constexpr uint32_t HashLattice(int32_t X, int32_t Y, int32_t Z, uint32_t Seed) noexcept
{
    uint32_t Hash = Seed;
    Hash ^= static_cast<uint32_t>(X) * 0x8DA6B343u;
    Hash ^= static_cast<uint32_t>(Y) * 0xD8163841u;
    Hash ^= static_cast<uint32_t>(Z) * 0xCB1AB31Fu;
    Hash ^= Hash >> 13u;
    Hash *= 0x5BD1E995u;
    Hash ^= Hash >> 15u;
    Hash *= 0x27D4EB2Fu;
    return Hash ^ (Hash >> 16u);
}

[[nodiscard]] constexpr float EvaluateLatticeGradient(uint32_t Hash, float X, float Y, float Z) noexcept
{
    const uint32_t Selector = Hash & 15u;
    const float    First    = Selector < 8u ? X : Y;
    const float    Second   = Selector < 4u ? Y : ((Selector == 12u || Selector == 14u) ? X : Z);
    return ((Selector & 1u) != 0u ? -First : First) + ((Selector & 2u) != 0u ? -Second : Second);
}

// Evaluate C²-continuous gradient noise. Result stays close to [-1, 1] and averages zero.
[[nodiscard]] inline float EvaluateLatticeNoise(Mathematics::Axis3D Point, uint32_t Seed) noexcept
{
    const float   FloorX = std::floor(Point.X);
    const float   FloorY = std::floor(Point.Y);
    const float   FloorZ = std::floor(Point.Z);
    const int32_t CellX  = static_cast<int32_t>(FloorX);
    const int32_t CellY  = static_cast<int32_t>(FloorY);
    const int32_t CellZ  = static_cast<int32_t>(FloorZ);
    const float   X      = Point.X - FloorX;
    const float   Y      = Point.Y - FloorY;
    const float   Z      = Point.Z - FloorZ;

    const auto Quintic = [](float Fraction) { return Fraction * Fraction * Fraction * (Fraction * (Fraction * 6.0f - 15.0f) + 10.0f); };
    const auto Mix     = [](float First, float Second, float Weight) { return First + (Second - First) * Weight; };
    const auto Corner  = [&](int32_t OffsetX, int32_t OffsetY, int32_t OffsetZ)
    {
        return EvaluateLatticeGradient(
            HashLattice(CellX + OffsetX, CellY + OffsetY, CellZ + OffsetZ, Seed),
            X - static_cast<float>(OffsetX),
            Y - static_cast<float>(OffsetY),
            Z - static_cast<float>(OffsetZ));
    };

    const float WeightX = Quintic(X);
    const float WeightY = Quintic(Y);
    const float WeightZ = Quintic(Z);
    const float Lower   = Mix(Mix(Corner(0, 0, 0), Corner(1, 0, 0), WeightX), Mix(Corner(0, 1, 0), Corner(1, 1, 0), WeightX), WeightY);
    const float Upper   = Mix(Mix(Corner(0, 0, 1), Corner(1, 0, 1), WeightX), Mix(Corner(0, 1, 1), Corner(1, 1, 1), WeightX), WeightY);
    return Mix(Lower, Upper, WeightZ);
}

// Accumulate octaves of lattice noise; amplitude halves while frequency doubles.
[[nodiscard]] inline float EvaluateFractalNoise(Mathematics::Axis3D Point, uint32_t OctaveCount, uint32_t Seed) noexcept
{
    float Accumulated = 0.0f;
    float Amplitude   = 1.0f;
    float Ceiling     = 0.0f;
    for (uint32_t OctaveIndex = 0u; OctaveIndex < OctaveCount; ++OctaveIndex)
    {
        Accumulated += Amplitude * EvaluateLatticeNoise(Point, Seed + OctaveIndex * 0x9E37u);
        Ceiling     += Amplitude;
        Amplitude   *= 0.5f;
        Point        = Point * 2.03f;
    }
    return Ceiling > 0.0f ? Accumulated / Ceiling : 0.0f;
}

// Evaluate one-dimensional wander noise in roughly [-1, 1]; drives heading drift along a limb.
[[nodiscard]] inline float EvaluateWander(float Parameter, uint32_t Seed) noexcept
{
    return EvaluateLatticeNoise({ Parameter, 0.37f, 0.71f }, Seed) * 1.6f;
}

} // namespace Frontier::GeometrySpace::Arboreal
