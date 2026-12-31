/*============================================================================================================================================
                                                     PROJECTSCENELOADSEQUENCE.CPP
============================================================================================================================================*/
// Loads a project scene on its own thread while the running level keeps ticking, so a level switch only swaps finished data.

#include "Engine/Lifecycle/ProjectSceneLoadSequence.h"
#include "Engine/Configuration/HostHardwareProfile.h"
#include "Engine/GeometricRaster/GlobalIllumination/LevelContentPreparation.h"

#include <exception>
#include <utility>

namespace Frontier::Lifecycle
{

void ProjectSceneLoadSequence::Start(const ProjectEditorSceneAdapter& Adapter, ProjectEditorSceneRequest Request)
{
    std::scoped_lock Lock(LoadMutex);
    Queued        = QueuedLoad { Adapter, std::move(Request) };
    Finished      = nullptr;
    DiscardResult = Running;
    // A running loader picks up the queued request by itself
    if (!Running)
    {
        Running      = true;
        LoaderThread = std::jthread([this]() { RunLoads(); });
    } // End if (idle loader check)
}

std::unique_ptr<LoadedProjectScene> ProjectSceneLoadSequence::TakeFinished()
{
    std::scoped_lock Lock(LoadMutex);
    return std::move(Finished);
}

void ProjectSceneLoadSequence::Discard()
{
    std::scoped_lock Lock(LoadMutex);
    Queued.reset();
    Finished      = nullptr;
    DiscardResult = Running;
}

bool ProjectSceneLoadSequence::QueryRunning() const
{
    std::scoped_lock Lock(LoadMutex);
    return Finished != nullptr || Queued.has_value() || (Running && !DiscardResult);
}

void ProjectSceneLoadSequence::RunLoads()
{
    while (true)
    {
        QueuedLoad Load {};
        {
            std::scoped_lock Lock(LoadMutex);
            if (!Queued.has_value())
            {
                Running = false;
                return;
            } // End if (queued load check)
            Load = std::move(*Queued);
            Queued.reset();
            DiscardResult = false;
        }
        auto Scene     = std::make_unique<LoadedProjectScene>();
        Scene->Bundle  = std::make_unique<GeometricRaster::ShowcaseWorldSceneBundle>();
        Scene->Request = Load.Request;
        try
        {
            Scene->Succeeded = Load.Adapter.ConstructEditorScene(Load.Request, *Scene->Bundle, Scene->Result, Scene->Diagnostic);
            if (Scene->Succeeded)
            {
                GeometricRaster::PrepareLevelContent(Scene->Bundle->Scene, Configuration::HostHardwareProfile::QueryProcessProfile().Limits.DecodeThreadCount);
            } // End if (loaded scene check)
        }
        catch (const std::exception& Failure)
        {
            Scene->Succeeded  = false;
            Scene->Diagnostic = Failure.what();
        }
        std::scoped_lock Lock(LoadMutex);
        if (!DiscardResult)
        {
            Finished = std::move(Scene);
        } // End if (wanted result check)
    }
}

} // namespace Frontier::Lifecycle
