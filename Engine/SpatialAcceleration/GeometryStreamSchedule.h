/*============================================================================================================================================
                                                       GEOMETRYSTREAMSCHEDULE.H
============================================================================================================================================*/
// Orders geometry sections from disk to VRAM within the adaptive limits: the coarsest level of every object first, then finer levels.
// It decides order and size only. VulkanWorldRenderSequence::AdvanceGeometryStream performs the copies and blends arriving detail.

#pragma once

#include "Engine/Configuration/HostHardwareProfile.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <numeric>
#include <span>
#include <utility>
#include <vector>

namespace Frontier::SpatialAcceleration
{

//------------------------------------------------------------------------------
// Types
//------------------------------------------------------------------------------

/** Describes the geometry of one object at one detail level. */
struct GeometrySection
{
    /** Object that owns the section. */
    uint32_t ObjectIndex = 0u; // [-]

    /** Detail level, zero for the coarsest. */
    uint32_t DetailLevel = 0u; // [-]

    /** Byte position in the level file. */
    uint64_t FileOffset = 0ull; // [B]

    /** Size on disk and in VRAM. */
    double SectionSize = 0.0; // [MB]

    /** Viewing angle of the geometric error that stays visible until the section arrives. */
    double AngularError = 0.0; // [rad]
};

/** Describes one copy that fits the upload limit of the current tick. */
struct UploadGrant
{
    /** Section to copy. */
    uint32_t SectionIndex = 0u; // [-]

    /** Start of the copy inside the section. */
    double GrantOffset = 0.0; // [MB]

    /** Size of the copy. */
    double GrantSize = 0.0; // [MB]
};

/** Names where a section lives. */
enum class SectionLocation : uint8_t
{
    Disk         = 0u, // [-]
    Reading      = 1u, // [-]
    SystemMemory = 2u, // [-]
    VideoMemory  = 3u, // [-]
};

//------------------------------------------------------------------------------
// Schedule
//------------------------------------------------------------------------------

/** Selects reads and uploads per tick and never waits for either. */
class GeometryStreamSchedule
{
public:
    /** Takes one section per object and level, then sorts them for the given limits. */
    void Initialize(std::vector<GeometrySection> LevelSections, const Configuration::HardwareAdaptiveLimits& HardwareLimits)
    {
        Sections = std::move(LevelSections);
        Limits   = HardwareLimits;
        Locations.assign(Sections.size(), SectionLocation::Disk);
        UploadedSizes.assign(Sections.size(), 0.0);
        ReadOrder.resize(Sections.size());
        std::iota(ReadOrder.begin(), ReadOrder.end(), 0u);
        std::stable_sort(ReadOrder.begin(), ReadOrder.end(), [this](uint32_t First, uint32_t Second) { return ReadsEarlier(Sections[First], Sections[Second]); });
        uint32_t ObjectCount = 0u; // [-]
        for (const GeometrySection& Section : Sections)
        {
            ObjectCount = std::max(ObjectCount, Section.ObjectIndex + 1u);
        }
        ArrivedLevels.assign(ObjectCount, 0u);
        MissingCoarse   = static_cast<std::size_t>(std::count_if(Sections.begin(), Sections.end(), [](const GeometrySection& Section) { return Section.DetailLevel == 0u; }));
        MissingSections = Sections.size();
        ReadCursor      = 0u;
        ReadsInFlight   = 0u;
    }

    /** Returns the sections to start reading now, limited by the read queue depth. */
    [[nodiscard]] std::vector<uint32_t> SelectReads()
    {
        std::vector<uint32_t> Selected {};
        while (ReadCursor < ReadOrder.size() && ReadsInFlight < Limits.ReadQueueDepth)
        {
            const uint32_t SectionIndex = ReadOrder[ReadCursor];
            Locations[SectionIndex]     = SectionLocation::Reading;
            Selected.push_back(SectionIndex);
            ++ReadCursor;
            ++ReadsInFlight;
        }
        return Selected;
    }

    /** Marks a finished read so the section can be uploaded. */
    void NotifyReadFinished(uint32_t SectionIndex)
    {
        Locations[SectionIndex] = SectionLocation::SystemMemory;
        --ReadsInFlight;
    }

