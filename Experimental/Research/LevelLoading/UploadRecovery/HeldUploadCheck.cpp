// Refuses staging memory while DeviceUploadSequence copies, then reads the device buffer back and compares every byte.
// It only uses calls that commit 86f8994 has too, so the same program shows the behaviour before and after the change.
// Exit code: 0 passed, 1 failed, 2 no Vulkan device or no validation layer.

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

constexpr std::size_t TargetSize = 3u * 1024u * 1024u + 12u; // [B]

PFN_vkAllocateMemory DriverAllocate = nullptr;
bool                 Refusing       = false; // [-] - True while every allocation fails

VKAPI_ATTR VkResult VKAPI_CALL RefuseAllocation(VkDevice Device, const VkMemoryAllocateInfo* Request, const VkAllocationCallbacks* Callbacks, VkDeviceMemory* Memory)
{
    return Refusing ? VK_ERROR_OUT_OF_DEVICE_MEMORY : DriverAllocate(Device, Request, Callbacks, Memory);
}

[[nodiscard]] bool QueryValidationLayer()
{
    uint32_t Count = 0u; // [-]
    vkEnumerateInstanceLayerProperties(&Count, nullptr);
    std::vector<VkLayerProperties> Layers(Count);
    vkEnumerateInstanceLayerProperties(&Count, Layers.data());
    return std::any_of(Layers.begin(), Layers.end(), [](const VkLayerProperties& Layer) { return std::strcmp(Layer.layerName, "VK_LAYER_KHRONOS_validation") == 0; });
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

/** Copies the device buffer back to the host; false when the work was held back or did not finish. */
[[nodiscard]] bool ReadBack(VulkanInterchange& Device, VkBuffer Source, const DeviceBufferResource& Host, std::vector<uint8_t>& Out)
{
    VkCommandBuffer Commands = Device.BeginSingleTimeCommands();
    if (Commands == VK_NULL_HANDLE)
    {
        return false;
    }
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
    return Finished;
}

[[nodiscard]] bool RunCheck(const std::string& Mode, VulkanInterchange& Device, DeviceUploadSequence& Uploads, VkBuffer Target, const DeviceBufferResource& Host)
{
    std::vector<uint8_t> Expected = ConstructPattern(TargetSize, 7u);
    std::vector<uint8_t> Result(TargetSize);
    bool Taken  = true;  // [-]
    bool Silent = false; // [-]
    // One block exists before the memory runs out
    if (Mode == "later")
    {
        Taken = Uploads.EnqueueCopy(Target, 0ull, Expected.data(), 64u);
    }
    Refusing = true;
    Taken    = Uploads.EnqueueCopy(Target, 0ull, Expected.data(), TargetSize) && Taken;
    // The reader has to see the new bytes or not run at all
    if (Mode == "reader")
    {
        Silent = ReadBack(Device, Target, Host, Result) && Result != Expected;
    }
    Refusing = false;
    if (Mode == "order")
    {
        const std::vector<uint8_t> Part = ConstructPattern(8192u, 11u);
        std::copy(Part.begin(), Part.end(), Expected.begin() + 4096);
        Taken = Uploads.EnqueueCopy(Target, 4096ull, Part.data(), Part.size()) && Taken;
    }
    const bool Arrived = ReadBack(Device, Target, Host, Result) && Result == Expected;
    std::printf("%s: copies taken %s, bytes %s, reader %s\n", Mode.c_str(), Taken ? "yes" : "no", Arrived ? "correct" : "lost", Silent ? "saw old bytes" : "safe");
    return Taken && Arrived && !Silent;
}

} // namespace

int main(int ArgumentCount, char** Arguments)
{
    const std::string Mode = (ArgumentCount > 2) ? Arguments[1] : "";
    if (Mode != "first" && Mode != "later" && Mode != "order" && Mode != "reader")
    {
        std::printf("usage: HeldUploadCheck first|later|order|reader <repository>\n");
        return 2;
    }
    VulkanInterchange Device {};
    std::string       Diagnostic {};
    if (!Device.InitializeInterchange(Arguments[2], &Diagnostic))
    {
        std::printf("no Vulkan device: %s\n", Diagnostic.c_str());
        return 2;
    }
    std::printf("adapter: %s (%s)\n", std::string(Device.QueryAdapterName()).c_str(), Device.QueryHardwareAccelerated() ? "hardware" : "software");
    if (!QueryValidationLayer())
    {
        std::printf("VK_LAYER_KHRONOS_validation is not installed\n");
        Device.TeardownInterchange();
        return 2;
    }
    DeviceBufferResource Target = Device.AllocateBuffer(TargetSize, VK_BUFFER_USAGE_TRANSFER_SRC_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
    DeviceBufferResource Host   = Device.AllocateBuffer(TargetSize, VK_BUFFER_USAGE_TRANSFER_DST_BIT, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT);
    if (Target.BufferHandle == VK_NULL_HANDLE || Host.HostAddress == nullptr)
    {
        std::printf("the test buffers could not be allocated\n");
        Device.ReleaseBuffer(Host);
        Device.ReleaseBuffer(Target);
        Device.TeardownInterchange();
        return 2;
    }
    DriverAllocate   = vkAllocateMemory;
    vkAllocateMemory = &RefuseAllocation;
    bool Passed = false;
    {
        DeviceUploadSequence Uploads {};
        Uploads.Initialize(Device, 1024ull * 1024ull, 4ull * 1024ull * 1024ull);
        Passed = RunCheck(Mode, Device, Uploads, Target.BufferHandle, Host);
        Uploads.Teardown();
    }
    vkAllocateMemory = DriverAllocate;
    Device.ReleaseBuffer(Host);
    Device.ReleaseBuffer(Target);
    Device.TeardownInterchange();
    return Passed ? 0 : 1;
}
