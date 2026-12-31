/*============================================================================================================================================
                                                          LOADINGTIMELINE.H
============================================================================================================================================*/
// Records which thread did what and when during a level load. Costs one relaxed read per interval while it is off.

#pragma once

#include <atomic>
#include <chrono>
#include <cstdint>
#include <mutex>
#include <thread>
#include <utility>
#include <vector>

namespace Frontier::Serialization
{

/** Holds the recorded intervals of the process. */
class LoadingTimeline
{
public:
    struct Entry
    {
        /** Names the work; must be a string literal. */
        const char*     Label = "";
        std::thread::id Thread {};
        double          StartTime = 0.0; // [ms]
        double          EndTime   = 0.0; // [ms]
        /** Bytes handled, zero for pure CPU work. */
        uint64_t        ByteCount = 0ull; // [B]
    };

    /** Returns the recorder of the process. */
    static LoadingTimeline& Instance()
    {
        static LoadingTimeline Recorder {};
        return Recorder;
    }

    /** Clears old entries and starts recording at time zero. */
    void Start()
    {
        std::scoped_lock Lock(EntryMutex);
        Entries.clear();
        Origin = std::chrono::steady_clock::now();
        Active.store(true, std::memory_order_release);
    }

    /** Stops recording and returns the entries. */
    [[nodiscard]] std::vector<Entry> Stop()
    {
        Active.store(false, std::memory_order_release);
        std::scoped_lock Lock(EntryMutex);
        return std::exchange(Entries, {});
    }

    [[nodiscard]] bool QueryActive() const noexcept { return Active.load(std::memory_order_relaxed); }

    void Append(const char* Label, std::chrono::steady_clock::time_point Start, std::chrono::steady_clock::time_point End, uint64_t ByteCount)
    {
        std::scoped_lock Lock(EntryMutex);
        Entries.push_back({ Label, std::this_thread::get_id(), std::chrono::duration<double, std::milli>(Start - Origin).count(), std::chrono::duration<double, std::milli>(End - Origin).count(), ByteCount });
    }

private:
    std::atomic<bool>                     Active { false };
    std::mutex                            EntryMutex {};
    std::vector<Entry>                    Entries {};
    std::chrono::steady_clock::time_point Origin {};
};

/** Records the lifetime of a scope. */
class LoadingInterval
{
public:
    explicit LoadingInterval(const char* IntervalLabel, uint64_t IntervalSize = 0ull) noexcept : Label(IntervalLabel), ByteCount(IntervalSize), Recorded(LoadingTimeline::Instance().QueryActive())
    {
        if (Recorded)
        {
            Start = std::chrono::steady_clock::now();
        } // End if (recording check)
    }

    ~LoadingInterval()
    {
        if (Recorded)
        {
            LoadingTimeline::Instance().Append(Label, Start, std::chrono::steady_clock::now(), ByteCount);
        } // End if (recording check)
    }

    LoadingInterval(const LoadingInterval&)            = delete;
    LoadingInterval& operator=(const LoadingInterval&) = delete;

private:
    const char*                           Label;
    uint64_t                              ByteCount; // [B]
    bool                                  Recorded;
    std::chrono::steady_clock::time_point Start {};
};

} // namespace Frontier::Serialization
