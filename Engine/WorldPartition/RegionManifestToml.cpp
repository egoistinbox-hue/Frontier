/*============================================================================================================================================
                                                          REGIONMANIFESTTOML.CPP
============================================================================================================================================*/
// 🧩 Strict canonical TOML encoding & decoding for unified multi-region world manifests (preserves tokens, seeds, profiles & sparse edits)

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionManifestToml.h"

#include <charconv>
#include <iomanip>
#include <locale>
#include <sstream>

namespace Frontier::WorldPartition
{

namespace
{

[[nodiscard]] std::string_view TrimAscii(std::string_view Text) noexcept
{
    while (!Text.empty() && (Text.front() == ' ' || Text.front() == '\t' || Text.front() == '\r' || Text.front() == '\n'))
    {
        Text.remove_prefix(1u);
    }
    while (!Text.empty() && (Text.back() == ' ' || Text.back() == '\t' || Text.back() == '\r' || Text.back() == '\n'))
    {
        Text.remove_suffix(1u);
    }
    return Text;
}

template <typename IntegerType>
[[nodiscard]] bool ParseInteger(std::string_view Text, IntegerType& OutInteger) noexcept
{
    const std::string_view Trimmed = TrimAscii(Text);
    const char* Begin = Trimmed.data();
    const char* End   = Begin + Trimmed.size();
    const auto Result = std::from_chars(Begin, End, OutInteger);
    return (Result.ec == std::errc{}) && (Result.ptr == End);
}

[[nodiscard]] bool ParseFloat(std::string_view Text, float& OutFloat) noexcept
{
    std::string Copy(TrimAscii(Text));
    std::istringstream Stream(Copy);
    Stream.imbue(std::locale::classic());
    float Parsed = 0.0f;
    if (!(Stream >> Parsed)) return false;
    OutFloat = Parsed;
    return true;
}

enum class SectionCategory : uint8_t
{
    None       = 0u,
    World      = 1u,
    Region     = 2u,
    SparseEdit = 3u
};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::string EncodeWorldManifestToml(const WorldPartitionDivision& Division)
{
    std::ostringstream Out;
    Out.imbue(std::locale::classic());
    Out << std::fixed << std::setprecision(4);

    Out << "# Frontier Unified Multi-Region World Manifest (TOML)\n";
    Out << "[World]\n";
    Out << "ProtocolRevision = " << WireProtocolRevision << "\n";
    Out << "WorldRevision = " << Division.QueryWorldRevision() << "\n";
    Out << "ActiveRegionCount = " << Division.QueryActiveRegionCount() << "\n";
    Out << "AlignmentDigest = " << Division.ComputeWorldAlignmentDigest() << "\n\n";

    const RegionPartitionStore& Store = Division.InspectStore();
    for (std::size_t SlotIndex = 0u; SlotIndex < Store.Tokens.size(); ++SlotIndex)
    {
        if (Store.OccupiedEnabled[SlotIndex] == 0u)
        {
            continue;
        }
        RegionGenesisDescriptor Desc{};
        if (!Division.ExtractGenesisDescriptor(Store.Tokens[SlotIndex], Desc))
        {
            continue;
        }

        Out << "[[Regions]]\n";
        Out << "SlotIndex = " << Desc.Token.SlotIndex << "\n";
        Out << "Generation = " << Desc.Token.Generation << "\n";
        Out << "CategoryOrdinal = " << Desc.Token.CategoryOrdinal << "\n";
        Out << "PresetOrdinal = " << Desc.PresetOrdinal << "\n";
        Out << "GenerationSeed = " << Desc.GenerationSeed << "\n";
        Out << "Revision = " << Desc.Revision << "\n";
        Out << "ContentHash64 = " << Desc.ContentHash64 << "\n";
        Out << "SectorX = " << Desc.Origin.SectorX << "\n";
        Out << "SectorY = " << Desc.Origin.SectorY << "\n";
        Out << "SectorZ = " << Desc.Origin.SectorZ << "\n";
        Out << "LocalX = " << Desc.Origin.LocalX << "\n";
        Out << "LocalY = " << Desc.Origin.LocalY << "\n";
        Out << "LocalZ = " << Desc.Origin.LocalZ << "\n";
        Out << "HalfWidthX = " << Desc.Extent.HalfWidthX << "\n";
        Out << "HalfDepthY = " << Desc.Extent.HalfDepthY << "\n";
        Out << "FloorZ = " << Desc.Extent.FloorZ << "\n";
        Out << "CeilingZ = " << Desc.Extent.CeilingZ << "\n";
        Out << "SunAzimuthDegrees = " << Desc.Environment.SunAzimuthDegrees << "\n";
        Out << "SunElevationDegrees = " << Desc.Environment.SunElevationDegrees << "\n";
        Out << "CeilingHeightMeters = " << Desc.Environment.CeilingHeightMeters << "\n";
        Out << "WindAzimuthDegrees = " << Desc.Environment.WindAzimuthDegrees << "\n";
        Out << "WaterLevelOffsetMeters = " << Desc.Hydrology.WaterLevelOffsetMeters << "\n";
        Out << "OasisCount = " << static_cast<uint32_t>(Desc.Hydrology.OasisCount) << "\n";
        Out << "OasisStyle = " << static_cast<uint32_t>(Desc.Hydrology.OasisStyle) << "\n";
        Out << "DuneStyle = " << static_cast<uint32_t>(Desc.Hydrology.DuneStyle) << "\n";
        Out << "PrefetchRadiusM = " << Desc.PrefetchRadiusM << "\n";
        Out << "ActiveRadiusM = " << Desc.ActiveRadiusM << "\n";
        Out << "ResidencyPhase = " << static_cast<uint32_t>(Desc.Phase) << "\n\n";

        for (const RegionSparseEdit& Edit : Store.SparseEdits[SlotIndex])
        {
            Out << "[[SparseEdits]]\n";
            Out << "TargetSlot = " << Desc.Token.SlotIndex << "\n";
            Out << "TargetGeneration = " << Desc.Token.Generation << "\n";
            Out << "TargetCategory = " << Desc.Token.CategoryOrdinal << "\n";
            Out << "EditSequence = " << Edit.EditSequence << "\n";
            Out << "RegionRevision = " << Edit.RegionRevision << "\n";
            Out << "Category = " << static_cast<uint32_t>(Edit.Category) << "\n";
            Out << "LocalX = " << Edit.LocalX << "\n";
            Out << "LocalY = " << Edit.LocalY << "\n";
            Out << "LocalZ = " << Edit.LocalZ << "\n";
            Out << "RadiusMeters = " << Edit.RadiusMeters << "\n";
            Out << "Magnitude = " << Edit.Magnitude << "\n\n";
        }
    }

    return Out.str();
}

bool DecodeWorldManifestToml(
    std::string_view        TomlText,
    WorldPartitionDivision& OutDivision,
    std::string&            OutDiagnostic)
{
    OutDiagnostic.clear();
    OutDivision.ClearAll();

    SectionCategory CurrentSection = SectionCategory::None;
    bool RegionPending = false;
    bool EditPending   = false;
    RegionGenesisDescriptor PendingRegion{};
    RegionSparseEdit        PendingEdit{};
    RegionToken             PendingEditTarget{};
    uint32_t                ParsedWorldRevision = 1u;

    const auto FlushPending = [&]() -> bool
    {
        if (RegionPending)
        {
            if (!OutDivision.SynchronizeGenesisSlot(PendingRegion))
            {
                OutDiagnostic = "Invalid region token in TOML manifest.";
                return false;
            }
            PendingRegion = RegionGenesisDescriptor{};
            RegionPending = false;
        }
        if (EditPending)
        {
            if (!OutDivision.ApplyAuthoritativeSparseEdit(PendingEditTarget, PendingEdit))
            {
                OutDiagnostic = "Sparse edit references an unknown region token.";
                return false;
            }
            PendingEdit       = RegionSparseEdit{};
            PendingEditTarget = RegionToken{};
            EditPending       = false;
        }
        return true;
    };

    std::size_t Offset = 0u;
    while (Offset <= TomlText.size())
    {
        const std::size_t NextNewline = TomlText.find('\n', Offset);
        std::string_view RawLine = (NextNewline == std::string_view::npos)
            ? TomlText.substr(Offset)
            : TomlText.substr(Offset, NextNewline - Offset);
        Offset = (NextNewline == std::string_view::npos) ? (TomlText.size() + 1u) : (NextNewline + 1u);

        const std::size_t CommentPos = RawLine.find('#');
        if (CommentPos != std::string_view::npos)
        {
            RawLine = RawLine.substr(0u, CommentPos);
        }
        const std::string_view Line = TrimAscii(RawLine);
        if (Line.empty()) continue;

        if (Line == "[World]")
        {
            if (!FlushPending()) return false;
            CurrentSection = SectionCategory::World;
            continue;
        }
        if (Line == "[[Regions]]")
        {
            if (!FlushPending()) return false;
            CurrentSection = SectionCategory::Region;
            PendingRegion  = RegionGenesisDescriptor{};
            RegionPending  = true;
            continue;
        }
        if (Line == "[[SparseEdits]]")
        {
            if (!FlushPending()) return false;
            CurrentSection    = SectionCategory::SparseEdit;
            PendingEdit       = RegionSparseEdit{};
            PendingEditTarget = RegionToken{};
            EditPending       = true;
            continue;
        }

        const std::size_t EqualsPos = Line.find('=');
        if (EqualsPos == std::string_view::npos)
        {
            OutDiagnostic = "Malformed TOML line missing '='.";
            return false;
        }
        const std::string_view FieldKey = TrimAscii(Line.substr(0u, EqualsPos));
        const std::string_view RawEntry = TrimAscii(Line.substr(EqualsPos + 1u));

        if (CurrentSection == SectionCategory::World)
        {
            if (FieldKey == "WorldRevision" && !ParseInteger(RawEntry, ParsedWorldRevision))
            {
                OutDiagnostic = "Invalid WorldRevision integer.";
                return false;
            }
        }
        else if (CurrentSection == SectionCategory::Region)
        {
            uint32_t TempU32 = 0u;
            if (FieldKey == "SlotIndex")                   { if (!ParseInteger(RawEntry, PendingRegion.Token.SlotIndex)) return false; }
            else if (FieldKey == "Generation")             { if (!ParseInteger(RawEntry, PendingRegion.Token.Generation)) return false; }
            else if (FieldKey == "CategoryOrdinal")        { if (!ParseInteger(RawEntry, PendingRegion.Token.CategoryOrdinal)) return false; }
            else if (FieldKey == "PresetOrdinal")          { if (!ParseInteger(RawEntry, PendingRegion.PresetOrdinal)) return false; }
            else if (FieldKey == "GenerationSeed")         { if (!ParseInteger(RawEntry, PendingRegion.GenerationSeed)) return false; }
            else if (FieldKey == "Revision")               { if (!ParseInteger(RawEntry, PendingRegion.Revision)) return false; }
            else if (FieldKey == "ContentHash64")          { if (!ParseInteger(RawEntry, PendingRegion.ContentHash64)) return false; }
            else if (FieldKey == "SectorX")                { if (!ParseInteger(RawEntry, PendingRegion.Origin.SectorX)) return false; }
            else if (FieldKey == "SectorY")                { if (!ParseInteger(RawEntry, PendingRegion.Origin.SectorY)) return false; }
            else if (FieldKey == "SectorZ")                { if (!ParseInteger(RawEntry, PendingRegion.Origin.SectorZ)) return false; }
            else if (FieldKey == "LocalX")                 { if (!ParseFloat(RawEntry, PendingRegion.Origin.LocalX)) return false; }
            else if (FieldKey == "LocalY")                 { if (!ParseFloat(RawEntry, PendingRegion.Origin.LocalY)) return false; }
            else if (FieldKey == "LocalZ")                 { if (!ParseFloat(RawEntry, PendingRegion.Origin.LocalZ)) return false; }
            else if (FieldKey == "HalfWidthX")             { if (!ParseFloat(RawEntry, PendingRegion.Extent.HalfWidthX)) return false; }
            else if (FieldKey == "HalfDepthY")             { if (!ParseFloat(RawEntry, PendingRegion.Extent.HalfDepthY)) return false; }
            else if (FieldKey == "FloorZ")                 { if (!ParseFloat(RawEntry, PendingRegion.Extent.FloorZ)) return false; }
            else if (FieldKey == "CeilingZ")               { if (!ParseFloat(RawEntry, PendingRegion.Extent.CeilingZ)) return false; }
            else if (FieldKey == "SunAzimuthDegrees")      { if (!ParseFloat(RawEntry, PendingRegion.Environment.SunAzimuthDegrees)) return false; }
            else if (FieldKey == "SunElevationDegrees")    { if (!ParseFloat(RawEntry, PendingRegion.Environment.SunElevationDegrees)) return false; }
            else if (FieldKey == "CeilingHeightMeters")    { if (!ParseFloat(RawEntry, PendingRegion.Environment.CeilingHeightMeters)) return false; }
            else if (FieldKey == "WindAzimuthDegrees")     { if (!ParseFloat(RawEntry, PendingRegion.Environment.WindAzimuthDegrees)) return false; }
            else if (FieldKey == "WaterLevelOffsetMeters") { if (!ParseFloat(RawEntry, PendingRegion.Hydrology.WaterLevelOffsetMeters)) return false; }
            else if (FieldKey == "OasisCount")             { if (!ParseInteger(RawEntry, TempU32)) return false; PendingRegion.Hydrology.OasisCount = static_cast<uint8_t>(TempU32); }
            else if (FieldKey == "OasisStyle")             { if (!ParseInteger(RawEntry, TempU32)) return false; PendingRegion.Hydrology.OasisStyle = static_cast<OasisFormation>(TempU32); }
            else if (FieldKey == "DuneStyle")              { if (!ParseInteger(RawEntry, TempU32)) return false; PendingRegion.Hydrology.DuneStyle = static_cast<DuneMorphology>(TempU32); }
            else if (FieldKey == "PrefetchRadiusM")        { if (!ParseFloat(RawEntry, PendingRegion.PrefetchRadiusM)) return false; }
            else if (FieldKey == "ActiveRadiusM")          { if (!ParseFloat(RawEntry, PendingRegion.ActiveRadiusM)) return false; }
            else if (FieldKey == "ResidencyPhase")         { if (!ParseInteger(RawEntry, TempU32)) return false; PendingRegion.Phase = static_cast<ResidencyPhase>(TempU32); }
        }
        else if (CurrentSection == SectionCategory::SparseEdit)
        {
            uint32_t TempU32 = 0u;
            if (FieldKey == "TargetSlot")             { if (!ParseInteger(RawEntry, PendingEditTarget.SlotIndex)) return false; }
            else if (FieldKey == "TargetGeneration")  { if (!ParseInteger(RawEntry, PendingEditTarget.Generation)) return false; }
            else if (FieldKey == "TargetCategory")    { if (!ParseInteger(RawEntry, PendingEditTarget.CategoryOrdinal)) return false; }
            else if (FieldKey == "EditSequence")      { if (!ParseInteger(RawEntry, PendingEdit.EditSequence)) return false; }
            else if (FieldKey == "RegionRevision")    { if (!ParseInteger(RawEntry, PendingEdit.RegionRevision)) return false; }
            else if (FieldKey == "Category")          { if (!ParseInteger(RawEntry, TempU32)) return false; PendingEdit.Category = static_cast<SurfaceEditCategory>(TempU32); }
            else if (FieldKey == "LocalX")            { if (!ParseFloat(RawEntry, PendingEdit.LocalX)) return false; }
            else if (FieldKey == "LocalY")            { if (!ParseFloat(RawEntry, PendingEdit.LocalY)) return false; }
            else if (FieldKey == "LocalZ")            { if (!ParseFloat(RawEntry, PendingEdit.LocalZ)) return false; }
            else if (FieldKey == "RadiusMeters")      { if (!ParseFloat(RawEntry, PendingEdit.RadiusMeters)) return false; }
            else if (FieldKey == "Magnitude")         { if (!ParseFloat(RawEntry, PendingEdit.Magnitude)) return false; }
        }
    }

    if (!FlushPending()) return false;
    OutDivision.AdvanceWorldRevisionToAtLeast(ParsedWorldRevision);
    return true;
}

} // namespace Frontier::WorldPartition