    /** Returns the copies for this tick, limited by the upload limit; large sections are split. */
    [[nodiscard]] std::vector<UploadGrant> SelectUploads()
    {
        std::vector<UploadGrant> Grants {};
        double Remaining = Limits.UploadLimitPerTick; // [MB]
        for (const uint32_t SectionIndex : ReadOrder)
        {
            const GeometrySection& Section = Sections[SectionIndex];
            // The upload limit of this tick is used up
            if (Remaining <= 0.0)
            {
                break;
            } // End if (upload limit check)
            // Detail waits until the coarser level of the same object can be shown
            if (Locations[SectionIndex] != SectionLocation::SystemMemory || ArrivedLevels[Section.ObjectIndex] < Section.DetailLevel)
            {
                continue;
            } // End if (section ready check)
            const double GrantSize = std::min(Remaining, Section.SectionSize - UploadedSizes[SectionIndex]); // [MB]
            Grants.push_back({ SectionIndex, UploadedSizes[SectionIndex], GrantSize });
            UploadedSizes[SectionIndex] += GrantSize;
            Remaining -= GrantSize;
            // The last part makes the level usable and lets the caller free its copy in system memory
            if (UploadedSizes[SectionIndex] >= Section.SectionSize - 1.0e-9)
            {
                Locations[SectionIndex]            = SectionLocation::VideoMemory;
                ArrivedLevels[Section.ObjectIndex] = Section.DetailLevel + 1u;
                MissingCoarse -= (Section.DetailLevel == 0u) ? 1u : 0u;
                --MissingSections;
            } // End if (section complete check)
        }
        return Grants;
    }

    /** Takes back grants of the last SelectUploads call whose copies were refused, and returns the number of ticks this has happened in. */
    uint32_t ReturnUploads(std::span<const UploadGrant> RefusedGrants)
    {
        // The last grant goes first, so an object ends at its coarsest missing level
        for (std::size_t Position = RefusedGrants.size(); Position > 0u; --Position)
        {
            const UploadGrant&     Grant   = RefusedGrants[Position - 1u];
            const GeometrySection& Section = Sections[Grant.SectionIndex];
            if (Locations[Grant.SectionIndex] == SectionLocation::VideoMemory)
            {
                Locations[Grant.SectionIndex]      = SectionLocation::SystemMemory;
                ArrivedLevels[Section.ObjectIndex] = Section.DetailLevel;
                MissingCoarse += (Section.DetailLevel == 0u) ? 1u : 0u;
                ++MissingSections;
            } // End if (completed section check)
            UploadedSizes[Grant.SectionIndex] = Grant.GrantOffset;
        }
        RefusedTickCount += RefusedGrants.empty() ? 0u : 1u;
        return RefusedTickCount;
    }

    /** Changes the copy size per tick, for example after the link rate has been measured. */
    void ConfigureUploadLimit(double UploadLimit) noexcept { Limits.UploadLimitPerTick = UploadLimit; } // [MB]

    /** Returns where a section lives. */
    [[nodiscard]] SectionLocation QueryLocation(uint32_t SectionIndex) const noexcept { return Locations[SectionIndex]; }

    /** Returns true once every object has its coarsest level in VRAM. */
    [[nodiscard]] bool QueryLevelUsable() const noexcept { return MissingCoarse == 0u; }

    /** Returns true once every section is in VRAM. */
    [[nodiscard]] bool QueryDetailComplete() const noexcept { return MissingSections == 0u; }

private:
    /** Orders two sections by level, then by file offset on seek-bound disks or by visible error elsewhere. */
    [[nodiscard]] bool ReadsEarlier(const GeometrySection& First, const GeometrySection& Second) const noexcept
    {
        // Coarse levels go first so that every object is visible before any detail arrives
        if (First.DetailLevel != Second.DetailLevel)
        {
            return First.DetailLevel < Second.DetailLevel;
        } // End if (detail level check)
        return Limits.SequentialReadOrder ? (First.FileOffset < Second.FileOffset) : (First.AngularError > Second.AngularError);
    }

    /** Sections in the order the caller supplied. */
    std::vector<GeometrySection> Sections {};

    /** Limits taken at initialization. */
    Configuration::HardwareAdaptiveLimits Limits {};

    /** Location of each section. */
    std::vector<SectionLocation> Locations {};

    /** Uploaded part of each section. */
    std::vector<double> UploadedSizes {}; // [MB]

    /** Section indices sorted for reading. */
    std::vector<uint32_t> ReadOrder {}; // [-]

    /** Number of levels in VRAM for each object. */
    std::vector<uint32_t> ArrivedLevels {}; // [-]

    /** Objects without their coarsest level, then sections outside VRAM, next read, reads in flight. */
    std::size_t MissingCoarse = 0u, MissingSections = 0u, ReadCursor = 0u, ReadsInFlight = 0u; // [-]

    /** Ticks in which uploads were refused. */
    uint32_t RefusedTickCount = 0u; // [-]
};

} // namespace Frontier::SpatialAcceleration
