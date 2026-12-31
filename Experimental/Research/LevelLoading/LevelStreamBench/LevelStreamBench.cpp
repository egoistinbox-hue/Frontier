// Measures level loading, switching, uploads and raster commands with the real engine files. The same source builds against the baseline
// and against the changed tree (-DSTREAMING_ENGINE), so both runs use the same data and the same steps.

#include <condition_variable>
#include <filesystem>
#include <fstream>
#include <functional>
#include <future>
#include <iostream>
#include <map>
#include <memory>
#include <mutex>
#include <regex>
#include <sstream>
#include <thread>
#include <unordered_map>
#include <vector>
#include <volk.h>
#define private public
#include "Engine/GeometricRaster/GlobalIllumination/VulkanWorldRenderSequence.h"
#undef private
#include "Engine/Codecs/WorldSpaceCodec.h"
#include "Engine/Configuration/HostHardwareProfile.h"
#include "Source/Serialization/AutoSpaceSpaceResourceRepository.h"
#ifdef STREAMING_ENGINE
#include "Engine/GeometricRaster/GlobalIllumination/LevelContentPreparation.h"
#include "Engine/Lifecycle/ProjectSceneLoadSequence.h"
#include "Engine/Serialization/Container/LoadingTimeline.h"
#endif

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <fcntl.h>
#include <unistd.h>

using namespace Frontier;
using namespace Frontier::GeometricRaster;
using namespace AutoSpace;
using Clock = std::chrono::steady_clock;

namespace
{

constexpr uint32_t Width = 640u, Height = 360u;
const std::filesystem::path ProjectRoot = std::filesystem::path(FRONTIER_REPO_ROOT_DIR) / "Projects/AutoSpace";
std::string ReadbackShader;

double Since(Clock::time_point Start) { return std::chrono::duration<double, std::milli>(Clock::now() - Start).count(); }

double Median(std::vector<double> Numbers)
{
    std::sort(Numbers.begin(), Numbers.end());
    return Numbers.empty() ? 0.0 : Numbers[Numbers.size() / 2u];
}

double Highest(const std::vector<double>& Numbers) { return Numbers.empty() ? 0.0 : *std::max_element(Numbers.begin(), Numbers.end()); }

std::string List(const std::vector<double>& Numbers)
{
    std::string Text = "[";
    for (const double Number : Numbers)
    {
        char Part[32];
        std::snprintf(Part, sizeof(Part), "%s%.3f", Text.size() > 1u ? "," : "", Number);
        Text += Part;
    }
    return Text + "]";
}

double ResidentMemory() // [MB]
{
    long Pages = 0, Resident = 0;
    std::ifstream("/proc/self/statm") >> Pages >> Resident;
    return static_cast<double>(Resident) * static_cast<double>(sysconf(_SC_PAGESIZE)) * 1.0e-6;
}

/** Removes the project files from the page cache, so the next read comes from the disk. */
void EvictFiles()
{
    ::sync();
    for (const auto& Entry : std::filesystem::recursive_directory_iterator(ProjectRoot))
    {
        const int File = Entry.is_regular_file() ? ::open(Entry.path().c_str(), O_RDONLY) : -1;
        if (File >= 0)
        {
            (void)::posix_fadvise(File, 0, 0, POSIX_FADV_DONTNEED);
            ::close(File);
        }
    }
}

struct Level
{
    std::unique_ptr<ShowcaseWorldSceneBundle> Bundle = std::make_unique<ShowcaseWorldSceneBundle>();
    std::vector<LobbyLoadedCameraPreset>      Cameras {};
};

bool Load(uint32_t Lobby, Level& Out)
{
    LobbyArchiveSummary Summary {};
    std::string         Diagnostic {};
    if (!AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk(ProjectRoot, static_cast<StudioLobbyId>(Lobby), Width, Height, *Out.Bundle, Out.Cameras, Summary, Diagnostic))
    {
        std::fprintf(stderr, "%s\n", Diagnostic.c_str());
        std::exit(2);
    }
    return true;
}

/** Runs the geometry part of a rendered tick with the functions and the order of ExecuteWorldRenderDispatch. */
struct GeometryLoop
{
    VulkanInterchange         Device {};
    VulkanWorldRenderSequence Renderer {};
    uint32_t                  Slot        = 0u;
    uint32_t                  Program     = UINT32_MAX;
    DeviceBufferResource      ReadbackBuffer {};

    explicit GeometryLoop(const char* ShaderDirectory)
    {
        std::string Diagnostic {};
        if (!Device.InitializeInterchange(FRONTIER_REPO_ROOT_DIR, &Diagnostic) || !Renderer.InitializeSequence(Device, ShaderDirectory))
        {
            std::fprintf(stderr, "device: %s\n", Diagnostic.c_str());
            std::exit(3);
        }
        Renderer.HarvestBackgroundIsaPrewarm(true);
        (void)Renderer.EnsureSamplerResources();
    }

    ~GeometryLoop()
    {
        Renderer.TeardownSequence();
        Device.ReleaseBuffer(ReadbackBuffer);
    }

