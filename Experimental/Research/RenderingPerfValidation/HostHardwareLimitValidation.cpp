// Checks RT core classification and the adaptive limits with synthetic adapters. Builds only HostHardwareProfile.cpp.
// Limit checks need VALIDATE_ADAPTIVE_LIMITS, because the baseline has no limits.

#include "Engine/Configuration/HostHardwareProfile.h"

#include <cmath>
#include <cstdint>
#include <cstdio>

using namespace Frontier::Configuration;

namespace
{

int FailureCount = 0; // [-]

void Verify(bool Passed, const char* Description)
{
    std::printf("%s  %s\n", Passed ? "ok  " : "FAIL", Description);
    FailureCount += Passed ? 0 : 1;
}

[[nodiscard]] HostHardwareProfile Classify(const char* Title, uint32_t DeviceId, HardwareStorageClass Storage, uint32_t Threads)
{
    return HostHardwareProfile::ClassifySyntheticAdapter(Title, 0x10DEu, DeviceId, 8ull << 30u, true, true, Threads / 2u, Threads, 16ull << 30u, Storage);
}

} // namespace

int main()
{
    Verify(!Classify("NVIDIA GeForce GTX 1080", 0x1B80u, HardwareStorageClass::NvmeSsd, 16u).TrueHardwareRayQuery, "GTX 1080 takes the software ray path");
    Verify(!Classify("NVIDIA T1000 8GB", 0x1FF0u, HardwareStorageClass::NvmeSsd, 16u).TrueHardwareRayQuery, "T1000 (TU117) takes the software ray path");
    Verify(Classify("NVIDIA GeForce RTX 2060", 0x1F08u, HardwareStorageClass::NvmeSsd, 16u).TrueHardwareRayQuery, "RTX 2060 takes the hardware ray path");
    Verify(Classify("NVIDIA GeForce RTX 4070", 0x2786u, HardwareStorageClass::NvmeSsd, 16u).TrueHardwareRayQuery, "RTX 4070 takes the hardware ray path");
#if defined(VALIDATE_ADAPTIVE_LIMITS)
    HostHardwareProfile Profile = Classify("NVIDIA GeForce RTX 4070", 0x2786u, HardwareStorageClass::NvmeSsd, 16u);
    Verify(Profile.Limits.UploadLimitPerTick == 4.0, "an unknown link keeps 4 MB per tick");
    Verify(Profile.Limits.DecodeThreadCount == 15u, "NVMe with 16 threads decodes on 15");
    Verify(Classify("Any", 0u, HardwareStorageClass::RotationalHdd, 16u).Limits.DecodeThreadCount == 8u, "HDD decodes on 8 threads because one separate reader owns the disk");
    Verify(Classify("Any", 0u, HardwareStorageClass::Unknown, 16u).Limits.DecodeThreadCount == 4u, "unknown storage keeps 4 threads");
    Verify(Classify("Any", 0u, HardwareStorageClass::SolidStateSsd, 2u).Limits.DecodeThreadCount == 1u, "two threads leave one for the main loop");
    Profile.PcieLink.CurrentGeneration    = 1u;
    Profile.PcieLink.AchievableGeneration = 4u;
    Profile.PcieLink.LaneWidth            = 16u;
    const double IdleLimit = HostHardwareProfile::DeriveAdaptiveLimits(Profile).UploadLimitPerTick; // [MB]
    Verify(std::fabs(IdleLimit - 19.692) < 0.001, "an idle Gen4 x16 link is not rated as Gen1");
    Profile.PcieLink.LaneWidth = 4u;
    Verify(HostHardwareProfile::DeriveAdaptiveLimits(Profile).UploadLimitPerTick < IdleLimit, "four lanes upload less than sixteen");
    Profile.PcieLink.LaneWidth          = 16u;
    Profile.PcieLink.MeasuredThroughput = 6000.0;
    Verify(std::fabs(HostHardwareProfile::DeriveAdaptiveLimits(Profile).UploadLimitPerTick - 10.0) < 0.001, "a timed 6000 MB/s copy sets 10 MB per tick");
    HostHardwareProfile::PublishProcessProfile(Classify("Any", 0u, HardwareStorageClass::Unknown, 8u));
    HostHardwareProfile::IntakeUploadReading(0.5, 0.0001);
    Verify(HostHardwareProfile::QueryProcessProfile().Limits.UploadLimitPerTick == 4.0, "small copies are ignored");
    HostHardwareProfile::IntakeUploadReading(24.0, 0.002);
    Verify(std::fabs(HostHardwareProfile::QueryProcessProfile().Limits.UploadLimitPerTick - 20.0) < 0.001, "a timed copy lifts the limit of an unknown link");
    std::printf("%s\n", HostHardwareProfile::QueryProcessProfile().FormatDiagnosticLine().c_str());
#endif
    return (FailureCount == 0) ? 0 : 1;
}
