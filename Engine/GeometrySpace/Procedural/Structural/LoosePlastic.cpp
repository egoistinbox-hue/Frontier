/*============================================================================================================================================
                                                             LOOSEPLASTIC.CPP
============================================================================================================================================*/
// 🧩 Sheet triangulation with slits and holes, anchor pinning, collider lattice, wind pressure and layered sheet contact

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/LoosePlastic.h"

#include <map>

namespace Frontier::GeometrySpace::Structural
{

using SimulationSpace::Deformable::BendConstraintEntry;
using SimulationSpace::Deformable::DeformablePhysicsCoupling;
using SimulationSpace::Deformable::DeformableSimulationConfiguration;
using SimulationSpace::Deformable::DistanceConstraintEntry;
using SimulationSpace::Deformable::XpbdConstraintSolver;

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr float    AtlasPitch     = 0.25f;  // [m]    - Collider lattice spacing
constexpr float    SheetRadius    = 0.007f; // [m]    - Contact radius of a bottom sheet
constexpr float    LayerSpacing   = 0.006f; // [m]    - Clearance kept between stacked sheets
constexpr uint32_t SubstepCount   = 5u;     // [cnt]  - XPBD substeps per displayed interval
constexpr float    AirDensity     = 1.2f;   // [kg/m³]
constexpr float    SpeedCeiling   = 5.0f;   // [m/s]  - Keeps a particle from crossing a thin sheet within one substep

// 📝 Film and woven tape resist shear almost as strongly as stretch; that is what makes plastic crumple in sharp facets
struct SheetMechanics
{
    float          Density = 0.18f;  // [kg/m²]
    float          Stretch = 1500.f; // [N/m]
    float          Shear   = 700.f;  // [N/m]
    float          Bend    = 1.0f;   // [N/m]
    FinishCategory Finish  = FinishCategory::WovenTarpaulin;
};

[[nodiscard]] SheetMechanics ResolveMechanics(SheetCategory Category) noexcept
{
    switch (Category)
    {
        case SheetCategory::ClearPolythene: return { 0.12f, 1100.f, 900.f, 0.10f, FinishCategory::ClearPolythene };
        case SheetCategory::BlackPolythene: return { 0.19f, 1300.f, 1000.f, 0.18f, FinishCategory::BlackPolythene };
        case SheetCategory::PrintedVinyl:   return { 0.40f, 2200.f, 1300.f, 1.6f, FinishCategory::PrintedVinyl };
        case SheetCategory::WovenSack:      return { 0.10f, 1200.f, 350.f, 0.2f, FinishCategory::WovenSack };
        default:                            return { 0.18f, 1700.f, 750.f, 0.45f, FinishCategory::WovenTarpaulin };
    }
}

[[nodiscard]] Axis3D ReadTriple(const std::vector<float>& Packed, uint32_t Index) noexcept
{
    return { Packed[Index * 3u], Packed[Index * 3u + 1u], Packed[Index * 3u + 2u] };
}

void WriteTriple(std::vector<float>& Packed, uint32_t Index, Axis3D Entry) noexcept
{
    Packed[Index * 3u]      = Entry.X;
    Packed[Index * 3u + 1u] = Entry.Y;
    Packed[Index * 3u + 2u] = Entry.Z;
}

[[nodiscard]] uint64_t PackPair(uint32_t First, uint32_t Second) noexcept
{
    return (static_cast<uint64_t>(std::min(First, Second)) << 32u) | std::max(First, Second);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

LoosePlastic::LoosePlastic(const BuildingAssembly& Assembly)
{
    ConstructColliders(Assembly);
    for (uint32_t Index = 0u; Index < Assembly.Sheets.size(); ++Index) ConstructSheet(Assembly, Index);
    ConstructOverlaps(Assembly);
    PublishSurface();
}

Axis3D LoosePlastic::EnterSolver(Axis3D W) const noexcept
{
    return { HeadingC * W.X + HeadingS * W.Y, W.Z, HeadingS * W.X - HeadingC * W.Y };
}

Axis3D LoosePlastic::LeaveSolver(Axis3D S) const noexcept
{
    return { HeadingC * S.X + HeadingS * S.Z, HeadingS * S.X - HeadingC * S.Z, S.Y };
}

void LoosePlastic::ConstructColliders(const BuildingAssembly& Assembly)
{
    Axis3D Low { 1.0e9f, 1.0e9f, 1.0e9f }, High { -1.0e9f, -1.0e9f, -1.0e9f };
    std::vector<std::array<Axis3D, 2>> Bounds {};
    for (const ComponentEntry& Entry : Assembly.Components)
    {
        if (Entry.Duty == LoadDuty::Sheet || Entry.Category == StockCategory::Cord || Entry.Category == StockCategory::Dish) continue;
        Collider Solid {};
        Solid.Block        = Assembly.BendBlock(Entry.Envelope, Entry.Volume, true);
        Solid.Block.Centre = EnterSolver(Solid.Block.Centre);
        for (Axis3D& Direction : Solid.Block.Axes) Direction = EnterSolver(Direction);
        Solid.RoundAxis    = Entry.RoundAxis;
        const Axis3D Reach { Solid.Block.ReachAlong({ 1, 0, 0 }) + 0.03f, Solid.Block.ReachAlong({ 0, 1, 0 }) + 0.03f, Solid.Block.ReachAlong({ 0, 0, 1 }) + 0.03f };
        Bounds.push_back({ Solid.Block.Centre - Reach, Solid.Block.Centre + Reach });
        Low  = { std::min(Low.X, Bounds.back()[0].X), std::min(Low.Y, Bounds.back()[0].Y), std::min(Low.Z, Bounds.back()[0].Z) };
        High = { std::max(High.X, Bounds.back()[1].X), std::max(High.Y, Bounds.back()[1].Y), std::max(High.Z, Bounds.back()[1].Z) };
        Colliders.push_back(Solid);
    }
    if (Colliders.empty()) return;
    AtlasLow   = Low;
    AtlasCount = { static_cast<int>((High.X - Low.X) / AtlasPitch) + 1, static_cast<int>((High.Y - Low.Y) / AtlasPitch) + 1, static_cast<int>((High.Z - Low.Z) / AtlasPitch) + 1 };
    Atlas.resize(static_cast<size_t>(AtlasCount[0]) * static_cast<size_t>(AtlasCount[1]) * static_cast<size_t>(AtlasCount[2]));
    OrientedBlock Cell {};
    Cell.Half = { AtlasPitch * 0.5f + 0.02f, AtlasPitch * 0.5f + 0.02f, AtlasPitch * 0.5f + 0.02f };
    for (uint32_t Index = 0u; Index < Colliders.size(); ++Index)
    {
        const auto Lattice = [&](Axis3D Point) { return std::array<int, 3>{ static_cast<int>((Point.X - Low.X) / AtlasPitch), static_cast<int>((Point.Y - Low.Y) / AtlasPitch), static_cast<int>((Point.Z - Low.Z) / AtlasPitch) }; };
        const std::array<int, 3> From = Lattice(Bounds[Index][0]);
        const std::array<int, 3> To   = Lattice(Bounds[Index][1]);
        for (int Z = From[2]; Z <= std::min(To[2], AtlasCount[2] - 1); ++Z)
        {
            for (int Y = From[1]; Y <= std::min(To[1], AtlasCount[1] - 1); ++Y)
            {
                for (int X = From[0]; X <= std::min(To[0], AtlasCount[0] - 1); ++X)
                {
                    Cell.Centre = Low + Axis3D{ static_cast<float>(X) + 0.5f, static_cast<float>(Y) + 0.5f, static_cast<float>(Z) + 0.5f } * AtlasPitch;
                    if (EvaluateSeparation(Cell, Colliders[Index].Block) > 0.0f) continue;
                    Atlas[static_cast<size_t>(Z * AtlasCount[1] + Y) * static_cast<size_t>(AtlasCount[0]) + static_cast<size_t>(X)].push_back(Index);
                }
            }
        }
    }
}

void LoosePlastic::ConstructSheet(const BuildingAssembly& Assembly, uint32_t SheetIndex)
{
    const LooseSheetEntry& Entry     = Assembly.Sheets[SheetIndex];
    const SheetMechanics   Mechanics = ResolveMechanics(Entry.Category);
    const float            LengthA   = EvaluateLength(Entry.AlongA);
    const float            LengthB   = EvaluateLength(Entry.AlongB);
    const uint32_t         CountA    = std::max(3u, static_cast<uint32_t>(LengthA / Entry.CellSize + 0.5f));
    const uint32_t         CountB    = std::max(3u, static_cast<uint32_t>(LengthB / Entry.CellSize + 0.5f));
    const float            StepA     = LengthA / static_cast<float>(CountA);
    const float            StepB     = LengthB / static_cast<float>(CountB);
    const Axis3D           Outward   = NormalizeAxis(EvaluateCross(Entry.AlongA, Entry.AlongB));
    const uint32_t         Seed      = 977u + SheetIndex * 131u + CountA * 17u + CountB;
    const uint32_t         Stride    = CountA + 1u;

    // ① Material lattice with an unevenly cut border
    struct Seedling { float A = 0.0f; float B = 0.0f; };
    std::vector<Seedling> Lattice((CountA + 1u) * (CountB + 1u));
    for (uint32_t J = 0u; J <= CountB; ++J)
    {
        for (uint32_t I = 0u; I <= CountA; ++I)
        {
            Seedling& Spot = Lattice[J * Stride + I];
            Spot.A = static_cast<float>(I) * StepA;
            Spot.B = static_cast<float>(J) * StepB;
            const float CutA = 0.45f * StepA * EvaluateLatticeNoise({ Spot.B * 2.6f, I == 0u ? 3.0f : 8.0f, 0.4f }, Seed);
            const float CutB = 0.45f * StepB * EvaluateLatticeNoise({ Spot.A * 2.6f, J == 0u ? 5.0f : 9.0f, 0.6f }, Seed);
            if (I == 0u || I == CountA) Spot.A += CutA;
            if (J == 0u || J == CountB) Spot.B += CutB;
        }
    }

    // ② Rips: a slit duplicates its lattice line so the lips separate; an opening removes cells inside a ragged lens
    std::vector<std::array<uint32_t, 4>> Cells(CountA * CountB);
    std::vector<uint8_t>                 Present(CountA * CountB, 1u);
    for (uint32_t J = 0u; J < CountB; ++J)
    {
        for (uint32_t I = 0u; I < CountA; ++I) Cells[J * CountA + I] = { J * Stride + I, J * Stride + I + 1u, (J + 1u) * Stride + I + 1u, (J + 1u) * Stride + I };
    }
    for (const SheetTear& Tear : Entry.Tears)
    {
        const float CentreA = Tear.CentreA * LengthA;
        const float CentreB = Tear.CentreB * LengthB;
        if (Tear.Opening > 0.0f)
        {
            for (uint32_t J = 0u; J < CountB; ++J)
            {
                for (uint32_t I = 0u; I < CountA; ++I)
                {
                    const float DA = (static_cast<float>(I) + 0.5f) * StepA - CentreA;
                    const float DB = (static_cast<float>(J) + 0.5f) * StepB - CentreB;
                    const float P  = (DA * std::cos(Tear.Heading) + DB * std::sin(Tear.Heading)) / (Tear.Length * 0.5f);
                    const float Q  = DB * std::cos(Tear.Heading) - DA * std::sin(Tear.Heading);
                    const float Lens = 0.5f * Tear.Opening * (1.0f - P * P) * (1.0f + 0.6f * EvaluateLatticeNoise({ P * 3.0f, Q > 0.0f ? 1.0f : 5.0f, 0.3f }, Seed + 7u));
                    if (std::fabs(P) < 1.0f && std::fabs(Q) < Lens) Present[J * CountA + I] = 0u;
                }
            }
            continue;
        }
        const bool     AlongCondition = std::fabs(std::cos(Tear.Heading)) > 0.7f;
        const uint32_t CountS = AlongCondition ? CountA : CountB;
        const uint32_t CountT = AlongCondition ? CountB : CountA;
        const float    StepS  = AlongCondition ? StepA : StepB;
        const float    StepT  = AlongCondition ? StepB : StepA;
        const uint32_t Line   = std::clamp(static_cast<uint32_t>((AlongCondition ? CentreB : CentreA) / StepT + 0.5f), 1u, CountT - 1u);
        const int      Middle = static_cast<int>((AlongCondition ? CentreA : CentreB) / StepS + 0.5f);
        const int      Reach  = std::max(1, static_cast<int>(Tear.Length / StepS * 0.5f));
        for (int S = std::max(0, Middle - Reach); S <= std::min(static_cast<int>(CountS), Middle + Reach); ++S)
        {
            const bool TipCondition = (S == Middle - Reach && S > 0) || (S == Middle + Reach && S < static_cast<int>(CountS));
            const uint32_t Original = AlongCondition ? Line * Stride + static_cast<uint32_t>(S) : static_cast<uint32_t>(S) * Stride + Line;
            const float    Wander   = 0.38f * StepT * EvaluateLatticeNoise({ static_cast<float>(S) * 0.83f, 2.2f, 7.1f }, Seed + 3u);
            (AlongCondition ? Lattice[Original].B : Lattice[Original].A) += Wander;
            if (TipCondition) continue;
            const uint32_t Twin = static_cast<uint32_t>(Lattice.size());
            Lattice.push_back(Lattice[Original]);
            for (int Side = -1; Side <= 0; ++Side)
            {
                const int Along = S + Side;
                if (Along < 0 || Along >= static_cast<int>(CountS)) continue;
                std::array<uint32_t, 4>& Loop = AlongCondition ? Cells[Line * CountA + static_cast<uint32_t>(Along)] : Cells[static_cast<uint32_t>(Along) * CountA + Line];
                std::replace(Loop.begin(), Loop.end(), Original, Twin);
            }
        }
    }

    // ③ Keep only particles that still belong to a cell
    SheetBody Sheet {};
    Sheet.SheetIndex = SheetIndex;
    Sheet.Density    = Mechanics.Density;
    std::vector<uint32_t> Remap(Lattice.size(), 0xFFFFFFFFu);
    DeformableBody&       Body = Sheet.Body;
    Body.PresetId              = "loose_plastic";
    Body.DisplayTitle          = DescribeSheet(Entry.Category);
    Body.PresetKind            = SimulationSpace::Deformable::DeformablePresetKind::WovenCloth;
    Body.GroundY               = 0.0f;
    Body.Collider.Active       = false;
    const auto AppendParticle = [&](Axis3D Solver, float InverseMass)
    {
        Body.Positions.insert(Body.Positions.end(), { Solver.X, Solver.Y, Solver.Z });
        Body.InverseMass.push_back(InverseMass);
        Body.ContactRadius.push_back(SheetRadius);
        Body.AeroDragScale.push_back(0.35f);
        return Body.PointCount++;
    };
    const float  Lift      = 0.004f + LayerSpacing * static_cast<float>(Entry.Layer);
    const Axis3D UnitA     = NormalizeAxis(Entry.AlongA);
    const Axis3D UnitB     = NormalizeAxis(Entry.AlongB);
    std::vector<Axis3D> Built {};
    for (uint32_t CellIndex = 0u; CellIndex < Cells.size(); ++CellIndex)
    {
        if (Present[CellIndex] == 0u) continue;
        std::array<uint32_t, 4> Loop {};
        for (int Corner = 0; Corner < 4; ++Corner)
        {
            const uint32_t Source = Cells[CellIndex][Corner];
            if (Remap[Source] == 0xFFFFFFFFu)
            {
                const Seedling Spot   = Lattice[Source];
                const Axis3D   Flat   = Entry.Corner + UnitA * Spot.A + UnitB * Spot.B;
                const float    Ripple = 0.5f + 0.5f * EvaluateLatticeNoise({ Spot.A * 3.1f, Spot.B * 3.1f, 0.5f }, Seed + 5u);
                const Axis3D   Bent   = Assembly.BendPoint(Flat + Outward * (Lift + 0.03f * Ripple), Entry.Volume);
                Remap[Source] = AppendParticle(EnterSolver(Bent), 1.0f / (Mechanics.Density * StepA * StepB));
                const float Border = std::min(std::min(Spot.A, LengthA - Spot.A), std::min(Spot.B, LengthB - Spot.B));
                Sheet.Material.push_back({ Spot.A, Spot.B, std::max(0.0f, Border) });
                Built.push_back(Flat + Outward * Lift);
            }
            Loop[Corner] = Remap[Source];
        }
        Sheet.Cells.push_back(Loop);
    }

    // ④ Stretch and shear inside cells, bending across neighbouring cells. Rest lengths include the slack between anchors.
    std::map<uint64_t, uint32_t> EdgeOrdinals {};
    std::map<uint64_t, uint32_t> BendOrdinals {};
    const auto Measure = [&](uint32_t P, uint32_t Q)
    {
        const float Length = std::hypot(Sheet.Material[P].X - Sheet.Material[Q].X, Sheet.Material[P].Y - Sheet.Material[Q].Y);
        const float Local  = EvaluateLatticeNoise({ Sheet.Material[P].X * 1.7f, Sheet.Material[P].Y * 1.7f, 3.3f }, Seed + 9u);
        return std::max(0.01f, Length * (1.0f + Entry.Slack * (1.0f + 0.9f * Local)));
    };
    const auto Join = [&](uint32_t P, uint32_t Q, float Stiffness, bool Structural)
    {
        if (!EdgeOrdinals.emplace(PackPair(P, Q), static_cast<uint32_t>(Sheet.Edges.size())).second) return;
        Body.DistanceConstraints.push_back({ P, Q, Measure(P, Q), Stiffness, 0.0f, 0.0f, Structural, false });
        if (!Structural) return;
        Sheet.Edges.push_back({ P, Q });
        Sheet.EdgeRests.push_back(static_cast<uint32_t>(Body.DistanceConstraints.size() - 1u));
    };
    for (const std::array<uint32_t, 4>& Loop : Sheet.Cells)
    {
        std::array<uint32_t, 4> Ordinals {};
        for (int Corner = 0; Corner < 4; ++Corner)
        {
            Join(Loop[Corner], Loop[(Corner + 1) % 4], Mechanics.Stretch, true);
            Ordinals[Corner] = EdgeOrdinals.at(PackPair(Loop[Corner], Loop[(Corner + 1) % 4]));
        }
        Sheet.CellEdges.push_back(Ordinals);
    }
    for (const std::array<uint32_t, 4>& Loop : Sheet.Cells)
    {
        Join(Loop[0], Loop[2], Mechanics.Shear, false);
        Join(Loop[1], Loop[3], Mechanics.Shear, false);
    }
    std::map<uint64_t, std::vector<uint32_t>> EdgeCells {};
    for (uint32_t Index = 0u; Index < Sheet.Cells.size(); ++Index)
    {
        for (int Corner = 0; Corner < 4; ++Corner) EdgeCells[PackPair(Sheet.Cells[Index][Corner], Sheet.Cells[Index][(Corner + 1) % 4])].push_back(Index);
    }
    for (const auto& [Pair, Owners] : EdgeCells)
    {
        if (Owners.size() != 2u) continue;
        for (int Offset = 0; Offset < 4; ++Offset)
        {
            const std::array<uint32_t, 4>& Near = Sheet.Cells[Owners[0]];
            const std::array<uint32_t, 4>& Far  = Sheet.Cells[Owners[1]];
            if (PackPair(Near[Offset], Near[(Offset + 1) % 4]) != Pair) continue;
            for (int Mirror = 0; Mirror < 4; ++Mirror)
            {
                if (PackPair(Far[Mirror], Far[(Mirror + 1) % 4]) != Pair) continue;
                const std::array<std::array<uint32_t, 2>, 2> Spans {{ { Near[(Offset + 3) % 4], Far[(Mirror + 2) % 4] }, { Near[(Offset + 2) % 4], Far[(Mirror + 3) % 4] } }};
                for (const std::array<uint32_t, 2>& Span : Spans)
                {
                    if (!BendOrdinals.emplace(PackPair(Span[0], Span[1]), 0u).second) continue;
                    Body.BendConstraints.push_back({ Span[0], Span[1], Measure(Span[0], Span[1]), Mechanics.Bend });
                }
            }
        }
    }

    // ⑤ Secure anchored particles at their pressed position
    const uint32_t FreeCount = Body.PointCount;
    const auto     Secure    = [&](uint32_t Index)
    {
        Body.InverseMass[Index] = 0.0f;
        WriteTriple(Body.Positions, Index, EnterSolver(Assembly.BendPoint(Built[Index], Entry.Volume)));
    };
    for (const SheetAnchor& Anchor : Entry.Anchors)
    {
        const bool PointCondition = Anchor.Category == AnchorCategory::Eyelet || Anchor.Category == AnchorCategory::NailWasher;
        uint32_t   Nearest        = 0u;
        float      Shortest       = 1.0e9f;
        const bool RoundCondition = Anchor.Component >= 0 && Assembly.Components[static_cast<size_t>(Anchor.Component)].RoundAxis == 2;
        for (uint32_t Index = 0u; Index < FreeCount; ++Index)
        {
            const Axis3D Offset = Built[Index] - Anchor.Footprint.Centre;
            if (PointCondition)
            {
                const float Distance = EvaluateLength(Offset);
                if (Distance < Shortest) { Shortest = Distance; Nearest = Index; }
                continue;
            }
            const float A = std::fabs(EvaluateDot(Offset, Anchor.Footprint.Axes[0]));
            const float B = std::fabs(EvaluateDot(Offset, Anchor.Footprint.Axes[1]));
            const float C = std::fabs(EvaluateDot(Offset, Anchor.Footprint.Axes[2]));
            const float Pad = Anchor.Category == AnchorCategory::Batten ? 0.52f * std::max(StepA, StepB) : 0.0f;
            const bool  Under = RoundCondition ? std::hypot(A, B) < Anchor.Footprint.Half[0] * 0.92f : (A < Anchor.Footprint.Half[0] + 0.01f && B < std::max(Anchor.Footprint.Half[1], Pad));
            if (!Under || C > Anchor.Footprint.Half[2] + 0.10f) continue;

            // Press the plastic into the allowance between the batten or weight and whatever it bears on
            const Axis3D Bearing = Anchor.Footprint.Axes[2];
            const float  Pressed = EvaluateDot(Anchor.Footprint.Centre, Bearing) - Anchor.Footprint.Half[2] - PlasticThickness * (0.72f - 0.2f * static_cast<float>(std::min(Entry.Layer, 2u)));
            Built[Index]         = Built[Index] + Bearing * (Pressed - EvaluateDot(Built[Index], Bearing));
            Secure(Index);
        }
        if (PointCondition && Shortest < 0.35f) Secure(Nearest);
    }

    // ⑥ Tie cords: a fixed particle at the peg and one stiff constraint to the sheet corner
    for (const GuyCord& Cord : Entry.Cords)
    {
        uint32_t Nearest  = 0u;
        float    Shortest = 1.0e9f;
        for (uint32_t Index = 0u; Index < FreeCount; ++Index)
        {
            const float Distance = std::hypot(Sheet.Material[Index].X - Cord.SheetA * LengthA, Sheet.Material[Index].Y - Cord.SheetB * LengthB);
            if (Distance < Shortest) { Shortest = Distance; Nearest = Index; }
        }
        const uint32_t Tie = AppendParticle(EnterSolver(Assembly.BendPoint(Cord.Anchor, Entry.Volume)), 0.0f);
        Sheet.Material.push_back({});
        const float Reach = EvaluateLength(ReadTriple(Body.Positions, Tie) - ReadTriple(Body.Positions, Nearest));
        Body.DistanceConstraints.push_back({ Tie, Nearest, Reach * (Entry.Duty == SheetDuty::Awning ? 0.97f : 0.80f), 2400.0f, 0.0f, 0.0f, false, false });
        Sheet.Cords.push_back({ Tie, Nearest });
    }

    Body.PrevPositions = Body.Positions;
    Body.RestPositions = Body.Positions;
    Body.Velocities.assign(Body.Positions.size(), 0.0f);
    Body.PointStrain.assign(Body.PointCount, 0.0f);
    Body.DistanceDuals.assign(Body.DistanceConstraints.size(), 0.0f);
    Body.BendDuals.assign(Body.BendConstraints.size(), 0.0f);
    Sheet.Pressure.assign(Body.PointCount, {});
    Sheet.Rested.assign(Body.PointCount, 0u);
    Sheet.Normals.assign(Body.PointCount, {});

    // ⑦ Surface topology: every cell becomes eight triangles over corners, edge midpoints and a centre
    Sheet.FirstPoint    = static_cast<uint32_t>(Points.size());
    Sheet.FirstTriangle = static_cast<uint32_t>(Triangles.size());
    Sheet.Buckle        = Entry.Category == SheetCategory::PrintedVinyl ? 0.45f : (Entry.Category == SheetCategory::WovenTarpaulin ? 0.8f : 1.0f);
    const uint32_t MidFirst    = Sheet.FirstPoint + Body.PointCount;
    const uint32_t CentreFirst = MidFirst + static_cast<uint32_t>(Sheet.Edges.size());
    Points.resize(CentreFirst + Sheet.Cells.size());
    const auto Dress = [&](uint32_t Index, Axis3D Material)
    {
        PlasticPoint& Spot = Points[Index];
        Spot.Pigment       = Entry.Pigment;
        Spot.Along         = Material.X;
        Spot.Across        = Material.Y;
        Spot.EdgeDistance  = Material.Z;
        Spot.BorderRun     = std::min(Material.X, LengthA - Material.X) < std::min(Material.Y, LengthB - Material.Y) ? Material.Y : Material.X;
        Spot.Weathering    = Entry.Weathering;
        Spot.Component     = Entry.Component;
        Spot.Finish        = Mechanics.Finish;
    };
    for (uint32_t Index = 0u; Index < Body.PointCount; ++Index) Dress(Sheet.FirstPoint + Index, Sheet.Material[Index]);
    for (uint32_t Index = 0u; Index < Sheet.Edges.size(); ++Index) Dress(MidFirst + Index, (Sheet.Material[Sheet.Edges[Index][0]] + Sheet.Material[Sheet.Edges[Index][1]]) * 0.5f);
    for (uint32_t Index = 0u; Index < Sheet.Cells.size(); ++Index)
    {
        const std::array<uint32_t, 4>& Loop = Sheet.Cells[Index];
        Dress(CentreFirst + Index, (Sheet.Material[Loop[0]] + Sheet.Material[Loop[1]] + Sheet.Material[Loop[2]] + Sheet.Material[Loop[3]]) * 0.25f);
        for (uint32_t Corner = 0u; Corner < 4u; ++Corner)
        {
            const uint32_t P = Sheet.FirstPoint + Loop[Corner];
            const uint32_t N = MidFirst + Sheet.CellEdges[Index][Corner];
            const uint32_t B = MidFirst + Sheet.CellEdges[Index][(Corner + 3u) % 4u];
            Triangles.insert(Triangles.end(), { P, N, CentreFirst + Index, P, CentreFirst + Index, B });
        }
    }
    Sheet.FinalTriangle = static_cast<uint32_t>(Triangles.size());
    Duties.push_back(Entry.Duty);
    Bodies.push_back(std::move(Sheet));
}

void LoosePlastic::ConstructOverlaps(const BuildingAssembly& Assembly)
{
    for (SheetBody& Upper : Bodies)
    {
        const LooseSheetEntry& Above = Assembly.Sheets[Upper.SheetIndex];
        for (uint32_t LowerIndex = 0u; LowerIndex < Bodies.size(); ++LowerIndex)
        {
            const LooseSheetEntry& Below = Assembly.Sheets[Bodies[LowerIndex].SheetIndex];
            if (Below.Layer >= Above.Layer) continue;
            const Axis3D Normal = NormalizeAxis(EvaluateCross(Below.AlongA, Below.AlongB));
            if (EvaluateDot(Normal, NormalizeAxis(EvaluateCross(Above.AlongA, Above.AlongB))) < 0.8f) continue;
            const Axis3D UnitA = NormalizeAxis(Above.AlongA);
            const Axis3D UnitB = NormalizeAxis(Above.AlongB);
            for (uint32_t Index = 0u; Index < Upper.Body.PointCount - Upper.Cords.size(); ++Index)
            {
                const Axis3D Flat   = Above.Corner + UnitA * Upper.Material[Index].X + UnitB * Upper.Material[Index].Y;
                const Axis3D Offset = Flat - Below.Corner;
                const float  A      = EvaluateDot(Offset, NormalizeAxis(Below.AlongA));
                const float  B      = EvaluateDot(Offset, NormalizeAxis(Below.AlongB));
                if (std::fabs(EvaluateDot(Offset, Normal)) > 0.12f || A < 0.0f || B < 0.0f || A > EvaluateLength(Below.AlongA) || B > EvaluateLength(Below.AlongB)) continue;
                for (const std::array<uint32_t, 4>& Loop : Bodies[LowerIndex].Cells)
                {
                    const Axis3D Low  = Bodies[LowerIndex].Material[Loop[0]];
                    const Axis3D High = Bodies[LowerIndex].Material[Loop[2]];
                    if (A < Low.X || A > High.X || B < Low.Y || B > High.Y) continue;
                    const float s = (A - Low.X) / std::max(1.0e-4f, High.X - Low.X);
                    const float t = (B - Low.Y) / std::max(1.0e-4f, High.Y - Low.Y);
                    Upper.Overlaps.push_back({ Index, LowerIndex, Loop, { (1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t }, LayerSpacing });
                    break;
                }
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CONTACT
//------------------------------------------------------------------------------------------------------------------------

bool LoosePlastic::ResolvePenetration(Axis3D& Point, float Radius) const noexcept
{
    const int X = static_cast<int>(std::floor((Point.X - AtlasLow.X) / AtlasPitch));
    const int Y = static_cast<int>(std::floor((Point.Y - AtlasLow.Y) / AtlasPitch));
    const int Z = static_cast<int>(std::floor((Point.Z - AtlasLow.Z) / AtlasPitch));
    if (X < 0 || Y < 0 || Z < 0 || X >= AtlasCount[0] || Y >= AtlasCount[1] || Z >= AtlasCount[2]) return false;
    bool Touched = false;
    for (const uint32_t Index : Atlas[static_cast<size_t>(Z * AtlasCount[1] + Y) * static_cast<size_t>(AtlasCount[0]) + static_cast<size_t>(X)])
    {
        const Collider&      Solid = Colliders[Index];
        const OrientedBlock& Block = Solid.Block;
        const Axis3D         Local = Point - Block.Centre;
        const std::array<float, 3> P { EvaluateDot(Local, Block.Axes[0]), EvaluateDot(Local, Block.Axes[1]), EvaluateDot(Local, Block.Axes[2]) };
        if (Solid.RoundAxis >= 0)
        {
            const int   A      = (Solid.RoundAxis + 1) % 3;
            const int   B      = (Solid.RoundAxis + 2) % 3;
            const float Reach  = std::hypot(P[A], P[B]);
            const float Side   = Block.Half[A] + Radius - Reach;
            const float Cap    = Block.Half[Solid.RoundAxis] + Radius - std::fabs(P[Solid.RoundAxis]);
            if (Side <= 0.0f || Cap <= 0.0f) continue;
            Touched = true;
            if (Side < Cap && Reach > 1.0e-4f) Point = Point + (Block.Axes[A] * P[A] + Block.Axes[B] * P[B]) * (Side / Reach);
            else                               Point = Point + Block.Axes[Solid.RoundAxis] * (P[Solid.RoundAxis] < 0.0f ? -Cap : Cap);
            continue;
        }
        int   Shallowest = -1;
        float Depth      = 1.0e9f;
        for (int Axis = 0; Axis < 3; ++Axis)
        {
            const float Inside = Block.Half[Axis] + Radius - std::fabs(P[Axis]);
            if (Inside <= 0.0f) { Shallowest = -1; Depth = -1.0f; break; }
            if (Inside < Depth) { Depth = Inside; Shallowest = Axis; }
        }
        if (Shallowest < 0) continue;
        Touched = true;
        Point   = Point + Block.Axes[Shallowest] * (P[Shallowest] < 0.0f ? -Depth : Depth);
    }
    return Touched;
}

void LoosePlastic::ProjectContacts(SheetBody& Sheet, float h, bool MidpointCondition)
{
    DeformableBody& Body = Sheet.Body;
    const auto Shift = [&](uint32_t Index, Axis3D Correction, float Grip)
    {
        if (Body.InverseMass[Index] <= 0.0f) return;
        const Axis3D Before = ReadTriple(Body.Positions, Index);
        Axis3D       Moved  = Before + Correction;
        const Axis3D Normal = NormalizeAxis(Correction);

        // Position-level friction: hand back part of the sliding made during this substep
        const Axis3D Travel = Moved - ReadTriple(Body.PrevPositions, Index);
        const Axis3D Slide  = Travel - Normal * EvaluateDot(Travel, Normal);
        Moved               = Moved - Slide * Grip;
        WriteTriple(Body.Positions, Index, Moved);
        Axis3D Speed        = ReadTriple(Body.Velocities, Index) + (Moved - Before) * (1.0f / h);
        WriteTriple(Body.Velocities, Index, Speed * 0.96f);
    };
    if (!MidpointCondition)
    {
        for (uint32_t Index = 0u; Index < Body.PointCount; ++Index)
        {
            if (Body.InverseMass[Index] <= 0.0f) continue;
            const Axis3D Before = ReadTriple(Body.Positions, Index);
            Axis3D       Moved  = Before;
            if (!ResolvePenetration(Moved, Body.ContactRadius[Index])) continue;
            Sheet.Rested[Index] = 1u;
            Shift(Index, Moved - Before, 0.55f);
        }
    }
    else
    {
        // 💡 Testing edge midpoints doubles the contact resolution, so plastic folds over eaves instead of being cut by them
        for (const std::array<uint32_t, 2>& Edge : Sheet.Edges)
        {
            const Axis3D Before = (ReadTriple(Body.Positions, Edge[0]) + ReadTriple(Body.Positions, Edge[1])) * 0.5f;
            Axis3D       Moved  = Before;
            if (!ResolvePenetration(Moved, SheetRadius)) continue;
            Shift(Edge[0], Moved - Before, 0.2f);
            Shift(Edge[1], Moved - Before, 0.2f);
        }
    }
    for (const OverlapEntry& Entry : Sheet.Overlaps)
    {
        const DeformableBody& Under = Bodies[Entry.Lower].Body;
        std::array<Axis3D, 4> Corner {};
        for (int Index = 0; Index < 4; ++Index) Corner[Index] = ReadTriple(Under.Positions, Entry.Corners[Index]);
        const Axis3D Resting = Corner[0] * Entry.Weights[0] + Corner[1] * Entry.Weights[1] + Corner[2] * Entry.Weights[2] + Corner[3] * Entry.Weights[3];
        const Axis3D Normal  = NormalizeAxis(EvaluateCross(Corner[2] - Corner[0], Corner[3] - Corner[1]));
        const float  Height  = EvaluateDot(ReadTriple(Body.Positions, Entry.Point) - Resting, Normal);
        if (Height < Entry.Clearance && Height > -0.12f) Shift(Entry.Point, Normal * (Entry.Clearance - Height), 0.3f);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      WIND AND TIME
//------------------------------------------------------------------------------------------------------------------------

void LoosePlastic::EvaluatePressure(SheetBody& Sheet, float Δt, float Wind, float Gust, SheetDuty Duty)
{
    DeformableBody& Body = Sheet.Body;
    std::fill(Sheet.Pressure.begin(), Sheet.Pressure.end(), Axis3D{});
    DeformableSimulationConfiguration Configuration {};
    Configuration.WindStrength = Wind;
    Configuration.Turbulence   = Gust;
    const bool RoofCondition   = Duty == SheetDuty::RoofCover || Duty == SheetDuty::Awning;
    for (const std::array<uint32_t, 4>& Loop : Sheet.Cells)
    {
        const Axis3D P0 = ReadTriple(Body.Positions, Loop[0]), P1 = ReadTriple(Body.Positions, Loop[1]);
        const Axis3D P2 = ReadTriple(Body.Positions, Loop[2]), P3 = ReadTriple(Body.Positions, Loop[3]);
        const Axis3D Centre  = (P0 + P1 + P2 + P3) * 0.25f;
        const Axis3D Normal  = NormalizeAxis(EvaluateCross(P2 - P0, P3 - P1));
        Axis3D       Speed   {};
        uint32_t     Resting = 0u;
        for (const uint32_t Index : Loop)
        {
            Speed    = Speed + ReadTriple(Body.Velocities, Index) * 0.25f;
            Resting += Sheet.Rested[Index];
        }
        const std::array<float, 3> Sampled = DeformablePhysicsCoupling::SampleWindForceVelocity(Centre.X, Centre.Y, Centre.Z, ElapsedTime, Configuration, 0.0f);

        // 📝 Plastic lying on a roof is sheltered from below; a free flap or an awning sees both faces
        const float  Exposure = 0.12f + 0.88f * (1.0f - static_cast<float>(Resting) * 0.25f);
        const Axis3D Airflow  { Sampled[0], Sampled[1], Sampled[2] };
        const Axis3D Relative = Airflow - Speed;
        const float  Across   = EvaluateDot(Relative, Normal);
        const float  Rate     = 0.5f * AirDensity * 1.15f * EvaluateLength(Relative) / Sheet.Density;
        Axis3D       Push     = Normal * (Across * Rate * Exposure / (1.0f + Rate * Δt));

        // Air accelerating over the roof pulls the sheet up; the ripple travels downwind
        if (RoofCondition)
        {
            const float Ripple = 0.55f + 0.45f * std::sin(Centre.X * 5.2f - ElapsedTime * (2.0f + Wind * 1.3f) + Centre.Z * 1.7f);
            Push = Push + Normal * (0.5f * AirDensity * 0.55f * EvaluateDot(Airflow, Airflow) * Ripple / Sheet.Density * (0.35f + 0.65f * Exposure));
        }
        for (const uint32_t Index : Loop) Sheet.Pressure[Index] = Sheet.Pressure[Index] + Push * 0.25f;
    }
}

void LoosePlastic::Advance(float Δt, float Wind, float Gust)
{
    const float h = std::clamp(Δt, 1.0f / 240.0f, 1.0f / 45.0f) / static_cast<float>(SubstepCount);
    DeformableSimulationConfiguration Configuration {};
    Configuration.Substeps         = 1u;
    Configuration.GravityY         = -9.81f;
    Configuration.StretchStiffness = 1200.0f;
    Configuration.BendStiffness    = 1.0f;
    Configuration.Damping          = 0.9965f;
    Configuration.TearRatio        = 0.0f;
    Configuration.ColliderEnabled  = false;
    for (size_t Index = 0u; Index < Bodies.size(); ++Index)
    {
        EvaluatePressure(Bodies[Index], h * static_cast<float>(SubstepCount), Wind, Gust, Duties[Index]);
        std::fill(Bodies[Index].Rested.begin(), Bodies[Index].Rested.end(), static_cast<uint8_t>(0u));
    }
    for (uint32_t Substep = 0u; Substep < SubstepCount; ++Substep)
    {
        for (SheetBody& Sheet : Bodies)
        {
            DeformableBody& Body = Sheet.Body;
            for (uint32_t Index = 0u; Index < Body.PointCount; ++Index)
            {
                if (Body.InverseMass[Index] <= 0.0f) continue;
                Axis3D      Speed  = ReadTriple(Body.Velocities, Index) + Sheet.Pressure[Index] * h;
                const float Length = EvaluateLength(Speed);
                if (Length > SpeedCeiling) Speed = Speed * (SpeedCeiling / Length);
                WriteTriple(Body.Velocities, Index, Speed);
            }
            // 💡 The production solver integrates and projects all stretch, shear and bend constraints; contact follows as its own projection
            XpbdConstraintSolver::Step(Body, h, Configuration, ElapsedTime);
            ProjectContacts(Sheet, h, true);
            ProjectContacts(Sheet, h, false);
        }
        ElapsedTime += h;
    }
}

void LoosePlastic::Settle(uint32_t IntervalCount, float Wind)
{
    for (uint32_t Interval = 0u; Interval < IntervalCount; ++Interval)
    {
        Advance(1.0f / 60.0f, Wind, 0.0f);
        const float Keep = Interval < IntervalCount / 2u ? 0.93f : 0.82f;
        for (SheetBody& Sheet : Bodies)
        {
            for (float& Speed : Sheet.Body.Velocities) Speed *= Keep;
        }
    }
    PublishSurface();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SURFACE AND MEASURES
//------------------------------------------------------------------------------------------------------------------------

void LoosePlastic::PublishSurface()
{
    CordEnds.clear();
    for (SheetBody& Sheet : Bodies)
    {
        const DeformableBody& Body = Sheet.Body;
        std::fill(Sheet.Normals.begin(), Sheet.Normals.end(), Axis3D{});
        for (const std::array<uint32_t, 4>& Loop : Sheet.Cells)
        {
            const Axis3D Crossed = EvaluateCross(ReadTriple(Body.Positions, Loop[2]) - ReadTriple(Body.Positions, Loop[0]), ReadTriple(Body.Positions, Loop[3]) - ReadTriple(Body.Positions, Loop[1]));
            for (const uint32_t Index : Loop) Sheet.Normals[Index] = Sheet.Normals[Index] + Crossed;
        }
        for (uint32_t Index = 0u; Index < Body.PointCount; ++Index)
        {
            Sheet.Normals[Index]                      = NormalizeAxis(Sheet.Normals[Index]);
            Points[Sheet.FirstPoint + Index].Position = LeaveSolver(ReadTriple(Body.Positions, Index));
            Points[Sheet.FirstPoint + Index].Normal   = LeaveSolver(Sheet.Normals[Index]);
        }
        // 📝 Phong tessellation: an edge midpoint depends on its two ends only, so neighbouring cells can never crack apart
        const uint32_t MidFirst    = Sheet.FirstPoint + Body.PointCount;
        const uint32_t CentreFirst = MidFirst + static_cast<uint32_t>(Sheet.Edges.size());
        for (uint32_t Index = 0u; Index < Sheet.Edges.size(); ++Index)
        {
            const PlasticPoint& P      = Points[Sheet.FirstPoint + Sheet.Edges[Index][0]];
            const PlasticPoint& Q      = Points[Sheet.FirstPoint + Sheet.Edges[Index][1]];
            const Axis3D        Middle = (P.Position + Q.Position) * 0.5f;
            const Axis3D        Pull   = P.Normal * EvaluateDot(Middle - P.Position, P.Normal) + Q.Normal * EvaluateDot(Middle - Q.Position, Q.Normal);

            // 💡 An edge pressed shorter than its material length must bow. Its excess becomes a buckle finer than the particle lattice,
            //    pushed outward where the sheet lies on something and to either side where it hangs free.
            const float  Rest   = Body.DistanceConstraints[Sheet.EdgeRests[Index]].RestLength;
            const float  Chord  = EvaluateLength(Q.Position - P.Position);
            const float  Excess = Rest * Rest - Chord * Chord;
            const uint32_t Chance = Arboreal::HashLattice(static_cast<int32_t>(Index), static_cast<int32_t>(Sheet.SheetIndex), 7, 911u);
            const bool   Lying  = Sheet.Rested[Sheet.Edges[Index][0]] != 0u || Sheet.Rested[Sheet.Edges[Index][1]] != 0u;
            const float  Side   = Lying || (Chance & 1u) != 0u ? 1.0f : -1.0f;
            const float  Bow    = Excess > 0.0f ? std::min(0.013f, 0.5f * std::sqrt(Excess) * 0.85f) * Sheet.Buckle * (0.25f + 0.75f * static_cast<float>((Chance >> 8u) & 255u) / 255.0f) : 0.0f;
            Points[MidFirst + Index].Position = Middle - Pull * 0.36f + NormalizeAxis(P.Normal + Q.Normal) * (Bow * Side);
        }
        for (uint32_t Index = 0u; Index < Sheet.Cells.size(); ++Index)
        {
            Axis3D Position {};
            for (const uint32_t Ordinal : Sheet.CellEdges[Index]) Position = Position + Points[MidFirst + Ordinal].Position * 0.25f;
            Points[CentreFirst + Index].Position = Position;
        }

        // Shade from the buckled surface itself, not from the smoother particle normals
        const uint32_t FinalPoint = CentreFirst + static_cast<uint32_t>(Sheet.Cells.size());
        for (uint32_t Index = Sheet.FirstPoint; Index < FinalPoint; ++Index) Points[Index].Normal = {};
        for (uint32_t Index = Sheet.FirstTriangle; Index < Sheet.FinalTriangle; Index += 3u)
        {
            PlasticPoint& A       = Points[Triangles[Index]];
            PlasticPoint& B       = Points[Triangles[Index + 1u]];
            PlasticPoint& C       = Points[Triangles[Index + 2u]];
            const Axis3D  Crossed = EvaluateCross(B.Position - A.Position, C.Position - A.Position);
            A.Normal = A.Normal + Crossed;
            B.Normal = B.Normal + Crossed;
            C.Normal = C.Normal + Crossed;
        }
        for (uint32_t Index = Sheet.FirstPoint; Index < FinalPoint; ++Index) Points[Index].Normal = NormalizeAxis(Points[Index].Normal, { 0.0f, 0.0f, 1.0f });
        for (const std::array<uint32_t, 2>& Cord : Sheet.Cords)
        {
            CordEnds.push_back(LeaveSolver(ReadTriple(Body.Positions, Cord[0])));
            CordEnds.push_back(LeaveSolver(ReadTriple(Body.Positions, Cord[1])));
        }
    }
}

PlasticStatistics LoosePlastic::Measure() const
{
    PlasticStatistics Outcome {};
    for (const SheetBody& Sheet : Bodies)
    {
        const DeformableBody& Body = Sheet.Body;
        Outcome.ParticleCount   += Body.PointCount;
        Outcome.ConstraintCount += static_cast<uint32_t>(Body.DistanceConstraints.size() + Body.BendConstraints.size());
        for (uint32_t Index = 0u; Index < Body.PointCount; ++Index)
        {
            const Axis3D Position = ReadTriple(Body.Positions, Index);
            if (Body.InverseMass[Index] <= 0.0f)
            {
                ++Outcome.AnchoredCount;
                Outcome.LargestAnchorDrift = std::max(Outcome.LargestAnchorDrift, EvaluateLength(Position - ReadTriple(Body.RestPositions, Index)));
                continue;
            }
            Axis3D Moved = Position;
            if (ResolvePenetration(Moved, 0.0f)) Outcome.DeepestContact = std::max(Outcome.DeepestContact, EvaluateLength(Moved - Position));
        }
        for (const DistanceConstraintEntry& Entry : Body.DistanceConstraints)
        {
            if (!Entry.Structural) continue;
            const float Length     = EvaluateLength(ReadTriple(Body.Positions, Entry.PointA) - ReadTriple(Body.Positions, Entry.PointB));
            Outcome.LargestStretch = std::max(Outcome.LargestStretch, Length / Entry.RestLength - 1.0f);
        }
    }
    return Outcome;
}

} // namespace Frontier::GeometrySpace::Structural