    /** Returns the host time of the synchronization part. */
    double Tick(const WorldSceneSpecification& Scene, PerspectiveCameraBasis Camera, bool FinishNow = false)
    {
        Camera.ViewportWidthPx  = Width;
        Camera.ViewportHeightPx = Height;
        const auto Start = Clock::now();
        Renderer.ReapRetiredDisplayImages(false);
#ifdef STREAMING_ENGINE
        Renderer.AdvanceGeometryStream(Camera, Scene, FinishNow);
#else
        (void)FinishNow;
#endif
        Renderer.SynchronizeCompressedBvh8Accelerator(Scene, true);
        Renderer.SynchronizeInstancedClusterPools(Scene, true);
        const double SyncTime = Since(Start);
        Slot = (Slot + 1u) % 2u;
        Renderer.RetireLiveFrameSlot(Slot, true);
        (void)Renderer.EnsurePrimaryVisTargets(Width, Height);
        Renderer.DispatchEncoder.SelectDescriptorRingSlot(Slot);
        Renderer.DispatchEncoder.ResetTransientDescriptors();
        VkCommandBuffer Cmd = Device.BeginSingleTimeCommands();
        Renderer.RecordPrimaryVisLayoutInitIfNeeded(Cmd);
        if (Renderer.PendingTlasGpuCopy) Renderer.RecordPendingCwbvhTlasUpload(Cmd, Slot, true);
        Renderer.RecordPendingClusterInstanceUpload(Cmd, Slot);
        const Mathematics::Axis3D Forward = Mathematics::NormalizeAxis(Camera.TargetPoint - Camera.CameraOrigin, { 0.0f, 1.0f, 0.0f });
        const Mathematics::Axis3D Right   = Mathematics::NormalizeAxis(Mathematics::EvaluateCross(Forward, Mathematics::Axis3D { 0.0f, 0.0f, 1.0f }), { 1.0f, 0.0f, 0.0f });
        const Mathematics::Axis3D Up      = Mathematics::EvaluateCross(Right, Forward);
        const float TanY = std::tan(Camera.VerticalFovRadians * 0.5f), TanX = TanY * static_cast<float>(Width) / static_cast<float>(Height);
        const float Origin[4] { Camera.CameraOrigin.X, Camera.CameraOrigin.Y, Camera.CameraOrigin.Z, TanX }, RightTan[4] { Right.X, Right.Y, Right.Z, TanY };
        const float UpNear[4] { Up.X, Up.Y, Up.Z, 0.08f }, ForwardFar[4] { Forward.X, Forward.Y, Forward.Z, 5000.0f };
        Renderer.RecordInstancedClusterVisTwoPhasePass(Cmd, Slot, Width, Height, Origin, RightTan, UpNear, ForwardFar, -1, 1.0f);
        Renderer.LiveFrameSlots[Slot].CommandBuffer  = Cmd;
        Renderer.LiveFrameSlots[Slot].TimelineSignal = Device.DispatchCommandBufferAsync(Cmd);
        return SyncTime;
    }

    void Drain()
    {
        Renderer.FlushAllAsyncDispatches();
        Renderer.RefreshClusterVisCountersFromHost();
    }

