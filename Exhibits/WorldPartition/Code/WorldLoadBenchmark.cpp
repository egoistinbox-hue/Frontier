/*============================================================================================================================================
                                                          WORLDLOADBENCHMARK.CPP
============================================================================================================================================*/
// 🧩 Measured C++20 load-strategy benchmark: RAM cache vs sequential .FrontierBakePack vs parallel multi-file vs multi-thread CPU rebuild

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <algorithm>
#include <chrono>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <string>
#include <thread>
#include <vector>

namespace
{

struct LoadScenarioResult
{
    std::string Label           {};
    uint32_t    AssetCount      = 0u;
    uint32_t    AssetBytes      = 0u;
    double      RamHitMs        = 0.0;
    double      SequentialPackMs= 0.0;
    double      ParallelFilesMs = 0.0;
    double      CpuRebuildMs    = 0.0;
};

[[nodiscard]] uint64_t MixDeterministic(uint64_t SeedValue) noexcept
{
    uint64_t Mixed = SeedValue + 0x9E3779B97F4A7C15ull;
    Mixed = (Mixed ^ (Mixed >> 30u)) * 0xBF58476D1CE4E5B9ull;
    Mixed = (Mixed ^ (Mixed >> 27u)) * 0x94D049BB133111EBull;
    return Mixed ^ (Mixed >> 31u);
}

void SynthesizeAssetBlob(uint32_t AssetIndex, std::vector<uint8_t>& OutBlob)
{
    const std::size_t WordCount = OutBlob.size() / sizeof(uint64_t);
    auto* Words = reinterpret_cast<uint64_t*>(OutBlob.data());
    uint64_t Cursor = static_cast<uint64_t>(AssetIndex) * 1315423911ull + 17ull;
    for (std::size_t WordIndex = 0u; WordIndex < WordCount; ++WordIndex)
    {
        Cursor = MixDeterministic(Cursor ^ WordIndex);
        Words[WordIndex] = Cursor;
    }
}

[[nodiscard]] LoadScenarioResult ExecuteScenario(
    const std::string&           Label,
    const std::filesystem::path& BenchDir,
    uint32_t                     AssetCount,
    uint32_t                     AssetBytes,
    uint32_t                     WorkerCount)
{
    LoadScenarioResult Result{};
    Result.Label      = Label;
    Result.AssetCount = AssetCount;
    Result.AssetBytes = AssetBytes;

    std::filesystem::create_directories(BenchDir);
    std::vector<std::vector<uint8_t>> RamCache(AssetCount);
    std::vector<std::filesystem::path> IndividualPaths(AssetCount);
    const std::filesystem::path PackPath = BenchDir / "Combined.FrontierBakePack";

    {
        std::ofstream PackOut(PackPath, std::ios::binary | std::ios::trunc);
        for (uint32_t Index = 0u; Index < AssetCount; ++Index)
        {
            RamCache[Index].resize(AssetBytes, 0u);
            SynthesizeAssetBlob(Index, RamCache[Index]);
            PackOut.write(reinterpret_cast<const char*>(RamCache[Index].data()), static_cast<std::streamsize>(AssetBytes));

            IndividualPaths[Index] = BenchDir / ("Asset_" + std::to_string(Index) + ".fslh");
            std::ofstream FileOut(IndividualPaths[Index], std::ios::binary | std::ios::trunc);
            FileOut.write(reinterpret_cast<const char*>(RamCache[Index].data()), static_cast<std::streamsize>(AssetBytes));
        }
    }

    constexpr uint32_t RepeatCount = 5u;

    // 1. RAM cache hit (SharedAccelerationRepository retained across portal jump)
    volatile uint64_t ChecksumSink = 0ull;
    {
        const auto Start = std::chrono::steady_clock::now();
        for (uint32_t Round = 0u; Round < RepeatCount; ++Round)
        {
            for (uint32_t Index = 0u; Index < AssetCount; ++Index)
            {
                ChecksumSink = ChecksumSink + RamCache[Index][0] + RamCache[Index][AssetBytes - 1u];
            }
        }
        const auto End = std::chrono::steady_clock::now();
        Result.RamHitMs = std::chrono::duration<double, std::milli>(End - Start).count() / static_cast<double>(RepeatCount);
    }

    // 2. Single sequential .FrontierBakePack read
    {
        std::vector<uint8_t> PackBuffer(static_cast<std::size_t>(AssetCount) * AssetBytes);
        const auto Start = std::chrono::steady_clock::now();
        for (uint32_t Round = 0u; Round < RepeatCount; ++Round)
        {
            std::ifstream PackIn(PackPath, std::ios::binary);
            PackIn.read(reinterpret_cast<char*>(PackBuffer.data()), static_cast<std::streamsize>(PackBuffer.size()));
            ChecksumSink = ChecksumSink + PackBuffer[0] + PackBuffer.back();
        }
        const auto End = std::chrono::steady_clock::now();
        Result.SequentialPackMs = std::chrono::duration<double, std::milli>(End - Start).count() / static_cast<double>(RepeatCount);
    }

    // 3. Parallel lock-free multi-file reads (.fslh) across std::thread workers
    {
        std::vector<std::vector<uint8_t>> Loaded(AssetCount);
        for (auto& Slot : Loaded) Slot.resize(AssetBytes);

        const auto Start = std::chrono::steady_clock::now();
        for (uint32_t Round = 0u; Round < RepeatCount; ++Round)
        {
            std::vector<std::thread> Workers{};
            Workers.reserve(WorkerCount);
            for (uint32_t WorkerId = 0u; WorkerId < WorkerCount; ++WorkerId)
            {
                Workers.emplace_back([&, WorkerId]()
                {
                    for (uint32_t Index = WorkerId; Index < AssetCount; Index += WorkerCount)
                    {
                        std::ifstream FileIn(IndividualPaths[Index], std::ios::binary);
                        FileIn.read(reinterpret_cast<char*>(Loaded[Index].data()), static_cast<std::streamsize>(AssetBytes));
                    }
                });
            }
            for (auto& ThreadObj : Workers) ThreadObj.join();
            ChecksumSink = ChecksumSink + Loaded[0][0] + Loaded.back().back();
        }
        const auto End = std::chrono::steady_clock::now();
        Result.ParallelFilesMs = std::chrono::duration<double, std::milli>(End - Start).count() / static_cast<double>(RepeatCount);
    }

    // 4. Multi-threaded CPU rebuild (simulates BVH/surfel lattice baking work)
    {
        std::vector<std::vector<uint8_t>> Built(AssetCount);
        for (auto& Slot : Built) Slot.resize(AssetBytes);

        const auto Start = std::chrono::steady_clock::now();
        for (uint32_t Round = 0u; Round < RepeatCount; ++Round)
        {
            std::vector<std::thread> Workers{};
            Workers.reserve(WorkerCount);
            for (uint32_t WorkerId = 0u; WorkerId < WorkerCount; ++WorkerId)
            {
                Workers.emplace_back([&, WorkerId]()
                {
                    for (uint32_t Index = WorkerId; Index < AssetCount; Index += WorkerCount)
                    {
                        SynthesizeAssetBlob(Index, Built[Index]);
                    }
                });
            }
            for (auto& ThreadObj : Workers) ThreadObj.join();
            ChecksumSink = ChecksumSink + Built[0][0] + Built.back().back();
        }
        const auto End = std::chrono::steady_clock::now();
        Result.CpuRebuildMs = std::chrono::duration<double, std::milli>(End - Start).count() / static_cast<double>(RepeatCount);
    }

    (void)ChecksumSink;
    std::filesystem::remove_all(BenchDir);
    return Result;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    const uint32_t DetectedThreads = std::max(1u, std::min(8u, std::thread::hardware_concurrency()));
    std::cout << "=== Frontier Load Strategy Benchmark (" << DetectedThreads << " workers) ===\n";

    const LoadScenarioResult Lobby = ExecuteScenario(
        "Lobby (32x64 KB = 2 MiB)",
        "_ClaudeScratch/tmp/LoadBenchLobby",
        32u, 64u * 1024u, DetectedThreads);

    const LoadScenarioResult Match = ExecuteScenario(
        "Match (64x256 KB = 16 MiB)",
        "_ClaudeScratch/tmp/LoadBenchMatch",
        64u, 256u * 1024u, DetectedThreads);

    auto PrintRow = [](const LoadScenarioResult& Row)
    {
        std::cout << std::fixed << std::setprecision(3)
                  << Row.Label
                  << " | RAM=" << Row.RamHitMs << " ms"
                  << " | SeqPack=" << Row.SequentialPackMs << " ms"
                  << " | ParallelFiles=" << Row.ParallelFilesMs << " ms"
                  << " | CpuRebuild=" << Row.CpuRebuildMs << " ms\n";
    };
    PrintRow(Lobby);
    PrintRow(Match);

    std::filesystem::create_directories("Exhibits/WorldPartition/Results");
    std::ofstream JsonOut("Exhibits/WorldPartition/Results/LoadBenchmarkResults.json");
    JsonOut << std::fixed << std::setprecision(4);
    JsonOut << "{\n";
    JsonOut << "  \"workers\": " << DetectedThreads << ",\n";
    JsonOut << "  \"scenarios\": [\n";
    for (std::size_t Index = 0u; Index < 2u; ++Index)
    {
        const LoadScenarioResult& Row = (Index == 0u) ? Lobby : Match;
        JsonOut << "    {\n";
        JsonOut << "      \"label\": \"" << Row.Label << "\",\n";
        JsonOut << "      \"asset_count\": " << Row.AssetCount << ",\n";
        JsonOut << "      \"asset_bytes\": " << Row.AssetBytes << ",\n";
        JsonOut << "      \"ram_hit_ms\": " << Row.RamHitMs << ",\n";
        JsonOut << "      \"sequential_pack_ms\": " << Row.SequentialPackMs << ",\n";
        JsonOut << "      \"parallel_files_ms\": " << Row.ParallelFilesMs << ",\n";
        JsonOut << "      \"cpu_rebuild_ms\": " << Row.CpuRebuildMs << "\n";
        JsonOut << "    }" << (Index == 0u ? "," : "") << "\n";
    }
    JsonOut << "  ]\n}\n";
    return 0;
}
