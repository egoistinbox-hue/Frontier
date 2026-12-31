/*============================================================================================================================================
                                                             PREBAKEDWRECK.CPP
============================================================================================================================================*/
// 🧩 Wreck baking through the shared damage writer, collider extraction, the binary codec and site placement

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/PrebakedWreck.h"
#include "Engine/SimulationSpace/StructuralSpace/BakedEventPlayback.h"

#include <algorithm>
#include <cstring>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;
using Deformable::RiggingDynamics;

namespace
{

constexpr uint32_t WreckSignature = 0x4B525746u; // "FWRK"
constexpr uint32_t WreckRevision  = 1u;

// One hull per surviving cell: precise enough to walk through a breach, small enough to stay one static compound.
void GatherColliders(const VesselDamage& Damage, PrebakedWreck& Out)
{
    const VesselPackage& V = Damage.InspectVessel();
    std::vector<std::vector<Axis3>> Points(V.CountCells());
    for (uint32_t s = 0u; s < V.Spans.CountSpans(); ++s)
    {
        if (Damage.QueryRetired(s)) continue;
        for (std::size_t i = 0u; i < 2u * V.Spans.Sides[s]; ++i) Points[V.Spans.Cell[s]].push_back(Damage.Placement[V.Spans.Cell[s]].Locate(V.Spans.ReadCorner(V.Spans.Ring[s] + i)));
    }
    static const std::vector<Axis3> Fan { { 1, 0, 0 }, { -1, 0, 0 }, { 0, 1, 0 }, { 0, -1, 0 }, { 0, 0, 1 }, { 0, 0, -1 }, { 1, 1, 1 }, { 1, 1, -1 }, { 1, -1, 1 }, { 1, -1, -1 }, { -1, 1, 1 }, { -1, 1, -1 }, { -1, -1, 1 }, { -1, -1, -1 } };
    for (const std::vector<Axis3>& Cell : Points)
    {
        std::vector<Axis3> Kept;
        for (const Axis3& D : Fan)
        {
            if (Cell.empty()) break;
            const Axis3& P = *std::max_element(Cell.begin(), Cell.end(), [&](const Axis3& A, const Axis3& B) { return Dot(A, D) < Dot(B, D); });
            if (std::find(Kept.begin(), Kept.end(), P) == Kept.end()) Kept.push_back(P);
        }
        if (Kept.size() < 6u) continue;
        for (const Axis3& P : Kept) Out.HullVertices.push_back(NarrowAxis(P));
        Out.HullVertexCounts.push_back(static_cast<uint32_t>(Kept.size()));
    }
}

void GatherRigging(const VesselPackage& V, const VesselDamage& Damage, const RiggingDynamics& Rigging, PrebakedWreck& Out)
{
    constexpr std::size_t Sheet = RiggingDynamics::SheetSize * RiggingDynamics::SheetSize, Rope = RiggingDynamics::StrandPoints;
    for (std::size_t s = 0u; s < V.Sails.size(); ++s)
    {
        PrebakedSheet Entry { V.Sails[s].Tint, V.Sails[s].Tatter, {} };
        for (std::size_t k = 0u; k < Sheet; ++k) Entry.Points.insert(Entry.Points.end(), { Rigging.Points[(s * Sheet + k) * 4u], Rigging.Points[(s * Sheet + k) * 4u + 1u], Rigging.Points[(s * Sheet + k) * 4u + 2u] });
        Out.Canvas.push_back(std::move(Entry));
    }
    for (std::size_t i = 0u; i < V.Strands.size(); ++i)
    {
        const float* Lane = &Rigging.StrandLanes[i * (Rope + 1u) * 4u];
        PrebakedRope Entry { V.Strands[i].Radius, {} };
        for (std::size_t k = 0u; k < Rope; ++k)
        {
            Axis3 P { Lane[k * 4u], Lane[k * 4u + 1u], Lane[k * 4u + 2u] };
            if (Lane[k * 4u + 3u] < 1.5f) P = Damage.Placement[V.Strands[i].CellA].Locate(P); // Still in the rest space of its cell
            Entry.Points.insert(Entry.Points.end(), { static_cast<float>(P.X), static_cast<float>(P.Y), static_cast<float>(P.Z) });
        }
        Out.Ropes.push_back(std::move(Entry));
    }
}

void MeasureBounds(PrebakedWreck& Out)
{
    Out.Low  = { 1.0e9, 1.0e9, 1.0e9 };
    Out.High = { -1.0e9, -1.0e9, -1.0e9 };
    for (std::size_t i = 0u; i < Out.Surface.CountVertices(); ++i)
    {
        const Axis3 P = Out.Surface.ReadPosition(i);
        Out.Low  = { std::min(Out.Low.X, P.X), std::min(Out.Low.Y, P.Y), std::min(Out.Low.Z, P.Z) };
        Out.High = { std::max(Out.High.X, P.X), std::max(Out.High.Y, P.Y), std::max(Out.High.Z, P.Z) };
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BINARY STREAM
//------------------------------------------------------------------------------------------------------------------------

class ByteWriter
{
public:
    template <typename ScalarType> void Write(const ScalarType& Reading) requires std::is_trivially_copyable_v<ScalarType>
    {
        const std::byte* First = reinterpret_cast<const std::byte*>(&Reading);
        Bytes.insert(Bytes.end(), First, First + sizeof(ScalarType));
    }
    template <typename ScalarType> void WriteLane(const std::vector<ScalarType>& Lane) requires std::is_trivially_copyable_v<ScalarType>
    {
        Write(static_cast<uint64_t>(Lane.size()));
        const std::byte* First = reinterpret_cast<const std::byte*>(Lane.data());
        Bytes.insert(Bytes.end(), First, First + Lane.size() * sizeof(ScalarType));
    }
    void WriteText(const std::string& Text) { WriteLane(std::vector<char>(Text.begin(), Text.end())); }

    std::vector<std::byte> Bytes {};
};

class ByteReader
{
public:
    explicit ByteReader(std::span<const std::byte> Stream) : Bytes(Stream) {}
    template <typename ScalarType> void Read(ScalarType& Out) requires std::is_trivially_copyable_v<ScalarType>
    {
        if (Place + sizeof(ScalarType) > Bytes.size()) Sound = false;
        if (!Sound) return;
        std::memcpy(&Out, Bytes.data() + Place, sizeof(ScalarType));
        Place += sizeof(ScalarType);
    }
    template <typename ScalarType> void ReadLane(std::vector<ScalarType>& Out) requires std::is_trivially_copyable_v<ScalarType>
    {
        uint64_t Count = 0u;
        Read(Count);
        if (!Sound || Count > (Bytes.size() - Place) / sizeof(ScalarType))
        {
            Sound = false;
            return;
        }
        Out.resize(static_cast<std::size_t>(Count));
        std::memcpy(Out.data(), Bytes.data() + Place, Out.size() * sizeof(ScalarType));
        Place += Out.size() * sizeof(ScalarType);
    }
    void ReadText(std::string& Out) { std::vector<char> Letters; ReadLane(Letters); Out.assign(Letters.begin(), Letters.end()); }

    bool Sound = true;

private:
    std::span<const std::byte> Bytes {};
    std::size_t                Place = 0u;
};

[[nodiscard]] uint64_t HashStream(std::span<const std::byte> Bytes) noexcept // FNV-1a over 8-byte words, tail bytes last
{
    uint64_t    Hash = 0xcbf29ce484222325ull;
    std::size_t i = 0u;
    for (; i + 8u <= Bytes.size(); i += 8u)
    {
        uint64_t Word = 0u;
        std::memcpy(&Word, Bytes.data() + i, 8u);
        Hash = (Hash ^ Word) * 0x100000001b3ull;
    }
    for (; i < Bytes.size(); ++i) Hash = (Hash ^ static_cast<uint64_t>(Bytes[i])) * 0x100000001b3ull;
    return Hash;
}

// One field list drives both directions, so the writer and the reader cannot drift apart.
template <typename WreckType, typename LaneType, typename TextType, typename ScalarType>
void VisitFields(WreckType& W, const LaneType& Lane, const TextType& Text, const ScalarType& Scalar)
{
    Text(W.Key);
    Text(W.Name);
    Text(W.Vessel);
    Lane(W.Surface.Position);
    Lane(W.Surface.Normal);
    Lane(W.Surface.Tint);
    Lane(W.Surface.Grain);
    Lane(W.Surface.Edge);
    Lane(W.Surface.Mark);
    Lane(W.Surface.Cell);
    Lane(W.Surface.Index);
    Lane(W.Growth);
    Lane(W.HullVertices);
    Lane(W.HullVertexCounts);
    Scalar(W.Low);
    Scalar(W.High);
    Scalar(W.Centre);
    Scalar(W.TimbersLost);
    Scalar(W.TimbersTorn);
    Scalar(W.FittingsLost);
    Scalar(W.SectionCount);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          BAKING
//------------------------------------------------------------------------------------------------------------------------

PrebakedWreck BakeWreck(const WreckSpecification& W, const GroundReader& Terrain)
{
    const WreckPackage Built = ConstructWreck(W, Terrain);
    const WreckLayout& Plan  = Built.Layout;
    VesselDamage Damage(Built.Vessel, W.Seed);
    std::copy(Plan.Placement.begin(), Plan.Placement.end(), Damage.Placement.begin());
    // Losses first, then every ragged end is torn along its own grain
    Damage.Freshness = 1.0 - 0.86 * std::min(1.0, W.Age * 1.5);
    for (const uint32_t Span : Plan.RemovedSpans) Damage.RetireSpan(Span);
    for (const uint32_t Fitting : Plan.RemovedFittings) Damage.RetireFitting(Fitting);
    for (const TornSpan& Tear : Plan.Tears) Damage.TearSpan(Tear.Span, Tear.FarCell, Tear.TowardEnd, 0.0);

    RiggingDynamics Rigging(Built.Vessel, Damage.Placement);
    if (W.Ground != GroundCategory::Swell) Rigging.Ground = Terrain ? Terrain : ResolveGround(W.Ground, W.Seed, Built.Vessel.Spec.Length, W.Bury);
    Rigging.Wind = { 3.4, 2.0, 0.0 };
    Rigging.CarrySheets();
    for (int i = 0; i < 80; ++i) Rigging.Step(1.0 / 45.0, i / 45.0, nullptr, 2.5);

    PrebakedWreck Out {};
    Out.Key          = W.Key;
    Out.Name         = W.Name;
    Out.Vessel       = W.Vessel;
    Out.Surface      = ResolveStaticSurface(Damage);
    Out.Growth       = Plan.Growth;
    Out.Centre       = Plan.Centre;
    Out.TimbersLost  = static_cast<uint32_t>(Plan.RemovedSpans.size());
    Out.TimbersTorn  = static_cast<uint32_t>(Plan.Tears.size());
    Out.FittingsLost = static_cast<uint32_t>(Plan.RemovedFittings.size());
    Out.SectionCount = static_cast<uint32_t>(W.Cuts.size()) + 1u;
    GatherColliders(Damage, Out);
    GatherRigging(Built.Vessel, Damage, Rigging, Out);
    MeasureBounds(Out);
    return Out;
}

PrebakedWreck BakeEventWreck(const VesselPackage& Vessel, const BondedStructure& Structure, const BakedStructuralEvent& Event, bool MagazineLit, const std::string& Key)
{
    BakedEventPlayback Playback(Vessel, Structure, Event, MagazineLit);
    Playback.Skip(Playback.QueryDuration());
    for (int i = 0; i < 90; ++i) Playback.Rigging.Step(1.0 / 60.0, i / 60.0, nullptr, 1.0);
    PrebakedWreck Out {};
    Out.Key          = Key;
    Out.Name         = Vessel.Spec.Name;
    Out.Vessel       = Vessel.Spec.Key;
    Out.Surface      = ResolveStaticSurface(Playback.Damage);
    Out.TimbersTorn  = Playback.Damage.TimbersParted;
    Out.SectionCount = Event.Report.Islands;
    GatherColliders(Playback.Damage, Out);
    GatherRigging(Vessel, Playback.Damage, Playback.Rigging, Out);
    MeasureBounds(Out);
    return Out;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          CODEC
//------------------------------------------------------------------------------------------------------------------------

std::vector<std::byte> EncodeWreck(const PrebakedWreck& Wreck)
{
    ByteWriter Body;
    VisitFields(Wreck, [&](const auto& Lane) { Body.WriteLane(Lane); }, [&](const std::string& Text) { Body.WriteText(Text); }, [&](const auto& Scalar) { Body.Write(Scalar); });
    Body.Write(static_cast<uint32_t>(Wreck.Canvas.size()));
    for (const PrebakedSheet& Sheet : Wreck.Canvas)
    {
        Body.Write(Sheet.Tint);
        Body.Write(Sheet.Tatter);
        Body.WriteLane(Sheet.Points);
    }
    Body.Write(static_cast<uint32_t>(Wreck.Ropes.size()));
    for (const PrebakedRope& Rope : Wreck.Ropes)
    {
        Body.Write(Rope.Radius);
        Body.WriteLane(Rope.Points);
    }
    ByteWriter Out;
    Out.Write(WreckSignature);
    Out.Write(WreckRevision);
    Out.Write(HashStream(Body.Bytes));
    Out.Bytes.insert(Out.Bytes.end(), Body.Bytes.begin(), Body.Bytes.end());
    return Out.Bytes;
}

bool DecodeWreck(std::span<const std::byte> Bytes, PrebakedWreck& Out)
{
    ByteReader Header(Bytes);
    uint32_t Signature = 0u, Revision = 0u;
    uint64_t Hash = 0u;
    Header.Read(Signature);
    Header.Read(Revision);
    Header.Read(Hash);
    if (!Header.Sound || Signature != WreckSignature || Revision != WreckRevision || HashStream(Bytes.subspan(16u)) != Hash) return false;
    ByteReader Body(Bytes.subspan(16u));
    PrebakedWreck Wreck {};
    VisitFields(Wreck, [&](auto& Lane) { Body.ReadLane(Lane); }, [&](std::string& Text) { Body.ReadText(Text); }, [&](auto& Scalar) { Body.Read(Scalar); });
    uint32_t Count = 0u;
    Body.Read(Count);
    for (uint32_t i = 0u; Body.Sound && i < Count; ++i)
    {
        PrebakedSheet& Sheet = Wreck.Canvas.emplace_back();
        Body.Read(Sheet.Tint);
        Body.Read(Sheet.Tatter);
        Body.ReadLane(Sheet.Points);
    }
    Count = 0u;
    Body.Read(Count);
    for (uint32_t i = 0u; Body.Sound && i < Count; ++i)
    {
        PrebakedRope& Rope = Wreck.Ropes.emplace_back();
        Body.Read(Rope.Radius);
        Body.ReadLane(Rope.Points);
    }
    if (!Body.Sound) return false;
    Out = std::move(Wreck);
    return true;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SITE REGISTER
//------------------------------------------------------------------------------------------------------------------------

uint32_t WreckSiteRegister::DesignateSite(WreckSite Site)
{
    Sites.push_back(std::move(Site));
    return static_cast<uint32_t>(Sites.size()) - 1u;
}

RigidPlacement WreckSiteRegister::QueryPlacement(uint32_t Site) const { return { TurnAbout({ 0.0, 0.0, 1.0 }, Sites[Site].HeadingDegrees * π / 180.0), Sites[Site].Place }; }

const PrebakedWreck& WreckSiteRegister::AcquireWreck(uint32_t Site)
{
    const auto Found = Wrecks.find(Site);
    if (Found != Wrecks.end()) return Found->second;
    const WreckSite& Entry = Sites[Site];
    GroundReader Local {};
    if (Entry.Terrain) // Every hull section settles on the terrain that is really there
    {
        Local = [Seat = QueryPlacement(Site), Terrain = Entry.Terrain](double x, double y)
        {
            const Axis3 P = Seat.Locate({ x, y, 0.0 });
            return Terrain(P.X, P.Y) - Seat.Shift.Z;
        };
    }
    return Wrecks.emplace(Site, BakeWreck(Entry.Specification, Local)).first->second;
}

bool WreckSiteRegister::RestoreWreck(uint32_t Site, std::span<const std::byte> Bytes)
{
    PrebakedWreck Wreck {};
    if (Site >= Sites.size() || !DecodeWreck(Bytes, Wreck)) return false;
    Wrecks.insert_or_assign(Site, std::move(Wreck));
    return true;
}

std::vector<uint32_t> WreckSiteRegister::QueryWithin(const Axis3& Place, double Radius) const
{
    std::vector<uint32_t> Out;
    for (uint32_t i = 0u; i < Sites.size(); ++i)
    {
        if (Distance(Sites[i].Place, Place) <= Radius) Out.push_back(i);
    }
    std::stable_sort(Out.begin(), Out.end(), [&](uint32_t a, uint32_t b) { return Distance(Sites[a].Place, Place) < Distance(Sites[b].Place, Place); });
    return Out;
}

PhysicsSpace::RigidBodyToken WreckSiteRegister::IssueCollider(uint32_t Site, PhysicsSpace::PhysicsExtension& Physics)
{
    const PrebakedWreck& Wreck = AcquireWreck(Site);
    const RigidPlacement Seat  = QueryPlacement(Site);
    PhysicsSpace::RigidBodyDescriptor Desc {};
    Desc.MotionCategory                 = PhysicsSpace::RigidMotionCategory::Static;
    Desc.CollisionChannel               = static_cast<uint16_t>(PhysicsSpace::CollisionLayerChannel::StaticEnvironment);
    Desc.PositionMeters                 = NarrowAxis(Seat.Shift);
    Desc.Orientation                    = { static_cast<float>(Seat.Turn.X), static_cast<float>(Seat.Turn.Y), static_cast<float>(Seat.Turn.Z), static_cast<float>(Seat.Turn.W) };
    Desc.Shape.ShapeCategory            = PhysicsSpace::CollisionShapeCategory::CompoundHull;
    Desc.Shape.ConvexVertices           = Wreck.HullVertices;
    Desc.Shape.CompoundHullVertexCounts = Wreck.HullVertexCounts;
    Desc.Shape.Friction                 = 0.7f;
    return Physics.IssueRigidBody(Desc);
}

} // namespace Frontier::SimulationSpace::StructuralSpace