    /** Returns instance, cluster and triangle per pixel of the last tick. */
    std::vector<uint64_t> ReadPixels()
    {
        Drain();
        const uint64_t Size = static_cast<uint64_t>(Width) * Height * 8ull;
        if (Program == UINT32_MAX)
        {
            const std::array<VkDescriptorType, 3u> Slots { VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER };
            Program        = Renderer.DispatchEncoder.RegisterProgram(ReadbackShader, Slots, "ReadbackEntry");
            ReadbackBuffer = Device.AllocateBuffer(Size, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT);
        }
        Renderer.DispatchEncoder.SelectDescriptorRingSlot(3u);
        Renderer.DispatchEncoder.ResetTransientDescriptors();
        VkCommandBuffer Cmd = Device.BeginSingleTimeCommands();
        const std::array<ComputeSlotDescriptor, 3u> Slots {{
            { 0u, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, VK_NULL_HANDLE, 0ull, 0ull, Renderer.PrimaryVisImage2D.ViewHandle, VK_NULL_HANDLE, VK_IMAGE_LAYOUT_GENERAL },
            { 1u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, Renderer.VisibleClusterDrawBuffer.BufferHandle, VK_WHOLE_SIZE },
            { 2u, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, ReadbackBuffer.BufferHandle, VK_WHOLE_SIZE },
        }};
        (void)Renderer.DispatchEncoder.EncodeComputeDispatch(Cmd, Program, Slots, (Width + 7u) / 8u, (Height + 7u) / 8u, 1u);
        (void)Device.AwaitTimelineTick(Device.DispatchCommandBufferAsync(Cmd), 60000000000ull);
        Device.FreeCommandBuffer(Cmd);
        std::vector<uint64_t> Pixels(static_cast<std::size_t>(Width) * Height);
        std::memcpy(Pixels.data(), ReadbackBuffer.HostAddress, Size);
        return Pixels;
    }
};

uint64_t Hash(const std::vector<uint64_t>& Pixels)
{
    uint64_t Sum = 1469598103934665603ull;
    for (const uint64_t Pixel : Pixels) Sum = (Sum ^ Pixel) * 1099511628211ull;
    return Sum;
}

//------------------------------------------------------------------------------------------------------------------------

void MeasureLoads(std::FILE* Out, int Runs)
{
    std::fprintf(Out, "{\"decode_threads\":%u,\"loads\":[", Configuration::HostHardwareProfile::QueryProcessProfile().Limits.DecodeThreadCount);
    for (uint32_t Lobby = 1u; Lobby <= 4u; ++Lobby)
    {
        std::vector<double> Cold {}, Warm {}, Prepared {};
        { Level Warmup {}; Load(Lobby, Warmup); }
        for (int Run = 0; Run < Runs; ++Run)
        {
            EvictFiles();
            for (std::vector<double>* Times : { &Cold, &Warm })
            {
                Level      Current {};
                const auto Start = Clock::now();
                Load(Lobby, Current);
                Times->push_back(Since(Start));
#ifdef STREAMING_ENGINE
                const auto PrepareStart = Clock::now();
                PrepareLevelContent(Current.Bundle->Scene, Configuration::HostHardwareProfile::QueryProcessProfile().Limits.DecodeThreadCount);
                Prepared.push_back(Since(PrepareStart));
#endif
            }
        }
        std::fprintf(Out, "%s{\"level\":%u,\"cold_ms\":%.3f,\"warm_ms\":%.3f,\"prepare_ms\":%.3f,\"cold_runs\":%s,\"warm_runs\":%s}", Lobby > 1u ? "," : "", Lobby, Median(Cold), Median(Warm), Median(Prepared), List(Cold).c_str(), List(Warm).c_str());
    }
    std::fprintf(Out, "]}\n");
}

/** KeepRendering false lets the main thread sleep while the level loads. A software GPU takes its time from the CPU, a real one does not. */
void MeasureSwitches(std::FILE* Out, const char* Shaders, int Rounds, bool Cold, bool KeepRendering)
{
    GeometryLoop Loop(Shaders);
    Level        Active {};
    Load(4u, Active);
#ifdef STREAMING_ENGINE
    Lifecycle::ProjectSceneLoadSequence Loader {};
    std::vector<LobbyLoadedCameraPreset> NextCameras {};
    Lifecycle::ProjectEditorSceneAdapter Adapter {};
    Adapter.ConstructEditorScene = [&](const Lifecycle::ProjectEditorSceneRequest& Request, ShowcaseWorldSceneBundle& Bundle, Lifecycle::ProjectEditorSceneResult&, std::string& Diagnostic)
    {
        LobbyArchiveSummary Summary {};
        NextCameras.clear();
        return AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk(ProjectRoot, static_cast<StudioLobbyId>(Request.SceneVariantIndex), Width, Height, Bundle, NextCameras, Summary, Diagnostic);
    };
#endif
    Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
    Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
    for (int Tick = 0; Tick < 30; ++Tick) Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
    std::fprintf(Out, "{\"rounds\":%d,\"cold\":%s,\"rendering_while_loading\":%s,\"switches\":[", Rounds, Cold ? "true" : "false", KeepRendering ? "true" : "false");
    // The first round is not recorded, because it may have to build ray networks that later rounds find on the disk
    for (int Switch = -4; Switch < Rounds * 4; ++Switch)
    {
        const uint32_t Lobby = static_cast<uint32_t>((Switch + 4) % 4) + 1u;
        if (Cold) EvictFiles();
        std::vector<double> Intervals {}, Blocks {};
        const auto Start = Clock::now();
        auto       Last  = Start;
        double     Swap = 0.0, FirstPicture = 0.0, Usable = 0.0, Complete = 0.0;
        const auto Finish = [&](double Block) { Intervals.push_back(Since(Last)); Blocks.push_back(Block); Last = Clock::now(); };
#ifdef STREAMING_ENGINE
        Lifecycle::ProjectEditorSceneRequest Request {};
        Request.SceneVariantIndex = Lobby;
        std::unique_ptr<Lifecycle::LoadedProjectScene> Ready {};
        if (Loader.QueryShouldLoadSynchronously(Request))
        {
            // This lobby measured faster blocked than layered (see ProjectSceneLoadSequence): load here and let the shared tail stream its uploads up
            Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
            Active = {};
            const auto SyncStart = Clock::now();
            Load(Lobby, Active);
            PrepareLevelContent(Active.Bundle->Scene, Configuration::HostHardwareProfile::QueryProcessProfile().Limits.DecodeThreadCount);
            Loader.RecordSynchronousLoad(Request, Since(SyncStart));
            NextCameras      = Active.Cameras;
            Ready            = std::make_unique<Lifecycle::LoadedProjectScene>();
            Ready->Bundle    = std::move(Active.Bundle);
            Ready->Succeeded = true;
        }
        else
        {
            Loader.Start(Adapter, Request);
            while ((Ready = Loader.TakeFinished()) == nullptr)
            {
                if (KeepRendering)
                {
                    Finish(Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera));
                }
                else
                {
                    std::this_thread::sleep_for(std::chrono::milliseconds(1));
                    Finish(0.0);
                }
            }
        }
        const auto Block = Clock::now();
        Swap = Since(Start);
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Active.Bundle  = std::move(Ready->Bundle);
        Active.Cameras = NextCameras;
        Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
        const double SwapBlock = Since(Block);
        Finish(SwapBlock + Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera));
        // The reading keeps its values after the stream has finished
        while (Loop.Renderer.QueryGeometryStreamReading().Running)
        {
            Finish(Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera));
            if (FirstPicture == 0.0 && Loop.Renderer.QueryGeometryStreamReading().TickCount > 1u) FirstPicture = Since(Start);
        }
        const auto& Reading = Loop.Renderer.QueryGeometryStreamReading();
        const double StreamStart = std::chrono::duration<double, std::milli>(Loop.Renderer.StreamStartTime - Start).count();
        Usable   = StreamStart + Reading.UsableTime;
        Complete = StreamStart + Reading.CompleteTime;
        const double UploadSize = static_cast<double>(Reading.CopiedSize) * 1.0e-6, LargestTick = Reading.LargestTickSize;
        const uint32_t Ticks = Reading.TickCount;
