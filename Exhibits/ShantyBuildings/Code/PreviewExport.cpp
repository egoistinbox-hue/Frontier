/*============================================================================================================================================
                                                             PREVIEWEXPORT.CPP
============================================================================================================================================*/
// 🧩 C interface compiled to WebAssembly so the browser preview displays buildings and plastic computed by the engine sources themselves

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Shanty/ShantyGenerator.h"
#include "Engine/GeometrySpace/Procedural/Structural/AssemblyAudit.h"
#include "Engine/GeometrySpace/Procedural/Structural/LoosePlastic.h"
#include "Engine/GeometrySpace/Procedural/Structural/StoreroomGenerator.h"

#include <cstdarg>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::Structural;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// 📝 Tightly packed streams that a browser uploads to the graphics device without further conversion
struct PreviewStream
{
    std::vector<float>    Positions  {}; // [m]   - X, Y, Z
    std::vector<float>    Normals    {}; // [-]   - X, Y, Z
    std::vector<uint8_t>  Pigments   {}; // [0-1] - Square-root encoded pigment, weathering
    std::vector<float>    Attributes {}; // [-]   - Along, across, component, finish (plastic adds border distance and run)
    std::vector<uint32_t> Triangles  {}; // [idx]
};

std::unique_ptr<BuildingAssembly> LatestAssembly {};
std::unique_ptr<LoosePlastic>     LatestPlastic  {};
PreviewStream                     Rigid          {};
PreviewStream                     Plastic        {};
std::vector<float>                CordStream     {};
std::string                       Description    {};

[[nodiscard]] uint8_t EncodeUnit(float Operand) noexcept
{
    return static_cast<uint8_t>(std::clamp(Operand, 0.0f, 1.0f) * 255.0f + 0.5f);
}

void Print(const char* Format, ...)
{
    char    Line[512];
    va_list Arguments;
    va_start(Arguments, Format);
    std::vsnprintf(Line, sizeof(Line), Format, Arguments);
    va_end(Arguments);
    Description += Line;
}

template <typename PointEntry>
void PackAppearance(PreviewStream& Stream, const PointEntry& Entry)
{
    for (const float Channel : { Entry.Pigment.X, Entry.Pigment.Y, Entry.Pigment.Z }) Stream.Pigments.push_back(EncodeUnit(std::sqrt(std::max(0.0f, Channel))));
    Stream.Pigments.push_back(EncodeUnit(Entry.Weathering));
    Stream.Attributes.insert(Stream.Attributes.end(), { Entry.Along, Entry.Across, static_cast<float>(Entry.Component), static_cast<float>(Entry.Finish) });
}

template <typename PointEntry>
void PackPlacement(PreviewStream& Stream, const std::vector<PointEntry>& Points)
{
    Stream.Positions.resize(Points.size() * 3u);
    Stream.Normals.resize(Points.size() * 3u);
    for (size_t Index = 0u; Index < Points.size(); ++Index)
    {
        Stream.Positions[Index * 3u]      = Points[Index].Position.X;
        Stream.Positions[Index * 3u + 1u] = Points[Index].Position.Y;
        Stream.Positions[Index * 3u + 2u] = Points[Index].Position.Z;
        Stream.Normals[Index * 3u]        = Points[Index].Normal.X;
        Stream.Normals[Index * 3u + 1u]   = Points[Index].Normal.Y;
        Stream.Normals[Index * 3u + 2u]   = Points[Index].Normal.Z;
    }
}

void PackCords()
{
    CordStream.clear();
    for (const Axis3D& End : LatestPlastic->CordEnds) CordStream.insert(CordStream.end(), { End.X, End.Y, End.Z });
}

