// Stub: the Vulkan names that HostHardwareProfile.cpp uses. The entry points stay null, because the tests never pass a device.
#pragma once

#include <cstddef>
#include <cstdint>
#include <string_view>

using VkPhysicalDevice = struct VkPhysicalDeviceStub*;
inline constexpr std::nullptr_t VK_NULL_HANDLE = nullptr;
inline constexpr int VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PCI_BUS_INFO_PROPERTIES_EXT = 1;
inline constexpr int VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2 = 2;
#define VK_EXT_PCI_BUS_INFO_EXTENSION_NAME "VK_EXT_pci_bus_info"

struct VkExtensionProperties
{
    char     extensionName[256] {};
    uint32_t specVersion = 0u;
};

struct VkPhysicalDeviceProperties
{
    uint32_t vendorID = 0u;
    uint32_t deviceID = 0u;
};

struct VkPhysicalDeviceProperties2
{
    int                        sType = 0;
    void*                      pNext = nullptr;
    VkPhysicalDeviceProperties properties {};
};

struct VkPhysicalDevicePCIBusInfoPropertiesEXT
{
    int      sType       = 0;
    void*    pNext       = nullptr;
    uint32_t pciDomain   = 0u;
    uint32_t pciBus      = 0u;
    uint32_t pciDevice   = 0u;
    uint32_t pciFunction = 0u;
};

inline void (*vkGetPhysicalDeviceProperties)(VkPhysicalDevice, VkPhysicalDeviceProperties*) = nullptr;
inline void (*vkGetPhysicalDeviceProperties2)(VkPhysicalDevice, VkPhysicalDeviceProperties2*) = nullptr;
inline int (*vkEnumerateDeviceExtensionProperties)(VkPhysicalDevice, const char*, uint32_t*, VkExtensionProperties*) = nullptr;

namespace Frontier::GeometricRaster
{

class VulkanInterchange
{
public:
    [[nodiscard]] bool Ready() const noexcept { return false; }
    [[nodiscard]] std::string_view QueryAdapterName() const noexcept { return "Stub"; }
    [[nodiscard]] uint64_t QueryDeviceLocalVramBytes() const noexcept { return 0ull; }
    [[nodiscard]] bool QueryHardwareAccelerated() const noexcept { return false; }
    [[nodiscard]] bool QueryHardwareRayQuerySupported() const noexcept { return false; }
    [[nodiscard]] VkPhysicalDevice AccessPhysicalDevice() const noexcept { return nullptr; }
};

} // namespace Frontier::GeometricRaster
