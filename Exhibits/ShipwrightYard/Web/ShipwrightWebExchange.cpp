/*============================================================================================================================================
                                                         SHIPWRIGHTWEBEXCHANGE.CPP
============================================================================================================================================*/
// 🧩 WebAssembly entry points of the port: hands C++ construction, engineering solves and baked playback to the browser, with no Jolt dependency

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselRegistry.h"
#include "Engine/SimulationSpace/StructuralSpace/BakedEventPlayback.h"
#include "Engine/SimulationSpace/StructuralSpace/BondedStructureSolver.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselStructure.h"

#include <chrono>
#include <memory>
#include <string>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define SHIPWRIGHT_EXPORT EMSCRIPTEN_KEEPALIVE extern "C"
#else
#define SHIPWRIGHT_EXPORT extern "C"
#endif

namespace
{

using namespace Frontier::GeometrySpace::Nautical;
using namespace Frontier::SimulationSpace::StructuralSpace;

struct BuiltVessel
{
    VesselPackage                 Vessel    {};
    BondedStructure               Structure {};
    std::unique_ptr<BakedStructuralEvent> Event {};
    std::unique_ptr<BakedEventPlayback>   Playback {};
    double                        BuildMs   = 0.0;
};

std::vector<std::unique_ptr<BuiltVessel>> Handles;
std::string                               Reply;

[[nodiscard]] std::string Escape(const std::string& Text)
{
    std::string Out;
    for (const char c : Text)
    {
        if (c == '"' || c == '\\') Out += '\\';
        Out += c == '\n' ? ' ' : c;
    }
    return Out;
}

[[nodiscard]] std::string Lane(const void* Data, std::size_t Count, std::size_t BytesEach)
{
    return "\"ptr\":" + std::to_string(reinterpret_cast<std::uintptr_t>(Data)) + ",\"count\":" + std::to_string(Count * BytesEach);
}

} // namespace

SHIPWRIGHT_EXPORT int ShipwrightVersion() { return 1; }

SHIPWRIGHT_EXPORT const char* ShipwrightRegistry()
{
    Reply = "[";
    bool First = true;
    for (const VesselSpecification& Entry : EnumerateVessels())
    {
        if (!First) Reply += ",";
        First = false;
        const int ClassIndex = static_cast<int>(Entry.Class);
        Reply += "{\"key\":\"" + Entry.Key + "\",\"name\":\"" + Escape(Entry.Name) + "\",\"title\":\"" + Escape(Entry.Title) + "\",\"class\":" + std::to_string(ClassIndex) + ",\"length\":" + std::to_string(Entry.Length) + ",\"breadth\":" + std::to_string(Entry.Breadth) + ",\"masts\":" + std::to_string(Entry.Masts.size()) + ",\"story\":\"" + Escape(Entry.Story) + "\"}";
    }
    Reply += "]";
    return Reply.c_str();
}

SHIPWRIGHT_EXPORT const char* ShipwrightBuild(const char* Key)
{
    const auto Start = std::chrono::steady_clock::now();
    auto Built = std::make_unique<BuiltVessel>();
    Built->Vessel    = ConstructVessel(QueryVessel(Key));
    Built->Structure = MeasureVessel(Built->Vessel);
    Built->BuildMs   = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Start).count();
    const int Handle = static_cast<int>(Handles.size());
    const TimberSurface& S = Built->Vessel.Surface;
    const std::string Body =
        "{\"key\":\"" + Built->Vessel.Spec.Key + "\",\"name\":\"" + Escape(Built->Vessel.Spec.Name) + "\",\"vertices\":" + std::to_string(S.CountVertices()) + ",\"triangles\":" + std::to_string(S.Index.size() / 3u) +
        ",\"cells\":" + std::to_string(Built->Vessel.CountCells()) + ",\"units\":" + std::to_string(Built->Structure.Units.size()) + ",\"joints\":" + std::to_string(Built->Structure.Joints.size()) + ",\"buildMs\":" + std::to_string(Built->BuildMs) +
        ",\"position\":{" + Lane(S.Position.data(), S.Position.size(), sizeof(float)) + "},\"normal\":{" + Lane(S.Normal.data(), S.Normal.size(), sizeof(int16_t)) + "},\"tint\":{" + Lane(S.Tint.data(), S.Tint.size(), sizeof(uint8_t)) +
        "},\"mark\":{" + Lane(S.Mark.data(), S.Mark.size(), sizeof(uint8_t)) + "},\"cell\":{" + Lane(S.Cell.data(), S.Cell.size(), sizeof(uint16_t)) + "},\"index\":{" + Lane(S.Index.data(), S.Index.size(), sizeof(uint32_t)) +
        "},\"bounds\":{\"low\":[" + std::to_string(Built->Vessel.Low.X) + "," + std::to_string(Built->Vessel.Low.Y) + "," + std::to_string(Built->Vessel.Low.Z) + "],\"high\":[" + std::to_string(Built->Vessel.High.X) + "," + std::to_string(Built->Vessel.High.Y) + "," + std::to_string(Built->Vessel.High.Z) +
        "]},\"length\":" + std::to_string(Built->Vessel.Spec.Length) + ",\"breadth\":" + std::to_string(Built->Vessel.Spec.Breadth) + ",\"freeboard\":" + std::to_string(Built->Vessel.Spec.Freeboard) + "}";
    Handles.push_back(std::move(Built));
    Reply = Body;
    return Reply.c_str();
}

