/*============================================================================================================================================
                                                         LEVELREADSEQUENCE.H
============================================================================================================================================*/
// Reads the files of one level ahead of the decode threads, within the read limits of the detected storage.
// Hard disks get one reader in disk order; solid-state storage gets several requests at once.

#pragma once

#include "Engine/Configuration/HostHardwareProfile.h"

#include <condition_variable>
#include <cstddef>
#include <cstdint>
#include <filesystem>
#include <mutex>
#include <stop_token>
#include <string>
#include <thread>
#include <vector>

namespace Frontier::Serialization
{

/** Owns the reader threads and the bytes that no decoder has taken yet. */
class LevelReadSequence
{
public:
    /** Starts reading at once. */
    LevelReadSequence(std::vector<std::filesystem::path> Sources, const Configuration::HardwareAdaptiveLimits& HardwareLimits, std::stop_token StopToken = {});

    ~LevelReadSequence();

    LevelReadSequence(const LevelReadSequence&)            = delete;
    LevelReadSequence& operator=(const LevelReadSequence&) = delete;

    /** Hands over the bytes of one file. Waits for the reader, or reads the file here when that keeps the read limits. */
    [[nodiscard]] bool Take(std::size_t FileIndex, std::vector<std::byte>& OutBytes, std::string& OutDiagnostic);

private:
    enum class ReadState : uint8_t
    {
        Waiting = 0u, // [-]
        Reading = 1u, // [-]
        Ready   = 2u, // [-]
        Failed  = 3u, // [-]
        Taken   = 4u, // [-]
    };

    struct LevelFile
    {
        std::filesystem::path  Source {};
        std::vector<std::byte> Bytes {};
        ReadState              State = ReadState::Waiting;
    };

    void RunReader(std::stop_token ReaderStop);

    /** Reads one file in chunks; the caller has set the state to Reading. */
    [[nodiscard]] bool ReadFile(const std::filesystem::path& Source, std::vector<std::byte>& OutBytes) const;

    /** Asks the system to fetch the next files while the current one is copied. */
    void AnnounceNextFiles(std::size_t OrderPosition);

    std::vector<LevelFile>                Files {};
    std::vector<std::size_t>              Order {}; // [-]
    Configuration::HardwareAdaptiveLimits Limits {};
    std::stop_token                       ExternalStop {};
    std::mutex                            FileMutex {};
    std::condition_variable_any           FileChanged {};
    std::size_t                           Cursor = 0u; // [-]
    std::size_t                           AnnouncedCount = 0u; // [-]
    uint64_t                              HeldSize = 0ull; // [B]
    std::vector<std::jthread>             Readers {};
};

} // namespace Frontier::Serialization
