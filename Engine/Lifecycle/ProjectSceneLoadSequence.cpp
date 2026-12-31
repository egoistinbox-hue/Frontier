/*============================================================================================================================================
                                                     PROJECTSCENELOADSEQUENCE.CPP
============================================================================================================================================*/
// Loads a project scene on its own thread while the running level keeps ticking, so a level switch only swaps finished data.

#include "Engine/Lifecycle/ProjectSceneLoadSequence.h"
#include "Engine/Configuration/HostHardwareProfile.h"
#include "Engine/GeometricRaster/GlobalIllumination/LevelContentPreparation.h"

#include <chrono>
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

bool ProjectSceneLoadSequence::QueryShouldLoadSynchronously(const ProjectEditorSceneRequest& Request) const
{
    std::scoped_lock Lock(LoadMutex);
    const auto Found = LoadTimings.find({ Request.ProjectSpacePath.generic_string(), Request.SceneVariantIndex });
    if (Found == LoadTimings.end() || Found->second.SynchronousMs < 0.0)
    {
        return false;
    } // End if (measured timing check)
    return Found->second.BackgroundMs < 0.0 || Found->second.SynchronousMs <= Found->second.BackgroundMs;
}

void ProjectSceneLoadSequence::RecordSynchronousLoad(const ProjectEditorSceneRequest& Request, double Milliseconds)
{
    std::scoped_lock Lock(LoadMutex);
    LoadTimings[{ Request.ProjectSpacePath.generic_string(), Request.SceneVariantIndex }].SynchronousMs = Milliseconds;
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
        const auto LoadStart = std::chrono::steady_clock::now();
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
        Scene->LoadMilliseconds = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - LoadStart).count(); // [ms]
        std::scoped_lock Lock(LoadMutex);
        if (!DiscardResult)
        {
            LoadTimings[{ Load.Request.ProjectSpacePath.generic_string(), Load.Request.SceneVariantIndex }].BackgroundMs = Scene->LoadMilliseconds;
            Finished = std::move(Scene);
        } // End if (wanted result check)
    }
}

} // namespace Frontier::Lifecycle