#else
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Active = {};
        Load(Lobby, Active);
        Swap = Since(Start);
        Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
        const double Block = Since(Start);
        Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
        Finish(Block);
        Usable = Complete = Since(Start);
        double UploadSize = 0.0, LargestTick = 0.0;
        const uint32_t Ticks = 1u;
        for (const DeviceBufferResource* Buffer : { &Loop.Renderer.CwbvhNodeBuffer, &Loop.Renderer.CwbvhTriBuffer, &Loop.Renderer.CwbvhTriShadingBuffer, &Loop.Renderer.BvhEntryBuffer, &Loop.Renderer.ShadedTriangleBuffer }) UploadSize += static_cast<double>(Buffer->ByteCapacity) * 0.8e-6;
        LargestTick = UploadSize;
#endif
        for (int Tick = 0; Tick < 10; ++Tick) Finish(Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera));
        Loop.Drain();
        (void)FirstPicture;
        if (Switch < 0) continue;
        std::fprintf(Out, "%s{\"level\":%u,\"loaded_ms\":%.3f,\"usable_ms\":%.3f,\"complete_ms\":%.3f,\"longest_block_ms\":%.3f,\"longest_interval_ms\":%.3f,\"median_interval_ms\":%.3f,\"upload_mb\":%.3f,\"largest_tick_mb\":%.3f,\"upload_ticks\":%u,\"ram_mb\":%.3f,\"vram_mb\":%.3f,\"cluster_path\":%s,\"intervals\":%s}",
            Switch > 0 ? "," : "", Lobby, Swap, Usable, Complete, Highest(Blocks), Highest(Intervals), Median(Intervals), UploadSize, LargestTick, Ticks, ResidentMemory(), static_cast<double>(Loop.Device.QueryTrackedAllocatedBytes()) * 1.0e-6,
            Loop.Renderer.InstancedClusterVisReady ? "true" : "false", List(Intervals).c_str());
    }
    std::fprintf(Out, "]}\n");
}

void MeasureUploads(std::FILE* Out, const char* Shaders)
{
    GeometryLoop Loop(Shaders);
    std::fprintf(Out, "{\"uploads\":[");
    bool First = true;
    for (const auto& [PartSize, PartCount] : { std::pair<double, int> { 0.0625, 256 }, { 1.0, 64 }, { 8.0, 16 } })
    {
        const uint64_t             Bytes = static_cast<uint64_t>(PartSize * 1.0e6) & ~3ull;
        std::vector<uint8_t>       Source(Bytes, 0x5Au);
        std::vector<DeviceBufferResource> Targets(static_cast<std::size_t>(PartCount));
        for (auto& Target : Targets) Loop.Renderer.EnsureDeviceBufferCapacity(Target, Bytes, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT);
        std::vector<double> Host {}, Total {};
        for (int Run = 0; Run < 9; ++Run)
        {
            const auto Start = Clock::now();
            for (auto& Target : Targets) (void)Loop.Renderer.UploadToDeviceBuffer(Target, Source.data(), Bytes, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT);
#ifdef STREAMING_ENGINE
            (void)Loop.Renderer.Uploads.SubmitPending();
#endif
            Host.push_back(Since(Start));
            Loop.Device.WaitQueueIdleSafe();
            Total.push_back(Since(Start));
#ifdef STREAMING_ENGINE
            Loop.Renderer.Uploads.RetireFinished();
#endif
        }
        const double Size = static_cast<double>(Bytes) * PartCount * 1.0e-6;
        std::fprintf(Out, "%s{\"part_mb\":%.4f,\"parts\":%d,\"total_mb\":%.2f,\"host_ms\":%.3f,\"finished_ms\":%.3f,\"throughput_mb_s\":%.1f}", First ? "" : ",", PartSize, PartCount, Size, Median(Host), Median(Total), Size / Median(Total) * 1000.0);
        First = false;
        for (auto& Target : Targets) Loop.Device.ReleaseBuffer(Target);
    }
#ifdef STREAMING_ENGINE
    const auto Reading = Loop.Renderer.QueryUploadReading();
    std::fprintf(Out, "],\"submits\":%u,\"waits\":%u,\"wait_ms\":%.3f}\n", Reading.SubmitCount, Reading.WaitCount, Reading.WaitDuration);
#else
    std::fprintf(Out, "]}\n");
#endif
}

