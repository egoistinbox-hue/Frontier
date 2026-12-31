/*============================================================================================================================================
                                                         SHIPWRIGHTVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Proves the vessel module end to end: construction, splintering, the extended Jolt runner, live and offline destruction, canvas and prebaked wrecks

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"
#include "Engine/SimulationSpace/StructuralSpace/BakedEventPlayback.h"
#include "Engine/SimulationSpace/StructuralSpace/PrebakedWreck.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDestruction.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselStructure.h"

#include <chrono>
#include <cstdio>
#include <cstring>
#include <set>
#include <string>

using namespace Frontier;
using namespace Frontier::GeometrySpace::Nautical;
using namespace Frontier::SimulationSpace;
using namespace Frontier::SimulationSpace::StructuralSpace;
using Mathematics::Axis3D;

namespace
{

int CheckCount = 0, FailureCount = 0;

void Expect(bool Condition, const std::string& Claim)
{
    ++CheckCount;
    if (Condition) return;
    ++FailureCount;
    std::printf("  FAILED  %s\n", Claim.c_str());
}

[[nodiscard]] double Elapsed(std::chrono::steady_clock::time_point Start) { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Start).count(); }

[[nodiscard]] bool QueryFinite(const std::vector<RigidPlacement>& Placement)
{
    return std::all_of(Placement.begin(), Placement.end(), [](const RigidPlacement& P) { return std::isfinite(P.Shift.X + P.Shift.Y + P.Shift.Z + P.Turn.X + P.Turn.Y + P.Turn.Z + P.Turn.W); });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENGINE EXTENSIONS
//------------------------------------------------------------------------------------------------------------------------

void ValidatePhysicsExtension()
{
    std::printf("\n[1] Extended Jolt layer\n");
    PhysicsSpace::PhysicsSimulationParameters Settings {};
    Settings.GravityMps2 = { 0.0f, 0.0f, 0.0f };
    PhysicsSpace::PhysicsExtension Physics(Settings);
    Expect(Physics.Initialize(), "physics initializes");
    const auto Cube = [](Axis3D Centre) { std::vector<Axis3D> Out; for (const float x : { -0.5f, 0.5f }) for (const float y : { -0.5f, 0.5f }) for (const float z : { -0.5f, 0.5f }) Out.push_back(Centre + Axis3D { x, y, z }); return Out; };
    // Two equal cubes, one nine times heavier: the shared centre of mass must sit nine tenths of the way toward it
    const std::array<PhysicsSpace::CollisionHullToken, 2u> Hulls { Physics.IssueCollisionHull(Cube({ -2.0f, 0.0f, 0.0f }), 100.0f), Physics.IssueCollisionHull(Cube({ 2.0f, 0.0f, 0.0f }), 900.0f) };
    PhysicsSpace::RigidBodyDescriptor Desc {};
    Desc.ExplicitMassKg      = 1000.0f;
    Desc.LinearDamping       = 0.0f;
    Desc.AngularDamping      = 0.0f;
    Desc.AngularVelocity     = { 0.0f, 0.0f, 2.0f };
    Desc.Shape.ShapeCategory = PhysicsSpace::CollisionShapeCategory::CompoundHull;
    Desc.Shape.CompoundHulls = Hulls;
    const PhysicsSpace::RigidBodyToken Body = Physics.IssueRigidBody(Desc);
    const PhysicsSpace::RigidBodyReading Reading = Physics.InspectBodyReading(Body);
    std::printf("    compound of 100 kg and 900 kg hulls: centre of mass x = %.4f m (exact 1.6000), spin energy = %.1f J\n", Reading.CentreOfMassMeters.X, Reading.KineticEnergyJoules);
    Expect(std::abs(Reading.CentreOfMassMeters.X - 1.6f) < 1.0e-3f, "a compound keeps the mass of each hull");
    // I = sum m(1/6) + reduced mass * separation^2 = 166.7 + 90 * 16 = 1606.7, so E = 0.5 I w^2 = 3213 J
    Expect(std::abs(Reading.KineticEnergyJoules - 3213.3f) < 60.0f, "kinetic energy includes rotation");
    Expect(Physics.ReclaimCollisionHull(Hulls[0]) && !Physics.ReclaimCollisionHull(Hulls[0]), "a reclaimed hull token goes stale");

    const auto Collide = [&](uint32_t Mask)
    {
        PhysicsSpace::RigidBodyDescriptor Ball {};
        Ball.Shape.ShapeCategory = PhysicsSpace::CollisionShapeCategory::Sphere;
        Ball.Shape.RadiusMeters  = 0.5f;
        Ball.ExplicitMassKg      = 1.0f;
        Ball.LinearDamping       = 0.0f;
        Ball.PositionMeters      = { -1.5f, 40.0f, 0.0f };
        Ball.LinearVelocity      = { 4.0f, 0.0f, 0.0f };
        const PhysicsSpace::RigidBodyToken A = Physics.IssueRigidBody(Ball);
        Ball.PositionMeters  = { 0.0f, 40.0f, 0.0f };
        Ball.LinearVelocity  = {};
        Ball.CollideWithMask = Mask;
        const PhysicsSpace::RigidBodyToken B = Physics.IssueRigidBody(Ball);
        for (int i = 0; i < 60; ++i) Physics.Tick(1.0 / 60.0);
        const float Speed = Physics.InspectBodyReading(B).LinearVelocity.X;
        (void)Physics.ReclaimRigidBody(A);
        (void)Physics.ReclaimRigidBody(B);
        return Speed;
    };
    Expect(Collide(0xFFFFFFFFu) > 1.0f, "bodies with an open mask collide");
    Expect(Collide(0u) == 0.0f, "a closed CollideWithMask suppresses contact");
}

void ValidateSplintering()
{
    std::printf("\n[2] Fibrous splintering\n");
    const VesselPackage V = ConstructVessel(QueryVessel("black-covenant"));
    GeometrySpace::Fracture::FibrousSplintering Splinters { GeometrySpace::Fracture::DeterministicRandomStream(7u) };
    const auto Start = std::chrono::steady_clock::now();
    uint32_t Count = 0u;
    double   Worst = 0.0;
    for (std::size_t s = 0u; s < V.Spans.CountSpans(); s += 11u, ++Count)
    {
        std::array<std::array<double, 3u>, 2u * SectionRing::Capacity> Corners {};
        const std::size_t n = V.Spans.Sides[s];
        for (std::size_t i = 0u; i < 2u * n; ++i) { const Axis3 P = V.Spans.ReadCorner(V.Spans.Ring[s] + i); Corners[i] = { P.X, P.Y, P.Z }; }
        const auto  Solid = GeometrySpace::Fracture::FibrousSplintering::ConstructPrism({ Corners.data(), n }, { Corners.data() + n, n });
        const std::array<double, 3u> Grain { Corners[n][0] - Corners[0][0], Corners[n][1] - Corners[0][1], Corners[n][2] - Corners[0][2] };
        double Kept = 0.0;
        for (const auto& Piece : s % 2u ? Splinters.Tear(Solid, Grain) : Splinters.Shatter(Solid, Grain, 5u)) Kept += Piece.Solid.VolumeM3;
        if (Solid.VolumeM3 > 1.0e-6) Worst = std::max(Worst, std::abs(Kept - Solid.VolumeM3) / Solid.VolumeM3);
    }
    const auto& R = Splinters.InspectReceipt();
    std::printf("    %u timbers into %u pieces in %.0f ms, %.1f m2 fresh wood, total drift %.2e, worst timber %.2e\n", Count, R.PieceCount, Elapsed(Start), R.FreshAreaM2, std::abs(R.KeptVolumeM3 / R.SourceVolumeM3 - 1.0), Worst);
    Expect(std::abs(R.KeptVolumeM3 / R.SourceVolumeM3 - 1.0) < 1.0e-5, "splintering conserves volume overall");
    Expect(Worst < 0.03, "no single timber loses more than 3 percent"); // Warped planks are not perfectly convex, the clipper assumes they are
    Expect(R.PieceCount > Count * 4u, "timbers part into several strips");
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      EVERY VESSEL
//------------------------------------------------------------------------------------------------------------------------

void ValidateFleet(bool Quick)
{
    std::printf("\n[3] Every vessel: construction, floating trim, live destruction and a prebaked wreck through the same units\n");
    std::printf("    %-19s %5s %6s %7s | %6s %6s | %-19s | %-25s | %-24s\n", "vessel", "units", "joints", "tonnes", "heave", "trim", "parted amidships", "magazine", "prebaked wreck");
    Fluid::OceanSpectrum Sea;
    Sea.Configure(4.0, 0.62);
    int Number = 0;
    for (const VesselSpecification& Spec : EnumerateVessels())
    {
        if (Quick && Number++ % 5) continue;
        const VesselPackage   V = ConstructVessel(Spec), Again = ConstructVessel(Spec);
        const BondedStructure B = MeasureVessel(V);
        Expect(V.Surface.Position == Again.Surface.Position && V.Surface.Index == Again.Surface.Index, Spec.Key + ": construction is deterministic");
        Expect(*std::max_element(V.Surface.Index.begin(), V.Surface.Index.end()) < V.CountVertices() && V.CountCells() < 60000u, Spec.Key + ": indices are in range");
        Expect(std::all_of(V.Surface.Position.begin(), V.Surface.Position.end(), [](float x) { return std::isfinite(x); }), Spec.Key + ": positions are finite");
        Expect(B.Sites.size() >= 4u, Spec.Key + ": break sites are designated");

        // Undamaged she must float on her marks
        VesselDestruction Live(V, B, Sea, {}, 5);
        for (int i = 0; i < 360; ++i) Live.Advance(1.0 / 60.0);
        const RigidPlacement Rest = Live.QueryIslandPlacement(0u);
        const double Heave = Rest.Shift.Z, Trim = std::asin(Clamp(TurnVector(Rest.Turn, { 1, 0, 0 }).Z, -1.0, 1.0)) * 57.2958;
        // 📝 Small hulls rest up to about 1.3 m above the design waterline (the reference ballast rule with this panel buoyancy); see the README
        const double HeaveLimit = Spec.Length < 24.0 ? 1.6 : 0.6;
        Expect(std::abs(Heave) < HeaveLimit && std::abs(Trim) < 3.5 && Live.InspectReading().Bodies == 1u, Spec.Key + ": sound vessel floats whole and near her marks");

        // A designated break, then the sea does the rest
        Live.Break(B.Sites.front());
        const DestructionReading Parted = Live.InspectReading();
        for (int i = 0; i < 240; ++i) Live.Advance(1.0 / 60.0);
        const DestructionReading After = Live.InspectReading();
        Expect(Parted.Hulls >= 2u || Parted.Bodies >= 2u, Spec.Key + ": a designated break parts the hull");
        Expect(After.Flood > 0.02 && QueryFinite(Live.Damage.Placement), Spec.Key + ": the parted hull floods and stays finite");

        // The powder store
        VesselDestruction Lit(V, B, Sea, {}, 9);
        Lit.Blast(B.HoldPlace(), 0.8);
        const auto Start = std::chrono::steady_clock::now();
        for (int i = 0; i < 180; ++i) Lit.Advance(1.0 / 60.0);
        const double Cost = Elapsed(Start) / 180.0;
        const DestructionReading Ruin = Lit.InspectReading();
        Expect(Ruin.Bodies > 6u && Ruin.JointsParted > 60u && QueryFinite(Lit.Damage.Placement), Spec.Key + ": the magazine tears her apart and stays finite");

        // The same damage writer produces a wreck that needs no solver at all
        const WreckSpecification W = DeriveWreck(Spec, static_cast<GroundCategory>(Spec.Key.size() % 4u), 0.35 + 0.05 * static_cast<double>(Spec.Key.size() % 9u), 7 + static_cast<int64_t>(Spec.Key.size()));
        const PrebakedWreck Wreck = BakeWreck(W);
        Expect(Wreck.Surface.Index.size() > 90000u && Wreck.TimbersLost + Wreck.TimbersTorn > 50u && !Wreck.HullVertexCounts.empty(), Spec.Key + ": a wreck bakes for this vessel");
        Expect(std::all_of(Wreck.Surface.Position.begin(), Wreck.Surface.Position.end(), [](float x) { return std::isfinite(x); }), Spec.Key + ": wreck geometry is finite");
        std::printf("    %-19s %5zu %6zu %7.0f | %+5.2fm %+5.1f° | %2u bodies %2u hulls %3.0f%% | %3u bodies %4u shards %3.1fms | %5.0fk tris %4u lost\n", Spec.Key.c_str(), B.Units.size(), B.Joints.size(), B.Displacement / 1000.0, Heave, Trim, After.Bodies, After.Hulls, After.Flood * 100.0, Ruin.Bodies, Ruin.Shards, Cost, static_cast<double>(Wreck.Surface.Index.size()) / 3000.0, Wreck.TimbersLost);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     GUNNERY AND CANVAS
//------------------------------------------------------------------------------------------------------------------------

void ValidateGunnery()
{
    std::printf("\n[4] Shot, falling masts, canvas and cordage\n");
    const VesselPackage   V = ConstructVessel(QueryVessel("midnight-reckoning"));
    const BondedStructure B = MeasureVessel(V);
    Fluid::OceanSpectrum Sea;
    Sea.Configure(8.0, 0.62);
    VesselDestruction Live(V, B, Sea, {}, 3);
    Live.Rigging.Wind = { 7.0, 4.5, 0.0 };
    Live.Rigging.Gust = 0.4;
    for (int i = 0; i < 180; ++i) { Live.Advance(1.0 / 60.0); Live.Rigging.Step(1.0 / 60.0, i / 60.0, &Sea); }

    // Cloth: no thread longer than its cut length by more than a few percent, and a real belly under load
    double Stretch = 0.0, Belly = 0.0;
    constexpr std::size_t n = Deformable::RiggingDynamics::SheetSize;
    for (std::size_t s = 0u; s < V.Sails.size(); ++s)
    {
        if (V.Sails[s].Category != SailCategory::Square) continue;
        const auto At = [&](std::size_t i, std::size_t j) -> Axis3 { const float* P = &Live.Rigging.Points[(s * n * n + j * n + i) * 4u]; return { P[0], P[1], P[2] }; };
        double Length = 0.0;
        for (std::size_t i = 0u; i + 1u < n; ++i) Length += Distance(At(i, 7u), At(i + 1u, 7u));
        const double Cut = (Distance(V.Sails[s].Corners[0], V.Sails[s].Corners[1]) + Distance(V.Sails[s].Corners[3], V.Sails[s].Corners[2])) / 2.0 * 1.075;
        Stretch = std::max(Stretch, Length / Cut - 1.0);
        Belly   = std::max(Belly, Distance(At(7u, 7u), Between(At(0u, 7u), At(14u, 7u), 0.5)));
    }
    std::printf("    canvas after 3 s: load %.1f kN, longest thread %+.2f%% over its cut length, deepest belly %.2f m\n", Live.Rigging.CanvasLoadN / 1000.0, Stretch * 100.0, Belly);
    Expect(Stretch < 0.04 && Belly > 0.25 && Live.Rigging.CanvasLoadN > 2000.0, "sails fill without stretching");

    // A rolling broadside
    SeededStream R(11);
    for (int i = 0; i < 28; ++i)
    {
        const bool  High = i % 4 == 3; // Every fourth ball flies through the rig
        const Axis3 Aim { (R.NextUnit() - 0.5) * B.Length * 0.8, 0.0, High ? 12.0 + R.NextUnit() * 14.0 : 0.2 + R.NextUnit() * B.Freeboard }, From { Aim.X + R.NextSigned() * 10.0, 150.0, Aim.Z + 3.0 };
        (void)Live.Strike(From, Unit(Aim - From), 1.2);
        for (int k = 0; k < 6; ++k) { Live.Advance(1.0 / 60.0); Live.Rigging.Step(1.0 / 60.0, 3.0 + i * 0.1, &Sea); }
    }
    const DestructionReading Hit = Live.InspectReading();
    std::printf("    28 shot: %u timbers parted, %u joints, %u shards, %.1f m2 fresh wood, %zu holes in canvas\n", Hit.TimbersParted, Hit.JointsParted, Hit.Shards, Hit.FreshAreaM2, Live.CanvasHoles.size());
    Expect(Hit.TimbersParted > 150u && Hit.Shards > 100u, "shot shatters planking");
    Expect(!Live.CanvasHoles.empty(), "shot through the rig pierces canvas");

    // Cut the mainmast: it must fall, stay near the ship while hinged, and take rope with it
    const auto Main = std::find_if(B.Sites.begin(), B.Sites.end(), [](const BreakSite& S) { return S.Label == "Mainmast"; });
    Expect(Main != B.Sites.end(), "the mainmast is a designated site");
    Live.Break(*Main);
    double Lowest = 1.0;
    uint32_t Mast = 0u;
    for (uint32_t Island = 1u; Island < Live.InspectRunner().InspectIslands().size(); ++Island)
    {
        if (Live.InspectRunner().InspectIslands()[Island].MassKg > Live.InspectRunner().InspectIslands()[Mast ? Mast : 1u].MassKg || !Mast) Mast = Island;
    }
    for (int i = 0; i < 540; ++i)
    {
        Live.Advance(1.0 / 60.0);
        Live.Rigging.Step(1.0 / 60.0, 6.0 + i / 60.0, &Sea);
        Lowest = std::min(Lowest, TurnVector(Live.QueryIslandPlacement(Mast).Turn, { 0, 0, 1 }).Z);
    }
    const DestructionReading Fallen = Live.InspectReading();
    std::printf("    mainmast cut: %.0f kg of spar leans to %.0f° within 9 s, %u ropes parted\n", Live.InspectRunner().InspectIslands()[Mast].MassKg, std::acos(Clamp(Lowest, -1.0, 1.0)) * 57.2958, Fallen.RopesParted);
    Expect(Lowest < 0.6, "a cut mast topples");
    Expect(Fallen.RopesParted > 10u, "shrouds part when the mast goes");
    Expect(std::all_of(Live.Rigging.Points.begin(), Live.Rigging.Points.end(), [](float x) { return std::isfinite(x); }) && std::all_of(Live.Rigging.StrandLanes.begin(), Live.Rigging.StrandLanes.end(), [](float x) { return std::isfinite(x); }), "canvas and cordage stay finite");
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     ENGINEERING SOLVER
//------------------------------------------------------------------------------------------------------------------------

void ValidateEngineering(bool Quick)
{
    std::printf("\n[5] Offline structural solver and baked playback (Midnight Reckoning)\n");
    const VesselPackage   V = ConstructVessel(QueryVessel("midnight-reckoning"));
    const BondedStructure B = MeasureVessel(V);
    std::printf("    %-13s %9s %7s %8s %9s %8s %9s %8s\n", "event", "step us", "steps", "broken", "first s", "at rest", "closure", "wall s");
    struct Case { const char* Label; StructuralEventCategory Category; double Duration; };
    const std::vector<Case> Cases = Quick ? std::vector<Case> { { "Magazine", StructuralEventCategory::Magazine, 0.8 } }
                                          : std::vector<Case> { { "Broadside", StructuralEventCategory::Broadside, 3.0 }, { "Magazine", StructuralEventCategory::Magazine, 1.5 }, { "Back breaker", StructuralEventCategory::BackBreaker, 2.5 }, { "Reef", StructuralEventCategory::Reef, 2.0 }, { "Squall", StructuralEventCategory::Squall, 3.0 } };
    for (const Case& Entry : Cases)
    {
        const auto Start = std::chrono::steady_clock::now();
        BondedStructureSolver Solver(B, { .Category = Entry.Category, .Severity = 0.7, .Condition = 0.8, .Duration = Entry.Duration, .Seed = 4 });
        const BakedStructuralEvent Baked = Solver.Solve(60.0);
        const StructuralEventReport& R = Baked.Report;
        std::printf("    %-13s %9.1f %7u %8u %9.3f %7.0f%% %8.2f%% %8.1f\n", Entry.Label, R.Step * 1.0e6, R.Steps, R.Broken, R.FirstFailure, R.RestUse * 100.0, std::abs(R.Closure) * 100.0, Elapsed(Start) / 1000.0);
        Expect(std::abs(R.Closure) < 0.06, std::string(Entry.Label) + ": energy balance closes within 6 percent");
        Expect(R.RestUse < 0.6, std::string(Entry.Label) + ": nothing is close to failure at rest");
        Expect(R.Broken > 0u, std::string(Entry.Label) + ": the event breaks something");
        BakedEventPlayback Playback(V, B, Baked, Entry.Category == StructuralEventCategory::Magazine);
        for (int i = 0; i < 40; ++i) Playback.Advance(Entry.Duration / 40.0);
        Expect(Playback.Damage.TimbersParted > 0u && QueryFinite(Playback.Damage.Placement), std::string(Entry.Label) + ": playback tears timber at the recorded instants");
        if (Entry.Category != StructuralEventCategory::Magazine) continue;
        const PrebakedWreck Frozen = BakeEventWreck(V, B, Baked, true, "midnight-magazine");
        Expect(Frozen.Surface.Index.size() > 300000u && !Frozen.HullVertexCounts.empty(), "a solved event freezes into a prebaked wreck");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      PREBAKED SITES
//------------------------------------------------------------------------------------------------------------------------

void ValidateSites(bool Quick)
{
    std::printf("\n[6] Prebaked wrecks at designated locations\n");
    // A sloping world the registry knows nothing about
    const GroundReader World = [](double x, double y) { return 0.03 * x - 0.02 * y + 0.8 * std::sin(x * 0.05) * std::cos(y * 0.04); };
    WreckSiteRegister Register;
    const auto& Authored = EnumerateWrecks();
    for (std::size_t i = 0u; i < Authored.size(); i += Quick ? 6u : 1u) Register.DesignateSite({ Authored[i], { static_cast<double>(i) * 260.0, 0.0, 0.0 }, static_cast<double>(i) * 37.0, {} });
    const uint32_t Custom = Register.DesignateSite({ DeriveWreck(QueryVessel("storm-petrel"), GroundCategory::Beach, 0.5, 21), { 900.0, 700.0, World(900.0, 700.0) }, 74.0, World });
    PhysicsSpace::PhysicsExtension Physics;
    Expect(Physics.Initialize(), "physics initializes for the sites");
    std::printf("    %-18s %8s %6s %6s %6s %6s %8s %7s\n", "site", "tris k", "lost", "torn", "sheets", "ropes", "stream", "bake ms");
    for (uint32_t Site = 0u; Site < Register.CountSites(); ++Site)
    {
        const auto Start = std::chrono::steady_clock::now();
        const PrebakedWreck& Wreck = Register.AcquireWreck(Site);
        const double Bake = Elapsed(Start);
        std::vector<std::byte> Stream = EncodeWreck(Wreck);
        PrebakedWreck Copy {};
        Expect(DecodeWreck(Stream, Copy) && Copy.Surface.Position == Wreck.Surface.Position && Copy.Surface.Index == Wreck.Surface.Index && Copy.Canvas.size() == Wreck.Canvas.size() && Copy.Ropes.size() == Wreck.Ropes.size(), Wreck.Key + ": the stored stream restores the same wreck");
        Stream[Stream.size() / 2u] ^= std::byte { 0x10 };
        Expect(!DecodeWreck(Stream, Copy) && !DecodeWreck(std::span(Stream).first(Stream.size() / 3u), Copy), Wreck.Key + ": damaged and truncated streams are refused");
        const PhysicsSpace::RigidBodyToken Collider = Register.IssueCollider(Site, Physics);
        const RigidPlacement Seat = Register.QueryPlacement(Site);
        // Rays from straight above must meet the wreck where it was placed
        int Hits = 0;
        for (int k = -8; k <= 8; ++k)
        {
            const Axis3 Above = Seat.Locate({ Wreck.Centre.X + k * 1.4, Wreck.Centre.Y + 0.3 * k, 80.0 });
            PhysicsSpace::RayCastQuery Ray {};
            Ray.OriginMeters = NarrowAxis(Above);
            Ray.DirectionUnit = { 0.0f, 0.0f, -1.0f };
            Ray.MaxDistanceMeters = 160.0f;
            const PhysicsSpace::RayCastHitReading Hit = Physics.ExecuteRayCast(Ray);
            if (Hit.HitBody == Collider) ++Hits;
        }
        Expect(Collider.Valid() && Hits >= 5, Wreck.Key + ": the collider stands at its designated location");
        std::printf("    %-18s %8.0f %6u %6u %6zu %6zu %6.1fMB %7.0f\n", Wreck.Key.c_str(), static_cast<double>(Wreck.Surface.Index.size()) / 3000.0, Wreck.TimbersLost, Wreck.TimbersTorn, Wreck.Canvas.size(), Wreck.Ropes.size(), static_cast<double>(Stream.size()) / 1048576.0, Bake);
    }
    // The custom site has to rest on the terrain that is really there: measure every keel cell against it
    const RigidPlacement Seat = Register.QueryPlacement(Custom);
    const WreckPackage   Laid = ConstructWreck(Register.InspectSite(Custom).Specification, [&](double x, double y) { const Axis3 P = Seat.Locate({ x, y, 0.0 }); return World(P.X, P.Y) - Seat.Shift.Z; });
    double Deepest = 1.0e9;
    for (std::size_t s = 0u; s < Laid.Vessel.Spans.CountSpans(); ++s)
    {
        const std::size_t Cell = Laid.Vessel.Spans.Cell[s];
        if (Laid.Vessel.CellNames[Cell][0] != 'K') continue;
        const Axis3 P = Seat.Locate(Laid.Layout.Placement[Cell].Locate(Laid.Vessel.Spans.ReadCorner(Laid.Vessel.Spans.Ring[s])));
        const double Gap = P.Z - World(P.X, P.Y);
        Deepest = std::min(Deepest, Gap);
    }
    std::printf("    custom terrain: the keel lies %.2f m deep at its lowest (bury depth asked for: %.2f m)\n", -Deepest, Register.InspectSite(Custom).Specification.Bury);
    Expect(Deepest < -0.4 && Deepest > -5.0, "a wreck settles on designated terrain");
    const std::vector<uint32_t> Near = Register.QueryWithin({ 900.0, 690.0, 0.0 }, 120.0);
    Expect(Near.size() == 1u && Near.front() == Custom, "sites are found by location");
    const uint32_t First = 0u;
    const std::vector<std::byte> Stored = EncodeWreck(Register.AcquireWreck(First));
    Register.ReclaimWreck(First);
    Expect(!Register.QueryBaked(First) && Register.RestoreWreck(First, Stored) && Register.QueryBaked(First), "a site restores its wreck from storage without baking");
}

} // namespace

int main(int ArgumentCount, char** Arguments)
{
    std::set<std::string> Options(Arguments + 1, Arguments + ArgumentCount);
    const bool Quick = Options.contains("--quick");
    const auto Wanted = [&](const char* Suite) { return std::none_of(Options.begin(), Options.end(), [](const std::string& O) { return O.starts_with("--only="); }) || Options.contains(std::string("--only=") + Suite); };
    const auto Start = std::chrono::steady_clock::now();
    if (Wanted("physics")) ValidatePhysicsExtension();
    if (Wanted("splinter")) ValidateSplintering();
    if (Wanted("fleet")) ValidateFleet(Quick);
    if (Wanted("gunnery")) ValidateGunnery();
    if (Wanted("engineering")) ValidateEngineering(Quick);
    if (Wanted("sites")) ValidateSites(Quick);
    std::printf("\n%d of %d checks passed in %.1f s\n", CheckCount - FailureCount, CheckCount, Elapsed(Start) / 1000.0);
    return FailureCount ? 1 : 0;
}
