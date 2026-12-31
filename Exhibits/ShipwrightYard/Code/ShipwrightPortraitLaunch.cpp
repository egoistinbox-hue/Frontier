/*============================================================================================================================================
                                                         SHIPWRIGHTPORTRAITLAUNCH.CPP
============================================================================================================================================*/
// 🧩 Command line portrait tool: renders a built vessel or a prebaked wreck to a PNG with the CPU proof rasterizer

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"
#include "Engine/GeometrySpace/Procedural/Nautical/WreckConstruction.h"
#include "Engine/SimulationSpace/Deformable/RiggingDynamics.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"
#include "Exhibits/ShipwrightYard/Code/MarinePortraitRasterizer.h"

#include <algorithm>
#include <array>
#include <cstdio>
#include <memory>
#include <cstdlib>
#include <map>
#include <string>

using namespace Frontier;
using namespace Frontier::GeometrySpace::Nautical;
using Frontier::Exhibits::Marine::PortraitCamera;
using Frontier::Exhibits::Marine::PortraitLook;
using Frontier::Exhibits::Marine::PortraitScene;

namespace
{

// A look for every atmosphere that suits the fleet.
[[nodiscard]] PortraitLook ResolveMood(const std::string& Mood)
{
    PortraitLook Look {};
    if (Mood == "Trade noon") { Look.SunDirection = { 0.35, 0.6, 0.72 }; Look.SunRadiance = { 1.0, 0.95, 0.86 }; Look.SkyRadiance = { 0.24, 0.33, 0.46 }; Look.LowRadiance = { 0.4, 0.42, 0.4 }; Look.FogColor = { 0.32, 0.42, 0.52 }; Look.FogDensity = 0.0009; }
    else if (Mood == "Ember dusk" && false) { Look.SunDirection = { 0.78, 0.25, 0.24 }; Look.SunRadiance = { 1.0, 0.8, 0.68 }; Look.SkyRadiance = { 0.2, 0.22, 0.3 }; Look.LowRadiance = { 0.5, 0.32, 0.3 }; Look.FogColor = { 0.3, 0.3, 0.36 }; Look.FogDensity = 0.0018; }
    else if (Mood == "Gale") { Look.SunDirection = { -0.3, 0.7, 0.5 }; Look.SunRadiance = { 0.8, 0.84, 0.9 }; Look.SkyRadiance = { 0.16, 0.19, 0.23 }; Look.LowRadiance = { 0.22, 0.24, 0.26 }; Look.FogColor = { 0.16, 0.19, 0.22 }; Look.FogDensity = 0.0028; }
    else if (Mood == "Moonlit fog" || Mood == "Drowned") { Look.SunDirection = { -0.25, 0.6, 0.5 }; Look.SunRadiance = { 0.5, 0.62, 0.82 }; Look.SkyRadiance = { 0.07, 0.1, 0.15 }; Look.LowRadiance = { 0.13, 0.17, 0.2 }; Look.FogColor = { 0.055, 0.08, 0.11 }; Look.FogDensity = Mood == "Drowned" ? 0.006 : 0.0024; }
    return Look;
}

// Bake a wreck for a picture: losses, grain tears and hanging canvas, resolved to one static surface. The collider and stream of the engine's
// PrebakedWreck are not needed for a rendering.
[[nodiscard]] WreckPackage DressWreck(const WreckSpecification& W, const GroundReader& Terrain, std::shared_ptr<SimulationSpace::StructuralSpace::VesselDamage>& Held)
{
    const WreckPackage Built = ConstructWreck(W, Terrain);
    auto Damage = std::make_shared<SimulationSpace::StructuralSpace::VesselDamage>(Built.Vessel, W.Seed);
    std::copy(Built.Layout.Placement.begin(), Built.Layout.Placement.end(), Damage->Placement.begin());
    Damage->Freshness = 1.0 - 0.86 * std::min(1.0, W.Age * 1.5);
    for (const uint32_t s : Built.Layout.RemovedSpans) Damage->RetireSpan(s);
    for (const uint32_t f : Built.Layout.RemovedFittings) Damage->RetireFitting(f);
    for (const TornSpan& Tear : Built.Layout.Tears) Damage->TearSpan(Tear.Span, Tear.FarCell, Tear.TowardEnd, 0.0);
    SimulationSpace::Deformable::RiggingDynamics Rigging(Built.Vessel, Damage->Placement);
    if (W.Ground != GroundCategory::Swell) Rigging.Ground = Terrain;
    Rigging.Wind = { 3.4, 2.0, 0.0 };
    Rigging.CarrySheets();
    for (int i = 0; i < 80; ++i) Rigging.Step(1.0 / 45.0, i / 45.0, nullptr, 2.5);
    Held = Damage;
    return Built;
}

} // namespace

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 4)
    {
        std::printf("usage: ShipwrightPortrait <vessel|wreck> <key> <output.png> [option=value ...]\n"
                    "  vessel:  any key from the fleet\n"
                    "  wreck:   site key from the registry, or a vessel key with ground=beach|shoal|abyss|dunes|swell and age=0.5\n"
                    "  options: yaw pitch distance fov width height mood ss=2 liftheight\n");
        return 2;
    }
    const std::string Kind = Arguments[1], Key = Arguments[2], Path = Arguments[3];
    std::map<std::string, std::string> Options;
    for (int i = 4; i < ArgumentCount; ++i)
    {
        const std::string Pair = Arguments[i];
        const std::size_t Equal = Pair.find('=');
        if (Equal != std::string::npos) Options[Pair.substr(0, Equal)] = Pair.substr(Equal + 1u);
    }
    const auto Number = [&](const char* Name, double Fallback) { const auto It = Options.find(Name); return It == Options.end() ? Fallback : std::atof(It->second.c_str()); };
    const auto Text   = [&](const char* Name, const std::string& Fallback) { const auto It = Options.find(Name); return It == Options.end() ? Fallback : It->second; };

    PortraitScene   Scene {};
    PortraitLook    Look {};
    std::string     Mood, Title;
    double          Extent = 60.0, WaterTop = -1.0e6, GroundTop = -1.0e9;
    std::array<double, 3u> Focus { 0.0, 0.0, 3.0 };
    std::shared_ptr<SimulationSpace::StructuralSpace::VesselDamage> Held;
    if (Kind == "vessel")
    {
        const VesselPackage V = ConstructVessel(QueryVessel(Key));
        Scene.Append(V.Surface);
        {
            // The rig settles for a moment in a light wind, then its canvases are drawn over the spars
            std::vector<RigidPlacement> Seats(V.CountCells() + SimulationSpace::StructuralSpace::VesselDamage::DebrisCapacity);
            SimulationSpace::Deformable::RiggingDynamics Rig(V, Seats);
            Rig.Wind = { 3.2, 1.7, 0.0 }; // A working breeze from the quarter: the canvas bellies clear of the spars
            Rig.Gust = 0.3;
            for (int i = 0; i < 70; ++i) Rig.Step(1.0 / 60.0, i / 60.0, nullptr, 1.2);
            Scene.AppendSheets(Rig, V);
        }
        Mood   = V.Spec.Light;
        Extent = V.Spec.Length;
        Focus  = { 0.0, 0.0, V.Spec.Freeboard + V.Spec.Length * 0.10 };
        Scene.AppendWater(0.0, V.Spec.Length * 3.2);
        WaterTop = 0.0;
        Title    = V.Spec.Name + " (" + V.Spec.Title + ")";
    }
    else if (Kind == "wreck")
    {
        WreckSpecification W = QueryWreck(Key);
        const bool Derived = W.Key != Key;
        if (Derived)
        {
            const std::string Ground = Text("ground", "beach");
            const GroundCategory Bed = Ground == "shoal" ? GroundCategory::Shoal : Ground == "abyss" ? GroundCategory::Abyss : Ground == "dunes" ? GroundCategory::Dunes : Ground == "swell" ? GroundCategory::Swell : GroundCategory::Beach;
            W = DeriveWreck(QueryVessel(Key), Bed, Number("age", 0.5), Number("seed", 11));
        }
        const bool Afloat = W.Ground == GroundCategory::Swell;
        const GroundReader Bed = ResolveGround(W.Ground, W.Seed, W.Vessel.empty() ? 40.0 : QueryVessel(W.Vessel).Length, W.Bury);
        const WreckPackage Built = DressWreck(W, Bed, Held);
        Scene.Append(SimulationSpace::StructuralSpace::ResolveStaticSurface(*Held));
        {
            SimulationSpace::Deformable::RiggingDynamics Rig(Built.Vessel, Held->Placement);
            if (W.Ground != GroundCategory::Swell) Rig.Ground = Bed;
            Rig.Wind = { 3.4, 2.0, 0.0 };
            Rig.CarrySheets();
            for (int i = 0; i < 80; ++i) Rig.Step(1.0 / 45.0, i / 45.0, nullptr, 2.5);
            Scene.AppendSheets(Rig, Built.Vessel);
        }
        const double L = Built.Vessel.Spec.Length;
        Extent = std::max(20.0, L * 0.62);
        Focus  = { Built.Layout.Centre.X, Built.Layout.Centre.Y, Built.Layout.Centre.Z + 2.0 };
        Mood   = W.Light;
        if (!Afloat)
        {
            const std::array<double, 3u> Pigment = W.Ground == GroundCategory::Beach ? std::array<double, 3u> { 0.62, 0.52, 0.36 } : W.Ground == GroundCategory::Dunes ? std::array<double, 3u> { 0.82, 0.62, 0.38 } : std::array<double, 3u> { 0.2, 0.24, 0.22 };
            // The bed follows the wreck wherever its sections settled, so the grid is centred on the wreck's own centre
            const double Near = 5.0 * Extent;
            Scene.AppendGround(Bed, Built.Layout.Centre.X - Near, Built.Layout.Centre.X + Near, Built.Layout.Centre.Y - Near, Built.Layout.Centre.Y + Near, 190, 190, Pigment);
            GroundTop = Bed(Built.Layout.Centre.X, Built.Layout.Centre.Y);
        }
        if (W.Ground != GroundCategory::Dunes && W.Ground != GroundCategory::Abyss)
        {
            Scene.AppendWater(0.0, Extent * 9.0);
            WaterTop = 0.0;
        }
        Title = W.Name;
    }
    else
    {
        std::printf("unknown kind %s\n", Kind.c_str());
        return 2;
    }

    Look = ResolveMood(Text("mood", Mood));
    Look.Width  = static_cast<uint32_t>(Number("width", 1500));
    Look.Height = static_cast<uint32_t>(Number("height", 860));
    Look.Supersampling = static_cast<uint32_t>(Number("ss", 1.0));
    PortraitCamera Camera {};
    Camera.Yaw         = Number("yaw", 62.0) * 0.017453292519943295;
    Camera.Pitch       = Number("pitch", 12.0) * 0.017453292519943295;
    Camera.FieldOfView = Number("fov", 34.0) * 0.017453292519943295;
    Camera.Distance    = Number("distance", Extent * 3.3);
    Camera.Focus       = { Focus[0], Focus[1], Focus[2] };
    // The lens stays above the sea and the bed it looks across
    const double Surface = std::max(WaterTop, GroundTop) + 1.6, LensZ = Camera.Focus[2] + std::sin(Camera.Pitch) * Camera.Distance;
    if (LensZ < Surface) Camera.Focus[2] += Surface - LensZ;

    const std::vector<uint8_t> Rgba = Frontier::Exhibits::Marine::Rasterize(Scene, Camera, Look);
    const bool Written = Frontier::Exhibits::Marine::WritePng(Path, Look.Width, Look.Height, Rgba, Look.Supersampling);
    std::printf("%s -> %s  %zutris %zuvtx  %ux%u%s\n", Title.c_str(), Path.c_str(), Scene.Triangles.size(), Scene.Vertices.size(), Look.Width, Look.Height, Written ? "" : "  WRITE FAILED");
    return Written ? 0 : 1;
}
