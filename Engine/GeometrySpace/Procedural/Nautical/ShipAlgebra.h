/*============================================================================================================================================
                                                              SHIPALGEBRA.H
============================================================================================================================================*/
// 🧩 Double-precision axes, seeded streams, lattice noise and unit turns shared by ship construction, fracture and wreck settlement

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FractureMaterialRepository.h"
#include "Engine/Mathematics/AxisCoordinates.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <numbers>
#include <vector>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        SCALARS
//------------------------------------------------------------------------------------------------------------------------

inline constexpr double π = std::numbers::pi; // [rad]
inline constexpr double τ = 2.0 * π;          // [rad]

[[nodiscard]] constexpr double Saturate(double x) noexcept { return x < 0.0 ? 0.0 : x > 1.0 ? 1.0 : x; }
[[nodiscard]] constexpr double Clamp(double x, double Low, double High) noexcept { return x < Low ? Low : x > High ? High : x; }
[[nodiscard]] constexpr double Blend(double A, double B, double t) noexcept { return A + (B - A) * t; }

[[nodiscard]] constexpr double SmoothRamp(double Low, double High, double x) noexcept
{
    const double s = Saturate((x - Low) / (High - Low));
    return s * s * (3.0 - 2.0 * s);
}

// 📝 Halves round toward +infinity, which keeps every count identical to the reference implementation
[[nodiscard]] inline double RoundHalfUp(double x) noexcept { return std::floor(x + 0.5); }

//------------------------------------------------------------------------------------------------------------------------
//                                                         AXES
//------------------------------------------------------------------------------------------------------------------------

// 💡 Lofting chains thousands of dependent constructions, so the ship is laid out in double precision and stored as Mathematics::Axis3D floats
struct Axis3
{
    double X = 0.0; // [m] - +X toward the bow
    double Y = 0.0; // [m] - +Y toward port
    double Z = 0.0; // [m] - +Z up

    [[nodiscard]] constexpr double  operator[](int Lane) const noexcept { return Lane == 0 ? X : Lane == 1 ? Y : Z; }
    [[nodiscard]] constexpr double& operator[](int Lane) noexcept { return Lane == 0 ? X : Lane == 1 ? Y : Z; }
    [[nodiscard]] constexpr bool    operator==(const Axis3&) const noexcept = default;
};

[[nodiscard]] constexpr Axis3 operator+(const Axis3& A, const Axis3& B) noexcept { return { A.X + B.X, A.Y + B.Y, A.Z + B.Z }; }
[[nodiscard]] constexpr Axis3 operator-(const Axis3& A, const Axis3& B) noexcept { return { A.X - B.X, A.Y - B.Y, A.Z - B.Z }; }
[[nodiscard]] constexpr Axis3 operator*(const Axis3& A, double k) noexcept { return { A.X * k, A.Y * k, A.Z * k }; }

[[nodiscard]] constexpr Axis3  Offset(const Axis3& A, const Axis3& D, double k) noexcept { return { A.X + D.X * k, A.Y + D.Y * k, A.Z + D.Z * k }; }
[[nodiscard]] constexpr Axis3  Between(const Axis3& A, const Axis3& B, double t) noexcept { return { A.X + (B.X - A.X) * t, A.Y + (B.Y - A.Y) * t, A.Z + (B.Z - A.Z) * t }; }
[[nodiscard]] constexpr double Dot(const Axis3& A, const Axis3& B) noexcept { return A.X * B.X + A.Y * B.Y + A.Z * B.Z; }
[[nodiscard]] constexpr Axis3  Cross(const Axis3& A, const Axis3& B) noexcept { return { A.Y * B.Z - A.Z * B.Y, A.Z * B.X - A.X * B.Z, A.X * B.Y - A.Y * B.X }; }
[[nodiscard]] inline    double Extent(const Axis3& A) noexcept { return std::sqrt(A.X * A.X + A.Y * A.Y + A.Z * A.Z); }
[[nodiscard]] inline    double Distance(const Axis3& A, const Axis3& B) noexcept { return Extent(A - B); }
[[nodiscard]] constexpr Axis3  Mirror(const Axis3& A, double Side) noexcept { return { A.X, A.Y * Side, A.Z }; }

[[nodiscard]] inline Axis3 Unit(const Axis3& A, const Axis3& Fallback = { 1.0, 0.0, 0.0 }) noexcept
{
    const double n = Extent(A);
    return n > 1.0e-9 ? Axis3 { A.X / n, A.Y / n, A.Z / n } : Fallback;
}

[[nodiscard]] inline Axis3 Centroid(const Axis3* Points, std::size_t Count) noexcept
{
    Axis3 Total {};
    for (std::size_t i = 0u; i < Count; ++i) Total = Total + Points[i];
    return Total * (1.0 / static_cast<double>(std::max<std::size_t>(1u, Count)));
}

