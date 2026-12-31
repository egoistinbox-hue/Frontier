/*============================================================================================================================================
                                                              CONTIGUOUSREGISTER.H
============================================================================================================================================*/
// 🧩 Growth rules that build a plant as one skin from the first ring. Names and provenance live in FloraCatalogue only

#pragma once

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/FoliageGrowth.h"

#include <span>
#include <string_view>

namespace Frontier::GeometrySpace::Contiguous
{

//----------------------------------------------------------------------------------------------------------------------
//                                                      STRUCTURES
//----------------------------------------------------------------------------------------------------------------------

struct ContiguousGrowthRule
{
    std::string_view Token {}; // [-] - Key of the catalogue entry
    void (*Grow)(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random) = nullptr;
};

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateColumnarCactusRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateGlobularCactusRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateOpuntioidRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateAgavoidRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateAloeRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateLeafSucculentRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateStemSucculentRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateCaudexRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateDesertTreeRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateDesertShrubRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateFanPalmRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumeratePlantainRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateGrassRules() noexcept;
[[nodiscard]] std::span<const ContiguousGrowthRule> EnumerateWildflowerRules() noexcept;

[[nodiscard]] const ContiguousGrowthRule* RetrieveContiguousRule(std::string_view Token) noexcept;

} // namespace Frontier::GeometrySpace::Contiguous
