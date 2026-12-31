// Compares loading everything before the first tick with GeometryStreamSchedule on the same sections and a virtual clock.
// Disk rates are assumptions, so the output shows the behaviour of the schedule and not the speed of a real disk.

#include "Engine/SpatialAcceleration/GeometryStreamSchedule.h"

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <deque>
#include <vector>

using namespace Frontier;
using namespace Frontier::SpatialAcceleration;

namespace
{

struct PendingRead
{
    uint32_t SectionIndex = 0u;  // [-]
    double   FinishTime   = 0.0; // [s]
};

[[nodiscard]] std::vector<GeometrySection> ConstructLevel()
{
    constexpr double LevelShares[3] = { 0.05, 0.20, 0.75 }; // [-] - Coarse to fine
    std::vector<GeometrySection> Sections {};
    uint64_t Offset = 0ull; // [B]
    for (uint32_t Object = 0u; Object < 36u; ++Object)
    {
        for (uint32_t Level = 0u; Level < 3u; ++Level)
        {
            const double Size = (0.4 + 0.035 * Object) * LevelShares[Level]; // [MB]
            Sections.push_back({ Object, Level, Offset, Size, 0.02 / ((1.0 + Object % 7) * (1u << (2u * Level))) });
            Offset += static_cast<uint64_t>(Size * 1.0e6);
        }
    }
    return Sections;
}

void StreamLevel(const char* Label, const Configuration::HardwareAdaptiveLimits& Limits, double ReadRate, double SeekTime)
{
    constexpr double TickDuration = 1.0 / 60.0; // [s]
    const std::vector<GeometrySection> Sections = ConstructLevel();
    double TotalSize = 0.0; // [MB]
    for (const GeometrySection& Section : Sections)
    {
        TotalSize += Section.SectionSize;
    }
    GeometryStreamSchedule Schedule {};
    Schedule.Initialize(Sections, Limits);
    std::deque<PendingRead> Pending {};
    double Now = 0.0, DiskFree = 0.0, UsableTime = 0.0, LargestTick = 0.0; // [s], [s], [s], [MB]
    while (!Schedule.QueryDetailComplete() && Now < 60.0)
    {
        for (const uint32_t SectionIndex : Schedule.SelectReads())
        {
            DiskFree = std::max(DiskFree, Now) + SeekTime + Sections[SectionIndex].SectionSize / ReadRate;
            Pending.push_back({ SectionIndex, DiskFree });
        }
        Now += TickDuration;
        while (!Pending.empty() && Pending.front().FinishTime <= Now)
        {
            Schedule.NotifyReadFinished(Pending.front().SectionIndex);
            Pending.pop_front();
        }
        double Uploaded = 0.0; // [MB]
        for (const UploadGrant& Grant : Schedule.SelectUploads())
        {
            Uploaded += Grant.GrantSize;
        }
        LargestTick = std::max(LargestTick, Uploaded);
        UsableTime  = (UsableTime == 0.0 && Schedule.QueryLevelUsable()) ? Now : UsableTime;
    }
    const double BlockingTime = 36.0 * SeekTime + TotalSize / ReadRate; // [s] - One read per object, nothing shown before the end
    std::printf("%s: blocking usable after %.0f ms with %.1f MB in one tick, streaming usable after %.0f ms, complete after %.0f ms, largest tick %.1f MB\n", Label, 1000.0 * BlockingTime, TotalSize, 1000.0 * UsableTime, 1000.0 * Now, LargestTick);
}

} // namespace

int main()
{
    StreamLevel("HDD  (120 MB/s, 10 ms seek)", { .UploadLimitPerTick = 4.0, .DecodeThreadCount = 2u, .ReadQueueDepth = 1u, .ReadChunkSize = 8.0, .SequentialReadOrder = true }, 120.0, 0.010);
    StreamLevel("SATA (500 MB/s, 0.1 ms)", { .UploadLimitPerTick = 9.8, .DecodeThreadCount = 8u, .ReadQueueDepth = 8u, .ReadChunkSize = 2.0, .SequentialReadOrder = false }, 500.0, 0.0001);
    StreamLevel("NVMe (3000 MB/s, 0.05 ms)", { .UploadLimitPerTick = 19.7, .DecodeThreadCount = 15u, .ReadQueueDepth = 32u, .ReadChunkSize = 1.0, .SequentialReadOrder = false }, 3000.0, 0.00005);
    return 0;
}
