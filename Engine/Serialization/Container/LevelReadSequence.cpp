/*============================================================================================================================================
                                                        LEVELREADSEQUENCE.CPP
============================================================================================================================================*/
// Reads the files of one level ahead of the decode threads, within the read limits of the detected storage.

#include "Engine/Serialization/Container/LevelReadSequence.h"
#include "Engine/Serialization/Container/LoadingTimeline.h"

#include <algorithm>
#include <chrono>
#include <fstream>
#include <numeric>
#include <utility>

#if defined(__linux__)
#include <fcntl.h>
#include <linux/fiemap.h>
#include <linux/fs.h>
#include <sys/ioctl.h>
#include <sys/stat.h>
#include <unistd.h>
#endif

namespace Frontier::Serialization
{

namespace
{

/** Returns where the file starts on the disk, or zero when the file system does not tell. */
[[nodiscard]] uint64_t QueryDiskPosition(const std::filesystem::path& Source)
{
    uint64_t Position = 0ull; // [B]
#if defined(__linux__)
    const int File = ::open(Source.c_str(), O_RDONLY | O_CLOEXEC);
    if (File >= 0)
    {
        alignas(fiemap) std::byte Reply[sizeof(fiemap) + sizeof(fiemap_extent)] {};
        auto* Request            = reinterpret_cast<fiemap*>(Reply);
        Request->fm_length       = FIEMAP_MAX_OFFSET;
        Request->fm_extent_count = 1u;
        if (::ioctl(File, FS_IOC_FIEMAP, Request) == 0 && Request->fm_mapped_extents > 0u)
        {
            Position = Request->fm_extents[0].fe_physical;
        } // End if (extent reply check)
        ::close(File);
    } // End if (open file check)
#else
    (void)Source;
#endif
    return Position;
}

} // namespace

LevelReadSequence::LevelReadSequence(std::vector<std::filesystem::path> Sources, const Configuration::HardwareAdaptiveLimits& HardwareLimits, std::stop_token StopToken)
    : Limits(HardwareLimits), ExternalStop(std::move(StopToken))
{
    Files.resize(Sources.size());
    for (std::size_t Index = 0u; Index < Sources.size(); ++Index)
    {
        Files[Index].Source = std::move(Sources[Index]);
    }
    Order.resize(Files.size());
    std::iota(Order.begin(), Order.end(), std::size_t { 0u });
    // The head of a hard disk moves once across the level instead of once per file
    if (Limits.SequentialReadOrder)
    {
        std::vector<uint64_t> Positions(Files.size(), 0ull); // [B]
        std::transform(Files.begin(), Files.end(), Positions.begin(), [](const LevelFile& File) { return QueryDiskPosition(File.Source); });
        std::stable_sort(Order.begin(), Order.end(), [&Positions](std::size_t First, std::size_t Second) { return Positions[First] < Positions[Second]; });
    } // End if (disk order check)
    // The system queue holds the announced files, so a few threads are enough for a deep queue
    const uint32_t ReaderCount = Limits.SequentialReadOrder ? 1u : std::clamp(Limits.ReadQueueDepth / 8u, 1u, 4u); // [-]
    for (uint32_t Index = 0u; Index < std::min<std::size_t>(ReaderCount, Files.size()); ++Index)
    {
        Readers.emplace_back([this](std::stop_token ReaderStop) { RunReader(ReaderStop); });
    }
}

LevelReadSequence::~LevelReadSequence()
{
    for (std::jthread& Reader : Readers)
    {
        Reader.request_stop();
    }
    FileChanged.notify_all();
}

void LevelReadSequence::AnnounceNextFiles(std::size_t OrderPosition)
{
#if defined(__linux__)
    const std::size_t End = std::min(Order.size(), OrderPosition + Limits.ReadQueueDepth); // [-]
    while (AnnouncedCount < End)
    {
        const int File = ::open(Files[Order[AnnouncedCount]].Source.c_str(), O_RDONLY | O_CLOEXEC);
        ++AnnouncedCount;
        if (File >= 0)
        {
            (void)::posix_fadvise(File, 0, 0, POSIX_FADV_WILLNEED);
            ::close(File);
        } // End if (open file check)
    }
#else
    (void)OrderPosition;
#endif
}

bool LevelReadSequence::ReadFile(const std::filesystem::path& Source, std::vector<std::byte>& OutBytes) const
{
    const auto        ReadStart = std::chrono::steady_clock::now();
    const std::size_t ChunkSize = static_cast<std::size_t>(std::max(0.0625, Limits.ReadChunkSize) * 1.0e6); // [B]
    std::size_t       Finished  = 0u; // [B]
#if defined(__linux__)
    const int File = ::open(Source.c_str(), O_RDONLY | O_CLOEXEC);
    struct stat Info {};
    if (File < 0 || ::fstat(File, &Info) != 0)
    {
        if (File >= 0) ::close(File);
        return false;
    } // End if (open file check)
    OutBytes.resize(static_cast<std::size_t>(Info.st_size));
    while (Finished < OutBytes.size())
    {
        const ssize_t Part = ::pread(File, OutBytes.data() + Finished, std::min(ChunkSize, OutBytes.size() - Finished), static_cast<off_t>(Finished)); // [B]
        if (Part <= 0)
        {
            break;
        } // End if (read error check)
        Finished += static_cast<std::size_t>(Part);
    }
    ::close(File);
#else
    std::ifstream Input(Source, std::ios::binary | std::ios::ate);
    if (!Input.is_open())
    {
        return false;
    } // End if (open file check)
    OutBytes.resize(static_cast<std::size_t>(std::max<std::streamoff>(0, Input.tellg())));
    Input.seekg(0, std::ios::beg);
    while (Finished < OutBytes.size() && Input.read(reinterpret_cast<char*>(OutBytes.data() + Finished), static_cast<std::streamsize>(std::min(ChunkSize, OutBytes.size() - Finished))))
    {
        Finished += static_cast<std::size_t>(Input.gcount());
    }
#endif
    if (Finished == OutBytes.size() && !OutBytes.empty() && LoadingTimeline::Instance().QueryActive())
    {
        LoadingTimeline::Instance().Append("read", ReadStart, std::chrono::steady_clock::now(), Finished);
    } // End if (recording check)
    return Finished == OutBytes.size() && !OutBytes.empty();
}

void LevelReadSequence::RunReader(std::stop_token ReaderStop)
{
    const uint64_t HeldLimit = static_cast<uint64_t>(Limits.ReadAheadLimitSize * 1.0e6); // [B]
    while (!ReaderStop.stop_requested() && !ExternalStop.stop_requested())
    {
        std::size_t FileIndex = 0u; // [-]
        {
            std::unique_lock Lock(FileMutex);
            // Waiting here keeps the bytes in memory bounded when decoding is slower than the disk, and keeps the disk within ReadQueueDepth
            if (!FileChanged.wait(Lock, ReaderStop, [&]()
            {
                return HeldSize < HeldLimit && std::count_if(Files.begin(), Files.end(), [](const LevelFile& File) { return File.State == ReadState::Reading; }) < std::max<std::ptrdiff_t>(1, Limits.ReadQueueDepth);
            }))
            {
                return;
            } // End if (stop request check)
            while (Cursor < Order.size() && Files[Order[Cursor]].State != ReadState::Waiting)
            {
                ++Cursor;
            }
            if (Cursor >= Order.size())
            {
                return;
            } // End if (files left check)
            AnnounceNextFiles(Cursor);
            FileIndex              = Order[Cursor++];
            Files[FileIndex].State = ReadState::Reading;
        }
        std::vector<std::byte> Bytes {};
        const bool             Finished = ReadFile(Files[FileIndex].Source, Bytes); // [-]
        // Nobody takes the bytes of a failed read, so they must not count against the read-ahead limit
        if (!Finished)
        {
            Bytes = {};
        } // End if (failed read check)
        {
            std::scoped_lock Lock(FileMutex);
            HeldSize += Bytes.size();
            Files[FileIndex].Bytes = std::move(Bytes);
            Files[FileIndex].State = Finished ? ReadState::Ready : ReadState::Failed;
        }
        FileChanged.notify_all();
    }
    // A stopped reader starts no further file, so decoders that wait for one must look again
    {
        std::scoped_lock Lock(FileMutex);
    }
    FileChanged.notify_all();
}

bool LevelReadSequence::Take(std::size_t FileIndex, std::vector<std::byte>& OutBytes, std::string& OutDiagnostic)
{
    LevelFile&     File      = Files.at(FileIndex);
    const uint64_t HeldLimit = static_cast<uint64_t>(Limits.ReadAheadLimitSize * 1.0e6); // [B]
    bool           ReadHere  = false; // [-]
    {
        std::unique_lock Lock(FileMutex);
        // A disk that serves one request at a time keeps its disk order: the decoder waits for the reader and reads
        // here only when the reader cannot continue, because the read-ahead limit is reached or loading was stopped
        FileChanged.wait(Lock, [&]()
        {
            return File.State != ReadState::Waiting ||
                   ((Limits.ReadQueueDepth > 1u || HeldSize >= HeldLimit || ExternalStop.stop_requested()) &&
                    std::count_if(Files.begin(), Files.end(), [](const LevelFile& Entry) { return Entry.State == ReadState::Reading; }) < std::max<std::ptrdiff_t>(1, Limits.ReadQueueDepth));
        });
        ReadHere = File.State == ReadState::Waiting;
        if (ReadHere)
        {
            File.State = ReadState::Reading;
        }
        else
        {
            FileChanged.wait(Lock, [&File]() { return File.State != ReadState::Reading; });
            if (File.State == ReadState::Ready)
            {
                HeldSize -= File.Bytes.size();
                OutBytes   = std::move(File.Bytes);
                File.State = ReadState::Taken;
                Lock.unlock();
                FileChanged.notify_all();
                return true;
            } // End if (finished read check)
        } // End if (unstarted file check)
    }
    if (ReadHere)
    {
        const bool Finished = ReadFile(File.Source, OutBytes); // [-]
        {
            std::scoped_lock Lock(FileMutex);
            File.State = ReadState::Taken;
        }
        FileChanged.notify_all();
        if (Finished)
        {
            return true;
        } // End if (finished read check)
    } // End if (direct read check)
    OutDiagnostic = "Unable to read level file: " + File.Source.string();
    return false;
}

} // namespace Frontier::Serialization
