/*============================================================================================================================================
                                                          THALLUSGROWTH.CPP
============================================================================================================================================*/
// 🧩 Ring placement, opening rows, strap division, perforation and the recursion over organ plans

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/ThallusGrowth.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr float FlatRatio = 0.35f; // [-] - Below this depth over width a section is treated as a blade

struct Bud
{
    float    Along   = 0.5f; // [0-1] - Wanted position
    float    Azimuth = 0.0f; // [rad] - From the right margin toward the upper side
    float    Radius  = 0.0f; // [m]   - Half height of the opening
    uint32_t Tier    = 0u;   // [idx] - Buds of one tier share their rows
    uint32_t Array   = 0u;   // [idx] - Array that supplies the organ
    float    Share   = 0.0f; // [0-1] - Position inside the array
};

struct OpeningTier
{
    float    Centre = 0.0f; // [0-1]
    float    Half   = 0.0f; // [0-1]
    uint32_t Tier   = 0u;   // [idx]
    uint32_t Row    = 0u;   // [idx] - Row below the opening
};

struct GrownAxis
{
    Lattice               Skin       {};
    std::vector<Carriage> Path       {}; // [m]   - One per ring
    std::vector<float>    Alongs     {}; // [0-1] - One per ring
    std::vector<float>    HalfWidths {}; // [m]   - One per ring
    std::vector<Port>     Ports      {}; // [-]   - One per bud; an empty loop could not be opened
    std::vector<uint32_t> PortRows   {}; // [idx] - Row below every opening
    float                 Length     = 0.0f; // [m]
    bool                  Flat       = false;
};

