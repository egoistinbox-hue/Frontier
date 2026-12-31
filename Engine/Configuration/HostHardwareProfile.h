/*============================================================================================================================================
                                                           HOSTHARDWAREPROFILE.H
============================================================================================================================================*/
// 🧩 Unified GPU, CPU, Storage & System RAM capability detector governing GTX/RTX acceleration paths, low-VRAM budgets,
//    multithreaded startup baking worker pools, and SSD vs rotational HDD disk cache packing.

#pragma once

#include <cstdint>
#include <filesystem>
#include <string>

namespace Frontier::GeometricRaster
{
class VulkanInterchange;
}

namespace Frontier::Configuration
{

enum class HardwareGpuTier : uint8_t
{
    SoftwareCpuIcd           = 0u, // [-] - SwiftShader / llvmpipe software ICD
    LowEndIntegratedOrBudget = 1u, // [-] - Integrated GPU or discrete < 4.5 GiB VRAM without RT cores
    MidRangeGtx              = 2u, // [-] - Discrete GTX / non-RT GPU or < 6 GiB adapter (software CWBVH8 path)
    HighEndRtx               = 3u, // [-] - True hardware RT-core GPU (RTX 20+, RDNA2+, Arc) with >= 6 GiB VRAM
};

enum class HardwareStorageClass : uint8_t
{
    Unknown       = 0u,
    RotationalHdd = 1u, // [-] - Mechanical spinning disk (incurs seek penalty -> prefer sequential .FrontierBakePack)
    SolidStateSsd = 2u, // [-] - SATA / AHCI / virtual non-rotational SSD
    NvmeSsd       = 3u, // [-] - High-queue-depth PCIe NVMe SSD
};

//------------------------------------------------------------------------------
// PCIe link and adaptive limits
//------------------------------------------------------------------------------

/** Names where a PCIe link reading came from. */
enum class PcieLinkSource : uint8_t
{
    Unknown                 = 0u, // [-] - No reading, so safe limits apply
    LinuxSysfs              = 1u, // [-] - /sys/bus/pci/devices link attributes
    NvidiaManagementLibrary = 2u, // [-] - NVML link queries
    ManualOverride          = 3u, // [-] - FRONTIER_PCIE_GENERATION, FRONTIER_PCIE_LANES
    WindowsDeviceProperty   = 4u, // [-] - DEVPKEY_PciDevice link properties, any vendor
};

/** Holds the PCIe link between the GPU and the host. */
struct PcieLinkReading
{
    /** Generation negotiated at read time, which reads low while the GPU is idle. */
    uint32_t CurrentGeneration = 0u; // [-]

    /** Highest generation that every device on the path to the root port supports. */
    uint32_t AchievableGeneration = 0u; // [-]

    /** Negotiated lane count. */
    uint32_t LaneWidth = 0u; // [-]

    /** Highest sustained upload rate seen under load, zero until a large copy has been timed. */
    double MeasuredThroughput = 0.0; // [MB⋅s⁻¹]

    /** Origin of this reading. */
    PcieLinkSource Source = PcieLinkSource::Unknown;
};

/** Holds the loading limits derived from the detected hardware. */
struct HardwareAdaptiveLimits
{
    /** Staging size allowed per rendered tick. */
    double UploadLimitPerTick = 4.0; // [MB]

    /** Staging size allowed per tick while a new level cannot be shown yet, because the GPU has little else to do then. */
    double LoadingUploadLimitPerTick = 8.0; // [MB]

    /** Level decode threads, main thread excluded. */
    uint32_t DecodeThreadCount = 1u; // [-]

    /** Disk reads allowed in flight. */
    uint32_t ReadQueueDepth = 1u; // [-]

    /** Contiguous size of one disk read. */
    double ReadChunkSize = 2.0; // [MB]

    /** Sorts reads by file offset to avoid seeks. */
    bool SequentialReadOrder = true; // [-]

    /** Level bytes that may wait in memory between reading and decoding. */
    double ReadAheadLimitSize = 64.0; // [MB]

    /** Staging memory that uploads may hold at one time. */
    double StagingLimitSize = 64.0; // [MB]

    /** Ray networks kept in memory for a return to an earlier level. */
    double ResidentNetworkLimitSize = 128.0; // [MB]