void MeasureRaster(std::FILE* Out, const char* Shaders)
{
    GeometryLoop Loop(Shaders);
    std::fprintf(Out, "{\"views\":[");
    bool First = true;
    for (uint32_t Lobby = 1u; Lobby <= 4u; ++Lobby)
    {
        Level Current {};
        Load(Lobby, Current);
#ifdef STREAMING_ENGINE
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
#else
        // The baseline loses the cluster path on a level switch, so this comparison restores it by hand
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Loop.Renderer.InstancedClusterVisReady = true;
#endif
        Loop.Renderer.SynchronizeSceneResources(Current.Bundle->Scene, true, true);
        std::vector<PerspectiveCameraBasis> Views { Current.Bundle->EditorCamera };
        for (const auto& Preset : Current.Cameras) if (Views.size() < 4u) Views.push_back(Preset.Camera);
        for (std::size_t View = 0u; View < Views.size(); ++View)
        {
            std::vector<uint64_t> Reference {};
#ifdef STREAMING_ENGINE
            for (const bool Merged : { false, true })
            {
                Loop.Renderer.ConfigureClusterMerging(Merged);
#else
            {
                const bool Merged = false;
#endif
                for (int Tick = 0; Tick < 4; ++Tick) Loop.Tick(Current.Bundle->Scene, Views[View], true);
                Loop.Drain();
                std::vector<double> Times {};
                for (int Tick = 0; Tick < 25; ++Tick)
                {
                    const auto Start = Clock::now();
                    Loop.Tick(Current.Bundle->Scene, Views[View], true);
                    Loop.Drain();
                    Times.push_back(Since(Start));
                }
                const auto&    Stats  = Loop.Renderer.QueryInstancedClusterVisStats();
                const std::vector<uint64_t> Image = Loop.ReadPixels();
                const uint64_t Pixels = Hash(Image);
                if (Reference.empty()) Reference = Image;
                std::size_t Differences = 0u;
                for (std::size_t Pixel = 0u; Pixel < Image.size(); ++Pixel) Differences += (Image[Pixel] != Reference[Pixel]) ? 1u : 0u;
#ifdef STREAMING_ENGINE
                const uint32_t Commands = Stats.LastRasterCommandCount, Calls = Stats.LastRasterCallCount;
#else
                const uint32_t Commands = Stats.LastTotalVisibleDraws, Calls = 2u;
#endif
                std::fprintf(Out, "%s{\"level\":%u,\"view\":%zu,\"merged\":%s,\"objects\":%u,\"visible_clusters\":%u,\"raster_commands\":%u,\"api_calls\":%u,\"pass_ms\":%.3f,\"different_pixels\":%zu,\"image_hash\":\"%016llx\"}", First ? "" : ",", Lobby, View, Merged ? "true" : "false", Stats.InstanceCount, Stats.LastTotalVisibleDraws, Commands, Calls, Median(Times), Differences, static_cast<unsigned long long>(Pixels));
                First = false;
            }
        }
    }
    std::fprintf(Out, "]}\n");
}

#ifdef STREAMING_ENGINE
/** Follows one level start tick by tick and counts the pixels that change, with and without blending. */
void MeasureArrival(std::FILE* Out, const char* Shaders)
{
    GeometryLoop Loop(Shaders);
    const VkPipeline BlendProgram = Loop.Renderer.ClusterVisBlendPipeline;
    std::fprintf(Out, "{\"arrivals\":[");
    bool First = true;
    for (const uint32_t Lobby : { 2u, 3u })
    for (const bool Blended : { false, true })
    {
        Loop.Renderer.ClusterVisBlendPipeline = Blended ? BlendProgram : VK_NULL_HANDLE;
        Level Current {};
        Load(Lobby, Current);
        PrepareLevelContent(Current.Bundle->Scene, 2u);
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Loop.Renderer.SynchronizeSceneResources(Current.Bundle->Scene, true, true);
        std::vector<std::vector<uint64_t>> Images {};
        std::vector<double> Times {}, Covered {}, Changed {};
        const auto Start = Clock::now();
        while (Loop.Renderer.QueryGeometryStreamReading().Running)
        {
            Loop.Tick(Current.Bundle->Scene, Current.Bundle->EditorCamera);
            Images.push_back(Loop.ReadPixels());
            Times.push_back(Since(Start));
        }
        for (int Tick = 0; Tick < 3; ++Tick) Loop.Tick(Current.Bundle->Scene, Current.Bundle->EditorCamera);
        const std::vector<uint64_t> Final = Loop.ReadPixels();
        for (std::size_t Tick = 0u; Tick < Images.size(); ++Tick)
        {
            std::size_t CoveredCount = 0u, ChangedCount = 0u;
            for (std::size_t Pixel = 0u; Pixel < Final.size(); ++Pixel)
            {
                CoveredCount += (Images[Tick][Pixel] != 0ull) ? 1u : 0u;
                // The first tick is compared with an empty picture
                ChangedCount += (Images[Tick][Pixel] != (Tick > 0u ? Images[Tick - 1u][Pixel] : 0ull)) ? 1u : 0u;
            }
            Covered.push_back(100.0 * static_cast<double>(CoveredCount) / static_cast<double>(Final.size()));
            Changed.push_back(100.0 * static_cast<double>(ChangedCount) / static_cast<double>(Final.size()));
        }
        // The same view without streaming is the reference
        Loop.Renderer.ConfigureGeometryStreaming(false);
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Loop.Renderer.SynchronizeSceneResources(Current.Bundle->Scene, true, true);
        for (int Tick = 0; Tick < 4; ++Tick) Loop.Tick(Current.Bundle->Scene, Current.Bundle->EditorCamera);
        const bool Same = Loop.ReadPixels() == Final;
        Loop.Renderer.ConfigureGeometryStreaming(true);
        std::fprintf(Out, "%s{\"level\":%u,\"blended\":%s,\"same_final_image\":%s,\"largest_change_percent\":%.3f,\"tick_ms\":%s,\"covered_percent\":%s,\"changed_percent\":%s}", First ? "" : ",", Lobby, Blended ? "true" : "false", Same ? "true" : "false", Highest(Changed), List(Times).c_str(), List(Covered).c_str(), List(Changed).c_str());
        First = false;
    }
    Loop.Renderer.ClusterVisBlendPipeline = BlendProgram;
    std::fprintf(Out, "]}\n");
}

/** Applies the real sections of each level to assumed disks and links. Nothing here is a measurement. */
void SimulateTiers(std::FILE* Out, const char* Shaders)
{
    struct Disk { const char* Name; Configuration::HardwareStorageClass Kind; double Rate; double Seek; };
    struct Link { const char* Name; uint32_t Generation; uint32_t Lanes; };
    const Disk Disks[] { { "HDD", Configuration::HardwareStorageClass::RotationalHdd, 150.0, 0.012 }, { "SATA SSD", Configuration::HardwareStorageClass::SolidStateSsd, 520.0, 0.0001 }, { "NVMe", Configuration::HardwareStorageClass::NvmeSsd, 3500.0, 0.00005 } };
    const Link Links[] { { "unknown link", 0u, 0u }, { "PCIe 3.0 x4", 3u, 4u }, { "PCIe 3.0 x16", 3u, 16u }, { "PCIe 4.0 x16", 4u, 16u } };
    GeometryLoop Loop(Shaders);
    std::fprintf(Out, "{\"simulated\":true,\"tiers\":[");
    bool First = true;
    for (uint32_t Lobby = 1u; Lobby <= 4u; ++Lobby)
    {
        Level Current {};
        Load(Lobby, Current);
        PrepareLevelContent(Current.Bundle->Scene, 2u);
        Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
        Loop.Renderer.SynchronizeSceneResources(Current.Bundle->Scene, true, true);
        Loop.Renderer.ScheduleGeometryStream(Current.Bundle->EditorCamera, Current.Bundle->Scene);
        const auto Sections = Loop.Renderer.StreamSections;
        double UploadSize = 0.0, FileSize = 0.0;
        for (const auto& Section : Sections) UploadSize += Section.SectionSize;
        std::vector<std::string> Seen {};
        Codecs::WorldSpaceDocumentModel Document {};
        std::string Diagnostic {};
        (void)Codecs::WorldSpaceDecoder::DecodeFromFile(AutoSpaceSpaceResourceRepository::ResolveLobbyWorldPath(ProjectRoot, static_cast<StudioLobbyId>(Lobby)), Document, Diagnostic);
        for (const auto& Place : Document.GeometryPlacements)
            if (std::find(Seen.begin(), Seen.end(), Place.GeometrySpacePath) == Seen.end())
            {
                Seen.push_back(Place.GeometrySpacePath);
                FileSize += static_cast<double>(std::filesystem::file_size(ProjectRoot / Place.GeometrySpacePath)) * 1.0e-6;
            }
        for (const Disk& Storage : Disks)
        for (const Link& Path : Links)
        {
            auto Profile = Configuration::HostHardwareProfile::ClassifySyntheticAdapter("Assumed", 0u, 0u, 8ull << 30u, true, false, 8u, 16u, 16ull << 30u, Storage.Kind);
            Profile.PcieLink.AchievableGeneration = Path.Generation;
            Profile.PcieLink.LaneWidth            = Path.Lanes;
            const auto   Limits   = Configuration::HostHardwareProfile::DeriveAdaptiveLimits(Profile);
            const double LinkRate = Path.Lanes == 0u ? 1500.0 : 0.75 * Configuration::HostHardwareProfile::EvaluatePcieThroughput(Path.Generation, Path.Lanes); // [MB/s]
            // Before: one seek per file, and the whole level crosses the link in one tick. After: one pass in disk order on hard disks.
            const double ReadBefore = 1000.0 * (FileSize / Storage.Rate + Storage.Seek * static_cast<double>(Seen.size()));
            const double ReadAfter  = 1000.0 * (FileSize / Storage.Rate + Storage.Seek * (Limits.SequentialReadOrder ? 1.0 : static_cast<double>(Seen.size()) / Limits.ReadQueueDepth));
            SpatialAcceleration::GeometryStreamSchedule Schedule {};
            auto ScheduleLimits = Limits;
            ScheduleLimits.SequentialReadOrder = false;
            ScheduleLimits.ReadQueueDepth      = UINT32_MAX;
            Schedule.Initialize(Sections, ScheduleLimits);
            for (const uint32_t Index : Schedule.SelectReads()) Schedule.NotifyReadFinished(Index);
            int    Ticks = 0, UsableTicks = 0;
            double LargestCopy = 0.0;
            while (!Schedule.QueryDetailComplete())
            {
                double TickSize = 0.0;
                Schedule.ConfigureUploadLimit(Schedule.QueryLevelUsable() ? Limits.UploadLimitPerTick : Limits.LoadingUploadLimitPerTick);
                for (const auto& Grant : Schedule.SelectUploads()) TickSize += Grant.GrantSize;
                LargestCopy = std::max(LargestCopy, 1000.0 * TickSize / LinkRate);
                ++Ticks;
                if (UsableTicks == 0 && Schedule.QueryLevelUsable()) UsableTicks = Ticks;
            }
            std::fprintf(Out, "%s{\"level\":%u,\"storage\":\"%s\",\"link\":\"%s\",\"file_mb\":%.2f,\"files\":%zu,\"upload_mb\":%.2f,\"upload_limit_mb\":%.2f,\"loading_limit_mb\":%.2f,\"decode_threads\":%u,\"read_before_ms\":%.2f,\"read_after_ms\":%.2f,\"copy_spike_before_ms\":%.2f,\"copy_spike_after_ms\":%.2f,\"usable_after_ms\":%.2f,\"complete_after_ms\":%.2f}",
                First ? "" : ",", Lobby, Storage.Name, Path.Name, FileSize, Seen.size(), UploadSize, Limits.UploadLimitPerTick, Limits.LoadingUploadLimitPerTick, Limits.DecodeThreadCount, ReadBefore, ReadAfter, 1000.0 * UploadSize / LinkRate, LargestCopy, UsableTicks * 1000.0 / 60.0, Ticks * 1000.0 / 60.0);
            First = false;
        }
    }
    std::fprintf(Out, "]}\n");
}
#endif

/** Records what each thread does during a switch to one level. */
void RecordTimeline(std::FILE* Out, const char* Shaders, uint32_t Lobby)
{
    GeometryLoop Loop(Shaders);
    Level Active {};
    Load(4u, Active);
    Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
    Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
    for (int Tick = 0; Tick < 30; ++Tick) Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
    EvictFiles();
    struct Lane { std::string Name; std::string Label; double Start; double End; double Size; };
    std::vector<Lane> Lanes {};
    const auto Start = Clock::now();
    const auto Append = [&](const char* Name, const char* Label, double Begin, double Size = 0.0) { Lanes.push_back({ Name, Label, Begin, Since(Start), Size }); };
#ifdef STREAMING_ENGINE
    Serialization::LoadingTimeline::Instance().Start();
    Lifecycle::ProjectSceneLoadSequence Loader {};
    Lifecycle::ProjectEditorSceneAdapter Adapter {};
    std::thread::id LoaderThread {};
    Adapter.ConstructEditorScene = [&](const Lifecycle::ProjectEditorSceneRequest& Request, ShowcaseWorldSceneBundle& Bundle, Lifecycle::ProjectEditorSceneResult&, std::string& Diagnostic)
    {
        LoaderThread = std::this_thread::get_id();
        const Serialization::LoadingInterval Interval("load level");
        LobbyArchiveSummary Summary {};
        std::vector<LobbyLoadedCameraPreset> Cameras {};
        return AutoSpaceSpaceResourceRepository::LoadLobbyFromDisk(ProjectRoot, static_cast<StudioLobbyId>(Request.SceneVariantIndex), Width, Height, Bundle, Cameras, Summary, Diagnostic);
    };
    Lifecycle::ProjectEditorSceneRequest Request {};
    Request.SceneVariantIndex = Lobby;
    Loader.Start(Adapter, Request);
    std::unique_ptr<Lifecycle::LoadedProjectScene> Ready {};
    while ((Ready = Loader.TakeFinished()) == nullptr)
    {
        const double Begin = Since(Start);
        Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
        Append("main thread", "old level tick", Begin);
    }
    double Begin = Since(Start);
    Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
    Active.Bundle = std::move(Ready->Bundle);
    Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
    Append("main thread", "swap level", Begin);
    uint64_t Copied = 0ull;
    while (Loop.Renderer.QueryGeometryStreamReading().Running)
    {
        Begin = Since(Start);
        const double SyncTime = Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
        Append("main thread", "new level tick", Begin);
        const uint64_t Now = Loop.Renderer.QueryGeometryStreamReading().CopiedSize;
        if (Now > Copied)
        {
            // Waiting here makes the ticks of this run longer, but it allows to read the GPU timestamps of each copy
            Loop.Drain();
            double CopyTime = 0.0; // [ms]
            for (const auto& Batch : Loop.Renderer.Uploads.Batches)
            {
                uint64_t Stamps[2] {};
                if (Batch.Timed && vkGetQueryPoolResults(Loop.Device.AccessDevice(), Loop.Renderer.Uploads.TimestampQueries, Batch.QueryBase, 2u, sizeof(Stamps), Stamps, sizeof(uint64_t), VK_QUERY_RESULT_64_BIT) == VK_SUCCESS)
                    CopyTime += static_cast<double>(Stamps[1] - Stamps[0]) * static_cast<double>(Loop.Device.QueryTimestampPeriodNs()) * 1.0e-6;
            }
            Lanes.push_back({ "GPU upload", "copy", Begin + SyncTime, Begin + SyncTime + CopyTime, static_cast<double>(Now - Copied) * 1.0e-6 });
            Copied = Now;
        }
    }
    std::map<std::thread::id, std::string> Names { { LoaderThread, "loader thread" } };
    for (const auto& Entry : Serialization::LoadingTimeline::Instance().Stop())
    {
        const bool Read = std::strcmp(Entry.Label, "read") == 0;
        if (!Read && !Names.contains(Entry.Thread)) Names[Entry.Thread] = "decode thread " + std::to_string(Names.size());
        Lanes.push_back({ Read ? "disk read" : Names[Entry.Thread], Entry.Label, Entry.StartTime, Entry.EndTime, static_cast<double>(Entry.ByteCount) * 1.0e-6 });
    }
#else
    Loop.Renderer.PurgeSceneResidencyForLevelSwitch();
    Active = {};
    double Begin = Since(Start);
    Load(Lobby, Active);
    Append("main thread", "load level (blocked)", Begin);
    Begin = Since(Start);
    Loop.Renderer.SynchronizeSceneResources(Active.Bundle->Scene, true, true);
    Append("main thread", "scene sync, uploads (blocked)", Begin);
    for (int Tick = 0; Tick < 5; ++Tick)
    {
        Begin = Since(Start);
        Loop.Tick(Active.Bundle->Scene, Active.Bundle->EditorCamera);
        Append("main thread", "new level tick", Begin);
    }
#endif
    std::fprintf(Out, "{\"level\":%u,\"lanes\":[", Lobby);
    for (std::size_t Index = 0u; Index < Lanes.size(); ++Index)
        std::fprintf(Out, "%s{\"lane\":\"%s\",\"label\":\"%s\",\"start_ms\":%.3f,\"end_ms\":%.3f,\"mb\":%.3f}", Index > 0u ? "," : "", Lanes[Index].Name.c_str(), Lanes[Index].Label.c_str(), Lanes[Index].Start, Lanes[Index].End, Lanes[Index].Size);
    std::fprintf(Out, "]}\n");
}

} // namespace