SHIPWRIGHT_EXPORT void ShipwrightRelease(int Handle)
{
    if (Handle >= 0 && Handle < static_cast<int>(Handles.size())) Handles[static_cast<std::size_t>(Handle)].reset();
}

// Solve one structural event of a built vessel and hold the baked playback for the renderer.
SHIPWRIGHT_EXPORT const char* ShipwrightSolve(int Handle, int EventKind, double Severity, double Condition, double Duration, int Seed)
{
    if (Handle < 0 || Handle >= static_cast<int>(Handles.size()) || !Handles[static_cast<std::size_t>(Handle)]) return "{\"fault\":\"unknown vessel handle\"}";
    BuiltVessel& Built = *Handles[static_cast<std::size_t>(Handle)];
    const auto Start = std::chrono::steady_clock::now();
    BondedStructureSolver Solver(Built.Structure, { .Category = static_cast<StructuralEventCategory>(EventKind), .Severity = Severity, .Condition = Condition, .Duration = Duration, .Seed = Seed });
    Built.Event    = std::make_unique<BakedStructuralEvent>(Solver.Solve(60.0));
    Built.Playback = std::make_unique<BakedEventPlayback>(Built.Vessel, Built.Structure, *Built.Event, EventKind == static_cast<int>(StructuralEventCategory::Magazine), Seed + 11);
    const StructuralEventReport& R = Built.Event->Report;
    const double Ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - Start).count();
    Reply = "{\"stepUs\":" + std::to_string(R.Step * 1.0e6) + ",\"steps\":" + std::to_string(R.Steps) + ",\"broken\":" + std::to_string(R.Broken) + ",\"joints\":" + std::to_string(R.Joints) + ",\"firstFailure\":" + std::to_string(R.FirstFailure) +
            ",\"firstPlace\":\"" + Escape(R.FirstPlace) + "\",\"restUse\":" + std::to_string(R.RestUse) + ",\"closure\":" + std::to_string(R.Closure) + ",\"islands\":" + std::to_string(R.Islands) + ",\"cables\":" + std::to_string(R.Cables) + ",\"wallMs\":" + std::to_string(Ms) + ",\"rate\":" + std::to_string(Built.Event->Rate) +
            ",\"frames\":" + std::to_string(Built.Event->ReadingCount) + ",\"cells\":" + std::to_string(Built.Event->CellCount) + ",\"poses\":{" + Lane(Built.Event->Poses.data(), Built.Event->Poses.size(), sizeof(float)) + "},\"stress\":{" + Lane(Built.Event->Stress.data(), Built.Event->Stress.size(), sizeof(uint8_t)) +
            "},\"ledger\":{" + Lane(Built.Event->Ledger.data(), Built.Event->Ledger.size(), sizeof(float)) + "},\"flood\":{" + Lane(Built.Event->Flood.data(), Built.Event->Flood.size(), sizeof(float)) + "},\"breaks\":{\"times\":{" + Lane(Built.Event->BreakTime.data(), Built.Event->BreakTime.size(), sizeof(float)) + "},\"joints\":{" + Lane(Built.Event->BreakJoint.data(), Built.Event->BreakJoint.size(), sizeof(uint32_t)) + "}}}";
    return Reply.c_str();
}

// Playback pose and per-cell stress at one instant, for the viewer that draws the live surface.
SHIPWRIGHT_EXPORT const char* ShipwrightPlay(int Handle, double ToSeconds)
{
    if (Handle < 0 || Handle >= static_cast<int>(Handles.size()) || !Handles[static_cast<std::size_t>(Handle)]) return "{\"fault\":\"unknown vessel handle\"}";
    BuiltVessel& Built = *Handles[static_cast<std::size_t>(Handle)];
    if (!Built.Playback) return "{\"fault\":\"no solved event\"}";
    Built.Playback->Skip(ToSeconds);
    Built.Playback->Rigging.Step(1.0 / 60.0, ToSeconds, nullptr, 0.5);
    Built.Playback->Damage.DrainRevision();
    const VesselDamage& Damage = Built.Playback->Damage;
    Reply = "{\"time\":" + std::to_string(Built.Playback->QueryTime()) + ",\"duration\":" + std::to_string(Built.Playback->QueryDuration()) + ",\"timbersParted\":" + std::to_string(Damage.TimbersParted) + ",\"stress\":{" + Lane(Built.Playback->Stress.data(), Built.Playback->Stress.size(), sizeof(float)) + "},\"placement\":{" + Lane(Damage.Placement.data(), Damage.Placement.size(), sizeof(RigidPlacement)) + "},\"sheet\":{" + Lane(Built.Playback->Rigging.Points.data(), Built.Playback->Rigging.Points.size(), sizeof(float)) + "},\"sheets\":" + std::to_string(Built.Vessel.Sails.size()) + ",\"sheetSize\":" + std::to_string(Deformable::RiggingDynamics::SheetSize) + "}";
    return Reply.c_str();
}

#ifndef __EMSCRIPTEN__
int main() { return 0; }
#endif
