/*============================================================================================================================================
                                                         WATERPORTRAITTRACER.CPP
============================================================================================================================================*/
// 🧩 Bounding volumes, seabed, caustics, blade transmission and the film curve of the marine proofs

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/MarineFlora/Code/WaterPortraitTracer.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <thread>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::MarineFlora;

namespace Frontier::Exhibits
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint8_t SandTissue = 100u; // [idx] - Seabed of sand or silt
constexpr uint8_t RockTissue = 101u; // [idx] - Bedrock and boulders

[[nodiscard]] float NextUnit(uint32_t& Stream) noexcept
{
    Stream = Stream * 747796405u + 2891336453u;
    const uint32_t Word = ((Stream >> ((Stream >> 28u) + 4u)) ^ Stream) * 277803737u;
    return static_cast<float>(((Word >> 22u) ^ Word) >> 8u) * (1.0f / 16777216.0f);
}

[[nodiscard]] Axis3D Modulate(Axis3D First, Axis3D Second) noexcept { return { First.X * Second.X, First.Y * Second.Y, First.Z * Second.Z }; }
[[nodiscard]] Axis3D Attenuate(Axis3D Rate, float Length) noexcept { return { std::exp(-Rate.X * Length), std::exp(-Rate.Y * Length), std::exp(-Rate.Z * Length) }; }

// Bright web of focused sunlight; the web preview evaluates the same series.
[[nodiscard]] float EvaluateCaustic(float X, float Y, float Phase) noexcept
{
    float PX = std::fmod(X * τ, τ) - 250.0f;
    float PY = std::fmod(Y * τ, τ) - 250.0f;
    float IX = PX;
    float IY = PY;
    float Sum = 1.0f;
    for (int Turn = 0; Turn < 4; ++Turn)
    {
        const float T  = Phase * (1.0f - 3.5f / static_cast<float>(Turn + 1));
        const float NX = PX + std::cos(T - IX) + std::sin(T + IY);
        const float NY = PY + std::sin(T - IY) + std::cos(T + IX);
        IX = NX; IY = NY;
        const float DX = PX * 0.005f / std::sin(IX + T);
        const float DY = PY * 0.005f / std::cos(IY + T);
        Sum += 1.0f / std::max(1.0e-4f, std::sqrt(DX * DX + DY * DY));
    }
    Sum = 1.17f - std::pow(Sum / 4.0f, 1.4f);
    return std::min(1.0f, std::pow(std::abs(Sum), 8.0f));
}

// One period of the web, sampled once; the series is periodic in both directions.
class CausticTile
{
public:
    explicit CausticTile(float Phase) : Samples(static_cast<std::size_t>(Edge) * Edge)
    {
        for (uint32_t Row = 0u; Row < Edge; ++Row)
        {
            for (uint32_t Column = 0u; Column < Edge; ++Column) Samples[Row * Edge + Column] = EvaluateCaustic((static_cast<float>(Column) + 0.5f) / static_cast<float>(Edge), (static_cast<float>(Row) + 0.5f) / static_cast<float>(Edge), Phase);
        }
    }

    [[nodiscard]] float Sample(float X, float Y) const noexcept
    {
        const float    U     = (X - std::floor(X)) * static_cast<float>(Edge);
        const float    V     = (Y - std::floor(Y)) * static_cast<float>(Edge);
        const uint32_t Left  = static_cast<uint32_t>(U) % Edge;
        const uint32_t Lower = static_cast<uint32_t>(V) % Edge;
        const uint32_t Right = (Left + 1u) % Edge;
        const uint32_t Upper = (Lower + 1u) % Edge;
        const float    A     = U - std::floor(U);
        const float    B     = V - std::floor(V);
        return Blend(Blend(Samples[Lower * Edge + Left], Samples[Lower * Edge + Right], A), Blend(Samples[Upper * Edge + Left], Samples[Upper * Edge + Right], A), B);
    }

private:
    static constexpr uint32_t Edge = 768u; // [cnt]
    std::vector<float>        Samples;     // [0-1]
};

[[nodiscard]] float EvaluateSunWeb(Axis3D Position, Axis3D SunDirection, float Span) noexcept
{
    static const CausticTile Fine(7.3f);
    static const CausticTile Broad(3.1f);
    const float Drop = Position.Z / SunDirection.Z;
    const float X    = (Position.X - SunDirection.X * Drop) / Span;
    const float Y    = (Position.Y - SunDirection.Y * Drop) / Span;
    return 0.42f + 1.35f * Fine.Sample(X * 0.95f + 0.31f, Y * 0.95f + 0.17f) + 0.75f * Broad.Sample(X * 0.53f + 0.70f, Y * 0.53f + 0.42f);
}

[[nodiscard]] Axis3D EvaluateWater(Axis3D Direction, Axis3D SunDirection, const WaterReading& Water) noexcept
{
    const float Rise = Direction.Z;
    const Axis3D Field = Rise >= 0.0f ? Blend(Water.Level, Water.Zenith, std::pow(Rise, 1.15f)) : Blend(Water.Level, Water.Depths, std::pow(-Rise, 0.55f));
    const float  Glow  = std::pow(std::max(0.0f, EvaluateDot(Direction, SunDirection)), 9.0f);
    return Field + Water.Zenith * (0.55f * Glow);
}

[[nodiscard]] float ToneCurve(float Radiance) noexcept
{
    const float X = std::max(0.0f, Radiance) * 0.72f;
    return Saturate((X * (2.51f * X + 0.03f)) / (X * (2.43f * X + 0.59f) + 0.14f));
}

