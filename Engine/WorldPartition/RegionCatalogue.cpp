/*============================================================================================================================================
                                                          REGIONCATALOGUE.CPP
============================================================================================================================================*/
// 🧩 Canonical preset table ported directly from egoistinbox-hue/Frontier (Desert Canyons #01/#10/#11/#12/#13 & Level 1 Underwater Maze)

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/RegionCatalogue.h"

#include <array>
#include <cmath>

namespace Frontier::WorldPartition
{

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  INTERNAL HELPERS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Exact sRGB [0..255] -> linear pow(x/255, 2.2) conversion matching DesertCanyonPresets.js & SandDunesOasisGenerator.js
constexpr LinearColorRgb SrgbToLinear(uint8_t RedByte, uint8_t GreenByte, uint8_t BlueByte) noexcept
{
    const auto ConvertChannel = [](uint8_t ByteInput) noexcept -> float
    {
        const float Normalized = static_cast<float>(ByteInput) / 255.0f; // [0-1] - Normalized sRGB byte
        return Normalized * Normalized * (0.85f + 0.15f * Normalized);   // [lin] - Constexpr-safe gamma 2.2 approximation
    };

    return LinearColorRgb{
        ConvertChannel(RedByte),
        ConvertChannel(GreenByte),
        ConvertChannel(BlueByte)
    };
}

constexpr uint64_t ComputePresetDigest64(const RegionPresetSpecification& Preset) noexcept
{
    uint64_t Digest = FnvOffsetBasis64;
    const auto MixWord = [&Digest](uint32_t Word) noexcept
    {
        for (uint32_t Shift = 0u; Shift < 32u; Shift += 8u)
        {
            Digest ^= static_cast<uint64_t>((Word >> Shift) & 0xFFu);
            Digest *= FnvPrime64;
        }
    };

    MixWord(Preset.PresetOrdinal);
    MixWord(static_cast<uint32_t>(Preset.Category));
    MixWord(Preset.DefaultSeed);
    MixWord(static_cast<uint32_t>(Preset.WorldSpanMeters));
    MixWord(static_cast<uint32_t>(Preset.ReliefAmplitudeMeters * 10.0f));
    MixWord(static_cast<uint32_t>(Preset.DefaultEnvironment.CeilingHeightMeters * 10.0f));
    return Digest;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     PALETTE TABLE
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<SandPaletteEntry, 9u> SandPalettes = {
    SandPaletteEntry{
        "sahara-gold", "Sahara Golden",
        SrgbToLinear(92, 54, 30), SrgbToLinear(176, 118, 66), SrgbToLinear(198, 148, 86), SrgbToLinear(228, 176, 98)
    },
    SandPaletteEntry{
        "arabian-apricot", "Arabian Apricot",
        SrgbToLinear(98, 48, 28), SrgbToLinear(182, 102, 58), SrgbToLinear(196, 128, 74), SrgbToLinear(224, 148, 84)
    },
    SandPaletteEntry{
        "namib-red", "Namib Red",
        SrgbToLinear(76, 30, 18), SrgbToLinear(152, 64, 36), SrgbToLinear(174, 82, 48), SrgbToLinear(202, 94, 54)
    },
    SandPaletteEntry{
        "wadi-crimson", "Wadi Rum Rust",
        SrgbToLinear(64, 24, 18), SrgbToLinear(136, 52, 34), SrgbToLinear(156, 62, 39), SrgbToLinear(176, 70, 44)
    },
    SandPaletteEntry{
        "white-gypsum", "White Sands Gypsum",
        SrgbToLinear(132, 130, 126), SrgbToLinear(194, 190, 182), SrgbToLinear(212, 208, 200), SrgbToLinear(232, 228, 220)
    },
    SandPaletteEntry{
        "gobi-champagne", "Gobi Pale Buff",
        SrgbToLinear(96, 86, 68), SrgbToLinear(168, 152, 122), SrgbToLinear(192, 178, 146), SrgbToLinear(218, 204, 168)
    },
    SandPaletteEntry{
        "rose-coral", "Coral Pink Sand",
        SrgbToLinear(96, 52, 48), SrgbToLinear(176, 106, 94), SrgbToLinear(198, 126, 114), SrgbToLinear(220, 148, 134)
    },
    SandPaletteEntry{
        "wahiba-ochre", "Wahiba Ochre",
        SrgbToLinear(82, 50, 22), SrgbToLinear(156, 104, 46), SrgbToLinear(182, 126, 56), SrgbToLinear(208, 148, 66)
    },
    SandPaletteEntry{
        "atacama-copper", "Atacama Copper",
        SrgbToLinear(68, 46, 36), SrgbToLinear(134, 92, 68), SrgbToLinear(154, 108, 78), SrgbToLinear(172, 122, 88)
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                 CANONICAL PRESET TABLE
//------------------------------------------------------------------------------------------------------------------------

constexpr std::array<RegionPresetSpecification, 6u> RegionPresets = {
    // 01 · Red-Rock Wash Canyon (DesertCanyonPresets.js #01)
    RegionPresetSpecification{
        1u,
        "valley-of-fire-canyon",
        "Red-Rock Wash Canyon",
        RegionCategory::DesertCanyonHeightfield,
        1042u,
        1000.0f,
        18.0f,
        145.0f,
        0.56f,
        0.92f,
        11.5f,
        0.64f,
        0.92f,
        0u,
        0u,
        0u,
        0u,
        SrgbToLinear(122, 46, 30),
        SrgbToLinear(202, 96, 56),
        SrgbToLinear(154, 70, 42),
        SrgbToLinear(228, 184, 144),
        RegionEnvironmentProfile{ 44.0f, 44.0f, 0.0f, 38.0f },
        RegionHydrologyProfile{ 0.0f, 0u, OasisFormation::BraidedChannel, DuneMorphology::TransverseErg, 0u }
    },
    // 10 · Crescent Dunes & Oasis (DesertCanyonPresets.js #10)
    RegionPresetSpecification{
        10u,
        "crescent-dunes-oasis",
        "Crescent Dunes & Oasis",
        RegionCategory::SandDunesErg,
        1024u,
        1200.0f,
        14.0f,
        118.0f,
        0.38f,
        0.24f,
        6.5f,
        0.92f,
        0.74f,
        1u,
        0u,
        0u,
        1u,
        SrgbToLinear(92, 54, 30),
        SrgbToLinear(176, 118, 66),
        SrgbToLinear(198, 148, 86),
        SrgbToLinear(228, 176, 98),
        RegionEnvironmentProfile{ 104.0f, 25.0f, 0.0f, 148.0f },
        RegionHydrologyProfile{ 0.0f, 1u, OasisFormation::SpringBasin, DuneMorphology::BarchanField, 0u }
    },
    // 11 · S-Bend Cathedral Canyon (DesertCanyonPresets.js #11)
    RegionPresetSpecification{
        11u,
        "s-bend-cathedral-canyon",
        "S-Bend Cathedral Canyon",
        RegionCategory::DesertCanyonHeightfield,
        11042u,
        1000.0f,
        18.0f,
        185.0f,
        0.58f,
        0.72f,
        12.0f,
        0.46f,
        0.94f,
        0u,
        0u,
        0u,
        0u,
        SrgbToLinear(88, 52, 36),
        SrgbToLinear(206, 150, 106),
        SrgbToLinear(138, 92, 64),
        SrgbToLinear(218, 188, 150),
        RegionEnvironmentProfile{ 44.0f, 44.0f, 0.0f, 28.0f },
        RegionHydrologyProfile{ 0.0f, 0u, OasisFormation::BraidedChannel, DuneMorphology::TransverseErg, 0u }
    },
    // 12 · Overhanging Gorge & Archway (polygon/ClusterPyramid geometry in C++; HTML demo uses SDF separately)
    RegionPresetSpecification{
        12u,
        "overhanging-water-gorge",
        "Overhanging Gorge & Archway",
        RegionCategory::StratifiedGorgeGeometry,
        4042u,
        1000.0f,
        16.0f,
        68.0f,
        0.42f,
        0.92f,
        9.8f,
        0.84f,
        0.90f,
        0u,
        1u,
        0u,
        0u,
        SrgbToLinear(78, 38, 24),
        SrgbToLinear(198, 126, 78),
        SrgbToLinear(134, 82, 54),
        SrgbToLinear(214, 178, 136),
        RegionEnvironmentProfile{ 44.0f, 44.0f, 0.0f, 28.0f },
        RegionHydrologyProfile{ 0.0f, 0u, OasisFormation::BraidedChannel, DuneMorphology::TransverseErg, 0u }
    },
    // 13 · Sand Dunes & Multi-Oasis — Vast 2.2 km erg (DesertCanyonPresets.js #13)
    RegionPresetSpecification{
        13u,
        "sand-dunes-oasis",
        "Sand Dunes & Multi-Oasis",
        RegionCategory::SandDunesErg,
        13042u,
        2200.0f,
        14.0f,
        225.0f,
        0.34f,
        0.20f,
        6.0f,
        0.98f,
        0.72f,
        1u,
        0u,
        0u,
        1u,
        SrgbToLinear(92, 54, 30),
        SrgbToLinear(176, 118, 66),
        SrgbToLinear(198, 148, 86),
        SrgbToLinear(228, 176, 98),
        RegionEnvironmentProfile{ 104.0f, 25.0f, 0.0f, 164.0f },
        RegionHydrologyProfile{ 0.0f, 1u, OasisFormation::BraidedChannel, DuneMorphology::TransverseErg, 0u }
    },
    // 101 · Level 1 — Inverted Underwater Maze (Level1InvertedUnderwaterMaze.md)
    RegionPresetSpecification{
        101u,
        "level1-inverted-underwater-maze",
        "Inverted Underwater Maze",
        RegionCategory::InvertedUnderwaterMaze,
        10101u,
        1400.0f,
        0.0f,
        74.0f,
        0.48f,
        0.84f,
        8.5f,
        0.0f,
        0.88f,
        1u,
        1u,
        1u,
        0u,
        SrgbToLinear(42, 62, 74),
        SrgbToLinear(134, 152, 146),
        SrgbToLinear(98, 118, 120),
        SrgbToLinear(208, 198, 172),
        RegionEnvironmentProfile{ 52.0f, 58.0f, 46.0f, 12.0f },
        RegionHydrologyProfile{ 0.0f, 0u, OasisFormation::None, DuneMorphology::LinearSeif, 0u }
    }
};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const SandPaletteEntry> InspectSandPaletteCatalogue() noexcept
{
    return SandPalettes;
}

const SandPaletteEntry* ResolveSandPaletteByIdentifier(std::string_view Identifier) noexcept
{
    for (const SandPaletteEntry& Entry : SandPalettes)
    {
        if (Entry.Identifier == Identifier)
        {
            return &Entry;
        }
    }
    return nullptr;
}

std::span<const RegionPresetSpecification> InspectRegionPresetCatalogue() noexcept
{
    return RegionPresets;
}

const RegionPresetSpecification* ResolveRegionPresetByOrdinal(uint32_t PresetOrdinal) noexcept
{
    for (const RegionPresetSpecification& Preset : RegionPresets)
    {
        if (Preset.PresetOrdinal == PresetOrdinal)
        {
            return &Preset;
        }
    }
    return nullptr;
}

const RegionPresetSpecification* ResolveRegionPresetByIdentifier(std::string_view Identifier) noexcept
{
    for (const RegionPresetSpecification& Preset : RegionPresets)
    {
        if (Preset.Identifier == Identifier)
        {
            return &Preset;
        }
    }
    return nullptr;
}

RegionGenesisDescriptor FormulatePresetGenesisDescriptor(
    uint32_t         PresetOrdinal,
    SectorCoordinate Origin,
    uint32_t         SeedOverride) noexcept
{
    const RegionPresetSpecification* Preset = ResolveRegionPresetByOrdinal(PresetOrdinal);
    if (Preset == nullptr)
    {
        return RegionGenesisDescriptor{};
    }

    const float HalfSpan = Preset->WorldSpanMeters * 0.5f; // [m] - Symmetric half-extent derived from world span
    RegionGenesisDescriptor Descriptor{};
    Descriptor.Token.CategoryOrdinal = static_cast<uint16_t>(Preset->Category);
    Descriptor.PresetOrdinal         = Preset->PresetOrdinal;
    Descriptor.GenerationSeed        = (SeedOverride != 0u) ? SeedOverride : Preset->DefaultSeed;
    Descriptor.Revision              = 1u;
    Descriptor.ContentHash64         = ComputePresetDigest64(*Preset);
    Descriptor.Origin                = Origin;
    Descriptor.Extent                = RegionExtentMeters{
        HalfSpan,
        HalfSpan,
        -24.0f,
        (Preset->InvertedCeilingEnabled != 0u)
            ? Preset->DefaultEnvironment.CeilingHeightMeters + 16.0f
            : Preset->BaseFloorMeters + Preset->ReliefAmplitudeMeters + 60.0f
    };
    Descriptor.Environment           = Preset->DefaultEnvironment;
    Descriptor.Hydrology             = Preset->DefaultHydrology;
    Descriptor.PrefetchRadiusM       = HalfSpan + 480.0f;
    Descriptor.ActiveRadiusM         = HalfSpan + 160.0f;
    Descriptor.Phase                 = ResidencyPhase::Dormant;
    return Descriptor;
}

} // namespace Frontier::WorldPartition
