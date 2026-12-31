// Uploads through DeviceUploadSequence on the installed Vulkan device and reads the bytes back.
// It only uses calls that commit 13b09e1 has too, so the same program shows the behaviour before and after the change.
// Exit code: 0 passed, 1 failed, 2 no device, 3 correct bytes, but this device cannot prove the separate queue.

#include "Engine/GeometricRaster/Compute/DeviceUploadSequence.h"

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

using namespace Frontier::GeometricRaster;

namespace
{

PFN_vkQueueSubmit    DriverSubmit = nullptr;
std::vector<VkQueue> UsedQueues {};
int                  RefusedSubmission = -1; // [-] - Submissions to let through before one is refused

VKAPI_ATTR VkResult VKAPI_CALL ObserveSubmit(VkQueue Queue, uint32_t Count, const VkSubmitInfo* Infos, VkFence Fence)
{
    if (RefusedSubmission == 0)
    {
        RefusedSubmission = -1;
        return VK_ERROR_OUT_OF_DEVICE_MEMORY;
    }
    RefusedSubmission -= (RefusedSubmission > 0) ? 1 : 0;
    UsedQueues.push_back(Queue);
    return DriverSubmit(Queue, Count, Infos, Fence);
}

[[nodiscard]] DeviceBufferResource AllocateTarget(VulkanInterchange& Device, uint64_t Size)
{
    return Device.AllocateBuffer(Size, VK_BUFFER_USAGE_TRANSFER_SRC_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
}

/** Copies a device buffer back to the host; false when the submission did not run. */
[[nodiscard]] bool ReadBack(VulkanInterchange& Device, VkBuffer Source, std::vector<uint8_t>& Out)
{
    DeviceBufferResource Host = Device.AllocateBuffer(Out.size(), VK_BUFFER_USAGE_TRANSFER_DST_BIT, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT);
    if (Host.HostAddress == nullptr)
    {
        return false;
    }
    VkCommandBuffer    Commands = Device.BeginSingleTimeCommands();
    const VkBufferCopy Region { 0ull, 0ull, Out.size() };
    vkCmdCopyBuffer(Commands, Source, Host.BufferHandle, 1u, &Region);
    VkMemoryBarrier Barrier {};
    Barrier.sType         = VK_STRUCTURE_TYPE_MEMORY_BARRIER;
    Barrier.srcAccessMask = VK_ACCESS_TRANSFER_WRITE_BIT;
    Barrier.dstAccessMask = VK_ACCESS_HOST_READ_BIT;
    vkCmdPipelineBarrier(Commands, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_HOST_BIT, 0u, 1u, &Barrier, 0u, nullptr, 0u, nullptr);
    const uint64_t Tick     = Device.DispatchCommandBufferAsync(Commands);
    const bool     Finished = Tick != 0ull && Device.AwaitTimelineTick(Tick, 60000000000ull);
    if (Finished)
    {
        std::memcpy(Out.data(), Host.HostAddress, Out.size());
    }
    Device.FreeCommandBuffer(Commands);
    Device.ReleaseBuffer(Host);
    return Finished;
}

[[nodiscard]] std::vector<uint8_t> ConstructPattern(std::size_t Size, uint32_t Seed)
{
    std::vector<uint8_t> Pattern(Size);
    for (uint8_t& Byte : Pattern)
    {
        Seed = Seed * 1664525u + 1013904223u;
        Byte = static_cast<uint8_t>((Seed >> 24u) | 1u);
    }
    return Pattern;
}

/** Pushes more than the staging limit, with parts that overwrite each other in one batch. */
[[nodiscard]] bool CheckBytes(VulkanInterchange& Device, DeviceUploadSequence& Uploads)
{
    constexpr std::size_t Size = 24u * 1024u * 1024u + 12u; // [B]
    DeviceBufferResource Target   = AllocateTarget(Device, Size);
    std::vector<uint8_t> Expected = ConstructPattern(Size, 1u);
    bool Accepted = true;
    for (std::size_t Offset = 0u; Offset < Size; Offset += 700000u)
    {
        Accepted = Uploads.EnqueueCopy(Target.BufferHandle, Offset, Expected.data() + Offset, std::min<std::size_t>(700000u, Size - Offset)) && Accepted;
    }
    for (uint32_t Round = 2u; Round < 6u; ++Round)
    {
        const std::vector<uint8_t> Part = ConstructPattern(4096u, Round);
        std::copy(Part.begin(), Part.end(), Expected.begin() + 1024u * Round);
        Accepted = Uploads.EnqueueCopy(Target.BufferHandle, 1024u * Round, Part.data(), Part.size()) && Accepted;
    }
    std::vector<uint8_t> Result(Size);
    const bool Correct = ReadBack(Device, Target.BufferHandle, Result) && Result == Expected;
    std::printf("%zu bytes: accepted %s, correct %s\n", Size, Accepted ? "yes" : "no", Correct ? "yes" : "no");
    Uploads.AwaitFinished();
    Device.ReleaseBuffer(Target);
    return Accepted && Correct;
}

/** Refuses one submission around an upload. The next reader has to see the new bytes or not run at all. */
[[nodiscard]] bool CheckRefusal(VulkanInterchange& Device, DeviceUploadSequence& Uploads)
{
    constexpr std::size_t Size = 300000u; // [B]
    DeviceBufferResource       Target = AllocateTarget(Device, Size);
    const std::vector<uint8_t> Empty(Size, static_cast<uint8_t>(0u));
    bool Passed = true;
    for (int Skipped = 0; Skipped < 2; ++Skipped)
    {
        const std::vector<uint8_t> Expected = ConstructPattern(Size, 40u + static_cast<uint32_t>(Skipped));
        Passed = Uploads.EnqueueCopy(Target.BufferHandle, 0ull, Empty.data(), Size) && Passed;
        Uploads.AwaitFinished();
        Passed = Uploads.EnqueueCopy(Target.BufferHandle, 0ull, Expected.data(), Size) && Passed;
        RefusedSubmission = Skipped;
        std::vector<uint8_t> Result(Size);
        const bool Ran    = ReadBack(Device, Target.BufferHandle, Result);
        const bool Silent = Ran && Result != Expected;
        RefusedSubmission = -1;
        const bool Recovered = ReadBack(Device, Target.BufferHandle, Result) && Result == Expected;
        std::printf("submission %d refused: reader %s, upload %s afterwards\n", Skipped + 1, Silent ? "ran and saw old bytes" : (Ran ? "saw the new bytes" : "was held back"), Recovered ? "arrived" : "is lost");
        Passed = Passed && !Silent && Recovered;
    }
    Uploads.AwaitFinished();
    Device.ReleaseBuffer(Target);
    return Passed;
}

/** Tells whether the device has a copy engine or a compute family apart from the main queue. */
[[nodiscard]] bool QuerySeparateFamily(const VulkanInterchange& Device)
{
    uint32_t Count = 0u;
    vkGetPhysicalDeviceQueueFamilyProperties(Device.AccessPhysicalDevice(), &Count, nullptr);
    std::vector<VkQueueFamilyProperties> Families(Count);
    vkGetPhysicalDeviceQueueFamilyProperties(Device.AccessPhysicalDevice(), &Count, Families.data());
    constexpr VkQueueFlags CopyEngineMask = VK_QUEUE_TRANSFER_BIT | VK_QUEUE_SPARSE_BINDING_BIT | VK_QUEUE_PROTECTED_BIT;
    bool Found = false;
    for (uint32_t Family = 0u; Family < Count; ++Family)
    {
        const VkQueueFlags Flags      = Families[Family].queueFlags;
        const bool         CopyEngine = (Flags & VK_QUEUE_TRANSFER_BIT) != 0u && (Flags & ~CopyEngineMask) == 0u;
        const bool         Compute    = (Flags & VK_QUEUE_COMPUTE_BIT) != 0u && (Flags & VK_QUEUE_GRAPHICS_BIT) == 0u;
        Found = Found || (Family != Device.QueryQueueOrdinal() && Families[Family].queueCount > 0u && (CopyEngine || Compute));
    }
    return Found;
}

} // namespace

int main(int ArgumentCount, char** Arguments)
{
    if (ArgumentCount < 3)
    {
        std::printf("usage: UploadQueueCheck queue|bytes|refusal <repository>\n");
        return 2;
    }
    const std::string Mode = Arguments[1];
    VulkanInterchange Device {};
    std::string       Diagnostic {};
    if (!Device.InitializeInterchange(Arguments[2], &Diagnostic))
    {
        std::printf("no Vulkan device: %s\n", Diagnostic.c_str());
        return 2;
    }
    std::printf("adapter: %s (%s)\n", std::string(Device.QueryAdapterName()).c_str(), Device.QueryHardwareAccelerated() ? "hardware" : "software");
    DriverSubmit  = vkQueueSubmit;
    vkQueueSubmit = &ObserveSubmit;
    int Code = 1;
    {
        DeviceUploadSequence Uploads {};
        Uploads.Initialize(Device, 1024ull * 1024ull, 4ull * 1024ull * 1024ull);
        if (Mode == "refusal")
        {
            Code = CheckRefusal(Device, Uploads) ? 0 : 1;
        }
        else
        {
            UsedQueues.clear();
            Code = CheckBytes(Device, Uploads) ? 0 : 1;
        }
        if (Mode == "queue" && Code == 0)
        {
            const auto Separate = std::count_if(UsedQueues.begin(), UsedQueues.end(), [&](VkQueue Queue) { return Queue != Device.AccessQueue(); });
            const bool Offered  = QuerySeparateFamily(Device);
            std::printf("separate family: %s, submissions on another queue: %d of %zu\n", Offered ? "yes" : "no", static_cast<int>(Separate), UsedQueues.size());
            Code = (Offered && Separate == 0) ? 1 : ((Offered && Device.QueryHardwareAccelerated()) ? 0 : 3);
        }
        Uploads.Teardown();
    }
    vkQueueSubmit = DriverSubmit;
    Device.TeardownInterchange();
    return Code;
}