    /** Allows hardware ray queries, only on GPUs with RT cores. */
    bool HardwareRayTracingEnabled = false; // [-]

    /** Marks limits changed through FRONTIER_* environment variables. */
    bool ManualOverrideApplied = false; // [-]

    /** Marks a tier confirmed on real hardware; none has been confirmed yet. */
    bool TierVerifiedOnHardware = false; // [-]
};

struct HostHardwareProfile
{
    // GPU capabilities
    std::string          AdapterName                   { "Uninitialized" };
    uint32_t             VendorId                      = 0u;
    uint32_t             DeviceId                      = 0u;
    uint64_t             DeviceLocalVramBytes          = 0ull;
    HardwareGpuTier      GpuTier                       = HardwareGpuTier::SoftwareCpuIcd;
    bool                 HardwareAcceleratedGpu        = false;
    bool                 DriverReportsRayQuery         = false;
    bool                 TrueHardwareRayQuery          = false; // False on Pascal GTX 10xx / Turing GTX 16xx / CPU ICD!
    bool                 LowVramBudgetMode             = true;  // True when DeviceLocalVramBytes < 6 GiB or software ICD

    // CPU capabilities
    uint32_t             PhysicalCpuCores              = 1u;
    uint32_t             LogicalCpuThreads             = 1u;
    uint32_t             RecommendedBakeWorkerCount    = 1u;

    // System RAM & Storage capabilities
    uint64_t             TotalSystemRamBytes           = 0ull;
    HardwareStorageClass StorageTier                   = HardwareStorageClass::Unknown;
    bool                 PreferSequentialBakePack      = false; // True on RotationalHdd to eliminate small-file seek storms

    /** PCIe link read from this machine, never inferred from the adapter name. */
    PcieLinkReading PcieLink {};

    /** Upload, decode, read and ray tracing limits for this machine. */
    HardwareAdaptiveLimits Limits {};

    [[nodiscard]] static HostHardwareProfile Detect(
        const GeometricRaster::VulkanInterchange* OptionalDevice,
        const std::filesystem::path&              WorkspaceProbePath = {});

    // Pure classification helper (exposed for deterministic unit testing across GTX 1650S, GTX 1080 Ti, RTX 4070, RX 7800 XT, SwiftShader)
    [[nodiscard]] static HostHardwareProfile ClassifySyntheticAdapter(
        std::string_view     AdapterTitle,
        uint32_t             VendorIdValue,
        uint32_t             DeviceIdValue,
        uint64_t             VramBytes,
        bool                 IsHardwareGpu,
        bool                 VkRayQuerySupported,
        uint32_t             PhysCores,
        uint32_t             LogThreads,
        uint64_t             SysRamBytes,
        HardwareStorageClass StorageKind);

    static void                          PublishProcessProfile(const HostHardwareProfile& Profile);
    [[nodiscard]] static HostHardwareProfile QueryProcessProfile();

    /** Returns the one-way PCIe payload rate after line encoding. */
    [[nodiscard]] static double EvaluatePcieThroughput(uint32_t Generation, uint32_t LaneWidth) noexcept; // [MB⋅s⁻¹]

    /** Derives the limits from a profile; unknown hardware keeps the safe defaults. */
    [[nodiscard]] static HardwareAdaptiveLimits DeriveAdaptiveLimits(const HostHardwareProfile& Profile) noexcept;

    /** Applies the FRONTIER_* test overrides to a profile. */
    static void ApplyManualOverrides(HostHardwareProfile& Profile);

    /** Feeds one timed staging copy, size [MB] over duration [s], into the process profile so the upload limit follows the link under load. */
    static void IntakeUploadReading(double CopySize, double CopyDuration);

    [[nodiscard]] std::string FormatDiagnosticLine() const;
    void                      AppendToTimingLog(const std::filesystem::path& RepoRoot) const;
};

[[nodiscard]] const char* ToString(HardwareGpuTier Tier) noexcept;
[[nodiscard]] const char* ToString(HardwareStorageClass Storage) noexcept;

/** Names the source of a PCIe link reading for the log. */
[[nodiscard]] const char* ToString(PcieLinkSource Source) noexcept;

} // namespace Frontier::Configuration
