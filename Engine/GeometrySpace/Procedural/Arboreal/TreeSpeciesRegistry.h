/*============================================================================================================================================
                                                           TREESPECIESREGISTRY.H
============================================================================================================================================*/
// 🧩 Token-addressed species registry; projects add their own species at start-up without touching engine files

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

#include <memory>
#include <span>
#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    SPECIES REGISTRY
//------------------------------------------------------------------------------------------------------------------------

class TreeSpeciesRegistry
{
public:
    TreeSpeciesRegistry() = default;

    // Shared registry preloaded with the swamp library. ⚠️ Register further species before worker threads start building.
    [[nodiscard]] static TreeSpeciesRegistry& Global();

    // Add one species. Rejects empty or duplicate tokens and species without growth rules.
    bool RegisterSpecies(TreeSpecies Definition);

    [[nodiscard]] const TreeSpecies* FindSpecies(std::string_view Token) const noexcept;

    // Enumerate species in registration order. Addresses stay valid for the lifetime of the registry.
    [[nodiscard]] std::span<const std::unique_ptr<const TreeSpecies>> QuerySpecies() const noexcept { return Definitions; }

private:
    std::vector<std::unique_ptr<const TreeSpecies>> Definitions {}; // [-] - Registered species
};

} // namespace Frontier::GeometrySpace::Arboreal
