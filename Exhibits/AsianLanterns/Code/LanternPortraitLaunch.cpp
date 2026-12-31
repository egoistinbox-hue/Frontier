/*============================================================================================================================================
                                                          LANTERNPORTRAITLAUNCH.CPP
============================================================================================================================================*/
// 🧩 Command line tool that writes PNG proofs of any lantern, or of the pavilion bay with lanterns hung in it

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/LosslessPngEncoder.h"
#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGenerator.h"
#include "Exhibits/AsianLanterns/Code/LanternPortraitTracer.h"
#include "Exhibits/AsianLanterns/Code/PavilionProof.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>

using namespace Frontier;
using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::EastAsian;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

void AppendWork(Exhibits::LanternPortraitTracer& Tracer, LanternWork& Work, Axis3D Offset)
{
    Work.Assembly.FinalizeGeometry();
    Tracer.AppendSurface(Work.Assembly.Surface, Offset);
    for (const LightStation& Light : Work.Lights) Tracer.AppendLight(Light, Offset);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                           MAIN
//------------------------------------------------------------------------------------------------------------------------

// Usage: AsianLanternPortrait <token | all | pavilion> <output file or folder> [seed] [width] [height] [samples per edge] [yaw] [pitch] [zoom]
int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 3)
    {
        std::printf("usage: AsianLanternPortrait <token | all | pavilion> <output> [seed] [width] [height] [samples] [yaw] [pitch] [zoom] [lift]\n");
        for (const LanternDescriptor& Entry : QueryLanternRegister()) std::printf("  %-12s %s\n", Entry.Token, Entry.Title);
        return 2;
    }
    const auto Read = [&](int Index, float Otherwise) { return ArgumentCount > Index ? static_cast<float>(std::atof(Arguments[Index])) : Otherwise; };
    const uint32_t Seed = static_cast<uint32_t>(Read(3, 3.0f));
    Exhibits::PortraitPlan Plan {};
    Plan.Width = static_cast<uint32_t>(Read(4, 480.0f)); Plan.Height = static_cast<uint32_t>(Read(5, 640.0f)); Plan.SampleEdge = static_cast<uint32_t>(Read(6, 2.0f));
    const float Zoom = Read(9, 1.0f), Lift = Read(10, 0.0f);
    const auto  Write = [&](const std::string& Path, const std::vector<uint8_t>& Pixels) { return Codecs::WriteLosslessRgba8PngFile(Path, Plan.Width, Plan.Height, Pixels); };

    if (std::strcmp(Arguments[1], "pavilion") == 0)
    {
        Exhibits::PavilionWork          Pavilion = Exhibits::ConstructPavilionProof(Seed);
        Exhibits::LanternPortraitTracer Tracer {};
        Pavilion.Assembly.FinalizeGeometry();
        Tracer.AppendSurface(Pavilion.Assembly.Surface, {});
        for (size_t Place = 0u; Place < Pavilion.HangPoints.size(); ++Place)
        {
            LanternWork Lantern = ConstructLantern(Place % 2u == 0u ? LanternProgramme::SpinedPalace : LanternProgramme::HexagonalPalace, Seed + static_cast<uint32_t>(Place));
            for (LightStation& Light : Lantern.Lights) Light.Intensity *= 2.4f;
            AppendWork(Tracer, Lantern, Pavilion.HangPoints[Place] - Axis3D { 0.0f, 0.0f, Lantern.Policy.AnchorHeight - 0.004f });
        }
        for (const float Side : { -1.0f, 1.0f })
        {
            LanternWork Lamp = ConstructLantern(LanternProgramme::ImperialSquare, Seed + 2u);
            for (LightStation& Light : Lamp.Lights) Light.Intensity *= 1.8f;
            AppendWork(Tracer, Lamp, { Side * 3.75f, -3.75f, 0.0f });
        }
        // 📝 A lamp inside the room, so that the lattice and the bracket tiers read from the front
        Tracer.AppendLight({ { 0.0f, 0.2f, 2.6f }, 0.30f, 0.9f, false }, {});
        Tracer.FinalizeOrder();
        Plan.Setting = Exhibits::SettingCategory::Courtyard; Plan.Exposure = 1.45f; Plan.MoonStrength = 1.3f;
        const Exhibits::PortraitView View { { 0.35f, 0.0f, 2.62f + Lift }, Read(7, 0.36f), Read(8, 0.03f), 18.6f / Zoom, 0.46f };
        const bool Written = Write(Arguments[2], Tracer.Trace(View, Plan));
        std::printf("pavilion %zu triangles %s\n", Tracer.CountTriangles(), Written ? Arguments[2] : "NOT WRITTEN");
        return Written ? 0 : 1;
    }

    const bool EveryCondition = std::strcmp(Arguments[1], "all") == 0;
    if (!EveryCondition && ResolveLantern(Arguments[1]) == nullptr)
    {
        std::printf("unknown lantern: %s\n", Arguments[1]);
        return 2;
    }
    for (const LanternDescriptor& Descriptor : QueryLanternRegister())
    {
        if (!EveryCondition && std::strcmp(Arguments[1], Descriptor.Token) != 0) continue;
        const auto                      Start = std::chrono::steady_clock::now();
        LanternWork                     Work  = ConstructLantern(Descriptor.Programme, Seed);
        Exhibits::LanternPortraitTracer Tracer {};
        AppendWork(Tracer, Work, {});
        Tracer.FinalizeOrder();
        const Axis3D Low = Tracer.QueryMinimum(), High = Tracer.QueryMaximum();
        const bool   Standing = Descriptor.Support == Structural::SupportCategory::Ground, Fixed = Descriptor.Support == Structural::SupportCategory::Wall;
        Plan.Setting    = Standing ? Exhibits::SettingCategory::Courtyard : (Fixed ? Exhibits::SettingCategory::EntranceWall : Exhibits::SettingCategory::Gallery);
        Plan.BeamHeight = Work.Policy.AnchorHeight - 0.004f;
        Plan.Exposure   = Standing ? 1.15f : 1.0f;
        Exhibits::PortraitView View {};
        const float Tall = High.Z - Low.Z, Broad = std::max(High.X - Low.X, High.Y - Low.Y) * static_cast<float>(Plan.Height) / static_cast<float>(Plan.Width);
        View.Focus    = { (Low.X + High.X) * 0.5f, (Low.Y + High.Y) * 0.5f, (Low.Z + High.Z) * 0.5f + Lift };
        View.Yaw      = Read(7, Fixed ? 0.72f : 0.34f);
        View.Pitch    = Read(8, Standing ? 0.06f : 0.03f);
        View.Distance = std::max(Tall, Broad) * 0.58f / std::tan(View.FieldOfView * 0.5f) / Zoom;
        const std::string Path = EveryCondition ? std::string(Arguments[2]) + "/" + Descriptor.Token + ".png" : std::string(Arguments[2]);
        if (!Write(Path, Tracer.Trace(View, Plan))) { std::printf("could not write %s\n", Path.c_str()); return 1; }
        std::printf("%-12s %8zu triangles %5.1f s  %s\n", Descriptor.Token, Tracer.CountTriangles(), std::chrono::duration<double>(std::chrono::steady_clock::now() - Start).count(), Path.c_str());
        std::fflush(stdout);
    }
    return 0;
}
