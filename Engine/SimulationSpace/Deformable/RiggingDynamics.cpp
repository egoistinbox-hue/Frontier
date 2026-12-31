/*============================================================================================================================================
                                                           RIGGINGDYNAMICS.CPP
============================================================================================================================================*/
// 🧩 Builds canvas sheets and parted cordage as deformable bodies, pins them to moving cells and hands them to the XPBD solver

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/Deformable/RiggingDynamics.h"
#include "Engine/SimulationSpace/Deformable/XpbdConstraintSolver.h"

#include <algorithm>

namespace Frontier::SimulationSpace::Deformable
{

using namespace GeometrySpace::Nautical;

namespace
{

constexpr uint32_t N     = RiggingDynamics::SheetSize;
constexpr uint32_t Total = N * N;

// Flax canvas, about 0.6 kg/m² and 0.8 mm thick
constexpr double CanvasMassPerM2 = 0.62;    // [kg/m^2]
constexpr double PointHardware   = 0.02;    // [kg]     - Boltrope and reef points
constexpr float  WarpStiffness   = 1.0e6f;  // [N/m]    - Practically inextensible along the threads
constexpr float  BiasStiffness   = 2.5e3f;  // [N/m]    - Cloth shears easily on the bias
constexpr float  CurlStiffness   = 143.0f;  // [N/m]    - Distance-two flexure
constexpr float  FoldShare       = 0.22f;   // [0-1]    - Resists stretch, folds almost freely
constexpr double PressureGain    = 1.35;    // [-]      - Normal force coefficient of a bellied sail

} // namespace

RiggingDynamics::RiggingDynamics(const VesselPackage& Package, const std::vector<RigidPlacement>& CellPlacement)
    : Points(std::max<std::size_t>(1u, Package.Sails.size()) * Total * 4u, 0.0f), StrandLanes(Package.Strands.size() * (StrandPoints + 1u) * 4u, 0.0f), Vessel(&Package), Placement(&CellPlacement),
      Severed(Package.Strands.size(), 0u), Straying(Package.Strands.size(), 0u)
{
    Sheets.reserve(Package.Sails.size());
    for (std::size_t s = 0u; s < Package.Sails.size(); ++s)
    {
        const SailEntry& S = Package.Sails[s];
        const auto& [a, b, c, d] = S.Corners;
        const bool   Ensign = S.Category == SailCategory::Ensign;
        const double Full   = S.Category == SailCategory::Square ? 1.075 : Ensign ? 1.02 : 1.045;
        const Axis3  n = Cross(b - a, d - a);
        const double l = Extent(n) > 0.0 ? Extent(n) : 1.0, Lee = Dot(n, { 0.8, 0.6, 0.0 }) >= 0.0 ? 1.0 : -1.0;
        // Flat panel lengths: rows shorten toward the foot of a triangular sail, cloth stays fuller than the spars it hangs from
        const double Wt = Distance(a, b), Wb = Distance(d, c), Hl = Distance(a, d), Hr = Distance(b, c), Area = ((Wt + Wb) / 2.0) * ((Hl + Hr) / 2.0), Cloth = Area / Total;
        const float  Inverse = static_cast<float>(1.0 / (CanvasMassPerM2 * Cloth + PointHardware));

        DeformableBody Body {};
        Body.PresetId        = "vessel_canvas";
        Body.PresetKind      = DeformablePresetKind::WovenCloth;
        Body.GroundY         = -1.0e6f;
        Body.Collider.Active = false;
        std::vector<SheetPin> Seats;
        for (uint32_t j = 0u; j < N; ++j)
        {
            for (uint32_t i = 0u; i < N; ++i)
            {
                const double u = i / (N - 1.0), v = j / (N - 1.0), Belly = S.Depth * 0.62 * std::sin(π * u) * std::pow(std::max(0.0, std::sin(π * std::pow(v, 0.72))), 0.8) * Lee;
                const Axis3  p = ((a * (1.0 - u) + b * u) * (1.0 - v) + (d * (1.0 - u) + c * u) * v) + n * (Belly / l);
                const bool   Head = j == 0u && !Ensign, Luff = i == 0u && (S.Category == SailCategory::Gaff || Ensign), Foot = j == N - 1u && !Ensign && (S.Category == SailCategory::Lateen || S.Category == SailCategory::Stay || i == 0u || i == N - 1u);
                const bool   Pinned = Head || Luff || Foot;
                const uint32_t Point = Body.AppendMassPoint(static_cast<float>(p.X), static_cast<float>(p.Y), static_cast<float>(p.Z), Pinned ? 0.0f : Inverse, 0.05f, 0.0f);
                if (Pinned) Seats.push_back({ Point, Head ? S.HeadCells[static_cast<std::size_t>(RoundHalfUp(u * static_cast<double>(S.HeadCells.size() - 1u)))] : Luff || i == 0u ? S.Cells[3] : S.Cells[2], p, true });
            }
        }
        const auto Link = [&](uint32_t p, uint32_t q, double Long, float Stiffness, float Share)
        {
            DistanceConstraintEntry Entry {};
            Entry.PointA           = p;
            Entry.PointB           = q;
            Entry.RestLength       = static_cast<float>(std::max(1.0e-4, Long));
            Entry.Stiffness        = Stiffness;
            Entry.CompressionShare = Share;
            Body.DistanceConstraints.push_back(Entry);
            Body.DistanceDuals.push_back(0.0f);
        };
        const auto Curl = [&](uint32_t p, uint32_t q, double Long)
        {
            Body.BendConstraints.push_back({ p, q, static_cast<float>(std::max(1.0e-4, Long)), CurlStiffness });
            Body.BendDuals.push_back(0.0f);
        };
        for (uint32_t j = 0u; j < N; ++j)
        {
            for (uint32_t i = 0u; i < N; ++i)
            {
                const uint32_t k = j * N + i;
                const double   w = ((Wt + ((Wb - Wt) * j) / (N - 1.0)) / (N - 1.0)) * (j == 0u ? 1.0 : Full), h = ((Hl + ((Hr - Hl) * i) / (N - 1.0)) / (N - 1.0)) * Full, Bias = std::hypot(w, h);
                if (i + 1u < N) Link(k, k + 1u, w, WarpStiffness, FoldShare);
                if (j + 1u < N) Link(k, k + N, h, WarpStiffness, FoldShare);
                if (i + 1u < N && j + 1u < N)
                {
                    Link(k, k + N + 1u, Bias, BiasStiffness, 1.0f);
                    Link(k + 1u, k + N, Bias, BiasStiffness, 1.0f);
                }
                if (i + 2u < N) Curl(k, k + 2u, w * 2.0);
                if (j + 2u < N) Curl(k, k + 2u * N, h * 2.0);
            }
        }
        ClothSheetAttachment Sheet {};
        Sheet.Columns             = N;
        Sheet.Rows                = N;
        Sheet.PressureCoefficient = static_cast<float>(PressureGain);
        Sheet.PanelAreaM2         = static_cast<float>(Cloth);
        Sheet.FlutterSpeedMps     = Ensign ? 2.6f : 0.9f;
        Sheet.FlutterRate         = Ensign ? 9.0f : 5.1f;
        Sheet.FlutterPhase        = static_cast<float>(s);
        Body.ClothSheets.push_back(Sheet);
        Sheets.push_back(std::move(Body));
        Pins.push_back(std::move(Seats));
    }
    Cordage.PresetId        = "vessel_cordage";
    Cordage.PresetKind      = DeformablePresetKind::CablesChains;
    Cordage.GroundY         = -1.0e6f;
    Cordage.Collider.Active = false;
    for (std::size_t s = 0u; s < Sheets.size(); ++s)
    {
        for (std::size_t k = 0u; k < Total; ++k)
        {
            for (std::size_t c = 0u; c < 3u; ++c) Points[(s * Total + k) * 4u + c] = Sheets[s].Positions[k * 3u + c];
            Points[(s * Total + k) * 4u + 3u] = 1.0f;
        }
    }
    for (uint32_t i = 0u; i < Package.Strands.size(); ++i)
    {
        const StrandEntry& S = Package.Strands[i];
        HangStrand(i, S.A, S.B, S.Slack, 1.0f);
        float* Tail = &StrandLanes[(static_cast<std::size_t>(i) * (StrandPoints + 1u) + StrandPoints) * 4u];
        Tail[0] = static_cast<float>(S.CellA);
        Tail[1] = static_cast<float>(S.Radius);
        Tail[2] = static_cast<float>(S.Order);
        Tail[3] = 0.0f;
    }
}

// Parabolic sag of the same arc length as the slack rope.
void RiggingDynamics::HangStrand(uint32_t Strand, const Axis3& A, const Axis3& B, double Slack, float Marker)
{
    const double Long = Distance(A, B), Flat = std::hypot(A.X - B.X, A.Y - B.Y) / std::max(1.0e-3, Long), Sag = Long * std::sqrt((3.0 * Slack) / 8.0) * (0.15 + 0.85 * Flat);
    float* Out = &StrandLanes[static_cast<std::size_t>(Strand) * (StrandPoints + 1u) * 4u];
    for (uint32_t k = 0u; k < StrandPoints; ++k)
    {
        const double s = k / (StrandPoints - 1.0);
        const Axis3  p = Between(A, B, s);
        Out[k * 4u]      = static_cast<float>(p.X);
        Out[k * 4u + 1u] = static_cast<float>(p.Y);
        Out[k * 4u + 2u] = static_cast<float>(p.Z - 4.0 * Sag * s * (1.0 - s));
        Out[k * 4u + 3u] = Marker;
    }
}

void RiggingDynamics::CarrySheets()
{
    for (std::size_t s = 0u; s < Sheets.size(); ++s)
    {
        const RigidPlacement& Seat = (*Placement)[Vessel->Sails[s].HeadCells.front()];
        DeformableBody&       Body = Sheets[s];
        for (std::size_t k = 0u; k < Total; ++k)
        {
            const Axis3 P = Seat.Locate({ Body.Positions[k * 3u], Body.Positions[k * 3u + 1u], Body.Positions[k * 3u + 2u] });
            for (std::size_t c = 0u; c < 3u; ++c) Body.Positions[k * 3u + c] = Points[(s * Total + k) * 4u + c] = static_cast<float>(P[static_cast<int>(c)]);
        }
        std::fill(Body.Velocities.begin(), Body.Velocities.end(), 0.0f);
    }
}

void RiggingDynamics::Release(const std::function<bool(uint32_t)>& Lost)
{
    for (std::size_t s = 0u; s < Sheets.size(); ++s)
    {
        const float Inverse = 1.0f / static_cast<float>(CanvasMassPerM2 * Sheets[s].ClothSheets.front().PanelAreaM2 + PointHardware);
        for (SheetPin& Pin : Pins[s])
        {
            if (!Pin.Live || !Lost(Pin.Cell)) continue;
            Pin.Live = false;
            Sheets[s].InverseMass[Pin.Point] = Inverse;
        }
    }
}

void RiggingDynamics::Step(double Δt, double Time, const Fluid::OceanSpectrum* Sea, double ExtraDamping)
{
    if (Δt <= 0.0) return;
    StepSheets(Δt, Time, Sea, ExtraDamping);
    StepStrands(Δt, Sea);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CANVAS
//------------------------------------------------------------------------------------------------------------------------

void RiggingDynamics::StepSheets(double Δt, double Time, const Fluid::OceanSpectrum* Sea, double ExtraDamping)
{
    DeformableSimulationConfiguration Settings {};
    Settings.Substeps         = 6u;
    Settings.GravityY         = -9.81f;
    Settings.StretchStiffness = 1200.0f; // Neutral multiplier: stiffness is given per constraint
    Settings.BendStiffness    = 1.0f;
    Settings.UpAxisOrdinal    = 2u;
    Settings.MaximumSpeedMps  = 28.0f;
    Settings.SheetWindMps     = { static_cast<float>(Wind.X), static_cast<float>(Wind.Y), static_cast<float>(Wind.Z) };
    Settings.GustShare        = static_cast<float>(Gust);
    DeformableExternalCoupling Coupling {};
    if (Ground) Coupling.GroundHeight = [this](float x, float y) { return static_cast<float>(Ground(x, y)); };
    if (Sea)
    {
        Coupling.WaterHeight  = [Sea](float x, float y) { return static_cast<float>(Sea->Height(x, y)); };
        Coupling.WaterCeiling = static_cast<float>(Sea->Level + 1.5);
    }
    CanvasLoadN = 0.0;
    for (std::size_t s = 0u; s < Sheets.size(); ++s)
    {
        DeformableBody& Body = Sheets[s];
        for (const SheetPin& Pin : Pins[s])
        {
            if (!Pin.Live) continue;
            const Axis3 P = (*Placement)[Pin.Cell].Locate(Pin.Rest);
            for (std::size_t c = 0u; c < 3u; ++c) Body.Positions[Pin.Point * 3u + c] = static_cast<float>(P[static_cast<int>(c)]);
        }
        const bool Ensign = Vessel->Sails[s].Category == SailCategory::Ensign;
        Settings.Damping  = static_cast<float>(std::exp(-(Ensign ? 0.25 : 0.7 + ExtraDamping) * Δt));
        CanvasLoadN += XpbdConstraintSolver::Step(Body, static_cast<float>(Δt), Settings, static_cast<float>(Time), 0.0f, &Coupling).TotalNormalImpulse / Δt;
        for (std::size_t k = 0u; k < Total; ++k)
        {
            for (std::size_t c = 0u; c < 3u; ++c) Points[(s * Total + k) * 4u + c] = Body.Positions[k * 3u + c];
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CORDAGE
//------------------------------------------------------------------------------------------------------------------------

void RiggingDynamics::Sever(uint32_t Strand, double At)
{
    const StrandEntry& S = Vessel->Strands[Strand];
    if (Severed[Strand] || S.Category == StrandCategory::Ratline) return;
    ++PartedCount;
    Severed[Strand]  = 1u;
    Straying[Strand] = 0u;
    StrandsChanged   = true;
    float* Lane = &StrandLanes[static_cast<std::size_t>(Strand) * (StrandPoints + 1u) * 4u];
    const double Link = Distance(S.A, S.B) / (StrandPoints - 1.0);
    PartedRope Rope { Strand, Cordage.PointCount, At <= 0.5 };
    for (uint32_t k = 0u; k < StrandPoints; ++k)
    {
        Axis3 P { Lane[k * 4u], Lane[k * 4u + 1u], Lane[k * 4u + 2u] };
        if (Lane[k * 4u + 3u] < 1.5f) P = (*Placement)[S.CellA].Locate(P);
        const bool Held = k == (Rope.HoldNear ? 0u : StrandPoints - 1u);
        Cordage.AppendMassPoint(static_cast<float>(P.X), static_cast<float>(P.Y), static_cast<float>(P.Z), Held ? 0.0f : 1.0f, static_cast<float>(S.Radius), 0.0f);
        Lane[k * 4u + 3u] = 2.0f;
        if (k == 0u) continue;
        DistanceConstraintEntry Entry {};
        Entry.PointA           = Rope.FirstPoint + k - 1u;
        Entry.PointB           = Rope.FirstPoint + k;
        Entry.RestLength       = static_cast<float>(std::max(1.0e-3, Link));
        Entry.Stiffness        = 2.0e6f;
        Entry.CompressionShare = 0.0f; // Pulls, never pushes
        Cordage.DistanceConstraints.push_back(Entry);
        Cordage.DistanceDuals.push_back(0.0f);
    }
    Parted.push_back(Rope);
}

void RiggingDynamics::Reattach(std::span<const uint32_t> BodyOfCell)
{
    for (uint32_t i = 0u; i < Vessel->Strands.size(); ++i)
    {
        const StrandEntry& S = Vessel->Strands[i];
        if (Severed[i]) continue;
        const bool Parting = BodyOfCell[S.CellA] != BodyOfCell[S.CellB];
        if (S.Category == StrandCategory::Ratline)
        {
            const std::size_t p = static_cast<std::size_t>(S.LinkA), q = static_cast<std::size_t>(S.LinkB);
            if (Severed[p] || Severed[q] || Parting || Straying[p] || Straying[q]) Straying[i] = 1u;
        }
        else if (Parting) Straying[i] = 1u;
    }
    StrandsChanged = true;
}

void RiggingDynamics::StepStrands(double Δt, const Fluid::OceanSpectrum* Sea)
{
    bool Moving = !Parted.empty();
    for (uint32_t i = 0u; i < Vessel->Strands.size(); ++i)
    {
        if (!Straying[i]) continue;
        Moving = true;
        const StrandEntry& S = Vessel->Strands[i];
        const auto EndsOf = [&](const StrandEntry& T) { return std::pair { (*Placement)[T.CellA].Locate(T.A), (*Placement)[T.CellB].Locate(T.B) }; };
        if (S.Category == StrandCategory::Ratline)
        {
            const std::size_t p = static_cast<std::size_t>(S.LinkA), q = static_cast<std::size_t>(S.LinkB);
            if (Severed[p] || Severed[q]) // A ladder step falls with its shroud
            {
                StrandLanes[(static_cast<std::size_t>(i) * (StrandPoints + 1u) + StrandPoints) * 4u + 3u] = 1.0f;
                Straying[i] = 0u;
                continue;
            }
            const auto [Pa, Pb] = EndsOf(Vessel->Strands[p]);
            const auto [Qa, Qb] = EndsOf(Vessel->Strands[q]);
            HangStrand(i, Between(Pa, Pb, S.LinkShare), Between(Qa, Qb, S.LinkShare), S.Slack, 2.0f);
            continue;
        }
        const auto [A, B] = EndsOf(S);
        const double Long = Distance(S.A, S.B), Now = Distance(A, B);
        if (Now > Long * (S.Category == StrandCategory::Shroud || S.Category == StrandCategory::Stay ? 1.055 : 1.11 + S.Slack)) // Hemp parts near 5–11 % elongation
        {
            Sever(i, std::fmod(i * 0.618, 1.0));
            continue;
        }
        HangStrand(i, A, B, std::min(0.6, std::max(S.Slack, 1.0 - Now / Long)), 2.0f);
    }
    StrandsChanged = StrandsChanged || Moving;
    if (Parted.empty()) return;

    DeformableSimulationConfiguration Settings {};
    Settings.Substeps         = 6u;
    Settings.GravityY         = -9.81f;
    Settings.StretchStiffness = 1200.0f;
    Settings.BendStiffness    = 0.0f;
    Settings.UpAxisOrdinal    = 2u;
    Settings.MaximumSpeedMps  = 20.0f;
    Settings.Damping          = static_cast<float>(std::exp(-0.9 * Δt));
    DeformableExternalCoupling Coupling {};
    if (Ground) Coupling.GroundHeight = [this](float x, float y) { return static_cast<float>(Ground(x, y)); };
    if (Sea)
    {
        Coupling.WaterHeight  = [Sea](float x, float y) { return static_cast<float>(Sea->Height(x, y, 1)); };
        Coupling.WaterCeiling = static_cast<float>(Sea->Level + 1.0);
        Coupling.WaterDrag    = 4.0f;
        Coupling.WaterLift    = 10.2f;
    }
    for (const PartedRope& Rope : Parted)
    {
        const StrandEntry& S = Vessel->Strands[Rope.Strand];
        const Axis3 P = Rope.HoldNear ? (*Placement)[S.CellA].Locate(S.A) : (*Placement)[S.CellB].Locate(S.B);
        const std::size_t o = (Rope.FirstPoint + (Rope.HoldNear ? 0u : StrandPoints - 1u)) * 3u;
        for (std::size_t c = 0u; c < 3u; ++c) Cordage.Positions[o + c] = static_cast<float>(P[static_cast<int>(c)]);
    }
    for (std::size_t k = 0u; k < Cordage.PointCount; ++k) // Light ropes stream a little downwind
    {
        if (Cordage.InverseMass[k] <= 0.0f) continue;
        Cordage.Velocities[k * 3u]      += static_cast<float>(Wind.X * 0.08 * Δt);
        Cordage.Velocities[k * 3u + 1u] += static_cast<float>(Wind.Y * 0.08 * Δt);
    }
    (void)XpbdConstraintSolver::Step(Cordage, static_cast<float>(Δt), Settings, 0.0f, 0.0f, &Coupling);
    for (const PartedRope& Rope : Parted)
    {
        float* Lane = &StrandLanes[static_cast<std::size_t>(Rope.Strand) * (StrandPoints + 1u) * 4u];
        for (uint32_t k = 0u; k < StrandPoints; ++k)
        {
            for (uint32_t c = 0u; c < 3u; ++c) Lane[k * 4u + c] = Cordage.Positions[(Rope.FirstPoint + k) * 3u + c];
        }
    }
}

} // namespace Frontier::SimulationSpace::Deformable
