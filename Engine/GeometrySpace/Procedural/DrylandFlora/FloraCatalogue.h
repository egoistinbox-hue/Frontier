/*============================================================================================================================================
                                                                FLORACATALOGUE.H
============================================================================================================================================*/
// 🧩 One catalogue for every dryland plant and banana, with the archive each growth rule was taken from

#pragma once

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousRegister.h"

#include <cstdint>
#include <span>
#include <string_view>

namespace Frontier::GeometrySpace::DrylandFlora
{

using Contiguous::ContiguousSurface;
using Contiguous::GrowthSettings;

//----------------------------------------------------------------------------------------------------------------------
//                                                     ENUMERATIONS
//----------------------------------------------------------------------------------------------------------------------

// 📝 Both methods end in one closed ContiguousSurface; they differ in the way an organ is joined to its bearer
enum class SkinMethod : uint8_t
{
    Contiguous = 0u, // [-] - Organs claim cells of a ring lattice and are bridged to them
    Grafted    = 1u, // [-] - Organs close seats left open in a loft
};

// Archives, one bit each
inline constexpr uint8_t CinematicArchive   = 1u; // [-] - A: cinematic-vegetation-asset-development.zip
inline constexpr uint8_t IntegrationArchive = 2u; // [-] - B: desert-vegetation-and-banana-integration.zip
inline constexpr uint8_t RevisedArchive     = 4u; // [-] - C: desert-vegetation-and-banana-integration (1).zip

//----------------------------------------------------------------------------------------------------------------------
//                                                      STRUCTURES
//----------------------------------------------------------------------------------------------------------------------

struct FloraEntry
{
    std::string_view Token          {}; // [-] - Stable programmatic key
    std::string_view VernacularName {}; // [-] - English name
    std::string_view BotanicalName  {}; // [-] - Accepted binomial
    std::string_view Taxon          {}; // [-] - Plant family
    std::string_view Assemblage     {}; // [-] - Heading in the catalogue
    std::string_view Range          {}; // [-] - Native range in words
    std::string_view Diagnosis      {}; // [-] - Features that tell it from its relatives
    SkinMethod       Method         = SkinMethod::Contiguous;
    uint8_t          Occurrence     = 0u; // [-] - Archives that contain the species
    uint8_t          Provenance     = 0u; // [-] - Archives whose growth rule is used
    std::string_view Verdict        {}; // [-] - Why this rule was kept
};

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

[[nodiscard]] std::span<const FloraEntry> EnumerateFlora() noexcept;
[[nodiscard]] const FloraEntry* RetrieveFloraEntry(std::string_view Token) noexcept;

// Grow one individual. Equal entries and settings give identical geometry; normals and vantages are resolved. Thread-safe.
[[nodiscard]] ContiguousSurface ConstructSpecimen(const FloraEntry& Entry, const GrowthSettings& Settings);

} // namespace Frontier::GeometrySpace::DrylandFlora
