/*============================================================================================================================================
                                                        DEVICEUPLOADSEQUENCE.H
============================================================================================================================================*/
// Batches buffer copies into one command buffer per tick and hands them to the queue without waiting for the GPU.
// The timeline semaphore of VulkanInterchange tells when a staging block can be written again.

#pragma once

#include "Engine/GeometricRaster/VulkanInterchange.h"

#include <cstdint>
#include <vector>

namespace Frontier::GeometricRaster
{

/** Counts what the upload sequence did since the last reset. */
struct DeviceUploadReading
{
    /** Bytes copied into staging memory. */
    uint64_t CopiedSize = 0ull; // [B]

    /** Copy regions recorded. */
    uint32_t CopyCount = 0u; // [-]

    /** Command buffers handed to the queue. */
    uint32_t SubmitCount = 0u; // [-]

    /** Batches the queue refused; their copies are kept and recorded again at the next submission. */
    uint32_t RefusedCount = 0u; // [-]

    /** Copies that found no staging memory; their bytes stay on the host until there is some. */
    uint32_t HeldCount = 0u; // [-]

    /** Times the CPU had to wait because every staging block was still in use. */
    uint32_t WaitCount = 0u; // [-]

    /** Host time spent in those waits. */
    double WaitDuration = 0.0; // [ms]

    /** Staging memory held at the moment of the reading. */
    uint64_t StagingSize = 0ull; // [B]
};

/** Copies host memory to device buffers in batches. Use from the thread that owns the queue. */
class DeviceUploadSequence
{
public:
    DeviceUploadSequence() = default;
    ~DeviceUploadSequence();

    DeviceUploadSequence(const DeviceUploadSequence&)            = delete;
    DeviceUploadSequence& operator=(const DeviceUploadSequence&) = delete;

    /** Binds the device. Every later queue submission of that device first submits the waiting copies. */
    void Initialize(VulkanInterchange& Device, uint64_t BlockSize, uint64_t StagingLimit);

    /** Waits for running copies and releases all staging memory. */
    void Teardown() noexcept;

    /** Takes over the source bytes, which can be freed on return; false only for a request without device, target or source. */
    [[nodiscard]] bool EnqueueCopy(VkBuffer Target, uint64_t TargetOffset, const void* Source, uint64_t ByteCount);

    /** Hands all waiting copies to the queue and returns the timeline value, zero when nothing was waiting or the queue refused them. */
    uint64_t SubmitPending();

    /** Reads finished copy timings and frees staging blocks above the base count. */
    void RetireFinished() noexcept;

    /** Waits until every copy has finished; only for teardown and synchronous readback. */
    void AwaitFinished() noexcept;

    /** Returns true while copies have not been submitted. */
    [[nodiscard]] bool QueryPending() const noexcept { return !PendingCopies.empty() || !HeldCopies.empty(); }

    /** Returns true when copies run on a queue of their own. */
    [[nodiscard]] bool QuerySeparateQueue() const noexcept { return TransferQueue != VK_NULL_HANDLE; }

    /** Returns the counters. */
    [[nodiscard]] DeviceUploadReading QueryReading() const noexcept;

    /** Sets all counters to zero. */
    void ResetReading() noexcept { Reading = {}; }

private:
    struct StagingBlock
    {
        DeviceBufferResource Buffer {};

        /** Next free byte. */
        uint64_t WriteOffset = 0ull; // [B]

        /** Timeline value after which the block is free, zero when it is free already. */
        uint64_t TimelineSignal = 0ull; // [-]

        /** Marks a block used by the command buffer that is being recorded. */
        bool Recorded = false; // [-]
    };

    /** Holds one copy until the queue has taken it. */
    struct WaitingCopy
    {
        VkBuffer     Source = VK_NULL_HANDLE;
        VkBuffer     Target = VK_NULL_HANDLE;
        VkBufferCopy Region {};
    };

