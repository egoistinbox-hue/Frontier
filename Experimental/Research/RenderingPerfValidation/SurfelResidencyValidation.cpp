// Walks a camera over a flat 61 m floor and reports what each clipmap recentre does. Builds only ToroidalSurfelClipmap.cpp.
// The same source runs on the baseline commit and on the changed code.

#include "Engine/GeometricRaster/SurfelGi/ToroidalSurfelClipmap.h"

#include <algorithm>
#include <bit>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <memory>
#include <vector>

using namespace Frontier;
using namespace Frontier::GeometricRaster;

namespace
{

struct WalkResult
{
    uint32_t Recentres       = 0u;    // [-]
    uint32_t Transfers       = 0u;    // [-]
    uint32_t DetailSteps     = 0u;    // [-] - Times the detail scale of the whole level changed
    float    LowestSampleCap = 1.0e9f; // [-]
    double   LongestUpdate   = 0.0;   // [ms]
    double   LargestUpload   = 0.0;   // [MB]
};

//------------------------------------------------------------------------------
// Floor with seven detail levels
//------------------------------------------------------------------------------

void AppendPatch(SurfelLodForest& Floor, float X, float Y, uint8_t Level, int32_t Enclosing)
{
    const float Spacing = 0.24f * static_cast<float>(1u << Level); // [m]
    Floor.Px.push_back(X);
    Floor.Py.push_back(Y);
    Floor.Pz.push_back(0.0f);
    Floor.Nx.push_back(0.0f);
    Floor.Ny.push_back(0.0f);
    Floor.Nz.push_back(1.0f);
    Floor.Radius.push_back(Spacing * 1.3f);
    Floor.Error.push_back(Spacing);
    Floor.RayBiasError.push_back(0.01f);
    Floor.Bound.push_back(Spacing * 1.5f);
    Floor.Area.push_back(Spacing * Spacing);
    Floor.MatSlot.push_back(0u);
    Floor.Level.push_back(Level);
    Floor.ObjIdx.push_back(0u);
    Floor.Parent.push_back(Enclosing);
    Floor.FirstChild.push_back(-1);
    Floor.ChildCount.push_back(0u);
}

[[nodiscard]] std::shared_ptr<const SurfelLodForest> ConstructFloor()
{
    auto Floor = std::make_shared<SurfelLodForest>();
    for (int Tile = 0; Tile < 16; ++Tile)
    {
        AppendPatch(*Floor, (static_cast<float>(Tile % 4) - 1.5f) * 15.36f, (static_cast<float>(Tile / 4) - 1.5f) * 15.36f, 6u, -1);
        Floor->Roots.push_back(Tile);
    }
    for (std::size_t Index = 0u; Index < Floor->Px.size(); ++Index)
    {
        const uint8_t Level = Floor->Level[Index];
        // Level zero is the finest patch
        if (Level == 0u)
        {
            continue;
        } // End if (finest level check)
        const float Quarter = 0.06f * static_cast<float>(1u << Level), X = Floor->Px[Index], Y = Floor->Py[Index]; // [m]
        Floor->FirstChild[Index] = static_cast<int32_t>(Floor->Px.size());
        Floor->ChildCount[Index] = 4u;
        for (int Corner = 0; Corner < 4; ++Corner)
        {
            AppendPatch(*Floor, X + ((Corner % 2 == 0) ? -Quarter : Quarter), Y + ((Corner / 2 == 0) ? -Quarter : Quarter), static_cast<uint8_t>(Level - 1u), static_cast<int32_t>(Index));
        }
    }
    Floor->NodeCount = static_cast<uint32_t>(Floor->Px.size());
    return Floor;
}

//------------------------------------------------------------------------------
// Walk
//------------------------------------------------------------------------------

[[nodiscard]] WalkResult WalkCamera(const std::shared_ptr<const SurfelLodForest>& Floor, uint32_t Capacity)
{
    const MaterialSpace::CompactMaterialRegister Materials {};
    SurfelForestEntry Entry {};
    Entry.Forest = Floor;
    AdaptiveSurfelField Field {};
    Field.Initialize({ Entry }, Materials, Capacity);
    const std::vector<SurfelInstancePose> Poses { Entry.Pose };
    SurfelResidencyDelta Delta {};
    (void)Field.Update({ -20.0f, 0.0f, 1.7f }, 1.0f, false, true, Poses, Materials, Delta);
    float EarlierScale = Delta.AutoLodScale; // [-]
    WalkResult Result {};
    for (int Tick = 1; Tick <= 1200; ++Tick)
    {
        const float X    = -20.0f + static_cast<float>(Tick) / 30.0f; // [m]
        const auto Start = std::chrono::steady_clock::now();
        const bool Moved = Field.Update({ X, 0.0f, 1.7f }, 1.0f, false, false, Poses, Materials, Delta);
        const auto Stop  = std::chrono::steady_clock::now();
        // Updates without a recentre leave the level untouched
        if (!Moved)
        {
            continue;
        } // End if (recentre check)
        double Uploaded = (Delta.GeometryFloatCount + static_cast<double>(Delta.TransferWords.size())) * 4.0e-6; // [MB]
        for (const SurfelGridUploadSlice& Part : Delta.GridUploads)
        {
            Uploaded += Part.WordCount * 4.0e-6;
        }
        for (uint32_t Row = 0u; Row < Delta.TransferCount; ++Row)
        {
            Result.LowestSampleCap = std::min(Result.LowestSampleCap, std::bit_cast<float>(Delta.TransferWords[Row * kSurfelTransferRecordWords + 2u]));
        }
        Result.Recentres += 1u;
        Result.Transfers += Delta.TransferCount;
        Result.DetailSteps += (Delta.AutoLodScale != EarlierScale) ? 1u : 0u;
        Result.LongestUpdate = std::max(Result.LongestUpdate, std::chrono::duration<double, std::milli>(Stop - Start).count());
        Result.LargestUpload = std::max(Result.LargestUpload, Uploaded);
        EarlierScale = Delta.AutoLodScale;
    }
    return Result;
}

} // namespace

int main()
{
    const std::shared_ptr<const SurfelLodForest> Floor = ConstructFloor();
    for (const uint32_t Capacity : { 6000u, 7000u, 8000u, 9000u, 10000u, 65536u })
    {
        const WalkResult Result = WalkCamera(Floor, Capacity);
        std::printf("capacity %5u: recentres %u, surfels swapped %u, lowest kept samples %.0f, detail steps %u, longest update %.2f ms, largest upload %.2f MB\n", Capacity, Result.Recentres, Result.Transfers, static_cast<double>(Result.LowestSampleCap), Result.DetailSteps, Result.LongestUpdate, Result.LargestUpload);
    }
    return 0;
}
