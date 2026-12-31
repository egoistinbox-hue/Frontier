/*============================================================================================================================================
                                                          BAKEDEVENTPLAYBACK.CPP
============================================================================================================================================*/
// 🧩 Pose interpolation, timed fracture and light shard flight for baked events

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/BakedEventPlayback.h"

#include <algorithm>

namespace Frontier::SimulationSpace::StructuralSpace
{

using namespace GeometrySpace::Nautical;

namespace
{

[[nodiscard]] Turn4 AdvanceTurn(const Turn4& q, const Axis3& w, double Δt) noexcept
{
    return TurnUnit({ q.X + 0.5 * Δt * (w.X * q.W + w.Y * q.Z - w.Z * q.Y), q.Y + 0.5 * Δt * (w.Y * q.W + w.Z * q.X - w.X * q.Z), q.Z + 0.5 * Δt * (w.Z * q.W + w.X * q.Y - w.Y * q.X), q.W - 0.5 * Δt * (w.X * q.X + w.Y * q.Y + w.Z * q.Z) });
}

} // namespace

BakedEventPlayback::BakedEventPlayback(const VesselPackage& Vessel, const BondedStructure& Bonded, const BakedStructuralEvent& Baked, bool MagazineLit, int64_t Seed)
    : Damage(Vessel, Seed), Rigging(Vessel, Damage.Placement), Stress(Vessel.CountCells(), 0.0f), Structure(&Bonded), Event(&Baked), Random(Seed + 9), JointAlive(Bonded.Joints.size(), 1u), CellOfUnit(Bonded.Units.size(), 0u), BlastPending(MagazineLit)
{
    for (uint32_t Cell = static_cast<uint32_t>(Bonded.UnitOfCell.size()); Cell-- > 0u;) CellOfUnit[Bonded.UnitOfCell[Cell]] = Cell;
    Damage.ReleaseDebris = [this](const DebrisRelease& Piece)
    {
        const uint32_t Cell = std::min(Piece.CarrierCell, Event->CellCount - 1u);
        const double   k    = Quiet ? 0.0 : 2.6;
        FreeShard Shard {};
        Shard.Slot     = Piece.Slot;
        Shard.Rest     = Piece.Centre;
        Shard.Place    = Damage.Placement[Cell].Locate(Piece.Centre);
        Shard.Velocity = MeasureVelocity(Cell, Piece.Centre) + Axis3 { Random.NextSigned() * k, Random.NextSigned() * k, Random.NextUnit() * k * 1.4 };
        Shard.Spin     = { Random.NextSigned() * 6.0, Random.NextSigned() * 6.0, Random.NextSigned() * 6.0 };
        Shards.push_back(Shard);
    };
    WritePoses();
}

Axis3 BakedEventPlayback::MeasureVelocity(uint32_t Cell, const Axis3& Rest) const
{
    const std::size_t k = std::min<std::size_t>(Event->ReadingCount - 2u, static_cast<std::size_t>(Time * Event->Rate));
    const auto At = [&](std::size_t Reading)
    {
        const float* P = &Event->Poses[(Reading * Event->CellCount + Cell) * 7u];
        return RigidPlacement { { P[3], P[4], P[5], P[6] }, { P[0], P[1], P[2] } }.Locate(Rest);
    };
    return (At(k + 1u) - At(k)) * Event->Rate;
}

void BakedEventPlayback::Advance(double Δt) { Run(std::min(QueryDuration(), Time + Δt), Δt); }

void BakedEventPlayback::Skip(double To)
{
    Quiet = true;
    Run(std::min(QueryDuration(), To), 0.0);
    Quiet = false;
}

void BakedEventPlayback::WritePoses()
{
    const double      f = std::min(Event->ReadingCount - 1.0, Time * Event->Rate);
    const std::size_t a = static_cast<std::size_t>(f), b = std::min<std::size_t>(Event->ReadingCount - 1u, a + 1u);
    const double      s = f - static_cast<double>(a);
    for (std::size_t i = 0u; i < Event->CellCount; ++i)
    {
        const float *P = &Event->Poses[(a * Event->CellCount + i) * 7u], *Q = &Event->Poses[(b * Event->CellCount + i) * 7u];
        const double Flip = P[3] * Q[3] + P[4] * Q[4] + P[5] * Q[5] + P[6] * Q[6] < 0.0f ? -1.0 : 1.0;
        const auto   Lane = [&](std::size_t c, double Sign) { return P[c] + (Q[c] * Sign - P[c]) * s; };
        Damage.Placement[i] = { TurnUnit({ Lane(3u, Flip), Lane(4u, Flip), Lane(5u, Flip), Lane(6u, Flip) }), { Lane(0u, 1.0), Lane(1u, 1.0), Lane(2u, 1.0) } };
        Stress[i] = static_cast<float>(Event->Stress[a * Event->CellCount + i]) / 255.0f;
    }
}

void BakedEventPlayback::Run(double To, double Δt)
{
    Time = To;
    WritePoses();
    bool Changed = false;
    int  Shown = 0;
    while (NextShot < Event->Shots.size() && Event->Shots[NextShot].Time <= To)
    {
        const ShotReading& S = Event->Shots[NextShot++];
        Damage.Perforate(S.Place, 0.3 + std::min(0.35, S.Absorbed / 1.6e6), 0.8, 20u);
        if (!Quiet) Effects.push_back({ EffectCategory::Impact, Damage.Placement.front().Locate(S.Place), { 0.0, S.Place.Y < 0.0 ? -1.0 : 1.0, 0.15 }, 0.6 + S.Absorbed / 7.0e5 });
        Changed = true;
    }
    if (BlastPending && To > 0.3)
    {
        const Axis3 Hold = Structure->HoldPlace();
        if (!Quiet) Effects.push_back({ EffectCategory::Blast, Damage.Placement.front().Locate(Hold + Axis3 { 0.0, 0.0, Structure->Freeboard + 2.5 }), { 0.0, 0.0, 1.0 }, 3.4 });
        Damage.Perforate(Hold, 2.2, 3.4, 90u);
        Damage.FreeFittings(Hold, 7.0, 40u);
        BlastPending = false;
        Changed      = true;
    }
    while (NextBreak < Event->BreakTime.size() && Event->BreakTime[NextBreak] <= To)
    {
        const uint32_t Joint = Event->BreakJoint[NextBreak++];
        JointAlive[Joint] = 0u;
        Damage.PartJoint(Structure->Joints[Joint]);
        Changed = true;
        if (Quiet || Shown >= 3 || Structure->Joints[Joint].Area <= 0.12) continue;
        ++Shown;
        Effects.push_back({ EffectCategory::Dust, Damage.Placement[CellOfUnit[Structure->Joints[Joint].A]].Locate(Structure->Joints[Joint].Place), { 0.0, 0.0, 1.0 }, 0.4 });
    }
    while (NextRope < Event->CableTime.size() && Event->CableTime[NextRope] <= To) Rigging.Sever(Event->CableStrand[NextRope++], Random.NextUnit());
    if (Changed)
    {
        const std::vector<uint32_t> Islands = LabelIslands(*Structure, JointAlive);
        std::vector<uint32_t> BodyOfCell(Structure->UnitOfCell.size());
        for (std::size_t c = 0u; c < BodyOfCell.size(); ++c) BodyOfCell[c] = Islands[Structure->UnitOfCell[c]];
        Rigging.Reattach(BodyOfCell);
    }
    for (FreeShard& D : Shards)
    {
        if (Δt > 0.0 && D.Place.Z > -30.0)
        {
            D.Velocity.Z -= Gravity * Δt;
            if (D.Place.Z < 0.0)
            {
                const double e = std::exp(-3.2 * Δt);
                D.Velocity     = D.Velocity * e;
                D.Velocity.Z  += 11.5 * Δt;
                D.Spin         = D.Spin * e;
            }
            D.Place = Offset(D.Place, D.Velocity, Δt);
            D.Turn  = AdvanceTurn(D.Turn, D.Spin, Δt);
        }
        Damage.Placement[D.Slot] = { D.Turn, D.Place - TurnVector(D.Turn, D.Rest) };
    }
}

} // namespace Frontier::SimulationSpace::StructuralSpace