// Any unit direction normal to the given one, as close to the guide as the geometry allows.
[[nodiscard]] inline Axis3 Perpendicular(const Axis3& Direction, const Axis3& Guide = { 0.0, 0.0, 1.0 }) noexcept
{
    const Axis3 g = std::abs(Dot(Direction, Guide)) > 0.97 ? Axis3 { 1.0, 0.0, 0.01 } : Guide;
    return Unit(Offset(g, Direction, -Dot(g, Direction)));
}

// Quadratic arc through a bend point.
[[nodiscard]] constexpr Axis3 Arc(const Axis3& A, const Axis3& Bend, const Axis3& B, double t) noexcept
{
    const double u = 1.0 - t, p = u * u, q = 2.0 * u * t, r = t * t;
    return { A.X * p + Bend.X * q + B.X * r, A.Y * p + Bend.Y * q + B.Y * r, A.Z * p + Bend.Z * q + B.Z * r };
}

// Uniform Catmull-Rom interpolation through a point list.
[[nodiscard]] inline Axis3 Spline(const std::vector<Axis3>& Points, double s) noexcept
{
    const int    n = static_cast<int>(Points.size()) - 1;
    const double g = Saturate(s) * n;
    const int    i = std::min(static_cast<int>(std::floor(g)), n - 1);
    const double f = g - i;
    const Axis3 &a = Points[static_cast<std::size_t>(std::max(0, i - 1))], &b = Points[static_cast<std::size_t>(i)];
    const Axis3 &c = Points[static_cast<std::size_t>(i + 1)], &d = Points[static_cast<std::size_t>(std::min(n, i + 2))];
    const auto Lane = [&](int k)
    {
        return 0.5 * (2.0 * b[k] + (c[k] - a[k]) * f + (2.0 * a[k] - 5.0 * b[k] + 4.0 * c[k] - d[k]) * f * f + (3.0 * b[k] - a[k] - 3.0 * c[k] + d[k]) * f * f * f);
    };
    return { Lane(0), Lane(1), Lane(2) };
}

[[nodiscard]] inline Mathematics::Axis3D NarrowAxis(const Axis3& A) noexcept { return { static_cast<float>(A.X), static_cast<float>(A.Y), static_cast<float>(A.Z) }; }
[[nodiscard]] inline Axis3               WidenAxis(const Mathematics::Axis3D& A) noexcept { return { static_cast<double>(A.X), static_cast<double>(A.Y), static_cast<double>(A.Z) }; }

//------------------------------------------------------------------------------------------------------------------------
//                                                     SEEDED STREAMS
//------------------------------------------------------------------------------------------------------------------------

// 📝 The generator itself is the fracture module's Mulberry32 stream. Only the seeding differs, so that nearby seeds never look alike
class SeededStream
{
public:
    explicit SeededStream(int64_t SeedNumber) noexcept
        : Seed(static_cast<uint32_t>(SeedNumber)), Stream(Fracture::DeterministicRandomStream::ResumeRegister(Scramble(static_cast<uint32_t>(SeedNumber))))
    {
        (void)NextBits();
        (void)NextBits();
    }

    uint32_t NextBits() noexcept { return Stream.NextBits(); }
    double   NextUnit() noexcept { return static_cast<double>(Stream.NextBits()) / 4294967296.0; }
    double   NextSigned() noexcept { return NextUnit() * 2.0 - 1.0; }
    double   NextBetween(double Low, double High) noexcept { return Low + (High - Low) * NextUnit(); }
    bool     NextChance(double Probability) noexcept { return NextUnit() < Probability; }
    int      NextIndex(int Count) noexcept { return std::min(Count - 1, static_cast<int>(std::floor(NextUnit() * Count))); }

    // Independent stream, so adding one feature never reshuffles another.
    [[nodiscard]] SeededStream Derive(double Salt) const noexcept
    {
        const uint32_t Steps = static_cast<uint32_t>(static_cast<int64_t>(Salt + 1.0));
        return SeededStream(static_cast<int64_t>((Seed ^ 0x2545f491u) * 0x5bd1e995u + Steps * 0x27d4eb2fu));
    }

private:
    [[nodiscard]] static constexpr uint32_t Scramble(uint32_t SeedNumber) noexcept
    {
        const uint32_t Register = (SeedNumber * 0x9e3779b1u) ^ 0x51e5a3c7u;
        return Register != 0u ? Register : 1u;
    }

