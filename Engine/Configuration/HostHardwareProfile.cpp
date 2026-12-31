/*============================================================================================================================================
                                                          HOSTHARDWAREPROFILE.CPP
============================================================================================================================================*/
// 🧩 Hardware capability detection and host device profile provisioning

#include "Engine/Configuration/HostHardwareProfile.h"
#include "Engine/GeometricRaster/VulkanInterchange.h"

#include <algorithm>
#include <array>
#include <cctype>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <mutex>
#include <set>
#include <sstream>
#include <thread>
#include <utility>
#include <vector>

#if defined(_WIN32)
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <winioctl.h>
#include <cfgmgr32.h>
#include <devpropdef.h>
#include <cwchar>
#elif defined(__APPLE__)
#include <sys/sysctl.h>
#elif defined(__linux__)
#include <sys/stat.h>
#include <sys/sysmacros.h>
#include <sys/sysinfo.h>
#include <unistd.h>
#endif

namespace Frontier::Configuration
{

namespace
{

std::mutex            GProcessProfileMutex {};
HostHardwareProfile GProcessProfile      {};
bool                  GProcessProfileValid = false;

[[nodiscard]] std::string ToUpperAscii(std::string_view Input)
{
    std::string Out(Input);
    for (char& Ch : Out)
    {
        Ch = static_cast<char>(std::toupper(static_cast<unsigned char>(Ch)));
    }
    return Out;
}

[[nodiscard]] bool IsNvidiaPascalOrNonRtGtx(uint32_t VendorId, uint32_t DeviceId, std::string_view UpperName) noexcept
{
    if (UpperName.find("GTX ") != std::string_view::npos ||
        UpperName.find("GEFORCE GTX") != std::string_view::npos ||
        UpperName.find("GT 10") != std::string_view::npos ||
        UpperName.find("QUADRO P") != std::string_view::npos ||
        UpperName.find("TESLA P") != std::string_view::npos ||
        UpperName.find("TITAN X") != std::string_view::npos ||
        UpperName.find("TITAN XP") != std::string_view::npos)
    {
        return true;
    }
    // NVIDIA PCI vendor 0x10DE: Pascal GP10x (0x1B80..0x1D81) & Turing TU116/TU117 GTX 16xx (0x1F82..0x21D1)
    if (VendorId == 0x10DEu)
    {
        // TU117 (GTX 1650, T400 to T2000) has no RT cores, and its workstation names lack "GTX"
        if ((DeviceId >= 0x1B80u && DeviceId <= 0x1D81u) ||
            (DeviceId >= 0x1F81u && DeviceId <= 0x1FFFu) ||
            (DeviceId >= 0x2182u && DeviceId <= 0x21D1u))
        {
            return true;
        } // End if (GPU without RT cores check)
    }
    return false;
}

void DetectHostCpuTopology(uint32_t& OutPhysicalCores, uint32_t& OutLogicalThreads) noexcept
{
    const uint32_t HwConc = std::max(1u, std::thread::hardware_concurrency());
    OutLogicalThreads     = HwConc;
    OutPhysicalCores      = HwConc;

#if defined(_WIN32)
    DWORD ByteLength = 0;
    (void)GetLogicalProcessorInformationEx(RelationProcessorCore, nullptr, &ByteLength);
    if (ByteLength > 0)
    {
        std::string Buffer(ByteLength, '\0');
        auto* Ptr = reinterpret_cast<PSYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX>(Buffer.data());
        if (GetLogicalProcessorInformationEx(RelationProcessorCore, Ptr, &ByteLength))
        {
            uint32_t PhysCount = 0u;
            DWORD    Offset    = 0;
            while (Offset < ByteLength)
            {
                const auto* Entry = reinterpret_cast<const SYSTEM_LOGICAL_PROCESSOR_INFORMATION_EX*>(Buffer.data() + Offset);
                if (Entry->Relationship == RelationProcessorCore)
                {
                    ++PhysCount;
                }
                if (Entry->Size == 0) break;
                Offset += Entry->Size;
            }
            if (PhysCount > 0u)
            {
                OutPhysicalCores = PhysCount;
            }
        }
    }
#elif defined(__APPLE__)
    int32_t Phys = 0;
    size_t  Len  = sizeof(Phys);
    if (sysctlbyname("hw.physicalcpu", &Phys, &Len, nullptr, 0) == 0 && Phys > 0)
    {
        OutPhysicalCores = static_cast<uint32_t>(Phys);
    }
#elif defined(__linux__)
    std::ifstream CpuInfo("/proc/cpuinfo");
    if (CpuInfo.is_open())
    {
        std::set<std::pair<int, int>> UniqueCores {};
        int CurPkg  = 0;
        int CurCore = -1;
        std::string Line {};
        while (std::getline(CpuInfo, Line))
        {
            if (Line.empty())
            {
                if (CurCore >= 0)
                {
                    UniqueCores.emplace(CurPkg, CurCore);
                }
                CurPkg  = 0;
                CurCore = -1;
                continue;
            }
            const auto Colon = Line.find(':');
            if (Colon == std::string::npos) continue;
            if (Line.rfind("physical id", 0u) == 0u)
            {
                CurPkg = std::atoi(Line.c_str() + Colon + 1u);
            }
            else if (Line.rfind("core id", 0u) == 0u)
            {
                CurCore = std::atoi(Line.c_str() + Colon + 1u);
            }
        }
        if (CurCore >= 0)
        {
            UniqueCores.emplace(CurPkg, CurCore);
        }
        if (!UniqueCores.empty())
        {
            OutPhysicalCores = static_cast<uint32_t>(UniqueCores.size());
        }
    }
#endif
    OutPhysicalCores = std::clamp(OutPhysicalCores, 1u, OutLogicalThreads);
}

[[nodiscard]] uint64_t DetectHostSystemRamBytes() noexcept
{
#if defined(_WIN32)
    MEMORYSTATUSEX Mem {};
    Mem.dwLength = sizeof(Mem);
    if (GlobalMemoryStatusEx(&Mem))
    {
        return static_cast<uint64_t>(Mem.ullTotalPhys);
    }
#elif defined(__APPLE__)
    uint64_t MemBytes = 0ull;
    size_t   Len      = sizeof(MemBytes);
    if (sysctlbyname("hw.memsize", &MemBytes, &Len, nullptr, 0) == 0)
    {
        return MemBytes;
    }
#elif defined(__linux__)
    struct sysinfo Info {};
    if (sysinfo(&Info) == 0 && Info.totalram > 0)
    {
        return static_cast<uint64_t>(Info.totalram) * static_cast<uint64_t>(std::max(1u, Info.mem_unit));
    }
#endif
    return 8ull * 1024ull * 1024ull * 1024ull;
}

[[nodiscard]] HardwareStorageClass DetectWorkspaceStorageClass(const std::filesystem::path& ProbePath) noexcept
{
    std::error_code Ec {};
    const std::filesystem::path Target = ProbePath.empty() ? std::filesystem::current_path(Ec) : ProbePath;
#if defined(__linux__)
    struct stat St {};
    if (::stat(Target.c_str(), &St) == 0)
    {
        const unsigned int Maj = major(St.st_dev);
        const unsigned int Min = minor(St.st_dev);
        const std::filesystem::path SysDev = "/sys/dev/block/" + std::to_string(Maj) + ":" + std::to_string(Min);
        std::filesystem::path RealBlock = std::filesystem::canonical(SysDev, Ec);
        if (!Ec && !RealBlock.empty())
        {
            // Climb from partition (e.g., nvme0n1p1 / sda1) to parent block device if queue/rotational lives on parent
            std::filesystem::path RotFile = RealBlock / "queue" / "rotational";
            std::filesystem::path DevNode = RealBlock;
            if (!std::filesystem::exists(RotFile, Ec) && RealBlock.has_parent_path())
            {
                const auto ParentRot = RealBlock.parent_path() / "queue" / "rotational";
                if (std::filesystem::exists(ParentRot, Ec))
                {
                    RotFile = ParentRot;
                    DevNode = RealBlock.parent_path();
                }
            }
            std::ifstream In(RotFile);
            int Rotational = -1;
            if (In >> Rotational)
            {
                const std::string DevName = DevNode.filename().string();
                // Paravirtual disks report rotational=1 by default, whatever the host uses, so their real class is unknown
                if (DevName.rfind("vd", 0u) == 0u || DevName.rfind("xvd", 0u) == 0u)
                {
                    return HardwareStorageClass::Unknown;
                } // End if (virtual disk check)
                if (Rotational > 0)
                {
                    return HardwareStorageClass::RotationalHdd;
                }
                if (DevName.rfind("nvme", 0u) == 0u)
                {
                    return HardwareStorageClass::NvmeSsd;
                }
                return HardwareStorageClass::SolidStateSsd;
            }
        }
        // Virtual / overlayfs / tmpfs inside cloud sandboxes have zero mechanical seek penalty
        return HardwareStorageClass::SolidStateSsd;
    }
#elif defined(_WIN32)
    std::wstring AbsW = std::filesystem::absolute(Target, Ec).wstring();
    if (AbsW.size() >= 2u && AbsW[1] == L':')
    {
        std::wstring DrivePath = L"\\\\.\\";
        DrivePath.push_back(AbsW[0]);
        DrivePath.push_back(L':');
        HANDLE Vol = CreateFileW(DrivePath.c_str(), 0, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_EXISTING, 0, nullptr);
        if (Vol != INVALID_HANDLE_VALUE)
        {
            STORAGE_PROPERTY_QUERY Query {};
            Query.PropertyId = StorageDeviceSeekPenaltyProperty;
            Query.QueryType  = PropertyStandardQuery;
            DEVICE_SEEK_PENALTY_DESCRIPTOR Desc {};
            DWORD BytesRet = 0;
            const BOOL Ok = DeviceIoControl(Vol, IOCTL_STORAGE_QUERY_PROPERTY, &Query, sizeof(Query), &Desc, sizeof(Desc), &BytesRet, nullptr);
            STORAGE_PROPERTY_QUERY BusQuery {};
            BusQuery.PropertyId = StorageDeviceProperty;
            BusQuery.QueryType  = PropertyStandardQuery;
            std::array<std::byte, 1024u> BusReply {};
            const BOOL BusOk = DeviceIoControl(Vol, IOCTL_STORAGE_QUERY_PROPERTY, &BusQuery, sizeof(BusQuery), BusReply.data(), static_cast<DWORD>(BusReply.size()), &BytesRet, nullptr);
            CloseHandle(Vol);
            STORAGE_DEVICE_DESCRIPTOR BusDescriptor {};
            std::memcpy(&BusDescriptor, BusReply.data(), sizeof(BusDescriptor));
            // A seek penalty means a rotating disk, which needs ordered reads
            if (Ok && Desc.IncursSeekPenalty)
            {
                return HardwareStorageClass::RotationalHdd;
            } // End if (seek penalty check)
            // Bus type 17 is BusTypeNvme; older SDK headers lack the name
            if (BusOk && static_cast<int>(BusDescriptor.BusType) == 17)
            {
                return HardwareStorageClass::NvmeSsd;
            } // End if (NVMe bus check)
            // The drive answered without a seek penalty, so it is a SATA or USB solid state drive
            if (Ok)
            {
                return HardwareStorageClass::SolidStateSsd;
            } // End if (seek query answered check)
        }
    }
#else
    (void)Target;
#endif
    return HardwareStorageClass::Unknown;
}

//------------------------------------------------------------------------------
// PCIe link reading
//------------------------------------------------------------------------------

struct PciAddress
{
    uint32_t Segment  = 0u; // [-]
    uint32_t Bus      = 0u; // [-]
    uint32_t Device   = 0u; // [-]
    uint32_t Function = 0u; // [-]
};

[[nodiscard]] uint32_t LowerNonZero(uint32_t Kept, uint32_t Candidate) noexcept
{
    return (Kept == 0u) ? Candidate : ((Candidate == 0u) ? Kept : std::min(Kept, Candidate));
}

[[nodiscard]] bool ResolvePciAddress(VkPhysicalDevice Adapter, PciAddress& OutAddress)
{
    uint32_t ExtensionCount = 0u;
    vkEnumerateDeviceExtensionProperties(Adapter, nullptr, &ExtensionCount, nullptr);
    std::vector<VkExtensionProperties> Extensions(ExtensionCount);
    vkEnumerateDeviceExtensionProperties(Adapter, nullptr, &ExtensionCount, Extensions.data());
    const auto ReportsBusAddress = [](const VkExtensionProperties& Entry) { return std::strcmp(Entry.extensionName, VK_EXT_PCI_BUS_INFO_EXTENSION_NAME) == 0; };
    // Without the extension the driver leaves the address undefined, so the link stays unknown
    if (vkGetPhysicalDeviceProperties2 == nullptr || std::none_of(Extensions.begin(), Extensions.end(), ReportsBusAddress))
    {
        return false;
    } // End if (bus address support check)
    VkPhysicalDevicePCIBusInfoPropertiesEXT BusAddress {};
    BusAddress.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PCI_BUS_INFO_PROPERTIES_EXT;
    VkPhysicalDeviceProperties2 Properties {};
    Properties.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2;
    Properties.pNext = &BusAddress;
    vkGetPhysicalDeviceProperties2(Adapter, &Properties);
    OutAddress = { BusAddress.pciDomain, BusAddress.pciBus, BusAddress.pciDevice, BusAddress.pciFunction };
    return true;
}

#if defined(__linux__)
[[nodiscard]] uint32_t GenerationFromTransferRate(double TransferRate) noexcept
{
    constexpr std::array<double, 6u> UpperRates { 3.0, 6.0, 10.0, 20.0, 40.0, 80.0 }; // [GT⋅s⁻¹]
    // Zero means the attribute is missing or reads "Unknown"
    if (TransferRate <= 0.0)
    {
        return 0u;
    } // End if (missing rate check)
    const auto Position = std::lower_bound(UpperRates.begin(), UpperRates.end(), TransferRate);
    return std::min(static_cast<uint32_t>(Position - UpperRates.begin()) + 1u, 6u);
}

[[nodiscard]] double ReadLinkAttribute(const std::filesystem::path& AttributePath)
{
    std::ifstream Input(AttributePath);
    std::string Text {};
    std::getline(Input, Text);
    return std::atof(Text.c_str());
}

[[nodiscard]] PcieLinkReading ReadLinuxPcieLink(const PciAddress& Address)
{
    std::array<char, 48u> Name {};
    std::snprintf(Name.data(), Name.size(), "%04x:%02x:%02x.%x", Address.Segment, Address.Bus, Address.Device, Address.Function);
    std::error_code Failure {};
    std::filesystem::path Step = std::filesystem::canonical(std::filesystem::path("/sys/bus/pci/devices") / Name.data(), Failure);
    PcieLinkReading Reading {};
    // Every bridge up to the root port limits the link, so the lowest reading on the path counts
    while (!Failure && std::filesystem::exists(Step / "max_link_speed", Failure))
    {
        const uint32_t Lanes = static_cast<uint32_t>(std::clamp(ReadLinkAttribute(Step / "current_link_width"), 0.0, 255.0)); // [-]
        Reading.AchievableGeneration = LowerNonZero(Reading.AchievableGeneration, GenerationFromTransferRate(ReadLinkAttribute(Step / "max_link_speed")));
        Reading.CurrentGeneration    = LowerNonZero(Reading.CurrentGeneration, GenerationFromTransferRate(ReadLinkAttribute(Step / "current_link_speed")));
        Reading.LaneWidth            = LowerNonZero(Reading.LaneWidth, (Lanes <= 32u) ? Lanes : 0u);
        Reading.Source               = PcieLinkSource::LinuxSysfs;
        Step                         = Step.parent_path();
    }
    return Reading;
}
#elif defined(_WIN32)
/** Reads one 32-bit property of a PCI function through cfgmgr32, or zero when it is missing. */
[[nodiscard]] uint32_t ReadPciProperty(decltype(&CM_Get_DevNode_PropertyW) Query, DEVINST Node, ULONG PropertyIndex)
{
    const DEVPROPKEY Key { { 0x3ab22e31u, 0x8264u, 0x4b4eu, { 0x9au, 0xf5u, 0xa8u, 0xd2u, 0xd8u, 0xe3u, 0x3eu, 0x62u } }, PropertyIndex };
    DEVPROPTYPE Kind   = 0u;
    uint32_t    Number = 0u; // [-]
    ULONG       Size   = sizeof(Number); // [B]
    return (Query(Node, &Key, &Kind, reinterpret_cast<PBYTE>(&Number), &Size, 0u) == CR_SUCCESS && Kind == DEVPROP_TYPE_UINT32) ? Number : 0u;
}

[[nodiscard]] PcieLinkReading ReadWindowsPcieLink(const PciAddress& Address)
{
    PcieLinkReading Reading {};
    HMODULE Library = LoadLibraryW(L"cfgmgr32.dll");
    if (Library == nullptr)
    {
        return Reading;
    } // End if (library check)
    const auto ListSize = reinterpret_cast<decltype(&CM_Get_Device_ID_List_SizeW)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Get_Device_ID_List_SizeW")));
    const auto List     = reinterpret_cast<decltype(&CM_Get_Device_ID_ListW)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Get_Device_ID_ListW")));
    const auto Locate   = reinterpret_cast<decltype(&CM_Locate_DevNodeW)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Locate_DevNodeW")));
    const auto Upper    = reinterpret_cast<decltype(&CM_Get_Parent)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Get_Parent")));
    const auto Query    = reinterpret_cast<decltype(&CM_Get_DevNode_PropertyW)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Get_DevNode_PropertyW")));
    const auto Registry = reinterpret_cast<decltype(&CM_Get_DevNode_Registry_PropertyW)>(reinterpret_cast<void*>(GetProcAddress(Library, "CM_Get_DevNode_Registry_PropertyW")));
    ULONG Length = 0u; // [-]
    if (ListSize != nullptr && List != nullptr && Locate != nullptr && Upper != nullptr && Query != nullptr && Registry != nullptr && ListSize(&Length, L"PCI", CM_GETIDLIST_FILTER_ENUMERATOR | CM_GETIDLIST_FILTER_PRESENT) == CR_SUCCESS && Length > 0u)
    {
        std::vector<wchar_t> Names(Length, L'\0');
        if (List(L"PCI", Names.data(), Length, CM_GETIDLIST_FILTER_ENUMERATOR | CM_GETIDLIST_FILTER_PRESENT) == CR_SUCCESS)
        {
            for (wchar_t* Name = Names.data(); *Name != L'\0' && Reading.Source == PcieLinkSource::Unknown; Name += std::wcslen(Name) + 1u)
            {
                DEVINST Node = 0u;
                ULONG   Bus = 0u, Slot = 0u, Size = sizeof(ULONG);
                if (Locate(&Node, Name, CM_LOCATE_DEVNODE_NORMAL) != CR_SUCCESS || Registry(Node, CM_DRP_BUSNUMBER, nullptr, &Bus, &Size, 0u) != CR_SUCCESS)
                {
                    continue;
                } // End if (bus number check)
                Size = sizeof(ULONG);
                // The address property holds the device number in the upper word and the function in the lower one
                if (Registry(Node, CM_DRP_ADDRESS, nullptr, &Slot, &Size, 0u) != CR_SUCCESS || Bus != Address.Bus || Slot != ((Address.Device << 16u) | Address.Function))
                {
                    continue;
                } // End if (matching adapter check)
                // As on Linux, the slowest step up to the root port limits the link; property 9 to 11 are current speed, current width, highest speed
                for (bool Found = true; Found; Found = Upper(&Node, Node, 0u) == CR_SUCCESS && ReadPciProperty(Query, Node, 11u) > 0u)
                {
                    Reading.CurrentGeneration    = LowerNonZero(Reading.CurrentGeneration, ReadPciProperty(Query, Node, 9u));
                    Reading.LaneWidth            = LowerNonZero(Reading.LaneWidth, ReadPciProperty(Query, Node, 10u));
                    Reading.AchievableGeneration = LowerNonZero(Reading.AchievableGeneration, ReadPciProperty(Query, Node, 11u));
                }
                Reading.Source = (Reading.LaneWidth > 0u && Reading.AchievableGeneration > 0u) ? PcieLinkSource::WindowsDeviceProperty : PcieLinkSource::Unknown;
            }
        } // End if (device list check)
    } // End if (call check)
    FreeLibrary(Library);
    return Reading;
}

[[nodiscard]] PcieLinkReading ReadNvidiaPcieLink(const PciAddress& Address)
{
    using LifetimeCall = int (*)();
    using LookupCall   = int (*)(const char*, void**);
    using LinkCall     = int (*)(void*, unsigned int*);
    PcieLinkReading Reading {};
    HMODULE Library = LoadLibraryW(L"nvml.dll");
    // Only NVIDIA drivers ship this library; other vendors stay unknown until an upload has been timed
    if (Library == nullptr)
    {
        return Reading;
    } // End if (NVML present check)
    const auto Resolve    = [Library](const char* Name) { return reinterpret_cast<void*>(GetProcAddress(Library, Name)); };
    const auto Start      = reinterpret_cast<LifetimeCall>(Resolve("nvmlInit_v2"));
    const auto Stop       = reinterpret_cast<LifetimeCall>(Resolve("nvmlShutdown"));
    const auto Lookup     = reinterpret_cast<LookupCall>(Resolve("nvmlDeviceGetHandleByPciBusId_v2"));
    const auto Achievable = reinterpret_cast<LinkCall>(Resolve("nvmlDeviceGetMaxPcieLinkGeneration"));
    const auto Current    = reinterpret_cast<LinkCall>(Resolve("nvmlDeviceGetCurrPcieLinkGeneration"));
    const auto Lanes      = reinterpret_cast<LinkCall>(Resolve("nvmlDeviceGetCurrPcieLinkWidth"));
    const bool Complete   = Start != nullptr && Stop != nullptr && Lookup != nullptr && Achievable != nullptr && Current != nullptr && Lanes != nullptr;
    // NVML reports success as zero
    if (Complete && Start() == 0)
    {
        std::array<char, 48u> Name {};
        std::snprintf(Name.data(), Name.size(), "%08X:%02X:%02X.%X", Address.Segment, Address.Bus, Address.Device, Address.Function);
        void* Handle = nullptr;
        // The lookup fails when NVML does not drive this adapter
        if (Lookup(Name.data(), &Handle) == 0 && Achievable(Handle, &Reading.AchievableGeneration) == 0 && Current(Handle, &Reading.CurrentGeneration) == 0 && Lanes(Handle, &Reading.LaneWidth) == 0)
        {
            Reading.Source = PcieLinkSource::NvidiaManagementLibrary;
        } // End if (NVML link query check)
        Stop();
    } // End if (NVML start check)
    FreeLibrary(Library);
    return Reading;
}
#endif

[[nodiscard]] PcieLinkReading ReadPcieLink(VkPhysicalDevice Adapter)
{
    PciAddress Address {};
    // Without a bus address the link cannot be matched to this adapter
    if (!ResolvePciAddress(Adapter, Address))
    {
        return {};
    } // End if (bus address check)
#if defined(__linux__)
    return ReadLinuxPcieLink(Address);
#elif defined(_WIN32)
    const PcieLinkReading Reading = ReadNvidiaPcieLink(Address);
    // AMD and Intel adapters, and NVIDIA adapters without NVML, answer through the Windows device tree
    return (Reading.Source == PcieLinkSource::Unknown) ? ReadWindowsPcieLink(Address) : Reading;
#else
    return {};
#endif
}

[[nodiscard]] bool ReadPositiveOverride(const char* Name, double& OutNumber)
{
    const char*  Text   = std::getenv(Name);
    const double Parsed = (Text != nullptr) ? std::atof(Text) : 0.0;
    OutNumber           = Parsed;
    return Parsed > 0.0;
}

} // namespace

const char* ToString(HardwareGpuTier Tier) noexcept
{
    switch (Tier)
    {
        case HardwareGpuTier::SoftwareCpuIcd:           return "SoftwareCpuIcd";
        case HardwareGpuTier::LowEndIntegratedOrBudget: return "LowEndIntegratedOrBudget";
        case HardwareGpuTier::MidRangeGtx:              return "MidRangeGtx";
        case HardwareGpuTier::HighEndRtx:               return "HighEndRtx";
    }
    return "Unknown";
}

const char* ToString(HardwareStorageClass Storage) noexcept
{
    switch (Storage)
    {
        case HardwareStorageClass::Unknown:       return "Unknown";
        case HardwareStorageClass::RotationalHdd: return "RotationalHdd";
        case HardwareStorageClass::SolidStateSsd: return "SolidStateSsd";
        case HardwareStorageClass::NvmeSsd:       return "NvmeSsd";
    }
    return "Unknown";
}

const char* ToString(PcieLinkSource Source) noexcept
{
    switch (Source)
    {
        case PcieLinkSource::Unknown:                 return "Unknown";
        case PcieLinkSource::LinuxSysfs:              return "LinuxSysfs";
        case PcieLinkSource::NvidiaManagementLibrary: return "NVML";
        case PcieLinkSource::ManualOverride:          return "ManualOverride";
        case PcieLinkSource::WindowsDeviceProperty:   return "WindowsDeviceProperty";
    }
    return "Unknown";
}

//------------------------------------------------------------------------------
// Adaptive limits
//------------------------------------------------------------------------------

double HostHardwareProfile::EvaluatePcieThroughput(uint32_t Generation, uint32_t LaneWidth) noexcept
{
    constexpr std::array<double, 7u> LaneThroughput { 0.0, 250.0, 500.0, 984.6, 1969.2, 3938.5, 7562.5 }; // [MB⋅s⁻¹] - One lane, one way
    return LaneThroughput[std::min<std::size_t>(Generation, LaneThroughput.size() - 1u)] * static_cast<double>(LaneWidth);
}

HardwareAdaptiveLimits HostHardwareProfile::DeriveAdaptiveLimits(const HostHardwareProfile& Profile) noexcept
{
    constexpr double TickDuration    = 1.0 / 60.0; // [s]  - Reference tick
    constexpr double TickShare       = 0.10;       // [-]  - Part of the tick a copy may take on the link
    constexpr double PayloadShare    = 0.75;       // [-]  - Payload left after packet headers
    constexpr double UnmeasuredShare = 0.50;       // [-]  - Safety factor until a copy has been timed
    constexpr double SmallestUpload  = 2.0;        // [MB]
    constexpr double LargestUpload   = 64.0;       // [MB]
    constexpr double LoadingShare    = 0.50;       // [-]  - Part of the tick a copy may take before the level is usable
    constexpr double LargestLoading  = 48.0;       // [MB] - About 5 ms of copying on the main thread at 10 GB/s

    HardwareAdaptiveLimits Derived {};
    Derived.HardwareRayTracingEnabled = Profile.TrueHardwareRayQuery;

    // Idle links downclock, so the achievable generation counts instead of the current one
    const double LinkThroughput = EvaluatePcieThroughput(Profile.PcieLink.AchievableGeneration, Profile.PcieLink.LaneWidth) * PayloadShare; // [MB⋅s⁻¹]
    const double Measured       = Profile.PcieLink.MeasuredThroughput; // [MB⋅s⁻¹]
    double UploadThroughput     = LinkThroughput * UnmeasuredShare;    // [MB⋅s⁻¹]
    // A timed copy beats the nominal link rate, because other devices can share the link
    if (Measured > 0.0)
    {
        UploadThroughput = (LinkThroughput > 0.0) ? std::min(Measured, LinkThroughput) : Measured;
    } // End if (timed copy check)
    // An unknown link keeps the safe default
    if (UploadThroughput > 0.0)
    {
        Derived.UploadLimitPerTick        = std::clamp(UploadThroughput * TickDuration * TickShare, SmallestUpload, LargestUpload);
        Derived.LoadingUploadLimitPerTick = std::clamp(UploadThroughput * TickDuration * LoadingShare, SmallestUpload, LargestLoading);
    } // End if (known link check)

    const uint32_t SpareThreads = (Profile.LogicalCpuThreads > 1u) ? (Profile.LogicalCpuThreads - 1u) : 1u; // [-] - One thread stays with the main loop
    switch (Profile.StorageTier)
    {
        // One reader owns the disk, so decode threads cannot cause seeks
        case HardwareStorageClass::RotationalHdd:
            Derived.DecodeThreadCount   = std::min(SpareThreads, 8u);
            Derived.ReadQueueDepth      = 1u;
            Derived.ReadChunkSize       = 8.0;
            Derived.SequentialReadOrder = true;
            break;
        case HardwareStorageClass::SolidStateSsd:
            Derived.DecodeThreadCount   = std::min(SpareThreads, 8u);
            Derived.ReadQueueDepth      = 8u;
            Derived.ReadChunkSize       = 2.0;
            Derived.SequentialReadOrder = false;
            break;
        case HardwareStorageClass::NvmeSsd:
            Derived.DecodeThreadCount   = std::min(SpareThreads, 16u);
            Derived.ReadQueueDepth      = 32u;
            Derived.ReadChunkSize       = 1.0;
            Derived.SequentialReadOrder = false;
            break;
        // Unknown storage keeps the thread count the loader used before
        case HardwareStorageClass::Unknown:
            Derived.DecodeThreadCount   = std::min(SpareThreads, 4u);
            Derived.ReadQueueDepth      = 2u;
            Derived.ReadChunkSize       = 2.0;
            Derived.SequentialReadOrder = true;
            break;
    }
    // Memory limits follow the installed RAM; an unknown size keeps the safe defaults
    const double MemorySize = static_cast<double>(Profile.TotalSystemRamBytes) * 1.0e-6; // [MB]
    if (MemorySize > 0.0)
    {
        Derived.ReadAheadLimitSize       = std::clamp(MemorySize / 32.0, 32.0, 512.0);
        Derived.StagingLimitSize         = std::clamp(MemorySize / 64.0, 32.0, 256.0);
        Derived.ResidentNetworkLimitSize = std::clamp(MemorySize / 32.0, 64.0, 1024.0);
    } // End if (known memory check)
    // Three ticks of copies have to fit the staging memory, otherwise the main thread would wait for the GPU
    Derived.LoadingUploadLimitPerTick = std::max(Derived.UploadLimitPerTick, std::min(Derived.LoadingUploadLimitPerTick, Derived.StagingLimitSize / 3.0));
    return Derived;
}

void HostHardwareProfile::ApplyManualOverrides(HostHardwareProfile& Profile)
{
    double Generation  = 0.0; // [-]
    double Lanes       = 0.0; // [-]
    double UploadLimit = 0.0; // [MB]
    double Threads     = 0.0; // [-]
    double Number      = 0.0; // [-]
    const char* Storage = std::getenv("FRONTIER_STORAGE");
    // A forced storage class replaces the detected one before any limit is derived
    if (Storage != nullptr)
    {
        const std::string Upper = ToUpperAscii(Storage);
        Profile.StorageTier              = (Upper == "HDD") ? HardwareStorageClass::RotationalHdd : (Upper == "SATA") ? HardwareStorageClass::SolidStateSsd : (Upper == "NVME") ? HardwareStorageClass::NvmeSsd : HardwareStorageClass::Unknown;
        Profile.PreferSequentialBakePack = Profile.StorageTier == HardwareStorageClass::RotationalHdd;
        Profile.Limits                   = DeriveAdaptiveLimits(Profile);
        Profile.Limits.ManualOverrideApplied = true;
    } // End if (storage override check)
    const bool GenerationForced = ReadPositiveOverride("FRONTIER_PCIE_GENERATION", Generation);
    const bool LanesForced      = ReadPositiveOverride("FRONTIER_PCIE_LANES", Lanes);
    // A forced link replaces the reading, so the limits have to be derived again
    if (GenerationForced || LanesForced)
    {
        Profile.PcieLink.AchievableGeneration = GenerationForced ? static_cast<uint32_t>(Generation) : Profile.PcieLink.AchievableGeneration;
        Profile.PcieLink.CurrentGeneration    = Profile.PcieLink.AchievableGeneration;
        Profile.PcieLink.LaneWidth            = LanesForced ? static_cast<uint32_t>(Lanes) : Profile.PcieLink.LaneWidth;
        Profile.PcieLink.MeasuredThroughput   = 0.0;
        Profile.PcieLink.Source               = PcieLinkSource::ManualOverride;
        Profile.Limits                        = DeriveAdaptiveLimits(Profile);
        Profile.Limits.ManualOverrideApplied  = true;
    } // End if (link override check)
    // Direct limits win over derived ones
    if (ReadPositiveOverride("FRONTIER_UPLOAD_LIMIT_MB", UploadLimit))
    {
        Profile.Limits.UploadLimitPerTick        = UploadLimit;
        Profile.Limits.LoadingUploadLimitPerTick = UploadLimit;
        Profile.Limits.ManualOverrideApplied     = true;
    } // End if (upload override check)
    // Thread overrides allow scaling runs on one machine
    if (ReadPositiveOverride("FRONTIER_DECODE_THREADS", Threads))
    {
        Profile.Limits.DecodeThreadCount     = std::max(1u, static_cast<uint32_t>(Threads));
        Profile.Limits.ManualOverrideApplied = true;
    } // End if (thread override check)
    // Every remaining limit has its own variable
    const auto OverrideLimit = [&](const char* Name, auto& Limit)
    {
        if (ReadPositiveOverride(Name, Number))
        {
            Limit = static_cast<std::remove_reference_t<decltype(Limit)>>(Number);
            Profile.Limits.ManualOverrideApplied = true;
        } // End if (limit override check)
    };
    OverrideLimit("FRONTIER_READ_DEPTH", Profile.Limits.ReadQueueDepth);
    OverrideLimit("FRONTIER_READ_CHUNK_MB", Profile.Limits.ReadChunkSize);
    OverrideLimit("FRONTIER_READ_AHEAD_MB", Profile.Limits.ReadAheadLimitSize);
    OverrideLimit("FRONTIER_STAGING_MB", Profile.Limits.StagingLimitSize);
    OverrideLimit("FRONTIER_NETWORK_MB", Profile.Limits.ResidentNetworkLimitSize);
    const char* RayTracing = std::getenv("FRONTIER_HARDWARE_RT");
    // Zero forces the software ray path; hardware rays cannot be forced on without RT cores
    if (RayTracing != nullptr && std::strcmp(RayTracing, "0") == 0)
    {
        Profile.TrueHardwareRayQuery             = false;
        Profile.Limits.HardwareRayTracingEnabled = false;
        Profile.Limits.ManualOverrideApplied     = true;
    } // End if (ray tracing override check)
}

void HostHardwareProfile::IntakeUploadReading(double CopySize, double CopyDuration)
{
    // Small copies time latency, not the link
    if (CopySize < 1.0 || CopyDuration <= 0.0)
    {
        return;
    } // End if (usable copy check)
    std::scoped_lock Lock(GProcessProfileMutex);
    PcieLinkReading& Link   = GProcessProfile.PcieLink;
    Link.MeasuredThroughput = std::max(CopySize / CopyDuration, Link.MeasuredThroughput * 0.98);
    // A manual limit stays fixed for the whole test run
    if (!GProcessProfile.Limits.ManualOverrideApplied)
    {
        const HardwareAdaptiveLimits Derived             = DeriveAdaptiveLimits(GProcessProfile);
        GProcessProfile.Limits.UploadLimitPerTick        = Derived.UploadLimitPerTick;
        GProcessProfile.Limits.LoadingUploadLimitPerTick = Derived.LoadingUploadLimitPerTick;
    } // End if (manual limit check)
}

HostHardwareProfile HostHardwareProfile::ClassifySyntheticAdapter(
    std::string_view     AdapterTitle,
    uint32_t             VendorIdValue,
    uint32_t             DeviceIdValue,
    uint64_t             VramBytes,
    bool                 IsHardwareGpu,
    bool                 VkRayQuerySupported,
    uint32_t             PhysCores,
    uint32_t             LogThreads,
    uint64_t             SysRamBytes,
    HardwareStorageClass StorageKind)
{
    HostHardwareProfile P {};
    P.AdapterName            = std::string(AdapterTitle);
    P.VendorId               = VendorIdValue;
    P.DeviceId               = DeviceIdValue;
    P.DeviceLocalVramBytes   = VramBytes;
    P.HardwareAcceleratedGpu = IsHardwareGpu;
    P.DriverReportsRayQuery  = VkRayQuerySupported;
    P.PhysicalCpuCores       = std::max(1u, PhysCores);
    P.LogicalCpuThreads      = std::max(P.PhysicalCpuCores, LogThreads);
    P.TotalSystemRamBytes    = SysRamBytes;
    P.StorageTier            = StorageKind;
    P.PreferSequentialBakePack = (StorageKind == HardwareStorageClass::RotationalHdd);

    // Reserve 1 physical core for UI/OS responsiveness when >= 2 cores exist, capped at 24 workers
    P.RecommendedBakeWorkerCount = std::clamp((P.PhysicalCpuCores > 1u) ? (P.PhysicalCpuCores - 1u) : 1u, 1u, 24u);

    const std::string Upper = ToUpperAscii(AdapterTitle);
    const bool SoftwareIcd  = !IsHardwareGpu ||
                              Upper.find("SWIFTSHADER") != std::string::npos ||
                              Upper.find("LLVMPIPE") != std::string::npos ||
                              Upper.find("LAVAPIPE") != std::string::npos;

    constexpr uint64_t kSixGiB      = 6ull * 1024ull * 1024ull * 1024ull;
    constexpr uint64_t kFourHalfGiB = (9ull * 1024ull * 1024ull * 1024ull) / 2ull;

    if (SoftwareIcd)
    {
        P.TrueHardwareRayQuery = false;
        P.LowVramBudgetMode    = true;
        P.GpuTier              = HardwareGpuTier::SoftwareCpuIcd;
        P.Limits               = DeriveAdaptiveLimits(P);
        return P;
    }

    const bool NonRtGtxOrPascal = IsNvidiaPascalOrNonRtGtx(VendorIdValue, DeviceIdValue, Upper);
    P.TrueHardwareRayQuery      = VkRayQuerySupported && !NonRtGtxOrPascal;
    P.LowVramBudgetMode         = (VramBytes < kSixGiB);

    if (P.TrueHardwareRayQuery && VramBytes >= kSixGiB)
    {
        P.GpuTier = HardwareGpuTier::HighEndRtx;
    }
    else if (VramBytes >= kFourHalfGiB || Upper.find("GTX 16") != std::string::npos || Upper.find("GTX 10") != std::string::npos)
    {
        P.GpuTier = HardwareGpuTier::MidRangeGtx;
    }
    else
    {
        P.GpuTier = HardwareGpuTier::LowEndIntegratedOrBudget;
    }
    P.Limits = DeriveAdaptiveLimits(P);
    return P;
}

HostHardwareProfile HostHardwareProfile::Detect(
    const GeometricRaster::VulkanInterchange* OptionalDevice,
    const std::filesystem::path&              WorkspaceProbePath)
{
    uint32_t PhysCores = 1u;
    uint32_t LogThreads = 1u;
    DetectHostCpuTopology(PhysCores, LogThreads);
    const uint64_t             RamBytes = DetectHostSystemRamBytes();
    const HardwareStorageClass Storage  = DetectWorkspaceStorageClass(WorkspaceProbePath);

    std::string AdapterName = "CPU/Headless";
    uint32_t    VendorId    = 0u;
    uint32_t    DeviceId    = 0u;
    uint64_t    VramBytes   = 0ull;
    bool        HwGpu       = false;
    bool        VkRayQuery  = false;
    PcieLinkReading Link {};

    if (OptionalDevice != nullptr && OptionalDevice->Ready())
    {
        AdapterName = std::string(OptionalDevice->QueryAdapterName());
        VramBytes   = OptionalDevice->QueryDeviceLocalVramBytes();
        HwGpu       = OptionalDevice->QueryHardwareAccelerated();
        VkRayQuery  = OptionalDevice->QueryHardwareRayQuerySupported();
        if (VkPhysicalDevice Phys = OptionalDevice->AccessPhysicalDevice(); Phys != VK_NULL_HANDLE)
        {
            VkPhysicalDeviceProperties Props {};
            vkGetPhysicalDeviceProperties(Phys, &Props);
            VendorId = Props.vendorID;
            DeviceId = Props.deviceID;
            Link     = ReadPcieLink(Phys);
        }
    }

    HostHardwareProfile Detected = ClassifySyntheticAdapter(
        AdapterName,
        VendorId,
        DeviceId,
        VramBytes,
        HwGpu,
        VkRayQuery,
        PhysCores,
        LogThreads,
        RamBytes,
        Storage);
    Detected.PcieLink = Link;
    Detected.Limits   = DeriveAdaptiveLimits(Detected);
    ApplyManualOverrides(Detected);
    PublishProcessProfile(Detected);
    return Detected;
}

void HostHardwareProfile::PublishProcessProfile(const HostHardwareProfile& Profile)
{
    std::scoped_lock Lock(GProcessProfileMutex);
    GProcessProfile      = Profile;
    GProcessProfileValid = true;
}

HostHardwareProfile HostHardwareProfile::QueryProcessProfile()
{
    {
        std::scoped_lock Lock(GProcessProfileMutex);
        if (GProcessProfileValid)
        {
            return GProcessProfile;
        }
    }
    return Detect(nullptr);
}

std::string HostHardwareProfile::FormatDiagnosticLine() const
{
    std::ostringstream Os {};
    Os << "[HostHardwareProfile] GPU='" << AdapterName
       << "' Tier=" << ToString(GpuTier)
       << " VRAM=" << (DeviceLocalVramBytes / (1024ull * 1024ull)) << "MiB"
       << " LowVRAM=" << (LowVramBudgetMode ? "YES" : "NO")
       << " TrueHWRayQuery=" << (TrueHardwareRayQuery ? "YES" : "NO")
       << " (DriverRQ=" << (DriverReportsRayQuery ? "YES" : "NO") << ")"
       << " | CPU=" << PhysicalCpuCores << "C/" << LogicalCpuThreads << "T"
       << " (BakeWorkers=" << RecommendedBakeWorkerCount << ")"
       << " | RAM=" << (TotalSystemRamBytes / (1024ull * 1024ull)) << "MiB"
       << " | Storage=" << ToString(StorageTier)
       << " (BakePack=" << (PreferSequentialBakePack ? "YES" : "NO") << ")"
       << " | PCIe=Gen" << PcieLink.AchievableGeneration << "x" << PcieLink.LaneWidth
       << " (Now=Gen" << PcieLink.CurrentGeneration << " Source=" << ToString(PcieLink.Source) << " Measured=" << PcieLink.MeasuredThroughput << "MB/s)"
       << " | Upload=" << Limits.UploadLimitPerTick << "MB/tick Loading=" << Limits.LoadingUploadLimitPerTick << "MB/tick DecodeThreads=" << Limits.DecodeThreadCount
       << " ReadDepth=" << Limits.ReadQueueDepth << " ReadChunk=" << Limits.ReadChunkSize << "MB"
       << " ReadAhead=" << Limits.ReadAheadLimitSize << "MB Staging=" << Limits.StagingLimitSize << "MB Networks=" << Limits.ResidentNetworkLimitSize << "MB"
       << " HardwareRT=" << (Limits.HardwareRayTracingEnabled ? "YES" : "NO")
       << " Override=" << (Limits.ManualOverrideApplied ? "YES" : "NO")
       << " TierVerified=" << (Limits.TierVerifiedOnHardware ? "YES" : "NO");
    return Os.str();
}

void HostHardwareProfile::AppendToTimingLog(const std::filesystem::path& RepoRoot) const
{
    std::error_code Ec {};
    const std::filesystem::path LogDir = RepoRoot.empty() ? std::filesystem::path("Logs") : (RepoRoot / "Logs");
    std::filesystem::create_directories(LogDir, Ec);
    std::ofstream Out(LogDir / "FrontierTiming.log", std::ios::app);
    if (Out.is_open())
    {
        Out << FormatDiagnosticLine() << "\n";
    }
}

} // namespace Frontier::Configuration
