/*============================================================================================================================================
                                                          VESSELDESTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Damage, island separation, hydrostatic loads and shard flight around the shared Jolt fracture runner

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/VesselDestruction.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselStructure.h"

#include <algorithm>
#include <chrono>
#include <numeric>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;
using Mathematics::Axis3D;

namespace
{

[[nodiscard]] Turn4 WidenTurn(const PhysicsSpace::RigidOrientationQuaternion& Q) noexcept { return { Q.X, Q.Y, Q.Z, Q.W }; }
[[nodiscard]] double SignOf(double x) noexcept { return x < 0.0 ? -1.0 : x > 0.0 ? 1.0 : 0.0; }

} // namespace

VesselDestruction::VesselDestruction(const VesselPackage& Package, const BondedStructure& Bonded, const Fluid::OceanSpectrum& Ocean, const RigidPlacement& Start, int64_t Seed)
    : Damage(Package, Seed), Rigging(Package, Damage.Placement), Vessel(&Package), Structure(&Bonded), Sea(&Ocean), Random(Seed), Health(Bonded.Joints.size(), 1.0), Alive(Bonded.Joints.size(), 1u), HoldVolume((Bonded.Displacement / SeaDensity) * 1.75)
{
    PhysicsSpace::FractureSimulationParameters Settings {};
    Settings.BondingMode       = PhysicsSpace::FractureBondingMode::CohesiveIslands;
    Settings.GroundEnabled     = false;
    Settings.FixedStepHz       = static_cast<float>(1.0 / FixedStep);
    Settings.SolidWorldOffsetM = NarrowAxis(Start.Shift);
    Settings.SolidOrientation  = { static_cast<float>(Start.Turn.X), static_cast<float>(Start.Turn.Y), static_cast<float>(Start.Turn.Z), static_cast<float>(Start.Turn.W) };
    Settings.LinearDamping     = 0.0f; // Water and air drag are applied per panel
    Settings.AngularDamping    = 0.3f;
    Settings.Friction          = 0.5f;
    Settings.Restitution       = 0.05f;
    Settings.SpareBodyCount    = VesselDamage::DebrisCapacity + 256u;
    const std::vector<std::vector<Axis3>> Points = GatherUnitPoints(Package, Bonded);
    (void)Runner.LoadPartitionResult(ConvertToPartition(Bonded, Points), Settings);
    Conditions.resize(Runner.InspectIslands().size());
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island) AssessIsland(Island);
    Damage.ReleaseDebris = [this](const DebrisRelease& Piece) { LaunchShard(Piece); };
    WritePlacements();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         ISLANDS
//------------------------------------------------------------------------------------------------------------------------

RigidPlacement VesselDestruction::QueryIslandPlacement(uint32_t Island) const
{
    const PhysicsSpace::FractureIslandReading& B = Runner.InspectIslands()[Island];
    return { WidenTurn(B.Orientation), WidenAxis(B.PositionMeters) };
}

Axis3 VesselDestruction::Locate(uint32_t Island, const Axis3& Rest) const { return QueryIslandPlacement(Island).Locate(Rest); }

Axis3 VesselDestruction::Localize(uint32_t Island, const Axis3& World) const
{
    const RigidPlacement Seat = QueryIslandPlacement(Island);
    return TurnVector(TurnInverse(Seat.Turn), World - Seat.Shift);
}

Axis3 VesselDestruction::VelocityAt(uint32_t Island, const Axis3& World) const
{
    const PhysicsSpace::FractureIslandReading& B = Runner.InspectIslands()[Island];
    return WidenAxis(B.LinearVelocity) + Cross(WidenAxis(B.AngularVelocity), World - WidenAxis(B.CentreOfMass));
}

Axis3 VesselDestruction::RestCentreOf(uint32_t Island) const
{
    Axis3  Total {};
    double Mass = 0.0;
    for (const uint32_t u : Runner.InspectIslands()[Island].Fragments)
    {
        Total = Total + Structure->Units[u].Centre * Structure->Units[u].Mass;
        Mass += Structure->Units[u].Mass;
    }
    return Total * (1.0 / std::max(1.0, Mass));
}

void VesselDestruction::AssessIsland(uint32_t Island)
{
    const auto& Units = Runner.InspectIslands()[Island].Fragments;
    Conditions[Island].Hull = std::count_if(Units.begin(), Units.end(), [&](uint32_t u) { return Structure->Units[u].Region == StructuralRegion::Skin; }) > 28;
}

uint32_t VesselDestruction::QueryMainIsland() const
{
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island)
    {
        if (Conditions[Island].Hull) return Island;
    }
    return 0u;
}

void VesselDestruction::KillJoint(uint32_t Joint, double Violence)
{
    if (!Alive[Joint]) return;
    Alive[Joint] = 0u;
    Runner.BreakBond(Joint);
    Damage.PartJoint(Structure->Joints[Joint], Violence);
}

// Let the runner split its bodies, then give every released piece the character the break implies.
void VesselDestruction::SeparateIslands(double Violence)
{
    std::vector<Axis3> Before;
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island) Before.push_back(RestCentreOf(Island));
    const std::vector<PhysicsSpace::FractureSplitEntry> Splits = Runner.SeparateIslands();
    if (Splits.empty()) return;
    const auto& Islands = Runner.InspectIslands();
    Conditions.resize(Islands.size());
    for (const PhysicsSpace::FractureSplitEntry& Split : Splits)
    {
        std::vector<uint32_t> Pieces { Split.SourceIsland };
        Pieces.insert(Pieces.end(), Split.Released.begin(), Split.Released.end());
        const IslandCondition Source = Conditions[Split.SourceIsland];
        for (const uint32_t Island : Pieces)
        {
            Conditions[Island].Flood = Source.Flood;
            AssessIsland(Island);
            Conditions[Island].Leak = Conditions[Island].Hull ? Source.Leak : 0.0;
        }
        const auto HullCount = std::count_if(Pieces.begin(), Pieces.end(), [&](uint32_t Island) { return Conditions[Island].Hull; });
        for (const uint32_t Island : Pieces)
        {
            const PhysicsSpace::FractureIslandReading& Body = Islands[Island];
            const Turn4 q = WidenTurn(Body.Orientation);
            Axis3 v = WidenAxis(Body.LinearVelocity), w = WidenAxis(Body.AngularVelocity);
            if (Conditions[Island].Hull)
            {
                if (HullCount < 2) continue;
                const double Ahead = SignOf(RestCentreOf(Island).X - Before[Split.SourceIsland].X);
                Conditions[Island].Leak = std::max(Conditions[Island].Leak, 0.045 + 0.05 * Random.NextUnit());
                v = v + TurnVector(q, { Ahead * 0.5 * Violence, 0.0, 0.0 });
                w = w + TurnVector(q, { Random.NextSigned() * 0.05, Ahead * 0.05, 0.0 });
            }
            else if (Island == Split.SourceIsland) continue;
            else if (std::any_of(Body.Fragments.begin(), Body.Fragments.end(), [&](uint32_t u) { return Structure->Units[u].Region == StructuralRegion::Mast; }))
            {
                // The last fibres hold the foot of a falling mast until it lies nearly flat
                double  z = 1.0e9;
                int64_t Foot = -1;
                for (uint32_t b = 0u; b < Alive.size(); ++b)
                {
                    const StructuralJoint& J = Structure->Joints[b];
                    if (Alive[b] || J.Place.Z >= z || Structure->Units[J.A].Region != StructuralRegion::Mast || (Runner.QueryIslandOf(J.A) == Island) == (Runner.QueryIslandOf(J.B) == Island)) continue;
                    z    = J.Place.Z;
                    Foot = b;
                }
                if (Foot >= 0)
                {
                    const StructuralJoint& J = Structure->Joints[static_cast<std::size_t>(Foot)];
                    const uint32_t Host = Runner.QueryIslandOf(J.A) == Island ? Runner.QueryIslandOf(J.B) : Runner.QueryIslandOf(J.A);
                    PhysicsSpace::ConstraintDescriptor Pivot {};
                    Pivot.Category          = PhysicsSpace::ConstraintCategory::Point;
                    Pivot.FirstBody         = Islands[Host].Token;
                    Pivot.SecondBody        = Body.Token;
                    Pivot.AnchorWorldMeters = NarrowAxis(Locate(Host, J.Place));
                    Conditions[Island].Hinge     = Runner.AccessPhysics().IssueConstraint(Pivot);
                    Conditions[Island].HingeLife = 5.0;
                    Conditions[Island].HingeHost = Host;
                }
                w = w + Cross(Axis3 { 0.0, 0.0, 1.0 }, Unit({ 0.35 + Random.NextSigned() * 0.5, 0.9, 0.0 })) * 0.16;
            }
            else
            {
                const double x = Random.NextSigned() * Violence, y = Random.NextSigned() * Violence;
                v = v + Axis3 { x, y, 0.4 * Violence };
            }
            Runner.AssignIslandVelocity(Island, NarrowAxis(v), NarrowAxis(w));
        }
    }
    std::vector<uint32_t> BodyOfCell(Structure->UnitOfCell.size());
    for (std::size_t c = 0u; c < BodyOfCell.size(); ++c) BodyOfCell[c] = Runner.QueryIslandOf(Structure->UnitOfCell[c]);
    WritePlacements();
    Rigging.Reattach(BodyOfCell);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         DAMAGE
//------------------------------------------------------------------------------------------------------------------------

// First unit met by a world-space ray.
std::optional<TraceHit> VesselDestruction::Trace(const Axis3& From, const Axis3& D) const
{
    double Best = 1.0e9;
    std::optional<TraceHit> Hit;
    const auto& Islands = Runner.InspectIslands();
    for (uint32_t Island = 0u; Island < Islands.size(); ++Island)
    {
        const RigidPlacement Seat = QueryIslandPlacement(Island);
        for (const uint32_t u : Islands[Island].Fragments)
        {
            const Axis3  d = Seat.Locate(Structure->Units[u].Centre) - From;
            const double t = Dot(d, D);
            if (t < 0.5 || t > Best + 1.0) continue;
            const double Off = std::sqrt(std::max(0.0, Dot(d, d) - t * t)), r = std::min(1.1, Structure->Units[u].Reach * 0.85);
            if (Off >= r) continue;
            const double h = t - std::sqrt(r * r - Off * Off) * 0.4;
            if (h >= Best) continue;
            Best = h;
            Hit  = TraceHit { u, Island, {} };
        }
    }
    if (!Hit) return Hit;
    Hit->Place = Offset(From, D, Best);
    const StructuralUnit& U = Structure->Units[Hit->Unit];
    if (U.PanelArea > 0.0) // The planking itself stops the ray, not the centre of its unit
    {
        const RigidPlacement Seat = QueryIslandPlacement(Hit->Island);
        const Axis3  n = TurnVector(Seat.Turn, U.PanelNormal);
        const double k = Dot(D, n);
        if (std::abs(k) > 0.15)
        {
            const double t = Dot(Seat.Locate(U.Centre) - From, n) / k;
            if (t > 0.0 && std::abs(t - Best) < 2.5) Hit->Place = Offset(From, D, t);
        }
    }
    return Hit;
}

std::optional<Axis3> VesselDestruction::Strike(const Axis3& From, const Axis3& D, double Energy)
{
    const std::optional<TraceHit> Hit = Trace(From, D);
    PierceCanvas(From, D);
    if (!Hit)
    {
        if (D.Z >= -0.01) return {};
        const Axis3 P = Offset(From, D, (Sea->Level - From.Z) / D.Z);
        Effects.push_back({ EffectCategory::Splash, P, { 0.0, 0.0, 1.0 }, 1.4 });
        return P;
    }
    const Axis3 Rest = Localize(Hit->Island, Hit->Place);
    const bool  Spar = Structure->Units[Hit->Unit].Region >= StructuralRegion::Mast;
    Toss = D * 0.9;
    Kick = 3.4;
    for (uint32_t b = 0u; b < Alive.size(); ++b)
    {
        if (!Alive[b]) continue;
        const double d = Distance(Structure->Joints[b].Place, Rest);
        if (d >= 2.6) continue;
        Health[b] -= (Energy * (Spar ? 0.52 : 0.4) * std::exp(-((d / 1.25) * (d / 1.25))) * 0.8) / std::sqrt(Structure->Joints[b].Strength);
        if (Health[b] <= 0.0) KillJoint(b, 1.3);
    }
    Damage.Perforate(Rest, Spar ? 0.42 : 0.4 + 0.16 * Energy, Spar ? 0.6 : 0.85 + 0.2 * Energy, 26u);
    Damage.FreeFittings(Rest, 0.9 + Energy * 0.3, 2u);
    Runner.ApplyIslandImpulse(Hit->Island, NarrowAxis(D * (5200.0 * Energy)), NarrowAxis(Hit->Place));
    if (Structure->Units[Hit->Unit].PanelArea > 0.0) Holes.push_back({ Hit->Unit, Rest, 0.16 * Energy });
    SeparateIslands(1.0);
    Effects.push_back({ EffectCategory::Impact, Hit->Place, D * -1.0, Energy });
    Kick = 2.4;
    Toss = {};
    return Hit->Place;
}

// Shot through canvas leaves a hole in the sail it crosses.
void VesselDestruction::PierceCanvas(const Axis3& From, const Axis3& D)
{
    constexpr std::size_t n = Deformable::RiggingDynamics::SheetSize;
    for (uint32_t s = 0u; s < Vessel->Sails.size(); ++s)
    {
        double Best = 1.0e9, u = 0.0, v = 0.0;
        for (std::size_t k = 0u; k < n * n; ++k)
        {
            const float* P = &Rigging.Points[(s * n * n + k) * 4u];
            const Axis3  d = Axis3 { P[0], P[1], P[2] } - From;
            const double t = Dot(d, D), e = Dot(d, d) - t * t;
            if (t < 0.0 || e >= Best) continue;
            Best = e;
            u    = static_cast<double>(k % n) / (n - 1.0);
            v    = static_cast<double>(k / n) / (n - 1.0);
        }
        if (Best >= 0.8) continue;
        CanvasHole Hole { s, u + Random.NextSigned() * 0.02, v + Random.NextSigned() * 0.02, 0.022 + 0.03 * Random.NextUnit(), 0u };
        Hole.Seed = Random.NextBits();
        CanvasHoles.push_back(Hole);
    }
}

// The hull parts along a wandering surface, so neighbouring ribs never share one flat cut.
void VesselDestruction::Break(const BreakSite& Site)
{
    const bool Hull = Site.Category == BreakSite::SiteCategory::Hull;
    Kick = 2.2;
    if (Hull)
    {
        const int64_t Seed  = Random.NextBits();
        const auto    Ahead = [&](uint32_t u) { const Axis3& C = Structure->Units[u].Centre; return C.X - Site.X - 1.9 * FractalNoise(3.7, C.Y * 0.36, C.Z * 0.4, 2, Seed) > 0.0; };
        for (uint32_t b = 0u; b < Alive.size(); ++b)
        {
            const StructuralJoint& J = Structure->Joints[b];
            if (Alive[b] && Structure->Units[J.A].Region != StructuralRegion::Mast && Structure->Units[J.B].Region != StructuralRegion::Mast && std::abs(J.Place.X - Site.X) < 7.0 && Ahead(J.A) != Ahead(J.B)) KillJoint(b, 1.2);
        }
        Damage.FreeFittings({ Site.X, 0.0, 1.0 }, 4.2, 26u);
    }
    else for (const uint32_t b : Site.Joints) KillJoint(b, 1.4);
    SeparateIslands(1.0);
    Effects.push_back({ EffectCategory::Dust, Locate(0u, { Site.X, 0.0, Hull ? Structure->Freeboard : Structure->Joints[Site.Joints.front()].Place.Z }), { 0.0, 0.0, 1.0 }, Hull ? 2.4 : 1.0 });
    Kick = 2.4;
}

// Health falls off with distance, then every freed body is thrown outward.
void VesselDestruction::Blast(const Axis3& Rest, double Power)
{
    const Axis3  P = Locate(0u, Rest);
    const double Reach = 5.0 + 9.0 * Power;
    Toss = { 0.0, 0.0, 1.4 };
    Kick = 9.0;
    for (uint32_t b = 0u; b < Alive.size(); ++b)
    {
        if (!Alive[b]) continue;
        const Axis3  o = Structure->Joints[b].Place - Rest;
        const double d = Extent({ o.X, o.Y * 0.9, o.Z * 0.7 });
        if (d >= Reach) continue;
        Health[b] -= (1.9 * Power + 0.5) * std::pow(1.0 - d / Reach, 1.35) * (0.5 + Random.NextUnit());
        if (Health[b] <= 0.0) KillJoint(b, 2.0);
    }
    Damage.Perforate(Rest, 1.7 + 1.6 * Power, 2.6 + 2.0 * Power, 130u);
    Damage.FreeFittings(Rest, 5.0 + 5.0 * Power, 60u);
    SeparateIslands(2.0);
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island)
    {
        const PhysicsSpace::FractureIslandReading& Body = Runner.InspectIslands()[Island];
        const Axis3  d = WidenAxis(Body.CentreOfMass) - P;
        const double J = (62000.0 * Power * std::pow(static_cast<double>(Body.Fragments.size()), 0.7)) / std::max(1.5, Extent(d));
        const Axis3  v = Offset(WidenAxis(Body.LinearVelocity), Unit({ d.X, d.Y, std::abs(d.Z) + 2.5 }), std::min(26.0, J / Body.MassKg));
        Axis3 w = WidenAxis(Body.AngularVelocity);
        if (Conditions[Island].Hull) Conditions[Island].Leak = std::max(Conditions[Island].Leak, 0.03 * Power);
        else w = w + Axis3 { Random.NextSigned() * 1.4, Random.NextSigned() * 1.4, Random.NextSigned() * 1.4 };
        Runner.AssignIslandVelocity(Island, NarrowAxis(v), NarrowAxis(w));
    }
    Effects.push_back({ EffectCategory::Blast, P + Axis3 { 0.0, 0.0, Structure->Freeboard + Structure->Draft * 0.4 }, { 0.0, 0.0, 1.0 }, 1.4 + 2.6 * Power });
    Kick = 2.4;
    Toss = {};
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          CLOCK
//------------------------------------------------------------------------------------------------------------------------

void VesselDestruction::Advance(double Δt)
{
    const auto   Start = std::chrono::steady_clock::now();
    const double Slice = std::min(Δt, 1.0 / 20.0);
    for (const ShotHole& H : Holes)
    {
        const uint32_t Island = Runner.QueryIslandOf(H.Unit);
        const Axis3    P = Locate(Island, H.Rest);
        const double   Head = Sea->Height(P.X, P.Y) - P.Z;
        if (Head > 0.0) Conditions[Island].Flood = std::min(1.0, Conditions[Island].Flood + (0.6 * H.Area * std::sqrt(2.0 * Gravity * Head) * Slice) / HoldVolume);
    }
    for (IslandCondition& C : Conditions)
    {
        if (C.Hull) C.Flood = std::min(1.0, C.Flood + C.Leak * Slice * (0.35 + 0.65 * C.Flood + 0.3));
    }
    for (Accumulated += Slice; Accumulated >= FixedStep; Accumulated -= FixedStep) StepOnce();
    WritePlacements();
    StepCostMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Start).count();
}

void VesselDestruction::StepOnce()
{
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island) ApplyHydrostatics(Island);
    ReleaseHinges();
    MoveShards();
    Runner.Step(FixedStep);
}

// Per-panel hydrostatic head and slamming drag on hulls, Archimedes and quadratic drag on everything loose.
void VesselDestruction::ApplyHydrostatics(uint32_t Island)
{
    const PhysicsSpace::FractureIslandReading& Body = Runner.InspectIslands()[Island];
    const IslandCondition& C = Conditions[Island];
    const RigidPlacement Seat = QueryIslandPlacement(Island);
    const Axis3 Centre = WidenAxis(Body.CentreOfMass), v0 = WidenAxis(Body.LinearVelocity), w0 = WidenAxis(Body.AngularVelocity);
    Axis3 F {}, T {};
    const auto Add = [&](const Axis3& P, const Axis3& f)
    {
        F = F + f;
        T = T + Cross(P - Centre, f);
    };
    for (const uint32_t u : Body.Fragments)
    {
        const StructuralUnit& U = Structure->Units[u];
        const Axis3 c = Seat.Locate(U.Centre);
        if (c.Z > Sea->Level + 5.0 || (C.Hull && U.PanelArea == 0.0 && (C.Flood < 0.25 || c.Z > Sea->Level))) continue;
        const double Eta = Sea->Height(c.X, c.Y, 1);
        const Axis3  v = v0 + Cross(w0, c - Centre);
        if (C.Hull && U.PanelArea > 0.0)
        {
            const double Head = PressureHead(Eta - c.Z, U.PanelRise);
            if (Head <= 0.0) continue;
            const Axis3  m = TurnVector(Seat.Turn, U.PanelNormal);
            const double vn = Dot(v, m), p = SeaDensity * U.PanelArea * (Gravity * Head * (1.0 - 0.93 * C.Flood) + (0.55 * std::abs(vn) + 0.75) * vn * std::min(1.0, Head));
            Add(c, m * -p);
            continue;
        }
        const double r = std::max(0.35, U.Reach), Wet = Clamp((Eta - c.Z) / (2.0 * r) + 0.5, 0.0, 1.0);
        if (Wet <= 0.0) continue;
        const double k = std::min((U.Mass * 0.25) / FixedStep, 560.0 * std::max(0.12, std::pow(U.Volume, 0.667) * 2.2) * (Extent(v) + 0.4)) * Wet, Lift = SeaDensity * Gravity * U.Volume * Wet * (C.Hull ? 0.7 : 1.0);
        Add(c, { -k * v.X, -k * v.Y, Lift - k * v.Z });
    }
    Runner.ApplyIslandLoad(Island, NarrowAxis(F), NarrowAxis(T));
}

void VesselDestruction::ReleaseHinges()
{
    for (uint32_t Island = 0u; Island < Conditions.size(); ++Island)
    {
        IslandCondition& C = Conditions[Island];
        if (!C.Hinge.Valid()) continue;
        C.HingeLife -= FixedStep;
        const Axis3 Mast = TurnVector(QueryIslandPlacement(Island).Turn, { 0.0, 0.0, 1.0 }), Deck = TurnVector(QueryIslandPlacement(C.HingeHost).Turn, { 0.0, 0.0, 1.0 });
        if (C.HingeLife > 0.0 && Dot(Mast, Deck) > 0.12) continue;
        (void)Runner.AccessPhysics().ReclaimConstraint(C.Hinge);
        C.Hinge = {};
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          SHARDS
//------------------------------------------------------------------------------------------------------------------------

void VesselDestruction::LaunchShard(const DebrisRelease& Piece)
{
    const uint32_t Island = Runner.QueryIslandOf(Structure->UnitOfCell[std::min<std::size_t>(Piece.CarrierCell, Structure->UnitOfCell.size() - 1u)]);
    const Axis3    x = Locate(Island, Piece.Centre), Away = Unit(x - WidenAxis(Runner.InspectIslands()[Island].CentreOfMass));
    const double   k = Kick, Throw = k * (0.4 + Random.NextUnit()), Ax = Away.X * 2.0 * k * Random.NextUnit() + Random.NextSigned() * k, Ay = Away.Y * 2.0 * k * Random.NextUnit() + Random.NextSigned() * k, Az = k * (0.5 + 1.4 * Random.NextUnit());
    const double   Mass = std::max(0.5, Piece.Mass);
    const bool     Heavy = Mass > 60.0; // Guns, boats and casks meet the wreck; splinters only meet the sea
    PhysicsSpace::RigidBodyDescriptor Desc {};
    Desc.CollisionChannel        = static_cast<uint16_t>(PhysicsSpace::CollisionLayerChannel::FractureFragment);
    Desc.CollideWithMask         = Heavy ? (1u << static_cast<uint32_t>(PhysicsSpace::CollisionLayerChannel::StaticEnvironment)) | (1u << static_cast<uint32_t>(PhysicsSpace::CollisionLayerChannel::DynamicSolid)) : 0u;
    Desc.PositionMeters          = NarrowAxis(x);
    Desc.Orientation             = Runner.InspectIslands()[Island].Orientation;
    Desc.LinearVelocity          = NarrowAxis(VelocityAt(Island, x) + Toss * Throw + Axis3 { Ax, Ay, Az });
    Desc.AngularVelocity         = { static_cast<float>(Random.NextSigned() * 7.0), static_cast<float>(Random.NextSigned() * 7.0), static_cast<float>(Random.NextSigned() * 7.0) };
    Desc.ExplicitMassKg          = static_cast<float>(Mass);
    Desc.LinearDamping           = 0.02f;
    Desc.AllowSleep              = false;
    Desc.Shape.ShapeCategory     = PhysicsSpace::CollisionShapeCategory::Box;
    const float h = static_cast<float>(std::max(0.05, Piece.Reach * 0.32));
    Desc.Shape.HalfExtentsMeters = { h, h * 0.6f, h * 0.6f };
    Shards.push_back({ Piece.Slot, Runner.AccessPhysics().IssueRigidBody(Desc), Piece.Centre, Mass, true });
}

void VesselDestruction::MoveShards()
{
    PhysicsSpace::PhysicsExtension& Physics = Runner.AccessPhysics();
    for (FreeShard& D : Shards)
    {
        if (!D.Live) continue;
        const PhysicsSpace::RigidBodyReading B = Physics.InspectBodyReading(D.Token);
        const Axis3 x = WidenAxis(B.PositionMeters);
        if (x.Z < Sea->Level - 40.0) // Lost to the deep; the last pose stays
        {
            (void)Physics.ReclaimRigidBody(D.Token);
            D.Live = false;
            continue;
        }
        if (x.Z > Sea->Level + 3.0) continue;
        const double Eta = Sea->Height(x.X, x.Y, 1), Wet = Clamp((Eta - x.Z) / 0.4 + 0.5, 0.0, 1.0);
        if (Wet <= 0.0) continue;
        const bool Sinks = D.Mass > 200.0;
        Axis3 v = WidenAxis(B.LinearVelocity), w = WidenAxis(B.AngularVelocity);
        if (v.Z < -5.0 && (D.Mass > 30.0 || Random.NextChance(0.07))) Effects.push_back({ EffectCategory::Splash, { x.X, x.Y, Eta }, { 0.0, 0.0, 1.0 }, std::min(1.0, 0.15 + D.Mass / 900.0) });
        v = v * std::exp(-(Sinks ? 1.1 : 3.4) * Wet * FixedStep);
        v.Z += (Sinks ? (Wet > 0.5 ? 0.4 * Gravity : 0.0) : 15.0 * Wet) * FixedStep;
        w = w * std::exp(-2.5 * FixedStep);
        Physics.AssignBodyVelocity(D.Token, NarrowAxis(v), NarrowAxis(w));
    }
}

void VesselDestruction::WritePlacements()
{
    std::vector<RigidPlacement> Seats;
    for (uint32_t Island = 0u; Island < Runner.InspectIslands().size(); ++Island) Seats.push_back(QueryIslandPlacement(Island));
    for (std::size_t c = 0u; c < Structure->UnitOfCell.size(); ++c) Damage.Placement[c] = Seats[Runner.QueryIslandOf(Structure->UnitOfCell[c])];
    for (const FreeShard& D : Shards)
    {
        if (!D.Live) continue;
        const PhysicsSpace::RigidBodyReading B = Runner.InspectPhysics().InspectBodyReading(D.Token);
        const Turn4 q = WidenTurn(B.Orientation);
        Damage.Placement[D.Slot] = { q, WidenAxis(B.PositionMeters) - TurnVector(q, D.Rest) };
    }
}

DestructionReading VesselDestruction::InspectReading() const
{
    DestructionReading Out {};
    Out.Bodies        = static_cast<uint32_t>(Conditions.size());
    Out.Shards        = static_cast<uint32_t>(Shards.size());
    Out.TimbersParted = Damage.TimbersParted;
    Out.JointsParted  = static_cast<uint32_t>(std::count(Alive.begin(), Alive.end(), uint8_t { 0 }));
    Out.RopesParted   = Rigging.PartedCount;
    Out.FreshAreaM2   = Damage.InspectReceipt().FreshAreaM2;
    Out.StepCostMs    = StepCostMs;
    for (const IslandCondition& C : Conditions)
    {
        if (!C.Hull) continue;
        ++Out.Hulls;
        Out.Flood = std::max(Out.Flood, C.Flood);
    }
    return Out;
}

} // namespace Frontier::SimulationSpace::StructuralSpace