    uint32_t                            Seed = 0u;   // [-] - Seed this stream was derived from
    Fracture::DeterministicRandomStream Stream;      // [-] - Shared Mulberry32 register
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     LATTICE NOISE
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] inline double HashLattice(int64_t i, int64_t j, int64_t k, int64_t Seed) noexcept
{
    uint32_t n = static_cast<uint32_t>(i) * 374761393u + static_cast<uint32_t>(j) * 668265263u + static_cast<uint32_t>(k) * 1440662683u + static_cast<uint32_t>(Seed) * 974634777u;
    n = (n ^ (n >> 13u)) * 1274126177u;
    return static_cast<double>(n ^ (n >> 16u)) / 4294967296.0;
}

// Smooth scalar noise in [-1, 1].
[[nodiscard]] inline double LatticeNoise(double x, double y, double z, int64_t Seed) noexcept
{
    const double  Fx = std::floor(x), Fy = std::floor(y), Fz = std::floor(z);
    const int64_t i = static_cast<int64_t>(Fx), j = static_cast<int64_t>(Fy), k = static_cast<int64_t>(Fz);
    double u = x - Fx, v = y - Fy, w = z - Fz;
    u = u * u * (3.0 - 2.0 * u);
    v = v * v * (3.0 - 2.0 * v);
    w = w * w * (3.0 - 2.0 * w);
    const auto Row = [&](int64_t b, int64_t c) { return Blend(HashLattice(i, j + b, k + c, Seed), HashLattice(i + 1, j + b, k + c, Seed), u); };
    return Blend(Blend(Row(0, 0), Row(1, 0), v), Blend(Row(0, 1), Row(1, 1), v), w) * 2.0 - 1.0;
}

[[nodiscard]] inline double FractalNoise(double x, double y, double z, int Octaves, int64_t Seed) noexcept
{
    double Total = 0.0, Gain = 0.5, f = 1.0;
    for (int o = 0; o < Octaves; ++o)
    {
        Total += Gain * LatticeNoise(x * f, y * f, z * f, Seed + o * 17);
        f    *= 2.03;
        Gain *= 0.5;
    }
    return Total;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      UNIT TURNS
//------------------------------------------------------------------------------------------------------------------------

struct Turn4
{
    double X = 0.0; // [-] - Imaginary i
    double Y = 0.0; // [-] - Imaginary j
    double Z = 0.0; // [-] - Imaginary k
    double W = 1.0; // [-] - Scalar real
};

[[nodiscard]] inline Turn4 TurnAbout(const Axis3& Axis, double Angle) noexcept
{
    const double s = std::sin(Angle / 2.0);
    const Axis3  a = Unit(Axis);
    return { a.X * s, a.Y * s, a.Z * s, std::cos(Angle / 2.0) };
}

[[nodiscard]] constexpr Turn4 TurnProduct(const Turn4& A, const Turn4& B) noexcept
{
    return {
        A.W * B.X + A.X * B.W + A.Y * B.Z - A.Z * B.Y,
        A.W * B.Y - A.X * B.Z + A.Y * B.W + A.Z * B.X,
        A.W * B.Z + A.X * B.Y - A.Y * B.X + A.Z * B.W,
        A.W * B.W - A.X * B.X - A.Y * B.Y - A.Z * B.Z,
    };
}

[[nodiscard]] constexpr Axis3 TurnVector(const Turn4& Q, const Axis3& V) noexcept
{
    const double Tx = 2.0 * (Q.Y * V.Z - Q.Z * V.Y), Ty = 2.0 * (Q.Z * V.X - Q.X * V.Z), Tz = 2.0 * (Q.X * V.Y - Q.Y * V.X);
    return { V.X + Q.W * Tx + Q.Y * Tz - Q.Z * Ty, V.Y + Q.W * Ty + Q.Z * Tx - Q.X * Tz, V.Z + Q.W * Tz + Q.X * Ty - Q.Y * Tx };
}

[[nodiscard]] constexpr Turn4 TurnInverse(const Turn4& Q) noexcept { return { -Q.X, -Q.Y, -Q.Z, Q.W }; }

[[nodiscard]] inline Turn4 TurnUnit(const Turn4& Q) noexcept
{
    const double Length = std::sqrt(Q.X * Q.X + Q.Y * Q.Y + Q.Z * Q.Z + Q.W * Q.W), n = Length > 0.0 ? Length : 1.0;
    return { Q.X / n, Q.Y / n, Q.Z / n, Q.W / n };
}

// Rigid placement of a structural cell: world = Turn * rest + Shift.
struct RigidPlacement
{
    Turn4 Turn  {}; // [-] - Orientation
    Axis3 Shift {}; // [m] - Translation of the rest origin

    [[nodiscard]] constexpr Axis3 Locate(const Axis3& Rest) const noexcept { return TurnVector(Turn, Rest) + Shift; }
};

} // namespace Frontier::GeometrySpace::Nautical