    /** Holds the bytes of a copy that found no staging memory. */
    struct HeldCopy
    {
        VkBuffer             Target       = VK_NULL_HANDLE;
        uint64_t             TargetOffset = 0ull; // [B]
        std::vector<uint8_t> Bytes {};

        /** Leading bytes that have reached staging memory. */
        uint64_t FilledSize = 0ull; // [B]
    };

    struct RunningBatch
    {
        VkCommandBuffer CommandBuffer  = VK_NULL_HANDLE;
        VkCommandBuffer OwnerCommands  = VK_NULL_HANDLE; // Main queue half of a batch on the transfer queue
        uint64_t        TimelineSignal = 0ull; // [-]
        uint64_t        CopiedSize     = 0ull; // [B]
        uint32_t        QueryBase      = 0u;   // [-]
        bool            Timed          = false; // [-]
    };

    /** Returns a block with free bytes, waiting only when the staging limit is reached. */
    [[nodiscard]] StagingBlock* AcquireBlock();

    /** Copies bytes into staging memory and returns how many found room. */
    [[nodiscard]] uint64_t FillBlocks(VkBuffer Target, uint64_t TargetOffset, const uint8_t* Source, uint64_t ByteCount);

    /** Moves held bytes into staging memory in their order and returns true when none are left. */
    [[nodiscard]] bool FillHeldCopies();

    /** Hands the copies that are in staging memory to the queue. */
    uint64_t SubmitFilled();

    /** Opens the separate transfer queue, or leaves it null so that copies use the main queue. */
    void OpenTransferQueue();

    /** Waits for the transfer queue and releases what OpenTransferQueue made. */
    void CloseTransferQueue() noexcept;

    /** Resets every timestamp on the main queue. */
    [[nodiscard]] bool ResetTimestamps();

    /** Starts a command buffer for the transfer queue, null when the allocation fails. */
    [[nodiscard]] VkCommandBuffer BeginTransferCommands() const;

    /** Returns the written ranges with touching ones joined, and tells whether two copies write the same bytes. */
    [[nodiscard]] std::vector<VkBufferMemoryBarrier> MergeTargetRanges(bool& OutOverlap) const;

    /** Records the waiting copies, with an ownership transfer when they run on the transfer queue. */
    [[nodiscard]] bool RecordBatch(RunningBatch& Batch);

    /** Submits a recorded batch and sets its timeline value. */
    [[nodiscard]] bool SubmitBatch(RunningBatch& Batch);

    /** Frees the command buffers of a batch. */
    void ReleaseBatch(const RunningBatch& Batch) const noexcept;

    static constexpr uint32_t TimedBatchCount = 16u; // [-]
    static constexpr uint32_t BaseBlockCount  = 2u;  // [-]

    VulkanInterchange*        BoundDevice   = nullptr;
    uint64_t                  BlockCapacity = 0ull; // [B]
    uint64_t                  BlockLimit    = 0ull; // [-]
    std::vector<StagingBlock> Blocks {};
    std::vector<RunningBatch> Batches {};
    std::vector<WaitingCopy>  PendingCopies {};
    std::vector<HeldCopy>     HeldCopies {};
    uint64_t                  PendingSize   = 0ull; // [B]
    VkQueryPool               TimestampQueries = VK_NULL_HANDLE;
    uint32_t                  TimedBatchCursor = 0u; // [-]
    uint32_t                  TimestampValidBits = 0u; // [-]
    bool                      TimingEnabled = false; // [-]
    VkQueue                   TransferQueue = VK_NULL_HANDLE;
    VkCommandPool             TransferCommandAllocator = VK_NULL_HANDLE;
    VkSemaphore               TransferTimeline = VK_NULL_HANDLE;
    uint64_t                  NextTransferTick = 1ull; // [-]
    DeviceUploadReading       Reading {};
};

} // namespace Frontier::GeometricRaster
