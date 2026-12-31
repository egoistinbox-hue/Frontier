/*============================================================================================================================================
                                                           BONDEDSTRUCTURE.CPP
============================================================================================================================================*/
// 🧩 Island labelling and the conversion that lets the shared Jolt fracture runner carry any bonded structure

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/SimulationSpace/StructuralSpace/BondedStructure.h"

#include <algorithm>
#include <numeric>

namespace Frontier::SimulationSpace::StructuralSpace
{

using GeometrySpace::Nautical::Dot;
using GeometrySpace::Nautical::NarrowAxis;
using GeometrySpace::Nautical::Unit;

std::vector<uint32_t> LabelIslands(const BondedStructure& Structure, std::span<const uint8_t> JointAlive)
{
    std::vector<uint32_t> Link(Structure.Units.size());
    std::iota(Link.begin(), Link.end(), 0u);
    const auto Resolve = [&](uint32_t i)
    {
        while (Link[i] != i) i = Link[i] = Link[Link[i]];
        return i;
    };
    for (std::size_t b = 0u; b < Structure.Joints.size(); ++b)
    {
        if (!JointAlive[b]) continue;
        const uint32_t p = Resolve(Structure.Joints[b].A), q = Resolve(Structure.Joints[b].B);
        if (p != q) Link[p] = q;
    }
    std::vector<uint32_t> Out(Link.size());
    for (uint32_t i = 0u; i < Out.size(); ++i) Out[i] = Resolve(i);
    return Out;
}

GeometrySpace::Fracture::FracturePartitionResult ConvertToPartition(const BondedStructure& Structure, std::span<const std::vector<Axis3>> UnitPoints)
{
    // 📝 A hull needs only the outermost points: the support points along a fixed fan of directions
    static const std::vector<Axis3> Fan = []
    {
        std::vector<Axis3> Out;
        for (int x = -1; x <= 1; ++x) for (int y = -1; y <= 1; ++y) for (int z = -1; z <= 1; ++z)
        {
            if (x || y || z) Out.push_back(Unit({ static_cast<double>(x), static_cast<double>(y), static_cast<double>(z) }));
        }
        return Out;
    }();
    GeometrySpace::Fracture::FracturePartitionResult Out {};
    Out.Fragments.reserve(Structure.Units.size());
    for (uint32_t u = 0u; u < Structure.Units.size(); ++u)
    {
        const StructuralUnit& Entry = Structure.Units[u];
        GeometrySpace::Fracture::FracturePieceEntry Piece {};
        Piece.Index    = u;
        Piece.Token    = Entry.Name;
        Piece.MassKg   = Entry.Mass;
        Piece.VolumeM3 = Entry.Volume;
        Piece.RadiusM  = Entry.Reach;
        std::vector<Axis3> Kept;
        for (const Axis3& D : Fan)
        {
            if (UnitPoints[u].empty()) break;
            const Axis3& P = *std::max_element(UnitPoints[u].begin(), UnitPoints[u].end(), [&](const Axis3& A, const Axis3& B) { return Dot(A, D) < Dot(B, D); });
            if (std::find(Kept.begin(), Kept.end(), P) == Kept.end()) Kept.push_back(P);
        }
        const Axis3 Low = Kept.empty() ? Entry.Centre : std::accumulate(Kept.begin(), Kept.end(), Kept.front(), [](const Axis3& A, const Axis3& B) { return Axis3 { std::min(A.X, B.X), std::min(A.Y, B.Y), std::min(A.Z, B.Z) }; });
        const Axis3 High = Kept.empty() ? Entry.Centre : std::accumulate(Kept.begin(), Kept.end(), Kept.front(), [](const Axis3& A, const Axis3& B) { return Axis3 { std::max(A.X, B.X), std::max(A.Y, B.Y), std::max(A.Z, B.Z) }; });
        if (Kept.size() < 6u || std::min({ High.X - Low.X, High.Y - Low.Y, High.Z - Low.Z }) < 0.03) // Units made of fittings alone get a plain block
        {
            const double h = std::max(0.12, Entry.Reach * 0.5);
            for (const double x : { -h, h }) for (const double y : { -h, h }) for (const double z : { -h, h }) Kept.push_back(Entry.Centre + Axis3 { x, y, z });
        }
        Axis3 Mean {};
        for (const Axis3& P : Kept) Mean = Mean + P * (1.0 / static_cast<double>(Kept.size()));
        Piece.Centroid = NarrowAxis(Mean);
        for (const Axis3& P : Kept) Piece.Polyhedron.Vertices.push_back(NarrowAxis(P));
        Piece.Span = NarrowAxis(High - Low);
        Out.Fragments.push_back(std::move(Piece));
    }
    for (const StructuralJoint& Joint : Structure.Joints)
    {
        GeometrySpace::Fracture::FractureBondEntry Bond {};
        Bond.IndexA       = Joint.A;
        Bond.IndexB       = Joint.B;
        Bond.PointA       = NarrowAxis(Joint.Place);
        Bond.PointB       = Bond.PointA;
        Bond.SharedAreaM2 = Joint.Area;
        Bond.CapacityKN   = ShipTimber::Tension * Joint.Strength * Joint.Area / 1000.0;
        Out.Bonds.push_back(Bond);
    }

    // 🔴 A few units hang on nothing the joint survey can see, such as a spritsail yard slung by rope alone. They ride on the nearest unit of the
    //    heaviest island through bonds that no joint index can reach, so a sound structure always loads as one body
    const std::vector<uint8_t>  Alive(Structure.Joints.size(), 1u);
    const std::vector<uint32_t> Label = LabelIslands(Structure, Alive);
    std::vector<double>         Weight(Structure.Units.size(), 0.0);
    for (std::size_t u = 0u; u < Label.size(); ++u) Weight[Label[u]] += Structure.Units[u].Mass;
    const uint32_t Main = static_cast<uint32_t>(std::max_element(Weight.begin(), Weight.end()) - Weight.begin());
    for (uint32_t Lead = 0u; Lead < Label.size(); ++Lead)
    {
        if (Weight[Lead] <= 0.0 || Lead == Main) continue;
        GeometrySpace::Fracture::FractureBondEntry Lashing {};
        double Best = 1.0e30;
        for (uint32_t a = 0u; a < Label.size(); ++a)
        {
            for (uint32_t b = 0u; Label[a] == Lead && b < Label.size(); ++b)
            {
                const Axis3 o = Structure.Units[a].Centre - Structure.Units[b].Centre;
                if (Label[b] != Main || Dot(o, o) >= Best) continue;
                Best           = Dot(o, o);
                Lashing.IndexA = a;
                Lashing.IndexB = b;
            }
        }
        if (Best < 1.0e30) Out.Bonds.push_back(Lashing);
    }
    return Out;
}

} // namespace Frontier::SimulationSpace::StructuralSpace
