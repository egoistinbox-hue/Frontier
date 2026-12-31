/*============================================================================================================================================
                                                      PROJECTSCENELOADSEQUENCE.H
============================================================================================================================================*/
// Loads a project scene on its own thread while the running level keeps ticking, so a level switch only swaps finished data.

#pragma once

#include "Engine/GeometricRaster/GlobalIllumination/ShowcaseGalleryScene.h"
#include "Engine/Lifecycle/ProjectEditorSceneRegistry.h"

#include <cstdint>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <string>
#include <thread>
#include <utility>

namespace Frontier::Lifecycle
{

/** Holds a scene that the loader thread has finished. */
struct LoadedProjectScene
{
    std::unique_ptr<GeometricRaster::ShowcaseWorldSceneBundle> Bundle {};
    ProjectEditorSceneRequest                                  Request {};
    ProjectEditorSceneResult                                   Result {};
    std::string                                                Diagnostic {};
    bool                                                       Succeeded = false; // [-]
    double                                                     LoadMilliseconds = 0.0; // [ms] - Loader-thread construct plus content preparation
};

/** Measured load times of one project scene, used to pick the faster switching strategy per project. */
struct ProjectLoadTiming
{
    double BackgroundMs   = -1.0; // [ms] - Last loader-thread load, -1 until measured
    double SynchronousMs  = -1.0; // [ms] - Last calling-thread load, -1 until measured
};

/** Runs one scene load at a time. A newer request replaces the result of an older one. */
class ProjectSceneLoadSequence
{
public:
    /** Starts loading, or queues the request behind the running load. */
    void Start(const ProjectEditorSceneAdapter& Adapter, ProjectEditorSceneRequest Request);

    /** Returns the finished scene once, or null while the load is running or idle. Never waits. */
    [[nodiscard]] std::unique_ptr<LoadedProjectScene> TakeFinished();

    /** Forgets the running and the queued request. */
    void Discard();

    /** Returns true while a requested scene has not been taken. */
    [[nodiscard]] bool QueryRunning() const;

    /** Returns true when a measured synchronous load of this scene was no slower than its background load. Small scenes load faster blocked than layered through reader, decode and upload threads. */
    [[nodiscard]] bool QueryShouldLoadSynchronously(const ProjectEditorSceneRequest& Request) const;

    /** Records a synchronous load so later switches to the same scene can pick it. */
    void RecordSynchronousLoad(const ProjectEditorSceneRequest& Request, double Milliseconds);

private:
    struct QueuedLoad
    {
        ProjectEditorSceneAdapter Adapter {};
        ProjectEditorSceneRequest Request {};
    };

    void RunLoads();

    mutable std::mutex                  LoadMutex {};
    std::optional<QueuedLoad>           Queued {};
    std::unique_ptr<LoadedProjectScene> Finished {};
    bool                                Running       = false; // [-]
    bool                                DiscardResult = false; // [-]

    /** Load timings by project path and scene variant. */
    std::map<std::pair<std::string, uint32_t>, ProjectLoadTiming> LoadTimings {};

    /** Declared last, so the thread has ended before the data above is released. */
    std::jthread LoaderThread {};
};

} // namespace Frontier::Lifecycle