struct Strap
{
    Rim      Loop      {};
    Carriage Seat      {};
    float    Offset    = 0.0f; // [-] - Centre of the strap across the blade
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// 📝 4n + 2 columns put a vertex on the upper and lower midline and a face on both margins; Divide relies on it
[[nodiscard]] uint32_t ResolveColumns(uint32_t Columns, float Detail) noexcept
{
    const float Wanted = static_cast<float>(Columns) * (0.45f + 0.55f * Detail);
    const int   Steps  = std::max(1, static_cast<int>(std::lround((Wanted - 2.0f) / 4.0f)));
    return static_cast<uint32_t>(4 * Steps + 2);
}

[[nodiscard]] float QueryAzimuth(uint32_t Column, uint32_t Columns) noexcept { return (static_cast<float>(Column) - 0.5f) * τ / static_cast<float>(Columns); }

// Place openings one above the other: a tier never shares a row with its neighbour.
void ArrangeTiers(std::vector<OpeningTier>& Tiers)
{
    std::sort(Tiers.begin(), Tiers.end(), [](const OpeningTier& First, const OpeningTier& Second) { return First.Centre < Second.Centre; });
    float Required = 0.0f;
    for (const OpeningTier& Entry : Tiers) Required += 2.0f * Entry.Half * 1.25f;
    const float Squeeze = Required > 0.86f ? 0.86f / Required : 1.0f;
    for (OpeningTier& Entry : Tiers) Entry.Half *= Squeeze;

    float Occupied = 0.012f;
    for (OpeningTier& Entry : Tiers)
    {
        Entry.Centre = std::max(Entry.Centre, Occupied + Entry.Half);
        Occupied     = Entry.Centre + Entry.Half * 1.25f;
    }
    float Ceiling = 0.985f;
    for (std::size_t Index = Tiers.size(); Index-- > 0u;)
    {
        OpeningTier& Entry = Tiers[Index];
        Entry.Centre       = std::min(Entry.Centre, Ceiling - Entry.Half);
        Ceiling            = Entry.Centre - Entry.Half * 1.25f;
    }
}

[[nodiscard]] std::vector<float> ArrangeRows(std::vector<OpeningTier>& Tiers, uint32_t RowCount)
{
    std::vector<float> Alongs {};
    for (uint32_t Row = 0u; Row < RowCount; ++Row)
    {
        const float Along = static_cast<float>(Row) / static_cast<float>(RowCount - 1u);
        bool        Free  = true;
        const float Room  = 0.30f / static_cast<float>(RowCount);
        for (const OpeningTier& Entry : Tiers) Free = Free && std::abs(Along - Entry.Centre) > Entry.Half + std::min(Room, Entry.Half * 0.5f);
        if (Free || Row == 0u || Row + 1u == RowCount) Alongs.push_back(Along);
    }
    for (const OpeningTier& Entry : Tiers)
    {
        Alongs.push_back(Entry.Centre - Entry.Half);
        Alongs.push_back(Entry.Centre + Entry.Half);
    }
    std::sort(Alongs.begin(), Alongs.end());
    for (OpeningTier& Entry : Tiers)
    {
        Entry.Row = static_cast<uint32_t>(std::lower_bound(Alongs.begin(), Alongs.end(), Entry.Centre - Entry.Half - 1.0e-7f) - Alongs.begin());
    }
    return Alongs;
}

[[nodiscard]] Axis3D EvaluatePigment(const AxisShape& Shape, const MarineSettings& Settings, Axis3D Position, float Along, float Across, float Tone, uint32_t Seed) noexcept
{
    const float Gradient = Blend(Shape.PigmentFrom, Shape.PigmentUntil, Along);
    Axis3D      Pigment  = Gradient < 0.5f ? Blend(Shape.FootPigment, Shape.MiddlePigment, EvaluateRamp(0.0f, 0.5f, Gradient)) : Blend(Shape.MiddlePigment, Shape.TipPigment, EvaluateRamp(0.5f, 1.0f, Gradient));
    const float Outer    = std::abs(Across);
    if (Shape.MarginShare > 0.0f) Pigment = Blend(Pigment, Shape.MarginPigment, Shape.MarginShare * Outer * Outer * Outer * Outer);
    if (Shape.RibShare > 0.0f)    Pigment = Blend(Pigment, Shape.RibPigment, Shape.RibShare * std::exp(-(Across * Across) / (Shape.MidribShare * Shape.MidribShare * 2.0f)));
    if (Shape.MottleShare > 0.0f)
    {
        const float Patch = EvaluateLatticeNoise(Position * (1.0f / Shape.MottleSize), Seed + 11u) + 0.5f * EvaluateLatticeNoise(Position * (2.3f / Shape.MottleSize), Seed + 12u);
        Pigment           = Blend(Pigment, Shape.MottlePigment, Shape.MottleShare * EvaluateRamp(-0.05f, 0.45f, Patch));
    }
    if (Shape.BandShare > 0.0f)
    {
        const float Turn = 0.5f + 0.5f * std::cos(τ * Along * Shape.BandCount);
        Pigment          = Blend(Pigment, Shape.BandPigment, Shape.BandShare * Turn * Turn * Turn);
    }
    const float Grade = 1.0f + Tone + Shape.Variation * (EvaluateLatticeNoise(Position * 9.0f, Seed + 3u) + 0.6f * EvaluateLatticeNoise(Position * 41.0f, Seed + 4u));
    Pigment           = Pigment * std::max(0.35f, Grade);
    if (Settings.Wear > 0.0f && Shape.Tissue == BladeTissue)
    {
        // Bleached patches start at the oldest tissue, which in blades is the tip
        const float Patch  = EvaluateLatticeNoise(Position * 14.0f, Seed + 21u) + 0.6f * EvaluateLatticeNoise(Position * 47.0f, Seed + 22u);
        const float Bleach = Settings.Wear * EvaluateRamp(0.15f, 0.75f, Patch + 0.55f * Gradient + 0.25f * Outer - 0.35f);
        Pigment            = Blend(Pigment, Axis3D { 0.36f, 0.29f, 0.15f }, 0.75f * Bleach);
    }
    return { Saturate(Pigment.X), Saturate(Pigment.Y), Saturate(Pigment.Z) };
}

// Pair the window above with its mirror image below and join both rims through the blade.
void Perforate(ContiguousSurface& Skin, GrownAxis& Axis, uint32_t Count, GrowthRandom Random)
{
    const uint32_t Columns = Axis.Skin.Columns;
    const uint32_t Upper   = Columns / 2u; // [idx] - Last column of the upper side
    if (Upper < 5u || Axis.Skin.Rows < 8u) return;
    for (uint32_t Attempt = 0u; Attempt < Count; ++Attempt)
    {
        const float    Along  = Random.NextBetween(0.08f, 0.92f);
        const uint32_t Row    = std::min(Axis.Skin.Rows - 4u, static_cast<uint32_t>(Along * static_cast<float>(Axis.Skin.Rows - 1u)));
        const uint32_t Extent = 2u; // [cnt] - Eight corners are the fewest that read as a round hole
        const float    Opened = Random.NextBetween(0.55f, 1.02f); // [-]   - Hole over the free window
        const uint32_t Column = 2u + static_cast<uint32_t>(Random.NextUnit() * static_cast<float>(Upper - 2u - Extent));
        const uint32_t Middle = Upper / 2u + 1u;
        if (Column <= Middle && Column + Extent >= Middle) continue; // 📝 The midrib stays whole
        const int32_t  Mirror = 1 - static_cast<int32_t>(Column) - static_cast<int32_t>(Extent);
        // Keep one closed cell around every window
        if (!Skin.QueryVacant(Axis.Skin, Row - 1u, Extent + 2u, static_cast<int32_t>(Column) - 1, Extent + 2u)) continue;
        if (!Skin.QueryVacant(Axis.Skin, Row, Extent, Mirror, Extent)) continue;
        const Port Above = Skin.Open(Axis.Skin, Row, Extent, static_cast<int32_t>(Column), Extent);
        const Port Below = Skin.Open(Axis.Skin, Row, Extent, Mirror, Extent);
        if (Above.Loop.empty() || Below.Loop.empty()) continue;
        Rim Matched(Above.Loop.size());
        for (std::size_t Corner = 0u; Corner < Above.Loop.size(); ++Corner)
        {
            const uint32_t Offset     = Above.Loop[Corner] - Axis.Skin.First;
            const uint32_t MirrorTurn = (1u + Columns - Offset % Columns) % Columns;
            Matched[Corner]           = Axis.Skin.First + Offset / Columns * Columns + MirrorTurn;
        }
        // Move the corners of both rims onto a circle; the nearest corner sets its size, so the cells around it stay open
        float Nearest = 1.0e30f;
        for (const uint32_t Corner : Above.Loop) Nearest = std::min(Nearest, EvaluateLength(Skin.Vertices[Corner].Position - Above.Seat.Position));
        for (std::size_t Corner = 0u; Corner < Above.Loop.size(); ++Corner)
        {
            Axis3D&      Upside   = Skin.Vertices[Above.Loop[Corner]].Position;
            Axis3D&      Downside = Skin.Vertices[Matched[Corner]].Position;
            const Axis3D Spoke    = Upside - Above.Seat.Position;
            const Axis3D Shift    = Spoke * (Opened * 1.12f * Nearest / std::max(1.0e-7f, EvaluateLength(Spoke)) - 1.0f);
            Upside   = Upside + Shift;
            Downside = Downside + Shift;
        }
        Skin.Weld(Above.Loop, Matched);
    }
}

[[nodiscard]] GrownAxis GrowAxis(MarineSpecimen& Specimen, std::span<const uint32_t> Foot, const Carriage& Start, const AxisShape& Shape, float Scale, float ReachStart, std::span<const Bud> Buds, const MarineSettings& Settings, GrowthRandom Random)
{
    ContiguousSurface& Skin  = Specimen.Skin;
    GrownAxis          Axis  {};
    const float        Girth = std::pow(std::max(Scale, 0.02f), 0.72f);
    const uint32_t     Seed  = Random.NextBits();
    Axis.Length              = std::max(1.0e-4f, Shape.Length * Scale * (1.0f + Shape.LengthSpread * Random.NextSigned()));
    Axis.Flat                = Shape.HalfDepth < FlatRatio * Shape.HalfWidth;
    const float Tone         = 0.10f * Random.NextSigned();
    const float RufflePhase  = Random.NextUnit() * τ;
    const float RuffleShift  = Random.NextUnit() * τ;

    // Openings and rings
    std::vector<OpeningTier> Tiers {};
    for (const Bud& Entry : Buds)
    {
        const auto Found = std::find_if(Tiers.begin(), Tiers.end(), [&](const OpeningTier& Tier) { return Tier.Tier == Entry.Tier; });
        if (Found == Tiers.end()) Tiers.push_back({ Entry.Along, Entry.Radius / Axis.Length, Entry.Tier, 0u });
        else                      Found->Half = std::max(Found->Half, Entry.Radius / Axis.Length);
    }
    ArrangeTiers(Tiers);
    Axis.Alongs              = ArrangeRows(Tiers, Skin.Refine(static_cast<float>(Shape.Rows), 4u));
    const uint32_t Rows      = static_cast<uint32_t>(Axis.Alongs.size());
    const uint32_t Columns   = ResolveColumns(Shape.Columns, Skin.Fineness);

    // Course
    Carriage     Travel  = Start;
    const float  Lead    = Foot.empty() ? 0.0f : std::min(0.02f * Axis.Length, 0.5f * std::min(Shape.HalfWidth, Shape.HalfDepth) * Girth);
    Travel.Position      = Travel.Position + Travel.Heading * Lead;
    const Axis3D Desired = NormalizeAxis(Axis3D { Shape.Compliance * Settings.Current * 2.2f, 0.0f, Shape.Buoyancy }, SkywardAxis);
    Axis.Path.reserve(Rows);
    Axis.HalfWidths.reserve(Rows);
    for (uint32_t Row = 0u; Row < Rows; ++Row)
    {
        const float Along = Axis.Alongs[Row];
        const float Step  = Row == 0u ? 0.0f : Along - Axis.Alongs[Row - 1u];
        if (Step > 0.0f)
        {
            Axis3D Side    = Travel.QuerySide();
            const float Sway  = Shape.Wander * Shape.WanderCount * Step * 2.0f;
            const float First  = EvaluateLatticeNoise({ Along * Shape.WanderCount, 0.37f, 0.71f }, Seed + 31u);
            const float Second = EvaluateLatticeNoise({ 0.53f, Along * Shape.WanderCount, 0.19f }, Seed + 32u);
            Travel.Heading = RotateAround(Travel.Heading, Side, Shape.Bend * Step + Sway * First);
            Travel.Heading = RotateAround(Travel.Heading, Travel.Facing, Sway * Second);
            if (Shape.Steering > 0.0f) Travel.Heading = SteerToward(Travel.Heading, Desired, Shape.Steering * Step);
            const float Clearance = Shape.HalfDepth * Girth * EvaluateKnots(Shape.DepthCurve, Along) * 0.8f;
            if (Shape.Prostrate && Travel.Position.Z <= Clearance * 1.6f && Travel.Heading.Z < 0.0f) Travel.Heading.Z *= 0.1f;
            Travel.Heading  = NormalizeAxis(Travel.Heading, SkywardAxis);
            Travel.Facing   = NormalizeAxis(RejectFrom(Travel.Facing, Travel.Heading), SelectPerpendicular(Travel.Heading));
            Travel.Facing   = RotateAround(Travel.Facing, Travel.Heading, Shape.Twist * Step);
            Travel.Position = Travel.Position + Travel.Heading * (Step * Axis.Length);
            if (Shape.Prostrate) Travel.Position.Z = std::max(Travel.Position.Z, Clearance);
        }
        Axis.Path.push_back(Travel);
        Axis.HalfWidths.push_back(Shape.HalfWidth * Girth * EvaluateKnots(Shape.WidthCurve, Along));
    }

    // Rings
    const float FirstAzimuth = QueryAzimuth(1u, Columns);
    const auto  Place        = [&](uint32_t Row, uint32_t Column) -> SkinVertex
    {
        const float     Along   = Axis.Alongs[Row];
        const Carriage& Station = Axis.Path[Row];
        const Axis3D    Side    = Station.QuerySide();
        const float     Walked  = Along * Axis.Length;
        const float     θ       = QueryAzimuth(Column, Columns);
        float           Width   = Axis.HalfWidths[Row];
        float           Depth   = Shape.HalfDepth * Girth * EvaluateKnots(Shape.DepthCurve, Along);
        float           Across  = std::cos(θ);
        float           Through = std::sin(θ);
        if (Axis.Flat)
        {
            // Even spacing across the blade; the margin is a narrow face of its own
            const float Folded = std::abs(std::remainder(θ, τ));
            Across  = (1.0f - Folded / (0.5f * π)) / (1.0f - FirstAzimuth / (0.5f * π));
            Through = std::copysign(std::max(0.30f, std::sqrt(std::max(0.0f, 1.0f - Across * Across))), Through);
        }
        const float Outer   = std::abs(Across);
        const float Margin  = Across >= 0.0f ? 0.0f : 1.7f;
        const float Settled = EvaluateRamp(0.0f, 0.12f, Along);

        if (Shape.Articulation > 0.0f)
        {
            const float Turn    = Along * Shape.SegmentCount;
            const float Centred = std::abs(2.0f * (Turn - std::floor(Turn)) - 1.0f);
            const float Joint   = 1.0f - Shape.Articulation * std::pow(Centred, Shape.SegmentPower);
            Width *= Joint;
            Depth *= Axis.Flat ? 1.0f - 0.5f * (1.0f - Joint) : Joint;
        }
        if (Shape.Lobing > 0.0f)
        {
            const float Turn  = Along * Shape.LobeCount + Margin * 0.3f + 0.25f * EvaluateLatticeNoise({ Along * 5.0f, Margin, 0.3f }, Seed + 5u);
            const float Saw   = Turn - std::floor(Turn);
            const float Wave  = Blend(0.5f + 0.5f * std::sin(τ * Turn), Saw, Shape.LobePoint);
            Width *= 1.0f - Shape.Lobing * Wave * Settled * EvaluateRamp(0.25f, 1.0f, Outer);
        }
        if (Settings.Wear > 0.0f && Axis.Flat)
        {
            const float Bite = EvaluateLatticeNoise({ Along * Axis.Length * 26.0f, Margin * 3.0f, 0.9f }, Seed + 6u);
            Width *= 1.0f - Settings.Wear * 0.75f * EvaluateRamp(0.30f, 0.95f, Along) * EvaluateRamp(0.05f, 0.55f, Bite);
        }

        const float Offset = Across * Width;
        float       Lift   = 0.0f; // [m] - Along the upper side
        float       Ahead  = 0.0f; // [m] - Along the heading
        float       Beside = Offset;
        if (Shape.Channel != 0.0f)
        {
            const float Turn = Across * Shape.Channel;
            Beside = Width * std::sin(Turn) / Shape.Channel;
            Lift  += Width * (1.0f - std::cos(Turn)) / Shape.Channel;
        }
        if (Shape.Ruffle > 0.0f)
        {
            const float Falloff = std::pow(Outer, Shape.RuffleReach) * Settled;
            const float Drift   = 0.9f * EvaluateLatticeNoise({ Along * Shape.RuffleCount * 0.45f, Margin, 0.1f }, Seed + 7u);
            const float Phase   = τ * (Along * Shape.RuffleCount + Drift) + RufflePhase + (Across >= 0.0f ? 0.0f : RuffleShift);
            const float Height  = Shape.Ruffle * Width * Falloff * (0.8f + 0.5f * EvaluateLatticeNoise({ Along * 4.0f, Margin, 0.6f }, Seed + 8u));
            Lift  += Height * (std::sin(Phase) + 0.28f * std::sin(2.3f * Phase + 1.1f));
            Ahead += Height * 0.30f * std::cos(Phase);
        }
        if (Shape.Bullation > 0.0f)
        {
            const float Blister = EvaluateLatticeNoise({ Offset / Shape.BullationSize, Walked / (Shape.BullationSize * 1.3f), 0.5f }, Seed + 9u);
            Lift += Shape.Bullation * (0.35f - std::abs(Blister)) * 2.0f * (1.0f - Outer * Outer * 0.7f) * Settled;
        }
        if (Shape.Midrib > 0.0f) Depth += Shape.Midrib * Girth * std::exp(-(Across * Across) / (Shape.MidribShare * Shape.MidribShare)) * (1.0f - 0.7f * Along);
        if (Shape.VesiclePairs > 0u)
        {
            for (uint32_t Pair = 0u; Pair < Shape.VesiclePairs; ++Pair)
            {
                const float Centre = (static_cast<float>(Pair) + 0.6f) / static_cast<float>(Shape.VesiclePairs);
                const float Ahead2 = (Along - Centre) * Axis.Length / (Shape.VesicleRadius * 1.25f);
                const float Aside  = (Outer - 0.46f) * Width / Shape.VesicleRadius;
                const float Inside = 1.0f - Ahead2 * Ahead2 - Aside * Aside;
                if (Inside > 0.0f) Depth += Shape.VesicleRadius * 0.95f * std::sqrt(Inside);
            }
        }

        SkinVertex Entry {};
        Entry.Position = Station.Position + Side * Beside + Station.Facing * (Lift + Through * Depth) + Station.Heading * Ahead;
        if (Shape.Fan > 0.0f)
        {
            // Rows are arcs around the foot; the margin of the fan is lobed instead of its sides
            const float Turn   = Across * Shape.Fan * EvaluateKnots(Shape.WidthCurve, Along);
            const float Neck   = 0.12f * Shape.HalfWidth * Girth; // [m] - The fan starts as a narrow neck, never as a point
            const float Round  = 1.0f - 0.30f * std::pow(std::abs(Across), 5.0f); // [-]   - Rounded shoulders instead of corners
            const float Radius = Neck + Walked * Round * (1.0f + 0.16f * Along * EvaluateLatticeNoise({ Across * 2.6f, 0.2f, 0.8f }, Seed + 13u));
            const float Billow = Shape.Ruffle * Walked * Along * std::sin(τ * Shape.RuffleCount * 0.5f * Across + RufflePhase + 1.4f * EvaluateLatticeNoise({ Across * 3.0f, Along * 2.0f, 0.4f }, Seed + 14u));
            const float Roll   = Shape.Channel * Walked * Across * Across;
            Entry.Position     = Station.Position + Side * (Radius * std::sin(Turn)) + Station.Heading * (Radius * std::cos(Turn) - Neck - Walked) + Station.Facing * (Billow + Roll + Through * Depth);
        }
        if (Shape.Rays > 0u) Entry.Position = Entry.Position + Station.Heading * (Shape.RayDepth * Girth * std::cos(θ * static_cast<float>(Shape.Rays)) * EvaluateRamp(0.3f, 1.0f, Width / std::max(1.0e-6f, Shape.HalfWidth * Girth)));
        if (Shape.Relief > 0.0f)
        {
            const Axis3D Outward = NormalizeAxis(Side * (Across * Depth) + Station.Facing * (Through * Width), Station.Facing);
            const float  Wart    = EvaluateLatticeNoise(Entry.Position * (1.0f / Shape.ReliefSize), Seed + 15u) + 0.45f * EvaluateLatticeNoise(Entry.Position * (2.4f / Shape.ReliefSize), Seed + 16u);
            Entry.Position       = Entry.Position + Outward * (Shape.Relief * Girth * Wart * Settled);
        }
        Entry.Pigment = EvaluatePigment(Shape, Settings, Entry.Position, Along, Across, Tone, Seed);
        Entry.Tissue  = Shape.Tissue;
        Entry.Grain   = Shape.Veins > 0.0f ? (0.5f + 0.5f * Across) * Shape.Veins + 1.0f : 0.0f;
        Specimen.Reaches.push_back(Shape.Tissue == HoldfastTissue ? 0.0f : ReachStart + Walked);
        return Entry;
    };
    Axis.Skin = Skin.Extend(Foot, Rows, Columns, Place);
    if (Axis.Flat)
    {
        const uint32_t Upper = Columns / 2u;
        for (uint32_t Row = 0u; Row < Rows; ++Row)
        {
            for (const auto& [Margin, Inner] : { std::pair { 1u, 2u }, std::pair { Upper, Upper - 1u }, std::pair { 0u, Columns - 1u }, std::pair { Upper + 1u, Upper + 2u } })
            {
                Specimen.Margins.push_back({ Axis.Skin.Locate(Row, Margin), Axis.Skin.Locate(Row, Inner) });
            }
        }
    }

    // Openings
    Axis.Ports.resize(Buds.size());
    Axis.PortRows.resize(Buds.size());
    for (std::size_t Index = 0u; Index < Buds.size(); ++Index)
    {
        const auto    Tier   = std::find_if(Tiers.begin(), Tiers.end(), [&](const OpeningTier& Entry) { return Entry.Tier == Buds[Index].Tier; });
        const int32_t Wanted = static_cast<int32_t>(std::lround(Buds[Index].Azimuth * static_cast<float>(Columns) / τ));
        Axis.PortRows[Index] = Tier->Row;
        for (const int32_t Shift : { 0, 1, -1, 2, -2 })
        {
            if (!Skin.QueryVacant(Axis.Skin, Tier->Row, 1u, Wanted + Shift, 1u)) continue;
            Axis.Ports[Index] = Skin.Open(Axis.Skin, Tier->Row, 1u, Wanted + Shift, 1u, Axis.Path[Tier->Row].Heading);
            break;
        }
    }
    if (Shape.Perforations > 0u && Axis.Flat) Perforate(Skin, Axis, Shape.Perforations, Random.Derive(77u));
    if (Foot.empty())
    {
        SkinVertex Underside = Skin.Vertices[Axis.Skin.First];
        Underside.Position   = Axis.Path.front().Position - Axis.Path.front().Heading * (0.25f * std::min(Axis.HalfWidths.front(), Shape.HalfDepth));
        Skin.SealFan(Skin.Footing(Axis.Skin), Underside);
        Specimen.Reaches.resize(Skin.Vertices.size(), 0.0f);
    }
    Skin.Enclose(Axis.Skin);
    return Axis;
}

// Split the last ring into straps. Neighbours share the two cut vertices and one crotch vertex between them.
[[nodiscard]] std::vector<Strap> Divide(MarineSpecimen& Specimen, const GrownAxis& Axis, uint32_t StrapCount)
{
    ContiguousSurface& Skin    = Specimen.Skin;
    const uint32_t     Columns = Axis.Skin.Columns;
    const uint32_t     Upper   = Columns / 2u;
    const uint32_t     Count   = std::min(StrapCount, Upper - 1u);
    const Rim          Ring    = Skin.Summit(Axis.Skin);
    const Carriage&    Tip     = Axis.Path.back();
    const float        Width   = Axis.HalfWidths.back();

    std::vector<uint32_t> Cuts     {}; // [idx] - Upper column of every cut
    std::vector<uint32_t> Crotches {}; // [idx] - Shared vertex of every cut
    for (uint32_t Index = 1u; Index < Count; ++Index)
    {
        const float    Wanted = 1.0f + static_cast<float>(Index) * static_cast<float>(Upper - 1u) / static_cast<float>(Count);
        const uint32_t Lowest = Cuts.empty() ? 2u : Cuts.back() + 1u;
        const uint32_t Cut    = std::clamp(static_cast<uint32_t>(std::lround(Wanted)), Lowest, Upper - (Count - Index));
        SkinVertex     Entry  = Skin.Vertices[Ring[Cut]];
        Entry.Position        = Blend(Entry.Position, Skin.Vertices[Ring[(Columns + 1u - Cut) % Columns]].Position, 0.5f) + Tip.Heading * (0.10f * Width);
        Cuts.push_back(Cut);
        Crotches.push_back(Skin.Append(Entry));
        Specimen.Reaches.push_back(Specimen.Reaches[Ring[Cut]]);
    }

    std::vector<Strap> Straps(Count);
    for (uint32_t Index = 0u; Index < Count; ++Index)
    {
        Strap&     Entry = Straps[Index];
        const bool First = Index == 0u;
        const bool Final = Index + 1u == Count;
        const uint32_t Lower = First ? 0u : Cuts[Index - 1u];
        const uint32_t Next  = Final ? 0u : Cuts[Index];
        if (First)
        {
            for (uint32_t Column = Columns + 1u - Next; Column <= Columns + Next; ++Column) Entry.Loop.push_back(Ring[Column % Columns]);
            Entry.Loop.push_back(Crotches[0]);
        }
        else if (Final)
        {
            for (uint32_t Column = Lower; Column <= Columns + 1u - Lower; ++Column) Entry.Loop.push_back(Ring[Column]);
            Entry.Loop.push_back(Crotches[Index - 1u]);
        }
        else
        {
            for (uint32_t Column = Lower; Column <= Next; ++Column) Entry.Loop.push_back(Ring[Column]);
            Entry.Loop.push_back(Crotches[Index]);
            for (uint32_t Column = Columns + 1u - Next; Column <= Columns + 1u - Lower; ++Column) Entry.Loop.push_back(Ring[Column]);
            Entry.Loop.push_back(Crotches[Index - 1u]);
        }
        Axis3D Centre {};
        for (const uint32_t Corner : Entry.Loop) Centre = Centre + Skin.Vertices[Corner].Position * (1.0f / static_cast<float>(Entry.Loop.size()));
        Entry.Seat          = Tip;
        Entry.Seat.Position = Centre;
        Entry.Offset        = Saturate(0.5f + 0.5f * EvaluateDot(Centre - Tip.Position, Tip.QuerySide()) / std::max(Width, 1.0e-6f)) * 2.0f - 1.0f;
        if (Count == 2u) Entry.Offset = First ? 1.0f : -1.0f;
    }
    return Straps;
}

void SealSummit(MarineSpecimen& Specimen, const GrownAxis& Axis, float TipRise)
{
    ContiguousSurface& Skin  = Specimen.Skin;
    const Rim          Ring  = Skin.Summit(Axis.Skin);
    const float        Reach = Specimen.Reaches[Ring[0]];
    if (Axis.Flat) Skin.SealFlat(Ring);
    else
    {
        SkinVertex Tip = Skin.Vertices[Ring[0]];
        Tip.Position   = Axis.Path.back().Position + Axis.Path.back().Heading * (TipRise * Axis.HalfWidths.back());
        Skin.SealFan(Ring, Tip);
    }
    Specimen.Reaches.resize(Skin.Vertices.size(), Reach);
}

[[nodiscard]] std::vector<Bud> ArrangeBuds(const OrganPlan& Plan, float Scale, const MarineSettings& Settings, GrowthRandom& Random)
{
    std::vector<Bud> Buds {};
    uint32_t         Tier    = 0u;
    const float      Girth   = std::pow(std::max(Scale, 0.02f), 0.72f);
    const uint32_t   Columns = ResolveColumns(Plan.Shape.Columns, Settings.Detail);
    for (uint32_t ArrayIndex = 0u; ArrayIndex < Plan.Arrays.size(); ++ArrayIndex)
    {
        const OrganArray& Array   = Plan.Arrays[ArrayIndex];
        if (!Array.Organ) continue;
        const float       Turn    = Random.NextUnit() * τ;
        const uint32_t    PerTier = Array.Order == ArrayOrder::Whorled ? Array.WhorlSize : (Array.Order == ArrayOrder::Opposite ? 2u : 1u);
        for (uint32_t Index = 0u; Index < Array.Count; ++Index, ++Tier)
        {
            const float Share = Array.Count > 1u ? static_cast<float>(Index) / static_cast<float>(Array.Count - 1u) : 0.5f;
            const float Along = Blend(Array.From, Array.Until, 1.0f - std::pow(1.0f - Share, Array.Crowding));
            const float Cell  = τ * Plan.Shape.HalfWidth * Girth * EvaluateKnots(Plan.Shape.WidthCurve, Along) / static_cast<float>(Columns);
            const AxisShape& Organ  = Array.Organ->Shape;
            const float      Seat   = std::min(Organ.HalfWidth * EvaluateKnots(Organ.WidthCurve, 0.0f), Organ.HalfDepth * EvaluateKnots(Organ.DepthCurve, 0.0f) * 3.0f);
            for (uint32_t Place = 0u; Place < PerTier; ++Place)
            {
                if (Random.NextChance(Array.SkipChance)) continue;
                Bud Entry {};
                Entry.Along  = Along;
                Entry.Tier   = Tier;
                Entry.Array  = ArrayIndex;
                Entry.Share  = Share;
                Entry.Radius = std::clamp(Seat * Girth, 0.28f * Cell, 1.6f * Cell);
                switch (Array.Order)
                {
                    case ArrayOrder::Spiral:     Entry.Azimuth = Turn + static_cast<float>(Index) * GoldenDivergence; break;
                    case ArrayOrder::Distichous: Entry.Azimuth = (Index & 1u) != 0u ? π : 0.0f; break;
                    case ArrayOrder::Opposite:   Entry.Azimuth = Place == 0u ? 0.0f : π; break;
                    case ArrayOrder::Whorled:    Entry.Azimuth = Turn + (static_cast<float>(Place) + 0.5f * static_cast<float>(Index & 1u)) * τ / static_cast<float>(PerTier); break;
                    case ArrayOrder::Dorsal:     Entry.Azimuth = 0.5f * π; break;
                    case ArrayOrder::Ventral:    Entry.Azimuth = -0.5f * π; break;
                    case ArrayOrder::Secund:     Entry.Azimuth = 0.0f; break;
                }
                Buds.push_back(Entry);
            }
        }
    }
    return Buds;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

float EvaluateKnots(const KnotCurve& Curve, float Along) noexcept
{
    const std::size_t Count = Curve.size();
    if (Count == 0u) return 1.0f;
    if (Along <= Curve.front().Along || Count == 1u) return Curve.front().Measure;
    if (Along >= Curve.back().Along) return Curve.back().Measure;
    std::size_t Index = 0u;
    while (Index + 2u < Count && Along > Curve[Index + 1u].Along) ++Index;
    const auto Slope   = [&](std::size_t From) { return (Curve[From + 1u].Measure - Curve[From].Measure) / std::max(1.0e-6f, Curve[From + 1u].Along - Curve[From].Along); };
    const auto Tangent = [&](std::size_t At)
    {
        if (At == 0u) return Slope(0u);
        if (At + 1u == Count) return Slope(Count - 2u);
        const float Before = Slope(At - 1u);
        const float After  = Slope(At);
        return Before * After <= 0.0f ? 0.0f : 2.0f * Before * After / (Before + After);
    };
    const float Span   = std::max(1.0e-6f, Curve[Index + 1u].Along - Curve[Index].Along);
    const float T      = (Along - Curve[Index].Along) / Span;
    const float Square = T * T;
    const float Cube   = Square * T;
    return (2.0f * Cube - 3.0f * Square + 1.0f) * Curve[Index].Measure + (Cube - 2.0f * Square + T) * Span * Tangent(Index)
         + (3.0f * Square - 2.0f * Cube) * Curve[Index + 1u].Measure + (Cube - Square) * Span * Tangent(Index + 1u);
}

void GrowOrgan(MarineSpecimen& Specimen, std::span<const uint32_t> Foot, const Carriage& Start, const OrganPlan& Plan, float Scale, float ReachStart, const MarineSettings& Settings, GrowthRandom Random)
{
    const std::vector<Bud> Buds = ArrangeBuds(Plan, Scale, Settings, Random);
    const GrownAxis        Axis = GrowAxis(Specimen, Foot, Start, Plan.Shape, Scale, ReachStart, Buds, Settings, Random.Derive(1u));
    const bool             Held = Plan.Shape.Tissue == HoldfastTissue;

    for (std::size_t Index = 0u; Index < Buds.size(); ++Index)
    {
        const Port& Opening = Axis.Ports[Index];
        if (Opening.Loop.empty()) continue;
        const OrganArray& Array   = Plan.Arrays[Buds[Index].Array];
        GrowthRandom      Stream  = Random.Derive(101u + Index);
        const Carriage&   Bearer  = Axis.Path[Axis.PortRows[Index]];
        const Axis3D      Outward = NormalizeAxis(RejectFrom(Opening.Seat.Heading, Bearer.Heading), Bearer.QuerySide());
        const float       Angle   = Blend(Array.FootAngle, Array.TipAngle, Buds[Index].Share) + Array.AngleSpread * Stream.NextSigned();
        Carriage          Seat    {};
        Seat.Position = Opening.Seat.Position;
        Seat.Heading  = NormalizeAxis(Bearer.Heading * std::cos(Angle) + Outward * std::sin(Angle), Outward);
        Seat.Facing   = Array.Coplanar ? Bearer.Facing : Bearer.Heading * std::sin(Angle) - Outward * std::cos(Angle);
        Seat.Facing   = NormalizeAxis(RejectFrom(Seat.Facing, Seat.Heading), SelectPerpendicular(Seat.Heading));
        const float Size = EvaluateKnots(Array.LengthCurve, Buds[Index].Share) * (1.0f + Array.LengthSpread * Stream.NextSigned());
        GrowOrgan(Specimen, Opening.Loop, Seat, *Array.Organ, Size, Held ? 0.0f : ReachStart + Axis.Alongs[Axis.PortRows[Index]] * Axis.Length, Settings, Stream.Derive(7u));
    }

    const float Reached = Held ? 0.0f : ReachStart + Axis.Length;
    if (!Plan.Summit) { SealSummit(Specimen, Axis, Plan.Shape.TipRise); return; }
    if (Plan.Straps < 2u)
    {
        GrowOrgan(Specimen, Specimen.Skin.Summit(Axis.Skin), Axis.Path.back(), *Plan.Summit, Scale, Reached, Settings, Random.Derive(3u));
        return;
    }
    const std::vector<Strap> Straps = Divide(Specimen, Axis, Plan.Straps);
    for (std::size_t Index = 0u; Index < Straps.size(); ++Index)
    {
        GrowthRandom Stream  = Random.Derive(9001u + Index);
        Carriage     Seat    = Straps[Index].Seat;
        const float  Angle   = Straps[Index].Offset * Plan.StrapAngle + Plan.StrapSpread * Stream.NextSigned();
        Seat.Heading         = RotateAround(Seat.Heading, Seat.Facing, Angle);
        Seat.Heading         = RotateAround(Seat.Heading, Seat.QuerySide(), 0.6f * Plan.StrapSpread * Stream.NextSigned());
        Seat.Facing          = NormalizeAxis(RejectFrom(Seat.Facing, Seat.Heading), SelectPerpendicular(Seat.Heading));
        Seat.Facing          = RotateAround(Seat.Facing, Seat.Heading, Plan.PlaneTurn * (0.7f + 0.3f * Stream.NextSigned()));
        const bool   Shorter = Plan.Terminal != nullptr && Stream.NextChance(Plan.EndChance);
        const float  Length  = Plan.Straps > 2u ? 1.0f - 0.32f * Straps[Index].Offset * Straps[Index].Offset : 1.0f;
        GrowOrgan(Specimen, Straps[Index].Loop, Seat, Shorter ? *Plan.Terminal : *Plan.Summit, Scale * Length, Reached, Settings, Stream.Derive(5u));
    }
}

} // namespace Frontier::GeometrySpace::MarineFlora