int main(int Count, char** Arguments)
{
    if (Count < 4)
    {
        std::fprintf(stderr, "usage: LevelStreamBench <loads|switches|switches-idle|switches-cold|uploads|raster|arrival|tiers|timeline|profile> <shader directory> <result file> [number]\n");
        return 1;
    }
    const std::string Mode   = Arguments[1];
    const int         Number = Count > 4 ? std::atoi(Arguments[4]) : 0;
    ReadbackShader           = std::string(Arguments[2]) + "/VisibleClusterReadback.comp.spv";
    (void)Configuration::HostHardwareProfile::QueryProcessProfile();
    std::FILE* Out = std::fopen(Arguments[3], "w");
    if (Mode == "loads") MeasureLoads(Out, Number > 0 ? Number : 9);
    if (Mode == "switches") MeasureSwitches(Out, Arguments[2], Number > 0 ? Number : 10, false, true);
    if (Mode == "switches-idle") MeasureSwitches(Out, Arguments[2], Number > 0 ? Number : 5, false, false);
    if (Mode == "switches-cold") MeasureSwitches(Out, Arguments[2], Number > 0 ? Number : 3, true, true);
    if (Mode == "uploads") MeasureUploads(Out, Arguments[2]);
    if (Mode == "raster") MeasureRaster(Out, Arguments[2]);
    if (Mode == "timeline") RecordTimeline(Out, Arguments[2], Number > 0 ? static_cast<uint32_t>(Number) : 1u);
#ifdef STREAMING_ENGINE
    if (Mode == "arrival") MeasureArrival(Out, Arguments[2]);
    if (Mode == "tiers") SimulateTiers(Out, Arguments[2]);
#endif
    if (Mode == "profile")
    {
        GeometryLoop Loop(Arguments[2]);
        std::fprintf(Out, "{\"line\":\"%s\"}\n", Configuration::HostHardwareProfile::QueryProcessProfile().FormatDiagnosticLine().c_str());
    }
    std::fclose(Out);
    return 0;
}