// Publish names, loads, joints and audit results as interchange text for the inspection panel.
void Describe(const AssemblyReport& Report)
{
    const BuildingAssembly& Assembly = *LatestAssembly;
    const PlasticStatistics Drape    = LatestPlastic->Measure();
    Description.clear();
    Print("{\"title\":\"%s\",\"programme\":\"%s\",\"traits\":[", Assembly.Title.c_str(), Assembly.Programme.c_str());
    for (size_t Index = 0u; Index < Assembly.Traits.size(); ++Index) Print("%s\"%s\"", Index > 0u ? "," : "", Assembly.Traits[Index].c_str());
    Print("],\"report\":{\"passed\":%s,\"pairs\":%u,\"penetrations\":%u,\"deepest\":%.5f,\"floating\":%u,\"looseBallast\":%u,\"overloaded\":%u,\"unsecured\":%u,", Report.PassedCondition() ? "true" : "false", Report.PairsMeasured, Report.PenetrationCount,
        static_cast<double>(Report.DeepestOverlap), Report.FloatingCount, Report.LooseBallastCount, Report.OverloadedCount, Report.UnsecuredSheetCount);
    Print("\"jacobian\":%.3f,\"utilisation\":%.3f,\"mass\":%.1f,\"load\":%.1f,\"reaction\":%.1f,\"stability\":%.3f},", static_cast<double>(Report.SmallestJacobian), static_cast<double>(Report.LargestUtilisation),
        static_cast<double>(Report.TotalMassKg), static_cast<double>(Report.TotalLoadKg), static_cast<double>(Report.GroundReactionKg), static_cast<double>(Report.StabilityMargin));
    Print("\"plastic\":{\"sheets\":%u,\"particles\":%u,\"constraints\":%u,\"anchored\":%u,\"contact\":%.5f,\"drift\":%.6f},", static_cast<uint32_t>(Assembly.Sheets.size()), Drape.ParticleCount, Drape.ConstraintCount, Drape.AnchoredCount, static_cast<double>(Drape.DeepestContact), static_cast<double>(Drape.LargestAnchorDrift));
    Print("\"inspections\":[");
    for (size_t Index = 0u; Index < Assembly.Inspections.size(); ++Index)
    {
        const InspectionPoint& Entry = Assembly.Inspections[Index];
        Print("%s{\"label\":\"%s\",\"note\":\"%s\",\"target\":[%.3f,%.3f,%.3f],\"approach\":[%.3f,%.3f,%.3f],\"distance\":%.2f}", Index > 0u ? "," : "", Entry.Label.c_str(), Entry.Note.c_str(), static_cast<double>(Entry.Target.X), static_cast<double>(Entry.Target.Y), static_cast<double>(Entry.Target.Z),
            static_cast<double>(Entry.Approach.X), static_cast<double>(Entry.Approach.Y), static_cast<double>(Entry.Approach.Z), static_cast<double>(Entry.Distance));
    }
    Print("],\"components\":[");
    for (size_t Index = 0u; Index < Assembly.Components.size(); ++Index)
    {
        const ComponentEntry& Entry = Assembly.Components[Index];
        const OrientedBlock   Bent  = Assembly.BendBlock(Entry.Envelope, Entry.Volume, true);
        Print("%s[\"%s\",\"%s\",%u,%.3f,%.3f,%.3f,%.2f,%.2f,%.3f,%d,%u,%d,", Index > 0u ? "," : "", Entry.Label.c_str(), DescribeStock(Entry.Category), static_cast<uint32_t>(Entry.Duty), static_cast<double>(Entry.Envelope.Half[0] * 2.0f), static_cast<double>(Entry.Envelope.Half[1] * 2.0f), static_cast<double>(Entry.Envelope.Half[2] * 2.0f),
            static_cast<double>(Entry.MassKg), static_cast<double>(Entry.CarriedKg), static_cast<double>(Entry.Utilisation), Entry.SupportComponent, Entry.PathDepth, Entry.GroundCondition ? 1 : 0);
        Print("%.3f,%.3f,%.3f,%.3f,%.3f,%.3f]", static_cast<double>(Bent.Centre.X), static_cast<double>(Bent.Centre.Y), static_cast<double>(Bent.Centre.Z), static_cast<double>(Bent.Axes[2].X), static_cast<double>(Bent.Axes[2].Y), static_cast<double>(Bent.Axes[2].Z));
    }
    Print("],\"joints\":[");
    for (size_t Index = 0u; Index < Assembly.Joints.size(); ++Index)
    {
        const JointEntry& Entry = Assembly.Joints[Index];
        Print("%s[%u,%u,%u,%.2f]", Index > 0u ? "," : "", Entry.First, Entry.Second, static_cast<uint32_t>(Entry.Category), static_cast<double>(Entry.CarriedKg));
    }
    Description += "]}";
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    EXPORTED FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

#define PREVIEW_EXPORT(Name) extern "C" __attribute__((export_name(#Name), used))

// Construct, audit, bend and drape one building. Programme 7 selects the non-shanty storeroom.
PREVIEW_EXPORT(Generate) void Generate(uint32_t Programme, uint32_t Seed, uint32_t SettleCount)
{
    LatestPlastic.reset();
    LatestAssembly = std::make_unique<BuildingAssembly>(Programme < Shanty::ShantyProgrammeCount ? Shanty::ConstructShanty(static_cast<Shanty::ShantyProgramme>(Programme), Seed) : ConstructStoreroom(Seed));
    const AssemblyReport Report = AuditAssembly(*LatestAssembly);
    LatestAssembly->FinalizeGeometry();
    LatestPlastic = std::make_unique<LoosePlastic>(*LatestAssembly);
    LatestPlastic->Settle(SettleCount, 1.2f);

    Rigid = {};
    PackPlacement(Rigid, LatestAssembly->Surface.Points);
    for (const SurfacePoint& Entry : LatestAssembly->Surface.Points) PackAppearance(Rigid, Entry);
    Rigid.Triangles = std::move(LatestAssembly->Surface.Triangles);
    LatestAssembly->Surface = {};

    Plastic = {};
    PackPlacement(Plastic, LatestPlastic->Points);
    for (const PlasticPoint& Entry : LatestPlastic->Points)
    {
        PackAppearance(Plastic, Entry);
        Plastic.Attributes.push_back(Entry.EdgeDistance);
        Plastic.Attributes.push_back(Entry.BorderRun);
    }
    Plastic.Triangles = LatestPlastic->Triangles;
    PackCords();
    Describe(Report);
}

// Advance only the plastic. Rigid geometry never changes after Generate.
PREVIEW_EXPORT(AdvancePlastic) void AdvancePlastic(float Interval, float Wind, float Gust)
{
    if (!LatestPlastic) return;
    LatestPlastic->Advance(Interval, Wind, Gust);
    LatestPlastic->PublishSurface();
    PackPlacement(Plastic, LatestPlastic->Points);
    PackCords();
}

PREVIEW_EXPORT(LocateStream) const void* LocateStream(uint32_t Stream)
{
    switch (Stream)
    {
        case 0u: return Rigid.Positions.data();
        case 1u: return Rigid.Normals.data();
        case 2u: return Rigid.Pigments.data();
        case 3u: return Rigid.Attributes.data();
        case 4u: return Rigid.Triangles.data();
        case 5u: return Plastic.Positions.data();
        case 6u: return Plastic.Normals.data();
        case 7u: return Plastic.Pigments.data();
        case 8u: return Plastic.Attributes.data();
        case 9u: return Plastic.Triangles.data();
        case 10u: return CordStream.data();
        default: return Description.data();
    }
}

PREVIEW_EXPORT(CountStream) uint32_t CountStream(uint32_t Stream)
{
    switch (Stream)
    {
        case 0u: return static_cast<uint32_t>(Rigid.Positions.size());
        case 1u: return static_cast<uint32_t>(Rigid.Normals.size());
        case 2u: return static_cast<uint32_t>(Rigid.Pigments.size());
        case 3u: return static_cast<uint32_t>(Rigid.Attributes.size());
        case 4u: return static_cast<uint32_t>(Rigid.Triangles.size());
        case 5u: return static_cast<uint32_t>(Plastic.Positions.size());
        case 6u: return static_cast<uint32_t>(Plastic.Normals.size());
        case 7u: return static_cast<uint32_t>(Plastic.Pigments.size());
        case 8u: return static_cast<uint32_t>(Plastic.Attributes.size());
        case 9u: return static_cast<uint32_t>(Plastic.Triangles.size());
        case 10u: return static_cast<uint32_t>(CordStream.size());
        default: return static_cast<uint32_t>(Description.size());
    }
}