[[nodiscard]] uint8_t EncodeChannel(float Channel) noexcept
{
    const float Curved = Channel <= 0.0031308f ? 12.92f * Channel : 1.055f * std::pow(Channel, 1.0f / 2.4f) - 0.055f;
    return static_cast<uint8_t>(std::lround(Saturate(Curved) * 255.0f));
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                         SETTING
//------------------------------------------------------------------------------------------------------------------------

WaterReading SelectWater(ShoreZone Zone) noexcept
{
    WaterReading Water {};
    switch (Zone)
    {
        case ShoreZone::Intertidal: Water = { { 0.30f, 0.66f, 0.62f }, { 0.045f, 0.22f, 0.24f }, { 0.012f, 0.050f, 0.058f }, { 0.26f, 0.11f, 0.10f }, { 4.5f, 4.0f, 3.2f }, 0.35f }; break;
        case ShoreZone::Subtidal:   Water = { { 0.15f, 0.50f, 0.44f }, { 0.018f, 0.125f, 0.140f }, { 0.004f, 0.024f, 0.032f }, { 0.34f, 0.12f, 0.12f }, { 4.3f, 3.8f, 2.8f }, 0.65f }; break;
        case ShoreZone::Lagoon:     Water = { { 0.26f, 0.80f, 0.92f }, { 0.030f, 0.27f, 0.40f }, { 0.010f, 0.070f, 0.120f }, { 0.28f, 0.09f, 0.07f }, { 4.6f, 4.1f, 3.4f }, 0.45f }; break;
        case ShoreZone::Meadow:     Water = { { 0.22f, 0.74f, 0.76f }, { 0.028f, 0.23f, 0.30f }, { 0.010f, 0.060f, 0.080f }, { 0.28f, 0.09f, 0.08f }, { 4.5f, 4.1f, 3.2f }, 0.50f }; break;
        case ShoreZone::Estuary:    Water = { { 0.40f, 0.58f, 0.34f }, { 0.080f, 0.165f, 0.105f }, { 0.022f, 0.038f, 0.022f }, { 0.22f, 0.14f, 0.24f }, { 4.2f, 3.9f, 2.8f }, 0.40f }; break;
        case ShoreZone::OpenOcean:  Water = { { 0.16f, 0.58f, 0.92f }, { 0.012f, 0.14f, 0.36f }, { 0.002f, 0.020f, 0.080f }, { 0.32f, 0.10f, 0.05f }, { 4.7f, 4.1f, 3.4f }, 0.75f }; break;
    }
    return Water;
}

void WaterPortraitTracer::AppendSpecimen(const MarineSpecimen& Specimen, Axis3D Offset, float Yaw, float Scale)
{
    const uint32_t First  = static_cast<uint32_t>(Positions.size());
    const float    Cosine = std::cos(Yaw);
    const float    Sine   = std::sin(Yaw);
    const auto     Turn   = [&](Axis3D Vector) { return Axis3D { Vector.X * Cosine - Vector.Y * Sine, Vector.X * Sine + Vector.Y * Cosine, Vector.Z }; };
    for (const SkinVertex& Entry : Specimen.Skin.Vertices)
    {
        Positions.push_back(Turn(Entry.Position) * Scale + Offset);
        Shadings.push_back({ Turn(Entry.Normal), Entry.Pigment, Entry.Grain, static_cast<uint8_t>(Entry.Tissue) });
    }
    for (const uint32_t Corner : Specimen.Skin.Triangles) Indices.push_back(First + Corner);
}

float WaterPortraitTracer::EvaluateGround(float X, float Y) const noexcept
{
    const float Away  = std::sqrt(X * X + Y * Y);
    const float Free  = EvaluateRamp(GroundClearing * 0.8f, GroundClearing * 2.6f + 0.02f * GroundReach, Away);
    const float Unit  = 1.0f / std::max(GroundReach, 1.0e-4f);
    float       Swell = EvaluateLatticeNoise({ X * Unit * 5.0f, Y * Unit * 5.0f, 0.3f }, GroundSeed) + 0.4f * EvaluateLatticeNoise({ X * Unit * 13.0f, Y * Unit * 13.0f, 1.7f }, GroundSeed + 1u);
    if (GroundRocky)
    {
        const float Ledge = EvaluateLatticeNoise({ X * Unit * 22.0f, Y * Unit * 22.0f, 2.1f }, GroundSeed + 2u);
        Swell += 0.62f * (0.42f - std::abs(Ledge)) + 0.24f * (0.4f - std::abs(EvaluateLatticeNoise({ X * Unit * 47.0f, Y * Unit * 47.0f, 9.0f }, GroundSeed + 6u))) + 0.12f * EvaluateLatticeNoise({ X * Unit * 60.0f, Y * Unit * 60.0f, 4.0f }, GroundSeed + 3u);
        return GroundRelief * (Swell * Free - 0.05f * Free) + 0.012f * GroundRelief * EvaluateLatticeNoise({ X * Unit * 110.0f, Y * Unit * 110.0f, 5.0f }, GroundSeed + 4u);
    }
    const float Drift  = EvaluateLatticeNoise({ X * Unit * 8.0f, Y * Unit * 8.0f, 6.0f }, GroundSeed + 5u);
    const float Ripple = std::sin((X * 0.94f + Y * 0.34f) * Unit * 150.0f + 4.5f * Drift);
    return GroundRelief * (0.55f * Swell * Free) + 0.05f * GroundRelief * (Ripple - 0.4f) * (0.35f + 0.65f * Free);
}

void WaterPortraitTracer::AppendGround(GroundCategory Ground, float Reach, float Clearing, float Relief, uint32_t Seed)
{
    GroundReach = Reach; GroundClearing = Clearing; GroundRelief = Relief; GroundSeed = Seed; GroundRocky = Ground == GroundCategory::Rock;
    constexpr uint32_t Edge  = 420u; // [cnt] - Cells per side
    const uint32_t     First = static_cast<uint32_t>(Positions.size());
    const auto         Warp  = [&](uint32_t Index) { const float U = 2.0f * static_cast<float>(Index) / static_cast<float>(Edge) - 1.0f; return Reach * (0.30f * U + 0.70f * U * U * U); }; // 📝 Finer near the specimen
    const float        Pitch = Reach * 0.0012f;
    for (uint32_t Row = 0u; Row <= Edge; ++Row)
    {
        for (uint32_t Column = 0u; Column <= Edge; ++Column)
        {
            const float X = Warp(Column);
            const float Y = Warp(Row);
            Positions.push_back({ X, Y, EvaluateGround(X, Y) });
            const Axis3D Normal = NormalizeAxis({ EvaluateGround(X - Pitch, Y) - EvaluateGround(X + Pitch, Y), EvaluateGround(X, Y - Pitch) - EvaluateGround(X, Y + Pitch), 2.0f * Pitch }, SkywardAxis);
            const Axis3D Tint   = GroundRocky ? Axis3D { 0.15f, 0.135f, 0.115f } : (Ground == GroundCategory::Mud ? Axis3D { 0.20f, 0.165f, 0.115f } : Axis3D { 0.42f, 0.36f, 0.26f });
            Shadings.push_back({ Normal, Tint, 0.0f, GroundRocky ? RockTissue : SandTissue });
        }
    }
    for (uint32_t Row = 0u; Row < Edge; ++Row)
    {
        for (uint32_t Column = 0u; Column < Edge; ++Column)
        {
            const uint32_t Corner = First + Row * (Edge + 1u) + Column;
            for (const uint32_t Index : { Corner, Corner + 1u, Corner + Edge + 2u, Corner, Corner + Edge + 2u, Corner + Edge + 1u }) Indices.push_back(Index);
        }
    }
}

void WaterPortraitTracer::AppendBoulder(Axis3D Centre, float Radius, uint32_t Seed)
{
    constexpr uint32_t Rings   = 90u;
    constexpr uint32_t Columns = 140u;
    const uint32_t     First   = static_cast<uint32_t>(Positions.size());
    const auto         Place   = [&](float Polar, float Azimuth)
    {
        const Axis3D Ray   { std::sin(Polar) * std::cos(Azimuth), std::sin(Polar) * std::sin(Azimuth), std::cos(Polar) };
        const float  Bulge = 1.0f + 0.34f * EvaluateLatticeNoise(Ray * 1.4f, Seed) + 0.16f * (0.4f - std::abs(EvaluateLatticeNoise(Ray * 3.4f, Seed + 1u))) + 0.05f * EvaluateLatticeNoise(Ray * 9.0f, Seed + 2u) + 0.018f * EvaluateLatticeNoise(Ray * 26.0f, Seed + 3u);
        return Centre + Axis3D { Ray.X, Ray.Y, Ray.Z * 0.72f } * (Radius * Bulge);
    };
    for (uint32_t Ring = 0u; Ring <= Rings; ++Ring)
    {
        for (uint32_t Column = 0u; Column < Columns; ++Column)
        {
            const float  Polar   = 0.001f + (π - 0.002f) * static_cast<float>(Ring) / static_cast<float>(Rings);
            const float  Azimuth = τ * static_cast<float>(Column) / static_cast<float>(Columns);
            const Axis3D Here    = Place(Polar, Azimuth);
            const Axis3D Normal  = NormalizeAxis(EvaluateCross((Place(Polar + 0.012f, Azimuth) - Here) * (100.0f / Radius), (Place(Polar, Azimuth + 0.012f) - Here) * (100.0f / Radius)), NormalizeAxis(Here - Centre, SkywardAxis));
            Positions.push_back(Here);
            Shadings.push_back({ Normal, { 0.15f, 0.135f, 0.115f }, 0.0f, RockTissue });
        }
    }
    for (uint32_t Ring = 0u; Ring < Rings; ++Ring)
    {
        for (uint32_t Column = 0u; Column < Columns; ++Column)
        {
            const uint32_t Lower = First + Ring * Columns;
            const uint32_t Next  = (Column + 1u) % Columns;
            for (const uint32_t Index : { Lower + Column, Lower + Columns + Column, Lower + Columns + Next, Lower + Column, Lower + Columns + Next, Lower + Next }) Indices.push_back(Index);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     BOUNDING VOLUMES
//------------------------------------------------------------------------------------------------------------------------

void WaterPortraitTracer::PartitionFaces(uint32_t VolumeIndex, uint32_t First, uint32_t Count)
{
    Axis3D Lower { 1.0e30f, 1.0e30f, 1.0e30f }; Axis3D Upper { -1.0e30f, -1.0e30f, -1.0e30f };
    Axis3D Least = Lower;                       Axis3D Most  = Upper;
    const auto Include = [](Axis3D& Low, Axis3D& High, Axis3D Point)
    {
        Low  = { std::min(Low.X, Point.X), std::min(Low.Y, Point.Y), std::min(Low.Z, Point.Z) };
        High = { std::max(High.X, Point.X), std::max(High.Y, Point.Y), std::max(High.Z, Point.Z) };
    };
    const auto Centre = [&](uint32_t Face) { return (Positions[Indices[3u * Face]] + Positions[Indices[3u * Face + 1u]] + Positions[Indices[3u * Face + 2u]]) * (1.0f / 3.0f); };
    for (uint32_t Index = First; Index < First + Count; ++Index)
    {
        for (uint32_t Corner = 0u; Corner < 3u; ++Corner) Include(Lower, Upper, Positions[Indices[3u * Order[Index] + Corner]]);
        Include(Least, Most, Centre(Order[Index]));
    }
    Volumes[VolumeIndex].Lower = Lower;
    Volumes[VolumeIndex].Upper = Upper;
    const Axis3D Size = Most - Least;
    const int    Axis = Size.X > Size.Y ? (Size.X > Size.Z ? 0 : 2) : (Size.Y > Size.Z ? 1 : 2);
    const auto   Pick = [Axis](Axis3D Point) { return Axis == 0 ? Point.X : (Axis == 1 ? Point.Y : Point.Z); };
    if (Count <= 4u || Pick(Size) < 1.0e-9f) { Volumes[VolumeIndex].First = First; Volumes[VolumeIndex].Count = Count; return; }

    // Surface area heuristic over 12 bins on the longest side
    constexpr int Bins = 12;
    Axis3D   BinLower[Bins]; Axis3D BinUpper[Bins]; uint32_t BinCount[Bins] {};
    for (int Bin = 0; Bin < Bins; ++Bin) { BinLower[Bin] = { 1.0e30f, 1.0e30f, 1.0e30f }; BinUpper[Bin] = { -1.0e30f, -1.0e30f, -1.0e30f }; }
    const float Ratio = static_cast<float>(Bins) * 0.9999f / Pick(Size);
    const auto  Bin   = [&](uint32_t Face) { return std::clamp(static_cast<int>((Pick(Centre(Face)) - Pick(Least)) * Ratio), 0, Bins - 1); };
    for (uint32_t Index = First; Index < First + Count; ++Index)
    {
        const int Slot = Bin(Order[Index]);
        ++BinCount[Slot];
        for (uint32_t Corner = 0u; Corner < 3u; ++Corner) Include(BinLower[Slot], BinUpper[Slot], Positions[Indices[3u * Order[Index] + Corner]]);
    }
    const auto Area = [](Axis3D Low, Axis3D High) { const Axis3D E = High - Low; return E.X < 0.0f ? 0.0f : E.X * E.Y + E.Y * E.Z + E.Z * E.X; };
    float    Cheapest = 1.0e30f;
    int      Split    = Bins / 2;
    for (int Cut = 1; Cut < Bins; ++Cut)
    {
        Axis3D LL { 1.0e30f, 1.0e30f, 1.0e30f }, LU { -1.0e30f, -1.0e30f, -1.0e30f }, RL = LL, RU = LU;
        uint32_t LeftCount = 0u, RightCount = 0u;
        for (int Slot = 0; Slot < Bins; ++Slot)
        {
            if (BinCount[Slot] == 0u) continue;
            if (Slot < Cut) { Include(LL, LU, BinLower[Slot]); Include(LL, LU, BinUpper[Slot]); LeftCount += BinCount[Slot]; }
            else            { Include(RL, RU, BinLower[Slot]); Include(RL, RU, BinUpper[Slot]); RightCount += BinCount[Slot]; }
        }
        if (LeftCount == 0u || RightCount == 0u) continue;
        const float Cost = Area(LL, LU) * static_cast<float>(LeftCount) + Area(RL, RU) * static_cast<float>(RightCount);
        if (Cost < Cheapest) { Cheapest = Cost; Split = Cut; }
    }
    auto     Middle = std::partition(Order.begin() + First, Order.begin() + First + Count, [&](uint32_t Face) { return Bin(Face) < Split; });
    uint32_t Left   = static_cast<uint32_t>(Middle - (Order.begin() + First));
    if (Left == 0u || Left == Count)
    {
        Left = Count / 2u;
        std::nth_element(Order.begin() + First, Order.begin() + First + Left, Order.begin() + First + Count, [&](uint32_t One, uint32_t Two) { return Pick(Centre(One)) < Pick(Centre(Two)); });
    }
    const uint32_t Pair = static_cast<uint32_t>(Volumes.size());
    Volumes.resize(Volumes.size() + 2u);
    Volumes[VolumeIndex].First = Pair;
    Volumes[VolumeIndex].Count = 0u;
    PartitionFaces(Pair, First, Left);
    PartitionFaces(Pair + 1u, First + Left, Count - Left);
}

void WaterPortraitTracer::FinalizeGeometry()
{
    const uint32_t Faces = static_cast<uint32_t>(Indices.size() / 3u);
    Order.resize(Faces);
    for (uint32_t Face = 0u; Face < Faces; ++Face) Order[Face] = Face;
    Volumes.clear();
    Volumes.reserve(Faces);
    Volumes.resize(1u);
    PartitionFaces(0u, 0u, Faces);
}

bool WaterPortraitTracer::Intersect(Axis3D Origin, Axis3D Direction, float Limit, bool AnyFace, Strike& Nearest) const noexcept
{
    const Axis3D Inverse { 1.0f / (std::abs(Direction.X) < 1.0e-9f ? 1.0e-9f : Direction.X), 1.0f / (std::abs(Direction.Y) < 1.0e-9f ? 1.0e-9f : Direction.Y), 1.0f / (std::abs(Direction.Z) < 1.0e-9f ? 1.0e-9f : Direction.Z) };
    const auto   Enter = [&](const Volume& Box, float Farthest)
    {
        const float X1 = (Box.Lower.X - Origin.X) * Inverse.X, X2 = (Box.Upper.X - Origin.X) * Inverse.X;
        const float Y1 = (Box.Lower.Y - Origin.Y) * Inverse.Y, Y2 = (Box.Upper.Y - Origin.Y) * Inverse.Y;
        const float Z1 = (Box.Lower.Z - Origin.Z) * Inverse.Z, Z2 = (Box.Upper.Z - Origin.Z) * Inverse.Z;
        const float Near = std::max({ std::min(X1, X2), std::min(Y1, Y2), std::min(Z1, Z2), 0.0f });
        const float Far  = std::min({ std::max(X1, X2), std::max(Y1, Y2), std::max(Z1, Z2), Farthest });
        return Near <= Far ? Near : 1.0e30f;
    };
    Nearest.Distance = Limit;
    Nearest.Face     = 0xFFFFFFFFu;
    uint32_t Pending[96];
    uint32_t Depth   = 0u;
    uint32_t Current = 0u;
    if (Enter(Volumes[0], Limit) > 1.0e29f) return false;
    while (true)
    {
        const Volume& Box = Volumes[Current];
        if (Box.Count > 0u)
        {
            for (uint32_t Index = Box.First; Index < Box.First + Box.Count; ++Index)
            {
                const uint32_t Face  = Order[Index];
                const Axis3D   A     = Positions[Indices[3u * Face]];
                const Axis3D   First = Positions[Indices[3u * Face + 1u]] - A;
                const Axis3D   Next  = Positions[Indices[3u * Face + 2u]] - A;
                const Axis3D   P     = EvaluateCross(Direction, Next);
                const float    Det   = EvaluateDot(First, P);
                if (std::abs(Det) < 1.0e-16f) continue;
                const float    Inv   = 1.0f / Det;
                const Axis3D   T     = Origin - A;
                const float    U     = EvaluateDot(T, P) * Inv;
                if (U < 0.0f || U > 1.0f) continue;
                const Axis3D   Q     = EvaluateCross(T, First);
                const float    V     = EvaluateDot(Direction, Q) * Inv;
                if (V < 0.0f || U + V > 1.0f) continue;
                const float    D     = EvaluateDot(Next, Q) * Inv;
                if (D <= 0.0f || D >= Nearest.Distance) continue;
                Nearest = { D, Face, U, V };
                if (AnyFace) return true;
            }
        }
        else
        {
            const float Left  = Enter(Volumes[Box.First], Nearest.Distance);
            const float Right = Enter(Volumes[Box.First + 1u], Nearest.Distance);
            const uint32_t Closer  = Left <= Right ? Box.First : Box.First + 1u;
            const uint32_t Farther = Left <= Right ? Box.First + 1u : Box.First;
            if (std::max(Left, Right) < 1.0e29f && Depth < 95u) Pending[Depth++] = Farther;
            if (std::min(Left, Right) < 1.0e29f) { Current = Closer; continue; }
        }
        if (Depth == 0u) break;
        Current = Pending[--Depth];
    }
    return Nearest.Face != 0xFFFFFFFFu;
}

float WaterPortraitTracer::FitDistance(const WaterView& View, float Aspect, std::size_t VertexCount) const noexcept
{
    const Axis3D Outward = NormalizeAxis(View.Outward);
    const Axis3D Right   = NormalizeAxis(EvaluateCross(Outward * -1.0f, SkywardAxis), { 1.0f, 0.0f, 0.0f });
    const Axis3D Up      = EvaluateCross(Right, Outward * -1.0f);
    const float  Tall    = std::tan(0.5f * View.FieldOfView);
    float        Farthest = 0.0f;
    for (std::size_t Index = 0u; Index < std::min(VertexCount, Positions.size()); ++Index)
    {
        const Axis3D Point = Positions[Index] - View.Focus;
        if (Positions[Index].Z < -0.004f) continue;
        Farthest = std::max(Farthest, EvaluateDot(Point, Outward) + std::max(std::abs(EvaluateDot(Point, Right)) / (Tall * Aspect), std::abs(EvaluateDot(Point, Up)) / Tall));
    }
    return Farthest;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        LIGHT
//------------------------------------------------------------------------------------------------------------------------

Axis3D WaterPortraitTracer::Illuminate(Axis3D Origin, Axis3D Direction, const WaterPlan& Plan, uint32_t& Stream) const noexcept
{
    const WaterReading& Water = Plan.Water;
    const Axis3D        SunDirection = Plan.Sun;
    Strike              Hit   {};
    const float         Limit = 60.0f * Plan.Span;
    const bool          Found = Intersect(Origin, Direction, Limit, false, Hit);
    Axis3D              Radiance = EvaluateWater(Direction, SunDirection, Water);
    if (Found)
    {
        const uint32_t* Corner = &Indices[3u * Hit.Face];
        const float     W      = 1.0f - Hit.U - Hit.V;
        const Shading&  A      = Shadings[Corner[0]];
        const Shading&  B      = Shadings[Corner[1]];
        const Shading&  C      = Shadings[Corner[2]];
        const Axis3D    Place  = Origin + Direction * Hit.Distance;
        Axis3D          Normal = NormalizeAxis(A.Normal * W + B.Normal * Hit.U + C.Normal * Hit.V, SkywardAxis);
        Axis3D          Pigment = A.Pigment * W + B.Pigment * Hit.U + C.Pigment * Hit.V;
        const float     Grain  = A.Grain * W + B.Grain * Hit.U + C.Grain * Hit.V;
        const Axis3D    Face   = NormalizeAxis(EvaluateCross((Positions[Corner[1]] - Positions[Corner[0]]) * 1000.0f, (Positions[Corner[2]] - Positions[Corner[0]]) * 1000.0f), Normal);
        const Axis3D    Front  = EvaluateDot(Face, Direction) < 0.0f ? Face : Face * -1.0f;
        if (EvaluateDot(Normal, Front) < 0.0f) Normal = Normal * -1.0f;
        const uint8_t   Tissue = A.Tissue;

        // Optical response
        float Rough = 0.42f, Clear = 0.0f, Gloss = 1.0f;
        switch (Tissue)
        {
            case static_cast<uint8_t>(BladeTissue):      Rough = 0.30f; Clear = 0.62f; break;
            case static_cast<uint8_t>(StipeTissue):      Rough = 0.34f; Clear = 0.16f; break;
            case static_cast<uint8_t>(BladderTissue):    Rough = 0.17f; Clear = 0.42f; Gloss = 1.7f; break;
            case static_cast<uint8_t>(ReceptacleTissue): Rough = 0.40f; Clear = 0.30f; break;
            case static_cast<uint8_t>(FilamentTissue):   Rough = 0.75f; Clear = 0.50f; Gloss = 0.4f; break;
            case static_cast<uint8_t>(CalcareousTissue): Rough = 0.85f; Clear = 0.12f; Gloss = 0.35f; break;
            case static_cast<uint8_t>(HoldfastTissue):   Rough = 0.62f; Clear = 0.05f; Gloss = 0.6f; break;
            default:                                     Rough = 0.88f; Clear = 0.0f;  Gloss = 0.25f; break;
        }
        const float Unit = 1.0f / Plan.Span;
        if (Tissue == SandTissue)
        {
            const float Fleck = EvaluateLatticeNoise(Place * (900.0f * Unit), 5u);
            const float Patch = EvaluateLatticeNoise(Place * (7.0f * Unit), 6u);
            Pigment = Pigment * (0.88f + 0.30f * Fleck + 0.18f * Patch);
            Normal  = NormalizeAxis(Normal + Axis3D { EvaluateLatticeNoise(Place * (420.0f * Unit), 7u), EvaluateLatticeNoise(Place * (420.0f * Unit), 8u), 0.0f } * 0.22f, Normal);
        }
        else if (Tissue == RockTissue)
        {
            const float Crust = EvaluateRamp(0.12f, 0.36f, EvaluateLatticeNoise(Place * (17.0f * Unit), 9u) + 0.6f * EvaluateLatticeNoise(Place * (52.0f * Unit), 10u));
            const float Turf  = EvaluateRamp(0.05f, 0.35f, EvaluateLatticeNoise(Place * (13.0f * Unit) + Axis3D { 9.1f, 2.0f, 4.0f }, 11u) + 0.45f * EvaluateLatticeNoise(Place * (44.0f * Unit), 12u));
            Pigment = Blend(Pigment, Axis3D { 0.40f, 0.17f, 0.21f }, 0.62f * Crust);                 // Encrusting corallines
            Pigment = Blend(Pigment, Axis3D { 0.13f, 0.14f, 0.045f }, 0.60f * Turf * (1.0f - Crust)); // Turf and silt
            Pigment = Pigment * (0.80f + 0.55f * EvaluateLatticeNoise(Place * (130.0f * Unit), 13u) + 0.35f * EvaluateLatticeNoise(Place * (380.0f * Unit), 14u));
            Normal  = NormalizeAxis(Normal + Axis3D { EvaluateLatticeNoise(Place * (110.0f * Unit), 15u), EvaluateLatticeNoise(Place * (110.0f * Unit), 16u), EvaluateLatticeNoise(Place * (110.0f * Unit), 17u) } * 0.55f, Normal);
        }
        else
        {
            const float Fine = 260.0f * Unit;
            Normal  = NormalizeAxis(Normal + Axis3D { EvaluateLatticeNoise(Place * Fine, 21u), EvaluateLatticeNoise(Place * Fine, 22u), EvaluateLatticeNoise(Place * Fine, 23u) } * (Tissue == static_cast<uint8_t>(BladderTissue) ? 0.03f : 0.14f), Normal);
            Pigment = Pigment * (1.0f + 0.16f * EvaluateLatticeNoise(Place * (180.0f * Unit), 24u));
            if (Grain > 0.01f)
            {
                const float Vein = std::abs(Grain - std::floor(Grain) - 0.5f) * 2.0f;
                Pigment = Pigment * (0.82f + 0.30f * EvaluateRamp(0.15f, 0.75f, Vein));
            }
        }
        Pigment = { std::max(Pigment.X, 0.002f), std::max(Pigment.Y, 0.002f), std::max(Pigment.Z, 0.002f) };

        // Sun with a soft disc
        const Axis3D Shift  { NextUnit(Stream) - 0.5f, NextUnit(Stream) - 0.5f, NextUnit(Stream) - 0.5f };
        const Axis3D Toward = NormalizeAxis(SunDirection + Shift * 0.10f);
        const float  Offset = 2.0e-5f * Plan.Span + 1.0e-6f * Hit.Distance;
        const float  Facing = EvaluateDot(Normal, Toward);
        const float  Web    = EvaluateSunWeb(Place, SunDirection, Plan.Span);
        Strike       Shade  {};
        Axis3D       Sun    {};
        if (Facing > 0.0f || Clear > 0.0f)
        {
            const Axis3D Side = EvaluateDot(Front, Toward) >= 0.0f ? Front : Front * -1.0f;
            Axis3D       Transmitted { 1.0f, 1.0f, 1.0f };
            Axis3D       Start  = Place + Side * Offset;
            // Up to three thin blades tint the light instead of blocking it
            for (int Layer = 0; Layer < 3; ++Layer)
            {
                if (!Intersect(Start, Toward, 12.0f * Plan.Span, false, Shade)) break;
                const Shading& Veil = Shadings[Indices[3u * Shade.Face]];
                if (Veil.Tissue != static_cast<uint8_t>(BladeTissue) || Layer == 2) { Transmitted = {}; break; }
                Transmitted = Modulate(Transmitted, Axis3D { std::pow(Veil.Pigment.X, 0.55f), std::pow(Veil.Pigment.Y, 0.55f), std::pow(Veil.Pigment.Z, 0.55f) } * 0.62f);
                Start  = Start + Toward * (Shade.Distance + 0.0016f * Plan.Span);
            }
            Sun = Modulate(Water.Sunlight, Transmitted) * Web;
        }
        const Axis3D Reflected = Modulate(Pigment, Sun) * (std::max(0.0f, Facing) * (1.0f - 0.45f * Clear));
        const Axis3D Glow      { std::pow(Pigment.X, 0.68f), std::pow(Pigment.Y, 0.68f), std::pow(Pigment.Z, 0.68f) };
        const float  Forward   = 0.55f + 0.75f * std::pow(std::max(0.0f, EvaluateDot(Direction, Toward)), 3.0f);
        const Axis3D Shone     = Modulate(Glow, Sun) * (Clear * 0.95f * (std::max(0.0f, -Facing) + 0.10f) * Forward);

        // Water light from one direction of the upper dome, with one bounce
        const float  Turn    = τ * NextUnit(Stream);
        const float  Radius  = std::sqrt(NextUnit(Stream));
        const Axis3D Tangent = SelectPerpendicular(Normal);
        const Axis3D Other   = EvaluateCross(Normal, Tangent);
        const Axis3D Lobe    = NormalizeAxis(Tangent * (Radius * std::cos(Turn)) + Other * (Radius * std::sin(Turn)) + Normal * std::sqrt(std::max(0.0f, 1.0f - Radius * Radius)), Normal);
        Strike       Bounce  {};
        Axis3D       Dome    {};
        if (Intersect(Place + Front * Offset, Lobe, 2.5f * Plan.Span, false, Bounce))
        {
            const Shading& Other2 = Shadings[Indices[3u * Bounce.Face]];
            const float    Lit    = 0.30f + 0.55f * EvaluateRamp(0.0f, 0.9f, Bounce.Distance * Unit * 2.0f);
            Dome = Modulate(Other2.Pigment, Water.Sunlight * 0.16f + Water.Zenith * 0.6f) * Lit;
        }
        else Dome = Blend(EvaluateWater(Lobe, SunDirection, Water) * 1.25f, Axis3D { 0.42f, 0.42f, 0.38f } * (0.6f + 0.7f * Saturate(Lobe.Z)), 0.45f);
        const Axis3D Ambient = Modulate(Pigment, Dome) * (1.0f + 0.35f * Clear) + Modulate(Glow, Blend(Water.Zenith, Axis3D { 0.6f, 0.6f, 0.5f }, 0.6f)) * (0.16f * Clear);

        // Wet highlight
        const Axis3D Half    = NormalizeAxis(Toward - Direction, Normal);
        const float  Slope   = Rough * Rough;
        const float  Cosine  = std::max(0.0f, EvaluateDot(Normal, Half));
        const float  Under   = Cosine * Cosine * (Slope * Slope - 1.0f) + 1.0f;
        const float  Peak    = Slope * Slope / (π * Under * Under + 1.0e-7f);
        const float  Grazing = std::pow(1.0f - Saturate(-EvaluateDot(Normal, Direction)), 5.0f);
        const float  Mirror  = 0.022f + 0.55f * Grazing * (1.0f - Rough);
        const Axis3D Mirrored = Direction - Normal * (2.0f * EvaluateDot(Direction, Normal));
        const Axis3D Shine   = Sun * (std::min(Peak, 24.0f) * (0.020f + 0.2f * Grazing) * std::max(0.0f, Facing) * Gloss) + EvaluateWater(Mirrored, SunDirection, Water) * (Mirror * Gloss * 1.4f);
        Radiance = Reflected + Shone + Ambient + Shine;

        const Axis3D Through = Attenuate(Water.Extinction, std::max(0.0f, (Hit.Distance - Plan.ClearPath) * Unit));
        Radiance = Modulate(Radiance, Through) + Modulate(EvaluateWater(Direction, SunDirection, Water), Axis3D { 1.0f, 1.0f, 1.0f } - Through);
    }

    // Light shafts: march through the sun web
    const float Farthest = std::min(Found ? Hit.Distance : Limit, 6.0f * Plan.Span);
    constexpr int Steps  = 9;
    float       Shaft    = 0.0f;
    const float Jitter   = NextUnit(Stream);
    for (int Step = 0; Step < Steps; ++Step)
    {
        const float  Along = Farthest * (static_cast<float>(Step) + Jitter) / static_cast<float>(Steps);
        const Axis3D Point = Origin + Direction * Along;
        const float  Web   = EvaluateSunWeb(Point * 0.55f, SunDirection, Plan.Span) - 0.42f;
        Shaft += 1.6f * Web * Web * std::exp(-0.20f * Along / Plan.Span);
    }
    Shaft *= Farthest / (Plan.Span * static_cast<float>(Steps)) * 0.10f * Water.Shafts * (0.35f + std::pow(std::max(0.0f, EvaluateDot(Direction, SunDirection)), 2.0f) + 0.5f * Saturate(Direction.Z + 0.35f));
    return Radiance + (Water.Zenith + Axis3D { 0.04f, 0.04f, 0.03f }) * Shaft;
}

std::vector<uint8_t> WaterPortraitTracer::Trace(const WaterView& View, const WaterPlan& Plan) const
{
    std::vector<uint8_t> Pixels(static_cast<std::size_t>(Plan.Width) * Plan.Height * 3u);
    const Axis3D Outward = NormalizeAxis(View.Outward);
    const Axis3D Lens    = View.Focus + Outward * View.Distance;
    const Axis3D Ahead   = Outward * -1.0f;
    const Axis3D Right   = NormalizeAxis(EvaluateCross(Ahead, SkywardAxis), { 1.0f, 0.0f, 0.0f });
    const Axis3D Up      = EvaluateCross(Right, Ahead);
    const float  Tall    = std::tan(0.5f * View.FieldOfView);
    const float  Wide    = Tall * static_cast<float>(Plan.Width) / static_cast<float>(Plan.Height);
    std::atomic<uint32_t> NextRow { 0u };
    const auto Render = [&]()
    {
        for (uint32_t Row = NextRow++; Row < Plan.Height; Row = NextRow++)
        {
            for (uint32_t Column = 0u; Column < Plan.Width; ++Column)
            {
                uint32_t Stream = (Row * Plan.Width + Column) * 9781u + 0x9E3779B9u;
                (void)NextUnit(Stream);
                Axis3D   Sum    {};
                for (uint32_t Sample = 0u; Sample < Plan.SampleEdge * Plan.SampleEdge; ++Sample)
                {
                    const float  Inner = 1.0f / static_cast<float>(Plan.SampleEdge);
                    const float  X     = (static_cast<float>(Column) + (static_cast<float>(Sample % Plan.SampleEdge) + NextUnit(Stream)) * Inner) / static_cast<float>(Plan.Width) * 2.0f - 1.0f;
                    const float  Y     = 1.0f - (static_cast<float>(Row) + (static_cast<float>(Sample / Plan.SampleEdge) + NextUnit(Stream)) * Inner) / static_cast<float>(Plan.Height) * 2.0f;
                    const Axis3D Aim   = View.Focus + (Right * (X * Wide) + Up * (Y * Tall)) * View.Distance;
                    const float  Turn  = τ * NextUnit(Stream);
                    const float  Off   = View.Aperture * std::sqrt(NextUnit(Stream));
                    const Axis3D Eye   = Lens + Right * (Off * std::cos(Turn)) + Up * (Off * std::sin(Turn));
                    const Axis3D Light = Illuminate(Eye, NormalizeAxis(Aim - Eye), Plan, Stream);
                    Sum = Sum + Axis3D { std::min(Light.X, 6.0f), std::min(Light.Y, 6.0f), std::min(Light.Z, 6.0f) };
                }
                const float  Away   = std::pow((static_cast<float>(Column) / static_cast<float>(Plan.Width) - 0.5f) * 2.0f, 2.0f) + std::pow((static_cast<float>(Row) / static_cast<float>(Plan.Height) - 0.5f) * 2.0f, 2.0f);
                const float  Gain   = Plan.Exposure * (1.0f - 0.17f * Away) / static_cast<float>(Plan.SampleEdge * Plan.SampleEdge);
                uint8_t*     Target = &Pixels[3u * (static_cast<std::size_t>(Row) * Plan.Width + Column)];
                Target[0] = EncodeChannel(ToneCurve(Sum.X * Gain));
                Target[1] = EncodeChannel(ToneCurve(Sum.Y * Gain));
                Target[2] = EncodeChannel(ToneCurve(Sum.Z * Gain));
            }
        }
    };
    std::vector<std::thread> Crew {};
    for (uint32_t Index = 1u; Index < std::max(1u, std::thread::hardware_concurrency()); ++Index) Crew.emplace_back(Render);
    Render();
    for (std::thread& Entry : Crew) Entry.join();
    return Pixels;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       PNG WRITER
//------------------------------------------------------------------------------------------------------------------------

bool WritePortableGraphic(const std::string& Path, uint32_t Width, uint32_t Height, const std::vector<uint8_t>& Pixels)
{
    std::FILE* Target = std::fopen(Path.c_str(), "wb");
    if (Target == nullptr) return false;
    const auto Append32 = [](std::vector<uint8_t>& Bytes, uint32_t Word) { for (int Shift = 24; Shift >= 0; Shift -= 8) Bytes.push_back(static_cast<uint8_t>(Word >> Shift)); };
    const auto Section  = [&](const char* Title, const std::vector<uint8_t>& Payload)
    {
        std::vector<uint8_t> Bytes {};
        Append32(Bytes, static_cast<uint32_t>(Payload.size()));
        Bytes.insert(Bytes.end(), Title, Title + 4);
        Bytes.insert(Bytes.end(), Payload.begin(), Payload.end());
        uint32_t Check = 0xFFFFFFFFu;
        for (std::size_t Index = 4u; Index < Bytes.size(); ++Index)
        {
            Check ^= Bytes[Index];
            for (int Bit = 0; Bit < 8; ++Bit) Check = (Check >> 1u) ^ (0xEDB88320u & (0u - (Check & 1u)));
        }
        Append32(Bytes, ~Check);
        (void)std::fwrite(Bytes.data(), 1u, Bytes.size(), Target);
    };
    const uint8_t Signature[8] { 0x89u, 'P', 'N', 'G', '\r', '\n', 0x1Au, '\n' };
    (void)std::fwrite(Signature, 1u, 8u, Target);
    std::vector<uint8_t> Header {};
    Append32(Header, Width); Append32(Header, Height);
    for (const uint8_t Entry : { 8u, 2u, 0u, 0u, 0u }) Header.push_back(Entry);
    Section("IHDR", Header);

    std::vector<uint8_t> Rows {};
    for (uint32_t Row = 0u; Row < Height; ++Row)
    {
        Rows.push_back(0u);
        Rows.insert(Rows.end(), Pixels.begin() + static_cast<std::ptrdiff_t>(Row) * Width * 3, Pixels.begin() + static_cast<std::ptrdiff_t>(Row + 1u) * Width * 3);
    }
    std::vector<uint8_t> Stream { 0x78u, 0x01u };
    uint32_t First = 1u, Second = 0u;
    for (std::size_t Start = 0u; Start < Rows.size(); Start += 65535u)
    {
        const std::size_t Count = std::min<std::size_t>(65535u, Rows.size() - Start);
        Stream.push_back(Start + Count == Rows.size() ? 1u : 0u);
        for (const std::size_t Word : { Count, Count ^ 0xFFFFu }) { Stream.push_back(static_cast<uint8_t>(Word)); Stream.push_back(static_cast<uint8_t>(Word >> 8u)); }
        for (std::size_t Index = Start; Index < Start + Count; ++Index) { First = (First + Rows[Index]) % 65521u; Second = (Second + First) % 65521u; Stream.push_back(Rows[Index]); }
    }
    Append32(Stream, (Second << 16u) | First);
    Section("IDAT", Stream);
    Section("IEND", {});
    return std::fclose(Target) == 0;
}

} // namespace Frontier::Exhibits
